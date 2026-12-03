'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, disabled: false, value: '',
    get textContent() { return this.children.length ? _text + this.children.map(c => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    click() { if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {}, preventDefault() {} }); }
  };
}
function findAll(node, pred, out) {
  out = out || [];
  if (!node) return out;
  if (pred(node)) out.push(node);
  (node.children || []).forEach(c => findAll(c, pred, out));
  return out;
}

(async () => {
  const store = {};
  const head = makeEl('head');
  const body = makeEl('body');
  const state = {
    owner: { name: '小明挑戰者', friendCode: 'HOST01', look: {} },
    friends: [{ code: 'OPP002', name: '小華對手' }],
    pets: [],
    coins: 20
  };

  // Load real 115 questions to verify real question bank works inside battle
  const a115 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', '題目', 'a115_1.json'), 'utf8'));
  const aw115 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', '答案', 'aw115_1.json'), 'utf8'));
  const sampleQs = a115.slice(0, 12).map(q => ({
    id: q.id, text: q.text, options: q.options, image: q.image, images: q.image ? [q.image] : [],
    answerSet: String(aw115[String(q.id)]).split('/'),
    scope: { subj: '獸醫病理學', year: '115', roundLabel: '第一次' }
  }));

  const win = {
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    PetUI: { state: () => state, toast() {}, rerender() {} },
    PetStore: { save() {} },
    collectRandomQuizCandidates: async () => sampleQs,
    resolveImage: (src) => './data/圖片/' + path.basename(String(src || '')),
    addEventListener() {}, removeEventListener() {},
    setInterval, clearInterval, setTimeout, clearTimeout,
    document: { readyState: 'complete', head, body, createElement: makeEl, addEventListener() {} }
  };
  const ctx = vm.createContext(Object.assign({}, win, {
    console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite
  }));
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-battle.js'), 'utf8'), ctx);
  const BT = ctx.PetBattle;
  assert(BT, 'PetBattle must attach to window');

  // 1. Verify exact 2000ms Round animation constant
  assert.strictEqual(BT.ROUND_ANIM_MS, 2000, 'Round animation duration must be 2000ms (2 seconds)');

  // 2. Verify create modal exposes subjects, years (including 115), question counts, 10/20/30s, 1/2/3 rounds
  const mk = BT.openCreate();
  const secBtns = findAll(mk, n => n.getAttribute('data-battle-sec')).map(n => n.getAttribute('data-battle-sec'));
  assert.deepStrictEqual(secBtns, ['10', '20', '30'], 'Must offer 10s, 20s, 30s options');
  const roundBtns = findAll(mk, n => n.getAttribute('data-battle-rounds')).map(n => n.getAttribute('data-battle-rounds'));
  assert.deepStrictEqual(roundBtns, ['1', '2', '3'], 'Must offer 1, 2, 3 rounds');
  const yearBtns = findAll(mk, n => n.getAttribute('data-battle-year')).map(n => n.getAttribute('data-battle-year'));
  assert(yearBtns.includes('115'), 'Year picker must include 115');
  const subjBtns = findAll(mk, n => n.getAttribute('data-battle-subj'));
  assert.strictEqual(subjBtns.length, 6, 'Subject picker must include all 6 subjects');
  const wagerBtns = findAll(mk, n => n.getAttribute('data-battle-wager')).map(n => n.getAttribute('data-battle-wager'));
  assert.deepStrictEqual(wagerBtns, ['1', '3', '5'], 'Must offer 1, 3, 5 gold coin wager checkboxes');
  BT.close();

  // 3. Run full 3-round battle (2 questions per round = 6 questions) with fast test animation timing
  const sess = new BT._BattleSession({
    id: 'TEST3R', isHost: true, isAi: true,
    oppName: '測試AI',
    subjects: ['獸醫病理學'], years: ['115'],
    qPerRound: 2, secPerQ: 10, rounds: 3,
    questions: sampleQs.slice(0, 6),
    roundAnimMs: 30, feedbackMs: 20
  });
  // Make AI score 2/6 so player wins cleanly when answering 4/6 right
  sess.aiPlan = [1, 0, 1, 0, 0, 0];
  sess.start();

  // Round 1 animation must be displayed immediately!
  assert(sess.splashEl && sess.splashEl.getAttribute('data-battle-round-anim') === '1', 'Round 1 animation must show first');
  await new Promise(r => setTimeout(r, 45));
  assert.strictEqual(sess.splashEl, null, 'Round 1 animation must close and switch to quiz');
  assert(sess.timerEl && sess.timerEl.getAttribute('data-battle-timer') === '1', 'Countdown timer must be displayed');

  // Round 1 Q1: answer correctly -> verify Q2 renders cleanly with no residual option highlight/hover/focus
  let blurredCount = 0;
  ctx.document.activeElement = { blur() { blurredCount++; } };
  const r1q1Ans = sampleQs[0].answerSet[0];
  const r1q1Btn = findAll(sess.card, n => n.getAttribute('data-battle-opt') === r1q1Ans)[0];
  assert(r1q1Btn, 'Option button must exist for R1Q1');
  r1q1Btn.click();
  await new Promise(r => setTimeout(r, 35));
  assert.strictEqual(sess.myScore, 1, 'Correct answer must increment score');
  assert.strictEqual(sess.curQIdx, 1, 'Should advance to Q2');
  assert(blurredCount >= 1, 'Advancing to next question must blur activeElement to clear residual focus');
  const q2OptsWrap = findAll(sess.card, n => String(n.className || '').includes('petbt-opts'))[0];
  assert(q2OptsWrap && q2OptsWrap.className.includes('no-hover'), 'Next question options must start with no-hover to prevent sticky hover trace');
  const q2OptBtns = findAll(sess.card, n => n.getAttribute('data-battle-opt'));
  assert(q2OptBtns.length > 0 && q2OptBtns.every(b => b.className === 'petbt-opt' && !b.disabled), 'Next question option buttons must have clean state with no ok/bad residual classes');
  // Simulate desktop mouse move -> unlocks hover naturally
  (q2OptsWrap.listeners.mousemove || []).forEach(fn => fn({ pointerType: 'mouse' }));
  assert.strictEqual(q2OptsWrap.className, 'petbt-opts', 'Desktop mousemove should re-enable hover');
  // Verify CSS guards sticky hover on touch devices & disables tap highlight
  const battleCss = head.children.map(c => c.textContent).join('');
  assert(battleCss.includes('@media (hover:hover) and (pointer:fine)'), 'Battle option hover must be gated behind fine-pointer media query');
  assert(battleCss.includes('-webkit-tap-highlight-color:transparent'), 'Battle option must suppress mobile tap highlight trace');

  // Round 1 Q2: simulate timer hitting 0 -> MUST auto-advance to Round 2 animation!
  sess.onTimeout(sampleQs[1], {});
  assert.strictEqual(sess.curRound, 1, 'After Round 1 last question timeout, must enter Round 2');
  assert(sess.splashEl && sess.splashEl.getAttribute('data-battle-round-anim') === '2', 'Round 2 animation must play');
  await new Promise(r => setTimeout(r, 45));

  // Round 2 Q1 & Q2: answer both correctly
  for (let qi = 0; qi < 2; qi++) {
    const q = sampleQs[2 + qi];
    const btn = findAll(sess.card, n => n.getAttribute('data-battle-opt') === q.answerSet[0])[0];
    btn.click();
    await new Promise(r => setTimeout(r, 35));
  }

  // Must now be showing Round 3 animation!
  assert.strictEqual(sess.curRound, 2, 'After Round 2, must enter Round 3');
  assert(sess.splashEl && sess.splashEl.getAttribute('data-battle-round-anim') === '3', 'Round 3 animation must play');
  await new Promise(r => setTimeout(r, 45));

  // Round 3 Q1 correct, Q2 timeout -> ends battle & settles winner!
  const r3q1Btn = findAll(sess.card, n => n.getAttribute('data-battle-opt') === sampleQs[4].answerSet[0])[0];
  r3q1Btn.click();
  await new Promise(r => setTimeout(r, 35));
  sess.onTimeout(sampleQs[5], {});

  // 4. Verify Settlement screen & Battle Record saved!
  assert.strictEqual(sess.settled, true, 'Battle must settle after Round 3 finishes');
  assert.strictEqual(sess.myScore, 4, 'Player should have 4 points');
  assert.strictEqual(sess.oppScore, 2, 'Opponent should have 2 points');
  assert.deepStrictEqual(Array.from(sess.myRoundScores), [1, 2, 1], 'Per-round scores must match');
  const winBanner = findAll(sess.card, n => n.getAttribute('data-battle-result') === 'win');
  assert.strictEqual(winBanner.length, 1, 'Settlement must announce player as winner');
  assert(sess.card.textContent.includes('贏家：小明挑戰者'), 'Settlement must explicitly name the winner');

  const records = BT.getRecords();
  assert.strictEqual(records.length, 1, 'Battle record must be saved automatically');
  assert.strictEqual(records[0].result, 'win');
  assert.strictEqual(records[0].myScore, 4);
  assert.strictEqual(records[0].oppScore, 2);
  assert.strictEqual(records[0].rounds, 3);
  assert.strictEqual(records[0].secPerQ, 10);
  assert(Array.isArray(records[0].reviewItems) && records[0].reviewItems.length === 6, 'Battle record must persist all 6 Q&A review items');
  assert.strictEqual(records[0].reviewItems.filter(x => x.correct).length, 4, 'Review items must record 4 correct answers');
  assert.strictEqual(records[0].reviewItems.filter(x => x.timeout).length, 2, 'Review items must record 2 timeouts');

  // 4b. Verify post-battle Q&A review flow from settlement screen!
  const revBtn = findAll(sess.card, n => n.getAttribute('data-battle-review') === '1')[0];
  assert(revBtn && revBtn.textContent === '回顧答題紀錄', 'Settlement screen must expose 回顧答題紀錄 button');
  revBtn.click();
  const revItemsAll = findAll(sess.card, n => n.getAttribute('data-battle-review-item') != null);
  assert.strictEqual(revItemsAll.length, 6, 'Review screen must display all 6 answered questions');
  assert(sess.card.textContent.includes('答對') && sess.card.textContent.includes('逾時未答'), 'Review screen must show correct and timeout badges');
  const wrongFilterBtn = findAll(sess.card, n => n.getAttribute('data-battle-review-filter') === 'wrong')[0];
  wrongFilterBtn.click();
  const revItemsWrong = findAll(sess.card, n => n.getAttribute('data-battle-review-item') != null);
  assert.strictEqual(revItemsWrong.length, 2, 'Wrong/timeout filter must show only the 2 missed questions');
  const revBackBtn = findAll(sess.card, n => n.getAttribute('data-battle-review-back') === '1')[0];
  assert(revBackBtn, 'Review screen opened from settlement must have back button');
  revBackBtn.click();
  assert.strictEqual(findAll(sess.card, n => n.getAttribute('data-battle-result') === 'win').length, 1, 'Back button must return to settlement card');

  const stats = BT.getStats();
  assert.deepStrictEqual(Object.assign({}, stats), { total: 1, wins: 1, losses: 0, draws: 0 });
  BT.close();

  // 5. Verify placement in Owner tab (pet-ui.js): 測驗對戰 entry button MUST be right after 排行榜, NO ⚔️!
  const uiSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8');
  const btSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-battle.js'), 'utf8');
  assert(!uiSrc.includes('⚔') && !btSrc.includes('⚔'), 'Must NOT contain crossed-swords ⚔ symbol');
  const lbIdx = uiSrc.indexOf("data-owner-leaderboard-card");
  const btIdx = uiSrc.indexOf("data-owner-battle-sec");
  const avIdx = uiSrc.indexOf("text: '飼主形象'");
  assert(lbIdx > 0 && btIdx > lbIdx && btIdx < avIdx, '測驗對戰 section in pet-ui.js Owner tab must be immediately after 排行榜');
  assert(uiSrc.includes('data-open-battle-hub'), 'Owner tab must have dedicated 測驗對戰 entry button opening Battle Hub');

  // 6. Verify Battle Hub page shows stats, 發起對戰, 房號加入, saved battle record, and delete single / clear all!
  BT.saveRecord({
    id: 'REC_LOSE_2', ts: Date.now() + 10, myName: '小明挑戰者', oppName: '第二場對手',
    myScore: 1, oppScore: 4, totalQuestions: 5, rounds: 1, qPerRound: 5, secPerQ: 20, result: 'lose'
  });
  BT.saveRecord({
    id: 'REC_DRAW_3', ts: Date.now() + 20, myName: '小明挑戰者', oppName: '第三場對手',
    myScore: 2, oppScore: 2, totalQuestions: 5, rounds: 1, qPerRound: 5, secPerQ: 20, result: 'draw'
  });
  assert.strictEqual(BT.getRecords().length, 3, 'Should have 3 records before delete tests');

  // 6a. Cancelling confirmation must NOT delete record
  ctx.PetAsk = async () => false;
  const hubMk = BT.openHub();
  assert(hubMk.id === 'petBattleHubModal', 'openHub must open dedicated Battle Hub page');
  assert(findAll(hubMk, n => n.getAttribute('data-open-battle') === '1').length === 1, 'Hub must have 發起對戰 button');
  assert(findAll(hubMk, n => n.getAttribute('data-join-battle') === '1').length === 1, 'Hub must have 房號加入 button');
  assert(hubMk.textContent.includes('測試AI') && hubMk.textContent.includes('1 勝 1 敗 1 平'), 'Hub must display battle stats and records');
  // Verify Hub review button opens saved Q&A review for records with reviewItems
  const hubRevBtn = findAll(hubMk, n => n.getAttribute('data-battle-hub-review') === records[0].id)[0];
  assert(hubRevBtn && hubRevBtn.textContent === '回顧', 'Hub record with reviewItems must show 回顧 button');
  hubRevBtn.click();
  assert.strictEqual(findAll(hubMk, n => n.getAttribute('data-battle-review-item') != null).length, 6, 'Hub review button must open 6-item Q&A review');
  findAll(hubMk, n => n.getAttribute('data-battle-review-back') === '1')[0].click();
  const hubMkAfterBack = body.children[body.children.length - 1];
  const delOneBtn0 = findAll(hubMkAfterBack, n => n.getAttribute('data-battle-del-rec') === 'REC_LOSE_2')[0];
  assert(delOneBtn0, 'Each battle record row must have a delete button');
  delOneBtn0.click();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(BT.getRecords().length, 3, 'Declining PetAsk must keep record intact');

  // 6b. Confirming single record delete removes only that record and updates Hub stats in-place
  ctx.PetAsk = async () => true;
  delOneBtn0.click();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(BT.getRecords().length, 2, 'Deleting single record must leave 2 records');
  assert(!BT.getRecords().some(r => r.id === 'REC_LOSE_2'), 'Deleted record must be removed');
  assert(hubMkAfterBack.textContent.includes('1 勝 0 敗 1 平') && !hubMkAfterBack.textContent.includes('第二場對手'), 'Hub UI must refresh stats and list after single delete');

  // 6c. Confirming 清除全部 clears all records and updates Hub to empty state
  const clearAllBtn = findAll(hubMkAfterBack, n => n.getAttribute('data-battle-clear-all') === '1')[0];
  assert(clearAllBtn, 'Hub must show 清除全部 button when records exist');
  clearAllBtn.click();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(BT.getRecords().length, 0, 'Clearing all must empty battle records');
  assert.deepStrictEqual(Object.assign({}, BT.getStats()), { total: 0, wins: 0, losses: 0, draws: 0 });
  assert(hubMkAfterBack.textContent.includes('還沒有對戰記錄') && hubMkAfterBack.textContent.includes('總計 0 場'), 'Hub UI must show empty state after clearing all');
  assert.strictEqual(findAll(hubMkAfterBack, n => n.getAttribute('data-battle-clear-all') === '1').length, 0, '清除全部 button must hide when no records remain');
  delete ctx.PetAsk;
  BT.close();

  // 7. Verify 30s waiting room + strict Firestore rules two-player PvP invite flow!
  assert.strictEqual(BT.WAIT_TIMEOUT_SEC, 30, 'Waiting timeout must default to 30 seconds');
  assert(/^BT[A-Z0-9]{6}$/.test(BT._roomDocId('AB12CD')), 'Room doc ID must be 8-char [A-Z0-9]{8}');
  assert(/^BTLINV00_[A-Z0-9]{8}$/.test(BT._invitePair('OPP00002')), 'Invite pair must be 8_8 format');

  // Strict Firestore mock enforcing the exact live ntuvmexam-pwa security rules!
  const fsLobby = {};
  const fsMsgs = [];
  const lobbyWatchers = {};
  const msgWatchers = [];
  function notifyLobby(id) {
    (lobbyWatchers[id] || []).forEach(fn => fn({ exists: !!fsLobby[id], data: () => fsLobby[id] }));
  }
  function notifyMsgs(pair) {
    msgWatchers.filter(w => w.pair === pair).forEach(w => {
      const matched = fsMsgs.filter(m => m.pair === pair).map((m, idx) => ({ id: 'm' + idx, data: () => m }));
      w.fn({ forEach: cb => matched.forEach(cb) });
    });
  }
  function makeStrictDb() {
    return {
      collection(col) {
        if (col === 'petLobby') {
          return {
            doc(id) {
              return {
                async get() {
                  return { exists: !!fsLobby[id], data: () => fsLobby[id] };
                },
                async set(data, opts) {
                  if (!/^[A-Z0-9]{8}$/.test(id)) throw new Error('PERMISSION_DENIED: invalid petLobby doc id ' + id);
                  if (typeof data.ts !== 'number') throw new Error('PERMISSION_DENIED: missing numeric ts on petLobby');
                  if (opts && opts.merge && fsLobby[id]) {
                    const merged = Object.assign({}, fsLobby[id], data);
                    if (fsLobby[id].players && data.players) {
                      merged.players = Object.assign({}, fsLobby[id].players, data.players);
                    }
                    fsLobby[id] = merged;
                  } else {
                    fsLobby[id] = JSON.parse(JSON.stringify(data));
                  }
                  notifyLobby(id);
                },
                onSnapshot(fn) {
                  (lobbyWatchers[id] = lobbyWatchers[id] || []).push(fn);
                  if (fsLobby[id]) fn({ exists: true, data: () => fsLobby[id] });
                  return () => { lobbyWatchers[id] = (lobbyWatchers[id] || []).filter(x => x !== fn); };
                }
              };
            }
          };
        }
        if (col === 'petMsg') {
          return {
            async add(data) {
              if (!/^[A-Z0-9]{8}_[A-Z0-9]{8}$/.test(String(data.pair || ''))) throw new Error('PERMISSION_DENIED: invalid petMsg pair ' + data.pair);
              if (typeof data.from !== 'string' || typeof data.name !== 'string' || typeof data.text !== 'string' || typeof data.ts !== 'number') {
                throw new Error('PERMISSION_DENIED: petMsg requires from/name/text/ts');
              }
              if (data.text.length > 200) throw new Error('PERMISSION_DENIED: petMsg text too long');
              fsMsgs.push(JSON.parse(JSON.stringify(data)));
              notifyMsgs(data.pair);
              return { id: 'm' + fsMsgs.length };
            },
            where(field, op, val) {
              return {
                onSnapshot(fn) {
                  const w = { pair: val, fn };
                  msgWatchers.push(w);
                  notifyMsgs(val);
                  return () => { const i = msgWatchers.indexOf(w); if (i >= 0) msgWatchers.splice(i, 1); };
                }
              };
            }
          };
        }
        throw new Error('PERMISSION_DENIED: unknown collection ' + col);
      }
    };
  }

  function makePlayerEnv(code, name, friends) {
    const pStore = {};
    const pHead = makeEl('head');
    const pBody = makeEl('body');
    const pState = { owner: { name, friendCode: code, look: {} }, friends: friends || [], pets: [] };
    const toasts = [];
    const pWin = {
      db: makeStrictDb(),
      localStorage: { getItem: k => pStore[k] || null, setItem: (k, v) => { pStore[k] = String(v); }, removeItem: k => delete pStore[k] },
      PetUI: { state: () => pState, toast: t => toasts.push(t), rerender() {} },
      PetStore: { save() {} },
      collectRandomQuizCandidates: async () => sampleQs,
      resolveImage: (src) => './data/圖片/' + path.basename(String(src || '')),
      addEventListener() {}, removeEventListener() {},
      setInterval, clearInterval, setTimeout, clearTimeout,
      document: { readyState: 'complete', head: pHead, body: pBody, createElement: makeEl, addEventListener() {} }
    };
    const pCtx = vm.createContext(Object.assign({}, pWin, {
      console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite
    }));
    pCtx.window = pCtx; pCtx.globalThis = pCtx;
    vm.runInContext(btSrc, pCtx);
    pCtx.PetBattle._startInviteListener();
    return { BT: pCtx.PetBattle, body: pBody, toasts };
  }

  const p1 = makePlayerEnv('HOST0001', '小明挑戰者', [{ code: 'OPP00002', name: '小華對手' }]);
  const p2 = makePlayerEnv('OPP00002', '小華對手', [{ code: 'HOST0001', name: '小明挑戰者' }]);

  // 7a. Host invites online friend -> waiting page with 30s countdown, 取消等待, 跟 AI 機器人玩!
  const mk1 = p1.BT.openCreate({ targetCode: 'OPP00002', targetName: '小華對手' });
  const startBtn1 = findAll(mk1, n => n.getAttribute('data-battle-start') === '1')[0];
  startBtn1.click();
  await new Promise(r => setTimeout(r, 40));

  const waitTimer = findAll(mk1, n => n.getAttribute('data-battle-wait-timer') === '1')[0];
  const waitCancel = findAll(mk1, n => n.getAttribute('data-battle-wait-cancel') === '1')[0];
  const waitAi = findAll(mk1, n => n.getAttribute('data-battle-wait-ai') === '1')[0];
  assert(waitTimer && waitTimer.textContent.includes('30 秒'), 'Waiting room must display 30s countdown');
  assert(waitCancel && waitCancel.textContent === '取消等待', 'Waiting room must have 取消等待 button');
  assert(waitAi && waitAi.textContent === '跟 AI 機器人玩', 'Waiting room must have 跟 AI 機器人玩 button');

  // Invitee MUST receive real-time invite banner!
  const invBanner = findAll(p2.body, n => n.getAttribute('data-battle-invite-banner'))[0];
  assert(invBanner, 'Online invitee must receive real-time invite banner via petMsg');
  assert(!invBanner.textContent.includes('⚔'), 'Invite banner must not contain ⚔');

  // Invitee clicks 接受對戰 -> BOTH players enter synchronized live PvP match!
  const accBtn = findAll(invBanner, n => n.getAttribute('data-battle-invite-accept') === '1')[0];
  accBtn.click();
  await new Promise(r => setTimeout(r, 50));
  assert(p1.BT._active() && p1.BT._active().isAi === false && p1.BT._active().oppCode === 'OPP00002', 'Host must transition from waiting room to live PvP match');
  assert(p2.BT._active() && p2.BT._active().isAi === false && p2.BT._active().oppCode === 'HOST0001', 'Invitee must enter live PvP match');
  p1.BT.close();
  p2.BT.close();

  // 7b. Host clicks 取消等待 -> cancels waiting cleanly & marks room cancelled
  const mk2 = p1.BT.openCreate({ targetCode: 'OPP00002', targetName: '小華對手' });
  findAll(mk2, n => n.getAttribute('data-battle-start') === '1')[0].click();
  await new Promise(r => setTimeout(r, 40));
  findAll(mk2, n => n.getAttribute('data-battle-wait-cancel') === '1')[0].click();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(p1.BT._active(), null, 'Cancelling wait must not start a match');
  assert(p1.toasts.includes('已取消等待'), 'Cancelling wait must show toast');

  // 7c. Host clicks 跟 AI 機器人玩 from waiting screen -> launches AI match immediately
  const mk3 = p1.BT.openCreate({ targetCode: 'OPP00002', targetName: '小華對手' });
  findAll(mk3, n => n.getAttribute('data-battle-start') === '1')[0].click();
  await new Promise(r => setTimeout(r, 40));
  findAll(mk3, n => n.getAttribute('data-battle-wait-ai') === '1')[0].click();
  await new Promise(r => setTimeout(r, 20));
  assert(p1.BT._active() && p1.BT._active().isAi === true, 'Clicking 跟 AI 機器人玩 must start AI match');
  p1.BT.close();

  // 7d. Waiting screen timeout -> updates status to timeout without crashing
  const mk4 = p1.BT.openCreate({ targetCode: 'OPP00002', targetName: '小華對手', waitSec: 0.25 });
  findAll(mk4, n => n.getAttribute('data-battle-start') === '1')[0].click();
  await new Promise(r => setTimeout(r, 450));
  const stEl = findAll(mk4, n => n.getAttribute('data-battle-wait-status') === '1')[0];
  assert(stEl && stEl.textContent.includes('逾時'), 'Waiting screen must show timeout message after countdown reaches 0');
  p1.BT.close();

  // 8. Verify Battle Coin Wager (1 / 3 / 5 coins): both sides stake, winner takes opponent's coins, draw refunds!
  // 8a. AI Win (+3 net), Lose (-3 net), Draw (0 net refund)
  state.coins = 10;
  const wWin = new BT._BattleSession({
    id: 'WWIN01', isHost: true, isAi: true, oppName: 'AI',
    subjects: ['獸醫病理學'], years: ['115'], qPerRound: 1, secPerQ: 10, rounds: 1, wager: 3,
    questions: sampleQs.slice(0, 1), roundAnimMs: 10, feedbackMs: 10
  });
  wWin.aiPlan = [0];
  wWin.start();
  assert.strictEqual(state.coins, 7, 'Starting 3-coin wager battle must deduct 3 coins immediately');
  await new Promise(r => setTimeout(r, 25));
  findAll(wWin.card, n => n.getAttribute('data-battle-opt') === sampleQs[0].answerSet[0])[0].click();
  await new Promise(r => setTimeout(r, 25));
  assert.strictEqual(state.coins, 13, 'Winning 3-coin battle must award +6 pot (net +3 coins)');
  assert(wWin.card.textContent.includes('贏得對手 3 金幣'), 'Settlement must show coins won');
  BT.close();

  const wDraw = new BT._BattleSession({
    id: 'WDRW01', isHost: true, isAi: true, oppName: 'AI',
    subjects: ['獸醫病理學'], years: ['115'], qPerRound: 1, secPerQ: 10, rounds: 1, wager: 5,
    questions: sampleQs.slice(0, 1), roundAnimMs: 10, feedbackMs: 10
  });
  wDraw.aiPlan = [0];
  wDraw.start();
  assert.strictEqual(state.coins, 8, 'Starting 5-coin wager battle must deduct 5 coins (13 -> 8)');
  await new Promise(r => setTimeout(r, 25));
  wDraw.onTimeout(sampleQs[0], {});
  assert.strictEqual(state.coins, 13, 'Draw must refund staked 5 coins (8 -> 13)');
  BT.close();

  const wLose = new BT._BattleSession({
    id: 'WLOS01', isHost: true, isAi: true, oppName: 'AI',
    subjects: ['獸醫病理學'], years: ['115'], qPerRound: 1, secPerQ: 10, rounds: 1, wager: 1,
    questions: sampleQs.slice(0, 1), roundAnimMs: 10, feedbackMs: 10
  });
  wLose.aiPlan = [1];
  wLose.start();
  assert.strictEqual(state.coins, 12, 'Starting 1-coin wager battle must deduct 1 coin (13 -> 12)');
  await new Promise(r => setTimeout(r, 25));
  wLose.onTimeout(sampleQs[0], {});
  assert.strictEqual(state.coins, 12, 'Losing 1-coin battle keeps stake deducted (net -1 coin)');
  BT.close();

  // 8b. Two-player online PvP coin wager: insufficient coin check + simultaneous stake + winner takes opponent's 5 coins!
  function makeCoinPlayerEnv(code, name, friends, startCoins) {
    const pStore = {};
    const pHead = makeEl('head');
    const pBody = makeEl('body');
    const pState = { owner: { name, friendCode: code, look: {} }, friends: friends || [], pets: [], coins: startCoins };
    const toasts = [];
    const pWin = {
      db: makeStrictDb(),
      localStorage: { getItem: k => pStore[k] || null, setItem: (k, v) => { pStore[k] = String(v); }, removeItem: k => delete pStore[k] },
      PetUI: { state: () => pState, toast: t => toasts.push(t), rerender() {} },
      PetStore: { save() {} },
      collectRandomQuizCandidates: async () => sampleQs.slice(0, 1),
      resolveImage: (src) => './data/圖片/' + path.basename(String(src || '')),
      addEventListener() {}, removeEventListener() {},
      setInterval, clearInterval, setTimeout, clearTimeout,
      document: { readyState: 'complete', head: pHead, body: pBody, createElement: makeEl, addEventListener() {} }
    };
    const pCtx = vm.createContext(Object.assign({}, pWin, {
      console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite
    }));
    pCtx.window = pCtx; pCtx.globalThis = pCtx;
    vm.runInContext(btSrc, pCtx);
    pCtx.PetBattle._startInviteListener();
    return { BT: pCtx.PetBattle, body: pBody, state: pState, toasts };
  }

  const cp1 = makeCoinPlayerEnv('COIN0001', '富豪一號', [{ code: 'COIN0002', name: '挑戰二號' }], 10);
  const cp2 = makeCoinPlayerEnv('COIN0002', '挑戰二號', [{ code: 'COIN0001', name: '富豪一號' }], 2);
  const cmk = cp1.BT.openCreate({ targetCode: 'COIN0002', targetName: '挑戰二號' });
  // Check 5-coin wager checkbox
  const w5Btn = findAll(cmk, n => n.getAttribute('data-battle-wager') === '5')[0];
  w5Btn.click();
  findAll(cmk, n => n.getAttribute('data-battle-start') === '1')[0].click();
  await new Promise(r => setTimeout(r, 40));
  assert.strictEqual(cp1.state.coins, 10, 'Coins must NOT be deducted while still waiting for opponent');
  const cInv = findAll(cp2.body, n => n.getAttribute('data-battle-invite-banner'))[0];
  assert(cInv && cInv.textContent.includes('投入 5 金幣'), 'Invite banner must announce 5-coin wager');
  const cRoomId = cInv.getAttribute('data-battle-invite-banner');

  // cp2 only has 2 coins -> joining 5-coin battle must be blocked!
  const joinedPoor = await cp2.BT.joinRoom(cRoomId);
  assert.strictEqual(joinedPoor, false, 'Opponent with insufficient coins must be blocked from joining 5-coin battle');
  assert.strictEqual(cp2.state.coins, 2, 'Blocked opponent coins must stay untouched');

  // Give cp2 10 coins -> accepts & joins -> BOTH stake 5 coins (5 left each)!
  cp2.state.coins = 10;
  const joinedRich = await cp2.BT.joinRoom(cRoomId);
  assert.strictEqual(joinedRich, true, 'Opponent with enough coins must join 5-coin battle');
  await new Promise(r => setTimeout(r, 40));
  assert.strictEqual(cp1.state.coins, 5, 'Host must stake 5 coins on match start (10 -> 5)');
  assert.strictEqual(cp2.state.coins, 5, 'Guest must stake 5 coins on match start (10 -> 5)');

  // Settle PvP: cp1 scores 1, cp2 scores 0 -> cp1 wins 5 coins from cp2 (15 vs 5)!
  const s1 = cp1.BT._active(), s2 = cp2.BT._active();
  s1.roundAnimMs = 5; s2.roundAnimMs = 5;
  s1.myScore = 1; s1.oppScore = 0; s1.myDone = true; s1.oppDone = true; s1.renderSettlement();
  s2.myScore = 0; s2.oppScore = 1; s2.myDone = true; s2.oppDone = true; s2.renderSettlement();
  assert.strictEqual(cp1.state.coins, 15, 'PvP winner must take opponent 5 coins (10 + 5 = 15)');
  assert.strictEqual(cp2.state.coins, 5, 'PvP loser loses staked 5 coins (10 - 5 = 5)');
  cp1.BT.close();
  cp2.BT.close();

  // 9. Verify Pet Page tip line right under 我的寵物 header and above pet name chips!
  const tipIdx = uiSrc.indexOf('遊戲小tips: 進入房間讀書10分鐘不間斷可得金幣2塊');
  const renderPetIdx = uiSrc.indexOf('function renderPet()');
  const petChipsIdx = uiSrc.indexOf("var chips = h('div', { class: 'chips' });", renderPetIdx);
  assert(renderPetIdx > 0 && tipIdx > renderPetIdx && tipIdx < petChipsIdx, 'Pet page tip must appear at top of renderPet() above pet name chips');

  // 10. Verify #petModal (PetAsk confirmation dialog) z-index sits ABOVE pet-battle, pet-sync, and pet-leaderboard modals!
  const syncSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-sync.js'), 'utf8');
  const modalZ = Number((uiSrc.match(/#petModal\{[^}]*z-index:(\d+)/) || [])[1] || 0);
  const toastZ = Number((uiSrc.match(/#petToast\{[^}]*z-index:(\d+)/) || [])[1] || 0);
  const battleZ = Number((btSrc.match(/\.petbt-mask\{[^}]*z-index:(\d+)/) || [])[1] || 0);
  const syncZ = Number((syncSrc.match(/zIdx \|\| (\d+)/) || [])[1] || 0);
  assert(modalZ > battleZ && modalZ > syncZ && toastZ > modalZ, `Expected #petModal (${modalZ}) > battle (${battleZ}) & sync (${syncZ}), and #petToast (${toastZ}) > #petModal`);

  // 11. Verify 「切換為隨機測驗回顧」 button in top-right of battle review header & data handoff to openRandomQuizFromRecord!
  let capturedRqRec = null;
  let petUiClosed = 0;
  ctx.PetUI.close = () => { petUiClosed++; };
  ctx.openRandomQuizFromRecord = (r) => { capturedRqRec = r; return Promise.resolve(); };
  const sampleBattleRec = {
    id: 'RV_SWITCH_1', ts: Date.now(), oppName: '機器人', myScore: 1, oppScore: 1,
    reviewItems: [
      { round: 1, qIdx: 1, qid: 10, text: '題目一', options: { A: '甲', B: '乙', C: '丙', D: '丁' }, images: ['img1.jpg'], answerSet: ['A'], scope: { subj: '獸醫病理學', year: '115', roundLabel: '第一次' }, ans: 'A', correct: true, timeout: false },
      { round: 1, qIdx: 2, qid: 22, text: '題目二', options: { A: '1', B: '2', C: '3', D: '4' }, images: [], answerSet: ['C'], scope: { subj: '獸醫藥理學', year: '114', roundLabel: '第一次' }, ans: 'B', correct: false, timeout: false }
    ]
  };
  const revModal1 = BT.openReview(sampleBattleRec);
  const swBtnAll = findAll(revModal1, n => n.getAttribute('data-battle-switch-rq-review') === '1')[0];
  assert(swBtnAll && swBtnAll.textContent === '切換為隨機測驗回顧', 'Battle review header must render top-right 切換為隨機測驗回顧 button');
  swBtnAll.click();
  assert.strictEqual(petUiClosed, 1, 'Switching to random quiz review must close PetUI panel');
  assert(capturedRqRec && capturedRqRec.questions.length === 2, 'Default all-mode switch must pass all 2 battle questions');
  assert.strictEqual(capturedRqRec.questions[0].subj, '獸醫病理學');
  assert.strictEqual(capturedRqRec.questions[0].id, 10);
  assert.strictEqual(capturedRqRec.questions[0].userAns, 'A');
  assert.strictEqual(capturedRqRec.questions[0].correctAns, 'A');
  assert.strictEqual(capturedRqRec.questions[1].userAns, 'B');
  assert.strictEqual(capturedRqRec.questions[1].correctAns, 'C');
  assert.strictEqual(capturedRqRec.questions[1].fallback.text, '題目二');

  // Switch while filtered to 錯題／逾時 -> brings ONLY the wrong question into random quiz review!
  capturedRqRec = null;
  const revModal2 = BT.openReview(sampleBattleRec);
  const fWrongBtn = findAll(revModal2, n => n.getAttribute('data-battle-review-filter') === 'wrong')[0];
  fWrongBtn.click();
  const swBtnWrong = findAll(revModal2, n => n.getAttribute('data-battle-switch-rq-review') === '1')[0];
  swBtnWrong.click();
  assert(capturedRqRec && capturedRqRec.questions.length === 1, 'Wrong-filter switch must pass only the 1 wrong question');
  assert.strictEqual(capturedRqRec.questions[0].id, 22);
  assert.strictEqual(capturedRqRec.questions[0].userAns, 'B');
  assert.strictEqual(capturedRqRec.questions[0].correctAns, 'C');

  console.log('PASS: pet-battle (Battle Hub, review + switch to Random Quiz review, delete, 1/3/5 coin wager PvP/AI settlement, 30s wait screen, pet tip & modal z-index)');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
