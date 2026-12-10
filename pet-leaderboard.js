/* pet-leaderboard.js  每週作答完成率排行榜、對戰排行榜與前三名金光頭銜 */
(function (root) {
  'use strict';

  var LB_COL = 'petLobby';
  var CACHE_KEY = 'vetpet_leaderboard_cache_v1';
  var BATTLE_CACHE_KEY = 'vetpet_battle_lb_cache_v1';
  var BATTLE_RECORDS_KEY = 'vetpet_battle_records_v1';
  var BATTLE_LB_DOC_ID = 'LBBTL001'; // Exact 8-char [A-Z0-9]{8} for Firestore petLobby rules
  var PREF_KEY = 'vetpet_leaderboard_pref_v1';
  var PROGRESS_KEY = 'ntuvm-progress-stars-v1';
  var TOTAL_QUESTIONS = 12481; // 100-115 年共 156 卷 12,481 題
  var MAX_STARS = TOTAL_QUESTIONS * 3;
  var TITLES = { 1: '排行榜第一名', 2: '排行榜第二名', 3: '排行榜第三名' };
  var BATTLE_TITLES = { 1: '對戰排行 第一名', 2: '對戰排行 第二名', 3: '對戰排行 第三名' };

  function weekDocId(weekInfo) {
    var yy = String((weekInfo && weekInfo.year) || 2026).slice(-2);
    var mm = ((weekInfo && weekInfo.month) < 10 ? '0' : '') + ((weekInfo && weekInfo.month) || 1);
    return 'LB' + yy + mm + 'W' + ((weekInfo && weekInfo.weekOfMonth) || 1);
  }

  var modal = null;
  var activeBoard = 'quiz'; // 'quiz' | 'battle'
  var activeView = 'current'; // 'current' | 'prev'
  var weekCache = {}; // weekKey -> { weekKey, weekLabel, fullLabel, entries: {...}, list: [...], updatedAt }
  var battleCache = null; // { entries: {...}, list: [...], updatedAt }
  var styleInjected = false;

  function db() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function S() { return root.PetUI && root.PetUI.state ? root.PetUI.state() : null; }
  function me() { var s = S(); return s && s.owner ? s.owner : null; }
  function toast(t) { if (root.PetUI && root.PetUI.toast) root.PetUI.toast(t); }
  function lsGet(k, def) {
    try {
      var raw = root.localStorage && root.localStorage.getItem(k);
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      return parsed == null ? def : parsed;
    } catch (e) { return def; }
  }
  function lsSet(k, v) {
    try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function loadAllCache() {
    var obj = lsGet(CACHE_KEY, {});
    return obj && typeof obj === 'object' ? obj : {};
  }
  function saveWeekCache(weekKey, doc) {
    weekCache[weekKey] = doc;
    var all = loadAllCache();
    all[weekKey] = {
      weekKey: doc.weekKey,
      weekLabel: doc.weekLabel,
      fullLabel: doc.fullLabel,
      entries: doc.entries || {},
      updatedAt: doc.updatedAt || Date.now()
    };
    // Keep up to 8 recent weeks in local cache
    var keys = Object.keys(all).sort().slice(-8);
    var trimmed = {};
    keys.forEach(function (k) { trimmed[k] = all[k]; });
    lsSet(CACHE_KEY, trimmed);
  }

  function ensurePref() {
    var s = S();
    var pref = (s && s.leaderboard && typeof s.leaderboard === 'object') ? s.leaderboard : null;
    if (!pref) {
      var saved = lsGet(PREF_KEY, null);
      pref = (saved && typeof saved === 'object') ? saved : { joinedWeeks: {}, joinedBattle: false, showTitle: true, activeTitleBoard: 'quiz', award: null, battleAward: null };
      if (s) s.leaderboard = pref;
    }
    if (!pref.joinedWeeks || typeof pref.joinedWeeks !== 'object') pref.joinedWeeks = {};
    if (typeof pref.joinedBattle !== 'boolean') pref.joinedBattle = false;
    if (typeof pref.showTitle !== 'boolean') pref.showTitle = true;
    if (pref.activeTitleBoard !== 'battle' && pref.activeTitleBoard !== 'quiz') pref.activeTitleBoard = 'quiz';
    return pref;
  }
  function savePref(pref) {
    var s = S();
    if (s) {
      s.leaderboard = pref;
      if (root.PetStore && root.PetStore.save) {
        try { root.PetStore.save(s); } catch (e) {}
      }
    }
    lsSet(PREF_KEY, pref);
  }

  /* ---------- 週次計算：以每週一為基準，呈現「第幾月的第幾週」 ---------- */
  function getWeekInfo(ts) {
    var d = new Date(ts || Date.now());
    var day = d.getDay(); // 0=Sun..6=Sat
    var diffToMon = (day === 0 ? -6 : 1 - day);
    var mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() + diffToMon);
    var sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    var year = mon.getFullYear();
    var month = mon.getMonth() + 1;
    var weekOfMonth = Math.ceil(mon.getDate() / 7);
    var mm = (month < 10 ? '0' : '') + month;
    var weekKey = year + '_' + mm + '_W' + weekOfMonth;
    var weekLabel = month + '月第' + weekOfMonth + '週';
    var fullLabel = year + '年' + weekLabel;
    var rangeLabel = (mon.getMonth() + 1) + '/' + mon.getDate() + ' – ' + (sun.getMonth() + 1) + '/' + sun.getDate();
    return {
      weekKey: weekKey,
      year: year,
      month: month,
      weekOfMonth: weekOfMonth,
      weekLabel: weekLabel,
      fullLabel: fullLabel,
      rangeLabel: rangeLabel,
      startTs: mon.getTime(),
      endTs: sun.getTime() + 86399999
    };
  }
  function getPrevWeekInfo(ts) {
    var cur = getWeekInfo(ts);
    return getWeekInfo(cur.startTs - 3 * 86400000);
  }

  /* ---------- 作答完成率計算 ---------- */
  function calcMyCompletion() {
    var starsMap = lsGet(PROGRESS_KEY, {});
    var starsSum = 0;
    var answered = 0;
    if (starsMap && typeof starsMap === 'object') {
      var keys = Object.keys(starsMap);
      for (var i = 0; i < keys.length; i++) {
        var n = Number(starsMap[keys[i]]);
        if (Number.isFinite(n) && n > 0) {
          var clamped = Math.min(3, Math.max(0, Math.round(n)));
          starsSum += clamped;
          answered++;
        }
      }
    }
    var s = S();
    if (starsSum === 0 && s && s.quizSeen && typeof s.quizSeen === 'object') {
      var seenCount = Object.keys(s.quizSeen).length;
      if (seenCount > 0) {
        starsSum = Math.min(MAX_STARS, seenCount);
        answered = Math.min(TOTAL_QUESTIONS, seenCount);
      }
    }
    var rate = Number(Math.min(100, (starsSum / MAX_STARS) * 100).toFixed(2));
    return {
      rate: rate,
      stars: starsSum,
      answered: answered,
      totalQuestions: TOTAL_QUESTIONS
    };
  }

  function rankEntries(entriesMap, weekInfo) {
    var list = [];
    var keys = Object.keys(entriesMap || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], e = entriesMap[k];
      if (!e || typeof e !== 'object') continue;
      var rate = Number(e.rate);
      if (!Number.isFinite(rate)) rate = 0;
      list.push({
        code: String(e.code || k),
        name: String(e.name || '飼主').slice(0, 20),
        rate: Number(Math.min(100, Math.max(0, rate)).toFixed(2)),
        stars: Number(e.stars) || 0,
        answered: Number(e.answered) || 0,
        weekLabel: String(e.weekLabel || (weekInfo && weekInfo.weekLabel) || ''),
        joinedAt: Number(e.joinedAt) || 0,
        updatedAt: Number(e.updatedAt) || 0
      });
    }
    list.sort(function (a, b) {
      if (b.rate !== a.rate) return b.rate - a.rate;
      if (b.stars !== a.stars) return b.stars - a.stars;
      return (a.joinedAt || 0) - (b.joinedAt || 0);
    });
    for (var r = 0; r < list.length; r++) {
      list[r].rank = r + 1;
      list[r].title = TITLES[r + 1] || '';
    }
    return list;
  }

  function getCachedWeekDoc(weekInfo) {
    if (weekCache[weekInfo.weekKey]) return weekCache[weekInfo.weekKey];
    var all = loadAllCache();
    var c = all[weekInfo.weekKey];
    var entries = (c && c.entries && typeof c.entries === 'object') ? c.entries : {};
    var doc = {
      weekKey: weekInfo.weekKey,
      weekLabel: weekInfo.weekLabel,
      fullLabel: weekInfo.fullLabel,
      entries: entries,
      list: rankEntries(entries, weekInfo),
      updatedAt: (c && c.updatedAt) || 0
    };
    weekCache[weekInfo.weekKey] = doc;
    return doc;
  }

  /* ---------- 對戰排行榜（勝場數排名） ---------- */
  function calcMyBattleStats() {
    var st = null;
    if (root.PetBattle && typeof root.PetBattle.getStats === 'function') {
      try { st = root.PetBattle.getStats(); } catch (e) {}
    }
    if (!st) {
      var s = S();
      var list = (s && Array.isArray(s.battleRecords) && s.battleRecords.length) ? s.battleRecords : lsGet(BATTLE_RECORDS_KEY, []);
      if (!Array.isArray(list)) list = [];
      var w = 0, l = 0, d = 0;
      list.forEach(function (r) {
        if (!r) return;
        if (r.result === 'win') w++;
        else if (r.result === 'lose') l++;
        else d++;
      });
      st = { total: list.length, wins: w, losses: l, draws: d };
    }
    var total = Number(st.total) || 0;
    var wins = Number(st.wins) || 0;
    var losses = Number(st.losses) || 0;
    var draws = Number(st.draws) || 0;
    var winRate = total > 0 ? Number(((wins / total) * 100).toFixed(1)) : 0;
    return { total: total, wins: wins, losses: losses, draws: draws, winRate: winRate };
  }

  function rankBattleEntries(entriesMap) {
    var list = [];
    var keys = Object.keys(entriesMap || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], e = entriesMap[k];
      if (!e || typeof e !== 'object') continue;
      var wins = Math.max(0, Math.floor(Number(e.wins) || 0));
      var losses = Math.max(0, Math.floor(Number(e.losses) || 0));
      var draws = Math.max(0, Math.floor(Number(e.draws) || 0));
      var total = Math.max(wins + losses + draws, Math.floor(Number(e.total) || 0));
      var winRate = total > 0 ? Number(((wins / total) * 100).toFixed(1)) : 0;
      list.push({
        code: String(e.code || k),
        name: String(e.name || '飼主').slice(0, 20),
        wins: wins,
        losses: losses,
        draws: draws,
        total: total,
        winRate: winRate,
        joinedAt: Number(e.joinedAt) || 0,
        updatedAt: Number(e.updatedAt) || 0
      });
    }
    list.sort(function (a, b) {
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (b.winRate !== a.winRate) return b.winRate - a.winRate;
      if (b.total !== a.total) return b.total - a.total;
      return (a.joinedAt || 0) - (b.joinedAt || 0);
    });
    for (var r = 0; r < list.length; r++) {
      list[r].rank = r + 1;
      list[r].title = BATTLE_TITLES[r + 1] || '';
    }
    return list;
  }

  function saveBattleCache(doc) {
    battleCache = doc;
    lsSet(BATTLE_CACHE_KEY, {
      entries: doc.entries || {},
      updatedAt: doc.updatedAt || Date.now()
    });
  }

  function getCachedBattleDoc() {
    if (battleCache) return battleCache;
    var c = lsGet(BATTLE_CACHE_KEY, null);
    var entries = (c && c.entries && typeof c.entries === 'object') ? c.entries : {};
    var doc = {
      entries: entries,
      list: rankBattleEntries(entries),
      updatedAt: (c && c.updatedAt) || 0
    };
    battleCache = doc;
    return doc;
  }

  function getEffectiveAward(pref) {
    var qAw = pref.award || null;
    var bAw = pref.battleAward || null;
    if (qAw && bAw) {
      return pref.activeTitleBoard === 'battle' ? bAw : qAw;
    }
    return qAw || bAw || null;
  }

  function refreshMyAwardFromLists() {
    var o = me();
    var pref = ensurePref();
    if (!o || !o.friendCode) return null;
    var curInfo = getWeekInfo();
    var prevInfo = getPrevWeekInfo();
    var curDoc = getCachedWeekDoc(curInfo);
    var prevDoc = getCachedWeekDoc(prevInfo);
    var bDoc = getCachedBattleDoc();

    function findTop3(doc, info) {
      if (!doc || !Array.isArray(doc.list)) return null;
      for (var i = 0; i < Math.min(3, doc.list.length); i++) {
        if (doc.list[i].code === o.friendCode) {
          return {
            board: 'quiz',
            rank: doc.list[i].rank,
            title: TITLES[doc.list[i].rank],
            weekKey: info.weekKey,
            weekLabel: info.weekLabel
          };
        }
      }
      return null;
    }

    function findBattleTop3(doc) {
      if (!doc || !Array.isArray(doc.list)) return null;
      for (var i = 0; i < Math.min(3, doc.list.length); i++) {
        if (doc.list[i].code === o.friendCode) {
          return {
            board: 'battle',
            rank: doc.list[i].rank,
            title: BATTLE_TITLES[doc.list[i].rank],
            wins: doc.list[i].wins
          };
        }
      }
      return null;
    }

    var quizAward = findTop3(curDoc, curInfo) || findTop3(prevDoc, prevInfo);
    var battleAward = findBattleTop3(bDoc);
    var prevSig = JSON.stringify([pref.award || null, pref.battleAward || null, pref.activeTitleBoard]);
    pref.award = quizAward;
    pref.battleAward = battleAward;
    if (!quizAward && battleAward) pref.activeTitleBoard = 'battle';
    else if (quizAward && !battleAward) pref.activeTitleBoard = 'quiz';
    var nextSig = JSON.stringify([pref.award || null, pref.battleAward || null, pref.activeTitleBoard]);
    if (nextSig !== prevSig) {
      savePref(pref);
      broadcastTitle();
    }
    return getEffectiveAward(pref);
  }

  function fetchBattleBoard() {
    var cached = getCachedBattleDoc();
    var d = db();
    if (!d) {
      refreshMyAwardFromLists();
      return Promise.resolve(cached);
    }
    return d.collection(LB_COL).doc(BATTLE_LB_DOC_ID).get().then(function (snap) {
      var entries = {};
      if (snap && snap.exists) {
        var data = snap.data() || {};
        if (data.entries && typeof data.entries === 'object') entries = data.entries;
      }
      var doc = {
        entries: entries,
        list: rankBattleEntries(entries),
        updatedAt: Date.now()
      };
      saveBattleCache(doc);
      refreshMyAwardFromLists();
      return doc;
    }).catch(function () {
      refreshMyAwardFromLists();
      return cached;
    });
  }

  function isBattleJoined() {
    var pref = ensurePref();
    if (pref.joinedBattle) return true;
    var o = me();
    if (!o || !o.friendCode) return false;
    var doc = getCachedBattleDoc();
    return !!(doc && doc.entries && doc.entries[o.friendCode]);
  }

  function joinBattleBoard() {
    var o = me();
    if (!o || !o.friendCode) {
      toast('請先建立飼主資料再參加對戰排行榜');
      return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    }
    var pref = ensurePref();
    var st = calcMyBattleStats();
    var now = Date.now();
    var cached = getCachedBattleDoc();
    var prevEntry = cached.entries && cached.entries[o.friendCode];
    var entry = {
      code: o.friendCode,
      name: String(o.name || '飼主').slice(0, 20),
      wins: st.wins,
      losses: st.losses,
      draws: st.draws,
      total: st.total,
      winRate: st.winRate,
      joinedAt: (prevEntry && prevEntry.joinedAt) || now,
      updatedAt: now
    };
    pref.joinedBattle = true;
    savePref(pref);

    var nextEntries = Object.assign({}, cached.entries || {});
    nextEntries[o.friendCode] = entry;
    var localDoc = {
      entries: nextEntries,
      list: rankBattleEntries(nextEntries),
      updatedAt: now
    };
    saveBattleCache(localDoc);
    refreshMyAwardFromLists();

    var d = db();
    if (!d) {
      return Promise.resolve({ ok: true, doc: localDoc, entry: entry });
    }
    var payload = {
      kind: 'battle_leaderboard',
      ts: now,
      updatedAt: now,
      entries: {}
    };
    payload.entries[o.friendCode] = entry;
    return d.collection(LB_COL).doc(BATTLE_LB_DOC_ID).set(payload, { merge: true }).then(function () {
      return fetchBattleBoard().then(function (freshDoc) {
        return { ok: true, doc: freshDoc, entry: entry };
      });
    }).catch(function () {
      return { ok: true, doc: localDoc, entry: entry };
    });
  }

  function syncBattleIfJoined() {
    if (!isBattleJoined()) return Promise.resolve(false);
    return joinBattleBoard().then(function () { return true; });
  }

  function fetchWeek(weekInfo) {
    weekInfo = weekInfo || getWeekInfo();
    var cached = getCachedWeekDoc(weekInfo);
    var d = db();
    if (!d) {
      refreshMyAwardFromLists();
      return Promise.resolve(cached);
    }
    return d.collection(LB_COL).doc(weekDocId(weekInfo)).get().then(function (snap) {
      var entries = {};
      if (snap && snap.exists) {
        var data = snap.data() || {};
        if (data.entries && typeof data.entries === 'object') entries = data.entries;
      }
      var doc = {
        weekKey: weekInfo.weekKey,
        weekLabel: weekInfo.weekLabel,
        fullLabel: weekInfo.fullLabel,
        entries: entries,
        list: rankEntries(entries, weekInfo),
        updatedAt: Date.now()
      };
      saveWeekCache(weekInfo.weekKey, doc);
      refreshMyAwardFromLists();
      return doc;
    }).catch(function () {
      refreshMyAwardFromLists();
      return cached;
    });
  }

  function isJoined(weekKey) {
    var wk = weekKey || getWeekInfo().weekKey;
    var pref = ensurePref();
    if (pref.joinedWeeks && pref.joinedWeeks[wk]) return true;
    var o = me();
    if (!o || !o.friendCode) return false;
    var doc = weekCache[wk] || loadAllCache()[wk];
    return !!(doc && doc.entries && doc.entries[o.friendCode]);
  }

  function joinCurrentWeek() {
    var o = me();
    if (!o || !o.friendCode) {
      toast('請先建立飼主資料再參加排行榜');
      return Promise.resolve({ ok: false, msg: '請先建立飼主資料' });
    }
    var info = getWeekInfo();
    var pref = ensurePref();
    var comp = calcMyCompletion();
    var now = Date.now();
    var cached = getCachedWeekDoc(info);
    var prevEntry = cached.entries && cached.entries[o.friendCode];
    var entry = {
      code: o.friendCode,
      name: String(o.name || '飼主').slice(0, 20),
      rate: comp.rate,
      stars: comp.stars,
      answered: comp.answered,
      weekLabel: info.weekLabel,
      joinedAt: (prevEntry && prevEntry.joinedAt) || now,
      updatedAt: now
    };
    pref.joinedWeeks[info.weekKey] = true;
    savePref(pref);

    var nextEntries = Object.assign({}, cached.entries || {});
    nextEntries[o.friendCode] = entry;
    var localDoc = {
      weekKey: info.weekKey,
      weekLabel: info.weekLabel,
      fullLabel: info.fullLabel,
      entries: nextEntries,
      list: rankEntries(nextEntries, info),
      updatedAt: now
    };
    saveWeekCache(info.weekKey, localDoc);
    refreshMyAwardFromLists();

    var d = db();
    if (!d) {
      return Promise.resolve({ ok: true, doc: localDoc, entry: entry });
    }
    var payload = {
      kind: 'leaderboard',
      weekKey: info.weekKey,
      weekLabel: info.weekLabel,
      fullLabel: info.fullLabel,
      ts: now,
      updatedAt: now,
      entries: {}
    };
    payload.entries[o.friendCode] = entry;
    return d.collection(LB_COL).doc(weekDocId(info)).set(payload, { merge: true }).then(function () {
      return fetchWeek(info).then(function (freshDoc) {
        return { ok: true, doc: freshDoc, entry: entry };
      });
    }).catch(function () {
      return { ok: true, doc: localDoc, entry: entry };
    });
  }

  function syncIfJoined() {
    var info = getWeekInfo();
    if (!isJoined(info.weekKey)) return Promise.resolve(false);
    return joinCurrentWeek().then(function () { return true; });
  }

  function getMyAward() {
    return refreshMyAwardFromLists();
  }
  function getMyQuizAward() {
    refreshMyAwardFromLists();
    var pref = ensurePref();
    return pref.award || null;
  }
  function getMyBattleAward() {
    refreshMyAwardFromLists();
    var pref = ensurePref();
    return pref.battleAward || null;
  }
  function setActiveTitleBoard(board) {
    var pref = ensurePref();
    pref.activeTitleBoard = board === 'battle' ? 'battle' : 'quiz';
    savePref(pref);
    broadcastTitle();
    if (root.PetUI && root.PetUI.rerender) {
      try { root.PetUI.rerender(); } catch (e) {}
    }
    return pref.activeTitleBoard;
  }
  function isTitleVisible() {
    var pref = ensurePref();
    return pref.showTitle !== false;
  }
  function getActiveTitle() {
    var aw = getMyAward();
    if (!aw || !aw.title) return '';
    return isTitleVisible() ? aw.title : '';
  }
  function broadcastTitle() {
    var title = getActiveTitle();
    if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
      try { root.dispatchEvent(new root.CustomEvent('petleaderboard:title', { detail: { title: title } })); } catch (e) {}
    }
    if (root.PetSocial && root.PetSocial.publish) {
      try { root.PetSocial.publish({ goldTitle: title }); } catch (e) {}
    }
  }
  function setTitleVisible(on) {
    var pref = ensurePref();
    pref.showTitle = !!on;
    savePref(pref);
    broadcastTitle();
    if (root.PetUI && root.PetUI.rerender) {
      try { root.PetUI.rerender(); } catch (e) {}
    }
    return pref.showTitle;
  }

  /* ---------- UI 樣式（參考國際運動賽事頒獎台與計分板美學，絕不含奧運標誌或五環） ---------- */
  function injectStyle() {
    if (styleInjected || typeof document === 'undefined' || !document.head) return;
    styleInjected = true;
    var st = document.createElement('style');
    st.id = 'petLbStyle';
    st.textContent = [
      '.petlb-mask{position:fixed;inset:0;z-index:10040;background:rgba(10,18,34,.72);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}',
      '.petlb-card{width:min(600px,100%);max-height:92vh;background:#f7f9fc;color:#14223b;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(6,14,32,.48);border:1px solid rgba(245,197,66,.45)}',
      '.petlb-hd{background:linear-gradient(135deg,#0d1f3c 0%,#193a6a 55%,#0f274d 100%);color:#fff;padding:18px 20px 14px;position:relative;border-bottom:3px solid #f5c542}',
      '.petlb-hd-top{display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.petlb-title-wrap{display:flex;align-items:center;gap:10px}',
      '.petlb-crest{width:40px;height:40px;border-radius:12px;background:linear-gradient(145deg,#ffe580,#e2a418);color:#2b1800;display:flex;align-items:center;justify-content:center;font-size:21px;font-weight:900;box-shadow:0 0 18px rgba(255,213,79,.6)}',
      '.petlb-title{font-size:20px;font-weight:900;letter-spacing:.6px;line-height:1.2}',
      '.petlb-sub{font-size:12px;color:#cfe0ff;margin-top:3px}',
      '.petlb-close{border:0;background:rgba(255,255,255,.16);color:#fff;width:34px;height:34px;border-radius:50%;font-size:17px;font-weight:700;cursor:pointer}',
      '.petlb-tabs{display:flex;gap:8px;margin-top:12px}',
      '.petlb-tab{flex:1;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#dce8ff;border-radius:10px;padding:7px 10px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.petlb-tab.on{background:#f5c542;color:#1d1400;border-color:#ffe580}',
      '.petlb-body{padding:14px 18px 18px;overflow:auto;display:flex;flex-direction:column;gap:14px}',
      '.petlb-bar{background:#fff;border:1px solid #dbe4f2;border-radius:14px;padding:12px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}',
      '.petlb-join{border:0;border-radius:12px;padding:10px 18px;font-size:15px;font-weight:800;cursor:pointer;font-family:inherit;background:linear-gradient(135deg,#f5c542,#d99012);color:#261600;box-shadow:0 6px 18px rgba(217,144,18,.35)}',
      '.petlb-refresh{border:1px solid #1d3f72;border-radius:10px;padding:8px 14px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;background:#eef4ff;color:#163460}',
      '.petlb-award-box{background:linear-gradient(135deg,#fff8db,#ffebb0);border:1.5px solid #e5a817;border-radius:14px;padding:12px 14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 0 20px rgba(245,197,66,.32)}',
      '.petlb-gold-pill{display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:999px;background:linear-gradient(135deg,#fff5b8,#ffd043,#d4890d);color:#3a2000;font-weight:900;font-size:13px;box-shadow:0 0 14px rgba(255,208,67,.85);border:1px solid #fff8d6}',
      '.petlb-toggle-btn{border:0;border-radius:10px;padding:8px 14px;font-size:13px;font-weight:800;cursor:pointer;font-family:inherit;background:#142b52;color:#ffe68a}',
      '.petlb-podium{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:10px;align-items:end;padding-top:6px}',
      '.petlb-pod{background:#fff;border-radius:16px;padding:12px 8px;text-align:center;border:1.5px solid #dbe4f2;display:flex;flex-direction:column;align-items:center;gap:5px;position:relative}',
      '.petlb-pod.r1{background:linear-gradient(180deg,#fffbeb 0%,#fff3c4 100%);border-color:#e8aa14;padding:16px 8px;box-shadow:0 8px 24px rgba(232,170,20,.26)}',
      '.petlb-pod.r2{background:linear-gradient(180deg,#f8fafc 0%,#e9eff7 100%);border-color:#a5b4c8}',
      '.petlb-pod.r3{background:linear-gradient(180deg,#fff7f0 0%,#f7e2ce 100%);border-color:#c98146}',
      '.petlb-medal{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:15px}',
      '.petlb-pod.r1 .petlb-medal{background:linear-gradient(135deg,#fff2a6,#f0b418);color:#3b2200;box-shadow:0 0 12px rgba(240,180,24,.75)}',
      '.petlb-pod.r2 .petlb-medal{background:linear-gradient(135deg,#f1f5f9,#9aa9bc);color:#1f2937}',
      '.petlb-pod.r3 .petlb-medal{background:linear-gradient(135deg,#f7cfa8,#c27034);color:#361905}',
      '.petlb-pod-name{font-size:14px;font-weight:800;color:#14223b;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.petlb-pod-rate{font-size:16px;font-weight:900;color:#193a6a;font-variant-numeric:tabular-nums}',
      '.petlb-tbl-wrap{background:#fff;border:1px solid #dbe4f2;border-radius:14px;overflow:hidden}',
      '.petlb-tbl{width:100%;border-collapse:collapse;font-size:13px}',
      '.petlb-tbl th{background:#12294e;color:#f5d572;font-weight:800;text-align:left;padding:10px 10px;font-size:12px;letter-spacing:.4px}',
      '.petlb-tbl td{padding:10px 10px;border-top:1px solid #edf2f8;color:#1c2d4a;vertical-align:middle}',
      '.petlb-tbl tr.me td{background:#fff9e2;font-weight:800}',
      '.petlb-rank-num{display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:24px;border-radius:999px;font-weight:900;font-size:12px;background:#eaf0f9;color:#1c355e}',
      '.petlb-rank-num.r1{background:linear-gradient(135deg,#fff1a8,#ebb018);color:#3b2200;box-shadow:0 0 8px rgba(235,176,24,.7)}',
      '.petlb-rank-num.r2{background:#d4deec;color:#1f2e45}',
      '.petlb-rank-num.r3{background:#ecc4a1;color:#3d1f07}',
      '.petlb-empty{padding:26px 14px;text-align:center;color:#62738f;font-size:14px;line-height:1.6}'
    ].join('');
    document.head.appendChild(st);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function closeModal() {
    if (modal) { modal.remove(); modal = null; }
  }

  function renderModalContent(card) {
    var curInfo = getWeekInfo();
    var prevInfo = getPrevWeekInfo();
    var viewInfo = activeView === 'prev' ? prevInfo : curInfo;
    var isBattle = activeBoard === 'battle';
    var o = me();
    var myCode = o ? o.friendCode : '';
    var showTitle = isTitleVisible();
    var pref = ensurePref();
    refreshMyAwardFromLists();
    var quizAward = pref.award || null;
    var battleAward = pref.battleAward || null;
    var activeAward = getEffectiveAward(pref);

    card.innerHTML = '';

    // Header
    var hd = el('div', 'petlb-hd');
    var hdTop = el('div', 'petlb-hd-top');
    var tw = el('div', 'petlb-title-wrap');
    tw.appendChild(el('div', 'petlb-crest', '🏆'));
    var titleCol = el('div');
    titleCol.appendChild(el('div', 'petlb-title', isBattle ? '對戰排行榜' : '每週作答完成率排行榜'));
    titleCol.appendChild(el('div', 'petlb-sub', isBattle ? '依對戰勝場數排名' : (viewInfo.fullLabel + '（' + viewInfo.rangeLabel + '）')));
    tw.appendChild(titleCol);
    hdTop.appendChild(tw);
    var closeBtn = el('button', 'petlb-close', '✕');
    closeBtn.setAttribute('aria-label', '關閉排行榜');
    closeBtn.onclick = closeModal;
    hdTop.appendChild(closeBtn);
    hd.appendChild(hdTop);

    // Top-level Board Switcher: 作答排行榜 / 對戰排行榜
    var boardTabs = el('div', 'petlb-tabs');
    var bQuiz = el('button', 'petlb-tab' + (!isBattle ? ' on' : ''), '作答排行榜');
    bQuiz.setAttribute('data-lb-board', 'quiz');
    bQuiz.onclick = function () {
      activeBoard = 'quiz';
      renderModalContent(card);
      fetchWeek(activeView === 'prev' ? prevInfo : curInfo).then(function () { if (modal) renderModalContent(card); });
    };
    var bBattle = el('button', 'petlb-tab' + (isBattle ? ' on' : ''), '對戰排行榜');
    bBattle.setAttribute('data-lb-board', 'battle');
    bBattle.onclick = function () {
      activeBoard = 'battle';
      renderModalContent(card);
      syncBattleIfJoined().then(function () { return fetchBattleBoard(); }).then(function () { if (modal) renderModalContent(card); });
    };
    boardTabs.appendChild(bQuiz);
    boardTabs.appendChild(bBattle);
    hd.appendChild(boardTabs);

    // Week tabs (only for 作答排行榜)
    if (!isBattle) {
      var tabs = el('div', 'petlb-tabs');
      tabs.style.marginTop = '8px';
      var tCur = el('button', 'petlb-tab' + (activeView === 'current' ? ' on' : ''), '本週：' + curInfo.weekLabel);
      tCur.setAttribute('data-lb-tab', 'current');
      tCur.onclick = function () { activeView = 'current'; renderModalContent(card); fetchWeek(curInfo).then(function () { if (modal) renderModalContent(card); }); };
      var tPrev = el('button', 'petlb-tab' + (activeView === 'prev' ? ' on' : ''), '上週：' + prevInfo.weekLabel);
      tPrev.setAttribute('data-lb-tab', 'prev');
      tPrev.onclick = function () { activeView = 'prev'; renderModalContent(card); fetchWeek(prevInfo).then(function () { if (modal) renderModalContent(card); }); };
      tabs.appendChild(tCur); tabs.appendChild(tPrev);
      hd.appendChild(tabs);
    }
    card.appendChild(hd);

    var bd = el('div', 'petlb-body');

    function renderWinnerPanel(boardAward, boardKey) {
      if (!boardAward || boardAward.rank < 1 || boardAward.rank > 3) return;
      var awBox = el('div', 'petlb-award-box');
      awBox.setAttribute('data-lb-winner-panel', '1');
      var awLeft = el('div');
      var pill = el('span', 'petlb-gold-pill', '✦ ' + boardAward.title + ' ✦');
      var awDesc = el('div', '', '前三名專屬金光頭銜');
      awDesc.style.cssText = 'font-size:12px;color:#5c3d00;margin-top:5px';
      awLeft.appendChild(pill); awLeft.appendChild(awDesc);
      awBox.appendChild(awLeft);

      var btnWrap = el('div');
      btnWrap.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
      var isThisSelected = activeAward && activeAward.board === boardKey;
      if (quizAward && battleAward && !isThisSelected) {
        var useBtn = el('button', 'petlb-toggle-btn', '改顯示此頭銜');
        useBtn.setAttribute('data-lb-use-title', boardKey);
        useBtn.onclick = function () {
          setActiveTitleBoard(boardKey);
          setTitleVisible(true);
          toast('已切換金光頭銜：' + boardAward.title);
          if (modal) renderModalContent(card);
        };
        btnWrap.appendChild(useBtn);
      } else {
        var tgBtn = el('button', 'petlb-toggle-btn', showTitle ? '顯示頭銜中（點此隱藏）' : '頭銜已隱藏（點此顯示）');
        tgBtn.setAttribute('data-lb-title-toggle', '1');
        tgBtn.setAttribute('data-lb-title-visible', showTitle ? '1' : '0');
        tgBtn.onclick = function () {
          var next = setTitleVisible(!isTitleVisible());
          toast(next ? '已開啟金光頭銜顯示：' + boardAward.title : '已隱藏金光頭銜');
          if (modal) renderModalContent(card);
        };
        btnWrap.appendChild(tgBtn);
      }
      awBox.appendChild(btnWrap);
      bd.appendChild(awBox);
    }

    if (isBattle) {
      var bDoc = getCachedBattleDoc();
      var bList = bDoc.list || [];
      var bJoined = isBattleJoined();
      var mySt = calcMyBattleStats();

      // Battle Participation Action Bar
      var bBar = el('div', 'petlb-bar');
      var bBarInfo = el('div');
      if (bJoined) {
        var bt1 = el('b', '', '已參加對戰排行榜');
        bt1.style.cssText = 'display:block;font-size:14px;color:#12294e';
        var bs1 = el('span', '', '戰績：' + mySt.wins + ' 勝 ' + mySt.losses + ' 敗 ' + mySt.draws + ' 平（共 ' + mySt.total + ' 場）');
        bs1.style.cssText = 'font-size:12px;color:#526584';
        bBarInfo.appendChild(bt1); bBarInfo.appendChild(bs1);
        bBar.appendChild(bBarInfo);
        var bRef = el('button', 'petlb-refresh', '更新戰績');
        bRef.setAttribute('data-lb-battle-refresh', '1');
        bRef.onclick = function () {
          bRef.disabled = true; bRef.textContent = '更新中…';
          joinBattleBoard().then(function () {
            toast('已更新對戰排行榜戰績！');
            if (modal) renderModalContent(card);
          });
        };
        bBar.appendChild(bRef);
      } else {
        var bt2 = el('b', '', '尚未參加對戰排行榜');
        bt2.style.cssText = 'display:block;font-size:14px;color:#12294e';
        var bs2 = el('span', '', '目前勝場：' + mySt.wins + ' 勝（共 ' + mySt.total + ' 場）');
        bs2.style.cssText = 'font-size:12px;color:#526584';
        bBarInfo.appendChild(bt2); bBarInfo.appendChild(bs2);
        bBar.appendChild(bBarInfo);
        var bJoin = el('button', 'petlb-join', '參加對戰排行榜');
        bJoin.setAttribute('data-lb-battle-join', '1');
        bJoin.onclick = function () {
          bJoin.disabled = true; bJoin.textContent = '加入中…';
          joinBattleBoard().then(function (res) {
            if (res && res.ok) toast('已成功參加對戰排行榜！');
            if (modal) renderModalContent(card);
            if (root.PetUI && root.PetUI.rerender) root.PetUI.rerender();
          });
        };
        bBar.appendChild(bJoin);
      }
      bd.appendChild(bBar);

      renderWinnerPanel(battleAward, 'battle');

      // Battle Top 3 Podium
      if (bList.length > 0) {
        var bPodium = el('div', 'petlb-podium');
        var bOrder = [bList[1] || null, bList[0] || null, bList[2] || null];
        var bRankNums = [2, 1, 3];
        for (var bpi = 0; bpi < 3; bpi++) {
          var bItem = bOrder[bpi], brn = bRankNums[bpi];
          var bPod = el('div', 'petlb-pod r' + brn);
          bPod.appendChild(el('div', 'petlb-medal', String(brn)));
          if (bItem) {
            bPod.appendChild(el('div', 'petlb-pod-name', bItem.name));
            bPod.appendChild(el('div', 'petlb-pod-rate', bItem.wins + ' 勝'));
            var bSubPod = el('div', '', bItem.wins + '勝 ' + bItem.losses + '敗 ' + bItem.draws + '平');
            bSubPod.style.cssText = 'font-size:11px;color:#62738f';
            bPod.appendChild(bSubPod);
          } else {
            bPod.appendChild(el('div', 'petlb-pod-name', '虛位以待'));
            bPod.appendChild(el('div', 'petlb-pod-rate', '—'));
          }
          bPodium.appendChild(bPod);
        }
        bd.appendChild(bPodium);
      }

      // Battle Rankings Table
      var bTblWrap = el('div', 'petlb-tbl-wrap');
      if (!bList.length) {
        bTblWrap.appendChild(el('div', 'petlb-empty', '尚無對戰排行榜參加者'));
      } else {
        var bTbl = el('table', 'petlb-tbl');
        var bThead = document.createElement('thead');
        var bHr = document.createElement('tr');
        ['名次', '飼主名稱', '勝場', '戰績'].forEach(function (hTxt) {
          var th = document.createElement('th'); th.textContent = hTxt; bHr.appendChild(th);
        });
        bThead.appendChild(bHr);
        bTbl.appendChild(bThead);
        var bTbody = document.createElement('tbody');
        bList.forEach(function (row) {
          var tr = document.createElement('tr');
          if (myCode && row.code === myCode) tr.className = 'me';

          var tdRank = document.createElement('td');
          var rBadge = el('span', 'petlb-rank-num' + (row.rank <= 3 ? ' r' + row.rank : ''), String(row.rank));
          tdRank.appendChild(rBadge);
          tr.appendChild(tdRank);

          var tdName = document.createElement('td');
          tdName.textContent = row.name + (myCode && row.code === myCode ? '（你）' : '');
          if (row.rank <= 3) {
            var tTag = el('span', 'petlb-gold-pill', BATTLE_TITLES[row.rank]);
            tTag.style.cssText += ';margin-left:6px;font-size:10px;padding:2px 7px';
            tdName.appendChild(tTag);
          }
          tr.appendChild(tdName);

          var tdWins = document.createElement('td');
          tdWins.style.fontVariantNumeric = 'tabular-nums';
          tdWins.style.fontWeight = '800';
          tdWins.textContent = row.wins + ' 勝';
          tr.appendChild(tdWins);

          var tdRec = document.createElement('td');
          tdRec.textContent = row.wins + '勝 ' + row.losses + '敗 ' + row.draws + '平';
          tr.appendChild(tdRec);

          bTbody.appendChild(tr);
        });
        bTbl.appendChild(bTbody);
        bTblWrap.appendChild(bTbl);
      }
      bd.appendChild(bTblWrap);
      card.appendChild(bd);
      return;
    }

    // Quiz Completion Rate Leaderboard
    var doc = getCachedWeekDoc(viewInfo);
    var list = doc.list || [];
    var joinedCur = isJoined(curInfo.weekKey);
    var comp = calcMyCompletion();

    // Participation Action Bar
    var bar = el('div', 'petlb-bar');
    var barInfo = el('div');
    if (joinedCur) {
      var bTitle = el('b', '', '已參加本週排行榜（' + curInfo.weekLabel + '）');
      bTitle.style.cssText = 'display:block;font-size:14px;color:#12294e';
      var bSub = el('span', '', '完成率：' + comp.rate.toFixed(2) + '%（' + comp.answered + ' 題）');
      bSub.style.cssText = 'font-size:12px;color:#526584';
      barInfo.appendChild(bTitle); barInfo.appendChild(bSub);
      bar.appendChild(barInfo);
      var refBtn = el('button', 'petlb-refresh', '更新完成率');
      refBtn.setAttribute('data-lb-refresh', '1');
      refBtn.onclick = function () {
        refBtn.disabled = true; refBtn.textContent = '更新中…';
        joinCurrentWeek().then(function () {
          toast('已更新本週排行榜完成率！');
          if (modal) renderModalContent(card);
        });
      };
      bar.appendChild(refBtn);
    } else {
      var jTitle = el('b', '', '尚未參加本週排行榜');
      jTitle.style.cssText = 'display:block;font-size:14px;color:#12294e';
      var jSub = el('span', '', '目前完成率：' + comp.rate.toFixed(2) + '%');
      jSub.style.cssText = 'font-size:12px;color:#526584';
      barInfo.appendChild(jTitle); barInfo.appendChild(jSub);
      bar.appendChild(barInfo);
      var joinBtn = el('button', 'petlb-join', '參加排行榜');
      joinBtn.setAttribute('data-lb-join', '1');
      joinBtn.onclick = function () {
        joinBtn.disabled = true; joinBtn.textContent = '加入中…';
        joinCurrentWeek().then(function (res) {
          if (res && res.ok) toast('已成功參加 ' + curInfo.weekLabel + ' 排行榜！');
          activeView = 'current';
          if (modal) renderModalContent(card);
          if (root.PetUI && root.PetUI.rerender) root.PetUI.rerender();
        });
      };
      bar.appendChild(joinBtn);
    }
    bd.appendChild(bar);

    renderWinnerPanel(quizAward, 'quiz');

    // Top 3 Podium (2nd - 1st - 3rd)
    if (list.length > 0) {
      var podium = el('div', 'petlb-podium');
      var order = [list[1] || null, list[0] || null, list[2] || null];
      var rankNums = [2, 1, 3];
      for (var pi = 0; pi < 3; pi++) {
        var item = order[pi], rn = rankNums[pi];
        var pod = el('div', 'petlb-pod r' + rn);
        pod.appendChild(el('div', 'petlb-medal', String(rn)));
        if (item) {
          pod.appendChild(el('div', 'petlb-pod-name', item.name));
          pod.appendChild(el('div', 'petlb-pod-rate', item.rate.toFixed(2) + '%'));
          var wkSm = el('div', '', item.weekLabel || viewInfo.weekLabel);
          wkSm.style.cssText = 'font-size:11px;color:#62738f';
          pod.appendChild(wkSm);
        } else {
          pod.appendChild(el('div', 'petlb-pod-name', '虛位以待'));
          pod.appendChild(el('div', 'petlb-pod-rate', '—'));
        }
        podium.appendChild(pod);
      }
      bd.appendChild(podium);
    }

    // Rankings Table (名次 / 飼主名稱 / 作答完成率 / 第幾月的第幾週)
    var tblWrap = el('div', 'petlb-tbl-wrap');
    if (!list.length) {
      tblWrap.appendChild(el('div', 'petlb-empty', '本週尚無參加者'));
    } else {
      var tbl = el('table', 'petlb-tbl');
      var thead = document.createElement('thead');
      var hr = document.createElement('tr');
      ['名次', '飼主名稱', '作答完成率', '週次'].forEach(function (hTxt) {
        var th = document.createElement('th'); th.textContent = hTxt; hr.appendChild(th);
      });
      thead.appendChild(hr);
      tbl.appendChild(thead);
      var tbody = document.createElement('tbody');
      list.forEach(function (row) {
        var tr = document.createElement('tr');
        if (myCode && row.code === myCode) tr.className = 'me';

        var tdRank = document.createElement('td');
        var rBadge = el('span', 'petlb-rank-num' + (row.rank <= 3 ? ' r' + row.rank : ''), String(row.rank));
        tdRank.appendChild(rBadge);
        tr.appendChild(tdRank);

        var tdName = document.createElement('td');
        tdName.textContent = row.name + (myCode && row.code === myCode ? '（你）' : '');
        if (row.rank <= 3) {
          var tTag = el('span', 'petlb-gold-pill', TITLES[row.rank]);
          tTag.style.cssText += ';margin-left:6px;font-size:10px;padding:2px 7px';
          tdName.appendChild(tTag);
        }
        tr.appendChild(tdName);

        var tdRate = document.createElement('td');
        tdRate.style.fontVariantNumeric = 'tabular-nums';
        tdRate.style.fontWeight = '800';
        tdRate.textContent = row.rate.toFixed(2) + '%';
        tr.appendChild(tdRate);

        var tdWeek = document.createElement('td');
        tdWeek.textContent = row.weekLabel || viewInfo.weekLabel;
        tr.appendChild(tdWeek);

        tbody.appendChild(tr);
      });
      tbl.appendChild(tbody);
      tblWrap.appendChild(tbl);
    }
    bd.appendChild(tblWrap);
    card.appendChild(bd);
  }

  function open(board) {
    if (board === 'battle' || board === 'quiz') activeBoard = board;
    injectStyle();
    closeModal();
    var mk = el('div', 'petlb-mask');
    mk.id = 'petLeaderboardModal';
    var card = el('div', 'petlb-card');
    mk.appendChild(card);
    mk.addEventListener('click', function (e) { if (e.target === mk) closeModal(); });
    modal = mk;
    renderModalContent(card);
    document.body.appendChild(mk);

    var curInfo = getWeekInfo();
    var prevInfo = getPrevWeekInfo();
    Promise.all([
      syncIfJoined().then(function () { return fetchWeek(curInfo); }),
      fetchWeek(prevInfo),
      syncBattleIfJoined().then(function () { return fetchBattleBoard(); })
    ]).then(function () {
      if (modal) renderModalContent(card);
    });
    return mk;
  }

  /* ---------- 3D 頭銜掛載工具（大廳・散步・房間共用） ---------- */
  function syncGoldSprite(hostRoot, titleText, yPos) {
    if (!hostRoot || !root.PetAvatar || !root.PetAvatar.goldTitle) return null;
    var cleanTitle = String(titleText || '').trim();
    if (hostRoot._goldTitleSp && hostRoot._goldTitleTxt === cleanTitle) return hostRoot._goldTitleSp;
    if (hostRoot._goldTitleSp && hostRoot.remove) {
      hostRoot.remove(hostRoot._goldTitleSp);
      hostRoot._goldTitleSp = null;
      hostRoot._goldTitleTxt = '';
    }
    if (!cleanTitle) return null;
    var sp = root.PetAvatar.goldTitle(cleanTitle);
    if (sp && sp.position) sp.position.set(0, yPos != null ? yPos : 2.30, 0);
    if (sp && hostRoot.add) hostRoot.add(sp);
    hostRoot._goldTitleSp = sp;
    hostRoot._goldTitleTxt = cleanTitle;
    return sp;
  }

  // Background refresh on boot when online
  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (me() && db()) {
        clearInterval(iv);
        fetchWeek(getWeekInfo());
        fetchWeek(getPrevWeekInfo());
        fetchBattleBoard();
      } else if (tries > 20) {
        clearInterval(iv);
      }
    }, 1500);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  root.PetLeaderboard = {
    TITLES: TITLES,
    BATTLE_TITLES: BATTLE_TITLES,
    BATTLE_LB_DOC_ID: BATTLE_LB_DOC_ID,
    TOTAL_QUESTIONS: TOTAL_QUESTIONS,
    getWeekInfo: getWeekInfo,
    getPrevWeekInfo: getPrevWeekInfo,
    calcMyCompletion: calcMyCompletion,
    calcMyBattleStats: calcMyBattleStats,
    fetchWeek: fetchWeek,
    fetchBattleBoard: fetchBattleBoard,
    isJoined: isJoined,
    joinCurrentWeek: joinCurrentWeek,
    syncIfJoined: syncIfJoined,
    isBattleJoined: isBattleJoined,
    joinBattleBoard: joinBattleBoard,
    syncBattleIfJoined: syncBattleIfJoined,
    getMyAward: getMyAward,
    getMyQuizAward: getMyQuizAward,
    getMyBattleAward: getMyBattleAward,
    setActiveTitleBoard: setActiveTitleBoard,
    isTitleVisible: isTitleVisible,
    setTitleVisible: setTitleVisible,
    getActiveTitle: getActiveTitle,
    syncGoldSprite: syncGoldSprite,
    open: open,
    close: closeModal,
    _weekDocId: weekDocId,
    _rankEntries: rankEntries,
    _rankBattleEntries: rankBattleEntries,
    _clearCache: function () { weekCache = {}; battleCache = null; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
