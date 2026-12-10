'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function loadThreeMock() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    length() { return Math.hypot(this.x, this.y, this.z); }
    normalize() { const l = this.length() || 1; this.x /= l; this.y /= l; this.z /= l; return this; }
  }
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) { this.x = x; this.y = y; return this; }
  }
  class Euler {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; this.order = 'XYZ'; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  class Quaternion { copy() { return this; } }
  class Color {
    constructor(c) { this.c = c; }
    set(c) { this.c = c; return this; }
    setHex(h) { this.c = h; return this; }
    setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }
  }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.quaternion = new Quaternion();
      this.children = [];
      this.parent = null;
      this.visible = true;
      this.userData = {};
      this.matrix = {};
    }
    add(...objs) {
      objs.forEach((o) => {
        if (!o) return;
        if (o.parent && o.parent.remove) o.parent.remove(o);
        o.parent = this;
        this.children.push(o);
      });
      return this;
    }
    remove(o) {
      const idx = this.children.indexOf(o);
      if (idx >= 0) { this.children.splice(idx, 1); o.parent = null; }
      return this;
    }
    lookAt() {}
    updateMatrix() {}
    getWorldPosition(v) { v.copy(this.position); return v; }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(v) { this.position.x += v; return this; }
    translateY(v) { this.position.y += v; return this; }
    translateZ(v) { this.position.z += v; return this; }
    clone() {
      const c = new Object3D();
      c.position.copy(this.position);
      c.scale.copy(this.scale);
      return c;
    }
  }
  class Group extends Object3D {}
  class Scene extends Object3D { constructor() { super(); this.background = null; this.fog = null; } }
  class Geo {
    constructor(...args) { this.args = args; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
  }
  class Mat {
    constructor(o = {}) {
      Object.assign(this, o);
      this.color = new Color(o.color || '#ffffff');
    }
  }
  class Mesh extends Object3D {
    constructor(geo, mat) { super(); this.geometry = geo; this.material = mat || new Mat(); }
  }
  class InstancedMesh extends Mesh {
    constructor(geo, mat, count) { super(geo, mat); this.count = count; this.instanceMatrix = { needsUpdate: false }; this.instanceColor = { needsUpdate: false }; }
    setMatrixAt() {}
    setColorAt() {}
  }
  class Sprite extends Object3D {
    constructor(mat) { super(); this.material = mat || new Mat(); }
  }
  class PerspectiveCamera extends Object3D {
    constructor(fov, aspect, near, far) { super(); this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; }
    updateProjectionMatrix() {}
  }
  class Light extends Object3D {
    constructor(c, i) { super(); this.color = new Color(c); this.intensity = i || 1; }
  }
  class WebGLRenderer {
    constructor() { this.domElement = { style: {}, addEventListener() {}, remove() {} }; }
    setPixelRatio() {}
    setSize() {}
    render() {}
    dispose() {}
    forceContextLoss() {}
  }
  class Shape {
    moveTo() {}
    bezierCurveTo() {}
  }
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 99 }; }
    set() {}
    setFromCamera() {}
    intersectObject() { return []; }
  }
  return {
    DoubleSide: 2, BackSide: 1, RedFormat: 1, NearestFilter: 1,
    Vector3, Vector2, Euler, Quaternion, Color, Object3D, Group, Scene,
    Mesh, InstancedMesh, Sprite, PerspectiveCamera, WebGLRenderer, Shape, Raycaster,
    BoxGeometry: Geo, SphereGeometry: Geo, CylinderGeometry: Geo, ConeGeometry: Geo,
    PlaneGeometry: Geo, CircleGeometry: Geo, RingGeometry: Geo, TorusGeometry: Geo,
    CapsuleGeometry: Geo, DodecahedronGeometry: Geo, ShapeGeometry: Geo,
    MeshToonMaterial: Mat, MeshBasicMaterial: Mat, MeshStandardMaterial: Mat,
    SpriteMaterial: Mat, CanvasTexture: class { constructor() { this.needsUpdate = false; } },
    DataTexture: class { constructor() { this.needsUpdate = false; } },
    HemisphereLight: Light, DirectionalLight: Light, PointLight: Light, AmbientLight: Light,
    Fog: class { constructor(c, n, f) { this.c = c; this.n = n; this.f = f; } }
  };
}

