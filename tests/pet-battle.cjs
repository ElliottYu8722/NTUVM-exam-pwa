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
    pets: []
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

  // Round 1 Q1: answer correctly
  const r1q1Ans = sampleQs[0].answerSet[0];
  const r1q1Btn = findAll(sess.card, n => n.getAttribute('data-battle-opt') === r1q1Ans)[0];
  assert(r1q1Btn, 'Option button must exist for R1Q1');
  r1q1Btn.click();
  await new Promise(r => setTimeout(r, 35));
  assert.strictEqual(sess.myScore, 1, 'Correct answer must increment score');
  assert.strictEqual(sess.curQIdx, 1, 'Should advance to Q2');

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
  const stats = BT.getStats();
  assert.deepStrictEqual(Object.assign({}, stats), { total: 1, wins: 1, losses: 0, draws: 0 });
  BT.close();

  // 5. Verify placement in Owner tab (pet-ui.js): 對戰記錄 MUST be right after 排行榜!
  const uiSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8');
  const lbIdx = uiSrc.indexOf("data-owner-leaderboard-card");
  const btIdx = uiSrc.indexOf("data-owner-battle-sec");
  const avIdx = uiSrc.indexOf("text: '飼主形象'");
  assert(lbIdx > 0 && btIdx > lbIdx && btIdx < avIdx, '對戰記錄 section in pet-ui.js Owner tab must be immediately after 排行榜');

  console.log('PASS: pet-battle (config 10/20/30s & 1/2/3 rounds, 2s Round 1/2/3 animations, auto-advance on timeout, winner settlement & owner battle history)');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
