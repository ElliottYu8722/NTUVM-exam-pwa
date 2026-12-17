'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0] || null; },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    click() { (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {}, stopPropagation() {} })); },
    querySelector(sel) {
      if (sel === '.pet-stage-slot') return findAll(this, (n) => n.className === 'pet-stage-slot')[0] || null;
      if (sel === '.acc-bd') return findAll(this, (n) => n.className === 'acc-bd')[0] || null;
      return null;
    },
    getBoundingClientRect() { return { top: 0, left: 0, width: 100, height: 100 }; },
    classList: { add() {}, remove() {} }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(function run() {
  const events = [];
  const doc = {
    readyState: 'complete', head: makeEl('head'), body: makeEl('body'),
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById: () => null, addEventListener() {}
  };
  const ctx = {
    document: doc,
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array,
    addEventListener() {},
    dispatchEvent(ev) { events.push(ev); },
    CustomEvent: function (name, opts) { return { type: name, detail: opts && opts.detail }; },
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  const C = ctx.PetCore;
  const S = C.newState();
  S.coins = 500;
  C.createOwner(S, 'Shopper');
  S.owner.level = 3;
  const dog = C.adopt(S, 'shiba', '柴柴', 100, Date.now()).pet;
  C.adopt(S, 'orange', '橘橘', 100, Date.now());

  ctx.PetStore = { load: () => S, save() {}, requestPersist() {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);

  ctx.PetUI.open();
  const shopNav = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.innerHTML && n.innerHTML.includes('商店'))[0];
  shopNav.click();

  // 1. Check CSS includes scrollable accordion body (.acc-bd with overflow-y:auto & max-height)
  const styleEl = findAll(doc.head, (n) => n.id === 'petStyle')[0];
  assert(styleEl && styleEl.textContent.includes('.acc-bd{max-height:') && styleEl.textContent.includes('overflow-y:auto'), 'Accordion body must have max-height and vertical scrollbar');

  // 2. Check 3D preview slot sits directly under 幫誰買東西 switcher
  const slot = findAll(doc.body, (n) => n.className === 'pet-stage-slot')[0];
  assert(slot, 'Shop must include .pet-stage-slot for 3D room preview');

  // 3. Initially ALL 4 categories are collapsed, with 衣服 at the very top
  const toggles = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.getAttribute('data-shop-toggle'));
  assert.strictEqual(toggles.length, 5, 'Dog shop should have 5 accordion sections (clothes, gear, toy, skill, feeder)');
  assert.strictEqual(toggles[0].getAttribute('data-shop-toggle'), 'clothes', '衣服 must be placed at the top');
  assert.strictEqual(findAll(doc.body, (n) => n.getAttribute('data-shop-body')).length, 0, 'All categories must start collapsed');

  // 4. Click 衣服 -> ONLY 衣服 expands
  findAll(doc.body, (n) => n.getAttribute('data-shop-toggle') === 'clothes')[0].click();
  let bodies = findAll(doc.body, (n) => n.getAttribute('data-shop-body'));
  assert.strictEqual(bodies.length, 1);
  assert.strictEqual(bodies[0].getAttribute('data-shop-body'), 'clothes');

  // 5. Preview unowned butterfly outfit BEFORE buying -> emits preview pet wearing butterfly, preserves .acc-bd scrollTop, real pet & coins unchanged!
  bodies[0].scrollTop = 180;
  events.length = 0;
  const bfPrevBtn = findAll(doc.body, (n) => n.getAttribute('data-preview') === 'clothes:butterfly')[0];
  assert(bfPrevBtn, 'Butterfly outfit must have a 預覽 button');
  bfPrevBtn.click();
  const bodiesAfterPrev = findAll(doc.body, (n) => n.getAttribute('data-shop-body'));
  assert.strictEqual(bodiesAfterPrev[0].scrollTop, 180, 'Clicking 預覽 must preserve clothes accordion scrollTop');
  const renderEv = events.find((e) => e.type === 'petui:render');
  assert(renderEv && renderEv.detail && renderEv.detail.preview, 'Preview click must emit preview pet to 3D stage');
  assert.strictEqual(renderEv.detail.preview.wear, 'butterfly', 'Preview pet should wear butterfly');
  assert.strictEqual(renderEv.detail.preview.items.clothes.butterfly, true, 'Preview pet should have butterfly enabled');
  assert.strictEqual(dog.wear, '', 'Real pet wear must remain unchanged during preview');
  assert.strictEqual(dog.items.clothes.butterfly, false, 'Real pet ownership must remain unchanged during preview');
  assert.strictEqual(S.coins, 500, 'Coins must not be deducted during preview');

  // Buy & wear butterfly -> scrollTop must STILL be preserved!
  dog.items.clothes.butterfly = true;
  ctx.PetUI.rerender();
  findAll(doc.body, (n) => n.getAttribute('data-shop-body'))[0].scrollTop = 210;
  const wearBtns = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.textContent === '穿上');
  assert(wearBtns.length > 0, 'Owned outfit should show 穿上 button');
  wearBtns[0].click();
  assert.strictEqual(findAll(doc.body, (n) => n.getAttribute('data-shop-body'))[0].scrollTop, 210, 'Clicking 穿上 must preserve clothes accordion scrollTop');

  // 6. Click 外出 -> 衣服 collapses, ONLY 外出 expands!
  findAll(doc.body, (n) => n.getAttribute('data-shop-toggle') === 'gear')[0].click();
  bodies = findAll(doc.body, (n) => n.getAttribute('data-shop-body'));
  assert.strictEqual(bodies.length, 1, 'Only one accordion section may be expanded at a time');
  assert.strictEqual(bodies[0].getAttribute('data-shop-body'), 'gear');

  // Preview stroller -> emits _previewStroller
  events.length = 0;
  findAll(doc.body, (n) => n.getAttribute('data-preview') === 'gear:stroller')[0].click();
  const stEv = events.find((e) => e.type === 'petui:render');
  assert(stEv && stEv.detail.preview && stEv.detail.preview._previewStroller === true, 'Stroller preview should set _previewStroller');

  // 7. Click 技能 -> expands ONLY 技能, and previewing spin emits trick action
  findAll(doc.body, (n) => n.getAttribute('data-shop-toggle') === 'skill')[0].click();
  bodies = findAll(doc.body, (n) => n.getAttribute('data-shop-body'));
  assert.strictEqual(bodies.length, 1);
  assert.strictEqual(bodies[0].getAttribute('data-shop-body'), 'skill');
  events.length = 0;
  findAll(doc.body, (n) => n.getAttribute('data-preview') === 'skill:spin')[0].click();
  assert(events.some((e) => e.type === 'petui:action' && e.detail && e.detail.type === 'trick' && e.detail.trick === 'spin'), 'Skill preview must play 3D trick animation');

  // 8. Click 技能 again -> collapses back to 0 open
  findAll(doc.body, (n) => n.getAttribute('data-shop-toggle') === 'skill')[0].click();
  assert.strictEqual(findAll(doc.body, (n) => n.getAttribute('data-shop-body')).length, 0, 'Clicking open header collapses it');

  console.log('PASS: shop accordion (collapsed default, exclusive expand, scroll) & 3D pre-purchase preview tests passed');
})();