function makeFakeDom() {
  const fakeCtx2d = {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: '', textBaseline: '',
    measureText: (t) => ({ width: String(t || '').length * 10 }),
    fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {},
    quadraticCurveTo() {}, closePath() {}, fill() {}, stroke() {}, fillText() {}, clearRect() {},
    save() {}, restore() {}, translate() {}, scale() {}, rotate() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} })
  };
  function makeEl(tag) {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      style: {},
      children: [],
      childNodes: [],
      attrs: {},
      listeners: {},
      textContent: '',
      value: '',
      width: 300,
      height: 150,
      parentNode: null,
      classList: { add() {}, remove() {}, contains() { return false; } },
      appendChild(ch) {
        if (!ch) return ch;
        ch.parentNode = this;
        this.children.push(ch);
        this.childNodes.push(ch);
        return ch;
      },
      insertBefore(ch, ref) {
        if (!ch) return ch;
        ch.parentNode = this;
        const idx = this.children.indexOf(ref);
        if (idx >= 0) { this.children.splice(idx, 0, ch); this.childNodes.splice(idx, 0, ch); }
        else { this.children.push(ch); this.childNodes.push(ch); }
        return ch;
      },
      removeChild(ch) {
        const i = this.children.indexOf(ch);
        if (i >= 0) this.children.splice(i, 1);
        const j = this.childNodes.indexOf(ch);
        if (j >= 0) this.childNodes.splice(j, 1);
        return ch;
      },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] || null; },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      removeEventListener() {},
      dispatch(ev, payload) {
        const e = Object.assign({ stopPropagation() {}, preventDefault() {}, target: this }, payload || {});
        (this.listeners[ev] || []).forEach((fn) => fn(e));
        if (ev === 'click' && typeof this.onclick === 'function') this.onclick(e);
      },
      contains(t) {
        if (t === this) return true;
        return this.children.some((c) => c.contains && c.contains(t));
      },
      getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }),
      getContext: () => fakeCtx2d
    };
    Object.defineProperty(el, 'firstChild', { get() { return this.childNodes[0] || null; } });
    return el;
  }
  const body = makeEl('body');
  const head = makeEl('head');
  return {
    readyState: 'complete',
    hidden: false,
    body,
    head,
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null, remove() { if (this.parentNode) this.parentNode.removeChild(this); } }),
    getElementById: () => null,
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {}
  };
}

// Shared in-memory Firestore mock supporting set({merge:true}), update(dottedPath), FieldValue.delete(), onSnapshot
function createMockFirestore() {
  const DELETE_SENTINEL = { __delete__: true };
  const store = {};
  const listeners = {};

  function deepMerge(target, src) {
    const out = Object.assign({}, target || {});
    Object.keys(src || {}).forEach((k) => {
      const v = src[k];
      if (v === DELETE_SENTINEL) {
        delete out[k];
      } else if (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k])) {
        out[k] = deepMerge(out[k], v);
      } else {
        out[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
      }
    });
    return out;
  }

  function applyDotted(target, patch) {
    const out = JSON.parse(JSON.stringify(target || {}));
    Object.keys(patch || {}).forEach((k) => {
      const val = patch[k];
      const parts = k.split('.');
      let cur = out;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!cur[parts[i]] || typeof cur[parts[i]] !== 'object') cur[parts[i]] = {};
        cur = cur[parts[i]];
      }
      const last = parts[parts.length - 1];
      if (val === DELETE_SENTINEL) delete cur[last];
      else cur[last] = val && typeof val === 'object' ? JSON.parse(JSON.stringify(val)) : val;
    });
    return out;
  }

  function notify(key) {
    const doc = store[key];
    const snap = {
      exists: !!doc,
      id: key.split('/')[1],
      data: () => (doc ? JSON.parse(JSON.stringify(doc)) : undefined)
    };
    (listeners[key] || []).slice().forEach((fn) => fn(snap));
  }

  const db = {
    _store: store,
    collection(col) {
      return {
        doc(id) {
          const key = col + '/' + id;
          return {
            get() {
              const doc = store[key];
              return Promise.resolve({ exists: !!doc, id, data: () => (doc ? JSON.parse(JSON.stringify(doc)) : undefined) });
            },
            set(data, opts) {
              store[key] = opts && opts.merge ? deepMerge(store[key], data) : JSON.parse(JSON.stringify(data));
              notify(key);
              return Promise.resolve();
            },
            update(patch) {
              if (!store[key]) return Promise.reject(new Error('not-found'));
              store[key] = applyDotted(store[key], patch);
              notify(key);
              return Promise.resolve();
            },
            delete() {
              delete store[key];
              notify(key);
              return Promise.resolve();
            },
            onSnapshot(cb) {
              (listeners[key] = listeners[key] || []).push(cb);
              notify(key);
              return function unsub() {
                const arr = listeners[key] || [];
                const idx = arr.indexOf(cb);
                if (idx >= 0) arr.splice(idx, 1);
              };
            }
          };
        }
      };
    }
  };
  const firebase = { firestore: { FieldValue: { delete: () => DELETE_SENTINEL } } };
  return { db, firebase };
}

