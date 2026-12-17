'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: String(tag || 'div').toUpperCase(),
    id: '', className: '', value: '', type: '',
    style: { cssText: '', display: '' },
    children: [], childNodes: [], attrs: {}, listeners: {}, parentNode: null,
    scrollTop: 0, isConnected: true,
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); },
      contains(c) { return this._set.has(c); }
    },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; this.childNodes = this.children; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; this.childNodes = this.children; },
    appendChild(c) {
      if (c) {
        if (typeof c === 'string') c = { textContent: c };
        c.parentNode = this;
        this.children.push(c);
        this.childNodes = this.children;
      }
      return c;
    },
    insertBefore(c, ref) {
      if (!c) return c;
      c.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, c);
      else this.children.push(c);
      this.childNodes = this.children;
      return c;
    },
    removeChild(c) {
      const i = this.children.indexOf(c);
      if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; }
      this.childNodes = this.children;
      return c;
    },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) {
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
      this.attrs[k] = String(v);
    },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    querySelector() { return null; },
    focus() {},
    select() {}
  };
  el.childNodes = el.children;
  return el;
}

function bootFullApp({ lsInit = {}, cloudInit = {}, deferAuthMs = true }) {
  const lsData = Object.assign({}, lsInit);
  const ssData = {};
  const cloud = {
    petUserSaves: Object.assign({}, cloudInit.petUserSaves || {}),
    petSave: Object.assign({}, cloudInit.petSave || {})
  };
  let authObserver = null;
  const winListeners = {};
  const docListeners = {};

  const doc = {
    readyState: 'complete',
    hidden: false,
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ textContent: String(t) }),
    getElementById: () => null,
    querySelector: () => null,
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); }
  };

  const mockAuth = {
    currentUser: null,
    getRedirectResult: () => Promise.resolve(null),
    onAuthStateChanged(fn) {
      authObserver = fn;
      if (!deferAuthMs) fn(mockAuth.currentUser);
    },
    signOut() {
      mockAuth.currentUser = null;
      if (authObserver) authObserver(null);
      return Promise.resolve();
    }
  };

  const mockDb = {
    collection(col) {
      return {
        doc(id) {
          return {
            get: () => {
              const d = cloud[col] && cloud[col][id];
              return Promise.resolve({
                exists: !!d,
                data: () => d && JSON.parse(JSON.stringify(d))
              });
            },
            set: (v) => {
              cloud[col] = cloud[col] || {};
              cloud[col][id] = JSON.parse(JSON.stringify(v));
              return Promise.resolve();
            }
          };
        }
      };
    }
  };

  const win = {
    document: doc,
    navigator: {
      onLine: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      storage: { persist: () => Promise.resolve(true) }
    },
    localStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null),
      setItem: (k, v) => { lsData[k] = String(v); },
      removeItem: (k) => { delete lsData[k]; }
    },
    sessionStorage: {
      getItem: (k) => (Object.prototype.hasOwnProperty.call(ssData, k) ? ssData[k] : null),
      setItem: (k, v) => { ssData[k] = String(v); },
      removeItem: (k) => { delete ssData[k]; }
    },
    firebaseAuth: mockAuth,
    db: mockDb,
    CustomEvent: function (name, opts) { this.type = name; this.detail = opts && opts.detail; },
    dispatchEvent(ev) {
      const arr = winListeners[ev && ev.type] || [];
      arr.forEach((fn) => fn(ev));
    },
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    removeEventListener() {},
    setTimeout: (fn, ms) => { if (!ms || ms <= 200) setImmediate(fn); return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, JSON, Uint32Array
  };
  win.window = win;
  win.globalThis = win;

  const rootDir = path.join(__dirname, '..');
  ['pet-core.js', 'pet-store.js', 'pet-ui.js', 'pet-auth.js', 'pet-sync.js'].forEach((file) => {
    vm.runInNewContext(fs.readFileSync(path.join(rootDir, file), 'utf8'), win, { filename: file });
  });

  return {
    win, lsData, cloud,
    resolveAuth(userObj) {
      mockAuth.currentUser = userObj;
      if (authObserver) authObserver(userObj);
    }
  };
}

