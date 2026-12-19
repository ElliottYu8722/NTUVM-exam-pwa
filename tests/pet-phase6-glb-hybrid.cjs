#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function makeThreeMock() {
  class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    multiplyScalar(s) { this.x *= s; this.y *= s; this.z *= s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    add(v) { this.x += v.x; this.y += v.y; this.z += v.z; return this; }
  }
  class Box3 {
    constructor() { this.min = new Vector3(Infinity, Infinity, Infinity); this.max = new Vector3(-Infinity, -Infinity, -Infinity); }
    setFromObject(obj) {
      this.min.set(Infinity, Infinity, Infinity);
      this.max.set(-Infinity, -Infinity, -Infinity);
      const walk = (n, ox, oy, oz, sx, sy, sz) => {
        if (!n || n.visible === false) return;
        const px = ox + (n.position ? n.position.x : 0) * sx;
        const py = oy + (n.position ? n.position.y : 0) * sy;
        const pz = oz + (n.position ? n.position.z : 0) * sz;
        const nsx = sx * (n.scale ? n.scale.x : 1);
        const nsy = sy * (n.scale ? n.scale.y : 1);
        const nsz = sz * (n.scale ? n.scale.z : 1);
        if (n.isMesh && n.geometry) {
          const g = n.geometry;
          const b = g.boundingBox || { min: { x: -0.25, y: -0.25, z: -0.25 }, max: { x: 0.25, y: 0.25, z: 0.25 } };
          const xs = [px + b.min.x * nsx, px + b.max.x * nsx];
          const ys = [py + b.min.y * nsy, py + b.max.y * nsy];
          const zs = [pz + b.min.z * nsz, pz + b.max.z * nsz];
          this.min.x = Math.min(this.min.x, xs[0], xs[1]);
          this.max.x = Math.max(this.max.x, xs[0], xs[1]);
          this.min.y = Math.min(this.min.y, ys[0], ys[1]);
          this.max.y = Math.max(this.max.y, ys[0], ys[1]);
          this.min.z = Math.min(this.min.z, zs[0], zs[1]);
          this.max.z = Math.max(this.max.z, zs[0], zs[1]);
        }
        if (n.children) for (const c of n.children) walk(c, px, py, pz, nsx, nsy, nsz);
      };
      walk(obj, 0, 0, 0, 1, 1, 1);
      return this;
    }
    getSize(out) { out.set(this.max.x - this.min.x, this.max.y - this.min.y, this.max.z - this.min.z); return out; }
    getCenter(out) { out.set((this.min.x + this.max.x) * 0.5, (this.min.y + this.max.y) * 0.5, (this.min.z + this.max.z) * 0.5); return out; }
  }
  class Object3D {
    constructor(kind) {
      this.kind = kind || 'Object3D';
      this.name = '';
      this.children = [];
      this.parent = null;
      this.position = new Vector3(0, 0, 0);
      this.rotation = new Vector3(0, 0, 0);
      this.scale = new Vector3(1, 1, 1);
      this.visible = true;
      this.castShadow = false;
      this.receiveShadow = false;
      this.userData = {};
    }
    add(...objs) {
      for (const o of objs) {
        if (!o) continue;
        if (o.parent && o.parent.children) {
          const idx = o.parent.children.indexOf(o);
          if (idx >= 0) o.parent.children.splice(idx, 1);
        }
        o.parent = this;
        this.children.push(o);
      }
      return this;
    }
    rotateX(a) { this.rotation.x += a; return this; }
    rotateY(a) { this.rotation.y += a; return this; }
    rotateZ(a) { this.rotation.z += a; return this; }
    updateMatrixWorld() {}
    clone(recursive = true) {
      const c = this.isMesh ? new Mesh(this.geometry, this.material ? Object.assign({}, this.material) : null) : new Group();
      c.name = this.name;
      c.position.copy(this.position);
      c.rotation.copy(this.rotation);
      c.scale.copy(this.scale);
      c.visible = this.visible;
      c.castShadow = this.castShadow;
      c.receiveShadow = this.receiveShadow;
      c.userData = Object.assign({}, this.userData);
      if (recursive && this.children) {
        for (const ch of this.children) c.add(ch.clone(true));
      }
      return c;
    }
  }
  class Group extends Object3D { constructor() { super('Group'); this.isGroup = true; } }
  class Mesh extends Object3D {
    constructor(geo, mat) { super('Mesh'); this.isMesh = true; this.geometry = geo; this.material = mat; }
  }
  class BufferGeometry {
    constructor(type, params) {
      this.type = type || 'BufferGeometry';
      this.params = params || {};
      this.attributes = { position: { count: 8, getX: () => 0, getY: () => 0, getZ: () => 0, setXYZ: () => {} } };
      this.boundingBox = { min: { x: -0.25, y: -0.25, z: -0.25 }, max: { x: 0.25, y: 0.25, z: 0.25 } };
    }
    rotateX() { return this; }
    rotateY() { return this; }
    rotateZ() { return this; }
    translate() { return this; }
    scale() { return this; }
    computeVertexNormals() { return this; }
    setAttribute(name, attr) { this.attributes[name] = attr; return this; }
    setIndex() { return this; }
  }
  class SphereGeometry extends BufferGeometry {
    constructor(r = 1) {
      super('SphereGeometry', { radius: r });
      this.boundingBox = { min: { x: -r, y: -r, z: -r }, max: { x: r, y: r, z: r } };
    }
  }
  class BoxGeometry extends BufferGeometry {
    constructor(w = 1, h = 1, d = 1) {
      super('BoxGeometry', { w, h, d });
      this.boundingBox = { min: { x: -w / 2, y: -h / 2, z: -d / 2 }, max: { x: w / 2, y: h / 2, z: d / 2 } };
    }
  }
  class CylinderGeometry extends BufferGeometry {
    constructor(rt = 1, rb = 1, h = 1) {
      super('CylinderGeometry', { rt, rb, h });
      const r = Math.max(rt, rb);
      this.boundingBox = { min: { x: -r, y: -h / 2, z: -r }, max: { x: r, y: h / 2, z: r } };
    }
  }
  class CapsuleGeometry extends BufferGeometry {
    constructor(r = 0.5, l = 1) {
      super('CapsuleGeometry', { r, l });
      this.boundingBox = { min: { x: -r, y: -(l / 2 + r), z: -r }, max: { x: r, y: l / 2 + r, z: r } };
    }
  }
  class ConeGeometry extends BufferGeometry { constructor(r = 0.5, h = 1) { super('ConeGeometry', { r, h }); } }
  class TorusGeometry extends BufferGeometry { constructor(r = 0.5, t = 0.1) { super('TorusGeometry', { r, t }); } }
  class CircleGeometry extends BufferGeometry { constructor(r = 0.5) { super('CircleGeometry', { radius: r }); } }
  class PlaneGeometry extends BufferGeometry { constructor(w = 1, h = 1) { super('PlaneGeometry', { w, h }); } }
  class OctahedronGeometry extends BufferGeometry { constructor(r = 0.5) { super('OctahedronGeometry', { r }); } }
  class TubeGeometry extends BufferGeometry { constructor() { super('TubeGeometry', {}); } }
  class Shape { moveTo() {} quadraticCurveTo() {} lineTo() {} closePath() {} }
  class ShapeGeometry extends BufferGeometry { constructor() { super('ShapeGeometry', {}); } }
  class ExtrudeGeometry extends BufferGeometry { constructor() { super('ExtrudeGeometry', {}); } }
  class CatmullRomCurve3 {
    constructor(pts) { this.pts = pts || []; }
    getPointAt(t) {
      if (!this.pts.length) return new Vector3(0, 0, 0);
      const idx = Math.min(this.pts.length - 1, Math.max(0, Math.floor(t * (this.pts.length - 1))));
      return this.pts[idx].clone ? this.pts[idx].clone() : new Vector3(0, 0, 0);
    }
    getTangentAt() { return new Vector3(0, 1, 0); }
  }
  class BufferAttribute { constructor(arr, itemSize) { this.array = arr; this.itemSize = itemSize; this.count = arr.length / itemSize; } }
  class CanvasTexture {
    constructor(cv) {
      this.isTexture = true;
      this.image = cv;
      this.needsUpdate = true;
      this.repeat = { set: () => {} };
    }
  }
  class DataTexture extends CanvasTexture { constructor() { super({}); } }
  class Material {
    constructor(kind, opts = {}) {
      this.kind = kind;
      Object.assign(this, opts);
      this.needsUpdate = false;
    }
  }
  class MeshStandardMaterial extends Material { constructor(o) { super('MeshStandardMaterial', o); this.isMeshStandardMaterial = true; } }
  class MeshPhysicalMaterial extends Material { constructor(o) { super('MeshPhysicalMaterial', o); this.isMeshPhysicalMaterial = true; } }
  class MeshToonMaterial extends Material { constructor(o) { super('MeshToonMaterial', o); this.isMeshToonMaterial = true; } }
  class MeshBasicMaterial extends Material { constructor(o) { super('MeshBasicMaterial', o); this.isMeshBasicMaterial = true; } }
  class SpriteMaterial extends Material { constructor(o) { super('SpriteMaterial', o); } }
  class Sprite extends Object3D { constructor(m) { super('Sprite'); this.isSprite = true; this.material = m; } }
  class Color { constructor(c) { this.c = c; } }

  return {
    Vector3, Box3, Object3D, Group, Mesh, Sprite, Color,
    BufferGeometry, SphereGeometry, BoxGeometry, CylinderGeometry, CapsuleGeometry,
    ConeGeometry, TorusGeometry, CircleGeometry, PlaneGeometry, OctahedronGeometry,
    TubeGeometry, Shape, ShapeGeometry, ExtrudeGeometry, CatmullRomCurve3, BufferAttribute,
    CanvasTexture, DataTexture,
    MeshStandardMaterial, MeshPhysicalMaterial, MeshToonMaterial, MeshBasicMaterial, SpriteMaterial,
    DoubleSide: 2, BackSide: 1, FrontSide: 0, RepeatWrapping: 1000, NearestFilter: 1003,
    SRGBColorSpace: 'srgb', ACESFilmicToneMapping: 4, PCFSoftShadowMap: 2
  };
}

