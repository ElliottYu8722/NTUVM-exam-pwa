'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: tag.toUpperCase(), id: '', title: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    clientWidth: 1024, clientHeight: 768, isConnected: true, classList: { add() {}, remove() {}, contains() { return false; } },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    contains(n) { if (n === this) return true; return this.children.some((c) => c && c.contains && c.contains(n)); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    click() { (this.listeners.click || []).forEach((fn) => fn({ stopPropagation() {}, preventDefault() {}, target: this })); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; }
  };
  return el;
}

function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
    lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  };
}

function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1, color: { set() {}, setHSL() {} }, map: null, needsUpdate: false },
    userData: {}, parent: null, renderOrder: 0,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    clone() { return makeNode3D(this.kind, this.geo, this.mat); },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    lookAt() {}, updateMatrixWorld() {}, localToWorld(v) { return v.add(this.position); },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) {
      const o = makeNode3D('InstancedMesh', g, m);
      o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false };
      o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o;
    }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; return this; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Box3 {
    constructor() { this.min = makeVec(-0.4, 0, -0.4); this.max = makeVec(0.4, 1.7, 0.4); }
    setFromObject() { return this; }
  }
  class Raycaster { setFromCamera() {} set() {} intersectObject() { return []; } intersectObjects() { return []; } }
  class Color { constructor(c) { this.c = c; } set() {} setHSL() {} }
  class Fog { constructor(c, n, f) { this.c = c; this.near = n; this.far = f; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor() { this.type = 'ShapeGeometry'; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) {
      this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
      this.position = makeVec(0, 0, 0); this.lastLook = makeVec(0, 0, 0);
    }
    updateProjectionMatrix() {}
    lookAt(a, b, c) {
      if (typeof a === 'object' && a) this.lastLook.copy(a);
      else this.lastLook.set(a || 0, b || 0, c || 0);
    }
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: new Color(a), groundColor: new Color(b) }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: new Color(a) }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: new Color(a) }); } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1, color: new Color(0xffffff), emissive: new Color(0x000000), emissiveIntensity: 0 }, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Box3, Raycaster, Color, Fog, DataTexture, CanvasTexture, Shape, ShapeGeometry,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), RingGeometry: Geo('Ring'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), DodecahedronGeometry: Geo('Dodecahedron'),
    IcosahedronGeometry: Geo('Icosahedron'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat,
    RepeatWrapping: 1, RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb'
  };
}

function makeCtx() {
  const T = createThreeMock();
  const winListeners = {};
  const storage = {};
  const doc = {
    readyState: 'loading',
    hidden: false,
    head: makeEl('head'),
    body: makeEl('body'),
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          measureText: (t) => ({ width: String(t).length * 22 }),
          fillText() {}, fillRect() {}, beginPath() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {},
          fill() {}, stroke() {}, drawImage() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}
        });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null })
  };

  const ctx = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document: doc,
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    removeEventListener(type, fn) { if (winListeners[type]) winListeners[type] = winListeners[type].filter((f) => f !== fn); },
    dispatchKey(key) { (winListeners.keydown || []).forEach((fn) => fn({ key, target: {} })); },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, JSON, Uint8Array, Uint32Array
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  const base = path.join(__dirname, '..');
  ['pet-core.js', 'pet-3d.js', 'pet-avatar.js', 'pet-play.js', 'pet-lobby.js', 'pet-room.js', 'pet-discuss.js'].forEach((f) => {
    vm.runInNewContext(fs.readFileSync(path.join(base, f), 'utf8'), ctx);
  });
  ctx.Pet3D._setThree(T);
  ctx.Pet3D.loadThree = () => Promise.resolve(T);

  const S = ctx.PetCore.newState();
  ctx.PetCore.createOwner(S, 'BirdWatcher');
  const p = ctx.PetCore.adopt(S, 'shiba', '柴柴', 120, Date.now()).pet;
  const toasts = [];
  const presences = [];
  ctx.PetUI = { state: () => S, toast(t) { toasts.push(t); }, open() {}, close() {}, isOpen: () => true };
  ctx.PetStore = { save() {} };
  ctx.PetSocial = {
    joinLobby: () => () => {},
    leaveLobby() {},
    closeChat() {},
    setPresence(d) { presences.push(d); },
    petSummary: (x) => ({ id: x.id, name: x.name, breedId: x.breedId })
  };
  return { ctx, S, pet: p, toasts, presences, T };
}

