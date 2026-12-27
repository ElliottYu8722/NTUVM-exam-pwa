'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeEl(tag) {
  let _text = '', _html = '';
  const el = {
    tagName: tag.toUpperCase(), id: '', className: '', value: '', type: '', placeholder: '', autocomplete: '',
    style: { cssText: '' }, children: [], attrs: {}, listeners: {}, parentNode: null,
    classList: {
      _set: new Set(),
      add(c) { this._set.add(c); },
      remove(c) { this._set.delete(c); },
      toggle(c) { if (this._set.has(c)) this._set.delete(c); else this._set.add(c); },
      contains(c) { return this._set.has(c); }
    },
    get textContent() { return this.children.length ? _text + this.children.map((c) => c.textContent || '').join('') : _text; },
    set textContent(v) { _text = v == null ? '' : String(v); this.children.length = 0; },
    get innerHTML() { return _html; },
    set innerHTML(v) { _html = String(v); this.children.length = 0; },
    appendChild(c) { if (c) { c.parentNode = this; this.children.push(c); } return c; },
    removeChild(c) { const i = this.children.indexOf(c); if (i >= 0) { this.children.splice(i, 1); c.parentNode = null; } return c; },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    contains(t) { return t === this || this.children.some((c) => typeof c.contains === 'function' && c.contains(t)); },
    setAttribute(k, v) { if (k === 'id') this.id = String(v); this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] || null; },
    addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); },
    focus() {},
    querySelector() { return null; }
  };
  return el;
}
function findAll(root, pred, out = []) {
  if (pred(root)) out.push(root);
  (root.children || []).forEach((c) => findAll(c, pred, out));
  return out;
}

