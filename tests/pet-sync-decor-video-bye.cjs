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
    set innerHTML(v) { _text = ''; this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    click() {
      if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {}, preventDefault() {} });
      (this.listeners.click || []).forEach((fn) => fn({ target: this, stopPropagation() {}, preventDefault() {} }));
    },
    play() { return Promise.resolve(); },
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
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, mat, visible: true, children: [], position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1 }, userData: {}, parent: null,
    rotateX(a) { this.rotation.x += a; return this; },
    rotateY(a) { this.rotation.y += a; return this; },
    rotateZ(a) { this.rotation.z += a; return this; },
    add(c) { if (c) { c.parent = this; this.children.push(c); } return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}
function makeColor(c) {
  return { c, set(v) { this.c = v; }, setRGB(r, g, b) { this.rgb = [r, g, b]; }, setHex(h) { this.c = h; } };
}
function makeThree() {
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
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} set() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; }, translate() { return this; } }; };
  const Mat = function (o) { return Object.assign({ color: makeColor(0xffffff) }, o || {}); };
  return {
    Group, Scene, Mesh, Vector2, Vector3, Color, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    Fog: function (c, n, f) { return { c, n, f }; },
    Object3D: function () { return Object.assign(makeNode3D('Object3D'), { matrix: {}, updateMatrix() {} }); },
    InstancedMesh: function (g, m) { return Object.assign(makeNode3D('InstancedMesh', g, m), { setMatrixAt() {}, setColorAt() {}, instanceMatrix: {}, instanceColor: {} }); },
    Sprite: function (m) { return makeNode3D('Sprite', null, m); },
    SpriteMaterial: Mat,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    TorusGeometry: Geo('Torus'), RingGeometry: Geo('Ring'), DodecahedronGeometry: Geo('Dodecahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2, CanvasTexture: function () { return { needsUpdate: false }; }
  };
}
function makeStorage() {
  const s = {};
  return {
    _data: s,
    getItem: (k) => (Object.prototype.hasOwnProperty.call(s, k) ? s[k] : null),
    setItem: (k, v) => { s[k] = String(v); },
    removeItem: (k) => { delete s[k]; }
  };
}
function flush() {
  return new Promise((r) => setImmediate(r)).then(() => new Promise((r) => setImmediate(r)));
}

/* ================================================================
 * PART 1: Room Decor & Light Cloud Sync (Device A -> Firestore -> Device B)
 * ================================================================ */
