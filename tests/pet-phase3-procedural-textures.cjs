'use strict';
// Phase 3 verification: procedural microsurface textures, colorSpace rules,
// cache pool, headless Node safety, high-recognition breed texture application,
// floating-marking reduction, and room/avatar wood & fabric textures.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeThreeStub() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
  }
  class Color {
    constructor(c) { this.value = c; }
    set(c) { this.value = c; return this; }
    clone() { return new Color(this.value); }
  }
  class Obj3D {
    constructor() {
      this.children = [];
      this.position = new Vector3();
      this.rotation = { x: 0, y: 0, z: 0, order: 'XYZ', set(x, y, z) { this.x = x; this.y = y; this.z = z; } };
      this.scale = new Vector3(1, 1, 1);
      this.userData = {};
      this.visible = true;
      this.castShadow = false;
      this.receiveShadow = false;
    }
    add(o) { if (o) { o.parent = this; this.children.push(o); } return this; }
    remove(o) { const i = this.children.indexOf(o); if (i >= 0) this.children.splice(i, 1); return this; }
    lookAt() {}
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(v) { this.position.x += v; return this; }
    translateY(v) { this.position.y += v; return this; }
    translateZ(v) { this.position.z += v; return this; }
  }
  class Group extends Obj3D {}
  class Mesh extends Obj3D {
    constructor(g, m) { super(); this.geometry = g; this.material = m; }
  }
  class Geo {
    constructor(type) { this.type = type; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    dispose() {}
  }
  class Material {
    constructor(type, opts) {
      this.type = type;
      Object.assign(this, opts || {});
      this.disposed = false;
    }
    clone() { return new Material(this.type, Object.assign({}, this)); }
    dispose() { this.disposed = true; }
  }
  class Texture {
    constructor(img) {
      this.image = img;
      this.colorSpace = 'NoColorSpace';
      this.wrapS = 0;
      this.wrapT = 0;
      this.repeat = { x: 1, y: 1, set(x, y) { this.x = x; this.y = y; } };
      this.needsUpdate = false;
      this.disposed = false;
    }
    dispose() { this.disposed = true; }
  }
  return {
    Group, Mesh, Vector3, Color,
    SphereGeometry: class extends Geo { constructor() { super('SphereGeometry'); } },
    BoxGeometry: class extends Geo { constructor() { super('BoxGeometry'); } },
    CylinderGeometry: class extends Geo { constructor() { super('CylinderGeometry'); } },
    CapsuleGeometry: class extends Geo { constructor() { super('CapsuleGeometry'); } },
    ConeGeometry: class extends Geo { constructor() { super('ConeGeometry'); } },
    TorusGeometry: class extends Geo { constructor() { super('TorusGeometry'); } },
    PlaneGeometry: class extends Geo { constructor() { super('PlaneGeometry'); } },
    CircleGeometry: class extends Geo { constructor() { super('CircleGeometry'); } },
    IcosahedronGeometry: class extends Geo { constructor() { super('IcosahedronGeometry'); } },
    MeshBasicMaterial: class extends Material { constructor(o) { super('MeshBasicMaterial', o); } },
    MeshToonMaterial: class extends Material { constructor(o) { super('MeshToonMaterial', o); } },
    MeshStandardMaterial: class extends Material { constructor(o) { super('MeshStandardMaterial', o); } },
    MeshPhysicalMaterial: class extends Material { constructor(o) { super('MeshPhysicalMaterial', o); } },
    DataTexture: Texture,
    CanvasTexture: Texture,
    PointLight: class extends Obj3D { constructor() { super(); } },
    RedFormat: 1028,
    NearestFilter: 1003,
    DoubleSide: 2,
    BackSide: 1,
    RepeatWrapping: 1000,
    SRGBColorSpace: 'srgb'
  };
}

function makeMockCanvasDocument() {
  const mkCtx = () => ({
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'butt', font: '', textAlign: 'left', textBaseline: 'alphabetic',
    fillRect() {}, strokeRect() {}, clearRect() {},
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {},
    arc() {}, ellipse() {}, fill() {}, stroke() {}, fillText() {},
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText: (t) => ({ width: String(t || '').length * 8 })
  });
  return {
    readyState: 'complete',
    createElement(tag) {
      if (tag === 'canvas') {
        return { width: 0, height: 0, getContext: (t) => (t === '2d' ? mkCtx() : null) };
      }
      return { style: {}, children: [], appendChild() {}, addEventListener() {}, setAttribute() {}, remove() {} };
    },
    addEventListener() {}
  };
}