function makeCanvasDocMock() {
  const mkGrad = () => ({ addColorStop() {} });
  return {
    readyState: 'complete',
    createElement(tag) {
      if (tag !== 'canvas') return { style: {} };
      return {
        width: 128, height: 128,
        getContext() {
          return {
            fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: 'round', globalAlpha: 1,
            fillRect() {}, clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
            arc() {}, ellipse() {}, stroke() {}, fill() {}, closePath() {},
            save() {}, restore() {}, translate() {}, rotate() {}, scale() {},
            createRadialGradient: mkGrad,
            createLinearGradient: mkGrad,
            measureText: () => ({ width: 80 }),
            fillText() {}
          };
        }
      };
    }
  };
}

function loadScripts(withCanvas) {
  const ctx = {
    console, Math, Date, Number, String, Array, Object, Boolean, RegExp, Error, Promise, Set, Map,
    isFinite, isNaN, parseInt, parseFloat, setTimeout, clearTimeout, setInterval, clearInterval
  };
  if (withCanvas) ctx.document = makeCanvasDocMock();
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const file of ['pet-core.js', 'pet-3d.js', 'pet-avatar.js']) {
    const code = fs.readFileSync(path.join(ROOT, file), 'utf8');
    vm.runInContext(code, ctx, { filename: file });
  }
  const T = makeThreeMock();
  ctx.Pet3D._setThree(T);
  return { ctx, T, Pet3D: ctx.Pet3D, PetAvatar: ctx.PetAvatar };
}

