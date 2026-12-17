/* pet-store.js  本機存檔（依帳號隔離）、備份匯出入與金幣保護 */
(function (root) {
  'use strict';
  var KEY = 'vetpet_v1';
  var KEY_BAK = 'vetpet_v1_bak';
  var KEY_SIG = 'vetpet_sig';
  var BOUND_UID_KEY = 'vetpet_v1_bound_uid';
  var ADMIN_EMAIL = 'gene22.tw@gmail.com';
  var TRUSTED_SCRIPT_RE = /(?:pet-(?:core|ui|store|sync|room|battle|discuss|play|social|lobby|leaderboard|campus|auth)|app)\.js/i;
  var UNTRUSTED_FRAME_RE = /(?:^|[@(\s])(?:<anonymous>:\d+|VM\d+:\d+|debugger eval code|eval code)(?:$|[:)\s])/i;
  var NATIVE_FRAME_RE = /\[native code\]/i;
  var BARE_GLOBAL_RE = /^\s*global code@?\s*$/i;

  function currentUid() {
    try {
      return (root.PetAuth && typeof root.PetAuth.uid === 'function') ? String(root.PetAuth.uid() || '') : '';
    } catch (e) { return ''; }
  }
  function keysFor(u) {
    if (u) {
      return {
        main: 'vetpet_u_' + u,
        bak: 'vetpet_u_' + u + '_bak',
        sig: 'vetpet_sig_' + u
      };
    }
    return { main: KEY, bak: KEY_BAK, sig: KEY_SIG };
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
    if (!isBrowserEnv() || isAdmin()) return true;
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
    if (!TRUSTED_SCRIPT_RE.test(callerLines[0])) return false;
    for (var j = 0; j < callerLines.length; j++) {
      if (UNTRUSTED_FRAME_RE.test(callerLines[j]) || BARE_GLOBAL_RE.test(callerLines[j])) return false;
    }
    return true;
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
  function loadFromKeys(k) {
    try {
      var raw = localStorage.getItem(k.main);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (!s || s.v !== 1 || !Array.isArray(s.pets)) return null;
      if (!isAdmin()) {
        try {
          var sigRaw = localStorage.getItem(k.sig);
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
  function load() {
    return loadFromKeys(keysFor(currentUid()));
  }
  function loadGuest() {
    return loadFromKeys(keysFor(''));
  }
  function loadForUid(u) {
    return u ? loadFromKeys(keysFor(u)) : loadGuest();
  }
  function save(s) {
    try {
      if (s && typeof s === 'object') {
        var nowTs = Date.now();
        s.updatedTs = nowTs;
        if (!s.lastTs || nowTs > s.lastTs) s.lastTs = nowTs;
      }
      var k = keysFor(currentUid());
      var raw = JSON.stringify(s);
      var prev = null;
      try { prev = localStorage.getItem(k.main); } catch (e0) {}
      try {
        localStorage.setItem(k.main, raw);
      } catch (eMain) {
        try { localStorage.removeItem(k.bak); } catch (e1) {}
        try { localStorage.removeItem('vetpet_v1_pre_sync'); } catch (e2) {}
        localStorage.setItem(k.main, raw);
      }
      if (prev && prev !== raw) {
        try { localStorage.setItem(k.bak, prev); } catch (eBak) {}
      }
      try {
        var fc = s && s.owner ? (s.owner.friendCode || '') : '';
        var c = Math.max(0, Math.floor(Number(s && s.coins) || 0));
        localStorage.setItem(k.sig, JSON.stringify({ c: c, h: coinHash(fc, c) }));
      } catch (e3) {}
      return true;
    } catch (e) { return false; }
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
    guard: guardState
  };
})(window);
