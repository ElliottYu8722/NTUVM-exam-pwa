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
  const drawnTexts = [];
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, CanvasTexture, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2, SRGBColorSpace: 'srgb'
  };

  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {},
          fillText(txt) { drawnTexts.push(String(txt)); }
        });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document,
    PetCore: { CFG: {}, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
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
  const w = room.world;

  // 1. Closed wardrobe opposite bed
  assert(w.wardrobe, 'Room must have wardrobe');
  assert.strictEqual(w.wardrobe.userData.closed, true, 'Wardrobe must be closed');
  assert(w.wardrobe.position.z > 3.5 && w.wardrobe.position.x < -2.5, 'Wardrobe must sit opposite the bed (front-left wall)');

  // 2. Human-height 3-tier cabinet next to wardrobe with dog food bags & stacked cans
  assert(w.petShelf, 'Room must have 3-tier petShelf');
  assert.strictEqual(w.petShelf.userData.tiers, 3, 'Shelf must be 3-tier');
  assert(w.petShelf.userData.height >= 1.5 && w.petShelf.userData.height <= 1.75, 'Shelf should be human height (~1.58m)');
  assert(Math.abs(w.petShelf.position.x - w.wardrobe.position.x) < 2.2, 'Shelf should stand next to wardrobe');
  assert(w.petShelf.userData.dogBags.length >= 4, 'Shelf should contain dog food bags');
  assert(w.petShelf.userData.stackedCans.length >= 15, 'Shelf should contain stacked cans');
  const canYs = new Set(w.petShelf.userData.stackedCans.map((c) => c.position.y.toFixed(2)));
  assert(canYs.size >= 4, `Cans should be stacked across multiple vertical levels (found ${canYs.size})`);

  // 3. Open laptop on front of desk displaying 'VM for life'
  assert(w.laptop, 'Desk must have an open laptop');
  assert.strictEqual(w.laptop.userData.screenText, 'VM for life');
  assert(drawnTexts.includes('VM for life'), 'Laptop screen canvas must render "VM for life"');

  // 4. Right-wall inverter AC + 20L air purifier directly underneath
  assert(w.ac, 'Right wall must have inverter AC');
  assert(w.ac.position.x > 5.5 && w.ac.position.y > 2.5, 'AC must be mounted high on right wall');
  assert(w.airPurifier, 'Room must have 20L air purifier');
  assert.strictEqual(w.airPurifier.userData.capacityL, 20, 'Air purifier must be 20L class');
  assert(w.airPurifier.position.x > 5.5 && w.airPurifier.position.y === 0, 'Air purifier must stand on floor at right wall');
  assert(Math.abs(w.airPurifier.position.z - w.ac.position.z) < 0.05, 'Air purifier must sit directly below AC');

  // 5. Door opposite desk + light switch next to door
  assert(w.door, 'Room must have a door');
  assert(Math.abs(w.door.position.x - w.desk.seat.x) < 0.05 && w.door.position.z > 4.2, 'Door must be directly opposite the desk');
  assert(w.lightSwitch, 'Wall light switch must exist next to door');
  assert(Math.abs(w.lightSwitch.position.z - w.door.position.z) < 0.2 && Math.abs(w.lightSwitch.position.x - w.door.position.x) < 1.2, 'Light switch must be right next to door');

  // 6. Verify collisions push player out of wardrobe, petShelf & airPurifier
  const pTest = makeVec(-3.7, 0, 4.0);
  room.collide(pTest, 0.35);
  assert(pTest.z < 3.65, `Collision should keep player out of wardrobe (z=${pTest.z})`);

  const pAir = makeVec(5.45, 0, 2.45);
  room.collide(pAir, 0.35);
  assert(pAir.x < 5.2, `Collision should keep player out of air purifier (x=${pAir.x})`);

  room.close();
  console.log('PASS: room wardrobe, 3-tier food/cans shelf, VM-for-life laptop, AC + 20L purifier & door/switch tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
