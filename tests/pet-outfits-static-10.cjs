#!/usr/bin/env node
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const STATIC_IDS = ['sushi', 'boba', 'hotdog', 'cardboard', 'ramen', 'pineapple', 'toast', 'chef', 'banana', 'cactus'];
const ALL_BREEDS = [
  'shiba', 'orange', 'cockatoo', 'slider', 'stripedTurtle',
  'hedgehog', 'ferret', 'fancyRat', 'leo', 'iguana', 'horned', 'tai'
];

// 1. Load PetCore and verify catalog, pricing, migration, buy & wear
const coreCtx = { window: {}, globalThis: {}, Date, Math, Object, Array, String, Number, Uint32Array, console };
coreCtx.window = coreCtx;
coreCtx.globalThis = coreCtx;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), coreCtx, { filename: 'pet-core.js' });
const C = coreCtx.PetCore;

for (const id of STATIC_IDS) {
  const c = C.CLOTHES[id];
  assert(c, `CLOTHES.${id} should exist`);
  assert.strictEqual(c.allSp, true, `${id} should support all species`);
  assert.strictEqual(c.anim, false, `${id} should be marked static (anim: false)`);
  assert(c.price >= 15 && c.price <= 26, `${id} price should be reasonable (15..26), got ${c.price}`);
  assert(c.bonus >= 2 && c.bonus <= 4, `${id} bonus should be 2..4, got ${c.bonus}`);
}

// Verify buy/wear + migration across all species
const s = C.newState();
C.createOwner(s, '測試員');
s.owner.level = 5;
s.coins = 5000;
const now = Date.now();

for (const bid of ['shiba', 'orange', 'cockatoo', 'slider', 'tai']) {
  const r = C.adopt(s, bid, '小寶', 365, now);
  assert(r.ok, `adopt ${bid} ok`);
  const p = r.pet;
  for (const id of STATIC_IDS) {
    assert.strictEqual(C.clothOk(p, id), true, `${bid} can wear ${id}`);
    const b = C.buyItem(s, p.id, id);
    assert(b.ok, `buy ${id} for ${bid}: ${b.msg}`);
    assert.strictEqual(p.wear, id);
    assert.strictEqual(p.items.clothes[id], true);
  }
  const off = C.wear(s, p.id, '');
  assert(off.ok && p.wear === '');
  const on = C.wear(s, p.id, 'sushi');
  assert(on.ok && p.wear === 'sushi');
}

// Migration backfills new static outfit keys on legacy saved pet
const legacy = {
  v: 1, owner: { name: '舊玩家', level: 1 }, coins: 100, gift100: 1,
  pets: [{ id: 'p1', name: '舊柴', breedId: 'shiba', adoptTs: now, items: { clothes: { normal: true } }, wear: '' }]
};
C.migrate(legacy);
for (const id of STATIC_IDS) {
  assert.strictEqual(legacy.pets[0].items.clothes[id], false, `migrate should init ${id} to false`);
}