function makeMockGlbScene(T, withBones) {
  const root = new T.Group();
  root.name = 'MockPetScene';
  // Intentionally oversized (height = 2.0) and ungrounded (minY = -0.35) with high envMapIntensity = 2.0
  const bodyGeo = new T.BoxGeometry(1.0, 2.0, 1.4);
  const bodyMat = new T.MeshStandardMaterial({ color: '#c8ccd2', roughness: 0.7, envMapIntensity: 2.0, sheen: 0.9 });
  const bodyMesh = new T.Mesh(bodyGeo, bodyMat);
  bodyMesh.name = withBones ? 'Upper' : 'Mesh_Body_0';
  bodyMesh.position.set(0.25, 0.65, -0.15); // minY = 0.65 - 1.0 = -0.35, maxY = 1.65
  root.add(bodyMesh);

  if (withBones) {
    const head = new T.Group(); head.name = 'Head'; head.position.set(0, 1.3, 0.5); root.add(head);
    const tail = new T.Group(); tail.name = 'Tail'; tail.position.set(0, 0.8, -0.7); root.add(tail);
    ['Leg_FL', 'Leg_FR', 'Leg_BL', 'Leg_BR'].forEach((nm) => {
      const lg = new T.Group(); lg.name = nm; root.add(lg);
    });
    ['Ear_L', 'Ear_R'].forEach((nm) => {
      const er = new T.Group(); er.name = nm; head.add(er);
    });
    ['Eye_L', 'Eye_R'].forEach((nm) => {
      const ey = new T.Group(); ey.name = nm; head.add(ey);
    });
  }
  return root;
}

