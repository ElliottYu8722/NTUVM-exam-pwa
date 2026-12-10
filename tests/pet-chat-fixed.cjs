'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  return {
    tagName: tag.toUpperCase(), id: '', className: '', value: '', style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null, scrollTop: 0, scrollHeight: 300,
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { if (k === 'id') this.id = String(v); this.attrs[k] = String(v); },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    dispatch(type, ev) { (this.listeners[type] || []).forEach((fn) => fn(ev || { target: this, preventDefault() {}, stopPropagation() {} })); }
  };
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(function run() {
  const vvListeners = { resize: [], scroll: [] };
  const visualViewport = {
    width: 390, height: 844, offsetTop: 0, offsetLeft: 0,
    addEventListener(t, fn) { (vvListeners[t] = vvListeners[t] || []).push(fn); },
    removeEventListener(t, fn) { vvListeners[t] = (vvListeners[t] || []).filter((f) => f !== fn); }
  };
  let scrolledTo = null;
  const store = {};
  const doc = {
    head: makeEl('head'), body: makeEl('body'),
    createElement: (t) => makeEl(t),
    getElementById: (id) => findAll(doc.head, (n) => n.id === id)[0] || findAll(doc.body, (n) => n.id === id)[0] || null
  };
  const S = { owner: { name: 'Me', friendCode: 'AAAABBBB', look: {} }, pets: [], friends: [{ code: 'CCCCDDDD', name: 'Friend' }] };
  const win = {
    document: doc, visualViewport,
    localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = String(v); } },
    PetUI: { state: () => S, toast() {}, save() {}, tab: () => 'lobby', rerender() {} },
    scrollTo(x, y) { scrolledTo = [x, y]; },
    addEventListener() {}, removeEventListener() {},
    setTimeout: (fn) => { fn(); return 1; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise
  };
  win.window = win; win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-social.js'), 'utf8'), win);
  win.PetSocial.openChat('CCCCDDDD', 'Friend');

  const chat = doc.getElementById('petChat');
  assert(chat, 'Chat modal must open');
  assert.strictEqual(chat.style.height, '844px', 'Initial chat height should match visualViewport');
  assert.strictEqual(chat.style.top, '0px', 'Initial chat top should be 0px');
  assert.strictEqual(vvListeners.resize.length, 1, 'Should subscribe to visualViewport resize');
  assert.strictEqual(vvListeners.scroll.length, 1, 'Should subscribe to visualViewport scroll');

  // Simulate iOS soft keyboard opening: height shrinks to 460 and offsetTop jumps to 120
  visualViewport.height = 460;
  visualViewport.offsetTop = 120;
  vvListeners.resize.forEach((fn) => fn());
  assert.strictEqual(chat.style.height, '460px', 'Chat height must lock to keyboard-reduced visualViewport');
  assert.strictEqual(chat.style.top, '120px', 'Chat top must track visualViewport.offsetTop so it never drifts off-screen');

  // Focus input -> resets window scrollTo(0, 0) & keeps locked
  const inp = findAll(chat, (n) => n.tagName === 'INPUT')[0];
  inp.dispatch('focus');
  assert.deepStrictEqual(scrolledTo, [0, 0], 'Focusing chat input should reset document scroll to (0,0)');

  // Close chat -> cleans up visualViewport listeners
  win.PetSocial.closeChat();
  assert.strictEqual(vvListeners.resize.length, 0, 'closeChat must remove visualViewport resize listener');
  assert.strictEqual(vvListeners.scroll.length, 0, 'closeChat must remove visualViewport scroll listener');

  console.log('PASS: chat visualViewport fixed layout & keyboard stability tests passed');
})();
