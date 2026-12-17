'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEnv({ failMetaWrite = false, cloudDoc = null, localState = null, uid = 'uid_test_1', devId = 'dev_local' }) {
  const lsData = { vetpet_dev: devId };
  let scheduledDelays = [];
  const docListeners = {};
  const winListeners = {};
  const ls = {
    _data: lsData,
    getItem(k) { return Object.prototype.hasOwnProperty.call(lsData, k) ? lsData[k] : null; },
    setItem(k, v) {
      if (failMetaWrite && k.indexOf('vetpet_uid_sync') === 0) {
        throw new Error('QuotaExceededError');
      }
      lsData[k] = String(v);
    },
    removeItem(k) { delete lsData[k]; }
  };

  let cloud = cloudDoc ? JSON.parse(JSON.stringify(cloudDoc)) : null;
  let pushCount = 0;
  const state = JSON.parse(JSON.stringify(localState));
  const toasts = [];
  const db = {
    collection: () => ({
      doc: () => ({
        get: () => Promise.resolve({
          exists: !!cloud,
          data: () => cloud && JSON.parse(JSON.stringify(cloud))
        }),
        set: (v) => {
          pushCount++;
          cloud = JSON.parse(JSON.stringify(v));
          return Promise.resolve();
        }
      })
    })
  };

  const document = {
    readyState: 'complete',
    hidden: false,
    body: { appendChild() {} },
    querySelector: () => null,
    createElement: () => ({ style: {}, appendChild() {}, addEventListener() {}, remove() {} }),
    addEventListener(type, fn) { (docListeners[type] = docListeners[type] || []).push(fn); }
  };

  const win = {
    document,
    localStorage: ls,
    db,
    PetAuth: { uid: () => uid, email: () => 'test@ntu.edu.tw', onChange() {} },
    PetCore: {
      migrate: (s) => {
        if (!s.roomItems) s.roomItems = {};
        if (typeof s.roomExpanded !== 'boolean') s.roomExpanded = false;
        if (!s.examRecSeen) s.examRecSeen = {};
        return s;
      }
    },
    PetStore: { save() {} },
    PetUI: {
      state: () => state,
      toast: (m) => toasts.push(m),
      save() { win.PetStore.save(state); },
      refresh() { state.lastTs = Date.now(); win.PetStore.save(state); }
    },
    addEventListener(type, fn) { (winListeners[type] = winListeners[type] || []).push(fn); },
    removeEventListener() {}
  };
  win.window = win;
  win.globalThis = win;

  let nextTimerId = 1;
  const ctx = Object.assign(win, {
    document, localStorage: ls, console, Math, Date, Object, Array, String, Number, Boolean, Promise,
    setTimeout: (fn, ms) => { scheduledDelays.push(ms); return nextTimerId++; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {}
  });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-sync.js'), 'utf8'), ctx);
  return {
    win, document, state, ls, lsData, toasts, docListeners, winListeners,
    getCloud: () => cloud,
    getPushCount: () => pushCount,
    getScheduledDelays: () => scheduledDelays.slice(),
    resetScheduled: () => { scheduledDelays = []; }
  };
}

function testPetStoreQuotaRecovery() {
  const data = {
    vetpet_u_u1: JSON.stringify({ v: 1, coins: 10, pets: [] }),
    vetpet_u_u1_bak: 'OLD_BIG_BAK',
    vetpet_v1_pre_sync: 'OLD_BIG_PRE_SYNC'
  };
  let mainWrites = 0;
  const ls = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null),
    setItem: (k, v) => {
      if (k === 'vetpet_u_u1_bak') throw new Error('QuotaExceededError on bak');
      if (k === 'vetpet_u_u1' && mainWrites === 0 && (data.vetpet_u_u1_bak || data.vetpet_v1_pre_sync)) {
        mainWrites++;
        throw new Error('QuotaExceededError on first main write');
      }
      data[k] = String(v);
    },
    removeItem: (k) => { delete data[k]; }
  };
  const win = {
    localStorage: ls,
    PetAuth: { uid: () => 'u1', isSignedIn: () => true, email: () => 'gene22.tw@gmail.com' }
  };
  win.window = win;
  const ctx = Object.assign(win, { localStorage: ls, console, Math, Object, Array, String, Number, Boolean, JSON });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-store.js'), 'utf8'), ctx);

  const ok = win.PetStore.save({ v: 1, coins: 999, owner: { friendCode: 'FC1' }, pets: [{ id: 'p1' }] });
  assert.strictEqual(ok, true, 'PetStore.save must recover from QuotaExceededError by evicting old backups');
  assert.strictEqual(JSON.parse(data.vetpet_u_u1).coins, 999, 'Updated main state MUST be persisted');
  assert.strictEqual(data.vetpet_u_u1_bak, undefined, 'Old backup must be evicted when quota is tight');
  assert.strictEqual(data.vetpet_v1_pre_sync, undefined, 'Old pre-sync backup must be evicted when quota is tight');
}

