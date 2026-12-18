#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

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
    click() {
      if (this.attrs.disabled != null) return;
      (this.listeners.click || []).forEach((fn) => fn({ target: this, preventDefault() {}, stopPropagation() {} }));
    },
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

// 1. Core logic tests: max 5 feeders, refill requires >= 1 feeder, capacity clamp, manual dispense, cross-day auto-feeding
const doc = {
  readyState: 'complete', head: makeEl('head'), body: makeEl('body'),
  createElement: (t) => makeEl(t),
  createTextNode: (t) => ({ nodeType: 3, textContent: String(t), children: [], getAttribute: () => null }),
  getElementById: () => null, addEventListener() {}
};
const events = [];
const ctx = {
  document: doc,
  console, Math, Date, Object, Array, String, Number, Boolean, Promise, Uint8Array, Uint32Array,
  addEventListener() {},
  dispatchEvent(ev) { events.push(ev); },
  CustomEvent: function (name, opts) { return { type: name, detail: opts && opts.detail }; },
  setTimeout: (fn) => { fn(); return 1; }, clearTimeout() {}, setInterval: () => 1, clearInterval() {}
};
ctx.window = ctx; ctx.globalThis = ctx;

vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-core.js'), 'utf8'), ctx, { filename: 'pet-core.js' });
const C = ctx.PetCore;
assert.strictEqual(C.AUTO_FEEDER.maxCount, 5, 'Max auto-feeders must be 5');
assert(C.AUTO_FEEDER.price >= 15 && C.AUTO_FEEDER.price <= 30, 'Auto-feeder price should be reasonable');

const t0 = new Date(2026, 11, 17, 10, 0, 0).getTime();
const S = C.newState();
S.coins = 500;
C.createOwner(S, '飼主');
const dog = C.adopt(S, 'shiba', '阿柴', 365, t0).pet;

// Cannot refill before owning a feeder
const rNoFeeder = C.refillAutoFeeder(S, dog.id, 'small');
assert.strictEqual(rNoFeeder.ok, false, 'Cannot refill before buying an auto-feeder');

// Buy 1..5 feeders, 6th must fail
for (let i = 1; i <= 5; i++) {
  const b = C.buyAutoFeeder(S, dog.id);
  assert.strictEqual(b.ok, true, `Buying feeder #${i} should succeed: ${b.msg}`);
  assert.strictEqual(dog.autoFeeder.count, i);
  assert.strictEqual(C.autoFeederCap(dog), i * C.AUTO_FEEDER.capPerUnit);
}
const b6 = C.buyAutoFeeder(S, dog.id);
assert.strictEqual(b6.ok, false, '6th auto-feeder must be rejected (max 5)');
assert.strictEqual(dog.autoFeeder.count, 5);

// Refill with small (+5), medium (+15), large (+30), large (+30 -> capped at 75)
const rf1 = C.refillAutoFeeder(S, dog.id, 'small', t0);
assert(rf1.ok && dog.autoFeeder.food === 5, 'Small pack adds 5');
assert.strictEqual(dog.autoFeeder.lastFeedTs, t0, 'First refill anchors lastFeedTs to now');
const rf2 = C.refillAutoFeeder(S, dog.id, 'medium', t0);
assert(rf2.ok && dog.autoFeeder.food === 20, 'Medium pack adds 15 -> 20');
const rf3 = C.refillAutoFeeder(S, dog.id, 'large', t0);
assert(rf3.ok && dog.autoFeeder.food === 50, 'Large pack adds 30 -> 50');
const rf4 = C.refillAutoFeeder(S, dog.id, 'large', t0);
assert(rf4.ok && dog.autoFeeder.food === 75 && rf4.added === 25, 'Large pack caps cleanly at 75');
const rfFull = C.refillAutoFeeder(S, dog.id, 'small', t0);
assert.strictEqual(rfFull.ok, false, 'Refill when full must fail');

// Manual dispense takes 3 units, increases fed/happy, and resets 6h timer
const prevMeals = dog.meals;
const d1 = C.dispenseAutoFeeder(S, dog.id, t0);
assert(d1.ok && d1.units === 3 && dog.autoFeeder.food === 72 && dog.fed === 3 && dog.meals === prevMeals + 1, 'Manual dispense works');
assert.strictEqual(C.AUTO_FEEDER.intervalHours, 6, 'Auto-feeder interval must be 6 hours');

// Before 6 hours (5h59m): must NOT auto-feed yet
C.tick(S, t0 + 6 * 3600 * 1000 - 60000);
assert.strictEqual(dog.autoFeeder.food, 72, 'Must not auto-feed before 6 hours');
assert.strictEqual(dog.fed, 3, 'Fed count unchanged before 6 hours');

// At exactly 6 hours: auto-feeds 1 meal (3 units) -> food 69, fed 6
const happyBefore6h = dog.happy;
C.tick(S, t0 + 6 * 3600 * 1000);
assert.strictEqual(dog.autoFeeder.food, 69, 'At 6h auto-feeder dispenses 3 units');
assert.strictEqual(dog.fed, 6, 'At 6h fed increases by 3');
assert(dog.happy > happyBefore6h, 'Auto-feeding restores happiness');

