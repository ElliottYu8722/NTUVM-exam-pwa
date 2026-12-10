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
    appendChild(child) { if (child) { child.parentNode = this; this.children.push(child); } return child; },
    removeChild(child) {
      const i = this.children.indexOf(child);
      if (i >= 0) { this.children.splice(i, 1); child.parentNode = null; }
      return child;
    },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener(type, fn) { if (this.listeners[type]) this.listeners[type] = this.listeners[type].filter((f) => f !== fn); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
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
    kind, geo, geometry: geo, mat,
    visible: true,
    children: [],
    position: makeVec(0, 0, 0),
    rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: mat || { opacity: 1 },
    userData: {},
    parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; },
    rotateY() { return this; },
    rotateZ() { return this; },
    lookAt() {},
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class CanvasTexture { constructor() { this.wrapS = 0; this.wrapT = 0; this.repeat = { set() {} }; } }
  class Shape { constructor() { this.pts = []; } moveTo(x, y) { this.pts.push([x, y]); } lineTo(x, y) { this.pts.push([x, y]); } bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor(s) { this.type = 'ShapeGeometry'; this.shape = s; } }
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
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  function GeoFn(type) {
    return function () {
      return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; } };
    };
  }
  const Mat = function (o) { return Object.assign({}, o || {}); };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Color,
    DataTexture, CanvasTexture, Shape, ShapeGeometry,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: GeoFn('BoxGeometry'), PlaneGeometry: GeoFn('PlaneGeometry'),
    CircleGeometry: GeoFn('CircleGeometry'), CylinderGeometry: GeoFn('CylinderGeometry'),
    SphereGeometry: GeoFn('SphereGeometry'), CapsuleGeometry: GeoFn('CapsuleGeometry'),
    ConeGeometry: GeoFn('ConeGeometry'), TorusGeometry: GeoFn('TorusGeometry'),
    DodecahedronGeometry: GeoFn('DodecahedronGeometry'), IcosahedronGeometry: GeoFn('IcosahedronGeometry'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, SpriteMaterial: Mat,
    RepeatWrapping: 1, RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1, SRGBColorSpace: 'srgb'
  };
}

function createRoomHarness(petList) {
  const T = createThreeMock();
  const head = makeEl('head');
  const body = makeEl('body');
  const document = {
    head,
    body,
    createElement: (tag) => makeEl(tag),
    createTextNode: (text) => ({ nodeType: 3, textContent: String(text), parentNode: null, remove() { if (this.parentNode) this.parentNode.removeChild(this); } })
  };

  const state = {
    coins: 100,
    owner: { name: 'Tester', look: { g: 'f' } },
    pets: petList
  };
  const poseMap = {};

  const PetCore = {
    CFG: { cannedPrice: 10, snackPrice: 1, toyGain: 8, scratchGain: 5, trickGain: 2, trickMax: 6 },
    MEALS: [{ id: 'small', name: '少量', units: 1, price: 1 }],
    TOYS: {},
    TRICKS: {},
    spOf: (p) => p.sp,
    findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
    food: () => ({ meal: '飼料', canned: '罐頭' }),
    snackList: () => [],
    feedStyle: () => 'bowl',
    trickOk: () => false,
    nailDue: () => false
  };

  const PetUI = { state: () => state, toast() {}, open() {}, close() {} };
  const PetStore = { save() {} };
  const PetAvatar = {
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
  const Pet3D = {
    loadThree: () => Promise.resolve(),
    stage: () => ({ setActive() {} }),
    _i: () => ({
      T,
      toon: (c, o) => Object.assign({ color: c }, o || {}),
      mesh: (geo, mat, x, y, z) => { const m = makeNode3D('Mesh', geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; },
      heartGeo: () => ({}),
      buildPet: (p) => {
        const g = makeNode3D('Pet:' + p.id);
        g.userData = { petId: p.id, scale: p.sp === 'gecko' ? 0.65 : 0.9, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 };
        return g;
      },
      feedProp: () => makeNode3D('FeedProp')
    })
  };
  const PetLobby = {
    shared: {
      clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      angDiff: (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; },
      mkBtn: (label, css, fn) => { const b = makeEl('button'); b.textContent = label; b.style.cssText = css; b.addEventListener('click', fn); return b; },
      petPose: (g, ps, dt, act, down) => { ps.t += dt; poseMap[g.userData.petId] = { act, down: !!down }; }
    }
  };

  let rafId = 1;
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 2,
    document, PetCore, PetUI, PetStore, PetAvatar, Pet3D, PetLobby,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame() { return rafId++; }, cancelAnimationFrame() {}
  };
  win.window = win;
  win.globalThis = win;

  const code = fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8');
  vm.runInNewContext(code, Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));
  return { window: win, poseMap };
}