(async function run() {
  const ls = {};
  const cloud = { petUserSaves: {}, petUsers: {}, petThread: {}, petThreadMsgs: {}, petFriend: {}, petMsg: [] };
  let authCb = null;
  const mockAuth = {
    getRedirectResult: () => Promise.resolve(null),
    onAuthStateChanged(fn) { authCb = fn; fn(null); },
    signOut() { if (authCb) authCb(null); return Promise.resolve(); }
  };
  const mockDb = {
    collection(col) {
      return {
        doc(id) {
          return {
            get: () => {
              const data = cloud[col] && cloud[col][id];
              return Promise.resolve({ exists: !!data, data: () => data });
            },
            set: (v) => {
              cloud[col] = cloud[col] || {};
              cloud[col][id] = Object.assign({}, cloud[col][id] || {}, JSON.parse(JSON.stringify(v)));
              return Promise.resolve();
            },
            update: (patch) => {
              if (!cloud[col] || !cloud[col][id]) return Promise.reject(new Error('not-found'));
              Object.assign(cloud[col][id], JSON.parse(JSON.stringify(patch)));
              return Promise.resolve();
            },
            collection(sub) {
              assert.strictEqual(col, 'petThread');
              assert.strictEqual(sub, 'messages');
              return {
                add: (m) => {
                  cloud.petThreadMsgs[id] = cloud.petThreadMsgs[id] || [];
                  cloud.petThreadMsgs[id].push(JSON.parse(JSON.stringify(m)));
                  return Promise.resolve();
                },
                onSnapshot: (cb) => {
                  const arr = (cloud.petThreadMsgs[id] || []).map((d) => ({ data: () => d }));
                  cb({ forEach: (fn) => arr.forEach(fn) });
                  return () => {};
                }
              };
            }
          };
        },
        where(field, op, val) {
          return {
            onSnapshot: (cb) => {
              cb({ forEach() {}, docChanges() { return []; } });
              return () => {};
            }
          };
        }
      };
    }
  };

  const doc = {
    readyState: 'complete',
    hidden: false,
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (t) => makeEl(t),
    getElementById: (id) => findAll(doc.head, (n) => n.id === id)[0] || findAll(doc.body, (n) => n.id === id)[0] || null,
    addEventListener() {}
  };

  const existingState = {
    v: 1,
    coins: 1234,
    owner: { name: '小獸醫', friendCode: 'AAAABBBB', recoveryCode: '111122223333', level: 1, look: {} },
    pets: [{ id: 'p1', name: '波比', breedId: 'golden', bcs: 5, happy: 90 }],
    friends: [{ code: 'CCCCDDDD', name: '同學' }],
    stats: { quizCorrect: 10 },
    quizSeen: {}
  };
  cloud.petUsers['CCCCDDDD'] = { name: '同學', ownerUid: 'uid-peer-2' };

  const toasts = [];
  const win = {
    document: doc,
    navigator: { onLine: true, userAgent: 'Mozilla/5.0' },
    localStorage: {
      getItem: (k) => (k in ls ? ls[k] : null),
      setItem: (k, v) => { ls[k] = String(v); },
      removeItem: (k) => { delete ls[k]; }
    },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    firebaseAuth: mockAuth,
    db: mockDb,
    PetCore: { migrate: (s) => s },
    PetStore: { save: () => true },
    PetUI: {
      state: () => existingState,
      toast: (m) => toasts.push(m),
      save() {},
      refresh() {},
      tab: () => 'lobby',
      rerender() {}
    },
    CustomEvent: function (name, opts) { this.type = name; this.detail = opts && opts.detail; },
    dispatchEvent() {},
    addEventListener() {},
    removeEventListener() {},
    setTimeout: (fn) => { fn(); return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    clearInterval() {},
    console, Math, Date, Object, Array, String, Number, Boolean, Promise
  };
  win.window = win;
  win.globalThis = win;

  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-auth.js'), 'utf8'), win);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-sync.js'), 'utf8'), win);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'pet-social.js'), 'utf8'), win);

  // 1. Before sign-in, requireAuth opens #petAuthModal
  let authed = false;
  win.PetAuth.requireAuth(() => { authed = true; });
  await new Promise((r) => setTimeout(r, 10));
  assert.strictEqual(authed, false, 'Must not enter before sign-in');
  assert(doc.getElementById('petAuthModal'), 'Login modal must appear');

  // 2. Simulate Google sign-in -> modal closes, callback fires, local save auto-uploads to petUserSaves/{uid}
  authCb({ uid: 'uid-me-1', email: 'student@ntu.edu.tw', displayName: 'Student', providerData: [{ providerId: 'google.com' }], isAnonymous: false });
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(authed, true, 'Callback must fire after sign-in');
  assert.strictEqual(doc.getElementById('petAuthModal'), null, 'Login modal must close after sign-in');
  assert.strictEqual(win.PetAuth.provider(), 'google.com', 'Provider must resolve to google.com');
  assert(cloud.petUserSaves['uid-me-1'], 'Existing local save must auto-upload to petUserSaves/{uid}');
  assert.strictEqual(cloud.petUserSaves['uid-me-1'].email, 'student@ntu.edu.tw', 'Private save stores account email');
  assert.strictEqual(cloud.petUserSaves['uid-me-1'].authProvider, 'google.com', 'Private save stores auth provider');
  const uploaded = JSON.parse(cloud.petUserSaves['uid-me-1'].payload);
  assert.strictEqual(uploaded.coins, 1234, 'Existing coins must be preserved');
  assert.strictEqual(uploaded.owner.friendCode, 'AAAABBBB', 'Existing friendCode must be preserved');

  // 3. petUsers/{friendCode} must record ownerUid and NEVER expose private fields
  assert(cloud.petUsers['AAAABBBB'], 'petUsers profile must be published');
  assert.strictEqual(cloud.petUsers['AAAABBBB'].ownerUid, 'uid-me-1', 'petUsers must bind ownerUid');
  assert.strictEqual(cloud.petUsers['AAAABBBB'].email, undefined, 'Public petUsers must NOT contain email');
  assert.strictEqual(cloud.petUsers['AAAABBBB'].recoveryCode, undefined, 'Public petUsers must NOT contain recoveryCode');

  // 4. Private chat must write memberUids to petThread/{pair} and message to petThread/{pair}/messages
  win.PetSocial.openChat('CCCCDDDD', '同學');
  const chat = doc.getElementById('petChat');
  const inp = findAll(chat, (n) => n.tagName === 'INPUT')[0];
  const sendBtn = findAll(chat, (n) => n.tagName === 'BUTTON' && n.textContent === '送出')[0];
  inp.value = '哈囉私訊測試';
  sendBtn.onclick();
  await new Promise((r) => setTimeout(r, 20));

  const pair = 'AAAABBBB_CCCCDDDD';
  assert(cloud.petThread[pair], 'petThread doc must be created');
  assert.deepStrictEqual(cloud.petThread[pair].memberUids, ['uid-me-1', 'uid-peer-2'], 'petThread must store both memberUids');
  assert(cloud.petThreadMsgs[pair] && cloud.petThreadMsgs[pair].length === 1, 'Message must be written to petThread/{pair}/messages subcollection');
  assert.strictEqual(cloud.petThreadMsgs[pair][0].text, '哈囉私訊測試');
  assert.strictEqual(cloud.petMsg.length, 0, 'Signed-in private chat must NOT leak into public petMsg');

  // 5. roomPhoto must strictly allow only safe base64 image data URLs (block external URLs / SVG)
  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  cloud.petUsers['EVIL0001'] = { name: '惡意網址', ownerUid: 'uid-evil-1', roomPhoto: 'https://tracker.example/pixel.png' };
  cloud.petUsers['EVIL0002'] = { name: '惡意SVG', ownerUid: 'uid-evil-2', roomPhoto: 'data:image/svg+xml;base64,PHN2Zy8+' };
  cloud.petUsers['GOOD0001'] = { name: '正常圖', ownerUid: 'uid-good-1', roomPhoto: validPng };
  const rEvil1 = await win.PetSocial.fetchFriendRoom('EVIL0001', '惡意網址');
  const rEvil2 = await win.PetSocial.fetchFriendRoom('EVIL0002', '惡意SVG');
  const rGood = await win.PetSocial.fetchFriendRoom('GOOD0001', '正常圖');
  assert.strictEqual(rEvil1.room.roomPhoto, '', 'External HTTPS roomPhoto must be stripped');
  assert.strictEqual(rEvil2.room.roomPhoto, '', 'SVG data URL roomPhoto must be stripped');
  assert.strictEqual(rGood.room.roomPhoto, validPng, 'Valid base64 PNG roomPhoto must be preserved');

  console.log('PASS: pet-auth login gate, UID auto-backup migration, ownerUid binding, private petThread/messages, and roomPhoto sanitization tests passed');
})();
