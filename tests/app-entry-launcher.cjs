'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList() {
  const set = new Set();
  return { add: (c) => set.add(c), remove: (c) => set.delete(c), contains: (c) => set.has(c) };
}
function makeEl(tag, id) {
  let _text = '';
  return {
    tagName: tag.toUpperCase(), id: id || '', className: '', value: '',
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    classList: makeClassList(),
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return this.textContent; },
    set innerHTML(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get firstChild() { return this.children[0] || null; },
    get lastChild() { return this.children[this.children.length - 1] || null; },
    get childNodes() { return this.children; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    insertBefore(c, ref) { if (!c) return c; c.parentNode = this; const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, c); else this.children.push(c); return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    querySelector() { return null; },
    click() {
      const ev = { target: this, currentTarget: this, preventDefault() {}, stopPropagation() {} };
      if (typeof this.onclick === 'function') this.onclick(ev);
      (this.listeners.click || []).forEach((fn) => fn(ev));
    },
    focus() {}, select() {}, scrollTo() {}
  };
}
function findAll(root, pred, out = []) {
  if (!root) return out;
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(function run() {
  // 1. Verify index.html markup has entry overlay with both choices
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert(html.includes('id="appEntryOverlay"'), 'index.html must include #appEntryOverlay');
  assert(html.includes('id="entryBtnPet"') && html.includes('data-entry-choice="pet"'), 'index.html must include 我的寵物 entry button');
  assert(html.includes('id="entryBtnExam"') && html.includes('data-entry-choice="exam"'), 'index.html must include 歷屆考題 entry button');
  assert(html.includes('<b>我的寵物</b>'), 'Entry overlay must display 我的寵物');
  assert(html.includes('<b>歷屆考題</b>'), 'Entry overlay must display 歷屆考題');
  assert(html.includes('id="btnQuickPet"'), 'index.html must include #btnQuickPet quick switch button');

  // 2. Boot PetCore + PetStore + PetUI with #appEntryOverlay present in DOM
  const ls = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(ls, k) ? ls[k] : null),
    setItem: (k, v) => { ls[k] = String(v); },
    removeItem: (k) => { delete ls[k]; }
  };
  const body = makeEl('body');
  const overlay = makeEl('div', 'appEntryOverlay');
  const btnPet = makeEl('button', 'entryBtnPet');
  btnPet.textContent = '我的寵物';
  const btnExam = makeEl('button', 'entryBtnExam');
  btnExam.textContent = '歷屆考題';
  const btnQuickPet = makeEl('button', 'btnQuickPet');
  btnQuickPet.textContent = '我的寵物';
  overlay.appendChild(btnPet);
  overlay.appendChild(btnExam);
  body.appendChild(overlay);
  body.appendChild(btnQuickPet);

  const document = {
    readyState: 'complete',
    head: makeEl('head'),
    body,
    createElement: (tag) => makeEl(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [] }),
    getElementById(id) { return findAll(this.body, (n) => n.id === id)[0] || null; },
    addEventListener() {}
  };
  const win = {
    document, localStorage, navigator: {},
    CustomEvent: function (n, i) { return { type: n, detail: i && i.detail }; },
    dispatchEvent() {}, addEventListener() {}, removeEventListener() {},
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
  };
  win.window = win; win.globalThis = win;
  const ctx = Object.assign(win, { document, localStorage, console, Math, Date, Object, Array, String, Number, Boolean, Promise, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, setInterval: win.setInterval, clearInterval: win.clearInterval });

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-core.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-store.js'), 'utf8'), ctx);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-ui.js'), 'utf8'), ctx);

  // Entry overlay starts open on app launch
  assert.strictEqual(win.AppEntry.isOpen(), true, 'Entry overlay must be visible when opening app');
  assert.strictEqual(win.PetUI.isOpen(), false, 'PetUI must stay closed until chosen');

  // Choosing 歷屆考題 hides entry overlay and reveals exam UI
  btnExam.click();
  assert.strictEqual(win.AppEntry.isOpen(), false, 'Clicking 歷屆考題 must hide entry overlay');
  assert.strictEqual(win.PetUI.isOpen(), false, 'Clicking 歷屆考題 must keep PetUI closed');

  // Quick 我的寵物 button opens PetUI
  btnQuickPet.click();
  assert.strictEqual(win.PetUI.isOpen(), true, 'Clicking quick 我的寵物 button must open PetUI');

  // Reopening entry overlay closes PetUI, then clicking 我的寵物 opens PetUI & hides overlay
  win.AppEntry.open();
  assert.strictEqual(win.AppEntry.isOpen(), true, 'AppEntry.open() must show entry overlay');
  assert.strictEqual(win.PetUI.isOpen(), false, 'AppEntry.open() must close PetUI');
  btnPet.click();
  assert.strictEqual(win.AppEntry.isOpen(), false, 'Clicking 我的寵物 must hide entry overlay');
  assert.strictEqual(win.PetUI.isOpen(), true, 'Clicking 我的寵物 must open PetUI');

  // 3. Test early-click race guard (__openPetOnReady = true before PetUI loads)
  win.PetUI.close();
  win.AppEntry.open();
  win.__openPetOnReady = true;
  win.PetUI.init();
  assert.strictEqual(win.PetUI.isOpen(), true, 'Early click on 我的寵物 before PetUI init must auto-open PetUI on ready');
  assert.strictEqual(win.AppEntry.isOpen(), false, 'Entry overlay must close when PetUI opens');

  console.log('PASS: App entry launcher (我的寵物 / 歷屆考題) tests passed');
  process.exit(0);
})();
