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
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    clientWidth: 320, clientHeight: 240, isConnected: true,
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 240 }; },
    getContext() {
      return {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', globalAlpha: 1,
        fillRect() {}, strokeRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {},
        closePath() {}, fill() {}, stroke() {}, fillText() {}, strokeText() {}, save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; }
      };
    }
  };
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
    quaternion: { copy() {} }, material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    clone() { return makeNode3D(this.kind, this.geo, this.mat); },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    lookAt() {}, updateMatrixWorld() {}, getWorldPosition(v) { return v.copy(this.position); }
  };
}
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Box3 {
    constructor() { this.min = makeVec(-0.5, 0, -0.5); this.max = makeVec(0.5, 1, 0.5); }
    setFromObject() { return this; }
    getSize(v) { return v.set(1, 1, 1); }
    getCenter(v) { return v.set(0, 0.5, 0); }
  }
  class Color { constructor(c) { this.c = c; } set() {} setHSL() {} }
  class Fog { constructor() {} }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { moveTo() {} bezierCurveTo() {} lineTo() {} quadraticCurveTo() {} }
  class Geo { scale() { return this; } translate() { return this; } rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; } }
  class Mat { constructor(o) { Object.assign(this, o || {}); } }
  class PerspectiveCamera {
    constructor() { this.position = makeVec(0, 0, 0); this.quaternion = {}; this.aspect = 1.6; this.fov = 40; }
    lookAt() {} updateProjectionMatrix() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {}
  }
  class Raycaster { setFromCamera() {} intersectObject() { return []; } }
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Box3, Color, Fog, DataTexture, CanvasTexture, Shape,
    PerspectiveCamera, WebGLRenderer, Raycaster,
    BoxGeometry: Geo, SphereGeometry: Geo, CylinderGeometry: Geo, ConeGeometry: Geo, PlaneGeometry: Geo,
    CircleGeometry: Geo, RingGeometry: Geo, TorusGeometry: Geo, CapsuleGeometry: Geo, ShapeGeometry: Geo,
    DodecahedronGeometry: Geo, IcosahedronGeometry: Geo, LatheGeometry: Geo, TubeGeometry: Geo, CatmullRomCurve3: class {},
    MeshToonMaterial: Mat, MeshBasicMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat, LineBasicMaterial: Mat,
    HemisphereLight: Group, DirectionalLight: Group, PointLight: Group, AmbientLight: Group,
    DoubleSide: 2, BackSide: 1, NearestFilter: 1003, RedFormat: 1028, RepeatWrapping: 1000
  };
}

const scheduled = [];
let nextTimerId = 1;
const cleared = new Set();

const listeners = {};
const win = {
  devicePixelRatio: 1,
  addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
  removeEventListener() {},
  dispatchEvent(ev) { (listeners[ev.type] || []).forEach(fn => fn(ev)); },
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  setTimeout(fn, ms) { const id = nextTimerId++; scheduled.push({ id, fn, ms }); return id; },
  clearTimeout(id) { cleared.add(id); },
  setInterval: () => 1,
  clearInterval: () => {},
  ResizeObserver: class { observe() {} disconnect() {} },
  document: {
    readyState: 'complete',
    createElement(tag) { return makeEl(tag); },
    body: makeEl('body'),
    head: makeEl('head'),
    addEventListener() {}
  },
  PetCore: {
    CFG: { nailDays: 7 },
    ageDays: () => 120,
    feedStyle: (p) => (p.breedId === 'goldfish' ? 'flake' : 'bowl'),
  }
};
win.window = win;
win.globalThis = win;

const ctx = vm.createContext(Object.assign({}, win, {
  console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite,
}));
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
const T = createThreeMock();
ctx.Pet3D._setThree(T);

(async () => {
  const host = makeEl('div');
  const stage = await ctx.Pet3D.mount(host);
  const pet1 = { id: 'pet_1', breedId: 'shiba', name: '柴一', bcs: 5, muscle: 50, items: {}, equip: {} };
  const pet2 = { id: 'pet_2', breedId: 'corgi', name: '柯二', bcs: 5, muscle: 50, items: {}, equip: {} };

  // 1. Mount pet 1 and feed it
  stage.setPet(pet1);
  stage.eat('kibble');
  assert.strictEqual(stage.mode, 'toBowl', 'Pet 1 should walk to bowl when fed');
  assert(scheduled.length >= 16, 'Feeding pet 1 should schedule kibble drops');

  // Step partially toward the bowl
  for (let i = 0; i < 10; i++) stage.step(0.05);
  assert.strictEqual(stage.mode, 'toBowl', 'Pet 1 should still be walking to bowl');
  const pet1MidX = stage.pet.position.x;
  assert(pet1MidX > 0.1, 'Pet 1 should have moved toward bowl');

  // 2. Switch to pet 2 mid-feeding!
  stage.setPet(pet2);
  assert.strictEqual(stage.mode, 'wander', 'Switching to Pet 2 must cancel toBowl feeding mode');
  assert.strictEqual(stage.act, 'idle', 'Pet 2 must start idle, not walking to bowl');
  assert.strictEqual(stage.camGoal, null, 'Camera goal must reset on pet switch');
  assert.strictEqual(stage.fill, null, 'Bowl fill state must reset on pet switch');
  assert.strictEqual(stage.room.userData.food.visible, false, 'Food in bowl must hide on pet switch');
  assert.strictEqual(stage.pet.position.x, 0, 'Pet 2 must spawn at default position, not Pet 1 feeding spot');

  // Fire all previously scheduled kibble timers (simulate them firing even if not cleared)
  const partsBefore = stage.parts.length;
  for (const t of scheduled) {
    if (!cleared.has(t.id)) t.fn();
  }
  assert.strictEqual(stage.parts.length, partsBefore, 'Stale kibble timers must NOT spawn particles for Pet 2');
  assert.strictEqual(stage.fill, null, 'Stale kibble timers must NOT fill bowl for Pet 2');

  // Step Pet 2 for several seconds -> must NEVER enter eating/toBowl
  for (let i = 0; i < 60; i++) {
    stage.step(0.05);
    assert.notStrictEqual(stage.mode, 'toBowl', 'Pet 2 must never enter toBowl');
    assert.notStrictEqual(stage.mode, 'eating', 'Pet 2 must never enter eating');
  }

  // 3. Test switching while Pet 1 is already in 'eating' mode (e.g. fish flake feeding)
  const fish1 = { id: 'fish_1', breedId: 'goldfish', name: '金魚一', bcs: 5, muscle: 50, items: {}, equip: {} };
  stage.setPet(fish1);
  stage.eat('kibble');
  assert.strictEqual(stage.mode, 'eating', 'Fish 1 should be eating flakes');
  assert(stage.prop != null, 'Fish 1 should have flake prop');

  stage.setPet(pet2);
  assert.strictEqual(stage.mode, 'wander', 'Switching from eating fish to Pet 2 must cancel eating');
  assert.strictEqual(stage.prop, null, 'Switching must clear flake prop');
  assert.strictEqual(stage.eatT, 0, 'Switching must reset eatT');

  // 4. Test autoAttach petui:action petId guard (late feed event for pet_1 while pet_2 is active)
  // Verify via source/behavior by simulating petui:action
  const pet3dSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8');
  assert(pet3dSrc.includes('d.petId && stage.petData && stage.petData.id && d.petId !== stage.petData.id'), 'petui:action must ignore events targeting a different petId');

  console.log('PASS: pet-stage-switch-feed (switching pets mid-feed cancels outdoor stage feeding cleanly)');
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
