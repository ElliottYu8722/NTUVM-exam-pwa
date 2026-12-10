'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    clientWidth: 1024, clientHeight: 768, isConnected: true,
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; }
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
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1, color: { setHSL() {} } }, userData: {}, parent: null,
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
  class InstancedMesh {
    constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false }; o.setMatrixAt = () => {}; o.setColorAt = () => {}; return o; }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set() {} setHSL() {} }
  class Fog { constructor(c, n, f) { this.c = c; this.near = n; this.far = f; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor() { this.type = 'ShapeGeometry'; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); }
    updateProjectionMatrix() {} lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i }); } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1, color: new Color(0xffffff) }, o || {}); };
  return {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector3, Color, Fog, DataTexture, CanvasTexture, Shape, ShapeGeometry,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'), RingGeometry: Geo('Ring'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), DodecahedronGeometry: Geo('Dodecahedron'),
    IcosahedronGeometry: Geo('Icosahedron'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat,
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
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1,
          fillRect() {}, beginPath() {}, arc() {}, moveTo() {}, lineTo() {}, closePath() {},
          fill() {}, stroke() {}, drawImage() {}, clearRect() {}, save() {}, restore() {}, translate() {}, rotate() {}
        });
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
  ctx.Pet3D.loadThree = () => Promise.resolve(T);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), ctx);

  const S = ctx.PetCore.newState();
  ctx.PetCore.createOwner(S, 'Walker');
  const p = ctx.PetCore.adopt(S, 'shiba', '柴柴', 120, Date.now()).pet;
  ctx.PetUI = { state: () => S, toast() {}, open() {}, close() {} };
  ctx.PetStore = { save() {} };

  assert(ctx.PetPlay.MAPR >= 90, `Expected expanded MAPR >= 90, got ${ctx.PetPlay.MAPR}`);
  assert(ctx.PetPlay.LIMIT >= 88, `Expected expanded LIMIT >= 88, got ${ctx.PetPlay.LIMIT}`);

  const expectedLandmarks = {
    grass: ['windmill', 'barn', 'gazebo', 'picnic', 'pond', 'bridge', 'signpost'],
    forest: ['cabin', 'camp', 'watchtower', 'gazebo', 'pond', 'bridge', 'signpost'],
    park: ['fountain', 'agility', 'kiosk', 'playground', 'gazebo', 'picnic', 'pond', 'bridge', 'signpost']
  };

  for (const sceneId of ['grass', 'forest', 'park']) {
    const game = new ctx.PetPlay._Game(p.id, { sp: 'dog' });
    game.ui();
    game.begin(sceneId);
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const w = game.world;
    assert(w && Array.isArray(w.landmarks), `${sceneId}: world.landmarks should be defined`);
    const kinds = new Set(w.landmarks.map((l) => l.kind));
    for (const k of expectedLandmarks[sceneId]) {
      assert(kinds.has(k), `${sceneId}: missing expected landmark '${k}'`);
    }

    // Verify camera far plane covers expanded world
    assert(game.cam.far >= 300, `${sceneId}: camera far plane should be >= 300 (got ${game.cam.far})`);

    // Verify spawn point is clear of obstacles
    const sp = game.rig.position;
    for (const ob of w.obstacles) {
      const d = Math.hypot(sp.x - ob.x, sp.z - ob.z);
      assert(d >= ob.r + 0.5, `${sceneId}: spawn (${sp.x},${sp.z}) overlaps obstacle ${ob.kind} at (${ob.x},${ob.z})`);
    }

    // Verify pet can walk far beyond old 51.5 limit (e.g. x=78) and clamps cleanly at LIMIT
    game.ctl.position.set(78, 0, 0);
    game.collide(game.ctl, 0.5);
    assert(game.ctl.position.x >= 70, `${sceneId}: should allow exploring up to x~78 (got ${game.ctl.position.x})`);
    game.ctl.position.set(150, 0, 0);
    game.collide(game.ctl, 0.5);
    assert(Math.hypot(game.ctl.position.x, game.ctl.position.z) <= ctx.PetPlay.LIMIT + 0.01, `${sceneId}: should clamp at LIMIT`);

    // Run animated frames & toggle minimap
    game.mapToggle();
    for (let i = 0; i < 20; i++) game.step(0.08);
    game.close(false);
  }

  console.log('PASS: expanded walk maps (grass/forest/park) bounds, facilities, landmarks & minimap tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
