'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeThreeMock() {
  let vec3Count = 0;
  let colorCount = 0;

  class Vector3 {
    constructor(x = 0, y = 0, z = 0) {
      vec3Count++;
      this.x = x; this.y = y; this.z = z;
    }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; this.z -= v.z; return this; }
    lerp(v, a) {
      this.x += (v.x - this.x) * a;
      this.y += (v.y - this.y) * a;
      this.z += (v.z - this.z) * a;
      return this;
    }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    length() { return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z); }
  }
  class Vector2 {
    constructor(x = 0, y = 0) { this.x = x; this.y = y; }
    set(x, y) { this.x = x; this.y = y; return this; }
  }
  class Color {
    constructor(c) { colorCount++; this.v = c; }
    set(c) { this.v = c; return this; }
    setHSL() { return this; }
  }
  class Euler {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  }
  class Object3D {
    constructor() {
      this.position = new Vector3();
      this.rotation = new Euler();
      this.scale = new Vector3(1, 1, 1);
      this.children = [];
      this.userData = {};
      this.visible = true;
      this.parent = null;
    }
    add(...objs) {
      for (const o of objs) {
        if (!o) continue;
        o.parent = this;
        this.children.push(o);
      }
      return this;
    }
    remove(o) {
      const idx = this.children.indexOf(o);
      if (idx >= 0) this.children.splice(idx, 1);
      if (o) o.parent = null;
      return this;
    }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    translateX(v) { this.position.x += v; return this; }
    translateY(v) { this.position.y += v; return this; }
    translateZ(v) { this.position.z += v; return this; }
    traverse(fn) { fn(this); for (const c of this.children) if (c && c.traverse) c.traverse(fn); }
    lookAt() {}
    updateMatrix() {}
    updateMatrixWorld() {}
    getWorldPosition(out) { return (out || new Vector3()).copy(this.position); }
  }
  class Group extends Object3D { constructor() { super(); this.isGroup = true; } }
  class Scene extends Object3D { constructor() { super(); this.isScene = true; } }
  class Mesh extends Object3D {
    constructor(geo, mat) {
      super();
      this.isMesh = true;
      this.geometry = geo;
      this.material = mat || { opacity: 1 };
    }
  }
  class Geo {
    constructor(type) {
      this.type = type;
      const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]);
      const uv = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
      this.attributes = {
        position: { array: pos, count: 4, getX: i => pos[i * 3], getY: i => pos[i * 3 + 1], getZ: i => pos[i * 3 + 2], setXYZ: (i, x, y, z) => { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; } },
        uv: { array: uv, count: 4, setXY: (i, u, v) => { uv[i * 2] = u; uv[i * 2 + 1] = v; } }
      };
    }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    computeVertexNormals() { return this; }
    clone() { return new Geo(this.type); }
    dispose() {}
  }
  class Mat {
    constructor(opts = {}) { Object.assign(this, opts); if (this.opacity === undefined) this.opacity = 1; }
    dispose() {}
  }
  class Texture {
    constructor() { this.repeat = new Vector2(1, 1); this.wrapS = 0; this.wrapT = 0; this.needsUpdate = false; }
    dispose() {}
  }

  return {
    _counts: () => ({ vec3: vec3Count, color: colorCount }),
    _resetCounts: () => { vec3Count = 0; colorCount = 0; },
    Vector3, Vector2, Color, Euler, Object3D, Group, Scene, Mesh,
    SphereGeometry: class extends Geo { constructor() { super('SphereGeometry'); } },
    BoxGeometry: class extends Geo { constructor() { super('BoxGeometry'); } },
    CylinderGeometry: class extends Geo { constructor() { super('CylinderGeometry'); } },
    ConeGeometry: class extends Geo { constructor() { super('ConeGeometry'); } },
    TorusGeometry: class extends Geo { constructor() { super('TorusGeometry'); } },
    CircleGeometry: class extends Geo { constructor() { super('CircleGeometry'); } },
    PlaneGeometry: class extends Geo { constructor() { super('PlaneGeometry'); } },
    RingGeometry: class extends Geo { constructor() { super('RingGeometry'); } },
    CapsuleGeometry: class extends Geo { constructor() { super('CapsuleGeometry'); } },
    LatheGeometry: class extends Geo { constructor() { super('LatheGeometry'); } },
    TubeGeometry: class extends Geo { constructor() { super('TubeGeometry'); } },
    ExtrudeGeometry: class extends Geo { constructor() { super('ExtrudeGeometry'); } },
    ShapeGeometry: class extends Geo { constructor() { super('ShapeGeometry'); } },
    OctahedronGeometry: class extends Geo { constructor() { super('OctahedronGeometry'); } },
    DodecahedronGeometry: class extends Geo { constructor() { super('DodecahedronGeometry'); } },
    CatmullRomCurve3: class {
      constructor(pts) { this.pts = pts || []; }
      getPointAt(t) {
        if (!this.pts.length) return new Vector3();
        const idx = Math.min(this.pts.length - 1, Math.max(0, Math.floor(t * (this.pts.length - 1))));
        return this.pts[idx].clone();
      }
    },
    Shape: class { moveTo() {} bezierCurveTo() {} lineTo() {} quadraticCurveTo() {} },
    MeshStandardMaterial: class extends Mat { constructor(o) { super(o); this.isMeshStandardMaterial = true; } },
    MeshPhysicalMaterial: class extends Mat { constructor(o) { super(o); this.isMeshPhysicalMaterial = true; } },
    MeshToonMaterial: class extends Mat { constructor(o) { super(o); this.isMeshToonMaterial = true; } },
    MeshBasicMaterial: class extends Mat { constructor(o) { super(o); this.isMeshBasicMaterial = true; } },
    SpriteMaterial: class extends Mat {},
    Sprite: class extends Object3D {},
    CanvasTexture: Texture,
    DataTexture: Texture,
    HemisphereLight: class extends Object3D { constructor() { super(); } },
    DirectionalLight: class extends Object3D { constructor() { super(); this.shadow = { mapSize: new Vector2(), camera: {} }; } },
    PerspectiveCamera: class extends Object3D { constructor() { super(); } updateProjectionMatrix() {} },
    WebGLRenderer: class {
      constructor() { this.shadowMap = {}; this.toneMapping = 0; this.toneMappingExposure = 1; this.domElement = { style: {} }; }
      setPixelRatio() {}
      setSize() {}
      render() {}
      dispose() {}
    },
    ACESFilmicToneMapping: 4,
    PCFSoftShadowMap: 2,
    SRGBColorSpace: 'srgb',
    RepeatWrapping: 1000,
    DoubleSide: 2,
    BackSide: 1,
    FrontSide: 0
  };
}

