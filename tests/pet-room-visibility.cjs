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
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  const state = {
    coins: 100, owner: { name: 'Tester', look: { g: 'f' } },
    pets: [
      { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' },
      { id: 'cat1', breedId: 'orange', sp: 'cat', name: '橘貓' },
      { id: 'fish1', breedId: 'tai', sp: 'fish', name: '小鯛' }
    ]
  };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document, localStorage,
    PetCore: { CFG: { cannedPrice: 10, snackPrice: 1 }, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: c }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();

  // 1. Open drawer and switch to '顯示' tab
  room.toggleDrawer(true);
  assert(room.dTabBtns.show, 'Drawer must have a 顯示 tab');
  room.dTabBtns.show.click();

  // Verify individual toggles exist for pets (dog1, cat1, fish1) and room HUD buttons
  const petToggles = findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-pet'));
  const btnToggles = findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-btn'));
  assert.strictEqual(petToggles.length, 3, 'Should render individual toggle for all 3 pets (including fish)');
  assert.strictEqual(btnToggles.length, 7, 'Should render individual toggle for all 7 room HUD buttons/controls');

  // 2. Hide cat1 & fish1 individually -> dog1 stays visible!
  findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-pet') === 'cat1')[0].click();
  findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-pet') === 'fish1')[0].click();
  assert.strictEqual(room.pets[0].g.visible, true, 'dog1 must remain visible');
  assert.strictEqual(room.pets[1].g.visible, false, 'cat1 must be hidden');
  assert.strictEqual(room.world.tanks[0].tb.visible, false, 'fish1 tank must be hidden');
  assert.strictEqual(room.dOpen, true, 'Drawer stays open so user can toggle multiple items');

  // 3. Move near desk so desk HUD buttons appear, then hide individual HUD buttons (notes, zoom, joy) -> studyBtn stays shown!
  room.me.root.position.set(room.world.desk.seat.x, 0, room.world.desk.seat.z + 1.0);
  room.syncBtns();
  findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-btn') === 'notes')[0].click();
  findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-btn') === 'zoom')[0].click();
  findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-btn') === 'joy')[0].click();
  assert.strictEqual(room.notesBtn.style.display, 'none', 'notesBtn should be hidden');
  assert.strictEqual(room.zoomBar.style.display, 'none', 'zoomBar should be hidden');
  assert.strictEqual(room.joyZone.style.display, 'none', 'joyZone should be hidden');
  assert.strictEqual(room.studyBtn.style.display, '', 'studyBtn should remain visible near desk');

  // 4. Re-enter room -> localStorage persists individual visibility settings
  room.close();
  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = win.PetRoom.current();
  room2.me.root.position.set(room2.world.desk.seat.x, 0, room2.world.desk.seat.z + 1.0);
  room2.syncBtns();
  assert.strictEqual(room2.pets[0].g.visible, true, 'Persisted: dog1 visible');
  assert.strictEqual(room2.pets[1].g.visible, false, 'Persisted: cat1 still hidden');
  assert.strictEqual(room2.world.tanks[0].tb.visible, false, 'Persisted: fish1 still hidden');
  assert.strictEqual(room2.notesBtn.style.display, 'none', 'Persisted: notesBtn still hidden even near desk');
  assert.strictEqual(room2.zoomBar.style.display, 'none', 'Persisted: zoomBar still hidden');

  // 5. Re-show cat1 & notesBtn
  room2.toggleDrawer(true);
  room2.dTabBtns.show.click();
  findAll(room2.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-pet') === 'cat1')[0].click();
  findAll(room2.dBody, (n) => n.getAttribute && n.getAttribute('data-vis-btn') === 'notes')[0].click();
  assert.strictEqual(room2.pets[1].g.visible, true, 'cat1 restored to visible');
  assert.strictEqual(room2.notesBtn.style.display, '', 'notesBtn restored to visible near desk');
  room2.close();

  console.log('PASS: pet-room drawer individual pet & button visibility toggles tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
