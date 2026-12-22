'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function makeClassList(el) {
  const set = new Set();
  return {
    add(...cls) { cls.forEach((c) => { if (c) set.add(c); }); el._syncClass(set); },
    remove(...cls) { cls.forEach((c) => set.delete(c)); el._syncClass(set); },
    toggle(c, force) {
      if (force === undefined) {
        if (set.has(c)) set.delete(c); else set.add(c);
      } else if (force) set.add(c); else set.delete(c);
      el._syncClass(set);
      return set.has(c);
    },
    contains(c) { return set.has(c); },
    _set: set
  };
}

function makeTextNode(text) {
  const node = {
    nodeType: 3,
    nodeValue: String(text),
    parentNode: null,
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; },
    get textContent() { return this.nodeValue; },
    set textContent(v) { this.nodeValue = String(v); },
    splitText(offset) {
      const rest = this.nodeValue.slice(offset);
      this.nodeValue = this.nodeValue.slice(0, offset);
      const next = makeTextNode(rest);
      if (this.parentNode) {
        const idx = this.parentNode.childNodes.indexOf(this);
        this.parentNode.insertBefore(next, this.parentNode.childNodes[idx + 1] || null);
      }
      return next;
    },
    cloneNode() { return makeTextNode(this.nodeValue); }
  };
  return node;
}