// 2. Verify 3D buildPet renders all 10 static outfits on all 11 species cleanly with zero CapsuleGeometry in new gear & zero outfitAnim
function makeMockThree() {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    clone() { return new Vec3(this.x, this.y, this.z); }
  }
  class Obj {
    constructor() {
      this.children = [];
      this.position = new Vec3();
      this.rotation = { x: 0, y: 0, z: 0, order: 'XYZ', set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = new Vec3(1, 1, 1);
      this.userData = {};
      this.visible = true;
    }
    add(c) { if (c) this.children.push(c); return this; }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(v) { this.position.x += v; return this; }
    translateY(v) { this.position.y += v; return this; }
    translateZ(v) { this.position.z += v; return this; }
    lookAt() {}
  }
  class Geo {
    constructor(type) { this.type = type; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
  }
  class Mesh extends Obj { constructor(g, m) { super(); this.geometry = g; this.material = m; } }
  class Group extends Obj {}
  class Color { constructor(c) { this.c = c; } set(c) { this.c = c; } }
  class Shape { moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  const makeGeo = (name) => class extends Geo { constructor() { super(name); } };
  return {
    DoubleSide: 2, BackSide: 1, RedFormat: 1, NearestFilter: 1, SRGBColorSpace: 'srgb',
    Vector3: Vec3, Object3D: Obj, Group, Mesh, Color, Shape,
    DataTexture: class { constructor() { this.needsUpdate = false; } },
    MeshToonMaterial: class { constructor(o) { Object.assign(this, o); } },
    MeshBasicMaterial: class { constructor(o) { Object.assign(this, o); } },
    SphereGeometry: makeGeo('SphereGeometry'),
    BoxGeometry: makeGeo('BoxGeometry'),
    CylinderGeometry: makeGeo('CylinderGeometry'),
    ConeGeometry: makeGeo('ConeGeometry'),
    TorusGeometry: makeGeo('TorusGeometry'),
    CircleGeometry: makeGeo('CircleGeometry'),
    PlaneGeometry: makeGeo('PlaneGeometry'),
    DodecahedronGeometry: makeGeo('DodecahedronGeometry'),
    IcosahedronGeometry: makeGeo('IcosahedronGeometry'),
    OctahedronGeometry: makeGeo('OctahedronGeometry'),
    ShapeGeometry: makeGeo('ShapeGeometry'),
    CapsuleGeometry: makeGeo('CapsuleGeometry'),
    InstancedMesh: class extends Obj { constructor() { super(); this.instanceMatrix = {}; } setMatrixAt() {} }
  };
}

function countMeshes(node) {
  let n = node && node.geometry ? 1 : 0;
  for (const c of (node && node.children) || []) n += countMeshes(c);
  return n;
}

const p3dSrc = fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8');
// Ensure none of the 10 new static gear functions use CapsuleGeometry
const newGearBlock = p3dSrc.slice(p3dSrc.indexOf('function sushiGear('), p3dSrc.indexOf('function applyOutfit('));
assert(newGearBlock.length > 500, 'new static gear block should exist');
assert(!newGearBlock.includes('CapsuleGeometry'), 'new static outfits must NOT use CapsuleGeometry');

const T = makeMockThree();
const p3dCtx = {
  document: { readyState: 'loading', addEventListener() {}, createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillStyle: '', fillRect() {} }) }) },
  window: {}, globalThis: {}, Date, Math, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array, console,
  setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
  PetCore: C
};
p3dCtx.window = p3dCtx;
p3dCtx.globalThis = p3dCtx;
vm.runInNewContext(p3dSrc, p3dCtx, { filename: 'pet-3d.js' });
p3dCtx.Pet3D._setThree(T);
const { buildPet } = p3dCtx.Pet3D._i();
assert(typeof buildPet === 'function', 'Pet3D._i().buildPet available');

for (const bid of ALL_BREEDS) {
  const bare = buildPet({ id: 'bare', breedId: bid, bcs: 5, items: { clothes: {} }, wear: '' }, 1);
  const bareCount = countMeshes(bare);
  for (const id of STATIC_IDS) {
    const clothes = {}; clothes[id] = true;
    const dressed = buildPet({ id: 'p_' + id, breedId: bid, bcs: 5, items: { clothes }, wear: id }, 1);
    const U = dressed.userData;
    assert.strictEqual(U.outfitTag, id, `${bid} wearing ${id} should set outfitTag`);
    assert(!U.outfitAnim, `${bid} wearing static outfit ${id} should NOT register outfitAnim`);
    const dressedCount = countMeshes(dressed);
    assert(dressedCount >= bareCount + 5, `${bid} wearing ${id} should add >= 5 sculpted 3D meshes (bare=${bareCount}, dressed=${dressedCount})`);
  }
}

// 3. Verify pet-ui.js has icons and icStyles for all 10 static outfits
const uiSrc = fs.readFileSync(path.join(ROOT, 'pet-ui.js'), 'utf8');
for (const id of STATIC_IDS) {
  assert(new RegExp(`\\b${id}\\s*:\\s*'[^']+'`).test(uiSrc), `pet-ui.js should define icon/style for ${id}`);
}
assert(uiSrc.includes('靜態造型・'), 'pet-ui.js should display 靜態造型 label for static outfits');

console.log(`PASS pet-outfits-static-10 (${STATIC_IDS.length} static outfits x ${ALL_BREEDS.length} species = ${STATIC_IDS.length * ALL_BREEDS.length} 3D builds verified)`);
