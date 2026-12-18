/* pet-ui.js  我的寵物：介面與 app.js 整合點 */
(function (root) {
  'use strict';
  var C = root.PetCore, ST = root.PetStore;
  var S = null, panel = null, sheet = null, body = null, toastEl = null, modalEl = null;
  var tab = 'pet', selId = null, timeOffset = 0, adoptOpen = false, adoptSp = 'dog', adoptPick = null, restoring = false;
  var shopSec = '', shopPrev = null, lobbySec = '';

  var ICON = {
    pet: '<path d="M8.5 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm7 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm14 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm-7-1c-2.6 0-5 2.4-5 4.3 0 1.2 1 1.7 2.2 1.7 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.2 0 2.2-.5 2.2-1.7 0-1.9-2.4-4.3-5-4.3z"/>',
    shop: '<path d="M6 7V6a6 6 0 0 1 12 0v1h2.2l-1.1 14H4.9L3.8 7H6zm2 0h8V6a4 4 0 0 0-8 0v1z"/>',
    care: '<path d="M12 21s-7.5-4.6-9.5-9.4C1 7.9 3.4 4.5 7 4.5c2 0 3.5 1.1 5 2.9 1.5-1.8 3-2.9 5-2.9 3.6 0 6 3.4 4.5 7.1C19.5 16.4 12 21 12 21zm-1-12v3H8v2h3v3h2v-3h3v-2h-3V9h-2z"/>',
    owner: '<path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zm0 2c-4.4 0-8 2.5-8 5.5V21h16v-1.5c0-3-3.6-5.5-8-5.5z"/>',
    lobby: '<path d="M12 2 2 7v2h20V7L12 2zm-7 9v7H3v3h18v-3h-2v-7h-2v7h-3v-7h-4v7H7v-7H5z"/>',
    backup: '<path d="M19 18H6a4 4 0 0 1-.6-8A6 6 0 0 1 17 8.1 5 5 0 0 1 19 18zm-8-7v4H8.5l3.5 3.5 3.5-3.5H13v-4h-2z"/>',
    close: '<path d="M6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4z"/>',
    coin: '<circle cx="12" cy="12" r="9" fill="#f6c343"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="#c98a12" stroke-width="1.6"/><path d="M12 8.2v7.6M9.8 10h4.4" stroke="#c98a12" stroke-width="1.6" stroke-linecap="round"/>',
    plus: '<path d="M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z"/>'
  };
  function svg(name, size) {
    return '<svg viewBox="0 0 24 24" width="' + (size || 20) + '" height="' + (size || 20) + '" fill="currentColor" aria-hidden="true">' + ICON[name] + '</svg>';
  }

  function now() { return Date.now() + timeOffset; }
  function h(tag, props, kids) {
    var e = document.createElement(tag), k;
    if (props) for (k in props) {
      if (props[k] == null) continue;
      if (k === 'class') e.className = props[k];
      else if (k === 'text') e.textContent = props[k];
      else if (k === 'html') e.innerHTML = props[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), props[k]);
      else e.setAttribute(k, props[k]);
    }
    (kids || []).forEach(function (c) { if (c == null || c === false) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }

  function css() {
    var st = document.createElement('style');
    st.id = 'petStyle';
    st.textContent = [
      '#petPanel{--bg:#fbf7f1;--card:#fff;--ink:#2b2620;--sub:#8a7f72;--line:#ece4d8;--pri:#e8833a;--pri2:#f6a65a;--ok:#4caf7a;--warn:#e7a33c;--bad:#d9534f;--pink:#f07aa0;',
      'position:fixed;inset:0;z-index:9999;background:rgba(20,16,12,.55);display:none;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif;-webkit-tap-highlight-color:transparent}',
      '#petPanel *{box-sizing:border-box}',
      '#petPanel .sheet{background:var(--bg);color:var(--ink);width:min(540px,100vw);height:min(880px,100dvh);display:flex;flex-direction:column;border-radius:22px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}',
      '@media (max-width:600px){#petPanel .sheet{border-radius:0;height:100dvh}}',
      '#petPanel .hd{display:flex;align-items:center;gap:8px;padding:12px 14px 10px;padding-top:max(12px,env(safe-area-inset-top));background:var(--bg)}',
      '#petPanel .hd .t{font-size:19px;font-weight:700;flex:1;letter-spacing:.5px}',
      '#petPanel .coin{display:flex;align-items:center;gap:5px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:4px 10px 4px 6px;font-weight:700;font-size:15px}',
      '#petPanel .earn{border:0;background:var(--pri);color:#fff;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;cursor:pointer}',
      '#petPanel .x{border:0;background:transparent;color:var(--sub);padding:6px;cursor:pointer;display:flex;border-radius:10px}',
      '#petPanel .x:hover{background:var(--line)}',
      '#petPanel .bd{flex:1;overflow:auto;padding:4px 14px 18px;-webkit-overflow-scrolling:touch}',
      '#petPanel .nav{display:flex;border-top:1px solid var(--line);background:#fff;padding-bottom:max(18px,calc(env(safe-area-inset-bottom) + 10px))}',
      '#petPanel .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}',
      '@media (max-width:420px){#petPanel .grid4{grid-template-columns:repeat(2,1fr)}}',
      '#petPanel .snk{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}',
      '#petPanel .snk button{border:1px solid var(--line);background:#fff;border-radius:12px;padding:9px 4px;font-size:13px;font-weight:600;cursor:pointer;color:var(--ink)}',
      '#petPanel .snk button small{display:block;font-weight:500;color:var(--sub);font-size:11px;margin-top:2px}',
      '#petPanel .snk button:disabled{opacity:.45}',
      '#petPanel .acts{display:flex;flex-wrap:wrap;gap:8px}',
      '#petPanel .acts .btn{flex:1 1 calc(33% - 8px);min-width:96px;padding:10px 8px;font-size:14px}',
      '#petPanel .pick{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}',
      '#petPanel .pick button{border:1px solid var(--line);background:#fff;border-radius:10px;padding:7px 10px;font-size:13px;cursor:pointer;color:var(--ink)}',
      '#petPanel .pick button.on{background:var(--ink);color:#fff;border-color:var(--ink)}',
      '#petPanel .dots{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}',
      '#petPanel .dots button{width:30px;height:30px;border-radius:50%;border:2px solid #fff;box-shadow:0 0 0 1px var(--line);cursor:pointer;padding:0}',
      '#petPanel .dots button.on{box-shadow:0 0 0 2.5px var(--pri)}',
      '#petPanel .avbox{height:230px;border-radius:16px;background:linear-gradient(180deg,#fdf1e2,#f3e3cc);position:relative;overflow:hidden}',
      '#petPanel .lbl{font-size:12px;color:var(--sub);font-weight:600;margin-top:12px}',
      '#petPanel .ach{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}',
      '#petPanel .ach:first-child{border-top:0}',
      '#petPanel .ach .st{display:flex;gap:4px}',
      '#petPanel .ach .st i{width:22px;height:22px;border-radius:50%;background:#f0e9df;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:10px;color:#a99}',
      '#petPanel .ach .st i.on{background:#f6c343;color:#7a5200;font-weight:700}',
      '#petPanel .on-dot{width:9px;height:9px;border-radius:50%;background:#cfc6ba;display:inline-block;flex:none}',
      '#petPanel .on-dot.live{background:#4caf7a}',
      '#petPanel .lobby-hero{border-radius:18px;padding:18px;color:#fff;background:linear-gradient(160deg,#5f9c4f,#2f6b45);position:relative;overflow:hidden}',
      '#petPanel .lobby-hero b{font-size:20px;display:block}',
      '#petPanel .lobby-hero p{margin:6px 0 14px;font-size:13px;opacity:.9;line-height:1.5}',
      '#petPanel .nav button{flex:1;border:0;background:transparent;color:var(--sub);padding:10px 0 6px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:11px;cursor:pointer}',
      '#petPanel .nav button.on{color:var(--pri);font-weight:700}',
      '#petPanel .card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin:10px 0}',
      '#petPanel .sec{font-size:13px;color:var(--sub);font-weight:600;margin:16px 2px 6px;letter-spacing:.5px}',
      '#petPanel .btn{border:0;border-radius:12px;padding:11px 14px;font-size:15px;font-weight:600;cursor:pointer;background:var(--pri);color:#fff;transition:transform .08s,opacity .15s}',
      '#petPanel .btn:active{transform:scale(.97)}',
      '#petPanel .btn:disabled{opacity:.45;cursor:default}',
      '#petPanel .btn.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}',
      '#petPanel .btn.soft{background:#fdeedd;color:#b8611f}',
      '#petPanel .btn.danger{background:#fff;color:var(--bad);border:1px solid #f1c9c7}',
      '#petPanel .btn.block{width:100%}',
      '#petPanel .btn small{display:block;font-size:11px;font-weight:500;opacity:.8;margin-top:2px}',
      '#petPanel .grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
      '#petPanel .grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}',
      '#petPanel .muted{color:var(--sub);font-size:13px;line-height:1.5}',
      '#petPanel .pet-stage-wrap{position:relative;margin:6px 0 0}',
      '#petPanel .pet-stage-wrap .pet-stage-slot{margin:0}',
      '#petPanel .pet-stage-slot{margin:6px 0 0;border-radius:18px;overflow:hidden;background:#f1dfc4;min-height:240px;position:relative}',
      '#petPanel .pet-stage-slot>div{margin:0!important;border-radius:0!important}',
      '#petPanel .stage-room-btn{position:absolute;right:8px;bottom:8px;z-index:4;border:0;border-radius:999px;padding:7px 13px;background:rgba(141,107,209,.93);color:#fff;font-size:13px;font-weight:700;cursor:pointer;box-shadow:0 3px 10px rgba(43,38,32,.28);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);line-height:1.2}',
      '#petPanel .stage-room-btn:active{transform:scale(.96)}',
      '#petPanel .chips{display:flex;gap:6px;overflow-x:auto;padding:8px 0 2px}',
      '#petPanel .chip{flex:none;border:1px solid var(--line);background:#fff;color:var(--ink);border-radius:999px;padding:6px 12px;font-size:14px;cursor:pointer;display:flex;align-items:center;gap:6px}',
      '#petPanel .chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}',
      '#petPanel .chip.add{color:var(--pri);border-style:dashed;border-color:var(--pri2)}',
      '#petPanel .name{font-size:21px;font-weight:700;display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
      '#petPanel .tag{font-size:12px;font-weight:600;border-radius:999px;padding:2px 8px;background:#f3ede4;color:#7a6b5a}',
      '#petPanel .tag.easy{background:#e3f4ea;color:#2f8a57}#petPanel .tag.mid{background:#fdf0d9;color:#a86b12}#petPanel .tag.hard{background:#fbe1e0;color:#b23a36}',
      '#petPanel .stat{margin-top:10px}',
      '#petPanel .stat .l{display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px}',
      '#petPanel .stat .l b{font-size:14px}',
      '#petPanel .bar{height:9px;border-radius:9px;background:#f0e9df;overflow:hidden}',
      '#petPanel .bar i{display:block;height:100%;border-radius:9px;transition:width .4s}',
      '#petPanel .bcs{display:grid;grid-template-columns:repeat(9,1fr);gap:3px}',
      '#petPanel .bcs i{height:9px;border-radius:3px;background:#f0e9df}',
      '#petPanel .bcs i.ideal{background:#d6eedf}',
      '#petPanel .bcs i.cur{background:var(--ink)}',
      '#petPanel .row{display:flex;align-items:center;gap:10px}',
      '#petPanel .item{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid var(--line)}',
      '#petPanel .item:first-child{border-top:0;padding-top:2px}',
      '#petPanel .item .ic{width:42px;height:42px;border-radius:12px;background:#fdeedd;color:#c26a22;display:flex;align-items:center;justify-content:center;flex:none;font-weight:700;font-size:15px}',
      '#petPanel .item .tx{flex:1;min-width:0}',
      '#petPanel .item .tx b{display:block;font-size:15px}',
      '#petPanel .item .tx span{font-size:12px;color:var(--sub)}',
      '#petPanel .item .btn{padding:8px 12px;font-size:14px;flex:none}',
      '#petPanel .item .acts-r{display:flex;align-items:center;gap:6px;flex:none}',
      '#petPanel .item .btn.prev{padding:7px 10px;font-size:13px;background:#f3ede4;color:var(--ink)}',
      '#petPanel .item .btn.prev.on{background:var(--ink);color:#fff}',
      '#petPanel .acc{background:var(--card);border:1px solid var(--line);border-radius:16px;margin:8px 0;overflow:hidden}',
      '#petPanel .acc-hd{width:100%;border:0;background:transparent;padding:13px 14px;display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:700;color:var(--ink);cursor:pointer;text-align:left;font-family:inherit}',
      '#petPanel .acc-hd .meta{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--sub);font-weight:600}',
      '#petPanel .acc-bd{max-height:min(260px,34dvh);overflow-y:auto;-webkit-overflow-scrolling:touch;padding:2px 14px 10px;border-top:1px solid var(--line)}',
      '#petPanel .prev-bar{min-height:36px;display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 2px 4px;padding:6px 12px;border-radius:12px;background:#fff6e8;border:1px solid #f6dcb0;color:#8a5a10;font-size:13px;font-weight:600}',
      '#petPanel .prev-bar button{border:0;background:#e8833a;color:#fff;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer}',
      '#petPanel .done{font-size:13px;color:var(--ok);font-weight:600;flex:none}',
      '#petPanel input[type=text],#petPanel input[type=number]{width:100%;font-size:16px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);outline:none}',
      '#petPanel input:focus{border-color:var(--pri2);box-shadow:0 0 0 3px rgba(232,131,58,.15)}',
      '#petPanel .seg{display:flex;background:#efe7db;border-radius:12px;padding:3px;gap:3px}',
      '#petPanel .seg button{flex:1;border:0;background:transparent;border-radius:9px;padding:8px;font-size:14px;cursor:pointer;color:var(--sub);font-weight:600}',
      '#petPanel .seg button.on{background:#fff;color:var(--ink);box-shadow:0 1px 3px rgba(0,0,0,.08)}',
      '#petPanel .breeds{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px;margin-top:8px}',
      '#petPanel .breed{border:1.5px solid var(--line);background:#fff;border-radius:14px;padding:10px 8px;text-align:center;cursor:pointer;font-size:13px;line-height:1.3;color:var(--ink)}',
      '#petPanel .breed.on{border-color:var(--pri);box-shadow:0 0 0 3px rgba(232,131,58,.15)}',
      '#petPanel .sw{width:30px;height:30px;border-radius:50%;margin:0 auto 6px;border:2px solid #fff;box-shadow:0 0 0 1px var(--line)}',
      '#petPanel .welcome{min-height:100%;display:flex;flex-direction:column;justify-content:center;padding:20px 6px;text-align:center}',
      '#petPanel .welcome .big{font-size:26px;font-weight:800;margin:14px 0 6px}',
      '#petPanel .welcome .paw{width:76px;height:76px;margin:0 auto;border-radius:24px;background:linear-gradient(135deg,#f6a65a,#e8833a);color:#fff;display:flex;align-items:center;justify-content:center}',
      '#petPanel .link{background:none;border:0;color:var(--sub);text-decoration:underline;font-size:14px;cursor:pointer;margin-top:14px;padding:8px}',
      '#petPanel .lvl{display:flex;align-items:center;gap:14px}',
      '#petPanel .lvl .n{width:58px;height:58px;border-radius:18px;background:var(--ink);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-weight:800;font-size:22px;line-height:1}',
      '#petPanel .lvl .n small{font-size:10px;font-weight:500;opacity:.7;margin-bottom:2px}',
      '#petPanel .code{font-family:ui-monospace,Menlo,monospace;font-size:16px;letter-spacing:1px;background:#f6f1ea;border-radius:10px;padding:8px 10px;flex:1}',
      '#petPanel .warn{background:#fff6e8;border:1px solid #f6dcb0;color:#8a5a10;border-radius:12px;padding:10px 12px;font-size:13px;margin-top:10px}',
      '#petToast{position:fixed;left:50%;bottom:calc(100px + env(safe-area-inset-bottom));transform:translateX(-50%) translateY(10px);background:rgba(43,38,32,.94);color:#fff;padding:10px 18px;border-radius:999px;z-index:100250;font-size:14px;opacity:0;pointer-events:none;transition:opacity .2s,transform .2s;max-width:88vw;text-align:center;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif}',
      '#petToast.on{opacity:1;transform:translateX(-50%) translateY(0)}',
      '#petModal{position:fixed;inset:0;z-index:100200;background:rgba(20,16,12,.5);display:flex;align-items:center;justify-content:center;padding:20px;font-family:-apple-system,"PingFang TC","Noto Sans TC",sans-serif}',
      '#petModal .m{background:#fff;color:#2b2620;border-radius:18px;padding:20px;width:min(360px,100%);box-shadow:0 20px 50px rgba(0,0,0,.3)}',
      '#petModal .m b{display:block;font-size:17px;margin-bottom:6px}',
      '#petModal .m p{margin:0 0 16px;color:#6f655a;font-size:14px;line-height:1.5}',
      '#petModal .m .r{display:flex;gap:8px}',
      '#petModal .m input{width:100%;box-sizing:border-box;font-size:16px;padding:10px 12px;border:1px solid #ece4d8;border-radius:12px;margin:0 0 14px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit}',
      '#petModal .m button{flex:1;border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:600;cursor:pointer}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function toast(msg) {
    if (!toastEl) { toastEl = h('div', { id: 'petToast' }); document.body.appendChild(toastEl); }
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastEl._t); toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }
  function ask(title, text, okText, danger) {
    return new Promise(function (res) {
      if (modalEl) modalEl.remove();
      function done(v) { modalEl.remove(); modalEl = null; res(v); }
      modalEl = h('div', { id: 'petModal', onclick: function (e) { if (e.target === modalEl) done(false); } }, [
        h('div', { class: 'm' }, [
          h('b', { text: title }), h('p', { text: text }),
          h('div', { class: 'r' }, [
            h('button', { text: '取消', style: 'background:#f1ebe3;color:#2b2620', onclick: function () { done(false); } }),
            h('button', { text: okText || '確定', style: 'color:#fff;background:' + (danger ? '#d9534f' : '#e8833a'), onclick: function () { done(true); } })
          ])
        ])
      ]);
      document.body.appendChild(modalEl);
    });
  }
  root.PetAsk = ask;
  function askText(title, text, val, okText) {
    return new Promise(function (res) {
      if (modalEl) modalEl.remove();
      var inp = h('input', { type: 'text', maxlength: '12', autocomplete: 'off', value: val || '' });
      function done(v) { modalEl.remove(); modalEl = null; res(v); }
      inp.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) done(inp.value); });
      modalEl = h('div', { id: 'petModal', onclick: function (e) { if (e.target === modalEl) done(null); } }, [
        h('div', { class: 'm' }, [
          h('b', { text: title }), h('p', { text: text }), inp,
          h('div', { class: 'r' }, [
            h('button', { text: '取消', style: 'background:#f1ebe3;color:#2b2620', onclick: function () { done(null); } }),
            h('button', { text: okText || '確定', style: 'color:#fff;background:#e8833a', onclick: function () { done(inp.value); } })
          ])
        ])
      ]);
      document.body.appendChild(modalEl); setTimeout(function () { inp.focus(); inp.select(); }, 50);
    });
  }
  function askLobbyPets(pets, destLabel) {
    return new Promise(function (res) {
      if (modalEl) modalEl.remove();
      function done(v) { modalEl.remove(); modalEl = null; res(v); }
      var isTemple = destLabel === '土地公廟';
      var cbCss = 'width:18px;height:18px;margin:0;padding:0;flex:none;accent-color:#e8833a;cursor:pointer';
      var rowCss = 'display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;background:#fbf7f1;cursor:pointer;font-size:15px';
      var allCb = h('input', { type: 'checkbox', 'data-lobby-all': '1', style: cbCss });
      allCb.checked = true;
      var items = [];
      allCb.addEventListener('change', function () {
        var on = !!allCb.checked;
        items.forEach(function (it) { it.cb.checked = on; });
      });
      var list = h('div', { style: 'display:flex;flex-direction:column;gap:6px;max-height:46vh;overflow:auto;margin:0 0 14px' }, [
        h('label', { style: rowCss + ';background:#fdeedd;font-weight:700;color:#b8611f' }, [allCb, h('span', { text: '全部（' + pets.length + ' 隻）' })])
      ]);
      pets.forEach(function (p) {
        var cb = h('input', { type: 'checkbox', 'data-pet-id': p.id, style: cbCss });
        cb.checked = true;
        cb.addEventListener('change', function () {
          allCb.checked = items.every(function (it) { return !!it.cb.checked; });
        });
        items.push({ id: p.id, cb: cb });
        var bn = (C.breed(p.breedId) || {}).name || '';
        list.appendChild(h('label', { style: rowCss }, [
          cb,
          h('span', { text: p.name + (bn ? '（' + bn + '）' : ''), style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' })
        ]));
      });
      modalEl = h('div', { id: 'petModal', onclick: function (e) { if (e.target === modalEl) done(null); } }, [
        h('div', { class: 'm' }, [
          h('b', { text: isTemple ? '帶哪些寵物去土地公廟？' : '帶哪些寵物去大廳？' }),
          h('p', { text: isTemple ? '可勾選「全部」或個別挑選要一起去臺大土地公廟拜拜的寵物。' : '可勾選「全部」或個別挑選要帶進大廳的寵物。', style: 'margin-bottom:10px' }),
          list,
          h('div', { class: 'r' }, [
            h('button', { text: '取消', style: 'background:#f1ebe3;color:#2b2620', onclick: function () { done(null); } }),
            h('button', { text: isTemple ? '前往土地公廟' : '進入大廳', style: 'color:#fff;background:' + (isTemple ? '#c8342b' : '#2f6b45'), onclick: function () {
              var picked = items.filter(function (it) { return !!it.cb.checked; }).map(function (it) { return it.id; });
              if (!picked.length) { toast('至少選一隻寵物'); return; }
              done(picked);
            } })
          ])
        ])
      ]);
      document.body.appendChild(modalEl);
    });
  }
  function askDeletePet(pets) {
    return new Promise(function (res) {
      if (modalEl) modalEl.remove();
      function done(v) { modalEl.remove(); modalEl = null; res(v); }
      var chosenId = '', radios = [];
      var rbCss = 'width:18px;height:18px;margin:0;padding:0;flex:none;accent-color:#d9534f;cursor:pointer';
      var rowCss = 'display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;background:#fbf7f1;cursor:pointer;font-size:15px';
      var list = h('div', { style: 'display:flex;flex-direction:column;gap:6px;max-height:46vh;overflow:auto;margin:0 0 14px' });
      pets.forEach(function (p) {
        var rb = h('input', { type: 'radio', name: 'delPetPick', value: p.id, 'data-del-pet-id': p.id, style: rbCss });
        rb.addEventListener('change', function () { if (rb.checked) chosenId = p.id; });
        radios.push({ id: p.id, p: p, rb: rb });
        var bn = (C.breed(p.breedId) || {}).name || '';
        list.appendChild(h('label', { style: rowCss }, [
          rb,
          h('span', { text: p.name + (bn ? '（' + bn + '）' : ''), style: 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' })
        ]));
      });
      modalEl = h('div', { id: 'petModal', onclick: function (e) { if (e.target === modalEl) done(null); } }, [
        h('div', { class: 'm' }, [
          h('b', { text: '選擇要清除的寵物' }),
          h('p', { text: '請選擇要刪除哪一隻寵物（已消耗金幣不退還）。', style: 'margin-bottom:10px' }),
          list,
          h('div', { class: 'r' }, [
            h('button', { text: '取消', style: 'background:#f1ebe3;color:#2b2620', onclick: function () { done(null); } }),
            h('button', { text: '確認', style: 'color:#fff;background:#d9534f', onclick: function () {
              var picked = null;
              for (var i = 0; i < radios.length; i++) if (radios[i].rb.checked || radios[i].id === chosenId) { picked = radios[i].p; break; }
              if (!picked) { toast('請先選擇要刪除的寵物'); return; }
              done(picked);
            } })
          ])
        ])
      ]);
      document.body.appendChild(modalEl);
    });
  }
  var DONATE_URL = 'https://p.ecpay.com.tw/E4F33F4';
  function openDonateModal() {
    if (modalEl) modalEl.remove();
    function done() { if (modalEl) { modalEl.remove(); modalEl = null; } }
    var qrLink = h('a', { href: DONATE_URL, target: '_blank', rel: 'noopener noreferrer', style: 'display:inline-block;margin:0 auto 12px' }, [
      h('img', {
        src: './icons/ecpay-donate-qr.png',
        alt: '綠界 ECPay 抖內開發者 QR code',
        style: 'display:block;width:210px;max-width:68vw;height:auto;border-radius:12px;background:#fff;padding:8px;box-shadow:0 4px 16px rgba(0,0,0,.12)'
      })
    ]);
    var goLink = h('a', {
      href: DONATE_URL, target: '_blank', rel: 'noopener noreferrer',
      'data-donate-link': '1',
      style: 'flex:1;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;border-radius:12px;padding:11px;font-size:15px;font-weight:700;background:#19a957;color:#fff'
    }, ['前往綠界抖內']);
    modalEl = h('div', { id: 'petModal', 'data-donate-modal': '1', onclick: function (e) { if (e.target === modalEl) done(); } }, [
      h('div', { class: 'm', style: 'text-align:center;max-height:88dvh;overflow:auto' }, [
        h('b', { text: '抖內開發者' }),
        h('p', { text: '透過綠界 ECPay 安全贊助（支援信用卡／ATM／超商代碼），點擊按鈕或掃描下方 QR code 即可前往！', style: 'margin-bottom:10px' }),
        qrLink,
        h('div', { class: 'r' }, [
          h('button', { text: '關閉', style: 'background:#f1ebe3;color:#2b2620', onclick: done }),
          goLink
        ])
      ])
    ]);
    document.body.appendChild(modalEl);
  }

  var lastLoadedUid = null, guestMutatedInSession = false;
  function curAuthUid() {
    try {
      if (root.PetAuth) {
        if (typeof root.PetAuth.uid === 'function') {
          var u = String(root.PetAuth.uid() || '');
          if (u) return u;
        }
        if (typeof root.PetAuth.ready === 'function' && root.PetAuth.ready()) {
          return '';
        }
        if (typeof root.PetAuth.expectedUid === 'function') {
          return String(root.PetAuth.expectedUid() || '');
        }
      }
      try {
        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('pet_auth_guest_mode') === '1') return '';
      } catch (eG) {}
      return String((root.localStorage && root.localStorage.getItem('pet_auth_last_uid')) || '');
    } catch (e) { return ''; }
  }
  function migrateSafe(rawState) {
    if (ST && typeof ST.withTrustedCoins === 'function') {
      return ST.withTrustedCoins(function () { return C.migrate(rawState); });
    }
    return C.migrate(rawState);
  }
  function emit(name, detail) { try { root.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {} }
  function commit(saveOpts) {
    var u = curAuthUid();
    if (!u) guestMutatedInSession = true;
    if (S && S.__fromUnboundGuest) {
      delete S.__fromUnboundGuest;
      if (u && ST && typeof ST.setBoundUid === 'function' && !ST.getBoundUid()) ST.setBoundUid(u);
    }
    C.tick(S, now());
    ST.save(S, saveOpts);
    if (isOpen()) render();
  }
  function toStage() {
    var slot = body && body.querySelector('.pet-stage-slot');
    if (!slot) return;
    var d = slot.getBoundingClientRect().top - body.getBoundingClientRect().top;
    if (d < 0) body.scrollTo({ top: Math.max(0, body.scrollTop + d - 8), behavior: 'smooth' });
  }
  function act(r, ev, saveOpts) { toast(r.msg); if (r.ok && ev) emit('petui:action', ev); commit(saveOpts); if (r.ok && ev && ev.petId) toStage(); return r.ok; }
  function curPet() {
    if (!S || !S.owner) return null;
    var p = C.findPet(S, selId) || S.pets[0] || null;
    if (p) selId = p.id;
    return p;
  }
  function isOpen() { return panel && panel.style.display === 'flex'; }

  var backAfterQuiz = false, quizWatch = 0, quizFromRoom = false, quizOnClose = null;
  var QUIZ_IDS = ['random-quiz-prep-mask', 'random-quiz-cross-mask', 'random-quiz-loading-mask', 'random-quiz-mask', 'random-quiz-records-mask'];
  function quizOpen() { for (var i = 0; i < QUIZ_IDS.length; i++) if (document.getElementById(QUIZ_IDS[i])) return true; return false; }
  function goQuiz(opts) {
    var fromRoom = !!(opts && typeof opts === 'object' && opts.fromRoom);
    var onClose = (opts && typeof opts === 'object' && typeof opts.onClose === 'function') ? opts.onClose : null;
    if (!fromRoom) close();
    var direct = typeof root.openRandomQuizPrepOverlay === 'function' ? root.openRandomQuizPrepOverlay : null;
    var b = document.getElementById('btnRandomQuiz');
    if (!direct && !b) {
      toast('請點選左側的「隨機測驗」');
      if (onClose) try { onClose(); } catch (e) {}
      return false;
    }
    quizFromRoom = fromRoom;
    quizOnClose = onClose;
    backAfterQuiz = !fromRoom;
    if (direct) direct();
    else b.click();
    var t0 = Date.now(), seen = quizOpen();
    clearInterval(quizWatch);
    quizWatch = setInterval(function () {
      if (quizOpen()) { seen = true; return; }
      if (!seen && Date.now() - t0 < 4000) return;
      clearInterval(quizWatch);
      var cb = quizOnClose;
      var wasRoom = quizFromRoom;
      quizOnClose = null;
      quizFromRoom = false;
      if (cb) { try { cb(); } catch (e) {} }
      if (!wasRoom && backAfterQuiz) { backAfterQuiz = false; open(); }
      else backAfterQuiz = false;
    }, 350);
    return true;
  }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('#rq-main-review')) {
      backAfterQuiz = false;
      if (quizFromRoom && root.PetRoom && root.PetRoom.current) {
        var rm = root.PetRoom.current();
        if (rm) {
          if (typeof rm.enterExamMode === 'function' && rm.mode === 'desk' && rm.sess && rm.sess.kind === 'study') rm.enterExamMode();
          else if (typeof rm.close === 'function') rm.close(true);
        }
      }
    }
  }, true);

  function placeEntry() {
    var tries = 0;
    function attempt() {
      if (document.getElementById('btnPet')) return;
      var prog = document.getElementById('btnProgress');
      if (prog && prog.parentNode) {
        var b = document.createElement('button');
        b.id = 'btnPet';
        b.textContent = '我的寵物';
        b.className = prog.className || '';
        if (prog.style && prog.style.cssText) b.style.cssText = prog.style.cssText;
        b.addEventListener('click', function (e) { e.preventDefault(); open(); });
        prog.parentNode.insertBefore(b, prog.nextSibling);
        var f = document.getElementById('petEntryFloat'); if (f) f.remove();
        return;
      }
      tries++;
      if (tries === 20 && !document.getElementById('petEntryFloat')) {
        var fb = h('button', { id: 'petEntryFloat', text: '我的寵物', onclick: open });
        fb.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9998;background:#e8833a;color:#fff;border:0;border-radius:999px;padding:10px 16px;font-size:14px;font-weight:600;box-shadow:0 4px 14px rgba(0,0,0,.3);cursor:pointer';
        document.body.appendChild(fb);
      }
      if (tries < 120) setTimeout(attempt, 250);
    }
    attempt();
  }

  function bar(pct, color) {
    var b = h('div', { class: 'bar' }, [h('i')]);
    b.firstChild.style.width = Math.max(0, Math.min(100, pct)) + '%';
    b.firstChild.style.background = color;
    return b;
  }
  function stat(label, value, el) {
    return h('div', { class: 'stat' }, [h('div', { class: 'l' }, [h('span', { text: label }), h('b', { text: value })]), el]);
  }
  function bcsBar(v) {
    var w = h('div', { class: 'bcs' });
    for (var i = 1; i <= 9; i++) w.appendChild(h('i', { class: i === v ? 'cur' : ((i === 4 || i === 5) ? 'ideal' : '') }));
    return w;
  }
  function swatch(id) {
    var P = root.Pet3D && root.Pet3D.PARAMS && root.Pet3D.PARAMS[id];
    var c1 = P && P.col ? P.col : '#d9a066', c2 = P && P.col2 ? P.col2 : c1;
    var s = h('div', { class: 'sw' }); s.style.background = 'linear-gradient(135deg,' + c1 + ' 55%,' + c2 + ' 55%)'; return s;
  }

  /* 首次使用 */
  function renderWelcome() {
    if (restoring) return renderRestore();
    var nm = h('input', { type: 'text', placeholder: '你的名字', maxlength: '12', autocomplete: 'off' });
    function go() {
      var v = nm.value.trim(); if (!v) { toast('請輸入名字'); nm.focus(); return; }
      C.createOwner(S, v); tab = 'pet'; adoptOpen = true; commit(); toast('歡迎，' + v);
    }
    nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    body.appendChild(h('div', { class: 'welcome' }, [
      h('div', { class: 'paw', html: svg('pet', 44) }),
      h('div', { class: 'big', text: '開始養寵物' }),
      h('p', { class: 'muted', text: '答對國考題換金幣，用金幣照顧你的狗狗、貓咪、鳥兒、烏龜、守宮或小魚。' }),
      h('div', { style: 'margin:22px 0 12px' }, [nm]),
      h('button', { class: 'btn block', text: '開始', onclick: go }),
      h('button', { class: 'link', text: '我有備份檔，從備份還原', onclick: function () { restoring = true; render(); } })
    ]));
    setTimeout(function () { nm.focus(); }, 60);
  }
  function filePicker(label) {
    var f = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none' });
    f.addEventListener('change', function () {
      var file = f.files && f.files[0]; if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        var s = ST.parseBackup(String(rd.result));
        if (!s) { toast('這不是有效的備份檔'); return; }
        s.explicitResetTs = Date.now();
        S = migrateSafe(s); if (ST.guard) ST.guard(S); selId = null; restoring = false; tab = 'pet'; commit({ allowShrink: true });
        if (root.PetSync && typeof root.PetSync.flush === 'function') root.PetSync.flush();
        toast('還原完成');
      };
      rd.readAsText(file);
    });
    var b = h('button', { class: 'btn block', text: label, onclick: function () { f.click(); } });
    return h('div', {}, [f, b]);
  }
  function renderRestore() {
    body.appendChild(h('div', { class: 'welcome' }, [
      h('div', { class: 'paw', html: svg('backup', 44) }),
      h('div', { class: 'big', text: '從備份還原' }),
      h('p', { class: 'muted', text: '選擇之前在「備份」頁下載的 .json 檔。' }),
      h('div', { style: 'margin-top:22px' }, [filePicker('選擇備份檔')]),
      h('button', { class: 'link', text: '返回', onclick: function () { restoring = false; render(); } })
    ]));
  }

  /* 寵物 */
  function stageBusy() { var st = root.Pet3D && root.Pet3D.stage && root.Pet3D.stage(); return st && st.busy && st.busy(); }
  function renderPet() {
    var p = curPet();
    if (!p || adoptOpen) { renderAdopt(); return; }
    var b = C.breed(p.breedId), N = C.need(p), t = now(), cat = b.sp === 'cat', fd = C.food(p);

    body.appendChild(h('div', {
      'data-pet-game-tip': '1',
      style: 'margin:8px 0 4px;padding:7px 11px;border-radius:10px;background:#fef6e4;border:1px solid #f0dfc0;color:#8c5319;font-size:12px;font-weight:600;line-height:1.45',
      text: '遊戲小tips: 進入房間讀書10分鐘不間斷可得金幣2塊'
    }));

    var chips = h('div', { class: 'chips' });
    S.pets.forEach(function (x) {
      chips.appendChild(h('button', { class: 'chip' + (x.id === p.id ? ' on' : ''), text: x.name, onclick: function () { selId = x.id; render(); } }));
    });
    if (S.pets.length < S.owner.level) chips.appendChild(h('button', { class: 'chip add', html: svg('plus', 14) + '領養', onclick: function () { adoptOpen = true; adoptPick = null; render(); } }));
    if (S.pets.length > 1 || S.pets.length < S.owner.level) body.appendChild(chips);

    var roomBtn = h('button', { class: 'stage-room-btn', 'data-enter-room': '1', text: '進入房間', onclick: function (e) { if (e && e.stopPropagation) e.stopPropagation(); if (root.PetRoom) root.PetRoom.start(p.id); else toast('房間載入失敗，請重新整理'); } });
    roomBtn.addEventListener('pointerdown', function (e) { if (e && e.stopPropagation) e.stopPropagation(); });
    body.appendChild(h('div', { class: 'pet-stage-wrap' }, [
      h('div', { class: 'pet-stage-slot' }),
      roomBtn
    ]));

    var happyCap = C.overdueCare(p, t);
    var card = h('div', { class: 'card' }, [
      h('div', { class: 'name', style: 'display:flex;align-items:center;gap:8px' }, [p.name, h('button', { class: 'link', style: 'font-size:13px;font-weight:500', text: '改名', onclick: function () {
        askText('幫 ' + p.name + ' 改名', '寵物名字一週只能改一次。', p.name, '改名').then(function (v) { if (v != null) act(C.renamePet(S, p.id, v, now())); });
      } })]),
      h('div', { class: 'muted', text: b.name + '・' + C.ageText(p, t) + '・' + C.dayKey(p.adoptTs) + ' 領養' + (p.neutered ? '・已結紮' : '') }),
      stat('開心', Math.round(p.happy) + ' / ' + (happyCap ? C.CFG.capNoCare : 100), bar(p.happy, 'var(--pink)')),
      stat('今日' + (C.mammal(p) ? '飼料' : '食物'), p.fed + ' / ' + N + ' 單位・' + p.meals + ' 餐', bar(p.fed / N * 100, p.fed > N ? 'var(--warn)' : 'var(--ok)')),
      (function () { var ex = (p.excess || 0) + Math.max(0, p.fed - N), u = C.CFG.overUnit; return ex > 0 ? h('div', { class: 'muted', style: 'font-size:12px;margin-top:-2px', text: p.bcs >= 9 ? 'BCS 已到最高 9' : '累積多吃 ' + ex + ' 單位，滿 ' + u + ' 單位隔天 BCS +1（每天最多 +1）' }) : null; })(),
      stat('BCS', p.bcs + ' / 9 ' + C.bcsLabel(p.bcs) + (C.MUSCLE[p.muscle] && p.muscle ? '・' + C.MUSCLE[p.muscle] : ''), bcsBar(p.bcs))
    ]);
    if (happyCap) card.appendChild(h('div', { class: 'warn', text: '這個月的驅蟲或健康檢查還沒做，開心上限降為 ' + C.CFG.capNoCare + '。' }));
    body.appendChild(card);

    var full = false;
    body.appendChild(h('div', { class: 'sec', text: '餵食' + fd.meal + '・每天約 ' + N + ' 單位，吃越多 BCS 越高' }));
    var g = h('div', { class: 'grid4' });
    C.MEALS.forEach(function (m) {
      var bt = h('button', { class: 'btn ' + (m.id === 'meal' ? '' : 'soft'), onclick: function () { var r = C.feed(S, p.id, m.id, now()); act(r, { type: 'feed', petId: p.id, food: r.food }); } }, [m.name, h('small', { text: m.price + ' 金幣・' + m.units + ' 單位' })]);
      if (full) bt.disabled = true; g.appendChild(bt);
    });
    var cn = h('button', { class: 'btn', style: 'background:linear-gradient(135deg,#d9a441,#b97a1c)', onclick: function () { var r = C.feed(S, p.id, 'canned', now()); act(r, { type: 'feed', petId: p.id, food: 'canned' }); } }, [fd.canned, h('small', { text: C.CFG.cannedPrice + ' 金幣・開心 +' + C.CFG.cannedGain })]);
    if (full) cn.disabled = true; g.appendChild(cn);
    body.appendChild(g);

    var afInfo = C.autoFeederInfo ? C.autoFeederInfo(p, now()) : null;
    if (afInfo && afInfo.count > 0) {
      var afDesc;
      if (afInfo.food > 0) {
        var remMin = Math.ceil((afInfo.nextFeedInMs || 0) / 60000);
        var nextTxt = remMin <= 0 ? '即將放飯' : (remMin >= 60 ? (Math.floor(remMin / 60) + ' 小時' + (remMin % 60 ? (' ' + (remMin % 60) + ' 分') : '') + '後') : (remMin + ' 分鐘後'));
        afDesc = '剩餘飼料 ' + afInfo.food + ' / ' + afInfo.cap + ' 單位・每 ' + (afInfo.intervalHours || 6) + ' 小時自動放飯（下次 ' + nextTxt + '）';
      } else {
        afDesc = '剩餘飼料 0 / ' + afInfo.cap + ' 單位・補滿後每 ' + (afInfo.intervalHours || 6) + ' 小時自動放飯';
      }
      body.appendChild(h('div', { class: 'card', 'data-pet-feeder-card': '1', style: 'margin:8px 0 2px;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px' }, [
        h('div', { style: 'min-width:0' }, [
          h('b', { text: '自動餵食器（' + afInfo.count + ' / ' + afInfo.maxCount + ' 台）', style: 'display:block;font-size:14px' }),
          h('span', { class: 'muted', style: 'font-size:12px', text: afDesc })
        ]),
        afInfo.food > 0
          ? h('button', { class: 'btn soft', style: 'padding:7px 12px;font-size:13px;flex:none', text: '立即出糧', onclick: function () { var r = C.dispenseAutoFeeder(S, p.id, now()); act(r, { type: 'feed', petId: p.id, food: 'kibble' }); } })
          : h('button', { class: 'btn ghost', style: 'padding:7px 12px;font-size:13px;flex:none', text: '去補飼料', onclick: function () { tab = 'shop'; shopSec = 'feeder'; shopPrev = null; render(); } })
      ]));
    }

    var snFull = false;
    body.appendChild(h('div', { class: 'sec', text: '零食・每個 ' + C.CFG.snackPrice + ' 金幣・今天 ' + p.snacks + ' 個' }));
    var sg = h('div', { class: 'snk' });
    C.snackList(p).forEach(function (x) {
      var bt = h('button', { onclick: function () { var r = C.snack(S, p.id, now(), x.id); act(r, { type: 'snack', petId: p.id, snack: x.id }); } }, [x.name, h('small', { text: '+' + C.CFG.snackGain + ' 開心' })]);
      if (snFull) bt.disabled = true; sg.appendChild(bt);
    });
    body.appendChild(sg);

    body.appendChild(h('div', { class: 'sec', text: '互動' }));
    var ck = C.canPlay(p);
    var gear = C.gearOf(p).name;
    body.appendChild(h('button', { class: 'btn block', style: 'background:#3f8f63', onclick: function () { startPlay(p); } }, ['出門玩' + (gear ? '（' + gear + '）' : ''), h('small', { text: ck.ok ? '10 分鐘 +' + C.CFG.playGain + ' 開心' : ck.msg })]));
    var ac = h('div', { class: 'acts', style: 'margin-top:8px' });
    function aBtn(label, sub, fn, cls) { ac.appendChild(h('button', { class: 'btn ' + (cls || 'ghost'), onclick: fn }, [label, sub ? h('small', { text: sub }) : null])); }
    if (p.items.toy) aBtn('藏食玩具', p.daily.toy ? '今天玩過了' : '+' + C.CFG.toyGain + ' 開心', function () { doAct(p, function () { return C.useToy(S, p.id, 'toy', now()); }, { type: 'toy' }); });
    if (p.items.bubble && b.sp === 'fish') aBtn('開打氣石', p.daily.bubble ? '今天開過了' : '+' + C.CFG.scratchGain + ' 開心', function () { doAct(p, function () { return C.useToy(S, p.id, 'bubble', now()); }, { type: 'bubble' }); });
    if (p.items.uvb && C.TOYS.uvb.sp.indexOf(b.sp) >= 0) aBtn('曬 UVB 燈', p.daily.uvb ? '今天曬過了' : '+' + C.CFG.scratchGain + ' 開心', function () { doAct(p, function () { return C.useToy(S, p.id, 'uvb', now()); }, { type: 'bask' }); });
    if (p.items.scratcher && cat) aBtn('貓抓板', p.daily.scratcher ? '今天抓過了' : '+' + C.CFG.scratchGain + ' 開心', function () { doAct(p, function () { return C.useToy(S, p.id, 'scratcher', now()); }, { type: 'scratch' }); });
    ['shake', 'down', 'spin', 'grin'].forEach(function (k) {
      if (p.tricks[k] && C.trickOk(p, k)) aBtn(C.TRICKS[k].name, p.tricksToday < C.CFG.trickMax ? '+' + C.CFG.trickGain + ' 開心' : '表演', function () { doAct(p, function () { return C.perform(S, p.id, k, now()); }, { type: 'trick', trick: k }); });
    });
    if (p.tricks.nails && C.trickOk(p, 'nails')) aBtn('剪指甲', C.nailDue(p, t) ? '指甲長了' : '還很短', function () { doAct(p, function () { return C.trimNails(S, p.id, now()); }, { type: 'nails' }); }, C.nailDue(p, t) ? 'soft' : 'ghost');
    if (ac.childNodes.length) body.appendChild(ac);
    var okT = ['shake', 'down', 'spin', 'grin', 'nails'].filter(function (k) { return C.trickOk(p, k); });
    var lack = okT.filter(function (k) { return !p.tricks[k]; }).length;
    if (lack) body.appendChild(h('button', { class: 'link', style: 'margin-top:6px;display:block', text: '到商店學技能（' + okT.map(function (k) { return C.TRICKS[k].name; }).join('、') + '）', onclick: function () { tab = 'shop'; shopSec = 'skill'; shopPrev = null; render(); } }));
  }
  function doAct(p, fn, ev) {
    if (stageBusy()) { toast(p.name + ' 正在忙，等一下'); return; }
    var r = fn(); ev.petId = p.id;
    if (r.ok) emit('petui:action', ev);
    toast(r.msg); commit();
    if (r.ok) toStage();
  }
  function startPlay(p) {
    C.tick(S, now());
    var ck = C.canPlay(p);
    if (!ck.ok) { toast(ck.msg); return; }
    if (root.PetPlay && root.PetPlay.start) { emit('petui:action', { type: 'play', petId: p.id }); root.PetPlay.start(p.id, { stroller: ck.stroller, model: ck.model, go: ck.go, sp: ck.sp }); }
    else toast('戶外場景載入失敗，請重新整理');
  }

  var adPrev = null;
  function renderAdopt() {
    var has = S.pets.length > 0;
    if (S.pets.length >= S.owner.level) { adoptOpen = false; return renderPet(); }
    body.appendChild(h('div', { class: 'row', style: 'margin-top:8px' }, [
      h('div', { style: 'flex:1' }, [h('div', { class: 'name', text: '領養新寵物' }), h('div', { class: 'muted', text: '領養免費，之後每天要用金幣買飼料。' })]),
      has ? h('button', { class: 'btn ghost', text: '取消', onclick: function () { adoptOpen = false; render(); } }) : null
    ]));
    var seg = h('div', { class: 'seg', style: 'margin-top:14px' });
    C.SPECIES.forEach(function (x) {
      seg.appendChild(h('button', { class: adoptSp === x[0] ? 'on' : '', text: x[1], onclick: function () { adoptSp = x[0]; adoptPick = null; render(); } }));
    });
    body.appendChild(seg);
    var grid = h('div', { class: 'breeds', style: 'margin-top:12px' });
    var exSub = { hedgehog: '刺蝟', ferret: '貂', rodent: '鼠類', iguana: '鬣蜥', gecko: '守宮', frog: '角蛙', fish: '魚' };
    C.BREEDS.filter(function (b) { return (C.adoptGroupOf ? C.adoptGroupOf(b) : b.sp) === adoptSp; }).forEach(function (b) {
      var sub = b.sp === 'dog' ? ({ hard: '大型犬', mid: '中型犬', easy: '小型犬' })[b.tier] || '' : (b.sp === 'bird' ? ({ hard: '大型鳥', mid: '中型鳥', easy: '小型鳥' })[b.tier] || '' : (exSub[b.sp] || ''));
      var nmTxt = b.name.indexOf('（') > 0 ? b.name.replace(/（/, '\n（') : b.name;
      grid.appendChild(h('button', { class: 'breed' + (adoptPick === b.id ? ' on' : ''), onclick: function () { adoptPick = b.id; render(); setTimeout(function () { var el = body.querySelector('#petAdoptForm'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 30); } }, [swatch(b.id), h('div', { style: 'white-space:pre-line', text: nmTxt }), sub ? h('small', { text: sub, style: 'display:block;color:var(--sub);font-size:11px' }) : null]));
    });
    body.appendChild(grid);
    if (adoptPick) {
      var b = C.breed(adoptPick);
      var nm = h('input', { type: 'text', placeholder: '幫牠取名字', maxlength: '12', autocomplete: 'off' });
      var age = h('input', { type: 'number', min: '0', max: '20', step: '0.5', value: '1', inputmode: 'decimal' });
      var pbox = h('div', { class: 'avbox', style: 'height:210px;margin-top:10px' });
      if (adPrev && adPrev.api) adPrev.api.dispose();
      adPrev = { api: null }; var mineP = adPrev;
      if (root.PetAvatar && root.PetAvatar.previewPet) root.PetAvatar.previewPet(pbox, b.id).then(function (api) { if (mineP === adPrev && pbox.isConnected) mineP.api = api; else api.dispose(); }, function () { pbox.appendChild(h('div', { class: 'muted', style: 'padding:90px 0;text-align:center', text: '3D 載入失敗' })); });
      body.appendChild(h('div', { class: 'card', id: 'petAdoptForm' }, [
        h('div', { class: 'row' }, [(function () { var w = swatch(b.id); w.style.margin = '0'; return w; })(), h('b', { text: b.name, style: 'font-size:17px' })]),
        pbox,
        h('div', { class: 'muted', style: 'text-align:center;margin-top:4px', text: '左右拖曳可以轉動' }),
        h('div', { style: 'margin-top:12px' }, [nm]),
        h('div', { class: 'row', style: 'margin-top:8px' }, [h('span', { class: 'muted', text: '目前年齡（歲）', style: 'flex:none' }), age]),
        h('button', { class: 'btn block', style: 'margin-top:12px', text: '領養', onclick: function () {
          var r = C.adopt(S, b.id, nm.value, (parseFloat(age.value) || 0) * 365, now());
          if (r.ok) { selId = r.pet ? r.pet.id : null; adoptOpen = false; adoptPick = null; }
          act(r);
        } })
      ]));
    }
  }

  /* 商店 */
  function previewPetObj(p) {
    if (!p || !shopPrev || shopPrev.petId !== p.id) return null;
    var cl = {};
    for (var k in p) cl[k] = p[k];
    cl.items = Object.assign({}, p.items || {});
    cl.items.clothes = Object.assign({}, (p.items && p.items.clothes) || {});
    cl.equip = Object.assign({}, p.equip || {});
    cl.tricks = Object.assign({}, p.tricks || {});
    if (shopPrev.kind === 'clothes') {
      cl.items.clothes[shopPrev.key] = true;
      cl.wear = shopPrev.key;
    } else if (shopPrev.kind === 'gear') {
      if (shopPrev.key === 'harness') {
        cl.items.harness = true; cl.equip.harness = true; cl.equip.stroller = false;
      } else if (shopPrev.key === 'stroller') {
        cl.items.stroller = true; cl.equip.stroller = true; cl.equip.harness = false; cl._previewStroller = true;
      }
    } else if (shopPrev.kind === 'toy') {
      cl.items[shopPrev.key] = true;
    } else if (shopPrev.kind === 'skill') {
      cl.tricks[shopPrev.key] = 1;
    } else if (shopPrev.kind === 'feeder') {
      var curAf = (p.autoFeeder && p.autoFeeder.count) || 0;
      cl.autoFeeder = { count: Math.min(5, Math.max(1, curAf + (curAf < 5 ? 1 : 0))), food: Math.max(12, (p.autoFeeder && p.autoFeeder.food) || 0) };
    }
    return cl;
  }
  function triggerShopPreview(p, kind, key, label) {
    shopPrev = { petId: p.id, kind: kind, key: key, label: label };
    render();
    var ev = null;
    if (kind === 'toy') {
      if (key === 'toy') ev = { type: 'toy', petId: p.id };
      else if (key === 'scratcher') ev = { type: 'scratch', petId: p.id };
      else if (key === 'bubble') ev = { type: 'bubble', petId: p.id };
      else if (key === 'uvb') ev = { type: 'bask', petId: p.id };
    } else if (kind === 'skill') {
      ev = key === 'nails' ? { type: 'nails', petId: p.id } : { type: 'trick', trick: key, petId: p.id };
    } else if (kind === 'gear' || kind === 'clothes') {
      ev = { type: 'play', petId: p.id };
    }
    if (ev) setTimeout(function () { emit('petui:action', ev); }, 40);
  }
  function renderShop() {
    var p = curPet();
    if (!p) { body.appendChild(empty()); return; }
    if (shopPrev && shopPrev.petId !== p.id) shopPrev = null;
    if (S.pets.length >= 2) body.appendChild(petSwitch('幫誰買東西'));
    else body.appendChild(h('div', { class: 'sec', text: '幫 ' + p.name + ' 買東西' }));

    body.appendChild(h('div', { class: 'pet-stage-slot' }));
    if (shopPrev) {
      body.appendChild(h('div', { class: 'prev-bar' }, [
        h('span', { text: '預覽中：' + shopPrev.label }),
        h('button', { text: '取消預覽', onclick: function () { shopPrev = null; render(); } })
      ]));
    } else {
      body.appendChild(h('div', { class: 'muted', style: 'min-height:36px;display:flex;align-items:center;justify-content:center;font-size:12px;margin:6px 2px 4px', text: '展開下方分類後，點「預覽」可先在房間看 3D 效果' }));
    }

    function row(target, icon, name, desc, right, icStyle) {
      target.appendChild(h('div', { class: 'item' }, [
        h('div', { class: 'ic', text: icon, style: icStyle || '' }),
        h('div', { class: 'tx' }, [h('b', { text: name }), h('span', { text: desc })]),
        right
      ]));
    }
    function buyBtn(price, fn) { return h('button', { class: 'btn', onclick: fn }, [price + ' 金幣']); }
    function prevBtn(kind, key, label) {
      var on = !!(shopPrev && shopPrev.petId === p.id && shopPrev.kind === kind && shopPrev.key === key);
      return h('button', { class: 'btn prev' + (on ? ' on' : ''), 'data-preview': kind + ':' + key, text: on ? '預覽中' : '預覽', onclick: function () {
        if (on) { shopPrev = null; render(); }
        else triggerShopPreview(p, kind, key, label);
      } });
    }
    function withPrev(kind, key, label, mainEl) {
      return h('div', { class: 'acts-r' }, [prevBtn(kind, key, label), mainEl]);
    }
    function addAccordion(id, title, rowsFn) {
      var bd = h('div', { class: 'acc-bd', 'data-shop-body': id });
      rowsFn(bd);
      if (!bd.childNodes.length) return;
      var open = shopSec === id;
      var box = h('div', { class: 'acc', 'data-shop-sec': id });
      var hd = h('button', { class: 'acc-hd', 'data-shop-toggle': id, 'aria-expanded': open ? 'true' : 'false', onclick: function () {
        shopSec = open ? '' : id;
        render();
      } }, [
        h('span', { text: title }),
        h('span', { class: 'meta', text: bd.childNodes.length + ' 項 ' + (open ? '▾' : '▸') })
      ]);
      box.appendChild(hd);
      if (open) box.appendChild(bd);
      body.appendChild(box);
    }

    addAccordion('clothes', '衣服', function (cl) {
      var icons = {
        normal: '衣', trend: '潮', gold: '金', xmas: '聖', butterfly: '蝶', angel: '翼', sales: '衫', sailor: '水',
        rocker: '搖', vet: '醫', wizard: '魔', varsity: '棒', police: '警', party: '派', dino: '龍', reindeer: '鹿', chucky: '恰',
        sushi: '壽', boba: '奶', hotdog: '堡', cardboard: '箱', ramen: '麵', pineapple: '梨', toast: '吐', chef: '廚', banana: '蕉', cactus: '仙',
        ufo: '碟', jetpack: '火', propeller: '蜓', raincloud: '雲', planet: '星', ghost: '幽', samurai: '武', bubblesuit: '泡', dj: '音', dragon: '獅', briefs: '褲', ballet: '舞'
      };
      var icStyles = {
        gold: 'background:#fff3c4;color:#a87b00',
        xmas: 'background:#fde4e4;color:#c0392b',
        butterfly: 'background:#dff2ff;color:#0066cc',
        angel: 'background:#fff8dc;color:#b8860b',
        sales: 'background:#e8edf5;color:#2c3e50',
        sailor: 'background:#e3ecfa;color:#1e3a6e',
        rocker: 'background:#ece6f5;color:#2b1f3a',
        vet: 'background:#e0f5f2;color:#1f7a6e',
        wizard: 'background:#ede4fb;color:#5a2d91',
        varsity: 'background:#f7eed8;color:#2456a8',
        police: 'background:#dde8fa;color:#14366b',
        party: 'background:#ffe4f2;color:#c2185b',
        dino: 'background:#dff5e1;color:#247a34',
        reindeer: 'background:#f5e6d6;color:#7a431d',
        chucky: 'background:#fde4e0;color:#b82525',
        sushi: 'background:#ffe7dc;color:#d14b24',
        boba: 'background:#f5e6d3;color:#6e3d1a',
        hotdog: 'background:#fff0d4;color:#b85214',
        cardboard: 'background:#f2e4d0;color:#8a5a2b',
        ramen: 'background:#fde8e4;color:#b82c24',
        pineapple: 'background:#fff4cc;color:#9e6a00',
        toast: 'background:#f9ead2;color:#995c1e',
        chef: 'background:#eef2f7;color:#2c3e50',
        banana: 'background:#fff8cc;color:#a37b00',
        cactus: 'background:#dff4e4;color:#267336',
        ufo: 'background:#dffbf2;color:#0e7a5f',
        jetpack: 'background:#ffe8dd;color:#c93d18',
        propeller: 'background:#e4f3ff;color:#1d6fb8',
        raincloud: 'background:#e6ecf5;color:#3c5478',
        planet: 'background:#ebe5fb;color:#4a2fa6',
        ghost: 'background:#eef0f7;color:#4e5273',
        samurai: 'background:#fde3e3;color:#a81f1f',
        bubblesuit: 'background:#e3f6ff;color:#2779a8',
        dj: 'background:#f3e3ff;color:#8e1bb8',
        dragon: 'background:#ffe4dc;color:#c4241a',
        briefs: 'background:#f5f7fa;color:#5a6575;border:1px solid #dfe4ec',
        ballet: 'background:linear-gradient(135deg,#fff5e4,#ffd6e7);color:#b06a2b;border:1px solid #ecc97e'
      };
      Object.keys(C.CLOTHES).forEach(function (k) {
        var c = C.CLOTHES[k], on = p.wear === k, owned = p.items.clothes[k];
        if (c.until && !owned && now() > c.until) return;
        if (C.clothOk ? !C.clothOk(p, k) : (!C.mammal(p) && !c.allSp && k !== 'xmas')) return;
        var main = owned
          ? h('button', { class: 'btn ' + (on ? 'ghost' : 'soft'), text: on ? '脫下' : '穿上', onclick: function () { shopPrev = null; act(C.wear(S, p.id, on ? '' : k)); } })
          : buyBtn(c.price, function () { shopPrev = null; act(C.buyItem(S, p.id, k)); });
        var desc = (c.anim === true ? '動態特效・' : (c.anim === false ? '靜態造型・' : '')) + '穿著時每天開心少掉 ' + c.bonus;
        row(cl, icons[k] || '衣', c.name, desc, withPrev('clothes', k, c.name, main), icStyles[k] || '');
      });
    });

    addAccordion('gear', '外出', function (card) {
      function gearRow(k, icon, name, desc, price) {
        var main = p.items[k]
          ? h('button', { class: 'btn ' + (p.equip[k] ? 'ghost' : 'soft'), text: p.equip[k] ? '卸下' : '裝備', onclick: function () { shopPrev = null; act(C.equip(S, p.id, k, !p.equip[k])); } })
          : buyBtn(price, function () { shopPrev = null; act(C.buyItem(S, p.id, k)); });
        row(card, icon, name + (p.items[k] && p.equip[k] ? '・裝備中' : ''), desc, withPrev('gear', k, name, main));
      }
      var GS = C.gearSet(p), gk = C.gearOf(p).key;
      row(card, GS.base.name.charAt(GS.base.name.length - 1), GS.base.name + (gk === 'base' ? '・使用中' : ''), GS.base.desc, h('span', { class: 'muted', style: 'font-size:12px;white-space:nowrap', text: '已擁有' }));
      if (GS.harness) gearRow('harness', GS.harness.name.charAt(GS.harness.name.length - 1), GS.harness.name, GS.harness.desc, GS.harness.price);
      if (GS.stroller) gearRow('stroller', GS.stroller.name.charAt(GS.stroller.name.length - 1), GS.stroller.name, GS.stroller.desc, GS.stroller.price);
    });

    addAccordion('toy', '玩具', function (tc) {
      Object.keys(C.TOYS).forEach(function (k) {
        var it = C.TOYS[k]; if (it.sp.indexOf(C.spOf(p)) < 0) return;
        var main = p.items[k] ? h('span', { class: 'done', text: '已擁有' }) : buyBtn(it.price, function () { shopPrev = null; act(C.buyItem(S, p.id, k)); });
        row(tc, k === 'toy' ? '藏' : (k === 'uvb' ? '燈' : (k === 'bubble' ? '泡' : '抓')), it.name, it.desc, withPrev('toy', k, it.name, main), 'background:#e3f1fb;color:#2e78b7');
      });
    });

    addAccordion('skill', '技能', function (sk) {
      var skDesc = { shake: '伸出前腳跟你握手', down: '聽口令乖乖趴下', spin: '原地轉兩圈', grin: '露出牙齒對你笑', nails: '每 ' + C.CFG.nailDays + ' 天剪一次，開心 +' + C.CFG.nailGain };
      Object.keys(C.TRICKS).forEach(function (k) {
        var it = C.TRICKS[k]; if (!C.trickOk(p, k)) return;
        var main = p.tricks[k] ? h('span', { class: 'done', text: '已學會' }) : buyBtn(it.price, function () { shopPrev = null; act(C.learn(S, p.id, k)); });
        row(sk, it.name.slice(-2, -1) === '指' ? '剪' : it.name.charAt(0), it.name, skDesc[k], withPrev('skill', k, it.name, main), 'background:#f3e8fb;color:#8a4bb8');
      });
    });

    addAccordion('feeder', '自動餵食器', function (fdBox) {
      var af = C.autoFeederInfo ? C.autoFeederInfo(p, now()) : { count: 0, maxCount: 5, food: 0, cap: 0, price: 25, capPerUnit: 15, intervalHours: 6 };
      var mealName = C.food(p).meal;
      var buyMain = af.count >= af.maxCount
        ? h('span', { class: 'done', 'data-feeder-max': '1', text: '已達上限' })
        : h('button', { class: 'btn', 'data-feeder-buy': '1', text: af.price + ' 金幣', onclick: function () { shopPrev = null; act(C.buyAutoFeeder(S, p.id)); } });
      row(
        fdBox,
        '餵',
        '添購自動餵食器（' + af.count + ' / ' + af.maxCount + ' 個）',
        '每台可裝 ' + af.capPerUnit + ' 單位，最多 ' + af.maxCount + ' 個；有飼料時每 ' + (af.intervalHours || 6) + ' 小時自動放飯 1 次（儲糧 ' + af.food + ' / ' + af.cap + ' 單位）',
        withPrev('feeder', 'unit', '自動餵食器', buyMain),
        'background:#e6f6ee;color:#1e7a4c'
      );
      var packs = (C.AUTO_FEEDER && C.AUTO_FEEDER.packs) || [];
      packs.forEach(function (pk) {
        var locked = af.count <= 0;
        var full = !locked && af.food >= af.cap;
        var btn;
        if (locked) {
          btn = h('button', { class: 'btn ghost', 'data-feeder-pack': pk.id, disabled: 'disabled', text: '先買餵食器' });
        } else if (full) {
          btn = h('span', { class: 'done', 'data-feeder-pack-full': pk.id, text: '已裝滿' });
        } else {
          btn = h('button', { class: 'btn soft', 'data-feeder-pack': pk.id, text: pk.price + ' 金幣', onclick: function () { shopPrev = null; act(C.refillAutoFeeder(S, p.id, pk.id, now())); } });
        }
        row(
          fdBox,
          '糧',
          pk.name + '（' + mealName + '）',
          locked ? '購買自動餵食器後即可添購飼料放入' : ('放入自動餵食器，目前 ' + af.food + ' / ' + af.cap + ' 單位'),
          btn,
          'background:#fff2d9;color:#a8640c'
        );
      });
      if (af.count > 0 && af.food > 0) {
        row(
          fdBox,
          '出',
          '測試立即出糧（3 單位）',
          '從自動餵食器直接出糧給 ' + p.name + ' 吃，開心 +' + C.CFG.mealGain,
          h('button', { class: 'btn', 'data-feeder-dispense': '1', style: 'background:#3f8f63', text: '立即出糧', onclick: function () { shopPrev = null; var r = C.dispenseAutoFeeder(S, p.id, now()); act(r, { type: 'feed', petId: p.id, food: 'kibble' }); } }),
          'background:#e3f5ea;color:#247a45'
        );
      }
    });
  }
  function petSwitch(label) {
    if (S.pets.length < 2) return h('div');
    var chips = h('div', { class: 'chips' });
    S.pets.forEach(function (x) { chips.appendChild(h('button', { class: 'chip' + (x.id === selId ? ' on' : ''), text: x.name, onclick: function () { selId = x.id; render(); } })); });
    return h('div', {}, [h('div', { class: 'sec', text: label }), chips]);
  }
  function empty() {
    return h('div', { class: 'welcome' }, [h('p', { class: 'muted', text: '先領養一隻寵物。' }), h('button', { class: 'btn', text: '去領養', onclick: function () { tab = 'pet'; adoptOpen = true; render(); } })]);
  }

  /* 照護 */
  function renderCare() {
    var p = curPet();
    if (!p) { body.appendChild(empty()); return; }
    var mk = C.monthKey(now());
    body.appendChild(petSwitch('照護對象'));
    body.appendChild(h('div', { class: 'sec', text: '每月照護（' + mk.replace('-', ' 年 ') + ' 月）' }));
    var card = h('div', { class: 'card' });
    function row(icon, name, desc, price, done, kind) {
      card.appendChild(h('div', { class: 'item' }, [
        h('div', { class: 'ic', text: icon, style: 'background:#e6f3ec;color:#2f8a57' }),
        h('div', { class: 'tx' }, [h('b', { text: name }), h('span', { text: desc })]),
        done ? h('span', { class: 'done', text: '已完成' }) : h('button', { class: 'btn', text: price + ' 金幣', onclick: function () { act(C.care(S, p.id, kind, now())); } })
      ]));
    }
    row('驅', '驅蟲', '每月一次', C.CFG.dewormPrice, p.care.deworm === mk, 'deworm');
    row('檢', '健康檢查', '每月一次', C.CFG.checkupPrice, p.care.checkup === mk, 'checkup');
    body.appendChild(card);
    body.appendChild(h('p', { class: 'muted', style: 'margin:4px 2px', text: '每月 ' + C.CFG.graceDays + ' 號後還沒做完，開心上限會降到 ' + C.CFG.capNoCare + '。' }));
    if (!C.mammal(p)) return;
    body.appendChild(h('div', { class: 'sec', text: '一次性' }));
    var c2 = h('div', { class: 'card' }); card = c2;
    row('紮', '結紮', '之後食量需求 -10%，比較容易變胖', C.CFG.neuterPrice, p.neutered, 'neuter');
    body.appendChild(c2);
  }

  /* 飼主 */
  var avPrev = null;
  var avEdTab = 'basic';
  function avatarEditor() {
    var o = S.owner, look = C.normalizeLook ? C.normalizeLook(o.look) : o.look, LK = C.LOOK;
    o.look = look;
    var box = h('div', { class: 'avbox' });
    if (avPrev && avPrev.api) { avPrev.api.dispose(); }
    avPrev = { el: box, api: null };
    var mine = avPrev;
    if (root.PetAvatar) root.PetAvatar.preview(box, look).then(function (api) { if (mine === avPrev && box.isConnected) mine.api = api; else api.dispose(); }, function () { box.appendChild(h('div', { class: 'muted', style: 'padding:90px 0;text-align:center', text: '3D 載入失敗' })); });
    var ed = h('div');
    function set(k, v) {
      look[k] = v;
      if (k === 'g') { var d = C.defaultLook(v); look.hair = d.hair; look.bottom = d.bottom; }
      if (!curAuthUid()) guestMutatedInSession = true;
      ST.save(S); draw(); if (avPrev && avPrev.api) avPrev.api.update(look);
      if (root.PetSocial) root.PetSocial.publish();
    }
    function picks(label, key, names, skipFn) {
      var w = h('div', { class: 'pick' });
      names.forEach(function (n, i) {
        if (skipFn && skipFn(i)) return;
        w.appendChild(h('button', { class: (look[key] | 0) === i ? 'on' : '', 'data-av-key': key, 'data-av-val': String(i), text: n, onclick: function () { set(key, i); } }));
      });
      return [h('div', { class: 'lbl', text: label }), w];
    }
    function dots(label, key, cols) {
      var w = h('div', { class: 'dots' });
      cols.forEach(function (c, i) { var b = h('button', { class: (look[key] | 0) === i ? 'on' : '', 'aria-label': label + (i + 1), onclick: function () { set(key, i); } }); b.style.background = c; w.appendChild(b); });
      return [h('div', { class: 'lbl', text: label }), w];
    }
    function draw() {
      ed.innerHTML = '';
      var subSeg = h('div', { class: 'seg', style: 'margin-top:12px' });
      [['basic', '外型與髮型'], ['outfit', '上衣與下身'], ['acc', '墨鏡・飾品・手錶']].forEach(function (t) {
        subSeg.appendChild(h('button', { class: avEdTab === t[0] ? 'on' : '', 'data-av-tab': t[0], text: t[1], onclick: function () { avEdTab = t[0]; draw(); } }));
      });
      ed.appendChild(subSeg);

      var nodes = [];
      if (avEdTab === 'basic') {
        var seg = h('div', { class: 'seg', style: 'margin-top:10px' });
        [['m', '男生'], ['f', '女生']].forEach(function (x) { seg.appendChild(h('button', { class: look.g === x[0] ? 'on' : '', text: x[1], onclick: function () { if (x[0] !== 'm' && (look.bottom | 0) === 11) look.bottom = 0; set('g', x[0]); } })); });
        nodes.push(seg);
        nodes = nodes.concat(
          picks('體型', 'body', LK.body),
          picks('髮型', 'hair', LK.hair),
          dots('髮色', 'hairCol', LK.hairCol),
          dots('膚色', 'skin', LK.skin)
        );
      } else if (avEdTab === 'outfit') {
        nodes = nodes.concat(
          picks('上衣與外套', 'top', LK.top),
          dots('上衣顏色', 'topCol', LK.cloth),
          picks('下身', 'bottom', LK.bottom, function (i) { return i === 11 && look.g !== 'm'; }),
          dots('下身顏色', 'botCol', LK.cloth)
        );
      } else {
        nodes = nodes.concat(
          picks('墨鏡', 'glasses', LK.glasses),
          picks('耳環', 'earring', LK.earring),
          picks('項鏈（金 / 銀）', 'neckMetal', LK.metal)
        );
        if ((look.neckMetal | 0) > 0) {
          nodes = nodes.concat(
            picks('項鏈粗細', 'neckThick', LK.thick),
            picks('項鏈墜飾', 'neckCharm', LK.neckCharm)
          );
        }
        nodes = nodes.concat(picks('左手手鐲（金 / 銀）', 'braceLMetal', LK.metal));
        if ((look.braceLMetal | 0) > 0) nodes = nodes.concat(picks('左手手鐲粗細', 'braceLThick', LK.thick));
        nodes = nodes.concat(picks('右手手鐲（金 / 銀）', 'braceRMetal', LK.metal));
        if ((look.braceRMetal | 0) > 0) nodes = nodes.concat(picks('右手手鐲粗細', 'braceRThick', LK.thick));
        nodes = nodes.concat(picks('智慧手錶 VM watch', 'vmWatch', LK.vmWatch));
      }
      nodes.forEach(function (x) { ed.appendChild(x); });
    }
    draw();
    return h('div', { class: 'card' }, [box, h('div', { class: 'muted', style: 'text-align:center;margin-top:6px;font-size:12px', text: '拖曳可以轉動，點一下會揮手。全部免費，隨意搭配。' }), ed]);
  }
  function achCard() {
    var c = h('div', { class: 'card' });
    C.ACH.forEach(function (a) {
      var got = S.ach[a.id] || 0, n = S.stats[a.id] || 0, next = a.steps[got];
      var st = h('div', { class: 'st' });
      a.steps.forEach(function (x, i) { st.appendChild(h('i', { class: i < got ? 'on' : '', text: String(x) })); });
      c.appendChild(h('div', { class: 'ach' }, [
        h('div', { style: 'flex:1;min-width:0' }, [h('b', { text: a.name, style: 'font-size:15px;display:block' }), h('span', { class: 'muted', style: 'font-size:12px', text: '累計 ' + n + ' 次' + (next ? '・下一個 ' + next + ' 次 +' + a.reward[got] + ' 金幣' : '・全部完成') })]),
        st
      ]));
    });
    return c;
  }
  function renderOwner() {
    var o = S.owner, lv = o.level, max = C.CFG.maxLevel;
    if (root.PetAuth && root.PetAuth.available && root.PetAuth.available()) {
      var signed = root.PetAuth.isSignedIn();
      var em = root.PetAuth.email();
      body.appendChild(h('div', { class: 'sec', text: '雲端帳號' }));
      body.appendChild(h('div', { class: 'card' }, [
        h('div', { class: 'row' }, [
          h('div', { style: 'flex:1;min-width:0' }, [
            h('b', { text: signed ? (em || '已登入') : '尚未登入（僅本機保存）', style: 'display:block;font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }),
            h('span', { class: 'muted', text: signed ? '已啟用帳號保護與自動雲端同步' : '資料僅存在此瀏覽器易遺失，且無法即時雲端同步或使用線上好友大廳' })
          ]),
          signed
            ? h('button', { class: 'btn ghost', style: 'color:#c0392b;flex:none', text: '登出', onclick: function () {
                ask('登出帳號？', '登出後本機資料不會刪除，但會暫停雲端同步與線上社交。', '登出', true).then(function (ok) {
                  if (!ok) return;
                  root.PetAuth.signOut().then(function () { toast('已登出'); render(); });
                });
              } })
            : h('button', { class: 'btn', style: 'flex:none', text: '立即登入', onclick: function () { root.PetAuth.openModal({ onSuccess: function () { render(); } }); } })
        ])
      ]));
    }
    var up = lv < max
      ? h('button', { class: 'btn block', style: 'margin-top:14px', onclick: function () { act(C.upgrade(S)); } }, ['升到等級 ' + (lv + 1), h('small', { text: C.CFG.levelCosts[lv - 1] + ' 金幣・可多養 1 隻' })])
      : h('div', { class: 'muted', style: 'margin-top:12px', text: '已達最高等級' });
    body.appendChild(h('div', { class: 'card', style: 'margin-top:12px' }, [
      h('div', { class: 'lvl' }, [
        h('div', { class: 'n' }, [h('small', { text: 'LV' }), String(lv)]),
        h('div', { style: 'flex:1' }, [
          h('div', { class: 'name', style: 'display:flex;align-items:center;gap:8px' }, [o.name, h('button', { class: 'link', style: 'font-size:13px;font-weight:500', text: '改名', onclick: function () {
            askText('修改飼主名字', '飼主名字一天只能改一次，好友看到的名字也會更新。', o.name, '改名').then(function (v) {
              if (v == null) return; var r = C.renameOwner(S, v, now()); act(r);
              if (r.ok && root.PetSocial && root.PetSocial.publish) root.PetSocial.publish();
            });
          } })]),
          h('div', { class: 'muted', text: '可養 ' + lv + ' 隻・目前 ' + S.pets.length + ' 隻・累計答對 ' + S.stats.quizCorrect + ' 題' })
        ])
      ]),
      stat('等級', lv + ' / ' + max, bar(lv / max * 100, 'var(--pri)')),
      up
    ]));
    // 排行榜入口（飼主頁面）
    (function () {
      var LB = root.PetLeaderboard;
      var award = LB && LB.getMyAward ? LB.getMyAward() : null;
      var showT = LB && LB.isTitleVisible ? LB.isTitleVisible() : true;
      body.appendChild(h('div', { class: 'sec', text: '排行榜' }));
      var lbCard = h('div', { class: 'card', 'data-owner-leaderboard-card': '1' }, [
        award ? h('div', { style: 'margin-bottom:10px;display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:linear-gradient(135deg,#fff5b8,#ffd043,#d4890d);color:#3a2000;font-weight:900;font-size:12px;box-shadow:0 0 10px rgba(255,208,67,.55)' }, ['✦ ' + award.title + ' ✦' + (showT ? '' : '（已隱藏）')]) : false,
        h('button', { class: 'btn block', 'data-open-leaderboard': '1', text: '排行榜', onclick: function () { if (root.PetLeaderboard && root.PetLeaderboard.open) root.PetLeaderboard.open(); else toast('排行榜載入中'); } })
      ]);
      body.appendChild(lbCard);
    })();
    // 測驗對戰入口（放在飼主裡頭，排行榜的下一個）
    (function () {
      var BT = root.PetBattle;
      body.appendChild(h('div', { class: 'sec', 'data-owner-battle-sec': '1', text: '測驗對戰' }));
      body.appendChild(h('div', { class: 'card', 'data-owner-battle-card': '1' }, [
        h('button', { class: 'btn block', 'data-open-battle-hub': '1', text: '測驗對戰', onclick: function () { if (BT && BT.openHub) BT.openHub(); else toast('對戰模組載入中'); } })
      ]));
    })();
    body.appendChild(h('div', { class: 'sec', text: '飼主形象' }));
    body.appendChild(avatarEditor());
    body.appendChild(h('div', { class: 'sec', text: '外部作答紀錄連動' }));
    (function () {
      var recs = readExternalExamRecords();
      var seenKeys = Object.keys((S && S.examRecSeen) || {});
      body.appendChild(h('div', { class: 'card', 'data-owner-exam-sync-card': '1' }, [
        h('b', { text: '作答紀錄自動換金幣（1 題答對 = 1 金幣）', style: 'display:block;font-size:15px' }),
        h('p', { class: 'muted', style: 'margin:4px 0 10px', text: '已連動 ' + seenKeys.length + ' 筆外部作答紀錄（目前本機共有 ' + recs.length + ' 筆作答紀錄）。在外面交卷答對會自動增加寵物金幣。' }),
        h('div', { class: 'grid2' }, [
          h('button', { class: 'btn', 'data-sync-exam-records': '1', text: '立即同步紀錄', onclick: function () {
            var r = syncExternalRecords(false);
            if (r && r.addedCoins <= 0) toast('目前所有外部作答紀錄都已同步完成');
            render();
          } }),
          h('button', { class: 'btn ghost', 'data-open-exam-records': '1', text: '查看外部作答紀錄', onclick: function () {
            if (typeof root.showExamRecords === 'function') { close(); root.showExamRecords(); }
            else toast('請先回到外部頁面點選「作答紀錄」');
          } })
        ])
      ]));
    })();
    body.appendChild(h('div', { class: 'sec', text: '成就' }));
    body.appendChild(achCard());
    var hidden = '••••-••••-••••', rc = h('div', { class: 'code', text: hidden });
    body.appendChild(h('div', { class: 'sec', text: '我的代碼' }));
    body.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'muted', text: '好友碼（可以給朋友）' }),
      h('div', { class: 'row', style: 'margin:4px 0 12px' }, [h('div', { class: 'code', text: o.friendCode }), copyBtn(o.friendCode)]),
      h('div', { class: 'muted', text: '恢復碼（私密，不要給別人）' }),
      h('div', { class: 'row', style: 'margin-top:4px' }, [rc, h('button', { class: 'btn ghost', text: '顯示', onclick: function (e) {
        var show = rc.textContent === hidden; rc.textContent = show ? o.recoveryCode : hidden; e.currentTarget.textContent = show ? '隱藏' : '顯示';
      } })])
    ]));
    renderBackup();
    body.appendChild(h('div', { class: 'sec', text: '重新開始' }));
    body.appendChild(h('div', { class: 'card' }, [
      h('b', { text: '刪除飼主和寵物，保留金幣', style: 'font-size:16px' }),
      h('p', { class: 'muted', style: 'margin:4px 0 12px', text: '飼主名字、等級、所有寵物和買過的物品都會刪除。目前的 ' + S.coins + ' 金幣會留下來。' }),
      h('button', { class: 'btn danger block', text: '刪除資料（保留金幣）', onclick: function () {
        ask('刪除飼主和寵物？', '等級、寵物和物品都會刪除，無法復原。' + S.coins + ' 金幣會保留。', '刪除', true).then(function (ok) {
          if (!ok) return;
          var keep = S.coins, seen = S.quizSeen, exSeen = S.examRecSeen;
          S = C.newState();
          if (ST && ST.withTrustedCoins) ST.withTrustedCoins(function () { S.coins = keep; }); else S.coins = keep;
          S.quizSeen = seen || {}; S.examRecSeen = exSeen || {}; S.explicitResetTs = Date.now();
          if (ST.guard) ST.guard(S);
          selId = null; adoptOpen = false; tab = 'pet'; ST.save(S, { allowShrink: true }); render(); toast('已重新開始，保留 ' + keep + ' 金幣');
        });
      } }),
      h('button', { class: 'link', style: 'display:block;margin:10px auto 0;color:var(--bad)', text: '清除所有寵物資料（包含金幣）', onclick: function () {
        ask('清除所有資料？', '飼主、寵物和金幣都會刪除，無法復原。建議先下載備份。', '清除', true).then(function (ok) {
          if (!ok) return;
          S = C.newState(); S.explicitResetTs = Date.now(); if (ST.guard) ST.guard(S); selId = null; adoptOpen = false; tab = 'pet'; ST.save(S, { allowShrink: true }); render(); toast('已清除');
        });
      } })
    ]));
    body.appendChild(h('div', { class: 'sec', text: '清除單個寵物' }));
    var delOneBtn = h('button', { class: 'btn danger block', 'data-delete-single-pet': '1', text: '清除單個寵物（已消耗金幣不退還）', onclick: function () {
      if (!S.pets.length) { toast('目前沒有寵物可以清除'); return; }
      askDeletePet(S.pets).then(function (target) {
        if (!target) return;
        ask('再次確認刪除 ' + target.name + '？', '刪了就不再有 ' + target.name + ' 的任何資料了（含衣服、玩具、技能，且已消耗金幣不退還），確定嗎？', '確定刪除', true).then(function (ok) {
          if (!ok) return;
          var r = C.removePet(S, target.id);
          if (r.ok) {
            S.explicitResetTs = Date.now();
            if (selId === target.id) selId = S.pets[0] ? S.pets[0].id : null;
            if (shopPrev && shopPrev.petId === target.id) shopPrev = null;
          }
          act(r, null, { allowShrink: true });
          if (r.ok && root.PetSocial && root.PetSocial.publish) root.PetSocial.publish();
        });
      });
    } });
    if (!S.pets.length) delOneBtn.disabled = true;
    body.appendChild(h('div', { class: 'card' }, [
      h('b', { text: '清除單個寵物（已消耗金幣不退還）', style: 'font-size:16px' }),
      h('p', { class: 'muted', style: 'margin:4px 0 12px', text: S.pets.length ? '可挑選單一寵物刪除，其餘寵物與剩餘金幣皆會保留；已消耗的金幣不會退還。' : '目前沒有可清除的寵物。' }),
      delOneBtn
    ]));
    body.appendChild(h('div', { class: 'sec', text: '支持開發者' }));
    body.appendChild(h('div', { class: 'card' }, [
      h('b', { text: '抖內開發者', style: 'font-size:16px' }),
      h('p', { class: 'muted', style: 'margin:4px 0 12px', text: '覺得系統有幫助的話，歡迎透過綠界自由贊助支持維護與更新！' }),
      h('button', { class: 'btn block', 'data-donate-btn': '1', style: 'background:#19a957', text: '抖內開發者', onclick: openDonateModal })
    ]));
  }
  function copyBtn(txt) {
    return h('button', { class: 'btn ghost', text: '複製', onclick: function () {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('已複製'); }, function () { toast(txt); });
      else toast(txt);
    } });
  }

  /* 備份與歷史快照救援 */
  function fmtSnapTs(ts) {
    if (!ts) return '時間未記錄';
    var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function applyRecoveredState(rawSnap, label) {
    if (!rawSnap || !rawSnap.owner) return false;
    var cloned = JSON.parse(JSON.stringify(rawSnap));
    delete cloned.__fromUnboundGuest;
    cloned.explicitResetTs = Date.now();
    S = migrateSafe(cloned);
    if (ST.guard) ST.guard(S);
    selId = null; adoptOpen = false; restoring = false; tab = 'pet';
    commit({ allowShrink: true });
    if (root.PetSync && typeof root.PetSync.flush === 'function') root.PetSync.flush();
    if (root.PetSocial) {
      try { if (root.PetSocial.stop) root.PetSocial.stop(); if (root.PetSocial.start) root.PetSocial.start(); } catch (e) {}
    }
    toast('已還原：' + (label || '歷史進度備份'));
    return true;
  }
  function openRecoveryModal() {
    if (modalEl) { modalEl.remove(); modalEl = null; }
    var snaps = (ST && typeof ST.listRecoverySnapshots === 'function') ? ST.listRecoverySnapshots(S) : [];
    function done() { if (modalEl) { modalEl.remove(); modalEl = null; } }
    var list = h('div', { style: 'display:flex;flex-direction:column;gap:8px;max-height:52vh;overflow:auto;margin:0 0 14px' });
    if (!snaps.length) {
      list.appendChild(h('div', { style: 'padding:12px;border-radius:12px;background:#fbf7f1;color:#6f655a;font-size:13.5px;line-height:1.5', text: '目前這台瀏覽器內沒有找到其他歷史備份槽。若先前曾開啟舊版 12 碼雲端同步，可點右上角「同步」輸入 12 碼還原碼找回。' }));
    } else {
      snaps.forEach(function (it) {
        var o = it.state.owner || {};
        var petNames = (it.state.pets || []).map(function (p) { return p.name; }).join('、') || '無寵物';
        var row = h('div', { style: 'padding:10px 12px;border-radius:12px;background:' + (it.richerThanCurrent && it.sameOwner ? '#fff6e8;border:1.5px solid #e8833a' : '#fbf7f1;border:1px solid #ece4d8') + ';display:flex;flex-direction:column;gap:6px' }, [
          h('div', { style: 'display:flex;justify-content:space-between;align-items:center;gap:6px' }, [
            h('b', { style: 'font-size:14px;margin:0', text: it.label + (it.richerThanCurrent && it.sameOwner ? '（建議救援）' : '') }),
            h('span', { style: 'font-size:11.5px;color:#8a7f72', text: fmtSnapTs(it.ts) })
          ]),
          h('div', { style: 'font-size:13px;color:#4a4238;line-height:1.45', text: '飼主 ' + (o.name || '?') + '（LV ' + it.metrics.level + '・' + (o.friendCode || '-') + '）・金幣 ' + it.metrics.coins + '・已解鎖物品 ' + it.metrics.unlocked + ' 件' }),
          h('div', { style: 'font-size:12.5px;color:#6f655a', text: '寵物（' + it.metrics.pets + ' 隻）：' + petNames }),
          h('button', {
            text: '還原此份進度',
            style: 'border:0;border-radius:10px;padding:8px 10px;font-size:13.5px;font-weight:700;cursor:pointer;background:#e8833a;color:#fff;margin-top:2px',
            onclick: function () {
              done();
              ask('確定還原這份備份？', '將還原「' + (o.name || '') + '」（金幣 ' + it.metrics.coins + '、寵物 ' + it.metrics.pets + ' 隻），並同步保存。', '確定還原', false).then(function (ok) {
                if (ok) applyRecoveredState(it.state, it.label);
              });
            }
          })
        ]);
        list.appendChild(row);
      });
    }
    modalEl = h('div', { id: 'petModal', 'data-recovery-modal': '1', onclick: function (e) { if (e.target === modalEl) done(); } }, [
      h('div', { class: 'm', style: 'width:min(410px,100%)' }, [
        h('b', { text: '本機歷史備份救援' }),
        h('p', { text: '系統已自動保護高水位存檔與同步前快照。若進度曾因重整或切換異常回退，可從下方挑選最完整的紀錄還原：', style: 'margin-bottom:10px' }),
        list,
        h('div', { class: 'r' }, [
          h('button', { text: '關閉', style: 'background:#f1ebe3;color:#2b2620', onclick: done })
        ])
      ])
    ]);
    document.body.appendChild(modalEl);
  }
  function renderBackup() {
    var snaps = (ST && typeof ST.listRecoverySnapshots === 'function') ? ST.listRecoverySnapshots(S) : [];
    var rescueHit = null;
    for (var i = 0; i < snaps.length; i++) {
      if (snaps[i].sameOwner && snaps[i].richerThanCurrent) { rescueHit = snaps[i]; break; }
    }
    body.appendChild(h('div', { class: 'sec', text: '備份與進度救援' }));
    body.appendChild(h('div', { class: 'card' }, [
      rescueHit ? h('div', { class: 'warn', style: 'margin:0 0 10px;border-color:#e8833a;background:#fff4e5;color:#8a4500;font-weight:600', text: '⚠️ 偵測到本機有更完整的歷史進度備份（金幣 ' + rescueHit.metrics.coins + '・寵物 ' + rescueHit.metrics.pets + ' 隻），點下方「本機歷史備份救援」即可一鍵找回！' }) : null,
      h('p', { class: 'muted', style: 'margin:0 0 12px', text: '系統會自動保留本機高水位保護快照。換手機或清除瀏覽器資料前，也建議下載備份檔。' }),
      h('div', { class: 'grid2' }, [
        h('button', { class: 'btn', text: '下載備份檔', onclick: function () { ST.exportJson(S); toast('已下載備份'); } }),
        (function () { var w = filePicker('從備份還原'); w.lastChild.className = 'btn ghost block'; return w; })()
      ]),
      h('button', { class: 'btn soft block', 'data-open-local-recovery': '1', style: 'margin-top:8px', text: '搜尋本機歷史備份救援' + (snaps.length ? '（找到 ' + snaps.length + ' 份）' : ''), onclick: openRecoveryModal })
    ]));
  }

  /* 大廳與好友 */
  function renderLobby() {
    var SO = root.PetSocial;
    body.appendChild(h('div', { class: 'lobby-hero', style: 'margin-top:12px' }, [
      h('b', { text: '椰林大廳' }),
      h('p', { text: '臺大校總區（椰林大道、獸醫館與後草皮、動物醫院、土地公廟），帶寵物一起散步、拜拜求考運或坐下來讀書。' }),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' }, [
        h('button', { class: 'btn', style: 'background:#fff;color:#2f6b45', text: '進入大廳', onclick: function () {
          if (!S.pets.length) { toast('先領養一隻寵物'); return; }
          if (!root.PetLobby) { toast('大廳載入失敗，請重新整理'); return; }
          askLobbyPets(S.pets).then(function (ids) {
            if (!ids || !ids.length) return;
            root.PetLobby.start(ids);
          });
        } }),
        h('button', { class: 'btn', 'data-lobby-temple-entry': '1', style: 'background:#fde8e4;color:#a8241d', text: '土地公廟', onclick: function () {
          if (!S.pets.length) { toast('先領養一隻寵物'); return; }
          if (!root.PetLobby) { toast('大廳載入失敗，請重新整理'); return; }
          askLobbyPets(S.pets, '土地公廟').then(function (ids) {
            if (!ids || !ids.length) return;
            root.PetLobby.start(ids, { spawn: 'temple' });
          });
        } }),
        h('button', { class: 'btn', style: 'background:#fef6e4;color:#8c4a12', text: '總圖討論室', onclick: function () {
          if (!S.owner) { toast('請先建立飼主資料'); return; }
          if (!root.PetDiscuss) { toast('討論室模組載入失敗，請重新整理'); return; }
          root.PetDiscuss.openMenu();
        } }),
        h('button', { class: 'btn', style: 'background:#e7f5ed;color:#1f6f46', text: '讀書分析・交流版', onclick: function () {
          if (!root.PetLobby || !root.PetLobby.shared || !root.PetLobby.shared.openStudyStats) { toast('讀書模組載入中'); return; }
          root.PetLobby.shared.openStudyStats(document.body, S, 0);
        } })
      ])
    ]));
    var needLogin = !!(root.PetAuth && root.PetAuth.available && root.PetAuth.available() && !root.PetAuth.isSignedIn());
    var st = SO ? SO.status() : 'off';
    if (needLogin) {
      body.appendChild(h('div', { class: 'warn', style: 'display:flex;align-items:center;justify-content:space-between;gap:10px' }, [
        h('span', { text: '目前為未登入本機模式，登入帳號後才能使用線上大廳、好友與私訊。' }),
        h('button', { class: 'btn', style: 'padding:6px 12px;font-size:13px;flex:none', text: '登入', onclick: function () { root.PetAuth.openModal({ onSuccess: function () { render(); } }); } })
      ]));
    } else if (st !== 'ok') {
      body.appendChild(h('div', { class: 'warn', text: st === 'denied' ? '線上功能目前無法連線（資料庫權限），大廳只能自己逛。' : (st === 'off' ? '目前離線，大廳只能自己逛。' : '連線中…') }));
    }
    var rq = SO && SO.reqList ? SO.reqList() : [];
    if (rq.length) {
      body.appendChild(h('div', { class: 'sec', text: '好友邀請（' + rq.length + '）' }));
      var rc = h('div', { class: 'card' });
      rq.forEach(function (q) {
        rc.appendChild(h('div', { class: 'item' }, [
          h('div', { class: 'tx' }, [h('b', { text: q.name }), h('span', { text: '想加你為好友' })]),
          h('button', { class: 'btn ghost', text: '略過', onclick: function () { SO.declineReq(q.code); render(); } }),
          h('button', { class: 'btn', text: '接受', style: 'margin-left:6px', onclick: function () { SO.acceptReq(q.code).then(function (r) { toast(r.msg); render(); }); } })
        ]));
      });
      body.appendChild(rc);
    }
    function addLobbyAcc(id, title, metaText, fillFn) {
      var open = lobbySec === id;
      var box = h('div', { class: 'acc', 'data-lobby-sec': id, style: 'margin-top:10px' });
      var hd = h('button', { class: 'acc-hd', 'data-lobby-toggle': id, 'aria-expanded': open ? 'true' : 'false', onclick: function () {
        lobbySec = open ? '' : id;
        render();
      } }, [
        h('span', { text: title }),
        h('span', { class: 'meta', text: metaText + ' ' + (open ? '▾' : '▸') })
      ]);
      box.appendChild(hd);
      if (open) {
        var bd = h('div', { class: 'acc-bd', 'data-lobby-body': id });
        fillFn(bd);
        box.appendChild(bd);
      }
      body.appendChild(box);
    }
    var frUnread = S.friends.some(function (f) { return SO && SO.unread(f.code); });
    addLobbyAcc('friends', '好友', S.friends.length + ' 位' + (frUnread ? '・新訊息' : ''), function (list) {
      if (!S.friends.length) {
        list.appendChild(h('p', { class: 'muted', style: 'margin:10px 0', text: '還沒有好友。在大廳靠近其他玩家按「交流」→「送出好友邀請」，或輸入好友碼。' }));
        return;
      }
      S.friends.forEach(function (f) {
        var info = SO && SO.profile(f.code), live = info && Date.now() - (info.ts || 0) < 120000;
        var unread = SO && SO.unread(f.code);
        var fname = (info && info.name) || f.name;
        var subTxt = f.code;
        if (info && Array.isArray(info.pets) && info.pets.length > 1) {
          subTxt = '養了 ' + info.pets.length + ' 隻寵物（' + info.pets.slice(0, 2).map(function (x) { return x.name; }).join('、') + (info.pets.length > 2 ? '…' : '') + '）';
        } else if (info && info.pet) {
          subTxt = '帶著 ' + info.pet.name + '（' + ((C.breed(info.pet.breedId) || {}).name || '') + '）';
        }
        list.appendChild(h('div', { class: 'item' }, [
          h('span', { class: 'on-dot' + (live ? ' live' : '') }),
          h('div', { class: 'tx' }, [h('b', { text: fname }), h('span', { text: subTxt })]),
          h('button', { class: 'btn soft', 'data-visit-friend': f.code, style: 'background:#efe8fb;color:#6b4bb8', text: '拜訪', onclick: function () { if (SO && SO.visitFriend) SO.visitFriend(f.code, fname); } }),
          h('button', { class: 'btn soft', 'data-battle-friend': f.code, style: 'background:#ffeae5;color:#c93b55', text: '對戰', onclick: function () { if (root.PetBattle && root.PetBattle.openCreate) root.PetBattle.openCreate({ targetCode: f.code, targetName: fname }); } }),
          h('button', { class: 'btn ' + (unread ? '' : 'ghost'), text: unread ? '新訊息' : '聊天', onclick: function () { if (SO) SO.openChat(f.code, fname); } }),
          h('button', { class: 'btn ghost', style: 'color:#c0392b', text: '刪除', onclick: function () {
            ask('刪除好友？', '要把 ' + fname + ' 從好友名單移除嗎？之後可以再用好友碼加回來。', '刪除', true).then(function (ok) { if (ok && SO && SO.removeFriend) { SO.removeFriend(f.code); toast('已刪除好友'); render(); } });
          } })
        ]));
      });
    });
    var th = SO && SO.threadList ? SO.threadList() : [];
    var thUnread = th.some(function (t) { return t.unread; });
    addLobbyAcc('threads', '對話紀錄', th.length + ' 筆' + (thUnread ? '・新訊息' : ''), function (tc) {
      if (!th.length) {
        tc.appendChild(h('p', { class: 'muted', style: 'margin:10px 0', text: '還沒有對話。在大廳靠近其他玩家按「交流」就能聊天。' }));
        return;
      }
      th.forEach(function (t) {
        var fr = SO.hasFriend(t.code), d = new Date(t.ts), when = t.ts ? (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : '';
        tc.appendChild(h('div', { class: 'item' }, [
          h('div', { class: 'tx' }, [h('b', { text: t.name + (fr ? '' : '（非好友）') }), h('span', { text: (t.from === S.owner.friendCode ? '你：' : '') + t.last.slice(0, 40) + (when ? '・' + when : '') })]),
          h('button', { class: 'btn ' + (t.unread ? '' : 'ghost'), text: t.unread ? '新訊息' : '開啟', onclick: function () { SO.openChat(t.code, t.name); } }),
          h('button', { class: 'btn ghost', style: 'color:#c0392b', text: '刪除', onclick: function () {
            ask('刪除對話紀錄？', '只會刪除你這邊和 ' + t.name + ' 的紀錄，對方那邊不受影響。', '刪除', true).then(function (ok) { if (ok && SO.clearThread) SO.clearThread(t.code); });
          } })
        ]));
      });
    });
    if (SO && S.friends.length) SO.fetchProfiles(S.friends.map(function (f) { return f.code; }), function () { if (isOpen() && tab === 'lobby') render(); });
    var inp = h('input', { type: 'text', placeholder: '輸入好友碼', maxlength: '8', autocomplete: 'off', style: 'text-transform:uppercase' });
    body.appendChild(h('div', { class: 'sec', text: '用好友碼加好友' }));
    body.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'row' }, [inp, h('button', { class: 'btn', text: '邀請', onclick: function () {
        var code = inp.value.trim().toUpperCase();
        if (!SO) { toast('目前離線'); return; }
        SO.addFriendByCode(code).then(function (r) { toast(r.msg); if (r.ok) { inp.value = ''; render(); } });
      } })]),
      h('div', { class: 'muted', style: 'margin-top:8px', text: '我的好友碼：' + S.owner.friendCode })
    ]));
  }

  /* 外框 */
  function build() {
    panel = h('div', { id: 'petPanel' });
    sheet = h('div', { class: 'sheet' });
    panel.appendChild(sheet);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
    document.body.appendChild(panel);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen() && !modalEl && !document.getElementById('petPlayRoot')) close(); });
  }
  function render() {
    if (!panel) return;
    var keep = body ? body.scrollTop : 0, sameTab = sheet._tab === (S.owner ? tab : 'welcome');
    var oldAcc = body && body.querySelector ? body.querySelector('.acc-bd') : null;
    var keepAccSec = oldAcc && oldAcc.getAttribute ? (oldAcc.getAttribute('data-shop-body') || oldAcc.getAttribute('data-lobby-body')) : '';
    var keepAccTop = oldAcc ? (oldAcc.scrollTop || 0) : 0;
    var oldSlot = sheet.querySelector('.pet-stage-slot'), stageNode = oldSlot && oldSlot.firstChild;
    sheet.innerHTML = '';
    var hd = h('div', { class: 'hd' }, [h('div', { class: 't', text: S.owner ? '我的寵物' : '' })]);
    if (S.owner) {
      hd.appendChild(h('div', { class: 'coin', html: svg('coin', 20) + '<span>' + S.coins + '</span>' }));
      hd.appendChild(h('button', { class: 'earn', text: '賺金幣', onclick: goQuiz }));
    }
    hd.appendChild(h('button', { class: 'x', html: svg('close', 22), 'aria-label': '關閉', onclick: close }));
    sheet.appendChild(hd);
    body = h('div', { class: 'bd' });
    sheet.appendChild(body);
    if (!S.owner) { renderWelcome(); sheet._tab = 'welcome'; return; }
    if (tab === 'pet') renderPet();
    else if (tab === 'shop') renderShop();
    else if (tab === 'care') renderCare();
    else if (tab === 'owner') renderOwner();
    else if (tab === 'lobby') renderLobby();
    else { tab = 'pet'; renderPet(); }
    var slot = body.querySelector('.pet-stage-slot');
    if (slot && stageNode) slot.appendChild(stageNode);
    var nav = h('div', { class: 'nav' });
    [['pet', '寵物'], ['shop', '商店'], ['care', '照護'], ['lobby', '大廳'], ['owner', '飼主']].forEach(function (n) {
      var badge = n[0] === 'lobby' && root.PetSocial && root.PetSocial.unread() ? '<i style="position:absolute;top:6px;margin-left:16px;width:8px;height:8px;border-radius:50%;background:#e74c3c"></i>' : '';
      nav.appendChild(h('button', { class: tab === n[0] ? 'on' : '', style: 'position:relative', html: svg(n[0], 22) + badge + '<span>' + n[1] + '</span>', onclick: function () { if (tab !== n[0]) { tab = n[0]; adoptOpen = false; shopPrev = null; if (tab === 'shop') shopSec = ''; if (tab === 'lobby') lobbySec = ''; render(); body.scrollTop = 0; } } }));
    });
    sheet.appendChild(nav);
    if (sameTab) {
      body.scrollTop = keep;
      if (keepAccSec) {
        var newAcc = body.querySelector ? body.querySelector('.acc-bd') : null;
        if (newAcc && newAcc.getAttribute && (newAcc.getAttribute('data-shop-body') === keepAccSec || newAcc.getAttribute('data-lobby-body') === keepAccSec)) newAcc.scrollTop = keepAccTop;
      }
    }
    sheet._tab = tab;
    var prevPet = (tab === 'shop' && curPet()) ? previewPetObj(curPet()) : null;
    emit('petui:render', { tab: tab, petId: selId, slot: slot || null, preview: prevPet });
  }
  function getEntryEl() { return document.getElementById('appEntryOverlay'); }
  function isEntryOpen() {
    var ov = getEntryEl();
    return !!(ov && !ov.classList.contains('hidden') && ov.style.display !== 'none');
  }
  function closeEntry() {
    var ov = getEntryEl();
    if (ov) { ov.classList.add('hidden'); ov.style.display = 'none'; }
  }
  function openEntry() {
    var ov = getEntryEl();
    if (!ov) return false;
    close();
    ov.classList.remove('hidden');
    ov.style.display = 'flex';
    return true;
  }
  function chooseEntry(which) {
    closeEntry();
    if (which === 'pet') {
      if (panel) open();
      else root.__openPetOnReady = true;
      return 'pet';
    }
    return 'exam';
  }
  function bindQuickPet() {
    var q = document.getElementById('btnQuickPet');
    if (q && !q.__petBound) {
      q.__petBound = true;
      q.addEventListener('click', function (e) { e.preventDefault(); open(); });
    }
    var bp = document.getElementById('entryBtnPet');
    if (bp && !bp.__petBound) {
      bp.__petBound = true;
      bp.addEventListener('click', function () { chooseEntry('pet'); });
    }
    var be = document.getElementById('entryBtnExam');
    if (be && !be.__petBound) {
      be.__petBound = true;
      be.addEventListener('click', function () { chooseEntry('exam'); });
    }
  }
  var autoRescuePrompted = false;
  function maybeAutoPromptRecovery() {
    if (autoRescuePrompted || !S || !S.owner || S.explicitResetTs) return;
    if (!ST || typeof ST.listRecoverySnapshots !== 'function' || typeof ST.progressMetrics !== 'function') return;
    var snaps = ST.listRecoverySnapshots(S);
    if (!snaps.length) return;
    var curM = ST.progressMetrics(S);
    var u = curAuthUid();
    var bound = (ST.getBoundUid && ST.getBoundUid()) || '';
    var hit = null;
    for (var i = 0; i < snaps.length; i++) {
      var cand = snaps[i];
      if (cand.sameOwner && cand.richerThanCurrent) { hit = cand; break; }
      // 若使用者在額度超限／重整異常看到歡迎頁後誤建了新的 LV1 空帳號，而本機 vetpet_v1 仍有原本高進度存檔，主動彈出救援
      if (!hit && curM.level <= 1 && curM.pets <= 1 && curM.unlocked === 0 &&
          (!bound || bound === u) && cand.metrics.score > curM.score + 1000) {
        hit = cand;
      }
    }
    if (hit) {
      autoRescuePrompted = true;
      setTimeout(function () { if (isOpen()) openRecoveryModal(); }, 120);
    }
  }
  function open() {
    if (!panel) return;
    if (root.PetAuth && root.PetAuth.available && root.PetAuth.available() && !root.PetAuth.isSignedIn() && !(root.PetAuth.isGuest && root.PetAuth.isGuest()) && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      root.PetAuth.requireAuth(function () { open(); }, { allowGuest: true });
      return;
    }
    closeEntry();
    lobbySec = '';
    C.tick(S, now());
    var recR = syncExternalRecords(true);
    if (S.owner && (!recR || !(recR.syncedCount > 0))) {
      ST.save(S, { passive: true });
    }
    panel.style.display = 'flex'; document.body.style.overflow = 'hidden';
    render();
    maybeAutoPromptRecovery();
    if (studyActive) updateStudyBar();
  }
  function close() {
    if (!panel) return;
    panel.style.display = 'none'; document.body.style.overflow = '';
    emit('petui:render', { tab: null, petId: null, slot: null });
    if (studyActive) updateStudyBar();
  }

  function readExternalExamRecords() {
    try {
      var raw = root.localStorage && root.localStorage.getItem('examRecords');
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function notifyCoinDelta(delta, quiet, msg) {
    if (!delta) return;
    if (!curAuthUid()) guestMutatedInSession = true;
    ST.save(S);
    if (!quiet) toast(msg || ('+' + delta + ' 金幣'));
    emit('petui:coins', { coins: S.coins, delta: delta });
    if (root.PetRoom && root.PetRoom.current && root.PetRoom.current() && root.PetRoom.current().updCoins) root.PetRoom.current().updCoins();
    if (root.PetLobby && root.PetLobby.current && root.PetLobby.current() && root.PetLobby.current().updCoins) root.PetLobby.current().updCoins();
    if (isOpen()) render();
  }
  function syncExternalRecords(quiet) {
    if (!S || !S.owner || !C || !C.syncExamRecords) return { ok: false, addedCoins: 0, syncedCount: 0, totalCorrect: 0 };
    var r = ST && ST.withTrustedCoins
      ? ST.withTrustedCoins(function () { return C.syncExamRecords(S, readExternalExamRecords()); })
      : C.syncExamRecords(S, readExternalExamRecords());
    if (r.syncedCount > 0) {
      if (!curAuthUid()) guestMutatedInSession = true;
      ST.save(S);
    }
    if (r.addedCoins > 0) {
      notifyCoinDelta(r.addedCoins, quiet, '已同步 ' + r.syncedCount + ' 筆作答紀錄，獲得 +' + r.addedCoins + ' 金幣！');
    }
    return r;
  }
  function onExamRecord(row, quiet) {
    if (!S || !C || !C.syncExamRecords || !row) return { ok: false, addedCoins: 0, syncedCount: 0, totalCorrect: 0 };
    var r = ST && ST.withTrustedCoins
      ? ST.withTrustedCoins(function () { return C.syncExamRecords(S, [row]); })
      : C.syncExamRecords(S, [row]);
    if (r.syncedCount > 0) {
      if (!curAuthUid()) guestMutatedInSession = true;
      if (S.owner) ST.save(S);
    }
    if (r.addedCoins > 0) {
      notifyCoinDelta(r.addedCoins, quiet, '外部作答紀錄連動：答對 ' + r.totalCorrect + ' 題，+' + r.addedCoins + ' 金幣！');
    }
    return r;
  }

  function onCorrect(qid, quiet, sid) {
    if (!S) return 0;
    var n = C.awardQuiz(S, String(qid), now(), sid);
    if (n) {
      if (!curAuthUid()) guestMutatedInSession = true;
      if (S.owner) ST.save(S);
      if (!quiet) toast('+1 金幣');
      emit('petui:coins', { coins: S.coins, delta: n });
      if (root.PetRoom && root.PetRoom.current && root.PetRoom.current() && root.PetRoom.current().updCoins) root.PetRoom.current().updCoins();
      if (root.PetLobby && root.PetLobby.current && root.PetLobby.current() && root.PetLobby.current().updCoins) root.PetLobby.current().updCoins();
    }
    return n;
  }
  function skip(hours) { timeOffset += hours * 3600000; commit(); return '已快轉 ' + hours + ' 小時（重新整理後還原）'; }

  /* 讀書模式 ↔ 歷屆考題 / 我的寵物 背景持續計時浮動列 */
  var studyActive = null, studyBar = null, studyTimerEl = null, studyPetBtn = null, studySceneBtn = null, studyIv = 0;
  function fmtStudyTime(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h0 = Math.floor(s / 3600), m0 = Math.floor((s % 3600) / 60), x0 = s % 60;
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return (h0 ? h0 + ':' : '') + p(m0) + ':' + p(x0);
  }
  function updateStudyBar() {
    if (!studyActive || !studyBar) return;
    if (typeof studyActive.onTick === 'function') {
      try { studyActive.onTick(); } catch (e) {}
    }
    var sec = typeof studyActive.getSec === 'function' ? studyActive.getSec() : 0;
    var paused = typeof studyActive.isPaused === 'function' ? !!studyActive.isPaused() : false;
    if (studyTimerEl) studyTimerEl.textContent = '📖 讀書中 ' + fmtStudyTime(sec) + (paused ? '（暫停）' : '');
    if (studyPetBtn) studyPetBtn.textContent = isOpen() ? '歷屆考題' : '回到我的動物';
  }
  function clearStudyBridge() {
    if (studyIv) { clearInterval(studyIv); studyIv = 0; }
    if (studyBar) { studyBar.remove(); studyBar = null; }
    studyTimerEl = null; studyPetBtn = null; studySceneBtn = null;
    studyActive = null;
  }
  function enterStudyExam(session) {
    if (!session) return null;
    clearStudyBridge();
    studyActive = session;
    closeEntry();
    close();
    document.body.style.overflow = '';
    var bar = h('div', {
      id: 'petStudyFloatBar',
      'data-study-float-bar': '1',
      style: 'position:fixed;left:50%;bottom:calc(12px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100040;display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 16px);padding:8px 10px;border-radius:18px;background:rgba(24,38,32,.94);color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.38);border:1px solid rgba(255,255,255,.16);font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif'
    });
    var tm = h('span', {
      'data-study-timer': '1',
      style: 'font-size:13px;font-weight:800;padding:0 4px;font-variant-numeric:tabular-nums;white-space:nowrap',
      text: '📖 讀書中 00:00'
    });
    var btnCss = 'border:0;border-radius:999px;padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;white-space:nowrap;';
    var scBtn = h('button', {
      'data-study-return-scene': '1',
      style: btnCss + 'background:#3f8f63;color:#fff',
      text: '回到' + (session.label || '房間'),
      onclick: function () {
        var s0 = studyActive;
        clearStudyBridge();
        if (s0 && typeof s0.onReturnScene === 'function') s0.onReturnScene();
      }
    });
    var petBtn = h('button', {
      'data-study-return-pet': '1',
      style: btnCss + 'background:#e8833a;color:#fff',
      text: '回到我的動物',
      onclick: function () {
        if (isOpen()) {
          close();
          document.body.style.overflow = '';
        } else {
          open();
        }
        updateStudyBar();
      }
    });
    var endBtn = h('button', {
      'data-study-end': '1',
      style: btnCss + 'background:rgba(255,255,255,.16);color:#fff',
      text: '結束',
      onclick: function () {
        var s0 = studyActive;
        clearStudyBridge();
        if (s0 && typeof s0.onEnd === 'function') s0.onEnd();
      }
    });
    bar.appendChild(tm);
    bar.appendChild(scBtn);
    bar.appendChild(petBtn);
    bar.appendChild(endBtn);
    document.body.appendChild(bar);
    studyBar = bar; studyTimerEl = tm; studySceneBtn = scBtn; studyPetBtn = petBtn;
    updateStudyBar();
    studyIv = setInterval(updateStudyBar, 1000);
    return bar;
  }

  function resolveLocalStateForUid(u, prevS, wasGuest, hadSessionGuestEdit) {
    var loaded = u
      ? (ST.loadForUid ? ST.loadForUid(u) : ST.load())
      : (ST.loadGuest ? ST.loadGuest() : ST.load());
    if (!u) {
      return { state: migrateSafe(loaded || C.newState()), hasSavedOwner: !!(loaded && loaded.owner), migratedFromGuest: false };
    }
    if (loaded && loaded.owner) {
      var nextS = migrateSafe(loaded);
      if (wasGuest && hadSessionGuestEdit && prevS && prevS.owner &&
          prevS.owner.friendCode && prevS.owner.friendCode === nextS.owner.friendCode &&
          ST.isRegression && ST.isRegression(prevS, nextS)) {
        ST.save(prevS, { uid: u });
        return { state: prevS, hasSavedOwner: true, migratedFromGuest: false };
      }
      return { state: nextS, hasSavedOwner: true, migratedFromGuest: false };
    }
    // 本機優先鐵律：即使 Firebase 超出額度或完全斷網，只要未綁定（或同 UID）的本機存檔有進度，立刻先寫入該帳號的本機槽保存！
    var bound = (ST.getBoundUid && ST.getBoundUid()) || '';
    var guestCand = (wasGuest && hadSessionGuestEdit && prevS && prevS.owner)
      ? prevS
      : (ST.loadGuest ? ST.loadGuest() : null);
    if (guestCand && guestCand.owner && (!bound || bound === u)) {
      var adopted = migrateSafe(JSON.parse(JSON.stringify(guestCand)));
      delete adopted.__fromUnboundGuest;
      if (ST.setBoundUid && !bound) ST.setBoundUid(u);
      ST.save(adopted, { uid: u });
      return { state: adopted, hasSavedOwner: true, migratedFromGuest: true };
    }
    return { state: migrateSafe(loaded || C.newState()), hasSavedOwner: false, migratedFromGuest: false };
  }
  function reloadForAccount() {
    var u = curAuthUid();
    if (lastLoadedUid !== null && u === lastLoadedUid) return;
    var res = resolveLocalStateForUid(u, S, lastLoadedUid === '', guestMutatedInSession);
    guestMutatedInSession = false;
    S = res.state;
    lastLoadedUid = u;
    if (ST.guard) ST.guard(S);
    selId = null; adoptOpen = false; adoptPick = null; shopPrev = null; restoring = false;
    C.tick(S, now());
    if (res.hasSavedOwner && S.owner && !res.migratedFromGuest) {
      ST.save(S, { passive: true, uid: u });
    }
    if (root.PetSocial) {
      try {
        if (root.PetSocial.stop) root.PetSocial.stop();
        if (S.owner && root.PetSocial.start) root.PetSocial.start();
      } catch (e) {}
    }
    if (isOpen()) {
      render();
      maybeAutoPromptRecovery();
    }
  }
  function init() {
    lastLoadedUid = curAuthUid();
    var res0 = resolveLocalStateForUid(lastLoadedUid, null, false, false);
    S = res0.state;
    if (ST.guard) ST.guard(S);
    css(); build(); C.tick(S, now());
    var recR = syncExternalRecords(true);
    if (S.owner && !res0.migratedFromGuest && (!recR || !(recR.syncedCount > 0))) {
      ST.save(S, { passive: true });
    }
    placeEntry(); bindQuickPet(); ST.requestPersist();
    root.addEventListener('petauth:change', reloadForAccount);
    if (root.__openPetOnReady) { root.__openPetOnReady = false; open(); }
  }
  root.AppEntry = { open: openEntry, close: closeEntry, isOpen: isEntryOpen, choose: chooseEntry };
  root.PetStudyBridge = {
    enterExam: enterStudyExam,
    clear: clearStudyBridge,
    refresh: updateStudyBar,
    active: function () { return studyActive; },
    bar: function () { return studyBar; }
  };
  root.PetUI = {
    init: init, open: open, close: close, onCorrect: onCorrect, onExamRecord: onExamRecord, syncExamRecords: syncExternalRecords, goQuiz: goQuiz, skip: skip, toast: toast,
    state: function () { return S; }, current: curPet, isOpen: isOpen, refresh: commit, save: function (opts) { ST.save(S, opts); },
    reload: reloadForAccount, openRecovery: openRecoveryModal, recoverState: applyRecoveredState,
    tab: function () { return tab; }, rerender: function () { if (isOpen()) render(); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
