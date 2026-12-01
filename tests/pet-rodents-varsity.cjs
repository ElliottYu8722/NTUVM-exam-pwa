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
function collectNodes(root, out = []) {
  out.push(root);
  (root.children || []).forEach((c) => collectNodes(c, out));
  return out;
}

(async function run() {
  const canvasTexts = [];
  const makeCanvas = () => ({
    width: 0, height: 0,
    getContext() {
      return {
        fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
        fillRect() {}, strokeRect() {},
        fillText(t) { canvasTexts.push(String(t)); },
        strokeText(t) { canvasTexts.push(String(t)); }
      };
    }
  });
  const document = {
    createElement: (tag) => (tag === 'canvas' ? makeCanvas() : { style: {}, children: [], appendChild() {} }),
    head: { appendChild() {} }, body: { appendChild() {} }
  };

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
    DodecahedronGeometry: Geo('Dodecahedron'), IcosahedronGeometry: Geo('Icosahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };

  const win = {
    document,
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

  // 1. Verify all 5 new exotic rodents exist in PetCore under 特寵 (exotic)
  const newRodents = [
    ['guineaPig', '天竺鼠', 'guinea'],
    ['mapleHamster', '楓葉鼠', 'hamster'],
    ['hamsterYellow', '小倉鼠（黃色）', 'hamster'],
    ['hamsterGray', '小倉鼠（灰色）', 'hamster'],
    ['fancyRat', '花枝鼠', 'rat']
  ];
  assert(C.EXOTIC_SP.includes('rodent'), 'EXOTIC_SP must include rodent');
  assert.strictEqual(C.FEED_STYLE.rodent, 'dish');
  assert(C.FOOD.rodent && C.snackList({ breedId: 'guineaPig' }).length >= 4 && C.GEAR.rodent && C.goText({ breedId: 'guineaPig' }));
  assert(C.TOYS.toy.sp.includes('rodent'), 'Rodents should be able to use藏食玩具');

  const S = C.newState();
  S.owner = { name: 'Tester', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
  S.coins = 5000;
  const now = Date.now();

  newRodents.forEach(([id, name, kind]) => {
    const b = C.breed(id);
    assert(b, `Breed ${id} must exist`);
    assert.strictEqual(b.name, name);
    assert.strictEqual(b.sp, 'rodent');
    assert.strictEqual(C.adoptGroupOf(b), 'exotic', `${id} must be grouped under 特寵`);
    const pr = win.Pet3D.PARAMS[id];
    assert(pr && pr.sp === 'rodent' && pr.kind === kind, `Pet3D.PARAMS.${id} must be rodent (${kind})`);

    const petObj = { id: 'p_' + id, breedId: id, name, bcs: 5, muscle: 0, wear: '', items: { clothes: {} }, equip: {} };
    const g = I.buildPet(petObj, 1);
    assert(g && g.userData && g.userData.rodent === true && g.userData.rodentKind === kind, `buildPet should build ${id}`);
    if (kind === 'rat') {
      assert(g.userData.tail && g.userData.tail.children.length >= 5, 'Fancy rat should have multi-segment long tail');
    }
  });

  // 2. Verify varsity baseball hoodie jacket exists in PetCore.CLOTHES for ALL species
  assert(C.CLOTHES.varsity, 'CLOTHES.varsity must exist');
  assert.strictEqual(C.CLOTHES.varsity.allSp, true, 'varsity must be available for all species');
  assert(C.CLOTHES.varsity.name.includes('VM') && C.CLOTHES.varsity.name.includes('棒球外套'));

  // Test adopting, buying, wearing, and 3D-building varsity hoodie on ALL 9 species!
  const allSpeciesSamples = [
    'shiba',         // dog
    'orange',        // cat
    'budgie',        // bird
    'slider',        // turtle
    'hedgehog',      // hedgehog
    'guineaPig',     // rodent (guinea)
    'mapleHamster',  // rodent (hamster)
    'hamsterYellow', // rodent (hamster yellow)
    'hamsterGray',   // rodent (hamster gray)
    'fancyRat',      // rodent (rat)
    'leo',           // gecko
    'horned',        // frog
    'tai'            // fish
  ];

  allSpeciesSamples.forEach((breedId) => {
    const st = C.newState();
    st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
    st.coins = 500;
    const ad = C.adopt(st, breedId, '測試', 100, now);
    assert(ad.ok, `Adopt ${breedId} should succeed`);
    const p = ad.pet;
    assert.strictEqual(C.clothOk(p, 'varsity'), true, `clothOk(varsity) must be true for ${breedId}`);
    const buy = C.buyItem(st, p.id, 'varsity');
    assert(buy.ok, `Buying varsity must succeed for ${breedId}: ${buy.msg}`);
    const w = C.wear(st, p.id, 'varsity');
    assert(w.ok && p.wear === 'varsity', `Wearing varsity must succeed for ${breedId}`);

    const g = I.buildPet(p, 1);
    const U = g.userData;
    assert.strictEqual(U.outfitTag, 'varsity', `${breedId} must apply varsity outfit`);
    assert(U.varsityHood && U.varsityHood.parent === U.head, `${breedId} must have connected hood attached to head`);
    assert(U.varsityHood.children.length >= 4, `${breedId} hood must include outer shell, cream lining, rim & drape`);
    assert(Array.isArray(U.varsityBadges) && U.varsityBadges.length >= 3, `${breedId} must have VM back & side patches`);

    // Verify cream (#f7eed8) and varsity blue (#2456a8) materials are present on the model
    const nodes = collectNodes(g);
    const colors = nodes.map((n) => n.material && n.material.color).filter(Boolean);
    assert(colors.includes('#f7eed8'), `${breedId} varsity jacket must include cream color`);
    assert(colors.includes('#2456a8'), `${breedId} varsity jacket must include varsity blue color`);
  });

  // 3. Verify "VM" text was drawn onto the varsity badge canvas texture
  assert(canvasTexts.includes('VM'), 'Varsity jacket canvas badge must render "VM" lettering');

  // 4. Verify all other allSp outfits also build cleanly on the new rodent species
  ['xmas', 'gold', 'butterfly', 'angel', 'sales', 'sailor', 'rocker', 'vet', 'wizard'].forEach((ck) => {
    const p = { id: 'r1', breedId: 'fancyRat', name: '花枝', bcs: 5, muscle: 0, wear: ck, items: { clothes: { [ck]: true } }, equip: {} };
    const g = I.buildPet(p, 1);
    assert(g && g.userData, `Rodent should render ${ck} outfit cleanly`);
  });

  console.log('PASS: 5 exotic rodents (guineaPig, mapleHamster, hamsterYellow, hamsterGray, fancyRat) & all-species VM hooded varsity jacket tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-rodents-varsity.cjs', e);
  process.exit(1);
});
