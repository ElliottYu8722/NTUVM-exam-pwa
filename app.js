/* 基本狀態 */
const state = {
  questions: [],          // [{id,text,options:{A..D},image?}]
  flashcards: {
    folders: [], // { id, name, parentId, type: 'folder'|'topic', items: [] }
    cards: {} // { cardId: { id, folderId, front, back } }
  },
  visibleQuestions: [],   // 目前在右側清單顯示的題目
  answers: {},            // {"1":"B", ...} 或 "1":"A/B"
  index: 0,
  user: {},               // {"1":"A", ...}
  mode: "browse",         // "browse" | "quiz" | "review"
  reviewOrder: [],        // 錯題索引清單
  reviewPos: 0,
  remain: 60 * 60,        // 秒
  timerId: null,
  dark: true
};
state.progressViewQuestionMap = {};
state.progressViewMode = false;


// 寵物狀態

const PETS_STORAGE_KEY = 'ntuvm-pets-state';

let petState = {
  dog: {
    species: 'dog',
    name: '',
    bcs: 5,
    hearts: 5,
    coins: 0,
    water: 100,
    lastFedAt: null,
    lastWaterAt: null,
    alive: true,
    status: 'normal',
    bcsDropCount: 0,
    walkDayKey: '',
    walkCount: 0,
    lastWalkAt: null,
    playDayKey: '',
    playCount: 0,
    lastPlayAt: null
  },
  cat: {
    species: 'cat',
    name: '',
    bcs: 5,
    hearts: 5,
    coins: 0,
    water: 100,
    lastFedAt: null,
    lastWaterAt: null,
    alive: true,
    status: 'normal',
    bcsDropCount: 0,
    walkDayKey: '',
    walkCount: 0,
    lastWalkAt: null,
    playDayKey: '',
    playCount: 0,
    lastPlayAt: null
  },
  cow: {
    species: 'cow',
    name: '',
    bcs: 5,
    hearts: 5,
    coins: 0,
    water: 100,
    lastFedAt: null,
    lastWaterAt: null,
    alive: true,
    status: 'normal',
    bcsDropCount: 0,
    walkDayKey: '',
    walkCount: 0,
    lastWalkAt: null,
    playDayKey: '',
    playCount: 0,
    lastPlayAt: null
  }
};

// 我的動物：餵食紀錄
const PET_FEED_RECORDS_KEY = 'ntuvm-pet-feed-records';
let petFeedRecords = [];

function loadPetFeedRecords() {
  try {
    const raw = localStorage.getItem(PET_FEED_RECORDS_KEY);
    petFeedRecords = raw ? JSON.parse(raw) : [];
  } catch {
    petFeedRecords = [];
  }
}

function savePetFeedRecords() {
  try {
    localStorage.setItem(PET_FEED_RECORDS_KEY, JSON.stringify(petFeedRecords));
  } catch (e) {
    console.error('儲存餵食紀錄失敗：', e);
  }
}

function appendPetFeedRecord(rec) {
  petFeedRecords.unshift(rec); // 最新放前面
  // 保留最近 50 筆就好
  if (petFeedRecords.length > 50) {
    petFeedRecords = petFeedRecords.slice(0, 50);
  }
  savePetFeedRecords();
}

function renderPetFeedLog() {
  if (!petPanelCard) return;
  const listEl = document.getElementById('pet-feed-log-list');
  if (!listEl) return;

  const items = petFeedRecords.filter(r => r.petKey === currentPetKey);
  if (!items.length) {
    listEl.textContent = '目前還沒有餵食成功的紀錄。';
    return;
  }

  listEl.innerHTML = '';

  items.slice(0, 5).forEach(rec => {
    const div = document.createElement('div');
    div.className = 'pet-feed-log-item';

    // 這次餵食實際抽到的題目清單
    const qs = Array.isArray(rec.questions) ? rec.questions : [];
    let lines = '';

    if (qs.length) {
      // 每一題顯示「科目 / 年份 / 梯次 / 題號」
      lines = qs.map(q => {
        const subj = q.subj || '';           // 例如「獸醫病理學」，或 subj code
        const year = q.year || '?';
        const round = q.roundLabel || '?';
        const id = q.id != null ? q.id : '?';

        const parts = [];
        if (subj) parts.push(subj);
        if (year) parts.push(`${year} 年`);
        if (round) parts.push(`第 ${round} 次`);
        if (id !== '?') parts.push(`第 ${id} 題`);

        return parts.join(' / ');
      }).join('；');
    } else if (Array.isArray(rec.fromScopes) && rec.fromScopes.length) {
      // 舊紀錄只有年／次，沒有單題資訊
      lines = rec.fromScopes.map(s => {
        const subj = s.subj || '';
        const year = s.year || '?';
        const round = s.roundLabel || '?';

        const parts = [];
        if (subj) parts.push(subj);
        if (year) parts.push(`${year} 年`);
        if (round) parts.push(`第 ${round} 次`);

        return parts.join(' / ');
      }).join('、');
    } else {
      lines = '題目來源不明';
    }

    div.innerHTML = `<strong>${rec.ts}</strong>：${lines}`;
    listEl.appendChild(div);
  });
}


// dog | cat | cow
let currentPetKey = 'dog';

/* * 將載入到的資料安全地 merge 回預設 petState，避免舊資料缺欄位 */
function mergePetState(defaults, loaded) {
  const out = {};
  for (const key of Object.keys(defaults)) {
    const base = defaults[key];
    const fromStorage = (loaded && loaded[key]) || {};
    out[key] = {
      species: fromStorage.species || base.species,
      name: typeof fromStorage.name === 'string' ? fromStorage.name : base.name,
      bcs: Number.isFinite(fromStorage.bcs) ? fromStorage.bcs : base.bcs,
      hearts: Number.isFinite(fromStorage.hearts) ? fromStorage.hearts : base.hearts,
      coins: Number.isFinite(fromStorage.coins) ? fromStorage.coins : 0,
      water: Number.isFinite(fromStorage.water) ? fromStorage.water : base.water,
      lastFedAt: fromStorage.lastFedAt || base.lastFedAt,
      lastWaterAt: fromStorage.lastWaterAt || base.lastWaterAt,
      alive: typeof fromStorage.alive === 'boolean' ? fromStorage.alive : base.alive,
      status: typeof fromStorage.status === 'string' ? fromStorage.status : base.status,
      bcsDropCount: Number.isFinite(fromStorage.bcsDropCount)
        ? fromStorage.bcsDropCount
        : (base.bcsDropCount || 0),
      walkDayKey: typeof fromStorage.walkDayKey === 'string' ? fromStorage.walkDayKey : '',
      walkCount: Number.isFinite(fromStorage.walkCount) ? fromStorage.walkCount : 0,
      lastWalkAt: fromStorage.lastWalkAt || null,
      playDayKey: typeof fromStorage.playDayKey === 'string' ? fromStorage.playDayKey : '',
      playCount: Number.isFinite(fromStorage.playCount) ? fromStorage.playCount : 0,
      lastPlayAt: fromStorage.lastPlayAt || null
    };
  }
  return out;
}


function loadPetsFromStorage() {
  try {
    const raw = localStorage.getItem(PETS_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    petState = mergePetState(petState, parsed);
  } catch (e) {
    console.error('載入寵物狀態失敗：', e);
  }
}

function savePetsToStorage() {
  try {
    localStorage.setItem(PETS_STORAGE_KEY, JSON.stringify(petState));
  } catch (e) {
    console.error('儲存寵物狀態失敗：', e);
  }
}
// 經濟與互動參數
const ECON = {
  BIG_SNACK_COST: 50,
  BIG_SNACK_HEARTS: 100,
  SMALL_SNACK_COST: 20,
  SMALL_SNACK_HEARTS: 30,
  WALK_HEARTS: 5,
  PLAY_HEARTS: 2,
  WALK_INTERVAL_HRS: 12,
  WALK_MAX_PER_DAY: 2,
  PLAY_INTERVAL_HRS: 3,
  PLAY_MAX_PER_DAY: 5
};

// 小工具
function nowTs() { return Date.now(); }
function hoursSince(ts) {
  if (!ts) return Infinity;
  return (nowTs() - new Date(ts).getTime()) / 36e5;
}
function dayKey(ts = nowTs()) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}
function getPet() { return petState[currentPetKey]; }
function setPet(p) { petState[currentPetKey] = p; savePetsToStorage(); }

// 狀態文字（飽足感）
function satietyLabel(p) {
  const h = hoursSince(p.lastFedAt);
  if (!isFinite(h)) return "一般";
  if (h < 6) return "飽足";
  if (h < 12) return "一般";
  if (h < 24) return "飢餓";
  return "超餓";
}

// HUD 渲染
const coinCounterEl = document.getElementById("coinCounter");
const heartCounterEl = document.getElementById("heartCounter");
const btnWalkEl = document.getElementById("btnWalk");
const btnPlayEl = document.getElementById("btnPlay");

function renderTopCounters() {
  const p = getPet();
  if (!p) return;

  if (coinCounterEl) coinCounterEl.textContent = Math.max(0, Math.floor(p.coins || 0));
  if (heartCounterEl) heartCounterEl.textContent = Math.max(0, Math.floor(p.hearts || 0));

  const dk = dayKey();

  if (btnWalkEl) {
    const used = (p.walkDayKey === dk) ? p.walkCount : 0;
    const canByCount = used < ECON.WALK_MAX_PER_DAY;
    const canByTime = hoursSince(p.lastWalkAt) >= ECON.WALK_INTERVAL_HRS;
    btnWalkEl.disabled = !(canByCount && canByTime);
  }

  if (btnPlayEl) {
    const used = (p.playDayKey === dk) ? p.playCount : 0;
    const canByCount = used < ECON.PLAY_MAX_PER_DAY;
    const canByTime = hoursSince(p.lastPlayAt) >= ECON.PLAY_INTERVAL_HRS;
    btnPlayEl.disabled = !(canByCount && canByTime);
  }
}

function addHearts(n) {
  const p = getPet();
  if (!p) return;
  p.hearts = Math.max(0, Math.floor((p.hearts || 0) + n));
  setPet(p);
  renderTopCounters();
}

function addCoins(n) {
  const p = getPet();
  if (!p) return;
  p.coins = Math.max(0, Math.floor((p.coins || 0) + n));
  setPet(p);
  renderTopCounters();
}

// 商店邏輯
const shopMask = document.getElementById("shopMask");
const shopClose = document.getElementById("shopClose");
const shopCoin = document.getElementById("shopCoin");
const shopHeart = document.getElementById("shopHeart");
const shopStatus = document.getElementById("shopStatus");
const buyBigSnack = document.getElementById("buyBigSnack");
const buySmallSnack = document.getElementById("buySmallSnack");
const buyToy = document.getElementById("buyToy");

function openShop() {
  const p = getPet();
  if (!p) return;
  if (shopCoin) shopCoin.textContent = Math.floor(p.coins || 0);
  if (shopHeart) shopHeart.textContent = Math.floor(p.hearts || 0);
  if (shopStatus) {
    const sat = satietyLabel(p);
    const water = Math.max(0, Math.min(100, Math.floor(p.water || 0)));
    shopStatus.textContent = `狀態：${sat}｜水 ${water}%`;
  }
  if (shopMask) shopMask.style.display = "flex";
}

function closeShop() {
  if (shopMask) shopMask.style.display = "none";
}

function tryBuy(cost, onSuccess) {
  const p = getPet();
  if (!p) return;
  if ((p.coins || 0) < cost) {
    alert("寵物幣不足 > <");
    return;
  }
  p.coins -= cost;
  setPet(p);
  if (typeof onSuccess === "function") onSuccess();
  renderTopCounters();
  openShop();
}

if (shopClose) shopClose.addEventListener("click", closeShop);

if (buyBigSnack) buyBigSnack.addEventListener("click", () => {
  tryBuy(ECON.BIG_SNACK_COST, () => {
    addHearts(ECON.BIG_SNACK_HEARTS);
    alert("大零食購買成功，愛心 +100！");
  });
});

if (buySmallSnack) buySmallSnack.addEventListener("click", () => {
  tryBuy(ECON.SMALL_SNACK_COST, () => {
    addHearts(ECON.SMALL_SNACK_HEARTS);
    alert("小零食購買成功，愛心 +30！");
  });
});

if (buyToy) buyToy.addEventListener("click", () => {
  tryBuy(30, () => {
    alert("玩具購買成功，之後可以在小遊戲區讓牠玩～");
  });
});

// 遛狗 / 玩耍
function walkOnce() {
  const p = getPet();
  if (!p) return;
  const dk = dayKey();
  const used = (p.walkDayKey === dk) ? p.walkCount : 0;
  const canByCount = used < ECON.WALK_MAX_PER_DAY;
  const canByTime = hoursSince(p.lastWalkAt) >= ECON.WALK_INTERVAL_HRS;

  if (!canByCount) return alert("今天的遛狗次數已用完！");
  if (!canByTime) return alert("還沒到 12 小時喔～");

  p.walkDayKey = dk;
  p.walkCount = used + 1;
  p.lastWalkAt = new Date().toISOString();
  setPet(p);
  addHearts(ECON.WALK_HEARTS);
}

function playOnce() {
  const p = getPet();
  if (!p) return;
  const dk = dayKey();
  const used = (p.playDayKey === dk) ? p.playCount : 0;
  const canByCount = used < ECON.PLAY_MAX_PER_DAY;
  const canByTime = hoursSince(p.lastPlayAt) >= ECON.PLAY_INTERVAL_HRS;

  if (!canByCount) return alert("今天的玩耍次數已用完！");
  if (!canByTime) return alert("還沒到 3 小時喔～");

  p.playDayKey = dk;
  p.playCount = used + 1;
  p.lastPlayAt = new Date().toISOString();
  setPet(p);
  addHearts(ECON.PLAY_HEARTS);

  // 小遊戲區 3D 模型轉一圈
  try {
    const mv = document.getElementById("petModel");
    if (mv) {
      mv.setAttribute("auto-rotate", "");
      setTimeout(() => mv.removeAttribute("auto-rotate"), 2500);
    }
  } catch {}
}

// 綁定頂部按鈕
const btnOpenShopEl = document.getElementById("btnOpenShop");
if (btnOpenShopEl) btnOpenShopEl.addEventListener("click", openShop);
if (btnWalkEl) btnWalkEl.addEventListener("click", () => { walkOnce(); renderTopCounters(); });
if (btnPlayEl) btnPlayEl.addEventListener("click", () => { playOnce(); renderTopCounters(); });

// 載入寵物狀態並刷新 HUD
try { loadPetsFromStorage(); } catch {}
renderTopCounters();


// 群組管理（可跨科目／年度／梯次）
state.groups = [];
const GROUPS_STORAGE_KEY = 'ntuvm_exam_groups_personal';

// 載入群組資料（localStorage，個人獨立）
function loadGroups() {
  const raw = localStorage.getItem(GROUPS_STORAGE_KEY);
  if (!raw) {
    state.groups = [];
    return;
  }
  try {
    state.groups = JSON.parse(raw) || [];
  } catch (e) {
    console.error('載入群組失敗：', e);
    state.groups = [];
  }
}

// 儲存群組資料
function saveGroups() {
  localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify(state.groups));
}

// 新增群組
function addGroup(name) {
  if (!name || !name.trim()) return null;
  const newGroup = {
    id: 'group-' + Date.now(),
    name: name.trim(),
    // 這裡改成存完整身份：subj/year/round/qid
    questions: []
  };
  state.groups.push(newGroup);
  saveGroups();
  renderGroupList();
  return newGroup;
}

// 取得目前卷別 scope
function getCurrentScopeForGroup() {
  const sc = getScopeFromUI(); // {subj, year, round}
  return {
    subj: sc.subj,
    year: sc.year,
    round: sc.round
  };
}

// 在群組裡判斷兩題是不是同一題
function isSameGroupQuestion(a, b) {
  return (
    String(a.subj)  === String(b.subj)  &&
    String(a.year)  === String(b.year)  &&
    String(a.round) === String(b.round) &&
    String(a.qid)   === String(b.qid)
  );
}

// 把題目加入群組（避免重複）
function addQuestionToGroup(questionId, groupId) {
  const group = state.groups.find(g => g.id === groupId);
  if (!group) return;

  const scope = getCurrentScopeForGroup();
  const entry = {
    subj: scope.subj,
    year: scope.year,
    round: scope.round,
    qid: String(questionId)
  };

  // 檢查群組內是否已經有這題（同科目＋年次＋梯次＋題號）
  const exists = group.questions.some(q => isSameGroupQuestion(q, entry));
  if (!exists) {
    group.questions.push(entry);
    saveGroups();
  }
}

// 移除群組裡的某一題
function removeQuestionFromGroup(questionId, groupId) {
  const group = state.groups.find(g => g.id === groupId);
  if (!group) return;

  const scope = getCurrentScopeForGroup();
  const target = {
    subj: scope.subj,
    year: scope.year,
    round: scope.round,
    qid: String(questionId)
  };

  group.questions = group.questions.filter(q => !isSameGroupQuestion(q, target));
  saveGroups();
}

// 刪除整個群組
function deleteGroup(groupId) {
  state.groups = state.groups.filter(g => g.id !== groupId);
  saveGroups();
  renderGroupList();

  // 如果當前正處於這個群組視圖，就切回全部題目
  if (state.currentGroupId === groupId) {
    showAllQuestions();
  }
}


// 點某個群組：右側只顯示該群組內的題目（可以混不同科目／年度／梯次）
function filterQuestionsByGroup(groupId) {
  const group = state.groups.find(g => g.id === groupId);
  if (!group) return;
  document.body.classList.remove('show-left-panel', 'show-right-panel');
  const backdrop = document.querySelector('.drawer-backdrop');
  if (backdrop) backdrop.style.display = 'none';
  state.currentGroupId = groupId;

  // 把群組裡的每一題都包成一個 list item
  // 這裡的 id 只拿來顯示順序（1,2,3…），真正的題目身份在 groupEntry 裡
  const list = group.questions.map((entry, idx) => {
    return {
      id: idx + 1,       // 顯示用編號
      groupEntry: entry // { subj, year, round, qid }
    };
  });

  state.index = 0;
  renderList(list, { renumber: true }); // 題號用 1,2,3… 重新編
  renderQuestion();                     // 會在群組模式裡自動跳卷＋顯示題目
  highlightList();
}


// 回到全部題目（恢復卷內順序與題號）
function showAllQuestions() {
  document.body.classList.remove('show-left-panel', 'show-right-panel');
  const backdrop = document.querySelector('.drawer-backdrop');
  if (backdrop) backdrop.style.display = 'none';
  isGlobalSearchMode = false;   // 回到一般模式
  if (typeof removeRandomQuizMainReviewUI === "function") removeRandomQuizMainReviewUI();
  state.currentGroupId = null;
  state.progressViewMode = false;
  state.progressViewQuestionMap = {};
  state.index = 0; // 回到原卷第一題
  state.visibleQuestions = state.questions;
  if (searchInput) {
    searchInput.value = "";
  }

  renderList(state.questions, { renumber: false });
  renderQuestion();
  highlightList();
}


/* 路徑設定 */
const CONFIG = {
  basePath: "./data",
  dirs: {
    questions: "題目",
    answers:   "答案",
    images:    "圖片",
  }
};

/* 本機儲存鍵 */
const STORAGE = {
  notes:     "notes_v2",
  notesMeta: "notesMeta_v2",
  migrated:  "notes_migrated_to_v2"
};
// 筆記內容：主要存在 IndexedDB，localStorage 只讀

const NOTES_DB = {
  name: "ntuvm-notes-db",
  version: 1,
  storeNotes: "notes",
  storeMeta: "meta",
};

// 舊變數名
const NOTESDB = NOTES_DB;

let __notesDbPromise = null;

function openNotesDB() {
  if (__notesDbPromise) return __notesDbPromise;

  __notesDbPromise = new Promise((resolve, reject) => {
    try {
      if (!("indexedDB" in window)) {
        reject(new Error("此瀏覽器不支援 IndexedDB"));
        return;
      }

      const req = indexedDB.open(NOTES_DB.name, NOTES_DB.version);

      req.onupgradeneeded = () => {
        const db = req.result;

        if (!db.objectStoreNames.contains(NOTES_DB.storeNotes)) {
          db.createObjectStore(NOTES_DB.storeNotes, { keyPath: "k" });
        }

        if (!db.objectStoreNames.contains(NOTES_DB.storeMeta)) {
          db.createObjectStore(NOTES_DB.storeMeta, { keyPath: "k" });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("openNotesDB failed"));
    } catch (e) {
      reject(e);
    }
  });

  return __notesDbPromise;
}

function idbRangeStartsWith(prefix) {
  try {
    return IDBKeyRange.bound(String(prefix), String(prefix) + "\uffff");
  } catch {
    return null;
  }
}

// Notes: HTML
async function idbGetNoteHtml(k) {
  const db = await openNotesDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeNotes, "readonly");
    const store = tx.objectStore(NOTES_DB.storeNotes);
    const req = store.get(String(k));
    req.onsuccess = () => resolve(req.result ? String(req.result.html ?? "") : null);
    req.onerror = () => reject(req.error || new Error("idbGetNoteHtml failed"));
  });
}

async function idbPutNoteHtml(k, html) {
  const db = await openNotesDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeNotes, "readwrite");
    const store = tx.objectStore(NOTES_DB.storeNotes);

    store.put({
      k: String(k),
      html: String(html ?? ""),
      updatedAt: Date.now(),
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("idbPutNoteHtml failed"));
    tx.onabort = () => reject(tx.error || new Error("idbPutNoteHtml aborted"));
  });
}

// Notes: Meta
async function idbGetNoteMeta(k) {
  const db = await openNotesDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeMeta, "readonly");
    const store = tx.objectStore(NOTES_DB.storeMeta);
    const req = store.get(String(k));
    req.onsuccess = () => resolve(req.result ? (req.result.meta ?? null) : null);
    req.onerror = () => reject(req.error || new Error("idbGetNoteMeta failed"));
  });
}

async function idbPutNoteMeta(k, metaObj) {
  const db = await openNotesDB();
  const safeMeta = metaObj && typeof metaObj === "object" ? metaObj : {};
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeMeta, "readwrite");
    const store = tx.objectStore(NOTES_DB.storeMeta);

    store.put({
      k: String(k),
      meta: safeMeta,
      updatedAt: Date.now(),
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("idbPutNoteMeta failed"));
    tx.onabort = () => reject(tx.error || new Error("idbPutNoteMeta aborted"));
  });
}

// Query helpers
async function idbGetNotesMapByPrefix(prefix) {
  const db = await openNotesDB();
  const out = {};
  const p = String(prefix ?? "");
  const range = idbRangeStartsWith(p);

  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeNotes, "readonly");
    const store = tx.objectStore(NOTES_DB.storeNotes);
    const req = range ? store.openCursor(range) : store.openCursor();

    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(out);

      const key = String(cursor.key || "");
      if (!key.startsWith(p)) {
        cursor.continue();
        return;
      }

      out[key] = String(cursor.value?.html ?? "");
      cursor.continue();
    };

    req.onerror = () => reject(req.error || new Error("idbGetNotesMapByPrefix failed"));
  });
}

async function idbDumpAllNotes() {
  const db = await openNotesDB();
  const out = {};

  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeNotes, "readonly");
    const store = tx.objectStore(NOTES_DB.storeNotes);
    const req = store.openCursor();

    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(out);

      const key = String(cursor.key || "");
      const val = cursor.value;
      out[key] = val ? String(val.html ?? "") : "";
      cursor.continue();
    };

    req.onerror = () => reject(req.error || new Error("idbDumpAllNotes failed"));
  });
}

async function idbDumpAllMeta() {
  const db = await openNotesDB();
  const out = {};

  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_DB.storeMeta, "readonly");
    const store = tx.objectStore(NOTES_DB.storeMeta);
    const req = store.openCursor();

    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve(out);

      const key = String(cursor.key || "");
      const val = cursor.value;
      out[key] = val ? (val.meta ?? {}) : {};
      cursor.continue();
    };

    req.onerror = () => reject(req.error || new Error("idbDumpAllMeta failed"));
  });
}

// legacy localStorage（只讀）
let legacyLoaded = false;
let legacyNotesObj = {};
let legacyMetaObj = {};
// 備份功能 buildNotesRecordsBackupPayload 會讀這兩個
let __legacyNotesObj;
let __legacyMetaObj;

function loadLegacyOnce() {
  if (legacyLoaded) return;
  legacyLoaded = true;

  let rawNotes = null;
  let rawMeta = null;

  try { rawNotes = localStorage.getItem(STORAGE.notes); } catch {}
  try { rawMeta = localStorage.getItem(STORAGE.notesMeta); } catch {}

  try { legacyNotesObj = rawNotes ? (JSON.parse(rawNotes) || {}) : {}; } catch { legacyNotesObj = {}; }
  try { legacyMetaObj = rawMeta ? (JSON.parse(rawMeta) || {}) : {}; } catch { legacyMetaObj = {}; }
}
// 舊名稱，保留給舊的呼叫
function __loadLegacyOnce() {
  loadLegacyOnce();
  __legacyNotesObj = legacyNotesObj;
  __legacyMetaObj = legacyMetaObj;
}


function isEffectivelyEmptyNoteHtml(html) {
  const s = String(html ?? "").trim();
  if (!s) return true;

  // 把「預設骨架」也當成空白（避免用骨架覆蓋真筆記）
  try {
    const skeleton = String(defaultNoteHTML({})).trim();
    if (s.replace(/\s+/g, "") === skeleton.replace(/\s+/g, "")) return true;
  } catch {}

  return false;
}


async function getStoredNoteHtmlNoWrite(k) {
  // 1) IDB
  try {
    const v = await idbGetNoteHtml(k);
    if (typeof v === "string" && v.trim().length) return v;
  } catch {}

  // 2) legacy localStorage（只讀）
  loadLegacyOnce();
  const legacy = legacyNotesObj && Object.prototype.hasOwnProperty.call(legacyNotesObj, k) ? legacyNotesObj[k] : null;
  if (typeof legacy === "string" && legacy.trim().length) return legacy;

  return "";
}

async function getStoredNoteMetaNoWrite(k) {
  // 1) IDB
  try {
    const v = await idbGetNoteMeta(k);
    if (v && typeof v === "object") return v;
  } catch {}

  // 2) legacy localStorage（只讀）
  loadLegacyOnce();
  const legacy = legacyMetaObj && Object.prototype.hasOwnProperty.call(legacyMetaObj, k) ? legacyMetaObj[k] : null;
  if (legacy && typeof legacy === "object") return legacy;

  return null;
}

async function copyLegacyToIdbIfMissing(k) {
  // 如果 IDB 已有，就不動
  try {
    const cur = await idbGetNoteHtml(k);
    if (typeof cur === "string" && cur.trim().length) return;
  } catch {}

  // 沒有才從 legacy 讀，讀到才寫進 IDB（只 copy，不改 legacy）
  loadLegacyOnce();

  const legacyHtml = legacyNotesObj && Object.prototype.hasOwnProperty.call(legacyNotesObj, k) ? legacyNotesObj[k] : null;
  if (typeof legacyHtml === "string" && legacyHtml.trim().length) {
    try { await idbPutNoteHtml(k, legacyHtml); } catch {}
  }

  const legacyMeta = legacyMetaObj && Object.prototype.hasOwnProperty.call(legacyMetaObj, k) ? legacyMetaObj[k] : null;
  if (legacyMeta && typeof legacyMeta === "object") {
    try { await idbPutNoteMeta(k, legacyMeta); } catch {}
  }
}

/* 一次性遷移：把舊 notes/notesMeta 複製到 v2（不刪舊資料） */
;(function migrateNotesOnce() {
  try {
    if (localStorage.getItem(STORAGE.migrated) === "true") return;
  } catch (e) {
    return;
  }

  let v2NotesRaw = null, v2MetaRaw = null;
  let legacyNotesRaw = null, legacyMetaRaw = null;

  try {
    v2NotesRaw = localStorage.getItem(STORAGE.notes); // notes_v2
    v2MetaRaw = localStorage.getItem(STORAGE.notesMeta); // notesMeta_v2
    legacyNotesRaw = localStorage.getItem("notes"); // 舊 key
    legacyMetaRaw = localStorage.getItem("notesMeta"); // 舊 key
  } catch (e) {}

  const hasV2Notes = !!(v2NotesRaw && v2NotesRaw.trim().length);
  const hasV2Meta = !!(v2MetaRaw && v2MetaRaw.trim().length);

  try {
    if (!hasV2Notes && legacyNotesRaw && legacyNotesRaw.trim().length) {
      localStorage.setItem(STORAGE.notes, legacyNotesRaw);
    }
    if (!hasV2Meta && legacyMetaRaw && legacyMetaRaw.trim().length) {
      localStorage.setItem(STORAGE.notesMeta, legacyMetaRaw);
    }
  } catch (e) {}

  try {
    localStorage.setItem(STORAGE.migrated, "true");
  } catch (e) {}
})();


/* 路徑工具：安全拼接（避免多重斜線） */
function pathJoin(...parts){
  return parts
    .filter(Boolean)
    .map((s,i)=> i===0 ? String(s).replace(/\/+$/,'') : String(s).replace(/^\/+/,''))
    .join('/');
}

/* 解析題目 JSON 的 image 欄位：若是相對檔名，補上 data/圖片/ 前綴 */
function resolveImage(src){
  if(!src) return "";
  let s = String(src).trim();

  // 外部網址直接用
  if (/^https?:\/\//i.test(s)) return s;

  // 去掉前綴 "./" 或 "/"，統一路徑
  s = s.replace(/^\.\//, "").replace(/^\/+/, "");

  // 已經帶 data/ 前綴就直接回傳
  if (s.startsWith("data/")) return s;

  // "圖片/xxx.png"、"新的圖片/xxx.png" 或 "./圖片/xxx.png"
  if (s.startsWith("圖片/")) {
    return pathJoin(CONFIG.basePath, s); // -> data/圖片/xxx.png
  }
  if (s.startsWith("新的圖片/")) {
    return pathJoin(CONFIG.basePath, CONFIG.dirs.images, s.slice("新的圖片/".length));
  }

  // 否則視為單純檔名：補成 data/圖片/檔名
  return pathJoin(CONFIG.basePath, CONFIG.dirs.images, s);
}

// 根據目前題目資料，把「第二張以後的圖片」渲染到 #question-images
function renderQuestionImagesFromState(qFromParam) {
  if (!questionImagesContainer) return;

  // 一律先清空，確保舊圖片不殘留
  questionImagesContainer.innerHTML = "";

  // 如果有從外面傳進來的題目，就直接用
  let q = qFromParam;

  // 沒有傳進來的話，才回退用目前的 list + state.index
  if (!q) {
    const list = (state.visibleQuestions && state.visibleQuestions.length)
      ? state.visibleQuestions
      : state.questions;

    if (!list || !list.length) return;

    const idx = Math.min(Math.max(state.index, 0), list.length - 1);
    q = list[idx];
  }

  if (!q) return;

  const images = Array.isArray(q.images) ? q.images : null;

  // 沒有 images 或只有一張，就不在多圖區塊畫東西
  if (!images || images.length <= 1) {
    return;
  }

  // 第一張交給主圖 qImg，這裡只畫第 2 張之後
  const extraImages = images.slice(1);

  extraImages.forEach(src => {
    const url = resolveImage(src);
    if (!url) return;
    const img = document.createElement("img");
    img.src = url;
    img.alt = q.text ? String(q.text).slice(0, 40) : "question image";
    questionImagesContainer.appendChild(img);
  });
}


/* DOM */
const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);
const toolbar = document.querySelector(".toolbar");
const yearSel = $("#yearSel");
const roundSel = $("#roundSel");
const subjectSel = $("#subjectSel");
const searchInput = $("#questionSearch"); // 題目搜尋輸入框
const questionImagesContainer = document.getElementById("question-images");
const searchCache = {}; // 記憶體快取
const searchCachePending = {}; // 避免同一卷重複同時載入
const answersCache = {};
const answersCachePending = {};

const SEARCH_CACHE_VERSION = "2026-11-24-v1";
const SEARCH_DB = {
  name: "ntuvm-question-cache-db",
  version: 1,
  store: "scopes"
};

let __searchDbPromise = null;
let __searchWarmStarted = false;

const APP_BOOT_CACHE_BUSTER = String(Date.now());
let __didBootFreshScopeCheck = false;

function getScopeFetchPolicyOncePerVisit() {
  if (!__didBootFreshScopeCheck) {
    __didBootFreshScopeCheck = true;
    return {
      bust: `?v=${APP_BOOT_CACHE_BUSTER}`,
      cache: "reload"
    };
  }

  return {
    bust: "",
    cache: "default"
  };
}


function openSearchDB() {
  if (__searchDbPromise) return __searchDbPromise;

  __searchDbPromise = new Promise((resolve, reject) => {
    try {
      if (!("indexedDB" in window)) {
        reject(new Error("此瀏覽器不支援 IndexedDB"));
        return;
      }

      const req = indexedDB.open(SEARCH_DB.name, SEARCH_DB.version);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SEARCH_DB.store)) {
          db.createObjectStore(SEARCH_DB.store, { keyPath: "k" });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("openSearchDB failed"));
    } catch (e) {
      reject(e);
    }
  });

  return __searchDbPromise;
}

function makeScopeCacheKey(subj, year, roundLabel) {
  return `${String(subj || "").trim()}|${String(year || "").trim()}|${String(roundLabel || "").trim()}`;
}

function buildQuestionSearchBlob(q) {
  const parts = [];
  if (q && q.text) parts.push(String(q.text));
  if (q && q.options && typeof q.options === "object") {
    for (const val of Object.values(q.options)) {
      parts.push(String(val || ""));
    }
  }
  return parts.join("\n").toLowerCase();
}

function normalizeQuestionsForSearch(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.map((q, idx) => {
    const normalized = {
      ...q,
      id: q && q.id != null ? q.id : idx + 1
    };
    normalized.__searchBlob = buildQuestionSearchBlob(normalized);
    return normalized;
  });
}

async function idbGetScopeQuestions(k) {
  const db = await openSearchDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_DB.store, "readonly");
    const store = tx.objectStore(SEARCH_DB.store);
    const req = store.get(String(k));

    req.onsuccess = () => {
      const rec = req.result;
      if (!rec) {
        resolve(null);
        return;
      }
      if (rec.v !== SEARCH_CACHE_VERSION) {
        resolve(null);
        return;
      }
      resolve(Array.isArray(rec.questions) ? rec.questions : []);
    };

    req.onerror = () => reject(req.error || new Error("idbGetScopeQuestions failed"));
  });
}

// 讀整筆快取紀錄（含 sha / sig，用來判斷詳解有沒有更新）
async function idbGetScopeRecord(k) {
  const db = await openSearchDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_DB.store, "readonly");
    const store = tx.objectStore(SEARCH_DB.store);
    const req = store.get(String(k));
    req.onsuccess = () => {
      const rec = req.result;
      if (!rec || rec.v !== SEARCH_CACHE_VERSION) { resolve(null); return; }
      resolve(rec);
    };
    req.onerror = () => reject(req.error || new Error("idbGetScopeRecord failed"));
  });
}

async function idbPutScopeQuestions(k, questions, meta = {}) {
  const db = await openSearchDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(SEARCH_DB.store, "readwrite");
    const store = tx.objectStore(SEARCH_DB.store);

    store.put({
      k: String(k),
      v: SEARCH_CACHE_VERSION,
      questions: Array.isArray(questions) ? questions : [],
      sha: meta && meta.sha ? String(meta.sha) : "",
      sig: meta && meta.sig ? String(meta.sig) : "",
      updatedAt: Date.now()
    });

    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error || new Error("idbPutScopeQuestions failed"));
    tx.onabort = () => reject(tx.error || new Error("idbPutScopeQuestions aborted"));
  });
}

function canUseSearchScope(subj, year, roundLabel) {
  if (!subj || !year || !roundLabel) return false;
  const yearNum = Number(year);
  if (roundLabel === "第二次" && Number.isFinite(yearNum) && yearNum >= 110) {
    return false;
  }
  return true;
}

function buildAllSearchScopes() {
  if (!subjectSel || !yearSel || !roundSel) return [];

  const subjects = Array.from(subjectSel.options || [])
    .map(o => String(o.value || "").trim())
    .filter(Boolean);

  const years = Array.from(yearSel.options || [])
    .map(o => String(o.value || "").trim())
    .filter(Boolean);

  const rounds = Array.from(roundSel.options || [])
    .map(o => String(o.textContent || o.value || "").trim())
    .filter(Boolean);

  const scopes = [];
  for (const subj of subjects) {
    for (const year of years) {
      for (const roundLabel of rounds) {
        if (!canUseSearchScope(subj, year, roundLabel)) continue;
        scopes.push({ subj, year, roundLabel });
      }
    }
  }

  return scopes;
}

function waitMs(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function runWhenBrowserIdle(task) {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(() => {
      Promise.resolve().then(task).catch(err => {
        console.warn("[search] idle task failed:", err);
      });
    }, { timeout: 1500 });
  } else {
    setTimeout(() => {
      Promise.resolve().then(task).catch(err => {
        console.warn("[search] timeout task failed:", err);
      });
    }, 300);
  }
}

async function warmSearchCacheInBackground() {
  if (__searchWarmStarted) return;
  __searchWarmStarted = true;

  const scopes = buildAllSearchScopes();
  for (const s of scopes) {
    try {
      await loadQuestionsForScope(s.subj, s.year, s.roundLabel);
    } catch (e) {
      console.warn("[search] background warmup failed:", s, e);
    }
    await waitMs(20);
  }
}

// 詳解／題目資料更新檢查
// 流程：檢查有無更新 → 更新詳解 (xx%) → 已是最新
// 1) 先用 GitHub API 取得 data/題目 各檔案的 git sha（一次請求，ETag 304 不扣額度）
// 2) 跟 IndexedDB 存的 sha 比對，不同或沒有才重新下載
// 3) API 不能用（非 github.io 或額度用完）時，改用 HEAD 比對 ETag / Last-Modified / 大小
// 網址不是 xxx.github.io/repo/ 的話，在這裡填 owner / repo
const DATA_UPDATE_REPO = { owner: "", repo: "", ref: "" };
const DATA_UPDATE_API_CACHE_KEY = "ntuvm_data_update_api_cache_v1";

const dataUpdateStatus = { kind: "idle", text: "" };
let __dataUpdateRunning = null;
let __dataUpdateRetryTimer = null;
let __dataUpdateRetryCount = 0;

function setDataUpdateStatus(kind, text) {
  dataUpdateStatus.kind = kind;
  dataUpdateStatus.text = text;
  renderDataUpdateStatus();
}

function renderDataUpdateStatus() {
  const el = document.getElementById("nss-update");
  if (!el) return;
  el.textContent = dataUpdateStatus.text || "";
  el.style.display = dataUpdateStatus.text ? "" : "none";
  el.dataset.kind = dataUpdateStatus.kind;
  const colors = {
    checking: "var(--muted, #aaa)",
    updating: "var(--accent, #2f74ff)",
    latest: "#22a06b",
    warn: "#ffb020",
    error: "#ff6b6b"
  };
  el.style.color = colors[dataUpdateStatus.kind] || "var(--muted, #aaa)";
  el.title = (dataUpdateStatus.kind === "checking" || dataUpdateStatus.kind === "updating")
    ? "" : "點一下重新檢查更新";
}

async function computeGitBlobSha(buf) {
  try {
    if (!(window.crypto && crypto.subtle && crypto.subtle.digest)) return "";
    const bytes = new Uint8Array(buf);
    const header = new TextEncoder().encode(`blob ${bytes.byteLength}\0`);
    const all = new Uint8Array(header.byteLength + bytes.byteLength);
    all.set(header, 0);
    all.set(bytes, header.byteLength);
    const digest = await crypto.subtle.digest("SHA-1", all);
    return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
}

function makeHttpSignature(res) {
  try {
    const h = res && res.headers;
    if (!h) return "";
    const etag = h.get("etag") || "";
    const lm = h.get("last-modified") || "";
    if (!etag && !lm) return "";
    return `${etag}|${lm}`;
  } catch {
    return "";
  }
}

function questionFileNameForScope(subj, year, roundLabel) {
  const p = subjectPrefix(subj);
  const r = (roundLabel === "第一次") ? "1" : "2";
  return `${p}${year}_${r}.json`;
}

function getDataUpdateRepoInfo() {
  if (DATA_UPDATE_REPO.owner && DATA_UPDATE_REPO.repo) return { ...DATA_UPDATE_REPO };
  const host = String(location.hostname || "");
  const m = host.match(/^([^.]+)\.github\.io$/i);
  if (!m) return null;
  const seg = String(location.pathname || "/").split("/").filter(Boolean)[0];
  const repo = seg && !/\.html?$/i.test(seg) ? decodeURIComponent(seg) : `${m[1]}.github.io`;
  return { owner: m[1], repo, ref: "" };
}

// 回傳 { 檔名: sha }；失敗回 null
async function fetchRemoteQuestionShas() {
  const info = getDataUpdateRepoInfo();
  if (!info) return null;

  const dirPath = String(CONFIG.basePath || "./data").replace(/^\.\//, "").replace(/\/+$/, "");
  const path = [dirPath, CONFIG.dirs.questions].filter(Boolean).map(encodeURIComponent).join("/");
  let url = `https://api.github.com/repos/${encodeURIComponent(info.owner)}/${encodeURIComponent(info.repo)}/contents/${path}`;
  if (info.ref) url += `?ref=${encodeURIComponent(info.ref)}`;

  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(DATA_UPDATE_API_CACHE_KEY) || "null"); } catch {}
  if (cached && cached.url !== url) cached = null;

  const headers = { Accept: "application/vnd.github+json" };
  if (cached && cached.etag) headers["If-None-Match"] = cached.etag;

  try {
    const res = await fetch(url, { headers, cache: "no-store" });
    if (res.status === 304 && cached && cached.map) return cached.map;
    if (!res.ok) return null;
    const list = await res.json();
    if (!Array.isArray(list)) return null;
    const map = {};
    for (const item of list) {
      if (item && item.type === "file" && item.name && item.sha) map[item.name] = item.sha;
    }
    try {
      localStorage.setItem(DATA_UPDATE_API_CACHE_KEY, JSON.stringify({
        url, etag: res.headers.get("etag") || "", map, at: Date.now()
      }));
    } catch {}
    return map;
  } catch (e) {
    console.warn("[data-update] GitHub API 檢查失敗，改用 HEAD：", e);
    return null;
  }
}

async function headQuestionSignature(subj, year, roundLabel) {
  const qName = questionFileNameForScope(subj, year, roundLabel);
  const qURL = pathJoin(CONFIG.basePath, CONFIG.dirs.questions, qName);
  try {
    const res = await fetch(`${qURL}?v=${Date.now()}`, { method: "HEAD", cache: "no-store" });
    if (!res.ok) return { missing: res.status === 404, sig: "" };
    return { missing: false, sig: makeHttpSignature(res) };
  } catch {
    return { missing: false, sig: "", failed: true };
  }
}

async function runWithConcurrency(items, limit, worker) {
  let i = 0;
  const runners = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
}

function invalidateScopeMemoryCache(subj, year, roundLabel) {
  try {
    if (typeof scopeQuestionsCache !== "undefined") scopeQuestionsCache.delete(makeScopeKey(subj, year, roundLabel));
    if (typeof scopeQuestionsPromiseCache !== "undefined") scopeQuestionsPromiseCache.delete(makeScopeKey(subj, year, roundLabel));
  } catch {}
}

async function checkDataUpdates(opts = {}) {
  if (__dataUpdateRunning) return __dataUpdateRunning;

  __dataUpdateRunning = (async () => {
    if (__dataUpdateRetryTimer) { clearTimeout(__dataUpdateRetryTimer); __dataUpdateRetryTimer = null; }

    if (navigator.onLine === false) {
      setDataUpdateStatus("warn", "離線中，使用已下載的資料");
      return { offline: true };
    }

    setDataUpdateStatus("checking", "檢查有無更新中…");

    const scopes = buildAllSearchScopes();
    if (!scopes.length) {
      setDataUpdateStatus("latest", "資料已經是最新");
      return { changed: 0 };
    }

    const remote = await fetchRemoteQuestionShas();
    const toUpdate = [];
    let checked = 0;
    let headFailed = 0;

    await runWithConcurrency(scopes, 6, async (s) => {
      const key = makeScopeCacheKey(s.subj, s.year, s.roundLabel);
      let rec = null;
      try { rec = await idbGetScopeRecord(key); } catch {}

      if (remote) {
        const name = questionFileNameForScope(s.subj, s.year, s.roundLabel);
        const remoteSha = remote[name];
        if (!remoteSha) {
          // GitHub 上沒有這個檔（例如還沒出的卷）
        } else if (!rec || !rec.sha || rec.sha !== remoteSha) {
          toUpdate.push({ ...s, remoteSha });
        }
      } else {
        const h = await headQuestionSignature(s.subj, s.year, s.roundLabel);
        if (h.failed) headFailed++;
        if (!h.missing && !h.failed && (!rec || !h.sig || rec.sig !== h.sig)) {
          toUpdate.push({ ...s, remoteSig: h.sig });
        }
        checked++;
        if (scopes.length > 10) {
          setDataUpdateStatus("checking", `檢查有無更新中… (${Math.round(checked / scopes.length * 100)}%)`);
        }
      }
    });

    if (!remote && headFailed === scopes.length) {
      setDataUpdateStatus("warn", "無法連線檢查更新，使用已下載的資料");
      return { failed: true };
    }

    if (!toUpdate.length) {
      setDataUpdateStatus("latest", "資料已經是最新");
      __dataUpdateRetryCount = 0;
      return { changed: 0 };
    }

    let done = 0;
    let failed = 0;
    let notDeployedYet = 0;
    setDataUpdateStatus("updating", "更新詳解中 (0%)");

    await runWithConcurrency(toUpdate, 4, async (s) => {
      try {
        await loadQuestionsForScope(s.subj, s.year, s.roundLabel, { forceRefresh: true });
        invalidateScopeMemoryCache(s.subj, s.year, s.roundLabel);
        if (s.remoteSha) {
          const rec = await idbGetScopeRecord(makeScopeCacheKey(s.subj, s.year, s.roundLabel)).catch(() => null);
          // GitHub 已更新但 Pages 還在部署，拿到的仍是舊檔
          if (rec && rec.sha && rec.sha !== s.remoteSha) notDeployedYet++;
        }
      } catch (e) {
        failed++;
        console.warn("[data-update] 更新失敗：", s, e);
      }
      done++;
      setDataUpdateStatus("updating", `更新詳解中 (${Math.round(done / toUpdate.length * 100)}%)`);
    });

    if (failed) {
      setDataUpdateStatus("error", `有 ${failed} 卷更新失敗，點一下重試`);
    } else if (notDeployedYet) {
      setDataUpdateStatus("warn", "網站還在部署新版詳解，稍後自動再檢查");
      if (__dataUpdateRetryCount < 5) {
        __dataUpdateRetryCount++;
        __dataUpdateRetryTimer = setTimeout(() => checkDataUpdates(), 60000);
      }
    } else {
      setDataUpdateStatus("latest", "資料已經是最新");
      __dataUpdateRetryCount = 0;
    }
    return { changed: toUpdate.length, failed, notDeployedYet };
  })();

  try {
    return await __dataUpdateRunning;
  } catch (e) {
    console.warn("[data-update] 檢查更新錯誤：", e);
    setDataUpdateStatus("error", "檢查更新失敗，點一下重試");
    return { error: e };
  } finally {
    __dataUpdateRunning = null;
  }
}

window.addEventListener("online", () => {
  if (dataUpdateStatus.kind === "warn" || dataUpdateStatus.kind === "error") checkDataUpdates();
});

function startBackgroundSearchWarmup(retry = 0) {
  if (!subjectSel || !yearSel || !roundSel) return;

  const ready =
    subjectSel.options && subjectSel.options.length &&
    yearSel.options && yearSel.options.length &&
    roundSel.options && roundSel.options.length;

  if (!ready) {
    if (retry < 30) {
      setTimeout(() => startBackgroundSearchWarmup(retry + 1), 500);
    }
    return;
  }

  runWhenBrowserIdle(async () => {
    // 先下載有更新的卷，再補齊還沒快取的卷
    try { await checkDataUpdates(); } catch (e) { console.warn("[data-update]", e); }
    await warmSearchCacheInBackground();
  });
}

// 110 年（含）之後沒有第二次：鎖定「第一次」並隱藏「第二次」
function updateRoundOptionsByYear() {
  if (!yearSel || !roundSel) return;

  const yearNum = Number(yearSel.value);
  const options = Array.from(roundSel.options || []);

  // 找出「第二次」選項（value 可能是 2 或「第二次」）
  const secondOpt = options.find(o => {
    const text = (o.textContent || "").trim();
    const val = (o.value || "").trim();
    return text === "第二次" || text === "第二"
      || val === "第二次" || val === "第二" || val === "2";
  });

  if (!secondOpt) return;

  if (Number.isFinite(yearNum) && yearNum >= 110) {
    // 110 年（含）以後：隱藏＆停用第二次
    secondOpt.disabled = true;
    secondOpt.style.display = "none";

    // 如果現在剛好選在第二次，就自動切回第一個可用的選項
    if (roundSel.value === secondOpt.value) {
      const firstOpt = options.find(o => !o.disabled);
      if (firstOpt) {
        roundSel.value = firstOpt.value;
      }
    }
  } else {
    // 109 年（含）以前：恢復顯示第二次
    secondOpt.disabled = false;
    secondOpt.style.display = "";
  }
}

// 綁定年份變更事件 ＋ 載入頁面時先跑一次
if (yearSel) {
  yearSel.addEventListener("change", updateRoundOptionsByYear);
  updateRoundOptionsByYear();
}


let isGlobalSearchMode = false;     // 是否正在顯示搜尋結果列表
let globalSearchResults = [];       // [{subj, year, roundLabel, qid}, ...]
let globalSearchIndex = -1;         // 目前在搜尋結果中的第幾筆（0-based）

// 依「科目 / 年份 / 梯次」載入題目（搜尋用，有快取）
async function loadQuestionsForScope(subj, year, roundLabel, opts = {}) {
  if (!subj || !year || !roundLabel) return [];

  const yearNum = Number(year);
  if (roundLabel === "第二次" && Number.isFinite(yearNum) && yearNum >= 110) {
    return [];
  }

  const cacheKey = makeScopeCacheKey(subj, year, roundLabel);
  const forceRefresh = !!opts.forceRefresh;

  if (!forceRefresh && searchCache[cacheKey]) {
    return searchCache[cacheKey];
  }

  if (searchCachePending[cacheKey]) {
    return searchCachePending[cacheKey];
  }

  searchCachePending[cacheKey] = (async () => {
    if (!forceRefresh) {
      try {
        const cached = await idbGetScopeQuestions(cacheKey);
        if (Array.isArray(cached)) {
          searchCache[cacheKey] = cached;
          return cached;
        }
      } catch (e) {
        console.warn("[search] 讀取 IndexedDB 快取失敗：", cacheKey, e);
      }
    }

    const p = subjectPrefix(subj);
    const r = (roundLabel === "第一次") ? "1" : "2";
    const qName = `${p}${year}_${r}.json`;
    const qURL = pathJoin(CONFIG.basePath, CONFIG.dirs.questions, qName);

    try {
      const fetchURL = forceRefresh ? `${qURL}?v=${Date.now()}` : qURL;
      const res = await fetch(fetchURL, { cache: forceRefresh ? "no-store" : "force-cache" });
      if (!res.ok) {
        console.warn("[search] 無法載入題目檔：", qName, res.status);
        if (forceRefresh) throw new Error(`HTTP ${res.status}`);
        searchCache[cacheKey] = [];
        return [];
      }

      // 算 git blob sha，跟 GitHub 上的檔案 sha 比對，判斷詳解是否更新
      const buf = await res.arrayBuffer();
      const sha = await computeGitBlobSha(buf);
      const sig = makeHttpSignature(res);
      const arr = JSON.parse(new TextDecoder("utf-8").decode(buf));
      if (!Array.isArray(arr)) {
        console.warn("[search] 題目檔格式不是陣列：", qName);
        searchCache[cacheKey] = [];
        return [];
      }

      const normalized = normalizeQuestionsForSearch(arr);
      searchCache[cacheKey] = normalized;

      try {
        await idbPutScopeQuestions(cacheKey, normalized, { sha, sig });
      } catch (e) {
        console.warn("[search] 寫入 IndexedDB 快取失敗：", cacheKey, e);
      }

      return normalized;
    } catch (e) {
      console.error("[search] 載入題目檔錯誤：", qName, e);
      if (forceRefresh) throw e; // 強制更新失敗時保留舊快取
      searchCache[cacheKey] = [];
      return [];
    }
  })();

  try {
    return await searchCachePending[cacheKey];
  } finally {
    delete searchCachePending[cacheKey];
  }
}

async function loadAnswersForScope(subj, year, roundLabel, opts = {}) {
  if (!subj || !year || !roundLabel) return {};

  const yearNum = Number(year);
  if (roundLabel === "第二次" && Number.isFinite(yearNum) && yearNum >= 110) {
    return {};
  }

  const cacheKey = makeScopeCacheKey(subj, year, roundLabel);
  const forceRefresh = !!opts.forceRefresh;

  if (!forceRefresh && answersCache[cacheKey]) {
    return answersCache[cacheKey];
  }

  if (answersCachePending[cacheKey]) {
    return answersCachePending[cacheKey];
  }

  answersCachePending[cacheKey] = (async () => {
    const p = subjectPrefix(subj);
    const r = (roundLabel === "第一次") ? "1" : "2";
    const aName = `${p}w${year}_${r}.json`;
    const aURL = pathJoin(CONFIG.basePath, CONFIG.dirs.answers, aName);

    try {
      const res = await fetch(aURL, {
        cache: forceRefresh ? "reload" : "force-cache"
      });

      if (!res.ok) {
        console.warn("[search] 無法載入答案檔：", aName, res.status);
        answersCache[cacheKey] = {};
        return {};
      }

      const obj = await res.json();
      if (!obj || typeof obj !== "object") {
        console.warn("[search] 答案檔格式不是物件：", aName);
        answersCache[cacheKey] = {};
        return {};
      }

      answersCache[cacheKey] = obj;
      return obj;
    } catch (e) {
      console.error("[search] 載入答案檔錯誤：", aName, e);
      answersCache[cacheKey] = {};
      return {};
    } finally {
      delete answersCachePending[cacheKey];
    }
  })();

  return await answersCachePending[cacheKey];
}


// 我的動物 DOM / 面板

// 左欄那顆「打開牧場」按鈕
const btnOpenPets = document.getElementById('btn-open-pets');
// 遊戲入口只在 ?dev=8 時出現
(function limitGameEntranceToDev8() {
  try {
    const usp = new URLSearchParams(location.search);
    const isDev8 = usp.get('dev') === '8';

    if (!isDev8) {
      // 連標題一起隱藏
      const petsGroup = document.getElementById('pets-launch-group');
      if (petsGroup) {
        petsGroup.style.display = 'none';
      }
    }
  } catch (e) {
    // 網址解析失敗也隱藏
    const petsGroup = document.getElementById('pets-launch-group');
    if (petsGroup) {
      petsGroup.style.display = 'none';
    }
  }
})();

// 牧場面板節點，打開面板時才指定
let petPanelMask = null;
let petPanelCard = null;

let petAvatarEl = null;
let petNameEl = null;
let petBCSEl = null;
let petHeartsEl = null;
let petStatusLabelEl = null;

let btnFeedPet = null;
let btnWaterPet = null;
let btnRenamePet = null;
let btnResetPet = null;
let btnAdoptPet = null;
let petWaterEl = null;
// 我的動物：初次設定狀態判斷

function anyPetHasName() {
  return ['dog', 'cat', 'cow'].some(k => {
    const p = petState[k];
    return p && typeof p.name === 'string' && p.name.trim();
  });
}

function isPetNamed(petKey) {
  const p = petState[petKey];
  return !!(p && typeof p.name === 'string' && p.name.trim());
}


const bSubj = $("#bSubj"), bYear = $("#bYear"), bRound = $("#bRound");
const showAns = $("#showAns");
const btnToggleAns = $("#btnToggleAns");

const qNum = $("#qNum"), qText = $("#qText"), qImg = $("#qImg"), qOpts = $("#qOpts");
const qExplain = $("#qExplain");   // 詳解容器
const qExplainWrap = $("#qExplainWrap");
const qExplainHead = $("#qExplainHead");
const btnToggleExplain = $("#btnToggleExplain");
const qList = $("#qList");

// 全卷搜尋結果列表（含「+」加入群組按鈕）
function renderGlobalSearchList(results) {
  if (!qList) return;

  isGlobalSearchMode = true;
  qList.innerHTML = "";

  // 沒有結果的情況
  if (!results.length) {
    const empty = document.createElement("div");
    empty.className = "q-item";
    empty.textContent = "找不到符合關鍵字的題目。";
    qList.appendChild(empty);
    return;
  }

  results.forEach((hit, idx) => {
    const item = document.createElement("div");
    item.className = "q-item";

    // 讓整個 item 排成「左文字 / 右按鈕」
    item.style.display = "flex";
    item.style.alignItems = "center";
    item.style.justifyContent = "space-between";
    item.style.gap = "8px";

    // 左邊 label：科目 / 年 / 次 / 題號
    const label = document.createElement("span");
    label.style.flex = "1";

    const subjLabel = hit.subj || "";
    const yearLabel = hit.year || "";
    const roundLabel = hit.roundLabel || "";
    const idLabel = hit.qid != null ? String(hit.qid) : "";

    const parts = [];
    if (subjLabel) parts.push(subjLabel);
    if (yearLabel) parts.push(yearLabel);
    if (roundLabel) parts.push(roundLabel);
    if (idLabel) parts.push(idLabel);

    label.textContent = parts.join(" / ");

    // 點整列（或左邊文字）＝跳到該題
    item.addEventListener("click", async () => {
      // 更新 active 樣式
      const children = Array.from(qList.children);
      children.forEach(el => el.classList.remove("active"));
      item.classList.add("active");
      globalSearchIndex = idx;

      if (typeof jumpToSearchHit === "function") {
        try {
          await jumpToSearchHit(hit);
        } catch (e) {
          console.error("jumpToSearchHit failed in search list", e);
        }
      }
    });

    item.appendChild(label);

    // 右邊「+」按鈕：加入群組
    const btn = document.createElement("button");
    btn.textContent = "+";
    btn.title = "加入群組";

    // 跟 renderList 的按鈕同樣式
    btn.style.minWidth = "32px";
    btn.style.height = "28px";
    btn.style.borderRadius = "9999px";
    btn.style.border = "1px solid var(--border)";
    btn.style.background = "var(--pill)";
    btn.style.color = "var(--fg)";
    btn.style.cursor = "pointer";
    btn.style.fontSize = "16px";
    btn.style.flexShrink = "0";

    btn.addEventListener("click", async (e) => {
      e.stopPropagation(); // 不要觸發外層 item 的 click

      // 先確保 scope / 題目切到這個 hit
      if (typeof jumpToSearchHit === "function") {
        try {
          await jumpToSearchHit(hit);
        } catch (err) {
          console.error("jumpToSearchHit failed before openAddToGroupDialog", err);
        }
      }

      const qid = hit.qid != null ? String(hit.qid) : null;
      if (!qid) return;

      if (typeof openAddToGroupDialog === "function") {
        openAddToGroupDialog(qid);
      }
    });

    item.appendChild(btn);

    // 初始 active 樣式：第一筆
    if (idx === globalSearchIndex) {
      item.classList.add("active");
    }

    qList.appendChild(item);
  });
}

let jumpSearchLocked = false;

// 點搜尋結果：切到該卷並跳到那一題
async function jumpToSearchHit(hit) {
  if (jumpSearchLocked) return;
  if (!hit) return;

  jumpSearchLocked = true;

  try {
    const currentSubj = String(subjectSel?.value || "");
    const currentYear = String(yearSel?.value || "");
    const currentRoundLabel = getCurrentRoundLabelFromUI();

    const sameScope =
      currentSubj === String(hit.subj) &&
      currentYear === String(hit.year) &&
      currentRoundLabel === String(hit.roundLabel);

    let qs = [];
    let ans = {};

    if (sameScope && Array.isArray(state.questions) && state.questions.length) {
      qs = state.questions;
    } else {
      qs = await getCachedQuestionsForScope(hit.subj, hit.year, hit.roundLabel);
    }

    if (sameScope && state.answers && typeof state.answers === "object" && Object.keys(state.answers).length) {
      ans = state.answers;
    } else {
      ans = await getCachedAnswersForScope(hit.subj, hit.year, hit.roundLabel);
    }

    if (!sameScope) {
      isJumpingFromSearch = true;

      if (subjectSel) subjectSel.value = hit.subj;
      if (yearSel) yearSel.value = hit.year;
      updateRoundOptionsByYear(); // 同步隱藏／顯示「第二次」
      if (roundSel) roundSel.value = hit.roundLabel;

      state.questions = Array.isArray(qs) ? qs : [];
      state.visibleQuestions = state.questions;
      state.answers = ans && typeof ans === "object" ? ans : {};
      // scope 格式要跟 getScopeFromUI() 一致（round 是 1/2），
      // 否則筆記會存到錯的 key
      state.scope = {
        ...getScopeFromUI(),
        roundLabel: hit.roundLabel
      };
    }

    const targetId = Number(hit.qid);
    const idx = qs.findIndex(q => Number(q.id) === targetId);

    if (idx >= 0) {
      state.index = idx;
      await renderQuestion();
      highlightList();
    } else {
      console.warn("[search] 找不到目標題號：", hit);
    }
  } catch (e) {
    console.error("jumpToSearchHit error", e);
  } finally {
    isJumpingFromSearch = false;
    jumpSearchLocked = false;
  }
}


// 從搜尋結果跳題時為 true，onScopeChange 不重畫清單
let isJumpingFromSearch = false;

// 搜尋 / 卷別快取
const scopeQuestionsCache = new Map();
const scopeQuestionsPromiseCache = new Map();
const scopeAnswersCache = new Map();
const scopeAnswersPromiseCache = new Map();
let globalSearchSeq = 0;

function makeScopeKey(subj, year, roundLabel) {
  return [subj, year, roundLabel].map(v => String(v ?? "")).join("||");
}

function getCurrentRoundLabelFromUI() {
  if (!roundSel) return "";
  const opt = roundSel.selectedOptions && roundSel.selectedOptions[0];
  return String((opt?.textContent || roundSel.value || "")).trim();
}

async function getCachedQuestionsForScope(subj, year, roundLabel) {
  const key = makeScopeKey(subj, year, roundLabel);

  if (scopeQuestionsCache.has(key)) {
    return scopeQuestionsCache.get(key);
  }

  if (scopeQuestionsPromiseCache.has(key)) {
    return scopeQuestionsPromiseCache.get(key);
  }

  const p = Promise.resolve(loadQuestionsForScope(subj, year, roundLabel))
    .then((qs) => {
      const arr = Array.isArray(qs) ? qs : [];

      for (const q of arr) {
        if (!q.__searchBlob) {
          q.__searchBlob = String(buildQuestionSearchBlob(q) || "").toLowerCase();
        } else {
          q.__searchBlob = String(q.__searchBlob).toLowerCase();
        }
      }

      scopeQuestionsCache.set(key, arr);
      scopeQuestionsPromiseCache.delete(key);
      return arr;
    })
    .catch((err) => {
      scopeQuestionsPromiseCache.delete(key);
      throw err;
    });

  scopeQuestionsPromiseCache.set(key, p);
  return p;
}

async function getCachedAnswersForScope(subj, year, roundLabel) {
  const key = makeScopeKey(subj, year, roundLabel);

  if (scopeAnswersCache.has(key)) {
    return scopeAnswersCache.get(key);
  }

  if (scopeAnswersPromiseCache.has(key)) {
    return scopeAnswersPromiseCache.get(key);
  }

  const p = Promise.resolve(loadAnswersForScope(subj, year, roundLabel))
    .then((ans) => {
      const obj = ans && typeof ans === "object" ? ans : {};
      scopeAnswersCache.set(key, obj);
      scopeAnswersPromiseCache.delete(key);
      return obj;
    })
    .catch((err) => {
      scopeAnswersPromiseCache.delete(key);
      throw err;
    });

  scopeAnswersPromiseCache.set(key, p);
  return p;
}

// 全卷搜尋（同一 scope 只載一次，之後用記憶體快取）
async function searchAcrossVolumes(keyword, opts = null) {
  if (typeof removeRandomQuizMainReviewUI === "function") removeRandomQuizMainReviewUI();
  const kw = String(keyword || "").trim().toLowerCase();
  const seq = ++globalSearchSeq;

  // 空字串就回到一般模式
  if (!kw) {
    isGlobalSearchMode = false;
    globalSearchResults = [];
    globalSearchIndex = -1;
    if (typeof showAllQuestions === "function") {
      showAllQuestions();
    }
    return;
  }

  // 下拉選單還沒準備好就跳出
  if (!subjectSel || !yearSel || !roundSel) return;

  // 蒐集所有科目 / 年份 / 梯次
  const subjects = Array.from(subjectSel.options || [])
    .map(o => String(o.value || "").trim())
    .filter(Boolean);

  let years = [];
  if (opts && Array.isArray(opts.years) && opts.years.length > 0) {
    years = opts.years.map(v => String(v || "").trim()).filter(Boolean);
  } else {
    years = Array.from(yearSel.options || [])
      .map(o => String(o.value || "").trim())
      .filter(Boolean);
  }

  const rounds = Array.from(roundSel.options || [])
    .map(o => String((o.textContent || o.value || "")).trim())
    .filter(Boolean);

  // 列出所有 scope 組合
  const scopes = [];
  for (const subj of subjects) {
    for (const year of years) {
      for (const roundLabel of rounds) {
        scopes.push({ subj, year, roundLabel });
      }
    }
  }

  if (!scopes.length) return;

  const results = await Promise.all(
    scopes.map(async (scope) => {
      const qs = await getCachedQuestionsForScope(scope.subj, scope.year, scope.roundLabel);
      return { scope, qs };
    })
  );

  // 若這次搜尋已經過期，就不要覆蓋新搜尋
  if (seq !== globalSearchSeq) return;

  const hits = [];

  for (const { scope, qs } of results) {
    if (!qs || !qs.length) continue;

    for (const q of qs) {
      const haystack = String(
        q.__searchBlob || (q.__searchBlob = String(buildQuestionSearchBlob(q) || "").toLowerCase())
      ).toLowerCase();

      if (haystack.includes(kw)) {
        hits.push({
          subj: scope.subj,
          year: scope.year,
          roundLabel: scope.roundLabel,
          qid: q.id != null ? q.id : null
        });
      }
    }
  }

  if (seq !== globalSearchSeq) return;

  isGlobalSearchMode = true;
  globalSearchResults = hits;
  globalSearchIndex = hits.length ? 0 : -1;

  renderGlobalSearchList(hits);

  if (hits.length && typeof jumpToSearchHit === "function") {
    try {
      await jumpToSearchHit(hits[0]);
    } catch (e) {
      console.error("auto jump to first search result failed", e);
    }
  }
}


// 停止打字 400ms 後才跨卷搜尋
let globalSearchTimer = null;

if (searchInput) {
  searchInput.addEventListener("input", (e) => {
    const value = e.target.value || "";
    if (globalSearchTimer) clearTimeout(globalSearchTimer);
    globalSearchTimer = setTimeout(() => {
      searchAcrossVolumes(value);
    }, 700);
  });
}
startBackgroundSearchWarmup();

const prevBtn = $("#prev"), nextBtn = $("#next");
const btnExam = $("#btnExam"), btnSubmit = $("#btnSubmit"), btnClose = $("#btnClose");
const timerBadge = $("#timer"), reviewTag = $("#reviewTag");

const btnRecords = $("#btnRecords"), btnTheme = $("#btnTheme");
const btnExportNotes = $("#btnExportNotes");
const btnRandomQuiz = $("#btnRandomQuiz");
// 作者模式：用 ?dev=1 或 localStorage 控制

const AUTHOR_MODE = (()=>{
  try{
    const usp = new URLSearchParams(location.search);   // 讀網址上的 query 參數
    if (usp.get("dev") === "1") return true;            // ?dev=1 時啟用作者模式
    if (localStorage.getItem("authorMode") === "true") return true; // 或用 localStorage 開關
    
  }catch{}
  return false;
})();
// 留言管理模式：?dev=9 才能置頂／刪除留言
const COMMENT_ADMIN_MODE = false;
//const COMMENT_ADMIN_MODE = (()=>{
//  try {
//    const usp = new URLSearchParams(location.search);
//    return usp.get("dev") === "666666NTUVMAUTHORISGOD666666";
//  } catch {}
//  return false;
//})();

function bindTapClick(el, handler){
  if(!el) return;
  const fire = (e)=>{
    try{ e.preventDefault(); e.stopPropagation(); }catch{}
    handler(e);
  };
  el.addEventListener("click",    fire, {passive:false});
  el.addEventListener("touchend", fire, {passive:false});
}

/* 筆記 */
const fontSel = $("#fontSel");
const editor = $("#editor");
// 筆記下方：儲存空間狀態列（usage/quota/persistent + 備份）
function ensureNotesStorageStatusStyle() {
  if (document.getElementById("notes-storage-status-style")) return;
  const s = document.createElement("style");
  s.id = "notes-storage-status-style";
  s.textContent = `
    #notes-storage-status {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 8px;
      padding: 8px 10px;
      border: 1px solid var(--border, #333);
      border-radius: 12px;
      background: rgba(255,255,255,0.03);
      color: var(--fg, #fff);
      font-size: 12px;
      line-height: 1.2;
      flex-wrap: wrap;
    }
    #notes-storage-status .nss-left {
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
      min-width: 220px;
    }
    #notes-storage-status .nss-dot {
      width: 8px;
      height: 8px;
      border-radius: 9999px;
      background: var(--muted, #aaa);
      flex: 0 0 auto;
    }
    #notes-storage-status .nss-text {
      color: var(--muted, #aaa);
      white-space: nowrap;
    }
    #notes-storage-status .nss-update {
      white-space: nowrap;
      cursor: pointer;
      font-weight: 600;
    }
    #notes-storage-status .nss-update::before {
      content: "｜";
      color: var(--muted, #aaa);
      font-weight: 400;
      margin-right: 2px;
      margin-left: -8px;
    }
    #notes-storage-status .nss-text strong {
      color: var(--fg, #fff);
      font-weight: 700;
    }
    #notes-storage-status .nss-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      align-items: center;
      max-width: 100%;
    }
    #notes-storage-status .nss-btn {
      padding: 6px 10px;
      border-radius: 9999px;
      border: 1px solid var(--border, #444);
      background: transparent;
      color: var(--fg, #fff);
      cursor: pointer;
      font-size: 12px;
      white-space: nowrap;
    }
    #notes-storage-status .nss-btn:hover {
      border-color: var(--accent, #2f74ff);
      color: var(--accent, #2f74ff);
    }
    #notes-storage-status .nss-btn.primary {
      border-color: var(--accent, #2f74ff);
      color: var(--accent, #2f74ff);
      background: rgba(47,116,255,0.10);
    }
  `;
  document.head.appendChild(s);
}

function formatBytes(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x < 0) return "未知";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let v = x;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  const digits = i === 0 ? 0 : (i <= 2 ? 1 : 2);
  return `${v.toFixed(digits)}${units[i]}`;
}

async function getNotesImageCount() {
  try {
    if (typeof openNotesImgDB !== "function") return null;
    const db = await openNotesImgDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(NOTESIMGDB.store, "readonly");
      const store = tx.objectStore(NOTESIMGDB.store);
      const req = store.count();
      req.onsuccess = () => resolve(Number.isFinite(req.result) ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function ensureNotesStorageStatusBar() {
  ensureNotesStorageStatusStyle();
  if (!editor || !editor.parentNode) return;

  let bar = document.getElementById("notes-storage-status");
  if (bar) return;

  bar = document.createElement("div");
  bar.id = "notes-storage-status";

  const left = document.createElement("div");
  left.className = "nss-left";

  const dot = document.createElement("span");
  dot.className = "nss-dot";
  dot.id = "nss-dot";

  const text = document.createElement("span");
  text.className = "nss-text";
  text.id = "nss-text";
  text.textContent = "容量：讀取中…";

  // 詳解更新狀態
  const upd = document.createElement("span");
  upd.className = "nss-update";
  upd.id = "nss-update";
  upd.style.display = "none";
  upd.onclick = () => {
    if (typeof checkDataUpdates !== "function") return;
    if (dataUpdateStatus.kind === "checking" || dataUpdateStatus.kind === "updating") return;
    checkDataUpdates();
  };

  left.appendChild(dot);
  left.appendChild(text);
  left.appendChild(upd);

  const actions = document.createElement("div");
  actions.className = "nss-actions";

  const btnPersist = document.createElement("button");
  btnPersist.className = "nss-btn primary";
  btnPersist.id = "nss-btn-persist";
  btnPersist.textContent = "申請持久化";
  btnPersist.onclick = async () => {
    try {
      if (navigator.storage && navigator.storage.persist) {
        await navigator.storage.persist();
      } else {
        alert("此瀏覽器不支援持久化儲存 API");
      }
    } catch (e) {}
    await updateNotesStorageStatus(true);
  };

  const btnBackup = document.createElement("button");
  btnBackup.className = "nss-btn";
  btnBackup.id = "nss-btn-backup";
  btnBackup.textContent = "立刻備份";
  btnBackup.onclick = async () => {
    try {
      if (typeof buildNotesRecordsBackupPayload !== "function" || typeof downloadJsonObject !== "function") {
        alert("備份功能未就緒（找不到 buildNotesRecordsBackupPayload / downloadJsonObject）");
        return;
      }
      const payload = await buildNotesRecordsBackupPayload();
      const ts = new Date();
      const y = ts.getFullYear();
      const m = String(ts.getMonth() + 1).padStart(2, "0");
      const d = String(ts.getDate()).padStart(2, "0");
      const hh = String(ts.getHours()).padStart(2, "0");
      const mm = String(ts.getMinutes()).padStart(2, "0");
      downloadJsonObject(payload, `ntuvm-notes-records-${y}${m}${d}-${hh}${mm}.json`);
    } catch (e) {
      alert("備份失敗：請看 console");
      console.error(e);
    }
  };


  const btnOffline = document.createElement("button");
  btnOffline.className = "nss-btn";
  btnOffline.id = "nss-btn-offline";
  btnOffline.textContent = "可離線存取（會下載整個資料庫）";
  btnOffline.onclick = () => {
    if (typeof window.openOfflineDatabaseModal === "function") {
      window.openOfflineDatabaseModal();
    }
  };

  actions.appendChild(btnPersist);
  actions.appendChild(btnOffline);
  actions.appendChild(btnBackup);

  bar.appendChild(left);
  bar.appendChild(actions);

  // 插在 editor 正下方
  editor.parentNode.insertBefore(bar, editor.nextSibling);
  try { renderDataUpdateStatus(); } catch {}
  try { if (typeof window.refreshOfflineButtonLabel === "function") window.refreshOfflineButtonLabel(); } catch {}
}

async function updateNotesStorageStatus(force = false) {
  try {
    ensureNotesStorageStatusBar();
    const textEl = document.getElementById("nss-text");
    const dotEl = document.getElementById("nss-dot");
    const btnPersist = document.getElementById("nss-btn-persist");
    if (!textEl || !dotEl) return;

    if (!navigator.storage || !navigator.storage.estimate) {
      textEl.textContent = "容量：此瀏覽器不支援 estimate()";
      dotEl.style.background = "var(--muted, #aaa)";
      if (btnPersist) btnPersist.disabled = true;
      return;
    }

    const est = await navigator.storage.estimate();
    const usage = Number(est && est.usage);
    const quota = Number(est && est.quota);

    let pct = null;
    if (Number.isFinite(usage) && Number.isFinite(quota) && quota > 0) pct = usage / quota;

    let persisted = null;
    if (navigator.storage && navigator.storage.persisted) {
      try { persisted = await navigator.storage.persisted(); } catch {}
    }

    const imgCount = await getNotesImageCount();

    const parts = [];
    if (Number.isFinite(usage) && Number.isFinite(quota) && quota > 0) {
      parts.push(`已用 <strong>${formatBytes(usage)}</strong> / ${formatBytes(quota)} (${Math.round(pct * 100)}%)`);
    } else if (Number.isFinite(usage)) {
      parts.push(`已用 <strong>${formatBytes(usage)}</strong>`);
    } else {
      parts.push("容量：未知");
    }

    if (Number.isFinite(imgCount)) parts.push(`圖片 ${imgCount}`);
    if (persisted === true) parts.push("持久化：是");
    else if (persisted === false) parts.push("持久化：否");

    textEl.innerHTML = parts.join("｜");

    // 燈號：>85% 紅、>70% 黃
    if (pct != null) {
      if (pct >= 0.85) dotEl.style.background = "#c40000";
      else if (pct >= 0.70) dotEl.style.background = "#ffb020";
      else dotEl.style.background = "var(--accent, #2f74ff)";
    } else {
      dotEl.style.background = "var(--muted, #aaa)";
    }

    if (btnPersist) {
      // 已持久化就停用按鈕
      btnPersist.disabled = (persisted === true);
      btnPersist.textContent = (persisted === true) ? "已持久化" : "申請持久化";
    }

    // 避免重複設 interval
    if (!window.__nssIntervalId) {
      window.__nssIntervalId = setInterval(() => {
        updateNotesStorageStatus(false);
      }, 30000);
    }
  } catch (e) {
  }
}

// editor 存在才初始化
try {
  ensureNotesStorageStatusBar();
  updateNotesStorageStatus(true);
} catch {}


// 筆記：取得目前正在看的題目（含群組模式）
function getCurrentNoteContext() {
  // 回傳 { q, scope } ; scope = {subj, year, round}
  try {
    if (state.currentGroupId) {
      const item = state.visibleQuestions?.[state.index];
      const entry = item && item.groupEntry;
      if (entry) {
        const q = (state.questions || []).find(qq => String(qq.id) === String(entry.qid)) || null;
        const scope = {
          subj: String(entry.subj || ''),
          year: String(entry.year || ''),
          round: String(entry.round || '')
        };
        return { q, scope };
      }
    }
  } catch {}

  const list = (state.visibleQuestions && state.visibleQuestions.length) ? state.visibleQuestions : state.questions;
  const q = (list && list.length) ? list[state.index] : null;
  const sc = getScopeFromUI();
  return { q, scope: { subj: sc.subj, year: sc.year, round: sc.round } };
}

function ensureNotesImageStyle() {
  if (document.getElementById('notes-img-style')) return;

  const style = document.createElement('style');
  style.id = 'notes-img-style';
  style.textContent = `
    /* 筆記圖片不超過編輯器寬度 */
    #editor img {
      max-width: 100% !important;
      height: auto !important;
    }

    /* 用按鈕插入的圖片 */
    #editor img.note-img {
      display: block;
      margin: 8px 0;
    }
  `;
  document.head.appendChild(style);
}

// 進頁面就先套用一次，包含已存在於筆記中的圖片也會一起生效
ensureNotesImageStyle();


const bBold = $("#bBold"), bItalic = $("#bItalic"), bUnder = $("#bUnder");
const bSub = $("#bSub"), bSup = $("#bSup");
const bImg = $("#bImg"), imgNote = $("#imgNote");
// 筆記圖片存在 IndexedDB
const NOTES_IMG_DB = {
  name: "ntuvm-notes-images-db",
  version: 1,
  store: "images"
};
const NOTESIMGDB = NOTES_IMG_DB; // 舊名稱

let __notesImgDbPromise = null;

function openNotesImgDB() {
  if (__notesImgDbPromise) return __notesImgDbPromise;
  __notesImgDbPromise = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(NOTES_IMG_DB.name, NOTES_IMG_DB.version);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(NOTES_IMG_DB.store)) {
          db.createObjectStore(NOTES_IMG_DB.store, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("IndexedDB 開啟失敗"));
    } catch (e) {
      reject(e);
    }
  });
  return __notesImgDbPromise;
}

function makeNotesImgId() {
  return "nimg-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
}

async function idbPutNoteImageBlob(blob, meta = {}) {
  const db = await openNotesImgDB();
  const id = makeNotesImgId();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_IMG_DB.store, "readwrite");
    const store = tx.objectStore(NOTES_IMG_DB.store);
    store.put({
      id,
      blob,
      type: blob?.type || meta.type || "application/octet-stream",
      createdAt: Date.now(),
      meta
    });
    tx.oncomplete = () => resolve(id);
    tx.onerror = () => reject(tx.error || new Error("IndexedDB 寫入失敗"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB 寫入中止"));
  });
}

async function idbPutNoteImageBlobWithId(id, blob, meta = {}) {
  const db = await openNotesImgDB();
  const safeMeta = (meta && typeof meta === "object") ? meta : {};
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTESIMGDB.store, "readwrite");
    const store = tx.objectStore(NOTESIMGDB.store);
    store.put({
      id: String(id),
      blob,
      type: blob?.type || safeMeta.type || "application/octet-stream",
      createdAt: safeMeta.createdAt || Date.now(),
      meta: safeMeta
    });
    tx.oncomplete = () => resolve(String(id));
    tx.onerror = () => reject(tx.error || new Error("idbPutNoteImageBlobWithId failed"));
    tx.onabort = () => reject(tx.error || new Error("idbPutNoteImageBlobWithId aborted"));
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("FileReader error"));
      reader.readAsDataURL(blob);
    } catch (e) {
      reject(e);
    }
  });
}

async function dumpAllNoteImagesForBackup() {
  try {
    const db = await openNotesImgDB();
    const out = {};
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(NOTESIMGDB.store, "readonly");
      const store = tx.objectStore(NOTESIMGDB.store);
      const req = store.openCursor();
      const tasks = [];

      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) {
          Promise.all(tasks).then(() => resolve(out)).catch(reject);
          return;
        }
        const val = cursor.value;
        if (val && val.blob && val.id) {
          const id = String(val.id);
          const rec = {
            meta: val.meta || {},
            type: val.type || (val.blob.type || "application/octet-stream"),
            createdAt: val.createdAt || Date.now(),
            dataUrl: null
          };
          const p = blobToDataUrl(val.blob).then((url) => {
            rec.dataUrl = url;
            out[id] = rec;
          }).catch(() => {});
          tasks.push(p);
        }
        cursor.continue();
      };

      req.onerror = () => reject(req.error || new Error("dumpAllNoteImagesForBackup failed"));
    });
  } catch (e) {
    console.warn("dumpAllNoteImagesForBackup error:", e);
    return {};
  }
}

async function restoreNoteImagesFromBackup(imagesMap) {
  if (!imagesMap || typeof imagesMap !== "object") return;
  const ids = Object.keys(imagesMap);
  for (const id of ids) {
    const rec = imagesMap[id];
    if (!rec || !rec.dataUrl) continue;
    let blob = null;
    try {
      const resp = await fetch(rec.dataUrl);
      blob = await resp.blob();
    } catch {
      continue;
    }
    const meta = (rec.meta && typeof rec.meta === "object") ? rec.meta : {};
    meta.type = rec.type || meta.type || blob.type;
    meta.createdAt = rec.createdAt || meta.createdAt || Date.now();
    try {
      await idbPutNoteImageBlobWithId(id, blob, meta);
    } catch (e) {
      console.warn("restoreNoteImagesFromBackup failed for", id, e);
    }
  }
}


async function idbGetNoteImageBlob(id) {
  const db = await openNotesImgDB();
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(NOTES_IMG_DB.store, "readonly");
    const store = tx.objectStore(NOTES_IMG_DB.store);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result ? req.result.blob : null);
    req.onerror = () => reject(req.error || new Error("IndexedDB 讀取失敗"));
  });
}

// 存檔前把 <img data-nimg-id="..."> 改成 src：idbimg<id>
function editorHtmlWithStableImgRefs(rootEl) {
  if (!rootEl) return "";
  const clone = rootEl.cloneNode(true);
  clone.querySelectorAll("img").forEach(img => {
    const id = img.dataset?.nimgId ? String(img.dataset.nimgId) : "";
    if (id) img.setAttribute("src", "idbimg" + id);
  });
  return clone.innerHTML;
}

// 載入筆記後把 idbimg<id> 轉成 objectURL
async function hydrateIdbImagesInEditor(rootEl) {
  if (!rootEl) return;
  const imgs = Array.from(rootEl.querySelectorAll("img"));
  for (const img of imgs) {
    const rawSrc = String(img.getAttribute("src") || "");
    if (!rawSrc.startsWith("idbimg")) continue;

    const id = rawSrc.slice("idbimg".length);
    if (!id) continue;

    img.dataset.nimgId = id;
    try {
      const blob = await idbGetNoteImageBlob(id);
      if (!blob) continue;
      const url = URL.createObjectURL(blob);
      img.setAttribute("src", url);
      img.dataset.objectUrl = url;
    } catch (e) {
      console.warn("hydrateIdbImagesInEditor failed:", e);
    }
  }
}

// 切題前釋放舊的 objectURL
function cleanupHydratedBlobUrls(rootEl) {
  if (!rootEl) return;
  rootEl.querySelectorAll("img[data-object-url]").forEach(img => {
    const url = img.dataset.objectUrl;
    if (url && String(url).startsWith("blob:")) {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }
    try { delete img.dataset.objectUrl; } catch (e) {}
  });
}

async function insertNoteImageFromFile(file) {
  if (!file) return;

  // 確保 CSS 已注入
  ensureNotesImageStyle();

  const id = await idbPutNoteImageBlob(file, {
    from: "file",
    name: file.name,
    size: file.size,
    type: file.type
  });

  const objectUrl = URL.createObjectURL(file);

  // 用 max-width 100%，不要 width 100%
  const html = `<img class="note-img" src="${objectUrl}"
    data-nimg-id="${id}" data-object-url="${objectUrl}"
    alt="note image" loading="lazy"
    style="max-width:100%;height:auto;" />`;

  editor.focus();
  document.execCommand("insertHTML", false, html);

  try { await updateNotesStorageStatus(false); } catch {}
}

/* 移除舊的手動載入元件 */
(function nukeManualLoaders(){
// 0) 先用 CSS 隱藏
  const css = document.createElement("style");
  css.textContent = `
    #btnLoadQ, #btnLoadA, #qFile, #aFile { display: none !important; visibility: hidden !important; }
  `;
  document.head.appendChild(css);

  // 1) DOM 完成後移除
  function removeNow(){
    ["#btnLoadQ","#btnLoadA","#qFile","#aFile"].forEach(sel=>{
      const el = document.querySelector(sel);
      if (el && el.remove) try{ el.remove(); }catch{}
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", removeNow, {once:true});
  } else {
    removeNow();
  }

  // 2) 之後被動態加回來的話再移除
  const obs = new MutationObserver(muts=>{
    muts.forEach(m=>{
      m.addedNodes && m.addedNodes.forEach(node=>{
        if(!(node instanceof Element)) return;
        if (["btnLoadQ","btnLoadA","qFile","aFile"].some(id => node.id === id)) {
          try{ node.remove(); }catch{}
        }
        ["#btnLoadQ","#btnLoadA","#qFile","#aFile"].forEach(sel=>{
          const el = node.querySelector?.(sel);
          if (el) try{ el.remove(); }catch{}
        });
      });
    });
  });
  obs.observe(document.documentElement, { childList:true, subtree:true });
})();
/* 小工具 */
const subjectPrefix = s => {
  if(!s) return "x";
  const str = String(s).trim();
  // 已經是代碼（a,b,c...）就直接回傳
  if (/^[a-f]$/i.test(str)) return str.toLowerCase();

  // 中文科目對照表
  const map = {
    "獸醫病理學":"a","獸醫藥理學":"b","獸醫實驗診斷學":"c",
    "獸醫普通疾病學":"d","獸醫傳染病學":"e","獸醫公共衛生學":"f"
  };
  return map[str] || "x";
};
// 我的動物：開啟 / 關閉面板

function openPetPanel() {
  // 已開啟就不重建
  if (document.getElementById('pet-panel-mask')) return;

  // 建立外層遮罩
  const mask = document.createElement('div');
  mask.id = 'pet-panel-mask';
  mask.className = 'pet-panel-mask';

  // 內層卡片
  const card = document.createElement('div');
  card.className = 'pet-panel-card';
  card.innerHTML = `
    <!-- 面板頂部 -->
    <div class="pet-panel-head">
      <div class="pet-panel-title">我的動物 🐾</div>
      <div class="pet-panel-spacer"></div>
      <button type="button" class="pet-panel-close" id="btn-close-pet-panel">✕</button>
    </div>

    <div class="pet-panel-body">
      <!-- 金幣／愛心 + 商店/遛狗/玩耍 -->
      <div style="display:flex; align-items:center; gap:8px; margin-bottom:12px; flex-wrap:wrap;">
        <div style="flex:1; min-width:120px; padding:8px 12px; border-radius:10px; background:rgba(0,0,0,0.05); font-weight:600;">
          🪙 <span id="pet-panel-coin">0</span>
          &nbsp;&nbsp;❤️ <span id="pet-panel-hearts">0</span>
        </div>
        <button id="pet-btn-shop" class="btn" style="height:32px;">商店</button>
        <button id="pet-btn-walk" class="btn" style="height:32px;">遛狗</button>
        <button id="pet-btn-play" class="btn" style="height:32px;">玩耍</button>
      </div>

      <!-- 切換動物的 tab -->
      <div class="pet-selector">
        <button class="btn pet-tab" data-pet="dog">🐶 狗狗</button>
        <button class="btn pet-tab" data-pet="cat">🐱 貓咪</button>
        <button class="btn pet-tab" data-pet="cow">🐮 乳牛</button>
      </div>

      <!-- 寵物資訊卡片 -->
      <div class="pet-card">
        <div class="pet-avatar"></div>
        <div class="pet-info">
          <div><span id="pet-name">未命名</span></div>
          <div>BCS：<span id="pet-bcs">5</span></div>
          <div>水分：<span id="pet-water">100</span>%</div>
          <div>狀態：<span id="pet-status-label">正常</span></div>
        </div>
      </div>

      <!-- 餵食 / 喝水 / 重新命名 / 重置 -->
      <div class="pet-actions">
        <button id="btn-feed-pet" class="btn">餵食（小遊戲）</button>
        <button id="btn-water-pet" class="btn">給水</button>
        <button id="btn-rename-pet" class="btn">重新命名</button>
        <button id="btn-reset-pet" class="btn" style="display:none;">復活寵物</button>
      </div>

      <!-- 餵食成功記錄（最近 5 筆） -->
      <div class="pet-feed-log">
        <div class="pet-feed-log-title">最近 5 次餵食成功</div>
        <div class="pet-feed-log-list" id="pet-feed-log-list"></div>
      </div>

      <!-- 小遊戲區（草地 + 3D 模型） -->
      <div style="margin-top:16px; border-radius:12px; overflow:hidden; height:280px; background:radial-gradient(circle at 20% 30%, #a8e6a3 0%, #7ddc7a 40%, #5dbf5f 100%); position:relative;">
        <div style="position:absolute; left:12px; top:8px; font-weight:700; color:#0b3d0b; text-shadow:0 1px 0 #fff;">小遊戲區</div>
        <div style="width:100%; height:100%; display:grid; place-items:center;">
          <model-viewer id="pet-model-viewer"
            src="assets/dog.glb"
            alt="Pet 3D Model"
            camera-controls
            auto-rotate
            exposure="1.1"
            environment-image="neutral"
            style="width:100%; height:100%;"
            shadow-intensity="0.7">
          </model-viewer>
        </div>
      </div>
    </div>

    <!-- 商店面板（隱藏在面板內的子彈窗） -->
    <div id="pet-shop-overlay" style="display:none; position:absolute; inset:0; background:rgba(0,0,0,0.6); z-index:10; border-radius:14px; padding:16px; overflow:auto;">
      <div style="background:#fff; color:#111; border-radius:12px; padding:16px; max-width:480px; margin:0 auto;">
        <span style="float:right; cursor:pointer; font-size:20px;" id="pet-shop-close">✕</span>
        <h3 style="margin:0 0 8px 0;">寵物商店</h3>
        <div style="margin-bottom:12px;">
          當前：🪙<span id="shop-coin-display">0</span>
          &nbsp;❤️<span id="shop-heart-display">0</span>
          <br><span id="shop-status-display"></span>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          <div style="border:1px solid #ddd; border-radius:10px; padding:12px;">
            <h4 style="margin:0 0 6px 0;">大零食</h4>
            <div>價格：🪙50</div>
            <div>效果：+100 ❤️</div>
            <button id="shop-buy-big" style="margin-top:8px; width:100%; height:32px; border:none; border-radius:6px; background:#16a34a; color:#fff; cursor:pointer;">購買</button>
          </div>
          <div style="border:1px solid #ddd; border-radius:10px; padding:12px;">
            <h4 style="margin:0 0 6px 0;">小零食</h4>
            <div>價格：🪙20</div>
            <div>效果：+30 ❤️</div>
            <button id="shop-buy-small" style="margin-top:8px; width:100%; height:32px; border:none; border-radius:6px; background:#16a34a; color:#fff; cursor:pointer;">購買</button>
          </div>
          <div style="border:1px solid #ddd; border-radius:10px; padding:12px;">
            <h4 style="margin:0 0 6px 0;">玩具</h4>
            <div>價格：🪙30</div>
            <div>效果：給寵物玩</div>
            <button id="shop-buy-toy" style="margin-top:8px; width:100%; height:32px; border:none; border-radius:6px; background:#16a34a; color:#fff; cursor:pointer;">購買</button>
          </div>
        </div>
      </div>
    </div>
  `;
  mask.appendChild(card);

  // 面板內元素
  petPanelMask = mask;
  petPanelCard = card;
  petAvatarEl = card.querySelector('.pet-avatar');
  petNameEl = document.getElementById('pet-name');
  petBCSEl = document.getElementById('pet-bcs');
  petHeartsEl = document.getElementById('pet-hearts');
  petStatusLabelEl = document.getElementById('pet-status-label');
  petWaterEl = document.getElementById('pet-water');

  btnFeedPet = document.getElementById('btn-feed-pet');
  btnWaterPet = document.getElementById('btn-water-pet');
  btnRenamePet = document.getElementById('btn-rename-pet');
  btnResetPet = document.getElementById('btn-reset-pet');

  const btnClosePanel = document.getElementById('btn-close-pet-panel');
  if (btnClosePanel) btnClosePanel.addEventListener('click', closePetPanel);
  mask.addEventListener('click', (e) => {
    if (e.target === mask) closePetPanel();
  });

  // 面板內的金幣／愛心
  const petPanelCoinEl = document.getElementById('pet-panel-coin');
  const petPanelHeartsEl = document.getElementById('pet-panel-hearts');

  // 商店元素
  const shopOverlay = document.getElementById('pet-shop-overlay');
  const shopClose = document.getElementById('pet-shop-close');
  const shopCoinDisplay = document.getElementById('shop-coin-display');
  const shopHeartDisplay = document.getElementById('shop-heart-display');
  const shopStatusDisplay = document.getElementById('shop-status-display');
  const shopBuyBig = document.getElementById('shop-buy-big');
  const shopBuySmall = document.getElementById('shop-buy-small');
  const shopBuyToy = document.getElementById('shop-buy-toy');

  // 遛狗/玩耍按鈕
  const btnShop = document.getElementById('pet-btn-shop');
  const btnWalk = document.getElementById('pet-btn-walk');
  const btnPlay = document.getElementById('pet-btn-play');

  // 工具函式
  function getPet() { return petState[currentPetKey]; }
  function setPet(p) { petState[currentPetKey] = p; savePetsToStorage(); }
  function nowTs() { return Date.now(); }
  function hoursSince(ts) {
    if (!ts) return Infinity;
    return (nowTs() - new Date(ts).getTime()) / 36e5;
  }
  function dayKey(ts = nowTs()) {
    const d = new Date(ts);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${dd}`;
  }
  function satietyLabel(p) {
    const h = hoursSince(p.lastFedAt);
    if (!isFinite(h)) return '一般';
    if (h < 6) return '飽足';
    if (h < 12) return '一般';
    if (h < 24) return '飢餓';
    return '超餓';
  }

  // 更新面板內的金幣／愛心
  function updatePanelCounters() {
    const p = getPet();
    if (!p) return;
    if (petPanelCoinEl) petPanelCoinEl.textContent = Math.max(0, Math.floor(p.coins || 0));
    if (petPanelHeartsEl) petPanelHeartsEl.textContent = Math.max(0, Math.floor(p.hearts || 0));

    // 遛狗/玩耍按鈕狀態
    const dk = dayKey();
    if (btnWalk) {
      const used = (p.walkDayKey === dk) ? p.walkCount : 0;
      const canByCount = used < 2; // 每日 2 次
      const canByTime = hoursSince(p.lastWalkAt) >= 12; // 間隔 12 小時
      btnWalk.disabled = !(canByCount && canByTime);
    }
    if (btnPlay) {
      const used = (p.playDayKey === dk) ? p.playCount : 0;
      const canByCount = used < 5; // 每日 5 次
      const canByTime = hoursSince(p.lastPlayAt) >= 3; // 間隔 3 小時
      btnPlay.disabled = !(canByCount && canByTime);
    }
  }

  function addHearts(n) {
    const p = getPet();
    if (!p) return;
    p.hearts = Math.max(0, Math.floor((p.hearts || 0) + n));
    setPet(p);
    updatePanelCounters();
    renderCurrentPet(); // 同步更新主面板顯示
  }

  function addCoins(n) {
    const p = getPet();
    if (!p) return;
    p.coins = Math.max(0, Math.floor((p.coins || 0) + n));
    setPet(p);
    updatePanelCounters();
  }

  // 商店邏輯
  function openShop() {
    const p = getPet();
    if (!p) return;
    if (shopCoinDisplay) shopCoinDisplay.textContent = Math.floor(p.coins || 0);
    if (shopHeartDisplay) shopHeartDisplay.textContent = Math.floor(p.hearts || 0);
    if (shopStatusDisplay) {
      const sat = satietyLabel(p);
      const water = Math.max(0, Math.min(100, Math.floor(p.water || 0)));
      shopStatusDisplay.textContent = `狀態：${sat}｜水 ${water}%`;
    }
    if (shopOverlay) shopOverlay.style.display = 'block';
  }
  function closeShop() {
    if (shopOverlay) shopOverlay.style.display = 'none';
  }
  function tryBuy(cost, onSuccess) {
    const p = getPet();
    if (!p) return;
    if ((p.coins || 0) < cost) {
      alert('寵物幣不足 > <');
      return;
    }
    p.coins -= cost;
    setPet(p);
    if (typeof onSuccess === 'function') onSuccess();
    updatePanelCounters();
    openShop(); // 重新刷新商店顯示
  }

  if (shopClose) shopClose.addEventListener('click', closeShop);
  if (shopBuyBig) shopBuyBig.addEventListener('click', () => {
    tryBuy(50, () => {
      addHearts(100);
      alert('大零食購買成功，愛心 +100！');
    });
  });
  if (shopBuySmall) shopBuySmall.addEventListener('click', () => {
    tryBuy(20, () => {
      addHearts(30);
      alert('小零食購買成功，愛心 +30！');
    });
  });
  if (shopBuyToy) shopBuyToy.addEventListener('click', () => {
    tryBuy(30, () => {
      alert('玩具購買成功，之後可以在小遊戲區玩～');
    });
  });

  // 遛狗 / 玩耍
  function walkOnce() {
    const p = getPet();
    if (!p) return;
    const dk = dayKey();
    const used = (p.walkDayKey === dk) ? p.walkCount : 0;
    const canByCount = used < 2;
    const canByTime = hoursSince(p.lastWalkAt) >= 12;
    if (!canByCount) return alert('今天的遛狗次數已用完！');
    if (!canByTime) return alert('還沒到 12 小時喔～');
    p.walkDayKey = dk;
    p.walkCount = used + 1;
    p.lastWalkAt = new Date().toISOString();
    setPet(p);
    addHearts(5);
  }
  function playOnce() {
    const p = getPet();
    if (!p) return;
    const dk = dayKey();
    const used = (p.playDayKey === dk) ? p.playCount : 0;
    const canByCount = used < 5;
    const canByTime = hoursSince(p.lastPlayAt) >= 3;
    if (!canByCount) return alert('今天的玩耍次數已用完！');
    if (!canByTime) return alert('還沒到 3 小時喔～');
    p.playDayKey = dk;
    p.playCount = used + 1;
    p.lastPlayAt = new Date().toISOString();
    setPet(p);
    addHearts(2);
    // 小遊戲區 3D 模型轉一圈
    try {
      const mv = document.getElementById('pet-model-viewer');
      if (mv) {
        mv.setAttribute('auto-rotate', '');
        setTimeout(() => mv.removeAttribute('auto-rotate'), 2500);
      }
    } catch {}
  }

  if (btnShop) btnShop.addEventListener('click', openShop);
  if (btnWalk) btnWalk.addEventListener('click', () => { walkOnce(); updatePanelCounters(); });
  if (btnPlay) btnPlay.addEventListener('click', () => { playOnce(); updatePanelCounters(); });

  // 綁定面板事件（tab 切換/餵食/喝水/改名/重置）
  bindPetUIEvents();

  // 還沒命名就進 onboarding，否則顯示寵物
  if (!anyPetHasName()) {
    showPetOnboarding(currentPetKey);
  } else {
    renderCurrentPet();
    renderPetFeedLog();
    updatePanelCounters(); // 打開時先刷新金幣／愛心
  }
}


function closePetPanel() {
  if (petPanelMask) {
    petPanelMask.remove();
  }
  petPanelMask = null;
  petPanelCard = null;
  petAvatarEl = null;
  petNameEl = null;
  petBCSEl = null;
  petHeartsEl = null;
  petStatusLabelEl = null;
  btnFeedPet = null;
  btnWaterPet = null;
  btnRenamePet = null;
  btnResetPet = null;
  btnAdoptPet = null;
  petWaterEl = null;
}


// 我的動物：初次設定引導

function showPetOnboarding(defaultSpecies) {
  if (!petPanelCard) return;
  if (document.getElementById('pet-onboard-mask')) return; // 已開啟就不重建

  const mask = document.createElement('div');
  mask.id = 'pet-onboard-mask';
  mask.className = 'pet-onboard-mask';

  const card = document.createElement('div');
  card.className = 'pet-onboard-card';

  card.innerHTML = `
    <div class="pet-onboard-title">第一次來牧場～</div>
    <div class="pet-onboard-text">
      先選一隻要一起準備國考的夥伴，幫牠取個名字，之後才能開始餵食唷。
    </div>

    <div class="pet-onboard-species">
      <button type="button" class="sp-btn" data-species="dog">狗狗</button>
      <button type="button" class="sp-btn" data-species="cat">貓貓</button>
      <button type="button" class="sp-btn" data-species="cow">小牛</button>
    </div>

    <div class="pet-onboard-field">
      <label class="pet-onboard-label" for="pet-onboard-name">名字</label>
      <input id="pet-onboard-name" class="pet-onboard-input" type="text" placeholder="例如：小肉鬆、小黑、阿牛">
    </div>

    <div class="pet-onboard-actions">
      <button type="button" class="pet-onboard-btn" id="pet-onboard-cancel">關閉牧場</button>
      <button type="button" class="pet-onboard-btn primary" id="pet-onboard-confirm">開始養牠</button>
    </div>
  `;

  mask.appendChild(card);
  petPanelCard.appendChild(mask);

  const spButtons = card.querySelectorAll('.sp-btn');
  const nameInput = card.querySelector('#pet-onboard-name');
  const btnCancel = card.querySelector('#pet-onboard-cancel');
  const btnConfirm = card.querySelector('#pet-onboard-confirm');

  let selected = defaultSpecies || 'dog';

  spButtons.forEach(btn => {
    const sp = btn.dataset.species;
    btn.classList.toggle('active', sp === selected);
    btn.addEventListener('click', () => {
      selected = sp;
      spButtons.forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  if (nameInput) {
    nameInput.value = '';
    nameInput.focus();
  }

  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      // 沒設定完就關掉牧場
      closePetPanel();
    });
  }

  if (btnConfirm) {
    btnConfirm.addEventListener('click', () => {
      const raw = (nameInput && nameInput.value) || '';
      const trimmed = raw.trim();
      if (!trimmed) {
        alert('先幫牠取一個名字吧～');
        if (nameInput) nameInput.focus();
        return;
      }

      // 設定目前要養哪一隻
      if (!petState[selected]) {
        alert('找不到這個物種的資料，請重整頁面再試一次。');
        return;
      }

      currentPetKey = selected;
      const pet = petState[selected];

      pet.name = trimmed;
      pet.bcs = 5;
      pet.hearts = 5;
      pet.water = 100;
      pet.lastFedAt = Date.now();
      pet.bcsDropCount = 0;
      pet.alive = true;
      pet.status = 'normal';

      savePetsToStorage();

      // 移除引導卡片，更新畫面與 tab 狀態
      const m = document.getElementById('pet-onboard-mask');
      if (m) m.remove();

      bindPetUIEvents(); // 讓 tab active 對到 currentPetKey
      renderCurrentPet();
      
    });
  }
}

// 我的動物：動畫 class mapping

function getPetAnimationClass(pet) {
  if (!pet || !pet.species) return '';
  const species = pet.species;
  const status = pet.status || 'normal';

  // 目前都先用 idle
  if (species === 'dog') return 'pet-dog-idle';
  if (species === 'cat') return 'pet-cat-idle';
  if (species === 'cow') return 'pet-cow-idle';
  return '';
}

function updatePetAnimation(petKey) {
  if (!petAvatarEl) return;
  const pet = petState[petKey];
  if (!pet) return;

  // 先把舊的物種 / 狀態 class 拿掉
  petAvatarEl.classList.remove(
    'pet-dog-idle', 'pet-cat-idle', 'pet-cow-idle'
  );

  const cls = getPetAnimationClass(pet);
  if (cls) petAvatarEl.classList.add(cls);
}

// 我的動物：BCS / 時間機制

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

/**
 * 根據 lastFedAt 與 bcsDropCount，每 12 小時 BCS -1。
 * - 距離上次餵食 < 12 小時：不扣
 * - 之後每滿 12 小時扣 1，最低 0
 * - BCS=1 → status='sick'
 * - BCS=0 → alive=false, status='dead'
 */
const WATER_FULL_MS = 24 * 60 * 60 * 1000;
function updatePetWaterFromTime(petKey) {
  const pet = petState[petKey];
  if (!pet) return;
  if (!pet.alive) return;

  const now = Date.now();

  if (!pet.lastWaterAt) {
    pet.lastWaterAt = now;
    pet.water = 100;
    savePetsToStorage();
    return;
  }

  const elapsed = now - pet.lastWaterAt;
  if (elapsed <= 0) return;

  if (elapsed >= WATER_FULL_MS) {
    pet.water = 0;
    pet.alive = false;
    pet.status = 'dead';
    savePetsToStorage();
    return;
  }

  const remainMs = WATER_FULL_MS - elapsed;
  const percent = Math.round((remainMs / WATER_FULL_MS) * 100);
  pet.water = Math.max(0, Math.min(100, percent));

  savePetsToStorage();
}
function updatePetBCSFromTime(petKey) {
  const pet = petState[petKey];
  if (!pet) return;
  
  const now = Date.now();

  // 第一次：從現在開始算
  if (!pet.lastFedAt) {
    pet.lastFedAt = now;
    pet.bcsDropCount = 0;
    savePetsToStorage();
    return;
  }

  if (!pet.alive) {
    return;
  }

  const elapsedSinceFed = now - pet.lastFedAt;
  if (elapsedSinceFed < TWELVE_HOURS_MS) {
    // 未滿 12 小時，不扣
    return;
  }

  const stepsSinceFed = Math.floor(elapsedSinceFed / TWELVE_HOURS_MS);
  const prevSteps = Number.isFinite(pet.bcsDropCount) ? pet.bcsDropCount : 0;
  const newSteps = stepsSinceFed - prevSteps;

  if (newSteps <= 0) return; // 已經扣過了

  pet.bcs = Math.max(0, pet.bcs - newSteps);
  pet.bcsDropCount = stepsSinceFed;

  if (pet.bcs <= 0) {
    pet.bcs = 0;
    pet.alive = false;
    pet.status = 'dead';
  } else if (pet.bcs === 1) {
    pet.status = 'sick';
    // 剛掉到 1
  } else if (pet.status === 'sick' && pet.bcs >= 2) {
    pet.status = 'normal';
  }

  savePetsToStorage();
}

// 我的動物：畫面渲染

function renderCurrentPet() {
  // 面板沒開就不畫（狀態仍在背景更新）
  if (!petPanelCard) return;

  // 先更新時間造成的 BCS 變化
  updatePetBCSFromTime(currentPetKey);
  updatePetWaterFromTime(currentPetKey);
  const pet = petState[currentPetKey];
  if (!pet || !petAvatarEl) return;

  // 名字
  if (petNameEl) {
    petNameEl.textContent = pet.name && pet.name.trim()
      ? pet.name.trim()
      : '還沒取名';
  }

  // BCS
  if (petBCSEl) {
    petBCSEl.textContent = Number.isFinite(pet.bcs) ? String(pet.bcs) : '-';
  }


  // 狀態文字
  if (petStatusLabelEl) {
    let label = '正常';
    if (!pet.alive) {
      label = '死亡';
    } else {
      switch (pet.status) {
        case 'happy': label = '開心'; break;
        case 'hungry': label = '肚子餓'; break;
        case 'sick': label = '生病'; break;
        default: label = '正常';
      }
    }
    petStatusLabelEl.textContent = label;
  }

  // Avatar 動畫
  updatePetAnimation(currentPetKey);

  // 按鈕啟用 / 停用與「重新養一隻」顯示
  const isDead = !pet.alive;
  if (btnFeedPet) btnFeedPet.disabled = isDead;
  if (btnWaterPet) btnWaterPet.disabled = isDead;
  if (btnRenamePet) btnRenamePet.disabled = isDead;
  if (btnResetPet) {
    btnResetPet.style.display = isDead ? 'inline-flex' : 'none';
  }
}


// 我的動物：事件綁定

function bindPetUIEvents() {
  if (!petPanelCard) return;

  // 寵物 tab 切換（狗 / 貓 / 牛）
  const tabs = petPanelCard.querySelectorAll('.pet-tab');
  tabs.forEach(btn => {
    const key = btn.dataset.pet;
    btn.classList.toggle('active', key === currentPetKey);

    btn.onclick = () => {
      if (!key || !petState[key]) return;
      currentPetKey = key;

      tabs.forEach(b => {
        b.classList.toggle('active', b === btn);
      });

      renderCurrentPet();
      savePetsToStorage();
    };
  });

  // 餵食、小考、改名、復活與給人領養
  if (btnFeedPet) btnFeedPet.onclick = onFeedPetClick;
  if (btnWaterPet) btnWaterPet.onclick = onWaterPetClick;
  if (btnRenamePet) btnRenamePet.onclick = onRenamePetClick;
  if (btnResetPet) btnResetPet.onclick = onResetPetClick;
  if (btnAdoptPet) btnAdoptPet.onclick = onAdoptPetClick;
}


// 我的動物：餵食／加水／改名／重養

// 牧場餵食小測驗的狀態（和主考試的 state.user 分開）
const petQuizState = {
  active: false,
  petKey: null,
  questions: [],   // 這一輪的題目 [{id,text,options,image,answerSet,scope}, ...]
  user: {},        // { qid: 'A' | 'B' | ... }
  index: 0,
  reviewMode: false,
  submitCount: 0   // 本次餵食測驗已交卷次數
};

// 餵食小測驗 CSS（只注入一次）
function ensurePetQuizStyle() {
  if (document.getElementById('pet-quiz-style')) return;
  const style = document.createElement('style');
  style.id = 'pet-quiz-style';
  style.textContent = `
  .pet-quiz-mask {
    position: fixed;
    inset: 0;
    z-index: 100010;
    background: rgba(0,0,0,.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }
  .pet-quiz-card {
    width: min(720px, 100%);
    max-height: 90vh;
    background: var(--card, #1b1b1b);
    color: var(--fg, #fff);
    border-radius: 14px;
    border: 1px solid var(--border, #333);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .pet-quiz-qimgs {
    margin-top: 8px;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .pet-quiz-qimgs img {
    flex: 0 0 calc(50% - 8px);
    max-width: calc(50% - 8px);
    height: auto;
    border-radius: 4px;
    border: 1px solid var(--border, #333);
  }
  .pet-quiz-head {
    padding: 12px 14px;
    border-bottom: 1px solid var(--border, #333);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .pet-quiz-title {
    font-size: 16px;
    font-weight: 700;
  }
  .pet-quiz-sub {
    font-size: 13px;
    color: var(--muted, #aaa);
  }
  .pet-quiz-body {
    padding: 12px 14px 14px;
    overflow: auto;
    flex: 1;
  }
  .pet-quiz-qnum {
    font-size: 14px;
    margin-bottom: 6px;
  }
  .pet-quiz-qtext {
    font-size: 15px;
    line-height: 1.6;
    margin-bottom: 8px;
  }
  .pet-quiz-qimg {
    max-width: 100%;
    height: auto;
    border-radius: 8px;
    border: 1px solid var(--border, #333);
    margin-bottom: 8px;
  }
  .pet-quiz-opts {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 8px;
  }

  /* 每個選項一行，靠左 */
  .pet-quiz-opt-row {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    justify-content: flex-start;
  }

  /* 選項文字 */
  .pet-quiz-opt-text {
  }

  /* 「你選 / 正解」標籤，接在文字後面 */
  .pet-quiz-opt-note {
    margin-left: 8px;
    font-size: 12px;
    white-space: nowrap;
  }


  .pet-quiz-foot {
    padding: 10px 14px 12px;
    border-top: 1px solid var(--border, #333);
    display: flex;
    gap: 8px;
    justify-content: flex-end;
  }
  .pet-quiz-btn {
    padding: 8px 12px;
    border-radius: 9999px;
    border: 1px solid var(--border, #333);
    background: transparent;
    color: var(--fg, #fff);
    font-size: 14px;
    cursor: pointer;
  }
  .pet-quiz-btn-primary {
    background: var(--accent, #2f74ff);
    border-color: var(--accent, #2f74ff);
    color: #fff;
  }
  .pet-quiz-btn-danger {
    border-color: #aa3333;
    color: #ffaaaa;
  }
  .pet-quiz-btn:disabled {
    opacity: 0.5;
    cursor: default;
  }
  `;
  document.head.appendChild(style);
}

// 目前科目下拉選單裡的所有年份
function getAllYearValuesForCurrentSubject() {
  if (!yearSel) return [];
  return Array.from(yearSel.options)
    .map(o => String(o.value || '').trim())
    .filter(v => v);
}

// 跨科別／年度／梯次隨機抽題（110 年後的第二次會略過）
// maxCount：要抽幾題
// opts.subjects：可選，只從這些科目（subjectSel 的 value）裡抽；不傳就是全部科目

function shuffleArrayInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getCurrentRoundEntries() {
  if (!roundSel) return [];

  return Array.from(roundSel.options)
    .map((o) => {
      const roundValue = String(o.value ?? "").trim();
      const roundLabel = String(o.textContent ?? o.label ?? roundValue).trim();

      if (!roundValue && !roundLabel) return null;

      return {
        roundValue: roundValue || roundLabel,
        roundLabel: roundLabel || roundValue,
      };
    })
    .filter(Boolean);
}

function buildRandomQuizCandidateFromQuestion(q, scope, answers) {
  const qid = String(q?.id ?? "").trim();
  if (!qid) return null;

  // 用該題所屬卷別的答案，不用主畫面那一卷的 state.answers
  const ansMap = (answers && typeof answers === "object") ? answers : (state.answers || {});
  const caRaw = String(ansMap[qid] ?? "").toUpperCase();
  const answerSet = Array.from(
    new Set(
      caRaw
        .split(/[\/,]/)
        .map((x) => x.trim())
        .filter(Boolean)
    )
  );

  if (!answerSet.length) return null;

  const images = Array.isArray(q.images)
    ? q.images
    : (q.image ? [q.image] : []);

  return {
    id: q.id,
    text: q.text,
    options: q.options || {},
    image: q.image,
    images,
    explanation: q.explanation,
    answerSet,
    correctAnsRaw: caRaw,
    scope,
  };
}

// 這一卷是否存在：110 年（含）以後沒有第二次
function isRandomQuizScopeAvailable(year, roundLabel) {
  const yearNum = Number(year);
  if (String(roundLabel).trim() === "第二次" && Number.isFinite(yearNum) && yearNum >= 110) {
    return false;
  }
  return true;
}

// 所有梯次文字（不受目前年份隱藏影響）
function getAllRoundLabels() {
  const labels = getCurrentRoundEntries()
    .map((r) => r.roundLabel)
    .filter(Boolean);
  return labels.length ? Array.from(new Set(labels)) : ["第一次", "第二次"];
}

// 抽題核心：
// - 不改主畫面的下拉選單，也不呼叫 onScopeChange
// - 用有快取的 loadQuestionsForScope / loadAnswersForScope 並行載入
// - 略過 110 年（含）以後的第二次
async function collectRandomQuizCandidates(subjects, years) {
  const rounds = getAllRoundLabels();
  const scopes = [];

  for (const subj of subjects) {
    for (const year of years) {
      for (const roundLabel of rounds) {
        if (!isRandomQuizScopeAvailable(year, roundLabel)) continue;
        scopes.push({ subj, year, roundLabel });
      }
    }
  }

  const loaded = await Promise.all(
    scopes.map(async (scope) => {
      try {
        const [qs, ans] = await Promise.all([
          getCachedQuestionsForScope(scope.subj, scope.year, scope.roundLabel),
          getCachedAnswersForScope(scope.subj, scope.year, scope.roundLabel),
        ]);
        return { scope, qs: Array.isArray(qs) ? qs : [], ans: ans || {} };
      } catch (e) {
        console.warn("[random quiz] 載入卷別失敗：", scope, e);
        return { scope, qs: [], ans: {} };
      }
    })
  );

  const allCandidates = [];
  const seenKeys = new Set();

  for (const { scope, qs, ans } of loaded) {
    if (!qs.length || !ans || !Object.keys(ans).length) continue;

    for (const q of qs) {
      const key = String(q?.id ?? "");
      if (!key || !Object.prototype.hasOwnProperty.call(ans, key)) continue;

      const uniqueKey = `${scope.subj}__${scope.year}__${scope.roundLabel}__${key}`;
      if (seenKeys.has(uniqueKey)) continue;

      const candidate = buildRandomQuizCandidateFromQuestion(q, { ...scope }, ans);
      if (!candidate) continue;

      seenKeys.add(uniqueKey);
      allCandidates.push(candidate);
    }
  }

  return allCandidates;
}

function getRandomQuizYears(opts) {
  return Array.isArray(opts.years) && opts.years.length
    ? Array.from(new Set(opts.years.map((v) => String(v).trim()).filter(Boolean)))
    : Array.from(yearSel.options)
        .map((o) => String(o.value ?? "").trim())
        .filter(Boolean);
}

// 跨科別／跨年度／跨梯次隨機抽題
// maxCount：要抽幾題
// opts.subjects：可選，只從這些科目（subjectSel 的 value）裡抽；不傳就是全部科目
const RQ_DRAWN_KEY = 'rq_drawn_v1', RQ_MODE_KEY = 'rq_nodup_mode';
function rqLoadDrawn() {
  try { const o = JSON.parse(localStorage.getItem(RQ_DRAWN_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; }
}
function rqSaveDrawn(o) { try { localStorage.setItem(RQ_DRAWN_KEY, JSON.stringify(o)); } catch (e) {} }
function rqNoDup() { try { return localStorage.getItem(RQ_MODE_KEY) === '1'; } catch (e) { return false; } }
function rqSetNoDup(on) { try { localStorage.setItem(RQ_MODE_KEY, on ? '1' : '0'); } catch (e) {} }
function rqKey(c) { const s = (c && c.scope) || {}; return [s.subj, s.year, s.roundLabel, c && c.id].join('__'); }
function rqToast(msg) {
  const el = document.createElement('div');
  el.textContent = msg;
  Object.assign(el.style, {
    position: 'fixed', left: '50%', bottom: '90px', transform: 'translateX(-50%)',
    background: 'rgba(0,0,0,.85)', color: '#fff', padding: '10px 16px', borderRadius: '9999px',
    zIndex: 100200, fontSize: '14px', pointerEvents: 'none', maxWidth: '88vw', textAlign: 'center'
  });
  document.body.appendChild(el);
  setTimeout(() => { try { el.remove(); } catch (e) {} }, 2600);
}
function rqPickQuestions(all, maxCount, opts) {
  rqPickQuestions.exhausted = false;
  shuffleArrayInPlace(all);
  if (!(opts && opts.noDup)) return all.slice(0, Math.min(maxCount, all.length));
  if (!all.length) return [];
  const drawn = rqLoadDrawn();
  const fresh = all.filter(c => !drawn[rqKey(c)]);
  if (!fresh.length) { rqPickQuestions.exhausted = true; return []; }
  const picked = fresh.slice(0, Math.min(maxCount, fresh.length));
  const ts = Date.now();
  picked.forEach(c => { drawn[rqKey(c)] = ts; });
  rqSaveDrawn(drawn);
  if (picked.length < maxCount) rqToast('只剩 ' + picked.length + ' 題');
  return picked;
}

async function buildCrossVolumeQuizQuestions(maxCount, opts = {}) {
  if (!subjectSel || !yearSel || !roundSel) return [];

  const selectedSet =
    Array.isArray(opts.subjects) && opts.subjects.length
      ? new Set(opts.subjects.map((v) => String(v).trim()).filter(Boolean))
      : null;

  const subjects = Array.from(subjectSel.options)
    .map((o) => String(o.value ?? "").trim())
    .filter((v) => v && (!selectedSet || selectedSet.has(v)));

  const years = getRandomQuizYears(opts);

  const allCandidates = await collectRandomQuizCandidates(subjects, years);
  return rqPickQuestions(allCandidates, maxCount, opts);
}


// 本科目跨卷抽題：用目前科目的所有卷組成題庫再亂數抽
async function buildSingleSubjectQuizQuestions(maxCount, opts = {}) {
  if (!subjectSel || !yearSel || !roundSel) return [];

  const currentSubj = String(subjectSel.value ?? "").trim();
  if (!currentSubj) return [];

  const years = getRandomQuizYears(opts);

  const allCandidates = await collectRandomQuizCandidates([currentSubj], years);
  return rqPickQuestions(allCandidates, maxCount, opts);
}


// 隨機測驗 → 主頁面回顧（可看留言、筆記、詳解）
// items: [{ subj, year, roundLabel, id, userAns, correctAns }]
const RQ_MAIN_REVIEW_EXIT_ID = "btnExitRqMainReview";
let rqMainReviewItems = [];

function removeRandomQuizMainReviewUI() {
  rqMainReviewItems = [];
  document.getElementById(RQ_MAIN_REVIEW_EXIT_ID)?.remove();
}

function decorateRandomQuizMainReviewList() {
  if (!qList || !rqMainReviewItems.length) return;
  Array.from(qList.children).forEach((el, i) => {
    const it = rqMainReviewItems[i];
    const label = el.querySelector("span");
    if (!it || !label) return;

    const ua = String(it.userAns || "").toUpperCase();
    const caSet = new Set(
      String(it.correctAns || "").toUpperCase().split(/[\/,\s]+/).map(s => s.trim()).filter(Boolean)
    );
    const ok = !!ua && (caSet.has(ua) || caSet.has("ALL"));
    const mark = ok ? "✔" : "✘";

    label.textContent = "";
    const markEl = document.createElement("b");
    markEl.textContent = mark + " ";
    markEl.style.color = ok ? "#30a46c" : "#e5484d";
    label.appendChild(document.createTextNode(`${i + 1}. `));
    label.appendChild(markEl);
    label.appendChild(document.createTextNode(
      `${it.subj} / ${it.year} / ${it.roundLabel} / 第 ${it.id} 題｜作答 ${ua || "-"}｜正解 ${it.correctAns || "-"}`
    ));
  });
}

async function openRandomQuizInMainPage(items, startIndex = 0) {
  const list = (Array.isArray(items) ? items : [])
    .filter(it => it && it.subj && it.year && it.roundLabel && it.id != null);

  if (!list.length) {
    alert("這筆紀錄沒有可回顧的題目。");
    return;
  }

  // 關掉所有隨機測驗與寵物相關的視窗，避免遮擋主頁面
  ["random-quiz-mask", "random-quiz-records-mask"].forEach(id => {
    try { document.getElementById(id)?.remove(); } catch {}
  });
  try { if (window.PetLobby && typeof window.PetLobby.current === "function" && window.PetLobby.current()) window.PetLobby.current().close(true); } catch {}
  try { if (window.PetUI && typeof window.PetUI.close === "function") window.PetUI.close(); } catch {}

  // 先存筆記，並離開錯題回顧／群組模式
  try { saveNotes(state.scope ?? getScopeFromUI()); } catch {}
  state.mode = "browse";
  state.reviewOrder = [];
  state.reviewPos = 0;
  state.currentGroupId = null;
  document.getElementById("reviewTag")?.classList.add("hidden");
  document.getElementById("btnExitReview")?.remove();
  if (searchInput) searchInput.value = "";

  const hits = list.map(it => ({
    subj: String(it.subj),
    year: String(it.year),
    roundLabel: String(it.roundLabel),
    qid: it.id
  }));

  const idx = Math.min(Math.max(0, Number(startIndex) || 0), hits.length - 1);

  rqMainReviewItems = list;
  isGlobalSearchMode = true;
  globalSearchResults = hits;
  globalSearchIndex = idx;

  // 沿用搜尋結果的右側清單與跨卷上一題/下一題
  renderGlobalSearchList(hits);
  decorateRandomQuizMainReviewList();

  // 「結束隨機測驗回顧」按鈕放在下一題旁邊
  if (!document.getElementById(RQ_MAIN_REVIEW_EXIT_ID) && nextBtn && nextBtn.parentNode) {
    const btn = document.createElement("button");
    btn.id = RQ_MAIN_REVIEW_EXIT_ID;
    btn.textContent = "結束隨機測驗回顧";
    btn.style.padding = "6px 12px";
    btn.style.borderRadius = "9999px";
    btn.style.marginLeft = "10px";
    btn.style.border = "1px solid var(--border)";
    btn.style.background = "transparent";
    btn.style.color = "var(--accent)";
    btn.style.cursor = "pointer";
    btn.style.fontSize = "16px";
    btn.onclick = () => {
      removeRandomQuizMainReviewUI();
      isGlobalSearchMode = false;
      globalSearchResults = [];
      globalSearchIndex = -1;
      showAllQuestions();
    };
    nextBtn.parentNode.insertBefore(btn, nextBtn.nextSibling);
  }

  try {
    await jumpToSearchHit(hits[idx]);
  } catch (e) {
    console.error("openRandomQuizInMainPage jump failed:", e);
  }

  try {
    const active = qList && qList.children[idx];
    if (active) active.scrollIntoView({ block: "nearest" });
  } catch {}
}


function openRandomQuizOverlay(qs, options) {
  if (!Array.isArray(qs) || !qs.length) {
    alert('目前沒有可用的隨機題目。');
    return;
  }

  ensureRandomQuizStyle();

  const old = document.getElementById('random-quiz-mask');
  if (old) old.remove();

  const newPetSid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let petSid = newPetSid();
  const mask = document.createElement('div');
  mask.id = 'random-quiz-mask';
  mask.className = 'pet-quiz-mask';
  mask.style.zIndex = "100190";
  mask.innerHTML = `
    <div class="pet-quiz-card">
      <div class="pet-quiz-head">
        <div class="pet-quiz-title">隨機測驗</div>
        <div class="pet-quiz-sub">
          共 <span id="rq-total">${qs.length}</span> 題
        </div>
      </div>
      <div class="pet-quiz-body">
        <div id="rq-qnum"  class="pet-quiz-qnum"></div>
        <div id="rq-qtext" class="pet-quiz-qtext"></div>
        <img  id="rq-qimg" class="pet-quiz-qimg" style="display:none;" alt="">
        <div id="rq-qimgs" class="pet-quiz-qimgs"></div>
        <div id="rq-opts"  class="pet-quiz-opts"></div>
        <div id="rq-explain-wrap" style="display:none;margin-top:14px;padding:12px 14px;border-radius:12px;border:1px solid rgba(127,127,127,.35);background:rgba(127,127,127,.08);">
          <div style="font-weight:700;margin-bottom:6px;">詳解</div>
          <div id="rq-explain" style="line-height:1.6;overflow-wrap:anywhere;"></div>
        </div>
      </div>
      <div class="pet-quiz-foot">
        <button id="rq-prev"   class="pet-quiz-btn">上一題</button>
        <button id="rq-next"   class="pet-quiz-btn">下一題</button>
        <button id="rq-submit" class="pet-quiz-btn pet-quiz-btn-primary">交卷並看成績</button>
        <button id="rq-main-review" class="pet-quiz-btn" style="display:none;" title="到主頁面逐題回顧，可看留言、筆記與詳解">主頁面回顧</button>
        <button id="rq-close"  class="pet-quiz-btn">關閉</button>
      </div>
    </div>
  `;

  document.body.appendChild(mask);

  const elQNum  = document.getElementById('rq-qnum');
  const elQText = document.getElementById('rq-qtext');
  const elQImg  = document.getElementById('rq-qimg');
  const elQImgs = document.getElementById('rq-qimgs');
  const elOpts  = document.getElementById('rq-opts');
  const elExpWrap = document.getElementById('rq-explain-wrap');
  const elExp = document.getElementById('rq-explain');
  const btnPrev = document.getElementById('rq-prev');
  const btnNext = document.getElementById('rq-next');
  const btnSubmit = document.getElementById('rq-submit');
  const btnClose  = document.getElementById('rq-close');
  const btnMainReview = document.getElementById('rq-main-review');

  let index = 0;
  const user = {};      // key: index -> 'A' | 'B'...
  const opts = options || {};
  let reviewMode = !!opts.startInReviewMode; // 需要時直接進入檢討模式

  // 帶入外部傳進來的作答
  if (opts.initialUser) {
    if (Array.isArray(opts.initialUser)) {
      opts.initialUser.forEach((val, i) => {
        if (!val) return;
        user[i] = String(val).trim().toUpperCase();
      });
    } else if (typeof opts.initialUser === 'object') {
      Object.keys(opts.initialUser).forEach(k => {
        const idx = Number(k);
        if (!Number.isFinite(idx) || idx < 0 || idx >= qs.length) return;
        const v = opts.initialUser[k];
        if (!v) return;
        user[idx] = String(v).trim().toUpperCase();
      });
    }
  }

  // 把這一題的正確答案整理成 Set，例如 { 'A', 'B' }
  function getAnswerSet(q) {
    const set = new Set();
    if (!q) return set;

    // 1) 優先用 q.answerSet（隨機測驗出題時已算好）
    if (Array.isArray(q.answerSet) && q.answerSet.length) {
      q.answerSet.forEach(x => {
        const raw = String(x).toUpperCase();
        // 支援 "A/B" 或 "A,B"
        raw.split(/[\/,]/)
          .map(t => t.trim())
          .filter(Boolean)
          .forEach(ch => set.add(ch));
      });
    } else if (window.state && state.answers && q.id != null) {
      // 2) 沒有 answerSet 就從 state.answers 解析
      const key = String(q.id);
      const raw = String(state.answers[key] || '').toUpperCase();
      raw.split(/[\/,]/)
        .map(t => t.trim())
        .filter(Boolean)
        .forEach(ch => set.add(ch));
    }

    return set;
  }

  function render() {
    const q = qs[index];
    if (!q) return;

    const src = q.scope
      ? `（${q.scope.year || ''}年 ${q.scope.roundLabel || ''} ${q.scope.subj || ''} ）`
      : '';
    elQNum.textContent = `第 ${index + 1} / ${qs.length} 題 ${src}`;

    elQText.innerHTML = (q.text || '');

    if (q.image) {
      const raw = resolveImage(q.image);
      elQImg.src = raw;
      elQImg.style.display = '';
    } else {
      elQImg.removeAttribute('src');
      elQImg.style.display = 'none';
    }

    // 第二張之後的圖片放在 rq-qimgs
    if (elQImgs) {
      elQImgs.innerHTML = '';
      const imgs = Array.isArray(q.images) ? q.images : [];

      if (imgs.length > 1) {
        imgs.slice(1).forEach(src => {
          const url = resolveImage(src);
          if (!url) return;
          const imgEl = document.createElement('img');
          imgEl.src = url;
          imgEl.alt = (q.text || '').slice(0, 40);
          elQImgs.appendChild(imgEl);
        });
      }
    }
    elOpts.innerHTML = "";
    const letters = ["A", "B", "C", "D"];
    const current = String(user[index] || "").trim().toUpperCase();
    const ansSet = getAnswerSet(q);

    letters.forEach((L) => {
      const rawText = q?.options?.[L];
      const text = String(rawText ?? "").trim();

      const row = document.createElement("div");
      row.className = "pet-quiz-opt-row";

      const rb = document.createElement("input");
      rb.type = "radio";
      rb.name = "rq-opt";
      rb.value = L;
      rb.checked = current === L;
      rb.disabled = reviewMode;
      rb.onchange = () => {
        if (reviewMode) return;
        user[index] = L;
      };

      const span = document.createElement("span");
      span.className = "pet-quiz-opt-text";
      span.textContent = text ? `${L}. ${text}` : `${L}.`;

      row.onclick = (e) => {
        if (reviewMode || (e && e.target === rb)) return;
        rb.checked = true;
        user[index] = L;
      };

      row.appendChild(rb);
      row.appendChild(span);

      if (reviewMode) {
        const note = document.createElement("span");
        note.className = "pet-quiz-opt-note";

        const isUser = current === L;
        const isCorrect = ansSet.has(L) || ansSet.has("ALL");
        const labelParts = [];

        if (isUser) labelParts.push("你的答案");
        if (isCorrect) labelParts.push("正確答案");

        if (labelParts.length) {
          note.textContent = labelParts.join(" / ");

          if (isUser && isCorrect) {
            note.style.color = "#2f74ff";
            span.style.fontWeight = "600";
          } else if (!isUser && isCorrect) {
            note.style.color = "#c40000";
            span.style.fontWeight = "600";
          } else if (isUser) {
            note.style.color = "#2f74ff";
          }

          row.appendChild(note);
        }
      }

      elOpts.appendChild(row);
    });

    renderRqExplain(q);

    btnPrev.disabled = (index === 0);
    btnNext.disabled = (index === qs.length - 1);
    if (opts.singleQuestion && qs.length <= 1) {
      btnPrev.style.display = 'none';
      btnNext.style.display = 'none';
    }

    // 檢討模式時主按鈕改成「重新作答」
    btnSubmit.textContent = reviewMode ? '重新作答' : '交卷並看成績';
    if (btnMainReview) btnMainReview.style.display = reviewMode ? '' : 'none';
  }

  function renderRqExplain(q) {
    if (!elExpWrap || !elExp) return;
    const exp = (reviewMode && q && q.explanation != null) ? String(q.explanation).trim() : '';
    if (!exp) {
      elExpWrap.style.display = 'none';
      elExp.innerHTML = '';
      return;
    }
    elExp.innerHTML = exp;
    try {
      elExp.querySelectorAll('img, source').forEach(m => {
        const fixed = resolveExplainMediaSrc(m.getAttribute('src'));
        if (fixed) m.setAttribute('src', fixed);
      });
      elExp.querySelectorAll('img').forEach(img => { img.style.maxWidth = '100%'; img.style.height = 'auto'; });
    } catch (e) {}
    try { neutralizeOfficeVML(elExp); } catch (e) {}
    elExpWrap.style.display = '';
    try { autoFixExplanationContrast(elExp, elExpWrap, { threshold: 3.5 }); } catch (e) {}
  }

  let hasSubmitted = false;
  let lastSubmitResult = null;
  let closedOnce = false;

  function closeOverlay() {
    try { mask.remove(); } catch {}
    if (!closedOnce) {
      closedOnce = true;
      if (typeof opts.onClose === 'function') {
        try { opts.onClose({ submitted: hasSubmitted, lastResult: lastSubmitResult }); } catch (e) { console.error(e); }
      }
    }
  }

  function doSubmitOnce() {
    // 第一次交卷：算分、寫入紀錄、進入檢討模式
    let correct = 0;
    const total = qs.length;
    const detail = [];
    let petCoins = 0;

    qs.forEach((q, i) => {
      const ua = String(user[i] || '').toUpperCase();
      const set = getAnswerSet(q);

      // 判斷對錯：
      // - ua 在正確答案集合裡 → 對
      // - 答案是 'ALL' 時任一選項都算對，空白不算
      const isCorrect =
        !!ua && (set.has(ua) || set.has('ALL'));

      if (isCorrect) {
        correct++;
        try {
          if (window.PetUI && typeof window.PetUI.onCorrect === 'function') {
            petCoins += window.PetUI.onCorrect(
              [q.scope?.subj || '', q.scope?.year || '', q.scope?.roundLabel || '', q.id].join('|'),
              true,
              petSid
            ) || 0;
          }
        } catch (e) {
          console.error('寵物金幣計算失敗：', e);
        }
      }

      // 正解字串：優先用原始答案檔
      // 用該題所屬卷別的答案，不用主畫面那一卷的
      let correctAnsStr = String(q.correctAnsRaw || '').toUpperCase();
      if (!correctAnsStr) {
        correctAnsStr = Array.from(set).join('/');
      }

      detail.push({
        subj: q.scope?.subj || '',
        year: q.scope?.year || '',
        roundLabel: q.scope?.roundLabel || '',
        id: q.id,
        userAns: ua || '',
        correctAns: correctAnsStr || ''
      });
    });

    const score = total ? ((correct / total) * 100).toFixed(2) : '0.00';

    // 寫入隨機測驗紀錄
    let savedRecord = null;
    try {
      loadRandomQuizRecords();
      const now = new Date();
      const ts = now.toLocaleString('zh-TW', { hour12: false });

      const record = {
        ts,
        count: total,
        correctCount: correct,
        questions: detail
      };
      savedRecord = record;

      randomQuizRecords.unshift(record);
      if (randomQuizRecords.length > 50) {
        randomQuizRecords = randomQuizRecords.slice(0, 50);
      }
      saveRandomQuizRecords();
      applyRandomQuizProgressResult(qs, user);

      try {
        if (typeof window.__refreshProgressList === "function") {
          Promise.resolve(window.__refreshProgressList()).catch(err => {
            console.error("refresh progress list after random quiz submit failed:", err);
          });
        }
      } catch (e) {
        console.error("trigger __refreshProgressList failed:", e);
      }
    } catch (e) {
      console.error('寫入隨機測驗紀錄失敗：', e);
    }

    hasSubmitted = true;
    lastSubmitResult = {
      correct,
      total,
      isAllCorrect: total > 0 && correct === total,
      score,
      petCoins,
      detail,
      record: savedRecord
    };

    if (typeof opts.onSubmit === 'function') {
      try { opts.onSubmit(lastSubmitResult); } catch (e) { console.error(e); }
    }

    if (!opts.skipAlert) {
      alert(`分數：${score} 分（${correct}/${total}）` + (petCoins ? `\n寵物金幣 +${petCoins}` : ''));
    }

    reviewMode = true;
    index = 0;
    render();
  }

  function resetAnswers() {
    const ok = window.confirm('清除前一次作答，再答一次');
    if (!ok) return;
    Object.keys(user).forEach(k => { delete user[k]; });
    petSid = newPetSid();
    index = 0;
    reviewMode = false;
    render();
  }

  btnPrev.onclick = () => {
    if (index > 0) {
      index--;
      render();
    }
  };
  btnNext.onclick = () => {
    if (index < qs.length - 1) {
      index++;
      render();
    }
  };

  // 同一顆按鈕：未檢討→交卷，檢討中→重新作答
  btnSubmit.onclick = () => {
    if (!reviewMode) {
      doSubmitOnce();
    } else {
      resetAnswers();
    }
  };

  btnClose.onclick  = closeOverlay;

  // 檢討模式：到主頁面回顧（從目前這題開始）
  if (btnMainReview) {
    btnMainReview.onclick = () => {
      const items = qs.map((q, i) => ({
        subj: q.scope?.subj || '',
        year: q.scope?.year || '',
        roundLabel: q.scope?.roundLabel || '',
        id: q.id,
        userAns: String(user[i] || '').toUpperCase(),
        correctAns: Array.isArray(q.answerSet) ? q.answerSet.join(',') : ''
      }));
      closeOverlay();
      openRandomQuizInMainPage(items, index);
    };
  }

  mask.addEventListener('click', e => {
    if (e.target === mask) {
      // 點背景不關閉
    }
  });

  render();
}

async function drawFastSingleSubjectQuestion(subject, opts = {}) {
  const subj = String(subject || '獸醫實驗診斷學').trim();
  const years = (yearSel && yearSel.options && yearSel.options.length)
    ? getRandomQuizYears(opts)
    : ['115', '114', '113', '112', '111', '110', '109', '108', '107', '106', '105', '104', '103', '102', '101', '100'];
  const rounds = getAllRoundLabels();
  const scopes = [];
  for (const year of years) {
    for (const roundLabel of rounds) {
      if (!isRandomQuizScopeAvailable(year, roundLabel)) continue;
      scopes.push({ subj, year, roundLabel });
    }
  }
  shuffleArrayInPlace(scopes);

  for (const scope of scopes) {
    try {
      const [qs, ans] = await Promise.all([
        getCachedQuestionsForScope(scope.subj, scope.year, scope.roundLabel),
        getCachedAnswersForScope(scope.subj, scope.year, scope.roundLabel)
      ]);
      if (!Array.isArray(qs) || !qs.length || !ans || !Object.keys(ans).length) continue;
      const candidates = [];
      for (const q of qs) {
        const key = String(q?.id ?? '');
        if (!key || !Object.prototype.hasOwnProperty.call(ans, key)) continue;
        const cand = buildRandomQuizCandidateFromQuestion(q, { ...scope }, ans);
        if (cand) candidates.push(cand);
      }
      if (candidates.length) {
        return [candidates[Math.floor(Math.random() * candidates.length)]];
      }
    } catch (e) {
      console.warn('[direct random quiz] 載入卷別失敗：', scope, e);
    }
  }
  return [];
}

async function openDirectRandomQuiz(opts = {}) {
  const subjects = Array.isArray(opts.subjects) && opts.subjects.length
    ? opts.subjects
    : ['獸醫實驗診斷學'];
  const count = Math.max(1, Number(opts.count) || 1);
  showRandomQuizLoading(opts.loadingText || '載入題目中…');
  let qs = [];
  try {
    if (count === 1 && subjects.length === 1 && !opts.noDup) {
      qs = await drawFastSingleSubjectQuestion(subjects[0], opts);
    } else {
      qs = await buildCrossVolumeQuizQuestions(count, {
        subjects,
        years: opts.years,
        noDup: !!opts.noDup
      });
    }
  } catch (e) {
    console.error('openDirectRandomQuiz failed:', e);
    qs = [];
  } finally {
    hideRandomQuizLoading();
  }
  if (!qs || !qs.length) {
    if (typeof opts.onEmpty === 'function') opts.onEmpty();
    else alert('目前沒有可用的隨機題目。');
    return null;
  }
  openRandomQuizOverlay(qs, {
    skipAlert: !!opts.skipAlert,
    singleQuestion: count === 1,
    onSubmit: opts.onSubmit,
    onClose: opts.onClose
  });
  return qs;
}
window.openDirectRandomQuiz = openDirectRandomQuiz;


// 隨機測驗：跨卷抽題＋自己的作答紀錄

// 隨機測驗紀錄的 localStorage key
const RANDOM_QUIZ_RECORDS_KEY = 'ntuvm-random-quiz-records';

// [{ ts, count, correctCount, questions:[{subj,year,roundLabel,id,userAns,correctAns}] }]
let randomQuizRecords = [];

/* * 載入隨機測驗紀錄 */
function loadRandomQuizRecords() {
  try {
    const raw = localStorage.getItem(RANDOM_QUIZ_RECORDS_KEY);
    randomQuizRecords = raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('載入隨機測驗紀錄失敗：', e);
    randomQuizRecords = [];
  }
}

/* * 儲存隨機測驗紀錄 */
function saveRandomQuizRecords() {
  try {
    localStorage.setItem(RANDOM_QUIZ_RECORDS_KEY, JSON.stringify(randomQuizRecords));
  } catch (e) {
    console.error('儲存隨機測驗紀錄失敗：', e);
  }
}

/**
 * 用一筆隨機測驗紀錄重建題目，打開回顧 overlay。
 * 題目順序依 rec.questions，並帶入當時的 userAns。
 */
async function openRandomQuizFromRecord(rec) {
  // 回顧用的載入中遮罩
  showRandomQuizLoading('隨機測驗紀錄載入中，請稍候…');

  try {
    if (!rec || !Array.isArray(rec.questions) || !rec.questions.length) {
      alert('這筆紀錄沒有詳細題目資料，無法回顧。');
      return;
    }

    const scopeCache = {}; // key: `${subj}|${year}|${roundLabel}` -> 該卷所有題目
    const rebuilt = [];
    const initialUser = []; // 跟 rebuilt 一一對應，找不到的題目也要佔位，避免作答錯位

    for (const item of rec.questions) {
      const subj = item.subj || '';
      const year = item.year || '';
      const roundLabel = item.roundLabel || '';
      const qid = item.id;

      let full = null;
      if (subj && year && roundLabel && qid != null) {
        const key = `${subj}|${year}|${roundLabel}`;
        if (!scopeCache[key]) {
          try {
            scopeCache[key] = await loadQuestionsForScope(subj, year, roundLabel);
          } catch (e) {
            console.error('loadQuestionsForScope failed in openRandomQuizFromRecord:', e);
            scopeCache[key] = [];
          }
        }

        const qsInScope = scopeCache[key] || [];
        if (qsInScope.length) {
          full = qsInScope.find(q => String(q.id) === String(qid)) || null;
        }
      }

      if (!full && item.fallback && (item.fallback.text || item.fallback.options)) {
        full = item.fallback;
      }
      if (!full) continue;

      // 用當時記錄的 correctAns 算 answerSet（之後改答案檔也不影響回顧）
      const caRaw = String(item.correctAns || '').toUpperCase();
      const answerSet = Array.from(new Set(
        caRaw.split(/[\/,]/).map(s => s.trim()).filter(Boolean)
      ));

      initialUser.push(String(item.userAns || '').trim().toUpperCase());
      rebuilt.push({
        id: full.id,
        text: full.text,
        options: full.options,
        image: full.image,
        images: Array.isArray(full.images)
          ? full.images
          : (full.image ? [full.image] : []),
        explanation: full.explanation,
        answerSet,
        scope: {
          subj,
          year,
          roundLabel,
        },
      });
    }

    if (!rebuilt.length) {
      alert('找不到這筆紀錄對應的題目，可能題庫已刪除或改版。');
      return;
    }


    // 直接開隨機測驗 overlay，從檢討模式開始
    openRandomQuizOverlay(rebuilt, {
      startInReviewMode: true,
      initialUser,
    });
  } catch (e) {
    console.error('openRandomQuizFromRecord 失敗：', e);
    alert('載入這筆隨機測驗紀錄時發生錯誤，請稍後再試。');
  } finally {
    // 成功或失敗都關掉遮罩
    hideRandomQuizLoading();
  }
}


// 單次隨機測驗狀態（不涉及寵物）
const randomQuizState = {
  active: false,
  questions: [],   // [{ id, text, options, image, answerSet, scope:{subj,year,roundLabel} }]
  user: {},        // { qid: 'A', ... }
  index: 0,
  reviewMode: false,
  submitCount: 0
};

/* 共用 pet-quiz 的 CSS */
function ensureRandomQuizStyle() {
  if (typeof ensurePetQuizStyle === 'function') {
    ensurePetQuizStyle();
  }
}

/* * 關閉隨機測驗本體 overlay */
function closeRandomQuizOverlay() {
  const mask = document.getElementById('random-quiz-mask');
  if (mask) mask.remove();
  randomQuizState.active = false;
}

/* * 顯示「隨機測驗作答紀錄」列表（可刪除單筆 & 回顧） */
function openRandomQuizRecordsOverlay() {
  loadRandomQuizRecords();

  const old = document.getElementById('random-quiz-records-mask');
  if (old) old.remove();

  const mask = document.createElement('div');
  mask.id = 'random-quiz-records-mask';
  mask.style.position = 'fixed';
  mask.style.inset = '0';
  mask.style.zIndex = '100191';
  mask.style.background = 'rgba(0,0,0,0.5)';
  mask.style.display = 'flex';
  mask.style.alignItems = 'center';
  mask.style.justifyContent = 'center';
  mask.style.padding = '16px';

  const card = document.createElement('div');
  card.style.background = 'var(--card, #1b1b1b)';
  card.style.color = 'var(--fg, #fff)';
  card.style.borderRadius = '14px';
  card.style.border = '1px solid var(--border, #333)';
  card.style.maxWidth = '720px';
  card.style.width = '100%';
  card.style.maxHeight = '90vh';
  card.style.padding = '16px';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.gap = '8px';
  card.style.overflow = 'auto';

  const head = document.createElement('div');
  head.style.display = 'flex';
  head.style.justifyContent = 'space-between';
  head.style.alignItems = 'center';
  head.style.gap = '8px';

  const title = document.createElement('div');
  title.textContent = '隨機測驗作答紀錄';
  title.style.fontSize = '16px';
  title.style.fontWeight = '700';

  const headRight = document.createElement('div');
  headRight.style.display = 'flex';
  headRight.style.gap = '6px';

  // 關閉按鈕
  const btnClose = document.createElement('button');
  btnClose.textContent = '關閉';
  btnClose.style.borderRadius = '9999px';
  btnClose.style.border = '1px solid var(--border, #444)';
  btnClose.style.background = 'transparent';
  btnClose.style.color = 'var(--fg, #fff)';
  btnClose.style.padding = '4px 10px';
  btnClose.style.cursor = 'pointer';
  btnClose.style.fontSize = '13px';
  btnClose.onclick = () => mask.remove();

  // 清空全部紀錄
  const btnClearAll = document.createElement('button');
  btnClearAll.textContent = '全部清除';
  btnClearAll.style.borderRadius = '9999px';
  btnClearAll.style.border = '1px solid var(--border, #444)';
  btnClearAll.style.background = 'transparent';
  btnClearAll.style.color = 'var(--muted, #aaa)';
  btnClearAll.style.padding = '4px 10px';
  btnClearAll.style.cursor = 'pointer';
  btnClearAll.style.fontSize = '13px';

  btnClearAll.onclick = () => {
    if (!randomQuizRecords.length) return;
    const ok = window.confirm('確定要刪除所有隨機測驗紀錄嗎？這個動作無法復原。');
    if (!ok) return;
    randomQuizRecords = [];
    saveRandomQuizRecords();
    mask.remove();
  };

  headRight.appendChild(btnClearAll);
  headRight.appendChild(btnClose);

  head.appendChild(title);
  head.appendChild(headRight);

  const body = document.createElement('div');
  body.style.display = 'flex';
  body.style.flexDirection = 'column';
  body.style.gap = '8px';
  body.style.fontSize = '14px';

  if (!randomQuizRecords.length) {
    const empty = document.createElement('div');
    empty.textContent = '目前還沒有隨機測驗紀錄。';
    body.appendChild(empty);
  } else {
    randomQuizRecords.forEach((rec, idx) => {
      const box = document.createElement('div');
      box.style.border = '1px solid var(--border, #333)';
      box.style.borderRadius = '10px';
      box.style.padding = '8px 10px';
      box.style.background = 'rgba(255,255,255,0.02)';
      box.style.display = 'flex';
      box.style.flexDirection = 'column';
      box.style.gap = '4px';

      // 每筆紀錄的標題列（時間、成績、回顧、刪除）
      const headLine = document.createElement('div');
      headLine.style.display = 'flex';
      headLine.style.justifyContent = 'space-between';
      headLine.style.alignItems = 'center';
      headLine.style.gap = '6px';
      headLine.style.flexWrap = 'wrap';

      const left = document.createElement('span');
      left.textContent = rec.ts || '';

      const middle = document.createElement('span');
      middle.textContent = `${rec.correctCount}/${rec.count} 題正確`;
      middle.style.flex = '0 0 auto';

      const btnReview = document.createElement('button');
      btnReview.textContent = '回顧';
      btnReview.style.borderRadius = '9999px';
      btnReview.style.border = '1px solid var(--border, #444)';
      btnReview.style.background = 'transparent';
      btnReview.style.color = 'var(--accent, #2f74ff)';
      btnReview.style.padding = '2px 8px';
      btnReview.style.cursor = 'pointer';
      btnReview.style.fontSize = '12px';
      btnReview.style.flex = '0 0 auto';
      btnReview.onclick = () => {
        try { mask.remove(); } catch {}
        openRandomQuizFromRecord(rec);
      };

      // 主頁面回顧（逐題看留言／筆記／詳解）
      const btnMainReview = document.createElement('button');
      btnMainReview.textContent = '主頁面回顧';
      btnMainReview.title = '到主頁面逐題回顧，可看留言';
      btnMainReview.style.borderRadius = '9999px';
      btnMainReview.style.border = '1px solid var(--border, #444)';
      btnMainReview.style.background = 'transparent';
      btnMainReview.style.color = 'var(--accent, #2f74ff)';
      btnMainReview.style.padding = '2px 8px';
      btnMainReview.style.cursor = 'pointer';
      btnMainReview.style.fontSize = '12px';
      btnMainReview.style.flex = '0 0 auto';
      btnMainReview.onclick = () => {
        try { mask.remove(); } catch {}
        openRandomQuizInMainPage(rec.questions || [], 0);
      };

      const btnDel = document.createElement('button');
      btnDel.textContent = '刪除這筆';
      btnDel.style.borderRadius = '9999px';
      btnDel.style.border = '1px solid var(--border, #444)';
      btnDel.style.background = 'transparent';
      btnDel.style.color = 'var(--muted, #aaa)';
      btnDel.style.padding = '2px 8px';
      btnDel.style.cursor = 'pointer';
      btnDel.style.fontSize = '12px';
      btnDel.style.flex = '0 0 auto';

      btnDel.onclick = () => {
        const ok = window.confirm('確定要刪除這筆隨機測驗紀錄嗎？');
        if (!ok) return;
        randomQuizRecords.splice(idx, 1);
        saveRandomQuizRecords();
        mask.remove();
        openRandomQuizRecordsOverlay();
      };

      headLine.appendChild(left);
      headLine.appendChild(middle);
      headLine.appendChild(btnReview);
      headLine.appendChild(btnMainReview);
      headLine.appendChild(btnDel);

      box.appendChild(headLine);

      // 題目明細
      if (Array.isArray(rec.questions) && rec.questions.length) {
        rec.questions.forEach(q => {
          const line = document.createElement('div');
          line.style.fontSize = '13px';
          line.style.color = 'var(--muted, #aaa)';

          const parts = [];
          if (q.subj) parts.push(q.subj);
          if (q.year) parts.push(`${q.year} 年`);
          if (q.roundLabel) parts.push(` ${q.roundLabel} `);
          if (q.id != null) parts.push(`第 ${q.id} 題`);
          const src = parts.join('  ') || '來源未知';

          const ua = q.userAns || '-';
          const ca = q.correctAns || '-';

          line.textContent = `${src}｜作答：${ua}｜正解：${ca}`;
          box.appendChild(line);
        });
      }

      body.appendChild(box);
    });
  }

  card.appendChild(head);
  card.appendChild(body);
  mask.appendChild(card);
  document.body.appendChild(mask);

  mask.addEventListener('click', e => {
    if (e.target === mask) mask.remove();
  });
}


// 隨機測驗載入中遮罩
function showRandomQuizLoading(message) {
  // 已存在就不重建
  if (document.getElementById('random-quiz-loading-mask')) return;

  const mask = document.createElement('div');
  mask.id = 'random-quiz-loading-mask';
  mask.style.position = 'fixed';
  mask.style.inset = '0';
  mask.style.zIndex = '100195';
  mask.style.background = 'rgba(0,0,0,0.6)';
  mask.style.display = 'flex';
  mask.style.alignItems = 'center';
  mask.style.justifyContent = 'center';
  mask.style.padding = '16px';

  const box = document.createElement('div');
  box.style.background = 'var(--card, #1b1b1b)';
  box.style.color = 'var(--fg, #fff)';
  box.style.borderRadius = '12px';
  box.style.border = '1px solid var(--border, #333)';
  box.style.padding = '16px 20px';
  box.style.fontSize = '14px';
  box.style.display = 'flex';
  box.style.alignItems = 'center';
  box.style.gap = '8px';

  const dot = document.createElement('span');
  dot.textContent = '●';
  dot.style.color = 'var(--accent, #2f74ff)';
  dot.style.fontSize = '18px';

  const text = document.createElement('span');
  text.textContent = message || '隨機題目載入中，請稍候…';

  box.appendChild(dot);
  box.appendChild(text);
  mask.appendChild(box);
  document.body.appendChild(mask);
}

function hideRandomQuizLoading() {
  const mask = document.getElementById('random-quiz-loading-mask');
  if (mask) {
    try { mask.remove(); } catch {}
  }
}
// 跨科別隨機測驗：先勾選要抽的科目（可複選）
function openRandomQuizCrossSubjectOverlay(questionCount, preselectedYears) {
  // 先移除殘留的
  const old = document.getElementById('random-quiz-cross-mask');
  if (old) {
    try { old.remove(); } catch {}
  }

  const mask = document.createElement('div');
  mask.id = 'random-quiz-cross-mask';
  mask.style.position = 'fixed';
  mask.style.inset = '0';
  mask.style.zIndex = '100192';
  mask.style.background = 'rgba(0, 0, 0, 0.6)';
  mask.style.display = 'flex';
  mask.style.alignItems = 'center';
  mask.style.justifyContent = 'center';
  mask.style.padding = '16px';

  const card = document.createElement('div');
  card.style.background = 'var(--card, #1b1b1b)';
  card.style.color = 'var(--fg, #fff)';
  card.style.borderRadius = '14px';
  card.style.border = '1px solid var(--border, #333)';
  card.style.maxWidth = '420px';
  card.style.width = '100%';
  card.style.padding = '16px';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.gap = '10px';

  const title = document.createElement('div');
  title.textContent = '請勾選要抽題的科目';
  title.style.fontSize = '16px';
  title.style.fontWeight = '700';

  const hint = document.createElement('div');
  hint.textContent = '例如：病理 + 藥理 + 普通疾病等，至少勾選一個科目。';
  hint.style.fontSize = '13px';
  hint.style.color = 'var(--muted, #aaa)';

  const list = document.createElement('div');
  list.style.display = 'flex';
  list.style.flexDirection = 'column';
  list.style.gap = '6px';
  list.style.maxHeight = '55vh';
  list.style.overflow = 'auto';
  list.style.marginTop = '4px';
  list.style.marginBottom = '4px';

  // 從 subjectSel 產生科目勾選清單
  if (subjectSel) {
    const seen = new Set();
    Array.from(subjectSel.options || []).forEach(opt => {
      const value = String(opt.value || '').trim();
      if (!value || seen.has(value)) return;
      seen.add(value);

      const labelText = (opt.textContent || opt.label || value).trim() || value;

      const row = document.createElement('label');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      row.style.fontSize = '14px';

      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.value = value;
      cb.checked = true; // 預設全部勾選

      const span = document.createElement('span');
      span.textContent = labelText;

      row.appendChild(cb);
      row.appendChild(span);
      list.appendChild(row);
    });
  }

  const rowButtons = document.createElement('div');
  rowButtons.style.display = 'flex';
  rowButtons.style.justifyContent = 'flex-end';
  rowButtons.style.gap = '8px';
  rowButtons.style.marginTop = '8px';

  const btnCancel = document.createElement('button');
  btnCancel.textContent = '取消';
  btnCancel.style.padding = '6px 12px';
  btnCancel.style.borderRadius = '9999px';
  btnCancel.style.border = '1px solid var(--border, #444)';
  btnCancel.style.background = 'transparent';
  btnCancel.style.color = 'var(--fg, #fff)';
  btnCancel.style.cursor = 'pointer';
  btnCancel.style.fontSize = '14px';
  btnCancel.onclick = () => {
    try { mask.remove(); } catch {}
  };

  const btnOk = document.createElement('button');
  btnOk.textContent = '開始隨機測驗';
  btnOk.style.padding = '6px 12px';
  btnOk.style.borderRadius = '9999px';
  btnOk.style.border = '1px solid var(--accent, #2f74ff)';
  btnOk.style.background = 'var(--accent, #2f74ff)';
  btnOk.style.color = '#fff';
  btnOk.style.cursor = 'pointer';
  btnOk.style.fontSize = '14px';

  btnOk.onclick = async () => {
    const checked = Array.from(
      list.querySelectorAll('input[type="checkbox"]:checked')
    ).map(cb => String(cb.value || '').trim())
     .filter(Boolean);

    if (!checked.length) {
      alert('請至少勾選一個科目');
      return;
    }
    const checkedYears = Array.from(new Set(
      (Array.isArray(preselectedYears) ? preselectedYears : getAllYearValuesForCurrentSubject())
        .map(v => String(v || '').trim())
        .filter(Boolean)
    ));

    if (!checkedYears.length) {
      alert('請至少選擇一個年份！');
      return;
    }
    
    try { mask.remove(); } catch {}

    // 開始抽題
    showRandomQuizLoading('隨機抽題中，請稍候…');
    try {
      const qs = await buildCrossVolumeQuizQuestions(questionCount, { 
                subjects: checked,
                years: checkedYears // 選好的年份
      });
      if (!qs || !qs.length) {
        alert('找不到符合條件的題目 QQ');
        return;
      }
      openRandomQuizOverlay(qs);
    } catch (e) {
      console.error('cross-subject random quiz failed', e);
      alert('抽題時發生錯誤 QQ');
    } finally {
      hideRandomQuizLoading();
    }
  };

  rowButtons.appendChild(btnCancel);
  rowButtons.appendChild(btnOk);

  card.appendChild(title);
  card.appendChild(hint);
  card.appendChild(list);

  card.appendChild(rowButtons);

  mask.appendChild(card);
  document.body.appendChild(mask);

  // 點遮罩空白處關閉
  mask.addEventListener('click', (e) => {
    if (e.target === mask) {
      try { mask.remove(); } catch {}
    }
  });
}


/* 隨機測驗準備視窗：科目與年份下拉選單（支援單選／複選／全選）+ 題數 + 作答紀錄 */
const RQ_SCOPE_PREF_KEY = 'ntuvm_rq_scope_v1';
function openRandomQuizPrepOverlay() {
  ensureRandomQuizStyle();
  loadRandomQuizRecords();

  const old = document.getElementById('random-quiz-prep-mask');
  if (old) old.remove();

  const mask = document.createElement('div');
  mask.id = 'random-quiz-prep-mask';
  mask.style.position = 'fixed';
  mask.style.inset = '0';
  mask.style.zIndex = '100193';
  mask.style.background = 'rgba(0,0,0,0.5)';
  mask.style.display = 'flex';
  mask.style.alignItems = 'center';
  mask.style.justifyContent = 'center';
  mask.style.padding = '16px';

  const card = document.createElement('div');
  card.style.background = 'var(--card, #1b1b1b)';
  card.style.color = 'var(--fg, #fff)';
  card.style.borderRadius = '14px';
  card.style.border = '1px solid var(--border, #333)';
  card.style.maxWidth = '430px';
  card.style.width = '100%';
  card.style.maxHeight = '90dvh';
  card.style.overflowY = 'auto';
  card.style.padding = '16px';
  card.style.display = 'flex';
  card.style.flexDirection = 'column';
  card.style.gap = '12px';

  // 收集可用科目與年份清單
  const allSubjectOpts = [];
  if (subjectSel) {
    const seenSubj = new Set();
    Array.from(subjectSel.options || []).forEach(opt => {
      const value = String(opt.value || '').trim();
      if (!value || seenSubj.has(value)) return;
      seenSubj.add(value);
      const label = (opt.textContent || opt.label || value).trim() || value;
      allSubjectOpts.push({ value, label });
    });
  }
  const subjLabelMap = new Map(allSubjectOpts.map(o => [o.value, o.label]));

  const allYearOpts = yearSel
    ? Array.from(yearSel.options || []).map(o => String(o.value || '').trim()).filter(Boolean)
    : [];
  const sortedYearsDesc = allYearOpts.slice().sort((a, b) => Number(b) - Number(a));

  const mainCurSubj = String((subjectSel && subjectSel.value) || (allSubjectOpts[0] && allSubjectOpts[0].value) || '').trim();
  const mainCurYear = String((yearSel && yearSel.value) || sortedYearsDesc[0] || '').trim();

  // 初始狀態（若主畫面未切換科目/年份，沿用上次在隨機測驗選的範圍，方便從我的寵物連續刷題）
  let selectedSubjects = new Set(mainCurSubj ? [mainCurSubj] : (allSubjectOpts[0] ? [allSubjectOpts[0].value] : []));
  let subjMulti = false;
  let selectedYears = new Set(mainCurYear ? [mainCurYear] : (sortedYearsDesc[0] ? [sortedYearsDesc[0]] : []));
  let yearMulti = false;
  let openMenu = ''; // '' | 'subject' | 'year'

  try {
    const rawPref = localStorage.getItem(RQ_SCOPE_PREF_KEY);
    if (rawPref) {
      const pref = JSON.parse(rawPref);
      if (pref && pref.subjSnap === mainCurSubj && Array.isArray(pref.subjects)) {
        const validSubjs = pref.subjects.filter(v => subjLabelMap.has(v));
        if (validSubjs.length) {
          selectedSubjects = new Set(validSubjs);
          subjMulti = !!pref.subjMulti || validSubjs.length > 1;
        }
      }
      if (pref && pref.yearSnap === mainCurYear && Array.isArray(pref.years)) {
        const validYears = pref.years.filter(y => allYearOpts.includes(String(y)));
        if (validYears.length) {
          selectedYears = new Set(validYears.map(String));
          yearMulti = !!pref.yearMulti || validYears.length > 1;
        }
      }
    }
  } catch (e) {}

  function saveScopePref() {
    try {
      localStorage.setItem(RQ_SCOPE_PREF_KEY, JSON.stringify({
        subjSnap: mainCurSubj,
        yearSnap: mainCurYear,
        subjects: Array.from(selectedSubjects),
        subjMulti,
        years: Array.from(selectedYears),
        yearMulti,
      }));
    } catch (e) {}
  }

  function formatYearSummary() {
    const arr = Array.from(selectedYears);
    if (!arr.length) return '請選年份';
    if (arr.length === allYearOpts.length && allYearOpts.length > 1) return '全部年份';
    if (arr.length === 1) return `${arr[0]}年`;
    const nums = arr.map(Number).sort((a, b) => a - b);
    let consecutive = true;
    for (let i = 1; i < nums.length; i++) {
      if (nums[i] !== nums[i - 1] + 1) { consecutive = false; break; }
    }
    if (consecutive) return `${nums[0]}–${nums[nums.length - 1]}年`;
    return `已選 ${arr.length} 年`;
  }

  function formatSubjectSummary() {
    const arr = Array.from(selectedSubjects);
    if (!arr.length) return '請選科目';
    if (arr.length === allSubjectOpts.length && allSubjectOpts.length > 1) return `全部科目（${arr.length}科）`;
    if (arr.length === 1) return subjLabelMap.get(arr[0]) || arr[0];
    return `已選 ${arr.length} 科`;
  }

  // 同一橫列：左「科目選單」＋ 右「年份選單」
  const rowScope = document.createElement('div');
  rowScope.style.display = 'flex';
  rowScope.style.gap = '8px';

  const styleScopeBtn = (b) => {
    b.style.flex = '1';
    b.style.minWidth = '0';
    b.style.padding = '9px 10px';
    b.style.borderRadius = '12px';
    b.style.border = '1px solid var(--border, #444)';
    b.style.cursor = 'pointer';
    b.style.fontSize = '14px';
    b.style.fontWeight = '700';
    b.style.whiteSpace = 'nowrap';
    b.style.overflow = 'hidden';
    b.style.textOverflow = 'ellipsis';
  };

  const btnSubject = document.createElement('button');
  btnSubject.setAttribute('data-rq-subj-btn', '1');
  styleScopeBtn(btnSubject);

  const btnYear = document.createElement('button');
  btnYear.setAttribute('data-rq-year-btn', '1');
  styleScopeBtn(btnYear);

  rowScope.appendChild(btnSubject);
  rowScope.appendChild(btnYear);

  // ===== 科目展開選單 =====
  const subjectPanel = document.createElement('div');
  subjectPanel.id = 'rq-subject-panel';
  subjectPanel.style.display = 'none';
  subjectPanel.style.flexDirection = 'column';
  subjectPanel.style.gap = '8px';
  subjectPanel.style.padding = '10px';
  subjectPanel.style.border = '1px solid var(--border, #333)';
  subjectPanel.style.borderRadius = '12px';
  subjectPanel.style.background = 'var(--pill, rgba(255,255,255,0.03))';

  const subjectHead = document.createElement('div');
  subjectHead.style.display = 'flex';
  subjectHead.style.alignItems = 'center';
  subjectHead.style.gap = '10px';
  subjectHead.style.flexWrap = 'wrap';

  const subjectHint = document.createElement('div');
  subjectHint.style.fontSize = '13px';
  subjectHint.style.fontWeight = '600';
  subjectHint.style.color = 'var(--muted, #aaa)';
  subjectHint.style.marginRight = 'auto';

  const mkHeadCheck = (labelText, attrName) => {
    const lbl = document.createElement('label');
    lbl.style.display = 'inline-flex';
    lbl.style.alignItems = 'center';
    lbl.style.gap = '4px';
    lbl.style.fontSize = '13px';
    lbl.style.cursor = 'pointer';
    lbl.style.userSelect = 'none';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.setAttribute(attrName, '1');
    cb.style.cursor = 'pointer';
    lbl.appendChild(cb);
    lbl.appendChild(document.createTextNode(labelText));
    return { lbl, cb };
  };

  const subjMultiCtrl = mkHeadCheck('複選', 'data-rq-subj-multi');
  const subjAllCtrl = mkHeadCheck('全選', 'data-rq-subj-all');
  subjectHead.appendChild(subjectHint);
  subjectHead.appendChild(subjMultiCtrl.lbl);
  subjectHead.appendChild(subjAllCtrl.lbl);

  const subjectList = document.createElement('div');
  subjectList.style.display = 'grid';
  subjectList.style.gridTemplateColumns = '1fr 1fr';
  subjectList.style.gap = '6px';
  subjectList.style.maxHeight = '32vh';
  subjectList.style.overflowY = 'auto';

  const subjDoneRow = document.createElement('div');
  subjDoneRow.style.display = 'none';
  subjDoneRow.style.justifyContent = 'flex-end';
  const btnSubjDone = document.createElement('button');
  btnSubjDone.textContent = '完成';
  btnSubjDone.style.padding = '5px 14px';
  btnSubjDone.style.borderRadius = '9999px';
  btnSubjDone.style.border = 'none';
  btnSubjDone.style.background = 'var(--accent, #2f74ff)';
  btnSubjDone.style.color = '#fff';
  btnSubjDone.style.fontSize = '13px';
  btnSubjDone.style.fontWeight = '700';
  btnSubjDone.style.cursor = 'pointer';
  btnSubjDone.onclick = () => { openMenu = ''; refreshScopeUI(); };
  subjDoneRow.appendChild(btnSubjDone);

  subjectPanel.appendChild(subjectHead);
  subjectPanel.appendChild(subjectList);
  subjectPanel.appendChild(subjDoneRow);

  // ===== 年份展開選單 =====
  const yearPanel = document.createElement('div');
  yearPanel.id = 'rq-year-panel';
  yearPanel.style.display = 'none';
  yearPanel.style.flexDirection = 'column';
  yearPanel.style.gap = '8px';
  yearPanel.style.padding = '10px';
  yearPanel.style.border = '1px solid var(--border, #333)';
  yearPanel.style.borderRadius = '12px';
  yearPanel.style.background = 'var(--pill, rgba(255,255,255,0.03))';

  const yearHead = document.createElement('div');
  yearHead.style.display = 'flex';
  yearHead.style.alignItems = 'center';
  yearHead.style.gap = '10px';
  yearHead.style.flexWrap = 'wrap';

  const yearHint = document.createElement('div');
  yearHint.style.fontSize = '13px';
  yearHint.style.fontWeight = '600';
  yearHint.style.color = 'var(--muted, #aaa)';
  yearHint.style.marginRight = 'auto';

  const yearMultiCtrl = mkHeadCheck('複選', 'data-rq-year-multi');
  const yearAllCtrl = mkHeadCheck('全選', 'data-rq-year-all');
  yearHead.appendChild(yearHint);
  yearHead.appendChild(yearMultiCtrl.lbl);
  yearHead.appendChild(yearAllCtrl.lbl);

  // 年份快捷鍵（放在展開的年份選單內，清爽不佔版面）
  const yearQuickRow = document.createElement('div');
  yearQuickRow.style.display = 'flex';
  yearQuickRow.style.gap = '6px';
  [
    { label: '近三年', years: sortedYearsDesc.slice(0, 3) },
    { label: '近五年', years: sortedYearsDesc.slice(0, 5) },
  ].forEach(preset => {
    const qb = document.createElement('button');
    qb.textContent = preset.label;
    qb.setAttribute('data-rq-year-preset', preset.label);
    qb.style.flex = '1';
    qb.style.padding = '5px 0';
    qb.style.borderRadius = '8px';
    qb.style.border = '1px solid var(--border, #444)';
    qb.style.background = 'transparent';
    qb.style.color = 'var(--fg, #fff)';
    qb.style.fontSize = '12px';
    qb.style.cursor = 'pointer';
    qb.onclick = () => {
      yearMulti = true;
      selectedYears = new Set(preset.years.map(String));
      saveScopePref();
      refreshScopeUI();
    };
    yearQuickRow.appendChild(qb);
  });

  const yearListContainer = document.createElement('div');
  yearListContainer.style.display = 'grid';
  yearListContainer.style.gridTemplateColumns = 'repeat(3, 1fr)';
  yearListContainer.style.gap = '6px';
  yearListContainer.style.maxHeight = '28vh';
  yearListContainer.style.overflowY = 'auto';

  const yearDoneRow = document.createElement('div');
  yearDoneRow.style.display = 'none';
  yearDoneRow.style.justifyContent = 'flex-end';
  const btnYearDone = document.createElement('button');
  btnYearDone.textContent = '完成';
  btnYearDone.style.padding = '5px 14px';
  btnYearDone.style.borderRadius = '9999px';
  btnYearDone.style.border = 'none';
  btnYearDone.style.background = 'var(--accent, #2f74ff)';
  btnYearDone.style.color = '#fff';
  btnYearDone.style.fontSize = '13px';
  btnYearDone.style.fontWeight = '700';
  btnYearDone.style.cursor = 'pointer';
  btnYearDone.onclick = () => { openMenu = ''; refreshScopeUI(); };
  yearDoneRow.appendChild(btnYearDone);

  yearPanel.appendChild(yearHead);
  yearPanel.appendChild(yearQuickRow);
  yearPanel.appendChild(yearListContainer);
  yearPanel.appendChild(yearDoneRow);

  function renderSubjectItems() {
    subjectList.innerHTML = '';
    allSubjectOpts.forEach(opt => {
      const checked = selectedSubjects.has(opt.value);
      if (subjMulti) {
        const lbl = document.createElement('label');
        lbl.setAttribute('data-rq-subj-item', opt.value);
        lbl.style.display = 'flex';
        lbl.style.alignItems = 'center';
        lbl.style.gap = '6px';
        lbl.style.padding = '7px 8px';
        lbl.style.borderRadius = '9px';
        lbl.style.border = '1px solid ' + (checked ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');
        lbl.style.background = checked ? 'rgba(47,116,255,0.14)' : 'transparent';
        lbl.style.fontSize = '13px';
        lbl.style.cursor = 'pointer';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = opt.value;
        cb.checked = checked;
        cb.addEventListener('change', () => {
          if (cb.checked) selectedSubjects.add(opt.value);
          else selectedSubjects.delete(opt.value);
          saveScopePref();
          refreshScopeUI();
        });
        const sp = document.createElement('span');
        sp.textContent = opt.label;
        lbl.appendChild(cb);
        lbl.appendChild(sp);
        subjectList.appendChild(lbl);
      } else {
        const b = document.createElement('button');
        b.setAttribute('data-rq-subj-item', opt.value);
        b.textContent = opt.label;
        b.style.padding = '8px 6px';
        b.style.borderRadius = '9px';
        b.style.border = '1px solid ' + (checked ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');
        b.style.background = checked ? 'var(--accent, #2f74ff)' : 'transparent';
        b.style.color = checked ? '#fff' : 'var(--fg, #fff)';
        b.style.fontSize = '13px';
        b.style.fontWeight = checked ? '700' : '500';
        b.style.cursor = 'pointer';
        b.onclick = () => {
          selectedSubjects = new Set([opt.value]);
          openMenu = '';
          saveScopePref();
          refreshScopeUI();
        };
        subjectList.appendChild(b);
      }
    });
  }

  function renderYearItems() {
    yearListContainer.innerHTML = '';
    allYearOpts.forEach(y => {
      const checked = selectedYears.has(y);
      if (yearMulti) {
        const lbl = document.createElement('label');
        lbl.setAttribute('data-rq-year-item', y);
        lbl.style.display = 'flex';
        lbl.style.alignItems = 'center';
        lbl.style.justifyContent = 'center';
        lbl.style.gap = '4px';
        lbl.style.padding = '6px 4px';
        lbl.style.borderRadius = '9px';
        lbl.style.border = '1px solid ' + (checked ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');
        lbl.style.background = checked ? 'rgba(47,116,255,0.14)' : 'transparent';
        lbl.style.fontSize = '13px';
        lbl.style.cursor = 'pointer';
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.value = y;
        cb.checked = checked;
        cb.addEventListener('change', () => {
          if (cb.checked) selectedYears.add(y);
          else selectedYears.delete(y);
          saveScopePref();
          refreshScopeUI();
        });
        lbl.appendChild(cb);
        lbl.appendChild(document.createTextNode(y + '年'));
        yearListContainer.appendChild(lbl);
      } else {
        const b = document.createElement('button');
        b.setAttribute('data-rq-year-item', y);
        b.textContent = y + '年';
        b.style.padding = '7px 4px';
        b.style.borderRadius = '9px';
        b.style.border = '1px solid ' + (checked ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');
        b.style.background = checked ? 'var(--accent, #2f74ff)' : 'transparent';
        b.style.color = checked ? '#fff' : 'var(--fg, #fff)';
        b.style.fontSize = '13px';
        b.style.fontWeight = checked ? '700' : '500';
        b.style.cursor = 'pointer';
        b.onclick = () => {
          selectedYears = new Set([y]);
          openMenu = '';
          saveScopePref();
          refreshScopeUI();
        };
        yearListContainer.appendChild(b);
      }
    });
  }

  function refreshScopeUI() {
    // 科目觸發按鈕
    const subjOpen = openMenu === 'subject';
    const subjEmpty = selectedSubjects.size === 0;
    btnSubject.textContent = `${formatSubjectSummary()} ${subjOpen ? '▴' : '▾'}`;
    btnSubject.setAttribute('aria-expanded', subjOpen ? 'true' : 'false');
    btnSubject.style.background = subjOpen ? 'var(--accent, #2f74ff)' : 'var(--pill, #222)';
    btnSubject.style.color = subjOpen ? '#fff' : (subjEmpty ? '#ff6b6b' : 'var(--fg, #fff)');
    btnSubject.style.borderColor = subjEmpty ? '#ff6b6b' : (subjOpen ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');

    // 年份觸發按鈕
    const yearOpen = openMenu === 'year';
    const yearEmpty = selectedYears.size === 0;
    btnYear.textContent = `${formatYearSummary()} ${yearOpen ? '▴' : '▾'}`;
    btnYear.setAttribute('aria-expanded', yearOpen ? 'true' : 'false');
    btnYear.style.background = yearOpen ? 'var(--accent, #2f74ff)' : 'var(--pill, #222)';
    btnYear.style.color = yearOpen ? '#fff' : (yearEmpty ? '#ff6b6b' : 'var(--fg, #fff)');
    btnYear.style.borderColor = yearEmpty ? '#ff6b6b' : (yearOpen ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');

    // 展開狀態（一次只展開一個，介面簡潔不拉長）
    subjectPanel.style.display = subjOpen ? 'flex' : 'none';
    yearPanel.style.display = yearOpen ? 'flex' : 'none';

    // 科目表頭狀態
    subjMultiCtrl.cb.checked = subjMulti;
    subjAllCtrl.cb.checked = allSubjectOpts.length > 0 && selectedSubjects.size === allSubjectOpts.length;
    if (subjEmpty) {
      subjectHint.textContent = '請至少選一個科目';
      subjectHint.style.color = '#ff6b6b';
    } else if (subjMulti) {
      subjectHint.textContent = `已選 ${selectedSubjects.size} / ${allSubjectOpts.length} 科`;
      subjectHint.style.color = 'var(--muted, #aaa)';
    } else {
      subjectHint.textContent = '點選切換科目';
      subjectHint.style.color = 'var(--muted, #aaa)';
    }
    subjDoneRow.style.display = subjMulti ? 'flex' : 'none';

    // 年份表頭狀態
    yearMultiCtrl.cb.checked = yearMulti;
    yearAllCtrl.cb.checked = allYearOpts.length > 0 && selectedYears.size === allYearOpts.length;
    if (yearEmpty) {
      yearHint.textContent = '請至少選一個年份';
      yearHint.style.color = '#ff6b6b';
    } else if (yearMulti) {
      yearHint.textContent = `已選 ${selectedYears.size} / ${allYearOpts.length} 年`;
      yearHint.style.color = 'var(--muted, #aaa)';
    } else {
      yearHint.textContent = '點選切換年份';
      yearHint.style.color = 'var(--muted, #aaa)';
    }
    yearDoneRow.style.display = yearMulti ? 'flex' : 'none';

    if (subjOpen) renderSubjectItems();
    if (yearOpen) renderYearItems();
  }

  btnSubject.onclick = () => {
    openMenu = openMenu === 'subject' ? '' : 'subject';
    refreshScopeUI();
  };
  btnYear.onclick = () => {
    openMenu = openMenu === 'year' ? '' : 'year';
    refreshScopeUI();
  };

  subjMultiCtrl.cb.addEventListener('change', () => {
    subjMulti = !!subjMultiCtrl.cb.checked;
    if (!subjMulti) {
      const keep = Array.from(selectedSubjects)[0] || mainCurSubj || (allSubjectOpts[0] && allSubjectOpts[0].value);
      selectedSubjects = new Set(keep ? [keep] : []);
    }
    saveScopePref();
    refreshScopeUI();
  });
  subjAllCtrl.cb.addEventListener('change', () => {
    if (subjAllCtrl.cb.checked) {
      subjMulti = true;
      selectedSubjects = new Set(allSubjectOpts.map(o => o.value));
    } else {
      selectedSubjects = new Set();
    }
    saveScopePref();
    refreshScopeUI();
  });

  yearMultiCtrl.cb.addEventListener('change', () => {
    yearMulti = !!yearMultiCtrl.cb.checked;
    if (!yearMulti) {
      const keep = Array.from(selectedYears)[0] || mainCurYear || sortedYearsDesc[0];
      selectedYears = new Set(keep ? [keep] : []);
    }
    saveScopePref();
    refreshScopeUI();
  });
  yearAllCtrl.cb.addEventListener('change', () => {
    if (yearAllCtrl.cb.checked) {
      yearMulti = true;
      selectedYears = new Set(allYearOpts.slice());
    } else {
      selectedYears = new Set();
    }
    saveScopePref();
    refreshScopeUI();
  });

  refreshScopeUI();

  const title = document.createElement('div');
  title.textContent = '隨機測驗';
  title.style.fontWeight = '700';
  title.style.fontSize = '16px';

  const countLbl = document.createElement('div');
  countLbl.textContent = '選擇題數';
  countLbl.style.fontWeight = '700';
  countLbl.style.fontSize = '14px';

  const row1 = document.createElement('div');
  row1.style.display = 'flex';
  row1.style.flexWrap = 'wrap';
  row1.style.gap = '8px';

  const counts = [1, 5, 10, 15, 20];

  const makeCountBtn = (n) => {
    const btn = document.createElement('button');
    btn.textContent = n === 1 ? '1題' : String(n);
    btn.setAttribute('data-rq-count', String(n));
    btn.style.flex = '1';
    btn.style.minWidth = '0';
    btn.style.padding = '8px 0';
    btn.style.borderRadius = '9999px';
    btn.style.border = '1px solid var(--border, #444)';
    btn.style.background = 'var(--pill, #222)';
    btn.style.color = 'var(--fg, #fff)';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '14px';

    btn.onclick = async () => {
      const checkedSubjects = Array.from(selectedSubjects).filter(Boolean);
      if (!checkedSubjects.length) {
        openMenu = 'subject';
        refreshScopeUI();
        alert('請至少選擇一個科目！');
        return;
      }

      const checkedYears = Array.from(selectedYears).filter(Boolean);
      if (!checkedYears.length) {
        openMenu = 'year';
        refreshScopeUI();
        alert('請至少選擇一個年份！');
        return;
      }

      saveScopePref();

      // 關掉準備視窗並開始抽題
      try { mask.remove(); } catch {}
      showRandomQuizLoading('隨機抽題中，請稍候…');
      try {
        const qs = await buildCrossVolumeQuizQuestions(n, {
          subjects: checkedSubjects,
          years: checkedYears,
          noDup: rqNoDup(),
        });
        if (!qs || !qs.length) {
          if (rqPickQuestions.exhausted) alert('這個範圍的題目都抽完了，可到「抽題方式」按「重置已抽題目」重新開始。');
          else alert('找不到任何可用題目 QQ');
          return;
        }
        openRandomQuizOverlay(qs);
      } catch (e) {
        console.error('random quiz prep failed', e);
        alert('抽題時發生錯誤 QQ');
      } finally {
        hideRandomQuizLoading();
      }
    };

    return btn;
  };

  counts.forEach(n => row1.appendChild(makeCountBtn(n)));

  const row2 = document.createElement('div');
  row2.style.display = 'flex';
  row2.style.marginTop = '4px';

  const btnRecords2 = document.createElement('button');
  btnRecords2.textContent = '隨機測驗作答紀錄';
  btnRecords2.style.flex = '1';
  btnRecords2.style.padding = '8px 0';
  btnRecords2.style.borderRadius = '9999px';
  btnRecords2.style.border = '1px solid var(--border, #444)';
  btnRecords2.style.background = 'transparent';
  btnRecords2.style.color = 'var(--accent, #2f74ff)';
  btnRecords2.style.cursor = 'pointer';
  btnRecords2.style.fontSize = '14px';
  btnRecords2.onclick = () => {
    mask.remove();
    openRandomQuizRecordsOverlay();
  };

  const row3 = document.createElement('div');
  row3.style.display = 'flex';
  row3.style.justifyContent = 'flex-end';

  const btnCancel = document.createElement('button');
  btnCancel.textContent = '關閉';
  btnCancel.style.padding = '6px 12px';
  btnCancel.style.borderRadius = '9999px';
  btnCancel.style.border = '1px solid var(--border, #444)';
  btnCancel.style.background = 'transparent';
  btnCancel.style.color = 'var(--fg, #fff)';
  btnCancel.style.cursor = 'pointer';
  btnCancel.style.fontSize = '14px';
  btnCancel.onclick = () => mask.remove();

  row2.appendChild(btnRecords2);
  row3.appendChild(btnCancel);

  card.appendChild(title);
  card.appendChild(rowScope);
  card.appendChild(subjectPanel);
  card.appendChild(yearPanel);
  const rowMode = document.createElement('div');
  rowMode.style.display = 'flex';
  rowMode.style.flexWrap = 'wrap';
  rowMode.style.gap = '8px';
  rowMode.style.alignItems = 'center';
  const modeLbl = document.createElement('div');
  modeLbl.textContent = '抽題方式';
  modeLbl.style.fontWeight = '700';
  modeLbl.style.fontSize = '14px';
  modeLbl.style.width = '100%';
  const mkModeBtn = (label, noDup) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.flex = '1';
    b.style.minWidth = '0';
    b.style.padding = '8px 0';
    b.style.borderRadius = '9999px';
    b.style.cursor = 'pointer';
    b.style.fontSize = '14px';
    b.onclick = () => { rqSetNoDup(noDup); refreshModeUI(); };
    b.__noDup = noDup;
    return b;
  };
  const btnModeDup = mkModeBtn('可重複', false);
  const btnModeNoDup = mkModeBtn('不重複', true);
  const btnModeReset = document.createElement('button');
  btnModeReset.style.width = '100%';
  btnModeReset.style.padding = '6px 0';
  btnModeReset.style.borderRadius = '9999px';
  btnModeReset.style.border = '1px solid var(--border, #444)';
  btnModeReset.style.background = 'transparent';
  btnModeReset.style.color = 'var(--muted, #aaa)';
  btnModeReset.style.cursor = 'pointer';
  btnModeReset.style.fontSize = '13px';
  btnModeReset.onclick = () => {
    if (!window.confirm('清除已抽過的題目紀錄？')) return;
    try { localStorage.removeItem(RQ_DRAWN_KEY); } catch (e) {}
    refreshModeUI();
    rqToast('已重置已抽題目');
  };
  function refreshModeUI() {
    const nd = rqNoDup();
    [btnModeDup, btnModeNoDup].forEach(b => {
      const on = (b.__noDup === nd);
      b.style.border = '1px solid ' + (on ? 'var(--accent, #2f74ff)' : 'var(--border, #444)');
      b.style.background = on ? 'var(--accent, #2f74ff)' : 'transparent';
      b.style.color = on ? '#fff' : 'var(--fg, #fff)';
    });
    btnModeReset.style.display = nd ? '' : 'none';
    btnModeReset.textContent = '重置已抽題目（已抽 ' + Object.keys(rqLoadDrawn()).length + ' 題）';
  }
  rowMode.appendChild(modeLbl);
  rowMode.appendChild(btnModeDup);
  rowMode.appendChild(btnModeNoDup);
  rowMode.appendChild(btnModeReset);
  refreshModeUI();
  card.appendChild(rowMode);
  card.appendChild(countLbl);
  card.appendChild(row1);
  card.appendChild(row2);
  card.appendChild(row3);
  mask.appendChild(card);
  document.body.appendChild(mask);

  mask.addEventListener('click', e => {
    if (e.target === mask) mask.remove();
  });
}
window.openRandomQuizPrepOverlay = openRandomQuizPrepOverlay;


// 初始化隨機測驗紀錄
try {
  loadRandomQuizRecords();
} catch (e) {
  console.error('初始化隨機測驗紀錄失敗：', e);
}


function openPetQuizOverlay(petKey) {
  ensurePetQuizStyle();

  const old = document.getElementById('pet-quiz-mask');
  if (old) old.remove();

  const mask = document.createElement('div');
  mask.id = 'pet-quiz-mask';
  mask.className = 'pet-quiz-mask';

  const card = document.createElement('div');
  card.className = 'pet-quiz-card';

  card.innerHTML = `
    <div class="pet-quiz-head">
      <div class="pet-quiz-title">餵食</div>
      <div class="pet-quiz-sub">
        隨機抽五題，全對才能餵食！<br>
        目前動物：<span id="pet-quiz-pet-label"></span>
      </div>
    </div>
    <div class="pet-quiz-body">
      <div class="pet-quiz-qnum" id="pet-quiz-qnum"></div>
      <div class="pet-quiz-qtext" id="pet-quiz-qtext"></div>
      <img class="pet-quiz-qimg" id="pet-quiz-qimg" style="display:none;" />
      <div class="pet-quiz-qimgs" id="pet-quiz-qimgs"></div>
      <div class="pet-quiz-opts" id="pet-quiz-opts"></div>
    </div>
    <div class="pet-quiz-foot">
      <button class="pet-quiz-btn" id="pet-quiz-prev">上一題</button>
      <button class="pet-quiz-btn" id="pet-quiz-next">下一題</button>
      <button class="pet-quiz-btn" id="pet-quiz-reset">重新作答</button>
      <button class="pet-quiz-btn pet-quiz-btn-danger" id="pet-quiz-cancel">放棄餵食</button>
      <button class="pet-quiz-btn pet-quiz-btn-primary" id="pet-quiz-submit">交卷</button>
    </div>
  `;

  mask.appendChild(card);
  document.body.appendChild(mask);

  const btnPrev = document.getElementById('pet-quiz-prev');
  const btnNext = document.getElementById('pet-quiz-next');
  const btnSubmit = document.getElementById('pet-quiz-submit');
  const btnCancel = document.getElementById('pet-quiz-cancel');
  const btnReset = document.getElementById('pet-quiz-reset'); 

  if (btnPrev) btnPrev.onclick = () => stepPetQuiz(-1);
  if (btnNext) btnNext.onclick = () => stepPetQuiz(1);
  if (btnSubmit) btnSubmit.onclick = () => submitPetQuiz();
  if (btnCancel) btnCancel.onclick = () => closePetQuizOverlay(false);
  if (btnReset) btnReset.onclick = () => resetPetQuizAnswers(); 
  
  const labelEl = document.getElementById('pet-quiz-pet-label');
  if (labelEl) {
    const pet = petState[petKey];
    const name = pet?.name && pet.name.trim() ? pet.name.trim() : '';
    let speciesLabel = '動物';
    if (pet?.species === 'dog') speciesLabel = '狗狗';
    else if (pet?.species === 'cat') speciesLabel = '貓貓';
    else if (pet?.species === 'cow') speciesLabel = '小牛';
    labelEl.textContent = name ? `${speciesLabel}（${name}）` : speciesLabel;
  }

  renderPetQuizQuestion();
}

function resetPetQuizAnswers() {
  if (!petQuizState.active) return;
  const ok = window.confirm('要清除這一輪的作答紀錄，重新作答嗎？');
  if (!ok) return;
  petQuizState.user = {};
  petQuizState.reviewMode = false;
  petQuizState.index = 0;
  renderPetQuizQuestion();
}


function closePetQuizOverlay(success) {
  const mask = document.getElementById('pet-quiz-mask');
  if (mask) mask.remove();
  petQuizState.active = false;
  petQuizState.petKey = null;
  petQuizState.questions = [];
  petQuizState.user = {};
  petQuizState.index = 0;
  petQuizState.reviewMode = false;
}

// 顯示目前 index 的那一題
function renderPetQuizQuestion() {
  if (!petQuizState.active || !petQuizState.questions.length) return;

  const q = petQuizState.questions[petQuizState.index];
  if (!q) return;

  const qnumEl = document.getElementById('pet-quiz-qnum');
  const qtextEl = document.getElementById('pet-quiz-qtext');
  const qimgEl = document.getElementById('pet-quiz-qimg');
  const qoptsEl = document.getElementById('pet-quiz-opts');
  const qimgsEl = document.getElementById('pet-quiz-qimgs'); // 多圖容器

  if (qnumEl) {
    const meta = q.scope || {};
    const yr = meta.year || '?';
    const rd = meta.roundLabel || '?';
    qnumEl.textContent =
      `第 ${petQuizState.index + 1} / ${petQuizState.questions.length} 題 ` ;
  }
  if (qtextEl) {
    qtextEl.textContent = String(q.text || '');
  }

  if (qimgEl) {
    if (q.image) {
      const raw = resolveImage(q.image);
      const bust = (raw.includes('?') ? '&' : '?') + 'v=' + Date.now();
      qimgEl.src = raw + bust;
      qimgEl.style.display = '';
    } else {
      qimgEl.removeAttribute('src');
      qimgEl.style.display = 'none';
    }
  }
  // 第二張之後的圖片放在 pet-quiz-qimgs
  if (qimgsEl) {
    qimgsEl.innerHTML = '';

    const imgs = Array.isArray(q.images) ? q.images : [];

    // 超過一張才畫，第一張給 qimgEl
    if (imgs.length > 1) {
      imgs.slice(1).forEach(src => {
        const url = resolveImage(src);
        if (!url) return;
        const img = document.createElement('img');
        img.src = url;
        img.alt = (q.text || '').slice(0, 40);
        qimgsEl.appendChild(img);
      });
    }
  }

  if (qoptsEl) {
    qoptsEl.innerHTML = '';
    const ua = (petQuizState.user[String(q.id)] || '').toUpperCase();
    const correctSet = new Set(q.answerSet || []);

    const letters = ['A', 'B', 'C', 'D'];
    letters.forEach(L => {
      const row = document.createElement('div');
      row.className = 'pet-quiz-opt-row';

      const rb = document.createElement('input');
      rb.type = 'radio';
      rb.name = 'pet-quiz-opt';
      rb.checked = (ua === L);
      rb.onchange = () => {
        petQuizState.user[String(q.id)] = L;
      };
      row.appendChild(rb);

      const span = document.createElement('span');
      span.textContent = `${L}. ${q.options?.[L] ?? ''}`;
      row.appendChild(span);

      if (petQuizState.reviewMode) {
        const note = document.createElement('span');
        note.className = 'pet-quiz-opt-note';
        let text = '';
        let color = '';

        if (ua === L) {
          text += '你選';
          color = '#6aa0ff';
        }
        if (correctSet.has(L)) {
          text += (text ? ' / ' : '') + '正解';
          color = '#c40000';
        }
        if (text) {
          note.textContent = text;
          note.style.color = color;
          row.appendChild(note);
        }
      }

      qoptsEl.appendChild(row);
    });
  }

  const btnPrev = document.getElementById('pet-quiz-prev');
  const btnNext = document.getElementById('pet-quiz-next');
  if (btnPrev) btnPrev.disabled = (petQuizState.index === 0);
  if (btnNext) btnNext.disabled = (petQuizState.index >= petQuizState.questions.length - 1);
}

function stepPetQuiz(delta) {
  if (!petQuizState.active || !petQuizState.questions.length) return;
  const next = petQuizState.index + delta;
  if (next < 0 || next >= petQuizState.questions.length) return;
  petQuizState.index = next;
  renderPetQuizQuestion();
}

function submitPetQuiz() {
  if (!petQuizState.active || !petQuizState.questions.length) return;

  const wrong = [];
  const unanswered = [];

  petQuizState.questions.forEach(q => {
    const qid = String(q.id);
    const ua = String(petQuizState.user[qid] || "").trim().toUpperCase();

    // 正確答案集合：
    // 1. 優先用 q.answerSet
    // 2. 否則從 state.answers[qid] 解析，支援 C/D、C,D
    let correctLetters = [];

    if (Array.isArray(q.answerSet) && q.answerSet.length) {
      correctLetters = q.answerSet.map(x =>
        String(x).trim().toUpperCase()
      );
    } else {
      const raw = String(state.answers[qid] || "").toUpperCase();
      correctLetters = raw
        .split(/[\/,]/)
        .map(x => x.trim())
        .filter(Boolean);
    }

    const correctSet = new Set(correctLetters);

    if (!ua) {
      // 完全沒作答
      unanswered.push(q);
    } else if (!correctSet.has(ua) && !correctSet.has("ALL")) {
      // 答錯，且不是 ALL 皆給分的題目
      wrong.push({
        q,
        ua,
        ca: Array.from(correctSet).join("/") || "?"
      });
    }
  });

  if (unanswered.length) {
    const ok = window.confirm(
      `還有 ${unanswered.length} 題沒作答，確定要交卷嗎？`
    );
    if (!ok) return;
  }

  // 真的交卷了
  petQuizState.submitCount = (petQuizState.submitCount || 0) + 1;

  // 全部答對 → 餵食成功
  if (!wrong.length && !unanswered.length) {
    const key = petQuizState.petKey;
    const now = new Date();

    const scopes = petQuizState.questions.map(q => q.scope || {});
    appendPetFeedRecord({
      ts: now.toLocaleString(),
      petKey: key,
      petName: petState[key]?.name || "",
      questionCount: petQuizState.questions.length,
      fromScopes: scopes,
      questions: petQuizState.questions.map(q => ({
        id: q.id,
        subj: q.scope?.subj,
        year: q.scope?.year,
        roundLabel: q.scope?.roundLabel
      }))
    });
    renderPetFeedLog();

    // 依 submitCount 發寵物幣：第 1 輪 10、第 2 輪 5、之後 0
    const n = petQuizState.submitCount;
    let reward = 0;
    if (n === 1) reward = 10;
    else if (n === 2) reward = 5;
    else reward = 0;

    if (reward > 0 && typeof addCoins === "function") {
      addCoins(reward);
      alert(`餵食成功！本輪全部答對，獎勵 🪙${reward} 寵物幣！`);
    } else {
      alert("餵食成功！");
    }

    closePetQuizOverlay(true);
    if (key) onPetFedSuccess(key);
    return;
  }

  // 還有錯題 → 進入檢討模式
  petQuizState.reviewMode = true;
  renderPetQuizQuestion();
  alert("有幾題錯了，先改完再送出一次喔。");
}


// 餵食小測驗（跨卷抽 5 題）
async function startPetQuiz(petKey) {
  const pet = petState[petKey];
  if (!pet) return;
  // 沒命名就不能餵，回到牧場初次設定
  if (!isPetNamed(petKey)) {
    alert('先幫這隻動物取個名字，再來餵食喔！');

    if (!petPanelCard) {
      openPetPanel();
    }
    // 開啟引導，預設選目前這一隻
    showPetOnboarding(petKey);
    return;
  }

  updatePetBCSFromTime(petKey);
  if (!pet.alive) {
    alert('這隻動物已經死亡，請先按「重新養一隻」。');
    renderCurrentPet();
    return;
  }

  // 至少載過一卷，onScopeChange 才能運作
  if (!yearSel || !roundSel || !subjectSel) {
    alert('目前頁面還沒準備好題庫選單，請先載入任意一卷題目。');
    return;
  }

  const qs = await buildCrossVolumeQuizQuestions(5);
  if (!qs.length) {
    alert('目前找不到可用來出題的題目（可能是答案檔沒載入成功，或題庫是空的）。');
    return;
  }

  petQuizState.active = true;
  petQuizState.petKey = petKey;
  petQuizState.questions = qs;
  petQuizState.user = {};
  petQuizState.index = 0;
  petQuizState.reviewMode = false;
  petQuizState.submitCount = 0;
  openPetQuizOverlay(petKey);
}
// 判斷餵食小考某一題是否答對：選到答案集裡任一個就算對
function isPetQuizAnswerCorrect(q, userChoice) {
  if (!userChoice) return false;
  const uc = String(userChoice).trim().toUpperCase();

  let set = null;

  // 優先用出題時算好的 answerSet
  if (Array.isArray(q.answerSet) && q.answerSet.length) {
    set = q.answerSet.map(x => String(x).trim().toUpperCase());
  } else {
    // 沒有 answerSet 就從 state.answers 解析
    const raw = String(state.answers[String(q.id)] || '').toUpperCase();
    set = raw
      .split(/[\/,]/)
      .map(x => x.trim())
      .filter(Boolean);
  }

  return set.includes(uc);
}

// 餵食成功
function onPetFedSuccess(petKey) {
  const pet = petState[petKey];
  if (!pet) return;
  if (!pet.alive) return;

  updatePetBCSFromTime(petKey);
  if (!pet.alive) {
    renderCurrentPet();
    return;
  }

  const BCS_MAX = 9;
  const HEARTS_MAX = 10;

  pet.bcs = Math.min(BCS_MAX, (Number(pet.bcs) || 0) + 1);
  pet.hearts = Math.min(HEARTS_MAX, (Number(pet.hearts) || 0) + 1);
  pet.lastFedAt = Date.now();
  pet.bcsDropCount = 0;
  pet.status = 'happy';

  savePetsToStorage();
  renderCurrentPet();

  setTimeout(() => {
    const p2 = petState[petKey];
    if (!p2 || !p2.alive) return;
    if (p2.status === 'happy') {
      p2.status = 'normal';
      savePetsToStorage();
      renderCurrentPet();
    }
  }, 3000);
}

// 餵食：進入跨卷小測驗
function onFeedPetClick() {
  const key = currentPetKey;
  const pet = petState[key];
  if (!pet) return;

  startPetQuiz(key);
}

// 加水：補滿到 100，死亡時不行
function onWaterPetClick() {
  const key = currentPetKey;
  const pet = petState[key];
  if (!pet) return;

  updatePetBCSFromTime(key);
  if (!petState[key].alive) {
    alert('這隻動物已經死亡，無法再加水，請先重新養一隻。');
    renderCurrentPet();
    return;
  }

  pet.lastWaterAt = Date.now();
  savePetsToStorage();
  renderCurrentPet();
}

// 改名：死亡時不能改，只能重養
function onRenamePetClick() {
  const key = currentPetKey;
  const pet = petState[key];
  if (!pet) return;

  updatePetBCSFromTime(key);
  if (!petState[key].alive) {
    alert('這隻動物已經死亡，如果要繼續玩，請先按「重新養一隻」。');
    renderCurrentPet();
    return;
  }

  const name = window.prompt('幫這隻動物取個名字吧：', pet.name || '');
  if (name == null) return;
  const trimmed = name.trim();
  pet.name = trimmed;
  savePetsToStorage();
  renderCurrentPet();
}

// 重養：重置這一隻的狀態（保留名字）
function onResetPetClick() {
  const key = currentPetKey;
  const pet = petState[key];
  if (!pet) return;

  const ok = window.confirm('確定要重新養一隻嗎？\\n這會重置 BCS、愛心與水量。');
  if (!ok) return;

  pet.bcs = 5;
  pet.hearts = 5;
  pet.water = 100;
  pet.lastWaterAt = Date.now();
  pet.lastFedAt = Date.now();
  pet.bcsDropCount = 0;
  pet.alive = true;
  pet.status = 'normal';

  savePetsToStorage();
  renderCurrentPet();
}
function onAdoptPetClick() {
  const key = currentPetKey;
  const pet = petState[key];
  if (!pet) return;

  const ok = window.confirm(
    '確定要把這隻動物給人領養嗎？\n這個物種的名字、狀態與餵食紀錄都會被清除喔！'
  );
  if (!ok) return;

  // 1. 重設成初始狀態（保留 species）
  pet.name = '';
  pet.bcs = 5;
  pet.hearts = 5;
  pet.water = 100;
  pet.lastFedAt = null;
  pet.lastWaterAt = null;
  pet.bcsDropCount = 0;
  pet.alive = true;
  pet.status = 'normal';

  // 2. 清除這隻寵物的餵食紀錄
  petFeedRecords = petFeedRecords.filter(r => r.petKey !== key);
  savePetFeedRecords();

  // 3. 存回 localStorage 並更新畫面
  savePetsToStorage();
  renderCurrentPet();
  renderPetFeedLog();
}


// 留言區 DOM
const commentsSection  = document.getElementById('comments-section');
const commentsList     = document.getElementById('comments-list');
const commentsCountEl  = document.getElementById('comments-count');
const commentForm      = document.getElementById('comment-form');
const commentNameInput = document.getElementById('comment-nickname');
const commentTextInput = document.getElementById('comment-text');


// 優先用選項文字，沒有才用 value
function getSubjectLabel(){
  try{
    if (!subjectSel) return "unknown";
    const idx = subjectSel.selectedIndex;
    if (idx != null && idx >= 0 && subjectSel.options && subjectSel.options[idx]) {
      const t = String(subjectSel.options[idx].text || subjectSel.options[idx].label || subjectSel.options[idx].value || subjectSel.value).trim();
      return t || String(subjectSel.value || "unknown");
    }
    return String(subjectSel.value || "unknown");
  }catch(e){
    return String(subjectSel?.value || "unknown");
  }
}

function sanitizeSubjectName(name){
  if(!name) return "unknown";
  // 1) 去頭尾空白，空白轉底線
  // 2) 保留 Unicode 文字、數字、底線、破折號
  try{
    const s = String(name).trim().replace(/\s+/g, "_");
    const cleaned = s.replace(/[^\p{L}\p{N}_\-]/gu, "");
    const out = cleaned.substring(0, 60);
    return out || "unknown";
  }catch(e){
    // 不支援 \p{L} 的舊瀏覽器：改用保留中文的寫法
    const fallback = String(name).trim().replace(/\s+/g, "_").replace(/[^\w\-一-龥\u3400-\u4DBF]/g, "");
    return (fallback.substring(0,60) || "unknown");
  }
}

// 取得穩定的科目代碼（優先用 <option data-sid> 或 value）
function getSubjectId(){
  try{
    const idx = subjectSel?.selectedIndex ?? -1;
    const opt = (idx >= 0) ? subjectSel.options[idx] : null;
    const sid = (opt?.dataset?.sid || opt?.value || "").trim();
    if (sid) return sanitizeSubjectName(sid.toLowerCase());
  }catch{}

  // 退路 1：用顯示文字查對照表
  try{
    const label = getSubjectLabel();
    const code = subjectPrefix(label); // a/b/c...
    if (code && code !== "x") return code;
  }catch{}

  // 退路 2：清洗顯示文字當代碼
  try{
    const fallback = sanitizeSubjectName(getSubjectLabel());
    if (fallback) return fallback;
  }catch{}

  return "unknown";
}

// 統一梯次代碼（「第一次」「第1次」等視為同一個）
function getRoundCode(){
  const v = String(roundSel?.value || "").trim();
  if (/^第?\s*一\s*次$/.test(v) || /^(第一次|第1次|1)$/.test(v)) return "1";
  if (/^第?\s*二\s*次$/.test(v) || /^(第二次|第2次|2)$/.test(v)) return "2";
  // 其他一律 "0"
  return "0";
}
function getScopeFromUI(){
  return {
    subj: getSubjectId(),                 // 科目代碼
    year: String(yearSel?.value || "0"),  // 年次
    round: getRoundCode()                 // 梯次代碼 1/2/0
  };
}
// 筆記 key：科目＋年次＋梯次＋題號
function keyForNote(qid, scope){
  const sc = scope || getScopeFromUI();
  return `note|${sc.subj}|${sc.year}|r${sc.round}|q${qid}`;
}

// 產生目前這一題對應到留言用的 key
function getCurrentCommentKey() {
  // 群組模式：用群組 entry，不看卷內 index
  if (state.currentGroupId && state.visibleQuestions[state.index]?.groupEntry) {
    const entry = state.visibleQuestions[state.index].groupEntry;
    return `${entry.subj}_${entry.year}_${entry.round}_${entry.qid}`;
  }

  const q = state.questions[state.index];
  if (!q) return null;
  const scope = getScopeFromUI(); 
  // 科目 + 年度 + 梯次 + 題號
  return `${scope.subj}_${scope.year}_${scope.round}_${q.id}`;
}

async function saveNotes(scopeOverride) {
  try {
    if (!editor) return;

    const ctx = getCurrentNoteContext();
    const q = ctx.q;
    if (!q) return;

    const scope = scopeOverride || ctx.scope;
    const k = keyForNote(q.id, scope);

    const newHtml = editorHtmlWithStableImgRefs(editor);
    const prevHtml = (state.notes && typeof state.notes[k] === "string") ? state.notes[k] : "";

    if (String(newHtml).trim() === String(prevHtml).trim()) return;

    if (!state.notes || typeof state.notes !== "object") state.notes = {};
    if (!state.notesMeta || typeof state.notesMeta !== "object") state.notesMeta = {};

    state.notes[k] = newHtml;

    const prevMeta = (state.notesMeta[k] && typeof state.notesMeta[k] === "object") ? state.notesMeta[k] : {};
    const meta = { ...prevMeta, userTouched: true, updatedAt: Date.now() };
    state.notesMeta[k] = meta;

    if (typeof openNotesDB === "function" && typeof NOTESDB === "object") {
      const db = await openNotesDB();

      await new Promise((resolve, reject) => {
        const tx = db.transaction([NOTESDB.storeNotes, NOTESDB.storeMeta], "readwrite");
        const sNotes = tx.objectStore(NOTESDB.storeNotes);
        const sMeta = tx.objectStore(NOTESDB.storeMeta);

        sNotes.put({
          k: String(k),
          html: String(newHtml ?? ""),
          updatedAt: Date.now()
        });

        sMeta.put({
          k: String(k),
          meta,
          updatedAt: Date.now()
        });

        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error || new Error("saveNotes IDB tx error"));
        tx.onabort = () => reject(tx.error || new Error("saveNotes IDB tx abort"));
      });
    }

    if (typeof updateNotesStorageStatus === "function") updateNotesStorageStatus(false);
  } catch (e) {
    console.error("saveNotes failed:", e);
  }
}

function loadNotes() {
  // 只初始化 state.notes，不讀寫 localStorage notes_v2（避免超過容量）
  // 舊資料由 loadNoteForCurrent 逐題從 legacy / IndexedDB 讀
  if (!state.notes || typeof state.notes !== "object") state.notes = {};
  if (!state.notesMeta || typeof state.notesMeta !== "object") state.notesMeta = {};
}


function defaultNoteHTML(q){
  // 筆記預設空白，不自動帶入詳解
  return `<div class="user-note"></div>`;
}

// 追蹤詳解是否變更
function hashStr(s){
  s = String(s||"");
  let h = 5381;
  for(let i=0;i<s.length;i++) h = ((h<<5)+h) + s.charCodeAt(i);
  return String(h >>> 0);
}

function ensureNoteSeeded(q, scope) {
  if (!q) return;

  const k = keyForNote(q.id, scope);

  state.notes = state.notes || {};
  state.notesMeta = state.notesMeta || {};

  const existingHtml = state.notes[k];
  const hasExisting = (typeof existingHtml === "string" && existingHtml.trim().length > 0);

  // 已有內容就不動，避免覆蓋舊筆記
  if (hasExisting) return;

  // 只在記憶體補骨架，不寫回 localStorage
  state.notes[k] = defaultNoteHTML(q);

  const exp = (q.explanation != null) ? String(q.explanation) : "";
  const curHash = hashStr(exp);

  let meta = state.notesMeta[k];
  if (!meta || typeof meta !== "object") meta = {};
  meta.seedHash = curHash;
  if (meta.userTouched !== true) meta.userTouched = false;
  state.notesMeta[k] = meta;
}

// Notes helpers 備援（沒有定義時才補上）
(function ensureNotesHelpers() {
  const G = (typeof globalThis !== "undefined") ? globalThis : window;

  if (typeof G.getStoredNoteHtmlNoWrite !== "function") {
    G.getStoredNoteHtmlNoWrite = async function (k) {
      try {
        if (!k) return null;
        // 從 localStorage 的 notesv2（STORAGE.notes）讀
        const raw = localStorage.getItem(STORAGE && STORAGE.notes ? STORAGE.notes : "notesv2");
        const obj = raw ? JSON.parse(raw) : null;
        if (obj && Object.prototype.hasOwnProperty.call(obj, k)) {
          const v = obj[k];
          if (typeof v === "string" && v.trim().length) return v;
        }
      } catch (e) {}
      return null;
    };
  }

  if (typeof G.getStoredNoteMetaNoWrite !== "function") {
    G.getStoredNoteMetaNoWrite = async function (k) {
      try {
        if (!k) return null;
        const raw = localStorage.getItem(STORAGE && STORAGE.notesMeta ? STORAGE.notesMeta : "notesMetav2");
        const obj = raw ? JSON.parse(raw) : null;
        if (obj && Object.prototype.hasOwnProperty.call(obj, k)) {
          const v = obj[k];
          if (v && typeof v === "object") return v;
        }
      } catch (e) {}
      return null;
    };
  }

  // 沒有 IndexedDB 時設為 no-op
  if (typeof G.copyLegacyToIdbIfMissing !== "function") {
    G.copyLegacyToIdbIfMissing = async function () { return; };
  }
})();


async function loadNoteForCurrent() {
  if (!editor) return;

  try { cleanupHydratedBlobUrls(editor); } catch (e) {}

  const ctx = getCurrentNoteContext();
  const q = ctx.q;
  const scope = ctx.scope;

  if (!q) {
    editor.innerHTML = "";
    return;
  }

  // 沒有資料時才建立 key 與預設骨架
  ensureNoteSeeded(q, scope);

  const k = keyForNote(q.id, scope);

  // 先用記憶體版本回填，避免閃爍
  const memHtml = (state.notes && typeof state.notes[k] === "string") ? state.notes[k] : "";
  if (typeof memHtml === "string" && memHtml.length) {
    editor.innerHTML = memHtml;
  } else {
    editor.innerHTML = state.notes && typeof state.notes[k] === "string" ? state.notes[k] : defaultNoteHTML(q);
  }

  // 使用者動過就以記憶體為準
  const memMeta = (state.notesMeta && typeof state.notesMeta[k] === "object" && state.notesMeta[k]) ? state.notesMeta[k] : null;
  const memTouched = !!(memMeta && memMeta.userTouched === true);

  try {
    // 缺資料時才從 legacy 搬到 idb（不覆蓋）
    await copyLegacyToIdbIfMissing(k);

    // 從 storage 讀（idb 或 legacy）
    const storedHtml = await getStoredNoteHtmlNoWrite(k);

    // 使用者還沒動過、或記憶體是空的，才用 storage 覆蓋
    // 骨架也視為空白
    const memNow = (state.notes && typeof state.notes[k] === "string") ? state.notes[k] : "";
    const memIsEmpty = isEffectivelyEmptyNoteHtml(memNow);


    if (typeof storedHtml === "string" && storedHtml.trim().length) {
      if (!memTouched || memIsEmpty) {
        if (!state.notes || typeof state.notes !== "object") state.notes = {};
        state.notes[k] = storedHtml;
        if (editor.innerHTML !== storedHtml) editor.innerHTML = storedHtml;
      }
    }

    const storedMeta = await getStoredNoteMetaNoWrite(k);
    if (storedMeta && typeof storedMeta === "object") {
      // meta 也只在尚未 touched 時覆蓋，避免 userTouched 被改回 false
      const curMeta = (state.notesMeta && typeof state.notesMeta[k] === "object" && state.notesMeta[k]) ? state.notesMeta[k] : null;
      const curTouched = !!(curMeta && curMeta.userTouched === true);

      if (!curTouched) {
        if (!state.notesMeta || typeof state.notesMeta !== "object") state.notesMeta = {};
        state.notesMeta[k] = storedMeta;
      }
    }

    try { await hydrateIdbImagesInEditor(editor); } catch (e) {}
    try { neutralizeOfficeVML(editor); } catch (e) {}
  } catch (e) {
    console.warn("loadNoteForCurrent failed", e);
    try { await hydrateIdbImagesInEditor(editor); } catch (e2) {}
    try { neutralizeOfficeVML(editor); } catch (e3) {}
  }
}


// 題號列表
function renderList(list, options = {}) {
  const renumber = !!options.renumber;

  // 有給 list 就用 list，否則用整卷題目
  state.visibleQuestions = list || state.questions;

  qList.innerHTML = '';

  state.visibleQuestions.forEach((q, idxInVisible) => {
    const div = document.createElement('div');
    div.className = 'q-item' + (idxInVisible === state.index ? ' active' : '');
    div.style.display = 'flex';
    div.style.alignItems = 'center';
    div.style.justifyContent = 'space-between';
    div.style.gap = '8px';

    const label = document.createElement('span');
    const displayNum = renumber ? (idxInVisible + 1) : q.id;
    label.textContent = `第 ${displayNum} 題`;
    label.style.flex = '1';
    label.onclick = () => {
      saveNotes();
      state.index = idxInVisible;
      renderQuestion();
      highlightList();
    };
    div.appendChild(label);

    const currentGroupId = state.currentGroupId;

    const btn = document.createElement('button');
    btn.style.minWidth = '32px';
    btn.style.height = '28px';
    btn.style.borderRadius = '9999px';
    btn.style.border = '1px solid var(--border)';
    btn.style.background = 'var(--pill)';
    btn.style.color = 'var(--fg)';
    btn.style.cursor = 'pointer';
    btn.style.fontSize = '16px';

    if (!currentGroupId) {
      // 全部題目模式：顯示「+」→ 開對話框選群組
      btn.textContent = '+';
      btn.title = '加入群組';
      btn.onclick = (e) => {
        e.stopPropagation();
        openAddToGroupDialog(q.id);
      };
    } else {
      // 群組模式：用 groupEntry 決定從哪個卷、哪一題移除
      const entry = q.groupEntry; // { subj, year, round, qid }
      if (!entry) {
        btn.textContent = '-';
        btn.disabled = true;
      } else {
        btn.textContent = '-';
        btn.title = '從此群組移除';
        btn.onclick = (e) => {
          e.stopPropagation();
          const group = state.groups.find(g => g.id === currentGroupId);
          if (!group) return;
          const ok = confirm(
            `確定要將「第 ${displayNum} 題」從群組「${group.name}」移除嗎？`
          );
          if (!ok) return;
          removeQuestionFromGroupByEntry(entry, currentGroupId);
          filterQuestionsByGroup(currentGroupId);
        };
      }
    }

    div.appendChild(btn);
    qList.appendChild(div);
  });
}


// 從 Firestore 載入目前題目的留言（含記憶體快取、快速切題防抖與配額保護，大幅降低 Firestore 讀取消耗）
const __commentsMemCache = new Map();
const __COMMENTS_CACHE_TTL = 10 * 60 * 1000;
let __commentsQuotaCooldownUntil = 0;
let __commentsReqSeq = 0;

function __renderCommentItems(key, items) {
  if (!commentsList) return;
  commentsList.innerHTML = '';
  if (commentsCountEl) {
    commentsCountEl.textContent = `共 ${items.length} 則留言`;
  }
  if (!items.length) {
    commentsList.textContent = '目前還沒有留言，成為第一個留言的人吧！';
    return;
  }
  items.forEach(item => {
    const c = item.data;
    const docId = item.id;
    const row = document.createElement('div');
    row.style.marginBottom = '6px';
    row.style.fontSize = '14px';

    const header = document.createElement('div');
    header.style.display = 'flex';
    header.style.alignItems = 'center';
    header.style.gap = '8px';

    const nameSpan = document.createElement('span');
    nameSpan.style.fontWeight = '600';
    nameSpan.textContent = c.nickname || '匿名';

    const timeSpan = document.createElement('span');
    timeSpan.style.fontSize = '11px';
    timeSpan.style.color = 'var(--muted)';
    timeSpan.textContent = c.createdAt && c.createdAt.toDate
      ? c.createdAt.toDate().toLocaleString()
      : '';

    header.appendChild(nameSpan);
    header.appendChild(timeSpan);
    if (c.pinned) {
      const pinnedBadge = document.createElement('span');
      pinnedBadge.textContent = '置頂留言';
      pinnedBadge.style.fontSize = '11px';
      pinnedBadge.style.marginLeft = '6px';
      pinnedBadge.style.padding = '2px 6px';
      pinnedBadge.style.borderRadius = '9999px';
      pinnedBadge.style.border = '1px solid var(--accent)';
      pinnedBadge.style.color = 'var(--accent)';
      header.appendChild(pinnedBadge);
    }
    if (COMMENT_ADMIN_MODE) {
      const pinBtn = document.createElement('button');
      pinBtn.textContent = c.pinned ? '取消置頂' : '置頂';
      pinBtn.style.marginLeft = 'auto';
      pinBtn.style.fontSize = '11px';
      pinBtn.style.borderRadius = '9999px';
      pinBtn.style.border = '1px solid var(--border)';
      pinBtn.style.background = c.pinned ? 'var(--accent)' : 'transparent';
      pinBtn.style.color = c.pinned ? '#fff' : 'var(--fg)';
      pinBtn.style.cursor = 'pointer';
      pinBtn.onclick = async () => {
        try {
          await window.db.collection('comments').doc(docId).update({
            pinned: !c.pinned,
            pinnedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          __commentsMemCache.delete(key);
          loadCommentsForCurrentQuestion(true);
        } catch (e) {
          console.error('toggle pin error', e);
          alert('更新置頂狀態失敗');
        }
      };
      header.appendChild(pinBtn);
      const delBtn = document.createElement('button');
      delBtn.textContent = '刪除';
      delBtn.style.marginLeft = '6px';
      delBtn.style.fontSize = '11px';
      delBtn.style.borderRadius = '9999px';
      delBtn.style.border = '1px solid var(--border)';
      delBtn.style.background = 'transparent';
      delBtn.style.color = 'var(--muted)';
      delBtn.style.cursor = 'pointer';
      delBtn.onclick = async () => {
        if (!confirm('確定要刪除這則留言嗎？')) return;
        try {
          await window.db.collection('comments').doc(docId).delete();
          __commentsMemCache.delete(key);
          await loadCommentsForCurrentQuestion(true);
        } catch (e) {
          console.error('delete comment error', e);
          alert('刪除失敗，請稍後再試');
        }
      };
      header.appendChild(delBtn);
    }

    const body = document.createElement('div');
    body.innerHTML = escapeHTML(c.text || '').replace(/\n/g, '<br>');

    row.appendChild(header);
    row.appendChild(body);
    commentsList.appendChild(row);
  });
}

async function loadCommentsForCurrentQuestion(forceNow) {
  if (!window.db || !commentsList) return;

  const key = getCurrentCommentKey();
  if (!key) {
    commentsList.innerHTML = '';
    if (commentsCountEl) commentsCountEl.textContent = '';
    return;
  }

  const cached = !forceNow ? __commentsMemCache.get(key) : null;
  if (cached && (Date.now() - cached.at < __COMMENTS_CACHE_TTL)) {
    __renderCommentItems(key, cached.items);
    return;
  }

  if (!forceNow && __commentsQuotaCooldownUntil && Date.now() < __commentsQuotaCooldownUntil) {
    commentsList.textContent = '雲端留言今日免費額度已滿（作答與本機進度皆不受影響）。';
    if (commentsCountEl) commentsCountEl.textContent = '';
    return;
  }

  const mySeq = ++__commentsReqSeq;
  commentsList.textContent = '載入中…';

  if (!forceNow) {
    await new Promise(r => setTimeout(r, 260));
    if (mySeq !== __commentsReqSeq || getCurrentCommentKey() !== key) return;
  }

  try {
    const snap = await window.db.collection('comments')
      .where('key', '==', key)
      .orderBy('pinned', 'desc')
      .orderBy('createdAt', 'desc')
      .limit(50)
      .get();

    const items = [];
    snap.forEach(doc => items.push({ id: doc.id, data: doc.data() }));
    __commentsMemCache.set(key, { at: Date.now(), items });

    if (getCurrentCommentKey() !== key) return;
    __renderCommentItems(key, items);
  } catch (err) {
    const codeStr = String((err && (err.code || err.message)) || '');
    if (/resource-exhausted|quota/i.test(codeStr)) {
      __commentsQuotaCooldownUntil = Date.now() + 15 * 60 * 1000;
      commentsList.textContent = '雲端留言今日免費額度已滿（作答與本機進度皆不受影響）。';
    } else {
      console.error('loadCommentsForCurrentQuestion error', err);
      commentsList.textContent = '載入留言失敗，稍後再試。';
    }
    if (commentsCountEl) commentsCountEl.textContent = '';
  }
}


// 表單送出：寫入一筆新的留言
if (commentForm) {
  // 帶入上次的暱稱
  const savedNick = localStorage.getItem('commentNickname');
  if (savedNick) {
    commentNameInput.value = savedNick;
  }

  commentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!window.db) return;

    const key = getCurrentCommentKey();
    const nicknameRaw = (commentNameInput.value || '').trim();
    const textRaw = (commentTextInput.value || '').trim();

    // 暱稱空白就是「匿名」
    const nickname = nicknameRaw || '匿名';

    // 內容全是空白就不送出
    if (!key || !textRaw.replace(/\s/g, '')) return;

    const btn = commentForm.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;

    try {
      // 記住暱稱
      localStorage.setItem('commentNickname', nickname);

      await window.db.collection('comments').add({
        key,
        nickname,
        text: textRaw,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        pinned: false,
        pinnedAt: null,
      });

      // 清空內容，保留暱稱
      commentTextInput.value = '';
      __commentsMemCache.delete(key);

      await loadCommentsForCurrentQuestion(true);
    } catch (err) {
      console.error('submit comment error', err);
      alert('送出留言失敗，請稍後再試');
    } finally {
      if (btn) btn.disabled = false;
    }
  });
}


function removeQuestionFromGroupByEntry(entry, groupId) {
  const group = state.groups.find(g => g.id === groupId);
  if (!group) return;
  group.questions = group.questions.filter(q => !isSameGroupQuestion(q, entry));
  saveGroups();
}


function highlightList() {
  if (!qList) return;

  // 搜尋結果列表不用這裡決定 active
  if (isGlobalSearchMode) return;

  Array.from(qList.children).forEach((el, i) => {
    el.classList.toggle("active", i === state.index);
  });
}


function resolveExplainMediaSrc(src) {
  const s = String(src || "").trim();
  if (!s) return "";
  // 已經是完整網址（http:、data:、blob: 等）或 // 開頭就不處理
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith("//")) return s;

  // 交給 resolveImage 處理 basePath / 圖片目錄 / 相對路徑
  try {
    if (typeof resolveImage === "function") return resolveImage(s);
  } catch (e) {}

  return s;
}

function neutralizeOfficeVML(rootEl) {
  try {
    if (!rootEl) return;
    const all = rootEl.querySelectorAll ? rootEl.querySelectorAll('*') : [];
    let touched = 0;

    all.forEach((el) => {
      const tn = String(el.tagName || '').toLowerCase();

      // Word 常見的 VML/命名空間標籤：v:shape, v:group, o:p, w:pict...
      const isOfficeNs = tn.startsWith('v:') || tn.startsWith('o:') || tn.startsWith('w:');

      // z-index 被設得很大的元素也會蓋住
      let hugeZ = false;
      try {
        const z = parseInt(getComputedStyle(el).zIndex, 10);
        hugeZ = Number.isFinite(z) && z > 9999;
      } catch {}

      if (isOfficeNs || hugeZ) {
        el.style.pointerEvents = 'none';
        if (hugeZ) el.style.zIndex = '0';
        touched++;
      }
    });

    // debug 模式下顯示處理結果
    try {
      const usp = new URLSearchParams(location.search);
      const dbg = usp.get('debugclick') === '1' || localStorage.getItem('ntuvm_debug_click_blockers') === '1';
      if (dbg && touched) console.warn('[neutralizeOfficeVML] touched:', touched, 'in', rootEl.id || rootEl.className || rootEl.tagName);
    } catch {}
  } catch (e) {
    console.warn('neutralizeOfficeVML failed:', e);
  }
}

// 詳解欄自動對比（避免白底白字 / 黑底黑字）
function ensureExplainAutoContrastStyleOnce() {
  if (document.getElementById('explain-auto-contrast-style')) return;
  const style = document.createElement('style');
  style.id = 'explain-auto-contrast-style';
  style.textContent = `
    .explain-auto-contrast{
      transition: color .12s ease;
    }
  `;
  document.head.appendChild(style);
}

function clamp(n, min, max) {
  const x = Number(n);
  if (!Number.isFinite(x)) return min;
  return Math.max(min, Math.min(max, x));
}

function parseCssNumberOrPercent(s, scaleIfPercent /* e.g. 255 or 1 */) {
  const t = String(s || '').trim();
  if (!t) return NaN;
  if (t.endsWith('%')) {
    const p = parseFloat(t.slice(0, -1));
    if (!Number.isFinite(p)) return NaN;
    return (p / 100) * scaleIfPercent;
  }
  const v = parseFloat(t);
  return v;
}

// 支援：rgb(1 2 3 / .5) / rgb(1,2,3) / #fff/#ffff/#ffffff/#ffffffff / transparent / 色名
function parseCssColorToRgba(str, _depth = 0) {
  try {
    const s0 = String(str || '').trim();
    const s = s0.toLowerCase();
    if (!s) return null;
    if (s === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

    // hex
    if (s[0] === '#') {
      const hex = s.slice(1);
      if (hex.length === 3 || hex.length === 4) {
        const r = parseInt(hex[0] + hex[0], 16);
        const g = parseInt(hex[1] + hex[1], 16);
        const b = parseInt(hex[2] + hex[2], 16);
        const a = (hex.length === 4) ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
        return { r, g, b, a: clamp(a, 0, 1) };
      }
      if (hex.length === 6 || hex.length === 8) {
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        const a = (hex.length === 8) ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
        return { r, g, b, a: clamp(a, 0, 1) };
      }
      return null;
    }

    // rgb/rgba (comma OR space, with optional / alpha)
    const m = s.match(/^rgba?\(\s*(.+)\s*\)$/);
    if (m) {
      let inside = m[1].trim();

      let alphaPart = null;
      if (inside.includes('/')) {
        const parts = inside.split('/');
        inside = (parts[0] || '').trim();
        alphaPart = (parts[1] || '').trim();
      }

      // normalize separators
      const nums = inside.replace(/,/g, ' ').trim().split(/\s+/).filter(Boolean);
      if (nums.length >= 3) {
        const r0 = parseCssNumberOrPercent(nums[0], 255);
        const g0 = parseCssNumberOrPercent(nums[1], 255);
        const b0 = parseCssNumberOrPercent(nums[2], 255);

        let a0 = 1;
        if (alphaPart != null && alphaPart !== '') {
          a0 = parseCssNumberOrPercent(alphaPart, 1);
        } else if (nums.length >= 4) {
          a0 = parseCssNumberOrPercent(nums[3], 1);
        }

        return {
          r: clamp(r0, 0, 255),
          g: clamp(g0, 0, 255),
          b: clamp(b0, 0, 255),
          a: clamp(a0, 0, 1)
        };
      }
    }

    // fallback：交給瀏覽器解析（支援 顏色名 等）
    if (_depth >= 2) return null;
    const tmp = document.createElement('span');
    tmp.style.color = s0;
    const host = document.body || document.documentElement;
    if (!host) return null;
    host.appendChild(tmp);
    const cs = getComputedStyle(tmp).color;
    tmp.remove();
    return parseCssColorToRgba(cs, _depth + 1);
  } catch {
    return null;
  }
}

function isTransparentRgba(rgba) {
  return !rgba || !(rgba.a > 0.01);
}

function compositeRgbaOver(fg, bg) {
  // fg over bg
  const F = fg || { r: 0, g: 0, b: 0, a: 0 };
  const B = bg || { r: 255, g: 255, b: 255, a: 1 };
  const fa = clamp(F.a, 0, 1);
  const ba = clamp(B.a, 0, 1);
  const outA = fa + ba * (1 - fa);
  if (!(outA > 0)) return { r: 0, g: 0, b: 0, a: 0 };

  const r = (F.r * fa + B.r * ba * (1 - fa)) / outA;
  const g = (F.g * fa + B.g * ba * (1 - fa)) / outA;
  const b = (F.b * fa + B.b * ba * (1 - fa)) / outA;
  return { r: clamp(r, 0, 255), g: clamp(g, 0, 255), b: clamp(b, 0, 255), a: clamp(outA, 0, 1) };
}

function toOpaqueOver(c, bg) {
  if (!c) return null;
  if (c.a >= 0.999) return { r: c.r, g: c.g, b: c.b, a: 1 };
  return compositeRgbaOver(c, bg || { r: 255, g: 255, b: 255, a: 1 });
}

function srgbToLinear(c) {
  const v = c / 255;
  return (v <= 0.04045) ? (v / 12.92) : Math.pow((v + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgbOpaque) {
  const c = rgbOpaque;
  const r = srgbToLinear(c.r);
  const g = srgbToLinear(c.g);
  const b = srgbToLinear(c.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatioOpaque(c1, c2) {
  const L1 = relativeLuminance(c1);
  const L2 = relativeLuminance(c2);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

function contrastRatioOnBg(fg, bg) {
  const bg2 = toOpaqueOver(bg, { r: 255, g: 255, b: 255, a: 1 }) || { r: 255, g: 255, b: 255, a: 1 };
  const fg2 = toOpaqueOver(fg, bg2);
  if (!fg2) return 1;
  return contrastRatioOpaque(fg2, bg2);
}

// 往上合成背景色，找出實際背景（支援半透明）
function getEffectiveBackgroundRgba(el, fallbackEl) {
  const chain = [];

  const collect = (startEl) => {
    let cur = startEl;
    while (cur && cur.nodeType === 1) {
      let bg = null;
      try { bg = parseCssColorToRgba(getComputedStyle(cur).backgroundColor); } catch {}
      if (bg && bg.a > 0.01) chain.push(bg);
      cur = cur.parentElement;
    }
  };

  try { if (el) collect(el); } catch {}
  if (!chain.length) {
    try { if (fallbackEl) collect(fallbackEl); } catch {}
  }

  // base：body 或 html
  let base = null;
  try { base = parseCssColorToRgba(getComputedStyle(document.body).backgroundColor); } catch {}
  if (isTransparentRgba(base)) {
    try { base = parseCssColorToRgba(getComputedStyle(document.documentElement).backgroundColor); } catch {}
  }
  if (isTransparentRgba(base)) base = { r: 255, g: 255, b: 255, a: 1 };
  base = toOpaqueOver(base, { r: 255, g: 255, b: 255, a: 1 }) || { r: 255, g: 255, b: 255, a: 1 };

  // chain 由近到遠，所以從遠到近合成
  for (let i = chain.length - 1; i >= 0; i--) {
    base = compositeRgbaOver(chain[i], base);
  }
  return toOpaqueOver(base, { r: 255, g: 255, b: 255, a: 1 }) || { r: 255, g: 255, b: 255, a: 1 };
}

function pickBestTextColorForBg(bgRgba) {
  const black = { r: 17, g: 17, b: 17, a: 1 };
  const white = { r: 249, g: 250, b: 251, a: 1 };
  const r1 = contrastRatioOpaque(black, bgRgba);
  const r2 = contrastRatioOpaque(white, bgRgba);
  return (r1 >= r2) ? '#111111' : '#f9fafb';
}

function clearExplainAutoContrast(rootEl) {
  if (!rootEl) return;
  try { rootEl.classList.remove('explain-auto-contrast'); } catch {}
  try { rootEl.style.removeProperty('color'); } catch {}
  try { rootEl.style.removeProperty('-webkit-text-fill-color'); } catch {}
  try {
    rootEl.querySelectorAll('[data-explain-autofg="1"]').forEach(el => {
      el.style.removeProperty('color');
      el.style.removeProperty('-webkit-text-fill-color');
      el.removeAttribute('data-explain-autofg');
    });
  } catch {}
}

function autoFixExplanationContrast(rootEl, wrapEl, opts) {
  if (!rootEl) return;

  ensureExplainAutoContrastStyleOnce();

  const threshold = Number.isFinite(opts?.threshold) ? opts.threshold : 3.5; // 嚴格一點可改 4.5
  const bg = getEffectiveBackgroundRgba(rootEl, wrapEl);

  // 清掉上次的修正
  clearExplainAutoContrast(rootEl);

  let rootColor = null;
  try { rootColor = parseCssColorToRgba(getComputedStyle(rootEl).color); } catch {}
  if (!rootColor) return;

  const rootRatio = contrastRatioOnBg(rootColor, bg);
  const needFixRoot = !(rootRatio >= threshold);
  if (!needFixRoot) return;

  const newColor = pickBestTextColorForBg(bg);
  rootEl.classList.add('explain-auto-contrast');
  rootEl.style.color = newColor;
  rootEl.style.webkitTextFillColor = newColor;

  // 修正子元素被設成同色或太淡
  const SKIP_TAGS = new Set([
    'IMG','VIDEO','AUDIO','SOURCE','CANVAS','SVG','PATH',
    'BUTTON','INPUT','SELECT','TEXTAREA','OPTION'
  ]);

  const all = rootEl.querySelectorAll('*');
  for (const el of all) {
    if (!el || !el.tagName) continue;
    if (SKIP_TAGS.has(el.tagName)) continue;

    const txt = (el.textContent || '').replace(/\s+/g, '');
    if (!txt) continue;

    let fg = null;
    try { fg = parseCssColorToRgba(getComputedStyle(el).color); } catch {}
    if (!fg || isTransparentRgba(fg)) continue;

    const elBg = getEffectiveBackgroundRgba(el, rootEl);
    const r = contrastRatioOnBg(fg, elBg);
    if (r < threshold) {
      const best = pickBestTextColorForBg(elBg);
      el.style.color = best;
      el.style.webkitTextFillColor = best;
      el.setAttribute('data-explain-autofg', '1');
    }
  }
}


const EXPLAIN_COLLAPSED_KEY = 'ntuvm_explain_collapsed_v1';
let explainCollapsed = (() => {
  try {
    return localStorage.getItem(EXPLAIN_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
})();

function syncExplainCollapseUI(opts) {
  if (!qExplain || !qExplainWrap) return;
  const hasExplain = !qExplainWrap.classList.contains('hidden');
  const collapsed = !!explainCollapsed;
  qExplainWrap.classList.toggle('is-collapsed', collapsed);
  qExplain.classList.toggle('hidden', !hasExplain || collapsed);

  if (btnToggleExplain) {
    btnToggleExplain.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    const labelEl = btnToggleExplain.querySelector('.qexplain-toggle-label');
    if (labelEl) {
      labelEl.textContent = collapsed ? '展開詳解' : '收合詳解';
    } else {
      btnToggleExplain.textContent = collapsed ? '展開詳解 ▾' : '收合詳解 ▴';
    }
  }

  if (opts && opts.refreshContrast && hasExplain && !collapsed) {
    try {
      autoFixExplanationContrast(qExplain, qExplainWrap, { threshold: 3.5 });
    } catch (e) {
      console.warn('autoFixExplanationContrast failed', e);
    }
  }
}

function setExplainCollapsed(nextCollapsed) {
  explainCollapsed = !!nextCollapsed;
  try {
    localStorage.setItem(EXPLAIN_COLLAPSED_KEY, explainCollapsed ? '1' : '0');
  } catch {}
  syncExplainCollapseUI({ refreshContrast: !explainCollapsed });
}

if (btnToggleExplain) {
  btnToggleExplain.addEventListener('click', (e) => {
    e.stopPropagation();
    setExplainCollapsed(!explainCollapsed);
  });
}
if (qExplainHead) {
  qExplainHead.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('#btnToggleExplain')) return;
    setExplainCollapsed(!explainCollapsed);
  });
}


function renderExplanation(q) {
  if (!qExplain || !qExplainWrap) return;

  const raw = (q && q.explanation != null) ? String(q.explanation) : '';
  const exp = raw.trim();
  const has = exp.length > 0;

  qExplainWrap.classList.toggle('hidden', !has);

  if (!has) {
    qExplain.classList.add('hidden');
    qExplain.innerHTML = '';
    try { clearExplainAutoContrast(qExplain); } catch (e) {}
    syncExplainCollapseUI();
    return;
  }

  // explanation HTML
  qExplain.innerHTML = exp;

  // media src post-process
  try {
    qExplain.querySelectorAll('img').forEach(img => {
      const fixed = resolveExplainMediaSrc(img.getAttribute('src'));
      if (fixed) img.setAttribute('src', fixed);
    });
    qExplain.querySelectorAll('source').forEach(srcEl => {
      const fixed = resolveExplainMediaSrc(srcEl.getAttribute('src'));
      if (fixed) srcEl.setAttribute('src', fixed);
    });
  } catch (e) {
    console.warn('Explanation media post-process failed', e);
  }

  try { neutralizeOfficeVML(qExplain); } catch (e) {}

  syncExplainCollapseUI();

  // 修正文字色跟背景色相同或太接近
  if (!explainCollapsed) {
    try {
      autoFixExplanationContrast(qExplain, qExplainWrap, { threshold: 3.5 });
    } catch (e) {
      console.warn('autoFixExplanationContrast failed', e);
    }
  }
}

function renderProgressViewQuestionDirect(item) {
  if (!item) {
    qNum.textContent = "";
    qText.textContent = "";
    qOpts.innerHTML = "";
    qImg.classList.add("hidden");
    qImg.removeAttribute("src");
    renderQuestionImagesFromState(null);
    renderExplanation(null);
    return;
  }

  const qid = item.id != null ? item.id : (item.groupEntry?.qid ?? "");
  qNum.textContent = String(qid);

  let html = escapeHTML(String(item.text || ""));
  const correctAns = Array.isArray(item.answerSet) ? item.answerSet.join(",") : "";
  if (showAns?.checked && correctAns) {
    html = `${escapeHTML(correctAns)}<br>${html}`;
  }
  qText.innerHTML = html;

  if (item.image) {
    const raw = resolveImage(item.image);
    const bust = raw.includes("?") ? `&v=${Date.now()}` : `?v=${Date.now()}`;
    qImg.src = raw + bust;
    qImg.classList.remove("hidden");
  } else {
    qImg.classList.add("hidden");
    qImg.removeAttribute("src");
  }

  qOpts.innerHTML = "";
  const letters = ["A", "B", "C", "D"];
  letters.forEach(L => {
    const text = item.options && item.options[L] ? item.options[L] : "";
    if (!text) return;

    const line = document.createElement("div");
    line.style.display = "flex";
    line.style.alignItems = "center";
    line.style.gap = "10px";

    const span = document.createElement("span");
    span.innerText = `${L}. ${text}`;

    line.appendChild(span);
    qOpts.appendChild(line);
  });

  try {
    if (subjectSel && item.scope?.subj) subjectSel.value = String(item.scope.subj);
    if (yearSel && item.scope?.year) yearSel.value = String(item.scope.year);
    if (typeof updateRoundOptionsByYear === "function") updateRoundOptionsByYear();
    if (roundSel && item.scope?.roundLabel) roundSel.value = String(item.scope.roundLabel);
  } catch (e) {
    console.warn("renderProgressViewQuestionDirect set scope failed:", e);
  }

  bSubj.textContent = item.scope?.subj ? getSubjectTextByValue(item.scope.subj) : "";
  bYear.textContent = item.scope?.year ? String(item.scope.year) : "";
  bRound.textContent = item.scope?.roundLabel ? String(item.scope.roundLabel) : "";

  document.getElementById("reviewTag")?.classList.add("hidden");
  document.getElementById("btnExitReview")?.remove();

  renderQuestionImagesFromState(item);
  renderExplanation(item);
  highlightList();

  try {
    if (typeof loadNoteForCurrent === "function") loadNoteForCurrent();
  } catch (e) {
    console.warn("loadNoteForCurrent failed in progress direct view:", e);
  }

  try {
    if (typeof loadCommentsForCurrentQuestion === "function") loadCommentsForCurrentQuestion();
  } catch (e) {
    console.warn("loadCommentsForCurrentQuestion failed in progress direct view:", e);
  }
}

async function renderQuestionInGroupMode() {
  const item = state.visibleQuestions[state.index];
  if (!item || !item.groupEntry) {
    qNum.textContent = "";
    qText.textContent = "";
    qOpts.innerHTML = "";
    qImg.classList.add("hidden");
    renderQuestionImagesFromState(null);
    renderExplanation(null);
    return;
  }

  const progressCached =
    item.progressViewKey &&
    state.progressViewQuestionMap &&
    state.progressViewQuestionMap[item.progressViewKey]
      ? state.progressViewQuestionMap[item.progressViewKey]
      : null;

  if (progressCached) {
    renderProgressViewQuestionDirect(progressCached);
    return;
  }

  const entry = item.groupEntry; // { subj, year, round, qid }

  // 1. 卷別不同就切過去並載入題庫
  const scope = getScopeFromUI(); // { subj, year, round }
  const needChange =
    String(scope.subj)  !== String(entry.subj)  ||
    String(scope.year)  !== String(entry.year)  ||
    String(scope.round) !== String(entry.round);

  if (needChange) {
    // 設定下拉選單
    subjectSel.value = entry.subj;
    yearSel.value = entry.year;
    updateRoundOptionsByYear();
    // roundSel 用「第一次／第二次」
    roundSel.value = (String(entry.round) === '1') ? '第一次' : '第二次';

    // 等 onScopeChange 載好 state.questions / state.answers
    await onScopeChange();
  }

  // 3. 顯示題目（同 renderQuestion，但用這裡的 q）
  const q = state.questions.find(qq => String(qq.id) === String(entry.qid));
  if (!q) {
    qNum.textContent = '';
    qText.textContent = `找不到這一題（題號 ${entry.qid}）`;
    qOpts.innerHTML = '';
    qImg.classList.add('hidden');
    // 清空多圖區
    renderQuestionImagesFromState(null);
    renderExplanation(null);
    return;
  }

  qNum.textContent = `第 ${q.id} 題`;

  let html = escapeHTML(q.text);
  if (showAns.checked && state.answers && state.answers[String(q.id)]) {
    const ca = state.answers[String(q.id)];
    html = `答案：${escapeHTML(ca)}<br>` + html;
  }
  qText.innerHTML = html;

  if (q.image) {
    const raw = resolveImage(q.image);
    const bust = (raw.includes('?') ? '&' : '?') + 'v=' + Date.now();
    qImg.src = raw + bust;
    qImg.classList.remove('hidden');
  } else {
    qImg.classList.add('hidden');
    qImg.removeAttribute('src');
  }

  // 第 2 張之後的圖片
  renderQuestionImagesFromState(q);
  renderExplanation(q);

  // 選項
  qOpts.innerHTML = '';
  const ua = (state.user[String(q.id)] || '').toUpperCase();
  const letters = ['A', 'B', 'C', 'D'];
  const correctSet = new Set(
    String(state.answers[String(q.id)] || '')
      .toUpperCase()
      .split(/[\/,]/)
      .filter(Boolean)
  );
  const showRadio = (state.mode === 'quiz' || state.mode === 'review');

  letters.forEach(L => {
    const line = document.createElement('div');
    line.style.display = 'flex';
    line.style.alignItems = 'center';
    line.style.gap = '10px';

    if (showRadio) {
      const rb = document.createElement('input');
      rb.type = 'radio';
      rb.name = 'opt';
      rb.disabled = (state.mode === 'review');
      rb.checked = (ua === L);
      rb.onchange = () => {
        state.user[String(q.id)] = L;
        persistAnswer();
      };
      line.appendChild(rb);
    }

    const span = document.createElement('span');
    span.innerText = `${L}. ${q.options?.[L] ?? ''}`;

    if (state.mode === 'review') {
      if (ua === L) {
        span.innerText += '（你選）';
        span.style.color = '#6aa0ff';
      }
      if (correctSet.has(L)) {
        span.innerText += '（正解）';
        span.style.color = '#c40000';
      }
    }

    line.appendChild(span);
    qOpts.appendChild(line);
  });

  // 底下科目／年／梯次標籤
  bSubj.textContent = getSubjectLabel();
  bYear.textContent = yearSel.value;
  bRound.textContent = roundSel.value;

  highlightList();
  loadNoteForCurrent();
  loadCommentsForCurrentQuestion();
}


/題目顯示/
async function renderQuestion() {
  // 群組模式
  if (state.currentGroupId) {
    await renderQuestionInGroupMode();
    return;
  }
  const list = (state.visibleQuestions && state.visibleQuestions.length)
    ? state.visibleQuestions
    : state.questions;
  const q = list[state.index];

  if (!q) {
    qNum.textContent = '';
    qText.textContent = '請先載入題目';
    qOpts.innerHTML = '';
    qImg.classList.add('hidden');
    // 清空多圖區
    renderQuestionImagesFromState(null);
    return;
  }

  // 群組模式且題目有完整身份資訊：切換科目/年/梯次
  if (state.currentGroupId && q.groupEntry) {
    const entry = q.groupEntry;

    // 暫存舊的選單值
    const oldSubj = subjectSel.value;
    const oldYear = yearSel.value;
    const oldRound = roundSel.value;

    // 設定選單到正確科目、年、梯次
    subjectSel.value = entry.subj;
    yearSel.value = entry.year;
    updateRoundOptionsByYear();
    roundSel.value = (entry.round === '1') ? '第一次' : '第二次';

    // 載入題庫
    onScopeChange();

    // 還原選單
    subjectSel.value = oldSubj;
    yearSel.value = oldYear;
    updateRoundOptionsByYear();
    roundSel.value = oldRound;
  }

  qNum.textContent = `第 ${q.id} 題`;

  // 題幹與答案
  let html = escapeHTML(q.text);
  if (showAns.checked && state.answers && state.answers[String(q.id)]) {
    const ca = state.answers[String(q.id)];
    html = `答案：${escapeHTML(ca)}<br>` + html;
  }
  qText.innerHTML = html;

  if (q.image) {
    const raw = resolveImage(q.image);
    const bust = (raw.includes('?') ? '&' : '?') + 'v=' + Date.now();
    qImg.src = raw + bust;
    qImg.classList.remove('hidden');
  } else {
    qImg.classList.add('hidden');
    qImg.removeAttribute('src');
  }

  // 選項
  qOpts.innerHTML = '';
  const ua = (state.user[String(q.id)] || '').toUpperCase();
  const letters = ['A', 'B', 'C', 'D'];
  const correctSet = new Set(
    String(state.answers[String(q.id)] || '')
      .toUpperCase()
      .split('/')
      .filter(Boolean)
  );
  const showRadio = (state.mode === 'quiz' || state.mode === 'review');

  letters.forEach(L => {
    const line = document.createElement('div');
    line.style.display = 'flex';
    line.style.alignItems = 'center';
    line.style.gap = '10px';

    if (showRadio) {
      const rb = document.createElement('input');
      rb.type = 'radio';
      rb.name = 'opt';
      rb.disabled = (state.mode === 'review');
      rb.checked = (ua === L);
      rb.onchange = () => {
        state.user[String(q.id)] = L;
        persistAnswer();
      };
      line.appendChild(rb);
    }

    const span = document.createElement('span');
    span.innerText = `${L}. ${q.options?.[L] ?? ''}`;

    if (state.mode === 'review') {
      if (ua === L) {
        span.innerText += '（你選）';
        span.style.color = '#6aa0ff';
      }
      if (correctSet.has(L)) {
        span.innerText += '（正解）';
        span.style.color = '#c40000';
      }
    }

    line.appendChild(span);
    qOpts.appendChild(line);
  });

  bSubj.textContent = getSubjectLabel();
  bYear.textContent = yearSel.value;
  bRound.textContent = roundSel.value;

  highlightList();
  loadNoteForCurrent();
  loadCommentsForCurrentQuestion();
  renderExplanation(q);

  // 回顧模式顯示結束按鈕
  if (state.mode === 'review') {
    const exitBtn = document.getElementById("btnExitReview");
    if (!exitBtn) {
      const btn = document.createElement("button");
      btn.id = "btnExitReview";
      btn.textContent = "結束回顧";
      btn.style.padding = "6px 12px";
      btn.style.borderRadius = "9999px";
      btn.style.marginLeft = "10px"; // 跟下一題隔開
      btn.style.border = "1px solid var(--border)";
      btn.style.background = "transparent";
      btn.style.color = "var(--accent)";
      btn.style.cursor = "pointer";
      btn.style.fontSize = "16px";
      btn.onclick = () => {
        state.mode = "browse";
        state.reviewOrder = [];
        state.reviewPos = 0;
        document.getElementById("reviewTag")?.classList.add("hidden");
        btn.remove();
        renderQuestion();
      };
      // 放在下一題按鈕旁
      nextBtn.parentNode.insertBefore(btn, nextBtn.nextSibling);
    }
  } else {
    // 離開回顧模式就移除按鈕
    document.getElementById("btnExitReview")?.remove();
  }

  // 帶入目前的 q，多圖區才會對應
  renderQuestionImagesFromState(q);
  renderExplanation(q);
}

function addExitReviewBtn() {
  let existBtn = document.getElementById("btnExitReview");
  if (existBtn) return;

  const btn = document.createElement("button");
  btn.id = "btnExitReview";
  btn.textContent = "結束回顧";
  btn.style.padding = "6px 12px";
  btn.style.borderRadius = "9999px";
  btn.style.border = "1px solid var(--border)";
  btn.style.background = "transparent";
  btn.style.color = "var(--accent)";
  btn.style.cursor = "pointer";
  btn.style.fontSize = "14px";
  btn.style.position = "fixed";
  btn.style.top = "16px";
  btn.style.right = "16px";
  btn.onclick = () => {
    state.mode = "browse"; // 恢復正常模式
    state.reviewOrder = [];
    state.reviewPos = 0;
    document.getElementById("reviewTag")?.classList.add("hidden");
    document.getElementById("btnExitReview")?.remove();
    renderQuestion();
  };

  document.body.appendChild(btn);
}


/* 逃脫字元 */
function escapeHTML(s){ return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

/* 作答持久化（localStorage，以科目/年/梯次為命名空間） */
function nsKey(){ 
  const subjSafe = sanitizeSubjectName(subjectSel.value || "");
  const round = (roundSel.value === "第一次") ? "1" : "2";
  const year = String(yearSel.value || "0");
  return `ans|${subjSafe}|${year}|r${round}`;
}
function loadAnswersFromStorage(){
  try{ state.user = JSON.parse(localStorage.getItem(nsKey())||"{}"); }catch{ state.user={}; }
}

function resetUserAnswersForCurrentScope(){
  try { localStorage.removeItem(nsKey()); } catch {}
  state.user = {};
}

function persistAnswer(){
  localStorage.setItem(nsKey(), JSON.stringify(state.user));
}


/* 導航 */
prevBtn.onclick = () => {
  saveNotes(state.scope ?? getScopeFromUI());

  // 1) 全域搜尋模式
  if (isGlobalSearchMode && globalSearchResults.length > 0) {
    if (globalSearchIndex > 0) globalSearchIndex--;
    else globalSearchIndex = 0;

    const hit = globalSearchResults[globalSearchIndex];
    if (hit) {
      if (qList) Array.from(qList.children).forEach((el, i) => el.classList.toggle("active", i === globalSearchIndex));
      jumpToSearchHit(hit);
    }
    return;
  }

  // 2) 檢討模式
  if (state.mode === "review") {
    stepReview(-1);
    return;
  }

  // 3) 一般瀏覽
  const list = (state.visibleQuestions && state.visibleQuestions.length) ? state.visibleQuestions : state.questions;
  if (state.index > 0) state.index--;
  else state.index = 0;

  renderQuestion();
  highlightList();
};

nextBtn.onclick = () => {
  saveNotes(state.scope ?? getScopeFromUI());

  // 1) 全域搜尋模式
  if (isGlobalSearchMode && globalSearchResults.length > 0) {
    if (globalSearchIndex < globalSearchResults.length - 1) globalSearchIndex++;
    else globalSearchIndex = globalSearchResults.length - 1;

    const hit = globalSearchResults[globalSearchIndex];
    if (hit) {
      if (qList) Array.from(qList.children).forEach((el, i) => el.classList.toggle("active", i === globalSearchIndex));
      jumpToSearchHit(hit);
    }
    return;
  }

  // 2) 檢討模式
  if (state.mode === "review") {
    stepReview(1);
    return;
  }

  // 3) 一般瀏覽
  const list = (state.visibleQuestions && state.visibleQuestions.length) ? state.visibleQuestions : state.questions;
  if (state.index < list.length - 1) state.index++;
  else state.index = list.length - 1;

  renderQuestion();
  highlightList();
};

try {
  if (!window.notesPagehideBound) {
    window.notesPagehideBound = true;
    window.addEventListener("pagehide", () => {
      try {
        saveNotes(state.scope ?? getScopeFromUI());
      } catch (e) {}
    });
  }
} catch (e) {}


function stepReview(delta){
  if(!state.reviewOrder || !state.reviewOrder.length) return;
  state.reviewPos = Math.min( Math.max(0, (state.reviewPos || 0) + delta), state.reviewOrder.length-1 );
  state.index = state.reviewOrder[state.reviewPos];
  renderQuestion();
  try { highlightList(); } catch {}
}

/* 顯示答案：題目卡右上角切換按鈕（與題號同風格，按一下顯示／再按隱藏） */
const qShowAnsToggle = $("#qShowAnsToggle");
function syncShowAnsToggleUI() {
  if (qShowAnsToggle && showAns) {
    const active = !!showAns.checked;
    qShowAnsToggle.classList.toggle("is-active", active);
    const labelEl = qShowAnsToggle.querySelector(".qcard-ans-toggle-label");
    if (labelEl) labelEl.textContent = active ? "隱藏答案" : "顯示答案";
  }
}
if (showAns) {
  showAns.onchange = () => {
    syncShowAnsToggleUI();
    renderQuestion();
  };
  syncShowAnsToggleUI();
}

(function killToggleAns(){
  try{
    const t = document.getElementById("btnToggleAns");
    if (t) t.remove();
    // 被加回來也隱藏
    const css = document.createElement("style");
    css.textContent = `#btnToggleAns{display:none !important;}`;
    document.head.appendChild(css);
  }catch{}
})();

/* 測驗控制 */
bindTapClick(btnExam, enterFullscreenQuiz);
bindTapClick(btnRandomQuiz, openRandomQuizPrepOverlay);
/* 全螢幕測驗模式（含測驗準備頁） */
function enterFullscreenQuiz(){
  if(!state.questions.length || !Object.keys(state.answers).length){
    alert("請先載入題目與答案。");
    return;
  }

  // 鎖住 body 捲動，關閉時還原
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  const mask = document.createElement("div");
  mask.id = "fsQuizMask";
  mask.style.cssText = `
    position:fixed; inset:0; z-index:100002;
    background:var(--bg,#111);
    display:flex; flex-direction:column;
  `;

  // 注入樣式（測驗頁 + 準備卡片），只注入一次
  if (!document.getElementById("fs-quiz-style")) {
    const css = document.createElement("style");
    css.id = "fs-quiz-style";
    css.textContent = `
      .fs-topbar{
        display:flex;
        align-items:flex-start;
        gap:10px;
        padding:12px 14px;
        border-bottom:1px solid var(--border,#2a2a2a);
        background:var(--card,#1b1b1b);
      }

      /* 手機上超出寬度時由 JS 加上，啟用橫向捲動 */
      .fs-topbar.scrollable{
        overflow-x:auto;
        -webkit-overflow-scrolling:touch;
      }

      .fs-badge{
        padding:6px 10px;
        border:1px solid var(--border,#2a2a2a);
        border-radius:9999px;
        background:transparent;
        color:var(--fg,#fff);
        font-size:14px;
        flex:0 0 auto;
        white-space:nowrap;
      }

      .fs-spacer{ flex:1; min-width:0; }

      .fs-btn{
        padding:10px 14px;
        border-radius:9999px;
        border:1px solid var(--border,#2a2a2a);
        background:transparent;
        color:var(--fg,#fff);
        cursor:pointer;
        font-size:16px;
        flex:0 0 auto;
        white-space:nowrap;
      }
      .fs-btn:hover{
        border-color:var(--accent,#2f74ff);
        color:var(--accent,#2f74ff);
      }

      .fs-main{
        flex:1;
        display:flex;
        flex-direction:column;
        gap:12px;
        padding:16px;
        overflow:auto;
      }
      .fs-card{
        border:1px solid var(--border,#2a2a2a);
        border-radius:16px;
        padding:16px;
        background:var(--card,#1b1b1b);
      }
      .fs-qtext{
        font-size:18px;
        line-height:1.6;
      }
      .fs-qimg{
        margin-top:10px;
        max-width:100%;
        height:auto;
        border-radius:8px;
        border:1px solid var(--border,#2a2a2a);
      }

      /* 全螢幕模式第二張以後的圖片，最多 100% 寬 */
      .fs-qimgs{
        margin-top:10px;
      }
      .fs-qimgs img{
        display:block;
        max-width:100%;
        height:auto;
        border-radius:8px;
        border:1px solid var(--border,#2a2a2a);
        margin-top:10px;
      }

      .fs-opts{
        margin-top:10px;
        display:flex;
        flex-direction:column;
        gap:8px;
      }
      .fs-nav{
        display:flex;
        gap:8px;
        align-items:center;
        margin-top:14px;
      }
      .fs-hidden{
        display:none !important;
      }

      /* 測驗準備卡片 */
      .fs-start-overlay{
        position:fixed;
        inset:0;
        z-index:100002;
        display:flex;
        align-items:center;
        justify-content:center;
        background:rgba(0,0,0,.65);
      }
      .fs-start-card{
        min-width:280px;
        max-width:420px;
        background:var(--card,#1b1b1b);
        border-radius:16px;
        border:1px solid var(--border,#2a2a2a);
        padding:20px 18px;
        box-shadow:0 18px 45px rgba(0,0,0,.4);
      }
      .fs-start-title{
        font-size:18px;
        font-weight:600;
        margin-bottom:12px;
      }
      .fs-start-row{
        font-size:15px;
        margin:4px 0;
      }
      .fs-start-row .value{
        font-weight:600;
      }
      .fs-start-actions{
        margin-top:16px;
        display:flex;
        justify-content:flex-end;
        gap:10px;
      }
      .fs-btn-primary{
        background:var(--accent,#2f74ff);
        color:#fff;
      }

      /* 手機直立：全螢幕測驗上方列 */
      @media (max-width: 600px) and (orientation: portrait) {
        .fs-topbar{
          flex-wrap:wrap;
        }

        /* 科目 / 年份 / 梯次 badge 各占一行 */
        .fs-topbar .fs-badge:nth-child(1),
        .fs-topbar .fs-badge:nth-child(2),
        .fs-topbar .fs-badge:nth-child(3) {
          flex-basis: 100%;
        }

        /* 不需要 spacer */
        .fs-topbar .fs-spacer {
          display:none;
        }
      }
    `;
    document.head.appendChild(css);
  }

  // 先畫完整測驗畫面和準備卡片（準備卡片在最上層）
  mask.innerHTML = `
    <div class="fs-topbar">
      <span class="fs-badge">科目：<span id="fsSubj"></span></span>
      <span class="fs-badge">年份：<span id="fsYear"></span></span>
      <span class="fs-badge">梯次：<span id="fsRound"></span></span>
      <span class="fs-badge" id="fsTimer">剩餘 60:00</span>
      <span class="fs-badge fs-hidden" id="fsReviewTag">回顧模式（僅看錯題）</span>
      <span class="fs-spacer"></span>
      <button id="fsSubmit" class="fs-btn">提交測驗</button>
      <button id="fsClose"  class="fs-btn">關閉</button>
    </div>

    <div class="fs-main">
      <div class="fs-card">
        <div id="fsQNum" class="fs-badge" style="margin-bottom:8px">第 1 題</div>
        <div id="fsQText" class="fs-qtext"></div>
        <img id="fsQImg" class="fs-qimg fs-hidden" alt="">
        <!-- 多圖容器 -->
        <div id="fsQImgs" class="fs-qimgs"></div>
        <div id="fsQOpts" class="fs-opts"></div>
        <div class="fs-nav">
          <button id="fsPrev" class="fs-btn">上一題</button>
          <button id="fsNext" class="fs-btn">下一題</button>
        </div>
      </div>
    </div>

    <!-- 測驗準備卡片 -->
    <div id="fsStartOverlay" class="fs-start-overlay">
      <div class="fs-start-card">
        <div class="fs-start-title">測驗準備</div>
        <div class="fs-start-row">科目：<span class="value" id="fsStartSubj"></span></div>
        <div class="fs-start-row">年份：<span class="value" id="fsStartYear"></span></div>
        <div class="fs-start-row">梯次：<span class="value" id="fsStartRound"></span></div>
        <div class="fs-start-row">作答時間：<span class="value">60 分鐘</span></div>
        <div class="fs-start-actions">
          <button id="fsStartCancel" class="fs-btn">取消</button>
          <button id="fsStartBtn" class="fs-btn fs-btn-primary">進入作答</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(mask);

  const fsTopbar = mask.querySelector('.fs-topbar');
  function updateFsTopbarScrollable() {
    if (!fsTopbar) return;
    const isPhone = window.innerWidth <= 768;
    const isOverflow = fsTopbar.scrollWidth > fsTopbar.clientWidth;
    if (isPhone && isOverflow) {
      fsTopbar.classList.add('scrollable');
    } else {
      fsTopbar.classList.remove('scrollable');
    }
  }
  setTimeout(updateFsTopbarScrollable, 0);
  window.addEventListener('resize', updateFsTopbarScrollable);

  // 測驗本體用到的節點
  const fs = {
    mask,
    fsSubj: document.getElementById("fsSubj"),
    fsYear: document.getElementById("fsYear"),
    fsRound: document.getElementById("fsRound"),
    fsTimer: document.getElementById("fsTimer"),
    fsReviewTag: document.getElementById("fsReviewTag"),
    fsQNum: document.getElementById("fsQNum"),
    fsQText: document.getElementById("fsQText"),
    fsQImg: document.getElementById("fsQImg"),
    fsQImgs: document.getElementById("fsQImgs"),    // 多圖容器
    fsQOpts: document.getElementById("fsQOpts"),
    fsPrev: document.getElementById("fsPrev"),
    fsNext: document.getElementById("fsNext"),
    fsSubmit: document.getElementById("fsSubmit"),
    fsClose: document.getElementById("fsClose")
  };

  // 「測驗準備」卡片節點
  const fsStartOverlay = document.getElementById("fsStartOverlay");
  const fsStartSubj    = document.getElementById("fsStartSubj");
  const fsStartYear    = document.getElementById("fsStartYear");
  const fsStartRound   = document.getElementById("fsStartRound");
  const fsStartBtn     = document.getElementById("fsStartBtn");
  const fsStartCancel  = document.getElementById("fsStartCancel");

  // 卷別資訊（上方列和準備卡片共用）
  const subjLabel = getSubjectLabel();
  if (fs.fsSubj)  fs.fsSubj.textContent  = subjLabel;
  if (fs.fsYear)  fs.fsYear.textContent  = yearSel.value;
  if (fs.fsRound) fs.fsRound.textContent = roundSel.value;

  if (fsStartSubj)  fsStartSubj.textContent  = subjLabel;
  if (fsStartYear)  fsStartYear.textContent  = yearSel.value;
  if (fsStartRound) fsStartRound.textContent = roundSel.value;

  // 測驗狀態（先建立，不啟動計時）
  const qs = {
    mode: "quiz",
    index: 0,
    reviewOrder: [],
    reviewPos: 0,
    remain: 60*60,
    timerId: null
  };

  // 導覽 / 提交 / 關閉
  bindTapClick(fs.fsPrev,  ()=> {
    if(qs.mode==="review"){
      stepReview(-1);
    } else {
      if(qs.index>0) qs.index--;
    }
    renderFS();
  });
  bindTapClick(fs.fsNext,  ()=> {
    if(qs.mode==="review"){
      stepReview( 1);
    } else {
      if(qs.index<state.questions.length-1) qs.index++;
    }
    renderFS();
  });
  bindTapClick(fs.fsSubmit, ()=> submitFS());
  bindTapClick(fs.fsClose,  ()=> closeFS());

  // 「進入作答」：清除舊作答並開始計時
  if (fsStartBtn){
    bindTapClick(fsStartBtn, ()=>{
      resetUserAnswersForCurrentScope();

      qs.mode   = "quiz";
      qs.index  = 0;
      qs.reviewOrder = [];
      qs.reviewPos   = 0;
      qs.remain = 60*60;

      renderFS();
      tickFS();
      qs.timerId = setInterval(tickFS, 1000);

      fsStartOverlay?.classList.add("fs-hidden");
    });
  }

  // 「取消」：關閉全螢幕
  if (fsStartCancel){
    bindTapClick(fsStartCancel, ()=>{
      if(qs.timerId){ clearInterval(qs.timerId); qs.timerId = null; }
      try{ document.body.removeChild(mask); }catch{}
      document.body.style.overflow = prevOverflow || "";
      state.mode = "browse";
      renderQuestion();
    });
  }

  // 先畫題目內容（不計時）
  renderFS();

  function renderFS(){
    const q = state.questions[qs.index];
    if(!q){
      fs.fsQNum.textContent = "";
      fs.fsQText.textContent = "題目載入失敗";
      fs.fsQOpts.innerHTML = "";
      fs.fsQImg.classList.add("fs-hidden");
      if (fs.fsQImgs) fs.fsQImgs.innerHTML = "";
      return;
    }

    fs.fsQNum.textContent = `第 ${q.id} 題`;
    fs.fsQText.innerHTML  = escapeHTML(q.text);

    // image / images：第一張放 fsQImg，其餘放 fsQImgs
    let imgs = [];
    if (Array.isArray(q.images) && q.images.length) {
      imgs = q.images.slice();
    } else if (q.image) {
      imgs = [q.image];
    }

    // 主圖處理（第一張）
    if (imgs.length) {
      const first = imgs[0];
      const raw = resolveImage(first);
      const bust = (raw.includes("?") ? "&" : "?") + "v=" + Date.now();
      fs.fsQImg.src = raw + bust;
      fs.fsQImg.classList.remove("fs-hidden");
    } else {
      fs.fsQImg.classList.add("fs-hidden");
      fs.fsQImg.removeAttribute("src");
    }

    // 額外圖片（第二張以後）
    if (fs.fsQImgs) {
      fs.fsQImgs.innerHTML = "";
      if (imgs.length > 1) {
        const extra = imgs.slice(1);
        extra.forEach(src => {
          const url = resolveImage(src);
          if (!url) return;
          const bust = (url.includes("?") ? "&" : "?") + "v=" + Date.now();
          const img = document.createElement("img");
          img.src = url + bust;
          img.alt = q.text ? String(q.text).slice(0, 40) : "question image";
          fs.fsQImgs.appendChild(img);
        });
      }
    }

    // 選項
    fs.fsQOpts.innerHTML = "";
    const ua = (state.user[String(q.id)]||"").toUpperCase();
    const letters = ["A","B","C","D"];
    const correctSet = new Set(
      String(state.answers[String(q.id)]||"")
        .toUpperCase()
        .split("/")
        .filter(Boolean)
    );

    letters.forEach(L=>{
      const line = document.createElement("label");
      line.style.display="flex";
      line.style.alignItems="center";
      line.style.gap="10px";

      const rb = document.createElement("input");
      rb.type = "radio";
      rb.name = "fs-opt";
      rb.disabled = (qs.mode==="review");
      rb.checked = (ua===L);
      rb.onchange = ()=>{ state.user[String(q.id)] = L; persistAnswer(); };

      const span = document.createElement("span");
      span.innerText = `${L}. ${q.options?.[L]??""}`;

      if(qs.mode==="review"){
        if (ua === L) {
          span.innerText += "（你選）";
          span.style.color = "#6aa0ff";
        }
        if (correctSet.has(L)) {
          span.innerText += "（正解）";
          span.style.color = "#c40000";
        }
      }

      line.appendChild(rb);
      line.appendChild(span);
      fs.fsQOpts.appendChild(line);
    });

    fs.fsReviewTag.classList.toggle("fs-hidden", qs.mode!=="review");
  }

  function stepReview(delta){
    if(!qs.reviewOrder.length) return;
    qs.reviewPos = Math.min(Math.max(0, qs.reviewPos + delta), qs.reviewOrder.length-1);
    qs.index = qs.reviewOrder[qs.reviewPos];
  }

  function tickFS(){
    qs.remain--; if(qs.remain<0) qs.remain=0;
    const m = String(Math.floor(qs.remain/60)).padStart(2,"0");
    const s = String(qs.remain%60).padStart(2,"0");
    fs.fsTimer.textContent = `剩餘 ${m}:${s}`;
    if(qs.remain===0){ submitFS(); }
  }

  function submitFS() {
    let correct = 0;
    const wrong = [];

    state.questions.forEach((q, idx) => {
      const qid = String(q.id);
      const caRaw = String(state.answers[qid] || "").toUpperCase();
      const set = new Set(
        caRaw
          .split(/[\/,]/)
          .map(s => s.trim())
          .filter(Boolean)
      );
      const ua = String(state.user[qid] || "").toUpperCase();

      if (set.has("ALL") || set.has(ua)) {
        correct++;
      } else {
        wrong.push({
          qid,
          idx,
          ua,
          ca: Array.from(set).join("/")
        });
      }
    });

    const total = state.questions.length;
    const score = total ? ((correct / total) * 100).toFixed(2) : "0.00";

    const row = {
      ts: new Date().toLocaleString(),
      subj: getSubjectLabel(),
      year: yearSel ? yearSel.value : "",
      round: roundSel ? roundSel.value : "",
      total,
      correct,
      score,
      wrongIds: wrong.map(w => w.qid).join(","),
      wrongDetail: wrong.map(w => `${w.qid}:${w.ua || "-"}→${w.ca || "-"}`).join("、"),
      summary: summarizeChoices()
    };
    applyQuizProgressResult(
      state.questions,
      state.user,
      state.answers,
      {
        subj: subjectSel ? subjectSel.value : '',
        year: yearSel ? yearSel.value : '',
        round: roundSel ? (roundSel.value || roundSel.options?.[roundSel.selectedIndex]?.textContent || '') : ''
      }
    );

    appendRecord(row);

    if (qs.timerId) {
      clearInterval(qs.timerId);
      qs.timerId = null;
    }

    const goReview = window.confirm(
      `本卷得分：${score} 分（${correct}/${total}）\n是否只看本次錯題？`
    );

    if (goReview && wrong.length) {
      qs.mode = "review";
      fs.fsTimer.classList.add("fs-hidden");
      fs.fsSubmit.classList.add("fs-hidden");
      qs.reviewOrder = wrong.map(w => w.idx);
      qs.reviewPos = 0;
      qs.index = qs.reviewOrder[0];
      renderFS();
    } else {
      closeFS();
    }
  }

  function closeFS(){
    if(qs.timerId){ clearInterval(qs.timerId); qs.timerId=null; }
    try{ document.body.removeChild(mask); }catch{}
    document.body.style.overflow = prevOverflow || "";
    state.mode="browse";
    renderQuestion();
  }
}


bindTapClick(btnSubmit, submitQuiz);
bindTapClick(btnClose,  closeQuiz);

// startQuiz / openQuizWindow
function startQuiz(){
  if(!state.questions.length || !Object.keys(state.answers).length){
    alert("請先載入題目與答案。");
    return;
  }

  // 先清除目前卷別的舊作答
  resetUserAnswersForCurrentScope();

  state.mode="quiz";
  document.body.classList.add("quiz-mode");
  state.remain = 60*60; // 60 分鐘
  timerBadge.classList.remove("hidden");
  btnSubmit.classList.remove("hidden");
  btnClose.classList.remove("hidden");
  reviewTag.classList.add("hidden");
  tick(); 
  state.timerId = setInterval(tick, 1000);

  renderQuestion();
}

function openQuizWindow(payload){
  // 開新視窗（要由使用者點擊觸發才不會被擋）
  const w = window.open("", "quizWin", "width=980,height=760,noopener,noreferrer");
  if(!w){
    alert("瀏覽器封鎖了彈出視窗，請允許本站的彈出視窗再試一次。");
    return;
  }
  // 注入 HTML
  w.document.open();
  w.document.write(POPUP_HTML);
  w.document.close();

  // 等彈窗回報 READY 再傳題庫
  function onReady(e){
    if(e.source === w && e.data && e.data.type === "QUIZ_READY"){
      try{ w.postMessage({type:"QUIZ_DATA", payload}, "*"); }catch{}
      window.removeEventListener("message", onReady);
    }
  }
  window.addEventListener("message", onReady);
}
function closeQuiz(){
  if(state.timerId){ clearInterval(state.timerId); state.timerId=null; }
  state.mode="browse";
  document.body.classList.remove("quiz-mode");
  timerBadge.classList.add("hidden");
  btnSubmit.classList.add("hidden");
  btnClose.classList.add("hidden");
  reviewTag.classList.add("hidden");
  renderQuestion();
}

function tick(){
  state.remain--; if(state.remain<0){ state.remain=0; }
  const m = String(Math.floor(state.remain/60)).padStart(2,"0");
  const s = String(state.remain%60).padStart(2,"0");
  timerBadge.textContent = `剩餘 ${m}:${s}`;
  if(state.remain===0){ submitQuiz(); }
}

function submitQuiz() {
  // 不是測驗模式就關閉
  if (state.mode !== "quiz") {
    closeQuiz();
    return;
  }

  let correct = 0;
  const wrong = [];

  state.questions.forEach((q, idx) => {
    const qid = String(q.id);
    const caRaw = String(state.answers[qid] || "").toUpperCase();

    // 支援 "A/B" 或 "A,B"
    const set = new Set(
      caRaw
        .split(/[\/,]/)
        .map(s => s.trim())
        .filter(Boolean)
    );

    const ua = String(state.user[qid] || "").toUpperCase();

    // 規則：
    // - 答案含 "ALL"：任何選項都算對
    // - 否則選到 set 裡任一個就算對
    if (set.has("ALL") || set.has(ua)) {
      correct++;
    } else {
      wrong.push({
        qid,
        idx,
        ua,
        ca: Array.from(set).join("/")
      });
    }
  });

  const total = state.questions.length;
  const score = total ? ((correct / total) * 100).toFixed(2) : "0.00";

  const row = {
    ts: new Date().toLocaleString(),
    subj: subjectSel ? subjectSel.value : "",
    year: yearSel ? yearSel.value : "",
    round: roundSel ? roundSel.value : "",
    total,
    correct,
    score,
    wrongIds: wrong.map(w => w.qid).join(","),
    wrongDetail: wrong.map(w => `${w.qid}:${w.ua || "-"}→${w.ca || "-"}`).join("、"),
    summary: summarizeChoices()
  };
  applyQuizProgressResult(
    state.questions,
    state.user,
    state.answers,
    {
      subj: subjectSel ? subjectSel.value : '',
      year: yearSel ? yearSel.value : '',
      round: roundSel ? (roundSel.value || roundSel.options?.[roundSel.selectedIndex]?.textContent || '') : ''
    }
  );

  appendRecord(row);

  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }

  const goReview = window.confirm(
    `本卷得分：${score} 分（${correct}/${total}）\n是否只看本次錯題？`
  );

  if (goReview && wrong.length) {
    state.mode = "review";
    timerBadge.classList.add("hidden");
    btnSubmit.classList.add("hidden");
    btnClose.classList.remove("hidden");
    state.reviewOrder = wrong.map(w => w.idx);
    state.reviewPos = 0;
    state.index = state.reviewOrder[0];
    reviewTag.classList.remove("hidden");
    renderQuestion();
  } else {
    closeQuiz();
  }
}


function summarizeChoices(){
  const cnt = {A:0,B:0,C:0,D:0,"未答":0};
  state.questions.forEach(q=>{
    const ua=(state.user[String(q.id)]||"").toUpperCase();
    if(cnt[ua]!=null) cnt[ua]++; else cnt["未答"]++;
  });
  return Object.entries(cnt).map(([k,v])=>`${k}:${v}`).join(",");
}
bindTapClick(btnRecords, showRecords);

// 字卡 Flashcards
const FLASHCARDS_STORAGE_KEY = 'ntuvm-flashcards-data-v2';
function fcImportFlashcards(parentId = null) {
  const pick = document.createElement('input');
  pick.type = 'file';
  pick.accept = 'application/json';
  pick.onchange = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      const text = await f.text();
      const data = JSON.parse(text);
      let name = '';
      let rows = [];
      if (Array.isArray(data)) {
        rows = data.filter(x => x && (x.front || x.back))
                   .map(x => ({ front: String(x.front || ''), back: String(x.back || '') }));
        name = prompt('請輸入主題名稱：', (f.name || '').replace(/\.json$/i,'').slice(0,40)) || '未命名主題';
      } else if (data && Array.isArray(data.cards)) {
        name = String(data.name || '').trim() || prompt('請輸入主題名稱：', '新主題') || '未命名主題';
        rows = data.cards.filter(x => x && (x.front || x.back))
                         .map(x => ({ front: String(x.front || ''), back: String(x.back || '') }));
      } else {
        alert('匯入格式不支援，請提供 JSON：[{front,back}] 或 {name, cards:[...]}');
        return;
      }
      
      // 要傳物件 { name, parentId, type }
      const newNode = fcCreateNode({ name: name, parentId: parentId ?? null, type: 'topic' });
      if (!newNode) return;
      
      fcReplaceCardsOfNode(newNode.id, rows);

      // 全域函式名稱有前綴 __
      if (parentId == null) {
        window.__fcRenderHomeList?.(); 
      } else {
        window.__fcRenderFolderList?.();
      }
      
      alert(`已匯入主題「${name}」，共 ${rows.length} 張卡片。`);
      
      if (typeof window.__fcRenderHomeList === 'function') window.__fcRenderHomeList();
      if (typeof window.__fcRenderFolderList === 'function') window.__fcRenderFolderList();

    } catch (err) {
      console.error('匯入失敗：', err);
      alert('匯入失敗，請確認檔案內容。');
    }
  };
  pick.click();
}


function fcLoad() {
  try {
    const raw = localStorage.getItem(FLASHCARDS_STORAGE_KEY);
    if (raw) state.flashcards = JSON.parse(raw);
  } catch (e) {
    console.error('fcLoad error:', e);
  }
  if (!state.flashcards || typeof state.flashcards !== 'object') state.flashcards = {};
  if (!Array.isArray(state.flashcards.folders)) state.flashcards.folders = [];
  if (!state.flashcards.cards || typeof state.flashcards.cards !== 'object') state.flashcards.cards = {};
}

function fcSave() {
  try {
    localStorage.setItem(FLASHCARDS_STORAGE_KEY, JSON.stringify(state.flashcards));
  } catch (e) {
    console.error('fcSave error:', e);
  }
}

function fcId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function fcGetNode(id) {
  return state.flashcards.folders.find(x => x.id === id) || null;
}

function fcChildren(parentId) {
  const pid = parentId || null;
  return state.flashcards.folders.filter(x => (x.parentId || null) === pid);
}

function fcCreateNode({ name, parentId = null, type = 'folder' }) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return null;

  const parent = parentId ? fcGetNode(parentId) : null;
  // 主題底下不要主題
  if (type === 'topic' && parent && parent.type === 'topic') {
    alert('主題底下不能再新增主題，只能新增資料夾或字卡。');
    return null;
  }

  const node = {
    id: fcId('fc'),
    name: trimmed,
    parentId: parentId || null,
    type: type === 'topic' ? 'topic' : 'folder',
    items: [] // cardIds
  };
  state.flashcards.folders.push(node);
  fcSave();
  return node;
}

function fcDeleteNodeRecursive(nodeId) {
  const node = fcGetNode(nodeId);
  if (!node) return;

  // 刪掉此節點字卡
  (node.items || []).forEach(cid => { delete state.flashcards.cards[cid]; });

  // 刪掉子節點
  fcChildren(nodeId).forEach(ch => fcDeleteNodeRecursive(ch.id));

  // 移除節點本身
  state.flashcards.folders = state.flashcards.folders.filter(x => x.id !== nodeId);
  fcSave();
}

function fcReplaceCardsOfNode(nodeId, rows) {
  const node = fcGetNode(nodeId);
  if (!node) return;

  // 清空舊卡
  (node.items || []).forEach(cid => { delete state.flashcards.cards[cid]; });
  node.items = [];

  // 建立新卡
  (rows || []).forEach(r => {
    const front = String(r.front || '').trim();
    const back = String(r.back || '').trim();
    if (!front && !back) return; // 空列略過
    const id = fcId('card');
    state.flashcards.cards[id] = { id, folderId: nodeId, front, back };
    node.items.push(id);
  });

  fcSave();
}

// Style
function fcBuildNodeLabel(label, node) {
  label.innerHTML = '';
  const icon = document.createElement('span');
  icon.className = 'fc-node-icon';
  icon.textContent = node.type === 'topic' ? '📘' : '📁';
  const txt = document.createElement('span');
  txt.className = 'fc-node-text';
  const nm = document.createElement('span');
  nm.className = 'fc-node-name';
  nm.textContent = node.name || '';
  nm.title = node.name || '';
  const meta = document.createElement('span');
  meta.className = 'fc-node-meta';
  try {
    if (node.type === 'topic') meta.textContent = `${(node.items || []).length} 張字卡`;
    else meta.textContent = `${fcChildren(node.id).length} 個項目`;
  } catch { meta.textContent = ''; }
  txt.appendChild(nm);
  txt.appendChild(meta);
  label.appendChild(icon);
  label.appendChild(txt);
}

function fcEnsureStyle() {
  if (document.getElementById('fc-style-v2')) return;
  const s = document.createElement('style');
  s.id = 'fc-style-v2';
  s.textContent = `
    .fc-mask{position:fixed;inset:0;z-index:100120;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center}
    .fc-screen{position:fixed;inset:0;z-index:100121;background:var(--bg,#0b1220);color:var(--fg,#fff);display:flex;flex-direction:column}
    .fc-top{display:flex;align-items:center;gap:10px;padding:14px 14px;border-bottom:1px solid var(--border,#233);background:rgba(0,0,0,.12)}
    .fc-top .title{font-weight:800;font-size:16px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .fc-iconbtn{width:40px;height:36px;border-radius:12px;border:1px solid var(--border,#333);background:transparent;color:var(--fg,#fff);cursor:pointer;font-size:18px;display:flex;align-items:center;justify-content:center}
    .fc-iconbtn:hover{border-color:var(--accent,#2f74ff);color:var(--accent,#2f74ff)}
    .fc-body{flex:1;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:12px}
    .fc-panel{border:1px solid var(--border,#333);border-radius:16px;background:var(--card,#0b1220);padding:12px}
    .fc-row{display:flex;gap:10px;align-items:center}
    .fc-input{width:100%;box-sizing:border-box;padding:12px 12px;border-radius:14px;border:1px solid var(--border,#333);background:rgba(255,255,255,.06);color:var(--fg,#fff);outline:none;font-size:15px}
    textarea.fc-input{
      min-height:96px;
      resize:vertical;
      line-height:1.4;
      white-space:pre-wrap;
    }
    .fc-input:focus{border-color:var(--accent,#2f74ff)}
    .fc-list{display:flex;flex-direction:column;gap:10px}
    .fc-node{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:12px 12px;border:1px solid var(--border,#333);border-radius:14px;background:rgba(255,255,255,.04)}
    .fc-node .label{font-weight:700;cursor:inherit;flex:1;min-width:0}
    .fc-btn{padding:8px 12px;border-radius:9999px;border:1px solid var(--border,#333);background:transparent;color:var(--fg,#fff);cursor:pointer;font-size:13px}
    .fc-btn:hover{border-color:var(--accent,#2f74ff);color:var(--accent,#2f74ff)}
    .fc-btn.danger{color:#ff6b6b}
    .fc-btn.danger:hover{border-color:#ff6b6b;color:#ff6b6b}
    .fc-subtitle{font-weight:800;margin:2px 2px 8px 2px;opacity:.9}
    .fc-cardrow{border:1px solid var(--border,#333);border-radius:16px;padding:12px;background:rgba(255,255,255,.03)}
    .fc-cardrow .meta{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px}
    .fc-cardrow .meta .idx{font-weight:800;opacity:.75}
    .fc-cardrow .grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
    .fc-floating-plus{position:fixed;left:50%;transform:translateX(-50%);bottom:18px;width:54px;height:54px;border-radius:9999px;border:none;background:var(--accent,#2f74ff);color:#fff;font-size:28px;cursor:pointer;z-index:100130;box-shadow:0 10px 30px rgba(0,0,0,.45)}
    .fc-floating-plus:active{transform:translateX(-50%) scale(.98)}
    .fc-hint{color:var(--muted,#aaa);font-size:13px;line-height:1.6}

    /* Viewer */
    .fc-viewer-mask{position:fixed;inset:0;z-index:100200;background:rgba(0,0,0,.8);display:flex;align-items:center;justify-content:center;padding:16px}
    .fc-viewer-card{
      width:min(520px,92vw);
      height:min(540px,72vh);
      background:rgba(255,255,255,.06);
      border:1px solid var(--border,#333);
      border-radius:24px;
      padding:26px;
      cursor:pointer;
      position:relative;
      backdrop-filter: blur(8px);

      /* 置中，捲動交給 overflow:auto */
      overflow:auto;
      -webkit-overflow-scrolling:touch;
      display:flex;
      align-items:center;
      justify-content:center;
    }

    .fc-viewer-text{
      font-size:40px;
      font-weight:800;
      letter-spacing:.5px;
      text-align:center;
      line-height:1.25;
      word-break:break-word;
      overflow-wrap:anywhere;
      white-space:pre-wrap;

      /* 長內容在卡片內捲動 */
      width:100%;
    }

    .fc-viewer-close{position:fixed;top:16px;left:16px;z-index:100210;width:44px;height:44px;border-radius:9999px;border:1px solid var(--border,#333);background:rgba(0,0,0,.25);color:var(--fg,#fff);font-size:22px;cursor:pointer;display:flex;align-items:center;justify-content:center}
    .fc-viewer-close:hover{border-color:var(--accent,#2f74ff);color:var(--accent,#2f74ff)}

    /* 平板 */
    @media (max-width: 1024px){
      .fc-viewer-text{font-size:34px}
    }
    /* 手機 */
    @media (max-width: 768px){
      .fc-body{padding:12px}
      .fc-cardrow .grid{grid-template-columns:1fr;gap:10px}
      .fc-viewer-text{font-size:28px}
    }

    /* 字卡清單 */
    .fc-top{flex-wrap:wrap;row-gap:10px}
    .fc-top .title{font-size:18px}
    .fc-top .fc-btn{height:36px;padding:0 14px;border-radius:10px;font-size:14px;white-space:nowrap}
    .fc-panel{padding:14px}
    .fc-subtitle{font-size:13px;letter-spacing:.5px;color:var(--muted,#aab);opacity:1;margin:0 2px 10px}
    .fc-node{gap:12px;padding:12px 14px;border-radius:14px;transition:border-color .15s,background .15s}
    .fc-node:hover{border-color:var(--accent,#2f74ff)}
    .fc-node .label{display:flex;align-items:center;gap:10px;font-weight:700}
    .fc-node-icon{font-size:22px;line-height:1;flex-shrink:0}
    .fc-node-text{display:flex;flex-direction:column;gap:2px;min-width:0}
    .fc-node-name{font-size:16px;line-height:1.35;overflow-wrap:anywhere;word-break:break-word;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .fc-node-meta{font-size:12px;font-weight:500;color:var(--muted,#99a)}
    .fc-node-meta:empty{display:none}
    .fc-node-actions{display:flex;gap:8px;flex-shrink:0}
    .fc-node-actions .fc-btn{height:34px;padding:0 14px;border-radius:10px;font-size:14px;white-space:nowrap}
    .fc-btn.primary{background:rgba(127,160,255,.12);border-color:var(--accent,#2f74ff);color:var(--fg,#fff)}
    .fc-btn.primary:hover{background:var(--accent,#2f74ff);color:#fff}
    @media (max-width: 768px){
      .fc-top{padding:12px}
      .fc-top .title{flex:1 1 calc(100% - 60px)}
      .fc-top .fc-btn{flex:1 1 0;padding:0 6px;min-width:0}
      .fc-node--topic{flex-wrap:wrap}
      .fc-node--topic .label{flex:1 1 100%}
      .fc-node--topic .fc-node-actions{flex:1 1 100%;display:grid;grid-template-columns:1fr 1fr 1fr 1fr;padding-top:10px;border-top:1px solid var(--border,#333)}
      .fc-node--topic .fc-node-actions .fc-btn{padding:0 4px}
      .fc-node--folder .fc-node-actions .fc-btn{padding:0 12px}
    }
  `;
  document.head.appendChild(s);
}
function fcOpenEditor(mode = 'create', parentId = null, nodeId = null, type = 'topic') {
  
    // 支援 fcOpenEditor('create', ...) 和 fcOpenEditor({ mode:'create', ... })
  if (mode && typeof mode === 'object') {
    const opts = mode;
    mode = opts.mode ?? 'create';
    parentId = opts.parentId ?? null;
    nodeId = opts.nodeId ?? null;
    type = opts.type ?? 'topic';
  }

  mode = String(mode || 'create').toLowerCase();
  type = (type === 'topic' ? 'topic' : 'folder');

  fcEnsureStyle();
  fcLoad();

  let node = null;
  if (mode === 'edit') {
    node = fcGetNode(nodeId);
    if (!node) {
      alert('找不到這個卡片集 / 節點');
      return;
    }
  }

  const old = document.getElementById('fc-editor-screen');
  if (old) old.remove();

  const screen = document.createElement('div');
  screen.id = 'fc-editor-screen';
  screen.className = 'fc-screen';
  screen.innerHTML = `
    <div class="fc-top">
      <button class="fc-iconbtn" id="fc-editor-close" title="關閉">✕</button>
      <button class="fc-btn" id="fc-editor-export" title="匯出 JSON">匯出</button>
      <div class="title">${mode === 'edit' ? '編輯字卡' : '新增字卡'}</div>
      <button class="fc-iconbtn" id="fc-editor-save" title="儲存">✓</button>
    </div>

    <div class="fc-body">
      <div class="fc-panel">
        <div class="fc-subtitle">名稱</div>
        <input class="fc-input" id="fc-editor-name" type="text" placeholder="例如：病理學...">
      </div>

      <div class="fc-panel">
        <div class="fc-subtitle">字卡 <span style="font-size:12px;opacity:0.7;"></span></div>
        <div class="fc-list" id="fc-editor-cards"></div>
      </div>

      <button class="fc-floating-plus" id="fc-editor-add-card">＋</button>
    </div>
  `;
  document.body.appendChild(screen);

  const nameInput = document.getElementById('fc-editor-name');
  const cardsList = document.getElementById('fc-editor-cards');
  const btnSave = document.getElementById('fc-editor-save');
  const btnClose = document.getElementById('fc-editor-close');
  const btnAddCard = document.getElementById('fc-editor-add-card');
  const btnExport = document.getElementById('fc-editor-export');

  function addCardRow({ front = '', back = '' } = {}) {
    const row = document.createElement('div');
    row.className = 'fc-cardrow';

    const meta = document.createElement('div');
    meta.className = 'meta';

    const idxSpan = document.createElement('span');
    idxSpan.className = 'idx';
    meta.appendChild(idxSpan);

    const btnDel = document.createElement('button');
    btnDel.className = 'fc-btn danger';
    btnDel.textContent = '刪除';
    btnDel.onclick = () => {
      row.remove();
      updateCardNumbers();
    };
    meta.appendChild(btnDel);

    const grid = document.createElement('div');
    grid.className = 'grid';

    const inp1 = document.createElement('textarea');
    inp1.className = 'fc-input';
    inp1.placeholder = '正面（題目）';
    inp1.value = front;
    inp1.rows = 3;

    const inp2 = document.createElement('textarea');
    inp2.className = 'fc-input';
    inp2.placeholder = '背面（答案）';
    inp2.value = back;
    inp2.rows = 3;

    grid.appendChild(inp1);
    grid.appendChild(inp2);

    row.appendChild(meta);
    row.appendChild(grid);

    cardsList.appendChild(row);
    updateCardNumbers();
  }

  function updateCardNumbers() {
    Array.from(cardsList.children).forEach((row, i) => {
      const span = row.querySelector('.idx');
      if (span) span.textContent = String(i + 1);
    });
  }

  function collectEditorRows() {
    return Array.from(cardsList.children)
      .map(row => {
        const inputs = row.querySelectorAll('textarea.fc-input');
        const front = (inputs[0]?.value ?? '').trim();
        const back = (inputs[1]?.value ?? '').trim();
        return { front, back };
      })
      .filter(r => r.front && r.back);
  }

  function sanitizeFilename(s) {
    return String(s || 'flashcards')
      .replace(/[\\/:*?"<>|]+/g, '_')
      .slice(0, 60);
  }

  // 編輯模式：讀取既有資料
  if (mode === 'edit') {
    nameInput.value = node.name || '';

    // 1) 先用 node.items（cardId 陣列）
    let cardIds = Array.isArray(node.items) ? node.items.slice() : [];

    // 2) node.items 壞掉或空的：用 cards 的 folderId 反查
    if ((!cardIds || !cardIds.length) && state.flashcards && state.flashcards.cards) {
      const recovered = Object.values(state.flashcards.cards)
        .filter(c => c && String(c.folderId) === String(node.id))
        .map(c => c.id)
        .filter(Boolean);

      if (recovered.length) {
        // 依 id 裡的 timestamp 排序（card-<ts>-xxxx）
        recovered.sort((a, b) => {
          const ta = Number(String(a).split('-')[1]) || 0;
          const tb = Number(String(b).split('-')[1]) || 0;
          return ta - tb;
        });

        cardIds = recovered;
        node.items = recovered.slice();
        fcSave();
      }
    }

    // 3) 把卡片放進編輯器
    cardIds.forEach(cid => {
      const card = state.flashcards.cards?.[cid];
      if (card) addCardRow({ front: card.front, back: card.back });
    });
  }

  // 至少留一列空白
  if (!cardsList.children.length) addCardRow({ front: '', back: '' });

  btnAddCard.onclick = () => {
    addCardRow({ front: '', back: '' });
    cardsList.lastChild?.querySelector('textarea')?.focus();
  };

  if (btnExport) {
    btnExport.onclick = () => {
      const name = (nameInput.value || '').trim();
      const rows = collectEditorRows();
      const payload = { name, cards: rows };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });

      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${sanitizeFilename(name)}.json`;
      document.body.appendChild(a);
      a.click();

      setTimeout(() => {
        try { URL.revokeObjectURL(a.href); } catch {}
        try { a.remove(); } catch {}
      }, 500);
    };
  }

  btnClose.onclick = () => {
    try { screen.remove(); } catch {}
  };

  btnSave.onclick = () => {
    const name = (nameInput.value || '').trim();
    if (!name) {
      alert('請輸入名稱');
      nameInput.focus();
      return;
    }

    const rows = collectEditorRows();

    // 原本有卡、現在 rows 是 0 時先確認，避免誤刪
    if (mode === 'edit') {
      const had = Array.isArray(node.items) && node.items.length > 0;
      if (had && rows.length === 0) {
        const ok = confirm('目前沒有任何有效字卡（正面+背面）內容。\n\n按「確定」會把這個卡片集清空。\n按「取消」回去再檢查一下。');
        if (!ok) return;
      }
    }

    if (mode === 'create') {
      const newNode = fcCreateNode({ name, parentId, type: (type === 'topic' ? 'topic' : 'folder') });
      if (newNode) {
        fcReplaceCardsOfNode(newNode.id, rows);
        alert(`已建立：${name}（${rows.length} 張）`);
      }
      try { screen.remove(); } catch {}
      setTimeout(() => {
        try {
          if (typeof window.fcRenderHomeList === 'function') window.fcRenderHomeList();
          if (typeof window.fcRenderFolderList === 'function') window.fcRenderFolderList();
        } catch (e) {
          console.error('flashcards directory refresh failed', e);
        }
      }, 0);

      return;
    }

    // edit：存檔時再抓一次 node
    let liveNode = node;
    if (!liveNode && nodeId) liveNode = fcGetNode(nodeId);

    if (!liveNode) {
      alert('找不到要儲存的卡片集（可能已被刪除、或 nodeId 沒有正確傳入）。');
      return;
    }

    // 更新外層參照
    node = liveNode;

    liveNode.name = name;
    fcReplaceCardsOfNode(liveNode.id, rows);
    fcSave();
    alert(`已儲存：${name}（${rows.length} 張）`);
    try { screen.remove(); } catch {}
    if (typeof window.fcRenderHomeList === 'function') window.fcRenderHomeList();
    if (typeof window.fcRenderFolderList === 'function') window.fcRenderFolderList();
    if (document.body.contains(nameInput)) setTimeout(() => nameInput.focus(), 100);
  };
   

  setTimeout(() => nameInput.focus(), 50);
}


// 主畫面：資料夾/主題清單
function fcOpenHome() {
  fcEnsureStyle();
  fcLoad();

  if (document.getElementById('fc-screen')) return;

  const screen = document.createElement('div');
  screen.id = 'fc-screen';
  screen.className = 'fc-screen';

  screen.innerHTML = `
    <div class="fc-top">
      <button class="fc-iconbtn" id="fc-home-close" title="退出">✕</button>
      <div class="title">字卡</div>
      <button class="fc-btn" id="fc-home-add-folder" title="新增資料夾">新增資料夾</button>
      <button class="fc-btn" id="fc-home-add-topic" title="新增主題">新增主題</button>
      <button class="fc-btn" id="fc-home-import" title="匯入字卡">匯入字卡</button>

    </div>

    <div class="fc-body">
      <div class="fc-panel">
        <div class="fc-subtitle">資料夾 / 主題</div>
        <div class="fc-list" id="fc-home-list"></div>
      </div>
    </div>
  `;

  document.body.appendChild(screen);

  const close = () => {
    try {
      if (window.__refreshProgressList) window.__refreshProgressList = null;
    } catch (e) {
      console.warn("clear __refreshProgressList failed:", e);
    }
    try { screen.remove(); } catch {}
  };

  document.getElementById('fc-home-close').onclick = close;

  // 新增資料夾：直接建立
  document.getElementById('fc-home-add-folder').onclick = () => {
    const nm = prompt('資料夾名稱：');
    if (!nm || !nm.trim()) return;
    fcCreateNode({ name: nm.trim(), parentId: null, type: 'folder' });
    renderHomeList();
  };

  // 新增主題：開編輯器
  document.getElementById('fc-home-add-topic').onclick = () => {
    fcOpenEditor({ mode: 'create', parentId: null, type: 'topic' });
  };
 
  document.getElementById('fc-home-import').onclick = () => fcImportFlashcards(null);

  function renderHomeList() {
    const list = document.getElementById('fc-home-list');
    if (!list) return;
    list.innerHTML = '';

    const roots = fcChildren(null);
    if (!roots.length) {
      list.innerHTML = `<div class="fc-hint">目前沒有資料夾/主題</div>`;
      return;
    }
    roots.forEach(node => {
      const row = document.createElement('div');
      row.className = 'fc-node';

      // 整列可點、可用鍵盤操作
      row.style.cursor = 'pointer';
      row.tabIndex = 0;
      row.setAttribute('role', 'button');

      const label = document.createElement('div');
      label.className = 'label';
      fcBuildNodeLabel(label, node); row.classList.add(node.type === 'topic' ? 'fc-node--topic' : 'fc-node--folder');
      label.style.cursor = 'inherit';

      const right = document.createElement('div');
      right.className = 'fc-node-actions';

      const openNode = () => {
        if (node.type === 'folder') fcOpenFolder(node.id);
        else fcOpenStudy(node.id);
      };

      row.addEventListener('click', (e) => {
        // 點到按鈕時不開啟整列
        if (e.target && (e.target.closest('button') || e.target.closest('.fc-node-actions'))) return;
        openNode();
      });

      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openNode();
        }
      });

      // topic 才顯示「依序/隨機」
      if (node.type === 'topic') {
        const btnSeq = document.createElement('button');
        btnSeq.className = 'fc-btn primary';
        btnSeq.textContent = '依序';
        btnSeq.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fcOpenStudy(node.id, 0, { shuffle: false });
        };

        const btnShuffle = document.createElement('button');
        btnShuffle.className = 'fc-btn primary';
        btnShuffle.textContent = '隨機';
        btnShuffle.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fcOpenStudy(node.id, 0, { shuffle: true });
        };

        right.appendChild(btnSeq);
        right.appendChild(btnShuffle);
      }

      const edit = document.createElement('button');
      edit.className = 'fc-btn';
      edit.textContent = '編輯';
      edit.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (node.type === 'topic') {
          fcOpenEditor('edit', null, node.id, 'topic');
        } else {
          const newName = prompt('新名稱', node.name);
          if (!newName || !newName.trim()) return;
          node.name = newName.trim();
          fcSave();
          renderHomeList();
        }
      };

      const del = document.createElement('button');
      del.className = 'fc-btn danger';
      del.textContent = '刪除';
      del.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!confirm(`確定刪除「${node.name}」？`)) return;
        fcDeleteNodeRecursive(node.id);
        renderHomeList();
      };

      right.appendChild(edit);
      right.appendChild(del);

      row.appendChild(label);
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  // 給編輯器存檔後刷新用
  window.__fcRenderHomeList = renderHomeList;
  renderHomeList();
}

// 資料夾檢視：只顯示主題/子資料夾
function fcOpenFolder(nodeId) {
  fcEnsureStyle();
  fcLoad();

  const node = fcGetNode(nodeId);
  if (!node || node.type !== 'folder') return;

  const old = document.getElementById('fc-folder-screen');
  if (old) try { old.remove(); } catch {}

  const screen = document.createElement('div');
  screen.id = 'fc-folder-screen';
  screen.className = 'fc-screen';

  screen.innerHTML = `
    <div class="fc-top">
      <button class="fc-iconbtn" id="fc-folder-close" title="返回">✕</button>
      <div class="title">${node.name || '資料夾'}</div>
      <button class="fc-btn" id="fc-folder-add-folder" title="新增資料夾">新增資料夾</button>
      <button class="fc-btn" id="fc-folder-add-topic" title="新增主題">新增主題</button>
      <button class="fc-btn" id="fc-folder-import" title="匯入字卡">匯入字卡</button>
    </div>

    <div class="fc-body">
      <div class="fc-panel">
        <div class="fc-subtitle">內容</div>
        <div class="fc-list" id="fc-folder-list"></div>
      </div>
    </div>
  `;

  document.body.appendChild(screen);

  // ✕：有上一層就回上一層，否則回根目錄
  const close = () => {
    if (node.parentId) {
      fcOpenFolder(node.parentId);
    } else {
      try { screen.remove(); } catch {}
    }
  };
  document.getElementById('fc-folder-close').onclick = close;

  // 在此資料夾內新增資料夾
  document.getElementById('fc-folder-add-folder').onclick = () => {
    const nm = prompt('子資料夾名稱：');
    if (!nm || !nm.trim()) return;
    fcCreateNode({ name: nm.trim(), parentId: node.id, type: 'folder' });
    renderFolderList();
    if (typeof window.__fcRenderHomeList === 'function') window.__fcRenderHomeList();
  };

  // 在此資料夾內新增主題
  document.getElementById('fc-folder-add-topic').onclick = () => {
    fcOpenEditor({ mode: 'create', parentId: node.id, type: 'topic' });
  };

  document.getElementById('fc-folder-import').onclick = () => fcImportFlashcards(node.id);

  function renderFolderList() {
    const list = document.getElementById('fc-folder-list');
    if (!list) return;
    list.innerHTML = '';

    const kids = fcChildren(node.id);
    if (!kids.length) {
      list.innerHTML = `<div class="fc-hint">目前沒有內容。</div>`;
      return;
    }
    kids.forEach(ch => {
      const row = document.createElement('div');
      row.className = 'fc-node';

      // 整列可點、可用鍵盤操作
      row.style.cursor = 'pointer';
      row.tabIndex = 0;
      row.setAttribute('role', 'button');

      const label = document.createElement('div');
      label.className = 'label';
      fcBuildNodeLabel(label, ch); row.classList.add(ch.type === 'topic' ? 'fc-node--topic' : 'fc-node--folder');
      label.style.cursor = 'inherit';

      const right = document.createElement('div');
      right.className = 'fc-node-actions';

      const openChild = () => {
        if (ch.type === 'folder') fcOpenFolder(ch.id);
        else fcOpenStudy(ch.id);
      };

      row.addEventListener('click', (e) => {
        // 點到按鈕時不開啟整列
        if (e.target && (e.target.closest('button') || e.target.closest('.fc-node-actions'))) return;
        openChild();
      });

      row.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openChild();
        }
      });

      // topic 才顯示「依序/隨機」
      if (ch.type === 'topic') {
        const btnSeq = document.createElement('button');
        btnSeq.className = 'fc-btn primary';
        btnSeq.textContent = '依序';
        btnSeq.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fcOpenStudy(ch.id, 0, { shuffle: false });
        };

        const btnShuffle = document.createElement('button');
        btnShuffle.className = 'fc-btn primary';
        btnShuffle.textContent = '隨機';
        btnShuffle.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fcOpenStudy(ch.id, 0, { shuffle: true });
        };

        right.appendChild(btnSeq);
        right.appendChild(btnShuffle);
      }

      const edit = document.createElement('button');
      edit.className = 'fc-btn';
      edit.textContent = '編輯';
      edit.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (ch.type === 'topic') {
          fcOpenEditor('edit', null, ch.id, 'topic');
        } else {
          const newName = prompt('新名稱', ch.name);
          if (!newName || !newName.trim()) return;
          ch.name = newName.trim();
          fcSave();
          renderFolderList();
          if (typeof window.fcRenderHomeList === 'function') window.fcRenderHomeList();
        }
      };

      const del = document.createElement('button');
      del.className = 'fc-btn danger';
      del.textContent = '刪除';
      del.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();

        if (!confirm(`確定刪除「${ch.name}」？`)) return;
        fcDeleteNodeRecursive(ch.id);
        renderFolderList();
        if (typeof window.fcRenderHomeList === 'function') window.fcRenderHomeList();
      };

      right.appendChild(edit);
      right.appendChild(del);

      row.appendChild(label);
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  // 給編輯器存檔後刷新用
  window.fcRenderFolderList = renderFolderList;
  window.__fcRenderFolderList = renderFolderList;
  renderFolderList();
}

function fcAutoFitTextToContainer(containerEl, textEl, opts) {
  if (!containerEl || !textEl) return;

  const minPx = Number.isFinite(Number(opts?.minPx)) ? Number(opts.minPx) : 12;
  const onDone = typeof opts?.onDone === "function" ? opts.onDone : null;

  if (!textEl.dataset.fcBaseFontPx) {
    const prev = textEl.style.fontSize;
    textEl.style.fontSize = "";
    const base = parseFloat(getComputedStyle(textEl).fontSize);
    textEl.dataset.fcBaseFontPx = String(Number.isFinite(base) && base > 0 ? base : 44);
    textEl.style.fontSize = prev;
  }

  const baseMax = Number(textEl.dataset.fcBaseFontPx || 44);
  const maxPx = Number.isFinite(Number(opts?.maxPx)) ? Number(opts.maxPx) : baseMax;

  // 用 token 取消過期的計算
  const token = String(Number(textEl.dataset.fcFitToken || 0) + 1);
  textEl.dataset.fcFitToken = token;

  textEl.style.fontSize = `${maxPx}px`;

  requestAnimationFrame(() => {
    if (textEl.dataset.fcFitToken !== token) return;

    const cs = getComputedStyle(containerEl);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);

    const cw = Math.max(0, containerEl.clientWidth - padX);
    const ch = Math.max(0, containerEl.clientHeight - padY);
    if (!cw || !ch) return;

    const fits = (px) => {
      textEl.style.fontSize = `${px}px`;
      void textEl.offsetWidth; // 強制 reflow

      return textEl.scrollWidth <= cw && textEl.scrollHeight <= ch;
    };

    let lo = minPx;
    let hi = maxPx;
    let best = minPx;

    for (let i = 0; i < 14; i++) {
      const mid = Math.floor((lo + hi) / 2);
      if (fits(mid)) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    textEl.style.fontSize = `${best}px`;
    void textEl.offsetWidth;

    textEl.dataset.fcLastFitPx = String(best);
    textEl.dataset.fcLastFitHitMin = best <= minPx ? "1" : "0";

    const overflowX = textEl.scrollWidth > cw;
    const overflowY = textEl.scrollHeight > ch;

    if (onDone) {
      onDone(best, { minPx, maxPx, cw, ch, overflowX, overflowY, hitMin: best <= minPx });
    }
  });
}


function fcEnsureStudyStyle() {
  if (document.getElementById('fc-study-style')) return;
  const s = document.createElement('style');
  s.id = 'fc-study-style';
  s.textContent = `
    .fc-study-topright{ display:flex; gap:10px; align-items:center; }

    .fc-study-progress{
      opacity:.75;
      font-weight:700;
      min-width:64px;
      text-align:center;
      white-space:nowrap;
    }

    .fc-study-wrap-toggle{
      display:inline-flex;
      align-items:center;
      justify-content:center;
      padding:8px 12px;
      border-radius:9999px;
      border:1px solid var(--border, #333);
      background:transparent;
      color:var(--fg, #fff);
      cursor:pointer;
      font-size:13px;
      white-space:nowrap;
    }
    .fc-study-wrap-toggle:hover{
      border-color:var(--accent, #2f74ff);
      color:var(--accent, #2f74ff);
    }

    .fc-study-stage{
      flex:1;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:18px;
      position:relative;
      overflow:hidden;
    }

    .fc-study-card{
      width:min(620px, 92vw);
      max-width:calc(100vw - 32px);
      height:min(720px, 72vh);
      background:rgba(255,255,255,.06);
      border:1px solid var(--border, #333);
      border-radius:24px;
      padding:28px;
      text-align:center;
      cursor:pointer;
      backdrop-filter:blur(8px);
      user-select:none;
      box-sizing:border-box;
      overflow:hidden;
      display:flex;
      align-items:center;
      justify-content:center;
    }

    .fc-study-text{
      font-size:44px;
      font-weight:800;
      line-height:1.25;
      white-space:pre-wrap;     /* 預設換行 */
      overflow-wrap:anywhere;
      word-break:break-word;
      text-align:center;
      display:block;
      width:100%;
      max-width:100%;
    }

    /* 單行模式（可左右捲） */
    .fc-study-text.fc-nowrap{
      white-space:pre;
      overflow-wrap:normal;
      word-break:normal;
    }

    .fc-study-hint{
      position:absolute;
      bottom:18px;
      left:0; right:0;
      text-align:center;
      font-size:12px;
      color:var(--muted, #aaa);
      pointer-events:none;
    }

    .fc-study-bottom{
      padding:14px;
      border-top:1px solid var(--border, #333);
      display:flex;
      gap:10px;
      justify-content:center;
      background:rgba(0,0,0,.12);
    }

    .fc-study-navbtn{
      padding:10px 16px;
      border-radius:9999px;
      border:1px solid var(--border, #333);
      background:transparent;
      color:var(--fg, #fff);
      cursor:pointer;
      font-size:14px;
      min-width:90px;
      white-space:nowrap;
    }
    .fc-study-navbtn:hover{
      border-color:var(--accent, #2f74ff);
      color:var(--accent, #2f74ff);
    }
    .fc-study-navbtn:disabled{
      opacity:.45;
      cursor:not-allowed;
    }

    @media (max-width:1024px){ .fc-study-text{ font-size:36px; } }
    @media (max-width:768px){ .fc-study-text{ font-size:30px; } .fc-study-card{ height:min(640px, 68vh); } }
  `;
  document.head.appendChild(s);
}

function fcSyncCenterScroll(containerEl) {
  if (!containerEl) return;

  // 預設置中
  containerEl.dataset.fcCenter = "1";

  // 確保 overflow CSS 已注入
  ensureFlashcardScrollFixStyle();

  requestAnimationFrame(() => {
    // 留一點誤差
    const isOverflowY = (containerEl.scrollHeight - containerEl.clientHeight) > 2;
    const isOverflowX = (containerEl.scrollWidth - containerEl.clientWidth) > 2;

    const wasOverflowY = containerEl.dataset.fcOverflowY === "1";
    const wasOverflowX = containerEl.dataset.fcOverflowX === "1";

    containerEl.dataset.fcOverflowY = isOverflowY ? "1" : "0";
    containerEl.dataset.fcOverflowX = isOverflowX ? "1" : "0";

    // X 方向的 overflow 也要算
    const isAnyOverflow = isOverflowY || isOverflowX;
    containerEl.dataset.fcOverflow = isAnyOverflow ? "1" : "0";
    containerEl.classList.toggle("fc-overflow", isAnyOverflow);

    // 剛出現 overflow 時捲回起點
    if (isOverflowY && !wasOverflowY) containerEl.scrollTop = 0;
    if (isOverflowX && !wasOverflowX) containerEl.scrollLeft = 0;

    // 沒 overflow 時歸零
    if (!isOverflowY) containerEl.scrollTop = 0;
    if (!isOverflowX) containerEl.scrollLeft = 0;
  });
}


// Flashcards：背卡顯示模式（換行 / 單行捲動）
const FC_STUDY_WRAP_KEY = "ntuvm-fc-study-wrap"; // 1=換行(pre-wrap) / 0=不換行(pre)

function fcGetStudyWrapMode() {
  try {
    const raw = localStorage.getItem(FC_STUDY_WRAP_KEY);
    if (raw === null) return true; // 預設：換行
    return raw === "1";
  } catch {
    return true;
  }
}

function fcSetStudyWrapMode(isWrap) {
  try {
    localStorage.setItem(FC_STUDY_WRAP_KEY, isWrap ? "1" : "0");
  } catch {}
}

function fcOpenStudy(nodeId, startIndex = 0, opts) {
  try { fcEnsureStyle?.(); } catch {}
  try { fcEnsureStudyStyle(); } catch {}
  try { fcLoad?.(); } catch {}
  try { fcLoad(); } catch {}

  const node = fcGetNode(nodeId);
  if (!node) return;

  const ids = Array.isArray(node.items) ? node.items : [];

  function shuffleInPlace(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  const playIds = ids.slice();
  if (opts && opts.shuffle) shuffleInPlace(playIds);

  const cards = playIds.map(id => state.flashcards.cards[id]).filter(Boolean);
  if (!cards.length) {
    alert("這個題庫沒有卡片喔～");
    return;
  }

  const old = document.getElementById('fc-study-screen');
  if (old) try { old.remove(); } catch {}

  const screen = document.createElement('div');
  screen.id = 'fc-study-screen';
  screen.className = 'fc-screen';

  let idx = Math.max(0, Math.min(startIndex, cards.length - 1));
  let isFront = true;
  let forceWrapThisCard = false; // 單行縮到 minPx 仍放不下，就改成換行


  screen.innerHTML = `
    <div class="fc-top">
      <button class="fc-iconbtn" id="fc-study-exit" title="返回">←</button>
      <div class="title">${node.name}</div>

      <div class="fc-study-topright">
        <div class="fc-study-progress" id="fc-study-progress"></div>
        <button class="fc-iconbtn" id="fc-study-edit" title="編輯">✎</button>
      </div>
    </div>

    <div class="fc-study-stage" style="position:relative;">
      <div class="fc-study-card" id="fc-study-card">
        <div class="fc-study-text" id="fc-study-text"></div>
      </div>
      <div class="fc-study-hint">點一下翻面；左右鍵或下方按鈕換卡</div>
    </div>

    <div class="fc-study-bottom">
      <button class="fc-study-navbtn" id="fc-study-prev">上一張</button>
      <button class="fc-study-navbtn" id="fc-study-next">下一張</button>
    </div>
  `;

  document.body.appendChild(screen);

  const progressEl = screen.querySelector('#fc-study-progress');
  const textEl = screen.querySelector('#fc-study-text');
  const cardEl = screen.querySelector('#fc-study-card');
  const btnPrev = screen.querySelector('#fc-study-prev');
  const btnNext = screen.querySelector('#fc-study-next');

  // 在 topbar 右側加「換行/單行」切換鍵
  const topRight = screen.querySelector('.fc-study-topright') || screen.querySelector('.fc-top');
  const btnWrap = document.createElement('button');
  btnWrap.id = 'fc-study-wrap-toggle';
  btnWrap.className = 'fc-study-wrap-toggle';
  topRight.appendChild(btnWrap);

  function isWrapMode() {
    // true = 換行(pre-wrap), false = 單行(pre)
    try { return !!fcGetStudyWrapMode(); } catch { return true; }
  }
  function setWrapMode(v) {
    try { fcSetStudyWrapMode(!!v); } catch {}
  }
  function syncWrapUIOnly() {
    const wrap = isWrapMode();
    if (textEl) textEl.classList.toggle('fc-nowrap', !wrap);
    btnWrap.textContent = wrap ? '換行' : '單行';
  }

  if (cardEl) cardEl.dataset.fcCenter = "1";
  function fitText() {
    if (!cardEl || !textEl) return;

    textEl.style.visibility = "hidden";

    try {
      cardEl.scrollTop = 0;
      cardEl.scrollLeft = 0;
    } catch {}

    // 使用者設定：true=換行、false=單行
    const userWrap = isWrapMode();
    // 放不下的卡片強制換行
    const wrapNow = userWrap || forceWrapThisCard;

    // btnWrap 文字維持使用者的選擇
    textEl.classList.toggle("fc-nowrap", !wrapNow);

    fcAutoFitTextToContainer(cardEl, textEl, {
      minPx: 14,
      onDone: (bestPx, info) => {
        // 單行縮到 minPx 仍 overflowX，就改換行再 fit 一次
        if (!userWrap && !forceWrapThisCard && info.hitMin && info.overflowX) {
          forceWrapThisCard = true;
          textEl.classList.remove("fc-nowrap");

          fcAutoFitTextToContainer(cardEl, textEl, {
            minPx: 14, maxPx:14,
            onDone: () => {
              requestAnimationFrame(() => {
                try {
                  fcSyncCenterScroll(cardEl);
                } catch {}
                requestAnimationFrame(() => {
                  textEl.style.visibility = "visible";
                });
              });
            },
          });

          return;
        }

        requestAnimationFrame(() => {
          try {
            fcSyncCenterScroll(cardEl);
          } catch {}
          requestAnimationFrame(() => {
            textEl.style.visibility = "visible";
          });
        });
      },
    });
  }


  function render() {
    const c = cards[idx];
    if (!c) return;

    if (progressEl) progressEl.textContent = `${idx + 1} / ${cards.length}`;

    if (textEl) {
      // 先隱藏再換字，避免跳動
      textEl.style.visibility = "hidden";
      textEl.textContent = isFront ? (c.front || "") : (c.back || "");
      forceWrapThisCard = false;
    }

    if (btnPrev) btnPrev.disabled = idx <= 0;
    if (btnNext) btnNext.disabled = idx >= cards.length - 1;

    syncWrapUIOnly();

    requestAnimationFrame(fitText);
  }

  function flip() {
    isFront = !isFront;
    render();
  }

  function prev() {
    if (idx <= 0) return;
    idx -= 1;
    isFront = true;
    render();
  }

  function next() {
    if (idx >= cards.length - 1) return;
    idx += 1;
    isFront = true;
    render();
  }

  btnWrap.addEventListener('click', (e) => {
    try { e.preventDefault(); e.stopPropagation(); } catch {}
    setWrapMode(!isWrapMode());
    syncWrapUIOnly();
    requestAnimationFrame(fitText);
  });

  const onResize = () => requestAnimationFrame(fitText);
  window.addEventListener('resize', onResize);

  if (cardEl) cardEl.addEventListener('click', flip);
  if (btnPrev) btnPrev.addEventListener('click', prev);
  if (btnNext) btnNext.addEventListener('click', next);

  screen.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') prev();
    if (e.key === 'ArrowRight') next();
    if (e.key === ' ' || e.key === 'Enter') flip();
  });

  screen.tabIndex = -1;
  screen.focus();

  screen.querySelector('#fc-study-exit')?.addEventListener('click', () => {
    window.removeEventListener('resize', onResize);
    try { screen.remove(); } catch {}
  });

  screen.querySelector('#fc-study-edit')?.addEventListener('click', () => {
    window.removeEventListener('resize', onResize);
    try { screen.remove(); } catch {}
    fcOpenEditor('edit', null, node.id, 'topic');
  });

  render();
}
// 掛到 window 給外部呼叫
try { window.fcOpenStudy = fcOpenStudy; } catch (e) {}


// 檢視器：直式大卡，點一下翻面
function fcOpenViewer(cardId) {
  fcEnsureStyle();
  fcLoad();

  const card = state.flashcards.cards[cardId];
  if (!card) return;

  const old = document.getElementById('fc-viewer-mask');
  if (old) try { old.remove(); } catch {}
  const oldBtn = document.getElementById('fc-viewer-close');
  if (oldBtn) try { oldBtn.remove(); } catch {}

  const mask = document.createElement('div');
  mask.id = 'fc-viewer-mask';
  mask.className = 'fc-viewer-mask';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'fc-viewer-close';
  closeBtn.className = 'fc-viewer-close';
  closeBtn.textContent = '✕';

  const cardEl = document.createElement('div');
  cardEl.className = 'fc-viewer-card';

  const text = document.createElement('div');
  text.className = 'fc-viewer-text';
  text.textContent = card.front || '';

  cardEl.appendChild(text);
  mask.appendChild(cardEl);
  document.body.appendChild(mask);
  document.body.appendChild(closeBtn);

  let isFront = true;
  const fitAndCenter = () => {
    text.style.visibility = "hidden";

    // 先重設捲動
    try {
      cardEl.scrollTop = 0;
      cardEl.scrollLeft = 0;
    } catch {}

    // 自動調整字級
    fcAutoFitTextToContainer(cardEl, text, { minPx: 14 });

    // 等一個 frame 讓字級生效，再檢查 overflow 與置中
    requestAnimationFrame(() => {
      try {
        fcSyncCenterScroll(cardEl);
      } catch {}

      // 再等一個 frame 才顯示
      requestAnimationFrame(() => {
        text.style.visibility = "visible";
      });
    });
  };


  const applyText = () => {
    text.style.visibility = "hidden";
    text.textContent = isFront ? (card.front || '') : (card.back || '');
    requestAnimationFrame(fitAndCenter);
  };

  applyText();

  cardEl.onclick = () => {
    isFront = !isFront;
    applyText();
  };

  const onResize = () => requestAnimationFrame(fitAndCenter);
  window.addEventListener('resize', onResize);

  const close = () => {
    window.removeEventListener('resize', onResize);
    try { mask.remove(); } catch {}
    try { closeBtn.remove(); } catch {}
  };

  closeBtn.onclick = close;
  mask.onclick = (e) => { if (e.target === mask) close(); };
}


// 綁定左欄按鈕
const btnFlashcards = document.getElementById('btnFlashcards');
if (btnFlashcards) {
  bindTapClick(btnFlashcards, fcOpenHome);
}


function appendRecord(row){
  let arr = [];
  try { arr = JSON.parse(localStorage.getItem("examRecords") || "[]"); } catch { arr = []; }
  arr.unshift(row); // 最新放前面
  localStorage.setItem("examRecords", JSON.stringify(arr));
  try {
    if (window.PetUI && typeof window.PetUI.onExamRecord === 'function') {
      window.PetUI.onExamRecord(row);
    }
  } catch (e) {
    console.error('同步作答紀錄至寵物金幣失敗：', e);
  }
}
window.showExamRecords = showRecords;


function showRecords(){
  let arr=[];
  try{ arr = JSON.parse(localStorage.getItem("examRecords") || "[]"); }catch{}
  if(!arr.length){
    alert("目前沒有作答紀錄。");
    return;
  }
  openRecordsViewer(arr);
}

/* 內嵌檢視器（頁內浮層） */
function openRecordsViewer(arr){
  // 注入樣式（一次）
  if (document.getElementById("rv-mask")) return;

  if (!document.getElementById("rv-style")) {
    const style = document.createElement("style");
    style.id = "rv-style";
    style.textContent = `
      .rv-mask{position:fixed;inset:0;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;z-index:100002;padding:16px;}
      .rv-card{width:min(1100px,100%);max-height:90vh;background:var(--card);color:var(--fg);border:1px solid var(--border);border-radius:14px;display:flex;flex-direction:column;overflow:hidden;}
      .rv-head{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid var(--border);}
      .rv-title{font-size:16px;font-weight:700;}
      .rv-spacer{flex:1;}
      .rv-btn{padding:8px 12px;border-radius:9999px;border:1px solid var(--border);background:transparent;color:var(--fg);cursor:pointer;font-size:14px;}
      .rv-btn:hover{border-color:var(--accent);color:var(--accent);}
      .rv-body{overflow:auto;padding:10px 14px 14px;}
      .rv-table{width:100%;border-collapse:collapse;table-layout:fixed;}
      .rv-table th,.rv-table td{border:1px solid var(--border);padding:8px;font-size:14px;vertical-align:top;word-break:break-word;white-space:normal;}
      .rv-table thead th{position:sticky;top:0;background:var(--bg);z-index:1;}
      .rv-table col.c-op{width:90px;}
      .rv-table col.c-date{width:140px;}
      .rv-table col.c-subj{width:120px;}
      .rv-table col.c-year{width:70px;}
      .rv-table col.c-round{width:90px;}
      .rv-table col.c-total{width:80px;}
      .rv-table col.c-corr{width:90px;}
      .rv-table col.c-score{width:80px;}
      .rv-table col.c-wids{width:220px;}
      .rv-table col.c-wdet{width:380px;}
      .rv-table col.c-sum{width:140px;}
      @media (max-width: 720px){ .rv-card{max-height:92vh;} .rv-table th,.rv-table td{font-size:13px;} }
    `;
    document.head.appendChild(style);
  }

  const mask  = document.createElement("div");  mask.className  = "rv-mask"; mask.id = "rv-mask";
  const card  = document.createElement("div");  card.className  = "rv-card";
  const head  = document.createElement("div");  head.className  = "rv-head";
  const title = document.createElement("div");  title.className = "rv-title";  title.textContent = "作答紀錄";
  const spacer= document.createElement("div");  spacer.className= "rv-spacer";

  const btnClose = document.createElement("button");
  btnClose.className = "rv-btn";
  btnClose.textContent = "關閉";
  btnClose.onclick = ()=> mask.remove();

  head.appendChild(title); head.appendChild(spacer); head.appendChild(btnClose);

  const body  = document.createElement("div");  body.className  = "rv-body";
  const table = document.createElement("table"); table.className = "rv-table";
  table.innerHTML = `
    <colgroup>
      <col class="c-op">
      <col class="c-date">
      <col class="c-subj">
      <col class="c-year">
      <col class="c-round">
      <col class="c-total">
      <col class="c-corr">
      <col class="c-score">
      <col class="c-wids">
      <col class="c-wdet">
      <col class="c-sum">
    </colgroup>
    <thead><tr>
      <th>操作</th><th>測驗日期</th><th>科目</th><th>年份</th><th>梯次</th>
      <th>總題數</th><th>正確題數</th><th>得分</th>
      <th>錯誤題號</th><th>錯題詳情</th><th>作答概覽</th>
    </tr></thead>
    <tbody></tbody>
  `;
  const tbody = table.querySelector("tbody");
  arr.forEach((r, idx) => {
    const tr = document.createElement("tr");
  
    // 1. 「操作」欄（最左邊）
    const tdOp = document.createElement("td");
  
    const btnReview = document.createElement("button");
    btnReview.textContent = "回顧錯題";
    btnReview.style.padding = "4px 8px";
    btnReview.style.borderRadius = "9999px";
    btnReview.style.border = "1px solid var(--border)";
    btnReview.style.background = "transparent";
    btnReview.style.color = "var(--accent)";
    btnReview.style.cursor = "pointer";
    btnReview.style.fontSize = "12px";
    btnReview.onclick = () => reviewRecordWrong(arr[idx]);
  
    const btnDel = document.createElement("button");
    btnDel.textContent = "刪除";
    btnDel.style.padding = "4px 8px";
    btnDel.style.borderRadius = "9999px";
    btnDel.style.border = "1px solid var(--border)";
    btnDel.style.background = "transparent";
    btnDel.style.color = "var(--fg)";
    btnDel.style.cursor = "pointer";
    btnDel.style.fontSize = "12px";
    btnDel.style.marginLeft = "6px";
    btnDel.onclick = () => {
      const ok = confirm(`確定要刪除這筆紀錄嗎？\n科目：${r.subj}\n年份：${r.year}\n梯次：${r.round}\n時間：${r.ts}`);
      if (!ok) return;
  
      const rows = Array.from(tbody.children);
      const index = rows.indexOf(tr);
      if (index === -1) return;
  
      arr.splice(index, 1);
      try {
        localStorage.setItem("examRecords", JSON.stringify(arr));
      } catch (e) {
        console.error("save examRecords error:", e);
        alert("儲存刪除結果時發生錯誤。");
        return;
      }
      tr.remove();
    };
  
    tdOp.appendChild(btnReview);
    tdOp.appendChild(btnDel);
    tr.appendChild(tdOp);
  
    // 2. 其他 10 欄
    const cells = [
      r.ts,
      r.subj,
      r.year,
      r.round,
      r.total,
      r.correct,
      r.score,
      r.wrongIds,
      r.wrongDetail,
      r.summary
    ];
    cells.forEach(c => {
      const td = document.createElement("td");
      td.innerHTML = escapeHTML(c ?? "");
      tr.appendChild(td);
    });
  
    tbody.appendChild(tr);
  });
  body.appendChild(table);
  card.appendChild(head);
  card.appendChild(body);
  mask.appendChild(card);
  document.body.appendChild(mask);
}

async function reviewRecordWrong(record) {
  // 先切到這筆紀錄的卷別，才不會回顧到別卷的題目
  try {
    const hasOpt = (sel, v) => !!sel && Array.from(sel.options).some(o => String(o.value) === String(v));
    const rSubj = String(record?.subj ?? "");
    const rYear = String(record?.year ?? "");
    const rRound = String(record?.round ?? "");
    const needSwitch =
      (rSubj && hasOpt(subjectSel, rSubj) && subjectSel.value !== rSubj) ||
      (rYear && hasOpt(yearSel, rYear) && yearSel.value !== rYear) ||
      (rRound && hasOpt(roundSel, rRound) && roundSel.value !== rRound);
    if (needSwitch) {
      if (typeof removeRandomQuizMainReviewUI === "function") removeRandomQuizMainReviewUI();
      isGlobalSearchMode = false;
      state.currentGroupId = null;
      if (rSubj && hasOpt(subjectSel, rSubj)) subjectSel.value = rSubj;
      if (rYear && hasOpt(yearSel, rYear)) yearSel.value = rYear;
      updateRoundOptionsByYear();
      if (rRound && hasOpt(roundSel, rRound)) roundSel.value = rRound;
      await onScopeChange();
    }
  } catch (e) {
    console.error("reviewRecordWrong switch scope failed:", e);
  }

  // 建立錯題回顧試題資料
  state.mode = "review";
  state.reviewOrder = [];
  state.reviewPos = 0;
  // 格式要跟 row.wrongIds 一致
  if (record && record.wrongIds) {
    let wrongIds = record.wrongIds.split(",");
    state.reviewOrder = wrongIds.map(id =>
      state.questions.findIndex(q => String(q.id) === id)
    ).filter(idx => idx >= 0);
    state.reviewPos = 0;
    if(state.reviewOrder.length > 0){
      state.index = state.reviewOrder[0];
      document.getElementById("reviewTag")?.classList.remove("hidden");
      renderQuestion();
    } else {
      alert("沒有錯題可以回顧！");
    }
  } else {
    alert("這筆紀錄沒有紀錄錯題資訊。");
  }
  // 關閉作答紀錄視窗
  const mask = document.getElementById("rv-mask") || document.getElementById("records-mask");
  if (mask) mask.remove();
}

async function embedIdbImagesIntoHtmlForExport(html, dataUrlCache) {
  const srcPrefix = "idbimg:";
  const cache = dataUrlCache && typeof dataUrlCache === "object" ? dataUrlCache : {};

  const raw = typeof html === "string" ? html : "";
  if (!raw.trim()) return raw;

  let doc;
  try {
    doc = new DOMParser().parseFromString(`<div id="__root__">${raw}</div>`, "text/html");
  } catch (e) {
    return raw;
  }

  const root = doc.getElementById("__root__");
  if (!root) return raw;

  const imgs = Array.from(root.querySelectorAll("img"));
  for (const img of imgs) {
    let src = "";
    try {
      src = String(img.getAttribute("src") || "");
    } catch (e) {
      src = "";
    }

    let id = null;

    if (src.startsWith(srcPrefix)) {
      id = src.slice(srcPrefix.length).trim();
    } else {
      try {
        const dsId = img.dataset && img.dataset.nimgId ? String(img.dataset.nimgId) : "";
        if (dsId.trim()) id = dsId.trim();
      } catch (e) {}
    }

    if (!id) continue;

    if (!cache[id]) {
      try {
        const blob = await idbGetNoteImageBlob(id);
        if (blob) {
          const dataUrl = await blobToDataUrl(blob);
          if (typeof dataUrl === "string" && dataUrl.startsWith("data:")) {
            cache[id] = dataUrl;
          }
        }
      } catch (e) {
        // ignore single image failure
      }
    }

    if (cache[id]) {
      try {
        img.setAttribute("src", cache[id]);
      } catch (e) {}
    }
  }

  return root.innerHTML;
}

async function exportNotesForCurrentScope() {
  try {
    // 0) 先存目前編輯中的內容
    try {
      if (typeof saveNotes === "function") await Promise.resolve(saveNotes());
    } catch (e) {}

    const scope = typeof getScopeFromUI === "function"
      ? getScopeFromUI()
      : { subj: "unknown", year: "0", round: "0" };

    const prefix = `note${scope.subj}${scope.year}r${scope.round}q`;

    // 1) 先拿 IDB prefix map，拿不到再 fallback
    let map = {};
    try {
      if (typeof idbGetNotesMapByPrefix === "function") {
        map = await idbGetNotesMapByPrefix(prefix);
      }
    } catch (e) {
      map = {};
    }
    if (!map || typeof map !== "object") map = {};

    const qs = Array.isArray(state?.questions) ? state.questions : [];

    // 2) 匯出本卷所有題
    const dataUrlCache = Object.create(null);

    const arrAll = [];
    for (const q of qs) {
      const k = typeof keyForNote === "function"
        ? keyForNote(q.id, scope)
        : `note${scope.subj}${scope.year}r${scope.round}q${q.id}`;

      // 2-1) fallback 順序：IDB prefix map -> getStoredNoteHtmlNoWrite -> state.notes
      let html = "";
      try {
        if (Object.prototype.hasOwnProperty.call(map, k)) {
          html = map[k] || "";
        }
      } catch (e) {}

      if (!String(html || "").trim()) {
        try {
          if (typeof getStoredNoteHtmlNoWrite === "function") {
            const v = await getStoredNoteHtmlNoWrite(k);
            if (typeof v === "string") html = v;
          }
        } catch (e) {}
      }

      if (!String(html || "").trim()) {
        try {
          const mem = state?.notes && typeof state.notes === "object" ? state.notes[k] : "";
          if (typeof mem === "string") html = mem;
        } catch (e) {}
      }

      // 2-2) idbimg: 轉成 dataURL，把圖片嵌進 HTML
      let explanation = html || "";
      try {
        if (typeof embedIdbImagesIntoHtmlForExport === "function") {
          explanation = await embedIdbImagesIntoHtmlForExport(explanation, dataUrlCache);
        }
      } catch (e) {}

      arrAll.push({ id: q.id, explanation });
    }

    const total = arrAll.length;

    const ts = new Date();
    const y = ts.getFullYear();
    const m = String(ts.getMonth() + 1).padStart(2, "0");
    const d = String(ts.getDate()).padStart(2, "0");
    const hh = String(ts.getHours()).padStart(2, "0");
    const mm = String(ts.getMinutes()).padStart(2, "0");

    // 檔名帶 scope/meta 資訊
    const filename = `ntuvm-本卷詳解-${scope.subj}-${scope.year}-r${scope.round}-${y}${m}${d}-${hh}${mm}.json`;

    let ok = false;

    // 大檔用 Blob 分段下載
    try {
      if (typeof downloadJsonArrayLarge === "function") {
        ok = !!downloadJsonArrayLarge(arrAll, filename);
      }
    } catch (e) {
      ok = false;
    }

    // 小檔才用這個
    if (!ok) {
      if (typeof downloadJsonObject === "function") {
        downloadJsonObject(arrAll, filename);
        ok = true;
      } else {
        alert("downloadJsonObject 不存在，無法下載。");
        return;
      }
    }

    if (ok && typeof toast === "function") toast(`已下載本卷詳解（共 ${total} 題，含圖片）`);
  } catch (e) {
    console.error("exportNotesForCurrentScope failed", e);
    alert("下載詳解失敗，請看主控台錯誤訊息");
  }
}


// 作者模式才綁定
if (AUTHOR_MODE && btnExportNotes){
  bindTapClick(btnExportNotes, exportNotesForCurrentScope);
}
// 點工具列時保留 editor 的選取範圍
if (toolbar){
  toolbar.addEventListener("mousedown", e=>{
    const t = e.target;

    // 下拉選單和檔案選擇照瀏覽器預設處理
    if (t.closest("select") || t.closest("input[type='file']")) {
      return;
    }

    // 其他按鈕 preventDefault，避免 editor 失焦
    e.preventDefault();
  });
}

/* 筆記工具 */
// 字級 / 基本文字樣式
fontSel.onchange = ()=> exec("fontSize", sizeToCommand(fontSel.value));
bBold.onclick   = ()=> toggleButton(bBold,   ()=>exec("bold"));
bItalic.onclick = ()=> toggleButton(bItalic, ()=>exec("italic"));
bUnder.onclick  = ()=> toggleButton(bUnder,  ()=>exec("underline"));
bSub.onclick    = ()=> { 
  bSup.classList.remove("active"); 
  toggleButton(bSub, ()=>exec("subscript")); 
};
bSup.onclick    = ()=> { 
  bSub.classList.remove("active"); 
  toggleButton(bSup, ()=>exec("superscript")); 
};


// 字體顏色 / 螢光筆色盤
const bFontColor       = $("#bFontColor");
const fontColorPalette = $("#fontColorPalette");
const bHL              = $("#bHL");
const hlPalette        = $("#hlPalette");

function togglePalette(palette, btn) {
  if (!palette || !btn) return;

  const isShown = !palette.classList.contains('hidden');

  // 先關掉兩個色盤，避免重疊
  if (fontColorPalette) fontColorPalette.classList.add('hidden');
  if (hlPalette) hlPalette.classList.add('hidden');

  // 位置交給 CSS (.color-palette)
  if (!isShown) {
    palette.classList.remove('hidden');
  }
}

// 字體顏色色盤
const DEFAULT_TEXT_COLOR = "#ffffff";

if (bFontColor && fontColorPalette){
  // 用 bindTapClick 支援觸控
  bindTapClick(bFontColor, e=>{
    togglePalette(fontColorPalette, bFontColor);
  });

  fontColorPalette.addEventListener("click", e=>{
    const btn = e.target.closest("button[data-color]");
    if (!btn) return;

    const pick = btn.dataset.color || DEFAULT_TEXT_COLOR;

    editor.focus();

    const cur  = currentForeColor();
    const want = normalizeColor(pick);

    // 同一個顏色再按一次就還原成白色
    const finalColor = (cur && cur === want)
      ? DEFAULT_TEXT_COLOR
      : pick;

    exec("foreColor", finalColor);
    bFontColor.style.color = finalColor;
    fontColorPalette.classList.add("hidden");
  });
}

// 螢光筆色盤
const DEFAULT_HL_COLOR = "#fff59d";
if (bHL && hlPalette){
  bindTapClick(bHL, e=>{
    togglePalette(hlPalette, bHL);
  });

  hlPalette.addEventListener("click", e=>{
    const btn = e.target.closest("button[data-color]");
    if (!btn) return;

    const pick = btn.dataset.color || DEFAULT_HL_COLOR;

    editor.focus();

    // 用按鈕背景色判斷目前選色（execCommand 回傳值不可靠）
    const btnColorNorm   = normalizeColor(pick);
    const currentBtnNorm = normalizeColor(bHL.style.backgroundColor || "");

    const isSame = (currentBtnNorm && currentBtnNorm === btnColorNorm);

    if (isSame){
      // 同一個顏色 → 關掉螢光筆
      clearHiliteSelection();
      bHL.style.backgroundColor = "";
    } else {
      // 不同顏色 → 套用新顏色
      hilite(pick);
      bHL.style.backgroundColor = pick;
    }

    hlPalette.classList.add("hidden");
    saveNotes();
  });

}

// 點外面關閉色盤
document.addEventListener("click", e=>{
  if (!fontColorPalette?.contains(e.target) && e.target !== bFontColor){
    fontColorPalette?.classList.add("hidden");
  }
  if (!hlPalette?.contains(e.target) && e.target !== bHL){
    hlPalette?.classList.add("hidden");
  }
});


// 圖片筆記
bImg.onclick = ()=> imgNote.click();


imgNote.onchange = async e => {
  const f = e.target.files?.[0];
  if (!f) return;

  try {
    await insertNoteImageFromFile(f);
    saveNotes(); // 立刻存（存成 idbimg 參照）
  } catch (err) {
    console.error("insert note image failed:", err);
    alert("插入圖片失敗，請重試或換一張圖。");
  } finally {
    imgNote.value = "";
  }
};


editor.addEventListener("input", debounce(saveNotes, 400));

function exec(cmd, val=null){ editor.focus(); document.execCommand(cmd, false, val); saveNotes(); }
function toggleButton(btn, fn){ const was = btn.classList.contains("active"); editor.focus(); fn(); btn.classList.toggle("active", !was); saveNotes(); }
function sizeToCommand(px){ // 1~7，近似值
  const n = Math.max(1, Math.min(7, Math.round((parseInt(px,10)-8)/4)));
  return String(n);
}

// 顏色字串正規化（把 #fff、rgb(...) 等轉成統一格式）
function normalizeColor(c){
  try{
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.fillStyle = c || "";
    return ctx.fillStyle.toLowerCase(); // 例如 "rgb(255, 245, 157)"
  }catch{ return String(c||"").toLowerCase(); }
}


// 目前選取的字體顏色（用來判斷要不要 toggle 回預設白色）
function currentForeColor(){
  try{
    const val = document.queryCommandValue("foreColor"); // 可能是 rgb(...) 或 #xxxxxx
    return normalizeColor(val || "");
  }catch{
    return "";
  }
}

// 取目前選取區塊的標記色（不同瀏覽器可能回 hiliteColor 或 backColor）
function currentHilite(){
  try{
    return (document.queryCommandValue("hiliteColor") ||
            document.queryCommandValue("backColor")  || "").toLowerCase();
  }catch{ return ""; }
}

// 只清除選取區塊的背景色（盡量避免影響粗體/斜體）
function clearHiliteSelection(){
  // 先嘗試設成透明/初始值（各瀏覽器取其一會成功）
  try{ document.execCommand("hiliteColor", false, "transparent"); }catch{}
  try{ document.execCommand("backColor",  false, "transparent"); }catch{}

  try{ document.execCommand("hiliteColor", false, "initial"); }catch{}
  try{ document.execCommand("backColor",  false, "initial"); }catch{}
}


function hilite(color){
  // styleWithCSS 對 Safari / iOS 比較穩
  try{ document.execCommand("styleWithCSS", false, true); }catch{}

  // 先試 hiliteColor，不行再用 backColor
  try{
    document.execCommand("hiliteColor", false, color);
  }catch{
    try{ document.execCommand("backColor", false, color); }catch{}
  }

  // 還原
  try{ document.execCommand("styleWithCSS", false, false); }catch{}
}
// 把檔案讀成 DataURL（存 localStorage 用）
function fileToDataURL(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// 主題自訂背景：按鈕＋檔案選擇

function initCustomBgControls() {
  if (!themeSel) return;
  // 確保毛玻璃 CSS 已載入
  if (typeof ensureCustomBgStyle === 'function') {
    ensureCustomBgStyle();
  }

  // 1) 建立隱藏的 <input type="file">
  let input = document.getElementById('customBgInput');
  if (!input) {
    input = document.createElement('input');
    input.type = 'file';
    input.id = 'customBgInput';
    input.accept = 'image/*';
    input.style.display = 'none';
    document.body.appendChild(input);
  }

  // 2) 主題下拉下面的「選擇背景圖片」按鈕（選「自訂背景」才顯示）
  let btn = document.getElementById('btnCustomBg');
  if (!btn) {
    btn = document.createElement('button');
    btn.id = 'btnCustomBg';
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = '選擇背景圖片';
    btn.hidden = true;

    const parent = themeSel.parentElement || themeSel;
    parent.insertBefore(btn, themeSel.nextSibling);
  }

  btn.addEventListener('click', () => {
    input.click();
  });

  // 切到「自訂背景」才顯示按鈕；還沒選過圖就直接開選圖
  const syncCustomBgBtn = () => {
    const isCustom = themeSel.value === 'custom-bg';
    btn.hidden = !isCustom;
    const hasImg = !!localStorage.getItem(CUSTOM_BG_STORAGE_KEY);
    btn.textContent = hasImg ? '更換背景圖片' : '選擇背景圖片';
  };
  themeSel.addEventListener('change', () => {
    syncCustomBgBtn();
    if (themeSel.value === 'custom-bg' && !localStorage.getItem(CUSTOM_BG_STORAGE_KEY)) {
      try { input.click(); } catch {}
    }
  });
  // 等 applyTheme 之後再同步
  window.__syncCustomBgBtn = syncCustomBgBtn;
  try { syncCustomBgBtn(); } catch {}

  // 選完圖：轉 DataURL 存 localStorage，套用 custom-bg
  input.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    try {
      const dataUrl = await fileToDataURL(file);
      localStorage.setItem(CUSTOM_BG_STORAGE_KEY, dataUrl);
      applyTheme('custom-bg');
      btn.textContent = '更換背景圖片';
    } catch (err) {
      console.error('讀取自訂背景失敗', err);
      alert('讀取圖片失敗，換一張試試看～');
    } finally {
      // 清空 input，同一張圖才能再選
      input.value = '';
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    try { initCustomBgControls(); } catch (e) { console.error(e); }
  }, { once: true });
} else {
  try { initCustomBgControls(); } catch (e) { console.error(e); }
}

/* 主題 */


const themeSel = document.getElementById('themeSel');

// custom-bg 與全新主題清單
const THEMES = ['dark', 'light', 'sky', 'ocean', 'forest', 'yolk', 'cosmos', 'sage', 'rose', 'matcha', 'obsidian', 'custom-bg'];

// 自訂背景圖的 localStorage key
const CUSTOM_BG_STORAGE_KEY = 'ntuvm-custom-bg-image';

function ensureCustomBgStyle() {
  if (document.getElementById('custom-bg-style')) return;

  const style = document.createElement('style');
  style.id = 'custom-bg-style';
  style.textContent = `
    /* 自訂背景：極致毛玻璃質感，兼顧背景美感與閱讀清晰度 */
    body.theme-has-custom-bg {
      --fg: #f8fafc;
      --muted: #cbd5e1;
      --accent: #7dd3fc;
      --accent-soft: rgba(125, 211, 252, 0.18);
      --accent-fg: #081220;

      /* 精緻深霧毛玻璃 */
      --card: rgba(10, 14, 24, 0.46);
      --pill: rgba(10, 14, 24, 0.38);
      --border: rgba(255, 255, 255, 0.22);
      --btn: rgba(10, 14, 24, 0.38);
      --btn-fg: #f8fafc;
      --card-blur: 22px;
      --surface-subtle: rgba(255, 255, 255, 0.06);
      --opt-bg: rgba(10, 14, 24, 0.34);
      --opt-hover: rgba(125, 211, 252, 0.14);
      --shadow-card: 0 20px 48px rgba(0, 0, 0, 0.48), 0 1px 0 rgba(255, 255, 255, 0.24) inset;

      background-size: cover;
      background-position: center center;
      background-repeat: no-repeat;
      background-attachment: fixed;
    }
    body.theme-has-custom-bg .pet-quiz-card {
      background: rgba(10, 14, 24, 0.72);
      backdrop-filter: blur(22px) saturate(150%);
      -webkit-backdrop-filter: blur(22px) saturate(150%);
    }

    /* 主要區塊用 var(--card) + 飽和毛玻璃 + 頂部微高光 */
    body.theme-has-custom-bg .panel,
    body.theme-has-custom-bg .question-card,
    body.theme-has-custom-bg #comments-section,
    body.theme-has-custom-bg .notes,
    body.theme-has-custom-bg .right .q-list {
      background: var(--card);
      backdrop-filter: blur(22px) saturate(155%);
      -webkit-backdrop-filter: blur(22px) saturate(155%);
      border-radius: 20px;
      border: 1px solid var(--border);
      box-shadow: var(--shadow-card);
    }

    body.theme-has-custom-bg .editor {
      background: rgba(10, 14, 24, 0.34);
      border: 1px solid rgba(255, 255, 255, 0.20);
      border-radius: 14px;
    }

    /* 題號清單：精緻玻璃項目 */
    body.theme-has-custom-bg .right .q-item {
      background: rgba(10, 14, 24, 0.32);
      border-radius: 11px;
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    body.theme-has-custom-bg .right .q-item.active {
      background: var(--accent);
      color: var(--accent-fg);
      border-color: var(--accent);
    }

    /* topbar：通透玻璃列 */
    body.theme-has-custom-bg .center .topbar {
      background: rgba(10, 14, 24, 0.36);
      backdrop-filter: blur(18px) saturate(150%);
      -webkit-backdrop-filter: blur(18px) saturate(150%);
      border: 1px solid rgba(255, 255, 255, 0.20);
    }

    /* topbar 的 badge 和搜尋框用 pill 色 */
    body.theme-has-custom-bg .topbar .badge,
    body.theme-has-custom-bg .topbar .q-search {
      background: var(--pill);
      border: 1px solid rgba(255, 255, 255, 0.24);
    }
  `;
  document.head.appendChild(style);
}


// 確保下拉選單有「自訂背景」
function ensureThemeOptions() {
  if (!themeSel) return;

  if (!themeSel.querySelector('option[value="custom-bg"]')) {
    const opt = document.createElement('option');
    opt.value = 'custom-bg';
    opt.textContent = '自訂背景';
    themeSel.appendChild(opt);
  }
}

function applyTheme(name, opts = {}) {
  const save = opts.save !== false;

  ensureCustomBgStyle();

  // 先移除所有主題 class
  document.body.classList.remove(
    'light',
    'theme-sky',
    'theme-ocean',
    'theme-forest',
    'theme-yolk',
    'theme-cosmos',
    'theme-sage',
    'theme-rose',
    'theme-matcha',
    'theme-obsidian',
    'theme-has-custom-bg'
  );

  // 非 custom 時清掉背景圖
  document.body.style.backgroundImage = '';

  // 根據名稱決定要加哪一個 class
  switch (name) {
    case 'light':
      document.body.classList.add('light');
      break;
    case 'sky':
      document.body.classList.add('theme-sky');
      break;
    case 'ocean':
      document.body.classList.add('theme-ocean');
      break;
    case 'forest':
      document.body.classList.add('theme-forest');
      break;
    case 'yolk':
      document.body.classList.add('theme-yolk');
      break;
    case 'cosmos':
      document.body.classList.add('theme-cosmos');
      break;
    case 'sage':
      document.body.classList.add('theme-sage');
      break;
    case 'rose':
      document.body.classList.add('theme-rose');
      break;
    case 'matcha':
      document.body.classList.add('theme-matcha');
      break;
    case 'obsidian':
      document.body.classList.add('theme-obsidian');
      break;
    case 'custom-bg': {
      const img = localStorage.getItem(CUSTOM_BG_STORAGE_KEY);
      if (img) {
        document.body.style.backgroundImage = `url("${img}")`;
        document.body.classList.add('theme-has-custom-bg');
      }
      break;
    }
    // 'dark' 用 :root 預設，不加 class
  }

  if (save) {
    localStorage.setItem('themeName', name);
  }
  if (themeSel && themeSel.value !== name) {
    themeSel.value = name;
  }
  try { if (typeof window.__syncCustomBgBtn === 'function') window.__syncCustomBgBtn(); } catch {}
}

// 下拉選單改變時，套用主題
if (themeSel) {
  themeSel.addEventListener('change', () => {
    const v = themeSel.value;
    if (THEMES.includes(v)) {
      applyTheme(v);
    }
  });
}

// 初始化主題（預設暗色）
(function initTheme() {
  ensureCustomBgStyle();
  ensureThemeOptions();

  const saved = localStorage.getItem('themeName');
  const initial = THEMES.includes(saved) ? saved : 'dark';
  applyTheme(initial, { save: false });
})();


/* 切換科目/年份/梯次時載入對應題目 */
[yearSel, roundSel, subjectSel].forEach(sel=> sel.addEventListener("change", onScopeChange));

async function onScopeChange() {
  // 1. 先存目前卷別的筆記
  const oldScope = state.scope;
  saveNotes(oldScope);

  // 2. 從 localStorage 載入已存的作答
  loadAnswersFromStorage();

  // 3. 題目／答案檔案路徑
  const p = subjectPrefix(subjectSel.value);
  const r = (roundSel.value === "第一次") ? "1" : "2";

  const qName = `${p}${yearSel.value}_${r}.json`;
  const aName = `${p}w${yearSel.value}_${r}.json`;

  const scopeFetchPolicy = getScopeFetchPolicyOncePerVisit();

  const qURL = pathJoin(
    CONFIG.basePath,
    CONFIG.dirs.questions,
    `${qName}${scopeFetchPolicy.bust}`
  );

  const aURL = pathJoin(
    CONFIG.basePath,
    CONFIG.dirs.answers,
    `${aName}${scopeFetchPolicy.bust}`
  );

  let loadedQ = false;
  let loadedA = false;

  // 3-1. 載入題目檔
  try {
    let qRes = null;
    try { qRes = await fetch(qURL, { cache: scopeFetchPolicy.cache }); } catch {}
    if ((!qRes || !qRes.ok) && typeof window.matchOfflineCacheResponse === "function") {
      const offRes = await window.matchOfflineCacheResponse(qURL);
      if (offRes && offRes.ok) qRes = offRes;
    }

    if (qRes && qRes.ok) {

      const arr = await qRes.json();
      if (Array.isArray(arr)) {
        // 更新題目
        state.questions = arr;

        // 非群組模式：visibleQuestions 指向這一卷
        // 從搜尋跳題時（isJumpingFromSearch）也要用正確卷別的題目
        if (!state.currentGroupId) {
          state.visibleQuestions = state.questions;
        }

        // 一般切卷才重設 index 並重畫右側清單
        // 從搜尋結果跳過來時保留右欄
        if (!state.currentGroupId && !isJumpingFromSearch) {
          state.index = 0;
          if (searchInput) searchInput.value = "";
          renderList(state.questions, { renumber: false });
        }

        loadedQ = true;
      } else {
        console.warn("onScopeChange：題目 JSON 格式不是陣列", qName, arr);
      }
    } else {
      console.warn("onScopeChange：載入題目失敗", qRes && qRes.status, qRes && qRes.statusText);
    }
  } catch (e) {
    console.error("onScopeChange：載入題目檔錯誤", e);
  }

  // 3-2. 載入答案檔
  try {
    let aRes = null;
    try { aRes = await fetch(aURL, { cache: scopeFetchPolicy.cache }); } catch {}
    if ((!aRes || !aRes.ok) && typeof window.matchOfflineCacheResponse === "function") {
      const offRes = await window.matchOfflineCacheResponse(aURL);
      if (offRes && offRes.ok) aRes = offRes;
    }

    if (aRes && aRes.ok) {

      const obj = await aRes.json();
      if (obj && typeof obj === "object") {
        state.answers = obj;
        loadedA = true;
      } else {
        console.error("onScopeChange：答案 JSON 格式錯誤", aName, obj);
        alert(`答案檔格式錯誤：${aName}`);
      }
    } else {
      console.warn("onScopeChange：載入答案失敗", aRes && aRes.status, aRes && aRes.statusText);
    }
  } catch (e) {
    console.error("onScopeChange：載入答案檔錯誤", e);
  }

  // 3-3. 找不到檔案就提示
  if (!loadedQ) toast(`找不到題目檔：${qName}`);
  if (!loadedA) toast(`找不到答案檔：${aName}`);

  // 4. 更新 scope
  state.scope = getScopeFromUI();

  // 5. 一般切卷才重畫題目
  // 從搜尋跳題時由 jumpToSearchHit 決定 render
  if (!state.currentGroupId && !isJumpingFromSearch) {
    renderQuestion();
  }
}


/* 自動儲存提示 */
let toastTimer=null;
function toast(msg){
  if(toastTimer){ clearTimeout(toastTimer); }
  const el = document.createElement("div");
  el.textContent = msg;
  Object.assign(el.style, {
    position:"fixed",left:"50%",bottom:"24px",transform:"translateX(-50%)",
    background:"rgba(0,0,0,.75)",color:"#fff",padding:"10px 14px",borderRadius:"9999px",
    zIndex:9999,fontSize:"14px"
  });
  document.body.appendChild(el);
  toastTimer=setTimeout(()=>el.remove(),1000);
}

// 備份 / 恢復：筆記 + 紀錄（JSON），按鈕放在題號旁

function safeJsonParse(raw) {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function ensureNoteRecordBackupStyle() {
  if (document.getElementById('nr-backup-style')) return;

  const style = document.createElement('style');
  style.id = 'nr-backup-style';
  style.textContent = `
    .nr-qnum-row{
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:10px;
      margin-bottom:10px;
      flex-wrap:wrap;
    }
    .nr-qnum-actions{
      display:flex;
      gap:8px;
      align-items:center;
      flex:0 0 auto;
    }
    .nr-mini-btn{
      padding: 6px 10px;
      border-radius: 9999px;
      border: 1px solid var(--border, #444);
      background: transparent;
      color: var(--fg, #fff);
      cursor: pointer;
      font-size: 12px;
      line-height: 1;
      white-space: nowrap;
    }
    .nr-toolbar-actions{
      display:flex;
      gap:8px;
      align-items:center;
      flex:0 0 auto;
    }
    .nr-mini-btn:hover{
      border-color: var(--accent, #2f74ff);
      color: var(--accent, #2f74ff);
    }
  `;
  document.head.appendChild(style);
}


async function buildNotesRecordsBackupPayload() {
  // 1) IndexedDB 裡的筆記
  const idbNotes = await idbDumpAllNotes();
  const idbMeta = await idbDumpAllMeta();

  // 2) 合併 legacy localStorage 的 notes_v2 / notesMeta_v2（只讀）
  __loadLegacyOnce();
  const legacyNotes = __legacyNotesObj || {};
  const legacyMeta = __legacyMetaObj || {};

  const mergedNotes = { ...legacyNotes, ...idbNotes }; // 同 key 以 IDB 為準
  const mergedMeta  = { ...legacyMeta,  ...idbMeta  };

  // 3) 隨機測驗紀錄、餵食紀錄
  const randomQuizRecords = safeJsonParse(
    localStorage.getItem(typeof RANDOMQUIZRECORDSKEY !== "undefined"
      ? RANDOMQUIZRECORDSKEY
      : "ntuvm-random-quiz-records"
    )
  ) ?? [];

  const petFeedRecords = safeJsonParse(
    localStorage.getItem(typeof PETFEEDRECORDSKEY !== "undefined"
      ? PETFEEDRECORDSKEY
      : "ntuvm-pet-feed-records"
    )
  ) ?? [];

  // 4) 筆記圖片（id -> {meta, type, createdAt, dataUrl}）
  const notesImages = await dumpAllNoteImagesForBackup();

  return {
    schema: "ntuvm-notes-records-backup",
    version: 2,
    exportedAt: new Date().toISOString(),
    data: {
      notes: mergedNotes,
      notesMeta: mergedMeta,
      notesImages,
      randomQuizRecords,
      petFeedRecords
    }
  };
}


function downloadJsonObject(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function downloadJsonArrayLarge(rows, filename) {
  try {
    const arr = Array.isArray(rows) ? rows : [];

    const parts = [];
    parts.push("[");

    for (let i = 0; i < arr.length; i++) {
      const row = arr[i] && typeof arr[i] === "object" ? arr[i] : {};

      const safeRow = {
        id: row.id,
        explanation: row.explanation === undefined ? null : row.explanation
      };

      // 確保 explanation 型別正確
      if (safeRow.explanation !== null && typeof safeRow.explanation !== "string") {
        try {
          safeRow.explanation = JSON.stringify(safeRow.explanation);
        } catch (e) {
          safeRow.explanation = String(safeRow.explanation);
        }
      }

      if (i > 0) parts.push(",");
      parts.push(JSON.stringify(safeRow));
    }

    parts.push("]");

    const blob = new Blob(parts, { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 0);

    return true;
  } catch (e) {
    console.error("downloadJsonArrayLarge failed", e);
    return false;
  }
}


async function applyNotesRecordsBackupPayload(payload) {
  if (!payload || payload.schema !== "ntuvm-notes-records-backup" || !payload.data) {
    alert("備份檔格式不正確");
    return false;
  }

  const data = payload.data || {};
  const notesObj = (data.notes && typeof data.notes === "object") ? data.notes : {};
  const metaObj  = (data.notesMeta && typeof data.notesMeta === "object") ? data.notesMeta : {};
  const imagesObj = (data.notesImages && typeof data.notesImages === "object") ? data.notesImages : null;

  try {
    // 1) notes / meta 寫回 Notes DB（只覆蓋同 key）
    const db = await openNotesDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([NOTES_DB.storeNotes, NOTES_DB.storeMeta], "readwrite");
      const sNotes = tx.objectStore(NOTES_DB.storeNotes);
      const sMeta  = tx.objectStore(NOTES_DB.storeMeta);

      try {
        for (const k of Object.keys(notesObj)) {
          sNotes.put({
            k: String(k),
            html: String(notesObj[k] ?? ""),
            updatedAt: Date.now()
          });
        }
        for (const k of Object.keys(metaObj)) {
          const m = (metaObj[k] && typeof metaObj[k] === "object") ? metaObj[k] : {};
          sMeta.put({
            k: String(k),
            meta: m,
            updatedAt: Date.now()
          });
        }
      } catch (e) {
        reject(e);
        return;
      }

      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error || new Error("applyNotesRecordsBackupPayload notes/meta failed"));
      tx.onabort = () => reject(tx.error || new Error("applyNotesRecordsBackupPayload notes/meta aborted"));
    });

    // 2) 還原圖片（只覆蓋同 id，不清空）
    try {
      await restoreNoteImagesFromBackup(imagesObj);
    } catch (e) {
      console.warn("restoreNoteImagesFromBackup failed:", e);
    }

    // 3) 其他小型紀錄寫回 localStorage
    if (typeof RANDOMQUIZRECORDSKEY !== "undefined") {
      localStorage.setItem(
        RANDOMQUIZRECORDSKEY,
        JSON.stringify(data.randomQuizRecords ?? [])
      );
    } else {
      localStorage.setItem(
        "ntuvm-random-quiz-records",
        JSON.stringify(data.randomQuizRecords ?? [])
      );
    }

    if (typeof PETFEEDRECORDSKEY !== "undefined") {
      localStorage.setItem(
        PETFEEDRECORDSKEY,
        JSON.stringify(data.petFeedRecords ?? [])
      );
    } else {
      localStorage.setItem(
        "ntuvm-pet-feed-records",
        JSON.stringify(data.petFeedRecords ?? [])
      );
    }

    // 4) 刷新記憶體狀態與畫面
    try { if (typeof loadNotes === "function") loadNotes(); } catch {}
    try { if (typeof loadRandomQuizRecords === "function") loadRandomQuizRecords(); } catch {}
    try { if (typeof renderQuestion === "function") renderQuestion(); } catch {}
    try { if (typeof renderPetFeedLog === "function") renderPetFeedLog(); } catch {}
    try { updateNotesStorageStatus(false); } catch {}

    return true;
  } catch (e) {
    console.error("applyNotesRecordsBackupPayload error:", e);
    alert("還原失敗：請看 console");
    return false;
  }
}

function downloadNotesExportJsonLarge(payload, filename) {
  try {
    const meta = payload && typeof payload === "object" && payload.meta && typeof payload.meta === "object"
      ? payload.meta
      : {};

    const arr = payload && typeof payload === "object" && Array.isArray(payload.arr)
      ? payload.arr
      : [];

    // 用 Blob parts 分段組 JSON，避免一次 stringify 太大
    const parts = [];
    parts.push('{"meta":');
    parts.push(JSON.stringify(meta));
    parts.push(',"arr":[');

    for (let i = 0; i < arr.length; i++) {
      const row = arr[i] && typeof arr[i] === "object" ? arr[i] : {};
      const safeRow = {
        id: row.id,
        explanation: typeof row.explanation === "string" ? row.explanation : String(row.explanation ?? "")
      };

      if (i > 0) parts.push(",");
      parts.push(JSON.stringify(safeRow));
    }

    parts.push("]}");

    const blob = new Blob(parts, { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setTimeout(() => {
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 0);

    return true;
  } catch (e) {
    console.error("downloadNotesExportJsonLarge failed", e);
    return false;
  }
}


function openRestoreNotesRecordsDialog() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json';
  input.style.display = 'none';
  document.body.appendChild(input);

  input.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) {
      input.remove();
      return;
    }

    const ok = confirm('要從備份檔恢復「筆記/紀錄」嗎？這會覆蓋你目前裝置上的筆記/紀錄。');
    if (!ok) {
      input.remove();
      return;
    }

    try {
      const text = await file.text();
      const payload = JSON.parse(text);
      const applied = await applyNotesRecordsBackupPayload(payload);
      if (applied) alert("還原成功！");
    } catch (err) {
      console.error(err);
      alert('讀取備份檔失敗（可能不是 JSON 或檔案壞掉）');
    } finally {
      input.remove();
    }
  });

  input.click();
}

function ensureNotesRecordsBackupButtons() {
  ensureNoteRecordBackupStyle();

  const toolbarEl = document.querySelector('.toolbar');
  if (!toolbarEl) return;

  if (document.getElementById('btnNotesRecordsBackup')) return;

  const ref = (typeof searchInput !== 'undefined' && searchInput)
    ? searchInput
    : document.getElementById('questionSearch');
  if (!ref) return;

  const actions = document.createElement('div');
  actions.className = 'nr-toolbar-actions';

  const btnBackup = document.createElement('button');
  btnBackup.id = 'btnNotesRecordsBackup';
  btnBackup.className = 'nr-mini-btn';
  btnBackup.textContent = '備份筆記/紀錄';
  btnBackup.onclick = async () => {
    try {
      const payload = await buildNotesRecordsBackupPayload();
      const ts = new Date();
      const y = ts.getFullYear();
      const m = String(ts.getMonth() + 1).padStart(2, "0");
      const d = String(ts.getDate()).padStart(2, "0");
      const hh = String(ts.getHours()).padStart(2, "0");
      const mm = String(ts.getMinutes()).padStart(2, "0");
      downloadJsonObject(payload, `ntuvm-notes-records-${y}${m}${d}-${hh}${mm}.json`);
    } catch (e) {
      alert("備份失敗：請看 console");
      console.error(e);
    }
  };

  const btnRestore = document.createElement('button');
  btnRestore.id = 'btnNotesRecordsRestore';
  btnRestore.className = 'nr-mini-btn';
  btnRestore.textContent = '恢復筆記/紀錄';
  btnRestore.onclick = () => openRestoreNotesRecordsDialog();

  actions.appendChild(btnBackup);
  actions.appendChild(btnRestore);

  // 往上找到 toolbar 的直接子節點
  let anchor = ref;
  while (anchor && anchor.parentElement !== toolbarEl) {
    anchor = anchor.parentElement;
  }

  // 找不到就直接 append
  if (anchor && anchor.parentElement === toolbarEl) {
    toolbarEl.insertBefore(actions, anchor);
  } else {
    toolbarEl.appendChild(actions);
  }
}


/* 工具：debounce */
function debounce(fn, ms){ let t; return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args), ms); }; }
function bindNotesAutoSave() {
  if (!editor) return;
  if (editor.dataset.notesAutosaveBound) return;
  editor.dataset.notesAutosaveBound = "1";

  const debounced = debounce(() => {
    try {
      saveNotes(state.scope ?? getScopeFromUI());
    } catch (e) {}
  }, 300);

  editor.addEventListener("input", debounced);
  editor.addEventListener("compositionend", debounced);

  editor.addEventListener(
    "blur",
    () => {
      try {
        saveNotes(state.scope ?? getScopeFromUI());
      } catch (e) {}
    },
    true
  );
}


/* 禁止雙擊縮放、觸控縮放、Ctrl + 滑輪縮放 */
(function disableZoom(){
  // 1) 禁止雙擊
  document.addEventListener("dblclick", e=>{
    e.preventDefault();
  }, { passive:false });

  // 2) iOS Safari 的手勢縮放
  ["gesturestart","gesturechange","gestureend"].forEach(ev=>{
    document.addEventListener(ev, e=>{ e.preventDefault(); }, { passive:false });
  });

  // 3) 桌機：Ctrl/⌘ + 滑輪
  window.addEventListener("wheel", e=>{
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive:false });

  // 4) 把圖片的雙擊行為關掉（保留點擊）
  function touchFix(){
    document.querySelectorAll("img").forEach(img=>{
      img.style.touchAction = "manipulation";
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", touchFix, {once:true});
  } else {
    touchFix();
  }

  // 5) 全域 CSS
  try{
    const css = document.createElement("style");
    css.textContent = `html, body { touch-action: manipulation; }`;
    document.head.appendChild(css);
  }catch{}

  // 6) 動態設定 viewport，避免雙指縮放
  try{
    const meta = document.createElement("meta");
    meta.name = "viewport";
    meta.content = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no";
    document.head.appendChild(meta);
  }catch{}
})();

// 左側群組列表（名稱＋「-」刪除）
function renderGroupList() {
  const groupListEl = document.getElementById("group-list");
  if (!groupListEl) return;
  groupListEl.innerHTML = "";

  state.groups.forEach(group => {
    const row = document.createElement("li");
    row.className = "group-item";

    const li = document.createElement("button");
    li.type = "button";
    li.className = "group-item-name";
    li.textContent = group.name;
    li.title = group.name;
    li.dataset.groupId = group.id;
    li.onclick = () => {
      filterQuestionsByGroup(group.id);
    };

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "group-item-del";
    delBtn.textContent = "−";
    delBtn.title = "刪除此群組";
    delBtn.setAttribute("aria-label", "刪除此群組");

    delBtn.onclick = (e) => {
      e.stopPropagation();
      const ok = confirm(`確定要刪除群組「${group.name}」嗎？`);
      if (!ok) return;
      deleteGroup(group.id);
      // 正在看這個群組就切回全部題目
      if (state.currentGroupId === group.id) {
        state.currentGroupId = null;
        renderList(state.questions);
      }
    };

    row.appendChild(li);
    row.appendChild(delBtn);
    groupListEl.appendChild(row);
  });
}


// 綁定按鈕（新增群組、顯示全部題目）
function bindGroupUIEvents() {
  const addGroupBtn = document.getElementById("add-group-btn");
  if (addGroupBtn) {
    addGroupBtn.onclick = () => {
      const name = prompt("請輸入群組名稱：");
      if (name && name.trim()) {
        addGroup(name.trim());
      }
    };
  }
  const showAllBtn = document.getElementById("show-all-questions-btn");
  if (showAllBtn) {
    showAllBtn.onclick = () => {
      showAllQuestions();
    };
  }
}

// 加入群組對話框
function openAddToGroupDialog(questionId) {
  if (!state.groups.length) {
    const create = confirm('目前沒有群組，要先新增一個嗎？');
    if (!create) return;
    const name = prompt('請輸入群組名稱：');
    if (!name) return;
    const g = addGroup(name.trim());
    if (g) {
      addQuestionToGroup(questionId, g.id);
      alert(`已加入群組「${g.name}」`);
      renderGroupList();
      renderList();
    }
    return;
  }

  // 浮層列表
  const overlay = document.createElement("div");
  Object.assign(overlay.style, {
    position: "fixed",
    inset: "0",
    background: "rgba(0,0,0,.45)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100002
  });

  const card = document.createElement("div");
  Object.assign(card.style, {
    minWidth: "260px",
    maxWidth: "320px",
    background: "var(--card)",
    color: "var(--fg)",
    borderRadius: "14px",
    border: "1px solid var(--border)",
    padding: "16px",
    boxShadow: "0 18px 45px rgba(0,0,0,.4)"
  });

  const title = document.createElement("div");
  title.textContent = "選擇要加入的群組";
  title.style.fontWeight = "600";
  title.style.marginBottom = "10px";
  card.appendChild(title);

  const list = document.createElement("div");
  state.groups.forEach(g => {
    const btn = document.createElement("button");
    btn.textContent = g.name;
    Object.assign(btn.style, {
      width: "100%",
      padding: "8px 10px",
      marginBottom: "6px",
      borderRadius: "9999px",
      border: "1px solid var(--border)",
      background: "var(--pill)",
      color: "var(--fg)",
      cursor: "pointer",
      textAlign: "left"
    });
    btn.onclick = () => {
      addQuestionToGroup(questionId, g.id);
      alert(`已加入群組「${g.name}」`);
      document.body.removeChild(overlay);
      renderGroupList();
      renderList();
    };
    list.appendChild(btn);
  });
  card.appendChild(list);

  const actions = document.createElement("div");
  actions.style.marginTop = "8px";
  actions.style.display = "flex";
  actions.style.justifyContent = "flex-end";
  actions.style.gap = "8px";

  const cancelBtn = document.createElement("button");
  cancelBtn.textContent = "取消";
  Object.assign(cancelBtn.style, {
    padding: "6px 10px",
    borderRadius: "9999px",
    border: "1px solid var(--border)",
    background: "transparent",
    color: "var(--fg)",
    cursor: "pointer"
  });
  cancelBtn.onclick = () => {
    document.body.removeChild(overlay);
  };

  const newBtn = document.createElement("button");
  newBtn.textContent = "新增群組";
  Object.assign(newBtn.style, {
    padding: "6px 10px",
    borderRadius: "9999px",
    border: "1px solid var(--border)",
    background: "var(--accent)",
    color: "#fff",
    cursor: "pointer"
  });
  newBtn.onclick = () => {
    const name = prompt("請輸入新的群組名稱：");
    if (!name) return;
    const g = addGroup(name.trim());
    if (g) {
      addQuestionToGroup(questionId, g.id);
      alert(`已加入群組「${g.name}」`);
      document.body.removeChild(overlay);
      renderGroupList();
      renderList();
    }
  };

  actions.appendChild(cancelBtn);
  actions.appendChild(newBtn);
  card.appendChild(actions);

  overlay.appendChild(card);
  document.body.appendChild(overlay);
}

// 是否為手機寬度（768px 以下）
function isPhoneWidth() {
  return window.matchMedia('(max-width: 768px)').matches;
}
function setupMobileDrawers(){
  // 避免重複綁定事件
  if (window.__ntuvmMobileDrawersInited) return;
  window.__ntuvmMobileDrawersInited = true;

  const btnLeft = document.getElementById('btnOpenLeft');
  const btnRight = document.getElementById('btnOpenRight');
  if (!btnLeft || !btnRight) return;

  const backdrop = document.createElement('div');
  backdrop.className = 'drawer-backdrop';
  backdrop.style.position = 'fixed';
  backdrop.style.inset = '0';
  backdrop.style.background = 'rgba(0,0,0,.45)';
  backdrop.style.zIndex = '100000';
  backdrop.style.display = 'none';
  document.body.appendChild(backdrop);

  function closeAll(){
    document.body.classList.remove('show-left-panel', 'show-right-panel');
    backdrop.style.display = 'none';
  }
  function openLeft(){
    document.body.classList.add('show-left-panel');
    document.body.classList.remove('show-right-panel');
    backdrop.style.display = 'block';
  }
  function openRight(){
    document.body.classList.add('show-right-panel');
    document.body.classList.remove('show-left-panel');
    backdrop.style.display = 'block';
  }

  btnLeft.addEventListener('click', (e)=>{
    e.preventDefault();
    if (document.body.classList.contains('show-left-panel')) closeAll();
    else openLeft();
  });

  btnRight.addEventListener('click', (e)=>{
    e.preventDefault();
    if (document.body.classList.contains('show-right-panel')) closeAll();
    else openRight();
  });

  backdrop.addEventListener('click', closeAll);

  const leftPanel = document.querySelector('aside.left');
  if (leftPanel) {
    const shouldClose = (t) => {
      const b = t && t.closest && t.closest('button');
      if (!b || b.id === 'add-group-btn') return false;
      return !b.classList.contains('group-item-del');
    };
    // 僅在 click 階段關閉抽屜，避免在 touchend 提前隱藏 .left.panel 導致手機端點擊穿透至底層搜尋欄（#questionSearch）且按鈕 click 失效
    leftPanel.addEventListener('click', (e) => {
      if (shouldClose(e.target)) setTimeout(closeAll, 0);
    }, false);
  }

  window.addEventListener('keydown', (e)=>{
    if (e.key === 'Escape') closeAll();
  });

  let touchStartX = 0;
  let touchStartY = 0;
  let trackingSwipe = false;
  let swipeMode = null; // 'left-open' | 'right-open' | 'left-edge' | 'right-edge'
  let touchFromExplain = false;

  function isDrawerTouchMode(){
    const w = window.innerWidth;
    const h = window.innerHeight;
    const portrait = h >= w;
    return (w <= 768 && portrait) || (w <= 1024 && !portrait);
  }

  function handleTouchStart(e){
    if (!isDrawerTouchMode()) return;
    const t = e.touches && e.touches[0];
    if (!t) return;
    if (document.getElementById('cn-mask') || document.querySelector('#petPlayRoot, #petLobbyRoot, #petChat') || (e.target && e.target.closest && e.target.closest('#cn-mask, #petPanel, #petModal'))) {
      swipeMode = null; trackingSwipe = false; return;
    }

    const w = window.innerWidth;
    const x = t.clientX;
    const y = t.clientY;

    const edgeZone = 24; // 邊緣喚出側欄
    const fromLeftEdge = x <= edgeZone;
    const fromRightEdge = (w - x) <= edgeZone;

    const explainEl = document.getElementById('qExplain');
    const target = e.target;
    touchFromExplain = !!(explainEl && target && explainEl.contains(target));

    const leftOpen = document.body.classList.contains('show-left-panel');
    const rightOpen = document.body.classList.contains('show-right-panel');

    // 側欄已開：任何地方都能滑動關閉（含 qExplain）
    if (leftOpen || rightOpen){
      swipeMode = leftOpen ? 'left-open' : 'right-open';
      touchStartX = x;
      touchStartY = y;
      trackingSwipe = true;
      return;
    }

    // 側欄未開：在 qExplain 內只有從邊緣開始才算側欄手勢
    if (touchFromExplain && !fromLeftEdge && !fromRightEdge){
      swipeMode = null;
      trackingSwipe = false;
      return;
    }

    if (fromLeftEdge){
      swipeMode = 'left-edge';
    } else if (fromRightEdge){
      swipeMode = 'right-edge';
    } else {
      swipeMode = null;
      trackingSwipe = false;
      return;
    }

    touchStartX = x;
    touchStartY = y;
    trackingSwipe = true;
  }

  function handleTouchEnd(e){
    if (!trackingSwipe || !swipeMode) return;
    trackingSwipe = false;

    if (!isDrawerTouchMode() || document.getElementById('cn-mask')) { swipeMode = null; return; }

    const t = e.changedTouches && e.changedTouches[0];
    if (!t) return;

    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;

    // 要以水平為主且距離夠
    if (Math.abs(dx) < 40) return;
    if (Math.abs(dx) < Math.abs(dy) * 1.2) return;

    switch (swipeMode){
      case 'left-open':
        if (dx < -40) closeAll();
        break;
      case 'right-open':
        if (dx > 40) closeAll();
        break;
      case 'left-edge':
        if (dx > 40) openLeft();
        break;
      case 'right-edge':
        if (dx < -40) openRight();
        break;
    }

    touchFromExplain = false;
    swipeMode = null;
  }

  // 綁在 document 才抓得到邊緣滑動
  document.addEventListener('touchstart', handleTouchStart, { passive: true });
  document.addEventListener('touchend', handleTouchEnd, { passive: true });
}

// 我的進度
const PROGRESS_STORAGE_KEY = 'ntuvm-progress-stars-v1';
const PROGRESS_YEARS_KEY = 'ntuvm-progress-years-v1';

let progressStars = loadProgressStars();
let progressSelectedYears = loadProgressSelectedYears();

function loadProgressStars() {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveProgressStars() {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progressStars));
  } catch (e) {
    console.error('saveProgressStars failed:', e);
  }
}

function loadProgressSelectedYears() {
  try {
    const raw = localStorage.getItem(PROGRESS_YEARS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(v => String(v).trim()).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function saveProgressSelectedYears() {
  try {
    localStorage.setItem(PROGRESS_YEARS_KEY, JSON.stringify(progressSelectedYears));
  } catch (e) {
    console.error('saveProgressSelectedYears failed:', e);
  }
}

function pgClamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function normalizeProgressRoundLabel(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  if (s === '1' || s === '第一' || s === '第一次') return '第一次';
  if (s === '2' || s === '第二' || s === '第二次') return '第二次';
  return s;
}

function splitAnswerLetters(raw) {
  return String(raw || '')
    .toUpperCase()
    .split(/[,\s/]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function makeProgressQuestionKey(scope, qid) {
  const subj = String(scope?.subj || '').trim();
  const year = String(scope?.year || '').trim();
  const round = normalizeProgressRoundLabel(scope?.round);
  return `${subj}|${year}|${round}|${String(qid)}`;
}

function getQuestionStars(scope, qid) {
  const key = makeProgressQuestionKey(scope, qid);
  const n = Number(progressStars[key]);
  return Number.isFinite(n) ? pgClamp(Math.round(n), 0, 3) : 0;
}

function setQuestionStars(scope, qid, stars) {
  const key = makeProgressQuestionKey(scope, qid);
  progressStars[key] = pgClamp(Number(stars) || 0, 0, 3);
}

function getProgressAvailableYears() {
  if (!yearSel) return [];
  return Array.from(yearSel.options || [])
    .map(o => String(o.value || '').trim())
    .filter(Boolean);
}

function getProgressAvailableSubjects() {
  if (!subjectSel) return [];
  return Array.from(subjectSel.options || [])
    .map(o => String(o.value || '').trim())
    .filter(Boolean);
}

function getSubjectTextByValue(value) {
  if (!subjectSel) return String(value || '');
  const found = Array.from(subjectSel.options || []).find(
    o => String(o.value || '').trim() === String(value || '').trim()
  );
  return String(found?.textContent || found?.label || value || '').trim();
}

function ensureProgressSelectedYears() {
  const years = getProgressAvailableYears();
  const valid = progressSelectedYears.filter(y => years.includes(String(y)));
  if (valid.length) {
    progressSelectedYears = Array.from(new Set(valid));
    saveProgressSelectedYears();
    return progressSelectedYears;
  }

  const fallback = String(yearSel?.value || years[0] || '').trim();
  progressSelectedYears = fallback ? [fallback] : [];
  saveProgressSelectedYears();
  return progressSelectedYears;
}

function addProgressYear(year) {
  const y = String(year || '').trim();
  if (!y) return;
  progressSelectedYears = Array.from(new Set([...(progressSelectedYears || []), y]))
    .sort((a, b) => Number(b) - Number(a));
  saveProgressSelectedYears();
}

function removeProgressYear(year) {
  const y = String(year || '').trim();
  progressSelectedYears = (progressSelectedYears || []).filter(v => String(v) !== y);

  if (!progressSelectedYears.length) {
    const allYears = getProgressAvailableYears();
    const fallback = String(yearSel?.value || allYears[0] || '').trim();
    if (fallback) progressSelectedYears = [fallback];
  }

  saveProgressSelectedYears();
}

function formatProgressPercent(n) {
  const safe = Number.isFinite(Number(n)) ? Number(n) : 0;
  return `${safe.toFixed(1)}%`;
}

function calcProgressPercent(totalStars, maxStars) {
  if (!maxStars) return 0;
  return Number(((totalStars / maxStars) * 100).toFixed(1));
}

function applyQuizProgressResult(questions, userMap, answerMap, scopeOrFn) {
  if (!Array.isArray(questions) || !questions.length) return;

  questions.forEach((q, idx) => {
    if (!q) return;
    const qid = q.id != null ? q.id : idx + 1;
    const ua = String((userMap && userMap[String(qid)]) || '').toUpperCase().trim();
    if (!ua) return;

    const correctSet = new Set(splitAnswerLetters(answerMap && answerMap[String(qid)]));
    if (!correctSet.size) return;

    const scope = typeof scopeOrFn === 'function' ? scopeOrFn(q) : scopeOrFn;
    if (!scope || !scope.subj || !scope.year || !scope.round) return;

    const currentStars = getQuestionStars(scope, qid);
    const isCorrect = correctSet.has('ALL') || correctSet.has(ua);
    const nextStars = isCorrect
      ? Math.min(3, currentStars + 1)
      : Math.max(0, currentStars - 1);

    setQuestionStars(scope, qid, nextStars);
  });

  saveProgressStars();
}
function applyRandomQuizProgressResult(qs, userByIndex) {
  if (!Array.isArray(qs) || !qs.length) return;

  qs.forEach((q, idx) => {
    if (!q) return;

    const ua = String((userByIndex && userByIndex[idx]) || '').toUpperCase().trim();
    if (!ua) return;

    const answerSet = Array.isArray(q.answerSet)
      ? Array.from(new Set(
          q.answerSet
            .flatMap(x => String(x || '').toUpperCase().split(/[,\s/]+/))
            .map(s => s.trim())
            .filter(Boolean)
        ))
      : [];

    if (!answerSet.length) return;

    const scope = {
      subj: q.scope?.subj || '',
      year: q.scope?.year || '',
      round: q.scope?.roundLabel || q.scope?.round || ''
    };

    if (!scope.subj || !scope.year || !scope.round) return;

    const currentStars = getQuestionStars(scope, q.id);
    const correctSet = new Set(answerSet);
    const isCorrect = correctSet.has('ALL') || correctSet.has(ua);
    const nextStars = isCorrect
      ? Math.min(3, currentStars + 1)
      : Math.max(0, currentStars - 1);

    setQuestionStars(scope, q.id, nextStars);
  });

  saveProgressStars();
}

async function buildProgressSnapshot(years) {
  const selectedYears = Array.from(
    new Set((Array.isArray(years) ? years : []).map(v => String(v).trim()).filter(Boolean))
  );

  const yearMap = {};
  selectedYears.forEach(year => {
    yearMap[String(year)] = {
      year: String(year),
      totalQuestions: 0,
      totalStars: 0,
      maxStars: 0,
      percent: 0,
      subjects: {}
    };
  });

  const allScopes = typeof buildAllSearchScopes === 'function'
    ? buildAllSearchScopes().filter(s => selectedYears.includes(String(s.year)))
    : [];

  const loaded = await Promise.all(
    allScopes.map(async (scope) => {
      const qs = await loadQuestionsForScope(scope.subj, scope.year, scope.roundLabel);
      return { scope, questions: Array.isArray(qs) ? qs : [] };
    })
  );

  loaded.forEach(({ scope, questions }) => {
    const yearKey = String(scope.year);
    if (!yearMap[yearKey]) {
      yearMap[yearKey] = {
        year: yearKey,
        totalQuestions: 0,
        totalStars: 0,
        maxStars: 0,
        percent: 0,
        subjects: {}
      };
    }

    const yearRow = yearMap[yearKey];
    const subjKey = String(scope.subj);

    if (!yearRow.subjects[subjKey]) {
      yearRow.subjects[subjKey] = {
        subj: subjKey,
        label: getSubjectTextByValue(subjKey),
        totalQuestions: 0,
        totalStars: 0,
        maxStars: 0,
        percent: 0,
        zero: 0,
        one: 0,
        two: 0,
        three: 0
      };
    }

    const subjRow = yearRow.subjects[subjKey];

    questions.forEach((q, idx) => {
      const qid = q && q.id != null ? q.id : idx + 1;
      const stars = getQuestionStars(
        { subj: scope.subj, year: scope.year, round: scope.roundLabel },
        qid
      );

      yearRow.totalQuestions += 1;
      yearRow.totalStars += stars;
      yearRow.maxStars += 3;

      subjRow.totalQuestions += 1;
      subjRow.totalStars += stars;
      subjRow.maxStars += 3;

      if (stars === 0) subjRow.zero += 1;
      else if (stars === 1) subjRow.one += 1;
      else if (stars === 2) subjRow.two += 1;
      else subjRow.three += 1;
    });
  });

  const subjectOrder = getProgressAvailableSubjects();
  const subjectRank = new Map(subjectOrder.map((v, i) => [String(v), i]));

  const rows = Object.values(yearMap)
    .map(yearRow => {
      const subjectRows = Object.values(yearRow.subjects)
        .map(subjRow => ({
          ...subjRow,
          percent: calcProgressPercent(subjRow.totalStars, subjRow.maxStars)
        }))
        .sort((a, b) => {
          const ra = subjectRank.has(String(a.subj)) ? subjectRank.get(String(a.subj)) : 9999;
          const rb = subjectRank.has(String(b.subj)) ? subjectRank.get(String(b.subj)) : 9999;
          return ra - rb;
        });

      return {
        ...yearRow,
        percent: calcProgressPercent(yearRow.totalStars, yearRow.maxStars),
        subjects: subjectRows
      };
    })
    .sort((a, b) => Number(b.year) - Number(a.year));

  return rows;
}
const progressAnswersCache = {};

function closeProgressSubjectActionSheet() {
  const old = document.getElementById('pg-sheet-mask');
  if (old) {
    try { old.remove(); } catch {}
  }
}

function closeProgressScreen() {
  closeProgressSubjectActionSheet();
  const old = document.getElementById('pg-screen');
  if (old) {
    try { old.remove(); } catch {}
  }
}

function getProgressStarText(stars) {
  const n = Number(stars);
  if (n === 0) return '☆☆☆';
  if (n === 1) return '★☆☆';
  if (n === 2) return '★★☆';
  return '★★★';
}

function shuffleProgressItems(items) {
  const arr = Array.isArray(items) ? items.slice() : [];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function loadProgressAnswersForScope(subj, year, roundLabel, opts = {}) {
  const round = normalizeProgressRoundLabel(roundLabel);
  const cacheKey = `${String(subj)}|${String(year)}|${String(round)}`;
  const forceRefresh = !!opts.forceRefresh;

  if (!forceRefresh && progressAnswersCache[cacheKey]) {
    return progressAnswersCache[cacheKey];
  }

  try {
    const p = subjectPrefix(subj);
    const r = round === '第一次' ? '1' : '2';
    const aName = `${p}w${year}_${r}.json`;
    const aURL = pathJoin(CONFIG.basePath, CONFIG.dirs.answers, aName) + `?v=${Date.now()}`;
    const res = await fetch(aURL, { cache: 'no-store' });

    if (!res.ok) {
      progressAnswersCache[cacheKey] = {};
      return {};
    }

    const obj = await res.json();
    const safe = obj && typeof obj === 'object' ? obj : {};
    progressAnswersCache[cacheKey] = safe;
    return safe;
  } catch (e) {
    console.error('loadProgressAnswersForScope failed:', e);
    progressAnswersCache[cacheKey] = {};
    return {};
  }
}

async function buildProgressSubjectQuestionSet(year, subj) {
  const scopes = (typeof buildAllSearchScopes === 'function' ? buildAllSearchScopes() : [])
    .filter(s => String(s.year) === String(year) && String(s.subj) === String(subj));

  if (!scopes.length) return [];

  const loaded = await Promise.all(
    scopes.map(async (scope) => {
      const [questions, answers] = await Promise.all([
        loadQuestionsForScope(scope.subj, scope.year, scope.roundLabel),
        loadProgressAnswersForScope(scope.subj, scope.year, scope.roundLabel)
      ]);

      return {
        scope,
        questions: Array.isArray(questions) ? questions : [],
        answers: answers && typeof answers === 'object' ? answers : {}
      };
    })
  );

  const out = [];

  loaded.forEach(({ scope, questions, answers }) => {
    questions.forEach((q, idx) => {
      const qid = q && q.id != null ? q.id : idx + 1;
      const stars = getQuestionStars(
        { subj: scope.subj, year: scope.year, round: scope.roundLabel },
        qid
      );

      out.push({
        id: qid,
        text: String(q?.text || ''),
        options: q?.options && typeof q.options === 'object' ? q.options : {},
        image: q?.image || '',
        images: Array.isArray(q?.images)
          ? q.images.slice()
          : (q?.image ? [q.image] : []),
        explanation: q?.explanation,
        answerSet: splitAnswerLetters(answers[String(qid)]),
        scope: {
          subj: scope.subj,
          year: scope.year,
          roundLabel: scope.roundLabel
        },
        stars,
        groupEntry: {
          subj: scope.subj,
          year: scope.year,
          round: scope.roundLabel,
          qid: String(qid)
        }
      });
    });
  });

  return out;
}

function filterProgressSubjectQuestionSet(items, starFilter = null) {
  const arr = Array.isArray(items) ? items : [];
  if (starFilter == null) return arr.slice();

  const target = Number(starFilter);
  return arr.filter(item => Number(item?.stars) === target);
}

async function startProgressSubjectQuiz(meta, starFilter = null) {
  closeProgressSubjectActionSheet();
  const starLabel = starFilter === null ? "全部題目" : getProgressStarText(starFilter);

  try {
    if (typeof showRandomQuizLoading === "function") {
      showRandomQuizLoading("正在準備測驗…");
    }

    const allItems = await buildProgressSubjectQuestionSet(meta.year, meta.subj);
    const filtered = shuffleProgressItems(
      filterProgressSubjectQuestionSet(allItems, starFilter)
    );

    if (!filtered.length) {
      alert(`${meta.label} ${starLabel} 沒有題目可測驗`);
      return;
    }

    const qs = filtered.map(item => ({
      id: item.id,
      text: item.text,
      options: item.options,
      image: item.image,
      images: item.images,
      explanation: item.explanation,
      answerSet: item.answerSet,
      scope: item.scope
    }));

    openRandomQuizOverlay(qs);
  } catch (e) {
    console.error("startProgressSubjectQuiz failed:", e);
    alert("開始測驗失敗");
  } finally {
    if (typeof hideRandomQuizLoading === "function") {
      hideRandomQuizLoading();
    }
  }
}


async function viewProgressSubjectQuestions(meta, starFilter = null) {
  closeProgressSubjectActionSheet();

  const starLabel = starFilter == null ? '全部題目' : `${getProgressStarText(starFilter)} 題目`;

  try {
    if (typeof showRandomQuizLoading === 'function') {
      showRandomQuizLoading('正在載入題目…');
    }

    const allItems = await buildProgressSubjectQuestionSet(meta.year, meta.subj);
    const filtered = filterProgressSubjectQuestionSet(allItems, starFilter);

    if (!filtered.length) {
      alert(`${meta.label} 沒有可檢視的 ${starLabel}。`);
      return;
    }

    closeProgressScreen();

    document.body.classList.remove('show-left-panel', 'show-right-panel');
    const backdrop = document.querySelector('.drawer-backdrop');
    if (backdrop) backdrop.style.display = 'none';
    state.mode = "browse";
    state.reviewOrder = [];
    state.reviewPos = 0;
    state.currentGroupId = "progress-view";
    state.progressViewMode = true;
    state.progressViewQuestionMap = {};
    state.index = 0;

    state.visibleQuestions = filtered.map((item, idx) => {
      const key = makeProgressQuestionKey(
        {
          subj: item.groupEntry?.subj,
          year: item.groupEntry?.year,
          round: item.groupEntry?.round
        },
        item.groupEntry?.qid ?? item.id
      );

      state.progressViewQuestionMap[key] = item;

      return {
        id: idx + 1,
        groupEntry: item.groupEntry,
        progressViewKey: key
      };
    });

    document.getElementById('reviewTag')?.classList.add('hidden');
    document.getElementById('btnExitReview')?.remove();

    if (searchInput) searchInput.value = '';

    renderList(state.visibleQuestions, { renumber: true });
    renderQuestion();
    highlightList();
  } catch (e) {
    console.error('viewProgressSubjectQuestions failed:', e);
    alert('開啟科目檢視失敗，請看 console。');
  } finally {
    if (typeof hideRandomQuizLoading === 'function') {
      hideRandomQuizLoading();
    }
  }
}

function openProgressSubjectActionSheet(meta) {
  closeProgressSubjectActionSheet();

  const total = Number(meta?.totalQuestions) || 0;
  const zero = Number(meta?.zero) || 0;
  const one = Number(meta?.one) || 0;
  const two = Number(meta?.two) || 0;
  const three = Number(meta?.three) || 0;

  const mask = document.createElement('div');
  mask.id = 'pg-sheet-mask';
  mask.className = 'pg-sheet-mask';

  mask.innerHTML = `
    <div class="pg-sheet-card">
      <div class="pg-sheet-title">${escapeHTML(String(meta?.label || meta?.subj || '科目'))}</div>
      <div class="pg-sheet-sub">${escapeHTML(String(meta?.year || ''))} 年｜選擇要開始測驗還是單純檢視</div>

      <div class="pg-sheet-section">測驗</div>
      <div class="pg-sheet-grid">
        <button class="pg-sheet-btn" type="button" data-kind="quiz" data-stars="all" ${total ? '' : 'disabled'}>
          全部題目測驗（${total}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="quiz" data-stars="0" ${zero ? '' : 'disabled'}>
          ☆☆☆ 測驗（${zero}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="quiz" data-stars="1" ${one ? '' : 'disabled'}>
          ★☆☆ 測驗（${one}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="quiz" data-stars="2" ${two ? '' : 'disabled'}>
          ★★☆ 測驗（${two}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="quiz" data-stars="3" ${three ? '' : 'disabled'}>
          ★★★ 測驗（${three}）
        </button>
      </div>

      <div class="pg-sheet-section">檢視</div>
      <div class="pg-sheet-grid">
        <button class="pg-sheet-btn" type="button" data-kind="view" data-stars="all" ${total ? '' : 'disabled'}>
          檢視全部題目（${total}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="view" data-stars="0" ${zero ? '' : 'disabled'}>
          檢視 ☆☆☆（${zero}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="view" data-stars="1" ${one ? '' : 'disabled'}>
          檢視 ★☆☆（${one}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="view" data-stars="2" ${two ? '' : 'disabled'}>
          檢視 ★★☆（${two}）
        </button>
        <button class="pg-sheet-btn" type="button" data-kind="view" data-stars="3" ${three ? '' : 'disabled'}>
          檢視 ★★★（${three}）
        </button>
      </div>

      <div class="pg-sheet-actions">
        <button class="pg-sheet-cancel" type="button" id="pgSheetCancel">取消</button>
      </div>
    </div>
  `;

  document.body.appendChild(mask);

  const safeMeta = {
    year: String(meta?.year || ''),
    subj: String(meta?.subj || ''),
    label: String(meta?.label || meta?.subj || '')
  };

  mask.querySelector('#pgSheetCancel')?.addEventListener('click', closeProgressSubjectActionSheet);

  mask.querySelectorAll('.pg-sheet-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (btn.disabled) return;

      const kind = String(btn.dataset.kind || '').trim();
      const starsRaw = String(btn.dataset.stars || 'all').trim();
      const starFilter = starsRaw === 'all' ? null : Number(starsRaw);

      if (kind === 'quiz') {
        await startProgressSubjectQuiz(safeMeta, starFilter);
        return;
      }

      if (kind === 'view') {
        await viewProgressSubjectQuestions(safeMeta, starFilter);
      }
    });
  });

  mask.addEventListener('click', (e) => {
    if (e.target === mask) {
      closeProgressSubjectActionSheet();
    }
  });
}

function ensureProgressStyle() {
  if (document.getElementById('progress-style-v1')) return;

  const style = document.createElement('style');
  style.id = 'progress-style-v1';
  style.textContent = `
    .pg-screen{
      position:fixed; inset:0; z-index:100180;
      background:var(--bg, #0b1220); color:var(--fg, #fff);
      display:flex; flex-direction:column;
    }
    .pg-top{
      display:flex; align-items:center; gap:12px;
      padding:14px 16px; border-bottom:1px solid var(--border, #333);
      background:rgba(255,255,255,0.03);
      flex-wrap:wrap;
    }
    .pg-title{
      font-size:20px; font-weight:800; letter-spacing:.5px;
      flex:1 1 auto; min-width:140px;
    }
    .pg-top-actions{
      display:flex; align-items:center; gap:8px; flex-wrap:wrap;
    }
    .pg-select, .pg-btn{
      height:40px; border-radius:9999px; border:1px solid var(--border, #333);
      background:transparent; color:var(--fg, #fff); padding:0 14px; font-size:14px;
    }
    .pg-btn{ cursor:pointer; }
    .pg-btn:hover{
      border-color:var(--accent, #2f74ff); color:var(--accent, #2f74ff);
    }
    .pg-body{
      flex:1; overflow:auto; padding:16px;
      display:flex; flex-direction:column; gap:14px;
    }
    .pg-year-chips{
      display:flex; gap:8px; flex-wrap:wrap;
    }
    .pg-chip{
      display:inline-flex; align-items:center; gap:8px;
      padding:8px 12px; border-radius:9999px;
      background:var(--pill, rgba(255,255,255,0.06));
      border:1px solid var(--border, #333); font-size:13px;
    }
    .pg-chip button{
      border:none; background:transparent; color:var(--muted, #aaa);
      cursor:pointer; font-size:14px; line-height:1;
    }
    .pg-list{
      display:flex; flex-direction:column; gap:12px;
    }
    .pg-empty{
      border:1px solid var(--border, #333);
      border-radius:16px; padding:18px;
      background:rgba(255,255,255,0.03); color:var(--muted, #aaa);
    }
    .pg-year-card{
      border:1px solid var(--border, #333);
      border-radius:18px; padding:14px;
      background:rgba(255,255,255,0.03);
      display:flex; flex-direction:column; gap:12px;
    }
    .pg-year-head{
      display:flex; gap:10px; align-items:center; justify-content:space-between;
    }
    .pg-year-toggle{
      flex:1; min-width:0; text-align:left;
      border:none; background:transparent; color:inherit; cursor:pointer;
      padding:0;
    }
    .pg-year-name{
      font-size:18px; font-weight:800;
    }
    .pg-year-meta{
      margin-top:4px; font-size:13px; color:var(--muted, #aaa);
    }
    .pg-year-actions{
      display:flex; align-items:center; gap:8px; flex-shrink:0;
    }
    .pg-percent{
      min-width:72px; text-align:right; font-weight:800; font-size:18px;
      color:var(--accent, #7fb0ff);
    }
    .pg-remove{
      border:1px solid var(--border, #333);
      background:transparent; color:var(--muted, #aaa);
      cursor:pointer; border-radius:9999px; padding:7px 12px; font-size:13px;
    }
    .pg-remove:hover{
      border-color:#ff7b7b; color:#ff7b7b;
    }
    .pg-bar{
      width:100%; height:12px; border-radius:9999px;
      background:rgba(255,255,255,0.08); overflow:hidden;
    }
    .pg-bar > i{
      display:block; height:100%;
      background:linear-gradient(90deg, #2f74ff, #6bdcff);
      border-radius:9999px;
    }
    .pg-subjects{
      display:none; flex-direction:column; gap:10px;
    }
    .pg-subjects.open{ display:flex; }
    .pg-subject-row{
      border:1px solid var(--border, #333);
      border-radius:14px; padding:12px;
      background:rgba(255,255,255,0.03);
      display:flex; flex-direction:column; gap:8px;
    }
    .pg-subject-top{
      display:flex; gap:10px; align-items:center; justify-content:space-between;
    }
    .pg-subject-name{
      font-weight:700; font-size:15px;
    }
    .pg-subject-percent{
      font-weight:700; color:var(--accent, #7fb0ff);
      font-size:14px;
    }
    .pg-subject-meta{
      font-size:13px; color:var(--muted, #aaa);
    }
    .pg-star-stats{
      display:flex; flex-wrap:wrap; gap:8px;
    }
    .pg-star-pill{
      padding:6px 10px; border-radius:9999px;
      border:1px solid var(--border, #333);
      background:rgba(255,255,255,0.04);
      font-size:12px;
    }
    .pg-subject-actions{
      display:flex;
      align-items:center;
      gap:8px;
      flex-wrap:wrap;
      justify-content:flex-end;
    }
    .pg-open-actions{
      padding:7px 12px;
      border-radius:9999px;
      border:1px solid var(--border, #333);
      background:transparent;
      color:var(--fg, #fff);
      cursor:pointer;
      font-size:13px;
      white-space:nowrap;
    }
    .pg-open-actions:hover{
      border-color:var(--accent, #2f74ff);
      color:var(--accent, #2f74ff);
    }
    .pg-sheet-mask{
      position:fixed;
      inset:0;
      z-index:100181;
      background:rgba(0,0,0,.55);
      display:flex;
      align-items:flex-end;
      justify-content:center;
      padding:16px;
    }
    .pg-sheet-card{
      width:min(560px, 100%);
      background:var(--card, #1b1b1b);
      border:1px solid var(--border, #333);
      border-radius:20px;
      padding:14px;
      display:flex;
      flex-direction:column;
      gap:10px;
      box-shadow:0 16px 40px rgba(0,0,0,.35);
    }
    .pg-sheet-title{
      font-size:17px;
      font-weight:800;
    }
    .pg-sheet-sub{
      font-size:13px;
      color:var(--muted, #aaa);
    }
    .pg-sheet-section{
      font-size:12px;
      color:var(--muted, #aaa);
      margin-top:4px;
    }
    .pg-sheet-grid{
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:8px;
    }
    .pg-sheet-btn,
    .pg-sheet-cancel{
      padding:10px 12px;
      border-radius:14px;
      border:1px solid var(--border, #333);
      background:transparent;
      color:var(--fg, #fff);
      cursor:pointer;
      font-size:14px;
      text-align:left;
    }
    .pg-sheet-btn:hover,
    .pg-sheet-cancel:hover{
      border-color:var(--accent, #2f74ff);
      color:var(--accent, #2f74ff);
    }
    .pg-sheet-btn:disabled{
      opacity:.45;
      cursor:not-allowed;
    }
    .pg-sheet-actions{
      display:flex;
      justify-content:flex-end;
      margin-top:4px;
    }

    @media (max-width: 768px){
      .pg-sheet-grid{ grid-template-columns:1fr; }
      .pg-top{ padding:12px; }
      .pg-body{ padding:12px; }
      .pg-year-head, .pg-subject-top{ align-items:flex-start; flex-direction:column; }
      .pg-year-actions{
        width:100%; justify-content:space-between;
      }
      .pg-percent{
        min-width:auto; text-align:left;
      }
    }
  `;
  document.head.appendChild(style);
}

function ensureProgressButton() {
  if (document.getElementById('btnProgress')) return;

  const btn = document.createElement('button');
  btn.id = 'btnProgress';
  btn.textContent = '我的進度';

  const sampleBtn =
    document.getElementById('btnFlashcards') ||
    document.getElementById('btnRecords') ||
    document.getElementById('btnTheme') ||
    document.getElementById('btnRandomQuiz');

  if (sampleBtn) {
    btn.className = sampleBtn.className || '';
    if (sampleBtn.style?.cssText) btn.style.cssText = sampleBtn.style.cssText;
  }

  const host = sampleBtn?.parentNode || toolbar;
  if (!host) return;

  if (sampleBtn && sampleBtn.nextSibling) host.insertBefore(btn, sampleBtn.nextSibling);
  else host.appendChild(btn);

  bindTapClick(btn, () => {
    openProgressScreen().catch(err => {
      console.error('openProgressScreen failed:', err);
      alert('進度畫面開啟失敗，請看 console');
    });
  });
}

async function openProgressScreen() {
  ensureProgressStyle();
  ensureProgressSelectedYears();

  const old = document.getElementById('pg-screen');
  if (old) {
    try { old.remove(); } catch {}
  }

  const screen = document.createElement('div');
  screen.id = 'pg-screen';
  screen.className = 'pg-screen';
  screen.innerHTML = `
    <div class="pg-top">
      <div class="pg-title">我的進度</div>
      <div class="pg-top-actions">
        <button id="pgAddYear" class="pg-btn" type="button">加入年份</button>
        <button id="pgClose" class="pg-btn" type="button">關閉</button>
      </div>
    </div>
    <div class="pg-body">
      <div id="pgYearChips" class="pg-year-chips"></div>
      <div id="pgList" class="pg-list"><div class="pg-empty">載入中…</div></div>
    </div>
  `;


  document.body.appendChild(screen);

  const btnClose = screen.querySelector("#pgClose");
  const btnAddYear = screen.querySelector("#pgAddYear");
  const chipWrap = screen.querySelector("#pgYearChips");
  const listWrap = screen.querySelector("#pgList");
  window.__refreshProgressList = null;


  const close = () => {
    try { screen.remove(); } catch {}
  };

  btnClose.onclick = close;
  function openProgressAddYearDialog() {
    const old = document.getElementById("pg-add-year-mask");
    if (old) {
      try { old.remove(); } catch {}
    }

    const currentYears = ensureProgressSelectedYears().map(v => String(v).trim);
    const choices = getProgressAvailableYears()
      .map(v => String(v).trim())
      .filter(Boolean)
      .filter(y => !currentYears.includes(y))
      .sort((a, b) => Number(b) - Number(a));

    if (!choices.length) {
      alert("目前沒有可加入的新年份");
      return;
    }

    const mask = document.createElement("div");
    mask.id = "pg-add-year-mask";
    mask.style.position = "fixed";
    mask.style.inset = "0";
    mask.style.zIndex = "100181";
    mask.style.background = "rgba(0,0,0,0.55)";
    mask.style.display = "flex";
    mask.style.alignItems = "center";
    mask.style.justifyContent = "center";
    mask.style.padding = "16px";

    const card = document.createElement("div");
    card.style.width = "min(360px, 100%)";
    card.style.background = "var(--card, #1b1b1b)";
    card.style.color = "var(--fg, #fff)";
    card.style.border = "1px solid var(--border, #333)";
    card.style.borderRadius = "16px";
    card.style.padding = "16px";
    card.style.display = "flex";
    card.style.flexDirection = "column";
    card.style.gap = "12px";

    const title = document.createElement("div");
    title.textContent = "加入年份";
    title.style.fontSize = "16px";
    title.style.fontWeight = "800";

    const hint = document.createElement("div");
    hint.textContent = "先選擇年份，再按加入";
    hint.style.fontSize = "13px";
    hint.style.color = "var(--muted, #aaa)";

    const select = document.createElement("select");
    select.className = "pg-select";
    select.style.width = "100%";
    select.innerHTML = choices
      .map(y => `<option value="${escapeHTML(String(y))}">${escapeHTML(String(y))}</option>`)
      .join("");

    const actions = document.createElement("div");
    actions.style.display = "flex";
    actions.style.justifyContent = "flex-end";
    actions.style.gap = "8px";

    const btnCancel = document.createElement("button");
    btnCancel.type = "button";
    btnCancel.className = "pg-btn";
    btnCancel.textContent = "取消";

    const btnOk = document.createElement("button");
    btnOk.type = "button";
    btnOk.className = "pg-btn";
    btnOk.textContent = "加入";
    btnOk.style.borderColor = "var(--accent, #2f74ff)";
    btnOk.style.color = "var(--accent, #2f74ff)";

    btnCancel.onclick = () => {
      try { mask.remove(); } catch {}
    };

    btnOk.onclick = async () => {
      const picked = String(select.value || "").trim();
      if (!picked) return;

      addProgressYear(picked);

      try { mask.remove(); } catch {}

      renderYearChips();
      await renderProgressList();
    };

    actions.appendChild(btnCancel);
    actions.appendChild(btnOk);

    card.appendChild(title);
    card.appendChild(hint);
    card.appendChild(select);
    card.appendChild(actions);

    mask.appendChild(card);
    document.body.appendChild(mask);

    mask.addEventListener("click", e => {
      if (e.target === mask) {
        try { mask.remove(); } catch {}
      }
    });
  }

  function refreshYearPicker() {
    return getProgressAvailableYears().sort((a, b) => Number(b) - Number(a));
  }


  function renderYearChips() {
    const years = [...ensureProgressSelectedYears()].sort((a, b) => Number(b) - Number(a));

    if (!years.length) {
      chipWrap.innerHTML = '';
      return;
    }

    chipWrap.innerHTML = years.map(year => `
      <div class="pg-chip">
        <span>${escapeHTML(String(year))} 年</span>
        <button type="button" class="pg-chip-remove" data-year="${escapeHTML(String(year))}">×</button>
      </div>
    `).join('');
    chipWrap.querySelectorAll(".pg-chip-remove").forEach(btn => {
      btn.onclick = async () => {
        const year = String(btn.dataset.year || "").trim();
        if (!year) return;

        const ok = window.confirm(
          `移除 ${year} 年後，將會遺失這個年份在「我的進度」中的所有星星資料。\n\n是否確定要移除？`
        );
        if (!ok) return;

        removeProgressYear(year);
        refreshYearPicker();
        renderYearChips();
        await renderProgressList();
      };
    });
  }

  async function renderProgressList() {
    const years = [...ensureProgressSelectedYears()].sort((a, b) => Number(b) - Number(a));
    listWrap.innerHTML = `<div class="pg-empty">進度計算中…</div>`;

    const rows = await buildProgressSnapshot(years);

    if (!rows.length) {
      listWrap.innerHTML = `<div class="pg-empty">目前沒有可顯示的年份資料。</div>`;
      return;
    }

    listWrap.innerHTML = '';

    rows.forEach((yearRow, rowIdx) => {
      const card = document.createElement('div');
      card.className = 'pg-year-card';

      const width = pgClamp(Number(yearRow.percent) || 0, 0, 100);

      card.innerHTML = `
        <div class="pg-year-head">
          <button class="pg-year-toggle" type="button">
            <div class="pg-year-name">${escapeHTML(String(yearRow.year))} 年</div>
            <div class="pg-year-meta">
              共 ${yearRow.totalQuestions} 題｜累積 ${yearRow.totalStars} / ${yearRow.maxStars} 星
            </div>
          </button>
          <div class="pg-year-actions">
            <div class="pg-percent">${formatProgressPercent(yearRow.percent)}</div>
            <button class="pg-remove" type="button" data-year="${escapeHTML(String(yearRow.year))}">移除</button>
          </div>
        </div>
        <div class="pg-bar"><i style="width:${width}%"></i></div>
        <div class="pg-subjects ${rowIdx === 0 ? 'open' : ''}"></div>
      `;

      const subjectsWrap = card.querySelector('.pg-subjects');

      if (!Array.isArray(yearRow.subjects) || !yearRow.subjects.length) {
        subjectsWrap.innerHTML = `<div class="pg-empty">這一年目前沒有可計算的題目。</div>`;
      } else {
        subjectsWrap.innerHTML = yearRow.subjects.map(subj => {
          const sWidth = pgClamp(Number(subj.percent) || 0, 0, 100);
          return `
            <div class="pg-subject-row">
              <div class="pg-subject-top">
                <div>
                  <div class="pg-subject-name">${escapeHTML(String(subj.label || subj.subj || '未命名科目'))}</div>
                  <div class="pg-subject-meta">
                    共 ${subj.totalQuestions} 題｜累積 ${subj.totalStars} / ${subj.maxStars} 星
                  </div>
                </div>
                <div class="pg-subject-actions">
                  <div class="pg-subject-percent">${formatProgressPercent(subj.percent)}</div>
                  <button
                    class="pg-open-actions"
                    type="button"
                    data-year="${escapeHTML(String(yearRow.year))}"
                    data-subj="${escapeHTML(String(subj.subj || ''))}"
                    data-label="${escapeHTML(String(subj.label || subj.subj || '未命名科目'))}"
                    data-total="${subj.totalQuestions}"
                    data-zero="${subj.zero}"
                    data-one="${subj.one}"
                    data-two="${subj.two}"
                    data-three="${subj.three}"
                  >開始</button>
                </div>
              </div>


              <div class="pg-bar"><i style="width:${sWidth}%"></i></div>
              <div class="pg-star-stats">
                <div class="pg-star-pill">☆☆☆ ${subj.zero}</div>
                <div class="pg-star-pill">★☆☆ ${subj.one}</div>
                <div class="pg-star-pill">★★☆ ${subj.two}</div>
                <div class="pg-star-pill">★★★ ${subj.three}</div>
              </div>
            </div>
          `;
        }).join('');
      }
      subjectsWrap.querySelectorAll('.pg-open-actions').forEach(btn => {
        btn.onclick = () => {
          openProgressSubjectActionSheet({
            year: btn.dataset.year || '',
            subj: btn.dataset.subj || '',
            label: btn.dataset.label || btn.dataset.subj || '',
            totalQuestions: Number(btn.dataset.total) || 0,
            zero: Number(btn.dataset.zero) || 0,
            one: Number(btn.dataset.one) || 0,
            two: Number(btn.dataset.two) || 0,
            three: Number(btn.dataset.three) || 0
          });
        };
      });

      const toggleBtn = card.querySelector('.pg-year-toggle');
      const removeBtn = card.querySelector('.pg-remove');

      toggleBtn.onclick = () => {
        subjectsWrap.classList.toggle('open');
      };

    removeBtn.onclick = async () => {
      const year = String(removeBtn.dataset.year || "").trim();
      if (!year) return;

      const ok = window.confirm(
        `移除 ${year} 年後，將會遺失這個年份在「我的進度」中的所有星星資料。\n\n是否確定要移除？`
      );
      if (!ok) return;

      removeProgressYear(year);
      refreshYearPicker();
      renderYearChips();
      await renderProgressList();
    };


      listWrap.appendChild(card);
    });
  }
  window.__refreshProgressList = async () => {
    try {
      await renderProgressList();
    } catch (e) {
      console.error("__refreshProgressList failed:", e);
    }
  };

  btnAddYear.onclick = () => {
    openProgressAddYearDialog();
  };


  refreshYearPicker();
  renderYearChips();
  await renderProgressList();
}


/* 初始化 */
function init() {
  loadNotes();
  loadAnswersFromStorage();
  loadGroups();        // 群組
  renderGroupList();
  bindGroupUIEvents();

  renderList();
  state.scope = getScopeFromUI();
  onScopeChange();
  ensureProgressButton();
  bindNotesAutoSave();
  setTimeout(ensureNotesRecordsBackupButtons, 0);
  if (AUTHOR_MODE && btnExportNotes) {
    btnExportNotes.classList.remove("hidden");
  }
  setupMobileDrawers();
  try { initSwipeGestures(); }
  catch (e) { console.error('initSwipeGestures failed', e); }

  try { initFlashcardSwipe(); } catch (e) {}

}
document.addEventListener("DOMContentLoaded", init);
// 接收彈窗回傳的作答紀錄，寫入主頁 localStorage
window.addEventListener("message", (e)=>{
  const msg = e.data || {};
  if(msg.type === "QUIZ_RECORD" && msg.row){
    appendRecord(msg.row);
    toast("已儲存作答紀錄");
  }
});

// 我的動物：初始化
document.addEventListener('DOMContentLoaded', () => {
  try {
    loadPetsFromStorage();
    loadPetFeedRecords();
  } catch (e) {
    console.error('初始化寵物狀態失敗：', e);
  }

  // 先更新三隻的時間狀態（沒開牧場也會掉 BCS）
  ['dog', 'cat', 'cow'].forEach(k => {
    if (petState[k]) updatePetBCSFromTime(k);
  });

  if (!petState[currentPetKey]) {
    currentPetKey = 'dog';
  }

  // 左欄「打開牧場」按鈕
  if (btnOpenPets) {
    btnOpenPets.addEventListener('click', () => {
      openPetPanel();
    });
  }
});
// Flashcard 置中／捲動修正
function ensureFlashcardScrollFixStyle() {
  if (document.getElementById("fc-scroll-fix-style")) return;

  const s = document.createElement("style");
  s.id = "fc-scroll-fix-style";
  s.textContent = `
/* 字卡：避免水平溢出 */
.fc-viewer-mask, .fc-screen {
  overflow-x: hidden !important;
}

.fc-viewer-card, .fc-study-card, fc-study-card {
  box-sizing: border-box !important;
  max-width: 100% !important;
  overflow-x: hidden !important;
}

/* iOS 上 vw 誤差造成的 1px 溢出 */
.fc-viewer-card {
  width: min(520px, calc(100vw - 32px)) !important; /* viewer-mask padding: 16*2 */
}

.fc-study-card, fc-study-card {
  width: min(620px, calc(100vw - 36px)) !important; /* study-stage padding: 18*2 */
  max-width: calc(100vw - 36px) !important;
}

/* 沒溢出時才置中 */
.fc-viewer-card:not(.fc-overflow),
.fc-study-card:not(.fc-overflow),
fc-study-card:not(.fc-overflow) {
  display: flex !important;
  flex-direction: column !important;
  justify-content: center !important;
  align-items: center !important;
}

/* 溢出時從頂端開始捲動 */
.fc-viewer-card.fc-overflow,
.fc-study-card.fc-overflow,
fc-study-card.fc-overflow {
  justify-content: flex-start !important;
  align-items: stretch !important;
  padding-top: 28px !important;
  padding-bottom: 28px !important;
}
`;
  document.head.appendChild(s);
}


/*
   題庫：左右滑動換題
   - 左滑：下一題
   - 右滑：上一題
   - 只在題目內容區啟用
   - 判斷為水平滑動時 preventDefault()，避免整頁上下動
*/
function initSwipeGestures(){
  // 避免重複綁定事件
  if (window.__ntuvmSwipeGesturesInited) return;
  window.__ntuvmSwipeGesturesInited = true;

  let startX = 0;
  let startY = 0;
  let lock = null; // 'h' | 'v' | null
  let tracking = false;

  const MINSWIPEX = 70;
  const STARTLOCKDIST = 12;

  // 靠邊緣不換題，留給側欄手勢
  const EDGEGUARD = 26;

  function panelIsOpen(){
    return document.body.classList.contains('show-left-panel')
      || document.body.classList.contains('show-right-panel');
  }

  function inQuestionArea(target){
    if (!target) return false;
    // #qExplain 不算在內，詳解區用原生捲動
    return !!target.closest('#qText, #qImg, #qOpts, #question-images, #qNum');
  }

  function shouldIgnoreTarget(target){
    if (!target) return true;

    // 在詳解區就忽略手勢
    if (target.closest && target.closest('#qExplain')) return true;

    if (!inQuestionArea(target)) return true;
    if (target.closest('input, textarea, select')) return true;
    if (target.closest('#qList')) return true;
    if (target.closest('.drawer-backdrop')) return true;
    if (document.getElementById('cn-mask') || target.closest('#cn-mask')) return true;
    if (target.closest('.fc-screen') || target.closest('#fc-viewer-mask') || target.closest('.fc-viewer-mask')) return true;
    return false;
  }

  document.addEventListener('touchstart', (e)=>{
    if (panelIsOpen()){
      tracking = false;
      lock = null;
      return;
    }

    if (!e.touches || e.touches.length !== 1){
      tracking = false;
      lock = null;
      return;
    }

    const t = e.touches[0];

    // 邊緣留給側欄
    if (t.clientX < EDGEGUARD || t.clientX > window.innerWidth - EDGEGUARD){
      tracking = false;
      lock = null;
      return;
    }

    if (shouldIgnoreTarget(e.target)){
      tracking = false;
      lock = null;
      return;
    }

    startX = t.clientX;
    startY = t.clientY;
    lock = null;
    tracking = true;
  }, { passive: true, capture: true });

  document.addEventListener('touchmove', (e)=>{
    if (!tracking) return;
    if (!e.touches || e.touches.length !== 1) return;

    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    if (!lock){
      if (Math.abs(dx) < STARTLOCKDIST && Math.abs(dy) < STARTLOCKDIST) return;
      lock = (Math.abs(dx) > Math.abs(dy) * 1.2) ? 'h' : 'v';
    }

    // 垂直滑動交給原生捲動
    if (lock === 'v') return;

    // 水平滑動要換題，阻止 iOS 橡皮筋效果
    if (e.cancelable) e.preventDefault();
  }, { passive: false, capture: true });

  document.addEventListener('touchend', (e)=>{
    if (!tracking) return;
    tracking = false;

    if (panelIsOpen()){
      lock = null;
      return;
    }

    if (lock !== 'h'){
      lock = null;
      return;
    }

    if (!e.changedTouches || e.changedTouches.length !== 1){
      lock = null;
      return;
    }

    const t = e.changedTouches[0];
    const dx = t.clientX - startX;

    if (Math.abs(dx) < MINSWIPEX){
      lock = null;
      return;
    }

    const prevBtn = document.getElementById('prev');
    const nextBtn = document.getElementById('next');

    // dx < 0：左滑 => 下一題；dx > 0：右滑 => 上一題
    if (dx < 0){
      if (nextBtn && !nextBtn.disabled) nextBtn.click();
    } else {
      if (prevBtn && !prevBtn.disabled) prevBtn.click();
    }

    lock = null;
  }, { passive: true, capture: true });
}


/*
   字卡背卡（fcOpenStudy）：左右滑動換卡
   - 左滑：下一張（#fc-study-next）
   - 右滑：上一張（#fc-study-prev）
*/
(function initFlashcardSwipe() {
  let startX = 0;
  let startY = 0;
  let lock = null; // 'h' | 'v' | null
  let tracking = false;

  const MIN_SWIPE_X = 70;
  const START_LOCK_DIST = 12;
  const EDGE_GUARD = 26;

  function getStudyScreen() {
    return document.getElementById('fc-study-screen');
  }

  document.addEventListener('touchstart', (e) => {
    const screen = getStudyScreen();
    if (!screen) { tracking = false; lock = null; return; }

    if (!e.touches || e.touches.length !== 1) { tracking = false; lock = null; return; }

    const t = e.touches[0];
    if (t.clientX <= EDGE_GUARD || t.clientX >= (window.innerWidth - EDGE_GUARD)) {
      tracking = false; lock = null; return;
    }

    // 只在背卡畫面內
    if (!e.target || !e.target.closest('#fc-study-screen')) {
      tracking = false; lock = null; return;
    }

    startX = t.clientX;
    startY = t.clientY;
    lock = null;
    tracking = true;
  }, { passive: true, capture: true });

  document.addEventListener('touchmove', (e) => {
    if (!tracking) return;
    const screen = getStudyScreen();
    if (!screen) return;
    if (!e.touches || e.touches.length !== 1) return;

    const t = e.touches[0];
    const dx = t.clientX - startX;
    const dy = t.clientY - startY;

    if (!lock) {
      if (Math.abs(dx) < START_LOCK_DIST && Math.abs(dy) < START_LOCK_DIST) return;
      lock = (Math.abs(dx) > Math.abs(dy) * 1.2) ? 'h' : 'v';
    }

    // 水平滑動：阻止頁面跟著上下動
    if (lock === 'h') {
      if (e.cancelable) e.preventDefault();
    }
  }, { passive: false, capture: true });

  document.addEventListener('touchend', (e) => {
    if (!tracking) return;
    tracking = false;

    const screen = getStudyScreen();
    if (!screen) { lock = null; return; }
    if (lock !== 'h') { lock = null; return; }

    if (!e.changedTouches || e.changedTouches.length !== 1) { lock = null; return; }
    const t = e.changedTouches[0];
    const dx = t.clientX - startX;

    if (Math.abs(dx) < MIN_SWIPE_X) { lock = null; return; }

    const btnPrev = screen.querySelector('#fc-study-prev');
    const btnNext = screen.querySelector('#fc-study-next');

    if (dx < 0) {
      if (btnNext && !btnNext.disabled) btnNext.click();
    } else {
      if (btnPrev && !btnPrev.disabled) btnPrev.click();
    }

    lock = null;
  }, { passive: true, capture: true });
})();

/* 本考題完整觀念 */
(function () {
  const STORE_PREFIX = "ntuvm_concept_notes_v1:";
  const ANN_LS_PREFIX = "ntuvm_concept_ann_v1:";
  const STYLUS_PREF_KEY = "ntuvm_cn_stylus_only_v1";
  const ANN_DB = { name: "ntuvm-concept-ann-db", version: 1, store: "annotations" };
  const SVG_NS = "http://www.w3.org/2000/svg";
  const HL_COLORS = ["#fff176", "#b9f6ca", "#ffab91", "#81d4fa", "#e1bee7"];
  const PEN_COLORS = ["#ef4444", "#3b82f6", "#22c55e", "#f59e0b", "#ffffff", "#111111"];
  const PEN_WIDTHS = [{ label: "細", v: 1.8, dot: 5 }, { label: "中", v: 3.2, dot: 8 }, { label: "粗", v: 5.5, dot: 11 }];
  const MARKER_WIDTHS = [{ label: "細", v: 13, dot: 6 }, { label: "中", v: 19, dot: 9 }, { label: "粗", v: 26, dot: 12 }];

  let annDbPromise = null;
  let activeCleanup = null;
  let cleanupPrintFn = null;

  function isLikelyTablet() {
    try {
      const ua = navigator.userAgent || "";
      if (/iPad/i.test(ua)) return true;
      if (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) return true;
      if (/Android/i.test(ua) && !/Mobile/i.test(ua)) return true;
    } catch {}
    return false;
  }

  function loadStylusPref() {
    try {
      const v = localStorage.getItem(STYLUS_PREF_KEY);
      if (v === "1") return true;
      if (v === "0") return false;
    } catch {}
    return isLikelyTablet();
  }

  function saveStylusPref(val) {
    try { localStorage.setItem(STYLUS_PREF_KEY, val ? "1" : "0"); } catch {}
  }

  function isLightSurface(el) {
    try {
      const bg = getComputedStyle(el).backgroundColor || "";
      const m = bg.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/);
      if (!m) return true;
      const lum = 0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3]);
      return lum > 140;
    } catch { return true; }
  }

  function openAnnDB() {
    if (annDbPromise) return annDbPromise;
    annDbPromise = new Promise((resolve, reject) => {
      try {
        if (!("indexedDB" in window)) return reject(new Error("no indexedDB"));
        const req = indexedDB.open(ANN_DB.name, ANN_DB.version);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(ANN_DB.store)) {
            db.createObjectStore(ANN_DB.store, { keyPath: "key" });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error || new Error("openAnnDB failed"));
      } catch (e) { reject(e); }
    });
    return annDbPromise;
  }

  async function loadAnnotations(key) {
    try {
      const db = await openAnnDB();
      const rec = await new Promise((resolve, reject) => {
        const tx = db.transaction(ANN_DB.store, "readonly");
        const req = tx.objectStore(ANN_DB.store).get(String(key));
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      if (rec && typeof rec === "object") {
        return {
          highlights: Array.isArray(rec.highlights) ? rec.highlights : [],
          strokes: Array.isArray(rec.strokes) ? rec.strokes : []
        };
      }
    } catch {}
    try {
      const raw = localStorage.getItem(ANN_LS_PREFIX + key);
      if (raw) {
        const rec = JSON.parse(raw);
        return {
          highlights: Array.isArray(rec.highlights) ? rec.highlights : [],
          strokes: Array.isArray(rec.strokes) ? rec.strokes : []
        };
      }
    } catch {}
    return { highlights: [], strokes: [] };
  }

  async function saveAnnotations(key, data) {
    const payload = {
      key: String(key),
      highlights: Array.isArray(data.highlights) ? data.highlights : [],
      strokes: Array.isArray(data.strokes) ? data.strokes : [],
      updatedAt: Date.now()
    };
    try {
      const db = await openAnnDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(ANN_DB.store, "readwrite");
        tx.objectStore(ANN_DB.store).put(payload);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
      return;
    } catch {}
    try { localStorage.setItem(ANN_LS_PREFIX + key, JSON.stringify(payload)); } catch {}
  }

  function injectStyle() {
    if (document.getElementById("cn-style")) return;
    const st = document.createElement("style");
    st.id = "cn-style";
    st.textContent = `
      .cn-mask{position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px}
      .cn-card{position:relative;width:min(920px,100%);height:min(92vh,100%);display:flex;flex-direction:column;background:var(--card,#fff);color:var(--fg,#111);
        border:1px solid var(--border,#ddd);border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden}
      .cn-head{display:flex;align-items:center;gap:8px;padding:10px 16px;border-bottom:1px solid var(--border,#ddd);flex:0 0 auto}
      .cn-head-title{flex:1;min-width:0;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .cn-close{width:32px;height:32px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);cursor:pointer;font-size:16px;line-height:1}
      .cn-body{flex:1;overflow:auto;padding:8px 22px 88px;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;position:relative}
      .cn-empty{padding:40px 0;text-align:center;color:var(--muted,#888)}
      .cn-zoom-stage{position:relative;min-width:100%}
      .cn-doc{position:relative;font-size:15px;line-height:1.8;transform-origin:0 0;will-change:transform}
      .cn-doc h1,.cn-body > h1{font-size:21px;margin:12px 0 8px;white-space:nowrap;line-height:1.35;overflow:hidden}
      .cn-doc-actions{position:sticky;top:0;left:0;z-index:22;display:flex;flex-direction:column;gap:6px;margin:0 -6px 10px;padding:6px;
        background:var(--card,#fff);border-bottom:1px solid var(--border,#ddd);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
      .cn-action-row{display:flex;align-items:center;gap:5px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;padding-bottom:1px}
      .cn-action-row::-webkit-scrollbar{display:none}
      .cn-sep{width:1px;height:18px;background:var(--border,#ddd);flex:0 0 auto;margin:0 2px}
      .cn-tool-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:30px;padding:0 9px;border-radius:9999px;
        border:1px solid var(--border,#ddd);background:var(--pill,rgba(0,0,0,.05));color:var(--fg,#111);
        font-size:12px;font-weight:600;line-height:1;cursor:pointer;flex:0 0 auto;white-space:nowrap;
        transition:border-color .15s ease,color .15s ease,background .15s ease,transform .1s ease;user-select:none;-webkit-user-select:none}
      .cn-tool-btn.icon-only{width:30px;padding:0}
      .cn-tool-btn:hover{border-color:var(--accent,#2563eb);color:var(--accent,#2563eb)}
      .cn-tool-btn:active{transform:scale(.94)}
      .cn-tool-btn.active{background:var(--accent,#2563eb);border-color:var(--accent,#2563eb);color:#fff}
      .cn-tool-btn.stylus-on{border-color:var(--accent,#2563eb);color:var(--accent,#2563eb);background:rgba(37,99,235,.1)}
      .cn-tool-btn:disabled{opacity:.35;cursor:default;pointer-events:none}
      .cn-tool-btn svg{width:14px;height:14px;flex:0 0 auto}
      .cn-sub-bar{display:flex;align-items:center;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px 2px 1px;font-size:12px;color:var(--muted,#888)}
      .cn-sub-bar::-webkit-scrollbar{display:none}
      .cn-sub-bar.hidden{display:none}
      .cn-swatches{display:inline-flex;align-items:center;gap:6px;flex:0 0 auto}
      .cn-swatch{width:21px;height:21px;border-radius:9999px;border:2px solid var(--border,#999);padding:0;cursor:pointer;transition:transform .12s ease;flex:0 0 auto}
      .cn-swatch.active{border-color:var(--accent,#2563eb);transform:scale(1.16);box-shadow:0 0 0 2px var(--card,#fff) inset}
      .cn-widths{display:inline-flex;align-items:center;gap:4px;flex:0 0 auto}
      .cn-width-btn{width:26px;height:26px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);
        display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}
      .cn-width-btn.active{border-color:var(--accent,#2563eb);background:rgba(37,99,235,.12)}
      .cn-width-dot{border-radius:9999px;background:currentColor;display:block}
      .cn-snap-btn{padding:3px 8px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);font-size:11px;font-weight:600;cursor:pointer;flex:0 0 auto;white-space:nowrap}
      .cn-snap-btn.active{border-color:var(--accent,#2563eb);color:var(--accent,#2563eb);background:rgba(37,99,235,.1)}
      .cn-tool-btn,.cn-swatch,.cn-width-btn,.cn-snap-btn,.cn-close,.cn-toc-btn,.cn-confirm-cancel,.cn-confirm-ok,.cn-mark-del,.cn-doc .cn-toc a{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
      .cn-doc mark.cn-hl{color:#111;border-radius:3px;padding:0 1px;cursor:pointer;-webkit-box-decoration-break:clone;box-decoration-break:clone}
      .cn-hl-live-layer{position:absolute;inset:0;pointer-events:none;z-index:5}
      .cn-hl-live-rect{position:absolute;border-radius:3px;pointer-events:none;opacity:.45}
      .cn-doc.cn-light-surface .cn-hl-live-rect{opacity:.78;mix-blend-mode:multiply}
      .cn-doc.cn-hl-mode ::selection{background:var(--cn-hl-color,#fff176);color:#111}
      .cn-doc.cn-hl-mode.cn-hl-finger-drag{touch-action:none;user-select:none;-webkit-user-select:none}
      .cn-ink-svg{position:absolute;top:0;left:0;width:100%;height:100%;z-index:6;overflow:visible;pointer-events:none}
      .cn-doc.cn-light-surface .cn-ink-svg .cn-stroke-marker{mix-blend-mode:multiply}
      .cn-doc.cn-finger-draw{touch-action:none;user-select:none;-webkit-user-select:none}
      .cn-doc.cn-stylus-draw{cursor:crosshair}
      .cn-doc.cn-erasing{cursor:cell}
      .cn-eraser-ring{position:fixed;width:28px;height:28px;border-radius:9999px;border:2px solid var(--accent,#2563eb);
        background:rgba(37,99,235,.12);pointer-events:none;z-index:100005;transform:translate(-50%,-50%);display:none}
      .cn-sel-bar{position:absolute;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:26;
        display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9999px;border:1px solid var(--border,#ddd);
        background:var(--card,#fff);color:var(--fg,#111);box-shadow:0 6px 20px rgba(0,0,0,.28);
        backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);user-select:none;-webkit-user-select:none}
      .cn-sel-bar.hidden{display:none}
      .cn-sel-label{font-size:12px;font-weight:700;margin-right:2px;white-space:nowrap}
      .cn-mark-pop{position:fixed;z-index:100006;display:flex;align-items:center;gap:6px;padding:6px 10px;border-radius:9999px;
        border:1px solid var(--border,#ddd);background:var(--card,#fff);color:var(--fg,#111);
        box-shadow:0 8px 24px rgba(0,0,0,.32);transform:translate(-50%,-100%)}
      .cn-mark-pop.hidden{display:none}
      .cn-mark-del{padding:3px 8px;border-radius:9999px;border:1px solid #ef4444;background:transparent;color:#ef4444;font-size:11px;font-weight:700;cursor:pointer}
      .cn-confirm-mask{position:absolute;inset:0;z-index:100010;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:20px}
      .cn-confirm-mask.hidden{display:none}
      .cn-confirm-box{width:min(340px,100%);background:var(--card,#fff);color:var(--fg,#111);border:1px solid var(--border,#ddd);
        border-radius:16px;padding:18px;box-shadow:0 16px 40px rgba(0,0,0,.38)}
      .cn-confirm-title{font-size:16px;font-weight:700;margin:0 0 8px}
      .cn-confirm-msg{font-size:13px;line-height:1.55;color:var(--muted,#888);margin:0 0 16px}
      .cn-confirm-btns{display:flex;justify-content:flex-end;gap:8px}
      .cn-confirm-cancel{padding:6px 14px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);font-size:13px;font-weight:600;cursor:pointer}
      .cn-confirm-ok{padding:6px 14px;border-radius:9999px;border:1px solid #ef4444;background:#ef4444;color:#fff;font-size:13px;font-weight:600;cursor:pointer}
      .cn-doc h2{font-size:18px;margin:30px 0 8px;padding-bottom:6px;border-bottom:2px solid var(--accent,#2563eb)}
      .cn-doc h3{font-size:16px;margin:20px 0 6px;color:var(--accent,#2563eb)}
      .cn-doc p{margin:6px 0 10px}
      .cn-doc ul{margin:4px 0 10px;padding-left:22px}
      .cn-doc li{margin:3px 0}
      .cn-doc table{width:100%;border-collapse:collapse;margin:8px 0 14px;font-size:14px;line-height:1.55;display:block;overflow-x:auto}
      .cn-doc th,.cn-doc td{border:1px solid var(--border,#ddd);padding:6px 8px;vertical-align:top;text-align:left;min-width:72px}
      .cn-doc th{background:var(--pill,rgba(0,0,0,.05));font-weight:600;white-space:nowrap}
      .cn-doc .cn-formula{padding:8px 12px;border-left:3px solid var(--accent,#2563eb);background:var(--pill,rgba(0,0,0,.05));border-radius:6px;overflow-x:auto}
      .cn-doc .cn-toc{background:var(--pill,rgba(0,0,0,.05));border-radius:12px;padding:8px 14px;margin:6px 0 10px}
      .cn-doc .cn-toc ol{margin:0;padding-left:22px;columns:2;column-gap:24px}
      .cn-doc .cn-toc a{color:var(--fg,#111);text-decoration:none}
      .cn-doc .cn-toc a:hover{color:var(--accent,#2563eb)}
      .cn-toc-btn{position:absolute;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:25;
        padding:6px 11px;border-radius:9999px;border:1px solid var(--border,#ddd);
        background:var(--card,#fff);color:var(--fg,#111);font-size:12px;font-weight:600;line-height:1.2;
        box-shadow:0 4px 14px rgba(0,0,0,.22);cursor:pointer;opacity:.94;
        backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);
        transition:opacity .15s ease,transform .15s ease,border-color .15s ease,color .15s ease}
      .cn-toc-btn:hover{opacity:1;border-color:var(--accent,#2563eb);color:var(--accent,#2563eb)}
      .cn-toc-btn:active{transform:scale(.96)}
      .cn-toc-btn.hidden{display:none}
      #cn-print-root{display:none}
      @media (max-width:600px){
        .cn-mask{padding:0}.cn-card{height:100%;border-radius:0}.cn-body{padding:6px 14px 96px}.cn-doc .cn-toc ol{columns:1}
        .cn-toc-btn{left:12px;bottom:max(24px,calc(16px + env(safe-area-inset-bottom,0px)))}
        .cn-sel-bar{right:12px;bottom:max(24px,calc(16px + env(safe-area-inset-bottom,0px)))}
      }
      @media print{
        @page{size:A4;margin:12mm}
        body.cn-printing > *:not(#cn-print-root){display:none !important}
        body.cn-printing{background:var(--cn-print-bg,var(--card,#fff)) !important;color:var(--cn-print-fg,var(--fg,#111)) !important;margin:0 !important;padding:0 !important;
          -webkit-print-color-adjust:exact !important;print-color-adjust:exact !important}
        body.cn-printing #cn-print-root{display:block !important;background:var(--cn-print-bg,var(--card,#fff)) !important;color:var(--cn-print-fg,var(--fg,#111)) !important;
          padding:4mm;border-radius:4px;font-family:-apple-system,BlinkMacSystemFont,"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif;
          -webkit-print-color-adjust:exact !important;print-color-adjust:exact !important}
        body.cn-printing #cn-print-root *{-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important}
        body.cn-printing #cn-print-root .cn-doc{font-size:11pt;line-height:1.65;color:var(--cn-print-fg,var(--fg,#111))}
        body.cn-printing #cn-print-root .cn-doc h1{font-size:16pt;margin:0 0 10pt;white-space:normal;overflow:visible}
        body.cn-printing #cn-print-root .cn-doc h2{font-size:13.5pt;margin:18pt 0 6pt;padding-bottom:3pt;border-bottom:1.5pt solid var(--accent,#2563eb);break-after:avoid;page-break-after:avoid}
        body.cn-printing #cn-print-root .cn-doc h3{font-size:11.5pt;margin:12pt 0 4pt;color:var(--accent,#2563eb);break-after:avoid;page-break-after:avoid}
        body.cn-printing #cn-print-root .cn-doc p,body.cn-printing #cn-print-root .cn-doc li{orphans:3;widows:3}
        body.cn-printing #cn-print-root .cn-doc table{display:table;width:100%;border-collapse:collapse;font-size:9.5pt;line-height:1.45;margin:6pt 0 10pt;overflow:visible}
        body.cn-printing #cn-print-root .cn-doc tr{break-inside:avoid;page-break-inside:avoid}
        body.cn-printing #cn-print-root .cn-doc th,body.cn-printing #cn-print-root .cn-doc td{border:1px solid var(--border,#bbb);padding:4pt 6pt;min-width:0}
        body.cn-printing #cn-print-root .cn-doc th{background:var(--pill,rgba(0,0,0,.05)) !important;white-space:normal}
        body.cn-printing #cn-print-root .cn-doc .cn-formula{background:var(--pill,rgba(0,0,0,.05)) !important;border-left:3pt solid var(--accent,#2563eb);padding:6pt 10pt;break-inside:avoid}
        body.cn-printing #cn-print-root .cn-doc .cn-toc{background:var(--pill,rgba(0,0,0,.05)) !important;border:1px solid var(--border,#ddd);padding:8pt 12pt;border-radius:6pt}
        body.cn-printing #cn-print-root .cn-doc .cn-toc a{color:var(--cn-print-fg,var(--fg,#111));text-decoration:none}
        body.cn-printing #cn-print-root .cn-doc-actions,body.cn-printing #cn-print-root .cn-mark-pop,body.cn-printing #cn-print-root .cn-eraser-ring,body.cn-printing #cn-print-root .cn-confirm-mask,body.cn-printing #cn-print-root .cn-hl-live-layer{display:none !important}
        body.cn-printing #cn-print-root .cn-ink-svg{display:block !important;pointer-events:none !important}
      }
    `;
    document.head.appendChild(st);
  }

  function fitTitle(h1) {
    if (!h1) return;
    h1.style.fontSize = "";
    const maxW = h1.clientWidth;
    const textW = h1.scrollWidth;
    if (maxW > 0 && textW > maxW) {
      const base = parseFloat(getComputedStyle(h1).fontSize) || 21;
      let size = Math.max(11, Math.floor((base * (maxW / textW)) * 10) / 10);
      h1.style.fontSize = size + "px";
      while (h1.scrollWidth > h1.clientWidth && size > 11) {
        size = Math.round((size - 0.5) * 10) / 10;
        h1.style.fontSize = size + "px";
      }
    }
  }

  const INTERACTIVE_UI_SEL = ".cn-doc-actions, .cn-mark-pop, .cn-sel-bar, .cn-confirm-mask, .cn-toc a, button";

  function isInteractiveUiTarget(target) {
    if (!target) return false;
    const el = target.nodeType === 1 ? target : target.parentElement;
    return !!(el && el.closest && el.closest(INTERACTIVE_UI_SEL));
  }

  function bindPenSafeTap(el, handler) {
    if (!el) return;
    let penDown = null;
    let lastPenTapTs = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "pen") return;
      e.stopPropagation();
      penDown = { id: e.pointerId, x: e.clientX || 0, y: e.clientY || 0 };
    });
    el.addEventListener("pointerup", (e) => {
      if (e.pointerType !== "pen" || !penDown || e.pointerId !== penDown.id) return;
      const dx = (e.clientX || 0) - penDown.x;
      const dy = (e.clientY || 0) - penDown.y;
      penDown = null;
      if (dx * dx + dy * dy <= 24 * 24) {
        e.preventDefault();
        e.stopPropagation();
        lastPenTapTs = Date.now();
        if (!el.disabled) handler(e);
      }
    });
    el.addEventListener("pointercancel", () => { penDown = null; });
    el.addEventListener("click", (e) => {
      if (Date.now() - lastPenTapTs < 450) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (!el.disabled) handler(e);
    });
  }

  function isSkippedNode(node) {
    if (!node) return true;
    const el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && el.closest && el.closest(".cn-doc-actions, .cn-ink-svg, .cn-hl-live-layer, .cn-mark-pop, .cn-sel-bar, .cn-confirm-mask"));
  }

  function getDocTextNodes(docEl) {
    const nodes = [];
    const walker = document.createTreeWalker(docEl, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || !n.nodeValue.length) return NodeFilter.FILTER_REJECT;
        if (isSkippedNode(n)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    return nodes;
  }

  function buildTextIndex(docEl) {
    const nodes = getDocTextNodes(docEl);
    const spans = [];
    const nodeToSpan = new Map();
    let fullText = "";
    for (const n of nodes) {
      const start = fullText.length;
      fullText += n.nodeValue;
      const sp = { node: n, start, end: fullText.length };
      spans.push(sp);
      nodeToSpan.set(n, sp);
    }
    return { spans, nodeToSpan, fullText };
  }

  function getCaretBoundaryAtPoint(clientX, clientY) {
    if (typeof document.caretRangeFromPoint === "function") {
      try {
        const r = document.caretRangeFromPoint(clientX, clientY);
        if (r && r.startContainer) return { node: r.startContainer, offset: r.startOffset };
      } catch {}
    }
    if (typeof document.caretPositionFromPoint === "function") {
      try {
        const pos = document.caretPositionFromPoint(clientX, clientY);
        if (pos && pos.offsetNode) return { node: pos.offsetNode, offset: pos.offset };
      } catch {}
    }
    return null;
  }

  function getDocCharOffsetAtPoint(docEl, textIndex, clientX, clientY) {
    if (!textIndex || !textIndex.spans.length) return -1;
    const pt = getCaretBoundaryAtPoint(clientX, clientY);
    if (!pt || !pt.node || !docEl.contains(pt.node) || isSkippedNode(pt.node)) return -1;
    const direct = textIndex.nodeToSpan.get(pt.node);
    if (direct) {
      return direct.start + Math.max(0, Math.min(pt.node.nodeValue.length, pt.offset));
    }
    const resolved = resolveBoundaryPoint(pt.node, pt.offset);
    if (resolved && resolved.node) {
      const sp = textIndex.nodeToSpan.get(resolved.node);
      if (sp) return sp.start + Math.max(0, Math.min(resolved.node.nodeValue.length, resolved.offset));
    }
    return -1;
  }

  function createRangeFromOffsets(textIndex, start, end) {
    if (!textIndex || !(end > start) || typeof document.createRange !== "function") return null;
    let sNode = null, sOff = 0, eNode = null, eOff = 0;
    for (const sp of textIndex.spans) {
      if (!sNode && start < sp.end) {
        sNode = sp.node;
        sOff = Math.max(0, start - sp.start);
      }
      if (end <= sp.end) {
        eNode = sp.node;
        eOff = Math.max(0, end - sp.start);
        break;
      }
    }
    if (!sNode || !eNode) return null;
    try {
      const r = document.createRange();
      r.setStart(sNode, sOff);
      r.setEnd(eNode, eOff);
      return r;
    } catch { return null; }
  }

  function getDocCharCellAtPoint(docEl, textIndex, clientX, clientY) {
    const total = textIndex && textIndex.fullText ? textIndex.fullText.length : 0;
    if (!total) return -1;
    const off = getDocCharOffsetAtPoint(docEl, textIndex, clientX, clientY);
    if (off < 0) return -1;
    const candidates = [];
    if (off > 0) candidates.push(off - 1);
    if (off < total) candidates.push(off);
    let bestHit = -1;
    let bestHitDist = Infinity;
    let bestNear = -1;
    let bestNearDist = Infinity;
    for (const idx of candidates) {
      const r = createRangeFromOffsets(textIndex, idx, idx + 1);
      if (!r) continue;
      let rc = null;
      try {
        if (typeof r.getBoundingClientRect === "function") rc = r.getBoundingClientRect();
        else if (typeof r.getClientRects === "function") rc = r.getClientRects()[0] || null;
      } catch {}
      if (!rc || !(rc.width > 0 && rc.height > 0)) continue;
      const cx = (rc.left + rc.right) / 2;
      const cy = (rc.top + rc.bottom) / 2;
      const dx = clientX < rc.left ? rc.left - clientX : (clientX > rc.right ? clientX - rc.right : 0);
      const dy = clientY < rc.top ? rc.top - clientY : (clientY > rc.bottom ? clientY - rc.bottom : 0);
      if (dx <= 2 && dy <= 4) {
        const centerDist = Math.abs(clientX - cx) + Math.abs(clientY - cy) * 0.5;
        if (centerDist < bestHitDist) {
          bestHitDist = centerDist;
          bestHit = idx;
        }
      } else {
        const edgeDist = Math.hypot(dx, dy);
        if (edgeDist < bestNearDist) {
          bestNearDist = edgeDist;
          bestNear = idx;
        }
      }
    }
    if (bestHit >= 0) return bestHit;
    if (bestNear >= 0 && bestNearDist <= 14) return bestNear;
    return Math.min(off, total - 1);
  }

  function resolveBoundaryPoint(container, offset) {
    if (container && container.nodeType === 3) return { node: container, offset };
    if (!container || !container.childNodes) return null;
    const children = container.childNodes;
    if (offset < children.length) {
      const walker = document.createTreeWalker(children[offset], NodeFilter.SHOW_TEXT, null);
      const first = walker.nextNode();
      if (first) return { node: first, offset: 0 };
    }
    return { node: container, offset };
  }

  function getRangeOffsets(docEl, range) {
    if (!range || range.collapsed) return { start: -1, end: -1, quote: "" };
    const nodes = getDocTextNodes(docEl);
    if (!nodes.length) return { start: -1, end: -1, quote: "" };

    let start = -1;
    let end = -1;
    let quote = "";
    let pos = 0;

    if (typeof range.intersectsNode === "function") {
      for (const n of nodes) {
        const len = n.nodeValue.length;
        let hit = false;
        try { hit = range.intersectsNode(n); } catch {}
        if (hit) {
          const localStart = n === range.startContainer ? Math.max(0, Math.min(len, range.startOffset)) : 0;
          const localEnd = n === range.endContainer ? Math.max(0, Math.min(len, range.endOffset)) : len;
          if (localEnd > localStart) {
            if (start < 0) start = pos + localStart;
            end = pos + localEnd;
            quote += n.nodeValue.slice(localStart, localEnd);
          }
        }
        pos += len;
      }
      if (start >= 0 && end > start) return { start, end, quote };
    }

    // Fallback when intersectsNode is unavailable or boundaries are element nodes
    const sPt = resolveBoundaryPoint(range.startContainer, range.startOffset);
    const ePt = resolveBoundaryPoint(range.endContainer, range.endOffset);
    pos = 0;
    start = -1;
    end = -1;
    quote = "";
    let inside = false;
    for (const n of nodes) {
      const len = n.nodeValue.length;
      if (!inside && sPt && n === sPt.node) inside = true;
      if (inside) {
        const localStart = sPt && n === sPt.node ? sPt.offset : 0;
        const localEnd = ePt && n === ePt.node ? ePt.offset : len;
        if (localEnd > localStart) {
          if (start < 0) start = pos + localStart;
          end = pos + localEnd;
          quote += n.nodeValue.slice(localStart, localEnd);
        }
        if (ePt && n === ePt.node) break;
      }
      pos += len;
    }
    if (start >= 0 && end > start) return { start, end, quote };

    // Final fallback: match selected quote text directly in document text
    const rawQuote = range.toString();
    if (rawQuote && rawQuote.trim()) {
      const full = nodes.map((n) => n.nodeValue).join("");
      const idx = full.indexOf(rawQuote);
      if (idx >= 0) return { start: idx, end: idx + rawQuote.length, quote: rawQuote };
    }
    return { start: -1, end: -1, quote: "" };
  }

  function applyHighlightDom(docEl, hl) {
    const nodes = getDocTextNodes(docEl);
    let fullText = "";
    const spans = [];
    for (const n of nodes) {
      const s = fullText.length;
      fullText += n.nodeValue;
      spans.push({ node: n, start: s, end: fullText.length });
    }
    let start = hl.start;
    let end = hl.end;
    if (hl.quote && fullText.slice(start, end) !== hl.quote) {
      const idx = fullText.indexOf(hl.quote);
      if (idx < 0) return false;
      start = idx;
      end = idx + hl.quote.length;
    }
    if (!(end > start)) return false;

    const slices = [];
    for (const sp of spans) {
      if (sp.end <= start || sp.start >= end) continue;
      slices.push({
        node: sp.node,
        localStart: Math.max(0, start - sp.start),
        localEnd: Math.min(sp.node.nodeValue.length, end - sp.start)
      });
    }
    for (let i = slices.length - 1; i >= 0; i--) {
      const sl = slices[i];
      let target = sl.node;
      if (sl.localEnd < target.nodeValue.length) target.splitText(sl.localEnd);
      if (sl.localStart > 0) target = target.splitText(sl.localStart);
      const parent = target.parentElement;
      if (parent && parent.classList.contains("cn-hl")) {
        parent.style.background = hl.color;
        parent.dataset.hlId = hl.id;
      } else {
        const mark = document.createElement("mark");
        mark.className = "cn-hl";
        mark.dataset.hlId = hl.id;
        mark.style.background = hl.color;
        target.parentNode.insertBefore(mark, target);
        mark.appendChild(target);
      }
    }
    return true;
  }

  function removeHighlightDom(docEl, hlId) {
    const marks = docEl.querySelectorAll(`mark.cn-hl[data-hl-id="${hlId}"]`);
    marks.forEach((m) => {
      const parent = m.parentNode;
      if (!parent) return;
      while (m.firstChild) parent.insertBefore(m.firstChild, m);
      parent.removeChild(m);
      if (typeof parent.normalize === "function") parent.normalize();
    });
  }

  function recolorHighlightDom(docEl, hlId, color) {
    docEl.querySelectorAll(`mark.cn-hl[data-hl-id="${hlId}"]`).forEach((m) => {
      m.style.background = color;
    });
  }

  function getDocZoom(docEl) {
    const z = docEl && docEl.__cnZoom;
    return (typeof z === "number" && z > 0) ? z : 1;
  }

  function getAnchorMetrics(docEl, anchorId) {
    const z = getDocZoom(docEl);
    const docRect = docEl.getBoundingClientRect();
    if (anchorId && anchorId !== "__root__") {
      const sec = docEl.querySelector(`section[id="${CSS.escape ? CSS.escape(anchorId) : anchorId}"]`);
      if (sec) {
        const r = sec.getBoundingClientRect();
        return {
          top: (r.top - docRect.top) / z,
          left: (r.left - docRect.left) / z,
          width: Math.max(1, r.width / z)
        };
      }
    }
    return { top: 0, left: 0, width: Math.max(1, docRect.width / z) };
  }

  function findAnchorForY(docEl, docY) {
    const z = getDocZoom(docEl);
    const docRect = docEl.getBoundingClientRect();
    const sections = docEl.querySelectorAll("section[id]");
    for (const sec of sections) {
      const r = sec.getBoundingClientRect();
      const top = (r.top - docRect.top) / z;
      const bottom = (r.bottom - docRect.top) / z;
      if (docY >= top - 8 && docY <= bottom + 8) {
        return { anchorId: sec.id, top, left: (r.left - docRect.left) / z, width: Math.max(1, r.width / z) };
      }
    }
    return { anchorId: "__root__", top: 0, left: 0, width: Math.max(1, docRect.width / z) };
  }

  function strokeToDocPoints(st, docEl) {
    const pts = st.points || [];
    if (!st.anchorId) return pts;
    const m = getAnchorMetrics(docEl, st.anchorId);
    const scaleX = st.anchorW > 0 ? m.width / st.anchorW : 1;
    return pts.map(([x, y]) => [
      Math.round((m.left + x * scaleX) * 10) / 10,
      Math.round((m.top + y) * 10) / 10
    ]);
  }

  function pointsToPath(pts) {
    if (!pts || !pts.length) return "";
    if (pts.length === 1) {
      const [x, y] = pts[0];
      return `M ${x} ${y} L ${+(x + 0.1).toFixed(1)} ${+(y + 0.1).toFixed(1)}`;
    }
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = +((pts[i][0] + pts[i + 1][0]) / 2).toFixed(1);
      const my = +((pts[i][1] + pts[i + 1][1]) / 2).toFixed(1);
      d += ` Q ${pts[i][0]} ${pts[i][1]} ${mx} ${my}`;
    }
    const last = pts[pts.length - 1];
    d += ` L ${last[0]} ${last[1]}`;
    return d;
  }

  function createStrokePath(st, docEl) {
    const p = document.createElementNS(SVG_NS, "path");
    p.dataset.strokeId = st.id;
    if (st.tool === "marker") p.setAttribute("class", "cn-stroke-marker");
    p.setAttribute("d", pointsToPath(strokeToDocPoints(st, docEl)));
    p.setAttribute("fill", "none");
    p.setAttribute("stroke", st.color);
    p.setAttribute("stroke-width", String(st.width));
    p.setAttribute("stroke-linecap", "round");
    p.setAttribute("stroke-linejoin", "round");
    if (st.opacity != null && st.opacity < 1) p.setAttribute("stroke-opacity", String(st.opacity));
    return p;
  }

  function maybeSnapStraightLine(pts) {
    if (!pts || pts.length < 3) return pts;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, sumY = 0;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      sumY += y;
    }
    const dx = maxX - minX;
    const dy = maxY - minY;
    if (dx >= 24 && dy <= Math.max(14, dx * 0.2)) {
      const avgY = Math.round((sumY / pts.length) * 10) / 10;
      const startX = pts[0][0] <= pts[pts.length - 1][0] ? minX : maxX;
      const endX = startX === minX ? maxX : minX;
      return [[startX, avgY], [endX, avgY]];
    }
    return pts;
  }

  function distToSegmentSq(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    let t = lenSq > 0 ? ((px - x1) * dx + (py - y1) * dy) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return (px - cx) * (px - cx) + (py - cy) * (py - cy);
  }

  function strokeHitsPoint(st, docEl, x, y, radius) {
    const pts = strokeToDocPoints(st, docEl);
    const r = radius + (st.width || 2) / 2;
    const rSq = r * r;
    if (!pts.length) return false;
    if (pts.length === 1) {
      const dx = x - pts[0][0], dy = y - pts[0][1];
      return dx * dx + dy * dy <= rSq;
    }
    for (let i = 1; i < pts.length; i++) {
      if (distToSegmentSq(x, y, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]) <= rSq) return true;
    }
    return false;
  }

  function exportPdf(body, sc, card, rerenderFn) {
    if (cleanupPrintFn) cleanupPrintFn();
    if (typeof rerenderFn === "function") rerenderFn();
    const docEl = body.querySelector(".cn-doc") || body;
    const clone = docEl.cloneNode(true);
    clone.style.transform = "";
    clone.style.width = "";
    clone.classList.remove("cn-finger-draw", "cn-stylus-draw", "cn-erasing", "cn-hl-mode", "cn-hl-finger-drag");
    clone.querySelectorAll(".cn-doc-actions, .cn-mark-pop, .cn-eraser-ring, .cn-confirm-mask, .cn-hl-live-layer").forEach((el) => el.remove());
    if (!clone.querySelector("h1")) {
      const topH1 = body.querySelector("h1");
      if (topH1) clone.insertBefore(topH1.cloneNode(true), clone.firstChild);
    }
    const h1Clone = clone.querySelector("h1");
    if (h1Clone) h1Clone.style.fontSize = "";

    const oldRoot = document.getElementById("cn-print-root");
    if (oldRoot) oldRoot.remove();
    const printRoot = document.createElement("div");
    printRoot.id = "cn-print-root";
    printRoot.appendChild(clone);
    document.body.appendChild(printRoot);

    const cs = getComputedStyle(card || body);
    document.documentElement.style.setProperty("--cn-print-bg", cs.backgroundColor || "#ffffff");
    document.documentElement.style.setProperty("--cn-print-fg", cs.color || "#111111");

    const prevTitle = document.title;
    document.title = `${sc.year}年${sc.roundLabel}_${sc.subj}_完整觀念`;
    document.body.classList.add("cn-printing");

    let cleaned = false;
    const mql = typeof window.matchMedia === "function" ? window.matchMedia("print") : null;
    const onMediaChange = (e) => { if (!e.matches) cleanup(); };
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove("cn-printing");
      document.documentElement.style.removeProperty("--cn-print-bg");
      document.documentElement.style.removeProperty("--cn-print-fg");
      printRoot.remove();
      document.title = prevTitle;
      window.removeEventListener("afterprint", cleanup);
      if (mql) {
        if (typeof mql.removeEventListener === "function") mql.removeEventListener("change", onMediaChange);
        else if (typeof mql.removeListener === "function") mql.removeListener(onMediaChange);
      }
      if (cleanupPrintFn === cleanup) cleanupPrintFn = null;
    };
    cleanupPrintFn = cleanup;
    window.addEventListener("afterprint", cleanup, { once: true });
    if (mql) {
      if (typeof mql.addEventListener === "function") mql.addEventListener("change", onMediaChange);
      else if (typeof mql.addListener === "function") mql.addListener(onMediaChange);
    }

    try {
      window.print();
    } catch {
      cleanup();
    }
  }

  function currentScope() {
    const ys = document.getElementById("yearSel");
    const rs = document.getElementById("roundSel");
    const ss = document.getElementById("subjectSel");
    const year = String((ys && ys.value) || "").trim();
    const roundLabel = String((rs && rs.value) || "").trim();
    const subj = String((ss && ss.value) || "").trim();
    const r = roundLabel === "第一次" ? "1" : "2";
    const p = subjectPrefix(subj);
    return { year, roundLabel, subj, key: `${p}${year}_${r}` };
  }

  async function loadNotes(key) {
    const url = pathJoin(CONFIG.basePath, "觀念", `${key}.html`);
    try {
      const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const html = await res.text();
        try { localStorage.setItem(STORE_PREFIX + key, html); } catch {}
        return html;
      }
      if (res.status === 404) {
        try { localStorage.removeItem(STORE_PREFIX + key); } catch {}
        return "";
      }
    } catch {}
    if (typeof window.matchOfflineCacheResponse === "function") {
      try {
        const offRes = await window.matchOfflineCacheResponse(url);
        if (offRes && offRes.ok) return await offRes.text();
      } catch {}
    }
    try { return localStorage.getItem(STORE_PREFIX + key) || ""; } catch { return ""; }
  }

  function close() {
    if (cleanupPrintFn) cleanupPrintFn();
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    const m = document.getElementById("cn-mask");
    if (m) m.remove();
    document.removeEventListener("keydown", onKey);
  }
  function onKey(e) { if (e.key === "Escape") close(); }

  async function open() {
    if (document.getElementById("cn-mask")) return;
    document.body.classList.remove("show-left-panel", "show-right-panel");
    const drawerBd = document.querySelector(".drawer-backdrop");
    if (drawerBd) { drawerBd.classList.remove("show"); drawerBd.style.display = "none"; }
    injectStyle();
    const sc = currentScope();
    const mask = document.createElement("div");
    mask.id = "cn-mask";
    mask.className = "cn-mask";
    mask.innerHTML = `
      <div class="cn-card" role="dialog" aria-modal="true">
        <div class="cn-head">
          <div class="cn-head-title"></div>
          <button type="button" class="cn-close" aria-label="關閉">✕</button>
        </div>
        <div class="cn-body"><div class="cn-empty">載入中…</div></div>
        <button type="button" class="cn-toc-btn hidden" aria-label="回到目錄">回目錄</button>
        <div class="cn-sel-bar hidden" role="toolbar" aria-label="畫重點色盤"></div>
        <div class="cn-mark-pop hidden" role="toolbar" aria-label="編輯重點"></div>
        <div class="cn-eraser-ring"></div>
        <div class="cn-confirm-mask hidden" role="alertdialog" aria-modal="true" aria-label="確認清除">
          <div class="cn-confirm-box">
            <div class="cn-confirm-title">清除所有筆跡？</div>
            <p class="cn-confirm-msg">確定要清除這份考卷的所有畫重點與手寫筆跡嗎？清除後仍可按「復原」救回。</p>
            <div class="cn-confirm-btns">
              <button type="button" class="cn-confirm-cancel">取消</button>
              <button type="button" class="cn-confirm-ok">確定清除</button>
            </div>
          </div>
        </div>
      </div>`;
    const card = mask.querySelector(".cn-card");
    mask.querySelector(".cn-head-title").textContent = `${sc.year} 年${sc.roundLabel}・${sc.subj}・完整觀念`;
    bindPenSafeTap(mask.querySelector(".cn-close"), close);
    mask.addEventListener("click", (e) => { if (e.target === mask) close(); });
    document.addEventListener("keydown", onKey);
    document.body.appendChild(mask);

    const body = mask.querySelector(".cn-body");
    const tocBtn = mask.querySelector(".cn-toc-btn");
    const selBar = mask.querySelector(".cn-sel-bar");
    const markPop = mask.querySelector(".cn-mark-pop");
    const eraserRing = mask.querySelector(".cn-eraser-ring");
    const confirmMask = mask.querySelector(".cn-confirm-mask");
    const confirmCancel = mask.querySelector(".cn-confirm-cancel");
    const confirmOk = mask.querySelector(".cn-confirm-ok");

    bindPenSafeTap(tocBtn, () => {
      const toc = body.querySelector(".cn-toc");
      if (toc) {
        const top = Math.max(0, body.scrollTop + toc.getBoundingClientRect().top - body.getBoundingClientRect().top - 8);
        body.scrollTo({ top, behavior: "smooth" });
      } else {
        body.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    const html = await loadNotes(sc.key);
    if (!document.body.contains(mask)) return;
    if (!html) {
      body.innerHTML = `<div class="cn-empty">這份考卷的完整觀念尚未建立</div>`;
      return;
    }
    body.innerHTML = html;

    const docEl = body.querySelector(".cn-doc") || body;
    if (!docEl.classList.contains("cn-doc")) docEl.classList.add("cn-doc");
    docEl.classList.toggle("cn-light-surface", isLightSurface(card));
    const h1 = docEl.querySelector("h1");

    const actions = document.createElement("div");
    actions.className = "cn-doc-actions";
    actions.innerHTML = `
      <div class="cn-action-row">
        <button type="button" class="cn-tool-btn cn-pdf-btn" title="下載 PDF" aria-label="下載 PDF"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg><span>PDF</span></button>
        <span class="cn-sep"></span>
        <button type="button" class="cn-tool-btn" data-tool="highlight" title="反白文字直接畫重點"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l-6 6v3h9l3-3"/><path d="M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg><span>畫重點</span></button>
        <button type="button" class="cn-tool-btn" data-tool="marker" title="螢光畫筆（支援直線吸附）"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 3l3 3-11 11-4 1 1-4z"/><line x1="3" y1="21" x2="21" y2="21"/></svg><span>螢光筆</span></button>
        <button type="button" class="cn-tool-btn" data-tool="pen" title="手寫筆"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/></svg><span>手寫</span></button>
        <button type="button" class="cn-tool-btn" data-tool="eraser" title="橡皮擦"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20H7L3 16c-.8-.8-.8-2 0-2.8L13.4 2.8c.8-.8 2-.8 2.8 0L21 7.6c.8.8.8 2 0 2.8L12 19.4"/></svg><span>橡皮擦</span></button>
        <span class="cn-sep"></span>
        <button type="button" class="cn-tool-btn icon-only" data-act="undo" title="復原" aria-label="復原" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"/><path d="M20 20v-7a4 4 0 0 0-4-4H4"/></svg></button>
        <button type="button" class="cn-tool-btn icon-only" data-act="redo" title="重做" aria-label="重做" disabled><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 14 20 9 15 4"/><path d="M4 20v-7a4 4 0 0 1 4-4h12"/></svg></button>
        <button type="button" class="cn-tool-btn" data-act="stylus" title="開啟時僅觸控筆寫字、手指永遠可捲動"></button>
        <span class="cn-sep"></span>
        <button type="button" class="cn-tool-btn icon-only" data-act="zoom-out" title="縮小" aria-label="縮小">−</button>
        <button type="button" class="cn-tool-btn" data-act="zoom-reset" title="重設縮放比例" aria-label="重設縮放比例">100%</button>
        <button type="button" class="cn-tool-btn icon-only" data-act="zoom-in" title="放大" aria-label="放大">+</button>
        <span class="cn-sep"></span>
        <button type="button" class="cn-tool-btn icon-only" data-act="clear" title="清除所有筆跡與畫重點" aria-label="清除所有筆跡與畫重點"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg></button>
      </div>
      <div class="cn-sub-bar hidden">
        <div class="cn-swatches"></div>
        <div class="cn-widths"></div>
        <button type="button" class="cn-snap-btn hidden">直線吸附</button>
      </div>`;

    const zoomStage = document.createElement("div");
    zoomStage.className = "cn-zoom-stage";
    if (docEl !== body) {
      if (h1 && h1.parentNode) body.insertBefore(h1, docEl);
      body.insertBefore(actions, docEl);
      body.insertBefore(zoomStage, docEl);
      zoomStage.appendChild(docEl);
    } else {
      if (h1) h1.insertAdjacentElement("afterend", actions);
      else docEl.insertBefore(actions, docEl.firstChild);
    }
    docEl.__cnZoom = 1;

    const hlLiveLayer = document.createElement("div");
    hlLiveLayer.className = "cn-hl-live-layer";
    docEl.appendChild(hlLiveLayer);

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "cn-ink-svg");
    docEl.appendChild(svg);

    const ann = await loadAnnotations(sc.key);
    if (!document.body.contains(mask)) return;

    const undoStack = [];
    const redoStack = [];

    function syncSvgSize() {
      const w = Math.max(1, docEl.scrollWidth);
      const h = Math.max(1, docEl.scrollHeight);
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.style.width = w + "px";
      svg.style.height = h + "px";
    }

    function rerenderAllStrokes() {
      syncSvgSize();
      svg.innerHTML = "";
      ann.strokes.forEach((st) => svg.appendChild(createStrokePath(st, docEl)));
    }

    ann.highlights.forEach((hl) => applyHighlightDom(docEl, hl));
    rerenderAllStrokes();

    let tool = "none";
    let lastDrawTool = "pen";
    let stylusOnly = loadStylusPref();
    let userForcedFinger = false;
    let hlColor = HL_COLORS[0];
    let markerColor = HL_COLORS[0];
    let penColor = PEN_COLORS[0];
    let penWidth = PEN_WIDTHS[1].v;
    let markerWidth = MARKER_WIDTHS[1].v;
    let straightSnap = true;
    let savedRange = null;
    let autoHlTimer = null;
    let isPointerDownForSelection = false;

    const subBar = actions.querySelector(".cn-sub-bar");
    const swatchesEl = actions.querySelector(".cn-swatches");
    const widthsEl = actions.querySelector(".cn-widths");
    const snapBtn = actions.querySelector(".cn-snap-btn");
    const undoBtn = actions.querySelector('[data-act="undo"]');
    const redoBtn = actions.querySelector('[data-act="redo"]');
    const stylusBtn = actions.querySelector('[data-act="stylus"]');

    function refreshHistoryBtns() {
      undoBtn.disabled = undoStack.length === 0;
      redoBtn.disabled = redoStack.length === 0;
    }

    function refreshStylusUI() {
      stylusBtn.textContent = stylusOnly ? "僅筆寫" : "手可寫";
      stylusBtn.classList.toggle("stylus-on", stylusOnly);
      const isDraw = tool === "pen" || tool === "marker" || tool === "eraser";
      docEl.classList.toggle("cn-finger-draw", isDraw && !stylusOnly);
      docEl.classList.toggle("cn-stylus-draw", (tool === "pen" || tool === "marker") && stylusOnly);
      docEl.classList.toggle("cn-erasing", tool === "eraser");
      docEl.classList.toggle("cn-hl-mode", tool === "highlight");
      docEl.classList.toggle("cn-hl-finger-drag", tool === "highlight" && !stylusOnly);
      if (docEl.style && typeof docEl.style.setProperty === "function") {
        docEl.style.setProperty("--cn-hl-color", hlColor);
      }
    }

    function persist() {
      saveAnnotations(sc.key, ann);
      refreshHistoryBtns();
    }

    function pushAction(cmd) {
      undoStack.push(cmd);
      if (undoStack.length > 80) undoStack.shift();
      redoStack.length = 0;
      persist();
    }

    function hideMarkPop() {
      markPop.classList.add("hidden");
    }

    function renderSubBar() {
      if (tool === "none" || tool === "eraser") {
        subBar.classList.add("hidden");
        return;
      }
      subBar.classList.remove("hidden");
      swatchesEl.innerHTML = "";
      widthsEl.innerHTML = "";
      snapBtn.classList.toggle("hidden", tool !== "marker");
      snapBtn.classList.toggle("active", straightSnap);

      if (tool === "highlight" || tool === "marker") {
        const cur = tool === "highlight" ? hlColor : markerColor;
        HL_COLORS.forEach((c) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "cn-swatch" + (cur === c ? " active" : "");
          b.style.background = c;
          bindPenSafeTap(b, () => {
            if (tool === "highlight") {
              hlColor = c;
              if (docEl.style && typeof docEl.style.setProperty === "function") docEl.style.setProperty("--cn-hl-color", hlColor);
            } else markerColor = c;
            renderSubBar();
          });
          swatchesEl.appendChild(b);
        });
        if (tool === "marker") {
          MARKER_WIDTHS.forEach((w) => {
            const b = document.createElement("button");
            b.type = "button";
            b.className = "cn-width-btn" + (markerWidth === w.v ? " active" : "");
            b.title = w.label;
            b.innerHTML = `<span class="cn-width-dot" style="width:${w.dot}px;height:${w.dot}px"></span>`;
            bindPenSafeTap(b, () => { markerWidth = w.v; renderSubBar(); });
            widthsEl.appendChild(b);
          });
        }
      } else if (tool === "pen") {
        PEN_COLORS.forEach((c) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "cn-swatch" + (penColor === c ? " active" : "");
          b.style.background = c;
          bindPenSafeTap(b, () => { penColor = c; renderSubBar(); });
          swatchesEl.appendChild(b);
        });
        PEN_WIDTHS.forEach((w) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "cn-width-btn" + (penWidth === w.v ? " active" : "");
          b.title = w.label;
          b.innerHTML = `<span class="cn-width-dot" style="width:${w.dot}px;height:${w.dot}px"></span>`;
          bindPenSafeTap(b, () => { penWidth = w.v; renderSubBar(); });
          widthsEl.appendChild(b);
        });
      }
    }

    function setTool(next) {
      hideMarkPop();
      clearTimeout(autoHlTimer);
      hlLiveLayer.innerHTML = "";
      tool = tool === next ? "none" : next;
      if (tool === "pen" || tool === "marker") lastDrawTool = tool;
      actions.querySelectorAll("[data-tool]").forEach((b) => {
        b.classList.toggle("active", b.dataset.tool === tool);
      });
      if (tool !== "none") {
        selBar.classList.add("hidden");
        savedRange = null;
      }
      refreshStylusUI();
      renderSubBar();
      syncSvgSize();
    }

    refreshStylusUI();

    bindPenSafeTap(snapBtn, () => {
      straightSnap = !straightSnap;
      snapBtn.classList.toggle("active", straightSnap);
    });

    bindPenSafeTap(stylusBtn, () => {
      stylusOnly = !stylusOnly;
      userForcedFinger = !stylusOnly;
      saveStylusPref(stylusOnly);
      refreshStylusUI();
    });

    function commitHighlightOffsets(start, end, quote, color) {
      if (start < 0 || end <= start || !quote || !quote.trim()) return false;
      const hl = {
        id: "hl_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        start,
        end,
        color,
        quote
      };
      if (applyHighlightDom(docEl, hl)) {
        ann.highlights.push(hl);
        pushAction({ type: "add-hl", hl });
      }
      try {
        const s = window.getSelection();
        if (s) s.removeAllRanges();
      } catch {}
      savedRange = null;
      selBar.classList.add("hidden");
      return true;
    }

    function commitHighlightRange(range, color) {
      if (!range || range.collapsed) return false;
      const { start, end, quote } = getRangeOffsets(docEl, range);
      return commitHighlightOffsets(start, end, quote, color);
    }

    function commitActiveSelectionIfAny() {
      const sel = window.getSelection();
      const r = (sel && !sel.isCollapsed && sel.rangeCount) ? sel.getRangeAt(0) : savedRange;
      if (!r || r.collapsed) return false;
      if (!docEl.contains(r.startContainer) || !docEl.contains(r.endContainer)) return false;
      if (isSkippedNode(r.startContainer) || isSkippedNode(r.endContainer)) return false;
      return commitHighlightRange(r, hlColor);
    }

    function scheduleAutoHighlight(delayMs) {
      clearTimeout(autoHlTimer);
      autoHlTimer = setTimeout(() => {
        if (tool === "highlight" && !isPointerDownForSelection && hlDragPointerId === null) {
          commitActiveSelectionIfAny();
        }
      }, delayMs);
    }

    function buildSelBar() {
      selBar.innerHTML = `<span class="cn-sel-label">畫重點</span>`;
      HL_COLORS.forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cn-swatch";
        b.style.background = c;
        b.setAttribute("aria-label", "套用螢光筆");
        let lastApplyTs = 0;
        const apply = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const now = Date.now();
          if (now - lastApplyTs < 300) return;
          lastApplyTs = now;
          const sel = window.getSelection();
          const r = (sel && !sel.isCollapsed && sel.rangeCount) ? sel.getRangeAt(0) : savedRange;
          hlColor = c;
          if (docEl.style && typeof docEl.style.setProperty === "function") docEl.style.setProperty("--cn-hl-color", hlColor);
          commitHighlightRange(r, c);
        };
        b.addEventListener("pointerdown", apply);
        b.addEventListener("touchstart", apply, { passive: false });
        selBar.appendChild(b);
      });
    }
    buildSelBar();

    const onSelectionChange = () => {
      if (tool === "pen" || tool === "marker" || tool === "eraser" || hlDragPointerId !== null) {
        selBar.classList.add("hidden");
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) {
        return;
      }
      const r = sel.getRangeAt(0);
      if (!docEl.contains(r.startContainer) || !docEl.contains(r.endContainer) ||
          isSkippedNode(r.startContainer) || isSkippedNode(r.endContainer)) {
        selBar.classList.add("hidden");
        savedRange = null;
        return;
      }
      if (!r.toString().trim()) {
        selBar.classList.add("hidden");
        savedRange = null;
        return;
      }
      savedRange = r.cloneRange();
      hideMarkPop();
      if (tool === "highlight") {
        selBar.classList.add("hidden");
        scheduleAutoHighlight(isPointerDownForSelection ? 420 : 280);
      } else {
        selBar.classList.remove("hidden");
      }
    };
    document.addEventListener("selectionchange", onSelectionChange);

    function showMarkPop(markEl) {
      const id = markEl.dataset.hlId;
      const hl = ann.highlights.find((h) => h.id === id);
      if (!hl) return;
      markPop.innerHTML = "";
      HL_COLORS.forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "cn-swatch" + (hl.color === c ? " active" : "");
        b.style.background = c;
        bindPenSafeTap(b, (e) => {
          e.stopPropagation();
          const fromColor = hl.color;
          if (fromColor !== c) {
            hl.color = c;
            recolorHighlightDom(docEl, id, c);
            pushAction({ type: "recolor-hl", id, fromColor, toColor: c });
          }
          hideMarkPop();
        });
        markPop.appendChild(b);
      });
      const del = document.createElement("button");
      del.type = "button";
      del.className = "cn-mark-del";
      del.textContent = "移除";
      bindPenSafeTap(del, (e) => {
        e.stopPropagation();
        const removed = ann.highlights.find((h) => h.id === id);
        if (removed) {
          removeHighlightDom(docEl, id);
          ann.highlights = ann.highlights.filter((h) => h.id !== id);
          pushAction({ type: "remove-hl", hl: removed });
        }
        hideMarkPop();
      });
      markPop.appendChild(del);

      const rect = markEl.getBoundingClientRect();
      const x = Math.max(110, Math.min(window.innerWidth - 110, rect.left + rect.width / 2));
      const y = Math.max(54, rect.top - 8);
      markPop.style.left = x + "px";
      markPop.style.top = y + "px";
      markPop.classList.remove("hidden");
    }

    let zoom = 1;
    const MIN_ZOOM = 0.75;
    const MAX_ZOOM = 3.0;
    let baseDocWidth = 0;
    const zoomOutBtn = actions.querySelector('[data-act="zoom-out"]');
    const zoomResetBtn = actions.querySelector('[data-act="zoom-reset"]');
    const zoomInBtn = actions.querySelector('[data-act="zoom-in"]');

    function measureBaseDocWidth() {
      if (zoom === 1 && docEl.clientWidth > 0) return docEl.clientWidth;
      if (baseDocWidth > 0) return baseDocWidth;
      return Math.max(240, (body.clientWidth || 760) - 44);
    }

    function updateZoomUI() {
      if (zoomResetBtn) {
        zoomResetBtn.textContent = Math.round(zoom * 100) + "%";
        zoomResetBtn.classList.toggle("stylus-on", Math.abs(zoom - 1) > 0.02);
      }
      if (zoomOutBtn) zoomOutBtn.disabled = zoom <= MIN_ZOOM + 0.01;
      if (zoomInBtn) zoomInBtn.disabled = zoom >= MAX_ZOOM - 0.01;
    }

    function applyZoom(nextZoom, focalClientX, focalClientY, panDx, panDy) {
      const prevZoom = zoom;
      const clamped = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoom)) * 100) / 100;
      if (prevZoom === 1 && clamped !== 1) baseDocWidth = measureBaseDocWidth();
      const bodyRect = body.getBoundingClientRect();
      const hasFocal = typeof focalClientX === "number" && typeof focalClientY === "number";
      const localX = hasFocal ? (focalClientX - bodyRect.left) : (body.clientWidth / 2);
      const localY = hasFocal ? (focalClientY - bodyRect.top) : (body.clientHeight / 2);
      const prevScrollLeft = body.scrollLeft || 0;
      const prevScrollTop = body.scrollTop || 0;
      const contentX = (prevScrollLeft + localX) / prevZoom;
      const contentY = (prevScrollTop + localY) / prevZoom;

      zoom = clamped;
      docEl.__cnZoom = zoom;
      if (Math.abs(zoom - 1) < 0.005) {
        zoom = 1;
        docEl.__cnZoom = 1;
        docEl.style.transform = "";
        docEl.style.width = "";
        zoomStage.style.width = "";
        zoomStage.style.height = "";
        baseDocWidth = docEl.clientWidth || baseDocWidth;
      } else {
        const bw = baseDocWidth || measureBaseDocWidth();
        baseDocWidth = bw;
        docEl.style.width = bw + "px";
        docEl.style.transform = `scale(${zoom})`;
        const bh = Math.max(1, docEl.scrollHeight);
        zoomStage.style.width = Math.ceil(bw * zoom) + "px";
        zoomStage.style.height = Math.ceil(bh * zoom) + "px";
      }
      if (hasFocal || Math.abs(clamped - prevZoom) > 0.001) {
        body.scrollLeft = Math.max(0, contentX * zoom - localX - (panDx || 0));
        body.scrollTop = Math.max(0, contentY * zoom - localY - (panDy || 0));
      }
      hideMarkPop();
      updateZoomUI();
    }
    updateZoomUI();

    function docPoint(e) {
      const rect = docEl.getBoundingClientRect();
      return [
        Math.round(((e.clientX - rect.left) / zoom) * 10) / 10,
        Math.round(((e.clientY - rect.top) / zoom) * 10) / 10
      ];
    }

    function hasStylusTouch(touchList) {
      if (!touchList) return false;
      for (let i = 0; i < touchList.length; i++) {
        if (touchList[i].touchType === "stylus") return true;
      }
      return false;
    }

    let hlDragPointerId = null;
    let hlDragTextIndex = null;
    let hlDragAnchor = -1;
    let hlDragFocus = -1;
    let hlDragStartX = 0;
    let hlDragStartY = 0;
    let hlDragMoved = false;
    let hlDragDownTime = 0;
    let hlDragDownMark = null;

    function clearLiveHighlightPreview() {
      hlLiveLayer.innerHTML = "";
    }

    function renderLiveHighlightPreview(textIndex, start, end, color) {
      hlLiveLayer.innerHTML = "";
      if (!textIndex || !(end > start)) return;
      const r = createRangeFromOffsets(textIndex, start, end);
      if (!r || typeof r.getClientRects !== "function") return;
      const docRect = docEl.getBoundingClientRect();
      const rects = r.getClientRects();
      for (let i = 0; i < rects.length; i++) {
        const rc = rects[i];
        if (rc.width <= 0 || rc.height <= 0) continue;
        const box = document.createElement("div");
        box.className = "cn-hl-live-rect";
        box.style.background = color;
        box.style.left = ((rc.left - docRect.left) / zoom) + "px";
        box.style.top = ((rc.top - docRect.top) / zoom) + "px";
        box.style.width = (rc.width / zoom) + "px";
        box.style.height = (rc.height / zoom) + "px";
        hlLiveLayer.appendChild(box);
      }
    }

    function canLiveHighlightPointer(pointerType) {
      if (pointerType === "pen" || pointerType === "mouse") return true;
      if (pointerType === "touch" && !stylusOnly) return true;
      return false;
    }

    const onTouchStart = (e) => {
      if (isInteractiveUiTarget(e.target)) return;
      const isStylus = hasStylusTouch(e.changedTouches) || hasStylusTouch(e.touches);
      if (tool === "highlight") {
        if (isStylus) {
          if (!stylusOnly && !userForcedFinger) {
            stylusOnly = true;
            saveStylusPref(true);
            refreshStylusUI();
          }
          e.preventDefault();
          return;
        }
        if (!stylusOnly && e.touches && e.touches.length === 1) {
          e.preventDefault();
          return;
        }
        isPointerDownForSelection = true;
        clearTimeout(autoHlTimer);
        return;
      }
      if (isStylus) {
        if (!stylusOnly && !userForcedFinger) {
          stylusOnly = true;
          saveStylusPref(true);
          refreshStylusUI();
        }
        if (tool === "none") setTool(lastDrawTool);
        if (tool === "pen" || tool === "marker" || tool === "eraser") {
          e.preventDefault();
        }
        return;
      }
      if (!stylusOnly && (tool === "pen" || tool === "marker" || tool === "eraser") && e.touches && e.touches.length === 1) {
        e.preventDefault();
      }
    };

    const onTouchMove = (e) => {
      if (isInteractiveUiTarget(e.target)) return;
      const isStylus = hasStylusTouch(e.touches);
      if (tool === "highlight") {
        if (isStylus || (!stylusOnly && e.touches && e.touches.length === 1)) {
          e.preventDefault();
        }
        return;
      }
      if (isStylus && (tool === "pen" || tool === "marker" || tool === "eraser")) {
        e.preventDefault();
        return;
      }
      if (!stylusOnly && (tool === "pen" || tool === "marker" || tool === "eraser") && e.touches && e.touches.length === 1) {
        e.preventDefault();
      }
    };

    const onTouchEnd = (e) => {
      if (isInteractiveUiTarget(e && e.target)) return;
      if (tool === "highlight" && hlDragPointerId === null) {
        isPointerDownForSelection = false;
        scheduleAutoHighlight(160);
      }
    };

    docEl.addEventListener("touchstart", onTouchStart, { passive: false });
    docEl.addEventListener("touchmove", onTouchMove, { passive: false });
    docEl.addEventListener("touchend", onTouchEnd, { passive: true });
    docEl.addEventListener("touchcancel", onTouchEnd, { passive: true });

    let activePointerId = null;
    let drawingStroke = null;
    let drawingPath = null;
    let drawingAnchor = null;
    let pressureSum = 0;
    let pressureCount = 0;
    let erasingActive = false;
    let erasedBatch = [];
    let erasedHlsBatch = [];

    const HOLD_STRAIGHT_MS = 550;
    const HOLD_STILL_RADIUS = 5;
    const HOLD_MIN_LEN = 18;
    const STRAIGHT_ANGLE_TAN = Math.tan((4 * Math.PI) / 180);
    let holdStraightTimer = null;
    let holdOriginX = 0;
    let holdOriginY = 0;
    let straightLocked = false;

    function clearHoldStraightTimer() {
      if (holdStraightTimer) {
        clearTimeout(holdStraightTimer);
        holdStraightTimer = null;
      }
    }

    function snapAngleEndpoint(p0, p1) {
      const dx = p1[0] - p0[0];
      const dy = p1[1] - p0[1];
      if (Math.hypot(dx, dy) < 1) return [p1[0], p1[1]];
      if (Math.abs(dy) <= Math.abs(dx) * STRAIGHT_ANGLE_TAN) return [p1[0], p0[1]];
      if (Math.abs(dx) <= Math.abs(dy) * STRAIGHT_ANGLE_TAN) return [p0[0], p1[1]];
      return [p1[0], p1[1]];
    }

    function applyStraightLock() {
      holdStraightTimer = null;
      if (!drawingStroke || !drawingPath || !drawingAnchor || straightLocked) return;
      const pts = drawingStroke.points;
      if (!pts || pts.length < 2) return;
      const p0 = pts[0];
      const pEnd = pts[pts.length - 1];
      if (Math.hypot(pEnd[0] - p0[0], pEnd[1] - p0[1]) < HOLD_MIN_LEN) return;
      straightLocked = true;
      drawingStroke.points = [p0, snapAngleEndpoint(p0, pEnd)];
      drawingPath.setAttribute("d", pointsToPath(strokeToDocPoints(drawingStroke, docEl)));
      try { if (navigator && typeof navigator.vibrate === "function") navigator.vibrate(10); } catch {}
    }

    function eraseAt(docX, docY, clientX, clientY, checkMark) {
      let hitStroke = false;
      for (let i = ann.strokes.length - 1; i >= 0; i--) {
        if (strokeHitsPoint(ann.strokes[i], docEl, docX, docY, 14 / zoom)) {
          const removed = ann.strokes.splice(i, 1)[0];
          const el = svg.querySelector(`path[data-stroke-id="${removed.id}"]`);
          if (el) el.remove();
          erasedBatch.push(removed);
          hitStroke = true;
        }
      }
      if (!hitStroke && checkMark && typeof document.elementsFromPoint === "function") {
        const els = document.elementsFromPoint(clientX, clientY);
        const mark = els.find((el) => el.tagName === "MARK" && el.classList.contains("cn-hl"));
        if (mark && mark.dataset.hlId) {
          const id = mark.dataset.hlId;
          const removedHl = ann.highlights.find((h) => h.id === id);
          if (removedHl) {
            removeHighlightDom(docEl, id);
            ann.highlights = ann.highlights.filter((h) => h.id !== id);
            erasedHlsBatch.push(removedHl);
          }
        }
      }
    }

    docEl.addEventListener("pointerdown", (e) => {
      if (isInteractiveUiTarget(e.target)) return;

      if (tool === "highlight") {
        if (e.pointerType === "pen" && !stylusOnly && !userForcedFinger) {
          stylusOnly = true;
          saveStylusPref(true);
          refreshStylusUI();
        }
        if (canLiveHighlightPointer(e.pointerType)) {
          if (e.button && e.button !== 0) return;
          if (hlDragPointerId !== null) return;
          const textIndex = buildTextIndex(docEl);
          const anchor = getDocCharCellAtPoint(docEl, textIndex, e.clientX, e.clientY);
          hideMarkPop();
          clearTimeout(autoHlTimer);
          if (anchor >= 0) {
            e.preventDefault();
            try { const s = window.getSelection(); if (s) s.removeAllRanges(); } catch {}
            hlDragPointerId = e.pointerId;
            hlDragTextIndex = textIndex;
            hlDragAnchor = anchor;
            hlDragFocus = anchor;
            hlDragStartX = e.clientX || 0;
            hlDragStartY = e.clientY || 0;
            hlDragMoved = false;
            hlDragDownTime = Date.now();
            hlDragDownMark = e.target && e.target.closest ? e.target.closest("mark.cn-hl") : null;
            if (!hlDragDownMark) {
              renderLiveHighlightPreview(textIndex, anchor, anchor + 1, hlColor);
            }
            try { docEl.setPointerCapture(e.pointerId); } catch {}
            return;
          }
        }
        isPointerDownForSelection = true;
        clearTimeout(autoHlTimer);
        hideMarkPop();
        return;
      }

      if (e.pointerType === "pen") {
        if (!stylusOnly && !userForcedFinger) {
          stylusOnly = true;
          saveStylusPref(true);
          refreshStylusUI();
        }
        if (tool === "none") setTool(lastDrawTool);
      }

      if (tool !== "pen" && tool !== "marker" && tool !== "eraser") {
        const mark = e.target && e.target.closest && e.target.closest("mark.cn-hl");
        if (mark && (!window.getSelection() || window.getSelection().isCollapsed)) {
          showMarkPop(mark);
        } else {
          hideMarkPop();
          if (!selBar.classList.contains("hidden")) {
            setTimeout(() => {
              const s = window.getSelection();
              if (!s || s.isCollapsed) {
                selBar.classList.add("hidden");
                savedRange = null;
              }
            }, 60);
          }
        }
        return;
      }

      if (stylusOnly && e.pointerType === "touch") return;
      if (e.button && e.button !== 0) return;
      if (activePointerId !== null) return;

      hideMarkPop();
      e.preventDefault();
      activePointerId = e.pointerId;
      try { docEl.setPointerCapture(e.pointerId); } catch {}

      const [docX, docY] = docPoint(e);
      if (tool === "eraser") {
        erasingActive = true;
        erasedBatch = [];
        erasedHlsBatch = [];
        eraserRing.style.left = e.clientX + "px";
        eraserRing.style.top = e.clientY + "px";
        eraserRing.style.display = "block";
        eraseAt(docX, docY, e.clientX, e.clientY, true);
        return;
      }

      drawingAnchor = findAnchorForY(docEl, docY);
      const relX = Math.round((docX - drawingAnchor.left) * 10) / 10;
      const relY = Math.round((docY - drawingAnchor.top) * 10) / 10;
      pressureSum = (e.pointerType === "pen" && e.pressure > 0 && e.pressure < 1) ? e.pressure : 0;
      pressureCount = pressureSum > 0 ? 1 : 0;
      clearHoldStraightTimer();
      straightLocked = false;
      holdOriginX = relX;
      holdOriginY = relY;

      const baseW = tool === "pen" ? penWidth : markerWidth;
      drawingStroke = {
        id: "st_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
        tool,
        color: tool === "pen" ? penColor : markerColor,
        width: baseW,
        opacity: tool === "marker" ? (docEl.classList.contains("cn-light-surface") ? 0.55 : 0.36) : 1,
        anchorId: drawingAnchor.anchorId,
        anchorW: drawingAnchor.width,
        points: [[relX, relY]]
      };
      drawingPath = createStrokePath(drawingStroke, docEl);
      svg.appendChild(drawingPath);
    });

    docEl.addEventListener("pointermove", (e) => {
      if (hlDragPointerId !== null && e.pointerId === hlDragPointerId) {
        e.preventDefault();
        const moveDx = (e.clientX || 0) - hlDragStartX;
        const moveDy = (e.clientY || 0) - hlDragStartY;
        if (moveDx * moveDx + moveDy * moveDy > 9) hlDragMoved = true;
        const cur = getDocCharCellAtPoint(docEl, hlDragTextIndex, e.clientX, e.clientY);
        if (cur >= 0 && (cur !== hlDragFocus || (hlDragMoved && hlDragDownMark))) {
          hlDragFocus = cur;
          const s = Math.min(hlDragAnchor, hlDragFocus);
          const en = Math.min(hlDragTextIndex.fullText.length, Math.max(hlDragAnchor, hlDragFocus) + 1);
          renderLiveHighlightPreview(hlDragTextIndex, s, en, hlColor);
        }
        return;
      }
      if (e.pointerId !== activePointerId) return;
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      if (erasingActive) {
        e.preventDefault();
        eraserRing.style.left = e.clientX + "px";
        eraserRing.style.top = e.clientY + "px";
        for (const ev of events) {
          const [docX, docY] = docPoint(ev);
          eraseAt(docX, docY, ev.clientX, ev.clientY, false);
        }
        return;
      }
      if (!drawingStroke || !drawingPath || !drawingAnchor) return;
      e.preventDefault();
      if (straightLocked) {
        const ev = events[events.length - 1] || e;
        const [docX, docY] = docPoint(ev);
        const relX = Math.round((docX - drawingAnchor.left) * 10) / 10;
        const relY = Math.round((docY - drawingAnchor.top) * 10) / 10;
        const p0 = drawingStroke.points[0];
        drawingStroke.points = [p0, snapAngleEndpoint(p0, [relX, relY])];
        drawingPath.setAttribute("d", pointsToPath(strokeToDocPoints(drawingStroke, docEl)));
        return;
      }
      const pts = drawingStroke.points;
      let added = false;
      for (const ev of events) {
        const [docX, docY] = docPoint(ev);
        const relX = Math.round((docX - drawingAnchor.left) * 10) / 10;
        const relY = Math.round((docY - drawingAnchor.top) * 10) / 10;
        const last = pts[pts.length - 1];
        const dx = relX - last[0], dy = relY - last[1];
        if (dx * dx + dy * dy < 2.25) continue;
        pts.push([relX, relY]);
        added = true;
        if (ev.pointerType === "pen" && ev.pressure > 0 && ev.pressure < 1) {
          pressureSum += ev.pressure;
          pressureCount++;
        }
      }
      if (added) {
        if (drawingStroke.tool === "pen" && pressureCount > 0) {
          const avgP = pressureSum / pressureCount;
          const w = Math.round(penWidth * (0.72 + avgP * 0.56) * 10) / 10;
          drawingStroke.width = w;
          drawingPath.setAttribute("stroke-width", String(w));
        }
        drawingPath.setAttribute("d", pointsToPath(strokeToDocPoints(drawingStroke, docEl)));
        const tip = pts[pts.length - 1];
        const strokeLen = Math.hypot(tip[0] - pts[0][0], tip[1] - pts[0][1]);
        if (Math.hypot(tip[0] - holdOriginX, tip[1] - holdOriginY) > HOLD_STILL_RADIUS) {
          holdOriginX = tip[0];
          holdOriginY = tip[1];
          clearHoldStraightTimer();
          if (strokeLen >= HOLD_MIN_LEN) {
            holdStraightTimer = setTimeout(applyStraightLock, HOLD_STRAIGHT_MS);
          }
        } else if (!holdStraightTimer && strokeLen >= HOLD_MIN_LEN) {
          holdStraightTimer = setTimeout(applyStraightLock, HOLD_STRAIGHT_MS);
        }
      }
    });

    function finishPointer(e) {
      if (hlDragPointerId !== null && (!e || e.pointerId === hlDragPointerId)) {
        const canceled = e && e.type === "pointercancel";
        const textIndex = hlDragTextIndex;
        const anchor = hlDragAnchor;
        const focus = hlDragFocus;
        const downMark = hlDragDownMark;
        const wasMoved = hlDragMoved;
        const heldMs = Date.now() - hlDragDownTime;
        const dx = (e ? (e.clientX || 0) : hlDragStartX) - hlDragStartX;
        const dy = (e ? (e.clientY || 0) : hlDragStartY) - hlDragStartY;
        hlDragPointerId = null;
        hlDragTextIndex = null;
        hlDragAnchor = -1;
        hlDragFocus = -1;
        hlDragMoved = false;
        hlDragDownTime = 0;
        hlDragDownMark = null;
        clearLiveHighlightPreview();
        if (!canceled && textIndex && anchor >= 0) {
          const moved = wasMoved || (dx * dx + dy * dy > 16);
          if (downMark && !moved && focus === anchor && heldMs < 260) {
            showMarkPop(downMark);
          } else if (moved || focus !== anchor || heldMs >= 260) {
            const s = Math.min(anchor, focus);
            const en = Math.min(textIndex.fullText.length, Math.max(anchor, focus) + 1);
            if (en > s) {
              const quote = textIndex.fullText.slice(s, en);
              commitHighlightOffsets(s, en, quote, hlColor);
            }
          }
        }
        return;
      }
      if (tool === "highlight") {
        isPointerDownForSelection = false;
        const delay = e && e.pointerType === "mouse" ? 10 : 160;
        scheduleAutoHighlight(delay);
        return;
      }
      if (e && e.pointerId !== activePointerId) return;
      activePointerId = null;
      clearHoldStraightTimer();

      if (erasingActive) {
        erasingActive = false;
        eraserRing.style.display = "none";
        if (erasedBatch.length) pushAction({ type: "remove-strokes", strokes: erasedBatch.slice() });
        if (erasedHlsBatch.length) {
          erasedHlsBatch.forEach((hl) => pushAction({ type: "remove-hl", hl }));
        }
        erasedBatch = [];
        erasedHlsBatch = [];
      }

      if (drawingStroke) {
        if (!straightLocked && drawingStroke.tool === "marker" && straightSnap) {
          drawingStroke.points = maybeSnapStraightLine(drawingStroke.points);
          if (drawingPath) drawingPath.setAttribute("d", pointsToPath(strokeToDocPoints(drawingStroke, docEl)));
        }
        ann.strokes.push(drawingStroke);
        pushAction({ type: "add-stroke", stroke: drawingStroke });
        drawingStroke = null;
        drawingPath = null;
        drawingAnchor = null;
      }
      straightLocked = false;
    }
    docEl.addEventListener("pointerup", finishPointer);
    docEl.addEventListener("pointercancel", finishPointer);

    function applyUndo() {
      const cmd = undoStack.pop();
      if (!cmd) return;
      hideMarkPop();
      if (cmd.type === "add-stroke") {
        const el = svg.querySelector(`path[data-stroke-id="${cmd.stroke.id}"]`);
        if (el) el.remove();
        ann.strokes = ann.strokes.filter((s) => s.id !== cmd.stroke.id);
      } else if (cmd.type === "remove-strokes") {
        cmd.strokes.forEach((st) => {
          ann.strokes.push(st);
          svg.appendChild(createStrokePath(st, docEl));
        });
      } else if (cmd.type === "add-hl") {
        removeHighlightDom(docEl, cmd.hl.id);
        ann.highlights = ann.highlights.filter((h) => h.id !== cmd.hl.id);
      } else if (cmd.type === "remove-hl") {
        ann.highlights.push(cmd.hl);
        applyHighlightDom(docEl, cmd.hl);
      } else if (cmd.type === "recolor-hl") {
        const h = ann.highlights.find((x) => x.id === cmd.id);
        if (h) h.color = cmd.fromColor;
        recolorHighlightDom(docEl, cmd.id, cmd.fromColor);
      } else if (cmd.type === "clear-all") {
        ann.highlights = cmd.highlights.slice();
        ann.strokes = cmd.strokes.slice();
        ann.highlights.forEach((h) => applyHighlightDom(docEl, h));
        rerenderAllStrokes();
      }
      redoStack.push(cmd);
      persist();
    }

    function applyRedo() {
      const cmd = redoStack.pop();
      if (!cmd) return;
      hideMarkPop();
      if (cmd.type === "add-stroke") {
        ann.strokes.push(cmd.stroke);
        svg.appendChild(createStrokePath(cmd.stroke, docEl));
      } else if (cmd.type === "remove-strokes") {
        const ids = new Set(cmd.strokes.map((s) => s.id));
        cmd.strokes.forEach((s) => {
          const el = svg.querySelector(`path[data-stroke-id="${s.id}"]`);
          if (el) el.remove();
        });
        ann.strokes = ann.strokes.filter((s) => !ids.has(s.id));
      } else if (cmd.type === "add-hl") {
        ann.highlights.push(cmd.hl);
        applyHighlightDom(docEl, cmd.hl);
      } else if (cmd.type === "remove-hl") {
        removeHighlightDom(docEl, cmd.hl.id);
        ann.highlights = ann.highlights.filter((h) => h.id !== cmd.hl.id);
      } else if (cmd.type === "recolor-hl") {
        const h = ann.highlights.find((x) => x.id === cmd.id);
        if (h) h.color = cmd.toColor;
        recolorHighlightDom(docEl, cmd.id, cmd.toColor);
      } else if (cmd.type === "clear-all") {
        ann.highlights.forEach((h) => removeHighlightDom(docEl, h.id));
        ann.highlights = [];
        ann.strokes = [];
        svg.innerHTML = "";
      }
      undoStack.push(cmd);
      persist();
    }

    function cancelActiveDrawingForPinch() {
      clearHoldStraightTimer();
      straightLocked = false;
      if (hlDragPointerId !== null) {
        hlDragPointerId = null;
        hlDragTextIndex = null;
        hlDragAnchor = -1;
        hlDragFocus = -1;
        hlDragMoved = false;
        hlDragDownTime = 0;
        hlDragDownMark = null;
        clearLiveHighlightPreview();
      }
      if (activePointerId !== null) {
        activePointerId = null;
        if (drawingPath) drawingPath.remove();
        drawingStroke = null;
        drawingPath = null;
        drawingAnchor = null;
        if (erasingActive) {
          erasingActive = false;
          eraserRing.style.display = "none";
          erasedBatch = [];
          erasedHlsBatch = [];
        }
      }
    }

    let pinchActive = false;
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let pinchLastMidX = 0;
    let pinchLastMidY = 0;

    const onPinchStart = (e) => {
      if (!e.touches || e.touches.length !== 2 || hasStylusTouch(e.touches)) return;
      const t0 = e.touches[0], t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (!(dist > 10)) return;
      cancelActiveDrawingForPinch();
      pinchActive = true;
      pinchStartDist = dist;
      pinchStartZoom = zoom;
      pinchLastMidX = (t0.clientX + t1.clientX) / 2;
      pinchLastMidY = (t0.clientY + t1.clientY) / 2;
      e.preventDefault();
    };

    const onPinchMove = (e) => {
      if (!pinchActive || !e.touches || e.touches.length !== 2) return;
      e.preventDefault();
      const t0 = e.touches[0], t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      if (!(dist > 10) || !(pinchStartDist > 0)) return;
      const midX = (t0.clientX + t1.clientX) / 2;
      const midY = (t0.clientY + t1.clientY) / 2;
      const panDx = midX - pinchLastMidX;
      const panDy = midY - pinchLastMidY;
      pinchLastMidX = midX;
      pinchLastMidY = midY;
      applyZoom(pinchStartZoom * (dist / pinchStartDist), midX, midY, panDx, panDy);
    };

    const onPinchEnd = (e) => {
      if (!pinchActive) return;
      if (!e.touches || e.touches.length < 2) {
        pinchActive = false;
        if (Math.abs(zoom - 1) <= 0.04) applyZoom(1);
      }
    };

    const onWheelZoom = (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.008);
      applyZoom(zoom * factor, e.clientX, e.clientY, 0, 0);
    };

    body.addEventListener("touchstart", onPinchStart, { passive: false });
    body.addEventListener("touchmove", onPinchMove, { passive: false });
    body.addEventListener("touchend", onPinchEnd, { passive: true });
    body.addEventListener("touchcancel", onPinchEnd, { passive: true });
    body.addEventListener("wheel", onWheelZoom, { passive: false });

    bindPenSafeTap(zoomOutBtn, () => applyZoom(zoom - 0.25));
    bindPenSafeTap(zoomResetBtn, () => applyZoom(1));
    bindPenSafeTap(zoomInBtn, () => applyZoom(zoom + 0.25));

    bindPenSafeTap(actions.querySelector(".cn-pdf-btn"), () => exportPdf(body, sc, card, rerenderAllStrokes));
    actions.querySelectorAll("[data-tool]").forEach((b) => {
      bindPenSafeTap(b, () => setTool(b.dataset.tool));
    });
    bindPenSafeTap(undoBtn, applyUndo);
    bindPenSafeTap(redoBtn, applyRedo);

    bindPenSafeTap(actions.querySelector('[data-act="clear"]'), () => {
      if (!ann.highlights.length && !ann.strokes.length) return;
      confirmMask.classList.remove("hidden");
    });
    bindPenSafeTap(confirmCancel, () => confirmMask.classList.add("hidden"));
    confirmMask.addEventListener("click", (e) => {
      if (e.target === confirmMask) confirmMask.classList.add("hidden");
    });
    bindPenSafeTap(confirmOk, () => {
      confirmMask.classList.add("hidden");
      const prevHls = ann.highlights.slice();
      const prevStrokes = ann.strokes.slice();
      ann.highlights.forEach((h) => removeHighlightDom(docEl, h.id));
      ann.highlights = [];
      ann.strokes = [];
      svg.innerHTML = "";
      clearLiveHighlightPreview();
      hideMarkPop();
      pushAction({ type: "clear-all", highlights: prevHls, strokes: prevStrokes });
    });

    body.addEventListener("scroll", hideMarkPop, { passive: true });

    let resizeTimer = null;
    const onResize = () => {
      if (h1) fitTitle(h1);
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (zoom === 1) baseDocWidth = docEl.clientWidth || baseDocWidth;
        rerenderAllStrokes();
      }, 80);
    };
    if (h1) {
      fitTitle(h1);
      requestAnimationFrame(() => { fitTitle(h1); rerenderAllStrokes(); });
    } else {
      requestAnimationFrame(rerenderAllStrokes);
    }
    window.addEventListener("resize", onResize);

    let ro = null;
    if (typeof ResizeObserver === "function") {
      ro = new ResizeObserver(() => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => rerenderAllStrokes(), 80);
      });
      ro.observe(docEl);
    }

    activeCleanup = () => {
      clearTimeout(resizeTimer);
      clearTimeout(autoHlTimer);
      clearHoldStraightTimer();
      clearLiveHighlightPreview();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("selectionchange", onSelectionChange);
      body.removeEventListener("touchstart", onPinchStart);
      body.removeEventListener("touchmove", onPinchMove);
      body.removeEventListener("touchend", onPinchEnd);
      body.removeEventListener("touchcancel", onPinchEnd);
      body.removeEventListener("wheel", onWheelZoom);
      docEl.removeEventListener("touchstart", onTouchStart);
      docEl.removeEventListener("touchmove", onTouchMove);
      docEl.removeEventListener("touchend", onTouchEnd);
      docEl.removeEventListener("touchcancel", onTouchEnd);
      if (ro) ro.disconnect();
    };

    tocBtn.classList.remove("hidden");
    body.querySelectorAll('.cn-toc a[href^="#"]').forEach((a) => {
      bindPenSafeTap(a, (e) => {
        e.preventDefault();
        const t = body.querySelector(a.getAttribute("href"));
        if (t) body.scrollTo({ top: body.scrollTop + t.getBoundingClientRect().top - body.getBoundingClientRect().top - 8, behavior: "smooth" });
      });
    });
  }

  function bind() {
    const btn = document.getElementById("btnConceptNotes");
    if (!btn || btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", open);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();
})();

/* 可離線存取資料庫（Network-First + 增量同步） */
(function () {
  const OFFLINE_CACHE = "ntuvm-offline-data-v1";
  const META_KEY = "ntuvm_offline_db_meta_v1";
  const MANIFEST_REL = "data/offline-manifest.json";
  const CONCURRENCY = 6;

  let activeAbort = null;
  let cachedManifest = null;

  function toCleanAbsUrl(urlOrRel) {
    const u = new URL(urlOrRel, window.location.href);
    u.search = "";
    u.hash = "";
    return u.href;
  }

  async function matchOfflineCacheResponse(urlOrRel) {
    if (typeof caches === "undefined") return null;
    try {
      const has = await caches.has(OFFLINE_CACHE);
      if (!has) return null;
      const cache = await caches.open(OFFLINE_CACHE);
      const clean = toCleanAbsUrl(urlOrRel);
      return (await cache.match(clean)) || (await cache.match(urlOrRel, { ignoreSearch: true })) || null;
    } catch {
      return null;
    }
  }
  window.matchOfflineCacheResponse = matchOfflineCacheResponse;

  function loadMeta() {
    try {
      const obj = JSON.parse(localStorage.getItem(META_KEY) || "null");
      if (obj && typeof obj === "object") {
        if (!obj.hashes || typeof obj.hashes !== "object") obj.hashes = {};
        return obj;
      }
    } catch {}
    return { mode: "", hashes: {}, updatedAt: 0, count: 0, bytes: 0 };
  }

  function saveMeta(meta) {
    try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch {}
  }

  function fmtMB(bytes) {
    const mb = Number(bytes) / (1024 * 1024);
    if (!Number.isFinite(mb) || mb <= 0) return "0 MB";
    return mb >= 10 ? `${Math.round(mb)} MB` : `${mb.toFixed(1)} MB`;
  }

  function fmtTime(ts) {
    if (!ts) return "";
    try {
      const d = new Date(ts);
      const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    } catch {
      return "";
    }
  }

  async function refreshOfflineButtonLabel() {
    const btn = document.getElementById("nss-btn-offline");
    if (!btn) return;
    const meta = loadMeta();
    let hasCache = false;
    try { hasCache = (typeof caches !== "undefined") && await caches.has(OFFLINE_CACHE); } catch {}
    if (hasCache && meta.mode === "full" && meta.count > 0) {
      btn.textContent = "已可離線（完整資料庫）";
    } else if (hasCache && meta.mode === "text" && meta.count > 0) {
      btn.textContent = "已可離線（題目／答案／觀念）";
    } else {
      btn.textContent = "可離線存取（會下載整個資料庫）";
    }
  }
  window.refreshOfflineButtonLabel = refreshOfflineButtonLabel;

  function injectStyle() {
    if (document.getElementById("offdb-style")) return;
    const st = document.createElement("style");
    st.id = "offdb-style";
    st.textContent = `
      .offdb-mask{position:fixed;inset:0;z-index:100002;background:rgba(0,0,0,.58);display:flex;align-items:center;justify-content:center;padding:16px}
      .offdb-card{width:min(460px,100%);background:var(--card,#fff);color:var(--fg,#111);border:1px solid var(--border,#ddd);
        border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden;display:flex;flex-direction:column}
      .offdb-head{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--border,#ddd)}
      .offdb-title{flex:1;font-weight:700;font-size:16px}
      .offdb-close{width:30px;height:30px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);cursor:pointer;font-size:15px;line-height:1}
      .offdb-body{padding:16px;display:flex;flex-direction:column;gap:12px;font-size:14px;line-height:1.55}
      .offdb-note{margin:0;color:var(--muted,#888);font-size:13px}
      .offdb-status{padding:10px 12px;border-radius:10px;background:var(--pill,rgba(0,0,0,.06));border:1px solid var(--border,#ddd);font-size:13px}
      .offdb-choices{display:flex;flex-direction:column;gap:10px}
      .offdb-choice{width:100%;text-align:left;padding:12px 14px;border-radius:12px;border:1px solid var(--border,#ddd);
        background:transparent;color:var(--fg,#111);cursor:pointer;display:flex;flex-direction:column;gap:3px;
        transition:border-color .15s ease,background .15s ease,transform .12s ease}
      .offdb-choice:hover:not(:disabled){border-color:var(--accent,#2563eb);background:rgba(47,116,255,.08)}
      .offdb-choice:active:not(:disabled){transform:scale(.99)}
      .offdb-choice:disabled{opacity:.55;cursor:not-allowed}
      .offdb-choice.primary{border-color:var(--accent,#2563eb)}
      .offdb-choice-main{font-size:15px;font-weight:700}
      .offdb-choice-sub{font-size:12px;color:var(--muted,#888)}
      .offdb-prog{display:none;flex-direction:column;gap:6px}
      .offdb-prog.show{display:flex}
      .offdb-bar-bg{height:8px;border-radius:9999px;background:var(--pill,rgba(0,0,0,.1));overflow:hidden}
      .offdb-bar-fill{height:100%;width:0%;background:var(--accent,#2563eb);transition:width .15s linear}
      .offdb-prog-text{font-size:12px;color:var(--muted,#888)}
      .offdb-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:2px}
      .offdb-btn-sm{padding:6px 12px;border-radius:9999px;border:1px solid var(--border,#ddd);background:transparent;color:var(--fg,#111);cursor:pointer;font-size:12px}
      .offdb-btn-sm.danger{border-color:rgba(220,53,69,.5);color:#ef4444}
      .offdb-btn-sm.hidden{display:none}
    `;
    document.head.appendChild(st);
  }

  async function fetchManifest() {
    const url = toCleanAbsUrl(MANIFEST_REL);
    const res = await fetch(`${url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    cachedManifest = data;
    return data;
  }

  async function warmCoreAssets(signal) {
    if (typeof caches === "undefined") return;
    try {
      const keys = await caches.keys();
      const coreKey = keys.find((k) => k.startsWith("ntuvm-core-"));
      if (!coreKey) return;
      const cache = await caches.open(coreKey);
      const coreUrls = [
        "./",
        "./index.html",
        "./manifest.json",
        "./app.js",
        "./icons/golden-192.png",
        "./icons/golden-512.png"
      ];
      for (const rel of coreUrls) {
        if (signal && signal.aborted) break;
        try {
          const clean = toCleanAbsUrl(rel);
          const hit = await cache.match(clean, { ignoreSearch: true });
          if (!hit) {
            const r = await fetch(clean, { cache: "no-store", signal });
            if (r && r.ok) await cache.put(clean, r);
          }
        } catch {}
      }
    } catch {}
  }

  function closeModal() {
    if (activeAbort) {
      if (!confirm("正在下載離線資料庫，確定要中斷下載嗎？（已下載的檔案會保留，下次可繼續）")) return;
      try { activeAbort.abort(); } catch {}
      activeAbort = null;
    }
    const m = document.getElementById("offdb-mask");
    if (m) m.remove();
    document.removeEventListener("keydown", onKey);
  }

  function onKey(e) {
    if (e.key === "Escape") closeModal();
  }

  async function openOfflineDatabaseModal() {
    if (document.getElementById("offdb-mask")) return;
    if (typeof caches === "undefined") {
      alert("此瀏覽器不支援離線快取（Cache Storage），請改用 HTTPS 網址或新版 Safari／Chrome。");
      return;
    }
    injectStyle();

    const mask = document.createElement("div");
    mask.id = "offdb-mask";
    mask.className = "offdb-mask";
    mask.innerHTML = `
      <div class="offdb-card" role="dialog" aria-modal="true" aria-label="可離線存取資料庫">
        <div class="offdb-head">
          <div class="offdb-title">可離線存取資料庫</div>
          <button type="button" class="offdb-close" aria-label="關閉">✕</button>
        </div>
        <div class="offdb-body">
          <p class="offdb-note">下載後即使沒有網路也能完整做題與閱讀觀念；<strong>有網路時仍會優先抓取伺服器最新版並自動更新</strong>，不用擔心拿到舊資料。</p>
          <div class="offdb-status" id="offdb-status">正在檢查離線狀態…</div>
          <div class="offdb-choices">
            <button type="button" class="offdb-choice primary" id="offdb-btn-full">
              <span class="offdb-choice-main">完整資料庫（約 182 MB）</span>
              <span class="offdb-choice-sub">包含全部題目、答案、詳解、完整觀念與題目圖片（建議在 Wi-Fi 下載）</span>
            </button>
            <button type="button" class="offdb-choice" id="offdb-btn-text">
              <span class="offdb-choice-main">僅下載題目／答案／觀念（約 85 MB）</span>
              <span class="offdb-choice-sub">不含題目圖片，下載較快且較省手機空間</span>
            </button>
          </div>
          <div class="offdb-prog" id="offdb-prog">
            <div class="offdb-bar-bg"><div class="offdb-bar-fill" id="offdb-bar-fill"></div></div>
            <div class="offdb-prog-text" id="offdb-prog-text">準備中…</div>
          </div>
          <div class="offdb-foot">
            <button type="button" class="offdb-btn-sm hidden" id="offdb-btn-cancel">取消下載</button>
            <button type="button" class="offdb-btn-sm danger hidden" id="offdb-btn-clear">清除離線資料</button>
          </div>
        </div>
      </div>`;

    document.body.appendChild(mask);
    document.addEventListener("keydown", onKey);
    mask.querySelector(".offdb-close").addEventListener("click", closeModal);
    mask.addEventListener("click", (e) => { if (e.target === mask) closeModal(); });

    const statusEl = mask.querySelector("#offdb-status");
    const btnFull = mask.querySelector("#offdb-btn-full");
    const btnText = mask.querySelector("#offdb-btn-text");
    const progWrap = mask.querySelector("#offdb-prog");
    const barFill = mask.querySelector("#offdb-bar-fill");
    const progText = mask.querySelector("#offdb-prog-text");
    const btnCancel = mask.querySelector("#offdb-btn-cancel");
    const btnClear = mask.querySelector("#offdb-btn-clear");

    function setBusy(busy) {
      btnFull.disabled = busy;
      btnText.disabled = busy;
      btnClear.disabled = busy;
      btnCancel.classList.toggle("hidden", !busy);
    }

    async function renderStatus() {
      const meta = loadMeta();
      let cachedCount = 0;
      try {
        if (await caches.has(OFFLINE_CACHE)) {
          const c = await caches.open(OFFLINE_CACHE);
          cachedCount = (await c.keys()).length;
        }
      } catch {}

      if (cachedCount > 0 && meta.mode) {
        const modeLabel = meta.mode === "full" ? "完整資料庫（含圖片）" : "僅題目／答案／觀念";
        const when = meta.updatedAt ? `｜上次同步：${fmtTime(meta.updatedAt)}` : "";
        statusEl.innerHTML = `目前狀態：<strong>已下載 ${modeLabel}</strong>（${cachedCount} 檔${when}）<br>再次點擊下方選項即可只針對有異動的檔案增量更新。`;
        btnClear.classList.remove("hidden");
      } else if (cachedCount > 0) {
        statusEl.textContent = `目前狀態：已暫存 ${cachedCount} 檔（未完整下載），可點擊下方按鈕續傳完成。`;
        btnClear.classList.remove("hidden");
      } else {
        statusEl.textContent = "目前狀態：尚未下載離線資料庫。";
        btnClear.classList.add("hidden");
      }

      if (cachedManifest && cachedManifest.text && cachedManifest.images) {
        const textBytes = cachedManifest.text.bytes || 0;
        const totalBytes = textBytes + (cachedManifest.images.bytes || 0);
        btnFull.querySelector(".offdb-choice-main").textContent = `完整資料庫（約 ${fmtMB(totalBytes)}）`;
        btnText.querySelector(".offdb-choice-main").textContent = `僅下載題目／答案／觀念（約 ${fmtMB(textBytes)}）`;
      }
    }

    await renderStatus();
    // 背景先抓最新 manifest 以顯示精準容量（離線時靜默略過）
    fetchManifest().then(() => { if (document.body.contains(mask)) renderStatus(); }).catch(() => {});

    async function startDownload(mode) {
      if (activeAbort) return;
      if (navigator.onLine === false) {
        alert("目前處於離線狀態，請連線後再下載或更新離線資料庫。");
        return;
      }

      setBusy(true);
      progWrap.classList.add("show");
      barFill.style.width = "0%";
      progText.textContent = "正在取得最新檔案清單…";

      const ctrl = new AbortController();
      activeAbort = ctrl;

      try {
        // 順手申請持久化，降低 iOS/瀏覽器自動清快取機率
        if (navigator.storage && navigator.storage.persist) {
          navigator.storage.persist().catch(() => {});
        }

        const manifest = await fetchManifest();
        await renderStatus();

        const list = mode === "full"
          ? [...(manifest.text.files || []), ...(manifest.images.files || [])]
          : [...(manifest.text.files || [])];

        const totalFiles = list.length;
        const totalBytes = list.reduce((sum, it) => sum + (Number(it[1]) || 0), 0);
        const cache = await caches.open(OFFLINE_CACHE);
        const meta = loadMeta();
        const hashes = { ...(meta.hashes || {}) };

        // 順手把最新 manifest 與核心網頁檔寫入快取
        try {
          const mUrl = toCleanAbsUrl(MANIFEST_REL);
          await cache.put(mUrl, new Response(JSON.stringify(manifest), {
            headers: { "Content-Type": "application/json; charset=utf-8" }
          }));
        } catch {}
        await warmCoreAssets(ctrl.signal);

        let doneFiles = 0;
        let doneBytes = 0;
        let downloaded = 0;
        let skipped = 0;
        let failed = 0;
        let cursor = 0;

        function updateProgress() {
          const pct = totalBytes > 0
            ? Math.min(100, Math.round((doneBytes / totalBytes) * 100))
            : Math.min(100, Math.round((doneFiles / Math.max(1, totalFiles)) * 100));
          barFill.style.width = `${pct}%`;
          progText.textContent = `進度 ${pct}%（${doneFiles} / ${totalFiles} 檔，${fmtMB(doneBytes)} / ${fmtMB(totalBytes)}｜新下載 ${downloaded}、略過已最新 ${skipped}${failed ? `、失敗 ${failed}` : ""}）`;
        }
        updateProgress();

        const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, totalFiles)) }, async () => {
          while (cursor < totalFiles) {
            if (ctrl.signal.aborted) break;
            const item = list[cursor++];
            const rel = item[0];
            const size = Number(item[1]) || 0;
            const sha = String(item[2] || "");
            const cleanUrl = toCleanAbsUrl(rel);

            try {
              let upToDate = false;
              if (sha && hashes[rel] === sha) {
                const hit = await cache.match(cleanUrl);
                if (hit) upToDate = true;
              }
              if (upToDate) {
                skipped++;
              } else {
                const res = await fetch(`${cleanUrl}?v=${encodeURIComponent(sha || Date.now())}`, {
                  cache: "no-store",
                  signal: ctrl.signal
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                await cache.put(cleanUrl, res);
                if (sha) hashes[rel] = sha;
                downloaded++;
              }
            } catch (err) {
              if (ctrl.signal.aborted || (err && err.name === "AbortError")) break;
              failed++;
              console.warn("[offline-db] 下載失敗：", rel, err);
            }

            doneFiles++;
            doneBytes += size;
            if (doneFiles % 25 === 0) {
              saveMeta({ mode: meta.mode || mode, hashes, updatedAt: meta.updatedAt || 0, count: Object.keys(hashes).length, bytes: doneBytes });
            }
            updateProgress();
          }
        });

        await Promise.all(workers);

        const finalMode = ctrl.signal.aborted
          ? (meta.mode || "")
          : (mode === "full" || meta.mode === "full" ? (mode === "full" ? "full" : "text") : "text");

        saveMeta({
          mode: failed === 0 && !ctrl.signal.aborted ? mode : finalMode,
          hashes,
          updatedAt: (!ctrl.signal.aborted && failed === 0) ? Date.now() : (meta.updatedAt || 0),
          count: Object.keys(hashes).length,
          bytes: doneBytes
        });

        if (ctrl.signal.aborted) {
          progText.textContent = `已取消下載（已完成 ${doneFiles} / ${totalFiles} 檔，下次點擊會從未完成處續傳）。`;
        } else if (failed > 0) {
          progText.textContent = `下載完成，但有 ${failed} 個檔案失敗（新下載 ${downloaded}、已最新 ${skipped}），可再點一次重試補齊。`;
        } else {
          barFill.style.width = "100%";
          progText.textContent = `完成！共 ${totalFiles} 檔已可離線使用（本次新下載 ${downloaded} 檔、已最新略過 ${skipped} 檔）。`;
        }
      } catch (err) {
        if (!ctrl.signal.aborted) {
          console.error("[offline-db] error:", err);
          progText.textContent = `下載發生錯誤：${(err && err.message) || err}`;
        }
      } finally {
        activeAbort = null;
        setBusy(false);
        await renderStatus();
        await refreshOfflineButtonLabel();
        try { if (typeof updateNotesStorageStatus === "function") await updateNotesStorageStatus(true); } catch {}
      }
    }

    btnFull.addEventListener("click", () => startDownload("full"));
    btnText.addEventListener("click", () => startDownload("text"));
    btnCancel.addEventListener("click", () => {
      if (activeAbort) {
        try { activeAbort.abort(); } catch {}
      }
    });
    btnClear.addEventListener("click", async () => {
      if (activeAbort) return;
      if (!confirm("確定要清除已下載的離線資料庫嗎？（不會刪除你的筆記、字卡與作答紀錄）")) return;
      try { await caches.delete(OFFLINE_CACHE); } catch {}
      try { localStorage.removeItem(META_KEY); } catch {}
      progWrap.classList.remove("show");
      await renderStatus();
      await refreshOfflineButtonLabel();
      try { if (typeof updateNotesStorageStatus === "function") await updateNotesStorageStatus(true); } catch {}
    });
  }

  window.openOfflineDatabaseModal = openOfflineDatabaseModal;
})();

/* ===== 題目／詳解圖片點擊放大檢視（Lightbox）＋ 刷題鍵盤快捷鍵 ===== */
(function () {
  if (typeof document === "undefined" || typeof document.addEventListener !== "function") return;
  let activeLightbox = null;

  function closeLightbox() {
    if (activeLightbox) {
      try { activeLightbox.remove(); } catch {}
      activeLightbox = null;
    }
  }

  function openLightbox(src, altText) {
    if (!src) return;
    closeLightbox();
    const wrap = document.createElement("div");
    wrap.className = "img-lightbox-backdrop";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-label", altText || "放大檢視圖片");

    const img = document.createElement("img");
    img.src = src;
    img.alt = altText || "";

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "img-lightbox-close";
    closeBtn.textContent = "✕";
    closeBtn.title = "關閉 (Esc)";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeLightbox();
    });

    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) closeLightbox();
    });

    wrap.appendChild(img);
    wrap.appendChild(closeBtn);
    document.body.appendChild(wrap);
    activeLightbox = wrap;
  }

  document.addEventListener("click", (e) => {
    const t = e && e.target;
    if (!t || t.tagName !== "IMG") return;
    const isZoomable =
      t.id === "qImg" ||
      (typeof t.closest === "function" && (t.closest("#question-images") || t.closest("#qExplain")));
    if (!isZoomable || !t.src || t.classList.contains("hidden")) return;
    openLightbox(t.src, t.alt || "考題附圖");
  });

  document.addEventListener("keydown", (e) => {
    if (!e || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "Escape") {
      if (activeLightbox) {
        e.preventDefault();
        closeLightbox();
        return;
      }
      const qSearch = document.getElementById("questionSearch");
      if (qSearch && document.activeElement === qSearch && qSearch.value) {
        qSearch.value = "";
        qSearch.dispatchEvent(new Event("input", { bubbles: true }));
        qSearch.blur();
        return;
      }
    }

    const ae = document.activeElement;
    if (ae) {
      const tag = (ae.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ae.isContentEditable) return;
    }
    // 若寵物大廳／寵物房間／字卡／全螢幕觀念視窗開啟中，不攔截方向鍵
    if (
      document.getElementById("petLobbyRoot") ||
      document.getElementById("petRoomRoot") ||
      document.getElementById("petPlayRoot") ||
      document.getElementById("fc-study-screen") ||
      (window.PetUI && typeof window.PetUI.isOpen === "function" && window.PetUI.isOpen())
    ) {
      return;
    }
    const cnOverlay = document.getElementById("concept-notes-overlay");
    if (cnOverlay && !cnOverlay.classList.contains("hidden") && cnOverlay.style.display !== "none") return;

    if (e.key === "ArrowLeft") {
      const prevBtn = document.getElementById("prev");
      if (prevBtn && !prevBtn.disabled) {
        e.preventDefault();
        prevBtn.click();
      }
    } else if (e.key === "ArrowRight") {
      const nextBtn = document.getElementById("next");
      if (nextBtn && !nextBtn.disabled) {
        e.preventDefault();
        nextBtn.click();
      }
    } else if (/^[1-4a-dA-D]$/.test(e.key)) {
      const map = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
      const idx = map[e.key.toLowerCase()];
      const qOptsEl = document.getElementById("qOpts");
      if (!qOptsEl) return;
      const radios = qOptsEl.querySelectorAll('input[type="radio"]');
      if (radios && radios[idx] && !radios[idx].disabled) {
        e.preventDefault();
        radios[idx].click();
      }
    }
  });
})();
