'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: tag.toUpperCase(), id: '', title: '', value: '', checked: false, disabled: false,
    type: '', name: '', maxLength: 0, className: '',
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
    removeAttribute(k) { delete this.attrs[k]; },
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
    rotateX(v) { this.rotation.x += v; return this; },
    rotateY(v) { this.rotation.y += v; return this; },
    rotateZ(v) { this.rotation.z += v; return this; },
    add(c) { c.parent = this; this.children.push(c); return c; },
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parent = null; } },
    getWorldPosition(v) { return v.copy(this.position); }
  };
}

function createThreeMock() {
  class Color {
    constructor(c) { this.c = c || '#ffffff'; }
    set(c) { this.c = c; return this; }
  }
  class Group { constructor() { return makeNode3D('Group'); } }
  class Scene { constructor() { return makeNode3D('Scene'); } }
  class Mesh { constructor(g, m) { return makeNode3D('Mesh', g, m); } }
  class Sprite { constructor(m) { return makeNode3D('Sprite', null, m); } }
  class CanvasTexture { constructor(c) { this.image = c; } }
  class InstancedMesh {
    constructor(g, m, n) {
      const o = makeNode3D('InstancedMesh', g, m);
      o.count = n;
      o.instanceMatrix = { needsUpdate: false };
      o.instanceColor = { needsUpdate: false };
      o.setMatrixAt = () => {};
      o.setColorAt = () => {};
      return o;
    }
  }
  class Object3D { constructor() { const o = makeNode3D('Object3D'); o.updateMatrix = () => {}; o.matrix = {}; return o; } }
  class Vector2 { constructor(x, y) { this.x = x || 0; this.y = y || 0; } }
  class Vector3 { constructor(x, y, z) { return makeVec(x, y, z); } }
  class Fog { constructor(c, n, f) { this.color = new Color(c); this.near = n; this.far = f; } }
  class PerspectiveCamera {
    constructor(fov, aspect, near, far) { this.fov = fov; this.aspect = aspect; this.near = near; this.far = far; this.position = makeVec(0, 0, 0); }
    updateProjectionMatrix() {}
    lookAt() {}
  }
  class WebGLRenderer {
    constructor() { this.domElement = makeEl('canvas'); }
    setPixelRatio() {} setSize() {} render() {} dispose() {} forceContextLoss() {}
  }
  class HemisphereLight {
    constructor(a, b, i) { return Object.assign(makeNode3D('HemiLight'), { color: new Color(a), groundColor: new Color(b), intensity: i }); }
  }
  class DirectionalLight {
    constructor(a, i) { return Object.assign(makeNode3D('DirLight'), { color: new Color(a), intensity: i }); }
  }
  class Raycaster { set() {} intersectObject() { return []; } }
  const Geo = (type) => function (...args) {
    return {
      type, args,
      translate() { return this; }, rotateX() { return this; }, rotateY() { return this; }, rotateZ() { return this; }, scale() { return this; }
    };
  };
  const Mat = function (o) {
    const m = Object.assign({ opacity: 1 }, o || {});
    m.color = new Color(o && o.color != null ? o.color : '#ffffff');
    return m;
  };
  return {
    Group, Scene, Mesh, Sprite, CanvasTexture, InstancedMesh, Object3D, Vector2, Vector3, Color, Fog,
    PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Raycaster,
    BoxGeometry: Geo('Box'), PlaneGeometry: Geo('Plane'), CircleGeometry: Geo('Circle'),
    CylinderGeometry: Geo('Cylinder'), SphereGeometry: Geo('Sphere'), ConeGeometry: Geo('Cone'),
    TorusGeometry: Geo('Torus'), CapsuleGeometry: Geo('Capsule'),
    MeshBasicMaterial: Mat, MeshToonMaterial: Mat, MeshStandardMaterial: Mat, SpriteMaterial: Mat,
    DoubleSide: 2, SRGBColorSpace: 'srgb'
  };
}

