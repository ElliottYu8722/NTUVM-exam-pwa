/* pet-store.js  本機存檔（依帳號隔離）、高水位防覆蓋備份、備份匯出入與金幣保護 */
(function (root) {
  'use strict';
  var KEY = 'vetpet_v1';
  var KEY_BAK = 'vetpet_v1_bak';
  var KEY_HWM = 'vetpet_hwm_guest';
  var KEY_SIG = 'vetpet_sig';
  var BOUND_UID_KEY = 'vetpet_v1_bound_uid';
  var ADMIN_EMAIL = 'gene22.tw@gmail.com';
  var TRUSTED_SCRIPT_RE = /(?:pet-[a-z0-9-]+|app)\.js/i;
  var UNTRUSTED_FRAME_RE = /(?:^|[@(\s])(?:<anonymous>:\d+|VM\d+:\d+|debugger eval code|eval code)(?:$|[:)\s])/i;
  var NATIVE_FRAME_RE = /\[native code\]/i;
  var BARE_GLOBAL_RE = /^\s*global code@?\s*$/i;
  var internalCoinBypass = 0;

  function currentUid() {
    try {
      if (root.PetAuth) {
        if (typeof root.PetAuth.uid === 'function') {
          var u = String(root.PetAuth.uid() || '');
          if (u) return u;
        }
        if (typeof root.PetAuth.ready === 'function' && root.PetAuth.ready()) {
          return '';
        }
        if (typeof root.PetAuth.expectedUid === 'function') {
          return String(root.PetAuth.expectedUid() || '');
        }
      }
      try {
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('pet_auth_guest_mode') === '1') return '';
      } catch (eG) {}
      return String(localStorage.getItem('pet_auth_last_uid') || '');
    } catch (e) { return ''; }
  }
  function keysFor(u) {
    if (u) {
      return {
        main: 'vetpet_u_' + u,
        bak: 'vetpet_u_' + u + '_bak',
        hwm: 'vetpet_hwm_' + u,
        sig: 'vetpet_sig_' + u
      };
    }
    return { main: KEY, bak: KEY_BAK, hwm: KEY_HWM, sig: KEY_SIG };
  }
  function getBoundUid() {
    try { return String(localStorage.getItem(BOUND_UID_KEY) || ''); } catch (e) { return ''; }
  }
  function setBoundUid(u) {
    try {
      if (u) localStorage.setItem(BOUND_UID_KEY, String(u));
      else localStorage.removeItem(BOUND_UID_KEY);
    } catch (e) {}
  }
  function isAdmin() {
    try {
      return !!(root.PetAuth && root.PetAuth.isSignedIn && root.PetAuth.isSignedIn() &&
        String(root.PetAuth.email() || '').toLowerCase() === ADMIN_EMAIL);
    } catch (e) { return false; }
  }
  function isBrowserEnv() {
    try {
      return typeof location !== 'undefined' && (location.protocol === 'https:' || location.protocol === 'http:');
    } catch (e) { return false; }
  }
  function isTrustedCaller() {
    if (internalCoinBypass > 0 || !isBrowserEnv() || isAdmin()) return true;
    var stack = '';
    try { stack = String((new Error()).stack || ''); } catch (e) { return false; }
    var lines = stack.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var callerLines = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (i === 0 && /^Error\b/i.test(line)) continue;
      if (/pet-store\.js/i.test(line) && !callerLines.length) continue;
      if (NATIVE_FRAME_RE.test(line) && !callerLines.length) continue;
      callerLines.push(line);
    }
    if (!callerLines.length) return false;
    var top = callerLines[0];
    if (UNTRUSTED_FRAME_RE.test(top) || BARE_GLOBAL_RE.test(top)) return false;
    if (!TRUSTED_SCRIPT_RE.test(top)) return false;
    return true;
  }
  function withTrustedCoins(fn) {
    internalCoinBypass++;
    try { return fn(); }
    finally { internalCoinBypass = Math.max(0, internalCoinBypass - 1); }
  }
  function coinHash(fc, coins) {
    var c = Math.max(0, Math.floor(Number(coins) || 0));
    var str = 'ntuvm_c9x|' + String(fc || '') + '|' + String(c);
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : ((h * 16777619) >>> 0);
    }
    return (h >>> 0).toString(36);
  }
  function guardState(s) {
    if (!s || typeof s !== 'object' || s.__coinsGuarded) return s;
    var val = Math.max(0, Math.floor(Number(s.coins) || 0));
    try {
      Object.defineProperty(s, 'coins', {
        enumerable: true,
        configurable: false,
        get: function () { return val; },
        set: function (v) {
          if (!isTrustedCaller()) {
            if (typeof console !== 'undefined' && console.warn) {
              console.warn('⛔ 金幣受保護，僅限管理員修改');
            }
            return;
          }
          val = Math.max(0, Math.floor(Number(v) || 0));
        }
      });
      Object.defineProperty(s, '__coinsGuarded', {
        enumerable: false,
        configurable: false,
        writable: false,
        value: true
      });
    } catch (e) {}
    return s;
  }
  function progressMetrics(s) {
    if (!s || typeof s !== 'object' || !s.owner) {
      return { hasOwner: 0, level: 0, pets: 0, unlocked: 0, actions: 0, coins: 0, explicitResetTs: Number(s && s.explicitResetTs) || 0, score: 0 };
    }
    var level = Math.max(1, Number(s.owner.level) || 1);
    var petsArr = Array.isArray(s.pets) ? s.pets : [];
    var pets = petsArr.length;
    var unlocked = (s.roomExpanded ? 5 : 0) + Object.keys(s.roomItems || {}).length;
    for (var i = 0; i < petsArr.length; i++) {
      var p = petsArr[i] || {};
      var it = p.items || {};
      if (it.harness) unlocked++;
      if (it.stroller) unlocked++;
      if (it.toy) unlocked++;
      if (it.scratcher) unlocked++;
      if (it.uvb) unlocked++;
      if (it.bubble) unlocked++;
      if (p.neutered) unlocked++;
      var cl = it.clothes || {};
      for (var ck in cl) if (cl[ck]) unlocked++;
      var tr = p.tricks || {};
      for (var tk in tr) if (tr[tk]) unlocked++;
      if (p.autoFeeder && p.autoFeeder.count > 0) unlocked += Number(p.autoFeeder.count) || 0;
    }
    var st = s.stats || {};
    var actions = (Number(st.quizCorrect) || 0) +
      (Number(st.meals) || 0) +
      (Number(st.canned) || 0) +
      (Number(st.snacks) || 0) +
      (Number(st.walks) || 0) +
      Object.keys(s.quizSeen || {}).length +
      Object.keys(s.examRecSeen || {}).length +
      (Array.isArray(s.studyLog) ? s.studyLog.length * 5 : 0) +
      (Array.isArray(s.friends) ? s.friends.length * 2 : 0);
    var coins = Math.max(0, Math.floor(Number(s.coins) || 0));
    var score = 100000 + level * 20000 + pets * 15000 + unlocked * 800 + actions * 25 + Math.min(coins, 500000);
    return {
      hasOwner: 1,
      level: level,
      pets: pets,
      unlocked: unlocked,
      actions: actions,
      coins: coins,
      explicitResetTs: Number(s.explicitResetTs) || 0,
      updatedTs: Number(s.updatedTs) || 0,
      score: score
    };
  }
  function isRegression(baseState, nextState) {
    if (!baseState || !baseState.owner) return false;
    var b = progressMetrics(baseState);
    var n = progressMetrics(nextState);
    if (n.explicitResetTs && n.explicitResetTs > b.explicitResetTs) return false;
    if (!n.hasOwner) return true;
    if (n.level < b.level) return true;
    if (n.pets < b.pets) return true;
    if (n.unlocked < b.unlocked) return true;
    if (n.actions < b.actions) return true;
    if (n.level === b.level && n.pets === b.pets && n.unlocked === b.unlocked && n.actions === b.actions && n.coins + 60 < b.coins) {
      return true;
    }
    return false;
  }
  function parseRawState(raw, sigKey) {
    if (!raw) return null;
    try {
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.pets)) return null;
      if (sigKey && !isAdmin()) {
        try {
          var sigRaw = localStorage.getItem(sigKey);
          if (sigRaw) {
            var sig = JSON.parse(sigRaw);
            var fc = s.owner ? (s.owner.friendCode || '') : '';
            if (sig && typeof sig.c === 'number' && sig.h === coinHash(fc, sig.c)) {
              if (s.coins !== sig.c) s.coins = sig.c;
            }
          }
        } catch (e2) {}
      }
      return s;
    } catch (e) { return null; }
  }
  function loadFromKeys(k) {
    try {
      var s = parseRawState(localStorage.getItem(k.main), k.sig);
      if (s) return s;
      // 若主存檔意外損毀，自動退回同帳號備份槽救援
      var bak = parseRawState(localStorage.getItem(k.bak), '');
      if (bak) return bak;
      var hwm = k.hwm ? parseRawState(localStorage.getItem(k.hwm), '') : null;
      return hwm || null;
    } catch (e) { return null; }
  }
  function load() {
    return loadFromKeys(keysFor(currentUid()));
  }
  function loadGuest() {
    return loadFromKeys(keysFor(''));
  }
  function loadForUid(u) {
    return u ? loadFromKeys(keysFor(u)) : loadGuest();
  }
  function save(s, opts) {
    opts = opts || {};
    try {
      if (s && typeof s === 'object') {
        var nowTs = Date.now();
        if (!opts.passive) {
          s.updatedTs = nowTs;
        }
        if (!s.lastTs || nowTs > s.lastTs) s.lastTs = nowTs;
      }
      var u = opts.uid != null ? String(opts.uid) : currentUid();
      var k = keysFor(u);
      var raw = JSON.stringify(s);
      var prev = null;
      try { prev = localStorage.getItem(k.main); } catch (e0) {}
      try {
        localStorage.setItem(k.main, raw);
      } catch (eMain) {
        try { localStorage.removeItem(k.bak); } catch (e1) {}
        try { localStorage.removeItem('vetpet_v1_pre_sync'); } catch (e2) {}
        try {
          localStorage.setItem(k.main, raw);
        } catch (eMain2) {
          try { if (k.hwm) localStorage.removeItem(k.hwm); } catch (e3) {}
          localStorage.setItem(k.main, raw);
        }
      }
      if (prev && prev !== raw) {
        try {
          var prevParsed = parseRawState(prev, '');
          // 若前一份存檔進度顯著較高且非使用者主動重置，優先鎖進高水位保護槽，避免被連續 save 洗掉
          if (prevParsed && prevParsed.owner && k.hwm && !opts.allowShrink && isRegression(prevParsed, s)) {
            var curHwm0 = parseRawState(localStorage.getItem(k.hwm), '');
            if (!curHwm0 || !isRegression(curHwm0, prevParsed)) {
              try { localStorage.setItem(k.hwm, prev); } catch (eH0) {}
            }
          }
        } catch (ePrev) {}
        try { localStorage.setItem(k.bak, prev); } catch (eBak) {}
      }
      if (s && s.owner && k.hwm) {
        try {
          var curHwm = parseRawState(localStorage.getItem(k.hwm), '');
          var sameFc = !!(curHwm && curHwm.owner && curHwm.owner.friendCode === s.owner.friendCode);
          if (!curHwm || !curHwm.owner || opts.allowShrink || !sameFc || !isRegression(curHwm, s)) {
            localStorage.setItem(k.hwm, raw);
          }
        } catch (eHwm) {}
      }
      try {
        var fc = s && s.owner ? (s.owner.friendCode || '') : '';
        var c = Math.max(0, Math.floor(Number(s && s.coins) || 0));
        localStorage.setItem(k.sig, JSON.stringify({ c: c, h: coinHash(fc, c) }));
      } catch (e4) {}
      return true;
    } catch (e) { return false; }
  }
  function listRecoverySnapshots(curState) {
    var u = currentUid();
    var k = keysFor(u);
    var slots = [
      { key: k.hwm, label: '帳號高水位保護備份' },
      { key: k.bak, label: '帳號上一份本機備份' },
      { key: 'vetpet_v1_pre_sync', label: '雲端同步前自動備份' },
      { key: KEY, label: '未登入本機存檔槽' },
      { key: KEY_BAK, label: '未登入上一份備份' },
      { key: KEY_HWM, label: '未登入高水位備份' }
    ];
    var seenKeys = {};
    var seenSigs = {};
    var out = [];
    var curFc = (curState && curState.owner && curState.owner.friendCode) || '';
    for (var i = 0; i < slots.length; i++) {
      var sl = slots[i];
      if (!sl.key || seenKeys[sl.key]) continue;
      seenKeys[sl.key] = 1;
      var raw = null;
      try { raw = localStorage.getItem(sl.key); } catch (e) { raw = null; }
      var parsed = parseRawState(raw, '');
      if (!parsed || !parsed.owner) continue;
      var m = progressMetrics(parsed);
      var dedup = [
        parsed.owner.friendCode || '',
        m.level, m.pets, m.unlocked, m.actions, m.coins
      ].join('|');
      if (seenSigs[dedup]) continue;
      seenSigs[dedup] = 1;
      var richer = curState ? isRegression(parsed, curState) : true;
      var sameOwner = !curFc || parsed.owner.friendCode === curFc;
      out.push({
        key: sl.key,
        label: sl.label,
        state: parsed,
        metrics: m,
        sameOwner: sameOwner,
        richerThanCurrent: richer,
        ts: Math.max(Number(parsed.updatedTs) || 0, Number(parsed.lastTs) || 0)
      });
    }
    out.sort(function (a, b) {
      if (a.sameOwner !== b.sameOwner) return a.sameOwner ? -1 : 1;
      return b.metrics.score - a.metrics.score;
    });
    return out;
  }
  function exportJson(s) {
    var out = JSON.parse(JSON.stringify(s));
    var fc = out && out.owner ? (out.owner.friendCode || '') : '';
    out._coinSig = coinHash(fc, out.coins);
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var d = new Date();
    a.href = URL.createObjectURL(blob);
    a.download = 'pet-backup-' + d.getFullYear() + (d.getMonth() + 1) + d.getDate() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function parseBackup(text) {
    try {
      var s = JSON.parse(text);
      if (!s || s.v !== 1 || !Array.isArray(s.pets) || !s.owner) return null;
      if (typeof s.coins !== 'number') return null;
      if (typeof s._coinSig === 'string' && !isAdmin()) {
        var fc = s.owner.friendCode || '';
        if (s._coinSig !== coinHash(fc, s.coins)) return null;
      }
      delete s._coinSig;
      if (!s.quizSeen) s.quizSeen = {};
      if (!s.stats) s.stats = { quizCorrect: 0 };
      return s;
    } catch (e) { return null; }
  }
  function requestPersist() {
    if (navigator.storage && navigator.storage.persist) {
      return navigator.storage.persist().catch(function () { return false; });
    }
    return Promise.resolve(false);
  }
  root.PetStore = {
    load: load,
    loadGuest: loadGuest,
    loadForUid: loadForUid,
    getBoundUid: getBoundUid,
    setBoundUid: setBoundUid,
    save: save,
    exportJson: exportJson,
    parseBackup: parseBackup,
    requestPersist: requestPersist,
    guard: guardState,
    withTrustedCoins: withTrustedCoins,
    progressMetrics: progressMetrics,
    isRegression: isRegression,
    listRecoverySnapshots: listRecoverySnapshots
  };
})(window);