const THREE = makeThreeMock();
const ctx = {
  console, Math, Date, Number, String, Object, Array, Float32Array, Set, Map,
  setTimeout, clearTimeout, setInterval, clearInterval,
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  THREE
};
ctx.window = ctx;
ctx.globalThis = ctx;

for (const file of ['pet-core.js', 'pet-3d.js', 'pet-avatar.js', 'pet-play.js']) {
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx, { filename: file });
}
ctx.Pet3D._setThree(THREE);

const Pet3D = ctx.Pet3D;
const I = Pet3D._i();
const PetAvatar = ctx.PetAvatar;
const animatePet = ctx.PetPlay._animatePet;

function makePet(breedId) {
  return I.buildPet({ breedId, bcs: 5, muscle: 0, wear: '', items: { harness: false, clothes: {} }, equip: {} }, 1);
}
function makeState() {
  return { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 2 };
}

// 1. Species-specific breathing frequency ordering
{
  const bird = makePet('tielk');
  const rat = makePet('fancyRat');
  const cat = makePet('orange');
  const largeDog = makePet('golden');
  const gecko = makePet('leo');
  const iguana = makePet('iguana');

  const fBird = Pet3D.breathProfile(bird.userData).freq;
  const fRat = Pet3D.breathProfile(rat.userData).freq;
  const fCat = Pet3D.breathProfile(cat.userData).freq;
  const fDog = Pet3D.breathProfile(largeDog.userData).freq;
  const fGecko = Pet3D.breathProfile(gecko.userData).freq;
  const fIguana = Pet3D.breathProfile(iguana.userData).freq;

  assert(fBird > fCat && fCat > fDog && fDog > fGecko,
    `Breathing frequency order failed: bird=${fBird}, cat=${fCat}, largeDog=${fDog}, gecko=${fGecko}`);
  assert(fRat > fCat && fIguana === fGecko, 'Rodent & reptile breathing profiles mismatch');

  // Verify torso scales smoothly on both Y and X axes
  const s = makeState();
  const baseY = bird.userData.torso.scale.y;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < 60; i++) {
    animatePet(bird, s, 0.016, 'idle');
    minY = Math.min(minY, bird.userData.torso.scale.y);
    maxY = Math.max(maxY, bird.userData.torso.scale.y);
  }
  assert(maxY > baseY && minY < baseY, 'Thoracic breathing should oscillate above and below base scale');
}