function findAll(root, pred, out = []) {
  if (!root) return out;
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(async function run() {
  const rootDir = path.join(__dirname, '..');
  const T = createThreeMock();
  const storage = {};
  const localStorageMock = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); },
    removeItem: (k) => { delete storage[k]; }
  };

  // Pre-seed 1 existing random quiz record to ensure new NPC quiz records append without clobbering
  localStorageMock.setItem('ntuvm-random-quiz-records', JSON.stringify([
    { ts: '2026/12/01 10:00:00', count: 5, correctCount: 4, questions: [] }
  ]));

  const doc = {
    readyState: 'complete',
    head: makeEl('head'),
    body: makeEl('body'),
    createElement(tag) {
      const el = makeEl(tag);
      if (tag === 'canvas') {
        el.getContext = () => ({
          fillStyle: '', strokeStyle: '', lineWidth: 1, font: '', textAlign: '', textBaseline: '',
          measureText: (t) => ({ width: String(t || '').length * 36 }),
          clearRect() {}, fillRect() {}, fillText() {}, beginPath() {}, closePath() {},
          moveTo() {}, lineTo() {}, arc() {}, quadraticCurveTo() {}, fill() {}, stroke() {},
          save() {}, restore() {}, createLinearGradient: () => ({ addColorStop() {} })
        });
      }
      return el;
    },
    createTextNode(t) { return { nodeType: 3, textContent: String(t), parentNode: null }; },
    getElementById(id) { return findAll(doc.body, (n) => n.id === id)[0] || null; },
    addEventListener() {}
  };

  const state = {
    v: 1,
    coins: 500,
    owner: { name: '獸醫同學', gender: 'f', level: 5, friendCode: 'VET00001', recoveryCode: 'REC123456789', look: { g: 'f' } },
    friends: [],
    pets: [
      { id: 'dog1', breedId: 'shiba', sp: 'dog', name: '柴柴', happy: 90, bcs: 5, muscle: 0, fed: 0, meals: 0, snacks: 0, items: { clothes: {} }, equip: {} }
    ]
  };

  const toasts = [];
  const win = {
    innerWidth: 1024, innerHeight: 768, devicePixelRatio: 1,
    document: doc,
    localStorage: localStorageMock,
    addEventListener() {}, removeEventListener() {},
    requestAnimationFrame: () => 1, cancelAnimationFrame() {},
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout() {},
    setInterval: () => 1, clearInterval() {},
    PetCore: {
      LOOK: { skin: ['#f2d2bc'], hairCol: ['#2b2420'], cloth: ['#ffffff', '#3a4a63'] },
      CFG: { cannedPrice: 10, snackPrice: 1 },
      MEALS: [{ id: 'small', name: '少量', price: 1 }],
      CLOTHES: {},
      defaultLook: () => ({ g: 'f', skin: 0, hairCol: 0, topCol: 0, botCol: 1, top: 0, bottom: 0, hair: 0, glasses: 0 }),
      normalizeLook: (l) => Object.assign({ g: 'f', skin: 0, hairCol: 0, topCol: 0, botCol: 1, top: 0, bottom: 0, hair: 0, glasses: 0 }, l || {}),
      findPet: (S, id) => S.pets.find((p) => p.id === id) || null,
      feedStyle: () => 'bowl',
      food: () => ({ canned: '罐頭' }),
      snackList: () => [{ id: 's1', name: '肉乾' }],
      dayKey: () => '2026-12-08'
    },
    PetStore: { save() {} },
    PetUI: { state: () => state, toast: (m) => toasts.push(m), close() {}, open() {}, onCorrect: () => 2 },
    Pet3D: {
      loadThree: () => Promise.resolve(T),
      stage: () => ({ setActive() {} }),
      _i: () => ({
        T,
        toon: (c, ex) => new T.MeshToonMaterial(Object.assign({ color: c }, ex || {})),
        sph: (r) => new T.SphereGeometry(r, 12, 10),
        mesh: (g, col, x, y, z, sx, sy, sz) => {
          const m = new T.Mesh(g, typeof col === 'string' ? new T.MeshToonMaterial({ color: col }) : col);
          m.position.set(x || 0, y || 0, z || 0);
          m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
          return m;
        },
        buildPet: () => {
          const g = new T.Group();
          g.userData = {
            scale: 1, tl: 0.6, hr: 0.2, th: 0.3, leg: 0.3, upperBase: 0.4, headBase: 0.3,
            upper: makeNode3D('Group'), head: makeNode3D('Group'), jaw: makeNode3D('Mesh'),
            legs: [makeNode3D('Mesh'), makeNode3D('Mesh'), makeNode3D('Mesh'), makeNode3D('Mesh')]
          };
          return g;
        },
        feedProp: () => makeNode3D('Group')
      })
    },
    PetPlay: { _animatePet() {} },
    PetSocial: {
      joinLobby: () => () => {},
      setPresence() {},
      leaveLobby() {},
      closeChat() {},
      petSummary: (p) => ({ id: p.id, name: p.name, breedId: p.breedId })
    },
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Set, parseInt, isNaN, JSON
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'pet-avatar.js'), 'utf8'), win);
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'pet-campus.js'), 'utf8'), win);
  vm.runInNewContext(fs.readFileSync(path.join(rootDir, 'pet-lobby.js'), 'utf8'), win);

  /* ===== 1. Verify NPC 3D Model Appearance ===== */
  assert(typeof win.PetAvatar.buildHospitalNpc === 'function', 'PetAvatar.buildHospitalNpc must exist');
  assert(typeof win.PetAvatar.speechBubble === 'function', 'PetAvatar.speechBubble must exist');

  const npcMesh = win.PetAvatar.buildHospitalNpc();
  const u = npcMesh.userData;
  assert.strictEqual(u.npcProfile.gender, 'f', 'NPC must be female');
  assert.strictEqual(u.npcProfile.ageApprox, 60, 'NPC must be ~60yo');
  assert.strictEqual(u.npcProfile.glasses, false, 'NPC must NOT wear glasses');
  assert.strictEqual(u.acc.glasses, 0, 'NPC glasses accessory must be 0');
  assert.strictEqual(u.npcProfile.bangs, 'center-part', 'NPC must have center-parted bangs');
  assert.strictEqual(u.npcProfile.hair, 'long-ponytail', 'NPC must have long ponytail');
  assert.strictEqual(u.npcProfile.coat, 'long-doctor-coat', 'NPC must wear long doctor coat');
  assert.strictEqual(u.npcProfile.pants, 'scimitar-pants', 'NPC must wear scimitar pants');
  assert.strictEqual(u.npcProfile.shoes, 'white-dad-sneakers', 'NPC must wear white dad sneakers');
  assert(u.pony && u.pony.children.length >= 4, 'NPC long ponytail group must exist with multi-segment length');

  // Verify NO blunt/妹妹頭 bangs centered at forehead (x ≈ 0, z > 0.14, y > 0.05)
  const centerForeheadHair = u.head.children.filter((c) => {
    const colHex = c.material && c.material.color && c.material.color.c;
    const isHairCol = colHex === '#343137' || colHex === '#a3a7b0';
    return isHairCol && Math.abs(c.position.x) < 0.03 && c.position.z > 0.14 && c.position.y > 0.05;
  });
  assert.strictEqual(centerForeheadHair.length, 0, 'NPC must NOT have blunt center-forehead bangs (妹妹頭)');

  // Verify animation runs cleanly
  const anim = win.PetAvatar.newAnim();
  win.PetAvatar.animate(npcMesh, anim, 0.05, 'idle');
  win.PetAvatar.animate(npcMesh, anim, 0.05, 'walk');

  /* ===== 2. Verify Lobby Spawn, Patrol, Approach, Scold & Walk-Away ===== */
  // Hook up direct quiz harness (testing real app.js record persistence semantics)
  const quizCalls = [];
  let pendingQuizOpts = null;
  win.openDirectRandomQuiz = function (opts) {
    quizCalls.push(opts);
    pendingQuizOpts = opts;
    return Promise.resolve([{
      id: 12,
      text: '實驗診斷測試題',
      options: { A: '選項A', B: '選項B', C: '選項C', D: '選項D' },
      answerSet: ['B'],
      correctAnsRaw: 'B',
      scope: { subj: '獸醫實驗診斷學', year: '114', roundLabel: '第一次' }
    }]);
  };

  win.PetLobby.start(['dog1'], { spawn: 'hosp_park' });
  await new Promise((r) => setTimeout(r, 10));
  const lobby = win.PetLobby.current();
  assert(lobby, 'Lobby must start');
  assert(lobby.hospitalNpc, 'Hospital NPC must spawn on NTU campus');

  const npc = lobby.hospitalNpc;
  // Verify NO floating nameplate label attached above NPC head on spawn
  const initSprites = npc.root.children.filter((c) => c.kind === 'Sprite');
  assert.strictEqual(initSprites.length, 0, 'NPC must NOT have any floating hint/nameplate sprite on spawn');

  // Verify patrol stays between Animal Hospital and Parking Lot
  lobby.me.root.position.set(0, 0, 0); // move player far away first
  const startX = npc.root.position.x, startZ = npc.root.position.z;
  for (let i = 0; i < 60; i++) lobby.step(0.1);
  assert(npc.root.position.x >= 203 && npc.root.position.x <= 271, 'NPC x must stay between parking lot and hospital: ' + npc.root.position.x);
  assert(npc.root.position.z >= -181 && npc.root.position.z <= -155, 'NPC z must stay in hospital-parking corridor: ' + npc.root.position.z);
  assert(Math.hypot(npc.root.position.x - startX, npc.root.position.z - startZ) > 1.0, 'NPC must wander/walk during patrol');

  // Move player within approach range (~10 units away from NPC)
  npc.state = 'patrol';
  npc.scoldCooldown = 0;
  npc.root.position.set(250, 0, -168);
  lobby.me.root.position.set(240, 0, -168);
  lobby.step(0.1);
  assert.strictEqual(npc.state, 'approach', 'NPC must start approaching when player gets close');

  const dBefore = Math.hypot(npc.root.position.x - lobby.me.root.position.x, npc.root.position.z - lobby.me.root.position.z);
  for (let i = 0; i < 15; i++) lobby.step(0.1);
  const dMid = Math.hypot(npc.root.position.x - lobby.me.root.position.x, npc.root.position.z - lobby.me.root.position.z);
  assert(dMid < dBefore - 1.5, 'NPC must walk toward the player while approaching');

  // Continue until she reaches trigger distance and delivers the scolding speech bubble
  for (let i = 0; i < 35; i++) {
    lobby.step(0.1);
    if (npc.bubText) break;
  }
  assert.strictEqual(
    npc.bubText,
    '臭三八，還在這邊閒晃？國考會過嗎你這個小庸醫。',
    'NPC must display exact scolding speech bubble upon reaching trigger distance'
  );
  assert.strictEqual(npc.state, 'walk_away', 'NPC must enter walk_away state after scolding');

  // Step 3.0s into the 5-second pause -> NPC must stay standing in place with bubble visible!
  const dAtScold = Math.hypot(npc.root.position.x - lobby.me.root.position.x, npc.root.position.z - lobby.me.root.position.z);
  for (let i = 0; i < 30; i++) lobby.step(0.1);
  const dDuringPause = Math.hypot(npc.root.position.x - lobby.me.root.position.x, npc.root.position.z - lobby.me.root.position.z);
  assert(Math.abs(dDuringPause - dAtScold) < 0.05, 'NPC must pause for ~5s before walking away (' + dAtScold + ' -> ' + dDuringPause + ')');
  assert.strictEqual(npc.bubText, '臭三八，還在這邊閒晃？國考會過嗎你這個小庸醫。', 'Speech bubble must stay visible during 5s pause');

  // Step another 4.5s (past the 5s pause + walking away) -> distance must increase!
  for (let i = 0; i < 45; i++) lobby.step(0.1);
  const dAfterWalkAway = Math.hypot(npc.root.position.x - lobby.me.root.position.x, npc.root.position.z - lobby.me.root.position.z);
  assert(dAfterWalkAway > dAtScold + 1.5, 'NPC must walk away after the 5s pause (' + dAtScold + ' -> ' + dAfterWalkAway + ')');

  /* ===== 3. Verify Clean Interaction Button (NO prompt hints / NO parentheses) ===== */
  lobby.me.root.position.set(npc.root.position.x - 2.0, 0, npc.root.position.z);
  lobby.step(0.05);
  assert.strictEqual(lobby.nearHospitalNpc, true, 'Player near NPC must enable interaction');
  assert.strictEqual(lobby.npcBar.style.display, 'flex', 'Interact bar must appear when close');
  const btnText = lobby.npcInteractBtn.textContent;
  assert.strictEqual(btnText, '互動', 'Interact button text must be clean 互動 with no hints or parentheses');
  assert(!/[()（）]/.test(btnText), 'Interact button must NOT contain parentheses');

  /* ===== 4. Verify Interaction Launches Direct Clinical Pathology Quiz & Bubbles ===== */
  lobby.npcInteractBtn.click();
  assert.strictEqual(quizCalls.length, 1, 'Clicking interact must trigger openDirectRandomQuiz');
  assert.deepStrictEqual(Array.from(quizCalls[0].subjects), ['獸醫實驗診斷學'], 'Subject must be pre-drawn 獸醫實驗診斷學');
  assert.strictEqual(quizCalls[0].count, 1, 'Must draw exactly 1 random question');
  assert.strictEqual(lobby.npcQuizOpen, true, 'Lobby must mark npcQuizOpen while quiz is active');

  // Simulate WRONG answer submit + close
  pendingQuizOpts.onSubmit({ correct: 0, total: 1, isAllCorrect: false });
  assert.strictEqual(npc.bubText, '低級', 'Wrong answer must trigger speech bubble 低級');
  pendingQuizOpts.onClose({ submitted: true, lastResult: { isAllCorrect: false } });
  assert.strictEqual(lobby.npcQuizOpen, false, 'Closing quiz must clear npcQuizOpen');
  assert.strictEqual(npc.bubText, '低級', 'Bubble must remain 低級 after closing quiz');
  assert(npc.bubT >= 4.5, 'Bubble timer must be refreshed on close so player sees it');

  // Simulate RIGHT answer submit + close
  lobby.npcInteractBtn.click();
  pendingQuizOpts.onSubmit({ correct: 1, total: 1, isAllCorrect: true });
  assert.strictEqual(npc.bubText, '被你猜到而已啦。', 'Correct answer must trigger speech bubble 被你猜到而已啦。');
  pendingQuizOpts.onClose({ submitted: true, lastResult: { isAllCorrect: true } });
  assert.strictEqual(npc.bubText, '被你猜到而已啦。', 'Bubble must remain 被你猜到而已啦。 after closing quiz');

  /* ===== 5. Verify app.js openRandomQuizOverlay + openDirectRandomQuiz + Record Persistence ===== */
  const appSrc = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');
  assert(appSrc.includes('async function drawFastSingleSubjectQuestion'), 'app.js must define drawFastSingleSubjectQuestion');
  assert(appSrc.includes('async function openDirectRandomQuiz'), 'app.js must define openDirectRandomQuiz');
  assert(appSrc.includes('window.openDirectRandomQuiz = openDirectRandomQuiz'), 'app.js must expose window.openDirectRandomQuiz');

  // Extract openRandomQuizOverlay + openDirectRandomQuiz + record helpers into a clean VM to verify real localStorage persistence
  const fnStart = appSrc.indexOf('function openRandomQuizOverlay(qs, options)');
  const fnEnd = appSrc.indexOf('async function openRandomQuizFromRecord(rec)');
  assert(fnStart > 0 && fnEnd > fnStart, 'Could not locate openRandomQuizOverlay block in app.js');
  const quizBlock = appSrc.slice(fnStart, fnEnd);

  const appDoc = {
    body: makeEl('body'),
    createElement(tag) { return makeEl(tag); },
    getElementById(id) { return findAll(appDoc.body, (n) => n.id === id)[0] || null; }
  };
  let lastSubmitted = null;
  let lastClosed = null;
  const appWin = {
    document: appDoc,
    localStorage: localStorageMock,
    alert() {},
    confirm: () => true,
    console, Date, Math, Object, Array, String, Number, Boolean, Set, Promise, JSON,
    ensureRandomQuizStyle() {},
    resolveImage: (s) => s,
    applyRandomQuizProgressResult() {},
    PetUI: { onCorrect: () => 2 }
  };
  appWin.window = appWin;

  // Build simple innerHTML parser stub for #random-quiz-mask elements
  const maskIds = {};
  appDoc.createElement = function (tag) {
    const el = makeEl(tag);
    const origSetHtml = Object.getOwnPropertyDescriptor(el, 'innerHTML').set;
    Object.defineProperty(el, 'innerHTML', {
      get() { return ''; },
      set(v) {
        origSetHtml.call(el, v);
        ['rq-total', 'rq-qnum', 'rq-qtext', 'rq-qimg', 'rq-qimgs', 'rq-opts', 'rq-explain-wrap', 'rq-explain', 'rq-prev', 'rq-next', 'rq-submit', 'rq-main-review', 'rq-close'].forEach((id) => {
          if (String(v).includes(`id="${id}"`)) {
            const child = makeEl(id.startsWith('rq-qimg') && id === 'rq-qimg' ? 'img' : (id.startsWith('rq-') && ['rq-prev', 'rq-next', 'rq-submit', 'rq-main-review', 'rq-close'].includes(id) ? 'button' : 'div'));
            child.id = id;
            el.appendChild(child);
            maskIds[id] = child;
          }
        });
      }
    });
    return el;
  };
  appDoc.getElementById = function (id) {
    if (id === 'random-quiz-mask') return findAll(appDoc.body, (n) => n.id === id)[0] || null;
    return maskIds[id] || null;
  };

  vm.runInNewContext(quizBlock + '\nwindow.openRandomQuizOverlay = openRandomQuizOverlay;', appWin);

  const sampleQ = [{
    id: 7,
    text: '犬貓常見貧血之臨床病理判讀？',
    options: { A: '再生性', B: '非再生性', C: '溶血性', D: '缺鐵性' },
    answerSet: ['B'],
    correctAnsRaw: 'B',
    explanation: '詳解內容',
    scope: { subj: '獸醫實驗診斷學', year: '114', roundLabel: '第一次' }
  }];

  // Case A: Answer WRONG -> saved to ntuvm-random-quiz-records & onSubmit reports isAllCorrect: false
  appWin.openRandomQuizOverlay(sampleQ, {
    skipAlert: true,
    singleQuestion: true,
    onSubmit: (r) => { lastSubmitted = r; },
    onClose: (c) => { lastClosed = c; }
  });
  const optRows1 = maskIds['rq-opts'].children;
  optRows1[0].click(); // select A (wrong; answer is B)
  maskIds['rq-submit'].click();
  assert.strictEqual(lastSubmitted.isAllCorrect, false, 'Submitting wrong option must report isAllCorrect=false');
  assert.strictEqual(lastSubmitted.correct, 0);
  maskIds['rq-close'].click();
  assert.strictEqual(lastClosed.submitted, true);

  let recs = JSON.parse(localStorageMock.getItem('ntuvm-random-quiz-records'));
  assert.strictEqual(recs.length, 2, 'Wrong answer must prepend to existing random quiz records (1 -> 2)');
  assert.strictEqual(recs[0].count, 1);
  assert.strictEqual(recs[0].correctCount, 0);
  assert.strictEqual(recs[0].questions[0].subj, '獸醫實驗診斷學');
  assert.strictEqual(recs[0].questions[0].userAns, 'A');
  assert.strictEqual(recs[0].questions[0].correctAns, 'B');

  // Case B: Answer RIGHT -> saved to ntuvm-random-quiz-records & onSubmit reports isAllCorrect: true
  appWin.openRandomQuizOverlay(sampleQ, {
    skipAlert: true,
    singleQuestion: true,
    onSubmit: (r) => { lastSubmitted = r; },
    onClose: (c) => { lastClosed = c; }
  });
  const optRows2 = maskIds['rq-opts'].children;
  optRows2[1].click(); // select B (correct)
  maskIds['rq-submit'].click();
  assert.strictEqual(lastSubmitted.isAllCorrect, true, 'Submitting correct option must report isAllCorrect=true');
  assert.strictEqual(lastSubmitted.correct, 1);
  maskIds['rq-close'].click();

  recs = JSON.parse(localStorageMock.getItem('ntuvm-random-quiz-records'));
  assert.strictEqual(recs.length, 3, 'Correct answer must prepend to existing random quiz records (2 -> 3)');
  assert.strictEqual(recs[0].count, 1);
  assert.strictEqual(recs[0].correctCount, 1);
  assert.strictEqual(recs[0].questions[0].subj, '獸醫實驗診斷學');
  assert.strictEqual(recs[0].questions[0].userAns, 'B');
  assert.strictEqual(recs[0].questions[0].correctAns, 'B');

  lobby.close(true);
  console.log('PASS: NTU Animal Hospital NPC (60yo female, long ponytail, center-part bangs, no glasses, long doctor coat, scimitar pants, white dad sneakers), hospital-parking patrol, approach/scold/walk-away, clean interact button & direct clinical pathology quiz + record persistence tests all passed!');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
