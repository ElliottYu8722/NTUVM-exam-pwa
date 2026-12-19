/* pet-campus.js  臺大校總區真實比例縮尺 3D 地圖、細緻校園路網、空間網格碰撞、活大、獸醫系館＆後草皮、動物醫院＆大停車場、臺科大、臺大土地公廟＆放天燈、椰林測速槍、日夜天空 */
(function (root) {
  'use strict';

  // 真實比例 ~1:2.2 縮尺校總區：-Z=東(總圖/獸醫/動物醫院), +Z=西(正門/羅斯福路), -X=北(活大/醉月湖/體大/新生南), +X=南(舟山路/土地公廟/管院/基隆路)
  var BOUNDS = { x0: -286, x1: 326, z0: -262, z1: 242 };

  var TELEPORTS = [
    { id: 'gate', name: '臺大正門・羅斯福路', short: '臺大正門', x: 0, z: 204, ry: Math.PI, color: '#9a5438' },
    { id: 'palm', name: '椰林大道・測速區', short: '椰林大道', x: 0, z: 18, ry: Math.PI, color: '#4aa94e' },
    { id: 'lib', name: '總圖書館・討論室', short: '總圖書館', x: 0, z: -24, ry: Math.PI, color: '#b4573b' },
    { id: 'huoda', name: '第一學生活動中心（活大）', short: '活大', x: -36, z: -28, ry: Math.PI, color: '#c4463a' },
    { id: 'vet', name: '獸醫系館（一館・三館）', short: '獸醫系館', x: 90, z: -125, ry: 0, color: '#d97b3e' },
    { id: 'vet_lawn', name: '獸醫系後草皮', short: '獸醫後草皮', x: 96, z: -160, ry: 0, color: '#58b353' },
    { id: 'hosp_park', name: '臺大動物醫院（大停車場）', short: '動物醫院', x: 196, z: -168, ry: Math.PI / 2, color: '#2b7cd3' },
    { id: 'temple', name: '臺大土地公廟（伯公亭）', short: '土地公廟', x: 138, z: 185, ry: Math.PI, color: '#d6453a' },
    { id: 'lantern', name: '伯公亭・放天燈廣場', short: '放天燈', x: 160, z: 160, ry: Math.PI / 2, color: '#f08a24' },
    { id: 'lake', name: '醉月湖・湖心亭', short: '醉月湖', x: -120, z: -24, ry: -Math.PI / 2, color: '#3b9cd9' },
    { id: 'xiaofu', name: '小福・普通・博雅', short: '小福廣場', x: -64, z: 24, ry: Math.PI, color: '#8f6bd1' },
    { id: 'gym', name: '綜合體育館・田徑場', short: '體大操場', x: -194, z: 112, ry: -Math.PI / 2, color: '#e06448' },
    { id: 'zhoushan', name: '舟山路・鹿鳴堂・管院', short: '舟山路', x: 108, z: 88, ry: Math.PI, color: '#6b9a52' },
    { id: 'eecs', name: '電資館群・社科法學院', short: '電資社科', x: -118, z: -160, ry: 0, color: '#4d7a9e' }
  ];

  var ZONES = [
    { name: '臺大附設動物醫院', x0: 258, x1: 316, z0: -202, z1: -136 },
    { name: '臺大動物醫院大停車場', x0: 182, x1: 258, z0: -202, z1: -136 },
    { name: '臺科大', x0: 196, x1: 326, z0: -130, z1: -30 },
    { name: '基隆路三段', x0: 152, x1: 182, z0: -260, z1: 44 },
    { name: '獸醫系後草皮', x0: 52, x1: 140, z0: -194, z1: -130 },
    { name: '獸醫專業學院（獸醫一館・三館）', x0: 52, x1: 140, z0: -130, z1: -76 },
    { name: '水杉道', x0: 38, x1: 54, z0: -198, z1: -32 },
    { name: '臺大土地公廟（伯公亭）', x0: 126, x1: 152, z0: 168, z1: 194 },
    { name: '祈福放天燈廣場', x0: 152, x1: 184, z0: 144, z1: 172 },
    { name: '第一學生活動中心（活大）', x0: -52, x1: -22, z0: -58, z1: -22 },
    { name: '總圖書館廣場', x0: -22, x1: 22, z0: -45, z1: -18 },
    { name: '振興草坪（總圖後草坪）', x0: -26, x1: 26, z0: -78, z1: -45 },
    { name: '椰林大道', x0: -24, x1: 24, z0: -18, z1: 220 },
    { name: '醉月湖', x0: -182, x1: -120, z0: -56, z1: 4 },
    { name: '綜合體育館・臺大田徑場', x0: -264, x1: -188, z0: 10, z1: 168 },
    { name: '小福・普通・博雅教學館區', x0: -116, x1: -24, z0: -20, z1: 150 },
    { name: '楓香道・工學院・電資學院', x0: -192, x1: -20, z0: -236, z1: -80 },
    { name: '社科院・法學院區', x0: -264, x1: -192, z0: -240, z1: -76 },
    { name: '舟山路・鹿鳴堂・管院區', x0: 24, x1: 190, z0: -76, z1: 218 },
    { name: '臺大校總區', x0: -320, x1: 350, z0: -280, z1: 260 }
  ];

  var PRAY_OPTIONS = [
    { id: 'vet_board', label: '獸醫師國考一次過關' },
    { id: 'all_pass', label: '期中期末考全部 All Pass' },
    { id: 'prof_save', label: '祈求教授撈撈' },
    { id: 'pet_health', label: '家裡毛孩健康平安長大' }
  ];

  var FORTUNES = [
    { grade: '上上籤', title: '金榜題名・獨占鰲頭', poem: '椰林春風送捷報，仙草甘甜福自來；\n題題下筆如有神，國考高分榜上開！', blessing: '土地公已收下心意，考運加持 +100%！' },
    { grade: '大吉籤', title: '百戰百勝・All Pass', poem: '伯公亭前香火旺，勤讀不負有心人；\n選擇題目皆看過，申論下筆滿分成！', blessing: '獲得福德正神庇佑，寫題直覺特別準！' },
    { grade: '上吉籤', title: '柳暗花明・教授撈撈', poem: '莫道期中期末難，教授心軟肯撈撈；\n考場沉著添靈感，順利過關笑開顏！', blessing: '土地公微微點頭，教授分數會溫柔以待！' },
    { grade: '大吉籤', title: '仁心仁術・妙手回春', poem: '獸醫路上多暖意，愛護生靈積善緣；\n學業臨床雙豐收，前程似錦福綿延！', blessing: '土地公與虎爺一同守護你和毛孩們！' },
    { grade: '上上籤', title: '心想事成・好運連連', poem: '清香三柱表丹心，仙草蜜香滿亭林；\n所求考試皆順遂，喜訊不久即登門！', blessing: '擲出響亮聖筊，考試過關穩穩的！' }
  ];

  var LANTERN_COLORS = [
    { id: 'red', name: '鴻運紅（金榜題名）', hex: '#e85042', glow: '#ff9675', wish: '獸醫國考一次過關！' },
    { id: 'gold', name: '狀元金（歐趴滿分）', hex: '#f2b830', glow: '#ffe27a', wish: '期中期末全部 All Pass！' },
    { id: 'pink', name: '暖心粉（毛孩平安）', hex: '#f07aa8', glow: '#ffb8d4', wish: '所有毛孩都健康快樂！' },
    { id: 'blue', name: '晴空藍（學業順利）', hex: '#4ca6e8', glow: '#9ad4ff', wish: '實習臨床一切順利！' },
    { id: 'orange', name: '朝陽橘（心想事成）', hex: '#f08234', glow: '#ffbd75', wish: '每天都平安順心！' }
  ];

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(h) {
    var s = String(h || '#ffffff').replace('#', '');
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    var n = parseInt(s, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgbToHex(r, g, b) {
    var f = function (v) { var x = clamp(Math.round(v), 0, 255).toString(16); return x.length < 2 ? '0' + x : x; };
    return '#' + f(r) + f(g) + f(b);
  }
  function lerpHex(h1, h2, t) {
    var a = hexToRgb(h1), b = hexToRgb(h2);
    return rgbToHex(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
  }

  /* ---------- 動態日夜天空狀態計算（依當地時間 0..24h） ---------- */
  var SKY_KEYS = [
    { h: 0.0,  sky: '#0c1630', fog: '#142244', hs: '#3c5686', hg: '#1c2638', hi: 0.52, dc: '#8fb4ff', di: 0.42, nf: 1.0,  label: '深夜' },
    { h: 4.5,  sky: '#132042', fog: '#1e2e57', hs: '#4a6494', hg: '#253145', hi: 0.56, dc: '#9bb8f5', di: 0.45, nf: 0.92, label: '凌晨' },
    { h: 5.8,  sky: '#e59a84', fog: '#f1b99d', hs: '#ffd8be', hg: '#7d8a68', hi: 0.88, dc: '#ffb27d', di: 0.92, nf: 0.35, label: '日出' },
    { h: 7.2,  sky: '#8ecdf7', fog: '#b2defa', hs: '#eef7ff', hg: '#a2c98a', hi: 1.08, dc: '#fff1d6', di: 1.18, nf: 0.04, label: '清晨' },
    { h: 11.5, sky: '#a5dcff', fog: '#bde6ff', hs: '#ffffff', hg: '#b8d89a', hi: 1.18, dc: '#ffffff', di: 1.32, nf: 0.0,  label: '白天' },
    { h: 16.0, sky: '#9ad2fa', fog: '#bce0fa', hs: '#fff9eb', hg: '#b4d090', hi: 1.14, dc: '#ffefc8', di: 1.24, nf: 0.0,  label: '午後' },
    { h: 17.7, sky: '#f29368', fog: '#f6b186', hs: '#ffd1a8', hg: '#8a825e', hi: 0.92, dc: '#ff9a5a', di: 1.02, nf: 0.32, label: '黃昏' },
    { h: 19.0, sky: '#2a3d6e', fog: '#3a4b7d', hs: '#6b7db2', hg: '#2d3748', hi: 0.65, dc: '#90a9eb', di: 0.55, nf: 0.82, label: '入夜' },
    { h: 20.5, sky: '#101d3b', fog: '#192a4f', hs: '#405a8c', hg: '#1d2739', hi: 0.54, dc: '#8fb4ff', di: 0.44, nf: 0.98, label: '夜晚' },
    { h: 24.0, sky: '#0c1630', fog: '#142244', hs: '#3c5686', hg: '#1c2638', hi: 0.52, dc: '#8fb4ff', di: 0.42, nf: 1.0,  label: '深夜' }
  ];

  function getSkyState(hour) {
    var h = ((Number(hour) || 0) % 24 + 24) % 24;
    var a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
    for (var i = 0; i < SKY_KEYS.length - 1; i++) {
      if (h >= SKY_KEYS[i].h && h <= SKY_KEYS[i + 1].h) {
        a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break;
      }
    }
    var span = Math.max(1e-4, b.h - a.h);
    var t = clamp((h - a.h) / span, 0, 1);
    var nf = lerp(a.nf, b.nf, t);
    var dayFrac = (h - 6) / 12;
    var sunAng = dayFrac * Math.PI;
    var sunR = 290;
    var sunZ = -Math.cos(sunAng) * sunR;
    var sunY = Math.sin(sunAng) * 200;
    var sunX = -55;
    var moonAng = sunAng + Math.PI;
    var moonZ = -Math.cos(moonAng) * sunR;
    var moonY = Math.sin(moonAng) * 185;
    var moonX = 50;
    return {
      hour: h,
      label: t < 0.5 ? a.label : b.label,
      skyHex: lerpHex(a.sky, b.sky, t),
      fogHex: lerpHex(a.fog, b.fog, t),
      hemiSky: lerpHex(a.hs, b.hs, t),
      hemiGround: lerpHex(a.hg, b.hg, t),
      hemiInt: lerp(a.hi, b.hi, t),
      dirCol: lerpHex(a.dc, b.dc, t),
      dirInt: lerp(a.di, b.di, t),
      nightFactor: nf,
      sunPos: { x: sunX, y: sunY, z: sunZ },
      moonPos: { x: moonX, y: moonY, z: moonZ },
      sunVisible: sunY > -20,
      moonVisible: moonY > -18
    };
  }

  /* ---------- 空間雜湊網格＋OBB旋轉矩形＋圓形碰撞系統 ---------- */
  function createCollider(bounds, cellSize) {
    var bnd = bounds || BOUNDS;
    var cs = cellSize || 22;
    var circles = [];
    var obbs = [];
    var restricted = [];
    var gridC = {};
    var gridB = {};

    function cellKey(cx, cz) { return cx + ',' + cz; }
    function insertGrid(map, x0, x1, z0, z1, idx) {
      var gx0 = Math.floor(x0 / cs), gx1 = Math.floor(x1 / cs);
      var gz0 = Math.floor(z0 / cs), gz1 = Math.floor(z1 / cs);
      for (var gx = gx0; gx <= gx1; gx++) {
        for (var gz = gz0; gz <= gz1; gz++) {
          var k = cellKey(gx, gz);
          if (!map[k]) map[k] = [];
          map[k].push(idx);
        }
      }
    }

    function addCircle(c) {
      var idx = circles.length;
      circles.push(c);
      var r = (c.r || 0.5) + 1.0;
      insertGrid(gridC, c.x - r, c.x + r, c.z - r, c.z + r, idx);
      return c;
    }

    function addBox(b) {
      var obb;
      if (b.x0 != null && b.x1 != null) {
        obb = {
          cx: (b.x0 + b.x1) / 2,
          cz: (b.z0 + b.z1) / 2,
          hx: Math.abs(b.x1 - b.x0) / 2,
          hz: Math.abs(b.z1 - b.z0) / 2,
          ry: b.ry || 0,
          tag: b.tag || '',
          restricted: !!b.restricted
        };
      } else {
        obb = {
          cx: b.cx || 0, cz: b.cz || 0,
          hx: Math.abs(b.hx || 1), hz: Math.abs(b.hz || 1),
          ry: b.ry || 0,
          tag: b.tag || '',
          restricted: !!b.restricted
        };
      }
      obb.cos = Math.cos(obb.ry);
      obb.sin = Math.sin(obb.ry);
      var extX = Math.abs(obb.cos) * obb.hx + Math.abs(obb.sin) * obb.hz + 1.2;
      var extZ = Math.abs(obb.sin) * obb.hx + Math.abs(obb.cos) * obb.hz + 1.2;
      var idx = obbs.length;
      obbs.push(obb);
      insertGrid(gridB, obb.cx - extX, obb.cx + extX, obb.cz - extZ, obb.cz + extZ, idx);
      if (obb.restricted) restricted.push(obb);
      return obb;
    }

    function resolveOBB(p, rad, b) {
      var dx = p.x - b.cx, dz = p.z - b.cz;
      var lx = dx * b.cos - dz * b.sin;
      var lz = dx * b.sin + dz * b.cos;
      var ex = b.hx + rad, ez = b.hz + rad;
      if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return false;

      var clx = clamp(lx, -b.hx, b.hx);
      var clz = clamp(lz, -b.hz, b.hz);
      var rx = lx - clx, rz = lz - clz;
      var d2 = rx * rx + rz * rz;
      var nlx = lx, nlz = lz;

      if (d2 > 1e-8) {
        var d = Math.sqrt(d2);
        if (d >= rad) return false;
        var push = rad - d;
        nlx += (rx / d) * push;
        nlz += (rz / d) * push;
      } else {
        var penX = ex - Math.abs(lx);
        var penZ = ez - Math.abs(lz);
        if (penX < penZ) nlx = lx >= 0 ? ex : -ex;
        else nlz = lz >= 0 ? ez : -ez;
      }

      p.x = b.cx + nlx * b.cos + nlz * b.sin;
      p.z = b.cz - nlx * b.sin + nlz * b.cos;
      return true;
    }

    function collide(p, rad, skipTables) {
      var r = rad || 0.35;
      var gx0 = Math.floor((p.x - r - 1) / cs), gx1 = Math.floor((p.x + r + 1) / cs);
      var gz0 = Math.floor((p.z - r - 1) / cs), gz1 = Math.floor((p.z + r + 1) / cs);
      var seenC = {}, seenB = {}, hitRestricted = null;
      var gx, gz, k, arr, i, idx;

      for (gx = gx0; gx <= gx1; gx++) {
        for (gz = gz0; gz <= gz1; gz++) {
          k = cellKey(gx, gz);
          arr = gridC[k];
          if (arr) {
            for (i = 0; i < arr.length; i++) {
              idx = arr[i];
              if (seenC[idx]) continue;
              seenC[idx] = 1;
              var ob = circles[idx];
              if (skipTables && ob.table) continue;
              var dx = p.x - ob.x, dz = p.z - ob.z;
              var mr = ob.r + r;
              var d2 = dx * dx + dz * dz;
              if (d2 < mr * mr && d2 > 1e-8) {
                var d = Math.sqrt(d2);
                p.x = ob.x + (dx / d) * mr;
                p.z = ob.z + (dz / d) * mr;
              }
            }
          }
          arr = gridB[k];
          if (arr) {
            for (i = 0; i < arr.length; i++) {
              idx = arr[i];
              if (seenB[idx]) continue;
              seenB[idx] = 1;
              var bx = obbs[idx];
              if (resolveOBB(p, r, bx) && bx.restricted) {
                hitRestricted = bx.tag || 'restricted';
              }
            }
          }
        }
      }
      for (idx in seenB) {
        var bx2 = obbs[idx];
        if (resolveOBB(p, r, bx2) && bx2.restricted) {
          hitRestricted = bx2.tag || 'restricted';
        }
      }
      p.x = clamp(p.x, bnd.x0, bnd.x1);
      p.z = clamp(p.z, bnd.z0, bnd.z1);
      return hitRestricted;
    }

    function isCameraBlocked(fx, fz, dirX, dirZ, dist) {
      var steps = 4;
      for (var s = 1; s <= steps; s++) {
        var t = (dist * s) / steps;
        var px = fx + dirX * t, pz = fz + dirZ * t;
        var k = cellKey(Math.floor(px / cs), Math.floor(pz / cs));
        var arr = gridB[k];
        if (arr) {
          for (var i = 0; i < arr.length; i++) {
            var b = obbs[arr[i]];
            var dx = px - b.cx, dz = pz - b.cz;
            var lx = dx * b.cos - dz * b.sin;
            var lz = dx * b.sin + dz * b.cos;
            if (Math.abs(lx) < b.hx + 0.3 && Math.abs(lz) < b.hz + 0.3) return true;
          }
        }
      }
      return false;
    }

    return {
      bounds: bnd,
      circles: circles,
      obbs: obbs,
      restricted: restricted,
      addCircle: addCircle,
      addBox: addBox,
      collide: collide,
      isCameraBlocked: isCameraBlocked
    };
  }

  function zoneAt(x, z) {
    for (var i = 0; i < ZONES.length; i++) {
      var z0 = ZONES[i];
      if (x >= z0.x0 && x <= z0.x1 && z >= z0.z0 && z <= z0.z1) return z0.name;
    }
    return '臺大校總區';
  }

  /* ---------- 建立真實比例縮尺全校 3D 場景 ---------- */
  function buildCampus(T, I, AV) {
    var g = new T.Group();
    var collider = createCollider(BOUNDS, 22);
    var obs = collider.circles;
    var boxes = [];
    var tables = [];
    var benches = [];
    var labels = [];
    var r = rng(7);
    var M = I.mesh, toon = I.toon, W = '#ffffff';
    var lobbyTrees = [];

    function inst(geo, mat, items) {
      if (!items || !items.length) return null;
      var m = new T.InstancedMesh(geo, mat, items.length);
      var d = new T.Object3D(), c = new T.Color();
      items.forEach(function (it, i) {
        d.position.set(it.x || 0, it.y || 0, it.z || 0);
        d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        var s = it.s || 1;
        d.scale.set(it.sx != null ? it.sx : s, it.sy != null ? it.sy : s, it.sz != null ? it.sz : s);
        d.updateMatrix();
        m.setMatrixAt(i, d.matrix);
        if (m.setColorAt) {
          c.set(it.c || '#ffffff');
          m.setColorAt(i, c);
        }
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.frustumCulled = false;
      g.add(m);
      return m;
    }

    function addLabel(text, x, y, z, opts, maxDist) {
      if (!AV || !AV.label) return null;
      var sp = AV.label(text, opts || { h: 0.72 });
      if (!sp) return null;
      sp.position.set(x, y, z);
      g.add(sp);
      labels.push({ sprite: sp, x: x, z: z, maxDist: maxDist || 72 });
      return sp;
    }

    function addRoadStrip(cx, cz, w, l, ry, col, y) {
      var rd = new T.Mesh(new T.PlaneGeometry(w, l), toon(col || '#9a9ca3'));
      rd.rotation.x = -Math.PI / 2;
      if (ry) rd.rotation.z = ry;
      rd.position.set(cx, y || 0.018, cz);
      rd.receiveShadow = true;
      g.add(rd);
      return rd;
    }

    function addOBB(cx, cz, w, d, ry, tag, restricted) {
      collider.addBox({ cx: cx, cz: cz, hx: w / 2, hz: d / 2, ry: ry || 0, tag: tag || '', restricted: !!restricted });
      if (!ry) boxes.push({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, tag: tag || '' });
    }

    var roadLines = [];
    function addDashedLineX(x0, x1, z, step, len, col) {
      for (var lx = x0; lx <= x1; lx += step) {
        roadLines.push({ x: lx, z: z, y: 0.033, sx: len || 2.2, sy: 0.01, sz: 0.14, c: col || '#f5f1e0' });
      }
    }
    function addDashedLineZ(z0, z1, x, step, len, col) {
      for (var lz = z0; lz <= z1; lz += step) {
        roadLines.push({ x: x, z: lz, y: 0.033, sx: 0.14, sy: 0.01, sz: len || 2.2, c: col || '#f5f1e0' });
      }
    }
    function addCrosswalkX(cx, cz, width) {
      // 橫跨南北向道路的斑馬線（條紋沿 Z）
      var half = (width || 6.6) / 2;
      for (var dx = -half; dx <= half + 0.01; dx += 1.1) {
        roadLines.push({ x: cx + dx, z: cz, y: 0.035, sx: 0.52, sy: 0.01, sz: 2.6, c: '#ffffff' });
      }
    }
    function addCrosswalkZ(cx, cz, width) {
      // 橫跨東西向道路的斑馬線（條紋沿 X）
      var half = (width || 6.6) / 2;
      for (var dz = -half; dz <= half + 0.01; dz += 1.1) {
        roadLines.push({ x: cx, z: cz + dz, y: 0.035, sx: 2.6, sy: 0.01, sz: 0.52, c: '#ffffff' });
      }
    }

    function addRoadSign(x, z, text) {
      var sg = new T.Group(); sg.position.set(x, 0, z);
      sg.add(M(new T.CylinderGeometry(0.06, 0.07, 2.7, 6), '#4b5059', 0, 1.35, 0));
      sg.add(M(new T.BoxGeometry(1.4, 0.36, 0.08), '#2c6b48', 0, 2.55, 0));
      g.add(sg);
      collider.addCircle({ x: x, z: z, r: 0.28 });
      addLabel(text, x, 3.25, z, { bg: 'rgba(34,94,62,.9)', h: 0.36 }, 44);
    }

    /* ===== 1. 大地與完整細緻化臺大校總區路網 ===== */
    var ground = new T.Mesh(new T.PlaneGeometry(1300, 1300), toon('#8fd06a'));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    g.add(ground);

    // ① 椰林大道（完整真實比例：從正門 z=216 筆直貫通到總圖前廣場 z=-30，共 246 單位！）
    addRoadStrip(0, 93, 7.6, 248, 0, '#96989f', 0.02);
    addDashedLineZ(-24, 212, 0, 4.5, 2.0, '#f5f1e0');
    [-1, 1].forEach(function (sd) {
      addRoadStrip(sd * 5.9, 93, 3.4, 248, 0, '#e6d3ae', 0.024); // 人行道
      addRoadStrip(sd * 4.1, 93, 1.5, 248, 0, '#c97b5a', 0.026); // 紅磚自行車道
    });
    // 總圖前圓形廣場與噴水池花壇感鋪面
    var plaza = new T.Mesh(new T.CircleGeometry(11.5, 40), toon('#e6d3ae'));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.025, -27); plaza.receiveShadow = true; g.add(plaza);
    // 椰林大道各重要路口斑馬線
    [192, 111.5, 24.5, -18].forEach(function (cz) { addCrosswalkX(0, cz, 6.4); });
    addRoadSign(8.4, 186, '椰林大道');
    addRoadSign(-8.4, 28, '椰林大道 × 小椰林道');

    // ② 羅斯福路四段（西側校外大馬路）與正門迎賓廣場
    addRoadStrip(-20, 229, 520, 14, 0, '#62666e', 0.016);
    addRoadStrip(-20, 220, 520, 4.2, 0, '#dfd2b8', 0.02);
    addDashedLineX(-260, 220, 229, 8.5, 3.6, '#f4d35e');
    var gatePlaza = new T.Mesh(new T.PlaneGeometry(34, 18), toon('#dfd2b8'));
    gatePlaza.rotation.x = -Math.PI / 2; gatePlaza.position.set(0, 0.022, 214); gatePlaza.receiveShadow = true; g.add(gatePlaza);

    // ③ 新生南路三段（北側校界大馬路）
    addRoadStrip(-268, -6, 13, 476, 0, '#62666e', 0.016);
    addRoadStrip(-259.5, -6, 3.6, 476, 0, '#dfd2b8', 0.02);
    addDashedLineZ(-236, 220, -268, 8.5, 3.6, '#f4d35e');

    // ④ 垂葉榕道（橫貫中前段：從體大/舊體/普通/博雅經椰林大道接舟山路＆管院）
    addRoadStrip(-74, 111.5, 368, 6.2, 0, '#9e9fa6', 0.02);
    addRoadStrip(-74, 107.7, 368, 1.5, 0, '#dfd0b4', 0.022);
    addRoadStrip(-74, 115.3, 368, 1.5, 0, '#dfd0b4', 0.022);
    addDashedLineX(-250, 102, 111.5, 5.5, 2.2, '#f5f1e0');
    addRoadSign(-14, 107, '垂葉榕道');

    // ⑤ 小椰林道（超繁忙橫貫幹道：串聯田徑場、醉月湖南、小福、新生、椰林、共同、鹿鳴堂、舟山路）
    addRoadStrip(-64, 24.5, 386, 6.4, 0, '#a0a2a8', 0.021);
    addRoadStrip(-64, 20.6, 386, 1.5, 0, '#e3d0ad', 0.023);
    addRoadStrip(-64, 28.4, 386, 1.5, 0, '#e3d0ad', 0.023);
    addDashedLineX(-250, 120, 24.5, 5.5, 2.2, '#f5f1e0');
    addCrosswalkZ(-56, 24.5, 5.4);
    addRoadSign(-50, 20, '小椰林道');

    // ⑥ 總圖前橫道（串聯活大、醉月湖東岸、總圖廣場、舟山路）＆ 總圖兩側環道
    addRoadStrip(-38, -24, 340, 5.6, 0, '#c8b89a', 0.02);
    addRoadStrip(-21.5, -52, 4.8, 56, 0, '#d8c7a6', 0.021);
    addRoadStrip(21.5, -52, 4.8, 56, 0, '#d8c7a6', 0.021);

    // 振興草坪（總圖後方開闊綠地）＋ 總圖後橫貫道
    var zxLawn = new T.Mesh(new T.PlaneGeometry(48, 30), toon('#78c658'));
    zxLawn.rotation.x = -Math.PI / 2; zxLawn.position.set(0, 0.013, -60); zxLawn.receiveShadow = true; g.add(zxLawn);
    addRoadStrip(-74, -79, 250, 5.4, 0, '#a6a8ae', 0.02);
    addDashedLineX(-194, 44, -79, 5.5, 2.2, '#f5f1e0');

    // ⑦ 楓香道（總圖北側／活大旁向東直通工學院、應力館、電資館群、辛亥側）
    addRoadStrip(-54.5, -132, 6.0, 218, 0, '#a89f92', 0.021);
    addRoadStrip(-58.2, -132, 1.4, 218, 0, '#decbb0', 0.023);
    addRoadStrip(-50.8, -132, 1.4, 218, 0, '#decbb0', 0.023);
    addRoadSign(-50, -34, '楓香道');

    // ⑧ 北校區兩條縱貫幹線（串聯醉月湖、理學院、工學院、電資、體大、操場、社科院、法學院）＆ 辛亥側聯絡道
    addRoadStrip(-118.5, -20, 6.0, 444, 0, '#9fa1a8', 0.02);
    addDashedLineZ(-234, 194, -118.5, 6.0, 2.4, '#f5f1e0');
    addRoadStrip(-194.5, -20, 6.0, 444, 0, '#9fa1a8', 0.02);
    addDashedLineZ(-234, 194, -194.5, 6.0, 2.4, '#f5f1e0');
    addRoadStrip(-105, -158.5, 314, 5.6, 0, '#9fa1a8', 0.02);
    addDashedLineX(-256, 44, -158.5, 6.0, 2.4, '#f5f1e0');
    addRoadStrip(-48, -240.5, 434, 6.6, 0, '#787c85', 0.019); // 辛亥路側大道
    addDashedLineX(-256, 160, -240.5, 7.0, 3.0, '#f4d35e');

    // ⑨ 舟山路（生態步行綠園道：從公館站／尊賢／二活入口蜿蜒貫穿鹿鳴堂、小小福、生科、農場，銜接水杉道）
    addRoadStrip(118, 190, 6.4, 66, 0, '#d5b995', 0.022);
    addRoadStrip(112, 126, 6.4, 70, 0.16, '#d5b995', 0.022);
    addRoadStrip(98, 56, 6.4, 76, 0.28, '#d5b995', 0.022);
    addRoadStrip(72, -10, 6.4, 68, 0.56, '#d5b995', 0.022);
    // 舟山路支線連接正門南側、土地公廟＆放天燈廣場、管院區
    addRoadStrip(64, 214, 124, 4.4, 0, '#dfd2b8', 0.021); // 正門沿羅斯福路內側人行道通往尊賢/二活/土地公廟
    addRoadStrip(140, 186, 46, 5.2, 0, '#d49d7a', 0.023); // 伯公亭小巷紅磚道
    addRoadStrip(158, 172, 26, 4.8, 0.62, '#d49d7a', 0.023); // 連往放天燈廣場
    addRoadStrip(138, 102, 54, 5.2, 0, '#c8b89a', 0.021); // 通往管理學院一二館
    addRoadSign(113, 152, '舟山路');

    /* ===== 2. 水杉道、獸醫系館旁邊的道路、獸醫系後草皮（特別精緻還原！） ===== */
    // 水杉道（從總圖東南側延伸經過獸醫系館西側直達辛亥側）
    addRoadStrip(46, -114, 6.6, 170, 0, '#b87e62', 0.023);
    addRoadStrip(46, -114, 3.8, 170, 0, '#96989f', 0.025);
    addDashedLineZ(-192, -34, 46, 5.0, 2.0, '#f5f1e0');
    addRoadSign(41.5, -76, '水杉道・往獸醫系館');

    // 獸醫系館旁橫向道路（分隔獸醫一館／三館與獸醫系後草皮，雙向柏油＋人行道＋虛線，通往基隆路三段！）
    addRoadStrip(96, -125.5, 104, 6.6, 0, '#92959c', 0.024);
    addRoadStrip(96, -121.4, 104, 1.6, 0, '#e3cfa8', 0.026);
    addRoadStrip(96, -129.6, 104, 1.6, 0, '#e3cfa8', 0.026);
    addDashedLineX(52, 140, -125.5, 5.0, 2.2, '#f6f2e2');
    addCrosswalkZ(52, -125.5, 5.6);
    addCrosswalkZ(136, -125.5, 5.6);
    addRoadSign(60, -120.5, '獸醫系館旁道路');

    // 獸醫系後草皮東側道路（校內東緣道，串聯獸醫館、後草皮與基隆路三段斑馬線！）
    addRoadStrip(142.5, -132, 6.2, 134, 0, '#92959c', 0.024);
    addRoadStrip(138.6, -132, 1.5, 134, 0, '#e3cfa8', 0.026);
    addDashedLineZ(-194, -68, 142.5, 5.0, 2.2, '#f6f2e2');

    // 獸醫系後草皮（超寬闊精緻還原：x ∈ [54, 136], z ∈ [-190, -132]）
    var vetLawn = new T.Mesh(new T.PlaneGeometry(82, 58), toon('#6ec952'));
    vetLawn.rotation.x = -Math.PI / 2; vetLawn.position.set(95, 0.015, -161); vetLawn.receiveShadow = true; g.add(vetLawn);
    var vetLawnInner = new T.Mesh(new T.CircleGeometry(22, 36), toon('#7fd660'));
    vetLawnInner.rotation.x = -Math.PI / 2; vetLawnInner.position.set(96, 0.018, -160); vetLawnInner.receiveShadow = true; g.add(vetLawnInner);
    // 蜿蜒石板散步小徑（從水杉道穿過後草皮接到東側道路，並分岔往獸醫三館後門）
    var stones = [];
    for (var si = 0; si < 28; si++) {
      var stT = si / 27;
      var sx0 = 56 + stT * 78;
      var sz0 = -160 + Math.sin(stT * Math.PI * 1.6) * 10.5;
      stones.push({ x: sx0, y: 0.028, z: sz0, sx: 1.7, sy: 0.04, sz: 1.3, ry: Math.cos(stT * 5) * 0.25, c: '#ddd2be' });
    }
    for (si = 0; si < 12; si++) {
      stones.push({ x: 106 + (si % 2) * 0.35, y: 0.028, z: -132.5 - si * 2.5, sx: 1.45, sy: 0.04, sz: 1.2, c: '#ddd2be' });
    }
    inst(new T.BoxGeometry(1, 1, 1), toon(W), stones);
    // 後草皮小白花與野餐草坡點綴
    var lawnFlowers = [];
    for (var fi = 0; fi < 78; fi++) {
      lawnFlowers.push({
        x: 58 + r() * 74, y: 0.14, z: -186 + r() * 50,
        s: 0.8 + r() * 0.75,
        c: ['#ffffff', '#fff2a6', '#ffd2e4', '#d7f7c2'][fi % 4]
      });
    }
    inst(new T.SphereGeometry(0.15, 7, 6), toon(W), lawnFlowers);
    var vetLawnSign = new T.Group(); vetLawnSign.position.set(66, 0, -136);
    vetLawnSign.add(M(new T.CylinderGeometry(0.08, 0.09, 1.8, 6), '#6b4a2b', -0.65, 0.9, 0));
    vetLawnSign.add(M(new T.CylinderGeometry(0.08, 0.09, 1.8, 6), '#6b4a2b', 0.65, 0.9, 0));
    vetLawnSign.add(M(new T.BoxGeometry(1.95, 0.75, 0.12), '#c99352', 0, 1.5, 0, 1, 1, 1, 0.04));
    g.add(vetLawnSign);
    collider.addCircle({ x: 66, z: -136, r: 0.7 });
    addLabel('獸醫系後草皮', 96, 4.2, -160, { bg: 'rgba(58,132,62,.92)', h: 0.76 }, 96);

    /* ===== 3. 基隆路三段 → 臺大動物醫院大停車場 → 臺大附設動物醫院 ===== */
    addRoadStrip(164, -108, 16, 298, 0, '#5a5e66', 0.017);
    addRoadStrip(154.8, -108, 2.4, 298, 0, '#d8d0c0', 0.02);
    addRoadStrip(173.2, -108, 2.4, 298, 0, '#d8d0c0', 0.02);
    roadLines.push({ x: 163.7, z: -108, y: 0.031, sx: 0.15, sy: 0.01, sz: 290, c: '#f4c842' });
    roadLines.push({ x: 164.3, z: -108, y: 0.031, sx: 0.15, sy: 0.01, sz: 290, c: '#f4c842' });
    addDashedLineZ(-250, 34, 159.8, 6.8, 2.8, '#f2f2f2');
    addDashedLineZ(-250, 34, 168.2, 6.8, 2.8, '#f2f2f2');

    // 通往臺大動物醫院大停車場的紅綠燈與寬闊斑馬線（z = -168）
    addRoadStrip(164, -168, 42, 8.6, 0, '#6e727b', 0.024);
    for (var cw = -3.0; cw <= 3.01; cw += 1.2) {
      roadLines.push({ x: 164, z: -168 + cw, y: 0.035, sx: 14, sy: 0.01, sz: 0.56, c: '#ffffff' });
    }
    [154.2, 173.8].forEach(function (tx) {
      var tl = new T.Group(); tl.position.set(tx, 0, -162.2);
      tl.add(M(new T.CylinderGeometry(0.11, 0.13, 4.8, 8), '#434852', 0, 2.4, 0));
      tl.add(M(new T.BoxGeometry(0.44, 1.2, 0.38), '#2a2d34', 0, 4.6, 0));
      tl.add(M(new T.SphereGeometry(0.11, 8, 6), new T.MeshBasicMaterial({ color: 0x3ee068 }), 0, 4.25, tx < 164 ? 0.2 : -0.2));
      tl.add(M(new T.SphereGeometry(0.11, 8, 6), new T.MeshBasicMaterial({ color: 0xe8483c }), 0, 4.85, tx < 164 ? 0.2 : -0.2));
      g.add(tl);
      collider.addCircle({ x: tx, z: -162.2, r: 0.35 });
    });
    addLabel('往 臺大動物醫院 ➔', 164, 4.5, -162, { bg: 'rgba(43,124,211,.92)', h: 0.58 }, 74);

    // 臺大動物醫院前方大停車場（必須先經過大停車場才抵達醫院本身！）
    addRoadStrip(221, -168, 74, 60, 0, '#5a5f68', 0.02);
    // 中央直達動物醫院大門的人行步道（綠色安全步道＋白線）
    addRoadStrip(222, -168, 72, 5.6, 0, '#3e8d62', 0.025);
    roadLines.push({ x: 222, z: -165.2, y: 0.033, sx: 70, sy: 0.01, sz: 0.18, c: '#ffffff' });
    roadLines.push({ x: 222, z: -170.8, y: 0.033, sx: 70, sy: 0.01, sz: 0.18, c: '#ffffff' });
    // 停車場入口收費崗亭與半舉黃黑柵欄
    var pBooth = new T.Group(); pBooth.position.set(187, 0, -160);
    pBooth.add(M(new T.BoxGeometry(2.8, 2.8, 2.5), '#eef3f8', 0, 1.4, 0, 1, 1, 1, 0.03));
    pBooth.add(M(new T.BoxGeometry(3.1, 0.34, 2.8), '#2b7cd3', 0, 2.92, 0));
    pBooth.add(M(new T.BoxGeometry(1.9, 1.05, 2.58), '#7ec4ec', 0, 1.7, 0));
    pBooth.add(M(new T.BoxGeometry(0.45, 1.1, 0.45), '#f0b830', 0, 0.55, -2.3));
    var arm = M(new T.BoxGeometry(0.1, 3.4, 0.1), '#f2d03b', 0, 2.3, -2.7);
    arm.rotation.x = -0.32; pBooth.add(arm);
    g.add(pBooth);
    addOBB(187, -160, 3.0, 2.8, 0, '停車場崗亭');
    addLabel('🅿 臺大動物醫院大停車場', 220, 5.2, -168, { bg: 'rgba(34,92,168,.92)', h: 0.72 }, 90);

    // 停車格白線（南北兩大排共 28 格）與停放車輛（Instanced）
    var carBodies = [], carTops = [], carWheels = [];
    var carColors = ['#f0f3f7', '#c8d0dc', '#d95448', '#4884c8', '#52a37a', '#e6b84c', '#4b5262', '#e88b54'];
    var slotXs = [194, 198.8, 203.6, 208.4, 213.2, 218, 222.8, 227.6, 232.4, 237.2, 242, 246.8, 251.6];
    [-1, 1].forEach(function (side, sIdx) {
      var zRow = -168 + side * 19.5;
      for (var si2 = 0; si2 <= slotXs.length; si2++) {
        var lx = 191.6 + si2 * 4.8;
        roadLines.push({ x: lx, z: zRow, y: 0.032, sx: 0.14, sy: 0.01, sz: 6.6, c: '#ffffff' });
      }
      roadLines.push({ x: 222.8, z: zRow + side * 3.3, y: 0.032, sx: 62.6, sy: 0.01, sz: 0.16, c: '#ffffff' });
      slotXs.forEach(function (cx, ci) {
        if ((ci + sIdx * 2) % 3 === 1) return;
        var col = carColors[(ci * 3 + sIdx * 5) % carColors.length];
        carBodies.push({ x: cx, y: 0.55, z: zRow, sx: 2.1, sy: 0.68, sz: 4.2, c: col });
        carTops.push({ x: cx, y: 1.08, z: zRow + side * 0.2, sx: 1.8, sy: 0.52, sz: 2.2, c: '#dcebf7' });
        [[-0.95, -1.25], [0.95, -1.25], [-0.95, 1.25], [0.95, 1.25]].forEach(function (w) {
          carWheels.push({ x: cx + w[0], y: 0.24, z: zRow + w[1], rx: 0, rz: Math.PI / 2, sx: 0.24, sy: 0.22, sz: 0.24, c: '#262930' });
        });
        addOBB(cx, zRow, 2.35, 4.4, 0, '停車車輛');
      });
    });
    addOBB(221, -198.5, 74, 1.0, 0, '停車場圍牆');
    g.add(M(new T.BoxGeometry(74, 1.2, 0.5), '#c9cfd8', 221, 0.6, -198.5));
    inst(new T.BoxGeometry(1, 1, 1), toon(W), carBodies);
    inst(new T.BoxGeometry(1, 1, 1), toon(W), carTops);
    inst(new T.CylinderGeometry(1, 1, 1, 8), toon(W), carWheels);

    // 臺大附設動物醫院本體（基隆路三段 153 號，位於大停車場正後方！）
    var hosp = new T.Group(); hosp.position.set(286, 0, -168);
    hosp.add(M(new T.BoxGeometry(26, 24, 42), '#f2efe8', 0, 12, 0, 1, 1, 1, 0.008));
    hosp.add(M(new T.BoxGeometry(27, 1.6, 43), '#3d6d8e', 0, 24.4, 0));
    for (var hf = 0; hf < 7; hf++) {
      hosp.add(M(new T.BoxGeometry(0.26, 1.65, 36), '#7fb7dc', -13.08, 4.8 + hf * 2.8, 0));
      hosp.add(M(new T.BoxGeometry(22, 1.65, 0.26), '#7fb7dc', 0, 4.8 + hf * 2.8, 21.08));
      hosp.add(M(new T.BoxGeometry(22, 1.65, 0.26), '#7fb7dc', 0, 4.8 + hf * 2.8, -21.08));
    }
    hosp.add(M(new T.BoxGeometry(7.2, 0.5, 16), '#ffffff', -16.6, 4.0, 0, 1, 1, 1, 0.02));
    hosp.add(M(new T.BoxGeometry(7.4, 0.3, 16.2), '#2e7d5b', -16.6, 4.35, 0));
    [-7.0, 7.0].forEach(function (pz) {
      hosp.add(M(new T.CylinderGeometry(0.25, 0.3, 4.0, 10), '#d6dce2', -19.6, 2.0, pz));
    });
    hosp.add(M(new T.BoxGeometry(0.32, 3.4, 7.2), '#9ad4f2', -13.1, 1.7, 0));
    hosp.add(M(new T.BoxGeometry(0.38, 0.38, 1.25), '#e04238', -13.18, 3.5, -5.8));
    hosp.add(M(new T.BoxGeometry(0.38, 1.25, 0.38), '#e04238', -13.18, 3.5, -5.8));
    hosp.add(M(new T.BoxGeometry(0.55, 2.0, 22), new T.MeshBasicMaterial({ color: 0xfff8e6 }), -13.25, 22.4, 0));
    g.add(hosp);
    addOBB(286, -168, 27, 43, 0, '臺大動物醫院');
    addLabel('國立臺灣大學附設動物醫院', 271, 12.2, -168, { bg: 'rgba(30,96,74,.94)', h: 0.92 }, 118);

    /* ===== 4. 臺科大（緊鄰動物醫院，單純標記「臺科大」，實體圍牆無法進入） ===== */
    var ntust = new T.Group();
    var ntustGround = new T.Mesh(new T.PlaneGeometry(116, 92), toon('#78b865'));
    ntustGround.rotation.x = -Math.PI / 2; ntustGround.position.set(260, 0.014, -80); ntustGround.receiveShadow = true; ntust.add(ntustGround);
    var ntGate = new T.Group(); ntGate.position.set(202, 0, -82);
    ntGate.add(M(new T.BoxGeometry(1.8, 5.6, 1.8), '#e4e8ee', 0, 2.8, -6.5, 1, 1, 1, 0.03));
    ntGate.add(M(new T.BoxGeometry(1.8, 5.6, 1.8), '#e4e8ee', 0, 2.8, 6.5, 1, 1, 1, 0.03));
    ntGate.add(M(new T.BoxGeometry(2.0, 1.2, 16), '#2d5c9a', 0, 5.8, 0, 1, 1, 1, 0.02));
    ntGate.add(M(new T.BoxGeometry(0.25, 1.5, 11.6), '#5a6472', 0, 0.9, 0));
    ntGate.add(M(new T.BoxGeometry(0.32, 0.24, 11.6), '#f0b830', 0, 1.5, 0));
    ntust.add(ntGate);
    ntust.add(M(new T.BoxGeometry(116, 2.4, 0.8), '#b99c82', 260, 1.2, -126));
    ntust.add(M(new T.BoxGeometry(116, 2.4, 0.8), '#b99c82', 260, 1.2, -34));
    ntust.add(M(new T.BoxGeometry(0.8, 2.4, 36), '#b99c82', 202, 1.2, -108));
    ntust.add(M(new T.BoxGeometry(0.8, 2.4, 40), '#b99c82', 202, 1.2, -54));
    ntust.add(M(new T.BoxGeometry(22, 26, 18), '#d8dfe8', 236, 13, -104, 1, 1, 1, 0.01));
    ntust.add(M(new T.BoxGeometry(24, 30, 20), '#c7d4e2', 278, 15, -96, 1, 1, 1, 0.01));
    ntust.add(M(new T.BoxGeometry(28, 18, 18), '#e4d8c8', 256, 9, -58, 1, 1, 1, 0.01));
    g.add(ntust);
    addOBB(260, -80, 117, 93, 0, 'ntust', true);
    addLabel('臺科大', 204, 7.6, -82, { bg: 'rgba(45,92,154,.92)', h: 0.78 }, 105);

    /* ===== 5. 精緻還原：獸醫一館（E1・太樸廳）＆ 獸醫三館 ===== */
    var vet1 = new T.Group(); vet1.position.set(74, 0, -92);
    vet1.add(M(new T.BoxGeometry(22, 8.2, 13.5), '#c9885b', 0, 4.1, 0, 1, 1, 1, 0.012));
    vet1.add(M(new T.BoxGeometry(22.6, 0.55, 14.1), '#dfd2bc', 0, 8.4, 0));
    var v1Roof = M(new T.ConeGeometry(10.2, 2.9, 4), '#8a4632', 0, 10.1, 0, 1.48, 1, 0.92);
    v1Roof.rotation.y = Math.PI / 4; vet1.add(v1Roof);
    for (var vi = -4; vi <= 4; vi++) {
      vet1.add(M(new T.BoxGeometry(1.45, 3.0, 0.25), '#6b4735', vi * 2.25, 1.6, 6.82));
      vet1.add(M(new T.BoxGeometry(1.35, 1.8, 0.18), '#8cc3e2', vi * 2.25, 5.6, 6.8));
      vet1.add(M(new T.BoxGeometry(1.35, 1.8, 0.18), '#8cc3e2', vi * 2.25, 5.6, -6.8));
    }
    vet1.add(M(new T.BoxGeometry(4.8, 3.6, 1.5), '#b8764c', 0, 1.8, 7.2));
    vet1.add(M(new T.SphereGeometry(1.05, 8, 7), '#428c3d', -8.8, 3.5, 6.85, 1.4, 2.3, 0.45));
    vet1.add(M(new T.SphereGeometry(0.95, 8, 7), '#4fa148', 8.9, 4.4, 6.85, 1.3, 2.0, 0.45));
    g.add(vet1);
    addOBB(74, -92, 22.8, 14.4, 0, '獸醫一館');
    addLabel('獸醫一館（太樸廳）', 74, 12.2, -85, { bg: 'rgba(176,84,48,.94)', h: 0.78 }, 94);

    var vet3 = new T.Group(); vet3.position.set(108, 0, -110);
    vet3.add(M(new T.BoxGeometry(24, 14.5, 12.0), '#f0e7d8', 0, 7.25, 0, 1, 1, 1, 0.01));
    vet3.add(M(new T.BoxGeometry(24.6, 0.85, 12.6), '#a85a3c', 0, 14.8, 0));
    [-9.5, -3.2, 3.2, 9.5].forEach(function (vx2) {
      vet3.add(M(new T.BoxGeometry(0.6, 14.2, 12.3), '#c87e58', vx2, 7.1, 0));
    });
    for (var vf = 0; vf < 4; vf++) {
      vet3.add(M(new T.BoxGeometry(21.4, 1.55, 0.22), '#7eb8db', 0, 3.8 + vf * 2.8, -6.08));
      vet3.add(M(new T.BoxGeometry(21.4, 1.55, 0.22), '#7eb8db', 0, 3.8 + vf * 2.8, 6.08));
    }
    vet3.add(M(new T.BoxGeometry(7.6, 0.38, 3.0), '#527890', 0, 3.4, -7.2, 1, 1, 1, 0.02));
    vet3.add(M(new T.BoxGeometry(4.8, 3.0, 0.25), '#a4d9f5', 0, 1.5, -6.12));
    vet3.add(M(new T.BoxGeometry(8.2, 0.28, 2.0), '#d6cbb8', 0, 0.14, -6.8));
    g.add(vet3);
    addOBB(108, -110, 24.6, 13.4, 0, '獸醫三館');
    addLabel('獸醫專業學院・獸醫三館', 108, 16.8, -117, { bg: 'rgba(186,92,42,.95)', h: 0.82 }, 98);

    /* ===== 6. 精緻還原：第一學生活動中心（活大，王大閎折板白屋頂＋深紅大門） ===== */
    var huoda = new T.Group(); huoda.position.set(-36, 0, -42);
    // 主體淺米白牆＋大片玻璃落地窗
    huoda.add(M(new T.BoxGeometry(22, 8.6, 16), '#f3eee4', 0, 4.3, 0, 1, 1, 1, 0.01));
    huoda.add(M(new T.BoxGeometry(19, 3.2, 0.24), '#8cc3e2', 0, 2.4, 8.08));
    huoda.add(M(new T.BoxGeometry(19, 2.4, 0.24), '#8cc3e2', 0, 6.2, 8.08));
    huoda.add(M(new T.BoxGeometry(0.24, 3.2, 13), '#8cc3e2', 11.08, 2.4, 0));
    // 王大閎經典「白色鋸齒折板屋頂」
    for (var zf = -3; zf <= 3; zf++) {
      var fold = M(new T.ConeGeometry(2.15, 2.4, 3), '#ffffff', zf * 3.1, 9.6, 0, 1.0, 1.0, 8.6);
      fold.rotation.y = Math.PI / 2;
      huoda.add(fold);
    }
    // 標誌性深紅大門＆玄關雨遮
    huoda.add(M(new T.BoxGeometry(5.6, 3.6, 0.32), '#9c2620', 0, 1.8, 8.15));
    huoda.add(M(new T.BoxGeometry(7.2, 0.35, 2.8), '#e6dfd2', 0, 3.9, 9.2));
    // 一樓餐廳前小廣場地磚
    var hdPlaza = new T.Mesh(new T.PlaneGeometry(24, 10), toon('#dfd2ba'));
    hdPlaza.rotation.x = -Math.PI / 2; hdPlaza.position.set(0, 0.023, 12); huoda.add(hdPlaza);
    g.add(huoda);
    addOBB(-36, -42, 22.8, 17.4, 0, '第一學生活動中心（活大）');
    addLabel('第一學生活動中心（活大）', -36, 12.6, -34, { bg: 'rgba(174,48,40,.94)', h: 0.82 }, 96);

    /* ===== 7. 精緻還原：行政大樓（紅磚巴洛克拱廊）、傅鐘、總圖書館、臺大正門、椰林測速槍 ===== */
    // 行政大樓（椰林大道中前段右側，傅鐘正後方！）
    var admin = new T.Group(); admin.position.set(38, 0, 152);
    admin.add(M(new T.BoxGeometry(16, 10.5, 34), '#c46a4a', 0, 5.25, 0, 1, 1, 1, 0.01));
    admin.add(M(new T.BoxGeometry(17.5, 13.5, 11), '#b85c3e', -1.2, 6.75, 0, 1, 1, 1, 0.01));
    var admRoof = M(new T.ConeGeometry(8.2, 3.2, 4), '#7a3b2a', -1.2, 15.0, 0, 0.9, 1, 1.35);
    admRoof.rotation.y = Math.PI / 4; admin.add(admRoof);
    for (var az2 = -5; az2 <= 5; az2++) {
      admin.add(M(new T.BoxGeometry(0.26, 3.0, 1.8), '#5c3426', -8.12, 1.6, az2 * 2.8));
      admin.add(M(new T.BoxGeometry(0.22, 1.8, 1.4), '#8ab9d9', -8.1, 6.4, az2 * 2.8));
    }
    g.add(admin);
    addOBB(38, 152, 18, 35, 0, '行政大樓');
    addLabel('行政大樓', 32, 15.6, 152, { bg: 'rgba(154,68,46,.94)', h: 0.84 }, 96);

    // 傅鐘（行政大樓前、面對總圖右手邊）
    var fu = new T.Group(); fu.position.set(14, 0, 152);
    fu.add(M(new T.CylinderGeometry(1.7, 1.9, 0.52, 20), '#b9b4aa', 0, 0.26, 0, 1, 1, 1, 0.03));
    [-0.78, 0.78].forEach(function (x) { fu.add(M(new T.BoxGeometry(0.36, 3.3, 0.36), '#d8d3c8', x, 2.15, 0, 1, 1, 1, 0.04)); });
    fu.add(M(new T.BoxGeometry(2.3, 0.32, 0.84), '#5a5550', 0, 3.95, 0, 1, 1, 1, 0.04));
    var roof2 = M(new T.ConeGeometry(1.55, 0.72, 4), '#4a4540', 0, 4.45, 0, 1, 1, 0.5); roof2.rotation.y = Math.PI / 4; fu.add(roof2);
    var bell = new T.Group(); bell.position.set(0, 3.72, 0);
    bell.add(M(new T.CylinderGeometry(0.28, 0.5, 0.9, 16, 1, true), toon('#8a6a2a', { side: T.DoubleSide }), 0, -0.5, 0, 1, 1, 1, 0.04));
    bell.add(M(new T.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#8a6a2a', 0, -0.06, 0));
    fu.add(bell); g.add(fu);
    collider.addCircle({ x: 14, z: 152, r: 2.0 });
    addLabel('傅鐘', 14, 5.4, 152, { h: 0.56 }, 68);

    // 臺大正門（經典十三溝面磚＋三拱門洞）
    var gate = new T.Group(); gate.position.set(0, 0, 215);
    [-6.6, 6.6].forEach(function (x) {
      gate.add(M(new T.BoxGeometry(2.4, 5.0, 2.4), '#d4c3a6', x, 2.5, 0, 1, 1, 1, 0.03));
      collider.addCircle({ x: x, z: 215, r: 1.5 });
    });
    gate.add(M(new T.BoxGeometry(16.4, 1.0, 2.6), '#a35d3c', 0, 5.25, 0, 1, 1, 1, 0.02));
    gate.add(M(new T.BoxGeometry(9.0, 0.85, 2.75), '#e4d5ba', 0, 6.05, 0));
    g.add(gate);
    addLabel('國立臺灣大學正門', 0, 7.6, 215, { bg: 'rgba(130,66,42,.92)', h: 0.72 }, 92);

    // 總圖書館（完全保留原位置與 4 組討論室門牌座標！）
    var lib = new T.Group(); lib.position.set(0, 0, -38);
    lib.add(M(new T.BoxGeometry(34, 9, 8), '#efe0c4', 0, 4.5, 0, 1, 1, 1, 0.01));
    lib.add(M(new T.BoxGeometry(35, 0.8, 8.6), '#b4573b', 0, 9.2, 0));
    lib.add(M(new T.BoxGeometry(12, 13, 9), '#e9d6b6', 0, 6.5, 0.6, 1, 1, 1, 0.01));
    var roof = M(new T.ConeGeometry(7.6, 3.4, 4), '#b4573b', 0, 14.6, 0.6, 1, 1, 0.8); roof.rotation.y = Math.PI / 4; lib.add(roof);
    for (var ai = -2; ai <= 2; ai++) {
      lib.add(M(new T.BoxGeometry(1.6, 3.4, 0.2), '#6b4a3a', ai * 2.2, 1.9, 5.15));
      var arch = M(new T.CylinderGeometry(0.8, 0.8, 0.2, 16, 1, false, -Math.PI / 2, Math.PI), '#6b4a3a', ai * 2.2, 3.6, 5.15);
      arch.rotation.x = Math.PI / 2; lib.add(arch);
    }
    for (var wi = -7; wi <= 7; wi++) {
      if (Math.abs(wi) < 3) continue;
      for (var wr = 0; wr < 2; wr++) lib.add(M(new T.BoxGeometry(1.1, 1.6, 0.1), '#7fb3d9', wi * 2.2, 2.6 + wr * 3.4, 4.05));
    }
    for (var sti = 0; sti < 4; sti++) lib.add(M(new T.BoxGeometry(13 - sti * 0.6, 0.22, 1), '#d8c9ad', 0, 0.11 + sti * 0.22, 6.8 - sti * 0.5));
    g.add(lib);
    addOBB(0, -37.35, 35, 10.3, 0, '總圖書館');
    addLabel('總圖書館', 0, 11.2, -32.5, { h: 0.94 }, 115);

    var discussDoors = [];
    [[-12, '討論室 1F'], [-6.8, '討論室 2F'], [6.8, '討論室 3F'], [12, '討論室 B1']].forEach(function (dd) {
      var kiosk = new T.Group(); kiosk.position.set(dd[0], 0, -32.2);
      kiosk.add(M(new T.BoxGeometry(2.1, 2.7, 0.25), '#4a7c8c', 0, 1.35, 0, 1, 1, 1, 0.03));
      kiosk.add(M(new T.BoxGeometry(1.72, 2.25, 0.28), '#d9f0f7', 0, 1.24, 0.02));
      var dLbl = AV.label(dd[1], { bg: 'rgba(54,104,122,.92)', h: 0.34 });
      dLbl.position.set(0, 3.1, 0.1);
      kiosk.add(dLbl);
      g.add(kiosk);
      discussDoors.push({ x: dd[0], z: -32.2, name: dd[1], group: kiosk });
    });

    // 椰林大道測速槍（駐警隊限速 20 km/h 取締點）
    var radar = new T.Group(); radar.position.set(6.4, 0, 5.5);
    [[-0.35, -0.35], [0.35, -0.35], [0, 0.4]].forEach(function (tp) {
      var leg = M(new T.CylinderGeometry(0.035, 0.04, 1.45, 6), '#3b4049', tp[0] * 0.5, 0.68, tp[1] * 0.5);
      leg.rotation.z = tp[0] * 0.45; leg.rotation.x = -tp[1] * 0.45;
      radar.add(leg);
    });
    radar.add(M(new T.BoxGeometry(0.48, 0.34, 0.62), '#2b3038', 0, 1.48, 0, 1, 1, 1, 0.04));
    radar.add(M(new T.CylinderGeometry(0.11, 0.12, 0.24, 10), '#15181d', -0.22, 1.48, 0.16));
    var radarFlashMat = new T.MeshBasicMaterial({ color: 0xffe480 });
    var radarFlashBulb = M(new T.SphereGeometry(0.16, 10, 8), radarFlashMat, 0, 1.76, 0);
    radar.add(radarFlashBulb);
    radar.add(M(new T.CylinderGeometry(0.05, 0.05, 2.35, 6), '#8d939e', 0.9, 1.17, 0.4));
    var signDisc = M(new T.CylinderGeometry(0.45, 0.45, 0.06, 18), '#d9382e', 0.9, 2.25, 0.4);
    signDisc.rotation.x = Math.PI / 2; radar.add(signDisc);
    var signIn = M(new T.CylinderGeometry(0.34, 0.34, 0.08, 18), '#ffffff', 0.9, 2.25, 0.4);
    signIn.rotation.x = Math.PI / 2; radar.add(signIn);
    [-0.75, 1.45].forEach(function (cz2) { radar.add(M(new T.ConeGeometry(0.24, 0.68, 8), '#f06224', 0.4, 0.34, cz2)); });
    g.add(radar);
    collider.addCircle({ x: 6.4, z: 5.5, r: 0.85 });
    addLabel('📡 測速槍（限速 20）', 6.6, 3.2, 5.5, { bg: 'rgba(186,42,34,.9)', h: 0.44 }, 48);
    var speedTrapZone = { x: 0, z: 5.5, hx: 7.4, hz: 8.5, limitKmh: 20, flashT: 0, bulb: radarFlashBulb, bulbMat: radarFlashMat };

    /* ===== 8. 臺大土地公廟（伯公亭・福德宮）＋ 放天燈服務站（尊賢會館與二活之間！） ===== */
    addRoadStrip(138, 182, 18, 16, 0, '#d8c3a5', 0.024);
    var temple = new T.Group(); temple.position.set(138, 0, 178);
    temple.add(M(new T.BoxGeometry(6.8, 0.45, 5.6), '#c7beb0', 0, 0.22, 0, 1, 1, 1, 0.02));
    temple.add(M(new T.BoxGeometry(5.4, 3.3, 4.0), '#f5e8d2', 0, 2.05, -0.4, 1, 1, 1, 0.02));
    [[-2.6, 2.0], [2.6, 2.0], [-2.6, -2.0], [2.6, -2.0]].forEach(function (c) {
      temple.add(M(new T.CylinderGeometry(0.18, 0.2, 3.4, 10), '#c8342b', c[0], 2.1, c[1]));
    });
    var tRoof = M(new T.ConeGeometry(5.1, 2.0, 4), '#d89a2b', 0, 4.75, 0, 1.25, 1, 1.0);
    tRoof.rotation.y = Math.PI / 4; temple.add(tRoof);
    temple.add(M(new T.BoxGeometry(6.0, 0.28, 0.36), '#c8342b', 0, 5.65, 0));
    temple.add(M(new T.SphereGeometry(0.24, 10, 8), '#ffd54a', 0, 5.92, 0));
    temple.add(M(new T.BoxGeometry(2.9, 0.65, 0.16), '#8f201a', 0, 3.5, 2.05));
    temple.add(M(new T.BoxGeometry(1.6, 1.0, 0.9), '#9e3a28', 0, 0.95, -0.6));
    temple.add(M(new T.CylinderGeometry(0.26, 0.34, 0.8, 10), '#e8b638', 0, 1.85, -0.6));
    temple.add(M(new T.SphereGeometry(0.22, 10, 8), '#f5d2b3', 0, 2.42, -0.6));
    temple.add(M(new T.BoxGeometry(0.56, 0.18, 0.26), '#c8342b', 0, 2.64, -0.6));
    // 供桌＋仙草蜜供品罐＋水果盤
    temple.add(M(new T.BoxGeometry(2.6, 0.9, 1.0), '#a82c24', 0, 0.85, 1.2, 1, 1, 1, 0.03));
    [-0.65, -0.35, -0.05].forEach(function (cx2) {
      temple.add(M(new T.CylinderGeometry(0.09, 0.09, 0.32, 8), '#3e8c4c', cx2, 1.46, 1.2));
    });
    temple.add(M(new T.CylinderGeometry(0.32, 0.24, 0.1, 10), '#e8d8b5', 0.55, 1.35, 1.2));
    temple.add(M(new T.SphereGeometry(0.12, 8, 6), '#f09432', 0.48, 1.48, 1.2));
    temple.add(M(new T.SphereGeometry(0.12, 8, 6), '#e04238', 0.66, 1.48, 1.2));
    temple.add(M(new T.CylinderGeometry(0.36, 0.28, 0.72, 12), '#9a7432', 0, 0.76, 2.8));
    // 香爐金邊雙耳與爐內香灰層
    temple.add(M(new T.TorusGeometry(0.35, 0.035, 6, 16), '#d8a642', 0, 1.11, 2.8));
    temple.children[temple.children.length - 1].rotation.x = Math.PI / 2;
    temple.add(M(new T.CylinderGeometry(0.31, 0.31, 0.06, 12), '#cfc8bc', 0, 1.10, 2.8));
    var templeLanternMat = new T.MeshBasicMaterial({ color: 0xff5a3c });
    [-2.5, 2.5].forEach(function (lx2) {
      temple.add(M(new T.SphereGeometry(0.32, 10, 8), templeLanternMat, lx2, 3.2, 2.2, 0.9, 1.25, 0.9));
    });
    temple.add(M(new T.CylinderGeometry(0.52, 0.62, 1.7, 10), '#b84232', 4.5, 0.85, -0.4));
    temple.add(M(new T.ConeGeometry(0.75, 0.75, 8), '#d89a2b', 4.5, 2.0, -0.4));
    g.add(temple);
    addOBB(138, 178, 7.4, 5.8, 0, '臺大土地公廟');
    collider.addCircle({ x: 138, z: 180.8, r: 0.65 });
    collider.addCircle({ x: 142.5, z: 177.6, r: 0.8 });
    addLabel('臺大土地公廟・伯公亭', 138, 7.0, 178, { bg: 'rgba(184,46,36,.94)', h: 0.78 }, 92);

    var incensePuffs = [];
    for (var ip = 0; ip < 8; ip++) {
      var pf = M(new T.SphereGeometry(0.14, 7, 6), new T.MeshBasicMaterial({ color: 0xf4f0ea, transparent: true, opacity: 0.45 }), 138, 1.2 + ip * 0.42, 180.8);
      g.add(pf);
      incensePuffs.push({ mesh: pf, phase: ip / 8 });
    }
    var incenseSticks = [];
    var incenseBoostObj = { t: 0 };
    var censerGlowMat = new T.MeshBasicMaterial({ color: 0xffb74d, transparent: true, opacity: 0 });
    var censerGlow = M(new T.SphereGeometry(0.34, 10, 8), censerGlowMat, 138, 1.26, 180.8, 1, 0.55, 1);
    g.add(censerGlow);

    function plantIncense(opts) {
      opts = opts || {};
      var count = Math.max(1, Math.min(3, Number(opts.count) || 3));
      var created = [];
      for (var si = 0; si < count; si++) {
        var ang = Math.random() * Math.PI * 2;
        var rad = 0.04 + Math.random() * 0.16;
        var sg = new T.Group();
        sg.position.set(138 + Math.cos(ang) * rad, 1.11, 180.8 + Math.sin(ang) * rad);
        sg.rotation.set((Math.random() - 0.5) * 0.18, 0, (Math.random() - 0.5) * 0.18);
        sg.add(M(new T.CylinderGeometry(0.008, 0.008, 0.12, 6), '#c8342b', 0, 0.06, 0));
        sg.add(M(new T.CylinderGeometry(0.009, 0.009, 0.28, 6), '#d2b486', 0, 0.26, 0));
        var emberMat = new T.MeshBasicMaterial({ color: 0xff4518 });
        var ember = M(new T.SphereGeometry(0.018, 6, 5), emberMat, 0, 0.405, 0);
        var halo = M(new T.SphereGeometry(0.032, 6, 5), new T.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.65 }), 0, 0.408, 0);
        sg.add(ember);
        sg.add(halo);
        g.add(sg);
        var entry = { group: sg, ember: ember, halo: halo, age: 0, phase: Math.random() * 6.28 };
        incenseSticks.push(entry);
        created.push(entry);
      }
      while (incenseSticks.length > 24) {
        var oldS = incenseSticks.shift();
        if (oldS && oldS.group) g.remove(oldS.group);
      }
      incenseBoostObj.t = 7.0;
      return created;
    }
    // 預先插上 3 炷香讓香爐一進場就有溫暖煙火氣
    plantIncense({ count: 3 });
    incenseBoostObj.t = 0;

    // 祈福放天燈服務站（土地公廟旁開闊廣場）
    addRoadStrip(162, 158, 20, 18, 0, '#e3cfa8', 0.024);
    var launchPad = new T.Mesh(new T.CircleGeometry(3.6, 24), toon('#c8825a'));
    launchPad.rotation.x = -Math.PI / 2; launchPad.position.set(159, 0.029, 158); g.add(launchPad);
    var lStall = new T.Group(); lStall.position.set(168, 0, 158);
    lStall.add(M(new T.BoxGeometry(3.4, 1.1, 4.8), '#a86b3a', 0, 0.55, 0, 1, 1, 1, 0.03));
    [[-1.5, -2.2], [1.5, -2.2], [-1.5, 2.2], [1.5, 2.2]].forEach(function (p) {
      lStall.add(M(new T.CylinderGeometry(0.1, 0.1, 3.0, 8), '#7a4a24', p[0], 1.5, p[1]));
    });
    lStall.add(M(new T.BoxGeometry(4.0, 0.35, 5.4), '#d6453a', 0, 3.15, 0, 1, 1, 1, 0.02));
    [0xe85042, 0xf2b830, 0xf07aa8, 0x4ca6e8].forEach(function (sc, idx) {
      lStall.add(M(new T.CylinderGeometry(0.22, 0.16, 0.45, 8), new T.MeshBasicMaterial({ color: sc }), -1.65, 2.55, -1.5 + idx * 1.0));
    });
    g.add(lStall);
    addOBB(168, 158, 3.8, 5.2, 0, '放天燈服務站');
    addLabel('🏮 祈福放天燈服務站', 164, 5.0, 158, { bg: 'rgba(218,112,30,.94)', h: 0.72 }, 88);

    var activeLanterns = [];
    function spawnLantern(opts) {
      opts = opts || {};
      var colDef = LANTERN_COLORS[0];
      for (var ci = 0; ci < LANTERN_COLORS.length; ci++) {
        if (LANTERN_COLORS[ci].id === opts.colorId) { colDef = LANTERN_COLORS[ci]; break; }
      }
      var lg = new T.Group();
      var sx = opts.x != null ? opts.x : (159 + (Math.random() - 0.5) * 2.4);
      var sz = opts.z != null ? opts.z : (158 + (Math.random() - 0.5) * 2.4);
      lg.position.set(sx, 1.35, sz);
      var bodyMat = new T.MeshBasicMaterial({ color: colDef.hex, transparent: true, opacity: 0.92 });
      lg.add(M(new T.CylinderGeometry(0.46, 0.3, 0.92, 8), bodyMat, 0, 0.46, 0));
      lg.add(M(new T.SphereGeometry(0.45, 8, 6), bodyMat, 0, 0.92, 0, 1, 0.35, 1));
      var flame = M(new T.SphereGeometry(0.18, 8, 6), new T.MeshBasicMaterial({ color: 0xffe484 }), 0, 0.16, 0, 0.9, 1.3, 0.9);
      lg.add(flame);
      if (opts.wish && AV && AV.label) {
        var wl = AV.label(String(opts.wish).slice(0, 18), { bg: 'rgba(42,24,14,.76)', fg: '#fff4d2', h: 0.28 });
        if (wl) { wl.position.set(0, 1.35, 0); lg.add(wl); }
      }
      g.add(lg);
      var item = {
        group: lg, flame: flame, age: 0, maxAge: opts.maxAge || 38,
        vy: 1.45 + Math.random() * 0.45, wx: (Math.random() - 0.5) * 0.35, wz: -0.25 + (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2, wish: opts.wish || colDef.wish, colorId: colDef.id
      };
      activeLanterns.push(item);
      if (activeLanterns.length > 24) {
        var old = activeLanterns.shift();
        if (old && old.group) g.remove(old.group);
      }
      return item;
    }

    /* ===== 9. 醉月湖（湖心亭＋鴨鵝）、綜合體育館（台大巨蛋）、臺大田徑場（操場） ===== */
    var lake = new T.Group(); lake.position.set(-152, 0, -26);
    var lakeParts = [[0, 0, 17.5], [-11, -7, 11.5], [10, 7, 11.0], [9, -9, 9.0]];
    lakeParts.forEach(function (lp) {
      var wat = new T.Mesh(new T.CircleGeometry(lp[2], 28), toon('#4daae0'));
      wat.rotation.x = -Math.PI / 2; wat.position.set(lp[0], 0.03, lp[1]); lake.add(wat);
      var rim = new T.Mesh(new T.CircleGeometry(lp[2] + 0.95, 28), toon('#bfb5a0'));
      rim.rotation.x = -Math.PI / 2; rim.position.set(lp[0], 0.022, lp[1]); lake.add(rim);
      collider.addCircle({ x: -152 + lp[0], z: -26 + lp[1], r: lp[2] + 0.4 });
    });
    var pav = new T.Group();
    pav.add(M(new T.CylinderGeometry(3.8, 4.2, 0.65, 8), '#c7bda8', 0, 0.32, 0));
    for (var pi = 0; pi < 6; pi++) {
      var pa = (pi / 6) * Math.PI * 2;
      pav.add(M(new T.CylinderGeometry(0.13, 0.15, 3.2, 8), '#c43a2e', Math.cos(pa) * 2.8, 2.1, Math.sin(pa) * 2.8));
    }
    pav.add(M(new T.ConeGeometry(4.8, 2.3, 8), '#a64432', 0, 4.6, 0, 1, 1, 1, 0.02));
    pav.add(M(new T.SphereGeometry(0.28, 8, 6), '#f5c742', 0, 5.8, 0));
    lake.add(pav);
    var lakeDucks = [];
    for (var di = 0; di < 4; di++) {
      var dg = new T.Group(), isGoose = di === 0;
      dg.add(M(new T.SphereGeometry(isGoose ? 0.38 : 0.28, 8, 6), isGoose ? '#ffffff' : '#8c6b48', 0, 0.24, 0, 1, 0.78, 1.35));
      dg.add(M(new T.SphereGeometry(isGoose ? 0.22 : 0.17, 8, 6), isGoose ? '#ffffff' : '#2f7a48', 0, isGoose ? 0.64 : 0.46, 0.3));
      dg.add(M(new T.ConeGeometry(0.07, 0.2, 6), '#f09428', 0, isGoose ? 0.6 : 0.44, 0.46));
      lake.add(dg);
      lakeDucks.push({ group: dg, rad: 7.5 + di * 2.4, spd: (di % 2 ? 1 : -1) * (0.26 + di * 0.05), ang: di * 1.6 });
    }
    g.add(lake);
    addLabel('醉月湖・湖心亭', -152, 7.4, -26, { bg: 'rgba(38,118,168,.92)', h: 0.84 }, 108);

    // 綜合體育館（台大巨蛋）
    var gym = new T.Group(); gym.position.set(-224, 0, 136);
    gym.add(M(new T.CylinderGeometry(16.5, 18.0, 11.5, 20), '#e6e4de', 0, 5.75, 0, 1, 1, 0.88, 0.01));
    gym.add(M(new T.SphereGeometry(17.0, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#f4f6f9', 0, 11.2, 0, 1, 0.46, 0.88));
    gym.add(M(new T.BoxGeometry(12, 4.2, 3.6), '#6d9ec4', 15.2, 2.1, 0));
    g.add(gym);
    addOBB(-224, 136, 34, 30, 0, '綜合體育館');
    addLabel('綜合體育館', -224, 19.5, 136, { bg: 'rgba(64,104,148,.92)', h: 0.88 }, 118);

    // 臺大田徑場（400m 紅磚跑道＋足球場草皮＋西側看台）
    var track = new T.Group(); track.position.set(-224, 0, 62);
    var tkOuter = new T.Mesh(new T.PlaneGeometry(34, 60), toon('#c65c48'));
    tkOuter.rotation.x = -Math.PI / 2; tkOuter.position.y = 0.022; track.add(tkOuter);
    var tkField = new T.Mesh(new T.PlaneGeometry(21, 44), toon('#5eb848'));
    tkField.rotation.x = -Math.PI / 2; tkField.position.y = 0.026; track.add(tkField);
    track.add(M(new T.BoxGeometry(4.0, 4.6, 40), '#d4cfc6', -19.5, 2.3, 0));
    g.add(track);
    addOBB(-243.5, 62, 4.2, 40, 0, '操場看台');
    addLabel('臺大田徑場', -224, 5.2, 62, { bg: 'rgba(182,74,56,.9)', h: 0.8 }, 104);

    /* ===== 10. 全校 46+ 棟主要大樓與系館（依真實相對位置與建築間距配置，InstancedMesh 批次繪製！） ===== */
    var CAMPUS_BUILDINGS = [
      // 椰林大道北側（從正門一路往總圖）
      { name: '傅園', x: -42, z: 194, w: 16, d: 14, h: 5.5, style: 'modern' },
      { name: '一號館（農經・植微）', x: -34, z: 162, w: 16, d: 22, h: 9.2, style: 'brick' },
      { name: '文學院', x: -34, z: 130, w: 18, d: 24, h: 9.8, style: 'brick' },
      { name: '二號館（物理文物廳）', x: -34, z: 90, w: 16, d: 22, h: 9.2, style: 'brick' },
      { name: '三號館（昆蟲・植微）', x: -34, z: 54, w: 16, d: 20, h: 9.2, style: 'brick' },
      { name: '四號館（森林系）', x: -34, z: 4, w: 16, d: 18, h: 9.0, style: 'brick' },
      // 椰林大道南側（從正門一路往總圖）
      { name: '農業陳列館（洞洞館）', x: 36, z: 194, w: 18, d: 12, h: 8.0, style: 'green' },
      { name: '校史館（舊總圖）', x: 36, z: 128, w: 16, d: 20, h: 9.4, style: 'brick' },
      { name: '樂學館', x: 36, z: 82, w: 15, d: 16, h: 8.6, style: 'brick' },
      { name: '五號館（農化・園藝）', x: 36, z: 44, w: 16, d: 20, h: 9.2, style: 'brick' },
      { name: '圖書資訊學系館', x: 34, z: -8, w: 15, d: 14, h: 10.5, style: 'modern' },
      // 中北區：小福、教學館群、舊體、理學院
      { name: '普通教學館', x: -78, z: 132, w: 20, d: 22, h: 12.5, style: 'modern' },
      { name: '博雅教學館', x: -82, z: 76, w: 20, d: 20, h: 13.5, style: 'glass' },
      { name: '小福樓', x: -72, z: 42, w: 16, d: 14, h: 7.8, style: 'modern' },
      { name: '新生教學館', x: -84, z: -4, w: 20, d: 18, h: 13.0, style: 'modern' },
      { name: '大一女舍', x: -176, z: 174, w: 26, d: 16, h: 12.0, style: 'brick' },
      { name: '舊體育館', x: -154, z: 134, w: 24, d: 18, h: 10.0, style: 'brick' },
      { name: '心理系南館', x: -154, z: 84, w: 18, d: 16, h: 11.5, style: 'modern' },
      { name: '物理凝態館', x: -154, z: 46, w: 20, d: 16, h: 16.5, style: 'glass' },
      { name: '化學系積學館', x: -86, z: -54, w: 18, d: 16, h: 13.5, style: 'modern' },
      { name: '思亮館', x: -152, z: -98, w: 20, d: 15, h: 12.0, style: 'brick' },
      { name: '數學系館', x: -88, z: -88, w: 16, d: 14, h: 11.0, style: 'brick' },
      { name: '天文數學館', x: -168, z: -132, w: 20, d: 18, h: 22.0, style: 'glass' },
      // 總圖後方＆楓香道：工學院、應力、電資學院
      { name: '知武館', x: 28, z: -62, w: 16, d: 12, h: 8.6, style: 'modern' },
      { name: '農藝館', x: 16, z: -104, w: 18, d: 14, h: 9.2, style: 'brick' },
      { name: '生機館', x: -18, z: -104, w: 18, d: 14, h: 9.6, style: 'modern' },
      { name: '土木系館', x: -34, z: -136, w: 18, d: 14, h: 11.5, style: 'modern' },
      { name: '工學院綜合大樓', x: -86, z: -112, w: 22, d: 16, h: 15.0, style: 'modern' },
      { name: '應用力學研究所（應力館）', x: -88, z: -140, w: 20, d: 14, h: 12.5, style: 'brick' },
      { name: '電機一館', x: -24, z: -184, w: 20, d: 15, h: 12.0, style: 'brick' },
      { name: '電機二館', x: -82, z: -184, w: 20, d: 15, h: 13.5, style: 'modern' },
      { name: '博理館', x: -140, z: -184, w: 20, d: 15, h: 15.5, style: 'glass' },
      { name: '德田館（資工系）', x: -172, z: -184, w: 18, d: 15, h: 13.5, style: 'modern' },
      { name: '明達館', x: -148, z: -216, w: 22, d: 14, h: 15.0, style: 'glass' },
      // 東北角：社科院、法學院、男女宿
      { name: '頤賢館（社科院）', x: -230, z: -96, w: 24, d: 16, h: 13.5, style: 'modern' },
      { name: '社科院辜振甫圖書館', x: -230, z: -130, w: 24, d: 20, h: 11.5, style: 'modern' },
      { name: '萬才館（法學院）', x: -230, z: -176, w: 22, d: 16, h: 14.5, style: 'glass' },
      { name: '霖澤館（法學院）', x: -230, z: -208, w: 22, d: 16, h: 14.5, style: 'modern' },
      { name: '女九舍・女宿區', x: -86, z: -218, w: 30, d: 14, h: 11.5, style: 'brick' },
      { name: '男宿・長興區', x: -16, z: -218, w: 30, d: 14, h: 12.0, style: 'modern' },
      // 東南校區：舟山路、綜教、共同、鹿鳴堂、小小福、生科、管院、農場、尊賢、二活
      { name: '綜合教學館', x: 60, z: 4, w: 18, d: 16, h: 12.5, style: 'modern' },
      { name: '共同教學館', x: 74, z: -32, w: 16, d: 15, h: 11.5, style: 'modern' },
      { name: '小小福', x: 82, z: 54, w: 14, d: 12, h: 6.5, style: 'modern' },
      { name: '鹿鳴堂', x: 88, z: 86, w: 18, d: 15, h: 9.2, style: 'brick' },
      { name: '地質科學館', x: 68, z: 124, w: 16, d: 14, h: 9.5, style: 'brick' },
      { name: '保健中心', x: 96, z: 144, w: 15, d: 13, h: 8.8, style: 'modern' },
      { name: '生命科學館', x: 120, z: 42, w: 20, d: 16, h: 15.5, style: 'glass' },
      { name: '臺大農場溫室＆生態池', x: 110, z: -44, w: 24, d: 16, h: 5.8, style: 'green' },
      { name: '教研館', x: 136, z: 0, w: 16, d: 14, h: 11.5, style: 'modern' },
      { name: '管理學院一號館', x: 154, z: 118, w: 20, d: 16, h: 14.5, style: 'brick' },
      { name: '管理學院二號館', x: 162, z: 76, w: 20, d: 16, h: 15.5, style: 'glass' },
      { name: '尊賢會館', x: 116, z: 206, w: 14, d: 12, h: 13.5, style: 'modern' },
      { name: '第二學生活動中心（二活）', x: 164, z: 202, w: 18, d: 14, h: 15.0, style: 'modern' }
    ];

    var bWalls = [], bRoofs = [], bWinDay = [], bWinNight = [];
    var stylePalette = {
      brick:  { wall: '#cfa078', roof: '#9a4b36' },
      modern: { wall: '#ebe4d6', roof: '#6f7782' },
      glass:  { wall: '#d6e2ec', roof: '#466482' },
      green:  { wall: '#dce4d2', roof: '#4d8a5c' }
    };
    CAMPUS_BUILDINGS.forEach(function (b) {
      var pal = stylePalette[b.style] || stylePalette.modern;
      bWalls.push({ x: b.x, y: b.h / 2, z: b.z, sx: b.w, sy: b.h, sz: b.d, c: pal.wall });
      bRoofs.push({ x: b.x, y: b.h + 0.4, z: b.z, sx: b.w + 0.7, sy: 0.85, sz: b.d + 0.7, c: pal.roof });
      var floors = Math.max(1, Math.min(4, Math.floor(b.h / 3.2)));
      for (var fl = 0; fl < floors; fl++) {
        var wy = 2.6 + fl * 2.8;
        bWinDay.push({ x: b.x, y: wy, z: b.z, sx: b.w + 0.16, sy: 1.15, sz: b.d * 0.76, c: b.style === 'glass' ? '#79b5dc' : '#85b3cf' });
        bWinNight.push({ x: b.x, y: wy, z: b.z, sx: b.w * 0.78, sy: 1.15, sz: b.d + 0.16, c: '#ffe89c' });
      }
      addOBB(b.x, b.z, b.w + 0.6, b.d + 0.6, 0, b.name);
      addLabel(b.name, b.x, b.h + 2.5, b.z, { bg: 'rgba(34,30,26,.82)', h: 0.62 }, 70);
    });
    inst(new T.BoxGeometry(1, 1, 1), toon(W), bWalls);
    inst(new T.BoxGeometry(1, 1, 1), toon(W), bRoofs);
    inst(new T.BoxGeometry(1, 1, 1), toon(W), bWinDay);
    var nightWindowMat = new T.MeshBasicMaterial({ color: 0xffe490, transparent: true, opacity: 0.15 });
    inst(new T.BoxGeometry(1, 1, 1), nightWindowMat, bWinNight);
    inst(new T.BoxGeometry(1, 1, 1), toon(W), roadLines);

    /* ===== 11. 讀書木桌與休憩長椅（保留原本椰林區前 14 張木桌與前 4 張長椅順序與座標！） ===== */
    function addTable(x, z, ry) {
      var t = new T.Group(); t.position.set(x, 0, z); t.rotation.y = ry || 0;
      var wood = '#a8703a', dark = '#7a4e26';
      t.add(M(new T.BoxGeometry(2.4, 0.1, 1.1), wood, 0, 0.78, 0, 1, 1, 1, 0.03));
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { t.add(M(new T.BoxGeometry(0.1, 0.76, 0.1), dark, q[0] * 1.05, 0.38, q[1] * 0.42)); });
      [-1, 1].forEach(function (sd) {
        t.add(M(new T.BoxGeometry(2.4, 0.08, 0.42), wood, 0, 0.46, sd * 0.95, 1, 1, 1, 0.04));
        [-1, 1].forEach(function (q) { t.add(M(new T.BoxGeometry(0.08, 0.44, 0.32), dark, q * 1.0, 0.22, sd * 0.95)); });
      });
      g.add(t);
      var seats = [];
      [-1, 1].forEach(function (sd) {
        [-0.6, 0.6].forEach(function (lx) {
          var c = Math.cos(ry || 0), sn = Math.sin(ry || 0), lz = sd * 0.95;
          seats.push({ x: x + lx * c + lz * sn, z: z - lx * sn + lz * c, ry: (ry || 0) + (sd > 0 ? Math.PI : 0), side: sd, kind: 'table', petX: x + lx * c + sd * 1.75 * sn, petZ: z - lx * sn + sd * 1.75 * c });
        });
      });
      tables.push({ x: x, z: z, seats: seats });
      collider.addCircle({ x: x, z: z, r: 1.35, table: true });
    }
    [[-15, -12], [-22, -12], [-15, -3], [-22, -3], [-15, 6], [-22, 6], [-15, 15], [-22, 15]].forEach(function (p, i) { addTable(p[0], p[1], i % 2 ? 0.08 : -0.06); });
    [[15, -8], [22, -8], [15, 2], [22, 2], [15, 12], [22, 12]].forEach(function (p, i) { addTable(p[0], p[1], i % 2 ? -0.05 : 0.1); });
    // 獸醫系後草皮野餐桌、活大前桌、振興草坪桌、醉月湖畔桌
    [[82, -152, 0.12], [108, -168, -0.15], [72, -172, 0.08], [-32, -29, 0], [8, -58, 0], [-126, -16, 0.2]].forEach(function (p) { addTable(p[0], p[1], p[2]); });

    function addLobbyBench(x, z, ry) {
      var bn = new T.Group(); bn.position.set(x, 0, z); bn.rotation.y = ry || 0;
      bn.add(M(new T.BoxGeometry(2.1, 0.1, 0.56), '#a8703a', 0, 0.48, 0, 1, 1, 1, 0.04));
      bn.add(M(new T.BoxGeometry(2.1, 0.54, 0.09), '#a8703a', 0, 0.82, -0.25, 1, 1, 1, 0.04));
      bn.add(M(new T.BoxGeometry(0.1, 0.48, 0.46), '#6b4a2b', -0.88, 0.24, 0));
      bn.add(M(new T.BoxGeometry(0.1, 0.48, 0.46), '#6b4a2b', 0.88, 0.24, 0));
      g.add(bn);
      var c = Math.cos(ry || 0), sn = Math.sin(ry || 0), bSeats = [];
      [-0.45, 0.45].forEach(function (lx) {
        bSeats.push({
          x: x + lx * c + 0.06 * sn, z: z - lx * sn + 0.06 * c, ry: ry || 0, kind: 'bench',
          petX: x + lx * c + 1.25 * sn, petZ: z - lx * sn + 1.25 * c
        });
      });
      benches.push({ x: x, z: z, ry: ry || 0, seats: bSeats });
      collider.addCircle({ x: x, z: z, r: 1.05, table: true });
    }
    [[-9.6, 12, Math.PI / 2], [9.6, 12, -Math.PI / 2], [-9.6, -18, Math.PI / 2], [9.6, -18, -Math.PI / 2]].forEach(function (bp) {
      addLobbyBench(bp[0], bp[1], bp[2]);
    });
    // 椰林中段、獸醫系後草皮、動物醫院門前待診、土地公廟旁、活大前、醉月湖畔長椅
    [
      [-9.6, 80, Math.PI / 2], [9.6, 80, -Math.PI / 2], [-9.6, 150, Math.PI / 2],
      [76, -176, 0.25], [116, -148, -2.8], [94, -140, 0],
      [268, -160, -Math.PI / 2], [268, -176, -Math.PI / 2],
      [132, 186, Math.PI / 4], [-44, -29, 0], [-126, -34, -Math.PI / 2]
    ].forEach(function (bp) { addLobbyBench(bp[0], bp[1], bp[2]); });

    /* ===== 12. 全校特色行道樹（大王椰子、水杉、楓香、榕樹校樹、杜鵑花）＆ 路燈（全部 Instanced） ===== */
    var trunks = [], rings = [], fronds = [], nuts = [];
    for (var z = -18; z <= 206; z += 7.5) {
      // 避開與橫向大道的交會路口
      if (Math.abs(z - 24.5) < 4.5 || Math.abs(z - 111.5) < 4.5) continue;
      [-1, 1].forEach(function (sd) {
        var x = sd * 8.2, h = 6.6 + r() * 0.9;
        trunks.push({ x: x, z: z, y: h / 2, sx: 1, sy: h, sz: 1, c: '#b8a58a' });
        for (var k = 1; k < 5; k++) rings.push({ x: x, z: z, y: h * k / 5, s: 1, rx: Math.PI / 2, c: '#9c8a70' });
        for (var f = 0; f < 8; f++) {
          var a = (f / 8) * Math.PI * 2 + r() * 0.3;
          fronds.push({ x: x, z: z, y: h + 0.05, ry: a, rz: -0.35 - r() * 0.35, c: ['#3f9a45', '#4aa94e', '#358a3c'][f % 3] });
        }
        for (k = 0; k < 2; k++) nuts.push({ x: x + Math.cos(k * 2.5) * 0.22, z: z + Math.sin(k * 2.5) * 0.22, y: h - 0.2, s: 1, c: '#7a5a2a' });
        collider.addCircle({ x: x, z: z, r: 0.5 });
        if (z < 50) lobbyTrees.push({ x: x, z: z, r: 0.24, h: Math.min(4.2, h - 1.5) });
      });
    }
    inst(new T.CylinderGeometry(0.2, 0.28, 1, 8), toon(W), trunks);
    inst(new T.TorusGeometry(0.24, 0.04, 4, 10), toon(W), rings);
    var fg2 = new T.ConeGeometry(0.3, 2.7, 4); fg2.rotateZ(-Math.PI / 2); fg2.scale(1, 0.22, 1); fg2.translate(1.35, 0, 0);
    inst(fg2, toon(W), fronds);
    inst(new T.SphereGeometry(0.14, 7, 6), toon(W), nuts);

    // 杜鵑花叢（椰林大道兩側）
    var az = [];
    for (z = -16; z <= 204; z += 4.5) {
      if (Math.abs(z - 24.5) < 4.5 || Math.abs(z - 111.5) < 4.5) continue;
      [-1, 1].forEach(function (sd) {
        az.push({ x: sd * (8.2 + (r() - 0.5) * 0.45), z: z, y: 0.36, sx: 1.15, sy: 0.78, sz: 0.95, c: ['#ff7aa2', '#ff9ec0', '#f25c8a', '#ffffff'][Math.floor(r() * 4)] });
      });
    }
    inst(new T.SphereGeometry(0.6, 9, 7), toon(W), az);

    // 水杉道兩側高聳水杉木（錐形羽狀樹冠）
    var msTrunks = [], msCones = [];
    for (var mz = -190; mz <= -38; mz += 9.5) {
      if (Math.abs(mz + 125.5) < 5.5 || Math.abs(mz + 79) < 5.0) continue;
      [41.4, 50.6].forEach(function (mx) {
        var mh = 1.05 + r() * 0.38;
        msTrunks.push({ x: mx, y: 1.8 * mh, z: mz, sx: 0.85, sy: 1.65 * mh, sz: 0.85, c: '#7a5136' });
        msCones.push({ x: mx, y: 5.0 * mh, z: mz, sx: 1.7 * mh, sy: 3.6 * mh, sz: 1.7 * mh, c: ['#4c9c4a', '#5ca84f', '#6ba84a'][Math.floor(r() * 3)] });
        collider.addCircle({ x: mx, z: mz, r: 0.55 });
        lobbyTrees.push({ x: mx, z: mz, r: 0.3, h: 3.6 * mh });
      });
    }
    inst(new T.CylinderGeometry(0.22, 0.32, 2.4, 7), toon(W), msTrunks);
    inst(new T.ConeGeometry(1.15, 2.2, 7), toon(W), msCones);

    // 全校行道樹（含楓香道橘紅楓香、垂葉榕道大榕樹、舟山路綠蔭、獸醫系後草皮遮蔭樹、土地公廟百年榕樹、停車場樹）
    var tr = [], lv = [];
    function pushTree(tx, tz, sc, leafCol) {
      var s = sc || (1.05 + r() * 0.45);
      tr.push({ x: tx, z: tz, y: 1.25 * s, sx: s, sy: s, sz: s, c: '#7a5230' });
      lv.push({ x: tx, z: tz, y: 3.55 * s, sx: 2.6 * s, sy: 1.9 * s, sz: 2.6 * s, c: leafCol || ['#4f9a45', '#5fae52', '#428a3d'][Math.floor(r() * 3)] });
      collider.addCircle({ x: tx, z: tz, r: 0.72 * s });
      if (tx > -40 && tx < 135 && tz > -190 && tz < 40) lobbyTrees.push({ x: tx, z: tz, r: 0.35 * s, h: 2.4 * s });
    }
    // 楓香道橘紅/金黃楓香樹列
    for (var fz = -230; fz <= -36; fz += 15) {
      if (Math.abs(fz + 79) < 6 || Math.abs(fz + 158.5) < 6) continue;
      pushTree(-59.5, fz, 1.15, ['#d97b38', '#e69b42', '#70a846'][Math.floor(r() * 3)]);
      pushTree(-49.5, fz, 1.1, ['#e28c3a', '#68a648', '#cf6e32'][Math.floor(r() * 3)]);
    }
    // 垂葉榕道＆小椰林道兩側行道樹
    for (var bx2 = -245; bx2 <= 90; bx2 += 24) {
      if (Math.abs(bx2) < 15 || Math.abs(bx2 + 118.5) < 10 || Math.abs(bx2 + 194.5) < 10) continue;
      pushTree(bx2, 105.5, 1.25);
      pushTree(bx2, 18.5, 1.15);
    }
    // 獸醫系後草皮大樹＆動物醫院停車場周圍綠樹
    [
      [62, -148], [64, -180], [88, -184], [116, -182], [128, -154], [126, -138], [84, -138],
      [186, -140], [210, -140], [234, -140], [254, -140], [186, -196], [218, -196], [248, -196],
      [130, 174], [146, 174], [154, 148], [174, 168],
      [-16, -56], [16, -62], [-18, -22], [18, -22],
      [104, 166], [102, 114], [90, 38], [134, -16], [138, 66], [142, 138],
      [-132, -8], [-172, -10], [-174, -44], [-134, -44],
      [-112, 60], [-112, -134], [-188, -60], [-188, -154], [-252, -40], [-252, 92]
    ].forEach(function (p) { pushTree(p[0], p[1]); });
    inst(new T.CylinderGeometry(0.3, 0.42, 2.5, 8), toon(W), tr);
    inst(new T.SphereGeometry(1, 10, 8), toon(W), lv);

    // 全校路燈（Instanced）
    var lamps = [];
    for (z = -18; z <= 206; z += 18) {
      if (Math.abs(z - 24.5) < 5 || Math.abs(z - 111.5) < 5) continue;
      [-1, 1].forEach(function (sd) { lamps.push({ x: sd * 5.0, z: z + 3 }); });
    }
    for (z = -186; z <= -42; z += 22) lamps.push({ x: 50.0, z: z }); // 水杉道
    for (var lx3 = 58; lx3 <= 136; lx3 += 18) lamps.push({ x: lx3, z: -120.8 }); // 獸醫道路
    [194, 218, 242].forEach(function (px2) { lamps.push({ x: px2, z: -164.2 }); lamps.push({ x: px2, z: -171.8 }); }); // 大停車場
    lamps.push({ x: 133, z: 184 }, { x: 143, z: 184 }, { x: 155, z: 162 }, { x: 164, z: 152 }); // 土地公廟＆放天燈
    for (var bx = -230; bx <= 90; bx += 32) { lamps.push({ x: bx, z: 29.2 }); lamps.push({ x: bx, z: 116 }); }
    for (var bz = -226; bz <= 170; bz += 38) { lamps.push({ x: -114.5, z: bz }); lamps.push({ x: -190.5, z: bz }); }
    lamps.forEach(function (l) { collider.addCircle({ x: l.x, z: l.z, r: 0.25 }); });
    inst(new T.CylinderGeometry(0.06, 0.08, 3.5, 6), toon(W), lamps.map(function (l) { return { x: l.x, z: l.z, y: 1.75, c: '#34383f' }; }));
    var lampBulbMat = new T.MeshBasicMaterial({ color: 0xfff1b0 });
    inst(new T.SphereGeometry(0.28, 8, 6), lampBulbMat, lamps.map(function (l) { return { x: l.x, z: l.z, y: 3.6 }; }));

    /* ===== 13. 天空元件：太陽、月亮、夜空星星、白雲 ===== */
    var sunMat = new T.MeshBasicMaterial({ color: 0xfff0a0, fog: false });
    var sunMesh = M(new T.SphereGeometry(13, 16, 12), sunMat, -55, 140, -120);
    g.add(sunMesh);
    var moonMat = new T.MeshBasicMaterial({ color: 0xeaf2ff, fog: false });
    var moonMesh = M(new T.SphereGeometry(9.5, 16, 12), moonMat, 50, -120, 120);
    g.add(moonMesh);

    var starItems = [];
    for (var si3 = 0; si3 < 110; si3++) {
      var th = r() * Math.PI * 2, ph = 0.22 + r() * 1.15, sr = 320;
      starItems.push({ x: Math.cos(th) * Math.cos(ph) * sr, y: Math.sin(ph) * sr, z: Math.sin(th) * Math.cos(ph) * sr, s: 0.75 + r() * 1.0, c: '#ffffff' });
    }
    var starMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false });
    var starsMesh = inst(new T.SphereGeometry(0.65, 5, 4), starMat, starItems);

    var cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    var clouds = [];
    for (var ci2 = 0; ci2 < 16; ci2++) {
      var cg = new T.Group();
      cg.position.set(-280 + r() * 580, 52 + r() * 18, -260 + r() * 480);
      for (var j = 0; j < 3; j++) {
        cg.add(M(new T.SphereGeometry(4.6 + r() * 2.8, 9, 7), cloudMat, j * 4.6, r() * 1.2, 0, 1.35, 0.72, 0.95));
      }
      g.add(cg); clouds.push(cg);
    }

    /* ===== 14. 野生鳥類與赤腹松鼠（涵蓋椰林大道、總圖、活大與獸醫後草皮） ===== */
    var birdSys = null;
    if (I && I.createWildBirds) {
      birdSys = I.createWildBirds({
        seed: 7709,
        avoid: obs,
        boxes: boxes,
        area: { shape: 'rect', x0: -45, x1: 132, z0: -186, z1: 90 },
        dustPatches: [
          { x: 10.6, z: 18.5, r: 1.45 },
          { x: -10.8, z: -6.5, r: 1.5 },
          { x: 96, z: -162, r: 1.8 }
        ],
        floorZones: [
          { x: 0, z: 14, r: 6.5 },
          { x: 0, z: 0, r: 6.8 },
          { x: 0, z: -24, r: 7.5 },
          { x: -34, z: -26, r: 6.5 },
          { x: 96, z: -160, r: 14.0 },
          { x: 0, z: -60, r: 9.0 }
        ],
        counts: { sparrow: 14, pigeon: 8, spotted_dove: 6, night_heron: 4, white_eye: 9, bulbul: 7 }
      });
      g.add(birdSys.group);
    }

    var squirrelSys = null;
    if (I && I.createWildSquirrels) {
      squirrelSys = I.createWildSquirrels({
        seed: 7723,
        count: 10,
        avoid: obs,
        boxes: boxes,
        area: { shape: 'rect', x0: -45, x1: 132, z0: -186, z1: 90 },
        zones: [
          { x: 9.8, z: 16, r: 5.5 },
          { x: -9.8, z: 10, r: 5.5 },
          { x: 9.8, z: -6, r: 5.5 },
          { x: 96, z: -160, r: 12.0 },
          { x: 46, z: -104, r: 7.5 }
        ],
        trees: lobbyTrees
      });
      g.add(squirrelSys.group);
    }

    var lastSky = null;
    function applySky(scene, hemiLight, dirLight, hour, focusPos) {
      var st = getSkyState(hour);
      lastSky = st;
      if (scene) {
        if (scene.background && scene.background.set) scene.background.set(st.skyHex);
        if (scene.fog && scene.fog.color && scene.fog.color.set) scene.fog.color.set(st.fogHex);
      }
      if (hemiLight) {
        if (hemiLight.color && hemiLight.color.set) hemiLight.color.set(st.hemiSky);
        if (hemiLight.groundColor && hemiLight.groundColor.set) hemiLight.groundColor.set(st.hemiGround);
        hemiLight.intensity = Math.max(0.58, st.hemiInt * 0.85);
      }
      var fx = focusPos ? focusPos.x : 0, fz = focusPos ? focusPos.z : 0;
      if (dirLight) {
        if (dirLight.color && dirLight.color.set) dirLight.color.set(st.dirCol);
        dirLight.intensity = Math.max(0.55, st.dirInt * 1.00);
        if (dirLight.position) {
          var src = st.nightFactor > 0.65 ? st.moonPos : st.sunPos;
          var ox = src.x * 0.25, oy = Math.max(25, Math.abs(src.y) * 0.45), oz = src.z * 0.25;
          if (dirLight.target && dirLight.target.position && typeof dirLight.target.position.set === 'function') {
            dirLight.position.set(fx + ox, oy, fz + oz);
            dirLight.target.position.set(fx, 0, fz);
            if (scene && !dirLight.target.parent && typeof scene.add === 'function') scene.add(dirLight.target);
          } else {
            dirLight.position.set(ox, oy, oz);
          }
        }
      }
      var rimLight = scene && scene.userData && scene.userData.rimLight;
      if (rimLight) {
        rimLight.intensity = st.nightFactor > 0.65 ? 0.28 : (0.42 * (1 - st.nightFactor * 0.30));
        if (rimLight.color && rimLight.color.set) {
          rimLight.color.set(st.nightFactor > 0.65 ? '#9ec0f5' : (st.nightFactor > 0.25 ? '#ffe0c7' : '#d6e8ff'));
        }
      }
      sunMesh.position.set(fx + st.sunPos.x, st.sunPos.y, fz + st.sunPos.z);
      sunMesh.visible = st.sunVisible;
      moonMesh.position.set(fx + st.moonPos.x, st.moonPos.y, fz + st.moonPos.z);
      moonMesh.visible = st.moonVisible;
      if (starsMesh) {
        starsMesh.visible = st.nightFactor > 0.25;
        starMat.opacity = clamp((st.nightFactor - 0.25) / 0.75, 0, 0.95);
      }
      if (cloudMat && cloudMat.color && cloudMat.color.set) {
        cloudMat.color.set(st.nightFactor > 0.6 ? '#3d4f78' : (st.nightFactor > 0.2 ? '#ffd2b2' : '#ffffff'));
      }
      nightWindowMat.opacity = clamp(0.08 + st.nightFactor * 0.84, 0.08, 0.92);
      if (lampBulbMat && lampBulbMat.color && lampBulbMat.color.set) {
        lampBulbMat.color.set(st.nightFactor > 0.35 ? '#fff2a6' : '#dcd6be');
      }
      if (templeLanternMat && templeLanternMat.color && templeLanternMat.color.set) {
        templeLanternMat.color.set(st.nightFactor > 0.35 ? '#ff542e' : '#cc382b');
      }
      return st;
    }

    var hasBirdNpcs = !!(birdSys && birdSys.birds && birdSys.birds.length);

    return {
      group: g,
      bounds: BOUNDS,
      collider: collider,
      collide: collider.collide,
      isCameraBlocked: collider.isCameraBlocked,
      obs: obs,
      boxes: boxes,
      tables: tables,
      benches: benches,
      discussDoors: discussDoors,
      labels: labels,
      teleports: TELEPORTS,
      buildings: CAMPUS_BUILDINGS,
      speedTrap: speedTrapZone,
      templePos: { x: 138, z: 183 },
      lanternPos: { x: 161, z: 158 },
      animalHospitalPos: { x: 268, z: -168 },
      parkingCenter: { x: 221, z: -168 },
      huodaPos: { x: -36, z: -42 },
      ntustBox: { x0: 201.5, x1: 318.5, z0: -126.5, z1: -33.5 },
      activeLanterns: activeLanterns,
      spawnLantern: spawnLantern,
      incenseSticks: incenseSticks,
      plantIncense: plantIncense,
      applySky: applySky,
      getLastSky: function () { return lastSky; },
      zoneAt: zoneAt,
      birdSys: birdSys,
      birds: birdSys ? birdSys.birds : [],
      dustPatches: birdSys ? birdSys.dustPatches : [],
      squirrelSys: squirrelSys,
      squirrels: squirrelSys ? squirrelSys.squirrels : [],
      hasBirdNpcs: hasBirdNpcs,
      setBirdsVisible: function (v) { return birdSys && birdSys.setVisible ? birdSys.setVisible(v) : !!v; },
      isBirdsVisible: function () { return birdSys && birdSys.isVisible ? birdSys.isVisible() : true; },
      update: function (t, dt, playerPos) {
        clouds.forEach(function (c) {
          c.position.x += dt * 1.0;
          if (c.position.x > 330) c.position.x = -300;
        });
        bell.rotation.z = Math.sin(t * 0.8) * 0.04;
        lakeDucks.forEach(function (dk) {
          dk.ang += dt * dk.spd;
          var nx = Math.cos(dk.ang) * dk.rad, nz = Math.sin(dk.ang) * dk.rad * 0.78;
          dk.group.position.set(nx, 0.04, nz);
          dk.group.rotation.y = Math.atan2(-Math.sin(dk.ang) * dk.spd, Math.cos(dk.ang) * dk.spd * 0.78);
        });
        if (incenseBoostObj.t > 0) incenseBoostObj.t = Math.max(0, incenseBoostObj.t - dt);
        var boostK = incenseBoostObj.t > 0 ? Math.min(1, incenseBoostObj.t / 2.5) : 0;
        if (censerGlowMat) censerGlowMat.opacity = boostK * (0.28 + 0.1 * Math.sin(t * 7));
        for (var isi = 0; isi < incenseSticks.length; isi++) {
          var ist = incenseSticks[isi];
          ist.age += dt;
          var eFlk = 0.85 + 0.25 * Math.sin(t * 11 + ist.phase);
          ist.halo.scale.set(eFlk, eFlk, eFlk);
        }
        incensePuffs.forEach(function (ip) {
          ip.phase = (ip.phase + dt * (0.28 + 0.22 * boostK)) % 1;
          var swirl = 0.16 + 0.12 * boostK;
          ip.mesh.position.set(138 + Math.sin(t * 1.8 + ip.phase * 6) * swirl, 1.32 + ip.phase * (2.4 + 1.1 * boostK), 180.8 + Math.cos(t * 1.4 + ip.phase * 5) * swirl * 0.5);
          var sc = (0.6 + ip.phase * 1.1) * (1 + 0.38 * boostK);
          ip.mesh.scale.set(sc, sc, sc);
          if (ip.mesh.material) ip.mesh.material.opacity = (1 - ip.phase) * (0.42 + 0.26 * boostK);
        });
        if (speedTrapZone.flashT > 0) {
          speedTrapZone.flashT = Math.max(0, speedTrapZone.flashT - dt);
          var fs = 1 + speedTrapZone.flashT * 3.8;
          radarFlashBulb.scale.set(fs, fs, fs);
          if (radarFlashMat.color && radarFlashMat.color.set) {
            radarFlashMat.color.set(speedTrapZone.flashT > 0.15 ? '#ffffff' : '#ffe480');
          }
        } else {
          radarFlashBulb.scale.set(1, 1, 1);
        }
        for (var li = activeLanterns.length - 1; li >= 0; li--) {
          var ln = activeLanterns[li];
          ln.age += dt;
          ln.group.position.y += ln.vy * dt;
          ln.group.position.x += (ln.wx + Math.sin(t * 1.1 + ln.phase) * 0.22) * dt;
          ln.group.position.z += (ln.wz + Math.cos(t * 0.9 + ln.phase) * 0.18) * dt;
          ln.group.rotation.y += dt * 0.25;
          var flk = 0.9 + Math.sin(t * 14 + ln.phase) * 0.18;
          ln.flame.scale.set(0.9 * flk, 1.3 * flk, 0.9 * flk);
          if (ln.age >= ln.maxAge || ln.group.position.y > 76) {
            g.remove(ln.group);
            activeLanterns.splice(li, 1);
          }
        }
        if (playerPos) {
          for (var i = 0; i < labels.length; i++) {
            var lb = labels[i];
            var dx = lb.x - playerPos.x, dz = lb.z - playerPos.z;
            lb.sprite.visible = (dx * dx + dz * dz) <= (lb.maxDist * lb.maxDist);
          }
        }
        if (birdSys) birdSys.update(t, dt);
        if (squirrelSys) squirrelSys.update(t, dt);
      }
    };
  }

  root.PetCampus = {
    BOUNDS: BOUNDS,
    TELEPORTS: TELEPORTS,
    ZONES: ZONES,
    PRAY_OPTIONS: PRAY_OPTIONS,
    FORTUNES: FORTUNES,
    LANTERN_COLORS: LANTERN_COLORS,
    getSkyState: getSkyState,
    createCollider: createCollider,
    zoneAt: zoneAt,
    buildCampus: buildCampus
  };
})(typeof window !== 'undefined' ? window : globalThis);