// 2. Irregular natural blinking, independent ear twitches & curious head tilt
{
  const st = {};
  let sawSmoothMidBlink = false;
  let blinkEvents = 0;
  let inBlink = false;
  for (let i = 0; i < 1200; i++) {
    const b = Pet3D.stepBlink(st, 0.016);
    assert(Number.isFinite(b) && b >= 0.05 && b <= 1.01, `Invalid blink openness: ${b}`);
    if (b < 0.85 && b > 0.20) sawSmoothMidBlink = true;
    if (b < 0.5 && !inBlink) { inBlink = true; blinkEvents++; }
    if (b >= 0.99) inBlink = false;
  }
  assert(sawSmoothMidBlink, 'Blink should follow a smooth curve, not binary snap');
  assert(blinkEvents >= 2, `Expected multiple natural blinks over ~19s, got ${blinkEvents}`);

  // Independent left/right ear twitches on upright-ear dog
  const shiba = makePet('shiba');
  const ss = makeState();
  let earDiffCount = 0;
  let tiltChanged = false;
  for (let i = 0; i < 400; i++) {
    animatePet(shiba, ss, 0.02, 'idle');
    const e0 = shiba.userData.ears[0], e1 = shiba.userData.ears[1];
    if (Math.abs(e0.rotation.y + e1.rotation.y) > 0.01) earDiffCount++;
    if (Math.abs(shiba.userData.head.rotation.z) > 0.05) tiltChanged = true;
  }
  assert(earDiffCount > 0, 'Left and right ears should swivel independently when listening');
  assert(tiltChanged, 'Idle pet should exhibit occasional curious head tilt');
}

// 3. Smooth-damped gaze tracking (no single-frame snap)
{
  const dog = makePet('shiba');
  const s = makeState();
  const target = { x: 2.5, y: 1.5, z: 2.0 }; // off to +X side
  animatePet(dog, s, 0.016, 'idle', target);
  const frame1Yaw = dog.userData.head.rotation.y;
  for (let i = 0; i < 50; i++) animatePet(dog, s, 0.016, 'idle', target);
  const settledYaw = dog.userData.head.rotation.y;
  const eyeYaw = dog.userData.eyes[0].rotation.y;

  assert(settledYaw > 0.20 && settledYaw <= 0.42, `Expected head to track target smoothly, got ${settledYaw}`);
  assert(Math.abs(frame1Yaw) < Math.abs(settledYaw) * 0.4,
    `Head tracking snapped too fast on frame 1: frame1=${frame1Yaw}, settled=${settledYaw}`);
  assert(eyeYaw > 0.02 && eyeYaw <= 0.22, `Expected eyeball subtle tracking, got ${eyeYaw}`);
}