async function testRoomDecorSync() {
  const cloud = { petSave: {}, petUsers: {} };
  const makeDb = () => ({
    collection: (col) => ({
      doc: (id) => ({
        get: () => Promise.resolve({
          id,
          exists: !!(cloud[col] && cloud[col][id]),
          data: () => cloud[col] && cloud[col][id] && JSON.parse(JSON.stringify(cloud[col][id]))
        }),
        set: (v, opts) => {
          cloud[col] = cloud[col] || {};
          if (opts && opts.merge && cloud[col][id]) {
            cloud[col][id] = Object.assign({}, cloud[col][id], JSON.parse(JSON.stringify(v)));
          } else {
            cloud[col][id] = JSON.parse(JSON.stringify(v));
          }
          return Promise.resolve();
        }
      })
    })
  });

  function makeDevice(devLabel, initialState) {
    const T = makeThree();
    const ls = makeStorage();
    ls.setItem('vetpet_dev', devLabel);
    const toasts = [];
    const state = JSON.parse(JSON.stringify(initialState));
    const document = {
      readyState: 'complete', hidden: false,
      head: makeEl('head'), body: makeEl('body'),
      createElement: (tag) => makeEl(tag),
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
      querySelector: () => null,
      addEventListener() {}
    };
    const labels = [];
    const win = {
      innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
      document, localStorage: ls, db: makeDb(),
      PetCore: {
        CFG: {}, MEALS: [], TOYS: {}, TRICKS: {},
        spOf: (p) => p.sp || 'dog',
        findPet: (S, id) => (S.pets || []).find((p) => p.id === id) || null,
        food: () => ({}), snackList: () => [], feedStyle: () => 'bowl',
        trickOk: () => false, nailDue: () => false,
        migrate: (ns) => ns
      },
      PetUI: {
        state: () => state,
        current: () => (state.pets && state.pets[0]) || null,
        toast: (m) => toasts.push(m),
        save() { win.PetStore.save(state); },
        refresh() { win.PetStore.save(state); },
        open() {}, close() {}
      },
      PetStore: { save() {} },
      PetAvatar: {
        build: () => makeNode3D('Avatar'),
        newAnim: () => ({ t: 0 }),
        animate() {},
        label: (txt) => { const n = makeNode3D('Label'); n.text = txt; labels.push(txt); return n; }
      },
      Pet3D: {
        loadThree: () => Promise.resolve(),
        stage: () => ({ setActive() {} }),
        _i: () => ({
          T,
          toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}),
          mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; },
          heartGeo: () => ({}),
          buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }),
          feedProp: () => makeNode3D('Feed')
        })
      },
      PetLobby: {
        shared: {
          clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
          angDiff: (a, b) => a - b,
          mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.style.cssText = c; b.addEventListener('click', fn); return b; },
          petPose() {}
        }
      },
      addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
    };
    win.window = win; win.globalThis = win;
    const ctx = Object.assign(win, { document, localStorage: ls, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-sync.js'), 'utf8'), ctx);
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-social.js'), 'utf8'), ctx);
    return { win, state, ls, toasts, labels };
  }

  const baseStateA = {
    v: 1, coins: 200,
    owner: { name: '小明', friendCode: 'AAAA1111', recoveryCode: 'ABCD1234EFGH', look: { g: 'f' } },
    pets: [{ id: 'p1', breedId: 'shiba', sp: 'dog', name: '柴柴' }],
    friends: []
  };
  const devA = makeDevice('dev_A', baseStateA);
  devA.win.PetRoom.start('p1');
  await flush();
  const roomA = devA.win.PetRoom.current();
  assert(roomA.world.xmasTree, 'Room world must build 3D xmasTree group');
  assert.strictEqual(roomA.world.xmasTree.visible, false, 'Christmas tree must be hidden by default until user adds it');
  // Test clicking ＋ 新增聖誕樹 in Room Editor modal
  roomA.openRoomEditor();
  const xmasBtn = findAll(roomA.editModal, (n) => n.getAttribute && n.getAttribute('data-edit-xmas-tree') === '1')[0];
  assert(xmasBtn && xmasBtn.textContent.includes('新增聖誕樹'), 'Room Editor must offer ＋ 新增聖誕樹 button');
  xmasBtn.click();
  assert.strictEqual(roomA.decor.xmasTree, true, 'Clicking 新增聖誕樹 must enable decor.xmasTree');
  assert.strictEqual(roomA.world.xmasTree.visible, true, '3D Christmas tree must become visible immediately');
  assert(xmasBtn.textContent.includes('移除聖誕樹'), 'Button must switch to 移除聖誕樹 after adding');
  assert(roomA.world.xmasTree.userData.bulbs.length >= 16 && roomA.world.xmasTree.userData.star, 'Christmas tree must have twinkling bulbs and golden star');
  // Dynamic collision only active when tree is visible
  const probe = makeVec(-3.85, 0, -0.35);
  roomA.collide(probe, 0.35);
  assert(Math.hypot(probe.x - (-3.85), probe.z - (-0.35)) > 0.2, 'Visible Christmas tree must push avatar out of trunk collision box');
  roomA.closeRoomEditor();

  roomA.setRoomDecor({ wallColor: '#dceee3', quiltColor: '#b59ce0', rugColor: '#9fc4a8', plantCount: 5 });
  roomA.setRoomLight({ on: true, brightness: 1.25, warmth: 0.7 });
  roomA.addDeskNote('記得複習藥理學', '#ffd6e0');

  assert.strictEqual(devA.state.roomDecor.wallColor, '#dceee3', 'setRoomDecor must mirror into state.roomDecor');
  assert.strictEqual(devA.state.roomDecor.plantCount, 5);
  assert.strictEqual(devA.state.roomDecor.xmasTree, true);
  assert.strictEqual(devA.state.roomLight.warmth, 0.7);
  assert.strictEqual(devA.state.deskNotes.length, 1);

  const enRes = await devA.win.PetSync.enable();
  assert.strictEqual(enRes.ok, true, 'Device A sync enable must succeed');
  const savedDoc = cloud.petSave['ABCD1234EFGH'];
  assert(savedDoc && savedDoc.payload, 'Single petSave doc must be written');
  const parsedPayload = JSON.parse(savedDoc.payload);
  assert.deepStrictEqual(parsedPayload.roomDecor, { quiltColor: '#b59ce0', wallColor: '#dceee3', rugColor: '#9fc4a8', plantCount: 5, xmasTree: true });
  assert.deepStrictEqual(parsedPayload.roomLight, { on: true, brightness: 1.25, warmth: 0.7 });
  const decorBytes = JSON.stringify(parsedPayload.roomDecor).length + JSON.stringify(parsedPayload.roomLight).length;
  assert(decorBytes < 200, 'Synced room decor + light payload overhead must remain tiny (<200 bytes), got ' + decorBytes);

  // Device B links with empty localStorage -> opens room -> sees exact synced decor, light & Christmas tree!
  const devB = makeDevice('dev_B', { v: 1, coins: 0, owner: null, pets: [], friends: [] });
  const lkRes = await devB.win.PetSync.link('ABCD-1234-EFGH');
  assert.strictEqual(lkRes.ok, true, 'Device B link must succeed');
  assert.strictEqual(JSON.parse(devB.ls.getItem('vetpet_room_decor')).wallColor, '#dceee3', 'applyCloud must mirror roomDecor into localStorage');
  assert.strictEqual(JSON.parse(devB.ls.getItem('vetpet_room_decor')).xmasTree, true, 'applyCloud must mirror xmasTree into localStorage');
  devB.win.PetRoom.start('p1');
  await flush();
  const roomB = devB.win.PetRoom.current();
  assert.strictEqual(roomB.decor.wallColor, '#dceee3', 'Device B room must render synced wallColor');
  assert.strictEqual(roomB.decor.quiltColor, '#b59ce0', 'Device B room must render synced quiltColor');
  assert.strictEqual(roomB.decor.rugColor, '#9fc4a8', 'Device B room must render synced rugColor');
  assert.strictEqual(roomB.decor.plantCount, 5, 'Device B room must render synced plantCount');
  assert.strictEqual(roomB.decor.xmasTree, true, 'Device B room must render synced Christmas tree');
  assert.strictEqual(roomB.world.xmasTree.visible, true, 'Device B 3D Christmas tree must be visible');
  assert.strictEqual(roomB.world.decorRefs.plants.filter((p) => p.visible).length, 5, 'Device B 3D plants must match synced count');
  assert.strictEqual(roomB.roomLight.warmth, 0.7, 'Device B room must render synced roomLight');

  // Device A edits decor AGAIN while Device B's room is ALREADY OPEN -> Device B checks sync -> updates LIVE!
  roomA.setRoomDecor({ wallColor: '#f7e2dc', plantCount: 3, xmasTree: true });
  await new Promise((r) => setTimeout(r, 10));
  await devA.win.PetSync.check();
  await devB.win.PetSync.check();
  assert.strictEqual(roomB.decor.wallColor, '#f7e2dc', 'Already-open Room on Device B must live-refresh wallColor after sync');
  assert.strictEqual(roomB.decor.plantCount, 3, 'Already-open Room on Device B must live-refresh plantCount after sync');
  assert.strictEqual(roomB.world.decorRefs.plants.filter((p) => p.visible).length, 3);

  // Publish profile & visit friend room -> visitor sees host's custom room decor + Christmas tree AND can wave Hi or Bye!
  await devA.win.PetSocial.publish();
  const fr = await devB.win.PetSocial.fetchFriendRoom('AAAA1111', '小明');
  assert.strictEqual(fr.ok, true);
  assert.strictEqual(fr.room.roomDecor.wallColor, '#f7e2dc', 'Friend room info must include compact roomDecor');
  assert.strictEqual(fr.room.roomDecor.xmasTree, true, 'Friend room info must include xmasTree');
  roomB.close();
  devB.win.PetRoom.visit(fr.room);
  await flush();
  const visitRoom = devB.win.PetRoom.current();
  assert.strictEqual(visitRoom.decor.wallColor, '#f7e2dc', 'Visiting friend room must apply host custom wallColor');
  assert.strictEqual(visitRoom.decor.plantCount, 3, 'Visiting friend room must apply host custom plantCount');
  assert.strictEqual(visitRoom.world.xmasTree.visible, true, 'Visiting friend room must display host Christmas tree');
  assert(visitRoom.byeBtn && visitRoom.byeBtn.textContent === '說掰掰', 'Visit room HUD must have 說掰掰 button');
  devB.toasts.length = 0;
  visitRoom.byeBtn.click();
  assert(visitRoom.meWaveT > 0 && visitRoom.hostWaveT > 0, 'Clicking 說掰掰 in visit room must wave both avatars');
  assert(devB.toasts.some((t) => t.includes('掰掰')), 'Clicking 說掰掰 must toast farewell message');
  assert(devB.labels.includes('掰掰！'), 'Clicking 說掰掰 must display 掰掰！ speech bubble');
  visitRoom.close();
  roomA.close();
}

