'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
}
function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); _html = _text; this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = v == null ? '' : String(v); if (!_html) { _text = ''; this.children.length = 0; } },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get childNodes() { return this.children; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    removeEventListener() {},
    querySelector: () => null,
    click() {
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

(function run() {
  const ECPAY_URL = 'https://p.ecpay.com.tw/E4F33F4';

  // 1. Verify ECPay QR code PNG exists and is valid PNG
  const qrPath = path.join(__dirname, '..', 'icons', 'ecpay-donate-qr.png');
  assert(fs.existsSync(qrPath), 'icons/ecpay-donate-qr.png must exist');
  const buf = fs.readFileSync(qrPath);
  assert(buf.length > 1000 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47, 'ecpay-donate-qr.png must be a valid PNG');

  // 2. Verify index.html #contact-footer contains 聯絡我們, 負責人：余仁雋, gene22.tw@gmail.com, and 抖內我 link
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const footerMatch = html.match(/<footer id="contact-footer"[\s\S]*?<\/footer>/);
  assert(footerMatch, 'index.html must contain #contact-footer');
  const footer = footerMatch[0];
  assert(footer.includes('聯絡我們') && footer.includes('余仁雋'), 'Footer must contain 聯絡我們 & 余仁雋');
  assert(footer.includes('gene22.tw@gmail.com'), 'Footer must contain contact email');
  assert(footer.includes(ECPAY_URL) && footer.includes('抖內我'), 'Footer must contain 抖內我 hyperlink to ECPay');

  // 3. Verify pet-ui.js Owner tab has 抖內開發者 button below 清除單個寵物, opening ECPay modal
  const document = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || findAll(this.head, (n) => n.id === id)[0] || null; },
    querySelector: () => null,
    addEventListener() {}
  };
  let uiState = null;
  const win = {
    innerWidth: 1024, innerHeight: 768, document, navigator: {},
    PetStore: { load: () => uiState, save() {}, reset() {}, requestPersist() {} },
    Pet3D: { mount() {}, unmount() {}, stage: () => null },
    PetSocial: { status: () => 'ok', unread: () => false },
    PetAvatar: { preview: () => Promise.resolve({ update() {}, dispose() {} }) },
    addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
    CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
    setTimeout, clearTimeout
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, console, Math, Date, Object, Array, String, Number, Boolean, Promise });
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  uiState = win.PetCore.newState();
  uiState.owner = { name: 'Tester', level: 2, friendCode: 'ME001', look: { g: 'f' } };
  win.PetCore.adopt(uiState, 'shiba', '阿柴', 0, Date.now());
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);

  win.PetUI.open();
  const panel = document.getElementById('petPanel');
  findAll(panel, (n) => n.tagName === 'BUTTON' && (n.innerHTML || '').includes('飼主'))[0].click();

  const allBtns = findAll(panel, (n) => n.tagName === 'BUTTON');
  const delIdx = allBtns.findIndex((b) => b.getAttribute('data-delete-single-pet') === '1');
  const donIdx = allBtns.findIndex((b) => b.getAttribute('data-donate-btn') === '1');
  assert(delIdx >= 0 && donIdx > delIdx, '抖內開發者 button must be below 清除單個寵物');
  assert.strictEqual(allBtns[donIdx].textContent, '抖內開發者');

  allBtns[donIdx].click();
  const modal = document.getElementById('petModal');
  assert(modal && modal.getAttribute('data-donate-modal') === '1', 'ECPay donate modal should open');
  const link = findAll(modal, (n) => n.tagName === 'A' && n.getAttribute('data-donate-link') === '1')[0];
  assert(link && link.getAttribute('href') === ECPAY_URL, 'Donate button in modal must link to ECPay URL');
  const img = findAll(modal, (n) => n.tagName === 'IMG')[0];
  assert(img && img.getAttribute('src') === './icons/ecpay-donate-qr.png', 'Modal must render ECPay QR code image');

  findAll(modal, (n) => n.tagName === 'BUTTON' && n.textContent === '關閉')[0].click();
  assert.strictEqual(document.getElementById('petModal'), null);

  console.log('PASS: ECPay donate button (owner tab) & footer link tests passed');
  process.exit(0);
})();
