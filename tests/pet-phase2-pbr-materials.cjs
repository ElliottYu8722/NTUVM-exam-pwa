'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeThreeMock(opts = {}) {
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    clone() { return new Vec3(this.x, this.y, this.z); }
  }
  class Color {
    constructor(v) { this.value = v; }
    set(v) { this.value = v; return this; }
    getHex() {
      if (typeof this.value === 'number') return this.value;
      if (typeof this.value === 'string' && this.value[0] === '#') {
        return parseInt(this.value.slice(1), 16) || 0;
      }
      return 0;
    }
  }
  class Obj3D {
    constructor() {
      this.children = [];
      this.position = new Vec3();
      this.rotation = Object.assign(new Vec3(), { order: 'XYZ' });
      this.scale = new Vec3(1, 1, 1);
      this.userData = {};
      this.visible = true;
      this.name = '';
    }
    add(...items) {
      for (const it of items) {
        if (!it) continue;
        it.parent = this;
        this.children.push(it);
      }
      return this;
    }
    remove(it) {
      const i = this.children.indexOf(it);
      if (i >= 0) this.children.splice(i, 1);
      return this;
    }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translateX() { return this; }
    translateY() { return this; }
    translateZ() { return this; }
    lookAt() {}
    traverse(fn) {
      fn(this);
      for (const c of this.children) {
        if (c && typeof c.traverse === 'function') c.traverse(fn);
      }
    }
  }
  class Group extends Obj3D { constructor() { super(); this.isGroup = true; } }
  class Mesh extends Obj3D {
    constructor(g, m) {
      super();
      this.isMesh = true;
      this.geometry = g;
      this.material = m;
    }
  }
  class BaseGeo {
    constructor(type) { this.type = type; }
    scale() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    dispose() {}
  }
  class BaseMat {
    constructor(type, params = {}) {
      this.type = type;
      Object.assign(this, params);
      this.color = new Color(params.color !== undefined ? params.color : 0xffffff);
      this._disposed = false;
    }
    dispose() { this._disposed = true; }
  }
  class MeshToonMaterial extends BaseMat { constructor(p) { super('MeshToonMaterial', p); } }
  class MeshBasicMaterial extends BaseMat { constructor(p) { super('MeshBasicMaterial', p); } }
  class MeshStandardMaterial extends BaseMat { constructor(p) { super('MeshStandardMaterial', p); } }
  class MeshPhysicalMaterial extends BaseMat { constructor(p) { super('MeshPhysicalMaterial', p); } }
  class MeshPhongMaterial extends BaseMat { constructor(p) { super('MeshPhongMaterial', p); } }

  const THREE = {
    FrontSide: 0,
    BackSide: 1,
    DoubleSide: 2,
    RedFormat: 1028,
    NearestFilter: 1003,
    SRGBColorSpace: 'srgb',
    ACESFilmicToneMapping: 4,
    NoToneMapping: 0,
    PCFSoftShadowMap: 2,
    Vector3: Vec3,
    Vector2: Vec3,
    Color,
    Object3D: Obj3D,
    Group,
    Mesh,
    Scene: Group,
    Sprite: Obj3D,
    SpriteMaterial: class extends BaseMat { constructor(p) { super('SpriteMaterial', p); } },
    DataTexture: class { constructor() { this.needsUpdate = false; } dispose() {} },
    CanvasTexture: class { constructor() { this.needsUpdate = false; } dispose() {} },
    SphereGeometry: class extends BaseGeo { constructor() { super('Sphere'); } },
    BoxGeometry: class extends BaseGeo { constructor() { super('Box'); } },
    CylinderGeometry: class extends BaseGeo { constructor() { super('Cylinder'); } },
    ConeGeometry: class extends BaseGeo { constructor() { super('Cone'); } },
    TorusGeometry: class extends BaseGeo { constructor() { super('Torus'); } },
    CircleGeometry: class extends BaseGeo { constructor() { super('Circle'); } },
    PlaneGeometry: class extends BaseGeo { constructor() { super('Plane'); } },
    RingGeometry: class extends BaseGeo { constructor() { super('Ring'); } },
    CapsuleGeometry: class extends BaseGeo { constructor() { super('Capsule'); } },
    DodecahedronGeometry: class extends BaseGeo { constructor() { super('Dodecahedron'); } },
    OctahedronGeometry: class extends BaseGeo { constructor() { super('Octahedron'); } },
    IcosahedronGeometry: class extends BaseGeo { constructor() { super('Icosahedron'); } },
    LatheGeometry: class extends BaseGeo { constructor() { super('Lathe'); } },
    TubeGeometry: class extends BaseGeo { constructor() { super('Tube'); } },
    CatmullRomCurve3: class { constructor(pts) { this.pts = pts; } },
    Shape: class {
      moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} absarc() {} closePath() {}
    },
    ExtrudeGeometry: class extends BaseGeo { constructor() { super('Extrude'); } },
    ShapeGeometry: class extends BaseGeo { constructor() { super('Shape'); } },
    MeshToonMaterial,
    MeshBasicMaterial,
    MeshPhongMaterial,
  };
  if (opts.withStandard !== false) THREE.MeshStandardMaterial = MeshStandardMaterial;
  if (opts.withPhysical !== false) THREE.MeshPhysicalMaterial = MeshPhysicalMaterial;
  return THREE;
}

