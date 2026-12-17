/* Node.js 測試：房間 5 項新擺設（Music Man 吉他、高級貝斯、白色套裝鼓、三角鋼琴、懶骨頭）、100 金幣房間擴增（兩倍空間＋陽台）與外部作答紀錄連動 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function loadCore() {
  const ctx = { console, Date, Math, Object, Array, String, Number, Boolean, JSON, Uint32Array, window: {} };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), ctx);
  return ctx.PetCore;
}

// 1. PetCore 單元測試：擺設價格、購買、擴增、外部作答紀錄同步
(function testCore() {
  const C = loadCore();
  assert.strictEqual(C.ROOM_EXPAND_PRICE, 100, '擴增房間價格應為 100 金幣');
  assert.strictEqual(C.ROOM_ITEMS.guitar.name, '吉他');
  assert.strictEqual(C.ROOM_ITEMS.bass.name, '貝斯');
  assert.strictEqual(C.ROOM_ITEMS.drums.name, '鼓');
  assert.strictEqual(C.ROOM_ITEMS.piano.name, '鋼琴');
  assert.strictEqual(C.ROOM_ITEMS.guitar.price, 30, '吉他應為 30 金幣');
  assert.strictEqual(C.ROOM_ITEMS.bass.price, 30, '貝斯應為 30 金幣');
  assert.strictEqual(C.ROOM_ITEMS.drums.price, 30, '鼓應為 30 金幣');
  assert.strictEqual(C.ROOM_ITEMS.piano.price, 30, '三角鋼琴應為 30 金幣');
  assert.strictEqual(C.ROOM_ITEMS.beanbag.price, 5, '懶骨頭應為 5 金幣');

  const s = C.newState();
  C.createOwner(s, '小獸醫');
  s.coins = 250;

  // 購買五項擺設
  for (const key of ['guitar', 'bass', 'drums', 'piano', 'beanbag']) {
    const r = C.buyRoomItem(s, key);
    assert.strictEqual(r.ok, true, '購買 ' + key + ' 應成功');
    assert.strictEqual(s.roomItems[key], 1);
    const dup = C.buyRoomItem(s, key);
    assert.strictEqual(dup.ok, false, '重複購買 ' + key + ' 應拒絕');
  }
  assert.strictEqual(s.coins, 250 - (30 * 4 + 5), '扣款金額應為 125 金幣');

  // 擴增房間
  const expOk = C.expandRoom(s);
  assert.strictEqual(expOk.ok, true, '擴增房間應成功');
  assert.strictEqual(s.roomExpanded, true);
  assert.strictEqual(s.coins, 25, '擴增後餘額應為 25 金幣');
  const expDup = C.expandRoom(s);
  assert.strictEqual(expDup.ok, false, '重複擴增應拒絕');

  // 外部作答紀錄連動（去重 + 累加金幣與答對數）
  const recs = [
    { ts: 1700000001000, subj: '獸醫解剖學', year: 113, round: 1, total: 50, correct: 42, score: 84 },
    { ts: 1700000002000, subj: '獸醫藥理學', year: 113, round: 2, total: 50, correct: 35, score: 70 }
  ];
  const sync1 = C.syncExamRecords(s, recs);
  assert.strictEqual(sync1.ok, true);
  assert.strictEqual(sync1.syncedCount, 2);
  assert.strictEqual(sync1.addedCoins, 77);
  assert.strictEqual(s.coins, 25 + 77);
  assert.strictEqual(s.stats.quizCorrect, 77);

  // 再次同步相同紀錄不重複發金幣
  const sync2 = C.syncExamRecords(s, recs);
  assert.strictEqual(sync2.syncedCount, 0);
  assert.strictEqual(sync2.addedCoins, 0);
  assert.strictEqual(s.coins, 102);
  console.log('✓ PetCore 擺設、擴增與作答紀錄同步測試通過');
})();

// 2. 靜態檢查：零 CapsuleGeometry & app.js 連動掛鉤
(function testStaticChecks() {
  const roomSrc = fs.readFileSync(path.join(ROOT, 'pet-room.js'), 'utf8');
  assert.strictEqual(roomSrc.includes('CapsuleGeometry'), false, 'pet-room.js 不可使用 CapsuleGeometry');
  assert.strictEqual(roomSrc.includes('data-edit-expand-room'), true, 'pet-room.js 編輯內需有房間擴增按鈕');
  assert.strictEqual(roomSrc.includes('data-edit-item'), true, 'pet-room.js 編輯內需有擺設按鈕');
  const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  assert.strictEqual(appSrc.includes('onExamRecord'), true, 'app.js 交卷紀錄應呼叫 PetUI.onExamRecord');
  assert.strictEqual(appSrc.includes('showExamRecords'), true, 'app.js 應暴露 window.showExamRecords');
  console.log('✓ 靜態檢查通過（無 CapsuleGeometry、編輯按鈕與 app.js 連動掛鉤皆存在）');
})();

// 3. PetRoom 3D 場景＋編輯面板整合測試（含陽台座標與碰撞邊界）
(function testRoomIntegration() {
  function makeEl(tag) {
    const el = {
      tagName: String(tag || 'DIV').toUpperCase(),
      style: { cssText: '' },
      children: [],
      attrs: {},
      listeners: {},
      className: '',
      classList: { add() {}, remove() {}, contains() { return false; } },
      contains() { return false; },
      textContent: '',
      innerHTML: '',
      disabled: false,
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k]; },
      appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
      removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
      remove() { if (this.parentNode) this.parentNode.removeChild(this); },
      addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
      click() { (this.listeners.click || []).forEach((fn) => fn({ stopPropagation() {}, preventDefault() {}, target: this, currentTarget: this })); },
      querySelectorAll(sel) {
        const out = [];
        const walk = (n) => {
          if (!n || !n.children) return;
          for (const c of n.children) {
            if (sel.startsWith('[') && sel.endsWith(']')) {
              const inner = sel.slice(1, -1);
              const [k, rawV] = inner.split('=');
              const v = rawV ? rawV.replace(/^["']|["']$/g, '') : null;
              if (c.attrs && k in c.attrs && (v === null || c.attrs[k] === v)) out.push(c);
            }
            walk(c);
          }
        };
        walk(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      get firstChild() { return this.children[0] || null; },
      get childNodes() { return this.children; }
    };
    return el;
  }

  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
    setScalar(s) { this.x = s; this.y = s; this.z = s; return this; }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  }
  class Obj3D {
    constructor() {
      this.position = new Vec3();
      this.rotation = new Vec3();
      this.scale = new Vec3(1, 1, 1);
      this.quaternion = new Vec3();
      this.children = [];
      this.visible = true;
      this.userData = {};
    }
    add(c) { if (c) this.children.push(c); return this; }
    remove(c) { const i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); return this; }
  }
  class Mesh extends Obj3D { constructor(g, m) { super(); this.geometry = g; this.material = m || { color: { set() {} } }; } }
  const T = {
    Group: Obj3D, Scene: Obj3D, Mesh, Vector3: Vec3, Vector2: Vec3,
    Color: class { constructor(v) { this.v = v; } set(v) { this.v = v; } setRGB() {} setHex() {} },
    BoxGeometry: class {}, PlaneGeometry: class {}, CylinderGeometry: class {}, SphereGeometry: class {}, CircleGeometry: class {}, ConeGeometry: class {},
    MeshBasicMaterial: class { constructor(o) { Object.assign(this, o || {}); const init = o && o.color; this.color = { v: init, set(v) { this.v = v; }, setHex(v) { this.v = v; } }; } },
    PerspectiveCamera: class extends Obj3D { updateProjectionMatrix() {} lookAt() {} },
    HemisphereLight: class extends Obj3D { constructor(a, b, i) { super(); this.intensity = i; this.color = { setRGB() {} }; } },
    DirectionalLight: class extends Obj3D { constructor(a, i) { super(); this.intensity = i; this.color = { setRGB() {} }; } },
    PointLight: class extends Obj3D { constructor(a, i) { super(); this.intensity = i; this.color = { setRGB() {} }; } },
    WebGLRenderer: class { constructor() { this.domElement = makeEl('canvas'); } setPixelRatio() {} setSize() {} render() {} dispose() {} },
    DoubleSide: 2
  };

  const body = makeEl('body');
  const head = makeEl('head');
  const storage = {};
  const ctx = {
    console, Date, Math, Object, Array, String, Number, Boolean, JSON, Uint32Array,
    setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
    requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
    innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    CustomEvent: class { constructor(n, o) { this.type = n; this.detail = o && o.detail; } },
    localStorage: {
      getItem: (k) => (k in storage ? storage[k] : null),
      setItem: (k, v) => { storage[k] = String(v); }
    },
    document: {
      body, head, readyState: 'complete',
      createElement: (tag) => makeEl(tag),
      createTextNode: (t) => ({ nodeType: 3, textContent: t }),
      getElementById: () => null,
      addEventListener() {}
    }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), ctx);
  const C = ctx.PetCore;
  const S = C.newState();
  C.createOwner(S, '測試飼主');
  C.adopt(S, 'shiba', '阿柴', 365, Date.now());
  S.coins = 300;

  ctx.PetStore = { save() {}, load: () => S, requestPersist() {} };
  ctx.PetUI = { state: () => S, toast() {}, close() {}, open() {} };
  ctx.Pet3D = {
    loadThree: () => Promise.resolve(T),
    _i: () => ({
      T,
      toon: (c) => ({ color: { value: c, set(v) { this.value = v; } } }),
      mesh: (g, m, x = 0, y = 0, z = 0) => {
        const ms = new Mesh(g, typeof m === 'string' ? { color: { value: m, set(v) { this.value = v; } } } : m);
        ms.position.set(x, y, z);
        return ms;
      },
      buildPet: () => { const g = new Obj3D(); g.userData = { scale: 1 }; return g; }
    })
  };
  ctx.PetAvatar = { build: () => new Obj3D(), newAnim: () => ({}), label: () => new Obj3D(), animate() {} };
  ctx.PetLobby = {
    shared: {
      clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
      angDiff: (a, b) => a - b,
      mkBtn: (txt, css, fn) => { const b = makeEl('button'); b.textContent = txt; b.addEventListener('click', fn); return b; },
      petPose() {}
    }
  };

  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-room.js'), 'utf8'), ctx);
  ctx.PetRoom.start(S.pets[0].id);

  // 等 Promise.resolve(T) 執行 build()
  return Promise.resolve().then(() => {
    const rm = ctx.PetRoom.current();
    assert.ok(rm && rm.world, '房間應建立成功');
    assert.strictEqual(rm.world.balcony.visible, false, '未擴增前陽台應隱藏');
    assert.strictEqual(rm.world.floor.scale.x, 1, '未擴增前地板寬度比例應為 1');
    for (const k of ['guitar', 'bass', 'drums', 'piano', 'beanbag']) {
      assert.ok(rm.world.roomItems[k], '房間應包含擺設 ' + k);
      assert.strictEqual(rm.world.roomItems[k].visible, false, '未購買前 ' + k + ' 應隱藏');
    }

    // 打開「編輯」視窗並點選擴增房間與五項擺設
    const modal = rm.openRoomEditor();
    const expBtn = modal.querySelector('[data-edit-expand-room="1"]');
    assert.ok(expBtn, '編輯中應有擴增房間按鈕');
    expBtn.click();
    assert.strictEqual(S.roomExpanded, true, '點擊後應完成擴增');
    assert.strictEqual(rm.world.balcony.visible, true, '擴增後陽台應顯示');
    assert.strictEqual(rm.world.floor.scale.x, 1.5, '擴增後地板寬度應放大 1.5 倍（面積 2 倍）');
    assert.strictEqual(Math.round(rm.world.floor.scale.y * 100) / 100, 1.33, '擴增後地板深度應放大 4/3 倍（面積 2 倍）');

    // 測試可走到陽台（z = -8.5）與 3D 沙灘海洋遠景
    const pos = new Vec3(0, 0, -8.5);
    rm.collide(pos, 0.35);
    assert.strictEqual(pos.z, -8.5, '擴增後應可走到戶外陽台');
    assert.ok(rm.world.beachScene && rm.world.beachScene.visible === true, '擴增後應顯示精緻 3D 沙灘與海洋遠景');
    assert.ok(rm.world.beachScene.userData.waves.length >= 3, '3D 沙灘應包含多層海浪');
    assert.ok(rm.world.beachScene.userData.palms.length >= 4, '3D 沙灘應包含椰子樹群');
    assert.ok(rm.world.beachScene.userData.boats.length >= 2, '3D 海洋應包含帆船');
    assert.strictEqual(rm.world.backWallExpGroup.visible, true, '擴增後背牆應開啟落地門洞以望見陽台與海灘');

    // 測試靠牆傢俱是否跟隨牆壁擴增外推（dx = 3, dz = 1.5）
    assert.strictEqual(rm.world.bedGroup.position.x, -7.3, '擴增後床應跟著左牆外推');
    assert.strictEqual(rm.world.bedGroup.position.z, -4.45, '擴增後床應跟著背牆外推');
    assert.strictEqual(rm.world.deskGroup.position.x, 6.4, '擴增後書桌應跟著右牆外推');
    assert.strictEqual(rm.world.deskGroup.position.z, -5.05, '擴增後書桌應跟著背牆外推');
    assert.strictEqual(rm.world.wardrobe.position.x, -6.75, '擴增後衣櫃應跟著前左角外推');
    assert.strictEqual(rm.world.roomItems.guitar.position.x, -7.8, '擴增後吉他應跟著左牆外推');
    assert.strictEqual(rm.world.roomItems.piano.position.x, 6.55, '擴增後鋼琴應跟著右牆外推');

    // 測試陽台角落與擴增後房間角落碰撞不瞬移、不卡死於舊碰撞盒
    const balcCorner = new Vec3(5.6, 0, -8.5);
    rm.collide(balcCorner, 0.35);
    assert.strictEqual(balcCorner.x, 4.95, '陽台右側角落應平滑限制在欄杆內');
    assert.strictEqual(balcCorner.z, -8.5, '陽台角落碰撞不應將角色瞬移回室內');
    const oldBoxSpot = new Vec3(-5.2, 0, 0.45);
    rm.collide(oldBoxSpot, 0.35);
    assert.strictEqual(oldBoxSpot.x, -5.2, '原本左喇叭舊位置不應殘留隱形碰撞盒');
    const roomCorner = new Vec3(8.2, 0, 5.1);
    rm.collide(roomCorner, 0.35);
    assert.strictEqual(roomCorner.x, 8.2, '擴增後房間右下角應可自由走動');
    assert.strictEqual(roomCorner.z, 5.1, '擴增後房間右下角不應被舊邊界卡住');

    // 點擊購買 5 項擺設並驗證顯示與收起切換
    for (const k of ['guitar', 'bass', 'drums', 'piano', 'beanbag']) {
      const btn = modal.querySelector('[data-edit-item="' + k + '"]');
      assert.ok(btn, '編輯中應有 ' + k + ' 按鈕');
      btn.click();
      assert.strictEqual(S.roomItems[k], 1, '點擊應買下 ' + k);
      assert.strictEqual(rm.world.roomItems[k].visible, true, '買下後 ' + k + ' 應顯示');
      btn.click();
      assert.strictEqual(rm.world.roomItems[k].visible, false, '再點一次應收起 ' + k);
      btn.click();
      assert.strictEqual(rm.world.roomItems[k].visible, true, '再點一次應重新擺出 ' + k);
    }
    assert.strictEqual(S.coins, 300 - 100 - 125, '總扣款應為 225 金幣');

    // 驗證「去陽台」/「回房間」按鈕、3D 視角去遮擋與戶外日夜明暗同步
    assert.ok(rm.balconyBtn, '擴增房間後應有「去陽台」按鈕');
    assert.strictEqual(rm.balconyBtn.style.display, '', '擴增後自由模式應顯示「去陽台」按鈕');
    assert.strictEqual(rm.balconyBtn.textContent, '去陽台', '在室內時按鈕文字應為「去陽台」');
    rm.balconyBtn.click();
    assert.strictEqual(rm.onBalcony(), true, '點擊「去陽台」後角色應移動到陽台');
    assert.ok(rm.me.root.position.z < -6, '角色 z 座標應在陽台區域內');
    assert.ok(rm.pets[0].g.position.z < -6, '點擊「去陽台」後地面寵物應跟著移到陽台');
    assert.strictEqual(rm.balconyBtn.textContent, '回房間', '在陽台時按鈕文字應切換為「回房間」');
    rm.firstPerson = false;
    rm.yaw = 0;
    rm.camDist = 6.5;
    for (let stp = 0; stp < 20; stp++) rm.step(0.1);
    assert.ok(rm.camPos.z <= -6 + 0.25, '陽台第三人稱看海時攝影機應停在陽台邊緣而非退回室內被傢俱遮擋');
    assert.strictEqual(rm.world.walls.back.visible, false, '3D 第三人稱在陽台時背牆應自動隱藏避免遮擋');
    assert.strictEqual(rm.world.balconyDoor.visible, false, '3D 第三人稱在陽台時落地玻璃門框應自動隱藏避免遮擋');
    rm.firstPerson = true;
    rm.updateWallCutaway();
    assert.strictEqual(rm.world.walls.back.visible, true, '第一人稱時背牆應維持顯示');
    assert.strictEqual(rm.world.balconyDoor.visible, true, '第一人稱時落地玻璃門框應維持顯示');
    rm.firstPerson = false;

    // 戶外沙灘/海洋/天空/陽台與椰子樹等 3D 物件與窗景日夜明暗同步（即使人在室內開燈也要同步變暗）
    const getCol = (mat) => (mat && mat.color && typeof mat.color === 'object' ? (mat.color.v !== undefined ? mat.color.v : mat.color.value) : mat && mat.color);
    const daySky = rm.updateWindowVista(12);
    const bu = rm.world.beachScene.userData;
    assert.ok(Array.isArray(bu.outdoorMats) && bu.outdoorMats.length >= 10, '應收集陽台與沙灘所有 3D 戶外材質以同步日夜明暗');
    const dayHemi = rm.hemi.intensity;
    const daySun = rm.sun.intensity;
    const daySkyTop = getCol(bu.skyTopMat);
    const daySea = getCol(bu.deepSeaMat);
    const dayShallow = getCol(bu.shallowSeaMat);
    const daySand = getCol(bu.sandMat);
    const dayWetSand = getCol(bu.wetSandMat);
    const dayPropCol = getCol(bu.outdoorMats[0].mat);
    const dayCloudOp = bu.clouds[0].mat.opacity;
    assert.strictEqual(daySky.phase, 'day', '12 點應為白天');
    assert.strictEqual(bu.starGroup.visible, false, '白天不應顯示星星');
    assert.ok(typeof daySkyTop === 'string' && daySkyTop.startsWith('#'), '天空顏色應為有效色碼而非 undefined');
    assert.ok(typeof daySea === 'string' && daySea.startsWith('#'), '海面顏色應為有效色碼而非陣列');

    const nightSky = rm.updateWindowVista(23);
    assert.strictEqual(nightSky.phase, 'night', '23 點應為夜晚');
    assert.strictEqual(bu.starGroup.visible, true, '夜晚應顯示星星');
    assert.notStrictEqual(getCol(bu.skyTopMat), daySkyTop, '夜晚天空顏色應與白天不同');
    assert.notStrictEqual(getCol(bu.deepSeaMat), daySea, '夜晚深海顏色應與白天不同');
    assert.notStrictEqual(getCol(bu.shallowSeaMat), dayShallow, '夜晚淺海顏色應與白天不同');
    assert.notStrictEqual(getCol(bu.sandMat), daySand, '夜晚沙灘顏色應與白天不同');
    assert.notStrictEqual(getCol(bu.wetSandMat), dayWetSand, '夜晚潮濕沙灘顏色應與白天不同');
    assert.notStrictEqual(getCol(bu.outdoorMats[0].mat), dayPropCol, '夜晚陽台／沙灘 3D 物件材質應同步變暗');
    assert.ok(bu.clouds[0].mat.opacity < dayCloudOp, '夜晚雲朵透明度應降低變暗');
    assert.ok(rm.hemi.intensity < dayHemi * 0.5, '夜晚陽台環境光應明顯比白天暗');
    assert.ok(rm.sun.intensity < daySun * 0.5, '夜晚陽台直射光應明顯比白天暗');

    rm.balconyBtn.click();
    assert.strictEqual(rm.onBalcony(), false, '點擊「回房間」後應回到室內');
    assert.ok(rm.pets[0].g.position.z > -6, '點擊「回房間」後地面寵物應跟著回到室內');
    assert.strictEqual(rm.balconyBtn.textContent, '去陽台', '回到室內後按鈕應切回「去陽台」');

    rm.close(true);
    console.log('✓ PetRoom 3D 擺設、兩倍空間＋陽台、去陽台按鈕、3D 去遮擋與戶外日夜明暗同步測試通過');
  });
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
