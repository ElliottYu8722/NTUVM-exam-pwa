// Regression test for adding dynamic sparkling 芭蕾舞衣 to pets (all 11 species) & male/female avatars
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
      this.visible = true;
      this.userData = {};
    }
    add(...items) { items.forEach((it) => { if (it) { it.parent = this; this.children.push(it); } }); return this; }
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
  class Mesh extends Obj { constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; } }
  class Geo {
    constructor(type, args) { this.type = type; this.args = args; }
    clone() { return new Geo(this.type, this.args); }
    scale() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
  }
  class Mat { constructor(type, opts) { this.type = type; Object.assign(this, opts || {}); } }
  return {
    DoubleSide: 2, BackSide: 1, FrontSide: 0, NearestFilter: 1, SRGBColorSpace: 'srgb',
    Vector3: Vec3, Color, Group, Mesh,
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
    Shape: function () { return { moveTo() {}, lineTo() {}, quadraticCurveTo() {}, bezierCurveTo() {}, absarc() {}, closePath() {} }; },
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
    Line: Mesh, Points: Mesh, AdditiveBlending: 2, RGBAFormat: 1023
  };
}

const THREE = makeThreeStub();
const ctx = {
  window: {}, globalThis: {}, self: {},
  THREE, console, Math, Date, Object, Array, String, Number, Boolean, Uint32Array, JSON,
  setInterval: () => 1, clearInterval: () => {},
  setTimeout: () => 1, clearTimeout: () => {},
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  document: {
    readyState: 'complete',
    addEventListener: () => {},
    createElement: () => ({
      width: 128, height: 128,
      getContext: () => ({
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
        fillRect() {}, strokeRect() {}, fillText() {}, beginPath() {}, arc() {}, fill() {}, stroke() {},
        moveTo() {}, lineTo() {}, closePath() {}, clearRect() {}
      })
    })
  }
};
ctx.window = ctx; ctx.globalThis = ctx; ctx.self = ctx;
vm.createContext(ctx);

