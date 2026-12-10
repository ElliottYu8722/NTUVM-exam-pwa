'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return {
    add: (c) => set.add(c),
    remove: (c) => set.delete(c),
    contains: (c) => set.has(c),
    toggle: (c, f) => (f ? set.add(c) : set.delete(c))
  };
}
function makeEl(tag) {
  let _text = '';
  let _html = '';
  return {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    style: { cssText: '' },
    children: [],
    attrs: {},
    listeners: {},
    parentNode: null,
    classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); _html = _text; this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = v == null ? '' : String(v); if (!_html) { _text = ''; this.children.length = 0; } },
    get firstChild() { return this.children[0] || null; },
    get childNodes() { return this.children; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {},
    setPointerCapture() {},
    querySelector: () => null,
    click() {
      if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {}, preventDefault() {} });
      (this.listeners.click || []).forEach((fn) => fn({ target: this, stopPropagation() {}, preventDefault() {} }));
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
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0),
    rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: mat || { opacity: 1 },
    userData: {},
    parent: null,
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
  const document = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById(id) {
      return findAll(this.body, (n) => n.id === id)[0] || findAll(this.head, (n) => n.id === id)[0] || null;
    },
    querySelector: () => null,
    addEventListener() {}
  };

  /* ===== Part 1: Lobby Friends & Threads Collapsible Accordions ===== */
  let uiState = null;
  const uiWin = {
    innerWidth: 1024, innerHeight: 768, document, localStorage,
    PetStore: { load: () => uiState, save() {}, reset() {}, requestPersist() {} },
    Pet3D: { mount() {}, unmount() {}, stage: () => null },
    PetSocial: {
      status: () => 'ok',
      profile: (c) => (c === 'FR1' ? { name: '小花', pet: { name: '球球', breedId: 'shiba' }, ts: Date.now() } : null),
      unread: () => false,
      hasFriend: (c) => c === 'FR1',
      reqList: () => [],
      threadList: () => [{ code: 'FR1', name: '小花', from: 'FR1', last: '秘密訊息內容', ts: Date.now(), unread: true }],
      fetchProfiles() {},
      visitFriend() {},
      openChat() {}
    },
    PetRoom: { start() {}, visit() {} },
    PetLobby: { start() {}, shared: {} },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    setTimeout, clearTimeout
  };
  uiWin.window = uiWin; uiWin.globalThis = uiWin;
  const uiCtx = Object.assign(uiWin, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), uiCtx);
  uiState = uiWin.PetCore.newState();
  uiState.owner = { name: 'Tester', level: 2, friendCode: 'ME001', look: { g: 'f' } };
  uiState.friends = [{ code: 'FR1', name: '小花' }];
  uiWin.PetCore.adopt(uiState, 'shiba', '阿柴', 0, Date.now());
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), uiCtx);

  uiWin.PetUI.open();
  const panel = document.getElementById('petPanel');
  const goTab = (label) => findAll(panel, (n) => n.tagName === 'BUTTON' && (n.innerHTML || '').includes(label))[0].click();
  goTab('大廳');

  // Both 好友 and 對話紀錄 must start collapsed (bodies not rendered, private content hidden)
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body')).length, 0, 'Friends and Threads must both be collapsed by default');
  assert(!panel.textContent.includes('秘密訊息內容'), 'Thread message preview must not be visible while collapsed');
  assert(!panel.textContent.includes('小花'), 'Friend name must not be visible while collapsed');

  // Expand 好友 -> shows friend, keeps 對話紀錄 collapsed
  findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-toggle') === 'friends')[0].click();
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body') === 'friends').length, 1);
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body') === 'threads').length, 0);
  assert(panel.textContent.includes('小花'), 'Expanding 好友 should reveal friend list');

  // Expand 對話紀錄 -> collapses 好友 and reveals thread
  findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-toggle') === 'threads')[0].click();
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body') === 'friends').length, 0, 'Opening threads should collapse friends');
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body') === 'threads').length, 1);
  assert(panel.textContent.includes('秘密訊息內容'), 'Expanding 對話紀錄 should reveal threads');

  // Click 對話紀錄 again -> collapses
  findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-toggle') === 'threads')[0].click();
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body')).length, 0);

  // Expand 好友, switch tab away and back -> resets to collapsed
  findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-toggle') === 'friends')[0].click();
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body') === 'friends').length, 1);
  goTab('寵物');
  goTab('大廳');
  assert.strictEqual(findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-body')).length, 0, 'Returning to 大廳 tab should start collapsed');

  /* ===== Part 2: Room Proximity Buttons (Desk & Bed) ===== */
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
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };
  const rState = {
    coins: 100, owner: { name: 'Tester', look: { g: 'f' } },
    pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }]
  };
  const rWin = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document, localStorage,
    PetCore: { CFG: { cannedPrice: 10, snackPrice: 1 }, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => rState, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: c }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  rWin.window = rWin; rWin.globalThis = rWin;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(rWin, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  rWin.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = rWin.PetRoom.current();

  // 1. At spawn (0, 0, 2.6), far from both desk and bed -> all 5 buttons hidden
  assert.strictEqual(room.studyBtn.style.display, 'none', 'studyBtn hidden away from desk');
  assert.strictEqual(room.statsBtn.style.display, 'none', 'statsBtn hidden away from desk');
  assert.strictEqual(room.notesBtn.style.display, 'none', 'notesBtn hidden away from desk');
  assert.strictEqual(room.phoneBtn.style.display, 'none', 'phoneBtn hidden away from desk');
  assert.strictEqual(room.sleepBtn.style.display, 'none', 'sleepBtn hidden away from bed');

  // 2. Approach desk -> 讀書 / 讀書分析 / 便利貼 / 玩手機 appear; 睡覺 remains hidden
  room.me.root.position.set(room.world.desk.seat.x, 0, room.world.desk.seat.z + 1.5);
  room.step(0.05);
  assert.strictEqual(room.studyBtn.style.display, '', 'studyBtn visible near desk');
  assert.strictEqual(room.statsBtn.style.display, '', 'statsBtn visible near desk');
  assert.strictEqual(room.notesBtn.style.display, '', 'notesBtn visible near desk');
  assert.strictEqual(room.phoneBtn.style.display, '', 'phoneBtn visible near desk');
  assert.strictEqual(room.sleepBtn.style.display, 'none', 'sleepBtn still hidden near desk');

  // Drawer visibility hide still overrides proximity
  room.setBtnVis('notes', false);
  assert.strictEqual(room.notesBtn.style.display, 'none', 'Hidden notesBtn stays hidden even near desk');
  room.setBtnVis('notes', true);
  assert.strictEqual(room.notesBtn.style.display, '', 'Restored notesBtn reappears near desk');

  // 3. Walk away from desk -> all 4 desk buttons disappear again
  room.me.root.position.set(0, 0, 2.6);
  room.step(0.05);
  assert.strictEqual(room.studyBtn.style.display, 'none');
  assert.strictEqual(room.statsBtn.style.display, 'none');
  assert.strictEqual(room.notesBtn.style.display, 'none');
  assert.strictEqual(room.phoneBtn.style.display, 'none');

  // 4. Approach bed -> 睡覺 appears; desk buttons remain hidden
  room.me.root.position.set(room.world.bed.side.x, 0, room.world.bed.side.z + 1.0);
  room.step(0.05);
  assert.strictEqual(room.sleepBtn.style.display, '', 'sleepBtn visible near bed');
  assert.strictEqual(room.studyBtn.style.display, 'none');
  assert.strictEqual(room.statsBtn.style.display, 'none');
  assert.strictEqual(room.notesBtn.style.display, 'none');
  assert.strictEqual(room.phoneBtn.style.display, 'none');

  // 5. Sleep & wake & walk away -> 起床 visible while sleeping, disappears after waking and walking away
  room.toggleSleep();
  assert.strictEqual(room.sleepBtn.style.display, '');
  assert.strictEqual(room.sleepBtn.textContent, '起床');
  room.wake();
  room.me.root.position.set(0, 0, 2.6);
  room.step(0.05);
  assert.strictEqual(room.sleepBtn.style.display, 'none', 'sleepBtn disappears after walking away from bed');

  room.close();
  console.log('PASS: lobby collapsible friends/threads & room desk/bed proximity buttons tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-lobby-acc-room-proximity.cjs', e);
  process.exit(1);
});
