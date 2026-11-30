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
    contains: (c) => set.has(c)
  };
}

function makeEl(tag, doc) {
  let _text = '';
  let _html = '';
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    checked: false,
    disabled: false,
    value: '',
    style: { cssText: '' },
    children: [],
    get childNodes() { return this.children; },
    attrs: {},
    listeners: {},
    parentNode: null,
    classList: makeClassList(),
    get isConnected() {
      let p = this;
      while (p) {
        if (p === doc.body || p === doc.head) return true;
        p = p.parentNode;
      }
      return false;
    },
    get textContent() {
      if (!this.children.length) return _text;
      return _text + this.children.map((c) => c.textContent || '').join('');
    },
    set textContent(v) {
      _text = v == null ? '' : String(v);
      this.children.length = 0;
    },
    get innerHTML() { return _html; },
    set innerHTML(v) {
      _html = v == null ? '' : String(v);
      this.children.length = 0;
      _text = '';
    },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) { this.children.splice(i, 1); child.parentNode = null; }
      return child;
    },
    insertBefore(newNode, refNode) {
      const i = this.children.indexOf(refNode);
      if (i < 0) return this.appendChild(newNode);
      newNode.parentNode = this;
      this.children.splice(i, 0, newNode);
      return newNode;
    },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    querySelector(sel) { return findAll(this, (n) => matches(n, sel))[0] || null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { if (this.listeners[type]) this.listeners[type] = this.listeners[type].filter((f) => f !== fn); },
    dispatch(type, ev) {
      const e = Object.assign({ type, target: this, currentTarget: this, stopPropagation() {}, preventDefault() {} }, ev);
      (this.listeners[type] || []).forEach((fn) => fn(e));
      if (type === 'click' && typeof this.onclick === 'function') this.onclick(e);
    },
    click() { this.dispatch('click'); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; },
    scrollTo() {}
  };
  return el;
}

function matches(node, sel) {
  if (!node || !sel) return false;
  if (sel[0] === '.') return node.className && node.className.split(/\s+/).indexOf(sel.slice(1)) >= 0;
  if (sel[0] === '#') return node.id === sel.slice(1);
  return node.tagName === sel.toUpperCase();
}

