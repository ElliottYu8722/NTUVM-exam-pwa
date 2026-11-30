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

function makeEl(tag) {
  let _text = '';
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    style: { cssText: '' },
    children: [],
    attrs: {},
    listeners: {},
    parentNode: null,
    classList: makeClassList(),
    get textContent() {
      if (!this.children.length) return _text;
      return _text + this.children.map((c) => c.textContent || '').join('');
    },
    set textContent(v) {
      _text = v == null ? '' : String(v);
      this.children.length = 0;
    },
    get firstChild() { return this.children[0] || null; },
    appendChild(child) {
      if (!child) return child;
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (this.parentNode) this.parentNode.removeChild(this);
    },
    contains(target) {
      if (target === this) return true;
      return this.children.some((c) => typeof c.contains === 'function' && c.contains(target));
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (!this.listeners[type]) return;
      this.listeners[type] = this.listeners[type].filter((f) => f !== fn);
    },
    dispatch(type, ev) {
      const e = Object.assign({ type, target: this, stopPropagation() {}, preventDefault() {} }, ev);
      (this.listeners[type] || []).forEach((fn) => fn(e));
    },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
  return el;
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
    x: x || 0,
    y: y || 0,
    z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  };
}

function makeNode3D(kind) {
  return {
    kind,
    visible: true,
    children: [],
    position: makeVec(0, 0, 0),
    rotation: makeVec(0, 0, 0),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: { opacity: 1 },
    userData: {},
    parent: null,
    add(c) {
      c.parent = this;
      this.children.push(c);
      return c;
    },
    remove(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) {
        this.children.splice(i, 1);
        c.parent = null;
      }
    },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createHarness() {
  const head = makeEl('head');
  const body = makeEl('body');
  const winListeners = {};
  let rafId = 1;
  const rafQueue = new Map();

  const document = {
    head,
    body,
    createElement: (tag) => makeEl(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text), parentNode: null, remove() { if (this.parentNode) this.parentNode.removeChild(this); } })
  };

  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor() { return makeNode3D('Mesh'); } }
  class Sprite { constructor() { return makeNode3D('Sprite'); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) {
      this.fov = fov; this.aspect = aspect; this.near = near; this.far = far;
      this.position = makeVec(0, 0, 0);
      this.quaternion = { copy() {} };
    }
    updateProjectionMatrix() {}
    lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { this.intensity = i; return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { this.intensity = i; return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 999 }; }
    setFromCamera() {}
    intersectObject() { return []; }
  }
  const Geo = function () { return {}; };
  const Mat = function (o) { return Object.assign({}, o || {}); };

  const T = {
    Group, Scene, Mesh, Sprite, Vector2, Vector3, Color,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo, PlaneGeometry: Geo, CircleGeometry: Geo, CylinderGeometry: Geo, SphereGeometry: Geo,
    MeshBasicMaterial: Mat, DoubleSide: 2
  };

  const state = {
    coins: 500,
    owner: { name: 'Tester', look: { g: 'm' } },
    pets: [
      { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴', happy: 60, meals: 0, snacks: 0, items: { toy: true }, daily: {}, tricks: { spin: true, down: true, shake: true }, tricksToday: 0 },
      { id: 'cat1', breedId: 'tabby', sp: 'cat', name: '橘貓', happy: 60, meals: 0, snacks: 0, items: { scratcher: true }, daily: {}, tricks: { spin: true, down: true }, tricksToday: 0 },
      { id: 'gecko1', breedId: 'leopard', sp: 'gecko', name: '守宮', happy: 60, meals: 0, snacks: 0, items: {}, daily: {}, tricks: {}, tricksToday: 0 },
      { id: 'fish1', breedId: 'goldfish', sp: 'fish', name: '金魚', happy: 60, meals: 0, snacks: 0, items: {}, daily: {}, tricks: {}, tricksToday: 0 }
    ]
  };

  const toasts = [];
  const poseLog = [];

  const PetCore = {
    CFG: { cannedPrice: 10, snackPrice: 1, toyGain: 8, scratchGain: 5, trickGain: 2, trickMax: 6 },
    MEALS: [{ id: 'small', name: '少量', units: 1, price: 1 }],
    TOYS: {
      toy: { name: '藏食玩具', sp: ['dog', 'cat', 'bird'] },
      scratcher: { name: '貓抓板', sp: ['cat'] }
    },
    TRICKS: {
      shake: { name: '握手' },
      down: { name: '趴下' },
      spin: { name: '轉圈' },
      grin: { name: '露齒笑' }
    },
    spOf: (p) => p.sp,
    findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
    food: (p) => ({ meal: '飼料', canned: p.sp === 'gecko' ? '蜂蠟蟲大餐' : '高級罐頭' }),
    snackList: (p) => (p.sp === 'fish' ? [{ id: 'bloodworm', name: '紅蟲' }] : [{ id: 'treat', name: '點心' }]),
    feedStyle: (p) => (p.sp === 'fish' ? 'flake' : p.sp === 'gecko' ? 'tongs' : 'bowl'),
    trickOk: (p, k) => (p.sp === 'dog' || p.sp === 'cat') && k !== 'nails',
    nailDue: () => false,
    feed: (S, id) => {
      const p = PetCore.findPet(S, id);
      if (!p) return { ok: false, msg: '找不到寵物' };
      p.meals += 1;
      S.coins -= 1;
      return { ok: true, msg: '已餵 ' + p.name };
    },
    snack: (S, id) => {
      const p = PetCore.findPet(S, id);
      if (!p) return { ok: false, msg: '找不到寵物' };
      p.snacks += 1;
      S.coins -= 1;
      return { ok: true, msg: p.name + ' 吃了零食' };
    },
    useToy: (S, id, k) => {
      const p = PetCore.findPet(S, id);
      p.daily[k] = true;
      return { ok: true, msg: p.name + ' 玩了玩具' };
    },
    perform: (S, id, k) => {
      const p = PetCore.findPet(S, id);
      p.tricksToday += 1;
      return { ok: true, msg: p.name + ' 表演了 ' + k };
    },
    trimNails: () => ({ ok: true, msg: '剪好了' })
  };

  const PetUI = {
    state: () => state,
    toast: (t) => toasts.push(t),
    open: () => {},
    close: () => {}
  };

  const PetStore = { save: () => {} };

  const PetAvatar = {
    build: () => makeNode3D('Avatar'),
    newAnim: () => ({ t: 0 }),
    animate: () => {},
    label: (text, opts) => {
      const sp = makeNode3D('Sprite');
      sp.text = text;
      sp.scale.set(0.5, (opts && opts.h) || 0.26, 1);
      return sp;
    }
  };

  const Pet3D = {
    loadThree: () => Promise.resolve(),
    stage: () => ({ setActive() {} }),
    _i: () => ({
      T,
      toon: (c, o) => Object.assign({ color: c }, o || {}),
      mesh: (geo, mat, x, y, z) => {
        const m = makeNode3D('Mesh');
        m.position.set(x || 0, y || 0, z || 0);
        return m;
      },
      heartGeo: () => ({}),
      buildPet: (p) => {
        const g = makeNode3D('Pet:' + p.id);
        g.userData = {
          petId: p.id,
          scale: p.sp === 'gecko' ? 0.65 : 0.9,
          tl: 0.5,
          hr: 0.25,
          upperBase: 0.5,
          headBase: 0.3,
          upper: makeNode3D('Upper'),
          head: makeNode3D('Head'),
          torso: makeNode3D('Torso'),
          swimFn: p.sp === 'fish' ? () => {} : null
        };
        return g;
      },
      feedProp: (style) => {
        const g = makeNode3D('FeedProp:' + style);
        g.userData = { food: makeNode3D('Food') };
        return g;
      }
    })
  };

  const PetLobby = {
    shared: {
      clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      angDiff: (a, b) => {
        let d = a - b;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return d;
      },
      mkBtn: (label, css, fn) => {
        const b = makeEl('button');
        b.textContent = label;
        b.style.cssText = css;
        b.addEventListener('click', (e) => fn(e));
        return b;
      },
      petPose: (g, ps, dt, act, down) => {
        ps.t += dt;
        poseLog.push({ id: g.userData.petId, act, down: !!down });
      }
    }
  };

  const windowObj = {
    innerWidth: 1024,
    innerHeight: 768,
    devicePixelRatio: 2,
    document,
    PetCore,
    PetUI,
    PetStore,
    PetAvatar,
    Pet3D,
    PetLobby,
    addEventListener(type, fn) {
      if (!winListeners[type]) winListeners[type] = [];
      winListeners[type].push(fn);
    },
    removeEventListener(type, fn) {
      if (!winListeners[type]) return;
      winListeners[type] = winListeners[type].filter((f) => f !== fn);
    },
    requestAnimationFrame(fn) {
      const id = rafId++;
      rafQueue.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) {
      rafQueue.delete(id);
    }
  };
  windowObj.window = windowObj;
  windowObj.globalThis = windowObj;

  const code = fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8');
  vm.runInNewContext(code, Object.assign(windowObj, {
    document,
    console,
    Math,
    Date,
    Object,
    Array,
    String,
    Number,
    Boolean,
    Promise,
    setTimeout,
    clearTimeout
  }));

  return { window: windowObj, state, toasts, poseLog };
}