(async function run() {
  testPetStoreQuotaRecovery();

  const cloudState = {
    v: 1, coins: 350, lastTs: 1000,
    owner: { name: '小明', friendCode: 'AAAA1111', recoveryCode: 'ABCD-1234-EFGH' },
    pets: [{ id: 'p1', breedId: 'ash', name: '美短' }]
  };
  const localDifferent = {
    v: 1, coins: 120, lastTs: Date.now() + 5000,
    owner: { name: '小明', friendCode: 'AAAA1111', recoveryCode: 'ABCD-1234-EFGH' },
    pets: [{ id: 'p1', breedId: 'ash', name: '美短' }]
  };

  // Case 1: User clicks 'cloud' ("使用雲端進度") even when localStorage meta write throws QuotaExceededError
  const env1 = makeEnv({
    failMetaWrite: true,
    cloudDoc: { v: 1, ts: 2000, dev: 'dev_other', payload: JSON.stringify(cloudState) },
    localState: localDifferent
  });
  let conflictCalls1 = 0;
  env1.win.PetSync._setChooser(() => { conflictCalls1++; return 'cloud'; });
  env1.resetScheduled();
  await env1.win.PetSync.check();
  assert.strictEqual(conflictCalls1, 1, 'First check with different cloud/local should ask once');
  assert.strictEqual(env1.state.coins, 350, 'Must apply cloud state');
  assert.strictEqual(env1.getScheduledDelays().filter((d) => d === 1200 || d === 4000).length, 0, 'applyCloud must NOT schedule a follow-up sync check');

  // Subsequent checks MUST NOT pop up conflict again even though localStorage.setItem threw!
  await env1.win.PetSync.check();
  await env1.win.PetSync.check();
  assert.strictEqual(conflictCalls1, 1, 'Subsequent checks after choosing cloud MUST NOT show conflict popup again');

  // Case 2: Identical content with null meta & s.lastTs > v.ts -> ZERO conflict popup!
  const localSame = Object.assign({}, cloudState, { lastTs: Date.now() + 99999 });
  const env2 = makeEnv({
    failMetaWrite: false,
    cloudDoc: { v: 1, ts: 2000, dev: 'dev_other', payload: JSON.stringify(cloudState) },
    localState: localSame
  });
  let conflictCalls2 = 0;
  env2.win.PetSync._setChooser(() => { conflictCalls2++; return 'cloud'; });
  await env2.win.PetSync.check();
  assert.strictEqual(conflictCalls2, 0, 'Identical local & cloud content must NEVER trigger conflict modal');

  const savedMeta = JSON.parse(env2.lsData['vetpet_uid_sync_uid_test_1']);
  assert(savedMeta && typeof savedMeta.lastSig === 'string' && savedMeta.lastSig.startsWith('h1:'), 'lastSig must be compact h1 hash');
  assert(savedMeta.lastSig.length < 40, `lastSig must stay tiny (<40 chars), got ${savedMeta.lastSig.length}`);

  // Case 3: Making changes + swiping away page (visibilitychange hidden / pagehide) MUST immediately push to cloud!
  env2.resetScheduled();
  env2.state.coins = 480;
  env2.state.roomExpanded = true;
  env2.win.PetStore.save(env2.state);
  const delays = env2.getScheduledDelays();
  assert(delays.includes(1200) && delays.includes(4000), 'Saving must schedule fast 1200ms debounce AND 4000ms max-wait cap');

  // Simulate user swiping away PWA immediately before timers fire
  env2.document.hidden = true;
  (env2.docListeners.visibilitychange || []).forEach((fn) => fn());
  await new Promise((r) => setImmediate(r));
  assert(env2.getPushCount() >= 1, 'Swiping away (visibilitychange hidden) MUST immediately flush dirty state to cloud');
  const pushedPayload = JSON.parse(env2.getCloud().payload);
  assert.strictEqual(pushedPayload.coins, 480, 'Cloud must have updated coins immediately after flush');
  assert.strictEqual(pushedPayload.roomExpanded, true, 'Cloud must have updated roomExpanded immediately after flush');

  // Case 4: Clicking 'later' ("稍後再說") suppresses repeat popups for the same cloud snapshot
  const env3 = makeEnv({
    failMetaWrite: false,
    cloudDoc: { v: 1, ts: 3000, dev: 'dev_other', payload: JSON.stringify(cloudState) },
    localState: localDifferent
  });
  let conflictCalls3 = 0;
  env3.win.PetSync._setChooser(() => { conflictCalls3++; return 'later'; });
  await env3.win.PetSync.check();
  await env3.win.PetSync.check();
  await env3.win.PetSync.check();
  assert.strictEqual(conflictCalls3, 1, 'Choosing later must suppress repeat popups for the same cloud timestamp');

  console.log('PASS: pet-sync no-conflict-loop, fast upload, swipe-away flush, quota recovery & later cooldown tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-sync-no-conflict-loop.cjs', e);
  process.exit(1);
});
