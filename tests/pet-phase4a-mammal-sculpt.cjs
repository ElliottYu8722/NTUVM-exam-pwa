#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function makeThreeMock({ fullGeom = true } = {}) {
  class V2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  }
  class V3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new V3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  }
  class Euler {
    constructor() { this.x = 0; this.y = 0; this.z = 0; this.order = 'XYZ'; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  class Obj {
    constructor() {
      this.position = new V3();
      this.rotation = new Euler();
      this.scale = new V3(1, 1, 1);
      this.children = [];
      this.userData = {};
      this.visible = true;
      this.matrix = {};
    }
    add(...items) {
      items.forEach((c) => { if (c) { c.parent = this; this.children.push(c); } });
      return this;
    }
    updateMatrix() {}
    traverse(fn) { fn(this); this.children.forEach((c) => c.traverse && c.traverse(fn)); }
  }
  class Group extends Obj {}
  class Mesh extends Obj {
    constructor(geometry, material) {
      super();
      this.geometry = geometry;
      this.material = material;
      this.isMesh = true;
    }
  }
  class InstancedMesh extends Mesh {
    constructor(g, m, count) { super(g, m); this.count = count; this.instanceMatrix = { needsUpdate: false }; }
    setMatrixAt() {}
  }
  class BufferAttr {
    constructor(arr, itemSize) {
      this.array = Float32Array.from(arr);
      this.itemSize = itemSize;
      this.count = Math.floor(this.array.length / itemSize);
      this.needsUpdate = false;
    }
    getX(i) { return this.array[i * this.itemSize]; }
    getY(i) { return this.array[i * this.itemSize + 1]; }
    getZ(i) { return this.array[i * this.itemSize + 2]; }
    setXYZ(i, x, y, z) {
      this.array[i * this.itemSize] = x;
      this.array[i * this.itemSize + 1] = y;
      this.array[i * this.itemSize + 2] = z;
    }
    setXY(i, u, v) {
      this.array[i * this.itemSize] = u;
      this.array[i * this.itemSize + 1] = v;
    }
  }
  class Geo {
    constructor(type, ...args) {
      this.type = type;
      this.args = args;
      this.userData = {};
      this.attributes = {};
      this._disposed = false;
    }
    rotateX(a) {
      if (this.attributes.position && Math.abs(a - Math.PI / 2) < 1e-3) {
        const pos = this.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          pos.setXYZ(i, x, -z, y);
        }
      }
      return this;
    }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    computeVertexNormals() { this._normalsComputed = true; }
    dispose() { this._disposed = true; }
  }
  class Color {
    constructor(c) { this.c = c; }
    clone() { return new Color(this.c); }
    multiplyScalar() { return this; }
    offsetHSL() { return this; }
  }
  class Mat {
    constructor(type, o = {}) { Object.assign(this, o); this._matType = type; }
    clone() { return new Mat(this._matType, this); }
    dispose() { this._disposed = true; }
  }
  class CanvasTexture {
    constructor(canvas) {
      this.image = canvas;
      this.wrapS = 0; this.wrapT = 0;
      this.repeat = { x: 1, y: 1, set(a, b) { this.x = a; this.y = b; } };
      this.colorSpace = '';
      this.needsUpdate = false;
    }
    dispose() { this._disposed = true; }
  }
  class Shape {
    moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} absarc() {} closePath() {}
  }

  const T = {
    DoubleSide: 2, BackSide: 1, FrontSide: 0, RepeatWrapping: 1000, SRGBColorSpace: 'srgb',
    Group, Mesh, InstancedMesh, Object3D: Obj, Vector3: V3, Color, CanvasTexture, Shape,
    DataTexture: class DataTexture { constructor(d, w, h) { this.data = d; this.w = w; this.h = h; } },
    SphereGeometry: class SphereGeometry extends Geo { constructor(...a) { super('Sphere', ...a); } },
    BoxGeometry: class BoxGeometry extends Geo { constructor(...a) { super('Box', ...a); } },
    CylinderGeometry: class CylinderGeometry extends Geo { constructor(...a) { super('Cylinder', ...a); } },
    CapsuleGeometry: class CapsuleGeometry extends Geo { constructor(...a) { super('Capsule', ...a); } },
    ConeGeometry: class ConeGeometry extends Geo { constructor(...a) { super('Cone', ...a); } },
    TorusGeometry: class TorusGeometry extends Geo { constructor(...a) { super('Torus', ...a); } },
    PlaneGeometry: class PlaneGeometry extends Geo { constructor(...a) { super('Plane', ...a); } },
    CircleGeometry: class CircleGeometry extends Geo { constructor(...a) { super('Circle', ...a); } },
    ShapeGeometry: class ShapeGeometry extends Geo { constructor(...a) { super('Shape', ...a); } },
    OctahedronGeometry: class OctahedronGeometry extends Geo { constructor(...a) { super('Octahedron', ...a); } },
    MeshBasicMaterial: class MeshBasicMaterial extends Mat { constructor(o) { super('Basic', o); } },
    MeshToonMaterial: class MeshToonMaterial extends Mat { constructor(o) { super('Toon', o); } },
    MeshStandardMaterial: class MeshStandardMaterial extends Mat { constructor(o) { super('Standard', o); } },
    MeshPhysicalMaterial: class MeshPhysicalMaterial extends Mat { constructor(o) { super('Physical', o); } },
  };

  if (fullGeom) {
    T.Vector2 = V2;
    T.LatheGeometry = class LatheGeometry extends Geo {
      constructor(points, segments = 12, phiStart = 0, phiLength = Math.PI * 2) {
        super('Lathe', points, segments, phiStart, phiLength);
        const pos = [];
        const uv = [];
        for (let si = 0; si <= segments; si++) {
          const phi = phiStart + (si / segments) * phiLength;
          const sinP = Math.sin(phi), cosP = Math.cos(phi);
          for (let pi = 0; pi < points.length; pi++) {
            const p = points[pi];
            pos.push(p.x * sinP, p.y, p.x * cosP);
            uv.push(si / segments, pi / Math.max(1, points.length - 1));
          }
        }
        this.attributes.position = new BufferAttr(pos, 3);
        this.attributes.uv = new BufferAttr(uv, 2);
      }
    };
    T.CatmullRomCurve3 = class CatmullRomCurve3 {
      constructor(points) { this.points = points; }
      getPointAt(t) {
        const n = this.points.length - 1;
        const f = Math.max(0, Math.min(1, t)) * n;
        const i = Math.min(n - 1, Math.floor(f));
        const a = f - i;
        const p0 = this.points[i], p1 = this.points[i + 1];
        return new V3(p0.x + (p1.x - p0.x) * a, p0.y + (p1.y - p0.y) * a, p0.z + (p1.z - p0.z) * a);
      }
    };
    T.TubeGeometry = class TubeGeometry extends Geo {
      constructor(curve, tubularSegments = 20, radius = 0.05, radialSegments = 8) {
        super('Tube', curve, tubularSegments, radius, radialSegments);
        const pos = [];
        for (let ti = 0; ti <= tubularSegments; ti++) {
          const c = curve.getPointAt(ti / tubularSegments);
          for (let ri = 0; ri <= radialSegments; ri++) {
            const a = (ri / radialSegments) * Math.PI * 2;
            pos.push(c.x + Math.cos(a) * radius, c.y, c.z + Math.sin(a) * radius);
          }
        }
        this.attributes.position = new BufferAttr(pos, 3);
      }
    };
  }
  return T;
}