function makeEl(tag, ns) {
  let _cls = '';
  const el = {
    nodeType: 1,
    namespaceURI: ns || 'http://www.w3.org/1999/xhtml',
    tagName: String(tag).toUpperCase(),
    id: '',
    style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
    dataset: {},
    attrs: {},
    childNodes: [],
    parentNode: null,
    listeners: {},
    scrollTop: 0,
    scrollWidth: 800,
    scrollHeight: 1200,
    clientWidth: 800,
    get children() { return this.childNodes.filter((c) => c.nodeType === 1); },
    get firstChild() { return this.childNodes[0] || null; },
    get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; },
    _syncClass(set) { _cls = Array.from(set).join(' '); this.attrs.class = _cls; },
    get className() { return _cls; },
    set className(v) {
      _cls = String(v || '');
      this.classList._set.clear();
      _cls.split(/\s+/).filter(Boolean).forEach((c) => this.classList._set.add(c));
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
      if (k === 'id') this.id = String(v);
      if (k === 'class') this.className = String(v);
    },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; },
    appendChild(c) {
      if (!c) return c;
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this;
      this.childNodes.push(c);
      return c;
    },
    insertBefore(newNode, refNode) {
      if (!refNode) return this.appendChild(newNode);
      if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
      const idx = this.childNodes.indexOf(refNode);
      newNode.parentNode = this;
      if (idx < 0) this.childNodes.push(newNode);
      else this.childNodes.splice(idx, 0, newNode);
      return newNode;
    },
    insertAdjacentElement(pos, node) {
      if (pos === 'afterend' && this.parentNode) {
        const idx = this.parentNode.childNodes.indexOf(this);
        this.parentNode.insertBefore(node, this.parentNode.childNodes[idx + 1] || null);
      }
      return node;
    },
    removeChild(c) {
      const i = this.childNodes.indexOf(c);
      if (i >= 0) { this.childNodes.splice(i, 1); c.parentNode = null; }
      return c;
    },
    remove() { if (this.parentNode) this.parentNode.removeChild(this); },
    normalize() {
      for (let i = 0; i < this.childNodes.length - 1; i++) {
        const a = this.childNodes[i], b = this.childNodes[i + 1];
        if (a.nodeType === 3 && b.nodeType === 3) {
          a.nodeValue += b.nodeValue;
          this.removeChild(b);
          i--;
        }
      }
    },
    contains(target) {
      if (target === this) return true;
      for (const c of this.childNodes) {
        if (c === target) return true;
        if (c.nodeType === 1 && c.contains(target)) return true;
      }
      return false;
    },
    matches(sel) {
      return sel.split(',').map((s) => s.trim()).some((part) => {
        if (!part) return false;
        if (part.startsWith('.')) return this.classList.contains(part.slice(1));
        if (part.startsWith('#')) return this.id === part.slice(1);
        const m = part.match(/^([a-z0-9]+)?(?:\.([a-z0-9_-]+))?(?:\[([^\]]+)\])?$/i);
        if (!m) return false;
        if (m[1] && this.tagName !== m[1].toUpperCase()) return false;
        if (m[2] && !this.classList.contains(m[2])) return false;
        if (m[3]) {
          const [ak, av] = m[3].split('=');
          const cleanV = av ? av.replace(/^["']|["']$/g, '') : null;
          if (ak.startsWith('data-')) {
            const dk = ak.slice(5).replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
            if (cleanV !== null) return String(this.dataset[dk] || '') === cleanV;
            return Object.prototype.hasOwnProperty.call(this.dataset, dk);
          }
          if (cleanV !== null) return String(this.getAttribute(ak) || '') === cleanV;
          return this.getAttribute(ak) !== null;
        }
        return true;
      });
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.nodeType === 1 && cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const c of n.childNodes) {
          if (c.nodeType === 1) {
            if (c.matches(sel) || (sel.includes(' ') && matchDescendant(c, sel))) out.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return out;
    },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    getBoundingClientRect() {
      if (this.tagName === 'SECTION') return { top: 100, left: 0, width: 760, height: 400, bottom: 500, right: 760 };
      return { top: 0, left: 0, width: 760, height: 1200, bottom: 1200, right: 760 };
    },
    cloneNode(deep) {
      const c = makeEl(this.tagName, this.namespaceURI);
      c.id = this.id;
      c.className = this.className;
      c.attrs = { ...this.attrs };
      c.dataset = { ...this.dataset };
      c.style = { ...this.style };
      if (deep) this.childNodes.forEach((ch) => c.appendChild(ch.cloneNode(true)));
      return c;
    },
    get textContent() {
      return this.childNodes.map((c) => c.textContent).join('');
    },
    set textContent(v) {
      this.childNodes = [];
      if (v != null && String(v) !== '') this.appendChild(makeTextNode(String(v)));
    },
    get innerHTML() {
      return this.childNodes.map((c) => c.nodeType === 3 ? c.nodeValue : `<${c.tagName.toLowerCase()}>${c.innerHTML}</${c.tagName.toLowerCase()}>`).join('');
    },
    set innerHTML(html) {
      this.childNodes = [];
      const s = String(html || '').trim();
      if (!s) return;
      if (s.includes('cn-card')) {
        const card = makeEl('div'); card.className = 'cn-card';
        const head = makeEl('div'); head.className = 'cn-head';
        const title = makeEl('div'); title.className = 'cn-head-title';
        const closeBtn = makeEl('button'); closeBtn.className = 'cn-close';
        head.appendChild(title); head.appendChild(closeBtn);
        const body = makeEl('div'); body.className = 'cn-body';
        const tocBtn = makeEl('button'); tocBtn.className = 'cn-toc-btn hidden';
        const selBar = makeEl('div'); selBar.className = 'cn-sel-bar hidden';
        const markPop = makeEl('div'); markPop.className = 'cn-mark-pop hidden';
        const ring = makeEl('div'); ring.className = 'cn-eraser-ring';
        const confirmMask = makeEl('div'); confirmMask.className = 'cn-confirm-mask hidden';
        const confirmBox = makeEl('div'); confirmBox.className = 'cn-confirm-box';
        const cCancel = makeEl('button'); cCancel.className = 'cn-confirm-cancel';
        const cOk = makeEl('button'); cOk.className = 'cn-confirm-ok';
        confirmBox.appendChild(cCancel); confirmBox.appendChild(cOk);
        confirmMask.appendChild(confirmBox);
        card.appendChild(head); card.appendChild(body); card.appendChild(tocBtn);
        card.appendChild(selBar); card.appendChild(markPop); card.appendChild(ring); card.appendChild(confirmMask);
        this.appendChild(card);
        return;
      }
      if (s.includes('cn-action-row')) {
        const row = makeEl('div'); row.className = 'cn-action-row';
        const pdf = makeEl('button'); pdf.className = 'cn-tool-btn cn-pdf-btn';
        row.appendChild(pdf);
        ['highlight', 'marker', 'pen', 'eraser'].forEach((t) => {
          const b = makeEl('button'); b.className = 'cn-tool-btn'; b.dataset.tool = t;
          row.appendChild(b);
        });
        ['undo', 'redo', 'stylus', 'zoom-out', 'zoom-reset', 'zoom-in', 'clear'].forEach((a) => {
          const b = makeEl('button'); b.className = 'cn-tool-btn'; b.dataset.act = a;
          if (a === 'undo' || a === 'redo') b.disabled = true;
          row.appendChild(b);
        });
        const sub = makeEl('div'); sub.className = 'cn-sub-bar hidden';
        const sw = makeEl('div'); sw.className = 'cn-swatches';
        const wd = makeEl('div'); wd.className = 'cn-widths';
        const snap = makeEl('button'); snap.className = 'cn-snap-btn hidden';
        sub.appendChild(sw); sub.appendChild(wd); sub.appendChild(snap);
        this.appendChild(row); this.appendChild(sub);
        return;
      }
      if (s.includes('cn-doc')) {
        const doc = makeEl('article'); doc.className = 'cn-doc';
        const h1 = makeEl('h1'); h1.textContent = '獸醫病理學　115 年第一次　完整觀念';
        const sec = makeEl('section'); sec.id = 'cn-ch1';
        const p = makeEl('p');
        p.appendChild(makeTextNode('細胞面對生理需求增加時會產生'));
        const strong = makeEl('strong'); strong.textContent = '代償性肥大';
        p.appendChild(strong);
        p.appendChild(makeTextNode('反應，這是重要考點。'));
        sec.appendChild(p);
        doc.appendChild(h1); doc.appendChild(sec);
        this.appendChild(doc);
        return;
      }
    },
    addEventListener(t, fn) { (this.listeners[t] = this.listeners[t] || []).push(fn); },
    removeEventListener(t, fn) {
      if (this.listeners[t]) this.listeners[t] = this.listeners[t].filter((f) => f !== fn);
    },
    dispatch(t, ev) {
      const event = Object.assign({
        type: t,
        target: this,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; },
        stopPropagation() {}
      }, ev || {});
      (this.listeners[t] || []).slice().forEach((fn) => fn(event));
      return event;
    },
    click() { return this.dispatch('click'); },
    setPointerCapture() {},
    scrollTo() {}
  };
  el.classList = makeClassList(el);
  return el;
}