// 4. Secondary spring-damper inertia (multi-segment tails, floppy ears, avatar pony & twins)
{
  // 4a. Iguana 5-segment tail & FancyRat 6-segment tail
  const iguana = makePet('iguana');
  const rat = makePet('fancyRat');
  assert(rat.userData.tail.children.length >= 5, 'Phase 4B invariant: fancyRat tail must keep >= 5 segments');

  const si = makeState();
  const sr = makeState();
  for (let i = 0; i < 15; i++) {
    iguana.rotation.y += 0.14;
    rat.rotation.y += 0.14;
    animatePet(iguana, si, 0.016, 'walk');
    animatePet(rat, sr, 0.016, 'walk');
  }
  assert(Math.abs(si._tailLagY) > 0.05, `Expected iguana tail spring lag on turn, got ${si._tailLagY}`);
  assert(Math.abs(sr._tailLagY) > 0.05, `Expected fancyRat tail spring lag on turn, got ${sr._tailLagY}`);
  const tipSeg = rat.userData.tail.children[rat.userData.tail.children.length - 1];
  assert(Math.abs(tipSeg.rotation.z) > 0.01 || Math.abs(tipSeg.position.x) > 0.005,
    'Multi-segment tail tip should deflect with secondary lag');

  // 4b. Floppy ears (cocker spaniel)
  const cocker = makePet('cockerBrown');
  const sc = makeState();
  for (let i = 0; i < 20; i++) {
    cocker.rotation.y += 0.12;
    animatePet(cocker, sc, 0.016, 'run');
  }
  assert(Math.abs(sc._earSpr0) > 0.05 && Math.abs(cocker.userData.ears[0].rotation.x) > 0.01,
    'Floppy ears should exhibit spring-damper inertia during running & turning');

  // 4c. Avatar ponytail (hair 3 + Hospital NPC) & twin-tails (hair 8)
  const ponyAv = PetAvatar.build({ g: 'f', hair: 3, skin: 0, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
  const npcAv = PetAvatar.buildHospitalNpc();
  const twinAv = PetAvatar.build({ g: 'f', hair: 8, skin: 0, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
  const aPony = PetAvatar.newAnim(), aNpc = PetAvatar.newAnim(), aTwin = PetAvatar.newAnim();

  for (let i = 0; i < 20; i++) {
    ponyAv.rotation.y += 0.15;
    npcAv.rotation.y += 0.15;
    twinAv.rotation.y += 0.15;
    PetAvatar.animate(ponyAv, aPony, 0.016, 'run');
    PetAvatar.animate(npcAv, aNpc, 0.016, 'walk');
    PetAvatar.animate(twinAv, aTwin, 0.016, 'run');
  }
  assert(Math.abs(ponyAv.userData.pony.rotation.z) > 0.08, 'Ponytail should swing laterally with yaw inertia');
  assert(ponyAv.userData.pony.rotation.x > 0.45, 'Ponytail should stream back during run');
  assert(Math.abs(npcAv.userData.pony.rotation.z) > 0.08, 'Hospital NPC long ponytail should swing with yaw inertia');
  assert(Math.abs(twinAv.userData.twins[0].rotation.z - (-0.22)) > 0.08, 'Twin-tails should sway with spring-damper inertia');
}

// 5. Gait & species locomotion refinements
{
  // 5a. Quadruped 4-beat walk phase offsets & paw ground clearance (never sink below base)
  const dog = makePet('corgi');
  const sd = makeState();
  const ph = 0.7;
  const q0 = Pet3D.quadLegTarget(0, ph, 0.5, false, false);
  const q1 = Pet3D.quadLegTarget(1, ph, 0.5, false, false);
  const q2 = Pet3D.quadLegTarget(2, ph, 0.5, false, false);
  const q3 = Pet3D.quadLegTarget(3, ph, 0.5, false, false);
  assert(Math.abs(q0 - q3) > 0.1 && Math.abs(q1 - q2) > 0.1,
    'Quadruped walk should use 4-beat phase offsets rather than simultaneous diagonals');

  for (let i = 0; i < 60; i++) {
    animatePet(dog, sd, 0.016, 'walk');
    for (let li = 0; li < 4; li++) {
      const leg = dog.userData.legs[li];
      assert(leg.position.y >= leg.userData._legBaseY - 1e-6,
        `Leg ${li} sank below ground baseY: ${leg.position.y} < ${leg.userData._legBaseY}`);
    }
  }

  // 5b. Reptile lateral S-wave torso undulation + head counter-stabilization
  const gecko = makePet('leo');
  const sg = makeState();
  let maxTorsoYaw = 0;
  let counterStabilized = false;
  for (let i = 0; i < 45; i++) {
    animatePet(gecko, sg, 0.02, 'walk');
    const uy = gecko.userData.upper.rotation.y;
    const hy = gecko.userData.head.rotation.y;
    maxTorsoYaw = Math.max(maxTorsoYaw, Math.abs(uy));
    if (Math.abs(uy) > 0.05 && uy * hy < 0) counterStabilized = true;
  }
  assert(maxTorsoYaw > 0.08, `Expected gecko S-wave torso yaw > 0.08, got ${maxTorsoYaw}`);
  assert(counterStabilized, 'Gecko head should counter-stabilize against torso S-wave');

  // 5c. Fish multi-harmonic caudal wave propulsion
  const fish = makePet('tai');
  fish.userData.swimFn(1.23, false);
  assert(Math.abs(fish.userData.upper.rotation.z) > 0.001, 'Fish should exhibit gentle buoyancy roll');
  assert(Math.abs(fish.userData.head.rotation.y) > 0.001, 'Fish head should counter-stabilize against body yaw');
  assert(Math.abs(fish.userData['pf-1'].rotation.y) > 0.001, 'Fish pectoral fins should feather');
}

// 6. Strict FK/IK isolation during bike, bike_idle & pray (< 1.5 cm error)
{
  const av = PetAvatar.build({ g: 'f', hair: 3, skin: 0, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
  const A = PetAvatar.newAnim();

  // Converge into bike mode
  for (let i = 0; i < 80; i++) PetAvatar.animate(av, A, 0.02, 'bike');
  assert(Math.abs(av.userData.torso.scale.y - 1) < 1e-4, `Bike mode torso.scale.y drifted: ${av.userData.torso.scale.y}`);
  assert(Math.abs(av.userData.head.position.y - 1.22) < 1e-4, `Bike mode head.position.y drifted: ${av.userData.head.position.y}`);

  // Verify 2-link analytical bike pedal IK error < 1.5 cm (0.015)
  const L1 = 0.24, soleY = -0.250, soleZ = 0.038;
  for (let i = 0; i < 2; i++) {
    const hipX = av.userData.legs[i].rotation.x;
    const kneeX = av.userData.knees[i].rotation.x;
    const ky = 0.58 - L1 * Math.cos(hipX);
    const kz = -L1 * Math.sin(hipX);
    const tot = hipX + kneeX;
    const sy = ky + soleY * Math.cos(tot) - soleZ * Math.sin(tot);
    const sz = kz + soleY * Math.sin(tot) + soleZ * Math.cos(tot);
    const phB = A.bikePh + (i === 0 ? 0 : Math.PI);
    const pedY = 0.21 + 0.10 * Math.cos(phB) + 0.012;
    const pedZ = 0.16 + 0.10 * Math.sin(phB);
    const err = Math.hypot(sy - pedY, sz - pedZ);
    assert(err < 0.015, `Bike pedal IK error exceeded 1.5 cm: ${(err * 100).toFixed(2)} cm`);
  }

  // Converge into pray mode
  for (let i = 0; i < 80; i++) PetAvatar.animate(av, A, 0.02, 'pray');
  assert(Math.abs(av.userData.torso.scale.y - 1) < 1e-4, `Pray mode torso.scale.y drifted: ${av.userData.torso.scale.y}`);
  assert(Math.abs(av.userData.head.position.y - 1.22) < 1e-4, `Pray mode head.position.y drifted: ${av.userData.head.position.y}`);
}

// 7. Zero-GC steady-state verification in per-frame animation loops
{
  const dog = makePet('cockerBrown');
  const ig = makePet('iguana');
  const fish = makePet('tai');
  const av1 = PetAvatar.build({ g: 'f', hair: 3, skin: 0, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
  const av2 = PetAvatar.build({ g: 'f', hair: 8, skin: 0, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
  const sd = makeState(), si = makeState();
  const a1 = PetAvatar.newAnim(), a2 = PetAvatar.newAnim();
  const tgt = { x: 2, y: 1.2, z: 3 };

  // Warm-up frames (lazy base caching)
  for (let w = 0; w < 3; w++) {
    animatePet(dog, sd, 0.016, 'run', tgt);
    animatePet(ig, si, 0.016, 'walk', tgt);
    fish.userData.swimFn(w * 0.1, false);
    PetAvatar.animate(av1, a1, 0.016, 'run');
    PetAvatar.animate(av2, a2, 0.016, 'bike');
  }

  THREE._resetCounts();
  for (let f = 0; f < 60; f++) {
    dog.rotation.y += 0.05;
    ig.rotation.y += 0.04;
    av1.rotation.y += 0.05;
    av2.rotation.y += 0.03;
    animatePet(dog, sd, 0.016, 'run', tgt);
    animatePet(ig, si, 0.016, 'walk', tgt);
    fish.userData.swimFn(f * 0.016, false);
    PetAvatar.animate(av1, a1, 0.016, 'run');
    PetAvatar.animate(av2, a2, 0.016, 'bike');
  }
  const gc = THREE._counts();
  assert.strictEqual(gc.vec3, 0, `Per-frame animation allocated ${gc.vec3} Vector3 instances (must be 0)`);
  assert.strictEqual(gc.color, 0, `Per-frame animation allocated ${gc.color} Color instances (must be 0)`);
}

// 8. Phase 4B lighting/exposure calibration invariant preserved
{
  const ren = new THREE.WebGLRenderer();
  I.setupRenderer(ren);
  assert(ren.toneMappingExposure <= 0.90 && ren.toneMappingExposure >= 0.80,
    `Phase 4B toneMappingExposure invariant violated: ${ren.toneMappingExposure}`);
}

console.log('PASS: pet-phase5-bio-motion.cjs (all Phase 5 biological motion, secondary physics, FK/IK isolation & zero-GC checks passed)');