function loadEnv(opts = {}) {
  const THREE = makeThreeMock(opts);
  const ctx = {
    window: null,
    globalThis: null,
    THREE,
    console,
    Math,
    Date,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Promise,
    Uint8Array,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    setTimeout,
    clearTimeout,
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    document: {
      readyState: 'loading',
      addEventListener: () => {},
      getElementById: () => null,
      querySelector: () => null,
      createElement: () => ({
        width: 64,
        height: 64,
        getContext: () => ({
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          fillRect() {},
          strokeRect() {},
          beginPath() {},
          moveTo() {},
          lineTo() {},
          stroke() {},
          fill() {},
          arc() {},
          ellipse() {},
          clearRect() {},
          createLinearGradient: () => ({ addColorStop() {} }),
          createRadialGradient: () => ({ addColorStop() {} }),
        }),
      }),
    },
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), ctx, { filename: 'pet-core.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8'), ctx, { filename: 'pet-3d.js' });
  ctx.Pet3D._setThree(THREE);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-avatar.js'), 'utf8'), ctx, { filename: 'pet-avatar.js' });
  return ctx;
}

// 1. PBR Material Factory & Presets
{
  const ctx = loadEnv();
  const { Pet3D } = ctx;
  assert.strictEqual(Pet3D.getQuality(), 'realistic', 'default quality should be realistic');

  const fur = Pet3D.mat('fur', '#c48a52');
  assert.strictEqual(fur.type, 'MeshPhysicalMaterial', 'fur should use MeshPhysicalMaterial when available');
  assert.ok(fur.roughness >= 0.88 && fur.roughness <= 0.95, 'fur roughness 0.88-0.95');
  assert.strictEqual(fur.metalness, 0, 'fur metalness 0');
  assert.ok(fur.sheen > 0, 'fur should have sheen');
  assert.strictEqual(fur._matKind, 'fur');

  const fabric = Pet3D.mat('fabric', '#3a6ea5');
  assert.strictEqual(fabric.type, 'MeshPhysicalMaterial');
  assert.ok(fabric.roughness >= 0.88 && fabric.roughness <= 0.95);
  assert.strictEqual(fabric.metalness, 0);
  assert.ok(fabric.sheen > 0);

  const wet = Pet3D.mat('wet', '#222222');
  assert.strictEqual(wet.type, 'MeshPhysicalMaterial');
  assert.ok(wet.roughness >= 0.08 && wet.roughness <= 0.16);
  assert.strictEqual(wet.clearcoat, 1.0);

  const eye = Pet3D.mat('eye', '#111111');
  assert.strictEqual(eye.type, 'MeshPhysicalMaterial');
  assert.ok(eye.roughness >= 0.08 && eye.roughness <= 0.16);
  assert.strictEqual(eye.clearcoat, 1.0);

  const keratin = Pet3D.mat('keratin', '#6b5038');
  assert.strictEqual(keratin.type, 'MeshStandardMaterial');
  assert.ok(keratin.roughness >= 0.38 && keratin.roughness <= 0.55);

  const wood = Pet3D.mat('wood', '#b98b58');
  assert.strictEqual(wood.type, 'MeshStandardMaterial');
  assert.ok(wood.roughness >= 0.38 && wood.roughness <= 0.55);

  const skin = Pet3D.mat('skin', '#f0c6a8');
  assert.strictEqual(skin.type, 'MeshStandardMaterial');
  assert.ok(skin.roughness >= 0.65 && skin.roughness <= 0.75);

  const metal = Pet3D.mat('metal', '#d4a644');
  assert.strictEqual(metal.type, 'MeshStandardMaterial');
  assert.ok(metal.metalness >= 0.8);
  assert.ok(metal.roughness <= 0.35);

  const glass = Pet3D.mat('glass', '#d8f0ff');
  assert.strictEqual(glass.type, 'MeshPhysicalMaterial');
  assert.strictEqual(glass.transparent, true);
  assert.strictEqual(glass.clearcoat, 1.0);
  assert.strictEqual(glass.depthWrite, false);

  // Material cache hit & normalization
  const fur2 = Pet3D.mat('fur', '#C48A52');
  const fur3 = Pet3D.mat('fur', 0xc48a52);
  assert.strictEqual(fur, fur2, 'case-insensitive hex should hit cache');
  assert.strictEqual(fur, fur3, 'numeric hex should hit same cache entry');

  const furCustom = Pet3D.mat('fur', '#c48a52', { roughness: 0.80 });
  assert.notStrictEqual(fur, furCustom, 'different extra params should miss cache');

  const noCacheA = Pet3D.mat('fur', '#c48a52', { noCache: true });
  const noCacheB = Pet3D.mat('fur', '#c48a52', { noCache: true });
  assert.notStrictEqual(noCacheA, noCacheB, 'noCache should bypass cache');

  const sizeBefore = Pet3D.getMatCacheSize();
  assert.ok(sizeBefore >= 10, 'cache size should reflect created materials');
  const withMap = Pet3D.mat('wood', '#ffffff', { map: { isTexture: true } });
  assert.strictEqual(Pet3D.getMatCacheSize(), sizeBefore, 'textured material should bypass cache');
  assert.strictEqual(withMap.type, 'MeshStandardMaterial');

  // Quality switch to 'toon' falls back to MeshToonMaterial
  Pet3D.setQuality('toon');
  const toonFur = Pet3D.mat('fur', '#c48a52');
  assert.strictEqual(toonFur.type, 'MeshToonMaterial', 'toon quality should return MeshToonMaterial');
  assert.notStrictEqual(toonFur, fur);

  // clearMatCache(true) disposes cached materials and resets count
  Pet3D.clearMatCache(true);
  assert.strictEqual(Pet3D.getMatCacheSize(), 0);
  assert.strictEqual(fur._disposed, true);
  assert.strictEqual(toonFur._disposed, true);
}

