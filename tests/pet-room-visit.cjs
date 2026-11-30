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
    type: '',
    value: '',
    disabled: false,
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
    focus() {},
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
  let rayHitObj = null;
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
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 999 }; }
    setFromCamera() {}
    intersectObject(obj) { return obj === rayHitObj ? [{ object: obj }] : []; }
  }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2
  };

  // Fake Firestore for PetSocial
  const dbDocs = {
    petUsers: {
      FR1234: {
        name: '小美',
        look: { g: 'f', hair: '#5a3a22' },
        pet: { id: 'fp1', name: '雪寶', breedId: 'poodleRed', bcs: 5, muscle: 1, wear: 'angel', harness: false },
        pets: [
          { id: 'fp1', name: '雪寶', breedId: 'poodleRed', bcs: 5, muscle: 1, wear: 'angel', harness: false },
          { id: 'fp2', name: '刺刺', breedId: 'hedgehog', bcs: 5, muscle: 0, wear: 'xmas', harness: false },
          { id: 'fp3', name: '小金', breedId: 'tai', bcs: 5, muscle: 0, wear: '', harness: false }
        ],
        roomPhoto: 'data:image/jpeg;base64,FRIENDPHOTO',
        ts: Date.now()
      }
    }
  };
  let online = true;
  const fakeDb = {
    collection(col) {
      return {
        where() {
          return {
            orderBy() { return { limit() { return { onSnapshot() { return () => {}; } }; } }; },
            onSnapshot() { return () => {}; }
          };
        },
        doc(id) {
          return {
            set(doc) {
              dbDocs[col] = dbDocs[col] || {};
              dbDocs[col][id] = Object.assign({}, dbDocs[col][id] || {}, doc);
              return Promise.resolve();
            },
            get() {
              const d = dbDocs[col] && dbDocs[col][id];
              return Promise.resolve({ exists: !!d, data: () => d });
            },
            collection() {
              return {
                orderBy() { return { limit() { return { onSnapshot() { return () => {}; } }; } }; }
              };
            }
          };
        }
      };
    }
  };

  const toasts = [];
  const builtPets = [];
  let chatOpenedFor = null;
  let lobbyClosed = false;

  const state = {
    coins: 250,
    roomPhoto: 'data:image/jpeg;base64,MYPHOTO',
    owner: { name: '我', friendCode: 'ME0001', look: { g: 'm' } },
    friends: [{ code: 'FR1234', name: '小美' }],
    pets: [
      { id: 'my1', breedId: 'shiba', name: '阿柴', bcs: 5, muscle: 0, happy: 90, wear: 'gold', items: { clothes: { gold: true } }, equip: {} }
    ],
    activeId: 'my1',
    daily: {},
    studyLog: {}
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

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document, localStorage,
    get db() { return online ? fakeDb : null; },
    PetCore: {
      CFG: { cannedPrice: 10, snackPrice: 1, trickMax: 3, trickGain: 5, toyGain: 8 },
      CLOTHES: { normal: {}, trend: {}, gold: {}, xmas: {}, butterfly: {}, angel: {}, sales: {}, sailor: {}, rocker: {} },
      MEALS: [], TOYS: {}, TRICKS: {},
      spOf: (p) => (p.breedId === 'tai' ? 'fish' : (p.breedId === 'hedgehog' ? 'hedgehog' : 'dog')),
      breed: (id) => ({ name: id }),
      findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
      food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false
    },
    PetStore: { save() {} },
    PetUI: {
      state: () => state,
      current: () => state.pets[0],
      toast(m) { toasts.push(m); },
      open() {},
      close() {},
      tab: () => 'lobby',
      rerender() {}
    },
    PetAvatar: {
      build: (look) => Object.assign(makeNode3D('Avatar'), { userData: { look } }),
      newAnim: () => ({ t: 0 }),
      animate(root, A, dt, act) { A.lastAct = act; },
      label: (t) => Object.assign(makeNode3D('Label'), { userData: { text: t } })
    },
    Pet3D: {
      loadThree: () => Promise.resolve(),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, o) => Object.assign({ color: c }, o || {}),
        mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
        heartGeo: () => ({ type: 'Heart' }),
        buildPet: (p) => {
          builtPets.push(p);
          const g = makeNode3D('Pet');
          const upper = makeNode3D('Upper');
          const head = makeNode3D('Head');
          g.userData = { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3, upper, head, torso: upper };
          return g;
        },
        feedProp: () => makeNode3D('Feed')
      })
    },
    PetLobby: {
      current: () => (lobbyClosed ? null : { close() { lobbyClosed = true; } }),
      shared: {
        clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
        angDiff: (a, b) => a - b,
        mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; },
        petPose() {}
      }
    },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    scrollTo() {}
  };
  win.window = win; win.globalThis = win;

  const ctx = Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-social.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  // 1. PetSocial.publish() publishes full pets array + roomPhoto
  const pubOk = await win.PetSocial.publish();
  assert.strictEqual(pubOk, true, 'publish should succeed');
  const myDoc = dbDocs.petUsers.ME0001;
  assert(Array.isArray(myDoc.pets) && myDoc.pets.length === 1, 'publish must include pets array');
  assert.strictEqual(myDoc.pets[0].id, 'my1');
  assert.strictEqual(myDoc.pets[0].wear, 'gold');
  assert.strictEqual(myDoc.roomPhoto, 'data:image/jpeg;base64,MYPHOTO', 'publish must include roomPhoto');

  // 2. PetSocial.fetchFriendRoom() online fetch
  const fetched = await win.PetSocial.fetchFriendRoom('FR1234', '小美');
  assert.strictEqual(fetched.ok, true);
  assert.strictEqual(fetched.room.name, '小美');
  assert.strictEqual(fetched.room.pets.length, 3);
  assert.strictEqual(fetched.room.roomPhoto, 'data:image/jpeg;base64,FRIENDPHOTO');

  // 3. PetSocial.fetchFriendRoom() offline fallback to cached profile
  online = false;
  const cachedRes = await win.PetSocial.fetchFriendRoom('FR1234', '小美');
  assert.strictEqual(cachedRes.ok, true, 'Should fall back to cached profile when offline');
  assert.strictEqual(cachedRes.room.pets.length, 3);
  online = true;

  // 4. Chat header has 拜訪 button for friend, clicking it visits friend room & closes lobby
  win.PetSocial.openChat('FR1234', '小美');
  const chatEl = document.getElementById('petChat');
  assert(chatEl, 'Chat modal should open');
  const visitChatBtn = findAll(chatEl, (n) => n.tagName === 'BUTTON' && n.textContent === '拜訪')[0];
  assert(visitChatBtn, 'Friend chat header must have 拜訪 button');
  visitChatBtn.click();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  assert.strictEqual(document.getElementById('petChat'), null, 'Chat should close when visiting friend');
  assert.strictEqual(lobbyClosed, true, 'Active 3D lobby should close cleanly before visiting room');

  // 5. Verify Room entered visit mode properly
  const room = win.PetRoom.current();
  assert(room, 'PetRoom should be active in visit mode');
  assert(room.visit && room.visit.code === 'FR1234');
  assert.strictEqual(room.titleEl.textContent, '小美 的房間（拜訪中）');
  assert(room.coinEl.style.cssText.includes('display:none'), 'Coins pill should be hidden in visit mode');
  assert(room.hostChar, 'Friend host avatar should spawn in visited room');
  assert.strictEqual(room.pets.length, 2, 'Friend should have 2 terrestrial pets (poodleRed + hedgehog)');
  assert.strictEqual(room.world.tanks.length, 1, 'Friend should have 1 fish tank (tai)');
  assert.strictEqual(room.world.frame.userData.photoUrl, 'data:image/jpeg;base64,FRIENDPHOTO', 'Friend wall photo should be applied');

  // Check outfit clothes map enabled on remote pet
  const builtPoodle = builtPets.find((p) => p.name === '雪寶');
  assert(builtPoodle && builtPoodle.items.clothes.angel === true, 'Remote pet outfits must be enabled');

  // 6. Owner-only buttons hidden; greet & chat visible
  assert.strictEqual(room.sleepBtn.style.display, 'none');
  assert.strictEqual(room.studyBtn.style.display, 'none');
  assert.strictEqual(room.phoneBtn.style.display, 'none');
  assert.strictEqual(room.notesBtn.style.display, 'none');
  assert.strictEqual(room.statsBtn.style.display, 'none');
  assert.strictEqual(room.greetBtn.style.display, '');
  assert.strictEqual(room.chatBtn.style.display, '');

  // 7. Drawer in visit mode has 互動 & 顯示 tabs (no 餵食/玩具/技能)
  room.toggleDrawer(true);
  assert(room.dTabBtns.visit && room.dTabBtns.show, 'Visit drawer must have 互動 and 顯示 tabs');
  assert(!room.dTabBtns.feed && !room.dTabBtns.toy && !room.dTabBtns.skill, 'Visit drawer must not have owner tabs');
  const petBtns = findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-visit-pet'));
  const fishBtns = findAll(room.dBody, (n) => n.getAttribute && n.getAttribute('data-visit-fish'));
  assert.strictEqual(petBtns.length, 2, 'Drawer should list both friend terrestrial pets');
  assert.strictEqual(fishBtns.length, 1, 'Drawer should list friend fish tank');

  // 8. Petting friend's pet spawns hearts, sets jump fx, waves host, toasts
  toasts.length = 0;
  petBtns[0].click();
  assert(room.fx && room.fx.kind === 'jump' && room.fx.target.name === '雪寶', 'Petting friend pet should trigger jump');
  assert(room.hearts.length >= 3, 'Petting friend pet should spawn hearts');
  assert(room.hostWaveT > 0, 'Host should wave when friend pets their pet');
  assert(toasts.some((m) => m.includes('雪寶')), 'Toast should mention pet name');

  // 9. Greeting host waves both visitor & host
  toasts.length = 0;
  room.greetBtn.click();
  assert(room.meWaveT > 0 && room.hostWaveT > 0, 'greetHost should wave visitor and host');
  room.step(0.05);
  assert.strictEqual(room.me.A.lastAct, 'wave');
  assert.strictEqual(room.hostChar.A.lastAct, 'wave');
  assert(toasts.some((m) => m.includes('小美') && m.includes('打招呼')));

  // 10. Tapping frame & stickyBoard in visit mode is read-only
  toasts.length = 0;
  rayHitObj = room.world.frame;
  room.tap(512, 384);
  assert.strictEqual(room.photoModal, null, 'Tapping friend frame must not open upload modal');
  assert(toasts.some((m) => m.includes('相框')));

  toasts.length = 0;
  rayHitObj = room.world.stickyBoard;
  room.tap(512, 384);
  assert(!room.notesModal, 'Tapping friend sticky board must not open local notes modal');
  assert(toasts.some((m) => m.includes('便利貼')));

  // Tapping friend pet directly in 3D calls petFriend
  toasts.length = 0;
  rayHitObj = room.pets[1].g;
  room.tap(512, 384);
  assert(toasts.some((m) => m.includes('刺刺')), 'Tapping friend pet in 3D should pet it');
  rayHitObj = null;

  // 11. Visiting friend's fish tank + poking fish + exit restores hostChar
  room.enterTank(room.world.tanks[0]);
  assert.strictEqual(room.mode, 'tank');
  assert.strictEqual(room.hostChar.root.visible, false);
  toasts.length = 0;
  room.poke(room.world.tanks[0]);
  assert(toasts.some((m) => m.includes('小美') && m.includes('小金')));
  room.exitTank();
  assert.strictEqual(room.hostChar.root.visible, true);

  // 12. Visibility toggles in visit mode do NOT overwrite localStorage vetpet_room_vis
  room.setPetVis('fp1', false);
  assert.strictEqual(localStorage.getItem('vetpet_room_vis'), null, 'Visit mode visibility should not overwrite owner prefs');

  // 13. Clean close
  room.close();
  assert.strictEqual(win.PetRoom.current(), null);

  // 14. Visiting friend with 0 pets still opens without closing
  win.PetRoom.visit({ code: 'EMPTY1', name: '新手朋友', look: null, pets: [], roomPhoto: '' });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const emptyRoom = win.PetRoom.current();
  assert(emptyRoom && emptyRoom.visit.code === 'EMPTY1', 'Visiting friend with 0 pets must stay open');
  assert.strictEqual(emptyRoom.pets.length, 0);
  emptyRoom.close();

  // 15. Verify PetUI Lobby tab renders 拜訪 button for friends and calls visitFriend
  let uiState = null;
  const uiWin = {
    innerWidth: 1024, innerHeight: 768, document, localStorage,
    PetStore: { load: () => uiState, save() {}, reset() {}, requestPersist() {} },
    Pet3D: { mount() {}, unmount() {}, stage: () => null },
    PetSocial: {
      status: () => 'ok',
      profile: (c) => dbDocs.petUsers[c] || null,
      unread: () => false,
      reqList: () => [],
      threadList: () => [],
      fetchProfiles() {},
      visitFriend(code, name) { chatOpenedFor = { code, name }; return Promise.resolve(true); },
      openChat() {}
    },
    PetRoom: win.PetRoom,
    PetLobby: { start() {}, shared: {} },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    setTimeout, clearTimeout
  };
  uiWin.window = uiWin; uiWin.globalThis = uiWin;
  const uiCtx = Object.assign(uiWin, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), uiCtx);
  uiState = uiWin.PetCore.newState();
  uiState.owner = { name: '我', level: 2, friendCode: 'ME0001', look: { g: 'm' } };
  uiState.friends = [{ code: 'FR1234', name: '小美' }];
  uiWin.PetCore.adopt(uiState, 'shiba', '阿柴', 0, Date.now());
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), uiCtx);
  uiWin.PetUI.open();
  const panel = document.getElementById('petPanel');
  const lobbyTabBtn = findAll(panel, (n) => n.tagName === 'BUTTON' && (n.innerHTML || '').includes('大廳'))[0];
  assert(lobbyTabBtn, 'PetUI must have 大廳 tab');
  lobbyTabBtn.click();
  const friendsToggle = findAll(panel, (n) => n.getAttribute && n.getAttribute('data-lobby-toggle') === 'friends')[0];
  assert(friendsToggle, 'Lobby tab must have collapsible 好友 accordion');
  friendsToggle.click();
  const visitFriendBtn = findAll(panel, (n) => n.getAttribute && n.getAttribute('data-visit-friend') === 'FR1234')[0];
  assert(visitFriendBtn, 'Friends list in Lobby tab must render 拜訪 button');
  assert.strictEqual(visitFriendBtn.textContent, '拜訪');
  visitFriendBtn.click();
  assert.deepStrictEqual(chatOpenedFor, { code: 'FR1234', name: '小美' }, 'Clicking 拜訪 should call PetSocial.visitFriend');

  console.log('PASS: pet-room-visit.cjs');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-room-visit.cjs', e);
  process.exit(1);
});