/* ================================================================
 * PART 2: Two-Way WebRTC Video Call (A opens cam -> B opens cam -> BOTH see each other!)
 * ================================================================ */
async function testTwoWayVideoCall() {
  // Shared signaling bus & room doc between Peer A (ZZZZ9999) and Peer B (AAAA1111)
  // Notice A > B intentionally to test the harder ordering where A opened cam first!
  const signals = [];
  const sigWatchers = [];
  const roomDoc = {
    id: 'VID123', name: '視訊雙向測試房', hostCode: 'ZZZZ9999', hostName: '甲同學',
    seatCount: 5, permanent: true, createdTs: Date.now(), updatedTs: Date.now(),
    members: {
      ZZZZ9999: { code: 'ZZZZ9999', name: '甲同學', micOn: false, camOn: false, screenOn: false, ts: Date.now() },
      AAAA1111: { code: 'AAAA1111', name: '乙同學', micOn: false, camOn: false, screenOn: false, ts: Date.now() }
    },
    kicked: {}
  };
  const roomWatchers = [];
  function fireRoom() {
    const snap = { id: roomDoc.id, exists: true, data: () => JSON.parse(JSON.stringify(roomDoc)) };
    roomWatchers.forEach((cb) => cb(snap));
  }
  function fireSignals(toCode) {
    sigWatchers.forEach((w) => {
      if (w.to !== toCode) return;
      const matching = signals.filter((s) => !s.deleted && s.to === toCode).map((s) => ({
        id: s.id,
        data: () => JSON.parse(JSON.stringify(s)),
        ref: { delete: () => { s.deleted = true; return Promise.resolve(); } }
      }));
      w.cb({ forEach: (fn) => matching.forEach(fn) });
    });
  }

  // Stateful Unified-Plan Mock RTCPeerConnection that pairs tracks across SDP offer/answer
  let nextTrackNum = 1;
  function makeMockTrack(kind, id) {
    return {
      id: id || ('tk_' + kind + '_' + (nextTrackNum++)),
      kind,
      readyState: 'live',
      muted: true, // Real browsers start newly received remote video tracks as muted:true before 1st RTP frame!
      enabled: true,
      stop() { this.readyState = 'ended'; if (this.onended) this.onended(); }
    };
  }
  function makeMockStream(id, tracks) {
    return {
      id,
      _tracks: tracks.slice(),
      getTracks() { return this._tracks.slice(); },
      getVideoTracks() { return this._tracks.filter((t) => t.kind === 'video'); },
      getAudioTracks() { return this._tracks.filter((t) => t.kind === 'audio'); },
      addEventListener() {}
    };
  }
  class MockRTCPeerConnection {
    constructor() {
      this.signalingState = 'stable';
      this.connectionState = 'connected';
      this.iceConnectionState = 'connected';
      this.remoteDescription = null;
      this.localDescription = null;
      this._transceivers = [];
      this._remoteMap = {};
    }
    addTrack(track, stream) {
      const sender = { track, stream };
      const tr = { mid: null, direction: 'sendrecv', currentDirection: null, sender, receiver: { track: null } };
      this._transceivers.push(tr);
      return sender;
    }
    removeTrack(sender) {
      const tr = this._transceivers.find((t) => t.sender === sender);
      if (tr) {
        tr.sender.track = null;
        tr.direction = tr.receiver.track ? 'recvonly' : 'inactive';
      }
    }
    getTransceivers() { return this._transceivers.slice(); }
    _serializeTracks(type) {
      const sdpTracks = [];
      this._transceivers.forEach((tr, idx) => {
        if (tr.mid == null) tr.mid = String(idx);
        const sending = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
        sdpTracks.push({
          mid: tr.mid,
          kind: sending ? tr.sender.track.kind : 'video',
          sending,
          trackId: sending ? tr.sender.track.id : '',
          streamId: sending && tr.sender.stream ? tr.sender.stream.id : ''
        });
      });
      return { type, sdpTracks };
    }
    createOffer() {
      return Promise.resolve(this._serializeTracks('offer'));
    }
    createAnswer() {
      return Promise.resolve(this._serializeTracks('answer'));
    }
    setLocalDescription(desc) {
      if (desc && desc.type === 'rollback') {
        this.signalingState = 'stable';
        return Promise.resolve();
      }
      this.localDescription = desc;
      if (desc.type === 'offer') {
        this.signalingState = 'have-local-offer';
      } else if (desc.type === 'answer') {
        this.signalingState = 'stable';
        this._transceivers.forEach((tr) => {
          const hasSend = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
          const hasRecv = !!(tr.receiver && tr.receiver.track && tr.receiver.track.readyState !== 'ended');
          tr.currentDirection = hasSend && hasRecv ? 'sendrecv' : (hasSend ? 'sendonly' : (hasRecv ? 'recvonly' : 'inactive'));
        });
      }
      return Promise.resolve();
    }
    setRemoteDescription(desc) {
      this.remoteDescription = desc;
      if (desc.type === 'offer') this.signalingState = 'have-remote-offer';
      else if (desc.type === 'answer') this.signalingState = 'stable';

      const incoming = desc.sdpTracks || [];
      incoming.forEach((m) => {
        // Match existing transceiver by mid or unbound matching local transceiver
        let tr = this._transceivers.find((t) => t.mid === m.mid);
        if (!tr) tr = this._transceivers.find((t) => t.mid == null && t.sender && t.sender.track && t.sender.track.kind === m.kind);
        if (!tr) {
          tr = { mid: m.mid, direction: 'recvonly', currentDirection: null, sender: { track: null }, receiver: { track: null } };
          this._transceivers.push(tr);
        }
        tr.mid = m.mid;
        if (m.sending) {
          if (!tr.receiver.track || tr.receiver.track.id !== m.trackId) {
            const rt = makeMockTrack(m.kind, m.trackId); // starts muted: true!
            const rs = makeMockStream(m.streamId || ('rs_' + m.trackId), [rt]);
            tr.receiver.track = rt;
            if (desc.type === 'answer') {
              const hasSend = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
              tr.currentDirection = hasSend ? 'sendrecv' : 'recvonly';
            }
            if (typeof this.ontrack === 'function') {
              this.ontrack({ track: rt, streams: [rs] });
            }
          }
        } else if (tr.receiver.track) {
          tr.receiver.track.readyState = 'ended';
          if (tr.receiver.track.onended) tr.receiver.track.onended();
          tr.receiver.track = null;
          tr.currentDirection = (tr.sender && tr.sender.track) ? 'sendonly' : 'inactive';
        }
      });
      if (desc.type === 'answer') {
        this._transceivers.forEach((tr) => {
          const hasSend = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
          const hasRecv = !!(tr.receiver && tr.receiver.track && tr.receiver.track.readyState !== 'ended');
          if (tr.mid != null) {
            tr.currentDirection = hasSend && hasRecv ? 'sendrecv' : (hasSend ? 'sendonly' : (hasRecv ? 'recvonly' : 'inactive'));
          }
        });
      }
      return Promise.resolve();
    }
    addIceCandidate() { return Promise.resolve(); }
    close() { this.connectionState = 'closed'; }
  }

  function makePeerEnv(code, name) {
    const T = makeThree();
    const ls = makeStorage();
    const state = { coins: 100, owner: { name, friendCode: code, look: { g: 'f' } }, pets: [{ id: 'p1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
    const document = {
      head: makeEl('head'), body: makeEl('body'), hidden: false,
      createElement: (tag) => makeEl(tag),
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
      addEventListener() {}
    };
    const db = {
      collection: (col) => ({
        doc: (id) => ({
          get: () => Promise.resolve({ id, exists: true, data: () => JSON.parse(JSON.stringify(roomDoc)) }),
          set: () => Promise.resolve(),
          update: (patch) => {
            Object.keys(patch).forEach((k) => {
              const parts = k.split('.');
              let cur = roomDoc;
              for (let i = 0; i < parts.length - 1; i++) { cur[parts[i]] = cur[parts[i]] || {}; cur = cur[parts[i]]; }
              cur[parts[parts.length - 1]] = JSON.parse(JSON.stringify(patch[k]));
            });
            fireRoom();
            return Promise.resolve();
          },
          onSnapshot: (cb) => { roomWatchers.push(cb); cb({ id, exists: true, data: () => JSON.parse(JSON.stringify(roomDoc)) }); return () => {}; },
          collection: (sub) => {
            if (sub === 'signals') {
              return {
                add: (v) => {
                  const item = Object.assign({ id: 'sig_' + (signals.length + 1), deleted: false }, JSON.parse(JSON.stringify(v)));
                  signals.push(item);
                  setImmediate(() => fireSignals(item.to));
                  return Promise.resolve();
                },
                where: (f, op, val) => ({
                  onSnapshot: (cb) => {
                    const entry = { to: val, cb };
                    sigWatchers.push(entry);
                    setImmediate(() => fireSignals(val));
                    return () => { const i = sigWatchers.indexOf(entry); if (i >= 0) sigWatchers.splice(i, 1); };
                  }
                })
              };
            }
            return { onSnapshot: () => () => {}, add: () => Promise.resolve() };
          }
        })
      })
    };
    let camSeq = 1;
    const win = {
      innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
      document, localStorage: ls, db,
      RTCPeerConnection: MockRTCPeerConnection,
      MediaStream: function (tracks) { return makeMockStream('ms_' + (nextTrackNum++), tracks || []); },
      navigator: {
        mediaDevices: {
          getUserMedia: (opts) => {
            const trs = [];
            if (opts && opts.video) trs.push(makeMockTrack('video', code + '_cam_' + (camSeq++)));
            if (opts && opts.audio) trs.push(makeMockTrack('audio', code + '_mic_' + (camSeq++)));
            trs.forEach((t) => { t.muted = false; });
            return Promise.resolve(makeMockStream(code + '_stream_' + camSeq, trs));
          }
        }
      },
      PetCore: { spOf: () => 'dog', recordStudy() {} },
      PetUI: { state: () => state, toast() {}, open() {}, close() {} },
      PetStore: { save() {} },
      PetAvatar: { build: () => makeNode3D('Av'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Lbl') },
      Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1 } }) }) },
      PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.style.cssText = c; b.addEventListener('click', fn); return b; }, petPose() {} } },
      addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
    };
    win.window = win; win.globalThis = win;
    const ctx = Object.assign(win, { document, localStorage: ls, navigator: win.navigator, RTCPeerConnection: MockRTCPeerConnection, MediaStream: win.MediaStream, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-discuss.js'), 'utf8'), ctx);
    return win;
  }

  const peerA = makePeerEnv('ZZZZ9999', '甲同學');
  const peerB = makePeerEnv('AAAA1111', '乙同學');
  await peerA.PetDiscuss.enterRoom('VID123', '');
  await peerB.PetDiscuss.enterRoom('VID123', '');
  await flush(); await flush();
  const roomA = peerA.PetDiscuss.current();
  const roomB = peerB.PetDiscuss.current();
  assert(roomA && roomB, 'Both peers must be inside discussion room');

  // Step 1: Peer A (larger code ZZZZ9999) turns on camera FIRST while Peer B is passive!
  const resA = await roomA.toggleCamera();
  assert.strictEqual(resA.ok, true);
  for (let i = 0; i < 6; i++) await flush();

  const bSeesA = Object.keys(roomB.voice.remoteVideos).filter((k) => roomB.voice.remoteVideos[k].code === 'ZZZZ9999');
  assert.strictEqual(bSeesA.length, 1, 'Peer B (passive) MUST see Peer A video even when A.code > B.code');

  // Verify video tile in mediaBar is muted=true so mobile Safari/Chrome autoplay never blocks!
  const bVids = findAll(roomB.mediaBar, (n) => n.tagName === 'VIDEO');
  assert(bVids.length >= 1 && bVids.every((v) => v.muted === true), 'Remote video tile <video> must have muted=true to satisfy mobile autoplay policy');
  const firstVideoEl = bVids[0];

  // Test collapse & expand video bar without destroying <video> DOM elements!
  assert(roomB.mediaToggleBtn && roomB.mediaToggleBtn.textContent.includes('收起視訊'), 'Video bar must show 收起視訊 toggle button when expanded');
  assert.strictEqual(roomB.mediaCollapsed, false);
  roomB.mediaToggleBtn.click();
  assert.strictEqual(roomB.mediaCollapsed, true, 'Clicking 收起視訊 must collapse mediaTilesWrap');
  assert.strictEqual(roomB.mediaTilesWrap.style.display, 'none', 'Collapsed video tiles container must be hidden');
  assert(roomB.mediaToggleBtn.textContent.includes('展開視訊'), 'Collapsed toggle button must switch to 展開視訊');
  roomB.mediaToggleBtn.click();
  assert.strictEqual(roomB.mediaCollapsed, false, 'Clicking 展開視訊 must expand video panel again');
  assert.strictEqual(roomB.mediaTilesWrap.style.display, 'flex', 'Expanded video tiles container must be visible');
  roomB.syncCallUi();
  const bVidsAfter = findAll(roomB.mediaBar, (n) => n.tagName === 'VIDEO');
  assert.strictEqual(bVidsAfter[0], firstVideoEl, 'Re-rendering / collapsing / expanding mediaBar must reuse the same <video> element without destroying it');

  // Step 2: Now Peer B ALSO turns on camera!
  // Crucially, Peer B's newly negotiated video track arrives at Peer A with track.muted === true (before first RTP frame)
  // AND Firestore room snapshot fires immediately after!
  const resB = await roomB.toggleCamera();
  assert.strictEqual(resB.ok, true);
  for (let i = 0; i < 8; i++) await flush();

  // Trigger extra Firestore snapshot while track is still muted (the exact race that previously deleted B's video!)
  fireRoom();
  await flush();

  const aSeesB = Object.keys(roomA.voice.remoteVideos).filter((k) => roomA.voice.remoteVideos[k].code === 'AAAA1111');
  const bStillSeesA = Object.keys(roomB.voice.remoteVideos).filter((k) => roomB.voice.remoteVideos[k].code === 'ZZZZ9999');
  assert.strictEqual(aSeesB.length, 1, 'Peer A MUST see Peer B video after Peer B turns on camera (two-way video bug regression!)');
  assert.strictEqual(bStillSeesA.length, 1, 'Peer B MUST continue seeing Peer A video');

  // Step 3: Peer B turns OFF camera -> disappears on Peer A immediately, while Peer B STILL sees Peer A!
  const resBOff = await roomB.toggleCamera();
  assert.strictEqual(resBOff.on, false);
  for (let i = 0; i < 6; i++) await flush();
  const aSeesBAfterOff = Object.keys(roomA.voice.remoteVideos).filter((k) => roomA.voice.remoteVideos[k].code === 'AAAA1111');
  const bStillSeesAAfterOff = Object.keys(roomB.voice.remoteVideos).filter((k) => roomB.voice.remoteVideos[k].code === 'ZZZZ9999');
  assert.strictEqual(aSeesBAfterOff.length, 0, 'Peer A must immediately remove Peer B video when Peer B turns off camera');
  assert.strictEqual(bStillSeesAAfterOff.length, 1, 'Peer B must STILL see Peer A video after turning off own camera');

  roomA.close();
  roomB.close();
}