// 2. Fallbacks when MeshPhysicalMaterial or MeshStandardMaterial is unavailable
{
  const ctxStdOnly = loadEnv({ withPhysical: false, withStandard: true });
  const furStd = ctxStdOnly.Pet3D.mat('fur', '#c48a52');
  assert.strictEqual(furStd.type, 'MeshStandardMaterial', 'should fall back to MeshStandardMaterial when Physical missing');
  const wetStd = ctxStdOnly.Pet3D.mat('wet', '#222222');
  assert.strictEqual(wetStd.type, 'MeshStandardMaterial');

  const ctxToonOnly = loadEnv({ withPhysical: false, withStandard: false });
  const furToon = ctxToonOnly.Pet3D.mat('fur', '#c48a52');
  assert.strictEqual(furToon.type, 'MeshToonMaterial', 'should fall back to MeshToonMaterial when Standard missing');
}

// 3. outline() behavior in realistic vs toon mode & override
{
  const ctx = loadEnv();
  const { Pet3D, THREE } = ctx;
  const I = Pet3D._i();

  const m1 = new THREE.Mesh(new THREE.SphereGeometry(), Pet3D.mat('fur', '#aa8866'));
  I.outline(m1);
  assert.strictEqual(m1.children.length, 0, 'outline disabled by default in realistic mode');

  const m2 = new THREE.Mesh(new THREE.SphereGeometry(), Pet3D.mat('fur', '#aa8866'));
  I.outline(m2, 1.05, true);
  assert.strictEqual(m2.children.length, 1, 'outline(m, w, true) forces outline in realistic mode');
  assert.strictEqual(m2.children[0].material.side, THREE.BackSide);

  Pet3D.setOutlines(true);
  assert.strictEqual(Pet3D.getOutlines(), true);
  const m3 = new THREE.Mesh(new THREE.SphereGeometry(), Pet3D.mat('fur', '#aa8866'));
  I.outline(m3);
  assert.strictEqual(m3.children.length, 1, 'setOutlines(true) enables outlines in realistic mode');

  Pet3D.setOutlines(null);
  Pet3D.setQuality('toon');
  assert.strictEqual(Pet3D.getOutlines(), true, 'auto outline enabled in toon mode');
  const m4 = new THREE.Mesh(new THREE.SphereGeometry(), Pet3D.mat('fur', '#aa8866'));
  I.outline(m4);
  assert.strictEqual(m4.children.length, 1, 'toon mode adds outline automatically');

  Pet3D.setOutlines(false);
  const m5 = new THREE.Mesh(new THREE.SphereGeometry(), Pet3D.mat('fur', '#aa8866'));
  I.outline(m5);
  assert.strictEqual(m5.children.length, 0, 'setOutlines(false) disables outlines even in toon mode');
}

