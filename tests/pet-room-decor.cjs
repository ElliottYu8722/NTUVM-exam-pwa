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
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class CanvasTexture { constructor(c) { this.canvas = c; this.needsUpdate = false; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class PointLight { constructor(a, i, d) { return Object.assign(makeNode3D('PointLight'), { intensity: i, distance: d }); } }
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 999 }; }
    setFromCamera() {}
    intersectObject(obj) { return obj === hitTarget ? [{ object: obj }] : []; }
  }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, CanvasTexture, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2, SRGBColorSpace: 'srgb'
  };

  const toasts = [];
  let saves = 0;
  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({ fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', fillRect() {}, strokeRect() {}, beginPath() {}, arc() {}, fill() {}, fillText() {}, drawImage() {} });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document,
    PetCore: { CFG: { cannedPrice: 10, snackPrice: 1 }, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), open() {}, close() {} },
    PetStore: { save() { saves++; } },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: c }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();

  // 1. Check desk lamp & front-wall picture frame exist
  assert(room.world.lamp, 'Room must have a desk lamp');
  assert(room.world.lamp.userData.light && room.world.lamp.userData.light.intensity > 0, 'Desk lamp light should start ON');
  assert(room.world.frame, 'Room must have a front-wall picture frame');
  assert(room.world.frame.position.z < -4.0, 'Picture frame should be mounted on front wall');
  assert(room.world.frame.userData.photoMesh, 'Picture frame should have photoMesh');

  // 2. Tap picture frame -> opens photo modal
  hitTarget = room.world.frame;
  room.tap(512, 300);
  assert(room.photoModal, 'Tapping wall picture frame should open photo modal');
  assert(room.photoModal.textContent.includes('牆上相框'), 'Photo modal should display title');

  // 3. Set photo -> persists to state.roomPhoto & updates frame
  const sampleData = 'data:image/jpeg;base64,/9j/FAKEPHOTO';
  room.setRoomPhoto(sampleData);
  assert.strictEqual(state.roomPhoto, sampleData, 'state.roomPhoto should be saved');
  assert.strictEqual(room.world.frame.userData.photoUrl, sampleData, 'frame photoUrl should update');
  assert(saves > 0, 'PetStore.save should be called when setting room photo');

  // 4. Tap desk lamp -> toggles ON/OFF
  hitTarget = room.world.lamp;
  room.tap(700, 400);
  assert.strictEqual(room.lampOn, false, 'Tapping lamp should turn it off');
  assert.strictEqual(room.world.lamp.userData.light.intensity, 0, 'Lamp PointLight intensity should drop to 0');
  room.tap(700, 400);
  assert.strictEqual(room.lampOn, true, 'Tapping lamp again should turn it back on');
  assert(room.world.lamp.userData.light.intensity > 0, 'Lamp PointLight intensity should restore');

  // 5. Re-open room -> saved photo restores onto frame
  room.close();
  assert.strictEqual(room.photoModal, null, 'Closing room should clean up photoModal');

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = win.PetRoom.current();
  assert.strictEqual(room2.world.frame.userData.photoUrl, sampleData, 'Re-entering room should restore saved roomPhoto');

  // Clear photo
  room2.setRoomPhoto('');
  assert.strictEqual(state.roomPhoto, '', 'Clearing photo should reset state.roomPhoto');
  assert.strictEqual(room2.world.frame.userData.photoUrl, '', 'Clearing photo should reset frame photoUrl');
  room2.close();

  console.log('PASS: pet-room desk lamp & interactive wall photo frame tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
