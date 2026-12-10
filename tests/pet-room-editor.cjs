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
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    click() { (this.listeners.click || []).forEach((fn) => fn({ target: this, stopPropagation() {}, preventDefault() {} })); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}
function makeVec(x, y, z) {
  return { x: x || 0, y: y || 0, z: z || 0, set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; }, setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, mat, visible: true, children: [], position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

(async function run() {
  const store = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  function makeColor(c) {
    return { c, set(v) { this.c = v; }, setRGB() {}, setHex(h) { this.c = h; } };
  }
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { return makeColor(c); } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({ color: makeColor(0xffffff) }, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document, localStorage,
    PetCore: { CFG: {}, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.style.cssText = c; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();
  const refs = room.world.decorRefs;

  // 1. Edit button placed above Drawer button
  assert(room.editHandle, 'Room must render 編輯 handle button');
  assert.strictEqual(room.editHandle.textContent, '編輯');
  assert(room.editHandle.style.cssText.includes('calc(50% - 56px)'), '編輯 button must be positioned above 抽屜 (top:50%)');
  assert.strictEqual(refs.plants.filter((p) => p.visible).length, 1, 'Default room should show 1 potted plant');

  // Opening drawer hides edit handle; closing drawer restores it
  room.toggleDrawer(true);
  assert.strictEqual(room.editHandle.style.display, 'none');
  room.toggleDrawer(false);
  assert.strictEqual(room.editHandle.style.display, '');

  // 2. Click 編輯 -> open room editor modal
  room.editHandle.click();
  assert(room.editModal, 'Clicking 編輯 must open room editor modal');

  // Change quilt color to Sakura Pink (#f2a7b8)
  const quiltBtn = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-quilt') === '#f2a7b8')[0];
  assert(quiltBtn, 'Editor must offer quilt color swatches');
  quiltBtn.click();
  assert.strictEqual(refs.quiltMeshes[0].material.color.c, '#f2a7b8', 'Quilt 3D color should update live');

  // Change wall color to Mint Pastel (#dceee3)
  const wallBtn = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-wall') === '#dceee3')[0];
  assert(wallBtn, 'Editor must offer wall color swatches');
  wallBtn.click();
  assert.strictEqual(refs.wallMain[0].material.color.c, '#dceee3', 'Main wall 3D color should update live');
  assert(refs.wallSide[0].material.color.c !== '#f1dfc4', 'Side wall 3D color should update to shaded mint');

  // Change rug color to Dusty Blue (#9cb8d4)
  const rugBtn = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-rug') === '#9cb8d4')[0];
  assert(rugBtn, 'Editor must offer rug color swatches');
  rugBtn.click();
  assert.strictEqual(refs.rugMesh.material.color.c, '#9cb8d4', 'Rug 3D color should update live');

  // Increase plant count from 1 -> 5
  const plusBtn = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-plant-plus') === '1')[0];
  const minusBtn = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-plant-minus') === '1')[0];
  const countEl = findAll(room.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-plant-count') === '1')[0];
  assert(plusBtn && minusBtn && countEl, 'Editor must offer plant count controls');
  for (let i = 0; i < 4; i++) plusBtn.click();
  assert.strictEqual(room.decor.plantCount, 5);
  assert.strictEqual(countEl.textContent, '5 盆');
  assert.strictEqual(refs.plants.filter((p) => p.visible).length, 5, 'Should show 5 potted plants in 3D');

  // 3. Reopen room -> verify all customizations persisted
  room.close();
  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = win.PetRoom.current();
  assert.strictEqual(room2.decor.quiltColor, '#f2a7b8');
  assert.strictEqual(room2.decor.wallColor, '#dceee3');
  assert.strictEqual(room2.decor.rugColor, '#9cb8d4');
  assert.strictEqual(room2.decor.plantCount, 5);
  assert.strictEqual(room2.world.decorRefs.plants.filter((p) => p.visible).length, 5);

  // 4. Reset to default works
  room2.openRoomEditor();
  const resetBtn = findAll(room2.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-reset') === '1')[0];
  resetBtn.click();
  assert.strictEqual(room2.decor.quiltColor, '#7da7d9');
  assert.strictEqual(room2.decor.wallColor, '#f6e7cf');
  assert.strictEqual(room2.decor.rugColor, '#eab5a8');
  assert.strictEqual(room2.decor.plantCount, 1);
  assert.strictEqual(room2.world.decorRefs.plants.filter((p) => p.visible).length, 1);
  room2.close();

  console.log('PASS: room editor (quilt/wall/rug color, plant count, persistence & reset) tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
