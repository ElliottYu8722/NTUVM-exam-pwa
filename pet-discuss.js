/* pet-discuss.js  總圖討論室大廳、3D 小會議室（圓桌＋輪子滑椅）、讀書、群組通話、密碼邀請、永久儲存與房主管理 */
(function (root) {
  'use strict';
  var T = null, I = null, AV = null, SH = null;
  var COL = 'petDiscuss';
  var FB_ROOM_COL = 'petLobby';
  var FB_ROOM_PREFIX = 'DISCUSS_';
  var FB_MSG_COL = 'petMsg';
  var FB_MSG_PREFIX = 'DISCUSS_MSG_';
  var FB_SIG_PREFIX = 'DISCUSS_SIG_';
  var LS_KEY = 'vetpet_discuss_rooms_v1';
  var WALK = 2.4, RUN = 4.4, RW = 10, RD = 10, HW = RW / 2, HD = RD / 2;
  var MEMBER_TTL = 55000, MEDIA_MEMBER_TTL = 10 * 60 * 1000, TEMP_ROOM_TTL = 2 * 3600 * 1000, STUDY_COINS = 2;
  var TOUCH_EVS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
  var ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var ICE_CFG = {
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302', 'stun:stun3.l.google.com:19302', 'stun:stun4.l.google.com:19302'] },
      { urls: 'stun:stun.cloudflare.com:3478' }
    ],
    iceCandidatePoolSize: 4
  };

  function db() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function S() { return root.PetUI && root.PetUI.state ? root.PetUI.state() : null; }
  function me() { var s = S(); return s && s.owner ? s.owner : null; }
  function toast(t) { if (root.PetUI && root.PetUI.toast) root.PetUI.toast(t); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
  function clean(t, n) { return String(t || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 24); }
  function rid(len) {
    var out = '', i;
    for (i = 0; i < len; i++) out += ALPHA.charAt(Math.floor(Math.random() * ALPHA.length));
    return out;
  }
  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }
  function fmtTimer(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return (h ? h + ':' : '') + p(m) + ':' + p(x);
  }
  function copyText(text) {
    try {
      if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(text).catch(function () {});
        return true;
      }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(ta);
      if (ta.select) ta.select();
      var ok = document.execCommand ? document.execCommand('copy') : false;
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  /* ---------- 本機快取 / 離線降級 / Firestore 集合自動降級 ---------- */
  var localSubs = [], cloudStatus = 'init', useFallbackCol = false, roomFbMap = {};
  function isPermErr(err) {
    var msg = String((err && (err.code || err.message)) || '');
    return /permission/i.test(msg);
  }
  function normId(raw) {
    return String(raw || '')
      .replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
      .replace(/^DISCUSS_/i, '')
      .replace(/[\s\-_#]+/g, '')
      .toUpperCase();
  }
  function isRoomFb(roomId) {
    return !!(useFallbackCol || (roomId && roomFbMap[normId(roomId)]));
  }
  function roomDocRef(d, roomId, fb) {
    var cid = normId(roomId);
    return fb ? d.collection(FB_ROOM_COL).doc(FB_ROOM_PREFIX + cid) : d.collection(COL).doc(cid);
  }
  function toCloudRoom(room) {
    var copy = {};
    Object.keys(room || {}).forEach(function (k) { if (k !== 'ts') copy[k] = room[k]; });
    copy.kind = 'discuss_room';
    return copy;
  }
  function roomWriteSet(d, room, merge) {
    var fb = isRoomFb(room.id);
    var payload = toCloudRoom(room);
    var opts = merge ? { merge: true } : undefined;
    var ref = roomDocRef(d, room.id, fb);
    var p = opts ? ref.set(payload, opts) : ref.set(payload);
    return p.then(function () {
      if (fb) roomFbMap[room.id] = true;
      cloudStatus = 'ok';
      return true;
    }, function (err) {
      if (!fb && isPermErr(err)) {
        useFallbackCol = true;
        roomFbMap[room.id] = true;
        var ref2 = roomDocRef(d, room.id, true);
        return (opts ? ref2.set(payload, opts) : ref2.set(payload)).then(function () {
          cloudStatus = 'ok';
          return true;
        });
      }
      throw err;
    });
  }
  function roomWriteMerge(d, roomId, fields) {
    var cid = normId(roomId), fb = isRoomFb(cid);
    var payload = Object.assign({ kind: 'discuss_room' }, fields || {});
    delete payload.ts;
    return roomDocRef(d, cid, fb).set(payload, { merge: true }).then(function () {
      if (fb) roomFbMap[cid] = true;
      cloudStatus = 'ok';
      return true;
    }, function (err) {
      if (!fb && isPermErr(err)) {
        useFallbackCol = true;
        roomFbMap[cid] = true;
        return roomDocRef(d, cid, true).set(payload, { merge: true }).then(function () {
          cloudStatus = 'ok';
          return true;
        });
      }
      throw err;
    });
  }
  function roomWriteUpdate(d, roomId, patch, fullFallbackRoom) {
    var cid = normId(roomId), fb = isRoomFb(cid);
    return roomDocRef(d, cid, fb).update(patch).then(function () {
      if (fb) roomFbMap[cid] = true;
      cloudStatus = 'ok';
      return true;
    }, function (err) {
      if (!fb && isPermErr(err)) {
        useFallbackCol = true;
        roomFbMap[cid] = true;
        return roomDocRef(d, cid, true).update(patch).catch(function () {
          if (fullFallbackRoom) return roomDocRef(d, cid, true).set(toCloudRoom(fullFallbackRoom), { merge: true });
          throw err;
        }).then(function () { cloudStatus = 'ok'; return true; });
      }
      if (fullFallbackRoom) {
        return roomDocRef(d, cid, fb).set(toCloudRoom(fullFallbackRoom)).then(function () { cloudStatus = 'ok'; return true; });
      }
      throw err;
    });
  }
  function roomDeleteDoc(d, roomId) {
    var cid = normId(roomId), fb = isRoomFb(cid);
    return roomDocRef(d, cid, fb).delete().catch(function (err) {
      if (!fb && isPermErr(err)) {
        useFallbackCol = true;
        roomFbMap[cid] = true;
        return roomDocRef(d, cid, true).delete();
      }
      throw err;
    });
  }
  function fieldDelete() {
    var fv = root.firebase && root.firebase.firestore && root.firebase.firestore.FieldValue;
    return fv && typeof fv.delete === 'function' ? fv.delete() : null;
  }
  function loadLocalRooms() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch (e) { return {}; }
  }
  function saveLocalRooms(map) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(map || {})); } catch (e) {}
  }
  function notifyLocalRooms() {
    var map = loadLocalRooms();
    for (var i = 0; i < localSubs.length; i++) {
      try { localSubs[i](map); } catch (e) {}
    }
  }
  function upsertLocalRoom(rm) {
    if (!rm || !rm.id) return;
    var map = loadLocalRooms();
    map[rm.id] = rm;
    saveLocalRooms(map);
    notifyLocalRooms();
  }
  function removeLocalRoom(id) {
    var map = loadLocalRooms();
    if (map[id]) { delete map[id]; saveLocalRooms(map); notifyLocalRooms(); }
  }

  /* ---------- 討論室資料正規化與操作 ---------- */
  function normRoom(v, id) {
    if (!v) return null;
    var sc = parseInt(v.seatCount, 10);
    if (!sc || isNaN(sc)) sc = 5;
    sc = clamp(sc, 2, 12);
    return {
      id: normId(v.id || id || ''),
      name: clean(v.name, 24) || '未命名討論室',
      hostCode: String(v.hostCode || ''),
      hostName: clean(v.hostName, 16) || '房主',
      seatCount: sc,
      password: clean(v.password || '', 20),
      permanent: !!v.permanent,
      createdTs: Number(v.createdTs) || Date.now(),
      updatedTs: Number(v.updatedTs) || Number(v.createdTs) || Date.now(),
      members: v.members && typeof v.members === 'object' ? v.members : {},
      kicked: v.kicked && typeof v.kicked === 'object' ? v.kicked : {}
    };
  }
  function activeMembers(room, now) {
    now = now || Date.now();
    var m = (room && room.members) || {}, out = [];
    Object.keys(m).forEach(function (k) {
      var v = m[k];
      if (!v) return;
      var ttl = (v.micOn || v.camOn || v.screenOn) ? MEDIA_MEMBER_TTL : MEMBER_TTL;
      if (now - (v.ts || 0) < ttl) out.push(v);
    });
    return out;
  }
  function isRoomExpired(room, now) {
    if (!room) return true;
    if (room.permanent) return false;
    now = now || Date.now();
    var mems = activeMembers(room, now);
    var hostActive = mems.some(function (m) { return m.code === room.hostCode; });
    if (hostActive) return false;
    // 剛建立尚未進入前保留 20 秒緩衝，之後若房主不在線即視為已關閉
    return (now - (room.createdTs || 0)) > 20000;
  }
  function isHost(room, code) {
    var c = code != null ? code : (me() ? me().friendCode : '');
    return !!(room && c && room.hostCode === c);
  }

  function formatInvite(room) {
    if (!room) return '';
    var lines = [
      '【總圖討論室】' + room.name,
      '房號：' + room.id,
      '密碼：' + (room.password ? room.password : '無'),
      '貼到總圖討論室大廳即可一鍵加入！'
    ];
    return lines.join('\n');
  }
  function parseInvite(text) {
    var raw = String(text || '')
      .replace(/[\uFF01-\uFF5E]/g, function (ch) { return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0); })
      .trim();
    if (!raw) return { id: '', password: '' };
    var id = '', password = '';
    var mId = raw.match(/(?:房號|室號|ID|room)\s*[:：#]?\s*([A-Za-z0-9]{4,10})/i);
    if (mId) id = mId[1].toUpperCase();
    var mPw = raw.match(/(?:密碼|pass(?:word)?)\s*[:：]?\s*([^\s\r\n]+)/i);
    if (mPw && mPw[1] !== '無' && mPw[1] !== 'none' && mPw[1] !== '-') password = clean(mPw[1], 20);
    if (!id) {
      var compact = raw.replace(/[\s\-_#]+/g, '').toUpperCase();
      if (/^[A-Z0-9]{4,10}$/.test(compact)) {
        id = compact;
      } else {
        var toks = raw.toUpperCase().match(/[A-Z0-9]{6}/);
        if (toks) id = toks[0];
      }
    }
    return { id: id, password: password };
  }
  function copyInvite(room) {
    var txt = formatInvite(room);
    if (!txt) return { ok: false, text: '' };
    copyText(txt);
    toast('已一鍵複製討論室房號' + (room.password ? '與密碼' : '') + '，可直接貼給好友！');
    return { ok: true, text: txt };
  }

  function listRooms(cb) {
    var d = db(), cloudLive = false, unsubActive = null, stopped = false;
    function emit(merged) {
      var now = Date.now(), arr = [];
      Object.keys(merged || {}).forEach(function (k) {
        var r = normRoom(merged[k], k);
        if (r && !isRoomExpired(r, now)) arr.push(r);
      });
      arr.sort(function (a, b) {
        if (a.permanent !== b.permanent) return a.permanent ? -1 : 1;
        return (b.updatedTs || 0) - (a.updatedTs || 0);
      });
      cb(arr);
    }
    var onLocal = function (map) { if (!cloudLive) emit(map); };
    localSubs.push(onLocal);
    emit(loadLocalRooms());

    function watch(fb) {
      if (stopped || !d) return;
      if (unsubActive) { try { unsubActive(); } catch (e) {} unsubActive = null; }
      try {
        var col = d.collection(fb ? FB_ROOM_COL : COL);
        var q = (fb && typeof col.where === 'function') ? col.where('kind', '==', 'discuss_room') : col;
        unsubActive = q.onSnapshot(function (qs) {
          if (stopped) return;
          cloudLive = true;
          cloudStatus = 'ok';
          var cloud = {};
          qs.forEach(function (doc) {
            var raw = doc.data();
            if (fb && (!raw || raw.kind !== 'discuss_room') && !/^DISCUSS_/i.test(String(doc.id || ''))) return;
            var r = normRoom(raw, doc.id);
            if (r && r.id) {
              if (fb) roomFbMap[r.id] = true;
              cloud[r.id] = r;
            }
          });
          saveLocalRooms(cloud);
          emit(cloud);
        }, function (err) {
          if (stopped) return;
          if (!fb && isPermErr(err)) {
            useFallbackCol = true;
            watch(true);
            return;
          }
          cloudLive = false;
          cloudStatus = isPermErr(err) ? 'denied' : 'off';
          emit(loadLocalRooms());
        });
      } catch (e) {
        if (!fb) { useFallbackCol = true; watch(true); return; }
        cloudLive = false;
        cloudStatus = 'off';
      }
    }
    if (d) watch(useFallbackCol);
    else cloudStatus = 'off';
    return function () {
      stopped = true;
      localSubs = localSubs.filter(function (f) { return f !== onLocal; });
      if (unsubActive) { try { unsubActive(); } catch (e) {} unsubActive = null; }
    };
  }

  function fetchRoom(roomId) {
    roomId = normId(roomId);
    if (!roomId) return Promise.resolve(null);
    var local = loadLocalRooms()[roomId] ? normRoom(loadLocalRooms()[roomId], roomId) : null;
    var d = db();
    if (!d) return Promise.resolve(local);
    function getFrom(fb) {
      return roomDocRef(d, roomId, fb).get().then(function (snap) {
        if (snap && snap.exists) {
          var r = normRoom(snap.data(), snap.id);
          if (r && r.id) {
            if (fb) roomFbMap[r.id] = true;
            cloudStatus = 'ok';
            upsertLocalRoom(r);
            return r;
          }
        }
        return null;
      }, function (err) {
        if (!fb && isPermErr(err)) useFallbackCol = true;
        return null;
      });
    }
    var firstFb = isRoomFb(roomId);
    return getFrom(firstFb).then(function (r1) {
      if (r1) return r1;
      return getFrom(!firstFb).then(function (r2) {
        return r2 || local;
      });
    });
  }

  function serializePets(petList) {
    var list = Array.isArray(petList) ? petList : [];
    return list.filter(Boolean).map(function (p) {
      if (root.PetSocial && typeof root.PetSocial.petSummary === 'function') {
        var ps = root.PetSocial.petSummary(p);
        if (ps) return ps;
      }
      return {
        id: p.id || '',
        name: p.name || '',
        breedId: p.breedId || 'shiba',
        bcs: p.bcs || 5,
        muscle: p.muscle || 0,
        wear: p.wear || '',
        harness: !!(p.items && p.items.harness && p.equip && p.equip.harness)
      };
    });
  }

  function createRoom(opts) {
    var o = me();
    if (!o) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    opts = opts || {};
    var name = clean(opts.name, 24);
    if (!name) return Promise.resolve({ ok: false, msg: '請輸入討論室名稱' });
    var seatCount = parseInt(opts.seatCount, 10);
    if (!seatCount || isNaN(seatCount)) seatCount = 5;
    seatCount = clamp(seatCount, 2, 12);
    var password = clean(opts.password || '', 20);
    var permanent = !!opts.permanent;
    var now = Date.now();
    var id = rid(6);
    var initMembers = {};
    initMembers[o.friendCode] = { code: o.friendCode, name: o.name || '房主', look: o.look || null, pets: serializePets((S() && S().pets) || []), seatIdx: -1, act: 'idle', micOn: false, muted: false, ts: now };
    var room = normRoom({
      id: id, name: name,
      hostCode: o.friendCode, hostName: o.name || '房主',
      seatCount: seatCount, password: password, permanent: permanent,
      createdTs: now, updatedTs: now,
      members: initMembers, kicked: {}
    }, id);
    upsertLocalRoom(room);
    var d = db();
    if (!d) return Promise.resolve({ ok: true, room: room, msg: '已建立討論室「' + name + '」' });
    return roomWriteSet(d, room, false).then(function () {
      return { ok: true, room: room, msg: '已建立討論室「' + name + '」' };
    }, function () {
      return { ok: true, room: room, msg: '已在本機建立討論室「' + name + '」' };
    });
  }

  function setPermanent(roomId, on) {
    var o = me();
    if (!o) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    return fetchRoom(roomId).then(function (room) {
      if (!room) return { ok: false, msg: '找不到討論室' };
      if (!isHost(room, o.friendCode)) return { ok: false, msg: '只有創房的人可以設定永久討論室' };
      room.permanent = !!on;
      room.updatedTs = Date.now();
      upsertLocalRoom(room);
      var d = db();
      if (!d) return { ok: true, room: room, msg: room.permanent ? '已儲存為永久討論室' : '已取消永久儲存' };
      return roomWriteMerge(d, room.id, { permanent: room.permanent, updatedTs: room.updatedTs }).then(function () {
        return { ok: true, room: room, msg: room.permanent ? '已儲存為永久討論室' : '已取消永久儲存' };
      }, function () {
        return { ok: true, room: room, msg: room.permanent ? '已儲存為永久討論室' : '已取消永久儲存' };
      });
    });
  }

  function setPassword(roomId, pw) {
    var o = me();
    if (!o) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    return fetchRoom(roomId).then(function (room) {
      if (!room) return { ok: false, msg: '找不到討論室' };
      if (!isHost(room, o.friendCode)) return { ok: false, msg: '只有創房的人可以修改密碼' };
      room.password = clean(pw || '', 20);
      room.updatedTs = Date.now();
      upsertLocalRoom(room);
      var d = db();
      var msg = room.password ? '已更新討論室密碼' : '已移除討論室密碼（設為公開）';
      if (!d) return { ok: true, room: room, msg: msg };
      return roomWriteMerge(d, room.id, { password: room.password, updatedTs: room.updatedTs }).then(function () {
        return { ok: true, room: room, msg: msg };
      }, function () {
        return { ok: true, room: room, msg: msg };
      });
    });
  }

  function deleteRoom(roomId) {
    var o = me();
    if (!o) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    return fetchRoom(roomId).then(function (room) {
      if (!room) return { ok: false, msg: '找不到討論室' };
      if (!isHost(room, o.friendCode)) return { ok: false, msg: '只有創房的人可以刪除討論室' };
      removeLocalRoom(room.id);
      var d = db();
      if (!d) return { ok: true, msg: '已刪除討論室「' + room.name + '」' };
      return roomDeleteDoc(d, room.id).then(function () {
        return { ok: true, msg: '已刪除討論室「' + room.name + '」' };
      }, function () {
        return { ok: true, msg: '已刪除討論室「' + room.name + '」' };
      });
    });
  }

  function kickMember(roomId, targetCode) {
    var o = me();
    if (!o) return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    if (!targetCode) return Promise.resolve({ ok: false, msg: '找不到要踢出的成員' });
    if (targetCode === o.friendCode) return Promise.resolve({ ok: false, msg: '不能踢出自己' });
    return fetchRoom(roomId).then(function (room) {
      if (!room) return { ok: false, msg: '找不到討論室' };
      if (!isHost(room, o.friendCode)) return { ok: false, msg: '只有房主可以踢人' };
      var targetName = (room.members && room.members[targetCode] && room.members[targetCode].name) || targetCode;
      room.kicked = room.kicked || {};
      room.kicked[targetCode] = Date.now();
      if (room.members && room.members[targetCode]) delete room.members[targetCode];
      room.updatedTs = Date.now();
      upsertLocalRoom(room);
      var d = db();
      if (!d) return { ok: true, room: room, msg: '已將 ' + targetName + ' 移出討論室' };
      var delVal = fieldDelete();
      var writeP;
      if (delVal) {
        var patch = { updatedTs: room.updatedTs };
        patch['members.' + targetCode] = delVal;
        patch['kicked.' + targetCode] = room.kicked[targetCode];
        writeP = roomWriteUpdate(d, room.id, patch, room);
      } else {
        writeP = roomWriteSet(d, room, false);
      }
      return writeP.then(function () {
        return { ok: true, room: room, msg: '已將 ' + targetName + ' 移出討論室' };
      }, function () {
        return { ok: true, room: room, msg: '已將 ' + targetName + ' 移出討論室' };
      });
    });
  }

  function canJoinRoom(room, passwordInput) {
    var o = me();
    if (!o) return { ok: false, msg: '請先建立飼主資料' };
    if (!room) return { ok: false, msg: '找不到這個討論室' };
    var host = isHost(room, o.friendCode);
    if (!host && room.kicked && room.kicked[o.friendCode]) {
      return { ok: false, msg: '你已被房主移出此討論室，無法重新加入' };
    }
    if (!host && room.password && String(passwordInput || '').trim() !== String(room.password)) {
      return { ok: false, needPassword: true, msg: passwordInput ? '密碼錯誤，請再試一次' : '此討論室需要密碼' };
    }
    var mems = activeMembers(room, Date.now());
    var already = mems.some(function (m) { return m.code === o.friendCode; });
    if (!already && !host && mems.length >= room.seatCount) {
      return { ok: false, msg: '討論室座位已滿（' + mems.length + '/' + room.seatCount + '）' };
    }
    return { ok: true };
  }

  /* ---------- 3D 小會議室幾何建置（圓桌＋自訂數量輪子滑椅） ---------- */
  function makeBoardTex(title, code) {
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = 512; c.height = 220;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#f9fbf8';
    ctx.fillRect(0, 0, 512, 220);
    ctx.strokeStyle = '#cfd8dc';
    ctx.lineWidth = 10;
    if (ctx.strokeRect) ctx.strokeRect(5, 5, 502, 210);
    ctx.fillStyle = '#2d5a42';
    ctx.font = '700 22px -apple-system,"PingFang TC",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ctx.fillText) {
      ctx.fillText('總圖討論室', 256, 48);
      ctx.fillStyle = '#1f2933';
      ctx.font = '800 36px -apple-system,"PingFang TC",sans-serif';
      ctx.fillText(String(title || '討論室').slice(0, 14), 256, 114);
      ctx.fillStyle = '#607d8b';
      ctx.font = '600 20px ui-monospace,Menlo,monospace';
      ctx.fillText('房號：' + (code || ''), 256, 172);
    }
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildMeetingRoom(seatCount, roomName, roomCode) {
    seatCount = clamp(parseInt(seatCount, 10) || 5, 2, 12);
    var g = new T.Group(), obs = [], boxes = [], chairs = [], M = I.mesh, toon = I.toon;
    function B(w, h, d) { return new T.BoxGeometry(w, h, d); }

    // 地板與四面牆（總圖明亮現代玻璃討論室風格；各牆與牆面物件分組以便相機旋轉時自動隱藏遮擋牆）
    var floor = new T.Mesh(new T.PlaneGeometry(RW, RD), toon('#d8bc94'));
    floor.rotation.x = -Math.PI / 2; g.add(floor);
    var rug = M(new T.CylinderGeometry(Math.min(4.2, 2.2 + seatCount * 0.16), Math.min(4.2, 2.2 + seatCount * 0.16), 0.02, 36), toon('#dfe7e2'), 0, 0.012, 0);
    g.add(rug);

    var walls = {
      back: new T.Group(),
      front: new T.Group(),
      left: new T.Group(),
      right: new T.Group(),
      ceil: new T.Group()
    };
    g.add(walls.back); g.add(walls.front); g.add(walls.left); g.add(walls.right); g.add(walls.ceil);

    function wall(parent, w, x, z, ry, col) {
      var m = new T.Mesh(new T.PlaneGeometry(w, 3.6), toon(col));
      m.position.set(x, 1.8, z); m.rotation.y = ry; parent.add(m); return m;
    }
    wall(walls.back, RW, 0, -HD, 0, '#f4efe6');
    wall(walls.front, RW, 0, HD, Math.PI, '#f2ece2');
    wall(walls.left, RD, -HW, 0, Math.PI / 2, '#eee7db');
    wall(walls.right, RD, HW, 0, -Math.PI / 2, '#eee7db');
    // 天花板與嵌燈
    var ceil = new T.Mesh(new T.PlaneGeometry(RW, RD), toon('#faf8f4'));
    ceil.rotation.x = Math.PI / 2; ceil.position.y = 3.6; walls.ceil.add(ceil);
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2], [0, 0]].forEach(function (lp) {
      walls.ceil.add(M(B(1.1, 0.04, 0.55), new T.MeshBasicMaterial({ color: 0xfffdf2 }), lp[0], 3.57, lp[1]));
    });

    // 後牆大型白板（顯示討論室名稱與房號）
    var wb = new T.Group(); wb.position.set(0, 1.85, -HD + 0.06); walls.back.add(wb);
    wb.add(M(B(3.2, 1.44, 0.06), '#8b6848', 0, 0, 0, 1, 1, 1, 0.03));
    var wbTex = makeBoardTex(roomName, roomCode);
    var wbMat = new T.MeshBasicMaterial(wbTex ? { map: wbTex, color: 0xffffff } : { color: 0xf9fbf8 });
    var wbFace = new T.Mesh(new T.PlaneGeometry(3.0, 1.28), wbMat);
    wbFace.position.set(0, 0, 0.036); wb.add(wbFace);
    // 白板筆槽與白板筆
    wb.add(M(B(2.4, 0.05, 0.10), '#cfd6df', 0, -0.74, 0.06));
    wb.add(M(new T.CylinderGeometry(0.014, 0.014, 0.14, 8), '#e03131', -0.4, -0.70, 0.07).rotateZ(Math.PI / 2));
    wb.add(M(new T.CylinderGeometry(0.014, 0.014, 0.14, 8), '#1971c2', -0.15, -0.70, 0.07).rotateZ(Math.PI / 2));

    // 左牆總圖玻璃隔間窗與窗外書架意象
    var glFrame = new T.Group(); glFrame.position.set(-HW + 0.06, 1.75, 0); glFrame.rotation.y = Math.PI / 2; walls.left.add(glFrame);
    glFrame.add(M(B(5.6, 2.1, 0.06), '#6b5340', 0, 0, -0.02));
    var glMat = new T.MeshBasicMaterial({ color: 0xdff2fa, transparent: true, opacity: 0.48, side: T.DoubleSide });
    var glPane = new T.Mesh(new T.PlaneGeometry(5.3, 1.86), glMat);
    glPane.position.set(0, 0, 0.03); glFrame.add(glPane);
    [-1.7, 0, 1.7].forEach(function (mx) { glFrame.add(M(B(0.07, 1.9, 0.07), '#6b5340', mx, 0, 0.02)); });

    // 右牆總圖書櫃與角落植栽
    var bcase = new T.Group(); bcase.position.set(HW - 0.28, 0, -2.8); bcase.rotation.y = -Math.PI / 2; walls.right.add(bcase);
    bcase.add(M(B(1.8, 2.1, 0.42), '#9c6a3e', 0, 1.05, 0, 1, 1, 1, 0.03));
    [0.4, 0.95, 1.5].forEach(function (sy, idx) {
      bcase.add(M(B(1.66, 0.05, 0.36), '#b8824c', 0, sy, 0.02));
      ['#d9534f', '#3498db', '#f0ad4e', '#5cb85c', '#8d6bd1', '#e8833a'].forEach(function (bc, bi) {
        bcase.add(M(B(0.16, 0.32 + (bi % 3) * 0.04, 0.24), bc, -0.62 + bi * 0.24 + (idx % 2) * 0.03, sy + 0.18, 0.04));
      });
    });
    boxes.push({ x0: HW - 0.6, x1: HW + 1, z0: -3.8, z1: -1.8 });

    var plant = new T.Group(); plant.position.set(-HW + 0.68, 0, -HD + 0.68); g.add(plant);
    plant.add(M(new T.CylinderGeometry(0.28, 0.22, 0.44, 14), '#dfd5c6', 0, 0.22, 0, 1, 1, 1, 0.04));
    plant.add(M(new T.CylinderGeometry(0.05, 0.06, 0.72, 8), '#7a5230', 0, 0.72, 0));
    [[0, 1.18, 0, 0.32, '#3f9a50'], [0.18, 0.96, 0.1, 0.23, '#52b562'], [-0.18, 0.92, -0.08, 0.25, '#46a556']].forEach(function (q) {
      plant.add(M(new T.SphereGeometry(q[3], 10, 8), q[4], q[0], q[1], q[2]));
    });
    obs.push({ x: -HW + 0.68, z: -HD + 0.68, r: 0.45 });

    // 正門（前牆）
    var door = new T.Group(); door.position.set(0, 0, HD - 0.04); door.rotation.y = Math.PI; walls.front.add(door);
    door.add(M(B(1.5, 2.42, 0.09), '#7a5436', 0, 1.21, 0, 1, 1, 1, 0.03));
    door.add(M(B(1.32, 2.3, 0.06), '#c89b6e', 0, 1.16, 0.03));
    door.add(M(B(0.76, 1.05, 0.07), new T.MeshBasicMaterial({ color: 0xdff2fa, transparent: true, opacity: 0.55 }), 0, 1.56, 0.04));

    // 中央圓桌（半徑隨座位數自動調整）
    var tableR = clamp(0.88 + seatCount * 0.13, 1.25, 2.35);
    var table = new T.Group(); table.position.set(0, 0, 0); g.add(table);
    table.add(M(new T.CylinderGeometry(tableR, tableR, 0.09, 36), '#b8834e', 0, 0.76, 0, 1, 1, 1, 0.03));
    table.add(M(new T.CylinderGeometry(tableR * 0.96, tableR * 0.96, 0.04, 32), '#8d5e32', 0, 0.70, 0));
    table.add(M(new T.CylinderGeometry(0.14, 0.18, 0.68, 16), '#343a44', 0, 0.36, 0));
    table.add(M(new T.CylinderGeometry(tableR * 0.42, tableR * 0.46, 0.05, 24), '#282d36', 0, 0.03, 0));
    // 圓桌中央電源盒與小盆栽
    table.add(M(new T.CylinderGeometry(0.22, 0.24, 0.03, 18), '#3d4552', 0, 0.82, 0));
    table.add(M(new T.CylinderGeometry(0.08, 0.06, 0.12, 12), '#e8ddd0', 0, 0.89, 0));
    table.add(M(new T.SphereGeometry(0.10, 10, 8), '#4caf50', 0, 0.99, 0));
    table.userData = { type: 'round_table', radius: tableR };
    obs.push({ x: 0, z: 0, r: tableR + 0.12, table: true });

    // 自訂數量的輪子滑椅（預設 5 張，環繞圓桌均勻排列）
    function makeSwivelChair(idx) {
      var ang = idx * Math.PI * 2 / seatCount;
      var dist = tableR + 0.62;
      var cx = Math.sin(ang) * dist;
      var cz = Math.cos(ang) * dist;
      var ry = Math.atan2(-cx, -cz); // 面朝圓桌中央
      var ch = new T.Group();
      ch.position.set(cx, 0, cz);
      ch.rotation.y = ry;

      // 五爪滑輪底座 + 5 顆輪子
      var wheels = [];
      for (var wi = 0; wi < 5; wi++) {
        var wa = wi * Math.PI * 2 / 5;
        var leg = M(B(0.042, 0.032, 0.28), '#3b424d', Math.sin(wa) * 0.14, 0.075, Math.cos(wa) * 0.14);
        leg.rotation.y = wa;
        ch.add(leg);
        var wh = M(new T.CylinderGeometry(0.034, 0.034, 0.032, 10), '#1b1f26', Math.sin(wa) * 0.26, 0.034, Math.cos(wa) * 0.26);
        wh.rotation.z = Math.PI / 2;
        ch.add(wh);
        wheels.push(wh);
      }
      // 氣壓升降桿
      ch.add(M(new T.CylinderGeometry(0.032, 0.038, 0.36, 12), '#525b68', 0, 0.25, 0));
      // 坐墊
      ch.add(M(B(0.50, 0.08, 0.48), '#3d6e82', 0, 0.45, 0, 1, 1, 1, 0.04));
      // 靠背（在 -z 後側，面朝 +z 圓桌）
      ch.add(M(B(0.07, 0.42, 0.05), '#323842', 0, 0.66, -0.25));
      ch.add(M(B(0.46, 0.46, 0.07), '#3d6e82', 0, 0.82, -0.23, 1, 1, 1, 0.04));
      // 左右扶手
      [-1, 1].forEach(function (sd) {
        ch.add(M(B(0.04, 0.20, 0.04), '#323842', sd * 0.25, 0.56, -0.02));
        ch.add(M(B(0.06, 0.04, 0.32), '#2b303a', sd * 0.25, 0.66, -0.01));
      });
      ch.userData = { type: 'swivel_chair', index: idx, hasWheels: true, wheelCount: wheels.length };
      g.add(ch);
      return {
        index: idx, group: ch, wheels: wheels,
        x: cx, z: cz, ry: ry,
        petX: Math.sin(ang) * (dist + 0.92),
        petZ: Math.cos(ang) * (dist + 0.92)
      };
    }
    for (var ci = 0; ci < seatCount; ci++) chairs.push(makeSwivelChair(ci));

    return { group: g, obs: obs, boxes: boxes, table: table, chairs: chairs, whiteboard: wb, walls: walls, seatCount: seatCount };
  }

  /* ---------- WebRTC 群組語音與視訊通話管理（序列化信令＋roomDoc.rtc 穩定傳遞＋自動重連） ---------- */
  function serializeDesc(d) {
    if (!d || typeof d !== 'object') return null;
    if (d.sdpTracks) return { type: d.type, sdpTracks: d.sdpTracks };
    return { type: String(d.type || ''), sdp: String(d.sdp || '') };
  }
  function serializeIce(c) {
    if (!c || typeof c !== 'object') return null;
    var cand = c.candidate != null ? String(c.candidate) : '';
    if (!cand) return null;
    var out = { candidate: cand };
    if (c.sdpMid != null) out.sdpMid = String(c.sdpMid);
    if (c.sdpMLineIndex != null) out.sdpMLineIndex = Number(c.sdpMLineIndex);
    if (c.usernameFragment != null) out.usernameFragment = String(c.usernameFragment);
    return out;
  }

  function GroupVoice(roomId, myCode, onUpdate) {
    this.roomId = roomId;
    this.myCode = myCode;
    this.onUpdate = onUpdate || function () {};
    this.sessionId = rid(6);
    this.startedAt = Date.now();
    this.active = false;
    this.passive = false;
    this.micOn = false;
    this.muted = false;
    this.camOn = false;
    this.screenOn = false;
    this.audioBlocked = false;
    this.localStream = null;
    this.camStream = null;
    this.screenStream = null;
    this.peers = {};
    this.senders = {};
    this.audios = {};
    this.remoteVideos = {};
    this.makingOffer = {};
    this.needRenegotiate = {};
    this.pendingIce = {};
    this.peerMediaState = {};
    this.peerSessions = {};
    this.peerConnState = {};
    this.peerQueue = {};
    this.iceRestartCount = {};
    this.iceRestartTimers = {};
    this.needOfferSentAt = {};
    this.lastOfferSentAt = {};
    this.outRtc = {};
    this.rtcInFlight = {};
    this.rtcDirty = {};
    this.inRtcSeen = {};
    this.lastRoomRtc = null;
    this.sigSeq = 0;
    this.sigUnsub = null;
    this.seenSigs = {};
  }
  GroupVoice.prototype.syncActiveFlag = function () {
    this.active = !!(this.micOn || this.camOn || this.screenOn);
  };
  GroupVoice.prototype.enqueuePeer = function (code, task) {
    var self = this;
    var prev = this.peerQueue[code] || Promise.resolve();
    var next = prev.then(function () {
      try { return task(); } catch (e) {}
    }, function () {
      try { return task(); } catch (e) {}
    });
    this.peerQueue[code] = next.catch(function () {});
    return next;
  };
  GroupVoice.prototype.replayMedia = function () {
    var self = this, anyBlocked = false;
    Object.keys(this.audios).forEach(function (k) {
      var au = self.audios[k];
      if (!au || typeof au.play !== 'function') return;
      try {
        var p = au.play();
        if (p && typeof p.then === 'function') {
          p.then(function () {
            if (self.audioBlocked) { self.audioBlocked = false; self.onUpdate(); }
          }, function () {
            anyBlocked = true;
            if (!self.audioBlocked) { self.audioBlocked = true; self.onUpdate(); }
          });
        }
      } catch (e) {}
    });
    if (!anyBlocked && this.audioBlocked && !Object.keys(this.audios).length) {
      this.audioBlocked = false;
    }
  };
  GroupVoice.prototype.join = function () {
    var self = this;
    if (this.micOn) return Promise.resolve({ ok: true, msg: '已在通話中' });
    this.micOn = true;
    this.syncActiveFlag();
    this.muted = false;
    this.replayMedia();
    var md = typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
    var p = md
      ? navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (st) {
          self.localStream = st;
          return { ok: true, hasMic: true };
        }, function () {
          return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
            self.localStream = st;
            return { ok: true, hasMic: true };
          }, function () {
            return { ok: true, hasMic: false };
          });
        })
      : Promise.resolve({ ok: true, hasMic: false });
    return p.then(function (res) {
      if (!self.micOn) {
        if (self.localStream && self.localStream.getTracks) {
          self.localStream.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
        }
        self.localStream = null;
        return { ok: false, msg: '已取消' };
      }
      self.syncActiveFlag();
      self.listenSignals();
      self.renegotiateAll();
      self.replayMedia();
      self.onUpdate();
      return { ok: true, hasMic: res.hasMic, msg: res.hasMic ? '已加入群組語音通話 🎙️' : '已加入通話（無麥克風，僅收聽模式）' };
    });
  };
  GroupVoice.prototype.leaveVoice = function () {
    var st = this.localStream;
    this.micOn = false;
    this.muted = false;
    this.localStream = null;
    if (st && st.getTracks) {
      st.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
    }
    if (!this.camOn && !this.screenOn) {
      if (Object.keys(this.remoteVideos).length > 0) {
        // 若仍在觀看他人視訊／螢幕分享，保留連線只移除自己麥克風軌
        Object.keys(this.peers).forEach(function (code) {
          var pc = this.peers[code], sd = this.senders[code];
          if (pc && sd && sd.audio && pc.removeTrack) {
            try { pc.removeTrack(sd.audio); } catch (e) {}
            delete sd.audio;
          }
        }, this);
        this.passive = true;
        this.syncActiveFlag();
        this.renegotiateAll();
        this.onUpdate();
        return;
      }
      this.leave();
      return;
    }
    Object.keys(this.peers).forEach(function (code) {
      var pc = this.peers[code], sd = this.senders[code];
      if (pc && sd && sd.audio && pc.removeTrack) {
        try { pc.removeTrack(sd.audio); } catch (e) {}
        delete sd.audio;
      }
    }, this);
    this.syncActiveFlag();
    this.renegotiateAll();
    this.onUpdate();
  };
  GroupVoice.prototype.attachExtraTracks = function (peerCode, pc) {
    if (!pc || !pc.addTrack) return;
    var sd = this.senders[peerCode] = this.senders[peerCode] || {};
    if (this.micOn && this.localStream && !sd.audio && this.localStream.getAudioTracks) {
      var at = this.localStream.getAudioTracks()[0];
      if (at && at.readyState !== 'ended') {
        at.enabled = !this.muted;
        sd.audio = pc.addTrack(at, this.localStream);
      }
    }
    if (this.camOn && this.camStream && !sd.cam && this.camStream.getVideoTracks) {
      var vt = this.camStream.getVideoTracks()[0];
      if (vt && vt.readyState !== 'ended') sd.cam = pc.addTrack(vt, this.camStream);
    }
    if (this.screenOn && this.screenStream && !sd.screen && this.screenStream.getVideoTracks) {
      var st = this.screenStream.getVideoTracks()[0];
      if (st && st.readyState !== 'ended') sd.screen = pc.addTrack(st, this.screenStream);
    }
  };
  GroupVoice.prototype.hasUnnegotiatedLocalTracks = function (peerCode, pc) {
    if (!pc || typeof pc.getTransceivers !== 'function') return false;
    var sd = this.senders[peerCode];
    if (!sd) return false;
    var activeSenders = [];
    if (sd.audio && this.micOn) activeSenders.push(sd.audio);
    if (sd.cam && this.camOn) activeSenders.push(sd.cam);
    if (sd.screen && this.screenOn) activeSenders.push(sd.screen);
    if (!activeSenders.length) return false;
    var trs = pc.getTransceivers() || [];
    for (var i = 0; i < activeSenders.length; i++) {
      var sender = activeSenders[i];
      var tr = null;
      for (var j = 0; j < trs.length; j++) {
        if (trs[j] && trs[j].sender === sender) { tr = trs[j]; break; }
      }
      if (!tr) continue;
      var curDir = tr.currentDirection || '';
      if (tr.mid == null || (curDir !== 'sendonly' && curDir !== 'sendrecv')) return true;
    }
    return false;
  };
  GroupVoice.prototype.flushPendingIce = function (peerCode, pc) {
    var q = this.pendingIce[peerCode];
    if (!q || !q.length || !pc || !pc.addIceCandidate) return;
    this.pendingIce[peerCode] = [];
    q.forEach(function (cand) {
      var cleanCand = serializeIce(cand);
      if (!cleanCand) return;
      try { pc.addIceCandidate(cleanCand).catch(function () {}); } catch (e) {}
    });
  };
  GroupVoice.prototype.renegotiatePeer = function (code, opts) {
    var self = this;
    var iceRestart = !!(opts && opts.iceRestart);
    return this.enqueuePeer(code, function () {
      var pc = self.peers[code];
      if (!pc || !pc.createOffer) return;
      self.attachExtraTracks(code, pc);
      // 僅收聽模式（無麥克風、無鏡頭、無螢幕）若擔任 offerer，確保至少有一個 recvonly audio transceiver
      if (self.micOn && !self.localStream && !self.camOn && !self.screenOn && typeof pc.addTransceiver === 'function' && typeof pc.getTransceivers === 'function') {
        var hasAudioTr = (pc.getTransceivers() || []).some(function (t) {
          return (t.sender && t.sender.track && t.sender.track.kind === 'audio') || (t.receiver && t.receiver.track && t.receiver.track.kind === 'audio');
        });
        if (!hasAudioTr) {
          try { pc.addTransceiver('audio', { direction: 'recvonly' }); } catch (e) {}
        }
      }
      if (self.makingOffer[code] || (pc.signalingState && pc.signalingState !== 'stable')) {
        self.needRenegotiate[code] = true;
        return;
      }
      self.needRenegotiate[code] = false;
      self.makingOffer[code] = true;
      var offerOpts = iceRestart ? { iceRestart: true } : undefined;
      return (offerOpts ? pc.createOffer(offerOpts) : pc.createOffer()).then(function (off) {
        if (self.peers[code] !== pc) return;
        return pc.setLocalDescription(off).then(function () {
          self.lastOfferSentAt[code] = Date.now();
          self.sendSignal(code, 'offer', serializeDesc(off));
        });
      }).catch(function () {
        if (self.peers[code] === pc) self.needRenegotiate[code] = true;
      }).then(function () {
        self.makingOffer[code] = false;
      });
    });
  };
  GroupVoice.prototype.renegotiateAll = function () {
    var self = this;
    Object.keys(this.peers).forEach(function (code) {
      self.renegotiatePeer(code);
    });
  };
  GroupVoice.prototype.restartPeer = function (code) {
    if (!code) return;
    var pc = this.peers[code];
    if (pc && (this.active || this.myCode < code)) {
      this.renegotiatePeer(code, { iceRestart: true });
    } else {
      this.dropPeer(code);
      this.sendSignal(code, 'need_offer', { sid: this.sessionId, ts: Date.now() });
    }
    this.onUpdate();
  };
  GroupVoice.prototype.stopStreamKind = function (kind) {
    var key = kind === 'screen' ? 'screenStream' : 'camStream';
    var flag = kind === 'screen' ? 'screenOn' : 'camOn';
    var st = this[key];
    var streamId = (st && st.id) || '';
    this[flag] = false;
    this[key] = null;
    var hasPeers = Object.keys(this.peers).length > 0;
    if (hasPeers) this.passive = true;
    Object.keys(this.peers).forEach(function (code) {
      var pc = this.peers[code], sd = this.senders[code];
      if (pc && sd && sd[kind] && pc.removeTrack) {
        try { pc.removeTrack(sd[kind]); } catch (e) {}
        delete sd[kind];
      }
      this.sendSignal(code, 'media_stop', { kind: kind, streamId: streamId });
    }, this);
    if (st && st.getTracks) {
      st.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
    }
    this.syncActiveFlag();
    this.renegotiateAll();
    this.onUpdate();
  };
  GroupVoice.prototype.toggleCamera = function () {
    var self = this;
    if (this.camOn) {
      this.stopStreamKind('cam');
      return Promise.resolve({ ok: true, on: false, msg: '已關閉視訊鏡頭' });
    }
    var md = typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function';
    if (!md) return Promise.resolve({ ok: false, on: false, msg: '此瀏覽器不支援開啟視訊鏡頭' });
    this.replayMedia();
    var p = navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 20 } }
    }).catch(function () {
      return navigator.mediaDevices.getUserMedia({ video: true });
    });
    return p.then(function (st) {
      self.camStream = st;
      self.camOn = true;
      self.syncActiveFlag();
      self.listenSignals();
      var vt = st.getVideoTracks && st.getVideoTracks()[0];
      if (vt) vt.onended = function () { if (self.camOn) self.stopStreamKind('cam'); };
      self.renegotiateAll();
      self.onUpdate();
      return { ok: true, on: true, msg: '已開啟視訊（P2P 直連，不耗 Firebase 流量）' };
    }, function () {
      return { ok: false, on: false, msg: '無法存取視訊鏡頭（請允許相機權限）' };
    });
  };
  GroupVoice.prototype.toggleScreen = function () {
    var self = this;
    if (this.screenOn) {
      this.stopStreamKind('screen');
      return Promise.resolve({ ok: true, on: false, msg: '已停止分享螢幕' });
    }
    var md = typeof navigator !== 'undefined' && navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === 'function';
    if (!md) return Promise.resolve({ ok: false, on: false, msg: '此裝置或瀏覽器不支援分享螢幕（建議使用電腦瀏覽器）' });
    this.replayMedia();
    return navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }).then(function (st) {
      self.screenStream = st;
      self.screenOn = true;
      self.syncActiveFlag();
      self.listenSignals();
      var vt = st.getVideoTracks && st.getVideoTracks()[0];
      if (vt) vt.onended = function () { if (self.screenOn) { self.stopStreamKind('screen'); toast('已停止分享螢幕'); } };
      self.renegotiateAll();
      self.onUpdate();
      return { ok: true, on: true, msg: '已開始分享螢幕（P2P 直連，點擊畫面可放大）' };
    }, function () {
      return { ok: false, on: false, msg: '已取消分享螢幕' };
    });
  };
  GroupVoice.prototype.toggleMute = function () {
    if (!this.micOn && !this.active) return false;
    this.muted = !this.muted;
    if (this.localStream && this.localStream.getAudioTracks) {
      this.localStream.getAudioTracks().forEach(function (tr) { tr.enabled = !this.muted; }, this);
    }
    this.onUpdate();
    return this.muted;
  };
  GroupVoice.prototype.flushRoomRtc = function (toCode) {
    var self = this, d = db();
    var ch = this.outRtc[toCode];
    if (!d || !ch || !this.myCode || !toCode) return;
    if (this.rtcInFlight[toCode]) {
      this.rtcDirty[toCode] = true;
      return;
    }
    this.rtcInFlight[toCode] = true;
    this.rtcDirty[toCode] = false;
    var key = this.myCode + '_' + toCode;
    var snap = {
      from: ch.from,
      to: ch.to,
      sid: ch.sid,
      ts: Date.now(),
      sdpSeq: ch.sdpSeq || 0,
      sdpKind: ch.sdpKind || '',
      sdp: ch.sdp || null,
      iceSeq: ch.iceSeq || 0,
      ices: (ch.ices || []).slice(-30),
      stopSeq: ch.stopSeq || 0,
      stop: ch.stop || null,
      needOfferSeq: ch.needOfferSeq || 0
    };
    var patch = { updatedTs: snap.ts };
    patch['rtc.' + key] = snap;
    var ref = roomDocRef(d, this.roomId, isRoomFb(this.roomId));
    var p = typeof ref.update === 'function'
      ? ref.update(patch).catch(function () {
          var nested = { kind: 'discuss_room', updatedTs: snap.ts, rtc: {} };
          nested.rtc[key] = snap;
          return ref.set ? ref.set(nested, { merge: true }) : null;
        })
      : Promise.resolve();
    p.catch(function () {}).then(function () {
      self.rtcInFlight[toCode] = false;
      if (self.rtcDirty[toCode] && self.outRtc[toCode]) {
        self.flushRoomRtc(toCode);
      }
    });
  };
  GroupVoice.prototype.sendRoomRtc = function (toCode, kind, data) {
    var ch = this.outRtc[toCode];
    if (!ch) {
      ch = this.outRtc[toCode] = {
        from: this.myCode, to: toCode, sid: this.sessionId, ts: Date.now(),
        sdpSeq: 0, sdpKind: '', sdp: null,
        iceSeq: 0, ices: [],
        stopSeq: 0, stop: null,
        needOfferSeq: 0
      };
    }
    ch.ts = Date.now();
    if (kind === 'offer' || kind === 'answer') {
      var sd = serializeDesc(data);
      if (!sd) return;
      ch.sdpSeq++;
      ch.sdpKind = kind;
      ch.sdp = sd;
    } else if (kind === 'ice') {
      var ic = serializeIce(data);
      if (!ic) return;
      ch.iceSeq++;
      ch.ices.push({ seq: ch.iceSeq, c: ic });
      if (ch.ices.length > 30) ch.ices = ch.ices.slice(-30);
    } else if (kind === 'media_stop') {
      ch.stopSeq++;
      ch.stop = data || { kind: 'cam', streamId: '' };
    } else if (kind === 'need_offer') {
      ch.needOfferSeq++;
    } else {
      return;
    }
    this.flushRoomRtc(toCode);
  };
  GroupVoice.prototype.consumeRoomRtc = function (rtcMap) {
    if (!rtcMap || typeof rtcMap !== 'object') return;
    this.lastRoomRtc = rtcMap;
    if (!this.active && !this.passive) return;
    var self = this, now = Date.now();
    Object.keys(rtcMap).forEach(function (k) {
      var entry = rtcMap[k];
      if (!entry || entry.to !== self.myCode || !entry.from || entry.from === self.myCode) return;
      if (now - (entry.ts || 0) > 60000) return;
      var from = entry.from;
      var seen = self.inRtcSeen[from];
      if (!seen || (entry.sid && seen.sid && seen.sid !== entry.sid)) {
        if (seen && seen.sid && entry.sid && seen.sid !== entry.sid) {
          self.dropPeer(from);
        }
        seen = self.inRtcSeen[from] = { sid: entry.sid || '', sdpSeq: 0, iceSeq: 0, stopSeq: 0, needOfferSeq: 0 };
      } else if (!seen.sid && entry.sid) {
        seen.sid = entry.sid;
      }
      if ((entry.sdpSeq || 0) > seen.sdpSeq && entry.sdp && entry.sdpKind) {
        seen.sdpSeq = entry.sdpSeq;
        self.handleSignal(from, entry.sdpKind, entry.sdp);
      }
      if (Array.isArray(entry.ices) && entry.ices.length) {
        var sortedIce = entry.ices.slice().sort(function (a, b) { return (a.seq || 0) - (b.seq || 0); });
        sortedIce.forEach(function (item) {
          if (item && (item.seq || 0) > seen.iceSeq && item.c) {
            seen.iceSeq = item.seq;
            self.handleSignal(from, 'ice', item.c);
          }
        });
      }
      if ((entry.stopSeq || 0) > seen.stopSeq && entry.stop) {
        seen.stopSeq = entry.stopSeq;
        self.handleSignal(from, 'media_stop', entry.stop);
      }
      if ((entry.needOfferSeq || 0) > seen.needOfferSeq) {
        seen.needOfferSeq = entry.needOfferSeq;
        self.handleSignal(from, 'need_offer', { sid: entry.sid || '' });
      }
    });
  };
  GroupVoice.prototype.clearOutRtc = function (peerCode) {
    var d = db(), delVal = fieldDelete();
    if (!d || !this.myCode) return;
    var targets = peerCode ? [peerCode] : Object.keys(this.outRtc);
    if (!targets.length) return;
    var patch = { updatedTs: Date.now() };
    var any = false;
    targets.forEach(function (tc) {
      if (this.outRtc[tc]) {
        delete this.outRtc[tc];
        if (delVal) {
          patch['rtc.' + this.myCode + '_' + tc] = delVal;
          any = true;
        }
      }
    }, this);
    if (any) {
      try {
        var ref = roomDocRef(d, this.roomId, isRoomFb(this.roomId));
        if (ref && typeof ref.update === 'function') ref.update(patch).catch(function () {});
      } catch (e) {}
    }
  };
  GroupVoice.prototype.sendSignal = function (toCode, kind, data) {
    var d = db();
    if (!d || (!this.active && !this.passive && kind !== 'media_stop' && kind !== 'need_offer')) return;
    var payload = data;
    if (kind === 'offer' || kind === 'answer') {
      payload = serializeDesc(data);
      if (!payload) return;
    } else if (kind === 'ice') {
      payload = serializeIce(data);
      if (!payload) return;
    }
    var self = this, fb = isRoomFb(this.roomId);
    if (fb) {
      this.sendRoomRtc(toCode, kind, payload);
      return;
    }
    var raw = JSON.stringify(payload), now = Date.now(), seq = ++this.sigSeq;
    try {
      d.collection(COL).doc(this.roomId).collection('signals').add({
        from: this.myCode, to: toCode, kind: kind, sid: this.sessionId, seq: seq, data: raw, ts: now
      }).catch(function (err) {
        if (isPermErr(err)) {
          useFallbackCol = true;
          roomFbMap[self.roomId] = true;
          self.sendRoomRtc(toCode, kind, payload);
        }
      });
    } catch (e) {}
  };
  GroupVoice.prototype.listenSignals = function (asPassive) {
    var self = this, d = db();
    if (asPassive) this.passive = true;
    if (this.lastRoomRtc) this.consumeRoomRtc(this.lastRoomRtc);
    if (!d || this.sigUnsub) return;
    if (isRoomFb(this.roomId)) return; // 降級模式直接透過房間文件 rtc 欄位即時同步，不再碰 petMsg 規則限制
    function watch() {
      if (!self.active && !self.passive) return;
      if (self.sigUnsub) { try { self.sigUnsub(); } catch (e) {} self.sigUnsub = null; }
      try {
        var q = d.collection(COL).doc(self.roomId).collection('signals').where('to', '==', self.myCode);
        self.sigUnsub = q.onSnapshot(function (qs) {
          var batch = [];
          qs.forEach(function (doc) {
            if (self.seenSigs[doc.id]) return;
            self.seenSigs[doc.id] = 1;
            var v = doc.data();
            if (!v || !v.from || v.from === self.myCode) return;
            if (Date.now() - (v.ts || 0) > 60000) return;
            var payload = null;
            try { payload = JSON.parse(v.data || v.text || ''); } catch (e) {}
            if (payload) batch.push({ from: v.from, kind: v.kind || v.name, payload: payload, ts: Number(v.ts) || 0, seq: Number(v.seq) || 0, sid: v.sid || '' });
            if (doc.ref && doc.ref.delete) doc.ref.delete().catch(function () {});
          });
          batch.sort(function (a, b) { return (a.ts - b.ts) || (a.seq - b.seq); });
          batch.forEach(function (item) {
            if (item.sid && self.peerSessions[item.from] && self.peerSessions[item.from] !== item.sid) {
              self.dropPeer(item.from);
            }
            if (item.sid) self.peerSessions[item.from] = item.sid;
            self.handleSignal(item.from, item.kind, item.payload);
          });
        }, function (err) {
          if (isPermErr(err)) {
            useFallbackCol = true;
            roomFbMap[self.roomId] = true;
            if (self.sigUnsub) { try { self.sigUnsub(); } catch (e) {} self.sigUnsub = null; }
            if (self.lastRoomRtc) self.consumeRoomRtc(self.lastRoomRtc);
          }
        });
      } catch (e) {}
    }
    watch();
  };
  GroupVoice.prototype.removeRemoteVideo = function (vidKey) {
    if (!this.remoteVideos[vidKey]) return false;
    delete this.remoteVideos[vidKey];
    this.onUpdate();
    return true;
  };
  GroupVoice.prototype.prunePeerVideos = function (peerCode, camOn, screenOn) {
    var self = this, changed = false, now = Date.now();
    var prev = this.peerMediaState[peerCode];
    var hadVideoBefore = !!(prev && (prev.camOn || prev.screenOn));
    this.peerMediaState[peerCode] = { camOn: !!camOn, screenOn: !!screenOn };
    var keys = Object.keys(this.remoteVideos).filter(function (k) {
      return self.remoteVideos[k] && self.remoteVideos[k].code === peerCode;
    });
    if (!keys.length) return false;
    var expected = (camOn ? 1 : 0) + (screenOn ? 1 : 0);
    if (expected === 0) {
      keys.forEach(function (k) {
        var rv = self.remoteVideos[k];
        var freshWebRtc = !hadVideoBefore && rv && rv.addedAt && (now - rv.addedAt < 4000) && rv.track && rv.track.readyState !== 'ended';
        if (freshWebRtc) return;
        delete self.remoteVideos[k];
        changed = true;
      });
    } else {
      keys.forEach(function (k) {
        var rv = self.remoteVideos[k];
        var vts = rv && rv.stream && rv.stream.getVideoTracks ? rv.stream.getVideoTracks() : [];
        // 注意：新建立的遠端視訊軌在首張影格抵達前 muted 為 true，不可因 muted 而誤刪！
        var dead = (rv && rv.track && rv.track.readyState === 'ended') || (vts.length > 0 && vts.every(function (t) { return t.readyState === 'ended'; }));
        if (dead) { delete self.remoteVideos[k]; changed = true; }
      });
    }
    if (changed) this.onUpdate();
    return changed;
  };
  GroupVoice.prototype.ensurePeer = function (peerCode) {
    var self = this;
    if (this.peers[peerCode]) return this.peers[peerCode];
    if (typeof RTCPeerConnection !== 'function') return null;
    var pc = new RTCPeerConnection(ICE_CFG);
    this.peers[peerCode] = pc;
    this.pendingIce[peerCode] = this.pendingIce[peerCode] || [];
    this.peerConnState[peerCode] = 'connecting';
    this.iceRestartCount[peerCode] = 0;
    this.attachExtraTracks(peerCode, pc);
    pc.onicecandidate = function (ev) {
      if (self.peers[peerCode] !== pc) return;
      if (ev && ev.candidate) self.sendSignal(peerCode, 'ice', ev.candidate);
    };
    function handleConnChange() {
      if (self.peers[peerCode] !== pc) return;
      var st = pc.connectionState || pc.iceConnectionState || '';
      var ice = pc.iceConnectionState || '';
      if (ice === 'connected' || ice === 'completed' || st === 'connected') {
        self.peerConnState[peerCode] = 'connected';
        self.iceRestartCount[peerCode] = 0;
        if (self.iceRestartTimers[peerCode]) { clearTimeout(self.iceRestartTimers[peerCode]); delete self.iceRestartTimers[peerCode]; }
        self.replayMedia();
        self.onUpdate();
      } else if (ice === 'failed' || st === 'failed') {
        self.peerConnState[peerCode] = 'failed';
        self.onUpdate();
        if ((self.iceRestartCount[peerCode] || 0) < 3) {
          self.iceRestartCount[peerCode] = (self.iceRestartCount[peerCode] || 0) + 1;
          if (self.active || self.myCode < peerCode) {
            self.renegotiatePeer(peerCode, { iceRestart: true });
          } else {
            self.sendSignal(peerCode, 'need_offer', { sid: self.sessionId, ts: Date.now() });
          }
        }
      } else if (ice === 'disconnected' || st === 'disconnected') {
        self.peerConnState[peerCode] = 'disconnected';
        self.onUpdate();
        if (!self.iceRestartTimers[peerCode]) {
          self.iceRestartTimers[peerCode] = setTimeout(function () {
            delete self.iceRestartTimers[peerCode];
            if (self.peers[peerCode] !== pc) return;
            var curIce = pc.iceConnectionState || '';
            if (curIce === 'disconnected' || curIce === 'failed') {
              if (self.active || self.myCode < peerCode) self.renegotiatePeer(peerCode, { iceRestart: true });
              else self.sendSignal(peerCode, 'need_offer', { sid: self.sessionId, ts: Date.now() });
            }
          }, 4000);
        }
      } else if (ice === 'checking' || st === 'connecting' || ice === 'new') {
        self.peerConnState[peerCode] = 'connecting';
        self.onUpdate();
      }
    }
    pc.oniceconnectionstatechange = handleConnChange;
    pc.onconnectionstatechange = handleConnChange;
    pc.ontrack = function (ev) {
      if (self.peers[peerCode] !== pc) return;
      var stream = (ev && ev.streams && ev.streams[0]) || (ev && ev.track && typeof MediaStream === 'function' ? new MediaStream([ev.track]) : null);
      if (!stream || typeof document === 'undefined') return;
      var isVid = ev.track ? (ev.track.kind === 'video') : !!(stream.getVideoTracks && stream.getVideoTracks().length > 0);
      if (isVid) {
        var vidStream = stream;
        var vidKey = peerCode + '_' + (stream.id || (ev.track && ev.track.id) || 'v');
        var entry = { code: peerCode, stream: vidStream, streamId: stream.id || '', track: ev.track || null, addedAt: Date.now(), unmuted: !(ev.track && ev.track.muted) };
        self.remoteVideos[vidKey] = entry;
        if (ev.track) {
          ev.track.onended = function () { self.removeRemoteVideo(vidKey); };
          ev.track.onunmute = function () {
            if (ev.track.readyState === 'ended') return;
            entry.unmuted = true;
            entry.addedAt = Date.now();
            self.remoteVideos[vidKey] = entry;
            self.onUpdate();
          };
          ev.track.onmute = function () {
            if (ev.track.readyState === 'ended') { self.removeRemoteVideo(vidKey); return; }
            if (!entry.unmuted) return; // 尚未收到首張影格前的初始 mute 不得誤刪
            setTimeout(function () {
              var rv = self.remoteVideos[vidKey];
              if (!rv || rv !== entry) return;
              if (ev.track.readyState === 'ended' || (ev.track.muted && self.peerMediaState[peerCode] && !self.peerMediaState[peerCode].camOn && !self.peerMediaState[peerCode].screenOn)) {
                self.removeRemoteVideo(vidKey);
              }
            }, 2500);
          };
        }
        if (stream.addEventListener) {
          stream.addEventListener('removetrack', function () {
            var vts = stream.getVideoTracks ? stream.getVideoTracks() : [];
            if (!vts.length || vts.every(function (t) { return t.readyState === 'ended'; })) {
              self.removeRemoteVideo(vidKey);
            }
          });
        }
        self.onUpdate();
        return;
      }
      var audioStream = (ev.track && typeof MediaStream === 'function') ? new MediaStream([ev.track]) : stream;
      var au = self.audios[peerCode];
      if (!au) {
        au = document.createElement('audio');
        au.autoplay = true;
        au.muted = false;
        au.setAttribute('playsinline', '');
        au.style.display = 'none';
        document.body.appendChild(au);
        self.audios[peerCode] = au;
      }
      au.srcObject = audioStream;
      if (au.play) {
        try {
          var p = au.play();
          if (p && typeof p.then === 'function') {
            p.catch(function () {
              self.audioBlocked = true;
              self.onUpdate();
            });
          }
        } catch (e) {}
      }
    };
    return pc;
  };
  GroupVoice.prototype.hasIncomingOfferInRtc = function (fromCode) {
    var m = this.lastRoomRtc;
    if (!m || !fromCode || !this.myCode) return false;
    var entry = m[fromCode + '_' + this.myCode];
    if (!entry || entry.sdpKind !== 'offer' || !entry.sdp) return false;
    if (Date.now() - (entry.ts || 0) > 60000) return false;
    var seen = this.inRtcSeen[fromCode];
    return !seen || (entry.sdpSeq || 0) > (seen.sdpSeq || 0) || (entry.sid && seen.sid && entry.sid !== seen.sid);
  };
  GroupVoice.prototype.syncPeers = function (callMemberCodes, roomMemberMap) {
    var self = this, now = Date.now();
    if (!this.active && !this.passive) return;
    var keep = {};
    (callMemberCodes || []).forEach(function (code) {
      if (!code || code === self.myCode) return;
      keep[code] = 1;
      var peerMeta = roomMemberMap && roomMemberMap[code];
      var peerSession = peerMeta && peerMeta.mediaSession ? String(peerMeta.mediaSession) : '';
      if (peerSession && self.peerSessions[code] && self.peerSessions[code] !== peerSession) {
        self.dropPeer(code);
      }
      if (peerSession) self.peerSessions[code] = peerSession;

      var existingPc = self.peers[code];
      var existingDead = existingPc && (existingPc.connectionState === 'failed' || existingPc.connectionState === 'closed' || existingPc.iceConnectionState === 'failed' || existingPc.iceConnectionState === 'closed');
      if (existingDead) {
        self.dropPeer(code);
        existingPc = null;
      }

      var peerIsActive = !peerMeta || !!(peerMeta.micOn || peerMeta.camOn || peerMeta.screenOn);
      if (!existingPc && self.active) {
        // 雙方都在通話／視訊時用 code 大小決定誰先發 offer 避免撞車；若對方僅被動觀看，由主動方直接發 offer
        if (!peerIsActive || self.myCode < code) {
          var pc = self.ensurePeer(code);
          if (pc && pc.createOffer) self.renegotiatePeer(code);
        } else if (!self.hasIncomingOfferInRtc(code) && now - (self.needOfferSentAt[code] || 0) > 4000) {
          self.needOfferSentAt[code] = now;
          self.sendSignal(code, 'need_offer', { sid: self.sessionId, ts: now });
        }
      } else if (!existingPc && self.passive && peerMeta && (peerMeta.camOn || peerMeta.screenOn)) {
        // 被動觀看者若尚未收到對方的 offer（例如重新整理或晚進房），主動通知對方補發 offer
        if (!self.hasIncomingOfferInRtc(code) && now - (self.needOfferSentAt[code] || 0) > 3500) {
          self.needOfferSentAt[code] = now;
          self.sendSignal(code, 'need_offer', { sid: self.sessionId, ts: now });
        }
      }
    });
    Object.keys(this.peers).forEach(function (code) {
      if (keep[code]) return;
      // 對方若因切到背景／分享螢幕而心跳稍慢，只要 WebRTC 仍連線且未離開討論室，就不要主動斷開！
      var pc = this.peers[code];
      var liveConn = pc && (pc.connectionState === 'connected' || pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed');
      var stillInRoom = !roomMemberMap || !!roomMemberMap[code];
      if (liveConn && stillInRoom) return;
      self.dropPeer(code);
    }, this);
  };
  GroupVoice.prototype.handleSignal = function (fromCode, kind, data) {
    var self = this;
    if (kind === 'media_stop') {
      var sid = data && data.streamId ? String(data.streamId) : '';
      var matched = false;
      Object.keys(this.remoteVideos).forEach(function (k) {
        var rv = self.remoteVideos[k];
        if (!rv || rv.code !== fromCode) return;
        if (sid && (rv.streamId === sid || k === fromCode + '_' + sid)) {
          delete self.remoteVideos[k];
          matched = true;
        }
      });
      if (!matched) {
        var peerKeys = Object.keys(this.remoteVideos).filter(function (k) { return self.remoteVideos[k] && self.remoteVideos[k].code === fromCode; });
        peerKeys.forEach(function (k) {
          var rv = self.remoteVideos[k];
          var dead = (rv.track && (rv.track.readyState === 'ended' || rv.track.muted)) || peerKeys.length === 1;
          if (dead) { delete self.remoteVideos[k]; matched = true; }
        });
      }
      if (matched) this.onUpdate();
      return;
    }
    if (kind === 'need_offer') {
      if (!this.active) return;
      var curPc = this.peers[fromCode];
      var curDead = curPc && (curPc.connectionState === 'failed' || curPc.connectionState === 'closed' || curPc.iceConnectionState === 'failed' || curPc.iceConnectionState === 'closed');
      if (curPc && !curDead && Date.now() - (this.lastOfferSentAt[fromCode] || 0) < 2000) return;
      if (curDead) this.dropPeer(fromCode);
      var npc = this.ensurePeer(fromCode);
      if (npc && npc.createOffer) {
        this.renegotiatePeer(fromCode, curPc && !curDead ? { iceRestart: true } : undefined);
      }
      return;
    }
    return this.enqueuePeer(fromCode, function () {
      var pc = self.ensurePeer(fromCode);
      if (!pc) return;
      if (kind === 'offer') {
        var offerCollision = !!self.makingOffer[fromCode] || (pc.signalingState && pc.signalingState !== 'stable');
        var polite = self.myCode > fromCode;
        if (offerCollision && !polite) return;
        var prep = Promise.resolve();
        if (offerCollision && polite && pc.setLocalDescription) {
          prep = pc.setLocalDescription({ type: 'rollback' }).catch(function () {});
        }
        return prep.then(function () {
          return pc.setRemoteDescription(data);
        }).then(function () {
          self.flushPendingIce(fromCode, pc);
          self.attachExtraTracks(fromCode, pc);
          return pc.createAnswer();
        }).then(function (ans) {
          return pc.setLocalDescription(ans).then(function () {
            self.sendSignal(fromCode, 'answer', serializeDesc(ans));
            // 在 setLocalDescription(answer) 後再檢查 transceiver 方向，避免誤刪剛加入的新視訊軌
            if (typeof pc.getTransceivers === 'function') {
              var liveTrackIds = {};
              pc.getTransceivers().forEach(function (tr) {
                var dir = tr.currentDirection || tr.direction || '';
                var tk = tr.receiver && tr.receiver.track;
                if (tk && tk.kind === 'video' && tk.readyState !== 'ended' && (dir === 'recvonly' || dir === 'sendrecv')) {
                  liveTrackIds[tk.id] = 1;
                }
              });
              var pruned = false;
              Object.keys(self.remoteVideos).forEach(function (k) {
                var rv = self.remoteVideos[k];
                if (rv && rv.code === fromCode && rv.track && rv.track.id && !liveTrackIds[rv.track.id]) {
                  delete self.remoteVideos[k];
                  pruned = true;
                }
              });
              if (pruned) self.onUpdate();
            }
            // 若本地仍有尚未被對方 offer m-line 納入的音訊／視訊／螢幕軌，立即補發一次 offer
            if (self.needRenegotiate[fromCode] || self.hasUnnegotiatedLocalTracks(fromCode, pc)) {
              self.renegotiatePeer(fromCode);
            }
          });
        }).catch(function () {});
      } else if (kind === 'answer') {
        if (pc.signalingState && pc.signalingState !== 'have-local-offer') return;
        return pc.setRemoteDescription(data).then(function () {
          self.flushPendingIce(fromCode, pc);
          if (self.needRenegotiate[fromCode] || self.hasUnnegotiatedLocalTracks(fromCode, pc)) {
            self.renegotiatePeer(fromCode);
          }
        }).catch(function () {});
      } else if (kind === 'ice') {
        var cleanCand = serializeIce(data);
        if (!cleanCand) return;
        if (pc.signalingState && !pc.remoteDescription) {
          (self.pendingIce[fromCode] = self.pendingIce[fromCode] || []).push(cleanCand);
          return;
        }
        return pc.addIceCandidate(cleanCand).catch(function () {});
      }
    });
  };
  GroupVoice.prototype.dropPeer = function (code) {
    if (this.iceRestartTimers[code]) { clearTimeout(this.iceRestartTimers[code]); delete this.iceRestartTimers[code]; }
    if (this.peers[code]) { try { this.peers[code].close(); } catch (e) {} delete this.peers[code]; }
    if (this.senders[code]) delete this.senders[code];
    if (this.makingOffer[code]) delete this.makingOffer[code];
    if (this.needRenegotiate[code]) delete this.needRenegotiate[code];
    if (this.pendingIce[code]) delete this.pendingIce[code];
    if (this.peerMediaState[code]) delete this.peerMediaState[code];
    if (this.peerConnState[code]) delete this.peerConnState[code];
    if (this.iceRestartCount[code]) delete this.iceRestartCount[code];
    if (this.peerQueue[code]) delete this.peerQueue[code];
    if (this.audios[code]) { try { this.audios[code].remove(); } catch (e) {} delete this.audios[code]; }
    Object.keys(this.remoteVideos).forEach(function (k) {
      if (this.remoteVideos[k] && this.remoteVideos[k].code === code) delete this.remoteVideos[k];
    }, this);
  };
  GroupVoice.prototype.leave = function () {
    this.active = false;
    this.passive = false;
    this.micOn = false;
    this.muted = false;
    this.camOn = false;
    this.screenOn = false;
    this.audioBlocked = false;
    if (this.sigUnsub) { try { this.sigUnsub(); } catch (e) {} this.sigUnsub = null; }
    this.clearOutRtc();
    Object.keys(this.peers).forEach(function (c) { this.dropPeer(c); }, this);
    [this.localStream, this.camStream, this.screenStream].forEach(function (st) {
      if (st && st.getTracks) st.getTracks().forEach(function (tr) { try { tr.stop(); } catch (e) {} });
    });
    this.localStream = null; this.camStream = null; this.screenStream = null;
    this.remoteVideos = {}; this.senders = {};
    this.makingOffer = {}; this.needRenegotiate = {}; this.pendingIce = {}; this.peerMediaState = {};
    this.peerConnState = {}; this.iceRestartCount = {}; this.peerQueue = {};
    this.onUpdate();
  };

  /* ---------- 3D 討論小會議室控制器 ---------- */
  var currentRoom = null;
  var menuEl = null, menuUnsub = null;

  function DiscussRoom(room, opts) {
    this.room = normRoom(room, room && room.id);
    this.returnToLobby = !!(opts && opts.fromLobby);
    this.keys = {}; this.jx = 0; this.jy = 0; this.yaw = 0; this.pitch = 0.62; this.camDist = 5.4;
    this.tt = 0; this.state = 'load'; this.last = 0;
    this.seatIdx = -1; this.seatMode = ''; this.auto = null; this.sitting = false;
    this.firstPerson = false; this.fpPitch = 0;
    this.studyT0 = 0; this.studyPaid = 0;
    this.players = {}; this.me = null;
    this.membersModal = null;
    this.chatModal = null; this.chatMessages = []; this.chatUnread = 0; this.chatUnsub = null; this._chatCleanup = null;
    this.mediaCollapsed = false; this._mediaTiles = {}; this.mediaToggleBtn = null; this.mediaTilesWrap = null; this.audioUnlockBtn = null;
    var o = me();
    this.voice = new GroupVoice(this.room.id, o ? o.friendCode : '', this.syncCallUi.bind(this));
  }
  DiscussRoom.prototype.isHost = function () { return isHost(this.room); };
  DiscussRoom.prototype.blockUi = function () {
    var self = this;
    this.unblockUi();
    this.cssEl = document.createElement('style');
    this.cssEl.textContent = '.left.panel,.right.panel{display:none !important}';
    if (document.head && document.head.appendChild) document.head.appendChild(this.cssEl);
    if (document.body && document.body.classList) {
      document.body.classList.remove('show-left-panel');
      document.body.classList.remove('show-right-panel');
    }
    this.stopTouch = function (e) { if (self.el && e.target && self.el.contains(e.target)) e.stopPropagation(); };
    TOUCH_EVS.forEach(function (n) { window.addEventListener(n, self.stopTouch, true); });
  };
  DiscussRoom.prototype.unblockUi = function () {
    var self = this;
    if (this.cssEl) { this.cssEl.remove(); this.cssEl = null; }
    if (this.stopTouch) {
      TOUCH_EVS.forEach(function (n) { window.removeEventListener(n, self.stopTouch, true); });
      this.stopTouch = null;
    }
    if (document.body && document.body.classList) {
      document.body.classList.remove('show-left-panel');
      document.body.classList.remove('show-right-panel');
    }
  };
  DiscussRoom.prototype.replayVideos = function () {
    [this.mediaBar, this.mediaFocus].forEach(function (box) {
      if (!box || typeof box.querySelectorAll !== 'function') return;
      var vids = box.querySelectorAll('video');
      for (var i = 0; i < vids.length; i++) {
        if (vids[i] && vids[i].play) try { vids[i].play().catch(function () {}); } catch (e) {}
      }
    });
    if (this.voice && this.voice.replayMedia) this.voice.replayMedia();
  };
  DiscussRoom.prototype.open = function () {
    var self = this;
    if (this.returnToLobby && root.PetLobby && root.PetLobby.current) {
      var lob = root.PetLobby.current();
      if (lob && lob.setPaused) lob.setPaused(true);
    }
    var wrap = el('div', 'position:fixed;inset:0;z-index:10012;background:#e8dfd2;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden');
    wrap.id = 'petDiscussRoot';
    wrap.addEventListener('pointerdown', function () {
      if (self.voice && self.voice.audioBlocked) self.voice.replayMedia();
    });
    var ld = el('div', 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#3d352d;font-size:16px;font-weight:700;background:#f4efe6', '走進討論室「' + this.room.name + '」…');
    wrap.appendChild(ld); this.ld = ld; this.el = wrap;
    document.body.appendChild(wrap);
    this.blockUi();
    this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.kd = function (e) {
      if (self.minimized || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
      var k = e.key ? e.key.toLowerCase() : '';
      self.keys[k] = true;
      if (k === 'v' && self.state === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) self.toggleFirstPerson();
    };
    this.ku = function (e) { self.keys[e.key.toLowerCase()] = false; };
    this.onBlur = function () { self.keys = {}; };
    this.onVisibility = function () {
      if (self.state === 'closed') return;
      self.pushMember(true);
      if (typeof document !== 'undefined' && !document.hidden) {
        self.replayVideos();
      }
    };
    this.onUnload = function () {
      if (self.room && !self.room.permanent && self.isHost()) {
        removeLocalRoom(self.room.id);
        var d0 = db();
        if (d0) { try { roomDeleteDoc(d0, self.room.id).catch(function () {}); } catch (e) {} }
      }
    };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku); window.addEventListener('blur', this.onBlur); window.addEventListener('beforeunload', this.onUnload);
    if (document.addEventListener) document.addEventListener('visibilitychange', this.onVisibility);
    root.Pet3D.loadThree().then(function () {
      I = root.Pet3D._i(); T = I.T; AV = root.PetAvatar;
      SH = (root.PetLobby && root.PetLobby.shared) || { clamp: clamp, angDiff: angDiff, petPose: function () {} };
      self.build();
    }, function () {
      ld.textContent = '3D 載入失敗，請連線後再試';
      setTimeout(function () { self.close(); }, 1500);
    });
  };
  DiscussRoom.prototype.build = function () {
    var self = this, s = S(), o = me();
    if (!o) { this.close(); return; }
    var st = root.Pet3D.stage && root.Pet3D.stage(); if (st) st.setActive(false);
    this.ld.remove();
    this.ren = new T.WebGLRenderer({ antialias: true });
    this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    this.el.appendChild(this.ren.domElement);

    this.scene = new T.Scene(); this.scene.background = new T.Color('#efe7dc');
    this.cam = new T.PerspectiveCamera(52, 1.6, 0.1, 80);
    if (I && I.initSceneRendering) {
      this._renderCtx = I.initSceneRendering(this.ren, this.scene, { preset: 'indoor', envMode: 'indoor' });
    } else {
      this.scene.add(new T.HemisphereLight(0xe6effa, 0xc0a88b, 0.95));
      var dl = new T.DirectionalLight(0xfff3de, 1.22); dl.position.set(4, 9, 6); this.scene.add(dl);
    }

    this.world = buildMeetingRoom(this.room.seatCount, this.room.name, this.room.id);
    if (I && I.enableShadows) I.enableShadows(this.world.group, { cast: true, receive: true });
    this.scene.add(this.world.group);

    var allMyPets = (s && Array.isArray(s.pets) ? s.pets : []).slice();
    this.me = this.makeAvatar(o.name, o.look, allMyPets, true);
    this.me.root.position.set(0, 0, HD - 1.2);
    this.me.root.rotation.y = Math.PI;
    var petTotal = this.me.pets.length;
    this.me.pets.forEach(function (mp, i) {
      var spread = petTotal > 1 ? ((i / (petTotal - 1)) - 0.5) * Math.min(3.2, petTotal * 0.72) : -0.8;
      var rowOff = Math.floor(i / 4) * 0.55;
      mp.pet.position.set(clamp(spread, -HW + 0.6, HW - 0.6), mp.baseY || 0, clamp(HD - 0.75 - rowOff, -HD + 0.6, HD - 0.5));
    });

    this.camPos = new T.Vector3(0, 4.4, HD + 3.2);
    this.lookAt = new T.Vector3(0, 1.0, 0);
    this.updateWallCutaway();
    this.hud();
    this.resize();
    this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);

    // 訂閱房間狀態（成員、座位、永久/密碼更新、踢人、刪房）與群組訊息
    this.syncMembers(activeMembers(this.room, Date.now()));
    this.subscribeRoom();
    this.subscribeChat();
    this.pushMember(true);
    this.hb = setInterval(function () { self.pushMember(true); }, 15000);

    this.state = 'play'; this.last = 0;
    this.onFrame = function (ts) { self.frame(ts); };
    this.raf = requestAnimationFrame(this.onFrame);
  };
  DiscussRoom.prototype.syncAvatarPets = function (c, petList) {
    if (!c) return;
    var list = Array.isArray(petList) ? petList.filter(Boolean) : [];
    var sigStr = JSON.stringify(list.map(function (p) {
      return [p.id || '', p.breedId || '', p.bcs || 5, p.muscle || 0, p.wear || '', !!p.harness];
    }));
    if (c.petSig === sigStr) return;
    var prevPos = (c.pets || []).map(function (mp) { return mp.pet && mp.pet.position ? mp.pet.position.clone() : null; });
    (c.pets || []).forEach(function (mp) { if (mp.pet && this.scene && this.scene.remove) this.scene.remove(mp.pet); }, this);
    c.pets = [];
    c.petSig = sigStr;
    var self = this;
    list.forEach(function (info, idx) {
      var allCl = {};
      if (root.PetCore && root.PetCore.CLOTHES) Object.keys(root.PetCore.CLOTHES).forEach(function (ck) { allCl[ck] = true; });
      if (info.wear) allCl[info.wear] = true;
      var fake = info.items ? info : { breedId: info.breedId, bcs: info.bcs || 5, muscle: info.muscle || 0, wear: info.wear || '', items: { clothes: allCl }, equip: {} };
      var g = I.buildPet(fake, 0.85);
      var isFish = !!(root.PetCore && root.PetCore.spOf && root.PetCore.spOf(fake) === 'fish');
      var baseY = isFish ? 0.52 : 0;
      if (isFish && T.SphereGeometry && T.MeshBasicMaterial) {
        var sc0 = (g.userData && g.userData.scale) || 1;
        var bub = new T.Mesh(
          new T.SphereGeometry(0.28 / sc0, 14, 12),
          new T.MeshBasicMaterial({ color: 0xb8ecff, transparent: true, opacity: 0.28 })
        );
        if (g.add) g.add(bub);
      }
      var prev = prevPos[idx];
      if (prev) {
        g.position.set(prev.x, baseY, prev.z);
      } else {
        var ang = (idx * 2.1) + 0.6;
        var rad = 0.85 + Math.floor(idx / 3) * 0.5;
        g.position.set(c.root.position.x + Math.sin(ang) * rad, baseY, c.root.position.z + Math.cos(ang) * rad);
      }
      self.scene.add(g);
      c.pets.push({ pet: g, isFish: isFish, baseY: baseY, ps: { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 + idx } });
    });
  };
  DiscussRoom.prototype.makeAvatar = function (name, look, petList, mine) {
    var c = { root: AV.build(look), A: AV.newAnim(), lookSig: JSON.stringify(look || {}), pets: [], petSig: '' };
    this.scene.add(c.root);
    c.label = AV.label(name || '同學', { bg: mine ? 'rgba(232,131,58,.92)' : 'rgba(42,60,72,.84)' });
    c.label.position.y = 1.95; c.root.add(c.label);
    var sh = new T.Mesh(new T.CircleGeometry(0.4, 18), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; c.root.add(sh);
    this.syncAvatarPets(c, petList);
    return c;
  };
  DiscussRoom.prototype.mkBtn = function (txt, css, fn) {
    var b = el('button', 'border:0;border-radius:14px;font-size:14px;font-weight:700;color:#fff;cursor:pointer;font-family:inherit;padding:10px 14px;box-shadow:0 4px 12px rgba(0,0,0,.22);' + (css || ''), txt);
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); });
    return b;
  };
  DiscussRoom.prototype.hud = function () {
    var self = this, wrap = this.el;
    var top = el('div', 'position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));padding:8px 10px 8px 14px;display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:rgba(28,32,38,.72);border-radius:18px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);z-index:3');
    var titleBox = el('div', 'flex:1;min-width:120px');
    this.titleEl = el('div', 'font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', this.room.name);
    this.subEl = el('div', 'font-size:12px;opacity:.85', '房號 ' + this.room.id + '・1/' + this.room.seatCount + ' 席');
    titleBox.appendChild(this.titleEl); titleBox.appendChild(this.subEl);
    top.appendChild(titleBox);

    this.copyBtn = this.mkBtn('複製邀請', 'background:#4a7c8c;padding:7px 11px;font-size:13px;box-shadow:none', function () { copyInvite(self.room); });
    this.membersBtn = this.mkBtn('成員', 'background:#5c6bc0;padding:7px 11px;font-size:13px;box-shadow:none', function () { self.openMembersModal(); });
    this.leaveBtn = this.mkBtn('離開', 'background:rgba(255,255,255,.2);padding:7px 12px;font-size:13px;box-shadow:none', function () { self.close(); });
    top.appendChild(this.copyBtn);
    top.appendChild(this.membersBtn);
    top.appendChild(this.leaveBtn);
    wrap.appendChild(top);

    this.statusEl = el('div', 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 68px);font-size:14px;font-weight:700;background:rgba(63,143,99,.9);padding:7px 15px;border-radius:999px;pointer-events:none;display:none;z-index:3;font-variant-numeric:tabular-nums');
    wrap.appendChild(this.statusEl);

    // 視角拖曳層
    var look = el('div', 'position:absolute;inset:0;z-index:1;touch-action:none');
    wrap.appendChild(look);
    var drag = null;
    look.addEventListener('pointerdown', function (e) {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch, fpPitch: self.fpPitch };
      if (look.setPointerCapture) try { look.setPointerCapture(e.pointerId); } catch (er) {}
    });
    look.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (self.firstPerson) {
        self.yaw = drag.yaw - (e.clientX - drag.x) * 0.006;
        self.fpPitch = clamp(drag.fpPitch - (e.clientY - drag.y) * 0.0045, -0.85, 0.85);
      } else {
        self.yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
        self.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.005, -0.55, 1.15);
      }
    });
    function up(e) { if (drag && e.pointerId === drag.id) drag = null; }
    look.addEventListener('pointerup', up); look.addEventListener('pointercancel', up);
    look.addEventListener('wheel', function (e) { self.camDist = clamp(self.camDist * (e.deltaY > 0 ? 1.08 : 0.93), 2.5, 9.5); e.preventDefault(); }, { passive: false });

    this.camModeBtn = this.mkBtn('第一人稱', 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);z-index:3;padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(28,32,38,.72);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)', function () { self.toggleFirstPerson(); });
    this.camModeBtn.title = '切換第一人稱 / 第三人稱視角 (V)';
    if (this.camModeBtn.setAttribute) { this.camModeBtn.setAttribute('data-cam-mode-btn', '1'); this.camModeBtn.setAttribute('data-cam-mode', '3p'); }
    wrap.appendChild(this.camModeBtn);

    // 左下虛擬搖桿
    var zone = el('div', 'position:absolute;left:0;bottom:0;width:44%;height:44%;touch-action:none;z-index:2');
    var base = el('div', 'position:absolute;left:22px;bottom:calc(28px + env(safe-area-inset-bottom));width:124px;height:124px;border-radius:50%;background:rgba(255,255,255,.22);border:2px solid rgba(255,255,255,.55)');
    var thumb = el('div', 'position:absolute;left:34px;top:34px;width:54px;height:54px;border-radius:50%;background:rgba(255,255,255,.82)');
    base.appendChild(thumb); zone.appendChild(base); wrap.appendChild(zone);
    var on = false, pid = null;
    function mv(e) {
      var rc = base.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.sqrt(dx * dx + dy * dy), mx = 60, k = d > mx ? mx / d : 1;
      dx *= k; dy *= k;
      thumb.style.left = (34 + dx) + 'px'; thumb.style.top = (34 + dy) + 'px';
      self.jx = dx / mx; self.jy = dy / mx;
    }
    zone.addEventListener('pointerdown', function (e) { on = true; pid = e.pointerId; if (zone.setPointerCapture) try { zone.setPointerCapture(pid); } catch (er) {} mv(e); e.preventDefault(); e.stopPropagation(); });
    zone.addEventListener('pointermove', function (e) { if (on && e.pointerId === pid) mv(e); });
    function jup(e) { if (e.pointerId !== pid) return; on = false; self.jx = 0; self.jy = 0; thumb.style.left = '34px'; thumb.style.top = '34px'; }
    zone.addEventListener('pointerup', jup); zone.addEventListener('pointercancel', jup);

    // 視訊與分享螢幕浮動小窗列（支援收起／展開、點擊放大，不因重繪重建 <video> 造成黑屏）
    this.mediaBar = el('div', 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);display:none;flex-direction:column;gap:8px;max-height:58vh;z-index:4;pointer-events:auto');
    this.mediaBar.id = 'petDiscussMediaBar';
    ['pointerdown', 'touchstart', 'touchmove', 'wheel'].forEach(function (evName) { self.mediaBar.addEventListener(evName, function (e) { e.stopPropagation(); }); });
    this.mediaToggleBtn = el('button', 'align-self:flex-start;display:none;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.32);border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;background:rgba(20,24,32,.84);color:#fff;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3);font-family:inherit;white-space:nowrap;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)', '收起視訊 ▴');
    if (this.mediaToggleBtn.setAttribute) {
      this.mediaToggleBtn.setAttribute('data-media-toggle', '1');
      this.mediaToggleBtn.setAttribute('aria-expanded', 'true');
    }
    this.mediaToggleBtn.onclick = function (e) { if (e && e.stopPropagation) e.stopPropagation(); self.toggleMediaCollapse(); };
    this.audioUnlockBtn = el('button', 'align-self:flex-start;display:none;border:0;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:700;background:#e8833a;color:#fff;cursor:pointer;box-shadow:0 4px 12px rgba(0,0,0,.3);font-family:inherit;white-space:nowrap', '🔊 點擊開啟通話聲音');
    if (this.audioUnlockBtn.setAttribute) this.audioUnlockBtn.setAttribute('data-media-audio-unlock', '1');
    this.audioUnlockBtn.onclick = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      if (self.voice) self.voice.replayMedia();
      self.replayVideos();
      self.syncCallUi();
    };
    this.mediaTilesWrap = el('div', 'display:flex;flex-direction:column;gap:8px;overflow-y:auto;max-height:calc(58vh - 40px);padding-right:2px');
    if (this.mediaTilesWrap.setAttribute) this.mediaTilesWrap.setAttribute('data-media-tiles-wrap', '1');
    this.mediaBar.appendChild(this.mediaToggleBtn);
    this.mediaBar.appendChild(this.audioUnlockBtn);
    this.mediaBar.appendChild(this.mediaTilesWrap);
    wrap.appendChild(this.mediaBar);

    // 右下互動按鈕（視訊、分享螢幕、靜音、群組訊息、群組通話、歷屆考題、讀書、坐下、滑手機）
    var side = el('div', 'position:absolute;right:14px;bottom:calc(28px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;align-items:flex-end;z-index:3');
    this.screenBtn = this.mkBtn('分享螢幕', 'background:#2f6b8a;min-width:104px;padding:8px 12px;font-size:13px', function () { self.toggleScreen(); });
    if (this.screenBtn.setAttribute) this.screenBtn.setAttribute('data-discuss-screen-btn', '1');
    this.camBtn = this.mkBtn('視訊', 'background:#4878a8;min-width:104px;padding:8px 12px;font-size:13px', function () { self.toggleCamera(); });
    if (this.camBtn.setAttribute) this.camBtn.setAttribute('data-discuss-cam-btn', '1');
    this.muteBtn = this.mkBtn('靜音', 'background:#607d8b;min-width:104px;padding:8px 12px;font-size:13px;display:none', function () { self.toggleMute(); });
    this.chatBtn = this.mkBtn('群組訊息', 'background:#2b8cc4;min-width:104px', function () { self.openChatModal(); });
    if (this.chatBtn.setAttribute) this.chatBtn.setAttribute('data-discuss-chat-btn', '1');
    this.callBtn = this.mkBtn('群組通話', 'background:#8d6bd1;min-width:104px', function () { self.toggleCall(); });
    this.examBtn = this.mkBtn('歷屆考題', 'background:#2b7cd3;min-width:104px;display:none', function () { self.enterExamMode(); });
    if (this.examBtn.setAttribute) this.examBtn.setAttribute('data-study-exam-btn', '1');
    this.studyBtn = this.mkBtn('讀書', 'background:#3f8f63;min-width:104px', function () { self.toggleStudy(); });
    if (this.studyBtn.setAttribute) this.studyBtn.setAttribute('data-discuss-study-btn', '1');
    this.sitBtn = this.mkBtn('坐下', 'background:#5a8f7b;min-width:104px', function () { self.toggleSit(); });
    if (this.sitBtn.setAttribute) this.sitBtn.setAttribute('data-discuss-sit-btn', '1');
    this.phoneBtn = this.mkBtn('滑手機', 'background:#7e57c2;min-width:104px', function () { self.togglePhone(); });
    if (this.phoneBtn.setAttribute) this.phoneBtn.setAttribute('data-discuss-phone-btn', '1');
    side.appendChild(this.screenBtn);
    side.appendChild(this.camBtn);
    side.appendChild(this.muteBtn);
    side.appendChild(this.chatBtn);
    side.appendChild(this.callBtn);
    side.appendChild(this.examBtn);
    side.appendChild(this.studyBtn);
    side.appendChild(this.sitBtn);
    side.appendChild(this.phoneBtn);
    wrap.appendChild(side);
  };
  DiscussRoom.prototype.resize = function () {
    if (!this.ren) return;
    var w = window.innerWidth, h = window.innerHeight;
    this.ren.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = w / h < 1 ? 64 : 52;
    this.cam.updateProjectionMatrix();
  };

  /* ---------- 讀書座位邏輯 ---------- */
  DiscussRoom.prototype.findOpenChair = function () {
    var taken = {};
    Object.keys(this.players).forEach(function (k) {
      var sIdx = this.players[k].data && this.players[k].data.seatIdx;
      if (typeof sIdx === 'number' && sIdx >= 0) taken[sIdx] = 1;
    }, this);
    var p = this.me.root.position, best = null, bd = 1e9;
    this.world.chairs.forEach(function (ch) {
      if (taken[ch.index]) return;
      var dx = ch.x - p.x, dz = ch.z - p.z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = ch; }
    });
    return best;
  };
  DiscussRoom.prototype.syncSeatButtons = function () {
    var seated = this.seatIdx >= 0;
    var m = seated ? (this.seatMode || 'study') : '';
    if (this.studyBtn) {
      this.studyBtn.textContent = m === 'study' ? '起來' : '讀書';
      this.studyBtn.style.outline = m === 'study' ? '3px solid #fff' : 'none';
    }
    if (this.sitBtn) {
      this.sitBtn.textContent = m === 'sit' ? '起來' : '坐下';
      this.sitBtn.style.outline = m === 'sit' ? '3px solid #fff' : 'none';
    }
    if (this.phoneBtn) {
      this.phoneBtn.textContent = m === 'phone' ? '起來' : '滑手機';
      this.phoneBtn.style.outline = m === 'phone' ? '3px solid #fff' : 'none';
    }
    if (this.examBtn) this.examBtn.style.display = m === 'study' ? '' : 'none';
  };
  DiscussRoom.prototype.toggleSeatMode = function (mode) {
    mode = (mode === 'sit' || mode === 'phone') ? mode : 'study';
    if (this.seatIdx >= 0) {
      if (this.seatMode === mode) { this.standUp(); return; }
      if (this.seatMode === 'study') {
        var prevSec = this.saveStudy();
        if (prevSec >= 1) toast('本次討論室讀書 ' + fmtTimer(prevSec));
      }
      this.seatMode = mode;
      if (mode === 'study' && this.sitting) {
        this.studyT0 = Date.now();
        this.studyPaid = 0;
        toast('在討論室切換為讀書 📖');
      } else if (mode === 'sit' && this.sitting) {
        toast('在討論室坐下休息');
      } else if (mode === 'phone' && this.sitting) {
        toast('在討論室滑手機中 📱');
      }
      this.syncSeatButtons();
      this.pushMember(true);
      return;
    }
    var ch = this.findOpenChair();
    if (!ch) { toast('圓桌目前沒有空位了'); return; }
    this.seatIdx = ch.index;
    this.seatMode = mode;
    this.auto = { x: ch.x, z: ch.z, ry: ch.ry, ch: ch };
    this.syncSeatButtons();
    this.pushMember(true);
  };
  DiscussRoom.prototype.toggleStudy = function () { this.toggleSeatMode('study'); };
  DiscussRoom.prototype.toggleSit = function () { this.toggleSeatMode('sit'); };
  DiscussRoom.prototype.togglePhone = function () { this.toggleSeatMode('phone'); };
  DiscussRoom.prototype.tickStudyCoins = function () {
    if (!this.sitting || this.seatMode !== 'study' || !this.studyT0) return 0;
    var sec = Math.floor((Date.now() - this.studyT0) / 1000);
    var paidNow = Math.floor(sec / 600);
    if (paidNow > this.studyPaid) {
      var add = (paidNow - this.studyPaid) * STUDY_COINS;
      this.studyPaid = paidNow;
      var st = S();
      if (st) { st.coins += add; if (root.PetStore && root.PetStore.save) root.PetStore.save(st); }
      toast('討論室讀書滿 ' + (paidNow * 10) + ' 分鐘，+' + add + ' 金幣');
    }
    return sec;
  };
  DiscussRoom.prototype.enterExamMode = function () {
    if (this.seatIdx < 0 || this.seatMode !== 'study' || this.state === 'closed') { toast('請先按下讀書模式'); return false; }
    if (!this.sitting) {
      if (this.auto && this.me && this.me.root) {
        this.me.root.position.set(this.auto.x, 0, this.auto.z);
        this.me.root.rotation.y = this.auto.ry;
      }
      this.sitting = true;
      this.studyT0 = Date.now();
      this.studyPaid = 0;
      this.pushMember(true);
    }
    var self = this;
    this.minimized = true;
    this.keys = {}; this.jx = 0; this.jy = 0;
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (this.el) this.el.style.display = 'none';
    this.unblockUi();
    document.body.style.overflow = '';
    if (root.PetStudyBridge && root.PetStudyBridge.enterExam) {
      root.PetStudyBridge.enterExam({
        source: 'discuss',
        label: '討論室',
        getSec: function () { return self.sitting && self.studyT0 ? Math.max(0, (Date.now() - self.studyT0) / 1000) : 0; },
        isPaused: function () { return false; },
        onTick: function () { self.tickStudyCoins(); },
        onReturnScene: function () { self.resumeFromExam(); },
        onEnd: function () { self.standUp(); self.close(true); }
      });
    }
    toast('已進入歷屆考題，討論室讀書計時持續計算中 📖');
    return true;
  };
  DiscussRoom.prototype.resumeFromExam = function () {
    if (!this.minimized || this.state === 'closed') return false;
    this.minimized = false;
    if (root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'discuss') {
      root.PetStudyBridge.clear();
    }
    if (root.PetUI && root.PetUI.close) root.PetUI.close();
    this.blockUi();
    document.body.style.overflow = 'hidden';
    if (this.el) this.el.style.display = '';
    this.replayVideos();
    this.tickStudyCoins();
    if (this.state === 'play' && !this.raf && this.onFrame) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.onFrame);
    }
    return true;
  };
  DiscussRoom.prototype.saveStudy = function () {
    if (!this.sitting || !this.studyT0) return 0;
    var sec = Math.floor((Date.now() - this.studyT0) / 1000);
    this.studyT0 = 0;
    this.studyPaid = 0;
    if (sec >= 1 && root.PetCore && root.PetCore.recordStudy) {
      root.PetCore.recordStudy(S(), sec, 'discuss', Date.now());
      if (root.PetStore && root.PetStore.save) root.PetStore.save(S());
    }
    return sec;
  };
  DiscussRoom.prototype.standUp = function () {
    var sec = this.saveStudy();
    var ch = this.auto && this.auto.ch;
    this.seatIdx = -1; this.seatMode = ''; this.auto = null; this.sitting = false;
    this.syncSeatButtons();
    if (this.statusEl) this.statusEl.style.display = 'none';
    if (ch && this.me) {
      this.me.root.position.x = ch.x - Math.sin(ch.ry) * 0.75;
      this.me.root.position.z = ch.z - Math.cos(ch.ry) * 0.75;
    }
    if (sec >= 1) toast('本次討論室讀書 ' + fmtTimer(sec));
    this.pushMember(true);
  };

  /* ---------- 群組通話 UI 與控制 ---------- */
  DiscussRoom.prototype.toggleCall = function () {
    var self = this;
    if (this.voice.micOn) {
      this.voice.leaveVoice();
      toast('已離開群組通話');
      this.pushMember(true);
      this.syncVoicePeers();
      return Promise.resolve({ ok: true, active: this.voice.active, micOn: false });
    }
    return this.voice.join().then(function (r) {
      toast(r.msg);
      self.pushMember(true);
      self.syncVoicePeers();
      return { ok: r.ok, active: self.voice.active, micOn: self.voice.micOn };
    });
  };
  DiscussRoom.prototype.toggleMute = function () {
    if (!this.voice.micOn && !this.voice.active) return;
    var m = this.voice.toggleMute();
    toast(m ? '已靜音 🔇' : '已取消靜音 🎙️');
    this.pushMember(true);
  };
  DiscussRoom.prototype.toggleCamera = function () {
    var self = this;
    return this.voice.toggleCamera().then(function (r) {
      toast(r.msg);
      self.pushMember(true);
      self.syncVoicePeers();
      return r;
    });
  };
  DiscussRoom.prototype.toggleScreen = function () {
    var self = this;
    return this.voice.toggleScreen().then(function (r) {
      toast(r.msg);
      self.pushMember(true);
      self.syncVoicePeers();
      return r;
    });
  };
  DiscussRoom.prototype.toggleMediaCollapse = function (forceVal) {
    this.mediaCollapsed = typeof forceVal === 'boolean' ? forceVal : !this.mediaCollapsed;
    this.renderMediaBar();
    if (!this.mediaCollapsed) this.replayVideos();
    return this.mediaCollapsed;
  };
  DiscussRoom.prototype.closeMediaFocus = function () {
    this._focusKey = '';
    if (this.mediaFocus) { this.mediaFocus.remove(); this.mediaFocus = null; }
  };
  DiscussRoom.prototype.openMediaFocus = function (label, stream, muted, key) {
    var self = this;
    this.closeMediaFocus();
    this._focusKey = key || '';
    var ov = el('div', 'position:fixed;inset:0;z-index:10023;background:rgba(10,12,16,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;gap:10px;touch-action:none');
    ov.id = 'petDiscussMediaFocus';
    var downPt = null;
    ov.addEventListener('pointerdown', function (e) {
      e.stopPropagation();
      downPt = { x: e.clientX || 0, y: e.clientY || 0 };
    });
    TOUCH_EVS.forEach(function (evName) {
      ov.addEventListener(evName, function (e) { e.stopPropagation(); });
    });
    ov.addEventListener('click', function (e) {
      if (e.target !== ov) return;
      if (downPt) {
        var dx = (e.clientX || 0) - downPt.x, dy = (e.clientY || 0) - downPt.y;
        if (Math.hypot(dx, dy) > 8) return; // 滑動／拖曳時不誤關畫面
      }
      self.closeMediaFocus();
    });
    var bar = el('div', 'display:flex;align-items:center;gap:8px;width:min(920px,100%)');
    bar.appendChild(el('b', 'flex:1;min-width:0;color:#fff;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', label));
    var vid = el('video', 'max-width:min(920px,100%);max-height:78vh;border-radius:14px;background:#000;object-fit:contain' + (key === 'me_cam' ? ';transform:scaleX(-1)' : ''));
    vid.autoplay = true; vid.muted = !!muted;
    if (vid.setAttribute) {
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.setAttribute('autoplay', '');
      if (muted) vid.setAttribute('muted', '');
    }
    if (typeof vid.requestPictureInPicture === 'function') {
      var pipBtn = el('button', 'border:0;border-radius:10px;padding:7px 12px;background:#2f6b8a;color:#fff;font-weight:700;cursor:pointer;font-size:13px;white-space:nowrap', '子母畫面');
      if (pipBtn.setAttribute) pipBtn.setAttribute('data-media-pip', '1');
      pipBtn.onclick = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        try { vid.requestPictureInPicture().catch(function () { toast('此瀏覽器暫不支援子母畫面'); }); } catch (err) { toast('此瀏覽器暫不支援子母畫面'); }
      };
      bar.appendChild(pipBtn);
    }
    var cb = el('button', 'border:0;border-radius:10px;padding:7px 14px;background:#fff;color:#1e2228;font-weight:700;cursor:pointer;white-space:nowrap', '縮小');
    cb.onclick = function () { self.closeMediaFocus(); };
    bar.appendChild(cb);
    ov.appendChild(bar); ov.appendChild(vid);
    this.mediaFocus = ov;
    this.el.appendChild(ov);
    // 先掛進 DOM 再指派 srcObject 與 play()，避免 Safari/Chrome 拒絕離屏播放
    vid.srcObject = stream;
    var tryPlayFocus = function () { if (vid.play) try { vid.play().catch(function () {}); } catch (e) {} };
    vid.onloadedmetadata = tryPlayFocus;
    vid.oncanplay = tryPlayFocus;
    tryPlayFocus();
  };
  DiscussRoom.prototype.renderMediaBar = function () {
    var self = this, bar = this.mediaBar, tilesWrap = this.mediaTilesWrap;
    if (!bar) return;
    if (!tilesWrap) tilesWrap = bar;
    var tiles = [];
    if (this.voice.camOn && this.voice.camStream) {
      tiles.push({ key: 'me_cam', label: '你・視訊', stream: this.voice.camStream, muted: true, isRemote: false });
    }
    if (this.voice.screenOn && this.voice.screenStream) {
      tiles.push({ key: 'me_screen', label: '你・螢幕分享', stream: this.voice.screenStream, muted: true, isRemote: false });
    }
    Object.keys(this.voice.remoteVideos || {}).forEach(function (k) {
      var rv = self.voice.remoteVideos[k];
      if (!rv || !rv.stream) return;
      var vts = rv.stream.getVideoTracks ? rv.stream.getVideoTracks() : [];
      if ((rv.track && rv.track.readyState === 'ended') || (vts.length > 0 && vts.every(function (t) { return t.readyState === 'ended'; }))) {
        delete self.voice.remoteVideos[k];
        return;
      }
      var pl = self.players[rv.code];
      var nm = (pl && pl.name) || rv.code;
      // 語音已由獨立 <audio> 播放，視訊格設為 muted 可避免手機瀏覽器 autoplay 政策阻擋畫面播放
      tiles.push({ key: k, code: rv.code, label: nm + '・畫面', stream: rv.stream, muted: true, isRemote: true, unmuted: !!rv.unmuted });
    });
    if (this.mediaFocus && this._focusKey && !tiles.some(function (t) { return t.key === self._focusKey; })) {
      this.closeMediaFocus();
    }
    if (!tiles.length) {
      this.mediaCollapsed = false;
    }
    var showAudioUnlock = !!(this.voice && this.voice.audioBlocked && Object.keys(this.voice.audios || {}).length > 0);
    if (this.audioUnlockBtn) {
      this.audioUnlockBtn.style.display = showAudioUnlock ? 'inline-flex' : 'none';
    }
    if (this.mediaToggleBtn) {
      if (tiles.length > 0) {
        this.mediaToggleBtn.style.display = 'inline-flex';
        this.mediaToggleBtn.textContent = this.mediaCollapsed
          ? ('展開視訊 (' + tiles.length + ') ▾')
          : ('收起視訊 (' + tiles.length + ') ▴');
        if (this.mediaToggleBtn.setAttribute) {
          this.mediaToggleBtn.setAttribute('aria-expanded', this.mediaCollapsed ? 'false' : 'true');
        }
      } else {
        this.mediaToggleBtn.style.display = 'none';
      }
    }
    bar.style.display = (tiles.length || showAudioUnlock) ? 'flex' : 'none';
    if (this.mediaTilesWrap) {
      this.mediaTilesWrap.style.display = (tiles.length && !this.mediaCollapsed) ? 'flex' : 'none';
    }

    // 保留既有的 <video> 元素避免重繪造成黑屏或失去播放權限
    var activeKeys = {};
    tiles.forEach(function (t) { activeKeys[t.key] = 1; });
    this._mediaTiles = this._mediaTiles || {};
    Object.keys(this._mediaTiles).forEach(function (k) {
      if (!activeKeys[k]) {
        var old = self._mediaTiles[k];
        if (old && old.wrap && old.wrap.remove) old.wrap.remove();
        delete self._mediaTiles[k];
      }
    });

    tiles.forEach(function (t) {
      var rec = self._mediaTiles[t.key];
      if (!rec) {
        var wrap = el('div', 'position:relative;width:148px;height:96px;border-radius:12px;overflow:hidden;background:#12151c;border:2px solid rgba(255,255,255,.35);box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer;flex:none');
        if (wrap.setAttribute) wrap.setAttribute('data-media-tile', t.key);
        var vid = el('video', 'width:100%;height:100%;object-fit:cover;display:block' + (t.key === 'me_cam' ? ';transform:scaleX(-1)' : ''));
        vid.autoplay = true; vid.muted = !!t.muted;
        if (vid.setAttribute) {
          vid.setAttribute('playsinline', '');
          vid.setAttribute('webkit-playsinline', '');
          vid.setAttribute('autoplay', '');
          if (t.muted) vid.setAttribute('muted', '');
        }
        var badge = el('div', 'position:absolute;left:50%;top:42%;transform:translate(-50%,-50%);font-size:11px;font-weight:700;background:rgba(16,18,24,.78);color:#ffd580;padding:3px 8px;border-radius:999px;white-space:nowrap;pointer-events:none;display:none', '');
        var cap = el('div', 'position:absolute;left:4px;bottom:4px;right:4px;font-size:11px;font-weight:700;background:rgba(16,18,24,.72);color:#fff;padding:2px 6px;border-radius:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis', t.label + ' ⤢');
        wrap.appendChild(vid);
        wrap.appendChild(badge);
        wrap.appendChild(cap);
        tilesWrap.appendChild(wrap);
        rec = { wrap: wrap, vid: vid, badge: badge, cap: cap, stream: null, data: t };
        self._mediaTiles[t.key] = rec;

        var ensurePlaying = function () {
          if (vid.videoWidth > 0) badge.style.display = 'none';
          if (vid.play) try { vid.play().catch(function () {}); } catch (e) {}
        };
        vid.onloadedmetadata = ensurePlaying;
        vid.oncanplay = ensurePlaying;
        vid.onplaying = function () { if (vid.videoWidth > 0 || !rec.data.isRemote) badge.style.display = 'none'; };
        vid.onresize = function () { if (vid.videoWidth > 0) badge.style.display = 'none'; };
        wrap.onclick = function () {
          var cur = rec.data;
          if (cur.isRemote && self.voice && self.voice.peerConnState && self.voice.peerConnState[cur.code] === 'failed') {
            self.voice.restartPeer(cur.code);
            toast('正在重新連線對方視訊…');
            return;
          }
          ensurePlaying();
          self.openMediaFocus(cur.label, cur.stream, cur.muted, cur.key);
        };
      }
      rec.data = t;
      rec.cap.textContent = t.label + ' ⤢';
      if (rec.stream !== t.stream) {
        rec.stream = t.stream;
        rec.vid.muted = !!t.muted;
        rec.vid.srcObject = t.stream;
        if (rec.vid.play) try { rec.vid.play().catch(function () {}); } catch (e) {}
      }
      if (t.isRemote) {
        var cs = (self.voice && self.voice.peerConnState && self.voice.peerConnState[t.code]) || '';
        var hasFrames = (rec.vid.videoWidth > 0) || !!t.unmuted;
        if (cs === 'failed') {
          rec.badge.textContent = '連線中斷・點此重連';
          rec.badge.style.display = 'block';
        } else if (cs === 'disconnected') {
          rec.badge.textContent = '重連中…';
          rec.badge.style.display = 'block';
        } else if (!hasFrames) {
          rec.badge.textContent = cs === 'connected' ? '等待畫面…' : '連線中…';
          rec.badge.style.display = 'block';
        } else {
          rec.badge.style.display = 'none';
        }
      } else {
        rec.badge.style.display = 'none';
      }
    });
  };
  DiscussRoom.prototype.syncCallUi = function () {
    if (this.callBtn) {
      this.callBtn.textContent = this.voice.micOn ? '掛斷通話' : '群組通話';
      this.callBtn.style.background = this.voice.micOn ? '#d63946' : '#8d6bd1';
    }
    if (this.muteBtn) {
      this.muteBtn.style.display = this.voice.micOn ? '' : 'none';
      this.muteBtn.textContent = this.voice.muted ? '取消靜音' : '靜音';
      this.muteBtn.style.background = this.voice.muted ? '#d9822b' : '#607d8b';
    }
    if (this.camBtn) {
      this.camBtn.textContent = this.voice.camOn ? '關視訊' : '視訊';
      this.camBtn.style.background = this.voice.camOn ? '#2e9e66' : '#4878a8';
    }
    if (this.screenBtn) {
      this.screenBtn.textContent = this.voice.screenOn ? '停止分享' : '分享螢幕';
      this.screenBtn.style.background = this.voice.screenOn ? '#d97a2b' : '#2f6b8a';
    }
    this.renderMediaBar();
  };
  DiscussRoom.prototype.syncVoicePeers = function () {
    var codes = [], hasRemoteVideo = false;
    var iBroadcastVideo = !!(this.voice && (this.voice.camOn || this.voice.screenOn));
    Object.keys(this.players).forEach(function (k) {
      var d = this.players[k].data;
      if (d && (d.micOn || d.camOn || d.screenOn)) {
        codes.push(k);
        if (d.camOn || d.screenOn) hasRemoteVideo = true;
      } else if (iBroadcastVideo) {
        codes.push(k);
      }
    }, this);
    if (!this.voice.active && hasRemoteVideo) {
      this.voice.listenSignals(true);
    }
    if (!this.voice.active && !this.voice.passive) return;
    this.voice.syncPeers(codes, this.room && this.room.members);
  };

  /* ---------- 討論室 Firestore 同步（成員、踢人、刪房） ---------- */
  DiscussRoom.prototype.pushMember = function (force) {
    var o = me();
    if (!o || !this.me || this.state === 'closed') return;
    var now = Date.now();
    if (!force && this._lastPush && now - this._lastPush < 1100) return;
    this._lastPush = now;
    var r = this.me.root;
    var sum = serializePets((S() && S().pets) || []);
    var curAct = this.sitting ? (this.seatMode || 'study') : (this.moving ? 'walk' : 'idle');
    var mEntry = {
      code: o.friendCode,
      name: o.name || '同學',
      look: o.look || null,
      pets: sum,
      x: Math.round(r.position.x * 100) / 100,
      z: Math.round(r.position.z * 100) / 100,
      ry: Math.round(r.rotation.y * 100) / 100,
      seatIdx: this.seatIdx,
      act: curAct,
      micOn: !!this.voice.micOn,
      muted: !!this.voice.muted,
      camOn: !!this.voice.camOn,
      screenOn: !!this.voice.screenOn,
      mediaSession: this.voice ? this.voice.sessionId : '',
      ts: now
    };
    this.room.members = this.room.members || {};
    this.room.members[o.friendCode] = mEntry;
    this.room.updatedTs = now;
    upsertLocalRoom(this.room);
    var d = db();
    if (d) {
      var patch = { updatedTs: now };
      patch['members.' + o.friendCode] = mEntry;
      roomWriteUpdate(d, this.room.id, patch, this.isHost() ? this.room : null).catch(function () {});
    }
    this.updateHeader();
  };
  DiscussRoom.prototype.subscribeRoom = function () {
    var self = this, d = db(), o = me();
    if (!d || !o) return;
    this._seenCloudExists = false;
    function watch(fb) {
      if (self.state === 'closed') return;
      if (self.roomUnsub) { try { self.roomUnsub(); } catch (e) {} self.roomUnsub = null; }
      try {
        self.roomUnsub = roomDocRef(d, self.room.id, fb).onSnapshot(function (snap) {
          if (self.state === 'closed') return;
          if (!snap || !snap.exists) {
            if (self._seenCloudExists && !self.isHost()) {
              toast('房主已刪除討論室');
              self.close();
            }
            return;
          }
          self._seenCloudExists = true;
          if (fb) roomFbMap[self.room.id] = true;
          var rawData = snap.data();
          var nr = normRoom(rawData, snap.id);
          if (!nr) return;
          self.room = nr;
          upsertLocalRoom(nr);
          if (!self.isHost() && nr.kicked && nr.kicked[o.friendCode]) {
            toast('你已被房主移出討論室');
            self.close();
            return;
          }
          if (self.voice && rawData && rawData.rtc) {
            self.voice.lastRoomRtc = rawData.rtc;
          }
          self.syncMembers(activeMembers(nr, Date.now()));
          if (self.voice && rawData && rawData.rtc) {
            self.voice.consumeRoomRtc(rawData.rtc);
          }
          self.updateHeader();
          if (self.membersModal) self.renderMembersBody();
        }, function (err) {
          if (!fb && isPermErr(err)) {
            useFallbackCol = true;
            roomFbMap[self.room.id] = true;
            watch(true);
          }
        });
      } catch (e) {}
    }
    watch(isRoomFb(this.room.id));
  };
  DiscussRoom.prototype.syncMembers = function (list) {
    var self = this, o = me(), myCode = o ? o.friendCode : '', seen = {};
    (list || []).forEach(function (v) {
      if (!v || !v.code || v.code === myCode) return;
      seen[v.code] = 1;
      var pl = self.players[v.code];
      if (!pl) {
        var av = self.makeAvatar(v.name, v.look, v.pets || [], false);
        av.root.position.set(v.x || 0, 0, v.z || 2);
        av.root.rotation.y = v.ry || 0;
        pl = self.players[v.code] = { code: v.code, name: v.name, c: av, data: v };
      } else {
        pl.data = v;
        pl.name = v.name;
        if (pl.c && self.syncAvatarPets) self.syncAvatarPets(pl.c, v.pets || []);
      }
      self.voice.prunePeerVideos(v.code, !!v.camOn, !!v.screenOn);
    });
    Object.keys(this.players).forEach(function (k) {
      if (seen[k]) return;
      var pl = self.players[k];
      self.scene.remove(pl.c.root);
      (pl.c.pets || []).forEach(function (mp) { self.scene.remove(mp.pet); });
      delete self.players[k];
      self.voice.prunePeerVideos(k, false, false);
    });
    this.syncVoicePeers();
  };
  DiscussRoom.prototype.updateHeader = function () {
    if (!this.subEl) return;
    var count = Object.keys(this.players).length + 1;
    var callCount = (this.voice.micOn ? 1 : 0) + Object.keys(this.players).filter(function (k) { return this.players[k].data && this.players[k].data.micOn; }, this).length;
    var tags = ['房號 ' + this.room.id, count + '/' + this.room.seatCount + ' 席'];
    if (this.room.permanent) tags.push('永久');
    if (this.room.password) tags.push('🔒');
    if (callCount > 0) tags.push('🎙️' + callCount);
    this.subEl.textContent = tags.join('・');
  };

  /* ---------- 討論室群組訊息（Firestore 即時同步＋本機降級＋未讀提示） ---------- */
  DiscussRoom.prototype.chatStorageKey = function () {
    return 'vetpet_discuss_msgs_' + (this.room ? this.room.id : '');
  };
  DiscussRoom.prototype.loadLocalChat = function () {
    try {
      var arr = JSON.parse(localStorage.getItem(this.chatStorageKey()) || '[]');
      return Array.isArray(arr) ? arr.slice(-100) : [];
    } catch (e) { return []; }
  };
  DiscussRoom.prototype.saveLocalChat = function (arr) {
    try { localStorage.setItem(this.chatStorageKey(), JSON.stringify((arr || []).slice(-100))); } catch (e) {}
  };
  DiscussRoom.prototype.updateChatBadge = function () {
    if (!this.chatBtn) return;
    this.chatBtn.textContent = this.chatUnread > 0 ? ('群組訊息 (' + this.chatUnread + ')') : '群組訊息';
    this.chatBtn.style.background = this.chatUnread > 0 ? '#e85d3a' : '#2b8cc4';
  };
  DiscussRoom.prototype.subscribeChat = function () {
    var self = this, d = db(), o = me();
    this.chatMessages = this.loadLocalChat();
    this._chatLastSeenTs = this.chatMessages.length ? (this.chatMessages[this.chatMessages.length - 1].ts || 0) : Date.now();
    if (!d) return;
    function watch(fb) {
      if (self.state === 'closed') return;
      if (self.chatUnsub) { try { self.chatUnsub(); } catch (e) {} self.chatUnsub = null; }
      try {
        var q = fb
          ? d.collection(FB_MSG_COL).where('pair', '==', FB_MSG_PREFIX + self.room.id)
          : d.collection(COL).doc(self.room.id).collection('messages');
        self.chatUnsub = q.onSnapshot(function (qs) {
          if (self.state === 'closed') return;
          var arr = [];
          qs.forEach(function (doc) {
            var m = doc.data();
            if (m && m.text) arr.push({ id: doc.id, from: m.from || '', name: clean(m.name, 16) || '同學', text: clean(m.text, 240), ts: Number(m.ts) || 0 });
          });
          arr.sort(function (a, b) { return a.ts - b.ts; });
          arr = arr.slice(-100);
          if (!self.chatModal) {
            var newCount = 0;
            for (var i = 0; i < arr.length; i++) {
              if (arr[i].ts > (self._chatLastSeenTs || 0) && (!o || arr[i].from !== o.friendCode)) newCount++;
            }
            if (newCount > 0) {
              self.chatUnread += newCount;
              self._chatLastSeenTs = arr[arr.length - 1].ts;
              self.updateChatBadge();
            }
          } else if (arr.length) {
            self._chatLastSeenTs = arr[arr.length - 1].ts;
          }
          self.chatMessages = arr;
          self.saveLocalChat(arr);
          if (self.chatModal) self.renderChatBody();
        }, function (err) {
          if (!fb && isPermErr(err)) {
            useFallbackCol = true;
            roomFbMap[self.room.id] = true;
            watch(true);
          }
        });
      } catch (e) {}
    }
    watch(isRoomFb(this.room.id));
  };
  DiscussRoom.prototype.sendChatMessage = function (text) {
    var o = me(), self = this;
    text = clean(text, 240);
    if (!o || !text) return Promise.resolve({ ok: false });
    var msg = { id: 'm_' + Date.now() + '_' + rid(4), from: o.friendCode, name: o.name || '同學', text: text, ts: Date.now() };
    this.chatMessages.push(msg);
    if (this.chatMessages.length > 100) this.chatMessages = this.chatMessages.slice(-100);
    this._chatLastSeenTs = msg.ts;
    this.saveLocalChat(this.chatMessages);
    if (this.chatModal) this.renderChatBody();
    var d = db();
    if (!d) return Promise.resolve({ ok: true, msg: msg });
    var fb = isRoomFb(this.room.id);
    function sendFb() {
      return d.collection(FB_MSG_COL).add({
        pair: FB_MSG_PREFIX + self.room.id, from: msg.from, name: msg.name, text: msg.text, ts: msg.ts
      });
    }
    var p = fb ? sendFb() : d.collection(COL).doc(this.room.id).collection('messages').add({
      from: msg.from, name: msg.name, text: msg.text, ts: msg.ts
    }).catch(function (err) {
      if (isPermErr(err)) { useFallbackCol = true; roomFbMap[self.room.id] = true; return sendFb(); }
      throw err;
    });
    return p.then(function () {
      return { ok: true, msg: msg };
    }, function () {
      return { ok: true, msg: msg };
    });
  };
  DiscussRoom.prototype.closeChatModal = function () {
    if (this._chatCleanup) { try { this._chatCleanup(); } catch (e) {} this._chatCleanup = null; }
    if (this.chatModal) { this.chatModal.remove(); this.chatModal = null; }
  };
  DiscussRoom.prototype.renderChatBody = function () {
    var ms = this._chatListEl, o = me();
    if (!ms) return;
    ms.innerHTML = '';
    if (!this.chatMessages.length) {
      ms.appendChild(el('div', 'margin:auto;color:#8a7f72;font-size:14px;text-align:center', '還沒有群組訊息，和大家打聲招呼吧！'));
      return;
    }
    this.chatMessages.forEach(function (m) {
      var mine = !!(o && m.from === o.friendCode);
      var row = el('div', 'display:flex;flex-direction:column;align-items:' + (mine ? 'flex-end' : 'flex-start') + ';gap:2px');
      var dt = new Date(m.ts || Date.now());
      var hm = String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0');
      row.appendChild(el('div', 'font-size:11px;color:#847b70;padding:0 4px', (mine ? '你' : m.name) + ' ' + hm));
      var bub = el('div', 'max-width:82%;padding:8px 12px;border-radius:16px;font-size:14px;line-height:1.45;word-break:break-word;white-space:pre-wrap;' + (mine ? 'background:#2b8cc4;color:#fff;border-bottom-right-radius:4px' : 'background:#fff;color:#24292f;border:1px solid #e6dfd4;border-bottom-left-radius:4px'), m.text);
      if (bub.setAttribute) bub.setAttribute('data-chat-msg', m.text);
      row.appendChild(bub);
      ms.appendChild(row);
    });
    ms.scrollTop = ms.scrollHeight;
  };
  DiscussRoom.prototype.openChatModal = function () {
    var self = this;
    this.closeChatModal();
    this.chatUnread = 0;
    if (this.chatMessages.length) this._chatLastSeenTs = this.chatMessages[this.chatMessages.length - 1].ts;
    this.updateChatBadge();

    var mk = el('div', 'position:fixed;top:0;left:0;width:100%;height:100%;z-index:10022;background:rgba(16,18,24,.52);display:flex;align-items:flex-end;justify-content:center;overflow:hidden;overscroll-behavior:none;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    mk.id = 'petDiscussChatModal';
    ['pointerdown', 'wheel'].forEach(function (evName) { mk.addEventListener(evName, function (e) { e.stopPropagation(); }); });
    ['keydown', 'keyup', 'keypress'].forEach(function (evName) { mk.addEventListener(evName, function (e) { e.stopPropagation(); }); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closeChatModal(); });

    var box = el('div', 'background:#fbf8f3;color:#24292f;width:min(460px,100%);height:min(520px,86%);max-height:100%;border-radius:20px 20px 0 0;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 -10px 40px rgba(0,0,0,.32)');
    var hd = el('div', 'flex:none;display:flex;align-items:center;gap:8px;padding:12px 14px;background:#fff;border-bottom:1px solid #ece4d8');
    hd.appendChild(el('b', 'flex:1;min-width:0;font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', '群組訊息・' + this.room.name));
    var x = el('button', 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer', '關閉');
    x.onclick = function () { self.closeChatModal(); };
    hd.appendChild(x);

    var ms = el('div', 'flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px;display:flex;flex-direction:column;gap:8px');
    if (ms.setAttribute) ms.setAttribute('data-discuss-chat-list', '1');
    this._chatListEl = ms;

    var qk = el('div', 'flex:none;display:flex;gap:6px;padding:6px 12px;background:#fff;overflow-x:auto');
    ['嗨大家！', '掰掰！', '開始專注讀書', '這題怎麼看？', '休息一下嗎？', '加油！'].forEach(function (q) {
      var qb = el('button', 'flex:none;border:1px solid #e2d9cb;background:#fff;border-radius:999px;padding:5px 10px;font-size:12px;color:#2b2620;cursor:pointer;font-family:inherit', q);
      qb.onclick = function () { self.sendChatMessage(q); };
      qk.appendChild(qb);
    });

    var ft = el('div', 'flex:none;display:flex;gap:8px;padding:10px 12px;padding-bottom:max(12px,calc(env(safe-area-inset-bottom) + 6px));background:#fff;border-top:1px solid #ece4d8');
    var inp = el('input', 'flex:1;min-width:0;font-size:15px;padding:9px 14px;border:1px solid #e2d9cb;border-radius:999px;outline:none;background:#fbf8f3;color:#2b2620');
    inp.type = 'text'; inp.maxLength = 240; inp.placeholder = '輸入群組訊息…';
    if (inp.setAttribute) { inp.setAttribute('enterkeyhint', 'send'); inp.setAttribute('data-discuss-chat-input', '1'); }
    var sb = el('button', 'flex:none;border:0;border-radius:999px;padding:0 16px;font-size:14px;font-weight:700;background:#2b8cc4;color:#fff;cursor:pointer;font-family:inherit', '送出');
    if (sb.setAttribute) sb.setAttribute('data-discuss-chat-send', '1');
    sb.addEventListener('mousedown', function (e) { e.preventDefault(); });
    function doSend() {
      var v = inp.value;
      inp.value = '';
      self.sendChatMessage(v);
    }
    sb.onclick = doSend;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doSend(); } });
    ft.appendChild(inp); ft.appendChild(sb);

    box.appendChild(hd); box.appendChild(ms); box.appendChild(qk); box.appendChild(ft);
    mk.appendChild(box);
    this.chatModal = mk;
    this.renderChatBody();
    this.el.appendChild(mk);

    function syncVV() {
      if (!self.chatModal) return;
      var vv = root.visualViewport;
      if (vv && vv.height) {
        self.chatModal.style.top = (vv.offsetTop || 0) + 'px';
        self.chatModal.style.left = (vv.offsetLeft || 0) + 'px';
        self.chatModal.style.width = vv.width + 'px';
        self.chatModal.style.height = vv.height + 'px';
      }
      ms.scrollTop = ms.scrollHeight;
    }
    syncVV();
    if (root.visualViewport && root.visualViewport.addEventListener) {
      root.visualViewport.addEventListener('resize', syncVV);
      root.visualViewport.addEventListener('scroll', syncVV);
    }
    this._chatCleanup = function () {
      if (root.visualViewport && root.visualViewport.removeEventListener) {
        root.visualViewport.removeEventListener('resize', syncVV);
        root.visualViewport.removeEventListener('scroll', syncVV);
      }
    };
    return mk;
  };

  /* ---------- 成員列表與房主管理彈窗（踢人、永久、密碼、刪除） ---------- */
  DiscussRoom.prototype.closeMembersModal = function () {
    if (this.membersModal) { this.membersModal.remove(); this.membersModal = null; }
  };
  DiscussRoom.prototype.openMembersModal = function () {
    var self = this;
    this.closeMembersModal();
    var mk = el('div', 'position:fixed;inset:0;z-index:10022;background:rgba(16,18,24,.56);display:flex;align-items:center;justify-content:center;padding:16px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    mk.id = 'petDiscussMembersModal';
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closeMembersModal(); });
    var card = el('div', 'background:#fff;color:#24292f;border-radius:20px;padding:18px;width:min(400px,100%);max-height:86dvh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px');
    var hd = el('div', 'display:flex;align-items:center;justify-content:space-between');
    hd.appendChild(el('b', 'font-size:17px', '討論室成員與設定'));
    var x = el('button', 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-weight:700;cursor:pointer', '✕');
    x.onclick = function () { self.closeMembersModal(); };
    hd.appendChild(x);
    card.appendChild(hd);
    var body = el('div', 'display:flex;flex-direction:column;gap:10px');
    card.appendChild(body);
    mk.appendChild(card);
    this.membersModal = mk;
    this._membersBody = body;
    this.renderMembersBody();
    this.el.appendChild(mk);
    return mk;
  };
  DiscussRoom.prototype.renderMembersBody = function () {
    var self = this, body = this._membersBody, o = me();
    if (!body || !o) return;
    body.innerHTML = '';
    var host = this.isHost();
    var all = [{ code: o.friendCode, name: o.name || '我', seatIdx: this.seatIdx, act: this.sitting ? (this.seatMode || 'study') : 'idle', micOn: this.voice.micOn, muted: this.voice.muted, camOn: this.voice.camOn, screenOn: this.voice.screenOn, isMe: true }];
    Object.keys(this.players).forEach(function (k) {
      var d = self.players[k].data || {};
      all.push({ code: k, name: d.name || k, seatIdx: d.seatIdx, act: d.act, micOn: !!d.micOn, muted: !!d.muted, camOn: !!d.camOn, screenOn: !!d.screenOn, isMe: false });
    });

    body.appendChild(el('div', 'font-size:13px;font-weight:700;color:#607080', '目前成員（' + all.length + ' / ' + this.room.seatCount + '）'));
    all.forEach(function (m) {
      var row = el('div', 'display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:12px;background:#f7f4ef;border:1px solid #ece4d8');
      var tags = [];
      if (m.code === self.room.hostCode) tags.push('房主');
      if (m.isMe) tags.push('你');
      if (m.act === 'study') tags.push('讀書中');
      else if (m.act === 'sit') tags.push('坐下中');
      else if (m.act === 'phone') tags.push('滑手機中');
      if (m.micOn) tags.push(m.muted ? '🔇 靜音' : '🎙️ 通話中');
      if (m.camOn) tags.push('📹 視訊中');
      if (m.screenOn) tags.push('🖥️ 分享螢幕');
      var tx = el('div', 'flex:1;min-width:0');
      tx.appendChild(el('div', 'font-size:14px;font-weight:700', m.name));
      tx.appendChild(el('div', 'font-size:12px;color:#746b60', tags.join('・') || '討論室中'));
      row.appendChild(tx);
      if (host && !m.isMe) {
        var kb = el('button', 'border:0;border-radius:10px;padding:6px 10px;font-size:12px;font-weight:700;background:#fde4e4;color:#c0392b;cursor:pointer;font-family:inherit', '踢出');
        if (kb.setAttribute) kb.setAttribute('data-kick-code', m.code);
        kb.onclick = function () {
          kickMember(self.room.id, m.code).then(function (r) {
            toast(r.msg);
            if (r.ok) {
              if (r.room) self.room = r.room;
              self.syncMembers(activeMembers(self.room, Date.now()));
              self.renderMembersBody();
            }
          });
        };
        row.appendChild(kb);
      }
      body.appendChild(row);
    });

    // 邀請一鍵複製
    var cpBtn = el('button', 'border:0;border-radius:12px;padding:10px;font-size:14px;font-weight:700;background:#4a7c8c;color:#fff;cursor:pointer;font-family:inherit', '一鍵複製房號與密碼');
    cpBtn.onclick = function () { copyInvite(self.room); };
    body.appendChild(cpBtn);

    // 房主專屬管理區（永久儲存、密碼設定、刪除討論室）
    if (host) {
      body.appendChild(el('div', 'height:1px;background:#ece4d8;margin:2px 0'));
      body.appendChild(el('div', 'font-size:13px;font-weight:700;color:#607080', '房主管理'));

      var permBtn = el('button', 'border:0;border-radius:12px;padding:10px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;background:' + (this.room.permanent ? '#2e7d5b;color:#fff' : '#e8f5ee;color:#226b46'), this.room.permanent ? '★ 已儲存為永久討論室（點此取消）' : '☆ 儲存為永久討論室');
      if (permBtn.setAttribute) permBtn.setAttribute('data-toggle-permanent', '1');
      permBtn.onclick = function () {
        setPermanent(self.room.id, !self.room.permanent).then(function (r) {
          toast(r.msg);
          if (r.ok && r.room) { self.room = r.room; self.updateHeader(); self.renderMembersBody(); }
        });
      };
      body.appendChild(permBtn);

      var pwRow = el('div', 'display:flex;gap:6px');
      var pwInp = el('input', 'flex:1;min-width:0;font-size:14px;padding:9px 10px;border:1px solid #d9d0c3;border-radius:10px;background:#fbf9f6;color:#2b2620');
      pwInp.type = 'text'; pwInp.value = this.room.password || ''; pwInp.placeholder = '設定密碼（留空為公開）';
      ['keydown', 'keyup', 'keypress'].forEach(function (t) { pwInp.addEventListener(t, function (e) { e.stopPropagation(); }); });
      var pwSave = el('button', 'border:0;border-radius:10px;padding:9px 12px;font-size:13px;font-weight:700;background:#e8833a;color:#fff;cursor:pointer;font-family:inherit', '更新密碼');
      pwSave.onclick = function () {
        setPassword(self.room.id, pwInp.value).then(function (r) {
          toast(r.msg);
          if (r.ok && r.room) { self.room = r.room; self.updateHeader(); }
        });
      };
      pwRow.appendChild(pwInp); pwRow.appendChild(pwSave);
      body.appendChild(pwRow);

      var delBtn = el('button', 'border:0;border-radius:12px;padding:10px;font-size:14px;font-weight:700;background:#d63946;color:#fff;cursor:pointer;font-family:inherit', '刪除討論室（僅房主）');
      if (delBtn.setAttribute) delBtn.setAttribute('data-delete-room', '1');
      delBtn.onclick = function () {
        deleteRoom(self.room.id).then(function (r) {
          toast(r.msg);
          if (r.ok) self.close();
        });
      };
      body.appendChild(delBtn);
    }
  };

  /* ---------- 碰撞與逐幀更新 ---------- */
  DiscussRoom.prototype.collide = function (p, rad, skipTable) {
    var obs = this.world.obs, i;
    for (i = 0; i < obs.length; i++) {
      if (skipTable && obs[i].table) continue;
      var dx = p.x - obs[i].x, dz = p.z - obs[i].z, d = Math.sqrt(dx * dx + dz * dz), mr = obs[i].r + rad;
      if (d < mr && d > 1e-4) { p.x = obs[i].x + dx / d * mr; p.z = obs[i].z + dz / d * mr; }
    }
    this.world.boxes.forEach(function (b) {
      if (p.x > b.x0 - rad && p.x < b.x1 + rad && p.z > b.z0 - rad && p.z < b.z1 + rad) {
        if (b.x0 > 0) p.x = b.x0 - rad; else p.x = b.x1 + rad;
      }
    });
    p.x = clamp(p.x, -HW + rad + 0.15, HW - rad - 0.15);
    p.z = clamp(p.z, -HD + rad + 0.15, HD - rad - 0.15);
  };
  DiscussRoom.prototype.frame = function (ts) {
    if (this.state !== 'play' || this.minimized) return;
    var dt = this.last ? Math.min(0.1, (ts - this.last) / 1000) : 0.016; this.last = ts;
    this.step(dt);
    this.ren.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.onFrame);
  };
  DiscussRoom.prototype.step = function (dt) {
    this.tt += dt;
    var k = this.keys, jx = this.jx, jy = this.jy, r = this.me.root, act = 'idle', self = this;
    var kx = (k.arrowright || k.d ? 1 : 0) - (k.arrowleft || k.a ? 1 : 0), kz = (k.arrowdown || k.s ? 1 : 0) - (k.arrowup || k.w ? 1 : 0);
    if (k.q) this.yaw += dt * 1.8; if (k.e) this.yaw -= dt * 1.8;
    if (kx || kz) { var kl = Math.sqrt(kx * kx + kz * kz); jx = kx / kl * (k.shift ? 1 : 0.65); jy = kz / kl * (k.shift ? 1 : 0.65); }
    var mag = Math.min(1, Math.sqrt(jx * jx + jy * jy));
    if (mag > 0.15 && this.seatIdx >= 0) this.standUp();
    this.moving = false;
    if (this.auto) {
      var ax = this.auto.x - r.position.x, az = this.auto.z - r.position.z, ad = Math.sqrt(ax * ax + az * az);
      if (ad > 0.08) {
        var sp0 = Math.min(WALK * 1.2, ad * 4);
        r.position.x += ax / ad * sp0 * dt; r.position.z += az / ad * sp0 * dt;
        r.rotation.y += angDiff(Math.atan2(ax, az), r.rotation.y) * Math.min(1, dt * 10);
        act = 'walk'; this.moving = true;
      } else {
        r.position.x = this.auto.x; r.position.z = this.auto.z;
        r.rotation.y += angDiff(this.auto.ry, r.rotation.y) * Math.min(1, dt * 8);
        var modeNow = this.seatMode || 'study';
        if (!this.sitting) {
          this.sitting = true;
          if (modeNow === 'study') {
            this.studyT0 = Date.now(); this.studyPaid = 0;
            toast('在討論室坐下開始讀書 📖');
          } else if (modeNow === 'phone') {
            toast('在討論室坐下滑手機 📱');
          } else {
            toast('在討論室坐下休息');
          }
          this.pushMember(true);
        }
        act = modeNow;
      }
    } else if (mag > 0.1) {
      act = mag > 0.75 ? 'run' : 'walk';
      var sp = act === 'run' ? RUN : WALK * (0.55 + mag * 0.55);
      var cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), nx = (jx * cs + jy * sn) / mag, nz = (-jx * sn + jy * cs) / mag;
      r.position.x += nx * sp * dt; r.position.z += nz * sp * dt;
      r.rotation.y += angDiff(Math.atan2(nx, nz), r.rotation.y) * Math.min(1, dt * 10);
      this.moving = true;
    }
    if (!this.auto) this.collide(r.position, 0.35, false);
    AV.animate(r, this.me.A, dt, act);

    if (this.sitting && this.seatMode === 'study' && this.studyT0) {
      var sec = Math.floor((Date.now() - this.studyT0) / 1000);
      var paidNow = Math.floor(sec / 600);
      if (paidNow > this.studyPaid) {
        var add = (paidNow - this.studyPaid) * STUDY_COINS;
        this.studyPaid = paidNow;
        var st = S();
        if (st) { st.coins += add; if (root.PetStore && root.PetStore.save) root.PetStore.save(st); }
        toast('討論室讀書滿 ' + (paidNow * 10) + ' 分鐘，+' + add + ' 金幣');
      }
      if (this.statusEl) {
        this.statusEl.style.display = 'block';
        this.statusEl.style.background = 'rgba(63,143,99,.9)';
        this.statusEl.textContent = '讀書中 ' + fmtTimer(sec) + (this.voice.active ? '・🎙️通話中' : '');
      }
    } else if (this.sitting && (this.seatMode === 'sit' || this.seatMode === 'phone')) {
      if (this.statusEl) {
        this.statusEl.style.display = 'block';
        this.statusEl.style.background = this.seatMode === 'phone' ? 'rgba(126,87,194,.9)' : 'rgba(90,143,123,.9)';
        this.statusEl.textContent = (this.seatMode === 'phone' ? '滑手機中 📱' : '坐下休息中') + (this.voice.active ? '・🎙️通話中' : '');
      }
    } else if (this.statusEl) {
      if (this.voice.active) {
        var cCnt = 1 + Object.keys(this.players).filter(function (k) { return self.players[k].data && self.players[k].data.micOn; }).length;
        this.statusEl.style.display = 'block';
        this.statusEl.style.background = 'rgba(63,143,99,.9)';
        this.statusEl.textContent = (this.voice.muted ? '🔇 靜音中' : '🎙️ 群組通話中') + '（' + cCnt + ' 人）';
      } else {
        this.statusEl.style.display = 'none';
      }
    }

    // 自己全部寵物跟隨或趴在椅子旁（不限數量與種類，均勻分佈）
    var ch = this.auto && this.auto.ch;
    var myPetsArr = this.me.pets || [];
    var myPetCnt = myPetsArr.length;
    myPetsArr.forEach(function (mp, pi) {
      var pet = mp.pet;
      var fanAng = myPetCnt > 1 ? ((pi / (myPetCnt - 1)) - 0.5) * Math.min(2.6, myPetCnt * 0.52) : 0;
      var ring = 0.72 + Math.floor(pi / 4) * 0.52;
      var tx, tz;
      if (self.sitting && ch) {
        var baseAng = Math.atan2(ch.petX - ch.x, ch.petZ - ch.z);
        tx = ch.x + Math.sin(baseAng + fanAng) * (0.95 + Math.floor(pi / 4) * 0.55);
        tz = ch.z + Math.cos(baseAng + fanAng) * (0.95 + Math.floor(pi / 4) * 0.55);
      } else {
        tx = r.position.x + Math.sin(r.rotation.y + Math.PI + fanAng) * (1.05 + Math.floor(pi / 4) * 0.52);
        tz = r.position.z + Math.cos(r.rotation.y + Math.PI + fanAng) * (1.05 + Math.floor(pi / 4) * 0.52);
      }
      var dx = tx - pet.position.x, dz = tz - pet.position.z, dd = Math.sqrt(dx * dx + dz * dz), pa = 'idle';
      if (dd > 0.25) {
        pa = dd > 2.5 ? 'run' : 'walk';
        pet.position.x += dx / dd * Math.min(dd * 2.2, WALK) * dt;
        pet.position.z += dz / dd * Math.min(dd * 2.2, WALK) * dt;
        pet.rotation.y += angDiff(Math.atan2(dx, dz), pet.rotation.y) * Math.min(1, dt * 8);
      }
      self.collide(pet.position, 0.32, self.sitting);
      if (mp.isFish) {
        pet.position.y = (mp.baseY || 0.52) + Math.sin(self.tt * 2.2 + pi) * 0.05;
      }
      if (SH && SH.petPose) SH.petPose(pet, mp.ps, dt, pa, !mp.isFish && self.sitting && dd <= 0.25);
    });

    // 遠端成員平滑移動與動畫（同步讀書／坐下／滑手機與全部寵物）
    Object.keys(this.players).forEach(function (code) {
      var pl = self.players[code], v = pl.data || {}, c = pl.c, rp = c.root.position;
      var rch = (typeof v.seatIdx === 'number' && v.seatIdx >= 0) ? self.world.chairs[v.seatIdx] : null;
      var tx = rch ? rch.x : (v.x || 0), tz = rch ? rch.z : (v.z || 2);
      var ex = tx - rp.x, ez = tz - rp.z, ed = Math.sqrt(ex * ex + ez * ez);
      var seatedAct = (v.act === 'study' || v.act === 'sit' || v.act === 'phone') ? v.act : '';
      var ract = seatedAct || 'idle';
      if (ed > 0.08) {
        rp.x += ex / ed * Math.min(ed * 3, RUN) * dt; rp.z += ez / ed * Math.min(ed * 3, RUN) * dt;
        if (!seatedAct) ract = 'walk';
      }
      c.root.rotation.y += angDiff(rch ? rch.ry : (v.ry || 0), c.root.rotation.y) * Math.min(1, dt * 8);
      AV.animate(c.root, c.A, dt, ract);
      var rpArr = c.pets || [], rpCnt = rpArr.length;
      rpArr.forEach(function (rmp, ri) {
        var rFan = rpCnt > 1 ? ((ri / (rpCnt - 1)) - 0.5) * Math.min(2.6, rpCnt * 0.52) : 0;
        var px, pz;
        if (rch) {
          var rBaseAng = Math.atan2(rch.petX - rch.x, rch.petZ - rch.z);
          px = rch.x + Math.sin(rBaseAng + rFan) * (0.95 + Math.floor(ri / 4) * 0.55);
          pz = rch.z + Math.cos(rBaseAng + rFan) * (0.95 + Math.floor(ri / 4) * 0.55);
        } else {
          px = rp.x + Math.sin((v.ry || 0) + Math.PI + rFan) * (1.05 + Math.floor(ri / 4) * 0.52);
          pz = rp.z + Math.cos((v.ry || 0) + Math.PI + rFan) * (1.05 + Math.floor(ri / 4) * 0.52);
        }
        rmp.pet.position.x += (px - rmp.pet.position.x) * Math.min(1, dt * 4);
        rmp.pet.position.z += (pz - rmp.pet.position.z) * Math.min(1, dt * 4);
        self.collide(rmp.pet.position, 0.32, !!rch);
        if (rmp.isFish) {
          rmp.pet.position.y = (rmp.baseY || 0.52) + Math.sin(self.tt * 2.2 + ri) * 0.05;
        }
        if (SH && SH.petPose) SH.petPose(rmp.pet, rmp.ps, dt, 'idle', !rmp.isFish && !!rch);
      });
    });

    // 相機跟隨
    if (this.firstPerson) {
      r.visible = false;
      var eyeY = this.sitting ? 1.32 : 1.56;
      var fpA = 1 - Math.exp(-dt * 16);
      this.camPos.x += (r.position.x - this.camPos.x) * fpA;
      this.camPos.y += (eyeY - this.camPos.y) * fpA;
      this.camPos.z += (r.position.z - this.camPos.z) * fpA;
      var ldx = -Math.sin(this.yaw) * Math.cos(this.fpPitch);
      var ldy = Math.sin(this.fpPitch);
      var ldz = -Math.cos(this.yaw) * Math.cos(this.fpPitch);
      this.lookAt.set(this.camPos.x + ldx * 5, this.camPos.y + ldy * 5, this.camPos.z + ldz * 5);
      this.updateWallCutaway();
      this.cam.position.copy(this.camPos);
      this.cam.lookAt(this.lookAt);
    } else {
      r.visible = true;
      var focus = this.sitting ? { x: 0, z: 0 } : r.position;
      var dist = this.sitting ? Math.max(4.6, this.camDist) : this.camDist;
      var rawCy = 1.05 + Math.sin(this.pitch) * dist;
      var cx = focus.x + Math.sin(this.yaw) * Math.cos(this.pitch) * dist;
      var cz = focus.z + Math.cos(this.yaw) * Math.cos(this.pitch) * dist;
      var cy = Math.max(0.42, rawCy);
      var lookY = 1.0 + Math.max(0, cy - rawCy);
      var a = 1 - Math.exp(-dt * 5);
      this.camPos.x += (cx - this.camPos.x) * a; this.camPos.y += (cy - this.camPos.y) * a; this.camPos.z += (cz - this.camPos.z) * a;
      this.lookAt.x += (focus.x - this.lookAt.x) * a; this.lookAt.y += (lookY - this.lookAt.y) * a; this.lookAt.z += (focus.z - this.lookAt.z) * a;
      this.updateWallCutaway();
      this.cam.position.copy(this.camPos);
      this.cam.lookAt(this.lookAt);
    }

    if (this.moving) this.pushMember(false);
  };
  DiscussRoom.prototype.setFirstPerson = function (on) {
    this.firstPerson = !!on;
    if (this.firstPerson && this.me && this.me.root) {
      this.yaw = this.me.root.rotation.y + Math.PI;
      this.fpPitch = 0;
    }
    if (this.me && this.me.root) this.me.root.visible = !this.firstPerson;
    if (this.camModeBtn) {
      this.camModeBtn.textContent = this.firstPerson ? '第三人稱' : '第一人稱';
      this.camModeBtn.style.background = this.firstPerson ? 'rgba(232,131,58,.9)' : 'rgba(28,32,38,.72)';
      if (this.camModeBtn.setAttribute) this.camModeBtn.setAttribute('data-cam-mode', this.firstPerson ? '1p' : '3p');
    }
    this.updateWallCutaway();
    return this.firstPerson;
  };
  DiscussRoom.prototype.toggleFirstPerson = function () {
    var next = this.setFirstPerson(!this.firstPerson);
    toast(next ? '已切換為第一人稱視角' : '已切換為第三人稱視角');
    return next;
  };
  DiscussRoom.prototype.updateWallCutaway = function () {
    var w = this.world && this.world.walls;
    if (!w || !this.camPos) return;
    if (this.firstPerson) {
      if (w.front) w.front.visible = true;
      if (w.back) w.back.visible = true;
      if (w.left) w.left.visible = true;
      if (w.right) w.right.visible = true;
      if (w.ceil) w.ceil.visible = true;
      return;
    }
    var p = this.camPos, m = 0.65;
    if (w.front) w.front.visible = p.z < HD - m;
    if (w.back) w.back.visible = p.z > -HD + m;
    if (w.left) w.left.visible = p.x > -HW + m;
    if (w.right) w.right.visible = p.x < HW - m;
    if (w.ceil) w.ceil.visible = p.y < 3.15;
  };
  DiscussRoom.prototype.close = function (silent) {
    if (this.state === 'closed') return;
    if (this.minimized && root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'discuss') {
      root.PetStudyBridge.clear();
    }
    this.minimized = false;
    this.saveStudy();
    this.closeMembersModal();
    this.closeChatModal();
    this.closeMediaFocus();
    this._mediaTiles = {};
    this.voice.leave();
    this.state = 'closed';
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.hb) clearInterval(this.hb);
    if (this.roomUnsub) { try { this.roomUnsub(); } catch (e) {} this.roomUnsub = null; }
    if (this.chatUnsub) { try { this.chatUnsub(); } catch (e) {} this.chatUnsub = null; }
    // 若未勾選永久存在且為房主離開，直接刪除討論室，不再顯示於大廳
    var o = me(), d = db();
    if (this.room && !this.room.permanent && this.isHost()) {
      removeLocalRoom(this.room.id);
      try { localStorage.removeItem(this.chatStorageKey()); } catch (e) {}
      if (d) {
        roomDeleteDoc(d, this.room.id).catch(function () {});
      }
    } else if (o && this.room && this.room.members && this.room.members[o.friendCode]) {
      delete this.room.members[o.friendCode];
      this.room.updatedTs = Date.now();
      upsertLocalRoom(this.room);
      if (d) {
        var delVal = fieldDelete();
        if (delVal) {
          var patch = { updatedTs: this.room.updatedTs };
          patch['members.' + o.friendCode] = delVal;
          roomWriteUpdate(d, this.room.id, patch, null).catch(function () {});
        } else {
          roomWriteSet(d, this.room, false).catch(function () {});
        }
      }
    }
    window.removeEventListener('keydown', this.kd);
    window.removeEventListener('keyup', this.ku);
    window.removeEventListener('blur', this.onBlur);
    if (this.onVisibility && document.removeEventListener) document.removeEventListener('visibilitychange', this.onVisibility);
    if (this.onUnload) window.removeEventListener('beforeunload', this.onUnload);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unblockUi();
    if (this._renderCtx && this._renderCtx.dispose) { this._renderCtx.dispose(); this._renderCtx = null; }
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    if (this.el) this.el.remove();
    document.body.style.overflow = this.prevOverflow || '';
    currentRoom = null;
    if (!silent && this.returnToLobby && root.PetLobby && root.PetLobby.current) {
      var lob = root.PetLobby.current();
      if (lob && lob.setPaused) lob.setPaused(false);
    } else if (!silent && !this.returnToLobby && root.PetUI && root.PetUI.open) {
      root.PetUI.open();
    }
  };

  /* ---------- 總圖討論室大廳選單 UI ---------- */
  function closeMenu() {
    if (menuUnsub) { try { menuUnsub(); } catch (e) {} menuUnsub = null; }
    if (menuEl) { menuEl.remove(); menuEl = null; }
  }
  function enterRoom(roomId, passwordInput, opts) {
    return fetchRoom(roomId).then(function (room) {
      var chk = canJoinRoom(room, passwordInput);
      if (!chk.ok) return chk;
      closeMenu();
      if (currentRoom) currentRoom.close();
      if (!(opts && opts.fromLobby) && root.PetUI && root.PetUI.close) root.PetUI.close();
      currentRoom = new DiscussRoom(room, opts);
      currentRoom.open();
      return { ok: true, room: room };
    });
  }
  function openMenu(opts) {
    opts = opts || {};
    var o = me();
    if (!o) { toast('請先建立飼主資料'); return null; }
    closeMenu();
    var mk = el('div', 'position:fixed;inset:0;z-index:10018;background:rgba(18,22,26,.6);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    mk.id = 'petDiscussMenu';
    ['pointerdown', 'touchstart', 'touchmove', 'wheel'].forEach(function (evName) {
      mk.addEventListener(evName, function (e) { e.stopPropagation(); });
    });
    mk.addEventListener('click', function (e) { if (e.target === mk) closeMenu(); });

    var card = el('div', 'background:#fff;color:#2b2620;border-radius:22px;padding:18px;width:min(460px,100%);max-height:90dvh;overflow:auto;box-shadow:0 22px 55px rgba(0,0,0,.38);display:flex;flex-direction:column;gap:12px');
    var hd = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:8px');
    var htx = el('div');
    htx.appendChild(el('b', 'font-size:19px;display:block', '總圖討論室大廳'));
    htx.appendChild(el('span', 'font-size:12px;color:#7a6f64', '3D 圓桌討論室・支援讀書計時與群組語音通話'));
    hd.appendChild(htx);
    var closeBtn = el('button', 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:7px 11px;font-size:14px;font-weight:700;cursor:pointer', '✕');
    closeBtn.onclick = closeMenu;
    hd.appendChild(closeBtn);
    card.appendChild(hd);

    // 貼上邀請碼快速加入列
    var quickRow = el('div', 'display:flex;gap:6px');
    var quickInp = el('input', 'flex:1;min-width:0;font-size:14px;padding:10px 12px;border:1px solid #dfd6c9;border-radius:12px;background:#fbf9f6;color:#2b2620;outline:none');
    quickInp.type = 'text';
    quickInp.placeholder = '貼上邀請訊息或輸入房號快速加入…';
    if (quickInp.setAttribute) quickInp.setAttribute('data-discuss-quick', '1');
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { quickInp.addEventListener(t, function (e) { e.stopPropagation(); }); });
    var quickBtn = el('button', 'border:0;border-radius:12px;padding:0 14px;font-size:14px;font-weight:700;background:#4a7c8c;color:#fff;cursor:pointer;font-family:inherit;white-space:nowrap', '快速加入');
    function doQuickJoin() {
      var parsed = parseInvite(quickInp.value);
      if (!parsed.id) { toast('請貼上邀請訊息或輸入 6 碼房號'); return; }
      enterRoom(parsed.id, parsed.password, opts).then(function (r) {
        if (!r.ok) {
          if (r.needPassword) askPasswordAndJoin(parsed.id, '', opts);
          else toast(r.msg);
        }
      });
    }
    quickBtn.onclick = doQuickJoin;
    quickInp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); doQuickJoin(); } });
    quickRow.appendChild(quickInp); quickRow.appendChild(quickBtn);
    card.appendChild(quickRow);

    // 新增討論室折疊表單
    var createOpen = false;
    var createToggle = el('button', 'border:0;border-radius:14px;padding:11px 14px;font-size:15px;font-weight:800;background:linear-gradient(135deg,#3f8f63,#2c6e49);color:#fff;cursor:pointer;font-family:inherit', '＋ 新增討論室');
    if (createToggle.setAttribute) createToggle.setAttribute('data-discuss-create-toggle', '1');
    var form = el('div', 'display:none;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:#f6faf7;border:1px solid #cce5d5');

    var nameInp = el('input', 'width:100%;box-sizing:border-box;font-size:15px;padding:10px 12px;border:1px solid #d2ded7;border-radius:10px;background:#fff;color:#2b2620');
    nameInp.type = 'text'; nameInp.maxLength = 24; nameInp.placeholder = '討論室名稱（例如：解剖學討論室）';
    if (nameInp.setAttribute) nameInp.setAttribute('data-discuss-name', '1');

    var row2 = el('div', 'display:grid;grid-template-columns:1fr 1fr;gap:8px');
    var seatWrap = el('div');
    seatWrap.appendChild(el('div', 'font-size:12px;font-weight:700;color:#4a5e52;margin-bottom:4px', '輪子滑椅數量（預設 5）'));
    var seatInp = el('input', 'width:100%;box-sizing:border-box;font-size:15px;padding:9px 10px;border:1px solid #d2ded7;border-radius:10px;background:#fff;color:#2b2620');
    seatInp.type = 'number'; seatInp.min = '2'; seatInp.max = '12'; seatInp.value = '5';
    if (seatInp.setAttribute) seatInp.setAttribute('data-discuss-seats', '1');
    seatWrap.appendChild(seatInp);

    var pwWrap = el('div');
    pwWrap.appendChild(el('div', 'font-size:12px;font-weight:700;color:#4a5e52;margin-bottom:4px', '密碼（選填）'));
    var pwInp = el('input', 'width:100%;box-sizing:border-box;font-size:15px;padding:9px 10px;border:1px solid #d2ded7;border-radius:10px;background:#fff;color:#2b2620');
    pwInp.type = 'text'; pwInp.maxLength = 20; pwInp.placeholder = '留空＝公開';
    if (pwInp.setAttribute) pwInp.setAttribute('data-discuss-pw', '1');
    pwWrap.appendChild(pwInp);
    row2.appendChild(seatWrap); row2.appendChild(pwWrap);

    [nameInp, seatInp, pwInp].forEach(function (inp) {
      ['keydown', 'keyup', 'keypress'].forEach(function (t) { inp.addEventListener(t, function (e) { e.stopPropagation(); }); });
    });

    var permRow = el('label', 'display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:#2f5e44;cursor:pointer');
    var permChk = el('input'); permChk.type = 'checkbox';
    if (permChk.setAttribute) permChk.setAttribute('data-discuss-perm', '1');
    permRow.appendChild(permChk);
    permRow.appendChild(el('span', '', '儲存為永久討論室（只有你能刪除）'));

    var submitBtn = el('button', 'border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:800;background:#e8833a;color:#fff;cursor:pointer;font-family:inherit', '建立並進入討論室');
    if (submitBtn.setAttribute) submitBtn.setAttribute('data-discuss-submit', '1');
    submitBtn.onclick = function () {
      createRoom({
        name: nameInp.value,
        seatCount: seatInp.value,
        password: pwInp.value,
        permanent: !!permChk.checked
      }).then(function (r) {
        if (!r.ok) { toast(r.msg); return; }
        toast(r.msg);
        enterRoom(r.room.id, r.room.password, opts);
      });
    };
    form.appendChild(nameInp); form.appendChild(row2); form.appendChild(permRow); form.appendChild(submitBtn);
    createToggle.onclick = function () {
      createOpen = !createOpen;
      form.style.display = createOpen ? 'flex' : 'none';
      createToggle.textContent = createOpen ? '收起新增討論室' : '＋ 新增討論室';
    };
    card.appendChild(createToggle);
    card.appendChild(form);

    // 現有討論室列表
    card.appendChild(el('div', 'font-size:14px;font-weight:800;color:#4f463c', '目前開放中的討論室'));
    var listBox = el('div', 'display:flex;flex-direction:column;gap:8px');
    if (listBox.setAttribute) listBox.setAttribute('data-discuss-list', '1');
    card.appendChild(listBox);

    function askPasswordAndJoin(roomId, roomName, joinOpts) {
      var pm = el('div', 'position:fixed;inset:0;z-index:10025;background:rgba(16,18,24,.56);display:flex;align-items:center;justify-content:center;padding:16px');
      var pc = el('div', 'background:#fff;color:#2b2620;border-radius:18px;padding:18px;width:min(340px,100%);display:flex;flex-direction:column;gap:10px;box-shadow:0 16px 40px rgba(0,0,0,.35)');
      pc.appendChild(el('b', 'font-size:16px', '輸入討論室密碼' + (roomName ? '（' + roomName + '）' : '')));
      var pi = el('input', 'width:100%;box-sizing:border-box;font-size:15px;padding:10px 12px;border:1px solid #d9d0c3;border-radius:10px;background:#fbf9f6;color:#2b2620');
      pi.type = 'text'; pi.placeholder = '請輸入密碼';
      ['keydown', 'keyup', 'keypress'].forEach(function (t) { pi.addEventListener(t, function (e) { e.stopPropagation(); }); });
      var btns = el('div', 'display:flex;gap:8px;justify-content:flex-end');
      var cBtn = el('button', 'border:0;border-radius:10px;padding:8px 14px;background:#f1ebe3;color:#2b2620;font-weight:700;cursor:pointer', '取消');
      cBtn.onclick = function () { pm.remove(); };
      var okBtn = el('button', 'border:0;border-radius:10px;padding:8px 16px;background:#3f8f63;color:#fff;font-weight:700;cursor:pointer', '加入');
      okBtn.onclick = function () {
        enterRoom(roomId, pi.value, joinOpts).then(function (r) {
          if (r.ok) pm.remove();
          else toast(r.msg);
        });
      };
      btns.appendChild(cBtn); btns.appendChild(okBtn);
      pc.appendChild(pi); pc.appendChild(btns); pm.appendChild(pc);
      document.body.appendChild(pm);
    }

    function renderList(rooms) {
      listBox.innerHTML = '';
      if (!rooms || !rooms.length) {
        listBox.appendChild(el('div', 'padding:18px;text-align:center;color:#8a7f72;background:#faf7f2;border-radius:14px;font-size:14px', '目前還沒有討論室，點上方「＋ 新增討論室」建立第一間吧！'));
        return;
      }
      rooms.forEach(function (rm) {
        var mems = activeMembers(rm, Date.now());
        var mine = isHost(rm, o.friendCode);
        var item = el('div', 'padding:12px;border-radius:14px;background:#fbf9f5;border:1px solid #ebe2d5;display:flex;flex-direction:column;gap:8px');
        if (item.setAttribute) item.setAttribute('data-room-id', rm.id);
        var topRow = el('div', 'display:flex;align-items:center;gap:6px;flex-wrap:wrap');
        topRow.appendChild(el('b', 'font-size:15px;flex:1;min-width:100px', rm.name));
        if (rm.permanent) topRow.appendChild(el('span', 'font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:#dff3e8;color:#226b46', '永久'));
        if (rm.password) topRow.appendChild(el('span', 'font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:#fef1d6;color:#9a6210', '🔒 密碼'));
        if (mine) topRow.appendChild(el('span', 'font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;background:#e6ecfa;color:#2a4f96', '房主'));
        item.appendChild(topRow);

        var meta = el('div', 'font-size:12px;color:#786f64', '房主：' + rm.hostName + '・座位 ' + mems.length + '/' + rm.seatCount + '・房號 ' + rm.id);
        item.appendChild(meta);

        var actRow = el('div', 'display:flex;gap:6px;flex-wrap:wrap');
        var joinB = el('button', 'flex:1;border:0;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;background:#3f8f63;color:#fff;cursor:pointer;font-family:inherit', '加入討論室');
        joinB.onclick = function () {
          if (rm.password && !mine) { askPasswordAndJoin(rm.id, rm.name, opts); return; }
          enterRoom(rm.id, rm.password, opts).then(function (r) { if (!r.ok) toast(r.msg); });
        };
        var cpB = el('button', 'border:0;border-radius:10px;padding:8px 10px;font-size:13px;font-weight:700;background:#e6f0f3;color:#2d5d6b;cursor:pointer;font-family:inherit', '複製邀請');
        cpB.onclick = function () { copyInvite(rm); };
        actRow.appendChild(joinB); actRow.appendChild(cpB);

        if (mine) {
          var delB = el('button', 'border:0;border-radius:10px;padding:8px 10px;font-size:13px;font-weight:700;background:#fde4e4;color:#c0392b;cursor:pointer;font-family:inherit', '刪除');
          if (delB.setAttribute) delB.setAttribute('data-menu-delete', rm.id);
          delB.onclick = function () {
            deleteRoom(rm.id).then(function (r) {
              toast(r.msg);
            });
          };
          actRow.appendChild(delB);
        }
        item.appendChild(actRow);
        listBox.appendChild(item);
      });
    }

    menuUnsub = listRooms(renderList);
    mk.appendChild(card);
    document.body.appendChild(mk);
    menuEl = mk;
    return mk;
  }

  root.PetDiscuss = {
    openMenu: openMenu,
    closeMenu: closeMenu,
    createRoom: createRoom,
    enterRoom: enterRoom,
    deleteRoom: deleteRoom,
    setPermanent: setPermanent,
    setPassword: setPassword,
    kickMember: kickMember,
    canJoinRoom: canJoinRoom,
    formatInvite: formatInvite,
    parseInvite: parseInvite,
    copyInvite: copyInvite,
    listRooms: listRooms,
    fetchRoom: fetchRoom,
    current: function () { return currentRoom; },
    _buildMeetingRoom: buildMeetingRoom
  };
})(typeof window !== 'undefined' ? window : globalThis);
