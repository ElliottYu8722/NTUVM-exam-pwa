'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { if (c) { c.parent = this; this.children.push(c); } return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    clone() { return makeNode3D(this.kind, this.geo, this.mat); },
    rotateX(a) { this.rotation.x += a; return this; },
    rotateY(a) { this.rotation.y += a; return this; },
    rotateZ(a) { this.rotation.z += a; return this; },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    localToWorld(v) { return v.add(this.position); },
    getWorldPosition(v) { return v.copy(this.position); },
    updateMatrixWorld() {},
    lookAt() {}
  };
}
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Box3 { constructor() { this.min = makeVec(-0.4, 0, -0.4); this.max = makeVec(0.4, 1.7, 0.4); } setFromObject() { return this; } getSize(v) { return v.set(0.8, 1.7, 0.8); } getCenter(v) { return v.set(0, 0.85, 0); } }
  class Color { constructor(c) { this.c = c; } set(c) { this.c = c; return this; } }
  class Fog { constructor() {} }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor(s) { this.type = 'ShapeGeometry'; this.shape = s; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } lookAt() {} updateProjectionMatrix() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  const Geo = (type) => function (...args) { return { type, args, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1 }, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Box3, Color, Fog, DataTexture, CanvasTexture, Shape, ShapeGeometry,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight,
    BoxGeometry: Geo('BoxGeometry'), PlaneGeometry: Geo('PlaneGeometry'), CircleGeometry: Geo('CircleGeometry'), RingGeometry: Geo('RingGeometry'),
    CylinderGeometry: Geo('CylinderGeometry'), SphereGeometry: Geo('SphereGeometry'), CapsuleGeometry: Geo('CapsuleGeometry'),
    ConeGeometry: Geo('ConeGeometry'), TorusGeometry: Geo('TorusGeometry'), DodecahedronGeometry: Geo('DodecahedronGeometry'),
    IcosahedronGeometry: Geo('IcosahedronGeometry'), OctahedronGeometry: Geo('OctahedronGeometry'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat,
    RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb'
  };
}
function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', value: '', checked: false, disabled: false,
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, isConnected: true,
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    click() {
      const ev = { target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} };
      if (typeof this.onclick === 'function') this.onclick(ev);
      (this.listeners.click || []).forEach((fn) => fn(ev));
    },
    querySelector(sel) {
      if (sel.startsWith('#')) return findAll(this, (n) => n.id === sel.slice(1))[0] || null;
      return null;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; },
    getContext() {
      return {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
        fillRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, fillText() {}, save() {}, restore() {},
        measureText: (t) => ({ width: String(t || '').length * 20 }),
        createLinearGradient() { return { addColorStop() {} }; }
      };
    },
    classList: { add() {}, remove() {}, contains() { return false; } }
  };
}
function findAll(root, pred, out = []) {
  if (!root) return out;
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

// Strict Firestore emulator enforcing production petLobby security rules!
// Rules: petLobby/{docId} requires docId matching /^[A-Z0-9]{8}$/ and numeric top-level `ts`!
function createStrictFirestore() {
  const docs = new Map();
  const subs = new Map();
  function checkPetLobbyWrite(col, id, data) {
    if (col === 'petLobby') {
      if (!/^[A-Z0-9]{8}$/.test(id)) {
        const err = new Error('PERMISSION_DENIED: petLobby docId must match ^[A-Z0-9]{8}$, got ' + id);
        err.code = 'permission-denied';
        return err;
      }
      if (!data || typeof data.ts !== 'number' || !isFinite(data.ts)) {
        const err = new Error('PERMISSION_DENIED: petLobby write requires numeric top-level ts');
        err.code = 'permission-denied';
        return err;
      }
    }
    return null;
  }
  function emit(key) {
    const data = docs.get(key);
    const snap = { exists: !!data, data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined) };
    (subs.get(key) || []).forEach((fn) => fn(snap));
  }
  return {
    docs,
    collection(col) {
      return {
        doc(id) {
          const key = col + '/' + id;
          return {
            onSnapshot(cb, errCb) {
              if (col === 'petLobby' && !/^[A-Z0-9]{8}$/.test(id)) {
                if (errCb) errCb(Object.assign(new Error('PERMISSION_DENIED'), { code: 'permission-denied' }));
                return () => {};
              }
              if (!subs.has(key)) subs.set(key, []);
              subs.get(key).push(cb);
              emit(key);
              return () => subs.set(key, (subs.get(key) || []).filter((x) => x !== cb));
            },
            set(payload, opts) {
              const err = checkPetLobbyWrite(col, id, payload);
              if (err) return Promise.reject(err);
              const prev = docs.get(key) || {};
              let next;
              if (opts && opts.merge) {
                next = Object.assign({}, prev, payload);
                if (prev.members && payload.members) next.members = Object.assign({}, prev.members, payload.members);
                if (prev.posts && payload.posts) next.posts = Object.assign({}, prev.posts, payload.posts);
              } else {
                next = JSON.parse(JSON.stringify(payload));
              }
              docs.set(key, next);
              emit(key);
              return Promise.resolve();
            },
            update(patch) {
              const err = checkPetLobbyWrite(col, id, patch);
              if (err) return Promise.reject(err);
              const prev = JSON.parse(JSON.stringify(docs.get(key) || {}));
              Object.keys(patch).forEach((k) => {
                if (k.startsWith('members.')) {
                  const mk = k.slice('members.'.length);
                  prev.members = prev.members || {};
                  if (patch[k] && patch[k].__delete) delete prev.members[mk];
                  else prev.members[mk] = patch[k];
                } else {
                  prev[k] = patch[k];
                }
              });
              docs.set(key, prev);
              emit(key);
              return Promise.resolve();
            }
          };
        }
      };
    }
  };
}