function loadEnv(withDocument) {
  const T = makeThreeStub();
  const win = {
    addEventListener() {},
    removeEventListener() {},
    localStorage: { _d: {}, getItem(k) { return this._d[k] || null; }, setItem(k, v) { this._d[k] = String(v); } }
  };
  const ctx = Object.assign(win, {
    window: win,
    THREE: T,
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, JSON, Set, Map,
    Uint8Array, Uint32Array, parseInt, parseFloat, isNaN, isFinite,
    setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}
  });
  if (withDocument) ctx.document = makeMockCanvasDocument();
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), ctx, { filename: 'pet-core.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8'), ctx, { filename: 'pet-3d.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-avatar.js'), 'utf8'), ctx, { filename: 'pet-avatar.js' });
  ctx.Pet3D._setThree(T);
  return { ctx, T, Pet3D: ctx.Pet3D, I: ctx.Pet3D._i(), PetAvatar: ctx.PetAvatar };
}

function countNodes(obj) {
  let n = 1;
  if (obj && Array.isArray(obj.children)) {
    for (const c of obj.children) n += countNodes(c);
  }
  return n;
}

function collectMeshes(obj, out = []) {
  if (!obj) return out;
  if (obj.material) out.push(obj);
  if (Array.isArray(obj.children)) {
    for (const c of obj.children) collectMeshes(c, out);
  }
  return out;
}

// ===== 1. Headless Node safety (no document) =====
{
  const { Pet3D, I, PetAvatar } = loadEnv(false);
  assert.strictEqual(Pet3D.furTex({ pattern: 'tabby' }), null, 'furTex must return null without document');
  assert.strictEqual(Pet3D.scaleTex({ style: 'iguana' }), null, 'scaleTex must return null without document');
  assert.strictEqual(Pet3D.shellTex({ striped: true }), null, 'shellTex must return null without document');
  assert.strictEqual(Pet3D.featherTex({ base: '#6ac44a' }), null, 'featherTex must return null without document');
  assert.strictEqual(Pet3D.woodTex(), null, 'woodTex must return null without document');
  assert.strictEqual(Pet3D.woodBumpTex(), null, 'woodBumpTex must return null without document');
  assert.strictEqual(Pet3D.fabricTex({ style: 'denim' }), null, 'fabricTex must return null without document');
  assert.strictEqual(Pet3D.getTexCacheSize(), 0, 'No textures should be cached in headless mode');

  const testBreeds = ['orange', 'tabby', 'calico', 'ragdoll', 'shiba', 'akita', 'borderCollie', 'golden', 'stripedTurtle', 'slider', 'iguana', 'leo', 'leoBW', 'ash', 'budgie'];
  for (const bid of testBreeds) {
    const g = I.buildPet({ breedId: bid, bcs: 5, muscle: 0 });
    assert(g && g.userData && g.userData.torso, `Headless buildPet(${bid}) must succeed`);
  }
  const av = PetAvatar.build({ g: 'm', top: 14, bot: 4 });
  assert(av && av.userData, 'Headless buildAvatar with denim must succeed');
  console.log('PASS [1/5]: Headless Node safety (all 7 generators return null & all breeds/avatar build cleanly)');
}

