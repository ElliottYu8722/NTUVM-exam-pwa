'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Shared in-memory Firestore supporting live onSnapshot between multiple walk clients
function createSharedDb() {
  const docs = new Map();
  const subs = new Map();
  function emit(key) {
    const data = docs.get(key);
    const snap = { exists: !!data, data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined) };
    (subs.get(key) || []).forEach(fn => fn(snap));
  }
  return {
    docs,
    collection(col) {
      return {
        doc(id) {
          const key = col + '/' + id;
          return {
            onSnapshot(cb) {
              if (!subs.has(key)) subs.set(key, []);
              subs.get(key).push(cb);
              emit(key);
              return () => {
                const arr = subs.get(key) || [];
                subs.set(key, arr.filter(x => x !== cb));
              };
            },
            set(payload, opts) {
              const prev = docs.get(key) || {};
              let next;
              if (opts && opts.merge) {
                next = Object.assign({}, prev, payload);
                if (prev.members && payload.members) next.members = Object.assign({}, prev.members, payload.members);
              } else {
                next = JSON.parse(JSON.stringify(payload));
              }
              docs.set(key, next);
              emit(key);
              return Promise.resolve();
            },
            update(patch) {
              const prev = JSON.parse(JSON.stringify(docs.get(key) || {}));
              Object.keys(patch).forEach(k => {
                if (k.startsWith('members.')) {
                  const mk = k.slice('members.'.length);
                  prev.members = prev.members || {};
                  if (patch[k] && patch[k].__delete) delete prev.members[mk];
                  else prev.members[mk] = patch[k];
                } else {
                  prev[k] = patch[k];
                }
              });
              docs.set(key, prev);
              emit(key);
              return Promise.resolve();
            }
          };
        }
      };
    }
  };
}

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    get textContent() { return this.children.length ? _text + this.children.map(c => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    click() { (this.listeners.click || []).forEach(fn => fn({ target: this, stopPropagation() {}, preventDefault() {} })); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; },
    getContext() {
      return {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
        fillRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, fillText() {}, save() {}, restore() {},
        createLinearGradient() { return { addColorStop() {} }; }, createRadialGradient() { return { addColorStop() {} }; }
      };
    }
  };
}

