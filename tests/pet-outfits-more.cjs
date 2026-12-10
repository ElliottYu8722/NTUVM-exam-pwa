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

  const S = C.newState();
  S.coins = 20000;
  C.createOwner(S, 'Tester');
  S.owner.level = 10;

  const breeds = ['shiba', 'orange', 'cockatoo', 'slider', 'leo', 'horned', 'tai'];
  const outfits = ['sales', 'sailor', 'rocker', 'vet', 'wizard'];

  breeds.forEach((breedId, i) => {
    const p = C.adopt(S, breedId, 'Style' + i, 120, Date.now()).pet;
    const baseCount = collectNodes(buildPet(p, 1)).length;

    outfits.forEach((oid) => {
      const r = C.buyItem(S, p.id, oid);
      assert(r.ok, `${breedId} buy ${oid} failed: ${r.msg}`);
      assert.strictEqual(p.wear, oid);

      const g = buildPet(p, 1);
      const U = g.userData;
      assert.strictEqual(U.outfitTag, oid, `${breedId} should apply ${oid} outfitTag`);
      const count = collectNodes(g).length;
      assert(count > baseCount + 5, `${breedId} ${oid} should add rich 3D outfit geometry (${count} vs ${baseCount})`);

      if (oid === 'wizard') {
        assert(Array.isArray(U.sparkles) && U.sparkles.length >= 10, `${breedId} wizard should have magic sparkles`);
        const ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
        animatePet(g, ps, 0.3, 'idle');
      }
    });
  });

  // Verify old save migration populates all new clothes keys
  const oldSave = C.newState();
  C.createOwner(oldSave, 'Old');
  oldSave.pets.push({ id: 'p1', name: 'OldDog', breedId: 'shiba', adoptTs: Date.now(), initAgeDays: 10, items: { clothes: { normal: true } } });
  C.migrate(oldSave);
  outfits.concat(['xmas', 'butterfly', 'angel', 'gold']).forEach((k) => {
    assert.strictEqual(oldSave.pets[0].items.clothes[k], false, `migrate should initialize clothes.${k} to false`);
  });

  console.log('PASS: all-species sales/sailor/rocker/vet/wizard outfits tests passed (7 species x 5 outfits)');
})();
