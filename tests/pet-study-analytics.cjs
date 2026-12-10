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
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    querySelector(sel) {
      if (sel === '#petStudyStatsModal') return findAll(this, (n) => n.id === 'petStudyStatsModal')[0] || null;
      return null;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}
function makeVec(x, y, z) {
  return { x: x || 0, y: y || 0, z: z || 0, set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; }, setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }, clone() { return makeVec(this.x, this.y, this.z); } };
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
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set() {} }
  class Fog { constructor() {} }
  class CanvasTexture { constructor() { this.needsUpdate = false; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } set() {} setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog, CanvasTexture,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), CylinderGeometry: Geo('Cylinder'),
    SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, SpriteMaterial: Mat, DoubleSide: 2, SRGBColorSpace: 'srgb'
  };
}

(async function run() {
  let fakeNow = new Date(2026, 10, 30, 14, 0, 0).getTime();
  const DAY = 86400000;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fakeNow])); }
    static now() { return fakeNow; }
  }

  const T = createThreeMock();
  const doc = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null })
  };
  const ctx = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document: doc,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, Math, Date: FakeDate, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  const C = ctx.PetCore;
  const S = C.newState();
  C.createOwner(S, 'Scholar');
  const dog = C.adopt(S, 'shiba', '柴柴', 100, fakeNow).pet;

  // 1. Unit test PetCore.recordStudy & PetCore.studyStats across multiple days
  C.recordStudy(S, 1200, 'room', fakeNow - 2 * DAY); // 20 min 2 days ago
  C.recordStudy(S, 1800, 'lobby', fakeNow - 1 * DAY); // 30 min yesterday
  C.recordStudy(S, 600, 'room', fakeNow); // 10 min today
  const st0 = C.studyStats(S, fakeNow, 0, 7);
  assert.strictEqual(st0.days.length, 7, 'Should return 7 daily buckets');
  assert.strictEqual(st0.sessionsCount, 3, 'Should count 3 sessions');
  assert.strictEqual(st0.totalSec, 3600, 'Total should be 3600s (60 min)');
  assert.strictEqual(st0.avgFocusSec, 1200, 'Average focus should be 1200s (20 min)');
  assert.strictEqual(st0.maxFocusSec, 1800, 'Max focus should be 1800s (30 min)');
  assert.strictEqual(st0.todaySec, 600, 'Today total should be 600s');

  // With live 300s (5 min) active study session
  const stLive = C.studyStats(S, fakeNow, 300, 7);
  assert.strictEqual(stLive.todaySec, 900, 'Live session should add to todaySec');
  assert.strictEqual(stLive.sessionsCount, 4, 'Live session should count toward sessionsCount');
  assert.strictEqual(stLive.avgFocusSec, Math.round(3900 / 4), 'Live session should update avgFocusSec');

  // 2. Integration test in Room (desk study) & Lobby (table study)
  ctx.PetUI = { state: () => S, toast() {}, open() {}, close() {} };
  ctx.PetStore = { save() {} };
  ctx.PetAvatar = { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') };
  ctx.Pet3D = {
    loadThree: () => Promise.resolve(T),
    stage: () => ({ setActive() {} }),
    _i: () => ({
      T, toon: (c, o) => Object.assign({ color: c }, o || {}),
      mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
      heartGeo: () => ({}),
      buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, th: 0.3, leg: 0.4, hr: 0.25, upperBase: 0.5, headBase: 0.3, upper: makeNode3D('U'), head: makeNode3D('H'), jaw: makeNode3D('J'), legs: [makeNode3D('L'), makeNode3D('L'), makeNode3D('L'), makeNode3D('L')] } }),
      feedProp: () => makeNode3D('Feed')
    })
  };
  ctx.PetPlay = { _animatePet: (g, ps, dt) => { ps.t += dt; } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  // Room desk study
  ctx.PetRoom.start(dog.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = ctx.PetRoom.current();
  room.me.root.position.set(room.world.desk.seat.x, 0, room.world.desk.seat.z);
  room.pickDesk('study');
  room.step(0.05);
  fakeNow += 900 * 1000; // 15 min at desk
  room.step(0.05);

  const rModal = room.openStudyStats();
  assert(rModal, 'Room study analytics modal should open');
  assert(rModal.textContent.includes('平均專注時長'), 'Modal should display 平均專注時長');
  assert(rModal.textContent.includes('每日讀書時長長條圖'), 'Modal should display bar chart title');
  const rBars = findAll(rModal, (n) => n.getAttribute && n.getAttribute('data-study-bar'));
  assert.strictEqual(rBars.length, 7, 'Bar chart must render 7 daily bars');
  assert.strictEqual(Number(rBars[6].getAttribute('data-sec')), 1500, 'Today bar should include 600s saved + 900s live = 1500s');

  const logLenBeforeRoomEnd = S.studyLog.length;
  room.endSession();
  assert.strictEqual(S.studyLog.length, logLenBeforeRoomEnd + 1, 'Ending room desk study should record session');
  assert.strictEqual(S.studyLog[S.studyLog.length - 1].place, 'room');
  assert.strictEqual(S.studyLog[S.studyLog.length - 1].sec, 900);
  room.close();

  // Lobby study
  ctx.PetLobby.start([dog.id]);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lobby = ctx.PetLobby.current();
  const seat0 = lobby.world.tables[0].seats[0];
  lobby.me.root.position.set(seat0.x, 0, seat0.z);
  lobby.toggleStudy();
  lobby.step(0.05);
  assert.strictEqual(lobby.sitting, true, 'Player should be seated studying in lobby');
  fakeNow += 1200 * 1000; // 20 min in lobby

  const lModal = lobby.openStudyStats();
  assert(lModal, 'Lobby study analytics modal should open');
  const lBars = findAll(lModal, (n) => n.getAttribute && n.getAttribute('data-study-bar'));
  assert.strictEqual(lBars.length, 7, 'Lobby bar chart must render 7 daily bars');
  assert.strictEqual(Number(lBars[6].getAttribute('data-sec')), 2700, 'Today bar in lobby should include 600+900 saved + 1200 live = 2700s');

  lobby.standUp();
  assert.strictEqual(S.studyLog[S.studyLog.length - 1].place, 'lobby');
  assert.strictEqual(S.studyLog[S.studyLog.length - 1].sec, 1200);
  lobby.close();

  console.log('PASS: study analytics bar chart & avg focus duration tests passed (Room + Lobby)');
})().catch((e) => { console.error(e); process.exit(1); });
