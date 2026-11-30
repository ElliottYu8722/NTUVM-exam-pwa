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
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    clientWidth: 320, clientHeight: 240, isConnected: true,
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 320, height: 240 }; }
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
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; },
    lerp(v, a) { this.x += (v.x - this.x) * a; this.y += (v.y - this.y) * a; this.z += (v.z - this.z) * a; return this; }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    clone() { return makeNode3D(this.kind, this.geo, this.mat); },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    lookAt() {}, updateMatrixWorld() {}, getWorldPosition(v) { return v.copy(this.position); }
  };
}
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Box3 {
    constructor() { this.min = makeVec(-0.5, 0, -0.5); this.max = makeVec(0.5, 1, 0.5); }
    setFromObject() { return this; }
    getSize(v) { return v.set(1, 1, 1); }
    getCenter(v) { return v.set(0, 0.5, 0); }
  }
  class Color { constructor(c) { this.c = c; } set() {} setHSL() {} }
  class Fog { constructor() {} }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor() { this.type = 'ShapeGeometry'; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); this.quaternion = { copy() {} }; }
    updateProjectionMatrix() {}
    lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } set() {} setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1, color: new Color(0xffffff) }, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Box3, Color, Fog,
    DataTexture, CanvasTexture, Shape, ShapeGeometry, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), RingGeometry: Geo('Ring'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), DodecahedronGeometry: Geo('Dodecahedron'),
    IcosahedronGeometry: Geo('Icosahedron'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, SpriteMaterial: Mat,
    RepeatWrapping: 1, RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb'
  };
}

(async function run() {
  const T = createThreeMock();
  const doc = {
    readyState: 'loading',
    head: makeEl('head'),
    body: makeEl('body'),
    addEventListener() {},
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({ fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '', measureText: () => ({ width: 80 }), fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, closePath() {}, fill() {}, stroke() {}, fillText() {}, drawImage() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {} });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null })
  };

  const ctx = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document: doc,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
  ctx.Pet3D._setThree(T);
  // Override loadThree to resolve immediately with mock T
  ctx.Pet3D.loadThree = () => Promise.resolve(T);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-avatar.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  const S = ctx.PetCore.newState();
  ctx.PetCore.createOwner(S, 'Zoomer');
  const p = ctx.PetCore.adopt(S, 'shiba', '柴柴', 100, Date.now()).pet;
  ctx.PetUI = { state: () => S, toast() {}, open() {}, close() {} };
  ctx.PetStore = { save() {} };

  // 1. Pet3D Stage zoom
  const stageSlot = makeEl('div');
  const stage = await ctx.Pet3D.mount(stageSlot);
  stage.setPet(p);
  stage.stepCam(5);
  const z0 = stage.cam.position.z;
  stage.setZoom(0.5);
  stage.stepCam(5);
  const zIn = stage.cam.position.z;
  stage.setZoom(1.6);
  stage.stepCam(5);
  const zOut = stage.cam.position.z;
  assert(zIn < z0 - 1.0 && zOut > z0 + 1.0, `Stage zoom should move camera closer/farther (in=${zIn}, base=${z0}, out=${zOut})`);
  stage.dispose();

  // 2. PetRoom zoom in normal room mode
  ctx.PetRoom.start(p.id);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = ctx.PetRoom.current();
  assert(room.zoomVal() > 0, 'Room mode zoomVal should be enabled (non-zero)');
  room.zoomTo(2.4);
  for (let i = 0; i < 40; i++) room.step(0.05);
  const rDistIn = Math.hypot(room.cam.position.x - room.me.root.position.x, room.cam.position.z - room.me.root.position.z);
  room.zoomTo(9.0);
  for (let i = 0; i < 40; i++) room.step(0.05);
  const rDistOut = Math.hypot(room.cam.position.x - room.me.root.position.x, room.cam.position.z - room.me.root.position.z);
  assert(rDistOut > rDistIn + 2.5, `Room zoom should move camera closer/farther (in=${rDistIn}, out=${rDistOut})`);
  room.close();

  // 3. PetLobby zoom
  ctx.PetLobby.start([p.id]);
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const lobby = ctx.PetLobby.current();
  lobby.setZoom(0.5);
  for (let i = 0; i < 40; i++) lobby.step(0.05);
  const lDistIn = Math.hypot(lobby.cam.position.x - lobby.me.root.position.x, lobby.cam.position.z - lobby.me.root.position.z);
  lobby.setZoom(1.8);
  for (let i = 0; i < 40; i++) lobby.step(0.05);
  const lDistOut = Math.hypot(lobby.cam.position.x - lobby.me.root.position.x, lobby.cam.position.z - lobby.me.root.position.z);
  assert(lDistOut > lDistIn + 4.0, `Lobby zoom should move camera closer/farther (in=${lDistIn}, out=${lDistOut})`);
  lobby.close();

  // 4. PetPlay zoom
  const game = new ctx.PetPlay._Game(p.id, { sp: 'dog' });
  game.ui();
  game.begin('grass');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  game.setZoom(0.5);
  for (let i = 0; i < 40; i++) game.step(0.05);
  const pDistIn = Math.hypot(game.cam.position.x - game.ctl.position.x, game.cam.position.z - game.ctl.position.z);
  game.setZoom(1.7);
  for (let i = 0; i < 40; i++) game.step(0.05);
  const pDistOut = Math.hypot(game.cam.position.x - game.ctl.position.x, game.cam.position.z - game.ctl.position.z);
  assert(pDistOut > pDistIn + 3.0, `Play zoom should move camera closer/farther (in=${pDistIn}, out=${pDistOut})`);
  game.close(false);

  // 5. PetAvatar preview & previewPet zoom API
  const avBox = makeEl('div');
  const avPrev = await ctx.PetAvatar.preview(avBox, S.owner.look);
  assert(typeof avPrev.setZoom === 'function', 'PetAvatar.preview should expose setZoom');
  avPrev.setZoom(0.6); avPrev.setZoom(1.5);
  avPrev.dispose();

  const petBox = makeEl('div');
  const petPrev = await ctx.PetAvatar.previewPet(petBox, 'shiba');
  assert(typeof petPrev.setZoom === 'function', 'PetAvatar.previewPet should expose setZoom');
  petPrev.setZoom(0.6); petPrev.setZoom(1.5);
  petPrev.dispose();

  console.log('PASS: 3D zoom in/out tests passed across all 5 modules (Stage, Room, Lobby, Play, Avatar Preview)');
})().catch((e) => { console.error(e); process.exit(1); });
