/* pet-battle.js  多人／單人隨機測驗對戰、Round 動畫、每題計時器與對戰記錄 */
(function (root) {
  'use strict';

  var BATTLE_COL = 'petLobby';
  var BATTLE_PREFIX = 'BT';
  var INV_COL = 'petMsg';
  var INV_PREFIX = 'BTLINV00_';
  var RECORDS_KEY = 'vetpet_battle_records_v1';
  var ROUND_ANIM_MS = 2000; // 每輪開始前 Round X 動畫 2 秒
  var ANSWER_FEEDBACK_MS = 650;
  var WAIT_TIMEOUT_SEC = 30; // 等待對手回應秒數
  var WAGER_OPTIONS = [1, 3, 5]; // 投入金幣選項（雙方同時投入，贏家拿走對方金幣）

  function getMyCoins() {
    var s = S();
    return s && Number.isFinite(Number(s.coins)) ? Math.max(0, Math.floor(Number(s.coins))) : 0;
  }
  function adjustCoins(delta) {
    var s = S();
    if (!s || !delta) return getMyCoins();
    s.coins = Math.max(0, Math.floor((Number(s.coins) || 0) + delta));
    if (root.PetStore && root.PetStore.save) {
      try { root.PetStore.save(s); } catch (e) {}
    }
    if (typeof root.dispatchEvent === 'function' && typeof root.CustomEvent === 'function') {
      try { root.dispatchEvent(new root.CustomEvent('petui:coins', { detail: { coins: s.coins, delta: delta } })); } catch (e) {}
    }
    if (root.PetUI && root.PetUI.rerender) {
      try { root.PetUI.rerender(); } catch (e) {}
    }
    if (root.PetRoom && root.PetRoom.current && root.PetRoom.current() && root.PetRoom.current().updCoins) {
      try { root.PetRoom.current().updCoins(); } catch (e) {}
    }
    if (root.PetLobby && root.PetLobby.current && root.PetLobby.current() && root.PetLobby.current().updCoins) {
      try { root.PetLobby.current().updCoins(); } catch (e) {}
    }
    return s.coins;
  }
  function normalizeWager(v) {
    var n = Number(v) || 0;
    return WAGER_OPTIONS.indexOf(n) >= 0 ? n : 0;
  }

  function roomDocId(code) {
    var clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    while (clean.length < 6) clean += '0';
    return BATTLE_PREFIX + clean; // Exact 8-char [A-Z0-9]{8} for Firestore petLobby rules
  }
  function invitePair(targetCode) {
    var clean = String(targetCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return INV_PREFIX + clean; // Exact 8_8 format for Firestore petMsg rules
  }

  var DEFAULT_SUBJECTS = [
    '獸醫病理學',
    '獸醫藥理學',
    '獸醫實驗診斷學',
    '獸醫普通疾病學',
    '獸醫傳染病學',
    '獸醫公共衛生學'
  ];
  var SUBJECT_PREFIX = {
    '獸醫病理學': 'a',
    '獸醫藥理學': 'b',
    '獸醫實驗診斷學': 'c',
    '獸醫普通疾病學': 'd',
    '獸醫傳染病學': 'e',
    '獸醫公共衛生學': 'f'
  };
  var DEFAULT_YEARS = ['115', '114', '113', '112', '111', '110', '109', '108', '107', '106', '105', '104', '103', '102', '101', '100'];

  var styleInjected = false;
  var activeOverlay = null;
  var activeMatch = null;
  var activeWaitCleanup = null;
  var invUnsub = null;
  var invStartedFor = '';
  var invBanner = null;
  var seenInvites = {};

  function db() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function S() { return root.PetUI && root.PetUI.state ? root.PetUI.state() : null; }
  function me() { var s = S(); return s && s.owner ? s.owner : null; }
  function toast(t) { if (root.PetUI && root.PetUI.toast) root.PetUI.toast(t); }

  function lsGet(k, def) {
    try {
      var raw = root.localStorage && root.localStorage.getItem(k);
      if (!raw) return def;
      var v = JSON.parse(raw);
      return v == null ? def : v;
    } catch (e) { return def; }
  }
  function lsSet(k, v) {
    try { if (root.localStorage) root.localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  function genCode() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = '';
    for (var i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }

  function resolveImg(src) {
    if (!src) return '';
    if (typeof root.resolveImage === 'function') return root.resolveImage(src);
    var s = String(src).trim();
    if (/^https?:\/\//i.test(s)) return s;
    s = s.replace(/^\.\//, '').replace(/^\/+/, '');
    if (s.indexOf('data/') === 0) return './' + s;
    if (s.indexOf('圖片/') === 0) return './data/' + s;
    if (s.indexOf('新的圖片/') === 0) return './data/圖片/' + s.slice('新的圖片/'.length);
    return './data/圖片/' + s;
  }

  function getAvailableSubjects() {
    if (typeof root.getProgressAvailableSubjects === 'function') {
      var arr = root.getProgressAvailableSubjects();
      if (Array.isArray(arr) && arr.length) return arr;
    }
    return DEFAULT_SUBJECTS.slice();
  }
  function getAvailableYears() {
    if (typeof root.getProgressAvailableYears === 'function') {
      var arr = root.getProgressAvailableYears();
      if (Array.isArray(arr) && arr.length) return arr;
    }
    return DEFAULT_YEARS.slice();
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function normalizeQuestionForBattle(c) {
    var ans = Array.isArray(c.answerSet)
      ? c.answerSet.map(function (x) { return String(x || '').toUpperCase().trim(); }).filter(Boolean)
      : String(c.correctAnsRaw || c.answer || '').toUpperCase().split(/[\/,\s]+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var imgs = Array.isArray(c.images) && c.images.length ? c.images.slice() : (c.image ? [c.image] : []);
    return {
      id: c.id,
      text: String(c.text || ''),
      options: c.options || {},
      image: c.image || (imgs[0] || null),
      images: imgs,
      answerSet: ans,
      scope: {
        subj: (c.scope && c.scope.subj) || '',
        year: String((c.scope && c.scope.year) || ''),
        roundLabel: (c.scope && (c.scope.roundLabel || c.scope.round)) || '第一次'
      }
    };
  }

  function drawBattleQuestions(subjects, years, totalNeeded) {
    var subjList = Array.isArray(subjects) && subjects.length ? subjects : getAvailableSubjects();
    var yearList = Array.isArray(years) && years.length ? years.map(String) : [getAvailableYears()[0] || '115'];

    if (typeof root.collectRandomQuizCandidates === 'function') {
      return Promise.resolve(root.collectRandomQuizCandidates(subjList, yearList)).then(function (cands) {
        if (!Array.isArray(cands) || !cands.length) return [];
        var picked = shuffle(cands).slice(0, totalNeeded).map(normalizeQuestionForBattle);
        return picked;
      });
    }

    // Fallback direct fetch when app.js helper isn't attached
    var tasks = [];
    subjList.forEach(function (subj) {
      var p = SUBJECT_PREFIX[subj];
      if (!p) return;
      yearList.forEach(function (yr) {
        var rounds = Number(yr) >= 110 ? ['1'] : ['1', '2'];
        rounds.forEach(function (r) {
          tasks.push(
            Promise.all([
              fetch('./data/題目/' + p + yr + '_' + r + '.json').then(function (res) { return res.ok ? res.json() : []; }).catch(function () { return []; }),
              fetch('./data/答案/' + p + 'w' + yr + '_' + r + '.json').then(function (res) { return res.ok ? res.json() : {}; }).catch(function () { return {}; })
            ]).then(function (pair) {
              var qs = Array.isArray(pair[0]) ? pair[0] : [], ans = pair[1] || {}, out = [];
              qs.forEach(function (q) {
                var aRaw = ans[String(q.id)];
                if (!aRaw) return;
                out.push(normalizeQuestionForBattle({
                  id: q.id, text: q.text, options: q.options, image: q.image, images: q.images,
                  correctAnsRaw: aRaw,
                  scope: { subj: subj, year: yr, roundLabel: r === '1' ? '第一次' : '第二次' }
                }));
              });
              return out;
            })
          );
        });
      });
    });
    return Promise.all(tasks).then(function (lists) {
      var all = [];
      lists.forEach(function (l) { all = all.concat(l); });
      return shuffle(all).slice(0, totalNeeded);
    });
  }

  /* ---------- 對戰記錄儲存與統計 ---------- */
  function getRecords() {
    var s = S();
    if (s && Array.isArray(s.battleRecords) && s.battleRecords.length) return s.battleRecords;
    var local = lsGet(RECORDS_KEY, []);
    if (!Array.isArray(local)) local = [];
    if (s) s.battleRecords = local;
    return local;
  }
  function persistRecords(list) {
    var s = S();
    if (s) {
      s.battleRecords = list;
      if (root.PetStore && root.PetStore.save) {
        try { root.PetStore.save(s); } catch (e) {}
      }
    }
    lsSet(RECORDS_KEY, list);
    if (root.PetUI && root.PetUI.rerender) {
      try { root.PetUI.rerender(); } catch (e) {}
    }
    if (root.PetLeaderboard && typeof root.PetLeaderboard.syncBattleIfJoined === 'function') {
      try { root.PetLeaderboard.syncBattleIfJoined(); } catch (e) {}
    }
  }
  function saveRecord(rec) {
    if (!rec) return;
    var list = getRecords().slice();
    // Deduplicate by matchId
    if (rec.id && list.some(function (x) { return x && x.id === rec.id; })) return;
    list.unshift(rec);
    if (list.length > 100) list = list.slice(0, 100);
    persistRecords(list);
  }
  function deleteRecord(idOrIdx) {
    var list = getRecords().slice();
    var idx = -1;
    if (typeof idOrIdx === 'string' && idOrIdx) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].id === idOrIdx) { idx = i; break; }
      }
    } else if (typeof idOrIdx === 'number' && idOrIdx >= 0 && idOrIdx < list.length) {
      idx = idOrIdx;
    }
    if (idx < 0) return false;
    list.splice(idx, 1);
    persistRecords(list);
    return true;
  }
  function clearRecords() {
    persistRecords([]);
  }
  function getStats() {
    var list = getRecords(), w = 0, l = 0, d = 0;
    list.forEach(function (r) {
      if (r.result === 'win') w++;
      else if (r.result === 'lose') l++;
      else d++;
    });
    return { total: list.length, wins: w, losses: l, draws: d };
  }

  /* ---------- UI 樣式 ---------- */
  function injectStyle() {
    if (styleInjected || typeof document === 'undefined' || !document.head) return;
    styleInjected = true;
    var st = document.createElement('style');
    st.id = 'petBattleStyle';
    st.textContent = [
      '.petbt-mask{position:fixed;inset:0;z-index:10050;background:rgba(12,15,28,.82);display:flex;align-items:center;justify-content:center;padding:12px;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}',
      '.petbt-card{width:min(640px,100%);max-height:94vh;background:#fbfcfe;color:#1b2436;border-radius:22px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,.5);border:1.5px solid rgba(255,148,77,.45)}',
      '.petbt-hd{background:linear-gradient(135deg,#24153d 0%,#442068 55%,#7d2e5c 100%);color:#fff;padding:16px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px}',
      '.petbt-hd b{font-size:19px;letter-spacing:.4px}',
      '.petbt-x{border:0;background:rgba(255,255,255,.16);color:#fff;width:34px;height:34px;border-radius:50%;font-size:17px;font-weight:700;cursor:pointer}',
      '.petbt-bd{padding:16px 18px;overflow:auto;display:flex;flex-direction:column;gap:14px}',
      '.petbt-lbl{font-size:13px;font-weight:800;color:#4a556b;margin-bottom:6px;display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.petbt-chips{display:flex;flex-wrap:wrap;gap:6px}',
      '.petbt-chip{border:1.5px solid #d7dfec;background:#fff;color:#2b364d;border-radius:10px;padding:7px 11px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.petbt-chip.on{background:linear-gradient(135deg,#ff8040,#e04868);color:#fff;border-color:transparent;box-shadow:0 4px 12px rgba(224,72,104,.28)}',
      '.petbt-cta{border:0;border-radius:14px;padding:13px 18px;font-size:16px;font-weight:800;cursor:pointer;font-family:inherit;background:linear-gradient(135deg,#ff8040,#e04868);color:#fff;box-shadow:0 8px 20px rgba(224,72,104,.35)}',
      '.petbt-cta:disabled{opacity:.55;cursor:default}',
      '.petbt-ghost{border:1.5px solid #d7dfec;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;background:#fff;color:#2b364d}',
      /* Round Splash Animation */
      '.petbt-splash{position:fixed;inset:0;z-index:10060;background:radial-gradient(circle at center,#3b1d68 0%,#140b29 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-align:center;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif;animation:petbtFadeIn .25s ease}',
      '@keyframes petbtFadeIn{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:scale(1)}}',
      '@keyframes petbtPop{0%{transform:scale(.6);opacity:0}60%{transform:scale(1.08);opacity:1}100%{transform:scale(1);opacity:1}}',
      '.petbt-round-num{font-size:clamp(48px,12vw,84px);font-weight:950;letter-spacing:4px;background:linear-gradient(180deg,#fff9cc 0%,#ffd24d 55%,#ff8833 100%);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 0 36px rgba(255,208,67,.45);animation:petbtPop .55s cubic-bezier(.22,1,.36,1)}',
      '.petbt-round-sub{font-size:16px;color:#e5d8ff;margin-top:10px;font-weight:700}',
      '.petbt-round-bar{width:min(280px,70vw);height:8px;border-radius:999px;background:rgba(255,255,255,.18);margin-top:20px;overflow:hidden}',
      '.petbt-round-fill{height:100%;width:100%;background:linear-gradient(90deg,#ffd24d,#ff6b6b);transform-origin:left center;transition:transform 2s linear}',
      /* Live Quiz Battle HUD */
      '.petbt-hud{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px;padding:12px 16px;background:#1a1333;color:#fff}',
      '.petbt-pl{display:flex;flex-direction:column;gap:2px}',
      '.petbt-pl.right{text-align:right}',
      '.petbt-pl-name{font-size:13px;color:#d6c7ff;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.petbt-pl-score{font-size:24px;font-weight:900;font-variant-numeric:tabular-nums;color:#ffd866}',
      '.petbt-timer-box{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:96px}',
      '.petbt-timer-num{font-size:26px;font-weight:950;font-variant-numeric:tabular-nums;padding:4px 14px;border-radius:999px;background:rgba(255,255,255,.14);color:#fff}',
      '.petbt-timer-num.warn{background:#f59e0b;color:#241400}',
      '.petbt-timer-num.urg{background:#ef4444;color:#fff}',
      '.petbt-tbar{height:6px;background:#e6ecf5;width:100%}',
      '.petbt-tbar-fill{height:100%;background:linear-gradient(90deg,#22c55e,#eab308,#ef4444);transition:width .18s linear}',
      '.petbt-qtext{font-size:16px;line-height:1.65;font-weight:700;color:#182235;white-space:pre-wrap}',
      '.petbt-qimgs{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}',
      '.petbt-qimgs img{max-width:100%;max-height:220px;border-radius:12px;border:1px solid #dbe4f0;object-fit:contain;background:#fff}',
      '.petbt-opts{display:flex;flex-direction:column;gap:8px}',
      '.petbt-opt{display:flex;align-items:flex-start;gap:10px;text-align:left;border:1.5px solid #d7dfec;background:#fff;color:#1b2436;border-radius:14px;padding:12px 14px;font-size:15px;line-height:1.45;cursor:pointer;font-family:inherit;font-weight:600;transition:background .15s,border-color .15s;-webkit-tap-highlight-color:transparent;outline:none;user-select:none;-webkit-user-select:none}',
      '.petbt-opt:focus{outline:none}',
      '.petbt-opt:focus-visible{box-shadow:0 0 0 2px rgba(255,128,64,.45)}',
      '@media (hover:hover) and (pointer:fine){.petbt-opts:not(.no-hover) .petbt-opt:not(:disabled):hover{border-color:#ff8040;background:#fff7f3}}',
      '.petbt-opt.ok{background:#e7f9ee;border-color:#22a055;color:#0e4f28}',
      '.petbt-opt.bad{background:#fdecec;border-color:#d94444;color:#6e1717}',
      '.petbt-opt-k{flex:none;width:26px;height:26px;border-radius:50%;background:#eef2f9;color:#2b364d;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px}',
      '.petbt-opt.ok .petbt-opt-k{background:#22a055;color:#fff}',
      '.petbt-opt.bad .petbt-opt-k{background:#d94444;color:#fff}',
      /* Settlement */
      '.petbt-win-banner{text-align:center;padding:18px 14px;border-radius:16px;background:linear-gradient(135deg,#fff8d6,#ffdf78);color:#3a2200;border:2px solid #e6a817;box-shadow:0 8px 24px rgba(230,168,23,.3)}',
      '.petbt-win-banner.lose{background:linear-gradient(135deg,#eef2f9,#dce5f4);color:#1f2e47;border-color:#9eb2cf;box-shadow:none}',
      '.petbt-win-banner.draw{background:linear-gradient(135deg,#f3ecff,#e2d4fb);color:#351c63;border-color:#a284df;box-shadow:none}',
      '.petbt-vs-grid{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;background:#fff;border:1px solid #dbe4f0;border-radius:16px;padding:14px}',
      '.petbt-rtbl{width:100%;border-collapse:collapse;font-size:13px;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #dbe4f0}',
      '.petbt-rtbl th,.petbt-rtbl td{padding:8px 10px;text-align:center;border-bottom:1px solid #edf2f8}',
      '.petbt-rtbl th{background:#f1f5fb;color:#3d4d68;font-weight:800}',
      /* Incoming invite toast banner */
      '.petbt-inv{position:fixed;top:max(14px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:10070;width:min(420px,calc(100vw - 24px));background:linear-gradient(135deg,#24153d,#4c2270);color:#fff;border:2px solid #ffd24d;border-radius:18px;padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:10px;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif}',
      /* Waiting room countdown */
      '.petbt-wait-sec{font-size:42px;font-weight:950;color:#442068;font-variant-numeric:tabular-nums;line-height:1.1}',
      '.petbt-wait-bar{width:100%;height:8px;border-radius:999px;background:#e6ecf5;overflow:hidden}',
      '.petbt-wait-fill{height:100%;background:linear-gradient(90deg,#ff8040,#e04868);transition:width .25s linear}',
      '.petbt-wait-acts{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
      /* Hub history list */
      '.petbt-rec-item{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#fff;border-radius:12px;border:1px solid #dbe4f0}',
      '.petbt-del-btn{flex:none;border:1px solid #f0c9c9;background:#fff5f5;color:#c5221f;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.petbt-del-btn:hover{background:#fde8e8}',
      '.petbt-rev-btn{flex:none;border:1px solid #c9d9f5;background:#eef4ff;color:#1d4ed8;border-radius:8px;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}',
      '.petbt-rev-btn:hover{background:#e0ecff}',
      /* Post-battle Q&A review */
      '.petbt-rev-card{background:#fff;border:1px solid #dbe4f0;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}',
      '.petbt-rev-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12px;color:#5a6982;font-weight:700}',
      '.petbt-rev-pill{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800}',
      '.petbt-rev-pill.ok{background:#e7f9ee;color:#137333}',
      '.petbt-rev-pill.bad{background:#fdecec;color:#c5221f}',
      '.petbt-rev-pill.to{background:#fef3c7;color:#92400e}',
      '.petbt-rev-opt{display:flex;align-items:flex-start;gap:8px;padding:8px 10px;border-radius:10px;border:1px solid #e5ebf5;background:#fafcff;font-size:13px;line-height:1.45;color:#1b2436}',
      '.petbt-rev-opt.ok{background:#e7f9ee;border-color:#22a055;color:#0e4f28;font-weight:700}',
      '.petbt-rev-opt.bad{background:#fdecec;border-color:#d94444;color:#6e1717;font-weight:700}'
    ].join('');
    document.head.appendChild(st);
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function closeAll() {
    if (activeWaitCleanup) {
      var fn = activeWaitCleanup;
      activeWaitCleanup = null;
      try { fn(); } catch (e) {}
    }
    if (activeMatch) {
      activeMatch.cleanup();
      activeMatch = null;
    }
    if (activeOverlay) {
      activeOverlay.remove();
      activeOverlay = null;
    }
  }

  /* ---------- 對戰引擎核心 (Round 動畫 + 每題計時器 + 自動跳題 + 結算) ---------- */
  function BattleSession(cfg) {
    this.id = cfg.id || genCode();
    this.isHost = !!cfg.isHost;
    this.isAi = !!cfg.isAi;
    this.myCode = cfg.myCode || (me() && me().friendCode) || 'LOCAL_ME';
    this.myName = cfg.myName || (me() && me().name) || '玩家';
    this.oppCode = cfg.oppCode || (this.isAi ? 'AI_BOT' : '');
    this.oppName = cfg.oppName || (this.isAi ? '獸醫國考機器人' : '對手');
    this.subjects = cfg.subjects || [];
    this.years = cfg.years || [];
    this.qPerRound = Number(cfg.qPerRound) || 5;
    this.secPerQ = [10, 20, 30].indexOf(Number(cfg.secPerQ)) >= 0 ? Number(cfg.secPerQ) : 20;
    this.rounds = [1, 2, 3].indexOf(Number(cfg.rounds)) >= 0 ? Number(cfg.rounds) : 1;
    this.wager = normalizeWager(cfg.wager);
    this.wagerDeducted = false;
    this.wagerSettled = false;
    this.questions = Array.isArray(cfg.questions) ? cfg.questions : [];
    this.roundAnimMs = typeof cfg.roundAnimMs === 'number' ? cfg.roundAnimMs : ROUND_ANIM_MS;
    this.feedbackMs = typeof cfg.feedbackMs === 'number' ? cfg.feedbackMs : ANSWER_FEEDBACK_MS;

    this.curRound = 0; // 0-based
    this.curQIdx = 0;  // 0-based within current round
    this.myScore = 0;
    this.myRoundScores = [];
    this.myAnswers = [];
    this.oppScore = 0;
    this.oppRoundScores = [];
    this.oppDone = false;
    this.myDone = false;
    this.locked = false;
    this.disposed = false;
    this.settled = false;

    this.qTimerIv = 0;
    this.qDeadline = 0;
    this.animTimer = 0;
    this.nextTimer = 0;
    this.roomUnsub = null;
    this.splashEl = null;
    this.aiPlan = null;

    for (var r = 0; r < this.rounds; r++) {
      this.myRoundScores.push(0);
      this.oppRoundScores.push(0);
    }
    if (this.isAi) this.generateAiPlan();
  }

  BattleSession.prototype.generateAiPlan = function () {
    // Realistic AI opponent: ~68% accuracy, answers within each question's time
    var total = this.rounds * this.qPerRound;
    var plan = [];
    for (var i = 0; i < total; i++) {
      plan.push(Math.random() < 0.68 ? 1 : 0);
    }
    this.aiPlan = plan;
  };

  BattleSession.prototype.roundQuestions = function (rIdx) {
    var start = rIdx * this.qPerRound;
    return this.questions.slice(start, start + this.qPerRound);
  };

  BattleSession.prototype.cleanup = function () {
    this.disposed = true;
    if (this.qTimerIv) { clearInterval(this.qTimerIv); this.qTimerIv = 0; }
    if (this.animTimer) { clearTimeout(this.animTimer); this.animTimer = 0; }
    if (this.nextTimer) { clearTimeout(this.nextTimer); this.nextTimer = 0; }
    if (this.roomUnsub) { try { this.roomUnsub(); } catch (e) {} this.roomUnsub = null; }
    if (this.splashEl) { this.splashEl.remove(); this.splashEl = null; }
  };

  BattleSession.prototype.subscribeRoom = function () {
    var self = this, d = db();
    if (this.isAi || !d || !this.id) return;
    this.roomUnsub = d.collection(BATTLE_COL).doc(roomDocId(this.id)).onSnapshot(function (snap) {
      if (self.disposed || !snap || !snap.exists) return;
      var data = snap.data() || {};
      var players = data.players || {};
      var codes = Object.keys(players);
      for (var i = 0; i < codes.length; i++) {
        if (codes[i] !== self.myCode) {
          var op = players[codes[i]];
          if (op) {
            self.oppCode = op.code || codes[i];
            self.oppName = op.name || self.oppName;
            self.oppScore = Number(op.score) || 0;
            if (Array.isArray(op.roundScores)) self.oppRoundScores = op.roundScores.slice();
            self.oppDone = !!op.done;
          }
        }
      }
      if (self.oppScoreEl) self.oppScoreEl.textContent = String(self.oppScore);
      if (self.oppNameEl) self.oppNameEl.textContent = self.oppName;
      if (self.myDone && self.oppDone && !self.settled) {
        self.renderSettlement();
      }
    }, function () {});
  };

  BattleSession.prototype.syncMyProgress = function () {
    var d = db();
    if (this.isAi || !d || !this.id) return;
    var players = {};
    players[this.myCode] = {
      code: this.myCode,
      name: this.myName,
      score: this.myScore,
      roundScores: this.myRoundScores.slice(),
      done: this.myDone,
      updatedAt: Date.now()
    };
    try {
      var now = Date.now();
      d.collection(BATTLE_COL).doc(roomDocId(this.id)).set({
        kind: 'battle_room',
        ts: now,
        updatedAt: now,
        players: players
      }, { merge: true }).catch(function () {});
    } catch (e) {}
  };

  BattleSession.prototype.start = function () {
    injectStyle();
    if (this.wager > 0 && !this.wagerDeducted) {
      if (getMyCoins() < this.wager) {
        toast('金幣不足，無法開始 ' + this.wager + ' 金幣對戰');
        closeAll();
        return;
      }
      adjustCoins(-this.wager);
      this.wagerDeducted = true;
    }
    if (activeOverlay) { activeOverlay.remove(); activeOverlay = null; }
    var mk = el('div', 'petbt-mask');
    mk.id = 'petBattleOverlay';
    var card = el('div', 'petbt-card');
    mk.appendChild(card);
    document.body.appendChild(mk);
    activeOverlay = mk;
    this.card = card;
    this.subscribeRoom();
    this.startRound(0);
  };

  BattleSession.prototype.startRound = function (rIdx) {
    if (this.disposed) return;
    var self = this;
    this.curRound = rIdx;
    this.curQIdx = 0;

    // 顯示 Round X 動畫 2 秒，再切換到隨機測驗！
    if (this.splashEl) { this.splashEl.remove(); this.splashEl = null; }
    var sp = el('div', 'petbt-splash');
    sp.setAttribute('data-battle-round-anim', String(rIdx + 1));
    sp.appendChild(el('div', 'petbt-round-num', 'Round ' + (rIdx + 1)));
    sp.appendChild(el('div', 'petbt-round-sub', '第 ' + (rIdx + 1) + ' 輪 / 共 ' + this.rounds + ' 輪・每題 ' + this.secPerQ + ' 秒・' + this.qPerRound + ' 題'));
    var bar = el('div', 'petbt-round-bar');
    var fill = el('div', 'petbt-round-fill');
    bar.appendChild(fill);
    sp.appendChild(bar);
    document.body.appendChild(sp);
    this.splashEl = sp;
    // Animate progress bar over 2 seconds
    setTimeout(function () { if (fill && fill.style) fill.style.transform = 'scaleX(0)'; }, 20);

    this.animTimer = setTimeout(function () {
      self.animTimer = 0;
      if (self.splashEl) { self.splashEl.remove(); self.splashEl = null; }
      if (!self.disposed) self.renderQuestion();
    }, this.roundAnimMs);
  };

  BattleSession.prototype.renderQuestion = function () {
    if (this.disposed || !this.card) return;
    var self = this;
    var rQs = this.roundQuestions(this.curRound);
    if (this.curQIdx >= rQs.length) {
      if (this.curRound + 1 < this.rounds) {
        this.startRound(this.curRound + 1);
      } else {
        this.finishBattle();
      }
      return;
    }

    var q = rQs[this.curQIdx];
    this.locked = false;
    try {
      if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch (e) {}
    this.card.innerHTML = '';

    // Top Battle HUD (Scoreboard + Per-Question Countdown Timer)
    var hud = el('div', 'petbt-hud');
    var pLeft = el('div', 'petbt-pl');
    pLeft.appendChild(el('div', 'petbt-pl-name', this.myName + '（你）'));
    this.myScoreEl = el('div', 'petbt-pl-score', String(this.myScore));
    pLeft.appendChild(this.myScoreEl);

    var tBox = el('div', 'petbt-timer-box');
    var rTag = el('div', '', 'Round ' + (this.curRound + 1) + '/' + this.rounds + '・第 ' + (this.curQIdx + 1) + '/' + rQs.length + ' 題' + (this.wager > 0 ? '・投入 ' + this.wager + ' 金幣' : ''));
    rTag.style.cssText = 'font-size:11px;color:#d6c7ff;font-weight:700';
    this.timerEl = el('div', 'petbt-timer-num', this.secPerQ + 's');
    this.timerEl.setAttribute('data-battle-timer', '1');
    tBox.appendChild(rTag);
    tBox.appendChild(this.timerEl);

    var pRight = el('div', 'petbt-pl right');
    this.oppNameEl = el('div', 'petbt-pl-name', this.oppName);
    this.oppScoreEl = el('div', 'petbt-pl-score', String(this.oppScore));
    pRight.appendChild(this.oppNameEl);
    pRight.appendChild(this.oppScoreEl);

    hud.appendChild(pLeft);
    hud.appendChild(tBox);
    hud.appendChild(pRight);
    this.card.appendChild(hud);

    var tBar = el('div', 'petbt-tbar');
    this.timerFillEl = el('div', 'petbt-tbar-fill');
    this.timerFillEl.style.width = '100%';
    tBar.appendChild(this.timerFillEl);
    this.card.appendChild(tBar);

    var bd = el('div', 'petbt-bd');
    var metaRow = el('div', '', (q.scope && q.scope.subj ? q.scope.subj + '・' : '') + (q.scope && q.scope.year ? q.scope.year + '年 ' : '') + (q.scope && q.scope.roundLabel ? q.scope.roundLabel : ''));
    metaRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:12px;color:#5a6982;font-weight:700';
    var quitBtn = el('button', 'petbt-ghost', '退出對戰');
    quitBtn.style.cssText = 'padding:4px 10px;font-size:12px;border-radius:8px';
    quitBtn.onclick = function () { closeAll(); };
    metaRow.appendChild(quitBtn);
    bd.appendChild(metaRow);

    bd.appendChild(el('div', 'petbt-qtext', q.text));

    var imgs = Array.isArray(q.images) && q.images.length ? q.images : (q.image ? [q.image] : []);
    if (imgs.length) {
      var imgWrap = el('div', 'petbt-qimgs');
      imgs.forEach(function (src) {
        var u = resolveImg(src);
        if (!u) return;
        var im = document.createElement('img');
        im.src = u;
        im.alt = '題目圖片';
        imgWrap.appendChild(im);
      });
      bd.appendChild(imgWrap);
    }

    var optsWrap = el('div', 'petbt-opts no-hover');
    var unlockHover = function (e) {
      if (e && e.pointerType === 'touch') return;
      if (optsWrap.className.indexOf('no-hover') >= 0) {
        optsWrap.className = 'petbt-opts';
      }
    };
    optsWrap.addEventListener('pointermove', unlockHover);
    optsWrap.addEventListener('mousemove', unlockHover);
    var optBtns = {};
    ['A', 'B', 'C', 'D'].forEach(function (k) {
      if (!q.options || q.options[k] == null) return;
      var b = el('button', 'petbt-opt');
      b.type = 'button';
      b.setAttribute('data-battle-opt', k);
      b.appendChild(el('span', 'petbt-opt-k', k));
      var tx = el('span', '', String(q.options[k]));
      b.appendChild(tx);
      b.onclick = function () {
        if (typeof b.blur === 'function') b.blur();
        self.submitAnswer(k, q, optBtns);
      };
      optBtns[k] = b;
      optsWrap.appendChild(b);
    });
    bd.appendChild(optsWrap);
    this.card.appendChild(bd);
    bd.scrollTop = 0;

    // Start per-question countdown timer!
    this.startQuestionTimer(q, optBtns);
  };

  BattleSession.prototype.startQuestionTimer = function (q, optBtns) {
    var self = this;
    if (this.qTimerIv) { clearInterval(this.qTimerIv); this.qTimerIv = 0; }
    var totalMs = this.secPerQ * 1000;
    this.qDeadline = Date.now() + totalMs;

    function tick() {
      if (self.disposed || self.locked) {
        if (self.qTimerIv) { clearInterval(self.qTimerIv); self.qTimerIv = 0; }
        return;
      }
      var leftMs = Math.max(0, self.qDeadline - Date.now());
      var leftSec = Math.ceil(leftMs / 1000);
      if (self.timerEl) {
        self.timerEl.textContent = leftSec + 's';
        self.timerEl.className = 'petbt-timer-num' + (leftSec <= 3 ? ' urg' : (leftSec <= 5 ? ' warn' : ''));
      }
      if (self.timerFillEl) {
        self.timerFillEl.style.width = ((leftMs / totalMs) * 100).toFixed(1) + '%';
      }
      if (leftMs <= 0) {
        clearInterval(self.qTimerIv);
        self.qTimerIv = 0;
        self.onTimeout(q, optBtns);
      }
    }

    this.qTimerIv = setInterval(tick, 100);
  };

  BattleSession.prototype.advanceAiForQuestion = function () {
    if (!this.isAi || !this.aiPlan) return;
    var globalIdx = this.curRound * this.qPerRound + this.curQIdx;
    var pt = this.aiPlan[globalIdx] ? 1 : 0;
    this.oppScore += pt;
    this.oppRoundScores[this.curRound] += pt;
    if (this.oppScoreEl) this.oppScoreEl.textContent = String(this.oppScore);
  };

  function buildAnswerRecord(round, qIdxInRound, q, ans, correct, timeout) {
    var imgs = Array.isArray(q.images) && q.images.length ? q.images.slice() : (q.image ? [q.image] : []);
    return {
      round: round,
      qIdx: qIdxInRound,
      qid: q.id,
      text: String(q.text || ''),
      options: q.options || {},
      images: imgs,
      answerSet: Array.isArray(q.answerSet) ? q.answerSet.slice() : [],
      scope: q.scope || {},
      ans: ans || '',
      correct: !!correct,
      timeout: !!timeout
    };
  }

  BattleSession.prototype.onTimeout = function (q, optBtns) {
    if (this.locked || this.disposed) return;
    this.locked = true;
    this.myAnswers.push(buildAnswerRecord(this.curRound + 1, this.curQIdx + 1, q, '', false, true));
    this.advanceAiForQuestion();
    this.syncMyProgress();
    // 時間到自動跳轉下一題！
    this.curQIdx++;
    this.renderQuestion();
  };

  BattleSession.prototype.submitAnswer = function (choice, q, optBtns) {
    if (this.locked || this.disposed) return;
    var self = this;
    this.locked = true;
    if (this.qTimerIv) { clearInterval(this.qTimerIv); this.qTimerIv = 0; }
    var ansSet = q.answerSet || [];
    var isOk = ansSet.indexOf('ALL') >= 0 || ansSet.indexOf(String(choice).toUpperCase()) >= 0;
    if (isOk) {
      this.myScore++;
      this.myRoundScores[this.curRound]++;
      if (this.myScoreEl) this.myScoreEl.textContent = String(this.myScore);
    }
    this.myAnswers.push(buildAnswerRecord(this.curRound + 1, this.curQIdx + 1, q, choice, isOk, false));
    this.advanceAiForQuestion();
    this.syncMyProgress();

    // Visual highlight feedback
    Object.keys(optBtns || {}).forEach(function (k) {
      var b = optBtns[k];
      b.disabled = true;
      if (ansSet.indexOf(k) >= 0 || ansSet.indexOf('ALL') >= 0) b.className = 'petbt-opt ok';
      else if (k === choice && !isOk) b.className = 'petbt-opt bad';
    });

    this.nextTimer = setTimeout(function () {
      self.nextTimer = 0;
      if (self.disposed) return;
      self.curQIdx++;
      self.renderQuestion();
    }, this.feedbackMs);
  };

  BattleSession.prototype.finishBattle = function () {
    if (this.disposed) return;
    if (this.qTimerIv) { clearInterval(this.qTimerIv); this.qTimerIv = 0; }
    this.myDone = true;
    if (this.isAi) this.oppDone = true;
    this.syncMyProgress();

    if (this.oppDone) {
      this.renderSettlement();
    } else {
      this.renderWaitingOpponent();
    }
  };

  BattleSession.prototype.renderWaitingOpponent = function () {
    var self = this;
    if (!this.card) return;
    this.card.innerHTML = '';
    var hd = el('div', 'petbt-hd');
    hd.appendChild(el('b', '', '等待對手完成作答'));
    var x = el('button', 'petbt-x', '✕'); x.onclick = closeAll; hd.appendChild(x);
    this.card.appendChild(hd);
    var bd = el('div', 'petbt-bd');
    bd.style.textAlign = 'center';
    bd.appendChild(el('div', '', '你已完成所有題目！目前得分：' + this.myScore + ' / ' + (this.rounds * this.qPerRound)));
    bd.appendChild(el('div', '', '正在等待 ' + this.oppName + ' 完成作答，完成後將自動公布贏家…'));
    var settleNow = el('button', 'petbt-ghost', '先依目前分數結算');
    settleNow.onclick = function () { self.oppDone = true; self.renderSettlement(); };
    bd.appendChild(settleNow);
    this.card.appendChild(bd);
  };

  BattleSession.prototype.renderSettlement = function () {
    if (this.disposed || !this.card) return;
    this.settled = true;
    var totalQ = this.rounds * this.qPerRound;
    var result = this.myScore > this.oppScore ? 'win' : (this.myScore < this.oppScore ? 'lose' : 'draw');
    var winnerName = result === 'win' ? this.myName : (result === 'lose' ? this.oppName : '平手');

    // 金幣對戰結算（雙方同時投入，贏家拿走對方金幣，平手退還）
    var coinDelta = 0;
    if (this.wager > 0 && this.wagerDeducted && !this.wagerSettled) {
      this.wagerSettled = true;
      if (result === 'win') {
        adjustCoins(this.wager * 2);
        coinDelta = this.wager;
      } else if (result === 'draw') {
        adjustCoins(this.wager);
        coinDelta = 0;
      } else {
        coinDelta = -this.wager;
      }
    }

    // 寫入對戰記錄
    var rec = {
      id: this.id + '_' + Date.now(),
      roomId: this.id,
      ts: Date.now(),
      myName: this.myName,
      oppName: this.oppName,
      oppCode: this.oppCode,
      isAi: this.isAi,
      myScore: this.myScore,
      oppScore: this.oppScore,
      totalQuestions: totalQ,
      myRoundScores: this.myRoundScores.slice(),
      oppRoundScores: this.oppRoundScores.slice(),
      rounds: this.rounds,
      qPerRound: this.qPerRound,
      secPerQ: this.secPerQ,
      wager: this.wager,
      coinDelta: coinDelta,
      subjects: this.subjects.slice(),
      years: this.years.slice(),
      result: result,
      winner: winnerName,
      reviewItems: this.myAnswers.slice()
    };
    saveRecord(rec);
    this.lastRecord = rec;
    this.renderSettlementCard(rec);
  };

  BattleSession.prototype.renderSettlementCard = function (rec) {
    if (this.disposed || !this.card || !rec) return;
    var self = this;
    var totalQ = rec.totalQuestions || (this.rounds * this.qPerRound);
    var result = rec.result;

    this.card.innerHTML = '';
    var hd = el('div', 'petbt-hd');
    hd.appendChild(el('b', '', '對戰成績結算'));
    var x = el('button', 'petbt-x', '✕'); x.onclick = closeAll; hd.appendChild(x);
    this.card.appendChild(hd);

    var bd = el('div', 'petbt-bd');
    var banner = el('div', 'petbt-win-banner' + (result === 'lose' ? ' lose' : (result === 'draw' ? ' draw' : '')));
    banner.setAttribute('data-battle-result', result);
    var big = el('div', '', result === 'win' ? '🏆 恭喜獲勝！贏家：' + this.myName : (result === 'lose' ? '💪 惜敗！贏家：' + this.oppName : '🤝 勢均力敵！平手！'));
    big.style.cssText = 'font-size:22px;font-weight:900';
    var sub = el('div', '', '共 ' + this.rounds + ' 輪・每輪 ' + this.qPerRound + ' 題・每題 ' + this.secPerQ + ' 秒');
    sub.style.cssText = 'font-size:13px;opacity:.85;margin-top:4px';
    banner.appendChild(big); banner.appendChild(sub);
    if (rec.wager > 0) {
      var coinMsg = result === 'win'
        ? '贏得對手 ' + rec.wager + ' 金幣！（共領回 ' + (rec.wager * 2) + ' 金幣）'
        : (result === 'draw' ? '平手退還投入的 ' + rec.wager + ' 金幣' : '對方贏走了你投入的 ' + rec.wager + ' 金幣');
      var cEl = el('div', '', coinMsg);
      cEl.setAttribute('data-battle-wager-result', String(rec.coinDelta));
      cEl.style.cssText = 'margin-top:8px;display:inline-block;padding:4px 12px;border-radius:999px;background:rgba(255,255,255,.72);font-size:13px;font-weight:800';
      banner.appendChild(cEl);
    }
    bd.appendChild(banner);

    var vs = el('div', 'petbt-vs-grid');
    var c1 = el('div'); c1.style.textAlign = 'center';
    c1.appendChild(el('div', '', this.myName + '（你）'));
    var s1 = el('div', '', this.myScore + ' / ' + totalQ);
    s1.style.cssText = 'font-size:28px;font-weight:900;color:#e04868;margin-top:4px;font-variant-numeric:tabular-nums';
    c1.appendChild(s1);

    var mid = el('div', '', 'VS');
    mid.style.cssText = 'font-size:18px;font-weight:900;color:#8a97ad';

    var c2 = el('div'); c2.style.textAlign = 'center';
    c2.appendChild(el('div', '', this.oppName));
    var s2 = el('div', '', this.oppScore + ' / ' + totalQ);
    s2.style.cssText = 'font-size:28px;font-weight:900;color:#3d5a99;margin-top:4px;font-variant-numeric:tabular-nums';
    c2.appendChild(s2);
    vs.appendChild(c1); vs.appendChild(mid); vs.appendChild(c2);
    bd.appendChild(vs);

    // Per-round table
    var tbl = el('table', 'petbt-rtbl');
    var thead = document.createElement('thead');
    var hr = document.createElement('tr');
    ['輪次', this.myName, this.oppName].forEach(function (t) { var th = document.createElement('th'); th.textContent = t; hr.appendChild(th); });
    thead.appendChild(hr); tbl.appendChild(thead);
    var tbody = document.createElement('tbody');
    for (var ri = 0; ri < this.rounds; ri++) {
      var tr = document.createElement('tr');
      var td0 = document.createElement('td'); td0.textContent = 'Round ' + (ri + 1);
      var td1 = document.createElement('td'); td1.textContent = this.myRoundScores[ri] + ' / ' + this.qPerRound; td1.style.fontWeight = '800';
      var td2 = document.createElement('td'); td2.textContent = this.oppRoundScores[ri] + ' / ' + this.qPerRound; td2.style.fontWeight = '800';
      tr.appendChild(td0); tr.appendChild(td1); tr.appendChild(td2);
      tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);
    bd.appendChild(tbl);

    var actRow = el('div');
    actRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
    var revBtn = el('button', 'petbt-ghost', '回顧答題紀錄');
    revBtn.setAttribute('data-battle-review', '1');
    revBtn.style.padding = '12px 14px';
    revBtn.style.fontSize = '15px';
    revBtn.onclick = function () {
      openReview(rec, {
        backLabel: '返回結算',
        onBack: function () {
          if (activeOverlay && self.card && !self.disposed) {
            self.renderSettlementCard(rec);
          } else {
            openHub();
          }
        }
      });
    };
    var doneBtn = el('button', 'petbt-cta', '完成並查看對戰記錄');
    doneBtn.style.padding = '12px 14px';
    doneBtn.style.fontSize = '15px';
    doneBtn.onclick = function () { openHub(); };
    actRow.appendChild(revBtn);
    actRow.appendChild(doneBtn);
    bd.appendChild(actRow);
    this.card.appendChild(bd);
  };

  /* ---------- 對戰回顧轉換至隨機測驗回顧畫面 ---------- */
  function buildRandomQuizReviewRecord(rec, targetItems) {
    var list = (Array.isArray(targetItems) && targetItems.length)
      ? targetItems
      : ((rec && Array.isArray(rec.reviewItems)) ? rec.reviewItems : []);
    var okCnt = 0;
    var questions = list.map(function (it) {
      if (it && it.correct) okCnt++;
      var ansSet = Array.isArray(it && it.answerSet) ? it.answerSet : [];
      var imgs = Array.isArray(it && it.images) ? it.images.slice() : ((it && it.image) ? [it.image] : []);
      var qid = (it && it.qid != null) ? it.qid : ((it && it.id != null) ? it.id : '');
      return {
        subj: (it && it.scope && it.scope.subj) || '',
        year: String((it && it.scope && it.scope.year) || ''),
        roundLabel: (it && it.scope && it.scope.roundLabel) || '第一次',
        id: qid,
        userAns: String((it && it.ans) || '').trim().toUpperCase(),
        correctAns: ansSet.join('/'),
        fallback: {
          id: qid,
          text: String((it && it.text) || ''),
          options: (it && it.options) || {},
          image: imgs[0] || null,
          images: imgs,
          explanation: String((it && it.explanation) || '')
        }
      };
    });
    return {
      ts: (rec && rec.ts) ? new Date(rec.ts).toLocaleString() : new Date().toLocaleString(),
      count: questions.length,
      correctCount: okCnt,
      questions: questions
    };
  }

  function openInRandomQuizReview(rec, targetItems) {
    var rqRec = buildRandomQuizReviewRecord(rec, targetItems);
    if (!rqRec.questions.length) {
      toast('這筆對戰記錄沒有可帶入的題目資料');
      return Promise.resolve(false);
    }
    closeAll();
    if (root.PetUI && typeof root.PetUI.close === 'function') {
      try { root.PetUI.close(); } catch (e) {}
    }
    if (typeof root.openRandomQuizFromRecord === 'function') {
      return Promise.resolve(root.openRandomQuizFromRecord(rqRec)).then(function () { return true; });
    }
    if (typeof root.openRandomQuizOverlay === 'function') {
      var qs = rqRec.questions.map(function (q) {
        return {
          id: q.id,
          text: q.fallback.text,
          options: q.fallback.options,
          image: q.fallback.image,
          images: q.fallback.images,
          explanation: q.fallback.explanation,
          answerSet: q.correctAns ? q.correctAns.split(/[\/,]/).map(function (s) { return s.trim(); }).filter(Boolean) : [],
          scope: { subj: q.subj, year: q.year, roundLabel: q.roundLabel }
        };
      });
      var initialUser = rqRec.questions.map(function (q) { return q.userAns; });
      root.openRandomQuizOverlay(qs, { startInReviewMode: true, initialUser: initialUser });
      return Promise.resolve(true);
    }
    toast('找不到隨機測驗回顧模組');
    return Promise.resolve(false);
  }

  /* ---------- 對戰後答題紀錄回顧頁面 ---------- */
  function openReview(rec, opts) {
    opts = opts || {};
    injectStyle();
    var items = (rec && Array.isArray(rec.reviewItems)) ? rec.reviewItems : [];
    var filterMode = 'all'; // 'all' | 'wrong'

    var mk = activeOverlay;
    var card = mk ? mk.firstChild : null;
    if (!mk || !card) {
      closeAll();
      mk = el('div', 'petbt-mask');
      mk.id = 'petBattleReviewModal';
      card = el('div', 'petbt-card');
      mk.appendChild(card);
      mk.addEventListener('click', function (e) { if (e.target === mk) closeAll(); });
      document.body.appendChild(mk);
      activeOverlay = mk;
    }

    function renderReview() {
      card.innerHTML = '';
      var hd = el('div', 'petbt-hd');
      var leftWrap = el('div');
      leftWrap.style.cssText = 'display:flex;align-items:center;gap:8px;min-width:0;flex:1';
      if (typeof opts.onBack === 'function') {
        var backBtn = el('button', 'petbt-ghost', opts.backLabel || '返回');
        backBtn.setAttribute('data-battle-review-back', '1');
        backBtn.style.cssText = 'padding:5px 10px;font-size:13px;border-radius:10px;background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.28);flex-shrink:0';
        backBtn.onclick = function () { opts.onBack(); };
        leftWrap.appendChild(backBtn);
      }
      var titleB = el('b', '', '答題紀錄回顧');
      titleB.style.cssText = 'font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      leftWrap.appendChild(titleB);
      hd.appendChild(leftWrap);

      var rightWrap = el('div');
      rightWrap.style.cssText = 'display:flex;align-items:center;gap:8px;flex-shrink:0';
      if (items.length) {
        var swBtn = el('button', '', '切換為隨機測驗回顧');
        swBtn.type = 'button';
        swBtn.setAttribute('data-battle-switch-rq-review', '1');
        swBtn.style.cssText = 'border:1px solid rgba(255,210,77,.65);background:linear-gradient(135deg,#ff8040,#e04868);color:#fff;border-radius:999px;padding:6px 12px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;font-family:inherit;box-shadow:0 3px 10px rgba(0,0,0,.22)';
        swBtn.onclick = function () {
          var target = (filterMode === 'wrong')
            ? items.filter(function (it) { return !it.correct; })
            : items;
          openInRandomQuizReview(rec, target.length ? target : items);
        };
        rightWrap.appendChild(swBtn);
      }
      var x = el('button', 'petbt-x', '✕');
      x.setAttribute('aria-label', '關閉答題紀錄回顧');
      x.onclick = closeAll;
      rightWrap.appendChild(x);
      hd.appendChild(rightWrap);
      card.appendChild(hd);

      var bd = el('div', 'petbt-bd');
      bd.setAttribute('data-battle-review-body', '1');
      var okCnt = 0, wrongCnt = 0, toCnt = 0;
      items.forEach(function (it) {
        if (it.correct) okCnt++;
        else if (it.timeout) toCnt++;
        else wrongCnt++;
      });

      var sumBox = el('div');
      sumBox.style.cssText = 'background:#fff;border:1px solid #dbe4f0;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:8px';
      var sumTitle = el('div', '', 'VS ' + ((rec && rec.oppName) || '對手') + '（' + ((rec && rec.myScore) || 0) + ' : ' + ((rec && rec.oppScore) || 0) + '）');
      sumTitle.style.cssText = 'font-size:15px;font-weight:800;color:#1b2436';
      var sumMeta = el('div', '', '共 ' + items.length + ' 題・答對 ' + okCnt + '・答錯 ' + wrongCnt + '・逾時 ' + toCnt);
      sumMeta.style.cssText = 'font-size:13px;color:#5a6982;font-weight:600';
      sumBox.appendChild(sumTitle);
      sumBox.appendChild(sumMeta);

      var filterRow = el('div', 'petbt-chips');
      var fAll = el('button', 'petbt-chip' + (filterMode === 'all' ? ' on' : ''), '全部 (' + items.length + ')');
      fAll.setAttribute('data-battle-review-filter', 'all');
      fAll.onclick = function () { filterMode = 'all'; renderReview(); };
      var errTotal = wrongCnt + toCnt;
      var fWrong = el('button', 'petbt-chip' + (filterMode === 'wrong' ? ' on' : ''), '錯題／逾時 (' + errTotal + ')');
      fWrong.setAttribute('data-battle-review-filter', 'wrong');
      fWrong.onclick = function () { filterMode = 'wrong'; renderReview(); };
      filterRow.appendChild(fAll);
      filterRow.appendChild(fWrong);
      sumBox.appendChild(filterRow);
      bd.appendChild(sumBox);

      var shown = filterMode === 'wrong' ? items.filter(function (it) { return !it.correct; }) : items;
      if (!shown.length) {
        var emp = el('div', '', items.length ? '這一場全部答對，沒有錯題！' : '這筆對戰記錄沒有保存題目明細');
        emp.style.cssText = 'text-align:center;color:#62738f;font-size:14px;padding:24px 12px;background:#fff;border:1px solid #dbe4f0;border-radius:14px';
        bd.appendChild(emp);
      } else {
        shown.forEach(function (it, idx) {
          var qCard = el('div', 'petbt-rev-card');
          qCard.setAttribute('data-battle-review-item', String(idx));

          var rHd = el('div', 'petbt-rev-hd');
          var scopeTxt = (it.scope && it.scope.subj ? it.scope.subj + '・' : '') + (it.scope && it.scope.year ? it.scope.year + '年 ' : '') + (it.scope && it.scope.roundLabel ? it.scope.roundLabel : '');
          var leftLbl = 'Round ' + (it.round || 1) + '・第 ' + (it.qIdx || (idx + 1)) + ' 題' + (scopeTxt ? '｜' + scopeTxt : '');
          rHd.appendChild(el('span', '', leftLbl));
          var pillCls = it.correct ? 'ok' : (it.timeout ? 'to' : 'bad');
          var pillTxt = it.correct ? '答對' : (it.timeout ? '逾時未答' : '答錯');
          rHd.appendChild(el('span', 'petbt-rev-pill ' + pillCls, pillTxt));
          qCard.appendChild(rHd);

          var qt = el('div', 'petbt-qtext', it.text || '');
          qt.style.fontSize = '14px';
          qCard.appendChild(qt);

          if (Array.isArray(it.images) && it.images.length) {
            var imgWrap = el('div', 'petbt-qimgs');
            it.images.forEach(function (src) {
              var u = resolveImg(src);
              if (!u) return;
              var im = document.createElement('img');
              im.src = u;
              im.alt = '題目圖片';
              imgWrap.appendChild(im);
            });
            qCard.appendChild(imgWrap);
          }

          var ansSet = Array.isArray(it.answerSet) ? it.answerSet : [];
          var optsBox = el('div');
          optsBox.style.cssText = 'display:flex;flex-direction:column;gap:6px';
          ['A', 'B', 'C', 'D'].forEach(function (k) {
            if (!it.options || it.options[k] == null) return;
            var isAns = ansSet.indexOf(k) >= 0 || ansSet.indexOf('ALL') >= 0;
            var isMine = String(it.ans || '').toUpperCase() === k;
            var cls = 'petbt-rev-opt' + (isAns ? ' ok' : (isMine && !isAns ? ' bad' : ''));
            var row = el('div', cls);
            var tag = '';
            if (isMine && isAns) tag = ' ✓ 你的作答（正解）';
            else if (isAns) tag = ' ✓ 正解';
            else if (isMine) tag = ' ✗ 你的作答';
            row.appendChild(el('span', '', k + '. ' + String(it.options[k]) + tag));
            optsBox.appendChild(row);
          });
          qCard.appendChild(optsBox);

          var foot = el('div', '', it.timeout
            ? '逾時未作答・正確答案：' + (ansSet.join(' / ') || '—')
            : '你的作答：' + (it.ans || '—') + '・正確答案：' + (ansSet.join(' / ') || '—'));
          foot.style.cssText = 'font-size:12px;color:#5a6982;font-weight:700';
          qCard.appendChild(foot);

          bd.appendChild(qCard);
        });
      }

      card.appendChild(bd);
      bd.scrollTop = 0;
    }

    renderReview();
    return mk;
  }

  function confirmAction(title, msg, okLabel) {
    if (typeof root.PetAsk === 'function') {
      return Promise.resolve(root.PetAsk(title, msg, okLabel || '刪除', true));
    }
    if (typeof root.confirm === 'function') {
      return Promise.resolve(!!root.confirm(title + '\n' + msg));
    }
    return Promise.resolve(true);
  }

  /* ---------- 測驗對戰主頁（入口點進來的頁面：發起對戰 / 房號加入 / 對戰記錄） ---------- */
  function openHub() {
    injectStyle();
    closeAll();

    var mk = el('div', 'petbt-mask');
    mk.id = 'petBattleHubModal';
    var card = el('div', 'petbt-card');
    mk.appendChild(card);
    mk.addEventListener('click', function (e) { if (e.target === mk) closeAll(); });
    activeOverlay = mk;

    function renderHub() {
      var recs = getRecords();
      var st = getStats();
      card.innerHTML = '';

      var hd = el('div', 'petbt-hd');
      hd.appendChild(el('b', '', '測驗對戰'));
      var x = el('button', 'petbt-x', '✕');
      x.setAttribute('aria-label', '關閉測驗對戰');
      x.onclick = closeAll;
      hd.appendChild(x);
      card.appendChild(hd);

      var bd = el('div', 'petbt-bd');
      var sumBox = el('div');
      sumBox.style.cssText = 'background:#fff;border:1px solid #dbe4f0;border-radius:14px;padding:12px 14px;display:flex;flex-direction:column;gap:10px';
      var sumRow = el('div');
      var sumTitle = el('b', '', '戰績統計');
      sumTitle.style.cssText = 'font-size:15px;display:block;color:#1b2436';
      var sumSub = el('div', '', '總計 ' + st.total + ' 場・' + st.wins + ' 勝 ' + st.losses + ' 敗 ' + st.draws + ' 平');
      sumSub.style.cssText = 'font-size:13px;color:#5a6982;margin-top:2px';
      sumRow.appendChild(sumTitle);
      sumRow.appendChild(sumSub);
      sumBox.appendChild(sumRow);

      var actGrid = el('div');
      actGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px';
      var startBtn = el('button', 'petbt-cta', '發起對戰');
      startBtn.setAttribute('data-open-battle', '1');
      startBtn.style.padding = '11px 14px';
      startBtn.style.fontSize = '15px';
      startBtn.onclick = function () { openCreate(); };
      var joinBtn = el('button', 'petbt-ghost', '房號加入');
      joinBtn.setAttribute('data-join-battle', '1');
      joinBtn.style.padding = '11px 14px';
      joinBtn.style.fontSize = '15px';
      joinBtn.onclick = function () { openJoin(); };
      actGrid.appendChild(startBtn);
      actGrid.appendChild(joinBtn);
      sumBox.appendChild(actGrid);
      bd.appendChild(sumBox);

      var recLbl = el('div', 'petbt-lbl');
      recLbl.style.marginBottom = '0';
      recLbl.appendChild(el('span', '', '對戰記錄'));
      if (recs.length) {
        var clearBtn = el('button', 'petbt-del-btn', '清除全部');
        clearBtn.setAttribute('data-battle-clear-all', '1');
        clearBtn.onclick = function () {
          confirmAction('清除全部對戰記錄？', '所有對戰紀錄與戰績統計都會移除，無法復原。', '全部清除').then(function (ok) {
            if (!ok) return;
            clearRecords();
            toast('已清除全部對戰記錄');
            if (activeOverlay === mk) renderHub();
          });
        };
        recLbl.appendChild(clearBtn);
      }
      bd.appendChild(recLbl);

      if (!recs.length) {
        var emp = el('div', '', '還沒有對戰記錄');
        emp.style.cssText = 'text-align:center;color:#62738f;font-size:14px;padding:24px 12px;background:#fff;border:1px solid #dbe4f0;border-radius:14px';
        bd.appendChild(emp);
      } else {
        var listWrap = el('div');
        listWrap.style.cssText = 'display:flex;flex-direction:column;gap:8px';
        recs.slice(0, 30).forEach(function (r, rIdx) {
          var badgeBg = r.result === 'win' ? '#e7f9ee' : (r.result === 'lose' ? '#fdecec' : '#f1ebff');
          var badgeFg = r.result === 'win' ? '#137333' : (r.result === 'lose' ? '#c5221f' : '#5e35b1');
          var badgeTxt = r.result === 'win' ? '勝' : (r.result === 'lose' ? '敗' : '平');
          var dt = r.ts ? new Date(r.ts) : null;
          var dtTxt = dt ? ((dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0')) : '';
          var rdTxt = Array.isArray(r.myRoundScores) && r.myRoundScores.length
            ? r.myRoundScores.map(function (sc, idx) { return 'R' + (idx + 1) + ' ' + sc + ':' + ((r.oppRoundScores && r.oppRoundScores[idx]) || 0); }).join('・')
            : '';
          var item = el('div', 'petbt-rec-item');
          var bdg = el('span', '', badgeTxt);
          bdg.style.cssText = 'flex:none;width:30px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:13px;background:' + badgeBg + ';color:' + badgeFg;
          var info = el('div');
          info.style.cssText = 'flex:1;min-width:0';
          var topLine = el('div', '', 'VS ' + (r.oppName || '對手') + '  (' + r.myScore + ' : ' + r.oppScore + ')');
          topLine.style.cssText = 'font-size:14px;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
          var wagerTxt = r.wager > 0 ? ('・' + (r.result === 'win' ? '+' + r.wager + '金幣' : (r.result === 'lose' ? '-' + r.wager + '金幣' : '退還' + r.wager + '金幣'))) : '';
          var subLine = el('div', '', (r.rounds || 1) + '輪・每題' + (r.secPerQ || 20) + '秒' + wagerTxt + (rdTxt ? '・' + rdTxt : '') + (dtTxt ? '・' + dtTxt : ''));
          subLine.style.cssText = 'font-size:11px;color:#5a6982;margin-top:2px';
          info.appendChild(topLine);
          info.appendChild(subLine);

          var delBtn = el('button', 'petbt-del-btn', '刪除');
          delBtn.setAttribute('data-battle-del-rec', r.id || String(rIdx));
          delBtn.onclick = function () {
            confirmAction('刪除對戰記錄？', '確定要刪除與「' + (r.oppName || '對手') + '」的這筆對戰記錄嗎？', '刪除').then(function (ok) {
              if (!ok) return;
              if (deleteRecord(r.id || rIdx)) {
                toast('已刪除對戰記錄');
                if (activeOverlay === mk) renderHub();
              }
            });
          };

          item.appendChild(bdg);
          item.appendChild(info);
          if (Array.isArray(r.reviewItems) && r.reviewItems.length) {
            var revItemBtn = el('button', 'petbt-rev-btn', '回顧');
            revItemBtn.setAttribute('data-battle-hub-review', r.id || String(rIdx));
            revItemBtn.onclick = function () {
              openReview(r, { backLabel: '返回列表', onBack: function () { openHub(); } });
            };
            item.appendChild(revItemBtn);
          }
          item.appendChild(delBtn);
          listWrap.appendChild(item);
        });
        bd.appendChild(listWrap);
      }

      card.appendChild(bd);
    }

    renderHub();
    document.body.appendChild(mk);
    return mk;
  }

  /* ---------- 建立對戰 / 挑戰設定介面 ---------- */
  function openCreate(opts) {
    opts = opts || {};
    injectStyle();
    closeAll();

    var subjects = getAvailableSubjects();
    var years = getAvailableYears();
    var selSubjects = new Set(subjects.slice()); // 預設全部科目
    var selYears = new Set([years[0] || '115']);  // 預設最新年度 115
    var qPerRound = 5;
    var secPerQ = 20;
    var rounds = 1;
    var wager = normalizeWager(opts.wager);
    var oppMode = opts.targetCode ? 'pvp' : 'pvp'; // 'pvp' | 'ai'
    var targetCode = opts.targetCode || '';
    var targetName = opts.targetName || '';

    var mk = el('div', 'petbt-mask');
    mk.id = 'petBattleCreateModal';
    var card = el('div', 'petbt-card');
    mk.appendChild(card);
    mk.addEventListener('click', function (e) { if (e.target === mk) closeAll(); });
    activeOverlay = mk;

    function renderForm() {
      card.innerHTML = '';
      var hd = el('div', 'petbt-hd');
      hd.appendChild(el('b', '', '發起隨機測驗對戰'));
      var x = el('button', 'petbt-x', '✕'); x.onclick = closeAll; hd.appendChild(x);
      card.appendChild(hd);

      var bd = el('div', 'petbt-bd');

      // 1. 對戰對象
      var modeSec = el('div');
      modeSec.appendChild(el('div', 'petbt-lbl', '對戰模式'));
      var modeRow = el('div', 'petbt-chips');
      [
        ['pvp', targetName ? '挑戰 ' + targetName + '（連線對戰）' : '建立對戰房（連線 PvP）'],
        ['ai', 'AI 練習對手（立即開戰）']
      ].forEach(function (it) {
        var b = el('button', 'petbt-chip' + (oppMode === it[0] ? ' on' : ''), it[1]);
        b.setAttribute('data-battle-mode', it[0]);
        b.onclick = function () { oppMode = it[0]; renderForm(); };
        modeRow.appendChild(b);
      });
      modeSec.appendChild(modeRow);
      // Optional friend quick-pick when in PvP mode
      var s = S();
      if (oppMode === 'pvp' && s && Array.isArray(s.friends) && s.friends.length) {
        var fRow = el('div', 'petbt-chips');
        fRow.style.marginTop = '8px';
        var anyBtn = el('button', 'petbt-chip' + (!targetCode ? ' on' : ''), '公開房號（任何人可加入）');
        anyBtn.onclick = function () { targetCode = ''; targetName = ''; renderForm(); };
        fRow.appendChild(anyBtn);
        s.friends.forEach(function (f) {
          var fb = el('button', 'petbt-chip' + (targetCode === f.code ? ' on' : ''), '邀請 ' + f.name);
          fb.onclick = function () { targetCode = f.code; targetName = f.name; renderForm(); };
          fRow.appendChild(fb);
        });
        modeSec.appendChild(fRow);
      }
      bd.appendChild(modeSec);

      // 2. 科目選擇
      var sSec = el('div');
      var sLbl = el('div', 'petbt-lbl');
      sLbl.appendChild(el('span', '', '選擇科目（已選 ' + selSubjects.size + ' 科）'));
      var sAll = el('button', 'petbt-ghost', selSubjects.size === subjects.length ? '只選第一科' : '全選科目');
      sAll.style.cssText = 'padding:3px 9px;font-size:12px;border-radius:8px';
      sAll.onclick = function () {
        if (selSubjects.size === subjects.length) selSubjects = new Set([subjects[0]]);
        else selSubjects = new Set(subjects.slice());
        renderForm();
      };
      sLbl.appendChild(sAll);
      sSec.appendChild(sLbl);
      var sChips = el('div', 'petbt-chips');
      subjects.forEach(function (subj) {
        var b = el('button', 'petbt-chip' + (selSubjects.has(subj) ? ' on' : ''), subj.replace(/^獸醫/, ''));
        b.setAttribute('data-battle-subj', subj);
        b.onclick = function () {
          if (selSubjects.has(subj)) { if (selSubjects.size > 1) selSubjects.delete(subj); }
          else selSubjects.add(subj);
          renderForm();
        };
        sChips.appendChild(b);
      });
      sSec.appendChild(sChips);
      bd.appendChild(sSec);

      // 3. 年度選擇（含 115 年）
      var ySec = el('div');
      var yLbl = el('div', 'petbt-lbl');
      yLbl.appendChild(el('span', '', '選擇年度（已選 ' + selYears.size + ' 年）'));
      var yAct = el('div', 'petbt-chips');
      var y3 = el('button', 'petbt-ghost', '近三年');
      y3.style.cssText = 'padding:3px 9px;font-size:12px;border-radius:8px';
      y3.onclick = function () { selYears = new Set(years.slice(0, 3)); renderForm(); };
      var yAll = el('button', 'petbt-ghost', '全部年份');
      yAll.style.cssText = 'padding:3px 9px;font-size:12px;border-radius:8px';
      yAll.onclick = function () { selYears = new Set(years.slice()); renderForm(); };
      yAct.appendChild(y3); yAct.appendChild(yAll);
      yLbl.appendChild(yAct);
      ySec.appendChild(yLbl);
      var yChips = el('div', 'petbt-chips');
      years.forEach(function (yr) {
        var b = el('button', 'petbt-chip' + (selYears.has(yr) ? ' on' : ''), yr + '年');
        b.setAttribute('data-battle-year', yr);
        b.onclick = function () {
          if (selYears.has(yr)) { if (selYears.size > 1) selYears.delete(yr); }
          else selYears.add(yr);
          renderForm();
        };
        yChips.appendChild(b);
      });
      ySec.appendChild(yChips);
      bd.appendChild(ySec);

      // 4. 每輪題數
      var qSec = el('div');
      qSec.appendChild(el('div', 'petbt-lbl', '每輪題數（共 ' + (qPerRound * rounds) + ' 題）'));
      var qChips = el('div', 'petbt-chips');
      [5, 10, 15, 20].forEach(function (cnt) {
        var b = el('button', 'petbt-chip' + (qPerRound === cnt ? ' on' : ''), cnt + ' 題');
        b.setAttribute('data-battle-qcount', String(cnt));
        b.onclick = function () { qPerRound = cnt; renderForm(); };
        qChips.appendChild(b);
      });
      qSec.appendChild(qChips);
      bd.appendChild(qSec);

      // 5. 每題答題秒數：10秒 / 20秒 / 30秒
      var tSec = el('div');
      tSec.appendChild(el('div', 'petbt-lbl', '每題答題秒數（時間到自動跳下一題）'));
      var tChips = el('div', 'petbt-chips');
      [10, 20, 30].forEach(function (sec) {
        var b = el('button', 'petbt-chip' + (secPerQ === sec ? ' on' : ''), sec + ' 秒');
        b.setAttribute('data-battle-sec', String(sec));
        b.onclick = function () { secPerQ = sec; renderForm(); };
        tChips.appendChild(b);
      });
      tSec.appendChild(tChips);
      bd.appendChild(tSec);

      // 6. 輪數：一輪 / 兩輪 / 三輪
      var rSec = el('div');
      rSec.appendChild(el('div', 'petbt-lbl', '對戰輪數（每輪前播放 2 秒 Round 動畫）'));
      var rChips = el('div', 'petbt-chips');
      [[1, '一輪'], [2, '兩輪'], [3, '三輪']].forEach(function (it) {
        var b = el('button', 'petbt-chip' + (rounds === it[0] ? ' on' : ''), it[1]);
        b.setAttribute('data-battle-rounds', String(it[0]));
        b.onclick = function () { rounds = it[0]; renderForm(); };
        rChips.appendChild(b);
      });
      rSec.appendChild(rChips);
      bd.appendChild(rSec);

      // 7. 投入金幣勾選（1 塊 / 3 塊 / 5 塊）：雙方同時投入，贏家拿走對方金幣
      var myCoins = getMyCoins();
      var wSec = el('div');
      wSec.setAttribute('data-battle-wager-sec', '1');
      wSec.appendChild(el('div', 'petbt-lbl', '投入金幣（持有 ' + myCoins + ' 金幣・雙方各投入，贏家拿走對方金幣）'));
      var wChips = el('div', 'petbt-chips');
      WAGER_OPTIONS.forEach(function (amt) {
        var checked = wager === amt;
        var b = el('button', 'petbt-chip' + (checked ? ' on' : ''), (checked ? '☑ ' : '☐ ') + amt + ' 塊');
        b.type = 'button';
        b.setAttribute('data-battle-wager', String(amt));
        b.setAttribute('aria-pressed', checked ? 'true' : 'false');
        if (myCoins < amt && !checked) b.style.opacity = '0.5';
        b.onclick = function () {
          if (wager === amt) {
            wager = 0;
          } else {
            if (getMyCoins() < amt) {
              toast('金幣不足，目前持有 ' + getMyCoins() + ' 金幣');
              return;
            }
            wager = amt;
          }
          renderForm();
        };
        wChips.appendChild(b);
      });
      wSec.appendChild(wChips);
      bd.appendChild(wSec);

      var goBtn = el('button', 'petbt-cta', (oppMode === 'ai' ? '開始對戰' : (targetName ? '向 ' + targetName + ' 發起挑戰' : '建立對戰房')) + (wager > 0 ? '（投入 ' + wager + ' 金幣）' : ''));
      goBtn.setAttribute('data-battle-start', '1');
      goBtn.onclick = function () {
        if (wager > 0 && getMyCoins() < wager) {
          toast('金幣不足，無法投入 ' + wager + ' 金幣');
          return;
        }
        goBtn.disabled = true;
        goBtn.textContent = '抽題準備中…';
        var subArr = Array.from(selSubjects);
        var yrArr = Array.from(selYears);
        var need = qPerRound * rounds;
        drawBattleQuestions(subArr, yrArr, need).then(function (qs) {
          if (!qs || qs.length < Math.min(need, 1)) {
            toast('所選科目年度找不到足夠題目，請擴大範圍');
            goBtn.disabled = false;
            renderForm();
            return;
          }
          // If fewer questions than need exist in narrow filter, cap qPerRound cleanly
          var actualPerRound = Math.max(1, Math.floor(qs.length / rounds));
          var finalQs = qs.slice(0, actualPerRound * rounds);
          var o = me();
          var roomId = genCode();
          if (oppMode === 'ai' || !db() || !o) {
            if (oppMode === 'pvp' && !db()) toast('目前離線，改為 AI 對戰模式');
            var sess = new BattleSession({
              id: roomId, isHost: true, isAi: true,
              subjects: subArr, years: yrArr, qPerRound: actualPerRound, secPerQ: secPerQ, rounds: rounds,
              wager: wager,
              questions: finalQs
            });
            activeMatch = sess;
            sess.start();
            return;
          }
          // Create online PvP battle room in petLobby/BT{roomId} (8-char [A-Z0-9]{8} + ts)
          createOnlineBattleRoom({
            roomId: roomId, subjects: subArr, years: yrArr,
            qPerRound: actualPerRound, secPerQ: secPerQ, rounds: rounds,
            wager: wager,
            questions: finalQs, targetCode: targetCode, targetName: targetName,
            waitSec: opts.waitSec
          });
        }).catch(function () {
          toast('抽題失敗，請稍後再試');
          goBtn.disabled = false;
          renderForm();
        });
      };
      bd.appendChild(goBtn);
      card.appendChild(bd);
    }

    renderForm();
    document.body.appendChild(mk);
    return mk;
  }

  function updateBattleRoomStatus(roomId, status) {
    var d = db(), o = me();
    if (!d || !roomId) return;
    var now = Date.now();
    var patch = { kind: 'battle_room', status: status, ts: now, updatedAt: now };
    if (o && o.friendCode) patch.statusBy = o.friendCode;
    try {
      d.collection(BATTLE_COL).doc(roomDocId(roomId)).set(patch, { merge: true }).catch(function () {});
    } catch (e) {}
  }

  function createOnlineBattleRoom(cfg) {
    var d = db(), o = me();
    if (!d || !o) return Promise.resolve(false);
    var now = Date.now();
    var players = {};
    players[o.friendCode] = { code: o.friendCode, name: o.name || '玩家', score: 0, roundScores: [], done: false, updatedAt: now };
    var roomDoc = {
      kind: 'battle_room',
      roomId: cfg.roomId,
      status: 'waiting',
      hostCode: o.friendCode,
      hostName: o.name || '玩家',
      targetCode: cfg.targetCode || '',
      targetName: cfg.targetName || '',
      subjects: cfg.subjects,
      years: cfg.years,
      qPerRound: cfg.qPerRound,
      secPerQ: cfg.secPerQ,
      rounds: cfg.rounds,
      wager: normalizeWager(cfg.wager),
      questions: cfg.questions,
      players: players,
      ts: now,
      createdAt: now,
      updatedAt: now
    };
    return d.collection(BATTLE_COL).doc(roomDocId(cfg.roomId)).set(roomDoc).then(function () {
      var invPromise = Promise.resolve(true);
      if (cfg.targetCode) {
        var invText = JSON.stringify({
          t: 'battle_inv',
          r: cfg.roomId,
          rd: cfg.rounds,
          q: cfg.qPerRound,
          s: cfg.secPerQ,
          w: normalizeWager(cfg.wager)
        });
        invPromise = d.collection(INV_COL).add({
          pair: invitePair(cfg.targetCode),
          from: o.friendCode,
          name: String(o.name || '玩家').slice(0, 20),
          text: invText,
          ts: Date.now()
        }).then(function () { return true; }, function (err) {
          if (typeof console !== 'undefined' && console.warn) console.warn('[PetBattle] send invite failed:', err);
          toast('邀請推播失敗，可請對手輸入房號 ' + cfg.roomId + ' 加入');
          return false;
        });
      }
      return invPromise.then(function () {
        showWaitingRoom(roomDoc, cfg.waitSec);
        return true;
      });
    }).catch(function (err) {
      if (typeof console !== 'undefined' && console.warn) console.warn('[PetBattle] createOnlineBattleRoom failed:', err);
      toast('建立線上對戰房失敗，可選擇跟 AI 機器人玩');
      showWaitingRoom(roomDoc, cfg.waitSec, true);
      return false;
    });
  }

  function showWaitingRoom(roomDoc, customWaitSec, offlineErr) {
    var d = db(), o = me();
    if (!activeOverlay) {
      injectStyle();
      var mk = el('div', 'petbt-mask');
      mk.id = 'petBattleWaitModal';
      var c0 = el('div', 'petbt-card');
      mk.appendChild(c0);
      document.body.appendChild(mk);
      activeOverlay = mk;
    }
    var card = activeOverlay.firstChild;
    var totalSec = (typeof customWaitSec === 'number' && customWaitSec > 0) ? customWaitSec : WAIT_TIMEOUT_SEC;
    var deadline = Date.now() + totalSec * 1000;
    var waitUnsub = null;
    var waitIv = 0;
    var finished = false;

    function stopWait(markStatus) {
      if (finished) return;
      finished = true;
      if (waitIv) { clearInterval(waitIv); waitIv = 0; }
      if (waitUnsub) { try { waitUnsub(); } catch (e) {} waitUnsub = null; }
      if (activeWaitCleanup === cleanupWait) activeWaitCleanup = null;
      if (markStatus && !offlineErr) updateBattleRoomStatus(roomDoc.roomId, markStatus);
    }
    function cleanupWait() {
      stopWait('cancelled');
    }
    activeWaitCleanup = cleanupWait;

    card.innerHTML = '';
    var hd = el('div', 'petbt-hd');
    hd.appendChild(el('b', '', '等待對手回應'));
    var x = el('button', 'petbt-x', '✕');
    x.onclick = function () { stopWait('cancelled'); closeAll(); toast('已取消等待'); };
    hd.appendChild(x);
    card.appendChild(hd);

    var bd = el('div', 'petbt-bd');
    bd.style.textAlign = 'center';

    var statusEl = el('div', '', offlineErr
      ? '無法連線建立對戰房，可直接跟 AI 機器人玩或取消'
      : (roomDoc.targetName ? '已邀請 ' + roomDoc.targetName + '，等待對方接受中…' : '等待對手加入對戰房…'));
    statusEl.setAttribute('data-battle-wait-status', '1');
    statusEl.style.cssText = 'font-size:14px;font-weight:700;color:#2b364d';
    bd.appendChild(statusEl);

    var secEl = el('div', 'petbt-wait-sec', offlineErr ? '—' : (totalSec + ' 秒'));
    secEl.setAttribute('data-battle-wait-timer', '1');
    bd.appendChild(secEl);

    var barWrap = el('div', 'petbt-wait-bar');
    var barFill = el('div', 'petbt-wait-fill');
    barFill.style.width = offlineErr ? '0%' : '100%';
    barWrap.appendChild(barFill);
    bd.appendChild(barWrap);

    if (!offlineErr) {
      var codeBox = el('div', '', roomDoc.roomId);
      codeBox.style.cssText = 'font-size:28px;font-weight:950;letter-spacing:6px;font-family:ui-monospace,Menlo,monospace;background:#f0f4fb;color:#24153d;padding:12px;border-radius:14px;border:2px dashed #a284df';
      bd.appendChild(codeBox);

      var cpBtn = el('button', 'petbt-ghost', '複製房號');
      cpBtn.style.padding = '8px 14px';
      cpBtn.onclick = function () {
        try { navigator.clipboard.writeText(roomDoc.roomId); toast('已複製房號 ' + roomDoc.roomId); } catch (e) { toast('房號：' + roomDoc.roomId); }
      };
      bd.appendChild(cpBtn);
    }

    var roomWager = normalizeWager(roomDoc.wager);
    var metaEl = el('div', '', roomDoc.rounds + ' 輪・每輪 ' + roomDoc.qPerRound + ' 題・每題 ' + roomDoc.secPerQ + ' 秒' + (roomWager > 0 ? '・雙方各投入 ' + roomWager + ' 金幣' : ''));
    metaEl.style.cssText = 'font-size:13px;color:#5a6982;font-weight:600';
    bd.appendChild(metaEl);

    var acts = el('div', 'petbt-wait-acts');
    var cancelBtn = el('button', 'petbt-ghost', '取消等待');
    cancelBtn.setAttribute('data-battle-wait-cancel', '1');
    cancelBtn.onclick = function () {
      stopWait('cancelled');
      closeAll();
      toast('已取消等待');
    };
    var aiFallbackBtn = el('button', 'petbt-cta', '跟 AI 機器人玩');
    aiFallbackBtn.setAttribute('data-battle-wait-ai', '1');
    aiFallbackBtn.style.fontSize = '15px';
    aiFallbackBtn.style.padding = '11px 14px';
    aiFallbackBtn.onclick = function () {
      stopWait('cancelled');
      var sess = new BattleSession({
        id: roomDoc.roomId, isHost: true, isAi: true,
        subjects: roomDoc.subjects, years: roomDoc.years, qPerRound: roomDoc.qPerRound, secPerQ: roomDoc.secPerQ, rounds: roomDoc.rounds,
        wager: roomWager,
        questions: roomDoc.questions
      });
      activeMatch = sess;
      sess.start();
    };
    acts.appendChild(cancelBtn);
    acts.appendChild(aiFallbackBtn);
    bd.appendChild(acts);
    card.appendChild(bd);

    if (offlineErr) return;

    function onTimeout() {
      stopWait('timeout');
      secEl.textContent = '0 秒';
      barFill.style.width = '0%';
      statusEl.textContent = '等待逾時（對手未在 ' + totalSec + ' 秒內回應）';
      statusEl.style.color = '#c5221f';
    }

    waitIv = setInterval(function () {
      if (finished) { clearInterval(waitIv); waitIv = 0; return; }
      var leftMs = Math.max(0, deadline - Date.now());
      var leftSec = Math.ceil(leftMs / 1000);
      secEl.textContent = leftSec + ' 秒';
      barFill.style.width = ((leftMs / (totalSec * 1000)) * 100).toFixed(1) + '%';
      if (leftMs <= 0) {
        onTimeout();
      }
    }, 200);

    if (d && o) {
      waitUnsub = d.collection(BATTLE_COL).doc(roomDocId(roomDoc.roomId)).onSnapshot(function (snap) {
        if (finished || !snap || !snap.exists) return;
        var data = snap.data() || {};
        if (data.status === 'declined') {
          stopWait('');
          secEl.textContent = '已婉拒';
          barFill.style.width = '0%';
          statusEl.textContent = (roomDoc.targetName || '對手') + ' 婉拒了這次對戰邀請';
          statusEl.style.color = '#c5221f';
          return;
        }
        var players = data.players || {};
        var oppCode = Object.keys(players).find(function (c) { return c !== o.friendCode; });
        if (oppCode) {
          stopWait('');
          var opp = players[oppCode];
          var sess = new BattleSession({
            id: roomDoc.roomId, isHost: true, isAi: false,
            oppCode: oppCode, oppName: (opp && opp.name) || '對手',
            subjects: data.subjects, years: data.years, qPerRound: data.qPerRound, secPerQ: data.secPerQ, rounds: data.rounds,
            wager: normalizeWager(data.wager != null ? data.wager : roomWager),
            questions: data.questions
          });
          activeMatch = sess;
          sess.start();
        }
      }, function () {});
    }
  }

  function joinBattleRoom(rawCode) {
    var code = String(rawCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length < 4) { toast('請輸入正確的對戰房號'); return Promise.resolve(false); }
    var d = db(), o = me();
    if (!d || !o) { toast('需要連線並建立飼主資料才能加入線上對戰'); return Promise.resolve(false); }
    var ref = d.collection(BATTLE_COL).doc(roomDocId(code));
    return ref.get().then(function (snap) {
      if (!snap || !snap.exists) { toast('找不到房號 ' + code + ' 的對戰房'); return false; }
      var data = snap.data() || {};
      if (data.status === 'cancelled' || data.status === 'timeout' || data.status === 'declined') {
        toast('這場對戰邀請已取消或逾時');
        return false;
      }
      if (!Array.isArray(data.questions) || !data.questions.length) { toast('對戰房題目無效'); return false; }
      var roomWager = normalizeWager(data.wager);
      if (roomWager > 0 && getMyCoins() < roomWager) {
        toast('金幣不足，需要 ' + roomWager + ' 金幣才能加入這場對戰');
        return false;
      }
      var now = Date.now();
      var players = {};
      players[o.friendCode] = { code: o.friendCode, name: o.name || '玩家', score: 0, roundScores: [], done: false, updatedAt: now };
      return ref.set({ kind: 'battle_room', status: 'playing', ts: now, updatedAt: now, players: players }, { merge: true }).then(function () {
        var sess = new BattleSession({
          id: code, isHost: false, isAi: false,
          oppCode: data.hostCode, oppName: data.hostName || '房主',
          subjects: data.subjects, years: data.years, qPerRound: data.qPerRound, secPerQ: data.secPerQ, rounds: data.rounds,
          wager: roomWager,
          questions: data.questions
        });
        activeMatch = sess;
        sess.start();
        return true;
      });
    }).catch(function () { toast('加入對戰失敗，請稍後再試'); return false; });
  }

  function openJoin() {
    injectStyle();
    closeAll();
    var mk = el('div', 'petbt-mask');
    var card = el('div', 'petbt-card');
    card.style.maxWidth = '380px';
    mk.appendChild(card);
    mk.addEventListener('click', function (e) { if (e.target === mk) closeAll(); });
    activeOverlay = mk;

    var hd = el('div', 'petbt-hd');
    hd.appendChild(el('b', '', '加入對戰房'));
    var x = el('button', 'petbt-x', '✕'); x.onclick = closeAll; hd.appendChild(x);
    card.appendChild(hd);

    var bd = el('div', 'petbt-bd');
    var inp = document.createElement('input');
    inp.type = 'text'; inp.placeholder = '輸入 6 碼對戰房號';
    inp.style.cssText = 'width:100%;box-sizing:border-box;font-size:20px;font-weight:800;letter-spacing:4px;text-align:center;padding:12px;border:1.5px solid #d7dfec;border-radius:14px;outline:none;font-family:ui-monospace,Menlo,monospace;text-transform:uppercase';
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) { inp.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    bd.appendChild(inp);
    var btn = el('button', 'petbt-cta', '加入並開始對戰');
    btn.onclick = function () { btn.disabled = true; joinBattleRoom(inp.value).then(function (ok) { if (!ok) btn.disabled = false; }); };
    bd.appendChild(btn);
    card.appendChild(bd);
    document.body.appendChild(mk);
    return mk;
  }

  /* ---------- 即時接收對戰邀請 ---------- */
  function parseInviteDoc(v) {
    if (!v || typeof v !== 'object') return null;
    if (v.roomId) {
      return {
        roomId: String(v.roomId),
        fromCode: String(v.fromCode || v.from || ''),
        fromName: String(v.fromName || v.name || '玩家'),
        rounds: Number(v.rounds) || 1,
        qPerRound: Number(v.qPerRound) || 5,
        secPerQ: Number(v.secPerQ) || 20,
        wager: normalizeWager(v.wager),
        ts: Number(v.ts) || 0
      };
    }
    if (typeof v.text === 'string' && v.text.charAt(0) === '{') {
      try {
        var p = JSON.parse(v.text);
        if (p && p.t === 'battle_inv' && p.r) {
          return {
            roomId: String(p.r),
            fromCode: String(v.from || ''),
            fromName: String(v.name || '玩家'),
            rounds: Number(p.rd) || 1,
            qPerRound: Number(p.q) || 5,
            secPerQ: Number(p.s) || 20,
            wager: normalizeWager(p.w),
            ts: Number(v.ts) || 0
          };
        }
      } catch (e) {}
    }
    return null;
  }

  function showInviteBanner(inv) {
    injectStyle();
    if (invBanner) { invBanner.remove(); invBanner = null; }
    var bn = el('div', 'petbt-inv');
    bn.setAttribute('data-battle-invite-banner', inv.roomId);
    var wagerNote = inv.wager > 0 ? '・投入 ' + inv.wager + ' 金幣' : '';
    var txt = el('div', '', (inv.fromName || '玩家') + ' 向你發起測驗對戰！（' + inv.rounds + ' 輪・每輪 ' + inv.qPerRound + ' 題・每題 ' + inv.secPerQ + ' 秒' + wagerNote + '）');
    txt.style.cssText = 'font-size:14px;font-weight:800;line-height:1.45';
    bn.appendChild(txt);
    var row = el('div'); row.style.cssText = 'display:flex;gap:8px';
    var acc = el('button', 'petbt-cta', '接受對戰');
    acc.setAttribute('data-battle-invite-accept', '1');
    acc.style.cssText += ';flex:1;padding:9px 12px;font-size:14px';
    acc.onclick = function () { bn.remove(); invBanner = null; joinBattleRoom(inv.roomId); };
    var dec = el('button', 'petbt-ghost', '婉拒');
    dec.setAttribute('data-battle-invite-decline', '1');
    dec.style.cssText += ';padding:9px 14px;font-size:14px';
    dec.onclick = function () { bn.remove(); invBanner = null; updateBattleRoomStatus(inv.roomId, 'declined'); };
    row.appendChild(acc); row.appendChild(dec);
    bn.appendChild(row);
    document.body.appendChild(bn);
    invBanner = bn;
  }

  function startInviteListener() {
    var d = db(), o = me();
    if (!d || !o || !o.friendCode || invStartedFor === o.friendCode) return;
    if (invUnsub) { try { invUnsub(); } catch (e) {} invUnsub = null; }
    invStartedFor = o.friendCode;
    try {
      invUnsub = d.collection(INV_COL).where('pair', '==', invitePair(o.friendCode)).onSnapshot(function (qs) {
        var now = Date.now();
        qs.forEach(function (doc) {
          var inv = parseInviteDoc(doc.data());
          if (!inv || !inv.roomId || seenInvites[inv.roomId]) return;
          if (inv.fromCode && inv.fromCode === o.friendCode) return;
          if (!inv.ts || now - inv.ts > 45000) return;
          seenInvites[inv.roomId] = true;
          if (!activeMatch) showInviteBanner(inv);
        });
      }, function () {});
    } catch (e) {}
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (me() && db()) { startInviteListener(); clearInterval(iv); }
      else if (tries > 40) clearInterval(iv);
    }, 1500);
    if (iv && typeof iv.unref === 'function') iv.unref();
    root.addEventListener('petui:render', startInviteListener);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }

  root.PetBattle = {
    ROUND_ANIM_MS: ROUND_ANIM_MS,
    WAIT_TIMEOUT_SEC: WAIT_TIMEOUT_SEC,
    WAGER_OPTIONS: WAGER_OPTIONS,
    openHub: openHub,
    openReview: openReview,
    openInRandomQuizReview: openInRandomQuizReview,
    _buildRandomQuizReviewRecord: buildRandomQuizReviewRecord,
    openCreate: openCreate,
    openJoin: openJoin,
    joinRoom: joinBattleRoom,
    close: closeAll,
    getRecords: getRecords,
    saveRecord: saveRecord,
    deleteRecord: deleteRecord,
    clearRecords: clearRecords,
    getStats: getStats,
    _roomDocId: roomDocId,
    _invitePair: invitePair,
    _startInviteListener: startInviteListener,
    _BattleSession: BattleSession,
    _drawBattleQuestions: drawBattleQuestions,
    _active: function () { return activeMatch; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
