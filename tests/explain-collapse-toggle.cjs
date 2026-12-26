'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const appSrc = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

// 1. HTML structure checks
assert(indexHtml.includes('id="qExplainWrap"'), 'index.html must contain #qExplainWrap');
assert(indexHtml.includes('id="qExplainHead"'), 'index.html must contain #qExplainHead');
assert(indexHtml.includes('id="btnToggleExplain"'), 'index.html must contain #btnToggleExplain');
assert(indexHtml.includes('aria-controls="qExplain"'), '#btnToggleExplain must reference #qExplain via aria-controls');
assert(indexHtml.includes('id="qExplain"'), 'index.html must contain #qExplain');

// Show Answer button moved to question-card top-right, removed from left sidebar
const leftPanelMatch = indexHtml.match(/<aside class="left panel">[\s\S]*?<\/aside>/);
assert(leftPanelMatch, 'index.html must contain left sidebar');
assert(!leftPanelMatch[0].includes('id="showAns"'), 'showAns must be removed from left sidebar');
const qCardHeadMatch = indexHtml.match(/<div class="question-card-head">[\s\S]*?<\/div>\s*<div id="qText"/);
assert(qCardHeadMatch, 'question-card must contain .question-card-head right above #qText');
assert(qCardHeadMatch[0].includes('id="qNum"') && qCardHeadMatch[0].includes('id="showAns"') && qCardHeadMatch[0].includes('id="qShowAnsToggle"'),
  '.question-card-head must contain both #qNum and #qShowAnsToggle (#showAns)');

