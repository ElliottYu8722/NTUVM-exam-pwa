'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
}
function makeEl(tag) {
  let _text = '';
  return {
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
}
function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0),
    rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }),
    scale: makeVec(1, 1, 1),
    quaternion: { copy() {} },
    material: mat || { opacity: 1 },
    userData: {},
    parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    translateX() { return this; }, translateY() { return this; }, translateZ() { return this; },
    lookAt() {},
    getWorldPosition(v) { return v.copy(this.position); }
  };
}
function collectNodes(root, out = []) {
  out.push(root);
  (root.children || []).forEach((c) => collectNodes(c, out));
  return out;
}

(async function run() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } setHex(v) { this.c = v; } setRGB(r, g, b) { this.c = [r, g, b]; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() { this.pts = []; } moveTo(x, y) { this.pts.push([x, y]); } lineTo(x, y) { this.pts.push([x, y]); } quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class PointLight { constructor(c, i, d) { return Object.assign(makeNode3D('PointLight'), { color: new Color(c), intensity: i, distance: d }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) {
    const m = Object.assign({}, o || {});
    if (m.color !== undefined && !(m.color instanceof Color)) m.color = new Color(m.color);
    return m;
  };
  const T = {
    Group, Scene, Mesh, InstancedMesh, Object3D, Vector2, Vector3, Color, CanvasTexture, DataTexture, Shape,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, PointLight, Raycaster,
    SphereGeometry: Geo('Sphere'), BoxGeometry: Geo('Box'), CylinderGeometry: Geo('Cylinder'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), PlaneGeometry: Geo('Plane'),
    CircleGeometry: Geo('Circle'), ShapeGeometry: Geo('Shape'), OctahedronGeometry: Geo('Octahedron'),
    DodecahedronGeometry: Geo('Dodecahedron'), IcosahedronGeometry: Geo('Icosahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };

  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {}, fillText() {}, strokeText() {}
        });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);

  const C = win.PetCore;
  win.Pet3D._setThree(T);
  const I = win.Pet3D._i();
  const now = Date.now();

  // 1. Verify concise titles
  assert.strictEqual(C.CLOTHES.police.name, '警察套裝');
  assert.strictEqual(C.CLOTHES.party.name, 'Party裝');
  assert.strictEqual(C.CLOTHES.dino.name, '連身恐龍裝');
  assert.strictEqual(C.CLOTHES.reindeer.name, '麋鹿裝');
  assert.strictEqual(C.CLOTHES.chucky.name, '恰吉裝');

  const allSpecies = ['shiba', 'orange', 'budgie', 'slider', 'hedgehog', 'guineaPig', 'leo', 'horned', 'tai'];

  // 2. Verify green hooded dinosaur onesie on all 9 species
  allSpecies.forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('m') };
    st.coins = 500;
    const p = C.adopt(st, breedId, '小龍', 100, now).pet;
    assert(C.buyItem(st, p.id, 'dino').ok, `buy dino failed for ${breedId}`);
    assert(C.wear(st, p.id, 'dino').ok);
    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'dino');
    assert(U.dinoHood && U.dinoHood.parent === U.head, `${breedId} dino hood must cover head`);
    assert(Array.isArray(U.dinoSpikes) && U.dinoSpikes.length >= 6, `${breedId} dino must have spikes`);
    assert(U.dinoTail, `${breedId} dino must have green dino tail`);
    const cols = collectNodes(g).map((n) => n.material && n.material.color && n.material.color.c).filter(Boolean);
    assert(cols.includes('#3ca84c'), `${breedId} dino onesie must be green`);
  });

  // 3. Verify hooded reindeer onesie + glowing red nose on all 9 species
  allSpecies.forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
    st.coins = 500;
    const p = C.adopt(st, breedId, '魯道夫', 100, now).pet;
    assert(C.buyItem(st, p.id, 'reindeer').ok, `buy reindeer failed for ${breedId}`);
    assert(C.wear(st, p.id, 'reindeer').ok);
    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'reindeer');
    assert(U.reindeerHood && U.reindeerHood.parent === U.head, `${breedId} reindeer hood must cover head`);
    assert(Array.isArray(U.reindeerAntlers) && U.reindeerAntlers.length === 2, `${breedId} reindeer must have 2 antlers`);
    assert(U.reindeerNose && U.reindeerNose.parent === U.head, `${breedId} reindeer must have red nose on head`);
    assert(typeof U.outfitAnim === 'function');
    U.outfitAnim(0.3, 0.016);
  });

  // 4. Verify Chucky outfit is dog & cat ONLY and holds knife in front
  ['shiba', 'orange'].forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('m') };
    st.coins = 500;
    const p = C.adopt(st, breedId, '恰吉', 100, now).pet;
    assert.strictEqual(C.clothOk(p, 'chucky'), true, `chucky must be allowed for ${breedId}`);
    assert(C.buyItem(st, p.id, 'chucky').ok);
    assert(C.wear(st, p.id, 'chucky').ok);
    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'chucky');
    assert(U.chuckyWig && U.chuckyWig.parent === U.head, `${breedId} chucky must have orange-red wig`);
    assert(U.chuckyArms && U.chuckyArms.position.z > 0, `${breedId} chucky arms must extend in front`);
    assert(U.chuckyKnife, `${breedId} chucky must hold knife in front`);
    U.outfitAnim(0.1, 0.016);
    const k0 = U.chuckyKnife.rotation.x;
    U.outfitAnim(0.35, 0.016);
    const k1 = U.chuckyKnife.rotation.x;
    assert(Math.abs(k1 - k0) > 0.05, `${breedId} chucky front knife should animate while walking`);
  });
  ['budgie', 'slider', 'hedgehog', 'guineaPig', 'leo', 'horned', 'tai'].forEach((breedId) => {
    assert.strictEqual(C.clothOk({ breedId }, 'chucky'), false, `chucky must be dog & cat ONLY (rejected for ${breedId})`);
  });

  // 5. Verify Room Party Mode flashes rainbow lights across entire room
  const toasts = [];
  const state = {
    coins: 200,
    owner: { name: 'DJ', look: C.defaultLook('m') },
    pets: [{ id: 'dog1', breedId: 'shiba', name: '柴柴', wear: 'dino', items: { clothes: { dino: true } }, equip: {} }]
  };
  win.PetUI = { state: () => state, toast: (m) => toasts.push(m), open() {}, close() {} };
  win.PetStore = { save() {} };
  win.PetAvatar = { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') };
  win.Pet3D.loadThree = () => Promise.resolve();
  win.Pet3D.stage = () => ({ setActive() {} });
  win.PetLobby = {
    shared: {
      clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      angDiff: (a, b) => a - b,
      mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; },
      petPose() {}
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), ctx);

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();
  const pr = room.world.partyRig;
  assert(pr && pr.visible === false, 'Party rig should start hidden');
  assert(room.partyBtn, 'Room HUD must have Party Mode button');

  room.togglePartyMode(true);
  assert.strictEqual(room.partyMode, true);
  assert.strictEqual(pr.visible, true, 'Party rig must become visible in Party Mode');
  assert(pr.userData.beams.length >= 6 && pr.userData.lights.length >= 3, 'Party rig must have 6 rainbow beams & 3 orbiting PointLights');

  room.last = 0;
  room.frame(100);
  const rot0 = pr.userData.rotor.rotation.y;
  const col0 = JSON.stringify(room.hemi.color.c);
  for (let t = 200; t <= 600; t += 100) room.frame(t);
  const rot1 = pr.userData.rotor.rotation.y;
  const col1 = JSON.stringify(room.hemi.color.c);
  assert(rot1 > rot0 + 0.1, 'Ceiling rainbow disco rig must spin in Party Mode');
  assert.notStrictEqual(col1, col0, 'Room ambient/hemi rainbow lighting must flash/cycle colors in Party Mode');

  room.togglePartyMode(false);
  assert.strictEqual(room.partyMode, false);
  assert.strictEqual(pr.visible, false, 'Party rig must hide when Party Mode turns off');
  room.close();

  console.log('PASS: dino onesie, reindeer red-nose onesie, dog/cat Chucky front-knife outfit, concise titles & room Party Mode rainbow lights passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-dino-reindeer-chucky-partyroom.cjs', e);
  process.exit(1);
});
