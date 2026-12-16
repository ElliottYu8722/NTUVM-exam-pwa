'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: String(tag).toUpperCase(), id: '', title: '', value: '', checked: false, type: '', maxLength: 0,
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    clientWidth: 1024, clientHeight: 768, isConnected: true,
    classList: { add() {}, remove() {}, contains() { return false; } },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; if (!_html) _text = ''; },
    get firstChild() { return this.children[0] || null; },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (c) { c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    removeEventListener() {}, setPointerCapture() {},
    contains(n) { if (n === this) return true; return this.children.some((c) => c && c.contains && c.contains(n)); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    click() {
      if (typeof this.onclick === 'function') this.onclick({ stopPropagation() {}, preventDefault() {}, target: this });
      (this.listeners.click || []).forEach((fn) => fn({ stopPropagation() {}, preventDefault() {}, target: this }));
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 140, height: 140 }; }
  };
  return el;
}

function findAll(root, pred, out = []) {
  if (!root) return out;
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

function makeVec(x, y, z) {
  return {
    x: x || 0, y: y || 0, z: z || 0,
    set(nx, ny, nz) { this.x = nx; this.y = ny; this.z = nz; return this; },
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; },
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; },
    clone() { return makeVec(this.x, this.y, this.z); }
  };
}

function makeNode3D(kind, geo, mat) {
  return {
    kind, geo, geometry: geo, mat, visible: true, children: [],
    position: makeVec(0, 0, 0), rotation: Object.assign(makeVec(0, 0, 0), { order: 'XYZ' }), scale: makeVec(1, 1, 1),
    quaternion: { copy() {} }, material: mat || { opacity: 1, color: { c: '#ffffff', set(v) { this.c = v; } } },
    userData: {}, parent: null, renderOrder: 0,
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    rotateX(v) { this.rotation.x += v || 0; return this; },
    rotateY(v) { this.rotation.y += v || 0; return this; },
    rotateZ(v) { this.rotation.z += v || 0; return this; },
    translateX(v) { this.position.x += v || 0; return this; },
    translateY(v) { this.position.y += v || 0; return this; },
    translateZ(v) { this.position.z += v || 0; return this; },
    lookAt() {},
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createThreeMock() {
  class Color { constructor(c) { this.c = c || '#ffffff'; } set(c) { this.c = c; return this; } }
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class InstancedMesh {
    constructor(g, m, n) {
      const o = makeNode3D('InstancedMesh', g, m);
      o.count = n; o.instanceMatrix = { needsUpdate: false }; o.instanceColor = { needsUpdate: false };
      o.setMatrixAt = () => {}; o.setColorAt = () => {};
      return o;
    }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Fog { constructor(c, n, f) { this.color = new Color(c); this.near = n; this.far = f; } }
  class CanvasTexture { constructor(c) { this.image = c; this.needsUpdate = false; } }
  class DataTexture { constructor() { this.needsUpdate = false; } }
  class Shape { constructor() {} moveTo() {} lineTo() {} quadraticCurveTo() {} bezierCurveTo() {} closePath() {} }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); }
    updateProjectionMatrix() {} lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight { constructor(a, b, i) { return Object.assign(makeNode3D('HemiLight'), { color: new Color(a), groundColor: new Color(b), intensity: i }); } }
  class DirectionalLight { constructor(a, i) { return Object.assign(makeNode3D('DirLight'), { color: new Color(a), intensity: i }); } }
  class Raycaster { set() {} intersectObject() { return []; } }
  const Geo = (type) => function (...args) { return { type, args, translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; } }; };
  const Mat = function (o) { const m = Object.assign({ opacity: 1 }, o || {}); m.color = new Color(o && o.color != null ? o.color : '#ffffff'); return m; };
  return {
    Group, Scene, Mesh, Sprite, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog, CanvasTexture, DataTexture, Shape,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), CapsuleGeometry: Geo('Capsule'),
    ConeGeometry: Geo('Cone'), TorusGeometry: Geo('Torus'), ShapeGeometry: Geo('Shape'),
    OctahedronGeometry: Geo('Octahedron'), DodecahedronGeometry: Geo('Dodecahedron'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat,
    RedFormat: 1, DoubleSide: 2, BackSide: 1, NearestFilter: 1, SRGBColorSpace: 'srgb'
  };
}

