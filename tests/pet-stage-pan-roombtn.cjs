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
  const el = {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    clientWidth: 360, clientHeight: 250, isConnected: true, scrollTop: 0,
    get childNodes() { return this.children; },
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
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'class') this.className = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    emit(type, ev) { (this.listeners[type] || []).forEach((fn) => fn(Object.assign({ target: this, stopPropagation() {}, preventDefault() {} }, ev || {}))); },
    click() { this.emit('click'); },
    querySelector(sel) {
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return findAll(this, (n) => (n.className || '').split(/\s+/).includes(cls))[0] || null;
      }
      return null;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 360, height: 250 }; }
  };
  return el;
}
function findAll(root, pred, out = []) {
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
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set() {} }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor() { this.type = 'ShapeGeometry'; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); this.quaternion = { copy() {} }; }
    updateProjectionMatrix() {}
    lookAt(v) { this.lookedAt = v && v.clone ? v.clone() : v; }
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster {
    constructor() { this.hits = []; }
    setFromCamera() {}
    intersectObject() { return this.hits; }
  }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1, color: new Color(0xffffff) }, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, Vector2, Vector3, Color, DataTexture, CanvasTexture, Shape, ShapeGeometry,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), RingGeometry: Geo('Ring'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), DodecahedronGeometry: Geo('Dodecahedron'),
    IcosahedronGeometry: Geo('Icosahedron'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, SpriteMaterial: Mat,
    RepeatWrapping: 1, RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb'
  };
}

