/* pet-3d.js  3D 房間與寵物（Three.js） */
(function (root) {
  'use strict';
  var URLS = ['./three.module.js', 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'];
  var T = null, loadP = null;

  function loadThree() {
    if (T) return Promise.resolve(T);
    if (loadP) return loadP;
    function go(i) {
      if (i >= URLS.length) return Promise.reject(new Error('Three.js 載入失敗'));
      return import(URLS[i]).then(function (m) { T = m; return m; }, function () { return go(i + 1); });
    }
    loadP = go(0).catch(function (e) { loadP = null; throw e; });
    return loadP;
  }

  function D(o) {
    var d = { sp: 'dog', s: 1, l: 1, w: 1, h: 1, leg: 1, head: 1, snout: 0.24, ear: 'prick', es: 1, tail: 'long',
      col: '#c28e4c', col2: '#e8cfa0', col3: null, earCol: null, fluffy: false, chest: false, pts: false,
      beard: false, stripes: false, patches: null, saddle: false };
    for (var k in o) d[k] = o[k];
    return d;
  }
  var PARAMS = {
    akita: D({ s: 1.25, w: 1.05, head: 1.05, snout: 0.22, tail: 'curl', col: '#d9a066', col2: '#fff3e0', chest: true }),
    doberman: D({ s: 1.2, w: 0.85, leg: 1.25, head: 0.95, snout: 0.34, es: 1.2, tail: 'stub', col: '#2a2a2e', col2: '#b8692a' }),
    labrador: D({ s: 1.15, w: 1.05, snout: 0.25, ear: 'floppy', col: '#e6c26b', col2: '#e6c26b' }),
    blacklab: D({ s: 1.15, w: 1.05, snout: 0.25, ear: 'floppy', col: '#262224', col2: '#262224' }),
    golden: D({ s: 1.15, w: 1.05, snout: 0.25, ear: 'floppy', tail: 'fluffy', col: '#d9992f', col2: '#efc37a', fluffy: true }),
    samoyed: D({ s: 1.12, w: 1.05, head: 1.05, snout: 0.2, tail: 'curl', col: '#fbf8f2', col2: '#ffffff', fluffy: true }),
    gsd: D({ s: 1.2, leg: 1.15, snout: 0.3, es: 1.2, tail: 'fluffy', col: '#c68a45', col2: '#2c2c2c', col3: '#2f2a26', saddle: true }),
    twnative: D({ snout: 0.24, tail: 'curl', col: '#c28e4c', col2: '#e8cfa0' }),
    shiba: D({ s: 0.95, snout: 0.2, tail: 'curl', col: '#d9843f', col2: '#fff3e0', chest: true }),
    borderCollie: D({ s: 1.08, l: 1.04, w: 0.96, leg: 1.08, head: 1.0, snout: 0.25, ear: 'collie', es: 1.08, tail: 'fluffy', col: '#1f2126', col2: '#ffffff', col3: '#d89b66', earCol: '#1b1d22', fluffy: true, chest: true, borderCollie: true }),
    borderCollieGold: D({ s: 1.08, l: 1.04, w: 0.96, leg: 1.08, head: 1.0, snout: 0.25, ear: 'collie', es: 1.08, tail: 'fluffy', col: '#d89238', col2: '#fffaf0', col3: '#f2c780', earCol: '#c67d26', fluffy: true, chest: true, borderCollie: true }),
    mixdog: D({ ear: 'floppy', col: '#a9835a', col2: '#f1e3cf', chest: true }),
    twdog: D({ s: 1.05, leg: 1.1, snout: 0.26, tail: 'curl', col: '#3a3029', col2: '#c9a27a' }),
    corgi: D({ s: 0.85, l: 1.1, leg: 0.5, es: 1.3, tail: 'stub', col: '#e0953c', col2: '#ffffff', chest: true }),
    beagle: D({ s: 0.9, snout: 0.22, ear: 'beagle', col: '#f2e4c4', col2: '#ffffff', col3: '#a0602a', earCol: '#8b4e22', saddle: true }),
    maltese: D({ s: 0.55, l: 0.85, leg: 0.7, head: 1.15, snout: 0.1, ear: 'long', earCol: '#fff0d8', tail: 'curl', col: '#fffaf0', col2: '#fffaf0', fluffy: true }),
    pom: D({ s: 0.5, l: 0.8, leg: 0.65, head: 1.2, snout: 0.08, es: 0.6, tail: 'curl', col: '#e8963c', col2: '#ffd9a0', fluffy: true }),
    yorkie: D({ s: 0.5, l: 0.9, leg: 0.7, head: 1.1, snout: 0.12, es: 0.7, tail: 'stub', col: '#5f5a66', col2: '#d9a860' }),
    schnauzer: D({ s: 0.65, l: 0.95, leg: 0.9, snout: 0.28, ear: 'fold', tail: 'stub', col: '#8d8d93', col2: '#d8d8dc', beard: true }),
    chihuahua: D({ s: 0.45, l: 0.8, leg: 0.8, head: 1.35, snout: 0.1, es: 1.6, col: '#e5c9a0', col2: '#f6e6c8' }),
    poodleBlack: D({ l: 0.85, w: 0.95, leg: 1.1, snout: 0.2, ear: 'floppy', tail: 'stub', col: '#8b8689', col2: '#8b8689', curly: true }),
    poodleOrange: D({ l: 0.85, w: 0.95, leg: 1.1, snout: 0.2, ear: 'floppy', tail: 'stub', col: '#dc8f45', col2: '#dc8f45', curly: true }),
    poodleCream: D({ l: 0.85, w: 0.95, leg: 1.1, snout: 0.2, ear: 'floppy', tail: 'stub', col: '#ecd6af', col2: '#ecd6af', curly: true }),
    poodleRed: D({ l: 0.85, w: 0.95, leg: 1.1, snout: 0.2, ear: 'floppy', tail: 'stub', col: '#b34722', col2: '#b34722', curly: true }),
    chiBW: D({ s: 0.45, l: 0.8, leg: 0.8, head: 1.35, snout: 0.1, es: 1.6, tail: 'fluffy', col: '#f7f7fa', col2: '#fbfbfd', earCol: '#8d96a8', fluffy: true, patches: ['#5b6270', '#8d96a8'], mask: '#4a5060' }),
    orange: D({ sp: 'cat', s: 1.1, w: 1.2, h: 1.1, leg: 0.8, snout: 0.03, ear: 'cat', col: '#f0922b', col2: '#ffd9a8', col3: '#d9741a', eyeCol: '#d48c2c', stripes: true }),
    bsh: D({ sp: 'cat', s: 0.95, w: 1.1, leg: 0.8, head: 1.1, snout: 0.02, ear: 'cat', col: '#8c9bab', col2: '#a9b6c4', eyeCol: '#cc7e24' }),
    ash: D({ sp: 'cat', s: 0.95, w: 1.02, h: 1.0, l: 1.02, leg: 0.8, head: 1.06, snout: 0.03, ear: 'cat', earCol: '#b8bcc4', col: '#c8ccd2', col2: '#eef0f3', col3: '#1e2128', eyeCol: '#8a9a48', noseCol: '#d4827d', stripes: false, ashClassic: true }),
    tabby: D({ sp: 'cat', s: 0.9, w: 0.9, leg: 0.8, snout: 0.03, ear: 'cat', col: '#a08560', col2: '#e0cfae', col3: '#5a422b', eyeCol: '#9c943c', noseCol: '#c97b74', stripes: true }),
    twWhiteTabby: D({ sp: 'cat', s: 0.92, w: 0.94, h: 0.98, l: 1.0, leg: 0.82, head: 1.02, snout: 0.03, ear: 'cat', earCol: '#7b644a', col: '#f7f5f0', col2: '#ffffff', col3: '#3c2e22', tabbyCol: '#9a7e5c', eyeCol: '#989e40', noseCol: '#d98a84', whiteTabby: true }),
    persian: D({ sp: 'cat', s: 0.95, w: 1.1, leg: 0.7, head: 1.15, snout: 0, ear: 'cat', col: '#f5efe6', col2: '#f5efe6', eyeCol: '#d69430', noseCol: '#e4a0a0', fluffy: true }),
    calico: D({ sp: 'cat', s: 0.9, w: 0.9, leg: 0.8, snout: 0.03, ear: 'cat', col: '#fbf9f4', col2: '#ffffff', col3: '#2a2a2e', eyeCol: '#a8983a', noseCol: '#e29696', patches: ['#e8872b', '#26262c', '#e8872b'] }),
    siamese: D({ sp: 'cat', s: 0.9, w: 0.8, leg: 1.0, snout: 0.05, ear: 'cat', col: '#f2e6d0', col2: '#4d3a2c', col3: '#35261c', eyeCol: '#3a8ae8', noseCol: '#36271d', pts: true }),
    rblue: D({ sp: 'cat', s: 0.9, w: 0.85, leg: 0.9, snout: 0.03, ear: 'cat', col: '#7d8da0', col2: '#9baabb', eyeCol: '#4ea85c', noseCol: '#46505c' }),
    abys: D({ sp: 'cat', s: 0.9, w: 0.85, leg: 0.95, snout: 0.03, ear: 'cat', col: '#b5733a', col2: '#dfab78', col3: '#4e2d16', eyeCol: '#c48e2c', noseCol: '#b85c4a', ticked: true }),
    singa: D({ sp: 'cat', s: 0.75, w: 0.8, leg: 0.8, snout: 0.03, ear: 'cat', es: 1.2, col: '#d8b890', col2: '#f4e8d4', col3: '#6f5236', eyeCol: '#86a244', noseCol: '#c47c6c', ticked: true }),
    bombay: D({ sp: 'cat', s: 0.9, w: 0.9, leg: 0.8, snout: 0.02, ear: 'cat', col: '#1f1f24', col2: '#2d2d34', eyeCol: '#d89226', noseCol: '#18181c' })
  };
  var MOODS = {
    neutral: { joy: 0.25 }, happy: { joy: 0.9 }, excited: { joy: 0.85, excited: 1 },
    sad: { sad: 0.9 }, sleepy: { sleepy: 0.9, joy: 0.1 }, angry: { angry: 0.9 }, hungry: { sad: 0.5 }
  };
  var EK = ['joy', 'sad', 'sleepy', 'excited', 'angry'];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function luma(hex) { var c = parseInt(hex.slice(1), 16); return 0.3 * ((c >> 16) & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * (c & 255); }

  var gradTex = null, OUT = null;
  var renderQuality = 'realistic';
  var outlinesEnabled = null;
  function getOutlines() { return outlinesEnabled !== null ? outlinesEnabled : renderQuality === 'toon'; }
  function setOutlines(v) { outlinesEnabled = (v === null || v === undefined) ? null : !!v; return getOutlines(); }

  var MAT_PRESETS = {
    fur:     { roughness: 0.92, metalness: 0.0,  envMapIntensity: 0.52, physical: true, sheen: 0.14, sheenRoughness: 0.92, sheenColor: 0xd8cfc2 },
    fabric:  { roughness: 0.90, metalness: 0.0,  envMapIntensity: 0.48, physical: true, sheen: 0.12, sheenRoughness: 0.94, sheenColor: 0xd6cfc6 },
    wet:     { roughness: 0.12, metalness: 0.02, envMapIntensity: 0.72, physical: true, clearcoat: 1.0, clearcoatRoughness: 0.08 },
    eye:     { roughness: 0.14, metalness: 0.02, envMapIntensity: 0.42, physical: true, clearcoat: 1.0, clearcoatRoughness: 0.14 },
    keratin: { roughness: 0.46, metalness: 0.02, envMapIntensity: 0.55 },
    wood:    { roughness: 0.48, metalness: 0.0,  envMapIntensity: 0.52 },
    skin:    { roughness: 0.70, metalness: 0.0,  envMapIntensity: 0.50 },
    metal:   { roughness: 0.24, metalness: 0.88, envMapIntensity: 0.85 },
    glass:   { roughness: 0.08, metalness: 0.05, envMapIntensity: 0.85, physical: true, clearcoat: 1.0, clearcoatRoughness: 0.06, transparent: true, opacity: 0.28, depthWrite: false },
    matte:   { roughness: 0.82, metalness: 0.0,  envMapIntensity: 0.46 }
  };
  var matCache = Object.create(null);
  var matCacheCount = 0;
  var defaultMatKind = 'matte';

  function normColKey(c) {
    if (c == null) return '';
    if (typeof c === 'number') return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6);
    if (typeof c === 'string') return c.toLowerCase();
    if (typeof c === 'object' && typeof c.getHexString === 'function') return '#' + c.getHexString();
    return String(c);
  }
  function makeMatCacheKey(q, kind, col, extra) {
    var key = q + '|' + kind + '|' + normColKey(col);
    if (!extra) return key;
    var fields = ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'sheenColor',
      'transparent', 'opacity', 'depthWrite', 'depthTest', 'side', 'emissive', 'emissiveIntensity',
      'flatShading', 'wireframe', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'envMapIntensity'];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (extra[f] !== undefined) {
        key += '|' + f + '=' + ((f === 'emissive' || f === 'sheenColor') ? normColKey(extra[f]) : String(extra[f]));
      }
    }
    return key;
  }
  function clearMatCache(disposeMats) {
    if (disposeMats) {
      for (var k in matCache) {
        if (matCache[k] && typeof matCache[k].dispose === 'function') matCache[k].dispose();
      }
    }
    matCache = Object.create(null);
    matCacheCount = 0;
  }
  function getMatCacheSize() { return matCacheCount; }
  function withMatKind(kind, fn) {
    var prev = defaultMatKind;
    defaultMatKind = kind || 'matte';
    try { return fn(); } finally { defaultMatKind = prev; }
  }

  function grad() {
    if (!gradTex) {
      gradTex = new T.DataTexture(new Uint8Array([100, 175, 255]), 3, 1, T.RedFormat);
      gradTex.minFilter = T.NearestFilter; gradTex.magFilter = T.NearestFilter; gradTex.needsUpdate = true;
    }
    return gradTex;
  }
  function toon(col, extra) {
    var o = { color: col, gradientMap: grad() };
    if (extra) for (var k in extra) o[k] = extra[k];
    return new T.MeshToonMaterial(o);
  }
  function mat(kind, color, extra) {
    var k = (kind && MAT_PRESETS[kind]) ? kind : 'matte';
    var preset = MAT_PRESETS[k];
    var ex = extra || null;
    var hasTex = !!(ex && (ex.map || ex.alphaMap || ex.roughnessMap || ex.metalnessMap || ex.normalMap || ex.bumpMap || ex.emissiveMap));
    var canCache = !(ex && ex.noCache) && !hasTex;
    var useToon = renderQuality === 'toon' || !T || typeof T.MeshStandardMaterial !== 'function';
    var qKey = useToon ? 'toon' : (preset.physical && typeof T.MeshPhysicalMaterial === 'function' ? 'phys' : 'std');
    var cKey = canCache ? makeMatCacheKey(qKey, k, color, ex) : null;
    if (cKey && matCache[cKey]) return matCache[cKey];
    var m;
    if (useToon) {
      var to = {};
      if (preset.transparent !== undefined) to.transparent = preset.transparent;
      if (preset.opacity !== undefined) to.opacity = preset.opacity;
      if (preset.depthWrite !== undefined) to.depthWrite = preset.depthWrite;
      if (ex) {
        for (var tk in ex) {
          if (tk === 'noCache' || tk === 'roughness' || tk === 'metalness' || tk === 'roughnessMap' || tk === 'metalnessMap' || tk === 'sheen' || tk === 'sheenRoughness' || tk === 'sheenColor' || tk === 'clearcoat' || tk === 'clearcoatRoughness' || tk === 'envMapIntensity') continue;
          to[tk] = ex[tk];
        }
      }
      if (to.emissive !== undefined && !(to.emissive && typeof to.emissive === 'object') && typeof T.Color === 'function') {
        to.emissive = new T.Color(to.emissive);
      }
      m = toon(color, to);
    } else {
      var usePhys = !!(preset.physical && typeof T.MeshPhysicalMaterial === 'function');
      var o = { color: color, roughness: preset.roughness, metalness: preset.metalness };
      if (preset.envMapIntensity !== undefined) o.envMapIntensity = preset.envMapIntensity;
      if (preset.transparent !== undefined) o.transparent = preset.transparent;
      if (preset.opacity !== undefined) o.opacity = preset.opacity;
      if (preset.depthWrite !== undefined) o.depthWrite = preset.depthWrite;
      if (usePhys) {
        if (preset.sheen !== undefined) o.sheen = preset.sheen;
        if (preset.sheenRoughness !== undefined) o.sheenRoughness = preset.sheenRoughness;
        if (preset.sheenColor !== undefined) o.sheenColor = typeof T.Color === 'function' ? new T.Color(preset.sheenColor) : preset.sheenColor;
        if (preset.clearcoat !== undefined) o.clearcoat = preset.clearcoat;
        if (preset.clearcoatRoughness !== undefined) o.clearcoatRoughness = preset.clearcoatRoughness;
      }
      if (ex) {
        for (var ek in ex) {
          if (ek === 'noCache') continue;
          if (!usePhys && (ek === 'sheen' || ek === 'sheenRoughness' || ek === 'sheenColor' || ek === 'clearcoat' || ek === 'clearcoatRoughness')) continue;
          o[ek] = ex[ek];
        }
      }
      if (o.emissive !== undefined && !(o.emissive && typeof o.emissive === 'object') && typeof T.Color === 'function') {
        o.emissive = new T.Color(o.emissive);
      }
      if (usePhys && o.sheenColor !== undefined && !(o.sheenColor && typeof o.sheenColor === 'object') && typeof T.Color === 'function') {
        o.sheenColor = new T.Color(o.sheenColor);
      }
      m = usePhys ? new T.MeshPhysicalMaterial(o) : new T.MeshStandardMaterial(o);
    }
    if (m && typeof m === 'object') m._matKind = k;
    if (cKey) { matCache[cKey] = m; matCacheCount++; }
    return m;
  }

  // ===== Phase 3: Procedural Microsurface Textures & Cache Pool =====
  var texCache = Object.create(null);
  var texCacheCount = 0;

  function canMakeCanvasTex() {
    return !!(T && typeof T.CanvasTexture === 'function' && typeof document !== 'undefined' && document && typeof document.createElement === 'function');
  }
  function createTexCanvas(w, h) {
    if (!canMakeCanvasTex()) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    if (!ctx || typeof ctx.fillRect !== 'function') return null;
    return { canvas: c, ctx: ctx };
  }
  function finalizeTex(canvas, opts) {
    var tex = new T.CanvasTexture(canvas);
    var isSrgb = !!(opts && opts.srgb);
    if (isSrgb) {
      if (T.SRGBColorSpace !== undefined) tex.colorSpace = T.SRGBColorSpace;
      tex._texSpace = 'srgb';
    } else {
      // Keep bumpMap / roughnessMap in linear space (do not set SRGBColorSpace)
      tex._texSpace = 'linear';
    }
    if (opts && opts.repeat) {
      if (T.RepeatWrapping !== undefined) { tex.wrapS = T.RepeatWrapping; tex.wrapT = T.RepeatWrapping; }
      if (tex.repeat && typeof tex.repeat.set === 'function') tex.repeat.set(opts.repeat[0], opts.repeat[1]);
    } else if (opts && opts.wrapRepeat && T.RepeatWrapping !== undefined) {
      tex.wrapS = T.RepeatWrapping; tex.wrapT = T.RepeatWrapping;
    }
    tex.needsUpdate = true;
    return tex;
  }
  function clearTexCache(dispose) {
    if (dispose) {
      var seen = [];
      var tryDisp = function (t) {
        if (!t || typeof t.dispose !== 'function') return;
        if (seen.indexOf(t) !== -1) return;
        seen.push(t);
        try { t.dispose(); } catch (e) {}
      };
      for (var k in texCache) {
        var v = texCache[k];
        if (!v) continue;
        if (typeof v.dispose === 'function') tryDisp(v);
        else if (typeof v === 'object') {
          tryDisp(v.map); tryDisp(v.bumpMap); tryDisp(v.roughnessMap); tryDisp(v.normalMap);
        }
      }
    }
    texCache = Object.create(null);
    texCacheCount = 0;
  }
  function getTexCacheSize() { return texCacheCount; }
  function texRand(seed) {
    var s = (seed | 0) || 1337;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }
  function parseHexRgb(col) {
    if (typeof col === 'number' && isFinite(col)) {
      var n = Math.floor(col) & 0xffffff;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    if (typeof col === 'string') {
      var s = col.trim().replace(/^#/, '');
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      var v = parseInt(s, 16);
      if (isFinite(v)) return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    }
    return [180, 160, 140];
  }
  function mixRgb(a, b, t) {
    var k = Math.max(0, Math.min(1, t));
    return [
      Math.round(a[0] + (b[0] - a[0]) * k),
      Math.round(a[1] + (b[1] - a[1]) * k),
      Math.round(a[2] + (b[2] - a[2]) * k)
    ];
  }
  function rgbCss(rgb, a) {
    return a === undefined
      ? 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')'
      : 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + a + ')';
  }
  function normTexCol(c, fallback) {
    var s = c != null ? String(c).toLowerCase() : (fallback || '#cccccc');
    return s;
  }
  function clampBump(v, lo, hi, def) {
    var x = (typeof v === 'number' && isFinite(v)) ? v : def;
    return Math.max(lo, Math.min(hi, x));
  }
  function texMat(kind, baseCol, bundle, extra) {
    if (!bundle) return mat(kind, baseCol, extra);
    var ex = {};
    if (extra) for (var k in extra) ex[k] = extra[k];
    var isRawTex = !!(bundle.isTexture || (T && T.CanvasTexture && bundle instanceof T.CanvasTexture) || (bundle.image && bundle.needsUpdate !== undefined && !bundle.map && !bundle.bumpMap && !bundle.roughnessMap));
    if (isRawTex) {
      ex.map = bundle;
    } else {
      if (bundle.map) ex.map = bundle.map;
      if (bundle.bumpMap) {
        ex.bumpMap = bundle.bumpMap;
        if (ex.bumpScale === undefined && bundle.bumpScale !== undefined) ex.bumpScale = bundle.bumpScale;
      }
      if (bundle.roughnessMap) ex.roughnessMap = bundle.roughnessMap;
    }
    var tint = (ex.map && !(extra && extra.keepTint)) ? '#ffffff' : baseCol;
    return mat(kind, tint, ex);
  }
  function drawFurStrokes(ctx, w, h, rgb, rng, count, lenMin, lenMax, alpha) {
    if (typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' || typeof ctx.lineTo !== 'function' || typeof ctx.stroke !== 'function') return;
    var dark = mixRgb(rgb, [24, 18, 14], 0.28);
    var light = mixRgb(rgb, [255, 250, 242], 0.24);
    ctx.lineCap = 'round';
    for (var i = 0; i < count; i++) {
      var x = rng() * w;
      var y = rng() * h;
      var len = lenMin + rng() * (lenMax - lenMin);
      var dx = (rng() - 0.5) * len * 0.24;
      ctx.strokeStyle = rgbCss(i % 2 === 0 ? light : dark, alpha * (0.55 + rng() * 0.45));
      ctx.lineWidth = 0.7 + rng() * 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + len);
      ctx.stroke();
    }
  }
  function getSharedFurBump(seed, repeat) {
    var repKey = repeat ? (repeat[0] + 'x' + repeat[1]) : '1x1';
    var key = 'furBump|' + (seed | 0) + '|' + repKey;
    if (texCache[key]) return texCache[key];
    var cv = createTexCanvas(256, 256);
    if (!cv) return null;
    var ctx = cv.ctx, rng = texRand((seed | 0) || 4099);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 256, 256);
    if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function' && typeof ctx.stroke === 'function') {
      ctx.lineCap = 'round';
      for (var i = 0; i < 1400; i++) {
        var x = rng() * 256, y = rng() * 256;
        var len = 7 + rng() * 13;
        var dx = (rng() - 0.5) * 2.6;
        var g = Math.round(96 + rng() * 116);
        ctx.strokeStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (0.28 + rng() * 0.35) + ')';
        ctx.lineWidth = 0.7 + rng() * 1.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + dx, y + len);
        ctx.stroke();
      }
    }
    var tex = finalizeTex(cv.canvas, { srgb: false, wrapRepeat: true, repeat: repeat || null });
    texCache[key] = tex; texCacheCount++;
    return tex;
  }

  function furTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var pat = o.pattern || 'solid';
    var base = normTexCol(o.base, '#d9843f');
    var col2 = normTexCol(o.col2, '#fff3e0');
    var col3 = normTexCol(o.col3, '#6a5238');
    var patches = Array.isArray(o.patches) ? o.patches.map(function (c) { return normTexCol(c, '#f0922b'); }) : null;
    var bScale = clampBump(o.bumpScale, 0.015, 0.03, 0.022);
    var seed = (o.seed | 0) || 101;
    var repKey = o.repeat ? (o.repeat[0] + 'x' + o.repeat[1]) : '1x1';
    var key = 'fur|' + (o.bumpOnly ? 'bump|' : '') + pat + '|' + base + '|' + col2 + '|' + col3 + '|' + (patches ? patches.join(',') : '') + '|' + bScale.toFixed(4) + '|' + seed + '|' + repKey;
    if (texCache[key]) return texCache[key];

    var bumpMap = getSharedFurBump(seed, o.repeat || null);
    if (!bumpMap) return null;
    if (o.bumpOnly) {
      var bOnly = { map: null, bumpMap: bumpMap, bumpScale: bScale };
      texCache[key] = bOnly; texCacheCount++;
      return bOnly;
    }

    var isCatHiRes = (pat === 'ashClassic' || pat === 'whiteTabby' || pat === 'tabby' || pat === 'calico' || pat === 'ticked' || pat === 'siamese' || pat === 'ragdoll' || pat === 'solidCat');
    var W = isCatHiRes ? 1024 : 512, H = isCatHiRes ? 512 : 256;
    var sx = W / 512, sy = H / 256;
    var cv = createTexCanvas(W, H);
    if (!cv) return null;
    var ctx = cv.ctx, rng = texRand(seed + pat.length * 97);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3);
    var tRgb = o.tabbyCol ? parseHexRgb(normTexCol(o.tabbyCol, base)) : bRgb;

    // Soft feathered organic stripe helper for fine fur markings
    var drawSoftCurve = function (pts, rgb, width, alpha) {
      if (typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' || typeof ctx.stroke !== 'function') return;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      // Outer soft fur halo
      ctx.strokeStyle = rgbCss(rgb, alpha * 0.34);
      ctx.lineWidth = width * 1.55;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var pi = 1; pi < pts.length; pi++) {
        if (pts[pi].length === 4 && typeof ctx.quadraticCurveTo === 'function') {
          ctx.quadraticCurveTo(pts[pi][0], pts[pi][1], pts[pi][2], pts[pi][3]);
        } else if (typeof ctx.lineTo === 'function') {
          ctx.lineTo(pts[pi][0], pts[pi][1]);
        }
      }
      ctx.stroke();
      // Crisp inner pigment core
      ctx.strokeStyle = rgbCss(rgb, alpha);
      ctx.lineWidth = width * 0.82;
      ctx.stroke();
    };

    // Base coat fill with subtle dorsal-ventral vertical gradient
    if (typeof ctx.createLinearGradient === 'function') {
      var bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, rgbCss(mixRgb(bRgb, [20, 15, 10], 0.11)));
      bg.addColorStop(0.55, rgbCss(bRgb));
      bg.addColorStop(1, rgbCss(mixRgb(bRgb, c2Rgb, pat === 'gradient' ? 0.92 : (pat === 'golden' ? 0.55 : (pat === 'solidCat' ? 0.25 : 0.35)))));
      ctx.fillStyle = bg;
    } else {
      ctx.fillStyle = base;
    }
    ctx.fillRect(0, 0, W, H);

    if (pat === 'tabby') {
      // Refined mackerel tabby: agouti warm undercoat, soft cream belly & chest bib (u=0.5),
      // tapered wavy broken flank stripes, dorsal spine line, subtle chest necklaces & belly spots
      var midTabby = mixRgb(bRgb, c3Rgb, 0.42);
      if (typeof ctx.createLinearGradient === 'function') {
        var tb = ctx.createLinearGradient(0, 0, 0, H);
        tb.addColorStop(0.0, rgbCss(mixRgb(bRgb, c3Rgb, 0.24)));
        tb.addColorStop(0.45, rgbCss(bRgb));
        tb.addColorStop(0.70, rgbCss(mixRgb(bRgb, c2Rgb, 0.65)));
        tb.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = tb;
        ctx.fillRect(0, 0, W, H);
      }
      // Front chest bib centered at u=0.5 (W*0.5)
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.92);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.64, W * 0.13, H * 0.26, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Dorsal spine stripe (layered soft halo + dark core)
      ctx.fillStyle = rgbCss(midTabby, 0.55);
      ctx.fillRect(0, 0, W, H * 0.11);
      ctx.fillStyle = rgbCss(c3Rgb, 0.88);
      ctx.fillRect(0, H * 0.015, W, H * 0.055);
      // Organic wavy mackerel stripes along both flanks (avoiding pure chest bib center)
      for (var si = 0; si < 18; si++) {
        var uFrac = (si + 0.5) / 18;
        var distChest = Math.abs(uFrac - 0.5);
        if (distChest < 0.085) continue; // keep chest bib clean for necklaces
        var x0 = uFrac * W;
        var sway = ((si % 2 === 0) ? 1 : -1) * (10 + (si % 3) * 4) * sx;
        var yEnd = H * (0.64 + (si % 3) * 0.04);
        var wBase = (5.5 + (si % 3) * 1.8) * sx;
        drawSoftCurve([
          [x0, H * 0.05],
          [x0 + sway, H * 0.34, x0 + sway * 0.45, yEnd]
        ], c3Rgb, wBase, 0.78 + (si % 3) * 0.06);
        // Fine secondary broken-mackerel tick below main stripe
        if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
          ctx.fillStyle = rgbCss(c3Rgb, 0.58);
          ctx.beginPath();
          ctx.ellipse(x0 + sway * 0.42, yEnd + H * 0.055, wBase * 0.62, H * 0.028, (si % 2 === 0 ? 0.2 : -0.2), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle broken chest necklace arcs at u=0.5
      if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function' && typeof ctx.stroke === 'function') {
        ctx.lineCap = 'round';
        for (var ni = 0; ni < 2; ni++) {
          ctx.strokeStyle = rgbCss(c3Rgb, 0.62 - ni * 0.12);
          ctx.lineWidth = (4.5 - ni * 0.8) * sx;
          ctx.beginPath();
          ctx.arc(W * 0.5, H * (0.34 + ni * 0.09), W * (0.085 + ni * 0.018), 0.25, Math.PI - 0.25);
          ctx.stroke();
        }
      }
      // Soft belly tabby spots
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        for (var bsi = 0; bsi < 12; bsi++) {
          var bsx = (0.12 + ((bsi * 0.073) % 0.76)) * W;
          var bsy = H * (0.76 + (bsi % 3) * 0.055);
          ctx.fillStyle = rgbCss(midTabby, 0.38);
          ctx.beginPath(); ctx.ellipse(bsx, bsy, 9 * sx, 5.5 * sy, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 1800, 7 * sy, 15 * sy, 0.20);
      drawFurStrokes(ctx, W, H, c3Rgb, rng, 500, 6 * sy, 12 * sy, 0.12);
    } else if (pat === 'whiteTabby') {
      // 白底虎斑貓（台灣米克斯）：純淨暖白胸腹與下側身 + 自然羽化邊緣的棕灰虎斑背披（saddle）與尾根斑
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      // Warm white subtle shading
      if (typeof ctx.createLinearGradient === 'function') {
        var wg = ctx.createLinearGradient(0, 0, 0, H);
        wg.addColorStop(0.0, rgbCss(mixRgb(bRgb, [215, 208, 198], 0.12)));
        wg.addColorStop(0.55, rgbCss(bRgb));
        wg.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = wg;
        ctx.fillRect(0, 0, W, H);
      }
      // Build organic feathered tabby saddle mask over dorsal back (y=0..0.52*H) & upper flanks,
      // leaving front chest (u=0.40..0.60) and belly (y>0.55*H) cleanly white
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        // Soft tabby saddle patches (left flank u=0.25, right flank u=0.75, rump u=0 & u=1)
        var wtBlobs = [
          [0.24, 0.24, 0.21, 0.24, 0.12],
          [0.76, 0.24, 0.21, 0.24, -0.12],
          [0.0,  0.22, 0.18, 0.25, 0.0],
          [1.0,  0.22, 0.18, 0.25, 0.0],
          [0.14, 0.34, 0.13, 0.15, 0.25],
          [0.86, 0.34, 0.13, 0.15, -0.25],
          [0.32, 0.14, 0.12, 0.14, -0.18],
          [0.68, 0.14, 0.12, 0.14, 0.18]
        ];
        // Outer feathered fur fringe
        for (var wfi = 0; wfi < wtBlobs.length; wfi++) {
          var wb = wtBlobs[wfi];
          ctx.fillStyle = rgbCss(mixRgb(tRgb, bRgb, 0.35), 0.62);
          ctx.beginPath();
          ctx.ellipse(wb[0] * W, wb[1] * H, wb[2] * W * 1.07, wb[3] * H * 1.07, wb[4], 0, Math.PI * 2);
          ctx.fill();
        }
        // Main warm brown-gray tabby base coat inside saddle
        for (var wbi = 0; wbi < wtBlobs.length; wbi++) {
          var wb2 = wtBlobs[wbi];
          ctx.fillStyle = rgbCss(tRgb, 0.96);
          ctx.beginPath();
          ctx.ellipse(wb2[0] * W, wb2[1] * H, wb2[2] * W, wb2[3] * H, wb2[4], 0, Math.PI * 2);
          ctx.fill();
        }
        // Crisp dorsal spine band across tabby saddle (skipping front white neck)
        ctx.fillStyle = rgbCss(c3Rgb, 0.85);
        ctx.fillRect(0, H * 0.01, W * 0.38, H * 0.055);
        ctx.fillRect(W * 0.62, H * 0.01, W * 0.38, H * 0.055);
        // Fine mackerel tabby stripes painted INSIDE the tabby saddle zones
        var stripeUs = [0.04, 0.10, 0.16, 0.22, 0.28, 0.34, 0.66, 0.72, 0.78, 0.84, 0.90, 0.96];
        for (var wsi = 0; wsi < stripeUs.length; wsi++) {
          var su0 = stripeUs[wsi];
          var sx0 = su0 * W;
          var sideSign = su0 < 0.5 ? 1 : -1;
          var maxY = (su0 > 0.30 && su0 < 0.70) ? H * 0.25 : H * 0.44;
          drawSoftCurve([
            [sx0, H * 0.03],
            [sx0 + sideSign * 12 * sx, maxY * 0.55, sx0 + sideSign * 5 * sx, maxY]
          ], c3Rgb, (5.2 + (wsi % 2) * 1.8) * sx, 0.84);
        }
        // Re-assert crisp feathered white chest bib (u=0.5) & clean white belly
        ctx.fillStyle = rgbCss(c2Rgb, 0.96);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.56, W * 0.16, H * 0.34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(bRgb, 0.94);
        ctx.fillRect(0, H * 0.54, W, H * 0.46);
      }
      // Fine blended fur strokes across both white and tabby areas for organic fur boundary
      drawFurStrokes(ctx, W, H, tRgb, rng, 650, 6 * sy, 14 * sy, 0.13);
      drawFurStrokes(ctx, W, H, bRgb, rng, 1500, 7 * sy, 16 * sy, 0.22);
    } else if (pat === 'calico') {
      // Natural warm ivory-white coat with feathered organic orange-ginger (with subtle tabby ghost stripes) & charcoal patches
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      var pCols = (patches && patches.length) ? patches : ['#e8872b', '#26262c'];
      var blobs = [
        [0.14, 0.26, 0.13, 0.18, 0.22, 0], [0.30, 0.32, 0.14, 0.19, -0.28, 1],
        [0.70, 0.28, 0.14, 0.19, 0.24, 0], [0.88, 0.36, 0.12, 0.17, -0.22, 1],
        [0.22, 0.46, 0.09, 0.12, 0.16, 0], [0.78, 0.48, 0.10, 0.13, -0.24, 1],
        [0.03, 0.30, 0.10, 0.15, 0.15, 1], [0.97, 0.30, 0.10, 0.15, -0.15, 1],
        [0.37, 0.16, 0.09, 0.11, -0.12, 0], [0.62, 0.18, 0.09, 0.12, 0.14, 1]
      ];
      for (var bi = 0; bi < blobs.length; bi++) {
        var bl = blobs[bi], pc = pCols[bl[5] % pCols.length], pRgb = parseHexRgb(pc);
        var bx = bl[0] * W, by = bl[1] * H, brx = bl[2] * W, bry = bl[3] * H;
        if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
          // Soft outer fur transition
          ctx.fillStyle = rgbCss(pRgb, 0.45);
          ctx.beginPath(); ctx.ellipse(bx, by, brx * 1.08, bry * 1.08, bl[4], 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = rgbCss(pRgb, 0.94);
          ctx.beginPath(); ctx.ellipse(bx, by, brx, bry, bl[4], 0, Math.PI * 2); ctx.fill();
          for (var fi = 0; fi < 7; fi++) {
            var ang = (fi / 7) * Math.PI * 2 + bl[4];
            ctx.fillStyle = rgbCss(pRgb, 0.70);
            ctx.beginPath();
            ctx.ellipse(bx + Math.cos(ang) * brx * 0.72, by + Math.sin(ang) * bry * 0.72, brx * 0.32, bry * 0.30, ang, 0, Math.PI * 2);
            ctx.fill();
          }
          // Subtle ghost-tabby striping inside orange patches (authentic calico genetics)
          if (bl[5] === 0) {
            var gDark = mixRgb(pRgb, [145, 58, 12], 0.38);
            for (var gi = -1; gi <= 1; gi++) {
              drawSoftCurve([
                [bx + gi * brx * 0.36, by - bry * 0.65],
                [bx + gi * brx * 0.42 + 6 * sx, by, bx + gi * brx * 0.34, by + bry * 0.65]
              ], gDark, 4.2 * sx, 0.42);
            }
          }
        }
      }
      // Clean white chest bib (u=0.5) & belly
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.96);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.60, W * 0.14, H * 0.28, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = rgbCss(c2Rgb, 0.94);
      ctx.fillRect(0, H * 0.72, W, H * 0.28);
      drawFurStrokes(ctx, W, H, parseHexRgb(pCols[0]), rng, 650, 7 * sy, 15 * sy, 0.16);
      drawFurStrokes(ctx, W, H, bRgb, rng, 1100, 7 * sy, 15 * sy, 0.22);
    } else if (pat === 'ticked') {
      // Abyssinian / Singapura ticked agouti coat: warm banded hairs, rich dorsal ticking, soft apricot-cream belly & chest
      if (typeof ctx.createLinearGradient === 'function') {
        var ag = ctx.createLinearGradient(0, 0, 0, H);
        ag.addColorStop(0.0, rgbCss(mixRgb(bRgb, c3Rgb, 0.45)));
        ag.addColorStop(0.22, rgbCss(mixRgb(bRgb, c3Rgb, 0.16)));
        ag.addColorStop(0.56, rgbCss(bRgb));
        ag.addColorStop(0.80, rgbCss(mixRgb(bRgb, c2Rgb, 0.68)));
        ag.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = ag;
        ctx.fillRect(0, 0, W, H);
      }
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.72);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.64, W * 0.12, H * 0.24, 0, 0, Math.PI * 2); ctx.fill();
      }
      // Fine multi-band ticked hairs (dark tips + warm golden undercoat)
      drawFurStrokes(ctx, W, H, c3Rgb, rng, 1100, 5 * sy, 11 * sy, 0.18);
      drawFurStrokes(ctx, W, H, bRgb, rng, 1300, 6 * sy, 13 * sy, 0.22);
      drawFurStrokes(ctx, W, H, c2Rgb, rng, 600, 6 * sy, 12 * sy, 0.14);
    } else if (pat === 'siamese') {
      // Silky cream-fawn coat with warm toasted dorsal shading & soft point-darkened flanks
      if (typeof ctx.createLinearGradient === 'function') {
        var smg = ctx.createLinearGradient(0, 0, 0, H);
        smg.addColorStop(0.0, rgbCss(mixRgb(bRgb, c2Rgb, 0.34)));
        smg.addColorStop(0.32, rgbCss(mixRgb(bRgb, c2Rgb, 0.14)));
        smg.addColorStop(0.66, rgbCss(bRgb));
        smg.addColorStop(1.0, rgbCss(mixRgb(bRgb, [255, 250, 240], 0.32)));
        ctx.fillStyle = smg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, mixRgb(bRgb, c2Rgb, 0.25), rng, 1400, 6 * sy, 14 * sy, 0.16);
      drawFurStrokes(ctx, W, H, bRgb, rng, 900, 6 * sy, 13 * sy, 0.18);
    } else if (pat === 'solidCat') {
      // Plush solid coat (BSH, Russian Blue, Persian, Bombay) with rich undercoat depth & velvety fur sheen
      if (typeof ctx.createLinearGradient === 'function') {
        var scg = ctx.createLinearGradient(0, 0, 0, H);
        scg.addColorStop(0.0, rgbCss(mixRgb(bRgb, [14, 14, 18], 0.14)));
        scg.addColorStop(0.48, rgbCss(bRgb));
        scg.addColorStop(0.84, rgbCss(mixRgb(bRgb, c2Rgb, 0.35)));
        scg.addColorStop(1.0, rgbCss(mixRgb(bRgb, c2Rgb, 0.52)));
        ctx.fillStyle = scg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 1700, 7 * sy, 16 * sy, 0.22);
      drawFurStrokes(ctx, W, H, c2Rgb, rng, 700, 6 * sy, 13 * sy, 0.14);
    } else if (pat === 'gradient') {
      // Shiba / Akita urajiro dorsal-ventral coat gradient
      if (typeof ctx.createLinearGradient === 'function') {
        var ug = ctx.createLinearGradient(0, 0, 0, H);
        ug.addColorStop(0.0, rgbCss(mixRgb(bRgb, [58, 32, 14], 0.18)));
        ug.addColorStop(0.42, rgbCss(bRgb));
        ug.addColorStop(0.68, rgbCss(mixRgb(bRgb, c2Rgb, 0.52)));
        ug.addColorStop(0.84, rgbCss(c2Rgb));
        ug.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = ug;
        ctx.fillRect(0, 0, W, H);
      }
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.86);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.60, W * 0.15, H * 0.29, 0, 0, Math.PI * 2); ctx.fill();
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 950, 7, 15, 0.22);
    } else if (pat === 'bicolor') {
      // Border Collie chest/neck Irish white collar & belly transition (aligned to u=0.5 front)
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.95);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.62, W * 0.15, H * 0.34, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(c2Rgb, 0.85);
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.33, W * 0.19, H * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = rgbCss(c2Rgb, 0.90);
      ctx.fillRect(0, H * 0.77, W, H * 0.23);
      drawFurStrokes(ctx, W, H, bRgb, rng, 700, 10, 20, 0.24);
      drawFurStrokes(ctx, W, H, c2Rgb, rng, 350, 9, 18, 0.16);
    } else if (pat === 'ragdoll') {
      // Silky cream-white coat with soft toasted cocoa dorsal saddle gradient
      if (typeof ctx.createLinearGradient === 'function') {
        var rg = ctx.createLinearGradient(0, 0, 0, H);
        rg.addColorStop(0.0, rgbCss(c3Rgb));
        rg.addColorStop(0.32, rgbCss(mixRgb(c3Rgb, bRgb, 0.45)));
        rg.addColorStop(0.58, rgbCss(bRgb));
        rg.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, mixRgb(bRgb, c3Rgb, 0.35), rng, 1600, 10 * sy, 22 * sy, 0.18);
    } else if (pat === 'golden') {
      // Golden Retriever layered honey-gold feathered coat
      if (typeof ctx.createLinearGradient === 'function') {
        var gg = ctx.createLinearGradient(0, 0, 0, H);
        gg.addColorStop(0.0, rgbCss(mixRgb(bRgb, [150, 90, 20], 0.16)));
        gg.addColorStop(0.50, rgbCss(bRgb));
        gg.addColorStop(0.85, rgbCss(c2Rgb));
        gg.addColorStop(1.0, rgbCss(mixRgb(c2Rgb, [255, 248, 232], 0.35)));
        ctx.fillStyle = gg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 1100, 10, 22, 0.25);
    } else if (pat === 'ashClassic') {
      // Classic Silver Tabby (American Shorthair): ALL markings painted directly on high-res fur texture
      // Aligned to sculptedTorsoGeo UVs: u=0.5 (W*0.5) front chest, u=0.25 & u=0.75 flanks, y=0 spine, y=H belly
      if (typeof ctx.createLinearGradient === 'function') {
        var ag2 = ctx.createLinearGradient(0, 0, 0, H);
        ag2.addColorStop(0.0, '#aeb4be');
        ag2.addColorStop(0.35, '#cdd1d8');
        ag2.addColorStop(0.66, '#d9dde3');
        ag2.addColorStop(0.84, '#edf0f4');
        ag2.addColorStop(1.0, '#f3f5f8');
        ctx.fillStyle = ag2;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.fillStyle = '#c8ccd2';
        ctx.fillRect(0, 0, W, H);
      }
      var ink = [26, 30, 38];
      var inkSoft = [56, 62, 74];
      // Silver-white chest bib at front (u=0.5)
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = 'rgba(241,243,246,0.92)';
        ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.62, W * 0.13, H * 0.25, 0, 0, Math.PI * 2); ctx.fill();
      }
      // 3 parallel classic tabby dorsal spine stripes (thick center + twin flanking lines)
      ctx.fillStyle = rgbCss(inkSoft, 0.45);
      ctx.fillRect(0, H * 0.015, W, H * 0.155);
      ctx.fillStyle = rgbCss(ink, 0.90);
      ctx.fillRect(0, H * 0.025, W, H * 0.048);
      ctx.fillStyle = rgbCss(ink, 0.80);
      ctx.fillRect(0, H * 0.095, W, H * 0.028);
      ctx.fillRect(0, H * 0.140, W, H * 0.024);

      if (typeof ctx.beginPath === 'function' && typeof ctx.stroke === 'function') {
        ctx.lineCap = 'round';
        // Classic butterfly markings on both upper shoulders (flanking front chest u=0.5)
        if (typeof ctx.ellipse === 'function') {
          var shPos = [[W * 0.38, H * 0.27, -0.38], [W * 0.62, H * 0.27, 0.38], [W * 0.42, H * 0.36, -0.22], [W * 0.58, H * 0.36, 0.22]];
          for (var shi = 0; shi < shPos.length; shi++) {
            var sp2 = shPos[shi];
            ctx.strokeStyle = rgbCss(inkSoft, 0.40); ctx.lineWidth = 11 * sx;
            ctx.beginPath(); ctx.ellipse(sp2[0], sp2[1], 28 * sx, 16 * sy, sp2[2], 0, Math.PI * 2); ctx.stroke();
            ctx.strokeStyle = rgbCss(ink, 0.84); ctx.lineWidth = 6 * sx;
            ctx.stroke();
          }
        }
        // Double broken chest necklace arcs across front chest (u=0.5)
        if (typeof ctx.arc === 'function') {
          for (var nci = 0; nci < 2; nci++) {
            ctx.strokeStyle = rgbCss(inkSoft, 0.36); ctx.lineWidth = (9 - nci) * sx;
            ctx.beginPath(); ctx.arc(W * 0.5, H * (0.37 + nci * 0.085), W * (0.082 + nci * 0.018), 0.22, Math.PI - 0.22); ctx.stroke();
            ctx.strokeStyle = rgbCss(ink, 0.84); ctx.lineWidth = (5.2 - nci * 0.6) * sx;
            ctx.stroke();
          }
          // Classic oyster / bullseye marbled swirls on BOTH flanks (u=0.25 & u=0.75)
          var flankCenters = [W * 0.25, W * 0.75];
          var swirlRadii = [64 * sx, 43 * sx, 23 * sx];
          var swirlWidths = [8.5 * sx, 7.2 * sx, 6.0 * sx];
          for (var ci = 0; ci < flankCenters.length; ci++) {
            var fcx = flankCenters[ci], fcy = H * 0.50;
            for (var ri = 0; ri < swirlRadii.length; ri++) {
              // Feathered charcoal halo + crisp dark classic tabby swirl band
              ctx.strokeStyle = rgbCss(inkSoft, 0.38);
              ctx.lineWidth = swirlWidths[ri] * 1.6;
              ctx.beginPath(); ctx.arc(fcx, fcy, swirlRadii[ri], 0, Math.PI * 2); ctx.stroke();
              ctx.strokeStyle = rgbCss(ink, 0.86);
              ctx.lineWidth = swirlWidths[ri] * 0.88;
              ctx.beginPath(); ctx.arc(fcx, fcy, swirlRadii[ri], 0, Math.PI * 2); ctx.stroke();
            }
            // Marbled dark oyster center
            ctx.fillStyle = rgbCss(inkSoft, 0.45);
            ctx.beginPath(); ctx.arc(fcx, fcy, 13 * sx, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = rgbCss(ink, 0.88);
            ctx.beginPath(); ctx.arc(fcx, fcy, 9 * sx, 0, Math.PI * 2); ctx.fill();
          }
          // Rump marbled curves near u=0 & u=1 so rear has seamless pattern wrap
          [0, W].forEach(function (rx) {
            ctx.strokeStyle = rgbCss(ink, 0.76);
            ctx.lineWidth = 6.5 * sx;
            ctx.beginPath(); ctx.arc(rx, H * 0.46, 38 * sx, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(rx, H * 0.46, 18 * sx, 0, Math.PI * 2); ctx.stroke();
          });
        }
      }
      // Subtle spotted belly markings
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        for (var abi = 0; abi < 12; abi++) {
          var abx = (0.14 + ((abi * 0.068) % 0.72)) * W;
          var aby = H * (0.78 + (abi % 3) * 0.055);
          ctx.fillStyle = rgbCss(inkSoft, 0.34);
          ctx.beginPath(); ctx.ellipse(abx, aby, 9 * sx, 5.5 * sy, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
      // Fine silver-gray directional fur strokes softening every stripe edge into the coat
      drawFurStrokes(ctx, W, H, bRgb, rng, 1750, 6 * sy, 14 * sy, 0.19);
      drawFurStrokes(ctx, W, H, inkSoft, rng, 450, 5 * sy, 11 * sy, 0.11);
    } else {
      drawFurStrokes(ctx, W, H, bRgb, rng, 850, 8, 16, 0.22);
    }

    var map = finalizeTex(cv.canvas, { srgb: true, wrapRepeat: true, repeat: o.repeat || null });
    var res = { map: map, bumpMap: bumpMap, bumpScale: bScale };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  // Fine surface-hugging procedural facial/head coat texture for cats (SphereGeometry UVs: u=0.25 front +Z, u=0.75 back -Z)
  function catHeadTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var pat = o.pattern || 'solidCat';
    var base = normTexCol(o.base, '#c8ccd2');
    var col2 = normTexCol(o.col2, '#eef0f3');
    var col3 = normTexCol(o.col3, '#1e2128');
    var tabbyCol = normTexCol(o.tabbyCol || base, '#9a7e5c');
    var patches = Array.isArray(o.patches) ? o.patches.map(function (c) { return normTexCol(c, '#e8872b'); }) : null;
    var seed = (o.seed | 0) || 233;
    var key = 'catHead|' + pat + '|' + base + '|' + col2 + '|' + col3 + '|' + tabbyCol + '|' + (patches ? patches.join(',') : '') + '|' + seed;
    if (texCache[key]) return texCache[key];

    var bumpMap = getSharedFurBump(seed, null);
    if (!bumpMap) return null;
    var W = 512, H = 256;
    var cv = createTexCanvas(W, H);
    if (!cv) return null;
    var ctx = cv.ctx, rng = texRand(seed + pat.length * 41);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3), tRgb = parseHexRgb(tabbyCol);
    var cx = W * 0.25; // Front face center (+Z on SphereGeometry)

    // Base head fill
    if (typeof ctx.createLinearGradient === 'function') {
      var hg = ctx.createLinearGradient(0, 0, 0, H);
      hg.addColorStop(0.0, rgbCss(mixRgb(bRgb, [18, 16, 14], 0.12)));
      hg.addColorStop(0.52, rgbCss(bRgb));
      hg.addColorStop(1.0, rgbCss(mixRgb(bRgb, c2Rgb, pat === 'solidCat' ? 0.22 : 0.45)));
      ctx.fillStyle = hg;
    } else {
      ctx.fillStyle = base;
    }
    ctx.fillRect(0, 0, W, H);

    var drawForeheadM = function (inkRgb, alpha) {
      if (typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' || typeof ctx.stroke !== 'function') return;
      ctx.lineCap = 'round';
      // 5 crisp tapered forehead 'M' strokes centered at cx=128 above eyes (y=58..104)
      var strokes = [
        [cx - 24, 96, cx - 20, 62],
        [cx - 11, 90, cx - 18, 62],
        [cx,      98, cx,      60],
        [cx + 11, 90, cx + 18, 62],
        [cx + 24, 96, cx + 20, 62]
      ];
      for (var i = 0; i < strokes.length; i++) {
        var s = strokes[i];
        ctx.strokeStyle = rgbCss(inkRgb, alpha * 0.38); ctx.lineWidth = 7.5;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]);
        if (typeof ctx.lineTo === 'function') ctx.lineTo(s[2], s[3]);
        ctx.stroke();
        ctx.strokeStyle = rgbCss(inkRgb, alpha); ctx.lineWidth = 4.0;
        ctx.stroke();
      }
      // 3 crown-to-nape lines sweeping over top of head (y=0..64) and back of head (x=384)
      [-18, 0, 18].forEach(function (dx, di) {
        ctx.strokeStyle = rgbCss(inkRgb, alpha * (di === 1 ? 0.88 : 0.72));
        ctx.lineWidth = di === 1 ? 5.2 : 3.6;
        ctx.beginPath(); ctx.moveTo(cx + dx, 60);
        if (typeof ctx.lineTo === 'function') ctx.lineTo(cx + dx * 0.7, 4);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(W * 0.75 + dx, 4);
        if (typeof ctx.lineTo === 'function') ctx.lineTo(W * 0.75 + dx * 1.15, 118);
        ctx.stroke();
      });
    };

    var drawCheekMascara = function (inkRgb, alpha) {
      if (typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' || typeof ctx.quadraticCurveTo !== 'function' || typeof ctx.stroke !== 'function') return;
      ctx.lineCap = 'round';
      [-1, 1].forEach(function (sd) {
        [0, 1].forEach(function (mi) {
          var sx0 = cx + sd * (42 + mi * 4);
          var sy0 = 122 + mi * 18;
          var ex0 = cx + sd * (98 - mi * 6);
          var ey0 = 132 + mi * 22;
          ctx.strokeStyle = rgbCss(inkRgb, alpha * 0.36); ctx.lineWidth = 6.5;
          ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.quadraticCurveTo((sx0 + ex0) * 0.5, sy0 + 6, ex0, ey0); ctx.stroke();
          ctx.strokeStyle = rgbCss(inkRgb, alpha); ctx.lineWidth = 3.6;
          ctx.stroke();
        });
      });
    };

    if (pat === 'ashClassic' || pat === 'tabby') {
      // Pale spectacles around eyes + soft light muzzle/chin
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.55);
        ctx.beginPath(); ctx.ellipse(cx - 28, 116, 18, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 28, 116, 18, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(c2Rgb, 0.85);
        ctx.beginPath(); ctx.ellipse(cx, 168, 44, 34, 0, 0, Math.PI * 2); ctx.fill();
      }
      drawForeheadM(c3Rgb, pat === 'ashClassic' ? 0.92 : 0.82);
      drawCheekMascara(c3Rgb, pat === 'ashClassic' ? 0.86 : 0.74);
      drawFurStrokes(ctx, W, H, bRgb, rng, 950, 5, 11, 0.18);
    } else if (pat === 'whiteTabby') {
      // 台灣白底虎斑米克斯「八字開臉」：頭頂與雙頰外側虎斑帽 + 額頭 M 字紋 + 鼻樑至下巴純白倒 V
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      // Warm brown-gray tabby cap covering crown, ears, upper temples, and nape
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(tRgb, 0.96);
        ctx.fillRect(0, 0, W, 108);
        // Side temple/cheek tabby sweeps framing the white inverted-V face
        ctx.beginPath(); ctx.ellipse(cx - 72, 114, 58, 44, 0.25, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 72, 114, 58, 44, -0.25, 0, Math.PI * 2); ctx.fill();
        // Back of head tabby continuation
        ctx.beginPath(); ctx.ellipse(W * 0.75, 120, 128, 72, 0, 0, Math.PI * 2); ctx.fill();
      }
      drawForeheadM(c3Rgb, 0.88);
      drawCheekMascara(c3Rgb, 0.72);
      // Pure warm-white inverted-V blaze (鼻樑頂端往下擴展至嘴邊肉與下巴)
      if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function' && typeof ctx.fill === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.98);
        ctx.beginPath();
        ctx.moveTo(cx, 94);
        ctx.lineTo(cx - 58, 152);
        ctx.lineTo(cx - 78, 256);
        ctx.lineTo(cx + 78, 256);
        ctx.lineTo(cx + 58, 152);
        ctx.closePath();
        ctx.fill();
      }
      drawFurStrokes(ctx, W, H, tRgb, rng, 420, 5, 10, 0.14);
      drawFurStrokes(ctx, W, H, bRgb, rng, 720, 5, 11, 0.18);
    } else if (pat === 'calico') {
      // Asymmetric feathered calico patches on crown & temples with clean white face center/muzzle
      var pCols2 = (patches && patches.length) ? patches : ['#e8872b', '#26262c'];
      var c0 = parseHexRgb(pCols2[0]), c1 = parseHexRgb(pCols2[1] || '#26262c');
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c0, 0.94);
        ctx.beginPath(); ctx.ellipse(cx - 56, 78, 66, 54, 0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(c1, 0.94);
        ctx.beginPath(); ctx.ellipse(cx + 58, 72, 62, 52, -0.22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(c0, 0.88);
        ctx.beginPath(); ctx.ellipse(W * 0.72, 92, 74, 58, 0.15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = rgbCss(c1, 0.88);
        ctx.beginPath(); ctx.ellipse(W * 0.86, 116, 56, 48, -0.2, 0, Math.PI * 2); ctx.fill();
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 850, 5, 11, 0.20);
    } else if (pat === 'siamese') {
      // Smooth velvety seal-point facial mask radiating outward from nose/muzzle across eyes
      if (typeof ctx.createRadialGradient === 'function' && typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        var mg = ctx.createRadialGradient(cx, 134, 14, cx, 128, 92);
        mg.addColorStop(0.0, rgbCss(c3Rgb, 0.96));
        mg.addColorStop(0.52, rgbCss(c2Rgb, 0.88));
        mg.addColorStop(0.82, rgbCss(mixRgb(c2Rgb, bRgb, 0.55), 0.52));
        mg.addColorStop(1.0, rgbCss(bRgb, 0.0));
        ctx.fillStyle = mg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, mixRgb(bRgb, c2Rgb, 0.35), rng, 850, 5, 11, 0.16);
    } else if (pat === 'ticked') {
      // Delicate Abyssinian/Singapura forehead M, pale spectacles & fine cheek lines
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        ctx.fillStyle = rgbCss(c2Rgb, 0.65);
        ctx.beginPath(); ctx.ellipse(cx, 168, 42, 32, 0, 0, Math.PI * 2); ctx.fill();
      }
      drawForeheadM(c3Rgb, 0.62);
      drawCheekMascara(c3Rgb, 0.48);
      drawFurStrokes(ctx, W, H, c3Rgb, rng, 500, 4, 9, 0.14);
      drawFurStrokes(ctx, W, H, bRgb, rng, 750, 5, 10, 0.18);
    } else {
      drawFurStrokes(ctx, W, H, bRgb, rng, 850, 5, 11, 0.20);
    }

    var map = finalizeTex(cv.canvas, { srgb: true, wrapRepeat: true });
    var res = { map: map, bumpMap: bumpMap, bumpScale: 0.02 };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  // Surface-hugging procedural limb texture for cats (LatheGeometry: y=0 shoulder, y=H ankle/paw)
  function catLimbTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var pat = o.pattern || 'solidCat';
    var base = normTexCol(o.base, '#c8ccd2');
    var col2 = normTexCol(o.col2, '#eef0f3');
    var col3 = normTexCol(o.col3, '#1e2128');
    var tabbyCol = normTexCol(o.tabbyCol || base, '#9a7e5c');
    var key = 'catLimb|' + pat + '|' + base + '|' + col2 + '|' + col3 + '|' + tabbyCol;
    if (texCache[key]) return texCache[key];

    var bumpMap = getSharedFurBump(311, null);
    if (!bumpMap) return null;
    var W = 256, H = 256;
    var cv = createTexCanvas(W, H);
    if (!cv) return null;
    var ctx = cv.ctx, rng = texRand(311 + pat.length * 29);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3), tRgb = parseHexRgb(tabbyCol);

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    if (pat === 'ashClassic' || pat === 'tabby') {
      // Softly feathered tabby bracelet rings + cream/silver lower sock
      if (typeof ctx.createLinearGradient === 'function') {
        var lg = ctx.createLinearGradient(0, 0, 0, H);
        lg.addColorStop(0.0, rgbCss(bRgb));
        lg.addColorStop(0.72, rgbCss(bRgb));
        lg.addColorStop(0.88, rgbCss(c2Rgb));
        lg.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, W, H);
      }
      var bands = [0.22, 0.42, 0.62];
      for (var bi = 0; bi < bands.length; bi++) {
        var by = H * bands[bi];
        ctx.fillStyle = rgbCss(c3Rgb, 0.34);
        ctx.fillRect(0, by - 11, W, 22);
        ctx.fillStyle = rgbCss(c3Rgb, pat === 'ashClassic' ? 0.84 : 0.72);
        ctx.fillRect(0, by - 5.5, W, 11);
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 520, 5, 11, 0.18);
    } else if (pat === 'whiteTabby') {
      // Clean white legs with a soft upper-haunch tabby smudge near shoulder/hip
      if (typeof ctx.createLinearGradient === 'function') {
        var wlg = ctx.createLinearGradient(0, 0, 0, H);
        wlg.addColorStop(0.0, rgbCss(mixRgb(tRgb, bRgb, 0.35)));
        wlg.addColorStop(0.24, rgbCss(bRgb));
        wlg.addColorStop(1.0, rgbCss(c2Rgb));
        ctx.fillStyle = wlg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 460, 5, 11, 0.16);
    } else if (pat === 'siamese') {
      // Smooth seal-point gradient darkening toward lower leg & paw
      if (typeof ctx.createLinearGradient === 'function') {
        var slg = ctx.createLinearGradient(0, 0, 0, H);
        slg.addColorStop(0.0, rgbCss(bRgb));
        slg.addColorStop(0.35, rgbCss(mixRgb(bRgb, c2Rgb, 0.45)));
        slg.addColorStop(0.70, rgbCss(c2Rgb));
        slg.addColorStop(1.0, rgbCss(c3Rgb));
        ctx.fillStyle = slg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, c2Rgb, rng, 460, 5, 11, 0.16);
    } else {
      drawFurStrokes(ctx, W, H, bRgb, rng, 480, 5, 11, 0.18);
    }

    var map = finalizeTex(cv.canvas, { srgb: true, wrapRepeat: true });
    var res = { map: map, bumpMap: bumpMap, bumpScale: 0.018 };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  // Surface-hugging procedural tail texture for cats (TubeGeometry: u=0 base x=0 -> u=1 tip x=W)
  function catTailTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var pat = o.pattern || 'solidCat';
    var base = normTexCol(o.base, '#c8ccd2');
    var col2 = normTexCol(o.col2, '#eef0f3');
    var col3 = normTexCol(o.col3, '#1e2128');
    var patches = Array.isArray(o.patches) ? o.patches.map(function (c) { return normTexCol(c, '#e8872b'); }) : null;
    var key = 'catTail|' + pat + '|' + base + '|' + col2 + '|' + col3 + '|' + (patches ? patches.join(',') : '');
    if (texCache[key]) return texCache[key];

    var bumpMap = getSharedFurBump(359, null);
    if (!bumpMap) return null;
    var W = 256, H = 128;
    var cv = createTexCanvas(W, H);
    if (!cv) return null;
    var ctx = cv.ctx, rng = texRand(359 + pat.length * 31);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3);

    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    if (pat === 'ashClassic' || pat === 'tabby' || pat === 'whiteTabby') {
      // 6 softly feathered alternating dark tabby rings + solid dark tail tip
      var ringCount = 6;
      for (var ri = 0; ri < ringCount; ri++) {
        var rx = W * (0.10 + ri * 0.13);
        ctx.fillStyle = rgbCss(c3Rgb, 0.36);
        ctx.fillRect(rx - 10, 0, 20, H);
        ctx.fillStyle = rgbCss(c3Rgb, pat === 'ashClassic' ? 0.88 : 0.82);
        ctx.fillRect(rx - 5.5, 0, 11, H);
      }
      // Solid dark tail tip
      ctx.fillStyle = rgbCss(c3Rgb, 0.94);
      ctx.fillRect(W * 0.84, 0, W * 0.16, H);
      drawFurStrokes(ctx, W, H, bRgb, rng, 420, 4, 9, 0.16);
    } else if (pat === 'calico') {
      var pc0 = parseHexRgb((patches && patches[0]) || '#e8872b');
      var pc1 = parseHexRgb((patches && patches[1]) || '#26262c');
      ctx.fillStyle = rgbCss(pc0, 0.92); ctx.fillRect(W * 0.12, 0, W * 0.28, H);
      ctx.fillStyle = rgbCss(pc1, 0.92); ctx.fillRect(W * 0.54, 0, W * 0.32, H);
      drawFurStrokes(ctx, W, H, bRgb, rng, 380, 4, 9, 0.18);
    } else if (pat === 'siamese' || pat === 'ticked') {
      if (typeof ctx.createLinearGradient === 'function') {
        var tg = ctx.createLinearGradient(0, 0, W, 0);
        tg.addColorStop(0.0, rgbCss(bRgb));
        tg.addColorStop(0.45, rgbCss(mixRgb(bRgb, c3Rgb, pat === 'siamese' ? 0.65 : 0.25)));
        tg.addColorStop(1.0, rgbCss(c3Rgb));
        ctx.fillStyle = tg;
        ctx.fillRect(0, 0, W, H);
      }
      drawFurStrokes(ctx, W, H, bRgb, rng, 380, 4, 9, 0.16);
    } else {
      drawFurStrokes(ctx, W, H, bRgb, rng, 380, 4, 9, 0.18);
    }

    var map = finalizeTex(cv.canvas, { srgb: true, wrapRepeat: true });
    var res = { map: map, bumpMap: bumpMap, bumpScale: 0.018 };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  // Shared cat whisker builder: delicate tapered whiskers fanning clearly OUTWARD from both whisker pads
  function addCatWhiskers(head, opts) {
    var o = opts || {};
    var hr = o.hr || 0.3;
    var rootX = o.rootX !== undefined ? o.rootX : hr * 0.20;
    var rootY = o.rootY !== undefined ? o.rootY : -hr * 0.34;
    var rootZ = o.rootZ !== undefined ? o.rootZ : hr * 0.74;
    var baseLen = o.len !== undefined ? o.len : hr * 0.68;
    var col = o.color || '#f6f4ee';
    var wMat = mat('keratin', col);
    var out = [];
    // 3 whiskers per side: upper fans UP-outward (+0.24 rad), middle straight outward (+0.02 rad), lower fans DOWN-outward (-0.22 rad)
    var specs = [
      { dy: hr * 0.036, dz: hr * 0.015, pitch: 0.24, yaw: 0.20, lenMul: 0.94 },
      { dy: 0.0,        dz: hr * 0.025, pitch: 0.02, yaw: 0.24, lenMul: 1.08 },
      { dy: -hr * 0.036, dz: hr * 0.010, pitch: -0.22, yaw: 0.28, lenMul: 0.92 }
    ];
    [-1, 1].forEach(function (sd) {
      specs.forEach(function (sp, wi) {
        var wLen = baseLen * sp.lenMul;
        // CylinderGeometry(topRadius=thin tip at +Y, bottomRadius=thicker root at -Y)
        var geo = new T.CylinderGeometry(hr * 0.0045, hr * 0.0115, wLen, 5);
        var rz = -sd * (Math.PI / 2 - sp.pitch);
        var ry = sd * sp.yaw;
        // Unit direction of local +Y after Euler(0, ry, rz) [XYZ order]:
        // (-sin(rz)*cos(ry), cos(rz), sin(rz)*sin(ry))
        var dx = -Math.sin(rz) * Math.cos(ry);
        var dy = Math.cos(rz);
        var dz = Math.sin(rz) * Math.sin(ry);
        var rx = sd * rootX;
        var ryy = rootY + sp.dy;
        var rzz = rootZ + sp.dz;
        var wh = mesh(geo, wMat, rx + dx * wLen * 0.5, ryy + dy * wLen * 0.5, rzz + dz * wLen * 0.5);
        wh.rotation.set(0, ry, rz);
        wh.userData = {
          isWhisker: true, side: sd, index: wi,
          root: [rx, ryy, rzz],
          tip: [rx + dx * wLen, ryy + dy * wLen, rzz + dz * wLen]
        };
        head.add(wh);
        out.push(wh);
      });
    });
    return out;
  }

  function scaleTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var style = o.style || 'iguana';
    var base = normTexCol(o.base, style === 'gecko' ? '#f2c54a' : '#4ca946');
    var col2 = normTexCol(o.col2, style === 'gecko' ? '#fbe9b0' : '#b6e292');
    var col3 = normTexCol(o.col3, style === 'gecko' ? '#3a2a22' : '#265c2b');
    var bScale = clampBump(o.bumpScale, 0.015, 0.04, style === 'gecko' ? 0.024 : 0.028);
    var seed = (o.seed | 0) || (style === 'gecko' ? 307 : 211);
    var key = 'scale|' + style + '|' + base + '|' + col2 + '|' + col3 + '|' + bScale.toFixed(4) + '|' + seed;
    if (texCache[key]) return texCache[key];

    var W = 256, H = 256;
    var cvD = createTexCanvas(W, H), cvB = createTexCanvas(W, H);
    if (!cvD || !cvB) return null;
    var ctx = cvD.ctx, bctx = cvB.ctx, rng = texRand(seed);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3);

    // Diffuse base + ventral belly gradient
    if (typeof ctx.createLinearGradient === 'function') {
      var sg = ctx.createLinearGradient(0, 0, 0, H);
      sg.addColorStop(0.0, rgbCss(mixRgb(bRgb, c3Rgb, 0.15)));
      sg.addColorStop(0.62, rgbCss(bRgb));
      sg.addColorStop(0.84, rgbCss(c2Rgb));
      sg.addColorStop(1.0, rgbCss(c2Rgb));
      ctx.fillStyle = sg;
    } else {
      ctx.fillStyle = base;
    }
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#525252';
    bctx.fillRect(0, 0, W, H);

    if (style === 'iguana') {
      // Dark green vertical lateral stripes across flanks
      for (var bi = 0; bi < 6; bi++) {
        var bx = 22 + bi * 42;
        ctx.fillStyle = rgbCss(c3Rgb, 0.56);
        ctx.fillRect(bx, 18, 16, 152);
      }
      // Overlapping diamond/hex reptile scales
      var cell = 12;
      for (var ry = 0; ry < H; ry += cell) {
        var off = ((ry / cell) & 1) ? cell * 0.5 : 0;
        for (var rx = -cell; rx < W + cell; rx += cell) {
          var cx = rx + off, cy = ry;
          var shade = (rng() - 0.5) * 0.16;
          if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
            ctx.fillStyle = shade > 0 ? rgbCss(mixRgb(bRgb, [245, 255, 230], shade), 0.22) : rgbCss(c3Rgb, -shade * 0.7);
            ctx.beginPath(); ctx.arc(cx, cy, cell * 0.44, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = rgbCss(c3Rgb, 0.26);
            ctx.lineWidth = 1;
            ctx.stroke();
          }
          if (typeof bctx.beginPath === 'function' && typeof bctx.arc === 'function') {
            var bh = Math.round(168 + rng() * 64);
            bctx.fillStyle = 'rgb(' + bh + ',' + bh + ',' + bh + ')';
            bctx.beginPath(); bctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2); bctx.fill();
            bctx.strokeStyle = '#282828';
            bctx.lineWidth = 1.2;
            bctx.stroke();
          }
        }
      }
    } else {
      // Leopard gecko: pebbled granular skin tubercles + organic dorsal dark spots
      var step = 10;
      for (var gy = 4; gy < H; gy += step) {
        for (var gx = 4; gx < W; gx += step) {
          var jx = gx + (rng() - 0.5) * 3.5;
          var jy = gy + (rng() - 0.5) * 3.5;
          var rad = 2.2 + rng() * 1.9;
          if (typeof bctx.beginPath === 'function' && typeof bctx.arc === 'function') {
            var bv = Math.round(165 + rng() * 75);
            bctx.fillStyle = 'rgb(' + bv + ',' + bv + ',' + bv + ')';
            bctx.beginPath(); bctx.arc(jx, jy, rad, 0, Math.PI * 2); bctx.fill();
          }
          if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
            ctx.fillStyle = rgbCss(mixRgb(bRgb, [255, 255, 255], 0.25), 0.16);
            ctx.beginPath(); ctx.arc(jx, jy, rad * 0.85, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
      // Organic leopard spots on dorsal upper 68%
      if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
        for (var sp = 0; sp < 34; sp++) {
          var sx = 12 + rng() * (W - 24);
          var sy = 14 + rng() * (H * 0.56);
          var sr = 4.5 + rng() * 6.5;
          ctx.fillStyle = rgbCss(c3Rgb, 0.88);
          ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * (0.72 + rng() * 0.4), rng() * Math.PI, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    var res = {
      map: finalizeTex(cvD.canvas, { srgb: true, wrapRepeat: true }),
      bumpMap: finalizeTex(cvB.canvas, { srgb: false, wrapRepeat: true }),
      bumpScale: bScale
    };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  function shellTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var base = normTexCol(o.base, '#55442b');
    var col2 = normTexCol(o.col2, '#e4c96d');
    var col3 = normTexCol(o.col3, '#3e3220');
    var mot = normTexCol(o.mot, '#7d6741');
    var striped = !!o.striped;
    var bScale = clampBump(o.bumpScale, 0.018, 0.042, 0.030);
    var seed = (o.seed | 0) || (striped ? 503 : 509);
    var key = 'shell|' + (striped ? 's|' : 'r|') + base + '|' + col2 + '|' + col3 + '|' + mot + '|' + bScale.toFixed(4) + '|' + seed;
    if (texCache[key]) return texCache[key];

    var W = 512, H = 256;
    var cvD = createTexCanvas(W, H), cvB = createTexCanvas(W, H);
    if (!cvD || !cvB) return null;
    var ctx = cvD.ctx, bctx = cvB.ctx, rng = texRand(seed);
    var bRgb = parseHexRgb(base), c2Rgb = parseHexRgb(col2), c3Rgb = parseHexRgb(col3), mRgb = parseHexRgb(mot);

    ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#909090'; bctx.fillRect(0, 0, W, H);

    function drawHex(c, cx, cy, r) {
      if (typeof c.beginPath !== 'function' || typeof c.moveTo !== 'function' || typeof c.lineTo !== 'function') return;
      c.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = (Math.PI / 3) * i + Math.PI / 6;
        var px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      if (typeof c.closePath === 'function') c.closePath();
    }

    var rad = 36, dx = rad * Math.sqrt(3), dy = rad * 1.5;
    for (var row = -1; row <= Math.ceil(H / dy) + 1; row++) {
      for (var col = -1; col <= Math.ceil(W / dx) + 1; col++) {
        var cx = col * dx + ((row & 1) ? dx * 0.5 : 0);
        var cy = row * dy;
        // Scute base fill
        drawHex(ctx, cx, cy, rad * 0.94);
        ctx.fillStyle = rgbCss(mixRgb(c3Rgb, bRgb, 0.35 + rng() * 0.35));
        if (typeof ctx.fill === 'function') ctx.fill();

        // Concentric keratin growth rings inside each scute
        for (var ring = 4; ring >= 1; ring--) {
          var rr = rad * (0.22 + ring * 0.165);
          drawHex(ctx, cx, cy, rr);
          ctx.strokeStyle = rgbCss(ring % 2 === 0 ? mRgb : mixRgb(c3Rgb, [24, 18, 12], 0.35), striped ? 0.52 : 0.42);
          ctx.lineWidth = 2.0;
          if (typeof ctx.stroke === 'function') ctx.stroke();

          drawHex(bctx, cx, cy, rr);
          bctx.strokeStyle = ring % 2 === 0 ? '#dcdcdc' : '#585858';
          bctx.lineWidth = 2.2;
          if (typeof bctx.stroke === 'function') bctx.stroke();
        }

        // Deep scute groove seam
        drawHex(ctx, cx, cy, rad * 0.96);
        ctx.strokeStyle = striped ? '#231c12' : rgbCss(mixRgb(c2Rgb, c3Rgb, 0.65));
        ctx.lineWidth = 3.2;
        if (typeof ctx.stroke === 'function') ctx.stroke();

        drawHex(bctx, cx, cy, rad * 0.96);
        bctx.strokeStyle = '#181818';
        bctx.lineWidth = 4.0;
        if (typeof bctx.stroke === 'function') bctx.stroke();
      }
    }
    // Warm marginal rim near bottom edge of dome
    ctx.fillStyle = rgbCss(c2Rgb, 0.45);
    ctx.fillRect(0, H - 22, W, 22);

    var res = {
      map: finalizeTex(cvD.canvas, { srgb: true, wrapRepeat: true }),
      bumpMap: finalizeTex(cvB.canvas, { srgb: false, wrapRepeat: true }),
      bumpScale: bScale
    };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  function featherTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var base = normTexCol(o.base, '#6ac44a');
    var col2 = normTexCol(o.col2, '#f5e24e');
    var col3 = normTexCol(o.col3, '#4b9b34');
    var bars = !!o.bars;
    var barCol = normTexCol(o.barCol, '#1f2a14');
    var bScale = clampBump(o.bumpScale, 0.015, 0.032, 0.022);
    var seed = (o.seed | 0) || 613;
    var key = 'feather|' + base + '|' + col2 + '|' + col3 + '|' + (bars ? 'b|' + barCol + '|' : '') + bScale.toFixed(4) + '|' + seed;
    if (texCache[key]) return texCache[key];

    var W = 256, H = 256;
    var cvD = createTexCanvas(W, H), cvB = createTexCanvas(W, H);
    if (!cvD || !cvB) return null;
    var ctx = cvD.ctx, bctx = cvB.ctx, rng = texRand(seed);
    var bRgb = parseHexRgb(base), c3Rgb = parseHexRgb(col3), barRgb = parseHexRgb(barCol);

    ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#686868'; bctx.fillRect(0, 0, W, H);

    var rows = 10, cols = 8, fw = W / cols, fh = H / rows;
    for (var r = 0; r < rows + 1; r++) {
      var off = (r & 1) ? fw * 0.5 : 0;
      for (var c = -1; c <= cols; c++) {
        var cx = c * fw + off, cy = r * fh;
        var fRgb = mixRgb(bRgb, c3Rgb, 0.15 + (r / rows) * 0.45 + (rng() - 0.5) * 0.12);
        if (typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
          ctx.fillStyle = rgbCss(fRgb);
          ctx.beginPath(); ctx.ellipse(cx, cy, fw * 0.54, fh * 0.68, 0, 0, Math.PI * 2); ctx.fill();
          // Feather tip edging / optional budgie scalloping bars
          ctx.strokeStyle = bars ? rgbCss(barRgb, 0.72) : rgbCss(mixRgb(fRgb, [255, 252, 240], 0.28), 0.55);
          ctx.lineWidth = bars ? 2.4 : 1.4;
          ctx.stroke();
        }
        if (typeof bctx.beginPath === 'function' && typeof bctx.ellipse === 'function') {
          bctx.fillStyle = '#a8a8a8';
          bctx.beginPath(); bctx.ellipse(cx, cy, fw * 0.52, fh * 0.65, 0, 0, Math.PI * 2); bctx.fill();
          bctx.strokeStyle = '#303030';
          bctx.lineWidth = 1.6;
          bctx.stroke();
        }
        // Central feather rachis shaft
        if (typeof bctx.beginPath === 'function' && typeof bctx.moveTo === 'function' && typeof bctx.lineTo === 'function') {
          bctx.strokeStyle = '#e0e0e0';
          bctx.lineWidth = 1.2;
          bctx.beginPath(); bctx.moveTo(cx, cy - fh * 0.55); bctx.lineTo(cx, cy + fh * 0.55); bctx.stroke();
        }
      }
    }

    var res = {
      map: finalizeTex(cvD.canvas, { srgb: true, wrapRepeat: true }),
      bumpMap: finalizeTex(cvB.canvas, { srgb: false, wrapRepeat: true }),
      bumpScale: bScale
    };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  function woodBumpTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var rep = o.repeat || [4, 2];
    var bScale = clampBump(o.bumpScale, 0.012, 0.04, 0.024);
    var key = 'woodBump|' + rep[0] + 'x' + rep[1] + '|' + bScale.toFixed(4);
    if (texCache[key]) return texCache[key];

    var W = 512, H = 512;
    var cvB = createTexCanvas(W, H), cvR = createTexCanvas(W, H);
    if (!cvB || !cvR) return null;
    var bctx = cvB.ctx, rctx = cvR.ctx, rows = 8;

    bctx.fillStyle = '#929292'; bctx.fillRect(0, 0, W, H);
    rctx.fillStyle = '#787878'; rctx.fillRect(0, 0, W, H);

    for (var i = 0; i < rows; i++) {
      var y0 = i * 64;
      // Subtle per-plank roughness variation (glossy varnished plank centers)
      var rv = 104 + ((i * 29) % 34);
      rctx.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rctx.fillRect(0, y0, W, 64);

      for (var j = 0; j < 44; j++) {
        var gx = (j * 97 + i * 53) % W;
        var gy = y0 + (j * 11) % 58 + 3;
        var gw = 60 + (j * 5) % 90;
        var bv = (j % 2 === 0) ? 168 : 118;
        bctx.fillStyle = 'rgba(' + bv + ',' + bv + ',' + bv + ',0.32)';
        bctx.fillRect(gx, gy, gw, 2);
        rctx.fillStyle = 'rgba(170,170,170,0.22)';
        rctx.fillRect(gx, gy, gw, 2);
      }
      // Deep plank bevel seams (dark in bumpMap, bright/rough in roughnessMap)
      bctx.fillStyle = '#1c1c1c';
      bctx.fillRect(0, y0, W, 3);
      var jx = ((i * 211) % 480) + 20;
      bctx.fillRect(jx, y0, 3, 64);

      rctx.fillStyle = '#e8e8e8';
      rctx.fillRect(0, y0, W, 4);
      rctx.fillRect(jx, y0, 4, 64);
    }

    var res = {
      bumpMap: finalizeTex(cvB.canvas, { srgb: false, repeat: rep }),
      roughnessMap: finalizeTex(cvR.canvas, { srgb: false, repeat: rep }),
      bumpScale: bScale
    };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  function fabricTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var style = o.style || 'weave';
    var color = normTexCol(o.color, '#9fb8a1');
    var color2 = o.color2 ? normTexCol(o.color2) : '';
    var rep = o.repeat || [2, 2];
    var defBump = style === 'rug' ? 0.026 : (style === 'knit' ? 0.025 : (style === 'denim' ? 0.022 : 0.018));
    var bScale = clampBump(o.bumpScale, 0.012, 0.035, defBump);
    var bumpOnly = !!o.bumpOnly;
    var seed = (o.seed | 0) || 701;
    var key = 'fabric|' + style + '|' + (bumpOnly ? 'bump|' : color + '|' + color2 + '|') + rep[0] + 'x' + rep[1] + '|' + bScale.toFixed(4) + '|' + seed;
    if (texCache[key]) return texCache[key];

    var W = 256, H = 256;
    var cvD = bumpOnly ? null : createTexCanvas(W, H);
    var cvB = createTexCanvas(W, H);
    var cvR = createTexCanvas(W, H);
    if ((!bumpOnly && !cvD) || !cvB || !cvR) return null;
    var ctx = cvD ? cvD.ctx : null, bctx = cvB.ctx, rctx = cvR.ctx, rng = texRand(seed);
    var cRgb = parseHexRgb(color);
    var c2Rgb = color2 ? parseHexRgb(color2) : mixRgb(cRgb, [255, 252, 245], 0.16);
    var dkRgb = mixRgb(cRgb, [18, 20, 26], 0.22);

    if (ctx) { ctx.fillStyle = color; ctx.fillRect(0, 0, W, H); }
    bctx.fillStyle = '#707070'; bctx.fillRect(0, 0, W, H);
    rctx.fillStyle = '#d4d4d4'; rctx.fillRect(0, 0, W, H);

    if (style === 'denim') {
      // Diagonal 2/1 indigo twill weave + subtle slub threads
      for (var d = -H; d < W + H; d += 6) {
        if (typeof bctx.beginPath === 'function' && typeof bctx.moveTo === 'function' && typeof bctx.lineTo === 'function') {
          bctx.strokeStyle = '#c4c4c4'; bctx.lineWidth = 2.4;
          bctx.beginPath(); bctx.moveTo(d, 0); bctx.lineTo(d + H, H); bctx.stroke();
          rctx.strokeStyle = '#b4b4b4'; rctx.lineWidth = 2.2;
          rctx.beginPath(); rctx.moveTo(d, 0); rctx.lineTo(d + H, H); rctx.stroke();
          if (ctx) {
            ctx.strokeStyle = rgbCss(mixRgb(cRgb, [235, 242, 255], 0.22), 0.34);
            ctx.lineWidth = 2.0;
            ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + H, H); ctx.stroke();
          }
        }
      }
      // Fine warp/weft slub noise
      for (var s = 0; s < 140; s++) {
        var sx = rng() * W, sy = rng() * H, sl = 18 + rng() * 44;
        if (ctx) {
          ctx.fillStyle = rgbCss(s % 2 === 0 ? c2Rgb : dkRgb, 0.16);
          ctx.fillRect(sx, sy, sl, 1.5);
        }
        bctx.fillStyle = 'rgba(210,210,210,0.22)';
        bctx.fillRect(sx, sy, sl, 1.5);
      }
    } else if (style === 'knit') {
      // Cozy V-stitch knitwear columns
      var kw = 16, kh = 14;
      for (var ky = 0; ky < H; ky += kh) {
        for (var kx = 0; kx < W; kx += kw) {
          if (typeof bctx.beginPath === 'function' && typeof bctx.moveTo === 'function' && typeof bctx.lineTo === 'function') {
            bctx.strokeStyle = '#dadada'; bctx.lineWidth = 3.2;
            bctx.beginPath();
            bctx.moveTo(kx + 2, ky + 2); bctx.lineTo(kx + kw * 0.5, ky + kh - 2); bctx.lineTo(kx + kw - 2, ky + 2);
            bctx.stroke();
            rctx.strokeStyle = '#ececec'; rctx.lineWidth = 3.0;
            rctx.beginPath();
            rctx.moveTo(kx + 2, ky + 2); rctx.lineTo(kx + kw * 0.5, ky + kh - 2); rctx.lineTo(kx + kw - 2, ky + 2);
            rctx.stroke();
            if (ctx) {
              ctx.strokeStyle = rgbCss(c2Rgb, 0.32); ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(kx + 2, ky + 2); ctx.lineTo(kx + kw * 0.5, ky + kh - 2); ctx.lineTo(kx + kw - 2, ky + 2);
              ctx.stroke();
              ctx.strokeStyle = rgbCss(dkRgb, 0.22); ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(kx + kw * 0.5, ky + 1); ctx.lineTo(kx + kw * 0.5, ky + kh);
              ctx.stroke();
            }
          }
        }
      }
    } else if (style === 'rug') {
      // Braided/tufted rug fibers with organic heathered grain
      for (var ry = 0; ry < H; ry += 8) {
        var alt = ((ry / 8) & 1) ? 4 : 0;
        for (var rx = 0; rx < W; rx += 12) {
          var v = Math.round(145 + rng() * 85);
          bctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
          bctx.fillRect(rx + alt, ry + 1, 9, 5);
          rctx.fillStyle = 'rgb(' + Math.round(195 + rng() * 45) + ',' + Math.round(195 + rng() * 45) + ',' + Math.round(195 + rng() * 45) + ')';
          rctx.fillRect(rx + alt, ry + 1, 9, 5);
          if (ctx) {
            ctx.fillStyle = rgbCss(rng() > 0.5 ? c2Rgb : dkRgb, 0.16 + rng() * 0.12);
            ctx.fillRect(rx + alt, ry + 1, 9, 5);
          }
        }
      }
    } else {
      // Standard linen / sofa upholstery basketweave
      var step = 8;
      for (var wy = 0; wy < H; wy += step) {
        for (var wx = 0; wx < W; wx += step) {
          var horiz = (((wx / step) + (wy / step)) & 1) === 0;
          bctx.fillStyle = horiz ? '#bcbcbc' : '#8e8e8e';
          bctx.fillRect(wx + 1, wy + 1, step - 2, step - 2);
          rctx.fillStyle = horiz ? '#c8c8c8' : '#e2e2e2';
          rctx.fillRect(wx + 1, wy + 1, step - 2, step - 2);
          if (ctx) {
            ctx.fillStyle = rgbCss(horiz ? c2Rgb : dkRgb, 0.15);
            ctx.fillRect(wx + 1, wy + 1, step - 2, step - 2);
          }
        }
      }
    }

    var res = {
      map: cvD ? finalizeTex(cvD.canvas, { srgb: true, repeat: rep }) : null,
      bumpMap: finalizeTex(cvB.canvas, { srgb: false, repeat: rep }),
      roughnessMap: finalizeTex(cvR.canvas, { srgb: false, repeat: rep }),
      bumpScale: bScale
    };
    texCache[key] = res; texCacheCount++;
    return res;
  }

  function outline(m, w, force) {
    var enabled = force === true ? true : (outlinesEnabled !== null ? outlinesEnabled : renderQuality === 'toon');
    if (!enabled) return null;
    if (!OUT) OUT = new T.MeshBasicMaterial({ color: 0x2a1a14, side: T.BackSide });
    var o = new T.Mesh(m.geometry, OUT);
    o.scale.setScalar(1 + (w || 0.05));
    m.add(o); return o;
  }
  function mesh(geo, col, x, y, z, sx, sy, sz, ol) {
    var m = new T.Mesh(geo, (typeof col === 'string' || typeof col === 'number') ? mat(defaultMatKind, col) : col);
    m.position.set(x || 0, y || 0, z || 0);
    m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
    if (ol) outline(m, ol === true ? 0.05 : ol);
    return m;
  }
  function sph(r) { return new T.SphereGeometry(r, 20, 14); }

  // ═══════════════════════════════════════════════════════════════════════════
  // Phase 4A: Reusable Anatomical Sculpting & Layered Eye Geometry Helpers
  // ═══════════════════════════════════════════════════════════════════════════
  var sculptGeoCache = Object.create(null);
  var sculptGeoCacheCount = 0;

  function clearSculptGeoCache(dispose) {
    if (dispose) {
      for (var k in sculptGeoCache) {
        if (sculptGeoCache[k] && typeof sculptGeoCache[k].dispose === 'function') {
          try { sculptGeoCache[k].dispose(); } catch (_) {}
        }
      }
    }
    sculptGeoCache = Object.create(null);
    sculptGeoCacheCount = 0;
  }
  function getSculptGeoCacheSize() { return sculptGeoCacheCount; }

  function canLathe() { return typeof T.LatheGeometry === 'function' && typeof T.Vector2 === 'function'; }
  function canTube() { return typeof T.TubeGeometry === 'function' && typeof T.CatmullRomCurve3 === 'function' && typeof T.Vector3 === 'function'; }

  // 1. Streamlined anatomical torso via LatheGeometry (normalized to [-1, 1], dorsal-ventral UVs)
  function sculptedTorsoGeo(opts) {
    var o = opts || {};
    var sp = o.sp === 'cat' ? 'cat' : 'dog';
    var bcs = clamp(o.bcs != null ? o.bcs : 5, 1, 9);
    var mus = clamp(o.muscle != null ? o.muscle : 0, 0, 1.5);
    var fluffy = !!o.fluffy;
    var bully = !!o.bully;
    var segs = o.segments || 22;
    var steps = o.profileSteps || 20;
    var key = 'torso|' + sp + '|' + Math.round(bcs * 2) + '|' + Math.round(mus * 10) + '|' + (fluffy ? 1 : 0) + '|' + (bully ? 1 : 0) + '|' + segs;
    if (sculptGeoCache[key]) return sculptGeoCache[key];
    if (!canLathe()) return sph(1);

    var waistStrength = clamp((7.8 - bcs) / 5.2, 0.015, 1.0) * (sp === 'cat' ? 0.095 : 0.088) * (fluffy ? 0.62 : 1.0);
    var chestBoost = (0.055 + 0.038 * mus + (bully ? 0.055 : 0)) * (fluffy ? 0.85 : 1.0);
    var rumpBoost = (sp === 'cat' ? 0.042 : 0.032) + 0.02 * mus;
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var u = i / steps;
      var t = -1 + 2 * u; // -1 = rump, +1 = chest
      var baseR = Math.sqrt(Math.max(0.0001, 1 - t * t));
      var chestG = Math.exp(-Math.pow((t - 0.38) / 0.34, 2));
      var waistG = Math.exp(-Math.pow((t + 0.16) / 0.28, 2));
      var rumpG = Math.exp(-Math.pow((t + 0.58) / 0.28, 2));
      var mod = 1 + chestBoost * chestG - waistStrength * waistG + rumpBoost * rumpG;
      var r = (i === 0 || i === steps) ? 0.002 : Math.min(1.04, Math.max(0.01, baseR * mod));
      pts.push(new T.Vector2(r, t));
    }
    var geo = new T.LatheGeometry(pts, segs);
    if (typeof geo.rotateX === 'function') geo.rotateX(Math.PI / 2);

    // Sculpt dorsal topline, ventral chest depth, tucked waist, and remap spherical dorsal-ventral UVs
    var pos = geo.attributes && geo.attributes.position;
    var uv = geo.attributes && geo.attributes.uv;
    if (pos && typeof pos.getX === 'function' && typeof pos.setXYZ === 'function') {
      var ventralTuck = clamp((7.5 - bcs) / 5.0, 0.01, 1.0) * (sp === 'cat' ? 0.11 : 0.10) * (fluffy ? 0.6 : 1.0);
      for (var vi = 0; vi < pos.count; vi++) {
        var vx = pos.getX(vi), vy = pos.getY(vi), vz = pos.getZ(vi);
        var chestZone = Math.exp(-Math.pow((vz - 0.42) / 0.36, 2));
        var waistZone = Math.exp(-Math.pow((vz + 0.20) / 0.32, 2));
        var backZone = Math.exp(-Math.pow((vz - (sp === 'cat' ? -0.10 : 0.38)) / 0.38, 2));
        if (vy < 0) {
          vy -= Math.abs(vy) * (0.055 + 0.03 * mus) * chestZone; // fuller sternum/chest
          vy += Math.abs(vy) * ventralTuck * waistZone;          // athletic waist tuck
        } else {
          vy += vy * (sp === 'cat' ? 0.045 : 0.035) * backZone;  // subtle topline / withers
        }
        // Subtle lateral ribcage & hip narrowing at waist
        vx *= (1 - waistStrength * 0.42 * waistZone + (bully ? 0.04 : 0.015) * chestZone);
        pos.setXYZ(vi, vx, vy, vz);
        if (uv && typeof uv.setXY === 'function') {
          var len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
          var su = 0.5 + Math.atan2(vx, vz) / (Math.PI * 2);
          var sv = 0.5 + Math.asin(clamp(vy / len, -1, 1)) / Math.PI;
          uv.setXY(vi, su, sv);
        }
      }
      pos.needsUpdate = true;
      if (uv) uv.needsUpdate = true;
      if (typeof geo.computeVertexNormals === 'function') geo.computeVertexNormals();
    }
    geo.userData = { sculpted: 'torso', sp: sp, bcs: bcs, muscle: mus };
    sculptGeoCache[key] = geo;
    sculptGeoCacheCount++;
    return geo;
  }

  // 2. Smooth tapered limb shaft via LatheGeometry (upper muscle -> joint -> slender lower limb)
  function taperedLimbGeo(opts) {
    var o = opts || {};
    var legR = o.legR || 0.075;
    var len = Math.max(0.05, o.len || 0.35);
    var isFront = o.isFront !== false;
    var mus = clamp(o.muscle || 0, 0, 1.5);
    var key = 'limb|' + Math.round(legR * 1000) + '|' + Math.round(len * 1000) + '|' + (isFront ? 'F' : 'B') + '|' + Math.round(mus * 10);
    if (sculptGeoCache[key]) return sculptGeoCache[key];
    if (!canLathe()) return new T.CapsuleGeometry(legR, len, 6, 12);

    var h = len + legR * 1.4;
    var half = h * 0.5;
    var topScale = (isFront ? 1.16 : 1.28) * (1 + 0.08 * mus);
    var midScale = isFront ? 0.94 : 0.98;
    var lowScale = 0.78;
    var ankleScale = 0.86;
    var profile = [
      [0.002, -half],
      [legR * ankleScale * 0.78, -half + legR * 0.22],
      [legR * ankleScale, -half + h * 0.14],
      [legR * lowScale, -half + h * 0.34],
      [legR * midScale, -half + h * 0.56],
      [legR * topScale, -half + h * 0.82],
      [legR * topScale * 0.92, half - legR * 0.30],
      [0.002, half]
    ];
    var pts = profile.map(function (pt) { return new T.Vector2(pt[0], pt[1]); });
    var geo = new T.LatheGeometry(pts, 14);
    geo.userData = { sculpted: 'limb', isFront: isFront };
    sculptGeoCache[key] = geo;
    sculptGeoCacheCount++;
    return geo;
  }

  // 3. Layered 3D paw with sculpted toes and plantar/digital paw pads
  function sculptedPaw(opts) {
    var o = opts || {};
    var legR = o.legR || 0.075;
    var pawCol = o.pawCol || '#d9a468';
    var padCol = o.padCol || (luma(pawCol) > 175 ? '#d89aa2' : '#3a2b2a');
    var grp = new T.Group();
    grp.userData = { sculpted: 'paw' };
    // Main arched paw cushion
    grp.add(mesh(sph(legR * 1.06), pawCol, 0, 0, legR * 0.24, 1.02, 0.72, 1.18));
    // 3 sculpted toe digits arranged in a gentle fan
    var padMat = mat('skin', padCol);
    [-1, 0, 1].forEach(function (ti) {
      var tx = ti * legR * 0.44;
      var tz = legR * (ti === 0 ? 1.08 : 0.94);
      var ty = -legR * 0.14;
      grp.add(mesh(sph(legR * 0.42), pawCol, tx, ty, tz, 0.86, 0.74, 1.08));
      // Tiny digital toe pad underneath
      grp.add(mesh(sph(legR * 0.24), padMat, tx, ty - legR * 0.32, tz + legR * 0.06, 0.92, 0.42, 0.95));
    });
    // Central metacarpal / plantar paw pad
    grp.add(mesh(sph(legR * 0.48), padMat, 0, -legR * 0.46, legR * 0.30, 1.08, 0.34, 0.95));
    return grp;
  }

  // 4. Multi-segment tapered curved tail (TubeGeometry along CatmullRomCurve3 with segmented fallback)
  function curvedTail(opts) {
    var o = opts || {};
    var type = o.type || 'long';
    var col = o.color || '#c98845';
    var tailMat = o.material || col;
    var tipMat = o.tipColor ? mat('fur', o.tipColor) : tailMat;
    var sp = o.sp === 'cat' ? 'cat' : 'dog';
    var flatFace = !!o.flatFace;
    var fluffy = !!o.fluffy;
    var grp = new T.Group();
    grp.userData = { sculpted: 'tail', tailType: type };

    if (type === 'stub') {
      if (canLathe()) {
        var sPts = [
          new T.Vector2(0.002, 0), new T.Vector2(0.056, 0.015), new T.Vector2(0.062, 0.065),
          new T.Vector2(0.048, 0.115), new T.Vector2(0.002, 0.14)
        ];
        grp.add(mesh(new T.LatheGeometry(sPts, 12), col, 0, 0, 0, 1, 1, 1, 0.06));
      } else {
        grp.add(mesh(sph(0.06), col, 0, 0.07, 0, 1, 1.4, 1, 0.07));
      }
      return grp;
    }

    if (type === 'curl') {
      if (canTube()) {
        var cPts = [
          new T.Vector3(0, 0.0, 0),
          new T.Vector3(0, 0.12, -0.09),
          new T.Vector3(0, 0.25, -0.05),
          new T.Vector3(0, 0.28, 0.08),
          new T.Vector3(0, 0.19, 0.14),
          new T.Vector3(0, 0.11, 0.09)
        ];
        var cCurve = new T.CatmullRomCurve3(cPts);
        var cRad = fluffy ? 0.072 : 0.052;
        var cGeo = new T.TubeGeometry(cCurve, 20, cRad, 10, false);
        // Taper tube smoothly toward tip
        var cPos = cGeo.attributes && cGeo.attributes.position;
        if (cPos && typeof cPos.getX === 'function' && typeof cPos.setXYZ === 'function') {
          var radSegs = 10, tubSegs = 20;
          for (var ci = 0; ci <= tubSegs; ci++) {
            var frac = ci / tubSegs;
            var center = cCurve.getPointAt(frac);
            var taper = (fluffy ? (0.85 + 0.35 * Math.sin(frac * Math.PI)) : 1.0) * (1 - 0.52 * Math.pow(frac, 1.4));
            for (var cj = 0; cj <= radSegs; cj++) {
              var idx = ci * (radSegs + 1) + cj;
              if (idx >= cPos.count) break;
              var dx = cPos.getX(idx) - center.x, dy = cPos.getY(idx) - center.y, dz = cPos.getZ(idx) - center.z;
              cPos.setXYZ(idx, center.x + dx * taper, center.y + dy * taper, center.z + dz * taper);
            }
          }
          cPos.needsUpdate = true;
          if (typeof cGeo.computeVertexNormals === 'function') cGeo.computeVertexNormals();
        }
        grp.add(mesh(cGeo, col, 0, 0, 0, 1, 1, 1, 0.06));
        grp.add(mesh(sph(cRad * 0.48), col, 0, 0.11, 0.09));
      } else {
        var tr = mesh(new T.TorusGeometry(0.13, fluffy ? 0.062 : 0.05, 8, 16, Math.PI * 1.5), col, 0, 0.14, 0.02, 1, 1, 1, 0.07);
        tr.rotation.y = Math.PI / 2;
        grp.add(tr);
      }
      return grp;
    }

    // Long or Fluffy: graceful multi-segment tapered curved tail rising along +Y with gentle Z curve
    var len = type === 'fluffy' ? (flatFace ? 0.54 : 0.60) : (sp === 'cat' ? 0.62 : 0.56);
    var baseR = type === 'fluffy' ? (flatFace ? 0.095 : 0.088) : 0.054;
    var tipR = type === 'fluffy' ? 0.044 : 0.022;
    var curvePts = sp === 'cat'
      ? [[0, 0.0, 0.0], [0, len * 0.24, -0.035], [0, len * 0.52, -0.055], [0, len * 0.78, -0.02], [0, len, 0.045]]
      : [[0, 0.0, 0.0], [0, len * 0.28, -0.03], [0, len * 0.58, -0.04], [0, len * 0.82, -0.015], [0, len, 0.025]];

    if (canTube()) {
      var vPts = curvePts.map(function (pt) { return new T.Vector3(pt[0], pt[1], pt[2]); });
      var curve = new T.CatmullRomCurve3(vPts);
      var tSegs = 20, rSegs = 10;
      var tGeo = new T.TubeGeometry(curve, tSegs, baseR, rSegs, false);
      var tPos = tGeo.attributes && tGeo.attributes.position;
      if (tPos && typeof tPos.getX === 'function' && typeof tPos.setXYZ === 'function') {
        for (var ti = 0; ti <= tSegs; ti++) {
          var tf = ti / tSegs;
          var ctr = curve.getPointAt(tf);
          var bulge = type === 'fluffy' ? (1 + 0.42 * Math.sin(tf * Math.PI)) : 1.0;
          var radRatio = ((baseR + (tipR - baseR) * Math.pow(tf, 1.15)) / baseR) * bulge;
          for (var tj = 0; tj <= rSegs; tj++) {
            var id2 = ti * (rSegs + 1) + tj;
            if (id2 >= tPos.count) break;
            var rx = tPos.getX(id2) - ctr.x, ry = tPos.getY(id2) - ctr.y, rz = tPos.getZ(id2) - ctr.z;
            tPos.setXYZ(id2, ctr.x + rx * radRatio, ctr.y + ry * radRatio, ctr.z + rz * radRatio);
          }
        }
        tPos.needsUpdate = true;
        if (typeof tGeo.computeVertexNormals === 'function') tGeo.computeVertexNormals();
      }
      grp.add(mesh(tGeo, tailMat, 0, 0, 0, 1, 1, 1, 0.05));
      var endPt = curvePts[curvePts.length - 1];
      grp.add(mesh(sph(tipR * (type === 'fluffy' ? 1.15 : 1.0)), tipMat, endPt[0], endPt[1], endPt[2]));
    } else {
      // Headless / minimal-mock fallback: 5-segment tapered curved chain
      var segCount = curvePts.length - 1;
      for (var si = 0; si < segCount; si++) {
        var p0 = curvePts[si], p1 = curvePts[si + 1];
        var dx2 = p1[0] - p0[0], dy2 = p1[1] - p0[1], dz2 = p1[2] - p0[2];
        var segLen = Math.sqrt(dx2 * dx2 + dy2 * dy2 + dz2 * dz2) || 0.1;
        var f0 = si / segCount, f1 = (si + 1) / segCount;
        var r0 = (baseR + (tipR - baseR) * f0) * (type === 'fluffy' ? (1 + 0.35 * Math.sin(f0 * Math.PI)) : 1);
        var r1 = (baseR + (tipR - baseR) * f1) * (type === 'fluffy' ? (1 + 0.35 * Math.sin(f1 * Math.PI)) : 1);
        var segM = mesh(new T.CylinderGeometry(r1, r0, segLen * 1.12, 8), tailMat, (p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, (p0[2] + p1[2]) * 0.5);
        segM.rotation.x = Math.atan2(dz2, dy2);
        grp.add(segM);
      }
      var lastP = curvePts[curvePts.length - 1];
      grp.add(mesh(sph(tipR * 1.05), tipMat, lastP[0], lastP[1], lastP[2]));
    }
    return grp;
  }

  // 5. Procedural radial iris + pupil CanvasTexture (vertical slit for cats, round for dogs)
  function irisTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var irisCol = o.irisCol || '#5c3c22';
    var pupilShape = o.pupilShape === 'slit' ? 'slit' : 'round';
    var flatFace = !!o.flatFace;
    var key = 'iris|' + irisCol + '|' + pupilShape + '|' + (flatFace ? 1 : 0);
    if (texCache[key]) return texCache[key];
    var S = 128, cv = createTexCanvas(S, S);
    if (!cv) return null;
    var ctx = cv.ctx, cx = S * 0.5, cy = S * 0.5, R = S * 0.48;
    var iRgb = parseHexRgb(irisCol);
    var outerRgb = mixRgb(iRgb, [18, 14, 10], 0.52);
    var brightRgb = mixRgb(iRgb, [255, 244, 210], 0.22);

    // Thin dark limbal eyeliner rim around clear iris ring
    ctx.fillStyle = '#14110e';
    ctx.fillRect(0, 0, S, S);
    if (typeof ctx.createRadialGradient === 'function' && typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
      var rg = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R);
      rg.addColorStop(0.0, rgbCss(brightRgb));
      rg.addColorStop(0.62, rgbCss(iRgb));
      rg.addColorStop(0.86, rgbCss(outerRgb));
      rg.addColorStop(1.0, '#14110e');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = irisCol;
      ctx.fillRect(10, 10, S - 20, S - 20);
    }

    // Fine organic radial iris fibers
    if (typeof ctx.beginPath === 'function' && typeof ctx.moveTo === 'function' && typeof ctx.lineTo === 'function' && typeof ctx.stroke === 'function') {
      ctx.lineWidth = 1.1;
      for (var fi = 0; fi < 28; fi++) {
        var ang = (fi / 28) * Math.PI * 2;
        ctx.strokeStyle = fi % 2 === 0 ? rgbCss(brightRgb, 0.18) : rgbCss(outerRgb, 0.22);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * R * 0.42, cy + Math.sin(ang) * R * 0.42);
        ctx.lineTo(cx + Math.cos(ang) * R * 0.86, cy + Math.sin(ang) * R * 0.86);
        ctx.stroke();
      }
    }

    // Pupil: natural large indoor-cat oval pupil (clear iris ring around it) vs warm dog round pupil
    ctx.fillStyle = '#0c0908';
    if (pupilShape === 'slit' && typeof ctx.beginPath === 'function' && typeof ctx.ellipse === 'function') {
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * (flatFace ? 0.54 : 0.48), R * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (typeof ctx.beginPath === 'function' && typeof ctx.arc === 'function') {
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.54, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(cx - 20, cy - 20, 40, 40);
    }

    var t = finalizeTex(cv.canvas, { srgb: true, repeat: [1, 1] });
    texCache[key] = t; texCacheCount++;
    return t;
  }

  // 6. Double-layered 3D eyeball (flattened dark limbal base + clearly visible front iris/pupil + subtle clear cornea)
  function buildLayeredEye(opts) {
    var o = opts || {};
    var r = o.radius || 0.068;
    var sd = o.side || 1;
    var sp = o.sp === 'cat' ? 'cat' : 'dog';
    var pupilShape = o.pupilShape || (sp === 'cat' ? 'slit' : 'round');
    var irisCol = o.irisCol || (sp === 'cat' ? '#8a9a48' : '#5a381e');
    var lidCol = o.lidCol || '#2a1d17';
    var flatFace = !!o.flatFace;

    var eyeGroup = new T.Group();
    eyeGroup.position.set(o.x || 0, o.y || 0, o.z || 0);
    eyeGroup.scale.set(1, 1, flatFace ? 0.45 : 0.48);
    eyeGroup.userData = { sculpted: 'layeredEye', pupilShape: pupilShape, irisCol: irisCol };

    // Flattened inner eyeball base (front surface at z = 0.432r, cleanly BEHIND iris/pupil/catchlights)
    var innerBase = mesh(sph(r * 0.96), mat('eye', '#151210', { roughness: 0.35, clearcoat: 0.10, envMapIntensity: 0.20 }), 0, 0, 0, 1, 1, 0.45);
    eyeGroup.add(innerBase);

    // Iris front disc at z = 0.48r (100% in front of innerBase, subtle self-illumination keeps iris color legible in shade)
    var iTex = irisTex({ irisCol: irisCol, pupilShape: pupilShape, flatFace: flatFace });
    var irisMesh;
    if (iTex) {
      var irisMat = mat('eye', '#ffffff', { map: iTex, emissiveMap: iTex, emissive: '#ffffff', emissiveIntensity: 0.16, roughness: 0.38, clearcoat: 0.0, envMapIntensity: 0.22 });
      irisMesh = new T.Mesh(new T.CircleGeometry(r * 0.87, 24), irisMat);
      irisMesh.position.set(0, 0, r * 0.48);
      eyeGroup.add(irisMesh);
    } else {
      irisMesh = mesh(sph(r * 0.88), mat('eye', irisCol, { roughness: 0.38, clearcoat: 0.0, envMapIntensity: 0.25 }), 0, 0, r * 0.18, 1, 1, 0.42);
      eyeGroup.add(irisMesh);
    }
    // Dark pupil core in front of iris (front at z = 0.576r, leaves clear colored iris ring visible)
    var pupilMesh = mesh(
      sph(r * 0.54),
      mat('eye', '#0a0807', { roughness: 0.18, clearcoat: 0.10, envMapIntensity: 0.15 }),
      0, 0, r * (iTex ? 0.50 : 0.55),
      pupilShape === 'slit' ? (flatFace ? 0.84 : 0.78) : 0.86,
      pupilShape === 'slit' ? 1.02 : 0.86,
      0.14
    );
    pupilMesh.userData = { pupilShape: pupilShape };
    eyeGroup.add(pupilMesh);

    // Subtle clear glossy cornea dome (front at z = 0.832r, low opacity = zero milky haze, natural eye sheen)
    var corneaMat = mat('eye', '#ffffff', { transparent: true, opacity: 0.06, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.12, envMapIntensity: 0.35, depthWrite: false });
    var corneaMesh = new T.Mesh(sph(r * 0.99), corneaMat);
    corneaMesh.scale.set(1, 1, 0.84);
    corneaMesh.userData = { cornea: true };
    eyeGroup.add(corneaMesh);

    // Crisp, natural catchlights cleanly in front of pupil (z = 0.62r) and inside cornea
    eyeGroup.add(mesh(sph(r * 0.18), new T.MeshBasicMaterial({ color: 0xfbfaf6 }), r * 0.26, r * 0.28, r * 0.62, 1, 1, 0.22));
    eyeGroup.add(mesh(sph(r * 0.08), new T.MeshBasicMaterial({ color: 0xe8e6de }), -r * 0.24, -r * 0.22, r * 0.62, 1, 1, 0.22));

    // Subtle, flush upper & lower eyelid lash-line arcs framing the eye socket
    var eyelids = new T.Group();
    eyelids.position.set(o.x || 0, o.y || 0, (o.z || 0) + r * 0.02);
    eyelids.userData = { sculpted: 'eyelids' };
    var lidMat = mat('fur', lidCol);
    var upperLid = new T.Mesh(new T.TorusGeometry(r * 0.97, r * 0.055, 7, 16, Math.PI * 0.86), lidMat);
    upperLid.rotation.z = Math.PI * 0.07 - sd * 0.06;
    upperLid.scale.set(1.0, 0.98, 0.42);
    eyelids.add(upperLid);
    var lowerLid = new T.Mesh(new T.TorusGeometry(r * 0.96, r * 0.032, 6, 14, Math.PI * 0.64), lidMat);
    lowerLid.rotation.z = Math.PI + Math.PI * 0.18 - sd * 0.04;
    lowerLid.scale.set(1.0, 0.95, 0.36);
    eyelids.add(lowerLid);

    return { group: eyeGroup, eyelids: eyelids, irisMesh: irisMesh, corneaMesh: corneaMesh, pupilMesh: pupilMesh };
  }

  // 7. Thin-walled curved 3D ear shell with recessed inner concha
  function sculptedEarPinna(opts) {
    var o = opts || {};
    var type = o.type || 'prick';
    var hr = o.hr || 0.3;
    var es = o.es || 1;
    var sd = o.side || 1;
    var ec = o.earCol || '#b88855';
    var col2 = o.col2 || '#f2e8dc';
    var innerCol = o.innerCol || (type === 'bully' ? '#cfa09c' : (type === 'collie' ? '#e2a898' : '#e8b5b0'));

    var em = new T.Group();
    em.userData = { sculpted: 'earPinna', earType: type };

    // Helper for thin-walled curved open shell via LatheGeometry (concave front facing +Z)
    function makeShell(rad, h, tipRound, phiSpan) {
      if (!canLathe()) return new T.ConeGeometry(rad, h, 8);
      var span = phiSpan || Math.PI * 1.12;
      var phiStart = Math.PI - span * 0.5; // centered around -Z so opening faces +Z
      var pts = [
        new T.Vector2(rad * 0.92, 0),
        new T.Vector2(rad * 1.02, h * 0.22),
        new T.Vector2(rad * 0.86, h * 0.52),
        new T.Vector2(rad * (tipRound ? 0.58 : 0.42), h * 0.78),
        new T.Vector2(rad * (tipRound ? 0.26 : 0.10), h * 0.95),
        new T.Vector2(0.002, h)
      ];
      return new T.LatheGeometry(pts, 12, phiStart, span);
    }

    var outerMat = mat('fur', ec, { side: T.DoubleSide });
    var innerMat = mat('skin', innerCol, { side: T.DoubleSide });

    if (type === 'flatcat') {
      var feh = hr * 0.34, fer = hr * 0.22;
      em.add(mesh(makeShell(fer, feh, true, Math.PI * 1.16), outerMat, 0, 0, 0, 1.05, 0.96, 0.62, 0.05));
      em.add(mesh(sph(fer * 0.42), ec, 0, feh * 0.84, -fer * 0.08, 1.02, 0.58, 0.56));
      em.add(mesh(makeShell(fer * 0.72, feh * 0.74, true, Math.PI * 0.96), innerMat, 0, feh * 0.06, hr * 0.032, 0.96, 0.94, 0.42));
      em.add(mesh(sph(fer * 0.40), col2, -sd * fer * 0.22, feh * 0.16, hr * 0.06, 0.85, 0.72, 0.52));
      return { em: em, pos: [sd * hr * 0.78, hr * 0.52, -hr * 0.04], kind: 'up' };
    }
    if (type === 'cocker') {
      // Thin-walled curved drop ear base + 3-tier cascading wavy feather tufts
      var ceh = hr * 1.12, cer = hr * 0.30;
      var cShell = mesh(makeShell(cer, ceh, true, Math.PI * 1.04), outerMat, sd * hr * 0.10, -hr * 0.08, 0.02, 0.68, 1.0, 0.96, 0.05);
      cShell.rotation.x = Math.PI;
      em.add(cShell);
      var cInner = mesh(makeShell(cer * 0.76, ceh * 0.80, true, Math.PI * 0.88), innerMat, sd * hr * 0.06, -hr * 0.12, 0.03, 0.58, 0.96, 0.76);
      cInner.rotation.x = Math.PI;
      em.add(cInner);
      em.add(mesh(sph(hr * 0.29), ec, sd * hr * 0.16, -hr * 0.88, 0.04, 0.66, 1.48, 1.02, 0.045));
      em.add(mesh(sph(hr * 0.26), col2, sd * hr * 0.18, -hr * 1.30, 0.05, 0.74, 1.02, 0.94, 0.04));
      [-0.56, -0.92, -1.24].forEach(function (wy, wi) {
        em.add(mesh(sph(hr * 0.155), wi === 2 ? col2 : ec, sd * hr * 0.24, hr * wy, (wi % 2 ? 0.08 : -0.04) * hr, 0.64, 0.78, 0.88));
      });
      return { em: em, pos: [sd * hr * 0.84, hr * 0.26, -hr * 0.04], kind: 'hang' };
    }
    if (type === 'bully') {
      var beh = hr * 0.46 * es, ber = hr * 0.24 * es;
      em.add(mesh(makeShell(ber, beh, false, Math.PI * 1.12), outerMat, 0, 0, 0, 1.0, 1.0, 0.56, 0.05));
      em.add(mesh(makeShell(ber * 0.72, beh * 0.74, false, Math.PI * 0.92), innerMat, 0, beh * 0.05, hr * 0.03, 0.94, 0.95, 0.40));
      var bTip = new T.Group();
      bTip.position.set(sd * ber * 0.15, beh * 0.82, -hr * 0.02);
      bTip.rotation.set(0.45, 0, -sd * 0.68);
      bTip.add(mesh(makeShell(ber * 0.56, hr * 0.22, true, Math.PI * 1.1), outerMat, 0, 0, 0, 1, 1, 0.5));
      em.add(bTip);
      return { em: em, pos: [sd * hr * 0.74, hr * 0.66, -hr * 0.06], kind: 'up' };
    }
    if (type === 'collie') {
      // Semi-prick Border Collie ear (keeps em.children.length >= 4)
      var eh = hr * 0.62 * es, er = hr * 0.30 * es;
      em.add(mesh(makeShell(er, eh, false, Math.PI * 1.14), outerMat, 0, 0, 0, 1, 1, 0.54, 0.05));
      em.add(mesh(makeShell(er * 0.72, eh * 0.76, false, Math.PI * 0.94), innerMat, 0, eh * 0.05, hr * 0.038, 0.94, 0.95, 0.40));
      var earTip = new T.Group();
      earTip.position.set(0, eh * 0.86, 0);
      earTip.rotation.set(0.88, 0, -sd * 0.32);
      earTip.add(mesh(makeShell(er * 0.66, hr * 0.34 * es, true, Math.PI * 1.1), outerMat, 0, 0, 0, 1, 1, 0.48, 0.045));
      em.add(earTip);
      em.add(mesh(sph(hr * 0.14 * es), col2, sd * hr * 0.16, hr * 0.08, -hr * 0.02, 0.75, 1.1, 0.7));
      return { em: em, pos: [sd * hr * 0.60, hr * 0.68, -hr * 0.04], kind: 'up' };
    }
    if (type === 'prick' || type === 'cat') {
      var isCat = type === 'cat';
      var ph = isCat ? hr * 0.58 : hr * 0.82 * es;
      var prRad = isCat ? hr * 0.30 : hr * 0.31 * es;
      em.add(mesh(makeShell(prRad, ph, isCat, Math.PI * 1.16), outerMat, 0, 0, 0, 1, 1, 0.60, 0.055));
      em.add(mesh(makeShell(prRad * 0.70, ph * 0.76, isCat, Math.PI * 0.92), innerMat, 0, ph * 0.06, hr * 0.032, 0.94, 0.94, 0.40));
      // Subtle ear-base fur tuft
      em.add(mesh(sph(prRad * 0.34), col2, -sd * prRad * 0.24, ph * 0.14, hr * 0.05, 0.85, 0.65, 0.45));
      return { em: em, pos: [sd * hr * (isCat ? 0.58 : 0.55), hr * 0.72, -hr * 0.05], kind: 'up' };
    }
    if (type === 'long') {
      var lh = hr * 1.15, lr = hr * 0.29;
      var lShell = mesh(makeShell(lr, lh, true, Math.PI * 1.04), outerMat, sd * hr * 0.10, -hr * 0.04, 0, 0.66, 1.0, 0.96, 0.05);
      lShell.rotation.x = Math.PI;
      em.add(lShell);
      var lInner = mesh(makeShell(lr * 0.74, lh * 0.82, true, Math.PI * 0.86), innerMat, sd * hr * 0.06, -hr * 0.08, 0.01, 0.56, 0.96, 0.74);
      lInner.rotation.x = Math.PI;
      em.add(lInner);
      return { em: em, pos: [sd * hr * 0.86, hr * 0.5, -hr * 0.02], kind: 'hang' };
    }
    if (type === 'beagle') {
      // 米格魯專屬：兩片寬大圓潤、自然下垂過臉頰的長垂耳（完整突出於頭部外側）
      var bh = hr * 1.04, br = hr * 0.34;
      var bRoot = mesh(sph(hr * 0.22), ec, sd * hr * 0.04, -hr * 0.04, 0, 0.72, 0.86, 1.12, 0.04);
      em.add(bRoot);
      var bShell = mesh(makeShell(br, bh, true, Math.PI * 1.06), outerMat, sd * hr * 0.14, -hr * 0.04, hr * 0.02, 0.54, 1.0, 0.96, 0.05);
      bShell.rotation.set(Math.PI - 0.06, sd * 0.18, sd * 0.10);
      em.add(bShell);
      var bFlap = mesh(sph(hr * 0.34), ec, sd * hr * 0.16, -hr * 0.48, hr * 0.04, 0.42, 1.48, 0.98, 0.045);
      bFlap.rotation.set(-0.06, sd * 0.14, sd * 0.10);
      em.add(bFlap);
      var bTip = mesh(sph(hr * 0.24), ec, sd * hr * 0.20, -hr * 0.92, hr * 0.08, 0.36, 0.74, 0.88, 0.04);
      em.add(bTip);
      var bInner = mesh(makeShell(br * 0.74, bh * 0.80, true, Math.PI * 0.86), innerMat, sd * hr * 0.08, -hr * 0.08, hr * 0.02, 0.46, 0.94, 0.74);
      bInner.rotation.set(Math.PI - 0.06, sd * 0.18, sd * 0.10);
      em.add(bInner);
      return { em: em, pos: [sd * hr * 0.90, hr * 0.44, -hr * 0.02], kind: 'hang' };
    }
    if (type === 'floppy') {
      // 拉布拉多／黃金／貴賓／米克斯：兩片立體下垂垂耳瓣，自然垂掛於臉頰兩側
      var fh = hr * 0.84, fr = hr * 0.30;
      var fRoot = mesh(sph(hr * 0.20), ec, sd * hr * 0.03, -hr * 0.02, 0, 0.74, 0.82, 1.04, 0.04);
      em.add(fRoot);
      var fShell = mesh(makeShell(fr, fh, true, Math.PI * 1.06), outerMat, sd * hr * 0.12, -hr * 0.04, hr * 0.03, 0.52, 1.0, 0.94, 0.05);
      fShell.rotation.set(Math.PI - 0.08, sd * 0.22, sd * 0.14);
      em.add(fShell);
      var fFlap = mesh(sph(hr * 0.30), ec, sd * hr * 0.14, -hr * 0.38, hr * 0.04, 0.40, 1.28, 0.92, 0.045);
      fFlap.rotation.set(-0.08, sd * 0.16, sd * 0.14);
      em.add(fFlap);
      var fTip = mesh(sph(hr * 0.19), ec, sd * hr * 0.19, -hr * 0.72, hr * 0.08, 0.34, 0.78, 0.76, 0.04);
      em.add(fTip);
      var fInner = mesh(makeShell(fr * 0.74, fh * 0.78, true, Math.PI * 0.86), innerMat, sd * hr * 0.07, -hr * 0.08, hr * 0.03, 0.44, 0.94, 0.72);
      fInner.rotation.set(Math.PI - 0.08, sd * 0.22, sd * 0.14);
      em.add(fInner);
      return { em: em, pos: [sd * hr * 0.88, hr * 0.48, -hr * 0.02], kind: 'hang' };
    }
    // 'fold' (e.g. Schnauzer)
    var fdh = hr * 0.44, fdr = hr * 0.20;
    var fdShell = mesh(makeShell(fdr, fdh, true, Math.PI * 1.06), outerMat, sd * hr * 0.08, -hr * 0.02, hr * 0.02, 0.62, 1.0, 0.92, 0.05);
    fdShell.rotation.set(Math.PI, 0, sd * 0.28);
    em.add(fdShell);
    var fdInner = mesh(makeShell(fdr * 0.74, fdh * 0.78, true, Math.PI * 0.88), innerMat, sd * hr * 0.05, -hr * 0.05, hr * 0.03, 0.54, 0.94, 0.70);
    fdInner.rotation.set(Math.PI, 0, sd * 0.28);
    em.add(fdInner);
    return { em: em, pos: [sd * hr * 0.82, hr * 0.62, 0], kind: 'hang' };
  }

  // 8. Sculpted muzzle with smooth nasal bridge, 3D wet nose + nostril dimples, and natural mouth corners
  function sculptedMuzzle(opts) {
    var o = opts || {};
    var head = o.head, hr = o.hr || 0.3, sc = o.sc || hr * 0.4;
    var snY = o.snY, snZ = o.snZ, tipZ = o.tipZ, sz = o.sz || 1;
    var snCol = o.snCol || '#f2e8dc', baseCol = o.baseCol || snCol;
    var noseCol = o.noseCol || '#2a1a1a', bully = !!o.bully, sp = o.sp || 'dog';

    var grp = new T.Group();
    grp.userData = { sculpted: 'muzzle' };
    // Smooth nasal bridge transition from forehead onto dorsal muzzle
    var bridgeLen = Math.max(hr * 0.22, (tipZ - snZ) * 0.82);
    var bridge = mesh(sph(sc * 0.58), baseCol, 0, snY + sc * 0.42, (snZ + tipZ) * 0.48, 0.78, 0.56, bridgeLen / (sc * 0.58) * 0.58);
    bridge.rotation.x = 0.26;
    grp.add(bridge);
    // Main sculpted muzzle volume
    grp.add(mesh(sph(sc), snCol, 0, snY, snZ, bully ? 1.24 : 0.96, bully ? 0.86 : 0.76, sz, 0.045));
    // Twin subtle upper-lip / whisker pads flanking philtrum
    [-1, 1].forEach(function (sd) {
      grp.add(mesh(sph(sc * 0.46), snCol, sd * sc * 0.36, snY - sc * 0.14, tipZ - sc * 0.38, 0.92, 0.76, 0.84));
    });
    // Subtle rounded chin beneath jaw
    grp.add(mesh(sph(sc * 0.44), snCol, 0, snY - sc * 0.42, tipZ - sc * 0.46, 0.95, 0.60, 0.78));

    // 3D sculpted wet nose (shield/heart contour + dorsal pad + twin recessed nostril dimples + philtrum)
    var noseG = new T.Group();
    noseG.position.set(0, snY + sc * 0.46, tipZ - hr * 0.02);
    noseG.userData = { sculpted: 'wetNose' };
    var wetNoseMat = mat('wet', noseCol);
    noseG.add(mesh(sph(hr * 0.102), wetNoseMat, 0, 0, 0, sp === 'cat' ? 1.10 : 1.24, sp === 'cat' ? 0.78 : 0.86, 0.88));
    noseG.add(mesh(sph(hr * 0.056), wetNoseMat, 0, -hr * 0.045, hr * 0.015, 0.82, 0.88, 0.72));
    // Subtle recessed nostril dimples
    var nostrilMat = mat('matte', '#0d0909');
    [-1, 1].forEach(function (sd) {
      var nos = mesh(sph(hr * 0.022), nostrilMat, sd * hr * 0.048, -hr * 0.012, hr * 0.072, 1.15, 0.72, 0.48);
      nos.rotation.z = -sd * 0.32;
      noseG.add(nos);
    });
    // Philtrum groove line below nose
    noseG.add(mesh(new T.CylinderGeometry(hr * 0.008, hr * 0.008, hr * 0.085, 6), nostrilMat, 0, -hr * 0.09, hr * 0.035));
    grp.add(noseG);
    if (head) head.add(grp);
    return { group: grp, nose: noseG };
  }

  // 9. Streamlined tapered teardrop/feather fur tuft geometry (LatheGeometry + sph fallback)
  function teardropTuftGeo(opts) {
    var o = opts || {};
    var key = 'tuft|' + (o.segs || 10);
    if (sculptGeoCache[key]) return sculptGeoCache[key];
    if (!canLathe()) return sph(1);
    var pts = [
      new T.Vector2(0.002, -1.0),
      new T.Vector2(0.28, -0.72),
      new T.Vector2(0.68, -0.25),
      new T.Vector2(0.96, 0.25),
      new T.Vector2(0.84, 0.68),
      new T.Vector2(0.42, 0.92),
      new T.Vector2(0.002, 1.0)
    ];
    var geo = new T.LatheGeometry(pts, o.segs || 10);
    geo.userData = { sculpted: 'furTuft' };
    sculptGeoCache[key] = geo;
    sculptGeoCacheCount++;
    return geo;
  }

  // 10. Layered long-hair fur tufts for chest ruff, cheek plumes, and tail feathers
  function addLongHairTufts(opts) {
    var o = opts || {};
    var upper = o.upper, head = o.head, tail = o.tail;
    var tw = o.tw, th = o.th, tl = o.tl, hr = o.hr;
    var col = o.col, col2 = o.col2 || col, tailCol = o.tailCol || col;
    var style = o.style || 'silky'; // 'silky' (golden/cocker/ragdoll) | 'plush' (samoyed/pom/persian)
    var tuftGeo = teardropTuftGeo();
    var added = [];

    // 1. Streamlined layered chest ruff / mane tufts (2 overlapping tiers)
    if (upper) {
      var chestAngles = style === 'plush' ? [-0.62, -0.32, 0, 0.32, 0.62] : [-0.46, -0.18, 0.18, 0.46];
      chestAngles.forEach(function (ang, idx) {
        var isCenter = Math.abs(ang) < 0.25;
        var sx = tw * (style === 'plush' ? 0.28 : 0.24) * (isCenter ? 1.15 : 0.92);
        var sy = th * (style === 'plush' ? 0.46 : 0.42) * (isCenter ? 1.12 : 0.95);
        var sz = tl * 0.22;
        var tMesh = mesh(
          tuftGeo,
          idx % 2 === 0 ? col2 : col,
          Math.sin(ang) * tw * 0.56,
          -th * (isCenter ? 0.26 : 0.18),
          tl * (0.76 - Math.abs(ang) * 0.22),
          sx, sy, sz
        );
        tMesh.rotation.set(0.36, Math.sin(ang) * 0.42, -ang * 0.45);
        upper.add(tMesh);
        added.push(tMesh);
      });
    }

    // 2. Layered cheek plumes / sideburns framing the jaw
    if (head) {
      [-1, 1].forEach(function (sd) {
        [0, 1].forEach(function (tier) {
          var ck = mesh(
            tuftGeo,
            tier === 0 ? col2 : col,
            sd * hr * (0.76 + tier * 0.08),
            -hr * (0.20 + tier * 0.14),
            hr * (0.22 - tier * 0.14),
            hr * (style === 'plush' ? 0.26 : 0.20),
            hr * (style === 'plush' ? 0.38 : 0.34),
            hr * 0.22
          );
          ck.rotation.set(0.28, sd * 0.45, sd * (0.52 + tier * 0.16));
          head.add(ck);
          added.push(ck);
        });
      });
    }

    // 3. Flowing tail plume feathers along the tail arc
    if (tail) {
      var nFeathers = style === 'plush' ? 5 : 4;
      for (var fi = 0; fi < nFeathers; fi++) {
        var frac = (fi + 1) / (nFeathers + 1);
        var fScale = Math.sin(frac * Math.PI) * (style === 'plush' ? 1.08 : 0.96);
        var plume = mesh(
          tuftGeo,
          fi === nFeathers - 1 ? col2 : tailCol,
          0,
          0.10 + frac * 0.42,
          -0.055 - fScale * 0.04,
          0.068 * fScale,
          0.16 * fScale,
          0.072 * fScale
        );
        plume.rotation.x = 0.62 + frac * 0.22;
        tail.add(plume);
        added.push(plume);
      }
    }
    return added;
  }

  // ===== Phase 4B: Exotic Pets & Wild Birds Silhouette Helpers =====
  function sculptedBirdWing(opts) {
    opts = opts || {};
    var sd = opts.side || 1;
    var wThick = opts.wThick || 0.08;
    var wHeight = opts.wHeight || 0.28;
    var wLen = opts.wLen || 0.26;
    var mainMat = opts.wingMat || opts.mainCol || '#4a9a3a';
    var secCol = opts.secCol || opts.mainCol || '#4a9a3a';
    var tipCol = opts.tipCol || opts.mainCol || '#3a7a2e';
    var wp = new T.Group();
    var tuftG = teardropTuftGeo({ segs: 8 });

    // Tier 1: Rounded shoulder coverts hugging the upper flank
    var coverts = mesh(sph(1), mainMat, sd * wThick * 0.28, -wHeight * 0.24, -wLen * 0.06, wThick * 0.92, wHeight * 0.52, wLen * 0.66, 0.04);
    coverts.rotation.set(-0.46, sd * 0.08, -sd * 0.08);
    wp.add(coverts);

    // Tier 2: Arched secondary feather deck curving smoothly back
    var sec = mesh(tuftG, secCol, sd * wThick * 0.42, -wHeight * 0.52, -wLen * 0.22, wThick * 0.72, wLen * 0.86, wHeight * 0.44, 0.04);
    sec.rotation.set(-Math.PI * 0.5 - 0.44, sd * 0.06, -sd * 0.06);
    wp.add(sec);

    // Tier 3: Layered tapered primary flight feathers
    var nPrim = opts.primaries || 3;
    for (var pi = 0; pi < nPrim; pi++) {
      var frac = pi / Math.max(1, nPrim - 1);
      var pScale = 1.0 - frac * 0.16;
      var pm = mesh(
        tuftG,
        tipCol,
        sd * (wThick * (0.48 - frac * 0.10)),
        -wHeight * (0.58 + frac * 0.14),
        -wLen * (0.34 + frac * 0.22),
        wThick * 0.34 * pScale,
        wLen * (0.64 + frac * 0.12),
        wHeight * 0.20 * pScale,
        0.035
      );
      pm.rotation.set(-Math.PI * 0.5 - 0.50 - frac * 0.06, sd * (0.04 - frac * 0.04), -sd * 0.04);
      wp.add(pm);
    }

    if (opts.wingSpot) {
      var spM = mesh(sph(1), opts.wingSpot, sd * wThick * 0.85, -wHeight * 0.28, wLen * 0.04, wThick * 0.36, wHeight * 0.26, wLen * 0.32);
      spM.rotation.x = -0.45;
      wp.add(spM);
    }
    if (opts.piedCol) {
      var pdM = mesh(sph(1), opts.piedCol, sd * wThick * 0.82, -wHeight * 0.62, -wLen * 0.34, wThick * 0.42, wHeight * 0.38, wLen * 0.42);
      pdM.rotation.x = -0.48;
      wp.add(pdM);
    }
    if (opts.bars && opts.barCol) {
      for (var bi = 0; bi < 4; bi++) {
        var br = mesh(new T.BoxGeometry(0.01, 0.012, wLen * 0.96), opts.barCol, sd * wThick * 0.95, -wHeight * (0.18 + bi * 0.20), -wLen * 0.16);
        br.rotation.x = -0.42;
        wp.add(br);
      }
    } else if (opts.barCol) {
      var wb = mesh(new T.BoxGeometry(0.014, 0.022, wLen * 0.92), opts.barCol, sd * wThick * 0.98, -wHeight * 0.22, -wLen * 0.08);
      wb.rotation.x = -0.22;
      wp.add(wb);
      if (opts.doubleBar) {
        var wb2 = mesh(new T.BoxGeometry(0.014, 0.022, wLen * 0.80), opts.barCol, sd * wThick * 0.98, -wHeight * 0.42, -wLen * 0.12);
        wb2.rotation.x = -0.22;
        wp.add(wb2);
      }
    }
    wp.userData = { sculptedWing: true, side: sd };
    return wp;
  }

  function sculptedTailFan(opts) {
    opts = opts || {};
    var width = opts.width || 0.14;
    var length = opts.length || 0.24;
    var feathers = opts.feathers || 5;
    var col = opts.col || '#4a9a3a';
    var tipCol = opts.tipCol || null;
    var g = new T.Group();
    var tuftG = teardropTuftGeo({ segs: 7 });
    var half = (feathers - 1) * 0.5;
    for (var i = 0; i < feathers; i++) {
      var frac = half > 0 ? (i - half) / half : 0;
      var fLen = length * (1.0 - Math.abs(frac) * 0.16);
      var fW = (width / Math.max(2, feathers * 0.68));
      var fm = mesh(
        tuftG,
        col,
        frac * width * 0.34,
        fLen * 0.46,
        Math.abs(frac) * 0.008,
        fW,
        fLen,
        0.018,
        0.04
      );
      fm.rotation.z = -frac * 0.22;
      g.add(fm);
      if (tipCol) {
        var tm = mesh(
          tuftG,
          tipCol,
          frac * width * 0.40,
          fLen * 0.82,
          Math.abs(frac) * 0.010,
          fW * 0.92,
          fLen * 0.30,
          0.020
        );
        tm.rotation.z = -frac * 0.22;
        g.add(tm);
      }
    }
    g.userData = { sculptedTailFan: true, feathers: feathers };
    return g;
  }

  function sculptedBeak(opts) {
    opts = opts || {};
    var r = opts.r || 0.06;
    var len = opts.len || 0.14;
    var hooked = !!opts.hooked;
    var upperCol = opts.upperCol || '#e8e0c8';
    var lowerCol = opts.lowerCol || upperCol;
    var g = new T.Group();
    var upMat = mat('keratin', upperCol);
    var loMat = mat('keratin', lowerCol);

    // Smooth lore/beak base transition
    g.add(mesh(sph(r * 0.72), upMat, 0, r * 0.08, -len * 0.12, 0.96, 0.82, 0.78));

    // Upper mandible (curved hook for parrots or sleek tapered bill)
    var upGeo = new T.ConeGeometry(r * 0.78, len, 10);
    upGeo.rotateX(Math.PI / 2 + (hooked ? 0.38 : 0.08));
    g.add(mesh(upGeo, upMat, 0, r * 0.04, len * 0.36, 0.92, hooked ? 1.05 : 0.78, 1.0, 0.045));
    if (hooked) {
      var tipGeo = new T.ConeGeometry(r * 0.38, len * 0.56, 8);
      tipGeo.rotateX(Math.PI / 2 + 0.92);
      g.add(mesh(tipGeo, upMat, 0, -r * 0.36, len * 0.66, 0.82, 1.0, 0.95));
    }

    // Lower mandible tucked smoothly beneath upper bill
    var loGeo = new T.ConeGeometry(r * 0.56, len * 0.72, 8);
    loGeo.rotateX(Math.PI / 2 - (hooked ? 0.04 : 0.06));
    g.add(mesh(loGeo, loMat, 0, -r * 0.28, len * 0.24, 0.86, 0.68, 0.95));

    if (opts.cereCol) {
      g.add(mesh(sph(r * 0.42), mat('keratin', opts.cereCol), 0, r * 0.34, len * 0.02, 1.32, 0.74, 0.62));
    }
    g.userData = { sculptedBeak: true, hooked: hooked };
    return g;
  }

  function sculptedCarapaceGeo(opts) {
    opts = opts || {};
    var striped = !!opts.striped;
    var key = 'carapace|' + (striped ? 'st' : 'sl');
    if (sculptGeoCache[key]) return sculptGeoCache[key];
    var geo;
    if (canLathe()) {
      var pts = [];
      var steps = 14;
      for (var i = 0; i <= steps; i++) {
        var u = i / steps; // 0 = top apex, 1 = marginal skirt rim
        var ang = u * Math.PI * 0.5;
        var rx = Math.sin(ang);
        // Natural vaulted carapace dome with gentle marginal skirt flare near u > 0.78
        var flare = u > 0.76 ? Math.pow((u - 0.76) / 0.24, 1.8) * (striped ? 0.085 : 0.055) : 0;
        var arch = striped ? Math.pow(Math.cos(ang), 0.82) : Math.pow(Math.cos(ang), 0.92);
        pts.push(new T.Vector2(Math.max(0.002, rx + flare), arch));
      }
      // Slight underside tuck at the marginal rim
      pts.push(new T.Vector2(1.0 + (striped ? 0.055 : 0.03), -0.045));
      geo = new T.LatheGeometry(pts, 28);
      if (geo.computeVertexNormals) geo.computeVertexNormals();
      // Top-down planar/dome UV mapping matching shellTex
      var pos = geo.attributes && geo.attributes.position;
      var uv = geo.attributes && geo.attributes.uv;
      if (pos && uv && typeof uv.setXY === 'function') {
        for (var vi = 0; vi < pos.count; vi++) {
          var px = pos.getX(vi), pz = pos.getZ(vi);
          uv.setXY(vi, clamp(px * 0.46 + 0.5, 0, 1), clamp(pz * 0.46 + 0.5, 0, 1));
        }
        uv.needsUpdate = true;
      }
    } else {
      geo = new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    }
    geo._sculpted = true;
    sculptGeoCache[key] = geo;
    sculptGeoCacheCount++;
    return geo;
  }

  var SIZE = { L: 1.1, M: 0.85, S: 0.55, C: 0.65 };
  var SIZE_OF = { akita: 'L', doberman: 'L', labrador: 'L', blacklab: 'L', golden: 'L', samoyed: 'L', gsd: 'L',
    twnative: 'M', shiba: 'M', mixdog: 'M', twdog: 'M', corgi: 'M', beagle: 'M', cockerBrown: 'M', americanBully: 'M',
    maltese: 'S', pom: 'S', yorkie: 'S', schnauzer: 'S', chihuahua: 'S', chiBW: 'S', poodleBlack: 'S', poodleOrange: 'S', poodleCream: 'S', poodleRed: 'S' };
  for (var pk in PARAMS) PARAMS[pk].s = SIZE[PARAMS[pk].sp === 'cat' ? 'C' : (SIZE_OF[pk] || 'M')];
  function B(o) {
    var d = { sp: 'bird', s: 0.6, col: '#7ccf5a', col2: '#c9ec8a', col3: '#4a9a3a', hc: null, ck: null, bk: '#e8e0c8', crest: null, crestN: 0, tc: null, tail: 0.5, leg: '#9a8f8a', bars: false, barCol: null, cere: null, throatSpots: null, pied: null, cap: null, face: null, eye: '#14100e' };
    for (var k in o) d[k] = o[k];
    return d;
  }
  var EXO = {
    cockatoo: B({ s: 0.72, col: '#fbfbf6', col2: '#ffffff', col3: '#f1f1ea', bk: '#2a2a2e', crest: '#f6d33a', crestN: 6, tail: 0.45 }),
    grey: B({ s: 0.66, col: '#9aa0a8', col2: '#b8bdc4', col3: '#7b818a', bk: '#1f1f22', tc: '#d9332b', tail: 0.3, face: '#e9ecef' }),
    myna: B({ s: 0.56, col: '#232326', col2: '#2e2e33', col3: '#1a1a1d', bk: '#f2c230', leg: '#f2c230', tail: 0.4, face: '#f2c230', wingSpot: '#ffffff' }),
    monk: B({ s: 0.56, col: '#6ccf5a', col2: '#c9cdd2', col3: '#3f9a45', hc: '#cfd3d8', bk: '#e8b890', tc: '#3f9a45', tail: 0.6 }),
    gcaique: B({ s: 0.54, col: '#62b84a', col2: '#fbfaf2', col3: '#4a9a3a', hc: '#f2a53a', bk: '#2f2f33', tc: '#62b84a', tail: 0.3, belly: true }),
    bcaique: B({ s: 0.54, col: '#62b84a', col2: '#fbfaf2', col3: '#4a9a3a', hc: '#f2a53a', cap: '#1f1f22', bk: '#2f2f33', tc: '#62b84a', tail: 0.3, belly: true }),
    lory: B({ s: 0.54, col: '#3fae4a', col2: '#ef5a2a', col3: '#2f8a3a', hc: '#3f5fd0', bk: '#ef4a2a', tc: '#3fae4a', tail: 0.55, belly: true }),
    budgie: B({ s: 0.48, col: '#7ccf5a', col2: '#8fdc62', col3: '#3b4a2a', hc: '#f6e45a', bk: '#e8c89a', tc: '#2f5fa8', tail: 0.8, bars: true, ck: '#3a5fd0' }),
    budgieBlue: B({ s: 0.48, col: '#4fb6ec', col2: '#7bd0f8', col3: '#2a3d52', hc: '#ffffff', bk: '#e8c89a', tc: '#1f4f9c', tail: 0.8, bars: true, barCol: '#1b2636', ck: '#3b4fd8', cere: '#4d88e5', throatSpots: '#1a2230' }),
    budgieViolet: B({ s: 0.48, col: '#6d5ce8', col2: '#897bf2', col3: '#352c63', hc: '#fbfaff', bk: '#e6c596', tc: '#3b2aa8', tail: 0.8, bars: true, barCol: '#211a42', ck: '#4338ca', cere: '#5b7cfa', throatSpots: '#1f183d' }),
    budgieYellowface: B({ s: 0.48, col: '#48c4c8', col2: '#75dfe0', col3: '#2a4a52', hc: '#fae660', face: '#fff08a', bk: '#e8c89a', tc: '#2466a8', tail: 0.8, bars: true, barCol: '#1f3036', ck: '#3a5fd0', cere: '#538ee8', throatSpots: '#1e2c30' }),
    budgieLutino: B({ s: 0.48, col: '#fae04b', col2: '#fff07c', col3: '#f2ca2e', hc: '#fff375', bk: '#f0b88a', tc: '#fff8b8', tail: 0.8, bars: false, ck: '#f5f5fc', cere: '#f2a2b8', leg: '#eba8b0', eye: '#6e1928' }),
    budgieAlbino: B({ s: 0.48, col: '#fafbfd', col2: '#ffffff', col3: '#eef1f6', hc: '#ffffff', bk: '#f0be96', tc: '#ffffff', tail: 0.8, bars: false, ck: '#e6ecfa', cere: '#f4a8be', leg: '#ebaab2', eye: '#721a2a' }),
    budgiePied: B({ s: 0.48, col: '#f7e14b', col2: '#55c66c', col3: '#f5dc42', hc: '#fae866', bk: '#e8c696', tc: '#fff8c2', tail: 0.8, bars: true, barCol: '#2b3820', ck: '#4364d8', cere: '#eaa4ba', throatSpots: '#26301c', pied: ['#4ec268', '#ffffff', '#3fb6e0'] }),
    tielk: B({ s: 0.52, col: '#8e9096', col2: '#9a9ca2', col3: '#7a7c82', hc: '#f6e06a', ck: '#f08a3a', crest: '#b8b0a0', crestN: 3, bk: '#9a9a9e', tc: '#6e7076', tail: 1.0, wingSpot: '#ffffff' }),
    tielw: B({ s: 0.52, col: '#fbfaf4', col2: '#ffffff', col3: '#f1efe6', hc: '#ffffff', crest: '#fbfaf4', crestN: 3, bk: '#e8d8c8', tc: '#f1efe6', tail: 1.0, eye: '#5a1f2a' }),
    tiely: B({ s: 0.52, col: '#f6eab0', col2: '#fbf2c8', col3: '#efdf98', hc: '#f9e66a', ck: '#f08a3a', crest: '#f6e06a', crestN: 3, bk: '#e8d8c8', tc: '#efdf98', tail: 1.0, eye: '#5a1f2a' }),
    slider: { sp: 'turtle', s: 0.62, col: '#5f8a3a', col2: '#e3d27a', col3: '#3f5f2a', skin: '#6f9a4a', ear: '#d9332b' },
    stripedTurtle: { sp: 'turtle', s: 0.64, striped: true, col: '#55442b', col2: '#e4c96d', col3: '#3e3220', shellMot: '#7d6741', skin: '#363d24', stripe: '#d8df66', chin: '#dce378', spot: '#2e261c' },
    hedgehog: { sp: 'hedgehog', s: 0.58, col: '#7a5c47', col2: '#f4e6d2', col3: '#4a3527', col4: '#dfd0ba', skin: '#ebd6be' },
    ferret: { sp: 'ferret', s: 0.64, col: '#eadcc3', col2: '#fffaf0', col3: '#3b2b22', col4: '#6e5240', skin: '#f0b2ba' },
    guineaPig: { sp: 'rodent', kind: 'guinea', s: 0.60, col: '#d97c3a', col2: '#fff8ee', col3: '#5b3a24', skin: '#f0b6be' },
    mapleHamster: { sp: 'rodent', kind: 'hamster', s: 0.50, col: '#b86d3b', col2: '#f8ead6', col3: '#5c3318', skin: '#f2b0bc' },
    hamsterYellow: { sp: 'rodent', kind: 'hamster', s: 0.50, col: '#f0be5e', col2: '#fff5dc', col3: '#c98c2b', skin: '#f5b6c2' },
    hamsterGray: { sp: 'rodent', kind: 'hamster', s: 0.50, col: '#9ea6b2', col2: '#f5f7fa', col3: '#555c68', skin: '#f2b5c0' },
    fancyRat: { sp: 'rodent', kind: 'rat', s: 0.56, col: '#3a3840', col2: '#f7f5f0', col3: '#4d4a54', skin: '#efb4b8' },
    leo: { sp: 'gecko', s: 0.58, col: '#f2c54a', col2: '#fbe9b0', col3: '#3a2a22', skin: '#f2c54a' },
    leoBW: { sp: 'gecko', s: 0.58, col: '#f2f3f6', col2: '#ffffff', col3: '#1e2026', skin: '#eceef2' },
    iguana: { sp: 'iguana', s: 0.72, col: '#4ca946', col2: '#b6e292', col3: '#265c2b', col4: '#72cf5d', skin: '#3b8d39' },
    horned: { sp: 'frog', s: 0.62, col: '#8cc04a', col2: '#f3ecd2', col3: '#4f7a2c', col4: '#a5532e', skin: '#8cc04a' },
    tai: { sp: 'fish', s: 0.6, col: '#ef8a86', col2: '#fbe3da', col3: '#5ab4ec', fin: '#f4a6a0' }
  };
  for (var ek in EXO) PARAMS[ek] = EXO[ek];
  PARAMS.munchkin = D({ sp: 'cat', s: SIZE.C, w: 0.95, leg: 0.42, snout: 0.03, ear: 'cat', col: '#f2c26b', col2: '#fbe3b0', col3: '#d99a3a', eyeCol: '#cf9234', stripes: true });
  PARAMS.flatCatOrange = D({ sp: 'cat', s: SIZE.C, w: 1.22, h: 1.08, l: 0.92, leg: 0.68, head: 1.28, snout: -0.08, ear: 'flatcat', tail: 'fluffy', col: '#eb9338', col2: '#fff1d9', col3: '#c86416', eyeCol: '#e38a1b', noseCol: '#df7b7b', fluffy: true, stripes: true, flatFace: true });
  PARAMS.flatCatGray = D({ sp: 'cat', s: SIZE.C, w: 1.22, h: 1.08, l: 0.92, leg: 0.68, head: 1.28, snout: -0.08, ear: 'flatcat', tail: 'fluffy', col: '#7d8592', col2: '#dbe0e8', col3: '#4c5360', eyeCol: '#dca026', noseCol: '#69585e', fluffy: true, stripes: true, flatFace: true });
  PARAMS.cockerBrown = D({ s: SIZE.M, l: 1.04, w: 0.98, h: 0.98, leg: 0.84, head: 1.06, snout: 0.22, ear: 'cocker', es: 1.15, tail: 'fluffy', col: '#5c3622', col2: '#8e5b3a', col3: '#3e2214', earCol: '#482817', noseCol: '#381e14', eyeCol: '#6e3f1d', fluffy: true, chest: true, cocker: true });
  PARAMS.americanBully = D({ s: SIZE.M, l: 1.06, w: 1.38, h: 1.06, leg: 0.64, head: 1.24, snout: 0.14, ear: 'bully', es: 0.9, tail: 'long', col: '#636c78', col2: '#f7f8fa', col3: '#4a525e', earCol: '#555e6a', noseCol: '#2c3138', eyeCol: '#b88632', chest: true, bully: true });
  PARAMS.ragdoll = D({ sp: 'cat', s: SIZE.C, w: 1.12, h: 1.04, l: 1.05, leg: 0.82, head: 1.08, snout: 0.03, ear: 'cat', earCol: '#593e31', tail: 'fluffy', col: '#faf4ec', col2: '#ffffff', col3: '#5c4033', eyeCol: '#388ce6', noseCol: '#f09ca4', fluffy: true, ragdoll: true });

  function faceKit(head, U, hr, eyeAt, eyeR, eyeCol, ckCol, ringCol, eyeOpts) {
    eyeOpts = eyeOpts || {};
    [-1, 1].forEach(function (sd) {
      var r = eyeR * 1.14, ex = eyeAt[0], ey = eyeAt[1], ez = eyeAt[2];
      var el = Math.sqrt(ex * ex + ey * ey + ez * ez), ek = el < hr * 0.89 ? hr * 0.89 / el : 1;
      var px = sd * ex * ek, py = ey * ek, pz = ez * ek;
      var eyeRes = buildLayeredEye({
        radius: r,
        side: sd,
        sp: (U && U.pr && U.pr.sp) || 'exo',
        pupilShape: eyeOpts.pupilShape || 'round',
        irisCol: eyeOpts.irisCol || ringCol || eyeCol || '#3a2a1e',
        lidCol: eyeOpts.lidCol || (U && U.pr && (U.pr.hc || U.pr.col)) || '#3a2c22',
        x: px, y: py, z: pz
      });
      eyeRes.group.rotation.y = sd * (eyeOpts.yaw !== undefined ? eyeOpts.yaw : 0.72);
      eyeRes.eyelids.rotation.y = eyeRes.group.rotation.y;
      if (ringCol) {
        eyeRes.eyelids.add(mesh(new T.TorusGeometry(r * 1.06, r * 0.18, 6, 16), mat('skin', ringCol), 0, 0, -r * 0.08));
      }
      head.add(eyeRes.eyelids);
      head.add(eyeRes.group); U.eyes.push(eyeRes.group);
      var bg = new T.Group(); bg.visible = false; head.add(bg); U.brows.push(bg);
      var ch = new T.Mesh(new T.CircleGeometry(hr * 0.2, 16), new T.MeshBasicMaterial({ color: new T.Color(ckCol || '#ff7aa2'), transparent: true, opacity: 0.3 }));
      ch.position.set(sd * hr * 0.78, -hr * 0.12, hr * 0.32); ch.rotation.y = sd * 1.25;
      if (!ckCol) ch.visible = false;
      head.add(ch); U.cheeks.push(ch);
      var eg = new T.Group(); eg.userData = { side: sd, kind: 'hang' }; head.add(eg); U.ears.push(eg);
    });
    var mo = new T.Group(); head.add(mo); U.mouth = mo;
    var tg = new T.Group(); tg.visible = false; head.add(tg); U.teeth = tg;
  }
  function limb(g, U, pr, x, y, z, len, r, col, front, toes) {
    var pv = new T.Group(); pv.position.set(x, y, z);
    pv.add(mesh(new T.CapsuleGeometry(r, Math.max(0.02, len - r * 2), 5, 10), col, 0, -len / 2, 0, 1, 1, 1, 0.07));
    var pwY = -len + r * 0.4, cl = [];
    (toes || [-0.6, 0, 0.6]).forEach(function (cx) {
      var c = mesh(new T.ConeGeometry(r * 0.35, r * 1.6, 6), mat('keratin', front && pr.sp === 'bird' ? pr.leg : '#fbfbf4'), cx * r * 1.4, pwY, r * 1.2);
      c.rotation.x = Math.PI / 2 + 0.3; c.rotation.y = cx * 0.5; pv.add(c); cl.push(c);
    });
    if (front) { (U.claws = U.claws || []).push(cl); U.pawY = pwY; U.legR = r; U.legLen = len; }
    g.add(pv); U.legs.push(pv);
    return pv;
  }
  function buildBird(p, pr) {
    var bc = p.bcs || 5, bw = 0.7 + 0.06 * bc;
    var tw = 0.3 * bw, th = 0.36, tl = 0.34 * (0.9 + 0.02 * bc), leg = 0.26, hr = 0.24;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], bird: true };
    var upper = new T.Group(); upper.position.y = leg + th * 0.8; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;
    var barColor = pr.barCol || '#1f2a14';
    var bodyFthTex = featherTex({ base: pr.col, col2: pr.col2, col3: pr.col3, bars: false });
    var wingFthTex = featherTex({ base: pr.col3, col2: pr.col2, col3: pr.col, bars: !!pr.bars, barCol: barColor });
    var torsoGeo = sculptedTorsoGeo({ sp: 'bird', bcs: bc, muscle: 0.15, fluffy: 0.25 });
    var torso = mesh(torsoGeo, bodyFthTex ? texMat('fur', pr.col, bodyFthTex) : pr.col, 0, 0, 0, tw, th * 1.04, tl * 1.05, 0.04); torso.rotation.x = -0.55; upper.add(torso); U.torso = torso;
    // Streamlined rounded breast contour & smooth throat bridge
    var bel = mesh(sph(1), pr.col2, 0, -th * 0.08, tl * 0.30, tw * 0.84, th * 0.82, tl * 0.64); bel.rotation.x = -0.55; upper.add(bel);
    var throat = mesh(sph(1), pr.hc || pr.col, 0, th * 0.56, tl * 0.30, tw * 0.58, th * 0.42, tl * 0.48); throat.rotation.x = -0.32; upper.add(throat);
    if (pr.pied && pr.pied.length) {
      var piedBand = mesh(sph(1), pr.pied[0], 0, -th * 0.28, tl * 0.22, tw * 0.88, th * 0.44, tl * 0.56);
      piedBand.rotation.x = -0.55; upper.add(piedBand);
      if (pr.pied[2]) {
        var rumpPatch = mesh(sph(1), pr.pied[2], 0, -th * 0.22, -tl * 0.32, tw * 0.72, th * 0.42, tl * 0.45);
        rumpPatch.rotation.x = -0.55; upper.add(rumpPatch);
      }
    }
    U.wings = [];
    [-1, 1].forEach(function (sd) {
      var wp = sculptedBirdWing({
        side: sd,
        wThick: tw * 0.32,
        wHeight: th * 0.86,
        wLen: tl * 0.86,
        wingMat: wingFthTex ? texMat('fur', pr.col3, wingFthTex) : pr.col3,
        mainCol: pr.col3,
        secCol: pr.col3,
        tipCol: pr.tc || pr.col3,
        wingSpot: pr.wingSpot,
        piedCol: (pr.pied && pr.pied[1]) ? pr.pied[1] : null,
        bars: !!pr.bars,
        barCol: pr.bars ? barColor : null,
        primaries: 3
      });
      wp.position.set(sd * tw * 0.84, th * 0.36, -tl * 0.04);
      wp.rotation.z = sd * 0.05;
      upper.add(wp);
      U.wings.push(wp);
    });
    var legMat = mat('keratin', pr.leg);
    limb(g, U, pr, -tw * 0.42, leg + 0.02, tl * 0.05, leg, 0.035, legMat, true, [-0.7, 0, 0.7]);
    limb(g, U, pr, tw * 0.42, leg + 0.02, tl * 0.05, leg, 0.035, legMat, true, [-0.7, 0, 0.7]);
    var d1 = new T.Group(), d2 = new T.Group(); g.add(d1); g.add(d2); U.legs.push(d1, d2);
    var head = new T.Group(); head.position.set(0, th * 0.95, tl * 0.42); upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.hc || pr.col, 0, 0, 0, 0.98, 0.96, 1.04, 0.045));
    if (pr.face) head.add(mesh(sph(hr * 0.5), pr.face, 0, 0, hr * 0.62, 1.2, 1, 0.5));
    if (pr.cap) { var cp = new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, 1.1); head.add(mesh(cp, mat('fur', pr.cap, { side: T.DoubleSide }), 0, hr * 0.05, -hr * 0.05, hr * 1.03, hr * 1.03, hr * 1.03)); }
    if (pr.bars) for (var b = 0; b < 4; b++) { var br = mesh(new T.TorusGeometry(hr * 0.9, 0.008, 4, 20, Math.PI * 0.7), barColor, 0, hr * (0.15 - b * 0.17), -hr * 0.25); br.rotation.set(Math.PI / 2 - 0.4, 0, Math.PI * 1.15); head.add(br); }
    var isMyna = pr.bk === '#f2c230' && pr.face === '#f2c230';
    var beakG = sculptedBeak({
      r: hr * 0.42,
      len: hr * (isMyna ? 0.82 : 0.72),
      hooked: !isMyna,
      upperCol: pr.bk,
      lowerCol: pr.bk,
      cereCol: pr.cere || null
    });
    beakG.position.set(0, -hr * 0.14, hr * 0.86);
    head.add(beakG);
    if (pr.throatSpots) {
      [-0.5, -0.2, 0.2, 0.5].forEach(function (sx) {
        head.add(mesh(sph(hr * 0.055), pr.throatSpots, sx * hr, -hr * 0.46, hr * 0.74, 0.9, 1.1, 0.45));
      });
    }
    var jaw = mesh(sph(hr * 0.14), '#5a2a30', 0, -hr * 0.42, hr * 0.82, 1, 0.01, 0.8);
    head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.14;
    faceKit(head, U, hr, [hr * 0.6, hr * 0.15, hr * 0.62], hr * 0.17, pr.eye, pr.ck, null, {
      pupilShape: 'round',
      irisCol: pr.eye || '#231c16',
      lidCol: pr.hc || pr.col
    });
    if (pr.crest) {
      var crestG = teardropTuftGeo({ segs: 6 });
      for (var c = 0; c < pr.crestN; c++) {
        var f = (c / Math.max(1, pr.crestN - 1)) - 0.5, cl = pr.crestN > 3 ? 0.78 : 0.66;
        var cm = mesh(crestG, pr.crest, f * hr * 0.32, hr * 0.78, hr * 0.14 - Math.abs(f) * hr * 0.12, hr * 0.12, hr * cl * 1.55, hr * 0.09, 0.05);
        cm.rotation.x = -0.48 - c * 0.08; cm.rotation.z = -f * 0.55; head.add(cm);
      }
    }
    var tail = new T.Group(); tail.position.set(0, -th * 0.55, -tl * 0.8); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var tlen = 0.18 + pr.tail * 0.42;
    var fan = sculptedTailFan({ width: tw * 0.74, length: tlen, feathers: 5, col: pr.tc || pr.col3, tipCol: pr.pied && pr.pied[1] ? pr.pied[1] : null });
    tail.add(fan);
    tail.rotation.x = -2.35; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildTurtle(p, pr) {
    var bc = p.bcs || 5, bw = 0.8 + 0.04 * bc, isStriped = !!pr.striped;
    var tw = (isStriped ? 0.43 : 0.42) * bw, th = (isStriped ? 0.21 : 0.2) * (0.85 + 0.03 * bc), tl = isStriped ? 0.54 : 0.5, leg = isStriped ? 0.14 : 0.12, hr = 0.13;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], reptile: true };
    if (isStriped) { U.stripedTurtle = true; U.neckStripes = []; U.plastronSpots = []; }
    var upper = new T.Group(); upper.position.y = leg + 0.02; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;
    var dome = sculptedCarapaceGeo({ striped: isStriped });
    var shTex = shellTex({ base: pr.col, col2: pr.col2, col3: pr.col3, mot: pr.shellMot || pr.col2, striped: isStriped });
    var torso = mesh(dome, shTex ? texMat('keratin', pr.col, shTex) : pr.col, 0, 0, 0, tw, th * 1.66, tl, 0.035); upper.add(torso); U.torso = torso;

    if (isStriped) {
      // 斑龜（台灣斑龜 / Mauremys sinensis）：
      // 1. 較厚實的金黃腹甲、立體甲橋與微外翻波浪裙邊，搭配背脊中央低棱脊
      upper.add(mesh(new T.CylinderGeometry(1.02, 0.9, 0.095, 24), mat('keratin', pr.col2), 0, -0.032, 0, tw, 1, tl));
      upper.add(mesh(new T.TorusGeometry(1, 0.030, 8, 32), mat('keratin', pr.col2), 0, 0.010, 0, tw * 1.03, tl * 1.03, 1).rotateX(Math.PI / 2));
      // 背甲中央流線低脊棱與裙邊立體緣盾刻痕（貼合圓拱背甲，無外凸長柱）
      upper.add(mesh(sph(1), mat('keratin', pr.col3), 0, th * 1.54, 0, tw * 0.085, th * 0.14, tl * 0.62));
      for (var mi = 0; mi < 12; mi++) {
        var ma = (mi / 12) * Math.PI * 2;
        var mx = Math.sin(ma) * tw * 1.045, mz = Math.cos(ma) * tl * 1.045;
        var scute = mesh(sph(0.032), mat('keratin', mi % 2 === 0 ? pr.col3 : pr.col), mx, 0.018, mz, 1.25, 0.55, 0.9);
        scute.rotation.y = ma;
        upper.add(scute);
      }
      // 無貼圖環境退回：背甲六角盾片（有 shellTex 時改由程式化微凹凸與生長紋貼圖呈現，避免外掛薄片浮空）
      if (!shTex) {
        [
          [0, 0.92, 0, 0.2], [0, 0.78, 0.48, 0.18], [0, 0.78, -0.48, 0.18],
          [0.48, 0.64, 0.42, 0.19], [-0.48, 0.64, 0.42, 0.19],
          [0.54, 0.62, 0, 0.2], [-0.54, 0.62, 0, 0.2],
          [0.48, 0.64, -0.42, 0.19], [-0.48, 0.64, -0.42, 0.19]
        ].forEach(function (q) {
          var sc = mesh(new T.CircleGeometry(q[3], 6), mat('keratin', pr.col3, { side: T.DoubleSide }), q[0] * tw * 0.76, q[1] * th * 1.6, q[2] * tl * 0.82, tw, 1, tl);
          sc.lookAt(new T.Vector3(q[0] * 4, q[1] * 4 + 2, q[2] * 4)); sc.scale.set(tw * 1.15, tl * 1.15, 1); upper.add(sc);
          sc.add(mesh(new T.TorusGeometry(q[3], 0.013, 4, 6), '#2a2216', 0, 0, 0.002));
          sc.add(mesh(new T.BoxGeometry(q[3] * 0.68, 0.022, 0.006), pr.shellMot, 0, 0.015, 0.004));
          sc.add(mesh(new T.BoxGeometry(0.022, q[3] * 0.56, 0.006), pr.shellMot, 0.012, -0.01, 0.004));
        });
      }
      // 甲橋與腹甲邊緣深色大／小斑點（對照參考圖腹甲花紋！）
      [-1, 1].forEach(function (sd) {
        [-0.58, -0.26, 0.08, 0.42].forEach(function (fz, idx) {
          var ang = fz * 1.05;
          var sx = sd * tw * (0.94 - Math.abs(fz) * 0.18);
          var sz = tl * fz * 0.88;
          var spm = mesh(sph(0.042 - (idx % 2) * 0.007), pr.spot, sx, -0.036, sz, 0.45, 0.62, 1.35);
          spm.rotation.y = -sd * ang * 0.35;
          upper.add(spm);
          U.plastronSpots.push(spm);
          // 伴隨小黑斑點
          var spm2 = mesh(sph(0.02), pr.spot, sx * 0.96, -0.06, sz + 0.045, 0.45, 0.55, 0.9);
          upper.add(spm2);
          U.plastronSpots.push(spm2);
        });
      });
    } else {
      upper.add(mesh(new T.CylinderGeometry(1, 1, 0.04, 24), pr.col2, 0, 0, 0, tw * 1.01, 1, tl * 1.01));
      if (!shTex) {
        [[0, 0.9, 0], [0.45, 0.65, 0.45], [-0.45, 0.65, 0.45], [0.45, 0.65, -0.45], [-0.45, 0.65, -0.45], [0, 0.7, 0.55], [0, 0.7, -0.55]].forEach(function (q) {
          var sc = mesh(new T.CircleGeometry(0.2, 6), mat('keratin', pr.col3, { side: T.DoubleSide }), q[0] * tw * 0.75, q[1] * th * 1.6, q[2] * tl * 0.8, tw, 1, tl);
          sc.lookAt(new T.Vector3(q[0] * 4, q[1] * 4 + 2, q[2] * 4)); sc.scale.set(tw * 1.2, tl * 1.2, 1); upper.add(sc);
          var ln = mesh(new T.TorusGeometry(0.2, 0.012, 4, 6), pr.col2, 0, 0, 0.002); sc.add(ln);
        });
      }
    }

    var tSkinMat = mat('skin', pr.skin);
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      var toes = isStriped ? [-0.9, -0.3, 0.3, 0.9] : [-0.6, 0, 0.6];
      var pv = limb(g, U, pr, lp[0] * tw * 0.72, leg + 0.04, lp[1] * tl * 0.62, leg + 0.04, isStriped ? 0.056 : 0.05, tSkinMat, lp[1] > 0, toes);
      if (isStriped) {
        // 深色彎爪＋四肢黃綠細縱紋（不原地修改快取材質）
        var darkClawMat = mat('keratin', '#2a231c');
        for (var ci = 1; ci < pv.children.length; ci++) {
          if (pv.children[ci].material) pv.children[ci].material = darkClawMat;
        }
        [-0.75, -0.25, 0.25, 0.75].forEach(function (ang) {
          var stL = mesh(new T.CapsuleGeometry(0.0075, Math.max(0.03, leg * 0.72), 3, 6), mat('skin', pr.stripe), Math.sin(ang) * 0.052, -(leg + 0.04) * 0.48, Math.cos(ang) * 0.052);
          pv.add(stL);
        });
      }
    });

    var head = new T.Group(); head.position.set(0, th * (isStriped ? 0.56 : 0.35), tl * (isStriped ? 1.08 : 1.0)); upper.add(head); U.head = head; U.headBase = head.position.y;
    var neck = mesh(new T.CapsuleGeometry(hr * (isStriped ? 0.56 : 0.55), hr * (isStriped ? 1.15 : 0.8), 4, 10), tSkinMat, 0, -hr * (isStriped ? 0.32 : 0.2), -hr * (isStriped ? 0.88 : 0.8), 1, 1, 1, 0.05);
    neck.rotation.x = Math.PI / 2 - (isStriped ? 0.48 : 0.3); head.add(neck);
    head.add(mesh(sph(hr), tSkinMat, 0, 0, 0, 0.92, 0.84, isStriped ? 1.32 : 1.25, 0.05));

    if (isStriped) {
      // 略尖微翹吻端＋淡黃綠下巴
      head.add(mesh(sph(hr * 0.52), pr.chin, 0, -hr * 0.16, hr * 0.88, 0.82, 0.65, 0.92));
      head.add(mesh(sph(hr * 0.42), pr.skin, 0, hr * 0.1, hr * 0.92, 0.78, 0.58, 0.88));
      // 招牌密集淡黃綠縱紋（從臉頰延伸整段修長脖子！）
      [-1, 1].forEach(function (sd) {
        for (var si = 0; si < 5; si++) {
          var yOff = hr * (0.28 - si * 0.18);
          var xOff = sd * hr * (0.86 - Math.abs(si - 2) * 0.06);
          var stH = mesh(new T.CapsuleGeometry(hr * 0.045, hr * 1.15, 3, 6), pr.stripe, xOff, yOff, -hr * 0.06);
          stH.rotation.x = Math.PI / 2 - 0.12;
          head.add(stH);
          U.neckStripes.push(stH);
          var stN = mesh(new T.CapsuleGeometry(hr * 0.042, hr * 1.3, 3, 6), pr.stripe, sd * hr * (0.56 - Math.abs(si - 2) * 0.05), -hr * (0.04 + si * 0.14), -hr * 0.92);
          stN.rotation.x = Math.PI / 2 - 0.48;
          head.add(stN);
          U.neckStripes.push(stN);
        }
      });
      // 喉部中央淡黃綠縱紋
      [-0.18, 0, 0.18].forEach(function (tx) {
        var stC = mesh(new T.CapsuleGeometry(hr * 0.04, hr * 1.15, 3, 6), pr.chin, tx * hr, -hr * 0.66, -hr * 0.72);
        stC.rotation.x = Math.PI / 2 - 0.48;
        head.add(stC);
        U.neckStripes.push(stC);
      });
    } else {
      [-1, 1].forEach(function (sd) {
        head.add(mesh(sph(hr * 0.32), pr.ear, sd * hr * 0.78, -hr * 0.02, -hr * 0.35, 0.4, 0.7, 1.4));
        for (var i = 0; i < 2; i++) head.add(mesh(new T.CapsuleGeometry(hr * 0.05, hr * 0.9, 3, 6), pr.col2, sd * hr * 0.72, -hr * (0.35 + i * 0.22), -hr * 0.2, 1, 1, 1).rotateX(Math.PI / 2));
      });
    }

    // Smooth tapered turtle beak/snout ridge
    head.add(mesh(sph(hr * 0.34), mat('skin', pr.skin), 0, -hr * 0.08, hr * 0.98, 0.82, 0.62, 0.72));
    var jaw = mesh(sph(hr * 0.3), '#7a3a3a', 0, -hr * 0.35, hr * 0.85, 1, 0.01, 0.6); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.3;
    faceKit(head, U, hr, [hr * 0.55, hr * 0.28, hr * 0.7], hr * 0.2, '#1a1410', null, isStriped ? '#d8df66' : '#e8c84a', {
      pupilShape: 'round',
      irisCol: isStriped ? '#c5cc58' : '#d8ba46',
      lidCol: pr.skin
    });
    var tail = new T.Group(); tail.position.set(0, 0.02, -tl * 0.98); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var tailLen = isStriped ? 0.28 : 0.16;
    var tg = new T.ConeGeometry(isStriped ? 0.036 : 0.04, tailLen, 8); tg.translate(0, tailLen * 0.5, 0);
    tail.add(mesh(tg, pr.skin, 0, 0, 0, 1, 1, 1, 0.06));
    if (isStriped) {
      [-1, 1].forEach(function (sd) {
        tail.add(mesh(new T.CapsuleGeometry(0.006, tailLen * 0.68, 3, 5), pr.stripe, sd * 0.022, tailLen * 0.42, 0.008));
      });
    }
    tail.rotation.x = -1.75; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildGecko(p, pr) {
    var bc = p.bcs || 5, bw = 0.7 + 0.06 * bc;
    var tw = 0.17 * bw, th = 0.12 * (0.85 + 0.03 * bc), tl = 0.42, leg = 0.13, hr = 0.15;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], reptile: true };
    var upper = new T.Group(); upper.position.y = leg * 0.75 + th * 0.6; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;
    var gkTex = scaleTex({ style: 'gecko', base: pr.col, col2: pr.col2, col3: pr.col3 });
    var torso = mesh(sculptedTorsoGeo({ sp: 'gecko', bcs: bc, muscle: 0.1 }), gkTex ? texMat('skin', pr.col, gkTex) : pr.col, 0, 0, 0, tw, th, tl, 0.04); upper.add(torso); U.torso = torso;
    upper.add(mesh(sph(1), pr.col2, 0, -th * 0.35, 0, tw * 0.9, th * 0.7, tl * 0.95));
    if (!gkTex) {
      [[0.4, 0.5], [-0.5, 0.2], [0.2, -0.1], [-0.3, -0.45], [0.55, -0.4], [0, 0.75], [-0.2, 0.45]].forEach(function (q) {
        upper.add(mesh(sph(0.022), pr.col3, q[0] * tw * 0.7, th * 0.86, q[1] * tl * 0.85, 1, 0.4, 1));
      });
    }
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      var pv = limb(g, U, pr, lp[0] * tw * 0.95, leg * 0.9, lp[1] * tl * 0.55, leg, 0.032, pr.skin, lp[1] > 0, [-0.9, -0.3, 0.3, 0.9]);
      pv.children[0].rotation.z = -lp[0] * 0.5; pv.children[0].position.x = lp[0] * leg * 0.2;
    });
    var head = new T.Group(); head.position.set(0, th * 0.25, tl * 1.02); upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.col, 0, 0, 0, 1.05, 0.62, 1.15, 0.045));
    // Smooth tapered gecko snout + nostrils
    head.add(mesh(sph(hr * 0.62), pr.col, 0, -hr * 0.06, hr * 0.78, 0.96, 0.54, 0.92, 0.04));
    [-1, 1].forEach(function (sd) {
      head.add(mesh(sph(hr * 0.055), pr.col3, sd * hr * 0.24, hr * 0.04, hr * 1.24));
    });
    [[0.4, 0.2], [-0.35, 0.3], [0, -0.2]].forEach(function (q) { head.add(mesh(sph(0.018), pr.col3, q[0] * hr, hr * 0.55, q[1] * hr, 1, 0.4, 1)); });
    var jaw = mesh(sph(hr * 0.32), '#e88a9a', 0, -hr * 0.3, hr * 0.75, 1.4, 0.01, 0.6); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.32;
    faceKit(head, U, hr, [hr * 0.62, hr * 0.28, hr * 0.42], hr * 0.27, '#2a2420', null, '#d9c9a0', {
      pupilShape: 'slit',
      irisCol: '#d9b86c',
      lidCol: pr.col
    });
    var tail = new T.Group(); tail.position.set(0, 0, -tl * 0.9); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var tg = new T.CapsuleGeometry(tw * 0.62, 0.42, 6, 12); tg.translate(0, 0.27, 0); tail.add(mesh(tg, pr.col, 0, 0, 0, 1, 1, 0.8, 0.05));
    tail.add(mesh(new T.ConeGeometry(tw * 0.46, 0.16, 10), pr.col, 0, 0.54, 0, 1, 1, 0.82));
    for (var i = 0; i < 3; i++) { var bd = mesh(new T.CylinderGeometry(tw * 0.62, tw * 0.62, 0.04, 14, 1, true), mat('skin', pr.col3, { side: T.DoubleSide }), 0, 0.14 + i * 0.13, 0, 1.03 - i * 0.12, 1, 0.83 - i * 0.1); tail.add(bd); }
    tail.rotation.x = -1.6; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildFrog(p, pr) {
    var bc = p.bcs || 5, bw = 0.72 + 0.06 * bc;
    var tw = 0.3 * bw, th = 0.17 * (0.85 + 0.035 * bc), tl = 0.27, leg = 0.09, hr = 0.24;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], reptile: true, frog: true };
    var upper = new T.Group(); upper.position.y = leg * 0.6 + th * 0.85; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;
    var torso = mesh(sculptedTorsoGeo({ sp: 'frog', bcs: bc, bully: 0.35 }), pr.col, 0, 0, -tl * 0.15, tw, th, tl, 0.04); upper.add(torso); U.torso = torso;
    upper.add(mesh(sph(1), pr.col2, 0, -th * 0.42, 0, tw * 0.92, th * 0.62, tl * 1.05));
    [[0.5, -0.1, 0.2, 3], [-0.45, -0.3, 0.18, 3], [0.05, -0.55, 0.16, 4], [0.3, 0.3, 0.13, 4], [-0.25, 0.15, 0.12, 3]].forEach(function (q) {
      var pc = mesh(sph(1), q[3] === 4 ? pr.col4 : pr.col3, q[0] * tw * 0.7, th * 0.78, q[1] * tl - tl * 0.15, q[2] * tw * 1.2, q[2] * th * 0.5, q[2] * tl * 1.3); upper.add(pc);
    });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      var hind = lp[1] < 0, pv = limb(g, U, pr, lp[0] * tw * (hind ? 0.85 : 0.7), leg + 0.02, lp[1] * tl * (hind ? 0.75 : 0.55), leg + 0.02, hind ? 0.05 : 0.035, pr.skin, !hind, [-0.9, -0.3, 0.3, 0.9]);
      pv.children[0].rotation.z = -lp[0] * 0.55; pv.children[0].position.x = lp[0] * leg * 0.25;
      if (hind) pv.add(mesh(sph(0.075), pr.skin, lp[0] * 0.02, 0.0, -0.02, 1, 0.75, 1.4, 0.05));
      pv.children.forEach(function (c) { if (c.geometry && c.geometry.type === 'ConeGeometry') { c.material = mat('wet', pr.col3); c.scale.set(1.3, 0.6, 1.3); } });
    });
    U.claws = [[], []];
    var head = new T.Group(); head.position.set(0, th * 0.12, tl * 0.55); upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.col, 0, 0, 0, 1.18, 0.62, 0.95, 0.045));
    head.add(mesh(sph(hr), pr.col2, 0, -hr * 0.2, hr * 0.05, 1.12, 0.38, 0.9));
    var lip = mesh(new T.TorusGeometry(hr * 1.02, hr * 0.025, 4, 30, Math.PI * 1.05), '#3d5a22', 0, -hr * 0.12, hr * 0.02, 1.1, 0.9, 1);
    lip.rotation.set(Math.PI / 2, 0, -Math.PI * 0.025); head.add(lip);
    var jaw = mesh(sph(hr * 0.75), '#e88a9a', 0, -hr * 0.2, hr * 0.15, 1.35, 0.01, 0.85); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.75;
    [-1, 1].forEach(function (sd) {
      head.add(mesh(sph(hr * 0.27), pr.col, sd * hr * 0.42, hr * 0.42, hr * 0.08, 1.05, 0.88, 1.02, 0.045));
      head.add(mesh(sph(hr * 0.05), pr.col3, sd * hr * 0.24, hr * 0.06, hr * 0.86));
    });
    faceKit(head, U, hr * 0.8, [hr * 0.42, hr * 0.58, hr * 0.2], hr * 0.18, '#2a1a10', null, '#e8c84a', {
      pupilShape: 'slit',
      irisCol: '#e0be42',
      lidCol: pr.col
    });
    [-1, 1].forEach(function (sd) {
      var hn = mesh(new T.ConeGeometry(hr * 0.11, hr * 0.32, 6), pr.col3, sd * hr * 0.5, hr * 0.68, -hr * 0.1, 1, 1, 1, 0.06);
      hn.rotation.x = -0.35; hn.rotation.z = -sd * 0.25; head.add(hn);
    });
    var tail = new T.Group(); tail.visible = false; upper.add(tail); U.tail = tail; U.tailBase = 0;
    var tongue = mesh(new T.CapsuleGeometry(hr * 0.09, 1, 4, 8), '#ef7a8f', 0, -hr * 0.15, hr * 0.55); tongue.rotation.x = Math.PI / 2;
    tongue.geometry.translate(0, 0.5, 0); tongue.scale.set(1, 0.001, 1); tongue.visible = false; head.add(tongue); U.tongue = tongue;
    var legY = U.legs.map(function (l) { return l.position.y; });
    U.hopFn = function (ph, amp) {
      var h = amp > 0 ? Math.max(0, Math.sin(ph * 0.5)) : 0, k = Math.min(1, amp * 2), lift = h * 0.16 * k;
      for (var i = 0; i < 4; i++) U.legs[i].position.y = legY[i] + lift;
      if (amp <= 0) return;
      upper.position.y += lift; upper.rotation.x = -h * 0.25 * k;
      U.legs[2].rotation.x = U.legs[3].rotation.x = h * 1.1 * k; U.legs[0].rotation.x = U.legs[1].rotation.x = -h * 0.6 * k;
    };
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function finMesh(w, h, col) {
    var sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(-w, h * 0.5); sh.quadraticCurveTo(-w * 0.8, 0, -w, -h * 0.5); sh.lineTo(0, 0);
    var m = new T.Mesh(new T.ShapeGeometry(sh), mat('wet', col, { side: T.DoubleSide })); return m;
  }
  function buildFish(p, pr) {
    var bc = p.bcs || 5, bw = 0.7 + 0.06 * bc;
    var tw = 0.11 * bw, th = 0.2 * (0.9 + 0.02 * bc), tl = 0.3, hr = 0.15, y0 = 0.62;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: 0.05, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], fish: true, claws: [[], []], pawY: 0, legR: 0.03, legLen: 0.1 };
    var tank = new T.Group(); g.add(tank); U.tank = tank;
    var W = 1.3, H = 1.15, Dp = 1.75;
    tank.add(mesh(new T.BoxGeometry(W + 0.06, 0.08, Dp + 0.06), mat('metal', '#3a3f4a'), 0, 0.04, 0, 1, 1, 1, 0.03));
    tank.add(mesh(new T.BoxGeometry(W * 0.96, 0.08, Dp * 0.96), mat('matte', '#d9c6a0'), 0, 0.12, 0));
    var wat = new T.Mesh(new T.BoxGeometry(W * 0.97, H * 0.85, Dp * 0.97), mat('wet', 0x8fd0f0, { transparent: true, opacity: 0.25, depthWrite: false }));
    wat.position.y = 0.08 + H * 0.425; tank.add(wat);
    var gl = mat('glass', 0xe6f6ff, { opacity: 0.16, side: T.DoubleSide });
    [[0, Dp / 2, 0], [0, -Dp / 2, 0], [W / 2, 0, 1], [-W / 2, 0, 1]].forEach(function (q) {
      var pl = new T.Mesh(new T.PlaneGeometry(q[2] ? Dp : W, H), gl); pl.position.set(q[2] ? q[0] : 0, H / 2 + 0.04, q[2] ? 0 : q[1]); if (q[2]) pl.rotation.y = Math.PI / 2; tank.add(pl);
    });
    tank.add(mesh(new T.BoxGeometry(W + 0.06, 0.05, Dp + 0.06), mat('metal', '#3a3f4a'), 0, H + 0.06, 0, 1, 1, 1, 0.03).translateY(0));
    tank.children[tank.children.length - 1].scale.set(1, 1, 1);
    [[-0.4, -0.55, 0.5], [0.42, -0.6, 0.38], [-0.45, 0.6, 0.3]].forEach(function (q) {
      for (var j = 0; j < 3; j++) { var lf = mesh(new T.ConeGeometry(0.04, q[2], 5), j % 2 ? '#3f9a4e' : '#5fb85a', q[0] + (j - 1) * 0.06, 0.15 + q[2] / 2, q[1] + (j - 1) * 0.03); lf.rotation.z = (j - 1) * 0.25; tank.add(lf); }
    });
    tank.add(mesh(new T.DodecahedronGeometry(0.13, 0), '#8a8a90', 0.35, 0.2, 0.55, 1.2, 0.8, 1));
    var upper = new T.Group(); upper.position.y = y0; g.add(upper); U.upper = upper; U.upperBase = y0;
    var torso = mesh(sculptedTorsoGeo({ sp: 'fish', bcs: bc, muscle: 0.25 }), pr.col, 0, 0, 0, tw, th, tl, 0.035); upper.add(torso); U.torso = torso;
    upper.add(mesh(sph(1), pr.col2, 0, -th * 0.4, tl * 0.05, tw * 0.9, th * 0.6, tl * 0.85));
    [[0.4, 0.3], [0.2, -0.1], [0.55, -0.35], [0.1, 0.45], [0.35, 0.1], [0.25, -0.5]].forEach(function (q) {
      [-1, 1].forEach(function (sd) { upper.add(mesh(sph(0.018), pr.col3, sd * tw * 0.93, q[0] * th, q[1] * tl, 0.4, 1, 1)); });
    });
    var df = finMesh(tl * 0.9, th * 0.5, pr.fin); df.rotation.set(0, Math.PI / 2, Math.PI / 2 + 0.15); df.position.set(0, th * 0.9, tl * 0.35); df.scale.set(1, 1, 1); upper.add(df);
    [-1, 1].forEach(function (sd) {
      var pf = finMesh(0.12, 0.08, pr.fin); pf.position.set(sd * tw * 0.9, -th * 0.2, tl * 0.25); pf.rotation.set(0, sd * 1.9, 0); upper.add(pf); U['pf' + sd] = pf;
    });
    var tail = new T.Group(); tail.position.set(0, 0, -tl * 0.92); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var tf = finMesh(0.24, 0.3, pr.fin); tf.rotation.y = Math.PI / 2; tail.add(tf);
    U.tailBase = 0;
    for (var i = 0; i < 4; i++) { var d0 = new T.Group(); g.add(d0); U.legs.push(d0); }
    var head = new T.Group(); head.position.set(0, th * 0.05, tl * 0.72); upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.col, 0, 0, 0, 0.75, 1.05, 1.0, 0.035));
    // Sculpted operculum gill arch & tapered mouth
    [-1, 1].forEach(function (sd) {
      var gill = mesh(new T.TorusGeometry(hr * 0.58, hr * 0.045, 5, 12, Math.PI * 0.75), mat('wet', pr.col2), sd * hr * 0.62, -hr * 0.04, -hr * 0.15);
      gill.rotation.y = sd * Math.PI * 0.45;
      head.add(gill);
    });
    head.add(mesh(sph(hr * 0.28), pr.col2, 0, -hr * 0.18, hr * 0.86, 0.85, 0.72, 0.68));
    var jaw = mesh(sph(hr * 0.22), '#b8505a', 0, -hr * 0.3, hr * 0.92, 1, 0.01, 0.6); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.22;
    faceKit(head, U, hr, [hr * 0.6, hr * 0.25, hr * 0.42], hr * 0.24, '#1a1410', null, '#f6e7a0', {
      pupilShape: 'round',
      irisCol: '#e8cf68',
      lidCol: pr.col
    });
    U.swimFn = function (t, still) {
      var a = t * 0.55, rx = still ? 0.04 : 0.3, rz = still ? 0.06 : 0.48;
      var swimFreq = still ? 6.2 : 9.6;
      var wave1 = Math.sin(t * swimFreq);
      var wave2 = Math.sin(t * swimFreq * 2 - 0.65);
      var bodyYaw = Math.sin(t * swimFreq - 1.15) * (still ? 0.035 : 0.095);
      upper.position.x = Math.sin(a) * rx; upper.position.z = Math.cos(a) * rz;
      upper.position.y = U.upperBase + Math.sin(t * 1.7) * 0.05;
      upper.rotation.y = (still ? 0 : Math.atan2(Math.cos(a) * rx, -Math.sin(a) * rz)) + bodyYaw;
      upper.rotation.z = Math.sin(t * 2.1) * (still ? 0.025 : 0.065);
      head.rotation.y = -bodyYaw * 0.65;
      tail.rotation.y = wave1 * (still ? 0.28 : 0.44) + wave2 * (still ? 0.06 : 0.12);
      if (U['pf-1'] && U.pf1) {
        var pfL = Math.sin(t * 7.2), pfR = Math.sin(t * 7.2 + 0.55);
        U['pf-1'].rotation.z = pfL * 0.38;
        U['pf-1'].rotation.y = Math.cos(t * 7.2) * 0.18;
        U.pf1.rotation.z = -pfR * 0.38;
        U.pf1.rotation.y = -Math.cos(t * 7.2 + 0.55) * 0.18;
      }
    };
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildHedgehog(p, pr) {
    var bc = p.bcs || 5, bw = 0.75 + 0.05 * bc;
    var tw = 0.34 * bw, th = 0.25 * (0.86 + 0.03 * bc), tl = 0.42, leg = 0.11, hr = 0.21;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], hedgehog: true };
    var upper = new T.Group(); upper.position.y = leg * 0.7 + th * 0.88; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;
    // Soft teardrop cream body + sculpted spiky back mantle
    var torso = mesh(sculptedTorsoGeo({ sp: 'hedgehog', bcs: bc, fluffy: 0.35 }), pr.col2, 0, -th * 0.06, 0, tw, th * 0.96, tl, 0.04); upper.add(torso); U.torso = torso;
    var mantleGeo = new T.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.64);
    var mantle = mesh(mantleGeo, pr.col, 0, th * 0.08, -tl * 0.10, tw * 1.04, th * 1.06, tl * 0.98, 0.035);
    mantle.rotation.x = -0.22; upper.add(mantle);
    // 3-tier directional layered quills (crown, dorsal crest, flank skirts) hugging the back silhouette
    var qCols = [pr.col3, pr.col, pr.col4 || '#dfd0ba'];
    var tiers = [
      { n: 12, phiMin: 0.14, phiMax: 0.56, len: 0.135, rad: 0.028, sweep: -0.78 },
      { n: 18, phiMin: 0.58, phiMax: 1.02, len: 0.155, rad: 0.030, sweep: -0.92 },
      { n: 20, phiMin: 1.04, phiMax: 1.44, len: 0.140, rad: 0.026, sweep: -1.08 }
    ];
    var qIdx = 0;
    tiers.forEach(function (tr) {
      for (var ti = 0; ti < tr.n; ti++) {
        var frac = (ti + 0.5) / tr.n;
        var phi = tr.phiMin + (tr.phiMax - tr.phiMin) * ((ti % 2) * 0.35 + 0.32);
        var theta = frac * Math.PI * 2 + qIdx * 0.17;
        var qx = Math.sin(phi) * Math.cos(theta), qy = Math.cos(phi), qz = Math.sin(phi) * Math.sin(theta);
        if (qz > 0.56 && qy < 0.60) continue;
        var qm = mesh(
          new T.ConeGeometry(tr.rad, tr.len, 5),
          mat('keratin', qCols[qIdx % 3]),
          qx * tw * 0.98,
          qy * th * 1.0 + th * 0.06,
          qz * tl * 0.92 - tl * 0.10
        );
        qm.rotation.set(tr.sweep - qz * 0.28, 0, -qx * 0.68);
        upper.add(qm);
        qIdx++;
      }
    });
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      limb(g, U, pr, lp[0] * tw * 0.58, leg + 0.03, lp[1] * tl * 0.5, leg + 0.02, 0.042, pr.skin, lp[1] > 0, [-0.5, 0, 0.5]);
    });
    // Pointed cute hedgehog head, smooth nasal bridge, round ears & glossy button nose
    var head = new T.Group(); head.position.set(0, -th * 0.02, tl * 0.82); upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.skin, 0, 0, 0, 0.96, 0.86, 1.05, 0.045));
    head.add(mesh(sph(hr * 0.54), pr.skin, 0, -hr * 0.08, hr * 0.66, 0.92, 0.78, 0.88, 0.04));
    var snout = mesh(new T.ConeGeometry(hr * 0.40, hr * 0.92, 12), pr.skin, 0, -hr * 0.14, hr * 0.96, 1, 0.82, 1, 0.05);
    snout.rotation.x = Math.PI / 2; head.add(snout);
    head.add(mesh(sph(hr * 0.15), mat('wet', '#221816'), 0, -hr * 0.14, hr * 1.4, 1.12, 0.95, 0.95));
    [-1, 1].forEach(function (sd) {
      var er = mesh(sph(hr * 0.25), pr.skin, sd * hr * 0.86, hr * 0.34, -hr * 0.14, 0.42, 0.95, 0.9, 0.05);
      er.add(mesh(sph(hr * 0.16), mat('skin', '#eab3b8'), 0, 0, hr * 0.05, 0.5, 0.75, 0.5));
      head.add(er);
    });
    var jaw = mesh(sph(hr * 0.18), '#a84a5a', 0, -hr * 0.34, hr * 0.82, 1, 0.01, 0.7); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.18;
    faceKit(head, U, hr, [hr * 0.55, hr * 0.18, hr * 0.68], hr * 0.16, '#1a1210', '#ff8aa8', '#fffaf2', {
      pupilShape: 'round',
      irisCol: '#241812',
      lidCol: pr.skin
    });
    var tail = new T.Group(); tail.position.set(0, -th * 0.22, -tl * 0.95); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    tail.add(mesh(sph(0.045), pr.skin, 0, 0.03, 0, 1, 1.1, 1, 0.06));
    tail.rotation.x = -1.2; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildRodent(p, pr) {
    var kind = pr.kind || 'hamster', bc = p.bcs || 5, bw = 0.78 + 0.045 * bc;
    var isGuinea = kind === 'guinea', isRat = kind === 'rat';
    var tw = (isGuinea ? 0.35 : isRat ? 0.27 : 0.33) * bw;
    var th = (isGuinea ? 0.27 : isRat ? 0.22 : 0.26) * (0.88 + 0.028 * bc);
    var tl = isGuinea ? 0.48 : isRat ? 0.45 : 0.36;
    var leg = isRat ? 0.12 : 0.10;
    var hr = isGuinea ? 0.24 : isRat ? 0.20 : 0.22;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], rodent: true, rodentKind: kind };
    var upper = new T.Group(); upper.position.y = leg * 0.7 + th * 0.88; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;

    // Body: soft organic plump contours (hamster/guinea pig pear silhouette, rat arched back)
    var baseBodyCol = isGuinea ? pr.col2 : (isRat ? pr.col2 : pr.col);
    var rodTorsoGeo = sculptedTorsoGeo({ sp: isRat ? 'rat' : 'rodent', bcs: bc, fluffy: isRat ? 0.15 : 0.45, bully: isGuinea ? 0.25 : 0.15 });
    var torso = mesh(rodTorsoGeo, baseBodyCol, 0, -th * 0.04, 0, tw, th * 0.98, tl, 0.04); upper.add(torso); U.torso = torso;
    if (!isRat) {
      // Soft plump shoulder-to-cheek contour bridging head & body seamlessly
      upper.add(mesh(sph(1), baseBodyCol, 0, -th * 0.02, tl * 0.46, tw * 0.84, th * 0.82, tl * 0.46));
    }
    if (isGuinea) {
      // Tri-color guinea pig patches (warm ginger saddle + dark chocolate rump patch)
      upper.add(mesh(sph(1), pr.col, tw * 0.22, th * 0.18, tl * 0.12, tw * 0.88, th * 0.82, tl * 0.56, 0.04));
      upper.add(mesh(sph(1), pr.col3, -tw * 0.24, th * 0.12, -tl * 0.38, tw * 0.78, th * 0.76, tl * 0.52, 0.04));
    } else if (isRat) {
      // Hooded fancy rat dark shoulder/back saddle patch
      upper.add(mesh(sph(1), pr.col, 0, th * 0.18, tl * 0.44, tw * 0.96, th * 0.84, tl * 0.46, 0.04));
      upper.add(mesh(sph(1), pr.col, 0, th * 0.44, -tl * 0.05, tw * 0.42, th * 0.56, tl * 0.62, 0.04));
    } else {
      // Hamster cream belly + iconic dorsal stripe
      upper.add(mesh(sph(1), pr.col2, 0, -th * 0.26, tl * 0.04, tw * 0.88, th * 0.72, tl * 0.86, 0.04));
      if (pr.col3) upper.add(mesh(sph(1), pr.col3, 0, th * 0.86, -tl * 0.04, tw * 0.18, th * 0.14, tl * 0.76, 0.03));
    }

    // Short cute paws
    var pawCol = pr.skin || '#f2b5c0';
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      limb(g, U, pr, lp[0] * tw * 0.56, leg + 0.03, lp[1] * tl * 0.48, leg + 0.02, 0.042, pawCol, lp[1] > 0, [-0.5, 0, 0.5]);
    });

    // Head, snout, ears, cheeks & whiskers
    var head = new T.Group(); head.position.set(0, isRat ? th * 0.04 : th * 0.02, tl * (isGuinea ? 0.78 : isRat ? 0.86 : 0.76));
    upper.add(head); U.head = head; U.headBase = head.position.y;
    var headCol = isRat ? pr.col : pr.col;
    head.add(mesh(sph(hr), headCol, 0, 0, 0, isGuinea ? 1.02 : isRat ? 0.92 : 1.04, isGuinea ? 0.92 : 0.9, isRat ? 1.12 : 0.96, 0.045));

    if (isGuinea) {
      // White blaze down forehead + plump lower snout
      head.add(mesh(sph(hr * 0.48), pr.col2, 0, -hr * 0.04, hr * 0.72, 0.72, 0.96, 0.62, 0.04));
      head.add(mesh(sph(hr * 0.46), pr.col2, 0, -hr * 0.22, hr * 0.78, 1.12, 0.76, 0.72, 0.04));
      head.add(mesh(sph(hr * 0.14), pawCol, 0, -hr * 0.16, hr * 1.14, 1.15, 0.85, 0.75));
      // Soft folded petal ears
      [-1, 1].forEach(function (sd) {
        var er = mesh(sph(hr * 0.34), pr.col3, sd * hr * 0.92, hr * 0.34, -hr * 0.08, 0.32, 0.88, 0.95, 0.05);
        er.rotation.z = sd * 0.58; er.rotation.y = sd * 0.25;
        er.add(mesh(sph(hr * 0.22), pawCol, 0, -hr * 0.02, hr * 0.05, 0.36, 0.72, 0.6));
        head.add(er); U.ears.push(er);
      });
    } else if (isRat) {
      // Pointed cute rat muzzle + pink nose + large rounded pink ears
      var snout = mesh(new T.ConeGeometry(hr * 0.44, hr * 1.05, 12), pr.col, 0, -hr * 0.12, hr * 0.95, 1, 0.82, 1, 0.045);
      snout.rotation.x = Math.PI / 2; head.add(snout);
      head.add(mesh(sph(hr * 0.14), mat('wet', pawCol), 0, -hr * 0.12, hr * 1.46, 1.1, 0.92, 0.9));
      [-1, 1].forEach(function (sd) {
        var er = mesh(sph(hr * 0.44), mat('skin', pawCol), sd * hr * 0.76, hr * 0.64, -hr * 0.18, 0.28, 1.0, 0.96, 0.04);
        er.rotation.z = -sd * 0.38; er.rotation.y = sd * 0.35;
        er.add(mesh(sph(hr * 0.3), mat('skin', '#f6cbd4'), 0, 0, hr * 0.04, 0.35, 0.8, 0.7));
        head.add(er); U.ears.push(er);
      });
    } else {
      // Hamster puffy cheek pouches, cute nose & perky small round ears
      [-1, 1].forEach(function (sd) {
        head.add(mesh(sph(hr * 0.42), pr.col2, sd * hr * 0.52, -hr * 0.22, hr * 0.56, 1.05, 0.86, 0.86, 0.045));
      });
      head.add(mesh(sph(hr * 0.28), pr.col2, 0, -hr * 0.18, hr * 0.82, 1.08, 0.82, 0.74, 0.04));
      head.add(mesh(sph(hr * 0.12), mat('wet', pawCol), 0, -hr * 0.1, hr * 1.04, 1.15, 0.85, 0.8));
      [-1, 1].forEach(function (sd) {
        var er = mesh(sph(hr * 0.26), pr.col, sd * hr * 0.74, hr * 0.7, -hr * 0.1, 0.36, 0.96, 0.92, 0.05);
        er.rotation.z = -sd * 0.32;
        er.add(mesh(sph(hr * 0.17), mat('skin', pawCol), 0, 0, hr * 0.05, 0.42, 0.75, 0.5));
        head.add(er); U.ears.push(er);
      });
    }
    // Delicate whiskers
    [-1, 1].forEach(function (sd) {
      [-0.14, 0.08].forEach(function (wy) {
        var wh = mesh(new T.CylinderGeometry(0.004, 0.003, hr * 0.7, 5), '#ffffff', sd * hr * 0.58, -hr * 0.18 + wy * hr, hr * (isRat ? 1.1 : 0.85));
        wh.rotation.z = Math.PI / 2 + sd * (wy * 1.4); wh.rotation.y = -sd * 0.22;
        head.add(wh);
      });
    });

    var jaw = mesh(sph(hr * 0.16), '#a84a5a', 0, -hr * 0.32, hr * 0.78, 1, 0.01, 0.7); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.16;
    faceKit(head, U, hr, [hr * 0.52, hr * 0.18, hr * 0.68], hr * 0.16, '#141010', '#ff8aa8', '#fffaf2', {
      pupilShape: 'round',
      irisCol: '#1f1612',
      lidCol: headCol
    });

    // Tail: long sleek curved pink rat tail vs tiny hamster puff vs guinea pig stub
    var tail = new T.Group(); tail.position.set(0, -th * 0.18, -tl * 0.94); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    if (isRat) {
      // 流線多節漸細弧形花枝鼠長尾（6 節平滑漸細曲線，支援尾巴搖擺與節段結構）
      var ratTailMat = mat('skin', pawCol);
      var prevY = 0, prevZ = 0;
      for (var rt = 0; rt < 6; rt++) {
        var r0 = 0.032 * (1 - rt * 0.13);
        var r1 = 0.032 * (1 - (rt + 1) * 0.13);
        var segLen = 0.125;
        var pitch = -Math.PI * 0.5 + 0.18 + rt * 0.07;
        var seg = mesh(new T.CylinderGeometry(r1, r0, segLen, 8), ratTailMat, 0, prevY + Math.cos(pitch) * segLen * 0.5, prevZ - Math.sin(pitch) * segLen * 0.5);
        seg.rotation.x = pitch;
        tail.add(seg);
        prevY += Math.cos(pitch) * segLen * 0.88;
        prevZ -= Math.sin(pitch) * segLen * 0.88;
      }
      tail.rotation.x = 0.08;
    } else if (isGuinea) {
      tail.add(mesh(sph(0.032), pr.col3, 0, 0, 0, 1, 0.9, 0.8));
      tail.rotation.x = -1.2;
    } else {
      tail.add(mesh(sph(0.052), pr.col2, 0, 0.03, -0.02, 1, 1.05, 1.05, 0.05));
      tail.rotation.x = -1.1;
    }
    U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildFerret(p, pr) {
    var bc = p.bcs || 5, bw = 0.78 + 0.045 * bc;
    var tw = 0.23 * bw, th = 0.21 * (0.88 + 0.028 * bc), tl = 0.66, leg = 0.16, hr = 0.20;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], ferret: true };
    var upper = new T.Group(); upper.position.y = leg * 0.72 + th * 0.92; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;

    // 長身柔韌流線貂軀幹（微拱背線＋奶油底毛＋淺棕背毛＋奶白腹部）
    var torso = mesh(sculptedTorsoGeo({ sp: 'ferret', bcs: bc, muscle: 0.25, fluffy: 0.25 }), pr.col, 0, 0, 0, tw, th, tl, 0.04); upper.add(torso); U.torso = torso;
    upper.add(mesh(sph(1), pr.col2, 0, -th * 0.26, tl * 0.05, tw * 0.86, th * 0.72, tl * 0.88, 0.035));
    upper.add(mesh(sph(1), pr.col4, 0, th * 0.28, -tl * 0.08, tw * 0.84, th * 0.68, tl * 0.72, 0.035));
    // 流線肩背過渡＋細長微仰的平滑頸弧
    var shoulderBridge = mesh(sph(1), pr.col, 0, th * 0.14, tl * 0.52, tw * 0.86, th * 0.78, tl * 0.34, 0.035);
    shoulderBridge.rotation.x = -0.22; upper.add(shoulderBridge);
    var neck = mesh(new T.CapsuleGeometry(tw * 0.66, tl * 0.30, 6, 12), pr.col, 0, th * 0.36, tl * 0.78, 0.95, 1, 0.96, 0.045);
    neck.rotation.x = Math.PI / 2 - 0.52; upper.add(neck);
    var napeArch = mesh(sph(1), pr.col4, 0, th * 0.44, tl * 0.68, tw * 0.56, th * 0.42, tl * 0.24);
    napeArch.rotation.x = -0.45; upper.add(napeArch);

    // 四隻深巧克力色短腿與小腳掌（經典重點色雪貂）
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      limb(g, U, pr, lp[0] * tw * 0.68, leg + 0.04, lp[1] * tl * 0.54, leg + 0.03, 0.046, pr.col3, lp[1] > 0, [-0.55, 0, 0.55]);
    });

    // 頭部：經典雪貂小盜賊眼罩（bandit mask）、奶油吻部、粉紅小鼻、圓潤小耳、白鬍鬚
    var head = new T.Group(); head.position.set(0, th * 0.68, tl * 0.96);
    upper.add(head); U.head = head; U.headBase = head.position.y;
    head.add(mesh(sph(hr), pr.col2, 0, 0, 0, 0.96, 0.86, 1.06, 0.045));
    // 頭頂淺棕毛暈
    head.add(mesh(sph(hr * 0.78), pr.col4, 0, hr * 0.26, -hr * 0.22, 1.05, 0.82, 0.96, 0.04));
    // 標誌性深色眼罩（左、右眼罩＋鼻樑橫帶）
    var maskBridge = mesh(sph(hr * 0.44), pr.col3, 0, hr * 0.14, hr * 0.68, 1.55, 0.58, 0.62, 0.03);
    maskBridge.userData = { part: 'ferret_mask' };
    head.add(maskBridge);
    [-1, 1].forEach(function (sd) {
      var mk = mesh(sph(hr * 0.34), pr.col3, sd * hr * 0.48, hr * 0.12, hr * 0.58, 1.05, 0.88, 0.78, 0.03);
      mk.userData = { part: 'ferret_mask' };
      head.add(mk);
    });
    // 尖巧奶油吻部、雙側吻墊與濕潤粉紅小鼻頭
    head.add(mesh(sph(hr * 0.44), pr.col2, 0, -hr * 0.14, hr * 0.88, 0.92, 0.76, 1.06, 0.04));
    [-1, 1].forEach(function (sd) {
      head.add(mesh(sph(hr * 0.22), pr.col2, sd * hr * 0.20, -hr * 0.20, hr * 1.06, 0.95, 0.78, 0.85));
    });
    head.add(mesh(sph(hr * 0.14), mat('wet', pr.skin), 0, -hr * 0.08, hr * 1.32, 1.15, 0.88, 0.85));
    // 圓潤小耳朵（深色耳背＋奶油耳緣＋粉紅耳內）
    [-1, 1].forEach(function (sd) {
      var er = mesh(sph(hr * 0.28), pr.col3, sd * hr * 0.74, hr * 0.62, -hr * 0.14, 0.42, 0.96, 0.92, 0.045);
      er.rotation.z = -sd * 0.34;
      er.add(mesh(sph(hr * 0.22), pr.col2, 0, 0, hr * 0.03, 0.48, 0.86, 0.78));
      er.add(mesh(sph(hr * 0.15), mat('skin', pr.skin), 0, -hr * 0.02, hr * 0.06, 0.46, 0.72, 0.55));
      head.add(er); U.ears.push(er);
    });
    // 細長白鬍鬚
    [-1, 1].forEach(function (sd) {
      [-0.14, 0.06].forEach(function (wy) {
        var wh = mesh(new T.CylinderGeometry(0.004, 0.003, hr * 0.78, 5), '#ffffff', sd * hr * 0.52, -hr * 0.14 + wy * hr, hr * 1.02);
        wh.rotation.z = Math.PI / 2 + sd * (wy * 1.3); wh.rotation.y = -sd * 0.22;
        head.add(wh);
      });
    });

    var jaw = mesh(sph(hr * 0.16), '#a84a5a', 0, -hr * 0.30, hr * 0.88, 1, 0.01, 0.75); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.16;
    faceKit(head, U, hr, [hr * 0.48, hr * 0.16, hr * 0.72], hr * 0.15, '#141010', '#ff8aa8', '#f6efe4', {
      pupilShape: 'round',
      irisCol: '#241812',
      lidCol: pr.col3
    });

    // 長而蓬鬆、尾端深巧克力色的流線貂尾
    var tail = new T.Group(); tail.position.set(0, -th * 0.06, -tl * 0.94); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var fTail = curvedTail({ type: 'fluffy', color: pr.col4, sp: 'ferret', fluffy: true });
    fTail.scale.set(0.75, 0.82, 0.82);
    fTail.rotation.x = -Math.PI * 0.48;
    tail.add(fTail);
    tail.add(mesh(sph(0.072), pr.col3, 0, 0.06, -0.44, 0.85, 0.85, 1.65, 0.035));
    tail.rotation.x = 0.12; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  function buildIguana(p, pr) {
    var bc = p.bcs || 5, bw = 0.72 + 0.055 * bc;
    var tw = 0.21 * bw, th = 0.16 * (0.86 + 0.03 * bc), tl = 0.48, leg = 0.19, hr = 0.18;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [], reptile: true, iguana: true };
    var upper = new T.Group(); upper.position.y = leg * 0.76 + th * 0.68; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;

    // 翠綠厚實流線身軀＋淺嫩綠腹部＋程式化鱗片微凹凸與深綠體側斑紋
    var igTex = scaleTex({ style: 'iguana', base: pr.col, col2: pr.col2, col3: pr.col3 });
    var torso = mesh(sculptedTorsoGeo({ sp: 'iguana', bcs: bc, muscle: 0.30 }), igTex ? texMat('skin', pr.col, igTex) : pr.col, 0, 0, 0, tw, th, tl, 0.04); upper.add(torso); U.torso = torso;
    upper.add(mesh(sph(1), pr.col2, 0, -th * 0.34, tl * 0.02, tw * 0.90, th * 0.68, tl * 0.92));
    if (!igTex) {
      [-0.36, 0.02, 0.38].forEach(function (zf) {
        [-1, 1].forEach(function (sd) {
          var stripe = mesh(sph(1), pr.col3, sd * tw * 0.86, th * 0.14, zf * tl, tw * 0.18, th * 0.52, tl * 0.08);
          stripe.rotation.z = sd * 0.18;
          upper.add(stripe);
        });
      });
    }

    // 流線弧度背脊棘刺冠（從肩頸高聳弧形一路漸細延展至尾根）
    var spineTuft = teardropTuftGeo({ segs: 6 });
    for (var si = 0; si < 11; si++) {
      var u = si / 10;
      var spZ = tl * (0.80 - u * 1.64);
      var arc = Math.sin(Math.pow(u, 0.78) * Math.PI * 0.88 + 0.18);
      var spH = 0.068 + 0.072 * arc;
      var spR = 0.025 * (1 - u * 0.28);
      var spY = th * (0.94 - Math.pow(u - 0.32, 2) * 0.55) + spH * 0.34;
      var spine = mesh(spineTuft, mat('keratin', pr.col4), 0, spY, spZ, spR * 0.72, spH, spR * 1.35, 0.04);
      spine.rotation.x = -0.36 - u * 0.26;
      spine.userData = { part: 'iguana_crest' };
      upper.add(spine);
    }

    // 強壯外張爬蟲四肢＋長爪四趾
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (lp) {
      var pv = limb(g, U, pr, lp[0] * tw * 0.96, leg * 0.94, lp[1] * tl * 0.56, leg, 0.040, pr.skin, lp[1] > 0, [-0.95, -0.32, 0.32, 0.95]);
      pv.children[0].rotation.z = -lp[0] * 0.42;
      pv.children[0].position.x = lp[0] * leg * 0.18;
    });

    // 昂揚頸部、方潤蜥蜴頭、扇形流線喉垂 (dewlap) 與頰下大型圓鱗 (subtympanic scale)
    var head = new T.Group(); head.position.set(0, th * 0.52, tl * 0.96); upper.add(head); U.head = head; U.headBase = head.position.y;
    var neck = mesh(new T.CapsuleGeometry(hr * 0.52, hr * 0.72, 4, 10), pr.col, 0, -hr * 0.28, -hr * 0.62, 1, 1, 1, 0.04);
    neck.rotation.x = Math.PI / 2 - 0.45; head.add(neck);
    head.add(mesh(sph(hr), pr.col, 0, 0, 0, 0.96, 0.76, 1.24, 0.045));
    // 略微收窄的吻部、眉骨與鼻孔
    head.add(mesh(sph(hr * 0.62), pr.col, 0, -hr * 0.06, hr * 0.76, 0.96, 0.78, 0.95, 0.04));
    [-1, 1].forEach(function (sd) {
      head.add(mesh(sph(hr * 0.06), pr.col3, sd * hr * 0.26, hr * 0.04, hr * 1.24));
      head.add(mesh(sph(hr * 0.16), pr.col, sd * hr * 0.54, hr * 0.40, hr * 0.36, 0.85, 0.48, 1.45));
    });
    // 頸部後掠棘刺
    for (var ni = 0; ni < 4; ni++) {
      var nsp = mesh(spineTuft, mat('keratin', pr.col4), 0, hr * (0.74 - ni * 0.05), -hr * (0.20 + ni * 0.24), hr * 0.09, hr * (0.38 - ni * 0.03), hr * 0.13);
      nsp.rotation.x = -0.40 - ni * 0.05;
      nsp.userData = { part: 'iguana_crest' };
      head.add(nsp);
    }
    // 喉垂（Dewlap）：流線扇形垂掛肉垂＋邊緣柔和褶皺與細緻鋸齒
    var dewlap = mesh(sph(hr * 0.76), pr.col2, 0, -hr * 0.88, hr * 0.04, 0.20, 1.02, 0.92, 0.04);
    dewlap.rotation.x = 0.12;
    dewlap.userData = { part: 'iguana_dewlap' };
    head.add(dewlap);
    var dewEdge = mesh(sph(hr * 0.62), pr.col, 0, -hr * 0.72, hr * 0.10, 0.28, 0.82, 0.80);
    dewEdge.userData = { part: 'iguana_dewlap' };
    head.add(dewEdge);
    var dewFold = mesh(sph(hr * 0.50), pr.col3, 0, -hr * 0.94, -hr * 0.18, 0.16, 0.78, 0.62);
    dewFold.userData = { part: 'iguana_dewlap' };
    head.add(dewFold);
    for (var di = 0; di < 6; di++) {
      var df = di / 5;
      var angD = (df - 0.5) * 1.15;
      var dsp = mesh(new T.ConeGeometry(hr * 0.055, hr * (0.16 + 0.04 * Math.cos(angD)), 4), mat('keratin', pr.col4), 0, -hr * (1.42 - Math.pow(df - 0.5, 2) * 0.65), hr * (0.48 - df * 0.92));
      dsp.rotation.x = Math.PI + 0.28 - df * 0.35;
      dsp.userData = { part: 'iguana_dewlap' };
      head.add(dsp);
    }
    // 頰下大圓鱗（Subtympanic scale）：綠鬣蜥最具辨識度的左右大圓鱗片
    [-1, 1].forEach(function (sd) {
      var ring = mesh(new T.CylinderGeometry(hr * 0.29, hr * 0.29, hr * 0.06, 14), pr.col3, sd * hr * 0.88, -hr * 0.26, -hr * 0.22);
      ring.rotation.z = Math.PI / 2;
      ring.userData = { part: 'iguana_subtympanic' };
      head.add(ring);
      var disc = mesh(new T.CylinderGeometry(hr * 0.23, hr * 0.23, hr * 0.075, 14), pr.col2, sd * hr * 0.90, -hr * 0.26, -hr * 0.22);
      disc.rotation.z = Math.PI / 2;
      disc.userData = { part: 'iguana_subtympanic' };
      head.add(disc);
    });

    var jaw = mesh(sph(hr * 0.30), '#e58894', 0, -hr * 0.28, hr * 0.82, 1.25, 0.01, 0.72); head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.30;
    faceKit(head, U, hr, [hr * 0.64, hr * 0.26, hr * 0.42], hr * 0.21, '#1c1812', null, '#e9c64b', {
      pupilShape: 'slit',
      irisCol: '#e4be44',
      lidCol: pr.col
    });

    // 修長帶深綠環紋的鞭狀鬣蜥長尾
    var tail = new T.Group(); tail.position.set(0, -th * 0.04, -tl * 0.94); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    for (var ti = 0; ti < 5; ti++) {
      var tr = tw * (0.48 - ti * 0.072);
      var segLen = 0.16 + ti * 0.015;
      var tcol = ti % 2 === 1 ? pr.col3 : pr.col;
      var seg = mesh(new T.CapsuleGeometry(Math.max(0.022, tr), segLen, 5, 10), tcol, 0, -ti * 0.012, -0.09 - ti * 0.17, 1, 1, 1, 0.04);
      seg.rotation.x = Math.PI / 2 + 0.04;
      seg.userData = { part: 'iguana_tail' };
      tail.add(seg);
    }
    tail.rotation.x = -0.06; U.tailBase = tail.rotation.x;
    g.scale.setScalar(pr.s); U.scale = pr.s; g.userData = U;
    return g;
  }
  var SP_OUTFIT = {
    dog:      { hat: 0.8,  hs: 1,    cy: -0.5,  cz: -0.22, sx: 0.93, sy: 0.93, rx: 1.15, by: -0.9,  bz: 0.28, wingY: 0.92, wingZ: 0.05, wingS: 1.0,  eyeY: 0.12, eyeZ: 0.96, eyeW: 0.95, chestY: -0.82, chestZ: 0.36 },
    cat:      { hat: 0.8,  hs: 1,    cy: -0.5,  cz: -0.22, sx: 0.93, sy: 0.93, rx: 1.15, by: -0.9,  bz: 0.28, wingY: 0.92, wingZ: 0.05, wingS: 1.0,  eyeY: 0.12, eyeZ: 0.96, eyeW: 0.95, chestY: -0.82, chestZ: 0.36 },
    bird:     { hat: 0.82, hs: 0.9,  cy: -0.55, cz: -0.12, sx: 0.85, sy: 0.85, rx: 1.15, by: -0.9,  bz: 0.28, wingY: 0.45, wingZ: -0.55, wingS: 0.85, eyeY: 0.15, eyeZ: 0.92, eyeW: 1.05, chestY: -0.8,  chestZ: 0.35 },
    turtle:   { hat: 0.62, hs: 0.9,  cy: -0.2,  cz: -0.8,  sx: 0.7,  sy: 0.62, rx: 0,    by: -0.82, bz: -0.8, wingY: 1.35, wingZ: -0.05, wingS: 0.95, eyeY: 0.28, eyeZ: 1.05, eyeW: 0.95, chestY: -0.78, chestZ: -0.65 },
    hedgehog: { hat: 0.68, hs: 0.85, cy: -0.15, cz: -0.62, sx: 0.88, sy: 0.75, rx: 0.2,  by: -0.78, bz: -0.42, wingY: 1.12, wingZ: -0.08, wingS: 0.9,  eyeY: 0.18, eyeZ: 0.96, eyeW: 0.98, chestY: -0.68, chestZ: -0.25 },
    ferret:   { hat: 0.72, hs: 0.88, cy: -0.42, cz: -0.35, sx: 0.88, sy: 0.82, rx: 0.85, by: -0.82, bz: -0.12, wingY: 1.02, wingZ: 0.02,  wingS: 0.92, eyeY: 0.16, eyeZ: 0.98, eyeW: 0.96, chestY: -0.76, chestZ: 0.10 },
    rodent:   { hat: 0.72, hs: 0.88, cy: -0.2,  cz: -0.58, sx: 0.9,  sy: 0.78, rx: 0.3,  by: -0.78, bz: -0.35, wingY: 1.05, wingZ: -0.04, wingS: 0.9,  eyeY: 0.18, eyeZ: 0.96, eyeW: 0.98, chestY: -0.70, chestZ: -0.20 },
    gecko:    { hat: 0.42, hs: 0.85, cy: -0.05, cz: -0.8,  sx: 0.8,  sy: 0.5,  rx: 0,    by: -0.56, bz: -0.8, wingY: 0.95, wingZ: 0.0,  wingS: 0.85, eyeY: 0.26, eyeZ: 0.95, eyeW: 1.05, chestY: -0.52, chestZ: -0.6 },
    iguana:   { hat: 0.56, hs: 0.88, cy: -0.25, cz: -0.58, sx: 0.84, sy: 0.68, rx: 0.45, by: -0.68, bz: -0.45, wingY: 1.05, wingZ: -0.02, wingS: 0.90, eyeY: 0.24, eyeZ: 0.96, eyeW: 1.02, chestY: -0.64, chestZ: -0.35 },
    frog:     { hat: 0.42, hs: 0.75, cy: -0.05, cz: -0.7,  sx: 0.85, sy: 0.46, rx: 0,    by: -0.52, bz: -0.7, wingY: 0.92, wingZ: -0.15, wingS: 0.9,  eyeY: 0.52, eyeZ: 0.68, eyeW: 0.95, chestY: -0.45, chestZ: -0.52 },
    fish:     { hat: 0.88, hs: 0.8,  cy: 0,     cz: -0.65, sx: 0.6,  sy: 0.85, rx: 0,    by: -0.88, bz: -0.65, wingY: 0.82, wingZ: -0.05, wingS: 0.75, eyeY: 0.24, eyeZ: 0.86, eyeW: 0.95, chestY: -0.82, chestZ: -0.48 }
  };
  function addOutfitAnim(U, fn) {
    if (!U.outfitAnims) {
      U.outfitAnims = [];
      U.outfitAnim = function (t, dt) {
        for (var i = 0; i < U.outfitAnims.length; i++) U.outfitAnims[i](t, dt);
      };
    }
    U.outfitAnims.push(fn);
  }
  function addBodyWrap(U, sp, mat, zOff, lenRatio, scMul) {
    var mam = sp === 'dog' || sp === 'cat', s = scMul || 1.05;
    if (mam) {
      var cg = new T.CylinderGeometry(1, 1, 1, 24, 1, true); cg.rotateX(Math.PI / 2);
      var m = mesh(cg, mat, 0, 0.005, U.tl * (zOff == null ? 0.1 : zOff), U.tw * s, U.th * s, U.tl * (lenRatio || 0.5));
      U.upper.add(m); return m;
    } else if (U.torso) {
      var half = sp === 'turtle', rg = new T.CylinderGeometry(1, 1, 1, 24, 1, true, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2); rg.rotateX(Math.PI / 2);
      var m2 = mesh(rg, mat, 0, 0, zOff == null ? 0.15 : zOff, s, s, lenRatio || 0.34);
      U.torso.add(m2); return m2;
    }
    return null;
  }
  function sparkleStarGeo(r) {
    var sh = new T.Shape();
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4, rad = i % 2 === 0 ? r : r * 0.24;
      if (i === 0) sh.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else sh.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    sh.closePath();
    return new T.ShapeGeometry(sh);
  }
  function addSparkles(U, count, colors, radMul) {
    var list = U.sparkles || (U.sparkles = []);
    var cols = colors || [0xfff6a8, 0xffd740, 0xffffff, 0xffc107];
    var rx = Math.max(0.22, U.tw * (radMul || 1.45)), ry = Math.max(0.24, U.th * 1.5), rz = Math.max(0.26, U.tl * (radMul || 1.35));
    var dotR = Math.max(0.018, Math.min(U.tw, U.th) * 0.095);
    var starG = sparkleStarGeo(dotR * 1.9), orbG = new T.SphereGeometry(dotR, 6, 5);
    var grp = new T.Group(); U.upper.add(grp);
    for (var i = 0; i < count; i++) {
      var ang = i * 2.399963, elev = ((i % 7) / 6 - 0.32) * 1.7;
      var bx = Math.cos(ang) * rx * (0.78 + (i % 3) * 0.16);
      var by = elev * ry + U.th * 0.35;
      var bz = Math.sin(ang) * rz * (0.78 + ((i + 1) % 3) * 0.16);
      var isStar = i % 2 === 0;
      var mat = new T.MeshBasicMaterial({ color: cols[i % cols.length], transparent: true, opacity: 0.9, side: T.DoubleSide, depthWrite: false });
      var m = new T.Mesh(isStar ? starG : orbG, mat);
      m.position.set(bx, by, bz);
      grp.add(m);
      list.push({
        m: m, bx: bx, by: by, bz: bz,
        phase: i * 0.93, speed: 3.2 + (i % 5) * 0.85,
        bob: Math.max(0.03, ry * 0.14), spin: 1.6 + (i % 4) * 0.5,
        baseScale: 0.8 + (i % 3) * 0.22, orbit: (i % 2 ? 1 : -1) * 0.25
      });
    }
    addOutfitAnim(U, function (t) {
      for (var j = 0; j < list.length; j++) {
        var s = list[j];
        var tw = 0.5 + 0.5 * Math.sin(t * s.speed + s.phase);
        var sc = s.baseScale * (0.2 + 1.25 * tw * tw);
        s.m.scale.setScalar(sc);
        if (s.m.material) s.m.material.opacity = 0.18 + 0.82 * tw;
        var ca = Math.cos(t * s.orbit), sa = Math.sin(t * s.orbit);
        s.m.position.set(s.bx * ca - s.bz * sa, s.by + Math.sin(t * 1.9 + s.phase) * s.bob, s.bx * sa + s.bz * ca);
        s.m.rotation.y = t * s.spin + s.phase;
        s.m.rotation.z = t * s.spin * 0.5;
      }
    });
  }
  function goldGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs;
    var gMat = mat('metal', '#ffd34a', { side: T.DoubleSide, emissive: 0x996b00, emissiveIntensity: 0.45 });
    var gBright = mat('metal', '#ffe97a', { side: T.DoubleSide, emissive: 0xb8860b, emissiveIntensity: 0.5 });
    var wMat = mat('fabric', '#fffdf5', { side: T.DoubleSide });
    var ruby = mat('wet', '#e63946', { side: T.DoubleSide, emissive: 0x660011, emissiveIntensity: 0.45 });
    var mam = sp === 'dog' || sp === 'cat';
    if (mam) {
      addBodyWrap(U, sp, gMat, 0.1, 0.54, 1.055);
      addBodyWrap(U, sp, wMat, -0.17, 0.06, 1.075);
      addBodyWrap(U, sp, wMat, 0.37, 0.06, 1.075);
      addBodyWrap(U, sp, ruby, 0.1, 0.1, 1.07);
      [-1, 1].forEach(function (sd) {
        U.upper.add(mesh(sph(Math.min(U.tw, U.th) * 0.14), ruby, sd * U.tw * 1.08, 0.02, U.tl * 0.1, 0.5, 1, 1));
        U.upper.add(mesh(sph(Math.min(U.tw, U.th) * 0.09), gBright, sd * U.tw * 1.08, 0.02, U.tl * 0.25, 0.5, 1, 1));
        U.upper.add(mesh(sph(Math.min(U.tw, U.th) * 0.09), gBright, sd * U.tw * 1.08, 0.02, -U.tl * 0.05, 0.5, 1, 1));
      });
    } else {
      addBodyWrap(U, sp, gMat, 0.15, 0.34, 1.045);
      addBodyWrap(U, sp, wMat, -0.02, 0.06, 1.065);
      addBodyWrap(U, sp, wMat, 0.32, 0.06, 1.065);
      addBodyWrap(U, sp, ruby, 0.15, 0.08, 1.06);
    }
    var col = mesh(new T.TorusGeometry(1, 0.12, 8, 28), gBright, 0, k.cy * hr, k.cz * hr, k.sx * hr, k.sy * hr, Math.min(k.sx, k.sy) * hr * 0.75);
    col.rotation.x = k.rx; head.add(col);
    var bx = k.rx ? k.by * hr : (k.cy - k.sy) * hr - hr * 0.04, bz = k.rx ? k.bz * hr : k.cz * hr;
    head.add(mesh(T.OctahedronGeometry ? new T.OctahedronGeometry(hr * 0.14) : sph(hr * 0.14), ruby, 0, bx, bz + hr * 0.05, 0.9, 1.2, 0.7));
    var crown = new T.Group(); crown.position.set(0, k.hat * hr, -hr * 0.02);
    var crR = hr * 0.38 * hs;
    crown.add(mesh(new T.CylinderGeometry(crR * 1.08, crR * 0.92, hr * 0.24 * hs, 16, 1, true), gMat, 0, hr * 0.12 * hs, 0));
    var baseRing = mesh(new T.TorusGeometry(crR * 0.95, hr * 0.05 * hs, 6, 18), gBright, 0, hr * 0.02 * hs, 0); baseRing.rotation.x = Math.PI / 2; crown.add(baseRing);
    for (var ci = 0; ci < 5; ci++) {
      var ca = ci * Math.PI * 2 / 5;
      crown.add(mesh(new T.ConeGeometry(crR * 0.26, hr * 0.34 * hs, 4), gBright, Math.cos(ca) * crR * 0.92, hr * 0.36 * hs, Math.sin(ca) * crR * 0.92));
      crown.add(mesh(sph(hr * 0.055 * hs), ci % 2 === 0 ? '#ff3b5c' : '#40d9ff', Math.cos(ca) * crR * 0.96, hr * 0.52 * hs, Math.sin(ca) * crR * 0.96));
    }
    crown.add(mesh(sph(hr * 0.075 * hs), '#ff3b5c', 0, hr * 0.16 * hs, crR * 1.02));
    head.add(crown);
    addSparkles(U, 22, [0xfff6a8, 0xffd740, 0xffffff, 0xffc107], 1.48);
  }
  function morphoWing(sd, ws) {
    var pv = new T.Group();
    function shapeGeo(pts, scaleX, scaleY) {
      var sh = new T.Shape();
      sh.moveTo(0, 0);
      for (var i = 0; i < pts.length; i++) sh.lineTo(pts[i][0] * sd * ws * scaleX, pts[i][1] * ws * scaleY);
      sh.closePath();
      return new T.ShapeGeometry(sh);
    }
    var forePts = [[0.18, 0.25], [0.55, 0.68], [0.98, 0.84], [1.18, 0.65], [1.12, 0.28], [0.85, 0.02], [0.35, -0.05]];
    var hindPts = [[0.32, 0.02], [0.82, -0.04], [0.95, -0.34], [0.76, -0.68], [0.42, -0.78], [0.16, -0.52], [0.06, -0.18]];
    var blkMat = mat('fabric', '#15161f', { side: T.DoubleSide });
    var blueMat = mat('keratin', '#008cff', { side: T.DoubleSide, emissive: 0x004499, emissiveIntensity: 0.5 });
    var cyanMat = mat('keratin', '#42d9ff', { side: T.DoubleSide, emissive: 0x0077bb, emissiveIntensity: 0.5 });
    var dotMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });

    // Outer black Morpho border
    pv.add(new T.Mesh(shapeGeo(forePts, 1.0, 1.0), blkMat));
    pv.add(new T.Mesh(shapeGeo(hindPts, 1.0, 1.0), blkMat));
    // Iridescent royal-blue inner wing (front & back faces so visible from all angles)
    [-0.008, 0.008].forEach(function (dz) {
      var fm = new T.Mesh(shapeGeo(forePts, 0.86, 0.86), blueMat); fm.position.z = dz; pv.add(fm);
      var hm = new T.Mesh(shapeGeo(hindPts, 0.85, 0.85), blueMat); hm.position.z = dz; pv.add(hm);
    });
    // Bright cyan iridescent sheen near center
    [-0.014, 0.014].forEach(function (dz) {
      var fc = new T.Mesh(shapeGeo(forePts, 0.62, 0.62), cyanMat); fc.position.z = dz; pv.add(fc);
      var hc = new T.Mesh(shapeGeo(hindPts, 0.6, 0.6), cyanMat); hc.position.z = dz; pv.add(hc);
    });
    // Characteristic white spots along the black outer margin of Blue Morpho
    var spots = [[1.08, 0.62], [1.04, 0.42], [0.95, 0.2], [0.84, -0.22], [0.74, -0.5], [0.54, -0.66]];
    spots.forEach(function (q) {
      var spMesh = new T.Mesh(new T.CircleGeometry(ws * 0.042, 8), dotMat);
      spMesh.position.set(q[0] * sd * ws, q[1] * ws, 0.016);
      pv.add(spMesh);
      var spBack = new T.Mesh(new T.CircleGeometry(ws * 0.042, 8), dotMat);
      spBack.position.set(q[0] * sd * ws, q[1] * ws, -0.016);
      pv.add(spBack);
    });
    return pv;
  }
  function butterflyGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs;
    var navy = mat('fabric', '#162447', { side: T.DoubleSide });
    var blue = mat('keratin', '#00a8ff', { side: T.DoubleSide, emissive: 0x004488, emissiveIntensity: 0.5 });
    addBodyWrap(U, sp, navy, sp === 'dog' || sp === 'cat' ? 0.1 : 0.15, sp === 'dog' || sp === 'cat' ? 0.46 : 0.3, 1.05);
    addBodyWrap(U, sp, blue, sp === 'dog' || sp === 'cat' ? 0.1 : 0.15, sp === 'dog' || sp === 'cat' ? 0.1 : 0.08, 1.065);
    var mount = new T.Group();
    mount.position.set(0, U.th * k.wingY, U.tl * k.wingZ);
    mount.rotation.x = -0.35;
    U.upper.add(mount);
    var ws = Math.max(0.28, Math.max(U.tw, U.th) * 1.65 * k.wingS);
    mount.add(mesh(new T.CapsuleGeometry(ws * 0.06, ws * 0.28, 4, 8), '#15161f', 0, 0, 0).rotateX(Math.PI / 2));
    var wingL = morphoWing(-1, ws), wingR = morphoWing(1, ws);
    wingL.position.x = -ws * 0.04; wingR.position.x = ws * 0.04;
    mount.add(wingL); mount.add(wingR);
    // Cute butterfly antennae on head
    [-1, 1].forEach(function (sd) {
      var ant = new T.Group(); ant.position.set(sd * hr * 0.22 * hs, k.hat * hr, hr * 0.08);
      ant.rotation.set(0.25, 0, -sd * 0.38);
      ant.add(mesh(new T.CylinderGeometry(hr * 0.022 * hs, hr * 0.028 * hs, hr * 0.65 * hs, 6), '#181820', 0, hr * 0.32 * hs, 0));
      ant.add(mesh(sph(hr * 0.065 * hs), blue, 0, hr * 0.68 * hs, 0));
      head.add(ant);
    });
    addSparkles(U, 8, [0x42d9ff, 0x00a8ff, 0xffffff], 1.35);
    U.outfitWings = { type: 'butterfly', left: wingL, right: wingR, freq: 2.0 };
    addOutfitAnim(U, function (t) {
      var s = Math.sin(t * 2.0);
      var flap = 0.24 + 0.56 * (0.5 + 0.5 * s);
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
      wingL.rotation.y = 0.22 + 0.18 * s;
      wingR.rotation.y = -(0.22 + 0.18 * s);
    });
  }
  function angelWing(sd, ws) {
    var pv = new T.Group();
    var wMat = mat('fur', '#ffffff', { side: T.DoubleSide, emissive: 0x283040, emissiveIntensity: 0.35 });
    var cMat = mat('fur', '#fff6e0', { side: T.DoubleSide, emissive: 0x2a2414, emissiveIntensity: 0.35 });
    var sh = new T.Shape();
    sh.moveTo(0, 0);
    sh.lineTo(sd * ws * 0.22, ws * 0.36);
    sh.lineTo(sd * ws * 0.68, ws * 0.68);
    sh.lineTo(sd * ws * 1.15, ws * 0.58);
    sh.lineTo(sd * ws * 1.05, ws * 0.22);
    sh.lineTo(sd * ws * 0.85, -ws * 0.12);
    sh.lineTo(sd * ws * 0.52, -ws * 0.36);
    sh.lineTo(sd * ws * 0.18, -ws * 0.22);
    sh.closePath();
    pv.add(new T.Mesh(new T.ShapeGeometry(sh), wMat));
    // Sculpted layered feather plumes for fluffy 3D volume
    var plumes = [
      [0.48, 0.46, 0.55, -0.35],
      [0.78, 0.42, 0.62, -0.58],
      [0.92, 0.18, 0.58, -0.95],
      [0.74, -0.08, 0.50, -1.28],
      [0.46, -0.22, 0.42, -1.55]
    ];
    plumes.forEach(function (q, idx) {
      var fg = new T.CapsuleGeometry(ws * 0.085, ws * q[2] * 0.55, 4, 8);
      var fm = mesh(fg, idx % 2 === 0 ? wMat : cMat, sd * ws * q[0], ws * q[1], 0.015 * (idx % 2 ? 1 : -1), 1, 1, 0.45);
      fm.rotation.z = sd * q[3];
      pv.add(fm);
    });
    return pv;
  }
  function angelGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs;
    var wMat = mat('fabric', '#ffffff', { side: T.DoubleSide, emissive: 0x222630, emissiveIntensity: 0.3 });
    var gMat = mat('metal', '#ffe066', { side: T.DoubleSide, emissive: 0xaa7c00, emissiveIntensity: 0.5 });
    var mam = sp === 'dog' || sp === 'cat';
    addBodyWrap(U, sp, wMat, mam ? 0.1 : 0.15, mam ? 0.5 : 0.32, 1.05);
    addBodyWrap(U, sp, gMat, mam ? -0.14 : 0.0, mam ? 0.05 : 0.05, 1.065);
    addBodyWrap(U, sp, gMat, mam ? 0.34 : 0.3, mam ? 0.05 : 0.05, 1.065);
    // Floating golden halo above head
    var haloY = (k.hat + 0.44 * hs) * hr;
    var halo = new T.Group(); halo.position.set(0, haloY, -hr * 0.04);
    var ring = mesh(new T.TorusGeometry(hr * 0.48 * hs, hr * 0.055 * hs, 8, 28), gMat, 0, 0, 0);
    ring.rotation.x = Math.PI / 2; halo.add(ring);
    var glow = new T.Mesh(new T.TorusGeometry(hr * 0.48 * hs, hr * 0.095 * hs, 6, 24), new T.MeshBasicMaterial({ color: 0xfff2a6, transparent: true, opacity: 0.32, depthWrite: false }));
    glow.rotation.x = Math.PI / 2; halo.add(glow);
    head.add(halo);
    // Feathered angel wings on back
    var mount = new T.Group();
    mount.position.set(0, U.th * k.wingY, U.tl * k.wingZ);
    mount.rotation.x = -0.25;
    U.upper.add(mount);
    var ws = Math.max(0.28, Math.max(U.tw, U.th) * 1.6 * k.wingS);
    mount.add(mesh(sph(ws * 0.09), gMat, 0, 0, 0));
    var wingL = angelWing(-1, ws), wingR = angelWing(1, ws);
    wingL.position.x = -ws * 0.05; wingR.position.x = ws * 0.05;
    mount.add(wingL); mount.add(wingR);
    addSparkles(U, 10, [0xffffff, 0xfff6c4, 0xffe066], 1.4);
    U.outfitWings = { type: 'angel', left: wingL, right: wingR, halo: halo, freq: 1.6 };
    addOutfitAnim(U, function (t) {
      var s = Math.sin(t * 1.6);
      var flap = 0.16 + 0.38 * (0.5 + 0.5 * s);
      wingL.rotation.z = flap;
      wingR.rotation.z = -flap;
      wingL.rotation.y = 0.28 + 0.14 * s;
      wingR.rotation.y = -(0.28 + 0.14 * s);
      halo.position.y = haloY + Math.sin(t * 2.1) * hr * 0.07;
    });
  }
  function addGlasses(head, hr, k, lensCol, frameCol, opaque) {
    var gg = new T.Group(), w = hr * k.eyeW, y = hr * k.eyeY, z = hr * k.eyeZ;
    var fMat = mat('metal', frameCol || '#22242a');
    var lMat = opaque
      ? mat('glass', lensCol || '#14151a', { transparent: false, opacity: 1, depthWrite: true })
      : mat('glass', lensCol || '#dff2ff', { opacity: 0.45 });
    var rw = w * 0.44, rh = w * 0.28;
    [-1, 1].forEach(function (sd) {
      gg.add(mesh(new T.BoxGeometry(rw + hr * 0.05, rh + hr * 0.05, hr * 0.04), fMat, sd * w * 0.44, y, z));
      gg.add(mesh(new T.BoxGeometry(rw, rh, hr * 0.055), lMat, sd * w * 0.44, y, z + hr * 0.01));
    });
    gg.add(mesh(new T.BoxGeometry(w * 0.22, hr * 0.045, hr * 0.04), fMat, 0, y + hr * 0.03, z + hr * 0.01));
    head.add(gg);
    return gg;
  }
  function salesGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, mam = sp === 'dog' || sp === 'cat';
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var navy = mat('fabric', '#24344d', { side: T.DoubleSide });
    var red = mat('fabric', '#c92a2a', { side: T.DoubleSide });
    var gold = mat('metal', '#f2c230', { side: T.DoubleSide });
    addBodyWrap(U, sp, white, mam ? 0.14 : 0.16, mam ? 0.52 : 0.34, 1.05);
    addBodyWrap(U, sp, navy, mam ? -0.02 : 0.06, mam ? 0.28 : 0.16, 1.062);
    // Crisp white shirt collar around neck
    var col = mesh(new T.TorusGeometry(1, 0.14, 8, 28), white, 0, k.cy * hr, k.cz * hr, k.sx * hr, k.sy * hr, Math.min(k.sx, k.sy) * hr * 0.78);
    col.rotation.x = k.rx; head.add(col);
    // Red necktie + knot + golden tie clip
    var ty = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var tz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.06;
    var tie = new T.Group(); tie.position.set(0, ty, tz);
    tie.add(mesh(new T.BoxGeometry(hr * 0.16, hr * 0.12, hr * 0.08), red, 0, 0, 0));
    var blade = new T.ConeGeometry(hr * 0.12, hr * 0.44, 4); blade.rotateX(Math.PI);
    tie.add(mesh(blade, red, 0, -hr * 0.26, hr * 0.01, 1, 1, 0.35));
    tie.add(mesh(new T.BoxGeometry(hr * 0.14, hr * 0.03, hr * 0.09), gold, 0, -hr * 0.2, hr * 0.03));
    head.add(tie);
    // Employee ID badge on lanyard
    var badge = new T.Group(); badge.position.set(hr * 0.22, ty - hr * 0.18, tz + hr * 0.03);
    badge.rotation.z = -0.15;
    badge.add(mesh(new T.BoxGeometry(hr * 0.16, hr * 0.22, hr * 0.025), white, 0, 0, 0));
    badge.add(mesh(new T.BoxGeometry(hr * 0.16, hr * 0.06, hr * 0.03), '#2f7de1', 0, hr * 0.08, 0));
    head.add(badge);
    addGlasses(head, hr, k, '#e6f4ff', '#22262e', false);
    U.outfitTag = 'sales';
  }
  function sailorGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var navy = mat('fabric', '#1d3566', { side: T.DoubleSide });
    var red = mat('fabric', '#e03c3c', { side: T.DoubleSide });
    var gold = mat('metal', '#ffd34a', { side: T.DoubleSide });
    addBodyWrap(U, sp, white, mam ? 0.12 : 0.15, mam ? 0.5 : 0.32, 1.05);
    addBodyWrap(U, sp, navy, mam ? -0.1 : 0.02, mam ? 0.14 : 0.1, 1.065);
    addBodyWrap(U, sp, white, mam ? -0.1 : 0.02, mam ? 0.035 : 0.03, 1.072);
    // Navy sailor collar with white stripe
    var col = mesh(new T.TorusGeometry(1, 0.16, 8, 28), navy, 0, k.cy * hr, k.cz * hr, k.sx * hr * 1.03, k.sy * hr * 1.03, Math.min(k.sx, k.sy) * hr * 0.8);
    col.rotation.x = k.rx; head.add(col);
    var stp = mesh(new T.TorusGeometry(1, 0.045, 6, 28), white, 0, (k.cy - 0.03) * hr, (k.cz + 0.04) * hr, k.sx * hr * 1.06, k.sy * hr * 1.06, Math.min(k.sx, k.sy) * hr * 0.8);
    stp.rotation.x = k.rx; head.add(stp);
    // Red sailor ribbon bow at chest
    var by = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var bz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.06;
    var bow = new T.Group(); bow.position.set(0, by, bz);
    bow.add(mesh(sph(hr * 0.08), red, 0, 0, 0));
    [-1, 1].forEach(function (sd) {
      var wing = mesh(new T.ConeGeometry(hr * 0.12, hr * 0.24, 4), red, sd * hr * 0.14, 0, 0, 1, 1, 0.4);
      wing.rotation.z = sd * Math.PI / 2; bow.add(wing);
      var tail = mesh(new T.BoxGeometry(hr * 0.08, hr * 0.26, hr * 0.025), red, sd * hr * 0.08, -hr * 0.18, 0);
      tail.rotation.z = -sd * 0.28; bow.add(tail);
    });
    head.add(bow);
    // Sailor cap on head
    var cap = new T.Group(); cap.position.set(0, k.hat * hr, -hr * 0.04); cap.rotation.set(-0.15, 0, -0.1);
    cap.add(mesh(new T.CylinderGeometry(hr * 0.44 * hs, hr * 0.36 * hs, hr * 0.2 * hs, 18), white, 0, hr * 0.14 * hs, 0, 1, 1, 1, 0.04));
    cap.add(mesh(new T.CylinderGeometry(hr * 0.37 * hs, hr * 0.37 * hs, hr * 0.09 * hs, 18), navy, 0, hr * 0.04 * hs, 0));
    cap.add(mesh(sph(hr * 0.06 * hs), gold, 0, hr * 0.14 * hs, hr * 0.41 * hs));
    head.add(cap);
    U.outfitTag = 'sailor';
  }
  function rockerGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var leather = mat('keratin', '#1d1d24', { side: T.DoubleSide });
    var silver = mat('metal', '#d5dce6', { side: T.DoubleSide, emissive: 0x3a404a, emissiveIntensity: 0.35 });
    var red = mat('fabric', '#d62839', { side: T.DoubleSide });
    addBodyWrap(U, sp, leather, mam ? 0.1 : 0.15, mam ? 0.52 : 0.34, 1.055);
    addBodyWrap(U, sp, red, mam ? 0.1 : 0.15, mam ? 0.08 : 0.07, 1.068);
    // Studded punk collar
    var colG = new T.Group(); colG.position.set(0, k.cy * hr, k.cz * hr); colG.rotation.x = k.rx;
    colG.add(mesh(new T.TorusGeometry(1, 0.13, 8, 28), leather, 0, 0, 0, k.sx * hr, k.sy * hr, Math.min(k.sx, k.sy) * hr * 0.75));
    for (var si = 0; si < 7; si++) {
      var sa = si * Math.PI * 2 / 7;
      var stud = mesh(new T.ConeGeometry(hr * 0.065, hr * 0.15, 4), silver, Math.cos(sa) * k.sx * hr * 1.1, Math.sin(sa) * k.sy * hr * 1.1, 0);
      stud.rotation.z = sa - Math.PI / 2;
      colG.add(stud);
    }
    head.add(colG);
    // Dark rock sunglasses
    addGlasses(head, hr, k, '#111116', '#d62839', true);
    // Punk spiky mohawk crest
    var mk = new T.Group(); mk.position.set(0, k.hat * hr, -hr * 0.04);
    for (var mi = -2; mi <= 2; mi++) {
      var spk = mesh(new T.ConeGeometry(hr * 0.11 * hs, hr * (0.42 - Math.abs(mi) * 0.05) * hs, 5), mi % 2 === 0 ? red : '#1d1d24', 0, hr * 0.18 * hs, mi * hr * 0.15 * hs);
      spk.rotation.x = mi * 0.14;
      mk.add(spk);
    }
    head.add(mk);
    // Mini crimson electric guitar slung on back
    var gt = new T.Group();
    gt.position.set(0, U.th * k.wingY + 0.02, U.tl * k.wingZ);
    gt.rotation.set(Math.PI / 2 - 0.18, 0, 0.55);
    var gs = Math.max(0.24, Math.max(U.tw, U.th) * 0.95);
    gt.add(mesh(new T.BoxGeometry(gs * 0.55, gs * 0.65, gs * 0.1), red, 0, -gs * 0.2, 0, 1, 1, 1, 0.04));
    gt.add(mesh(new T.BoxGeometry(gs * 0.25, gs * 0.35, gs * 0.11), '#ffffff', gs * 0.08, -gs * 0.22, 0.01));
    gt.add(mesh(new T.BoxGeometry(gs * 0.12, gs * 0.85, gs * 0.07), '#222228', 0, gs * 0.45, 0));
    gt.add(mesh(new T.BoxGeometry(gs * 0.22, gs * 0.22, gs * 0.08), red, 0, gs * 0.92, 0));
    U.upper.add(gt);
    U.outfitTag = 'rocker';
  }
  function vetGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, mam = sp === 'dog' || sp === 'cat';
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var teal = mat('fabric', '#2a9d8f', { side: T.DoubleSide });
    var silver = mat('metal', '#cfd6e0', { side: T.DoubleSide });
    var red = mat('fabric', '#e63946', { side: T.DoubleSide });
    addBodyWrap(U, sp, white, mam ? 0.1 : 0.15, mam ? 0.54 : 0.34, 1.055);
    addBodyWrap(U, sp, teal, mam ? 0.32 : 0.28, mam ? 0.08 : 0.07, 1.066);
    if (mam) [-1, 1].forEach(function (sd) {
      U.upper.add(mesh(new T.BoxGeometry(0.02, U.th * 0.28, U.th * 0.09), red, sd * U.tw * 1.08, 0.02, U.tl * 0.1));
      U.upper.add(mesh(new T.BoxGeometry(0.02, U.th * 0.09, U.th * 0.28), red, sd * U.tw * 1.08, 0.02, U.tl * 0.1));
    });
    // Stethoscope draped around neck
    var st = mesh(new T.TorusGeometry(1, 0.1, 8, 28), teal, 0, k.cy * hr, k.cz * hr, k.sx * hr, k.sy * hr, Math.min(k.sx, k.sy) * hr * 0.78);
    st.rotation.x = k.rx; head.add(st);
    var sy = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var sz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.06;
    head.add(mesh(new T.CylinderGeometry(hr * 0.03, hr * 0.03, hr * 0.26, 8), teal, 0, sy - hr * 0.12, sz));
    var drum = mesh(new T.CylinderGeometry(hr * 0.12, hr * 0.12, hr * 0.05, 16), silver, 0, sy - hr * 0.28, sz + hr * 0.02);
    drum.rotation.x = Math.PI / 2; head.add(drum);
    // Cute vet medical cap with red cross on head
    var hs = k.hs, cap = new T.Group(); cap.position.set(0, k.hat * hr, -hr * 0.03);
    cap.add(mesh(new T.CylinderGeometry(hr * 0.38 * hs, hr * 0.4 * hs, hr * 0.18 * hs, 16), white, 0, hr * 0.09 * hs, 0, 1, 1, 0.85, 0.04));
    cap.add(mesh(new T.BoxGeometry(hr * 0.18 * hs, hr * 0.055 * hs, hr * 0.04 * hs), red, 0, hr * 0.11 * hs, hr * 0.34 * hs));
    cap.add(mesh(new T.BoxGeometry(hr * 0.055 * hs, hr * 0.18 * hs, hr * 0.04 * hs), red, 0, hr * 0.11 * hs, hr * 0.34 * hs));
    head.add(cap);
    U.outfitTag = 'vet';
  }
  function wizardGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var purple = mat('fabric', '#3a1f6d', { side: T.DoubleSide, emissive: 0x160830, emissiveIntensity: 0.35 });
    var gold = mat('metal', '#ffd34a', { side: T.DoubleSide, emissive: 0x886600, emissiveIntensity: 0.45 });
    addBodyWrap(U, sp, purple, mam ? 0.1 : 0.15, mam ? 0.54 : 0.34, 1.055);
    addBodyWrap(U, sp, gold, mam ? -0.15 : 0.0, mam ? 0.05 : 0.05, 1.068);
    addBodyWrap(U, sp, gold, mam ? 0.35 : 0.3, mam ? 0.05 : 0.05, 1.068);
    // Pointed wizard hat with wide brim and golden band
    var hat = new T.Group(); hat.position.set(0, k.hat * hr, -hr * 0.04); hat.rotation.set(-0.18, 0, 0.1);
    hat.add(mesh(new T.CylinderGeometry(hr * 0.68 * hs, hr * 0.72 * hs, hr * 0.05 * hs, 22), purple, 0, 0, 0, 1, 1, 1, 0.04));
    hat.add(mesh(new T.ConeGeometry(hr * 0.42 * hs, hr * 1.15 * hs, 16), purple, 0, hr * 0.58 * hs, 0, 1, 1, 1, 0.04));
    var band = mesh(new T.TorusGeometry(hr * 0.4 * hs, hr * 0.055 * hs, 8, 20), gold, 0, hr * 0.12 * hs, 0); band.rotation.x = Math.PI / 2; hat.add(band);
    hat.add(mesh(sparkleStarGeo(hr * 0.15 * hs), gold, 0, hr * 0.36 * hs, hr * 0.34 * hs));
    head.add(hat);
    addSparkles(U, 12, [0xc77dff, 0xffd740, 0x72efdd, 0xffffff], 1.42);
    U.outfitTag = 'wizard';
  }
  var vmBadgeTex = null;
  function makeVmTex() {
    if (vmBadgeTex) return vmBadgeTex;
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = 256; c.height = 192;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    // Cream varsity patch with royal-blue double border and bold "VM" lettering
    ctx.fillStyle = '#f8f0dc';
    ctx.fillRect(0, 0, 256, 192);
    ctx.strokeStyle = '#2456a8';
    ctx.lineWidth = 14;
    if (ctx.strokeRect) ctx.strokeRect(10, 10, 236, 172);
    ctx.strokeStyle = '#d9b56a';
    ctx.lineWidth = 4;
    if (ctx.strokeRect) ctx.strokeRect(22, 22, 212, 148);
    ctx.font = '900 112px Georgia,"Times New Roman",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (ctx.strokeText) {
      ctx.strokeStyle = '#15366e';
      ctx.lineWidth = 10;
      ctx.strokeText('VM', 128, 102);
    }
    ctx.fillStyle = '#2456a8';
    if (ctx.fillText) ctx.fillText('VM', 128, 102);
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    vmBadgeTex = tex;
    return tex;
  }
  function varsityGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var cream = mat('fabric', '#f7eed8', { side: T.DoubleSide });
    var blue = mat('fabric', '#2456a8', { side: T.DoubleSide });
    var navy = mat('fabric', '#193d7a', { side: T.DoubleSide });
    // Cream varsity jacket body + varsity blue ribbed collar/hem trim & stripe accents
    addBodyWrap(U, sp, cream, mam ? 0.1 : 0.14, mam ? 0.54 : 0.36, 1.055);
    addBodyWrap(U, sp, blue, mam ? 0.36 : 0.32, mam ? 0.08 : 0.075, 1.068);
    addBodyWrap(U, sp, blue, mam ? -0.16 : -0.04, mam ? 0.08 : 0.075, 1.068);
    addBodyWrap(U, sp, cream, mam ? 0.36 : 0.32, mam ? 0.025 : 0.025, 1.074);
    addBodyWrap(U, sp, cream, mam ? -0.16 : -0.04, mam ? 0.025 : 0.025, 1.074);

    // Varsity blue raglan sleeve/shoulder panels on both flanks
    if (U.upper) {
      [-1, 1].forEach(function (sd) {
        var sl = mesh(sph(1), blue, sd * U.tw * (mam ? 0.94 : 0.92), -U.th * 0.05, U.tl * (mam ? 0.2 : 0.15), U.tw * 0.22, U.th * 0.62, U.tl * (mam ? 0.36 : 0.28), 0.03);
        U.upper.add(sl);
      });
    }

    // "VM" varsity badges (back patch + side badges)
    var vmTex = makeVmTex();
    var badgeMat = vmTex
      ? new T.MeshBasicMaterial({ map: vmTex, side: T.DoubleSide })
      : mat('fabric', '#2456a8', { side: T.DoubleSide });
    var badges = [];
    if (U.upper) {
      var bW = Math.max(0.14, Math.min(U.tw, U.tl) * (mam ? 0.95 : 0.78));
      var bH = bW * 0.75;
      var backBadge = new T.Mesh(new T.PlaneGeometry(bW, bH), badgeMat);
      backBadge.position.set(0, U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.08), U.tl * (mam ? 0.06 : 0.02));
      backBadge.rotation.x = -Math.PI / 2;
      backBadge.userData = { text: 'VM' };
      U.upper.add(backBadge); badges.push(backBadge);
      [-1, 1].forEach(function (sd) {
        var sW = bW * 0.66, sH = sW * 0.75;
        var sb = new T.Mesh(new T.PlaneGeometry(sW, sH), badgeMat);
        sb.position.set(sd * U.tw * 1.09, U.th * (sp === 'turtle' ? 0.45 : 0.04), U.tl * (mam ? 0.08 : 0.06));
        sb.rotation.y = sd * Math.PI / 2;
        sb.userData = { text: 'VM' };
        U.upper.add(sb); badges.push(sb);
      });
    }

    // Continuous varsity blue neck cowl connecting jacket body smoothly to the hood
    var cowl = new T.Group();
    cowl.position.set(0, k.cy * hr, k.cz * hr);
    cowl.rotation.x = k.rx;
    cowl.add(mesh(new T.TorusGeometry(1, 0.19, 10, 28), blue, 0, 0, 0, k.sx * hr * 1.04, k.sy * hr * 1.04, Math.min(k.sx, k.sy) * hr * 0.92));
    cowl.add(mesh(new T.TorusGeometry(1, 0.085, 8, 28), cream, 0, 0, hr * 0.06, k.sx * hr * 1.09, k.sy * hr * 1.09, Math.min(k.sx, k.sy) * hr * 0.6));
    head.add(cowl);

    // Connected hoodie covering top, back & sides of head (leaving face/eyes clearly visible!)
    var hood = new T.Group();
    hood.position.set(0, hr * (sp === 'gecko' || sp === 'frog' ? 0.16 : 0.06), -hr * 0.06);
    var hoodR = hr * (sp === 'frog' ? 1.1 : 1.18) * Math.max(0.86, hs);
    // Outer varsity blue hood shell (covers crown, back, and sides; open at the front face)
    var outerShell = new T.Mesh(new T.SphereGeometry(hoodR, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), blue);
    outerShell.rotation.x = -1.05;
    outerShell.scale.set(1.04, 1.02, 1.08);
    hood.add(outerShell);
    // Warm cream inner lining peeking along front edge
    var innerShell = new T.Mesh(new T.SphereGeometry(hoodR * 0.955, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), cream);
    innerShell.rotation.x = -1.05;
    innerShell.scale.set(1.03, 1.01, 1.06);
    hood.add(innerShell);
    // Cream folded front rim framing the face opening
    var faceRim = mesh(new T.TorusGeometry(hoodR * 0.88, hr * 0.095, 8, 24), cream, 0, hr * 0.08, hr * 0.44, 1.0, 0.92, 0.72);
    faceRim.rotation.x = 0.24;
    hood.add(faceRim);
    // Back hood fabric drape bridging smoothly down toward jacket collar
    var drape = mesh(new T.CylinderGeometry(hoodR * 0.72, hoodR * 0.94, hr * 0.72, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5), blue, 0, -hr * 0.34, -hr * 0.26);
    drape.rotation.x = 0.38;
    hood.add(drape);
    // Subtle navy varsity center seam stripe along top of hood
    var seam = mesh(new T.TorusGeometry(hoodR * 1.01, hr * 0.032, 6, 18, Math.PI * 0.9), navy, 0, 0, 0);
    seam.rotation.y = Math.PI / 2; seam.rotation.z = 0.35;
    hood.add(seam);
    head.add(hood);

    // Dangling cream hoodie drawstrings with varsity blue aglet tips at chest
    var dy = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var dz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.08;
    [-1, 1].forEach(function (sd) {
      var st = mesh(new T.CylinderGeometry(hr * 0.026, hr * 0.024, hr * 0.34, 8), cream, sd * hr * 0.14, dy - hr * 0.14, dz);
      st.rotation.z = sd * 0.12; head.add(st);
      head.add(mesh(sph(hr * 0.042), blue, sd * hr * 0.16, dy - hr * 0.32, dz));
    });

    U.outfitTag = 'varsity';
    U.varsityHood = hood;
    U.varsityBadges = badges;
  }
  function policeGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var navy = mat('fabric', '#162b52', { side: T.DoubleSide });
    var darkBelt = mat('keratin', '#121620', { side: T.DoubleSide });
    var gold = mat('metal', '#ffd34a', { side: T.DoubleSide, emissive: 0x886600, emissiveIntensity: 0.45 });
    var silver = mat('metal', '#dce5f2', { side: T.DoubleSide, emissive: 0x3a4658, emissiveIntensity: 0.35 });
    var white = mat('fabric', '#f4f7fc', { side: T.DoubleSide });

    // Police uniform shirt + utility belt + reflective gold/silver trim
    addBodyWrap(U, sp, navy, mam ? 0.1 : 0.15, mam ? 0.56 : 0.36, 1.055);
    addBodyWrap(U, sp, darkBelt, mam ? -0.1 : 0.02, mam ? 0.11 : 0.08, 1.072);
    addBodyWrap(U, sp, gold, mam ? 0.34 : 0.30, mam ? 0.04 : 0.04, 1.068);

    // Shoulder epaulettes + golden police star shields on uniform sides
    var badges = [];
    if (U.upper) {
      [-1, 1].forEach(function (sd) {
        var ep = mesh(new T.BoxGeometry(U.tw * 0.22, U.th * 0.08, U.tl * (mam ? 0.30 : 0.22)), gold, sd * U.tw * 0.86, U.th * (sp === 'turtle' ? 0.85 : 0.56), U.tl * (mam ? 0.24 : 0.16));
        U.upper.add(ep);
        var bdg = new T.Mesh(sparkleStarGeo(Math.max(0.055, Math.min(U.tw, U.th) * 0.24)), gold);
        bdg.position.set(sd * U.tw * 1.09, U.th * (sp === 'turtle' ? 0.42 : 0.06), U.tl * (mam ? 0.18 : 0.12));
        bdg.rotation.y = sd * Math.PI / 2;
        U.upper.add(bdg); badges.push(bdg);
      });
      // Gold utility belt buckle on back/flanks
      U.upper.add(mesh(new T.BoxGeometry(U.tw * 0.32, U.th * 0.16, U.tl * 0.08), gold, 0, U.th * (sp === 'turtle' ? 1.18 : 1.05), U.tl * (mam ? -0.1 : 0.02)));
    }

    // Police collar + dark tie + golden police chest badge
    var col = mesh(new T.TorusGeometry(1, 0.15, 8, 28), navy, 0, k.cy * hr, k.cz * hr, k.sx * hr * 1.02, k.sy * hr * 1.02, Math.min(k.sx, k.sy) * hr * 0.8);
    col.rotation.x = k.rx; head.add(col);
    var colTrim = mesh(new T.TorusGeometry(1, 0.045, 6, 28), gold, 0, (k.cy - 0.02) * hr, (k.cz + 0.04) * hr, k.sx * hr * 1.06, k.sy * hr * 1.06, Math.min(k.sx, k.sy) * hr * 0.78);
    colTrim.rotation.x = k.rx; head.add(colTrim);
    var ty = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var tz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.07;
    var tie = new T.Group(); tie.position.set(0, ty, tz);
    tie.add(mesh(new T.BoxGeometry(hr * 0.28, hr * 0.16, hr * 0.05), white, 0, hr * 0.02, -hr * 0.01));
    var blade = new T.ConeGeometry(hr * 0.11, hr * 0.38, 4); blade.rotateX(Math.PI);
    tie.add(mesh(blade, darkBelt, 0, -hr * 0.22, hr * 0.015, 1, 1, 0.35));
    tie.add(mesh(new T.BoxGeometry(hr * 0.12, hr * 0.03, hr * 0.07), gold, 0, -hr * 0.16, hr * 0.03));
    var chestStar = new T.Mesh(sparkleStarGeo(hr * 0.14), gold);
    chestStar.position.set(hr * 0.22, -hr * 0.06, hr * 0.04);
    tie.add(chestStar); badges.push(chestStar);
    head.add(tie);

    // Police cap base + glowing rotating red/blue siren light on top of head
    var beacon = new T.Group();
    beacon.position.set(0, k.hat * hr, -hr * 0.03);
    // Mini police cap brim + crown base
    beacon.add(mesh(new T.CylinderGeometry(hr * 0.44 * hs, hr * 0.38 * hs, hr * 0.16 * hs, 18), navy, 0, hr * 0.09 * hs, 0, 1, 1, 1, 0.04));
    beacon.add(mesh(new T.CylinderGeometry(hr * 0.39 * hs, hr * 0.39 * hs, hr * 0.055 * hs, 18), gold, 0, hr * 0.03 * hs, 0));
    var visor = mesh(new T.CylinderGeometry(hr * 0.40 * hs, hr * 0.44 * hs, hr * 0.04 * hs, 14, 1, false, -Math.PI * 0.38, Math.PI * 0.76), darkBelt, 0, hr * 0.02 * hs, hr * 0.20 * hs, 1, 1, 0.9);
    visor.rotation.x = 0.22; beacon.add(visor);
    beacon.add(mesh(sparkleStarGeo(hr * 0.095 * hs), gold, 0, hr * 0.11 * hs, hr * 0.40 * hs));

    // Metallic siren pedestal atop cap
    var pedY = hr * 0.19 * hs;
    beacon.add(mesh(new T.CylinderGeometry(hr * 0.27 * hs, hr * 0.31 * hs, hr * 0.09 * hs, 16), darkBelt, 0, pedY, 0));
    var trimRing = mesh(new T.TorusGeometry(hr * 0.27 * hs, hr * 0.028 * hs, 6, 18), silver, 0, pedY + hr * 0.045 * hs, 0);
    trimRing.rotation.x = Math.PI / 2; beacon.add(trimRing);

    // Spinning red/blue siren rotor assembly
    var sirenSpin = new T.Group();
    sirenSpin.position.set(0, pedY + hr * 0.20 * hs, 0);
    beacon.add(sirenSpin);

    // Central chrome mirror baffle separating red (+x) & blue (-x) halves
    sirenSpin.add(mesh(new T.BoxGeometry(hr * 0.04 * hs, hr * 0.28 * hs, hr * 0.42 * hs), silver, 0, 0, 0));

    // Bright self-lit red & blue core bulbs + translucent outer glowing halos
    var redCoreMat = new T.MeshBasicMaterial({ color: 0xff1e38 });
    var blueCoreMat = new T.MeshBasicMaterial({ color: 0x1e80ff });
    var redHaloMat = new T.MeshBasicMaterial({ color: 0xff2a48, transparent: true, opacity: 0.46, depthWrite: false });
    var blueHaloMat = new T.MeshBasicMaterial({ color: 0x2690ff, transparent: true, opacity: 0.46, depthWrite: false });

    var rOff = hr * 0.125 * hs, bulbR = hr * 0.135 * hs;
    var redBulb = new T.Mesh(sph(bulbR), redCoreMat); redBulb.position.set(rOff, 0, 0); redBulb.scale.set(1.05, 1.15, 1.15); sirenSpin.add(redBulb);
    var blueBulb = new T.Mesh(sph(bulbR), blueCoreMat); blueBulb.position.set(-rOff, 0, 0); blueBulb.scale.set(1.05, 1.15, 1.15); sirenSpin.add(blueBulb);
    var redHalo = new T.Mesh(sph(bulbR * 1.72), redHaloMat); redHalo.position.set(rOff, 0, 0); sirenSpin.add(redHalo);
    var blueHalo = new T.Mesh(sph(bulbR * 1.72), blueHaloMat); blueHalo.position.set(-rOff, 0, 0); sirenSpin.add(blueHalo);

    // Translucent glass dome housing around siren
    var domeMat = new T.MeshBasicMaterial({ color: 0xeef6ff, transparent: true, opacity: 0.22, depthWrite: false, side: T.DoubleSide });
    var dome = new T.Mesh(new T.CylinderGeometry(hr * 0.24 * hs, hr * 0.27 * hs, hr * 0.30 * hs, 16), domeMat);
    sirenSpin.add(dome);
    var domeTop = new T.Mesh(sph(hr * 0.24 * hs), domeMat); domeTop.position.set(0, hr * 0.14 * hs, 0); domeTop.scale.set(1, 0.45, 1); sirenSpin.add(domeTop);

    // Sweeping volumetric red & blue light cones radiating outward
    var beamLen = hr * 1.25 * hs, beamR = hr * 0.36 * hs;
    var redBeamMat = new T.MeshBasicMaterial({ color: 0xff2244, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide });
    var blueBeamMat = new T.MeshBasicMaterial({ color: 0x1e88ff, transparent: true, opacity: 0.34, depthWrite: false, side: T.DoubleSide });
    var redBeam = new T.Mesh(new T.ConeGeometry(beamR, beamLen, 12, 1, true), redBeamMat);
    redBeam.rotation.z = Math.PI / 2; redBeam.position.set(rOff + beamLen * 0.5, 0, 0); sirenSpin.add(redBeam);
    var blueBeam = new T.Mesh(new T.ConeGeometry(beamR, beamLen, 12, 1, true), blueBeamMat);
    blueBeam.rotation.z = -Math.PI / 2; blueBeam.position.set(-(rOff + beamLen * 0.5), 0, 0); sirenSpin.add(blueBeam);

    // Real 3D PointLights orbiting inside sirenSpin to illuminate pet & surroundings
    var redLight = null, blueLight = null;
    if (T.PointLight) {
      redLight = new T.PointLight(0xff1e38, 1.6, 3.8);
      redLight.position.set(hr * 0.38 * hs, hr * 0.06 * hs, 0);
      sirenSpin.add(redLight);
      blueLight = new T.PointLight(0x1e80ff, 1.6, 3.8);
      blueLight.position.set(-hr * 0.38 * hs, hr * 0.06 * hs, 0);
      sirenSpin.add(blueLight);
    }

    head.add(beacon);
    addSparkles(U, 8, [0xff2442, 0x1e80ff, 0xffffff], 1.38);

    U.outfitTag = 'police';
    U.policeBadges = badges;
    U.policeSiren = {
      group: beacon, rotor: sirenSpin,
      redBulb: redBulb, blueBulb: blueBulb,
      redHalo: redHalo, blueHalo: blueHalo,
      redBeam: redBeam, blueBeam: blueBeam,
      redLight: redLight, blueLight: blueLight
    };
    addOutfitAnim(U, function (t) {
      sirenSpin.rotation.y = t * 6.5;
      var pR = 0.55 + 0.45 * Math.sin(t * 14);
      var pB = 0.55 + 0.45 * Math.sin(t * 14 + Math.PI);
      redHaloMat.opacity = 0.25 + 0.45 * pR;
      blueHaloMat.opacity = 0.25 + 0.45 * pB;
      redHalo.scale.setScalar(0.88 + 0.32 * pR);
      blueHalo.scale.setScalar(0.88 + 0.32 * pB);
      redBeamMat.opacity = 0.16 + 0.34 * pR;
      blueBeamMat.opacity = 0.16 + 0.34 * pB;
      if (redLight) redLight.intensity = 0.8 + 1.4 * pR;
      if (blueLight) blueLight.intensity = 0.8 + 1.4 * pB;
    });
  }
  var floralShirtTex = null;
  function makeFloralTex() {
    if (floralShirtTex) return floralShirtTex;
    if (!T || !T.CanvasTexture || typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas');
    if (!c || typeof c.getContext !== 'function') return null;
    c.width = 256; c.height = 256;
    var ctx = c.getContext('2d');
    if (!ctx) return null;
    // Bright tropical turquoise base for Hawaiian floral shirt
    ctx.fillStyle = '#18b6c9';
    ctx.fillRect(0, 0, 256, 256);
    if (ctx.beginPath && ctx.arc && ctx.fill) {
      // Tropical palm leaf accents
      var leaves = [[38, 46, 0.5], [148, 34, -0.4], [220, 108, 0.8], [76, 152, -0.6], [186, 198, 0.4], [28, 224, -0.3]];
      leaves.forEach(function (lf) {
        ctx.fillStyle = '#1f9e5a';
        for (var k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.arc(lf[0] + k * 14, lf[1] + k * 7 * Math.sin(lf[2]), 13, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      // Vibrant Hawaiian 5-petal hibiscus blossoms
      var flowers = [
        [44, 52, '#ff3e8a', '#ffe600', 18],
        [136, 44, '#ffe033', '#ff5722', 17],
        [214, 62, '#ff7043', '#fff59d', 16],
        [88, 128, '#ff4da6', '#fff176', 20],
        [194, 146, '#ffffff', '#ff3e8a', 17],
        [36, 196, '#ffca28', '#ff3e8a', 18],
        [132, 214, '#ff5c8a', '#ffe600', 19],
        [224, 220, '#ff8a65', '#fff176', 16]
      ];
      flowers.forEach(function (fl) {
        var cx = fl[0], cy = fl[1], col = fl[2], ctr = fl[3], r = fl[4];
        ctx.fillStyle = col;
        for (var p = 0; p < 5; p++) {
          var a = p * Math.PI * 2 / 5;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r * 0.62, cy + Math.sin(a) * r * 0.62, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ctr;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      // Minimal canvas fallback: colorful floral squares
      [['#ff3e8a', 24, 24], ['#ffe033', 110, 42], ['#ff7043', 190, 28], ['#35c46c', 64, 128], ['#ff4da6', 156, 148], ['#ffe033', 42, 204]].forEach(function (q) {
        ctx.fillStyle = q[0]; ctx.fillRect(q[1], q[2], 32, 32);
      });
    }
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.needsUpdate = true;
    floralShirtTex = tex;
    return tex;
  }
  function partyGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var fTex = makeFloralTex();
    var floralMat = fTex
      ? mat('fabric', '#ffffff', { map: fTex, side: T.DoubleSide })
      : mat('fabric', '#18b6c9', { side: T.DoubleSide });
    var coral = mat('fabric', '#ff4d8d', { side: T.DoubleSide });
    var sunny = mat('fabric', '#ffe033', { side: T.DoubleSide });
    var pantsMat = mat('fabric', '#234ea8', { side: T.DoubleSide });
    var trimCyan = mat('keratin', '#00e5ff', { side: T.DoubleSide, emissive: 0x006688, emissiveIntensity: 0.45 });
    var gold = mat('metal', '#ffd43b', { side: T.DoubleSide });

    // 1. Floral Hawaiian shirt on front/upper torso
    addBodyWrap(U, sp, floralMat, mam ? 0.22 : 0.24, mam ? 0.42 : 0.24, 1.058);
    // 3D floral blossom accents & short sleeves on upper flanks
    if (U.upper) {
      [-1, 1].forEach(function (sd) {
        var slv = mesh(sph(1), floralMat, sd * U.tw * (mam ? 0.94 : 0.90), -U.th * 0.04, U.tl * (mam ? 0.28 : 0.22), U.tw * 0.22, U.th * 0.56, U.tl * (mam ? 0.28 : 0.22), 0.03);
        U.upper.add(slv);
        var flDot = mesh(sph(Math.max(0.03, Math.min(U.tw, U.th) * 0.13)), sd > 0 ? coral : sunny, sd * U.tw * 1.09, U.th * 0.14, U.tl * (mam ? 0.22 : 0.20), 0.45, 1, 1);
        U.upper.add(flDot);
      });
    }
    // Open Hawaiian shirt collar + white buttons at chest
    var collar = mesh(new T.TorusGeometry(1, 0.15, 8, 28), coral, 0, k.cy * hr, k.cz * hr, k.sx * hr * 1.03, k.sy * hr * 1.03, Math.min(k.sx, k.sy) * hr * 0.78);
    collar.rotation.x = k.rx; head.add(collar);
    var cy = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var cz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.07;
    [0, -0.14, -0.28].forEach(function (dy) {
      head.add(mesh(sph(hr * 0.042), '#fffdf5', 0, cy + dy * hr, cz + hr * 0.02));
    });

    // 2. Party pants / beach shorts on rear torso + actual pant legs on pet legs
    var pantsParts = [];
    var hipWrap = addBodyWrap(U, sp, pantsMat, mam ? -0.22 : -0.05, mam ? 0.40 : 0.24, 1.064);
    if (hipWrap) pantsParts.push(hipWrap);
    var waistBelt = addBodyWrap(U, sp, gold, mam ? -0.01 : 0.09, mam ? 0.065 : 0.055, 1.076);
    if (waistBelt) pantsParts.push(waistBelt);
    var stripeWrap = addBodyWrap(U, sp, trimCyan, mam ? -0.40 : -0.16, mam ? 0.045 : 0.04, 1.074);
    if (stripeWrap) pantsParts.push(stripeWrap);

    if (U.legs && U.legs.length >= 2) {
      var legIdxs = sp === 'bird' ? [0, 1] : (U.legs.length >= 4 ? [2, 3] : []);
      var pLen = Math.max(0.06, (U.legLen || U.leg || 0.24) * (mam ? 0.56 : 0.52));
      var pRad = Math.max(0.038, (U.legR || 0.06) * 1.28);
      legIdxs.forEach(function (li) {
        var lg = U.legs[li];
        if (!lg || !lg.children || !lg.children.length) return;
        var sleeve = mesh(new T.CylinderGeometry(pRad * 1.12, pRad * 0.96, pLen, 14), pantsMat, 0, -pLen * 0.52, 0);
        var cuff = mesh(new T.CylinderGeometry(pRad * 1.02, pRad * 1.02, pLen * 0.18, 14), trimCyan, 0, -pLen * 0.98, 0);
        lg.add(sleeve); lg.add(cuff);
        pantsParts.push(sleeve, cuff);
      });
    }

    // 3. Party sunglasses (墨鏡) with neon hot-pink party frame + lens shine
    var glasses = addGlasses(head, hr, k, '#111118', '#ff2a85', true);
    var gw = hr * k.eyeW, gy = hr * k.eyeY, gz = hr * k.eyeZ;
    [-1, 1].forEach(function (sd) {
      var shine = mesh(new T.BoxGeometry(gw * 0.14, gw * 0.05, hr * 0.02), '#66f2ff', sd * gw * 0.44 - gw * 0.08, gy + gw * 0.05, gz + hr * 0.042);
      shine.rotation.z = 0.55;
      glasses.add(shine);
    });

    // 4. Colorful spinning glowing party disco light on top of head
    var PARTY_COLS = [0xff2a85, 0x00e5ff, 0xffe600, 0x39ff14, 0xb537ff, 0xff6b00];
    var disco = new T.Group();
    disco.position.set(0, k.hat * hr, -hr * 0.03);
    // Dark chrome disco pedestal + neon glowing ring
    disco.add(mesh(new T.CylinderGeometry(hr * 0.25 * hs, hr * 0.31 * hs, hr * 0.11 * hs, 16), '#1b1f2a', 0, hr * 0.055 * hs, 0));
    var baseNeon = mesh(new T.TorusGeometry(hr * 0.26 * hs, hr * 0.032 * hs, 6, 20), new T.MeshBasicMaterial({ color: 0x00e5ff }), 0, hr * 0.105 * hs, 0);
    baseNeon.rotation.x = Math.PI / 2; disco.add(baseNeon);

    // Rotating multi-color disco head
    var partySpin = new T.Group();
    partySpin.position.set(0, hr * 0.30 * hs, 0);
    disco.add(partySpin);

    var orbR = hr * 0.23 * hs;
    partySpin.add(mesh(sph(orbR), '#25293a', 0, 0, 0, 1, 1, 1, 0.03));

    // Translucent crystal dome over the disco orb
    var crystalMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.20, depthWrite: false, side: T.DoubleSide });
    partySpin.add(new T.Mesh(sph(orbR * 1.18), crystalMat));

    // 6 colorful glowing LED bulbs + 6 colorful volumetric sweeping light cones around 360 deg
    var bulbs = [], beams = [];
    var beamLen = hr * 1.28 * hs, beamR = hr * 0.26 * hs;
    for (var pi = 0; pi < PARTY_COLS.length; pi++) {
      var ang = pi * Math.PI * 2 / PARTY_COLS.length;
      var elev = (pi % 2 === 0 ? 0.12 : 0.38);
      var bx = Math.cos(ang) * orbR * 0.96, by = Math.sin(elev) * orbR * 0.85, bz = Math.sin(ang) * orbR * 0.96;
      var bMat = new T.MeshBasicMaterial({ color: PARTY_COLS[pi] });
      var bulb = new T.Mesh(sph(orbR * 0.32), bMat);
      bulb.position.set(bx, by, bz);
      partySpin.add(bulb);
      bulbs.push({ m: bulb, mat: bMat, phase: pi * 1.05 });

      // Volumetric rainbow light beam pointing outward along (cos(ang), elev, sin(ang))
      var beamPivot = new T.Group();
      beamPivot.rotation.y = -ang;
      beamPivot.rotation.z = elev;
      var bmMat = new T.MeshBasicMaterial({ color: PARTY_COLS[pi], transparent: true, opacity: 0.32, depthWrite: false, side: T.DoubleSide });
      var bm = new T.Mesh(new T.ConeGeometry(beamR, beamLen, 10, 1, true), bmMat);
      bm.rotation.z = Math.PI / 2;
      bm.position.set(orbR + beamLen * 0.5, 0, 0);
      beamPivot.add(bm);
      partySpin.add(beamPivot);
      beams.push({ m: bm, mat: bmMat, phase: pi * 1.05 });
    }
    // Top crown star bulb
    var topBulbMat = new T.MeshBasicMaterial({ color: 0xffe600 });
    var topBulb = new T.Mesh(sph(orbR * 0.34), topBulbMat);
    topBulb.position.set(0, orbR * 1.05, 0);
    partySpin.add(topBulb);

    // 2 Real colorful rotating PointLights (cycle through rainbow palette while orbiting)
    var partyLights = [];
    if (T.PointLight) {
      [-1, 1].forEach(function (sd, idx) {
        var pl = new T.PointLight(PARTY_COLS[idx * 3], 1.5, 3.8);
        pl.position.set(sd * hr * 0.38 * hs, hr * 0.08 * hs, 0);
        partySpin.add(pl);
        partyLights.push(pl);
      });
    }

    head.add(disco);
    addSparkles(U, 12, PARTY_COLS, 1.44);

    U.outfitTag = 'party';
    U.partyFloralTex = fTex;
    U.partyPants = pantsParts;
    U.partyGlasses = glasses;
    U.partyLight = {
      group: disco, rotor: partySpin,
      bulbs: bulbs, beams: beams, lights: partyLights,
      palette: PARTY_COLS, topBulb: topBulb
    };
    addOutfitAnim(U, function (t) {
      partySpin.rotation.y = t * 4.5;
      partySpin.rotation.z = Math.sin(t * 2.4) * 0.14;
      for (var j = 0; j < beams.length; j++) {
        var p = 0.5 + 0.5 * Math.sin(t * 7.5 + beams[j].phase);
        beams[j].mat.opacity = 0.16 + 0.32 * p;
        bulbs[j].m.scale.setScalar(0.85 + 0.35 * p);
      }
      var ci = Math.floor(t * 3.2) % PARTY_COLS.length;
      if (topBulbMat.color && typeof topBulbMat.color.set === 'function') topBulbMat.color.set(PARTY_COLS[ci]);
      for (var li = 0; li < partyLights.length; li++) {
        var pl = partyLights[li];
        var lcol = PARTY_COLS[(ci + li * 3) % PARTY_COLS.length];
        if (pl.color && typeof pl.color.set === 'function') pl.color.set(lcol);
        pl.intensity = 1.1 + 0.7 * (0.5 + 0.5 * Math.sin(t * 8 + li * Math.PI));
      }
    });
  }
  function addHoodShell(head, hr, k, sp, outerMat, innerMat, rimMat) {
    var hs = k.hs;
    var cowl = new T.Group();
    cowl.position.set(0, k.cy * hr, k.cz * hr);
    cowl.rotation.x = k.rx;
    cowl.add(mesh(new T.TorusGeometry(1, 0.2, 10, 28), outerMat, 0, 0, 0, k.sx * hr * 1.05, k.sy * hr * 1.05, Math.min(k.sx, k.sy) * hr * 0.94));
    head.add(cowl);

    var hood = new T.Group();
    hood.position.set(0, hr * (sp === 'gecko' || sp === 'frog' ? 0.16 : 0.06), -hr * 0.06);
    var hoodR = hr * (sp === 'frog' ? 1.1 : 1.18) * Math.max(0.86, hs);
    var outerShell = new T.Mesh(new T.SphereGeometry(hoodR, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), outerMat);
    outerShell.rotation.x = -1.05;
    outerShell.scale.set(1.05, 1.03, 1.08);
    hood.add(outerShell);
    var innerShell = new T.Mesh(new T.SphereGeometry(hoodR * 0.955, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.66), innerMat);
    innerShell.rotation.x = -1.05;
    innerShell.scale.set(1.03, 1.01, 1.06);
    hood.add(innerShell);
    var faceRim = mesh(new T.TorusGeometry(hoodR * 0.88, hr * 0.092, 8, 24), rimMat || outerMat, 0, hr * 0.08, hr * 0.44, 1.0, 0.92, 0.72);
    faceRim.rotation.x = 0.24;
    hood.add(faceRim);
    var drape = mesh(new T.CylinderGeometry(hoodR * 0.74, hoodR * 0.96, hr * 0.72, 16, 1, true, Math.PI * 0.25, Math.PI * 1.5), outerMat, 0, -hr * 0.34, -hr * 0.26);
    drape.rotation.x = 0.38;
    hood.add(drape);
    head.add(hood);
    return { hood: hood, hoodR: hoodR, cowl: cowl };
  }
  function dinoGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var green = mat('fabric', '#3ca84c', { side: T.DoubleSide });
    var darkGreen = mat('fabric', '#2a7d38', { side: T.DoubleSide });
    var lime = mat('fabric', '#a7e84b', { side: T.DoubleSide });
    var belly = mat('fabric', '#f3f1b8', { side: T.DoubleSide });
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });

    // Full green dinosaur onesie covering torso + yellow-cream belly strip
    addBodyWrap(U, sp, green, mam ? 0.04 : 0.12, mam ? 0.74 : 0.44, 1.06);
    if (U.upper) {
      U.upper.add(mesh(sph(1), belly, 0, -U.th * 0.36, U.tl * (mam ? 0.08 : 0.1), U.tw * 0.72, U.th * 0.72, U.tl * (mam ? 0.62 : 0.44)));
    }
    // Onesie green leg sleeves for all active legs
    if (U.legs && U.legs.length >= 2) {
      var legLen = Math.max(0.06, (U.legLen || U.leg || 0.24) * 0.56);
      var legRad = Math.max(0.036, (U.legR || 0.058) * 1.24);
      for (var li = 0; li < U.legs.length; li++) {
        var lg = U.legs[li];
        if (!lg || !lg.children || !lg.children.length) continue;
        lg.add(mesh(new T.CylinderGeometry(legRad * 1.08, legRad * 0.96, legLen, 12), green, 0, -legLen * 0.5, 0));
      }
    }

    // Back dorsal dinosaur spikes + plush spiked dino tail
    var spikes = [];
    var dinoTail = null;
    if (U.upper) {
      var backY = U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.04);
      var spSize = Math.max(0.055, Math.min(U.tw, U.th) * 0.32);
      [0.34, 0.10, -0.14, -0.38].forEach(function (zf, idx) {
        var spk = mesh(new T.ConeGeometry(spSize * (1 - idx * 0.08), spSize * 2.1, 4), idx % 2 === 0 ? lime : darkGreen, 0, backY + spSize * 0.7, U.tl * zf, 0.6, 1, 1.15);
        spk.rotation.x = -0.25;
        U.upper.add(spk); spikes.push(spk);
      });
      dinoTail = new T.Group();
      dinoTail.position.set(0, -U.th * 0.08, -U.tl * 0.96);
      var tLen = Math.max(0.28, U.tl * 0.92), tRad = Math.max(0.09, Math.min(U.tw, U.th) * 0.46);
      var tailCone = new T.ConeGeometry(tRad, tLen, 12); tailCone.rotateX(-Math.PI / 2);
      dinoTail.add(mesh(tailCone, green, 0, 0, -tLen * 0.45, 1, 0.95, 1, 0.04));
      [0.2, 0.5, 0.78].forEach(function (tf, idx) {
        var ts = mesh(new T.ConeGeometry(tRad * (0.42 - idx * 0.08), tRad * 0.95, 4), lime, 0, tRad * (0.72 - tf * 0.45), -tLen * tf, 0.5, 1, 1);
        dinoTail.add(ts); spikes.push(ts);
      });
      U.upper.add(dinoTail);
    }

    // Connected green dinosaur onesie hood covering head (open front face)
    var hd = addHoodShell(head, hr, k, sp, green, belly, green);
    var hood = hd.hood, hoodR = hd.hoodR;
    // Cute dinosaur eyes perched on top front of hood
    [-1, 1].forEach(function (sd) {
      var eye = mesh(sph(hr * 0.14 * hs), white, sd * hoodR * 0.38, hoodR * 0.78, hoodR * 0.55);
      eye.add(mesh(sph(hr * 0.072 * hs), '#181a1c', 0, 0.01 * hr, hr * 0.11 * hs));
      hood.add(eye);
    });
    // Row of cute white triangular dino teeth along upper front hood rim
    [-0.45, -0.15, 0.15, 0.45].forEach(function (tx) {
      var tooth = mesh(new T.ConeGeometry(hr * 0.075 * hs, hr * 0.15 * hs, 4), white, tx * hoodR * 0.85, hoodR * 0.62, hoodR * 0.68);
      tooth.rotation.x = Math.PI + 0.25;
      hood.add(tooth);
    });
    // 3 lime dorsal crest spikes running down top & back of dino hood
    [0.15, 0.68, 1.22].forEach(function (ang, idx) {
      var spk = mesh(new T.ConeGeometry(hr * 0.14 * hs, hr * (0.34 - idx * 0.03) * hs, 4), idx % 2 === 0 ? lime : darkGreen, 0, Math.cos(ang) * hoodR * 1.12, -Math.sin(ang) * hoodR * 1.05, 0.55, 1, 1.1);
      spk.rotation.x = -ang - 0.15;
      hood.add(spk); spikes.push(spk);
    });

    U.outfitTag = 'dino';
    U.dinoHood = hood;
    U.dinoSpikes = spikes;
    U.dinoTail = dinoTail;
  }
  function reindeerGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var brown = mat('fabric', '#8c562c', { side: T.DoubleSide });
    var antlerMat = mat('keratin', '#4f2d14', { side: T.DoubleSide });
    var cream = mat('fabric', '#f6e4c8', { side: T.DoubleSide });
    var red = mat('fabric', '#d92632', { side: T.DoubleSide });
    var gold = mat('metal', '#ffd34a', { side: T.DoubleSide, emissive: 0x886600, emissiveIntensity: 0.45 });

    // Full warm brown reindeer onesie + soft cream chest/belly + red holiday neck ribbon
    addBodyWrap(U, sp, brown, mam ? 0.04 : 0.12, mam ? 0.72 : 0.44, 1.06);
    if (U.upper) {
      U.upper.add(mesh(sph(1), cream, 0, -U.th * 0.34, U.tl * (mam ? 0.12 : 0.10), U.tw * 0.72, U.th * 0.72, U.tl * (mam ? 0.58 : 0.42)));
      // Cute fluffy reindeer tail puff
      U.upper.add(mesh(sph(Math.max(0.08, Math.min(U.tw, U.th) * 0.36)), cream, 0, U.th * 0.18, -U.tl * 0.98, 1, 1.1, 0.85));
    }
    if (U.legs && U.legs.length >= 2) {
      var legLen = Math.max(0.06, (U.legLen || U.leg || 0.24) * 0.55);
      var legRad = Math.max(0.036, (U.legR || 0.058) * 1.24);
      for (var li = 0; li < U.legs.length; li++) {
        var lg = U.legs[li];
        if (!lg || !lg.children || !lg.children.length) continue;
        lg.add(mesh(new T.CylinderGeometry(legRad * 1.08, legRad * 0.96, legLen, 12), brown, 0, -legLen * 0.5, 0));
      }
    }
    // Red festive collar + golden jingle bell
    var col = mesh(new T.TorusGeometry(1, 0.13, 8, 28), red, 0, k.cy * hr, k.cz * hr, k.sx * hr * 1.06, k.sy * hr * 1.06, Math.min(k.sx, k.sy) * hr * 0.78);
    col.rotation.x = k.rx; head.add(col);
    var by = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var bz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.08;
    head.add(mesh(sph(hr * 0.12), gold, 0, by, bz, 1, 1, 0.9, 0.04));

    // Connected reindeer onesie hood covering head (open front face)
    var hd = addHoodShell(head, hr, k, sp, brown, cream, cream);
    var hood = hd.hood, hoodR = hd.hoodR;
    // Cute reindeer ears + branched antlers on top of the hood
    var antlers = [];
    [-1, 1].forEach(function (sd) {
      var ear = new T.Group();
      ear.position.set(sd * hoodR * 0.82, hoodR * 0.55, hoodR * 0.05);
      ear.rotation.z = -sd * 0.85;
      ear.add(mesh(sph(hr * 0.22 * hs), brown, 0, hr * 0.12 * hs, 0, 0.55, 1.35, 0.45));
      ear.add(mesh(sph(hr * 0.13 * hs), cream, 0, hr * 0.12 * hs, hr * 0.06 * hs, 0.48, 1.15, 0.35));
      hood.add(ear);

      var ant = new T.Group();
      ant.position.set(sd * hoodR * 0.42, hoodR * 0.88, hoodR * 0.04);
      ant.rotation.z = -sd * 0.32;
      ant.rotation.x = -0.12;
      ant.add(mesh(new T.CylinderGeometry(hr * 0.045 * hs, hr * 0.068 * hs, hr * 0.88 * hs, 8), antlerMat, 0, hr * 0.44 * hs, 0));
      var tine1 = mesh(new T.CylinderGeometry(hr * 0.032 * hs, hr * 0.048 * hs, hr * 0.42 * hs, 8), antlerMat, sd * hr * 0.16 * hs, hr * 0.52 * hs, hr * 0.06 * hs);
      tine1.rotation.z = -sd * 0.72; ant.add(tine1);
      var tine2 = mesh(new T.CylinderGeometry(hr * 0.028 * hs, hr * 0.042 * hs, hr * 0.36 * hs, 8), antlerMat, -sd * hr * 0.12 * hs, hr * 0.68 * hs, -hr * 0.04 * hs);
      tine2.rotation.z = sd * 0.65; ant.add(tine2);
      hood.add(ant); antlers.push(ant);
    });

    // Bright glowing Rudolph red nose right on the front snout/face!
    var noseY, noseZ;
    if (mam) {
      var sn = (U.pr && U.pr.snout != null) ? U.pr.snout : 0.14;
      noseY = -hr * 0.10;
      noseZ = hr * (0.62 + 0.4 * (1 + sn * 4)) + hr * 0.04;
    } else {
      noseY = hr * (k.eyeY - 0.12);
      noseZ = hr * (k.eyeZ + 0.14);
    }
    var redNoseMat = mat('wet', '#ff1f2d', { emissive: 0xaa0814, emissiveIntensity: 0.6 });
    var noseGrp = new T.Group();
    noseGrp.position.set(0, noseY, noseZ);
    var noseBall = mesh(sph(hr * 0.19 * Math.max(0.85, hs)), redNoseMat, 0, 0, 0, 1.06, 0.96, 1.0);
    noseGrp.add(noseBall);
    noseGrp.add(mesh(sph(hr * 0.055 * Math.max(0.85, hs)), '#ffffff', -hr * 0.06, hr * 0.06, hr * 0.14));
    var noseGlowMat = new T.MeshBasicMaterial({ color: 0xff2a38, transparent: true, opacity: 0.36, depthWrite: false });
    var noseGlow = new T.Mesh(sph(hr * 0.30 * Math.max(0.85, hs)), noseGlowMat);
    noseGrp.add(noseGlow);
    var noseLight = null;
    if (T.PointLight) {
      noseLight = new T.PointLight(0xff2434, 0.85, 2.2);
      noseLight.position.set(0, 0, hr * 0.18);
      noseGrp.add(noseLight);
    }
    head.add(noseGrp);

    U.outfitTag = 'reindeer';
    U.reindeerHood = hood;
    U.reindeerAntlers = antlers;
    U.reindeerNose = noseGrp;
    addOutfitAnim(U, function (t) {
      var p = 0.55 + 0.45 * Math.sin(t * 4.2);
      noseGlowMat.opacity = 0.20 + 0.32 * p;
      noseGlow.scale.setScalar(0.92 + 0.22 * p);
      if (noseLight) noseLight.intensity = 0.55 + 0.65 * p;
    });
  }
  function chuckyGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs;
    var denim = mat('fabric', '#2456a6', { side: T.DoubleSide });
    var stripeBlue = mat('fabric', '#1e64c8', { side: T.DoubleSide });
    var stripeRed = mat('fabric', '#e03131', { side: T.DoubleSide });
    var stripeYellow = mat('fabric', '#ffd43b', { side: T.DoubleSide });
    var stripeGreen = mat('fabric', '#37b24d', { side: T.DoubleSide });
    var skin = mat('skin', '#f5cba7', { side: T.DoubleSide });
    var wigCol = mat('fur', '#e04b18', { side: T.DoubleSide });
    var wigDark = mat('fur', '#bf360c', { side: T.DoubleSide });
    var bladeMat = mat('metal', '#e4ecf5', { side: T.DoubleSide, emissive: 0x526072, emissiveIntensity: 0.35 });
    var handleMat = mat('keratin', '#1c1e24', { side: T.DoubleSide });

    // 1. Rainbow-striped Good Guys shirt + blue denim overalls on chest/body
    addBodyWrap(U, sp, denim, 0.08, 0.56, 1.06);
    addBodyWrap(U, sp, stripeBlue, 0.36, 0.075, 1.072);
    addBodyWrap(U, sp, stripeRed, 0.28, 0.06, 1.074);
    addBodyWrap(U, sp, stripeYellow, 0.21, 0.055, 1.074);
    addBodyWrap(U, sp, stripeGreen, 0.14, 0.055, 1.074);

    // Front chest denim overall bib + red overall buttons + Good Guys chest pocket
    var chestY = -U.th * 0.10, chestZ = U.tl * 0.88;
    var frontCostume = new T.Group();
    frontCostume.position.set(0, chestY, chestZ);
    var bibW = U.tw * 1.15, bibH = U.th * 1.12;
    frontCostume.add(mesh(new T.BoxGeometry(bibW, bibH, U.tl * 0.16), denim, 0, -bibH * 0.12, 0, 1, 1, 1, 0.04));
    frontCostume.add(mesh(new T.BoxGeometry(bibW * 0.62, bibH * 0.32, U.tl * 0.06), stripeRed, 0, -bibH * 0.10, U.tl * 0.09));
    [-1, 1].forEach(function (sd) {
      // Denim straps + big red buttons
      frontCostume.add(mesh(new T.BoxGeometry(bibW * 0.18, bibH * 0.45, U.tl * 0.14), denim, sd * bibW * 0.34, bibH * 0.46, -U.tl * 0.02));
      frontCostume.add(mesh(sph(Math.max(0.032, bibW * 0.11)), stripeRed, sd * bibW * 0.34, bibH * 0.34, U.tl * 0.09, 1, 1, 0.45));
    });
    U.upper.add(frontCostume);

    // 2. Dress the front legs (U.legs[0], U.legs[1]) in denim overall legs + red sneakers so Chucky walks in front!
    if (U.legs && U.legs.length >= 2) {
      var flLen = Math.max(0.10, (U.legLen || U.leg || 0.28) * 0.72);
      var flRad = Math.max(0.045, (U.legR || 0.065) * 1.38);
      [0, 1].forEach(function (li) {
        var lg = U.legs[li];
        if (!lg || !lg.children || !lg.children.length) return;
        lg.add(mesh(new T.CylinderGeometry(flRad * 1.08, flRad * 1.02, flLen, 14), denim, 0, -flLen * 0.48, 0));
        // Red Good Guys sneaker with white toe cap at front paw
        var shoeY = (U.pawY != null ? U.pawY : -flLen) + flRad * 0.15;
        lg.add(mesh(sph(flRad * 1.18), stripeRed, 0, shoeY, flRad * 0.42, 1.05, 0.72, 1.55, 0.04));
        lg.add(mesh(sph(flRad * 0.76), '#ffffff', 0, shoeY - flRad * 0.08, flRad * 1.52, 1.0, 0.65, 0.75));
      });
    }

    // 3. Stuffed striped plush Chucky arms reaching forward IN FRONT + shiny prop knife in right hand!
    var frontArms = new T.Group();
    frontArms.position.set(0, chestY + bibH * 0.22, chestZ + U.tl * 0.06);
    var armLen = Math.max(0.24, U.tw * 1.05), armR = Math.max(0.048, U.tw * 0.21);
    var leftArm = new T.Group(), rightArm = new T.Group();
    var armStripes = [stripeBlue, stripeRed, stripeYellow, stripeGreen];

    function fillArm(ag, sd) {
      ag.position.set(sd * bibW * 0.56, 0, 0);
      for (var si = 0; si < 4; si++) {
        var seg = mesh(new T.CylinderGeometry(armR, armR * 0.94, armLen * 0.26, 12), armStripes[si], 0, 0, armLen * (0.14 + si * 0.24));
        seg.rotation.x = Math.PI / 2;
        ag.add(seg);
      }
      // Plush peach hand at front tip
      ag.add(mesh(sph(armR * 1.15), skin, 0, 0, armLen * 1.06, 1.0, 0.92, 1.1, 0.04));
      frontArms.add(ag);
    }
    fillArm(leftArm, -1);
    fillArm(rightArm, 1);
    leftArm.rotation.y = 0.24; leftArm.rotation.x = 0.18;
    rightArm.rotation.y = -0.18; rightArm.rotation.x = -0.15;

    // Shiny prop knife held in front right hand!
    var knife = new T.Group();
    knife.position.set(0, armR * 0.35, armLen * 1.12);
    knife.rotation.set(0.35, -0.12, -0.18);
    var kS = Math.max(0.24, U.tw * 1.15);
    // Black handle + bolster guard
    knife.add(mesh(new T.BoxGeometry(kS * 0.14, kS * 0.42, kS * 0.18), handleMat, 0, -kS * 0.14, 0, 1, 1, 1, 0.03));
    knife.add(mesh(new T.BoxGeometry(kS * 0.18, kS * 0.06, kS * 0.26), '#9aa5b4', 0, kS * 0.08, kS * 0.02));
    // gleaming silver knife blade pointing forward & up
    knife.add(mesh(new T.BoxGeometry(kS * 0.045, kS * 0.82, kS * 0.22), bladeMat, 0, kS * 0.50, kS * 0.03));
    var tip = mesh(new T.ConeGeometry(kS * 0.11, kS * 0.36, 4), bladeMat, 0, kS * 1.06, kS * 0.01, 0.26, 1, 1);
    knife.add(tip);
    // Bright gleaming edge strip
    knife.add(mesh(new T.BoxGeometry(kS * 0.052, kS * 0.80, kS * 0.035), new T.MeshBasicMaterial({ color: 0xffffff }), 0, kS * 0.50, kS * 0.135));
    rightArm.add(knife);
    U.upper.add(frontArms);

    // 4. Iconic messy bright orange-red Chucky hair wig on top of head
    var wig = new T.Group();
    wig.position.set(0, hr * 0.12, -hr * 0.04);
    var wigCap = new T.Mesh(new T.SphereGeometry(hr * 1.09 * hs, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), wigCol);
    wigCap.rotation.x = -0.35;
    wig.add(wigCap);
    for (var wi = 0; wi < 11; wi++) {
      var wa = wi * Math.PI * 2 / 11;
      var tuft = mesh(new T.ConeGeometry(hr * 0.16 * hs, hr * (0.42 + (wi % 3) * 0.08) * hs, 5), wi % 2 === 0 ? wigCol : wigDark, Math.cos(wa) * hr * 0.62 * hs, hr * (0.76 + (wi % 2) * 0.08) * hs, Math.sin(wa) * hr * 0.55 * hs);
      tuft.rotation.z = -Math.cos(wa) * 0.65;
      tuft.rotation.x = Math.sin(wa) * 0.55;
      wig.add(tuft);
    }
    // Messy front orange bangs
    [-0.35, 0, 0.35].forEach(function (bx) {
      var bang = mesh(new T.ConeGeometry(hr * 0.14 * hs, hr * 0.34 * hs, 5), wigCol, bx * hr * hs, hr * 0.58 * hs, hr * 0.88 * hs);
      bang.rotation.x = 1.95;
      wig.add(bang);
    });
    head.add(wig);

    U.outfitTag = 'chucky';
    U.chuckyWig = wig;
    U.chuckyArms = frontArms;
    U.chuckyKnife = knife;
    addOutfitAnim(U, function (t) {
      // Comical walking/bobbing motion holding the knife out in front!
      var s = Math.sin(t * 6.5);
      rightArm.rotation.x = -0.22 + s * 0.34;
      leftArm.rotation.x = 0.16 - s * 0.22;
      knife.rotation.x = 0.30 + Math.sin(t * 6.5 + 0.4) * 0.25;
    });
  }
  function sushiGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var rice = mat('fabric', '#fbf7ee', { side: T.DoubleSide });
    var salmon = mat('wet', '#fa7a52', { side: T.DoubleSide });
    var fat = mat('fabric', '#ffe0cc', { side: T.DoubleSide });
    var nori = mat('fabric', '#1b241c', { side: T.DoubleSide });
    var wasabi = mat('fabric', '#8ec957', { side: T.DoubleSide });
    var ginger = mat('fabric', '#f6a6ba', { side: T.DoubleSide });
    addBodyWrap(U, sp, rice, mam ? 0.08 : 0.14, mam ? 0.58 : 0.36, 1.06);
    addBodyWrap(U, sp, nori, mam ? 0.08 : 0.14, mam ? 0.16 : 0.12, 1.08);
    if (U.upper) {
      var backY = U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.04);
      var fillet = new T.Group();
      fillet.position.set(0, backY, U.tl * (mam ? 0.06 : 0.02));
      var fw = Math.max(0.22, U.tw * 1.45), fh = Math.max(0.06, U.th * 0.34), fl = Math.max(0.32, U.tl * (mam ? 1.08 : 0.92));
      fillet.add(mesh(sph(1), salmon, 0, fh * 0.3, 0, fw * 0.56, fh * 0.62, fl * 0.58, 0.03));
      [-0.3, -0.1, 0.1, 0.3].forEach(function (zf) {
        var st = mesh(new T.BoxGeometry(fw * 0.96, fh * 0.24, fl * 0.06), fat, 0, fh * 0.72, fl * zf);
        st.rotation.y = 0.28; fillet.add(st);
      });
      fillet.add(mesh(new T.BoxGeometry(fw * 1.08, fh * 0.72, fl * 0.24), nori, 0, fh * 0.34, 0));
      U.upper.add(fillet);
    }
    var hat = new T.Group(); hat.position.set(0, k.hat * hr, -hr * 0.02);
    hat.add(mesh(sph(hr * 0.32 * hs), rice, 0, hr * 0.08 * hs, 0, 1.1, 0.55, 0.9, 0.04));
    hat.add(mesh(new T.ConeGeometry(hr * 0.16 * hs, hr * 0.28 * hs, 7), wasabi, -hr * 0.10 * hs, hr * 0.26 * hs, 0));
    hat.add(mesh(sph(hr * 0.13 * hs), ginger, hr * 0.15 * hs, hr * 0.18 * hs, hr * 0.06 * hs, 1.2, 0.45, 0.9));
    head.add(hat);
    U.outfitTag = 'sushi';
  }
  function bobaGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var tea = mat('fabric', '#e0b384', { side: T.DoubleSide });
    var cream = mat('fabric', '#f7ead4', { side: T.DoubleSide });
    var syrup = mat('wet', '#5c3318', { side: T.DoubleSide });
    var pearl = mat('wet', '#231712', { side: T.DoubleSide });
    var strawPink = mat('fabric', '#ff6b8b', { side: T.DoubleSide });
    var lidMat = mat('glass', 0xf6f8fc, { opacity: 0.72, side: T.DoubleSide });
    addBodyWrap(U, sp, tea, mam ? 0.08 : 0.14, mam ? 0.58 : 0.38, 1.06);
    addBodyWrap(U, sp, cream, mam ? 0.32 : 0.30, mam ? 0.10 : 0.08, 1.072);
    addBodyWrap(U, sp, syrup, mam ? -0.14 : -0.02, mam ? 0.09 : 0.07, 1.072);
    if (U.upper) {
      var pr = Math.max(0.032, Math.min(U.tw, U.th) * 0.16);
      for (var bi = 0; bi < 10; bi++) {
        var ba = bi * Math.PI * 2 / 10;
        U.upper.add(mesh(sph(pr), pearl, Math.cos(ba) * U.tw * 1.04, -U.th * 0.26 + (bi % 2) * pr * 0.8, U.tl * (mam ? -0.12 : 0.0) + Math.sin(ba) * U.tl * 0.18));
      }
    }
    var cupTop = new T.Group(); cupTop.position.set(0, k.hat * hr, -hr * 0.02);
    cupTop.add(mesh(new T.CylinderGeometry(hr * 0.46 * hs, hr * 0.42 * hs, hr * 0.10 * hs, 18), lidMat, 0, hr * 0.06 * hs, 0));
    var rim = mesh(new T.TorusGeometry(hr * 0.46 * hs, hr * 0.045 * hs, 8, 20), '#ffffff', 0, hr * 0.10 * hs, 0);
    rim.rotation.x = Math.PI / 2; cupTop.add(rim);
    var straw = new T.Group(); straw.position.set(hr * 0.12 * hs, hr * 0.10 * hs, 0); straw.rotation.z = -0.26;
    straw.add(mesh(new T.CylinderGeometry(hr * 0.095 * hs, hr * 0.095 * hs, hr * 0.72 * hs, 12), strawPink, 0, hr * 0.36 * hs, 0, 1, 1, 1, 0.04));
    [0.2, 0.42, 0.62].forEach(function (sy) {
      straw.add(mesh(new T.CylinderGeometry(hr * 0.102 * hs, hr * 0.102 * hs, hr * 0.06 * hs, 12), '#ffffff', 0, hr * sy * hs, 0));
    });
    cupTop.add(straw);
    head.add(cupTop);
    U.outfitTag = 'boba';
  }
  function hotdogGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var bun = mat('fabric', '#e3a154', { side: T.DoubleSide });
    var crumb = mat('fabric', '#f7ddb2', { side: T.DoubleSide });
    var sausage = mat('fabric', '#b8422a', { side: T.DoubleSide });
    var mustard = mat('wet', '#ffd426', { side: T.DoubleSide });
    var ketchup = mat('wet', '#e02d2d', { side: T.DoubleSide });
    addBodyWrap(U, sp, sausage, mam ? 0.08 : 0.14, mam ? 0.62 : 0.40, 1.055);
    if (U.upper) {
      [-1, 1].forEach(function (sd) {
        U.upper.add(mesh(sph(1), bun, sd * U.tw * 0.92, -U.th * 0.06, U.tl * (mam ? 0.08 : 0.10), U.tw * 0.36, U.th * 0.88, U.tl * (mam ? 0.66 : 0.54), 0.03));
        U.upper.add(mesh(sph(1), crumb, sd * U.tw * 0.82, U.th * 0.12, U.tl * (mam ? 0.08 : 0.10), U.tw * 0.24, U.th * 0.64, U.tl * (mam ? 0.58 : 0.46)));
      });
      var backY = U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.05);
      var rDot = Math.max(0.025, Math.min(U.tw, U.th) * 0.12);
      for (var mi = -3; mi <= 3; mi++) {
        U.upper.add(mesh(sph(rDot), mustard, Math.sin(mi * 1.4) * U.tw * 0.28, backY + rDot * 0.4, U.tl * (mam ? 0.08 : 0.10) + mi * U.tl * 0.11));
        if (mi % 2 === 0) U.upper.add(mesh(sph(rDot * 0.85), ketchup, -Math.sin(mi * 1.4) * U.tw * 0.22, backY + rDot * 0.35, U.tl * (mam ? 0.08 : 0.10) + mi * U.tl * 0.11));
      }
    }
    var cap = new T.Group(); cap.position.set(0, k.hat * hr, -hr * 0.02);
    cap.add(mesh(sph(hr * 0.38 * hs), bun, 0, hr * 0.12 * hs, 0, 1.15, 0.58, 1.0, 0.04));
    [[-0.16, 0.08], [0, 0.14], [0.16, 0.06], [-0.08, -0.10], [0.10, -0.10]].forEach(function (q) {
      cap.add(mesh(sph(hr * 0.036 * hs), '#fff8dc', q[0] * hr * hs, hr * 0.32 * hs, q[1] * hr * hs, 1.4, 0.6, 0.8));
    });
    head.add(cap);
    U.outfitTag = 'hotdog';
  }
  function cardboardGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var kraft = mat('fabric', '#c99762', { side: T.DoubleSide });
    var kraftDark = mat('fabric', '#a67846', { side: T.DoubleSide });
    var tape = mat('fabric', '#e8d5a8', { side: T.DoubleSide });
    var red = mat('fabric', '#e03131', { side: T.DoubleSide });
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    if (U.upper) {
      var bw = Math.max(0.32, U.tw * 2.18), bh = Math.max(0.26, U.th * 1.95), bl = Math.max(0.38, U.tl * (mam ? 1.18 : 1.05));
      var boxG = new T.Group(); boxG.position.set(0, 0, U.tl * (mam ? 0.06 : 0.04));
      [-1, 1].forEach(function (sd) {
        boxG.add(mesh(new T.BoxGeometry(0.035, bh, bl), kraft, sd * bw * 0.5, 0, 0, 1, 1, 1, 0.03));
        var flap = mesh(new T.BoxGeometry(bw * 0.42, 0.025, bl * 0.96), kraftDark, sd * (bw * 0.5 + bw * 0.16), bh * 0.56, 0);
        flap.rotation.z = -sd * 0.55; boxG.add(flap);
      });
      boxG.add(mesh(new T.BoxGeometry(bw, 0.035, bl), kraftDark, 0, -bh * 0.5, 0));
      boxG.add(mesh(new T.BoxGeometry(bw * 1.02, bh * 0.14, bl * 0.14), tape, 0, bh * 0.46, 0));
      boxG.add(mesh(new T.BoxGeometry(0.016, bh * 0.34, bl * 0.28), white, bw * 0.515, bh * 0.06, bl * 0.16));
      boxG.add(mesh(new T.BoxGeometry(0.02, bh * 0.24, bl * 0.20), red, bw * 0.52, bh * 0.06, bl * 0.16));
      boxG.add(mesh(new T.BoxGeometry(0.018, bh * 0.32, bl * 0.34), white, -bw * 0.515, bh * 0.08, -bl * 0.08));
      boxG.add(mesh(new T.BoxGeometry(0.022, bh * 0.06, bl * 0.24), '#26282e', -bw * 0.52, bh * 0.02, -bl * 0.08));
      U.upper.add(boxG);
    }
    var hat = new T.Group(); hat.position.set(0, k.hat * hr, -hr * 0.02);
    hat.add(mesh(new T.BoxGeometry(hr * 0.78 * hs, hr * 0.26 * hs, hr * 0.68 * hs), kraft, 0, hr * 0.13 * hs, 0, 1, 1, 1, 0.04));
    hat.add(mesh(new T.BoxGeometry(hr * 0.80 * hs, hr * 0.08 * hs, hr * 0.18 * hs), tape, 0, hr * 0.27 * hs, 0));
    head.add(hat);
    U.outfitTag = 'cardboard';
  }
  function ramenGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var bowl = mat('keratin', '#f4f1e6', { side: T.DoubleSide });
    var redRim = mat('fabric', '#c9332b', { side: T.DoubleSide });
    var gold = mat('metal', '#f2c230', { side: T.DoubleSide });
    var broth = mat('wet', '#e6b355', { side: T.DoubleSide });
    var noodle = mat('fabric', '#f7dc7e', { side: T.DoubleSide });
    var nori = mat('fabric', '#1c261d', { side: T.DoubleSide });
    addBodyWrap(U, sp, bowl, mam ? 0.06 : 0.12, mam ? 0.56 : 0.36, 1.07);
    addBodyWrap(U, sp, redRim, mam ? 0.32 : 0.28, mam ? 0.09 : 0.075, 1.085);
    addBodyWrap(U, sp, gold, mam ? 0.22 : 0.20, mam ? 0.04 : 0.035, 1.088);
    if (U.upper) {
      var backY = U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.04);
      var topG = new T.Group(); topG.position.set(0, backY, U.tl * (mam ? 0.06 : 0.04));
      var rr = Math.max(0.18, Math.min(U.tw, U.tl) * 0.78);
      topG.add(mesh(new T.CylinderGeometry(rr, rr * 0.86, 0.05, 18), broth, 0, 0.02, 0));
      for (var ni = 0; ni < 4; ni++) {
        var nr = mesh(new T.TorusGeometry(rr * (0.35 + ni * 0.12), 0.018, 5, 16, Math.PI * 1.3), noodle, 0, 0.05, 0);
        nr.rotation.set(Math.PI / 2, 0, ni * 1.1); topG.add(nr);
      }
      topG.add(mesh(sph(rr * 0.36), '#ffffff', -rr * 0.32, 0.06, rr * 0.12, 1.1, 0.45, 0.85));
      topG.add(mesh(sph(rr * 0.20), '#eb7d1c', -rr * 0.32, 0.085, rr * 0.12, 1, 0.55, 1));
      topG.add(mesh(new T.CylinderGeometry(rr * 0.26, rr * 0.26, 0.04, 14), '#ffffff', rr * 0.32, 0.065, -rr * 0.08));
      var swirl = mesh(new T.TorusGeometry(rr * 0.13, 0.016, 5, 14), '#ff6f9c', rr * 0.32, 0.088, -rr * 0.08);
      swirl.rotation.x = Math.PI / 2; topG.add(swirl);
      var noriSheet = mesh(new T.BoxGeometry(rr * 0.55, rr * 0.72, 0.018), nori, 0, rr * 0.32, -rr * 0.62);
      noriSheet.rotation.x = -0.22; topG.add(noriSheet);
      [-0.04, 0.04].forEach(function (cz) {
        var cs = mesh(new T.CylinderGeometry(0.012, 0.018, rr * 2.4, 6), '#b88248', 0, 0.10, rr * 0.34 + cz);
        cs.rotation.z = Math.PI / 2 + 0.08; topG.add(cs);
      });
      U.upper.add(topG);
    }
    var hat = new T.Group(); hat.position.set(0, k.hat * hr, -hr * 0.02);
    hat.add(mesh(new T.CylinderGeometry(hr * 0.30 * hs, hr * 0.30 * hs, hr * 0.07 * hs, 14), '#ffffff', 0, hr * 0.05 * hs, 0));
    var hsSwirl = mesh(new T.TorusGeometry(hr * 0.15 * hs, hr * 0.028 * hs, 6, 14), '#ff6f9c', 0, hr * 0.095 * hs, 0);
    hsSwirl.rotation.x = Math.PI / 2; hat.add(hsSwirl);
    [-1, 1].forEach(function (sd) {
      hat.add(mesh(new T.TorusGeometry(hr * 0.08 * hs, hr * 0.025 * hs, 5, 10), '#4caf50', sd * hr * 0.26 * hs, hr * 0.06 * hs, hr * 0.14 * hs).rotateX(Math.PI / 2));
    });
    head.add(hat);
    U.outfitTag = 'ramen';
  }
  function pineappleGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var gold = mat('fabric', '#f5b82e', { side: T.DoubleSide });
    var amber = mat('fabric', '#c97b18', { side: T.DoubleSide });
    var leafDark = mat('fabric', '#2d8a3e', { side: T.DoubleSide });
    var leafLight = mat('fabric', '#52b850', { side: T.DoubleSide });
    addBodyWrap(U, sp, gold, mam ? 0.08 : 0.14, mam ? 0.62 : 0.40, 1.065);
    addBodyWrap(U, sp, amber, mam ? 0.24 : 0.24, mam ? 0.045 : 0.04, 1.078);
    addBodyWrap(U, sp, amber, mam ? -0.08 : 0.04, mam ? 0.045 : 0.04, 1.078);
    if (U.upper) {
      var dotR = Math.max(0.026, Math.min(U.tw, U.th) * 0.13);
      for (var pi = 0; pi < 8; pi++) {
        var pa = pi * Math.PI * 2 / 8;
        U.upper.add(mesh(T.OctahedronGeometry ? new T.OctahedronGeometry(dotR) : sph(dotR), amber, Math.cos(pa) * U.tw * 1.06, Math.sin(pa) * U.th * 0.72, U.tl * (mam ? 0.08 : 0.12) + (pi % 2 ? 0.06 : -0.06)));
      }
    }
    var crown = new T.Group(); crown.position.set(0, k.hat * hr, -hr * 0.02);
    for (var li = 0; li < 7; li++) {
      var la = li * Math.PI * 2 / 7;
      var lf = mesh(new T.ConeGeometry(hr * 0.13 * hs, hr * 0.68 * hs, 5), li % 2 === 0 ? leafDark : leafLight, Math.cos(la) * hr * 0.18 * hs, hr * 0.26 * hs, Math.sin(la) * hr * 0.18 * hs, 0.7, 1, 1.1, 0.04);
      lf.rotation.z = -Math.cos(la) * 0.55; lf.rotation.x = Math.sin(la) * 0.55;
      crown.add(lf);
    }
    crown.add(mesh(new T.ConeGeometry(hr * 0.14 * hs, hr * 0.78 * hs, 5), leafLight, 0, hr * 0.36 * hs, 0, 0.8, 1, 0.8, 0.04));
    head.add(crown);
    U.outfitTag = 'pineapple';
  }
  function toastGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var crust = mat('fabric', '#c47c38', { side: T.DoubleSide });
    var crumb = mat('fabric', '#fae6bd', { side: T.DoubleSide });
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var yolk = mat('wet', '#ffae1a', { side: T.DoubleSide });
    var butter = mat('fabric', '#ffe066', { side: T.DoubleSide });
    addBodyWrap(U, sp, white, mam ? 0.08 : 0.14, mam ? 0.54 : 0.34, 1.055);
    if (U.upper) {
      var backY = U.th * (sp === 'turtle' ? 1.24 : sp === 'hedgehog' ? 1.12 : 1.04);
      var er = Math.max(0.16, Math.min(U.tw, U.tl) * 0.65);
      U.upper.add(mesh(sph(er), white, 0, backY, U.tl * (mam ? 0.08 : 0.04), 1.15, 0.22, 1.25));
      U.upper.add(mesh(sph(er * 0.48), yolk, 0, backY + er * 0.14, U.tl * (mam ? 0.08 : 0.04), 1, 0.55, 1, 0.03));
      U.upper.add(mesh(new T.BoxGeometry(er * 0.42, er * 0.16, er * 0.42), butter, er * 0.38, backY + er * 0.12, -U.tl * 0.16));
    }
    var frame = new T.Group(); frame.position.set(0, hr * 0.04, hr * 0.12);
    var fw = hr * 1.18 * Math.max(0.9, hs), ft = hr * 0.22;
    frame.add(mesh(new T.TorusGeometry(fw, ft * 0.72, 8, 20), crust, 0, 0, 0, 1.06, 1.12, 0.65));
    frame.add(mesh(new T.TorusGeometry(fw * 0.90, ft * 0.52, 8, 20), crumb, 0, 0, hr * 0.05, 1.04, 1.08, 0.55));
    [-1, 1].forEach(function (sd) {
      frame.add(mesh(sph(hr * 0.36 * hs), crust, sd * fw * 0.52, fw * 0.92, -hr * 0.02, 1.1, 0.85, 0.55));
      frame.add(mesh(sph(hr * 0.28 * hs), crumb, sd * fw * 0.52, fw * 0.88, hr * 0.04, 1.0, 0.8, 0.45));
    });
    head.add(frame);
    U.outfitTag = 'toast';
  }
  function chefGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var dark = mat('fabric', '#22242a', { side: T.DoubleSide });
    var red = mat('fabric', '#d9332b', { side: T.DoubleSide });
    var wood = mat('wood', '#b88248', { side: T.DoubleSide });
    addBodyWrap(U, sp, white, mam ? 0.10 : 0.15, mam ? 0.56 : 0.36, 1.06);
    addBodyWrap(U, sp, dark, mam ? 0.36 : 0.32, mam ? 0.05 : 0.045, 1.072);
    addBodyWrap(U, sp, dark, mam ? -0.16 : -0.02, mam ? 0.05 : 0.045, 1.072);
    if (U.upper) {
      var btR = Math.max(0.02, Math.min(U.tw, U.th) * 0.10);
      [-1, 1].forEach(function (sd) {
        [-0.04, 0.10, 0.24].forEach(function (zf) {
          U.upper.add(mesh(sph(btR), dark, sd * U.tw * 1.07, U.th * (sp === 'turtle' ? 0.42 : 0.08), U.tl * zf, 0.45, 1, 1));
        });
      });
      var spn = new T.Group(); spn.position.set(U.tw * 1.09, U.th * 0.12, U.tl * 0.04); spn.rotation.x = 0.4;
      spn.add(mesh(new T.CylinderGeometry(0.014, 0.014, U.tl * 0.55, 6), wood, 0, 0, 0));
      spn.add(mesh(sph(0.045), wood, 0, U.tl * 0.30, 0, 0.5, 1.25, 0.85));
      U.upper.add(spn);
    }
    var scarf = mesh(new T.TorusGeometry(1, 0.14, 8, 28), red, 0, k.cy * hr, k.cz * hr, k.sx * hr * 1.04, k.sy * hr * 1.04, Math.min(k.sx, k.sy) * hr * 0.8);
    scarf.rotation.x = k.rx; head.add(scarf);
    var ny = k.rx ? k.chestY * hr : (k.cy - k.sy) * hr - hr * 0.02;
    var nz = k.rx ? k.chestZ * hr : k.cz * hr + hr * 0.07;
    head.add(mesh(sph(hr * 0.11), red, 0, ny, nz));
    var toque = new T.Group(); toque.position.set(0, k.hat * hr, -hr * 0.03);
    toque.add(mesh(new T.CylinderGeometry(hr * 0.42 * hs, hr * 0.40 * hs, hr * 0.36 * hs, 18), white, 0, hr * 0.18 * hs, 0, 1, 1, 1, 0.04));
    toque.add(mesh(sph(hr * 0.46 * hs), white, 0, hr * 0.52 * hs, 0, 1.15, 0.78, 1.12, 0.04));
    for (var ci = 0; ci < 5; ci++) {
      var ca = ci * Math.PI * 2 / 5;
      toque.add(mesh(sph(hr * 0.24 * hs), white, Math.cos(ca) * hr * 0.28 * hs, hr * 0.56 * hs, Math.sin(ca) * hr * 0.28 * hs));
    }
    head.add(toque);
    U.outfitTag = 'chef';
  }
  function bananaGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var peel = mat('fabric', '#ffd93b', { side: T.DoubleSide });
    var inner = mat('fabric', '#fff5cc', { side: T.DoubleSide });
    var stem = mat('fabric', '#4a321c', { side: T.DoubleSide });
    addBodyWrap(U, sp, inner, mam ? 0.10 : 0.14, mam ? 0.54 : 0.34, 1.055);
    if (U.upper) {
      var plL = Math.max(0.24, U.tl * (mam ? 0.78 : 0.62)), plW = Math.max(0.10, U.tw * 0.58);
      [[-1, 0.25], [1, 0.25], [-0.55, -0.35], [0.55, -0.35]].forEach(function (q) {
        var flap = new T.Group();
        flap.position.set(q[0] * U.tw * 0.92, q[1] * U.th * 0.85, U.tl * (mam ? 0.08 : 0.10));
        flap.rotation.z = -q[0] * 0.72;
        flap.add(mesh(sph(1), peel, 0, -plL * 0.32, 0, plW * 0.5, plL * 0.45, plW * 0.24, 0.04));
        flap.add(mesh(sph(1), inner, -q[0] * plW * 0.12, -plL * 0.30, 0, plW * 0.38, plL * 0.38, plW * 0.18));
        U.upper.add(flap);
      });
    }
    var tip = new T.Group(); tip.position.set(0, k.hat * hr, -hr * 0.04); tip.rotation.x = -0.18;
    tip.add(mesh(new T.ConeGeometry(hr * 0.42 * hs, hr * 0.68 * hs, 12), peel, 0, hr * 0.32 * hs, 0, 1, 1, 0.95, 0.04));
    tip.add(mesh(new T.CylinderGeometry(hr * 0.075 * hs, hr * 0.095 * hs, hr * 0.22 * hs, 8), stem, 0, hr * 0.70 * hs, -hr * 0.02 * hs));
    head.add(tip);
    U.outfitTag = 'banana';
  }
  function cactusGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var green = mat('fabric', '#3f9a4c', { side: T.DoubleSide });
    var ridge = mat('fabric', '#2a7036', { side: T.DoubleSide });
    var spine = mat('fabric', '#f6ecd4', { side: T.DoubleSide });
    var flower = mat('fabric', '#ff5e9c', { side: T.DoubleSide });
    var center = mat('fabric', '#ffe047', { side: T.DoubleSide });
    addBodyWrap(U, sp, green, mam ? 0.08 : 0.14, mam ? 0.60 : 0.38, 1.06);
    addBodyWrap(U, sp, ridge, mam ? 0.24 : 0.24, mam ? 0.045 : 0.04, 1.072);
    addBodyWrap(U, sp, ridge, mam ? -0.08 : 0.04, mam ? 0.045 : 0.04, 1.072);
    if (U.upper) {
      var armR = Math.max(0.055, Math.min(U.tw, U.th) * 0.28);
      var armH = Math.max(0.18, U.th * 0.95);
      [-1, 1].forEach(function (sd) {
        var arm = new T.Group();
        arm.position.set(sd * U.tw * 1.02, U.th * (sp === 'turtle' ? 0.45 : 0.10), U.tl * (mam ? 0.10 : 0.08));
        var hSeg = mesh(new T.CylinderGeometry(armR * 0.88, armR * 0.95, armH * 0.55, 10), green, sd * armH * 0.24, 0, 0, 1, 1, 1, 0.04);
        hSeg.rotation.z = Math.PI / 2; arm.add(hSeg);
        arm.add(mesh(sph(armR * 0.94), green, sd * armH * 0.48, 0, 0));
        arm.add(mesh(new T.CylinderGeometry(armR * 0.84, armR * 0.90, armH * 0.85, 10), green, sd * armH * 0.48, armH * 0.42, 0, 1, 1, 1, 0.04));
        arm.add(mesh(sph(armR * 0.84), green, sd * armH * 0.48, armH * 0.84, 0));
        [0.25, 0.60].forEach(function (ay) {
          arm.add(mesh(sph(armR * 0.18), spine, sd * (armH * 0.48 + armR * 0.86), armH * ay, 0));
        });
        U.upper.add(arm);
      });
    }
    var fl = new T.Group(); fl.position.set(0, k.hat * hr, -hr * 0.02);
    fl.add(mesh(new T.CylinderGeometry(hr * 0.26 * hs, hr * 0.30 * hs, hr * 0.14 * hs, 10), green, 0, hr * 0.07 * hs, 0));
    for (var fi = 0; fi < 6; fi++) {
      var fa = fi * Math.PI * 2 / 6;
      var pt = mesh(sph(hr * 0.16 * hs), flower, Math.cos(fa) * hr * 0.20 * hs, hr * 0.20 * hs, Math.sin(fa) * hr * 0.20 * hs, 1.15, 0.52, 0.85, 0.03);
      pt.rotation.y = -fa; fl.add(pt);
    }
    fl.add(mesh(sph(hr * 0.12 * hs), center, 0, hr * 0.24 * hs, 0));
    head.add(fl);
    U.outfitTag = 'cactus';
  }
  /* ---- 10 套動態創意衣服 ---- */
  function ufoGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var silver = mat('metal', '#c5d4e2', { side: T.DoubleSide });
    var darkMet = mat('metal', '#5b6a7a', { side: T.DoubleSide });
    var suit = mat('fabric', '#233142', { side: T.DoubleSide });
    var neon = new T.MeshBasicMaterial({ color: 0x39ff9e, side: T.DoubleSide });
    var domeMat = new T.MeshBasicMaterial({ color: 0x7ef7ff, transparent: true, opacity: 0.62, side: T.DoubleSide });
    var beamMat = new T.MeshBasicMaterial({ color: 0x52ffad, transparent: true, opacity: 0.28, side: T.DoubleSide, depthWrite: false });
    addBodyWrap(U, sp, suit, mam ? 0.08 : 0.14, mam ? 0.46 : 0.34, 1.055);
    addBodyWrap(U, sp, neon, mam ? 0.24 : 0.24, mam ? 0.055 : 0.045, 1.068);
    var ufoGrp = new T.Group();
    var baseY = (k.hat + 0.88 * hs) * hr;
    ufoGrp.position.set(0, baseY, -hr * 0.04);
    var saucer = new T.Group();
    var r = hr * 0.86 * hs;
    saucer.add(mesh(new T.CylinderGeometry(r * 0.56, r, r * 0.22, 18), silver, 0, 0, 0, 1, 1, 1, 0.03));
    saucer.add(mesh(new T.CylinderGeometry(r, r * 0.62, r * 0.16, 18), darkMet, 0, -r * 0.16, 0, 1, 1, 1, 0.03));
    saucer.add(mesh(sph(r * 0.46), domeMat, 0, r * 0.14, 0, 1, 0.72, 1));
    var beacons = [];
    for (var bi = 0; bi < 6; bi++) {
      var ba = bi * Math.PI * 2 / 6;
      var bm = new T.MeshBasicMaterial({ color: bi % 2 === 0 ? 0x39ff9e : 0x56f0ff });
      var orb = new T.Mesh(sph(r * 0.10), bm);
      orb.position.set(Math.cos(ba) * r * 0.88, -r * 0.05, Math.sin(ba) * r * 0.88);
      saucer.add(orb);
      beacons.push({ m: orb, phase: bi * 1.05 });
    }
    ufoGrp.add(saucer);
    var beamH = hr * 1.05 * hs;
    var beam = new T.Mesh(new T.CylinderGeometry(r * 0.26, r * 0.86, beamH, 16, 1, true), beamMat);
    beam.position.set(0, -beamH * 0.52 - r * 0.12, 0);
    ufoGrp.add(beam);
    head.add(ufoGrp);
    addOutfitAnim(U, function (t) {
      saucer.rotation.y = t * 2.6;
      ufoGrp.position.y = baseY + Math.sin(t * 3.1) * hr * 0.09 * hs;
      ufoGrp.rotation.z = Math.sin(t * 1.9) * 0.12;
      var pulse = 0.5 + 0.5 * Math.sin(t * 4.4);
      beamMat.opacity = 0.16 + pulse * 0.24;
      beam.scale.set(0.92 + pulse * 0.16, 1, 0.92 + pulse * 0.16);
      for (var i = 0; i < beacons.length; i++) {
        var sc = 0.72 + 0.48 * Math.max(0, Math.sin(t * 6.0 + beacons[i].phase));
        beacons[i].m.scale.set(sc, sc, sc);
      }
    });
    U.outfitTag = 'ufo';
  }
  function jetpackGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, mam = sp === 'dog' || sp === 'cat';
    var red = mat('fabric', '#d93b2b', { side: T.DoubleSide });
    var metal = mat('metal', '#c7cfd9', { side: T.DoubleSide });
    var dark = mat('fabric', '#3b424d', { side: T.DoubleSide });
    var strap = mat('fabric', '#2c333d', { side: T.DoubleSide });
    addBodyWrap(U, sp, strap, mam ? 0.12 : 0.15, mam ? 0.24 : 0.22, 1.055);
    addGlasses(head, hr, k, '#4ad6ff', '#4b5563', false);
    var flames = [], sparks = [];
    var jp = new T.Group();
    if (U.upper) {
      var sc = Math.max(0.20, Math.min(U.tw, U.th) * 0.92);
      jp.position.set(0, U.th * (sp === 'turtle' ? 0.98 : 0.78), U.tl * (mam ? 0.02 : -0.04));
      jp.rotation.x = mam ? 0.32 : 0.18;
      jp.add(mesh(new T.BoxGeometry(sc * 1.15, sc * 0.42, sc * 0.34), dark, 0, 0, 0, 1, 1, 1, 0.03));
      [-1, 1].forEach(function (sd, idx) {
        var tx = sd * sc * 0.48;
        jp.add(mesh(new T.CylinderGeometry(sc * 0.24, sc * 0.26, sc * 1.05, 12), metal, tx, 0, 0, 1, 1, 1, 0.03));
        jp.add(mesh(new T.ConeGeometry(sc * 0.24, sc * 0.34, 12), red, tx, sc * 0.68, 0, 1, 1, 1, 0.03));
        jp.add(mesh(new T.CylinderGeometry(sc * 0.20, sc * 0.26, sc * 0.22, 10), dark, tx, -sc * 0.58, 0, 1, 1, 1, 0.03));
        var fOutMat = new T.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: 0.9, side: T.DoubleSide });
        var fInMat = new T.MeshBasicMaterial({ color: 0xffe852, transparent: true, opacity: 0.95, side: T.DoubleSide });
        var fOut = new T.Mesh(new T.ConeGeometry(sc * 0.22, sc * 0.85, 10), fOutMat);
        fOut.rotation.x = Math.PI; fOut.position.set(tx, -sc * 1.04, 0); jp.add(fOut);
        var fIn = new T.Mesh(new T.ConeGeometry(sc * 0.13, sc * 0.58, 8), fInMat);
        fIn.rotation.x = Math.PI; fIn.position.set(tx, -sc * 0.94, 0); jp.add(fIn);
        flames.push({ out: fOut, inn: fIn, phase: idx * 1.7, baseY: -sc * 1.04, inY: -sc * 0.94 });
        for (var si = 0; si < 3; si++) {
          var sm = new T.MeshBasicMaterial({ color: si % 2 === 0 ? 0xffd54f : 0xff5722, transparent: true, opacity: 0.88 });
          var spk = new T.Mesh(sph(sc * 0.075), sm);
          jp.add(spk);
          sparks.push({ m: spk, mat: sm, tx: tx, sc: sc, phase: (idx * 0.5 + si * 0.33) % 1, side: (si - 1) * 0.14 });
        }
      });
      U.upper.add(jp);
    }
    addOutfitAnim(U, function (t) {
      jp.position.x = Math.sin(t * 28) * 0.008;
      for (var i = 0; i < flames.length; i++) {
        var fl = flames[i];
        var k1 = 0.72 + 0.42 * Math.sin(t * 20 + fl.phase) + 0.18 * Math.sin(t * 33 + fl.phase);
        var k2 = 0.82 + 0.32 * Math.cos(t * 24 + fl.phase);
        fl.out.scale.set(0.88 + 0.18 * k2, Math.max(0.45, k1), 0.88 + 0.18 * k2);
        fl.inn.scale.set(0.85 + 0.2 * k2, Math.max(0.45, k1 * 1.05), 0.85 + 0.2 * k2);
      }
      for (var j = 0; j < sparks.length; j++) {
        var s = sparks[j], p = (t * 2.1 + s.phase) % 1;
        s.m.position.set(s.tx + Math.sin(t * 9 + j) * s.sc * 0.16 + s.side * s.sc, -s.sc * (0.72 + p * 1.35), Math.cos(t * 8 + j) * s.sc * 0.12);
        var rsc = Math.max(0.1, 1 - p * 0.85);
        s.m.scale.set(rsc, rsc, rsc);
        s.mat.opacity = 1 - p;
      }
    });
    U.outfitTag = 'jetpack';
  }
  function propellerGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var cols = ['#e84a5f', '#ffd166', '#3a86ff', '#4caf7a'];
    var scarfMat = mat('fabric', '#e84a5f', { side: T.DoubleSide });
    var brass = mat('metal', '#f4c430', { side: T.DoubleSide });
    var bladeMat = mat('fabric', '#ffe047', { side: T.DoubleSide });
    addBodyWrap(U, sp, scarfMat, mam ? 0.30 : 0.28, mam ? 0.16 : 0.14, 1.07);
    addGlasses(head, hr, k, '#a3e4ff', '#6b4c35', false);
    var cap = new T.Group();
    var capBaseY = k.hat * hr;
    cap.position.set(0, capBaseY, -hr * 0.04);
    var r = hr * 0.62 * hs;
    for (var qi = 0; qi < 4; qi++) {
      var panel = new T.Mesh(new T.SphereGeometry(r, 10, 8, qi * Math.PI / 2, Math.PI / 2, 0, Math.PI * 0.52), mat('fabric', cols[qi], { side: T.DoubleSide }));
      cap.add(panel);
    }
    cap.add(mesh(new T.CylinderGeometry(r * 0.08, r * 0.10, r * 0.52, 8), brass, 0, r * 1.12, 0));
    var rotor = new T.Group();
    rotor.position.set(0, r * 1.38, 0);
    rotor.add(mesh(sph(r * 0.14), scarfMat, 0, 0, 0));
    var b1 = mesh(new T.BoxGeometry(r * 1.95, r * 0.05, r * 0.24), bladeMat, 0, 0, 0, 1, 1, 1, 0.02);
    b1.rotation.x = 0.22; rotor.add(b1);
    var b2 = mesh(new T.BoxGeometry(r * 0.24, r * 0.05, r * 1.95), bladeMat, 0, 0, 0, 1, 1, 1, 0.02);
    b2.rotation.z = -0.22; rotor.add(b2);
    cap.add(rotor);
    head.add(cap);
    var scarfTail = null;
    if (U.upper) {
      scarfTail = new T.Group();
      scarfTail.position.set(U.tw * 0.45, U.th * 0.38, U.tl * (mam ? 0.20 : 0.12));
      scarfTail.add(mesh(new T.BoxGeometry(Math.max(0.08, U.tw * 0.34), Math.max(0.03, U.th * 0.12), Math.max(0.28, U.tl * 0.68)), scarfMat, 0, 0, -Math.max(0.14, U.tl * 0.32), 1, 1, 1, 0.02));
      U.upper.add(scarfTail);
    }
    addOutfitAnim(U, function (t) {
      rotor.rotation.y = t * 14.5;
      cap.position.y = capBaseY + Math.sin(t * 5.2) * hr * 0.025 * hs;
      if (scarfTail) {
        scarfTail.rotation.y = Math.sin(t * 6.8) * 0.36;
        scarfTail.rotation.x = 0.12 + Math.cos(t * 5.4) * 0.18;
      }
    });
    U.outfitTag = 'propeller';
  }
  function raincloudGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var coat = mat('fabric', '#ffd23f', { side: T.DoubleSide });
    var trim = mat('fabric', '#f4a21d', { side: T.DoubleSide });
    var cloudDark = mat('fabric', '#5b6c82', { side: T.DoubleSide });
    var cloudMid = mat('fabric', '#788ca4', { side: T.DoubleSide });
    addBodyWrap(U, sp, coat, mam ? 0.08 : 0.14, mam ? 0.56 : 0.38, 1.06);
    addBodyWrap(U, sp, trim, mam ? 0.34 : 0.28, mam ? 0.06 : 0.05, 1.072);
    var storm = new T.Group();
    var baseY = (k.hat + 1.05 * hs) * hr;
    storm.position.set(0, baseY, -hr * 0.04);
    var cs = hr * 0.34 * hs;
    var puffs = [
      [0, 0.12, 0, 1.25, cloudMid], [-1.0, -0.05, 0.15, 0.95, cloudDark], [1.0, -0.04, -0.1, 0.98, cloudDark],
      [-0.48, 0.36, -0.2, 0.92, cloudMid], [0.52, 0.34, 0.22, 0.88, cloudMid], [0, -0.12, 0.55, 0.82, cloudDark]
    ];
    puffs.forEach(function (pf) { storm.add(mesh(sph(cs * pf[3]), pf[4], pf[0] * cs, pf[1] * cs, pf[2] * cs)); });
    var drops = [];
    var dropGeo = new T.ConeGeometry(cs * 0.14, cs * 0.44, 6);
    for (var di = 0; di < 8; di++) {
      var dm = new T.MeshBasicMaterial({ color: 0x67d8ff, transparent: true, opacity: 0.85 });
      var dr = new T.Mesh(dropGeo, dm);
      var dx = ((di % 4) - 1.5) * cs * 0.72;
      var dz = (di < 4 ? 0.35 : -0.35) * cs;
      storm.add(dr);
      drops.push({ m: dr, mat: dm, x: dx, z: dz, phase: di * 0.135 });
    }
    var bolt = new T.Group();
    var boltMat = new T.MeshBasicMaterial({ color: 0xfff04d, side: T.DoubleSide });
    var b1 = new T.Mesh(new T.BoxGeometry(cs * 0.24, cs * 0.72, cs * 0.14), boltMat); b1.position.set(-cs * 0.08, -cs * 0.55, 0); b1.rotation.z = -0.32; bolt.add(b1);
    var b2 = new T.Mesh(new T.BoxGeometry(cs * 0.20, cs * 0.65, cs * 0.12), boltMat); b2.position.set(cs * 0.08, -cs * 1.05, 0); b2.rotation.z = 0.28; bolt.add(b2);
    var b3 = new T.Mesh(new T.ConeGeometry(cs * 0.14, cs * 0.48, 5), boltMat); b3.rotation.x = Math.PI; b3.position.set(0, -cs * 1.48, 0); bolt.add(b3);
    storm.add(bolt);
    head.add(storm);
    addOutfitAnim(U, function (t) {
      storm.position.y = baseY + Math.sin(t * 2.3) * cs * 0.22;
      storm.position.x = Math.cos(t * 1.5) * cs * 0.18;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i], p = (t * 1.45 + d.phase) % 1;
        d.m.position.set(d.x, -cs * (0.35 + p * 2.25), d.z);
        d.mat.opacity = p < 0.8 ? 0.85 : Math.max(0, (1 - p) * 4.2);
      }
      var flash = Math.sin(t * 2.7) > 0.78;
      var bs = flash ? (0.9 + 0.25 * Math.sin(t * 36)) : 0.001;
      bolt.scale.set(bs, bs, bs);
    });
    U.outfitTag = 'raincloud';
  }
  function planetGear(U, sp) {
    var mam = sp === 'dog' || sp === 'cat';
    var navy = mat('fabric', '#191f45', { side: T.DoubleSide });
    var gold = mat('metal', '#ffd452', { side: T.DoubleSide });
    addBodyWrap(U, sp, navy, mam ? 0.08 : 0.14, mam ? 0.56 : 0.38, 1.055);
    addBodyWrap(U, sp, gold, mam ? 0.26 : 0.24, mam ? 0.05 : 0.04, 1.068);
    var sys = new T.Group();
    var rad = Math.max(0.36, Math.max(U.tw, U.tl) * 1.28);
    if (U.upper) {
      sys.position.set(0, U.th * 0.42, U.tl * 0.06);
      sys.rotation.z = 0.26;
      sys.rotation.x = 0.18;
      var ringMat = new T.MeshBasicMaterial({ color: 0xf7d683, transparent: true, opacity: 0.72, side: T.DoubleSide });
      var ring1 = new T.Mesh(new T.TorusGeometry(rad, rad * 0.042, 8, 32), ringMat);
      ring1.rotation.x = Math.PI / 2; sys.add(ring1);
      var ring2 = new T.Mesh(new T.TorusGeometry(rad * 1.18, rad * 0.022, 8, 32), new T.MeshBasicMaterial({ color: 0x8be9fd, transparent: true, opacity: 0.52, side: T.DoubleSide }));
      ring2.rotation.x = Math.PI / 2; sys.add(ring2);
      U.upper.add(sys);
    }
    var planets = [];
    var specs = [
      { col: '#ff6f61', r: rad * 0.16, dist: rad * 1.02, spd: 1.5, ph: 0.2, yAmp: rad * 0.14 },
      { col: '#48cae4', r: rad * 0.19, dist: rad * 1.24, spd: -1.1, ph: 2.1, yAmp: rad * 0.18 },
      { col: '#ffd166', r: rad * 0.14, dist: rad * 0.84, spd: 2.2, ph: 4.0, yAmp: rad * 0.12 }
    ];
    specs.forEach(function (ps) {
      var pg = new T.Group();
      pg.add(mesh(sph(ps.r), mat('fabric', ps.col, { side: T.DoubleSide }), 0, 0, 0, 1, 1, 1, 0.03));
      if (ps.col === '#ffd166') {
        var mr = new T.Mesh(new T.TorusGeometry(ps.r * 1.6, ps.r * 0.18, 6, 18), new T.MeshBasicMaterial({ color: 0xffe8a3 }));
        mr.rotation.x = Math.PI * 0.42; pg.add(mr);
      }
      sys.add(pg);
      planets.push({ g: pg, dist: ps.dist, spd: ps.spd, ph: ps.ph, yAmp: ps.yAmp });
    });
    addSparkles(U, 8, [0xfff6a8, 0x8be9fd, 0xffb3ef, 0xffffff], 1.48);
    addOutfitAnim(U, function (t) {
      sys.rotation.y = t * 0.55;
      for (var i = 0; i < planets.length; i++) {
        var pl = planets[i], a = t * pl.spd + pl.ph;
        pl.g.position.set(Math.cos(a) * pl.dist, Math.sin(a * 1.5) * pl.yAmp, Math.sin(a) * pl.dist);
        pl.g.rotation.y = t * 2.0;
      }
    });
    U.outfitTag = 'planet';
  }
  function ghostGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var sheetMat = new T.MeshBasicMaterial({ color: 0xf7f9ff, transparent: true, opacity: 0.84, side: T.DoubleSide });
    var eyeMat = new T.MeshBasicMaterial({ color: 0x1b1d2b });
    addBodyWrap(U, sp, sheetMat, mam ? 0.08 : 0.14, mam ? 0.62 : 0.42, 1.09);
    var flaps = [];
    if (U.upper) {
      var nF = 6;
      for (var fi = 0; fi < nF; fi++) {
        var fa = fi * Math.PI * 2 / nF;
        var fg = new T.Group();
        fg.position.set(Math.cos(fa) * U.tw * 0.96, -U.th * 0.32, Math.sin(fa) * U.tl * 0.45 + U.tl * 0.08);
        var flap = new T.Mesh(new T.ConeGeometry(Math.max(0.055, U.tw * 0.24), Math.max(0.14, U.th * 0.52), 8), sheetMat);
        flap.rotation.x = Math.PI; flap.position.y = -Math.max(0.06, U.th * 0.22);
        fg.add(flap); U.upper.add(fg);
        flaps.push({ g: fg, ph: fi * 1.05 });
      }
    }
    var pump = new T.Group();
    var pBaseY = k.hat * hr;
    pump.position.set(0, pBaseY, -hr * 0.02);
    var pr = hr * 0.42 * hs;
    var org = mat('fabric', '#ff7a18', { side: T.DoubleSide });
    var stem = mat('fabric', '#388e3c', { side: T.DoubleSide });
    var glow = new T.MeshBasicMaterial({ color: 0xfff159 });
    for (var ri = 0; ri < 5; ri++) {
      var ra = ri * Math.PI * 2 / 5;
      pump.add(mesh(sph(pr * 0.72), org, Math.cos(ra) * pr * 0.26, pr * 0.65, Math.sin(ra) * pr * 0.26, 0.85, 0.92, 0.85, 0.03));
    }
    pump.add(mesh(new T.CylinderGeometry(pr * 0.12, pr * 0.16, pr * 0.42, 7), stem, 0, pr * 1.38, 0));
    pump.add(mesh(sph(pr * 0.14), glow, -pr * 0.28, pr * 0.72, pr * 0.78));
    pump.add(mesh(sph(pr * 0.14), glow, pr * 0.28, pr * 0.72, pr * 0.78));
    pump.add(mesh(new T.BoxGeometry(pr * 0.48, pr * 0.12, pr * 0.08), glow, 0, pr * 0.42, pr * 0.82));
    pump.add(mesh(sph(pr * 0.06), eyeMat, -pr * 0.28, pr * 0.72, pr * 0.88));
    pump.add(mesh(sph(pr * 0.06), eyeMat, pr * 0.28, pr * 0.72, pr * 0.88));
    head.add(pump);
    addOutfitAnim(U, function (t) {
      pump.position.y = pBaseY + Math.sin(t * 3.4) * hr * 0.06 * hs;
      pump.rotation.z = Math.sin(t * 2.2) * 0.12;
      sheetMat.opacity = 0.74 + 0.16 * Math.sin(t * 3.8);
      for (var i = 0; i < flaps.length; i++) {
        flaps[i].g.rotation.z = Math.sin(t * 4.5 + flaps[i].ph) * 0.28;
        flaps[i].g.rotation.x = Math.cos(t * 3.8 + flaps[i].ph) * 0.22;
      }
    });
    U.outfitTag = 'ghost';
  }
  function samuraiGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var crimson = mat('fabric', '#b81d24', { side: T.DoubleSide });
    var darkIron = mat('metal', '#2b2f38', { side: T.DoubleSide });
    var gold = mat('metal', '#f4c430', { side: T.DoubleSide });
    addBodyWrap(U, sp, crimson, mam ? 0.08 : 0.14, mam ? 0.56 : 0.38, 1.065);
    addBodyWrap(U, sp, gold, mam ? 0.24 : 0.24, mam ? 0.06 : 0.05, 1.078);
    addBodyWrap(U, sp, darkIron, mam ? -0.06 : 0.05, mam ? 0.08 : 0.06, 1.075);
    var kabuto = new T.Group();
    kabuto.position.set(0, k.hat * hr, -hr * 0.04);
    var kr = hr * 0.64 * hs;
    kabuto.add(mesh(new T.SphereGeometry(kr, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), darkIron, 0, 0, 0, 1.05, 0.92, 1.08, 0.03));
    kabuto.add(mesh(new T.CylinderGeometry(kr * 1.12, kr * 1.24, kr * 0.22, 14, 1, true), crimson, 0, -kr * 0.04, -kr * 0.06));
    var crest = new T.Mesh(new T.TorusGeometry(kr * 0.58, kr * 0.08, 6, 16, Math.PI * 1.15), gold);
    crest.position.set(0, kr * 0.85, kr * 0.45); crest.rotation.z = Math.PI * 0.92;
    kabuto.add(crest);
    head.add(kabuto);
    var flagCloth = null, flames = [];
    if (U.upper) {
      var sc = Math.max(0.22, Math.min(U.tw, U.th) * 0.95);
      var pole = new T.Group();
      pole.position.set(0, U.th * (sp === 'turtle' ? 0.95 : 0.72), U.tl * (mam ? -0.08 : -0.10));
      pole.add(mesh(new T.CylinderGeometry(sc * 0.05, sc * 0.06, sc * 2.4, 8), darkIron, 0, sc * 1.1, 0));
      pole.add(mesh(new T.CylinderGeometry(sc * 0.04, sc * 0.04, sc * 0.95, 8), darkIron, 0, sc * 2.2, -sc * 0.45, 1, 1, 1));
      pole.children[1].rotation.x = Math.PI / 2;
      flagCloth = new T.Group();
      flagCloth.position.set(0, sc * 2.18, 0);
      flagCloth.add(mesh(new T.BoxGeometry(sc * 0.05, sc * 1.25, sc * 0.88), crimson, 0, -sc * 0.62, -sc * 0.46, 1, 1, 1, 0.02));
      flagCloth.add(mesh(sph(sc * 0.22), gold, 0, -sc * 0.62, -sc * 0.46, 0.22, 1, 1));
      pole.add(flagCloth);
      U.upper.add(pole);
      for (var fi = 0; fi < 6; fi++) {
        var fa = fi * Math.PI * 2 / 6;
        var fMat = new T.MeshBasicMaterial({ color: fi % 2 === 0 ? 0xff5722 : 0xffca28, transparent: true, opacity: 0.88, side: T.DoubleSide });
        var fm = new T.Mesh(new T.ConeGeometry(sc * 0.16, sc * 0.56, 7), fMat);
        var fx = Math.cos(fa) * U.tw * 1.15, fz = Math.sin(fa) * U.tl * 0.65 + U.tl * 0.05;
        fm.position.set(fx, U.th * 0.12, fz);
        U.upper.add(fm);
        flames.push({ m: fm, mat: fMat, baseY: U.th * 0.12, ph: fi * 1.15 });
      }
    }
    addOutfitAnim(U, function (t) {
      if (flagCloth) {
        flagCloth.rotation.y = Math.sin(t * 5.2) * 0.28;
        flagCloth.rotation.z = Math.cos(t * 4.1) * 0.14;
      }
      for (var i = 0; i < flames.length; i++) {
        var fl = flames[i], v = 0.65 + 0.52 * Math.sin(t * 9.5 + fl.ph);
        fl.m.scale.set(0.85 + 0.2 * v, Math.max(0.4, v), 0.85 + 0.2 * v);
        fl.m.position.y = fl.baseY + Math.sin(t * 7.2 + fl.ph) * 0.05;
        fl.mat.opacity = 0.65 + 0.3 * Math.sin(t * 11 + fl.ph);
      }
    });
    U.outfitTag = 'samurai';
  }
  function bubblesuitGear(U, sp) {
    var mam = sp === 'dog' || sp === 'cat';
    var pink = mat('fabric', '#ff9ec4', { side: T.DoubleSide });
    var sky = mat('fabric', '#7bdff2', { side: T.DoubleSide });
    var tankMat = new T.MeshBasicMaterial({ color: 0xb8f3ff, transparent: true, opacity: 0.58, side: T.DoubleSide });
    addBodyWrap(U, sp, sky, mam ? 0.10 : 0.15, mam ? 0.38 : 0.28, 1.055);
    var wand = null, bubbles = [];
    var bCols = [0xffb3e6, 0x9bf6ff, 0xcaffbf, 0xfdffb6, 0xbdb2ff, 0xffd6a5];
    var sc = Math.max(0.20, Math.min(U.tw, U.th) * 0.90);
    if (U.upper) {
      var pack = new T.Group();
      pack.position.set(0, U.th * (sp === 'turtle' ? 0.96 : 0.78), U.tl * (mam ? 0.0 : -0.04));
      pack.add(mesh(new T.BoxGeometry(sc * 1.05, sc * 0.82, sc * 0.55), pink, 0, 0, 0, 1, 1, 1, 0.03));
      pack.add(mesh(new T.CylinderGeometry(sc * 0.24, sc * 0.24, sc * 0.72, 12), tankMat, -sc * 0.24, sc * 0.12, 0));
      wand = new T.Group();
      wand.position.set(sc * 0.22, sc * 0.58, 0);
      wand.add(mesh(new T.TorusGeometry(sc * 0.22, sc * 0.045, 8, 18), mat('fabric', '#ffe066', { side: T.DoubleSide }), 0, 0, 0));
      pack.add(wand);
      for (var bi = 0; bi < 8; bi++) {
        var bm = new T.MeshBasicMaterial({ color: bCols[bi % bCols.length], transparent: true, opacity: 0.65 });
        var bub = new T.Mesh(sph(sc * 0.18), bm);
        pack.add(bub);
        bubbles.push({ m: bub, mat: bm, phase: bi / 8, ang: bi * 1.25 });
      }
      U.upper.add(pack);
    }
    addOutfitAnim(U, function (t) {
      if (wand) wand.rotation.z = t * 4.5;
      for (var i = 0; i < bubbles.length; i++) {
        var b = bubbles[i], p = (t * 0.52 + b.phase) % 1;
        var rise = p * sc * 3.1;
        var sw = Math.sin(t * 2.8 + b.ang) * sc * (0.28 + p * 0.55);
        var swz = Math.cos(t * 2.3 + b.ang) * sc * (0.22 + p * 0.45);
        b.m.position.set(sc * 0.22 + sw, sc * 0.62 + rise, swz);
        var bs = 0.35 + p * 0.95;
        b.m.scale.set(bs, bs, bs);
        b.mat.opacity = p < 0.82 ? (0.45 + 0.25 * Math.sin(t * 6 + i)) : Math.max(0, (1 - p) * 3.5);
      }
    });
    U.outfitTag = 'bubblesuit';
  }
  function djGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var dark = mat('fabric', '#1e2030', { side: T.DoubleSide });
    var cyan = new T.MeshBasicMaterial({ color: 0x00f5ff });
    var mag = new T.MeshBasicMaterial({ color: 0xff2ec4 });
    addBodyWrap(U, sp, dark, mam ? 0.08 : 0.14, mam ? 0.52 : 0.36, 1.06);
    addBodyWrap(U, sp, cyan, mam ? 0.28 : 0.24, mam ? 0.045 : 0.04, 1.072);
    addGlasses(head, hr, k, '#ff2ec4', '#00f5ff', false);
    var hp = new T.Group();
    hp.position.set(0, k.hat * hr * 0.58, -hr * 0.02);
    var r = hr * 0.94 * hs;
    var band = new T.Mesh(new T.TorusGeometry(r, r * 0.09, 8, 22, Math.PI), dark);
    hp.add(band);
    var cups = [];
    [-1, 1].forEach(function (sd) {
      var cup = new T.Group();
      cup.position.set(sd * r, 0, 0);
      var cBody = mesh(new T.CylinderGeometry(r * 0.28, r * 0.28, r * 0.22, 14), dark, 0, 0, 0);
      cBody.rotation.z = Math.PI / 2; cup.add(cBody);
      var ring = new T.Mesh(new T.TorusGeometry(r * 0.24, r * 0.05, 6, 16), sd < 0 ? cyan : mag);
      ring.rotation.y = Math.PI / 2; ring.position.x = sd * r * 0.12; cup.add(ring);
      hp.add(cup); cups.push(ring);
    });
    head.add(hp);
    var eqBars = [];
    var eqCols = [0x00f5ff, 0x39ff14, 0xffe600, 0xff7b00, 0xff2ec4, 0xa259ff];
    if (U.upper) {
      var sc = Math.max(0.20, Math.min(U.tw, U.th) * 0.92);
      var rack = new T.Group();
      rack.position.set(0, U.th * (sp === 'turtle' ? 0.96 : 0.78), U.tl * (mam ? 0.0 : -0.05));
      rack.add(mesh(new T.BoxGeometry(sc * 1.48, sc * 0.24, sc * 0.36), dark, 0, 0, 0, 1, 1, 1, 0.03));
      for (var ei = 0; ei < 6; ei++) {
        var bx = (ei - 2.5) * sc * 0.22;
        var bm = new T.MeshBasicMaterial({ color: eqCols[ei] });
        var barH = sc * 0.92;
        var bar = new T.Mesh(new T.BoxGeometry(sc * 0.15, barH, sc * 0.15), bm);
        bar.position.set(bx, barH * 0.5 + sc * 0.12, 0);
        rack.add(bar);
        eqBars.push({ m: bar, h: barH, baseY: sc * 0.12, freq: 5.2 + ei * 1.35, ph: ei * 0.9 });
      }
      U.upper.add(rack);
    }
    addOutfitAnim(U, function (t) {
      var beat = 1 + 0.14 * Math.abs(Math.sin(t * 7.5));
      for (var c = 0; c < cups.length; c++) cups[c].scale.set(beat, beat, beat);
      for (var i = 0; i < eqBars.length; i++) {
        var eb = eqBars[i];
        var amp = 0.25 + 0.85 * Math.abs(Math.sin(t * eb.freq + eb.ph));
        eb.m.scale.y = amp;
        eb.m.position.y = eb.baseY + eb.h * amp * 0.5;
      }
    });
    U.outfitTag = 'dj';
  }
  function dragonGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var red = mat('fabric', '#d62828', { side: T.DoubleSide });
    var gold = mat('metal', '#f4c430', { side: T.DoubleSide });
    var white = mat('fabric', '#fff9ee', { side: T.DoubleSide });
    var lanternGlow = new T.MeshBasicMaterial({ color: 0xff3b2f });
    addBodyWrap(U, sp, red, mam ? 0.08 : 0.14, mam ? 0.56 : 0.38, 1.06);
    addBodyWrap(U, sp, gold, mam ? 0.30 : 0.26, mam ? 0.08 : 0.06, 1.074);
    var crest = new T.Group();
    crest.position.set(0, k.hat * hr, -hr * 0.02);
    var cr = hr * 0.56 * hs;
    crest.add(mesh(new T.CylinderGeometry(cr * 0.95, cr * 1.06, cr * 0.36, 14), red, 0, cr * 0.16, 0, 1, 1, 1, 0.03));
    crest.add(mesh(new T.TorusGeometry(cr * 0.98, cr * 0.11, 8, 18), white, 0, 0, 0));
    crest.children[1].rotation.x = Math.PI / 2;
    crest.add(mesh(new T.ConeGeometry(cr * 0.18, cr * 0.56, 8), gold, 0, cr * 0.62, cr * 0.28, 1, 1, 1, 0.03));
    var poms = [];
    [-1, 1].forEach(function (sd) {
      var pm = new T.Group();
      pm.position.set(sd * cr * 0.66, cr * 0.45, cr * 0.12);
      pm.add(mesh(new T.CylinderGeometry(cr * 0.04, cr * 0.04, cr * 0.36, 6), gold, 0, cr * 0.16, 0));
      pm.add(mesh(sph(cr * 0.22), sd < 0 ? gold : white, 0, cr * 0.38, 0, 1, 1, 1, 0.02));
      crest.add(pm); poms.push({ g: pm, sd: sd });
    });
    head.add(crest);
    var lanterns = [];
    if (U.upper) {
      var sc = Math.max(0.18, Math.min(U.tw, U.th) * 0.85);
      [-1, 1].forEach(function (sd) {
        var arm = new T.Group();
        arm.position.set(sd * U.tw * 1.02, U.th * (sp === 'turtle' ? 0.68 : 0.48), U.tl * 0.08);
        var rod = mesh(new T.CylinderGeometry(sc * 0.04, sc * 0.04, sc * 0.95, 6), gold, sd * sc * 0.42, sc * 0.32, 0);
        rod.rotation.z = -sd * 1.05; arm.add(rod);
        var lan = new T.Group();
        lan.position.set(sd * sc * 0.84, sc * 0.52, 0);
        lan.add(mesh(new T.CylinderGeometry(sc * 0.16, sc * 0.16, sc * 0.08, 10), gold, 0, -sc * 0.12, 0));
        lan.add(mesh(sph(sc * 0.28), lanternGlow, 0, -sc * 0.38, 0, 1.08, 0.88, 1.08));
        lan.add(mesh(new T.CylinderGeometry(sc * 0.14, sc * 0.14, sc * 0.08, 10), gold, 0, -sc * 0.64, 0));
        lan.add(mesh(new T.ConeGeometry(sc * 0.08, sc * 0.26, 6), gold, 0, -sc * 0.82, 0));
        arm.add(lan);
        U.upper.add(arm);
        lanterns.push({ g: lan, sd: sd });
      });
    }
    addSparkles(U, 6, [0xffd740, 0xff5252, 0xfff59d], 1.42);
    addOutfitAnim(U, function (t) {
      for (var i = 0; i < poms.length; i++) {
        poms[i].g.rotation.z = poms[i].sd * (0.22 + Math.sin(t * 6.4 + i) * 0.26);
        poms[i].g.rotation.x = Math.cos(t * 5.2 + i) * 0.20;
      }
      for (var j = 0; j < lanterns.length; j++) {
        lanterns[j].g.rotation.z = Math.sin(t * 3.3 + lanterns[j].sd * 0.9) * 0.32;
        lanterns[j].g.rotation.x = Math.cos(t * 2.6 + j) * 0.15;
      }
    });
    U.outfitTag = 'dragon';
  }
  function briefsGear(U, sp) {
    var mam = sp === 'dog' || sp === 'cat';
    var white = mat('fabric', '#ffffff', { side: T.DoubleSide });
    var band = mat('fabric', '#eef2f7', { side: T.DoubleSide });
    var trim = mat('fabric', '#dce3ee', { side: T.DoubleSide });
    // Pure-white briefs wrapping rear torso/pelvis
    addBodyWrap(U, sp, white, mam ? -0.18 : -0.02, mam ? 0.36 : 0.24, 1.065);
    // Elastic waistband at front edge of briefs
    addBodyWrap(U, sp, band, mam ? 0.0 : 0.1, mam ? 0.068 : 0.056, 1.08);
    addBodyWrap(U, sp, trim, mam ? 0.028 : 0.122, 0.018, 1.086);
    // Triangular briefs rear/underbelly V-contour & leg-opening trim
    if (U.upper) {
      var vW = U.tw * (mam ? 0.86 : 0.78);
      var vH = U.th * (mam ? 0.82 : 0.68);
      var vL = U.tl * (mam ? 0.34 : 0.26);
      var rearZ = -U.tl * (mam ? 0.28 : 0.14);
      var gusset = mesh(new T.ConeGeometry(vW * 0.68, vL * 1.15, 14), white, 0, -U.th * 0.64, rearZ, 1.0, 1.0, 0.62, 0.03);
      gusset.rotation.x = Math.PI / 2;
      U.upper.add(gusset);
      U.upper.add(mesh(sph(1), white, 0, -U.th * 0.28, rearZ - vL * 0.18, vW * 0.88, vH * 0.76, vL * 0.62, 0.03));
      [-1, 1].forEach(function (sd) {
        var legTrim = mesh(new T.TorusGeometry(vH * 0.44, Math.max(0.012, vW * 0.045), 8, 18), trim, sd * U.tw * 0.82, -U.th * 0.32, rearZ + vL * 0.06);
        legTrim.rotation.y = Math.PI / 2;
        legTrim.rotation.x = sd * 0.28;
        U.upper.add(legTrim);
      });
    }
    U.outfitTag = 'briefs';
  }
  function balletGear(U, sp) {
    var hr = U.hr, head = U.head, k = SP_OUTFIT[sp] || SP_OUTFIT.dog, hs = k.hs, mam = sp === 'dog' || sp === 'cat';
    var ivory = mat('fabric', '#fffaf2', { side: T.DoubleSide });
    var gold = mat('metal', '#e2b659', { side: T.DoubleSide });
    var goldBright = new T.MeshBasicMaterial({ color: 0xffe484 });
    var tullePink = new T.MeshBasicMaterial({ color: 0xffdfe9, transparent: true, opacity: 0.72, side: T.DoubleSide });
    var tulleWhite = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.82, side: T.DoubleSide });
    var gemWhite = new T.MeshBasicMaterial({ color: 0xffffff });
    var gemChamp = new T.MeshBasicMaterial({ color: 0xfff3c4 });
    var gems = [];

    // Fitted ivory satin bodice + gold baroque neckline & waistband embroidery
    addBodyWrap(U, sp, ivory, mam ? 0.08 : 0.14, mam ? 0.50 : 0.34, 1.055);
    addBodyWrap(U, sp, gold, mam ? 0.30 : 0.28, 0.045, 1.068);
    addBodyWrap(U, sp, gold, mam ? -0.14 : -0.02, 0.048, 1.074);

    // Wide multi-layered pancake tutu with scalloped tulle petals, baroque gold scrolls & sparkling gems
    var tutuG = null;
    var baseTutuRx = 0;
    if (U.upper) {
      tutuG = new T.Group();
      var rBase = Math.max(U.tw, U.th) * (mam ? 1.08 : 1.02);
      var tutuZ = mam ? -U.tl * 0.16 : -U.tl * 0.04;
      var tutuY = mam ? U.th * 0.04 : U.th * 0.12;
      tutuG.position.set(0, tutuY, tutuZ);
      baseTutuRx = mam ? (Math.PI / 2 - 0.16) : (Math.PI / 2 - 0.08);
      tutuG.rotation.x = baseTutuRx;

      // 3 stacked translucent pancake tutu platters (ivory base, blush-pink mid, crisp snow-white top)
      tutuG.add(mesh(new T.CylinderGeometry(rBase * 0.96, rBase * 2.08, rBase * 0.14, 24, 1, true), ivory, 0, -rBase * 0.05, 0));
      tutuG.add(mesh(new T.CylinderGeometry(rBase * 0.94, rBase * 2.28, rBase * 0.12, 24, 1, true), tullePink, 0, 0.0, 0));
      tutuG.add(mesh(new T.CylinderGeometry(rBase * 0.92, rBase * 2.38, rBase * 0.10, 24, 1, true), tulleWhite, 0, rBase * 0.045, 0));
      // Waist gold filigree ring
      var waistRing = mesh(new T.TorusGeometry(rBase * 0.98, rBase * 0.065, 8, 24), gold, 0, rBase * 0.08, 0);
      waistRing.rotation.x = Math.PI / 2;
      tutuG.add(waistRing);

      // 16 scalloped airy tulle edge puffs around pancake rim
      for (var p = 0; p < 16; p++) {
        var pa = (p / 16) * Math.PI * 2;
        var pr = rBase * 2.22;
        tutuG.add(mesh(sph(rBase * 0.24), p % 2 === 0 ? tulleWhite : tullePink, Math.cos(pa) * pr, rBase * 0.02, Math.sin(pa) * pr, 1.35, 0.34, 1.35));
      }

      // 12 radial baroque gold filigree scrolls & sparkling crystal diamonds
      for (var j = 0; j < 12; j++) {
        var ja = (j / 12) * Math.PI * 2;
        var midR = rBase * 1.56;
        var scr = mesh(new T.TorusGeometry(rBase * 0.22, rBase * 0.032, 6, 12, Math.PI * 1.35), gold, Math.cos(ja) * midR, rBase * 0.095, Math.sin(ja) * midR);
        scr.rotation.x = Math.PI / 2;
        scr.rotation.z = ja;
        tutuG.add(scr);
        var gem = new T.Mesh(new T.OctahedronGeometry(rBase * 0.095, 0), j % 2 === 0 ? gemWhite : gemChamp);
        gem.position.set(Math.cos(ja) * rBase * 1.82, rBase * 0.125, Math.sin(ja) * rBase * 1.82);
        tutuG.add(gem);
        gems.push({ m: gem, ph: j * 0.62 });
      }
      // Center chest gold V-filigree & diamond
      var chestGem = new T.Mesh(new T.OctahedronGeometry(rBase * 0.11, 0), gemWhite);
      chestGem.position.set(0, -U.th * 0.18, U.tl * (mam ? 0.52 : 0.42));
      U.upper.add(chestGem);
      gems.push({ m: chestGem, ph: 0.3 });
      U.upper.add(tutuG);
    }

    // Sparkling crystal & gold tiara on head
    var tiaraG = new T.Group();
    tiaraG.position.set(0, k.hat * hr, hr * 0.08);
    var tr = hr * 0.54 * hs;
    var arch = mesh(new T.TorusGeometry(tr, tr * 0.09, 8, 18, Math.PI * 1.15), gold, 0, 0, 0);
    arch.rotation.x = Math.PI / 2 + 0.22;
    arch.rotation.z = -Math.PI * 0.075;
    tiaraG.add(arch);
    [-2, -1, 0, 1, 2].forEach(function (idx) {
      var ang = idx * 0.36;
      var hSp = tr * (idx === 0 ? 0.62 : (Math.abs(idx) === 1 ? 0.44 : 0.30));
      var sx = Math.sin(ang) * tr * 0.96;
      var sz = Math.cos(ang) * tr * 0.92;
      tiaraG.add(mesh(new T.ConeGeometry(tr * 0.09, hSp, 6), goldBright, sx, hSp * 0.46, sz));
      var tip = new T.Mesh(new T.OctahedronGeometry(tr * (idx === 0 ? 0.15 : 0.105), 0), idx === 0 ? gemWhite : gemChamp);
      tip.position.set(sx, hSp + tr * 0.06, sz);
      tiaraG.add(tip);
      gems.push({ m: tip, ph: idx * 0.9 + 1.1 });
    });
    head.add(tiaraG);

    addSparkles(U, 10, [0xffffff, 0xfff3b0, 0xffcfe3, 0xffe07d], 1.52);
    addOutfitAnim(U, function (t) {
      if (tutuG) {
        tutuG.rotation.z = Math.sin(t * 3.4) * 0.07;
        tutuG.rotation.x = baseTutuRx + Math.cos(t * 2.8) * 0.045;
      }
      tiaraG.rotation.z = Math.sin(t * 2.6) * 0.035;
      for (var gi = 0; gi < gems.length; gi++) {
        var gg = gems[gi];
        var sc = 0.72 + 0.56 * Math.abs(Math.sin(t * 5.2 + gg.ph));
        gg.m.scale.setScalar(sc);
        gg.m.rotation.y = t * 2.6 + gg.ph;
      }
    });
    U.outfitTag = 'ballet';
  }
  function applyOutfit(U, sp, wear) {
    return withMatKind('fabric', function () { return applyOutfitInner(U, sp, wear); });
  }
  function applyOutfitInner(U, sp, wear) {
    if (!wear) return;
    var mam = sp === 'dog' || sp === 'cat';
    if (wear === 'xmas') {
      if (mam) addBodyWrap(U, sp, mat('fabric', '#d92d2d', { side: T.DoubleSide }), 0.1, 0.5, 1.05);
      xmasGear(U, mam ? 'dog' : sp);
    } else if (wear === 'gold') {
      goldGear(U, sp);
    } else if (wear === 'butterfly') {
      butterflyGear(U, sp);
    } else if (wear === 'angel') {
      angelGear(U, sp);
    } else if (wear === 'sales') {
      salesGear(U, sp);
    } else if (wear === 'sailor') {
      sailorGear(U, sp);
    } else if (wear === 'rocker') {
      rockerGear(U, sp);
    } else if (wear === 'vet') {
      vetGear(U, sp);
    } else if (wear === 'wizard') {
      wizardGear(U, sp);
    } else if (wear === 'varsity') {
      varsityGear(U, sp);
    } else if (wear === 'police') {
      policeGear(U, sp);
    } else if (wear === 'party') {
      partyGear(U, sp);
    } else if (wear === 'dino') {
      dinoGear(U, sp);
    } else if (wear === 'reindeer') {
      reindeerGear(U, sp);
    } else if (mam && wear === 'chucky') {
      chuckyGear(U, sp);
    } else if (wear === 'sushi') {
      sushiGear(U, sp);
    } else if (wear === 'boba') {
      bobaGear(U, sp);
    } else if (wear === 'hotdog') {
      hotdogGear(U, sp);
    } else if (wear === 'cardboard') {
      cardboardGear(U, sp);
    } else if (wear === 'ramen') {
      ramenGear(U, sp);
    } else if (wear === 'pineapple') {
      pineappleGear(U, sp);
    } else if (wear === 'toast') {
      toastGear(U, sp);
    } else if (wear === 'chef') {
      chefGear(U, sp);
    } else if (wear === 'banana') {
      bananaGear(U, sp);
    } else if (wear === 'cactus') {
      cactusGear(U, sp);
    } else if (wear === 'ufo') {
      ufoGear(U, sp);
    } else if (wear === 'jetpack') {
      jetpackGear(U, sp);
    } else if (wear === 'propeller') {
      propellerGear(U, sp);
    } else if (wear === 'raincloud') {
      raincloudGear(U, sp);
    } else if (wear === 'planet') {
      planetGear(U, sp);
    } else if (wear === 'ghost') {
      ghostGear(U, sp);
    } else if (wear === 'samurai') {
      samuraiGear(U, sp);
    } else if (wear === 'bubblesuit') {
      bubblesuitGear(U, sp);
    } else if (wear === 'dj') {
      djGear(U, sp);
    } else if (wear === 'dragon') {
      dragonGear(U, sp);
    } else if (wear === 'briefs') {
      briefsGear(U, sp);
    } else if (wear === 'ballet') {
      balletGear(U, sp);
    } else if (mam && (wear === 'normal' || wear === 'trend')) {
      var cols = { normal: '#4aa3df', trend: '#ff6fae' };
      addBodyWrap(U, sp, mat('fabric', cols[wear], { side: T.DoubleSide }), 0.1, 0.5, 1.05);
      if (wear === 'trend') addBodyWrap(U, sp, mat('fabric', '#fff27a', { side: T.DoubleSide }), 0.12, 0.12, 1.06);
    }
  }
  function xmasGear(U, sp) {
    var hr = U.hr, head = U.head, torso = U.torso;
    var red = mat('fabric', '#d92d2d', { side: T.DoubleSide }), green = mat('fabric', '#1e824c', { side: T.DoubleSide });
    var gold = mat('metal', '#ffd34a', { side: T.DoubleSide, emissive: 0x886600, emissiveIntensity: 0.45 });
    function starMesh(r) {
      var sg = new T.Group(), sh = new T.Shape(), i, a, rad;
      for (i = 0; i < 10; i++) {
        a = i * Math.PI / 5 + Math.PI / 2; rad = i % 2 === 0 ? r : r * 0.44;
        if (i === 0) sh.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else sh.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      sh.closePath();
      sg.add(new T.Mesh(new T.ShapeGeometry(sh), gold));
      var lp = new T.Mesh(new T.TorusGeometry(r * 0.22, r * 0.06, 6, 12), gold);
      lp.position.y = r * 1.05; sg.add(lp);
      return sg;
    }
    var CF = {
      dog: { hat: 0.8, hs: 1, cy: -0.5, cz: -0.22, sx: 0.93, sy: 0.93, rx: 1.15, by: -0.9, bz: 0.28 },
      bird: { hat: 0.82, hs: 0.9, cy: -0.55, cz: -0.12, sx: 0.85, sy: 0.85, rx: 1.15, by: -0.9, bz: 0.28 },
      turtle: { hat: 0.62, hs: 0.9, cy: -0.2, cz: -0.8, sx: 0.7, sy: 0.62, rx: 0 },
      hedgehog: { hat: 0.68, hs: 0.85, cy: -0.15, cz: -0.62, sx: 0.88, sy: 0.75, rx: 0.2, by: -0.78, bz: -0.42 },
      ferret: { hat: 0.72, hs: 0.88, cy: -0.42, cz: -0.35, sx: 0.88, sy: 0.82, rx: 0.85, by: -0.82, bz: -0.12 },
      rodent: { hat: 0.72, hs: 0.88, cy: -0.2, cz: -0.58, sx: 0.9, sy: 0.78, rx: 0.3, by: -0.78, bz: -0.35 },
      gecko: { hat: 0.42, hs: 0.85, cy: -0.05, cz: -0.8, sx: 0.8, sy: 0.5, rx: 0 },
      iguana: { hat: 0.56, hs: 0.88, cy: -0.25, cz: -0.58, sx: 0.84, sy: 0.68, rx: 0.45, by: -0.68, bz: -0.45 },
      frog: { hat: 0.42, hs: 0.75, cy: -0.05, cz: -0.7, sx: 0.85, sy: 0.46, rx: 0 },
      fish: { hat: 0.88, hs: 0.8, cy: 0, cz: -0.65, sx: 0.6, sy: 0.85, rx: 0 }
    };
    var k = CF[sp] || CF.dog, hs = k.hs;
    var col = mesh(new T.TorusGeometry(1, 0.13, 8, 28), '#d92d2d', 0, k.cy * hr, k.cz * hr, k.sx * hr, k.sy * hr, Math.min(k.sx, k.sy) * hr * 0.75);
    col.rotation.x = k.rx; head.add(col);
    var colG = mesh(new T.TorusGeometry(1, 0.08, 8, 28), green, 0, (k.cy - 0.06) * hr, (k.cz + 0.06) * hr, k.sx * hr * 1.03, k.sy * hr * 1.03, Math.min(k.sx, k.sy) * hr * 0.75);
    colG.rotation.x = k.rx; head.add(colG);
    var bx = k.rx ? k.by * hr : (k.cy - k.sy) * hr - hr * 0.04, bz = k.rx ? k.bz * hr : k.cz * hr;
    var bell = mesh(sph(hr * 0.12), '#f2c230', 0, bx, bz, 1, 1, 0.9, 0.05);
    bell.add(mesh(sph(hr * 0.03), '#6b4a10', 0, -hr * 0.06, hr * 0.1));
    head.add(bell);
    var cStar = starMesh(hr * 0.16);
    cStar.position.set(0, bx - hr * 0.15, bz + hr * 0.08);
    head.add(cStar);
    var hat = new T.Group(); hat.position.set(0, k.hat * hr, -hr * 0.05); hat.rotation.set(-0.2, 0, 0.15);
    hat.add(mesh(new T.ConeGeometry(hr * 0.4 * hs, hr * 0.95 * hs, 16), red, 0, hr * 0.47 * hs, 0, 1, 1, 1, 0.05));
    var brim = mesh(new T.TorusGeometry(hr * 0.4 * hs, hr * 0.1 * hs, 8, 20), '#ffffff', 0, 0, 0, 1, 1, 1, 0.04); brim.rotation.x = Math.PI / 2; hat.add(brim);
    var hBand = mesh(new T.TorusGeometry(hr * 0.35 * hs, hr * 0.05 * hs, 8, 20), green, 0, hr * 0.14 * hs, 0, 1, 1, 1); hBand.rotation.x = Math.PI / 2; hat.add(hBand);
    [-1, 1].forEach(function (sd) {
      var lf = mesh(sph(hr * 0.09 * hs), green, hr * (0.28 + sd * 0.05) * hs, hr * 0.1 * hs, hr * 0.24 * hs, 1.5, 0.4, 0.8);
      lf.rotation.z = sd * 0.45; hat.add(lf);
    });
    var hStar = starMesh(hr * 0.14 * hs);
    hStar.position.set(0, hr * 0.22 * hs, hr * 0.34 * hs);
    hat.add(hStar);
    hat.add(mesh(sph(hr * 0.14 * hs), '#ffffff', 0, hr * 0.95 * hs, 0, 1, 1, 1, 0.05));
    head.add(hat);
    if (sp === 'dog') {
      var tm = mat('fabric', '#ffffff', { side: T.DoubleSide }), cg3 = new T.CylinderGeometry(1, 1, 1, 24, 1, true); cg3.rotateX(Math.PI / 2);
      U.upper.add(mesh(cg3, tm, 0, 0.005, U.tl * -0.15, U.tw * 1.07, U.th * 1.07, U.tl * 0.05));
      U.upper.add(mesh(cg3, tm, 0, 0.005, U.tl * 0.35, U.tw * 1.07, U.th * 1.07, U.tl * 0.05));
      U.upper.add(mesh(cg3, green, 0, 0.005, U.tl * 0.1, U.tw * 1.07, U.th * 1.07, U.tl * 0.12));
      [-1, 1].forEach(function (sd) {
        var bStar = starMesh(Math.min(U.tw, U.th) * 0.28);
        bStar.position.set(sd * U.tw * 1.08, 0, U.tl * 0.1);
        bStar.rotation.y = sd * Math.PI / 2;
        U.upper.add(bStar);
      });
    } else if (torso) {
      var half = sp === 'turtle', rg = new T.CylinderGeometry(1, 1, 1, 24, 1, true, half ? Math.PI / 2 : 0, half ? Math.PI : Math.PI * 2); rg.rotateX(Math.PI / 2);
      var wm = mat('fabric', '#ffffff', { side: T.DoubleSide });
      torso.add(mesh(rg, red, 0, 0, 0.15, 1.04, 1.04, 0.28));
      torso.add(mesh(rg, wm, 0, 0, 0.01, 1.06, 1.06, 0.06));
      torso.add(mesh(rg, wm, 0, 0, 0.29, 1.06, 1.06, 0.06));
      torso.add(mesh(rg, green, 0, 0, 0.15, 1.06, 1.06, 0.09));
      if (U.upper) [-1, 1].forEach(function (sd) {
        var eStar = starMesh(Math.max(0.035, Math.min(U.tw, U.th) * 0.32));
        eStar.position.set(sd * U.tw * 1.07, sp === 'turtle' ? U.th * 0.45 : 0.01, U.tl * 0.1);
        eStar.rotation.y = sd * Math.PI / 2;
        U.upper.add(eStar);
      });
    }
  }
  function buildPet(p, ageF) {
    var pr = PARAMS[p.breedId] || PARAMS.mixdog, pet;
    var EXB = { bird: buildBird, turtle: buildTurtle, gecko: buildGecko, iguana: buildIguana, frog: buildFrog, fish: buildFish, hedgehog: buildHedgehog, ferret: buildFerret, rodent: buildRodent };
    var EXK = { bird: 'fur', turtle: 'keratin', gecko: 'skin', iguana: 'skin', frog: 'wet', fish: 'wet', hedgehog: 'fur', ferret: 'fur', rodent: 'fur' };
    if (EXB[pr.sp]) {
      pet = withMatKind(EXK[pr.sp] || 'fur', function () { return EXB[pr.sp](p, pr); });
      var eWear = p.wear && p.items && p.items.clothes && p.items.clothes[p.wear] ? p.wear : '';
      if (eWear) applyOutfit(pet.userData, pr.sp, eWear);
      var s0 = pr.s * ageF; pet.scale.setScalar(s0); pet.userData.scale = s0;
    } else {
      pet = withMatKind('fur', function () { return buildMammalPet(p, pr, ageF); });
    }
    var bid = p && p.breedId ? p.breedId : '';
    if (pet && pet.userData) {
      pet.userData.breedId = bid;
      pet.userData.glbState = 'procedural';
    }
    if (bid && GLB_REGISTRY[bid] && GLB_REGISTRY[bid].enabled && !(p && p.noGlb)) {
      upgradePetWithGlb(pet, bid).catch(function () {});
    }
    return pet;
  }
  function buildMammalPet(p, pr, ageF) {
    var bc = p.bcs || 5, mus = p.muscle || 0;
    var bw = (0.65 + 0.07 * bc) * (1 + 0.05 * mus) * (pr.fluffy ? 1.1 : 1);
    var bh = (0.84 + 0.032 * bc) * (1 + 0.03 * mus);
    var tw = 0.42 * pr.w * bw, th = 0.36 * pr.h * bh, tl = 0.62 * pr.l * (pr.fluffy ? 1.05 : 1);
    var leg = 0.5 * pr.leg, legR = 0.075 * (1 + 0.15 * mus) * (pr.fluffy ? 1.1 : 1);
    var hr = 0.3 * pr.head;
    var g = new T.Group();
    var U = { pr: pr, th: th, tl: tl, tw: tw, leg: leg, hr: hr, legs: [], ears: [], brows: [], cheeks: [], eyes: [] };
    var upper = new T.Group(); upper.position.y = leg * 0.9 + th; g.add(upper); U.upper = upper; U.upperBase = upper.position.y;

    var bid = p && p.breedId ? p.breedId : '';
    var catCoatPat = null;
    if (pr.sp === 'cat') {
      if (pr.ashClassic) catCoatPat = 'ashClassic';
      else if (pr.whiteTabby) catCoatPat = 'whiteTabby';
      else if (pr.stripes && pr.col3) catCoatPat = 'tabby';
      else if (pr.patches) catCoatPat = 'calico';
      else if (pr.ragdoll) catCoatPat = 'ragdoll';
      else if (pr.pts) catCoatPat = 'siamese';
      else if (pr.ticked) catCoatPat = 'ticked';
      else catCoatPat = 'solidCat';
    }
    var torsoTex = null;
    if (catCoatPat === 'ashClassic') torsoTex = furTex({ pattern: 'ashClassic', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (catCoatPat === 'whiteTabby') torsoTex = furTex({ pattern: 'whiteTabby', base: pr.col, col2: pr.col2, col3: pr.col3, tabbyCol: pr.tabbyCol });
    else if (catCoatPat === 'tabby' || (pr.stripes && pr.col3)) torsoTex = furTex({ pattern: 'tabby', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (catCoatPat === 'calico' || pr.patches) torsoTex = furTex({ pattern: 'calico', base: pr.col, col2: pr.col2, patches: pr.patches });
    else if (catCoatPat === 'ragdoll') torsoTex = furTex({ pattern: 'ragdoll', base: pr.col, col2: pr.col2, col3: '#cbb7a3' });
    else if (catCoatPat === 'siamese') torsoTex = furTex({ pattern: 'siamese', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (catCoatPat === 'ticked') torsoTex = furTex({ pattern: 'ticked', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (catCoatPat === 'solidCat') torsoTex = furTex({ pattern: 'solidCat', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (pr.borderCollie) torsoTex = furTex({ pattern: 'bicolor', base: pr.col, col2: pr.col2, col3: pr.col3 });
    else if (bid === 'shiba' || bid === 'akita' || (pr.tail === 'curl' && pr.chest)) torsoTex = furTex({ pattern: 'gradient', base: pr.col, col2: pr.col2 });
    else if (bid === 'golden') torsoTex = furTex({ pattern: 'golden', base: pr.col, col2: pr.col2 });
    else torsoTex = furTex({ bumpOnly: true });
    var torsoGeo = sculptedTorsoGeo({ sp: pr.sp, bcs: bc, muscle: mus, fluffy: pr.fluffy, bully: pr.bully });
    var torso = mesh(torsoGeo, torsoTex ? texMat('fur', pr.col, torsoTex) : pr.col, 0, 0, 0, tw, th, tl, 0.04); upper.add(torso); U.torso = torso;
    if (pr.chest || pr.col2 !== pr.col && pr.sp === 'dog' && !pr.saddle) {
      upper.add(mesh(sph(1), pr.col2, 0, -th * 0.15, tl * 0.55, tw * 0.62, th * 0.62, tl * 0.5));
    }
    if (pr.saddle && pr.col3) {
      var cap = new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, 1.15);
      upper.add(mesh(cap, mat('fur', pr.col3, { side: T.DoubleSide }), 0, 0.01, -tl * 0.05, tw * 1.03, th * 1.03, tl * 0.9));
    }
    if (pr.stripes && pr.col3 && !(torsoTex && torsoTex.map)) {
      [-0.3, 0, 0.3].forEach(function (f) {
        var k = Math.sqrt(Math.max(0.05, 1 - f * f / (0.62 * 0.62) * 0.4)) * 1.03;
        var cg = new T.CylinderGeometry(1, 1, 0.06 * pr.l, 20, 1, true); cg.rotateX(Math.PI / 2);
        upper.add(mesh(cg, mat('fur', pr.col3, { side: T.DoubleSide }), 0, 0, f * pr.l, tw * k, th * k, 1));
      });
    }
    if (pr.patches && !(torsoTex && torsoTex.map)) {
      var pos = [[0.5, -0.4], [-0.6, 0.3], [0.1, 0.8]];
      pr.patches.forEach(function (c, i) {
        var cp = new T.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, 0.7);
        var pm = mesh(cp, mat('fur', c, { side: T.DoubleSide }), 0, 0, 0, tw * 1.02, th * 1.02, tl * 1.02);
        pm.rotation.z = pos[i][0]; pm.rotation.x = pos[i][1]; upper.add(pm);
      });
    }

    var catLimbBundle = catCoatPat ? catLimbTex({ pattern: catCoatPat, base: pr.col, col2: pr.col2, col3: pr.col3, tabbyCol: pr.tabbyCol }) : null;
    var catLimbMat = catLimbBundle ? texMat('fur', pr.col, catLimbBundle) : pr.col;
    var legPos = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
    legPos.forEach(function (lp) {
      var isFront = lp[1] > 0;
      var lx = lp[0] * tw * 0.56, lz = lp[1] * tl * 0.52, pvY = leg * 0.9 + th * 0.42;
      var pv = new T.Group(); pv.position.set(lx, pvY, lz);
      var len = Math.max(0.05, pvY - legR * 1.6);
      var shaftGeo = taperedLimbGeo({ legR: legR, len: len, isFront: isFront, muscle: mus });
      pv.add(mesh(shaftGeo, catLimbMat, 0, (-pvY + legR * 0.6) / 2, 0, 1, 1, 1, 0.07));
      // Sculpted shoulder scapula (front) / muscular thigh haunch (hind) bridging torso to limb
      var haunch = mesh(sph(legR * (isFront ? 1.42 : 1.56)), pr.col, lx, -th * (isFront ? 0.36 : 0.32), lz + (isFront ? tl * 0.02 : -tl * 0.03), 1.02 + 0.08 * mus, isFront ? 1.38 : 1.46, isFront ? 1.18 : 1.36, 0.05);
      haunch.rotation.x = isFront ? -0.22 : 0.28;
      upper.add(haunch);
      var paw = (pr.pts || pr.chest || pr.col2 !== pr.col) ? pr.col2 : pr.col;
      var pwY = -pvY + legR * 0.9;
      var pawGrp = sculptedPaw({ legR: legR, pawCol: paw });
      pawGrp.position.set(0, pwY, 0);
      pv.add(pawGrp);
      if (isFront) {
        var cl = [];
        [-0.55, 0, 0.55].forEach(function (cx) {
          var c = mesh(new T.ConeGeometry(legR * 0.16, legR * 0.5, 6), mat('keratin', '#fbfbf4'), cx * legR, pwY - legR * 0.45, legR * 1.75);
          c.rotation.x = Math.PI / 2 + 0.5; pv.add(c); cl.push(c);
        });
        (U.claws = U.claws || []).push(cl);
        U.pawY = pwY; U.legR = legR; U.legLen = pvY;
      }
      g.add(pv); U.legs.push(pv);
    });

    var head = new T.Group(); head.position.set(0, th * 0.6, tl * 0.85); upper.add(head); U.head = head; U.headBase = head.position.y;
    var catHeadBundle = (catCoatPat && !pr.ragdoll) ? catHeadTex({ pattern: catCoatPat, base: pr.col, col2: pr.col2, col3: pr.col3, tabbyCol: pr.tabbyCol, patches: pr.patches }) : null;
    var headMat = catHeadBundle ? texMat('fur', pr.col, catHeadBundle) : pr.col;
    head.add(mesh(sph(hr), headMat, 0, 0, 0, pr.flatFace ? 1.18 : 1, pr.flatFace ? 0.94 : 0.92, pr.flatFace ? 0.78 : 1, 0.045));
    if (pr.mask) [-1, 1].forEach(function (sd) {
      // Keep facial mask patch flush on the skull surface cleanly BEHIND the eye (front Z <= 0.833*hr < eyeZ 0.85*hr)
      var mk = mesh(sph(hr * 0.38), pr.mask, sd * hr * 0.46, hr * 0.14, hr * 0.62, 1.0, 0.96, 0.56); mk.rotation.y = sd * 0.38; head.add(mk);
      var tp = mesh(sph(hr * 0.32), pr.mask, sd * hr * 0.78, hr * 0.28, hr * 0.28, 0.45, 1, 0.9); head.add(tp);
    });
    var sn = pr.snout, sz = 1 + sn * 4, sc = hr * 0.4;
    var snCol = pr.pts ? pr.col2 : (pr.sp === 'cat' ? pr.col2 : pr.col2);
    var snY = -hr * 0.3, snZ = hr * 0.62, tipZ = snZ + sc * sz;
    var ffDetails = pr.flatFace ? [] : null;
    if (pr.flatFace) {
      // 扁臉貓（異國短毛貓 / 加菲貓臉型）：寬圓扁平臉盤、高位平塌小鼻、厚實雙側嘴邊肉、立體鬍鬚與嘟嘟下巴
      U.flatFace = true;
      snY = -hr * 0.18; snZ = hr * 0.64; tipZ = hr * 0.84;
      // 臉部淺色扁平吻區底層
      var ffBase = mesh(sph(hr * 0.42), pr.col2, 0, -hr * 0.15, hr * 0.58, 1.18, 0.72, 0.44);
      head.add(ffBase); ffDetails.push(ffBase);
      // 雙側飽滿蓬鬆嘴邊肉（whisker pads）＋鬍鬚點＋立體鬍鬚
      [-1, 1].forEach(function (sd) {
        var pad = mesh(sph(hr * 0.22), pr.col2, sd * hr * 0.24, -hr * 0.17, hr * 0.69, 1.06, 0.88, 0.62, 0.03);
        head.add(pad); ffDetails.push(pad);
        var jowl = mesh(sph(hr * 0.42), pr.col, sd * hr * 0.76, -hr * 0.16, hr * 0.16, 0.78, 0.76, 0.72, 0.035);
        head.add(jowl); ffDetails.push(jowl);
        // 嘴邊肉細緻鬍鬚點（外散觸鬚統一由 addCatWhiskers 建立）
        for (var wi = 0; wi < 3; wi++) {
          var wy = -hr * (0.12 + wi * 0.055);
          var wdot = mesh(sph(hr * 0.018), pr.col3, sd * hr * (0.28 + (wi % 2) * 0.06), wy, hr * 0.81);
          head.add(wdot); ffDetails.push(wdot);
        }
      });
      var ffWhiskers = addCatWhiskers(head, { hr: hr, rootX: hr * 0.28, rootY: -hr * 0.18, rootZ: hr * 0.76, len: hr * 0.62, color: '#f8f5ef' });
      U.whiskers = ffWhiskers;
      ffWhiskers.forEach(function (wm) { ffDetails.push(wm); });
      // 高位平塌小圓鼻（與雙眼近乎齊平的招牌扁臉小鼻頭＋微凹鼻孔）
      var flatNose = mesh(sph(hr * 0.085), mat('wet', pr.noseCol || '#df7b7b'), 0, -hr * 0.01, hr * 0.77, 1.25, 0.62, 0.40);
      head.add(flatNose); ffDetails.push(flatNose);
      [-1, 1].forEach(function (ns) {
        var fNos = mesh(sph(hr * 0.015), mat('matte', '#2a1818'), ns * hr * 0.036, -hr * 0.018, hr * 0.805, 1.1, 0.7, 0.45);
        head.add(fNos); ffDetails.push(fNos);
      });
      // 圓潤短下巴
      var chin = mesh(sph(hr * 0.15), pr.col2, 0, -hr * 0.35, hr * 0.65, 1.1, 0.68, 0.52);
      head.add(chin); ffDetails.push(chin);
      // 額頭 M 字虎斑紋與兩頰花紋
      [-0.22, 0, 0.22].forEach(function (fx, fi) {
        var fMark = mesh(new T.CapsuleGeometry(hr * 0.024, hr * (fi === 1 ? 0.24 : 0.20), 4, 6), pr.col3, fx * hr, hr * 0.46, hr * 0.60, 1, 1, 0.35);
        fMark.rotation.z = -fx * 0.7; fMark.rotation.x = -0.35;
        head.add(fMark); ffDetails.push(fMark);
      });
      [-1, 1].forEach(function (sd) {
        [0, 1].forEach(function (ci) {
          var cStr = mesh(new T.CapsuleGeometry(hr * 0.022, hr * 0.24, 4, 6), pr.col3, sd * hr * 0.72, hr * (0.04 - ci * 0.16), hr * 0.45, 1, 1, 0.38);
          cStr.rotation.z = Math.PI / 2 + sd * (0.18 - ci * 0.22);
          cStr.rotation.y = sd * 0.55;
          head.add(cStr); ffDetails.push(cStr);
        });
      });
    } else {
      sculptedMuzzle({ head: head, hr: hr, sc: sc, snY: snY, snZ: snZ, tipZ: tipZ, sz: sz, snCol: snCol, baseCol: pr.col, noseCol: pr.noseCol || '#2a1a1a', bully: pr.bully, sp: pr.sp });
      if (pr.beard) head.add(mesh(sph(hr * 0.3), pr.col2, 0, -hr * 0.55, tipZ * 0.85, 1.1, 0.8, 0.8));
    }

    var dark = luma(pr.col) < 80 ? '#d9a86a' : '#3a2a22';
    var lidCol = luma(pr.col) < 80 ? '#1e1a18' : '#3a2a22';
    var defaultIris = pr.eyeCol || (pr.ashClassic ? '#8a9a48' : (pr.borderCollie ? '#8e5520' : (pr.sp === 'cat' ? '#c98c2e' : (luma(pr.col) < 80 || pr.mask ? '#7d502a' : '#5a381e'))));
    U.eyelids = [];
    [-1, 1].forEach(function (sd) {
      var r = hr * (pr.flatFace ? 0.22 : 0.21);
      var eyeX = sd * hr * (pr.flatFace ? 0.46 : (pr.bully ? 0.48 : 0.43));
      var eyeY = hr * (pr.flatFace ? 0.07 : 0.12);
      var eyeZ = hr * (pr.flatFace ? 0.67 : (pr.bully ? 0.83 : 0.85));
      var eyeYaw = sd * (pr.flatFace ? 0.14 : (pr.bully ? 0.30 : 0.26));
      var eyeRes = buildLayeredEye({
        radius: r, side: sd, sp: pr.sp,
        pupilShape: pr.sp === 'cat' ? 'slit' : 'round',
        irisCol: defaultIris, lidCol: lidCol,
        flatFace: pr.flatFace, x: eyeX, y: eyeY, z: eyeZ
      });
      eyeRes.group.rotation.y = eyeYaw;
      eyeRes.eyelids.rotation.y = eyeYaw;
      head.add(eyeRes.group); U.eyes.push(eyeRes.group);
      head.add(eyeRes.eyelids); U.eyelids.push(eyeRes.eyelids);
      var bg = new T.Group(); bg.position.set(sd * hr * (pr.flatFace ? 0.46 : 0.43), hr * (pr.flatFace ? 0.36 : 0.42), hr * (pr.flatFace ? 0.64 : 0.8));
      var cap2 = new T.CapsuleGeometry(hr * 0.035, hr * 0.2, 4, 8); cap2.rotateZ(Math.PI / 2);
      bg.add(new T.Mesh(cap2, mat('fur', dark)));
      head.add(bg); U.brows.push(bg);
      var ch = new T.Mesh(new T.CircleGeometry(hr * 0.13, 16), new T.MeshBasicMaterial({ color: 0xff7aa2, transparent: true, opacity: 0.3 }));
      ch.position.set(sd * hr * (pr.flatFace ? 0.72 : 0.62), -hr * 0.08, hr * (pr.flatFace ? 0.62 : 0.7)); ch.rotation.y = sd * 0.8;
      head.add(ch); U.cheeks.push(ch);
      var eg = new T.Group(), ec = pr.earCol || (pr.pts ? pr.col2 : pr.col);
      var earRes = sculptedEarPinna({ type: pr.ear, hr: hr, es: pr.es, side: sd, earCol: ec, col2: pr.col2 });
      eg.position.set(earRes.pos[0], earRes.pos[1], earRes.pos[2]);
      eg.add(earRes.em); eg.userData = { side: sd, kind: earRes.kind };
      eg.rotation.z = earRes.kind === 'up' ? -sd * 0.2 : sd * 0.12;
      head.add(eg); U.ears.push(eg);
    });

    var mouth = new T.Group();
    mouth.position.set(0, snY - sc * 0.1, tipZ - hr * 0.1);
    var mouthMat = new T.MeshBasicMaterial({ color: 0x3a2020, side: T.DoubleSide });
    var mouthCenter = new T.Mesh(new T.TorusGeometry(hr * 0.095, hr * 0.013, 6, 14, Math.PI), mouthMat);
    mouthCenter.rotation.z = Math.PI;
    mouth.add(mouthCenter);
    [-1, 1].forEach(function (sd) {
      var corner = new T.Mesh(new T.TorusGeometry(hr * 0.068, hr * 0.011, 5, 10, Math.PI * 0.65), mouthMat);
      corner.position.set(sd * hr * 0.11, -hr * 0.015, -hr * 0.025);
      corner.rotation.z = Math.PI + sd * 0.28;
      corner.rotation.y = sd * 0.42;
      mouth.add(corner);
    });
    head.add(mouth); U.mouth = mouth;
    var jaw = mesh(sph(hr * 0.11), '#7a2a35', 0, snY - sc * 0.25, tipZ - hr * 0.15, 1, 0.01, 0.6);
    jaw.add(mesh(sph(hr * 0.07), '#ff8fa3', 0, -hr * 0.05, hr * 0.03, 1, 0.7, 1));
    head.add(jaw); U.jaw = jaw; U.jawR = hr * 0.11;
    var teeth = new T.Group(); teeth.position.set(0, snY - sc * 0.12, tipZ - hr * 0.1); teeth.visible = false;
    teeth.add(mesh(new T.BoxGeometry(hr * 0.24, hr * 0.06, hr * 0.03), '#ffffff', 0, 0, 0));
    [-1, 1].forEach(function (sd) { var f = mesh(new T.ConeGeometry(hr * 0.03, hr * 0.1, 5), '#ffffff', sd * hr * 0.1, -hr * 0.06, 0); f.rotation.x = Math.PI; teeth.add(f); });
    head.add(teeth); U.teeth = teeth;

    // Standard cat outward-fanning whiskers (for all non-flatFace cats; flatFace already added above)
    if (pr.sp === 'cat' && !pr.flatFace) {
      var wCol = luma(pr.col) < 60 ? '#dcdad4' : '#f7f5ef';
      U.whiskers = addCatWhiskers(head, { hr: hr, rootX: hr * 0.21, rootY: snY - hr * 0.05, rootZ: snZ + hr * 0.14, len: hr * 0.70, color: wCol });
    }

    var tail = new T.Group(); tail.position.set(0, th * 0.3, -tl * 0.95); tail.rotation.order = 'YXZ'; upper.add(tail); U.tail = tail;
    var tc = pr.ragdoll ? pr.col3 : (pr.whiteTabby ? (pr.tabbyCol || '#9a7e5c') : (pr.pts ? pr.col2 : pr.col)), tt = pr.tail;
    if (tt === 'long') tail.rotation.x = pr.sp === 'cat' ? -0.35 : -0.95;
    else if (tt === 'fluffy') tail.rotation.x = pr.flatFace ? -0.45 : -0.9;
    else if (tt === 'curl') tail.rotation.x = -0.2;
    else tail.rotation.x = -0.7;
    var catTailBundle = catCoatPat ? catTailTex({ pattern: catCoatPat, base: tc, col2: pr.col2, col3: pr.col3 || '#2a221b', patches: pr.patches }) : null;
    var catTailMat = catTailBundle ? texMat('fur', tc, catTailBundle) : null;
    var catTailTipCol = (catCoatPat === 'ashClassic' || catCoatPat === 'tabby' || catCoatPat === 'whiteTabby' || catCoatPat === 'siamese' || catCoatPat === 'ticked') ? (pr.col3 || '#22242a') : null;
    var tailMeshGrp = curvedTail({ type: tt, color: tc, material: catTailMat, tipColor: catTailTipCol, sp: pr.sp, flatFace: pr.flatFace, fluffy: pr.fluffy });
    tail.add(tailMeshGrp);
    U.tailBase = tail.rotation.x;
    if (pr.flatFace && ffDetails) {
      // 扁臉貓專屬：蓬鬆胸圍毛領與柔軟胸毛（尾巴環紋已由 catTailTex 貼合毛皮繪製，不再使用懸空圓環）
      var ffChest = mesh(sph(1), pr.col2, 0, -th * 0.24, tl * 0.72, tw * 0.62, th * 0.56, tl * 0.38, 0.03);
      upper.add(ffChest); ffDetails.push(ffChest);
      var ffRuff = mesh(new T.TorusGeometry(1, 0.18, 10, 24), pr.col2, 0, -hr * 0.60, -hr * 0.10, hr * 1.06, hr * 1.06, hr * 0.80);
      ffRuff.rotation.x = 1.18;
      head.add(ffRuff); ffDetails.push(ffRuff);
      U.flatFaceDetails = ffDetails;
    }
    if (pr.borderCollie) {
      // 邊境牧羊犬專屬細緻花紋與蓬鬆層次（額頭白線、白圍脖胸毛、臉頰飾毛、四肢白襪與白尾尖）
      var bcDetails = [];
      // 1. 額頭到鼻樑的經典白色臉部中線（blaze）
      var blaze = mesh(new T.CapsuleGeometry(hr * 0.145, hr * 0.72, 6, 12), pr.col2, 0, hr * 0.24, hr * 0.87, 0.92, 1.0, 0.42);
      blaze.rotation.x = -0.34;
      head.add(blaze); bcDetails.push(blaze);
      var browTip = mesh(sph(hr * 0.15), pr.col2, 0, hr * 0.62, hr * 0.66, 0.85, 0.7, 0.45);
      head.add(browTip); bcDetails.push(browTip);
      // 2. 兩側蓬鬆白頰毛（cheek ruffs）
      [-1, 1].forEach(function (sd) {
        var ruff = mesh(sph(hr * 0.34), pr.col2, sd * hr * 0.66, -hr * 0.34, hr * 0.22, 0.72, 0.82, 0.82, 0.03);
        head.add(ruff); bcDetails.push(ruff);
      });
      // 3. 蓬鬆白色大圍脖＋胸毛層次（Irish white collar & chest mane）
      var neckShawl = mesh(new T.TorusGeometry(1, 0.18, 10, 26), pr.col2, 0, -hr * 0.66, -hr * 0.20, hr * 1.01, hr * 1.01, hr * 0.88);
      neckShawl.rotation.x = 1.15;
      head.add(neckShawl); bcDetails.push(neckShawl);
      [[0, -th * 0.28, tl * 0.84, tw * 0.58, th * 0.52, tl * 0.36],
       [-tw * 0.36, -th * 0.18, tl * 0.70, tw * 0.34, th * 0.42, tl * 0.34],
       [tw * 0.36, -th * 0.18, tl * 0.70, tw * 0.34, th * 0.42, tl * 0.34],
       [0, -th * 0.52, tl * 0.76, tw * 0.44, th * 0.34, tl * 0.32]].forEach(function (q) {
        var mane = mesh(sph(1), pr.col2, q[0], q[1], q[2], q[3], q[4], q[5], 0.03);
        upper.add(mane); bcDetails.push(mane);
      });
      // 4. 四肢白襪子＋後緣羽狀長毛（white socks & leg feathering）
      U.legs.forEach(function (pv) {
        var py = pv.position.y;
        var sockH = Math.max(0.12, py * 0.48);
        var sock = mesh(new T.CylinderGeometry(legR * 1.04, legR * 1.06, sockH, 12), pr.col2, 0, -py + legR * 0.9 + sockH * 0.5, 0);
        pv.add(sock); bcDetails.push(sock);
        var feather = mesh(sph(legR * 0.95), pr.col2, 0, -py * 0.55, -legR * 0.75, 0.65, 1.85, 0.72);
        pv.add(feather); bcDetails.push(feather);
      });
      // 5. 經典白尾尖（plumed white tail tip）
      var tailTip = mesh(sph(1), pr.col2, 0, 0.50, 0, 0.115, 0.20, 0.115, 0.04);
      tail.add(tailTip); bcDetails.push(tailTip);
      U.borderCollieDetails = bcDetails;
    }
    if (pr.cocker) {
      // 咖啡色可卡犬專屬：圓頂頭冠絨毛、柔軟嘴邊肉、摩卡胸毛與波浪裙擺腹毛、四肢羽狀長飾毛
      var ckDetails = [];
      var crown = mesh(sph(hr * 0.52), pr.col, 0, hr * 0.64, -hr * 0.04, 1.08, 0.62, 0.96, 0.035);
      head.add(crown); ckDetails.push(crown);
      [-1, 1].forEach(function (sd) {
        var lip = mesh(sph(hr * 0.23), pr.col, sd * hr * 0.24, snY - sc * 0.12, snZ + sc * 0.28, 0.86, 0.96, 1.18, 0.035);
        head.add(lip); ckDetails.push(lip);
        var skirt = mesh(sph(1), pr.col2, sd * tw * 0.72, -th * 0.58, 0, tw * 0.34, th * 0.36, tl * 0.78, 0.03);
        upper.add(skirt); ckDetails.push(skirt);
      });
      var chestPlume = mesh(sph(1), pr.col2, 0, -th * 0.30, tl * 0.78, tw * 0.56, th * 0.52, tl * 0.36, 0.03);
      upper.add(chestPlume); ckDetails.push(chestPlume);
      U.legs.forEach(function (pv) {
        var py = pv.position.y;
        var legFringe = mesh(sph(legR * 1.12), pr.col2, 0, -py * 0.58, -legR * 0.72, 0.72, 1.95, 0.85);
        pv.add(legFringe); ckDetails.push(legFringe);
      });
      U.cockerDetails = ckDetails;
    }
    if (pr.bully) {
      // 惡霸犬專屬：寬闊厚實肩胸肌肉塊、胸前純白盾斑、方寬臉頰咬肌與眉間皺褶
      var blDetails = [];
      [-1, 1].forEach(function (sd) {
        var deltoid = mesh(sph(1), pr.col, sd * tw * 0.78, -th * 0.08, tl * 0.38, tw * 0.38, th * 0.58, tl * 0.42, 0.035);
        upper.add(deltoid); blDetails.push(deltoid);
        var cheekM = mesh(sph(hr * 0.38), pr.col, sd * hr * 0.68, -hr * 0.16, hr * 0.28, 0.84, 0.82, 0.86, 0.035);
        head.add(cheekM); blDetails.push(cheekM);
        var muzPad = mesh(sph(hr * 0.22), pr.col2, sd * hr * 0.22, snY - sc * 0.05, snZ + sc * 0.42, 0.95, 0.85, 0.85);
        head.add(muzPad); blDetails.push(muzPad);
        var browFurrow = mesh(new T.CapsuleGeometry(hr * 0.025, hr * 0.22, 4, 6), pr.col3, sd * hr * 0.13, hr * 0.34, hr * 0.84, 1, 1, 0.5);
        browFurrow.rotation.z = sd * 0.35;
        head.add(browFurrow); blDetails.push(browFurrow);
      });
      var shield = mesh(sph(1), pr.col2, 0, -th * 0.24, tl * 0.74, tw * 0.62, th * 0.56, tl * 0.34, 0.03);
      upper.add(shield); blDetails.push(shield);
      var neckMuscle = mesh(sph(1), pr.col, 0, th * 0.42, tl * 0.44, tw * 0.68, th * 0.46, tl * 0.44, 0.035);
      upper.add(neckMuscle); blDetails.push(neckMuscle);
      U.bullyDetails = blDetails;
    }
    if (pr.ragdoll) {
      // 布偶貓（雙色重點色 Bicolor Ragdoll）專屬：海豹棕眼周面具＋經典雪白倒 V 開臉（inverted-V blaze）、蓬鬆白大圍脖、可可色背披與四足白手套
      var rgDetails = [];
      [-1, 1].forEach(function (sd) {
        var eyePatch = mesh(sph(hr * 0.44), pr.col3, sd * hr * 0.46, hr * 0.16, hr * 0.58, 0.95, 0.92, 0.68);
        eyePatch.rotation.y = sd * 0.38;
        head.add(eyePatch); rgDetails.push(eyePatch);
        var cheekFluff = mesh(sph(hr * 0.36), pr.col2, sd * hr * 0.68, -hr * 0.26, hr * 0.30, 0.78, 0.76, 0.76, 0.03);
        head.add(cheekFluff); rgDetails.push(cheekFluff);
      });
      // 雪白倒 V 字開臉（鼻樑至雙頰下巴純白三角形）
      var vTop = mesh(new T.ConeGeometry(hr * 0.34, hr * 0.62, 4), pr.col2, 0, -hr * 0.06, hr * 0.74, 1.08, 1.0, 0.46);
      vTop.rotation.y = Math.PI / 4;
      head.add(vTop); rgDetails.push(vTop);
      var whiteMuz = mesh(sph(hr * 0.32), pr.col2, 0, -hr * 0.26, hr * 0.74, 1.15, 0.78, 0.68);
      head.add(whiteMuz); rgDetails.push(whiteMuz);
      // 豐厚雪白胸前大圍脖（ruff & bib）
      var rgRuff = mesh(new T.TorusGeometry(1, 0.20, 10, 24), pr.col2, 0, -hr * 0.62, -hr * 0.14, hr * 1.08, hr * 1.08, hr * 0.86);
      rgRuff.rotation.x = 1.16;
      head.add(rgRuff); rgDetails.push(rgRuff);
      var rgBib = mesh(sph(1), pr.col2, 0, -th * 0.26, tl * 0.76, tw * 0.64, th * 0.58, tl * 0.38, 0.03);
      upper.add(rgBib); rgDetails.push(rgBib);
      // 背部柔和奶咖披肩色塊
      var mantleCap = new T.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, 1.05);
      var rgMantle = mesh(mantleCap, mat('fur', '#cbb7a3', { side: T.DoubleSide }), 0, 0.01, -tl * 0.08, tw * 1.025, th * 1.025, tl * 0.84);
      upper.add(rgMantle); rgDetails.push(rgMantle);
      // 四肢雪白手套（mittens）
      U.legs.forEach(function (pv) {
        var py = pv.position.y, mitH = Math.max(0.10, py * 0.42);
        var mit = mesh(new T.CylinderGeometry(legR * 1.05, legR * 1.08, mitH, 10), pr.col2, 0, -py + legR * 0.9 + mitH * 0.5, 0);
        pv.add(mit); rgDetails.push(mit);
      });
      U.ragdollDetails = rgDetails;
    }
    if (pr.ashClassic) {
      // American Shorthair (Classic Silver Tabby): ALL tabby stripes, bullseye swirls, spine lines,
      // shoulder butterflies, forehead 'M', cheek mascara, leg bracelets & tail rings are painted
      // directly onto the high-res fur textures (zero floating 3D barcode rings/bars!).
      // Only soft anatomical cheek/whisker-pad/ear-tuft sculpting is added here.
      var ashDetails = [];
      var ashSilverMat = mat('fur', '#d2d6dc');
      var ashCreamMat = mat('fur', '#f2f4f7');
      var ashCharcoalMat = mat('fur', '#2c303a');
      var ashPinkMat = mat('skin', '#e8a8a4');

      [-1, 1].forEach(function (sd) {
        // Plump round American Shorthair cheeks
        var cheek = mesh(sph(hr * 0.38, 14, 10), ashSilverMat);
        cheek.position.set(sd * hr * 0.54, -hr * 0.16, hr * 0.34);
        cheek.scale.set(0.90, 0.82, 0.80);
        head.add(cheek);
        ashDetails.push(cheek);
        // Soft silver-white whisker pad + delicate whisker dots
        var wPad = mesh(sph(hr * 0.20, 12, 10), ashCreamMat);
        wPad.position.set(sd * hr * 0.18, snY - hr * 0.07, snZ + hr * 0.10);
        wPad.scale.set(1.06, 0.86, 0.82);
        head.add(wPad);
        ashDetails.push(wPad);
        for (var wi = 0; wi < 3; wi++) {
          var wDot = mesh(sph(hr * 0.017, 6, 6), ashCharcoalMat);
          wDot.position.set(sd * (hr * 0.20 + wi * hr * 0.048), snY - hr * 0.05 - (wi === 1 ? hr * 0.028 : 0), snZ + hr * 0.25 - wi * hr * 0.018);
          head.add(wDot);
          ashDetails.push(wDot);
        }
      });
      var ashChin = mesh(sph(hr * 0.16, 10, 8), ashCreamMat);
      ashChin.position.set(0, snY - hr * 0.21, snZ + hr * 0.08);
      ashChin.scale.set(1.12, 0.70, 0.84);
      head.add(ashChin);
      ashDetails.push(ashChin);

      if (U.ears && U.ears.length) {
        U.ears.forEach(function (ear, ei) {
          var sd = ei === 0 ? -1 : 1;
          var innerEar = mesh(new T.ConeGeometry(hr * 0.17, hr * 0.34, 8), ashPinkMat);
          innerEar.position.set(0, hr * 0.08, hr * 0.07);
          innerEar.scale.set(0.84, 0.86, 0.34);
          ear.add(innerEar);
          ashDetails.push(innerEar);
          var earTuft = mesh(sph(hr * 0.12, 8, 6), ashCreamMat);
          earTuft.position.set(-sd * hr * 0.05, -hr * 0.08, hr * 0.10);
          earTuft.scale.set(1.08, 0.70, 0.54);
          ear.add(earTuft);
          ashDetails.push(earTuft);
        });
      }
      U.ashPaintedCoat = true;
      U.ashDetails = ashDetails;
    }
    if (pr.whiteTabby) {
      // 白底虎斑貓（台灣米克斯）：純白圓潤嘴邊肉、下巴與耳基白絨毛
      var wtDetails = [];
      var wtWhiteMat = mat('fur', '#fbfaf7');
      var wtPinkMat = mat('skin', '#e8a4a0');
      [-1, 1].forEach(function (sd) {
        var wPad = mesh(sph(hr * 0.19, 10, 8), wtWhiteMat);
        wPad.position.set(sd * hr * 0.17, snY - hr * 0.07, snZ + hr * 0.10);
        wPad.scale.set(1.06, 0.84, 0.82);
        head.add(wPad);
        wtDetails.push(wPad);
      });
      var wtChin = mesh(sph(hr * 0.15, 10, 8), wtWhiteMat);
      wtChin.position.set(0, snY - hr * 0.20, snZ + hr * 0.08);
      wtChin.scale.set(1.10, 0.68, 0.82);
      head.add(wtChin);
      wtDetails.push(wtChin);
      if (U.ears && U.ears.length) {
        U.ears.forEach(function (ear, ei) {
          var sd = ei === 0 ? -1 : 1;
          var innerEar = mesh(new T.ConeGeometry(hr * 0.16, hr * 0.32, 8), wtPinkMat);
          innerEar.position.set(0, hr * 0.08, hr * 0.07);
          innerEar.scale.set(0.82, 0.84, 0.32);
          ear.add(innerEar);
          wtDetails.push(innerEar);
          var earTuft = mesh(sph(hr * 0.11, 8, 6), wtWhiteMat);
          earTuft.position.set(-sd * hr * 0.05, -hr * 0.08, hr * 0.10);
          earTuft.scale.set(1.05, 0.68, 0.52);
          ear.add(earTuft);
          wtDetails.push(earTuft);
        });
      }
      U.whiteTabbyDetails = wtDetails;
    }
    if (pr.curly) {
      var CS = 0.25, CN = 18;
      var cgeo = new T.SphereGeometry(1, 6, 4), cmat = mat('fur', pr.col), cdum = new T.Object3D();
      var hs = function (k) { var v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
      var fib = function (n) { var a = [], i, y, r, t; for (i = 0; i < n; i++) { y = 1 - 2 * (i + 0.5) / n; r = Math.sqrt(1 - y * y); t = i * 2.399963; a.push([Math.cos(t) * r, y, Math.sin(t) * r]); } return a; };
      var puff = function (par, cx, cy, cz, ax, ay, az, n, r, keep) {
        var pts = fib(n * CN).filter(function (q) { return !keep || keep(q); });
        var im = new T.InstancedMesh(cgeo, cmat, pts.length); im.frustumCulled = false;
        pts.forEach(function (q, i) {
          var k = 1 + (hs(i + 1) - 0.5) * 0.14;
          cdum.position.set(cx + q[0] * ax * k, cy + q[1] * ay * k, cz + q[2] * az * k);
          cdum.scale.setScalar(r * CS * (0.85 + 0.3 * hs(i + 7))); cdum.updateMatrix();
          im.setMatrixAt(i, cdum.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
        par.add(im);
      };
      puff(upper, 0, 0, 0, tw * 0.98, th * 0.98, tl * 0.98, 64, th * 0.32);
      puff(head, 0, 0, 0, hr * 0.95, hr * 0.88, hr * 0.95, 34, hr * 0.26, function (q) { return q[2] < 0.35 || (q[1] > 0.55 && q[2] < 0.65); });
      puff(head, 0, hr * 0.62, hr * 0.02, hr * 0.62, hr * 0.42, hr * 0.6, 18, hr * 0.24, function (q) { return q[1] > -0.1; });
      U.ears.forEach(function (eg) {
        var sd = eg.userData.side;
        eg.add(mesh(sph(1), pr.col, sd * hr * 0.2, -hr * 0.62, 0, hr * 0.2, hr * 0.68, hr * 0.4));
        puff(eg, sd * hr * 0.2, -hr * 0.62, 0, hr * 0.21, hr * 0.72, hr * 0.43, 40, hr * 0.2);
      });
      U.legs.forEach(function (pv) {
        var py = pv.position.y;
        puff(pv, 0, -py + legR * 2.4, 0, legR * 1.1, legR * 1.0, legR * 1.1, 9, legR * 0.95);
        puff(pv, 0, -py * 0.25, 0, legR * 1.3, legR * 1.2, legR * 1.3, 8, legR * 1.0);
      });
      tail.add(mesh(sph(0.085), pr.col, 0, 0.2, 0));
      puff(tail, 0, 0.2, 0, 0.1, 0.1, 0.1, 14, 0.07);
    }
    if (bid === 'golden' || bid === 'samoyed' || pr.ragdoll || bid === 'persian' || bid === 'pom' || pr.cocker) {
      var lhStyle = (bid === 'samoyed' || bid === 'pom' || bid === 'persian') ? 'plush' : 'silky';
      U.longHairTufts = addLongHairTufts({
        upper: upper, head: head, tail: tail,
        tw: tw, th: th, tl: tl, hr: hr,
        col: pr.col, col2: pr.col2 || pr.col, tailCol: tc,
        style: lhStyle
      });
    }

    var wear = p.wear && p.items && p.items.clothes && p.items.clothes[p.wear] ? p.wear : '';
    if (wear) applyOutfit(U, pr.sp, wear);
    if (p.items && p.items.harness && (!p.equip || p.equip.harness)) {
      var hm = mesh(new T.TorusGeometry(1, 0.05, 8, 28), '#e03b3b', 0, 0, tl * 0.5, tw * 0.9, th * 0.9, 1);
      upper.add(hm);
    } else if ((!wear || wear === 'normal' || wear === 'trend') && !(p.equip && p.equip.stroller && p.items && p.items.stroller)) {
      var cl = mesh(new T.TorusGeometry(1, 0.13, 8, 28), '#2f7de1', 0, -hr * 0.5, -hr * 0.22, hr * 0.93, hr * 0.93, hr * 0.93);
      cl.rotation.x = 1.15; head.add(cl);
      head.add(mesh(sph(hr * 0.12), '#f2c230', 0, -hr * 0.9, hr * 0.28, 1, 1, 0.6));
    }
    var sc2 = pr.s * ageF; g.scale.setScalar(sc2); U.scale = sc2;
    g.userData = U;
    return g;
  }

  function woodTex(opts) {
    if (!canMakeCanvasTex()) return null;
    var o = opts || {};
    var rep = o.repeat || [4, 2];
    var key = 'woodDiff|' + rep[0] + 'x' + rep[1];
    if (texCache[key]) return texCache[key];
    var cv = createTexCanvas(512, 512);
    if (!cv) return null;
    var x = cv.ctx, rows = 8, i, j;
    for (i = 0; i < rows; i++) {
      var base = 150 + (i * 37 % 40);
      x.fillStyle = 'rgb(' + (base + 40) + ',' + (base) + ',' + (base - 55) + ')';
      x.fillRect(0, i * 64, 512, 64);
      for (j = 0; j < 44; j++) {
        x.fillStyle = 'rgba(90,50,20,' + (0.045 + ((i * 13 + j * 7) % 5) * 0.015) + ')';
        x.fillRect((j * 97 + i * 53) % 512, i * 64 + (j * 11) % 58 + 3, 60 + (j * 5) % 90, 2);
      }
      x.fillStyle = 'rgba(70,35,10,0.55)'; x.fillRect(0, i * 64, 512, 3);
      x.fillRect(((i * 211) % 480) + 20, i * 64, 3, 64);
    }
    var t = finalizeTex(cv.canvas, { srgb: true, repeat: rep });
    texCache[key] = t; texCacheCount++;
    return t;
  }

  function glass(op) { return mat('glass', 0xdff3ff, { opacity: op || 0.28, side: T.DoubleSide }); }
  function cageMesh(g, w, h, d, col, y0) {
    var bars = Math.round(w * 22), i;
    var cm = mat('metal', col);
    g.add(mesh(new T.BoxGeometry(w, 0.06, d), cm, 0, y0 + 0.03, 0, 1, 1, 1, 0.03));
    g.add(mesh(new T.BoxGeometry(w + 0.02, 0.03, d + 0.02), cm, 0, y0 + h, 0));
    var top = new T.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.add(mesh(top, mat('glass', col, { side: T.DoubleSide, opacity: 0.18 }), 0, y0 + h, 0, w * 0.5, h * 0.2, d * 0.5));
    for (i = 0; i <= bars; i++) {
      var x = -w / 2 + w * i / bars;
      g.add(mesh(new T.CylinderGeometry(0.008, 0.008, h, 4), cm, x, y0 + h / 2, d / 2));
      g.add(mesh(new T.CylinderGeometry(0.008, 0.008, h, 4), cm, x, y0 + h / 2, -d / 2));
    }
    for (i = 0; i <= Math.round(d * 22); i++) {
      var z = -d / 2 + d * i / Math.round(d * 22);
      g.add(mesh(new T.CylinderGeometry(0.008, 0.008, h, 4), cm, w / 2, y0 + h / 2, z));
      g.add(mesh(new T.CylinderGeometry(0.008, 0.008, h, 4), cm, -w / 2, y0 + h / 2, z));
    }
    var pc = mesh(new T.CylinderGeometry(0.02, 0.02, w * 0.9, 6), mat('wood', '#a57b4a'), 0, y0 + h * 0.35, 0); pc.rotation.z = Math.PI / 2; g.add(pc);
  }
  function boxMesh(g, w, h, d, y0, wallMat, frame, extra) {
    g.add(mesh(new T.BoxGeometry(w, 0.05, d), frame, 0, y0 + 0.025, 0, 1, 1, 1, 0.03));
    var wm = wallMat;
    [[0, d / 2, 0], [0, -d / 2, 0], [w / 2, 0, 1], [-w / 2, 0, 1]].forEach(function (q) {
      var pl = new T.Mesh(new T.PlaneGeometry(q[2] ? d : w, h), wm); pl.position.set(q[2] ? q[0] : 0, y0 + h / 2, q[2] ? 0 : q[1]);
      if (q[2]) pl.rotation.y = Math.PI / 2; g.add(pl);
    });
    if (frame) {
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { g.add(mesh(new T.BoxGeometry(0.03, h, 0.03), frame, c[0] * w / 2, y0 + h / 2, c[1] * d / 2)); });
      [-1, 1].forEach(function (sd) { g.add(mesh(new T.BoxGeometry(w, 0.03, 0.03), frame, 0, y0 + h, sd * d / 2)); g.add(mesh(new T.BoxGeometry(0.03, 0.03, d), frame, sd * w / 2, y0 + h, 0)); });
    }
    if (extra === 'soil' || extra === 'water') {
      g.add(mesh(new T.BoxGeometry(w * 0.96, 0.06, d * 0.96), extra === 'soil' ? mat('matte', '#b5814a') : mat('wet', '#7cc4e8'), 0, y0 + 0.08, 0));
    }
    if (extra === 'soil') {
      g.add(mesh(new T.SphereGeometry(0.13, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#7a5a3a', w * 0.28, y0 + 0.1, -d * 0.25, 1, 0.9, 1, 0.04));
      [[-0.3, -0.3], [-0.25, 0.3]].forEach(function (q) { var pl = mesh(new T.ConeGeometry(0.05, 0.22, 5), '#4caf50', q[0] * w, y0 + 0.22, q[1] * d); g.add(pl); });
    }
    if (extra === 'water') g.add(mesh(new T.BoxGeometry(w * 0.3, 0.12, d * 0.3), '#9a9aa0', -w * 0.25, y0 + 0.12, -d * 0.2, 1, 1, 1, 0.03));
  }
  function wheelBase(g, w, d, y, handle) {
    var frame = mat('metal', '#3a3f4a');
    g.add(mesh(new T.BoxGeometry(w, 0.05, d), mat('metal', '#5a606c'), 0, y, 0, 1, 1, 1, 0.03));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) {
      var wh = mesh(new T.TorusGeometry(0.11, 0.04, 8, 16), mat('keratin', '#22252b'), c[0] * (w / 2 + 0.02), 0.15, c[1] * d * 0.38); wh.rotation.y = Math.PI / 2; g.add(wh);
      g.add(mesh(new T.CylinderGeometry(0.02, 0.02, y - 0.15, 6), frame, c[0] * w * 0.45, (y + 0.15) / 2, c[1] * d * 0.38));
    });
    if (handle) {
      var hd = mesh(new T.CylinderGeometry(0.025, 0.025, w, 8), frame, 0, 1.15, -d / 2 - 0.3); hd.rotation.z = Math.PI / 2; g.add(hd);
      [-1, 1].forEach(function (sd) { var b = mesh(new T.CylinderGeometry(0.022, 0.022, 0.75, 8), frame, sd * w * 0.45, (1.15 + y) / 2, -d / 2 - 0.15); b.rotation.x = -0.45; g.add(b); });
    }
  }
  function container(kind) {
    var g = new T.Group(), y = 0.5, home = /Home$/.test(kind), k = kind.replace('Home', '');
    if (home) y = 0;
    if (k === 'cageS' || k === 'cageL') {
      var L = k === 'cageL', w = L ? 1.1 : 0.7, h = L ? 1.5 : 0.85, d = L ? 0.8 : 0.55;
      if (!home) { w *= 0.9; h *= 0.75; d *= 0.95; }
      else {
        y = L ? 0.35 : 0.6;
        g.add(mesh(new T.BoxGeometry(w + 0.12, 0.05, d + 0.12), mat('wood', '#a57b4a'), 0, y - 0.025, 0, 1, 1, 1, 0.03));
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { g.add(mesh(new T.CylinderGeometry(0.03, 0.03, y, 6), mat('wood', '#8a6236'), c[0] * w * 0.45, y / 2, c[1] * d * 0.45)); });
      }
      cageMesh(g, w, h, d, L ? '#e8e8f0' : '#c9a96a', y);
      g.userData = { seatY: y + 0.06, w: w, d: d, perchY: y + h * 0.35 };
    } else if (k === 'tankS' || k === 'tankL') {
      var TL = k === 'tankL', tw2 = TL ? 0.85 : 0.7, th2 = TL ? 0.62 : 0.5, td2 = TL ? 1.15 : 0.95;
      boxMesh(g, tw2, th2, td2, y, glass(0.16), TL ? '#c9ced6' : '#3a3f4a', '');
      var wb = new T.Mesh(new T.BoxGeometry(tw2 * 0.96, th2 * 0.86, td2 * 0.96), mat('wet', 0x8fd0f0, { transparent: true, opacity: 0.28, depthWrite: false }));
      wb.position.y = y + 0.05 + th2 * 0.43; g.add(wb);
      g.add(mesh(new T.BoxGeometry(tw2 * 0.94, 0.04, td2 * 0.94), '#d9c6a0', 0, y + 0.07, 0));
      if (TL) {
        for (var j2 = 0; j2 < 4; j2++) { var lf2 = mesh(new T.ConeGeometry(0.03, 0.32, 5), j2 % 2 ? '#3f9a4e' : '#5fb85a', -0.25 + j2 * 0.04, y + 0.24, -0.35); g.add(lf2); }
        g.add(mesh(new T.CylinderGeometry(0.03, 0.03, th2 * 0.8, 8), '#e8e8f0', 0.3, y + th2 * 0.45, -0.42));
      }
      g.userData = { seatY: y + 0.04 };
    } else if (k === 'tub') {
      boxMesh(g, 0.75, 0.4, 1.0, y, mat('glass', 0x9ad0f0, { opacity: 0.45, side: T.DoubleSide }), mat('keratin', '#4a8ac8'), home ? 'water' : '');
      g.userData = { seatY: y + 0.05 + (home ? 0.06 : 0) };
    } else if (k === 'steel') {
      boxMesh(g, 0.8, 0.45, 1.05, y, glass(0.22), '#c9ced6', 'water');
      g.userData = { seatY: y + 0.11 };
    } else if (k === 'box') {
      boxMesh(g, 0.55, 0.32, 0.75, y, mat('glass', 0xf2e6c8, { opacity: 0.5, side: T.DoubleSide }), mat('wood', '#c9a96a'), '');
      g.add(mesh(new T.BoxGeometry(0.57, 0.03, 0.77), mat('glass', '#f2e6c8', { opacity: 0.5 }), 0, y + 0.33, 0));
      g.userData = { seatY: y + 0.05 };
    } else {
      boxMesh(g, 0.8, 0.5, 1.05, y, glass(0.22), '#2f2f33', 'soil');
      g.userData = { seatY: y + 0.11 };
    }
    if (!home) wheelBase(g, k === 'cageL' ? 1.05 : 0.85, k === 'cageL' ? 0.85 : (k === 'tankL' ? 1.2 : 1.1), y, true);
    if (!home) g.userData.handleZ = -(k === 'cageL' ? 0.85 : 1.1) / 2 - 0.3;
    return g;
  }
  function buildRoom(scene) {
    var r = new T.Group();
    var wDiff = woodTex(), wBump = woodBumpTex();
    var floorEx = { roughness: 0.46, metalness: 0.0 };
    if (wDiff) floorEx.map = wDiff;
    if (wBump) { floorEx.bumpMap = wBump.bumpMap; floorEx.roughnessMap = wBump.roughnessMap; floorEx.bumpScale = wBump.bumpScale; }
    var floorMat = mat('wood', wDiff ? '#ffffff' : '#d9b88a', floorEx);
    var floor = new T.Mesh(new T.PlaneGeometry(14, 9), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1); floor.receiveShadow = true; floor.castShadow = false; r.add(floor);
    var wallCol = '#f6e7cf';
    var back = mesh(new T.PlaneGeometry(14, 5), mat('matte', wallCol), 0, 2.5, -3.5); r.add(back);
    var lw = mesh(new T.PlaneGeometry(9, 5), mat('matte', '#f1dfc4'), -7, 2.5, 1); lw.rotation.y = Math.PI / 2; r.add(lw);
    var rw = mesh(new T.PlaneGeometry(9, 5), mat('matte', '#f1dfc4'), 7, 2.5, 1); rw.rotation.y = -Math.PI / 2; r.add(rw);
    r.add(mesh(new T.BoxGeometry(14, 0.25, 0.1), mat('wood', '#c9a27a'), 0, 0.12, -3.45));
    var win = new T.Group(); win.position.set(-1.8, 2.5, -3.45);
    win.add(mesh(new T.PlaneGeometry(2.2, 1.6), new T.MeshBasicMaterial({ color: 0xbfe6ff }), 0, 0, 0.01));
    win.add(mesh(new T.BoxGeometry(2.4, 0.1, 0.12), '#fff', 0, 0.85, 0.05));
    win.add(mesh(new T.BoxGeometry(2.4, 0.1, 0.12), '#fff', 0, -0.85, 0.05));
    win.add(mesh(new T.BoxGeometry(0.1, 1.8, 0.12), '#fff', -1.15, 0, 0.05));
    win.add(mesh(new T.BoxGeometry(0.1, 1.8, 0.12), '#fff', 1.15, 0, 0.05));
    win.add(mesh(new T.BoxGeometry(0.06, 1.7, 0.12), '#fff', 0, 0, 0.05));
    win.add(mesh(new T.BoxGeometry(2.3, 0.06, 0.12), '#fff', 0, 0, 0.05));
    r.add(win);
    [[2.2, 2.7, '#ffb7a8'], [3.2, 2.3, '#a8d8ff']].forEach(function (f) {
      var fr = new T.Group(); fr.position.set(f[0], f[1], -3.45);
      fr.add(mesh(new T.BoxGeometry(0.9, 0.7, 0.06), mat('wood', '#8a5a2b'), 0, 0, 0.03));
      fr.add(mesh(new T.PlaneGeometry(0.75, 0.55), new T.MeshBasicMaterial({ color: new T.Color(f[2]) }), 0, 0, 0.07));
      r.add(fr);
    });
    r.add(mesh(new T.BoxGeometry(2.2, 0.08, 0.5), mat('wood', '#b57d4a'), 4.5, 1.7, -3.2));
    [['#e74c3c', 0], ['#3498db', 0.18], ['#f1c40f', 0.36]].forEach(function (b) {
      r.add(mesh(new T.BoxGeometry(0.14, 0.5, 0.35), b[0], 3.9 + b[1], 1.99, -3.2));
    });
    var rugOuterTex = fabricTex({ style: 'rug', color: '#eab5a8', repeat: [3, 3] });
    var rugInnerTex = fabricTex({ style: 'rug', color: '#fff0e6', repeat: [2, 2] });
    var rug = mesh(new T.CylinderGeometry(2.3, 2.3, 0.03, 40), texMat('fabric', '#eab5a8', rugOuterTex), 0, 0.02, 0.4); r.add(rug);
    r.add(mesh(new T.CylinderGeometry(1.7, 1.7, 0.04, 40), texMat('fabric', '#fff0e6', rugInnerTex), 0, 0.03, 0.4));
    var bed = new T.Group(); bed.position.set(-3.6, 0, -1.8);
    var bedTex = fabricTex({ style: 'weave', color: '#7da7d9', repeat: [2, 2] });
    bed.add(mesh(new T.CylinderGeometry(0.95, 1.0, 0.28, 28), texMat('fabric', '#7da7d9', bedTex), 0, 0.14, 0, 1, 1, 1, 0.03));
    bed.add(mesh(new T.CylinderGeometry(0.75, 0.75, 0.2, 28), mat('fabric', '#fff5e0'), 0, 0.28, 0));
    r.add(bed);
    var bowl1 = mesh(new T.CylinderGeometry(0.28, 0.2, 0.16, 20), mat('metal', '#e8e8f0'), 3.2, 0.08, -1.3, 1, 1, 1, 0.06);
    bowl1.add(mesh(sph(0.22), mat('matte', '#8b5a2b'), 0, 0.09, 0, 1, 0.35, 1));
    var bowl2 = mesh(new T.CylinderGeometry(0.28, 0.2, 0.16, 20), mat('metal', '#e8e8f0'), 3.2, 0.08, -0.6, 1, 1, 1, 0.06);
    bowl2.add(mesh(new T.CylinderGeometry(0.22, 0.22, 0.02, 20), mat('wet', '#6fc3ff'), 0, 0.07, 0));
    r.add(bowl1); r.add(bowl2); r.userData.water = bowl2;
    var pot = mesh(new T.CylinderGeometry(0.4, 0.3, 0.55, 16), '#c0714a', 5.4, 0.28, -2.6, 1, 1, 1, 0.04);
    [[0, 0.55, 0], [0.2, 0.75, 0.1], [-0.2, 0.7, -0.1]].forEach(function (q) { pot.add(mesh(sph(0.3), '#4caf50', q[0], q[1], q[2], 1, 1.2, 1)); });
    r.add(pot);
    r.add(mesh(sph(0.16), '#e74c3c', 1.6, 0.16, 2.2, 1, 1, 1, 0.08));
    var sofa = new T.Group(); sofa.position.set(-1.2, 0, -2.7);
    var sofaSeatTex = fabricTex({ style: 'weave', color: '#9fb8a1', repeat: [3, 2] });
    var sofaBackTex = fabricTex({ style: 'weave', color: '#8aa58d', repeat: [3, 2] });
    sofa.add(mesh(new T.BoxGeometry(2.8, 0.55, 1.0), texMat('fabric', '#9fb8a1', sofaSeatTex), 0, 0.3, 0, 1, 1, 1, 0.02));
    sofa.add(mesh(new T.BoxGeometry(2.8, 0.9, 0.3), texMat('fabric', '#8aa58d', sofaBackTex), 0, 0.75, -0.4, 1, 1, 1, 0.02));
    r.add(sofa);
    var toy = new T.Group(); toy.position.set(-1.9, 0, 1.9);
    toy.add(mesh(new T.IcosahedronGeometry(0.24, 1), '#4fc1a6', 0, 0.24, 0, 1, 1, 1, 0.05));
    [[0.2, 0.3, 0.1], [-0.15, 0.35, 0.15], [0.05, 0.42, -0.18], [-0.1, 0.18, -0.2]].forEach(function (q) { toy.add(mesh(sph(0.05), '#2a6b5a', q[0], q[1], q[2])); });
    toy.visible = false; r.add(toy); r.userData.toy = toy;
    var scr = new T.Group(); scr.position.set(-2.9, 0, -0.6); scr.rotation.y = 0.7;
    var ramp = mesh(new T.BoxGeometry(0.7, 0.08, 1.2), mat('wood', '#c9a070'), 0, 0.32, 0, 1, 1, 1, 0.03); ramp.rotation.x = -0.5; scr.add(ramp);
    for (var si = 0; si < 7; si++) { var ln = mesh(new T.BoxGeometry(0.66, 0.012, 0.03), mat('wood', '#8a6236'), 0, 0.37 + (si - 3) * 0.075, (si - 3) * -0.14); ln.rotation.x = -0.5; scr.add(ln); }
    scr.add(mesh(new T.BoxGeometry(0.72, 0.06, 1.15), mat('wood', '#a57b4a'), 0, 0.03, 0.05));
    scr.visible = false; r.add(scr); r.userData.scr = scr;
    r.userData.bowl = bowl1; r.userData.food = bowl1.children[bowl1.children.length - 1];
    r.userData.bed = bed;
    var hp = { x: -3.6, z: -1.8 };
    function homeAt(gp) { gp.position.set(hp.x, 0, hp.z); gp.visible = false; r.add(gp); return gp; }
    r.userData.cageS = homeAt(container('cageSHome')); r.userData.cageL = homeAt(container('cageLHome'));
    r.userData.tub = homeAt(container('tubHome')); r.userData.box = homeAt(container('boxHome')); r.userData.terra = homeAt(container('terraHome'));
    var perch = new T.Group(); perch.position.set(-1.6, 0, -1.9);
    perch.add(mesh(new T.CylinderGeometry(0.35, 0.4, 0.06, 16), mat('wood', '#8a6236'), 0, 0.03, 0));
    perch.add(mesh(new T.CylinderGeometry(0.035, 0.035, 1.0, 8), mat('wood', '#a57b4a'), 0, 0.5, 0));
    var bar2 = mesh(new T.CylinderGeometry(0.03, 0.03, 0.8, 8), mat('wood', '#a57b4a'), 0, 1.0, 0); bar2.rotation.z = Math.PI / 2; perch.add(bar2);
    perch.visible = false; r.add(perch); r.userData.perch = perch;
    var uvb = new T.Group(); uvb.position.set(-3.6, 0, -1.8);
    uvb.add(mesh(new T.CylinderGeometry(0.02, 0.02, 1.6, 6), mat('metal', '#3a3a42'), 0.75, 0.8, -0.5));
    var arm = mesh(new T.CylinderGeometry(0.018, 0.018, 0.75, 6), mat('metal', '#3a3a42'), 0.4, 1.6, -0.5); arm.rotation.z = Math.PI / 2; uvb.add(arm);
    uvb.add(mesh(new T.ConeGeometry(0.16, 0.18, 14, 1, true), mat('metal', '#c9c9cf', { side: T.DoubleSide }), 0.05, 1.5, -0.5));
    uvb.add(new T.Mesh(new T.SphereGeometry(0.07, 10, 8), new T.MeshBasicMaterial({ color: 0xd9c8ff })).translateX(0.05).translateY(1.45).translateZ(-0.5));
    uvb.visible = false; r.add(uvb); r.userData.uvb = uvb;
    var stp = new T.Group(); stp.position.set(-2.2, 0, 0.2); stp.rotation.y = 0.65;
    stp.add(mesh(new T.BoxGeometry(0.9, 0.42, 1.25), mat('fabric', '#e8833a'), 0, 0.62, 0, 1, 1, 1, 0.03));
    stp.add(mesh(new T.BoxGeometry(0.8, 0.06, 1.15), mat('fabric', '#fff3e0'), 0, 0.84, 0));
    var shood = new T.Mesh(new T.SphereGeometry(0.5, 14, 8, 0, Math.PI, 0, Math.PI / 2), mat('fabric', '#c96a2a', { side: T.DoubleSide }));
    shood.scale.set(0.95, 0.8, 0.85); shood.position.set(0, 0.83, -0.45); shood.rotation.y = Math.PI; stp.add(shood);
    [[-0.42, 0.5], [0.42, 0.5], [-0.42, -0.5], [0.42, -0.5]].forEach(function (w) {
      var wh = mesh(new T.TorusGeometry(0.15, 0.05, 8, 16), mat('keratin', '#22252b'), w[0] * 1.05, 0.18, w[1]); wh.rotation.y = Math.PI / 2; stp.add(wh);
      stp.add(mesh(new T.CylinderGeometry(0.02, 0.02, 0.36, 6), mat('metal', '#3a3f4a'), w[0], 0.36, w[1]));
    });
    var shd = mesh(new T.CylinderGeometry(0.025, 0.025, 0.9, 8), mat('metal', '#3a3f4a'), 0, 1.15, -0.85); shd.rotation.z = Math.PI / 2; stp.add(shd);
    stp.visible = false; r.add(stp); r.userData.stroller = stp;
    var feeders = [];
    var fBodyMat = mat('keratin', '#f8f6f2', { side: T.DoubleSide });
    var fLidMat = mat('keratin', '#e8833a', { side: T.DoubleSide });
    var fSteelMat = mat('metal', '#c5ced8', { side: T.DoubleSide });
    var fHopperMat = mat('glass', 0xeaf6ff, { opacity: 0.42, side: T.DoubleSide });
    var fKibbleMat = mat('matte', '#a3652e', { side: T.DoubleSide });
    for (var fi = 0; fi < 5; fi++) {
      var fg = new T.Group();
      fg.position.set(1.95 + fi * 0.62, 0, -2.35);
      fg.add(mesh(new T.CylinderGeometry(0.22, 0.25, 0.42, 14), fBodyMat, 0, 0.21, 0, 1, 1, 1, 0.03));
      fg.add(mesh(new T.CylinderGeometry(0.19, 0.20, 0.42, 14), fHopperMat, 0, 0.62, 0));
      var kib = new T.Mesh(new T.CylinderGeometry(0.16, 0.17, 0.36, 12), fKibbleMat);
      kib.position.set(0, 0.59, 0); fg.add(kib);
      fg.add(mesh(new T.CylinderGeometry(0.21, 0.21, 0.07, 14), fLidMat, 0, 0.85, 0, 1, 1, 1, 0.02));
      fg.add(mesh(new T.CylinderGeometry(0.19, 0.16, 0.08, 12), fSteelMat, 0, 0.04, 0.22, 1, 1, 1, 0.02));
      var ledMat = new T.MeshBasicMaterial({ color: 0x39d98a });
      fg.add(new T.Mesh(sph(0.032), ledMat).translateY(0.32).translateZ(0.225));
      fg.visible = false;
      r.add(fg);
      feeders.push({ group: fg, kibble: kib, ledMat: ledMat });
    }
    r.userData.feeders = feeders;
    scene.add(r); return r;
  }
  function heartGeo() {
    var sh = new T.Shape();
    sh.moveTo(0, -0.5); sh.bezierCurveTo(-0.9, 0.1, -0.5, 0.9, 0, 0.45); sh.bezierCurveTo(0.5, 0.9, 0.9, 0.1, 0, -0.5);
    return new T.ShapeGeometry(sh);
  }
  function snackMesh(id) {
    var g = new T.Group();
    if (id === 'bone' || id === 'dental' || id === 'cdental') {
      var c = id === 'bone' ? '#f5ecd8' : (id === 'dental' ? '#7fc98a' : '#9bd0ef');
      var b = new T.CapsuleGeometry(0.035, 0.22, 4, 8); b.rotateZ(Math.PI / 2); g.add(mesh(b, c, 0, 0.04, 0, 1, 1, 1, 0.08));
      [-1, 1].forEach(function (sd) { g.add(mesh(sph(0.05), c, sd * 0.14, 0.05, 0.03, 1, 1, 1, 0.06)); g.add(mesh(sph(0.05), c, sd * 0.14, 0.05, -0.03, 1, 1, 1, 0.06)); });
    } else if (id === 'jerky') {
      g.add(mesh(new T.BoxGeometry(0.28, 0.03, 0.1), '#8a3b22', 0, 0.02, 0, 1, 1, 1, 0.08));
    } else if (id === 'catgrass') {
      g.add(mesh(new T.CylinderGeometry(0.1, 0.08, 0.1, 12), '#d98a5a', 0, 0.05, 0, 1, 1, 1, 0.05));
      for (var k = 0; k < 7; k++) { var bl = mesh(new T.ConeGeometry(0.015, 0.2, 4), '#5fbf4a', Math.cos(k) * 0.05, 0.18, Math.sin(k) * 0.05); bl.rotation.z = Math.cos(k * 2) * 0.3; g.add(bl); }
    } else if (id === 'puree') {
      var tube = new T.CylinderGeometry(0.035, 0.035, 0.28, 10); tube.rotateZ(Math.PI / 2);
      g.add(mesh(tube, '#ffffff', 0, 0.04, 0, 1, 1, 1, 0.08)); g.add(mesh(sph(0.05), '#e3a07a', 0.17, 0.035, 0, 1, 0.6, 1));
    } else if (id === 'sunseed') {
      for (var q = 0; q < 5; q++) { var sd2 = mesh(sph(0.03), q % 2 ? '#3a3a3e' : '#5a5a60', Math.cos(q * 1.3) * 0.06, 0.02, Math.sin(q * 1.3) * 0.05, 0.7, 0.4, 1.4, 0.1); sd2.rotation.y = q; g.add(sd2); }
    } else if (id === 'mineral') {
      g.add(mesh(new T.CylinderGeometry(0.05, 0.05, 0.22, 10), '#e8e2d0', 0, 0.11, 0, 1, 1, 1, 0.06)); g.add(mesh(new T.CylinderGeometry(0.008, 0.008, 0.12, 4), '#a57b4a', 0, 0.27, 0));
    } else if (id === 'millet') {
      var st = new T.CylinderGeometry(0.008, 0.008, 0.3, 4); st.rotateZ(Math.PI / 2); g.add(mesh(st, '#c9a96a', 0, 0.03, 0));
      for (var m2 = 0; m2 < 8; m2++) g.add(mesh(sph(0.025), '#f2d36a', -0.1 + m2 * 0.025, 0.04, (m2 % 2 ? 1 : -1) * 0.012));
    } else if (id === 'fruit' || id === 'leaf') {
      if (id === 'fruit') for (var f2 = 0; f2 < 3; f2++) g.add(mesh(new T.BoxGeometry(0.05, 0.05, 0.05), f2 ? '#fff3d0' : '#e74c3c', (f2 - 1) * 0.07, 0.025, 0, 1, 1, 1, 0.08));
      else { var lf = mesh(sph(0.1), '#5fa84a', 0, 0.015, 0, 1, 0.12, 1.6, 0.06); g.add(lf); g.add(mesh(sph(0.06), '#4f9a3c', 0.07, 0.02, 0.05, 1, 0.12, 1.4)); }
    } else if (id === 'shrimp') {
      var sh = mesh(new T.TorusGeometry(0.05, 0.022, 6, 12, Math.PI * 1.3), '#ef8a4a', 0, 0.025, 0, 1, 1, 1, 0.08); sh.rotation.x = Math.PI / 2; g.add(sh);
    } else if (id === 'worm' || id === 'mealworm' || id === 'superworm' || id === 'silkworm' || id === 'waxworm' || id === 'bsfl' || id === 'nightcrawler') {
      var wc = { worm: '#d98a8a', mealworm: '#d9a85a', superworm: '#b8823a', silkworm: '#f2efe6', waxworm: '#f3e6c8', bsfl: '#5a5048', nightcrawler: '#b8606a' }[id];
      var ws = { superworm: 1.4, mealworm: 0.9, waxworm: 0.8, bsfl: 0.75, nightcrawler: 1.8 }[id] || 1.1;
      var wg = new T.CapsuleGeometry(0.02 * ws, 0.14 * ws, 4, 8); wg.rotateZ(Math.PI / 2);
      var wm = mesh(wg, wc, 0, 0.022 * ws, 0, 1, 1, 1, 0.08); g.add(wm);
      for (var b2 = 0; b2 < 4; b2++) wm.add(mesh(new T.TorusGeometry(0.021 * ws, 0.004, 4, 10), '#7a5a3a', (-0.05 + b2 * 0.033) * ws, 0, 0, 1, 1, 1).rotateY(Math.PI / 2));
    } else if (id === 'bloodworm') {
      for (var r3 = 0; r3 < 3; r3++) { var bwm = mesh(new T.CapsuleGeometry(0.007, 0.08, 3, 6), '#c0392b', (r3 - 1) * 0.03, 0.01, 0); bwm.rotation.x = Math.PI / 2; bwm.rotation.z = r3 * 0.6; g.add(bwm); }
    } else if (id === 'brine') {
      for (var r4 = 0; r4 < 6; r4++) g.add(mesh(sph(0.015), '#f4a08a', Math.cos(r4) * 0.04, 0.012, Math.sin(r4 * 1.7) * 0.04));
    } else if (id === 'krill') {
      var kr = mesh(new T.TorusGeometry(0.04, 0.016, 6, 12, Math.PI * 1.3), '#e8704a', 0, 0.02, 0, 1, 1, 1, 0.08); kr.rotation.x = Math.PI / 2; g.add(kr);
    } else if (id === 'algae') {
      g.add(mesh(new T.CylinderGeometry(0.06, 0.06, 0.012, 12), '#4f9a3c', 0, 0.01, 0, 1, 1, 1, 0.08));
    } else if (id === 'cricket') {
      g.add(mesh(new T.CapsuleGeometry(0.018, 0.07, 4, 8).rotateX(Math.PI / 2), '#6a4a2a', 0, 0.025, 0, 1, 1, 1, 0.08));
      g.add(mesh(sph(0.02), '#4a3220', 0, 0.028, 0.055, 1, 1, 1, 0.08));
      [-1, 1].forEach(function (sd) {
        var hl = mesh(new T.CylinderGeometry(0.005, 0.004, 0.08, 4), '#5a3a22', sd * 0.022, 0.035, -0.02); hl.rotation.x = 1.1; hl.rotation.z = sd * 0.5; g.add(hl);
        var an = mesh(new T.CylinderGeometry(0.0025, 0.0025, 0.09, 3), '#4a3220', sd * 0.01, 0.05, 0.1); an.rotation.x = 1.2; an.rotation.z = sd * 0.25; g.add(an);
      });
      for (var cd = 0; cd < 6; cd++) g.add(mesh(sph(0.005), '#ffffff', Math.cos(cd * 2.1) * 0.012, 0.045, -0.03 + cd * 0.012));
    } else if (id === 'dubia') {
      g.add(mesh(sph(0.06), '#5a3a22', 0, 0.025, 0, 0.8, 0.35, 1.2, 0.08));
    } else {
      g.add(mesh(new T.CylinderGeometry(0.07, 0.07, 0.03, 12), id === 'cbiscuit' ? '#e8b35a' : '#c98a3a', 0, 0.02, 0, 1, 1, 1, 0.08));
    }
    return g;
  }

  function tongsMesh() {
    var g = new T.Group(), c = mat('metal', '#c9ced6');
    [-1, 1].forEach(function (sd) {
      var a = mesh(new T.BoxGeometry(0.014, 0.01, 0.46), c, sd * 0.014, 0, 0.23, 1, 1, 1, 0.08); a.rotation.y = -sd * 0.03; g.add(a);
      g.add(mesh(new T.BoxGeometry(0.02, 0.014, 0.12), mat('keratin', '#2f7de1'), sd * 0.02, 0, 0.4));
    });
    g.add(mesh(new T.TorusGeometry(0.018, 0.006, 4, 10), c, 0, 0, 0.47).rotateY(Math.PI / 2));
    return g;
  }
  function feedProp(style, kind, snackId) {
    var g = new T.Group(), food = new T.Group(), canned = kind === 'canned', i;
    if (style === 'tongs') {
      g.add(tongsMesh());
      var it = snackMesh(snackId || (canned ? 'nightcrawler' : 'cricket')); it.position.y = -0.025; food.add(it); g.add(food);
    } else if (style === 'flake') {
      for (i = 0; i < 12; i++) {
        var a = i * 2.4, r = 0.03 + (i % 4) * 0.035, fl;
        if (snackId) { fl = snackMesh(snackId); fl.scale.setScalar(0.55); }
        else if (canned) { fl = mesh(new T.TorusGeometry(0.022, 0.009, 5, 10, Math.PI * 1.3), '#f29a8a', 0, 0, 0); fl.rotation.x = Math.PI / 2; }
        else fl = mesh(new T.CylinderGeometry(0.022, 0.022, 0.004, 6), ['#e8833a', '#f6c343', '#c0392b', '#7fb34a'][i % 4], 0, 0, 0);
        fl.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); fl.rotation.y = a; food.add(fl);
      }
      g.add(food);
    } else if (style === 'dish' || style === 'float') {
      var fw = style === 'float';
      g.add(mesh(new T.CylinderGeometry(fw ? 0.3 : 0.18, fw ? 0.28 : 0.14, fw ? 0.06 : 0.07, 20), mat('keratin', fw ? '#4a8ac8' : '#f2e6c8'), 0, fw ? 0.03 : 0.035, 0, 1, 1, 1, 0.06));
      if (fw) g.add(mesh(new T.CylinderGeometry(0.27, 0.27, 0.02, 20), mat('wet', '#8fd0f0', { transparent: true, opacity: 0.8 }), 0, 0.055, 0));
      for (i = 0; i < 9; i++) {
        var b = i * 2.2, rr = 0.02 + (i % 3) * (fw ? 0.07 : 0.04), pc;
        if (fw && canned) { pc = mesh(new T.TorusGeometry(0.03, 0.012, 5, 10, Math.PI * 1.3), '#ef8a4a', 0, 0, 0); pc.rotation.x = Math.PI / 2; }
        else if (fw) { pc = mesh(new T.CapsuleGeometry(0.012, 0.04, 3, 6), '#b8783a', 0, 0, 0); pc.rotation.z = Math.PI / 2; }
        else if (canned) pc = mesh(new T.BoxGeometry(0.035, 0.035, 0.035), ['#e74c3c', '#7fc98a', '#f2a53a'][i % 3], 0, 0, 0);
        else pc = mesh(sph(0.02), ['#e8833a', '#7fb34a', '#f2d36a'][i % 3], 0, 0, 0);
        pc.position.set(Math.cos(b) * rr, fw ? 0.07 : 0.075, Math.sin(b) * rr); pc.rotation.y = b; food.add(pc);
      }
      g.add(food);
    } else {
      g.add(mesh(new T.CylinderGeometry(0.28, 0.2, 0.16, 20), mat('metal', '#e8e8f0'), 0, 0.08, 0, 1, 1, 1, 0.06));
      food = mesh(sph(0.22), canned ? '#d98a7a' : '#8b5a2b', 0, 0.17, 0, 1, 0.35, 1); g.add(food);
    }
    g.userData = { style: style, food: food };
    return g;
  }

  /* ---------- 公園 / 椰林大廳 野生鳥類 NPC 族群 ---------- */
  // 包含：小麻雀群（飛來飛去、落地、砂浴）、鴿子群（地板走路點頭）、
  // 朱頸環鳩/珠頸斑鳩、地瓜/黑冠麻鷺（招牌扭脖子＋衝刺吃蚯蚓）、綠繡眼群、白頭翁群
  var WILD_BIRD_INFO = {
    sparrow: { name: '麻雀', scale: 0.72 },
    pigeon: { name: '鴿子', scale: 0.92 },
    spotted_dove: { name: '珠頸斑鳩', scale: 0.88 },
    night_heron: { name: '地瓜（黑冠麻鷺）', scale: 0.88 },
    white_eye: { name: '綠繡眼', scale: 0.62 },
    bulbul: { name: '白頭翁', scale: 0.80 }
  };

  function wbRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function wbAngDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function buildWildBirdMesh(species, variant) {
    return withMatKind('fur', function () { return buildWildBirdMeshInner(species, variant); });
  }
  function buildWildBirdMeshInner(species, variant) {
    var rootG = new T.Group();
    var info = WILD_BIRD_INFO[species] || WILD_BIRD_INFO.sparrow;
    var sc = info.scale;
    var bodyPivot = new T.Group();
    rootG.add(bodyPivot);
    var U = {
      species: species,
      scale: sc,
      body: bodyPivot,
      head: null,
      wingL: null,
      wingR: null,
      tail: null,
      legL: null,
      legR: null,
      neckLower: null,
      neckUpper: null,
      worm: null,
      dustPuffs: null
    };

    var sh = new T.Mesh(new T.CircleGeometry(0.18 * sc, 12), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    rootG.add(sh);
    U.shadow = sh;

    var wbTorsoG = sculptedTorsoGeo({ sp: 'bird', bcs: 5, muscle: 0 });
    var wbTuftG = teardropTuftGeo({ segs: 8 });

    function addEyes(headG, r, ex, ey, ez, irisC, ringC, lidC) {
      [-1, 1].forEach(function (sd) {
        if (ringC) {
          var rg = new T.Mesh(new T.TorusGeometry(r * 1.48, r * 0.42, 6, 14), mat('fur', ringC));
          rg.position.set(sd * ex, ey, ez);
          rg.rotation.y = sd * Math.PI / 2;
          headG.add(rg);
        }
        var built = buildLayeredEye({
          radius: r * (irisC ? 1.18 : 1.05),
          side: sd,
          sp: 'bird',
          pupilShape: 'round',
          irisCol: irisC || '#241c18',
          lidCol: lidC || null,
          x: sd * ex,
          y: ey,
          z: ez
        });
        built.group.rotation.y = sd * 0.58;
        headG.add(built.group);
        if (built.eyelids) {
          built.eyelids.rotation.y = sd * 0.58;
          headG.add(built.eyelids);
        }
      });
    }

    function addLegs(legH, xOff, col) {
      var legM = mat('keratin', col);
      [-1, 1].forEach(function (sd) {
        var lg = new T.Group();
        lg.position.set(sd * xOff, legH, 0.01);
        lg.add(mesh(new T.CylinderGeometry(0.011, 0.014, legH, 7), legM, 0, -legH * 0.5, 0));
        // 三前趾與後趾立體鳥爪
        [-0.28, 0, 0.28].forEach(function (ta) {
          var toe = mesh(new T.CylinderGeometry(0.005, 0.004, 0.056, 5), legM, Math.sin(ta) * 0.022, -legH + 0.005, 0.026);
          toe.rotation.x = Math.PI / 2;
          toe.rotation.z = -ta;
          lg.add(toe);
        });
        var backToe = mesh(new T.CylinderGeometry(0.005, 0.004, 0.032, 5), legM, 0, -legH + 0.006, -0.018);
        backToe.rotation.x = Math.PI / 2;
        lg.add(backToe);
        rootG.add(lg);
        if (sd < 0) U.legL = lg; else U.legR = lg;
      });
    }

    function addWings(wx, wy, wz, wLen, wThick, mainC, tipC, barC) {
      [-1, 1].forEach(function (sd) {
        var wp = sculptedBirdWing({
          side: sd,
          wThick: wThick,
          wHeight: wLen * 1.12,
          wLen: wLen * 1.32,
          mainCol: mainC,
          secCol: mainC,
          tipCol: tipC || mainC,
          barCol: barC,
          doubleBar: species === 'pigeon',
          primaries: 3
        });
        wp.position.set(sd * wx, wy, wz);
        bodyPivot.add(wp);
        if (sd < 0) U.wingL = wp; else U.wingR = wp;
      });
    }

    function addTailFan(px, py, pz, rx, w, l, col, tipCol, feathers) {
      var tg = new T.Group();
      tg.position.set(px, py, pz);
      var fan = sculptedTailFan({ width: w, length: l, col: col, tipCol: tipCol, feathers: feathers || 5 });
      fan.rotation.x = -Math.PI / 2;
      tg.add(fan);
      tg.rotation.x = rx;
      bodyPivot.add(tg);
      U.tail = tg;
      return tg;
    }

    if (species === 'night_heron') {
      // 地瓜（黑冠麻鷺）：紅棕色壯碩流線身體、黑冠與長飾羽、長黃綠腳、多節可扭動脖子與蚯蚓
      var legH = 0.27;
      addLegs(legH, 0.068, '#95ac4a');
      bodyPivot.position.set(0, legH + 0.09, 0);
      U.bodyBaseY = bodyPivot.position.y;

      bodyPivot.add(mesh(wbTorsoG, '#9e502a', 0, 0.03, -0.01, 0.145, 0.155, 0.215));
      bodyPivot.add(mesh(sph(0.128), '#d9b186', 0, -0.018, 0.068, 0.84, 0.82, 0.94));
      // 腹部縱斑紋
      [-0.04, 0, 0.04].forEach(function (sx) {
        bodyPivot.add(mesh(new T.BoxGeometry(0.014, 0.12, 0.02), '#7a4222', sx, -0.02, 0.165));
      });
      addWings(0.118, 0.055, -0.025, 0.145, 0.042, '#7d3e20', '#25272e', null);
      addTailFan(0, 0.02, -0.185, -0.18, 0.10, 0.16, '#4c2c1b', '#2b1b12', 5);

      // 多節脖子（支援招牌 S 型扭脖子！）
      var neckLo = new T.Group(); neckLo.position.set(0, 0.09, 0.13);
      neckLo.add(mesh(new T.CylinderGeometry(0.054, 0.074, 0.145, 10), '#a6552e', 0, 0.065, 0));
      bodyPivot.add(neckLo); U.neckLower = neckLo;

      var neckUp = new T.Group(); neckUp.position.set(0, 0.125, 0.01);
      neckUp.add(mesh(new T.CylinderGeometry(0.044, 0.056, 0.138, 10), '#ac5a32', 0, 0.062, 0));
      neckLo.add(neckUp); U.neckUpper = neckUp;

      var headH = new T.Group(); headH.position.set(0, 0.125, 0.015);
      headH.add(mesh(sph(0.072), '#a6552e', 0, 0.01, 0, 0.92, 0.94, 1.14));
      // 黑冠與後腦流線黑色長飾羽
      headH.add(mesh(sph(0.066), '#1d1f24', 0, 0.042, -0.008, 0.92, 0.62, 1.14));
      var cr1 = mesh(wbTuftG, '#1d1f24', 0, 0.048, -0.092, 0.022, 0.145, 0.016);
      cr1.rotation.x = -Math.PI / 2 + 0.30; headH.add(cr1);
      var cr2 = mesh(wbTuftG, '#25272e', 0, 0.032, -0.088, 0.016, 0.115, 0.014);
      cr2.rotation.x = -Math.PI / 2 + 0.44; headH.add(cr2);
      // 臉部藍綠裸皮＋亮黃雙層立體眼
      [-1, 1].forEach(function (sd) {
        headH.add(mesh(sph(0.026), '#4b8c84', sd * 0.044, 0.012, 0.045, 0.7, 0.85, 1.1));
      });
      addEyes(headH, 0.016, 0.055, 0.018, 0.038, '#f5c831', null, '#4b8c84');
      // 粗壯流線鷺嘴
      var beakH = sculptedBeak({ r: 0.025, len: 0.145, hooked: false, upperCol: '#3d4538', lowerCol: '#c9b763' });
      beakH.position.set(0, 0.004, 0.068);
      headH.add(beakH);
      // 咬住的粉紅蚯蚓（衝刺吃東西時顯示）
      var worm = new T.Group(); worm.position.set(0, -0.01, 0.18); worm.visible = false;
      worm.add(mesh(new T.CylinderGeometry(0.01, 0.01, 0.06, 6), '#e87d8b', 0, -0.02, 0.01).rotateZ(0.35));
      worm.add(mesh(new T.CylinderGeometry(0.009, 0.009, 0.06, 6), '#f094a0', 0.018, -0.06, 0.02).rotateZ(-0.4));
      worm.add(mesh(new T.CylinderGeometry(0.008, 0.007, 0.05, 6), '#e87d8b', 0.002, -0.1, 0.025).rotateZ(0.3));
      headH.add(worm); U.worm = worm;

      neckUp.add(headH); U.head = headH;
    } else {
      // 小麻雀、鴿子、珠頸斑鳩、綠繡眼、白頭翁
      var legH2 = species === 'pigeon' || species === 'spotted_dove' ? 0.12 : 0.095;
      var legCol = species === 'pigeon' || species === 'spotted_dove' ? '#d96464' : (species === 'sparrow' ? '#b8886e' : '#4a4642');
      addLegs(legH2, 0.042, legCol);
      bodyPivot.position.set(0, legH2 + 0.075, 0);
      U.bodyBaseY = bodyPivot.position.y;

      if (species === 'sparrow') {
        bodyPivot.add(mesh(wbTorsoG, '#a67245', 0, 0.015, 0, 0.106, 0.104, 0.136));
        bodyPivot.add(mesh(sph(0.094), '#efe4d2', 0, -0.02, 0.036, 0.92, 0.84, 1.04));
        addWings(0.086, 0.032, -0.008, 0.094, 0.03, '#8f5c34', '#52331a', '#ead6b5');
        addTailFan(0, 0.015, -0.122, 0.22, 0.076, 0.125, '#6e4728', '#4f321c', 5);

        var headS = new T.Group(); headS.position.set(0, 0.105, 0.088);
        headS.add(mesh(sph(0.076), '#f7f4ec', 0, 0, 0, 0.98, 0.96, 1.02));
        // 栗棕色頭頂帽
        headS.add(mesh(sph(0.078), '#753d21', 0, 0.024, -0.008, 0.98, 0.72, 1.02));
        // 麻雀招牌黑臉頰斑點＋黑喉結
        [-1, 1].forEach(function (sd) {
          headS.add(mesh(sph(0.022), '#1b1b20', sd * 0.066, -0.014, 0.01, 0.55, 0.8, 0.95));
        });
        headS.add(mesh(sph(0.028), '#1d1d22', 0, -0.048, 0.052, 0.95, 0.85, 0.65));
        addEyes(headS, 0.014, 0.058, 0.012, 0.038, null, null, '#753d21');
        var beakS = sculptedBeak({ r: 0.019, len: 0.058, hooked: false, upperCol: '#2f2822', lowerCol: '#3d342c' });
        beakS.position.set(0, -0.008, 0.064);
        headS.add(beakS);
        bodyPivot.add(headS); U.head = headS;

        // 砂浴揚塵微粒群
        var puffs = [];
        for (var dp = 0; dp < 4; dp++) {
          var pm = new T.Mesh(sph(0.045), new T.MeshBasicMaterial({ color: 0xe2cc9e, transparent: true, opacity: 0.6 }));
          pm.visible = false;
          rootG.add(pm);
          puffs.push({ m: pm, ph: dp * 0.25 });
        }
        U.dustPuffs = puffs;
      } else if (species === 'pigeon') {
        var pv = variant % 3;
        var pBody = pv === 0 ? '#7f8f9e' : (pv === 1 ? '#5d6772' : '#cfd6dc');
        var pHead = pv === 0 ? '#586675' : (pv === 1 ? '#454d56' : '#657382');
        var pWing = pv === 0 ? '#97a6b5' : (pv === 1 ? '#707b87' : '#8f9ca8');
        bodyPivot.add(mesh(wbTorsoG, pBody, 0, 0.025, 0, 0.118, 0.120, 0.168));
        // 澎澎鴿胸與虹彩頸環
        bodyPivot.add(mesh(sph(0.095), pHead, 0, 0.04, 0.085, 0.88, 0.92, 0.88));
        bodyPivot.add(mesh(new T.TorusGeometry(0.064, 0.016, 6, 14), '#4aa37a', 0, 0.095, 0.095).rotateX(Math.PI / 2 - 0.25));
        bodyPivot.add(mesh(new T.TorusGeometry(0.068, 0.013, 6, 14), '#815ea8', 0, 0.075, 0.1).rotateX(Math.PI / 2 - 0.25));
        addWings(0.100, 0.042, -0.012, 0.114, 0.034, pWing, '#2b3038', '#22262c');
        addTailFan(0, 0.018, -0.152, -0.08, 0.096, 0.155, '#687582', '#252930', 5);

        var headP = new T.Group(); headP.position.set(0, 0.145, 0.105);
        headP.add(mesh(sph(0.068), pHead, 0, 0, 0, 0.92, 0.95, 1.06));
        addEyes(headP, 0.0125, 0.052, 0.012, 0.032, '#eb8c26', null, pHead);
        var beakP = sculptedBeak({ r: 0.016, len: 0.062, hooked: false, upperCol: '#2e3238', lowerCol: '#383d44', cereCol: '#efeee8' });
        beakP.position.set(0, -0.004, 0.064);
        headP.add(beakP);
        bodyPivot.add(headP); U.head = headP;
      } else if (species === 'spotted_dove') {
        // 朱頸環鳩（珠頸斑鳩）：溫潤灰褐羽、粉灰胸、招牌黑底白珍珠點頸環、長扇尾
        bodyPivot.add(mesh(wbTorsoG, '#8f7868', 0, 0.02, 0, 0.104, 0.106, 0.158));
        bodyPivot.add(mesh(sph(0.094), '#cfa996', 0, 0.022, 0.072, 0.86, 0.9, 0.9));
        // 招牌黑色珠頸環＋白色珍珠斑點
        var collar = new T.Group(); collar.position.set(0, 0.095, 0.082);
        collar.add(mesh(new T.TorusGeometry(0.058, 0.018, 6, 14), '#1f1f24', 0, 0, 0).rotateX(Math.PI / 2 - 0.18));
        for (var ci = 0; ci < 9; ci++) {
          var ca = -Math.PI * 0.78 + (ci / 8) * Math.PI * 1.56;
          collar.add(mesh(sph(0.0095), '#ffffff', Math.sin(ca) * 0.068, (ci % 2 ? 0.008 : -0.006), -Math.cos(ca) * 0.068));
        }
        bodyPivot.add(collar);
        addWings(0.092, 0.036, -0.012, 0.108, 0.03, '#836c5c', '#4a3d35', '#b59d8a');
        addTailFan(0, 0.016, -0.148, -0.05, 0.084, 0.21, '#5c4b40', '#f2f0ea', 5);

        var headD = new T.Group(); headD.position.set(0, 0.145, 0.098);
        headD.add(mesh(sph(0.062), '#8c939e', 0, 0, 0, 0.92, 0.94, 1.06));
        addEyes(headD, 0.0115, 0.048, 0.01, 0.03, '#d97a40', null, '#8c939e');
        var beakD = sculptedBeak({ r: 0.014, len: 0.060, hooked: false, upperCol: '#2c2928', lowerCol: '#383432' });
        beakD.position.set(0, -0.004, 0.058);
        headD.add(beakD);
        bodyPivot.add(headD); U.head = headD;
      } else if (species === 'white_eye') {
        // 綠繡眼：亮黃綠羽、檸檬黃喉部、白腹、招牌雪白眼圈！
        bodyPivot.add(mesh(wbTorsoG, '#7bc034', 0, 0.015, 0, 0.094, 0.094, 0.126));
        bodyPivot.add(mesh(sph(0.086), '#f4f4ec', 0, -0.022, 0.026, 0.88, 0.82, 1.0));
        bodyPivot.add(mesh(sph(0.058), '#f8e046', 0, 0.018, 0.085, 0.85, 0.82, 0.72));
        addWings(0.078, 0.028, -0.008, 0.088, 0.026, '#64a326', '#446b1e', null);
        addTailFan(0, 0.015, -0.112, 0.18, 0.056, 0.115, '#558724', '#3d6319', 5);

        var headW = new T.Group(); headW.position.set(0, 0.095, 0.085);
        headW.add(mesh(sph(0.068), '#7bc034', 0, 0, 0, 0.95, 0.94, 1.04));
        headW.add(mesh(sph(0.045), '#f8e046', 0, -0.032, 0.04, 0.92, 0.72, 0.8));
        addEyes(headW, 0.013, 0.052, 0.01, 0.032, null, '#ffffff', '#7bc034');
        var beakW = sculptedBeak({ r: 0.013, len: 0.060, hooked: false, upperCol: '#2a2a28', lowerCol: '#383834' });
        beakW.position.set(0, -0.005, 0.060);
        headW.add(beakW);
        bodyPivot.add(headW); U.head = headW;
      } else {
        // 白頭翁：招牌雪白後腦枕部、黑頭頂與黑臉頰、橄欖綠翅背、長扇尾
        bodyPivot.add(mesh(wbTorsoG, '#859e40', 0, 0.018, 0, 0.098, 0.098, 0.138));
        bodyPivot.add(mesh(sph(0.090), '#eceae0', 0, -0.02, 0.036, 0.88, 0.84, 1.05));
        addWings(0.084, 0.032, -0.010, 0.098, 0.028, '#6e8832', '#4c5e25', null);
        addTailFan(0, 0.018, -0.132, 0.10, 0.072, 0.175, '#57692d', '#3e4c1f', 5);

        var headB = new T.Group(); headB.position.set(0, 0.115, 0.09);
        headB.add(mesh(sph(0.072), '#1e1f24', 0, 0.004, 0.005, 0.94, 0.96, 1.04));
        // 招牌白色後腦（白頭翁！）
        headB.add(mesh(sph(0.066), '#fafaf6', 0, 0.014, -0.032, 0.92, 0.86, 0.88));
        // 白色小頰斑與白喉
        [-1, 1].forEach(function (sd) {
          headB.add(mesh(sph(0.022), '#f7f7f2', sd * 0.06, -0.018, -0.006, 0.52, 0.72, 0.9));
        });
        headB.add(mesh(sph(0.036), '#f5f4ee', 0, -0.044, 0.04, 0.9, 0.7, 0.78));
        addEyes(headB, 0.0135, 0.056, 0.012, 0.036, null, null, '#1e1f24');
        var beakB = sculptedBeak({ r: 0.015, len: 0.066, hooked: false, upperCol: '#242426', lowerCol: '#323236' });
        beakB.position.set(0, -0.006, 0.064);
        headB.add(beakB);
        bodyPivot.add(headB); U.head = headB;
      }
    }

    U.headBaseY = U.head ? U.head.position.y : 0;
    U.headBaseZ = U.head ? U.head.position.z : 0;
    rootG.scale.setScalar(sc);
    rootG.userData = U;
    return rootG;
  }

  function createWildBirds(opts) {
    opts = opts || {};
    var r = wbRng(opts.seed || 7331);
    var group = new T.Group();
    var birdsGroup = new T.Group();
    group.add(birdsGroup);
    var birds = [];
    var visible = true;
    var avoid = opts.avoid || [];
    var boxes = opts.boxes || [];
    var area = opts.area || { shape: 'circle', radius: 42 };
    var dustPatches = opts.dustPatches || [];

    // 在公園 / 大廳地板加上自然沙土區供麻雀砂浴
    dustPatches.forEach(function (dp) {
      var dg = new T.Group();
      dg.position.set(dp.x, 0, dp.z);
      var outer = new T.Mesh(new T.CircleGeometry((dp.r || 1.5) * 1.16, 18), mat('matte', '#cbb586'));
      outer.rotation.x = -Math.PI / 2; outer.position.y = 0.024; dg.add(outer);
      var inner = new T.Mesh(new T.CircleGeometry(dp.r || 1.5, 18), mat('matte', '#e3cfa0'));
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.028; dg.add(inner);
      group.add(dg);
    });

    function inArea(x, z) {
      if (area.shape === 'rect') {
        return x >= area.x0 && x <= area.x1 && z >= area.z0 && z <= area.z1;
      }
      var rad = area.radius || 42;
      return x * x + z * z <= rad * rad;
    }
    function clearPoint(x, z, pad) {
      pad = pad || 0.7;
      if (!inArea(x, z)) return false;
      for (var i = 0; i < avoid.length; i++) {
        var o = avoid[i], dx = x - o.x, dz = z - o.z, mr = (o.r || 1) + pad;
        if (dx * dx + dz * dz < mr * mr) return false;
      }
      for (var j = 0; j < boxes.length; j++) {
        var b = boxes[j];
        if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return false;
      }
      return true;
    }
    function pickSpot(near, spread) {
      for (var k = 0; k < 28; k++) {
        var x, z;
        if (near) {
          var a = r() * Math.PI * 2, d = 0.8 + Math.sqrt(r()) * (spread || 6);
          x = near.x + Math.cos(a) * d; z = near.z + Math.sin(a) * d;
        } else if (area.shape === 'rect') {
          x = area.x0 + r() * (area.x1 - area.x0);
          z = area.z0 + r() * (area.z1 - area.z0);
        } else {
          var a2 = r() * Math.PI * 2, d2 = 4 + Math.sqrt(r()) * ((area.radius || 42) - 5);
          x = Math.cos(a2) * d2; z = Math.sin(a2) * d2;
        }
        if (clearPoint(x, z, 0.8)) return { x: x, z: z };
      }
      return near ? { x: near.x, z: near.z } : { x: 0, z: 10 };
    }

    var counts = opts.counts || {
      sparrow: 12,
      pigeon: 8,
      spotted_dove: 6,
      night_heron: 3,
      white_eye: 9,
      bulbul: 8
    };
    var floorZones = opts.floorZones || [];

    function pickFloorPoint(prefNear, spread) {
      if (!prefNear && floorZones.length && r() < 0.65) {
        var zc = floorZones[Math.floor(r() * floorZones.length)];
        return pickSpot(zc, zc.r || 7);
      }
      return pickSpot(prefNear, spread);
    }

    var flockAnchors = {};
    function getFlockAnchor(species, flockIdx) {
      var key = species + ':' + flockIdx;
      if (!flockAnchors[key]) flockAnchors[key] = pickFloorPoint(null, 8);
      return flockAnchors[key];
    }

    var speciesOrder = ['sparrow', 'pigeon', 'spotted_dove', 'night_heron', 'white_eye', 'bulbul'];
    speciesOrder.forEach(function (sp) {
      var n = counts[sp] || 0;
      var flockSize = sp === 'night_heron' ? 1 : (sp === 'spotted_dove' ? 3 : 4);
      for (var i = 0; i < n; i++) {
        var flockIdx = Math.floor(i / flockSize);
        var anchor = getFlockAnchor(sp, flockIdx);
        var pos = pickSpot(anchor, sp === 'night_heron' ? 2.5 : 4.2);
        var meshG = buildWildBirdMesh(sp, i);
        meshG.position.set(pos.x, 0, pos.z);
        meshG.rotation.y = r() * Math.PI * 2;
        birdsGroup.add(meshG);

        // 地瓜專屬地板蚯蚓道具
        var groundWorm = null;
        if (sp === 'night_heron') {
          groundWorm = new T.Group();
          groundWorm.add(mesh(new T.CylinderGeometry(0.015, 0.015, 0.09, 6), '#e87d8b', 0, 0.04, 0).rotateZ(0.28));
          groundWorm.add(mesh(new T.CylinderGeometry(0.013, 0.012, 0.08, 6), '#f29aa6', 0.025, 0.09, 0.01).rotateZ(-0.35));
          groundWorm.visible = false;
          birdsGroup.add(groundWorm);
        }

        var b = {
          species: sp,
          name: WILD_BIRD_INFO[sp].name,
          flockId: sp + '-' + flockIdx,
          group: meshG,
          groundWorm: groundWorm,
          state: 'idle',
          timer: 1.5 + r() * 3,
          phase: r() * 12,
          sx: pos.x, sz: pos.z,
          tx: pos.x, tz: pos.z,
          flyT: 0, flyDur: 2.5, flyPeak: 3.2,
          alt: 0,
          wiggleT: 0,
          dustSpot: null
        };

        // 起始狀態錯開，進場馬上就能看到飛翔、落地、砂浴、走路、扭脖子衝刺！
        if (sp === 'sparrow') {
          if (i < 2 && dustPatches.length) {
            var dp0 = dustPatches[i % dustPatches.length];
            var da = r() * Math.PI * 2, dr = r() * (dp0.r || 1.2) * 0.6;
            b.group.position.set(dp0.x + Math.cos(da) * dr, 0, dp0.z + Math.sin(da) * dr);
            b.state = 'dustbath'; b.timer = 4.5 + r() * 3.5; b.dustSpot = dp0;
          } else if (i % 3 === 0) {
            startFly(b, pickFloorPoint(null, 10), 2.4 + r() * 2.5);
            b.flyT = r() * 0.65;
          } else {
            b.state = i % 2 === 0 ? 'hop' : 'peck';
            var hp = pickSpot({ x: pos.x, z: pos.z }, 3.2);
            b.tx = hp.x; b.tz = hp.z; b.timer = 2.2 + r() * 3;
          }
        } else if (sp === 'pigeon' || sp === 'spotted_dove') {
          b.state = i % 3 === 0 ? 'peck' : 'walk';
          var wp = pickSpot({ x: pos.x, z: pos.z }, 5.5);
          b.tx = wp.x; b.tz = wp.z; b.timer = 2.8 + r() * 3.5;
        } else if (sp === 'night_heron') {
          // 讓第一隻地瓜很快就進入扭脖子→衝刺吃蚯蚓，讓玩家立即看得到！
          if (i === 0) {
            startHeronStalk(b, true);
          } else if (i === 1) {
            b.state = 'statue'; b.timer = 2.0;
          } else {
            b.state = 'walk';
            var np = pickFloorPoint(null, 8);
            b.tx = np.x; b.tz = np.z; b.timer = 3.0;
          }
        } else if (sp === 'white_eye' || sp === 'bulbul') {
          if (i % 2 === 0) {
            startFly(b, pickFloorPoint(null, 12), (sp === 'white_eye' ? 2.2 : 2.8) + r() * 2.8);
            b.flyT = r() * 0.7;
          } else {
            b.state = 'hop';
            var fp = pickSpot({ x: pos.x, z: pos.z }, 3.2);
            b.tx = fp.x; b.tz = fp.z; b.timer = 2.0 + r() * 2.8;
          }
        }
        birds.push(b);
      }
    });

    function startFly(b, dest, peak) {
      b.state = 'fly';
      b.sx = b.group.position.x; b.sz = b.group.position.z;
      b.tx = dest.x; b.tz = dest.z;
      var dist = Math.hypot(b.tx - b.sx, b.tz - b.sz);
      var spd = b.species === 'white_eye' ? 5.8 : (b.species === 'bulbul' ? 6.2 : (b.species === 'sparrow' ? 5.2 : 4.8));
      b.flyDur = clamp(dist / spd, 1.4, 5.2);
      b.flyT = 0;
      b.flyPeak = peak || (2.2 + r() * 2.8);
    }

    function startHeronStalk(b, fastWiggle) {
      var p = b.group.position;
      var target = pickSpot({ x: p.x, z: p.z }, 3.2);
      var dx = target.x - p.x, dz = target.z - p.z, d = Math.hypot(dx, dz);
      if (d < 1.5) {
        var ang = r() * Math.PI * 2;
        target = { x: p.x + Math.cos(ang) * 2.4, z: p.z + Math.sin(ang) * 2.4 };
        if (!clearPoint(target.x, target.z, 0.7)) target = pickSpot(null, 8);
      }
      b.tx = target.x; b.tz = target.z;
      if (b.groundWorm) {
        b.groundWorm.position.set(b.tx, 0, b.tz);
        b.groundWorm.visible = true;
      }
      if (fastWiggle) {
        b.state = 'neck_wiggle';
        b.timer = 2.2;
        b.wiggleT = 0;
      } else {
        b.state = 'stalk';
        b.timer = 3.6;
      }
    }

    function pickNextState(b) {
      var sp = b.species, p = b.group.position;
      if (sp === 'sparrow') {
        var roll = r();
        if (dustPatches.length && roll < 0.28) {
          var dp = dustPatches[Math.floor(r() * dustPatches.length)];
          var a = r() * Math.PI * 2, rad = r() * (dp.r || 1.2) * 0.65;
          var dest = { x: dp.x + Math.cos(a) * rad, z: dp.z + Math.sin(a) * rad };
          b.dustSpot = dp;
          if (Math.hypot(dest.x - p.x, dest.z - p.z) > 3.5) {
            startFly(b, dest, 2.0 + r() * 2.0);
            b._afterFly = 'dustbath';
          } else {
            b.state = 'dustbath'; b.timer = 4.5 + r() * 3.0;
          }
        } else if (roll < 0.68) {
          b._afterFly = null;
          startFly(b, pickFloorPoint(null, 10), 2.2 + r() * 2.6);
        } else if (roll < 0.86) {
          b.state = 'hop';
          var hp = pickSpot({ x: p.x, z: p.z }, 3.4);
          b.tx = hp.x; b.tz = hp.z; b.timer = 2.2 + r() * 2.6;
        } else {
          b.state = 'peck'; b.timer = 2.0 + r() * 2.2;
        }
      } else if (sp === 'pigeon') {
        var rollP = r();
        if (rollP < 0.56) {
          b.state = 'walk';
          var wp = pickSpot({ x: p.x, z: p.z }, 6.5);
          b.tx = wp.x; b.tz = wp.z; b.timer = 3.2 + r() * 3.8;
        } else if (rollP < 0.82) {
          b.state = 'peck'; b.timer = 2.2 + r() * 2.4;
        } else if (rollP < 0.94) {
          b.state = 'idle'; b.timer = 2.0 + r() * 2.0;
        } else {
          startFly(b, pickFloorPoint({ x: p.x, z: p.z }, 12), 1.8 + r() * 1.4);
        }
      } else if (sp === 'spotted_dove') {
        var rollD = r();
        if (rollD < 0.46) {
          b.state = 'walk';
          var wd = pickSpot({ x: p.x, z: p.z }, 5.8);
          b.tx = wd.x; b.tz = wd.z; b.timer = 3.0 + r() * 3.5;
        } else if (rollD < 0.72) {
          b.state = 'peck'; b.timer = 2.2 + r() * 2.2;
        } else if (rollD < 0.88) {
          b.state = 'idle'; b.timer = 2.2 + r() * 2.4;
        } else {
          startFly(b, pickFloorPoint(null, 12), 2.2 + r() * 2.0);
        }
      } else if (sp === 'night_heron') {
        if (b.state === 'statue') {
          startHeronStalk(b, false);
        } else if (b.state === 'stalk') {
          b.state = 'neck_wiggle'; b.timer = 2.0 + r() * 0.8; b.wiggleT = 0;
        } else if (b.state === 'neck_wiggle') {
          b.state = 'dash_eat'; b.timer = 2.2;
        } else if (b.state === 'dash_eat') {
          if (b.groundWorm) b.groundWorm.visible = false;
          b.state = 'eat_gulp'; b.timer = 1.6 + r() * 0.6;
        } else if (b.state === 'eat_gulp') {
          b.state = 'walk';
          var nw = pickFloorPoint({ x: p.x, z: p.z }, 8);
          b.tx = nw.x; b.tz = nw.z; b.timer = 3.5 + r() * 2.5;
        } else {
          b.state = 'statue'; b.timer = 2.4 + r() * 2.4;
        }
      } else if (sp === 'white_eye' || sp === 'bulbul') {
        var rollS = r();
        if (rollS < 0.5) {
          startFly(b, pickFloorPoint(null, 14), (sp === 'white_eye' ? 2.0 : 2.6) + r() * 3.0);
        } else if (rollS < 0.82) {
          b.state = 'hop';
          var sh = pickSpot({ x: p.x, z: p.z }, 3.8);
          b.tx = sh.x; b.tz = sh.z; b.timer = 2.0 + r() * 2.5;
        } else {
          b.state = 'peck'; b.timer = 1.8 + r() * 2.0;
        }
      }
    }

    function animateBird(b, t, dt) {
      var g = b.group, U = g.userData, st = b.state, sp = b.species;
      var body = U.body, head = U.head, wL = U.wingL, wR = U.wingR, lL = U.legL, lR = U.legR, tail = U.tail;
      var ph = b.phase;
      // 基礎還原
      body.position.y = U.bodyBaseY;
      body.rotation.x = 0; body.rotation.z = 0;
      body.scale.set(1, 1, 1);
      if (head) { head.position.y = U.headBaseY; head.position.z = U.headBaseZ; head.rotation.set(0, 0, 0); }
      if (wL) { wL.rotation.set(0, 0, 0.06); }
      if (wR) { wR.rotation.set(0, 0, -0.06); }
      if (lL) lL.rotation.x = 0;
      if (lR) lR.rotation.x = 0;
      if (tail) tail.rotation.x = sp === 'sparrow' ? 0.22 : (sp === 'white_eye' ? 0.18 : 0.05);
      if (U.neckLower) { U.neckLower.rotation.set(0, 0, 0); U.neckLower.position.x = 0; }
      if (U.neckUpper) { U.neckUpper.rotation.set(0, 0, 0); U.neckUpper.position.x = 0; }
      if (U.worm) U.worm.visible = false;
      if (U.dustPuffs) U.dustPuffs.forEach(function (dp) { dp.m.visible = false; });

      if (st === 'fly') {
        var flapRate = sp === 'white_eye' ? 28 : (sp === 'sparrow' ? 25 : (sp === 'bulbul' ? 21 : 16));
        var fl = Math.sin(t * flapRate + ph) * 0.95;
        if (wL) wL.rotation.z = 0.65 + fl;
        if (wR) wR.rotation.z = -0.65 - fl;
        body.rotation.x = 0.24;
        if (lL) lL.rotation.x = 0.9;
        if (lR) lR.rotation.x = 0.9;
      } else if (st === 'dustbath') {
        // 小麻雀砂浴：貼地蹲低、膨毛、左右翻滾抖翅、揚起細沙微粒！
        body.position.y = U.bodyBaseY * 0.42;
        body.scale.set(1.22, 0.92, 1.15);
        body.rotation.z = Math.sin(t * 22 + ph) * 0.52;
        body.rotation.x = 0.15 + Math.sin(t * 14 + ph) * 0.12;
        var df = Math.abs(Math.sin(t * 26 + ph));
        if (wL) wL.rotation.z = 0.45 + df * 0.65;
        if (wR) wR.rotation.z = -0.45 - df * 0.65;
        if (head) { head.rotation.z = Math.sin(t * 16 + ph) * 0.3; head.rotation.x = 0.22; }
        if (lL) lL.rotation.x = Math.sin(t * 24 + ph) * 0.5;
        if (lR) lR.rotation.x = -Math.sin(t * 24 + ph) * 0.5;
        if (U.dustPuffs) {
          U.dustPuffs.forEach(function (dp, di) {
            var u = (t * 1.1 + dp.ph + ph * 0.1) % 1;
            var ang = di * Math.PI * 0.5 + t * 1.8;
            dp.m.visible = true;
            dp.m.position.set(Math.cos(ang) * (0.12 + u * 0.24), 0.04 + u * 0.26, Math.sin(ang) * (0.12 + u * 0.24));
            dp.m.scale.setScalar(0.6 + u * 1.1);
            if (dp.m.material) dp.m.material.opacity = 0.65 * (1 - u);
          });
        }
      } else if (st === 'hop') {
        var hopU = Math.abs(Math.sin(t * 9.5 + ph));
        body.position.y = U.bodyBaseY + hopU * 0.095;
        body.rotation.x = hopU * 0.16;
        if (lL) lL.rotation.x = -hopU * 0.45;
        if (lR) lR.rotation.x = -hopU * 0.45;
        if (head) head.rotation.y = Math.sin(t * 3.2 + ph) * 0.28;
        if (tail) tail.rotation.x += Math.sin(t * 9.5 + ph) * 0.16;
      } else if (st === 'walk') {
        var wSpd = sp === 'night_heron' ? 6.5 : 10.5;
        var ws = Math.sin(t * wSpd + ph);
        if (lL) lL.rotation.x = ws * 0.58;
        if (lR) lR.rotation.x = -ws * 0.58;
        body.position.y = U.bodyBaseY + Math.abs(ws) * 0.018;
        if (sp === 'pigeon' || sp === 'spotted_dove') {
          // 鴿子與斑鳩經典走路點頭！
          var bob = Math.sin(t * wSpd * 2 + ph);
          if (head) { head.position.z = U.headBaseZ + bob * 0.032; head.rotation.x = bob * 0.16; }
        } else if (sp === 'night_heron' && U.neckLower && U.neckUpper) {
          U.neckLower.rotation.x = 0.24;
          U.neckUpper.rotation.x = -0.14;
        }
      } else if (st === 'peck') {
        var pk = Math.pow(Math.max(0, Math.sin(t * 7.5 + ph)), 2);
        body.rotation.x = 0.25 + pk * 0.42;
        if (head) head.rotation.x = 0.3 + pk * 0.55;
        if (tail) tail.rotation.x += pk * 0.25;
      } else if (st === 'statue' && sp === 'night_heron') {
        // 地瓜裝木頭：縮起脖子圓滾滾像烤地瓜！
        body.position.y = U.bodyBaseY - 0.02;
        body.rotation.x = -0.18;
        if (U.neckLower) { U.neckLower.rotation.x = -0.32; }
        if (U.neckUpper) { U.neckUpper.rotation.x = 0.42; }
        if (head) { head.rotation.y = Math.sin(t * 0.7 + ph) * 0.14; }
      } else if (st === 'stalk' && sp === 'night_heron') {
        var ss = Math.sin(t * 4.2 + ph);
        if (lL) lL.rotation.x = ss * 0.42;
        if (lR) lR.rotation.x = -ss * 0.42;
        body.rotation.x = 0.28;
        if (U.neckLower) U.neckLower.rotation.x = 0.35;
        if (U.neckUpper) U.neckUpper.rotation.x = -0.12;
      } else if (st === 'neck_wiggle' && sp === 'night_heron') {
        // 地瓜招牌動作：S 型左右扭脖子鎖定獵物！！
        b.wiggleT += dt;
        var wt = b.wiggleT * 10.5;
        body.rotation.x = 0.34;
        body.rotation.z = Math.sin(wt) * 0.06;
        if (U.neckLower) {
          U.neckLower.rotation.x = 0.36;
          U.neckLower.rotation.z = Math.sin(wt) * 0.44;
          U.neckLower.position.x = Math.sin(wt) * 0.025;
        }
        if (U.neckUpper) {
          U.neckUpper.rotation.x = -0.16;
          U.neckUpper.rotation.z = -Math.sin(wt - 0.55) * 0.58;
          U.neckUpper.position.x = Math.sin(wt + 0.5) * 0.032;
        }
        if (head) {
          head.rotation.z = Math.sin(wt - 0.95) * 0.26;
          head.rotation.y = Math.sin(wt) * 0.18;
          head.rotation.x = 0.18;
        }
        if (wL) wL.rotation.z = 0.18;
        if (wR) wR.rotation.z = -0.18;
      } else if (st === 'dash_eat' && sp === 'night_heron') {
        // 地瓜衝刺吃東西：高速狂奔＋伸長脖子低頭猛啄！
        var ds = Math.sin(t * 22 + ph);
        if (lL) lL.rotation.x = ds * 0.95;
        if (lR) lR.rotation.x = -ds * 0.95;
        body.position.y = U.bodyBaseY + Math.abs(ds) * 0.035;
        var distW = Math.hypot(b.tx - g.position.x, b.tz - g.position.z);
        var lunge = distW < 0.7 ? 1 : 0;
        body.rotation.x = lunge ? 0.72 : 0.48;
        if (U.neckLower) U.neckLower.rotation.x = lunge ? 0.65 : 0.45;
        if (U.neckUpper) U.neckUpper.rotation.x = lunge ? 0.25 : -0.08;
        if (wL) wL.rotation.z = 0.42 + Math.sin(t * 18) * 0.18;
        if (wR) wR.rotation.z = -0.42 - Math.sin(t * 18) * 0.18;
      } else if (st === 'eat_gulp' && sp === 'night_heron') {
        // 叼起蚯蚓抬頭吞下！
        var gp = Math.sin(t * 9 + ph);
        body.rotation.x = -0.12;
        if (U.neckLower) U.neckLower.rotation.x = -0.18;
        if (U.neckUpper) U.neckUpper.rotation.x = -0.12 + gp * 0.14;
        if (head) head.rotation.x = -0.25 + gp * 0.22;
        if (U.worm) {
          U.worm.visible = b.timer > 0.55;
          U.worm.rotation.z = Math.sin(t * 24) * 0.45;
        }
      } else {
        // idle / 咕咕叫
        body.scale.y = 1 + Math.sin(t * 3 + ph) * 0.035;
        if (head) {
          head.rotation.y = Math.sin(t * 1.4 + ph) * 0.35;
          if (sp === 'spotted_dove' || sp === 'pigeon') {
            head.rotation.x = Math.max(0, Math.sin(t * 3.5 + ph)) * 0.18;
          }
        }
      }

      // 飛行高度與陰影縮放
      g.position.y = b.alt;
      if (U.shadow) {
        U.shadow.position.y = 0.025 - b.alt / U.scale;
        var ss2 = clamp(1 - b.alt * 0.14, 0.28, 1);
        U.shadow.scale.set(ss2, ss2, 1);
      }
      if (b.groundWorm && b.groundWorm.visible) {
        b.groundWorm.rotation.y = Math.sin(t * 10 + ph) * 0.8;
        b.groundWorm.position.y = Math.max(0, Math.sin(t * 6 + ph) * 0.015);
      }
    }

    function setVisible(v) {
      var next = !!v;
      visible = next;
      birdsGroup.visible = next;
      for (var i = 0; i < birds.length; i++) {
        var b = birds[i];
        b.group.visible = next;
        if (b.groundWorm) {
          if (!next) {
            b._wormWasVis = !!b.groundWorm.visible;
            b.groundWorm.visible = false;
          } else if (b._wormWasVis) {
            b.groundWorm.visible = true;
            b._wormWasVis = false;
          }
        }
      }
      return visible;
    }

    function update(t, dt) {
      if (!visible) return;
      dt = Math.min(0.1, dt || 0.016);
      for (var i = 0; i < birds.length; i++) {
        var b = birds[i], g = b.group, sp = b.species;
        if (b.state === 'fly') {
          b.flyT += dt / b.flyDur;
          var u = clamp(b.flyT, 0, 1);
          var nx = b.sx + (b.tx - b.sx) * u;
          var nz = b.sz + (b.tz - b.sz) * u;
          var dx = b.tx - b.sx, dz = b.tz - b.sz;
          if (dx * dx + dz * dz > 1e-4) {
            g.rotation.y += wbAngDiff(Math.atan2(dx, dz), g.rotation.y) * Math.min(1, dt * 8);
          }
          g.position.x = nx; g.position.z = nz;
          b.alt = Math.sin(u * Math.PI) * b.flyPeak;
          if (u >= 1) {
            b.alt = 0;
            if (b._afterFly === 'dustbath') {
              b._afterFly = null;
              b.state = 'dustbath'; b.timer = 4.5 + r() * 3.0;
            } else {
              b.state = (sp === 'pigeon' || sp === 'spotted_dove') ? 'walk' : 'hop';
              var lp = pickSpot({ x: g.position.x, z: g.position.z }, 3.0);
              b.tx = lp.x; b.tz = lp.z; b.timer = 2.0 + r() * 2.6;
            }
          }
        } else {
          b.alt = 0;
          b.timer -= dt;
          if (b.state === 'walk' || b.state === 'hop' || b.state === 'stalk' || b.state === 'dash_eat') {
            var mx = b.tx - g.position.x, mz = b.tz - g.position.z, md = Math.hypot(mx, mz);
            var stopD = b.state === 'stalk' ? 1.45 : (b.state === 'dash_eat' ? 0.28 : 0.18);
            if (md > stopD) {
              var spd = b.state === 'dash_eat' ? 5.6 : (b.state === 'stalk' ? 0.72 : (b.state === 'hop' ? 1.35 : (sp === 'night_heron' ? 1.0 : 1.15)));
              var step = Math.min(md - stopD * 0.5, spd * dt);
              var candX = g.position.x + mx / md * step, candZ = g.position.z + mz / md * step;
              if (clearPoint(candX, candZ, 0.45) || b.state === 'dash_eat') {
                g.position.x = candX; g.position.z = candZ;
              } else {
                b.timer = 0;
              }
              g.rotation.y += wbAngDiff(Math.atan2(mx, mz), g.rotation.y) * Math.min(1, dt * (b.state === 'dash_eat' ? 14 : 7));
            } else {
              b.timer = 0;
            }
          } else if (b.state === 'neck_wiggle') {
            var wx = b.tx - g.position.x, wz = b.tz - g.position.z;
            if (wx * wx + wz * wz > 1e-4) {
              g.rotation.y += wbAngDiff(Math.atan2(wx, wz), g.rotation.y) * Math.min(1, dt * 10);
            }
          }
          if (b.timer <= 0) pickNextState(b);
        }
        animateBird(b, t, dt);
      }
    }

    return {
      group: group,
      birdsGroup: birdsGroup,
      birds: birds,
      dustPatches: dustPatches,
      update: update,
      setVisible: setVisible,
      isVisible: function () { return visible; }
    };
  }

  /* ---------- 椰林大廳 / 公園 / 草地 / 森林 野生松鼠 NPC 族群（台灣赤腹松鼠） ---------- */
  var WILD_SQUIRREL_PALETTES = [
    { name: '赤腹松鼠', back: '#7b5836', head: '#87623d', belly: '#c66235', cheek: '#b6895b', tail: '#69492c', tailFluff: '#a88055', ear: '#634429' },
    { name: '紅褐赤腹松鼠', back: '#8a5632', head: '#966039', belly: '#d16a38', cheek: '#c4915e', tail: '#744526', tailFluff: '#ba8958', ear: '#6d4022' },
    { name: '淺棕赤腹松鼠', back: '#8e6b46', head: '#9a7650', belly: '#c97142', cheek: '#ccb085', tail: '#765637', tailFluff: '#c29e70', ear: '#6f5133' }
  ];

  function buildWildSquirrelMesh(variant) {
    return withMatKind('fur', function () { return buildWildSquirrelMeshInner(variant); });
  }
  function buildWildSquirrelMeshInner(variant) {
    var pal = WILD_SQUIRREL_PALETTES[(variant || 0) % WILD_SQUIRREL_PALETTES.length];
    var rootG = new T.Group();
    var bodyPivot = new T.Group();
    bodyPivot.position.set(0, 0.14, 0);
    rootG.add(bodyPivot);

    // 圓潤身軀＋招牌赤紅腹部
    var torso = mesh(sph(0.115), pal.back, 0, 0.01, 0, 0.88, 0.86, 1.38, 0.04);
    bodyPivot.add(torso);
    bodyPivot.add(mesh(sph(0.095), pal.belly, 0, -0.025, 0.015, 0.78, 0.72, 1.18));
    // 圓滾滾後臀
    bodyPivot.add(mesh(sph(0.095), pal.back, 0, 0.005, -0.105, 0.94, 0.92, 0.92, 0.035));

    // 頭部＋鼓鼓頰囊＋圓耳朵＋閃亮黑眼＋小鼻頭
    var head = new T.Group();
    head.position.set(0, 0.075, 0.145);
    bodyPivot.add(head);
    head.add(mesh(sph(0.088), pal.head, 0, 0, 0, 0.96, 0.92, 1.05, 0.04));
    // 吻部與小鼻頭
    head.add(mesh(sph(0.042), pal.cheek, 0, -0.018, 0.076, 1.0, 0.82, 0.96));
    head.add(mesh(sph(0.018), mat('wet', '#261a16'), 0, -0.004, 0.112, 1.15, 0.85, 0.85));
    // 兩側臉頰與眼睛
    [-1, 1].forEach(function (sd) {
      head.add(mesh(sph(0.034), pal.cheek, sd * 0.056, -0.022, 0.042, 0.95, 0.82, 0.9));
      var eye = mesh(sph(0.021), mat('eye', '#14100e'), sd * 0.062, 0.024, 0.056, 0.9, 1.05, 0.85);
      eye.add(mesh(sph(0.008), mat('eye', '#ffffff'), sd * 0.005, 0.008, 0.014));
      head.add(eye);
      // 豎起圓耳＋耳內淡粉棕
      var ear = new T.Group();
      ear.position.set(sd * 0.054, 0.074, -0.01);
      ear.rotation.z = -sd * 0.22;
      ear.add(mesh(sph(0.03), pal.ear, 0, 0.018, 0, 0.72, 1.18, 0.56, 0.04));
      ear.add(mesh(sph(0.018), pal.cheek, 0, 0.014, 0.008, 0.65, 0.98, 0.4));
      head.add(ear);
    });

    // 可愛小橡實（啃果實狀態顯示在前爪間）
    var acorn = new T.Group();
    acorn.position.set(0, -0.032, 0.135);
    acorn.add(mesh(sph(0.032), mat('wood', '#c4863c'), 0, -0.008, 0, 0.85, 1.05, 0.85, 0.04));
    acorn.add(mesh(new T.SphereGeometry(0.034, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), mat('wood', '#6d4724'), 0, 0.006, 0));
    acorn.add(mesh(new T.CylinderGeometry(0.005, 0.006, 0.022, 6), mat('wood', '#52341a'), 0, 0.042, 0));
    acorn.visible = false;
    bodyPivot.add(acorn);

    // 四肢
    function makeLimb(x, y, z, isFront) {
      var lg = new T.Group();
      lg.position.set(x, y, z);
      lg.add(mesh(new T.CapsuleGeometry(isFront ? 0.022 : 0.032, isFront ? 0.048 : 0.052, 4, 8), pal.back, 0, -0.036, 0, 1, 1, isFront ? 1 : 1.15, 0.035));
      lg.add(mesh(sph(isFront ? 0.022 : 0.028), pal.cheek, 0, -0.074, isFront ? 0.016 : 0.028, 0.9, 0.6, 1.35));
      bodyPivot.add(lg);
      return lg;
    }
    var pawFL = makeLimb(-0.068, -0.045, 0.095, true);
    var pawFR = makeLimb(0.068, -0.045, 0.095, true);
    var legBL = makeLimb(-0.078, -0.045, -0.09, false);
    var legBR = makeLimb(0.078, -0.045, -0.09, false);

    // 招牌澎湃 S 型大尾巴（多層蓬鬆毛球向上捲起）
    var tailPivot = new T.Group();
    tailPivot.position.set(0, 0.035, -0.155);
    bodyPivot.add(tailPivot);
    var tSegs = [
      { y: 0.04, z: -0.055, r: 0.062, sx: 0.9, sy: 1.05, sz: 1.05, c: pal.tail },
      { y: 0.12, z: -0.095, r: 0.076, sx: 0.96, sy: 1.12, sz: 1.08, c: pal.tail },
      { y: 0.21, z: -0.085, r: 0.084, sx: 1.0, sy: 1.16, sz: 1.1, c: pal.tailFluff },
      { y: 0.295, z: -0.035, r: 0.076, sx: 0.96, sy: 1.08, sz: 1.14, c: pal.tailFluff },
      { y: 0.345, z: 0.032, r: 0.056, sx: 0.88, sy: 0.92, sz: 1.08, c: pal.tail }
    ];
    tSegs.forEach(function (ts) {
      tailPivot.add(mesh(sph(ts.r), ts.c, 0, ts.y, ts.z, ts.sx, ts.sy, ts.sz, 0.035));
    });

    var sc = 0.86 + ((variant || 0) % 3) * 0.06;
    rootG.scale.setScalar(sc);
    rootG.userData = {
      species: 'squirrel',
      name: pal.name,
      scale: sc,
      body: bodyPivot,
      bodyBaseY: bodyPivot.position.y,
      head: head,
      headBaseY: head.position.y,
      headBaseZ: head.position.z,
      acorn: acorn,
      pawFL: pawFL,
      pawFR: pawFR,
      legBL: legBL,
      legBR: legBR,
      tail: tailPivot
    };
    return rootG;
  }

  function createWildSquirrels(opts) {
    opts = opts || {};
    var r = wbRng(opts.seed || 9127);
    var group = new T.Group();
    var squirrelsGroup = new T.Group();
    group.add(squirrelsGroup);
    var squirrels = [];
    var visible = true;
    var avoid = opts.avoid || [];
    var boxes = opts.boxes || [];
    var area = opts.area || { shape: 'circle', radius: 48 };
    var zones = opts.zones || [];
    var trees = (opts.trees || []).filter(function (tr) { return tr && typeof tr.x === 'number' && typeof tr.z === 'number'; });
    var count = opts.count != null ? opts.count : 8;

    function inArea(x, z) {
      if (area.shape === 'rect') {
        return x >= area.x0 && x <= area.x1 && z >= area.z0 && z <= area.z1;
      }
      var rad = area.radius || 48;
      return x * x + z * z <= rad * rad;
    }
    function clearPoint(x, z, pad) {
      pad = pad || 0.6;
      if (!inArea(x, z)) return false;
      for (var i = 0; i < avoid.length; i++) {
        var o = avoid[i], dx = x - o.x, dz = z - o.z, mr = (o.r || 1) + pad;
        if (dx * dx + dz * dz < mr * mr) return false;
      }
      for (var j = 0; j < boxes.length; j++) {
        var b = boxes[j];
        if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad) return false;
      }
      return true;
    }
    function pickSpot(near, spread) {
      for (var k = 0; k < 28; k++) {
        var x, z;
        if (near) {
          var a = r() * Math.PI * 2, d = 0.9 + Math.sqrt(r()) * (spread || 6);
          x = near.x + Math.cos(a) * d; z = near.z + Math.sin(a) * d;
        } else if (zones.length && r() < 0.72) {
          var zc = zones[Math.floor(r() * zones.length)];
          var za = r() * Math.PI * 2, zd = 0.8 + Math.sqrt(r()) * (zc.r || 7);
          x = zc.x + Math.cos(za) * zd; z = zc.z + Math.sin(za) * zd;
        } else if (area.shape === 'rect') {
          x = area.x0 + r() * (area.x1 - area.x0);
          z = area.z0 + r() * (area.z1 - area.z0);
        } else {
          var a2 = r() * Math.PI * 2, d2 = 4 + Math.sqrt(r()) * ((area.radius || 48) - 5);
          x = Math.cos(a2) * d2; z = Math.sin(a2) * d2;
        }
        if (clearPoint(x, z, 0.7)) return { x: x, z: z };
      }
      return near ? { x: near.x, z: near.z } : { x: 2, z: 6 };
    }
    function pickNearbyTree(x, z) {
      if (!trees.length) return null;
      var cands = [];
      for (var ti = 0; ti < trees.length; ti++) {
        var tr = trees[ti];
        if (!inArea(tr.x, tr.z)) continue;
        var dd = Math.hypot(tr.x - x, tr.z - z);
        if (dd <= 16) cands.push(tr);
      }
      if (!cands.length) cands = trees;
      return cands[Math.floor(r() * cands.length)] || null;
    }

    function startTreeClimb(sq, immediate) {
      var tr = pickNearbyTree(sq.group.position.x, sq.group.position.z);
      if (!tr) return false;
      var ang = r() * Math.PI * 2;
      var rad = (tr.r || 0.35) + 0.08;
      sq.tree = {
        x: tr.x, z: tr.z, r: rad,
        ang: ang,
        topY: Math.min(tr.h || 3.4, 2.2 + r() * 1.4),
        sideSign: r() < 0.5 ? 1 : -1
      };
      sq.tx = tr.x + Math.cos(ang) * rad;
      sq.tz = tr.z + Math.sin(ang) * rad;
      if (immediate) {
        sq.group.position.set(sq.tx, 0.8 + r() * 1.0, sq.tz);
        sq.group.rotation.y = Math.atan2(sq.tree.x - sq.tx, sq.tree.z - sq.tz);
        sq.climbY = sq.group.position.y;
        sq.state = 'climb_up';
        sq.timer = 2.2 + r() * 1.5;
      } else {
        sq.state = 'to_tree';
        sq.timer = 5.5;
      }
      return true;
    }

    for (var i = 0; i < count; i++) {
      var pos = pickSpot(null, 8);
      var meshG = buildWildSquirrelMesh(i);
      meshG.position.set(pos.x, 0, pos.z);
      meshG.rotation.y = r() * Math.PI * 2;
      squirrelsGroup.add(meshG);
      var sq = {
        species: 'squirrel',
        name: meshG.userData.name || '赤腹松鼠',
        group: meshG,
        state: 'scamper',
        timer: 2.0 + r() * 2.5,
        phase: r() * 12,
        tx: pos.x, tz: pos.z,
        tree: null,
        climbY: 0
      };
      // 起始狀態錯開：立刻看到奔跑、啃橡實、豎起尾巴警戒與爬樹！
      if (i % 4 === 0 && trees.length) {
        startTreeClimb(sq, true);
      } else if (i % 4 === 1) {
        sq.state = 'nibble';
        sq.timer = 3.2 + r() * 3.0;
      } else if (i % 4 === 2) {
        sq.state = 'alert';
        sq.timer = 2.0 + r() * 2.0;
      } else {
        sq.state = 'scamper';
        var wp = pickSpot({ x: pos.x, z: pos.z }, 7.5);
        sq.tx = wp.x; sq.tz = wp.z;
        sq.timer = 3.0 + r() * 2.8;
      }
      squirrels.push(sq);
    }

    function pickNextState(sq) {
      var g = sq.group, roll = r();
      if (sq.state === 'to_tree') {
        sq.climbY = 0.08;
        if (sq.tree) {
          g.position.set(sq.tree.x + Math.cos(sq.tree.ang) * sq.tree.r, sq.climbY, sq.tree.z + Math.sin(sq.tree.ang) * sq.tree.r);
          g.rotation.y = Math.atan2(sq.tree.x - g.position.x, sq.tree.z - g.position.z);
        }
        sq.state = 'climb_up';
        sq.timer = 3.5;
        return;
      }
      if (sq.state === 'climb_up') {
        sq.state = 'perch_tree';
        sq.timer = 2.0 + r() * 2.4;
        return;
      }
      if (sq.state === 'perch_tree') {
        sq.state = 'climb_down';
        sq.timer = 3.5;
        return;
      }
      if (sq.state === 'climb_down') {
        sq.climbY = 0;
        g.position.y = 0;
        sq.tree = null;
        var out = pickSpot({ x: g.position.x, z: g.position.z }, 6.5);
        sq.tx = out.x; sq.tz = out.z;
        sq.state = 'scamper';
        sq.timer = 2.8 + r() * 2.4;
        return;
      }
      if (trees.length && roll < 0.24 && startTreeClimb(sq, false)) return;
      if (roll < 0.56) {
        var np = pickSpot({ x: g.position.x, z: g.position.z }, 8.0);
        sq.tx = np.x; sq.tz = np.z;
        sq.state = 'scamper';
        sq.timer = 2.6 + r() * 3.2;
      } else if (roll < 0.80) {
        sq.state = 'nibble';
        sq.timer = 2.8 + r() * 3.4;
      } else {
        sq.state = 'alert';
        sq.timer = 1.6 + r() * 2.2;
      }
    }

    function animateSquirrel(sq, t) {
      var g = sq.group, U = g.userData, ph = sq.phase, st = sq.state;
      var body = U.body, head = U.head, tail = U.tail, acorn = U.acorn;
      var pFL = U.pawFL, pFR = U.pawFR, lBL = U.legBL, lBR = U.legBR;
      body.position.y = U.bodyBaseY;
      body.rotation.set(0, 0, 0);
      head.position.set(0, U.headBaseY, U.headBaseZ);
      head.rotation.set(0, 0, 0);
      tail.rotation.set(0, 0, 0);
      pFL.rotation.set(0, 0, 0); pFR.rotation.set(0, 0, 0);
      lBL.rotation.set(0, 0, 0); lBR.rotation.set(0, 0, 0);
      if (acorn) acorn.visible = false;

      if (st === 'scamper' || st === 'to_tree') {
        var bnd = Math.sin(t * 16 + ph);
        var hop = Math.abs(bnd);
        body.position.y = U.bodyBaseY + hop * 0.085;
        body.rotation.x = bnd * 0.22;
        pFL.rotation.x = -0.65 * bnd;
        pFR.rotation.x = -0.65 * bnd;
        lBL.rotation.x = 0.72 * bnd;
        lBR.rotation.x = 0.72 * bnd;
        tail.rotation.x = -0.58 + bnd * 0.28;
        tail.rotation.z = Math.sin(t * 9 + ph) * 0.14;
      } else if (st === 'nibble') {
        body.position.y = U.bodyBaseY + 0.055;
        body.rotation.x = -0.78;
        head.rotation.x = 0.68 + Math.sin(t * 15 + ph) * 0.14;
        head.rotation.y = Math.sin(t * 3.5 + ph) * 0.12;
        pFL.rotation.x = -1.15 + Math.sin(t * 15 + ph) * 0.12;
        pFR.rotation.x = -1.15 - Math.sin(t * 15 + ph) * 0.12;
        pFL.rotation.z = 0.28;
        pFR.rotation.z = -0.28;
        lBL.rotation.x = 0.72;
        lBR.rotation.x = 0.72;
        tail.rotation.x = 0.45 + Math.sin(t * 4.5 + ph) * 0.08;
        tail.rotation.z = Math.sin(t * 3.2 + ph) * 0.1;
        if (acorn) {
          acorn.visible = true;
          acorn.position.set(0, -0.02 + Math.sin(t * 15 + ph) * 0.008, 0.155);
          acorn.rotation.x = 0.78;
        }
      } else if (st === 'alert') {
        body.position.y = U.bodyBaseY + 0.05;
        body.rotation.x = -0.66;
        head.rotation.x = 0.56;
        head.rotation.y = Math.sin(t * 4.2 + ph) * 0.48;
        pFL.rotation.x = -0.7; pFR.rotation.x = -0.7;
        lBL.rotation.x = 0.62; lBR.rotation.x = 0.62;
        // 招牌警戒甩尾
        tail.rotation.x = 0.32 + Math.sin(t * 14 + ph) * 0.34;
        tail.rotation.z = Math.sin(t * 11 + ph) * 0.24;
      } else if (st === 'climb_up' || st === 'climb_down' || st === 'perch_tree') {
        var dirUp = st !== 'climb_down';
        body.rotation.x = st === 'perch_tree' ? -1.28 : (dirUp ? -1.42 : 1.42);
        head.rotation.x = st === 'perch_tree' ? 0.55 : (dirUp ? 0.45 : -0.35);
        if (st === 'perch_tree') head.rotation.y = Math.sin(t * 2.6 + ph) * 0.52;
        var cl = st === 'perch_tree' ? 0 : Math.sin(t * 18 + ph);
        pFL.rotation.x = cl * 0.55; pFR.rotation.x = -cl * 0.55;
        lBL.rotation.x = -cl * 0.55; lBR.rotation.x = cl * 0.55;
        tail.rotation.x = st === 'perch_tree' ? (0.15 + Math.sin(t * 10 + ph) * 0.25) : -0.35;
        tail.rotation.z = Math.sin(t * 8 + ph) * 0.18;
      }
    }

    function setVisible(v) {
      visible = !!v;
      squirrelsGroup.visible = visible;
      for (var i = 0; i < squirrels.length; i++) squirrels[i].group.visible = visible;
      return visible;
    }

    function update(t, dt) {
      if (!visible) return;
      dt = Math.min(0.1, dt || 0.016);
      for (var i = 0; i < squirrels.length; i++) {
        var sq = squirrels[i], g = sq.group;
        sq.timer -= dt;
        if (sq.state === 'scamper' || sq.state === 'to_tree') {
          g.position.y = 0;
          var mx = sq.tx - g.position.x, mz = sq.tz - g.position.z, md = Math.hypot(mx, mz);
          var stopD = sq.state === 'to_tree' ? 0.26 : 0.22;
          if (md > stopD) {
            var spd = sq.state === 'to_tree' ? 3.2 : 2.75;
            var step = Math.min(md - stopD * 0.4, spd * dt);
            var nx = g.position.x + mx / md * step, nz = g.position.z + mz / md * step;
            if (sq.state === 'to_tree' || clearPoint(nx, nz, 0.42)) {
              g.position.x = nx; g.position.z = nz;
            } else {
              sq.timer = 0;
            }
            g.rotation.y += wbAngDiff(Math.atan2(mx, mz), g.rotation.y) * Math.min(1, dt * 11);
          } else {
            sq.timer = 0;
          }
        } else if (sq.state === 'climb_up' && sq.tree) {
          sq.climbY += dt * 1.45;
          sq.tree.ang += dt * 0.55 * sq.tree.sideSign;
          g.position.x = sq.tree.x + Math.cos(sq.tree.ang) * sq.tree.r;
          g.position.z = sq.tree.z + Math.sin(sq.tree.ang) * sq.tree.r;
          g.position.y = Math.min(sq.tree.topY, sq.climbY);
          g.rotation.y = Math.atan2(sq.tree.x - g.position.x, sq.tree.z - g.position.z);
          if (sq.climbY >= sq.tree.topY) sq.timer = 0;
        } else if (sq.state === 'perch_tree' && sq.tree) {
          g.position.x = sq.tree.x + Math.cos(sq.tree.ang) * sq.tree.r;
          g.position.z = sq.tree.z + Math.sin(sq.tree.ang) * sq.tree.r;
          g.position.y = sq.climbY;
          // 停駐樹幹時面向樹幹緊貼（+Z 朝樹心，搭配 body.rotation.x < 0 讓肚皮與四肢貼緊樹皮）
          g.rotation.y = Math.atan2(sq.tree.x - g.position.x, sq.tree.z - g.position.z);
        } else if (sq.state === 'climb_down' && sq.tree) {
          sq.climbY -= dt * 1.65;
          sq.tree.ang -= dt * 0.45 * sq.tree.sideSign;
          g.position.x = sq.tree.x + Math.cos(sq.tree.ang) * sq.tree.r;
          g.position.z = sq.tree.z + Math.sin(sq.tree.ang) * sq.tree.r;
          g.position.y = Math.max(0, sq.climbY);
          // 頭朝下爬樹時 +Z 朝外側，搭配 body.rotation.x > 0 (+1.42) 讓頭部朝下且肚皮與四肢緊貼樹幹（-Z 朝樹心）
          g.rotation.y = Math.atan2(g.position.x - sq.tree.x, g.position.z - sq.tree.z);
          if (sq.climbY <= 0.04) { sq.climbY = 0; g.position.y = 0; sq.timer = 0; }
        } else {
          g.position.y = 0;
        }
        if (sq.timer <= 0) pickNextState(sq);
        animateSquirrel(sq, t);
      }
    }

    return {
      group: group,
      squirrelsGroup: squirrelsGroup,
      squirrels: squirrels,
      update: update,
      setVisible: setVisible,
      isVisible: function () { return visible; }
    };
  }

  // ===== 共用渲染管線與光影基底（Phase 1） =====
  function getQuality() { return renderQuality; }
  function setQuality(q) {
    if (q === 'realistic' || q === 'toon') renderQuality = q;
    return renderQuality;
  }

  function setupRenderer(ren, opts) {
    if (!ren) return ren;
    opts = opts || {};
    var q = opts.quality || renderQuality;
    var isToon = q === 'toon';
    if (T && T.SRGBColorSpace !== undefined) ren.outputColorSpace = T.SRGBColorSpace;
    if (!isToon) {
      if (T && T.ACESFilmicToneMapping !== undefined) ren.toneMapping = T.ACESFilmicToneMapping;
      ren.toneMappingExposure = typeof opts.toneMappingExposure === 'number'
        ? opts.toneMappingExposure
        : (typeof opts.exposure === 'number' ? opts.exposure : 1.02);
    } else {
      if (T && T.NoToneMapping !== undefined) ren.toneMapping = T.NoToneMapping;
      ren.toneMappingExposure = typeof opts.toneMappingExposure === 'number' ? opts.toneMappingExposure : 1.0;
    }
    var wantShadows = !isToon && opts.shadows !== false;
    if (ren.shadowMap) {
      ren.shadowMap.enabled = wantShadows;
      if (T && T.PCFSoftShadowMap !== undefined) ren.shadowMap.type = T.PCFSoftShadowMap;
    }
    return ren;
  }

  function createProceduralEnv(ren, mode) {
    if (!ren || !T || typeof T.PMREMGenerator !== 'function' || renderQuality === 'toon') return null;
    mode = mode || 'indoor';
    var pmrem = null, disposables = [];
    try {
      pmrem = new T.PMREMGenerator(ren);
      var envScene = new T.Scene();
      var bgHex = mode === 'outdoor' ? 0xa8c8e8 : (mode === 'preview' ? 0xb5afa6 : 0xb3a594);
      if (typeof T.Color === 'function') envScene.background = new T.Color(bgHex);
      function addPanel(geo, hex, x, y, z, rx, ry, rz) {
        var matOpts = { color: hex };
        if (T.DoubleSide !== undefined) matOpts.side = T.DoubleSide;
        var mat = new T.MeshBasicMaterial(matOpts);
        var m = new T.Mesh(geo, mat);
        if (m.position && m.position.set) m.position.set(x, y, z);
        if (m.rotation && m.rotation.set) m.rotation.set(rx || 0, ry || 0, rz || 0);
        envScene.add(m);
        disposables.push(geo, mat);
      }
      if (typeof T.PlaneGeometry === 'function' && typeof T.MeshBasicMaterial === 'function') {
        if (mode === 'outdoor') {
          addPanel(new T.PlaneGeometry(24, 24), 0xcce4ff, 0, 10, 0, Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(24, 24), 0x8ea378, 0, -6, 0, -Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(10, 10), 0xfff4de, 8, 8, 6, Math.PI / 4, -Math.PI / 4, 0);
          addPanel(new T.PlaneGeometry(14, 10), 0xdbeaff, -10, 4, -8, 0, Math.PI / 4, 0);
          addPanel(new T.PlaneGeometry(12, 8), 0xe8e2d8, 0, 3, -10, 0, 0, 0);
        } else if (mode === 'preview') {
          addPanel(new T.PlaneGeometry(18, 18), 0xe3ddd4, 0, 8, 0, Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(18, 18), 0x9c9286, 0, -6, 0, -Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(8, 8), 0xfff2de, 7, 5, 6, 0, -Math.PI / 4, 0);
          addPanel(new T.PlaneGeometry(10, 8), 0xd4e2f2, -7, 4, 2, 0, Math.PI / 2.2, 0);
          addPanel(new T.PlaneGeometry(9, 7), 0xdce6f2, -4, 5, -7, 0, 0.4, 0);
        } else {
          addPanel(new T.PlaneGeometry(20, 20), 0xe0d5c5, 0, 9, 0, Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(20, 20), 0x94836f, 0, -6, 0, -Math.PI / 2, 0, 0);
          addPanel(new T.PlaneGeometry(9, 8), 0xffefd8, 8, 5, 7, 0, -Math.PI / 4, 0);
          addPanel(new T.PlaneGeometry(11, 8), 0xcad8e8, -8, 5, -5, 0, Math.PI / 3, 0);
        }
      }
      var rt = pmrem.fromScene(envScene, 0.04);
      for (var di = 0; di < disposables.length; di++) {
        if (disposables[di] && typeof disposables[di].dispose === 'function') disposables[di].dispose();
      }
      if (typeof pmrem.dispose === 'function') pmrem.dispose();
      if (!rt || !rt.texture) return null;
      return {
        texture: rt.texture,
        renderTarget: rt,
        mode: mode,
        dispose: function () {
          try { if (rt && typeof rt.dispose === 'function') rt.dispose(); } catch (e) {}
        }
      };
    } catch (e) {
      for (var dj = 0; dj < disposables.length; dj++) {
        try { if (disposables[dj] && typeof disposables[dj].dispose === 'function') disposables[dj].dispose(); } catch (err) {}
      }
      try { if (pmrem && typeof pmrem.dispose === 'function') pmrem.dispose(); } catch (err2) {}
      return null;
    }
  }

  function disposeEnv(scene) {
    if (!scene) return;
    if (scene.userData && scene.userData._envHandle) {
      if (typeof scene.userData._envHandle.dispose === 'function') scene.userData._envHandle.dispose();
      scene.userData._envHandle = null;
    }
    if ('environment' in scene) scene.environment = null;
  }

  function applyEnvMap(ren, scene, mode) {
    if (!scene) return null;
    disposeEnv(scene);
    var env = createProceduralEnv(ren, mode);
    if (env && env.texture) {
      scene.environment = env.texture;
      if (scene.userData) scene.userData._envHandle = env;
    }
    return env;
  }

  var LIGHT_PRESETS = {
    stage: {
      keyColor: 0xfff5e4, keyIntensity: 1.25, keyPos: [3.5, 6.5, 5],
      hemiSky: 0xe6f0fc, hemiGround: 0xc2ab8e, hemiIntensity: 0.92,
      rimColor: 0xdce9fa, rimIntensity: 0.38, rimPos: [-4.5, 4.2, -4.5],
      shadowExtent: 6, shadowNear: 0.5, shadowFar: 22, shadowMapSize: 1024, shadowBias: -0.0005, shadowNormalBias: 0.02
    },
    indoor: {
      keyColor: 0xfff3de, keyIntensity: 1.22, keyPos: [4, 9, 6],
      hemiSky: 0xe6effa, hemiGround: 0xc0a88b, hemiIntensity: 0.95,
      rimColor: 0xdbe8f8, rimIntensity: 0.36, rimPos: [-5, 5.5, -5.5],
      shadowExtent: 10, shadowNear: 0.5, shadowFar: 32, shadowMapSize: 1024, shadowBias: -0.0005, shadowNormalBias: 0.025
    },
    outdoor: {
      keyColor: 0xfff5e2, keyIntensity: 1.32, keyPos: [20, 40, 15],
      hemiSky: 0xdceeff, hemiGround: 0xaab592, hemiIntensity: 1.00,
      rimColor: 0xd6e8ff, rimIntensity: 0.42, rimPos: [-18, 22, -16],
      shadowExtent: 32, shadowNear: 1, shadowFar: 120, shadowMapSize: 1024, shadowBias: -0.0006, shadowNormalBias: 0.04
    },
    preview: {
      keyColor: 0xfff4e2, keyIntensity: 1.22, keyPos: [2.4, 4.2, 3.2],
      hemiSky: 0xe8f0fa, hemiGround: 0xc4b096, hemiIntensity: 0.95,
      rimColor: 0xdce9fa, rimIntensity: 0.40, rimPos: [-2.5, 2.8, -2.8],
      shadowExtent: 2.2, shadowNear: 0.2, shadowFar: 14, shadowMapSize: 512, shadowBias: -0.0008, shadowNormalBias: 0.02
    }
  };

  function setupLights(scene, opts) {
    opts = opts || {};
    var presetName = opts.preset || 'indoor';
    var cfg = LIGHT_PRESETS[presetName] || LIGHT_PRESETS.indoor;
    var isToon = (opts.quality || renderQuality) === 'toon';
    var wantShadows = !isToon && opts.shadows !== false;

    var hemi = new T.HemisphereLight(
      opts.hemiSky !== undefined ? opts.hemiSky : cfg.hemiSky,
      opts.hemiGround !== undefined ? opts.hemiGround : cfg.hemiGround,
      opts.hemiIntensity !== undefined ? opts.hemiIntensity : cfg.hemiIntensity
    );
    scene.add(hemi);

    var key = new T.DirectionalLight(
      opts.keyColor !== undefined ? opts.keyColor : cfg.keyColor,
      opts.keyIntensity !== undefined ? opts.keyIntensity : cfg.keyIntensity
    );
    var kp = opts.keyPos || cfg.keyPos;
    if (key.position && key.position.set) key.position.set(kp[0], kp[1], kp[2]);
    key.castShadow = wantShadows;
    if (wantShadows && key.shadow) {
      var ms = opts.shadowMapSize || cfg.shadowMapSize;
      if (key.shadow.mapSize && typeof key.shadow.mapSize.set === 'function') key.shadow.mapSize.set(ms, ms);
      if (key.shadow.camera) {
        var ext = opts.shadowExtent || cfg.shadowExtent;
        key.shadow.camera.left = -ext;
        key.shadow.camera.right = ext;
        key.shadow.camera.top = ext;
        key.shadow.camera.bottom = -ext;
        key.shadow.camera.near = opts.shadowNear !== undefined ? opts.shadowNear : cfg.shadowNear;
        key.shadow.camera.far = opts.shadowFar !== undefined ? opts.shadowFar : cfg.shadowFar;
        if (typeof key.shadow.camera.updateProjectionMatrix === 'function') key.shadow.camera.updateProjectionMatrix();
      }
      key.shadow.bias = opts.shadowBias !== undefined ? opts.shadowBias : cfg.shadowBias;
      if ('normalBias' in key.shadow) key.shadow.normalBias = opts.shadowNormalBias !== undefined ? opts.shadowNormalBias : cfg.shadowNormalBias;
    }
    scene.add(key);

    var rim = new T.DirectionalLight(
      opts.rimColor !== undefined ? opts.rimColor : cfg.rimColor,
      opts.rimIntensity !== undefined ? opts.rimIntensity : cfg.rimIntensity
    );
    var rp = opts.rimPos || cfg.rimPos;
    if (rim.position && rim.position.set) rim.position.set(rp[0], rp[1], rp[2]);
    rim.castShadow = false;
    scene.add(rim);

    var out = { key: key, hemi: hemi, rim: rim, preset: presetName };
    if (scene.userData) {
      scene.userData.lights = out;
      scene.userData.rimLight = rim;
    }
    return out;
  }

  function walkNodes(node, fn) {
    if (!node) return;
    if (typeof node.traverse === 'function') { node.traverse(fn); return; }
    fn(node);
    var ch = node.children;
    if (ch && ch.length) {
      for (var i = 0; i < ch.length; i++) walkNodes(ch[i], fn);
    }
  }

  function enableShadows(obj, opts) {
    if (!obj) return obj;
    opts = opts || {};
    var hasCast = opts.cast !== undefined;
    var hasReceive = opts.receive !== undefined;
    var cast = hasCast ? !!opts.cast : true;
    var receive = hasReceive ? !!opts.receive : true;
    walkNodes(obj, function (n) {
      if (!n || n.isSprite || n.kind === 'Sprite') return;
      var isMesh = !!(n.isMesh || n.kind === 'Mesh' || n.kind === 'InstancedMesh');
      if (!isMesh) return;
      var m = n.material;
      var isBasic = !!(m && (m.isMeshBasicMaterial || (typeof T.MeshBasicMaterial === 'function' && m instanceof T.MeshBasicMaterial)));
      var isShadowMat = !!(m && (m.isShadowMaterial || (typeof T.ShadowMaterial === 'function' && m instanceof T.ShadowMaterial)));
      var isTransparent = !!(m && m.transparent);
      var isBackSide = !!(m && T && T.BackSide !== undefined && m.side === T.BackSide);
      if (cast && !isBasic && !isShadowMat && !isTransparent && !isBackSide) n.castShadow = true;
      else if (hasCast && !cast) n.castShadow = false;
      if (receive && (!isBasic || opts.forceBasicReceive)) n.receiveShadow = true;
      else if (hasReceive && !receive) n.receiveShadow = false;
    });
    return obj;
  }

  function initSceneRendering(ren, scene, opts) {
    opts = opts || {};
    setupRenderer(ren, opts);
    var envMode = opts.envMode || (opts.preset === 'outdoor' ? 'outdoor' : (opts.preset === 'preview' ? 'preview' : 'indoor'));
    var env = opts.env === false ? null : applyEnvMap(ren, scene, envMode);
    var lights = setupLights(scene, opts);
    return {
      key: lights.key,
      hemi: lights.hemi,
      rim: lights.rim,
      env: env,
      dispose: function () { disposeEnv(scene); }
    };
  }

  var MOOD_KEYS = EK;
  function Stage(container, opts) {
    var self = this; opts = opts || {};
    this.el = container; this.active = false; this.raf = 0; this.last = 0; this.t = 0; this.phase = 0;
    this.scene = new T.Scene(); this.scene.background = new T.Color('#f1dfc4');
    this.cam = new T.PerspectiveCamera(40, 1.6, 0.1, 60);
    this.cam.position.set(0, 3.1, 6.6); this.cam.lookAt(0, 0.95, 0);
    this.ren = new T.WebGLRenderer({ antialias: true });
    this.ren.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
    this.el.appendChild(this.ren.domElement);
    this._renderCtx = initSceneRendering(this.ren, this.scene, { preset: 'stage', envMode: 'indoor' });
    this.hemi = this._renderCtx.hemi; this.keyLight = this._renderCtx.key; this.rimLight = this._renderCtx.rim;
    this.room = buildRoom(this.scene);
    enableShadows(this.room, { cast: true, receive: true });
    this.camP = new T.Vector3(0, 3.1, 6.6); this.camL = new T.Vector3(0, 0.95, 0); this.camGoal = null; this.camK = 2.5; this.zoomScale = 1; this.panX = 0;
    this.firstPerson = false; this.fpYaw = 0; this.fpPitch = -0.05;
    this.parts = []; this.heartG = heartGeo(); this.tr = null; this.food = 'kibble';
    this._feedTimers = []; this._feedToken = 0;
    var bl = new T.Mesh(new T.CircleGeometry(1, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
    bl.rotation.x = -Math.PI / 2; bl.position.y = 0.045; this.scene.add(bl); this.blob = bl;
    this.pet = null; this.sig = '';
    this.cur = { joy: 0.25, sad: 0, sleepy: 0, excited: 0, angry: 0 };
    this.tar = { joy: 0.25, sad: 0, sleepy: 0, excited: 0, angry: 0 };
    this.baseMood = 'neutral'; this.boost = 0;
    this.mode = 'wander'; this.act = 'idle'; this.wait = 1.5; this.tx = 0; this.tz = 0.8; this.eatT = 0; this.jumpT = 0; this.blinkT = 3;
    this.legRot = [0, 0, 0, 0]; this.sleepK = 0; this.eatK = 0; this.openAmt = 0;
    this.ray = new T.Raycaster(); this.mv = new T.Vector2();
    var spts = {}, spinch = null, sdrag = null;
    function spd() { var k = Object.keys(spts); if (k.length < 2) return 0; var p = spts[k[0]], q = spts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
    this.ren.domElement.addEventListener('pointerdown', function (e) {
      spts[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(spts).length >= 2) { spinch = { d: spd(), z: self.zoomScale }; sdrag = null; return; }
      sdrag = { id: e.pointerId, x: e.clientX, y: e.clientY, panX: self.panX || 0, fpYaw: self.fpYaw || 0, fpPitch: self.fpPitch || 0, moved: 0, dragging: false };
    });
    this.ren.domElement.addEventListener('pointermove', function (e) {
      if (spts[e.pointerId]) { spts[e.pointerId].x = e.clientX; spts[e.pointerId].y = e.clientY; }
      if (spinch) { var d = spd(); if (d > 10) self.setZoom(spinch.z * spinch.d / d); return; }
      if (!sdrag || e.pointerId !== sdrag.id) return;
      var dx = e.clientX - sdrag.x, dy = e.clientY - sdrag.y;
      sdrag.moved = Math.max(sdrag.moved, Math.abs(dx), Math.abs(dy));
      if (!sdrag.dragging && (self.firstPerson ? (Math.abs(dx) > 5 || Math.abs(dy) > 5) : (Math.abs(dx) > 6 && Math.abs(dx) >= Math.abs(dy) * 0.75))) {
        sdrag.dragging = true;
        self.ren.domElement.style.cursor = 'grabbing';
        if (self.ren.domElement.setPointerCapture) { try { self.ren.domElement.setPointerCapture(e.pointerId); } catch (err) {} }
      }
      if (sdrag.dragging) {
        if (self.firstPerson) {
          self.fpYaw = sdrag.fpYaw - dx * 0.007;
          self.fpPitch = clamp(sdrag.fpPitch - dy * 0.0045, -0.75, 0.75);
        } else {
          if (!self.busy()) self.camGoal = null;
          var w = Math.max(200, self.el.clientWidth || 320);
          var span = 5.6 * (self.zoomScale || 1);
          self.setPan(sdrag.panX - (dx / w) * span * 1.15);
          if (self.panHint) self.panHint.style.display = 'none';
        }
      }
    });
    function spUp(e) {
      delete spts[e.pointerId];
      if (spinch && Object.keys(spts).length < 2) { spinch = null; sdrag = null; return; }
      if (sdrag && e.pointerId === sdrag.id) {
        var tap = e.type === 'pointerup' && !sdrag.dragging && sdrag.moved <= 6;
        sdrag = null;
        self.ren.domElement.style.cursor = 'grab';
        if (tap) self.poke(e);
      }
    }
    this.ren.domElement.addEventListener('pointerup', spUp);
    this.ren.domElement.addEventListener('pointercancel', spUp);
    this.ren.domElement.addEventListener('wheel', function (e) { self.setZoom(self.zoomScale * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); }, { passive: false });
    if (typeof document !== 'undefined' && document.createElement) {
      var zbar = document.createElement('div');
      zbar.style.cssText = 'position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:5px;z-index:2';
      function zbtn(lbl, factor) {
        var b = document.createElement('button'); b.textContent = lbl;
        b.style.cssText = 'width:30px;height:30px;border:0;border-radius:10px;background:rgba(43,38,32,.48);color:#fff;font-size:16px;font-weight:700;cursor:pointer;padding:0;line-height:30px';
        b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
        b.addEventListener('click', function (e) { e.stopPropagation(); self.setZoom(self.zoomScale * factor); });
        return b;
      }
      zbar.appendChild(zbtn('＋', 0.85)); zbar.appendChild(zbtn('－', 1.18));
      this.el.appendChild(zbar); this.zoomBar = zbar;
      var cb = document.createElement('button');
      cb.textContent = '第一人稱';
      cb.title = '切換第一人稱 / 第三人稱視角 (V)';
      cb.style.cssText = 'position:absolute;left:8px;top:8px;z-index:2;border:0;border-radius:10px;background:rgba(43,38,32,.56);color:#fff;font-size:12px;font-weight:700;cursor:pointer;padding:5px 10px;font-family:inherit';
      if (cb.setAttribute) { cb.setAttribute('data-cam-mode-btn', '1'); cb.setAttribute('data-cam-mode', '3p'); }
      cb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      cb.addEventListener('click', function (e) { e.stopPropagation(); self.toggleFirstPerson(); });
      this.el.appendChild(cb); this.camModeBtn = cb;
      var ph = document.createElement('div');
      ph.textContent = '← 左右滑動 →';
      ph.style.cssText = 'position:absolute;left:8px;bottom:8px;z-index:2;padding:4px 9px;border-radius:999px;background:rgba(43,38,32,.48);color:#fff;font-size:11px;font-weight:600;pointer-events:none;display:none';
      this.el.appendChild(ph); this.panHint = ph;
    }
    this.onKey = function (e) {
      if (!self.active) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) return;
      if (e.key && e.key.toLowerCase() === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) self.toggleFirstPerson();
    };
    if (typeof root.addEventListener === 'function') root.addEventListener('keydown', this.onKey);
    this.onFrame = function (ts) { self.frame(ts); };
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(function () { self.resize(); }); this.ro.observe(this.el); }
    this.resize();
  }
  Stage.prototype.resize = function () {
    var w = this.el.clientWidth || 320, hh = this.el.clientHeight || 200;
    this.ren.setSize(w, hh, false); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix();
    this.cam.fov = w / hh < 1.2 ? 52 : 40; this.cam.updateProjectionMatrix();
  };
  Stage.prototype.cancelAction = function () {
    this._feedToken = (this._feedToken || 0) + 1;
    if (this._feedTimers && this._feedTimers.length) {
      for (var ti = 0; ti < this._feedTimers.length; ti++) clearTimeout(this._feedTimers[ti]);
      this._feedTimers.length = 0;
    }
    if (this.parts && this.parts.length) {
      for (var pi = this.parts.length - 1; pi >= 0; pi--) {
        if (this.parts[pi] && this.parts[pi].m) this.scene.remove(this.parts[pi].m);
      }
      this.parts.length = 0;
    }
    this.clearProp();
    if (this.clip) this.clip.visible = false;
    if (this.hand) this.hand.visible = false;
    this.mode = 'wander';
    this.act = 'idle';
    this.wait = 1.5;
    this.eatT = 0;
    this.eatTot = 0;
    this.crumbT = 0;
    this.fill = null;
    this.food = null;
    this.feedStyle = null;
    this.tr = null;
    this.camGoal = null;
    this.boost = 0;
    this.eatK = 0;
    this.openAmt = 0;
    var R = this.room && this.room.userData;
    if (R && R.food) { R.food.visible = false; R.food.scale.set(1, 0.05, 1); }
  };
  Stage.prototype.setPet = function (p, force) {
    var prevId = this.petData ? this.petData.id : null;
    var switched = !!(prevId && p && prevId !== p.id);
    var af0 = p.autoFeeder || { count: 0, food: 0 };
    var sig = [p.id, p.breedId, p.bcs, p.muscle, p.wear, p.items && p.items.harness && (!p.equip || p.equip.harness) ? 1 : 0, p.items && p.items.toy ? 1 : 0, p.items && p.items.stroller ? 1 : 0, p.equip && p.equip.stroller ? 1 : 0, p.items && p.items.scratcher ? 1 : 0, p.items && p.items.uvb ? 1 : 0, p.items && p.items.bubble ? 1 : 0, p._previewStroller ? 1 : 0, af0.count || 0, af0.food || 0, Math.floor(root.PetCore ? root.PetCore.ageDays(p, Date.now()) / 30 : 0)].join('|');
    if (!force && sig === this.sig) { this.petData = p; this.syncProps(p); return; }
    if (switched) this.cancelAction();
    this.sig = sig; this.petData = p;
    var old = this.pet, pos = (!switched && old) ? old.position.clone() : null, yaw = (!switched && old) ? old.rotation.y : 0.35;
    if (old) this.scene.remove(old);
    var ageF = 1;
    if (root.PetCore) ageF = clamp(0.65 + 0.35 * (root.PetCore.ageDays(p, Date.now()) / 365), 0.65, 1);
    this.pet = buildPet(p, ageF);
    enableShadows(this.pet, { cast: true, receive: true });
    this.pet.position.set(pos ? pos.x : 0, 0, pos ? pos.z : 0.8); this.pet.rotation.y = yaw;
    this.scene.add(this.pet);
    var U = this.pet.userData; this.blob.scale.set(U.tw * U.scale * 1.6, U.tl * U.scale * 1.5, 1);
    this.blob.scale.set(U.tw * U.scale * 1.8, U.tl * U.scale * 1.7, 1);
    this.syncProps(p, true);
  };
  Stage.prototype.syncProps = function (p, fresh) {
    var U = this.pet.userData, R = this.room.userData, cat = (PARAMS[p.breedId] || {}).sp === 'cat';
    R.toy.visible = !!(p.items && p.items.toy); R.scr.visible = !!(p.items && p.items.scratcher && cat);
    var sp = (PARAMS[p.breedId] || {}).sp || 'dog', it = p.items || {};
    R.bed.visible = sp === 'dog' || sp === 'cat';
    R.bowl.visible = R.water.visible = sp === 'dog' || sp === 'cat';
    R.cageS.visible = sp === 'bird' && !it.stroller; R.cageL.visible = sp === 'bird' && !!it.stroller;
    R.perch.visible = sp === 'bird' && !!it.harness;
    var lizard = sp === 'gecko' || sp === 'iguana' || sp === 'frog' || sp === 'hedgehog' || sp === 'ferret' || sp === 'rodent';
    R.tub.visible = sp === 'turtle'; R.box.visible = lizard && !it.stroller; R.terra.visible = lizard && !!it.stroller;
    R.uvb.visible = !!it.uvb && (sp === 'turtle' || sp === 'gecko');
    if (R.stroller) R.stroller.visible = !!p._previewStroller && (sp === 'dog' || sp === 'cat');
    if (R.feeders && R.feeders.length) {
      var af = p.autoFeeder || { count: 0, food: 0 };
      var cnt = Math.max(0, Math.min(R.feeders.length, af.count | 0));
      var cap = cnt * ((root.PetCore && root.PetCore.AUTO_FEEDER) ? root.PetCore.AUTO_FEEDER.capPerUnit : 15);
      var fill = cap > 0 ? Math.max(0, Math.min(1, (af.food || 0) / cap)) : 0;
      for (var fi = 0; fi < R.feeders.length; fi++) {
        var fd = R.feeders[fi];
        fd.group.visible = fi < cnt;
        if (fd.kibble) {
          fd.kibble.visible = fill > 0.01;
          fd.kibble.scale.set(1, Math.max(0.05, fill), 1);
          fd.kibble.position.y = 0.42 + 0.18 * Math.max(0.05, fill);
        }
        if (fd.ledMat && fd.ledMat.color && fd.ledMat.color.set) {
          fd.ledMat.color.set(fill > 0.01 ? 0x39d98a : 0xff9f43);
        }
      }
    }
    if (this.tr && this.tr.kind === 'nails') return;
    if (U.claws && root.PetCore) {
      var grown = Math.min(1, (Date.now() - (p.nailTs || Date.now())) / (root.PetCore.CFG.nailDays * 86400000));
      U.claws.forEach(function (cl) { cl.forEach(function (c) { c.visible = true; c.scale.set(1, 0.7 + grown * 0.9, 1); }); });
    }
  };
  Stage.prototype.setMood = function (m) {
    var src = typeof m === 'string' ? (MOODS[m] || MOODS.neutral) : m, i;
    for (i = 0; i < MOOD_KEYS.length; i++) this.tar[MOOD_KEYS[i]] = src[MOOD_KEYS[i]] || 0;
    this.baseTar = {}; for (i = 0; i < MOOD_KEYS.length; i++) this.baseTar[MOOD_KEYS[i]] = this.tar[MOOD_KEYS[i]];
  };
  Stage.prototype.style = function () { return root.PetCore && this.petData ? root.PetCore.feedStyle(this.petData) : 'bowl'; };
  Stage.prototype.eat = function (food) {
    if (!this.pet) return;
    this.cancelAction();
    var tok = ++this._feedToken;
    var petId = this.petData ? this.petData.id : null;
    var st = this.style(); this.feedStyle = st;
    if (st === 'flake') return this.feedFish(food, null);
    if (st === 'tongs') return this.feedTongs(food, null);
    if (st === 'dish' || st === 'float') return this.feedTray(st, food);
    var U = this.pet.userData, R = this.room.userData, bw = R.bowl.position, reach = (U.tl * 0.85 + U.hr * 0.75) * U.scale;
    this.food = food || 'kibble'; this.tr = null;
    this.mode = 'toBowl'; this.tx = bw.x - reach - 0.05; this.tz = bw.z; this.act = 'walk';
    R.food.material = mat('matte', this.food === 'canned' ? '#d98a7a' : '#8b5a2b'); R.food.scale.set(1, 0.05, 1); R.food.visible = false; this.fill = 0;
    var S = U.scale, self = this;
    this.camGoal = { p: new T.Vector3(bw.x + 1.2, 0.55 + 0.35 * S, bw.z + 0.95), l: new T.Vector3(bw.x - 0.35 * S, 0.22 + 0.22 * S, bw.z) }; this.camK = 2.2;
    for (var i = 0; i < 16; i++) (function (i) {
      var tid = setTimeout(function () {
        if (self._feedToken !== tok || !self.petData || self.petData.id !== petId) return;
        var m = mesh(sph(0.032), self.food === 'canned' ? '#c97a6a' : (i % 3 ? '#8b5a2b' : '#a0703a'), bw.x + (Math.random() - 0.5) * 0.08, 0.95, bw.z + (Math.random() - 0.5) * 0.08);
        self.spawn(m, { vx: (Math.random() - 0.5) * 0.4, vy: -0.5, vz: (Math.random() - 0.5) * 0.4, life: 1.4, floor: 0.13, onLand: function () { if (self._feedToken !== tok) return; self.fill = Math.min(1, (self.fill || 0) + 1 / 16); }, kill: true });
      }, i * 45);
      self._feedTimers.push(tid);
    })(i);
  };
  Stage.prototype.spawn = function (m, o) { this.scene.add(m); o.m = m; o.age = 0; if (o.vx == null) o.vx = 0; if (o.vy == null) o.vy = 0; if (o.vz == null) o.vz = 0; this.parts.push(o); return o; };
  Stage.prototype.hearts = function (n, at) {
    for (var i = 0; i < (n || 3); i++) {
      var m = new T.Mesh(this.heartG, new T.MeshBasicMaterial({ color: 0xff6f9a, transparent: true, side: T.DoubleSide, depthTest: false }));
      m.scale.setScalar(0.13); m.renderOrder = 5;
      m.position.set(at.x + (Math.random() - 0.5) * 0.4, at.y + Math.random() * 0.2, at.z + (Math.random() - 0.5) * 0.3);
      this.spawn(m, { vy: 0.5 + Math.random() * 0.3, life: 1.6 + Math.random() * 0.5, noGrav: true, fade: true, face: true, delay: i * 0.18 });
    }
  };
  Stage.prototype.headPos = function () { var v = new T.Vector3(); this.pet.userData.head.getWorldPosition(v); return v; };
  Stage.prototype.clearProp = function () { if (this.prop) { this.scene.remove(this.prop); this.prop = null; } };
  Stage.prototype.feedFish = function (food, snackId) {
    var g = this.pet, S = g.userData.scale, top = S * 1.02, self = this;
    this.clearProp(); this.tr = null; this.fill = null; this.feedStyle = 'flake';
    var pr = feedProp('flake', food, snackId); pr.position.set(g.position.x, top, g.position.z); this.scene.add(pr); this.prop = pr;
    pr.userData.food.children.forEach(function (f, i) { f.userData.y0 = f.position.y; f.position.y = 0.5 + i * 0.04; });
    this.mode = 'eating'; this.act = 'eat'; this.eatT = 4.6; this.eatTot = 4.6;
    this.camGoal = { p: new T.Vector3(g.position.x + 1.1, top * 0.9 + 0.35, g.position.z + 1.9), l: new T.Vector3(g.position.x, top * 0.75, g.position.z) }; this.camK = 2.4;
  };
  Stage.prototype.feedTongs = function (food, snackId) {
    var g = this.pet, U = g.userData, S = U.scale;
    this.clearProp(); this.fill = null; this.feedStyle = 'tongs';
    var fy = Math.atan2(this.camP.x - g.position.x, this.camP.z - g.position.z);
    var pr = feedProp('tongs', food, snackId); pr.rotation.y = fy; this.scene.add(pr); this.prop = pr;
    var reach = (U.tl * 0.6 + U.hr * 1.3) * S + 0.14, hy = U.headBase * S + U.upperBase * S;
    this.mode = 'trick'; this.tr = { kind: 'tongs', t: 0, dur: 3.2, face: fy, reach: reach, hy: hy };
    pr.scale.setScalar(0.6 + 0.4 * S);
    this.camGoal = { p: new T.Vector3(g.position.x + Math.sin(fy + 1.25) * (0.75 + 0.8 * S), hy + 0.25 + 0.2 * S, g.position.z + Math.cos(fy + 1.25) * (0.75 + 0.8 * S)), l: new T.Vector3(g.position.x + Math.sin(fy) * reach * 0.6, hy * 0.85, g.position.z + Math.cos(fy) * reach * 0.6) };
    this.camK = 3;
  };
  Stage.prototype.feedTray = function (st, food) {
    var g = this.pet, U = g.userData, S = U.scale;
    this.clearProp(); this.fill = null; this.feedStyle = st;
    var fy = Math.atan2(this.camP.x - g.position.x, this.camP.z - g.position.z), reach = (U.tl * 0.85 + U.hr * 0.9) * S + 0.05;
    var pr = feedProp(st, food); pr.position.set(g.position.x + Math.sin(fy) * reach, 0, g.position.z + Math.cos(fy) * reach); this.scene.add(pr); this.prop = pr;
    this.mode = 'trick'; this.tr = { kind: 'snack', t: 0, dur: 3.4, face: fy, eatEnd: 3.0 };
    this.camGoal = { p: new T.Vector3(g.position.x + Math.sin(fy + 0.5) * (1.4 + S), 0.6 + 0.5 * S, g.position.z + Math.cos(fy + 0.5) * (1.4 + S)), l: new T.Vector3(pr.position.x * 0.6 + g.position.x * 0.4, 0.2 + 0.25 * S, pr.position.z * 0.6 + g.position.z * 0.4) };
    this.camK = 3;
  };
  Stage.prototype.snack = function (id) {
    if (!this.pet) return;
    var st = this.style();
    if (st === 'flake') return this.feedFish(null, id);
    if (st === 'tongs') return this.feedTongs(null, id);
    this.clearProp();
    var g = this.pet, U = g.userData, S = U.scale;
    this.mode = 'trick'; this.tr = { kind: 'snack', t: 0, dur: 2.6 };
    var fy = Math.atan2(this.camP.x - g.position.x, this.camP.z - g.position.z); this.tr.face = fy;
    var reach = (U.tl * 0.85 + U.hr * 0.9) * S, sm = snackMesh(id);
    sm.position.set(g.position.x + Math.sin(fy) * reach, 0.9, g.position.z + Math.cos(fy) * reach); sm.rotation.y = fy + 0.4;
    this.spawn(sm, { vy: 0, life: 2.3, floor: 0.02, shrinkAfter: 0.9 });
    this.camGoal = { p: new T.Vector3(g.position.x + Math.sin(fy + 0.5) * (1.4 + S), 0.6 + 0.5 * S, g.position.z + Math.cos(fy + 0.5) * (1.4 + S)), l: new T.Vector3(g.position.x + Math.sin(fy) * reach * 0.6, 0.25 + 0.3 * S, g.position.z + Math.cos(fy) * reach * 0.6) };
    this.camK = 3;
  };
  var TR_DUR = { shake: 3.6, down: 3.2, spin: 2.4, grin: 2.8, nails: 6.2, toy: 5.5, scratch: 4.2 };
  Stage.prototype.trick = function (kind) {
    if (!this.pet) return;
    var g = this.pet, U = g.userData, S = U.scale, R = this.room.userData;
    this.tr = { kind: kind, t: 0, dur: TR_DUR[kind] || 3, cut: 0 };
    if (kind === 'toy' || kind === 'scratch') {
      var obj = kind === 'toy' ? R.toy : R.scr, op = obj.position;
      var ang = kind === 'toy' ? -0.6 : 0.7, reach = (U.tl * 0.85 + U.hr) * S + (kind === 'toy' ? 0.25 : 0.35);
      this.tr.goto = { x: op.x - Math.sin(ang + Math.PI) * -reach, z: op.z + Math.cos(ang) * reach };
      this.tr.goto = { x: op.x + Math.sin(ang) * reach, z: op.z + Math.cos(ang) * reach };
      this.tr.face = ang + Math.PI; this.tr.obj = obj; this.tr.home = op.clone();
      this.tr.walking = true; this.mode = 'trick';
      var cx = op.x + Math.sin(ang + 1.1) * 2.4, cz = op.z + Math.cos(ang + 1.1) * 2.4;
      this.camGoal = { p: new T.Vector3(cx, 1.1 + 0.5 * S, cz), l: new T.Vector3((op.x + this.tr.goto.x) / 2, 0.35 + 0.2 * S, (op.z + this.tr.goto.z) / 2) }; this.camK = 2;
      return;
    }
    this.mode = 'trick';
    var fy = Math.atan2(this.camDefP().x - g.position.x, this.camDefP().z - g.position.z);
    this.tr.face = fy;
    var cs = Math.sin(fy), cc = Math.cos(fy);
    if (kind === 'nails') {
      var d = 0.75 + 0.35 * S;
      this.camGoal = { p: new T.Vector3(g.position.x + Math.sin(fy + 0.35) * d * 1.25, 0.35 + 0.35 * S, g.position.z + Math.cos(fy + 0.35) * d * 1.25), l: null, nails: true };
      this.camK = 3;
      if (!this.clip) {
        var cg = new T.Group();
        cg.add(mesh(new T.BoxGeometry(0.035, 0.03, 0.18), '#d9534f', 0, 0, -0.1, 1, 1, 1, 0.08));
        cg.add(mesh(new T.BoxGeometry(0.03, 0.025, 0.1), '#bfc4cc', 0, 0.015, 0.03, 1, 1, 1, 0.08));
        cg.add(mesh(new T.BoxGeometry(0.03, 0.025, 0.1), '#bfc4cc', 0, -0.015, 0.03, 1, 1, 1, 0.08));
        this.clip = cg; this.scene.add(cg);
      }
      this.clip.visible = true;
      var cl = U.claws && U.claws[1]; if (cl) cl.forEach(function (c) { c.visible = true; });
    } else {
      var dd = (kind === 'spin' ? 2.2 : 1.6) + 1.0 * S, side = kind === 'shake' ? 0.45 : 0.25;
      this.camGoal = { p: new T.Vector3(g.position.x + Math.sin(fy + side) * dd, 0.7 + 0.55 * S, g.position.z + Math.cos(fy + side) * dd), l: new T.Vector3(g.position.x + cs * 0.15, 0.35 + 0.4 * S, g.position.z + cc * 0.15) };
      this.camK = 3;
      if (kind === 'shake' && !this.hand) {
        var hd = new T.Group(); hd.add(mesh(sph(0.11), '#f5cba7', 0, 0, 0, 1, 0.7, 1.3, 0.05)); hd.add(mesh(new T.CapsuleGeometry(0.07, 0.4, 4, 8), '#4aa3df', 0, 0, 0.3, 1, 1, 1, 0.05)); hd.children[1].rotation.x = Math.PI / 2;
        this.hand = hd; this.scene.add(hd);
      }
    }
  };
  Stage.prototype.camDefP = function () { return new T.Vector3(0, 3.1, 6.6); };
  Stage.prototype.jump = function () { this.jumpT = 1.2; };
  Stage.prototype.sleep = function (on) { this.mode = on ? 'sleep' : 'wander'; };
  Stage.prototype.busy = function () { return this.mode === 'trick' || this.mode === 'toBowl' || this.mode === 'eating'; };
  Stage.prototype.poke = function (e) {
    if (!this.pet) return;
    var rc = this.ren.domElement.getBoundingClientRect();
    this.mv.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    this.ray.setFromCamera(this.mv, this.cam);
    if (this.ray.intersectObject(this.pet, true).length) {
      this.boost = 2.2; this.jump();
      if (this.mode === 'sleep') this.mode = 'wander';
    }
  };
  Stage.prototype.setActive = function (on) {
    if (on === this.active) return;
    this.active = on;
    if (on) { this.last = 0; this.resize(); this.raf = requestAnimationFrame(this.onFrame); }
    else if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
  };
  Stage.prototype.panBounds = function () { return clamp(3.6 - (this.zoomScale || 1) * 1.5, 0.8, 3.2); };
  Stage.prototype.setPan = function (x) {
    var m = this.panBounds();
    this.panX = clamp(x || 0, -m, m);
  };
  Stage.prototype.setZoom = function (z) {
    var prev = this.zoomScale || 1;
    this.zoomScale = clamp(z, 0.45, 1.75);
    this.setPan(this.panX || 0);
    if (this.panHint) {
      if (this.zoomScale < 0.96 && prev >= 0.96) this.panHint.style.display = 'block';
      else if (this.zoomScale >= 0.96) this.panHint.style.display = 'none';
    }
  };
  Stage.prototype.setFirstPerson = function (on) {
    this.firstPerson = !!on;
    if (this.firstPerson) { this.fpYaw = 0; this.fpPitch = -0.05; }
    if (this.pet) this.pet.visible = !this.firstPerson;
    if (this.blob) this.blob.visible = !this.firstPerson;
    if (this.camModeBtn) {
      this.camModeBtn.textContent = this.firstPerson ? '第三人稱' : '第一人稱';
      this.camModeBtn.style.background = this.firstPerson ? 'rgba(232,131,58,.88)' : 'rgba(43,38,32,.56)';
      if (this.camModeBtn.setAttribute) this.camModeBtn.setAttribute('data-cam-mode', this.firstPerson ? '1p' : '3p');
    }
    return this.firstPerson;
  };
  Stage.prototype.toggleFirstPerson = function () { return this.setFirstPerson(!this.firstPerson); };
  Stage.prototype.dispose = function () {
    this.cancelAction();
    this.setActive(false); if (this.ro) this.ro.disconnect();
    if (this.onKey && typeof root.removeEventListener === 'function') root.removeEventListener('keydown', this.onKey);
    if (this.zoomBar && this.zoomBar.parentNode) this.zoomBar.parentNode.removeChild(this.zoomBar);
    if (this.camModeBtn && this.camModeBtn.parentNode) this.camModeBtn.parentNode.removeChild(this.camModeBtn);
    if (this.panHint && this.panHint.parentNode) this.panHint.parentNode.removeChild(this.panHint);
    if (this._renderCtx && typeof this._renderCtx.dispose === 'function') this._renderCtx.dispose();
    if (this.ren.domElement.parentNode) this.ren.domElement.parentNode.removeChild(this.ren.domElement);
    this.ren.dispose();
  };
  // ===== Phase 5: Zero-GC Biological Motion, Micro-Expressions & Secondary Physics =====
  function wrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function smoothDamp(cur, target, velObj, key, smoothTime, dt, maxSpeed) {
    var st = smoothTime > 0.0001 ? smoothTime : 0.0001;
    var d = dt > 0 ? Math.min(0.05, dt) : 0.016;
    var omega = 2 / st;
    var x = omega * d;
    var exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    var change = cur - target;
    if (maxSpeed && maxSpeed > 0) {
      var maxCh = maxSpeed * st;
      if (change > maxCh) change = maxCh;
      else if (change < -maxCh) change = -maxCh;
    }
    var origTarget = target;
    target = cur - change;
    var vel = velObj[key] || 0;
    var temp = (vel + omega * change) * d;
    vel = (vel - omega * temp) * exp;
    var out = target + (change + temp) * exp;
    if ((origTarget - cur > 0) === (out > origTarget)) {
      out = origTarget;
      vel = (out - origTarget) / d;
    }
    velObj[key] = vel;
    return out;
  }
  function springStep(pos, vel, target, stiffness, damping, dt, outObj, posKey, velKey) {
    var d = dt > 0 ? Math.min(0.05, dt) : 0.016;
    var acc = (target - pos) * stiffness - vel * damping;
    vel += acc * d;
    pos += vel * d;
    outObj[posKey] = pos;
    outObj[velKey] = vel;
    return pos;
  }
  var BREATH_PROFILES = {
    bird:     { freq: 4.8,  ampY: 0.028, ampX: 0.018 },
    rodent:   { freq: 4.4,  ampY: 0.026, ampX: 0.016 },
    ferret:   { freq: 3.4,  ampY: 0.024, ampX: 0.014 },
    frog:     { freq: 2.8,  ampY: 0.022, ampX: 0.015 },
    smallMam: { freq: 2.6,  ampY: 0.022, ampX: 0.012 },
    medMam:   { freq: 2.0,  ampY: 0.020, ampX: 0.011 },
    largeMam: { freq: 1.55, ampY: 0.019, ampX: 0.010 },
    reptile:  { freq: 1.15, ampY: 0.016, ampX: 0.010 },
    fish:     { freq: 2.4,  ampY: 0.014, ampX: 0.010 }
  };
  function breathProfile(U) {
    if (!U) return BREATH_PROFILES.medMam;
    var sp = U.pr && U.pr.sp;
    if (U.bird || sp === 'bird') return BREATH_PROFILES.bird;
    if (U.rodent || U.hedgehog || sp === 'rodent' || sp === 'hedgehog') return BREATH_PROFILES.rodent;
    if (U.ferret || sp === 'ferret') return BREATH_PROFILES.ferret;
    if (U.frog || sp === 'frog') return BREATH_PROFILES.frog;
    if (U.fish || sp === 'fish') return BREATH_PROFILES.fish;
    if (U.reptile || U.iguana || sp === 'gecko' || sp === 'iguana' || sp === 'turtle') return BREATH_PROFILES.reptile;
    var sc = U.scale || 1;
    if (sp === 'cat' || sc < 0.92) return BREATH_PROFILES.smallMam;
    if (sc >= 1.15) return BREATH_PROFILES.largeMam;
    return BREATH_PROFILES.medMam;
  }
  function stepBlink(st, dt) {
    if (st._blinkT == null) st._blinkT = 1.6 + Math.random() * 2.8;
    if (st._blinkDur == null) st._blinkDur = 0.14;
    st._blinkT -= dt;
    if (st._blinkT < 0) {
      var dur = st._blinkDur;
      var el = -st._blinkT;
      if (el >= dur) {
        if (st._blinkDbl) {
          st._blinkDbl = false;
          st._blinkT = 2.0 + Math.random() * 4.0;
        } else if (Math.random() < 0.22) {
          st._blinkDbl = true;
          st._blinkT = 0.16 + Math.random() * 0.12;
        } else {
          st._blinkT = 1.8 + Math.random() * 4.2;
        }
        return 1;
      }
      var u = el / dur;
      return 1 - 0.90 * Math.sin(u * Math.PI);
    }
    return 1;
  }
  function quadLegTarget(i, phase, amp, run, isReptile) {
    if (amp <= 0.0001) return 0;
    if (run && !isReptile) {
      // Rotary gallop / lively trot: slight front pair & hind pair phase offset
      var offR = i === 0 ? 0 : (i === 1 ? 0.45 : (i === 2 ? Math.PI : Math.PI + 0.45));
      return Math.sin(phase + offR) * amp;
    }
    // 4-beat lateral walk sequence (FL:0, HR:0.45*PI, FR:PI, HL:1.45*PI)
    var offW = i === 0 ? 0 : (i === 1 ? Math.PI : (i === 2 ? Math.PI * 1.45 : Math.PI * 0.45));
    return Math.sin(phase + offW) * amp;
  }
  function stepTailSegments(tail, lagYaw, lagPitch, t, freq, amp) {
    if (!tail || !tail.children || tail.children.length < 2) return;
    var ch = tail.children, n = ch.length, i, c, u, w;
    // Handle curvedTail wrapper (1 group child containing multiple segments)
    if (n === 1 && ch[0] && ch[0].children && ch[0].children.length >= 2) {
      ch = ch[0].children; n = ch.length;
    }
    if (n < 2) return;
    for (i = 0; i < n; i++) {
      c = ch[i];
      if (!c || !c.position || !c.rotation) continue;
      if (!c.userData) c.userData = {};
      if (c.userData._tBaseX === undefined) {
        c.userData._tBaseX = c.position.x;
        c.userData._tBaseRz = c.rotation.z;
        c.userData._tBaseRy = c.rotation.y;
      }
      u = i / (n - 1);
      w = Math.sin(t * freq - u * 1.45) * amp * 0.16 * u;
      c.position.x = c.userData._tBaseX + (lagYaw * 0.09 + w) * u;
      c.rotation.z = c.userData._tBaseRz - lagYaw * 0.22 * u;
      c.rotation.y = c.userData._tBaseRy + (lagYaw * 0.18 + w * 1.2) * u;
    }
  }

  Stage.prototype.frame = function (ts) {
    if (!this.active) return;
    var dt = this.last ? Math.min(0.05, (ts - this.last) / 1000) : 0.016; this.last = ts;
    this.step(dt); this.stepFx(dt); this.stepCam(dt);
    this.ren.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.onFrame);
  };
  Stage.prototype.stepCam = function (dt) {
    if (!this._tmpP) { this._tmpP = new T.Vector3(); this._tmpL = new T.Vector3(); this._tmpW = new T.Vector3(); }
    var P = this._tmpP, Lk = this._tmpL;
    if (this.firstPerson && this.pet) {
      this.pet.visible = false;
      if (this.blob) this.blob.visible = false;
      var U = this.pet.userData || {}, sc = U.scale || 1;
      var eyeY = Math.max(0.38, ((U.upperBase || 0.45) + (U.headBase || 0.25)) * sc + (this.pet.position.y || 0));
      var yaw = (this.pet.rotation.y || 0) + (this.fpYaw || 0), pit = this.fpPitch || 0;
      var dirX = Math.sin(yaw) * Math.cos(pit), dirY = Math.sin(pit), dirZ = Math.cos(yaw) * Math.cos(pit);
      P.set(this.pet.position.x + Math.sin(yaw) * 0.14 * sc, eyeY, this.pet.position.z + Math.cos(yaw) * 0.14 * sc);
      Lk.set(P.x + dirX * 4, P.y + dirY * 4, P.z + dirZ * 4);
      var a1 = 1 - Math.exp(-dt * 14);
      this.camP.lerp(P, a1); this.camL.lerp(Lk, a1);
      this.cam.position.copy(this.camP); this.cam.lookAt(this.camL);
      return;
    }
    if (this.pet) this.pet.visible = true;
    var G = this.camGoal;
    if (G) {
      P = G.p; Lk = G.l;
      if (G.nails && this.pet) { this.pet.userData.claws[1][1].getWorldPosition(this._tmpW); Lk = this._tmpW; }
    } else {
      var P0 = this.camDefP(), z = this.zoomScale || 1, px = this.panX || 0;
      Lk.set(px, 0.95, 0);
      P.set(px + P0.x * z, Lk.y + (P0.y - Lk.y) * z, Lk.z + (P0.z - Lk.z) * z);
    }
    var a = 1 - Math.exp(-dt * this.camK);
    this.camP.lerp(P, a); this.camL.lerp(Lk, a);
    this.cam.position.copy(this.camP); this.cam.lookAt(this.camL);
  };
  Stage.prototype.stepFx = function (dt) {
    var i, o, cam = this.cam;
    for (i = this.parts.length - 1; i >= 0; i--) {
      o = this.parts[i];
      if (o.delay > 0) { o.delay -= dt; o.m.visible = false; continue; }
      o.m.visible = true; o.age += dt;
      if (!o.noGrav && !o.landed) o.vy -= 5.5 * dt;
      o.m.position.x += o.vx * dt; o.m.position.y += o.vy * dt; o.m.position.z += o.vz * dt;
      if (o.spin) { o.m.rotation.x += o.spin * dt; o.m.rotation.z += o.spin * 0.7 * dt; }
      if (o.floor != null && o.m.position.y <= o.floor && !o.landed) {
        o.m.position.y = o.floor;
        if (o.bounce && Math.abs(o.vy) > 0.4) { o.vy = -o.vy * o.bounce; o.vx *= 0.6; o.vz *= 0.6; }
        else { o.landed = true; o.vx = o.vz = o.vy = 0; if (o.onLand) o.onLand(); if (o.kill) o.age = o.life; }
      }
      if (o.face) o.m.quaternion.copy(cam.quaternion);
      if (o.fade && o.m.material) o.m.material.opacity = Math.max(0, 1 - o.age / o.life);
      if (o.shrinkAfter != null && o.age > o.shrinkAfter) { var k = Math.max(0.001, 1 - (o.age - o.shrinkAfter) / (o.life - o.shrinkAfter)); o.m.scale.setScalar(k); }
      if (o.age >= o.life) { this.scene.remove(o.m); this.parts.splice(i, 1); }
    }
    var R = this.room.userData;
    if (this.fill != null) {
      var f = this.fill; R.food.scale.set(0.3 + 0.7 * Math.min(1, f * 1.2), Math.max(0.02, 0.35 * f), 0.3 + 0.7 * Math.min(1, f * 1.2));
      R.food.visible = f > 0.02;
    }
  };
  Stage.prototype.step = function (dt) {
    this.t += dt;
    var g = this.pet; if (!g) return;
    var U = g.userData, t = this.t, k = Math.min(1, dt * 5), i, mode = this.mode;

    if (this.boost > 0) { this.boost -= dt; }
    var tar = this.tar, base = this.baseTar || tar;
    for (i = 0; i < MOOD_KEYS.length; i++) {
      var key = MOOD_KEYS[i], tv = this.boost > 0 ? (key === 'joy' ? 0.9 : key === 'excited' ? 1 : 0) : (base[key] || 0);
      if (mode === 'sleep') tv = key === 'sleepy' ? 1 : 0;
      this.cur[key] += (tv - this.cur[key]) * k;
    }
    var c = this.cur;

    var speed = 0, dx = 0, dz = 0, moving = false;
    if (mode === 'wander') {
      if (this.act === 'walk' || this.act === 'run') {
        dx = this.tx - g.position.x; dz = this.tz - g.position.z;
        var d = Math.sqrt(dx * dx + dz * dz);
        if (d < 0.12) { this.act = 'idle'; this.wait = 2 + Math.random() * 4; }
        else moving = true;
      } else {
        this.wait -= dt;
        if (this.wait <= 0) {
          this.tx = -2.6 + Math.random() * 5.2; this.tz = -0.6 + Math.random() * 2.8;
          this.act = Math.random() < 0.25 ? 'run' : 'walk';
        }
      }
    } else if (mode === 'toBowl') {
      dx = this.tx - g.position.x; dz = this.tz - g.position.z;
      var d2 = Math.sqrt(dx * dx + dz * dz);
      if (d2 < 0.12) { this.mode = 'eating'; this.eatT = 4.2; this.eatTot = 4.2; this.act = 'eat'; this.crumbT = 0; } else { moving = true; this.act = 'walk'; }
    } else if (mode === 'eating') {
      this.eatT -= dt;
      if (this.fill != null && this.eatT < this.eatTot - 0.6) this.fill = Math.max(0, Math.min(this.fill, this.eatT / (this.eatTot - 0.6)));
      this.crumbT -= dt;
      if (this.prop && this.feedStyle === 'flake') {
        var el = this.eatTot - this.eatT, fc = this.prop.userData.food.children;
        for (var fi = 0; fi < fc.length; fi++) {
          var ff = fc[fi]; ff.position.y = Math.max(0, ff.position.y - dt * 0.9); if (ff.position.y <= 0) ff.position.y = Math.sin(this.t * 2 + fi) * 0.004;
          ff.visible = el < 1.3 + fi * 0.22;
        }
        this.crumbT = 1;
      }
      if (this.crumbT <= 0 && this.feedStyle !== 'flake') {
        this.crumbT = 0.22 + Math.random() * 0.25;
        var bw = this.room.userData.bowl.position;
        var cm = mesh(sph(0.018), this.food === 'canned' ? '#c97a6a' : '#8b5a2b', bw.x - 0.15, 0.2, bw.z + (Math.random() - 0.5) * 0.2);
        this.spawn(cm, { vx: -0.3 - Math.random() * 0.4, vy: 0.9 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.6, life: 1.6, floor: 0.04, bounce: 0.4 });
      }
      if (this.eatT <= 0) {
        this.mode = 'wander'; this.act = 'idle'; this.wait = 2.2; this.boost = 2.5; this.fill = 0; this.clearProp();
        this.hearts(4, this.headPos().add(new T.Vector3(0, 0.25, 0)));
        var self = this, doneTok = this._feedToken;
        var doneTid = setTimeout(function () { if (self._feedToken === doneTok && !self.busy()) self.camGoal = null; }, 1300);
        this._feedTimers.push(doneTid);
      }
    } else if (mode === 'trick') {
      var tr = this.tr;
      if (tr && tr.walking) {
        dx = tr.goto.x - g.position.x; dz = tr.goto.z - g.position.z;
        if (Math.sqrt(dx * dx + dz * dz) < 0.1) { tr.walking = false; tr.t = 0; this.act = 'idle'; } else { moving = true; this.act = 'walk'; }
      } else this.act = 'idle';
    } else if (mode === 'sleep') { this.act = 'sleep'; }

    if (U.fish) {
      if (this.mode === 'toBowl') { this.mode = 'eating'; this.eatT = 4.2; this.eatTot = 4.2; this.act = 'eat'; this.crumbT = 0; }
      if (this.tr) this.tr.walking = false;
      if (this.act === 'walk' || this.act === 'run') this.act = 'idle';
      moving = false;
    }
    if (moving) {
      speed = (this.act === 'run' ? 2.2 : 1.1) * (0.6 + U.scale * 0.4);
      var dd = Math.sqrt(dx * dx + dz * dz);
      g.position.x += dx / dd * speed * dt; g.position.z += dz / dd * speed * dt;
      var want = Math.atan2(dx, dz), diff = want - g.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      g.rotation.y += diff * Math.min(1, dt * 8);
    } else {
      var face = mode === 'eating' ? Math.PI / 2 : (mode === 'trick' && this.tr ? this.tr.face : 0.35), df = face - g.rotation.y;
      while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2;
      g.rotation.y += df * Math.min(1, dt * 4);
    }

    var act = this.act, isRun = act === 'run', isWalk = act === 'walk', isMove = isRun || isWalk;
    var isReptile = !!(U.reptile || U.iguana || (U.pr && (U.pr.sp === 'gecko' || U.pr.sp === 'iguana')));
    var safeDt = dt > 0.0001 ? Math.min(0.05, dt) : 0.016;
    var prevYaw = this._prevYaw == null ? g.rotation.y : this._prevYaw;
    var yawVel = clamp(wrapAngle(g.rotation.y - prevYaw) / safeDt, -8, 8);
    this._prevYaw = g.rotation.y;

    this.phase += dt * (isRun ? 16 : (isWalk ? 9 : 0));
    var amp = isRun ? 0.9 : (isWalk ? 0.5 : 0), sl = act === 'sleep' ? 1 : 0;
    this.sleepK += (sl - this.sleepK) * Math.min(1, dt * 3);
    this.eatK += ((act === 'eat' ? 1 : 0) - this.eatK) * Math.min(1, dt * 6);
    var legLen = U.leg || 0.2;
    for (i = 0; i < 4; i++) {
      var legObj = U.legs[i];
      var lt = quadLegTarget(i, this.phase, amp, isRun, isReptile) + this.sleepK * (i < 2 ? -1.3 : 1.3);
      this.legRot[i] += (lt - this.legRot[i]) * Math.min(1, dt * 12);
      legObj.rotation.x = this.legRot[i];
      if (legObj.position) {
        if (!legObj.userData) legObj.userData = {};
        if (legObj.userData._legBaseY === undefined) legObj.userData._legBaseY = legObj.position.y;
        var swingLift = (isMove && this.sleepK < 0.2) ? Math.max(0, Math.sin(this.phase + (i === 0 ? 0 : (i === 1 ? Math.PI : (i === 2 ? Math.PI * 1.45 : Math.PI * 0.45))) + 1.2)) * (isRun ? 0.065 : 0.038) * legLen : 0;
        legObj.position.y = legObj.userData._legBaseY + swingLift;
      }
    }
    var bobAmp = isRun ? Math.min(0.065, legLen * 0.28) : (isWalk ? Math.min(0.030, legLen * 0.14) : 0);
    var bob = isMove ? Math.abs(Math.sin(this.phase)) * bobAmp : 0;
    var bp = breathProfile(U);
    var brFreq = bp.freq * (act === 'sleep' ? 0.58 : (isRun ? 1.55 : 1));
    this._brPh = (this._brPh || 0) + safeDt * brFreq;
    var brWave = Math.sin(this._brPh);
    var brScale = act === 'sleep' ? 1.22 : (isRun ? 1.28 : 1);
    var upperY = U.upperBase + bob - this.sleepK * legLen * 0.75;
    U.upper.position.y = upperY;
    if (U.hopFn && this.sleepK < 0.1) U.hopFn(this.phase, amp);
    if (U.torso && U.torso.scale) {
      if (U._torsoBaseY === undefined) { U._torsoBaseY = U.torso.scale.y || U.th; U._torsoBaseX = U.torso.scale.x || U.tw || 1; }
      U.torso.scale.y = U._torsoBaseY * (1 + brWave * bp.ampY * brScale);
      U.torso.scale.x = U._torsoBaseX * (1 + brWave * bp.ampX * brScale);
    }
    if (this.jumpT > 0 && !U.fish) { this.jumpT -= dt; g.position.y = Math.abs(Math.sin(t * 8)) * 0.28 * Math.min(1, this.jumpT); } else g.position.y = 0;
    var totalY = upperY + g.position.y;
    var prevY = this._prevY == null ? totalY : this._prevY;
    var bobVel = clamp((totalY - prevY) / safeDt, -5, 5);
    this._prevY = totalY;
    if (this.blob) {
      this.blob.position.x = g.position.x; this.blob.position.z = g.position.z;
      var bs = 1 - Math.min(0.4, g.position.y); this.blob.material.opacity = 0.22 * bs;
    }

    // Reptile lateral S-wave torso undulation + smooth decay when idle
    var sWave = (isReptile && isMove && this.sleepK < 0.2) ? Math.sin(this.phase) * (isRun ? 0.24 : 0.16) : 0;
    if (isReptile) {
      U.upper.rotation.y += (sWave - (U.upper.rotation.y || 0)) * Math.min(1, safeDt * 10);
      U.upper.rotation.z += ((sWave * 0.30) - (U.upper.rotation.z || 0)) * Math.min(1, safeDt * 10);
    } else {
      U.upper.rotation.y = (U.upper.rotation.y || 0) * Math.max(0, 1 - safeDt * 8);
      U.upper.rotation.z = (U.upper.rotation.z || 0) * Math.max(0, 1 - safeDt * 8);
    }

    // Curious idle head tilt + smooth-damped gaze tracking toward interactive target / camera
    var idleCalm = !isMove && this.eatK < 0.2 && this.sleepK < 0.2 && mode !== 'trick';
    if (this._tiltT == null) { this._tiltT = 2.6 + Math.random() * 3.5; this._tiltTg = 0; this._tiltCur = 0; }
    this._tiltT -= safeDt;
    if (this._tiltT <= 0) {
      if (this._tiltTg === 0 && idleCalm) {
        this._tiltTg = (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.12);
        this._tiltT = 1.2 + Math.random() * 1.3;
      } else {
        this._tiltTg = 0;
        this._tiltT = 3.2 + Math.random() * 4.5;
      }
    }
    var wantTilt = idleCalm ? this._tiltTg : 0;
    this._tiltCur = smoothDamp(this._tiltCur, wantTilt, this, '_tiltVel', 0.26, safeDt, 3.0);

    var wantYaw = 0, wantPitch = 0, eyeYaw = 0, eyePitch = 0;
    if (this.sleepK < 0.4 && !U.fish) {
      var tgtObj = (mode === 'eating' || mode === 'toBowl') && this.room && this.room.userData && this.room.userData.bowl
        ? this.room.userData.bowl.position
        : ((this.hand && this.hand.visible) ? this.hand.position : (this.cam ? this.cam.position : null));
      if (tgtObj) {
        var tdx = tgtObj.x - g.position.x, tdz = tgtObj.z - g.position.z;
        var hDist = Math.sqrt(tdx * tdx + tdz * tdz);
        if (hDist > 0.08) {
          var relYaw = wrapAngle(Math.atan2(tdx, tdz) - g.rotation.y);
          var headWY = g.position.y + ((U.upperBase || 0.45) + (U.headBase || 0.25)) * (U.scale || 1);
          var relPitch = Math.atan2(tgtObj.y - headWY, Math.max(0.25, hDist));
          if (Math.abs(relYaw) < 1.85) {
            var gazeK = (1 - this.sleepK) * (mode === 'eating' ? 0.55 : 1);
            wantYaw = clamp(relYaw * 0.52, -0.40, 0.40) * gazeK;
            wantPitch = clamp(-relPitch * 0.36, -0.22, 0.24) * gazeK;
            eyeYaw = clamp((relYaw - wantYaw) * 0.28, -0.20, 0.20) * gazeK;
            eyePitch = clamp((-relPitch - wantPitch) * 0.22, -0.14, 0.14) * gazeK;
          }
        }
      }
    }
    this._lookYaw = smoothDamp(this._lookYaw || 0, wantYaw, this, '_lookYawV', 0.28, safeDt, 3.5);
    this._lookPitch = smoothDamp(this._lookPitch || 0, wantPitch, this, '_lookPitchV', 0.28, safeDt, 3.0);
    this._eyeYaw = smoothDamp(this._eyeYaw || 0, eyeYaw, this, '_eyeYawV', 0.14, safeDt, 5.0);
    this._eyePitch = smoothDamp(this._eyePitch || 0, eyePitch, this, '_eyePitchV', 0.14, safeDt, 5.0);

    U.head.position.y = U.headBase - this.eatK * U.th * 0.55 - this.sleepK * U.th * 0.2 + brWave * 0.004 * (1 - this.sleepK);
    U.head.rotation.x = this.eatK * (0.55 + Math.sin(t * 9) * 0.12) + this.sleepK * 0.35 + this._lookPitch + Math.sin(t * 1.3) * 0.015 + (isMove ? Math.sin(this.phase * 2) * 0.03 : 0);
    U.head.rotation.y = this._lookYaw - (isReptile ? (U.upper.rotation.y || 0) * 0.65 : 0);
    U.head.rotation.z = this._tiltCur + Math.sin(t * 0.7) * 0.02 + c.sad * 0.05;

    var blink = stepBlink(this, safeDt);
    this.blinkT = this._blinkT;
    var open = clamp(1 - 0.88 * c.sleepy - 0.2 * c.sad + 0.12 * c.excited - 0.55 * c.joy * c.joy * (1 - c.excited * 0.6), 0.06, 1.15) * blink;
    var er = 1 + 0.12 * c.excited;
    // Independent left/right ear listening micro-twitches & floppy-ear spring-damper inertia
    if (this._earT0 == null) { this._earT0 = 1.4; this._earT1 = 2.7; this._earTg0 = 0; this._earTg1 = 0; this._earC0 = 0; this._earC1 = 0; this._earSpr0 = 0; this._earSpr1 = 0; this._earVel0 = 0; this._earVel1 = 0; }
    this._earT0 -= safeDt; this._earT1 -= safeDt;
    if (this._earT0 <= 0) { this._earTg0 = this._earTg0 ? 0 : (Math.random() - 0.35) * 0.26 * (1 - this.sleepK); this._earT0 = this._earTg0 ? (0.28 + Math.random() * 0.45) : (1.8 + Math.random() * 3.6); }
    if (this._earT1 <= 0) { this._earTg1 = this._earTg1 ? 0 : (Math.random() - 0.35) * 0.26 * (1 - this.sleepK); this._earT1 = this._earTg1 ? (0.28 + Math.random() * 0.45) : (2.1 + Math.random() * 3.8); }
    this._earC0 += (this._earTg0 - this._earC0) * Math.min(1, safeDt * 12);
    this._earC1 += (this._earTg1 - this._earC1) * Math.min(1, safeDt * 12);
    var earTarget0 = clamp(-bobVel * 0.14 + yawVel * 0.06 + (isRun ? 0.20 : 0), -0.45, 0.55);
    var earTarget1 = clamp(-bobVel * 0.14 - yawVel * 0.06 + (isRun ? 0.20 : 0), -0.45, 0.55);
    springStep(this._earSpr0, this._earVel0, earTarget0, 95, 11, safeDt, this, '_earSpr0', '_earVel0');
    springStep(this._earSpr1, this._earVel1, earTarget1, 95, 11, safeDt, this, '_earSpr1', '_earVel1');
    for (i = 0; i < 2; i++) {
      U.eyes[i].scale.set(er, open * er, 0.6);
      if (U.eyes[i].rotation) { U.eyes[i].rotation.y = this._eyeYaw; U.eyes[i].rotation.x = this._eyePitch; }
      var sd = i === 0 ? -1 : 1;
      U.brows[i].rotation.z = -sd * (c.sad * 0.5 - c.angry * 0.55);
      U.brows[i].position.y = U.hr * (0.42 + 0.06 * c.excited + 0.03 * c.sad - 0.04 * c.angry);
      U.cheeks[i].material.opacity = 0.2 + 0.55 * c.joy;
      var ear = U.ears[i], e = (ear && ear.userData) || {}, droop = c.sad * 0.45 + c.sleepy * 0.2 - c.excited * 0.15 + c.angry * 0.4;
      var earSide = e.side || sd;
      var earTw = i === 0 ? this._earC0 : this._earC1;
      if (e.kind === 'up') {
        ear.rotation.z = -earSide * (0.2 + droop) + Math.sin(t * 1.1 + i) * 0.02 + earTw * 0.55;
        ear.rotation.y = earSide * earTw * 0.85;
      } else if (e.kind === 'hang') {
        var earSpr = i === 0 ? this._earSpr0 : this._earSpr1;
        ear.rotation.z = earSide * (0.12 + droop * 0.5 - c.excited * 0.1 + earSpr) + earTw * 0.22;
        ear.rotation.x = -earSpr * 0.45;
      } else {
        ear.rotation.z = earSide * (0.12 + droop * 0.5 - c.excited * 0.1) + Math.sin(t * 6 * (moving ? 1 : 0.2) + i) * 0.03 * (moving ? 2 : 0) + earTw * 0.2;
      }
    }
    var cv = clamp(c.joy - c.sad - c.angry * 0.6, -1, 1);
    var sg = cv >= 0 ? 1 : -1; U.mouth.scale.set(1, sg * Math.max(0.2, Math.abs(cv)), 1);
    var want = clamp(c.excited * 0.6 + c.joy * 0.3 * (c.joy > 0.6 ? 1 : 0), 0, 1);
    if (act === 'eat') want = 0.5 + 0.5 * Math.sin(t * 12);
    this.openAmt += (want - this.openAmt) * Math.min(1, dt * 10);
    U.jaw.scale.y = 0.01 + this.openAmt * 1.1; U.jaw.visible = this.openAmt > 0.06; U.mouth.visible = this.openAmt < 0.5;

    // Secondary spring-damper inertia for tail + multi-segment tail wave propagation
    var tailTargetY = clamp(-yawVel * 0.18, -0.55, 0.55);
    var tailTargetX = clamp(-bobVel * 0.16 - (isRun ? 0.14 : 0), -0.40, 0.40);
    springStep(this._tailLagY || 0, this._tailVelY || 0, tailTargetY, 68, 8.5, safeDt, this, '_tailLagY', '_tailVelY');
    springStep(this._tailLagX || 0, this._tailVelX || 0, tailTargetX, 72, 9.0, safeDt, this, '_tailLagX', '_tailVelX');
    var wagAmp = (c.joy + c.excited) * 0.5 * (1 - c.sad), freq = 6 + c.excited * 7;
    var repTail = (isReptile && isMove) ? Math.sin(this.phase - 1.1) * (isRun ? 0.52 : 0.36) : 0;
    U.tail.rotation.y = Math.sin(t * freq) * wagAmp + this._tailLagY + repTail;
    U.tail.rotation.x = U.tailBase + c.sad * 0.6 + this.sleepK * 0.3 - c.excited * 0.15 + this._tailLagX;
    stepTailSegments(U.tail, this._tailLagY + repTail * 0.5, this._tailLagX, t, freq, wagAmp + (isReptile && isMove ? 0.35 : 0));

    this.pose(dt);
    if (U.swimFn) {
      U.swimFn(t * (1 + c.excited), this.mode === 'eating' || this.mode === 'sleep'); U.tail.rotation.x = 0;
      this.riseK = (this.riseK || 0) + ((this.mode === 'eating' ? 1 : 0) - (this.riseK || 0)) * Math.min(1, dt * 2.5);
      U.upper.position.y += this.riseK * 0.28; U.upper.rotation.x = -this.riseK * 0.45; U.head.rotation.x = -this.riseK * 0.2;
    }
    if (U.outfitAnim) U.outfitAnim(t, dt);
  };
  Stage.prototype.pose = function (dt) {
    var g = this.pet, U = g.userData, tr = this.mode === 'trick' ? this.tr : null, i;
    var kind = tr && !tr.walking ? tr.kind : '', tt = tr ? tr.t : 0;
    if (tr && !tr.walking) tr.t += dt;
    var want = { sit: 0, down: 0, paw: 0, grin: 0, scr: 0 };
    if (kind === 'shake' || kind === 'grin' || kind === 'nails' || kind === 'snack') want.sit = kind === 'snack' ? 0 : 1;
    if (kind === 'shake' && tt > 0.5 && tt < 3.0) want.paw = 1;
    if (kind === 'nails' && tt > 0.5 && tt < 5.6) want.paw = 0.85;
    if (kind === 'down' && tt > 0.4 && tt < 2.8) want.down = 1;
    if (kind === 'grin' && tt > 0.5 && tt < 2.4) want.grin = 1;
    if (kind === 'scratch' && tt > 0.2 && tt < 3.8) want.scr = 1;
    var P = this.pk || (this.pk = { sit: 0, down: 0, paw: 0, grin: 0, scr: 0 }), k = Math.min(1, dt * 7);
    for (var n in want) P[n] += (want[n] - P[n]) * k;
    var sit = P.sit, dn = P.down, pw = P.paw, gr = P.grin, sc = P.scr;
    U.upper.rotation.x = -0.42 * sit - 0.5 * sc;
    U.upper.position.y -= U.leg * (0.28 * sit + 0.72 * dn) + 0.1 * sc;
    U.head.rotation.x += 0.36 * sit + 0.4 * sc - 0.25 * dn;
    U.legs[2].rotation.x += -1.25 * sit + 1.3 * dn; U.legs[3].rotation.x += -1.25 * sit + 1.3 * dn;
    U.legs[0].rotation.x += -1.3 * dn; U.legs[1].rotation.x += -1.3 * dn;
    if (sc > 0.01) {
      var a = Math.sin(this.t * 14);
      U.legs[0].rotation.x = -1.3 * sc + a * 0.45 * sc; U.legs[1].rotation.x = -1.3 * sc - a * 0.45 * sc;
      if (Math.random() < dt * 8) {
        var o = this.tr.obj.position, bit = mesh(new T.BoxGeometry(0.03, 0.01, 0.02), '#b48850', o.x + (Math.random() - 0.5) * 0.4, 0.45, o.z + (Math.random() - 0.5) * 0.3);
        this.spawn(bit, { vx: (Math.random() - 0.5) * 0.8, vy: 0.6, vz: (Math.random() - 0.5) * 0.8, life: 1.4, floor: 0.03, spin: 6 });
      }
    }
    if (pw > 0.01) {
      var sh = kind === 'shake' ? Math.sin(this.t * 7) * 0.12 : 0;
      U.legs[1].rotation.x = U.legs[1].rotation.x * (1 - pw) + (-1.35 + sh) * pw;
    }
    if (kind === 'shake' && this.hand) {
      var pp = new T.Vector3(); U.legs[1].getWorldPosition(pp);
      var fy = tr.face, rch = U.legLen * U.scale;
      var hx = pp.x + Math.sin(fy) * (rch + 0.08), hz = pp.z + Math.cos(fy) * (rch + 0.08);
      var hv = pw > 0.3; this.hand.visible = hv;
      this.hand.position.set(hx + Math.sin(fy) * (1 - pw) * 0.8, pp.y + Math.sin(this.t * 7) * 0.04 * U.scale, hz + Math.cos(fy) * (1 - pw) * 0.8);
      this.hand.rotation.y = fy;
    } else if (this.hand) this.hand.visible = false;
    if (kind === 'spin') {
      var sp = Math.min(1, tt / 2.0), e = sp < 0.5 ? 2 * sp * sp : 1 - Math.pow(-2 * sp + 2, 2) / 2;
      g.rotation.y = tr.face + e * Math.PI * 4;
      g.position.y = Math.abs(Math.sin(sp * Math.PI * 2)) * 0.12;
      this.phase += dt * 10;
    }
    if (gr > 0.01) {
      U.teeth.visible = gr > 0.35; U.jaw.visible = true; U.mouth.visible = false;
      U.jaw.scale.y = 0.01 + 0.9 * gr; U.head.rotation.x -= 0.15 * gr;
      for (i = 0; i < 2; i++) U.eyes[i].scale.y = Math.max(0.1, U.eyes[i].scale.y * (1 - 0.75 * gr));
      U.cheeks[0].material.opacity = U.cheeks[1].material.opacity = 0.75;
    } else U.teeth.visible = false;
    if (kind === 'nails' && this.clip) {
      var cl = U.claws[1], pp2 = new T.Vector3();
      var idx = Math.floor((tt - 1.2) / 1.3);
      var tgt = cl[Math.max(0, Math.min(2, idx))];
      tgt.getWorldPosition(pp2);
      var phase = ((tt - 1.2) % 1.3) / 1.3, near = tt > 1.0 && idx < 3 ? (phase < 0.6 ? phase / 0.6 : 1) : 0;
      this.clip.position.set(pp2.x + 0.25 * (1 - near) + 0.02, pp2.y + 0.12 * (1 - near) + 0.01, pp2.z + 0.18 * (1 - near) + 0.03);
      this.clip.lookAt(pp2); this.clip.rotation.z += Math.sin(this.t * 30) * 0.05 * near;
      if (idx >= 0 && idx < 3 && phase > 0.65 && tr.cut <= idx) {
        tr.cut = idx + 1;
        var tip = mesh(new T.ConeGeometry(U.legR * 0.16 * U.scale, U.legR * 0.3 * U.scale, 6), '#ffffff', pp2.x, pp2.y, pp2.z);
        this.spawn(tip, { vx: (Math.random() - 0.5) * 0.3, vy: 0.3, vz: 0.25, life: 2.6, floor: 0.02, bounce: 0.35, spin: 9 });
        cl.forEach(function (c, ci) { if (ci === idx) c.scale.y = 0.55; });
        this.boost = 0.6;
      }
      if (tt > 5.3) this.clip.visible = false;
    }
    if (kind === 'snack') {
      var ch = tt > 0.7 && tt < (tr.eatEnd || 2.3) ? 1 : 0;
      this.snK = (this.snK || 0) + (ch - (this.snK || 0)) * k;
      U.head.position.y -= this.snK * U.th * 0.5; U.head.rotation.x += this.snK * (0.55 + Math.sin(this.t * 10) * 0.12);
      U.jaw.visible = true; U.jaw.scale.y = 0.01 + this.snK * (0.5 + 0.5 * Math.sin(this.t * 12)); U.mouth.visible = this.snK < 0.3;
      if (ch && Math.random() < dt * 5) {
        var hp = this.headPos(), cr = mesh(sph(0.015), '#c98a3a', hp.x, Math.max(0.1, hp.y - 0.2), hp.z);
        this.spawn(cr, { vx: (Math.random() - 0.5) * 0.7, vy: 0.6, vz: (Math.random() - 0.5) * 0.7, life: 1.2, floor: 0.03 });
      }
    }
    if (kind === 'snack' && this.prop && tr.eatEnd) {
      var fd2 = this.prop.userData.food, lf2 = clamp(1 - (tt - 0.8) / (tr.eatEnd - 0.8), 0, 1);
      fd2.scale.setScalar(Math.max(0.01, lf2)); fd2.visible = lf2 > 0.02;
    }
    if (kind === 'tongs' && this.prop) {
      var P2 = this.prop, F2 = P2.userData.food, fs = Math.sin(tr.face), fc2 = Math.cos(tr.face), gp = g.position;
      var app = clamp(tt / 0.9, 0, 1), back = clamp((tt - 1.5) / 0.8, 0, 1), dist = tr.reach + 0.35 * (1 - app) + 0.5 * back;
      P2.position.set(gp.x + fs * dist, tr.hy + Math.sin(this.t * 9) * 0.01 * (1 - back) + 0.2 * back, gp.z + fc2 * dist);
      var strike = tt > 0.9 && tt < 1.35 ? Math.sin((tt - 0.9) / 0.45 * Math.PI) : 0;
      U.head.rotation.x -= strike * 0.25; U.upper.position.z = strike * U.hr * 0.5;
      U.jaw.visible = true; U.jaw.scale.y = 0.01 + Math.max(strike, tt > 1.35 && tt < 2.6 ? 0.25 + 0.25 * Math.sin(this.t * 12) : 0);
      U.mouth.visible = strike < 0.2;
      if (U.tongue) { U.tongue.visible = strike > 0.05; U.tongue.scale.y = Math.max(0.001, strike * (tr.reach / U.scale - U.hr * 0.6)); }
      if (tt > 1.15) F2.visible = false;
      if (tt > 2.4) P2.visible = false;
    } else {
      if (U.tongue) U.tongue.visible = false;
      if (!U.fish) U.upper.position.z = 0;
    }
    if (kind === 'toy' && tr.obj) {
      var ob = tr.obj, home = tr.home, ph2 = Math.max(0, tt - 0.2);
      U.head.rotation.x += 0.45 + Math.sin(this.t * 6) * 0.15;
      ob.position.x = home.x + Math.sin(ph2 * 2.3) * 0.18; ob.position.z = home.z + Math.sin(ph2 * 1.7) * 0.1;
      ob.rotation.z = Math.sin(ph2 * 2.3) * 0.6; ob.rotation.x = Math.sin(ph2 * 1.7) * 0.4;
      if (Math.random() < dt * 3) {
        var kb = mesh(sph(0.03), '#8b5a2b', ob.position.x, 0.4, ob.position.z);
        this.spawn(kb, { vx: (Math.random() - 0.5) * 1.2, vy: 1.0, vz: (Math.random() - 0.5) * 1.2, life: 1.2, floor: 0.03, bounce: 0.3, shrinkAfter: 0.8 });
      }
      if (tt > 5.2) { ob.position.copy(home); ob.rotation.set(0, 0, 0); }
    }
    if (tr && !tr.walking && tt >= tr.dur) {
      var done = tr.kind; this.tr = null; this.clearProp(); this.mode = 'wander'; this.act = 'idle'; this.wait = 2; this.boost = 2;
      if (done !== 'snack') this.hearts(3, this.headPos().add(new T.Vector3(0, 0.3, 0)));
      if (this.clip) this.clip.visible = false; if (this.hand) this.hand.visible = false;
      var self = this; setTimeout(function () { if (!self.busy()) self.camGoal = null; }, done === 'snack' ? 300 : 900);
    }
  };

  function autoMood(p) {
    var hr = new Date().getHours();
    if (p.bcs <= 3 || p.happy < 30) return 'sad';
    if (p.bcs >= 8) return 'hungry';
    if (hr >= 0 && hr < 5 && p.happy < 85) return 'sleepy';
    if (p.happy >= 80) return 'happy';
    if (p.happy < 50) return 'sad';
    return 'neutral';
  }

  function mount(container, opts) {
    return loadThree().then(function () { return new Stage(container, opts); });
  }

  // 掛進「我的寵物」面板的 3D 區塊
  function autoAttach() {
    if (!root.PetUI || !root.PetUI.current) return false;
    var stage = null, stageEl = null, msgEl = null, failed = false, mounting = false, lastPreview = null;
    var FAIL = '3D 載入失敗，請連上網路後重新整理。';
    function msg(t) { if (msgEl) msgEl.remove(); var d = msgEl = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#8a6d4a;font-size:14px'; d.textContent = t; stageEl.appendChild(d); }
    function sync(slot, preview) {
      lastPreview = preview || null;
      var p = lastPreview || root.PetUI.current();
      if (!slot || !p) { if (stage) stage.setActive(false); return; }
      if (!stageEl) {
        stageEl = document.createElement('div');
        stageEl.style.cssText = 'width:100%;height:250px;position:relative;background:#f1dfc4';
      }
      if (stageEl.parentNode !== slot) slot.appendChild(stageEl);
      if (failed) { if (stageEl.querySelector('canvas')) stageEl.innerHTML = ''; msg(FAIL); return; }
      if (!stage) {
        if (mounting) return; mounting = true; msg('3D 載入中…');
        mount(stageEl).then(function (s) {
          stage = s; if (msgEl) { msgEl.remove(); msgEl = null; }
          var q = lastPreview || root.PetUI.current(); if (q) { stage.setPet(q); stage.setMood(autoMood(q)); }
          stage.setActive(!!stageEl.parentNode && root.PetUI.isOpen()); stage.resize(); mounting = false;
        }, function () { failed = true; mounting = false; msg(FAIL); });
        return;
      }
      stage.setPet(p); stage.setMood(autoMood(p)); stage.setActive(true); stage.resize();
    }
    root.addEventListener('petui:render', function (e) { sync(e.detail && e.detail.slot, e.detail && e.detail.preview); });
    root.addEventListener('petui:action', function (e) {
      if (!stage || !e.detail) return;
      var d = e.detail;
      if (d.petId && stage.petData && stage.petData.id && d.petId !== stage.petData.id) return;
      if (d.type === 'feed') stage.eat(d.food);
      else if (d.type === 'snack') stage.snack(d.snack);
      else if (d.type === 'trick') stage.trick(d.trick);
      else if (d.type === 'nails') stage.trick('nails');
      else if (d.type === 'toy') stage.trick('toy');
      else if (d.type === 'scratch') stage.trick('scratch');
      else if (d.type === 'bubble') { var hp0 = stage.headPos(); for (var bi = 0; bi < 14; bi++) { var bm = new T.Mesh(sph(0.02 + Math.random() * 0.025), mat('glass', 0xffffff, { opacity: 0.7 })); bm.position.set(hp0.x + (Math.random() - 0.5) * 0.2, hp0.y - 0.2, hp0.z + (Math.random() - 0.5) * 0.2); stage.spawn(bm, { noGrav: true, vy: 0.25 + Math.random() * 0.25, vx: (Math.random() - 0.5) * 0.1, life: 1.4 + Math.random(), delay: Math.random() * 1.2 }); } stage.hearts(3, hp0.add(new T.Vector3(0, 0.4, 0))); }
      else if (d.type === 'bask') { stage.jump(); stage.hearts(3, stage.headPos().add(new T.Vector3(0, 0.3, 0))); }
      else if (d.type === 'play') stage.jump();
    });
    root.Pet3D.stage = function () { return stage; };
    return true;
  }
  // ===== Phase 6: 核心角色混合導入輕量 .glb 架構（可選載入 + 無縫降級） =====
  var GLB_REGISTRY = {
    ash:     { url: './models/ash.glb',     enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '美國短毛貓' },
    shiba:   { url: './models/shiba.glb',   enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '柴犬' },
    corgi:   { url: './models/corgi.glb',   enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '柯基犬' },
    golden:  { url: './models/golden.glb',  enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '黃金獵犬' },
    orange:  { url: './models/orange.glb',  enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '橘貓' },
    calico:  { url: './models/calico.glb',  enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '三花貓' },
    bsh:     { url: './models/bsh.glb',     enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '英國短毛貓' },
    ragdoll: { url: './models/ragdoll.glb', enabled: false, targetHeight: null, yawOffset: 0, draco: false, label: '布偶貓' }
  };
  var GLTF_LOADER_URLS = ['./gltf-loader.module.js'];
  var DRACO_LOADER_URLS = ['./draco-loader.module.js'];
  var GLB_CACHE_MAX = 16;
  var glbCache = Object.create(null);
  var glbCacheOrder = [];
  var glbInflight = Object.create(null);
  var customGlbLoader = null;
  var gltfLoaderInstance = null;
  var gltfLoaderPromise = null;
  var dracoDecoderPath = null;
  var dracoAttached = false;

  function registerGlbBreed(breedId, spec) {
    if (!breedId || !spec) return null;
    var prev = GLB_REGISTRY[breedId] || {};
    var next = {
      url: spec.url !== undefined ? spec.url : (prev.url || ('./models/' + breedId + '.glb')),
      enabled: spec.enabled !== undefined ? !!spec.enabled : !!prev.enabled,
      targetHeight: spec.targetHeight !== undefined ? spec.targetHeight : (prev.targetHeight !== undefined ? prev.targetHeight : null),
      yawOffset: spec.yawOffset !== undefined ? spec.yawOffset : (prev.yawOffset || 0),
      draco: spec.draco !== undefined ? !!spec.draco : !!prev.draco,
      label: spec.label !== undefined ? spec.label : (prev.label || breedId)
    };
    GLB_REGISTRY[breedId] = next;
    return next;
  }
  function setGlbLoader(loader) {
    customGlbLoader = loader || null;
    if (!loader) { gltfLoaderInstance = null; gltfLoaderPromise = null; dracoAttached = false; }
  }
  function setDracoDecoderPath(path) {
    dracoDecoderPath = path || null;
    dracoAttached = false;
  }
  function clearGlbCache() {
    glbCache = Object.create(null);
    glbCacheOrder = [];
    glbInflight = Object.create(null);
  }
  function getGlbCacheSize() {
    return glbCacheOrder.length;
  }
  function importFirstModule(urls) {
    function step(i) {
      if (i >= urls.length) return Promise.resolve(null);
      try {
        return import(urls[i]).catch(function () { return step(i + 1); });
      } catch (e) {
        return Promise.resolve(null);
      }
    }
    return step(0);
  }
  function attachOptionalDraco(loader, path) {
    if (!loader || !path || dracoAttached || typeof loader.setDRACOLoader !== 'function') {
      return Promise.resolve(loader);
    }
    return importFirstModule(DRACO_LOADER_URLS).then(function (mod) {
      var Ctor = mod && (mod.DRACOLoader || mod.default);
      if (typeof Ctor === 'function') {
        try {
          var draco = new Ctor();
          if (typeof draco.setDecoderPath === 'function') draco.setDecoderPath(path);
          loader.setDRACOLoader(draco);
          dracoAttached = true;
        } catch (e) {}
      }
      return loader;
    }, function () { return loader; });
  }
  function ensureGlbLoader(opts) {
    var dPath = (opts && opts.dracoDecoderPath) || dracoDecoderPath;
    if (customGlbLoader) {
      var inst = typeof customGlbLoader === 'function' ? new customGlbLoader() : customGlbLoader;
      return dPath ? attachOptionalDraco(inst, dPath) : Promise.resolve(inst);
    }
    if (gltfLoaderInstance) {
      return dPath ? attachOptionalDraco(gltfLoaderInstance, dPath) : Promise.resolve(gltfLoaderInstance);
    }
    if (gltfLoaderPromise) return gltfLoaderPromise;
    if (typeof navigator !== 'undefined' && navigator.onLine === false && typeof window === 'undefined') {
      return Promise.resolve(null);
    }
    gltfLoaderPromise = importFirstModule(GLTF_LOADER_URLS).then(function (mod) {
      var Ctor = mod && (mod.GLTFLoader || mod.default);
      if (typeof Ctor !== 'function') { gltfLoaderPromise = null; return null; }
      gltfLoaderInstance = new Ctor();
      return dPath ? attachOptionalDraco(gltfLoaderInstance, dPath) : gltfLoaderInstance;
    }, function () {
      gltfLoaderPromise = null;
      return null;
    });
    return gltfLoaderPromise;
  }
  function cloneGlbScene(scene) {
    if (!scene) return null;
    if (typeof scene.clone === 'function') return scene.clone(true);
    return scene;
  }
  function loadGlbModel(breedOrUrl, opts) {
    opts = opts || {};
    if (!breedOrUrl) return Promise.resolve(null);
    var entry = GLB_REGISTRY[breedOrUrl] || null;
    var url = '';
    if (entry) {
      if (!entry.enabled && !opts.force) return Promise.resolve(null);
      url = entry.url;
    } else if (typeof breedOrUrl === 'string' && (breedOrUrl.indexOf('/') >= 0 || /\.(glb|gltf)(\?.*)?$/i.test(breedOrUrl))) {
      url = breedOrUrl;
    } else {
      return Promise.resolve(null);
    }
    if (!url) return Promise.resolve(null);
    if (glbCache[url]) {
      var hit = glbCache[url];
      return Promise.resolve({
        scene: cloneGlbScene(hit.scene),
        animations: hit.animations || [],
        url: url,
        entry: entry,
        fromCache: true
      });
    }
    if (glbInflight[url]) {
      return glbInflight[url].then(function (asset) {
        if (!asset) return null;
        return { scene: cloneGlbScene(asset.scene), animations: asset.animations || [], url: url, entry: entry, fromCache: true };
      });
    }
    var loaderOpts = { dracoDecoderPath: opts.dracoDecoderPath || (entry && entry.draco ? dracoDecoderPath : null) };
    var p = ensureGlbLoader(loaderOpts).then(function (loader) {
      if (!loader) return null;
      var rawP;
      if (typeof loader.loadAsync === 'function') {
        rawP = loader.loadAsync(url);
      } else if (typeof loader.load === 'function') {
        rawP = new Promise(function (resolve, reject) {
          try {
            loader.load(url, resolve, undefined, reject);
          } catch (e) {
            reject(e);
          }
        });
      } else {
        return null;
      }
      return Promise.resolve(rawP).then(function (gltf) {
        if (!gltf || !gltf.scene) return null;
        var asset = { scene: gltf.scene, animations: gltf.animations || [] };
        if (!glbCache[url]) {
          glbCacheOrder.push(url);
          while (glbCacheOrder.length > GLB_CACHE_MAX) {
            var evict = glbCacheOrder.shift();
            delete glbCache[evict];
          }
        }
        glbCache[url] = asset;
        return asset;
      });
    }).catch(function () {
      return null;
    });
    glbInflight[url] = p;
    return p.then(function (asset) {
      delete glbInflight[url];
      if (!asset) return null;
      return { scene: cloneGlbScene(asset.scene), animations: asset.animations || [], url: url, entry: entry, fromCache: false };
    });
  }
  function measureObjectBox(obj) {
    if (!obj) return { minY: 0, maxY: 1, height: 1, cx: 0, cz: 0 };
    if (obj.updateMatrixWorld) obj.updateMatrixWorld(true);
    if (T && typeof T.Box3 === 'function' && typeof T.Vector3 === 'function') {
      try {
        var bx = new T.Box3().setFromObject(obj);
        if (bx && bx.min && bx.max && isFinite(bx.min.y) && isFinite(bx.max.y) && bx.max.y > bx.min.y) {
          var sz = new T.Vector3();
          var ct = new T.Vector3();
          bx.getSize(sz);
          bx.getCenter(ct);
          return { minY: bx.min.y, maxY: bx.max.y, height: sz.y, cx: ct.x, cz: ct.z, box: bx };
        }
      } catch (e) {}
    }
    var minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    var found = false;
    function walkB(n, ox, oy, oz, sx, sy, sz) {
      if (!n) return;
      var px = ox + (n.position ? n.position.x : 0) * sx;
      var py = oy + (n.position ? n.position.y : 0) * sy;
      var pz = oz + (n.position ? n.position.z : 0) * sz;
      var nsx = sx * (n.scale ? n.scale.x : 1);
      var nsy = sy * (n.scale ? n.scale.y : 1);
      var nsz = sz * (n.scale ? n.scale.z : 1);
      if (n.isMesh || n.kind === 'Mesh' || n.geometry) {
        var g = n.geometry;
        var hx = 0.25 * Math.abs(nsx), hy = 0.25 * Math.abs(nsy), hz = 0.25 * Math.abs(nsz);
        if (g && g.boundingBox && g.boundingBox.min && g.boundingBox.max) {
          var y0 = py + g.boundingBox.min.y * nsy, y1 = py + g.boundingBox.max.y * nsy;
          var x0 = px + g.boundingBox.min.x * nsx, x1 = px + g.boundingBox.max.x * nsx;
          var z0 = pz + g.boundingBox.min.z * nsz, z1 = pz + g.boundingBox.max.z * nsz;
          minY = Math.min(minY, y0, y1); maxY = Math.max(maxY, y0, y1);
          minX = Math.min(minX, x0, x1); maxX = Math.max(maxX, x0, x1);
          minZ = Math.min(minZ, z0, z1); maxZ = Math.max(maxZ, z0, z1);
        } else {
          minY = Math.min(minY, py - hy); maxY = Math.max(maxY, py + hy);
          minX = Math.min(minX, px - hx); maxX = Math.max(maxX, px + hx);
          minZ = Math.min(minZ, pz - hz); maxZ = Math.max(maxZ, pz + hz);
        }
        found = true;
      }
      var ch = n.children;
      if (ch) for (var i = 0; i < ch.length; i++) walkB(ch[i], px, py, pz, nsx, nsy, nsz);
    }
    walkB(obj, 0, 0, 0, 1, 1, 1);
    if (!found || !isFinite(minY) || maxY <= minY) return { minY: 0, maxY: 1, height: 1, cx: 0, cz: 0 };
    return { minY: minY, maxY: maxY, height: maxY - minY, cx: (minX + maxX) * 0.5, cz: (minZ + maxZ) * 0.5 };
  }
  function normalizeGlbPet(glbScene, targetHeight, entry) {
    if (!glbScene) return null;
    entry = entry || {};
    if (entry.yawOffset && glbScene.rotation) glbScene.rotation.y = (glbScene.rotation.y || 0) + entry.yawOffset;
    var b0 = measureObjectBox(glbScene);
    var wantH = (entry.targetHeight && entry.targetHeight > 0) ? entry.targetHeight : ((targetHeight && targetHeight > 0) ? targetHeight : 1.0);
    var normScale = (b0.height > 1e-4) ? (wantH / b0.height) : 1.0;
    if (glbScene.scale) {
      if (typeof glbScene.scale.multiplyScalar === 'function') glbScene.scale.multiplyScalar(normScale);
      else if (typeof glbScene.scale.setScalar === 'function') glbScene.scale.setScalar((glbScene.scale.x || 1) * normScale);
      else { glbScene.scale.x = (glbScene.scale.x || 1) * normScale; glbScene.scale.y = (glbScene.scale.y || 1) * normScale; glbScene.scale.z = (glbScene.scale.z || 1) * normScale; }
    }
    var b1 = measureObjectBox(glbScene);
    if (glbScene.position) {
      glbScene.position.x = (glbScene.position.x || 0) - b1.cx;
      glbScene.position.y = (glbScene.position.y || 0) - b1.minY;
      glbScene.position.z = (glbScene.position.z || 0) - b1.cz;
    }
    var b2 = measureObjectBox(glbScene);
    // 套用 Phase 1–2 陰影與收斂環境光基準（envMapIntensity <= 0.72，避免泛白）
    enableShadows(glbScene, { cast: true, receive: true });
    walkNodes(glbScene, function (n) {
      if (!n || !(n.isMesh || n.kind === 'Mesh')) return;
      var mats = Array.isArray(n.material) ? n.material : (n.material ? [n.material] : []);
      for (var mi = 0; mi < mats.length; mi++) {
        var m = mats[mi];
        if (!m) continue;
        if (typeof m.envMapIntensity === 'number') {
          if (m.envMapIntensity > 0.72) m.envMapIntensity = 0.72;
        } else {
          m.envMapIntensity = 0.52;
        }
        if (m.sheen !== undefined && m.sheen > 0.28) m.sheen = 0.28;
        m.needsUpdate = true;
      }
    });
    return { root: glbScene, scale: normScale, minY: b2.minY, height: b2.height, box: b2 };
  }
  function mapGlbSockets(glbRoot, U) {
    if (!glbRoot) return null;
    var found = { head: null, upper: null, tail: null, legs: [null, null, null, null], ears: [null, null], eyes: [null, null] };
    walkNodes(glbRoot, function (n) {
      if (!n || !n.name) return;
      var nm = String(n.name).trim();
      var lo = nm.toLowerCase();
      if (!found.head && (/^(head|socket_head|bone_head|mixamorighead)$/.test(lo) || (lo.indexOf('head') >= 0 && lo.indexOf('ear') < 0 && lo.indexOf('hair') < 0))) found.head = n;
      else if (!found.upper && /^(upper|torso|spine|spine1|spine2|chest|body|socket_upper)$/.test(lo)) found.upper = n;
      else if (!found.tail && (/^(tail|tail_01|tail01|tail_base|socket_tail)$/.test(lo) || (lo.indexOf('tail') >= 0 && lo.indexOf('tip') < 0))) found.tail = n;
      else if (/leg_fl|front_left|legfl|fl_leg/.test(lo) && !found.legs[0]) found.legs[0] = n;
      else if (/leg_fr|front_right|legfr|fr_leg/.test(lo) && !found.legs[1]) found.legs[1] = n;
      else if (/leg_bl|back_left|hind_left|legbl|bl_leg/.test(lo) && !found.legs[2]) found.legs[2] = n;
      else if (/leg_br|back_right|hind_right|legbr|br_leg/.test(lo) && !found.legs[3]) found.legs[3] = n;
      else if (/ear_l|left_ear|earl/.test(lo) && !found.ears[0]) found.ears[0] = n;
      else if (/ear_r|right_ear|earr/.test(lo) && !found.ears[1]) found.ears[1] = n;
      else if (/eye_l|left_eye|eyel/.test(lo) && !found.eyes[0]) found.eyes[0] = n;
      else if (/eye_r|right_eye|eyer/.test(lo) && !found.eyes[1]) found.eyes[1] = n;
    });
    var b = measureObjectBox(glbRoot);
    var h = b.height > 1e-4 ? b.height : 1.0;
    if (!found.upper) {
      var uGrp = new T.Group(); uGrp.name = 'Socket_Upper'; uGrp.position.set(0, h * 0.52, 0); glbRoot.add(uGrp); found.upper = uGrp;
    }
    if (!found.head) {
      var hGrp = new T.Group(); hGrp.name = 'Socket_Head'; hGrp.position.set(0, h * 0.78, h * 0.28); glbRoot.add(hGrp); found.head = hGrp;
    }
    if (!found.tail) {
      var tGrp = new T.Group(); tGrp.name = 'Socket_Tail'; tGrp.position.set(0, h * 0.48, -h * 0.34); glbRoot.add(tGrp); found.tail = tGrp;
    }
    var legsOut = found.legs.filter(Boolean);
    var earsOut = found.ears.filter(Boolean);
    var eyesOut = found.eyes.filter(Boolean);
    var sockets = { head: found.head, upper: found.upper, tail: found.tail, legs: legsOut, ears: earsOut, eyes: eyesOut };
    if (U) {
      if (!U.proceduralSockets) {
        U.proceduralSockets = { head: U.head, upper: U.upper, tail: U.tail, legs: U.legs, ears: U.ears, eyes: U.eyes };
      }
      U.glbSockets = sockets;
      U.upper = sockets.upper;
      U.head = sockets.head;
      U.tail = sockets.tail;
      if (sockets.legs.length) U.legs = sockets.legs;
      if (sockets.ears.length) U.ears = sockets.ears;
      if (sockets.eyes.length) U.eyes = sockets.eyes;
      if (U.upper && U.upper.position) U.upperBase = U.upper.position.y;
      if (U.head && U.head.position) U.headBase = U.head.position.y;
    }
    return sockets;
  }
  function upgradePetWithGlb(petGroup, breedId, opts) {
    if (!petGroup || !breedId) return Promise.resolve(false);
    var U = petGroup.userData || (petGroup.userData = {});
    var entry = GLB_REGISTRY[breedId] || null;
    if (!entry || (!entry.enabled && !(opts && opts.force))) {
      U.glbState = 'procedural';
      return Promise.resolve(false);
    }
    U.glbState = 'loading';
    var procParts = [];
    if (petGroup.children) {
      for (var i = 0; i < petGroup.children.length; i++) {
        var ch = petGroup.children[i];
        if (!ch || (ch.userData && ch.userData._glbWrapper)) continue;
        procParts.push(ch);
      }
    }
    var origScale = (petGroup.scale && petGroup.scale.y) ? petGroup.scale.y : 1;
    var procBox = measureObjectBox(petGroup);
    var localTargetH = (entry.targetHeight && entry.targetHeight > 0)
      ? entry.targetHeight
      : (origScale > 1e-4 ? (procBox.height / origScale) : procBox.height);
    return loadGlbModel(breedId, opts).then(function (asset) {
      if (!asset || !asset.scene) {
        U.glbState = 'fallback';
        for (var pi = 0; pi < procParts.length; pi++) procParts[pi].visible = true;
        return false;
      }
      var glbWrap = new T.Group();
      glbWrap.name = 'GLB_' + breedId;
      glbWrap.userData = { _glbWrapper: true, breedId: breedId, url: asset.url };
      glbWrap.add(asset.scene);
      var norm = normalizeGlbPet(asset.scene, localTargetH, entry);
      for (var hi = 0; hi < procParts.length; hi++) procParts[hi].visible = false;
      petGroup.add(glbWrap);
      var sockets = mapGlbSockets(asset.scene, U);
      U.glbRoot = glbWrap;
      U.glbNorm = norm;
      U.glbState = 'loaded';
      U.glbAnimations = asset.animations || [];
      if (U.glbSockets && sockets) U.glbSockets = sockets;
      return true;
    }, function () {
      U.glbState = 'fallback';
      for (var fi = 0; fi < procParts.length; fi++) procParts[fi].visible = true;
      return false;
    });
  }

  function boot() {
    var tries = 0, iv = setInterval(function () {
      tries++; if (autoAttach() || tries > 40) clearInterval(iv);
    }, 250);
  }

  root.Pet3D = { mount: mount, autoMood: autoMood, loadThree: loadThree, PARAMS: PARAMS, createWildBirds: createWildBirds, createWildSquirrels: createWildSquirrels, getQuality: getQuality, setQuality: setQuality, getOutlines: getOutlines, setOutlines: setOutlines, mat: mat, clearMatCache: clearMatCache, getMatCacheSize: getMatCacheSize, MAT_PRESETS: MAT_PRESETS, furTex: furTex, scaleTex: scaleTex, shellTex: shellTex, featherTex: featherTex, woodTex: woodTex, woodBumpTex: woodBumpTex, fabricTex: fabricTex, texMat: texMat, irisTex: irisTex, clearTexCache: clearTexCache, getTexCacheSize: getTexCacheSize, sculptedTorsoGeo: sculptedTorsoGeo, taperedLimbGeo: taperedLimbGeo, sculptedPaw: sculptedPaw, curvedTail: curvedTail, buildLayeredEye: buildLayeredEye, sculptedEarPinna: sculptedEarPinna, sculptedMuzzle: sculptedMuzzle, teardropTuftGeo: teardropTuftGeo, addLongHairTufts: addLongHairTufts, sculptedBirdWing: sculptedBirdWing, sculptedTailFan: sculptedTailFan, sculptedBeak: sculptedBeak, sculptedCarapaceGeo: sculptedCarapaceGeo, clearSculptGeoCache: clearSculptGeoCache, getSculptGeoCacheSize: getSculptGeoCacheSize, wrapAngle: wrapAngle, smoothDamp: smoothDamp, springStep: springStep, breathProfile: breathProfile, stepBlink: stepBlink, quadLegTarget: quadLegTarget, stepTailSegments: stepTailSegments, GLB_REGISTRY: GLB_REGISTRY, registerGlbBreed: registerGlbBreed, setGlbLoader: setGlbLoader, setDracoDecoderPath: setDracoDecoderPath, loadGlbModel: loadGlbModel, clearGlbCache: clearGlbCache, getGlbCacheSize: getGlbCacheSize, normalizeGlbPet: normalizeGlbPet, mapGlbSockets: mapGlbSockets, upgradePetWithGlb: upgradePetWithGlb, _setThree: function (m) { T = m; },
    _i: function () { return { T: T, container: container, buildPet: buildPet, toon: toon, mat: mat, clearMatCache: clearMatCache, getMatCacheSize: getMatCacheSize, MAT_PRESETS: MAT_PRESETS, furTex: furTex, scaleTex: scaleTex, shellTex: shellTex, featherTex: featherTex, woodTex: woodTex, woodBumpTex: woodBumpTex, fabricTex: fabricTex, texMat: texMat, irisTex: irisTex, clearTexCache: clearTexCache, getTexCacheSize: getTexCacheSize, sculptedTorsoGeo: sculptedTorsoGeo, taperedLimbGeo: taperedLimbGeo, sculptedPaw: sculptedPaw, curvedTail: curvedTail, buildLayeredEye: buildLayeredEye, sculptedEarPinna: sculptedEarPinna, sculptedMuzzle: sculptedMuzzle, teardropTuftGeo: teardropTuftGeo, addLongHairTufts: addLongHairTufts, sculptedBirdWing: sculptedBirdWing, sculptedTailFan: sculptedTailFan, sculptedBeak: sculptedBeak, sculptedCarapaceGeo: sculptedCarapaceGeo, clearSculptGeoCache: clearSculptGeoCache, getSculptGeoCacheSize: getSculptGeoCacheSize, wrapAngle: wrapAngle, smoothDamp: smoothDamp, springStep: springStep, breathProfile: breathProfile, stepBlink: stepBlink, quadLegTarget: quadLegTarget, stepTailSegments: stepTailSegments, GLB_REGISTRY: GLB_REGISTRY, registerGlbBreed: registerGlbBreed, setGlbLoader: setGlbLoader, setDracoDecoderPath: setDracoDecoderPath, loadGlbModel: loadGlbModel, clearGlbCache: clearGlbCache, getGlbCacheSize: getGlbCacheSize, normalizeGlbPet: normalizeGlbPet, mapGlbSockets: mapGlbSockets, upgradePetWithGlb: upgradePetWithGlb, outline: outline, getOutlines: getOutlines, setOutlines: setOutlines, withMatKind: withMatKind, mesh: mesh, sph: sph, snackMesh: snackMesh, heartGeo: heartGeo, feedProp: feedProp, createWildBirds: createWildBirds, createWildSquirrels: createWildSquirrels, getQuality: getQuality, setQuality: setQuality, setupRenderer: setupRenderer, createProceduralEnv: createProceduralEnv, applyEnvMap: applyEnvMap, disposeEnv: disposeEnv, setupLights: setupLights, enableShadows: enableShadows, initSceneRendering: initSceneRendering }; } };
  if (typeof Object.defineProperty === 'function') {
    Object.defineProperty(root.Pet3D, 'quality', { get: getQuality, set: setQuality, enumerable: true, configurable: true });
  } else {
    root.Pet3D.quality = renderQuality;
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