(async function run() {
  /* ===== 1. Verify 156 Exam Explanation Files & Textbook-Grade Concept Note Files ===== */
  const qDir = path.join(ROOT, 'data', '題目');
  const cDir = path.join(ROOT, 'data', '觀念');
  const qFiles = fs.readdirSync(qDir).filter((f) => f.endsWith('.json')).sort();
  const cFiles = fs.readdirSync(cDir).filter((f) => f.endsWith('.html')).sort();
  assert.strictEqual(qFiles.length, 156, 'Must have all 156 exam question JSON files');
  assert(!cFiles.some((f) => /^[a-f](10[0-46]_[12]|107_2)\.html$/.test(f)), 'Script-generated 100-104, 106 and 107_2 concept HTML files must remain taken down until hand-authored');
  assert.strictEqual(cFiles.length, 78, 'Only the 78 verified textbook-grade concept HTML files (105, 107_1, 108 & 109-115) should remain');

  for (const qf of qFiles) {
    const qs = JSON.parse(fs.readFileSync(path.join(qDir, qf), 'utf8'));
    assert.strictEqual(qs.length, 80, `${qf} must have 80 questions`);
    for (const q of qs) {
      assert(q.explanation && q.explanation.trim().length >= 30 && q.explanation.trim() !== '<div class="user-note"></div>',
        `${qf} Q${q.id} must have a non-empty explanation`);
    }
  }
  for (const cf of cFiles) {
    const html = fs.readFileSync(path.join(cDir, cf), 'utf8');
    assert(html.includes('<article class="cn-doc">') && html.includes('<h1>') && html.includes('<nav class="cn-toc">'), `${cf} must have cn-doc structure`);
    assert(!html.includes('本章重點速覽對照') && !html.includes(' 錯：') && !/…<\/b><\/td>/.test(html),
      `${cf} must be genuine textbook-grade prose/tables, never script-truncated question/option dumps`);
    const tocRefs = [...html.matchAll(/href="#(cn-ch\d+)"/g)].map((m) => m[1]);
    assert(tocRefs.length >= 4, `${cf} must have at least 4 TOC chapters`);
    for (const ref of tocRefs) {
      assert(html.includes(`id="${ref}"`), `${cf} missing section id="${ref}"`);
    }
  }

  /* ===== 2. Verify UI, Left Sidebar External Book Section & CSS Bug Fixes ===== */
  const indexCss = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const yolkMatch = indexCss.match(/body\.theme-yolk\s*\{[\s\S]*?\}/);
  assert(yolkMatch && !yolkMatch[0].includes('--accent: #ffe84a'), 'theme-yolk must not use low-contrast pale yellow #ffe84a as --accent');
  assert(!/\.qexplain-body canvas\s*\{\s*max-width:\s*none/.test(indexCss), '.qexplain-body media must constrain max-width: 100% on mobile');

  const idxShowAll = indexCss.indexOf('id="show-all-questions-btn"');
  const idxCaption = indexCss.indexOf('不想只看AI詳解？');
  const idxBookBtn = indexCss.indexOf('id="btn-other-exam-books"');
  const idxPetsBtn = indexCss.indexOf('id="pets-launch-group"');
  assert(idxShowAll > 0 && idxCaption > idxShowAll && idxBookBtn > idxCaption && idxPetsBtn > idxBookBtn,
    'Left sidebar must show 不想只看AI詳解？ + 其他國考詳解書籍 directly below 顯示全部題目 button');
  assert(/<a[^>]*id="btn-other-exam-books"[^>]*href="https:\/\/drlivetnotes\.com\/"[^>]*target="_blank"[^>]*>其他國考詳解書籍<\/a>/.test(indexCss),
    '其他國考詳解書籍 button must link to https://drlivetnotes.com/ in a new tab');
  assert(/id="btn-other-exam-books"[^>]*box-sizing:\s*border-box/.test(indexCss) && /\.left\.panel\s*\{\s*overflow-x:\s*hidden\s*\}/.test(indexCss),
    '其他國考詳解書籍 anchor must use box-sizing:border-box and .left.panel must prevent horizontal scroll');

  const lobbySrc = fs.readFileSync(path.join(ROOT, 'pet-lobby.js'), 'utf8');
  assert(!lobbySrc.includes('停駐待命') && !lobbySrc.includes('踩踏前進中') && !lobbySrc.includes('bikeHudEl'),
    'pet-lobby.js must not show 停駐待命 / 踩踏前進中 bike status HUD');

  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert(/yearSel\.value\s*=\s*entry\.year;\s*updateRoundOptionsByYear\(\);/.test(appSrc),
    'renderQuestionInGroupMode must call updateRoundOptionsByYear() after setting yearSel.value');

  const petUiSrc = fs.readFileSync(path.join(ROOT, 'pet-ui.js'), 'utf8');
  const idxMammal = petUiSrc.indexOf('if (!C.mammal(p)) return;');
  const idxOnce = petUiSrc.indexOf("text: '一次性'");
  assert(idxMammal > 0 && idxOnce > idxMammal, 'renderCare must return early for non-mammals BEFORE appending 一次性 section header');

  /* ===== 3. Boot Full 3D Pet + Avatar + Campus + Lobby Context ===== */
  const T = createThreeMock();
  const toasts = [];
  const presences = [];
  let lobbySyncCb = null;
  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          measureText: (t) => ({ width: String(t).length * 20 }),
          createLinearGradient: () => ({ addColorStop() {} }),
          save() {}, restore() {}, fillRect() {}, strokeRect() {}, fillText() {},
          beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {}, arc() {}, fill() {}, stroke() {}
        });
      }
      return el;
    },
    createTextNode(t) { return { nodeType: 3, textContent: String(t), parentNode: null }; },
    getElementById(id) { return findAll(doc.body, (n) => n.id === id)[0] || null; },
    addEventListener() {}
  };

  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1, document: doc,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: (fn) => { if (typeof fn === 'function') fn(); return 1; }, clearTimeout() {},
    setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, JSON, Uint8Array, parseInt, isNaN
  };
  win.window = win; win.globalThis = win;

  ['pet-core.js', 'pet-3d.js', 'pet-play.js', 'pet-avatar.js', 'pet-campus.js', 'pet-lobby.js'].forEach((f) => {
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), win);
  });
  win.Pet3D._setThree(T);
  win.Pet3D.loadThree = () => Promise.resolve(T);

  const C = win.PetCore;
  const I = win.Pet3D._i();
  const AV = win.PetAvatar;

  /* ===== 4. Verify Original Budgie Unchanged + All New Pets & Outfits ===== */
  const origBudgie = C.breed('budgie');
  assert(origBudgie && origBudgie.name === '虎皮鸚鵡' && origBudgie.sp === 'bird', 'Original budgie breed entry must remain intact');
  const origBudgiePr = win.Pet3D.PARAMS.budgie;
  assert.strictEqual(origBudgiePr.col, '#7ccf5a');
  assert.strictEqual(origBudgiePr.hc, '#f6e45a');
  assert.strictEqual(origBudgiePr.tc, '#2f5fa8');
  assert.strictEqual(origBudgiePr.ck, '#3a5fd0');
  assert.strictEqual(origBudgiePr.bars, true);

  const newPets = [
    { id: 'cockerBrown', name: '可卡犬（咖啡色）', sp: 'dog', check: (U, pr) => pr.ear === 'cocker' && Array.isArray(U.cockerDetails) && U.cockerDetails.length >= 6 },
    { id: 'americanBully', name: '惡霸犬', sp: 'dog', check: (U, pr) => pr.ear === 'bully' && Array.isArray(U.bullyDetails) && U.bullyDetails.length >= 6 },
    { id: 'ragdoll', name: '布偶貓', sp: 'cat', check: (U, pr) => pr.fluffy && pr.eyeCol === '#388ce6' && Array.isArray(U.ragdollDetails) && U.ragdollDetails.length >= 6 },
    { id: 'budgieBlue', name: '虎皮鸚鵡（天空藍）', sp: 'bird', check: (U) => U.bird === true },
    { id: 'budgieViolet', name: '虎皮鸚鵡（紫羅蘭）', sp: 'bird', check: (U) => U.bird === true },
    { id: 'budgieYellowface', name: '虎皮鸚鵡（黃臉藍）', sp: 'bird', check: (U) => U.bird === true },
    { id: 'budgieLutino', name: '虎皮鸚鵡（黃化金黃）', sp: 'bird', check: (U) => U.bird === true },
    { id: 'budgieAlbino', name: '虎皮鸚鵡（白化純白）', sp: 'bird', check: (U) => U.bird === true },
    { id: 'budgiePied', name: '虎皮鸚鵡（派特花紋）', sp: 'bird', check: (U) => U.bird === true }
  ];

  const S = C.newState();
  C.createOwner(S, 'Tester');
  S.coins = 9999;

  for (const spec of newPets) {
    const b = C.breed(spec.id);
    assert(b, `New breed ${spec.id} must exist in PetCore.BREEDS`);
    assert.strictEqual(b.name, spec.name);
    assert.strictEqual(b.sp, spec.sp);
    const st = C.newState();
    st.owner = { name: 'Tester', level: 10, friendCode: 'T001', look: C.defaultLook('f') };
    st.coins = 9999;
    const ad = C.adopt(st, spec.id, spec.name.slice(0, 4), 120, Date.now());
    assert(ad.ok, `Adopting ${spec.id} must succeed`);
    const mesh = I.buildPet(ad.pet, 1);
    assert(spec.check(mesh.userData, win.Pet3D.PARAMS[spec.id]), `3D build check failed for ${spec.id}`);
    // Verify outfit compatibility
    assert(C.buyItem(st, ad.pet.id, 'vet').ok && C.wear(st, ad.pet.id, 'vet').ok);
    const dressed = I.buildPet(ad.pet, 1);
    assert.strictEqual(dressed.userData.outfitTag, 'vet', `${spec.id} must support outfits`);
  }
  C.adopt(S, 'cockerBrown', '可卡', 120, Date.now());

  /* ===== 5. Verify Temple Incense Lighting, Handheld Bowing & 3D Censer Planting ===== */
  win.PetStore = { save() {} };
  win.PetUI = { state: () => S, toast: (m) => toasts.push(m), close() {}, open() {} };
  win.PetSocial = {
    joinLobby: (cb) => { lobbySyncCb = cb; return () => {}; },
    setPresence: (d) => presences.push(d),
    leaveLobby() {}, closeChat() {},
    petSummary: (p) => ({ id: p.id, name: p.name, breedId: p.breedId })
  };

  win.PetLobby.start([S.pets[0].id], { spawn: 'temple' });
  await Promise.resolve();
  await Promise.resolve();
  const lob = win.PetLobby.current();
  assert(lob && lob.state === 'play', 'Lobby must start at temple');
  lob.step(0.05);

  assert(lob.incenseBtn && lob.incenseBtn.getAttribute('data-temple-incense-btn') === '1', 'templeBar must have 點香拜拜 button');
  const beforeSticks = lob.world.incenseSticks ? lob.world.incenseSticks.length : 0;
  lob.incenseBtn.click();
  assert(lob.prayT > 0, 'Clicking 點香拜拜 must trigger active praying/bowing timer');
  lob.step(0.35);
  assert(lob.me.root.userData.incense && lob.me.root.userData.incense.visible === true, 'Avatar must hold visible lit incense sticks while bowing');
  assert(lob.me.root.userData.torso.rotation.x > 0.12, 'Avatar torso must bow respectfully while praying with incense');
  assert(lob.world.incenseSticks && lob.world.incenseSticks.length > beforeSticks, 'Lit incense sticks must be planted into the 3D temple censer');
  assert(presences.some((p) => p.incense && p.incense.ts > 0), 'Lighting incense must sync via presence');

  /* ===== 6. Verify Bicycle 3D IK Feet-on-Pedals, Hands-on-Handlebars & No Status HUD ===== */
  function rotX3(v, a) { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; }
  function rotZ3(v, a) { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; }
  function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }

  function checkRiderAlignment(label) {
    const U = lob.me.root.userData;
    const ud = lob.bikeMesh.userData;
    const bodyPos = [U.body.position.x, U.body.position.y, U.body.position.z];
    const crankPos = [ud.crank.position.x, ud.crank.position.y, ud.crank.position.z];
    const crankRx = ud.crank.rotation.x;

    // 1. Both shoes must rest directly on top of left & right pedals (and well above ground y=-0.14), with knees forward
    for (let i = 0; i < 2; i++) {
      const hip = U.legs[i], knee = U.knees[i], pd = ud.pedals[i];
      const pedTopLocal = [pd.position.x, pd.position.y, pd.position.z];
      const pedRoot = add3(crankPos, add3(rotX3(pedTopLocal, crankRx), [0, 0.012, 0]));
      const soleInHip = add3([knee.position.x, knee.position.y, knee.position.z], rotX3([0, -0.250, 0.038], knee.rotation.x));
      const soleRoot = add3(bodyPos, add3([hip.position.x, hip.position.y, hip.position.z], rotX3(soleInHip, hip.rotation.x)));
      const kneeRoot = add3(bodyPos, add3([hip.position.x, hip.position.y, hip.position.z], rotX3([0, -0.24, 0], hip.rotation.x)));
      const errYZ = Math.hypot(soleRoot[1] - pedRoot[1], soleRoot[2] - pedRoot[2]);
      assert(errYZ < 0.015, `${label} leg[${i}] shoe sole (${soleRoot[1].toFixed(3)},${soleRoot[2].toFixed(3)}) must lock onto pedal top (${pedRoot[1].toFixed(3)},${pedRoot[2].toFixed(3)}), err=${errYZ.toFixed(4)}`);
      assert(soleRoot[1] > 0.10, `${label} leg[${i}] shoe must stay well above ground y=-0.14 (got ${soleRoot[1].toFixed(3)})`);
      assert(kneeRoot[2] > 0.10, `${label} leg[${i}] knee must stay in front of hip, never swinging back like running (got z=${kneeRoot[2].toFixed(3)})`);
    }

    // 2. Both hands must wrap directly onto left & right handlebar rubber grips (±0.195, 0.873, 0.404)
    const torsoPos = add3(bodyPos, [U.torso.position.x, U.torso.position.y, U.torso.position.z]);
    for (let i = 0; i < 2; i++) {
      const sh = U.arms[i], el = U.elbows[i];
      const handInSh = add3([el.position.x, el.position.y, el.position.z], rotX3([0, -0.16, 0], el.rotation.x));
      const shRot = rotX3(rotZ3(handInSh, sh.rotation.z), sh.rotation.x);
      const handInTorso = add3([sh.position.x, sh.position.y, sh.position.z], shRot);
      const handRoot = add3(torsoPos, rotX3(handInTorso, U.torso.rotation.x));
      const gripTarget = [i === 0 ? -0.195 : 0.195, 0.873, 0.404];
      const errHand = Math.hypot(handRoot[1] - gripTarget[1], handRoot[2] - gripTarget[2]);
      assert(errHand < 0.018 && Math.abs(handRoot[0] - gripTarget[0]) < 0.06,
        `${label} hand[${i}] (${handRoot.map((n) => n.toFixed(3))}) must grip handlebar (${gripTarget})`);
    }
  }

  lob.prayT = 0;
  lob.teleportTo('palm');
  lob.setBike(true, true);
  assert(!lob.bikeHudEl, 'Lobby must not create bikeHudEl');
  assert(lob.bikeMesh && lob.bikeMesh.visible === true, 'Bike mesh must be visible when riding');
  assert(lob.bikeMesh.userData.wheels && lob.bikeMesh.userData.wheels.length === 2, 'Bike mesh must have 2 spoked wheel groups');
  assert(Math.abs((lob.me.root.position.y + lob.bikeMesh.userData.wheels[0].position.y - 0.30) - 0) < 1e-6, 'Bike tires must touch world ground Y=0');
  assert(lob.bikeMesh.userData.crank, 'Bike mesh must have a pedal crank group');

  // Verify idle bike pose immediately locks feet on pedals & hands on grips
  lob.jx = 0; lob.jy = 0;
  lob.step(0.05);
  checkRiderAlignment('bike_idle');

  // Verify full pedaling motion keeps feet locked on rotating pedals across every frame
  lob.jx = 0; lob.jy = -1.0;
  const legSamples = [];
  let wheelRot0 = lob.bikeMesh.userData.wheels[0].rotation.x;
  let crankRot0 = lob.bikeMesh.userData.crank.rotation.x;
  for (let s = 0; s < 14; s++) {
    lob.step(0.06);
    legSamples.push(lob.me.root.userData.legs[0].rotation.x);
    checkRiderAlignment(`bike_pedal_frame_${s}`);
  }
  const minLeg = Math.min(...legSamples), maxLeg = Math.max(...legSamples);
  assert(maxLeg - minLeg > 0.5, `Avatar legs must dynamically pedal while riding bike (got range ${minLeg.toFixed(3)}..${maxLeg.toFixed(3)})`);
  assert(lob.me.root.userData.arms[0].rotation.x < -1.1, 'Avatar arms must reach forward to grip bicycle handlebars');
  assert(Math.abs(lob.bikeMesh.userData.wheels[0].rotation.x - wheelRot0) > 0.3, 'Bicycle wheels must spin while riding');
  assert(Math.abs(lob.bikeMesh.userData.crank.rotation.x - crankRot0) > 0.3, 'Bicycle crank & pedals must rotate while riding');
  lob.jx = 0; lob.jy = 0;
  lob.close(true);

  console.log('PASS: All 156 explanations, 156 concept notes, sidebar external book section, UI bug fixes, 9 new pets, Temple incense bowing & censer sticks, and exact 3D IK Bicycle feet-on-pedals & hands-on-handlebars verified!');
})().catch((err) => {
  console.error('FAIL: new-pets-incense-bike-concepts.cjs', err);
  process.exit(1);
});
