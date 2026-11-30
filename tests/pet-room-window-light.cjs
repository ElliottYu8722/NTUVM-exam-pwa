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
    tagName: tag.toUpperCase(), id: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(), value: '',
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
    emit(type, ev) { (this.listeners[type] || []).forEach((fn) => fn(Object.assign({ target: this, stopPropagation() {}, preventDefault() {} }, ev || {}))); },
    click() { this.emit('click'); },
    getBoundingClientRect() { return { left: 0, top: 0, width: 132, height: 132 }; }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}
function makeVec(x, y, z) {
  return { x: x || 0, y: y || 0, z: z || 0, set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; }, setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, mat, visible: true, children: [], position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

(async function run() {
  const store = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  function makeColor(c) {
    return { r: 1, g: 1, b: 1, c, setRGB(r, g, b) { this.r = r; this.g = g; this.b = b; }, setHex(h) { this.c = h; }, set(v) { this.c = v; } };
  }
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } set(x, y) { this.x = x; this.y = y; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { return makeColor(c); } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class PerspectiveCamera { constructor() { this.position = makeVec(0, 0, 0); } updateProjectionMatrix() {} lookAt() {} }
  class WebGLRenderer { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {} }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class PointLight { constructor(a, i) { return Object.assign(makeNode3D('Light'), { intensity: i, color: makeColor(a) }); } }
  class Raycaster { constructor() { this.ray = { distanceToPoint: () => 999 }; } setFromCamera() {} intersectObject() { return []; } }
  const Geo = (type) => function () { return { type }; };
  const Mat = function (o) { return Object.assign({ color: makeColor(0xffffff) }, o || {}); };
  const T = {
    Group, Scene, Mesh, Vector2, Vector3, Color, CanvasTexture, PerspectiveCamera, WebGLRenderer,
    HemisphereLight, DirectionalLight, PointLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, DoubleSide: 2, SRGBColorSpace: 'srgb'
  };

  let drawCalls = 0;
  const state = { coins: 100, owner: { name: 'Tester', look: { g: 'f' } }, pets: [{ id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴' }] };
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() { drawCalls++; }, strokeRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, arc() { drawCalls++; }, fill() {}, stroke() {}, fillText() {}
        });
      }
      return el;
    },
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] })
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document, localStorage,
    PetCore: { CFG: {}, MEALS: [], TOYS: {}, TRICKS: {}, spOf: (p) => p.sp, findPet: (S, id) => S.pets.find((p) => p.id === id) || null, food: () => ({}), snackList: () => [], feedStyle: () => 'bowl', trickOk: () => false, nailDue: () => false },
    PetUI: { state: () => state, toast() {}, open() {}, close() {} },
    PetStore: { save() {} },
    PetAvatar: { build: () => makeNode3D('Avatar'), newAnim: () => ({ t: 0 }), animate() {}, label: () => makeNode3D('Label') },
    Pet3D: { loadThree: () => Promise.resolve(), stage: () => ({ setActive() {} }), _i: () => ({ T, toon: (c, o) => Object.assign({ color: c }, o || {}), mesh: (g, m, x, y, z) => { const n = makeNode3D('Mesh', g, m); n.position.set(x || 0, y || 0, z || 0); return n; }, heartGeo: () => ({}), buildPet: () => Object.assign(makeNode3D('Pet'), { userData: { scale: 1, tl: 0.5, hr: 0.25, upperBase: 0.5, headBase: 0.3 } }), feedProp: () => makeNode3D('Feed') }) },
    PetLobby: { shared: { clamp: (v, a, b) => Math.max(a, Math.min(b, v)), angDiff: (a, b) => a - b, mkBtn: (l, c, fn) => { const b = makeEl('button'); b.textContent = l; b.addEventListener('click', fn); return b; }, petPose() {} } },
    addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {}
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8'), Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout, clearTimeout }));

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room = win.PetRoom.current();

  // 1. At spawn (0, 2.6), both window & light switch proximity buttons are hidden
  assert.strictEqual(room.winBtn.style.display, 'none', 'winBtn hidden away from window');
  assert.strictEqual(room.lightBtn.style.display, 'none', 'lightBtn hidden away from door light switch');

  // 2. Approach window -> 開窗 button appears; click to open -> sashes swing open & vista draws beach/sea/sky
  room.me.root.position.set(-1.75, 0, -2.5);
  room.step(0.05);
  assert.strictEqual(room.winBtn.style.display, '', 'winBtn should show near window');
  assert.strictEqual(room.winBtn.textContent, '開窗');

  const beforeDraws = drawCalls;
  room.winBtn.click();
  assert.strictEqual(room.winOpen, true);
  assert.strictEqual(room.winBtn.textContent, '關窗');
  assert(drawCalls > beforeDraws, 'Opening window should redraw ocean/beach/sky vista');

  for (let i = 0; i < 30; i++) room.step(0.05);
  const wu = room.world.win.userData;
  assert(wu.leftSash.rotation.y > 0.9, `Left window sash should swing open (got ${wu.leftSash.rotation.y})`);
  assert(wu.rightSash.rotation.y < -0.9, `Right window sash should swing open (got ${wu.rightSash.rotation.y})`);

  // 3. Time-of-day dynamic sky (day sun -> sunset -> night moon -> dawn)
  const daySky = room.updateWindowVista(12);
  assert.strictEqual(daySky.phase, 'day');
  assert.strictEqual(daySky.celestial, 'sun');
  assert(daySky.brightness >= 0.95);

  const sunsetSky = room.updateWindowVista(18);
  assert.strictEqual(sunsetSky.phase, 'sunset');
  assert.strictEqual(sunsetSky.celestial, 'sun');
  assert(sunsetSky.brightness < daySky.brightness && sunsetSky.brightness > 0.25);

  const nightSky = room.updateWindowVista(23);
  assert.strictEqual(nightSky.phase, 'night');
  assert.strictEqual(nightSky.celestial, 'moon');
  assert(nightSky.brightness < 0.25, `Night sky should be dark (brightness=${nightSky.brightness})`);

  const dawnSky = room.updateWindowVista(6);
  assert.strictEqual(dawnSky.phase, 'dawn');
  assert.strictEqual(dawnSky.celestial, 'sun');

  // 4. Approach door light switch -> 電燈 button appears; adjust brightness & color temp (white <-> yellow)
  room.me.root.position.set(2.46, 0, 3.4);
  room.step(0.05);
  assert.strictEqual(room.lightBtn.style.display, '', 'lightBtn should show near light switch');
  assert.strictEqual(room.winBtn.style.display, 'none', 'winBtn hidden away from window');

  room.lightBtn.click();
  assert(room.lightModal, 'Clicking 電燈 should open light control modal');

  const bSlider = findAll(room.lightModal, (n) => n.getAttribute && n.getAttribute('data-light-brightness') === '1')[0];
  const wSlider = findAll(room.lightModal, (n) => n.getAttribute && n.getAttribute('data-light-warmth') === '1')[0];
  const pwrBtn = findAll(room.lightModal, (n) => n.getAttribute && n.getAttribute('data-light-power') === '1')[0];
  assert(bSlider && wSlider && pwrBtn, 'Light modal must expose power toggle, brightness slider & color temp slider');

  // Bright cool white light (warmth = 0)
  bSlider.value = '135'; bSlider.emit('input');
  wSlider.value = '0'; wSlider.emit('input');
  const brightInt = room.sun.intensity;
  assert(brightInt > 1.6, `Bright setting should raise sun intensity (got ${brightInt})`);
  assert(room.sun.color.b > room.sun.color.r, 'Cool white light should have higher blue than red');

  // Dim warm yellow light (warmth = 100)
  bSlider.value = '40'; bSlider.emit('input');
  wSlider.value = '100'; wSlider.emit('input');
  const dimInt = room.sun.intensity;
  assert(dimInt < brightInt * 0.45, `Dim setting should significantly lower intensity (dim=${dimInt}, bright=${brightInt})`);
  assert(room.sun.color.r > room.sun.color.b + 0.3, 'Warm yellow light should have much higher red than blue');

  // Power off dims room
  pwrBtn.click();
  assert.strictEqual(room.roomLight.on, false);
  assert(room.sun.intensity < 0.25, 'Turning light off should darken the room');

  // Turn back on with saved values and verify persistence across reopen
  pwrBtn.click();
  room.close();

  win.PetRoom.start('dog1');
  await new Promise((r) => setImmediate(r));
  await new Promise((r) => setImmediate(r));
  const room2 = win.PetRoom.current();
  assert.strictEqual(room2.roomLight.on, true);
  assert(Math.abs(room2.roomLight.brightness - 0.4) < 1e-6, 'Saved brightness should persist');
  assert(Math.abs(room2.roomLight.warmth - 1.0) < 1e-6, 'Saved warmth should persist');
  room2.close();

  console.log('PASS: interactive beach/ocean time-of-day window & door light brightness/color-temp tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
