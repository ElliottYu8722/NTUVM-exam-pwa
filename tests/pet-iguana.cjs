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
    tagName: tag.toUpperCase(), id: '', className: '', title: '', value: '',
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    classList: makeClassList(),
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
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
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
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1), quaternion: { copy() {} }, material: mat || { color: { set() {} } },
    userData: {}, parent: null,
    add(c) { if (c) { c.parent = this; this.children.push(c); } return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    lookAt() {}, getWorldPosition(v) { return v.copy(this.position); }
  };
}
function collectNodes(root, out = []) {
  out.push(root);
  (root.children || []).forEach((c) => collectNodes(c, out));
  return out;
}

(async function run() {
  const makeCanvas = () => ({
    width: 0, height: 0,
    getContext: () => ({
      fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
      fillRect() {}, strokeRect() {}, fillText() {}, strokeText() {},
      beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {},
      createLinearGradient: () => ({ addColorStop() {} })
    })
  });
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => (tag === 'canvas' ? makeCanvas() : makeEl(tag)),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor() { return makeNode3D('Light'); } }
  class DirectionalLight { constructor() { return makeNode3D('Light'); } }
  class PointLight { constructor() { return makeNode3D('Light'); } }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector2, Vector3, Color, CanvasTexture, DataTexture, Shape,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight,
    SphereGeometry: Geo('Sphere'), BoxGeometry: Geo('Box'), CylinderGeometry: Geo('Cylinder'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), PlaneGeometry: Geo('Plane'),
    CircleGeometry: Geo('Circle'), ShapeGeometry: Geo('Shape'), OctahedronGeometry: Geo('Octahedron'),
    DodecahedronGeometry: Geo('Dodecahedron'), IcosahedronGeometry: Geo('Icosahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };

  const state = { v: 1, owner: null, coins: 500, pets: [], stats: {}, ach: {}, friends: [], studyLog: [] };
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, THREE: T,
    document, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, navigator: {},
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage: win.localStorage, navigator: win.navigator, THREE: T, console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);

  // 1. Verify PetCore registration for Green Iguana (綠鬣蜥)
  const C = win.PetCore;
  const igBreed = C.breed('iguana');
  assert(igBreed && igBreed.name === '綠鬣蜥' && igBreed.sp === 'iguana', 'Green Iguana must be registered in BREEDS');
  assert(C.EXOTIC_SP.includes('iguana'), 'iguana must be in EXOTIC_SP');
  assert.strictEqual(C.adoptGroupOf(igBreed), 'exotic', 'iguana must group under exotic (特寵)');
  assert.strictEqual(C.feedStyle({ breedId: 'iguana' }), 'dish', 'Green Iguana herbivore diet must use dish feed style');
  assert(C.TOYS.uvb.sp.includes('iguana'), 'Green Iguana must support UVB 曬背燈');
  const igFood = C.food({ breedId: 'iguana' });
  assert(igFood.meal.includes('草食') && igFood.canned.includes('蔬果'), 'Green Iguana food must be herbivorous');
  const igSnacks = C.snackList({ breedId: 'iguana' });
  assert(igSnacks.length === 4 && igSnacks.some((s) => s.name === '地瓜葉') && igSnacks.some((s) => s.name === '扶桑花'), 'Green Iguana snacks must include leafy greens & hibiscus');
  assert(C.trickOk({ breedId: 'iguana' }, 'nails') && C.trickOk({ breedId: 'iguana' }, 'spin'), 'Green Iguana must support nails & spin tricks');
  const igGear = C.gearSet({ breedId: 'iguana' });
  assert(igGear.base && igGear.harness && igGear.stroller, 'Green Iguana must have base box, harness, and terrarium stroller');

  // Adopt Green Iguana
  C.createOwner(state, '小綠', { g: 'f' });
  const ad = C.adopt(state, 'iguana', '阿綠', 0, Date.now());
  assert.strictEqual(ad.ok, true, 'Adopting Green Iguana must succeed');

  // 2. Verify 3D Green Iguana anatomy + all allSp outfits
  win.Pet3D._setThree(T);
  const I = win.Pet3D._i();
  const petObj = I.buildPet(ad.pet, 1);
  assert(petObj && petObj.userData && petObj.userData.iguana === true && petObj.userData.reptile === true, '3D model must flag iguana & reptile');
  assert.strictEqual(petObj.userData.legs.length, 4, 'Green Iguana must have 4 splayed legs');
  const allNodes = collectNodes(petObj);
  const crests = allNodes.filter((n) => n.userData && n.userData.part === 'iguana_crest');
  const dewlaps = allNodes.filter((n) => n.userData && n.userData.part === 'iguana_dewlap');
  const subtymp = allNodes.filter((n) => n.userData && n.userData.part === 'iguana_subtympanic');
  const tailSegs = allNodes.filter((n) => n.userData && n.userData.part === 'iguana_tail');
  assert(crests.length >= 10, 'Green Iguana must have dorsal + nuchal crest spines, got ' + crests.length);
  assert(dewlaps.length >= 4, 'Green Iguana must have throat dewlap + serrated spikes, got ' + dewlaps.length);
  assert(subtymp.length >= 4, 'Green Iguana must have bilateral subtympanic cheek scales, got ' + subtymp.length);
  assert.strictEqual(tailSegs.length, 5, 'Green Iguana must have 5-segment banded whip tail');

  // Verify every allSp outfit builds cleanly on Green Iguana
  const allSpOutfits = Object.keys(C.CLOTHES || {}).filter((id) => C.CLOTHES[id] && C.CLOTHES[id].allSp);
  assert(allSpOutfits.length >= 10, 'Expected >=10 allSp outfits, got ' + allSpOutfits.length);
  allSpOutfits.forEach((oid) => {
    const dressed = I.buildPet(Object.assign({}, ad.pet, { wear: oid }), 1);
    assert(dressed && dressed.userData && dressed.userData.iguana, 'Outfit ' + oid + ' must build cleanly on Green Iguana');
  });

  // 3. Verify pet-play.js & pet-ui.js include iguana
  const playSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8');
  const uiSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8');
  assert(/iguana\s*:/.test(playSrc), 'pet-play.js SPF must include iguana');
  assert(/iguana\s*:\s*'鬣蜥'/.test(uiSrc), 'pet-ui.js exSub must include iguana: 鬣蜥');

  console.log('PASS: Exotic pet Green Iguana (綠鬣蜥) core, herbivore care, 3D anatomy (crest/dewlap/subtympanic/tail) & all outfits tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-iguana.cjs', e);
  process.exit(1);
});