function createEnv(sharedCloud, ownerName, friendCode) {
  const THREE = loadThreeMock();
  const document = makeFakeDom();
  const storage = {};
  const toasts = [];
  const chatsOpened = [];
  const timers = [];
  const ctx = {
    console, Math, Date, Array, Object, Number, String, Boolean, Promise, Set, Map, Uint8Array, Float32Array, JSON,
    innerWidth: 1000, innerHeight: 800, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 0, cancelAnimationFrame() {},
    setTimeout: (fn, ms) => { const id = setTimeout(fn, ms); timers.push(['to', id]); return id; },
    clearTimeout,
    setInterval: (fn, ms) => { const id = setInterval(fn, ms); timers.push(['iv', id]); return id; },
    clearInterval,
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); },
      removeItem: (k) => { delete storage[k]; }
    },
    document,
    db: sharedCloud ? sharedCloud.db : null,
    firebase: sharedCloud ? sharedCloud.firebase : null
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  ['pet-core.js', 'pet-3d.js', 'pet-avatar.js', 'pet-play.js', 'pet-lobby.js', 'pet-room.js'].forEach((f) => {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  });

  ctx.Pet3D._setThree(THREE);
  ctx.Pet3D.loadThree = () => Promise.resolve(THREE);

  const S = ctx.PetCore.newState();
  ctx.PetCore.createOwner(S, ownerName);
  S.owner.friendCode = friendCode;
  S.owner.level = 6;
  S.coins = 1000;

  ctx.PetUI = {
    state: () => S,
    toast: (m) => toasts.push(String(m)),
    close() {},
    open() {},
    save() {}
  };
  ctx.PetStore = { save() {} };
  ctx.PetSocial = {
    openChat: (code, name) => chatsOpened.push({ code, name }),
    closeChat() {},
    joinLobby: () => () => {},
    setPresence() {},
    leaveLobby() {}
  };

  function cleanup() {
    timers.forEach(([k, id]) => { if (k === 'iv') clearInterval(id); else clearTimeout(id); });
  }
  return { ctx, THREE, S, toasts, chatsOpened, cleanup };
}

