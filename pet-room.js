/* pet-room.js  我的房間：走動、寵物跟隨、魚缸（多視角觀賞／餵食）、睡覺、書桌（讀書／玩手機計時）、右側抽屜（餵食／玩具／技能） */
(function (root) {
  'use strict';
  var T = null, I = null, AV = null, SH = null;
  var WALK = 2.2, RUN = 4.2, RW = 12, RD = 9, HW = RW / 2, HD = RD / 2, EXP_RW = 18, EXP_RD = 12, EXP_HW = EXP_RW / 2, EXP_HD = EXP_RD / 2, NEAR = 3.2, DESK_NEAR = 4.0, BED_NEAR = 3.5, WIN_NEAR = 3.2, SWITCH_NEAR = 2.6, STUDY_COINS = 2;
  var ROOM_LIVE_COL = 'petLobby', ROOM_LIVE_PREFIX = 'ROOM_', ROOM_PEER_TTL = 45000;
  function roomDb() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function roomFieldDelete() {
    var fv = root.firebase && root.firebase.firestore && root.firebase.firestore.FieldValue;
    return fv && typeof fv.delete === 'function' ? fv.delete() : null;
  }
  function round2(v) { return Math.round((Number(v) || 0) * 100) / 100; }
  var NOTES_KEY = 'vetpet_desk_notes';
  var VIS_KEY = 'vetpet_room_vis';
  var LIGHT_KEY = 'vetpet_room_light';
  var DEFAULT_LIGHT = { on: true, brightness: 1.0, warmth: 0.25 };
  function normalizeRoomLight(v) {
    return {
      on: v && typeof v.on === 'boolean' ? v.on : DEFAULT_LIGHT.on,
      brightness: v && typeof v.brightness === 'number' ? Math.round(Math.max(0.15, Math.min(1.45, v.brightness)) * 100) / 100 : DEFAULT_LIGHT.brightness,
      warmth: v && typeof v.warmth === 'number' ? Math.round(Math.max(0, Math.min(1, v.warmth)) * 100) / 100 : DEFAULT_LIGHT.warmth
    };
  }
  function loadRoomLight(state) {
    if (state && state.roomLight && typeof state.roomLight === 'object') {
      var fromState = normalizeRoomLight(state.roomLight);
      saveRoomLight(fromState);
      return fromState;
    }
    try {
      var raw = root.localStorage && root.localStorage.getItem(LIGHT_KEY);
      if (!raw) return normalizeRoomLight(null);
      return normalizeRoomLight(JSON.parse(raw));
    } catch (e) { return normalizeRoomLight(null); }
  }
  function saveRoomLight(v) {
    try { if (root.localStorage) root.localStorage.setItem(LIGHT_KEY, JSON.stringify(normalizeRoomLight(v))); return true; }
    catch (e) { return false; }
  }
  function tempToRgb(w) {
    w = Math.max(0, Math.min(1, w || 0));
    var r, g, b;
    if (w <= 0.5) {
      var u = w / 0.5;
      r = Math.round(230 + (255 - 230) * u);
      g = Math.round(244 + (250 - 244) * u);
      b = Math.round(255 + (240 - 255) * u);
    } else {
      var v = (w - 0.5) / 0.5;
      r = 255;
      g = Math.round(250 + (200 - 250) * v);
      b = Math.round(240 + (116 - 240) * v);
    }
    return { r: r, g: g, b: b, hex: (r << 16) | (g << 8) | b, css: 'rgb(' + r + ',' + g + ',' + b + ')' };
  }
  function setObjColor(matOrLight, rgb) {
    if (!matOrLight || !matOrLight.color) return;
    if (matOrLight.color.setRGB) matOrLight.color.setRGB(rgb.r / 255, rgb.g / 255, rgb.b / 255);
    else if (matOrLight.color.setHex) matOrLight.color.setHex(rgb.hex);
    else if (matOrLight.color.set) matOrLight.color.set(rgb.css);
    else matOrLight.color = rgb.css;
  }
  var NOTE_COLS = ['#fff2a6', '#ffd6e0', '#d4ecff', '#d4f5dd'];
  var DECOR_KEY = 'vetpet_room_decor';
  var DEFAULT_DECOR = { quiltColor: '#7da7d9', wallColor: '#f6e7cf', rugColor: '#eab5a8', plantCount: 1, xmasTree: false };
  var QUILT_COLS = [
    ['#7da7d9', '天藍'], ['#f2a7b8', '櫻粉'], ['#88b896', '鼠尾草'], ['#f3e1b8', '奶油'],
    ['#b59ce0', '薰衣草'], ['#d97a5a', '暖磚紅'], ['#5b6778', '深灰藍'], ['#f2c76e', '向日葵']
  ];
  var WALL_COLS = [
    ['#f6e7cf', '暖米白'], ['#f4f2ee', '純淨白'], ['#dceee3', '薄荷綠'], ['#dcebf7', '晴空藍'],
    ['#f7e2dc', '蜜桃粉'], ['#e5d3bc', '溫柔拿鐵'], ['#e8e0f5', '淡紫霧'], ['#d8e2d5', '森林霧']
  ];
  var RUG_COLS = [
    ['#eab5a8', '珊瑚粉'], ['#ede4d4', '米白毛絨'], ['#9fc4a8', '森系綠'], ['#9cb8d4', '霧霾藍'],
    ['#e5c16c', '暖芥末'], ['#dfa0b5', '玫瑰粉'], ['#b89376', '焦糖棕'], ['#8f9aa8', '石板灰']
  ];
  var MAX_PLANTS = 8;
  function normalizeRoomDecor(v) {
    var shown = {};
    if (v && v.shownItems && typeof v.shownItems === 'object') {
      Object.keys(v.shownItems).forEach(function (k) { shown[k] = !!v.shownItems[k]; });
    }
    return {
      quiltColor: (v && typeof v.quiltColor === 'string') ? v.quiltColor : DEFAULT_DECOR.quiltColor,
      wallColor: (v && typeof v.wallColor === 'string') ? v.wallColor : DEFAULT_DECOR.wallColor,
      rugColor: (v && typeof v.rugColor === 'string') ? v.rugColor : DEFAULT_DECOR.rugColor,
      plantCount: (v && typeof v.plantCount === 'number') ? Math.max(0, Math.min(MAX_PLANTS, Math.round(v.plantCount))) : DEFAULT_DECOR.plantCount,
      xmasTree: !!(v && v.xmasTree),
      shownItems: shown
    };
  }
  function loadRoomDecor(state) {
    if (state && state.roomDecor && typeof state.roomDecor === 'object') {
      var fromState = normalizeRoomDecor(state.roomDecor);
      saveRoomDecor(fromState);
      return fromState;
    }
    try {
      var raw = root.localStorage && root.localStorage.getItem(DECOR_KEY);
      if (!raw) return Object.assign({}, DEFAULT_DECOR);
      return normalizeRoomDecor(JSON.parse(raw));
    } catch (e) { return Object.assign({}, DEFAULT_DECOR); }
  }
  function saveRoomDecor(v) {
    try { if (root.localStorage) root.localStorage.setItem(DECOR_KEY, JSON.stringify(normalizeRoomDecor(v))); return true; }
    catch (e) { return false; }
  }
  function shadeHex(hex, factor) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return hex;
    var n = parseInt(m[1], 16);
    var r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
    var g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
    var b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function setHexColor(mat, hex) {
    if (!mat) return;
    if (mat.color && typeof mat.color.set === 'function') mat.color.set(hex);
    else mat.color = hex;
  }
  var ROOM_BTNS = [
    ['notes', '便利貼'],
    ['stats', '讀書分析'],
    ['sleep', '睡覺'],
    ['study', '讀書'],
    ['phone', '玩手機'],
    ['zoom', '縮放按鈕'],
    ['joy', '左下搖桿']
  ];
  function loadRoomVis() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(VIS_KEY);
      if (!raw) return { pets: {}, btns: {} };
      var v = JSON.parse(raw);
      return { pets: (v && v.pets) || {}, btns: (v && v.btns) || {} };
    } catch (e) { return { pets: {}, btns: {} }; }
  }
  function saveRoomVis(v) {
    try { if (root.localStorage) root.localStorage.setItem(VIS_KEY, JSON.stringify(v || { pets: {}, btns: {} })); return true; }
    catch (e) { return false; }
  }
  function compactDeskNotes(list) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 24).map(function (n) {
      return {
        id: String((n && n.id) || ''),
        text: String((n && n.text) || '').trim().slice(0, 120),
        color: (n && typeof n.color === 'string') ? n.color : NOTE_COLS[0],
        done: !!(n && n.done),
        ts: Number(n && n.ts) || 0
      };
    }).filter(function (n) { return !!n.text; });
  }
  function loadDeskNotes(state) {
    if (state && Array.isArray(state.deskNotes)) {
      var fromState = compactDeskNotes(state.deskNotes);
      saveDeskNotes(fromState);
      return fromState;
    }
    try {
      var raw = root.localStorage && root.localStorage.getItem(NOTES_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveDeskNotes(list) {
    try { if (root.localStorage) root.localStorage.setItem(NOTES_KEY, JSON.stringify(list || [])); return true; }
    catch (e) { return false; }
  }
  var VIEWS = {
    front: { yaw: -Math.PI / 2, pitch: 0.18, dist: 2.5, name: '正面' },
    side: { yaw: 0, pitch: 0.18, dist: 2.7, name: '側面' },
    top: { yaw: -Math.PI / 2, pitch: 1.45, dist: 2.4, name: '俯視' }
  };

  function fmt(s) { s = Math.floor(s); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; function p(n) { return (n < 10 ? '0' : '') + n; } return (h ? h + ':' : '') + p(m) + ':' + p(x); }
  function div(css, text) { var e = document.createElement('div'); e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function shadow(r, op) {
    var s = new T.Mesh(new T.CircleGeometry(r, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: op }));
    s.rotation.x = -Math.PI / 2; s.position.y = 0.03; return s;
  }
  function pushOut(p, rad, b) {
    var cx = SH.clamp(p.x, b.x0, b.x1), cz = SH.clamp(p.z, b.z0, b.z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= rad * rad) return;
    if (d2 > 1e-8) { var d = Math.sqrt(d2), k = (rad - d) / d; p.x += dx * k; p.z += dz * k; return; }
    var l = p.x - b.x0, r = b.x1 - p.x, t = p.z - b.z0, u = b.z1 - p.z, m = Math.min(l, r, t, u);
    if (m === l) p.x = b.x0 - rad; else if (m === r) p.x = b.x1 + rad; else if (m === t) p.z = b.z0 - rad; else p.z = b.z1 + rad;
  }
  function dbtn(label, sub, fn, bg, off) {
    var b = document.createElement('button');
    b.style.cssText = 'border:0;border-radius:12px;padding:9px 6px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;color:' + (bg ? '#fff' : '#b8611f') + ';background:' + (bg || '#fdeedd') + (off ? ';opacity:.45' : '');
    b.appendChild(document.createTextNode(label));
    if (sub) { var sm = document.createElement('small'); sm.style.cssText = 'display:block;font-weight:500;font-size:11px;opacity:.85'; sm.textContent = sub; b.appendChild(sm); }
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
    return b;
  }

  function makeFrameTex(text, img) {
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = 512; c.height = 360;
    var x = c.getContext('2d');
    if (!x) return null;
    if (img) {
      x.fillStyle = '#fbf4e6'; x.fillRect(0, 0, c.width, c.height);
      var iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
      var sc = Math.max(c.width / iw, c.height / ih), dw = iw * sc, dh = ih * sc;
      x.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    } else {
      var gr = x.createLinearGradient ? x.createLinearGradient(0, 0, 0, c.height) : null;
      if (gr && gr.addColorStop) { gr.addColorStop(0, '#fff7e8'); gr.addColorStop(1, '#f3dec0'); x.fillStyle = gr; }
      else x.fillStyle = '#faf0de';
      x.fillRect(0, 0, c.width, c.height);
      if (x.strokeStyle !== undefined && x.strokeRect) { x.strokeStyle = '#d4b48a'; x.lineWidth = 6; x.strokeRect(22, 22, c.width - 44, c.height - 44); }
      // Simple camera/photo glyph
      x.fillStyle = '#c29258';
      x.fillRect(204, 112, 104, 72);
      x.fillRect(226, 98, 36, 16);
      x.fillStyle = '#fff7e8';
      if (x.beginPath && x.arc) { x.beginPath(); x.arc(256, 148, 22, 0, Math.PI * 2); x.fill(); x.fillStyle = '#c29258'; x.beginPath(); x.arc(256, 148, 12, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#7a4e26';
      x.font = '700 32px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      if (x.fillText) x.fillText(text || '點我新增相片', c.width / 2, 248);
    }
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function lerpC(a, b, t) {
    t = Math.max(0, Math.min(1, t));
    return [
      Math.round(a[0] + (b[0] - a[0]) * t),
      Math.round(a[1] + (b[1] - a[1]) * t),
      Math.round(a[2] + (b[2] - a[2]) * t)
    ];
  }
  function rgbStr(c, a) { return a == null ? ('rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')') : ('rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'); }
  function rgbHex(c) { return '#' + ((1 << 24) + (c[0] << 16) + (c[1] << 8) + c[2]).toString(16).slice(1); }
  function rgbObj(c) { return { r: c[0], g: c[1], b: c[2], hex: (c[0] << 16) | (c[1] << 8) | c[2], css: rgbStr(c) }; }
  function parseHexRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function extractMatRgb(mat) {
    if (!mat || !mat.color) return null;
    var c = mat.color;
    if (typeof c === 'string') return parseHexRgb(c);
    if (typeof c.value === 'string') return parseHexRgb(c.value);
    if (typeof c.v === 'string') return parseHexRgb(c.v);
    if (typeof c.r === 'number' && typeof c.g === 'number' && typeof c.b === 'number') {
      return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
    }
    return null;
  }
  function tintRgbHex(baseRgb, tint) {
    return rgbHex([
      Math.max(0, Math.min(255, Math.round(baseRgb[0] * tint[0]))),
      Math.max(0, Math.min(255, Math.round(baseRgb[1] * tint[1]))),
      Math.max(0, Math.min(255, Math.round(baseRgb[2] * tint[2])))
    ]);
  }
  function computeSkyState(hour) {
    var h = ((hour % 24) + 24) % 24;
    var isDay = h >= 6 && h < 18.5;
    var phase, bright, topC, botC, seaTop, seaBot, sandC, celX, celY;
    if (h >= 5 && h < 7.5) {
      var u = (h - 5) / 2.5;
      phase = 'dawn'; bright = 0.25 + u * 0.65;
      topC = lerpC([22, 34, 72], [86, 168, 232], u);
      botC = lerpC([235, 138, 118], [255, 224, 178], u);
      seaTop = lerpC([32, 62, 112], [44, 146, 206], u);
      seaBot = lerpC([82, 112, 152], [92, 198, 224], u);
      sandC = lerpC([178, 148, 118], [244, 215, 154], u);
    } else if (h >= 7.5 && h < 16.5) {
      phase = 'day'; bright = 1.0;
      topC = [62, 162, 238]; botC = [178, 228, 255];
      seaTop = [28, 134, 208]; seaBot = [86, 206, 226];
      sandC = [246, 218, 156];
    } else if (h >= 16.5 && h < 19.5) {
      var v = (h - 16.5) / 3.0;
      phase = 'sunset'; bright = Math.max(0.2, 1.0 - v * 0.8);
      topC = lerpC([62, 150, 225], [24, 32, 74], v);
      botC = lerpC([255, 162, 92], [116, 62, 108], v);
      seaTop = lerpC([38, 116, 178], [20, 38, 76], v);
      seaBot = lerpC([198, 128, 110], [34, 60, 104], v);
      sandC = lerpC([232, 188, 136], [112, 98, 92], v);
    } else {
      phase = 'night'; bright = 0.14;
      topC = [10, 18, 44]; botC = [28, 46, 86];
      seaTop = [14, 28, 60]; seaBot = [24, 52, 92];
      sandC = [54, 58, 74];
    }
    if (isDay) {
      var du = (h - 6) / 12.5;
      celX = 0.14 + du * 0.72;
      celY = 0.48 - Math.sin(du * Math.PI) * 0.34;
    } else {
      var nh = h >= 18.5 ? (h - 18.5) : (h + 5.5);
      var nu = nh / 11.5;
      celX = 0.16 + nu * 0.68;
      celY = 0.44 - Math.sin(nu * Math.PI) * 0.30;
    }
    var shallowC = lerpC([18, 52, 84], [88, 216, 222], bright);
    var wetSandC = lerpC([42, 46, 60], [207, 169, 110], bright);
    var waveC = lerpC([78, 102, 138], [244, 252, 255], bright);
    var horC = (phase === 'sunset' || phase === 'dawn') ? lerpC(botC, [255, 190, 122], Math.min(1, bright * 0.75)) : botC;
    var cloudC = (phase === 'sunset' || phase === 'dawn') ? lerpC([58, 72, 102], [255, 216, 192], bright) : lerpC([44, 56, 84], [255, 255, 255], bright);
    var outLightC = (phase === 'sunset' || phase === 'dawn') ? lerpC([148, 150, 196], [255, 206, 162], bright) : lerpC([132, 156, 206], [255, 252, 244], bright);
    var outdoorTint = phase === 'day' ? [1, 1, 1] : (phase === 'sunset' || phase === 'dawn'
      ? [0.28 + bright * 0.78, 0.28 + bright * 0.62, 0.40 + bright * 0.44]
      : [0.22 + bright * 0.78, 0.26 + bright * 0.74, 0.38 + bright * 0.62]);
    return {
      hour: h, phase: phase, brightness: bright, celestial: isDay ? 'sun' : 'moon',
      topC: topC, botC: botC, seaTop: seaTop, seaBot: seaBot, sandC: sandC,
      celX: celX, celY: celY,
      skyTop: rgbHex(topC), skyBot: rgbHex(botC), skyHor: rgbHex(horC),
      seaTopCss: rgbHex(seaTop), seaBotCss: rgbHex(seaBot), shallowSeaCss: rgbHex(shallowC),
      sandCol: rgbHex(sandC), wetSandCol: rgbHex(wetSandC), waveCol: rgbHex(waveC),
      cloudCol: rgbHex(cloudC), cloudOp: Number((0.24 + bright * 0.68).toFixed(2)),
      sunCol: isDay ? (phase === 'sunset' ? '#ff9d47' : '#fff08a') : '#f8f6df',
      sunX: celX, sunY: celY,
      stars: bright < 0.42 ? Math.min(1, (0.42 - bright) / 0.28) : 0,
      outLightRgb: rgbObj(outLightC),
      outdoorTint: outdoorTint
    };
  }
  function drawWindowVista(canvas, hour, t) {
    var st = computeSkyState(hour);
    if (!canvas || typeof canvas.getContext !== 'function') return st;
    var x = canvas.getContext('2d');
    if (!x) return st;
    var W = canvas.width || 512, H = canvas.height || 360, horY = Math.round(H * 0.56), shoreY = Math.round(H * 0.79);

    // 1. Sky gradient (brightens/darkens with time of day)
    var skyG = x.createLinearGradient ? x.createLinearGradient(0, 0, 0, horY) : null;
    if (skyG && skyG.addColorStop) { skyG.addColorStop(0, rgbStr(st.topC)); skyG.addColorStop(1, rgbStr(st.botC)); x.fillStyle = skyG; }
    else x.fillStyle = rgbStr(st.topC);
    x.fillRect(0, 0, W, horY + 2);

    // 2. Stars at night / late sunset
    if (st.brightness < 0.42 && x.beginPath && x.arc) {
      var starAlpha = Math.min(1, (0.42 - st.brightness) / 0.28);
      for (var si = 0; si < 26; si++) {
        var sx = ((si * 97 + 23) % (W - 24)) + 12, sy = ((si * 53 + 17) % Math.max(20, horY - 34)) + 10;
        var tw = 0.55 + 0.45 * Math.sin((t || 0) * 2.4 + si * 1.9);
        x.fillStyle = 'rgba(255,252,230,' + (starAlpha * tw).toFixed(2) + ')';
        x.beginPath(); x.arc(sx, sy, (si % 3 === 0) ? 2.2 : 1.4, 0, Math.PI * 2); x.fill();
      }
    }

    // 3. Sun or Moon
    var cx = W * st.celX, cy = H * st.celY;
    if (x.beginPath && x.arc) {
      if (st.celestial === 'sun') {
        x.fillStyle = st.phase === 'sunset' || st.phase === 'dawn' ? 'rgba(255,175,90,0.32)' : 'rgba(255,244,160,0.32)';
        x.beginPath(); x.arc(cx, cy, 44, 0, Math.PI * 2); x.fill();
        x.fillStyle = st.phase === 'sunset' ? '#ff9d47' : '#fff08a';
        x.beginPath(); x.arc(cx, cy, 26, 0, Math.PI * 2); x.fill();
      } else {
        x.fillStyle = 'rgba(220,235,255,0.22)';
        x.beginPath(); x.arc(cx, cy, 38, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#f8f6df';
        x.beginPath(); x.arc(cx, cy, 22, 0, Math.PI * 2); x.fill();
        // Subtle crescent shadow
        x.fillStyle = rgbStr(st.topC, 0.72);
        x.beginPath(); x.arc(cx + 9, cy - 5, 19, 0, Math.PI * 2); x.fill();
      }
    }

    // 4. Drifting soft clouds
    if (x.beginPath && x.arc) {
      var clCol = st.brightness > 0.5 ? 'rgba(255,255,255,0.78)' : (st.phase === 'sunset' || st.phase === 'dawn' ? 'rgba(255,212,188,0.58)' : 'rgba(130,150,190,0.28)');
      x.fillStyle = clCol;
      for (var ci = 0; ci < 3; ci++) {
        var clx = ((ci * 185 + (t || 0) * (7 + ci * 2)) % (W + 140)) - 70;
        var cly = 44 + ci * 32;
        x.beginPath(); x.arc(clx, cly, 22, 0, Math.PI * 2); x.arc(clx + 22, cly - 6, 26, 0, Math.PI * 2); x.arc(clx + 48, cly, 20, 0, Math.PI * 2); x.fill();
      }
    }

    // 5. Ocean (大海) + animated waves + sun/moon shimmer
    var seaG = x.createLinearGradient ? x.createLinearGradient(0, horY, 0, shoreY) : null;
    if (seaG && seaG.addColorStop) { seaG.addColorStop(0, rgbStr(st.seaTop)); seaG.addColorStop(1, rgbStr(st.seaBot)); x.fillStyle = seaG; }
    else x.fillStyle = rgbStr(st.seaTop);
    x.fillRect(0, horY, W, shoreY - horY + 12);

    // Shimmer reflection on ocean
    x.fillStyle = st.celestial === 'sun' ? 'rgba(255,244,175,0.42)' : 'rgba(220,236,255,0.34)';
    for (var ri = 0; ri < 6; ri++) {
      var ry = horY + 7 + ri * 12;
      var rw = 46 - ri * 3 + Math.sin((t || 0) * 2.5 + ri) * 8;
      x.fillRect(cx - rw / 2, ry, rw, 4);
    }
    // Gentle wave lines
    x.fillStyle = 'rgba(255,255,255,' + (0.2 + st.brightness * 0.25).toFixed(2) + ')';
    for (var wi = 0; wi < 8; wi++) {
      var wx = ((wi * 74 + Math.sin((t || 0) * 1.4 + wi) * 18) % (W - 40)) + 10;
      var wy = horY + 14 + (wi % 4) * 16;
      x.fillRect(wx, wy, 36 + (wi % 3) * 14, 3);
    }

    // 6. Sandy Beach (沙灘) + lapping surf foam
    x.fillStyle = rgbStr(st.sandC);
    x.fillRect(0, shoreY, W, H - shoreY);
    var foamOff = Math.sin((t || 0) * 1.8) * 5;
    x.fillStyle = 'rgba(255,255,255,' + (0.45 + st.brightness * 0.4).toFixed(2) + ')';
    x.fillRect(0, shoreY - 4 + foamOff, W, 9);
    return st;
  }

  function makeLaptopTex(text) {
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = 512; c.height = 320;
    var x = c.getContext('2d');
    if (!x) return null;
    var gr = x.createLinearGradient ? x.createLinearGradient(0, 0, c.width, c.height) : null;
    if (gr && gr.addColorStop) {
      gr.addColorStop(0, '#0f2338'); gr.addColorStop(0.55, '#143852'); gr.addColorStop(1, '#184b5a');
      x.fillStyle = gr;
    } else x.fillStyle = '#123149';
    x.fillRect(0, 0, c.width, c.height);
    if (x.strokeStyle !== undefined && x.strokeRect) {
      x.strokeStyle = 'rgba(120,235,215,0.42)'; x.lineWidth = 5; x.strokeRect(16, 16, c.width - 32, c.height - 32);
    }
    // Subtle veterinary ECG heartbeat line accent above text
    if (x.beginPath && x.moveTo && x.lineTo && x.stroke) {
      x.strokeStyle = '#5cf2c8'; x.lineWidth = 4;
      x.beginPath();
      x.moveTo(46, 98); x.lineTo(175, 98); x.lineTo(195, 76); x.lineTo(212, 122);
      x.lineTo(234, 48); x.lineTo(254, 134); x.lineTo(272, 98); x.lineTo(466, 98);
      x.stroke();
    }
    x.fillStyle = '#eafff9';
    x.font = '800 58px -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang TC",sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    if (x.fillText) x.fillText(text || 'VM for life', c.width / 2, 186);
    x.fillStyle = 'rgba(130,240,210,0.8)';
    x.font = '600 20px ui-monospace,Menlo,monospace';
    if (x.fillText) x.fillText('● STUDYING MODE', c.width / 2, 248);
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function buildRoom(fishPets, landPets) {
    var g = new T.Group(), boxes = [], tanks = [], petBeds = [], M = I.mesh, toon = I.toon;
    var mat = I.mat || function (k, c, ex) { return toon(c, ex); };
    var texMat = I.texMat || function (k, c, b, ex) { return mat(k, c, ex); };
    function B(w, h, d) { return new T.BoxGeometry(w, h, d); }
    var wDiff = I.woodTex ? I.woodTex({ repeat: [5, 4] }) : null;
    var wBump = I.woodBumpTex ? I.woodBumpTex({ repeat: [5, 4] }) : null;
    var floorEx = { roughness: 0.46, metalness: 0.0 };
    if (wDiff) floorEx.map = wDiff;
    if (wBump) { floorEx.bumpMap = wBump.bumpMap; floorEx.roughnessMap = wBump.roughnessMap; floorEx.bumpScale = wBump.bumpScale; }
    var floor = new T.Mesh(new T.PlaneGeometry(RW, RD), mat('wood', wDiff ? '#ffffff' : '#d9b88a', floorEx)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.castShadow = false; g.add(floor);
    var furnWoodBump = I.woodBumpTex ? I.woodBumpTex({ repeat: [2, 1], bumpScale: 0.018 }) : null;
    var weaveBump = I.fabricTex ? I.fabricTex({ style: 'weave', bumpOnly: true, repeat: [3, 3] }) : null;
    var rugBump = I.fabricTex ? I.fabricTex({ style: 'rug', bumpOnly: true, repeat: [3, 3] }) : null;
    var ceiling = new T.Mesh(new T.PlaneGeometry(RW, RD), toon('#faf3e6')); ceiling.rotation.x = Math.PI / 2; ceiling.position.set(0, 3.6, 0); g.add(ceiling);
    var walls = { back: new T.Group(), front: new T.Group(), left: new T.Group(), right: new T.Group() };
    g.add(walls.back); g.add(walls.front); g.add(walls.left); g.add(walls.right);
    var wallMain = [], wallSide = [], scaleMainWalls = [];
    function wall(parent, w, x, z, ry, col, arr) { var m = new T.Mesh(new T.PlaneGeometry(w, 3.6), toon(col)); m.position.set(x, 1.8, z); m.rotation.y = ry; parent.add(m); if (arr) arr.push(m); return m; }
    var backWallMesh = wall(walls.back, RW, 0, -HD, 0, '#f6e7cf', wallMain);
    var frontWallMesh = wall(walls.front, RW, 0, HD, Math.PI, '#f6e7cf', wallMain);
    scaleMainWalls.push(backWallMesh, frontWallMesh);
    wall(walls.left, RD, -HW, 0, Math.PI / 2, '#f1dfc4', wallSide); wall(walls.right, RD, HW, 0, -Math.PI / 2, '#f1dfc4', wallSide);
    var backBaseboard = M(B(RW, 0.2, 0.1), '#c9a27a', 0, 0.1, -HD + 0.05);
    walls.back.add(backBaseboard);
    // 擴增房間時改用中間開落地門洞的背牆（x = -2.26..2.26, y = 0..2.55 透視陽台與海景）
    var backWallExpGroup = new T.Group(); backWallExpGroup.visible = false;
    var expSideW = EXP_HW - 2.26, expSideX = 2.26 + expSideW / 2;
    wall(backWallExpGroup, expSideW, -expSideX, -HD, 0, '#f6e7cf', wallMain);
    wall(backWallExpGroup, expSideW, expSideX, -HD, 0, '#f6e7cf', wallMain);
    var topWallM = new T.Mesh(new T.PlaneGeometry(4.52, 1.05), toon('#f6e7cf'));
    topWallM.position.set(0, 3.075, -HD); backWallExpGroup.add(topWallM); wallMain.push(topWallM);
    // 陽台外側背牆立面（走到陽台回頭看室內外牆）
    var extL = new T.Mesh(new T.PlaneGeometry(expSideW, 3.6), toon('#f2e8d5'));
    extL.position.set(-expSideX, 1.8, -HD - 0.08); extL.rotation.y = Math.PI; backWallExpGroup.add(extL);
    var extR = new T.Mesh(new T.PlaneGeometry(expSideW, 3.6), toon('#f2e8d5'));
    extR.position.set(expSideX, 1.8, -HD - 0.08); extR.rotation.y = Math.PI; backWallExpGroup.add(extR);
    var extTop = new T.Mesh(new T.PlaneGeometry(4.52, 1.05), toon('#f2e8d5'));
    extTop.position.set(0, 3.075, -HD - 0.08); extTop.rotation.y = Math.PI; backWallExpGroup.add(extTop);
    backWallExpGroup.add(M(B(expSideW, 0.2, 0.1), '#c9a27a', -expSideX, 0.1, -HD + 0.05));
    backWallExpGroup.add(M(B(expSideW, 0.2, 0.1), '#c9a27a', expSideX, 0.1, -HD + 0.05));
    walls.back.add(backWallExpGroup);

    // 互動窗戶（靠近打開可看到沙灘、大海、太陽／月亮與隨時間變化的天空）
    var win = new T.Group(); win.position.set(-1.75, 2.2, -HD + 0.04); walls.back.add(win);
    win.add(M(B(2.18, 0.10, 0.14), '#ffffff', 0, 0.78, 0.03)); // 上窗框
    win.add(M(B(2.26, 0.11, 0.18), '#ffffff', 0, -0.78, 0.05)); // 窗台
    win.add(M(B(0.10, 1.56, 0.14), '#ffffff', -1.04, 0, 0.03)); // 左窗框
    win.add(M(B(0.10, 1.56, 0.14), '#ffffff', 1.04, 0, 0.03)); // 右窗框
    var winCv = null, winTex = null, nowD = new Date(), initHr = nowD.getHours() + nowD.getMinutes() / 60;
    if (T.CanvasTexture && typeof document !== 'undefined' && document.createElement) {
      var c0 = document.createElement('canvas');
      if (c0 && typeof c0.getContext === 'function') {
        c0.width = 512; c0.height = 360; winCv = c0;
        drawWindowVista(winCv, initHr, 0);
        winTex = new T.CanvasTexture(winCv);
        if (T.SRGBColorSpace) winTex.colorSpace = T.SRGBColorSpace;
        winTex.needsUpdate = true;
      }
    }
    var initSky = computeSkyState(initHr);
    var vistaMat = new T.MeshBasicMaterial(winTex ? { map: winTex, color: 0xffffff } : { color: 0x7fd0ff });
    var vistaMesh = new T.Mesh(new T.PlaneGeometry(1.98, 1.44), vistaMat);
    vistaMesh.position.set(0, 0, 0.025); win.add(vistaMesh);
    // 左右雙開窗扇（關上時帶淡玻璃，打開時向外／內展開完整海景）
    function makeSash(side) {
      var pivot = new T.Group();
      pivot.position.set(side * 0.98, 0, 0.075);
      var off = -side * 0.49;
      var glassMat = new T.MeshBasicMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.42, side: T.DoubleSide });
      var glass = new T.Mesh(new T.PlaneGeometry(0.90, 1.34), glassMat);
      glass.position.set(off, 0, 0); pivot.add(glass);
      pivot.add(M(B(0.96, 0.06, 0.045), '#ffffff', off, 0.69, 0));
      pivot.add(M(B(0.96, 0.06, 0.045), '#ffffff', off, -0.69, 0));
      pivot.add(M(B(0.06, 1.44, 0.045), '#ffffff', -side * 0.03, 0, 0));
      pivot.add(M(B(0.06, 1.44, 0.045), '#ffffff', -side * 0.95, 0, 0));
      pivot.add(M(B(0.90, 0.04, 0.04), '#ffffff', off, 0, 0));
      pivot.add(M(B(0.035, 0.14, 0.04), '#cfd6df', -side * 0.90, -0.05, 0.04)); // 窗把
      win.add(pivot);
      return pivot;
    }
    var leftSash = makeSash(-1), rightSash = makeSash(1);
    win.userData = {
      canvas: winCv, texture: winTex, vistaMesh: vistaMesh,
      leftSash: leftSash, rightSash: rightSash, sky: initSky
    };
    var rugMesh = M(new T.CylinderGeometry(1.8, 1.8, 0.03, 36), texMat('fabric', '#eab5a8', rugBump, { noCache: true }), 0, 0.02, 0.6);
    rugMesh.receiveShadow = true;
    g.add(rugMesh);

    // 牆上正前方相框（點擊可新增/更換相片）
    var frame = new T.Group(); frame.position.set(0.85, 2.15, -HD + 0.05); walls.back.add(frame);
    frame.add(M(B(1.56, 1.18, 0.08), '#7a4e26', 0, 0, 0.02, 1, 1, 1, 0.03));
    frame.add(M(B(1.38, 1.0, 0.05), '#fbf4e6', 0, 0, 0.045));
    var phTex = makeFrameTex('點我新增相片', null);
    var phMat = new T.MeshBasicMaterial(phTex ? { map: phTex, color: 0xffffff } : { color: 0xfaf0de });
    var phMesh = new T.Mesh(new T.PlaneGeometry(1.26, 0.88), phMat);
    phMesh.position.set(0, 0, 0.075); frame.add(phMesh);
    frame.userData = { photoMesh: phMesh };

    var bed = new T.Group(); bed.position.set(-4.3, 0, -2.95); g.add(bed);
    bed.add(M(B(2.7, 0.4, 3.0), texMat('wood', '#a8703a', furnWoodBump), 0, 0.2, 0, 1, 1, 1, 0.03));
    bed.add(M(B(2.5, 0.22, 2.8), texMat('fabric', '#fff5e0', weaveBump), 0, 0.5, 0, 1, 1, 1, 0.03));
    var quiltMat = texMat('fabric', '#7da7d9', weaveBump, { noCache: true });
    var quiltMesh = M(B(2.55, 0.14, 1.7), quiltMat, 0, 0.66, 0.55, 1, 1, 1, 0.03);
    bed.add(quiltMesh);
    // 睡覺時隆起覆蓋在人身上的棉被（人在被子底下、頭露在枕頭上）
    var quiltCover = new T.Group();
    quiltCover.position.set(-0.50, 0.61, 0.34);
    var qcMain = M(B(1.34, 0.36, 2.04), quiltMat, 0, 0.19, 0, 1, 1, 1, 0.03);
    var qcArch = M(B(1.06, 0.09, 1.94), quiltMat, 0, 0.38, 0.02);
    var qcCuff = M(B(1.36, 0.08, 0.18), '#ffffff', 0, 0.36, -0.96, 1, 1, 1, 0.04);
    quiltCover.add(qcMain); quiltCover.add(qcArch); quiltCover.add(qcCuff);
    quiltCover.visible = false;
    quiltCover.userData = { topY: 1.03, coversZ: [-3.63, -1.59] };
    bed.add(quiltCover);
    var quiltMeshes = [quiltMesh, qcMain, qcArch];
    bed.add(M(B(1.6, 0.16, 0.55), '#ffffff', -0.25, 0.68, -1.05, 1, 1, 1, 0.04));
    bed.add(M(B(2.7, 0.95, 0.12), texMat('wood', '#7a4e26', furnWoodBump), 0, 0.7, -1.44, 1, 1, 1, 0.03));
    boxes.push({ x0: -5.65, x1: -2.95, z0: -4.45, z1: -1.45 });

    // 每隻寵物預設都有自己的小床，跟著主人的床並列排在旁邊
    var petBedCols = ['#f29b88', '#8ec9a4', '#f4d17a', '#8eb2e6', '#c2a2e2', '#f0b17e'];
    (landPets || []).forEach(function (lp, idx) {
      var row = idx < 5 ? 0 : Math.floor((idx - 5) / 4) + 1;
      var col = idx < 5 ? idx : ((idx - 5) % 4) + 1;
      var bx = -2.38 + col * 0.86;
      var bz = -3.96 + row * 0.86;
      var pb = new T.Group(); pb.position.set(bx, 0, bz);
      var rimC = petBedCols[idx % petBedCols.length];
      // 木頭小床底座與床頭板（各部件保留微距不共面，徹底避免 Z-fighting 閃爍）
      pb.add(M(B(0.76, 0.10, 0.66), '#b57d4a', 0, 0.05, 0.02, 1, 1, 1, 0.03));
      pb.add(M(B(0.78, 0.34, 0.05), '#8a5a32', 0, 0.17, -0.345, 1, 1, 1, 0.03));
      // 柔軟內墊
      pb.add(M(B(0.54, 0.07, 0.46), '#fff6e6', 0, 0.140, 0.02, 1, 1, 1, 0.04));
      // 圍邊軟枕（左、右、後、低矮前緣，彼此獨立不重疊）
      pb.add(M(B(0.085, 0.12, 0.56), rimC, -0.322, 0.165, 0.06, 1, 1, 1, 0.04));
      pb.add(M(B(0.085, 0.12, 0.56), rimC, 0.322, 0.165, 0.06, 1, 1, 1, 0.04));
      pb.add(M(B(0.72, 0.135, 0.08), rimC, 0, 0.173, -0.268, 1, 1, 1, 0.04));
      pb.add(M(B(0.54, 0.055, 0.07), rimC, 0, 0.1325, 0.295, 1, 1, 1, 0.04));
      // 小枕頭與折疊小被子（置於內墊上方，不與床墊交錯）
      pb.add(M(B(0.28, 0.06, 0.13), '#ffffff', 0, 0.210, -0.13, 1, 1, 1, 0.04));
      pb.add(M(B(0.50, 0.045, 0.20), rimC, 0, 0.2025, 0.125, 1, 1, 1, 0.04));
      pb.userData = { petId: lp.id, petName: lp.name || '', index: idx, baseX: bx, baseZ: bz };
      g.add(pb);
      petBeds.push(pb);
      boxes.push({ x0: bx - 0.36, x1: bx + 0.36, z0: bz - 0.36, z1: bz + 0.34 });
    });

    var desk = new T.Group(); desk.position.set(3.4, 0, -3.55); g.add(desk);
    desk.add(M(B(2.6, 0.1, 1.1), texMat('wood', '#a8703a', furnWoodBump), 0, 0.64, 0, 1, 1, 1, 0.03));
    [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].forEach(function (q) { desk.add(M(B(0.1, 0.6, 0.1), '#7a4e26', q[0], 0.3, q[1])); });
    // 書桌上的檯燈（可點擊開關）
    var lamp = new T.Group(); lamp.position.set(0.88, 0.69, -0.22); desk.add(lamp);
    lamp.add(M(new T.CylinderGeometry(0.13, 0.16, 0.05, 16), '#5a4636', 0, 0.025, 0, 1, 1, 1, 0.04));
    lamp.add(M(new T.CylinderGeometry(0.022, 0.028, 0.42, 10), '#d4a84a', 0, 0.24, -0.02));
    var lArm = M(new T.CylinderGeometry(0.018, 0.022, 0.26, 8), '#d4a84a', -0.08, 0.48, 0.04);
    lArm.rotation.z = 0.65; lamp.add(lArm);
    var lShadeMat = toon('#ffe9b8', { side: T.DoubleSide });
    var lShade = M(T.ConeGeometry ? new T.ConeGeometry(0.21, 0.24, 18, 1, true) : new T.CylinderGeometry(0.08, 0.21, 0.24, 16), lShadeMat, -0.17, 0.52, 0.07, 1, 1, 1, 0.03);
    lShade.rotation.z = 0.22; lamp.add(lShade);
    var lBulbMat = new T.MeshBasicMaterial({ color: 0xfff3b0 });
    var lBulb = new T.Mesh(new T.SphereGeometry(0.062, 10, 8), lBulbMat);
    lBulb.position.set(-0.17, 0.46, 0.07); lamp.add(lBulb);
    var lLight = null;
    if (T.PointLight) {
      lLight = new T.PointLight(0xffe4a0, 1.15, 6.0);
      lLight.position.set(-0.17, 0.4, 0.07);
      lamp.add(lLight);
    }
    lamp.userData = { bulbMat: lBulbMat, shadeMat: lShadeMat, light: lLight };
    // 書桌小擺設：堆疊書本與筆筒
    desk.add(M(B(0.36, 0.07, 0.26), '#c0392b', -0.88, 0.725, -0.2, 1, 1, 1, 0.04));
    desk.add(M(B(0.32, 0.06, 0.24), '#2e86c1', -0.86, 0.79, -0.19, 1, 1, 1, 0.04));
    desk.add(M(new T.CylinderGeometry(0.06, 0.055, 0.14, 12), '#e8a86b', -0.46, 0.76, -0.28, 1, 1, 1, 0.04));

    // 書桌前面打開的筆電（螢幕亮著顯示 VM for life）
    var laptop = new T.Group(); laptop.position.set(-0.04, 0.69, 0.14); desk.add(laptop);
    laptop.add(M(B(0.56, 0.022, 0.38), '#cfd6df', 0, 0.011, 0, 1, 1, 1, 0.04));
    laptop.add(M(B(0.48, 0.008, 0.20), '#353a42', 0, 0.024, -0.04));
    laptop.add(M(B(0.16, 0.006, 0.09), '#9aa4b2', 0, 0.024, 0.11));
    var laptopLid = new T.Group(); laptopLid.position.set(0, 0.022, -0.18); laptopLid.rotation.x = -0.22; laptop.add(laptopLid);
    laptopLid.add(M(B(0.56, 0.36, 0.018), '#bfc7d1', 0, 0.18, -0.009, 1, 1, 1, 0.04));
    laptopLid.add(M(B(0.53, 0.33, 0.008), '#1d242c', 0, 0.18, 0.002));
    var lapTex = makeLaptopTex('VM for life');
    var lapScreenMat = new T.MeshBasicMaterial(lapTex ? { map: lapTex, color: 0xffffff } : { color: 0x164258 });
    var lapScreen = new T.Mesh(new T.PlaneGeometry(0.49, 0.29), lapScreenMat);
    lapScreen.position.set(0, 0.18, 0.009); laptopLid.add(lapScreen);
    if (T.PointLight) {
      var lapGlow = new T.PointLight(0x7ff2dc, 0.35, 2.2);
      lapGlow.position.set(0, 0.22, 0.18); laptopLid.add(lapGlow);
    }
    laptop.userData = { screenText: 'VM for life', screenMesh: lapScreen, lid: laptopLid };
    boxes.push({ x0: 2.1, x1: 4.7, z0: -4.45, z1: -3.0 });

    // 書桌上方牆面壁掛書架與書本
    var shelf = new T.Group(); shelf.position.set(3.4, 2.25, -HD + 0.18); walls.back.add(shelf);
    shelf.add(M(B(2.0, 0.07, 0.34), texMat('wood', '#b57d4a', furnWoodBump), 0, 0, 0, 1, 1, 1, 0.03));
    [['#e74c3c', -0.68, 0.34], ['#3498db', -0.52, 0.3], ['#f1c40f', -0.36, 0.36], ['#2ecc71', -0.2, 0.28]].forEach(function (bk) {
      shelf.add(M(B(0.12, bk[2], 0.24), bk[0], bk[1], 0.035 + bk[2] / 2, 0));
    });
    var miniPot = M(new T.CylinderGeometry(0.11, 0.08, 0.16, 12), '#c0714a', 0.62, 0.115, 0);
    miniPot.add(M(new T.SphereGeometry(0.13, 10, 8), '#4caf50', 0, 0.14, 0));
    shelf.add(miniPot);

    // 書桌正前方牆面便利貼軟木板（點擊可紀錄待辦／筆記，存在本機）
    var stickyBoard = new T.Group(); stickyBoard.position.set(3.4, 1.48, -HD + 0.06); walls.back.add(stickyBoard);
    stickyBoard.add(M(B(1.56, 0.72, 0.05), '#7a4e26', 0, 0, 0, 1, 1, 1, 0.03));
    stickyBoard.add(M(B(1.44, 0.60, 0.04), '#cfa06a', 0, 0, 0.02));
    var stickySlots = [];
    for (var si = 0; si < 8; si++) {
      var sc = si % 4, sr = Math.floor(si / 4);
      var snMat = new T.MeshBasicMaterial({ color: new T.Color(NOTE_COLS[si % NOTE_COLS.length]) });
      var sn = new T.Mesh(B(0.24, 0.22, 0.015), snMat);
      sn.position.set(-0.48 + sc * 0.32, 0.14 - sr * 0.28, 0.05);
      sn.rotation.z = ((si % 3) - 1) * 0.06;
      stickyBoard.add(sn); stickySlots.push(sn);
    }
    stickyBoard.userData = { slots: stickySlots };
    // 書桌上的小便利貼本
    desk.add(M(B(0.16, 0.03, 0.16), '#fff2a6', 0.18, 0.705, -0.22, 1, 1, 1, 0.04));

    // 盆栽擺設群組（預設顯示 1 盆，可由「編輯」調整 0~8 盆不同造型的室內植栽）
    var plantSpecs = [
      { x: -5.25, z: 3.55, pot: '#c0714a', kind: 'bush', box: true },
      { x: -5.35, z: 1.65, pot: '#dfd5c6', kind: 'tall' },
      { x: -5.35, z: -0.45, pot: '#c0714a', kind: 'flower' },
      { x: 5.35, z: 3.85, pot: '#d2b48c', kind: 'tall' },
      { x: 1.55, z: 4.02, pot: '#e5ddd0', kind: 'bush' },
      { x: -0.92, z: 4.02, pot: '#c0714a', kind: 'flower' },
      { x: 5.35, z: 1.35, pot: '#8fa89b', kind: 'bush' },
      { x: 1.72, z: -3.98, pot: '#dfd5c6', kind: 'tall' }
    ];
    var plants = plantSpecs.map(function (sp, idx) {
      var pl = new T.Group(); pl.position.set(sp.x, 0, sp.z);
      pl.add(M(new T.CylinderGeometry(0.30, 0.22, 0.44, 14), sp.pot, 0, 0.22, 0, 1, 1, 1, 0.04));
      if (sp.kind === 'tall') {
        pl.add(M(new T.CylinderGeometry(0.05, 0.06, 0.72, 8), '#7a5230', 0, 0.72, 0));
        [[0, 1.15, 0, 0.30, '#3d9950'], [0.18, 0.96, 0.10, 0.22, '#4caf50'], [-0.18, 0.92, -0.08, 0.24, '#59be5c']].forEach(function (q) {
          pl.add(M(new T.SphereGeometry(q[3], 10, 8), q[4], q[0], q[1], q[2]));
        });
      } else if (sp.kind === 'flower') {
        [[0, 0.62, 0, 0.26, '#4caf50'], [0.16, 0.74, 0.08, 0.20, '#59be5c'], [-0.16, 0.72, -0.08, 0.22, '#43a047']].forEach(function (q) {
          pl.add(M(new T.SphereGeometry(q[3], 10, 8), q[4], q[0], q[1], q[2]));
        });
        [[0.08, 0.88, 0.12, '#ff8aa8'], [-0.12, 0.86, 0.06, '#ffd54a'], [0.02, 0.92, -0.10, '#f497b6']].forEach(function (fl) {
          pl.add(M(new T.SphereGeometry(0.085, 8, 6), fl[3], fl[0], fl[1], fl[2]));
        });
      } else {
        [[0, 0.65, 0, 0.28], [0.18, 0.82, 0.08, 0.22], [-0.16, 0.78, -0.08, 0.24]].forEach(function (q) {
          pl.add(M(new T.SphereGeometry(q[3], 10, 8), '#4caf50', q[0], q[1], q[2]));
        });
      }
      pl.userData = { baseX: sp.x, baseZ: sp.z, box: !!sp.box, idx: idx };
      pl.visible = idx < 1;
      g.add(pl);
      if (sp.box) boxes.push({ x0: -5.65, x1: -4.85, z0: 3.15, z1: 3.95 });
      return pl;
    });

    // 聖誕樹飾品（預設隱藏，可於「編輯」主動新增／移除，帶閃爍彩燈、金星與樹下禮物盒）
    var xmasTree = new T.Group();
    xmasTree.position.set(-3.85, 0, -0.35);
    xmasTree.visible = false;
    // 紅金絨布樹裙與木頭底座、樹幹
    xmasTree.add(M(new T.CylinderGeometry(0.68, 0.72, 0.03, 24), '#b8252d', 0, 0.016, 0));
    xmasTree.add(M(new T.CylinderGeometry(0.60, 0.62, 0.034, 24), '#e3b84c', 0, 0.017, 0));
    xmasTree.add(M(new T.CylinderGeometry(0.56, 0.58, 0.036, 24), '#c92e36', 0, 0.018, 0));
    xmasTree.add(M(new T.CylinderGeometry(0.24, 0.28, 0.14, 14), '#6b4226', 0, 0.08, 0));
    xmasTree.add(M(new T.CylinderGeometry(0.11, 0.14, 0.48, 12), '#7a4b2a', 0, 0.32, 0));
    // 四層常青松樹葉冠
    var coneGeo = function (r, h) {
      return T.ConeGeometry ? new T.ConeGeometry(r, h, 16) : new T.CylinderGeometry(0.04, r, h, 16);
    };
    var xmasTiers = [
      { y: 0.84, r: 0.74, h: 0.78, col: '#1f6b3a' },
      { y: 1.32, r: 0.60, h: 0.68, col: '#257a43' },
      { y: 1.74, r: 0.45, h: 0.58, col: '#2c8c4e' },
      { y: 2.10, r: 0.30, h: 0.48, col: '#349e58' }
    ];
    xmasTiers.forEach(function (tr) {
      xmasTree.add(M(coneGeo(tr.r, tr.h), tr.col, 0, tr.y, 0));
    });
    // 彩色裝飾球與閃爍燈泡
    var ornCols = ['#e63946', '#ffd166', '#4cc9f0', '#ff7597', '#f1faee'];
    var bulbCols = [0xffe066, 0xff595e, 0x4cc9f0, 0x8ac926, 0xff924c];
    var xmasBulbs = [];
    xmasTiers.forEach(function (tr, ti) {
      var count = 7 - ti;
      for (var oi = 0; oi < count; oi++) {
        var ang = (oi / count) * Math.PI * 2 + ti * 0.55;
        var rad = tr.r * 0.82;
        var by = tr.y - tr.h * 0.28 + (oi % 2) * 0.12;
        xmasTree.add(M(new T.SphereGeometry(0.056, 10, 8), ornCols[(oi + ti) % ornCols.length], Math.cos(ang) * rad, by, Math.sin(ang) * rad));
        var bAng = ang + Math.PI / count;
        var bRad = tr.r * 0.70;
        var bCol = bulbCols[(oi + ti * 2) % bulbCols.length];
        var bMat = new T.MeshBasicMaterial({ color: bCol });
        var bulb = new T.Mesh(new T.SphereGeometry(0.036, 8, 6), bMat);
        bulb.position.set(Math.cos(bAng) * bRad, by + 0.08, Math.sin(bAng) * bRad);
        xmasTree.add(bulb);
        xmasBulbs.push({ mesh: bulb, mat: bMat, baseColor: bCol, phase: ti * 1.4 + oi * 0.9 });
      }
    });
    // 樹頂發光金星
    var xmasStar = new T.Group();
    xmasStar.position.set(0, 2.42, 0);
    var starMat = new T.MeshBasicMaterial({ color: 0xffe45e });
    var s1 = new T.Mesh(B(0.20, 0.20, 0.06), starMat);
    s1.rotation.z = Math.PI / 4;
    var s2 = new T.Mesh(B(0.20, 0.20, 0.06), starMat);
    xmasStar.add(s1); xmasStar.add(s2);
    xmasTree.add(xmasStar);
    // 樹下三個聖誕禮物盒（紅配金、綠配紅、藍配白）
    var gifts = [
      { x: -0.36, z: 0.34, w: 0.28, h: 0.22, d: 0.26, col: '#d93848', rib: '#ffd166', ry: 0.25 },
      { x: 0.34, z: 0.30, w: 0.24, h: 0.26, d: 0.24, col: '#2d8a56', rib: '#e63946', ry: -0.32 },
      { x: 0.04, z: 0.44, w: 0.22, h: 0.16, d: 0.20, col: '#4a8fe7', rib: '#ffffff', ry: 0.12 }
    ];
    gifts.forEach(function (gf) {
      var gg = new T.Group(); gg.position.set(gf.x, gf.h / 2 + 0.03, gf.z); gg.rotation.y = gf.ry;
      gg.add(M(B(gf.w, gf.h, gf.d), gf.col, 0, 0, 0, 1, 1, 1, 0.04));
      gg.add(M(B(gf.w + 0.015, gf.h + 0.012, 0.045), gf.rib, 0, 0, 0));
      gg.add(M(B(0.045, gf.h + 0.012, gf.d + 0.015), gf.rib, 0, 0, 0));
      xmasTree.add(gg);
    });
    var xmasLight = T.PointLight ? new T.PointLight(0xffd27a, 0, 5.5) : null;
    if (xmasLight) { xmasLight.position.set(0, 1.55, 0.35); xmasTree.add(xmasLight); }
    xmasTree.userData = {
      type: 'xmas_tree',
      bulbs: xmasBulbs,
      star: xmasStar,
      light: xmasLight,
      box: { x0: -4.45, x1: -3.25, z0: -0.95, z1: 0.25 }
    };
    g.add(xmasTree);

    var chair = new T.Group(); chair.position.set(3.4, 0, -2.8); g.add(chair);
    chair.add(M(B(0.6, 0.08, 0.6), '#e8833a', 0, 0.46, 0, 1, 1, 1, 0.04));
    chair.add(M(B(0.6, 0.65, 0.08), '#e8833a', 0, 0.82, 0.3, 1, 1, 1, 0.04));
    [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach(function (q) { chair.add(M(B(0.06, 0.44, 0.06), '#7a4e26', q[0], 0.22, q[1])); });
    boxes.push({ x0: 3.1, x1: 3.7, z0: -3.1, z1: -2.5 });

    fishPets.forEach(function (fp, i) {
      var x = 5.0, z = -2.4 + i * 1.45, tb = new T.Group(); tb.position.set(x, 0, z); g.add(tb);
      tb.add(M(B(1.2, 0.08, 1.2), '#a8703a', 0, 0.6, 0, 1, 1, 1, 0.03));
      [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(function (q) { tb.add(M(B(0.08, 0.58, 0.08), '#7a4e26', q[0], 0.29, q[1])); });
      var f = I.buildPet(fp, 0.9); f.position.set(0, 0.64, 0); tb.add(f);
      var lb = AV.label(fp.name, { h: 0.2 }); lb.position.set(0, 1.9, 0); tb.add(lb);
      boxes.push({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6 });
      var sc = f.userData.scale, bubs = [], bi, bm;
      for (bi = 0; bi < 6; bi++) {
        bm = new T.Mesh(new T.SphereGeometry(0.014 + (bi % 3) * 0.006, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false }));
        bm.userData = { ph: bi / 6, sp: 0.16 + (bi % 4) * 0.04 }; tb.add(bm); bubs.push(bm);
      }
      tanks.push({ pet: fp, g: f, tb: tb, x: x, z: z, sc: sc, top: 0.64 + 1.0575 * sc, bot: 0.64 + 0.14 * sc, cy: 0.64 + 0.57 * sc, ph: 0, react: 0, rise: 0, boost: 0, bubs: bubs, jaw0: null });
    });
    // 關起來的衣櫥（在床的對面，前左牆面朝向床）
    var wardrobe = new T.Group(); wardrobe.position.set(-3.75, 0, HD - 0.44); wardrobe.rotation.y = Math.PI; walls.front.add(wardrobe);
    wardrobe.add(M(B(1.66, 2.34, 0.80), '#9c6a3e', 0, 1.17, 0, 1, 1, 1, 0.03));
    wardrobe.add(M(B(1.74, 0.10, 0.86), '#7a4e26', 0, 2.36, 0.01, 1, 1, 1, 0.03));
    wardrobe.add(M(B(1.68, 0.10, 0.82), '#7a4e26', 0, 0.05, 0.01));
    // 兩扇關上的衣櫥門板與中縫、門把
    [-0.405, 0.405].forEach(function (dx) {
      wardrobe.add(M(B(0.76, 2.12, 0.04), '#b47f4d', dx, 1.18, 0.41, 1, 1, 1, 0.03));
      wardrobe.add(M(B(0.58, 0.88, 0.025), '#c4915e', dx, 1.66, 0.43));
      wardrobe.add(M(B(0.58, 0.84, 0.025), '#c4915e', dx, 0.68, 0.43));
    });
    wardrobe.add(M(B(0.024, 2.14, 0.05), '#5e3b1e', 0, 1.18, 0.415));
    wardrobe.add(M(new T.CylinderGeometry(0.018, 0.018, 0.24, 8), '#e0b85c', -0.09, 1.18, 0.46));
    wardrobe.add(M(new T.CylinderGeometry(0.018, 0.018, 0.24, 8), '#e0b85c', 0.09, 1.18, 0.46));
    wardrobe.userData = { closed: true };
    boxes.push({ x0: -4.62, x1: -2.88, z0: 3.62, z1: HD + 1 });

    // 衣櫥旁跟人一樣高的三層櫃（高 1.58m，擺放狗飼料包與堆疊罐頭）
    var petShelf = new T.Group(); petShelf.position.set(-2.16, 0, HD - 0.34); petShelf.rotation.y = Math.PI; walls.front.add(petShelf);
    petShelf.add(M(B(1.30, 1.58, 0.06), '#8f5e35', 0, 0.79, -0.28)); // 背板
    petShelf.add(M(B(0.07, 1.58, 0.60), '#a8703a', -0.615, 0.79, 0, 1, 1, 1, 0.03)); // 左側板
    petShelf.add(M(B(0.07, 1.58, 0.60), '#a8703a', 0.615, 0.79, 0, 1, 1, 1, 0.03)); // 右側板
    [0.05, 0.56, 1.07, 1.55].forEach(function (sy) {
      petShelf.add(M(B(1.28, 0.06, 0.60), '#b57d4a', 0, sy, 0, 1, 1, 1, 0.03));
    });
    var dogBags = [], stackedCans = [];
    function addDogBag(bx, by, bz, col, badgeCol, tilt) {
      var bg = new T.Group(); bg.position.set(bx, by, bz); bg.rotation.z = tilt || 0;
      bg.add(M(B(0.28, 0.36, 0.18), col, 0, 0.18, 0, 1, 1, 1, 0.04));
      bg.add(M(B(0.26, 0.07, 0.06), col, 0, 0.38, 0)); // 折起袋口
      bg.add(M(B(0.27, 0.025, 0.07), '#7a4e26', 0, 0.355, 0)); // 封口條
      bg.add(M(B(0.18, 0.14, 0.02), badgeCol || '#fff5e0', 0, 0.19, 0.092)); // 飼料包正面標籤
      bg.add(M(new T.SphereGeometry(0.032, 8, 6), '#8b5a2b', 0, 0.19, 0.106)); // 骨頭/爪印圖示點
      petShelf.add(bg); dogBags.push(bg);
    }
    function addCan(cx, cy, cz, labelCol) {
      var cn = new T.Group(); cn.position.set(cx, cy, cz);
      cn.add(M(new T.CylinderGeometry(0.072, 0.072, 0.11, 14), labelCol, 0, 0.055, 0, 1, 1, 1, 0.04));
      cn.add(M(new T.CylinderGeometry(0.075, 0.075, 0.014, 14), '#d5dce4', 0, 0.112, 0));
      cn.add(M(new T.CylinderGeometry(0.075, 0.075, 0.012, 14), '#c4ccd6', 0, 0.006, 0));
      petShelf.add(cn); stackedCans.push(cn);
    }
    // 第一層（底層 y=0.08）：三包大狗飼料包
    addDogBag(-0.38, 0.08, 0.04, '#d99b52', '#fff7e8', 0.04);
    addDogBag(-0.04, 0.08, 0.02, '#e87a3a', '#fff2c2', -0.02);
    addDogBag(0.32, 0.08, 0.05, '#4c86c6', '#eef7ff', -0.05);
    // 第二層（中層 y=0.59）：左側飼料包 + 右側罐頭金字塔堆疊（底3+頂2）
    addDogBag(-0.34, 0.59, 0.04, '#c79b6b', '#fff5e0', 0.03);
    addCan(0.06, 0.59, 0.06, '#e05a4f');
    addCan(0.22, 0.59, 0.06, '#e8a838');
    addCan(0.38, 0.59, 0.06, '#48a878');
    addCan(0.14, 0.71, 0.06, '#5a9be0');
    addCan(0.30, 0.71, 0.06, '#e05a4f');
    addCan(0.22, 0.83, 0.06, '#e8a838');
    // 第三層（上層 y=1.10）：兩組整齊罐頭堆疊
    [[-0.36, '#e05a4f'], [-0.20, '#e8a838'], [-0.04, '#48a878'], [0.18, '#5a9be0'], [0.34, '#d96b96']].forEach(function (c0, idx) {
      addCan(c0[0], 1.10, 0.06, c0[1]);
      addCan(c0[0], 1.22, 0.06, ['#f2b830', '#48a878', '#e05a4f', '#d96b96', '#5a9be0'][idx]);
    });
    addCan(-0.20, 1.34, 0.06, '#e05a4f');
    addCan(0.26, 1.34, 0.06, '#48a878');
    petShelf.userData = { tiers: 3, height: 1.58, dogBags: dogBags, stackedCans: stackedCans };
    boxes.push({ x0: -2.84, x1: -1.48, z0: 3.82, z1: HD + 1 });

    // 右邊牆壁上方：變頻冷氣（高掛於右牆 x = HW）
    var ac = new T.Group(); ac.position.set(HW - 0.16, 2.86, 2.45); ac.rotation.y = -Math.PI / 2; walls.right.add(ac);
    ac.add(M(B(1.48, 0.40, 0.30), '#f6f8fa', 0, 0, 0, 1, 1, 1, 0.03));
    ac.add(M(B(1.44, 0.03, 0.04), '#c5d0dc', 0, 0.06, 0.145)); // 變頻金屬飾條
    ac.add(M(B(1.32, 0.09, 0.05), '#2d353e', 0, -0.11, 0.135)); // 出風口凹槽
    var acVane = M(B(1.30, 0.025, 0.08), '#e6ecf2', 0, -0.13, 0.16); acVane.rotation.x = 0.35; ac.add(acVane);
    var acDisp = new T.Mesh(new T.BoxGeometry(0.16, 0.06, 0.012), new T.MeshBasicMaterial({ color: 0x162630 }));
    acDisp.position.set(0.46, 0.01, 0.152); ac.add(acDisp);
    var acLed = new T.Mesh(new T.SphereGeometry(0.016, 8, 6), new T.MeshBasicMaterial({ color: 0x3ee68a }));
    acLed.position.set(0.58, 0.01, 0.156); ac.add(acLed);
    ac.userData = { type: 'inverter_ac', temp: 25 };

    // 變頻冷氣下方：20L 空氣清淨機（立式清淨／除濕機造型）
    var airPurifier = new T.Group(); airPurifier.position.set(HW - 0.25, 0, 2.45); airPurifier.rotation.y = -Math.PI / 2; walls.right.add(airPurifier);
    airPurifier.add(M(B(0.46, 0.84, 0.36), '#f5f7f9', 0, 0.44, 0, 1, 1, 1, 0.03)); // 20L 機身
    airPurifier.add(M(B(0.42, 0.04, 0.32), '#333b45', 0, 0.86, 0)); // 頂部出風口與控制面
    airPurifier.add(M(B(0.36, 0.025, 0.14), '#5a6573', 0, 0.885, -0.05)); // 頂部格柵
    // 正面進氣格柵條
    for (var gi = 0; gi < 5; gi++) {
      airPurifier.add(M(B(0.34, 0.018, 0.016), '#d2dae2', 0, 0.48 + gi * 0.055, 0.18));
    }
    // 20L 下方透明水位／濾網視窗與 AQI 狀態燈
    airPurifier.add(M(B(0.36, 0.24, 0.02), '#e2e9f0', 0, 0.22, 0.178));
    airPurifier.add(M(B(0.05, 0.16, 0.024), '#6ec4e8', 0.12, 0.22, 0.184));
    var apLed = new T.Mesh(new T.SphereGeometry(0.024, 10, 8), new T.MeshBasicMaterial({ color: 0x3ef0a8 }));
    apLed.position.set(0, 0.79, 0.184); airPurifier.add(apLed);
    // 底部滾輪底座
    airPurifier.add(M(B(0.42, 0.04, 0.32), '#48505a', 0, 0.02, 0));
    airPurifier.userData = { capacityL: 20 };
    boxes.push({ x0: HW - 0.52, x1: HW + 1, z0: 2.18, z1: 2.72 });

    // 書桌的正對面（x = 3.4, 前牆 z = HD）：房間門 + 門旁電燈按鈕
    var door = new T.Group(); door.position.set(3.4, 0, HD - 0.04); door.rotation.y = Math.PI; walls.front.add(door);
    door.add(M(B(1.40, 2.44, 0.10), '#7a4e26', 0, 1.22, 0, 1, 1, 1, 0.03)); // 門框
    door.add(M(B(1.22, 2.34, 0.07), '#c99764', 0, 1.18, 0.03, 1, 1, 1, 0.03)); // 門片
    door.add(M(B(0.92, 0.86, 0.025), '#b88452', 0, 1.72, 0.068)); // 上裝飾框
    door.add(M(B(0.92, 0.84, 0.025), '#b88452', 0, 0.68, 0.068)); // 下裝飾框
    var doorLever = M(new T.CylinderGeometry(0.022, 0.022, 0.14, 10), '#e3be68', -0.44, 1.08, 0.10);
    doorLever.rotation.z = Math.PI / 2; door.add(doorLever); // 門把
    var doorPlate = M(new T.CylinderGeometry(0.038, 0.038, 0.03, 12), '#cfa64e', -0.49, 1.08, 0.075);
    doorPlate.rotation.x = Math.PI / 2; door.add(doorPlate);
    door.userData = { oppositeDesk: true };

    var lightSwitch = new T.Group(); lightSwitch.position.set(2.46, 1.32, HD - 0.05); lightSwitch.rotation.y = Math.PI; walls.front.add(lightSwitch);
    lightSwitch.add(M(B(0.22, 0.30, 0.03), '#f6f4ef', 0, 0, 0, 1, 1, 1, 0.03));
    lightSwitch.add(M(B(0.12, 0.10, 0.035), '#e4dfd4', 0, 0.045, 0.015)); // 主開關
    var swDial = M(new T.CylinderGeometry(0.038, 0.038, 0.03, 12), '#d5cec2', 0, -0.075, 0.02);
    swDial.rotation.x = Math.PI / 2; lightSwitch.add(swDial); // 調光旋鈕
    var swLedMat = new T.MeshBasicMaterial({ color: 0xffd26a });
    var swLed = new T.Mesh(new T.SphereGeometry(0.014, 8, 6), swLedMat);
    swLed.position.set(0.06, 0.09, 0.025); lightSwitch.add(swLed);
    lightSwitch.userData = { ledMat: swLedMat };

    // 房間左右兩側直立大喇叭（對稱落地式音箱，高 1.88m，含雙低音單體、高音喇叭與 LED 節奏燈）
    function makeSpeaker(side) {
      var spk = new T.Group();
      spk.position.set(side * (HW - 0.36), 0, 0.45);
      spk.rotation.y = side < 0 ? (Math.PI / 2 - 0.08) : (-Math.PI / 2 + 0.08);
      // 底座與防震腳墊
      [[-0.25, -0.18], [0.25, -0.18], [-0.25, 0.18], [0.25, 0.18]].forEach(function (ft) {
        spk.add(M(new T.CylinderGeometry(0.042, 0.048, 0.04, 10), '#4a5260', ft[0], 0.02, ft[1]));
      });
      spk.add(M(B(0.68, 0.06, 0.54), '#14171f', 0, 0.06, 0, 1, 1, 1, 0.03));
      // 直立音箱主體與金屬側飾板
      spk.add(M(B(0.60, 1.74, 0.44), '#1d212b', 0, 0.96, 0, 1, 1, 1, 0.03));
      spk.add(M(B(0.03, 1.70, 0.40), '#323745', -0.305, 0.96, 0));
      spk.add(M(B(0.03, 1.70, 0.40), '#323745', 0.305, 0.96, 0));
      spk.add(M(B(0.62, 0.05, 0.46), '#272c38', 0, 1.855, 0, 1, 1, 1, 0.03));
      spk.add(M(B(0.54, 1.66, 0.03), '#13161e', 0, 0.96, 0.225)); // 正面面板
      // 底部低音反射孔
      spk.add(M(B(0.38, 0.095, 0.02), '#4e5768', 0, 0.19, 0.236));
      spk.add(M(B(0.34, 0.068, 0.025), '#080a0f', 0, 0.19, 0.242));

      // 雙大低音喇叭單體（會隨節奏震動 + 發光 LED 光圈）
      var woofers = [], ringMats = [];
      [[0.54, 0.22], [1.06, 0.20]].forEach(function (wf) {
        var wy = wf[0], wr = wf[1];
        var bezel = M(new T.CylinderGeometry(wr, wr, 0.024, 24), '#6c7688', 0, wy, 0.242);
        bezel.rotation.x = Math.PI / 2; spk.add(bezel);
        var ringMat = new T.MeshBasicMaterial({ color: 0x00e5ff });
        var ledRing = new T.Mesh(new T.CylinderGeometry(wr * 0.93, wr * 0.93, 0.028, 24), ringMat);
        ledRing.rotation.x = Math.PI / 2; ledRing.position.set(0, wy, 0.244); spk.add(ledRing);
        ringMats.push(ringMat);
        var rim = M(new T.CylinderGeometry(wr * 0.85, wr * 0.85, 0.030, 24), '#171a22', 0, wy, 0.246);
        rim.rotation.x = Math.PI / 2; spk.add(rim);
        var coneGrp = new T.Group(); coneGrp.position.set(0, wy, 0.252);
        var cone = M(new T.CylinderGeometry(wr * 0.78, wr * 0.42, 0.034, 24), '#272c38', 0, 0, 0);
        cone.rotation.x = Math.PI / 2; coneGrp.add(cone);
        var cap = M(new T.SphereGeometry(wr * 0.30, 12, 8), '#4c5566', 0, 0, 0.012, 1, 1, 0.45);
        coneGrp.add(cap);
        spk.add(coneGrp);
        woofers.push(coneGrp);
      });

      // 上方高音號角單體
      var twBezel = M(new T.CylinderGeometry(0.115, 0.115, 0.024, 20), '#7a8496', 0, 1.50, 0.242);
      twBezel.rotation.x = Math.PI / 2; spk.add(twBezel);
      var twInner = M(new T.CylinderGeometry(0.092, 0.092, 0.028, 20), '#171a22', 0, 1.50, 0.245);
      twInner.rotation.x = Math.PI / 2; spk.add(twInner);
      spk.add(M(new T.SphereGeometry(0.044, 10, 8), '#e0be62', 0, 1.50, 0.258, 1, 1, 0.55));

      // 頂部 5 格彩色 LED 等化器音量條
      var eqCols = [0x39ff14, 0xa8ff00, 0xffe600, 0xff7700, 0xff2a85];
      var eqBars = [];
      for (var ei = 0; ei < eqCols.length; ei++) {
        var em = new T.MeshBasicMaterial({ color: eqCols[ei] });
        var eb = new T.Mesh(B(0.055, 0.042, 0.014), em);
        eb.position.set(-0.14 + ei * 0.07, 1.71, 0.245);
        spk.add(eb);
        eqBars.push({ m: eb, mat: em, baseColor: eqCols[ei] });
      }

      spk.userData = {
        type: 'tower_speaker',
        side: side < 0 ? 'left' : 'right',
        upright: true,
        height: 1.88,
        woofers: woofers,
        ringMats: ringMats,
        eqBars: eqBars
      };
      (side < 0 ? walls.left : walls.right).add(spk);
      if (side < 0) boxes.push({ x0: -HW - 1, x1: -HW + 0.72, z0: 0.08, z1: 0.82 });
      else boxes.push({ x0: HW - 0.72, x1: HW + 1, z0: 0.08, z1: 0.82 });
      return spk;
    }
    var leftSpeaker = makeSpeaker(-1);
    var rightSpeaker = makeSpeaker(1);
    var speakers = [leftSpeaker, rightSpeaker];

    // 天花板 Party Mode 彩虹旋轉派對燈組（開啟 Party Mode 時讓整個房間閃爍彩虹燈）
    var PARTY_PALETTE = [
      { hex: 0xff2a85, r: 255, g: 42, b: 133 },
      { hex: 0x00e5ff, r: 0, g: 229, b: 255 },
      { hex: 0xffe600, r: 255, g: 230, b: 0 },
      { hex: 0x39ff14, r: 57, g: 255, b: 20 },
      { hex: 0xb537ff, r: 181, g: 55, b: 255 },
      { hex: 0xff6b00, r: 255, g: 107, b: 0 }
    ];
    var partyRig = new T.Group();
    partyRig.position.set(0, 3.42, 0.35);
    partyRig.visible = false;
    partyRig.add(M(new T.CylinderGeometry(0.18, 0.22, 0.08, 16), '#1b1f2a', 0, 0.14, 0));
    partyRig.add(M(new T.CylinderGeometry(0.03, 0.03, 0.28, 8), '#4a5260', 0, 0, 0));
    var partyRotor = new T.Group();
    partyRotor.position.set(0, -0.22, 0);
    partyRig.add(partyRotor);
    partyRotor.add(M(new T.SphereGeometry(0.24, 16, 12), '#2b3042', 0, 0, 0));
    var partyBeams = [], partyLights = [], partySpots = [];
    for (var pbi = 0; pbi < PARTY_PALETTE.length; pbi++) {
      var pAng = pbi * Math.PI * 2 / PARTY_PALETTE.length;
      var pCol = PARTY_PALETTE[pbi].hex;
      partyRotor.add(M(new T.SphereGeometry(0.068, 8, 6), new T.MeshBasicMaterial({ color: pCol }), Math.cos(pAng) * 0.23, -0.02, Math.sin(pAng) * 0.23));
      var bPiv = new T.Group();
      bPiv.rotation.y = pAng;
      bPiv.rotation.z = 0.72 + (pbi % 2) * 0.24;
      var bMat = new T.MeshBasicMaterial({ color: pCol, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
      var bGeo = T.ConeGeometry ? new T.ConeGeometry(1.15, 4.6, 14, 1, true) : new T.CylinderGeometry(0.08, 1.15, 4.6, 14, 1, true);
      var bMesh = new T.Mesh(bGeo, bMat);
      bMesh.position.set(0, -2.3, 0);
      bPiv.add(bMesh);
      partyRotor.add(bPiv);
      partyBeams.push({ mesh: bMesh, mat: bMat, phase: pbi * 1.05 });

      // 地板彩虹投射光斑
      var spMat = new T.MeshBasicMaterial({ color: pCol, transparent: true, opacity: 0.30, depthWrite: false });
      var spMesh = new T.Mesh(new T.CircleGeometry(0.95, 18), spMat);
      spMesh.rotation.x = -Math.PI / 2;
      spMesh.position.set(Math.cos(pAng) * 2.8, -3.17, Math.sin(pAng) * 2.3);
      partyRotor.add(spMesh);
      partySpots.push({ mesh: spMesh, mat: spMat, phase: pbi * 1.05 });
    }
    if (T.PointLight) {
      for (var pli = 0; pli < 3; pli++) {
        var lAng = pli * Math.PI * 2 / 3;
        var pl = new T.PointLight(PARTY_PALETTE[pli * 2].hex, 0, 16);
        pl.position.set(Math.cos(lAng) * 2.6, -0.55, Math.sin(lAng) * 2.2);
        partyRotor.add(pl);
        partyLights.push(pl);
      }
    }
    partyRig.userData = {
      rotor: partyRotor,
      beams: partyBeams,
      lights: partyLights,
      spots: partySpots,
      palette: PARTY_PALETTE
    };
    g.add(partyRig);

    // 5 項可於「編輯」購買擺放的特色擺設與樂器
    var roomItems = {};

    // 1. 吉他（模仿 Music Man：雙雙線圈＋標誌性 4+2 旋鈕琴頭＋立式琴架）
    var guitar = new T.Group(); guitar.position.set(-4.8, 0, 1.35); guitar.rotation.y = 0.65; guitar.visible = false;
    guitar.add(M(B(0.46, 0.04, 0.42), '#262b33', 0, 0.02, 0));
    guitar.add(M(new T.CylinderGeometry(0.018, 0.022, 0.72, 8), '#262b33', 0, 0.36, -0.14));
    var gBody = new T.Group(); gBody.position.set(0, 0.48, 0.03); gBody.rotation.x = -0.14; guitar.add(gBody);
    gBody.add(M(new T.CylinderGeometry(0.19, 0.20, 0.055, 18), '#1c7c8c', 0, -0.08, 0, 1.05, 1, 0.92));
    gBody.add(M(new T.CylinderGeometry(0.145, 0.155, 0.055, 16), '#1c7c8c', 0, 0.14, 0, 1.0, 1, 0.85));
    gBody.add(M(B(0.24, 0.24, 0.056), '#208fa1', 0, 0.03, 0));
    gBody.add(M(B(0.16, 0.22, 0.014), '#f4f0e6', 0.04, 0.01, 0.032)); // 護板
    gBody.add(M(B(0.12, 0.042, 0.016), '#181a1f', 0, -0.05, 0.036)); // 雙線圈橋段拾音器
    gBody.add(M(B(0.12, 0.042, 0.016), '#181a1f', 0, 0.08, 0.036)); // 雙線圈琴頸拾音器
    gBody.add(M(B(0.11, 0.045, 0.016), '#d8dfe8', 0, -0.13, 0.036)); // 鍍鉻琴橋
    gBody.add(M(B(0.068, 0.56, 0.028), '#e6c894', 0, 0.52, -0.004)); // 烤楓木琴頸
    gBody.add(M(B(0.062, 0.56, 0.010), '#d8b478', 0, 0.52, 0.013)); // 楓木指板
    gBody.add(M(B(0.105, 0.16, 0.024), '#e6c894', 0.01, 0.87, -0.004)); // Music Man 精巧琴頭
    for (var gi4 = 0; gi4 < 4; gi4++) gBody.add(M(new T.CylinderGeometry(0.012, 0.012, 0.035, 8), '#e6edf5', -0.058, 0.81 + gi4 * 0.036, -0.004)); // 左 4 旋鈕
    for (var gi2 = 0; gi2 < 2; gi2++) gBody.add(M(new T.CylinderGeometry(0.012, 0.012, 0.035, 8), '#e6edf5', 0.072, 0.82 + gi2 * 0.042, -0.004)); // 右 2 旋鈕
    guitar.userData = { key: 'guitar', style: 'music_man', box: { x0: -5.25, x1: -4.35, z0: 0.9, z1: 1.8 } };
    g.add(guitar); roomItems.guitar = guitar;

    // 2. 貝斯（模仿高級款：虎紋漸層胡桃木琴身＋金色五金＋3+2 旋鈕長琴頸）
    var bass = new T.Group(); bass.position.set(-4.8, 0, 2.55); bass.rotation.y = 0.82; bass.visible = false;
    bass.add(M(B(0.48, 0.04, 0.44), '#242220', 0, 0.02, 0));
    bass.add(M(new T.CylinderGeometry(0.018, 0.022, 0.80, 8), '#242220', 0, 0.40, -0.14));
    var bBody = new T.Group(); bBody.position.set(0, 0.52, 0.03); bBody.rotation.x = -0.14; bass.add(bBody);
    bBody.add(M(new T.CylinderGeometry(0.21, 0.22, 0.06, 18), '#6b2c1a', 0, -0.09, 0, 1.04, 1, 0.9));
    bBody.add(M(new T.CylinderGeometry(0.155, 0.165, 0.06, 16), '#8f3f1e', 0, 0.15, 0, 0.98, 1, 0.86));
    bBody.add(M(B(0.25, 0.26, 0.062), '#b86a28', 0, 0.03, 0.002)); // 高級漸層面板
    bBody.add(M(B(0.14, 0.048, 0.018), '#1c1b1e', 0, -0.04, 0.038)); // 雙肥皂盒拾音器
    bBody.add(M(B(0.14, 0.048, 0.018), '#1c1b1e', 0, 0.09, 0.038));
    bBody.add(M(B(0.13, 0.055, 0.018), '#e6be53', 0, -0.14, 0.038)); // 金色高級琴橋
    for (var bkn = 0; bkn < 3; bkn++) bBody.add(M(new T.CylinderGeometry(0.014, 0.014, 0.022, 8), '#e6be53', 0.09 + bkn * 0.028, -0.12 + bkn * 0.035, 0.038));
    bBody.add(M(B(0.078, 0.72, 0.030), '#d8b078', 0, 0.62, -0.004)); // 長琴頸
    bBody.add(M(B(0.070, 0.72, 0.012), '#2b201c', 0, 0.62, 0.014)); // 黑檀木指板
    bBody.add(M(B(0.12, 0.19, 0.026), '#6b2c1a', 0, 1.06, -0.004)); // 高級配木琴頭
    for (var bi3 = 0; bi3 < 3; bi3++) bBody.add(M(new T.CylinderGeometry(0.015, 0.015, 0.04, 8), '#e6be53', -0.068, 1.00 + bi3 * 0.048, -0.004));
    for (var bi2 = 0; bi2 < 2; bi2++) bBody.add(M(new T.CylinderGeometry(0.015, 0.015, 0.04, 8), '#e6be53', 0.068, 1.02 + bi2 * 0.052, -0.004));
    bass.userData = { key: 'bass', style: 'boutique_high_end', box: { x0: -5.25, x1: -4.35, z0: 2.1, z1: 3.0 } };
    g.add(bass); roomItems.bass = bass;

    // 3. 鼓（白色套裝：珍珠白五件式爵士鼓＋黃銅鈸＋鼓椅）
    var drums = new T.Group(); drums.position.set(0.0, 0, -2.55); drums.visible = false;
    var kick = M(new T.CylinderGeometry(0.42, 0.42, 0.56, 22), '#f8f8fa', 0, 0.44, 0); kick.rotation.x = Math.PI / 2; drums.add(kick);
    var kickFront = M(new T.CylinderGeometry(0.39, 0.39, 0.02, 22), '#eef0f4', 0, 0.44, 0.285); kickFront.rotation.x = Math.PI / 2; drums.add(kickFront);
    var kickHoop = M(new T.CylinderGeometry(0.435, 0.435, 0.04, 22), '#cfd6df', 0, 0.44, 0.27); kickHoop.rotation.x = Math.PI / 2; drums.add(kickHoop);
    drums.add(M(new T.CylinderGeometry(0.20, 0.20, 0.16, 18), '#ffffff', -0.52, 0.68, -0.05)); // 白色小鼓
    drums.add(M(new T.CylinderGeometry(0.02, 0.025, 0.62, 8), '#c5cdd8', -0.52, 0.31, -0.05));
    var tomL = M(new T.CylinderGeometry(0.17, 0.17, 0.22, 16), '#ffffff', -0.22, 0.98, 0.06); tomL.rotation.x = 0.35; drums.add(tomL);
    var tomR = M(new T.CylinderGeometry(0.19, 0.19, 0.24, 16), '#ffffff', 0.22, 0.96, 0.06); tomR.rotation.x = 0.35; drums.add(tomR);
    drums.add(M(new T.CylinderGeometry(0.25, 0.25, 0.46, 18), '#ffffff', 0.62, 0.48, -0.12)); // 落地鼓
    drums.add(M(new T.CylinderGeometry(0.016, 0.02, 1.24, 8), '#cfd6df', -0.82, 0.62, 0.14)); // Hi-hat 架
    drums.add(M(new T.CylinderGeometry(0.22, 0.22, 0.018, 18), '#e6c252', -0.82, 1.12, 0.14));
    drums.add(M(new T.CylinderGeometry(0.016, 0.02, 1.42, 8), '#cfd6df', -0.62, 0.71, 0.34)); // Crash 鈸架
    drums.add(M(new T.CylinderGeometry(0.27, 0.27, 0.016, 20), '#ecc85c', -0.62, 1.42, 0.34));
    drums.add(M(new T.CylinderGeometry(0.016, 0.02, 1.38, 8), '#cfd6df', 0.78, 0.69, 0.26)); // Ride 鈸架
    drums.add(M(new T.CylinderGeometry(0.32, 0.32, 0.016, 20), '#e5be48', 0.78, 1.38, 0.26));
    drums.add(M(new T.CylinderGeometry(0.21, 0.21, 0.09, 16), '#262930', 0, 0.54, -0.66)); // 鼓椅
    drums.add(M(new T.CylinderGeometry(0.025, 0.03, 0.50, 8), '#cfd6df', 0, 0.25, -0.66));
    drums.userData = { key: 'drums', color: 'white', box: { x0: -1.05, x1: 1.05, z0: -3.45, z1: -1.75 } };
    g.add(drums); roomItems.drums = drums;

    // 4. 鋼琴（三角鋼琴：亮面黑漆三角琴身＋撐開琴蓋＋金色琴弦＋黑白鍵＋琴凳）
    var piano = new T.Group(); piano.position.set(3.55, 0, 1.55); piano.rotation.y = -Math.PI / 2; piano.visible = false;
    piano.add(M(B(1.52, 0.32, 1.15), '#17191f', 0, 0.84, -0.10, 1, 1, 1, 0.02));
    piano.add(M(new T.CylinderGeometry(0.56, 0.56, 0.32, 22), '#17191f', 0.22, 0.84, -0.78)); // 三角弧尾
    piano.add(M(B(1.36, 0.03, 1.02), '#c99f3c', 0.02, 1.01, -0.24)); // 金色響板
    var pLid = new T.Group(); pLid.position.set(-0.74, 1.02, -0.25); pLid.rotation.z = 0.52; piano.add(pLid);
    pLid.add(M(B(1.54, 0.04, 1.48), '#1c1f26', 0.77, 0.02, -0.14)); // 掀開琴蓋
    var pStick = M(new T.CylinderGeometry(0.014, 0.014, 0.76, 8), '#d4af4a', 0.54, 1.36, -0.18); pStick.rotation.z = -0.18; piano.add(pStick);
    piano.add(M(B(1.42, 0.06, 0.24), '#ffffff', 0, 0.76, 0.52)); // 白鍵
    for (var pk = 0; pk < 10; pk++) piano.add(M(B(0.065, 0.04, 0.14), '#16181d', -0.58 + pk * 0.13, 0.80, 0.46)); // 黑鍵
    [[-0.64, 0.46], [0.64, 0.46], [0.22, -1.12]].forEach(function (plg) {
      piano.add(M(new T.CylinderGeometry(0.048, 0.036, 0.72, 10), '#17191f', plg[0], 0.36, plg[1]));
    });
    piano.add(M(B(0.18, 0.46, 0.06), '#17191f', 0, 0.32, 0.12)); // 踏板架
    piano.add(M(B(0.24, 0.03, 0.12), '#e0ba4c', 0, 0.10, 0.18)); // 三踏板
    piano.add(M(B(0.76, 0.10, 0.38), '#23262e', 0, 0.50, 1.02)); // 琴凳
    [[-0.32, 0.88], [0.32, 0.88], [-0.32, 1.16], [0.32, 1.16]].forEach(function (blg) {
      piano.add(M(B(0.05, 0.46, 0.05), '#17191f', blg[0], 0.23, blg[1]));
    });
    piano.userData = { key: 'piano', style: 'grand_piano', box: { x0: 2.35, x1: 4.85, z0: 0.45, z1: 2.75 } };
    g.add(piano); roomItems.piano = piano;

    // 5. 懶骨頭（柔軟療癒大型懶骨頭沙發）
    var beanbag = new T.Group(); beanbag.position.set(-1.65, 0, 1.55); beanbag.visible = false;
    beanbag.add(M(new T.SphereGeometry(0.58, 18, 14), texMat('fabric', '#e88b6d', weaveBump), 0, 0.34, 0, 1.15, 0.74, 1.12));
    beanbag.add(M(new T.SphereGeometry(0.42, 16, 12), texMat('fabric', '#f09e82', weaveBump), 0, 0.58, -0.18, 1.08, 0.88, 0.86));
    beanbag.add(M(new T.SphereGeometry(0.20, 12, 10), texMat('fabric', '#f7b9a3', weaveBump), 0, 0.82, -0.24, 0.95, 0.72, 0.95));
    beanbag.userData = { key: 'beanbag', box: { x0: -2.35, x1: -0.95, z0: 0.85, z1: 2.25 } };
    g.add(beanbag); roomItems.beanbag = beanbag;

    // 擴增房間後解鎖的戶外陽台（位於擴增後背牆 z = -EXP_HD 外側，z = -6 到 -9.6）
    var balcony = new T.Group(); balcony.visible = false;
    var bwDiff = I.woodTex ? I.woodTex({ repeat: [4, 2] }) : null;
    var bwBump = I.woodBumpTex ? I.woodBumpTex({ repeat: [4, 2] }) : null;
    var bFloorEx = { roughness: 0.50, metalness: 0.0 };
    if (bwDiff) bFloorEx.map = bwDiff;
    if (bwBump) { bFloorEx.bumpMap = bwBump.bumpMap; bFloorEx.roughnessMap = bwBump.roughnessMap; bFloorEx.bumpScale = bwBump.bumpScale; }
    var bFloor = new T.Mesh(new T.PlaneGeometry(10.8, 3.58), mat('wood', bwDiff ? '#e8cfa8' : '#c2925e', bFloorEx));
    bFloor.rotation.x = -Math.PI / 2; bFloor.position.set(0, 0.012, -EXP_HD - 1.81); bFloor.receiveShadow = true; bFloor.castShadow = false; balcony.add(bFloor);
    balcony.add(M(B(10.9, 0.16, 3.66), '#a67b4d', 0, -0.095, -EXP_HD - 1.84)); // 陽台底板（頂面 y=-0.015，與木地板拉開間隙避免 Z-fighting）
    // 落地玻璃門框（連接室內與陽台；獨立群組供 3D 陽台視角自動隱藏避免遮擋）
    var balconyDoor = new T.Group();
    balconyDoor.add(M(B(4.6, 0.12, 0.16), '#ffffff', 0, 2.55, -EXP_HD));
    balconyDoor.add(M(B(0.12, 2.55, 0.16), '#ffffff', -2.26, 1.28, -EXP_HD));
    balconyDoor.add(M(B(0.12, 2.55, 0.16), '#ffffff', 2.26, 1.28, -EXP_HD));
    var doorGlassMat = new T.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.24, side: T.DoubleSide });
    var slideL = new T.Mesh(new T.PlaneGeometry(0.92, 2.42), doorGlassMat); slideL.position.set(-1.76, 1.22, -EXP_HD - 0.04); balconyDoor.add(slideL);
    var slideR = new T.Mesh(new T.PlaneGeometry(0.92, 2.42), doorGlassMat); slideR.position.set(1.76, 1.22, -EXP_HD - 0.04); balconyDoor.add(slideR);
    balcony.add(balconyDoor);
    // 陽台四周白色欄杆與垂直護欄（側邊扶手止於外牆面外側，不穿透室內背牆）
    balcony.add(M(B(10.8, 0.08, 0.08), '#f5f2eb', 0, 1.06, -EXP_HD - 3.55));
    balcony.add(M(B(0.08, 0.08, 3.40), '#f5f2eb', -5.36, 1.06, -EXP_HD - 1.81));
    balcony.add(M(B(0.08, 0.08, 3.40), '#f5f2eb', 5.36, 1.06, -EXP_HD - 1.81));
    for (var bi = -5; bi <= 5; bi++) {
      balcony.add(M(B(0.05, 1.00, 0.05), '#e8e3d8', bi * 1.04, 0.515, -EXP_HD - 3.55));
    }
    for (var bsi = 0; bsi < 4; bsi++) {
      balcony.add(M(B(0.05, 1.00, 0.05), '#e8e3d8', -5.36, 0.515, -EXP_HD - 0.5 - bsi * 0.95));
      balcony.add(M(B(0.05, 1.00, 0.05), '#e8e3d8', 5.36, 0.515, -EXP_HD - 0.5 - bsi * 0.95));
    }
    // 陽台戶外咖啡桌與兩張椅子、兩盆綠植
    var bTable = new T.Group(); bTable.position.set(2.4, 0, -EXP_HD - 1.85); balcony.add(bTable);
    bTable.add(M(new T.CylinderGeometry(0.55, 0.55, 0.06, 20), '#f7f3ea', 0, 0.72, 0));
    bTable.add(M(new T.CylinderGeometry(0.05, 0.06, 0.70, 10), '#545c66', 0, 0.35, 0));
    bTable.add(M(new T.CylinderGeometry(0.28, 0.30, 0.04, 14), '#545c66', 0, 0.02, 0));
    [1.4, 3.4].forEach(function (cx) {
      var bc = new T.Group(); bc.position.set(cx, 0, -EXP_HD - 1.85); balcony.add(bc);
      bc.add(M(B(0.46, 0.06, 0.46), '#e3b26f', 0, 0.44, 0));
      bc.add(M(B(0.05, 0.44, 0.05), '#545c66', -0.18, 0.22, -0.18));
      bc.add(M(B(0.05, 0.44, 0.05), '#545c66', 0.18, 0.22, -0.18));
      bc.add(M(B(0.05, 0.44, 0.05), '#545c66', -0.18, 0.22, 0.18));
      bc.add(M(B(0.05, 0.44, 0.05), '#545c66', 0.18, 0.22, 0.18));
    });
    [-4.3, 4.3].forEach(function (px) {
      var bp = new T.Group(); bp.position.set(px, 0, -EXP_HD - 2.95); balcony.add(bp);
      bp.add(M(new T.CylinderGeometry(0.28, 0.22, 0.38, 12), '#c46c44', 0, 0.19, 0));
      bp.add(M(new T.SphereGeometry(0.32, 10, 8), '#3f9950', 0, 0.56, 0));
      bp.add(M(new T.SphereGeometry(0.22, 10, 8), '#58b864', 0.16, 0.72, 0.08));
    });
    balcony.userData = { type: 'balcony', zMin: -EXP_HD - 3.6, zMax: -EXP_HD, halfWidth: 5.4 };
    g.add(balcony);

    // 精緻 3D 沙灘與海洋遠景（擴增房間後從陽台望出去可見：多層次海面、浪花、沙灘、椰子樹、陽傘躺椅、衝浪板、帆船、遠島、雲朵與日夜天空）
    var beachScene = new T.Group(); beachScene.visible = false;
    var beachWaves = [], beachShimmer = [], beachBoats = [], beachClouds = [], beachPalms = [], beachStars = [];
    // 1. 無縫漸層天空背景幕（單張垂直漸層畫布 + 高空同色背景，消除長方形色塊接縫）
    var skyTopMat = new T.MeshBasicMaterial({ color: initSky.skyTop, side: T.DoubleSide });
    var skyMidMat = new T.MeshBasicMaterial({ color: initSky.skyBot, side: T.DoubleSide });
    var skyHorMat = new T.MeshBasicMaterial({ color: initSky.skyHor || initSky.skyBot, side: T.DoubleSide });
    function drawSkyGradCanvas(cv, sky) {
      if (!cv || !sky) return;
      var cx = cv.getContext && cv.getContext('2d');
      if (!cx || typeof cx.fillRect !== 'function') return;
      if (typeof cx.createLinearGradient === 'function') {
        var gr = cx.createLinearGradient(0, 0, 0, cv.height);
        gr.addColorStop(0, sky.skyTop || '#2c82e8');
        gr.addColorStop(0.62, sky.skyTop || '#2c82e8');
        gr.addColorStop(0.86, sky.skyBot || '#8ed4ff');
        gr.addColorStop(0.97, sky.skyHor || sky.skyBot || '#d4f2ff');
        gr.addColorStop(1, sky.skyHor || sky.skyBot || '#d4f2ff');
        cx.fillStyle = gr;
      } else {
        cx.fillStyle = sky.skyTop || '#2c82e8';
      }
      cx.fillRect(0, 0, cv.width, cv.height);
    }
    var skyGradCv = null, skyGradTex = null;
    if (T.CanvasTexture && typeof document !== 'undefined' && document.createElement) {
      var sc0 = document.createElement('canvas');
      if (sc0 && typeof sc0.getContext === 'function') {
        sc0.width = 16; sc0.height = 256; skyGradCv = sc0;
        drawSkyGradCanvas(skyGradCv, initSky);
        skyGradTex = new T.CanvasTexture(skyGradCv);
        if (T.SRGBColorSpace) skyGradTex.colorSpace = T.SRGBColorSpace;
        skyGradTex.needsUpdate = true;
      }
    }
    var skyGradMat = new T.MeshBasicMaterial(skyGradTex ? { map: skyGradTex, side: T.DoubleSide, depthWrite: false } : { color: initSky.skyTop, side: T.DoubleSide, depthWrite: false });
    var skyBackdrop = new T.Mesh(new T.PlaneGeometry(420, 170), skyGradMat);
    skyBackdrop.position.set(0, 82, -112); beachScene.add(skyBackdrop);
    // 太陽／月亮與光暈
    var sunOrbMat = new T.MeshBasicMaterial({ color: initSky.sunCol });
    var sunHaloMat = new T.MeshBasicMaterial({ color: initSky.sunCol, transparent: true, opacity: 0.28, side: T.DoubleSide });
    var sunOrb = new T.Mesh(new T.SphereGeometry(3.2, 18, 14), sunOrbMat);
    var sunHalo = new T.Mesh(new T.CircleGeometry(6.2, 24), sunHaloMat);
    sunOrb.position.set(16, 22, -104); sunHalo.position.set(16, 22, -104.5);
    beachScene.add(sunOrb); beachScene.add(sunHalo);
    // 夜晚星光
    var starGroup = new T.Group(); starGroup.visible = initSky.stars > 0.08;
    for (var sti = 0; sti < 28; sti++) {
      var stMat = new T.MeshBasicMaterial({ color: 0xfffdf0, transparent: true, opacity: 0.85 });
      var stM = new T.Mesh(new T.SphereGeometry(0.16 + (sti % 3) * 0.06, 6, 6), stMat);
      stM.position.set(((sti * 37) % 140) - 70, 16 + ((sti * 19) % 24), -106);
      starGroup.add(stM); beachStars.push(stM);
    }
    beachScene.add(starGroup);
    // 2. 多層次 3D 海洋（深海、碧藍潟湖、透亮淺灘）
    var deepSeaMat = new T.MeshBasicMaterial({ color: initSky.seaTopCss || '#1c86d0' });
    var deepSea = new T.Mesh(new T.PlaneGeometry(240, 88), deepSeaMat);
    deepSea.rotation.x = -Math.PI / 2; deepSea.position.set(0, -1.26, -68); beachScene.add(deepSea);
    var midSeaMat = new T.MeshBasicMaterial({ color: initSky.seaBotCss || '#56cee2' });
    var midSea = new T.Mesh(new T.PlaneGeometry(210, 18), midSeaMat);
    midSea.rotation.x = -Math.PI / 2; midSea.position.set(0, -1.21, -30.5); beachScene.add(midSea);
    var shallowSeaMat = new T.MeshBasicMaterial({ color: initSky.shallowSeaCss || '#58d8de', transparent: true, opacity: 0.82 });
    var shallowSea = new T.Mesh(new T.PlaneGeometry(190, 7.5), shallowSeaMat);
    shallowSea.rotation.x = -Math.PI / 2; shallowSea.position.set(0, -1.16, -23.0); beachScene.add(shallowSea);
    // 動態拍岸白浪與海沫帶
    for (var wvi = 0; wvi < 3; wvi++) {
      var wvGrp = new T.Group();
      var wvZ = -20.6 - wvi * 1.9;
      wvGrp.position.set(0, -1.12 + wvi * 0.01, wvZ);
      var wvMat = new T.MeshBasicMaterial({ color: initSky.waveCol || '#f4fcff', transparent: true, opacity: 0.78 - wvi * 0.16 });
      var wvBand = new T.Mesh(new T.PlaneGeometry(160, 0.55 + wvi * 0.14), wvMat);
      wvBand.rotation.x = -Math.PI / 2; wvGrp.add(wvBand);
      for (var wfi = -14; wfi <= 14; wfi++) {
        var puff = new T.Mesh(new T.SphereGeometry(0.28 + ((Math.abs(wfi) + wvi) % 3) * 0.10, 8, 6), wvMat);
        puff.scale.set(2.4, 0.22, 0.85);
        puff.position.set(wfi * 2.8 + (wvi % 2) * 1.1, 0.04, Math.sin(wfi * 0.9 + wvi) * 0.22);
        wvGrp.add(puff);
      }
      beachScene.add(wvGrp);
      beachWaves.push({ grp: wvGrp, mat: wvMat, baseZ: wvZ, phase: wvi * 2.1, baseOp: 0.78 - wvi * 0.16 });
    }
    // 海面陽光／月光波光粼粼反射帶
    for (var shi = 0; shi < 7; shi++) {
      var shMat = new T.MeshBasicMaterial({ color: initSky.sunCol, transparent: true, opacity: 0.34 - shi * 0.03 });
      var shBar = new T.Mesh(new T.PlaneGeometry(4.2 - shi * 0.36, 0.42), shMat);
      shBar.rotation.x = -Math.PI / 2;
      shBar.position.set(10, -1.11, -27 - shi * 7.2);
      beachScene.add(shBar);
      beachShimmer.push({ mesh: shBar, mat: shMat, baseZ: -27 - shi * 7.2, phase: shi * 0.85 });
    }
    // 3. 金色沙灘、潮濕海岸線、沙丘與木棧道
    var sandMat = toon(initSky.sandCol || '#f2d59b');
    var sandMain = new T.Mesh(new T.PlaneGeometry(180, 14.5), sandMat);
    sandMain.rotation.x = -Math.PI / 2 + 0.018; sandMain.position.set(0, -1.24, -14.8); beachScene.add(sandMain);
    var wetSandMat = toon(initSky.wetSandCol || '#cfa96e');
    var wetSand = new T.Mesh(new T.PlaneGeometry(180, 3.2), wetSandMat);
    wetSand.rotation.x = -Math.PI / 2; wetSand.position.set(0, -1.19, -21.2); beachScene.add(wetSand);
    // 左右自然起伏沙丘
    [[-16, -15.5, 6.5, 1.1, 4.2], [-25, -18.0, 8.5, 1.5, 5.2], [17, -16.0, 7.0, 1.2, 4.5], [27, -18.5, 9.0, 1.6, 5.5]].forEach(function (dn) {
      var dune = M(new T.SphereGeometry(1, 14, 10), sandMat, dn[0], -1.35, dn[1], dn[2], dn[3], dn[4]);
      beachScene.add(dune);
    });
    // 陽台下方延伸至沙灘的木棧道與階梯
    for (var bwi = 0; bwi < 8; bwi++) {
      var bwZ = -10.1 - bwi * 0.56;
      var bwY = -0.32 - bwi * 0.11;
      beachScene.add(M(B(2.6, 0.08, 0.42), '#b88652', 0, bwY, bwZ));
    }
    [-1.32, 1.32].forEach(function (px) {
      beachScene.add(M(new T.CylinderGeometry(0.06, 0.07, 1.35, 8), '#8a5d32', px, -0.78, -10.4));
      beachScene.add(M(new T.CylinderGeometry(0.06, 0.07, 1.1, 8), '#8a5d32', px, -0.98, -14.2));
    });
    // 4. 精緻熱帶椰子樹（分節彎曲樹幹、椰子果實、層疊羽狀葉冠，左右框景不遮擋正中海景）
    function makePalmTree(px, pz, sc, leanX, leanZ) {
      var pt = new T.Group(); pt.position.set(px, -1.25, pz); pt.scale.set(sc, sc, sc);
      var segs = 7, cx = 0, cy = 0, cz = 0;
      for (var si = 0; si < segs; si++) {
        var rBot = 0.24 - si * 0.018, rTop = 0.22 - si * 0.018, segH = 0.85;
        var nx = cx + leanX * (si + 1) * 0.055, nz = cz + leanZ * (si + 1) * 0.055;
        var seg = M(new T.CylinderGeometry(rTop, rBot, segH, 9), si % 2 === 0 ? '#8d623b' : '#7a5230', (cx + nx) * 0.5, cy + segH * 0.5, (cz + nz) * 0.5);
        seg.rotation.z = -leanX * 0.04 * (si + 1); seg.rotation.x = leanZ * 0.04 * (si + 1);
        pt.add(seg); cx = nx; cy += segH * 0.94; cz = nz;
      }
      var crown = new T.Group(); crown.position.set(cx, cy, cz); pt.add(crown);
      // 椰子果實
      for (var ci = 0; ci < 3; ci++) {
        var cAng = ci * 2.1;
        crown.add(M(new T.SphereGeometry(0.18, 9, 8), '#5a3a1e', Math.cos(cAng) * 0.24, -0.14, Math.sin(cAng) * 0.24));
      }
      // 8 片層疊下垂棕櫚葉
      var frondCols = ['#2b8744', '#389e52', '#49b562'];
      for (var fi = 0; fi < 8; fi++) {
        var fAng = fi * (Math.PI * 2 / 8) + (px > 0 ? 0.3 : 0);
        var fGrp = new T.Group(); fGrp.rotation.y = fAng;
        var fCol = frondCols[fi % frondCols.length];
        var blade1 = M(new T.SphereGeometry(0.45, 8, 6), fCol, 0, 0.16, 0.95, 0.58, 0.14, 2.35);
        blade1.rotation.x = 0.18; fGrp.add(blade1);
        var blade2 = M(new T.SphereGeometry(0.38, 8, 6), fCol, 0, -0.14, 2.05, 0.44, 0.12, 2.05);
        blade2.rotation.x = 0.56; fGrp.add(blade2);
        crown.add(fGrp);
      }
      beachScene.add(pt);
      beachPalms.push({ crown: crown, phase: px * 0.3 + pz * 0.1 });
    }
    makePalmTree(-8.6, -13.6, 1.08, 1.2, -0.4);
    makePalmTree(-12.4, -16.8, 1.22, 1.5, 0.3);
    makePalmTree(-17.5, -18.5, 0.96, 0.9, -0.5);
    makePalmTree(8.8, -13.9, 1.12, -1.3, -0.3);
    makePalmTree(13.2, -17.2, 1.25, -1.4, 0.4);
    makePalmTree(18.0, -18.2, 0.95, -0.8, -0.4);
    // 5. 海灘度假擺設：條紋陽傘、木質躺椅、海灘巾、衝浪板、海灘球、礁岩、海星與貝殼
    function makeUmbrella(ux, uz, colA, colB, tilt) {
      var um = new T.Group(); um.position.set(ux, -1.24, uz); um.rotation.z = tilt || 0.08;
      um.add(M(new T.CylinderGeometry(0.05, 0.055, 2.65, 8), '#e8dcc8', 0, 1.32, 0));
      um.add(M(T.ConeGeometry ? new T.ConeGeometry(1.65, 0.62, 12) : new T.CylinderGeometry(0.01, 1.65, 0.62, 12), colA, 0, 2.52, 0));
      um.add(M(T.ConeGeometry ? new T.ConeGeometry(1.67, 0.58, 6) : new T.CylinderGeometry(0.01, 1.67, 0.58, 6), colB, 0, 2.51, 0));
      um.add(M(new T.SphereGeometry(0.10, 8, 6), '#f5e6c8', 0, 2.84, 0));
      beachScene.add(um);
    }
    function makeLounger(lx, lz, ry, padCol) {
      var lg = new T.Group(); lg.position.set(lx, -1.22, lz); lg.rotation.y = ry;
      lg.add(M(B(0.86, 0.08, 1.85), '#c2925e', 0, 0.28, 0));
      lg.add(M(B(0.76, 0.07, 1.22), padCol, 0, 0.35, -0.26));
      var back = M(B(0.78, 0.08, 0.72), padCol, 0, 0.56, 0.56); back.rotation.x = -0.58; lg.add(back);
      [[-0.36, -0.78], [0.36, -0.78], [-0.36, 0.78], [0.36, 0.78]].forEach(function (q) {
        lg.add(M(B(0.07, 0.28, 0.07), '#8c6034', q[0], 0.14, q[1]));
      });
      beachScene.add(lg);
    }
    makeUmbrella(-6.2, -15.4, '#ef5b5b', '#fff7eb', 0.10);
    makeLounger(-5.2, -15.9, 0.28, '#ffeed4');
    makeLounger(-7.1, -16.1, 0.18, '#bfe8f2');
    makeUmbrella(6.5, -15.8, '#29a8b8', '#fff8ee', -0.09);
    makeLounger(5.4, -16.2, -0.25, '#ffd4c2');
    makeLounger(7.4, -16.5, -0.18, '#fff4d6');
    // 沙灘巾
    beachScene.add(M(B(1.15, 0.03, 1.85), '#ff9a76', 2.6, -1.22, -15.4));
    beachScene.add(M(B(1.15, 0.035, 0.26), '#fff6e8', 2.6, -1.21, -14.9));
    beachScene.add(M(B(1.15, 0.035, 0.26), '#fff6e8', 2.6, -1.21, -15.9));
    // 斜插在沙灘上的衝浪板
    var surf = new T.Group(); surf.position.set(-3.4, -0.42, -17.2); surf.rotation.set(0.14, 0.35, -0.16);
    surf.add(M(new T.SphereGeometry(0.36, 12, 10), '#ff6f61', 0, 0, 0, 0.85, 3.2, 0.18));
    surf.add(M(B(0.08, 2.05, 0.14), '#fff9ec', 0, 0, 0));
    beachScene.add(surf);
    // 彩色沙灘球
    var bBall = new T.Group(); bBall.position.set(1.9, -0.96, -16.5);
    bBall.add(M(new T.SphereGeometry(0.28, 12, 10), '#ffd43b', 0, 0, 0));
    bBall.add(M(new T.SphereGeometry(0.285, 10, 8), '#ff5c77', 0, 0, 0, 0.45, 1.0, 1.0));
    bBall.add(M(new T.SphereGeometry(0.285, 10, 8), '#34b3f1', 0, 0, 0, 1.0, 1.0, 0.45));
    beachScene.add(bBall);
    // 海岸礁岩群、海星與貝殼
    [[-15.5, -20.8, 1.6, 0.9, 1.3], [-13.8, -21.4, 1.1, 0.6, 0.9], [16.2, -21.0, 1.8, 1.0, 1.4], [14.4, -21.6, 1.0, 0.55, 0.85]].forEach(function (rk) {
      beachScene.add(M(new T.SphereGeometry(1, 9, 7), '#6e737c', rk[0], -1.18, rk[1], rk[2], rk[3], rk[4]));
    });
    [[-2.2, -18.4, '#ff7657'], [3.8, -18.8, '#ff9466'], [-0.6, -19.2, '#f7e7ce'], [1.1, -18.2, '#f5dec2']].forEach(function (sf) {
      beachScene.add(M(new T.SphereGeometry(0.14, 7, 5), sf[2], sf[0], -1.21, sf[1], 1.2, 0.25, 1.2));
    });
    // 6. 遠方熱帶海島與海面帆船
    var island1 = new T.Group(); island1.position.set(26, -1.3, -66);
    island1.add(M(new T.CylinderGeometry(7.2, 9.5, 0.7, 16), '#ebd09a', 0, 0.25, 0));
    island1.add(M(T.ConeGeometry ? new T.ConeGeometry(6.4, 5.2, 14) : new T.CylinderGeometry(0.01, 6.4, 5.2, 14), '#3d8f52', -0.6, 2.9, 0));
    island1.add(M(new T.SphereGeometry(3.4, 12, 9), '#4ba35e', 2.2, 1.6, 0.6, 1.1, 0.72, 0.95));
    beachScene.add(island1);
    var island2 = new T.Group(); island2.position.set(-34, -1.3, -78);
    island2.add(M(new T.CylinderGeometry(6.0, 8.2, 0.6, 14), '#e6ca94', 0, 0.2, 0));
    island2.add(M(T.ConeGeometry ? new T.ConeGeometry(5.2, 3.8, 12) : new T.CylinderGeometry(0.01, 5.2, 3.8, 12), '#3c8556', 0.4, 2.1, 0));
    beachScene.add(island2);
    function makeSailboat(bx, bz, sc, hullCol, sailCol) {
      var bt = new T.Group(); bt.position.set(bx, -1.08, bz); bt.scale.set(sc, sc, sc);
      bt.add(M(B(2.4, 0.42, 0.82), hullCol, 0, 0.16, 0));
      bt.add(M(B(2.5, 0.10, 0.86), '#d9534f', 0, 0.36, 0));
      bt.add(M(new T.CylinderGeometry(0.04, 0.05, 3.2, 8), '#e6dcc8', 0, 1.85, 0));
      var sail1 = M(T.ConeGeometry ? new T.ConeGeometry(1.15, 2.55, 3) : new T.CylinderGeometry(0.01, 1.15, 2.55, 3), sailCol, 0.42, 1.95, 0, 0.9, 1, 0.12); bt.add(sail1);
      var sail2 = M(T.ConeGeometry ? new T.ConeGeometry(0.75, 1.95, 3) : new T.CylinderGeometry(0.01, 0.75, 1.95, 3), '#fff5e4', -0.55, 1.65, 0, 0.85, 1, 0.12); bt.add(sail2);
      beachScene.add(bt);
      beachBoats.push({ grp: bt, baseX: bx, baseY: -1.08, baseZ: bz, phase: bx * 0.2 });
    }
    makeSailboat(-14, -46, 1.0, '#ffffff', '#ffffff');
    makeSailboat(15, -54, 0.85, '#f5efe6', '#fff2d9');
    // 7. 蓬鬆立體白雲
    [[-28, 22, -74, 1.3], [-6, 25, -82, 1.5], [22, 20, -68, 1.2], [44, 24, -84, 1.4], [-48, 19, -76, 1.1]].forEach(function (cl, ci) {
      var cg = new T.Group(); cg.position.set(cl[0], cl[1], cl[2]); cg.scale.set(cl[3], cl[3], cl[3]);
      var cMat = new T.MeshBasicMaterial({ color: initSky.cloudCol || '#ffffff', transparent: true, opacity: initSky.cloudOp != null ? initSky.cloudOp : 0.92 });
      cg.add(new T.Mesh(new T.SphereGeometry(2.2, 10, 8), cMat));
      var cL = new T.Mesh(new T.SphereGeometry(1.65, 10, 8), cMat); cL.position.set(-2.1, -0.35, 0.2); cg.add(cL);
      var cR = new T.Mesh(new T.SphereGeometry(1.75, 10, 8), cMat); cR.position.set(2.1, -0.25, -0.1); cg.add(cR);
      var cT = new T.Mesh(new T.SphereGeometry(1.5, 10, 8), cMat); cT.position.set(0.4, 1.1, 0); cg.add(cT);
      beachScene.add(cg);
      beachClouds.push({ grp: cg, mat: cMat, baseX: cl[0], speed: 0.32 + ci * 0.06 });
    });
    // 收集陽台與沙灘所有 3D 物件材質（椰子樹、陽傘、躺椅、帆船、木棧道、陽台地板與欄杆等），讓戶外整體隨日夜同步變亮變暗
    var outdoorMats = [], seenOutMats = [];
    var skipOutMats = [skyTopMat, skyMidMat, skyHorMat, skyGradMat, sunOrbMat, sunHaloMat, deepSeaMat, midSeaMat, shallowSeaMat, sandMat, wetSandMat, doorGlassMat];
    beachWaves.forEach(function (x) { skipOutMats.push(x.mat); });
    beachShimmer.forEach(function (x) { skipOutMats.push(x.mat); });
    beachClouds.forEach(function (x) { skipOutMats.push(x.mat); });
    function collectOutMats(node, skipNode) {
      if (!node || node === skipNode) return;
      if (node.material && skipOutMats.indexOf(node.material) < 0 && seenOutMats.indexOf(node.material) < 0) {
        var brgb = extractMatRgb(node.material);
        if (brgb) {
          seenOutMats.push(node.material);
          outdoorMats.push({ mat: node.material, baseRgb: brgb });
        }
      }
      var ch = node.children || [];
      for (var ci2 = 0; ci2 < ch.length; ci2++) collectOutMats(ch[ci2], skipNode);
    }
    collectOutMats(beachScene, starGroup);
    collectOutMats(balcony, balconyDoor);
    for (var omi = 0; omi < outdoorMats.length; omi++) {
      setHexColor(outdoorMats[omi].mat, tintRgbHex(outdoorMats[omi].baseRgb, initSky.outdoorTint));
    }
    beachScene.userData = {
      type: 'beach_scene',
      skyTopMat: skyTopMat, skyMidMat: skyMidMat, skyHorMat: skyHorMat,
      skyGradMat: skyGradMat, skyGradCanvas: skyGradCv, skyGradTex: skyGradTex, drawSkyGrad: drawSkyGradCanvas,
      skyGradKey: (initSky.skyTop || '') + '|' + (initSky.skyBot || '') + '|' + (initSky.skyHor || ''),
      sunOrb: sunOrb, sunHalo: sunHalo, sunOrbMat: sunOrbMat, sunHaloMat: sunHaloMat,
      starGroup: starGroup, stars: beachStars,
      deepSeaMat: deepSeaMat, midSeaMat: midSeaMat, shallowSeaMat: shallowSeaMat, sandMat: sandMat, wetSandMat: wetSandMat,
      waves: beachWaves, shimmer: beachShimmer, boats: beachBoats, clouds: beachClouds, palms: beachPalms,
      outdoorMats: outdoorMats
    };
    g.add(beachScene);

    return {
      group: g, floor: floor, backBaseboard: backBaseboard, balcony: balcony, balconyDoor: balconyDoor, beachScene: beachScene, roomItems: roomItems,
      backWallMesh: backWallMesh, backWallExpGroup: backWallExpGroup, scaleMainWalls: scaleMainWalls,
      bedGroup: bed, deskGroup: desk, chairGroup: chair, shelf: shelf,
      walls: walls, boxes: boxes, tanks: tanks, petBeds: petBeds, quiltCover: quiltCover, win: win, frame: frame, lamp: lamp, stickyBoard: stickyBoard,
      laptop: laptop, wardrobe: wardrobe, petShelf: petShelf, ac: ac, airPurifier: airPurifier, door: door, lightSwitch: lightSwitch,
      leftSpeaker: leftSpeaker, rightSpeaker: rightSpeaker, speakers: speakers, partyRig: partyRig, xmasTree: xmasTree,
      decorRefs: { wallMain: wallMain, wallSide: wallSide, scaleMainWalls: scaleMainWalls, backWallMesh: backWallMesh, backWallExpGroup: backWallExpGroup, rugMesh: rugMesh, quiltMeshes: quiltMeshes, plants: plants, xmasTree: xmasTree, floor: floor, ceiling: ceiling, backBaseboard: backBaseboard, balcony: balcony, beachScene: beachScene, roomItems: roomItems },
      bed: { side: { x: -2.45, z: -2.4 }, lie: { x: -4.8, y: 0.71, z: -2.78 }, pet: { x: -3.95, y: 0.73, z: -2.2 }, edge: { x: -2.45, z: -2.2 } },
      desk: { seat: { x: 3.4, z: -2.8, ry: Math.PI }, out: { x: 3.4, z: -1.7 }, pet: { x: 2.3, z: -2.5 } }
    };
  }
  function bedSlot(bed, i, n) {
    var cols = n <= 2 ? 1 : 2, rows = Math.ceil(n / cols);
    var col = i % cols, row = Math.floor(i / cols);
    var zStep = rows > 1 ? Math.min(0.75, 1.35 / (rows - 1)) : 0;
    return {
      x: bed.pet.x + (cols === 1 ? 0 : (col - 0.5) * 0.62),
      y: bed.pet.y,
      z: bed.pet.z + (row - (rows - 1) / 2) * zStep
    };
  }
  function bedEdgeSlot(bed, i, n) {
    var row = Math.floor(i / 3), inRow = Math.min(3, n - row * 3), col = (i % 3) - (inRow - 1) / 2;
    return { x: bed.edge.x + row * 0.75, z: bed.edge.z + col * 0.75 };
  }

  function controls(parent, host) {
    var look = div('position:absolute;inset:0;z-index:1;touch-action:none'); parent.appendChild(look);
    var pts = {}, drag = null, pinch = null;
    function pd() { var k = Object.keys(pts); if (k.length < 2) return 0; var p = pts[k[0]], q = pts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
    look.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      look.setPointerCapture(e.pointerId);
      if (Object.keys(pts).length >= 2) { var z = host.zoomVal(); if (z) pinch = { d: pd(), z: z }; drag = null; return; }
      var v = host.view();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, o: v.o, lo: v.lo, hi: v.hi, yaw: v.o.yaw, pitch: v.o.pitch, fpPitch: host.fpPitch || 0, t: Date.now(), moved: 0, go: false };
    });
    look.addEventListener('pointermove', function (e) {
      if (pts[e.pointerId]) { pts[e.pointerId].x = e.clientX; pts[e.pointerId].y = e.clientY; }
      if (pinch) { var d = pd(); if (d > 10) host.zoomTo(pinch.z * pinch.d / d); return; }
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.o !== host.view().o) { drag = null; return; }
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(dy));
      if (!drag.go) { if (drag.moved <= 6) return; drag.go = true; host.onOrbit(); }
      if (host.firstPerson && host.mode !== 'tank') {
        drag.o.yaw = drag.yaw - dx * 0.006;
        host.fpPitch = SH.clamp(drag.fpPitch - dy * 0.0045, -0.85, 0.85);
      } else {
        drag.o.yaw = drag.yaw - dx * 0.008;
        drag.o.pitch = SH.clamp(drag.pitch + dy * 0.004, drag.lo, drag.hi);
      }
    });
    function lu(e) {
      delete pts[e.pointerId];
      if (pinch) { if (Object.keys(pts).length < 2) pinch = null; drag = null; return; }
      if (drag && e.pointerId === drag.id) {
        var tap = e.type === 'pointerup' && drag.moved <= 6 && Date.now() - drag.t < 450;
        drag = null; if (tap) host.tap(e.clientX, e.clientY);
      }
    }
    look.addEventListener('pointerup', lu); look.addEventListener('pointercancel', lu);
    look.addEventListener('wheel', function (e) { var z = host.zoomVal(); if (z) { host.zoomTo(z * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); } }, { passive: false });

    var zone = div('position:absolute;left:0;bottom:0;width:48%;height:48%;touch-action:none;z-index:2');
    var base = div('position:absolute;left:24px;bottom:calc(30px + env(safe-area-inset-bottom));width:132px;height:132px;border-radius:50%;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.55)');
    var thumb = div('position:absolute;left:37px;top:37px;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.8)');
    base.appendChild(thumb); zone.appendChild(base); parent.appendChild(zone);
    var on = false, pid = null;
    function move(e) {
      var rc = base.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.sqrt(dx * dx + dy * dy), mx = 66, k = d > mx ? mx / d : 1; dx *= k; dy *= k;
      thumb.style.left = (37 + dx) + 'px'; thumb.style.top = (37 + dy) + 'px'; host.jx = dx / mx; host.jy = dy / mx;
    }
    zone.addEventListener('pointerdown', function (e) { on = true; pid = e.pointerId; zone.setPointerCapture(pid); move(e); e.preventDefault(); e.stopPropagation(); });
    zone.addEventListener('pointermove', function (e) { if (on && e.pointerId === pid) move(e); });
    function up(e) { if (e.pointerId !== pid) return; on = false; host.jx = 0; host.jy = 0; thumb.style.left = '37px'; thumb.style.top = '37px'; }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    host.joyZone = zone;
  }

  function normalizeVisitPet(info, idx) {
    info = info || {};
    var C = root.PetCore, allCl = { normal: true, trend: true, gold: true, xmas: true };
    if (C && C.CLOTHES) Object.keys(C.CLOTHES).forEach(function (k) { allCl[k] = true; });
    if (info.wear) allCl[info.wear] = true;
    return {
      id: info.id || ('vp_' + idx),
      name: info.name || '朋友的寵物',
      breedId: info.breedId || 'shiba',
      bcs: typeof info.bcs === 'number' ? info.bcs : 5,
      muscle: info.muscle || 0,
      happy: 85,
      wear: info.wear || '',
      items: { clothes: allCl, harness: !!info.harness },
      equip: { harness: !!info.harness }
    };
  }

  function Room(petId, visitInfo) {
    this.petId = petId; this.visit = visitInfo || null; this.visitPets = [];
    this.hostChar = null; this.hostWaveT = 0; this.meWaveT = 0;
    this.peers = {}; this.hostOnline = false; this.hostLive = null; this._hostLastWaveTs = 0;
    this.roomHostCode = ''; this.roomUnsub = null; this._presLast = 0; this._presTimer = 0; this._presHb = 0;
    this._curAct = 'idle'; this._lastSentPos = null;
    this._myWaveTs = 0; this._myWaveKind = ''; this._myWaveTo = ''; this._myPetId = ''; this._myPetTs = 0;
    this.pets = []; this.keys = {}; this.jx = 0; this.jy = 0; this.yaw = 0; this.pitch = 0.7; this.camDist = 5.2; this.tt = 0; this.state = 'load';
    this.firstPerson = false; this.fpPitch = 0;
    this.petMoveMode = 'follow';
    if (!this.visit) {
      try {
        var savedPm = root.localStorage && root.localStorage.getItem('ntuvm_room_pet_mode');
        if (savedPm === 'roam' || savedPm === 'follow') this.petMoveMode = savedPm;
      } catch (e) {}
    }
    this.mode = 'free'; this.dim = 1; this.sess = null; this.want = ''; this.statusKey = '';
    this.feed = null; this.fx = null; this.dOpen = false; this.dTab = this.visit ? 'visit' : 'feed';
    this.tk = null; this.near = null; this.isNearDesk = false; this.isNearBed = false; this.isNearWin = false; this.isNearSwitch = false; this._onBalcony = false;
    this.winOpen = false; this.winOpenK = 0; this.winAnimT = 0; this._testHour = null; this.sleepCoverK = 0;
    var st0 = (!this.visit && root.PetUI && root.PetUI.state) ? root.PetUI.state() : null;
    this.roomLight = this.visit ? normalizeRoomLight(this.visit.roomLight) : loadRoomLight(st0);
    this.decor = this.visit ? normalizeRoomDecor(this.visit.roomDecor) : loadRoomDecor(st0);
    this._decorDirty = false;
    this.hearts = []; this.tkHinted = false; this.lampOn = true; this.speakerMode = 'on'; this.partyMode = false; this.photoModal = null; this.lightModal = null; this.editModal = null;
    this.meBub = null; this.meBubT = 0; this.hostBub = null; this.hostBubT = 0;
    this.vis = this.visit ? { pets: {}, btns: {} } : loadRoomVis();
  }
  Room.prototype.S = function () { return root.PetUI.state(); };
  Room.prototype.findEntry = function (id) {
    for (var i = 0; i < this.pets.length; i++) if (this.pets[i].id === id) return this.pets[i];
    return null;
  };
  Room.prototype.targetEntry = function () {
    var e = this.findEntry(this.petId);
    if (!e && this.pets.length) { e = this.pets[0]; this.petId = e.id; }
    return e;
  };
  Room.prototype.petData = function () {
    if (this.visit) {
      if (this.mode === 'tank' && this.tk) return this.tk.t.pet;
      var ve = this.targetEntry();
      var vid = ve ? ve.id : this.petId;
      for (var i = 0; i < this.visitPets.length; i++) if (this.visitPets[i].id === vid) return this.visitPets[i];
      return this.visitPets[0] || null;
    }
    if (this.mode === 'tank' && this.tk) return root.PetCore.findPet(this.S(), this.tk.t.pet.id);
    var e = this.targetEntry();
    return root.PetCore.findPet(this.S(), e ? e.id : this.petId);
  };
  Room.prototype.toast = function (t) { if (root.PetUI) root.PetUI.toast(t); };
  var TOUCH_EVS = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
  Room.prototype.blockUi = function () {
    var self = this;
    this.cssEl = document.createElement('style');
    this.cssEl.textContent = '.left.panel,.right.panel{display:none !important}';
    document.head.appendChild(this.cssEl);
    document.body.classList.remove('show-left-panel'); document.body.classList.remove('show-right-panel');
    this.stopTouch = function (e) { if (self.el && e.target && self.el.contains(e.target)) e.stopPropagation(); };
    TOUCH_EVS.forEach(function (n) { window.addEventListener(n, self.stopTouch, true); });
  };
  Room.prototype.unblockUi = function () {
    var self = this;
    if (this.cssEl) { this.cssEl.remove(); this.cssEl = null; }
    if (this.stopTouch) { TOUCH_EVS.forEach(function (n) { window.removeEventListener(n, self.stopTouch, true); }); this.stopTouch = null; }
    document.body.classList.remove('show-left-panel'); document.body.classList.remove('show-right-panel');
  };
  Room.prototype.open = function () {
    var self = this, el = div('position:fixed;inset:0;z-index:10001;background:#f1dfc4;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden');
    el.id = 'petRoomRoot';
    this.ld = div('position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#6b4a2a;font-size:16px;font-weight:600', this.visit ? '拜訪 ' + (this.visit.name || '朋友') + ' 的房間…' : '走進房間…');
    el.appendChild(this.ld); this.el = el; document.body.appendChild(el);
    this.blockUi();
    this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.kd = function (e) {
      if (self.quizActive || self.minimized || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
      var k = e.key ? e.key.toLowerCase() : '';
      self.keys[k] = true;
      if (k === 'v' && self.state === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) self.toggleFirstPerson();
    };
    this.ku = function (e) { self.keys[e.key.toLowerCase()] = false; };
    this.onBlur = function () { self.keys = {}; };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku); window.addEventListener('blur', this.onBlur);
    root.Pet3D.loadThree().then(function () {
      if (self.state === 'closed') return;
      I = root.Pet3D._i(); T = I.T; AV = root.PetAvatar; self.build();
    }, function () { self.ld.textContent = '3D 載入失敗，請連線後再試'; setTimeout(function () { self.close(); }, 1800); });
  };
  Room.prototype.build = function () {
    var self = this, C = root.PetCore, S = this.S(), o = S.owner;
    var allPets = this.visit ? (this.visit.pets || []).map(normalizeVisitPet) : (S.pets || []);
    this.visitPets = this.visit ? allPets : [];
    if (!this.visit) {
      var p = this.petData() || (S.pets && S.pets[0]);
      if (!p) { this.close(); return; }
    }
    var st = root.Pet3D.stage && root.Pet3D.stage(); if (st) st.setActive(false);
    this.ld.remove();
    this.ren = new T.WebGLRenderer({ antialias: true }); this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    this.el.appendChild(this.ren.domElement);
    this.scene = new T.Scene(); this.scene.background = new T.Color('#f1dfc4');
    this.cam = new T.PerspectiveCamera(50, 1.6, 0.1, 220);
    if (I && I.initSceneRendering) {
      this._renderCtx = I.initSceneRendering(this.ren, this.scene, { preset: 'indoor', envMode: 'indoor' });
      this.hemi = this._renderCtx.hemi;
      this.sun = this._renderCtx.key;
      this.rim = this._renderCtx.rim;
    } else {
      this.hemi = new T.HemisphereLight(0xffffff, 0xd9c2a0, 1.15); this.scene.add(this.hemi);
      this.sun = new T.DirectionalLight(0xffffff, 1.3); this.sun.position.set(4, 9, 6); this.scene.add(this.sun);
    }
    var land = allPets.filter(function (x) { return C.spOf(x) !== 'fish'; });
    this.world = buildRoom(allPets.filter(function (x) { return C.spOf(x) === 'fish'; }), land);
    if (I && I.enableShadows) {
      I.enableShadows(this.world.group, { cast: true, receive: true });
      if (this.world.floor) this.world.floor.castShadow = false;
    }
    this.scene.add(this.world.group);
    this.applyRoomLight();
    this.applyRoomDecor();
    this.updateWindowVista();
    if (this.visit) {
      if (this.visit.roomPhoto) {
        this.applyFramePhoto(this.visit.roomPhoto);
      } else if (this.world.frame && this.world.frame.userData && this.world.frame.userData.photoMesh) {
        var ft = makeFrameTex((this.visit.name || '朋友') + ' 的相框', null);
        if (ft && this.world.frame.userData.photoMesh.material) {
          this.world.frame.userData.photoMesh.material.map = ft;
          this.world.frame.userData.photoMesh.material.needsUpdate = true;
        }
      }
    } else {
      if (S.roomPhoto) this.applyFramePhoto(S.roomPhoto);
      this.syncStickyBoard();
    }

    this.roomHostCode = this.visit ? (this.visit.code || '') : ((o && o.friendCode) || '');
    this.me = { root: AV.build(o.look), A: AV.newAnim() };
    if (I && I.enableShadows) I.enableShadows(this.me.root, { cast: true, receive: true });
    this.me.root.position.set(0, 0, 2.6); this.me.root.rotation.y = Math.PI;
    var lb = AV.label(o.name || '玩家', { bg: 'rgba(232,131,58,.9)' }); lb.position.y = 1.95; this.me.root.add(lb);
    var myGoldTitle = (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '';
    if (myGoldTitle && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
      root.PetLeaderboard.syncGoldSprite(this.me.root, myGoldTitle, 2.30);
    }
    this.onLbTitle = function (ev) {
      var t = (ev && ev.detail && typeof ev.detail.title === 'string') ? ev.detail.title : ((root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '');
      if (self.me && self.me.root && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        root.PetLeaderboard.syncGoldSprite(self.me.root, t, 2.30);
      }
      self.pushRoomPresence(true);
    };
    window.addEventListener('petleaderboard:title', this.onLbTitle);
    this.me.shadow = shadow(0.42, 0.22); this.me.root.add(this.me.shadow); this.scene.add(this.me.root);
    if (this.visit) {
      this.hostChar = { root: AV.build(this.visit.look || null), A: AV.newAnim() };
      if (I && I.enableShadows) I.enableShadows(this.hostChar.root, { cast: true, receive: true });
      this.hostChar.root.position.set(0.4, 0, -0.7); this.hostChar.root.rotation.y = 0;
      var hlb = AV.label((this.visit.name || '朋友') + '（屋主）', { bg: 'rgba(141,107,209,.92)' }); hlb.position.y = 1.95; this.hostChar.root.add(hlb);
      this.hostChar.label = hlb;
      if (this.visit.goldTitle && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        root.PetLeaderboard.syncGoldSprite(this.hostChar.root, this.visit.goldTitle, 2.30);
      }
      this.hostChar.shadow = shadow(0.42, 0.22); this.hostChar.root.add(this.hostChar.shadow); this.scene.add(this.hostChar.root);
    }
    var baseX = this.visit ? 0.4 : 0, baseZ = this.visit ? -0.7 : 2.6;
    this.pets = land.map(function (lp, i) {
      var g = I.buildPet(lp, 0.9), U = g.userData || {}, sc = U.scale || 1;
      if (I && I.enableShadows) I.enableShadows(g, { cast: true, receive: true });
      var sh = shadow(0.5, 0.2); sh.scale.set(1 / sc, 1.4 / sc, 1); g.add(sh);
      var plb = AV.label(lp.name, { h: 0.18 });
      var ly = (U.upperBase || 0.45) + (U.headBase || 0.25) + (U.hr || 0.2) + 0.35 / sc;
      plb.position.set(0, ly, 0);
      if (plb.scale) plb.scale.set(plb.scale.x / sc, plb.scale.y / sc, 1);
      g.add(plb);
      var ring = Math.floor(i / 4), inRing = Math.min(4, land.length - ring * 4), slot = (i % 4) - (inRing - 1) / 2;
      var ang = (self.visit ? 0 : -0.7) + slot * 0.65, dist = 1.2 + ring * 0.85;
      g.position.set(baseX + Math.sin(ang) * dist, 0, baseZ + Math.cos(ang) * dist);
      self.collide(g.position, 0.2 + sc * 0.2);
      self.scene.add(g);
      return { id: lp.id, name: lp.name, g: g, ps: { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 + (i % 5) * 0.7 }, shadow: sh, label: plb, bedState: 'floor', groundY: 0, jump: null };
    });
    if (!this.findEntry(this.petId) && this.pets.length) this.petId = this.pets[0].id;
    this.camPos = new T.Vector3(0, 5, 8); this.lookAt = new T.Vector3(0, 1, 2.6);
    this.updateWallCutaway();
    this.hud(); this.resize();
    this.startRoomPresence();
    this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);
    this.state = 'play'; this.last = 0;
    this.onFrame = function (ts) { self.frame(ts); }; this.raf = requestAnimationFrame(this.onFrame);
  };
  Room.prototype.resize = function () {
    if (!this.ren) return; var w = window.innerWidth, h = window.innerHeight;
    this.ren.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? 64 : 50; this.cam.updateProjectionMatrix();
  };
  Room.prototype.hud = function () {
    var self = this;
    var top = div('position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));padding:8px 8px 8px 14px;display:flex;align-items:center;gap:10px;background:rgba(30,26,22,.55);border-radius:18px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);z-index:3');
    this.titleEl = div('flex:1;min-width:0;font-weight:800;font-size:16px', this.visit ? (this.visit.name || '朋友') + ' 的房間（拜訪中）' : '我的房間');
    top.appendChild(this.titleEl);
    this.coinEl = div('font-weight:700;font-size:14px;background:rgba(255,255,255,.16);padding:6px 10px;border-radius:999px' + (this.visit ? ';display:none' : ';cursor:pointer'));
    if (!this.visit) {
      this.coinEl.title = '點此答題賺金幣';
      this.coinEl.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      this.coinEl.addEventListener('click', function (e) { e.stopPropagation(); self.earnCoins(); });
    }
    top.appendChild(this.coinEl);
    if (!this.visit) {
      this.earnBtn = SH.mkBtn('賺金幣', 'background:#e8833a;padding:8px 11px;font-size:13px;box-shadow:none', function () { self.earnCoins(); });
      if (this.earnBtn.setAttribute) this.earnBtn.setAttribute('data-room-earn', '1');
      top.appendChild(this.earnBtn);
    }
    this.partyBtn = SH.mkBtn('Party', 'background:linear-gradient(135deg,#ff2a85,#8d6bd1,#00b8ff);padding:8px 12px;box-shadow:none', function () { self.togglePartyMode(); });
    if (this.partyBtn.setAttribute) this.partyBtn.setAttribute('data-room-party', '1');
    top.appendChild(this.partyBtn);
    top.appendChild(SH.mkBtn('離開', 'background:rgba(255,255,255,.18);padding:8px 14px;box-shadow:none', function () { self.close(); }));
    this.el.appendChild(top);
    var tip = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 66px);font-size:13px;padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;z-index:3;';
    var hintTxt = this.visit ? '點擊屋主或寵物互動・拖曳畫面轉視角' : (('ontouchstart' in window) ? '左下搖桿移動，右邊滑動轉視角' : 'WASD 移動，拖曳畫面轉視角');
    this.hint = div(tip + 'background:rgba(30,26,22,.55)', hintTxt);
    this.el.appendChild(this.hint);
    this.statusEl = div(tip + 'display:none;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums'); this.el.appendChild(this.statusEl);
    controls(this.el, this);
    this.side = div('position:absolute;right:14px;bottom:calc(30px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:flex-end;z-index:3');
    this.sleepBtn = SH.mkBtn('睡覺', 'background:#5a6fb8;min-width:96px', function () { self.toggleSleep(); });
    this.studyBtn = SH.mkBtn('讀書', 'background:#3f8f63;min-width:96px', function () { self.pickDesk('study'); });
    this.phoneBtn = SH.mkBtn('玩手機', 'background:#8d6bd1;min-width:96px', function () { self.pickDesk('phone'); });
    this.pauseBtn = SH.mkBtn('暫停', 'background:#d9822b;min-width:96px', function () { self.togglePause(); });
    this.notesBtn = SH.mkBtn('便利貼', 'background:#d49b24;min-width:96px', function () { self.openNotesModal(); });
    this.statsBtn = SH.mkBtn('讀書分析', 'background:#2e7d5b;min-width:96px', function () { self.openStudyStats(); });
    this.examBtn = SH.mkBtn('歷屆考題', 'background:#2b7cd3;min-width:96px', function () { self.enterExamMode(); });
    if (this.examBtn.setAttribute) this.examBtn.setAttribute('data-study-exam-btn', '1');
    this.endBtn = SH.mkBtn('結束', 'background:#c0392b;min-width:96px', function () { self.endSession(); });
    this.greetBtn = SH.mkBtn('打招呼', 'background:#f07aa0;min-width:96px', function () {
      if (self.visit) self.greetHost('hi');
      else { var pr = self.primaryPeer(); if (pr) self.greetPeer(pr, 'hi'); }
    });
    this.byeBtn = SH.mkBtn('說掰掰', 'background:#f09c5a;min-width:96px', function () {
      if (self.visit) self.greetHost('bye');
      else { var pr = self.primaryPeer(); if (pr) self.greetPeer(pr, 'bye'); }
    });
    if (this.byeBtn.setAttribute) this.byeBtn.setAttribute('data-room-bye-btn', '1');
    this.chatBtn = SH.mkBtn('聊天', 'background:#4aa3df;min-width:96px', function () {
      if (!root.PetSocial || !root.PetSocial.openChat) return;
      if (self.visit) root.PetSocial.openChat(self.visit.code, self.visit.name);
      else { var pr = self.primaryPeer(); if (pr) root.PetSocial.openChat(pr.code, pr.name); }
    });
    this.balconyBtn = SH.mkBtn('去陽台', 'background:#1fa2b8;min-width:96px', function () { self.toggleBalcony(); });
    if (this.balconyBtn.setAttribute) this.balconyBtn.setAttribute('data-balcony-btn', '1');
    this.tankBtn = SH.mkBtn('看魚缸', 'background:#2e8bb0;min-width:96px', function () { var t = self.nearestTank(); if (t) self.enterTank(t); });
    this.winBtn = SH.mkBtn('開窗', 'background:#2d9cdb;min-width:96px', function () { self.toggleWindow(); });
    this.lightBtn = SH.mkBtn('電燈', 'background:#e5a93c;min-width:96px', function () { self.openLightModal(); });
    this.backBtn = SH.mkBtn('返回', 'background:#6b6258;min-width:96px', function () { self.exitTank(); });
    [this.balconyBtn, this.tankBtn, this.winBtn, this.lightBtn, this.backBtn, this.greetBtn, this.byeBtn, this.chatBtn, this.notesBtn, this.statsBtn, this.sleepBtn, this.studyBtn, this.phoneBtn, this.examBtn, this.pauseBtn, this.endBtn].forEach(function (b) { self.side.appendChild(b); });
    this.el.appendChild(this.side);
    this.viewBar = div('position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 108px);display:none;gap:6px;z-index:3;white-space:nowrap');
    this.viewBtns = {};
    ['front', 'side', 'top'].forEach(function (k) {
      var b = SH.mkBtn(VIEWS[k].name, 'background:rgba(30,26,22,.6);padding:8px 14px;box-shadow:none', function () { self.setView(k); });
      self.viewBtns[k] = b; self.viewBar.appendChild(b);
    });
    this.nextBtn = SH.mkBtn('換一缸', 'background:rgba(30,26,22,.6);padding:8px 14px;box-shadow:none', function () { self.nextTank(); });
    this.viewBar.appendChild(this.nextBtn); this.el.appendChild(this.viewBar);
    var zbar = div('position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 112px);display:flex;flex-direction:column;gap:6px;z-index:3');
    zbar.appendChild(SH.mkBtn('＋', 'width:38px;height:38px;padding:0;border-radius:12px;background:rgba(30,26,22,.58);font-size:18px;box-shadow:none', function () { var z = self.zoomVal(); if (z) self.zoomTo(z * 0.85); }));
    zbar.appendChild(SH.mkBtn('－', 'width:38px;height:38px;padding:0;border-radius:12px;background:rgba(30,26,22,.58);font-size:18px;box-shadow:none', function () { var z = self.zoomVal(); if (z) self.zoomTo(z * 1.18); }));
    this.zoomBar = zbar;
    this.el.appendChild(zbar);
    this.camModeBtn = SH.mkBtn('第一人稱', 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);z-index:3;padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)', function () { self.toggleFirstPerson(); });
    this.camModeBtn.title = '切換第一人稱 / 第三人稱視角 (V)';
    if (this.camModeBtn.setAttribute) { this.camModeBtn.setAttribute('data-cam-mode-btn', '1'); this.camModeBtn.setAttribute('data-cam-mode', '3p'); }
    this.el.appendChild(this.camModeBtn);
    if (!this.visit) {
      this.petModeBtn = SH.mkBtn('🐾 跟隨主人', 'position:absolute;right:12px;top:calc(max(10px,env(safe-area-inset-top)) + 112px);z-index:3;padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(232,131,58,.9);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)', function () { self.togglePetMoveMode(); });
      this.petModeBtn.title = '切換房間動物自由活動 / 跟隨主人';
      if (this.petModeBtn.setAttribute) this.petModeBtn.setAttribute('data-pet-move-btn', '1');
      this.el.appendChild(this.petModeBtn);
      this.syncPetModeBtn();
    }
    this.buildDrawer();
    this.applyVis(); this.updCoins();
  };
  Room.prototype.updCoins = function () { if (this.coinEl && !this.visit) this.coinEl.textContent = this.S().coins + ' 金幣'; };
  Room.prototype.earnCoins = function () {
    if (this.visit) return false;
    var self = this;
    this.keys = {};
    this.jx = 0; this.jy = 0;
    this.toggleDrawer(false);
    if (root.PetUI && typeof root.PetUI.goQuiz === 'function') {
      this.quizActive = true;
      return root.PetUI.goQuiz({
        fromRoom: true,
        onClose: function () {
          self.quizActive = false;
          self.updCoins();
        }
      });
    }
    var direct = typeof root.openRandomQuizPrepOverlay === 'function' ? root.openRandomQuizPrepOverlay : null;
    if (direct) { direct(); return true; }
    var b = document.getElementById && document.getElementById('btnRandomQuiz');
    if (b && b.click) { b.click(); return true; }
    this.toast('請點選「隨機測驗」來賺金幣');
    return false;
  };

  /* ---------- 右側抽屜：餵食／玩具／技能 ---------- */
  Room.prototype.buildDrawer = function () {
    var self = this;
    if (!this.visit) {
      this.editHandle = SH.mkBtn('編輯', 'position:absolute;right:0;top:calc(50% - 56px);transform:translateY(-50%);z-index:4;border-radius:14px 0 0 14px;padding:12px 8px;background:rgba(232,131,58,.88);box-shadow:none;font-size:14px', function () { self.openRoomEditor(); });
      if (this.editHandle.setAttribute) this.editHandle.setAttribute('data-room-edit', '1');
      this.el.appendChild(this.editHandle);
    }
    this.dHandle = SH.mkBtn('抽屜', 'position:absolute;right:0;top:50%;transform:translateY(-50%);z-index:4;border-radius:14px 0 0 14px;padding:14px 8px;background:rgba(30,26,22,.65);box-shadow:none;font-size:14px', function () { self.toggleDrawer(true); });
    this.el.appendChild(this.dHandle);
    var pn = div('position:absolute;right:0;top:calc(max(10px,env(safe-area-inset-top)) + 66px);bottom:calc(14px + env(safe-area-inset-bottom));width:min(300px,78vw);background:rgba(255,255,255,.97);color:#2b2620;border-radius:18px 0 0 18px;padding:10px;z-index:5;display:flex;flex-direction:column;box-shadow:-6px 0 24px rgba(0,0,0,.28);transform:translateX(110%);transition:transform .22s ease;pointer-events:none');
    pn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var tabs = div('display:flex;gap:6px;align-items:center;margin-bottom:8px');
    this.dTabBtns = {};
    var tabDefs = this.visit ? [['visit', '互動'], ['show', '顯示']] : [['feed', '餵食'], ['toy', '玩具'], ['skill', '技能'], ['show', '顯示']];
    tabDefs.forEach(function (t) {
      var b = document.createElement('button'); b.textContent = t[1];
      b.style.cssText = 'flex:1;border:0;border-radius:10px;padding:8px 4px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit';
      b.addEventListener('click', function (e) { e.stopPropagation(); self.dTab = t[0]; self.renderDrawer(); });
      self.dTabBtns[t[0]] = b; tabs.appendChild(b);
    });
    var cl = document.createElement('button'); cl.textContent = '✕';
    cl.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:8px 10px;font-size:14px;font-weight:700;cursor:pointer';
    cl.addEventListener('click', function (e) { e.stopPropagation(); self.toggleDrawer(false); });
    tabs.appendChild(cl);
    this.dBody = div('flex:1;overflow:auto;-webkit-overflow-scrolling:touch');
    pn.appendChild(tabs); pn.appendChild(this.dBody);
    this.dPanel = pn; this.el.appendChild(pn);
  };
  Room.prototype.toggleDrawer = function (on) {
    this.dOpen = on == null ? !this.dOpen : !!on;
    this.dPanel.style.transform = this.dOpen ? 'translateX(0)' : 'translateX(110%)';
    this.dPanel.style.pointerEvents = this.dOpen ? 'auto' : 'none';
    this.dHandle.style.display = this.dOpen ? 'none' : '';
    if (this.editHandle) this.editHandle.style.display = this.dOpen ? 'none' : '';
    if (this.dOpen) this.renderDrawer();
  };
  Room.prototype.go = function (fn) {
    var self = this;
    return function () { self.toggleDrawer(false); fn(); };
  };
  Room.prototype.renderDrawer = function () {
    if (!this.dOpen || !this.dBody) return;
    var self = this, C = root.PetCore, body = this.dBody, k;
    while (body.firstChild) body.removeChild(body.firstChild);
    if (this.visit) {
      if (this.mode === 'tank') this.dTab = 'visit';
      for (k in this.dTabBtns) {
        this.dTabBtns[k].style.display = this.mode === 'tank' && k !== 'visit' ? 'none' : '';
        var von = k === this.dTab;
        this.dTabBtns[k].style.background = von ? '#2b2620' : '#f1ebe3';
        this.dTabBtns[k].style.color = von ? '#fff' : '#2b2620';
      }
      if (this.dTab === 'show') { this.drawShow(C, body); return; }
      this.drawVisit(body);
      return;
    }
    if (this.mode === 'tank') this.dTab = 'feed';
    for (k in this.dTabBtns) {
      this.dTabBtns[k].style.display = this.mode === 'tank' && k !== 'feed' ? 'none' : '';
      var on = k === this.dTab;
      this.dTabBtns[k].style.background = on ? '#2b2620' : '#f1ebe3';
      this.dTabBtns[k].style.color = on ? '#fff' : '#2b2620';
    }
    if (this.dTab === 'show') { this.drawShow(C, body); return; }
    if (this.mode !== 'tank') {
      if (!this.pets.length) {
        body.appendChild(div('color:#8a7f72;font-size:13px;padding:8px 4px', '房間裡沒有陸生寵物，請走近魚缸點「看魚缸」互動'));
        return;
      }
      this.drawPicker(C, body);
    }
    var p = this.petData();
    if (!p) return;
    if (this.dTab === 'feed') this.drawFeed(p, C, body);
    else if (this.dTab === 'toy') this.drawToy(p, C, body);
    else this.drawSkill(p, C, body);
  };
  Room.prototype.drawVisit = function (body) {
    var self = this, hn = (this.visit && this.visit.name) || '朋友';
    body.appendChild(head('拜訪 ' + hn + ' 的房間'));
    var hg = grid();
    hg.appendChild(dbtn('向屋主打招呼', hn, self.go(function () { self.greetHost('hi'); }), '#f07aa0'));
    hg.appendChild(dbtn('揮手說掰掰', hn, self.go(function () { self.greetHost('bye'); }), '#f09c5a'));
    if (root.PetSocial && root.PetSocial.openChat && self.visit) {
      hg.appendChild(dbtn('跟朋友聊天', '開啟私訊', self.go(function () { root.PetSocial.openChat(self.visit.code, self.visit.name); }), '#4aa3df'));
    }
    body.appendChild(hg);
    if (this.mode === 'tank' && this.tk) {
      body.appendChild(head(this.tk.t.pet.name + ' 的魚缸'));
      var tg = grid();
      tg.appendChild(dbtn('逗逗 ' + this.tk.t.pet.name, '游過來看你', self.go(function () { self.poke(self.tk.t); }), '#2e8bb0'));
      tg.appendChild(dbtn('離開魚缸', '回到房間', self.go(function () { self.exitTank(); }), '#6b6258'));
      body.appendChild(tg);
      return;
    }
    if (this.pets.length) {
      body.appendChild(div('font-weight:800;font-size:14px;color:#2b2620;margin:10px 2px 6px', '朋友的寵物（' + this.pets.length + '）'));
      var pg = grid();
      this.pets.forEach(function (e) {
        var b = dbtn('摸摸 ' + (e.name || '寵物'), '互動', self.go(function () { self.petFriend(e); }), '#e8833a', e.hidden);
        if (b.setAttribute) b.setAttribute('data-visit-pet', e.id);
        pg.appendChild(b);
      });
      body.appendChild(pg);
    }
    if (this.world && this.world.tanks && this.world.tanks.length) {
      body.appendChild(div('font-weight:800;font-size:14px;color:#2b2620;margin:10px 2px 6px', '朋友的魚缸（' + this.world.tanks.length + '）'));
      var fg = grid();
      this.world.tanks.forEach(function (t) {
        var b = dbtn('看 ' + t.pet.name, '觀賞魚缸', self.go(function () { self.enterTank(t); }), '#2e8bb0', t.hidden);
        if (b.setAttribute) b.setAttribute('data-visit-fish', t.pet.id);
        fg.appendChild(b);
      });
      body.appendChild(fg);
    }
    if (!this.pets.length && (!this.world || !this.world.tanks || !this.world.tanks.length)) {
      body.appendChild(div('color:#8a7f72;font-size:13px;padding:10px 4px', '朋友目前還沒有領養寵物，跟屋主打個招呼吧！'));
    }
  };
  Room.prototype.isBtnShown = function (k) { return !(this.vis && this.vis.btns && this.vis.btns[k] === false); };
  Room.prototype.isPetShown = function (id) { return !(this.vis && this.vis.pets && this.vis.pets[id] === false); };
  Room.prototype.setBtnVis = function (k, on) {
    if (!this.vis) this.vis = { pets: {}, btns: {} };
    if (on) delete this.vis.btns[k]; else this.vis.btns[k] = false;
    if (!this.visit) saveRoomVis(this.vis);
    this.applyVis();
  };
  Room.prototype.setPetVis = function (id, on) {
    if (!this.vis) this.vis = { pets: {}, btns: {} };
    if (on) delete this.vis.pets[id]; else this.vis.pets[id] = false;
    if (!this.visit) saveRoomVis(this.vis);
    this.applyVis();
  };
  Room.prototype.applyVis = function () {
    var self = this;
    this.pets.forEach(function (e) {
      var on = self.isPetShown(e.id);
      e.hidden = !on;
      if (self.mode !== 'tank') e.g.visible = on;
    });
    if (this.world && this.world.tanks) {
      this.world.tanks.forEach(function (t) {
        var on = self.isPetShown(t.pet.id);
        t.hidden = !on;
        if (self.mode !== 'tank') t.tb.visible = on;
      });
    }
    if (this.zoomBar) this.zoomBar.style.display = this.isBtnShown('zoom') ? 'flex' : 'none';
    if (this.joyZone) this.joyZone.style.display = this.isBtnShown('joy') ? '' : 'none';
    this.syncBtns();
  };
  Room.prototype.drawShow = function (C, body) {
    var self = this, S = this.S();
    function secHead(title, onAll) {
      var r = div('display:flex;align-items:center;justify-content:space-between;margin:6px 2px 6px');
      r.appendChild(div('font-weight:800;font-size:14px;color:#2b2620', title));
      var ab = document.createElement('button'); ab.textContent = '全部顯示';
      ab.style.cssText = 'border:0;background:#f1ebe3;color:#7a6f64;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit';
      ab.addEventListener('click', function (e) { e.stopPropagation(); onAll(); self.renderDrawer(); });
      r.appendChild(ab);
      body.appendChild(r);
    }
    var allPets = this.pets.map(function (e) {
      var nm = e.name || (C.findPet(S, e.id) && C.findPet(S, e.id).name);
      return nm ? { id: e.id, name: nm, fish: false } : null;
    }).filter(Boolean);
    if (this.world && this.world.tanks) {
      this.world.tanks.forEach(function (t) { allPets.push({ id: t.pet.id, name: t.pet.name + '（魚缸）', fish: true }); });
    }
    if (allPets.length) {
      secHead('寵物顯示', function () {
        self.vis.pets = {}; if (!self.visit) saveRoomVis(self.vis); self.applyVis();
      });
      var pg = grid();
      allPets.forEach(function (it) {
        var on = self.isPetShown(it.id);
        var b = dbtn(it.name, on ? '顯示中' : '已隱藏', function () {
          self.setPetVis(it.id, !on);
          self.renderDrawer();
        }, on ? '#3f8f63' : '#9a9186', !on);
        if (b.setAttribute) b.setAttribute('data-vis-pet', it.id);
        pg.appendChild(b);
      });
      body.appendChild(pg);
    }
    secHead('房間按鈕顯示', function () {
      self.vis.btns = {}; if (!self.visit) saveRoomVis(self.vis); self.applyVis();
    });
    var bg = grid();
    var btnDefs = this.visit ? [['zoom', '縮放按鈕'], ['joy', '左下搖桿']] : ROOM_BTNS;
    btnDefs.forEach(function (pair) {
      var k = pair[0], label = pair[1], on = self.isBtnShown(k);
      var b = dbtn(label, on ? '顯示中' : '已隱藏', function () {
        self.setBtnVis(k, !on);
        self.renderDrawer();
      }, on ? '#2e78b7' : '#9a9186', !on);
      if (b.setAttribute) b.setAttribute('data-vis-btn', k);
      bg.appendChild(b);
    });
    body.appendChild(bg);
  };
  Room.prototype.drawPicker = function (C, body) {
    var self = this, S = this.S(), wrap = div('margin:2px 2px 10px;padding-bottom:8px;border-bottom:1px solid #ece4da');
    wrap.appendChild(div('font-size:12px;font-weight:700;color:#7a6f64;margin:0 2px 6px', '互動對象'));
    var row = div('display:flex;flex-wrap:wrap;gap:6px');
    this.pets.forEach(function (e) {
      var pd = C.findPet(S, e.id);
      if (!pd) return;
      var active = e.id === self.petId;
      var b = document.createElement('button');
      b.textContent = pd.name;
      if (b.setAttribute) b.setAttribute('data-pet-id', e.id);
      b.style.cssText = 'border:0;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;background:' + (active ? '#e8833a' : '#f1ebe3') + ';color:' + (active ? '#fff' : '#2b2620');
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (self.petId === e.id) return;
        self.petId = e.id;
        self.renderDrawer();
      });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    body.appendChild(wrap);
  };
  function head(text) { return div('font-weight:800;font-size:15px;margin:2px 4px 8px', text); }
  function grid() { return div('display:grid;grid-template-columns:1fr 1fr;gap:6px'); }
  Room.prototype.drawFeed = function (p, C, body) {
    var self = this, g = grid(), pid = p.id;
    body.appendChild(head('餵 ' + p.name + '（今天 ' + p.meals + ' 餐，零食 ' + p.snacks + ' 個）'));
    C.MEALS.forEach(function (x) {
      g.appendChild(dbtn(x.name, x.price + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.feed(self.S(), pid, x.id, Date.now()), 'kibble', null, pid); })));
    });
    g.appendChild(dbtn(C.food(p).canned, C.CFG.cannedPrice + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.feed(self.S(), pid, 'canned', Date.now()), 'canned', null, pid); }), '#c48a2c'));
    C.snackList(p).forEach(function (x) {
      g.appendChild(dbtn(x.name, C.CFG.snackPrice + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.snack(self.S(), pid, Date.now(), x.id), 'snack', x.id, pid); })));
    });
    body.appendChild(g);
  };
  Room.prototype.drawToy = function (p, C, body) {
    var self = this, g = grid(), n = 0, pid = p.id;
    body.appendChild(head(p.name + ' 的玩具'));
    Object.keys(C.TOYS).forEach(function (k) {
      var it = C.TOYS[k];
      if (it.sp.indexOf(C.spOf(p)) < 0) return;
      n++;
      var owned = p.items && p.items[k], done = p.daily && p.daily[k], gain = k === 'toy' ? C.CFG.toyGain : C.CFG.scratchGain;
      if (!owned) { g.appendChild(dbtn(it.name, '未購買（商店）', function () { self.toast('先到商店買 ' + it.name); }, '#9a9186', true)); return; }
      g.appendChild(dbtn(it.name, done ? '今天玩過了' : '+' + gain + ' 開心', self.go(function () {
        if (!self.canAct()) return;
        var r = C.useToy(self.S(), pid, k, Date.now());
        self.afterAct(r, 'jump', pid);
      }), '#2e78b7', done));
    });
    if (!n) body.appendChild(div('color:#8a7f72;font-size:13px;padding:6px', '這隻寵物沒有適合的玩具'));
    else body.appendChild(g);
  };
  Room.prototype.drawSkill = function (p, C, body) {
    var self = this, g = grid(), n = 0, tr = p.tricks || {}, pid = p.id;
    body.appendChild(head(p.name + ' 的技能'));
    ['shake', 'down', 'spin', 'grin', 'nails'].forEach(function (k) {
      if (!C.trickOk(p, k)) return;
      n++;
      if (!tr[k]) { g.appendChild(dbtn(k === 'nails' ? '剪指甲' : C.TRICKS[k].name, '未學會（商店）', function () { self.toast('先到商店學技能'); }, '#9a9186', true)); return; }
      if (k === 'nails') {
        g.appendChild(dbtn('剪指甲', C.nailDue(p, Date.now()) ? '該剪了' : '還不用', self.go(function () {
          if (!self.canAct()) return;
          self.afterAct(C.trimNails(self.S(), pid, Date.now()), 'jump', pid);
        }), '#8a4bb8'));
        return;
      }
      g.appendChild(dbtn(C.TRICKS[k].name, p.tricksToday >= C.CFG.trickMax ? '今天練夠了' : '+' + C.CFG.trickGain + ' 開心', self.go(function () {
        if (!self.canAct()) return;
        self.afterAct(C.perform(self.S(), pid, k, Date.now()), k === 'spin' ? 'spin' : k === 'down' ? 'down' : 'jump', pid);
      }), '#8a4bb8'));
    });
    if (!n) body.appendChild(div('color:#8a7f72;font-size:13px;padding:6px', '這隻寵物沒有技能可練'));
    else body.appendChild(g);
  };
  Room.prototype.canAct = function () {
    if (this.mode !== 'free' && this.mode !== 'tank') { this.toast(this.mode === 'desk' || this.mode === 'toDesk' ? '先離開書桌再操作' : '先起床再操作'); return false; }
    if (this.pets.some(function (e) { return e.bedState && e.bedState !== 'floor'; })) { this.toast('等牠跳回地板再試'); return false; }
    if (this.feed || this.fx) { this.toast('等牠忙完再試'); return false; }
    return true;
  };
  Room.prototype.afterAct = function (r, kind, petId) {
    this.toast(r.msg);
    if (!r.ok) return;
    root.PetStore.save(this.S()); this.updCoins();
    var target = this.findEntry(petId || this.petId);
    if (target) this.fx = { target: target, kind: kind, t: kind === 'down' ? 2.5 : kind === 'spin' ? 1.6 : 1.3 };
    this.renderDrawer();
  };
  Room.prototype.pickFeedAngle = function (target, reach) {
    var pet = target.g, px = pet.position.x, pz = pet.position.z;
    var baseAng = pet.rotation.y || 0;
    // 計算其他寵物與主人的質心方向，優先把食物碗擺在遠離其他寵物的一側
    var cx = 0, cz = 0, cnt = 0, i;
    for (i = 0; i < this.pets.length; i++) {
      var e = this.pets[i];
      if (e === target || e.hidden || !e.g) continue;
      cx += e.g.position.x; cz += e.g.position.z; cnt++;
    }
    if (this.me && this.me.root && cnt > 0) {
      cx += this.me.root.position.x * 0.6; cz += this.me.root.position.z * 0.6; cnt += 0.6;
    }
    var awayAng = cnt > 0 ? Math.atan2(px - cx / cnt, pz - cz / cnt) : baseAng;
    var cands = [awayAng, awayAng + 0.55, awayAng - 0.55, awayAng + 1.1, awayAng - 1.1, baseAng, baseAng + Math.PI / 2, baseAng - Math.PI / 2, baseAng + Math.PI];
    var bestAng = baseAng, bestScore = -1e9, boxes = (this.world && this.world.boxes) || [];
    for (var ci = 0; ci < cands.length; ci++) {
      var a = cands[ci];
      var bx = px + Math.sin(a) * reach, bz = pz + Math.cos(a) * reach;
      var inWall = Math.abs(bx) <= HW - 0.55 && Math.abs(bz) <= HD - 0.55;
      var hitBox = false;
      for (var bi = 0; bi < boxes.length; bi++) {
        var b = boxes[bi];
        if (bx > b.x0 - 0.32 && bx < b.x1 + 0.32 && bz > b.z0 - 0.32 && bz < b.z1 + 0.32) { hitBox = true; break; }
      }
      var minOther = 10;
      for (i = 0; i < this.pets.length; i++) {
        var oe = this.pets[i];
        if (oe === target || oe.hidden || !oe.g) continue;
        var od = Math.hypot(bx - oe.g.position.x, bz - oe.g.position.z);
        if (od < minOther) minOther = od;
      }
      if (this.me && this.me.root) {
        var pd = Math.hypot(bx - this.me.root.position.x, bz - this.me.root.position.z);
        minOther = Math.min(minOther, pd + 0.25);
      }
      var score = (inWall ? 4 : -6) + (hitBox ? -5 : 2) + Math.min(minOther, 3.0) * 2.2 - Math.abs(SH.angDiff(a, awayAng)) * 0.15;
      if (score > bestScore) { bestScore = score; bestAng = a; }
    }
    return bestAng;
  };
  Room.prototype.doFeed = function (r, kind, snackId, petId) {
    var C = root.PetCore;
    if (!r || !r.ok) { if (r && r.msg) this.toast(r.msg); return; }
    root.PetStore.save(this.S()); this.updCoins();
    var p = C.findPet(this.S(), petId || (this.petData() && this.petData().id));
    if (!p) { this.toast(r.msg); return; }
    var msg = r.msg || '';
    if (p.name && msg.indexOf(p.name) < 0) msg = p.name + ' ' + msg;
    this.toast(msg);
    var st = C.feedStyle(p), obj = I.feedProp(st, kind === 'snack' ? null : kind, kind === 'snack' ? snackId : null), dur = kind === 'snack' ? 2.2 : 3.6, fy = 0;
    var ftk = null, target = this.findEntry(p.id), bowlX = 0, bowlZ = 0;
    if (target && C.spOf(p) !== 'fish') {
      if (target.hidden) this.setPetVis(target.id, true);
      var pet = target.g, U = pet.userData, reach = (U.tl * 0.85 + U.hr * 0.8) * U.scale, hy = (U.upperBase + U.headBase) * U.scale;
      fy = this.pets.length > 1 ? this.pickFeedAngle(target, reach) : pet.rotation.y;
      pet.rotation.y = fy;
      if (st === 'flake') {
        bowlX = pet.position.x; bowlZ = pet.position.z;
        obj.position.set(bowlX, U.scale * 1.02, bowlZ);
      } else {
        bowlX = pet.position.x + Math.sin(fy) * reach;
        bowlZ = pet.position.z + Math.cos(fy) * reach;
        obj.position.set(bowlX, st === 'tongs' ? hy : 0, bowlZ);
      }
      if (st === 'tongs') obj.rotation.y = fy;
      this.spawnHearts(pet.position.x, pet.position.y + (U.scale || 1) * 0.75 + 0.25, pet.position.z);
    } else if (C.spOf(p) === 'fish') {
      var tk = null; this.world.tanks.forEach(function (t) { if (t.pet.id === p.id) tk = t; });
      if (tk) { ftk = tk; tk.boost = 1; bowlX = tk.x; bowlZ = tk.z; obj.position.set(tk.x, tk.top + 0.04, tk.z); }
    }
    if (target || ftk) {
      this.scene.add(obj);
      this.feed = { target: ftk ? null : target, targetId: p.id, obj: obj, t: dur, tot: dur, face: fy, tank: ftk, bowlX: bowlX, bowlZ: bowlZ };
    }
    this.renderDrawer();
  };
  Room.prototype.setStatus = function (text, bg) {
    var key = text + '|' + (bg || ''); if (key === this.statusKey) return; this.statusKey = key;
    this.statusEl.textContent = text; this.statusEl.style.display = text ? 'block' : 'none';
    if (bg) this.statusEl.style.background = bg;
    if (text && this.hint) { this.hint.remove(); this.hint = null; }
  };
  Room.prototype.setMode = function (m) {
    var prev = this.mode;
    this.mode = m;
    this.syncBtns();
    if (prev !== m && this.pushRoomPresence) this.pushRoomPresence(true);
  };
  Room.prototype.nearDesk = function () {
    if (!this.world || !this.world.desk || !this.me) return false;
    var s = this.world.desk.seat, p = this.me.root.position;
    return Math.hypot(s.x - p.x, s.z - p.z) <= DESK_NEAR;
  };
  Room.prototype.nearBed = function () {
    if (!this.world || !this.world.bed || !this.me) return false;
    var b = this.world.bed.side, p = this.me.root.position;
    return Math.hypot(b.x - p.x, b.z - p.z) <= BED_NEAR;
  };
  Room.prototype.nearWindow = function () {
    if (!this.world || !this.world.win || !this.me) return false;
    var w = this.world.win.position, wz = (this.world.walls && this.world.walls.back ? this.world.walls.back.position.z : 0), p = this.me.root.position;
    return Math.hypot(w.x - p.x, (w.z + wz + 0.9) - p.z) <= WIN_NEAR;
  };
  Room.prototype.nearSwitch = function () {
    if (!this.world || !this.world.lightSwitch || !this.me) return false;
    var s = this.world.lightSwitch.position, fz = (this.world.walls && this.world.walls.front ? this.world.walls.front.position.z : 0), p = this.me.root.position;
    return Math.hypot(s.x - p.x, (s.z + fz) - p.z) <= SWITCH_NEAR;
  };
  Room.prototype.onBalcony = function () {
    return !!(this.isExpanded() && this.me && this.me.root && this.me.root.position.z < -EXP_HD + 0.15);
  };
  Room.prototype.goToBalcony = function () {
    if (!this.isExpanded()) return false;
    if (this.mode === 'desk' || this.mode === 'toDesk') {
      this.toast('請先結束目前活動再前往陽台');
      return false;
    }
    if (this.mode === 'tank') this.exitTank();
    if (this.mode === 'sleep' || this.mode === 'toBed') this.wake();
    this.toggleDrawer(false);
    if (this.me && this.me.root) {
      this.me.root.position.set(0, 0, -EXP_HD - 2.15);
      this.me.root.rotation.y = Math.PI;
    }
    this.yaw = 0;
    this.pitch = 0.24;
    this.fpPitch = 0;
    if (this.camPos && !this.firstPerson) this.camPos.set(0, 1.95, -EXP_HD + 0.05);
    if (this.lookAt && !this.firstPerson) this.lookAt.set(0, 1.1, -EXP_HD - 2.15);
    if (!this.visit) {
      var pi, idx = 0;
      for (pi = 0; pi < this.pets.length; pi++) {
        var pt = this.pets[pi];
        if (pt && pt.g && !pt.hidden && pt.g.visible !== false && pt.bedState === 'floor') {
          var ox = (idx % 2 === 0 ? 1 : -1) * (0.9 + Math.floor(idx / 2) * 0.75);
          pt.g.position.set(Math.max(-4.5, Math.min(4.5, ox)), 0, -EXP_HD - 1.15);
          idx++;
        }
      }
    }
    this.updateWindowVista();
    this.updateWallCutaway();
    this.applyRoomLight();
    this.syncBtns();
    if (this.pushRoomPresence) this.pushRoomPresence(true);
    this.toast('來到戶外陽台，看看沙灘和大海吧！');
    return true;
  };
  Room.prototype.returnFromBalcony = function () {
    if (this.me && this.me.root) {
      this.me.root.position.set(0, 0, -2.6);
      this.me.root.rotation.y = 0;
    }
    this.yaw = 0;
    this.pitch = Math.max(this.pitch, 0.55);
    if (this.camPos && !this.firstPerson) this.camPos.set(0, 3.8, 2.2);
    if (this.lookAt && !this.firstPerson) this.lookAt.set(0, 1.0, -2.6);
    if (!this.visit) {
      var pi, idx = 0;
      for (pi = 0; pi < this.pets.length; pi++) {
        var pt = this.pets[pi];
        if (pt && pt.g && !pt.hidden && pt.g.visible !== false && pt.bedState === 'floor') {
          var ox = (idx % 2 === 0 ? 1 : -1) * (0.95 + Math.floor(idx / 2) * 0.75);
          pt.g.position.set(Math.max(-4.5, Math.min(4.5, ox)), 0, -1.6);
          idx++;
        }
      }
    }
    this.updateWallCutaway();
    this.applyRoomLight();
    this.syncBtns();
    if (this.pushRoomPresence) this.pushRoomPresence(true);
    this.toast('已回到室內房間');
    return true;
  };
  Room.prototype.toggleBalcony = function () {
    return this.onBalcony() ? this.returnFromBalcony() : this.goToBalcony();
  };
  Room.prototype.syncBtns = function () {
    var m = this.mode, bed = m === 'toBed' || m === 'sleep', desk = m === 'desk', k = this.sess ? this.sess.kind : this.want;
    var tk = m === 'tank', v = !!this.visit;
    var nd = !v && (desk || m === 'toDesk' || (m === 'free' && this.nearDesk()));
    var nb = !v && (bed || (m === 'free' && this.nearBed()));
    var nw = m === 'free' && this.nearWindow();
    var ns = !v && m === 'free' && this.nearSwitch();
    var onBalc = this.onBalcony();
    this._onBalcony = onBalc;
    this.isNearDesk = !v && m === 'free' && this.nearDesk();
    this.isNearBed = !v && m === 'free' && this.nearBed();
    this.isNearWin = nw;
    this.isNearSwitch = ns;
    if (this.balconyBtn) {
      this.balconyBtn.style.display = (m === 'free' && this.isExpanded()) ? '' : 'none';
      this.balconyBtn.textContent = onBalc ? '回房間' : '去陽台';
      this.balconyBtn.style.background = onBalc ? '#c9833a' : '#1fa2b8';
    }
    this.sleepBtn.textContent = bed ? '起床' : '睡覺';
    this.sleepBtn.style.display = (!v && (bed || (nb && this.isBtnShown('sleep')))) ? '' : 'none';
    this.studyBtn.style.display = (!v && !bed && !tk && (desk || m === 'toDesk' || (nd && this.isBtnShown('study')))) ? '' : 'none';
    this.phoneBtn.style.display = (!v && !bed && !tk && (desk || m === 'toDesk' || (nd && this.isBtnShown('phone')))) ? '' : 'none';
    if (this.statsBtn) this.statsBtn.style.display = (!v && !bed && !tk && nd && this.isBtnShown('stats')) ? '' : 'none';
    if (this.notesBtn) this.notesBtn.style.display = (!v && !bed && !tk && nd && this.isBtnShown('notes')) ? '' : 'none';
    if (this.winBtn) {
      this.winBtn.textContent = this.winOpen ? '關窗' : '開窗';
      this.winBtn.style.display = nw ? '' : 'none';
    }
    if (this.lightBtn) this.lightBtn.style.display = ns ? '' : 'none';
    var canSocial = (v && m === 'free') || (!v && m === 'free' && this.hasLivePeers());
    if (this.greetBtn) this.greetBtn.style.display = canSocial ? '' : 'none';
    if (this.byeBtn) this.byeBtn.style.display = canSocial ? '' : 'none';
    if (this.chatBtn) this.chatBtn.style.display = (canSocial && root.PetSocial && root.PetSocial.openChat) ? '' : 'none';
    this.tankBtn.style.display = m === 'free' && this.near ? '' : 'none';
    this.backBtn.style.display = this.viewBar.style.display = tk ? '' : 'none';
    if (tk) { this.viewBar.style.display = 'flex'; this.nextBtn.style.display = this.world.tanks.length > 1 ? '' : 'none'; }
    for (var vk in this.viewBtns) this.viewBtns[vk].style.background = tk && this.tk && this.tk.view === vk ? '#2e8bb0' : 'rgba(30,26,22,.6)';
    this.pauseBtn.style.display = this.endBtn.style.display = (!v && desk) ? '' : 'none';
    if (this.examBtn) this.examBtn.style.display = (!v && ((desk && k === 'study') || (m === 'toDesk' && k === 'study'))) ? '' : 'none';
    this.pauseBtn.textContent = this.sess && !this.sess.run ? '繼續' : '暫停';
    this.studyBtn.style.outline = (desk || m === 'toDesk') && k === 'study' ? '3px solid #fff' : 'none';
    this.phoneBtn.style.outline = (desk || m === 'toDesk') && k === 'phone' ? '3px solid #fff' : 'none';
  };
  Room.prototype.toggleSleep = function () {
    if (this.mode === 'tank') return;
    if (this.mode !== 'free') { this.wake(); return; }
    var b = this.world.bed.side, p = this.me.root.position;
    if (Math.hypot(b.x - p.x, b.z - p.z) > 3.5) { this.toast('走到床旁邊再按睡覺'); return; }
    this.toggleDrawer(false); this.setMode('toBed');
  };
  Room.prototype.wake = function () {
    var s = this.world.bed.side, r = this.me.root, bed = this.world.bed, n = this.pets.length, i;
    if (this.mode === 'sleep') r.position.set(s.x, r.position.y, s.z);
    for (i = 0; i < n; i++) {
      var e = this.pets[i], gp = e.g;
      if (e.bedState === 'onBed' || e.bedState === 'jumpUp') {
        var edge = bedEdgeSlot(bed, i, n);
        e.bedState = 'jumpDown';
        e.jump = { t: 0, dur: 0.42, x0: gp.position.x, y0: gp.position.y, z0: gp.position.z, x1: edge.x, y1: 0, z1: edge.z };
      } else if (e.bedState === 'toEdge') {
        e.bedState = 'floor'; e.groundY = 0; e.jump = null;
      }
    }
    this.setMode('free'); this.setStatus('');
  };
  Room.prototype.pickDesk = function (kind) {
    if (this.mode === 'tank') return;
    if (this.mode === 'desk') { this.sess.kind = kind; this.syncBtns(); return; }
    if (this.mode === 'toDesk') { this.want = kind; this.syncBtns(); return; }
    var s = this.world.desk.seat, p = this.me.root.position;
    if (Math.hypot(s.x - p.x, s.z - p.z) > 4) { this.toast('走到書桌旁邊再按'); return; }
    this.toggleDrawer(false); this.want = kind; this.setMode('toDesk');
  };
  /* ---------- 魚缸：靠近、觀賞、多視角、逗魚、餵食 ---------- */
  Room.prototype.nearestTank = function () {
    var p = this.me.root.position, best = null, bd = 1e9;
    this.world.tanks.forEach(function (t) { if (t.hidden) return; var d = Math.sqrt((t.x - p.x) * (t.x - p.x) + (t.z - p.z) * (t.z - p.z)); if (d < bd) { bd = d; best = t; } });
    return best && bd <= NEAR ? best : null;
  };
  Room.prototype.enterTank = function (t) {
    if (this.mode !== 'free' || !t) return;
    var self = this, v = VIEWS.front;
    this.toggleDrawer(false);
    this.tk = { t: t, view: 'front', yaw: this.yaw, pitch: Math.min(this.pitch, 0.6), dist: 3.4, goal: { yaw: v.yaw, pitch: v.pitch, dist: v.dist } };
    this.world.tanks.forEach(function (o) { o.tb.visible = o === t; });
    this.dTab = this.visit ? 'visit' : 'feed'; this.near = null;
    this.me.root.visible = false; if (this.hostChar) this.hostChar.root.visible = false; this.pets.forEach(function (e) { e.g.visible = false; });
    Object.keys(this.peers || {}).forEach(function (c) { if (self.peers[c] && self.peers[c].root) self.peers[c].root.visible = false; });
    if (this.petModeBtn) this.petModeBtn.style.display = 'none';
    this.setMode('tank'); this.renderDrawer();
    if (!this.tkHinted) { this.tkHinted = true; this.toast('點魚逗牠・拖曳轉視角・兩指縮放・推搖桿離開'); }
  };
  Room.prototype.exitTank = function () {
    if (this.mode !== 'tank') return;
    var self = this;
    this.world.tanks.forEach(function (o) { o.tb.visible = !o.hidden; });
    this.me.root.visible = !this.firstPerson; if (this.hostChar) this.hostChar.root.visible = true; this.pets.forEach(function (e) { e.g.visible = !e.hidden; });
    Object.keys(this.peers || {}).forEach(function (c) { if (self.peers[c] && self.peers[c].root) self.peers[c].root.visible = true; });
    if (this.petModeBtn) this.petModeBtn.style.display = '';
    this.tk = null; this.setMode('free'); this.setStatus(''); this.renderDrawer();
  };
  Room.prototype.nextTank = function () {
    if (this.mode !== 'tank' || !this.tk) return;
    var L = this.world.tanks, i = L.indexOf(this.tk.t), t = L[(i + 1) % L.length];
    this.tk.t = t; L.forEach(function (o) { o.tb.visible = o === t; });
    this.setStatus(''); this.renderDrawer();
  };
  Room.prototype.setView = function (k) {
    if (this.mode !== 'tank' || !this.tk || !VIEWS[k]) return;
    var v = VIEWS[k];
    this.tk.view = k; this.tk.goal = { yaw: v.yaw, pitch: v.pitch, dist: v.dist }; this.syncBtns();
  };
  Room.prototype.view = function () {
    return this.mode === 'tank' && this.tk ? { o: this.tk, lo: -0.25, hi: 1.45 } : { o: this, lo: -0.55, hi: 1.2 };
  };
  Room.prototype.onOrbit = function () {
    if (this.mode === 'tank' && this.tk) { this.tk.goal = null; if (this.tk.view !== 'free') { this.tk.view = 'free'; this.syncBtns(); } }
  };
  Room.prototype.zoomVal = function () { return this.mode === 'tank' && this.tk ? this.tk.dist : this.camDist; };
  Room.prototype.zoomTo = function (d) {
    if (this.mode === 'tank' && this.tk) {
      d = SH.clamp(d, 1.3, 3.6); this.tk.dist = d; if (this.tk.goal) this.tk.goal.dist = d;
      return;
    }
    this.camDist = SH.clamp(d, 2.2, 9.5);
  };
  function isSafeRoomPhotoDataUrl(v) {
    if (typeof v !== 'string') return false;
    var s = v.trim();
    if (!s || s.length > 150000) return false;
    return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(s);
  }
  Room.prototype.applyFramePhoto = function (dataUrl) {
    if (!this.world || !this.world.frame || !this.world.frame.userData) return;
    var pm = this.world.frame.userData.photoMesh;
    if (!pm) return;
    var safeUrl = isSafeRoomPhotoDataUrl(dataUrl) ? String(dataUrl).trim() : '';
    if (!safeUrl) {
      var defTex = makeFrameTex(this.visit ? ((this.visit.name || '朋友') + ' 的相框') : '點我新增相片', null);
      if (pm.material && defTex) { pm.material.map = defTex; pm.material.needsUpdate = true; }
      this.world.frame.userData.photoUrl = '';
      return;
    }
    this.world.frame.userData.photoUrl = safeUrl;
    if (typeof Image === 'undefined') return;
    var img = new Image();
    img.onload = function () {
      var tex = makeFrameTex('', img);
      if (pm.material && tex) { pm.material.map = tex; pm.material.needsUpdate = true; }
    };
    img.src = safeUrl;
  };
  Room.prototype.setRoomPhoto = function (dataUrl) {
    var S = this.S();
    S.roomPhoto = isSafeRoomPhotoDataUrl(dataUrl) ? String(dataUrl).trim() : '';
    if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
    this.applyFramePhoto(S.roomPhoto);
    this.toast(S.roomPhoto ? '已放上房間相片' : '已移除相片');
  };
  Room.prototype.toggleLamp = function () {
    this.lampOn = !this.lampOn;
    var lp = this.world && this.world.lamp && this.world.lamp.userData;
    if (lp) {
      if (lp.light) lp.light.intensity = this.lampOn ? 1.15 : 0;
      if (lp.bulbMat && lp.bulbMat.color && lp.bulbMat.color.setHex) lp.bulbMat.color.setHex(this.lampOn ? 0xfff3b0 : 0x8a8278);
      else if (lp.bulbMat) lp.bulbMat.color = this.lampOn ? 0xfff3b0 : 0x8a8278;
    }
    this.toast(this.lampOn ? '檯燈已開啟' : '檯燈已關閉');
  };
  Room.prototype.updateWindowVista = function (forceHour) {
    var wu = this.world && this.world.win && this.world.win.userData;
    if (!wu) return null;
    var hr;
    if (typeof forceHour === 'number') hr = forceHour;
    else if (typeof this._testHour === 'number') hr = this._testHour;
    else { var d = new Date(); hr = d.getHours() + d.getMinutes() / 60; }
    var st = drawWindowVista(wu.canvas, hr, this.tt || 0);
    wu.sky = st;
    if (wu.texture) wu.texture.needsUpdate = true;
    // 同步 3D 沙灘與海洋遠景的日夜天色、海色、沙灘、雲浪與太陽／月亮位置
    var bu = this.world && this.world.beachScene && this.world.beachScene.userData;
    if (bu && st) {
      setHexColor(bu.skyTopMat, st.skyTop);
      setHexColor(bu.skyMidMat, st.skyBot);
      setHexColor(bu.skyHorMat, st.skyHor || st.skyBot);
      if (bu.skyGradCanvas && bu.drawSkyGrad) {
        var gKey = (st.skyTop || '') + '|' + (st.skyBot || '') + '|' + (st.skyHor || '');
        if (bu.skyGradKey !== gKey) {
          bu.skyGradKey = gKey;
          bu.drawSkyGrad(bu.skyGradCanvas, st);
          if (bu.skyGradTex) bu.skyGradTex.needsUpdate = true;
        }
      } else if (bu.skyGradMat) {
        setHexColor(bu.skyGradMat, st.skyTop);
      }
      setHexColor(bu.deepSeaMat, st.seaTopCss || rgbHex(st.seaTop));
      setHexColor(bu.midSeaMat, st.seaBotCss || rgbHex(st.seaBot));
      if (bu.shallowSeaMat && st.shallowSeaCss) setHexColor(bu.shallowSeaMat, st.shallowSeaCss);
      if (bu.sandMat && st.sandCol) setHexColor(bu.sandMat, st.sandCol);
      if (bu.wetSandMat && st.wetSandCol) setHexColor(bu.wetSandMat, st.wetSandCol);
      setHexColor(bu.sunOrbMat, st.sunCol);
      setHexColor(bu.sunHaloMat, st.sunCol);
      if (bu.sunHaloMat) bu.sunHaloMat.opacity = Number((0.14 + st.brightness * 0.18).toFixed(2));
      var sxPos = ((typeof st.sunX === 'number' ? st.sunX : 0.65) - 0.5) * 90;
      var syPos = 8 + (1 - (typeof st.sunY === 'number' ? st.sunY : 0.28)) * 28;
      if (bu.sunOrb) bu.sunOrb.position.set(sxPos, syPos, -104);
      if (bu.sunHalo) bu.sunHalo.position.set(sxPos, syPos, -104.5);
      if (bu.starGroup) bu.starGroup.visible = st.stars > 0.08;
      if (bu.shimmer) {
        for (var si = 0; si < bu.shimmer.length; si++) {
          setHexColor(bu.shimmer[si].mat, st.sunCol);
          bu.shimmer[si].mesh.position.x = sxPos * (0.28 + si * 0.06);
        }
      }
      if (bu.clouds) {
        for (var ci = 0; ci < bu.clouds.length; ci++) {
          setHexColor(bu.clouds[ci].mat, st.cloudCol);
          bu.clouds[ci].mat.opacity = st.cloudOp;
        }
      }
      if (bu.waves) {
        for (var wi = 0; wi < bu.waves.length; wi++) {
          setHexColor(bu.waves[wi].mat, st.waveCol);
        }
      }
      if (bu.outdoorMats && st.outdoorTint) {
        for (var omi2 = 0; omi2 < bu.outdoorMats.length; omi2++) {
          setHexColor(bu.outdoorMats[omi2].mat, tintRgbHex(bu.outdoorMats[omi2].baseRgb, st.outdoorTint));
        }
      }
      if (this.onBalcony() && this.scene && this.scene.background) {
        var skyBg = st.skyTop || st.skyBot;
        if (this.scene.background.set) this.scene.background.set(skyBg);
        else this.scene.background = new T.Color(skyBg);
      }
    }
    if (this.onBalcony()) this.applyRoomLight();
    return st;
  };
  Room.prototype.toggleWindow = function () {
    this.winOpen = !this.winOpen;
    this.syncBtns();
    var st = this.updateWindowVista();
    if (this.winOpen) {
      var msg = '打開窗戶，看見外面的沙灘與大海！';
      if (st && st.phase === 'day') msg = '打開窗戶，陽光灑在沙灘與大海上！';
      else if (st && st.phase === 'sunset') msg = '打開窗戶，夕陽正映照在沙灘與大海上！';
      else if (st && st.phase === 'dawn') msg = '打開窗戶，晨光灑在沙灘與大海上！';
      else if (st && st.phase === 'night') msg = '打開窗戶，月光照在夜晚的沙灘與大海上！';
      this.toast(msg);
    } else {
      this.toast('窗戶已關上');
    }
  };
  Room.prototype.togglePartyMode = function (force) {
    this.partyMode = typeof force === 'boolean' ? force : !this.partyMode;
    if (this.partyBtn) {
      this.partyBtn.textContent = this.partyMode ? 'Party ON' : 'Party';
      this.partyBtn.style.boxShadow = this.partyMode ? '0 0 14px rgba(255,42,133,.85)' : 'none';
    }
    if (this.world && this.world.partyRig) {
      this.world.partyRig.visible = this.partyMode;
    }
    this.applyRoomLight();
    this.toast(this.partyMode ? 'Party Mode 開啟！彩虹派對燈全開 🎉' : 'Party Mode 已關閉');
    return this.partyMode;
  };
  Room.prototype.applyRoomLight = function () {
    var L = this.roomLight || DEFAULT_LIGHT;
    var pr = this.world && this.world.partyRig;
    if (this.partyMode) {
      var tt = this.tt || 0;
      var pu = pr && pr.userData;
      var pal = (pu && pu.palette) || [
        { hex: 0xff2a85, r: 255, g: 42, b: 133 },
        { hex: 0x00e5ff, r: 0, g: 229, b: 255 },
        { hex: 0xffe600, r: 255, g: 230, b: 0 },
        { hex: 0x39ff14, r: 57, g: 255, b: 20 },
        { hex: 0xb537ff, r: 181, g: 55, b: 255 },
        { hex: 0xff6b00, r: 255, g: 107, b: 0 }
      ];
      var ci = Math.floor(tt * 3.6) % pal.length;
      var cA = pal[ci], cB = pal[(ci + 2) % pal.length];
      var flash = 0.72 + 0.38 * Math.sin(tt * 11.5);
      if (pr) {
        pr.visible = true;
        if (pu && pu.rotor) pu.rotor.rotation.y = tt * 2.8;
        if (pu && pu.beams) {
          for (var bi = 0; bi < pu.beams.length; bi++) {
            pu.beams[bi].mat.opacity = 0.14 + 0.24 * (0.5 + 0.5 * Math.sin(tt * 9.5 + pu.beams[bi].phase));
          }
        }
        if (pu && pu.spots) {
          for (var si = 0; si < pu.spots.length; si++) {
            pu.spots[si].mat.opacity = 0.18 + 0.28 * (0.5 + 0.5 * Math.sin(tt * 8.5 + pu.spots[si].phase));
          }
        }
        if (pu && pu.lights) {
          for (var li = 0; li < pu.lights.length; li++) {
            var lc = pal[(ci + li * 2) % pal.length];
            setObjColor(pu.lights[li], lc);
            pu.lights[li].intensity = 1.6 + 1.4 * (0.5 + 0.5 * Math.sin(tt * 10 + li * 2.1));
          }
        }
      }
      if (this.hemi) {
        this.hemi.intensity = 0.92 * this.dim * flash;
        setObjColor(this.hemi, cA);
      }
      if (this.sun) {
        this.sun.intensity = 1.15 * this.dim * flash;
        setObjColor(this.sun, cB);
      }
      if (this.rim) {
        this.rim.intensity = 0.42 * this.dim * flash;
        setObjColor(this.rim, cA);
      }
      if (this.scene && this.scene.background && typeof this.scene.background.set === 'function') {
        this.scene.background.set('#1e1530');
      }
      return;
    }
    if (pr) {
      pr.visible = false;
      if (pr.userData && pr.userData.lights) {
        for (var lOff = 0; lOff < pr.userData.lights.length; lOff++) pr.userData.lights[lOff].intensity = 0;
      }
    }
    var sky = this.world && this.world.win && this.world.win.userData && this.world.win.userData.sky;
    if (this.scene && this.scene.background && typeof this.scene.background.set === 'function') {
      if (this.onBalcony() && sky && (sky.skyTop || sky.skyBot)) this.scene.background.set(sky.skyTop || sky.skyBot);
      else this.scene.background.set(shadeHex((this.decor || DEFAULT_DECOR).wallColor, 0.96));
    }
    var rgb = tempToRgb(L.warmth);
    var mult = L.on ? L.brightness : 0.14;
    var lightRgb = rgb;
    var lightMult = mult;
    if (this.onBalcony() && sky) {
      lightMult = 0.32 + (typeof sky.brightness === 'number' ? sky.brightness : 1) * 0.72;
      if (sky.outLightRgb) lightRgb = sky.outLightRgb;
    }
    if (this.hemi) {
      this.hemi.intensity = 0.95 * this.dim * lightMult;
      setObjColor(this.hemi, lightRgb);
    }
    if (this.sun) {
      this.sun.intensity = 1.22 * this.dim * lightMult;
      setObjColor(this.sun, lightRgb);
    }
    if (this.rim) {
      this.rim.intensity = 0.36 * this.dim * lightMult;
    }
    var swu = this.world && this.world.lightSwitch && this.world.lightSwitch.userData;
    if (swu && swu.ledMat) {
      setObjColor(swu.ledMat, L.on ? rgb : { r: 90, g: 95, b: 105, hex: 0x5a5f69, css: 'rgb(90,95,105)' });
    }
  };
  Room.prototype.setRoomLight = function (patch) {
    var S = this.S && this.S();
    if (!this.roomLight) this.roomLight = loadRoomLight(this.visit ? null : S);
    if (patch) {
      if (typeof patch.on === 'boolean') this.roomLight.on = patch.on;
      if (typeof patch.brightness === 'number') this.roomLight.brightness = Math.round(Math.max(0.15, Math.min(1.45, patch.brightness)) * 100) / 100;
      if (typeof patch.warmth === 'number') this.roomLight.warmth = Math.round(Math.max(0, Math.min(1, patch.warmth)) * 100) / 100;
    }
    if (!this.visit) {
      saveRoomLight(this.roomLight);
      if (S) {
        S.roomLight = normalizeRoomLight(this.roomLight);
        if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
      }
    }
    this.applyRoomLight();
    return this.roomLight;
  };
  Room.prototype.closeLightModal = function () {
    if (this.lightModal) { this.lightModal.remove(); this.lightModal = null; }
  };
  Room.prototype.isExpanded = function () {
    if (this.visit) return !!this.visit.roomExpanded;
    var S = this.S && this.S();
    return !!(S && S.roomExpanded);
  };
  Room.prototype.roomBounds = function () {
    var exp = this.isExpanded();
    return { hw: exp ? EXP_HW : HW, hd: exp ? EXP_HD : HD, expanded: exp };
  };
  Room.prototype.applyRoomDecor = function () {
    var D = this.decor || DEFAULT_DECOR;
    var refs = this.world && this.world.decorRefs;
    if (!refs) return;
    var W = this.world;
    var exp = this.isExpanded();
    var ox = exp ? (EXP_HW - HW) : 0, oz = exp ? (EXP_HD - HD) : 0;
    var curHW = exp ? EXP_HW : HW, curHD = exp ? EXP_HD : HD;
    var sideHex = shadeHex(D.wallColor, 0.96);
    if (refs.wallMain) refs.wallMain.forEach(function (w) { setHexColor(w.material, D.wallColor); });
    if (refs.wallSide) refs.wallSide.forEach(function (w) { setHexColor(w.material, sideHex); });
    if (refs.ceiling) setHexColor(refs.ceiling.material, shadeHex(D.wallColor, 1.03));
    if (this.scene && this.scene.background) {
      var bgCol = sideHex;
      if (this.onBalcony() && W.win && W.win.userData && W.win.userData.sky && (W.win.userData.sky.skyTop || W.win.userData.sky.skyBot)) bgCol = W.win.userData.sky.skyTop || W.win.userData.sky.skyBot;
      if (this.scene.background.set) this.scene.background.set(bgCol);
      else this.scene.background = new T.Color(bgCol);
    }
    if (refs.rugMesh) setHexColor(refs.rugMesh.material, D.rugColor);
    if (refs.quiltMeshes) refs.quiltMeshes.forEach(function (q) { setHexColor(q.material, D.quiltColor); });
    if (refs.plants) {
      var cnt = Math.max(0, Math.min(refs.plants.length, Math.round(D.plantCount)));
      for (var i = 0; i < refs.plants.length; i++) {
        var pl = refs.plants[i];
        pl.visible = i < cnt;
        if (pl.userData && typeof pl.userData.baseX === 'number') {
          var bx = pl.userData.baseX, bz = pl.userData.baseZ;
          var px = bx, pz = bz;
          if (i === 0) { px = bx - ox; pz = bz + oz; }
          else if (i === 1 || i === 2) { px = bx - ox; }
          else if (i === 3) { px = bx + ox; pz = bz + oz; }
          else if (i === 4 || i === 5) { pz = bz + oz; }
          else if (i === 6) { px = bx + ox; }
          else if (i === 7) { px = exp ? 3.55 : bx; pz = bz - oz; }
          pl.position.set(px, 0, pz);
        }
      }
    }
    if (refs.xmasTree) {
      var showTree = !!D.xmasTree;
      refs.xmasTree.visible = showTree;
      refs.xmasTree.position.set(-3.85 - ox, 0, -0.35);
      if (refs.xmasTree.userData) {
        refs.xmasTree.userData.box = { x0: -4.45 - ox, x1: -3.25 - ox, z0: -0.95, z1: 0.25 };
        if (refs.xmasTree.userData.light) refs.xmasTree.userData.light.intensity = showTree ? 0.75 : 0;
      }
    }
    var sx = exp ? EXP_RW / RW : 1, sz = exp ? EXP_RD / RD : 1;
    if (refs.floor && refs.floor.scale) refs.floor.scale.set(sx, sz, 1);
    if (refs.ceiling && refs.ceiling.scale) refs.ceiling.scale.set(sx, sz, 1);
    var scaleMains = refs.scaleMainWalls || refs.wallMain;
    if (scaleMains) scaleMains.forEach(function (w) { if (w.scale) w.scale.x = sx; });
    if (refs.wallSide) refs.wallSide.forEach(function (w) { if (w.scale) w.scale.x = sz; });
    if (refs.backWallMesh) refs.backWallMesh.visible = !exp;
    if (refs.backBaseboard) {
      refs.backBaseboard.visible = !exp;
      if (refs.backBaseboard.scale) refs.backBaseboard.scale.x = sx;
    }
    if (refs.backWallExpGroup) refs.backWallExpGroup.visible = exp;
    if (W && W.walls) {
      var wl = W.walls;
      if (wl.back) wl.back.position.z = -oz;
      if (wl.front) wl.front.position.z = oz;
      if (wl.left) wl.left.position.x = -ox;
      if (wl.right) wl.right.position.x = ox;
    }
    // 牆面掛件與靠牆傢俱跟隨擴增後的牆壁一起外推，並避開陽台落地門
    if (W.win) W.win.position.x = exp ? -4.35 : -1.75;
    if (W.frame) W.frame.position.x = exp ? 3.55 : 0.85;
    if (W.shelf) W.shelf.position.x = 3.4 + ox;
    if (W.stickyBoard) W.stickyBoard.position.x = 3.4 + ox;
    if (W.wardrobe) W.wardrobe.position.x = -3.75 - ox;
    if (W.petShelf) W.petShelf.position.x = -2.16 - ox;
    if (W.door) W.door.position.x = 3.4 + ox;
    if (W.lightSwitch) W.lightSwitch.position.x = 2.46 + ox;
    if (W.bedGroup) W.bedGroup.position.set(-4.3 - ox, 0, -2.95 - oz);
    if (W.bed) {
      W.bed.side.x = -2.45 - ox; W.bed.side.z = -2.4 - oz;
      W.bed.lie.x = -4.8 - ox; W.bed.lie.z = -2.78 - oz;
      W.bed.pet.x = -3.95 - ox; W.bed.pet.z = -2.2 - oz;
      W.bed.edge.x = -2.45 - ox; W.bed.edge.z = -2.2 - oz;
    }
    if (W.petBeds) {
      for (var pbi = 0; pbi < W.petBeds.length; pbi++) {
        var pb = W.petBeds[pbi];
        if (pb && pb.userData && typeof pb.userData.baseX === 'number') {
          pb.position.set(pb.userData.baseX - ox, 0, pb.userData.baseZ - oz);
        }
      }
    }
    if (W.deskGroup) W.deskGroup.position.set(3.4 + ox, 0, -3.55 - oz);
    if (W.chairGroup) W.chairGroup.position.set(3.4 + ox, 0, -2.8 - oz);
    if (W.desk) {
      W.desk.seat.x = 3.4 + ox; W.desk.seat.z = -2.8 - oz;
      W.desk.out.x = 3.4 + ox; W.desk.out.z = -1.7 - oz;
      W.desk.pet.x = 2.3 + ox; W.desk.pet.z = -2.5 - oz;
    }
    if (W.tanks) {
      for (var ti = 0; ti < W.tanks.length; ti++) {
        var tk = W.tanks[ti];
        tk.x = 5.0 + ox;
        if (tk.tb) tk.tb.position.x = tk.x;
      }
    }
    // 同步重建所有靠牆傢俱的碰撞盒，避免擴增後殘留舊碰撞盒卡住角落
    if (W.boxes) {
      var nb = [];
      nb.push({ x0: -5.65 - ox, x1: -2.95 - ox, z0: -4.45 - oz, z1: -1.45 - oz }); // 床
      if (W.petBeds) {
        for (var pbi2 = 0; pbi2 < W.petBeds.length; pbi2++) {
          var pbp = W.petBeds[pbi2].position;
          nb.push({ x0: pbp.x - 0.36, x1: pbp.x + 0.36, z0: pbp.z - 0.36, z1: pbp.z + 0.34 });
        }
      }
      nb.push({ x0: 2.1 + ox, x1: 4.7 + ox, z0: -4.45 - oz, z1: -3.0 - oz }); // 書桌
      nb.push({ x0: -5.65 - ox, x1: -4.85 - ox, z0: 3.15 + oz, z1: 3.95 + oz }); // 前左角盆栽
      nb.push({ x0: 3.1 + ox, x1: 3.7 + ox, z0: -3.1 - oz, z1: -2.5 - oz }); // 書桌椅
      if (W.tanks) {
        for (var ti2 = 0; ti2 < W.tanks.length; ti2++) {
          var tk2 = W.tanks[ti2];
          nb.push({ x0: tk2.x - 0.6, x1: tk2.x + 0.6, z0: tk2.z - 0.6, z1: tk2.z + 0.6 });
        }
      }
      nb.push({ x0: -4.62 - ox, x1: -2.88 - ox, z0: curHD - 0.88, z1: curHD + 1 }); // 衣櫃
      nb.push({ x0: -2.84 - ox, x1: -1.48 - ox, z0: curHD - 0.68, z1: curHD + 1 }); // 寵物置物櫃
      nb.push({ x0: curHW - 0.52, x1: curHW + 1, z0: 2.18, z1: 2.72 }); // 除濕機
      nb.push({ x0: -curHW - 1, x1: -curHW + 0.72, z0: 0.08, z1: 0.82 }); // 左喇叭
      nb.push({ x0: curHW - 0.72, x1: curHW + 1, z0: 0.08, z1: 0.82 }); // 右喇叭
      W.boxes.length = 0;
      for (var bi3 = 0; bi3 < nb.length; bi3++) W.boxes.push(nb[bi3]);
    }
    if (refs.balcony) refs.balcony.visible = exp;
    if (refs.beachScene) refs.beachScene.visible = exp;
    var S = this.S && this.S();
    var ownedMap = this.visit ? (this.visit.roomItems || {}) : ((S && S.roomItems) || {});
    var shownMap = (D && D.shownItems) || {};
    if (refs.roomItems) {
      if (refs.roomItems.guitar) {
        refs.roomItems.guitar.position.set(-4.8 - ox, 0, 1.35);
        refs.roomItems.guitar.userData.box = { x0: -5.25 - ox, x1: -4.35 - ox, z0: 0.9, z1: 1.8 };
      }
      if (refs.roomItems.bass) {
        refs.roomItems.bass.position.set(-4.8 - ox, 0, 2.55);
        refs.roomItems.bass.userData.box = { x0: -5.25 - ox, x1: -4.35 - ox, z0: 2.1, z1: 3.0 };
      }
      if (refs.roomItems.piano) {
        refs.roomItems.piano.position.set(3.55 + ox, 0, 1.55);
        refs.roomItems.piano.userData.box = { x0: 2.35 + ox, x1: 4.85 + ox, z0: 0.45, z1: 2.75 };
      }
      Object.keys(refs.roomItems).forEach(function (k) {
        var obj = refs.roomItems[k];
        if (!obj) return;
        obj.visible = !!(ownedMap[k] && shownMap[k] !== false);
      });
    }
  };
  Room.prototype.setRoomDecor = function (patch) {
    var S = this.S && this.S();
    if (!this.decor) this.decor = loadRoomDecor(this.visit ? null : S);
    if (patch) {
      if (typeof patch.quiltColor === 'string') this.decor.quiltColor = patch.quiltColor;
      if (typeof patch.wallColor === 'string') this.decor.wallColor = patch.wallColor;
      if (typeof patch.rugColor === 'string') this.decor.rugColor = patch.rugColor;
      if (typeof patch.plantCount === 'number') this.decor.plantCount = Math.max(0, Math.min(MAX_PLANTS, Math.round(patch.plantCount)));
      if (typeof patch.xmasTree === 'boolean') this.decor.xmasTree = patch.xmasTree;
      if (patch.shownItems && typeof patch.shownItems === 'object') {
        if (!this.decor.shownItems || typeof this.decor.shownItems !== 'object') this.decor.shownItems = {};
        var self = this;
        Object.keys(patch.shownItems).forEach(function (k) { self.decor.shownItems[k] = !!patch.shownItems[k]; });
      }
    }
    if (!this.visit) {
      saveRoomDecor(this.decor);
      if (S) {
        S.roomDecor = normalizeRoomDecor(this.decor);
        if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
      }
      this._decorDirty = true;
    }
    this.applyRoomDecor();
    return this.decor;
  };
  Room.prototype.refreshFromState = function () {
    if (this.visit || this.state === 'closed') return false;
    var S = this.S && this.S();
    if (!S) return false;
    this.decor = loadRoomDecor(S);
    this.roomLight = loadRoomLight(S);
    this.applyRoomLight();
    this.applyRoomDecor();
    this.applyFramePhoto(S.roomPhoto || '');
    this.syncStickyBoard();
    this.updCoins();
    return true;
  };
  Room.prototype.closeRoomEditor = function () {
    if (this.editModal) { this.editModal.remove(); this.editModal = null; }
    if (!this.visit && this._decorDirty) {
      this._decorDirty = false;
      if (root.PetSocial && root.PetSocial.publish) {
        try { root.PetSocial.publish(); } catch (e) {}
      }
    }
  };
  Room.prototype.openRoomEditor = function () {
    var self = this;
    this.toggleDrawer(false);
    this.closeRoomEditor();
    var D = this.decor || (this.decor = loadRoomDecor());
    var mk = div('position:fixed;inset:0;z-index:10028;background:rgba(20,16,12,.52);display:flex;align-items:center;justify-content:center;padding:16px');
    mk.id = 'petRoomEditModal';
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closeRoomEditor(); });
    var card = div('background:#fff;color:#2b2620;border-radius:20px;padding:18px;width:min(380px,100%);max-height:86dvh;overflow-y:auto;display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 50px rgba(0,0,0,.35)');
    var hd = div('display:flex;align-items:center;justify-content:space-between');
    hd.appendChild(div('font-size:18px;font-weight:800', '房間佈置編輯'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); self.closeRoomEditor(); });
    hd.appendChild(x); card.appendChild(hd);

    var swatchSets = [];
    function addPalette(title, list, key, attrName) {
      var sec = div('display:flex;flex-direction:column;gap:8px');
      sec.appendChild(div('font-size:13px;font-weight:700;color:#5a5046', title));
      var row = div('display:flex;flex-wrap:wrap;gap:9px');
      var btns = [];
      list.forEach(function (pair) {
        var hex = pair[0], nm = pair[1];
        var b = document.createElement('button');
        b.title = nm;
        if (b.setAttribute) { b.setAttribute(attrName, hex); b.setAttribute('aria-label', nm); }
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var patch = {}; patch[key] = hex;
          self.setRoomDecor(patch);
          syncSwatches();
        });
        btns.push({ b: b, hex: hex }); row.appendChild(b);
      });
      swatchSets.push({ key: key, btns: btns });
      sec.appendChild(row); card.appendChild(sec);
    }
    addPalette('棉被顏色', QUILT_COLS, 'quiltColor', 'data-edit-quilt');
    addPalette('牆壁顏色', WALL_COLS, 'wallColor', 'data-edit-wall');
    addPalette('地毯顏色', RUG_COLS, 'rugColor', 'data-edit-rug');

    // 植物數量調整
    var pSec = div('display:flex;align-items:center;justify-content:space-between;background:#fbf7f1;padding:10px 12px;border-radius:12px');
    pSec.appendChild(div('font-size:14px;font-weight:700', '房間植物數量'));
    var pCtrl = div('display:flex;align-items:center;gap:10px');
    var pMinus = document.createElement('button'); pMinus.textContent = '－';
    if (pMinus.setAttribute) pMinus.setAttribute('data-edit-plant-minus', '1');
    pMinus.style.cssText = 'width:32px;height:32px;border:0;border-radius:10px;background:#ece4d8;color:#2b2620;font-size:16px;font-weight:800;cursor:pointer';
    var pCount = div('min-width:44px;text-align:center;font-size:15px;font-weight:800', '');
    if (pCount.setAttribute) pCount.setAttribute('data-edit-plant-count', '1');
    var pPlus = document.createElement('button'); pPlus.textContent = '＋';
    if (pPlus.setAttribute) pPlus.setAttribute('data-edit-plant-plus', '1');
    pPlus.style.cssText = 'width:32px;height:32px;border:0;border-radius:10px;background:#3f8f63;color:#fff;font-size:16px;font-weight:800;cursor:pointer';
    pMinus.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomDecor({ plantCount: (self.decor.plantCount || 0) - 1 }); syncSwatches(); });
    pPlus.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomDecor({ plantCount: (self.decor.plantCount || 0) + 1 }); syncSwatches(); });
    pCtrl.appendChild(pMinus); pCtrl.appendChild(pCount); pCtrl.appendChild(pPlus);
    pSec.appendChild(pCtrl); card.appendChild(pSec);

    // 聖誕樹飾品主動新增／移除
    var xSec = div('display:flex;align-items:center;justify-content:space-between;background:#fbf7f1;padding:10px 12px;border-radius:12px;gap:10px');
    var xInfo = div('display:flex;flex-direction:column;gap:2px');
    xInfo.appendChild(div('font-size:14px;font-weight:700', '🎄 聖誕樹飾品'));
    var xSub = div('font-size:12px;color:#7a6f62', '');
    xInfo.appendChild(xSub);
    var xBtn = document.createElement('button');
    if (xBtn.setAttribute) xBtn.setAttribute('data-edit-xmas-tree', '1');
    xBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var nextOn = !(self.decor && self.decor.xmasTree);
      self.setRoomDecor({ xmasTree: nextOn });
      syncSwatches();
      self.toast(nextOn ? '已在房間新增聖誕樹 🎄' : '已移除房間聖誕樹');
    });
    xSec.appendChild(xInfo); xSec.appendChild(xBtn); card.appendChild(xSec);

    // 房間擴增升級（100 金幣 → 兩倍大空間＋戶外陽台）
    var expSec = div('display:flex;align-items:center;justify-content:space-between;background:#eef7f2;border:1px solid #cce6d8;padding:10px 12px;border-radius:12px;gap:10px');
    var expInfo = div('display:flex;flex-direction:column;gap:2px');
    expInfo.appendChild(div('font-size:14px;font-weight:800;color:#1f6b45', '🏡 房間擴增升級'));
    var expSub = div('font-size:12px;color:#4a6b59', '');
    expInfo.appendChild(expSub);
    var expBtn = document.createElement('button');
    if (expBtn.setAttribute) expBtn.setAttribute('data-edit-expand-room', '1');
    expBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var C = root.PetCore, S = self.S && self.S();
      if (!C || !C.expandRoom || !S) return;
      var r = C.expandRoom(S);
      self.toast(r.msg);
      if (r.ok) {
        if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
        if (root.PetSocial && root.PetSocial.publish) root.PetSocial.publish();
        self.updCoins();
        self.applyRoomDecor();
        self.updateWallCutaway();
        self.updateWindowVista();
        self.syncBtns();
      }
      syncSwatches();
    });
    expSec.appendChild(expInfo); expSec.appendChild(expBtn); card.appendChild(expSec);

    // 樂器與特色擺設購買／顯示切換
    var itemDefs = (root.PetCore && root.PetCore.ROOM_ITEMS) || {};
    var itemRows = [];
    if (Object.keys(itemDefs).length) {
      var itWrap = div('display:flex;flex-direction:column;gap:8px');
      itWrap.appendChild(div('font-size:13px;font-weight:700;color:#5a5046', '🎸 樂器與特色擺設'));
      Object.keys(itemDefs).forEach(function (key) {
        var it = itemDefs[key];
        var row = div('display:flex;align-items:center;justify-content:space-between;background:#fbf7f1;padding:9px 11px;border-radius:12px;gap:10px');
        var info = div('display:flex;flex-direction:column;gap:2px;min-width:0');
        info.appendChild(div('font-size:13px;font-weight:700', (it.icon || '✨') + ' ' + it.name));
        var sub = div('font-size:11px;color:#7a6f62', it.desc || '');
        info.appendChild(sub);
        var btn = document.createElement('button');
        if (btn.setAttribute) btn.setAttribute('data-edit-item', key);
        btn.addEventListener('click', function (e) {
          e.stopPropagation();
          var C = root.PetCore, S = self.S && self.S();
          if (!C || !S) return;
          var owned = !!(S.roomItems && S.roomItems[key]);
          if (!owned) {
            var r = C.buyRoomItem(S, key);
            self.toast(r.msg);
            if (r.ok) {
              if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
              self.updCoins();
              var p = { shownItems: {} }; p.shownItems[key] = true;
              self.setRoomDecor(p);
            }
          } else {
            var curShown = !(self.decor && self.decor.shownItems && self.decor.shownItems[key] === false);
            var p2 = { shownItems: {} }; p2.shownItems[key] = !curShown;
            self.setRoomDecor(p2);
            self.toast(!curShown ? ('已將「' + it.name + '」擺進房間') : ('已暫時收起「' + it.name + '」'));
          }
          syncSwatches();
        });
        row.appendChild(info); row.appendChild(btn); itWrap.appendChild(row);
        itemRows.push({ key: key, it: it, btn: btn });
      });
      card.appendChild(itWrap);
    }

    function syncSwatches() {
      var cur = self.decor || DEFAULT_DECOR;
      var S = self.S && self.S();
      swatchSets.forEach(function (s) {
        s.btns.forEach(function (it) {
          var on = cur[s.key] === it.hex;
          it.b.style.cssText = 'width:32px;height:32px;border-radius:50%;background:' + it.hex + ';cursor:pointer;padding:0;border:' + (on ? '3px solid #2b2620' : '2px solid #fff') + ';box-shadow:0 0 0 1px ' + (on ? '#e8833a' : '#d8cfc2');
        });
      });
      pCount.textContent = cur.plantCount + ' 盆';
      pMinus.style.opacity = cur.plantCount <= 0 ? '0.4' : '1';
      pPlus.style.opacity = cur.plantCount >= MAX_PLANTS ? '0.4' : '1';
      var hasTree = !!cur.xmasTree;
      xSub.textContent = hasTree ? '已擺放在房間內（彩燈閃爍中）' : '點右側按鈕把聖誕樹放進房間';
      xBtn.textContent = hasTree ? '移除聖誕樹' : '＋ 新增聖誕樹';
      xBtn.style.cssText = 'border:0;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;background:' + (hasTree ? '#fbe4e3;color:#c0392b' : '#257a43;color:#fff');
      var isExp = self.isExpanded();
      var expPrice = (root.PetCore && root.PetCore.ROOM_EXPAND_PRICE) || 100;
      expSub.textContent = isExp ? '已擴增為兩倍大空間＋戶外陽台（可自由走到陽台）' : ('升級成兩倍大空間並解鎖戶外陽台（' + expPrice + ' 金幣）');
      expBtn.textContent = isExp ? '已擴增 ✓' : ('升級 ' + expPrice + ' 金幣');
      expBtn.disabled = isExp;
      expBtn.style.cssText = 'border:0;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;cursor:' + (isExp ? 'default' : 'pointer') + ';white-space:nowrap;font-family:inherit;background:' + (isExp ? '#d4eee0;color:#1f6b45' : '#1f8a52;color:#fff');
      itemRows.forEach(function (ir) {
        var owned = !!(S && S.roomItems && S.roomItems[ir.key]);
        var shown = owned && !(cur.shownItems && cur.shownItems[ir.key] === false);
        if (!owned) {
          ir.btn.textContent = ir.it.price + ' 金幣';
          ir.btn.style.cssText = 'border:0;border-radius:10px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;background:#e8833a;color:#fff';
        } else {
          ir.btn.textContent = shown ? '擺放中' : '已收起';
          ir.btn.style.cssText = 'border:0;border-radius:10px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;font-family:inherit;background:' + (shown ? '#257a43;color:#fff' : '#ece4d8;color:#6b5f52');
        }
      });
    }
    syncSwatches();

    var foot = div('display:flex;gap:8px;margin-top:2px');
    var rst = document.createElement('button'); rst.textContent = '恢復預設';
    if (rst.setAttribute) rst.setAttribute('data-edit-reset', '1');
    rst.style.cssText = 'border:0;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:700;background:#f1ebe3;color:#6b5f52;cursor:pointer;font-family:inherit';
    rst.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomDecor(DEFAULT_DECOR); syncSwatches(); self.toast('已恢復房間預設佈置'); });
    var done = document.createElement('button'); done.textContent = '完成';
    done.style.cssText = 'flex:1;border:0;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:700;background:#e8833a;color:#fff;cursor:pointer;font-family:inherit';
    done.addEventListener('click', function (e) { e.stopPropagation(); self.closeRoomEditor(); });
    foot.appendChild(rst); foot.appendChild(done); card.appendChild(foot);

    mk.appendChild(card);
    this.el.appendChild(mk);
    this.editModal = mk;
    return mk;
  };
  Room.prototype.openLightModal = function () {
    var self = this;
    this.closeLightModal();
    var L = this.roomLight || (this.roomLight = loadRoomLight());
    var mk = div('position:fixed;inset:0;z-index:10027;background:rgba(20,16,12,.52);display:flex;align-items:center;justify-content:center;padding:16px');
    mk.id = 'petRoomLightModal';
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closeLightModal(); });
    var card = div('background:#fff;color:#2b2620;border-radius:20px;padding:18px;width:min(360px,100%);display:flex;flex-direction:column;gap:14px;box-shadow:0 20px 50px rgba(0,0,0,.35)');
    var hd = div('display:flex;align-items:center;justify-content:space-between');
    hd.appendChild(div('font-size:18px;font-weight:800', '室內電燈控制'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); self.closeLightModal(); });
    hd.appendChild(x); card.appendChild(hd);

    var pwrRow = div('display:flex;align-items:center;justify-content:space-between;background:#fbf7f1;padding:10px 12px;border-radius:12px');
    pwrRow.appendChild(div('font-size:14px;font-weight:700', '主燈開關'));
    var pwrBtn = document.createElement('button');
    if (pwrBtn.setAttribute) pwrBtn.setAttribute('data-light-power', '1');
    function syncUi() {
      pwrBtn.textContent = L.on ? '已開啟' : '已關閉';
      pwrBtn.style.cssText = 'border:0;border-radius:999px;padding:6px 14px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;color:#fff;background:' + (L.on ? '#3f8f63' : '#8a8278');
      bVal.textContent = Math.round(L.brightness * 100) + '%';
      bSlider.value = String(Math.round(L.brightness * 100));
      var kelvin = Math.round(6500 - L.warmth * 3800);
      var tone = L.warmth < 0.33 ? '白光' : (L.warmth > 0.67 ? '暖黃光' : '自然光');
      wVal.textContent = tone + ' (' + kelvin + 'K)';
      wSlider.value = String(Math.round(L.warmth * 100));
    }
    pwrBtn.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomLight({ on: !L.on }); syncUi(); });
    pwrRow.appendChild(pwrBtn); card.appendChild(pwrRow);

    // 亮度調整
    var bBox = div('display:flex;flex-direction:column;gap:6px');
    var bHd = div('display:flex;justify-content:space-between;font-size:13px;font-weight:700');
    bHd.appendChild(div('', '室內亮度（暗 ↔ 亮）'));
    var bVal = div('color:#8a7f72', ''); bHd.appendChild(bVal); bBox.appendChild(bHd);
    var bSlider = document.createElement('input');
    bSlider.type = 'range'; bSlider.min = '15'; bSlider.max = '145'; bSlider.step = '5';
    bSlider.style.cssText = 'width:100%;accent-color:#e8833a;cursor:pointer';
    if (bSlider.setAttribute) bSlider.setAttribute('data-light-brightness', '1');
    bSlider.addEventListener('input', function () { self.setRoomLight({ on: true, brightness: Number(bSlider.value) / 100 }); syncUi(); });
    bBox.appendChild(bSlider);
    var bPres = div('display:flex;gap:6px');
    [['微亮', 0.4], ['適中', 1.0], ['明亮', 1.35]].forEach(function (pr) {
      var pb = document.createElement('button'); pb.textContent = pr[0];
      pb.style.cssText = 'flex:1;border:0;border-radius:10px;padding:7px;font-size:12px;font-weight:700;background:#f3ede4;color:#2b2620;cursor:pointer;font-family:inherit';
      pb.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomLight({ on: true, brightness: pr[1] }); syncUi(); });
      bPres.appendChild(pb);
    });
    bBox.appendChild(bPres); card.appendChild(bBox);

    // 色溫調整（白光到黃光）
    var wBox = div('display:flex;flex-direction:column;gap:6px');
    var wHd = div('display:flex;justify-content:space-between;font-size:13px;font-weight:700');
    wHd.appendChild(div('', '色溫（白光 ↔ 黃光）'));
    var wVal = div('color:#8a7f72', ''); wHd.appendChild(wVal); wBox.appendChild(wHd);
    var wGrad = div('height:8px;border-radius:999px;background:linear-gradient(90deg,#e4f2ff,#fffaf0,#ffca76);border:1px solid #e6dfd4');
    wBox.appendChild(wGrad);
    var wSlider = document.createElement('input');
    wSlider.type = 'range'; wSlider.min = '0'; wSlider.max = '100'; wSlider.step = '5';
    wSlider.style.cssText = 'width:100%;accent-color:#e5a93c;cursor:pointer';
    if (wSlider.setAttribute) wSlider.setAttribute('data-light-warmth', '1');
    wSlider.addEventListener('input', function () { self.setRoomLight({ on: true, warmth: Number(wSlider.value) / 100 }); syncUi(); });
    wBox.appendChild(wSlider);
    var wPres = div('display:flex;gap:6px');
    [['白光', 0, '#e6f3ff', '#1e4e7a'], ['自然光', 0.45, '#fff7e8', '#6b4e24'], ['暖黃光', 1.0, '#ffe3b3', '#8a4e0c']].forEach(function (wp) {
      var wb = document.createElement('button'); wb.textContent = wp[0];
      wb.style.cssText = 'flex:1;border:0;border-radius:10px;padding:7px;font-size:12px;font-weight:700;background:' + wp[2] + ';color:' + wp[3] + ';cursor:pointer;font-family:inherit';
      wb.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomLight({ on: true, warmth: wp[1] }); syncUi(); });
      wPres.appendChild(wb);
    });
    wBox.appendChild(wPres); card.appendChild(wBox);

    syncUi();
    mk.appendChild(card);
    this.el.appendChild(mk);
    this.lightModal = mk;
    return mk;
  };
  Room.prototype.syncStickyBoard = function () {
    var sb = this.world && this.world.stickyBoard && this.world.stickyBoard.userData;
    if (!sb || !sb.slots) return;
    var S = (!this.visit && this.S) ? this.S() : null;
    var notes = loadDeskNotes(S);
    for (var i = 0; i < sb.slots.length; i++) {
      var sl = sb.slots[i];
      if (!notes.length) {
        sl.visible = i < 3;
      } else {
        sl.visible = i < notes.length;
        if (i < notes.length && sl.material && sl.material.color) {
          var col = notes[i].color || NOTE_COLS[0];
          if (sl.material.color.set) sl.material.color.set(col);
          else sl.material.color = col;
        }
      }
    }
  };
  Room.prototype.persistDeskNotes = function (list) {
    saveDeskNotes(list);
    var S = (!this.visit && this.S) ? this.S() : null;
    if (S) {
      S.deskNotes = compactDeskNotes(list);
      if (root.PetStore && root.PetStore.save) root.PetStore.save(S);
    }
  };
  Room.prototype.addDeskNote = function (text, color) {
    text = String(text || '').trim().slice(0, 120);
    if (!text) return null;
    var S = (!this.visit && this.S) ? this.S() : null;
    var list = loadDeskNotes(S);
    var note = { id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 999), text: text, color: color || NOTE_COLS[0], done: false, ts: Date.now() };
    list.unshift(note);
    if (list.length > 50) list.length = 50;
    this.persistDeskNotes(list);
    this.syncStickyBoard();
    return note;
  };
  Room.prototype.toggleDeskNote = function (id) {
    var S = (!this.visit && this.S) ? this.S() : null;
    var list = loadDeskNotes(S);
    for (var i = 0; i < list.length; i++) if (list[i].id === id) { list[i].done = !list[i].done; break; }
    this.persistDeskNotes(list);
    this.syncStickyBoard();
    return list;
  };
  Room.prototype.deleteDeskNote = function (id) {
    var S = (!this.visit && this.S) ? this.S() : null;
    var list = loadDeskNotes(S).filter(function (x) { return x.id !== id; });
    this.persistDeskNotes(list);
    this.syncStickyBoard();
    return list;
  };
  Room.prototype.closeNotesModal = function () {
    if (this.notesModal) { this.notesModal.remove(); this.notesModal = null; }
  };
  Room.prototype.openNotesModal = function () {
    var self = this, pickCol = NOTE_COLS[0];
    this.closeNotesModal();
    var mk = div('position:fixed;inset:0;z-index:10026;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:16px');
    mk.id = 'petDeskNotesModal';
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closeNotesModal(); });
    var card = div('background:#fff;color:#2b2620;border-radius:20px;padding:18px;width:min(400px,100%);max-height:85dvh;display:flex;flex-direction:column;gap:10px;box-shadow:0 20px 50px rgba(0,0,0,.35)');
    var hd = div('display:flex;align-items:center;justify-content:space-between');
    hd.appendChild(div('font-size:18px;font-weight:800', '書桌便利貼'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); self.closeNotesModal(); });
    hd.appendChild(x); card.appendChild(hd);
    card.appendChild(div('font-size:12px;color:#8a7f72;margin-top:-4px', '紀錄待辦事項或重點筆記，自動儲存在本機'));

    var colRow = div('display:flex;align-items:center;gap:8px');
    var colBtns = [];
    NOTE_COLS.forEach(function (c) {
      var cb = document.createElement('button');
      cb.style.cssText = 'width:26px;height:26px;border-radius:50%;border:2px solid ' + (c === pickCol ? '#2b2620' : '#ddd') + ';background:' + c + ';cursor:pointer;padding:0';
      cb.addEventListener('click', function (e) {
        e.stopPropagation(); pickCol = c;
        colBtns.forEach(function (o) { o.b.style.border = '2px solid ' + (o.c === pickCol ? '#2b2620' : '#ddd'); });
      });
      colBtns.push({ b: cb, c: c }); colRow.appendChild(cb);
    });
    card.appendChild(colRow);

    var form = div('display:flex;gap:8px');
    var inp = document.createElement('input');
    inp.type = 'text'; inp.maxLength = 120; inp.placeholder = '寫一張便利貼…';
    inp.style.cssText = 'flex:1;min-width:0;font-size:15px;padding:10px 12px;border:1px solid #e2d9cd;border-radius:12px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit';
    ['keydown', 'keyup', 'keypress'].forEach(function (ev) { inp.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    var addBtn = document.createElement('button'); addBtn.textContent = '貼上';
    addBtn.style.cssText = 'border:0;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:700;background:#e8833a;color:#fff;cursor:pointer;font-family:inherit;flex:none';
    function doAdd() {
      if (!self.addDeskNote(inp.value, pickCol)) { self.toast('請輸入便利貼內容'); return; }
      inp.value = ''; renderList();
    }
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) doAdd(); });
    addBtn.addEventListener('click', function (e) { e.stopPropagation(); doAdd(); });
    form.appendChild(inp); form.appendChild(addBtn); card.appendChild(form);

    var listBox = div('flex:1;min-height:100px;max-height:42dvh;overflow-y:auto;display:flex;flex-direction:column;gap:8px;-webkit-overflow-scrolling:touch');
    function renderList() {
      while (listBox.firstChild) listBox.removeChild(listBox.firstChild);
      var notes = loadDeskNotes();
      if (!notes.length) {
        listBox.appendChild(div('text-align:center;color:#9a8f82;font-size:13px;padding:24px 8px;background:#fbf7f1;border-radius:12px', '還沒有便利貼，在上方寫下今天的讀書清單吧！'));
        return;
      }
      notes.forEach(function (n) {
        var row = div('display:flex;align-items:center;gap:8px;padding:10px 12px;border-radius:12px;background:' + (n.color || NOTE_COLS[0]) + ';box-shadow:0 2px 6px rgba(0,0,0,.07)');
        if (row.setAttribute) row.setAttribute('data-note-id', n.id);
        var chk = document.createElement('button');
        chk.textContent = n.done ? '✓' : '○';
        chk.style.cssText = 'width:26px;height:26px;border:0;border-radius:50%;background:rgba(43,38,32,.12);color:#2b2620;font-weight:800;cursor:pointer;flex:none;padding:0';
        chk.addEventListener('click', function (e) { e.stopPropagation(); self.toggleDeskNote(n.id); renderList(); });
        var tx = div('flex:1;min-width:0;font-size:14px;line-height:1.45;word-break:break-word;color:#2b2620' + (n.done ? ';text-decoration:line-through;opacity:.55' : ''), n.text);
        var del = document.createElement('button'); del.textContent = '✕';
        del.style.cssText = 'border:0;background:rgba(43,38,32,.1);color:#7a4e26;border-radius:8px;padding:4px 8px;font-size:12px;font-weight:700;cursor:pointer;flex:none';
        del.addEventListener('click', function (e) { e.stopPropagation(); self.deleteDeskNote(n.id); renderList(); });
        row.appendChild(chk); row.appendChild(tx); row.appendChild(del);
        listBox.appendChild(row);
      });
    }
    renderList();
    card.appendChild(listBox);
    mk.appendChild(card);
    this.el.appendChild(mk);
    this.notesModal = mk;
    return mk;
  };
  Room.prototype.closePhotoModal = function () {
    if (this.photoModal) { this.photoModal.remove(); this.photoModal = null; }
  };
  Room.prototype.openPhotoModal = function () {
    var self = this, S = this.S(), cur = isSafeRoomPhotoDataUrl(S.roomPhoto) ? String(S.roomPhoto).trim() : '';
    this.closePhotoModal();
    var mk = div('position:fixed;inset:0;z-index:10025;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:18px');
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) self.closePhotoModal(); });
    var card = div('background:#fff;color:#2b2620;border-radius:18px;padding:18px;width:min(360px,100%);box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px;text-align:center');
    card.appendChild(div('font-size:18px;font-weight:800', '牆上相框'));
    if (cur) {
      var prev = document.createElement('img');
      prev.src = cur;
      prev.style.cssText = 'width:100%;max-height:190px;object-fit:cover;border-radius:12px;border:2px solid #ece4d8';
      card.appendChild(prev);
    } else {
      card.appendChild(div('font-size:13px;color:#8a7f72;padding:12px 6px;background:#fbf7f1;border-radius:12px', '選擇一張喜歡的相片放進房間正前方的相框裡'));
    }
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.style.cssText = 'display:none';
    inp.addEventListener('change', function () {
      var file = inp.files && inp.files[0]; if (!file) return;
      var rd = new FileReader();
      rd.onload = function () {
        var raw = String(rd.result || '');
        if (!raw) return;
        if (typeof Image === 'undefined') { self.setRoomPhoto(raw); self.closePhotoModal(); return; }
        var im = new Image();
        im.onload = function () {
          try {
            var cv = document.createElement('canvas'), maxS = 480;
            var sc = Math.min(1, maxS / Math.max(im.width || 1, im.height || 1));
            cv.width = Math.max(1, Math.round((im.width || 1) * sc));
            cv.height = Math.max(1, Math.round((im.height || 1) * sc));
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            self.setRoomPhoto(cv.toDataURL('image/jpeg', 0.78));
          } catch (err) { self.setRoomPhoto(raw); }
          self.closePhotoModal();
        };
        im.onerror = function () { self.toast('讀取相片失敗'); };
        im.src = raw;
      };
      rd.readAsDataURL(file);
    });
    card.appendChild(inp);
    var row = div('display:flex;gap:8px');
    var pick = document.createElement('button');
    pick.textContent = cur ? '更換相片' : '選擇相片';
    pick.style.cssText = 'flex:1;border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:700;cursor:pointer;background:#e8833a;color:#fff;font-family:inherit';
    pick.addEventListener('click', function (e) { e.stopPropagation(); inp.click(); });
    row.appendChild(pick);
    if (cur) {
      var del = document.createElement('button');
      del.textContent = '移除';
      del.style.cssText = 'border:0;border-radius:12px;padding:11px 14px;font-size:15px;font-weight:700;cursor:pointer;background:#fbe4e3;color:#c0392b;font-family:inherit';
      del.addEventListener('click', function (e) { e.stopPropagation(); self.setRoomPhoto(''); self.closePhotoModal(); });
      row.appendChild(del);
    }
    var cl = document.createElement('button');
    cl.textContent = '關閉';
    cl.style.cssText = 'border:0;border-radius:12px;padding:11px 14px;font-size:15px;font-weight:700;cursor:pointer;background:#f1ebe3;color:#2b2620;font-family:inherit';
    cl.addEventListener('click', function (e) { e.stopPropagation(); self.closePhotoModal(); });
    row.appendChild(cl);
    card.appendChild(row);
    mk.appendChild(card);
    this.el.appendChild(mk);
    this.photoModal = mk;
  };
  Room.prototype.spawnHearts = function (x, y, z) {
    if (!I || !I.heartGeo || !this.scene) return;
    for (var i = 0; i < 3; i++) {
      var m = new T.Mesh(I.heartGeo(), new T.MeshBasicMaterial({ color: 0xf07aa0, transparent: true, opacity: 1, side: T.DoubleSide, depthWrite: false }));
      m.position.set(x + (i - 1) * 0.07, y + 0.12, z); m.scale.setScalar(0.07); m.visible = false;
      this.scene.add(m); this.hearts.push({ m: m, t: -i * 0.18 });
    }
  };
  Room.prototype.hasLivePeers = function () {
    return Object.keys(this.peers || {}).length > 0;
  };
  Room.prototype.primaryPeer = function () {
    var codes = Object.keys(this.peers || {});
    if (!codes.length) return null;
    if (!this.me || !this.me.root) return this.peers[codes[0]];
    var mp = this.me.root.position, best = null, bd = 1e9;
    for (var i = 0; i < codes.length; i++) {
      var pr = this.peers[codes[i]];
      if (!pr || !pr.root) continue;
      var d = Math.hypot(pr.root.position.x - mp.x, pr.root.position.z - mp.z);
      if (d < bd) { bd = d; best = pr; }
    }
    return best || this.peers[codes[0]];
  };
  Room.prototype.updateRoomTitle = function () {
    if (!this.titleEl) return;
    var peerCount = Object.keys(this.peers || {}).length;
    if (this.visit) {
      var hn = (this.visit && this.visit.name) || '朋友';
      var stTxt = this.hostOnline ? '屋主在線' : '拜訪中';
      this.titleEl.textContent = hn + ' 的房間（' + stTxt + (peerCount > 0 ? '・+' + peerCount + ' 訪客' : '') + '）';
    } else {
      this.titleEl.textContent = peerCount > 0 ? ('我的房間（' + peerCount + ' 位訪客在線）') : '我的房間';
    }
  };
  Room.prototype.setHostOnlineLabel = function (online) {
    if (!this.hostChar || !this.hostChar.root || !AV || !AV.label) return;
    if (this.hostChar.label && this.hostChar.root.remove) this.hostChar.root.remove(this.hostChar.label);
    var hn = (this.visit && this.visit.name) || '朋友';
    var hlb = AV.label(hn + (online ? '（屋主・在線）' : '（屋主）'), { bg: online ? 'rgba(63,143,99,.94)' : 'rgba(141,107,209,.92)' });
    if (hlb && hlb.position) hlb.position.y = 1.95;
    if (hlb && this.hostChar.root.add) this.hostChar.root.add(hlb);
    this.hostChar.label = hlb;
  };
  Room.prototype.showPeerBubble = function (peer, text) {
    if (!AV || !AV.label || !peer || !peer.root) return;
    if (peer.bub && peer.root.remove) peer.root.remove(peer.bub);
    var b = AV.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 });
    if (b && b.position) b.position.y = 2.35;
    if (b && peer.root.add) peer.root.add(b);
    peer.bub = b;
    peer.bubT = 2.4;
  };
  Room.prototype.startRoomPresence = function () {
    var self = this, d = roomDb(), S = this.S && this.S(), o = S && S.owner;
    if (!d || !o || !o.friendCode || !this.roomHostCode) return;
    var docRef = d.collection(ROOM_LIVE_COL).doc(ROOM_LIVE_PREFIX + this.roomHostCode);
    try {
      this.roomUnsub = docRef.onSnapshot(function (snap) {
        if (self.state === 'closed') return;
        var data = snap && snap.exists ? snap.data() : null;
        self.syncRoomPeers((data && data.members) || {});
      }, function () {});
    } catch (e) {}
    this.pushRoomPresence(true);
    this._presHb = setInterval(function () {
      if (self.state === 'closed') return;
      self.pruneRoomPeers();
      if (self.hasLivePeers() || Date.now() - (self._presLast || 0) >= 35000) {
        self.pushRoomPresence(true);
      }
    }, 12000);
  };
  Room.prototype.hasLivePeers = function () {
    return !!(this.hostOnline || (this.peers && Object.keys(this.peers).length > 0));
  };
  Room.prototype.pushRoomPresence = function (force) {
    var self = this, d = roomDb(), S = this.S && this.S(), o = S && S.owner;
    if (!d || !o || !o.friendCode || !this.roomHostCode || this.state === 'closed' || !this.me || !this.me.root) return;
    if (!force && !this.hasLivePeers()) return;
    var now = Date.now();
    if (!force && now - this._presLast < 550) {
      if (!this._presTimer) {
        this._presTimer = setTimeout(function () {
          self._presTimer = 0;
          if (self.state !== 'closed') self.pushRoomPresence(true);
        }, 550 - (now - this._presLast));
      }
      return;
    }
    if (this._presTimer) { clearTimeout(this._presTimer); this._presTimer = 0; }
    this._presLast = now;
    var r = this.me.root;
    var act = this._curAct || 'idle';
    if (this.mode === 'sleep') act = 'sleep';
    else if (this.mode === 'desk' && this.sess) act = this.sess.kind === 'phone' ? 'phone' : 'study';
    else if (this.meWaveT > 0 && act === 'idle') act = 'wave';
    var entry = {
      code: o.friendCode,
      name: o.name || '玩家',
      look: o.look || null,
      role: this.visit ? 'visitor' : 'host',
      x: round2(r.position.x),
      y: round2(r.position.y),
      z: round2(r.position.z),
      ry: round2(r.rotation.y),
      act: act,
      waveTs: this._myWaveTs || 0,
      waveKind: this._myWaveKind || '',
      waveTo: this._myWaveTo || '',
      petId: this._myPetId || '',
      petTs: this._myPetTs || 0,
      goldTitle: (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '',
      ts: now
    };
    this._lastSentPos = { x: entry.x, y: entry.y, z: entry.z, ry: entry.ry, act: entry.act };
    var members = {};
    members[o.friendCode] = entry;
    var docRef = d.collection(ROOM_LIVE_COL).doc(ROOM_LIVE_PREFIX + this.roomHostCode);
    try {
      docRef.set({ kind: 'pet_room_live', hostCode: this.roomHostCode, updatedTs: now, members: members }, { merge: true }).catch(function () {});
    } catch (e) {}
  };
  Room.prototype.stopRoomPresence = function () {
    if (this._presTimer) { clearTimeout(this._presTimer); this._presTimer = 0; }
    if (this._presHb) { clearInterval(this._presHb); this._presHb = 0; }
    if (this.roomUnsub) { try { this.roomUnsub(); } catch (e) {} this.roomUnsub = null; }
    var d = roomDb(), S = this.S && this.S(), o = S && S.owner;
    if (!d || !o || !o.friendCode || !this.roomHostCode) return;
    var docRef = d.collection(ROOM_LIVE_COL).doc(ROOM_LIVE_PREFIX + this.roomHostCode);
    var delVal = roomFieldDelete();
    try {
      if (delVal && typeof docRef.update === 'function') {
        var patch = { updatedTs: Date.now() };
        patch['members.' + o.friendCode] = delVal;
        docRef.update(patch).catch(function () {
          var leftM = {}; leftM[o.friendCode] = { code: o.friendCode, left: true, ts: 0 };
          docRef.set({ members: leftM, updatedTs: Date.now() }, { merge: true }).catch(function () {});
        });
      } else {
        var leftM2 = {}; leftM2[o.friendCode] = { code: o.friendCode, left: true, ts: 0 };
        docRef.set({ members: leftM2, updatedTs: Date.now() }, { merge: true }).catch(function () {});
      }
    } catch (e) {}
  };
  Room.prototype.pruneRoomPeers = function () {
    var now = Date.now(), changed = false;
    var codes = Object.keys(this.peers || {});
    for (var i = 0; i < codes.length; i++) {
      var c = codes[i], pr = this.peers[c];
      if (!pr || !pr.data || now - (pr.data.ts || 0) >= ROOM_PEER_TTL) {
        if (pr && pr.root && this.scene) this.scene.remove(pr.root);
        delete this.peers[c];
        changed = true;
      }
    }
    if (this.visit && this.hostOnline && (!this.hostLive || now - (this.hostLive.ts || 0) >= ROOM_PEER_TTL)) {
      this.hostOnline = false;
      this.hostLive = null;
      this.setHostOnlineLabel(false);
      changed = true;
    }
    if (changed) { this.updateRoomTitle(); this.syncBtns(); }
  };
  Room.prototype.syncRoomPeers = function (membersMap) {
    if (!this.scene || !AV) return;
    var hadPeers = this.hasLivePeers();
    var self = this, S = this.S && this.S(), myCode = S && S.owner ? S.owner.friendCode : '';
    var now = Date.now(), seen = {}, hostActive = false;
    Object.keys(membersMap || {}).forEach(function (k) {
      var m = membersMap[k];
      if (!m || typeof m !== 'object') return;
      var code = m.code || k;
      if (!code || code === myCode || m.left) return;
      if (!m.ts || now - m.ts >= ROOM_PEER_TTL) return;
      if (self.visit && code === self.visit.code) {
        hostActive = true;
        var wasOnline = self.hostOnline;
        self.hostOnline = true;
        self.hostLive = m;
        if (self.hostChar && self.hostChar.root && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
          root.PetLeaderboard.syncGoldSprite(self.hostChar.root, m.goldTitle || '', 2.30);
        }
        if (!wasOnline) {
          self._hostLastWaveTs = m.waveTs || 0;
          if (self.hostChar && self.hostChar.root) {
            self.hostChar.root.position.set(m.x || 0, m.y || 0, m.z || 0);
            self.hostChar.root.rotation.y = m.ry || 0;
          }
          self.setHostOnlineLabel(true);
          self.toast((m.name || (self.visit && self.visit.name) || '屋主') + ' 目前也在房間裡，可以即時互動！');
        } else if (m.waveTs && m.waveTs > self._hostLastWaveTs) {
          self._hostLastWaveTs = m.waveTs;
          var hBye = m.waveKind === 'bye';
          self.hostWaveT = 2.0;
          self.showAvatarBubble('host', hBye ? '掰掰！' : '嗨！');
          if (!hBye && self.hostChar && self.hostChar.root) {
            var hp = self.hostChar.root.position;
            self.spawnHearts(hp.x, hp.y + 1.85, hp.z);
          }
          var hnm = m.name || (self.visit && self.visit.name) || '屋主';
          self.toast(hBye ? (hnm + ' 向你揮手說掰掰！') : (hnm + ' 向你打招呼！'));
        }
        return;
      }
      seen[code] = true;
      var pr = self.peers[code];
      if (!pr) {
        var rootG = AV.build(m.look || null);
        if (I && I.enableShadows) I.enableShadows(rootG, { cast: true, receive: true });
        rootG.position.set(m.x != null ? m.x : 0, m.y || 0, m.z != null ? m.z : 2.6);
        rootG.rotation.y = m.ry != null ? m.ry : Math.PI;
        var pnm = m.name || '訪客';
        var plb = AV.label(pnm + '（訪客）', { bg: 'rgba(74,163,223,.94)' });
        if (plb && plb.position) plb.position.y = 1.95;
        if (plb && rootG.add) rootG.add(plb);
        if (m.goldTitle && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
          root.PetLeaderboard.syncGoldSprite(rootG, m.goldTitle, 2.30);
        }
        var psh = shadow(0.42, 0.22);
        rootG.add(psh);
        rootG.visible = self.mode !== 'tank';
        self.scene.add(rootG);
        pr = {
          code: code, name: pnm, role: m.role || 'visitor',
          root: rootG, A: AV.newAnim(), label: plb, shadow: psh,
          bub: null, bubT: 0, waveT: 0, data: m,
          lastWaveTs: m.waveTs || 0, lastPetTs: m.petTs || 0
        };
        self.peers[code] = pr;
        self.toast(pnm + (self.visit ? ' 也來拜訪這個房間了！' : ' 來拜訪你的房間了！'));
      } else {
        pr.data = m;
        if (m.name) pr.name = m.name;
        if (pr.root && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
          root.PetLeaderboard.syncGoldSprite(pr.root, m.goldTitle || '', 2.30);
        }
        if (m.waveTs && m.waveTs > pr.lastWaveTs) {
          pr.lastWaveTs = m.waveTs;
          var pBye = m.waveKind === 'bye';
          pr.waveT = 2.0;
          self.showPeerBubble(pr, pBye ? '掰掰！' : '嗨！');
          if (!pBye && pr.root) {
            var pp = pr.root.position;
            self.spawnHearts(pp.x, pp.y + 1.85, pp.z);
          }
          self.toast(pBye ? (pr.name + ' 向你揮手說掰掰！') : (pr.name + ' 向你打招呼！'));
        }
        if (m.petTs && m.petTs > pr.lastPetTs && m.petId) {
          pr.lastPetTs = m.petTs;
          var petEntry = self.findEntry(m.petId);
          if (petEntry && petEntry.g) {
            var ppos = petEntry.g.position, psc = (petEntry.g.userData && petEntry.g.userData.scale) || 1;
            self.spawnHearts(ppos.x, ppos.y + 0.65 * psc + 0.2, ppos.z);
            if (!self.fx) self.fx = { target: petEntry, kind: 'jump', t: 1.4 };
            self.toast(pr.name + ' 摸了' + (self.visit ? '' : '你的 ') + (petEntry.name || '寵物') + '！');
          }
        }
      }
    });
    if (this.visit && this.hostOnline && !hostActive) {
      this.hostOnline = false;
      this.hostLive = null;
      this.setHostOnlineLabel(false);
      this.toast(((this.visit && this.visit.name) || '屋主') + ' 離開房間了');
    }
    Object.keys(this.peers || {}).forEach(function (c) {
      if (!seen[c]) {
        var old = self.peers[c];
        if (old && old.root && self.scene) self.scene.remove(old.root);
        delete self.peers[c];
        if (old && old.name) self.toast(old.name + ' 離開了房間');
      }
    });
    this.updateRoomTitle();
    this.syncBtns();
    if (!hadPeers && this.hasLivePeers()) this.pushRoomPresence(true);
  };
  Room.prototype.greetPeer = function (peer, kind) {
    if (!peer) return;
    var isBye = kind === 'bye';
    this.meWaveT = 1.8;
    this.showAvatarBubble('me', isBye ? '掰掰！' : '嗨！');
    if (this.mode === 'free' && this.me && this.me.root && peer.root) {
      var dx = peer.root.position.x - this.me.root.position.x, dz = peer.root.position.z - this.me.root.position.z;
      if (dx * dx + dz * dz > 0.04) this.me.root.rotation.y = Math.atan2(dx, dz);
    }
    if (!isBye && peer.root) {
      var p = peer.root.position;
      this.spawnHearts(p.x, p.y + 1.85, p.z);
    }
    this._myWaveTs = Math.max(Date.now(), (this._myWaveTs || 0) + 1);
    this._myWaveKind = isBye ? 'bye' : 'hi';
    this._myWaveTo = peer.code || '';
    this.pushRoomPresence(true);
    this.toast(isBye ? ('向 ' + (peer.name || '訪客') + ' 揮手說掰掰！') : ('向 ' + (peer.name || '訪客') + ' 打招呼！'));
  };
  Room.prototype.petFriend = function (entry) {
    if (!entry || entry.hidden) return;
    if (this.mode === 'tank') this.exitTank();
    var pos = entry.g.position, sc = (entry.g.userData && entry.g.userData.scale) || 1;
    this.spawnHearts(pos.x, pos.y + 0.65 * sc + 0.2, pos.z);
    this.fx = { target: entry, kind: 'jump', t: 1.4 };
    if (!this.hostOnline) this.hostWaveT = Math.max(this.hostWaveT, 1.5);
    this._myPetId = entry.id || '';
    this._myPetTs = Math.max(Date.now(), (this._myPetTs || 0) + 1);
    this.pushRoomPresence(true);
    this.toast('摸了 ' + ((this.visit && this.visit.name) || '朋友') + ' 的 ' + (entry.name || '寵物') + '，牠好開心！');
  };
  Room.prototype.showAvatarBubble = function (who, text) {
    if (!AV || !AV.label) return;
    var target = who === 'host' ? this.hostChar : this.me;
    if (!target || !target.root) return;
    var key = who === 'host' ? 'hostBub' : 'meBub';
    var tKey = who === 'host' ? 'hostBubT' : 'meBubT';
    if (this[key] && target.root.remove) target.root.remove(this[key]);
    var b = AV.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 });
    if (b && b.position) b.position.y = 2.35;
    if (b && target.root.add) target.root.add(b);
    this[key] = b;
    this[tKey] = 2.4;
  };
  Room.prototype.greetHost = function (kind) {
    var isBye = kind === 'bye';
    this.meWaveT = 1.8;
    this.showAvatarBubble('me', isBye ? '掰掰！' : '嗨！');
    if (this.hostChar) {
      var p = this.hostChar.root.position;
      if (!isBye) this.spawnHearts(p.x, p.y + 1.85, p.z);
      if (!this.hostOnline) {
        this.hostWaveT = 2.0;
        this.showAvatarBubble('host', isBye ? '掰掰～' : '嗨～');
      }
    }
    this._myWaveTs = Math.max(Date.now(), (this._myWaveTs || 0) + 1);
    this._myWaveKind = isBye ? 'bye' : 'hi';
    this._myWaveTo = (this.visit && this.visit.code) || '';
    this.pushRoomPresence(true);
    var hn = (this.visit && this.visit.name) || '朋友';
    this.toast(isBye ? ('向 ' + hn + ' 揮手說掰掰！') : ('向 ' + hn + ' 打招呼！'));
  };
  Room.prototype.tap = function (x, y) {
    if (this.dOpen) { this.toggleDrawer(false); return; }
    if (!this.cam || !T.Raycaster) return;
    var rc = this.rc || (this.rc = new T.Raycaster()), nd = this.ndc || (this.ndc = new T.Vector2());
    nd.set(x / window.innerWidth * 2 - 1, -(y / window.innerHeight) * 2 + 1); rc.setFromCamera(nd, this.cam);
    if (this.mode === 'tank' && this.tk) {
      var t = this.tk.t, U = t.g.userData, wp = this.wp || (this.wp = new T.Vector3());
      (U.torso || U.upper).getWorldPosition(wp);
      if (rc.ray.distanceToPoint(wp) < 0.24 || rc.intersectObject(U.upper, true).length) this.poke(t);
      return;
    }
    if (this.world.frame && rc.intersectObject(this.world.frame, true).length) {
      if (this.visit) this.toast('這是 ' + (this.visit.name || '朋友') + ' 的牆上相框');
      else this.openPhotoModal();
      return;
    }
    if (this.world.stickyBoard && rc.intersectObject(this.world.stickyBoard, true).length) {
      if (this.visit) this.toast('這是 ' + (this.visit.name || '朋友') + ' 的書桌便利貼');
      else this.openNotesModal();
      return;
    }
    if (this.world.lamp && rc.intersectObject(this.world.lamp, true).length) {
      this.toggleLamp();
      return;
    }
    if (this.world.win && rc.intersectObject(this.world.win, true).length) {
      if (this.nearWindow()) this.toggleWindow();
      else this.toast('走近窗戶就能打開看沙灘和大海！');
      return;
    }
    if (this.world.lightSwitch && rc.intersectObject(this.world.lightSwitch, true).length) {
      if (this.visit) this.toast('這是 ' + (this.visit.name || '朋友') + ' 的室內電燈開關');
      else this.openLightModal();
      return;
    }
    if (this.world.speakers && this.world.speakers.some(function (sp) { return rc.intersectObject(sp, true).length; })) {
      this.speakerMode = this.speakerMode === 'on' ? 'party' : (this.speakerMode === 'party' ? 'off' : 'on');
      this.toast(this.speakerMode === 'party' ? '大喇叭：派對模式 🎶' : (this.speakerMode === 'off' ? '大喇叭：待機模式' : '大喇叭：立體聲開啟 🔊'));
      return;
    }
    if (this.world.xmasTree && this.world.xmasTree.visible && rc.intersectObject(this.world.xmasTree, true).length) {
      var xp = this.world.xmasTree.position;
      this.spawnHearts(xp.x, 1.85, xp.z);
      this.toast('聖誕快樂！🎄 閃亮亮的聖誕樹！');
      return;
    }
    if (this.mode !== 'free') return;
    var pCodes = Object.keys(this.peers || {});
    for (var pci = 0; pci < pCodes.length; pci++) {
      var pr = this.peers[pCodes[pci]];
      if (pr && pr.root && pr.root.visible && rc.intersectObject(pr.root, true).length) {
        this.greetPeer(pr, 'hi');
        return;
      }
    }
    if (this.visit) {
      for (var pi = 0; pi < this.pets.length; pi++) {
        var pe = this.pets[pi];
        if (!pe.hidden && rc.intersectObject(pe.g, true).length) { this.petFriend(pe); return; }
      }
      if (this.hostChar && rc.intersectObject(this.hostChar.root, true).length) { this.greetHost(); return; }
    }
    var hit = null;
    this.world.tanks.forEach(function (t) { if (!hit && !t.hidden && rc.intersectObject(t.tb, true).length) hit = t; });
    if (!hit) return;
    if (this.nearestTank() === hit) this.enterTank(hit); else this.toast('走近一點再看魚缸');
  };
  Room.prototype.poke = function (t) {
    var p = this.visit ? t.pet : root.PetCore.findPet(this.S(), t.pet.id), first = t.react <= 0, wp = new T.Vector3();
    t.react = 1.6; t.boost = 1;
    if (!first) return;
    (t.g.userData.head || t.g.userData.upper).getWorldPosition(wp);
    this.spawnHearts(wp.x, wp.y, wp.z);
    if (this.visit) {
      this.toast(((this.visit.name || '朋友') + ' 的 ') + t.pet.name + ' 開心地游過來看你！');
      return;
    }
    this.toast(t.pet.name + (p && p.happy >= 70 ? ' 游得很開心' : p && p.happy < 30 ? ' 看起來沒什麼精神' : ' 游過來看你'));
  };
  Room.prototype.tankFx = function (dt) {
    var fd = this.feed, tt = this.tt, i;
    this.world.tanks.forEach(function (t) {
      var U = t.g.userData, eat = !!(fd && fd.tank === t), j, b, u;
      t.react = Math.max(0, t.react - dt); t.boost = Math.max(0, t.boost - dt * 0.5);
      t.ph += dt * (1 + (t.react > 0 ? 2.2 : 0));
      if (U.swimFn) U.swimFn(t.ph, eat);
      if (U.outfitAnim) U.outfitAnim(tt, dt);
      t.rise += ((eat ? 1 : 0) - t.rise) * Math.min(1, dt * 2.5);
      if (U.upper) { U.upper.position.y += t.rise * 0.28; U.upper.rotation.x = -t.rise * 0.45; U.upper.rotation.z = t.react > 0 ? Math.sin(tt * 22) * 0.14 * Math.min(1, t.react) : 0; }
      if (U.head) U.head.rotation.x = -t.rise * 0.2;
      if (U.jaw) {
        if (!t.jaw0) t.jaw0 = { v: U.jaw.visible, sy: U.jaw.scale.y };
        if (t.rise > 0.5) { var oa = 0.5 + 0.5 * Math.sin(tt * 12); U.jaw.visible = true; U.jaw.scale.y = 0.01 + oa * 1.1; if (U.mouth) U.mouth.visible = oa < 0.5; }
        else { U.jaw.visible = t.jaw0.v; U.jaw.scale.y = t.jaw0.sy; if (U.mouth) U.mouth.visible = true; }
      }
      for (j = 0; j < t.bubs.length; j++) {
        b = t.bubs[j]; u = (b.userData.ph + tt * b.userData.sp * (1 + t.boost * 2.5)) % 1;
        b.position.set(0.35 * t.sc + Math.sin(tt * 3 + j * 1.7) * 0.025, t.bot + 0.1 * t.sc + u * (t.top - t.bot - 0.1 * t.sc - 0.03), 0.55 * t.sc + Math.cos(tt * 2.3 + j) * 0.02);
        b.scale.setScalar(0.6 + 0.6 * u);
      }
    });
    for (i = this.hearts.length - 1; i >= 0; i--) {
      var h = this.hearts[i]; h.t += dt;
      if (h.t >= 1.4) { this.scene.remove(h.m); this.hearts.splice(i, 1); continue; }
      h.m.visible = h.t >= 0;
      if (h.t >= 0) { h.m.position.y += dt * 0.35; h.m.material.opacity = 1 - h.t / 1.4; h.m.quaternion.copy(this.cam.quaternion); }
    }
  };
  Room.prototype.tick = function () {
    var s = this.sess; if (!s) return;
    var now = Date.now();
    if (s.run) {
      s.sec[s.kind] += (now - s.last) / 1000;
      var n = Math.floor(s.sec.study / 600) - s.paid;
      if (n > 0) {
        var add = n * STUDY_COINS, S = this.S(); s.paid += n; S.coins += add; root.PetStore.save(S); this.updCoins();
        this.toast('讀書滿 ' + (s.paid * 10) + ' 分鐘，+' + add + ' 金幣');
      }
    }
    s.last = now;
  };
  Room.prototype.togglePause = function () {
    if (!this.sess) return;
    this.tick(); this.sess.run = !this.sess.run; this.sess.last = Date.now(); this.syncBtns();
  };
  Room.prototype.openStudyStats = function () {
    this.tick();
    var live = this.sess ? (this.sess.sec.study || 0) : 0;
    if (SH && SH.openStudyStats) {
      this.statsModal = SH.openStudyStats(this.el, this.S(), live);
      return this.statsModal;
    }
    return null;
  };
  Room.prototype.endSession = function () {
    var s = this.sess; if (!s) return;
    this.tick(); this.sess = null;
    if (s.sec.study >= 1 && root.PetCore && root.PetCore.recordStudy) {
      root.PetCore.recordStudy(this.S(), s.sec.study, 'room', Date.now());
      if (root.PetStore && root.PetStore.save) root.PetStore.save(this.S());
    }
    if (this.mode === 'desk') { var o = this.world.desk.out, p = this.me.root.position; p.x = o.x; p.z = o.z; this.setMode('free'); }
    this.setStatus('');
    var earned = s.paid * STUDY_COINS;
    this.toast('讀書 ' + fmt(s.sec.study) + '・玩手機 ' + fmt(s.sec.phone) + (earned ? '・+' + earned + ' 金幣' : ''));
  };
  Room.prototype.collide = function (p, rad) {
    var b = this.world.boxes, i;
    for (i = 0; i < b.length; i++) pushOut(p, rad, b[i]);
    if (this.world.xmasTree && this.world.xmasTree.visible && this.world.xmasTree.userData && this.world.xmasTree.userData.box) {
      pushOut(p, rad, this.world.xmasTree.userData.box);
    }
    if (this.world.roomItems) {
      Object.keys(this.world.roomItems).forEach(function (k) {
        var it = this.world.roomItems[k];
        if (it && it.visible && it.userData && it.userData.box) pushOut(p, rad, it.userData.box);
      }, this);
    }
    var B = this.roomBounds();
    if (!B.expanded) {
      p.x = SH.clamp(p.x, -B.hw + 0.4, B.hw - 0.4);
      p.z = SH.clamp(p.z, -B.hd + 0.4, B.hd - 0.4);
      return;
    }
    // 擴增房間＋陽台採 T 字形碰撞：背牆落地門左右實體牆以平滑 pushOut 阻擋，避免角落瞬移或穿牆
    pushOut(p, rad, { x0: -EXP_HW - 1, x1: -1.95, z0: -EXP_HD - 0.18, z1: -EXP_HD + 0.18 });
    pushOut(p, rad, { x0: 1.95, x1: EXP_HW + 1, z0: -EXP_HD - 0.18, z1: -EXP_HD + 0.18 });
    if (p.z < -EXP_HD) {
      p.x = SH.clamp(p.x, -4.95, 4.95);
      p.z = SH.clamp(p.z, -EXP_HD - 3.15, B.hd - 0.4);
    } else {
      p.x = SH.clamp(p.x, -B.hw + 0.4, B.hw - 0.4);
      p.z = SH.clamp(p.z, -EXP_HD - 3.15, B.hd - 0.4);
    }
  };
  Room.prototype.enterExamMode = function () {
    if (this.visit || this.state === 'closed') return false;
    if (this.mode === 'toDesk' && this.want === 'study' && !this.sess) {
      var seat = this.world && this.world.desk && this.world.desk.seat;
      if (seat && this.me && this.me.root) {
        this.me.root.position.set(seat.x, 0, seat.z);
        this.me.root.rotation.y = seat.ry;
      }
      this.sess = { kind: 'study', sec: { study: 0, phone: 0 }, paid: 0, run: true, last: Date.now() };
      this.mode = 'desk';
    }
    if (!this.sess || this.sess.kind !== 'study') {
      this.toast('請先按下讀書模式');
      return false;
    }
    var self = this;
    this.tick();
    this.minimized = true;
    this.keys = {}; this.jx = 0; this.jy = 0;
    this.toggleDrawer(false);
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (this.el) this.el.style.display = 'none';
    this.unblockUi();
    document.body.style.overflow = '';
    if (root.PetStudyBridge && root.PetStudyBridge.enterExam) {
      root.PetStudyBridge.enterExam({
        source: 'room',
        label: '房間',
        getSec: function () { return self.sess ? (self.sess.sec.study || 0) : 0; },
        isPaused: function () { return !!(self.sess && !self.sess.run); },
        onTick: function () { self.tick(); },
        onReturnScene: function () { self.resumeFromExam(); },
        onEnd: function () { self.endSession(); self.close(true); }
      });
    }
    this.toast('已進入歷屆考題，讀書計時持續計算中 📖');
    return true;
  };
  Room.prototype.resumeFromExam = function () {
    if (!this.minimized || this.state === 'closed') return false;
    this.minimized = false;
    if (root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'room') {
      root.PetStudyBridge.clear();
    }
    if (root.PetUI && root.PetUI.close) root.PetUI.close();
    this.blockUi();
    document.body.style.overflow = 'hidden';
    if (this.el) this.el.style.display = '';
    this.tick();
    this.updCoins();
    this.syncBtns();
    if (this.state === 'play' && !this.raf && this.onFrame) {
      this.last = 0;
      this.raf = requestAnimationFrame(this.onFrame);
    }
    return true;
  };
  Room.prototype.frame = function (ts) {
    if (this.state !== 'play' || this.minimized) return;
    var dt = this.last ? Math.min(0.1, (ts - this.last) / 1000) : 0.016; this.last = ts;
    this.step(dt); this.ren.render(this.scene, this.cam); this.raf = requestAnimationFrame(this.onFrame);
  };
  Room.prototype.step = function (dt) {
    this.tt += dt;
    this.tick();
    var self = this, k = this.keys, r = this.me.root, bed = this.world.bed, desk = this.world.desk, jx = this.jx, jy = this.jy, act = 'idle';
    var kx = ((k.arrowright || k.d) ? 1 : 0) - ((k.arrowleft || k.a) ? 1 : 0), kz = ((k.arrowdown || k.s) ? 1 : 0) - ((k.arrowup || k.w) ? 1 : 0);
    if (k.q) this.yaw += dt * 1.8;
    if (k.e) this.yaw -= dt * 1.8;
    if (kx || kz) { var kl = Math.sqrt(kx * kx + kz * kz), kp = k.shift ? 1 : 0.6; jx = kx / kl * kp; jy = kz / kl * kp; }
    var len = Math.sqrt(jx * jx + jy * jy), mag = Math.min(1, len);
    if (mag > 0.1 && this.mode === 'tank') this.exitTank();
    if (mag > 0.1 && (this.mode === 'toBed' || this.mode === 'sleep')) this.wake();
    if (mag > 0.1 && this.mode === 'toDesk') this.setMode('free');
    if (this.mode !== 'sleep') r.position.y += -r.position.y * Math.min(1, dt * 8);
    var nt = this.mode === 'free' ? this.nearestTank() : null;
    var nd = !this.visit && this.mode === 'free' ? this.nearDesk() : false;
    var nb = !this.visit && this.mode === 'free' ? this.nearBed() : false;
    var nw = this.mode === 'free' ? this.nearWindow() : false;
    var ns = !this.visit && this.mode === 'free' ? this.nearSwitch() : false;
    var ob = this.onBalcony();
    if (nt !== this.near || nd !== this.isNearDesk || nb !== this.isNearBed || nw !== this.isNearWin || ns !== this.isNearSwitch || ob !== this._onBalcony) {
      var balcChanged = ob !== this._onBalcony;
      this.near = nt; this.isNearDesk = nd; this.isNearBed = nb; this.isNearWin = nw; this.isNearSwitch = ns; this._onBalcony = ob; this.syncBtns();
      if (balcChanged) { this.updateWallCutaway(); this.applyRoomLight(); }
    }
    if (this.mode === 'tank' && this.tk) {
      var tp0 = this.visit ? null : root.PetCore.findPet(this.S(), this.tk.t.pet.id);
      this.setStatus('觀賞 ' + (this.visit ? (this.visit.name || '朋友') + ' 的 ' : '') + this.tk.t.pet.name + (tp0 ? '・開心 ' + Math.round(tp0.happy) : ''), 'rgba(36,112,150,.88)');
    }

    if (this.mode === 'free') {
      if (mag > 0.1) {
        act = mag > 0.75 ? 'run' : 'walk';
        var sp = act === 'run' ? RUN : WALK * (0.5 + mag * 0.6), cs = Math.cos(this.yaw), sn = Math.sin(this.yaw);
        var nx = (jx * cs + jy * sn) / len, nz = (-jx * sn + jy * cs) / len;
        r.position.x += nx * sp * dt; r.position.z += nz * sp * dt;
        r.rotation.y += SH.angDiff(Math.atan2(nx, nz), r.rotation.y) * Math.min(1, dt * 10);
        this.collide(r.position, 0.35);
      }
    } else if (this.mode === 'toBed') {
      var ax = bed.side.x - r.position.x, az = bed.side.z - r.position.z, ad = Math.sqrt(ax * ax + az * az);
      if (ad > 0.08) {
        var sp0 = Math.min(WALK * 1.2, ad * 4);
        r.position.x += ax / ad * sp0 * dt; r.position.z += az / ad * sp0 * dt;
        r.rotation.y += SH.angDiff(Math.atan2(ax, az), r.rotation.y) * Math.min(1, dt * 10);
        act = 'walk';
      } else { this.setMode('sleep'); this.setStatus('睡覺中…（移動或按起床）', 'rgba(60,70,130,.85)'); }
    } else if (this.mode === 'toDesk') {
      var qx = desk.seat.x - r.position.x, qz = desk.seat.z - r.position.z, qd = Math.sqrt(qx * qx + qz * qz);
      if (qd > 0.08) {
        var sp1 = Math.min(WALK * 1.2, qd * 4);
        r.position.x += qx / qd * sp1 * dt; r.position.z += qz / qd * sp1 * dt;
        r.rotation.y += SH.angDiff(Math.atan2(qx, qz), r.rotation.y) * Math.min(1, dt * 10);
        act = 'walk';
      } else { this.sess = { kind: this.want, sec: { study: 0, phone: 0 }, paid: 0, run: true, last: Date.now() }; this.setMode('desk'); }
    }
    if (this.mode === 'desk') {
      var ss = this.sess, dk = Math.min(1, dt * 6);
      r.position.x += (desk.seat.x - r.position.x) * dk; r.position.z += (desk.seat.z - r.position.z) * dk;
      r.rotation.y += SH.angDiff(desk.seat.ry, r.rotation.y) * Math.min(1, dt * 8);
      act = ss.kind === 'phone' ? 'phone' : 'study';
      var earned2 = ss.paid * STUDY_COINS;
      this.setStatus((ss.kind === 'phone' ? '玩手機 ' : '讀書中 ') + fmt(ss.sec[ss.kind]) + (ss.run ? '' : '（暫停）') + (ss.kind === 'study' && earned2 ? '・+' + earned2 + ' 金幣' : ''),
        !ss.run ? 'rgba(90,90,100,.85)' : ss.kind === 'phone' ? 'rgba(110,80,180,.85)' : 'rgba(63,143,99,.85)');
    }
    if (this.mode === 'sleep') {
      var l = bed.lie, kk = Math.min(1, dt * 4);
      r.position.x += (l.x - r.position.x) * kk; r.position.y += (l.y - r.position.y) * kk; r.position.z += (l.z - r.position.z) * kk;
      r.rotation.y += SH.angDiff(0, r.rotation.y) * Math.min(1, dt * 6);
      act = 'sleep';
    }
    if (this.meWaveT > 0) {
      this.meWaveT = Math.max(0, this.meWaveT - dt);
      if (act === 'idle') act = 'wave';
    }
    this._curAct = act;
    AV.animate(r, this.me.A, dt, act);
    if (this.meBubT > 0) {
      this.meBubT -= dt;
      if (this.meBubT <= 0 && this.meBub) { r.remove(this.meBub); this.meBub = null; }
    }
    this.me.shadow.visible = this.mode !== 'sleep';
    var lsp = this._lastSentPos;
    if (!lsp || Math.abs(r.position.x - lsp.x) > 0.08 || Math.abs(r.position.z - lsp.z) > 0.08 || Math.abs(r.position.y - lsp.y) > 0.05 || Math.abs(SH.angDiff(r.rotation.y, lsp.ry)) > 0.14 || lsp.act !== act) {
      this.pushRoomPresence(false);
    }
    if (this.hostChar) {
      if (this.hostWaveT > 0) this.hostWaveT = Math.max(0, this.hostWaveT - dt);
      var hr = this.hostChar.root, hact = this.hostWaveT > 0 ? 'wave' : 'idle';
      if (this.hostOnline && this.hostLive) {
        var hl = this.hostLive, htx = hl.x || 0, hty = hl.y || 0, htz = hl.z || 0;
        var hex = htx - hr.position.x, hez = htz - hr.position.z, hed = Math.sqrt(hex * hex + hez * hez);
        if (hed > 4.5) { hr.position.x = htx; hr.position.z = htz; }
        else if (hed > 0.04) {
          var hsp = Math.min(hed * 4.2, RUN);
          hr.position.x += hex / hed * hsp * dt; hr.position.z += hez / hed * hsp * dt;
          if (hed > 0.14 && hl.act !== 'sleep' && hl.act !== 'study' && hl.act !== 'phone') hact = hed > 1.8 ? 'run' : 'walk';
        }
        hr.position.y += (hty - hr.position.y) * Math.min(1, dt * 8);
        if (typeof hl.ry === 'number') hr.rotation.y += SH.angDiff(hl.ry, hr.rotation.y) * Math.min(1, dt * 8);
        if (hl.act === 'sleep' || hl.act === 'study' || hl.act === 'phone') hact = hl.act;
        else if (this.hostWaveT > 0 || hl.act === 'wave') hact = 'wave';
      } else {
        var hdx = r.position.x - hr.position.x, hdz = r.position.z - hr.position.z;
        if (hdx * hdx + hdz * hdz > 0.04) {
          hr.rotation.y += SH.angDiff(Math.atan2(hdx, hdz), hr.rotation.y) * Math.min(1, dt * 3);
        }
      }
      if (this.hostChar.shadow) this.hostChar.shadow.visible = hact !== 'sleep';
      AV.animate(hr, this.hostChar.A, dt, hact);
      if (this.hostBubT > 0) {
        this.hostBubT -= dt;
        if (this.hostBubT <= 0 && this.hostBub) { hr.remove(this.hostBub); this.hostBub = null; }
      }
    }
    var peerCodes = Object.keys(this.peers || {});
    for (var pki = 0; pki < peerCodes.length; pki++) {
      var peer = this.peers[peerCodes[pki]];
      if (!peer || !peer.root || !peer.data) continue;
      if (peer.waveT > 0) peer.waveT = Math.max(0, peer.waveT - dt);
      var pd = peer.data, pr = peer.root, ptx0 = pd.x || 0, pty0 = pd.y || 0, ptz0 = pd.z || 0;
      var pex = ptx0 - pr.position.x, pez = ptz0 - pr.position.z, ped = Math.sqrt(pex * pex + pez * pez);
      var ract = peer.waveT > 0 ? 'wave' : (pd.act || 'idle');
      if (ped > 4.5) { pr.position.x = ptx0; pr.position.z = ptz0; }
      else if (ped > 0.04) {
        var rsp = Math.min(ped * 4.2, RUN);
        pr.position.x += pex / ped * rsp * dt; pr.position.z += pez / ped * rsp * dt;
        if (ped > 0.14 && ract !== 'sleep' && ract !== 'study' && ract !== 'phone') ract = ped > 1.8 ? 'run' : 'walk';
      }
      pr.position.y += (pty0 - pr.position.y) * Math.min(1, dt * 8);
      if (typeof pd.ry === 'number') pr.rotation.y += SH.angDiff(pd.ry, pr.rotation.y) * Math.min(1, dt * 8);
      if (peer.shadow) peer.shadow.visible = ract !== 'sleep';
      AV.animate(pr, peer.A, dt, ract);
      if (peer.bubT > 0) {
        peer.bubT -= dt;
        if (peer.bubT <= 0 && peer.bub) { pr.remove(peer.bub); peer.bub = null; }
      }
    }
    if (this.world.xmasTree && this.world.xmasTree.visible && this.world.xmasTree.userData) {
      var xu = this.world.xmasTree.userData;
      if (xu.star) xu.star.rotation.y = this.tt * 1.1;
      if (xu.bulbs) {
        for (var xbi = 0; xbi < xu.bulbs.length; xbi++) {
          var xb = xu.bulbs[xbi];
          var tw = 0.65 + 0.45 * Math.sin(this.tt * 3.8 + xb.phase);
          if (xb.mesh && xb.mesh.scale) xb.mesh.scale.setScalar(0.85 + 0.30 * tw);
        }
      }
      if (xu.light) xu.light.intensity = 0.62 + 0.22 * Math.sin(this.tt * 2.4);
    }

    var sleeping = this.mode === 'sleep', deskRest = this.mode === 'desk' ? { t: desk.pet, f: desk.seat } : null;
    var fd = this.feed, fx = this.fx, pfd = null;
    if (fd) {
      fd.t -= dt;
      if (fd.tank) fd.obj.position.y = fd.tank.top + 0.03 - Math.min(1, (1 - fd.t / fd.tot) * 2) * 0.1 - (1 - fd.t / fd.tot) * 0.04;
      var ff = fd.obj.userData && fd.obj.userData.food, lf = Math.max(0.05, fd.t / fd.tot);
      if (ff) ff.scale.setScalar(lf); else fd.obj.scale.setScalar(lf);
      if (fd.t <= 0) { this.scene.remove(fd.obj); this.feed = null; fd = null; }
    }
    if (fd && !fd.tank) pfd = fd;
    if (fx) { fx.t -= dt; if (fx.t <= 0) { this.fx = null; fx = null; } }
    var pets = this.pets, n = pets.length, pi, pj;
    for (pi = 0; pi < n; pi++) {
      var entry = pets[pi], pet = entry.g;
      var isFd = !!(pfd && pfd.target === entry && (!pfd.targetId || pfd.targetId === entry.id)), myFx = fx && fx.target === entry ? fx : null;
      var pact = 'idle', arrived = false, down = false;
      if (sleeping && entry.bedState === 'floor') entry.bedState = 'toEdge';

      if (entry.bedState === 'jumpUp' || entry.bedState === 'jumpDown') {
        var jp = entry.jump;
        jp.t += dt;
        var u = Math.min(1, jp.t / jp.dur), sm = u * u * (3 - 2 * u);
        pet.position.x = jp.x0 + (jp.x1 - jp.x0) * sm;
        pet.position.z = jp.z0 + (jp.z1 - jp.z0) * sm;
        pet.position.y = jp.y0 + (jp.y1 - jp.y0) * sm + Math.sin(u * Math.PI) * 0.45;
        var jdx = jp.x1 - jp.x0, jdz = jp.z1 - jp.z0;
        if (jdx * jdx + jdz * jdz > 1e-6) pet.rotation.y += SH.angDiff(Math.atan2(jdx, jdz), pet.rotation.y) * Math.min(1, dt * 12);
        entry.groundY = entry.bedState === 'jumpUp' ? (u > 0.35 ? jp.y1 : 0) : (u < 0.65 ? jp.y0 : 0);
        pact = 'walk';
        if (u >= 1) {
          pet.position.set(jp.x1, jp.y1, jp.z1);
          entry.groundY = jp.y1;
          entry.jump = null;
          entry.bedState = entry.bedState === 'jumpUp' ? 'onBed' : 'floor';
        }
      } else if (entry.bedState === 'onBed') {
        var slot = bedSlot(bed, pi, n), bk2 = Math.min(1, dt * 6);
        pet.position.x += (slot.x - pet.position.x) * bk2;
        pet.position.z += (slot.z - pet.position.z) * bk2;
        pet.position.y = slot.y;
        entry.groundY = slot.y;
        pet.rotation.y += SH.angDiff(0, pet.rotation.y) * Math.min(1, dt * 4);
        down = true;
      } else if (entry.bedState === 'toEdge') {
        var edge = bedEdgeSlot(bed, pi, n);
        var edx = edge.x - pet.position.x, edz = edge.z - pet.position.z, edd = Math.sqrt(edx * edx + edz * edz);
        entry.groundY = 0; pet.position.y = 0;
        if (edd > 0.35) {
          pact = edd > 3 ? 'run' : 'walk';
          var esp = Math.min(edd * 2.2, pact === 'run' ? RUN : WALK * 1.05);
          pet.position.x += edx / edd * esp * dt; pet.position.z += edz / edd * esp * dt;
          pet.rotation.y += SH.angDiff(Math.atan2(edx, edz), pet.rotation.y) * Math.min(1, dt * 8);
        } else {
          var slot0 = bedSlot(bed, pi, n);
          entry.bedState = 'jumpUp';
          entry.jump = { t: 0, dur: 0.45, x0: pet.position.x, y0: 0, z0: pet.position.z, x1: slot0.x, y1: slot0.y, z1: slot0.z };
        }
      } else {
        var hold = isFd || (!!myFx && (myFx.kind === 'spin' || myFx.kind === 'down'));
        entry.groundY = 0;
        if (isFd) {
          pact = 'eat';
          pet.rotation.y += SH.angDiff(pfd.face, pet.rotation.y) * Math.min(1, dt * 6);
        } else if (hold) {
          if (myFx.kind === 'spin') pet.rotation.y += dt * 4;
        } else {
          var ptx, ptz, anchor = (this.visit && this.hostChar) ? this.hostChar.root : r;
          var roaming = !this.visit && this.petMoveMode === 'roam';
          if (roaming) {
            if (!entry._roam) entry._roam = this.pickRoamTarget(entry, pfd);
            var rm = entry._roam;
            if (rm.wait > 0) {
              rm.wait -= dt;
              arrived = true;
              pact = 'idle';
              if (rm.wait <= 0) { entry._roam = this.pickRoamTarget(entry, pfd); rm = entry._roam; }
            }
            ptx = rm.x; ptz = rm.z;
          } else if (deskRest) {
            ptx = deskRest.t.x - Math.floor(pi / 2) * 0.8; ptz = deskRest.t.z + (pi % 2) * 0.85;
          } else {
            var ring = Math.floor(pi / 4), inRing = Math.min(4, n - ring * 4), posInRing = (pi % 4) - (inRing - 1) / 2;
            var bk = (this.visit ? 0 : anchor.rotation.y + 2.4) + posInRing * 0.72, fdist = 1.15 + ring * 0.85;
            ptx = anchor.position.x + Math.sin(bk) * fdist; ptz = anchor.position.z + Math.cos(bk) * fdist;
          }
          // 單隻寵物進食時，其他寵物主動禮讓並與食物碗保持距離，避免圍著碗看起來一起吃
          if (pfd && pfd.bowlX != null && pfd.bowlZ != null) {
            var bdx = ptx - pfd.bowlX, bdz = ptz - pfd.bowlZ, bdd = Math.hypot(bdx, bdz);
            if (bdd < 1.35) {
              var bnx = bdd > 1e-4 ? bdx / bdd : Math.cos(pi * 1.7 + 0.5);
              var bnz = bdd > 1e-4 ? bdz / bdd : Math.sin(pi * 1.7 + 0.5);
              ptx = pfd.bowlX + bnx * 1.45;
              ptz = pfd.bowlZ + bnz * 1.45;
              if (roaming && entry._roam) { entry._roam.x = ptx; entry._roam.z = ptz; }
            }
          }
          var dx = ptx - pet.position.x, dz = ptz - pet.position.z, dd = Math.sqrt(dx * dx + dz * dz);
          arrived = dd <= 0.25;
          if (roaming && entry._roam) {
            if (arrived) {
              if (entry._roam.wait <= 0) entry._roam.wait = 2.0 + Math.random() * 3.2;
              entry._roam.moveT = 0;
            } else if (entry._roam.wait <= 0) {
              entry._roam.moveT = (entry._roam.moveT || 0) + dt;
              if (entry._roam.moveT > 4.5) {
                entry._roam = this.pickRoamTarget(entry, pfd);
              } else {
                pact = entry._roam.run ? 'run' : 'walk';
                var rsp2 = entry._roam.run ? RUN * 0.72 : WALK * 0.68;
                var psp2 = Math.min(dd * 2.0, rsp2);
                pet.position.x += dx / dd * psp2 * dt; pet.position.z += dz / dd * psp2 * dt;
                pet.rotation.y += SH.angDiff(Math.atan2(dx, dz), pet.rotation.y) * Math.min(1, dt * 7);
              }
            }
          } else if (!arrived) {
            pact = dd > 3 ? 'run' : 'walk';
            var psp = Math.min(dd * 2.2, pact === 'run' ? RUN : WALK * 1.05);
            pet.position.x += dx / dd * psp * dt; pet.position.z += dz / dd * psp * dt;
            pet.rotation.y += SH.angDiff(Math.atan2(dx, dz), pet.rotation.y) * Math.min(1, dt * 8);
          } else {
            var lookTgt = (myFx && myFx.kind === 'jump') ? r.position : (deskRest ? deskRest.f : r.position);
            pet.rotation.y += SH.angDiff(Math.atan2(lookTgt.x - pet.position.x, lookTgt.z - pet.position.z), pet.rotation.y) * Math.min(1, dt * 3);
          }
        }
        down = (!roaming && !!deskRest && arrived) || (!!myFx && myFx.kind === 'down') || (roaming && arrived && !!(entry._roam && entry._roam.restDown));
        pet.position.y = myFx && myFx.kind === 'jump' ? Math.abs(Math.sin(this.tt * 9)) * 0.25 : 0;
      }
      entry._pact = pact; entry._arr = arrived; entry._down = down;
    }
    for (pi = 0; pi < n; pi++) {
      for (pj = pi + 1; pj < n; pj++) {
        var ea = pets[pi], eb = pets[pj];
        if (ea.bedState !== 'floor' || eb.bedState !== 'floor') continue;
        var pa = ea.g.position, pb = eb.g.position;
        var af = !!(pfd && pfd.target === ea && (!pfd.targetId || pfd.targetId === ea.id));
        var bf = !!(pfd && pfd.target === eb && (!pfd.targetId || pfd.targetId === eb.id));
        var sx = pb.x - pa.x, sz = pb.z - pa.z, sd2 = sx * sx + sz * sz, minD = (af || bf) ? 1.15 : 0.65;
        if (sd2 < minD * minD) {
          var sd = Math.sqrt(sd2) || 0.01, ux = sd2 > 1e-6 ? sx / sd : 1, uz = sd2 > 1e-6 ? sz / sd : 0, gap = minD - sd;
          if (!af && !bf) { pa.x -= ux * gap * 0.5; pa.z -= uz * gap * 0.5; pb.x += ux * gap * 0.5; pb.z += uz * gap * 0.5; }
          else if (!af) { pa.x -= ux * gap; pa.z -= uz * gap; }
          else if (!bf) { pb.x += ux * gap; pb.z += uz * gap; }
        }
      }
    }
    if (pfd && pfd.bowlX != null && pfd.bowlZ != null) {
      for (pi = 0; pi < n; pi++) {
        var ne = pets[pi];
        if (ne.bedState !== 'floor' || (pfd.target === ne && (!pfd.targetId || pfd.targetId === ne.id))) continue;
        var np = ne.g.position, nbx = np.x - pfd.bowlX, nbz = np.z - pfd.bowlZ, nbd = Math.hypot(nbx, nbz);
        if (nbd < 1.35) {
          var nux = nbd > 1e-4 ? nbx / nbd : Math.cos(pi * 1.7 + 0.5);
          var nuz = nbd > 1e-4 ? nbz / nbd : Math.sin(pi * 1.7 + 0.5);
          np.x = pfd.bowlX + nux * 1.35;
          np.z = pfd.bowlZ + nuz * 1.35;
        }
      }
    }
    for (pi = 0; pi < n; pi++) {
      var ep = pets[pi], gp = ep.g, gsc = (gp.userData && gp.userData.scale) || 1;
      if (ep.bedState === 'floor' || ep.bedState === 'toEdge') this.collide(gp.position, 0.2 + gsc * 0.2);
      if (ep.shadow) ep.shadow.position.y = 0.03 + (ep.groundY - gp.position.y) / gsc;
      SH.petPose(gp, ep.ps, dt, ep._pact, ep._down);
    }
    this.tankFx(dt);

    // 窗扇平順開合與窗外沙灘大海／時間天空即時更新
    var wu = this.world && this.world.win && this.world.win.userData;
    if (wu) {
      this.winOpenK += ((this.winOpen ? 1 : 0) - this.winOpenK) * Math.min(1, dt * 6);
      if (wu.leftSash) wu.leftSash.rotation.y = this.winOpenK * 1.15;
      if (wu.rightSash) wu.rightSash.rotation.y = -this.winOpenK * 1.15;
      this.winAnimT = (this.winAnimT || 0) + dt;
      if (this.winAnimT >= 0.25) { this.winAnimT = 0; this.updateWindowVista(); }
    }
    // 3D 沙灘與海洋遠景動態效果（浪花拍岸、海面波光、帆船起伏、雲朵飄移、椰子樹搖曳）
    if (this.world && this.world.beachScene && this.world.beachScene.visible && this.world.beachScene.userData) {
      var bu2 = this.world.beachScene.userData, bt = this.tt || 0;
      if (bu2.waves) {
        for (var wvi2 = 0; wvi2 < bu2.waves.length; wvi2++) {
          var wv2 = bu2.waves[wvi2];
          var s2 = Math.sin(bt * 1.35 + wv2.phase);
          wv2.grp.position.z = wv2.baseZ + s2 * 0.72;
          if (wv2.mat) wv2.mat.opacity = Math.max(0.18, wv2.baseOp * (0.68 + 0.32 * s2));
        }
      }
      if (bu2.shimmer) {
        for (var shi2 = 0; shi2 < bu2.shimmer.length; shi2++) {
          var sh2 = bu2.shimmer[shi2];
          sh2.mesh.scale.x = 0.85 + 0.25 * Math.sin(bt * 2.4 + sh2.phase);
        }
      }
      if (bu2.boats) {
        for (var bti = 0; bti < bu2.boats.length; bti++) {
          var bo = bu2.boats[bti];
          bo.grp.position.y = bo.baseY + Math.sin(bt * 1.4 + bo.phase) * 0.14;
          bo.grp.rotation.z = Math.sin(bt * 1.1 + bo.phase) * 0.055;
          bo.grp.position.x = bo.baseX + Math.sin(bt * 0.12 + bo.phase) * 2.4;
        }
      }
      if (bu2.clouds) {
        for (var cli = 0; cli < bu2.clouds.length; cli++) {
          var cl2 = bu2.clouds[cli];
          var cx2 = ((cl2.baseX + bt * cl2.speed + 75) % 150) - 75;
          cl2.grp.position.x = cx2;
        }
      }
      if (bu2.palms) {
        for (var pli2 = 0; pli2 < bu2.palms.length; pli2++) {
          var pm2 = bu2.palms[pli2];
          pm2.crown.rotation.z = Math.sin(bt * 1.2 + pm2.phase) * 0.045;
          pm2.crown.rotation.x = Math.cos(bt * 0.9 + pm2.phase) * 0.03;
        }
      }
    }

    this.dim += ((sleeping ? 0.55 : 1) - this.dim) * Math.min(1, dt * 3);
    this.applyRoomLight();

    // 左右直立大喇叭重低音律動與 LED 節奏燈效
    if (this.world && this.world.speakers) {
      var hasPartyPet = this.pets.some(function (pe) { return pe.g && pe.g.userData && pe.g.userData.outfitTag === 'party'; });
      var spkMode = this.speakerMode === 'off' ? 'off' : ((this.partyMode || this.speakerMode === 'party' || hasPartyPet) ? 'party' : 'on');
      var spkCols = [0xff2a85, 0x00e5ff, 0xffe600, 0x39ff14, 0xb537ff, 0xff6b00];
      var beat = spkMode === 'off' ? 0 : Math.pow(0.5 + 0.5 * Math.sin(this.tt * (spkMode === 'party' ? 11.5 : 6.2)), 2);
      var colIdx = Math.floor(this.tt * 3.5) % spkCols.length;
      for (var ski = 0; ski < this.world.speakers.length; ski++) {
        var su = this.world.speakers[ski].userData;
        if (!su) continue;
        var wfs = su.woofers || [];
        for (var wi = 0; wi < wfs.length; wi++) {
          var amp = spkMode === 'party' ? 0.024 : 0.011;
          var p = beat * (wi === 0 ? 1 : 0.72);
          wfs[wi].position.z = 0.252 + p * amp;
          wfs[wi].scale.set(1 + p * 0.04, 1 + p * 0.04, 1);
        }
        var rms = su.ringMats || [];
        for (var ri = 0; ri < rms.length; ri++) {
          var rHex = spkMode === 'off' ? 0x2a303c : (spkMode === 'party' ? spkCols[(colIdx + ski * 2 + ri) % spkCols.length] : (ri === 0 ? 0x00e5ff : 0x5c8eff));
          if (rms[ri].color && typeof rms[ri].color.set === 'function') rms[ri].color.set(rHex);
          else rms[ri].color = rHex;
        }
        var eqs = su.eqBars || [];
        var lit = spkMode === 'off' ? 0 : Math.min(eqs.length, Math.max(1, Math.round((0.35 + 0.65 * beat) * eqs.length)));
        for (var ei = 0; ei < eqs.length; ei++) {
          var eHex = ei < lit ? eqs[ei].baseColor : 0x222630;
          if (eqs[ei].mat.color && typeof eqs[ei].mat.color.set === 'function') eqs[ei].mat.color.set(eHex);
          else eqs[ei].mat.color = eHex;
        }
      }
    }

    // 睡覺時棉被覆蓋在人身上（人在被子底下），起床時收平
    if (this.world && this.world.quiltCover) {
      this.sleepCoverK += ((sleeping ? 1 : 0) - this.sleepCoverK) * Math.min(1, dt * 5);
      this.world.quiltCover.visible = this.sleepCoverK > 0.02;
      this.world.quiltCover.scale.y = 0.15 + 0.85 * this.sleepCoverK;
    }

    var focus = r.position, dist = this.camDist, ph = this.pitch, fh = 1.0, yw = this.yaw, tkv = this.mode === 'tank' ? this.tk : null;
    if (this.firstPerson && !tkv) {
      r.visible = false;
      var eyeY = this.mode === 'sleep' ? 1.02 : (this.mode === 'study' || this.mode === 'phone' ? 1.32 : 1.56);
      var fpA = 1 - Math.exp(-dt * 16);
      this.camPos.x += (r.position.x - this.camPos.x) * fpA;
      this.camPos.y += (eyeY - this.camPos.y) * fpA;
      this.camPos.z += (r.position.z - this.camPos.z) * fpA;
      var ldx = -Math.sin(this.yaw) * Math.cos(this.fpPitch);
      var ldy = Math.sin(this.fpPitch);
      var ldz = -Math.cos(this.yaw) * Math.cos(this.fpPitch);
      this.lookAt.set(this.camPos.x + ldx * 5, this.camPos.y + ldy * 5, this.camPos.z + ldz * 5);
      this.updateWallCutaway();
      this.cam.position.copy(this.camPos); this.cam.lookAt(this.lookAt);
    } else {
      r.visible = true;
      if (tkv) {
        var gl = tkv.goal, kg = Math.min(1, dt * 6);
        if (gl) { tkv.yaw += SH.angDiff(gl.yaw, tkv.yaw) * kg; tkv.pitch += (gl.pitch - tkv.pitch) * kg; tkv.dist += (gl.dist - tkv.dist) * kg; }
        focus = { x: tkv.t.x, z: tkv.t.z }; fh = tkv.t.cy; yw = tkv.yaw; ph = tkv.pitch; dist = tkv.dist * (this.cam.aspect < 1 ? 1.3 : 1);
      }
      var rawCy = fh + Math.sin(ph) * dist;
      var cx = focus.x + Math.sin(yw) * Math.cos(ph) * dist, cz = focus.z + Math.cos(yw) * Math.cos(ph) * dist, cy = Math.max(0.42, rawCy);
      var lookLiftY = Math.max(0, cy - rawCy);
      var targetLookX = focus.x, targetLookY = fh + lookLiftY, targetLookZ = focus.z;
      var inRoomClamp = null;
      // 在陽台第三人稱看海時，限制攝影機停在陽台邊緣而不退回室內傢俱後面造成遮擋
      if (!tkv && this.onBalcony()) {
        var maxCamZ = -EXP_HD + 0.15;
        if (cz > maxCamZ && cz > focus.z + 0.05) {
          var frac = Math.max(0.25, (maxCamZ - focus.z) / (cz - focus.z));
          cx = focus.x + (cx - focus.x) * frac;
          cz = maxCamZ;
          cy = Math.max(ph < 0 ? 0.55 : 1.65, fh + (cy - fh) * frac);
        }
      } else if (!tkv && this.isExpanded()) {
        // 升級大房間室內第三人稱攝影機防穿牆／防穿天花板（貼牆時平滑轉為平視室內並隱藏貼鏡角色，避免放大頭頂）
        var rb = this.roomBounds();
        var pad = 0.22;
        var minX = -rb.hw + pad, maxX = rb.hw - pad;
        var minZ = -rb.hd + pad, maxZ = rb.hd - pad;
        var minY = ph < 0 ? 0.42 : 0.95;
        var maxY = 3.35;
        var dx = cx - focus.x, dy = cy - fh, dz = cz - focus.z, ct = 1;
        if (cx > maxX && dx > 1e-4) ct = Math.min(ct, (maxX - focus.x) / dx);
        if (cx < minX && dx < -1e-4) ct = Math.min(ct, (minX - focus.x) / dx);
        if (cz > maxZ && dz > 1e-4) ct = Math.min(ct, (maxZ - focus.z) / dz);
        if (cz < minZ && dz < -1e-4) ct = Math.min(ct, (minZ - focus.z) / dz);
        if (cy > maxY && dy > 1e-4) ct = Math.min(ct, (maxY - fh) / dy);
        ct = Math.max(0.0, Math.min(1, ct));
        cx = Math.max(minX, Math.min(maxX, focus.x + dx * ct));
        cz = Math.max(minZ, Math.min(maxZ, focus.z + dz * ct));
        cy = Math.max(minY, Math.min(maxY, fh + dy * ct));
        var hDist = Math.hypot(cx - focus.x, cz - focus.z);
        if (hDist < 1.25) {
          var closeK = 1 - Math.max(0, hDist) / 1.25;
          cy = cy + (1.48 - cy) * closeK;
          var fwdX = -Math.sin(yw), fwdZ = -Math.cos(yw);
          targetLookX = focus.x + fwdX * 3.2 * closeK;
          targetLookY = fh + (1.32 - fh) * closeK + lookLiftY;
          targetLookZ = focus.z + fwdZ * 3.2 * closeK;
        }
        inRoomClamp = { minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ, minY: minY, maxY: maxY };
      }
      var a = 1 - Math.exp(-dt * 8);
      this.camPos.x += (cx - this.camPos.x) * a; this.camPos.y += (cy - this.camPos.y) * a; this.camPos.z += (cz - this.camPos.z) * a;
      if (inRoomClamp) {
        this.camPos.x = Math.max(inRoomClamp.minX, Math.min(inRoomClamp.maxX, this.camPos.x));
        this.camPos.y = Math.max(inRoomClamp.minY, Math.min(inRoomClamp.maxY, this.camPos.y));
        this.camPos.z = Math.max(inRoomClamp.minZ, Math.min(inRoomClamp.maxZ, this.camPos.z));
        if (Math.hypot(this.camPos.x - focus.x, this.camPos.z - focus.z) < 1.05) r.visible = false;
      }
      this.lookAt.x += (targetLookX - this.lookAt.x) * a; this.lookAt.y += (targetLookY - this.lookAt.y) * a; this.lookAt.z += (targetLookZ - this.lookAt.z) * a;
      this.updateWallCutaway();
      this.cam.position.copy(this.camPos); this.cam.lookAt(this.lookAt);
    }
    if (this.hint && this.tt > 7) { this.hint.remove(); this.hint = null; }
  };
  Room.prototype.setFirstPerson = function (on) {
    this.firstPerson = !!on;
    if (this.firstPerson && this.me && this.me.root) {
      if (this.mode === 'tank') this.exitTank();
      this.yaw = this.me.root.rotation.y + Math.PI;
      this.fpPitch = 0;
    }
    if (this.me && this.me.root) this.me.root.visible = !this.firstPerson;
    if (this.camModeBtn) {
      this.camModeBtn.textContent = this.firstPerson ? '第三人稱' : '第一人稱';
      this.camModeBtn.style.background = this.firstPerson ? 'rgba(232,131,58,.9)' : 'rgba(30,26,22,.58)';
      if (this.camModeBtn.setAttribute) this.camModeBtn.setAttribute('data-cam-mode', this.firstPerson ? '1p' : '3p');
    }
    this.updateWallCutaway();
    return this.firstPerson;
  };
  Room.prototype.toggleFirstPerson = function () {
    var next = this.setFirstPerson(!this.firstPerson);
    this.toast(next ? '已切換為第一人稱視角' : '已切換為第三人稱視角');
    return next;
  };
  Room.prototype.syncPetModeBtn = function () {
    if (!this.petModeBtn) return;
    var roam = this.petMoveMode === 'roam';
    this.petModeBtn.textContent = roam ? '🐾 自由活動' : '🐾 跟隨主人';
    this.petModeBtn.style.background = roam ? 'rgba(63,143,99,.9)' : 'rgba(232,131,58,.9)';
    if (this.petModeBtn.setAttribute) this.petModeBtn.setAttribute('data-pet-move-mode', roam ? 'roam' : 'follow');
  };
  Room.prototype.pickRoamTarget = function (entry, pfd) {
    var boxes = (this.world && this.world.boxes) || [];
    var B = this.roomBounds();
    var x = 0, z = 0.5, tries, ok, candX, candZ, bi, b;
    var px = entry && entry.g ? entry.g.position.x : 0;
    var pz = entry && entry.g ? entry.g.position.z : 0;
    for (tries = 0; tries < 16; tries++) {
      candX = (Math.random() * 2 - 1) * (B.hw - 0.9);
      candZ = (Math.random() * 2 - 1) * (B.hd - 0.9);
      if (Math.hypot(candX - px, candZ - pz) < 1.1 && tries < 10) continue;
      ok = true;
      for (bi = 0; bi < boxes.length; bi++) {
        b = boxes[bi];
        if (candX >= b.x0 - 0.45 && candX <= b.x1 + 0.45 && candZ >= b.z0 - 0.45 && candZ <= b.z1 + 0.45) { ok = false; break; }
      }
      if (ok && pfd && pfd.bowlX != null && pfd.bowlZ != null && Math.hypot(candX - pfd.bowlX, candZ - pfd.bowlZ) < 1.45) ok = false;
      if (ok) { x = candX; z = candZ; break; }
    }
    return { x: x, z: z, wait: 0, moveT: 0, run: Math.random() < 0.22, restDown: Math.random() < 0.25 };
  };
  Room.prototype.setPetMoveMode = function (mode) {
    var next = mode === 'roam' ? 'roam' : 'follow';
    this.petMoveMode = next;
    if (!this.visit) {
      try { if (root.localStorage) root.localStorage.setItem('ntuvm_room_pet_mode', next); } catch (e) {}
    }
    for (var i = 0; i < this.pets.length; i++) {
      this.pets[i]._roam = next === 'roam' ? this.pickRoamTarget(this.pets[i], this.feed && !this.feed.tank ? this.feed : null) : null;
    }
    this.syncPetModeBtn();
    return next;
  };
  Room.prototype.togglePetMoveMode = function () {
    var next = this.setPetMoveMode(this.petMoveMode === 'roam' ? 'follow' : 'roam');
    this.toast(next === 'roam' ? '動物已切換為：自由活動' : '動物已切換為：跟隨主人');
    return next;
  };
  Room.prototype.updateWallCutaway = function () {
    var w = this.world && this.world.walls;
    if (!w || !this.camPos) return;
    var bDoor = this.world && this.world.balconyDoor;
    if (this.firstPerson && this.mode !== 'tank') {
      if (w.front) w.front.visible = true;
      if (w.back) w.back.visible = true;
      if (w.left) w.left.visible = true;
      if (w.right) w.right.visible = true;
      if (bDoor) bDoor.visible = true;
      return;
    }
    var B = this.roomBounds();
    var p = this.camPos, m = 0.15;
    var onBalc = this.onBalcony();
    if (w.front) w.front.visible = p.z < B.hd - m;
    if (w.back) w.back.visible = !onBalc && (p.z > -B.hd + m);
    if (bDoor) bDoor.visible = !onBalc;
    if (w.left) w.left.visible = p.x > -B.hw + m;
    if (w.right) w.right.visible = p.x < B.hw - m;
  };
  Room.prototype.close = function (silent) {
    if (this.state === 'closed') return;
    if (this.minimized && root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'room') {
      root.PetStudyBridge.clear();
    }
    this.minimized = false;
    this.closePhotoModal();
    this.closeNotesModal();
    this.closeLightModal();
    this.closeRoomEditor();
    if (this.statsModal) { this.statsModal.remove(); this.statsModal = null; }
    this.stopRoomPresence();
    this.endSession(); this.state = 'closed';
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku); window.removeEventListener('blur', this.onBlur);
    if (this.onLbTitle) window.removeEventListener('petleaderboard:title', this.onLbTitle);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unblockUi();
    if (this._renderCtx && typeof this._renderCtx.dispose === 'function') this._renderCtx.dispose();
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow;
    current = null;
    if (!silent && root.PetUI) root.PetUI.open();
  };

  var current = null;
  function start(petId) {
    if (current) {
      if (current.minimized) current.resumeFromExam();
      return;
    }
    SH = root.PetLobby && root.PetLobby.shared;
    if (!SH) { if (root.PetUI) root.PetUI.toast('房間需要先更新 pet-lobby.js（shared 匯出）'); return; }
    if (root.PetUI) root.PetUI.close();
    current = new Room(petId); current.open();
  }
  function visit(visitInfo) {
    if (!visitInfo) return;
    if (current) {
      if (current.visit && current.visit.code === visitInfo.code) return;
      current.close(true);
    }
    if (root.PetLobby && root.PetLobby.current && root.PetLobby.current()) root.PetLobby.current().close();
    SH = root.PetLobby && root.PetLobby.shared;
    if (!SH) { if (root.PetUI) root.PetUI.toast('房間需要先更新 pet-lobby.js（shared 匯出）'); return; }
    if (root.PetUI) root.PetUI.close();
    current = new Room('', visitInfo); current.open();
  }
  root.PetRoom = { start: start, visit: visit, current: function () { return current; } };
})(typeof window !== 'undefined' ? window : globalThis);
