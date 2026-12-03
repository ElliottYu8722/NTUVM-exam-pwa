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
  const el = {
    tagName: tag.toUpperCase(), id: '', value: '', checked: false, style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return this.textContent; },
    set innerHTML(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {}, select() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
  return el;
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
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0),
    rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: mat || { opacity: 1 },
    userData: {},
    parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    translateX() { return this; }, translateY() { return this; }, translateZ() { return this; },
    lookAt() {},
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

(async function run() {
  const lsStore = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(lsStore, k) ? lsStore[k] : null),
    setItem: (k, v) => { lsStore[k] = String(v); },
    removeItem: (k) => { delete lsStore[k]; }
  };
  let copiedText = '';
  const navigator = {
    clipboard: { writeText: (t) => { copiedText = t; return Promise.resolve(); } },
    mediaDevices: {
      getUserMedia: (opts) => {
        const kind = opts && opts.video ? 'video' : 'audio';
        const tr = { kind, enabled: true, stopped: false, stop() { this.stopped = true; } };
        return Promise.resolve({
          tracks: [tr],
          getTracks() { return this.tracks; },
          getAudioTracks() { return kind === 'audio' ? this.tracks : []; },
          getVideoTracks() { return kind === 'video' ? this.tracks : []; }
        });
      },
      getDisplayMedia: () => {
        const tr = { kind: 'video', enabled: true, stopped: false, stop() { this.stopped = true; } };
        return Promise.resolve({
          tracks: [tr],
          getTracks() { return this.tracks; },
          getVideoTracks() { return this.tracks; }
        });
      }
    }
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
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog, CanvasTexture,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    TorusGeometry: Geo('Torus'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2, SRGBColorSpace: 'srgb'
  };

  const boardTexts = [];
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          fillRect() {}, strokeRect() {}, fillText(t) { boardTexts.push(String(t)); }
        });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  const toasts = [];
  const hostOwner = { name: '房主小明', friendCode: 'HOST1111', look: { g: 'm' } };
  const guestOwner = { name: '同學阿花', friendCode: 'GUES2222', look: { g: 'f' } };
  const state = {
    coins: 100,
    owner: hostOwner,
    pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴', bcs: 5, muscle: 0, wear: '' }],
    studyLog: []
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document, localStorage, navigator,
    PetCore: {
      CLOTHES: {},
      spOf: (p) => p.sp || ((p.breedId === 'betta' || p.breedId === 'goldfish') ? 'fish' : 'dog'),
      findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
      recordStudy: (S, sec, src) => { S.studyLog.push({ sec, src }); }
    },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: {
      loadThree: () => Promise.resolve(),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, o) => Object.assign({ color: c }, o || {}),
        mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
        buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3, leg: 0.3, head: makeNode3D('Head'), upper: makeNode3D('Upper'), jaw: makeNode3D('Jaw'), legs: [makeNode3D('L'), makeNode3D('L'), makeNode3D('L'), makeNode3D('L')] } })
      })
    },
    PetPlay: { _animatePet() {} },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setInterval: () => 1, clearInterval() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage, navigator, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-discuss.js'), 'utf8'), ctx);

  // 1. Verify Main Library (總圖) in Lobby has multiple discussion room signs & proximity buttons
  win.PetLobby.start(['dog1']);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lob = win.PetLobby.current();
  assert(lob.world.discussDoors && lob.world.discussDoors.length === 4, '總圖 must have 4 3D discussion room signs');
  assert(lob.discussBtn, 'Lobby HUD must have 討論室 button');
  assert(lob.libDiscussBar, 'Lobby must have 總圖 proximity discussion room button bar');
  const libBtns = findAll(lob.libDiscussBar, (n) => n.getAttribute && n.getAttribute('data-lib-discuss-btn'));
  assert.strictEqual(libBtns.length, 4, '總圖 proximity bar must show 4 discussion room buttons');

  // Walk near 總圖書館 (z = -24) -> proximity bar becomes visible!
  lob.me.root.position.set(0, 0, -24);
  lob.step(0.016);
  assert.strictEqual(lob.libDiscussBar.style.display, 'flex', 'Walking near 總圖 must reveal discussion room buttons');

  // Open 總圖討論室大廳 menu
  const menu = lob.openDiscussMenu();
  assert(menu && menu.id === 'petDiscussMenu', 'Clicking 討論室 must open 總圖討論室大廳 menu');
  lob.close();

  // 2. Create discussion room with default 5 rolling swivel chairs, password & permanent toggle
  const D = win.PetDiscuss;
  const rDef = await D.createRoom({ name: '獸醫解剖討論室', password: 'vet88', permanent: false });
  assert(rDef.ok && rDef.room, 'Host should create room');
  assert.strictEqual(rDef.room.seatCount, 5, 'Default seat count must be 5');
  assert.strictEqual(rDef.room.password, 'vet88');
  assert.strictEqual(rDef.room.permanent, false);
  assert.strictEqual(rDef.room.hostCode, 'HOST1111');

  // One-click copy invite & parse back room ID + password
  const cp = D.copyInvite(rDef.room);
  assert(cp.ok && copiedText.includes(rDef.room.id) && copiedText.includes('vet88'), 'One-click copy must copy room ID & password');
  const parsed = D.parseInvite(copiedText);
  assert.strictEqual(parsed.id, rDef.room.id);
  assert.strictEqual(parsed.password, 'vet88');

  // 3. Create custom 7-seat permanent room & enter 3D meeting room
  const r7 = await D.createRoom({ name: '病理讀書會', seatCount: 7, permanent: true });
  assert(r7.ok && r7.room.seatCount === 7 && r7.room.permanent === true);

  const ent = await D.enterRoom(r7.room.id, '');
  assert(ent.ok, 'Host should enter 3D discussion room');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const dr = D.current();
  assert(dr && dr.world, '3D DiscussRoom must be active');
  assert.strictEqual(dr.world.table.userData.type, 'round_table', 'Meeting room must have a round table');
  assert.strictEqual(dr.world.chairs.length, 7, 'Meeting room must build custom 7 chairs');
  dr.world.chairs.forEach((ch) => {
    assert.strictEqual(ch.group.userData.hasWheels, true, 'Every chair must be a rolling swivel chair');
    assert.strictEqual(ch.group.userData.wheelCount, 5, 'Each swivel chair must have 5 rolling wheels');
  });

  // 4. Test Study button (walks to & sits in swivel chair) and Group Voice Call (join + mute + leave)
  dr.toggleStudy();
  assert(dr.seatIdx >= 0, 'Clicking 讀書 should reserve an open swivel chair');
  for (let i = 0; i < 40; i++) dr.step(0.1);
  assert.strictEqual(dr.sitting, true, 'Avatar should walk to & sit at round table to study');

  const callOn = await dr.toggleCall();
  assert(callOn.ok && dr.voice.active === true, 'Group voice call must activate');
  dr.toggleMute();
  assert.strictEqual(dr.voice.muted, true, 'Mute button must mute mic');
  await dr.toggleCall();
  assert.strictEqual(dr.voice.active, false, 'Second call click must hang up');

  // 4b. Test 群組訊息 (Group Chat) button, sending, rendering & persistence
  assert(dr.chatBtn && dr.chatBtn.textContent === '群組訊息', 'DiscussRoom must have 群組訊息 button');
  const cm = dr.openChatModal();
  assert(cm && cm.id === 'petDiscussChatModal', 'Clicking 群組訊息 must open group chat modal');
  const cInp = findAll(cm, (n) => n.getAttribute && n.getAttribute('data-discuss-chat-input'))[0];
  const cSend = findAll(cm, (n) => n.getAttribute && n.getAttribute('data-discuss-chat-send'))[0];
  cInp.value = '大家今天要唸哪一科？';
  cSend.onclick();
  await new Promise((r) => setImmediate(r));
  const sentBub = findAll(cm, (n) => n.getAttribute && n.getAttribute('data-chat-msg') === '大家今天要唸哪一科？');
  assert.strictEqual(sentBub.length, 1, 'Sent group chat message must appear in modal');
  assert.strictEqual(dr.chatMessages.length, 1);
  dr.closeChatModal();

  // 4c. Test P2P 視訊 (Camera) & 分享螢幕 (Screen Share) + media preview tiles & tap-to-enlarge
  assert(dr.camBtn && dr.camBtn.textContent === '視訊', 'DiscussRoom must have 視訊 button');
  assert(dr.screenBtn && dr.screenBtn.textContent === '分享螢幕', 'DiscussRoom must have 分享螢幕 button');
  const camRes = await dr.toggleCamera();
  assert(camRes.ok && dr.voice.camOn === true, 'Camera should turn ON');
  const scrRes = await dr.toggleScreen();
  assert(scrRes.ok && dr.voice.screenOn === true, 'Screen share should turn ON');
  const tiles = findAll(dr.mediaBar, (n) => n.getAttribute && n.getAttribute('data-media-tile'));
  assert.strictEqual(tiles.length, 2, 'Media bar should display both camera & screen-share preview tiles');
  tiles[1].onclick();
  assert(dr.mediaFocus && dr.mediaFocus.id === 'petDiscussMediaFocus', 'Clicking video tile must open enlarged focus view');
  dr.closeMediaFocus();
  await dr.toggleCamera();
  await dr.toggleScreen();
  assert.strictEqual(dr.voice.camOn, false);
  assert.strictEqual(dr.voice.screenOn, false);
  dr.close();

  // 5. Verify password enforcement, host-only permanent toggle, host-only delete & host-only kick!
  // Switch to guest user
  state.owner = guestOwner;
  const badPw = await D.enterRoom(rDef.room.id, 'wrong');
  assert.strictEqual(badPw.ok, false, 'Wrong password must be rejected for guest');
  assert.strictEqual(badPw.needPassword, true);

  const goodPw = await D.enterRoom(rDef.room.id, 'vet88');
  assert.strictEqual(goodPw.ok, true, 'Correct password must let guest enter');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(D.current().world.chairs.length, 5, 'Default room must render 5 rolling swivel chairs');

  // Guest CANNOT delete, CANNOT set permanent, CANNOT kick host!
  const guestDel = await D.deleteRoom(rDef.room.id);
  assert.strictEqual(guestDel.ok, false, 'Non-host must NOT be able to delete room');
  const guestPerm = await D.setPermanent(rDef.room.id, true);
  assert.strictEqual(guestPerm.ok, false, 'Non-host must NOT be able to save room as permanent');
  const guestKick = await D.kickMember(rDef.room.id, 'HOST1111');
  assert.strictEqual(guestKick.ok, false, 'Non-host must NOT be able to kick members');
  D.current().close();

  // Switch back to Host: Host CAN save permanent, CAN kick guest, CAN delete room!
  state.owner = hostOwner;
  const hostPerm = await D.setPermanent(rDef.room.id, true);
  assert(hostPerm.ok && hostPerm.room.permanent === true, 'Host must be able to save room as permanent');

  const hostKick = await D.kickMember(rDef.room.id, 'GUES2222');
  assert(hostKick.ok, 'Host must be able to kick guest');

  // Kicked guest cannot re-enter!
  state.owner = guestOwner;
  const reJoin = await D.enterRoom(rDef.room.id, 'vet88');
  assert.strictEqual(reJoin.ok, false, 'Kicked guest must be blocked from re-entering');

  // Host deletes room
  state.owner = hostOwner;
  const hostDel = await D.deleteRoom(rDef.room.id);
  assert(hostDel.ok, 'Host creator must be able to delete room');
  const afterDel = await D.fetchRoom(rDef.room.id);
  assert.strictEqual(afterDel, null, 'Deleted room must no longer exist');

  // 6. Verify Lobby pauses when entering DiscussRoom from Lobby and resumes on close
  // Also verify: when host leaves a NON-permanent room, it is deleted & removed from lobby list; permanent room stays!
  win.PetLobby.start(['dog1']);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lob2 = win.PetLobby.current();
  const rLob = await D.createRoom({ name: '臨時討論室', seatCount: 5, permanent: false });
  await D.enterRoom(rLob.room.id, '', { fromLobby: true });
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(lob2.paused, true, 'Lobby must pause while user is inside 3D DiscussRoom');
  D.current().close();
  assert.strictEqual(lob2.paused, false, 'Lobby must resume when leaving 3D DiscussRoom');
  assert.strictEqual(await D.fetchRoom(rLob.room.id), null, 'Non-permanent room MUST be deleted when host leaves');
  let listedAfterLeave = [];
  const uCheck = D.listRooms((arr) => { listedAfterLeave = arr; });
  uCheck();
  assert(!listedAfterLeave.some((r) => r.id === rLob.room.id), 'Deleted temporary room must NOT appear in 總圖討論室大廳 list');
  assert(listedAfterLeave.some((r) => r.id === r7.room.id), 'Permanent room must STILL appear after host leaves');
  lob2.close();

  // 7. Verify Firestore FieldValue.delete() actually deletes kicked member & permission-denied UI delete refreshes immediately
  const fsStore = {};
  const fsListeners = {};
  function notifyFs(col) {
    const docs = Object.keys(fsStore[col] || {}).map((id) => ({ id, exists: true, data: () => JSON.parse(JSON.stringify(fsStore[col][id])) }));
    (fsListeners[col] || []).forEach((fn) => fn({ forEach: (cb) => docs.forEach(cb) }));
  }
  win.firebase = { firestore: { FieldValue: { delete: () => ({ __DEL__: true }) } } };
  win.db = {
    collection: (col) => ({
      doc: (id) => ({
        get: () => Promise.resolve({ id, exists: !!(fsStore[col] && fsStore[col][id]), data: () => fsStore[col] && fsStore[col][id] && JSON.parse(JSON.stringify(fsStore[col][id])) }),
        set: (v) => { fsStore[col] = fsStore[col] || {}; fsStore[col][id] = JSON.parse(JSON.stringify(v)); notifyFs(col); return Promise.resolve(); },
        update: (patch) => {
          fsStore[col] = fsStore[col] || {};
          const cur = fsStore[col][id] = fsStore[col][id] || {};
          Object.keys(patch).forEach((k) => {
            const parts = k.split('.');
            let obj = cur;
            for (let i = 0; i < parts.length - 1; i++) { obj[parts[i]] = obj[parts[i]] || {}; obj = obj[parts[i]]; }
            if (patch[k] && patch[k].__DEL__) delete obj[parts[parts.length - 1]];
            else obj[parts[parts.length - 1]] = JSON.parse(JSON.stringify(patch[k]));
          });
          notifyFs(col);
          return Promise.resolve();
        },
        delete: () => { if (fsStore[col]) delete fsStore[col][id]; notifyFs(col); return Promise.resolve(); },
        onSnapshot: () => () => {}
      }),
      onSnapshot: (cb) => { (fsListeners[col] = fsListeners[col] || []).push(cb); notifyFs(col); return () => {}; }
    })
  };
  const rFs = await D.createRoom({ name: '雲端踢人測試', seatCount: 5 });
  await win.db.collection('petDiscuss').doc(rFs.room.id).update({ 'members.GUES2222': { code: 'GUES2222', name: '阿花', ts: Date.now() } });
  await D.kickMember(rFs.room.id, 'GUES2222');
  const fsSnap = await win.db.collection('petDiscuss').doc(rFs.room.id).get();
  assert.strictEqual(Object.prototype.hasOwnProperty.call(fsSnap.data().members || {}, 'GUES2222'), false, 'Kicked member must be truly deleted from Firestore members map');

  // Permission-denied fallback must still refresh UI immediately on delete
  win.db = {
    collection: () => ({
      doc: () => ({
        get: () => Promise.reject({ code: 'permission-denied' }),
        set: () => Promise.reject({ code: 'permission-denied' }),
        update: () => Promise.reject({ code: 'permission-denied' }),
        delete: () => Promise.reject({ code: 'permission-denied' }),
        onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; }
      }),
      onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; }
    })
  };
  const rDen = await D.createRoom({ name: '降級刪除測試', seatCount: 5 });
  const mDen = D.openMenu();
  const dBtn = findAll(mDen, (n) => n.getAttribute && n.getAttribute('data-menu-delete') === rDen.room.id)[0];
  assert(dBtn, 'Delete button must exist for creator in menu');
  dBtn.onclick();
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const stillThere = findAll(mDen, (n) => n.getAttribute && n.getAttribute('data-room-id') === rDen.room.id);
  assert.strictEqual(stillThere.length, 0, 'Deleted room must disappear from UI immediately even under permission-denied');
  D.closeMenu();

  // 8. Regression test: newly created room where initial Firestore doc onSnapshot returns exists:false MUST NOT kick host!
  let docCb = null;
  win.db = {
    collection: () => ({
      doc: (id) => ({
        get: () => Promise.resolve({ id, exists: false }),
        set: () => Promise.reject({ code: 'permission-denied' }),
        update: () => Promise.reject({ code: 'permission-denied' }),
        delete: () => Promise.resolve(),
        onSnapshot: (cb) => { docCb = cb; cb({ id, exists: false }); return () => {}; },
        collection: () => ({ onSnapshot: () => () => {}, where: () => ({ onSnapshot: () => () => {} }), add: () => Promise.resolve() })
      }),
      onSnapshot: (cb) => { cb({ forEach() {} }); return () => {}; }
    })
  };
  state.owner = hostOwner;
  toasts.length = 0;
  const rRace = await D.createRoom({ name: '不會秒跳房', seatCount: 5, permanent: false });
  assert(rRace.ok);
  const entRace = await D.enterRoom(rRace.room.id, '');
  assert(entRace.ok);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert(D.current() && D.current().state === 'play', 'Host must stay inside newly created room even when initial Firestore snapshot has exists:false');
  assert(!toasts.includes('房主已刪除討論室'), 'Must NOT falsely toast 房主已刪除討論室 on room creation');
  D.current().close();

  // And when a GUEST has seen exists:true and then host deletes (exists:false), guest MUST exit with toast!
  const guestDocData = { id: 'LIVE99', name: '雲端房', hostCode: 'HOST1111', hostName: '小明', seatCount: 5, permanent: false, createdTs: Date.now(), updatedTs: Date.now(), members: { HOST1111: { code: 'HOST1111', name: '小明', ts: Date.now() } }, kicked: {} };
  let guestSnapCb = null;
  win.db = {
    collection: () => ({
      doc: (id) => ({
        get: () => Promise.resolve({ id, exists: true, data: () => guestDocData }),
        set: () => Promise.resolve(),
        update: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        onSnapshot: (cb) => { guestSnapCb = cb; cb({ id, exists: true, data: () => guestDocData }); return () => {}; },
        collection: () => ({ onSnapshot: () => () => {}, where: () => ({ onSnapshot: () => () => {} }), add: () => Promise.resolve() })
      }),
      onSnapshot: () => () => {}
    })
  };
  state.owner = guestOwner;
  toasts.length = 0;
  await D.enterRoom('LIVE99', '');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert(D.current() && D.current().state === 'play', 'Guest should be inside LIVE99');
  guestSnapCb({ id: 'LIVE99', exists: false });
  assert.strictEqual(D.current(), null, 'Guest must exit when host deletes an active cloud room');
  assert(toasts.includes('房主已刪除討論室'), 'Guest should see 房主已刪除討論室 toast when host deletes room');

  // 9. Production Firestore scenario: petDiscuss returns permission-denied while petLobby & petMsg are open!
  // Host creates a room -> stored in petLobby/DISCUSS_<id> (NO top-level `ts` field so petLobby presence ignores it).
  // Guest on another device (empty localStorage) enters exact room ID -> joins & syncs members + group chat via petMsg!
  const cloudDocs = { petLobby: {}, petMsg: [] };
  const lobbyWatchers = [];
  const docWatchers = {};
  const msgWatchers = [];
  function fireLobbyWatchers() {
    const docs = Object.keys(cloudDocs.petLobby)
      .filter((id) => cloudDocs.petLobby[id] && cloudDocs.petLobby[id].kind === 'discuss_room')
      .map((id) => ({ id, exists: true, data: () => JSON.parse(JSON.stringify(cloudDocs.petLobby[id])) }));
    lobbyWatchers.forEach((cb) => cb({ forEach: (fn) => docs.forEach(fn) }));
  }
  function fireDocWatchers(id) {
    const exists = !!cloudDocs.petLobby[id];
    const snap = { id, exists, data: () => (exists ? JSON.parse(JSON.stringify(cloudDocs.petLobby[id])) : undefined) };
    (docWatchers[id] || []).forEach((cb) => cb(snap));
  }
  function fireMsgWatchers(pair) {
    const docs = cloudDocs.petMsg
      .filter((m) => m.pair === pair)
      .map((m, idx) => ({ id: 'msg_' + idx, data: () => JSON.parse(JSON.stringify(m)) }));
    msgWatchers.filter((w) => w.pair === pair).forEach((w) => w.cb({ forEach: (fn) => docs.forEach(fn) }));
  }
  const permDenied = () => Promise.reject({ code: 'permission-denied', message: 'Missing or insufficient permissions.' });
  win.db = {
    collection: (col) => {
      if (col === 'petDiscuss') {
        return {
          doc: () => ({
            get: permDenied, set: permDenied, update: permDenied, delete: permDenied,
            onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; },
            collection: () => ({
              add: permDenied,
              onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; },
              where: () => ({ onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; } })
            })
          }),
          onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; }
        };
      }
      if (col === 'petLobby') {
        return {
          where: (field, op, val) => ({
            onSnapshot: (cb) => {
              if (field === 'kind' && op === '==' && val === 'discuss_room') {
                lobbyWatchers.push(cb);
                fireLobbyWatchers();
              }
              return () => {};
            }
          }),
          doc: (id) => ({
            get: () => Promise.resolve({ id, exists: !!cloudDocs.petLobby[id], data: () => cloudDocs.petLobby[id] && JSON.parse(JSON.stringify(cloudDocs.petLobby[id])) }),
            set: (v, opts) => {
              if (opts && opts.merge && cloudDocs.petLobby[id]) cloudDocs.petLobby[id] = Object.assign({}, cloudDocs.petLobby[id], JSON.parse(JSON.stringify(v)));
              else cloudDocs.petLobby[id] = JSON.parse(JSON.stringify(v));
              fireLobbyWatchers(); fireDocWatchers(id);
              return Promise.resolve();
            },
            update: (patch) => {
              if (!cloudDocs.petLobby[id]) return Promise.reject({ code: 'not-found' });
              const cur = cloudDocs.petLobby[id];
              Object.keys(patch).forEach((k) => {
                const parts = k.split('.');
                let obj = cur;
                for (let i = 0; i < parts.length - 1; i++) { obj[parts[i]] = obj[parts[i]] || {}; obj = obj[parts[i]]; }
                if (patch[k] && patch[k].__DEL__) delete obj[parts[parts.length - 1]];
                else obj[parts[parts.length - 1]] = JSON.parse(JSON.stringify(patch[k]));
              });
              fireLobbyWatchers(); fireDocWatchers(id);
              return Promise.resolve();
            },
            delete: () => { delete cloudDocs.petLobby[id]; fireLobbyWatchers(); fireDocWatchers(id); return Promise.resolve(); },
            onSnapshot: (cb) => {
              (docWatchers[id] = docWatchers[id] || []).push(cb);
              fireDocWatchers(id);
              return () => { docWatchers[id] = (docWatchers[id] || []).filter((f) => f !== cb); };
            }
          })
        };
      }
      if (col === 'petMsg') {
        return {
          add: (v) => { cloudDocs.petMsg.push(JSON.parse(JSON.stringify(v))); fireMsgWatchers(v.pair); return Promise.resolve(); },
          where: (field, op, val) => ({
            onSnapshot: (cb) => {
              const entry = { pair: val, cb };
              msgWatchers.push(entry);
              fireMsgWatchers(val);
              return () => { const i = msgWatchers.indexOf(entry); if (i >= 0) msgWatchers.splice(i, 1); };
            }
          })
        };
      }
      return { doc: () => ({ get: permDenied, set: permDenied, update: permDenied, delete: permDenied, onSnapshot: () => () => {} }), onSnapshot: () => () => {} };
    }
  };
  state.owner = hostOwner;
  const rCross = await D.createRoom({ name: '跨裝置討論室', seatCount: 5, password: '666', permanent: false });
  assert(rCross.ok && rCross.room, 'Host must create room via petLobby fallback when petDiscuss is denied');
  assert(!rCross.msg.includes('在本機'), 'Room creation should succeed in cloud via petLobby fallback');
  const fbDoc = cloudDocs.petLobby['DISCUSS_' + rCross.room.id];
  assert(fbDoc && fbDoc.kind === 'discuss_room', 'Room doc must be written to petLobby/DISCUSS_<id> with kind=discuss_room');
  assert.strictEqual(Object.prototype.hasOwnProperty.call(fbDoc, 'ts'), false, 'Room doc in petLobby must NOT have top-level ts so lobby presence ignores it');

  // Simulate Guest on a DIFFERENT device (wipe localStorage completely!) joining by exact room ID (lowercase + spaces + full-width!)
  Object.keys(lsStore).forEach((k) => { delete lsStore[k]; });
  state.owner = guestOwner;
  const parsedLoose = D.parseInvite(' ' + rCross.room.id.toLowerCase() + ' ');
  assert.strictEqual(parsedLoose.id, rCross.room.id, 'parseInvite must handle lowercase/spaced room ID');
  let listedCross = [];
  const uCross = D.listRooms((arr) => { listedCross = arr; });
  await new Promise((r) => setImmediate(r));
  uCross();
  assert(listedCross.some((r) => r.id === rCross.room.id), 'Guest on another device must see host room in listRooms via petLobby fallback');

  const gJoin = await D.enterRoom(parsedLoose.id, '666');
  assert.strictEqual(gJoin.ok, true, 'Guest on another device MUST be able to join host room using exact room ID');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  assert(D.current() && D.current().state === 'play', 'Guest must be inside 3D discussion room');
  assert(fbDoc.members && fbDoc.members.GUES2222, 'Guest presence must sync into petLobby/DISCUSS_<id> members map');
  await D.current().sendChatMessage('我成功進來了！');
  await new Promise((r) => setImmediate(r));
  assert(cloudDocs.petMsg.some((m) => m.pair === 'DISCUSS_MSG_' + rCross.room.id && m.text === '我成功進來了！'), 'Group chat must sync via petMsg fallback');
  D.current().close();

  // 10. Regression tests:
  // (a) Side panels (.left.panel/.right.panel) blocked inside DiscussRoom & touch events stopped so swipe cannot pull drawers out
  // (b) Turning off camera / receiving media_stop or camOn:false immediately removes black video tile & closes mediaFocus
  // (c) Screen share stays alive across swipe on mediaFocus & background heartbeat lag (>55s) without dropping connected WebRTC peer
  state.owner = hostOwner;
  const rFix = await D.createRoom({ name: '手勢與視訊測試', seatCount: 5, permanent: true });
  document.body.classList.add('show-left-panel');
  document.body.classList.add('show-right-panel');
  await D.enterRoom(rFix.room.id, '');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const drFix = D.current();
  assert(drFix && drFix.cssEl && drFix.cssEl.textContent.includes('.left.panel,.right.panel{display:none !important}'), 'DiscussRoom must block side panels via blockUi');
  assert.strictEqual(document.body.classList.contains('show-left-panel'), false, 'show-left-panel must be cleared on DiscussRoom open');
  assert.strictEqual(document.body.classList.contains('show-right-panel'), false, 'show-right-panel must be cleared on DiscussRoom open');
  assert.strictEqual(typeof drFix.stopTouch, 'function', 'DiscussRoom must bind capture-phase touch stopper');

  // Simulate remote peer video tile + enlarged mediaFocus, then peer turns off camera (media_stop + camOn:false)
  const fakeRemoteTrack = { id: 'tk_cam_1', kind: 'video', readyState: 'live', muted: false };
  const fakeRemoteStream = { id: 'st_cam_1', getVideoTracks: () => [fakeRemoteTrack] };
  drFix.players.GUES2222 = { code: 'GUES2222', name: '阿花', c: { root: makeNode3D('Av'), A: {}, pets: [] }, data: { code: 'GUES2222', name: '阿花', camOn: true, screenOn: false, micOn: true, ts: Date.now() } };
  drFix.voice.remoteVideos['GUES2222_st_cam_1'] = { code: 'GUES2222', stream: fakeRemoteStream, streamId: 'st_cam_1', track: fakeRemoteTrack };
  drFix.syncCallUi();
  const rTilesBefore = findAll(drFix.mediaBar, (n) => n.getAttribute && n.getAttribute('data-media-tile') === 'GUES2222_st_cam_1');
  assert.strictEqual(rTilesBefore.length, 1, 'Remote video tile should render when peer cam is ON');
  rTilesBefore[0].onclick();
  assert(drFix.mediaFocus && drFix.mediaFocus.id === 'petDiscussMediaFocus', 'Clicking remote tile opens enlarged view');

  // Swiping (>8px drag) on mediaFocus backdrop must NOT dismiss screen share / enlarged view!
  const pDownFns = drFix.mediaFocus.listeners.pointerdown || [];
  const clickFns = drFix.mediaFocus.listeners.click || [];
  pDownFns.forEach((fn) => fn({ target: drFix.mediaFocus, clientX: 100, clientY: 100, stopPropagation() {} }));
  clickFns.forEach((fn) => fn({ target: drFix.mediaFocus, clientX: 220, clientY: 110, stopPropagation() {} }));
  assert(drFix.mediaFocus, 'Swiping/dragging on enlarged media view must NOT dismiss it');

  // Remote peer turns off camera -> media_stop signal immediately removes tile AND closes enlarged black view!
  drFix.voice.handleSignal('GUES2222', 'media_stop', { kind: 'cam', streamId: 'st_cam_1' });
  const rTilesAfterStop = findAll(drFix.mediaBar, (n) => n.getAttribute && n.getAttribute('data-media-tile') === 'GUES2222_st_cam_1');
  assert.strictEqual(rTilesAfterStop.length, 0, 'media_stop must remove remote video tile immediately (no stuck black box)');
  assert.strictEqual(drFix.mediaFocus, null, 'Closing remote video must auto-close enlarged mediaFocus view');

  // Even without media_stop signal, Firestore syncMembers with camOn:false & screenOn:false MUST prune remote video tile!
  drFix.voice.remoteVideos['GUES2222_st_cam_2'] = { code: 'GUES2222', stream: { id: 'st_cam_2', getVideoTracks: () => [{ kind: 'video', readyState: 'live' }] }, streamId: 'st_cam_2', track: null };
  drFix.syncCallUi();
  assert.strictEqual(Object.keys(drFix.voice.remoteVideos).length, 1);
  drFix.syncMembers([{ code: 'GUES2222', name: '阿花', camOn: false, screenOn: false, micOn: true, ts: Date.now() }]);
  assert.strictEqual(Object.keys(drFix.voice.remoteVideos).length, 0, 'syncMembers with camOn:false/screenOn:false must prune stale remote video tiles');

  // Screen-sharing peer with active WebRTC connection must NOT be dropped during background heartbeat lag (>55s)
  drFix.voice.active = true;
  let droppedPeer = false;
  drFix.voice.peers.GUES2222 = { connectionState: 'connected', iceConnectionState: 'connected', close() { droppedPeer = true; } };
  drFix.room.members.GUES2222 = { code: 'GUES2222', name: '阿花', screenOn: true, ts: Date.now() - 90000 };
  drFix.voice.syncPeers([], drFix.room.members);
  assert.strictEqual(droppedPeer, false, 'Connected WebRTC peer sharing screen in background must NOT be dropped on heartbeat lag');
  // Wall & ceiling automatic cutaway: rotating camera around all 4 sides + above ceiling hides blocking walls/props!
  const wCut = drFix.world.walls;
  assert(wCut && wCut.front && wCut.back && wCut.left && wCut.right && wCut.ceil, 'DiscussRoom world must group all 4 walls + ceiling for cutaway');
  drFix.camPos.set(0, 4.2, 5.4); drFix.updateWallCutaway();
  assert.strictEqual(wCut.front.visible, false, 'Front wall (with door) must hide when camera is in front');
  assert.strictEqual(wCut.ceil.visible, false, 'Ceiling (with lights) must hide when camera is above');
  assert.strictEqual(wCut.back.visible, true, 'Back wall (with whiteboard) stays visible when viewing from front');
  drFix.camPos.set(5.4, 2.5, 0); drFix.updateWallCutaway();
  assert.strictEqual(wCut.right.visible, false, 'Right wall (with bookcase) must hide when camera orbits to the right');
  assert.strictEqual(wCut.left.visible, true, 'Opposite left wall stays visible');
  drFix.camPos.set(-5.4, 2.5, 0); drFix.updateWallCutaway();
  assert.strictEqual(wCut.left.visible, false, 'Left wall (with glass frame) must hide when camera orbits to the left');
  drFix.camPos.set(0, 2.5, -5.4); drFix.updateWallCutaway();
  assert.strictEqual(wCut.back.visible, false, 'Back wall (with whiteboard) must hide when camera orbits behind');
  drFix.camPos.set(0, 2.2, 1.5); drFix.updateWallCutaway();
  assert(wCut.front.visible && wCut.back.visible && wCut.left.visible && wCut.right.visible && wCut.ceil.visible, 'All walls & ceiling remain visible when camera is zoomed inside the room');

  drFix.close();
  assert.strictEqual(drFix.cssEl, null, 'unblockUi must clean up side-panel blocker style on close');

  // 11. Test 坐下 (sit), 滑手機 (phone), switching modes, and ALL pets (no 2-pet cap & including fish!) for BOTH self and remote peers!
  state.pets = [
    { id: 'p1', breedId: 'shiba', sp: 'dog', name: '柴柴', bcs: 5, muscle: 0, wear: '' },
    { id: 'p2', breedId: 'ragdoll', sp: 'cat', name: '布偶', bcs: 5, muscle: 0, wear: '' },
    { id: 'p3', breedId: 'budgie', sp: 'bird', name: '虎皮', bcs: 5, muscle: 0, wear: '' },
    { id: 'p4', breedId: 'redEar', sp: 'turtle', name: '小龜', bcs: 5, muscle: 0, wear: '' },
    { id: 'p5', breedId: 'betta', sp: 'fish', name: '鬥魚', bcs: 5, muscle: 0, wear: '' },
  ];
  const rAll = await win.PetDiscuss.createRoom({ name: '全員寵物室', seatCount: 6 });
  assert(rAll.ok && rAll.room, 'Must create room with all 5 pets');
  assert.strictEqual(rAll.room.members.HOST1111.pets.length, 5, 'createRoom must serialize all 5 pets including fish');
  await win.PetDiscuss.enterRoom(rAll.room.id);
  const drAll = win.PetDiscuss.current();
  assert(drAll, 'Must enter discussion room');
  assert.strictEqual(drAll.me.pets.length, 5, 'All 5 local pets (including fish) must spawn in discussion room');
  assert(drAll.me.pets.some((mp) => mp.isFish && mp.baseY > 0), 'Fish pet must spawn elevated inside bubble');

  // Verify 坐下 & 滑手機 buttons exist and work smoothly (including switching without standing up)
  assert(drAll.sitBtn && drAll.sitBtn.textContent === '坐下', 'Must render 坐下 button');
  assert(drAll.phoneBtn && drAll.phoneBtn.textContent === '滑手機', 'Must render 滑手機 button');
  drAll.toggleSit();
  for (let i = 0; i < 60; i++) drAll.step(0.1);
  assert.strictEqual(drAll.sitting, true, 'toggleSit must walk to chair and sit down');
  assert.strictEqual(drAll.seatMode, 'sit');
  assert.strictEqual(drAll.sitBtn.textContent, '起來');
  assert.strictEqual(drAll.room.members.HOST1111.act, 'sit', 'Sitting state must sync act=sit');
  assert.strictEqual(drAll.statusEl.textContent, '坐下休息中');

  // Switch directly from 坐下 -> 滑手機 without standing up!
  drAll.togglePhone();
  drAll.step(0.05);
  assert.strictEqual(drAll.sitting, true, 'Switching to 滑手機 must keep player seated');
  assert.strictEqual(drAll.seatMode, 'phone');
  assert.strictEqual(drAll.phoneBtn.textContent, '起來');
  assert.strictEqual(drAll.sitBtn.textContent, '坐下');
  assert.strictEqual(drAll.room.members.HOST1111.act, 'phone', 'Phone state must sync act=phone');
  assert(drAll.statusEl.textContent.includes('滑手機中'), 'Status bar must show 滑手機中');

  // Clicking 滑手機 again stands up cleanly
  drAll.togglePhone();
  assert.strictEqual(drAll.sitting, false, 'Clicking active 滑手機 button again must stand up');
  assert.strictEqual(drAll.seatMode, '');
  assert.strictEqual(drAll.phoneBtn.textContent, '滑手機');

  // Remote peer initially joins with 0 pets, then updates with 4 pets (including fish) and act='phone' -> ALL 4 remote pets spawn!
  drAll.syncMembers([{ code: 'PEER9999', name: '同學乙', look: {}, pets: [], seatIdx: 1, act: 'sit', ts: Date.now() }]);
  assert(drAll.players.PEER9999 && drAll.players.PEER9999.c.pets.length === 0);
  const remotePets4 = [
    { id: 'rp1', breedId: 'corgi', sp: 'dog', name: '柯基', bcs: 5, muscle: 0, wear: '' },
    { id: 'rp2', breedId: 'shiba', sp: 'dog', name: '赤柴', bcs: 5, muscle: 0, wear: '' },
    { id: 'rp3', breedId: 'hamster', sp: 'rodent', name: '倉鼠', bcs: 5, muscle: 0, wear: '' },
    { id: 'rp4', breedId: 'goldfish', sp: 'fish', name: '金魚', bcs: 5, muscle: 0, wear: '' },
  ];
  drAll.syncMembers([{ code: 'PEER9999', name: '同學乙', look: {}, pets: remotePets4, seatIdx: 1, act: 'phone', ts: Date.now() }]);
  assert.strictEqual(drAll.players.PEER9999.c.pets.length, 4, 'All 4 remote peer pets (including fish) must dynamically spawn in discussion room');
  drAll.step(0.05);
  drAll.close();

  assert(boardTexts.includes('總圖討論室'), 'Whiteboard must display 總圖討論室');
  assert(!boardTexts.some((t) => /ntu/i.test(t)), 'Whiteboard must NOT contain NTU text');
  console.log('PASS: Main Library discussion room buttons, lobby menu, 3D round table & rolling swivel chairs (default 5 / custom), study/sit/phone modes, all-pets entry (incl. fish & remote sync), group voice call, password copy/parse, permanent save, host-only delete, host kick & cross-device petLobby/petMsg fallback tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-discuss-rooms.cjs', e);
  process.exit(1);
});