function collectNodes(rootNode, out) {
  out = out || [];
  out.push(rootNode);
  if (rootNode.children) rootNode.children.forEach((c) => collectNodes(c, out));
  return out;
}

(async function run() {
  // 1. 單隻寵物上床：先走到床邊，跳上床面 x:-3.95, z:-2.2, y:0.73，陰影升至床面，起床跳回地板
  const h1 = createRoomHarness([
    { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }
  ]);
  h1.window.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const r1 = h1.window.PetRoom.current();
  const bed = r1.world.bed;
  assert(Math.abs(bed.pet.x - (-3.95)) < 1e-6 && Math.abs(bed.pet.z - (-2.2)) < 1e-6 && Math.abs(bed.pet.y - 0.73) < 1e-6, 'bed.pet should be at (-3.95, 0.73, -2.2)');

  // 主人走到床邊並睡覺
  r1.me.root.position.set(bed.side.x, 0, bed.side.z);
  r1.toggleSleep();
  assert.strictEqual(r1.mode, 'toBed');
  for (let i = 0; i < 6; i++) r1.step(0.05);
  assert.strictEqual(r1.mode, 'sleep');

  // 寵物應進入 toEdge -> jumpUp -> onBed
  let sawJumpUp = false;
  for (let i = 0; i < 80; i++) {
    r1.step(0.05);
    if (r1.pets[0].bedState === 'jumpUp') {
      sawJumpUp = true;
      // 跳躍期間陰影高度應該保持在地板(0)或床面(0.73)附近而非跟著拋物線飛太高
      const sc = r1.pets[0].g.userData.scale;
      const shWorldY = r1.pets[0].g.position.y + r1.pets[0].shadow.position.y * sc;
      assert(shWorldY <= 0.78, `Shadow world Y during jump should stay near ground/bed surface (got ${shWorldY})`);
    }
  }
  assert(sawJumpUp, 'Pet should transition through jumpUp');
  const p0 = r1.pets[0];
  assert.strictEqual(p0.bedState, 'onBed', 'Pet should reach onBed');
  assert(Math.abs(p0.g.position.x - (-3.95)) < 0.05, `Single pet x on bed should be near -3.95, got ${p0.g.position.x}`);
  assert(Math.abs(p0.g.position.z - (-2.2)) < 0.05, `Single pet z on bed should be near -2.2, got ${p0.g.position.z}`);
  assert(Math.abs(p0.g.position.y - 0.73) < 1e-6, `Pet y on bed should be 0.73, got ${p0.g.position.y}`);
  const shOnBedY = p0.g.position.y + p0.shadow.position.y * p0.g.userData.scale;
  assert(shOnBedY >= 0.73 && shOnBedY <= 0.78, `Shadow must rise to bed surface ~0.73 (got ${shOnBedY})`);
  assert.strictEqual(h1.poseMap.dog1.down, true, 'Pet on bed should be in lying down pose');

  // 主人起床：跳回地板並繼續跟隨
  r1.wake();
  assert.strictEqual(r1.mode, 'free');
  assert.strictEqual(p0.bedState, 'jumpDown', 'Pet should start jumpDown on wake');
  for (let i = 0; i < 30; i++) r1.step(0.05);
  assert.strictEqual(p0.bedState, 'floor', 'Pet should land back on floor');
  assert.strictEqual(p0.g.position.y, 0, 'Pet y should return to 0');
  const shFloorY = p0.g.position.y + p0.shadow.position.y * p0.g.userData.scale;
  assert(shFloorY < 0.06, `Shadow should return to floor (got ${shFloorY})`);

  // 主人走到房間另一側，確認寵物回到地板後能繼續跟隨
  r1.me.root.position.set(1.5, 0, 2.0);
  for (let i = 0; i < 80; i++) r1.step(0.05);
  const distAfterWake = Math.hypot(p0.g.position.x - 1.5, p0.g.position.z - 2.0);
  assert(distAfterWake < 2.2, `Pet should resume following player after wake (dist=${distAfterWake})`);
  r1.close();

  // 2. 多隻寵物（3隻）一起上床睡：各排好床上位置、不重疊、不被 collide 推出、起床後全數跳回地板
  const h3 = createRoomHarness([
    { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' },
    { id: 'cat1', breedId: 'tabby', sp: 'cat', name: '橘貓' },
    { id: 'gecko1', breedId: 'leopard', sp: 'gecko', name: '守宮' }
  ]);
  h3.window.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));

  const r3 = h3.window.PetRoom.current();
  r3.me.root.position.set(r3.world.bed.side.x, 0, r3.world.bed.side.z);
  r3.toggleSleep();
  for (let i = 0; i < 100; i++) r3.step(0.05);

  r3.pets.forEach((e) => {
    assert.strictEqual(e.bedState, 'onBed', `Pet ${e.id} should be onBed`);
    assert(Math.abs(e.g.position.y - 0.73) < 1e-6, `Pet ${e.id} y should be 0.73`);
    // 確認沒被推出床碰撞盒 (-5.65 .. -2.95, -4.45 .. -1.45)
    assert(e.g.position.x > -5.5 && e.g.position.x < -3.0, `Pet ${e.id} x should stay on bed (got ${e.g.position.x})`);
    assert(e.g.position.z > -4.3 && e.g.position.z < -1.5, `Pet ${e.id} z should stay on bed (got ${e.g.position.z})`);
    assert.strictEqual(h3.poseMap[e.id].down, true, `Pet ${e.id} should be lying down on bed`);
  });

  // 確認多隻在床上各自錯開且不與主人重疊
  for (let i = 0; i < r3.pets.length; i++) {
    const dp = Math.hypot(r3.pets[i].g.position.x - r3.me.root.position.x, r3.pets[i].g.position.z - r3.me.root.position.z);
    assert(dp >= 0.5, `Pet ${i} should stay clear of sleeping player (dist=${dp})`);
    for (let j = i + 1; j < r3.pets.length; j++) {
      const d = Math.hypot(r3.pets[i].g.position.x - r3.pets[j].g.position.x, r3.pets[i].g.position.z - r3.pets[j].g.position.z);
      assert(d >= 0.55, `Bed pets ${i} & ${j} should be spaced apart (dist=${d})`);
    }
  }

  r3.wake();
  for (let i = 0; i < 40; i++) r3.step(0.05);
  r3.pets.forEach((e) => {
    assert.strictEqual(e.bedState, 'floor', `Pet ${e.id} should return to floor`);
    assert.strictEqual(e.g.position.y, 0);
  });
  r3.close();

  // 3. 驗證 pet-3d.js 聖誕裝升級：各物種建置不報錯，且包含綠色元素 (#1e824c) 與金黃色星星掛飾 (#ffd34a)
  const T3 = createThreeMock();
  const win3d = {
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillStyle: '', fillRect() {}, createImageData: () => ({ data: new Uint8Array(128) }), putImageData() {} }) }) },
    T: T3
  };
  win3d.window = win3d;
  win3d.globalThis = win3d;
  const code3d = fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8');
  vm.runInNewContext(code3d, Object.assign(win3d, { console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setInterval: () => 1, clearInterval: () => {} }));

  // 注入 mock T 給 buildPet 使用
  const origLoad = win3d.Pet3D.loadThree;
  assert(typeof origLoad === 'function');
  // 透過覆寫 module import 不必實際 fetch，直接呼叫內部測法：建立一個暫時注入 T 的沙盒副本
  const patched3d = code3d.replace('var T = null, loadP = null;', 'var T = globalThis.__MOCK_T, loadP = Promise.resolve(T);');
  const win3d2 = {
    __MOCK_T: T3,
    document: win3d.document
  };
  win3d2.window = win3d2;
  win3d2.globalThis = win3d2;
  vm.runInNewContext(patched3d, Object.assign(win3d2, { console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setInterval: () => 1, clearInterval: () => {} }));

  const { buildPet } = win3d2.Pet3D._i();
  ['shiba', 'orange', 'cockatoo', 'slider', 'leo', 'horned', 'tai'].forEach((breedId) => {
    const g = buildPet({ breedId, bcs: 5, wear: 'xmas', items: { clothes: { xmas: true } } }, 1);
    const nodes = collectNodes(g);
    const hasGreen = nodes.some((n) => n.material && n.material.color === '#1e824c');
    const hasGoldStar = nodes.some((n) => n.geo && n.geo.type === 'ShapeGeometry' && n.material && n.material.color === '#ffd34a');
    assert(hasGreen, `${breedId} xmas outfit must include green element (#1e824c)`);
    assert(hasGoldStar, `${breedId} xmas outfit must include golden star ornament (#ffd34a)`);
  });

  console.log('PASS: pet-room bed & xmas outfit tests (3/3 groups passed)');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
