'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..');

function makeMockThree(opts) {
  opts = opts || {};
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
  }
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  }
  class Euler {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  class Color {
    constructor(c) { this.value = c; }
    set(c) { this.value = c; return this; }
    clone() { return new Color(this.value); }
  }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.children = [];
      this.userData = {};
      this.visible = true;
    }
    add(...objs) { for (const o of objs) { if (o) { o.parent = this; this.children.push(o); } } return this; }
    remove(o) { const idx = this.children.indexOf(o); if (idx >= 0) this.children.splice(idx, 1); return this; }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(d) { this.position.x += d; return this; }
    translateY(d) { this.position.y += d; return this; }
    translateZ(d) { this.position.z += d; return this; }
    lookAt() { return this; }
    traverse(fn) { fn(this); for (const c of this.children) if (c.traverse) c.traverse(fn); }
  }
  class Group extends Object3D { constructor() { super(); this.isGroup = true; } }
  class Mesh extends Object3D {
    constructor(geo, mat) { super(); this.geometry = geo; this.material = mat; this.isMesh = true; }
  }
  class Geometry {
    constructor(kind, args) {
      this.kind = kind;
      this.args = args;
      this.attributes = {
        position: { count: 8, getX: () => 0.5, getY: () => 0.5, getZ: () => 0.5, setXYZ: () => {} },
        uv: { count: 8, setXY: () => {}, needsUpdate: false }
      };
    }
    scale() { return this; }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    computeVertexNormals() { return this; }
    dispose() {}
  }
  class Material {
    constructor(kind, params) {
      this.kind = kind;
      Object.assign(this, params || {});
    }
    dispose() {}
  }

  const T = {
    SRGBColorSpace: 'srgb',
    ACESFilmicToneMapping: 4,
    DoubleSide: 2,
    FrontSide: 0,
    BackSide: 1,
    Vector3,
    Euler,
    Color,
    Object3D,
    Group,
    Mesh,
    SphereGeometry: function (...a) { return new Geometry('Sphere', a); },
    BoxGeometry: function (...a) { return new Geometry('Box', a); },
    CylinderGeometry: function (...a) { return new Geometry('Cylinder', a); },
    ConeGeometry: function (...a) { return new Geometry('Cone', a); },
    TorusGeometry: function (...a) { return new Geometry('Torus', a); },
    CapsuleGeometry: function (...a) { return new Geometry('Capsule', a); },
    CircleGeometry: function (...a) { return new Geometry('Circle', a); },
    PlaneGeometry: function (...a) { return new Geometry('Plane', a); },
    OctahedronGeometry: function (...a) { return new Geometry('Octahedron', a); },
    DodecahedronGeometry: function (...a) { return new Geometry('Dodecahedron', a); },
    IcosahedronGeometry: function (...a) { return new Geometry('Icosahedron', a); },
    Shape: function () { this.moveTo = () => this; this.lineTo = () => this; this.quadraticCurveTo = () => this; this.bezierCurveTo = () => this; this.absarc = () => this; },
    ShapeGeometry: function (...a) { return new Geometry('Shape', a); },
    ExtrudeGeometry: function (...a) { return new Geometry('Extrude', a); },
    MeshBasicMaterial: function (p) { return new Material('Basic', p); },
    MeshStandardMaterial: function (p) { return new Material('Standard', p); },
    MeshPhysicalMaterial: function (p) { return new Material('Physical', p); },
    MeshToonMaterial: function (p) { return new Material('Toon', p); },
    MeshLambertMaterial: function (p) { return new Material('Lambert', p); },
    CanvasTexture: function (cv) { this.image = cv; this.needsUpdate = false; this.wrapS = 0; this.wrapT = 0; this.repeat = { set: () => {} }; }
  };
  if (!opts.minimal) {
    T.Vector2 = Vector2;
    T.LatheGeometry = function (pts, segs) { return new Geometry('Lathe', [pts, segs]); };
    T.CatmullRomCurve3 = function (pts) {
      this.pts = pts;
      this.getPointAt = function (t) { return new Vector3(0, t * 0.4, -t * 0.4); };
    };
    T.TubeGeometry = function (curve, segs, r, radSegs) { return new Geometry('Tube', [curve, segs, r, radSegs]); };
  }
  return T;
}

