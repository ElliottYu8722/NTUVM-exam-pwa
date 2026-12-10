'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: tag.toUpperCase(), id: '', title: '', value: '', checked: false, type: '', maxLength: 0,
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    clientWidth: 1024, clientHeight: 768, isConnected: true,
    classList: { add() {}, remove() {}, contains() { return false; } },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; if (!_html) _text = ''; },
    get firstChild() { return this.children[0] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    contains(n) { if (n === this) return true; return this.children.some((c) => c && c.contains && c.contains(n)); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    click() {
      if (typeof this.onclick === 'function') this.onclick({ stopPropagation() {}, preventDefault() {}, target: this });
      (this.listeners.click || []).forEach((fn) => fn({ stopPropagation() {}, preventDefault() {}, target: this }));
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; }
  };
  return el;
}

function findAll(root, pred, out = []) {
  if (!root) return out;
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); }
  };
}

function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1, color: { c: '#ffffff', set(v) { this.c = v; } } },
    userData: {}, parent: null, renderOrder: 0,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createThreeMock() {
  class Color {
    constructor(c) { this.c = c || '#ffffff'; }
    set(c) { this.c = c; return this; }
  }
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) {
      const o = makeNode3D('InstancedMesh', g, m);
      o.count = n;
      o.instanceMatrix = { needsUpdate: false };
      o.instanceColor = { needsUpdate: false };
      o.setMatrixAt = () => {};
      o.setColorAt = () => {};
      return o;
    }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Fog { constructor(c, n, f) { this.color = new Color(c); this.near = n; this.far = f; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); }
    updateProjectionMatrix() {}
    lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight {
    constructor(a, b, i) { return Object.assign(makeNode3D('HemiLight'), { color: new Color(a), groundColor: new Color(b), intensity: i }); }
  }
  class DirectionalLight {
    constructor(a, i) { return Object.assign(makeNode3D('DirLight'), { color: new Color(a), intensity: i }); }
  }
  class Raycaster { set() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) {
    const m = Object.assign({ opacity: 1 }, o || {});
    m.color = new Color(o && o.color != null ? o.color : '#ffffff');
    return m;
  };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, SpriteMaterial: Mat, DoubleSide: 2
  };
}