// 4. End-to-end classification checks for pets, wild animals, outfits, and avatars
{
  const ctx = loadEnv();
  const { Pet3D, PetCore, PetAvatar, THREE } = ctx;
  const I = Pet3D._i();

  function collectKinds(root) {
    const kinds = new Set();
    root.traverse((o) => {
      if (o && o.isMesh && o.material && o.material._matKind) {
        kinds.add(o.material._matKind);
      }
    });
    return kinds;
  }

  // Mammal pet (shiba)
  const shiba = I.buildPet({ breedId: 'shiba', bcs: 5 }, 1);
  const shibaKinds = collectKinds(shiba);
  assert.ok(shibaKinds.has('fur'), 'shiba should have fur');
  assert.ok(shibaKinds.has('eye'), 'shiba should have eye');
  assert.ok(shibaKinds.has('wet'), 'shiba should have wet nose');
  assert.ok(shibaKinds.has('keratin'), 'shiba should have keratin claws/whiskers');

  // Striped turtle (verify no shared material color mutation)
  const baseKeratin = Pet3D.mat('keratin', '#b8a890');
  const beforeHex = baseKeratin.color.getHex();
  const turtle = I.buildPet({ breedId: 'stripedTurtle', bcs: 5 }, 1);
  const turtleKinds = collectKinds(turtle);
  assert.ok(turtleKinds.has('keratin'), 'stripedTurtle should have keratin shell/claws');
  assert.ok(turtleKinds.has('skin'), 'stripedTurtle should have skin limbs');
  assert.strictEqual(baseKeratin.color.getHex(), beforeHex, 'cached keratin material must not be mutated');

  // Frog & Fish
  const frogKinds = collectKinds(I.buildPet({ breedId: 'horned', bcs: 5 }, 1));
  assert.ok(frogKinds.has('wet'), 'frog should use wet material');
  const fishBreed = PetCore.BREEDS.find((b) => b.sp === 'fish');
  assert.ok(fishBreed, 'a fish breed should exist');
  const fishKinds = collectKinds(I.buildPet({ breedId: fishBreed.id, bcs: 5 }, 1));
  assert.ok(fishKinds.has('wet'), 'fish should use wet material');

  // Wild birds & squirrels via createWildBirds / createWildSquirrels
  const birdSys = Pet3D.createWildBirds({ counts: { sparrow: 2 } });
  const birdKinds = collectKinds(birdSys.group);
  assert.ok(birdKinds.has('fur'), 'wild bird plumage uses fur');
  assert.ok(birdKinds.has('eye'), 'wild bird eyes use eye');
  assert.ok(birdKinds.has('keratin'), 'wild bird beak/legs use keratin');

  const sqSys = Pet3D.createWildSquirrels({ count: 2 });
  const sqKinds = collectKinds(sqSys.group);
  assert.ok(sqKinds.has('fur'), 'squirrel uses fur');
  assert.ok(sqKinds.has('wet'), 'squirrel nose uses wet');
  assert.ok(sqKinds.has('wood'), 'squirrel acorn uses wood');

  // Avatar & stroller
  const look = Object.assign({}, PetCore.defaultLook('f'), { glasses: 'round' });
  const avatar = PetAvatar.build(look);
  const avKinds = collectKinds(avatar);
  assert.ok(avKinds.has('skin'), 'avatar should have skin');
  assert.ok(avKinds.has('fur'), 'avatar hair should use fur');
  assert.ok(avKinds.has('fabric'), 'avatar clothing should use fabric');
  assert.ok(avKinds.has('eye'), 'avatar eyes should use eye');
  assert.ok(avKinds.has('keratin') || avKinds.has('metal'), 'avatar shoes/glasses should use keratin or metal');

  const strollerKinds = collectKinds(PetAvatar.stroller('stroller'));
  assert.ok(strollerKinds.has('metal'), 'stroller frame uses metal');
  assert.ok(strollerKinds.has('fabric'), 'stroller body uses fabric');
  assert.ok(strollerKinds.has('keratin'), 'stroller wheels use keratin');

  const npcKinds = collectKinds(PetAvatar.buildHospitalNpc());
  assert.ok(npcKinds.has('skin'), 'hospital NPC should have skin');
  assert.ok(npcKinds.has('fabric'), 'hospital NPC coat/pants should use fabric');
  assert.ok(npcKinds.has('fur'), 'hospital NPC hair should use fur');
  assert.ok(npcKinds.has('eye'), 'hospital NPC eyes should use eye');

  const tankKinds = collectKinds(I.container('tank'));
  assert.ok(tankKinds.has('glass'), 'fish tank container uses glass');
}

console.log('pet-phase2-pbr-materials: ALL TESTS PASSED');
