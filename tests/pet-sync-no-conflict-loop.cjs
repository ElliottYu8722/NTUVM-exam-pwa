'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEnv({ failMetaWrite = false, cloudDoc = null, localState = null, uid = 'uid_test_1', devId = 'dev_local' }) {
  const lsData = { vetpet_dev: devId };
  let scheduledTimers = 0;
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
    addEventListener() {}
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
    addEventListener() {},
    removeEventListener() {}
  };
  win.window = win;
  win.globalThis = win;

  const ctx = Object.assign(win, {
    document, localStorage: ls, console, Math, Date, Object, Array, String, Number, Boolean, Promise,
    setTimeout: (fn, ms) => { if (ms === 6000) scheduledTimers++; return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {}
  });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-sync.js'), 'utf8'), ctx);
  return { win, state, ls, lsData, toasts, getCloud: () => cloud, getScheduled: () => scheduledTimers, resetScheduled: () => { scheduledTimers = 0; } };
}

(async function run() {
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
  await env1.win.PetSync.check();
  assert.strictEqual(conflictCalls1, 1, 'First check with different cloud/local should ask once');
  assert.strictEqual(env1.state.coins, 350, 'Must apply cloud state');
  assert.strictEqual(env1.getScheduled(), 0, 'applyCloud must NOT schedule a follow-up 6s sync check');

  // Subsequent checks MUST NOT pop up conflict again even though localStorage.setItem threw!
  await env1.win.PetSync.check();
  await env1.win.PetSync.check();
  assert.strictEqual(conflictCalls1, 1, 'Subsequent checks after choosing cloud MUST NOT show conflict popup again');

  // Case 2: Identical content with null meta & s.lastTs > v.ts (e.g. after C.tick on page load) -> ZERO conflict popup!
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

  // Verify stored meta lastSig is a compact hash (< 40 chars), NOT full JSON payload
  const savedMeta = JSON.parse(env2.lsData['vetpet_uid_sync_uid_test_1']);
  assert(savedMeta && typeof savedMeta.lastSig === 'string' && savedMeta.lastSig.startsWith('h1:'), 'lastSig must be compact h1 hash');
  assert(savedMeta.lastSig.length < 40, `lastSig must stay tiny (<40 chars), got ${savedMeta.lastSig.length}`);

  // Case 3: Clicking 'later' ("稍後再說") suppresses repeat popups for the same cloud snapshot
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

  console.log('PASS: pet-sync no-conflict-loop, compact hash sig, memory fallback & later cooldown tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: pet-sync-no-conflict-loop.cjs', e);
  process.exit(1);
});
