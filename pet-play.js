/* pet-play.js  戶外玩樂場景與虛擬搖桿 */
(function (root) {
  'use strict';
  var T = null, I = null;
  var SCENES = [
    { id: 'grass', name: '大草原', desc: '遼闊草地、風車牧場、野餐區、蓮花池與賞景涼亭' },
    { id: 'forest', name: '樹林', desc: '廣闊樹林、森林木屋、營火露營區、溪流木橋與螢火蟲' },
    { id: 'park', name: '公園', desc: '大型公園、噴水池、寵物敏捷場、咖啡涼亭、遊樂區與花圃' }
  ];
  var WALK = 2.4, RUN = 6.2, MAPR = 96, LIMIT = 91.5;
  var SPF = { dog: 1, cat: 1, bird: 0.7, turtle: 0.45, gecko: 0.8, iguana: 0.78, frog: 0.6, hedgehog: 0.65, ferret: 0.85, rodent: 0.65 };
  var BIRDS_HIDE_KEY = 'ntuvm_hide_npc_birds';
  function getSavedBirdsHidden() {
    try { return !!(root.localStorage && root.localStorage.getItem(BIRDS_HIDE_KEY) === '1'); } catch (_) { return false; }
  }
  function saveBirdsHidden(hidden) {
    try { if (root.localStorage) root.localStorage.setItem(BIRDS_HIDE_KEY, hidden ? '1' : '0'); } catch (_) {}
  }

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
    var g = new T.Group(), obs = [], upd = [], landmarks = [], benches = [], allDucks = [];
    var ducksGroup = new T.Group(); g.add(ducksGroup);
    var cfg = {
      grass: { sky: '#a5defa', ground: '#8fd36b', fog: [68, 185], tufts: 3200, greens: ['#7bc65a', '#8fd36b', '#6fb850', '#9ddc78'] },
      forest: { sky: '#bfe0c9', ground: '#5f9c4f', fog: [26, 98], tufts: 1800, greens: ['#4f8a45', '#5f9c4f', '#3f7a3c', '#6aa858'] },
      park: { sky: '#a9e0ff', ground: '#a5df7a', fog: [68, 190], tufts: 1400, greens: ['#94d46c', '#a5df7a', '#86c860', '#b2e888'] }
    }[id];
    var ground = new T.Mesh(new T.CircleGeometry(220, 72), I.toon(cfg.ground)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);

    var tufts = [], i;
    for (i = 0; i < cfg.tufts; i++) { var p = ringPos(r, 0, MAPR); tufts.push({ x: p.x, z: p.z, y: 0.2, sx: 0.8 + r() * 0.8, sy: 0.7 + r() * 0.9, sz: 0.8 + r() * 0.8, ry: r() * 6, c: pick(r, cfg.greens) }); }
    g.add(inst(new T.ConeGeometry(0.1, 0.5, 4), I.toon('#ffffff'), tufts));

    function trees(list, trunkC, leafCs, sc) {
      var tr = [], c1 = [], c2 = [];
      list.forEach(function (p) {
        var s = (0.8 + r() * 0.75) * sc, lc = pick(r, leafCs);
        tr.push({ x: p.x, z: p.z, y: 0.8 * s, s: s, c: trunkC });
        c1.push({ x: p.x, z: p.z, y: 2.3 * s, s: s, c: lc });
        c2.push({ x: p.x, z: p.z, y: 3.5 * s, s: s * 0.9, c: lc });
        obs.push({ x: p.x, z: p.z, r: 0.55 * s + 0.3, kind: 'tree', tall: true, c: lc });
      });
      g.add(inst(new T.CylinderGeometry(0.18, 0.25, 1.6, 6), I.toon('#ffffff'), tr));
      g.add(inst(new T.ConeGeometry(1.25, 2.4, 7), I.toon('#ffffff'), c1));
      g.add(inst(new T.ConeGeometry(0.95, 1.9, 7), I.toon('#ffffff'), c2));
    }
    function rocks(n, minR, avoidExtra) {
      var rk = [], av = avoidExtra ? obs.concat(avoidExtra) : obs;
      for (var k = 0; k < n; k++) { var p = ringPos(r, minR, LIMIT - 3, av); var s = 0.5 + r() * 1.0; rk.push({ x: p.x, z: p.z, y: s * 0.4, sx: s * 1.2, sy: s * 0.8, sz: s, ry: r() * 6, c: pick(r, ['#9a9aa0', '#8a8a90', '#aaaab0']) }); obs.push({ x: p.x, z: p.z, r: s * 1.0 + 0.2, kind: 'rock' }); }
      g.add(inst(new T.DodecahedronGeometry(1, 0), I.toon('#ffffff'), rk));
    }
    function flowers(n, minR, maxR) {
      var fl = [], cs = ['#ff7aa2', '#ffd54a', '#ffffff', '#b58cff', '#ff9f43', '#ff6b6b'];
      for (var k = 0; k < n; k++) { var p = ringPos(r, minR, maxR); fl.push({ x: p.x, z: p.z, y: 0.28, s: 1, c: pick(r, cs) }); }
      g.add(inst(new T.SphereGeometry(0.12, 8, 6), I.toon('#ffffff'), fl));
      var st = fl.map(function (f) { return { x: f.x, z: f.z, y: 0.13, sx: 0.4, sy: 1, sz: 0.4, c: '#4f9a3c' }; });
      g.add(inst(new T.CylinderGeometry(0.03, 0.03, 0.26, 4), I.toon('#ffffff'), st));
    }
    function addBench(bx, bz, ry) {
      var bn = new T.Group(); bn.position.set(bx, 0, bz); bn.rotation.y = ry;
      bn.add(I.mesh(new T.BoxGeometry(2.0, 0.12, 0.62), '#a8703a', 0, 0.55, 0, 1, 1, 1, 0.04));
      bn.add(I.mesh(new T.BoxGeometry(2.0, 0.6, 0.1), '#a8703a', 0, 0.9, -0.28, 1, 1, 1, 0.04));
      bn.add(I.mesh(new T.BoxGeometry(0.1, 0.55, 0.5), '#6b4a2b', -0.85, 0.27, 0));
      bn.add(I.mesh(new T.BoxGeometry(0.1, 0.55, 0.5), '#6b4a2b', 0.85, 0.27, 0));
      g.add(bn); obs.push({ x: bx, z: bz, r: 1.1, kind: 'bench' });
      benches.push({
        id: 'bench-' + benches.length,
        x: bx, z: bz, ry: ry,
        seatX: bx + Math.sin(ry) * 0.08,
        seatZ: bz + Math.cos(ry) * 0.08,
        seatY: 0.55,
        frontX: bx + Math.sin(ry) * 1.45,
        frontZ: bz + Math.cos(ry) * 1.45
      });
      return bn;
    }
    function addGazebo(gx, gz, roofC) {
      var gzG = new T.Group(); gzG.position.set(gx, 0, gz);
      gzG.add(I.mesh(new T.CylinderGeometry(3.5, 3.7, 0.34, 8), '#d9c8b0', 0, 0.17, 0, 1, 1, 1, 0.02));
      for (var pi = 0; pi < 6; pi++) {
        var pa = pi / 6 * Math.PI * 2;
        gzG.add(I.mesh(new T.CylinderGeometry(0.12, 0.14, 3.1, 8), '#8a5a32', Math.cos(pa) * 2.95, 1.85, Math.sin(pa) * 2.95));
      }
      gzG.add(I.mesh(new T.ConeGeometry(4.2, 2.0, 8), roofC || '#c05a3c', 0, 4.35, 0, 1, 1, 1, 0.02));
      gzG.add(I.mesh(new T.SphereGeometry(0.24, 10, 8), '#f6c343', 0, 5.45, 0));
      gzG.add(I.mesh(new T.CylinderGeometry(0.85, 0.85, 0.72, 12), '#a8703a', 0, 0.68, 0));
      g.add(gzG);
      obs.push({ x: gx, z: gz, r: 3.7, kind: 'gazebo', tall: true });
      landmarks.push({ kind: 'gazebo', x: gx, z: gz });
      return gzG;
    }
    function addPicnic(px, pz, ry, umbC) {
      var pg = new T.Group(); pg.position.set(px, 0, pz); pg.rotation.y = ry;
      var blanket = new T.Mesh(new T.PlaneGeometry(3.4, 2.8), I.toon('#f7efe2')); blanket.rotation.x = -Math.PI / 2; blanket.position.set(-2.3, 0.03, 0); pg.add(blanket);
      var stripe = new T.Mesh(new T.PlaneGeometry(3.2, 0.45), I.toon('#e25c5c')); stripe.rotation.x = -Math.PI / 2; stripe.position.set(-2.3, 0.035, -0.65); pg.add(stripe);
      var stripe2 = new T.Mesh(new T.PlaneGeometry(3.2, 0.45), I.toon('#e25c5c')); stripe2.rotation.x = -Math.PI / 2; stripe2.position.set(-2.3, 0.035, 0.65); pg.add(stripe2);
      // Picnic basket
      pg.add(I.mesh(new T.BoxGeometry(0.65, 0.4, 0.45), '#c99352', -2.3, 0.22, -0.35, 1, 1, 1, 0.04));
      pg.add(I.mesh(new T.TorusGeometry(0.22, 0.035, 6, 12, Math.PI), '#8a5a32', -2.3, 0.42, -0.35));
      // Wooden table + benches
      pg.add(I.mesh(new T.BoxGeometry(2.1, 0.12, 1.05), '#b57a42', 1.2, 0.88, 0, 1, 1, 1, 0.03));
      pg.add(I.mesh(new T.BoxGeometry(0.14, 0.86, 0.9), '#7a4e26', 0.45, 0.43, 0));
      pg.add(I.mesh(new T.BoxGeometry(0.14, 0.86, 0.9), '#7a4e26', 1.95, 0.43, 0));
      pg.add(I.mesh(new T.BoxGeometry(2.0, 0.1, 0.36), '#a8703a', 1.2, 0.48, -0.82));
      pg.add(I.mesh(new T.BoxGeometry(2.0, 0.1, 0.36), '#a8703a', 1.2, 0.48, 0.82));
      // Sun umbrella
      pg.add(I.mesh(new T.CylinderGeometry(0.055, 0.065, 2.7, 8), '#e6e0d6', 1.2, 1.35, 0));
      pg.add(I.mesh(new T.ConeGeometry(1.75, 0.72, 10), umbC || '#e8684a', 1.2, 2.75, 0, 1, 1, 1, 0.02));
      g.add(pg);
      obs.push({ x: px + Math.cos(ry) * 1.2, z: pz - Math.sin(ry) * 1.2, r: 1.5, kind: 'picnic', tall: true });
      landmarks.push({ kind: 'picnic', x: px, z: pz });
    }
    function addSignpost(sx, sz, ry) {
      var sg = new T.Group(); sg.position.set(sx, 0, sz); sg.rotation.y = ry || 0;
      sg.add(I.mesh(new T.CylinderGeometry(0.08, 0.1, 2.2, 8), '#7a4e26', 0, 1.1, 0));
      var b1 = I.mesh(new T.BoxGeometry(1.05, 0.24, 0.08), '#d4a15e', 0.35, 1.85, 0.06, 1, 1, 1, 0.04); b1.rotation.y = 0.18; sg.add(b1);
      var b2 = I.mesh(new T.BoxGeometry(0.95, 0.24, 0.08), '#c99352', -0.32, 1.5, -0.06, 1, 1, 1, 0.04); b2.rotation.y = -0.22; sg.add(b2);
      g.add(sg); obs.push({ x: sx, z: sz, r: 0.45, kind: 'sign' });
      landmarks.push({ kind: 'signpost', x: sx, z: sz });
    }
    function addPond(px, pz, rad, opts) {
      opts = opts || {};
      var water = new T.Mesh(new T.CircleGeometry(rad, 36), I.toon(opts.waterCol || '#5fb8f0'));
      water.rotation.x = -Math.PI / 2; water.position.set(px, 0.03, pz); g.add(water);
      var rim = new T.Mesh(new T.RingGeometry(rad, rad + 0.65, 36), I.toon(opts.rimCol || '#9a9aa0'));
      rim.rotation.x = -Math.PI / 2; rim.position.set(px, 0.036, pz); g.add(rim);
      obs.push({ x: px, z: pz, r: rad + 0.55, kind: 'pond' });
      landmarks.push({ kind: 'pond', x: px, z: pz });
      upd.push(function (t) { if (water.material && water.material.color && water.material.color.setHSL) water.material.color.setHSL(0.56, 0.78, 0.62 + Math.sin(t * 1.4 + px) * 0.025); });
      if (opts.lilies) {
        for (var li = 0; li < opts.lilies; li++) {
          var la = li / opts.lilies * Math.PI * 2 + 0.4, ld = rad * (0.45 + (li % 3) * 0.16);
          var lp = new T.Mesh(new T.CircleGeometry(0.45 + (li % 2) * 0.18, 12), I.toon('#4da858'));
          lp.rotation.x = -Math.PI / 2; lp.position.set(px + Math.cos(la) * ld, 0.045, pz + Math.sin(la) * ld); g.add(lp);
          if (li % 2 === 0) g.add(I.mesh(new T.SphereGeometry(0.14, 8, 6), '#ff9ec2', px + Math.cos(la) * ld, 0.11, pz + Math.sin(la) * ld));
        }
      }
      if (opts.ducks) {
        var ducks = [];
        for (var di = 0; di < opts.ducks; di++) {
          var dk = new T.Group(), dc = di === 0 ? '#ffd84d' : '#ffffff';
          dk.add(I.mesh(new T.SphereGeometry(0.24, 10, 8), dc, 0, 0.15, 0, 1.15, 0.8, 1.35));
          dk.add(I.mesh(new T.SphereGeometry(0.16, 10, 8), dc, 0, 0.36, 0.18));
          dk.add(I.mesh(new T.ConeGeometry(0.06, 0.16, 6), '#f39c12', 0, 0.34, 0.35).rotateX(Math.PI / 2));
          ducksGroup.add(dk);
          var duckEntry = { g: dk, r: rad * (0.35 + (di % 3) * 0.15), sp: 0.25 + di * 0.08, ph: di * 2.1 };
          ducks.push(duckEntry);
          allDucks.push(duckEntry);
        }
        upd.push(function (t) {
          if (!ducksGroup.visible) return;
          ducks.forEach(function (d) {
            var a = t * d.sp + d.ph;
            d.g.position.set(px + Math.cos(a) * d.r, 0.03 + Math.sin(t * 3 + d.ph) * 0.025, pz + Math.sin(a) * d.r);
            d.g.rotation.y = -a;
          });
        });
      }
      if (opts.bridge) {
        var br = new T.Group(), ba = opts.bridgeAng || 0;
        br.position.set(px + Math.cos(ba) * (rad + 0.4), 0, pz + Math.sin(ba) * (rad + 0.4));
        br.rotation.y = -ba + Math.PI / 2;
        for (var bi = -2; bi <= 2; bi++) {
          var by = 0.22 + (1 - Math.abs(bi) / 3) * 0.42;
          br.add(I.mesh(new T.BoxGeometry(1.7, 0.12, 0.72), '#b87d44', 0, by, bi * 0.78, 1, 1, 1, 0.03));
        }
        [-0.82, 0.82].forEach(function (rx) {
          br.add(I.mesh(new T.BoxGeometry(0.1, 0.9, 0.1), '#7a4e26', rx, 0.75, -1.5));
          br.add(I.mesh(new T.BoxGeometry(0.1, 0.9, 0.1), '#7a4e26', rx, 0.75, 1.5));
          br.add(I.mesh(new T.BoxGeometry(0.09, 0.1, 3.2), '#8a5a32', rx, 1.15, 0));
        });
        g.add(br);
        obs.push({ x: br.position.x, z: br.position.z, r: 1.8, kind: 'bridge' });
        landmarks.push({ kind: 'bridge', x: br.position.x, z: br.position.z });
      }
    }

    if (id === 'grass') {
      // 1. Large Wooden Windmill with rotating blades
      var wm = new T.Group(); wm.position.set(-36, 0, -34); wm.rotation.y = 0.55;
      wm.add(I.mesh(new T.CylinderGeometry(2.1, 3.2, 8.2, 8), '#e8dcc8', 0, 4.1, 0, 1, 1, 1, 0.02));
      wm.add(I.mesh(new T.CylinderGeometry(2.4, 2.4, 0.35, 8), '#8a5a32', 0, 5.2, 0));
      wm.add(I.mesh(new T.ConeGeometry(2.8, 2.8, 8), '#b84a39', 0, 9.5, 0, 1, 1, 1, 0.02));
      wm.add(I.mesh(new T.BoxGeometry(1.2, 2.0, 0.25), '#6b4226', 0, 1.0, 3.05));
      var hub = new T.Group(); hub.position.set(0, 7.2, 2.45);
      hub.add(I.mesh(new T.CylinderGeometry(0.35, 0.35, 0.6, 10), '#5a3a22', 0, 0, 0).rotateX(Math.PI / 2));
      for (i = 0; i < 4; i++) {
        var arm = new T.Group(); arm.rotation.z = i * Math.PI / 2;
        arm.add(I.mesh(new T.BoxGeometry(0.18, 4.2, 0.12), '#7a4e26', 0, 2.1, 0.08));
        arm.add(I.mesh(new T.BoxGeometry(0.95, 3.3, 0.06), '#f8f2e4', 0.45, 2.45, 0.12));
        hub.add(arm);
      }
      wm.add(hub); g.add(wm);
      obs.push({ x: -36, z: -34, r: 3.8, kind: 'windmill', tall: true });
      landmarks.push({ kind: 'windmill', x: -36, z: -34 });
      upd.push(function (t) { hub.rotation.z = -t * 0.55; });

      // 2. Pasture fence enclosure, red barn shed & golden hay bales
      var barn = new T.Group(); barn.position.set(-58, 0, 20); barn.rotation.y = 0.65;
      barn.add(I.mesh(new T.BoxGeometry(6.2, 3.8, 5.0), '#c84b3b', 0, 1.9, 0, 1, 1, 1, 0.02));
      barn.add(I.mesh(new T.ConeGeometry(4.8, 2.6, 4), '#7a3428', 0, 5.1, 0, 1, 1, 1, 0.02).rotateY(Math.PI / 4));
      barn.add(I.mesh(new T.BoxGeometry(2.0, 2.4, 0.16), '#f5efe6', 0, 1.2, 2.52));
      barn.add(I.mesh(new T.BoxGeometry(1.7, 2.1, 0.2), '#a83c2e', 0, 1.2, 2.54));
      g.add(barn); obs.push({ x: -58, z: 20, r: 4.3, kind: 'cabin', tall: true });
      landmarks.push({ kind: 'barn', x: -58, z: 20 });

      var fencePosts = [];
      for (i = 0; i < 14; i++) {
        var fx = -48 + i * 2.4, fz = 32;
        fencePosts.push({ x: fx, z: fz, y: 0.65, sx: 0.18, sy: 1.3, sz: 0.18, c: '#a8703a' });
        if (i % 3 === 0) obs.push({ x: fx, z: fz, r: 0.8, kind: 'fence' });
      }
      g.add(inst(new T.BoxGeometry(1, 1, 1), I.toon('#ffffff'), fencePosts));
      g.add(I.mesh(new T.BoxGeometry(31.5, 0.14, 0.1), '#b88248', -32.4, 0.95, 32));
      g.add(I.mesh(new T.BoxGeometry(31.5, 0.14, 0.1), '#b88248', -32.4, 0.5, 32));
      var hayGeo = new T.CylinderGeometry(0.85, 0.85, 1.4, 14); hayGeo.rotateZ(Math.PI / 2);
      var hays = [[-44, 24, 0.3], [-41.5, 25.5, 0.8], [-39, 23, 0.1], [-46, 19, 1.2], [-34, 26, 0.5], [-43, 24.5, 0.6]];
      hays.forEach(function (h, hi) {
        var hy = hi === 5 ? 2.1 : 0.85;
        var hm = I.mesh(hayGeo, '#e5bd5a', h[0], hy, h[1], 1, 1, 1, 0.03); hm.rotation.y = h[2]; g.add(hm);
        if (hi < 5) obs.push({ x: h[0], z: h[1], r: 1.15, kind: 'hay' });
      });

      // 3. Scenic Gazebo, 3 Picnic Zones, 2 Ponds with Lilies/Ducks/Bridge, Signposts
      addGazebo(44, 30, '#d96b43');
      addPicnic(-16, 26, 0.35, '#e8684a');
      addPicnic(22, -48, -0.5, '#3b9ae1');
      addPicnic(-46, -6, 1.1, '#f2b830');
      addPond(34, -26, 9.5, { lilies: 8, ducks: 3, bridge: true, bridgeAng: 2.35 });
      addPond(-22, 58, 7.2, { lilies: 5, ducks: 2 });
      addSignpost(8, 12, -0.4);
      addSignpost(-20, -16, 0.9);
      addBench(22, -18, 0.7);
      addBench(40, 20, -0.4);

      var lone = [];
      for (i = 0; i < 62; i++) lone.push(ringPos(r, 12, LIMIT - 3, obs.concat(lone.map(function (q) { return { x: q.x, z: q.z, r: 6 }; }))));
      trees(lone, '#8b5a2b', ['#5fb85a', '#6fc868', '#4fa84e', '#7fd476'], 1.15);
      rocks(58, 8);
      flowers(920, 3, MAPR - 3);
      if (I && I.createWildSquirrels) {
        g._squirrelSys = I.createWildSquirrels({
          seed: 4109,
          count: 7,
          avoid: obs,
          area: { shape: 'circle', radius: 58 },
          zones: [
            { x: 0, z: 10, r: 10 },
            { x: -16, z: 24, r: 9 },
            { x: 22, z: -18, r: 10 },
            { x: 38, z: 22, r: 10 },
            { x: -24, z: -14, r: 10 }
          ],
          trees: lone.map(function (q) { return { x: q.x, z: q.z, r: 0.45, h: 3.1 }; })
        });
        g.add(g._squirrelSys.group);
        upd.push(function (t, dt) { g._squirrelSys.update(t, dt); });
      }
    } else if (id === 'forest') {
      // 1. Forest Log Cabin with warm glowing windows & animated chimney smoke
      var cab = new T.Group(); cab.position.set(34, 0, -34); cab.rotation.y = -0.65;
      cab.add(I.mesh(new T.BoxGeometry(6.4, 3.4, 5.2), '#8a5a32', 0, 1.7, 0, 1, 1, 1, 0.02));
      cab.add(I.mesh(new T.ConeGeometry(5.1, 2.7, 4), '#5a3820', 0, 4.75, 0, 1, 1, 1, 0.02).rotateY(Math.PI / 4));
      cab.add(I.mesh(new T.BoxGeometry(0.85, 2.4, 0.85), '#9c5244', 1.8, 4.9, -1.2));
      cab.add(I.mesh(new T.BoxGeometry(1.3, 2.2, 0.16), '#5c381e', 0, 1.1, 2.62));
      cab.add(new T.Mesh(new T.PlaneGeometry(1.1, 1.0), new T.MeshBasicMaterial({ color: 0xffe48a })).translateX(-1.9).translateY(1.85).translateZ(2.63));
      cab.add(new T.Mesh(new T.PlaneGeometry(1.1, 1.0), new T.MeshBasicMaterial({ color: 0xffe48a })).translateX(1.9).translateY(1.85).translateZ(2.63));
      cab.add(I.mesh(new T.BoxGeometry(6.6, 0.25, 1.8), '#a8703a', 0, 0.125, 3.4));
      g.add(cab);
      obs.push({ x: 34, z: -34, r: 4.9, kind: 'cabin', tall: true });
      landmarks.push({ kind: 'cabin', x: 34, z: -34 });
      var puffs = [];
      for (i = 0; i < 5; i++) {
        var pf = new T.Mesh(new T.SphereGeometry(0.42, 8, 6), new T.MeshBasicMaterial({ color: 0xefefef, transparent: true, opacity: 0.5 }));
        cab.add(pf); puffs.push({ m: pf, ph: i / 5 });
      }
      upd.push(function (t) {
        puffs.forEach(function (p) {
          var u = (t * 0.22 + p.ph) % 1;
          p.m.position.set(1.8 + Math.sin(u * 5) * 0.35, 6.2 + u * 3.8, -1.2 + u * 0.5);
          p.m.scale.setScalar(0.6 + u * 1.4);
          p.m.material.opacity = 0.55 * (1 - u);
        });
      });

      // 2. Forest Campfire & Colorful Tents Clearing
      var cx0 = -28, cz0 = 28;
      var camp = new T.Group(); camp.position.set(cx0, 0, cz0);
      for (i = 0; i < 10; i++) {
        var sa = i / 10 * Math.PI * 2;
        camp.add(I.mesh(new T.DodecahedronGeometry(0.28, 0), '#7d7d84', Math.cos(sa) * 0.95, 0.18, Math.sin(sa) * 0.95));
      }
      camp.add(I.mesh(new T.CylinderGeometry(0.1, 0.12, 1.1, 6), '#5a3a22', 0, 0.18, 0).rotateZ(Math.PI / 2));
      camp.add(I.mesh(new T.CylinderGeometry(0.1, 0.12, 1.1, 6), '#5a3a22', 0, 0.18, 0).rotateX(Math.PI / 2));
      var fl1 = new T.Mesh(new T.ConeGeometry(0.42, 1.15, 7), new T.MeshBasicMaterial({ color: 0xff6b2b })); fl1.position.y = 0.65; camp.add(fl1);
      var fl2 = new T.Mesh(new T.ConeGeometry(0.24, 0.8, 7), new T.MeshBasicMaterial({ color: 0xffe066 })); fl2.position.y = 0.55; camp.add(fl2);
      upd.push(function (t) {
        fl1.scale.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 13) * 0.16, 1 + Math.cos(t * 10) * 0.08);
        fl2.scale.set(1 + Math.cos(t * 11) * 0.1, 1 + Math.sin(t * 15 + 1) * 0.2, 1);
      });
      // Log seats around campfire
      for (i = 0; i < 4; i++) {
        var la = i * Math.PI / 2 + 0.4;
        var st = I.mesh(new T.CylinderGeometry(0.28, 0.3, 0.52, 8), '#7a5230', Math.cos(la) * 2.4, 0.26, Math.sin(la) * 2.4);
        camp.add(st);
      }
      g.add(camp); obs.push({ x: cx0, z: cz0, r: 2.0, kind: 'camp' });
      landmarks.push({ kind: 'camp', x: cx0, z: cz0 });
      // 3 Tents around camp
      [[-7.5, -3.5, 0.7, '#e8833a'], [6.8, -4.5, -0.8, '#3b8ec2'], [-1.5, 7.5, 3.0, '#4caf7a']].forEach(function (tn) {
        var tg = new T.Group(); tg.position.set(cx0 + tn[0], 0, cz0 + tn[1]); tg.rotation.y = tn[2];
        tg.add(I.mesh(new T.ConeGeometry(2.3, 2.5, 4), tn[3], 0, 1.25, 0, 1.0, 1, 1.2, 0.03));
        tg.add(I.mesh(new T.ConeGeometry(0.75, 1.4, 3), '#2b2420', 0, 0.7, 1.35));
        g.add(tg); obs.push({ x: cx0 + tn[0], z: cz0 + tn[1], r: 2.5, kind: 'camp', tall: true });
      });

      // 3. Forest Watchtower / Treehouse
      var wt = new T.Group(); wt.position.set(-44, 0, -38);
      [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(function (q) {
        wt.add(I.mesh(new T.CylinderGeometry(0.18, 0.22, 5.2, 8), '#6b4226', q[0], 2.6, q[1]));
      });
      wt.add(I.mesh(new T.BoxGeometry(4.2, 0.3, 4.2), '#a8703a', 0, 4.0, 0));
      wt.add(I.mesh(new T.ConeGeometry(3.5, 1.9, 4), '#3f6a3c', 0, 6.2, 0).rotateY(Math.PI / 4));
      g.add(wt); obs.push({ x: -44, z: -38, r: 2.8, kind: 'tower', tall: true });
      landmarks.push({ kind: 'watchtower', x: -44, z: -38 });

      // 4. Forest Spring Pond with Wooden Footbridge & Mossy Stones
      addPond(42, 34, 8.2, { waterCol: '#4ca6d8', rimCol: '#6d7a6e', lilies: 6, ducks: 2, bridge: true, bridgeAng: -2.2 });
      addGazebo(-4, -54, '#3d7048');
      addSignpost(7, -8, 0.5);
      addSignpost(-14, 14, -0.8);

      // 5. Forest Stone Lanterns
      [[-12, -24], [18, -22], [-18, 12], [24, 18], [4, 44], [-40, 4]].forEach(function (sl) {
        var lg2 = new T.Group(); lg2.position.set(sl[0], 0, sl[1]);
        lg2.add(I.mesh(new T.CylinderGeometry(0.22, 0.34, 1.2, 6), '#8f9296', 0, 0.6, 0));
        lg2.add(new T.Mesh(new T.BoxGeometry(0.36, 0.36, 0.36), new T.MeshBasicMaterial({ color: 0xffeaa0 })).translateY(1.38));
        lg2.add(I.mesh(new T.ConeGeometry(0.55, 0.34, 6), '#7c8085', 0, 1.72, 0));
        g.add(lg2); obs.push({ x: sl[0], z: sl[1], r: 0.5, kind: 'lamp' });
      });

      var avoidF = obs.concat([
        { x: 0, z: 0, r: 10 }, { x: 34, z: -34, r: 10 }, { x: cx0, z: cz0, r: 13 },
        { x: -44, z: -38, r: 8 }, { x: 42, z: 34, r: 12 }, { x: -4, z: -54, r: 8 }
      ]);
      var tl = [];
      for (i = 0; i < 480; i++) tl.push(ringPos(r, 10, LIMIT - 2, avoidF.concat(tl.map(function (q) { return { x: q.x, z: q.z, r: 2.3 }; }))));
      trees(tl, '#6b4a2b', ['#2f7a3c', '#3a8a45', '#256a35', '#4a9a4e'], 1.2);
      rocks(42, 8);

      var mu = [], mc = [];
      for (i = 0; i < 180; i++) { var mp = ringPos(r, 3, LIMIT - 2, obs); mu.push({ x: mp.x, z: mp.z, y: 0.2, s: 0.6 + r() * 0.75, c: pick(r, ['#e74c3c', '#f39c12', '#f5e6d0', '#b56fd8']) }); mc.push({ x: mp.x, z: mp.z, y: 0.1, sx: 0.5, sy: 1, sz: 0.5, c: '#f5efe6' }); }
      g.add(inst(new T.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), I.toon('#ffffff'), mu));
      g.add(inst(new T.CylinderGeometry(0.06, 0.07, 0.2, 6), I.toon('#ffffff'), mc));

      var lg = [], stumps = [];
      for (i = 0; i < 28; i++) { var lp = ringPos(r, 7, LIMIT - 3, obs); lg.push({ x: lp.x, z: lp.z, ry: r() * 3 }); obs.push({ x: lp.x, z: lp.z, r: 1.4, kind: 'log' }); }
      var lgGeo = new T.CylinderGeometry(0.32, 0.32, 1, 8); lgGeo.rotateZ(Math.PI / 2);
      g.add(inst(lgGeo, I.toon('#ffffff'), lg.map(function (q) { return { x: q.x, z: q.z, y: 0.32, sx: 3.2, sy: 1, sz: 1, ry: q.ry, c: '#7a5230' }; })));
      for (i = 0; i < 24; i++) { var sp2 = ringPos(r, 6, LIMIT - 3, obs); stumps.push({ x: sp2.x, z: sp2.z, y: 0.32, s: 0.8 + r() * 0.5, c: '#8a5d36' }); obs.push({ x: sp2.x, z: sp2.z, r: 0.65, kind: 'stump' }); }
      g.add(inst(new T.CylinderGeometry(0.42, 0.52, 0.64, 10), I.toon('#ffffff'), stumps));
      flowers(240, 3, LIMIT);

      // Glowing drifting forest fireflies
      var flies = [];
      for (i = 0; i < 36; i++) {
        var ff = new T.Mesh(new T.SphereGeometry(0.09, 6, 6), new T.MeshBasicMaterial({ color: 0xe8ff7a }));
        g.add(ff);
        flies.push({ m: ff, cx: -75 + r() * 150, cz: -75 + r() * 150, rad: 1.8 + r() * 3.5, sp: 0.4 + r() * 0.6, ph: r() * 6 });
      }
      upd.push(function (t) {
        flies.forEach(function (f) {
          var a = t * f.sp + f.ph;
          f.m.position.set(f.cx + Math.cos(a) * f.rad, 1.3 + Math.sin(t * 2.2 + f.ph) * 0.55, f.cz + Math.sin(a) * f.rad);
          f.m.scale.setScalar(0.75 + Math.sin(t * 5 + f.ph) * 0.35);
        });
      });
      if (I && I.createWildSquirrels) {
        var forestClimbTrees = tl.filter(function (q) { return Math.hypot(q.x, q.z) <= 62; }).slice(0, 140)
          .map(function (q) { return { x: q.x, z: q.z, r: 0.48, h: 3.4 }; });
        g._squirrelSys = I.createWildSquirrels({
          seed: 5213,
          count: 12,
          avoid: obs,
          area: { shape: 'circle', radius: 62 },
          zones: [
            { x: 0, z: 6, r: 11 },
            { x: -24, z: 22, r: 12 },
            { x: 26, z: -26, r: 12 },
            { x: 28, z: 26, r: 12 },
            { x: -22, z: -22, r: 12 }
          ],
          trees: forestClimbTrees
        });
        g.add(g._squirrelSys.group);
        upd.push(function (t, dt) { g._squirrelSys.update(t, dt); });
      }
    } else {
      // PARK: 3 concentric boulevards + wide cross paths
      [11.5, 37.5, 67.5].forEach(function (rr) {
        var rp = new T.Mesh(new T.RingGeometry(rr - 1.6, rr + 1.6, 84), I.toon('#ecdcb8'));
        rp.rotation.x = -Math.PI / 2; rp.position.y = 0.02; g.add(rp);
      });
      var cross = new T.Mesh(new T.PlaneGeometry(3.4, 184), I.toon('#ecdcb8')); cross.rotation.x = -Math.PI / 2; cross.position.y = 0.021; g.add(cross);
      var cross2 = cross.clone(); cross2.rotation.z = Math.PI / 2; g.add(cross2);

      // Central Grand 2-Tier Fountain with animated sparkling water jets
      var fo = new T.Group();
      fo.add(I.mesh(new T.CylinderGeometry(3.2, 3.5, 0.68, 28), '#dcdce4', 0, 0.34, 0, 1, 1, 1, 0.03));
      fo.add(I.mesh(new T.CylinderGeometry(2.75, 2.75, 0.12, 28), '#6fc3ff', 0, 0.65, 0));
      fo.add(I.mesh(new T.CylinderGeometry(0.32, 0.45, 1.9, 14), '#dcdce4', 0, 1.2, 0, 1, 1, 1, 0.03));
      fo.add(I.mesh(new T.CylinderGeometry(1.35, 1.0, 0.3, 20), '#e6e6ee', 0, 1.85, 0));
      fo.add(I.mesh(new T.CylinderGeometry(1.1, 1.1, 0.08, 20), '#7fd0ff', 0, 1.98, 0));
      fo.add(I.mesh(new T.SphereGeometry(0.42, 14, 10), '#9be0ff', 0, 2.55, 0));
      var drops = [];
      for (i = 0; i < 12; i++) {
        var dr = new T.Mesh(new T.SphereGeometry(0.12, 6, 6), new T.MeshBasicMaterial({ color: 0xd9f3ff }));
        fo.add(dr); drops.push({ m: dr, ang: i / 12 * Math.PI * 2, ph: (i % 4) * 0.25 });
      }
      upd.push(function (t) {
        drops.forEach(function (d) {
          var u = (t * 0.85 + d.ph) % 1;
          var r0 = 0.25 + u * 2.1, y0 = 2.5 + Math.sin(u * Math.PI) * 1.1 - u * 1.7;
          d.m.position.set(Math.cos(d.ang) * r0, Math.max(0.72, y0), Math.sin(d.ang) * r0);
          d.m.scale.setScalar(0.7 + (1 - u) * 0.6);
        });
      });
      g.add(fo); obs.push({ x: 0, z: 0, r: 3.7, kind: 'pond', tall: true });
      landmarks.push({ kind: 'fountain', x: 0, z: 0 });

      // 2 Large Scenic Park Ponds with Ducks & Footbridges
      addPond(-24, -22, 6.4, { lilies: 6, ducks: 2, bridge: true, bridgeAng: 0.7 });
      addPond(28, 46, 7.0, { lilies: 7, ducks: 3, bridge: true, bridgeAng: -1.9 });

      // Pet Agility Course (NE quadrant)
      var ag = new T.Group(); ag.position.set(24, 0, -24);
      // Agility tunnel
      var tun = I.mesh(new T.CylinderGeometry(0.82, 0.82, 3.6, 16, 1, true), '#3498db', -2.5, 0.82, -2.0);
      tun.rotation.z = Math.PI / 2; ag.add(tun);
      // 3 Jump hurdles
      for (i = 0; i < 3; i++) {
        var hx = 2.5, hz = -3.6 + i * 3.0;
        ag.add(I.mesh(new T.CylinderGeometry(0.06, 0.06, 1.1, 8), '#ffffff', hx - 0.9, 0.55, hz));
        ag.add(I.mesh(new T.CylinderGeometry(0.06, 0.06, 1.1, 8), '#ffffff', hx + 0.9, 0.55, hz));
        ag.add(I.mesh(new T.CylinderGeometry(0.05, 0.05, 1.9, 8), '#e74c3c', hx, 0.72, hz).rotateZ(Math.PI / 2));
      }
      // 5 Weave slalom poles
      for (i = 0; i < 5; i++) {
        ag.add(I.mesh(new T.CylinderGeometry(0.045, 0.05, 1.35, 8), i % 2 ? '#ffffff' : '#f39c12', -3.8 + i * 1.1, 0.675, 2.8));
      }
      // A-frame ramp
      var r1 = I.mesh(new T.BoxGeometry(1.5, 0.14, 2.6), '#e67e22', 0, 0.8, -5.6); r1.rotation.x = 0.58; ag.add(r1);
      var r2 = I.mesh(new T.BoxGeometry(1.5, 0.14, 2.6), '#e67e22', 0, 0.8, -7.8); r2.rotation.x = -0.58; ag.add(r2);
      g.add(ag);
      obs.push({ x: 21.5, z: -26, r: 2.0, kind: 'agility' });
      obs.push({ x: 24, z: -30.7, r: 2.1, kind: 'agility' });
      landmarks.push({ kind: 'agility', x: 24, z: -24 });

      // Park Coffee Kiosk & Outdoor Cafe (NW quadrant)
      var kk = new T.Group(); kk.position.set(-24, 0, 22); kk.rotation.y = 0.78;
      kk.add(I.mesh(new T.BoxGeometry(3.4, 2.6, 2.6), '#fbf4e6', 0, 1.3, 0, 1, 1, 1, 0.02));
      kk.add(I.mesh(new T.BoxGeometry(3.6, 0.18, 0.65), '#8a5a32', 0, 1.12, 1.45));
      kk.add(I.mesh(new T.BoxGeometry(3.8, 0.45, 3.3), '#d9534f', 0, 2.82, 0.25));
      kk.add(I.mesh(new T.BoxGeometry(3.82, 0.48, 0.65), '#ffffff', 0, 2.82, 1.55));
      g.add(kk); obs.push({ x: -24, z: 22, r: 2.6, kind: 'kiosk', tall: true });
      landmarks.push({ kind: 'kiosk', x: -24, z: 22 });
      addPicnic(-19, 28, 0.7, '#27ae60');

      // Playground Area (SE quadrant): Slide + Seesaw + Sandbox
      var pg2 = new T.Group(); pg2.position.set(48, 0, -44);
      // Slide tower
      pg2.add(I.mesh(new T.BoxGeometry(1.8, 2.4, 1.8), '#3498db', 0, 1.2, 0));
      pg2.add(I.mesh(new T.ConeGeometry(1.65, 1.2, 4), '#e74c3c', 0, 3.0, 0).rotateY(Math.PI / 4));
      var chute = I.mesh(new T.BoxGeometry(1.0, 0.14, 3.4), '#f1c40f', 0, 1.15, 2.1); chute.rotation.x = 0.64; pg2.add(chute);
      // Seesaw
      pg2.add(I.mesh(new T.ConeGeometry(0.45, 0.65, 4), '#7f8c8d', 4.2, 0.32, 0));
      var plank = I.mesh(new T.BoxGeometry(3.6, 0.14, 0.45), '#2ecc71', 4.2, 0.72, 0); plank.rotation.z = 0.2; pg2.add(plank);
      // Sandbox
      pg2.add(I.mesh(new T.BoxGeometry(3.6, 0.28, 3.6), '#c99352', -4.2, 0.14, 1.4));
      pg2.add(I.mesh(new T.BoxGeometry(3.2, 0.3, 3.2), '#f2d99b', -4.2, 0.16, 1.4));
      g.add(pg2);
      obs.push({ x: 48, z: -44, r: 3.0, kind: 'playground', tall: true });
      obs.push({ x: 52.2, z: -44, r: 1.8, kind: 'playground' });
      obs.push({ x: 43.8, z: -42.6, r: 2.2, kind: 'playground' });
      landmarks.push({ kind: 'playground', x: 48, z: -44 });

      // 2 Park Gazebos + 2 Extra Picnic Areas + Drinking Fountains
      addGazebo(52, 18, '#c95c48');
      addGazebo(-52, -18, '#4a85b8');
      addPicnic(-48, 48, -0.6, '#e67e22');
      addPicnic(54, 48, 2.4, '#9b59b6');
      addSignpost(10, 10, -0.7);
      addSignpost(-34, -4, 0.2);

      // Park Benches (inner + mid rings)
      [7.8, 33.8].forEach(function (br, bi) {
        var cnt = bi === 0 ? 4 : 8;
        for (var k = 0; k < cnt; k++) {
          var ba = k / cnt * Math.PI * 2 + Math.PI / cnt;
          addBench(Math.cos(ba) * br, Math.sin(ba) * br, -ba + Math.PI / 2);
        }
      });

      // Vintage Street Lamps along all 3 rings
      [[13.4, 8], [39.6, 16], [69.6, 20]].forEach(function (pair) {
        var lr = pair[0], cnt = pair[1];
        for (var k = 0; k < cnt; k++) {
          var la = k / cnt * Math.PI * 2 + Math.PI / cnt;
          var lx = Math.cos(la) * lr, lz = Math.sin(la) * lr;
          if (Math.abs(lx) < 2.6 || Math.abs(lz) < 2.6) continue;
          var lp2 = new T.Group(); lp2.position.set(lx, 0, lz);
          lp2.add(I.mesh(new T.CylinderGeometry(0.06, 0.09, 2.8, 8), '#3a3a42', 0, 1.4, 0));
          lp2.add(new T.Mesh(new T.SphereGeometry(0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xfff1b0 })).translateY(2.9));
          g.add(lp2); obs.push({ x: lx, z: lz, r: 0.35, kind: 'lamp' });
        }
      });

      // Raised Flower Beds
      for (i = 0; i < 8; i++) {
        var fba = i / 8 * Math.PI * 2 + Math.PI / 8, fbr = i % 2 === 0 ? 15.8 : 44.0;
        var fbx = Math.cos(fba) * fbr, fbz = Math.sin(fba) * fbr;
        if (Math.abs(fbx) < 3 || Math.abs(fbz) < 3) continue;
        var fb = new T.Group(); fb.position.set(fbx, 0, fbz);
        fb.add(I.mesh(new T.CylinderGeometry(1.4, 1.45, 0.34, 14), '#7a5230', 0, 0.17, 0));
        fb.add(I.mesh(new T.CylinderGeometry(1.2, 1.2, 0.36, 14), '#5a9c46', 0, 0.19, 0));
        for (var fi = 0; fi < 6; fi++) {
          var fia = fi / 6 * Math.PI * 2;
          fb.add(I.mesh(new T.SphereGeometry(0.18, 8, 6), ['#ff7aa2', '#ffd54a', '#b58cff'][fi % 3], Math.cos(fia) * 0.65, 0.45, Math.sin(fia) * 0.65));
        }
        g.add(fb); obs.push({ x: fbx, z: fbz, r: 1.7, kind: 'bed' });
      }

      // Park Trees (Green + Cherry Blossoms) well clear of paths & facilities
      var avoidP = obs.concat([
        { x: 0, z: 0, r: 15 }, { x: 24, z: -24, r: 10 }, { x: -24, z: 22, r: 8 },
        { x: 48, z: -44, r: 10 }, { x: -24, z: -22, r: 9 }, { x: 28, z: 46, r: 10 }
      ]);
      var ring = [];
      function onParkPath(pt) {
        var d = Math.hypot(pt.x, pt.z);
        if (Math.abs(pt.x) < 3.4 || Math.abs(pt.z) < 3.4) return true;
        if (Math.abs(d - 11.5) < 3.2 || Math.abs(d - 37.5) < 3.4 || Math.abs(d - 67.5) < 3.4) return true;
        return false;
      }
      for (i = 0; i < 120; i++) {
        var qt = ringPos(r, 17, LIMIT - 2.5, avoidP.concat(ring.map(function (q) { return { x: q.x, z: q.z, r: 4.5 }; })));
        if (!onParkPath(qt)) ring.push(qt);
      }
      trees(ring, '#8b5a2b', ['#6fc868', '#5fb85a', '#ff9fb8', '#ffb7cc'], 1.08);
      flowers(650, 14, MAPR - 3);
      // 公園野生鳥類 NPC 族群：小麻雀群（飛翔、落地、砂浴）、鴿子群、珠頸斑鳩、地瓜（黑冠麻鷺）、綠繡眼群、白頭翁群
      var birdSys = null;
      if (I && I.createWildBirds) {
        birdSys = I.createWildBirds({
          seed: 3307,
          avoid: obs,
          area: { shape: 'circle', radius: 58 },
          dustPatches: [
            { x: 5.5, z: 14.2, r: 1.5 },
            { x: -9.8, z: 6.8, r: 1.55 },
            { x: 40.5, z: -41.0, r: 1.7 }
          ],
          floorZones: [
            { x: 0, z: 11.5, r: 6.5 },
            { x: 11.5, z: 0, r: 6.5 },
            { x: -11.5, z: 0, r: 6.5 },
            { x: 0, z: -11.5, r: 6.5 },
            { x: 18, z: 14, r: 9 },
            { x: -18, z: 12, r: 9 },
            { x: 16, z: -16, r: 9 }
          ],
          counts: {
            sparrow: 14,
            pigeon: 10,
            spotted_dove: 6,
            night_heron: 3,
            white_eye: 10,
            bulbul: 8
          }
        });
        g.add(birdSys.group);
        upd.push(function (t, dt) { birdSys.update(t, dt); });
      }
      g._birdSys = birdSys;
      if (I && I.createWildSquirrels) {
        g._squirrelSys = I.createWildSquirrels({
          seed: 3329,
          count: 10,
          avoid: obs,
          area: { shape: 'circle', radius: 58 },
          zones: [
            { x: 0, z: 12, r: 8.5 },
            { x: 18, z: 14, r: 10 },
            { x: -18, z: 12, r: 10 },
            { x: 16, z: -16, r: 10 },
            { x: -18, z: -16, r: 10 }
          ],
          trees: ring.map(function (q) { return { x: q.x, z: q.z, r: 0.44, h: 3.1 }; })
        });
        g.add(g._squirrelSys.group);
        upd.push(function (t, dt) { g._squirrelSys.update(t, dt); });
      }
    }

    var bush = []; for (i = 0; i < 144; i++) { var ba2 = i / 144 * Math.PI * 2; bush.push({ x: Math.cos(ba2) * (MAPR - 1.5), z: Math.sin(ba2) * (MAPR - 1.5), y: 1.1, sx: 2.5, sy: 1.8, sz: 2.5, c: pick(r, cfg.greens) }); }
    g.add(inst(new T.SphereGeometry(1, 10, 8), I.toon('#ffffff'), bush));
    var hills = []; for (i = 0; i < 16; i++) { var ha = i / 16 * Math.PI * 2; hills.push({ x: Math.cos(ha) * (MAPR + 48), z: Math.sin(ha) * (MAPR + 48), y: -5, sx: 22 + r() * 12, sy: 12 + r() * 8, sz: 22 + r() * 12, c: id === 'forest' ? '#3f7a4a' : '#7bc07a' }); }
    g.add(inst(new T.SphereGeometry(1, 14, 10), I.toon('#ffffff'), hills));
    var sun = new T.Mesh(new T.SphereGeometry(5.5, 16, 12), new T.MeshBasicMaterial({ color: 0xfff1a0, fog: false })); sun.position.set(85, 82, -165); g.add(sun);

    var clouds = [];
    for (i = 0; i < 22; i++) {
      var cg = new T.Group(); cg.position.set(-160 + r() * 320, 32 + r() * 14, -150 + r() * 240);
      for (var j = 0; j < 3; j++) cg.add(I.mesh(new T.SphereGeometry(3.8 + r() * 2.5, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), j * 4.0, r(), 0, 1.2, 0.7, 0.9));
      g.add(cg); clouds.push(cg);
    }
    upd.push(function (t, dt) { clouds.forEach(function (c) { c.position.x += dt * 0.9; if (c.position.x > 170) c.position.x = -170; }); });

    if (id !== 'forest') {
      var bfs = [];
      for (i = 0; i < 26; i++) {
        var bf = new T.Group(), col = pick(r, [0xffa8d0, 0xfff27a, 0xa8d8ff, 0xffffff, 0xffc680]);
        var wing = new T.PlaneGeometry(0.4, 0.3), wm = new T.MeshBasicMaterial({ color: col, side: T.DoubleSide });
        var w1 = new T.Mesh(wing, wm), w2 = new T.Mesh(wing, wm); w1.position.x = -0.2; w2.position.x = 0.2;
        var p1 = new T.Group(), p2 = new T.Group(); p1.add(w1); p2.add(w2); bf.add(p1); bf.add(p2);
        g.add(bf); bfs.push({ g: bf, p1: p1, p2: p2, cx: -75 + r() * 150, cz: -75 + r() * 150, rad: 2.5 + r() * 5, sp: 0.4 + r() * 0.5, ph: r() * 6 });
      }
      upd.push(function (t) {
        bfs.forEach(function (b) {
          var a = t * b.sp + b.ph; b.g.position.set(b.cx + Math.cos(a) * b.rad, 1.4 + Math.sin(t * 2 + b.ph) * 0.4, b.cz + Math.sin(a) * b.rad);
          b.g.rotation.y = -a; var f = Math.sin(t * 18 + b.ph) * 0.9; b.p1.rotation.z = f; b.p2.rotation.z = -f;
        });
      });
    }
    var bs = g._birdSys || null;
    var sqs = g._squirrelSys || null;
    var hasBirdNpcs = !!((bs && bs.birds && bs.birds.length) || allDucks.length);
    var birdsVisible = true;
    function setBirdsVisible(v) {
      birdsVisible = !!v;
      if (bs && bs.setVisible) bs.setVisible(birdsVisible);
      ducksGroup.visible = birdsVisible;
      for (var di2 = 0; di2 < allDucks.length; di2++) allDucks[di2].g.visible = birdsVisible;
      return birdsVisible;
    }
    return {
      id: id, group: g, obstacles: obs, landmarks: landmarks, benches: benches,
      birdSys: bs, birds: bs ? bs.birds : [], ducks: allDucks, ducksGroup: ducksGroup,
      squirrelSys: sqs, squirrels: sqs ? sqs.squirrels : [],
      dustPatches: bs ? bs.dustPatches : [],
      hasBirdNpcs: hasBirdNpcs, setBirdsVisible: setBirdsVisible,
      isBirdsVisible: function () { return birdsVisible; },
      ground: cfg.ground, update: function (t, dt) { for (var k = 0; k < upd.length; k++) upd[k](t, dt); }, sky: cfg.sky, fog: cfg.fog
    };
  }

  function wrapAng(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function animatePet(g, S, dt, act, target) {
    var U = g.userData, run = act === 'run', walk = act === 'walk', move = run || walk, i;
    var safeDt = dt > 0.0001 ? Math.min(0.05, dt) : 0.016;
    var P3 = root.Pet3D;
    var isReptile = !!(U.reptile || U.iguana || (U.pr && (U.pr.sp === 'gecko' || U.pr.sp === 'iguana')));
    var prevYaw = S._prevYaw == null ? (g.rotation ? g.rotation.y : 0) : S._prevYaw;
    var curYaw = g.rotation ? g.rotation.y : 0;
    var yawVel = clamp(wrapAng(curYaw - prevYaw) / safeDt, -8, 8);
    S._prevYaw = curYaw;

    S.t += dt; S.phase += dt * (run ? 15 : (walk ? 9 : 0));
    var a = run ? 1 : (walk ? 0.5 : 0);
    var legLen = U.leg || 0.2;
    for (i = 0; i < 4; i++) {
      var legObj = U.legs[i];
      var lt = (P3 && P3.quadLegTarget) ? P3.quadLegTarget(i, S.phase, a, run, isReptile) : ((i === 0 || i === 3 ? 1 : -1) * Math.sin(S.phase) * a);
      S.leg[i] += (lt - S.leg[i]) * Math.min(1, dt * 14);
      legObj.rotation.x = S.leg[i];
      if (legObj.position) {
        if (!legObj.userData) legObj.userData = {};
        if (legObj.userData._legBaseY === undefined) legObj.userData._legBaseY = legObj.position.y;
        var swingLift = move ? Math.max(0, Math.sin(S.phase + (i === 0 ? 0 : (i === 1 ? Math.PI : (i === 2 ? Math.PI * 1.45 : Math.PI * 0.45))) + 1.2)) * (run ? 0.068 : 0.038) * legLen : 0;
        legObj.position.y = legObj.userData._legBaseY + swingLift;
      }
    }
    var bobAmp = run ? Math.min(0.085, legLen * 0.32) : (walk ? Math.min(0.032, legLen * 0.14) : 0);
    var upperY = U.upperBase + (move ? Math.abs(Math.sin(S.phase)) * bobAmp : 0);
    U.upper.position.y = upperY;
    S.lean += ((run ? 0.07 : 0) - S.lean) * Math.min(1, dt * 6); U.upper.rotation.x = S.lean;

    var totalY = upperY + (g.position ? g.position.y : 0);
    var prevY = S._prevY == null ? totalY : S._prevY;
    var bobVel = clamp((totalY - prevY) / safeDt, -5, 5);
    S._prevY = totalY;

    // Reptile lateral S-wave torso undulation
    var sWave = (isReptile && move) ? Math.sin(S.phase) * (run ? 0.24 : 0.16) : 0;
    if (isReptile) {
      U.upper.rotation.y += (sWave - (U.upper.rotation.y || 0)) * Math.min(1, safeDt * 10);
      U.upper.rotation.z += ((sWave * 0.30) - (U.upper.rotation.z || 0)) * Math.min(1, safeDt * 10);
    } else {
      U.upper.rotation.y = (U.upper.rotation.y || 0) * Math.max(0, 1 - safeDt * 8);
      U.upper.rotation.z = (U.upper.rotation.z || 0) * Math.max(0, 1 - safeDt * 8);
    }

    // Species-specific thoracic breathing
    var bp = (P3 && P3.breathProfile) ? P3.breathProfile(U) : { freq: 2.2, ampY: 0.02, ampX: 0.011 };
    S._brPh = (S._brPh || 0) + safeDt * bp.freq * (run ? 1.55 : 1);
    var brWave = Math.sin(S._brPh), brScale = run ? 1.28 : 1;
    if (U.torso && U.torso.scale) {
      if (U._torsoBaseY === undefined) { U._torsoBaseY = U.torso.scale.y || U.th; U._torsoBaseX = U.torso.scale.x || U.tw || 1; }
      U.torso.scale.y = U._torsoBaseY * (1 + brWave * bp.ampY * brScale);
      U.torso.scale.x = U._torsoBaseX * (1 + brWave * bp.ampX * brScale);
    }

    // Curious idle head tilt + smooth-damped gaze tracking toward optional target
    if (S._tiltT == null) { S._tiltT = 2.4 + Math.random() * 3.2; S._tiltTg = 0; S._tiltCur = 0; }
    S._tiltT -= safeDt;
    if (S._tiltT <= 0) {
      if (S._tiltTg === 0 && !move) {
        S._tiltTg = (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.12);
        S._tiltT = 1.2 + Math.random() * 1.2;
      } else {
        S._tiltTg = 0;
        S._tiltT = 3.0 + Math.random() * 4.2;
      }
    }
    var wantTilt = move ? 0 : S._tiltTg;
    if (P3 && P3.smoothDamp) S._tiltCur = P3.smoothDamp(S._tiltCur, wantTilt, S, '_tiltVel', 0.26, safeDt, 3.0);
    else S._tiltCur += (wantTilt - S._tiltCur) * Math.min(1, safeDt * 6);

    var wantYaw = 0, wantPitch = 0, eyeYaw = 0, eyePitch = 0;
    if (target && !U.fish && g.position) {
      var tp = target.position || target;
      if (tp && typeof tp.x === 'number' && typeof tp.z === 'number') {
        var tdx = tp.x - g.position.x, tdz = tp.z - g.position.z;
        var hDist = Math.sqrt(tdx * tdx + tdz * tdz);
        if (hDist > 0.1) {
          var relYaw = wrapAng(Math.atan2(tdx, tdz) - curYaw);
          var headWY = g.position.y + ((U.upperBase || 0.45) + (U.headBase || 0.25)) * (U.scale || 1);
          var relPitch = Math.atan2((tp.y || 0) - headWY, Math.max(0.25, hDist));
          if (Math.abs(relYaw) < 1.85) {
            wantYaw = clamp(relYaw * 0.5, -0.40, 0.40);
            wantPitch = clamp(-relPitch * 0.34, -0.22, 0.24);
            eyeYaw = clamp((relYaw - wantYaw) * 0.28, -0.20, 0.20);
            eyePitch = clamp((-relPitch - wantPitch) * 0.22, -0.14, 0.14);
          }
        }
      }
    }
    if (P3 && P3.smoothDamp) {
      S._lookYaw = P3.smoothDamp(S._lookYaw || 0, wantYaw, S, '_lookYawV', 0.28, safeDt, 3.5);
      S._lookPitch = P3.smoothDamp(S._lookPitch || 0, wantPitch, S, '_lookPitchV', 0.28, safeDt, 3.0);
      S._eyeYaw = P3.smoothDamp(S._eyeYaw || 0, eyeYaw, S, '_eyeYawV', 0.14, safeDt, 5.0);
      S._eyePitch = P3.smoothDamp(S._eyePitch || 0, eyePitch, S, '_eyePitchV', 0.14, safeDt, 5.0);
    } else {
      var sk = Math.min(1, safeDt * 6);
      S._lookYaw = (S._lookYaw || 0) + (wantYaw - (S._lookYaw || 0)) * sk;
      S._lookPitch = (S._lookPitch || 0) + (wantPitch - (S._lookPitch || 0)) * sk;
      S._eyeYaw = (S._eyeYaw || 0) + (eyeYaw - (S._eyeYaw || 0)) * sk;
      S._eyePitch = (S._eyePitch || 0) + (eyePitch - (S._eyePitch || 0)) * sk;
    }

    U.head.rotation.x = (run ? -0.12 : 0) + (move ? Math.sin(S.phase * 2) * 0.04 : 0) + S._lookPitch + Math.sin(S.t * 1.3) * 0.015;
    U.head.rotation.y = S._lookYaw - (isReptile ? (U.upper.rotation.y || 0) * 0.65 : 0);
    U.head.rotation.z = S._tiltCur;

    var bl = (P3 && P3.stepBlink) ? P3.stepBlink(S, safeDt) : 1;
    if (!P3 || !P3.stepBlink) { S.blink -= dt; if (S.blink < 0) { bl = 0.15; if (S.blink < -0.12) S.blink = 2.5 + Math.random() * 3; } }
    else S.blink = S._blinkT;

    // Independent left/right ear listening twitches & floppy-ear spring-damper inertia
    if (S._earT0 == null) { S._earT0 = 1.5; S._earT1 = 2.6; S._earTg0 = 0; S._earTg1 = 0; S._earC0 = 0; S._earC1 = 0; S._earSpr0 = 0; S._earSpr1 = 0; S._earVel0 = 0; S._earVel1 = 0; }
    S._earT0 -= safeDt; S._earT1 -= safeDt;
    if (S._earT0 <= 0) { S._earTg0 = S._earTg0 ? 0 : (Math.random() - 0.35) * 0.25; S._earT0 = S._earTg0 ? (0.28 + Math.random() * 0.42) : (1.8 + Math.random() * 3.5); }
    if (S._earT1 <= 0) { S._earTg1 = S._earTg1 ? 0 : (Math.random() - 0.35) * 0.25; S._earT1 = S._earTg1 ? (0.28 + Math.random() * 0.42) : (2.0 + Math.random() * 3.7); }
    S._earC0 += (S._earTg0 - S._earC0) * Math.min(1, safeDt * 12);
    S._earC1 += (S._earTg1 - S._earC1) * Math.min(1, safeDt * 12);
    var earTg0 = clamp(-bobVel * 0.14 + yawVel * 0.06 + (run ? 0.24 : (walk ? 0.08 : 0)), -0.45, 0.58);
    var earTg1 = clamp(-bobVel * 0.14 - yawVel * 0.06 + (run ? 0.24 : (walk ? 0.08 : 0)), -0.45, 0.58);
    if (P3 && P3.springStep) {
      P3.springStep(S._earSpr0, S._earVel0, earTg0, 95, 11, safeDt, S, '_earSpr0', '_earVel0');
      P3.springStep(S._earSpr1, S._earVel1, earTg1, 95, 11, safeDt, S, '_earSpr1', '_earVel1');
    } else {
      S._earSpr0 += (earTg0 - S._earSpr0) * Math.min(1, safeDt * 10);
      S._earSpr1 += (earTg1 - S._earSpr1) * Math.min(1, safeDt * 10);
    }
    for (i = 0; i < 2; i++) {
      U.eyes[i].scale.set(1, 0.6 * bl, 0.6);
      if (U.eyes[i].rotation) { U.eyes[i].rotation.y = S._eyeYaw; U.eyes[i].rotation.x = S._eyePitch; }
      U.brows[i].rotation.z = 0; U.cheeks[i].material.opacity = 0.65;
      var ear = U.ears[i], e = (ear && ear.userData) || {}, earSide = e.side || (i === 0 ? -1 : 1);
      var earTw = i === 0 ? S._earC0 : S._earC1;
      if (e.kind === 'up') {
        ear.rotation.z = -earSide * (0.2 + (run ? 0.3 : 0.05)) + earTw * 0.55;
        ear.rotation.y = earSide * earTw * 0.85;
      } else if (e.kind === 'hang') {
        var earSpr = i === 0 ? S._earSpr0 : S._earSpr1;
        ear.rotation.z = earSide * (0.12 + earSpr) + earTw * 0.2;
        ear.rotation.x = -earSpr * 0.45;
      } else {
        var fl = run ? 0.35 + 0.2 * Math.sin(S.phase * 2) : (walk ? 0.1 : 0.02);
        ear.rotation.z = earSide * (0.12 + fl) + earTw * 0.2;
      }
    }
    var open = run ? 0.75 : (walk ? 0.35 : 0.15);
    U.jaw.scale.y = 0.01 + open; U.jaw.visible = open > 0.06; U.mouth.visible = open < 0.5; U.mouth.scale.set(1, 1, 1);

    // Secondary spring-damper inertia for tail + multi-segment tail wave
    var tailTgY = clamp(-yawVel * 0.18, -0.55, 0.55);
    var tailTgX = clamp(-bobVel * 0.16 - (run ? 0.25 : 0), -0.45, 0.40);
    if (P3 && P3.springStep) {
      P3.springStep(S._tailLagY || 0, S._tailVelY || 0, tailTgY, 68, 8.5, safeDt, S, '_tailLagY', '_tailVelY');
      P3.springStep(S._tailLagX || 0, S._tailVelX || 0, tailTgX, 72, 9.0, safeDt, S, '_tailLagX', '_tailVelX');
    } else {
      S._tailLagY = (S._tailLagY || 0) + (tailTgY - (S._tailLagY || 0)) * Math.min(1, safeDt * 8);
      S._tailLagX = (S._tailLagX || 0) + (tailTgX - (S._tailLagX || 0)) * Math.min(1, safeDt * 8);
    }
    var tFreq = run ? 16 : 9, tAmp = run ? 0.7 : 0.5;
    var repTail = (isReptile && move) ? Math.sin(S.phase - 1.1) * (run ? 0.52 : 0.36) : 0;
    U.tail.rotation.y = Math.sin(S.t * tFreq) * tAmp + S._tailLagY + repTail;
    U.tail.rotation.x = U.tailBase + S._tailLagX;
    if (P3 && P3.stepTailSegments) P3.stepTailSegments(U.tail, S._tailLagY + repTail * 0.5, S._tailLagX, S.t, tFreq, tAmp);
    if (U.swimFn) U.swimFn(S.t, false);
    if (U.hopFn) U.hopFn(S.phase, a);
    if (U.outfitAnim) U.outfitAnim(S.t, dt);
  }

  function Game(petId, opts) {
    this.petId = petId; this.opts = opts || {}; this.yaw = 0; this.pitch = 0.5; this.zoomScale = 1; this.sec = 0; this.state = 'menu'; this.keys = {}; this.jx = 0; this.jy = 0;
    this.ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 }; this.tt = 0; this.sceneId = null;
    this.seatedBench = null; this.restSec = 0; this.firstPerson = false; this.fpPitch = 0;
    this.birdsHidden = false;
    this.peers = {}; this.walkUnsub = null; this._walkHb = 0; this._walkLastSent = 0; this._walkTimer = 0;
    this._walkLastPos = null; this._myWalkWave = null; this.nearPeer = null; this.meBub = null; this.meBubT = 0;
  }
  Game.prototype.setZoom = function (z) { this.zoomScale = clamp(z, 0.45, 1.8); };
  Game.prototype.petData = function () { return root.PetCore.findPet(root.PetUI.state(), this.petId); };
  Game.prototype.ui = function () {
    var self = this, el = document.createElement('div');
    el.id = 'petPlayRoot'; el.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:10001;background:#000;color:#fff;font-family:-apple-system,BlinkMacSystemFont,\'PingFang TC\',\'Noto Sans TC\',sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden';
    this.el = el; document.body.appendChild(el); this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.menu();
    this.onKey = function (e, d) {
      var k = e.key ? e.key.toLowerCase() : '';
      self.keys[k] = d;
      if (d && self.state === 'play' && !(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) {
        if (k === 'v' && !e.ctrlKey && !e.metaKey && !e.altKey) self.toggleFirstPerson();
      }
    };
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
    var d = document.createElement('div'); d.style.cssText = 'color:#8a7f72;font-size:14px;margin-bottom:18px;line-height:1.5'; d.textContent = '大家共用的多人散步地圖，可以看到彼此與寵物！玩滿 10 分鐘 +50 開心。';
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
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1.6, 0.1, 340);
    this.world = buildScene(sceneId); this.scene.add(this.world.group);
    this.scene.background = new T.Color(this.world.sky); this.scene.fog = new T.Fog(this.world.sky, this.world.fog[0], this.world.fog[1]);
    if (I && I.initSceneRendering) {
      this._renderCtx = I.initSceneRendering(this.ren, this.scene, { preset: 'outdoor', envMode: 'outdoor' });
      this.hemiLight = this._renderCtx.hemi;
      this.dirLight = this._renderCtx.key;
      this.rimLight = this._renderCtx.rim;
    } else {
      this.scene.add(new T.HemisphereLight(0xffffff, 0xb8d89a, 1.15));
      var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(20, 40, 15); this.scene.add(dl);
    }
    var ageF = clamp(0.65 + 0.35 * (root.PetCore.ageDays(p, Date.now()) / 365), 0.65, 1);
    this.ageF = ageF;
    this.pet = I.buildPet(p, ageF);
    if (I && I.enableShadows) I.enableShadows(this.pet, { cast: true, receive: true });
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
    if (I && I.enableShadows) I.enableShadows(this.rig, { cast: true, receive: true });
    this.rig.position.set(0, 0, sceneId === 'park' ? 8 : (sceneId === 'forest' ? 0 : 3)); this.scene.add(this.rig);
    if (this.ctl === this.pet) { this.pet.position.set(this.rig.position.x + 0.8, 0, this.rig.position.z + 1.2); }
    this.syncMyGoldTitle = function (forcedTitle) {
      var hostObj = self.owner || self.pet;
      if (!hostObj || !root.PetAvatar) return;
      var oState = root.PetUI && root.PetUI.state ? root.PetUI.state().owner : null;
      var myName = (oState && oState.name) || (p && p.name) || '玩家';
      var baseY = self.owner ? 1.95 : (((U.upperBase || 0.45) + (U.headBase || 0.25) + (U.hr || 0.2)) + 0.35 / (U.scale || 1));
      if (!hostObj._walkNameSp && root.PetAvatar.label) {
        var nlb = root.PetAvatar.label(myName, { bg: 'rgba(232,131,58,.9)' });
        if (nlb && nlb.position) nlb.position.set(0, baseY, 0);
        if (!self.owner && nlb && nlb.scale && U.scale) nlb.scale.set(nlb.scale.x / U.scale, nlb.scale.y / U.scale, 1);
        if (nlb && hostObj.add) hostObj.add(nlb);
        hostObj._walkNameSp = nlb;
      }
      if (root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        var gt = typeof forcedTitle === 'string' ? forcedTitle : (root.PetLeaderboard.getActiveTitle ? root.PetLeaderboard.getActiveTitle() : '');
        var ty = self.owner ? 2.30 : (baseY + 0.34 / (U.scale || 1));
        var sp = root.PetLeaderboard.syncGoldSprite(hostObj, gt, ty);
        if (!self.owner && sp && sp.scale && U.scale && !sp._walkScaled) {
          sp.scale.set(sp.scale.x / U.scale, sp.scale.y / U.scale, 1);
          sp._walkScaled = true;
        }
      }
    };
    this.syncMyGoldTitle();
    this.onLbTitle = function (ev) {
      var t = (ev && ev.detail && typeof ev.detail.title === 'string') ? ev.detail.title : undefined;
      self.syncMyGoldTitle(t);
      self.pushWalkPresence(true);
    };
    window.addEventListener('petleaderboard:title', this.onLbTitle);
    this.camPos = new T.Vector3(this.rig.position.x, 4.5, this.rig.position.z + 8.5);
    this.cam.position.copy(this.camPos);
    this.hud(); this.resize(); this.mapInit();
    this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);
    this.state = 'play'; this.last = 0;
    this.startWalkPresence();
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
    this.onlineEl = document.createElement('div'); this.onlineEl.style.cssText = 'font-size:12px;font-weight:700;white-space:nowrap;background:rgba(78,154,120,.88);padding:4px 10px;border-radius:999px';
    this.onlineEl.textContent = '線上 1 人';
    if (this.onlineEl.setAttribute) this.onlineEl.setAttribute('data-walk-online', '1');
    var bar = document.createElement('div'); bar.style.cssText = 'flex:1;height:8px;background:rgba(255,255,255,.25);border-radius:8px;overflow:hidden';
    this.barEl = document.createElement('i'); this.barEl.style.cssText = 'display:block;height:100%;width:0;background:#ffcf5a;border-radius:8px'; bar.appendChild(this.barEl);
    top.appendChild(this.timeEl); top.appendChild(this.onlineEl); top.appendChild(bar);
    var eb = btn('結束', 'rgba(255,255,255,.18)', function () { self.endEarly(); }); eb.style.margin = '0'; eb.style.padding = '8px 14px'; top.appendChild(eb);
    el.appendChild(top);
    var tlBar = document.createElement('div');
    tlBar.style.cssText = 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);display:flex;gap:6px;align-items:center;z-index:2';
    var cb = btn('第一人稱', 'rgba(30,26,22,.58)', function () { self.toggleFirstPerson(); });
    cb.title = '切換第一人稱 / 第三人稱視角 (V)';
    cb.style.cssText += ';margin:0;padding:8px 12px;font-size:14px;white-space:nowrap;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)';
    if (cb.setAttribute) { cb.setAttribute('data-cam-mode-btn', '1'); cb.setAttribute('data-cam-mode', '3p'); }
    cb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    tlBar.appendChild(cb); this.camModeBtn = cb;
    if (this.world && this.world.hasBirdNpcs) {
      var hbb = btn('隱藏鳥類', 'rgba(30,26,22,.58)', function () { self.toggleBirdsHidden(); });
      hbb.title = '隱藏或顯示場景中的鳥類 NPC';
      hbb.style.cssText += ';margin:0;padding:8px 12px;font-size:14px;white-space:nowrap;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)';
      if (hbb.setAttribute) { hbb.setAttribute('data-bird-toggle-btn', '1'); hbb.setAttribute('data-birds-hidden', '0'); }
      hbb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      tlBar.appendChild(hbb); this.birdToggleBtn = hbb;
    }
    el.appendChild(tlBar);
    var trBar = document.createElement('div');
    trBar.style.cssText = 'position:absolute;right:10px;top:calc(max(10px,env(safe-area-inset-top)) + 64px);display:flex;gap:6px;align-items:center;z-index:2';
    var mb = btn('地圖', 'rgba(30,26,22,.55)', function () { self.mapToggle(); });
    mb.style.cssText += ';margin:0;padding:8px 14px;font-size:14px;white-space:nowrap;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)';
    mb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    trBar.appendChild(mb); this.mapBtn = mb;
    el.appendChild(trBar);
    if (this.world && this.world.hasBirdNpcs) this.setBirdsHidden(getSavedBirdsHidden());
    var mp = document.createElement('div'); mp.style.cssText = 'position:absolute;right:10px;top:calc(max(10px,env(safe-area-inset-top)) + 108px);width:min(46vw,220px);aspect-ratio:1;border-radius:50%;overflow:hidden;background:rgba(30,26,22,.55);border:2px solid rgba(255,255,255,.7);box-shadow:0 6px 18px rgba(0,0,0,.25);display:none;pointer-events:none';
    var mc = document.createElement('canvas'); mc.width = 440; mc.height = 440; mc.style.cssText = 'display:block;width:100%;height:100%'; mp.appendChild(mc);
    el.appendChild(mp); this.mapEl = mp; this.mapCv = mc;
    this.restEl = document.createElement('div');
    this.restEl.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 64px);font-size:14px;font-weight:700;background:rgba(78,154,120,.88);padding:7px 15px;border-radius:999px;pointer-events:none;display:none;font-variant-numeric:tabular-nums';
    el.appendChild(this.restEl);
    if (this.owner && this.opts.stroller && this.opts.go) {
      var go = this.opts.go || ['下推車', '上推車'];
      var gb = btn(go[0], 'rgba(232,131,58,.92)', function () { self.toggleCart(); });
      gb.style.cssText += ';position:absolute;right:18px;bottom:calc(40px + env(safe-area-inset-bottom));margin:0;padding:14px 20px;font-size:16px;border-radius:18px;box-shadow:0 6px 16px rgba(0,0,0,.25)';
      el.appendChild(gb); this.goBtn = gb;
    }
    var bb = btn('坐下休息', 'rgba(78,154,120,.92)', function () { self.toggleBenchSit(); });
    bb.style.cssText += ';position:absolute;right:18px;bottom:calc(' + (this.goBtn ? 104 : 40) + 'px + env(safe-area-inset-bottom));margin:0;padding:13px 18px;font-size:15px;border-radius:18px;box-shadow:0 6px 16px rgba(0,0,0,.25);display:none';
    if (bb.setAttribute) bb.setAttribute('data-bench-rest-btn', '1');
    bb.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    el.appendChild(bb); this.benchBtn = bb;
    var pBar = document.createElement('div');
    pBar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(100px + env(safe-area-inset-bottom));display:none;align-items:center;gap:6px;background:rgba(24,20,16,.78);padding:8px 10px;border-radius:16px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);z-index:3';
    if (pBar.setAttribute) pBar.setAttribute('data-walk-peer-bar', '1');
    pBar.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    this.peerNameEl = document.createElement('span');
    this.peerNameEl.style.cssText = 'font-size:13px;font-weight:700;padding:0 6px;white-space:nowrap';
    this.peerWaveBtn = btn('打招呼', '#f07aa0', function () { self.wavePeer('hi'); });
    this.peerWaveBtn.style.cssText += ';margin:0;padding:7px 12px;font-size:13px;border-radius:10px';
    this.peerChatBtn = btn('聊天', '#4aa3df', function () { if (self.nearPeer && root.PetSocial && root.PetSocial.openChat) root.PetSocial.openChat(self.nearPeer.code, self.nearPeer.name); });
    this.peerChatBtn.style.cssText += ';margin:0;padding:7px 12px;font-size:13px;border-radius:10px';
    this.peerBattleBtn = btn('對戰', '#e04868', function () { if (self.nearPeer && root.PetBattle && root.PetBattle.openCreate) root.PetBattle.openCreate({ targetCode: self.nearPeer.code, targetName: self.nearPeer.name }); });
    this.peerBattleBtn.style.cssText += ';margin:0;padding:7px 12px;font-size:13px;border-radius:10px';
    this.peerFriendBtn = btn('加好友', '#58b368', function () {
      if (!self.nearPeer || !root.PetSocial || !root.PetSocial.addFriend) return;
      root.PetSocial.addFriend(self.nearPeer.code, self.nearPeer.name).then(function (r) {
        if (r && r.msg && root.PetUI && root.PetUI.toast) root.PetUI.toast(r.msg);
      });
    });
    this.peerFriendBtn.style.cssText += ';margin:0;padding:7px 12px;font-size:13px;border-radius:10px';
    pBar.appendChild(this.peerNameEl); pBar.appendChild(this.peerWaveBtn); pBar.appendChild(this.peerChatBtn); pBar.appendChild(this.peerBattleBtn); pBar.appendChild(this.peerFriendBtn);
    el.appendChild(pBar); this.peerBar = pBar;
    this.hint = document.createElement('div'); this.hint.style.cssText = 'position:absolute;left:10px;top:calc(max(10px,env(safe-area-inset-top)) + 64px);text-align:center;font-size:13px;background:rgba(30,26,22,.55);padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:calc(100vw - 180px);overflow:hidden;text-overflow:ellipsis';
    this.hint.textContent = ('ontouchstart' in window) ? '左下圓盤移動，推到底快跑，右邊滑動轉視角' : 'WASD 移動，Shift 快跑，拖曳轉視角，V 切換視角';
    el.appendChild(this.hint);
    var look = document.createElement('div'); look.style.cssText = 'position:absolute;inset:0;touch-action:none';
    el.insertBefore(look, top);
    var pts = {}, drag = null, pinch = null;
    function pd() { var k = Object.keys(pts); if (k.length < 2) return 0; var p = pts[k[0]], q = pts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
    look.addEventListener('pointerdown', function (e) {
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      look.setPointerCapture(e.pointerId);
      if (Object.keys(pts).length >= 2) { pinch = { d: pd(), z: self.zoomScale }; drag = null; return; }
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: self.yaw, pitch: self.pitch, fpPitch: self.fpPitch };
    });
    look.addEventListener('pointermove', function (e) {
      if (pts[e.pointerId]) { pts[e.pointerId].x = e.clientX; pts[e.pointerId].y = e.clientY; }
      if (pinch) { var d = pd(); if (d > 10) self.setZoom(pinch.z * pinch.d / d); return; }
      if (!drag || e.pointerId !== drag.id) return;
      if (self.firstPerson) {
        self.yaw = drag.yaw - (e.clientX - drag.x) * 0.006;
        self.fpPitch = clamp(drag.fpPitch - (e.clientY - drag.y) * 0.0045, -0.85, 0.85);
      } else {
        self.yaw = drag.yaw - (e.clientX - drag.x) * 0.008; self.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, -0.65, 1.0);
      }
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
  Game.prototype.nearestBench = function (maxDist) {
    var list = this.world && this.world.benches;
    if (!list || !list.length || !this.ctl) return null;
    var p = this.ctl.position, best = null, bd = (maxDist || 5.0) * (maxDist || 5.0);
    for (var i = 0; i < list.length; i++) {
      var b = list[i], dx = b.x - p.x, dz = b.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = b; }
    }
    return best;
  };
  Game.prototype.sitOnBench = function (bench) {
    var b = bench || this.nearestBench(5.0);
    if (!b) {
      if (root.PetUI && root.PetUI.toast) root.PetUI.toast('走到公園椅子旁再坐下休息');
      return false;
    }
    this.seatedBench = b;
    this.restSec = 0;
    if (this.owner) {
      if (this.opts.stroller) {
        if (!this._benchOwnerParent) {
          this._benchOwnerParent = this.owner.parent;
          this._benchOwnerLocalPos = this.owner.position.clone();
        }
        if (this.owner.parent && this.owner.parent.remove) this.owner.parent.remove(this.owner);
        this.scene.add(this.owner);
        this.owner.position.set(b.seatX, 0.08, b.seatZ);
        this.owner.rotation.set(0, b.ry, 0);
        this.rig.position.set(b.frontX + Math.cos(b.ry) * 1.15, 0, b.frontZ - Math.sin(b.ry) * 1.15);
        this.rig.rotation.set(0, b.ry, 0);
        if (!this.inCart) {
          this.pet.position.set(b.frontX - Math.cos(b.ry) * 0.72, 0, b.frontZ + Math.sin(b.ry) * 0.72);
          this.pet.rotation.set(0, b.ry, 0);
        }
      } else {
        this.rig.position.set(b.seatX, 0.08, b.seatZ);
        this.rig.rotation.set(0, b.ry, 0);
        if (this.fly) { this.fly.alt = 0; this.fly.perch = false; }
        this.pet.position.set(b.seatX + Math.cos(b.ry) * 0.56, b.seatY, b.seatZ - Math.sin(b.ry) * 0.56);
        this.pet.rotation.set(0, b.ry, 0);
      }
    } else {
      if (this.fly) { this.fly.alt = 0; this.fly.perch = false; }
      this.pet.position.set(b.seatX, b.seatY, b.seatZ);
      this.pet.rotation.set(0, b.ry, 0);
      if (this.blob) this.blob.visible = false;
    }
    if (this.benchBtn) { this.benchBtn.textContent = '起身'; this.benchBtn.style.display = ''; }
    if (this.restEl) { this.restEl.style.display = 'block'; this.restEl.textContent = '休息中 00:00'; }
    if (this.hint) { this.hint.remove(); this.hint = null; }
    if (this.firstPerson) { this.yaw = b.ry + Math.PI; this.fpPitch = 0; }
    this.syncFirstPersonVis();
    this.pushWalkPresence(true);
    if (root.PetUI && root.PetUI.toast) root.PetUI.toast('坐下休息中，享受公園微風～');
    return true;
  };
  Game.prototype.standUpBench = function () {
    var b = this.seatedBench;
    if (!b) return false;
    this.seatedBench = null;
    if (this.owner) {
      if (this.opts.stroller && this._benchOwnerParent) {
        if (this.owner.parent && this.owner.parent.remove) this.owner.parent.remove(this.owner);
        this._benchOwnerParent.add(this.owner);
        if (this._benchOwnerLocalPos) this.owner.position.copy(this._benchOwnerLocalPos);
        this.owner.rotation.set(0, 0, 0);
        this._benchOwnerParent = null;
        this.rig.position.set(b.frontX, 0, b.frontZ);
        this.rig.rotation.set(0, b.ry, 0);
        if (!this.inCart) {
          this.pet.position.set(b.frontX + Math.sin(b.ry) * 0.9, 0, b.frontZ + Math.cos(b.ry) * 0.9);
          this.pet.rotation.set(0, b.ry, 0);
        }
      } else {
        this.rig.position.set(b.frontX, 0, b.frontZ);
        this.rig.rotation.set(0, b.ry, 0);
        this.pet.position.set(b.frontX + Math.sin(b.ry) * 0.8, 0, b.frontZ + Math.cos(b.ry) * 0.8);
        this.pet.rotation.set(0, b.ry, 0);
      }
    } else {
      this.pet.position.set(b.frontX, 0, b.frontZ);
      this.pet.rotation.set(0, b.ry, 0);
      if (this.blob) this.blob.visible = true;
    }
    if (this.benchBtn) this.benchBtn.textContent = '坐下休息';
    if (this.restEl) this.restEl.style.display = 'none';
    this.syncFirstPersonVis();
    this.pushWalkPresence(true);
    return true;
  };
  Game.prototype.toggleBenchSit = function () {
    if (this.seatedBench) return this.standUpBench();
    return this.sitOnBench();
  };
  Game.prototype.syncFirstPersonVis = function () {
    if (!this.firstPerson) {
      if (this.owner) this.owner.visible = true;
      if (this.pet) this.pet.visible = true;
      if (this.blob && !this.seatedBench) this.blob.visible = !(this.fly && this.fly.perch);
      return;
    }
    var ownerPov = !!(this.owner && (this.inCart || this.seatedBench));
    if (ownerPov) {
      if (this.owner) this.owner.visible = false;
      if (this.pet) this.pet.visible = true;
    } else {
      if (this.owner) this.owner.visible = true;
      if (this.pet) this.pet.visible = false;
      if (this.blob) this.blob.visible = false;
    }
  };
  Game.prototype.setFirstPerson = function (on) {
    this.firstPerson = !!on;
    if (this.firstPerson) {
      var ref = (this.owner && (this.inCart || this.seatedBench)) ? (this.seatedBench ? { rotation: { y: this.seatedBench.ry } } : this.rig) : this.ctl;
      if (ref && ref.rotation) this.yaw = ref.rotation.y + Math.PI;
      this.fpPitch = 0;
    }
    this.syncFirstPersonVis();
    if (this.camModeBtn) {
      this.camModeBtn.textContent = this.firstPerson ? '第三人稱' : '第一人稱';
      this.camModeBtn.style.background = this.firstPerson ? 'rgba(232,131,58,.9)' : 'rgba(30,26,22,.58)';
      if (this.camModeBtn.setAttribute) this.camModeBtn.setAttribute('data-cam-mode', this.firstPerson ? '1p' : '3p');
    }
    return this.firstPerson;
  };
  Game.prototype.toggleFirstPerson = function () {
    var next = this.setFirstPerson(!this.firstPerson);
    if (root.PetUI && root.PetUI.toast) root.PetUI.toast(next ? '已切換為第一人稱視角' : '已切換為第三人稱視角');
    return next;
  };
  Game.prototype.setBirdsHidden = function (hide) {
    this.birdsHidden = !!hide;
    if (this.world && this.world.setBirdsVisible) this.world.setBirdsVisible(!this.birdsHidden);
    saveBirdsHidden(this.birdsHidden);
    if (this.birdToggleBtn) {
      this.birdToggleBtn.textContent = this.birdsHidden ? '顯示鳥類' : '隱藏鳥類';
      this.birdToggleBtn.style.background = this.birdsHidden ? 'rgba(78,154,120,.9)' : 'rgba(30,26,22,.58)';
      if (this.birdToggleBtn.setAttribute) this.birdToggleBtn.setAttribute('data-birds-hidden', this.birdsHidden ? '1' : '0');
    }
    return this.birdsHidden;
  };
  Game.prototype.toggleBirdsHidden = function () {
    var next = this.setBirdsHidden(!this.birdsHidden);
    if (root.PetUI && root.PetUI.toast) root.PetUI.toast(next ? '已隱藏場景中的鳥類' : '已顯示場景中的鳥類');
    return next;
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
    var mag = Math.min(1, Math.sqrt(jx * jx + jy * jy)), act = 'idle', g = this.ctl, riding = this.owner && this.inCart, i;
    if (mag > 0.15 && this.seatedBench) this.standUpBench();
    var F = this.fly, bird = this.sp === 'bird' && !riding;
    if (this.seatedBench) {
      this.restSec += dt;
      if (this.restEl) this.restEl.textContent = '休息中 ' + fmt(this.restSec);
      if (this.owner && root.PetAvatar) {
        root.PetAvatar.animate(this.owner, this.ownA, dt, 'sit');
      }
      animatePet(this.pet, this.ps, dt, 'idle');
      if (this.mammal) {
        var PUs = this.pet.userData;
        for (i = 0; i < 4; i++) PUs.legs[i].rotation.x = i < 2 ? -1.2 : 1.2;
        PUs.upper.position.y = PUs.upperBase - PUs.leg * 0.7;
      }
      this.pet.userData.head.rotation.y = Math.sin(this.tt * 0.7) * 0.4;
      this.walkSec += dt;
    } else {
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
      var pr = riding ? 0.7 * this.cartK : 0.5 * this.pet.userData.scale + 0.2;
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
      var lookTarget = this.owner ? this.rig.position : this.camPos;
      if (riding) {
        if (this.mammal) {
          animatePet(this.pet, this.ps, dt, 'idle', this.camPos);
          var PU = this.pet.userData;
          for (i = 0; i < 4; i++) PU.legs[i].rotation.x = i < 2 ? -1.2 : 1.2;
          PU.upper.position.y = PU.upperBase - PU.leg * 0.7;
        } else animatePet(this.pet, this.ps, dt, 'idle', this.camPos);
        this.pet.userData.head.rotation.y = Math.sin(this.tt * 0.8) * 0.5;
        root.PetAvatar.animate(this.owner, this.ownA, dt, act === 'idle' ? 'idle' : 'push');
      } else {
        var flying = bird && F.alt > 0.15 && !F.perch;
        animatePet(this.pet, this.ps, dt, flying ? 'idle' : act, lookTarget);
        if (bird) {
          var WU = this.pet.userData;
          if (WU.wings) for (i = 0; i < WU.wings.length; i++) { var sd = i ? 1 : -1; WU.wings[i].rotation.z = flying ? sd * (0.9 + Math.sin(this.tt * 28) * 0.8) : sd * 0.05; }
          if (flying) { for (i = 0; i < 2; i++) WU.legs[i].rotation.x = 0.9; WU.upper.rotation.x = 0.35; }
        }
        if (!this.owner) this.walkSec += dt;
      }
      if (landing) { root.PetAvatar.animate(this.owner, this.ownA, dt, 'idle'); this.walkSec += dt; }
      this.blob.position.x = g.position.x; this.blob.position.z = g.position.z;
      if (bird) { var bs = Math.max(0.35, 1 - F.alt * 0.3); this.blob.scale.set(this.petBlobS.x * bs, this.petBlobS.y * bs, 1); this.blob.visible = !F.perch && !this.firstPerson; }
    }
    if (this.benchBtn) {
      var nearB = this.seatedBench || this.nearestBench(5.0);
      this.benchBtn.style.display = nearB ? '' : 'none';
      this.benchBtn.textContent = this.seatedBench ? '起身' : '坐下休息';
    }
    this.world.update(this.tt, dt);
    this.stepWalkPeers(dt, act);
    if (this.firstPerson) {
      this.syncFirstPersonVis();
      var ex, ey, ez;
      if (this.seatedBench) {
        if (this.owner) { ex = this.seatedBench.seatX; ey = 1.38; ez = this.seatedBench.seatZ; }
        else {
          var pU0 = this.pet.userData || {}, sc0 = pU0.scale || 1;
          ex = this.seatedBench.seatX; ey = this.seatedBench.seatY + Math.max(0.35, ((pU0.upperBase || 0.45) + (pU0.headBase || 0.25)) * sc0); ez = this.seatedBench.seatZ;
        }
      } else if (this.owner && this.inCart) {
        if (!this._tmpOw) this._tmpOw = new T.Vector3();
        var ow = this._tmpOw;
        if (this.rig && this.rig.updateMatrixWorld) this.rig.updateMatrixWorld(true);
        if (this.owner.getWorldPosition) this.owner.getWorldPosition(ow);
        else ow.copy(this.rig.position);
        ex = ow.x; ey = 1.52; ez = ow.z;
      } else {
        var pU1 = this.pet.userData || {}, sc1 = pU1.scale || 1;
        ex = g.position.x;
        ey = Math.max(0.45, ((pU1.upperBase || 0.45) + (pU1.headBase || 0.25)) * sc1 + (F ? F.alt : 0));
        ez = g.position.z;
      }
      var fpA = 1 - Math.exp(-dt * 16);
      this.camPos.x += (ex - this.camPos.x) * fpA;
      this.camPos.y += (ey - this.camPos.y) * fpA;
      this.camPos.z += (ez - this.camPos.z) * fpA;
      this.cam.position.copy(this.camPos);
      var ldx = -Math.sin(this.yaw) * Math.cos(this.fpPitch);
      var ldy = Math.sin(this.fpPitch);
      var ldz = -Math.cos(this.yaw) * Math.cos(this.fpPitch);
      this.cam.lookAt(this.camPos.x + ldx * 6, this.camPos.y + ldy * 6, this.camPos.z + ldz * 6);
    } else {
      var focus = this.seatedBench ? { x: this.seatedBench.seatX, z: this.seatedBench.seatZ } : g.position;
      var a = 1 - Math.exp(-dt * 4.5), dist = this.camDist(g, (this.seatedBench ? 5.6 : 8.5) * this.zoomScale), ph = this.pitch;
      var baseFh = 0.8 + (this.fly ? this.fly.alt * 0.5 : 0);
      var rawTy = baseFh + Math.sin(ph) * dist;
      var tx = focus.x + Math.sin(this.yaw) * Math.cos(ph) * dist, tz = focus.z + Math.cos(this.yaw) * Math.cos(ph) * dist, ty = Math.max(0.38, rawTy);
      var lookY = baseFh + Math.max(0, ty - rawTy);
      this.camPos.x += (tx - this.camPos.x) * a; this.camPos.z += (tz - this.camPos.z) * a; this.camPos.y += (ty - this.camPos.y) * a;
      this.cam.position.copy(this.camPos); this.cam.lookAt(focus.x, lookY, focus.z);
    }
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
    if (this.seatedBench) this.standUpBench();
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
    this.syncFirstPersonVis();
    this.pushWalkPresence(true);
  };
  var MAPC = {
    tree: null, rock: '#9a9aa0', log: '#7a5230', stump: '#8a5d36', pond: '#5fb8f0',
    bench: '#a8703a', lamp: '#3a3a42', bed: '#7a5230',
    gazebo: '#d96b43', windmill: '#c84b3b', cabin: '#8a5a32', camp: '#ff7840',
    picnic: '#e8684a', agility: '#3498db', kiosk: '#d9534f', playground: '#f1c40f',
    bridge: '#b87d44', fence: '#b88248', hay: '#e5bd5a', tower: '#5a7a4a', sign: '#c99352'
  };
  Game.prototype.mapInit = function () {
    var cv = document.createElement('canvas'), N = 440, x = cv.getContext('2d'), k = N / (2 * MAPR), w = this.world;
    cv.width = N; cv.height = N; this.mapK = k; this.mapBase = cv;
    function P(v) { return N / 2 + v * k; }
    x.fillStyle = w.ground; x.beginPath(); x.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2); x.fill();
    if (w.id === 'park') {
      x.strokeStyle = '#ecdcb8'; x.lineWidth = 3.2 * k;
      [11.5, 37.5, 67.5].forEach(function (rr) {
        x.beginPath(); x.arc(N / 2, N / 2, rr * k, 0, Math.PI * 2); x.stroke();
      });
      x.fillStyle = '#ecdcb8'; x.fillRect(P(-1.7), P(-92), 3.4 * k, 184 * k); x.fillRect(P(-92), P(-1.7), 184 * k, 3.4 * k);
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
    // Draw other online players walking on this map
    var pKeys = Object.keys(this.peers || {});
    for (var mpk = 0; mpk < pKeys.length; mpk++) {
      var pr = this.peers[pKeys[mpk]];
      if (!pr || !pr.root) continue;
      var rx = N / 2 + pr.root.position.x * k, rz = N / 2 + pr.root.position.z * k;
      x.fillStyle = '#4fc3f7'; x.strokeStyle = '#fff'; x.lineWidth = 2;
      x.beginPath(); x.arc(rx, rz, 6, 0, Math.PI * 2); x.fill(); x.stroke();
    }
  };
  var WALK_COL = 'petLobby', WALK_TTL = 90000;
  var WALK_DOC_IDS = { grass: 'WALKGRAS', forest: 'WALKFRST', park: 'WALKPARK' };
  function walkDocId(sceneId) {
    if (WALK_DOC_IDS[sceneId]) return WALK_DOC_IDS[sceneId];
    var clean = String(sceneId || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    while (clean.length < 4) clean += '0';
    return 'WALK' + clean; // Exact 8-char [A-Z0-9]{8} for Firestore petLobby rules
  }
  function walkDb() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function walkFieldDelete() {
    return root.firebase && root.firebase.firestore && root.firebase.firestore.FieldValue && typeof root.firebase.firestore.FieldValue.delete === 'function'
      ? root.firebase.firestore.FieldValue.delete() : null;
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function walkPetSummary(p) {
    if (!p) return null;
    if (root.PetSocial && root.PetSocial.petSummary) return root.PetSocial.petSummary(p);
    return { id: p.id || '', name: p.name || '', breedId: p.breedId || 'shiba', bcs: p.bcs || 5, muscle: p.muscle || 0, wear: p.wear || '', harness: !!(p.items && p.items.harness && p.equip && p.equip.harness) };
  }
  Game.prototype.startWalkPresence = function () {
    var self = this, d = walkDb();
    var S = root.PetUI && root.PetUI.state ? root.PetUI.state() : null;
    var o = S && S.owner;
    if (!d || !this.sceneId) return;
    var docId = walkDocId(this.sceneId);
    var docRef = d.collection(WALK_COL).doc(docId);
    try {
      this.walkUnsub = docRef.onSnapshot(function (snap) {
        if (self.state === 'closed' || self.state === 'done') return;
        var data = snap && snap.exists ? snap.data() : null;
        self.syncWalkPeers((data && data.members) || {});
      }, function (err) {
        if (typeof console !== 'undefined' && console.warn) console.warn('[walk] snapshot error:', err && (err.code || err.message || err));
      });
    } catch (e) {}
    if (!o || !o.friendCode) return;
    this.pushWalkPresence(true);
    this._walkHb = setInterval(function () {
      if (self.state !== 'play') return;
      self.pruneWalkPeers();
      if (self.hasWalkPeers() || Date.now() - (self._walkLastSent || 0) >= 60000) {
        self.pushWalkPresence(true);
      }
    }, 12000);
    this._onWalkUnload = function () { self.stopWalkPresence(); };
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('pagehide', this._onWalkUnload);
      window.addEventListener('beforeunload', this._onWalkUnload);
    }
  };
  Game.prototype.hasWalkPeers = function () {
    return !!(this.peers && Object.keys(this.peers).length > 0);
  };
  Game.prototype.pushWalkPresence = function (force) {
    var self = this, d = walkDb();
    var S = root.PetUI && root.PetUI.state ? root.PetUI.state() : null;
    var o = S && S.owner, p = this.petData ? this.petData() : null;
    if (!d || !o || !o.friendCode || !this.sceneId || this.state === 'closed' || this.state === 'done' || !this.rig) return;
    if (!force && !this.hasWalkPeers()) return;
    var now = Date.now();
    if (!force && now - this._walkLastSent < 700) {
      if (!this._walkTimer) {
        this._walkTimer = setTimeout(function () {
          self._walkTimer = 0;
          if (self.state === 'play') self.pushWalkPresence(true);
        }, 700 - (now - this._walkLastSent));
      }
      return;
    }
    this._walkLastSent = now;
    var rx = this.rig.position.x, rz = this.rig.position.z, rry = this.rig.rotation.y;
    var px = this.pet ? this.pet.position.x : rx, py = this.pet ? this.pet.position.y : 0, pz = this.pet ? this.pet.position.z : rz, pry = this.pet ? this.pet.rotation.y : rry;
    if (this.seatedBench) {
      rx = this.seatedBench.seatX; rz = this.seatedBench.seatZ; rry = this.seatedBench.ry;
    } else if (this.inCart && this.pet) {
      px = rx; py = this.seatY || 0.6; pz = rz; pry = rry;
    } else if (!this.owner && this.pet) {
      rx = px - Math.sin(pry) * 0.9;
      rz = pz - Math.cos(pry) * 0.9;
      rry = pry;
    }
    var act = this.seatedBench ? 'sit' : (this._lastWalkAct || 'idle');
    var goldTitle = (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '';
    var entry = {
      code: o.friendCode,
      name: o.name || '玩家',
      look: o.look || null,
      pet: walkPetSummary(p),
      x: round2(rx), z: round2(rz), ry: round2(rry),
      px: round2(px), py: round2(py), pz: round2(pz), pry: round2(pry),
      act: act,
      inCart: !!this.inCart,
      hasCart: !!this.opts.stroller,
      cartModel: this.opts.stroller ? (this.opts.model || 'stroller') : '',
      cartK: round2(this.cartK || 1),
      seatY: round2(this.seatY || 0.84),
      ageF: round2(this.ageF || 0.9),
      goldTitle: goldTitle,
      wave: (this._myWalkWave && now - this._myWalkWave.ts < 4000) ? this._myWalkWave : null,
      ts: now
    };
    this._walkLastPos = { x: entry.x, z: entry.z, px: entry.px, pz: entry.pz, act: entry.act, inCart: entry.inCart };
    var members = {}; members[o.friendCode] = entry;
    var docRef = d.collection(WALK_COL).doc(walkDocId(this.sceneId));
    try {
      // 頂層 ts 固定為 1（符合 Firestore petLobby 數值規則，同時避免觸發大廳 where('ts','>',now-45s) 串擾讀取）
      docRef.set({ kind: 'walk_shared', sceneId: this.sceneId, ts: 1, updatedAt: now, members: members }, { merge: true }).catch(function (err) {
        if (typeof console !== 'undefined' && console.warn) console.warn('[walk] write error:', err && (err.code || err.message || err));
      });
    } catch (e) {}
  };
  Game.prototype.stopWalkPresence = function () {
    if (this._walkTimer) { clearTimeout(this._walkTimer); this._walkTimer = 0; }
    if (this._walkHb) { clearInterval(this._walkHb); this._walkHb = 0; }
    if (this._onWalkUnload && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('pagehide', this._onWalkUnload);
      window.removeEventListener('beforeunload', this._onWalkUnload);
      this._onWalkUnload = null;
    }
    if (this.walkUnsub) { try { this.walkUnsub(); } catch (e) {} this.walkUnsub = null; }
    var d = walkDb();
    var S = root.PetUI && root.PetUI.state ? root.PetUI.state() : null;
    var o = S && S.owner;
    if (!d || !o || !o.friendCode || !this.sceneId) return;
    var docRef = d.collection(WALK_COL).doc(walkDocId(this.sceneId));
    var delVal = walkFieldDelete();
    var now = Date.now(), sid = this.sceneId;
    try {
      if (delVal && typeof docRef.update === 'function') {
        var patch = { ts: 1, updatedAt: now };
        patch['members.' + o.friendCode] = delVal;
        docRef.update(patch).catch(function () {
          var m = {}; m[o.friendCode] = { code: o.friendCode, left: true, ts: 0 };
          docRef.set({ kind: 'walk_shared', sceneId: sid, ts: 1, updatedAt: now, members: m }, { merge: true }).catch(function () {});
        });
      } else {
        var m2 = {}; m2[o.friendCode] = { code: o.friendCode, left: true, ts: 0 };
        docRef.set({ kind: 'walk_shared', sceneId: sid, ts: 1, updatedAt: now, members: m2 }, { merge: true }).catch(function () {});
      }
    } catch (e) {}
  };
  Game.prototype.updateWalkOnlineCount = function () {
    if (this.onlineEl) this.onlineEl.textContent = '線上 ' + (Object.keys(this.peers || {}).length + 1) + ' 人';
  };
  Game.prototype.showWalkPeerBubble = function (pr, text) {
    if (!pr || !root.PetAvatar || !root.PetAvatar.label) return;
    var host = pr.owner || pr.root;
    if (!host) return;
    if (pr.bub && pr.bub.parent && pr.bub.parent.remove) pr.bub.parent.remove(pr.bub);
    var b = root.PetAvatar.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 });
    if (b && b.position) b.position.y = pr.data && pr.data.goldTitle ? 2.66 : 2.35;
    if (b && host.add) host.add(b);
    pr.bub = b; pr.bubT = 2.5;
  };
  Game.prototype.wavePeer = function (kind) {
    if (!this.nearPeer) return;
    this._myWalkWave = { to: this.nearPeer.code, kind: kind || 'hi', ts: Date.now() };
    this.pushWalkPresence(true);
    if (root.PetUI && root.PetUI.toast) root.PetUI.toast('已向 ' + this.nearPeer.name + ' 打招呼！');
    var hostObj = this.owner || this.pet;
    if (hostObj && root.PetAvatar && root.PetAvatar.label) {
      if (this.meBub && hostObj.remove) hostObj.remove(this.meBub);
      var b = root.PetAvatar.label('嗨！', { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 });
      if (b && b.position) b.position.y = this.owner ? 2.55 : 1.4;
      if (b && hostObj.add) hostObj.add(b);
      this.meBub = b; this.meBubT = 2.2;
    }
  };
  Game.prototype.pruneWalkPeers = function () {
    var now = Date.now(), keys = Object.keys(this.peers || {}), changed = false;
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], pr = this.peers[k];
      if (!pr || !pr.data || now - (pr.data.ts || 0) >= WALK_TTL) {
        if (pr && pr.root && this.scene) this.scene.remove(pr.root);
        if (pr && pr.pet && pr.pet.parent) pr.pet.parent.remove(pr.pet);
        delete this.peers[k];
        changed = true;
      }
    }
    if (changed) this.updateWalkOnlineCount();
  };
  Game.prototype.syncWalkPeers = function (membersMap) {
    if (!this.scene || !root.PetAvatar || !I) return;
    var hadPeers = this.hasWalkPeers();
    var self = this, S = root.PetUI && root.PetUI.state ? root.PetUI.state() : null;
    var myCode = S && S.owner ? S.owner.friendCode : '';
    var now = Date.now(), seen = {};
    function peerSp(m) {
      if (!m || !m.pet) return 'dog';
      var br = root.PetCore && root.PetCore.breed ? root.PetCore.breed(m.pet.breedId) : null;
      return br ? br.sp : 'dog';
    }
    function buildPeerRigParts(pr, m) {
      var rG = pr.root;
      if (pr.owner && pr.owner.parent) pr.owner.parent.remove(pr.owner);
      if (pr.cart && pr.cart.parent) pr.cart.parent.remove(pr.cart);
      if (pr.shadow && pr.shadow.parent) pr.shadow.parent.remove(pr.shadow);
      var hasCart = !!(m.hasCart || m.inCart);
      var ks = Math.max(0.5, Number(m.cartK) || 1);
      var cart = null, handleZ = -0.85;
      if (hasCart && root.PetAvatar.stroller) {
        cart = root.PetAvatar.stroller(m.cartModel || 'stroller');
        if (cart) {
          if (cart.scale && cart.scale.setScalar) cart.scale.setScalar(ks);
          rG.add(cart);
          if (cart.userData && typeof cart.userData.handleZ === 'number') handleZ = cart.userData.handleZ;
        }
      }
      var ow = root.PetAvatar.build(m.look || null);
      if (I && I.enableShadows) I.enableShadows(ow, { cast: true, receive: true });
      pr.ownerLocalZ = cart ? (handleZ * ks - 0.35) : 0;
      ow.position.set(0, 0, pr.ownerLocalZ);
      rG.add(ow);
      var lb = root.PetAvatar.label(m.name || '玩家', { bg: 'rgba(30,26,22,.76)' });
      if (lb && lb.position) lb.position.y = 1.95;
      if (lb && ow.add) ow.add(lb);
      var sh = new T.Mesh(new T.CircleGeometry(cart ? 1 : 0.42, 18), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
      sh.rotation.x = -Math.PI / 2; sh.position.y = 0.04;
      if (cart) sh.scale.set(0.8 * ks, 1.3 * ks, 1);
      rG.add(sh);
      pr.cart = cart;
      pr.cartK = ks;
      pr.owner = ow;
      pr.label = lb;
      pr.shadow = sh;
    }
    function syncPeerPetParent(pr, m) {
      if (!pr.pet) return;
      var wantInCart = !!(pr.cart && m.inCart && m.act !== 'sit');
      var pU = pr.pet.userData || {}, psc = pU.scale || 1;
      var sp = peerSp(m), isMam = sp === 'dog' || sp === 'cat';
      pr.petIsMammal = isMam;
      if (wantInCart) {
        if (pr.pet.parent !== pr.root) {
          if (pr.pet.parent) pr.pet.parent.remove(pr.pet);
          pr.root.add(pr.pet);
        }
        var seatY = typeof m.seatY === 'number' && m.seatY > 0
          ? m.seatY
          : (((pr.cart.userData && pr.cart.userData.seatY) || 0.84) * (pr.cartK || 1) - (isMam ? 0.05 : 0));
        if (pU.tank) {
          pU.tank.visible = false;
          seatY = seatY - (pU.upperBase || 0.3) * psc * 0.35;
        }
        pr.pet.position.set(0, seatY, isMam ? 0.05 : 0.1);
        pr.pet.rotation.set(0, 0, 0);
        if (pr.petShadow) pr.petShadow.visible = false;
        pr.petInCart = true;
      } else {
        var wasInCart = !!pr.petInCart;
        if (pr.pet.parent !== self.scene) {
          if (pr.pet.parent) pr.pet.parent.remove(pr.pet);
          self.scene.add(pr.pet);
        }
        if (pU.tank) pU.tank.visible = true;
        if (pr.petShadow) pr.petShadow.visible = true;
        if (wasInCart) {
          pr.pet.position.set(m.px != null ? m.px : (m.x || 0) + 0.9, m.py || 0, m.pz != null ? m.pz : (m.z || 0) + 0.9);
          pr.pet.rotation.set(0, m.pry || 0, 0);
        }
        pr.petInCart = false;
      }
    }
    Object.keys(membersMap || {}).forEach(function (k) {
      var m = membersMap[k];
      if (!m || typeof m !== 'object') return;
      var code = m.code || k;
      if (!code || code === myCode || m.left) return;
      if (!m.ts || now - m.ts >= WALK_TTL) return;
      seen[code] = 1;
      var pr = self.peers[code];
      var ageF = typeof m.ageF === 'number' && m.ageF > 0 ? m.ageF : 0.9;
      var petSig = m.pet ? [m.pet.breedId, m.pet.name, m.pet.bcs, m.pet.wear, m.pet.harness ? 1 : 0, round2(ageF)].join('|') : '';
      var lookSig = JSON.stringify(m.look || {});
      var cartSig = (m.hasCart || m.inCart) ? [m.cartModel || 'stroller', round2(m.cartK || 1)].join('|') : '';
      if (!pr) {
        var rG = new T.Group();
        rG.position.set(m.x || 0, 0, m.z || 0); rG.rotation.y = m.ry || 0;
        self.scene.add(rG);
        pr = {
          code: code, name: m.name || '玩家', root: rG, owner: null, cart: null, cartK: 1, ownerLocalZ: 0,
          A: root.PetAvatar.newAnim(), label: null, shadow: null, lookSig: lookSig, cartSig: cartSig,
          pet: null, petShadow: null, petInCart: false, petIsMammal: true, petSig: '',
          ps: { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 },
          data: m, waveSeen: m.wave ? m.wave.ts : 0, waveT: 0, bub: null, bubT: 0
        };
        buildPeerRigParts(pr, m);
        self.peers[code] = pr;
      } else if (lookSig !== pr.lookSig || cartSig !== pr.cartSig) {
        pr.lookSig = lookSig; pr.cartSig = cartSig;
        buildPeerRigParts(pr, m);
      }
      if (root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite && pr.owner) {
        var gsp = root.PetLeaderboard.syncGoldSprite(pr.owner, m.goldTitle || '', 2.30);
        pr.root._goldTitleSp = gsp || pr.owner._goldTitleSp || null;
      }
      if (petSig !== pr.petSig) {
        if (pr.pet && pr.pet.parent) pr.pet.parent.remove(pr.pet);
        pr.pet = null; pr.petShadow = null; pr.petInCart = false;
        pr.petSig = petSig;
        if (m.pet) {
          var allCl = { normal: true, trend: true, gold: true, xmas: true };
          if (root.PetCore && root.PetCore.CLOTHES) Object.keys(root.PetCore.CLOTHES).forEach(function (ck) { allCl[ck] = true; });
          if (m.pet.wear) allCl[m.pet.wear] = true;
          var fakeP = { breedId: m.pet.breedId || 'shiba', bcs: m.pet.bcs || 5, muscle: m.pet.muscle || 0, wear: m.pet.wear || '', items: { harness: !!m.pet.harness, clothes: allCl }, equip: { harness: !!m.pet.harness } };
          var pg = I.buildPet(fakeP, ageF), pU = pg.userData || {}, psc = pU.scale || 1;
          if (I && I.enableShadows) I.enableShadows(pg, { cast: true, receive: true });
          pg.position.set(m.px != null ? m.px : (m.x || 0) + 0.9, m.py || 0, m.pz != null ? m.pz : (m.z || 0) + 0.9);
          pg.rotation.y = m.pry || 0;
          var psh = new T.Mesh(new T.CircleGeometry(0.45, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
          psh.rotation.x = -Math.PI / 2; psh.position.y = 0.03; psh.scale.set(1 / psc, 1.4 / psc, 1); pg.add(psh);
          if (m.pet.name && root.PetAvatar.label) {
            var plb = root.PetAvatar.label(m.pet.name, { h: 0.16 });
            if (plb && plb.position) plb.position.set(0, (pU.upperBase || 0.45) + (pU.headBase || 0.25) + (pU.hr || 0.2) + 0.35 / psc, 0);
            if (plb && plb.scale) plb.scale.set(plb.scale.x / psc, plb.scale.y / psc, 1);
            pg.add(plb);
          }
          self.scene.add(pg);
          pr.pet = pg; pr.petShadow = psh;
        }
      }
      syncPeerPetParent(pr, m);
      if (pr.owner) {
        if (m.act === 'sit') {
          pr.owner.position.set(0, 0.08, 0);
          if (pr.cart) pr.cart.position.set(1.15, 0, 0.5);
        } else {
          pr.owner.position.set(0, 0, pr.ownerLocalZ || 0);
          if (pr.cart) pr.cart.position.set(0, 0, 0);
        }
      }
      pr.data = m; pr.name = m.name || pr.name;
      if (m.wave && m.wave.ts > pr.waveSeen) {
        pr.waveSeen = m.wave.ts; pr.waveT = 2.0;
        self.showWalkPeerBubble(pr, '嗨！');
        if (m.wave.to === myCode && root.PetUI && root.PetUI.toast) root.PetUI.toast(pr.name + ' 在散步地圖向你打招呼！');
      }
    });
    Object.keys(this.peers).forEach(function (k) {
      if (seen[k]) return;
      var pr = self.peers[k];
      if (pr && pr.root) self.scene.remove(pr.root);
      if (pr && pr.pet && pr.pet.parent) pr.pet.parent.remove(pr.pet);
      delete self.peers[k];
    });
    this.updateWalkOnlineCount();
    if (!hadPeers && this.hasWalkPeers()) this.pushWalkPresence(true);
  };
  Game.prototype.stepWalkPeers = function (dt, myAct) {
    this._lastWalkAct = myAct || 'idle';
    if (this.meBubT > 0) {
      this.meBubT -= dt;
      if (this.meBubT <= 0 && this.meBub) {
        var hostObj = this.owner || this.pet;
        if (hostObj && hostObj.remove) hostObj.remove(this.meBub);
        this.meBub = null;
      }
    }
    var lp = this._walkLastPos, rg = this.rig, pt = this.pet;
    if (rg && (!lp || Math.abs(rg.position.x - lp.x) > 0.18 || Math.abs(rg.position.z - lp.z) > 0.18 || (pt && (Math.abs(pt.position.x - lp.px) > 0.18 || Math.abs(pt.position.z - lp.pz) > 0.18)) || lp.act !== this._lastWalkAct || lp.inCart !== !!this.inCart)) {
      this.pushWalkPresence(false);
    }
    var keys = Object.keys(this.peers || {}), nearest = null, bestD = 5.2;
    var myRef = (this.ctl && this.ctl.position) || (this.rig && this.rig.position) || { x: 0, z: 0 };
    for (var i = 0; i < keys.length; i++) {
      var pr = this.peers[keys[i]];
      if (!pr || !pr.root || !pr.data) continue;
      var m = pr.data, r = pr.root, ow = pr.owner || r;
      var dx = (m.x || 0) - r.position.x, dz = (m.z || 0) - r.position.z, d = Math.hypot(dx, dz);
      var ract = pr.waveT > 0 ? 'wave' : (m.act === 'sit' ? 'sit' : 'idle');
      if (pr.waveT > 0) pr.waveT = Math.max(0, pr.waveT - dt);
      if (d > 8) { r.position.x = m.x || 0; r.position.z = m.z || 0; }
      else if (d > 0.05) {
        var sp = Math.min(d * 4.5, RUN * 1.1);
        r.position.x += dx / d * sp * dt; r.position.z += dz / d * sp * dt;
        if (d > 0.12 && ract !== 'sit' && ract !== 'wave') ract = pr.cart ? 'push' : (d > 2.2 ? 'run' : 'walk');
      }
      var rdiff = (m.ry || 0) - r.rotation.y;
      while (rdiff > Math.PI) rdiff -= Math.PI * 2; while (rdiff < -Math.PI) rdiff += Math.PI * 2;
      r.rotation.y += rdiff * Math.min(1, dt * 8);
      if (root.PetAvatar && root.PetAvatar.animate) root.PetAvatar.animate(ow, pr.A, dt, ract);
      if (pr.bubT > 0) {
        pr.bubT -= dt;
        if (pr.bubT <= 0 && pr.bub) {
          if (pr.bub.parent && pr.bub.parent.remove) pr.bub.parent.remove(pr.bub);
          pr.bub = null;
        }
      }
      if (pr.pet) {
        if (pr.petInCart) {
          animatePet(pr.pet, pr.ps, dt, 'idle');
          var PU = pr.pet.userData;
          if (pr.petIsMammal && PU && PU.legs && PU.legs.length >= 4 && PU.upper) {
            for (var li = 0; li < 4; li++) PU.legs[li].rotation.x = li < 2 ? -1.2 : 1.2;
            PU.upper.position.y = PU.upperBase - (PU.leg || 0) * 0.7;
          }
          if (PU && PU.head) PU.head.rotation.y = Math.sin(this.tt * 0.8 + i) * 0.45;
        } else {
          var tpx = m.px != null ? m.px : r.position.x + 0.9, tpy = m.py || 0, tpz = m.pz != null ? m.pz : r.position.z + 0.9;
          var pdx = tpx - pr.pet.position.x, pdz = tpz - pr.pet.position.z, pd = Math.hypot(pdx, pdz);
          var pact = 'idle';
          if (pd > 8) { pr.pet.position.set(tpx, tpy, tpz); }
          else if (pd > 0.05) {
            var psp = Math.min(pd * 4.8, RUN * 1.2);
            pr.pet.position.x += pdx / pd * psp * dt; pr.pet.position.z += pdz / pd * psp * dt;
            if (pd > 0.15) pact = pd > 2.2 ? 'run' : 'walk';
          }
          pr.pet.position.y += (tpy - pr.pet.position.y) * Math.min(1, dt * 8);
          var pdiff = (m.pry || 0) - pr.pet.rotation.y;
          while (pdiff > Math.PI) pdiff -= Math.PI * 2; while (pdiff < -Math.PI) pdiff += Math.PI * 2;
          pr.pet.rotation.y += pdiff * Math.min(1, dt * 8);
          animatePet(pr.pet, pr.ps, dt, pact);
        }
      }
      var distMe = Math.hypot(r.position.x - myRef.x, r.position.z - myRef.z);
      if (distMe < bestD) { bestD = distMe; nearest = pr; }
    }
    this.nearPeer = nearest;
    if (this.peerBar) {
      if (nearest) {
        this.peerBar.style.display = 'flex';
        if (this.peerNameEl) this.peerNameEl.textContent = nearest.name;
        if (this.peerFriendBtn && root.PetSocial && root.PetSocial.hasFriend) {
          this.peerFriendBtn.style.display = root.PetSocial.hasFriend(nearest.code) ? 'none' : '';
        }
      } else {
        this.peerBar.style.display = 'none';
      }
    }
  };
  Game.prototype.endEarly = function () {
    var self = this, pts = Math.floor(50 * Math.min(this.sec, 600) / 600);
    var text = '已經玩了 ' + fmt(this.sec) + '，現在結束可得 ' + pts + ' 點開心。';
    if (root.PetAsk) root.PetAsk('要回家了嗎？', text, '回家').then(function (ok) { if (ok) self.finish(); });
    else if (confirm(text)) this.finish();
  };
  Game.prototype.finish = function () {
    if (this.state !== 'play') return;
    this.stopWalkPresence();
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
    this.stopWalkPresence();
    if (this.raf) cancelAnimationFrame(this.raf); this.state = 'closed';
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    if (this.onLbTitle) window.removeEventListener('petleaderboard:title', this.onLbTitle);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this._renderCtx && typeof this._renderCtx.dispose === 'function') this._renderCtx.dispose();
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow || ''; current = null;
    if (root.PetUI && root.PetUI.open) root.PetUI.open();
  };

  var current = null;
  function startGame(petId, opts) {
    if (current) return; current = new Game(petId, opts); current.ui();
  }
  root.PetPlay = { start: startGame, SCENES: SCENES, MAPR: MAPR, LIMIT: LIMIT, _Game: Game, _animatePet: animatePet, _walkDocId: walkDocId };
  })(typeof window !== 'undefined' ? window : globalThis);
