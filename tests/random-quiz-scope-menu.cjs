'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    type: '',
    value: '',
    checked: false,
    style: { cssText: '' },
    dataset: {},
    children: [],
    attrs: {},
    listeners: {},
    parentNode: null,
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); _html = _text; this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = v == null ? '' : String(v); if (!_html) { _text = ''; this.children.length = 0; } },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    dispatchChange() { (this.listeners.change || []).forEach((fn) => fn({ target: this })); },
    click() {
      if (this.tagName === 'INPUT' && this.type === 'checkbox') {
        this.checked = !this.checked;
        this.dispatchChange();
        return;
      }
      if (typeof this.onclick === 'function') this.onclick({ target: this, stopPropagation() {}, preventDefault() {} });
      (this.listeners.click || []).forEach((fn) => fn({ target: this, stopPropagation() {}, preventDefault() {} }));
    }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(async function run() {
  // Syntax check full app.js first via vm.Script
  const appSrc = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  new vm.Script(appSrc, { filename: 'app.js' });

  // Extract openRandomQuizPrepOverlay block cleanly from app.js
  const startIdx = appSrc.indexOf("const RQ_SCOPE_PREF_KEY = 'ntuvm_rq_scope_v1';");
  const endIdx = appSrc.indexOf('// 初始化隨機測驗紀錄', startIdx);
  assert(startIdx > 0 && endIdx > startIdx, 'Could not locate openRandomQuizPrepOverlay in app.js');
  const fnSrc = appSrc.slice(startIdx, endIdx);

  const store = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  const document = {
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || null; }
  };

  const subjectSel = {
    value: '獸醫病理學',
    options: [
      { value: '獸醫病理學', textContent: '獸醫病理學' },
      { value: '獸醫藥理學', textContent: '獸醫藥理學' },
      { value: '獸醫實驗診斷學', textContent: '獸醫實驗診斷學' },
      { value: '獸醫普通疾病學', textContent: '獸醫普通疾病學' },
      { value: '獸醫傳染病學', textContent: '獸醫傳染病學' },
      { value: '獸醫公共衛生學', textContent: '獸醫公共衛生學' }
    ]
  };
  const yearSel = {
    value: '114',
    options: ['114', '113', '112', '111', '110', '109'].map((y) => ({ value: y, textContent: y }))
  };

  let lastBuildCall = null;
  let lastOverlayQs = null;
  let lastAlert = '';
  let noDupFlag = false;

  const ctx = {
    document, localStorage, subjectSel, yearSel,
    RQ_DRAWN_KEY: 'rq_drawn',
    ensureRandomQuizStyle() {},
    loadRandomQuizRecords() {},
    rqNoDup: () => noDupFlag,
    rqSetNoDup: (v) => { noDupFlag = !!v; },
    rqLoadDrawn: () => ({}),
    rqToast() {},
    rqPickQuestions: { exhausted: false },
    showRandomQuizLoading() {},
    hideRandomQuizLoading() {},
    openRandomQuizRecordsOverlay() {},
    openRandomQuizOverlay(qs) { lastOverlayQs = qs; },
    async buildCrossVolumeQuizQuestions(n, opts) {
      lastBuildCall = { n, opts };
      return [{ id: 'q1' }];
    },
    alert(m) { lastAlert = m; },
    window: { confirm: () => true },
    console, Math, Date, Object, Array, String, Number, Boolean, Set, Map, JSON, Promise
  };

  vm.runInNewContext(fnSrc, ctx);

  // 1. Open prep overlay -> Subject button shows explicit name (NOT 本科目) & Year button shows explicit year on same row
  ctx.openRandomQuizPrepOverlay();
  const mask = document.getElementById('random-quiz-prep-mask');
  assert(mask, 'Prep modal should open');
  const btnSubj = findAll(mask, (n) => n.getAttribute && n.getAttribute('data-rq-subj-btn') === '1')[0];
  const btnYear = findAll(mask, (n) => n.getAttribute && n.getAttribute('data-rq-year-btn') === '1')[0];
  assert(btnSubj && btnYear, 'Both subject and year dropdown triggers must exist');
  assert.strictEqual(btnSubj.parentNode, btnYear.parentNode, 'Subject and Year buttons must be on the same horizontal row');
  assert(!btnSubj.textContent.includes('本科目'), 'Subject button must NOT say generic 本科目');
  assert(btnSubj.textContent.includes('獸醫病理學'), 'Subject button must show explicit current subject');
  assert(btnYear.textContent.includes('114年'), 'Year button must show explicit current year immediately');

  // 2. Single-select subject switch: click subject button -> pick 獸醫藥理學 -> updates button & auto-closes
  btnSubj.click();
  const subjPanel = document.getElementById('rq-subject-panel');
  assert.strictEqual(subjPanel.style.display, 'flex', 'Subject panel opens on click');
  const pharmBtn = findAll(subjPanel, (n) => n.getAttribute && n.getAttribute('data-rq-subj-item') === '獸醫藥理學')[0];
  assert(pharmBtn, 'Subject panel should list 獸醫藥理學');
  pharmBtn.click();
  assert(btnSubj.textContent.includes('獸醫藥理學'), 'Button should update to 獸醫藥理學');
  assert.strictEqual(subjPanel.style.display, 'none', 'Single-select should auto-close subject panel');

  // 3. Multi-select subjects: open -> check 複選 -> check 獸醫傳染病學 -> 2 selected; check 全選 -> all 6 selected
  btnSubj.click();
  const subjMultiCb = findAll(subjPanel, (n) => n.getAttribute && n.getAttribute('data-rq-subj-multi') === '1')[0];
  const subjAllCb = findAll(subjPanel, (n) => n.getAttribute && n.getAttribute('data-rq-subj-all') === '1')[0];
  assert(subjMultiCb && subjAllCb, 'Subject panel must have 複選 and 全選 checkboxes');
  subjMultiCb.click();
  const infLabel = findAll(subjPanel, (n) => n.getAttribute && n.getAttribute('data-rq-subj-item') === '獸醫傳染病學')[0];
  const infCb = findAll(infLabel, (n) => n.tagName === 'INPUT')[0];
  infCb.click();
  assert(btnSubj.textContent.includes('已選 2 科'), 'Should show 已選 2 科');
  assert.strictEqual(subjPanel.style.display, 'flex', 'Multi-select should keep panel open');
  subjAllCb.click();
  assert(btnSubj.textContent.includes('全部科目（6科）'), '全選 should select all 6 subjects');

  // 4. Click Year button -> closes subject panel & opens year panel; single-select switches year & auto-closes
  btnYear.click();
  const yearPanel = document.getElementById('rq-year-panel');
  assert.strictEqual(subjPanel.style.display, 'none', 'Opening year panel closes subject panel');
  assert.strictEqual(yearPanel.style.display, 'flex', 'Year panel opens on click');
  const y112Btn = findAll(yearPanel, (n) => n.getAttribute && n.getAttribute('data-rq-year-item') === '112')[0];
  assert(y112Btn, 'Year panel should list 112年');
  y112Btn.click();
  assert(btnYear.textContent.includes('112年'), 'Year button should update to 112年');
  assert.strictEqual(yearPanel.style.display, 'none', 'Single-select year should auto-close panel');

  // 5. Year multi-select & select all & 近三年 preset
  btnYear.click();
  const yearMultiCb = findAll(yearPanel, (n) => n.getAttribute && n.getAttribute('data-rq-year-multi') === '1')[0];
  const yearAllCb = findAll(yearPanel, (n) => n.getAttribute && n.getAttribute('data-rq-year-all') === '1')[0];
  assert(yearMultiCb && yearAllCb, 'Year panel must have 複選 and 全選 checkboxes');
  yearMultiCb.click();
  const y113Label = findAll(yearPanel, (n) => n.getAttribute && n.getAttribute('data-rq-year-item') === '113')[0];
  findAll(y113Label, (n) => n.tagName === 'INPUT')[0].click();
  assert(btnYear.textContent.includes('112–113年'), 'Consecutive years should format as 112–113年');
  yearAllCb.click();
  assert(btnYear.textContent.includes('全部年份'), 'Year 全選 should select all years');
  const preset3 = findAll(yearPanel, (n) => n.getAttribute && n.getAttribute('data-rq-year-preset') === '近三年')[0];
  preset3.click();
  assert(btnYear.textContent.includes('112–114年'), '近三年 preset should pick 112–114年');

  // 6. Click 5 questions -> invokes buildCrossVolumeQuizQuestions with exact selected subjects (6) and years (112, 113, 114)
  const btn5 = findAll(mask, (n) => n.getAttribute && n.getAttribute('data-rq-count') === '5')[0];
  await btn5.onclick();
  assert(lastBuildCall, 'Clicking count should start drawing questions');
  assert.strictEqual(lastBuildCall.n, 5);
  assert.strictEqual(lastBuildCall.opts.subjects.length, 6);
  assert.deepStrictEqual(lastBuildCall.opts.years.slice().sort(), ['112', '113', '114']);
  assert(lastOverlayQs && lastOverlayQs.length === 1);

  // 7. Re-opening prep modal without changing main-page subjectSel/yearSel remembers last custom selection!
  ctx.openRandomQuizPrepOverlay();
  const mask2 = document.getElementById('random-quiz-prep-mask');
  const btnSubj2 = findAll(mask2, (n) => n.getAttribute && n.getAttribute('data-rq-subj-btn') === '1')[0];
  const btnYear2 = findAll(mask2, (n) => n.getAttribute && n.getAttribute('data-rq-year-btn') === '1')[0];
  assert(btnSubj2.textContent.includes('全部科目（6科）'), 'Should remember custom subjects across consecutive quizzes');
  assert(btnYear2.textContent.includes('112–114年'), 'Should remember custom years across consecutive quizzes');

  // 8. If main-page subjectSel changes, next open follows the newly chosen subject!
  subjectSel.value = '獸醫普通疾病學';
  ctx.openRandomQuizPrepOverlay();
  const mask3 = document.getElementById('random-quiz-prep-mask');
  const btnSubj3 = findAll(mask3, (n) => n.getAttribute && n.getAttribute('data-rq-subj-btn') === '1')[0];
  assert(btnSubj3.textContent.includes('獸醫普通疾病學'), 'Should follow main-page subject when user switches subjectSel');

  console.log('PASS: random quiz explicit subject/year dropdowns (single/multi/select-all + scope memory) tests passed');
  process.exit(0);
})().catch((e) => {
  console.error('FAIL: random-quiz-scope-menu.cjs', e);
  process.exit(1);
});