// ===== 2. Mock canvas: colorSpace, bumpScale, and cache pool =====
{
  const { Pet3D, T } = loadEnv(true);
  Pet3D.clearTexCache(true);
  assert.strictEqual(Pet3D.getTexCacheSize(), 0);

  // furTex patterns
  const fTabby = Pet3D.furTex({ pattern: 'tabby', base: '#f0922b', col2: '#ffd9a8', col3: '#d9741a' });
  assert(fTabby && fTabby.map && fTabby.bumpMap, 'furTex tabby must return map and bumpMap');
  assert.strictEqual(fTabby.map.colorSpace, T.SRGBColorSpace, 'furTex diffuse map must use SRGBColorSpace');
  assert.notStrictEqual(fTabby.bumpMap.colorSpace, T.SRGBColorSpace, 'furTex bumpMap must remain linear');
  assert(fTabby.bumpScale >= 0.015 && fTabby.bumpScale <= 0.03, `furTex bumpScale must be in [0.015, 0.03], got ${fTabby.bumpScale}`);

  // bumpScale clamping check
  const fLow = Pet3D.furTex({ pattern: 'solid', base: '#aa8866', bumpScale: 0.001 });
  const fHigh = Pet3D.furTex({ pattern: 'solid', base: '#aa8866', bumpScale: 0.5 });
  assert.strictEqual(fLow.bumpScale, 0.015, 'furTex bumpScale lower bound clamped to 0.015');
  assert.strictEqual(fHigh.bumpScale, 0.03, 'furTex bumpScale upper bound clamped to 0.03');

  // Cache hit returns identical object & does not grow cache
  const sizeBefore = Pet3D.getTexCacheSize();
  const fTabby2 = Pet3D.furTex({ pattern: 'tabby', base: '#F0922B', col2: '#FFD9A8', col3: '#D9741A' });
  assert.strictEqual(fTabby2, fTabby, 'furTex cache must hit regardless of hex case');
  assert.strictEqual(Pet3D.getTexCacheSize(), sizeBefore, 'Cache hit must not increase cache size');

  // scaleTex, shellTex, featherTex
  const scIg = Pet3D.scaleTex({ style: 'iguana' });
  assert(scIg && scIg.map.colorSpace === T.SRGBColorSpace && scIg.bumpMap.colorSpace !== T.SRGBColorSpace);
  const scGk = Pet3D.scaleTex({ style: 'gecko' });
  assert(scGk && scGk.map.colorSpace === T.SRGBColorSpace && scGk.bumpMap.colorSpace !== T.SRGBColorSpace);
  const shT = Pet3D.shellTex({ striped: true });
  assert(shT && shT.map.colorSpace === T.SRGBColorSpace && shT.bumpMap.colorSpace !== T.SRGBColorSpace);
  const fth = Pet3D.featherTex({ base: '#6ac44a', bars: true });
  assert(fth && fth.map.colorSpace === T.SRGBColorSpace && fth.bumpMap.colorSpace !== T.SRGBColorSpace);

  // woodTex & woodBumpTex
  const wDiff = Pet3D.woodTex();
  const wDiff2 = Pet3D.woodTex();
  assert(wDiff && wDiff === wDiff2 && wDiff.colorSpace === T.SRGBColorSpace, 'woodTex must be cached & sRGB');
  const wBump = Pet3D.woodBumpTex();
  assert(wBump && wBump.bumpMap && wBump.roughnessMap, 'woodBumpTex must return bumpMap & roughnessMap');
  assert.notStrictEqual(wBump.bumpMap.colorSpace, T.SRGBColorSpace, 'woodBumpTex bumpMap must remain linear');
  assert.notStrictEqual(wBump.roughnessMap.colorSpace, T.SRGBColorSpace, 'woodBumpTex roughnessMap must remain linear');

  // fabricTex styles
  for (const style of ['weave', 'rug', 'denim', 'knit']) {
    const fb = Pet3D.fabricTex({ style, color: '#4d6f9a' });
    assert(fb && fb.map && fb.bumpMap && fb.roughnessMap, `fabricTex(${style}) must return map, bumpMap, roughnessMap`);
    assert.strictEqual(fb.map.colorSpace, T.SRGBColorSpace, `fabricTex(${style}) map must be sRGB`);
    assert.notStrictEqual(fb.bumpMap.colorSpace, T.SRGBColorSpace, `fabricTex(${style}) bumpMap must be linear`);
    assert.notStrictEqual(fb.roughnessMap.colorSpace, T.SRGBColorSpace, `fabricTex(${style}) roughnessMap must be linear`);
  }
  const fbBumpOnly = Pet3D.fabricTex({ style: 'rug', bumpOnly: true });
  assert.strictEqual(fbBumpOnly.map, null, 'fabricTex bumpOnly must have null map');
  assert(fbBumpOnly.bumpMap && fbBumpOnly.roughnessMap, 'fabricTex bumpOnly must still provide bumpMap & roughnessMap');

  // clearTexCache(true) disposes textures & resets count
  Pet3D.clearTexCache(true);
  assert.strictEqual(Pet3D.getTexCacheSize(), 0, 'clearTexCache must reset count to 0');
  assert.strictEqual(fTabby.map.disposed, true, 'clearTexCache(true) must dispose diffuse map');
  assert.strictEqual(fTabby.bumpMap.disposed, true, 'clearTexCache(true) must dispose bumpMap');
  assert.strictEqual(wBump.roughnessMap.disposed, true, 'clearTexCache(true) must dispose roughnessMap');
  console.log('PASS [2/5]: All texture generators, sRGB vs linear colorSpace, bumpScale bounds & cache disposal verified');
}