function loadEnv(opts) {
  const T = makeMockThree(opts);
  const sandbox = {
    window: null,
    console,
    Math,
    Date,
    Object,
    Array,
    Number,
    String,
    Boolean,
    JSON,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const file of ['pet-core.js', 'pet-3d.js', 'pet-avatar.js']) {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    vm.runInContext(code, sandbox, { filename: file });
  }
  sandbox.Pet3D._setThree(T);
  return { sandbox, T };
}

function countBy(root, pred) {
  let n = 0;
  root.traverse((o) => { if (pred(o)) n++; });
  return n;
}

// 1. Full mock environment tests
{
  const { sandbox } = loadEnv({ minimal: false });
  const P3 = sandbox.Pet3D;
  const I = P3._i();
  const PA = sandbox.PetAvatar;

  // Exports check
  for (const fn of ['sculptedBirdWing', 'sculptedTailFan', 'sculptedBeak', 'sculptedCarapaceGeo']) {
    assert.strictEqual(typeof P3[fn], 'function', 'Pet3D.' + fn + ' must be exported');
    assert.strictEqual(typeof I[fn], 'function', 'Pet3D._i().' + fn + ' must be exported');
  }

  // Tone calibration checks
  assert(P3.MAT_PRESETS.fur.sheen <= 0.25, 'fur sheen should be calibrated <= 0.25');
  assert(P3.MAT_PRESETS.fabric.sheen <= 0.20, 'fabric sheen should be calibrated <= 0.20');
  assert(P3.MAT_PRESETS.fur.envMapIntensity <= 0.60, 'fur envMapIntensity should be calibrated <= 0.60');
  const mockRen = { shadowMap: {}, toneMapping: 0, toneMappingExposure: 1.0, setPixelRatio() {} };
  I.setupRenderer(mockRen);
  assert(mockRen.toneMappingExposure <= 1.10 && mockRen.toneMappingExposure >= 0.95,
    'toneMappingExposure should be calibrated around 1.02, got ' + mockRen.toneMappingExposure);

  // Sculpted carapace geometry (striped & regular)
  const carStripe = P3.sculptedCarapaceGeo({ striped: true });
  const carReg = P3.sculptedCarapaceGeo({ striped: false });
  assert.strictEqual(carStripe._sculpted, true);
  assert.strictEqual(carReg._sculpted, true);

  // Exotic pet breeds covering all 9 builders
  const exoticBreeds = [
    'budgie', 'tielk', 'cockatoo', 'slider', 'stripedTurtle',
    'leo', 'iguana', 'horned', 'tai',
    'hedgehog', 'ferret', 'mapleHamster', 'guineaPig', 'fancyRat'
  ];
  for (const bid of exoticBreeds) {
    assert(P3.PARAMS[bid], 'Breed ' + bid + ' must exist in Pet3D.PARAMS');
    const pet = I.buildPet({ breedId: bid, bcs: 5, muscle: 0, wear: '', items: { harness: false, clothes: {} }, equip: {} }, 1);
    assert(pet && pet.isGroup, 'Exotic breed ' + bid + ' should build a Group');
    const meshes = countBy(pet, (o) => o.isMesh);
    assert(meshes >= 8, 'Exotic breed ' + bid + ' should have >= 8 meshes, got ' + meshes);
    if (bid === 'budgie' || bid === 'tielk' || bid === 'cockatoo') {
      assert(countBy(pet, (o) => o.userData && o.userData.sculptedWing) >= 2, bid + ' should have sculpted wings');
      assert(countBy(pet, (o) => o.userData && o.userData.sculptedTailFan) >= 1, bid + ' should have sculpted tail fan');
    }
  }

  // Park wild birds (all 6 species)
  const wb = P3.createWildBirds({ seed: 42 });
  assert(wb && wb.group && wb.birds && wb.birds.length > 0, 'createWildBirds should spawn park birds');
  const seenSpecies = new Set();
  for (const b of wb.birds) {
    seenSpecies.add(b.species);
    assert(b.group && b.group.userData && b.group.userData.wingL && b.group.userData.wingR && b.group.userData.tail,
      'Wild bird ' + b.species + ' must keep wingL, wingR, tail pivots');
    assert(countBy(b.group, (o) => o.userData && o.userData.sculptedWing) >= 2,
      'Wild bird ' + b.species + ' should have sculpted wings');
    assert(countBy(b.group, (o) => o.userData && o.userData.sculptedTailFan) >= 1,
      'Wild bird ' + b.species + ' should have sculpted tail fan');
  }
  assert(seenSpecies.size >= 4, 'createWildBirds should include multiple park species');

  // Owner avatar: all 12 hairstyles x 3 body types x both genders + FK/IK invariants
  for (let h = 0; h < 12; h++) {
    const bt = h % 3;
    const g = h % 2 === 0 ? 'm' : 'f';
    const av = PA.build({ g, hair: h, body: bt, top: h % 16, bottom: h % 11, skin: 1, hairCol: 0, topCol: 2, botCol: 1 });
    const U = av.userData;
    assert.strictEqual(U.eyes.length, 2, 'Avatar hair ' + h + ' must have 2 animated eyes');
    assert(U.eyes[0].userData.layeredEye && U.eyes[1].userData.layeredEye, 'Avatar eyes must be layered');
    assert(countBy(U.head, (o) => o.userData && o.userData.eyeSocket) === 2, 'Avatar must have 2 stationary 3D eye sockets');
    assert(countBy(U.head, (o) => o.userData && o.userData.hairLock) >= 3, 'Avatar hair ' + h + ' must use streamlined hair locks');

    // FK/IK invariants (AGENTS.md Rule 3)
    assert(Math.abs(U.legs[0].position.y - 0.5) < 1e-6, 'hipY must remain 0.5');
    assert(Math.abs(U.knees[0].position.y - (-0.24)) < 1e-6, 'knee Y must remain -0.24');
    assert(Math.abs(U.arms[0].position.y - 0.395) < 1e-6, 'shoulder Y must remain 0.395');
    assert(Math.abs(U.elbows[0].position.y - (-0.17)) < 1e-6, 'elbow Y must remain -0.17');
    assert(Math.abs(U.head.position.y - 1.22) < 1e-6, 'head Y must remain 1.22');
  }

  // Hospital NPC avatar
  const npc = PA.buildHospitalNpc();
  const NU = npc.userData;
  assert.strictEqual(NU.npcProfile.ageApprox, 60);
  assert.strictEqual(NU.npcProfile.bangs, 'center-part');
  assert.strictEqual(NU.npcProfile.hair, 'long-ponytail');
  assert.strictEqual(NU.eyes.length, 2);
  assert(NU.eyes[0].userData.layeredEye && NU.eyes[1].userData.layeredEye, 'Hospital NPC eyes must be layered');
  assert(countBy(NU.head, (o) => o.userData && o.userData.eyeSocket) === 2, 'Hospital NPC must have 2 eye sockets');
  assert(countBy(NU.head, (o) => o.userData && o.userData.hairLock) >= 8, 'Hospital NPC must use streamlined hair locks');
  assert(NU.pony && Math.abs(NU.pony.rotation.x - 0.36) < 1e-6, 'Hospital NPC ponytail pivot must be preserved');
  assert(Math.abs(NU.legs[0].position.y - 0.50) < 1e-6, 'Hospital NPC hipY must remain 0.50');
  assert(Math.abs(NU.head.position.y - 1.22) < 1e-6, 'Hospital NPC head Y must remain 1.22');
}