(async function run() {
  const rootDir = path.join(__dirname, '..');

  // 0. Check index.html script load order (pet-campus.js before pet-lobby.js)
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const campusIdx = indexHtml.indexOf('pet-campus.js');
  const lobbyIdx = indexHtml.indexOf('pet-lobby.js');
  assert(campusIdx > 0 && lobbyIdx > campusIdx, 'index.html must load pet-campus.js before pet-lobby.js');

  const T = createThreeMock();
  const toasts = [];
  const presences = [];
  let lobbySyncCb = null;
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '',
          fillRect() {}, fillText() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {}
        });
      }
      return el;
    },
    createTextNode(t) { return { nodeType: 3, textContent: String(t), parentNode: null }; },
    getElementById(id) { return findAll(doc.body, (n) => n.id === id)[0] || null; },
    addEventListener() {}
  };

  const state = {
    v: 1,
    coins: 500,
    owner: { name: '獸醫同學', gender: 'f', level: 5, friendCode: 'VET00001', recoveryCode: 'REC123456789', look: { g: 'f' } },
    friends: [],
    pets: [
      { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴', happy: 90, bcs: 5, muscle: 0, fed: 0, meals: 0, snacks: 0, items: { clothes: {} }, equip: {} }
    ]
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document: doc,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout() {},
    setInterval: () => 1, clearInterval() {},
    PetCore: {
      CFG: { cannedPrice: 10, snackPrice: 1 },
      MEALS: [{ id: 'small', name: '少量', price: 1 }],
      CLOTHES: {},
      findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
      feedStyle: () => 'bowl',
      food: () => ({ canned: '罐頭' }),
      snackList: () => [{ id: 's1', name: '肉乾' }],
      dayKey: () => '2026-12-07'
    },
    PetStore: { save() {} },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), close() {}, open() {} },
    Pet3D: {
      loadThree: () => Promise.resolve(T),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, ex) => new T.MeshToonMaterial(Object.assign({ color: c }, ex || {})),
        mesh: (g, col, x, y, z, sx, sy, sz) => {
          const m = new T.Mesh(g, typeof col === 'string' ? new T.MeshToonMaterial({ color: col }) : col);
          m.position.set(x || 0, y || 0, z || 0);
          m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
          return m;
        },
        buildPet: () => {
          const g = new T.Group();
          g.userData = {
            scale: 1, tl: 0.6, hr: 0.2, th: 0.3, leg: 0.3, upperBase: 0.4, headBase: 0.3,
            upper: makeNode3D('Group'), head: makeNode3D('Group'), jaw: makeNode3D('Mesh'),
            legs: [makeNode3D('Mesh'), makeNode3D('Mesh'), makeNode3D('Mesh'), makeNode3D('Mesh')]
          };
          return g;
        },
        feedProp: () => makeNode3D('Group')
      })
    },
    PetAvatar: {
      build: () => makeNode3D('Group'),
      newAnim: () => ({}),
      animate() {},
      label: (txt) => { const s = new T.Sprite(); s.userData.text = txt; return s; }
    },
    PetPlay: { _animatePet() {} },
    PetSocial: {
      joinLobby: (cb) => { lobbySyncCb = cb; return () => {}; },
      setPresence: (d) => presences.push(d),
      leaveLobby() {},
      closeChat() {},
      petSummary: (p) => ({ id: p.id, name: p.name, breedId: p.breedId })
    },
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, parseInt, isNaN
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'pet-campus.js'), 'utf8'), win);
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'pet-lobby.js'), 'utf8'), win);

  assert(win.PetCampus, 'PetCampus must be exposed on window');

  /* ===== 1. Spatial Grid + 4-side OBB Collision Tests ===== */
  const col = win.PetCampus.createCollider({ x0: -100, x1: 100, z0: -100, z1: 100 }, 16);
  col.addBox({ cx: 0, cz: 0, hx: 5, hz: 5, ry: 0, tag: 'building' });
  // Approach from North (-Z): must push out toward -Z, NOT teleport to +Z!
  const pNorth = { x: 0, z: -4.8 };
  col.collide(pNorth, 0.4);
  assert(pNorth.z <= -5.39, 'North-side collision must push to -Z, got ' + pNorth.z);
  // Approach from West (-X): must push out toward -X
  const pWest = { x: -4.8, z: 0 };
  col.collide(pWest, 0.4);
  assert(pWest.x <= -5.39, 'West-side collision must push to -X, got ' + pWest.x);
  // Approach from East (+X): must push out toward +X
  const pEast = { x: 4.8, z: 0 };
  col.collide(pEast, 0.4);
  assert(pEast.x >= 5.39, 'East-side collision must push to +X, got ' + pEast.x);
  // Approach from South (+Z): must push out toward +Z
  const pSouth = { x: 0, z: 4.8 };
  col.collide(pSouth, 0.4);
  assert(pSouth.z >= 5.39, 'South-side collision must push to +Z, got ' + pSouth.z);

  // Camera block check works in O(1) without Raycaster
  assert.strictEqual(col.isCameraBlocked(0, -6, 0, 1, 3), true, 'Camera ray into box must be detected as blocked');
  assert.strictEqual(col.isCameraBlocked(0, -20, 0, -1, 3), false, 'Camera ray in open space must not be blocked');

  /* ===== 2. Dynamic Day/Night Sky State Tests ===== */
  const skyNoon = win.PetCampus.getSkyState(12.0);
  const skyDusk = win.PetCampus.getSkyState(17.7);
  const skyNight = win.PetCampus.getSkyState(23.0);
  assert.strictEqual(skyNoon.nightFactor, 0, 'Noon must have nightFactor 0');
  assert(skyNoon.sunVisible, 'Sun must be visible at noon');
  assert(skyDusk.nightFactor > 0.1 && skyDusk.nightFactor < 0.7, 'Dusk must be transitional');
  assert(skyNight.nightFactor >= 0.95, 'Midnight must be night');
  assert(skyNight.moonVisible && !skyNight.sunVisible, 'Moon visible and sun hidden at 23:00');
  assert(skyNoon.dirInt > skyNight.dirInt && skyNoon.hemiInt > skyNight.hemiInt, 'Daytime lighting must be brighter than night');

  /* ===== 3. Start Expanded NTU Lobby & Verify All Campus Areas ===== */
  win.PetLobby.start(['dog1']);
  await Promise.resolve();
  await Promise.resolve();
  const lob = win.PetLobby.current();
  assert(lob && lob.state === 'play', 'Lobby must enter play state');
  assert(lob.world.buildings && lob.world.buildings.length >= 50, 'Campus should include 50+ instanced NTU buildings');
  assert(lob.world.discussDoors && lob.world.discussDoors.length === 4, 'Main Library 4 discussion doors preserved');
  assert(lob.world.teleports && lob.world.teleports.length >= 13, 'Campus teleports available');
  assert(lob.cam.far >= 600, 'Camera far plane expanded for realistic full campus');

  // Verify 活大 (First Student Activity Center) hero landmark & teleport
  assert(lob.world.huodaPos, '活大 landmark must exist');
  const huodaLbl = lob.world.labels.find((l) => l.sprite.userData.text && l.sprite.userData.text.includes('活大'));
  assert(huodaLbl, '活大 3D label must exist');
  assert(lob.teleportTo('huoda'), 'Should teleport directly to 活大');
  assert(lob.curZone.includes('活大'), 'Zone at huoda must mention 活大, got ' + lob.curZone);

  // Verify full Palm Blvd (椰林大道) from 正門 z=204 to 總圖前廣場 z=-24 is unobstructed
  for (let z = -24; z <= 204; z += 4) {
    const p = { x: 0, z };
    lob.world.collide(p, 0.35, false);
    assert(Math.abs(p.x) < 0.01 && Math.abs(p.z - z) < 0.01, 'Palm Blvd centerline must be unobstructed at z=' + z);
  }

  /* ===== 4. Route: 獸醫系館 → 獸醫後草皮 → 基隆路斑馬線 → 大停車場 → 臺大動物醫院 ===== */
  assert(lob.teleportTo('vet'), 'Should teleport to 獸醫系館');
  assert(lob.curZone.includes('獸醫'), 'Zone at vet should mention 獸醫, got ' + lob.curZone);
  assert(lob.teleportTo('vet_lawn'), 'Should teleport to 獸醫系後草皮');
  assert.strictEqual(lob.curZone, '獸醫系後草皮', 'Zone must be 獸醫系後草皮');

  // Verify walking continuously from east edge of 獸醫系後草皮 across 基隆路 crosswalk → 大停車場 → 臺大動物醫院大門
  let sawParkingBeforeHospital = false;
  let reachedHospital = false;
  for (let x = 142; x <= 268; x += 2) {
    const pos = { x, z: -168 };
    const hit = lob.world.collide(pos, 0.35, false);
    assert.strictEqual(hit, null, 'Walkway to Animal Hospital should not hit restricted zone at x=' + x);
    assert(Math.abs(pos.x - x) < 0.01 && Math.abs(pos.z + 168) < 0.01, 'Central route to Animal Hospital must be unobstructed at x=' + x);
    const zName = lob.world.zoneAt(pos.x, pos.z);
    if (zName === '臺大動物醫院大停車場' && !reachedHospital) sawParkingBeforeHospital = true;
    if (zName === '臺大附設動物醫院') reachedHospital = true;
  }
  assert(sawParkingBeforeHospital && reachedHospital, 'Route must pass through 大停車場 BEFORE reaching 臺大附設動物醫院');

  /* ===== 5. NTUST (臺科大) Clean Label & Strictly Blocked ===== */
  const ntustLabel = lob.world.labels.find((l) => l.sprite.userData.text && l.sprite.userData.text.includes('臺科大'));
  assert(ntustLabel && ntustLabel.sprite.userData.text === '臺科大', 'NTUST label should cleanly say 臺科大 without 不可進入');
  toasts.length = 0;
  lob.ntustWarnCooldown = 0;
  lob.me.root.position.set(208, 0, -82); // Attempting to walk inside NTUST gate
  lob.collide(lob.me.root.position, 0.35, false);
  assert(lob.me.root.position.x <= 201.6, 'Player must be blocked outside NTUST campus, got x=' + lob.me.root.position.x);
  assert(toasts.some((m) => m.includes('台科大') && m.includes('不能進去')), 'Must warn player that NTUST cannot be entered');

  /* ===== 6. 臺大土地公廟（伯公亭）線上拜拜 & 放天燈服務 ===== */
  const prayLabels = win.PetCampus.PRAY_OPTIONS.map((o) => o.label);
  assert(prayLabels.includes('祈求教授撈撈'), 'PRAY_OPTIONS must include 祈求教授撈撈');
  assert(!prayLabels.some((s) => s.includes('病理') || s.includes('藥理') || s.includes('實診')), 'PRAY_OPTIONS must NOT contain 病理/藥理/實診');

  assert(lob.teleportTo('temple'), 'Should teleport to 臺大土地公廟');
  lob.step(0.05);
  assert.strictEqual(lob.templeBar.style.display, 'flex', 'Proximity bar must appear near 土地公廟');

  // Verify clicking prayBtn opens Temple Modal (not Lantern Modal) and clicking lanternBtn opens Lantern Modal (not Temple Modal)
  lob.prayBtn.click();
  const tModal = lob.templeModal;
  assert(tModal && !lob.lanternModal, 'Clicking prayBtn must open only Temple prayer modal');
  const tSubmit = findAll(tModal, (n) => n.getAttribute && n.getAttribute('data-temple-submit') === '1')[0];
  assert(tSubmit, 'Temple modal must have submit button');
  tSubmit.click();
  assert.strictEqual(lob.prayedCount, 1, 'Prayer count must increment');
  assert(lob.lastFortune && lob.lastFortune.fortune && lob.lastFortune.fortune.poem, 'Must draw a fortune poem');
  const tRes = findAll(tModal, (n) => n.getAttribute && n.getAttribute('data-temple-result') === '1')[0];
  assert.strictEqual(tRes.style.display, 'flex', 'Fortune result card must be visible after praying');

  // Sky Lantern Service via lanternBtn
  assert(lob.teleportTo('lantern'), 'Should teleport to 放天燈廣場');
  lob.lanternBtn.click();
  const lModal = lob.lanternModal;
  assert(lModal && !lob.templeModal, 'Clicking lanternBtn must open only Lantern modal and close Temple modal');
  const lColors = findAll(lModal, (n) => n.getAttribute && n.getAttribute('data-lantern-color'));
  assert(lColors.length >= 5, 'Lantern modal must display lantern color options');
  const lWish = findAll(lModal, (n) => n.getAttribute && n.getAttribute('data-lantern-wish-input') === '1')[0];
  lWish.value = '獸醫國考高分過關！';
  const lSubmit = findAll(lModal, (n) => n.getAttribute && n.getAttribute('data-lantern-submit') === '1')[0];
  lSubmit.click();
  assert.strictEqual(lob.world.activeLanterns.length, 1, 'Releasing a lantern must spawn a 3D sky lantern');
  const y0 = lob.world.activeLanterns[0].group.position.y;
  lob.step(0.5);
  assert(lob.world.activeLanterns[0].group.position.y > y0 + 0.5, 'Released sky lantern must float upward over time');
  assert(presences.some((p) => p.lantern && p.lantern.wish === '獸醫國考高分過關！'), 'Lantern launch must sync via presence');

  // Peer lantern sync spawns peer's lantern too
  lobbySyncCb([{
    code: 'PEER0001', name: '同學A', x: 86, z: 16, ry: 0, look: { g: 'm' },
    lantern: { colorId: 'gold', wish: '大家一起歐趴', x: 86, z: 15, ts: Date.now() }
  }]);
  assert.strictEqual(lob.world.activeLanterns.length, 2, 'Peer lantern launch must spawn in local 3D sky');

  /* ===== 7. 椰林大道測速槍（限速 20 km/h） ===== */
  toasts.length = 0;
  lob.me.root.position.set(0, 0, 5.5);
  lob.yaw = 0;
  // Walking speed (~9.4 km/h) -> safe, no ticket
  lob.setBike(false, true);
  lob.jx = 0; lob.jy = -0.6;
  lob.step(0.05);
  assert.strictEqual(lob.speedBadgeEl.style.display, 'block', 'Speed trap badge must appear in Palm Blvd trap zone');
  assert.strictEqual(lob.speedTickets, 0, 'Walking speed must NOT trigger speed ticket');

  // Riding NTU bicycle (~36 km/h) -> overspeed flash + ticket!
  lob.me.root.position.set(0, 0, 5.5);
  lob.setBike(true, true);
  lob.jx = 0; lob.jy = -1.0;
  lob.step(0.05);
  assert(lob.speedKmh > 20, 'Bicycle speed must exceed 20 km/h, got ' + lob.speedKmh);
  assert.strictEqual(lob.speedTickets, 1, 'Biking over 20 km/h through Palm Blvd trap must trigger radar gun');
  assert(lob.world.speedTrap.flashT > 0, 'Radar gun bulb must flash on overspeed');
  assert(toasts.some((m) => m.includes('測速') && m.includes('20')), 'Overspeed toast must mention speed limit 20');
  lob.jx = 0; lob.jy = 0;

  /* ===== 8. Sky Time Override & Real-time Day/Night Update ===== */
  lob.setTimeOverride(12.0);
  const dayBg = lob.scene.background.c;
  const dayInt = lob.dirLight.intensity;
  lob.setTimeOverride(23.0);
  const nightBg = lob.scene.background.c;
  const nightInt = lob.dirLight.intensity;
  assert.notStrictEqual(dayBg, nightBg, 'Sky background color must change between noon and midnight');
  assert(dayInt > nightInt, 'Directional light must dim at night');

  /* ===== 9. Label Distance Culling & Fixed nearLib Behind Library ===== */
  lob.me.root.position.set(0, 0, -24); // In front of 總圖
  lob.step(0.05);
  assert.strictEqual(lob.libDiscussBar.style.display, 'flex', 'In front of 總圖 must show discussion room bar');
  // Distant labels (like 臺大動物醫院 at x=153, z=-124) must be culled while standing at 總圖
  const hospLabel = lob.world.labels.find((l) => l.sprite.userData.text && l.sprite.userData.text.includes('動物醫院'));
  const libLabel = lob.world.labels.find((l) => l.sprite.userData.text === '總圖書館');
  assert(libLabel && libLabel.sprite.visible === true, 'Nearby 總圖 label must be visible');
  assert(hospLabel && hospLabel.sprite.visible === false, 'Far away 動物醫院 label must be distance-culled');

  // Behind 總圖 (z = -60, 振興草坪/獸醫區) must NOT show 總圖討論室 bar
  lob.me.root.position.set(0, 0, -60);
  lob.step(0.05);
  assert.strictEqual(lob.libDiscussBar.style.display, 'none', 'Behind 總圖 must NOT trigger front library discussion bar');

  /* ===== 10. Campus Map Modal & Fast Travel ===== */
  const mapModal = lob.openCampusMap();
  assert(mapModal, 'Campus map modal must open');
  const hospTp = findAll(mapModal, (n) => n.getAttribute && n.getAttribute('data-teleport-id') === 'hosp_park')[0];
  assert(hospTp, 'Map modal must have Animal Hospital teleport button');
  hospTp.click();
  assert.strictEqual(lob.curZone, '臺大動物醫院大停車場', 'Clicking teleport must move player to Animal Hospital parking lot');

  /* ===== 10b. Peer Bike Visibility & Smooth High-Speed Interpolation ===== */
  const prevPresLen = presences.length;
  lob.setBike(true, true);
  assert(presences.length > prevPresLen && presences[presences.length - 1].bike === true, 'setBike(true) must immediately sync bike:true in presence');
  lob.setBike(false, true);
  assert.strictEqual(presences[presences.length - 1].bike, false, 'setBike(false) must sync bike:false in presence');

  // Peer riding a bike moving 13 units per update must smoothly glide (NOT snap/teleport) and show bikeMesh
  lobbySyncCb([{ code: 'PEER0002', name: '單車同學', x: 0, z: 20, ry: 0, act: 'walk', bike: true, look: { g: 'm' } }]);
  const peer = lob.players['PEER0002'];
  assert(peer && peer.c && peer.c.bikeMesh, 'Remote peer must have bikeMesh attached');
  assert.strictEqual(peer.c.bikeMesh.visible, true, 'Remote peer bikeMesh must be visible when bike:true');
  lobbySyncCb([{ code: 'PEER0002', name: '單車同學', x: 0, z: 33, ry: 0, act: 'walk', bike: true, look: { g: 'm' } }]);
  lob.step(0.1);
  assert(peer.cur.z > 20.5 && peer.cur.z < 23.0, 'Biking peer moving 13 units must smoothly interpolate instead of teleporting, got z=' + peer.cur.z);
  assert.strictEqual(peer.cur.y, 0.14, 'Biking peer must sit at bike height y=0.14');
  // Real map teleport (40 units away) must snap cleanly
  lobbySyncCb([{ code: 'PEER0002', name: '單車同學', x: 0, z: 75, ry: 0, act: 'idle', bike: true, look: { g: 'm' } }]);
  lob.step(0.05);
  assert.strictEqual(peer.cur.z, 75, 'Remote peer real teleport (>28u) must snap cleanly');
  // Dismounting bike hides bikeMesh and returns y=0
  lobbySyncCb([{ code: 'PEER0002', name: '單車同學', x: 0, z: 75, ry: 0, act: 'idle', bike: false, look: { g: 'm' } }]);
  lob.step(0.05);
  assert.strictEqual(peer.c.bikeMesh.visible, false, 'Remote peer bikeMesh must hide when bike:false');
  assert.strictEqual(peer.cur.y, 0, 'Dismounted peer must return to y=0');

  lob.close(true);

  /* ===== 11. Direct Temple Entry Spawn ({ spawn: 'temple' }) & PetUI Entry Button ===== */
  const uiSrc = fs.readFileSync(path.join(rootDir, 'pet-ui.js'), 'utf8');
  assert(uiSrc.includes("data-lobby-temple-entry") && uiSrc.includes("spawn: 'temple'"), 'pet-ui.js must include 土地公廟 direct entry button');
  win.PetLobby.start(['dog1'], { spawn: 'temple' });
  await Promise.resolve();
  await Promise.resolve();
  const lobTemple = win.PetLobby.current();
  assert(lobTemple && lobTemple.state === 'play', 'Temple direct spawn must enter play state');
  assert.strictEqual(lobTemple.curZone, '臺大土地公廟（伯公亭）', 'Direct temple entry must spawn at 臺大土地公廟');
  lobTemple.step(0.05);
  assert.strictEqual(lobTemple.templeBar.style.display, 'flex', 'Direct temple spawn must immediately show temple & lantern buttons');
  lobTemple.close(true);

  console.log('PASS: Full NTU campus expansion, OBB spatial-grid collision, Vet Hall & back lawn, Animal Hospital + big parking lot, NTUST no-entry wall, NTU Earth God Temple online prayer & sky lanterns, Palm Blvd speed gun, dynamic day/night sky, distance label culling, map fast-travel & direct temple entry tests all passed!');
})().catch((e) => {
  console.error('FAIL: pet-campus-expansion.cjs', e);
  process.exit(1);
});
