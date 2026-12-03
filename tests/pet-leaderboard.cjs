'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, disabled: false,
    get textContent() { return this.children.length ? _text + this.children.map(c => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    click() { if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {}, preventDefault() {} }); }
  };
  return el;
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
  const docs = {};
  const fakeDb = {
    collection(col) {
      return {
        doc(id) {
          const key = col + '/' + id;
          return {
            get: async () => ({ exists: !!docs[key], data: () => docs[key] }),
            set: async (data, opts) => {
              if (opts && opts.merge && docs[key]) {
                const prev = docs[key];
                const merged = Object.assign({}, prev, data);
                if (prev.entries && data.entries) merged.entries = Object.assign({}, prev.entries, data.entries);
                docs[key] = merged;
              } else {
                docs[key] = JSON.parse(JSON.stringify(data));
              }
            }
          };
        }
      };
    }
  };

  // Seed progress stars for our player (1500 questions * 3 stars = 4500 stars -> ~12.02%)
  const stars = {};
  for (let i = 1; i <= 1500; i++) stars['獸醫病理學|115|第一次|' + i] = 3;
  store['ntuvm-progress-stars-v1'] = JSON.stringify(stars);

  const state = {
    owner: { name: '小明飼主', friendCode: 'ME0001', look: {} },
    pets: [{ id: 'p1', name: '柴柴', breedId: 'shiba' }],
    quizSeen: {}
  };
  const titleEvents = [];
  const published = [];
  const head = makeEl('head');
  const body = makeEl('body');

  const win = {
    db: fakeDb,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    PetUI: { state: () => state, toast() {}, rerender() {} },
    PetStore: { save() {} },
    PetSocial: { publish: (extra) => published.push(extra) },
    PetAvatar: {
      goldTitle: (txt) => ({
        userData: { isGoldTitle: true, titleText: txt },
        position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
        scale: { x: 1, y: 1, z: 1, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }
      })
    },
    CustomEvent: function (type, opts) { this.type = type; this.detail = opts && opts.detail; },
    dispatchEvent(ev) { if (ev.type === 'petleaderboard:title') titleEvents.push(ev.detail); },
    addEventListener() {}, removeEventListener() {},
    setInterval: () => 1, clearInterval() {}, setTimeout, clearTimeout,
    document: { readyState: 'complete', head, body, createElement: makeEl, addEventListener() {} }
  };
  const ctx = vm.createContext(Object.assign({}, win, {
    console, Math, Date, Number, String, Object, Array, Set, Map, Promise, JSON, parseInt, parseFloat, isNaN, isFinite
  }));
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'pet-leaderboard.js'), 'utf8'), ctx);
  const LB = ctx.PetLeaderboard;
  assert(LB, 'PetLeaderboard must attach to window');

  // 1. Weekly info format: 第幾月的第幾週
  const wMon = LB.getWeekInfo(new Date(2026, 11, 7).getTime()); // Mon Dec 7 2026 -> 12月第1週
  const wSun = LB.getWeekInfo(new Date(2026, 11, 13).getTime()); // Sun Dec 13 2026 -> same week!
  assert.strictEqual(wMon.weekKey, wSun.weekKey, 'Mon and Sun of same week must share weekKey');
  assert.strictEqual(wMon.weekLabel, '12月第1週');

  // Seed 3 other players in current week (using 8-char Firestore-compatible petLobby doc ID)
  const curInfo = LB.getWeekInfo();
  const curDocId = LB._weekDocId(curInfo);
  assert(/^[A-Z0-9]{8}$/.test(curDocId), `Expected 8-char petLobby docId, got ${curDocId}`);
  docs['petLobby/' + curDocId] = {
    kind: 'leaderboard',
    weekKey: curInfo.weekKey,
    weekLabel: curInfo.weekLabel,
    ts: Date.now(),
    updatedAt: Date.now(),
    entries: {
      P_LOW: { code: 'P_LOW', name: '低分玩家', rate: 5.5, stars: 2059, weekLabel: curInfo.weekLabel, joinedAt: 100 },
      P_TOP: { code: 'P_TOP', name: '學霸冠軍', rate: 62.5, stars: 23400, weekLabel: curInfo.weekLabel, joinedAt: 101 },
      P_MID: { code: 'P_MID', name: '穩定第二', rate: 25.0, stars: 9360, weekLabel: curInfo.weekLabel, joinedAt: 102 },
      P_FOUR: { code: 'P_FOUR', name: '第四名', rate: 1.0, stars: 374, weekLabel: curInfo.weekLabel, joinedAt: 103 },
    }
  };

  // 2. Open leaderboard BEFORE joining -> sees others, NO winner toggle button, NO 觀戰模式 wording!
  const mk = LB.open();
  await new Promise(r => setTimeout(r, 20));
  assert.strictEqual(LB.isJoined(curInfo.weekKey), false, 'Should not be joined before clicking 參加排行榜');
  const joinBtns = findAll(mk, n => n.getAttribute('data-lb-join') === '1');
  assert.strictEqual(joinBtns.length, 1, 'Must show 參加排行榜 button when not joined');
  assert.strictEqual(findAll(mk, n => n.getAttribute('data-lb-title-toggle') === '1').length, 0, 'Non-winner must NOT see title show/hide button');

  // Check table headers, no Olympic logos/rings/text, and no 觀戰模式 wording
  const thTexts = findAll(mk, n => n.tagName === 'TH').map(n => n.textContent);
  assert.deepStrictEqual(thTexts, ['名次', '飼主名稱', '作答完成率', '週次'], 'Table must have required 4 columns');
  const fullText = mk.textContent;
  assert(fullText.includes(curInfo.weekLabel), 'Leaderboard must display 第幾月的第幾週');
  assert(!/奧運|olympic/i.test(fullText), 'Must NOT include Olympic branding/text');
  assert(!/觀戰模式|點進入可參加/.test(fullText), 'Must NOT include 觀戰模式 or verbose prompt wording');
  assert(fullText.includes('學霸冠軍') && fullText.includes('穩定第二'), 'Must see existing ranked players');

  // 3. Click 參加排行榜 -> enters ranking at Rank 3 (62.5 > 25.0 > 12.02 > 5.5 > 1.0) & writes valid ts!
  joinBtns[0].click();
  await new Promise(r => setTimeout(r, 30));
  assert.strictEqual(LB.isJoined(curInfo.weekKey), true, 'Clicking join must enroll player');
  assert(typeof docs['petLobby/' + curDocId].ts === 'number', 'Firestore petLobby doc must include numeric ts');
  const award3 = LB.getMyAward();
  assert(award3 && award3.rank === 3 && award3.title === '排行榜第三名', `Expected rank 3 (排行榜第三名), got ${JSON.stringify(award3)}`);
  assert.strictEqual(LB.getActiveTitle(), '排行榜第三名');

  // Winner-only toggle button must NOW appear inside leaderboard!
  const tgBtns = findAll(mk, n => n.getAttribute('data-lb-title-toggle') === '1');
  assert.strictEqual(tgBtns.length, 1, 'Top 3 winner must see title toggle button inside leaderboard');

  // 4. Toggle OFF -> title hides and broadcasts event
  tgBtns[0].click();
  assert.strictEqual(LB.isTitleVisible(), false);
  assert.strictEqual(LB.getActiveTitle(), '');
  assert(titleEvents.some(e => e.title === ''), 'Hiding title must broadcast empty title event');

  // Toggle ON -> title reappears
  const tgBtns2 = findAll(mk, n => n.getAttribute('data-lb-title-toggle') === '1');
  tgBtns2[0].click();
  assert.strictEqual(LB.isTitleVisible(), true);
  assert.strictEqual(LB.getActiveTitle(), '排行榜第三名');

  // 5. Test syncGoldSprite attach & remove on a 3D avatar root
  const mockRoot = { children: [], add(c) { this.children.push(c); }, remove(c) { this.children = this.children.filter(x => x !== c); } };
  LB.syncGoldSprite(mockRoot, '排行榜第一名', 2.3);
  assert.strictEqual(mockRoot.children.length, 1);
  assert.strictEqual(mockRoot.children[0].userData.titleText, '排行榜第一名');
  LB.syncGoldSprite(mockRoot, '', 2.3);
  assert.strictEqual(mockRoot.children.length, 0, 'Empty title must remove gold sprite');

  // 6. Verify if player drops to Rank 4, winner toggle button disappears!
  docs['petLobby/' + curDocId].entries.P_NEW = { code: 'P_NEW', name: '新強者', rate: 30.0, stars: 11232, weekLabel: curInfo.weekLabel, joinedAt: 105 };
  await LB.fetchWeek(curInfo);
  assert.strictEqual(LB.getMyAward(), null, 'Rank 4 player must not have Top 3 award');
  assert.strictEqual(LB.getActiveTitle(), '');
  LB.open();
  await new Promise(r => setTimeout(r, 20));
  const mk2 = body.children[body.children.length - 1];
  assert.strictEqual(findAll(mk2, n => n.getAttribute('data-lb-title-toggle') === '1').length, 0, 'Rank 4 player must NOT see title toggle button');

  // 7. Test Battle Wins Leaderboard (對戰排行榜): opt-in, ranking by wins, exact Top 3 titles!
  assert.deepStrictEqual(Object.assign({}, LB.BATTLE_TITLES), {
    1: '對戰排行 第一名',
    2: '對戰排行 第二名',
    3: '對戰排行 第三名'
  }, 'Battle leaderboard titles must match exact user specification');
  assert(/^[A-Z0-9]{8}$/.test(LB.BATTLE_LB_DOC_ID), 'Battle leaderboard doc ID must be 8-char [A-Z0-9]{8}');

  // Seed battle records for our player: 10 wins, 2 losses, 1 draw
  const myBattleRecs = [];
  for (let i = 0; i < 10; i++) myBattleRecs.push({ id: 'w' + i, result: 'win' });
  for (let i = 0; i < 2; i++) myBattleRecs.push({ id: 'l' + i, result: 'lose' });
  myBattleRecs.push({ id: 'd0', result: 'draw' });
  state.battleRecords = myBattleRecs;

  // Seed 3 other players in battle leaderboard (15 wins, 7 wins, 2 wins)
  docs['petLobby/' + LB.BATTLE_LB_DOC_ID] = {
    kind: 'battle_leaderboard',
    ts: Date.now(),
    updatedAt: Date.now(),
    entries: {
      B_CHAMP: { code: 'B_CHAMP', name: '常勝將軍', wins: 15, losses: 1, draws: 0, total: 16, joinedAt: 100 },
      B_TWO: { code: 'B_TWO', name: '對戰好手', wins: 7, losses: 3, draws: 0, total: 10, joinedAt: 101 },
      B_LOW: { code: 'B_LOW', name: '新手挑戰者', wins: 2, losses: 5, draws: 1, total: 8, joinedAt: 102 }
    }
  };

  // Switch to 對戰排行榜 tab in modal
  const bTab = findAll(mk2, n => n.getAttribute('data-lb-board') === 'battle')[0];
  assert(bTab && bTab.textContent === '對戰排行榜', 'Leaderboard modal must have 對戰排行榜 tab');
  bTab.click();
  await new Promise(r => setTimeout(r, 30));

  assert.strictEqual(LB.isBattleJoined(), false, 'Should not be joined to battle leaderboard before clicking join');
  const bThs = findAll(mk2, n => n.tagName === 'TH').map(n => n.textContent);
  assert.deepStrictEqual(bThs, ['名次', '飼主名稱', '勝場', '戰績'], 'Battle leaderboard table must show 名次/飼主名稱/勝場/戰績');
  const bJoinBtn = findAll(mk2, n => n.getAttribute('data-lb-battle-join') === '1')[0];
  assert(bJoinBtn && bJoinBtn.textContent === '參加對戰排行榜', 'Must show 參加對戰排行榜 button before joining');

  // Click 參加對戰排行榜 -> enters at Rank 2 (15 > 10 > 7 > 2) and earns 對戰排行 第二名!
  bJoinBtn.click();
  await new Promise(r => setTimeout(r, 30));
  assert.strictEqual(LB.isBattleJoined(), true, 'Clicking join must enroll player in 對戰排行榜');
  assert(typeof docs['petLobby/' + LB.BATTLE_LB_DOC_ID].ts === 'number', 'Battle leaderboard doc must include numeric ts');
  const bAward2 = LB.getMyBattleAward();
  assert(bAward2 && bAward2.rank === 2 && bAward2.title === '對戰排行 第二名', `Expected rank 2 (對戰排行 第二名), got ${JSON.stringify(bAward2)}`);
  assert.strictEqual(LB.getActiveTitle(), '對戰排行 第二名', 'Active gold title should reflect 對戰排行 第二名');
  assert(mk2.textContent.includes('對戰排行 第一名') && mk2.textContent.includes('對戰排行 第二名') && mk2.textContent.includes('對戰排行 第三名'), 'Battle leaderboard must display all three battle titles');

  // Win 6 more matches (total 16 wins) & sync -> rises to Rank 1 (對戰排行 第一名)!
  for (let i = 0; i < 6; i++) state.battleRecords.push({ id: 'w_more_' + i, result: 'win' });
  await LB.syncBattleIfJoined();
  const bAward1 = LB.getMyBattleAward();
  assert(bAward1 && bAward1.rank === 1 && bAward1.title === '對戰排行 第一名', `Expected rank 1 (對戰排行 第一名), got ${JSON.stringify(bAward1)}`);
  assert.strictEqual(LB.getActiveTitle(), '對戰排行 第一名');

  // 8. Verify pet-ui.js Owner tab has clean 排行榜 entry button (no 觀戰模式 / no 點進入可參加)
  const uiSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8');
  assert(uiSrc.includes('data-open-leaderboard'), 'Owner tab in pet-ui.js must include leaderboard entry');
  assert(uiSrc.includes("text: '排行榜'"), 'Owner tab leaderboard button must be labeled 排行榜');
  assert(!uiSrc.includes('觀戰模式') && !uiSrc.includes('點進入可參加'), 'Owner tab must not include 觀戰模式 or 點進入可參加');
  const lobbySrc = fs.readFileSync(path.join(__dirname, '..', 'pet-lobby.js'), 'utf8');
  const roomSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-room.js'), 'utf8');
  const playSrc = fs.readFileSync(path.join(__dirname, '..', 'pet-play.js'), 'utf8');
  assert(lobbySrc.includes('syncGoldSprite') && lobbySrc.includes('petleaderboard:title'), 'Lobby must show & live-toggle gold title');
  assert(roomSrc.includes('syncGoldSprite') && roomSrc.includes('petleaderboard:title'), 'Room must show & live-toggle gold title');
  assert(playSrc.includes('syncGoldSprite') && playSrc.includes('petleaderboard:title'), 'Walk/Play must show & live-toggle gold title');

  console.log('PASS: pet-leaderboard (weekly opt-in rankings, Top 3 glowing gold titles across Lobby/Walk/Room, winner-only toggle)');
})().catch(e => {
  console.error(e);
  process.exit(1);
});
