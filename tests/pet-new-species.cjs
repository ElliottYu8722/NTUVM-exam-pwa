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
    translateX(v) { this.position.x += v; return this; }, translateY(v) { this.position.y += v; return this; }, translateZ(v) { this.position.z += v; return this; },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, lookAt() {}
  };
}
function collectNodes(root, out = []) {
  out.push(root);
  (root.children || []).forEach((c) => collectNodes(c, out));
  return out;
}
function createThreeMock() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} bezierCurveTo() {} quadraticCurveTo() {} closePath() {} }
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
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {}, stopPropagation() {} })); },
    querySelector() { return null; },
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
    document: { readyState: 'loading', addEventListener() {}, createElement: () => ({ width: 0, height: 0, getContext: () => ({ fillStyle: '', fillRect() {} }) }) },
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array,
    setTimeout() { return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);
  ctx.Pet3D._setThree(createThreeMock());
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8'), ctx);

  const C = ctx.PetCore;
  const { buildPet } = ctx.Pet3D._i();
  const animatePet = ctx.PetPlay._animatePet;

  // 1. Check SPECIES grouping: 特寵 contains hedgehog, frog, gecko, fish
  assert.strictEqual(JSON.stringify(C.SPECIES), JSON.stringify([['dog', '狗'], ['cat', '貓'], ['bird', '鳥'], ['turtle', '烏龜'], ['exotic', '特寵']]));
  ['hedgehog', 'frog', 'gecko', 'fish'].forEach((sp) => {
    assert.strictEqual(C.adoptGroupOf(sp), 'exotic', `${sp} must group under exotic (特寵)`);
  });
  assert.strictEqual(C.adoptGroupOf('turtle'), 'turtle');
  assert.strictEqual(C.adoptGroupOf('dog'), 'dog');

  // 2. Check new breeds exist and can be adopted, fed, and wear all outfits
  const S = C.newState();
  S.coins = 5000;
  C.createOwner(S, 'Tester');
  S.owner.level = 10;

  const newBreeds = ['poodleRed', 'hedgehog', 'leoBW'];
  const outfits = ['xmas', 'gold', 'butterfly', 'angel', 'sales', 'sailor', 'rocker', 'vet', 'wizard'];
  newBreeds.forEach((b, i) => {
    const r = C.adopt(S, b, 'New' + i, 60, Date.now());
    assert(r.ok, `adopt ${b} failed: ${r.msg}`);
    const p = r.pet;
    assert(C.feed(S, p.id, 'small', Date.now()).ok, `feed ${b} should succeed`);
    assert(C.snack(S, p.id, Date.now()).ok, `snack ${b} should succeed`);

    const g0 = buildPet(p, 1);
    const nodes0 = collectNodes(g0);
    if (b === 'poodleRed') {
      assert(nodes0.some((n) => n.kind === 'InstancedMesh'), 'poodleRed should have curly InstancedMesh puffs');
      assert(nodes0.some((n) => n.material && n.material.color === '#b34722'), 'poodleRed should use red coat color #b34722');
    } else if (b === 'hedgehog') {
      assert.strictEqual(g0.userData.hedgehog, true, 'hedgehog userData flag');
      const cones = nodes0.filter((n) => n.geo && n.geo.type === 'ConeGeometry');
      assert(cones.length >= 25, `hedgehog should have 3D cone quills (got ${cones.length})`);
    } else if (b === 'leoBW') {
      assert(nodes0.some((n) => n.material && n.material.color === '#f2f3f6'), 'leoBW should have white body #f2f3f6');
      assert(nodes0.some((n) => n.material && n.material.color === '#1e2026'), 'leoBW should have black spots #1e2026');
    }

    outfits.forEach((oid) => {
      const bo = C.buyItem(S, p.id, oid);
      assert(bo.ok, `${b} should be able to buy ${oid}: ${bo.msg}`);
      const gw = buildPet(p, 1);
      const ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
      animatePet(gw, ps, 0.2, 'walk');
    });
  });

  // 3. Verify PetUI adopt screen displays 特寵 tab with 刺蝟 / 豹紋守宮 / 黑白色守宮 / 角蛙 / 鯛魚
  const S2 = C.newState();
  C.createOwner(S2, 'Adopter');
  const doc = {
    readyState: 'complete', head: makeEl('head'), body: makeEl('body'),
    createElement: (t) => makeEl(t), createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    getElementById: () => null, addEventListener() {}
  };
  const uiWin = {
    document: doc, PetCore: C, Pet3D: ctx.Pet3D,
    PetStore: { load: () => S2, save() {}, requestPersist() {} },
    addEventListener() {}, dispatchEvent() {}, CustomEvent: function () {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise,
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
  };
  uiWin.window = uiWin; uiWin.globalThis = uiWin;
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), uiWin);
  uiWin.PetUI.open();

  // Dog tab should include 紅貴賓
  const dogTexts = findAll(doc.body, (n) => !!n.textContent).map((n) => n.textContent);
  assert(dogTexts.some((t) => t.includes('紅貴賓')), 'Dog adopt tab must list 紅貴賓');

  // Switch to 特寵 tab
  const exBtn = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.textContent === '特寵')[0];
  assert(exBtn, 'Adopt screen must have 特寵 category tab');
  exBtn.click();
  const exTexts = findAll(doc.body, (n) => !!n.textContent).map((n) => n.textContent);
  ['刺蝟', '豹紋守宮', '黑白色', '角蛙', '鯛魚'].forEach((label) => {
    assert(exTexts.some((t) => t.includes(label)), `特寵 tab must contain ${label}`);
  });

  console.log('PASS: poodleRed, hedgehog, leoBW, and exotic (特寵) grouping tests passed');
})();
