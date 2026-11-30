'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeVec(x, y, z) {
  return { x: x || 0, y: y || 0, z: z || 0, set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; }, setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }, copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; } };
}
function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    material: mat || { opacity: 1 }, userData: {}, parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    translateX(v) { this.position.x += v; return this; },
    translateY(v) { this.position.y += v; return this; },
    translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, lookAt() {}
  };
}
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() { this.pts = []; } moveTo(x, y) { this.pts.push([x, y]); } lineTo(x, y) { this.pts.push([x, y]); } bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
  class ShapeGeometry { constructor(s) { this.type = 'ShapeGeometry'; this.shape = s; } }
  const Geo = (type) => function () { return { type, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; } }; };
  const Mat = function (o) { return Object.assign({ opacity: 1 }, o || {}); };
  return {
    Group, Mesh, InstancedMesh, Object3D, Vector3, Color, DataTexture, Shape, ShapeGeometry,
    BoxGeometry: Geo('BoxGeometry'), PlaneGeometry: Geo('PlaneGeometry'), CircleGeometry: Geo('CircleGeometry'),
    CylinderGeometry: Geo('CylinderGeometry'), SphereGeometry: Geo('SphereGeometry'), CapsuleGeometry: Geo('CapsuleGeometry'),
    ConeGeometry: Geo('ConeGeometry'), TorusGeometry: Geo('TorusGeometry'), DodecahedronGeometry: Geo('DodecahedronGeometry'),
    IcosahedronGeometry: Geo('IcosahedronGeometry'), OctahedronGeometry: Geo('OctahedronGeometry'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, RedFormat: 1, NearestFilter: 1, DoubleSide: 2, BackSide: 1
  };
}

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0] || null; },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {}, stopPropagation() {} })); },
    querySelector() { return null; },
    getBoundingClientRect() { return { top: 0, left: 0, width: 100, height: 100 }; },
    classList: { add() {}, remove() {} }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(function run() {
  const ctx = {
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array,
    setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  // Load pet-core.js
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  const C = ctx.PetCore;

  // 1. Test PetCore: ALL 7 species can buy and wear xmas & gold
  const S = C.newState();
  S.coins = 5000;
  C.createOwner(S, 'Tester');
  S.owner.level = 10;
  const breeds = ['shiba', 'orange', 'cockatoo', 'slider', 'leo', 'horned', 'tai'];
  const pets = breeds.map((b, i) => {
    const r = C.adopt(S, b, 'P' + i, 100, Date.now());
    assert(r.ok, 'adopt ' + b + ' failed: ' + r.msg);
    return r.pet;
  });

  pets.forEach((p) => {
    const rx = C.buyItem(S, p.id, 'xmas');
    assert(rx.ok, `${p.breedId} should be able to buy xmas: ${rx.msg}`);
    assert.strictEqual(p.wear, 'xmas');

    const rg = C.buyItem(S, p.id, 'gold');
    assert(rg.ok, `${p.breedId} should be able to buy gold: ${rg.msg}`);
    assert.strictEqual(p.wear, 'gold');
  });

  // 2. Test PetUI Shop renders 衣服 with 聖誕限定服飾 & 高級華麗金光閃閃衣服 for NON-mammal (bird, turtle, gecko, frog, fish)
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    getElementById: () => null,
    addEventListener() {}
  };
  const uiWin = {
    document: doc,
    PetCore: C,
    PetStore: { load: () => S, save() {}, requestPersist() {} },
    addEventListener() {}, dispatchEvent() {}, CustomEvent: function () {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise,
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
  };
  uiWin.window = uiWin; uiWin.globalThis = uiWin;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), uiWin);
  uiWin.PetUI.open();
  const shopNav = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.innerHTML && n.innerHTML.includes('商店'))[0];
  assert(shopNav, 'Shop nav button should exist');
  shopNav.click();

  // Pick a non-mammal (e.g. bird 'P2') and expand 衣服 accordion
  const birdBtn = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.textContent === 'P2')[0];
  assert(birdBtn, 'Bird pet chip should exist in shop');
  birdBtn.click();
  const clothesToggle1 = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-shop-toggle') === 'clothes')[0];
  assert(clothesToggle1, 'Bird shop MUST show 衣服 accordion header');
  clothesToggle1.click();
  const texts = findAll(doc.body, (n) => !!n.textContent).map((n) => n.textContent);
  assert(texts.some((t) => t.includes('聖誕限定服飾')), 'Bird shop MUST show Christmas outfit');
  assert(texts.some((t) => t.includes('高級華麗金光閃閃衣服')), 'Bird shop MUST show Gold outfit');

  const fishBtn = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.textContent === 'P6')[0];
  assert(fishBtn, 'Fish pet chip should exist in shop');
  fishBtn.click();
  const fishTexts = findAll(doc.body, (n) => !!n.textContent).map((n) => n.textContent);
  assert(fishTexts.some((t) => t.includes('聖誕限定服飾')), 'Fish shop MUST show Christmas outfit');
  assert(fishTexts.some((t) => t.includes('高級華麗金光閃閃衣服')), 'Fish shop MUST show Gold outfit');

  // 3. Test Pet3D buildPet + PetPlay._animatePet for xmas & gold sparkles across ALL 7 species
  const T = createThreeMock();
  const win3d = {
    document: { readyState: 'loading', addEventListener() {}, createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillStyle: '', fillRect() {} }) }) },
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setInterval: () => 1, clearInterval() {}
  };
  win3d.window = win3d; win3d.globalThis = win3d;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), win3d);
  win3d.Pet3D._setThree(T);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), win3d);

  const { buildPet } = win3d.Pet3D._i();
  const animatePet = win3d.PetPlay._animatePet;

  breeds.forEach((breedId) => {
    const gx = buildPet({ breedId, bcs: 5, wear: 'xmas', items: { clothes: { xmas: true } } }, 1);
    assert(gx && gx.userData, breedId + ' xmas build ok');

    const gg = buildPet({ breedId, bcs: 5, wear: 'gold', items: { clothes: { gold: true } } }, 1);
    const U = gg.userData;
    assert(Array.isArray(U.sparkles) && U.sparkles.length >= 20, `${breedId} gold outfit must have >=20 golden sparkles (got ${U.sparkles && U.sparkles.length})`);
    assert(typeof U.outfitAnim === 'function', `${breedId} gold outfit must register outfitAnim`);

    const ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
    animatePet(gg, ps, 0.1, 'idle');
    const op0 = U.sparkles.map((s) => s.m.material.opacity);
    const sc0 = U.sparkles.map((s) => s.m.scale.x);
    const y0 = U.sparkles.map((s) => s.m.position.y);

    animatePet(gg, ps, 0.45, 'idle');
    const opChanged = U.sparkles.some((s, idx) => Math.abs(s.m.material.opacity - op0[idx]) > 0.05);
    const scChanged = U.sparkles.some((s, idx) => Math.abs(s.m.scale.x - sc0[idx]) > 0.05);
    const yChanged = U.sparkles.some((s, idx) => Math.abs(s.m.position.y - y0[idx]) > 0.005);
    assert(opChanged && scChanged && yChanged, `${breedId} gold sparkles must twinkle (opacity, scale, and float position)`);
  });

  console.log('PASS: all-species xmas outfit & sparkling gold outfit tests passed (7 species)');
})();
