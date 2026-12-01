'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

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
    material: mat || {},
    userData: {},
    parent: null,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; },
    translateX() { return this; }, translateY() { return this; }, translateZ() { return this; },
    lookAt() {}
  };
}

(async function run() {
  class Group { constructor() { return makeNode3D('Group'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class InstancedMesh { constructor(g, m, n) { const o = makeNode3D('InstancedMesh', g, m); o.count = n; o.instanceMatrix = { needsUpdate: false }; o.setMatrixAt = () => {}; return o; } }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Color { constructor(c) { this.c = c; } set(v) { this.c = v; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() { this.pts = []; } moveTo(x, y) { this.pts.push([x, y]); } lineTo(x, y) { this.pts.push([x, y]); } quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  const Geo = (type) => function (...args) { return { type, args, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, translate() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { return Object.assign({}, o || {}); };
  const T = {
    Group, Mesh, InstancedMesh, Object3D, Vector3, Color, CanvasTexture, DataTexture, Shape,
    SphereGeometry: Geo('Sphere'), BoxGeometry: Geo('Box'), CylinderGeometry: Geo('Cylinder'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), PlaneGeometry: Geo('Plane'),
    CircleGeometry: Geo('Circle'), ShapeGeometry: Geo('Shape'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };
  const document = {
    createElement: () => ({ style: {}, children: [], appendChild() {}, getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {} }) }),
    head: { appendChild() {} }, body: { appendChild() {} }
  };
  const win = { document, addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {} };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8'), ctx);

  const C = win.PetCore;
  win.Pet3D._setThree(T);
  const I = win.Pet3D._i();
  const now = Date.now();

  const specs = [
    ['borderCollie', '邊境牧羊犬（黑白）', '#1f2126', '#ffffff'],
    ['borderCollieGold', '邊境牧羊犬（黃白）', '#d89238', '#fffaf0']
  ];

  specs.forEach(([id, name, mainCol, whiteCol]) => {
    const b = C.breed(id);
    assert(b, `Breed ${id} must exist`);
    assert.strictEqual(b.name, name);
    assert.strictEqual(b.sp, 'dog');
    const pr = win.Pet3D.PARAMS[id];
    assert(pr && pr.ear === 'collie' && pr.borderCollie === true);
    assert.strictEqual(pr.col, mainCol);
    assert.strictEqual(pr.col2, whiteCol);

    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
    st.coins = 500;
    const ad = C.adopt(st, id, '邊牧', 120, now);
    assert(ad.ok, `Adopt ${id} must succeed`);

    const g = I.buildPet(ad.pet, 1);
    const U = g.userData;
    assert.strictEqual(U.ears.length, 2, `${id} must have 2 sculpted Border Collie ears`);
    U.ears.forEach((eg) => {
      assert.strictEqual(eg.userData.kind, 'up');
      const em = eg.children[0];
      assert(em && em.children.length >= 4, `${id} semi-prick ear must have base, inner ear, tipped apex & fur tuft`);
    });
    assert(Array.isArray(U.borderCollieDetails) && U.borderCollieDetails.length >= 16, `${id} must include blaze, ruffs, white collar/mane, socks, leg feathering & white tail tip`);

    // Verify compatible with outfits including chucky, dino, reindeer, police, party
    ['chucky', 'dino', 'reindeer', 'police', 'party'].forEach((ck) => {
      assert(C.buyItem(st, ad.pet.id, ck).ok, `${id} should buy ${ck}`);
      assert(C.wear(st, ad.pet.id, ck).ok, `${id} should wear ${ck}`);
      const og = I.buildPet(ad.pet, 1);
      assert.strictEqual(og.userData.outfitTag, ck);
    });
  });

  console.log('PASS: Border Collie (black/white & yellow/white) sculpted ears, blaze/ruff/socks/tail-tip & outfits tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-border-collie.cjs', e);
  process.exit(1);
});