/* ================================================================
 * PART 2B: Production Fallback Signaling via petLobby roomDoc.rtc
 * (petDiscuss denied + petMsg rejects large SDPs -> two-way video + voice + refresh recovery!)
 * ================================================================ */
async function testFallbackRoomRtcVideoAndVoice() {
  const lobbyDocs = {
    DISCUSS_FBV777: {
      id: 'FBV777', kind: 'discuss_room', name: '跨裝置視訊通話房', hostCode: 'ZZZZ9999', hostName: '甲同學',
      seatCount: 5, permanent: true, createdTs: Date.now(), updatedTs: Date.now(),
      members: {
        ZZZZ9999: { code: 'ZZZZ9999', name: '甲同學', micOn: false, camOn: false, screenOn: false, ts: Date.now() },
        AAAA1111: { code: 'AAAA1111', name: '乙同學', micOn: false, camOn: false, screenOn: false, ts: Date.now() }
      },
      kicked: {}
    }
  };
  const docWatchers = [];
  let petMsgCalls = 0;
  function fireFbRoom() {
    const snap = { id: 'DISCUSS_FBV777', exists: true, data: () => JSON.parse(JSON.stringify(lobbyDocs.DISCUSS_FBV777)) };
    docWatchers.forEach((cb) => cb(snap));
  }
  const permDenied = () => Promise.reject({ code: 'permission-denied', message: 'Missing or insufficient permissions.' });

  let nextTk = 100;
  function makeTrack(kind, id) {
    return {
      id: id || ('ftk_' + kind + '_' + (nextTk++)),
      kind, readyState: 'live', muted: false, enabled: true,
      stop() { this.readyState = 'ended'; if (this.onended) this.onended(); }
    };
  }
  function makeStream(id, tracks) {
    return {
      id, _tracks: tracks.slice(),
      getTracks() { return this._tracks.slice(); },
      getVideoTracks() { return this._tracks.filter((t) => t.kind === 'video'); },
      getAudioTracks() { return this._tracks.filter((t) => t.kind === 'audio'); },
      addEventListener() {}
    };
  }
  class FullMockPC {
    constructor() {
      this.signalingState = 'stable';
      this.connectionState = 'connected';
      this.iceConnectionState = 'connected';
      this.remoteDescription = null;
      this.localDescription = null;
      this._trs = [];
    }
    addTrack(track, stream) {
      const sender = { track, stream };
      const tr = { mid: null, direction: 'sendrecv', currentDirection: null, sender, receiver: { track: null } };
      this._trs.push(tr);
      return sender;
    }
    removeTrack(sender) {
      const tr = this._trs.find((t) => t.sender === sender);
      if (tr) { tr.sender.track = null; tr.direction = tr.receiver.track ? 'recvonly' : 'inactive'; }
    }
    getTransceivers() { return this._trs.slice(); }
    _ser(type) {
      const sdpTracks = [];
      this._trs.forEach((tr, idx) => {
        if (tr.mid == null) tr.mid = String(idx);
        const sending = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
        const kind = (sending && tr.sender.track.kind) || (tr.receiver && tr.receiver.track && tr.receiver.track.kind) || 'video';
        sdpTracks.push({ mid: tr.mid, kind, sending, trackId: sending ? tr.sender.track.id : '', streamId: sending && tr.sender.stream ? tr.sender.stream.id : '' });
      });
      return { type, sdpTracks };
    }
    createOffer() { return Promise.resolve(this._ser('offer')); }
    createAnswer() { return Promise.resolve(this._ser('answer')); }
    setLocalDescription(desc) {
      if (desc && desc.type === 'rollback') { this.signalingState = 'stable'; return Promise.resolve(); }
      this.localDescription = desc;
      this.signalingState = desc.type === 'offer' ? 'have-local-offer' : 'stable';
      if (desc.type === 'answer') {
        this._trs.forEach((tr) => {
          const hs = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
          const hr = !!(tr.receiver && tr.receiver.track && tr.receiver.track.readyState !== 'ended');
          tr.currentDirection = hs && hr ? 'sendrecv' : (hs ? 'sendonly' : (hr ? 'recvonly' : 'inactive'));
        });
      }
      if (typeof this.onicecandidate === 'function') {
        this.onicecandidate({ candidate: { candidate: 'candidate:1 1 UDP 2122252543 192.168.1.2 54321 typ host', sdpMid: '0', sdpMLineIndex: 0 } });
      }
      return Promise.resolve();
    }
    setRemoteDescription(desc) {
      this.remoteDescription = desc;
      this.signalingState = desc.type === 'offer' ? 'have-remote-offer' : 'stable';
      (desc.sdpTracks || []).forEach((m) => {
        let tr = this._trs.find((t) => t.mid === m.mid);
        if (!tr) tr = this._trs.find((t) => t.mid == null && t.sender && t.sender.track && t.sender.track.kind === m.kind);
        if (!tr) { tr = { mid: m.mid, direction: 'recvonly', currentDirection: null, sender: { track: null }, receiver: { track: null } }; this._trs.push(tr); }
        tr.mid = m.mid;
        if (m.sending) {
          if (!tr.receiver.track || tr.receiver.track.id !== m.trackId) {
            const rt = makeTrack(m.kind, m.trackId);
            const rs = makeStream(m.streamId || ('frs_' + m.trackId), [rt]);
            tr.receiver.track = rt;
            if (typeof this.ontrack === 'function') this.ontrack({ track: rt, streams: [rs] });
          }
        } else if (tr.receiver.track) {
          tr.receiver.track.readyState = 'ended';
          if (tr.receiver.track.onended) tr.receiver.track.onended();
          tr.receiver.track = null;
        }
      });
      if (desc.type === 'answer') {
        this._trs.forEach((tr) => {
          const hs = !!(tr.sender && tr.sender.track && tr.sender.track.readyState !== 'ended');
          const hr = !!(tr.receiver && tr.receiver.track && tr.receiver.track.readyState !== 'ended');
          if (tr.mid != null) tr.currentDirection = hs && hr ? 'sendrecv' : (hs ? 'sendonly' : (hr ? 'recvonly' : 'inactive'));
        });
      }
      return Promise.resolve();
    }
    addIceCandidate() { return Promise.resolve(); }
    close() { this.connectionState = 'closed'; this.iceConnectionState = 'closed'; }
  }

  function makeFallbackPeer(code, name, blockAudioFirst) {
    const T = makeThree();
    const ls = makeStorage();
    const state = { coins: 100, owner: { name, friendCode: code, look: { g: 'f' } }, pets: [{ id: 'p1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
    let audioBlocked = !!blockAudioFirst;
    const document = {
      head: makeEl('head'), body: makeEl('body'), hidden: false,
      createElement: (tag) => {
        const node = makeEl(tag);
        if (tag === 'audio') {
          node.play = () => (audioBlocked ? Promise.reject(new Error('NotAllowedError')) : Promise.resolve());
        }
        return node;
      },
      createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
      addEventListener() {}
    };
    const db = {
      collection: (col) => {
        if (col === 'petDiscuss') {
          return {
            doc: () => ({
              get: permDenied, set: permDenied, update: permDenied, delete: permDenied,
              onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; },
              collection: () => ({
                add: permDenied,
                where: () => ({ onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; } }),
                onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; }
              })
            }),
            onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; }
          };
        }
        if (col === 'petMsg') {
          return {
            add: () => { petMsgCalls++; return permDenied(); },
            where: () => ({ onSnapshot: (_, err) => { if (err) err({ code: 'permission-denied' }); return () => {}; } })
          };
        }
        if (col === 'petLobby') {
          return {
            doc: (id) => ({
              get: () => Promise.resolve({ id, exists: !!lobbyDocs[id], data: () => lobbyDocs[id] && JSON.parse(JSON.stringify(lobbyDocs[id])) }),
              set: (v, opts) => {
                if (opts && opts.merge && lobbyDocs[id]) lobbyDocs[id] = Object.assign({}, lobbyDocs[id], JSON.parse(JSON.stringify(v)));
                else lobbyDocs[id] = JSON.parse(JSON.stringify(v));
                setImmediate(fireFbRoom);
                return Promise.resolve();
              },
              update: (patch) => {
                const cur = lobbyDocs[id];
                if (!cur) return Promise.reject({ code: 'not-found' });
                Object.keys(patch).forEach((k) => {
                  const parts = k.split('.');
                  let obj = cur;
                  for (let i = 0; i < parts.length - 1; i++) { obj[parts[i]] = obj[parts[i]] || {}; obj = obj[parts[i]]; }
                  if (patch[k] && patch[k].__DEL__) delete obj[parts[parts.length - 1]];
                  else obj[parts[parts.length - 1]] = JSON.parse(JSON.stringify(patch[k]));
                });
                setImmediate(fireFbRoom);
                return Promise.resolve();
              },
              onSnapshot: (cb) => {
                docWatchers.push(cb);
                setImmediate(() => cb({ id, exists: !!lobbyDocs[id], data: () => lobbyDocs[id] && JSON.parse(JSON.stringify(lobbyDocs[id])) }));
                return () => { const i = docWatchers.indexOf(cb); if (i >= 0) docWatchers.splice(i, 1); };
              }
            })
          };
        }
        return { doc: () => ({ get: permDenied, set: permDenied, update: permDenied }) };
      }
    };
    let seq = 1;
    const win = {
      innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
      document, localStorage: ls, db,
      firebase: { firestore: { FieldValue: { delete: () => ({ __DEL__: true }) } } },
      RTCPeerConnection: FullMockPC,
      MediaStream: function (tracks) { return makeStream('fms_' + (nextTk++), tracks || []); },
      navigator: {
        mediaDevices: {
          getUserMedia: (opts) => {
            const trs = [];
            if (opts && opts.video) trs.push(makeTrack('video', code + '_cam_' + (seq++)));
            if (opts && opts.audio) trs.push(makeTrack('audio', code + '_mic_' + (seq++)));
            return Promise.resolve(makeStream(code + '_st_' + seq, trs));
          }
        }
      },
      PetCore: { spOf: () => 'dog', recordStudy() {} },
      PetUI: { state: () => state, toast() {}, open() {}, close() {} },
      PetStore: { save() {} },
      PetAvatar: { build: () => makeNode3D('Av'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Lbl') },
      Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1 } }) }) },
      PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.style.cssText = c; b.addEventListener('click', fn); return b; }, petPose() {} } },
      addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
    };
    win.window = win; win.globalThis = win;
    const ctx = Object.assign(win, { document, localStorage: ls, navigator: win.navigator, RTCPeerConnection: FullMockPC, MediaStream: win.MediaStream, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-discuss.js'), 'utf8'), ctx);
    return { win, unblockAudio: () => { audioBlocked = false; } };
  }

  const pA = makeFallbackPeer('ZZZZ9999', '甲同學', false);
  const pB = makeFallbackPeer('AAAA1111', '乙同學', true); // simulate mobile autoplay blocking B's remote audio initially!
  await pA.win.PetDiscuss.enterRoom('FBV777', '');
  await pB.win.PetDiscuss.enterRoom('FBV777', '');
  for (let i = 0; i < 6; i++) await flush();
  const rA = pA.win.PetDiscuss.current();
  const rB = pB.win.PetDiscuss.current();
  assert(rA && rB, 'Both fallback peers must enter petLobby room');

  // 1) Peer A opens camera FIRST, THEN joins voice call -> camera MUST stay ON while mic turns ON too!
  await rA.toggleCamera();
  for (let i = 0; i < 6; i++) await flush();
  assert.strictEqual(rA.voice.camOn, true);
  assert.strictEqual(rA.voice.micOn, false, 'Opening camera alone must not falsely mark micOn=true');
  assert.strictEqual(rA.callBtn.textContent, '群組通話', 'Call button must remain 群組通話 when only camera is on');
  await rA.toggleCall();
  for (let i = 0; i < 8; i++) await flush();
  assert.strictEqual(rA.voice.camOn, true, 'Joining voice call after camera MUST keep camera ON');
  assert.strictEqual(rA.voice.micOn, true, 'Joining voice call must enable micOn');
  assert.strictEqual(petMsgCalls, 0, 'Fallback WebRTC signaling must use roomDoc.rtc, NEVER petMsg');

  // Peer B (passive) must receive BOTH A's video AND A's audio via roomDoc.rtc!
  assert.strictEqual(Object.keys(rB.voice.remoteVideos).length, 1, 'Peer B must receive Peer A video via petLobby roomDoc.rtc');
  assert(rB.voice.audios.ZZZZ9999, 'Peer B must receive Peer A audio track');
  assert.strictEqual(rB.voice.audioBlocked, true, 'Blocked autoplay audio must set audioBlocked=true');
  assert.strictEqual(rB.audioUnlockBtn.style.display, 'inline-flex', 'Audio unlock button must appear when browser blocks audio autoplay');
  pB.unblockAudio();
  rB.audioUnlockBtn.onclick();
  await flush();
  assert.strictEqual(rB.voice.audioBlocked, false, 'Clicking audio unlock button must resume remote audio');

  // 2) Peer B joins voice call on existing peer connection -> renegotiates so Peer A receives Peer B's audio!
  await rB.toggleCall();
  for (let i = 0; i < 8; i++) await flush();
  assert(rA.voice.audios.AAAA1111, 'Peer A MUST receive Peer B audio after Peer B joins voice call on existing connection');

  // 3) Simulate Peer B refreshing page & re-entering with brand-new GroupVoice sessionId!
  rB.close();
  await flush();
  const pB2 = makeFallbackPeer('AAAA1111', '乙同學', false);
  await pB2.win.PetDiscuss.enterRoom('FBV777', '');
  for (let i = 0; i < 10; i++) await flush();
  const rB2 = pB2.win.PetDiscuss.current();
  assert.strictEqual(Object.keys(rB2.voice.remoteVideos).length, 1, 'Refreshed Peer B MUST automatically reconnect and see Peer A video again (no black screen)');

  rA.close();
  rB2.close();
}

