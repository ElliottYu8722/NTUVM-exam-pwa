/* pet-sync.js  雲端同步（帳號登入 petUserSaves/{uid} + 舊版還原碼 petSave/{還原碼} 相容） */
(function (root) {
  'use strict';
  var COL = 'petSave', UID_COL = 'petUserSaves', MKEY = 'vetpet_sync', UID_MKEY = 'vetpet_uid_sync', DKEY = 'vetpet_dev', BAK = 'vetpet_v1_pre_sync';
  var VOL = ['happy', 'happyTs'];
  var busy = false, busySince = 0, applying = false, pendingSync = false, pushT = 0, maxPushT = 0, retryT = 0, stMsg = '', lastOk = 0, chooser = null, modal = null;
  var memMeta = null, memUidMeta = {}, laterSkip = { ts: 0, until: 0 }, quotaBackoffUntil = 0, metaWriteDenied = false;
  var SYNC_TIMEOUT_MS = 12000;
  function withTimeout(p, ms) {
    return new Promise(function (resolve, reject) {
      var done = false, armed = false;
      var t = setTimeout(function () {
        if (done || !armed) return; done = true;
        reject(new Error('sync-timeout'));
      }, ms || SYNC_TIMEOUT_MS);
      armed = true;
      Promise.resolve(p).then(function (v) {
        if (done) return; done = true; clearTimeout(t); resolve(v);
      }, function (e) {
        if (done) return; done = true; clearTimeout(t); reject(e);
      });
    });
  }
  function isBusy() {
    if (!busy) return false;
    if (busySince && Date.now() - busySince > SYNC_TIMEOUT_MS + 3000) {
      busy = false; busySince = 0;
      return false;
    }
    return true;
  }

  function db() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function UI() { return root.PetUI; }
  function S() { var u = UI(); return u && u.state ? u.state() : null; }
  function authUid() { return (root.PetAuth && typeof root.PetAuth.uid === 'function') ? root.PetAuth.uid() : ''; }
  function authEmail() { return (root.PetAuth && typeof root.PetAuth.email === 'function') ? String(root.PetAuth.email() || '').trim().slice(0, 160) : ''; }
  function authDisplayName() { return (root.PetAuth && typeof root.PetAuth.displayName === 'function') ? String(root.PetAuth.displayName() || '').trim().slice(0, 80) : ''; }
  function authProvider() {
    if (root.PetAuth && typeof root.PetAuth.provider === 'function') return String(root.PetAuth.provider() || '').trim().slice(0, 40);
    var u = root.PetAuth && typeof root.PetAuth.user === 'function' ? root.PetAuth.user() : null;
    if (u && Array.isArray(u.providerData) && u.providerData.length) {
      for (var i = 0; i < u.providerData.length; i++) {
        if (u.providerData[i] && u.providerData[i].providerId === 'google.com') return 'google.com';
      }
      if (u.providerData[0] && u.providerData[0].providerId) return String(u.providerData[0].providerId).slice(0, 40);
    }
    return '';
  }
  function syncAccountMeta(u, existingDoc, s) {
    if (!u || !existingDoc || metaWriteDenied) return;
    if (quotaBackoffUntil && Date.now() < quotaBackoffUntil) return;
    var em = authEmail(), dn = authDisplayName(), prov = authProvider();
    var fc = (s && s.owner && s.owner.friendCode) ? String(s.owner.friendCode) : '';
    var patch = {}, dirty = false;
    if (em && existingDoc.email !== em) { patch.email = em; dirty = true; }
    if (dn && existingDoc.authDisplayName !== dn) { patch.authDisplayName = dn; dirty = true; }
    if (prov && existingDoc.authProvider !== prov) { patch.authProvider = prov; dirty = true; }
    if (fc && !existingDoc.friendCode) { patch.friendCode = fc; dirty = true; }
    if (!dirty) return;
    try {
      var r = uidRef(u);
      if (r && typeof r.update === 'function') {
        r.update(patch).catch(function (e) {
          var c = String((e && (e.code || e.message)) || '');
          if (/permission/i.test(c)) metaWriteDenied = true;
        });
      }
    } catch (e) {}
  }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function meta() { return jget(MKEY) || memMeta; }
  function setMeta(m) { memMeta = m || null; try { if (m) localStorage.setItem(MKEY, JSON.stringify(m)); else localStorage.removeItem(MKEY); } catch (e) {} }
  function uidMetaKey(u) { return UID_MKEY + '_' + u; }
  function uidMeta() { var u = authUid(); if (!u) return null; var m = jget(uidMetaKey(u)); if (m && m.uid === u) { memUidMeta[u] = m; return m; } if (memUidMeta[u] && memUidMeta[u].uid === u) return memUidMeta[u]; var leg = jget(UID_MKEY); return (leg && leg.uid === u) ? leg : null; }
  function setUidMeta(m) { var u = (m && m.uid) || authUid(); if (!u) return; if (m) memUidMeta[u] = m; else delete memUidMeta[u]; try { if (m) localStorage.setItem(uidMetaKey(u), JSON.stringify(m)); else localStorage.removeItem(uidMetaKey(u)); } catch (e) {} }
  var DIRTY_KEY = 'vetpet_dirty';
  function dirtyKey(u) { return u ? (DIRTY_KEY + '_' + u) : (DIRTY_KEY + '_code'); }
  function getDirtyTs(u) { try { return Number(localStorage.getItem(dirtyKey(u)) || 0) || 0; } catch (e) { return 0; } }
  function markDirty(u) { try { localStorage.setItem(dirtyKey(u), String(Date.now())); } catch (e) {} }
  function clearDirty(u) { try { localStorage.removeItem(dirtyKey(u)); } catch (e) {} }
  function dev() {
    var d = null; try { d = localStorage.getItem(DKEY); } catch (e) {}
    if (!d) { d = Math.random().toString(36).slice(2, 10) + Date.now().toString(36); try { localStorage.setItem(DKEY, d); } catch (e) {} }
    return d;
  }
  function norm(c) { return String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function pretty(c) { return c ? c.replace(/(.{4})(?=.)/g, '$1-') : ''; }
  function myCode() { var s = S(); return s && s.owner && s.owner.recoveryCode ? norm(s.owner.recoveryCode) : ''; }
  var ROOM_DECOR_KEY = 'vetpet_room_decor', ROOM_LIGHT_KEY = 'vetpet_room_light', DESK_NOTES_KEY = 'vetpet_desk_notes';
  function compactDecor(v) {
    if (!v || typeof v !== 'object') return null;
    var out = {};
    if (typeof v.quiltColor === 'string') out.quiltColor = v.quiltColor.slice(0, 16);
    if (typeof v.wallColor === 'string') out.wallColor = v.wallColor.slice(0, 16);
    if (typeof v.rugColor === 'string') out.rugColor = v.rugColor.slice(0, 16);
    if (typeof v.plantCount === 'number') out.plantCount = Math.max(0, Math.min(8, Math.round(v.plantCount)));
    if (typeof v.xmasTree === 'boolean') out.xmasTree = v.xmasTree;
    return Object.keys(out).length ? out : null;
  }
  function compactLight(v) {
    if (!v || typeof v !== 'object') return null;
    var out = {};
    if (typeof v.on === 'boolean') out.on = v.on;
    if (typeof v.brightness === 'number') out.brightness = Math.round(Math.max(0.15, Math.min(1.45, v.brightness)) * 100) / 100;
    if (typeof v.warmth === 'number') out.warmth = Math.round(Math.max(0, Math.min(1, v.warmth)) * 100) / 100;
    return Object.keys(out).length ? out : null;
  }
  function compactNotes(arr) {
    if (!Array.isArray(arr)) return null;
    return arr.slice(0, 24).map(function (n) {
      return {
        id: String((n && n.id) || '').slice(0, 24),
        text: String((n && n.text) || '').trim().slice(0, 120),
        color: (n && typeof n.color === 'string') ? n.color.slice(0, 16) : '#fff2a6',
        done: !!(n && n.done),
        ts: Number(n && n.ts) || 0
      };
    }).filter(function (n) { return !!n.text; });
  }
  function hydrateRoomFields(target) {
    if (!target || typeof target !== 'object') return target;
    if (!target.roomDecor) {
      var ld = compactDecor(jget(ROOM_DECOR_KEY));
      if (ld) target.roomDecor = ld;
    } else {
      target.roomDecor = compactDecor(target.roomDecor);
    }
    if (!target.roomLight) {
      var ll = compactLight(jget(ROOM_LIGHT_KEY));
      if (ll) target.roomLight = ll;
    } else {
      target.roomLight = compactLight(target.roomLight);
    }
    if (!Array.isArray(target.deskNotes)) {
      var ln = compactNotes(jget(DESK_NOTES_KEY));
      if (ln && ln.length) target.deskNotes = ln;
    } else {
      target.deskNotes = compactNotes(target.deskNotes);
    }
    return target;
  }
  function mirrorRoomFieldsToLocal(s) {
    try {
      if (s && s.roomDecor) localStorage.setItem(ROOM_DECOR_KEY, JSON.stringify(s.roomDecor));
      if (s && s.roomLight) localStorage.setItem(ROOM_LIGHT_KEY, JSON.stringify(s.roomLight));
      if (s && Array.isArray(s.deskNotes)) localStorage.setItem(DESK_NOTES_KEY, JSON.stringify(s.deskNotes));
    } catch (e) {}
  }
  function stableStringify(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
    var ks = Object.keys(v).sort(), parts = [];
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i];
      if (v[k] === undefined) continue;
      parts.push(JSON.stringify(k) + ':' + stableStringify(v[k]));
    }
    return '{' + parts.join(',') + '}';
  }
  function hashStr(str) {
    var h1 = 2166136261, h2 = 33554467;
    for (var i = 0; i < str.length; i++) {
      var ch = str.charCodeAt(i);
      h1 ^= ch; h1 = Math.imul ? Math.imul(h1, 16777619) : ((h1 * 16777619) >>> 0);
      h2 ^= ch; h2 = Math.imul ? Math.imul(h2, 16777213) : ((h2 * 16777213) >>> 0);
    }
    return 'h1:' + str.length + ':' + (h1 >>> 0).toString(36) + ':' + (h2 >>> 0).toString(36);
  }
  function sig(s) {
    var c = JSON.parse(JSON.stringify(s));
    delete c.__fromUnboundGuest;
    if (root.PetCore && root.PetCore.migrate) c = root.PetCore.migrate(c);
    c = hydrateRoomFields(c);
    delete c.lastTs; delete c.updatedTs; delete c.createdTs; delete c.syncTs; delete c.explicitResetTs; delete c.__fromUnboundGuest;
    (c.pets || []).forEach(function (p) { VOL.forEach(function (k) { delete p[k]; }); });
    return hashStr(stableStringify(c));
  }
  function parseCloudState(v) {
    try {
      var ns = JSON.parse(v && v.payload);
      if (!ns || ns.v !== 1 || !Array.isArray(ns.pets)) return null;
      return (root.PetCore && root.PetCore.migrate) ? root.PetCore.migrate(ns) : ns;
    } catch (e) { return null; }
  }
  function cloudSig(v) {
    var ns = parseCloudState(v);
    return ns ? sig(ns) : '';
  }
  function isAdminCloudWrite(v) {
    return !!(v && typeof v.dev === 'string' && v.dev.indexOf('admin_local_') === 0);
  }
  function wouldRegressLocal(localS, v) {
    if (!localS || !localS.owner) return false;
    if (isAdminCloudWrite(v)) return false;
    var cs = parseCloudState(v);
    if (!cs || !cs.owner) return true;
    var ST = root.PetStore;
    if (ST && typeof ST.isRegression === 'function') {
      return ST.isRegression(localS, cs);
    }
    if (((cs.owner && cs.owner.level) || 1) < ((localS.owner && localS.owner.level) || 1)) return true;
    if ((cs.pets || []).length < (localS.pets || []).length) return true;
    return false;
  }
  function toast(t) { if (UI() && UI().toast) UI().toast(t); }
  function ref(code) { return db().collection(COL).doc(code); }
  function uidRef(u) { return db().collection(UID_COL).doc(u); }
  function isQuotaErr(e) {
    var c = String((e && (e.code || e.message)) || '');
    return /resource-exhausted|quota/i.test(c);
  }
  function errText(e) {
    var c = String((e && (e.code || e.message)) || '');
    if (isQuotaErr(e)) return '雲端今日免費額度已滿，進度已完整保存在本機（額度重置後自動同步）';
    if (/permission/i.test(c)) return '雲端權限不足，請確認已登入帳號且 Firebase 規則已更新（本機已保存）';
    return '雲端連線失敗，已先保存在本機';
  }
  function summary(s) {
    var petNames = (s && Array.isArray(s.pets)) ? s.pets.slice(0, 4).map(function (p) { return p && p.name ? p.name : ''; }).filter(Boolean) : [];
    return {
      coins: (s && s.coins) || 0,
      pets: (s && Array.isArray(s.pets)) ? s.pets.length : 0,
      petNames: petNames,
      level: (s && s.owner && s.owner.level) || 1,
      name: (s && s.owner) ? s.owner.name : '',
      fc: (s && s.owner) ? (s.owner.friendCode || '') : ''
    };
  }
  function fmt(ts) { if (!ts) return '-'; var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; }; return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes()); }

  function cleanPayloadJson(s) {
    var clone = JSON.parse(JSON.stringify(s));
    delete clone.__fromUnboundGuest;
    return JSON.stringify(clone);
  }
  function doPush(code) {
    var s = hydrateRoomFields(S());
    if (!s || !s.owner) return Promise.resolve(false);
    delete s.__fromUnboundGuest;
    var ts = Date.now(), pushedSig = sig(s), payload = cleanPayloadJson(s);
    if (payload.length > 850000) { stMsg = '存檔太大，無法上傳'; return Promise.resolve(false); }
    return withTimeout(ref(code).set({ v: 1, ts: ts, payload: payload, dev: dev() })).then(function () {
      setMeta({ code: code, baseTs: ts, lastSig: pushedSig }); lastOk = ts; stMsg = '';
      var cur = S();
      if (cur && sig(cur) !== pushedSig) { markDirty(''); pendingSync = true; }
      else clearDirty('');
      return true;
    });
  }
  function doPushUid(u, quietToast) {
    var s = hydrateRoomFields(S());
    if (!s || !s.owner) return Promise.resolve(false);
    delete s.__fromUnboundGuest;
    var ts = Date.now(), pushedSig = sig(s), payload = cleanPayloadJson(s);
    if (payload.length > 850000) { stMsg = '存檔太大，無法上傳'; return Promise.resolve(false); }
    var baseDoc = { v: 1, ts: ts, payload: payload, dev: dev(), friendCode: s.owner.friendCode || '' };
    var fullDoc = Object.assign({}, baseDoc);
    var hasExtra = false;
    if (!metaWriteDenied) {
      var em = authEmail(), dn = authDisplayName(), prov = authProvider();
      if (em) { fullDoc.email = em; hasExtra = true; }
      if (dn) { fullDoc.authDisplayName = dn; hasExtra = true; }
      if (prov) { fullDoc.authProvider = prov; hasExtra = true; }
    }
    var writeP = withTimeout(uidRef(u).set(fullDoc));
    if (hasExtra) {
      writeP = writeP.catch(function (e) {
        var c = String((e && (e.code || e.message)) || '');
        if (/permission/i.test(c)) {
          metaWriteDenied = true;
          return withTimeout(uidRef(u).set(baseDoc));
        }
        throw e;
      });
    }
    return writeP.then(function () {
      setUidMeta({ uid: u, baseTs: ts, lastSig: pushedSig }); lastOk = ts; stMsg = '';
      if (quietToast) toast(quietToast);
      var cur = S();
      if (cur && sig(cur) !== pushedSig) { markDirty(u); pendingSync = true; }
      else clearDirty(u);
      return true;
    });
  }
  function applyCloud(v, code, why, asUid, allowShrink) {
    var s = S(), ns;
    try { ns = JSON.parse(v.payload); } catch (e) { stMsg = '雲端資料損毀'; return false; }
    if (!ns || ns.v !== 1 || !Array.isArray(ns.pets)) { stMsg = '雲端資料格式不對'; return false; }
    // 僅在目前本機確實有飼主資料時才寫入 pre_sync 備份，避免空狀態洗掉珍貴備份
    if (s && s.owner) {
      try { localStorage.setItem(BAK, cleanPayloadJson(s)); } catch (e) {}
    }
    var oldFc = s.owner ? s.owner.friendCode : '';
    clearTimeout(pushT); clearTimeout(maxPushT); maxPushT = 0; clearTimeout(retryT); retryT = 0;
    applying = true;
    try {
      var applyFn = function () {
        Object.keys(s).forEach(function (k) { if (k !== 'coins') delete s[k]; });
        var mig = root.PetCore && root.PetCore.migrate ? root.PetCore.migrate(ns) : ns;
        delete mig.__fromUnboundGuest;
        Object.keys(mig).forEach(function (k) { s[k] = mig[k]; });
      };
      if (root.PetStore && typeof root.PetStore.withTrustedCoins === 'function') {
        root.PetStore.withTrustedCoins(applyFn);
      } else {
        applyFn();
      }
      mirrorRoomFieldsToLocal(s);
      var saveOpts = (allowShrink || isAdminCloudWrite(v)) ? { allowShrink: true } : undefined;
      if (UI().refresh) UI().refresh(saveOpts); else if (UI().save) UI().save(saveOpts);
      if (root.PetRoom && root.PetRoom.current) {
        var curRoom = root.PetRoom.current();
        if (curRoom && curRoom.refreshFromState) { try { curRoom.refreshFromState(); } catch (e) {} }
      }
      var curSig = sig(s);
      if (asUid) { setUidMeta({ uid: asUid, baseTs: v.ts || 0, lastSig: curSig }); clearDirty(asUid); }
      else if (code) { setMeta({ code: code, baseTs: v.ts || 0, lastSig: curSig }); clearDirty(''); }
      laterSkip = { ts: 0, until: 0 };
    } finally {
      applying = false;
      clearTimeout(pushT); clearTimeout(maxPushT); maxPushT = 0;
    }
    lastOk = Date.now(); stMsg = '';
    if (root.PetSocial && oldFc !== (s.owner && s.owner.friendCode)) { try { root.PetSocial.stop(); root.PetSocial.start(); } catch (e) {} }
    if (why) toast(why);
    return true;
  }
  function askConflict(v, code, asUid) {
    var vts = Number(v && v.ts) || 0;
    if (laterSkip.ts === vts && Date.now() < laterSkip.until) return Promise.resolve(false);
    var info = { cloud: { ts: v.ts, sum: null }, local: { sum: summary(S()) } };
    try { info.cloud.sum = summary(JSON.parse(v.payload)); } catch (e) { info.cloud.sum = { coins: '?', pets: '?', name: '', level: '?' }; }
    var pick = chooser || showConflict;
    return Promise.resolve(pick(info)).then(function (r) {
      if (r === 'cloud') return applyCloud(v, code, '已改用雲端進度', asUid, true);
      if (r === 'local') {
        laterSkip = { ts: 0, until: 0 };
        var curS = S();
        if (curS && curS.__fromUnboundGuest) {
          delete curS.__fromUnboundGuest;
          if (asUid && root.PetStore && typeof root.PetStore.setBoundUid === 'function') root.PetStore.setBoundUid(asUid);
          if (UI() && UI().save) UI().save();
        }
        var p = asUid ? doPushUid(asUid) : doPush(code);
        return p.then(function (ok) { if (ok) toast('已用這台的進度覆蓋雲端'); return ok; });
      }
      if (r === 'later') laterSkip = { ts: vts, until: Date.now() + 600000 };
      return false;
    });
  }
  function finishBusy(r) {
    busy = false; busySince = 0;
    if (pendingSync) {
      pendingSync = false;
      setTimeout(check, 50);
    }
    return r;
  }
  function scheduleRetry(err) {
    clearTimeout(retryT);
    var delay = isQuotaErr(err) ? 900000 : 30000;
    if (isQuotaErr(err)) quotaBackoffUntil = Date.now() + delay;
    var armed = false;
    retryT = setTimeout(function () { if (!armed) return; retryT = 0; check(); }, delay);
    armed = true;
  }
  function checkUid(manual) {
    var d = db(), u = authUid(), s = S();
    if (!d || !u || !s) return Promise.resolve(false);
    if (!manual && quotaBackoffUntil && Date.now() < quotaBackoffUntil) return Promise.resolve(false);
    if (isBusy()) { pendingSync = true; return Promise.resolve(false); }
    busy = true; busySince = Date.now();
    clearTimeout(pushT); clearTimeout(maxPushT); maxPushT = 0;
    var m = uidMeta();
    var startSig = s.owner ? sig(s) : '';
    var startUpdTs = Math.max(s.updatedTs || 0, s.lastTs || 0);
    return withTimeout(uidRef(u).get()).then(function (snap) {
      if (authUid() !== u) return false;
      s = S();
      if (!s) return false;
      if (!snap.exists) {
        if (s.__fromUnboundGuest && s.owner) {
          delete s.__fromUnboundGuest;
          if (root.PetStore && typeof root.PetStore.setBoundUid === 'function') root.PetStore.setBoundUid(u);
          if (UI().refresh) UI().refresh(); else if (UI().save) UI().save();
          return doPushUid(u, '已將原有本機寵物進度自動備份到帳號雲端');
        }
        if (!s.owner) {
          var ST = root.PetStore;
          var bound0 = (ST && typeof ST.getBoundUid === 'function') ? ST.getBoundUid() : '';
          if (ST && typeof ST.loadGuest === 'function' && (!bound0 || bound0 === u)) {
            var g = ST.loadGuest();
            if (g && g.owner) {
              var adoptGuestFn = function () {
                var mig = root.PetCore && root.PetCore.migrate ? root.PetCore.migrate(g) : g;
                Object.keys(s).forEach(function (k) { if (k !== 'coins') delete s[k]; });
                Object.keys(mig).forEach(function (k) { s[k] = mig[k]; });
              };
              if (ST.withTrustedCoins) ST.withTrustedCoins(adoptGuestFn); else adoptGuestFn();
              if (ST.setBoundUid) ST.setBoundUid(u);
              if (UI().refresh) UI().refresh(); else if (UI().save) UI().save();
              return doPushUid(u, '已將原有本機寵物進度自動備份到帳號雲端');
            }
          }
          return false;
        }
        if (root.PetStore && typeof root.PetStore.getBoundUid === 'function' && !root.PetStore.getBoundUid()) {
          root.PetStore.setBoundUid(u);
        }
        return doPushUid(u, m ? '' : '已將原有寵物進度自動備份到帳號雲端');
      }
      var v = snap.data();
      // 避免刷新頁面後 PetUI 尚未重載帳號存檔時誤判 !s.owner 而覆蓋本機進度
      if (!s.owner && root.PetStore && typeof root.PetStore.loadForUid === 'function') {
        var savedU = root.PetStore.loadForUid(u);
        if (savedU && savedU.owner && UI() && typeof UI().reload === 'function') {
          UI().reload();
          s = S();
        }
      }
      // 若帳號槽尚無本機存檔，但未登入槽有未綁定進度，必須先與雲端比對/詢問，絕不靜默被舊雲端覆蓋
      if (!s.owner && root.PetStore && typeof root.PetStore.loadGuest === 'function') {
        var boundG = (typeof root.PetStore.getBoundUid === 'function') ? root.PetStore.getBoundUid() : '';
        if (!boundG || boundG === u) {
          var guestS = root.PetStore.loadGuest();
          if (guestS && guestS.owner) {
            var loadGuestIntoMem = function () {
              var migG = root.PetCore && root.PetCore.migrate ? root.PetCore.migrate(JSON.parse(JSON.stringify(guestS))) : JSON.parse(JSON.stringify(guestS));
              Object.keys(s).forEach(function (k) { if (k !== 'coins') delete s[k]; });
              Object.keys(migG).forEach(function (k) { s[k] = migG[k]; });
              s.__fromUnboundGuest = true;
            };
            if (root.PetStore.withTrustedCoins) root.PetStore.withTrustedCoins(loadGuestIntoMem); else loadGuestIntoMem();
          }
        }
      }
      if (!s.owner) {
        syncAccountMeta(u, v, parseCloudState(v));
        return applyCloud(v, '', '已從帳號雲端載入你的寵物進度', u);
      }
      var localSig = sig(s);
      var remoteSig = cloudSig(v);
      if (s.__fromUnboundGuest) {
        if (remoteSig && localSig === remoteSig) {
          delete s.__fromUnboundGuest;
          if (root.PetStore && typeof root.PetStore.setBoundUid === 'function') root.PetStore.setBoundUid(u);
          syncAccountMeta(u, v, s);
          return applyCloud(v, '', '', u);
        }
        return askConflict(v, '', u);
      }
      var localDirtyTs = getDirtyTs(u);
      var localTs = Math.max(s.updatedTs || 0, localDirtyTs);
      var mutatedDuringGet = !!(startSig && (localSig !== startSig || Math.max(s.updatedTs || 0, s.lastTs || 0) > startUpdTs));
      if (remoteSig && localSig === remoteSig) {
        setUidMeta({ uid: u, baseTs: v.ts || 0, lastSig: localSig });
        clearDirty(u);
        lastOk = Date.now(); stMsg = '';
        syncAccountMeta(u, v, s);
        return false;
      }
      var regressesLocal = wouldRegressLocal(s, v);
      if (!m) {
        var cs = parseCloudState(v);
        var sameFc = !!(cs && cs.owner && cs.owner.friendCode === s.owner.friendCode);
        var regressesCloud = !!(sameFc && cs && root.PetStore && root.PetStore.isRegression && root.PetStore.isRegression(cs, s));
        if (sameFc && !regressesCloud && (mutatedDuringGet || localDirtyTs > 0 || localTs > (v.ts || 0) + 2000)) return doPushUid(u);
        if (sameFc && !regressesLocal && !mutatedDuringGet && !localDirtyTs && (v.ts || 0) > Math.max(localTs, s.lastTs || 0) + 2000) {
          syncAccountMeta(u, v, s);
          return applyCloud(v, '', '已同步最新雲端進度', u);
        }
        return askConflict(v, '', u);
      }
      var dirty = mutatedDuringGet || (localDirtyTs > 0) || (localSig !== m.lastSig);
      if ((v.ts || 0) > (m.baseTs || 0) && v.dev !== dev()) {
        if (!dirty && !regressesLocal) {
          syncAccountMeta(u, v, s);
          return applyCloud(v, '', '已同步最新進度', u);
        }
        return askConflict(v, '', u);
      }
      if (dirty) return doPushUid(u);
      syncAccountMeta(u, v, s);
      return false;
    }).catch(function (e) { stMsg = errText(e); scheduleRetry(e); return false; }).then(finishBusy);
  }
  function check(manual) {
    if (authUid()) return checkUid(manual);
    var d = db(), m = meta(), s = S();
    if (!d || !m || !s || !s.owner) return Promise.resolve(false);
    if (!manual && quotaBackoffUntil && Date.now() < quotaBackoffUntil) return Promise.resolve(false);
    if (isBusy()) { pendingSync = true; return Promise.resolve(false); }
    busy = true; busySince = Date.now();
    clearTimeout(pushT); clearTimeout(maxPushT); maxPushT = 0;
    var startSig = sig(s);
    var startUpdTs = Math.max(s.updatedTs || 0, s.lastTs || 0);
    return withTimeout(ref(m.code).get()).then(function (snap) {
      if (!snap.exists) return doPush(m.code);
      var v = snap.data(), localSig = sig(s), remoteSig = cloudSig(v);
      var localTs = Math.max(s.updatedTs || 0, s.lastTs || 0);
      var mutatedDuringGet = (localSig !== startSig || localTs > startUpdTs);
      if (remoteSig && localSig === remoteSig) {
        setMeta({ code: m.code, baseTs: v.ts || 0, lastSig: localSig });
        lastOk = Date.now(); stMsg = '';
        return false;
      }
      var dirty = mutatedDuringGet || (getDirtyTs('') > 0) || (localSig !== m.lastSig);
      if ((v.ts || 0) > (m.baseTs || 0) && v.dev !== dev()) {
        if (!dirty && !wouldRegressLocal(s, v)) return applyCloud(v, m.code, '已同步最新進度');
        return askConflict(v, m.code);
      }
      if (dirty) return doPush(m.code);
      return false;
    }).catch(function (e) { stMsg = errText(e); scheduleRetry(e); return false; }).then(finishBusy);
  }
  function enable() {
    var s = S(), c = myCode();
    if (!db()) return Promise.resolve({ ok: false, msg: '目前離線' });
    if (!s || !s.owner || !c) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    return ref(c).get().then(function (snap) {
      if (snap.exists) {
        var v = snap.data();
        if (v.dev !== dev() && (v.ts || 0) > 0) {
          return askConflict(v, c).then(function (done) { if (done === false && !meta()) return { ok: false, msg: '已取消' }; setMeta(meta() || { code: c, baseTs: v.ts || 0, lastSig: '' }); return { ok: true, msg: '同步已開啟' }; });
        }
      }
      return doPush(c).then(function (ok) { return ok ? { ok: true, msg: '同步已開啟，已上傳' } : { ok: false, msg: stMsg || '上傳失敗' }; });
    }).catch(function (e) { return { ok: false, msg: errText(e) }; });
  }
  function link(input) {
    var c = norm(input);
    if (c.length !== 12) return Promise.resolve({ ok: false, msg: '還原碼是 12 個英數字' });
    if (!db()) return Promise.resolve({ ok: false, msg: '目前離線' });
    return ref(c).get().then(function (snap) {
      if (!snap.exists) return { ok: false, msg: '雲端找不到這組還原碼，請先在原本的裝置開啟同步' };
      var v = snap.data(), s = S(), has = s && s.owner && myCode() !== c;
        var go = function () {
        var u = authUid();
        if (u) {
          if (!applyCloud(v, '', '已匯入舊還原碼進度', u, true)) return { ok: false, msg: stMsg || '匯入失敗' };
          doPushUid(u);
          return { ok: true, msg: '已匯入舊還原碼並同步到你的帳號' };
        }
        return applyCloud(v, c, '連動完成', '', true) ? { ok: true, msg: '連動完成，這台已使用雲端進度' } : { ok: false, msg: stMsg || '連動失敗' };
      };
      if (!has) return go();
      var ask = root.PetAsk ? root.PetAsk('覆蓋這台的寵物？', '這台現有的寵物和金幣會被雲端取代（會先自動備份一份在本機）。', '連動', true) : Promise.resolve(window.confirm('這台現有的寵物和金幣會被雲端取代，確定？'));
      return ask.then(function (yes) { return yes ? go() : { ok: false, msg: '已取消' }; });
    }).catch(function (e) { return { ok: false, msg: errText(e) }; });
  }
  function disable() { setMeta(null); stMsg = ''; }
  function status() {
    var u = authUid();
    if (u) return { on: true, mode: 'uid', email: root.PetAuth && root.PetAuth.email ? root.PetAuth.email() : '', code: '', last: lastOk, msg: stMsg };
    var m = meta(); return { on: !!m, mode: 'code', code: m ? m.code : '', last: lastOk, msg: stMsg };
  }
  function schedule() {
    if (applying || (!authUid() && !meta())) return;
    if (quotaBackoffUntil && Date.now() < quotaBackoffUntil) return;
    clearTimeout(pushT);
    pushT = setTimeout(function () { clearTimeout(maxPushT); maxPushT = 0; check(); }, 500);
    if (!maxPushT) {
      maxPushT = setTimeout(function () { clearTimeout(pushT); maxPushT = 0; check(); }, 2000);
    }
  }
  function flushNow() {
    if (applying || !db()) return Promise.resolve(false);
    if (quotaBackoffUntil && Date.now() < quotaBackoffUntil) return Promise.resolve(false);
    var u = authUid(), s = S();
    if (!s || !s.owner) return Promise.resolve(false);
    clearTimeout(pushT); clearTimeout(maxPushT); maxPushT = 0;
    if (u) {
      var um = uidMeta();
      if ((!um || sig(s) !== um.lastSig) && !isBusy()) {
        busy = true; busySince = Date.now();
        return doPushUid(u).catch(function (e) { stMsg = errText(e); return false; }).then(finishBusy);
      }
      return checkUid();
    }
    var m = meta();
    if (m && sig(s) !== m.lastSig && !isBusy()) {
      busy = true; busySince = Date.now();
      return doPush(m.code).catch(function (e) { stMsg = errText(e); return false; }).then(finishBusy);
    }
    return check();
  }

  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  var BTN = 'border:0;border-radius:12px;padding:10px 12px;font-size:15px;font-weight:600;cursor:pointer;font-family:inherit;';
  function shell(title, zIdx) {
    var mk = el('div', 'position:fixed;inset:0;z-index:' + (zIdx || 10030) + ';background:rgba(20,16,12,.55);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif');
    var card = el('div', 'background:#fff;color:#2b2620;border-radius:18px;padding:18px;width:min(400px,100%);max-height:90vh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.3);display:flex;flex-direction:column;gap:10px');
    card.appendChild(el('b', 'font-size:18px', title));
    mk.appendChild(card);
    return { mk: mk, card: card };
  }
  function showConflict(info) {
    return new Promise(function (res) {
      var sh = shell('兩邊都有新進度', 100180);
      function line(tag, o, extra) {
        var who = o.sum.name ? ('飼主 ' + o.sum.name + '（LV ' + (o.sum.level || 1) + (o.sum.fc ? '・' + o.sum.fc : '') + '）・') : '';
        var pnames = (o.sum.petNames && o.sum.petNames.length) ? '（' + o.sum.petNames.join('、') + (o.sum.pets > o.sum.petNames.length ? '…' : '') + '）' : '';
        return el('div', 'font-size:14px;line-height:1.5;background:#fbf7f1;border-radius:10px;padding:8px 10px', tag + '：' + who + '金幣 ' + o.sum.coins + '・寵物 ' + o.sum.pets + ' 隻' + pnames + (extra || ''));
      }
      sh.card.appendChild(el('div', 'font-size:14px;color:#6f655a;line-height:1.5', '系統已攔截自動覆蓋以保護你的資料。請選擇要保留哪一份進度（取代前會自動備份一份在本機救援槽）：'));
      sh.card.appendChild(line('雲端', info.cloud, '（' + fmt(info.cloud.ts) + '）'));
      sh.card.appendChild(line('這台', info.local));
      function done(v) { sh.mk.remove(); res(v); }
      var b1 = el('button', BTN + 'background:#e8833a;color:#fff', '使用雲端進度'); b1.onclick = function () { done('cloud'); };
      var b2 = el('button', BTN + 'background:#fdeedd;color:#b8611f', '用這台覆蓋雲端'); b2.onclick = function () { done('local'); };
      var b3 = el('button', BTN + 'background:#f1ebe3;color:#2b2620', '稍後再說'); b3.onclick = function () { done('later'); };
      sh.card.appendChild(b1); sh.card.appendChild(b2); sh.card.appendChild(b3);
      document.body.appendChild(sh.mk);
    });
  }
  function closeModal() { if (modal) { modal.remove(); modal = null; } }
  function openModal() {
    closeModal();
    var u = authUid();
    var sh = shell(u ? '帳號雲端同步' : '還原碼同步'); modal = sh.mk;
    var st = status(), c = myCode(), s = S(), card = sh.card;
    sh.mk.addEventListener('click', function (e) { if (e.target === sh.mk) closeModal(); });
    var info = el('div', 'font-size:14px;line-height:1.5;color:#6f655a');
    if (u) {
      info.textContent = '已登入：' + (st.email || '雲端帳號') + '。進度會自動加密綁定到你的帳號' + (st.last ? '（上次同步 ' + fmt(st.last) + '）' : '') + '，換手機或電腦登入就會自動帶過來。';
    } else {
      info.textContent = !s || !s.owner ? '還沒有飼主資料。在新裝置可以直接輸入還原碼連動。' : (st.on ? '同步已開啟' + (st.last ? '（上次 ' + fmt(st.last) + '）' : '') : '同步未開啟。開啟後會把進度存到雲端，其他裝置輸入還原碼就能連動。');
    }
    card.appendChild(info);
    if (st.msg) card.appendChild(el('div', 'font-size:13px;color:#d9534f', st.msg));
    if (u) {
      var syncNow = el('button', BTN + 'background:#e8833a;color:#fff', '立即同步');
      syncNow.onclick = function () {
        syncNow.disabled = true;
        quotaBackoffUntil = 0;
        checkUid(true).then(function () {
          toast(status().msg || '已同步最新進度');
          openModal();
        });
      };
      card.appendChild(syncNow);
    } else if (c) {
      var row = el('div', 'display:flex;gap:8px;align-items:center');
      row.appendChild(el('div', 'flex:1;font-family:ui-monospace,Menlo,monospace;font-size:16px;letter-spacing:1px;background:#f6f1ea;border-radius:10px;padding:8px 10px', pretty(c)));
      var cp = el('button', BTN + 'background:#f1ebe3;color:#2b2620;padding:8px 12px', '複製');
      cp.onclick = function () { try { navigator.clipboard.writeText(pretty(c)); toast('已複製還原碼'); } catch (e) { toast('請手動複製'); } };
      row.appendChild(cp); card.appendChild(row);
      card.appendChild(el('div', 'font-size:12px;color:#8a7f72', '還原碼等於密碼，知道的人都能讀寫你的進度，不要貼到公開的地方。'));
      var act = el('button', BTN + 'background:#e8833a;color:#fff', st.on ? '立即同步' : '開啟同步並上傳');
      act.onclick = function () {
        act.disabled = true;
        quotaBackoffUntil = 0;
        (st.on ? check(true).then(function () { return { ok: !status().msg, msg: status().msg || '已同步' }; }) : enable()).then(function (r) { toast(r.msg); openModal(); });
      };
      card.appendChild(act);
      if (st.on) { var off = el('button', BTN + 'background:#fff;color:#d9534f;border:1px solid #f1c9c7', '關閉同步'); off.onclick = function () { disable(); toast('已關閉同步（雲端副本保留）'); openModal(); }; card.appendChild(off); }
    }
    card.appendChild(el('div', 'height:1px;background:#ece4d8;margin:4px 0'));
    card.appendChild(el('div', 'font-size:14px;font-weight:700', u ? '匯入舊版 12 碼還原碼（舊玩家搬家用）' : '用還原碼連動這台裝置'));
    var inp = el('input', 'width:100%;box-sizing:border-box;font-size:16px;padding:11px 12px;border:1px solid #ece4d8;border-radius:12px;background:#fbf7f1;color:#2b2620;outline:none;font-family:ui-monospace,Menlo,monospace');
    inp.type = 'text'; inp.placeholder = 'XXXX-XXXX-XXXX'; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'characters');
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { inp.addEventListener(t, function (e) { e.stopPropagation(); }); });
    card.appendChild(inp);
    var lk = el('button', BTN + 'background:#8d6bd1;color:#fff', u ? '匯入並綁定到此帳號' : '連動');
    lk.onclick = function () { lk.disabled = true; link(inp.value).then(function (r) { toast(r.msg); if (r.ok) closeModal(); else lk.disabled = false; }); };
    card.appendChild(lk);
    if (UI() && typeof UI().openRecovery === 'function') {
      var recBtn = el('button', BTN + 'background:#fff4e5;color:#b85814;border:1px solid #f3d2a8', '搜尋本機歷史備份救援');
      recBtn.onclick = function () { closeModal(); UI().openRecovery(); };
      card.appendChild(recBtn);
    }
    var cl = el('button', BTN + 'background:#f1ebe3;color:#2b2620', '關閉'); cl.onclick = closeModal; card.appendChild(cl);
    document.body.appendChild(sh.mk);
  }
  function ensureBtn() {
    var hd = document.querySelector && document.querySelector('#petPanel .hd');
    if (!hd || hd.querySelector('#petSyncBtn')) return;
    var b = el('button', 'border:1px solid #ece4d8;background:#fff;color:#2b2620;border-radius:999px;padding:6px 11px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit', '同步');
    b.id = 'petSyncBtn'; b.onclick = openModal;
    var x = hd.querySelector('.x'); if (x) hd.insertBefore(b, x); else hd.appendChild(b);
  }

  function boot() {
    var ST = root.PetStore;
    if (ST && ST.save && !ST.save.__sync) {
      var orig = ST.save;
      ST.save = function (s, opts) {
        var r = orig.apply(this, arguments);
        var passive = !!(opts && opts.passive);
        if (!applying && !passive && s && s.owner && !s.__fromUnboundGuest) {
          var u = authUid();
          if (u) markDirty(u);
          else if (meta()) markDirty('');
          schedule();
        }
        return r;
      };
      ST.save.__sync = 1;
    }
    root.addEventListener('petui:render', function () { setTimeout(ensureBtn, 0); });
    if (root.PetAuth && typeof root.PetAuth.onChange === 'function') {
      root.PetAuth.onChange(function () { clearTimeout(pushT); lastOk = 0; stMsg = ''; metaWriteDenied = false; if (authUid()) setTimeout(checkUid, 150); });
    }
    var n = 0, iv = setInterval(function () { n++; ensureBtn(); if (S() && (authUid() || meta())) { clearInterval(iv); check(); } if (n > 60) clearInterval(iv); }, 1000);
    setInterval(function () { if (!document.hidden) check(); }, 600000);
    document.addEventListener('visibilitychange', function () { if (document.hidden) flushNow(); else check(); });
    root.addEventListener('pagehide', function () { flushNow(); });
    root.addEventListener('beforeunload', function () { flushNow(); });
  }
  root.PetSync = { status: status, enable: enable, link: link, disable: disable, check: check, flush: flushNow, open: openModal, _sig: sig, _setChooser: function (f) { chooser = f; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
