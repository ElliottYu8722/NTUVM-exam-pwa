// Regression test for adding 純白內褲 to pet shop clothes & male avatar bottom
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const ALL_BREEDS = [
  'shiba', 'orange', 'cockatoo', 'slider', 'stripedTurtle',
  'hedgehog', 'ferret', 'fancyRat', 'leo', 'iguana', 'horned', 'tai'
];

function makeThreeStub() {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    clone() { return new Vec3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  }
  class Color { constructor(c) { this.c = c; } }
  class Obj {
    constructor() {
      this.children = [];
      this.position = new Vec3();
      this.rotation = new Vec3();
      this.scale = new Vec3(1, 1, 1);
      this.userData = {};
    }
    add(...items) {
      items.forEach((it) => { if (it) { it.parent = this; this.children.push(it); } });
      return this;
    }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(v) { this.position.x += v; return this; }
    translateY(v) { this.position.y += v; return this; }
    translateZ(v) { this.position.z += v; return this; }
    lookAt() { return this; }
    setRotationFromAxisAngle() { return this; }
    traverse(fn) { fn(this); this.children.forEach((c) => c.traverse && c.traverse(fn)); }
  }
  class Group extends Obj {}
  class Mesh extends Obj {
    constructor(geo, mat) {
      super();
      this.geometry = geo;
      this.material = mat;
    }
  }
  class Geo {
    constructor(type, args) { this.type = type; this.args = args; }
    clone() { return new Geo(this.type, this.args); }
    scale() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
  }
  class Mat {
    constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); }
  }
  return {
    DoubleSide: 2,
    BackSide: 1,
    FrontSide: 0,
    NearestFilter: 1,
    SRGBColorSpace: 'srgb',
    Vector3: Vec3,
    Color,
    Group,
    Mesh,
    SphereGeometry: function (...a) { return new Geo('Sphere', a); },
    CylinderGeometry: function (...a) { return new Geo('Cylinder', a); },
    BoxGeometry: function (...a) { return new Geo('Box', a); },
    ConeGeometry: function (...a) { return new Geo('Cone', a); },
    TorusGeometry: function (...a) { return new Geo('Torus', a); },
    PlaneGeometry: function (...a) { return new Geo('Plane', a); },
    CircleGeometry: function (...a) { return new Geo('Circle', a); },
    RingGeometry: function (...a) { return new Geo('Ring', a); },
    DodecahedronGeometry: function (...a) { return new Geo('Dodecahedron', a); },
    OctahedronGeometry: function (...a) { return new Geo('Octahedron', a); },
    TetrahedronGeometry: function (...a) { return new Geo('Tetrahedron', a); },
    IcosahedronGeometry: function (...a) { return new Geo('Icosahedron', a); },
    CapsuleGeometry: function (...a) { return new Geo('Capsule', a); },
    Shape: function () {
      return { moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {}, absarc() {}, closePath() {} };
    },
    ExtrudeGeometry: function (...a) { return new Geo('Extrude', a); },
    ShapeGeometry: function (...a) { return new Geo('Shape', a); },
    CanvasTexture: function (c) { this.image = c; },
    DataTexture: function () { this.needsUpdate = false; },
    MeshToonMaterial: function (o) { return new Mat('Toon', o); },
    MeshBasicMaterial: function (o) { return new Mat('Basic', o); },
    MeshStandardMaterial: function (o) { return new Mat('Standard', o); },
    MeshLambertMaterial: function (o) { return new Mat('Lambert', o); },
    MeshPhongMaterial: function (o) { return new Mat('Phong', o); },
    LineBasicMaterial: function (o) { return new Mat('Line', o); },
    PointsMaterial: function (o) { return new Mat('Points', o); },
    BufferGeometry: function () { this.setFromPoints = () => this; },
    Line: Mesh,
    Points: Mesh,
    AdditiveBlending: 2,
    RGBAFormat: 1023
  };
}

