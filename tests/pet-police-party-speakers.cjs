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

(async function run() {
  let floralArcCount = 0;
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() { this.pts = []; } moveTo(x, y) { this.pts.push([x, y]); } lineTo(x, y) { this.pts.push([x, y]); } quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { color: new Color(a), intensity: i }); } }
  class PointLight { constructor(c, i, d) { return Object.assign(makeNode3D('PointLight'), { color: new Color(c), intensity: i, distance: d }); } }
  let rayTarget = null;
  class Raycaster {
    constructor() { this.ray = { distanceToPoint: () => 999 }; }
    setFromCamera() {}
    intersectObject(obj) { return obj === rayTarget ? [{ object: obj }] : []; }
  }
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
          fillRect() {}, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {},
          arc() { floralArcCount++; }, fill() {}, stroke() {}, fillText() {}, strokeText() {}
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

  // 1. Verify PetCore CLOTHES definitions for police & party
  assert(C.CLOTHES.police && C.CLOTHES.police.allSp === true, 'police outfit must exist for all species');
  assert(C.CLOTHES.party && C.CLOTHES.party.allSp === true, 'party outfit must exist for all species');
  assert(C.CLOTHES.police.name.includes('警察'), 'police outfit name should mention 警察');
  assert(C.CLOTHES.party.name.includes('花襯衫') && C.CLOTHES.party.name.includes('墨鏡'), 'party outfit name should mention 花襯衫 & 墨鏡');

  const allSpecies = ['shiba', 'orange', 'budgie', 'slider', 'hedgehog', 'guineaPig', 'leo', 'horned', 'tai'];
  const now = Date.now();

  // 2. Verify police outfit across all 9 species: spinning glowing red/blue siren on head
  allSpecies.forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('m') };
    st.coins = 500;
    const p = C.adopt(st, breedId, '警長', 100, now).pet;
    assert(C.buyItem(st, p.id, 'police').ok, `buy police failed for ${breedId}`);
    assert(C.wear(st, p.id, 'police').ok && p.wear === 'police');

    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'police', `${breedId} must have outfitTag police`);
    assert(U.policeSiren && U.policeSiren.group.parent === U.head, `${breedId} siren must mount on head`);
    assert(U.policeSiren.redBulb && U.policeSiren.blueBulb, `${breedId} siren must have red & blue bulbs`);
    assert(U.policeSiren.redBeam && U.policeSiren.blueBeam, `${breedId} siren must have red & blue glowing beams`);
    assert(U.policeSiren.redLight && U.policeSiren.blueLight, `${breedId} siren must have real red & blue PointLights`);
    assert.strictEqual(U.policeSiren.redLight.color.c, 0xff1e38);
    assert.strictEqual(U.policeSiren.blueLight.color.c, 0x1e80ff);
    assert(typeof U.outfitAnim === 'function', `${breedId} police outfit must animate`);

    U.outfitAnim(0.2, 0.016);
    const r0 = U.policeSiren.rotor.rotation.y;
    const iR0 = U.policeSiren.redLight.intensity;
    U.outfitAnim(0.55, 0.016);
    const r1 = U.policeSiren.rotor.rotation.y;
    const iR1 = U.policeSiren.redLight.intensity;
    assert(r1 > r0 + 1.0, `${breedId} police siren rotor must spin continuously`);
    assert(Math.abs(iR1 - iR0) > 0.05, `${breedId} police siren glow intensity must pulse`);
  });

  // 3. Verify party outfit across all 9 species: floral shirt, pants, sunglasses & colorful spinning party light
  allSpecies.forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
    st.coins = 500;
    const p = C.adopt(st, breedId, '派對王', 100, now).pet;
    assert(C.buyItem(st, p.id, 'party').ok, `buy party failed for ${breedId}`);
    assert(C.wear(st, p.id, 'party').ok && p.wear === 'party');

    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'party', `${breedId} must have outfitTag party`);
    assert(U.partyFloralTex, `${breedId} party outfit must generate floral Hawaiian shirt texture`);
    assert(Array.isArray(U.partyPants) && U.partyPants.length >= 2, `${breedId} party outfit must include pants`);
    if (breedId === 'shiba' || breedId === 'orange' || breedId === 'guineaPig' || breedId === 'budgie') {
      assert(U.partyPants.length >= 6, `${breedId} should have leg pant sleeves + cuffs in addition to torso pants`);
    }
    assert(U.partyGlasses && U.partyGlasses.parent === U.head, `${breedId} party outfit must include sunglasses on head`);
    assert(U.partyLight && U.partyLight.group.parent === U.head, `${breedId} party light must mount on head`);
    assert(U.partyLight.beams.length >= 6 && U.partyLight.bulbs.length >= 6, `${breedId} party light must have 6 colorful bulbs & beams`);
    assert(U.partyLight.lights.length >= 2, `${breedId} party light must have rotating colorful PointLights`);

    U.outfitAnim(0.1, 0.016);
    const pr0 = U.partyLight.rotor.rotation.y;
    const lc0 = U.partyLight.lights[0].color.c;
    U.outfitAnim(0.85, 0.016);
    const pr1 = U.partyLight.rotor.rotation.y;
    const lc1 = U.partyLight.lights[0].color.c;
    assert(pr1 > pr0 + 1.0, `${breedId} party light rotor must spin continuously`);
    assert.notStrictEqual(lc1, lc0, `${breedId} party light color must cycle through colorful rainbow palette`);
  });
  assert(floralArcCount > 30, 'Floral shirt canvas texture should draw multi-petal hibiscus flowers & leaves');

  // 4. Verify left & right upright floor-standing tower speakers in PetRoom
  const toasts = [];
  const state = {
    coins: 200,
    owner: { name: 'DJ', look: C.defaultLook('m') },
    pets: [{ id: 'dog1', breedId: 'shiba', name: '柴柴', wear: 'party', items: { clothes: { party: true } }, equip: {} }]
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
  const w = room.world;

  assert(Array.isArray(w.speakers) && w.speakers.length === 2, 'Room must have 2 tower speakers (left & right)');
  assert(w.leftSpeaker && w.rightSpeaker, 'Room must expose leftSpeaker & rightSpeaker');
  assert(w.leftSpeaker.position.x < -5.3 && w.rightSpeaker.position.x > 5.3, 'Speakers must stand along left & right sides of the room');
  assert.strictEqual(w.leftSpeaker.position.y, 0, 'Left speaker must stand upright on floor');
  assert.strictEqual(w.rightSpeaker.position.y, 0, 'Right speaker must stand upright on floor');
  assert(Math.abs(w.leftSpeaker.position.z - w.rightSpeaker.position.z) < 0.01, 'Left & right speakers must be symmetrically aligned');
  assert.strictEqual(w.leftSpeaker.userData.upright, true);
  assert.strictEqual(w.rightSpeaker.userData.upright, true);
  assert(w.leftSpeaker.userData.height >= 1.8 && w.rightSpeaker.userData.height >= 1.8, 'Speakers must be tall upright tower speakers');
  assert(w.leftSpeaker.userData.woofers.length === 2 && w.rightSpeaker.userData.woofers.length === 2, 'Each speaker must have 2 large woofers');
  assert(w.leftSpeaker.userData.eqBars.length === 5 && w.rightSpeaker.userData.eqBars.length === 5, 'Each speaker must have 5 LED EQ bars');

  // Verify collisions push player out of left & right speakers
  const pLeft = makeVec(-5.6, 0, 0.45);
  room.collide(pLeft, 0.35);
  assert(pLeft.x > -5.1, `Collision must push player out of left speaker (x=${pLeft.x})`);
  const pRight = makeVec(5.6, 0, 0.45);
  room.collide(pRight, 0.35);
  assert(pRight.x < 5.1, `Collision must push player out of right speaker (x=${pRight.x})`);

  // Verify frame animation pumps woofers & cycles LED colors (party pet present!)
  room.last = 0;
  room.frame(100);
  const wz0 = w.leftSpeaker.userData.woofers[0].position.z;
  room.frame(280);
  const wz1 = w.leftSpeaker.userData.woofers[0].position.z;
  assert(wz0 >= 0.252 && wz1 >= 0.252 && Math.abs(wz1 - wz0) > 0.0005, 'Speaker woofers must animate bass pulse in room frame');

  // Verify tapping speaker cycles mode: on -> party -> off -> on
  assert.strictEqual(room.speakerMode, 'on');
  rayTarget = w.leftSpeaker;
  room.tap(200, 300);
  assert.strictEqual(room.speakerMode, 'party');
  room.tap(200, 300);
  assert.strictEqual(room.speakerMode, 'off');
  room.tap(200, 300);
  assert.strictEqual(room.speakerMode, 'on');
  assert(toasts.some((t) => t.includes('大喇叭')), 'Tapping speaker should show speaker mode toast');

  room.close();
  console.log('PASS: police spinning glowing siren outfit, party floral/pants/sunglasses/rainbow disco outfit & left/right upright room speakers tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-police-party-speakers.cjs', e);
  process.exit(1);
});
