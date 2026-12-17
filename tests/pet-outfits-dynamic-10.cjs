#!/usr/bin/env node
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DYNAMIC_IDS = ['ufo', 'jetpack', 'propeller', 'raincloud', 'planet', 'ghost', 'samurai', 'bubblesuit', 'dj', 'dragon'];
const ALL_BREEDS = [
  'shiba', 'orange', 'budgie', 'slider', 'stripedTurtle',
  'hedgehog', 'ferret', 'guineaPig', 'leo', 'iguana', 'horned', 'tai'
];

// 1. Load PetCore and verify catalog, pricing, migration, buy & wear
const coreCtx = { window: {}, globalThis: {}, Date, Math, Object, Array, String, Number, Uint32Array, console };
coreCtx.window = coreCtx;
coreCtx.globalThis = coreCtx;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), coreCtx, { filename: 'pet-core.js' });
const C = coreCtx.PetCore;

for (const id of DYNAMIC_IDS) {
  const c = C.CLOTHES[id];
  assert(c, `CLOTHES.${id} should exist`);
  assert.strictEqual(c.allSp, true, `${id} should support all species`);
  assert.strictEqual(c.anim, true, `${id} should be marked dynamic (anim: true)`);
  assert(c.price >= 24 && c.price <= 38, `${id} price should be reasonable (24..38), got ${c.price}`);
  assert(c.bonus >= 4 && c.bonus <= 5, `${id} bonus should be 4..5, got ${c.bonus}`);
}

const s = C.newState();
C.createOwner(s, '測試員');
s.owner.level = 5;
s.coins = 8000;
const now = Date.now();

for (const bid of ['shiba', 'orange', 'budgie', 'slider', 'tai']) {
  const r = C.adopt(s, bid, '動動', 365, now);
  assert(r.ok, `adopt ${bid} ok`);
  const p = r.pet;
  for (const id of DYNAMIC_IDS) {
    assert.strictEqual(C.clothOk(p, id), true, `${bid} can wear ${id}`);
    const b = C.buyItem(s, p.id, id);
    assert(b.ok, `buy ${id} for ${bid}: ${b.msg}`);
    assert.strictEqual(p.wear, id);
    assert.strictEqual(p.items.clothes[id], true);
  }
  const off = C.wear(s, p.id, '');
  assert(off.ok && p.wear === '');
  const on = C.wear(s, p.id, 'ufo');
  assert(on.ok && p.wear === 'ufo');
}

// Migration backfills new dynamic outfit keys on legacy saved pet
const legacy = {
  v: 1, owner: { name: '舊玩家', level: 1 }, coins: 100, gift100: 1,
  pets: [{ id: 'p1', name: '舊柴', breedId: 'shiba', adoptTs: now, items: { clothes: { normal: true } }, wear: '' }]
};
C.migrate(legacy);
for (const id of DYNAMIC_IDS) {
  assert.strictEqual(legacy.pets[0].items.clothes[id], false, `migrate should init ${id} to false`);
}

// 2. Verify 3D buildPet renders all 10 dynamic outfits on all 12 representative breeds with zero CapsuleGeometry & real animation mutations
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

function snapshotTree(node, out = []) {
  if (!node) return out;
  const p = node.position || { x: 0, y: 0, z: 0 };
  const r = node.rotation || { x: 0, y: 0, z: 0 };
  const sc = node.scale || { x: 1, y: 1, z: 1 };
  const op = node.material && typeof node.material.opacity === 'number' ? node.material.opacity : 1;
  const vals = [p.x, p.y, p.z, r.x, r.y, r.z, sc.x, sc.y, sc.z, op];
  for (const v of vals) {
    assert(Number.isFinite(v), `Non-finite transform/opacity detected: ${v}`);
  }
  out.push(vals);
  for (const c of node.children || []) snapshotTree(c, out);
  return out;
}

function diffCount(snapA, snapB) {
  let changed = 0;
  const n = Math.min(snapA.length, snapB.length);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < snapA[i].length; j++) {
      if (Math.abs(snapA[i][j] - snapB[i][j]) > 1e-4) { changed++; break; }
    }
  }
  return changed;
}

const p3dSrc = fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8');
const dynGearBlock = p3dSrc.slice(p3dSrc.indexOf('function ufoGear('), p3dSrc.indexOf('function applyOutfit('));
assert(dynGearBlock.length > 1000, 'dynamic gear block should exist');
assert(!dynGearBlock.includes('CapsuleGeometry'), 'new dynamic outfits must NOT use CapsuleGeometry');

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
  for (const id of DYNAMIC_IDS) {
    const clothes = {}; clothes[id] = true;
    const dressed = buildPet({ id: 'p_' + id, breedId: bid, bcs: 5, items: { clothes }, wear: id }, 1);
    const U = dressed.userData;
    assert.strictEqual(U.outfitTag, id, `${bid} wearing ${id} should set outfitTag`);
    assert.strictEqual(typeof U.outfitAnim, 'function', `${bid} wearing dynamic outfit ${id} must register outfitAnim`);
    const dressedCount = countMeshes(dressed);
    assert(dressedCount >= bareCount + 6, `${bid} wearing ${id} should add >= 6 sculpted 3D meshes (bare=${bareCount}, dressed=${dressedCount})`);

    U.outfitAnim(0.0, 0.05);
    const s0 = snapshotTree(dressed);
    U.outfitAnim(0.4, 0.05);
    const s1 = snapshotTree(dressed);
    U.outfitAnim(1.1, 0.05);
    const s2 = snapshotTree(dressed);
    U.outfitAnim(2.3, 0.05);
    const s3 = snapshotTree(dressed);

    const moved = diffCount(s0, s1) + diffCount(s1, s2) + diffCount(s2, s3);
    assert(moved >= 3, `${bid} wearing dynamic outfit ${id} should visibly animate across frames (changed nodes=${moved})`);
  }
}

// 3. Verify pet-ui.js has icons, icStyles, and 動態特效 label for all 10 dynamic outfits
const uiSrc = fs.readFileSync(path.join(ROOT, 'pet-ui.js'), 'utf8');
for (const id of DYNAMIC_IDS) {
  assert(new RegExp(`\\b${id}\\s*:\\s*'[^']+'`).test(uiSrc), `pet-ui.js should define icon/style for ${id}`);
}
assert(uiSrc.includes('動態特效・'), 'pet-ui.js should display 動態特效 label for dynamic outfits');

console.log(`PASS pet-outfits-dynamic-10 (${DYNAMIC_IDS.length} dynamic outfits x ${ALL_BREEDS.length} species = ${DYNAMIC_IDS.length * ALL_BREEDS.length} 3D builds + multi-frame animations verified)`);