const THREE = makeThreeStub();
const ctx = {
  window: {},
  globalThis: {},
  THREE,
  console,
  Math,
  Date,
  Object,
  Array,
  String,
  Number,
  Boolean,
  Uint32Array,
  JSON,
  setInterval: () => 1,
  clearInterval: () => {},
  setTimeout: () => 1,
  clearTimeout: () => {},
  requestAnimationFrame: () => 1,
  cancelAnimationFrame: () => {},
  document: {
    readyState: 'complete',
    addEventListener: () => {},
    createElement: () => ({
      width: 128,
      height: 128,
      getContext: () => ({
        fillStyle: '',
        strokeStyle: '',
        lineWidth: 1,
        font: '',
        textAlign: '',
        textBaseline: '',
        fillRect() {},
        strokeRect() {},
        fillText() {},
        beginPath() {},
        arc() {},
        fill() {},
        stroke() {},
        moveTo() {},
        lineTo() {},
        closePath() {},
        clearRect() {}
      })
    })
  }
};
ctx.window = ctx;
ctx.globalThis = ctx;
ctx.self = ctx;
vm.createContext(ctx);

for (const f of ['pet-core.js', 'pet-3d.js', 'pet-avatar.js']) {
  const code = fs.readFileSync(path.join(root, f), 'utf8');
  vm.runInContext(code, ctx, { filename: f });
}

// 1. Check pet-core.js CLOTHES.briefs & LOOK.bottom[11] + buy/wear/migrate
const C = ctx.PetCore;
const CLOTHES = C.CLOTHES;
const LOOK = C.LOOK;

assert.ok(CLOTHES.briefs, 'CLOTHES.briefs must exist');
assert.strictEqual(CLOTHES.briefs.name, '純白內褲', 'Pet briefs name must be 純白內褲 without parentheses');
assert.strictEqual(CLOTHES.briefs.allSp, true, 'Pet briefs must support all species');
assert.strictEqual(CLOTHES.briefs.anim, false, 'Pet briefs should be static (anim: false)');
assert.ok(!/[()（）]/.test(CLOTHES.briefs.name), 'Pet briefs name must not contain parentheses');

assert.strictEqual(LOOK.bottom[11], '純白內褲', 'LOOK.bottom[11] must be 純白內褲 without parentheses');
assert.ok(!/[()（）]/.test(LOOK.bottom[11]), 'Avatar briefs name must not contain parentheses');

const st = C.newState();
C.createOwner(st, '測試員');
st.owner.level = 5;
st.coins = 500;
const now = Date.now();
for (const bid of ['shiba', 'orange', 'cockatoo', 'slider', 'tai']) {
  const r = C.adopt(st, bid, '小寶', 365, now);
  assert.ok(r.ok, `adopt ${bid} ok`);
  assert.strictEqual(C.clothOk(r.pet, 'briefs'), true, `${bid} can wear briefs`);
  const b = C.buyItem(st, r.pet.id, 'briefs');
  assert.ok(b.ok, `buy briefs for ${bid}: ${b.msg}`);
  assert.strictEqual(r.pet.wear, 'briefs');
  assert.strictEqual(r.pet.items.clothes.briefs, true);
}
const legacy = {
  v: 1, owner: { name: '舊玩家', level: 1 }, coins: 100, gift100: 1,
  pets: [{ id: 'p1', name: '舊柴', breedId: 'shiba', adoptTs: now, items: { clothes: { normal: true } }, wear: '' }]
};
C.migrate(legacy);
assert.strictEqual(legacy.pets[0].items.clothes.briefs, false, 'Migration should backfill briefs key');