function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); },
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; },
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
  };
}
function makeNode(kind) {
  return {
    kind, visible: true, children: [], userData: {}, position: makeVec(0, 0, 0), rotation: makeVec(0, 0, 0), scale: makeVec(1, 1, 1),
    material: { opacity: 1 }, parent: null,
    add(c) { if (c) { c.parent = this; this.children.push(c); } return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    clone() { return makeNode(this.kind); },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    translateX() { return this; }, translateY() { return this; }, translateZ() { return this; },
    localToWorld(v) { return v.add(this.position); },
    getWorldPosition(v) { return v.copy(this.position); },
    updateMatrixWorld() {}
  };
}
function createThreeMock() {
  class Group { constructor() { return makeNode('Group'); } }
  class Scene { constructor() { return makeNode('Scene'); } }
  class Mesh { constructor() { return makeNode('Mesh'); } }
  class Sprite { constructor() { return makeNode('Sprite'); } }
  class InstancedMesh { constructor() { const o = makeNode('InstancedMesh'); o.setMatrixAt = () => {}; o.setColorAt = () => {}; o.instanceMatrix = {}; o.instanceColor = {}; return o; } }
  class Object3D { constructor() { const o = makeNode('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Box3 { constructor() { this.min = makeVec(-0.4, 0, -0.4); this.max = makeVec(0.4, 1.7, 0.4); } setFromObject() { return this; } }
  class Color { constructor(c) { this.c = c; } set(c) { this.c = c; return this; } }
  class Fog { constructor() {} }
  class Geo { scale() { return this; } translate() { return this; } rotateX() { return this; } rotateY() { return this; } rotateZ() { return this; } }
  class Mat { constructor(o) { Object.assign(this, o || {}); } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } lookAt() {} updateProjectionMatrix() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} }
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector3, Box3, Color, Fog, PerspectiveCamera, WebGLRenderer,
    BoxGeometry: Geo, SphereGeometry: Geo, CylinderGeometry: Geo, ConeGeometry: Geo, PlaneGeometry: Geo, CircleGeometry: Geo,
    RingGeometry: Geo, TorusGeometry: Geo, CapsuleGeometry: Geo, DodecahedronGeometry: Geo, IcosahedronGeometry: Geo,
    MeshToonMaterial: Mat, MeshBasicMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat,
    HemisphereLight: Group, DirectionalLight: Group, DoubleSide: 2
  };
}

function makeClient(sharedDb, code, name, petName, goldTitle) {
  const T = createThreeMock();
  const toasts = [];
  const body = makeEl('body');
  const pet = { id: 'p_' + code, name: petName, breedId: 'shiba', bcs: 5, muscle: 50, items: {}, equip: {} };
  const state = { owner: { name, friendCode: code, look: {} }, pets: [pet], friends: [] };
  function mkPetMesh() {
    const g = makeNode('Group');
    g.userData = {
      scale: 1, tl: 0.6, tw: 0.4, th: 0.4, hr: 0.25, upperBase: 0.45, headBase: 0.25, tailBase: 0.2, leg: 0.2,
      upper: makeNode('Group'), torso: makeNode('M'), head: makeNode('Group'), tail: makeNode('Group'),
      legs: [makeNode('M'), makeNode('M'), makeNode('M'), makeNode('M')],
      eyes: [makeNode('M'), makeNode('M')], brows: [makeNode('M'), makeNode('M')], cheeks: [makeNode('M'), makeNode('M')],
      ears: [Object.assign(makeNode('M'), { userData: { kind: 'up', side: -1 } }), Object.assign(makeNode('M'), { userData: { kind: 'up', side: 1 } })],
      jaw: makeNode('M'), mouth: makeNode('M')
    };
    return g;
  }
  const win = {
    innerWidth: 900, innerHeight: 700, devicePixelRatio: 1,
    db: sharedDb,
    firebase: { firestore: { FieldValue: { delete: () => ({ __delete: true }) } } },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {},
    document: { body, createElement: makeEl, addEventListener() {}, removeEventListener() {} },
    PetCore: { findPet: (S, id) => S.pets.find(x => x.id === id), ageDays: () => 100, tick() {}, playFinish: () => ({ msg: 'done' }) },
    PetStore: { save() {} },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), open() {} },
    PetSocial: { hasFriend: () => false, openChat() {}, addFriend: () => Promise.resolve({ ok: true, msg: 'ok' }) },
    PetLeaderboard: {
      getActiveTitle: () => goldTitle || '',
      syncGoldSprite: (rootObj, t, y) => {
        if (rootObj._goldTitleSp) { rootObj.remove(rootObj._goldTitleSp); rootObj._goldTitleSp = null; }
        if (!t) return null;
        const sp = makeNode('Sprite'); sp.userData = { isGoldTitle: true, titleText: t }; sp.position.set(0, y || 2.3, 0);
        rootObj.add(sp); rootObj._goldTitleSp = sp; return sp;
      }
    },
    PetAvatar: {
      build: () => makeNode('Group'),
      stroller: (kind) => Object.assign(makeNode('Cart'), { userData: { seatY: kind === 'box' ? 0.55 : 0.84, handleZ: -0.85, kind: kind || 'stroller' } }),
      newAnim: () => ({}),
      animate() {},
      label: (txt) => Object.assign(makeNode('Sprite'), { userData: { text: txt } }),
      goldTitle: (txt) => Object.assign(makeNode('Sprite'), { userData: { isGoldTitle: true, titleText: txt } })
    },
    Pet3D: {
      loadThree: () => Promise.resolve(T),
      _i: () => ({ T, buildPet: mkPetMesh, toon: (c) => ({ color: c }), mesh: () => makeNode('Mesh'), sph: () => ({}) })
    }
  };
  const ctx = vm.createContext(Object.assign({}, win, {
    console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite
  }));
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), ctx);
  return { ctx, toasts, petId: pet.id };
}