(async function run() {
  const T = createThreeMock();
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || findAll(this.head, (n) => n.id === id)[0] || null; },
    addEventListener() {},
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({ fillStyle: '', fillRect() {}, createImageData: () => ({ data: new Uint8Array(128) }), putImageData() {}, measureText: () => ({ width: 50 }) });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null, children: [] })
  };

  let roomStartedWith = null;
  const winListeners = {};
  const ctx = {
    innerWidth: 420, innerHeight: 820, devicePixelRatio: 1, document: doc,
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    removeEventListener() {},
    dispatchEvent(ev) { (winListeners[ev.type] || []).forEach((fn) => fn(ev)); },
    CustomEvent: function (type, opts) { return { type, detail: opts && opts.detail }; },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
  ctx.Pet3D._setThree(T);
  ctx.Pet3D.loadThree = () => Promise.resolve(T);

  const S = ctx.PetCore.newState();
  ctx.PetCore.createOwner(S, 'Tester');
  const p = ctx.PetCore.adopt(S, 'shiba', '柴柴', 120, Date.now()).pet;
  ctx.PetStore = { load: () => S, save() {}, requestPersist() {} };
  ctx.PetRoom = { start(id) { roomStartedWith = id; } };

  // 1. Stage zoom + horizontal swipe pan (shared by both Pet tab & Shop preview)
  const slot = makeEl('div');
  const stage = await ctx.Pet3D.mount(slot);
  stage.setPet(p);
  assert.strictEqual(stage.panX, 0, 'Initial panX should be 0');
  assert(stage.ren.domElement.style.cssText.includes('touch-action:pan-y'), 'Stage canvas should allow pan-y while capturing horizontal swipe');

  // Zoom in with + button
  const plusBtn = stage.zoomBar.children[0];
  plusBtn.click();
  plusBtn.click();
  assert(stage.zoomScale < 0.8, `Zooming in twice should reduce zoomScale, got ${stage.zoomScale}`);
  assert.strictEqual(stage.panHint.style.display, 'block', 'Pan hint should appear after zooming in');

  // Drag finger left (dx < 0) -> camera pans right (panX > 0)
  stage.ray.hits = [{ object: stage.pet }];
  const cv = stage.ren.domElement;
  cv.emit('pointerdown', { pointerId: 1, clientX: 200, clientY: 120 });
  cv.emit('pointermove', { pointerId: 1, clientX: 80, clientY: 122 });
  cv.emit('pointerup', { pointerId: 1, clientX: 80, clientY: 122, type: 'pointerup' });
  assert(stage.panX > 0.5, `Dragging left should pan camera right (panX=${stage.panX})`);
  assert.strictEqual(stage.jumpT, 0, 'Horizontal swipe must NOT accidentally poke/jump the pet');
  assert.strictEqual(stage.panHint.style.display, 'none', 'Pan hint should dismiss after panning');

  stage.stepCam(5);
  assert(stage.cam.position.x > 0.5, `Camera x should follow panX (cam.x=${stage.cam.position.x})`);
  assert(stage.cam.lookedAt && stage.cam.lookedAt.x > 0.5, 'Camera lookAt.x should follow panX');

  // Drag finger right (dx > 0) -> camera pans left (panX < 0)
  cv.emit('pointerdown', { pointerId: 2, clientX: 60, clientY: 120 });
  cv.emit('pointermove', { pointerId: 2, clientX: 340, clientY: 118 });
  cv.emit('pointerup', { pointerId: 2, clientX: 340, clientY: 118, type: 'pointerup' });
  assert(stage.panX < -0.5, `Dragging right should pan camera left (panX=${stage.panX})`);

  // Clamping check
  stage.setPan(999);
  assert(stage.panX <= stage.panBounds() + 1e-6 && stage.panX > 1.5, 'panX should clamp cleanly to panBounds');

  // Quick tap (no drag) still pokes pet
  cv.emit('pointerdown', { pointerId: 3, clientX: 150, clientY: 120 });
  cv.emit('pointerup', { pointerId: 3, clientX: 152, clientY: 121, type: 'pointerup' });
  assert(stage.jumpT > 0, 'Quick tap should still poke the pet');
  stage.dispose();

  // 2. PetUI: Enter Room button placed in bottom-right of pet preview window (not at bottom)
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);
  ctx.PetUI.open();

  const petPanel = doc.getElementById('petPanel');
  assert(petPanel, 'petPanel should mount');
  const stageWrap = findAll(petPanel, (n) => n.className === 'pet-stage-wrap')[0];
  assert(stageWrap, 'Pet tab should wrap preview window in .pet-stage-wrap');
  const enterBtns = findAll(petPanel, (n) => n.tagName === 'BUTTON' && (n.textContent || '').includes('進入房間'));
  assert.strictEqual(enterBtns.length, 1, `Should have exactly 1 進入房間 button, got ${enterBtns.length}`);
  assert(stageWrap.contains(enterBtns[0]), '進入房間 button must be inside .pet-stage-wrap (preview window overlay)');
  assert.strictEqual(enterBtns[0].className, 'stage-room-btn', '進入房間 button must use bottom-right overlay class');

  // Clicking it starts PetRoom for current pet
  enterBtns[0].click();
  assert.strictEqual(roomStartedWith, p.id, 'Clicking 進入房間 overlay button should call PetRoom.start(pet.id)');

  // Verify CSS positions stage-room-btn at bottom-right
  const styleText = doc.head.children.map((c) => c.textContent).join('\n');
  assert(styleText.includes('.stage-room-btn{position:absolute;right:8px;bottom:8px'), 'CSS must pin .stage-room-btn to bottom-right of preview');

  // Switch to Shop tab: .pet-stage-slot exists, no .stage-room-btn in Shop tab
  const navBtns = findAll(petPanel, (n) => n.tagName === 'BUTTON' && (n.textContent || '').includes('商店'));
  assert(navBtns.length >= 1, 'Should find 商店 nav button');
  navBtns[0].click();
  const shopSlot = findAll(petPanel, (n) => n.className === 'pet-stage-slot')[0];
  assert(shopSlot, 'Shop tab must keep .pet-stage-slot for 3D preview');
  const shopRoomBtns = findAll(petPanel, (n) => n.className === 'stage-room-btn');
  assert.strictEqual(shopRoomBtns.length, 0, 'Shop tab should not show 進入房間 overlay button');

  console.log('PASS: stage zoom horizontal pan (pet + shop preview) & bottom-right enter-room button tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