// 2. Check pet-3d.js builds briefs on ALL 11 species without errors or CapsuleGeometry
const pet3dSrc = fs.readFileSync(path.join(root, 'pet-3d.js'), 'utf8');
const briefsFnMatch = pet3dSrc.match(/function briefsGear\([\s\S]*?function applyOutfit\(/);
assert.ok(briefsFnMatch, 'briefsGear must exist in pet-3d.js');
assert.ok(!/CapsuleGeometry/.test(briefsFnMatch[0]), 'briefsGear must not use CapsuleGeometry');

ctx.Pet3D._setThree(THREE);
const { buildPet } = ctx.Pet3D._i();
const buildAvatar = ctx.PetAvatar.build;
assert.strictEqual(typeof buildPet, 'function', 'Pet3D._i().buildPet must be available');
assert.strictEqual(typeof buildAvatar, 'function', 'PetAvatar.build must be available');

for (const bid of ALL_BREEDS) {
  const pet = buildPet({ id: 'p_' + bid, breedId: bid, bcs: 5, items: { clothes: { briefs: true } }, wear: 'briefs' }, 1);
  assert.ok(pet && pet.userData, `buildPet failed for ${bid}`);
  assert.strictEqual(pet.userData.outfitTag, 'briefs', `outfitTag must be briefs for ${bid}`);
  assert.ok(!pet.userData.outfitAnim || pet.userData.outfitAnim.length === 0, `briefs should have no outfitAnim for ${bid}`);
  let meshCount = 0;
  let hasWhiteMesh = false;
  pet.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      meshCount++;
      const col = o.material && o.material.color && (o.material.color.c || o.material.color);
      if (col === '#ffffff') hasWhiteMesh = true;
    }
  });
  assert.ok(meshCount > 5, `${bid} should render meshes`);
  assert.ok(hasWhiteMesh, `${bid} wearing briefs should have pure-white (#ffffff) mesh`);
}

// 3. Check pet-avatar.js builds male avatar with bottom: 11 (純白內褲) across all body types
for (const bt of [0, 1, 2]) {
  const av = buildAvatar({
    g: 'm', skin: 1, hair: 0, hairCol: 0,
    top: 0, topCol: 0, bottom: 11, botCol: 3, bodyType: bt
  });
  assert.ok(av && av.userData, `buildAvatar failed for bodyType=${bt}`);
  assert.strictEqual(av.userData.acc.briefs, true, `acc.briefs must be true for bodyType=${bt}`);
  let hasWhiteCone = false;
  av.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry && o.geometry.type === 'Cone') {
      const col = o.material && o.material.color && (o.material.color.c || o.material.color);
      if (col === '#ffffff') hasWhiteCone = true;
    }
  });
  assert.ok(hasWhiteCone, `Male avatar briefs (bodyType=${bt}) must include pure-white triangular ConeGeometry`);
}

// Also verify top===3 (連身裙) overrides briefs cleanly and female avatar doesn't crash if bottom===11
const avDress = buildAvatar({ g: 'm', top: 3, bottom: 11, bodyType: 1 });
assert.ok(!avDress.userData.acc.briefs, 'Dress top should override briefs');
const avFem = buildAvatar({ g: 'f', top: 0, bottom: 11, bodyType: 1 });
assert.ok(avFem && avFem.userData, 'Female avatar should not crash even if bottom===11');

// 4. Check pet-ui.js shop icon/style & male-only gating for bottom index 11
const uiSrc = fs.readFileSync(path.join(root, 'pet-ui.js'), 'utf8');
assert.ok(/briefs:\s*'褲'/.test(uiSrc), 'pet-ui.js must define icon for briefs');
assert.ok(/briefs:\s*'background:#f5f7fa/.test(uiSrc), 'pet-ui.js must define style for briefs');
assert.ok(/picks\('下身',\s*'bottom',\s*LK\.bottom,\s*function\s*\(i\)\s*\{\s*return i === 11 && look\.g !== 'm';\s*\}\)/.test(uiSrc), 'pet-ui.js must gate bottom index 11 to male avatars (look.g === "m")');

// 5. Check service-worker.js cache bump (>= v173)
const swSrc = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const swMatch = swSrc.match(/ntuvm-core-v(\d+)/);
assert.ok(swMatch && Number(swMatch[1]) >= 173, 'service-worker.js CACHE_CORE should be >= v173');

console.log('PASS: pet-white-briefs (all 11 species + male triangular briefs + male-only UI + naming)');