(async () => {
  const sharedDb = createSharedDb();
  const cA = makeClient(sharedDb, 'WALK_A', '玩家A', '柴A', '排行榜第一名');
  const cB = makeClient(sharedDb, 'WALK_B', '玩家B', '柯B', '');

  const gA = new cA.ctx.PetPlay._Game(cA.petId, { sp: 'dog' });
  gA.ui(); gA.begin('park');
  const gB = new cB.ctx.PetPlay._Game(cB.petId, { sp: 'dog' });
  gB.ui(); gB.begin('park');
  await new Promise(r => setTimeout(r, 30));

  // 1. Both joined shared park doc with exact 8-char [A-Z0-9]{8} docId + top-level numeric ts (for Firestore petLobby rules) & kind='walk_shared' (so 椰林大廳 ignores it)
  const docId = cA.ctx.PetPlay._walkDocId('park');
  assert(/^[A-Z0-9]{8}$/.test(docId), 'Walk docId must be exact 8-char [A-Z0-9]{8} for Firestore petLobby rules, got ' + docId);
  const doc = sharedDb.docs.get('petLobby/' + docId);
  assert(doc && doc.kind === 'walk_shared', 'Walk presence must use petLobby/' + docId + ' with kind=walk_shared');
  assert(typeof doc.ts === 'number' && doc.ts > 0, 'Walk doc must have top-level numeric ts for Firestore petLobby rules');

  // 2. Both players see each other + online count is 2
  assert(gA.peers.WALK_B && gA.peers.WALK_B.root && gA.peers.WALK_B.pet, 'Player A must see Player B avatar & pet');
  assert(gB.peers.WALK_A && gB.peers.WALK_A.root && gB.peers.WALK_A.pet, 'Player B must see Player A avatar & pet');
  assert.strictEqual(gA.onlineEl.textContent, '線上 2 人');
  assert.strictEqual(gB.onlineEl.textContent, '線上 2 人');

  // 3. Player B sees Player A's glowing golden title!
  assert(gB.peers.WALK_A.root._goldTitleSp && gB.peers.WALK_A.root._goldTitleSp.userData.titleText === '排行榜第一名',
    'Player B must see Player A glowing golden leaderboard title in shared walk map');

  // 4. Both are near each other -> peer interaction bar shows & waving notifies Player B
  gA.step(0.05);
  assert(gA.nearPeer && gA.nearPeer.code === 'WALK_B', 'Player A should detect nearby Player B');
  assert.strictEqual(gA.peerBar.style.display, 'flex', 'Nearby peer bar must appear when close to another walker');
  gA.wavePeer('hi');
  await new Promise(r => setTimeout(r, 10));
  assert(cB.toasts.some(m => m.includes('玩家A') && m.includes('打招呼')), 'Waving must notify Player B in shared walk map');

  // 5. Player B leaves -> Player A sees online count return to 1 & peer removed
  gB.close(false);
  await new Promise(r => setTimeout(r, 10));
  assert.strictEqual(Object.keys(gA.peers).length, 0, 'Leaving must remove Player B from Player A scene');
  assert.strictEqual(gA.onlineEl.textContent, '線上 1 人');

  gA.close(false);

  // 6. Stroller & Box cart mutual rendering on grass (reproducing dog-in-stroller + frog-in-box!)
  const gStroller = new cA.ctx.PetPlay._Game(cA.petId, { sp: 'dog', stroller: true, model: 'stroller', go: ['下推車', '上推車'] });
  gStroller.ui(); gStroller.begin('grass');
  const gBox = new cB.ctx.PetPlay._Game(cB.petId, { sp: 'frog', stroller: true, model: 'box', go: ['出箱子', '回箱子'] });
  gBox.ui(); gBox.begin('grass');
  await new Promise(r => setTimeout(r, 30));

  const peerBSeenByA = gStroller.peers.WALK_B;
  const peerASeenByB = gBox.peers.WALK_A;
  assert(peerBSeenByA && peerBSeenByA.cart && peerBSeenByA.cart.userData.kind === 'box', 'Player A must see Player B box cart');
  assert(peerASeenByB && peerASeenByB.cart && peerASeenByB.cart.userData.kind === 'stroller', 'Player B must see Player A stroller');
  assert(peerBSeenByA.owner && peerBSeenByA.owner.position.z < -0.5, 'Peer B owner must stand behind cart handles, not overlapping frog');
  assert(peerASeenByB.owner && peerASeenByB.owner.position.z < -0.5, 'Peer A owner must stand behind stroller handles, not under dog');
  assert.strictEqual(peerBSeenByA.petInCart, true, 'Peer B frog must sit inside cart');
  assert.strictEqual(peerBSeenByA.pet.parent, peerBSeenByA.root, 'Peer B frog must be parented to peer rig when inCart');
  assert.strictEqual(peerBSeenByA.petShadow.visible, false, 'Peer B pet ground shadow must hide while riding inside cart');
  assert.strictEqual(peerASeenByB.petInCart, true, 'Peer A dog must sit inside stroller');
  assert.strictEqual(peerASeenByB.pet.parent, peerASeenByB.root, 'Peer A dog must be parented to peer rig when inCart');

  // Toggle frog out of box -> Player A sees frog on ground with shadow visible
  gBox.toggleCart();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(peerBSeenByA.petInCart, false, 'After 出箱子, Peer B frog must leave cart on Player A screen');
  assert.strictEqual(peerBSeenByA.pet.parent, gStroller.scene, 'After 出箱子, Peer B frog must be placed in world scene');
  assert.strictEqual(peerBSeenByA.petShadow.visible, true, 'After 出箱子, Peer B frog shadow must reappear');

  // Toggle frog back into box -> Player A sees frog back inside box
  gBox.toggleCart();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(peerBSeenByA.petInCart, true, 'After 回箱子, Peer B frog must return inside cart');
  assert.strictEqual(peerBSeenByA.pet.parent, peerBSeenByA.root);

  gStroller.close(false); gBox.close(false);
  console.log('PASS: pet-play-shared-multiplayer (shared walk map visibility, stroller/box carts, pets, gold titles, nearby wave/chat/friend, clean leave)');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