for (const f of ['pet-core.js', 'pet-3d.js', 'pet-avatar.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}

// 1. Check pet-core.js CLOTHES.ballet & LOOK.top[16] + buy/wear/migrate
const C = ctx.PetCore;
assert.ok(C.CLOTHES.ballet, 'CLOTHES.ballet must exist');
assert.strictEqual(C.CLOTHES.ballet.name, '芭蕾舞衣');
assert.strictEqual(C.CLOTHES.ballet.allSp, true, 'Pet ballet outfit must support all species');
assert.strictEqual(C.CLOTHES.ballet.anim, true, 'Pet ballet outfit must be dynamic (anim: true)');
assert.strictEqual(C.LOOK.top[16], '芭蕾舞衣', 'LOOK.top[16] must be 芭蕾舞衣');

const st = C.newState();
C.createOwner(st, '測試員');
st.owner.level = 5;
st.coins = 500;
const now = Date.now();
for (const bid of ['shiba', 'orange', 'cockatoo', 'slider', 'tai']) {
  const r = C.adopt(st, bid, '小舞者', 365, now);
  assert.ok(r.ok);
  assert.strictEqual(C.clothOk(r.pet, 'ballet'), true, `${bid} can wear ballet`);
  const b = C.buyItem(st, r.pet.id, 'ballet');
  assert.ok(b.ok, `buy ballet for ${bid}: ${b.msg}`);
  assert.strictEqual(r.pet.wear, 'ballet');
}
const legacy = {
  v: 1, owner: { name: '舊玩家', level: 1 }, coins: 100, gift100: 1,
  pets: [{ id: 'p1', name: '舊柴', breedId: 'shiba', adoptTs: now, items: { clothes: { normal: true } }, wear: '' }]
};
C.migrate(legacy);
assert.strictEqual(legacy.pets[0].items.clothes.ballet, false, 'Migration should backfill ballet key');

// 2. Check pet-3d.js builds dynamic sparkling ballet outfit on ALL 11 species with ZERO CapsuleGeometry
const pet3dSrc = fs.readFileSync(path.join(root, 'pet-3d.js'), 'utf8');
const balletFnMatch = pet3dSrc.match(/function balletGear\([\s\S]*?function applyOutfit\(/);
assert.ok(balletFnMatch, 'balletGear must exist in pet-3d.js');
assert.ok(!/CapsuleGeometry/.test(balletFnMatch[0]), 'balletGear must not use CapsuleGeometry');

ctx.Pet3D._setThree(THREE);
const { buildPet } = ctx.Pet3D._i();
const buildAvatar = ctx.PetAvatar.build;
const animateAvatar = ctx.PetAvatar.animate;
const newAvatarAnim = ctx.PetAvatar.newAnim;

for (const bid of ALL_BREEDS) {
  const pet = buildPet({ id: 'p_' + bid, breedId: bid, bcs: 5, items: { clothes: { ballet: true } }, wear: 'ballet' }, 1);
  assert.ok(pet && pet.userData, `buildPet failed for ${bid}`);
  assert.strictEqual(pet.userData.outfitTag, 'ballet', `outfitTag must be ballet for ${bid}`);
  assert.strictEqual(typeof pet.userData.outfitAnim, 'function', `ballet must register outfitAnim function for ${bid}`);
  assert.ok(Array.isArray(pet.userData.outfitAnims) && pet.userData.outfitAnims.length >= 2, `ballet must register sparkle + tutu animations for ${bid}`);
  // Run animations to confirm zero runtime errors
  pet.userData.outfitAnim(1.23, 0.016);
  let octaCount = 0;
  pet.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry && o.geometry.type === 'Octahedron') octaCount++;
  });
  assert.ok(octaCount >= 10, `${bid} ballet outfit must include sparkling crystal/starlight octahedrons (got ${octaCount})`);
}

// 3. Check pet-avatar.js builds & animates sparkling ballet tutu for BOTH male ('m') and female ('f') across all body types
for (const g of ['m', 'f']) {
  for (const bt of [0, 1, 2]) {
    const av = buildAvatar({ g, skin: 0, hair: 0, hairCol: 0, top: 16, topCol: g === 'f' ? 5 : 0, bottom: 0, botCol: 0, bodyType: bt });
    assert.ok(av && av.userData && av.userData.acc && av.userData.acc.ballet, `Avatar (${g}, body=${bt}) must build acc.ballet`);
    const bl = av.userData.acc.ballet;
    assert.ok(bl.tutu, 'Avatar ballet must have pancake tutu group');
    assert.ok(bl.tiara, 'Avatar ballet must have crystal tiara');
    assert.strictEqual(bl.puffs.length, 2, 'Avatar ballet must have 2 lacy tulle arm puffs');
    assert.ok(bl.gems.length >= 18, `Avatar ballet must have >= 18 twinkling crystal gems (got ${bl.gems.length})`);
    assert.strictEqual(bl.sparkles.length, 10, 'Avatar ballet must have 10 orbiting starlight sparkles');

    // Run animate() and verify tutu, gems, and sparkles actually move/twinkle!
    const A = newAvatarAnim();
    const sp0x = bl.sparkles[0].m.position.x;
    const gem0s = bl.gems[0].m.scale.x;
    animateAvatar(av, A, 0.25, 'idle');
    animateAvatar(av, A, 0.25, 'walk');
    assert.notStrictEqual(bl.sparkles[0].m.position.x, sp0x, 'Orbiting sparkles must animate over time');
    assert.notStrictEqual(bl.gems[0].m.scale.x, gem0s, 'Crystal gems must twinkle over time');
    assert.notStrictEqual(bl.tutu.rotation.z, 0, 'Pancake tutu must dynamically flutter');
  }
}

// 4. Check pet-ui.js shop icon/style & service-worker.js >= v175
const uiSrc = fs.readFileSync(path.join(root, 'pet-ui.js'), 'utf8');
assert.ok(/ballet:\s*'舞'/.test(uiSrc), 'pet-ui.js must define icon for ballet');
assert.ok(/ballet:\s*'background:linear-gradient/.test(uiSrc), 'pet-ui.js must define shimmering gradient style for ballet');
const swSrc = fs.readFileSync(path.join(root, 'service-worker.js'), 'utf8');
const swMatch = swSrc.match(/ntuvm-core-v(\d+)/);
assert.ok(swMatch && Number(swMatch[1]) >= 175, 'service-worker.js CACHE_CORE should be >= v175');

console.log('PASS: pet-ballet-tutu (all 11 species + male/female avatars + sparkling animations)');