(async function run() {
  // 1. Verify index.html NEVER blindly calls window.location.reload() on controllerchange
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const swBlockMatch = html.match(/navigator\.serviceWorker\.addEventListener\("controllerchange"[\s\S]*?<\/script>/);
  assert(swBlockMatch, 'controllerchange handler must exist in index.html');
  const swBlock = swBlockMatch[0];
  assert(swBlock.includes('hadController'), 'Must guard initial SW claim with hadController');
  assert(swBlock.includes('swUpdateNotice'), 'Must show non-destructive update banner instead of auto-reloading');
  assert(swBlock.includes('reloadBtn.onclick'), 'Reload must only happen when user explicitly clicks reload button after flush');

  // 2. Scenario A: Upgrade from v166 (no pet_auth_last_uid yet!) where frozen legacy vetpet_v1 exists alongside rich vetpet_u_<uid>
  const frozenLegacyV1 = {
    v: 1, coins: 115, gift100: 1, lastTs: 1000, updatedTs: 1000,
    owner: { name: '獸醫A', level: 1, friendCode: 'FC112233', recoveryCode: 'AAAA-BBBB-CCCC', look: {} },
    pets: [{ id: 'p_old', breedId: 'shiba', name: '舊柴柴', adoptTs: 1000, initAgeDays: 30, bcs: 5, happy: 80, happyTs: 1000, dayKey: '2026-12-17', fed: 0, meals: 0, snacks: 0, care: {} }],
    stats: { quizCorrect: 15, meals: 2, canned: 0, snacks: 0, walks: 0 }
  };
  const richAccountSave = {
    v: 1, coins: 920, gift100: 1, lastTs: 50000, updatedTs: 50000,
    roomExpanded: true,
    roomItems: { piano: 1, guitar: 1 },
    owner: { name: '獸醫A', level: 3, friendCode: 'FC112233', recoveryCode: 'AAAA-BBBB-CCCC', look: {} },
    pets: [
      { id: 'p_old', breedId: 'shiba', name: '舊柴柴', adoptTs: 1000, initAgeDays: 30, bcs: 5, happy: 95, happyTs: 50000, dayKey: '2026-12-18', fed: 6, meals: 2, snacks: 1, care: {}, items: { clothes: { ufo: true, sushi: true } }, wear: 'ufo' },
      { id: 'p_ash', breedId: 'ash', name: '美短銀虎斑', adoptTs: 20000, initAgeDays: 60, bcs: 5, happy: 90, happyTs: 50000, dayKey: '2026-12-18', fed: 3, meals: 1, snacks: 0, care: {}, items: { clothes: { gold: true } }, wear: 'gold' },
      { id: 'p_fer', breedId: 'ferret', name: '雪貂寶', adoptTs: 30000, initAgeDays: 10, bcs: 5, happy: 88, happyTs: 50000, dayKey: '2026-12-18', fed: 3, meals: 1, snacks: 0, care: {} }
    ],
    stats: { quizCorrect: 420, meals: 38, canned: 5, snacks: 12, walks: 9 },
    studyLog: [{ ts: 40000, sec: 1800 }, { ts: 45000, sec: 2400 }]
  };

  const appA = bootFullApp({
    lsInit: {
      vetpet_dev: 'dev_phone_a',
      vetpet_v1: JSON.stringify(frozenLegacyV1),
      vetpet_u_uid_a: JSON.stringify(richAccountSave)
    },
    cloudInit: {
      petUserSaves: {
        uid_a: { v: 1, ts: 50000, dev: 'dev_phone_a', friendCode: 'FC112233', payload: JSON.stringify(richAccountSave) }
      }
    },
    deferAuthMs: true
  });

  // Simulate async Firebase Auth restoring uid_a AFTER PetUI.init() already ran with uid=""!
  appA.resolveAuth({ uid: 'uid_a', email: 'veta@ntu.edu.tw', isAnonymous: false });
  await new Promise((r) => setTimeout(r, 30));
  await appA.win.PetSync.check();

  const curA = appA.win.PetUI.state();
  assert.strictEqual(curA.pets.length, 3, 'Account pets MUST NOT be overwritten by frozen legacy vetpet_v1');
  assert.strictEqual(curA.owner.level, 3, 'Account level MUST stay 3');
  assert.strictEqual(curA.coins, 920, 'Account coins MUST stay 920');
  assert.strictEqual(curA.roomExpanded, true, 'Room expansion MUST be preserved');
  assert.strictEqual(JSON.parse(appA.lsData.vetpet_u_uid_a).pets.length, 3, 'localStorage vetpet_u_uid_a MUST preserve all 3 pets');
  assert.strictEqual(JSON.parse(appA.cloud.petUserSaves.uid_a.payload).pets.length, 3, 'Cloud petUserSaves/uid_a MUST NOT be overwritten with old vetpet_v1');
  assert.strictEqual(appA.lsData.pet_auth_last_uid, 'uid_a', 'pet_auth_last_uid must be persisted for instant synchronous boot on future reloads');

  // 3. Scenario B: Subsequent reload WITH pet_auth_last_uid present -> loads vetpet_u_uid_a synchronously at t=0ms before Auth resolves!
  const appB = bootFullApp({
    lsInit: Object.assign({}, appA.lsData),
    cloudInit: appA.cloud,
    deferAuthMs: true
  });
  // Even BEFORE resolveAuth() fires:
  assert.strictEqual(appB.win.PetUI.state().pets.length, 3, 'With pet_auth_last_uid, PetUI.init() must immediately load vetpet_u_uid_a before Firebase Auth IndexedDB finishes');
  assert.strictEqual(appB.lsData.vetpet_dirty_uid_a, undefined, 'Passive page load MUST NOT mark local save dirty');

  // 4. Scenario C: Stale/rolled-back cloud doc with newer timestamp from another device MUST NEVER silently overwrite richer local save!
  const degradedCloud = JSON.parse(JSON.stringify(frozenLegacyV1));
  appB.resolveAuth({ uid: 'uid_a', email: 'veta@ntu.edu.tw', isAnonymous: false });
  await new Promise((r) => setTimeout(r, 20));
  await appB.win.PetSync.check(); // establish synced uidMeta

  appB.cloud.petUserSaves.uid_a = {
    v: 1,
    ts: Date.now() + 99999,
    dev: 'dev_stale_other_tab',
    friendCode: 'FC112233',
    payload: JSON.stringify(degradedCloud)
  };
  let conflictPromptsC = 0;
  appB.win.PetSync._setChooser(() => { conflictPromptsC++; return 'local'; });
  await appB.win.PetSync.check();
  assert.strictEqual(conflictPromptsC, 1, 'Cloud snapshot with fewer pets/lower level MUST trigger conflict prompt instead of silently wiping local progress');
  assert.strictEqual(appB.win.PetUI.state().pets.length, 3, 'Choosing local keeps all 3 pets');
  assert.strictEqual(JSON.parse(appB.cloud.petUserSaves.uid_a.payload).pets.length, 3, 'Choosing local repairs cloud back to 3 pets');

  // 5. Scenario D: Admin coin grant (dev: "admin_local_*") MUST still sync smoothly without false conflict!
  const adminBoosted = JSON.parse(appB.cloud.petUserSaves.uid_a.payload);
  adminBoosted.coins = 5920;
  appB.cloud.petUserSaves.uid_a = {
    v: 1,
    ts: Date.now() + 199999,
    dev: 'admin_local_' + Date.now(),
    friendCode: 'FC112233',
    payload: JSON.stringify(adminBoosted)
  };
  let conflictPromptsAdmin = 0;
  appB.win.PetSync._setChooser(() => { conflictPromptsAdmin++; return 'later'; });
  await appB.win.PetSync.check();
  assert.strictEqual(conflictPromptsAdmin, 0, 'Admin remote coin grant must apply cleanly without conflict prompt');
  assert.strictEqual(appB.win.PetUI.state().coins, 5920, 'Admin coin boost must update guarded coins to 5920');

  // 6. Scenario E: Unbound guest player signs into an account that already had an old 1-pet cloud test doc (different test owner) -> MUST NOT silently wipe guest progress!
  const oldTestOwnerSave = JSON.parse(JSON.stringify(frozenLegacyV1));
  oldTestOwnerSave.owner.friendCode = 'OLDTEST1';
  const appE = bootFullApp({
    lsInit: {
      vetpet_dev: 'dev_guest_phone',
      vetpet_v1: JSON.stringify(richAccountSave)
    },
    cloudInit: {
      petUserSaves: {
        uid_e: { v: 1, ts: 2000, dev: 'dev_old_test', friendCode: 'OLDTEST1', payload: JSON.stringify(oldTestOwnerSave) }
      }
    },
    deferAuthMs: true
  });
  let conflictPromptsE = 0;
  appE.win.PetSync._setChooser(() => { conflictPromptsE++; return 'local'; });
  appE.resolveAuth({ uid: 'uid_e', email: 'vete@ntu.edu.tw', isAnonymous: false });
  await new Promise((r) => setTimeout(r, 30));
  await appE.win.PetSync.check();
  assert.strictEqual(conflictPromptsE, 1, 'Signing in with unbound rich guest save against old cloud doc MUST ask instead of silently wiping guest progress');
  assert.strictEqual(appE.win.PetUI.state().pets.length, 3, 'Guest progress must be preserved and bound to account');
  assert.strictEqual(JSON.parse(appE.cloud.petUserSaves.uid_e.payload).pets.length, 3, 'Cloud must now hold the 3-pet progress');

  // 7. Scenario F: High-Water-Mark Vault & One-Click Recovery rescues a victim whose main save was previously rolled back!
  const appF = bootFullApp({
    lsInit: {
      pet_auth_last_uid: 'uid_victim',
      vetpet_u_uid_victim: JSON.stringify(frozenLegacyV1),
      vetpet_v1_pre_sync: JSON.stringify(richAccountSave)
    },
    cloudInit: {},
    deferAuthMs: false
  });
  const snaps = appF.win.PetStore.listRecoverySnapshots(appF.win.PetUI.state());
  const best = snaps.find((x) => x.sameOwner && x.richerThanCurrent);
  assert(best, 'Recovery scanner MUST detect richer pre-sync / backup snapshot for victim');
  assert.strictEqual(best.metrics.pets, 3, 'Detected recovery snapshot must have all 3 pets');
  appF.win.PetUI.recoverState(best.state, best.label);
  assert.strictEqual(appF.win.PetUI.state().pets.length, 3, 'One-click recovery must restore all 3 pets');
  assert.strictEqual(appF.win.PetUI.state().coins, 920, 'One-click recovery must restore 920 coins');

  // 8. Scenario G: Firebase Quota Exceeded (resource-exhausted)!
  // Must save 100% locally FIRST, auto-rescue blank vetpet_u_<uid> from vetpet_v1 without Firestore, and enter quota backoff!
  let quotaReads = 0;
  const appG = bootFullApp({
    lsInit: {
      vetpet_dev: 'dev_quota_victim',
      vetpet_v1: JSON.stringify(richAccountSave),
      // Simulate a victim whose vetpet_u_<uid> was previously overwritten with empty owner:null when Firestore threw resource-exhausted!
      vetpet_u_uid_quota: JSON.stringify({ v: 1, owner: null, coins: 100, pets: [] })
    },
    cloudInit: {},
    deferAuthMs: true
  });
  appG.win.db = {
    collection: () => ({
      doc: () => ({
        get: () => {
          quotaReads++;
          const err = new Error('Quota exceeded.');
          err.code = 'resource-exhausted';
          return Promise.reject(err);
        },
        set: () => {
          const err = new Error('Quota exceeded.');
          err.code = 'resource-exhausted';
          return Promise.reject(err);
        }
      })
    })
  };
  appG.resolveAuth({ uid: 'uid_quota', email: 'quota@ntu.edu.tw', isAnonymous: false });
  await new Promise((r) => setTimeout(r, 30));
  await appG.win.PetSync.check();

  assert.strictEqual(appG.win.PetUI.state().pets.length, 3, 'Even when Firebase throws resource-exhausted, local progress MUST have all 3 pets!');
  assert.strictEqual(appG.win.PetUI.state().coins, 920, 'Even when Firebase throws resource-exhausted, local coins MUST be 920!');
  assert.strictEqual(JSON.parse(appG.lsData.vetpet_u_uid_quota).pets.length, 3, 'localStorage vetpet_u_uid_quota MUST be saved immediately before/without Firebase!');

  // Answering a quiz question while Firebase is over quota MUST save locally immediately AND not hammer Firestore!
  const readsAfterFirstQuotaHit = quotaReads;
  const awarded = appG.win.PetUI.onCorrect('115_a_q1', true);
  assert.strictEqual(awarded, 1, 'Quiz coin award must work offline / over quota');
  assert.strictEqual(JSON.parse(appG.lsData.vetpet_u_uid_quota).coins, 921, 'New coin MUST be persisted to localStorage immediately even when Firebase is over quota!');
  assert(appG.lsData.vetpet_dirty_uid_quota, 'Dirty flag must be persisted in localStorage so it syncs automatically once quota resets');
  await appG.win.PetSync.check();
  assert.strictEqual(quotaReads, readsAfterFirstQuotaHit, 'Quota circuit breaker MUST stop hammering Firestore during cooldown');

  console.log('PASS: Service Worker update / Firebase quota-exceeded local-first / auth race / cloud regression / HWM recovery tests all passed!');
  process.exit(0);
})().catch((err) => {
  console.error('FAIL: pet-sw-update-no-data-loss.cjs', err);
  process.exit(1);
});