/* ================================================================
 * PART 3: Lobby Wave "嗨！" & "掰掰！"
 * ================================================================ */
async function testLobbyWaveBye() {
  const T = makeThree();
  const ls = makeStorage();
  const toasts = [];
  const labels = [];
  const sentPresences = [];
  const state = { coins: 100, owner: { name: '小美', friendCode: 'ME001', look: { g: 'f' } }, pets: [{ id: 'p1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'), hidden: false,
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    addEventListener() {}
  };
  let lobbySyncCb = null;
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document, localStorage: ls,
    PetCore: { CFG: {}, MEALS: [], TOYS: {}, spOf: () => 'dog', findPet: (S, id) => S.pets[0], food: () => ({}), snackList: () => [], feedStyle: () => 'bowl' },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), open() {}, close() {} },
    PetStore: { save() {} },
    PetSocial: {
      petSummary: (p) => ({ id: p.id, name: p.name, breedId: p.breedId }),
      setPresence: (d) => sentPresences.push(JSON.parse(JSON.stringify(d))),
      joinLobby: (cb) => { lobbySyncCb = cb; return () => {}; },
      leaveLobby() {},
      closeChat() {}
    },
    PetAvatar: {
      build: () => makeNode3D('Av'),
      newAnim: () => ({ t: 0 }),
      animate() {},
      label: (txt) => { const n = makeNode3D('Lbl'); n.text = txt; labels.push(txt); return n; }
    },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: makeColor(c) }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage: ls, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {} });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), ctx);

  win.PetLobby.start('p1');
  await flush();
  const lob = win.PetLobby.current();
  assert(lob, 'Lobby must open');

  const byeBtn = findAll(lob.near, (n) => n.getAttribute && n.getAttribute('data-lobby-bye-btn') === '1')[0];
  assert(byeBtn && byeBtn.textContent === '說掰掰', 'Lobby proximity bar must render 說掰掰 button next to 打招呼');

  // Spawn nearby remote player
  lobbySyncCb([{ code: 'PEER2', name: '阿明', x: 0.5, z: 0.5, ry: 0, look: {}, pets: [] }]);
  lob.nearP = lob.players.PEER2;

  // Click 說掰掰 -> waves hand, shows local 掰掰！ bubble, sends wave kind:'bye'
  labels.length = 0;
  sentPresences.length = 0;
  byeBtn.click();
  assert(lob.waveT > 0, 'Clicking 說掰掰 must trigger wave animation');
  assert(labels.includes('掰掰！'), 'Clicking 說掰掰 must display local 掰掰！ speech bubble');
  const lastPres = sentPresences[sentPresences.length - 1];
  assert(lastPres && lastPres.wave && lastPres.wave.kind === 'bye' && lastPres.wave.to === 'PEER2', 'Presence must broadcast wave kind=bye to nearby peer');

  // Receive remote peer waving 掰掰！ back to us
  toasts.length = 0;
  labels.length = 0;
  lobbySyncCb([{ code: 'PEER2', name: '阿明', x: 0.5, z: 0.5, ry: 0, look: {}, pets: [], wave: { to: 'ME001', kind: 'bye', ts: Date.now() + 100 } }]);
  assert(lob.players.PEER2.wv > 0, 'Remote peer must play wave animation on bye');
  assert(labels.includes('掰掰！'), 'Remote peer must show 掰掰！ bubble');
  assert(toasts.includes('阿明 向你揮手說掰掰！'), 'Must toast farewell notification');

  // Receive remote peer waving 嗨！
  toasts.length = 0;
  labels.length = 0;
  lobbySyncCb([{ code: 'PEER2', name: '阿明', x: 0.5, z: 0.5, ry: 0, look: {}, pets: [], wave: { to: 'ME001', kind: 'hi', ts: Date.now() + 200 } }]);
  assert(labels.includes('嗨！'), 'Remote peer must show 嗨！ bubble on hi wave');
  assert(toasts.includes('阿明 向你打招呼'), 'Must toast hi greeting notification');

  lob.close();
}

(async function run() {
  await testRoomDecorSync();
  await testTwoWayVideoCall();
  await testFallbackRoomRtcVideoAndVoice();
  await testLobbyWaveBye();
  console.log('PASS: Room decor/light cloud sync, two-way WebRTC video/voice (incl. petLobby roomDoc.rtc fallback, collapse/expand, refresh recovery & audio unlock), and Hi/Bye waving tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-sync-decor-video-bye.cjs', e);
  process.exit(1);
});
