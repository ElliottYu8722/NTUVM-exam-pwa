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
    tagName: tag.toUpperCase(), id: '', value: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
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
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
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
  let hitTarget = null;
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
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 999 }; }
    setFromCamera() {}
    intersectObject(obj) { return obj === hitTarget ? [{ object: obj }] : []; }
  }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null })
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

  // 1. 3D sticky board exists in front of desk
  assert(room.world.stickyBoard, 'Desk must have a 3D stickyBoard');
  assert(Math.abs(room.world.stickyBoard.position.x - 3.4) < 0.2, 'stickyBoard should be in front of desk');
  assert(room.world.stickyBoard.userData.slots.length === 8, 'stickyBoard should have 8 visual sticky note slots');

  // 2. Tap 3D stickyBoard -> opens notes modal
  hitTarget = room.world.stickyBoard;
  room.tap(700, 300);
  assert(room.notesModal && room.notesModal.id === 'petDeskNotesModal', 'Tapping stickyBoard should open notes modal');

  // 3. Add notes -> persists to localStorage and updates 3D slots
  const n1 = room.addDeskNote('複習小動物內科心臟病', '#ffd6e0');
  const n2 = room.addDeskNote('寫完 113 年國考考古題', '#d4f5dd');
  assert(n1 && n2, 'addDeskNote should return created notes');
  const saved = JSON.parse(store.vetpet_desk_notes);
  assert.strictEqual(saved.length, 2, 'Two notes must be stored in localStorage');
  assert.strictEqual(saved[0].text, '寫完 113 年國考考古題');
  assert.strictEqual(room.world.stickyBoard.userData.slots[0].visible, true);
  assert.strictEqual(room.world.stickyBoard.userData.slots[1].visible, true);
  assert.strictEqual(room.world.stickyBoard.userData.slots[2].visible, false);
  assert.strictEqual(room.world.stickyBoard.userData.slots[0].material.color.c, '#d4f5dd');

  // 4. Toggle done & delete
  room.toggleDeskNote(n1.id);
  assert.strictEqual(JSON.parse(store.vetpet_desk_notes).find((x) => x.id === n1.id).done, true, 'Toggle should mark note done');
  room.deleteDeskNote(n2.id);
  assert.strictEqual(JSON.parse(store.vetpet_desk_notes).length, 1, 'Delete should remove note from localStorage');
  room.close();

  // 5. Re-enter room -> localStorage notes persist and render on modal & 3D board
  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = win.PetRoom.current();
  assert.strictEqual(room2.world.stickyBoard.userData.slots[0].visible, true);
  assert.strictEqual(room2.world.stickyBoard.userData.slots[1].visible, false);
  const m2 = room2.openNotesModal();
  assert(m2.textContent.includes('複習小動物內科心臟病'), 'Re-opened modal should show persisted note from localStorage');
  room2.close();

  console.log('PASS: desk sticky notes (3D board + localStorage persistence) tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
