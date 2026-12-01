'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
}
function makeEl(tag, id) {
  let _text = '';
  return {
    tagName: tag.toUpperCase(), id: id || '', className: '', title: '', value: '', checked: false,
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return this.textContent; },
    set innerHTML(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get childNodes() { return this.children; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (!c) return c; c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { if (this.listeners[type]) this.listeners[type] = this.listeners[type].filter((f) => f !== fn); },
    querySelector(sel) {
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return findAll(this, (n) => String(n.className || '').split(/\s+/).includes(cls))[0] || null;
      }
      if (sel.startsWith('#')) {
        const i = sel.slice(1);
        return findAll(this, (n) => n.id === i)[0] || null;
      }
      return null;
    },
    click() {
      const ev = { target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} };
      if (typeof this.onclick === 'function') this.onclick(ev);
      (this.listeners.click || []).forEach((fn) => fn(ev));
    },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; },
    scrollTo() {}
  };
}
function findAll(root, pred, out = []) {
  if (!root) return out;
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
    clone() { return makeVec(this.x, this.y, this.z); }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1), quaternion: { copy() {} }, material: mat || { color: { set() {} } },
    userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

(async function run() {
  let fakeNow = 1796000000000;
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [fakeNow])); }
    static now() { return fakeNow; }
  }

  const ls = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null),
    setItem: (k, v) => { ls[k] = String(v); },
    removeItem: (k) => { delete ls[k]; }
  };
  const document = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || null; },
    addEventListener() {}
  };

  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class Fog { constructor() {} }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  class PointLight { constructor() { return makeNode3D('Light'); } }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    TorusGeometry: Geo('Torus'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  const intervals = [];
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document, localStorage, navigator: {},
    CustomEvent: function (name, init) { return { type: name, detail: init && init.detail }; },
    dispatchEvent() {}, addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {},
    setInterval: (fn) => { const id = intervals.length + 1; intervals.push({ id, fn, cleared: false }); return id; },
    clearInterval: (id) => { const it = intervals.find((x) => x.id === id); if (it) it.cleared = true; },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: {
      loadThree: () => Promise.resolve(),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, o) => Object.assign({ color: c }, o || {}),
        mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
        buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3, head: makeNode3D('Head'), upper: makeNode3D('Upper'), jaw: makeNode3D('Jaw'), legs: [makeNode3D('L'), makeNode3D('L'), makeNode3D('L'), makeNode3D('L')] } })
      })
    },
    PetPlay: { _animatePet() {} }
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage, console, Math, Date: FakeDate, Object, Array, String, Number, Boolean, Promise, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval });

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-store.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-discuss.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  const S = win.PetUI.state();
  win.PetCore.createOwner(S, '小明');
  const ad = win.PetCore.adopt(S, 'shiba', '柴柴', 365, fakeNow);
  assert(ad.ok);
  S.coins = 100;

  // ===== 1. Room Study Mode -> 歷屆考題 -> Continuous Study Timer + Coin Award -> 回到我的動物 -> 回到房間 -> 結束 =====
  win.PetRoom.start(ad.pet.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const rm = win.PetRoom.current();
  assert(rm && rm.examBtn, 'Room must have 歷屆考題 button');
  assert.strictEqual(rm.examBtn.style.display, 'none', '歷屆考題 button hidden before study mode');

  // Walk near desk and press 讀書
  rm.me.root.position.set(3.4, 0, -2.5);
  rm.pickDesk('study');
  assert.strictEqual(rm.examBtn.style.display, '', '歷屆考題 button MUST appear once study mode is pressed');

  // Click 歷屆考題 -> room minimizes, exam UI unblocks, float bar shows!
  rm.examBtn.click();
  assert.strictEqual(rm.minimized, true, 'Room must minimize when entering 歷屆考題');
  assert.strictEqual(rm.el.style.display, 'none', 'Room overlay must be hidden so exam UI is visible');
  assert.strictEqual(rm.cssEl, null, 'Room must unblock .left.panel/.right.panel for 歷屆考題');
  const bar = win.PetStudyBridge.bar();
  assert(bar && bar.id === 'petStudyFloatBar', 'Floating study timer bar must appear');
  const timerEl = findAll(bar, (n) => n.getAttribute('data-study-timer') === '1')[0];
  const petBtn = findAll(bar, (n) => n.getAttribute('data-study-return-pet') === '1')[0];
  const sceneBtn = findAll(bar, (n) => n.getAttribute('data-study-return-scene') === '1')[0];
  const endBtn = findAll(bar, (n) => n.getAttribute('data-study-end') === '1')[0];
  assert(timerEl && petBtn && sceneBtn && endBtn, 'Float bar must have timer, 回到房間, 回到我的動物, 結束');
  assert.strictEqual(petBtn.textContent, '回到我的動物');
  assert.strictEqual(sceneBtn.textContent, '回到房間');

  // Advance 10 min 20 sec (620s) while doing past exams!
  fakeNow += 620 * 1000;
  win.PetStudyBridge.refresh();
  assert(timerEl.textContent.includes('10:20'), 'Timer must keep counting in past exams: ' + timerEl.textContent);
  assert.strictEqual(S.coins, 102, 'Study mode must keep awarding +2 coins per 10 min while in past exams');

  // Click 回到我的動物 -> opens PetUI while study timer keeps running!
  petBtn.click();
  assert.strictEqual(win.PetUI.isOpen(), true, 'Clicking 回到我的動物 must open PetUI');
  assert.strictEqual(petBtn.textContent, '歷屆考題', 'Button should toggle to 歷屆考題 when inside PetUI');
  fakeNow += 40 * 1000;
  win.PetStudyBridge.refresh();
  assert(timerEl.textContent.includes('11:00'), 'Timer must keep counting while checking pets: ' + timerEl.textContent);

  // Click 歷屆考題 -> back to exam UI
  petBtn.click();
  assert.strictEqual(win.PetUI.isOpen(), false, 'Clicking toggle returns to 歷屆考題');
  assert.strictEqual(petBtn.textContent, '回到我的動物');

  // Click 回到房間 -> restores Room with full accumulated time!
  sceneBtn.click();
  assert.strictEqual(rm.minimized, false, 'Room must resume');
  assert.strictEqual(rm.el.style.display, '', 'Room overlay must be visible again');
  assert.strictEqual(win.PetStudyBridge.active(), null, 'Float bar cleared upon returning to room');
  assert(rm.sess && Math.round(rm.sess.sec.study) === 660, 'Room must preserve full 660s study time');

  // End study session -> recorded in PetCore studyLog!
  rm.endSession();
  assert(S.studyLog.some((x) => x.place === 'room' && x.sec >= 660), 'Full study duration (including exam time) must be recorded');
  rm.close(true);

  // ===== 2. Lobby Study Mode -> 歷屆考題 -> 回到我的動物 -> 結束 =====
  win.PetLobby.start([ad.pet.id]);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lob = win.PetLobby.current();
  const tbSeat = lob.world.tables[0].seats[0];
  lob.me.root.position.set(tbSeat.x, 0, tbSeat.z);
  lob.toggleStudy();
  assert.strictEqual(lob.examBtn.style.display, '', 'Lobby must show 歷屆考題 button in study mode');
  lob.examBtn.click();
  assert.strictEqual(lob.minimized, true);
  fakeNow += 180 * 1000;
  win.PetStudyBridge.refresh();
  const lobBar = win.PetStudyBridge.bar();
  const lobTimer = findAll(lobBar, (n) => n.getAttribute('data-study-timer') === '1')[0];
  const lobPetBtn = findAll(lobBar, (n) => n.getAttribute('data-study-return-pet') === '1')[0];
  const lobEndBtn = findAll(lobBar, (n) => n.getAttribute('data-study-end') === '1')[0];
  assert(lobTimer.textContent.includes('03:00'), 'Lobby study timer must keep counting in past exams');
  lobPetBtn.click();
  assert.strictEqual(win.PetUI.isOpen(), true, 'Must be able to return to 我的動物 from Lobby study exam mode');
  lobEndBtn.click();
  assert(S.studyLog.some((x) => x.place === 'lobby' && x.sec >= 180), 'Ending Lobby study from float bar must record full study hours');
  win.PetUI.close();

  // ===== 3. DiscussRoom Study Mode -> 歷屆考題 -> 回到討論室 & 結束 =====
  const rC = await win.PetDiscuss.createRoom({ name: '讀書刷題室', seatCount: 5 });
  await win.PetDiscuss.enterRoom(rC.room.id, '');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const dr = win.PetDiscuss.current();
  dr.toggleStudy();
  assert.strictEqual(dr.examBtn.style.display, '', 'DiscussRoom must show 歷屆考題 button in study mode');
  dr.examBtn.click();
  assert.strictEqual(dr.minimized, true);
  fakeNow += 610 * 1000;
  win.PetStudyBridge.refresh();
  assert.strictEqual(S.coins, 104, 'DiscussRoom study must keep awarding +2 coins/10min while in past exams');
  const drBar = win.PetStudyBridge.bar();
  const drEndBtn = findAll(drBar, (n) => n.getAttribute('data-study-end') === '1')[0];
  drEndBtn.click();
  assert(S.studyLog.some((x) => x.place === 'discuss' && x.sec >= 610), 'Ending DiscussRoom study from float bar must record full study hours');

  console.log('PASS: Study mode -> 歷屆考題 continuous timer, coin award, 回到我的動物 & scene resume tests passed (Room + Lobby + DiscussRoom)');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-study-exam-bridge.cjs', e);
  process.exit(1);
});