function makeBaseCtx(strictDb) {
  const T = createThreeMock();
  const storage = {};
  const body = makeEl('body');
  const head = makeEl('head');
  const doc = {
    readyState: 'complete', head, body,
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById: () => null, addEventListener() {}, removeEventListener() {}
  };
  const ctx = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document: doc,
    db: strictDb,
    firebase: { firestore: { FieldValue: { delete: () => ({ __delete: true }) } } },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {}, CustomEvent: function () {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, JSON, Set, Map, Uint8Array, Uint32Array, parseInt, parseFloat, isNaN, isFinite
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
  ctx.Pet3D._setThree(T);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-avatar.js'), 'utf8'), ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), ctx);
  return { ctx, T, body };
}

(async function run() {
  /* =========================================================================
   * 1. WALK MAPS LIVE MULTIPLAYER under STRICT Firestore petLobby rules
   * ========================================================================= */
  const strictDb = createStrictFirestore();
  const c1 = makeBaseCtx(strictDb), c2 = makeBaseCtx(strictDb);
  const S1 = c1.ctx.PetCore.newState(); c1.ctx.PetCore.createOwner(S1, '小明'); const p1 = c1.ctx.PetCore.adopt(S1, 'shiba', '阿柴', 80, Date.now()).pet;
  const S2 = c2.ctx.PetCore.newState(); c2.ctx.PetCore.createOwner(S2, '小美'); const p2 = c2.ctx.PetCore.adopt(S2, 'flatCatOrange', '橘扁扁', 80, Date.now()).pet;
  c1.ctx.PetUI = { state: () => S1, toast() {}, open() {}, close() {} }; c1.ctx.PetStore = { save() {} };
  c2.ctx.PetUI = { state: () => S2, toast() {}, open() {}, close() {} }; c2.ctx.PetStore = { save() {} };

  for (const sceneId of ['grass', 'forest', 'park']) {
    const docId = c1.ctx.PetPlay._walkDocId(sceneId);
    assert(/^[A-Z0-9]{8}$/.test(docId), `${sceneId} walk docId must match ^[A-Z0-9]{8}$ (got ${docId})`);
    const g1 = new c1.ctx.PetPlay._Game(p1.id, { sp: 'dog' }); g1.ui(); g1.begin(sceneId);
    const g2 = new c2.ctx.PetPlay._Game(p2.id, { sp: 'cat' }); g2.ui(); g2.begin(sceneId);
    await new Promise((r) => setTimeout(r, 25));
    const stored = strictDb.docs.get('petLobby/' + docId);
    assert(stored && stored.kind === 'walk_shared' && typeof stored.ts === 'number', `${sceneId} must pass strict Firestore petLobby rules`);
    assert(g1.peers[S2.owner.friendCode], `Player 1 must see Player 2 live on ${sceneId}`);
    assert(g2.peers[S1.owner.friendCode], `Player 2 must see Player 1 live on ${sceneId}`);
    assert.strictEqual(g1.onlineEl.textContent, '線上 2 人');
    g1.close(false); g2.close(false);
    await new Promise((r) => setTimeout(r, 15));
  }
  console.log('PASS [1/6]: Walk maps (grass/forest/park) pass strict Firestore petLobby rules & show live multiplayer');

  /* =========================================================================
   * 2. AVATAR PLASTICITY, HAIR, BODY BUILD, ACCESSORIES, VM WATCH & CLOTHES
   * ========================================================================= */
  const env = makeBaseCtx(strictDb);
  const C = env.ctx.PetCore, AV = env.ctx.PetAvatar;
  const LK = C.LOOK;
  assert.strictEqual(LK.body.length, 3, 'Must have 3 body builds: 瘦, 適中, 胖');
  assert(LK.hair.length >= 12, 'Must have expanded beautified hair styles');
  assert(LK.top.includes('Polo 衫') && LK.top.includes('毛茸茸外套') && LK.top.includes('風衣外套') && LK.top.includes('Vet life 棉連帽外套') && LK.top.includes('襯衫'), 'Must include requested tops/jackets');
  assert(LK.bottom.includes('寬深色牛仔褲') && LK.bottom.includes('淡藍牛仔褲') && LK.bottom.includes('工裝褲'), 'Must include requested pants');
  assert(LK.earring.length >= 6, 'Must include earring styles');
  assert(LK.glasses.length >= 6, 'Must include sunglasses styles');
  assert(LK.neckCharm.includes('小蝴蝶') && LK.neckCharm.includes('相扣兩環') && LK.neckCharm.includes('相扣三環'), 'Must include butterfly, 2-ring, 3-ring necklace charms');
  assert(LK.vmWatch.length >= 7, 'Must include VM watch left/right variants');

  // Build & animate every single hairstyle, top, bottom, body build, glasses, earring, necklace, bracelets & VM watch!
  for (let b = 0; b < LK.body.length; b++) {
    const g = AV.build(Object.assign(C.defaultLook('m'), { body: b }));
    assert.strictEqual(g.userData.bodyType, b);
    AV.animate(g, AV.newAnim(), 0.05, 'walk');
  }
  for (let h = 0; h < LK.hair.length; h++) {
    const g = AV.build(Object.assign(C.defaultLook(h % 2 ? 'f' : 'm'), { hair: h }));
    AV.animate(g, AV.newAnim(), 0.05, 'run');
  }
  for (let t = 0; t < LK.top.length; t++) {
    const g = AV.build(Object.assign(C.defaultLook('f'), { top: t, bottom: t % LK.bottom.length }));
    if (t === 9) assert.strictEqual(g.userData.acc.vetLife, true, 'Vet life hoodie must render Vet life graphic');
    AV.animate(g, AV.newAnim(), 0.05, 'wave');
  }
  const fullAccLook = Object.assign(C.defaultLook('f'), {
    body: 2, hair: 7, top: 9, bottom: 4,
    earring: 5, glasses: 2,
    neckMetal: 1, neckThick: 2, neckCharm: 3,
    braceLMetal: 1, braceLThick: 2,
    braceRMetal: 2, braceRThick: 0,
    vmWatch: 1
  });
  const fullAv = AV.build(fullAccLook);
  assert.strictEqual(fullAv.userData.acc.earring, 5);
  assert.strictEqual(fullAv.userData.acc.glasses, 2);
  assert.strictEqual(fullAv.userData.acc.necklace.charm, 3);
  assert.strictEqual(fullAv.userData.acc.braceletLeft.metal, 1);
  assert.strictEqual(fullAv.userData.acc.braceletRight.metal, 2);
  assert.strictEqual(fullAv.userData.acc.vmWatch.side, 'left');
  console.log('PASS [2/6]: Avatar plasticity, 12 hairstyles, body builds (瘦/適中/胖), earrings, necklaces, sunglasses, L/R bracelets, VM watch & new outfits built & animated cleanly');

  /* =========================================================================
   * 3. SQUIRREL CLIMBING DOWN & PERCHING ORIENTATION + TRUNK PROXIMITY
   * ========================================================================= */
  const I = env.ctx.Pet3D._i();
  const tree = { x: 7.6, z: 10.0, r: 0.24, h: 4.2 };
  const sqSys = I.createWildSquirrels({ seed: 105, count: 4, area: { shape: 'rect', x0: -20, x1: 20, z0: -20, z1: 20 }, trees: [tree] });
  const sq = sqSys.squirrels[0];
  assert(sq && sq.tree, 'First squirrel should start climbing a tree');
  assert(sq.tree.r - tree.r <= 0.10, `Squirrel must hug tree trunk tightly (gap=${(sq.tree.r - tree.r).toFixed(3)})`);

  function worldVecAfterBodyAndRoot(localV, bodyRx, rootRy) {
    // 1) rotate around X by bodyRx
    const y1 = localV[1] * Math.cos(bodyRx) - localV[2] * Math.sin(bodyRx);
    const z1 = localV[1] * Math.sin(bodyRx) + localV[2] * Math.cos(bodyRx);
    const x1 = localV[0];
    // 2) rotate around Y by rootRy
    const x2 = x1 * Math.cos(rootRy) + z1 * Math.sin(rootRy);
    const z2 = -x1 * Math.sin(rootRy) + z1 * Math.cos(rootRy);
    return [x2, y1, z2];
  }
  function checkTreeBelly(stateName) {
    sq.state = stateName; sq.timer = 5; sq.climbY = 2.0;
    sqSys.update(1.0, 0.05);
    const g = sq.group, U = g.userData;
    const bellyWorld = worldVecAfterBodyAndRoot([0, -1, 0], U.body.rotation.x, g.rotation.y);
    const headWorld = worldVecAfterBodyAndRoot([0, 0, 1], U.body.rotation.x, g.rotation.y);
    const toTreeX = sq.tree.x - g.position.x, toTreeZ = sq.tree.z - g.position.z;
    const d = Math.hypot(toTreeX, toTreeZ);
    const dotInward = (bellyWorld[0] * toTreeX + bellyWorld[2] * toTreeZ) / d;
    assert(dotInward > 0.9, `Squirrel belly/paws must face INTO trunk during ${stateName} (dot=${dotInward.toFixed(3)})`);
    if (stateName === 'climb_up') assert(headWorld[1] > 0.9, 'Head must point UP during climb_up');
    if (stateName === 'climb_down') assert(headWorld[1] < -0.9, 'Head must point DOWN during climb_down');
  }
  checkTreeBelly('climb_up');
  checkTreeBelly('perch_tree');
  checkTreeBelly('climb_down');
  console.log('PASS [3/6]: Squirrel faces tree trunk with paws gripping bark during climb_up, perch_tree & climb_down');

  /* =========================================================================
   * 4. STUDY ANALYTICS: DAILY GOAL CALENDAR + SUBJECT/HOURS + COMMUNITY BOARD
   * ========================================================================= */
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), env.ctx);
  const SStudy = C.newState(); C.createOwner(SStudy, '學霸小明');
  env.ctx.PetUI = { state: () => SStudy, toast() {}, open() {}, close() {} };
  env.ctx.PetStore = { save() {} };
  const todayDk = C.dayKey(Date.now());
  C.recordStudy(SStudy, 5400, 'room', Date.now()); // 90 min studied today
  const gAdd1 = C.addStudyGoal(SStudy, todayDk, '獸醫病理學', 1.0);
  const gAdd2 = C.addStudyGoal(SStudy, todayDk, '獸醫藥理學', 0.5);
  assert(gAdd1.ok && gAdd2.ok, 'Should add subject goals with hours');
  const sumToday = C.studyDaySummary(SStudy, todayDk, 0, Date.now());
  assert.strictEqual(sumToday.goalHours, 1.5);
  assert.strictEqual(sumToday.studiedMin, 90);
  assert.strictEqual(sumToday.achieved, true, '90 min studied meets 1.5h goal');

  const modal = env.ctx.PetLobby.shared.openStudyStats(env.body, SStudy, 0);
  assert(modal, 'Study modal must open');
  // Switch to calendar tab
  const calTabBtn = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-study-tab') === 'calendar')[0];
  assert(calTabBtn, 'Must have calendar tab');
  calTabBtn.click();
  const todayCell = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-cal-day') === todayDk)[0];
  assert(todayCell && todayCell.textContent.includes('達成'), 'Calendar day cell must display goal achieved badge');
  // Add another goal via calendar UI
  const subInp = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-goal-subject-input') === '1')[0];
  const hrInp = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-goal-hours-input') === '1')[0];
  const addGoalBtn = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-goal-add-btn') === '1')[0];
  subInp.value = '獸醫公共衛生學'; hrInp.value = '0.5';
  addGoalBtn.click();
  assert.strictEqual(C.getStudyGoals(SStudy, todayDk).length, 3, 'UI add button must persist 3rd goal');
  // Click share to community board -> posts to strict Firestore petLobby/STDBRD01!
  const shareBtn = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-goal-share-btn') === '1')[0];
  shareBtn.click();
  const txtArea = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-board-text') === '1')[0];
  const postBtn = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-board-submit') === '1')[0];
  assert(txtArea && postBtn, 'Share button must open board composer');
  txtArea.value = '今天把病理跟藥理都讀完了，超有成就感！';
  postBtn.click();
  await new Promise((r) => setTimeout(r, 20));
  const boardDocId = env.ctx.PetLobby.shared.STUDY_BOARD_DOC_ID;
  assert(/^[A-Z0-9]{8}$/.test(boardDocId), 'Study board docId must be exact 8-char [A-Z0-9]{8}');
  const boardDoc = strictDb.docs.get('petLobby/' + boardDocId);
  assert(boardDoc && boardDoc.kind === 'study_board' && typeof boardDoc.ts === 'number', 'Study board must pass strict Firestore rules');
  const postIds = Object.keys(boardDoc.posts || {});
  assert.strictEqual(postIds.length, 1, 'Posted study share must be saved in Firestore');
  assert(boardDoc.posts[postIds[0]].text.includes('病理跟藥理'), 'Post text must be saved');
  assert.strictEqual(boardDoc.posts[postIds[0]].minutes, 90, 'Post minutes must reflect studied minutes');
  console.log('PASS [4/6]: Study daily goal calendar, subject/hours planner & Firestore study community board passed');

  /* =========================================================================
   * 5. FLAT-FACED CATS (橘貓 & 灰色) DETAILED ANATOMY & OUTFITS
   * ========================================================================= */
  const SCat = C.newState(); SCat.coins = 5000; C.createOwner(SCat, 'CatLover'); SCat.owner.level = 5;
  const regOrange = C.adopt(SCat, 'orange', '普通橘貓', 100, Date.now()).pet;
  const flatOrange = C.adopt(SCat, 'flatCatOrange', '扁臉橘', 100, Date.now()).pet;
  const flatGray = C.adopt(SCat, 'flatCatGray', '扁臉灰', 100, Date.now()).pet;
  assert.strictEqual(C.breed('flatCatOrange').name, '扁臉貓（橘貓）');
  assert.strictEqual(C.breed('flatCatGray').name, '扁臉貓（灰色）');

  const regMesh = I.buildPet(regOrange, 1);
  const foMesh = I.buildPet(flatOrange, 1);
  const fgMesh = I.buildPet(flatGray, 1);
  assert.strictEqual(foMesh.userData.flatFace, true);
  assert.strictEqual(fgMesh.userData.flatFace, true);
  assert(foMesh.userData.flatFaceDetails.length >= 25, 'Flat-faced orange cat must have rich sculpted facial details');
  assert(fgMesh.userData.flatFaceDetails.length >= 25, 'Flat-faced gray cat must have rich sculpted facial details');
  // Head must be flatter (smaller Z scale) and wider (larger X scale) than regular cat!
  const regHeadSphere = regMesh.userData.head.children[0];
  const flatHeadSphere = foMesh.userData.head.children[0];
  assert(flatHeadSphere.scale.z < regHeadSphere.scale.z, 'Flat-faced cat head must be noticeably flatter front-to-back');
  assert(flatHeadSphere.scale.x > regHeadSphere.scale.x, 'Flat-faced cat head must be noticeably wider');
  ['gold', 'xmas', 'varsity', 'vet'].forEach((ck) => {
    assert(C.buyItem(SCat, flatOrange.id, ck).ok);
    const dressed = I.buildPet(flatOrange, 1);
    env.ctx.PetPlay._animatePet(dressed, { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 }, 0.1, 'walk');
  });
  console.log('PASS [5/6]: Flat-faced cats (扁臉貓 橘貓 & 灰色) built with distinct detailed anatomy & outfits');

  /* =========================================================================
   * 6. STRIPED TURTLE (斑龜) BACK STICK REMOVED
   * ========================================================================= */
  const turtle = C.adopt(SCat, 'stripedTurtle', '阿斑', 100, Date.now()).pet;
  const tMesh = I.buildPet(turtle, 1);
  assert.strictEqual(tMesh.userData.stripedTurtle, true);
  const backSticks = (tMesh.userData.upper.children || []).filter((c) => c.geo && c.geo.type === 'CapsuleGeometry' && c.position.y > tMesh.userData.th * 1.1);
  assert.strictEqual(backSticks.length, 0, 'Striped turtle must have NO protruding CapsuleGeometry stick on top of its back');
  assert(tMesh.userData.neckStripes.length >= 20, 'Striped turtle must retain its signature yellow-green neck stripes');
  assert(tMesh.userData.plastronSpots.length >= 12, 'Striped turtle must retain its plastron spots');
  console.log('PASS [6/6]: Striped turtle back stick removed cleanly while preserving all turtle anatomy');

  console.log('ALL 6/6 REQUIREMENTS VERIFIED AND PASSED!');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
