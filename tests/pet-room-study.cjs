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
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  return {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };
}

(async function run() {
  let fakeNow = 1700000000000;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fakeNow])); }
    static now() { return fakeNow; }
  }

  const T = createThreeMock();
  const toasts = [];
  const state = { coins: 10, owner: { name: 'Tester', look: { g: 'm' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document,
    PetCore: { CFG: { cannedPrice: 10, snackPrice: 1 }, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: c }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;

  const code = fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8');
  vm.runInNewContext(code, Object.assign(win, { document, console, Math, Date: FakeDate, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();

  // 坐到書桌開始讀書
  room.me.root.position.set(room.world.desk.seat.x, 0, room.world.desk.seat.z);
  room.pickDesk('study');
  room.step(0.05);
  assert.strictEqual(room.mode, 'desk');

  // 9 分 59 秒 -> 不發金幣
  fakeNow += 599 * 1000;
  room.step(0.05);
  assert.strictEqual(state.coins, 10, 'Under 10 min should award 0 coins');

  // 滿 10 分鐘 -> +2 金幣
  fakeNow += 1 * 1000;
  room.step(0.05);
  assert.strictEqual(state.coins, 12, '10 min study should award +2 coins');
  assert(toasts.some((m) => m.includes('讀書滿 10 分鐘，+2 金幣')), 'Toast should say +2 coins: ' + toasts.join(' | '));
  assert(room.statusEl.textContent.includes('+2 金幣'), 'Status bar should display +2 coins: ' + room.statusEl.textContent);

  // 滿 30 分鐘（一次跨 20 分鐘）-> 再 +4 金幣（累計 +6）
  fakeNow += 1200 * 1000;
  room.step(0.05);
  assert.strictEqual(state.coins, 16, '30 min study should award +6 coins total');
  assert(toasts.some((m) => m.includes('讀書滿 30 分鐘，+4 金幣')), 'Toast should show +4 coins for 2 blocks');
  assert(room.statusEl.textContent.includes('+6 金幣'), 'Status bar should show +6 coins total');

  // 結束讀書結算訊息
  room.endSession();
  assert(toasts[toasts.length - 1].includes('+6 金幣'), 'End session summary should show +6 coins: ' + toasts[toasts.length - 1]);
  room.close();

  console.log('PASS: pet-room study +2 coins per 10 min tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