function makeCanvasDoc() {
  const stats = { ellipses: 0, arcs: 0, radialGrads: 0 };
  return {
    stats,
    document: {
      readyState: 'complete',
      createElement(tag) {
        if (tag !== 'canvas') return {};
        return {
          width: 128,
          height: 128,
          getContext() {
            return {
              fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'round',
              fillRect() {},
              beginPath() {}, closePath() {}, fill() {}, stroke() {},
              moveTo() {}, lineTo() {}, quadraticCurveTo() {},
              arc() { stats.arcs++; },
              ellipse() { stats.ellipses++; },
              createLinearGradient() { return { addColorStop() {} }; },
              createRadialGradient() { stats.radialGrads++; return { addColorStop() {} }; },
            };
          }
        };
      }
    }
  };
}

function loadPet3D({ fullGeom = true, withCanvas = true } = {}) {
  const T = makeThreeMock({ fullGeom });
  const canvasEnv = withCanvas ? makeCanvasDoc() : null;
  const ctx = {
    window: null,
    console,
    Math, Date, Object, Array, Number, String, Boolean, JSON, RegExp, Error,
    Float32Array, Uint8Array,
    setTimeout, clearTimeout, setInterval, clearInterval,
    document: canvasEnv ? canvasEnv.document : undefined,
    addEventListener() {},
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8'), ctx, { filename: 'pet-3d.js' });
  ctx.Pet3D._setThree(T);
  return { Pet3D: ctx.Pet3D, i: ctx.Pet3D._i(), stats: canvasEnv ? canvasEnv.stats : null };
}

function makePet(breedId, overrides = {}) {
  return Object.assign({
    id: 'p_' + breedId,
    breedId,
    bcs: 5,
    muscle: 0.4,
    happy: 85,
    wear: '',
    items: { clothes: {} },
    equip: {}
  }, overrides);
}

// ── Test 1: Full geometry + canvas mode ──────────────────────────────────────
const env = loadPet3D({ fullGeom: true, withCanvas: true });
const { Pet3D, i, stats } = env;

// 1A. Exported helpers check
const expectedHelpers = [
  'sculptedTorsoGeo', 'taperedLimbGeo', 'sculptedPaw', 'curvedTail',
  'irisTex', 'buildLayeredEye', 'sculptedEarPinna', 'sculptedMuzzle',
  'teardropTuftGeo', 'addLongHairTufts', 'clearSculptGeoCache', 'getSculptGeoCacheSize'
];
expectedHelpers.forEach((fn) => {
  assert.strictEqual(typeof Pet3D[fn], 'function', `Pet3D.${fn} must be exported`);
  assert.strictEqual(typeof i[fn], 'function', `Pet3D._i().${fn} must be exported`);
});

// 1B. Sculpted torso uses LatheGeometry, scales with BCS/muscle, and maps dorsal-ventral UVs
const leanDogGeo = Pet3D.sculptedTorsoGeo({ sp: 'dog', bcs: 3, muscle: 0.8 });
const chubbyDogGeo = Pet3D.sculptedTorsoGeo({ sp: 'dog', bcs: 8, muscle: 0.1 });
assert.strictEqual(leanDogGeo.type, 'Lathe', 'Sculpted torso must use LatheGeometry when available');
assert.strictEqual(leanDogGeo._normalsComputed, true, 'Sculpted torso must recompute vertex normals');
assert(leanDogGeo.attributes.uv && leanDogGeo.attributes.uv.count === leanDogGeo.attributes.position.count, 'Torso must have valid UV attributes');
// Verify lean dog has tighter waist than chubby dog around z ~ -0.2
function avgWaistRadius(geo) {
  const pos = geo.attributes.position;
  let sum = 0, n = 0;
  for (let k = 0; k < pos.count; k++) {
    const z = pos.getZ(k);
    if (z > -0.35 && z < -0.05) {
      sum += Math.hypot(pos.getX(k), pos.getY(k));
      n++;
    }
  }
  return n ? sum / n : 0;
}
assert(avgWaistRadius(leanDogGeo) < avgWaistRadius(chubbyDogGeo), 'Lower BCS torso must have a tighter waist tuck than high BCS torso');

// 1C. Double-layered 3D eyeballs: cat slit pupil vs dog round pupil + glossy cornea + eyelids
const catEye = Pet3D.buildLayeredEye({ radius: 0.07, side: -1, sp: 'cat', irisCol: '#388ce6' });
const dogEye = Pet3D.buildLayeredEye({ radius: 0.07, side: 1, sp: 'dog', irisCol: '#6e3f1d' });
assert.strictEqual(catEye.group.userData.pupilShape, 'slit', 'Cat eye must use vertical slit pupil');
assert.strictEqual(dogEye.group.userData.pupilShape, 'round', 'Dog eye must use round pupil');
assert(catEye.pupilMesh.scale.x < catEye.pupilMesh.scale.y, 'Cat pupil mesh must be vertically elliptical');
assert.strictEqual(dogEye.pupilMesh.scale.x, dogEye.pupilMesh.scale.y, 'Dog pupil mesh must be round');
assert.strictEqual(catEye.corneaMesh.material.transparent, true, 'Outer cornea must be transparent');
assert.strictEqual(catEye.corneaMesh.material.clearcoat, 1.0, 'Outer cornea must use glossy eye clearcoat material');
assert.strictEqual(catEye.eyelids.children.length, 2, 'Eyelids must include upper and lower arcs');
assert(stats.ellipses >= 1 && stats.radialGrads >= 2, 'irisTex must draw radial iris gradient and cat elliptical slit');

// 1D. Build diverse dog & cat breeds and verify anatomy, ears, tails, paws, and U baselines
const testBreeds = [
  { id: 'shiba', sp: 'dog', ear: 'prick', longHair: false },
  { id: 'golden', sp: 'dog', ear: 'floppy', longHair: true },
  { id: 'samoyed', sp: 'dog', ear: 'prick', longHair: true },
  { id: 'pom', sp: 'dog', ear: 'prick', longHair: true },
  { id: 'cockerBrown', sp: 'dog', ear: 'cocker', longHair: true },
  { id: 'borderCollie', sp: 'dog', ear: 'collie', longHair: false },
  { id: 'americanBully', sp: 'dog', ear: 'bully', longHair: false },
  { id: 'ragdoll', sp: 'cat', ear: 'cat', longHair: true },
  { id: 'persian', sp: 'cat', ear: 'cat', longHair: true },
  { id: 'schnauzer', sp: 'dog', ear: 'fold', longHair: false },
  { id: 'maltese', sp: 'dog', ear: 'long', longHair: false },
  { id: 'ash', sp: 'cat', ear: 'cat', longHair: false },
  { id: 'flatCatOrange', sp: 'cat', ear: 'flatcat', longHair: false },
];

testBreeds.forEach(({ id, sp, ear, longHair }) => {
  const g = i.buildPet(makePet(id), 1);
  const U = g.userData;
  assert(U.upper && U.torso && U.head && U.mouth && U.jaw && U.tail, `${id}: required U anchors must exist`);
  assert.strictEqual(U.legs.length, 4, `${id}: must have 4 legs`);
  assert.strictEqual(U.ears.length, 2, `${id}: must have 2 ears`);
  assert.strictEqual(U.eyes.length, 2, `${id}: must have 2 eyes`);
  assert.strictEqual(U.brows.length, 2, `${id}: must have 2 brows`);
  assert.strictEqual(U.cheeks.length, 2, `${id}: must have 2 cheeks`);
  assert.strictEqual(U.eyelids.length, 2, `${id}: must have 2 sculpted eyelid groups`);
  assert(U.tw > 0 && U.th > 0 && U.tl > 0 && U.hr > 0, `${id}: dimension baselines tw/th/tl/hr must remain positive`);
  assert.strictEqual(U.torso.geometry.type, 'Lathe', `${id}: torso must use sculpted LatheGeometry`);
  // Verify eyes pupil shape matches species
  assert.strictEqual(U.eyes[0].userData.pupilShape, sp === 'cat' ? 'slit' : 'round', `${id}: pupilShape must match species`);
  // Verify ears use sculptedEarPinna
  const em = U.ears[0].children[0];
  assert.strictEqual(em.userData.sculpted, 'earPinna', `${id}: ear must use sculptedEarPinna`);
  assert.strictEqual(em.userData.earType, ear, `${id}: earType must match ${ear}`);
  // Verify sculpted paw present in leg pivot
  const hasPaw = U.legs[0].children.some((c) => c.userData && c.userData.sculpted === 'paw');
  assert(hasPaw, `${id}: leg must contain sculptedPaw group`);
  // Verify curvedTail present in U.tail
  const hasTail = U.tail.children.some((c) => c.userData && c.userData.sculpted === 'tail');
  assert(hasTail, `${id}: tail must contain curvedTail group`);
  // Verify long-hair tufts on designated long-hair breeds
  if (longHair) {
    assert(Array.isArray(U.longHairTufts) && U.longHairTufts.length >= 10, `${id}: long-hair breed must have >= 10 layered fur tufts`);
  }
});

// 1E. Outfit compatibility across dog & cat with representative outfits
const sampleOutfits = ['sweater', 'cape', 'bowtie', 'grad', 'angel', 'detective', 'chef', 'santa', 'bee', 'dino'];
['golden', 'ragdoll', 'borderCollie', 'flatCatOrange', 'ash'].forEach((bid) => {
  sampleOutfits.forEach((wear) => {
    const p = makePet(bid, { wear, items: { clothes: { [wear]: true } } });
    const g = i.buildPet(p, 1);
    assert(g.userData.torso && g.userData.head && g.userData.tail, `${bid} with outfit ${wear} must build cleanly`);
  });
});

// 1F. Geometry cache clear
assert(Pet3D.getSculptGeoCacheSize() > 0, 'Sculpt geometry cache must be populated');
Pet3D.clearSculptGeoCache(true);
assert.strictEqual(Pet3D.getSculptGeoCacheSize(), 0, 'clearSculptGeoCache must reset cache size to 0');

// ── Test 2: Minimal headless mock fallback (no Lathe/Tube/Canvas) ────────────
const headless = loadPet3D({ fullGeom: false, withCanvas: false });
['golden', 'ragdoll', 'borderCollie', 'ash', 'flatCatGray', 'cockerBrown', 'americanBully'].forEach((bid) => {
  const g = headless.i.buildPet(makePet(bid), 1);
  const U = g.userData;
  assert.strictEqual(U.torso.geometry.type, 'Sphere', `${bid}: headless torso must fall back cleanly to SphereGeometry`);
  assert.strictEqual(U.eyes.length, 2, `${bid}: headless eyes must build cleanly`);
  assert.strictEqual(U.ears.length, 2, `${bid}: headless ears must build cleanly`);
  assert(U.tail.children.length >= 1, `${bid}: headless curvedTail must build segmented fallback`);
});

console.log('PASS: Phase 4A mammal anatomical sculpting, double-layered eyes, thin-walled ears, curved tails, long-hair tufts & outfit compatibility verified');