(async function run() {
  /* =========================================================
   * 1. Wild Squirrels in 椰林大廳 + 公園 / 草地 / 森林
   * ========================================================= */
  {
    const env = createEnv(null, '松鼠觀察員', 'SQTEST01');
    const { ctx, S } = env;
    const p1 = ctx.PetCore.adopt(S, 'shiba', '柴柴', 365, 1000).pet;

    assert.strictEqual(typeof ctx.Pet3D.createWildSquirrels, 'function', 'Pet3D.createWildSquirrels should be exported');
    assert.strictEqual(typeof ctx.Pet3D._i().createWildSquirrels, 'function', 'Pet3D._i().createWildSquirrels should be exported');

    // 1a. 椰林大廳
    ctx.PetLobby.start([p1.id]);
    await new Promise((r) => setTimeout(r, 15));
    const lobby = ctx.PetLobby.current();
    assert(lobby && lobby.world, 'Lobby world should initialize');
    assert(lobby.world.squirrelSys && Array.isArray(lobby.world.squirrels), 'Lobby should have squirrelSys & squirrels');
    assert(lobby.world.squirrels.length >= 6, 'Lobby should have multiple wild squirrels, got ' + lobby.world.squirrels.length);
    const seenStates = new Set();
    let maxClimbY = 0;
    let sawAcorn = false;
    for (let i = 0; i < 120; i++) {
      lobby.world.update(i * 0.1, 0.1);
      lobby.world.squirrels.forEach((sq) => {
        seenStates.add(sq.state);
        if (sq.group.position.y > maxClimbY) maxClimbY = sq.group.position.y;
        if (sq.group.userData.acorn && sq.group.userData.acorn.visible) sawAcorn = true;
      });
    }
    assert(seenStates.has('scamper'), 'Lobby squirrels should scamper');
    assert(seenStates.has('nibble'), 'Lobby squirrels should nibble acorns');
    assert(sawAcorn, 'Nibbling squirrel should display acorn prop');
    assert(maxClimbY > 0.5, 'Lobby squirrels should climb palm/side tree trunks, maxY=' + maxClimbY);

    // Hiding birds should NOT hide squirrels
    lobby.setBirdsHidden(true);
    assert.strictEqual(lobby.world.squirrelSys.isVisible(), true, 'Hiding birds must not hide squirrels');
    lobby.close();

    // 1b. 公園 / 草地 / 森林
    for (const sceneId of ['park', 'grass', 'forest']) {
      const game = new ctx.PetPlay._Game(p1.id, { sp: 'dog' });
      game.ui();
      game.begin(sceneId);
      await new Promise((r) => setTimeout(r, 15));
      assert(game.world && game.world.squirrelSys, `${sceneId} should have squirrelSys`);
      assert(game.world.squirrels.length >= 7, `${sceneId} should have >=7 squirrels, got ${game.world.squirrels.length}`);
      let climbed = false;
      let nibbled = false;
      for (let i = 0; i < 80; i++) {
        game.world.update(i * 0.1, 0.1);
        game.world.squirrels.forEach((sq) => {
          if (sq.group.position.y > 0.5) climbed = true;
          if (sq.state === 'nibble' && sq.group.userData.acorn && sq.group.userData.acorn.visible) nibbled = true;
        });
      }
      assert(climbed, `${sceneId} squirrels should climb trees`);
      assert(nibbled, `${sceneId} squirrels should nibble acorns`);
      if (game.teardown) game.teardown();
    }
    env.cleanup();
    console.log('PASS [1/3]: Wild squirrels active in 椰林大廳, 公園, 草地, 森林');
  }

  /* =========================================================
   * 2. Room Live Mutual Visibility & Interaction (Owner <-> Visitor)
   * ========================================================= */
  {
    const cloud = createMockFirestore();
    const hostEnv = createEnv(cloud, '屋主小王', 'HOST1111');
    const visEnv = createEnv(cloud, '訪客小美', 'VISI2222');

    const hPet1 = hostEnv.ctx.PetCore.adopt(hostEnv.S, 'shiba', '阿柴', 365, 1000).pet;
    const hPet2 = hostEnv.ctx.PetCore.adopt(hostEnv.S, 'orange', '橘子', 365, 2000).pet;
    visEnv.ctx.PetCore.adopt(visEnv.S, 'corgi', '短腿', 365, 3000);

    // Owner opens My Room
    hostEnv.ctx.PetRoom.start(hPet1.id);
    await new Promise((r) => setTimeout(r, 20));
    const hostRoom = hostEnv.ctx.PetRoom.current();
    assert(hostRoom && hostRoom.state === 'play', 'Host room should open');
    assert.strictEqual(hostRoom.hasLivePeers(), false, 'Initially no visitors');
    assert.strictEqual(hostRoom.greetBtn.style.display, 'none', 'Owner greetBtn hidden when alone');

    // Verify Firestore doc has NO top-level ts (won't pollute petLobby joinLobby query)
    const liveDoc = cloud.db._store['petLobby/ROOM_HOST1111'];
    assert(liveDoc && liveDoc.members && liveDoc.members.HOST1111, 'Host presence should be written to petLobby/ROOM_HOST1111');
    assert.strictEqual(liveDoc.ts, undefined, 'Room live doc must NOT set top-level ts');

    // Visitor visits Owner's Room while Owner is inside
    visEnv.ctx.PetRoom.visit({
      code: 'HOST1111',
      name: '屋主小王',
      look: hostEnv.S.owner.look,
      pets: [
        { id: hPet1.id, name: hPet1.name, breedId: hPet1.breedId, bcs: 5, muscle: 0 },
        { id: hPet2.id, name: hPet2.name, breedId: hPet2.breedId, bcs: 5, muscle: 0 }
      ]
    });
    await new Promise((r) => setTimeout(r, 25));
    const visRoom = visEnv.ctx.PetRoom.current();
    assert(visRoom && visRoom.state === 'play', 'Visitor room should open');

    // Mutual visibility check!
    assert.strictEqual(hostRoom.hasLivePeers(), true, 'Host must see visitor live in peers');
    assert(hostRoom.peers.VISI2222 && hostRoom.peers.VISI2222.root, 'Host must have 3D avatar for VISI2222');
    assert(hostRoom.titleEl.textContent.includes('1 位訪客在線'), 'Host title should show 1 visitor online: ' + hostRoom.titleEl.textContent);
    assert.strictEqual(hostRoom.greetBtn.style.display, '', 'Host greetBtn should become visible when visitor arrives');
    assert.strictEqual(hostRoom.byeBtn.style.display, '', 'Host byeBtn should become visible when visitor arrives');
    assert.strictEqual(hostRoom.chatBtn.style.display, '', 'Host chatBtn should become visible when visitor arrives');
    assert(hostEnv.toasts.some((t) => t.includes('訪客小美') && t.includes('拜訪')), 'Host should get visitor arrival toast');

    assert.strictEqual(visRoom.hostOnline, true, 'Visitor must detect host is live online');
    assert(visRoom.titleEl.textContent.includes('屋主在線'), 'Visitor title should show 屋主在線: ' + visRoom.titleEl.textContent);
    assert(visEnv.toasts.some((t) => t.includes('屋主小王') && t.includes('房間')), 'Visitor should get host-online toast');

    // Live movement sync: Host walks to (2.2, -1.0) -> Visitor sees hostChar move there
    hostRoom.me.root.position.set(2.2, 0, -1.0);
    hostRoom.pushRoomPresence(true);
    for (let i = 0; i < 40; i++) visRoom.step(0.05);
    assert(Math.hypot(visRoom.hostChar.root.position.x - 2.2, visRoom.hostChar.root.position.z - (-1.0)) < 0.25,
      'Visitor hostChar should follow live host position');

    // Live movement sync: Visitor walks to (-1.8, 1.5) -> Host sees visitor peer move there
    visRoom.me.root.position.set(-1.8, 0, 1.5);
    visRoom.pushRoomPresence(true);
    for (let i = 0; i < 40; i++) hostRoom.step(0.05);
    assert(Math.hypot(hostRoom.peers.VISI2222.root.position.x - (-1.8), hostRoom.peers.VISI2222.root.position.z - 1.5) < 0.25,
      'Host peer avatar should follow live visitor position');

    // Live interaction 1: Visitor greets Host -> Host sees wave, bubble, hearts & toast
    hostEnv.toasts.length = 0;
    visRoom.greetHost('hi');
    assert(hostRoom.peers.VISI2222.waveT > 0, 'Host should see visitor waving');
    assert(hostRoom.peers.VISI2222.bub, 'Host should see visitor speech bubble');
    assert(hostEnv.toasts.some((t) => t.includes('訪客小美') && t.includes('打招呼')), 'Host should receive visitor greet toast');

    // Live interaction 2: Host greets & waves Bye to Visitor -> Visitor sees real host wave & toast
    visEnv.toasts.length = 0;
    hostRoom.greetBtn.dispatch('click');
    assert(visRoom.hostWaveT > 0, 'Visitor should see real host waving back');
    assert(visEnv.toasts.some((t) => t.includes('屋主小王') && t.includes('打招呼')), 'Visitor should receive host greet toast');

    visEnv.toasts.length = 0;
    hostRoom.byeBtn.dispatch('click');
    assert(visEnv.toasts.some((t) => t.includes('屋主小王') && t.includes('掰掰')), 'Visitor should receive host bye toast');

    // Live interaction 3: Host clicks Chat button -> opens chat with visitor
    hostRoom.chatBtn.dispatch('click');
    assert.strictEqual(hostEnv.chatsOpened.length, 1);
    assert.strictEqual(hostEnv.chatsOpened[0].code, 'VISI2222');

    // Live interaction 4: Visitor pets Host's pet -> Host sees jump fx & toast
    hostEnv.toasts.length = 0;
    visRoom.petFriend(visRoom.pets[1]); // 橘子
    assert(hostRoom.fx && hostRoom.fx.target && hostRoom.fx.target.id === hPet2.id, 'Host should see jump fx on petted pet');
    assert(hostEnv.toasts.some((t) => t.includes('訪客小美') && t.includes('橘子')), 'Host should get petted toast');

    // Visitor leaves -> Host peer removed, buttons hidden
    hostEnv.toasts.length = 0;
    visRoom.close(true);
    await new Promise((r) => setTimeout(r, 15));
    assert.strictEqual(hostRoom.hasLivePeers(), false, 'Visitor should be removed after leaving');
    assert.strictEqual(hostRoom.greetBtn.style.display, 'none', 'Host greetBtn should hide after visitor leaves');
    assert(hostEnv.toasts.some((t) => t.includes('訪客小美') && t.includes('離開')), 'Host should get leave toast');

    hostRoom.close(true);
    hostEnv.cleanup();
    visEnv.cleanup();
    console.log('PASS [2/3]: Room live mutual visibility & interactions (Owner <-> Visitor) passed');
  }

  /* =========================================================
   * 3. Room Single-Pet Feeding Isolation & Bowl Clearance
   * ========================================================= */
  {
    const env = createEnv(null, '多寵飼主', 'FEED1234');
    const { ctx, S, toasts } = env;
    const p1 = ctx.PetCore.adopt(S, 'shiba', '柴柴', 365, 1000).pet;
    const p2 = ctx.PetCore.adopt(S, 'corgi', '柯基', 365, 2000).pet;
    const p3 = ctx.PetCore.adopt(S, 'orange', '橘貓', 365, 3000).pet;
    const p4 = ctx.PetCore.adopt(S, 'golden', '黃金', 365, 4000).pet;

    ctx.PetRoom.start(p2.id);
    await new Promise((r) => setTimeout(r, 20));
    const room = ctx.PetRoom.current();
    assert.strictEqual(room.pets.length, 4, 'All 4 land pets should be in room');

    // Let pets settle around player
    for (let i = 0; i < 60; i++) room.step(0.05);

    // Feed ONLY p2 (柯基)
    const happyBefore = S.pets.map((p) => p.happy);
    const mealsBefore = S.pets.map((p) => p.meals);
    toasts.length = 0;
    const feedRes = ctx.PetCore.feed(S, p2.id, 'meal', Date.now());
    room.doFeed(feedRes, 'kibble', null, p2.id);

    assert(room.feed && room.feed.target.id === p2.id && room.feed.targetId === p2.id, 'Feed must strictly bind to p2');
    assert(toasts.some((t) => t.includes('柯基')), 'Feed toast should explicitly name the fed pet: ' + toasts.join(' | '));

    // Only p2 stats rose
    assert.strictEqual(S.pets[0].meals, mealsBefore[0], 'p1 meals unchanged');
    assert.strictEqual(S.pets[1].meals, mealsBefore[1] + 1, 'p2 meals +1');
    assert.strictEqual(S.pets[2].meals, mealsBefore[2], 'p3 meals unchanged');
    assert.strictEqual(S.pets[3].meals, mealsBefore[3], 'p4 meals unchanged');
    assert(S.pets[1].happy > happyBefore[1], 'p2 happy increased');
    assert.strictEqual(S.pets[0].happy, happyBefore[0], 'p1 happy unchanged');
    assert.strictEqual(S.pets[2].happy, happyBefore[2], 'p3 happy unchanged');
    assert.strictEqual(S.pets[3].happy, happyBefore[3], 'p4 happy unchanged');

    // Step through eating animation
    for (let i = 0; i < 30; i++) {
      room.step(0.05);
      room.pets.forEach((e) => {
        if (e.id === p2.id) {
          assert.strictEqual(e._pact, 'eat', 'Only fed pet p2 should have eat action');
        } else {
          assert.notStrictEqual(e._pact, 'eat', `Non-fed pet ${e.name} must never have eat action`);
        }
      });
    }

    const bowlPos = room.feed.obj.position;
    const targetEntry = room.findEntry(p2.id);
    assert((targetEntry.ps.ek || 0) > 0.7, 'Fed pet p2 should have active eat pose ek');
    room.pets.forEach((e) => {
      if (e.id === p2.id) return;
      assert((e.ps.ek || 0) < 0.01, `Non-fed pet ${e.name} must have ek=0, got ${e.ps.ek}`);
      const dBowl = Math.hypot(e.g.position.x - bowlPos.x, e.g.position.z - bowlPos.z);
      const dTarget = Math.hypot(e.g.position.x - targetEntry.g.position.x, e.g.position.z - targetEntry.g.position.z);
      assert(dBowl >= 1.2, `Non-fed pet ${e.name} must stay clear of bowl (dBowl=${dBowl.toFixed(2)})`);
      assert(dTarget >= 1.0, `Non-fed pet ${e.name} must stay clear of eating pet (dTarget=${dTarget.toFixed(2)})`);
    });

    room.close(true);
    env.cleanup();
    console.log('PASS [3/3]: Room single-pet feeding isolation & bowl clearance passed');
  }

  console.log('ALL PASS: pet-squirrels-room-live-feed.cjs');
})().catch((err) => {
  console.error('FAIL:', err);
  process.exit(1);
});