function findAll(node, pred, out) {
  out = out || [];
  if (!node) return out;
  if (pred(node)) out.push(node);
  if (node.children) node.children.forEach((c) => findAll(c, pred, out));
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

function makeNode3D(kind) {
  return {
    kind,
    visible: true,
    children: [],
    position: makeVec(0, 0, 0),
    rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: { opacity: 1 },
    userData: {},
    parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createDoc() {
  const doc = {
    readyState: 'complete',
    listeners: {},
    head: null,
    body: null,
    createElement(tag) { return makeEl(tag, doc); },
    createTextNode(text) { return { nodeType: 3, textContent: String(text), parentNode: null, remove() { if (this.parentNode) this.parentNode.removeChild(this); } }; },
    getElementById(id) { return findAll(doc.body, (n) => n.id === id)[0] || findAll(doc.head, (n) => n.id === id)[0] || null; },
    addEventListener(type, fn) { (doc.listeners[type] = doc.listeners[type] || []).push(fn); }
  };
  doc.head = makeEl('head', doc);
  doc.body = makeEl('body', doc);
  return doc;
}

function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor() { return makeNode3D('Mesh'); } }
  class Sprite { constructor() { return makeNode3D('Sprite'); } }
  class InstancedMesh {
    constructor() { const o = makeNode3D('InstancedMesh'); o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set() {} }
  class Fog { constructor() {} }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); }
    updateProjectionMatrix() {}
    lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas', { body: null, head: null }); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  class Raycaster { set() {} intersectObject() { return []; } }
  function GeoFn() { return function () { return { rotateX() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; }; }
  const Mat = function (o) { return Object.assign({}, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: GeoFn(), PlaneGeometry: GeoFn(), CircleGeometry: GeoFn(),
    CylinderGeometry: GeoFn(), SphereGeometry: GeoFn(), ConeGeometry: GeoFn(), TorusGeometry: GeoFn(),
    MeshBasicMaterial: Mat, DoubleSide: 2
  };
}

function makeState() {
  return {
    v: 1,
    coins: 300,
    owner: { name: '小明', gender: 'm', level: 5, friendCode: 'MYCODE01', recoveryCode: 'REC123456789', look: { g: 'm' } },
    friends: [],
    pets: [
      { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴', happy: 80, bcs: 5, muscle: 0, fed: 0, meals: 0, snacks: 0, adoptTs: Date.now(), items: { clothes: {} }, daily: {}, tricks: {}, equip: {}, wear: '' },
      { id: 'cat1', breedId: 'orange', sp: 'cat', name: '橘貓', happy: 80, bcs: 5, muscle: 0, fed: 0, meals: 0, snacks: 0, adoptTs: Date.now(), items: { clothes: {} }, daily: {}, tricks: {}, equip: {}, wear: '' },
      { id: 'bird1', breedId: 'cockatoo', sp: 'bird', name: '小白', happy: 80, bcs: 5, muscle: 0, fed: 0, meals: 0, snacks: 0, adoptTs: Date.now(), items: { clothes: {} }, daily: {}, tricks: {}, equip: {}, wear: '' }
    ]
  };
}

(async function run() {
  // ===== Part A: pet-ui.js 進入大廳前勾選窗 =====
  const docA = createDoc();
  const stateA = makeState();
  const toastsA = [];
  const startCalls = [];

  const PetCoreA = {
    CFG: { cannedPrice: 10, snackPrice: 1, toyGain: 8, scratchGain: 5, trickGain: 2, trickMax: 6, maxLevel: 5, levelCosts: [30, 30, 30, 30], neuterPrice: 50, dewormPrice: 10, checkupPrice: 20, playGain: 50, capNoCare: 70, overUnit: 10 },
    MEALS: [{ id: 'small', name: '少量', units: 1, price: 1 }],
    SPECIES: [['dog', '狗'], ['cat', '貓']],
    BREEDS: [{ id: 'shiba', sp: 'dog', name: '柴犬' }, { id: 'orange', sp: 'cat', name: '橘貓' }, { id: 'cockatoo', sp: 'bird', name: '巴丹鸚鵡' }],
    TOYS: {},
    TRICKS: {},
    CLOTHES: {},
    MUSCLE: {},
    migrate: (s) => s,
    newState: () => stateA,
    tick() {},
    findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
    breed: (id) => PetCoreA.BREEDS.find((b) => b.id === id) || { id, sp: 'dog', name: id },
    spOf: (p) => p.sp,
    need: () => 9,
    food: () => ({ meal: '飼料', canned: '高級罐頭' }),
    snackList: () => [{ id: 'treat', name: '點心' }],
    overdueCare: () => false,
    ageText: () => '1 歲',
    dayKey: () => '2026-11-30',
    mammal: (p) => p.sp === 'dog' || p.sp === 'cat',
    bcsLabel: () => '理想',
    canPlay: () => ({ ok: true, msg: '' }),
    gearOf: () => ({ name: '項圈' }),
    trickOk: () => false,
    nailDue: () => false
  };
  const winA = {
    document: docA,
    CustomEvent: function (n, d) { return { type: n, detail: d && d.detail }; },
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {},
    PetCore: PetCoreA,
    PetStore: { load: () => stateA, save() {}, requestPersist() {} },
    PetSocial: { status: () => 'ok', reqList: () => [], threadList: () => [], unread: () => false, fetchProfiles() {} },
    PetLobby: { start: (ids) => startCalls.push(ids) },
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {}
  };
  winA.window = winA;
  winA.globalThis = winA;
  const uiCode = fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8');
  vm.runInNewContext(uiCode, Object.assign(winA, { document: docA, console, Math, Date, Object, Array, String, Number, Boolean, Promise }));

  winA.PetUI.open();
  // 切到大廳頁籤
  const lobbyNav = findAll(docA.body, (n) => n.tagName === 'BUTTON' && n.innerHTML && n.innerHTML.includes('大廳'))[0];
  assert(lobbyNav, 'Lobby nav button should exist');
  lobbyNav.click();

  // 不該再出現舊的單選「帶誰去大廳」
  assert.strictEqual(findAll(docA.body, (n) => n.textContent === '帶誰去大廳').length, 0, 'Legacy single-select petSwitch should be removed');

  // 點「進入大廳」跳出勾選窗（預設全選）
  const enterBtn = findAll(docA.body, (n) => n.tagName === 'BUTTON' && n.textContent === '進入大廳')[0];
  assert(enterBtn, 'Enter lobby button should exist');
  enterBtn.click();

  const modal = docA.getElementById('petModal');
  assert(modal, 'Lobby pet picker modal should open');
  const allCb = findAll(modal, (n) => n.tagName === 'INPUT' && n.getAttribute('data-lobby-all') === '1')[0];
  const petCbs = findAll(modal, (n) => n.tagName === 'INPUT' && n.getAttribute('data-pet-id'));
  assert(allCb && allCb.checked === true, 'All checkbox should be checked by default');
  assert.strictEqual(petCbs.length, 3, 'All 3 pets should be listed');
  petCbs.forEach((cb) => assert.strictEqual(cb.checked, true, 'Each pet should be checked by default'));

  // 取消一隻 -> 全部自動變 false
  petCbs[1].checked = false;
  petCbs[1].dispatch('change');
  assert.strictEqual(allCb.checked, false, 'Unchecking one pet should uncheck All');

  // 點「全部」取消全選 -> 全部都取消，此時按進入大廳應被擋下
  allCb.checked = false;
  allCb.dispatch('change');
  petCbs.forEach((cb) => assert.strictEqual(cb.checked, false));
  const modalGo = findAll(modal, (n) => n.tagName === 'BUTTON' && n.textContent === '進入大廳')[0];
  modalGo.click();
  assert.strictEqual(startCalls.length, 0, 'Should not start lobby with 0 pets selected');
  assert(docA.getElementById('petModal'), 'Modal should stay open when 0 pets selected');

  // 勾選第 1 與第 3 隻並送出
  petCbs[0].checked = true; petCbs[0].dispatch('change');
  petCbs[2].checked = true; petCbs[2].dispatch('change');
  assert.strictEqual(allCb.checked, false);
  modalGo.click();
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(startCalls.length, 1);
  assert.deepStrictEqual(Array.from(startCalls[0]), ['dog1', 'bird1'], 'Should pass selected petIds array to PetLobby.start');

  // 測試「全部」再勾選一次會全選並送出全部
  enterBtn.click();
  const modal2 = docA.getElementById('petModal');
  const allCb2 = findAll(modal2, (n) => n.tagName === 'INPUT' && n.getAttribute('data-lobby-all') === '1')[0];
  const petCbs2 = findAll(modal2, (n) => n.tagName === 'INPUT' && n.getAttribute('data-pet-id'));
  petCbs2[0].checked = false; petCbs2[0].dispatch('change');
  allCb2.checked = true; allCb2.dispatch('change');
  petCbs2.forEach((cb) => assert.strictEqual(cb.checked, true));
  findAll(modal2, (n) => n.tagName === 'BUTTON' && n.textContent === '進入大廳')[0].click();
  await new Promise((r) => setImmediate(r));
  assert.deepStrictEqual(Array.from(startCalls[1]), ['dog1', 'cat1', 'bird1']);

  // ===== Part B: pet-lobby.js 多隻寵物進大廳、open(petIds)、frame/step、餵食、遠端同步 =====
  const docB = createDoc();
  const T = createThreeMock();
  const stateB = makeState();
  const presenceDocs = [];
  let syncCb = null;
  const poseLog = [];

  const PetCoreB = {
    CFG: { cannedPrice: 10, snackPrice: 1 },
    MEALS: [{ id: 'small', name: '少量', units: 1, price: 1 }],
    spOf: (p) => p.sp,
    findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
    food: () => ({ meal: '飼料', canned: '高級罐頭' }),
    snackList: () => [{ id: 'treat', name: '點心' }],
    feedStyle: () => 'bowl',
    feed: (S, id) => {
      const p = PetCoreB.findPet(S, id);
      p.meals += 1;
      return { ok: true, msg: '已餵 ' + p.name };
    },
    snack: (S, id) => {
      const p = PetCoreB.findPet(S, id);
      p.snacks += 1;
      return { ok: true, msg: p.name + ' 吃了零食' };
    }
  };
  const PetAvatarB = {
    build: () => makeNode3D('Avatar'),
    newAnim: () => ({ t: 0 }),
    animate() {},
    label: (text, opts) => {
      const sp = makeNode3D('Sprite');
      sp.text = text;
      sp.scale.set(0.5, (opts && opts.h) || 0.26, 1);
      return sp;
    }
  };
  const Pet3DB = {
    loadThree: () => Promise.resolve(),
    stage: () => ({ setActive() {} }),
    _i: () => ({
      T,
      toon: (c, o) => Object.assign({ color: c }, o || {}),
      mesh: (geo, mat, x, y, z) => { const m = makeNode3D('Mesh'); m.position.set(x || 0, y || 0, z || 0); return m; },
      buildPet: (p) => {
        const g = makeNode3D('Pet:' + (p.id || p.breedId));
        g.userData = {
          id: p.id || p.breedId, scale: 0.9, tl: 0.5, th: 0.3, leg: 0.4, hr: 0.25, upperBase: 0.5, headBase: 0.3,
          upper: makeNode3D('Upper'), head: makeNode3D('Head'), jaw: makeNode3D('Jaw'),
          legs: [makeNode3D('L0'), makeNode3D('L1'), makeNode3D('L2'), makeNode3D('L3')]
        };
        return g;
      },
      feedProp: () => { const g = makeNode3D('FeedProp'); g.userData = { food: makeNode3D('Food') }; return g; }
    })
  };
  const PetPlayB = {
    _animatePet: (g, S) => { S.t += 0.016; }
  };
  const PetSocialB = {
    petSummary: (p) => p ? { id: p.id, name: p.name, breedId: p.breedId, bcs: p.bcs, muscle: 0, wear: '', harness: false } : null,
    joinLobby: (cb) => { syncCb = cb; return () => {}; },
    setPresence: (d) => presenceDocs.push(d),
    leaveLobby() {},
    closeChat() {}
  };

  let rafId = 1;
  const winB = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 2,
    document: docB,
    PetCore: PetCoreB,
    PetUI: { state: () => stateB, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: PetAvatarB,
    Pet3D: Pet3DB,
    PetPlay: PetPlayB,
    PetSocial: PetSocialB,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame() { return rafId++; }, cancelAnimationFrame() {},
    setInterval: () => 1, clearInterval() {}
  };
  winB.window = winB;
  winB.globalThis = winB;
  const lobbyCode = fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8');
  vm.runInNewContext(lobbyCode, Object.assign(winB, { document: docB, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  // 包裝 shared.petPose 記錄每隻的姿態呼叫
  const origPose = winB.PetLobby.shared.petPose;
  // PetLobby 內部呼叫閉包內的 petPose，但我們可直接檢查 position / rotation 與 me.pets[i].ps
  winB.PetLobby.start(['dog1', 'bird1']);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const lobby = winB.PetLobby.current();
  assert(lobby, 'Lobby should be created');
  assert.strictEqual(lobby.state, 'play');
  assert.deepStrictEqual(Array.from(lobby.petIds), ['dog1', 'bird1']);
  assert.strictEqual(lobby.me.pets.length, 2, 'Lobby should render the 2 selected pets');
  assert.deepStrictEqual(Array.from(lobby.me.pets).map((x) => x.id), ['dog1', 'bird1']);
  assert.notStrictEqual(lobby.me.pets[0].ps, lobby.me.pets[1].ps, 'Each lobby pet must have its own ps');

  // frame() 執行數幀，確認位置錯開且 ps.t 各自推進
  let ts = 100;
  for (let i = 0; i < 30; i++) { ts += 50; lobby.frame(ts); }
  const d01 = Math.hypot(lobby.me.pets[0].pet.position.x - lobby.me.pets[1].pet.position.x, lobby.me.pets[0].pet.position.z - lobby.me.pets[1].pet.position.z);
  assert(d01 >= 0.55, `Lobby pets should stay spaced apart (dist=${d01})`);
  assert(lobby.me.pets[0].ps.t > 0 && lobby.me.pets[1].ps.t > 0, 'Both pets should animate in frame()');

  // presence 應包含 pets 陣列與相容 petId
  assert(presenceDocs.length >= 1);
  assert.strictEqual(presenceDocs[0].pets.length, 2);

  // 遠端玩家帶 2 隻寵物進大廳也能正常渲染與同步
  syncCb([
    { code: 'FRND01', name: '小華', x: 2, z: 10, ry: 0, look: { g: 'f' }, pets: [
      { id: 'r1', name: '波比', breedId: 'corgi', bcs: 5 },
      { id: 'r2', name: '咪咪', breedId: 'tabby', bcs: 5 }
    ] }
  ]);
  assert(lobby.players.FRND01, 'Remote player should be added');
  assert.strictEqual(lobby.players.FRND01.c.pets.length, 2, 'Remote player multi-pet should be rendered');
  lobby.frame(ts + 50);

  // 餵食選單可切換目標並鎖定餵食目標
  lobby.feedMenu();
  const switchBtns = findAll(lobby.menuEl, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-pet-id'));
  assert.strictEqual(switchBtns.length, 2, 'Feed menu should let user choose among lobby pets');
  switchBtns[1].click(); // 切換餵 鳥 (bird1)
  assert.strictEqual(lobby.petId, 'bird1');
  const feedSmall = findAll(lobby.menuEl, (n) => n.tagName === 'BUTTON' && n.textContent.startsWith('少量'))[0];
  feedSmall.click();
  assert(lobby.feedTarget && lobby.feedTarget.id === 'bird1', 'Feed target should bind to bird1');
  assert.strictEqual(stateB.pets[2].meals, 1);
  assert.strictEqual(stateB.pets[0].meals, 0);

  // 坐下讀書時兩隻寵物都跟到桌邊並錯開
  lobby.seat = { id: '0-0', s: { x: -15.6, z: -11.05, ry: Math.PI, petX: -15.6, petZ: -10.25 } };
  lobby.sitting = true;
  while (lobby.feedT > 0) { ts += 200; lobby.frame(ts); }
  for (let i = 0; i < 40; i++) { ts += 50; lobby.frame(ts); }
  const sitDist = Math.hypot(lobby.me.pets[0].pet.position.x - lobby.me.pets[1].pet.position.x, lobby.me.pets[0].pet.position.z - lobby.me.pets[1].pet.position.z);
  assert(sitDist >= 0.55, `Lobby pets at study table should stay spaced apart (dist=${sitDist})`);

  // 測試直接呼叫 lobby2.open(petIds) 與單一 petId 相容
  lobby.close();
  winB.PetLobby.start('cat1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lobby2 = winB.PetLobby.current();
  assert.deepStrictEqual(Array.from(lobby2.petIds), ['cat1'], 'Single petId call should remain compatible');
  assert.strictEqual(lobby2.me.pets.length, 1);
  lobby2.close();

  lobby2.open(['dog1', 'cat1', 'bird1']);
  assert.deepStrictEqual(Array.from(lobby2.petIds), ['dog1', 'cat1', 'bird1'], 'open(petIds) should accept array directly');

  console.log('PASS: pet-lobby multi-pet & picker modal tests (2/2 suites passed)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