(async function run() {
  // 1. 相容原本單一 petId 呼叫，多隻陸生進房間、魚留魚缸
  const h = createHarness();
  h.window.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const room = h.window.PetRoom.current();
  assert(room, 'Room should be created');
  assert.strictEqual(room.state, 'play', 'Room should enter play state');
  assert.strictEqual(room.pets.length, 3, 'Only 3 terrestrial pets should enter room');
  assert.deepStrictEqual(room.pets.map((e) => e.id), ['dog1', 'cat1', 'gecko1'], 'Fish must not be in room.pets');
  assert.strictEqual(room.world.tanks.length, 1, 'Fish should remain in fish tank');
  assert.strictEqual(room.world.tanks[0].pet.id, 'fish1');

  // 檢查每隻寵物各有獨立 g, ps, shadow, label
  const pss = new Set(room.pets.map((e) => e.ps));
  const shadows = new Set(room.pets.map((e) => e.shadow));
  const labels = new Set(room.pets.map((e) => e.label));
  assert.strictEqual(pss.size, 3, 'Each pet has independent animation state');
  assert.strictEqual(shadows.size, 3, 'Each pet has independent shadow');
  assert.strictEqual(labels.size, 3, 'Each pet has independent name label');
  assert.strictEqual(room.pets[0].label.text, '柴柴');
  assert.strictEqual(room.pets[1].label.text, '橘貓');
  assert.strictEqual(room.pets[2].label.text, '守宮');

  // 2. 步進跟隨：多隻寵物跟隨主人且位置錯開不重疊
  for (let i = 0; i < 40; i++) room.step(0.05);
  for (let i = 0; i < room.pets.length; i++) {
    for (let j = i + 1; j < room.pets.length; j++) {
      const a = room.pets[i].g.position;
      const b = room.pets[j].g.position;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      assert(d >= 0.55, `Pets ${i} and ${j} should be spaced apart (dist=${d.toFixed(3)})`);
    }
  }

  // 3. 抽屜「互動對象」選單與中途切換不跑票
  room.toggleDrawer(true);
  const pickerBtns = findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-pet-id'));
  assert.strictEqual(pickerBtns.length, 3, 'Drawer should list all 3 terrestrial pets');
  assert.deepStrictEqual(pickerBtns.map((b) => b.textContent), ['柴柴', '橘貓', '守宮']);

  // 切換互動對象到 橘貓 (cat1)
  pickerBtns[1].dispatch('click');
  assert.strictEqual(room.petId, 'cat1', 'Clicking picker should switch active petId to cat1');

  // 餵食 cat1（少量），然後在進食動畫中切到 dog1
  const mealBtn = findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.textContent.startsWith('少量'))[0];
  assert(mealBtn, 'Feed button should exist');
  mealBtn.dispatch('click');
  assert(room.feed, 'Feed animation should start');
  assert.strictEqual(room.feed.target.id, 'cat1', 'Feed target should bind to cat1');
  assert.strictEqual(h.state.pets[1].meals, 1, 'cat1 meals should increment');
  assert.strictEqual(h.state.pets[0].meals, 0, 'dog1 meals should stay 0');

  // 進食中途打開抽屜改選 dog1，再跑幾幀 step()
  room.toggleDrawer(true);
  const pickerBtns2 = findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-pet-id'));
  pickerBtns2[0].dispatch('click');
  assert.strictEqual(room.petId, 'dog1');

  h.poseLog.length = 0;
  room.step(0.05);
  const catPose = h.poseLog.find((x) => x.id === 'cat1');
  const dogPose = h.poseLog.find((x) => x.id === 'dog1');
  assert.strictEqual(catPose.act, 'eat', 'cat1 should still be eating after switching picker');
  assert.notStrictEqual(dogPose.act, 'eat', 'dog1 must not steal eat animation');

  // 清掉 feed，改測技能 spin 綁定 cat1 後中途切換到 dog1
  while (room.feed) room.step(0.5);
  room.dTab = 'skill';
  room.renderDrawer();
  const pickerForCat = findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-pet-id') === 'cat1')[0];
  pickerForCat.dispatch('click');
  const spinBtn = findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.textContent.startsWith('轉圈'))[0];
  assert(spinBtn, 'Spin skill button should exist for cat1');
  spinBtn.dispatch('click');
  assert(room.fx && room.fx.target.id === 'cat1', 'Skill fx must bind to cat1');

  const rotCatBefore = room.pets[1].g.rotation.y;
  const rotDogBefore = room.pets[0].g.rotation.y;

  // 中途切換互動對象到 dog1
  room.toggleDrawer(true);
  findAll(room.dBody, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-pet-id') === 'dog1')[0].dispatch('click');
  room.toggleDrawer(false);

  // 讓主人停住避免狗為了轉向而大幅旋轉，檢驗只有 cat1 持續執行 spin
  room.step(0.1);
  const catSpinDelta = room.pets[1].g.rotation.y - rotCatBefore;
  assert(Math.abs(catSpinDelta - 0.4) < 1e-6, 'cat1 should keep spinning even after switching picker');
  assert.notStrictEqual(room.pets[0].g.rotation.y, rotDogBefore + 0.4, 'dog1 should not receive spin');

  // 等技能結束
  while (room.fx) room.step(0.5);

  // 3b. 睡覺與書桌模式多隻待命位置也錯開
  room.setMode('sleep');
  for (let i = 0; i < 40; i++) room.step(0.05);
  for (let i = 0; i < room.pets.length; i++) {
    for (let j = i + 1; j < room.pets.length; j++) {
      const d = Math.hypot(room.pets[i].g.position.x - room.pets[j].g.position.x, room.pets[i].g.position.z - room.pets[j].g.position.z);
      assert(d >= 0.55, `Sleep rest pets ${i} and ${j} should be spaced apart (dist=${d.toFixed(3)})`);
    }
  }
  room.setMode('free');

  // 4. 觀賞魚缸隱藏全部陸生寵物，離開後全部恢復
  room.enterTank(room.world.tanks[0]);
  assert.strictEqual(room.mode, 'tank');
  room.pets.forEach((e) => assert.strictEqual(e.g.visible, false, `Land pet ${e.id} must be hidden in tank mode`));

  room.exitTank();
  assert.strictEqual(room.mode, 'free');
  room.pets.forEach((e) => assert.strictEqual(e.g.visible, true, `Land pet ${e.id} must be visible after exiting tank`));

  // 5. 若用魚的 petId 啟動房間，仍能相容開房並讓陸生寵物進房
  room.close();
  const h2 = createHarness();
  h2.window.PetRoom.start('fish1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = h2.window.PetRoom.current();
  assert.strictEqual(room2.state, 'play');
  assert.strictEqual(room2.pets.length, 3);
  assert.strictEqual(room2.petId, 'dog1', 'Should fallback drawer target to first land pet when started with fish');
  room2.close();

  console.log('PASS: pet-room multi-pet tests (5/5 groups passed)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
