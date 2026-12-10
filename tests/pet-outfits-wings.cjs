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
  S.coins = 5000;
  C.createOwner(S, 'Tester');
  S.owner.level = 10;

  const breeds = ['shiba', 'orange', 'cockatoo', 'slider', 'leo', 'horned', 'tai'];

  breeds.forEach((breedId, i) => {
    const p = C.adopt(S, breedId, 'Wing' + i, 90, Date.now()).pet;

    // 1. Buy & build Blue Morpho butterfly outfit
    const rb = C.buyItem(S, p.id, 'butterfly');
    assert(rb.ok, `${breedId} buy butterfly failed: ${rb.msg}`);
    const gb = buildPet(p, 1);
    const Ub = gb.userData;
    assert(Ub.outfitWings && Ub.outfitWings.type === 'butterfly', `${breedId} should have butterfly wings`);
    assert(Ub.outfitWings.freq <= 2.5, 'Butterfly wing flap frequency should be slow');

    const bNodes = collectNodes(gb);
    assert(bNodes.some((n) => n.material && n.material.color === '#008cff'), `${breedId} Morpho wings should have electric blue #008cff`);
    assert(bNodes.some((n) => n.material && n.material.color === '#15161f'), `${breedId} Morpho wings should have black border #15161f`);

    const psB = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
    animatePet(gb, psB, 0.05, 'idle');
    const lz0 = Ub.outfitWings.left.rotation.z;
    const rz0 = Ub.outfitWings.right.rotation.z;
    assert(Math.abs(lz0 + rz0) < 1e-6, 'Butterfly left/right wings must mirror symmetrically');
    animatePet(gb, psB, 0.75, 'idle');
    const lz1 = Ub.outfitWings.left.rotation.z;
    assert(Math.abs(lz1 - lz0) > 0.15, `${breedId} butterfly wings should visibly flap slowly over time (d=${Math.abs(lz1 - lz0)})`);

    // 2. Buy & build Angel outfit
    const ra = C.buyItem(S, p.id, 'angel');
    assert(ra.ok, `${breedId} buy angel failed: ${ra.msg}`);
    const ga = buildPet(p, 1);
    const Ua = ga.userData;
    assert(Ua.outfitWings && Ua.outfitWings.type === 'angel', `${breedId} should have angel wings`);
    assert(Ua.outfitWings.halo, `${breedId} angel outfit should have a halo`);
    assert(Ua.outfitWings.freq <= 2.0, 'Angel wing flap frequency should be slow');

    const psA = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
    animatePet(ga, psA, 0.05, 'idle');
    const alz0 = Ua.outfitWings.left.rotation.z;
    const hy0 = Ua.outfitWings.halo.position.y;
    animatePet(ga, psA, 0.85, 'idle');
    const alz1 = Ua.outfitWings.left.rotation.z;
    const hy1 = Ua.outfitWings.halo.position.y;
    assert(Math.abs(alz1 - alz0) > 0.1, `${breedId} angel wings should visibly flap slowly over time`);
    assert(Math.abs(hy1 - hy0) > 0.002, `${breedId} angel halo should gently bob over time`);
  });

  console.log('PASS: Blue Morpho butterfly & angel slow-flapping wings tests passed (7 species)');
})();