function matchDescendant(el, sel) {
  const parts = sel.trim().split(/\s+/);
  if (parts.length < 2) return false;
  if (!el.matches(parts[parts.length - 1])) return false;
  let cur = el.parentNode;
  for (let i = parts.length - 2; i >= 0; i--) {
    while (cur && (cur.nodeType !== 1 || !cur.matches(parts[i]))) cur = cur.parentNode;
    if (!cur) return false;
    cur = cur.parentNode;
  }
  return true;
}

function collectTextNodes(root) {
  const out = [];
  const walk = (n) => {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) out.push(c);
      else if (c.nodeType === 1) walk(c);
    }
  };
  walk(root);
  return out;
}

(async function run() {
  const appSrc = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  new vm.Script(appSrc, { filename: 'app.js' });

  const startIdx = appSrc.indexOf('/* 本考題完整觀念 */');
  const endIdx = appSrc.indexOf('/* 可離線存取資料庫', startIdx);
  assert(startIdx > 0 && endIdx > startIdx, 'Could not locate concept notes module in app.js');
  const modSrc = appSrc.slice(startIdx, endIdx);

  const store = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };

  const docBody = makeEl('body');
  const docHead = makeEl('head');
  const btnOpen = makeEl('button'); btnOpen.id = 'btnConceptNotes';
  const yearSel = makeEl('select'); yearSel.id = 'yearSel'; yearSel.value = '115';
  const roundSel = makeEl('select'); roundSel.id = 'roundSel'; roundSel.value = '第一次';
  const subjectSel = makeEl('select'); subjectSel.id = 'subjectSel'; subjectSel.value = '獸醫病理學';
  docBody.appendChild(btnOpen);
  docBody.appendChild(yearSel);
  docBody.appendChild(roundSel);
  docBody.appendChild(subjectSel);

  const docListeners = {};
  let currentSelection = {
    isCollapsed: true,
    rangeCount: 0,
    _range: null,
    getRangeAt() { return this._range; },
    removeAllRanges() { this.isCollapsed = true; this.rangeCount = 0; this._range = null; }
  };

  const document = {
    readyState: 'complete',
    head: docHead,
    body: docBody,
    documentElement: makeEl('html'),
    title: '獸醫師國考',
    createElement: (t) => makeEl(t),
    createElementNS: (ns, t) => makeEl(t, ns),
    caretRangeFromPoint(x, y) {
      if (typeof document._caretMapper === 'function') return document._caretMapper(x, y);
      return null;
    },
    createRange() {
      return {
        startContainer: null,
        startOffset: 0,
        endContainer: null,
        endOffset: 0,
        setStart(n, o) { this.startContainer = n; this.startOffset = o; },
        setEnd(n, o) { this.endContainer = n; this.endOffset = o; },
        getBoundingClientRect() {
          const len = Math.max(1, (this.endOffset || 0) - (this.startOffset || 0));
          const left = 40 + (this.startOffset || 0) * 20;
          return { left, top: 120, width: len * 20, height: 22, right: left + len * 20, bottom: 142 };
        },
        getClientRects() {
          return [this.getBoundingClientRect()];
        }
      };
    },
    createTreeWalker(root, what, filter) {
      const nodes = collectTextNodes(root).filter((n) => !filter || filter.acceptNode(n) === 1);
      let idx = -1;
      return {
        nextNode() { idx++; return idx < nodes.length ? nodes[idx] : null; }
      };
    },
    getElementById(id) {
      const find = (n) => {
        if (n.id === id) return n;
        for (const c of n.childNodes) {
          if (c.nodeType === 1) { const r = find(c); if (r) return r; }
        }
        return null;
      };
      return find(docHead) || find(docBody);
    },
    querySelector(sel) { return docBody.querySelector(sel) || docHead.querySelector(sel); },
    addEventListener(t, fn) { (docListeners[t] = docListeners[t] || []).push(fn); },
    removeEventListener(t, fn) {
      if (docListeners[t]) docListeners[t] = docListeners[t].filter((f) => f !== fn);
    },
    dispatchEvent(t, ev) { (docListeners[t] || []).forEach((fn) => fn(ev || {})); }
  };

  let printedCount = 0;
  let printHadHighlights = false;
  let printHadStrokes = false;
  const winListeners = {};
  const windowObj = {
    document,
    localStorage,
    getSelection: () => currentSelection,
    getComputedStyle: () => ({ fontSize: '21px', backgroundColor: 'rgb(255, 255, 255)', color: 'rgb(17, 17, 17)' }),
    addEventListener(t, fn) { (winListeners[t] = winListeners[t] || []).push(fn); },
    removeEventListener(t, fn) {
      if (winListeners[t]) winListeners[t] = winListeners[t].filter((f) => f !== fn);
    },
    print() {
      printedCount++;
      const root = document.getElementById('cn-print-root');
      printHadHighlights = !!(root && root.querySelectorAll('mark.cn-hl').length > 0);
      printHadStrokes = !!(root && root.querySelectorAll('path').length > 0);
      (winListeners.afterprint || []).slice().forEach((fn) => fn());
    },
    requestAnimationFrame: (fn) => fn()
  };

  const ctx = {
    window: windowObj,
    document,
    localStorage,
    navigator: { userAgent: 'iPad', platform: 'MacIntel', maxTouchPoints: 5 },
    CONFIG: { basePath: './data' },
    pathJoin: (...p) => p.join('/'),
    subjectPrefix: () => 'a',
    getComputedStyle: windowObj.getComputedStyle,
    requestAnimationFrame: windowObj.requestAnimationFrame,
    NodeFilter: { SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 },
    CSS: { escape: (s) => s },
    fetch: async () => ({ ok: true, text: async () => '<article class="cn-doc"><h1>Test</h1></article>' }),
    setTimeout, clearTimeout,
    console, Math, Date, Object, Array, String, Number, Boolean, Set, Map, JSON, Promise
  };

  vm.runInNewContext(modSrc, ctx);

  // Open concept notes modal
  btnOpen.click();
  await new Promise((r) => setTimeout(r, 20));

  const mask = document.getElementById('cn-mask');
  assert(mask, 'Concept notes modal should open');
  const docEl = mask.querySelector('.cn-doc');
  assert(docEl, '.cn-doc must exist');

  // 1. Verify NO redundant 完成 button exists
  assert.strictEqual(mask.querySelector('.cn-done-btn'), null, 'Redundant 完成 button must be removed');

  // 2. Verify iPad defaults to 僅筆寫 mode
  const stylusBtn = mask.querySelector('[data-act="stylus"]');
  assert.strictEqual(stylusBtn.textContent, '僅筆寫', 'iPad should default to 僅筆寫 mode');

  // 3. Verify 畫重點: selecting text across <strong> auto-highlights and clears native selection!
  const hlBtn = mask.querySelector('[data-tool="highlight"]');
  hlBtn.click();
  assert(hlBtn.classList.contains('active'), 'Highlight tool should activate');

  const pEl = docEl.querySelector('p');
  const t1 = pEl.childNodes[0]; // '細胞面對生理需求增加時會產生'
  const strongT = pEl.childNodes[1].childNodes[0]; // '代償性肥大'
  const t2 = pEl.childNodes[2]; // '反應，這是重要考點。'
  const allNodes = [t1, strongT, t2];

  currentSelection.isCollapsed = false;
  currentSelection.rangeCount = 1;
  currentSelection._range = {
    collapsed: false,
    startContainer: t1,
    startOffset: 9, // '增加時會產生'
    endContainer: t2,
    endOffset: 2, // '反應'
    intersectsNode(n) { return allNodes.includes(n); },
    cloneRange() { return this; },
    toString() { return '加時會產生代償性肥大反應'; }
  };

  docEl.dispatch('pointerdown', { pointerType: 'touch', clientX: 50, clientY: 120 });
  document.dispatchEvent('selectionchange');
  docEl.dispatch('touchend', {});
  await new Promise((r) => setTimeout(r, 220));

  const marks = docEl.querySelectorAll('mark.cn-hl');
  assert(marks.length >= 2, 'Cross-element highlight must create <mark class="cn-hl"> elements');
  assert.strictEqual(currentSelection.isCollapsed, true, 'Selection must be cleared after auto-highlight');

  // 4. Verify finger touch does NOT draw when pen tool is active in 僅筆寫 mode
  const penBtn = mask.querySelector('[data-tool="pen"]');
  penBtn.click();
  const touchEvt = docEl.dispatch('touchstart', { touches: [{ touchType: 'direct' }], changedTouches: [{ touchType: 'direct' }] });
  assert.strictEqual(touchEvt.defaultPrevented, false, 'Finger touchstart must NOT preventDefault in 僅筆寫 mode');
  docEl.dispatch('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 150 });
  docEl.dispatch('pointermove', { pointerType: 'touch', pointerId: 1, clientX: 160, clientY: 150 });
  docEl.dispatch('pointerup', { pointerType: 'touch', pointerId: 1 });
  const svg = docEl.querySelector('.cn-ink-svg');
  assert.strictEqual(svg.querySelectorAll('path').length, 0, 'Finger touch must NOT draw strokes in 僅筆寫 mode');

  // 5. Verify Apple Pencil (pointerType === 'pen') DOES draw strokes
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 2, pressure: 0.6, clientX: 100, clientY: 150 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 2, pressure: 0.6, clientX: 180, clientY: 160 });
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 2 });
  assert.strictEqual(svg.querySelectorAll('path').length, 1, 'Apple Pencil must draw stroke path');

  // 6. Verify marker straight-line snap
  const markerBtn = mask.querySelector('[data-tool="marker"]');
  markerBtn.click();
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 3, clientX: 100, clientY: 200 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 3, clientX: 160, clientY: 204 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 3, clientX: 220, clientY: 198 });
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 3 });
  assert.strictEqual(svg.querySelectorAll('path').length, 2, 'Marker must add second stroke');
  const markerPathD = svg.querySelectorAll('path')[1].getAttribute('d');
  assert(!markerPathD.includes('Q '), 'Straight-snapped marker line should be a single L segment');

  // 7. Verify PDF export keeps highlights & strokes in color
  mask.querySelector('.cn-pdf-btn').click();
  assert.strictEqual(printedCount, 1, 'window.print() should be called');
  assert.strictEqual(printHadHighlights, true, 'PDF clone must include highlights');
  assert.strictEqual(printHadStrokes, true, 'PDF clone must include SVG strokes');

  // 8. Verify trash button opens warning dialog, cancel keeps data, confirm clears, and undo restores!
  const clearBtn = mask.querySelector('[data-act="clear"]');
  const confirmMask = mask.querySelector('.cn-confirm-mask');
  clearBtn.click();
  assert(!confirmMask.classList.contains('hidden'), 'Trash button must show confirmation warning modal');
  mask.querySelector('.cn-confirm-cancel').click();
  assert(confirmMask.classList.contains('hidden'), 'Cancel closes confirmation modal');
  assert.strictEqual(svg.querySelectorAll('path').length, 2, 'Cancel must keep strokes');

  clearBtn.click();
  mask.querySelector('.cn-confirm-ok').click();
  assert.strictEqual(svg.querySelectorAll('path').length, 0, 'Confirm must clear all strokes');
  assert.strictEqual(docEl.querySelectorAll('mark.cn-hl').length, 0, 'Confirm must clear all highlights');

  // Undo restores cleared highlights + strokes!
  mask.querySelector('[data-act="undo"]').click();
  assert.strictEqual(svg.querySelectorAll('path').length, 2, 'Undo must restore cleared strokes');
  assert(docEl.querySelectorAll('mark.cn-hl').length >= 2, 'Undo must restore cleared highlights');

  // 9. Verify Apple Pencil button tap works even with tip jitter + touchmove, and does not double-fire on synthetic click
  const penBtn2 = mask.querySelector('[data-tool="pen"]');
  if (penBtn2.classList.contains('active')) penBtn2.click();
  assert.strictEqual(penBtn2.classList.contains('active'), false, 'Pen starts inactive before pen tap test');
  const penTouchMoveOnBtn = docEl.dispatch('touchmove', { target: penBtn2, touches: [{ touchType: 'stylus' }] });
  assert.strictEqual(penTouchMoveOnBtn.defaultPrevented, false, 'touchmove on toolbar button must NOT preventDefault');
  penBtn2.dispatch('pointerdown', { pointerType: 'pen', pointerId: 10, clientX: 200, clientY: 50 });
  penBtn2.dispatch('pointerup', { pointerType: 'pen', pointerId: 10, clientX: 206, clientY: 54 });
  assert.strictEqual(penBtn2.classList.contains('active'), true, 'Apple Pencil tap with 7px jitter must activate button immediately');
  penBtn2.click();
  assert.strictEqual(penBtn2.classList.contains('active'), true, 'Synthetic click right after Apple Pencil tap must NOT double-toggle button');

  // 10. Verify Apple Pencil LIVE-DRAG text highlighting (paints live preview during pointermove, commits on pointerup, zero blue selection)
  const hlBtn2 = mask.querySelector('[data-tool="highlight"]');
  hlBtn2.dispatch('pointerdown', { pointerType: 'pen', pointerId: 11, clientX: 120, clientY: 50 });
  hlBtn2.dispatch('pointerup', { pointerType: 'pen', pointerId: 11, clientX: 122, clientY: 51 });
  assert.strictEqual(hlBtn2.classList.contains('active'), true, 'Apple Pencil tap activates 畫重點');

  // Finger touch in 僅筆寫 + 畫重點 must STILL scroll (not preventDefault)
  const fingerHlTouch = docEl.dispatch('touchstart', { touches: [{ touchType: 'direct' }], changedTouches: [{ touchType: 'direct' }] });
  assert.strictEqual(fingerHlTouch.defaultPrevented, false, 'Finger touchstart in 畫重點 + 僅筆寫 must NOT block scrolling');

  // Stylus touchstart in 畫重點 MUST preventDefault to suppress iOS native blue selection/loupe
  const penHlTouch = docEl.dispatch('touchstart', { touches: [{ touchType: 'stylus' }], changedTouches: [{ touchType: 'stylus' }] });
  assert.strictEqual(penHlTouch.defaultPrevented, true, 'Apple Pencil touchstart in 畫重點 must suppress native selection');

  const liveTextNodes = collectTextNodes(pEl);
  const firstNode = liveTextNodes[0]; // '細胞面對生理需求增加' (each char 20px: [40..60], [60..80], [80..100]...)
  // Simulate browser caretRangeFromPoint: touching right half of char 0 (x=55) returns caret boundary offset 1!
  document._caretMapper = (x) => {
    const boundary = Math.max(0, Math.min(firstNode.nodeValue.length, Math.round((x - 40) / 20)));
    return { startContainer: firstNode, startOffset: boundary };
  };
  const beforeMarksCount = docEl.querySelectorAll('mark.cn-hl').length;
  const liveLayer = docEl.querySelector('.cn-hl-live-layer');
  // Press on RIGHT half of char 0 (x=55 -> caret offset 1, but cell is char 0 '細')
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 12, clientX: 55, clientY: 130 });
  assert(liveLayer && liveLayer.querySelectorAll('.cn-hl-live-rect').length > 0, 'Live preview must appear immediately on pointerdown for touched starting char');
  // Drag to left half of char 2 (x=85 -> cell is char 2 '面')
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 12, clientX: 85, clientY: 130 });
  assert.strictEqual(currentSelection.isCollapsed, true, 'Native selection must stay collapsed during Apple Pencil live highlight');
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 12, clientX: 85, clientY: 130 });
  assert.strictEqual(liveLayer.querySelectorAll('.cn-hl-live-rect').length, 0, 'Live preview rects must clear on pointerup');
  const afterMarks = docEl.querySelectorAll('mark.cn-hl');
  assert(afterMarks.length > beforeMarksCount, 'Permanent <mark class="cn-hl"> must commit on pointerup');
  assert.strictEqual(afterMarks[0].textContent, '細胞面', 'Starting char touched on its right half must be included (expected 細胞面, got ' + afterMarks[0].textContent + ')');

  // 10b. Verify long-pressing (>= 260ms) a single character highlights that single character
  const afterDragNodes = collectTextNodes(pEl);
  const restNode = afterDragNodes.find((n) => n.nodeValue.includes('對生'));
  assert(restNode, 'Remaining text node should exist for single-char long-press test');
  document._caretMapper = () => ({ startContainer: restNode, startOffset: 1 }); // right half of char 0 ('對')
  const beforeSingleMarks = docEl.querySelectorAll('mark.cn-hl').length;
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 20, clientX: 55, clientY: 130 });
  await new Promise((r) => setTimeout(r, 290));
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 20, clientX: 55, clientY: 130 });
  assert.strictEqual(docEl.querySelectorAll('mark.cn-hl').length, beforeSingleMarks + 1, 'Long-press on single char must highlight that char');
  const singleMark = Array.from(docEl.querySelectorAll('mark.cn-hl')).find((m) => m.textContent === '對');
  assert(singleMark, 'Single-char long-press must highlight exact touched character 對');

  // 11. Verify two-finger pinch-to-zoom scales doc & keeps SVG coordinates aligned, and reset button works with Apple Pencil
  const bodyEl = mask.querySelector('.cn-body');
  const zoomResetBtn = mask.querySelector('[data-act="zoom-reset"]');
  assert.strictEqual(zoomResetBtn.textContent, '100%', 'Initial zoom should be 100%');
  const pinchStart = bodyEl.dispatch('touchstart', {
    touches: [
      { touchType: 'direct', clientX: 200, clientY: 300 },
      { touchType: 'direct', clientX: 300, clientY: 300 }
    ]
  });
  assert.strictEqual(pinchStart.defaultPrevented, true, 'Two-finger pinch touchstart must preventDefault');
  const pinchMove = bodyEl.dispatch('touchmove', {
    touches: [
      { touchType: 'direct', clientX: 150, clientY: 300 },
      { touchType: 'direct', clientX: 350, clientY: 300 }
    ]
  });
  assert.strictEqual(pinchMove.defaultPrevented, true, 'Two-finger pinch touchmove must preventDefault');
  bodyEl.dispatch('touchend', { touches: [] });
  assert.strictEqual(docEl.style.transform, 'scale(2)', '2x pinch spread must scale docEl to scale(2)');
  assert.strictEqual(zoomResetBtn.textContent, '200%', 'Zoom indicator must show 200%');

  // Draw with Apple Pencil while zoomed 2x: screen (200, 300) -> unscaled doc (100, 150)
  penBtn2.dispatch('pointerdown', { pointerType: 'pen', pointerId: 14, clientX: 200, clientY: 50 });
  penBtn2.dispatch('pointerup', { pointerType: 'pen', pointerId: 14, clientX: 202, clientY: 51 });
  const beforeZoomStrokes = svg.querySelectorAll('path').length;
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 15, pressure: 0.5, clientX: 200, clientY: 300 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 15, pressure: 0.5, clientX: 280, clientY: 300 });
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 15 });
  assert.strictEqual(svg.querySelectorAll('path').length, beforeZoomStrokes + 1, 'Apple Pencil must draw while zoomed');
  const zoomedD = svg.querySelectorAll('path')[svg.querySelectorAll('path').length - 1].getAttribute('d');
  assert(zoomedD.startsWith('M 100 150'), 'Stroke drawn at 2x zoom must map back to unscaled doc coords (got ' + zoomedD + ')');

  // Reset zoom with Apple Pencil tap
  zoomResetBtn.dispatch('pointerdown', { pointerType: 'pen', pointerId: 16, clientX: 500, clientY: 50 });
  zoomResetBtn.dispatch('pointerup', { pointerType: 'pen', pointerId: 16, clientX: 502, clientY: 51 });
  assert.strictEqual(docEl.style.transform, '', 'Zoom reset must clear transform');
  assert.strictEqual(zoomResetBtn.textContent, '100%', 'Zoom reset must restore 100%');

  // 12. Verify 0.55s Draw-and-Hold straight line for BOTH 手寫 (pen) and 螢光筆 (marker), with live endpoint adjustment
  penBtn2.dispatch('pointerdown', { pointerType: 'pen', pointerId: 21, clientX: 200, clientY: 50 });
  penBtn2.dispatch('pointerup', { pointerType: 'pen', pointerId: 21, clientX: 201, clientY: 50 });
  const beforeHoldPen = svg.querySelectorAll('path').length;
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 22, pressure: 0.5, clientX: 100, clientY: 240 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 22, pressure: 0.5, clientX: 160, clientY: 268 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 22, pressure: 0.5, clientX: 220, clientY: 244 });
  const penHoldPath = svg.querySelectorAll('path')[beforeHoldPen];
  assert(penHoldPath.getAttribute('d').includes('Q '), 'Before holding still, curved pen stroke should use smooth Q path');
  await new Promise((r) => setTimeout(r, 600));
  const snappedPenD = penHoldPath.getAttribute('d');
  assert(!snappedPenD.includes('Q ') && snappedPenD.includes('L '), 'Holding still 0.55s in pen mode must snap to straight line (got ' + snappedPenD + ')');
  // Adjust endpoint live while still holding pen down (near horizontal -> snaps to exact y=240)
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 22, pressure: 0.5, clientX: 300, clientY: 243 });
  const adjustedPenD = penHoldPath.getAttribute('d');
  assert.strictEqual(adjustedPenD, 'M 100 240 L 300 240', 'Dragging after straight lock must adjust line live with horizontal angle snap (got ' + adjustedPenD + ')');
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 22, clientX: 300, clientY: 243 });

  // Marker hold-to-straight-line
  markerBtn.dispatch('pointerdown', { pointerType: 'pen', pointerId: 23, clientX: 160, clientY: 50 });
  markerBtn.dispatch('pointerup', { pointerType: 'pen', pointerId: 23, clientX: 161, clientY: 50 });
  const beforeHoldMarker = svg.querySelectorAll('path').length;
  docEl.dispatch('pointerdown', { pointerType: 'pen', pointerId: 24, clientX: 120, clientY: 300 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 24, clientX: 180, clientY: 335 });
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 24, clientX: 240, clientY: 360 });
  const markerHoldPath = svg.querySelectorAll('path')[beforeHoldMarker];
  await new Promise((r) => setTimeout(r, 600));
  const snappedMarkerD = markerHoldPath.getAttribute('d');
  assert(!snappedMarkerD.includes('Q ') && snappedMarkerD.includes('L '), 'Holding still 0.55s in marker mode must snap to straight line (got ' + snappedMarkerD + ')');
  docEl.dispatch('pointermove', { pointerType: 'pen', pointerId: 24, clientX: 280, clientY: 380 });
  assert.strictEqual(markerHoldPath.getAttribute('d'), 'M 120 300 L 280 380', 'Marker straight line must adjust endpoint live before pointerup');
  docEl.dispatch('pointerup', { pointerType: 'pen', pointerId: 24, clientX: 280, clientY: 380 });

  // 13. Verify mobile left/right drawer edge-swipe gestures are BLOCKED while 完整觀念 (#cn-mask) is open, and restored after closing
  const drawerStart = appSrc.indexOf('function setupMobileDrawers(){');
  const drawerEnd = appSrc.indexOf('// 我的進度', drawerStart);
  assert(drawerStart > 0 && drawerEnd > drawerStart, 'Could not locate setupMobileDrawers in app.js');
  const btnOpenLeft = makeEl('button'); btnOpenLeft.id = 'btnOpenLeft';
  const btnOpenRight = makeEl('button'); btnOpenRight.id = 'btnOpenRight';
  docBody.appendChild(btnOpenLeft);
  docBody.appendChild(btnOpenRight);
  windowObj.innerWidth = 390;
  windowObj.innerHeight = 844;
  vm.runInNewContext(appSrc.slice(drawerStart, drawerEnd) + '; setupMobileDrawers();', ctx);

  // While #cn-mask is open: left-edge & right-edge swipes must NOT open panels
  document.dispatchEvent('touchstart', { target: docEl, touches: [{ clientX: 5, clientY: 300 }] });
  document.dispatchEvent('touchend', { target: docEl, changedTouches: [{ clientX: 110, clientY: 305 }] });
  assert.strictEqual(docBody.classList.contains('show-left-panel'), false, 'Left-edge swipe must NOT open left drawer while 完整觀念 is open');
  document.dispatchEvent('touchstart', { target: docEl, touches: [{ clientX: 385, clientY: 300 }] });
  document.dispatchEvent('touchend', { target: docEl, changedTouches: [{ clientX: 280, clientY: 305 }] });
  assert.strictEqual(docBody.classList.contains('show-right-panel'), false, 'Right-edge swipe must NOT open right drawer while 完整觀念 is open');

  // 14. Verify Apple Pencil tap on Close button works, and edge-swipe drawers work again once 完整觀念 is closed
  const closeBtn = mask.querySelector('.cn-close');
  closeBtn.dispatch('pointerdown', { pointerType: 'pen', pointerId: 13, clientX: 700, clientY: 20 });
  closeBtn.dispatch('pointerup', { pointerType: 'pen', pointerId: 13, clientX: 703, clientY: 22 });
  assert.strictEqual(document.getElementById('cn-mask'), null, 'Apple Pencil tap on Close button must close modal');

  document.dispatchEvent('touchstart', { target: docBody, touches: [{ clientX: 5, clientY: 300 }] });
  document.dispatchEvent('touchend', { target: docBody, changedTouches: [{ clientX: 110, clientY: 305 }] });
  assert.strictEqual(docBody.classList.contains('show-left-panel'), true, 'Left-edge swipe should open left drawer again after closing 完整觀念');
  docBody.classList.remove('show-left-panel');
  document.dispatchEvent('touchstart', { target: docBody, touches: [{ clientX: 385, clientY: 300 }] });
  document.dispatchEvent('touchend', { target: docBody, changedTouches: [{ clientX: 280, clientY: 305 }] });
  assert.strictEqual(docBody.classList.contains('show-right-panel'), true, 'Right-edge swipe should open right drawer again after closing 完整觀念');

  // 15. Verify service-worker.js networkFirstData does NOT clone() response when offline cache does not exist (prevents tee'd ReadableStream backpressure deadlock on large concept HTML files)
  const swSrc = fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8');
  let swHasOffline = false;
  let swCloneCalls = 0;
  let swPutCalls = 0;
  const swCtx = {
    self: {
      location: { origin: 'https://example.test' },
      addEventListener() {},
      skipWaiting() {},
      clients: { claim: async () => {} }
    },
    caches: {
      has: async () => swHasOffline,
      open: async () => ({
        put: async () => { swPutCalls++; },
        delete: async () => {},
        match: async () => null
      }),
      keys: async () => [],
      delete: async () => {}
    },
    fetch: async () => ({
      ok: true,
      status: 200,
      body: { cancel() {} },
      clone() { swCloneCalls++; return { body: { cancel() {} } }; }
    }),
    URL,
    Response: class { constructor(body, init) { this.body = body; this.status = init && init.status; } },
    console
  };
  vm.runInNewContext(swSrc + '\nthis.__networkFirstData = networkFirstData;', swCtx);
  await swCtx.__networkFirstData({ method: 'GET', url: 'https://example.test/NTUVM-exam-pwa/data/%E8%A7%80%E5%BF%B5/a115_1.html?v=1' });
  assert.strictEqual(swCloneCalls, 0, 'networkFirstData must NOT call netRes.clone() when CACHE_OFFLINE does not exist');
  assert.strictEqual(swPutCalls, 0, 'networkFirstData must NOT put into CACHE_OFFLINE when it does not exist');

  swHasOffline = true;
  await swCtx.__networkFirstData({ method: 'GET', url: 'https://example.test/NTUVM-exam-pwa/data/%E8%A7%80%E5%BF%B5/a115_1.html?v=2' });
  assert.strictEqual(swCloneCalls, 1, 'networkFirstData must clone() once when CACHE_OFFLINE exists');
  assert.strictEqual(swPutCalls, 1, 'networkFirstData must update CACHE_OFFLINE when it exists');

  // 16. Verify mobile left drawer does NOT close on touchend before click (prevents click-through to #questionSearch on mobile)
  const leftDrawerBlock = appSrc.slice(appSrc.indexOf("const leftPanel = document.querySelector('aside.left');"), appSrc.indexOf("window.addEventListener('keydown', (e)=>{"));
  assert.ok(!leftDrawerBlock.includes("'touchend'") && !leftDrawerBlock.includes('"touchend"'), 'leftPanel must NOT close on touchend before click (causes mobile ghost-click onto #questionSearch)');
  assert.ok(leftDrawerBlock.includes("leftPanel.addEventListener('click'"), 'leftPanel should still close on button click');

  console.log('PASS: concept-notes-annotations tests passed (mobile no-ghost-click drawer, SW no-deadlock clone guard, block drawer swipes in concept notes, inclusive start-char & long-press highlight, 0.55s hold-to-straight-line pen & marker, pinch zoom + aligned ink, pen-safe buttons, stylus/finger separation, straight marker, color PDF, clear warning + undo)');
})().catch((e) => {
  console.error('FAIL: concept-notes-annotations.cjs', e);
  process.exit(1);
});
