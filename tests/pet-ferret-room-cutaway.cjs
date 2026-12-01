'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
}
function makeEl(tag) {
  let _text = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', title: '', value: '',
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return this.textContent; },
    set innerHTML(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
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
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1), quaternion: { copy() {} }, material: mat || { color: { set() {} } },
    userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    lookAt() {}, getWorldPosition(v) { return v.copy(this.position); }
  };
}
function collectNodes(root, out = []) {
  out.push(root);
  (root.children || []).forEach((c) => collectNodes(c, out));
  return out;
}

(async function run() {
  const makeCanvas = () => ({
    width: 0, height: 0,
    getContext: () => ({
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
      fillRect() {}, strokeRect() {}, fillText() {}, strokeText() {},
      beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {},
      createLinearGradient: () => ({ addColorStop() {} })
    })
  });
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => (tag === 'canvas' ? makeCanvas() : makeEl(tag)),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  class PointLight { constructor() { return makeNode3D('Light'); } }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector2, Vector3, Color, CanvasTexture, DataTexture, Shape,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight,
    SphereGeometry: Geo('Sphere'), BoxGeometry: Geo('Box'), CylinderGeometry: Geo('Cylinder'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), PlaneGeometry: Geo('Plane'),
    CircleGeometry: Geo('Circle'), ShapeGeometry: Geo('Shape'), OctahedronGeometry: Geo('Octahedron'),
    DodecahedronGeometry: Geo('Dodecahedron'), IcosahedronGeometry: Geo('Icosahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };

  const state = { v: 1, owner: null, coins: 500, pets: [], stats: {}, ach: {}, friends: [], studyLog: [] };
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, navigator: {},
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    PetLobby: {
      shared: {
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
        angDiff: (a, b) => a - b,
        petPose() {},
        mkBtn: (txt, css, fn) => { const b = makeEl('button'); b.textContent = txt; b.style.cssText = css || ''; b.addEventListener('click', fn); return b; }
      }
    },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  const C = win.PetCore;
  win.Pet3D._setThree(T);
  const I = win.Pet3D._i();
  win.Pet3D.loadThree = () => Promise.resolve();

  // 1. Verify Ferret (貂) exists under 特寵 (exotic) in PetCore
  assert(C.EXOTIC_SP.includes('ferret'), 'EXOTIC_SP must include ferret');
  const fb = C.breed('ferret');
  assert(fb && fb.sp === 'ferret' && fb.name.includes('貂'), 'Ferret breed must exist');
  assert.strictEqual(C.adoptGroupOf(fb), 'exotic', 'Ferret must be grouped under 特寵');
  assert.strictEqual(C.FEED_STYLE.ferret, 'bowl');
  assert(C.FOOD.ferret && C.FOOD.ferret.meal.includes('貂'), 'Ferret food must be configured');
  assert(Array.isArray(C.SNACKS.ferret) && C.SNACKS.ferret.length === 4, 'Ferret snacks must be configured');
  assert(C.GEAR.ferret && C.GEAR.ferret.harness && C.GEAR.ferret.stroller, 'Ferret must have harness & stroller gear');
  assert(C.TOYS.toy.sp.includes('ferret'), 'Ferret must support 藏食玩具');

  C.createOwner(state, '飼主');
  const ad = C.adopt(state, 'ferret', '雪球', 365, Date.now());
  assert(ad.ok && ad.pet, 'Should adopt ferret successfully');
  assert.strictEqual(C.trickOk(ad.pet, 'spin'), true, 'Ferret should learn spin');
  assert.strictEqual(C.trickOk(ad.pet, 'shake'), true, 'Ferret should learn shake');
  assert.strictEqual(C.trickOk(ad.pet, 'nails'), true, 'Ferret should support nails');

  // 2. Verify sculpted 3D Ferret anatomy + all-species outfits compatibility
  const ferret3d = I.buildPet(ad.pet, 1.0);
  assert(ferret3d && ferret3d.userData && ferret3d.userData.ferret === true, 'buildFerret must set userData.ferret');
  assert(ferret3d.userData.tl >= 0.6, 'Ferret must have elongated slinky body');
  assert.strictEqual(ferret3d.userData.legs.length, 4, 'Ferret must have 4 legs');
  assert.strictEqual(ferret3d.userData.ears.length, 4, 'Ferret must include ear anchors + sculpted ears');
  const maskNodes = collectNodes(ferret3d).filter((n) => n.userData && n.userData.part === 'ferret_mask');
  assert(maskNodes.length >= 3, 'Ferret must have iconic bandit eye mask');

  ['xmas', 'gold', 'butterfly', 'angel', 'sales', 'sailor', 'rocker', 'vet', 'wizard', 'varsity', 'police', 'party', 'dino', 'reindeer'].forEach((ck) => {
    assert.strictEqual(C.clothOk(ad.pet, ck), true, 'Ferret must support all-species outfit: ' + ck);
    ad.pet.items.clothes[ck] = true;
    ad.pet.wear = ck;
    const dressed = I.buildPet(ad.pet, 1.0);
    assert(dressed && dressed.children.length > 0, 'Ferret should build cleanly wearing ' + ck);
  });
  ad.pet.wear = '';

  // 3. Verify Room 3D wall cutaway in PetRoom with Ferret inside!
  win.PetRoom.start(ad.pet.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const rm = win.PetRoom.current();
  assert(rm && rm.world && rm.world.walls, 'PetRoom world must group all 4 walls for cutaway');
  const w = rm.world.walls;

  // Default camera (0, 5, 8) -> front wall (wardrobe, petShelf, door, lightSwitch) must hide while back wall stays visible!
  assert.strictEqual(w.front.visible, false, 'Front wall (+wardrobe/shelf/door) must hide when camera is in front');
  assert.strictEqual(w.back.visible, true, 'Back wall (+window/frame/stickyBoard) must stay visible from front');

  // Orbit right -> right wall (AC, purifier, rightSpeaker) hides!
  rm.camPos.set(6.5, 3.0, 0); rm.updateWallCutaway();
  assert.strictEqual(w.right.visible, false, 'Right wall (+AC/purifier/speaker) must hide when camera orbits right');
  assert.strictEqual(w.left.visible, true, 'Opposite left wall stays visible');

  // Orbit left -> left wall (leftSpeaker) hides!
  rm.camPos.set(-6.5, 3.0, 0); rm.updateWallCutaway();
  assert.strictEqual(w.left.visible, false, 'Left wall (+speaker) must hide when camera orbits left');

  // Orbit behind -> back wall (window, frame, shelf, stickyBoard) hides!
  rm.camPos.set(0, 3.0, -5.5); rm.updateWallCutaway();
  assert.strictEqual(w.back.visible, false, 'Back wall (+window/frame/shelf/stickyBoard) must hide when camera orbits behind');
  assert.strictEqual(w.front.visible, true, 'Front wall becomes visible when viewing from behind');

  // Zoom inside room -> all 4 walls visible!
  rm.camPos.set(0, 2.2, 1.0); rm.updateWallCutaway();
  assert(w.front.visible && w.back.visible && w.left.visible && w.right.visible, 'All 4 walls visible when zoomed inside room');

  rm.close(true);

  console.log('PASS: Exotic pet Ferret (貂) anatomy/outfits & PetRoom 3D wall cutaway tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-ferret-room-cutaway.cjs', e);
  process.exit(1);
});
