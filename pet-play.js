/* pet-play.js  戶外玩樂場景與虛擬搖桿 */
(function (root) {
  'use strict';
  var T = null, I = null;
  var SCENES = [
    { id: 'grass', name: '大草原', desc: '開闊的草地、野花和蝴蝶' },
    { id: 'forest', name: '樹林', desc: '濃密的樹木、倒木和蘑菇' },
    { id: 'park', name: '公園', desc: '噴水池、水塘、長椅和步道' }
  ];
  var WALK = 2.2, RUN = 5.6, MAPR = 55, LIMIT = 51.5;
  var SPF = { dog: 1, cat: 1, bird: 0.7, turtle: 0.45, gecko: 0.8, frog: 0.6, hedgehog: 0.65 };

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(s) { return pad(Math.floor(s / 60)) + ':' + pad(Math.floor(s % 60)); }

  function inst(geo, mat, items) {
    var m = new T.InstancedMesh(geo, mat, items.length), d = new T.Object3D(), col = new T.Color();
    items.forEach(function (it, i) {
      d.position.set(it.x, it.y || 0, it.z); d.rotation.set(0, it.ry || 0, 0);
      var s = it.s || 1; d.scale.set(it.sx || s, it.sy || s, it.sz || s); d.updateMatrix();
      m.setMatrixAt(i, d.matrix); col.set(it.c || '#ffffff'); m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.frustumCulled = false; return m;
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function ringPos(r, minR, maxR, avoid) {
    for (var k = 0; k < 20; k++) {
      var a = r() * Math.PI * 2, d = minR + Math.sqrt(r()) * (maxR - minR), x = Math.cos(a) * d, z = Math.sin(a) * d, ok = true;
      if (avoid) for (var i = 0; i < avoid.length; i++) { var dx = x - avoid[i].x, dz = z - avoid[i].z; if (dx * dx + dz * dz < avoid[i].r * avoid[i].r) { ok = false; break; } }
      if (ok) return { x: x, z: z };
    }
    return { x: Math.cos(1) * maxR, z: Math.sin(1) * maxR };
  }

  function buildScene(id) {
    var r = rng(id === 'grass' ? 11 : id === 'forest' ? 22 : 33);
    var g = new T.Group(), obs = [], upd = [];
    var cfg = {
      grass: { sky: '#a5defa', ground: '#8fd36b', fog: [40, 100], tufts: 1800, greens: ['#7bc65a', '#8fd36b', '#6fb850', '#9ddc78'] },
      forest: { sky: '#bfe0c9', ground: '#5f9c4f', fog: [14, 50], tufts: 900, greens: ['#4f8a45', '#5f9c4f', '#3f7a3c', '#6aa858'] },
      park: { sky: '#a9e0ff', ground: '#a5df7a', fog: [40, 105], tufts: 700, greens: ['#94d46c', '#a5df7a', '#86c860', '#b2e888'] }
    }[id];
    var ground = new T.Mesh(new T.CircleGeometry(120, 64), I.toon(cfg.ground)); ground.rotation.x = -Math.PI / 2; g.add(ground);

    var tufts = [], i;
    for (i = 0; i < cfg.tufts; i++) { var p = ringPos(r, 0, MAPR); tufts.push({ x: p.x, z: p.z, y: 0.2, sx: 0.8 + r() * 0.8, sy: 0.7 + r() * 0.9, sz: 0.8 + r() * 0.8, ry: r() * 6, c: pick(r, cfg.greens) }); }
    g.add(inst(new T.ConeGeometry(0.1, 0.5, 4), I.toon('#ffffff'), tufts));

    function trees(list, trunkC, leafCs, sc) {
      var tr = [], c1 = [], c2 = [];
      list.forEach(function (p) {
        var s = (0.8 + r() * 0.7) * sc, lc = pick(r, leafCs);
        tr.push({ x: p.x, z: p.z, y: 0.8 * s, s: s, c: trunkC });
        c1.push({ x: p.x, z: p.z, y: 2.3 * s, s: s, c: lc });
        c2.push({ x: p.x, z: p.z, y: 3.5 * s, s: s * 0.9, c: lc });
        obs.push({ x: p.x, z: p.z, r: 0.55 * s + 0.3, kind: 'tree', tall: true, c: lc });
      });
      g.add(inst(new T.CylinderGeometry(0.18, 0.25, 1.6, 6), I.toon('#ffffff'), tr));
      g.add(inst(new T.ConeGeometry(1.25, 2.4, 7), I.toon('#ffffff'), c1));
      g.add(inst(new T.ConeGeometry(0.95, 1.9, 7), I.toon('#ffffff'), c2));
    }
    function rocks(n, minR) {
      var rk = [];
      for (var k = 0; k < n; k++) { var p = ringPos(r, minR, LIMIT - 2, obs); var s = 0.5 + r() * 0.9; rk.push({ x: p.x, z: p.z, y: s * 0.4, sx: s * 1.2, sy: s * 0.8, sz: s, ry: r() * 6, c: pick(r, ['#9a9aa0', '#8a8a90', '#aaaab0']) }); obs.push({ x: p.x, z: p.z, r: s * 1.0 + 0.2, kind: 'rock' }); }
      g.add(inst(new T.DodecahedronGeometry(1, 0), I.toon('#ffffff'), rk));
    }
    function flowers(n, minR, maxR) {
      var fl = [], cs = ['#ff7aa2', '#ffd54a', '#ffffff', '#b58cff', '#ff9f43'];
      for (var k = 0; k < n; k++) { var p = ringPos(r, minR, maxR); fl.push({ x: p.x, z: p.z, y: 0.28, s: 1, c: pick(r, cs) }); }
      g.add(inst(new T.SphereGeometry(0.12, 8, 6), I.toon('#ffffff'), fl));
      var st = fl.map(function (f) { return { x: f.x, z: f.z, y: 0.13, sx: 0.4, sy: 1, sz: 0.4, c: '#4f9a3c' }; });
      g.add(inst(new T.CylinderGeometry(0.03, 0.03, 0.26, 4), I.toon('#ffffff'), st));
    }

    if (id === 'grass') {
      var lone = []; for (i = 0; i < 26; i++) lone.push(ringPos(r, 10, LIMIT - 2, lone.map(function (q) { return { x: q.x, z: q.z, r: 5 }; })));
      trees(lone, '#8b5a2b', ['#5fb85a', '#6fc868', '#4fa84e'], 1.1);
      rocks(32, 6); flowers(420, 3, MAPR - 2);
      var pondG = new T.Mesh(new T.CircleGeometry(6, 32), I.toon('#5fb8f0')); pondG.rotation.x = -Math.PI / 2; pondG.position.set(26, 0.03, -22); g.add(pondG);
      obs.push({ x: 26, z: -22, r: 6, kind: 'pond' });
    } else if (id === 'forest') {
      var tl = []; for (i = 0; i < 270; i++) tl.push(ringPos(r, 10, LIMIT - 1, tl.map(function (q) { return { x: q.x, z: q.z, r: 1.8 }; })));
      trees(tl, '#6b4a2b', ['#2f7a3c', '#3a8a45', '#256a35', '#4a9a4e'], 1.15);
      rocks(20, 6);
      var mu = [], mc = [];
      for (i = 0; i < 80; i++) { var mp = ringPos(r, 3, LIMIT - 1, obs); mu.push({ x: mp.x, z: mp.z, y: 0.2, s: 0.6 + r() * 0.6, c: pick(r, ['#e74c3c', '#f39c12', '#f5e6d0']) }); mc.push({ x: mp.x, z: mp.z, y: 0.1, sx: 0.5, sy: 1, sz: 0.5, c: '#f5efe6' }); }
      g.add(inst(new T.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), I.toon('#ffffff'), mu));
      g.add(inst(new T.CylinderGeometry(0.06, 0.07, 0.2, 6), I.toon('#ffffff'), mc));
      var lg = [];
      for (i = 0; i < 16; i++) { var lp = ringPos(r, 6, LIMIT - 2, obs); lg.push({ x: lp.x, z: lp.z, y: 0.3, sx: 1, sy: 3.2, sz: 1, ry: r() * 3, c: '#7a5230' }); obs.push({ x: lp.x, z: lp.z, r: 1.4, kind: 'log' }); }
      var lgGeo = new T.CylinderGeometry(0.32, 0.32, 1, 8); lgGeo.rotateZ(Math.PI / 2);
      g.add(inst(lgGeo, I.toon('#ffffff'), lg.map(function (q) { return { x: q.x, z: q.z, y: 0.32, sx: 3.2, sy: 1, sz: 1, ry: q.ry, c: '#7a5230' }; })));
      flowers(110, 3, LIMIT);
    } else {
      var path = new T.Mesh(new T.RingGeometry(8.5, 11.5, 56), I.toon('#ecdcb8')); path.rotation.x = -Math.PI / 2; path.position.y = 0.02; g.add(path);
      var path2 = new T.Mesh(new T.RingGeometry(32, 35, 96), I.toon('#ecdcb8')); path2.rotation.x = -Math.PI / 2; path2.position.y = 0.02; g.add(path2);
      for (i = 0; i < 16; i++) {
        var la2 = i / 16 * Math.PI * 2 + Math.PI / 16, lx2 = Math.cos(la2) * 35.8, lz2 = Math.sin(la2) * 35.8, lp3 = new T.Group(); lp3.position.set(lx2, 0, lz2);
        lp3.add(I.mesh(new T.CylinderGeometry(0.06, 0.08, 2.6, 8), '#3a3a42', 0, 1.3, 0));
        lp3.add(new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: 0xfff1b0 })).translateY(2.7));
        g.add(lp3); obs.push({ x: lx2, z: lz2, r: 0.3, kind: 'lamp' });
      }
      var pond2 = new T.Mesh(new T.CircleGeometry(4.5, 32), I.toon('#5fb8f0')); pond2.rotation.x = -Math.PI / 2; pond2.position.set(23, 0.03, 22); g.add(pond2);
      var rim2 = new T.Mesh(new T.RingGeometry(4.5, 5, 32), I.toon('#9a9aa0')); rim2.rotation.x = -Math.PI / 2; rim2.position.set(23, 0.035, 22); g.add(rim2);
      obs.push({ x: 23, z: 22, r: 4.9, kind: 'pond' });
      var cross = new T.Mesh(new T.PlaneGeometry(3, 106), I.toon('#ecdcb8')); cross.rotation.x = -Math.PI / 2; cross.position.y = 0.021; g.add(cross);
      var cross2 = cross.clone(); cross2.rotation.z = Math.PI / 2; g.add(cross2);
      var fo = new T.Group(); fo.add(I.mesh(new T.CylinderGeometry(2.2, 2.4, 0.6, 24), '#d9d9e0', 0, 0.3, 0, 1, 1, 1, 0.03));
      fo.add(I.mesh(new T.CylinderGeometry(1.8, 1.8, 0.1, 24), '#6fc3ff', 0, 0.58, 0));
      fo.add(I.mesh(new T.CylinderGeometry(0.2, 0.3, 1.6, 12), '#d9d9e0', 0, 1.0, 0, 1, 1, 1, 0.04));
      fo.add(I.mesh(new T.SphereGeometry(0.45, 14, 10), '#8fd6ff', 0, 1.9, 0)); g.add(fo); obs.push({ x: 0, z: 0, r: 2.7, kind: 'pond' });
      var pondM = new T.Mesh(new T.CircleGeometry(5, 32), I.toon('#5fb8f0')); pondM.rotation.x = -Math.PI / 2; pondM.position.set(-17, 0.03, -12); g.add(pondM);
      var rim = new T.Mesh(new T.RingGeometry(5, 5.5, 32), I.toon('#9a9aa0')); rim.rotation.x = -Math.PI / 2; rim.position.set(-17, 0.035, -12); g.add(rim);
      obs.push({ x: -17, z: -12, r: 5.4, kind: 'pond' });
      upd.push(function (t) { pondM.material.color.setHSL(0.56, 0.8, 0.62 + Math.sin(t * 1.5) * 0.02); });
      [[Math.PI / 4, 1], [Math.PI * 3 / 4, 1], [-Math.PI / 4, 1], [-Math.PI * 3 / 4, 1]].forEach(function (b) {
        var bx = Math.cos(b[0]) * 7.2, bz = Math.sin(b[0]) * 7.2, bn = new T.Group(); bn.position.set(bx, 0, bz); bn.rotation.y = -b[0] + Math.PI / 2;
        bn.add(I.mesh(new T.BoxGeometry(2.0, 0.12, 0.6), '#a8703a', 0, 0.55, 0, 1, 1, 1, 0.04));
        bn.add(I.mesh(new T.BoxGeometry(2.0, 0.6, 0.1), '#a8703a', 0, 0.9, -0.28, 1, 1, 1, 0.04));
        bn.add(I.mesh(new T.BoxGeometry(0.1, 0.55, 0.5), '#6b4a2b', -0.85, 0.27, 0)); bn.add(I.mesh(new T.BoxGeometry(0.1, 0.55, 0.5), '#6b4a2b', 0.85, 0.27, 0));
        g.add(bn); obs.push({ x: bx, z: bz, r: 1.1, kind: 'bench' });
      });
      for (i = 0; i < 8; i++) {
        var la = i / 8 * Math.PI * 2 + Math.PI / 8, lx = Math.cos(la) * 12.2, lz = Math.sin(la) * 12.2, lp2 = new T.Group(); lp2.position.set(lx, 0, lz);
        lp2.add(I.mesh(new T.CylinderGeometry(0.06, 0.08, 2.6, 8), '#3a3a42', 0, 1.3, 0));
        lp2.add(new T.Mesh(new T.SphereGeometry(0.22, 10, 8), new T.MeshBasicMaterial({ color: 0xfff1b0 })).translateY(2.7));
        g.add(lp2); obs.push({ x: lx, z: lz, r: 0.3, kind: 'lamp' });
      }
      var ring = []; for (i = 0; i < 16; i++) { var ta = i / 16 * Math.PI * 2 + 0.2, tr2 = 17 + (i % 3) * 4; ring.push({ x: Math.cos(ta) * tr2, z: Math.sin(ta) * tr2 }); }
      var avoidP = [{ x: -17, z: -12, r: 7 }, { x: 23, z: 22, r: 7 }];
      for (i = 0; i < 40; i++) {
        var q2 = ringPos(r, 37.5, LIMIT - 1.5, avoidP.concat(ring.map(function (q) { return { x: q.x, z: q.z, r: 4 }; })));
        if (Math.abs(q2.x) > 2.5 && Math.abs(q2.z) > 2.5) ring.push(q2);
      }
      for (i = 0; i < 14; i++) {
        var q3 = ringPos(r, 22, 30, avoidP.concat(ring.map(function (q) { return { x: q.x, z: q.z, r: 4 }; })));
        if (Math.abs(q3.x) > 2.5 && Math.abs(q3.z) > 2.5) ring.push(q3);
      }
      trees(ring, '#8b5a2b', ['#6fc868', '#5fb85a', '#ff9fb8'], 1.0);
      flowers(300, 13, MAPR - 2);
      for (i = 0; i < 4; i++) { var ba = i / 4 * Math.PI * 2 + 0.78; var fb = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 0.3, 14), I.toon('#7a5230')); fb.position.set(Math.cos(ba) * 14.5, 0.15, Math.sin(ba) * 14.5); g.add(fb); obs.push({ x: fb.position.x, z: fb.position.z, r: 1.6, kind: 'bed' }); }
    }

    var bush = []; for (i = 0; i < 84; i++) { var ba2 = i / 84 * Math.PI * 2; bush.push({ x: Math.cos(ba2) * (MAPR - 1.5), z: Math.sin(ba2) * (MAPR - 1.5), y: 1.0, sx: 2.2, sy: 1.6, sz: 2.2, c: pick(r, cfg.greens) }); }
    g.add(inst(new T.SphereGeometry(1, 10, 8), I.toon('#ffffff'), bush));
    var hills = []; for (i = 0; i < 10; i++) { var ha = i / 10 * Math.PI * 2; hills.push({ x: Math.cos(ha) * (MAPR + 32), z: Math.sin(ha) * (MAPR + 32), y: -4, sx: 16 + r() * 8, sy: 9 + r() * 6, sz: 16 + r() * 8, c: id === 'forest' ? '#3f7a4a' : '#7bc07a' }); }
    g.add(inst(new T.SphereGeometry(1, 14, 10), I.toon('#ffffff'), hills));
    var sun = new T.Mesh(new T.SphereGeometry(4, 16, 12), new T.MeshBasicMaterial({ color: 0xfff1a0, fog: false })); sun.position.set(50, 55, -100); g.add(sun);

    var clouds = [];
    for (i = 0; i < 12; i++) {
      var cg = new T.Group(); cg.position.set(-90 + r() * 180, 26 + r() * 10, -80 + r() * 120);
      for (var j = 0; j < 3; j++) cg.add(I.mesh(new T.SphereGeometry(3 + r() * 2, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), j * 3.2, r(), 0, 1.2, 0.7, 0.9));
      g.add(cg); clouds.push(cg);
    }
    upd.push(function (t, dt) { clouds.forEach(function (c) { c.position.x += dt * 0.8; if (c.position.x > 100) c.position.x = -100; }); });

    if (id !== 'forest') {
      var bfs = [];
      for (i = 0; i < 12; i++) {
        var bf = new T.Group(), col = pick(r, [0xffa8d0, 0xfff27a, 0xa8d8ff, 0xffffff]);
        var wing = new T.PlaneGeometry(0.4, 0.3), wm = new T.MeshBasicMaterial({ color: col, side: T.DoubleSide });
        var w1 = new T.Mesh(wing, wm), w2 = new T.Mesh(wing, wm); w1.position.x = -0.2; w2.position.x = 0.2;
        var p1 = new T.Group(), p2 = new T.Group(); p1.add(w1); p2.add(w2); bf.add(p1); bf.add(p2);
        g.add(bf); bfs.push({ g: bf, p1: p1, p2: p2, cx: -40 + r() * 80, cz: -40 + r() * 80, rad: 2 + r() * 4, sp: 0.4 + r() * 0.5, ph: r() * 6 });
      }
      upd.push(function (t) {
        bfs.forEach(function (b) {
          var a = t * b.sp + b.ph; b.g.position.set(b.cx + Math.cos(a) * b.rad, 1.4 + Math.sin(t * 2 + b.ph) * 0.4, b.cz + Math.sin(a) * b.rad);
          b.g.rotation.y = -a; var f = Math.sin(t * 18 + b.ph) * 0.9; b.p1.rotation.z = f; b.p2.rotation.z = -f;
        });
      });
    }
    return { id: id, group: g, obstacles: obs, ground: cfg.ground, update: function (t, dt) { for (var k = 0; k < upd.length; k++) upd[k](t, dt); }, sky: cfg.sky, fog: cfg.fog };
  }

  function animatePet(g, S, dt, act) {
    var U = g.userData, run = act === 'run', walk = act === 'walk', i;
    S.t += dt; S.phase += dt * (run ? 15 : (walk ? 9 : 0));
    var a = run ? 1 : (walk ? 0.5 : 0), s = Math.sin(S.phase), tg;
    tg = run ? [s * a, s * a, Math.sin(S.phase + 2.4) * a, Math.sin(S.phase + 2.4) * a] : [s * a, -s * a, -s * a, s * a];
    for (i = 0; i < 4; i++) { S.leg[i] += (tg[i] - S.leg[i]) * Math.min(1, dt * 14); U.legs[i].rotation.x = S.leg[i]; }
    U.upper.position.y = U.upperBase + (run ? Math.abs(Math.sin(S.phase)) * 0.1 : (walk ? Math.abs(s) * 0.03 : 0));
    S.lean += ((run ? 0.07 : 0) - S.lean) * Math.min(1, dt * 6); U.upper.rotation.x = S.lean;
    U.torso.scale.y = U.th * (1 + Math.sin(S.t * 2.2) * 0.02);
    U.head.rotation.x = (run ? -0.12 : 0) + (run || walk ? Math.sin(S.phase * 2) * 0.04 : 0) + Math.sin(S.t * 1.3) * 0.02;
    S.blink -= dt; var bl = 1; if (S.blink < 0) { bl = 0.15; if (S.blink < -0.12) S.blink = 2.5 + Math.random() * 3; }
    for (i = 0; i < 2; i++) {
      U.eyes[i].scale.set(1, 0.6 * bl, 0.6); U.brows[i].rotation.z = 0; U.cheeks[i].material.opacity = 0.65;
      var e = U.ears[i].userData, fl = run ? 0.35 + 0.2 * Math.sin(S.phase * 2) : (walk ? 0.1 : 0.02);
      if (e.kind === 'up') U.ears[i].rotation.z = -e.side * (0.2 + (run ? 0.3 : 0.05)); else U.ears[i].rotation.z = e.side * (0.12 + fl);
    }
    var open = run ? 0.75 : (walk ? 0.35 : 0.15);
    U.jaw.scale.y = 0.01 + open; U.jaw.visible = open > 0.06; U.mouth.visible = open < 0.5; U.mouth.scale.set(1, 1, 1);
    U.tail.rotation.y = Math.sin(S.t * (run ? 16 : 9)) * (run ? 0.7 : 0.5);
    U.tail.rotation.x = U.tailBase - (run ? 0.25 : 0);
    if (U.swimFn) U.swimFn(S.t, false);
    if (U.hopFn) U.hopFn(S.phase, a);
    if (U.outfitAnim) U.outfitAnim(S.t, dt);
  }

  function Game(petId, opts) {
    this.petId = petId; this.opts = opts || {}; this.yaw = 0; this.pitch = 0.5; this.zoomScale = 1; this.sec = 0; this.state = 'menu'; this.keys = {}; this.jx = 0; this.jy = 0;
    this.ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 }; this.tt = 0; this.sceneId = null;
  }
  Game.prototype.setZoom = function (z) { this.zoomScale = clamp(z, 0.45, 1.8); };
  Game.prototype.petData = function () { return root.PetCore.findPet(root.PetUI.state(), this.petId); };
  Game.prototype.ui = function () {
    var self = this, el = document.createElement('div');
    el.id = 'petPlayRoot'; el.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:10001;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,\'PingFang TC\',\'Noto Sans TC\',sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden';
    this.el = el; document.body.appendChild(el); this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.menu();
    this.onKey = function (e, d) { self.keys[e.key.toLowerCase()] = d; };
    this.kd = function (e) { self.onKey(e, true); }; this.ku = function (e) { self.onKey(e, false); };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku);
  };
  function btn(txt, bg, fn) {
    var b = document.createElement('button'); b.textContent = txt;
    b.style.cssText = 'padding:11px 18px;border:0;border-radius:14px;font-size:15px;font-weight:600;color:#fff;background:' + bg + ';cursor:pointer;margin:6px;font-family:inherit';
    b.addEventListener('click', fn); return b;
  }
  var SCENE_LOOK = {
    grass: { bg: 'linear-gradient(160deg,#bfe7a6,#7fc46a)', ink: '#24431c' },
    forest: { bg: 'linear-gradient(160deg,#7bb38a,#2f6b45)', ink: '#ffffff' },
    park: { bg: 'linear-gradient(160deg,#bfe3f5,#8ccf9a)', ink: '#1f3d4a' }
  };
  Game.prototype.menu = function () {
    var self = this, p = this.petData(), box = document.createElement('div');
    box.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#fbf7f1;color:#2b2620;text-align:center;padding:20px;box-sizing:border-box';
    var h = document.createElement('div'); h.style.cssText = 'font-size:24px;font-weight:800;margin-bottom:6px'; h.textContent = '帶 ' + (p ? p.name : '') + ' 去哪裡玩？';
    var d = document.createElement('div'); d.style.cssText = 'color:#8a7f72;font-size:14px;margin-bottom:18px;line-height:1.5'; d.textContent = '玩滿 10 分鐘 +50 開心，提早結束按時間比例計算。';
    box.appendChild(h); box.appendChild(d);
    var list = document.createElement('div'); list.style.cssText = 'display:flex;flex-direction:column;gap:10px;width:min(360px,100%)';
    SCENES.forEach(function (sc) {
      var lk = SCENE_LOOK[sc.id] || SCENE_LOOK.grass, c = document.createElement('button');
      c.style.cssText = 'border:0;border-radius:18px;padding:18px 18px;text-align:left;cursor:pointer;background:' + lk.bg + ';color:' + lk.ink + ';font-family:inherit;box-shadow:0 4px 14px rgba(0,0,0,.12)';
      c.innerHTML = '<div style="font-size:19px;font-weight:800">' + sc.name + '</div><div style="font-size:13px;opacity:.85;margin-top:3px">' + sc.desc + '</div>';
      c.addEventListener('click', function () { self.begin(sc.id); });
      list.appendChild(c);
    });
    box.appendChild(list);
    var cancel = document.createElement('button'); cancel.textContent = '返回';
    cancel.style.cssText = 'margin-top:16px;border:0;background:none;color:#8a7f72;font-size:15px;padding:10px;cursor:pointer;font-family:inherit';
    cancel.addEventListener('click', function () { self.close(false); });
    box.appendChild(cancel);
    this.el.appendChild(box); this.menuEl = box;
  };
  Game.prototype.begin = function (sceneId) {
    var self = this; this.sceneId = sceneId;
    this.menuEl.firstChild.textContent = '準備出門中…';
    root.Pet3D.loadThree().then(function () {
      I = root.Pet3D._i(); T = I.T; self.start(sceneId);
    }, function () { self.menuEl.firstChild.textContent = '3D 載入失敗，請連線一次後再試'; });
  };
  Game.prototype.start = function (sceneId) {
    var self = this, p = this.petData(); if (!p) { this.close(false); return; }
    var st = root.Pet3D.stage && root.Pet3D.stage(); if (st) st.setActive(false);
    this.menuEl.remove();
    var cv = document.createElement('div'); cv.style.cssText = 'position:absolute;inset:0'; this.el.appendChild(cv);
    this.ren = new T.WebGLRenderer({ antialias: true }); this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'display:block;width:100%;height:100%'; cv.appendChild(this.ren.domElement);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1.6, 0.1, 200);
    this.world = buildScene(sceneId); this.scene.add(this.world.group);
    this.scene.background = new T.Color(this.world.sky); this.scene.fog = new T.Fog(this.world.sky, this.world.fog[0], this.world.fog[1]);
    this.scene.add(new T.HemisphereLight(0xffffff, 0xb8d89a, 1.15));
    var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(20, 40, 15); this.scene.add(dl);
    var ageF = clamp(0.65 + 0.35 * (root.PetCore.ageDays(p, Date.now()) / 365), 0.65, 1);
    this.pet = I.buildPet(p, ageF);
    this.blob = new T.Mesh(new T.CircleGeometry(1, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.05; this.scene.add(this.blob);
    var U = this.pet.userData; this.blob.scale.set(U.tw * U.scale * 1.8, U.tl * U.scale * 1.7, 1); this.petBlobS = this.blob.scale.clone();
    this.sp = this.opts.sp || 'dog'; this.mammal = this.sp === 'dog' || this.sp === 'cat'; this.spf = SPF[this.sp] || 1;
    this.walkSec = 0; this.inCart = false;
    if (this.opts.stroller && root.PetAvatar) {
      var rig = new T.Group(), cart = root.PetAvatar.stroller(this.opts.model), len = (U.tl * 2 + U.hr) * U.scale, ks = this.mammal ? Math.max(1, len / 1.05) : 1;
      cart.scale.setScalar(ks); rig.add(cart);
      this.seatY = cart.userData.seatY * ks - (this.mammal ? 0.05 : 0);
      this.pet.position.set(0, this.seatY, this.mammal ? 0.05 : 0.1); rig.add(this.pet);
      var o = root.PetUI.state().owner;
      this.owner = root.PetAvatar.build(o && o.look); this.owner.position.set(0, 0, cart.userData.handleZ * ks - 0.35); rig.add(this.owner);
      this.ownA = root.PetAvatar.newAnim(); this.rig = rig; this.cartK = ks; this.inCart = true;
      if (U.tank) { U.tank.visible = false; this.pet.position.y = this.seatY - U.upperBase * U.scale * 0.35; }
      this.petBlob = this.blob.scale.clone();
      this.blob.scale.set(0.8 * ks, 1.3 * ks, 1);
    } else if (this.sp === 'bird' && root.PetAvatar) {
      var rg2 = new T.Group(), o2 = root.PetUI.state().owner;
      this.owner = root.PetAvatar.build(o2 && o2.look); rg2.add(this.owner);
      this.ownA = root.PetAvatar.newAnim(); this.rig = rg2; this.cartK = 0.6; this.scene.add(this.pet);
    } else this.rig = this.pet;
    this.ctl = this.inCart || !this.owner ? this.rig : this.pet;
    this.fly = { alt: 0, idle: 0, perch: false };
    if (this.owner) {
      var bb = new T.Box3().setFromObject(this.owner), oh = bb.max.y - bb.min.y, ow = (bb.max.x - bb.min.x);
      this.shoulder = new T.Vector3(-Math.min(0.26, ow * 0.3), oh * 0.8, 0).add(this.owner.position);
    }
    this.rig.position.set(0, 0, sceneId === 'park' ? 8 : (sceneId === 'forest' ? 0 : 3)); this.scene.add(this.rig);
    if (this.ctl === this.pet) { this.pet.position.set(this.rig.position.x + 0.8, 0, this.rig.position.z + 1.2); }
    this.camPos = new T.Vector3(this.rig.position.x, 4.5, this.rig.position.z + 8.5);
    this.cam.position.copy(this.camPos);
    this.hud(); this.resize(); this.mapInit();
    this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);
    this.state = 'play'; this.last = 0;
    this.onFrame = function (ts) { self.frame(ts); }; this.raf = requestAnimationFrame(this.onFrame);
  };
  Game.prototype.resize = function () {
    if (!this.ren) return; var w = window.innerWidth, h = window.innerHeight;
    this.ren.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? 62 : 50; this.cam.updateProjectionMatrix();
  };
  Game.prototype.hud = function () {
    var self = this, el = this.el, top = document.createElement('div');
    top.style.cssText = 'position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));padding:8px 8px 8px 14px;display:flex;align-items:center;gap:12px;background:rgba(30,26,22,.55);border-radius:18px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)';
    this.timeEl = document.createElement('div'); this.timeEl.style.cssText = 'font-size:15px;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums';
    var bar = document.createElement('div'); bar.style.cssText = 'flex:1;height:8px;background:rgba(255,255,255,.25);border-radius:8px;overflow:hidden';
    this.barEl = document.createElement('i'); this.barEl.style.cssText = 'display:block;height:100%;width:0;background:#ffcf5a;border-radius:8px'; bar.appendChild(this.barEl);
    top.appendChild(this.timeEl); top.appendChild(bar);
    var eb = btn('結束', 'rgba(255,255,255,.18)', function () { self.endEarly(); }); eb.style.margin = '0'; eb.style.padding = '8px 14px'; top.appendChild(eb);
    el.appendChild(top);
    var mb = btn('地圖', 'rgba(30,26,22,.55)', function () { self.mapToggle(); });
    mb.style.cssText += ';position:absolute;right:10px;top:calc(max(10px,env(safe-area-inset-top)) + 64px);margin:0;padding:8px 14px;font-size:14px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)';
    el.appendChild(mb); this.mapBtn = mb;
    var mp = document.createElement('div'); mp.style.cssText = 'position:absolute;right:10px;top:calc(max(10px,env(safe-area-inset-top)) + 108px);width:min(46vw,220px);aspect-ratio:1;border-radius:50%;overflow:hidden;background:rgba(30,26,22,.55);border:2px solid rgba(255,255,255,.7);box-shadow:0 6px 18px rgba(0,0,0,.25);display:none;pointer-events:none';
    var mc = document.createElement('canvas'); mc.width = 440; mc.height = 440; mc.style.cssText = 'display:block;width:100%;height:100%'; mp.appendChild(mc);
    el.appendChild(mp); this.mapEl = mp; this.mapCv = mc;
    if (this.owner && this.opts.stroller && this.opts.go) {
      var go = this.opts.go || ['下推車', '上推車'];
      var gb = btn(go[0], 'rgba(232,131,58,.92)', function () { self.toggleCart(); });
      gb.style.cssText += ';position:absolute;right:18px;bottom:calc(40px + env(safe-area-inset-bottom));margin:0;padding:14px 20px;font-size:16px;border-radius:18px;box-shadow:0 6px 16px rgba(0,0,0,.25)';
      el.appendChild(gb); this.goBtn = gb;
    }
    this.hint = document.createElement('div'); this.hint.style.cssText = 'position:absolute;left:10px;top:calc(max(10px,env(safe-area-inset-top)) + 64px);text-align:center;font-size:13px;background:rgba(30,26,22,.55);padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:calc(100vw - 150px);overflow:hidden;text-overflow:ellipsis';
    this.hint.textContent = ('ontouchstart' in window) ? '左下圓盤移動，推到底快跑，右邊滑動轉視角' : 'WASD 移動，Shift 快跑，拖曳畫面轉視角';
    el.appendChild(this.hint);
    var look = document.createElement('div'); look.style.cssText = 'position:absolute;inset:0;touch-action:none';
    el.insertBefore(look, top);
    var pts = {}, drag = null, pinch = null;
    function pd() { var k = Object.keys(pts); if (k.length < 2) return 0; var p = pts[k[0]], q = pts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
    look.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      look.setPointerCapture(e.pointerId);
      if (Object.keys(pts).length >= 2) { pinch = { d: pd(), z: self.zoomScale }; drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch };
    });
    look.addEventListener('pointermove', function (e) {
      if (pts[e.pointerId]) { pts[e.pointerId].x = e.clientX; pts[e.pointerId].y = e.clientY; }
      if (pinch) { var d = pd(); if (d > 10) self.setZoom(pinch.z * pinch.d / d); return; }
      if (!drag || e.pointerId !== drag.id) return;
      self.yaw = drag.yaw - (e.clientX - drag.x) * 0.008; self.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, 0.2, 1.0);
    });
    function lu(e) {
      delete pts[e.pointerId];
      if (pinch && Object.keys(pts).length < 2) pinch = null;
      if (drag && e.pointerId === drag.id) drag = null;
    }
    look.addEventListener('pointerup', lu); look.addEventListener('pointercancel', lu);
    look.addEventListener('wheel', function (e) { self.setZoom(self.zoomScale * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); }, { passive: false });
    var zbar = document.createElement('div');
    zbar.style.cssText = 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 108px);display:flex;flex-direction:column;gap:6px';
    var zp = btn('＋', 'rgba(30,26,22,.58)', function () { self.setZoom(self.zoomScale * 0.85); });
    zp.style.cssText += ';width:38px;height:38px;padding:0;margin:0;border-radius:12px;font-size:18px';
    zp.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var zm = btn('－', 'rgba(30,26,22,.58)', function () { self.setZoom(self.zoomScale * 1.18); });
    zm.style.cssText += ';width:38px;height:38px;padding:0;margin:0;border-radius:12px;font-size:18px';
    zm.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    zbar.appendChild(zp); zbar.appendChild(zm); el.appendChild(zbar);
    var zone = document.createElement('div'); zone.style.cssText = 'position:absolute;left:0;bottom:0;width:60%;height:55%;touch-action:none';
    var base = document.createElement('div'); base.style.cssText = 'position:absolute;left:28px;bottom:calc(34px + env(safe-area-inset-bottom));width:140px;height:140px;border-radius:50%;background:rgba(255,255,255,.18);border:2px solid rgba(255,255,255,.5);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)';
    var thumb = document.createElement('div'); thumb.style.cssText = 'position:absolute;left:40px;top:40px;width:60px;height:60px;border-radius:50%;background:rgba(255,255,255,.75)';
    base.appendChild(thumb); zone.appendChild(base); el.appendChild(zone);
    var act = false, pid = null;
    function move(e) {
      var rc = base.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.sqrt(dx * dx + dy * dy), mx = 70;
      var k = d > mx ? mx / d : 1; dx *= k; dy *= k;
      thumb.style.left = (40 + dx) + 'px'; thumb.style.top = (40 + dy) + 'px';
      self.jx = dx / mx; self.jy = dy / mx; thumb.style.background = Math.sqrt(self.jx * self.jx + self.jy * self.jy) > 0.72 ? 'rgba(255,213,74,.95)' : 'rgba(255,255,255,.75)';
    }
    zone.addEventListener('pointerdown', function (e) { act = true; pid = e.pointerId; zone.setPointerCapture(pid); move(e); e.preventDefault(); });
    zone.addEventListener('pointermove', function (e) { if (act && e.pointerId === pid) move(e); });
    function up(e) { if (e.pointerId !== pid) return; act = false; self.jx = 0; self.jy = 0; thumb.style.left = '40px'; thumb.style.top = '40px'; thumb.style.background = 'rgba(255,255,255,.75)'; }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
  };
  Game.prototype.frame = function (ts) {
    if (this.state !== 'play') return;
    var dt = this.last ? Math.min(0.1, (ts - this.last) / 1000) : 0.016; this.last = ts;
    this.step(dt); this.ren.render(this.scene, this.cam);
    if (this.state === 'play') this.raf = requestAnimationFrame(this.onFrame);
  };
  Game.prototype.step = function (dt) {
    this.tt += dt; this.sec += dt;
    var k = this.keys, jx = this.jx, jy = this.jy;
    var kx = (k.arrowright || k.d ? 1 : 0) - (k.arrowleft || k.a ? 1 : 0), kz = (k.arrowdown || k.s ? 1 : 0) - (k.arrowup || k.w ? 1 : 0);
    if (kx || kz) { var kl = Math.sqrt(kx * kx + kz * kz); jx = kx / kl * (k.shift ? 1 : 0.6); jy = kz / kl * (k.shift ? 1 : 0.6); }
    if (k.q) this.yaw += dt * 1.8; if (k.e) this.yaw -= dt * 1.8;
    var mag = Math.min(1, Math.sqrt(jx * jx + jy * jy)), act = 'idle', g = this.ctl, riding = this.owner && this.inCart;
    if (mag > 0.1) {
      act = mag > 0.72 ? 'run' : 'walk';
      var cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
      var sp = act === 'run' ? RUN : WALK * (0.5 + mag * 0.7), nx = (jx * cy + jy * sy) / mag, nz = (-jx * sy + jy * cy) / mag;
      if (riding) sp *= act === 'run' ? 0.75 : 1; else sp *= this.sp === 'bird' ? 1.15 : this.spf;
      g.position.x += nx * sp * dt; g.position.z += nz * sp * dt;
      var want = Math.atan2(nx, nz), diff = want - g.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      g.rotation.y += diff * Math.min(1, dt * 10);
    }
    var i, pr = riding ? 0.7 * this.cartK : 0.5 * this.pet.userData.scale + 0.2, F = this.fly, bird = this.sp === 'bird' && !riding;
    if (bird) {
      if (mag > 0.1) { F.idle = 0; F.perch = false; }
      else F.idle += dt;
      if (F.perch || (F.idle > 0.6 && this.owner)) {
        var sw = this.owner.localToWorld(this.shoulder.clone().sub(this.owner.position));
        var hx = sw.x - g.position.x, hz = sw.z - g.position.z, hd = Math.sqrt(hx * hx + hz * hz), ha = sw.y - F.alt;
        if (F.perch || (hd < 0.12 && Math.abs(ha) < 0.12)) { F.perch = true; g.position.x = sw.x; g.position.z = sw.z; F.alt = sw.y; g.rotation.y = this.rig.rotation.y; }
        else {
          var fs = Math.min(1, dt * 4);
          g.position.x += hx * fs; g.position.z += hz * fs; F.alt += ha * fs; if (hd > 0.05) g.rotation.y = Math.atan2(hx, hz);
        }
      } else if (!F.perch) {
        var ta = mag > 0.1 ? 1.9 : 0;
        F.alt += (ta - F.alt) * Math.min(1, dt * 2.5);
      }
      g.position.y = F.alt;
    }
    if (!F.perch) this.collide(g, pr);
    var landing = bird && this.owner && (F.perch || F.idle > 0.6);
    if (this.owner && !this.inCart && !landing) {
      var rg = this.rig, py = g.rotation.y, sk = 1.7 * this.cartK, bk = 1.3 * this.cartK;
      var gx = g.position.x - Math.sin(py) * bk - Math.cos(py) * sk, gz = g.position.z - Math.cos(py) * bk + Math.sin(py) * sk;
      var fx = gx - rg.position.x, fz = gz - rg.position.z, fd = Math.sqrt(fx * fx + fz * fz), ract = 'idle';
      if (fd > 0.25) {
        var rs = Math.min(fd, Math.max(WALK, fd) * dt * 1.6);
        rg.position.x += fx / fd * rs; rg.position.z += fz / fd * rs; ract = this.opts.stroller ? 'push' : 'walk';
        var rw = Math.atan2(fx, fz), rdf = rw - rg.rotation.y;
        while (rdf > Math.PI) rdf -= Math.PI * 2; while (rdf < -Math.PI) rdf += Math.PI * 2;
        rg.rotation.y += rdf * Math.min(1, dt * 6);
      }
      this.collide(rg, 0.7 * this.cartK);
      root.PetAvatar.animate(this.owner, this.ownA, dt, ract);
      this.walkSec += dt;
    }
    if (riding) {
      if (this.mammal) {
        animatePet(this.pet, this.ps, dt, 'idle');
        var PU = this.pet.userData;
        for (i = 0; i < 4; i++) PU.legs[i].rotation.x = i < 2 ? -1.2 : 1.2;
        PU.upper.position.y = PU.upperBase - PU.leg * 0.7;
      } else animatePet(this.pet, this.ps, dt, 'idle');
      this.pet.userData.head.rotation.y = Math.sin(this.tt * 0.8) * 0.5;
      root.PetAvatar.animate(this.owner, this.ownA, dt, act === 'idle' ? 'idle' : 'push');
    } else {
      var flying = bird && F.alt > 0.15 && !F.perch;
      animatePet(this.pet, this.ps, dt, flying ? 'idle' : act);
      if (bird) {
        var WU = this.pet.userData;
        if (WU.wings) for (i = 0; i < WU.wings.length; i++) { var sd = i ? 1 : -1; WU.wings[i].rotation.z = flying ? sd * (0.9 + Math.sin(this.tt * 28) * 0.8) : sd * 0.05; }
        if (flying) { for (i = 0; i < 2; i++) WU.legs[i].rotation.x = 0.9; WU.upper.rotation.x = 0.35; }
      }
      if (!this.owner) this.walkSec += dt;
    }
    if (landing) { root.PetAvatar.animate(this.owner, this.ownA, dt, 'idle'); this.walkSec += dt; }
    this.blob.position.x = g.position.x; this.blob.position.z = g.position.z;
    if (bird) { var bs = Math.max(0.35, 1 - F.alt * 0.3); this.blob.scale.set(this.petBlobS.x * bs, this.petBlobS.y * bs, 1); this.blob.visible = !F.perch; }
    this.world.update(this.tt, dt);
    var a = 1 - Math.exp(-dt * 4.5), dist = this.camDist(g, 8.5 * this.zoomScale), ph = this.pitch;
    var tx = g.position.x + Math.sin(this.yaw) * Math.cos(ph) * dist, tz = g.position.z + Math.cos(this.yaw) * Math.cos(ph) * dist, ty = 0.8 + Math.sin(ph) * dist;
    this.camPos.x += (tx - this.camPos.x) * a; this.camPos.z += (tz - this.camPos.z) * a; this.camPos.y += (ty - this.camPos.y) * a;
    this.cam.position.copy(this.camPos); this.cam.lookAt(g.position.x, 0.8 + (this.fly ? this.fly.alt * 0.5 : 0), g.position.z);
    this.timeEl.textContent = fmt(this.sec) + ' / 10:00 ・ +' + Math.floor(50 * Math.min(this.sec, 600) / 600) + ' 開心';
    this.barEl.style.width = (Math.min(this.sec, 600) / 6) + '%';
    if (this.sec > 6 && this.hint) { this.hint.remove(); this.hint = null; }
    if (this.mapOn) { this.mapT = (this.mapT || 0) + dt; if (this.mapT > 0.08) { this.mapT = 0; this.mapDraw(); } }
    if (this.sec >= 600) this.finish();
  };
  Game.prototype.collide = function (g, pr) {
    var ob = this.world.obstacles, i;
    for (i = 0; i < ob.length; i++) {
      var dx = g.position.x - ob[i].x, dz = g.position.z - ob[i].z, d = Math.sqrt(dx * dx + dz * dz), mr = ob[i].r + pr;
      if (d < mr && d > 0.0001) { g.position.x = ob[i].x + dx / d * mr; g.position.z = ob[i].z + dz / d * mr; }
    }
    var dd = Math.sqrt(g.position.x * g.position.x + g.position.z * g.position.z);
    if (dd > LIMIT) { g.position.x *= LIMIT / dd; g.position.z *= LIMIT / dd; }
  };
  Game.prototype.camDist = function (g, dist) {
    var ob = this.world.obstacles, ux = Math.sin(this.yaw), uz = Math.cos(this.yaw), best = dist, i;
    var hk = Math.cos(this.pitch);
    for (i = 0; i < ob.length; i++) {
      if (!ob[i].tall) continue;
      var dx = ob[i].x - g.position.x, dz = ob[i].z - g.position.z, t = dx * ux + dz * uz;
      if (t < 0.5 || t > dist * hk + 1.5) continue;
      var px = dx - ux * t, pz = dz - uz * t, off = Math.sqrt(px * px + pz * pz);
      if (off < ob[i].r + 0.9) best = Math.min(best, Math.max(2.6, (t - ob[i].r - 0.6) / hk));
    }
    this.camD = this.camD == null ? best : this.camD + (best - this.camD) * (best < this.camD ? 0.35 : 0.05);
    return this.camD;
  };
  Game.prototype.toggleCart = function () {
    if (!this.owner || !this.goBtn) return;
    var go = this.opts.go || ['下推車', '上推車'], rg = this.rig, pet = this.pet;
    if (this.inCart) {
      rg.remove(pet); this.scene.add(pet);
      var fy = rg.rotation.y, dx = Math.sin(fy), dz = Math.cos(fy), d0 = 1.6 * this.cartK;
      pet.position.set(rg.position.x + dx * d0, 0, rg.position.z + dz * d0); pet.rotation.set(0, fy, 0);
      this.inCart = false; this.ctl = pet; this.goBtn.textContent = go[1]; this.fly = { alt: 0, idle: 0, perch: false };
      if (this.petBlob) this.blob.scale.copy(this.petBlob);
      this.collide(pet, 0.5 * pet.userData.scale + 0.2);
    } else {
      var ex = pet.position.x - rg.position.x, ez = pet.position.z - rg.position.z;
      if (ex * ex + ez * ez > Math.pow(4 * this.cartK, 2)) { rg.position.x = pet.position.x - Math.sin(pet.rotation.y) * 2 * this.cartK; rg.position.z = pet.position.z - Math.cos(pet.rotation.y) * 2 * this.cartK; rg.rotation.y = pet.rotation.y; }
      this.scene.remove(pet); rg.add(pet); pet.position.set(0, this.seatY, this.mammal ? 0.05 : 0.1); pet.rotation.set(0, 0, 0); this.fly = { alt: 0, idle: 0, perch: false };
      var WU2 = pet.userData; if (WU2.wings) WU2.wings.forEach(function (w, j) { w.rotation.z = (j ? 1 : -1) * 0.05; }); WU2.upper.rotation.x = 0;
      this.inCart = true; this.ctl = rg; this.goBtn.textContent = go[0];
      this.blob.scale.set(0.8 * this.cartK, 1.3 * this.cartK, 1);
    }
  };
  var MAPC = { tree: null, rock: '#9a9aa0', log: '#7a5230', pond: '#5fb8f0', bench: '#a8703a', lamp: '#3a3a42', bed: '#7a5230' };
  Game.prototype.mapInit = function () {
    var cv = document.createElement('canvas'), N = 440, x = cv.getContext('2d'), k = N / (2 * MAPR), w = this.world;
    cv.width = N; cv.height = N; this.mapK = k; this.mapBase = cv;
    function P(v) { return N / 2 + v * k; }
    x.fillStyle = w.ground; x.beginPath(); x.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2); x.fill();
    if (w.id === 'park') {
      x.strokeStyle = '#ecdcb8'; x.lineWidth = 3 * k;
      x.beginPath(); x.arc(N / 2, N / 2, 10 * k, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(N / 2, N / 2, 33.5 * k, 0, Math.PI * 2); x.stroke();
      x.fillStyle = '#ecdcb8'; x.fillRect(P(-1.5), P(-53), 3 * k, 106 * k); x.fillRect(P(-53), P(-1.5), 106 * k, 3 * k);
    }
    w.obstacles.forEach(function (o) {
      x.fillStyle = MAPC[o.kind] || o.c || '#3f8a45';
      if (o.kind === 'tree') x.fillStyle = o.c || '#3f8a45';
      x.beginPath(); x.arc(P(o.x), P(o.z), Math.max(2.5, o.r * k), 0, Math.PI * 2); x.fill();
    });
    x.strokeStyle = 'rgba(60,110,50,.9)'; x.lineWidth = 3 * k; x.beginPath(); x.arc(N / 2, N / 2, (MAPR - 1.5) * k, 0, Math.PI * 2); x.stroke();
  };
  Game.prototype.mapToggle = function () {
    this.mapOn = !this.mapOn; this.mapEl.style.display = this.mapOn ? 'block' : 'none';
    this.mapBtn.textContent = this.mapOn ? '收起地圖' : '地圖';
    if (this.mapOn) this.mapDraw();
  };
  Game.prototype.mapDraw = function () {
    var cv = this.mapCv, x = cv.getContext('2d'), N = cv.width, k = this.mapK;
    x.clearRect(0, 0, N, N); x.drawImage(this.mapBase, 0, 0);
    function arrow(o, col, sz) {
      x.save(); x.translate(N / 2 + o.position.x * k, N / 2 + o.position.z * k); x.rotate(-o.rotation.y);
      x.fillStyle = col; x.strokeStyle = '#fff'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(0, sz); x.lineTo(sz * 0.7, -sz * 0.7); x.lineTo(0, -sz * 0.3); x.lineTo(-sz * 0.7, -sz * 0.7); x.closePath(); x.fill(); x.stroke(); x.restore();
    }
    if (this.owner && !this.inCart) arrow(this.rig, '#e8833a', 11);
    arrow(this.ctl, '#ff4d6d', 15);
    var cx = N / 2 + this.camPos.x * k, cz = N / 2 + this.camPos.z * k;
    x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.arc(cx, cz, 4, 0, Math.PI * 2); x.fill();
  };
  Game.prototype.endEarly = function () {
    var self = this, pts = Math.floor(50 * Math.min(this.sec, 600) / 600);
    var text = '已經玩了 ' + fmt(this.sec) + '，現在結束可得 ' + pts + ' 點開心。';
    if (root.PetAsk) root.PetAsk('要回家了嗎？', text, '回家').then(function (ok) { if (ok) self.finish(); });
    else if (confirm(text)) this.finish();
  };
  Game.prototype.finish = function () {
    if (this.state !== 'play') return;
    this.state = 'done'; if (this.raf) cancelAnimationFrame(this.raf);
    var S = root.PetUI.state(), sec = Math.floor(this.sec), msg = '時間太短，沒有獲得開心。';
    if (sec >= 1) {
      root.PetCore.tick(S, Date.now());
      var r = root.PetCore.playFinish(S, this.petId, sec, Date.now(), this.owner ? this.walkSec : null); msg = r.msg; root.PetStore.save(S);
    }
    var box = document.createElement('div');
    box.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(20,16,12,.5);padding:20px';
    var card = document.createElement('div'); card.style.cssText = 'background:#fff;color:#2b2620;border-radius:22px;padding:24px 22px;width:min(340px,100%);text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.3)';
    var h = document.createElement('div'); h.style.cssText = 'font-size:22px;font-weight:800;margin-bottom:4px'; h.textContent = '散步結束';
    var tm = document.createElement('div'); tm.style.cssText = 'font-size:34px;font-weight:800;color:#e8833a;margin:8px 0;font-variant-numeric:tabular-nums'; tm.textContent = fmt(sec);
    var d = document.createElement('div'); d.style.cssText = 'font-size:15px;color:#6f655a;margin-bottom:18px;line-height:1.5'; d.textContent = msg;
    card.appendChild(h); card.appendChild(tm); card.appendChild(d); var self = this;
    var bk = btn('回家', '#e8833a', function () { self.close(true); }); bk.style.cssText += ';width:100%;margin:0'; card.appendChild(bk);
    box.appendChild(card);
    this.el.appendChild(box);
  };
  Game.prototype.close = function (reopen) {
    if (this.raf) cancelAnimationFrame(this.raf); this.state = 'closed';
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow || ''; current = null;
    if (root.PetUI && root.PetUI.open) root.PetUI.open();
  };

  var current = null;
  function startGame(petId, opts) {
    if (current) return; current = new Game(petId, opts); current.ui();
  }
  root.PetPlay = { start: startGame, SCENES: SCENES, _Game: Game, _animatePet: animatePet };
  })(typeof window !== 'undefined' ? window : globalThis);