// 2. CSS layout & mobile layer safety checks
assert(/\.qexplain-wrap\s*\{[\s\S]*?box-sizing:\s*border-box;[\s\S]*?max-width:\s*100%;/.test(indexHtml),
  '.qexplain-wrap must set box-sizing: border-box and max-width: 100%');
assert(/\.qexplain-toggle\s*\{[\s\S]*?box-sizing:\s*border-box;[\s\S]*?max-width:\s*100%;/.test(indexHtml),
  '.qexplain-toggle must set box-sizing: border-box and max-width: 100%');
assert(/\.qexplain-wrap\.is-collapsed\s*\{/.test(indexHtml),
  'index.html must style .qexplain-wrap.is-collapsed');
assert(/\.qexplain-wrap\.is-collapsed\s+\.qexplain-head\s*\{[\s\S]*?margin-bottom:\s*0;/.test(indexHtml),
  'collapsed .qexplain-head must remove bottom margin');

// Ensure .qexplain-wrap / .qexplain-head / .qexplain-toggle do not introduce high z-index or fixed/sticky positioning
const qexplainCssStart = indexHtml.indexOf('/* 詳解外框 */');
const qexplainCssEnd = indexHtml.indexOf('/* 詳解內容本體 */');
assert(qexplainCssStart !== -1 && qexplainCssEnd > qexplainCssStart, 'Missing qexplain CSS section');
const qexplainCss = indexHtml.slice(qexplainCssStart, qexplainCssEnd);
assert(!/position\s*:\s*(fixed|sticky)/i.test(qexplainCss), 'qexplain header/wrap must stay in normal flow (no fixed/sticky)');
assert(!/z-index\s*:/i.test(qexplainCss), 'qexplain header/wrap must not set z-index that could interfere with mobile drawers/navrow');

// 3. Extract real JS logic from app.js and test state transitions + persistence
function extractBlock(src, startMarker, endMarker) {
  const s = src.indexOf(startMarker);
  assert(s !== -1, `Missing start marker: ${startMarker}`);
  const e = src.indexOf(endMarker, s);
  assert(e !== -1, `Missing end marker: ${endMarker}`);
  return src.slice(s, e);
}

const logicSrc = extractBlock(
  appSrc,
  "const EXPLAIN_COLLAPSED_KEY = 'ntuvm_explain_collapsed_v1';",
  'function renderProgressViewQuestionDirect(item)'
);

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(c) { set.add(c); },
    remove(c) { set.delete(c); },
    contains(c) { return set.has(c); },
    toggle(c, force) {
      if (force === undefined) {
        if (set.has(c)) { set.delete(c); return false; }
        set.add(c); return true;
      }
      if (force) { set.add(c); return true; }
      set.delete(c); return false;
    },
  };
}

function makeFakeElement(id, initialClasses = []) {
  const attrs = {};
  const listeners = {};
  return {
    id,
    classList: makeClassList(initialClasses),
    innerHTML: '',
    textContent: '',
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k]; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    click() {
      for (const fn of (listeners.click || [])) {
        fn({ stopPropagation() {}, target: { closest() { return null; } } });
      }
    },
  };
}

function createHarness(initialStoredValue) {
  const store = {};
  if (initialStoredValue !== undefined) {
    store['ntuvm_explain_collapsed_v1'] = initialStoredValue;
  }
  const labelEl = { textContent: '收合詳解' };
  const btnToggleExplain = makeFakeElement('btnToggleExplain');
  btnToggleExplain.querySelector = (sel) => (sel === '.qexplain-toggle-label' ? labelEl : null);
  const qExplainHead = makeFakeElement('qExplainHead');
  const qExplainWrap = makeFakeElement('qExplainWrap', ['hidden']);
  const qExplain = makeFakeElement('qExplain');

  let contrastCalls = 0;
  let clearContrastCalls = 0;

  const ctx = {
    localStorage: {
      getItem(k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem(k, v) { store[k] = String(v); },
    },
    qExplain,
    qExplainWrap,
    qExplainHead,
    btnToggleExplain,
    resolveExplainMediaSrc: (s) => s,
    neutralizeOfficeVML: () => {},
    clearExplainAutoContrast: () => { clearContrastCalls++; },
    autoFixExplanationContrast: () => { contrastCalls++; },
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(logicSrc, ctx);

  return {
    ctx,
    store,
    labelEl,
    btnToggleExplain,
    qExplainHead,
    qExplainWrap,
    qExplain,
    getContrastCalls: () => contrastCalls,
    getClearContrastCalls: () => clearContrastCalls,
  };
}

// Case A: Default (no localStorage) -> expanded, toggle collapses, persists across questions, re-expands with contrast refresh
{
  const h = createHarness(undefined);
  h.ctx.renderExplanation({ explanation: '<p>第1題詳解內容</p>' });
  assert.strictEqual(h.qExplainWrap.classList.contains('hidden'), false);
  assert.strictEqual(h.qExplainWrap.classList.contains('is-collapsed'), false);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), false);
  assert.strictEqual(h.btnToggleExplain.getAttribute('aria-expanded'), 'true');
  assert.strictEqual(h.labelEl.textContent, '收合詳解');
  assert.strictEqual(h.getContrastCalls(), 1);

  // Click button to collapse
  h.btnToggleExplain.click();
  assert.strictEqual(h.qExplainWrap.classList.contains('hidden'), false);
  assert.strictEqual(h.qExplainWrap.classList.contains('is-collapsed'), true);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), true);
  assert.strictEqual(h.btnToggleExplain.getAttribute('aria-expanded'), 'false');
  assert.strictEqual(h.labelEl.textContent, '展開詳解');
  assert.strictEqual(h.store['ntuvm_explain_collapsed_v1'], '1');

  // Switch to Q2 -> stays collapsed so user is not spoiled
  h.ctx.renderExplanation({ explanation: '<p>第2題詳解內容</p>' });
  assert.strictEqual(h.qExplainWrap.classList.contains('hidden'), false);
  assert.strictEqual(h.qExplainWrap.classList.contains('is-collapsed'), true);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), true);
  assert.strictEqual(h.qExplain.innerHTML, '<p>第2題詳解內容</p>');
  assert.strictEqual(h.getContrastCalls(), 1, 'should not run contrast fix while collapsed');

  // Click header bar to expand -> shows body and refreshes contrast
  h.qExplainHead.click();
  assert.strictEqual(h.qExplainWrap.classList.contains('is-collapsed'), false);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), false);
  assert.strictEqual(h.btnToggleExplain.getAttribute('aria-expanded'), 'true');
  assert.strictEqual(h.labelEl.textContent, '收合詳解');
  assert.strictEqual(h.store['ntuvm_explain_collapsed_v1'], '0');
  assert.strictEqual(h.getContrastCalls(), 2, 'must refresh contrast when expanding');

  // Question without explanation -> hides entire wrap
  h.ctx.renderExplanation({ explanation: '   ' });
  assert.strictEqual(h.qExplainWrap.classList.contains('hidden'), true);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), true);
  assert.strictEqual(h.qExplain.innerHTML, '');
  assert.strictEqual(h.getClearContrastCalls(), 1);
}

// Case B: Reloading with saved collapsed state ('1') starts collapsed
{
  const h = createHarness('1');
  h.ctx.renderExplanation({ explanation: '<p>重新整理後第1題詳解</p>' });
  assert.strictEqual(h.qExplainWrap.classList.contains('hidden'), false);
  assert.strictEqual(h.qExplainWrap.classList.contains('is-collapsed'), true);
  assert.strictEqual(h.qExplain.classList.contains('hidden'), true);
  assert.strictEqual(h.btnToggleExplain.getAttribute('aria-expanded'), 'false');
  assert.strictEqual(h.labelEl.textContent, '展開詳解');
}

console.log('PASS explain-collapse-toggle.cjs');