// Across 24 hours total (12h, 18h, 24h -> 3 more 6h feedings): food 69 -> 60, BCS stays ideal (5)!
const nextDayTs = t0 + 24 * 3600 * 1000;
C.tick(S, nextDayTs);
assert.strictEqual(dog.autoFeeder.food, 60, '24h total = 4 scheduled 6h feedings (12 units consumed from 72 -> 60)');
assert.strictEqual(dog.fed, 6, 'Day 2 received 2 scheduled feedings (04:00 and 10:00 -> 6 units)');
assert.strictEqual(dog.bcs, 5, 'BCS must stay ideal (5) thanks to 6h auto-feeder');

// Migration clamps legacy/corrupt values cleanly
const legacy = { v: 1, owner: { name: '舊', level: 1 }, coins: 100, gift100: 1, pets: [{ id: 'p9', name: '舊貓', breedId: 'orange', adoptTs: t0 }] };
C.migrate(legacy);
assert.strictEqual(legacy.pets[0].autoFeeder.count, 0, 'Migrate initializes autoFeeder.count to 0');
assert.strictEqual(legacy.pets[0].autoFeeder.food, 0, 'Migrate initializes autoFeeder.food to 0');
assert.strictEqual(legacy.pets[0].autoFeeder.lastFeedTs, 0, 'Migrate initializes autoFeeder.lastFeedTs to 0');

// 2. UI tests: Shop accordion 「自動餵食器」 -> buy up to 5 -> unlock feed packs -> refill -> dispense
const S2 = C.newState();
S2.coins = 500;
C.createOwner(S2, 'UI測試');
const cat = C.adopt(S2, 'orange', '橘貓', 365, t0).pet;
ctx.PetStore = { load: () => S2, save() {}, requestPersist() {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'pet-ui.js'), 'utf8'), ctx, { filename: 'pet-ui.js' });

ctx.PetUI.open();
findAll(doc.body, (n) => n.tagName === 'BUTTON' && n.innerHTML && n.innerHTML.includes('商店'))[0].click();

// Find and expand 「自動餵食器」 accordion
const feederToggle = findAll(doc.body, (n) => n.getAttribute('data-shop-toggle') === 'feeder')[0];
assert(feederToggle, 'Shop must have 自動餵食器 accordion toggle');
assert(feederToggle.textContent.includes('自動餵食器'), 'Toggle label must say 自動餵食器');
feederToggle.click();

// Before buying: feed pack buttons are disabled
const smallBefore = findAll(doc.body, (n) => n.getAttribute('data-feeder-pack') === 'small')[0];
assert(smallBefore && smallBefore.getAttribute('disabled') != null, 'Feed pack must be disabled before buying auto-feeder');

// Preview button emits preview with autoFeeder.count >= 1
events.length = 0;
const prevBtn = findAll(doc.body, (n) => n.getAttribute('data-preview') === 'feeder:unit')[0];
assert(prevBtn, 'Auto-feeder must have a 3D 預覽 button');
prevBtn.click();
const prevEv = events.find((e) => e.type === 'petui:render');
assert(prevEv && prevEv.detail && prevEv.detail.preview && prevEv.detail.preview.autoFeeder.count >= 1, 'Preview must show auto-feeder in 3D room');

// Buy 1st auto-feeder via UI
findAll(doc.body, (n) => n.getAttribute('data-feeder-buy') === '1')[0].click();
assert.strictEqual(cat.autoFeeder.count, 1, 'UI buy increments auto-feeder count to 1');

// Feed pack is now unlocked! Buy medium pack (+15)
const medAfter = findAll(doc.body, (n) => n.getAttribute('data-feeder-pack') === 'medium')[0];
assert(medAfter && medAfter.getAttribute('disabled') == null, 'Feed pack unlocks after owning >= 1 feeder');
medAfter.click();
assert.strictEqual(cat.autoFeeder.food, 15, 'UI refill puts 15 units into auto-feeder');

// Dispense button now appears & works
const dispBtn = findAll(doc.body, (n) => n.getAttribute('data-feeder-dispense') === '1')[0];
assert(dispBtn, 'Dispense button should appear when feeder has food');
dispBtn.click();
assert.strictEqual(cat.autoFeeder.food, 12, 'Dispense deducts 3 units');

// Buy remaining 4 feeders -> hits max 5 badge
for (let i = 2; i <= 5; i++) {
  findAll(doc.body, (n) => n.getAttribute('data-feeder-buy') === '1')[0].click();
}
assert.strictEqual(cat.autoFeeder.count, 5, 'UI allows buying up to 5 auto-feeders');
assert(findAll(doc.body, (n) => n.getAttribute('data-feeder-max') === '1').length === 1, 'Max badge shown at 5 feeders');

// 3. Verify pet-3d.js builds 5 room auto-feeders cleanly without CapsuleGeometry
const p3dSrc = fs.readFileSync(path.join(ROOT, 'pet-3d.js'), 'utf8');
const feederBlock = p3dSrc.slice(p3dSrc.indexOf('var feeders = [];'), p3dSrc.indexOf('r.userData.feeders = feeders;'));
assert(feederBlock.length > 200, '3D room auto-feeder block should exist');
assert(!feederBlock.includes('CapsuleGeometry'), '3D auto-feeder must NOT use CapsuleGeometry');

console.log('PASS pet-auto-feeder (core max-5/refill/cross-day auto-feed + shop accordion UI + 3D room feeders verified)');