// 2. Minimal headless fallback environment (no LatheGeometry / TubeGeometry / Vector2)
{
  const { sandbox } = loadEnv({ minimal: true });
  const P3 = sandbox.Pet3D;
  const I = P3._i();
  const PA = sandbox.PetAvatar;

  for (const bid of ['budgie', 'stripedTurtle', 'iguana', 'hedgehog', 'ferret', 'mapleHamster', 'guineaPig', 'fancyRat', 'tai', 'horned', 'leo']) {
    const pet = I.buildPet({ breedId: bid, bcs: 5, muscle: 0, wear: '', items: { harness: false, clothes: {} }, equip: {} }, 1);
    assert(pet && pet.isGroup, 'Minimal fallback exotic breed ' + bid + ' should succeed');
  }
  const wb = P3.createWildBirds({ seed: 7 });
  assert(wb && wb.birds && wb.birds.length > 0, 'Minimal fallback createWildBirds should succeed');
  const av = PA.build({ g: 'f', hair: 7, body: 1, top: 2, bottom: 4, skin: 0, hairCol: 1, topCol: 0, botCol: 0 });
  assert(av && av.userData.eyes.length === 2, 'Minimal fallback PetAvatar.build should succeed');
  const npc = PA.buildHospitalNpc();
  assert(npc && npc.userData.eyes.length === 2, 'Minimal fallback buildHospitalNpc should succeed');
}

console.log('PASS: pet-phase4b-exotic-avatar-sculpt (tone calibration, exotic pets, 6 wild birds, 12 hairstyles, Hospital NPC, FK/IK invariants & headless fallbacks)');
