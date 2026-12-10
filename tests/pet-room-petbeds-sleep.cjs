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

function makeHarness(pets) {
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
  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets };
  const document = { head: makeEl('head'), body: makeEl('body'), createElement: (tag) => makeEl(tag), createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }) };
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document,
    PetCore: { CFG: {}, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));
  return win;
}

(async function run() {
  // 1. 4 land pets + 1 fish -> 4 individual pet beds lined up side-by-side next to owner's bed
  const w1 = makeHarness([
    { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' },
    { id: 'cat1', breedId: 'orange', sp: 'cat', name: '橘貓' },
    { id: 'bird1', breedId: 'cockatoo', sp: 'bird', name: '巴丹' },
    { id: 'gecko1', breedId: 'leo', sp: 'gecko', name: '守宮' },
    { id: 'fish1', breedId: 'tai', sp: 'fish', name: '小鯛' }
  ]);
  w1.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const r1 = w1.PetRoom.current();

  const pBeds = r1.world.petBeds;
  assert.strictEqual(pBeds.length, 4, `Each land pet should have its own bed (got ${pBeds.length})`);
  for (let i = 0; i < pBeds.length; i++) {
    assert(pBeds[i].position.x > -2.95 && pBeds[i].position.x < 2.0, `Pet bed ${i} should line up beside owner's bed (x=${pBeds[i].position.x})`);
    assert(Math.abs(pBeds[i].position.z - (-3.96)) < 0.05, `Pet bed ${i} should align parallel along back wall beside owner's bed (z=${pBeds[i].position.z})`);
    if (i > 0) assert(pBeds[i].position.x > pBeds[i - 1].position.x + 0.7, 'Adjacent pet beds should be spaced neatly side-by-side');
  }

  // 2. Sleeping puts the owner underneath the comforter (人在被子底下)
  assert.strictEqual(r1.world.quiltCover.visible, false, 'Sleeping quilt cover should be hidden while awake');
  assert(r1.world.bed.lie.y < r1.world.quiltCover.userData.topY - 0.2, 'Owner lie Y must be well below quilt cover top');

  r1.me.root.position.set(r1.world.bed.side.x, 0, r1.world.bed.side.z);
  r1.toggleSleep();
  for (let i = 0; i < 40; i++) r1.step(0.05);
  assert.strictEqual(r1.mode, 'sleep');
  assert.strictEqual(r1.world.quiltCover.visible, true, 'Quilt cover must appear over sleeper while sleeping');
  assert(r1.world.quiltCover.scale.y > 0.9, `Quilt cover should rise fully over body (scale.y=${r1.world.quiltCover.scale.y})`);
  assert(r1.me.root.position.y <= 0.73, `Sleeping owner should rest under quilt on mattress (y=${r1.me.root.position.y})`);

  // Changing quilt color updates sleeping cover too!
  r1.setRoomDecor({ quiltColor: '#f2a7b8' });
  r1.world.decorRefs.quiltMeshes.forEach((m) => {
    assert.strictEqual(m.material.color.c, '#f2a7b8', 'All quilt layers including sleep cover must update color');
  });

  // Waking up retracts sleep quilt cover cleanly
  r1.wake();
  for (let i = 0; i < 40; i++) r1.step(0.05);
  assert.strictEqual(r1.world.quiltCover.visible, false, 'Quilt cover should hide after waking up');
  r1.close();

  // 3. Overflow check: 6 land pets -> row 1 (5 beds) + row 2 (1 bed), all non-overlapping
  const w6 = makeHarness([
    { id: 'p1', sp: 'dog', name: 'A' }, { id: 'p2', sp: 'cat', name: 'B' },
    { id: 'p3', sp: 'dog', name: 'C' }, { id: 'p4', sp: 'cat', name: 'D' },
    { id: 'p5', sp: 'bird', name: 'E' }, { id: 'p6', sp: 'turtle', name: 'F' }
  ]);
  w6.PetRoom.start('p1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const r6 = w6.PetRoom.current();
  assert.strictEqual(r6.world.petBeds.length, 6, 'All 6 pets should get their own pet beds');
  for (let i = 0; i < 6; i++) {
    for (let j = i + 1; j < 6; j++) {
      const d = Math.hypot(r6.world.petBeds[i].position.x - r6.world.petBeds[j].position.x, r6.world.petBeds[i].position.z - r6.world.petBeds[j].position.z);
      assert(d >= 0.8, `Pet beds ${i} & ${j} must not overlap (dist=${d})`);
    }
  }
  r6.close();

  console.log('PASS: per-pet lined-up beds & sleeping underneath comforter tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