(async function run() {
  const { ctx, S, pet, toasts, presences } = makeCtx();
  const REQUIRED_SPECIES = ['sparrow', 'pigeon', 'spotted_dove', 'night_heron', 'white_eye', 'bulbul'];

  /* =====================================================================
   * 1. PARK: Wild Bird NPCs + Bench Sit-Rest + First/Third Person POV
   * ===================================================================== */
  const game = new ctx.PetPlay._Game(pet.id, { sp: 'dog', stroller: true, model: 'cart', go: ['下推車', '上推車'] });
  game.ui();
  game.begin('park');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const pBirds = game.world.birds;
  assert(Array.isArray(pBirds) && pBirds.length >= 40, `Park should spawn flocks of wild birds, got ${pBirds && pBirds.length}`);
  assert(game.world.dustPatches && game.world.dustPatches.length >= 2, 'Park should have dust-bath patches for sparrows');
  const pSpecies = new Set(pBirds.map((b) => b.species));
  for (const sp of REQUIRED_SPECIES) {
    assert(pSpecies.has(sp), `Park missing bird species: ${sp}`);
  }

  // Verify sparrow dust-bath, flying, landing; pigeon/dove ground walk; 地瓜 neck_wiggle -> dash_eat -> eat_gulp
  let sawSparrowDust = false, sawSparrowFly = false, sawSparrowLand = false;
  let sawPigeonWalk = false, sawDoveWalk = false;
  let sawHeronWiggle = false, sawHeronDash = false, sawHeronGulp = false, sawHeronNeckBend = false;
  let sawWhiteEyeFly = false, sawWhiteEyeGround = false;
  let sawBulbulFly = false, sawBulbulGround = false;

  for (let i = 0; i < 240; i++) {
    game.step(0.05);
    for (const b of pBirds) {
      if (b.species === 'sparrow') {
        if (b.state === 'dustbath') {
          sawSparrowDust = true;
          const puffs = b.group.userData.dustPuffs;
          assert(puffs && puffs.some((dp) => dp.m.visible), 'Sparrow dustbath must show dust puff particles');
        }
        if (b.state === 'fly' && b.alt > 0.2) sawSparrowFly = true;
        if ((b.state === 'hop' || b.state === 'peck') && b.alt === 0) sawSparrowLand = true;
      } else if (b.species === 'pigeon' && b.state === 'walk') {
        sawPigeonWalk = true;
      } else if (b.species === 'spotted_dove' && b.state === 'walk') {
        sawDoveWalk = true;
      } else if (b.species === 'night_heron') {
        if (b.state === 'neck_wiggle') {
          sawHeronWiggle = true;
          if (Math.abs(b.group.userData.neckLower.rotation.z) > 0.1 || Math.abs(b.group.userData.neckUpper.rotation.z) > 0.1) {
            sawHeronNeckBend = true;
          }
        }
        if (b.state === 'dash_eat') sawHeronDash = true;
        if (b.state === 'eat_gulp') sawHeronGulp = true;
      } else if (b.species === 'white_eye') {
        if (b.state === 'fly' && b.alt > 0.2) sawWhiteEyeFly = true;
        if ((b.state === 'hop' || b.state === 'peck') && b.alt === 0) sawWhiteEyeGround = true;
      } else if (b.species === 'bulbul') {
        if (b.state === 'fly' && b.alt > 0.2) sawBulbulFly = true;
        if ((b.state === 'hop' || b.state === 'peck') && b.alt === 0) sawBulbulGround = true;
      }
    }
  }
  assert(sawSparrowDust, 'Sparrows must perform dust bathing (砂浴)');
  assert(sawSparrowFly && sawSparrowLand, 'Sparrows must fly and land on ground');
  assert(sawPigeonWalk, 'Pigeons must walk on the ground');
  assert(sawDoveWalk, 'Spotted doves (珠頸斑鳩/朱頸環鳩) must walk on the ground');
  assert(sawHeronWiggle && sawHeronNeckBend, '地瓜 (黑冠麻鷺) must perform signature neck wiggle (扭脖子)');
  assert(sawHeronDash, '地瓜 must dash/sprint to eat (衝刺吃東西)');
  assert(sawHeronGulp, '地瓜 must gulp earthworm after dashing');
  assert(sawWhiteEyeFly && sawWhiteEyeGround, 'White-eyes (綠繡眼) must fly around and land');
  assert(sawBulbulFly && sawBulbulGround, 'Bulbuls (白頭翁) must fly around and land');

  // Park bench sit-and-rest
  assert(game.world.benches && game.world.benches.length >= 12, 'Park should have benches');
  const b0 = game.world.benches[0];
  game.ctl.position.set(b0.frontX, 0, b0.frontZ);
  game.step(0.05);
  assert.strictEqual(game.benchBtn.style.display, '', 'Park bench rest button should appear near bench');
  assert.strictEqual(game.benchBtn.textContent, '坐下休息');
  game.benchBtn.click();
  assert(game.seatedBench === b0, 'Clicking 坐下休息 should sit on nearest park bench');
  assert.strictEqual(game.benchBtn.textContent, '起身');
  game.step(1.2);
  assert(game.restEl.textContent.includes('休息中'), 'Resting indicator should show 休息中');
  // Test 1st-person while seated on park bench
  assert(game.camModeBtn && game.camModeBtn.getAttribute('data-cam-mode-btn') === '1', 'Park must have 1P/3P toggle button');
  game.camModeBtn.click();
  assert.strictEqual(game.firstPerson, true);
  assert.strictEqual(game.camModeBtn.textContent, '第三人稱');
  assert.strictEqual(game.owner.visible, false, 'Owner mesh should hide in 1P on bench');
  game.step(0.1);
  assert(Math.abs(game.cam.position.y - 1.38) < 0.8, '1P seated camera should approach eye height');
  // Moving W should automatically stand up from bench
  game.keys.w = true;
  game.step(0.05);
  game.keys.w = false;
  assert.strictEqual(game.seatedBench, null, 'Moving while seated on park bench should stand up');
  // Toggle back to 3rd person via V hotkey
  ctx.dispatchKey('v');
  assert.strictEqual(game.firstPerson, false, 'V key should toggle back to 3P in Park');
  assert.strictEqual(game.owner.visible, true, 'Owner mesh should be visible again in 3P');

  // Hide / Show bird NPCs button right beside 1P/3P button in Park
  assert(game.birdToggleBtn && game.birdToggleBtn.getAttribute('data-bird-toggle-btn') === '1', 'Park must have hide-birds toggle button');
  assert.strictEqual(game.birdToggleBtn.parentNode, game.camModeBtn.parentNode, 'Park hide-birds button must sit next to 1P/3P button in the same bar');
  assert.strictEqual(game.birdToggleBtn.textContent, '隱藏鳥類');
  assert.strictEqual(game.birdsHidden, false);
  assert.strictEqual(game.world.birdSys.birdsGroup.visible, true);
  assert(game.world.ducks.length >= 5, 'Park should also track pond ducks as bird NPCs');
  assert(game.world.ducks.every((d) => d.g.visible), 'Park pond ducks should start visible');
  const birdPosBeforeHide = pBirds[0].group.position.clone();
  game.birdToggleBtn.click();
  assert.strictEqual(game.birdsHidden, true);
  assert.strictEqual(game.birdToggleBtn.textContent, '顯示鳥類');
  assert.strictEqual(game.birdToggleBtn.getAttribute('data-birds-hidden'), '1');
  assert.strictEqual(game.world.birdSys.birdsGroup.visible, false, 'Park wild birds group should hide');
  assert(pBirds.every((b) => b.group.visible === false), 'Every wild bird in Park should be hidden');
  assert(pBirds.every((b) => !b.groundWorm || b.groundWorm.visible === false), 'Heron worms should also hide when birds are hidden');
  assert.strictEqual(game.world.ducksGroup.visible, false, 'Park ducks group should hide');
  assert(game.world.ducks.every((d) => d.g.visible === false), 'Every pond duck in Park should hide');
  game.step(0.1);
  assert.strictEqual(pBirds[0].group.position.x, birdPosBeforeHide.x, 'Hidden wild birds should pause updates');
  assert.strictEqual(pBirds[0].group.position.z, birdPosBeforeHide.z, 'Hidden wild birds should pause updates');
  // Keep hidden in localStorage to verify persistence into Grass, Forest & Lobby!
  game.close(false);

  // Grass & Forest scenes also have duck bird NPCs -> button next to 1P/3P & inherits hidden preference
  for (const mapId of ['grass', 'forest']) {
    const gMap = new ctx.PetPlay._Game(pet.id, { sp: 'dog' });
    gMap.ui();
    gMap.begin(mapId);
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    assert(gMap.world.hasBirdNpcs && gMap.world.ducks.length >= 2, `${mapId} should have duck bird NPCs`);
    assert(gMap.birdToggleBtn && gMap.birdToggleBtn.parentNode === gMap.camModeBtn.parentNode, `${mapId} must place hide-birds button next to 1P/3P button`);
    assert.strictEqual(gMap.birdsHidden, true, `${mapId} should inherit saved hidden-birds preference`);
    assert.strictEqual(gMap.birdToggleBtn.textContent, '顯示鳥類');
    assert.strictEqual(gMap.world.ducksGroup.visible, false);
    gMap.birdToggleBtn.click();
    assert.strictEqual(gMap.birdsHidden, false);
    assert.strictEqual(gMap.birdToggleBtn.textContent, '隱藏鳥類');
    assert.strictEqual(gMap.world.ducksGroup.visible, true);
    assert(gMap.world.ducks.every((d) => d.g.visible === true));
    // Hide again before entering Lobby to test cross-scene persistence to Lobby
    gMap.birdToggleBtn.click();
    assert.strictEqual(gMap.birdsHidden, true);
    gMap.close(false);
  }

  /* =====================================================================
   * 2. LOBBY: Wild Bird NPCs + Sit-Rest (not just study!) + 1P/3P POV
   * ===================================================================== */
  ctx.PetLobby.start([pet.id]);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lob = ctx.PetLobby.current();
  assert(lob && lob.world, 'Lobby should mount cleanly');
  assert(lob.world.birds && lob.world.birds.length >= 35, 'Lobby should spawn wild bird NPCs');
  const lSpecies = new Set(lob.world.birds.map((b) => b.species));
  for (const sp of REQUIRED_SPECIES) {
    assert(lSpecies.has(sp), `Lobby missing bird species: ${sp}`);
  }
  assert(lob.world.benches && lob.world.benches.length >= 4, 'Lobby should have boulevard benches for resting');
  assert(lob.restBtn && lob.restBtn.getAttribute('data-lobby-rest-btn') === '1', 'Lobby should have 坐下休息 button');
  assert(lob.camModeBtn && lob.camModeBtn.getAttribute('data-cam-mode-btn') === '1', 'Lobby should have 1P/3P toggle button');

  // Sit and rest on a lobby boulevard bench (not studying!)
  const lb0 = lob.world.benches[0];
  lob.me.root.position.set(lb0.x + 1.5, 0, lb0.z);
  lob.restBtn.click();
  assert(lob.seat && lob.sitMode === 'rest', 'Lobby rest button should sit in rest mode');
  for (let i = 0; i < 40; i++) lob.step(0.1);
  assert.strictEqual(lob.sitting, true, 'Avatar should arrive and sit down on lobby bench');
  assert(lob.studyEl.textContent.includes('休息中'), `Expected 休息中 banner, got ${lob.studyEl.textContent}`);
  assert.strictEqual(lob.liveStudySec(), 0, 'Rest mode must not count as study time');
  assert.strictEqual(presences[presences.length - 1].act, 'sit', 'Presence should broadcast sit (not study) while resting');

  // Stand up, walk to a wooden table, rest there, then switch seamlessly to study!
  lob.standUp();
  assert.strictEqual(lob.seat, null);
  const tb0 = lob.world.tables[0];
  lob.me.root.position.set(tb0.x, 0, tb0.z + 2.0);
  lob.restBtn.click();
  assert(lob.seat && lob.sitMode === 'rest' && lob.seat.s.kind === 'table', 'Should be able to sit and rest at lobby wooden table too');
  for (let i = 0; i < 30; i++) lob.step(0.1);
  assert.strictEqual(lob.sitting, true);
  // Switch directly from rest -> study at same table
  lob.studyBtn.click();
  assert.strictEqual(lob.sitMode, 'study', 'Should seamlessly switch from rest to study at wooden table');
  // Switch back from study -> rest at same table
  lob.restBtn.click();
  assert.strictEqual(lob.sitMode, 'rest', 'Should seamlessly switch from study to rest at wooden table');

  // Lobby 1P / 3P toggle
  lob.camModeBtn.click();
  assert.strictEqual(lob.firstPerson, true);
  assert.strictEqual(lob.me.root.visible, false, 'Lobby avatar should hide in 1P');
  lob.step(0.1);
  lob.camModeBtn.click();
  assert.strictEqual(lob.firstPerson, false);
  assert.strictEqual(lob.me.root.visible, true);

  // Lobby hide/show bird NPCs button right beside 1P/3P button (inherited hidden=true from Park/Play)
  assert(lob.birdToggleBtn && lob.birdToggleBtn.getAttribute('data-bird-toggle-btn') === '1', 'Lobby must have hide-birds toggle button');
  assert.strictEqual(lob.birdToggleBtn.parentNode, lob.camModeBtn.parentNode, 'Lobby hide-birds button must sit next to 1P/3P button in the same bar');
  assert.strictEqual(lob.birdsHidden, true, 'Lobby should inherit saved hidden-birds preference');
  assert.strictEqual(lob.birdToggleBtn.textContent, '顯示鳥類');
  assert.strictEqual(lob.world.birdSys.birdsGroup.visible, false);
  assert(lob.world.birds.every((b) => b.group.visible === false), 'All Lobby birds should start hidden when preference is saved');
  lob.birdToggleBtn.click();
  assert.strictEqual(lob.birdsHidden, false);
  assert.strictEqual(lob.birdToggleBtn.textContent, '隱藏鳥類');
  assert.strictEqual(lob.world.birdSys.birdsGroup.visible, true);
  assert(lob.world.birds.every((b) => b.group.visible === true), 'Clicking 顯示鳥類 should restore all Lobby birds');
  lob.birdToggleBtn.click();
  assert.strictEqual(lob.birdsHidden, true);
  assert.strictEqual(lob.birdToggleBtn.textContent, '顯示鳥類');
  assert.strictEqual(lob.world.birdSys.birdsGroup.visible, false);
  lob.birdToggleBtn.click();
  assert.strictEqual(lob.birdsHidden, false);
  lob.close(true);

  /* =====================================================================
   * 3. STAGE (pet-3d.js): 1P / 3P POV Toggle
   * ===================================================================== */
  const stageBox = makeEl('div');
  const stage = await ctx.Pet3D.mount(stageBox);
  stage.setPet(pet);
  stage.setActive(true);
  assert(stage.camModeBtn && stage.camModeBtn.getAttribute('data-cam-mode-btn') === '1', 'Pet3D Stage must have 1P/3P button');
  assert.strictEqual(stage.birdToggleBtn, undefined, 'Stage has no bird NPCs so must not show hide-birds button');
  assert.strictEqual(stage.firstPerson, false);
  stage.camModeBtn.click();
  assert.strictEqual(stage.firstPerson, true);
  assert.strictEqual(stage.pet.visible, false, 'Pet should hide in Stage 1P pet-eye view');
  stage.stepCam(0.1);
  stage.camModeBtn.click();
  assert.strictEqual(stage.firstPerson, false);
  assert.strictEqual(stage.pet.visible, true);
  stage.dispose();

  /* =====================================================================
   * 4. MY ROOM (pet-room.js): 1P / 3P POV Toggle + Wall Visibility
   * ===================================================================== */
  ctx.PetRoom.start(pet.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = ctx.PetRoom.current();
  assert(room && room.camModeBtn && room.camModeBtn.getAttribute('data-cam-mode-btn') === '1', 'Room must have 1P/3P button');
  assert.strictEqual(room.birdToggleBtn, undefined, 'Room has no bird NPCs so must not show hide-birds button');
  room.camModeBtn.click();
  assert.strictEqual(room.firstPerson, true);
  assert.strictEqual(room.me.root.visible, false, 'Room avatar should hide in 1P');
  room.step(0.1);
  const rw = room.world.walls;
  assert(rw.front.visible && rw.back.visible && rw.left.visible && rw.right.visible, 'All 4 walls should stay visible in Room 1P mode');
  room.camModeBtn.click();
  assert.strictEqual(room.firstPerson, false);
  assert.strictEqual(room.me.root.visible, true);
  room.close(true);

  /* =====================================================================
   * 5. DISCUSSION ROOM (pet-discuss.js): 1P / 3P POV Toggle + Wall Visibility
   * ===================================================================== */
  const created = await ctx.PetDiscuss.createRoom({ name: '賞鳥討論室', seatCount: 4 });
  assert(created && created.ok && created.room, 'createRoom should succeed');
  await ctx.PetDiscuss.enterRoom(created.room.id, created.room.password);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const disc = ctx.PetDiscuss.current();
  assert(disc && disc.camModeBtn && disc.camModeBtn.getAttribute('data-cam-mode-btn') === '1', 'DiscussRoom must have 1P/3P button');
  assert.strictEqual(disc.birdToggleBtn, undefined, 'DiscussRoom has no bird NPCs so must not show hide-birds button');
  disc.camModeBtn.click();
  assert.strictEqual(disc.firstPerson, true);
  assert.strictEqual(disc.me.root.visible, false, 'DiscussRoom avatar should hide in 1P');
  disc.step(0.1);
  const dw = disc.world.walls;
  assert(dw.front.visible && dw.back.visible && dw.left.visible && dw.right.visible && dw.ceil.visible, 'All walls & ceiling should stay visible in DiscussRoom 1P mode');
  disc.camModeBtn.click();
  assert.strictEqual(disc.firstPerson, false);
  assert.strictEqual(disc.me.root.visible, true);
  disc.close(true);

  /* =====================================================================
   * 6. STRIPED TURTLE (斑龜 / Mauremys sinensis): Core, 3D Anatomy & Outfits
   * ===================================================================== */
  const stBreed = ctx.PetCore.breed('stripedTurtle');
  assert(stBreed && stBreed.name === '斑龜' && stBreed.sp === 'turtle', 'stripedTurtle breed should exist under turtle');
  S.owner.level = 2;
  const stAdopt = ctx.PetCore.adopt(S, 'stripedTurtle', '阿斑', 120, Date.now());
  assert(stAdopt.ok && stAdopt.pet, 'Should be able to adopt 斑龜');
  const stPet = stAdopt.pet;
  const stMesh = ctx.Pet3D._i().buildPet(stPet, 1);
  assert(stMesh && stMesh.userData && stMesh.userData.stripedTurtle === true, '斑龜 3D mesh should set stripedTurtle flag');
  assert(stMesh.userData.neckStripes && stMesh.userData.neckStripes.length >= 20, '斑龜 should have dense yellow-green head/neck stripes');
  assert(stMesh.userData.plastronSpots && stMesh.userData.plastronSpots.length >= 12, '斑龜 should have spotted yellow plastron bridge');
  assert(stMesh.userData.legs && stMesh.userData.legs.length === 4, '斑龜 should have 4 striped legs');
  assert(stMesh.userData.tail && stMesh.userData.tail.children.length >= 3, '斑龜 should have long striped tail');
  // Test wearing all clothes on 斑龜
  const allClothes = Object.keys(ctx.PetCore.CLOTHES || {});
  for (const ck of allClothes) {
    const dressed = ctx.Pet3D._i().buildPet(Object.assign({}, stPet, { wear: ck, items: { clothes: { [ck]: true } } }), 1);
    assert(dressed && dressed.children.length > 0, `斑龜 should build cleanly wearing outfit ${ck}`);
  }

  console.log('PASS: Wild bird NPCs (sparrow dustbath, pigeon, spotted dove, 地瓜 neck-wiggle dash-eat, white-eye, bulbul), Park & Lobby bench sit-rest, 1P/3P camera toggle across all 5 3D scenes, and 斑龜 (stripedTurtle) passed!');
})().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