async function runTests() {
  // 1. Hospital NPC & Avatar Eye Regression (WITH CanvasTexture active — exact browser scenario!)
  {
    const { T, Pet3D, PetAvatar } = loadScripts(true);
    const rawTex = new T.CanvasTexture({ width: 64, height: 64 });
    const tm = Pet3D.texMat('eye', '#3a271d', rawTex, { roughness: 0.08 });
    assert.strictEqual(tm.map, rawTex, 'texMat must bind raw CanvasTexture to ex.map');

    const npc = PetAvatar.buildHospitalNpc();
    assert.ok(npc.userData.eyes && npc.userData.eyes.length === 2, 'Hospital NPC must have 2 layered eyes');
    for (const eyeG of npc.userData.eyes) {
      assert.strictEqual(eyeG.userData.layeredEye, true);
      const sclera = eyeG.children[0];
      const iris = eyeG.children.find((c) => c.userData && c.userData.eyePart === 'iris');
      const pupil = eyeG.children.find((c) => c.userData && c.userData.eyePart === 'pupil');
      const cornea = eyeG.children.find((c) => c.userData && c.userData.eyePart === 'cornea');
      assert.ok(sclera && iris && pupil && cornea, 'Eye must have sclera, iris, pupil, cornea');
      const scleraFrontZ = sclera.position.z + (sclera.geometry.params.radius || 0) * sclera.scale.z;
      const irisFrontZ = iris.position.z + (iris.geometry.type === 'SphereGeometry' ? (iris.geometry.params.radius || 0) * iris.scale.z : 0);
      const pupilFrontZ = pupil.position.z + (pupil.geometry.params.radius || 0) * pupil.scale.z;
      assert.ok(irisFrontZ > scleraFrontZ + 1e-4, `Iris frontZ (${irisFrontZ}) must be in front of sclera frontZ (${scleraFrontZ})`);
      assert.ok(pupilFrontZ > irisFrontZ + 1e-4, `Pupil frontZ (${pupilFrontZ}) must be in front of iris frontZ (${irisFrontZ})`);
      assert.ok(iris.material && iris.material.map, 'Iris must have irisTex map attached when canvas is available');
      assert.strictEqual(cornea.material.depthWrite, false, 'Cornea must have depthWrite: false');
    }

    // Also test regular avatar
    const av = PetAvatar.build({ g: 'f', skin: 1, hair: 3, hairCol: 0, top: 0, topCol: 0, bottom: 0, botCol: 0 });
    assert.strictEqual(av.userData.eyes.length, 2);
    const avIris = av.userData.eyes[0].children.find((c) => c.userData && c.userData.eyePart === 'iris');
    assert.ok(avIris && avIris.material && avIris.material.map, 'Regular avatar iris must have map attached');
  }

  // 2. Phase 6 Exports, Registry & Offline/Missing Fallback
  {
    const { T, Pet3D } = loadScripts(false);
    const I = Pet3D._i();
    assert.ok(Pet3D.GLB_REGISTRY && Pet3D.GLB_REGISTRY.ash && Pet3D.GLB_REGISTRY.shiba, 'GLB_REGISTRY must reserve ash & shiba');
    assert.strictEqual(Pet3D.GLB_REGISTRY.ash.enabled, false, 'Reserved GLB slots default to enabled: false');
    for (const fn of ['loadGlbModel', 'clearGlbCache', 'getGlbCacheSize', 'setGlbLoader', 'setDracoDecoderPath', 'registerGlbBreed', 'normalizeGlbPet', 'mapGlbSockets', 'upgradePetWithGlb']) {
      assert.strictEqual(typeof Pet3D[fn], 'function', `Pet3D.${fn} must be exported`);
      assert.strictEqual(typeof I[fn], 'function', `Pet3D._i().${fn} must be exported`);
    }

    // Offline / no loader / missing file fallback
    Pet3D.clearGlbCache();
    Pet3D.setGlbLoader(null);
    const disabledRes = await Pet3D.loadGlbModel('ash');
    assert.strictEqual(disabledRes, null, 'Disabled registry slot returns null without network');
    const missingRes = await Pet3D.loadGlbModel('ash', { force: true });
    assert.strictEqual(missingRes, null, 'Missing loader/file must resolve null cleanly');

    // Mock failing loader (simulating 404 / offline)
    Pet3D.setGlbLoader({
      loadAsync: () => Promise.reject(new Error('404 Not Found'))
    });
    const petFail = I.buildPet({ breedId: 'ash', bcs: 5, muscle: 0, items: { clothes: {} } }, 1);
    const okFail = await Pet3D.upgradePetWithGlb(petFail, 'ash', { force: true });
    assert.strictEqual(okFail, false, 'Failed GLB load must return false');
    assert.strictEqual(petFail.userData.glbState, 'fallback', 'Failed load sets glbState = fallback');
    assert.ok(petFail.children.every((c) => c.visible !== false), 'Procedural model remains visible on fallback');

    // 3. Successful GLB Load, In-Flight Dedup, Cache Pool, Normalization & Socket Mapping
    let loadCalls = 0;
    let dracoConfigured = false;
    Pet3D.clearGlbCache();
    Pet3D.setGlbLoader({
      setDRACOLoader() { dracoConfigured = true; },
      loadAsync(url) {
        loadCalls++;
        return new Promise((resolve) => {
          setTimeout(() => resolve({ scene: makeMockGlbScene(T, true), animations: [{ name: 'Idle' }] }), 5);
        });
      }
    });

    const [r1, r2] = await Promise.all([
      Pet3D.loadGlbModel('ash', { force: true }),
      Pet3D.loadGlbModel('ash', { force: true })
    ]);
    assert.strictEqual(loadCalls, 1, 'Concurrent loads of same URL must deduplicate in-flight');
    assert.ok(r1 && r1.scene && r2 && r2.scene && r1.scene !== r2.scene, 'Cloned scenes must be distinct instances');
    assert.strictEqual(Pet3D.getGlbCacheSize(), 1, 'Cache pool size must be 1');

    const r3 = await Pet3D.loadGlbModel('ash', { force: true });
    assert.strictEqual(loadCalls, 1, 'Subsequent load must hit cache');
    assert.strictEqual(r3.fromCache, true, 'Cache hit sets fromCache: true');

    // Seamless progressive upgrade on procedural pet
    const petOk = I.buildPet({ breedId: 'ash', bcs: 5, muscle: 0, items: { clothes: {} } }, 1);
    const procUpper = petOk.userData.upper;
    const upgraded = await Pet3D.upgradePetWithGlb(petOk, 'ash', { force: true });
    assert.strictEqual(upgraded, true, 'upgradePetWithGlb must succeed with valid GLB');
    assert.strictEqual(petOk.userData.glbState, 'loaded');
    assert.ok(petOk.userData.glbRoot, 'glbRoot must be attached');
    assert.strictEqual(procUpper.visible, false, 'Procedural parts hidden after GLB upgrade');
    assert.ok(Math.abs(petOk.userData.glbNorm.minY) < 1e-4, `Normalized GLB min.y must be 0, got ${petOk.userData.glbNorm.minY}`);

    // Verify shadows & PBR envMapIntensity clamp
    const glbMesh = petOk.userData.glbRoot.children[0].children[0];
    assert.strictEqual(glbMesh.castShadow, true, 'GLB mesh must castShadow');
    assert.strictEqual(glbMesh.receiveShadow, true, 'GLB mesh must receiveShadow');
    assert.ok(glbMesh.material.envMapIntensity <= 0.72, `GLB envMapIntensity must be <= 0.72, got ${glbMesh.material.envMapIntensity}`);

    // Verify standard sockets mapped
    assert.strictEqual(petOk.userData.head.name, 'Head');
    assert.strictEqual(petOk.userData.upper.name, 'Upper');
    assert.strictEqual(petOk.userData.tail.name, 'Tail');
    assert.strictEqual(petOk.userData.legs.length, 4);
    assert.strictEqual(petOk.userData.ears.length, 2);
    assert.strictEqual(petOk.userData.eyes.length, 2);
    assert.ok(petOk.userData.proceduralSockets && petOk.userData.proceduralSockets.upper === procUpper);

    // Verify socket fallback when GLB has NO named bones
    Pet3D.clearGlbCache();
    Pet3D.setGlbLoader({
      loadAsync: () => Promise.resolve({ scene: makeMockGlbScene(T, false), animations: [] })
    });
    const petNoBones = I.buildPet({ breedId: 'shiba', bcs: 5, muscle: 0, items: { clothes: {} } }, 1);
    const upNoBones = await Pet3D.upgradePetWithGlb(petNoBones, 'shiba', { force: true });
    assert.strictEqual(upNoBones, true);
    assert.strictEqual(petNoBones.userData.head.name, 'Socket_Head');
    assert.strictEqual(petNoBones.userData.upper.name, 'Socket_Upper');
    assert.strictEqual(petNoBones.userData.tail.name, 'Socket_Tail');
  }

  // 4. Service Worker Runtime Cache Routing for models/*.glb + v182
  {
    const swCode = fs.readFileSync(path.join(ROOT, 'service-worker.js'), 'utf8');
    const coreVer = swCode.match(/const CACHE_CORE = 'ntuvm-core-v(\d+)'/);
    assert.ok(coreVer && Number(coreVer[1]) >= 182, 'CACHE_CORE must be >= ntuvm-core-v182');
    assert.ok(swCode.includes("const CACHE_MODELS = 'ntuvm-models-v1'"), 'CACHE_MODELS must be defined');
    const coreBlock = swCode.match(/const CORE = \[([^\]]*)\]/);
    assert.ok(coreBlock && !coreBlock[1].includes('.glb'), 'models/*.glb must NOT be in CORE precache');

    const stores = new Map();
    const mkCache = (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const m = stores.get(name);
      return {
        addAll: async (arr) => { for (const k of arr) m.set(k, { ok: true, status: 200, body: k }); },
        match: async (req) => {
          const key = typeof req === 'string' ? req : req.url;
          return m.get(key) || m.get(key.split('?')[0]) || undefined;
        },
        put: async (req, res) => {
          const key = typeof req === 'string' ? req : req.url;
          m.set(key, res);
        },
        delete: async (req) => m.delete(typeof req === 'string' ? req : req.url),
        keys: async () => Array.from(m.keys()).map((u) => ({ url: u }))
      };
    };
    const listeners = {};
    let netCalls = 0;
    let offline = false;
    const swCtx = {
      URL, Response: class Response { constructor(body, init = {}) { this.body = body; this.status = init.status || 200; this.ok = this.status >= 200 && this.status < 300; } clone() { return new Response(this.body, { status: this.status }); } },
      console, Set, Promise,
      caches: {
        open: async (name) => mkCache(name),
        has: async (name) => stores.has(name),
        keys: async () => Array.from(stores.keys()),
        delete: async (name) => stores.delete(name)
      },
      fetch: async (req) => {
        netCalls++;
        if (offline) throw new Error('offline');
        return new swCtx.Response('GLB_BIN_' + req.url, { status: 200 });
      },
      self: {
        location: { origin: 'https://example.test' },
        skipWaiting: () => Promise.resolve(),
        clients: { claim: () => Promise.resolve() },
        addEventListener: (ev, fn) => { listeners[ev] = fn; }
      }
    };
    vm.createContext(swCtx);
    vm.runInContext(swCode, swCtx, { filename: 'service-worker.js' });

    // Simulate fetch for models/ash.glb (miss -> network -> cached -> hit)
    const dispatchFetch = async (url) => {
      let respP = null;
      listeners.fetch({
        request: { method: 'GET', url },
        respondWith(p) { respP = p; }
      });
      return await respP;
    };

    const m1 = await dispatchFetch('https://example.test/NTUVM-exam-pwa/models/ash.glb');
    assert.strictEqual(m1.status, 200);
    assert.strictEqual(netCalls, 1, 'First .glb fetch goes to network');
    assert.ok(stores.has('ntuvm-models-v1') && stores.get('ntuvm-models-v1').size === 1, 'Stored in CACHE_MODELS');
    assert.ok(!stores.has('ntuvm-core-v182') || stores.get('ntuvm-core-v182').size === 0, 'Not stored in CACHE_CORE');

    const m2 = await dispatchFetch('https://example.test/NTUVM-exam-pwa/models/ash.glb');
    assert.strictEqual(m2.status, 200);
    assert.strictEqual(netCalls, 1, 'Second .glb fetch must be Cache-First (0 extra network calls)');

    // Eviction cap test (> 16 entries)
    for (let i = 0; i < 18; i++) {
      await dispatchFetch(`https://example.test/NTUVM-exam-pwa/models/pet_${i}.glb`);
    }
    assert.ok(stores.get('ntuvm-models-v1').size <= 16, 'CACHE_MODELS must enforce max cap (16)');

    // Activate keeps CACHE_MODELS
    stores.set('ntuvm-core-v181', new Map());
    let actP = null;
    listeners.activate({ waitUntil(p) { actP = p; } });
    await actP;
    assert.ok(stores.has('ntuvm-models-v1'), 'activate must preserve CACHE_MODELS');
    assert.ok(!stores.has('ntuvm-core-v181'), 'activate must delete old CACHE_CORE v181');

    // Offline uncached .glb returns 503 cleanly
    offline = true;
    const mOff = await dispatchFetch('https://example.test/NTUVM-exam-pwa/models/not_cached.glb');
    assert.strictEqual(mOff.status, 503, 'Offline uncached .glb returns 503 cleanly');
  }

  // 5. models/README.md exists with core specs
  {
    const md = fs.readFileSync(path.join(ROOT, 'models', 'README.md'), 'utf8');
    assert.ok(md.includes('公尺') && md.includes('+Z') && md.includes('Draco') && md.includes('WebP') && md.includes('300') && md.includes('800 KB'), 'models/README.md must document key Blender export specs');
  }

  console.log('ALL PHASE 6 GLB HYBRID + HOSPITAL NPC EYE REGRESSION TESTS PASSED');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
