'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, checked: false, disabled: false,
    get childNodes() { return this.children; },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { if (k === 'id') this.id = String(v); this.attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    dispatch(type) { (this.listeners[type] || []).forEach((fn) => fn({ target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} })); },
    click() { this.dispatch('click'); },
    querySelector() { return null; },
    classList: { add() {}, remove() {} }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(async function run() {
  const doc = {
    readyState: 'complete', head: makeEl('head'), body: makeEl('body'),
    createElement: (t) => makeEl(t),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById: (id) => findAll(doc.body, (n) => n.id === id)[0] || null,
    addEventListener() {}
  };
  const ctx = {
    document: doc,
    console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array,
    addEventListener() {}, dispatchEvent() {}, CustomEvent: function () {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
  };
  ctx.window = ctx; ctx.globalThis = ctx;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  const C = ctx.PetCore;
  const S = C.newState();
  S.coins = 300;
  C.createOwner(S, 'Owner');
  S.owner.level = 3;
  const dog = C.adopt(S, 'shiba', '柴柴', 100, Date.now()).pet;
  const cat = C.adopt(S, 'orange', '橘橘', 100, Date.now()).pet;
  // Spend coins on cat (e.g., buy butterfly outfit 60 coins) -> remaining 240
  assert(C.buyItem(S, cat.id, 'butterfly').ok);
  assert.strictEqual(S.coins, 240);

  let saves = 0;
  ctx.PetStore = { load: () => S, save() { saves++; }, requestPersist() {} };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);

  ctx.PetUI.open();
  // Go to 飼主 tab
  const ownerNav = findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.innerHTML && n.innerHTML.includes('飼主'))[0];
  assert(ownerNav, 'Owner nav button should exist');
  ownerNav.click();

  // Button at bottom of Owner tab
  const delBtn = findAll(doc.body, (n) => n.getAttribute && n.getAttribute('data-delete-single-pet') === '1')[0];
  assert(delBtn, 'Owner tab must have single-pet delete button at bottom');
  assert(delBtn.textContent.includes('清除單個寵物') && delBtn.textContent.includes('已消耗金幣不退還'), 'Button text must mention non-refundable coins');

  // 1. Click button -> Layer 1 modal opens
  delBtn.click();
  let modal = doc.getElementById('petModal');
  assert(modal && modal.textContent.includes('選擇要清除的寵物'), 'Layer 1 pet picker modal must open');

  // Confirm without selecting -> stays open, no deletion
  findAll(modal, (n) => n.tagName === 'BUTTON' && n.textContent === '確認')[0].click();
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(S.pets.length, 2, 'Cannot delete without picking a pet');
  assert(doc.getElementById('petModal'), 'Layer 1 modal stays open when nothing selected');

  // 2. Select cat and confirm -> Layer 2 warning modal opens
  const catRadio = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-del-pet-id') === cat.id)[0];
  assert(catRadio, 'Cat radio option must exist');
  catRadio.checked = true;
  catRadio.dispatch('change');
  findAll(modal, (n) => n.tagName === 'BUTTON' && n.textContent === '確認')[0].click();
  await new Promise((r) => setImmediate(r));

  let modal2 = doc.getElementById('petModal');
  assert(modal2 && modal2.textContent.includes('刪了就不再有') && modal2.textContent.includes('確定嗎'), 'Layer 2 warning modal must warn data will be gone forever');

  // Cancel Layer 2 -> nothing deleted!
  findAll(modal2, (n) => n.tagName === 'BUTTON' && n.textContent === '取消')[0].click();
  await new Promise((r) => setImmediate(r));
  assert.strictEqual(S.pets.length, 2, 'Cancelling Layer 2 must not delete pet');

  // 3. Do it again and confirm Layer 2 -> deletes ONLY cat, coins remain 240 (no refund)
  findAll(doc.body, (n) => n.getAttribute && n.getAttribute('data-delete-single-pet') === '1')[0].click();
  modal = doc.getElementById('petModal');
  const catRadio2 = findAll(modal, (n) => n.getAttribute && n.getAttribute('data-del-pet-id') === cat.id)[0];
  catRadio2.checked = true;
  catRadio2.dispatch('change');
  findAll(modal, (n) => n.tagName === 'BUTTON' && n.textContent === '確認')[0].click();
  await new Promise((r) => setImmediate(r));

  modal2 = doc.getElementById('petModal');
  assert(modal2, 'Layer 2 warning should appear again');
  saves = 0;
  findAll(modal2, (n) => n.tagName === 'BUTTON' && n.textContent === '確定刪除')[0].click();
  await new Promise((r) => setImmediate(r));

  assert.strictEqual(S.pets.length, 1, 'Only the chosen pet should be deleted');
  assert.strictEqual(S.pets[0].id, dog.id, 'Remaining pet should be dog');
  assert.strictEqual(S.coins, 240, 'Spent coins must NOT be refunded');
  assert(saves > 0, 'State should be saved after deletion');

  console.log('PASS: owner single-pet delete with 2-layer confirmation & non-refundable coins tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