// ===== 3. High-recognition breeds texture application & floating mesh reduction =====
{
  const envTex = loadEnv(true);
  const envHeadless = loadEnv(false);

  const highRecBreeds = ['orange', 'tabby', 'calico', 'ragdoll', 'shiba', 'borderCollie', 'golden', 'stripedTurtle', 'iguana', 'leo', 'leoBW', 'ash', 'budgie'];
  for (const bid of highRecBreeds) {
    const g = envTex.I.buildPet({ breedId: bid, bcs: 5, muscle: 0 });
    const mat = g.userData.torso.material;
    assert(mat && mat.map && mat.bumpMap, `Breed ${bid} torso must have diffuse map and bumpMap`);
    assert.strictEqual(mat.map.colorSpace, envTex.T.SRGBColorSpace, `Breed ${bid} torso map must be SRGBColorSpace`);
    assert.notStrictEqual(mat.bumpMap.colorSpace, envTex.T.SRGBColorSpace, `Breed ${bid} torso bumpMap must be linear`);
  }

  // Verify reduced floating overlay meshes when textures are active
  for (const bid of ['orange', 'tabby', 'calico', 'stripedTurtle', 'iguana', 'leo']) {
    const nTex = countNodes(envTex.I.buildPet({ breedId: bid, bcs: 5, muscle: 0 }));
    const nHeadless = countNodes(envHeadless.I.buildPet({ breedId: bid, bcs: 5, muscle: 0 }));
    assert(nTex < nHeadless, `Breed ${bid} should reduce floating marking meshes when texture is active (${nTex} < ${nHeadless})`);
  }
  console.log('PASS [3/5]: High-recognition breeds textured & protruding floating marking meshes reduced');
}

// ===== 4. Avatar denim & knitwear procedural fabric textures =====
{
  const { PetAvatar, T } = loadEnv(true);
  // Denim jacket (top=14) + wide dark jeans (bottom=4)
  const avDenim = PetAvatar.build({ g: 'm', top: 14, bottom: 4, topCol: 0, botCol: 0 });
  const denimMeshes = collectMeshes(avDenim).filter((m) => m.material && m.material.map && m.material.bumpMap && m.material.roughnessMap);
  assert(denimMeshes.length >= 6, `Denim avatar should have >= 6 textured denim meshes, got ${denimMeshes.length}`);
  assert.strictEqual(denimMeshes[0].material.map.colorSpace, T.SRGBColorSpace);

  // Knit sweater (top=10) + light blue jeans (bottom=5)
  const avKnit = PetAvatar.build({ g: 'f', top: 10, bottom: 5, topCol: 2, botCol: 0 });
  const knitMeshes = collectMeshes(avKnit).filter((m) => m.material && m.material.map && m.material.bumpMap && m.material.roughnessMap);
  assert(knitMeshes.length >= 6, `Knit + jeans avatar should have >= 6 textured fabric meshes, got ${knitMeshes.length}`);
  console.log('PASS [4/5]: Avatar denim & knitwear fabric textures applied cleanly');
}

// ===== 5. Toon mode compatibility (strips roughnessMap, keeps map/bumpMap) =====
{
  const { Pet3D } = loadEnv(true);
  Pet3D.setQuality('toon');
  const fb = Pet3D.fabricTex({ style: 'weave', color: '#9fb8a1' });
  const m = Pet3D.texMat('fabric', '#9fb8a1', fb);
  assert.strictEqual(m.type, 'MeshToonMaterial', 'toon mode must produce MeshToonMaterial');
  assert(m.map, 'toon mode keeps diffuse map');
  assert.strictEqual(m.roughnessMap, undefined, 'toon mode strips roughnessMap cleanly');
  Pet3D.setQuality('realistic');
  console.log('PASS [5/5]: Toon quality degradation strips roughnessMap while preserving diffuse map');
}

console.log('ALL PHASE 3 PROCEDURAL TEXTURE TESTS PASSED!');
