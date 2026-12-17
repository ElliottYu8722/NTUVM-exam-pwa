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
  const Mat = function (o) {
    const m = Object.assign({ color: new Color((o && o.color) || '#ffffff') }, o || {});
    m.clone = () => Mat(Object.assign({}, m, { color: new Color(m.color && m.color.c) }));
    return m;
  };
  const T = {
    Group, Mesh, InstancedMesh, Object3D, Vector3, Color, CanvasTexture, DataTexture, Shape,
    SphereGeometry: Geo('Sphere'), BoxGeometry: Geo('Box'), CylinderGeometry: Geo('Cylinder'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), PlaneGeometry: Geo('Plane'),
    CircleGeometry: Geo('Circle'), ShapeGeometry: Geo('Shape'), OctahedronGeometry: Geo('Octahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };

  let canvasArcCalls = 0;
  let fullCanvas = true;
  const document = {
    createElement: () => ({
      style: {}, children: [], appendChild() {},
      getContext: () => fullCanvas ? {
        fillRect() {}, strokeRect() {}, fillText() {},
        beginPath() {},
        arc() { canvasArcCalls++; },
        ellipse() {},
        fill() {},
        stroke() {}
      } : { fillRect() {} }
    }),
    head: { appendChild() {} }, body: { appendChild() {} }
  };

  const win = { document, addEventListener() {}, removeEventListener() {}, requestAnimationFrame: () => 1, cancelAnimationFrame() {} };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {} });

  const pet3dSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-3d.js'), 'utf8');
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(pet3dSrc, ctx);

  // Verify zero CapsuleGeometry introduced in ashClassic block
  const ashBlockStart = pet3dSrc.indexOf('if (pr.ashClassic)');
  const ashBlockEnd = pet3dSrc.indexOf('if (pr.curly)', ashBlockStart);
  assert(ashBlockStart > 0 && ashBlockEnd > ashBlockStart, 'ashClassic block must exist before pr.curly');
  const ashBlock = pet3dSrc.slice(ashBlockStart, ashBlockEnd);
  assert(!ashBlock.includes('CapsuleGeometry'), 'ashClassic block must not use CapsuleGeometry');

  const C = win.PetCore;
  win.Pet3D._setThree(T);
  const I = win.Pet3D._i();
  const now = Date.now();

  // 1. Verify PARAMS.ash and ensure other breeds are untouched
  const pr = win.Pet3D.PARAMS.ash;
  assert(pr && pr.sp === 'cat' && pr.ashClassic === true && pr.stripes === false, 'ash must enable ashClassic and disable generic stripes');
  assert.strictEqual(pr.col, '#c8ccd2');
  assert.strictEqual(pr.col3, '#1e2128');
  assert(!pr.eyeCol, 'ash must not have green eyeCol ring');
  assert(!pet3dSrc.includes('chestBib') && !pet3dSrc.includes('bellyFluff'), 'ash must not have floating chestBib/bellyFluff clouds');
  assert(!win.Pet3D.PARAMS.bsh.ashClassic, 'bsh must not have ashClassic');
  assert(!win.Pet3D.PARAMS.tabby.ashClassic, 'tabby must not have ashClassic');
  assert(!win.Pet3D.PARAMS.ragdoll.ashClassic, 'ragdoll must not have ashClassic');

  // 2. Adopt & build American Shorthair with full canvas mock
  const st = C.newState();
  st.owner = { name: 'T', level: 5, friendCode: 'T1', look: C.defaultLook('f') };
  st.coins = 1000;
  const ad = C.adopt(st, 'ash', '美短', 120, now);
  assert(ad.ok, 'Adopt ash must succeed');

  const g = I.buildPet(ad.pet, 1);
  const U = g.userData;

  // Concentric bullseye rings on BOTH flanks (3 Torus rings + 1 Sphere core per side = 8 items)
  assert(Array.isArray(U.ashBullseyeRings) && U.ashBullseyeRings.length === 8, `Expected 8 bullseye parts (2 sides x 4), got ${U.ashBullseyeRings && U.ashBullseyeRings.length}`);
  [-1, 1].forEach((sd) => {
    const sideItems = U.ashBullseyeRings.filter((m) => m.userData && m.userData.ashSide === sd);
    assert.strictEqual(sideItems.length, 4, `Side ${sd} must have 3 concentric rings + 1 center core`);
    const toruses = sideItems.filter((m) => m.geometry && m.geometry.type === 'Torus');
    const cores = sideItems.filter((m) => m.userData && m.userData.ashCore === true);
    assert.strictEqual(toruses.length, 3, `Side ${sd} must have 3 concentric Torus rings`);
    assert.strictEqual(cores.length, 1, `Side ${sd} must have 1 center bullseye core`);
    // Radii must strictly decrease (outer -> mid -> inner)
    const r0 = toruses[0].geometry.args[0];
    const r1 = toruses[1].geometry.args[0];
    const r2 = toruses[2].geometry.args[0];
    assert(r0 > r1 && r1 > r2, `Concentric ring radii must strictly decrease: ${r0}, ${r1}, ${r2}`);
  });

  // Procedural CanvasTexture was painted with concentric arcs
  assert(canvasArcCalls >= 10, `Expected procedural coat texture to draw concentric arcs, got ${canvasArcCalls}`);

  // Rich 100/100 detail count (rings, spine, shoulders, chest, face, ears, legs, tail)
  assert(Array.isArray(U.ashDetails) && U.ashDetails.length >= 60, `Expected >= 60 ash detail elements, got ${U.ashDetails && U.ashDetails.length}`);

  // 3. Headless minimal canvas fallback must still build cleanly
  fullCanvas = false;
  const gFallback = I.buildPet(ad.pet, 1);
  assert(gFallback.userData.ashBullseyeRings.length === 8, 'Headless fallback must still build all 8 bullseye parts');
  fullCanvas = true;

  // 4. Verify compatibility with outfits (static & dynamic)
  ['chucky', 'dino', 'sushiChef', 'galaxyCloak'].forEach((ck) => {
    if (C.ITEMS && C.ITEMS[ck]) {
      assert(C.buyItem(st, ad.pet.id, ck).ok, `ash should buy ${ck}`);
      assert(C.wear(st, ad.pet.id, ck).ok, `ash should wear ${ck}`);
      const og = I.buildPet(ad.pet, 1);
      assert.strictEqual(og.userData.outfitTag, ck);
      assert.strictEqual(og.userData.ashBullseyeRings.length, 8);
    }
  });

  console.log('PASS: American Shorthair (ash) 100/100 Silver Classic Tabby concentric bullseye model & outfits tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-ash-classic-tabby.cjs', e);
  process.exit(1);
});
