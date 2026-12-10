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
    tagName: tag.toUpperCase(),
    id: '', className: '', title: '', value: '',
    style: { cssText: '' },
    children: [], attrs: {}, listeners: {}, parentNode: null,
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
        const id = sel.slice(1);
        return findAll(this, (n) => n.id === id)[0] || null;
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
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

(async function run() {
  // Syntax check app.js
  new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8'), { filename: 'app.js' });

  const ls = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null),
    setItem: (k, v) => { ls[k] = String(v); },
    removeItem: (k) => { delete ls[k]; }
  };
  const docListeners = {};
  const document = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || null; },
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); }
  };

  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  class PointLight { constructor() { return makeNode3D('Light'); } }
  const Geo = (type) => function (...args) { return { type, args }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  const intervals = [];
  let quizOverlayEl = null;
  let directOverlayCalls = 0;

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document, localStorage, navigator: {},
    CustomEvent: function (name, init) { return { type: name, detail: init && init.detail }; },
    dispatchEvent() {},
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout, clearTimeout,
    setInterval: (fn) => { const id = intervals.length + 1; intervals.push({ id, fn, cleared: false }); return id; },
    clearInterval: (id) => { const it = intervals.find((x) => x.id === id); if (it) it.cleared = true; },
    openRandomQuizPrepOverlay: () => {
      directOverlayCalls++;
      quizOverlayEl = makeEl('div');
      quizOverlayEl.id = 'random-quiz-prep-mask';
      document.body.appendChild(quizOverlayEl);
    },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: {
      loadThree: () => Promise.resolve(),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, o) => Object.assign({ color: c }, o || {}),
        mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
        buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } })
      })
    },
    PetLobby: {
      shared: {
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
        angDiff: (a, b) => a - b,
        petPose() {},
        mkBtn: (txt, css, fn) => { const b = makeEl('button'); b.textContent = txt; b.style.cssText = css || ''; b.addEventListener('click', fn); return b; }
      }
    }
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval });

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-store.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  // Set up owner + pet
  const S = win.PetUI.state();
  win.PetCore.createOwner(S, '小明');
  const ad = win.PetCore.adopt(S, 'shiba', '柴柴', 365, Date.now());
  assert(ad.ok);
  S.coins = 50;
  win.PetStore.save(S);

  // 1. Open own Room -> earnBtn must exist and clicking it opens random quiz without closing Room
  win.PetRoom.start(ad.pet.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const rm = win.PetRoom.current();
  assert(rm && rm.earnBtn, 'Own room top HUD must have 賺金幣 button');
  assert.strictEqual(rm.earnBtn.textContent, '賺金幣');
  assert.strictEqual(rm.earnBtn.getAttribute('data-room-earn'), '1');
  assert.strictEqual(rm.coinEl.textContent, '50 金幣');

  // Start studying before clicking 賺金幣 to ensure study session is NOT ended!
  rm.sess = { kind: 'study', sec: { study: 42, phone: 0 }, paid: 0, run: true, last: Date.now() };
  rm.mode = 'desk';

  rm.earnBtn.click();
  assert.strictEqual(directOverlayCalls, 1, 'Clicking 賺金幣 in room must open random quiz prep overlay');
  assert.strictEqual(rm.quizActive, true, 'Room must mark quizActive=true while quiz is open');
  assert(rm.sess && rm.sess.kind === 'study', 'Room study session must stay intact when earning coins');
  assert.strictEqual(win.PetUI.isOpen(), false, 'PetUI panel must NOT open behind room');

  // 2. Answering a question correctly updates Room coinEl immediately!
  const earned = win.PetUI.onCorrect('114_1_patho_1', false, 'sess1');
  assert.strictEqual(earned, 1);
  assert.strictEqual(rm.coinEl.textContent, '51 金幣', 'Room coin counter must update immediately on correct answer');

  // 3. Closing quiz returns to Room (quizActive=false) and does NOT reopen PetUI panel!
  quizOverlayEl.remove();
  intervals.forEach((it) => { if (!it.cleared) it.fn(); });
  assert.strictEqual(rm.quizActive, false, 'Closing quiz must clear room.quizActive');
  assert.strictEqual(win.PetUI.isOpen(), false, 'Closing room-launched quiz must stay in room, not open PetUI behind it');
  assert.strictEqual(win.PetRoom.current(), rm, 'Room must remain active');

  // 4. Clicking coinEl itself also triggers earnCoins()!
  rm.coinEl.click();
  assert.strictEqual(directOverlayCalls, 2, 'Clicking coin badge in room must also open earn-coins quiz');
  quizOverlayEl.remove();
  intervals.forEach((it) => { if (!it.cleared) it.fn(); });
  rm.close(true);

  // 5. Visiting a friend's room must NOT show earnBtn
  win.PetRoom.visit({ code: 'FRND1234', name: '朋友', pets: [] });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const vrm = win.PetRoom.current();
  assert(!vrm.earnBtn, 'Visiting friend room must NOT show 賺金幣 button');
  vrm.close(true);

  // 6. PetUI's own 賺金幣 button still works and reopens PetUI after quiz closes!
  win.PetUI.open();
  assert.strictEqual(win.PetUI.isOpen(), true);
  win.PetUI.goQuiz();
  assert.strictEqual(win.PetUI.isOpen(), false);
  assert.strictEqual(directOverlayCalls, 3);
  quizOverlayEl.remove();
  intervals.forEach((it) => { if (!it.cleared) it.fn(); });
  assert.strictEqual(win.PetUI.isOpen(), true, 'PetUI must reopen after PetUI-launched quiz closes');

  console.log('PASS: Room 賺金幣 button, live coin update, study preservation, visit-mode hiding & PetUI goQuiz tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-room-earn-coins.cjs', e);
  process.exit(1);
});
