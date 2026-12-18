/* pet-lobby.js  椰林大廳：多人、讀書、餵食 */
(function (root) {
  'use strict';
  var T = null, I = null, AV = null;
  var WALK = 2.6, RUN = 5.4, BIKE = 10.2, NEAR = 3.2, BX = 33, BZ = 40;
  var SKY_PRESETS = [
    { key: 'auto', label: '實時天空', hour: null },
    { key: 'dawn', label: '清晨 06:30', hour: 6.5 },
    { key: 'noon', label: '正午 12:00', hour: 12.0 },
    { key: 'dusk', label: '黃昏 17:45', hour: 17.75 },
    { key: 'night', label: '夜晚 22:00', hour: 22.0 }
  ];
  var BIRDS_HIDE_KEY = 'ntuvm_hide_npc_birds';
  function getSavedBirdsHidden() {
    try { return !!(root.localStorage && root.localStorage.getItem(BIRDS_HIDE_KEY) === '1'); } catch (_) { return false; }
  }
  function saveBirdsHidden(hidden) {
    try { if (root.localStorage) root.localStorage.setItem(BIRDS_HIDE_KEY, hidden ? '1' : '0'); } catch (_) {}
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function inst(geo, mat, items) {
    var m = new T.InstancedMesh(geo, mat, items.length), d = new T.Object3D(), c = new T.Color();
    items.forEach(function (it, i) {
      d.position.set(it.x, it.y || 0, it.z); d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
      var s = it.s || 1; d.scale.set(it.sx || s, it.sy || s, it.sz || s); d.updateMatrix();
      m.setMatrixAt(i, d.matrix); c.set(it.c || '#ffffff'); m.setColorAt(i, c);
    });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false; return m;
  }
  function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

  function buildCampus() {
    var g = new T.Group(), obs = [], boxes = [], tables = [], r = rng(7), M = I.mesh, toon = I.toon, W = '#ffffff';
    var ground = new T.Mesh(new T.PlaneGeometry(160, 160), toon('#8fd06a')); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; g.add(ground);
    var road = new T.Mesh(new T.PlaneGeometry(7, 84), toon('#9a9ca3')); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 2); road.receiveShadow = true; g.add(road);
    var line = []; for (var z = -36; z < 42; z += 4) line.push({ x: 0, z: z, y: 0.03, sx: 0.15, sy: 1, sz: 1.8, c: '#f5f1e0' });
    g.add(inst(new T.BoxGeometry(1, 0.01, 1), toon(W), line));
    [-1, 1].forEach(function (sd) {
      var sw = new T.Mesh(new T.PlaneGeometry(3.2, 84), toon('#e6d3ae')); sw.rotation.x = -Math.PI / 2; sw.position.set(sd * 5.6, 0.025, 2); sw.receiveShadow = true; g.add(sw);
      var bk = new T.Mesh(new T.PlaneGeometry(1.4, 84), toon('#c97b5a')); bk.rotation.x = -Math.PI / 2; bk.position.set(sd * 3.9, 0.026, 2); bk.receiveShadow = true; g.add(bk);
    });
    var plaza = new T.Mesh(new T.CircleGeometry(9, 40), toon('#e6d3ae')); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.024, -27); plaza.receiveShadow = true; g.add(plaza);

    var trunks = [], rings = [], fronds = [], nuts = [], lobbyTrees = [];
    for (z = -22; z <= 38; z += 5) {
      [-1, 1].forEach(function (sd) {
        var x = sd * 7.6, h = 6.2 + r() * 0.8;
        trunks.push({ x: x, z: z, y: h / 2, sx: 1, sy: h, sz: 1, c: '#b8a58a' });
        for (var k = 1; k < 6; k++) rings.push({ x: x, z: z, y: h * k / 6, s: 1, c: '#9c8a70' });
        for (var f = 0; f < 9; f++) {
          var a = f / 9 * Math.PI * 2 + r() * 0.3;
          fronds.push({ x: x, z: z, y: h + 0.05, ry: a, rz: -0.35 - r() * 0.35, c: ['#3f9a45', '#4aa94e', '#358a3c'][f % 3] });
        }
        for (k = 0; k < 3; k++) nuts.push({ x: x + Math.cos(k * 2.1) * 0.22, z: z + Math.sin(k * 2.1) * 0.22, y: h - 0.2, s: 1, c: '#7a5a2a' });
        obs.push({ x: x, z: z, r: 0.5 });
        lobbyTrees.push({ x: x, z: z, r: 0.24, h: Math.min(4.2, h - 1.5) });
      });
    }
    g.add(inst(new T.CylinderGeometry(0.2, 0.28, 1, 8), toon(W), trunks));
    g.add(inst(new T.TorusGeometry(0.24, 0.04, 4, 10), toon(W), rings.map(function (q) { q.rx = Math.PI / 2; return q; })));
    var fg2 = new T.ConeGeometry(0.3, 2.6, 4); fg2.rotateZ(-Math.PI / 2); fg2.scale(1, 0.22, 1); fg2.translate(1.3, 0, 0);
    g.add(inst(fg2, toon(W), fronds));
    g.add(inst(new T.SphereGeometry(0.14, 8, 6), toon(W), nuts));

    var az = [];
    for (z = -20; z <= 38; z += 2.5) [-1, 1].forEach(function (sd) {
      if (Math.abs(((z + 22) % 5)) < 0.8) return;
      az.push({ x: sd * (7.6 + (r() - 0.5) * 0.4), z: z, y: 0.35, sx: 1.1, sy: 0.75, sz: 0.9, c: ['#ff7aa2', '#ff9ec0', '#f25c8a', '#ffffff'][Math.floor(r() * 4)] });
    });
    g.add(inst(new T.SphereGeometry(0.6, 10, 8), toon(W), az));

    var lib = new T.Group(); lib.position.set(0, 0, -38);
    lib.add(M(new T.BoxGeometry(34, 9, 8), '#efe0c4', 0, 4.5, 0, 1, 1, 1, 0.01));
    lib.add(M(new T.BoxGeometry(35, 0.8, 8.6), '#b4573b', 0, 9.2, 0));
    lib.add(M(new T.BoxGeometry(12, 13, 9), '#e9d6b6', 0, 6.5, 0.6, 1, 1, 1, 0.01));
    var roof = M(new T.ConeGeometry(7.6, 3.4, 4), '#b4573b', 0, 14.6, 0.6, 1, 1, 0.8); roof.rotation.y = Math.PI / 4; lib.add(roof);
    for (var ai = -2; ai <= 2; ai++) {
      lib.add(M(new T.BoxGeometry(1.6, 3.4, 0.2), '#6b4a3a', ai * 2.2, 1.9, 5.15));
      var arch = M(new T.CylinderGeometry(0.8, 0.8, 0.2, 16, 1, false, -Math.PI / 2, Math.PI), '#6b4a3a', ai * 2.2, 3.6, 5.15); arch.rotation.x = Math.PI / 2; lib.add(arch);
    }
    for (var wi = -7; wi <= 7; wi++) {
      if (Math.abs(wi) < 3) continue;
      for (var wr = 0; wr < 2; wr++) lib.add(M(new T.BoxGeometry(1.1, 1.6, 0.1), '#7fb3d9', wi * 2.2, 2.6 + wr * 3.4, 4.05));
    }
    for (var sti = 0; sti < 4; sti++) lib.add(M(new T.BoxGeometry(13 - sti * 0.6, 0.22, 1), '#d8c9ad', 0, 0.11 + sti * 0.22, 6.8 - sti * 0.5));
    g.add(lib); boxes.push({ x0: -17.5, x1: 17.5, z0: -42.5, z1: -32.2 });
    var lbl = AV.label('總圖書館', { h: 0.9 }); lbl.position.set(0, 10.6, -32.5); g.add(lbl);
    // 總圖前廣場多組討論室入口告示牌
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

    var fu = new T.Group(); fu.position.set(-11.5, 0, 28);
    fu.add(M(new T.CylinderGeometry(1.6, 1.8, 0.5, 20), '#b9b4aa', 0, 0.25, 0, 1, 1, 1, 0.03));
    [-0.75, 0.75].forEach(function (x) { fu.add(M(new T.BoxGeometry(0.34, 3.2, 0.34), '#d8d3c8', x, 2.1, 0, 1, 1, 1, 0.04)); });
    fu.add(M(new T.BoxGeometry(2.2, 0.3, 0.8), '#5a5550', 0, 3.85, 0, 1, 1, 1, 0.04));
    var roof2 = M(new T.ConeGeometry(1.5, 0.7, 4), '#4a4540', 0, 4.35, 0, 1, 1, 0.5); roof2.rotation.y = Math.PI / 4; fu.add(roof2);
    var bell = new T.Group(); bell.position.set(0, 3.65, 0);
    bell.add(M(new T.CylinderGeometry(0.28, 0.5, 0.9, 16, 1, true), toon('#8a6a2a', { side: T.DoubleSide }), 0, -0.5, 0, 1, 1, 1, 0.04));
    bell.add(M(new T.SphereGeometry(0.28, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#8a6a2a', 0, -0.06, 0));
    fu.add(bell); g.add(fu); obs.push({ x: -11.5, z: 28, r: 1.9 });
    var lb2 = AV.label('傅鐘', { h: 0.5 }); lb2.position.set(-11.5, 5.2, 28); g.add(lb2);

    var gate = new T.Group(); gate.position.set(0, 0, 43);
    [-6, 6].forEach(function (x) { gate.add(M(new T.BoxGeometry(1.4, 4.2, 1.4), '#d8cfc0', x, 2.1, 0, 1, 1, 1, 0.03)); obs.push({ x: x, z: 43, r: 1.1 }); });
    gate.add(M(new T.BoxGeometry(14, 0.6, 1.8), '#a35d3c', 0, 4.5, 0, 1, 1, 1, 0.03));
    g.add(gate);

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
      obs.push({ x: x, z: z, r: 1.35, table: true });
    }
    [[-15, -12], [-22, -12], [-15, -3], [-22, -3], [-15, 6], [-22, 6], [-15, 15], [-22, 15]].forEach(function (p, i) { addTable(p[0], p[1], i % 2 ? 0.08 : -0.06); });
    [[15, -8], [22, -8], [15, 2], [22, 2], [15, 12], [22, 12]].forEach(function (p, i) { addTable(p[0], p[1], i % 2 ? -0.05 : 0.1); });

    // 椰林大道與總圖廣場旁休憩長椅（坐下休息賞鳥看風景）
    var benches = [];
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
          x: x + lx * c + 0.06 * sn,
          z: z - lx * sn + 0.06 * c,
          ry: ry || 0,
          kind: 'bench',
          petX: x + lx * c + 1.25 * sn,
          petZ: z - lx * sn + 1.25 * c
        });
      });
      benches.push({ x: x, z: z, ry: ry || 0, seats: bSeats });
      obs.push({ x: x, z: z, r: 1.05, table: true });
    }
    [[-9.6, 12, Math.PI / 2], [9.6, 12, -Math.PI / 2], [-9.6, -18, Math.PI / 2], [9.6, -18, -Math.PI / 2]].forEach(function (bp) {
      addLobbyBench(bp[0], bp[1], bp[2]);
    });

    var tr = [], lv = [];
    [[-28, -18], [-28, 0], [-28, 18], [28, -15], [28, 6], [28, 22], [-18, 32], [17, 30], [-18, -22], [18, -22]].forEach(function (p) {
      var s = 1 + r() * 0.4;
      tr.push({ x: p[0], z: p[1], y: 1.2 * s, sx: s, sy: s, sz: s, c: '#7a5230' });
      lv.push({ x: p[0], z: p[1], y: 3.3 * s, sx: 2.4 * s, sy: 1.8 * s, sz: 2.4 * s, c: ['#4f9a45', '#5fae52'][Math.floor(r() * 2)] });
      obs.push({ x: p[0], z: p[1], r: 0.7 * s });
      lobbyTrees.push({ x: p[0], z: p[1], r: 0.35 * s, h: 2.4 * s });
    });
    g.add(inst(new T.CylinderGeometry(0.3, 0.4, 2.4, 8), toon(W), tr));
    g.add(inst(new T.SphereGeometry(1, 12, 10), toon(W), lv));
    var lamps = [];
    for (z = -20; z <= 36; z += 10) [-1, 1].forEach(function (sd) { lamps.push({ x: sd * 4.6, z: z + 2.5 }); obs.push({ x: sd * 4.6, z: z + 2.5, r: 0.25 }); });
    g.add(inst(new T.CylinderGeometry(0.06, 0.08, 3.2, 6), toon(W), lamps.map(function (l) { return { x: l.x, z: l.z, y: 1.6, c: '#34383f' }; })));
    g.add(inst(new T.SphereGeometry(0.24, 10, 8), new T.MeshBasicMaterial({ color: 0xfff1b0 }), lamps.map(function (l) { return { x: l.x, z: l.z, y: 3.3 }; })));

    // 椰林大廳野生鳥類 NPC 族群：小麻雀群（飛來飛去、落地、砂浴）、鴿子群、珠頸斑鳩、地瓜（黑冠麻鷺）、綠繡眼群、白頭翁群
    var birdSys = null;
    if (I && I.createWildBirds) {
      birdSys = I.createWildBirds({
        seed: 7709,
        avoid: obs,
        boxes: boxes,
        area: { shape: 'rect', x0: -28, x1: 28, z0: -28, z1: 35 },
        dustPatches: [
          { x: 10.6, z: 18.5, r: 1.45 },
          { x: -10.8, z: -6.5, r: 1.5 }
        ],
        floorZones: [
          { x: 0, z: 14, r: 6.5 },
          { x: 0, z: 0, r: 6.8 },
          { x: 0, z: -24, r: 7.5 },
          { x: -12, z: 19, r: 5.5 },
          { x: 12, z: 7, r: 6.0 },
          { x: -12, z: -15, r: 6.0 }
        ],
        counts: {
          sparrow: 12,
          pigeon: 8,
          spotted_dove: 6,
          night_heron: 3,
          white_eye: 9,
          bulbul: 7
        }
      });
      g.add(birdSys.group);
    }

    // 椰林大廳野生赤腹松鼠 NPC（在椰子樹幹與草地間穿梭、啃橡實、警戒甩尾）
    var squirrelSys = null;
    if (I && I.createWildSquirrels) {
      squirrelSys = I.createWildSquirrels({
        seed: 7723,
        count: 8,
        avoid: obs,
        boxes: boxes,
        area: { shape: 'rect', x0: -28, x1: 28, z0: -28, z1: 35 },
        zones: [
          { x: 9.8, z: 16, r: 5.5 },
          { x: -9.8, z: 10, r: 5.5 },
          { x: 9.8, z: -6, r: 5.5 },
          { x: -9.8, z: -14, r: 5.5 },
          { x: 0, z: 22, r: 6.0 }
        ],
        trees: lobbyTrees
      });
      g.add(squirrelSys.group);
    }

    var clouds = [];
    for (var ci = 0; ci < 7; ci++) {
      var cg = new T.Group(); cg.position.set(-60 + r() * 120, 26 + r() * 8, -60 + r() * 80);
      for (var j = 0; j < 3; j++) cg.add(M(new T.SphereGeometry(3 + r() * 2, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }), j * 3.2, r(), 0, 1.2, 0.7, 0.9));
      g.add(cg); clouds.push(cg);
    }
    var hasBirdNpcs = !!(birdSys && birdSys.birds && birdSys.birds.length);
    return {
      group: g, obs: obs, boxes: boxes, tables: tables, benches: benches, discussDoors: discussDoors,
      birdSys: birdSys, birds: birdSys ? birdSys.birds : [], dustPatches: birdSys ? birdSys.dustPatches : [],
      squirrelSys: squirrelSys, squirrels: squirrelSys ? squirrelSys.squirrels : [],
      hasBirdNpcs: hasBirdNpcs,
      setBirdsVisible: function (v) { return birdSys && birdSys.setVisible ? birdSys.setVisible(v) : !!v; },
      isBirdsVisible: function () { return birdSys && birdSys.isVisible ? birdSys.isVisible() : true; },
      update: function (t, dt) {
        clouds.forEach(function (c) { c.position.x += dt * 0.8; if (c.position.x > 80) c.position.x = -80; });
        bell.rotation.z = Math.sin(t * 0.8) * 0.04;
        if (birdSys) birdSys.update(t, dt);
        if (squirrelSys) squirrelSys.update(t, dt);
      }
    };
  }

  function petPose(g, S, dt, act, down) {
    root.PetPlay._animatePet(g, S, dt, act);
    var U = g.userData;
    S.dk = (S.dk || 0) + ((down ? 1 : 0) - (S.dk || 0)) * Math.min(1, dt * 5);
    if (S.dk > 0.01) {
      U.legs[0].rotation.x += -1.3 * S.dk; U.legs[1].rotation.x += -1.3 * S.dk;
      U.legs[2].rotation.x += 1.3 * S.dk; U.legs[3].rotation.x += 1.3 * S.dk;
      U.upper.position.y -= U.leg * 0.72 * S.dk;
    }
    S.ek = (S.ek || 0) + ((act === 'eat' ? 1 : 0) - (S.ek || 0)) * Math.min(1, dt * 6);
    if (S.ek > 0.01) {
      U.head.position.y = U.headBase - S.ek * U.th * 0.55;
      U.head.rotation.x += S.ek * (0.55 + Math.sin(S.t * 9) * 0.12);
      U.jaw.visible = true; U.jaw.scale.y = 0.01 + S.ek * (0.5 + 0.5 * Math.sin(S.t * 12));
    } else U.head.position.y = U.headBase;
  }

  function normIds(petIds) {
    var arr = Array.isArray(petIds) ? petIds : (petIds ? [petIds] : []);
    var out = [], seen = {};
    arr.forEach(function (id) {
      if (id && !seen[id]) { seen[id] = 1; out.push(id); }
    });
    return out;
  }

  function buildBikeMesh() {
    var bg = new T.Group(), M = I.mesh;
    var wheels = [], pedals = [];
    // 注意：騎車時 me.root.position.y = 0.14，因此世界地面 Y=0 對應局部座標 y = -0.14
    // 輪胎外徑 R = 0.258 + 0.042 = 0.30，軸心設於 y = 0.16 => 輪底 0.16 - 0.30 = -0.14 精準貼地！
    [-0.50, 0.60].forEach(function (wz) {
      var wg = new T.Group();
      wg.position.set(0, 0.16, wz);
      var tire = M(new T.TorusGeometry(0.258, 0.042, 8, 20), '#2d3138', 0, 0, 0);
      tire.rotation.y = Math.PI / 2;
      wg.add(tire);
      var rim = M(new T.TorusGeometry(0.228, 0.014, 6, 18), '#cfd6df', 0, 0, 0);
      rim.rotation.y = Math.PI / 2;
      wg.add(rim);
      var hub = M(new T.CylinderGeometry(0.028, 0.028, 0.09, 8), '#9da6b2', 0, 0, 0);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);
      for (var si = 0; si < 4; si++) {
        var spk = M(new T.BoxGeometry(0.010, 0.45, 0.010), '#d8dee8', 0, 0, 0);
        spk.rotation.x = (si / 4) * Math.PI;
        wg.add(spk);
      }
      bg.add(wg);
      wheels.push(wg);
    });

    // 台大單車車架：大盤(0,0.21,0.16)、坐墊立管頂(0,0.48,-0.03)、頭管(0,0.56,0.48)、後軸(0,0.16,-0.50)、前軸(0,0.16,0.60)
    var seatTube = M(new T.CylinderGeometry(0.022, 0.024, 0.34, 8), '#e8833a', 0, 0.345, 0.065);
    seatTube.rotation.x = -0.596; bg.add(seatTube);
    var downTube = M(new T.CylinderGeometry(0.024, 0.026, 0.48, 8), '#e8833a', 0, 0.385, 0.32);
    downTube.rotation.x = 0.74; bg.add(downTube);
    var topTube = M(new T.CylinderGeometry(0.020, 0.020, 0.50, 8), '#e8833a', 0, 0.50, 0.235);
    topTube.rotation.x = 1.33; bg.add(topTube);
    [-1, 1].forEach(function (sd) {
      var chainStay = M(new T.CylinderGeometry(0.014, 0.016, 0.66, 8), '#e8833a', sd * 0.052, 0.185, -0.17);
      chainStay.rotation.x = 1.495; bg.add(chainStay);
      var seatStay = M(new T.CylinderGeometry(0.013, 0.015, 0.57, 8), '#e8833a', sd * 0.052, 0.305, -0.255);
      seatStay.rotation.x = 1.036; bg.add(seatStay);
      var forkBlade = M(new T.CylinderGeometry(0.016, 0.020, 0.42, 8), '#e8833a', sd * 0.048, 0.36, 0.54);
      forkBlade.rotation.x = -0.291; bg.add(forkBlade);
    });

    // 龍頭立管＋橫把＋左右橡膠握套（精準對齊角色雙手掌心 (±0.192, 0.873, 0.404)！）＋金色車鈴
    var stem = M(new T.CylinderGeometry(0.020, 0.024, 0.33, 8), '#cfd6df', 0, 0.716, 0.442);
    stem.rotation.x = -0.238; bg.add(stem);
    var hbar = M(new T.CylinderGeometry(0.017, 0.017, 0.46, 10), '#cfd6df', 0, 0.873, 0.404);
    hbar.rotation.z = Math.PI / 2; bg.add(hbar);
    [-1, 1].forEach(function (sd) {
      var grip = M(new T.CylinderGeometry(0.026, 0.026, 0.15, 10), '#2d3138', sd * 0.195, 0.873, 0.404);
      grip.rotation.z = Math.PI / 2;
      bg.add(grip);
    });
    bg.add(M(new T.SphereGeometry(0.026, 8, 6), '#f5c542', 0.095, 0.902, 0.404));

    // 舒適坐墊（頂面 y=0.53 精準承托角色臀部）＋藤編前菜籃
    bg.add(M(new T.BoxGeometry(0.21, 0.06, 0.27), '#3a2c24', 0, 0.50, -0.03));
    bg.add(M(new T.BoxGeometry(0.30, 0.20, 0.24), '#c7a46c', 0, 0.66, 0.58));

    // 大盤曲柄與左右腳踏板：軸心 (0, 0.21, 0.16)、半徑 R = 0.10
    // 右踏板 (sd=-1, 對應 U.legs[0]) 位於 +0.10 (相位 0)；左踏板 (sd=+1, 對應 U.legs[1]) 位於 -0.10 (相位 π)
    var crank = new T.Group();
    crank.position.set(0, 0.21, 0.16);
    var ring = M(new T.CylinderGeometry(0.082, 0.082, 0.016, 12), '#7e8794', -0.055, 0, 0);
    ring.rotation.z = Math.PI / 2;
    crank.add(ring);
    [-1, 1].forEach(function (sd, idx) {
      var dir = idx === 0 ? 1 : -1; // idx=0 (右腳 sd=-1) -> +R; idx=1 (左腳 sd=+1) -> -R
      var arm = M(new T.BoxGeometry(0.018, 0.12, 0.024), '#aeb6c2', sd * 0.075, dir * 0.05, 0);
      crank.add(arm);
      var pd = M(new T.BoxGeometry(0.092, 0.024, 0.076), '#2a2e36', sd * 0.115, dir * 0.10, 0);
      crank.add(pd);
      pedals.push(pd);
    });
    bg.add(crank);
    bg.userData = { wheels: wheels, crank: crank, pedals: pedals };
    bg.visible = false;
    return bg;
  }

  function animateBikeMesh(bg, dt, speedMps, A) {
    if (!bg || !bg.visible || !bg.userData) return;
    var ud = bg.userData;
    var wStep = (speedMps / 0.30) * dt;
    if (ud.wheels) {
      for (var i = 0; i < ud.wheels.length; i++) ud.wheels[i].rotation.x += wStep;
    }
    if (ud.crank) {
      if (A && typeof A.bikePh === 'number') {
        ud.crank.rotation.x = A.bikePh;
      } else if (speedMps > 0.05) {
        ud.crank.rotation.x += wStep * 0.85;
      }
      if (ud.pedals) {
        for (var p = 0; p < ud.pedals.length; p++) ud.pedals[p].rotation.x = -ud.crank.rotation.x;
      }
    }
  }

  function Lobby(petIds, opts) {
    this.petIds = normIds(petIds);
    this.petId = this.petIds[0] || '';
    this.spawnId = (opts && opts.spawn) || '';
    this.keys = {}; this.jx = 0; this.jy = 0; this.yaw = 0; this.pitch = 0.42; this.zoomScale = 1; this.tt = 0;
    this.players = {}; this.state = 'load'; this.act = 'idle'; this.seat = null; this.sitMode = null; this.restT0 = 0;
    this.firstPerson = false; this.fpPitch = 0; this.birdsHidden = false;
    this.waveT = 0; this.prayT = 0; this.feedT = 0; this.feedTarget = null; this.studySec = 0;
    this.ridingBike = false; this.timeOverride = null; this.skyPresetIdx = 0; this.skySyncT = 0;
    this.curZone = '椰林大道'; this.speedKmh = 0; this.speedTrapCooldown = 0; this.speedTickets = 0;
    this.ntustWarnCooldown = 0; this.lastLantern = null; this.lastIncense = null; this.incenseCount = 0; this.prayedCount = 0; this.lastFortune = null;
    this.hospitalNpc = null; this.nearHospitalNpc = false; this.npcQuizOpen = false;
  }
  Lobby.prototype.setZoom = function (z) { this.zoomScale = clamp(z, 0.45, 2.0); };
  Lobby.prototype.S = function () { return root.PetUI.state(); };
  Lobby.prototype.petsData = function () {
    var S = this.S(), C = root.PetCore, list = [];
    this.petIds.forEach(function (id) {
      var p = C.findPet(S, id);
      if (p) list.push(p);
    });
    if (!list.length && S.pets && S.pets.length) list.push(S.pets[0]);
    return list;
  };
  Lobby.prototype.petData = function () {
    var list = this.petsData(), C = root.PetCore;
    var p = this.petId ? C.findPet(this.S(), this.petId) : null;
    if (!p || list.indexOf(p) < 0) { p = list[0] || null; if (p) this.petId = p.id; }
    return p;
  };
  Lobby.prototype.open = function (petIds) {
    if (petIds != null) {
      this.petIds = normIds(petIds);
      this.petId = this.petIds[0] || '';
    }
    var self = this, el = document.createElement('div');
    el.id = 'petLobbyRoot';
    el.style.cssText = 'position:fixed;inset:0;z-index:10001;background:#a9dcff;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif;touch-action:none;user-select:none;-webkit-user-select:none;overflow:hidden';
    var ld = document.createElement('div'); ld.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#24431c;font-size:16px;font-weight:600;background:linear-gradient(160deg,#cbeaff,#9fd88a)'; ld.textContent = this.spawnId === 'temple' ? '前往臺大土地公廟…' : '走進椰林大道…';
    el.appendChild(ld); this.ld = ld;
    this.el = el; document.body.appendChild(el); this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.kd = function (e) {
      if (self.paused || self.npcQuizOpen || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
      var k = e.key ? e.key.toLowerCase() : '';
      self.keys[k] = true;
      if (self.state === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (k === 'v') self.toggleFirstPerson();
        else if (k === 'b') self.toggleBike();
        else if (k === 'm') self.openCampusMap();
        else if (k === 'f' && self.nearHospitalNpc) self.interactHospitalNpc();
      }
    };
    this.ku = function (e) { self.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku);
    root.Pet3D.loadThree().then(function () {
      I = root.Pet3D._i(); T = I.T; AV = root.PetAvatar; self.build();
    }, function () { ld.textContent = '3D 載入失敗，請連線後再試'; setTimeout(function () { self.close(); }, 1800); });
  };
  Lobby.prototype.build = function () {
    var self = this, pets = this.petsData(), o = this.S().owner;
    if (!pets.length) { this.close(); return; }
    this.petIds = pets.map(function (p) { return p.id; });
    if (!this.petId || this.petIds.indexOf(this.petId) < 0) this.petId = this.petIds[0];
    var st = root.Pet3D.stage && root.Pet3D.stage(); if (st) st.setActive(false);
    this.ld.remove();
    this.ren = new T.WebGLRenderer({ antialias: true }); this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    this.el.appendChild(this.ren.domElement);
    var hasFullCampus = !!(root.PetCampus && root.PetCampus.buildCampus);
    this.scene = new T.Scene(); this.scene.background = new T.Color('#a9dcff');
    this.scene.fog = new T.Fog('#a9dcff', hasFullCampus ? 115 : 40, hasFullCampus ? 320 : 95);
    this.cam = new T.PerspectiveCamera(55, 1.6, 0.1, hasFullCampus ? 620 : 220);
    if (I && I.initSceneRendering) {
      this._renderCtx = I.initSceneRendering(this.ren, this.scene, { preset: 'outdoor', envMode: 'outdoor' });
      this.hemiLight = this._renderCtx.hemi;
      this.dirLight = this._renderCtx.key;
      this.rimLight = this._renderCtx.rim;
    } else {
      this.hemiLight = new T.HemisphereLight(0xffffff, 0xb8d89a, 1.15);
      this.scene.add(this.hemiLight);
      this.dirLight = new T.DirectionalLight(0xffffff, 1.3);
      this.dirLight.position.set(20, 40, 15);
      this.scene.add(this.dirLight);
    }
    this.world = hasFullCampus ? root.PetCampus.buildCampus(T, I, AV) : buildCampus();
    this.scene.add(this.world.group);
    var myGoldTitle = (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '';
    this.me = this.makeChar(o.name, o.look, pets, true, myGoldTitle);
    this.bikeMesh = buildBikeMesh();
    if (this.me && this.me.root && this.me.root.add) this.me.root.add(this.bikeMesh);
    this.initHospitalNpc();
    this.onLbTitle = function (ev) {
      var t = (ev && ev.detail && typeof ev.detail.title === 'string') ? ev.detail.title : ((root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '');
      if (self.me && self.me.root && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        root.PetLeaderboard.syncGoldSprite(self.me.root, t, 2.30);
      }
      if (root.PetSocial) self.sendPresence(true);
    };
    window.addEventListener('petleaderboard:title', this.onLbTitle);
    var sx = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 1.8), sz = 16 + Math.random() * 4, sry = Math.PI;
    if (this.spawnId && this.world && this.world.teleports) {
      for (var ti = 0; ti < this.world.teleports.length; ti++) {
        if (this.world.teleports[ti].id === this.spawnId) {
          sx = this.world.teleports[ti].x;
          sz = this.world.teleports[ti].z;
          sry = this.world.teleports[ti].ry != null ? this.world.teleports[ti].ry : Math.PI;
          break;
        }
      }
    }
    this.me.root.position.set(sx, 0, sz); this.me.root.rotation.y = sry;
    var n = this.me.pets.length;
    this.me.pets.forEach(function (mp, i) {
      var ring = Math.floor(i / 4), inRing = Math.min(4, n - ring * 4), slot = (i % 4) - (inRing - 1) / 2;
      var ang = sry + 2.4 + slot * 0.65, dist = 1.15 + ring * 0.85;
      mp.pet.position.set(sx + Math.sin(ang) * dist, 0, sz + Math.cos(ang) * dist);
      self.collide(mp.pet.position, 0.3 * ((mp.pet.userData && mp.pet.userData.scale) || 1) + 0.15, false);
    });
    this.yaw = sry + Math.PI;
    this.camPos = new T.Vector3(sx + Math.sin(this.yaw) * 7, 4, sz + Math.cos(this.yaw) * 7);
    if (this.world && this.world.zoneAt) this.curZone = this.world.zoneAt(sx, sz);
    this.hud(); this.resize();
    if (this.zoneEl && this.curZone) this.zoneEl.textContent = '📍 ' + this.curZone;
    this.updateSky(true);
    this.onResize = function () { self.resize(); }; window.addEventListener('resize', this.onResize);
    if (root.PetSocial) {
      this.unsub = root.PetSocial.joinLobby(function (list) { self.sync(list); });
      this.sendPresence(true);
      this.hb = setInterval(function () { self.sendPresence(true); }, 15000);
    }
    this.state = 'play'; this.last = 0;
    this.onFrame = function (ts) { self.frame(ts); }; this.raf = requestAnimationFrame(this.onFrame);
  };
  Lobby.prototype.makeChar = function (name, look, petList, mine, goldTitle) {
    var c = { root: AV.build(look), A: AV.newAnim(), lookSig: JSON.stringify(look || {}), petsSig: '', pets: [], pet: null };
    if (I && I.enableShadows) I.enableShadows(c.root, { cast: true, receive: true });
    this.scene.add(c.root);
    c.label = AV.label(name || '玩家', { bg: mine ? 'rgba(232,131,58,.9)' : 'rgba(30,26,22,.72)' }); c.label.position.y = 1.95; c.root.add(c.label);
    if (goldTitle && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
      root.PetLeaderboard.syncGoldSprite(c.root, goldTitle, 2.30);
    }
    var sh = new T.Mesh(new T.CircleGeometry(0.42, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; c.root.add(sh);
    this.setCharPets(c, petList);
    return c;
  };
  Lobby.prototype.setCharPets = function (c, petList) {
    var self = this, infos = Array.isArray(petList) ? petList : (petList ? [petList] : []);
    var sig = infos.map(function (info) {
      return info ? [info.id || '', info.name || '', info.breedId, info.bcs, info.muscle, info.wear, info.harness].join('|') : '';
    }).join('||');
    if (sig === c.petsSig && c.pets && c.pets.length === infos.length) return;
    var prevPos = (c.pets || []).map(function (mp) { return mp.pet ? mp.pet.position.clone() : null; });
    (c.pets || []).forEach(function (mp) { if (mp.pet) self.scene.remove(mp.pet); });
    c.petsSig = sig; c.pets = []; c.pet = null;
    infos.forEach(function (info, i) {
      if (!info) return;
      var allCl = { normal: true, trend: true, gold: true, xmas: true };
      if (root.PetCore && root.PetCore.CLOTHES) Object.keys(root.PetCore.CLOTHES).forEach(function (ck) { allCl[ck] = true; });
      if (info.wear) allCl[info.wear] = true;
      var fake = info.items ? info : { breedId: info.breedId, bcs: info.bcs || 5, muscle: info.muscle || 0, wear: info.wear || '', items: { harness: !!info.harness, clothes: allCl }, equip: { harness: !!info.harness } };
      var g = I.buildPet(fake, 0.9), U = g.userData || {}, sc = U.scale || 1;
      if (I && I.enableShadows) I.enableShadows(g, { cast: true, receive: true });
      var pos = prevPos[i];
      if (pos) g.position.copy(pos);
      else g.position.set(c.root.position.x - 0.9 - (i % 2) * 0.7, 0, c.root.position.z + 0.6 + Math.floor(i / 2) * 0.7);
      var ps = new T.Mesh(new T.CircleGeometry(0.5, 16), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2 }));
      ps.rotation.x = -Math.PI / 2; ps.position.y = 0.03; ps.scale.set(1 / sc, 1.4 / sc, 1); g.add(ps);
      var lb = null;
      if (info.name) {
        lb = AV.label(info.name, { h: 0.16 });
        lb.position.set(0, (U.upperBase || 0.45) + (U.headBase || 0.25) + (U.hr || 0.2) + 0.35 / sc, 0);
        if (lb.scale) lb.scale.set(lb.scale.x / sc, lb.scale.y / sc, 1);
        g.add(lb);
      }
      self.scene.add(g);
      c.pets.push({ id: info.id || '', name: info.name || '', pet: g, ps: { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 + (i % 5) * 0.7 }, label: lb });
    });
    c.pet = c.pets[0] ? c.pets[0].pet : null;
  };
  Lobby.prototype.resize = function () {
    if (!this.ren) return; var w = window.innerWidth, h = window.innerHeight;
    this.ren.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w / h < 1 ? 64 : 52; this.cam.updateProjectionMatrix();
  };
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    if (h > 0) return h + ' 小時 ' + m + ' 分';
    if (m > 0) return m + ' 分 ' + (s ? s + ' 秒' : '');
    return s + ' 秒';
  }
  function fmtShort(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    if (sec <= 0) return '0';
    if (sec < 60) return sec + 's';
    var m = Math.round(sec / 60);
    if (m < 60) return m + 'm';
    return (Math.round(m / 6) / 10) + 'h';
  }
  var STUDY_BOARD_COL = 'petLobby';
  var STUDY_BOARD_DOC_ID = 'STDBRD01'; // Exact 8-char [A-Z0-9]{8} for Firestore petLobby rules
  var STUDY_BOARD_CACHE_KEY = 'vetpet_study_board_v1';
  var STUDY_QUICK_SUBJECTS = ['獸醫病理學', '獸醫藥理學', '獸醫實驗診斷學', '獸醫普通疾病學', '獸醫傳染病學', '獸醫公共衛生學'];

  function studyDb() { return root.db && typeof root.db.collection === 'function' ? root.db : null; }
  function studyClean(t, n) { return String(t || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n || 240); }
  function loadBoardCache() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(STUDY_BOARD_CACHE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch (e) { return {}; }
  }
  function saveBoardCache(postsMap) {
    try { if (root.localStorage) root.localStorage.setItem(STUDY_BOARD_CACHE_KEY, JSON.stringify(postsMap || {})); } catch (e) {}
  }
  function normalizeBoardPosts(postsMap) {
    var list = [];
    var keys = Object.keys(postsMap || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], p = postsMap[k];
      if (!p || typeof p !== 'object' || p.deleted) continue;
      list.push({
        id: String(p.id || k),
        code: String(p.code || ''),
        name: studyClean(p.name || '同學', 20),
        goldTitle: studyClean(p.goldTitle || '', 24),
        day: String(p.day || ''),
        subjects: studyClean(p.subjects || '', 80),
        minutes: Math.max(0, Math.round(Number(p.minutes) || 0)),
        goalHours: Math.max(0, Math.round((Number(p.goalHours) || 0) * 10) / 10),
        achieved: !!p.achieved,
        text: studyClean(p.text || '', 240),
        likes: (p.likes && typeof p.likes === 'object') ? p.likes : {},
        ts: Number(p.ts) || 0
      });
    }
    list.sort(function (a, b) { return b.ts - a.ts; });
    return list;
  }
  function fmtPostTime(ts) {
    if (!ts) return '';
    var d = new Date(ts), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function publishStudyPost(S, entry) {
    var o = S && S.owner;
    var now = Date.now();
    var id = 'sp' + now.toString(36) + (root.PetCore && root.PetCore.rid ? root.PetCore.rid(4, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') : Math.random().toString(36).slice(2, 6).toUpperCase());
    var goldTitle = (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '';
    var post = {
      id: id,
      code: (o && o.friendCode) || 'LOCAL',
      name: studyClean((o && o.name) || '同學', 20),
      goldTitle: goldTitle,
      day: String(entry.day || (root.PetCore ? root.PetCore.dayKey(now) : '')),
      subjects: studyClean(entry.subjects || '綜合複習', 80),
      minutes: Math.max(0, Math.round(Number(entry.minutes) || 0)),
      goalHours: Math.max(0, Math.round((Number(entry.goalHours) || 0) * 10) / 10),
      achieved: !!entry.achieved,
      text: studyClean(entry.text || '', 240),
      likes: {},
      ts: now
    };
    var cache = loadBoardCache();
    cache[id] = post;
    saveBoardCache(cache);
    var d = studyDb();
    if (!d) return Promise.resolve({ ok: true, post: post, offline: true });
    var postsPatch = {}; postsPatch[id] = post;
    return d.collection(STUDY_BOARD_COL).doc(STUDY_BOARD_DOC_ID).set({
      kind: 'study_board',
      ts: 1,
      updatedAt: now,
      posts: postsPatch
    }, { merge: true }).then(function () {
      return { ok: true, post: post };
    }, function () {
      return { ok: true, post: post, offline: true };
    });
  }
  function toggleStudyPostLike(S, postId, curMap) {
    var o = S && S.owner;
    var myCode = (o && o.friendCode) || 'LOCAL';
    var cache = loadBoardCache();
    var p = (curMap && curMap[postId]) || cache[postId];
    if (!p) return Promise.resolve(false);
    var likes = Object.assign({}, p.likes || {});
    if (likes[myCode]) delete likes[myCode]; else likes[myCode] = 1;
    var updated = Object.assign({}, p, { likes: likes });
    cache[postId] = updated;
    saveBoardCache(cache);
    var d = studyDb();
    if (!d) return Promise.resolve(true);
    var now = Date.now(), patch = {};
    patch[postId] = updated;
    return d.collection(STUDY_BOARD_COL).doc(STUDY_BOARD_DOC_ID).set({
      kind: 'study_board',
      ts: 1,
      updatedAt: now,
      posts: patch
    }, { merge: true }).then(function () { return true; }, function () { return true; });
  }
  function deleteStudyPost(S, postId) {
    var cache = loadBoardCache();
    if (cache[postId]) { cache[postId].deleted = true; saveBoardCache(cache); }
    var d = studyDb();
    if (!d) return Promise.resolve(true);
    var now = Date.now(), patch = {};
    patch[postId] = { id: postId, deleted: true, ts: 0 };
    return d.collection(STUDY_BOARD_COL).doc(STUDY_BOARD_DOC_ID).set({
      kind: 'study_board',
      ts: 1,
      updatedAt: now,
      posts: patch
    }, { merge: true }).then(function () { return true; }, function () { return true; });
  }

  function openStudyStats(parentEl, S, liveSec, opts) {
    if (!parentEl || !root.PetCore || !root.PetCore.studyStats) return null;
    opts = opts || {};
    var old = parentEl.querySelector && parentEl.querySelector('#petStudyStatsModal');
    if (old) {
      if (old._cleanup) { try { old._cleanup(); } catch (e) {} }
      old.remove();
    }
    var C = root.PetCore;
    var nowTs = Date.now();
    var todayDk = C.dayKey(nowTs);
    var curDate = new Date(nowTs);
    var activeTab = opts.tab || 'stats'; // 'stats' | 'calendar' | 'board'
    var calYear = curDate.getFullYear(), calMonth = curDate.getMonth(); // 0..11
    var selDay = todayDk;
    var boardPostsMap = loadBoardCache();
    var boardUnsub = null;
    var shareDraft = null;

    function d(css, txt) { var e = document.createElement('div'); e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
    function stopInputKeys(el) {
      ['keydown', 'keyup', 'keypress', 'pointerdown'].forEach(function (ev) {
        el.addEventListener(ev, function (e) { e.stopPropagation(); });
      });
    }
    function saveState() {
      if (root.PetStore && root.PetStore.save) { try { root.PetStore.save(S); } catch (e) {} }
    }
    function notify(msg) {
      if (root.PetUI && root.PetUI.toast) root.PetUI.toast(msg);
    }
    function cleanup() {
      if (boardUnsub) { try { boardUnsub(); } catch (e) {} boardUnsub = null; }
    }
    function closeModal() {
      cleanup();
      mk.remove();
    }

    var mk = d('position:fixed;inset:0;z-index:10026;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    mk.id = 'petStudyStatsModal';
    mk._cleanup = cleanup;
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) closeModal(); });

    var card = d('background:#fff;color:#2b2620;border-radius:20px;padding:16px;width:min(460px,100%);max-height:90dvh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:12px;box-sizing:border-box');
    var hd = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
    var titleEl = d('font-size:18px;font-weight:800', '讀書分析與目標');
    hd.appendChild(titleEl);
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); closeModal(); });
    hd.appendChild(x); card.appendChild(hd);

    // 三分頁切換：統計分析 / 每日目標月曆 / 讀書交流版
    var tabBar = d('display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;background:#f4eee6;padding:4px;border-radius:14px');
    var tabBtns = {};
    [['stats', '統計分析'], ['calendar', '每日目標月曆'], ['board', '讀書交流版']].forEach(function (tb) {
      var b = document.createElement('button');
      b.textContent = tb[1];
      if (b.setAttribute) b.setAttribute('data-study-tab', tb[0]);
      b.style.cssText = 'border:0;border-radius:10px;padding:8px 4px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;transition:background .15s';
      b.addEventListener('click', function (e) { e.stopPropagation(); activeTab = tb[0]; renderBody(); });
      tabBtns[tb[0]] = b;
      tabBar.appendChild(b);
    });
    card.appendChild(tabBar);

    var bodyWrap = d('display:flex;flex-direction:column;gap:12px');
    card.appendChild(bodyWrap);

    var cl = document.createElement('button'); cl.textContent = '關閉';
    cl.style.cssText = 'border:0;border-radius:12px;padding:10px;font-size:15px;font-weight:700;background:#2b2620;color:#fff;cursor:pointer;font-family:inherit';
    cl.addEventListener('click', function (e) { e.stopPropagation(); closeModal(); });
    card.appendChild(cl);
    mk.appendChild(card);

    function openShareForDay(dk) {
      var sum = C.studyDaySummary(S, dk, liveSec || 0, Date.now());
      var subNames = sum.goals.map(function (g) { return g.subject; }).join('、');
      shareDraft = {
        day: dk,
        subjects: subNames || '綜合複習',
        minutes: sum.studiedMin,
        goalHours: sum.goalHours,
        achieved: sum.achieved,
        text: sum.achieved ? ('今天完成了 ' + (subNames || '每日讀書目標') + '，大家一起加油！') : ''
      };
      activeTab = 'board';
      renderBody();
    }

    function renderStatsTab() {
      var st = C.studyStats(S, Date.now(), liveSec || 0, 7);
      var todaySum = C.studyDaySummary(S, todayDk, liveSec || 0, Date.now());

      var grid = d('display:grid;grid-template-columns:1fr 1fr;gap:8px');
      function kpi(label, val, hi) {
        var box = d('border-radius:14px;padding:10px 12px;background:' + (hi ? '#e7f5ed' : '#fbf7f1') + ';border:1px solid ' + (hi ? '#b8e0ca' : '#ece4d8'));
        box.appendChild(d('font-size:12px;color:#7a6f64;font-weight:600', label));
        box.appendChild(d('font-size:17px;font-weight:800;margin-top:3px;color:' + (hi ? '#226b46' : '#2b2620'), val));
        return box;
      }
      grid.appendChild(kpi('平均專注時長', st.sessionsCount ? fmtDur(st.avgFocusSec) : '尚無紀錄', true));
      grid.appendChild(kpi('今日讀書', fmtDur(st.todaySec), false));
      grid.appendChild(kpi('近 7 天累計', fmtDur(st.weekSec), false));
      grid.appendChild(kpi('專注次數 / 最長', st.sessionsCount + ' 次・' + fmtDur(st.maxFocusSec), false));
      bodyWrap.appendChild(grid);

      // 今日目標進度摘要卡
      var gCard = d('border-radius:14px;padding:11px 12px;background:' + (todaySum.achieved ? '#e7f5ed' : '#fff8ec') + ';border:1px solid ' + (todaySum.achieved ? '#b8e0ca' : '#f0dcc0') + ';display:flex;flex-direction:column;gap:8px');
      var gTop = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
      gTop.appendChild(d('font-size:13px;font-weight:800;color:' + (todaySum.achieved ? '#226b46' : '#8c4e18'),
        todaySum.goals.length
          ? ('今日目標：' + todaySum.goalHours + ' 小時' + (todaySum.achieved ? '（已達成 🎉）' : '（進度 ' + todaySum.pct + '%）'))
          : '尚未設定今日讀書目標'));
      var gAct = document.createElement('button');
      gAct.textContent = todaySum.goals.length ? '分享到交流版' : '去月曆設定';
      gAct.style.cssText = 'border:0;border-radius:9px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;background:' + (todaySum.goals.length ? '#2e7d5b' : '#e8833a') + ';color:#fff;font-family:inherit';
      gAct.addEventListener('click', function (e) {
        e.stopPropagation();
        if (todaySum.goals.length) openShareForDay(todayDk);
        else { activeTab = 'calendar'; renderBody(); }
      });
      gTop.appendChild(gAct);
      gCard.appendChild(gTop);
      if (todaySum.goals.length) {
        var barBg = d('height:7px;background:rgba(0,0,0,.08);border-radius:99px;overflow:hidden');
        barBg.appendChild(d('height:100%;width:' + todaySum.pct + '%;background:' + (todaySum.achieved ? '#2e7d5b' : '#e8833a') + ';border-radius:99px'));
        gCard.appendChild(barBg);
        gCard.appendChild(d('font-size:12px;color:#6f655a', todaySum.goals.map(function (g) { return (g.done ? '✓ ' : '• ') + g.subject + ' ' + g.hours + 'h'; }).join('　')));
      }
      bodyWrap.appendChild(gCard);

      var chartBox = d('background:#fbf7f1;border:1px solid #ece4d8;border-radius:16px;padding:12px 10px 10px');
      chartBox.appendChild(d('font-size:13px;font-weight:700;color:#5a5045;margin-bottom:10px', '每日讀書時長長條圖'));
      var bars = d('display:grid;grid-template-columns:repeat(7,1fr);gap:6px;align-items:end;height:150px;padding-top:18px');
      var maxS = Math.max(60, st.maxDaySec || 0);
      st.days.forEach(function (dy, idx) {
        var isToday = idx === st.days.length - 1;
        var col = d('display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px');
        col.appendChild(d('font-size:10px;font-weight:700;color:' + (dy.sec > 0 ? '#226b46' : '#a89f94'), fmtShort(dy.sec)));
        var pct = dy.sec > 0 ? Math.max(8, Math.round(dy.sec / maxS * 100)) : 3;
        var bar = d('width:100%;max-width:30px;border-radius:7px 7px 3px 3px;height:' + pct + '%;background:' + (dy.sec > 0 ? (isToday ? '#3f8f63' : '#7ec49b') : '#e6dfd4'));
        if (bar.setAttribute) { bar.setAttribute('data-study-bar', dy.day); bar.setAttribute('data-sec', String(dy.sec)); }
        col.appendChild(bar);
        col.appendChild(d('font-size:11px;font-weight:' + (isToday ? '800' : '600') + ';color:' + (isToday ? '#226b46' : '#7a6f64'), isToday ? '今天' : dy.label));
        bars.appendChild(col);
      });
      chartBox.appendChild(bars);
      bodyWrap.appendChild(chartBox);
      bodyWrap.appendChild(d('font-size:12px;color:#8a7f72;text-align:center', '合併統計「房間書桌」與「椰林大廳」的讀書紀錄' + (liveSec >= 1 ? '（含本次進行中）' : '')));
    }

    function renderCalendarTab() {
      var calWrap = d('background:#fbf7f1;border:1px solid #ece4d8;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px');
      var nav = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
      function navBtn(txt, fn) {
        var b = document.createElement('button'); b.textContent = txt;
        b.style.cssText = 'border:0;border-radius:9px;padding:6px 10px;background:#ece4d8;color:#2b2620;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit';
        b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
        return b;
      }
      nav.appendChild(navBtn('‹ 上月', function () {
        calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } renderBody();
      }));
      nav.appendChild(d('font-size:15px;font-weight:800', calYear + ' 年 ' + (calMonth + 1) + ' 月'));
      nav.appendChild(navBtn('下月 ›', function () {
        calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } renderBody();
      }));
      calWrap.appendChild(nav);

      var wk = d('display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center');
      ['日', '一', '二', '三', '四', '五', '六'].forEach(function (w) {
        wk.appendChild(d('font-size:11px;font-weight:700;color:#8a7f72;padding:2px 0', w));
      });
      calWrap.appendChild(wk);

      var firstDay = new Date(calYear, calMonth, 1).getDay();
      var daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      var cells = d('display:grid;grid-template-columns:repeat(7,1fr);gap:4px');
      for (var pad = 0; pad < firstDay; pad++) cells.appendChild(d('height:42px'));

      for (var dayNum = 1; dayNum <= daysInMonth; dayNum++) {
        (function (dn) {
          var dk = calYear + '-' + (calMonth + 1 < 10 ? '0' : '') + (calMonth + 1) + '-' + (dn < 10 ? '0' : '') + dn;
          var sum = C.studyDaySummary(S, dk, liveSec || 0, Date.now());
          var isSel = dk === selDay, isTd = dk === todayDk;
          var cell = document.createElement('button');
          if (cell.setAttribute) cell.setAttribute('data-cal-day', dk);
          var bg = isSel ? '#2e7d5b' : (sum.achieved ? '#e1f4e8' : (sum.goals.length ? '#fff4e2' : '#fff'));
          var fg = isSel ? '#fff' : '#2b2620';
          var bd = isTd ? '2px solid #e8833a' : (isSel ? '2px solid #2e7d5b' : '1px solid #e9e1d5');
          cell.style.cssText = 'height:44px;border-radius:10px;border:' + bd + ';background:' + bg + ';color:' + fg + ';display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:2px;cursor:pointer;font-family:inherit;box-sizing:border-box';
          cell.appendChild(d('font-size:13px;font-weight:' + (isSel || isTd ? '800' : '600') + ';line-height:1.1', String(dn)));
          if (sum.goals.length) {
            var subTag = sum.achieved ? '✓達成' : (sum.goalHours + 'h');
            cell.appendChild(d('font-size:9px;font-weight:800;line-height:1;color:' + (isSel ? '#d9ffea' : (sum.achieved ? '#226b46' : '#c66d1b')), subTag));
          } else if (sum.studiedSec > 0) {
            cell.appendChild(d('font-size:9px;font-weight:700;line-height:1;color:' + (isSel ? '#d9ffea' : '#589b78'), fmtShort(sum.studiedSec)));
          }
          cell.addEventListener('click', function (e) { e.stopPropagation(); selDay = dk; renderBody(); });
          cells.appendChild(cell);
        })(dayNum);
      }
      calWrap.appendChild(cells);
      bodyWrap.appendChild(calWrap);

      // 選定日期目標面板
      var sum = C.studyDaySummary(S, selDay, liveSec || 0, Date.now());
      var det = d('background:#fff;border:1px solid #e8dfd2;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:10px');
      var detHd = d('display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap');
      detHd.appendChild(d('font-size:15px;font-weight:800', selDay + (selDay === todayDk ? '（今天）' : '') + ' 每日目標'));
      detHd.appendChild(d('font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:' + (sum.achieved ? '#e1f4e8' : '#f4eee6') + ';color:' + (sum.achieved ? '#226b46' : '#6f655a'),
        '已讀 ' + sum.studiedMin + ' 分鐘' + (sum.goalHours > 0 ? (' / 目標 ' + sum.goalHours + ' 小時' + (sum.achieved ? ' ✓' : '')) : '')));
      det.appendChild(detHd);

      // 目標清單
      var listBox = d('display:flex;flex-direction:column;gap:6px');
      if (!sum.goals.length) {
        listBox.appendChild(d('font-size:13px;color:#8a7f72;text-align:center;padding:6px 0', '這天還沒有設定科目目標，在下方新增吧！'));
      } else {
        sum.goals.forEach(function (g) {
          var row = d('display:flex;align-items:center;gap:8px;background:#fbf7f1;border:1px solid #ece4d8;border-radius:11px;padding:8px 10px');
          var chk = document.createElement('button');
          chk.textContent = g.done ? '✓' : '';
          chk.style.cssText = 'width:24px;height:24px;border-radius:7px;border:2px solid ' + (g.done ? '#2e7d5b' : '#c8bfb3') + ';background:' + (g.done ? '#2e7d5b' : '#fff') + ';color:#fff;font-weight:800;font-size:13px;cursor:pointer;flex:none;padding:0';
          chk.addEventListener('click', function (e) { e.stopPropagation(); C.toggleStudyGoal(S, selDay, g.id); saveState(); renderBody(); });
          row.appendChild(chk);
          row.appendChild(d('flex:1;font-size:14px;font-weight:700;' + (g.done ? 'text-decoration:line-through;color:#8a7f72' : ''), g.subject));
          row.appendChild(d('font-size:13px;font-weight:800;color:#b8611f;white-space:nowrap', g.hours + ' 小時'));
          var delB = document.createElement('button'); delB.textContent = '✕';
          delB.style.cssText = 'border:0;background:#f1ebe3;color:#8a7f72;border-radius:7px;width:24px;height:24px;font-size:12px;cursor:pointer;flex:none;padding:0';
          delB.addEventListener('click', function (e) { e.stopPropagation(); C.removeStudyGoal(S, selDay, g.id); saveState(); renderBody(); });
          row.appendChild(delB);
          listBox.appendChild(row);
        });
      }
      det.appendChild(listBox);

      // 快速點選科目
      var chips = d('display:flex;flex-wrap:wrap;gap:5px');
      var subInp = document.createElement('input');
      subInp.type = 'text'; subInp.placeholder = '輸入科目名稱（例：獸醫病理學）'; subInp.maxLength = 24;
      if (subInp.setAttribute) subInp.setAttribute('data-goal-subject-input', '1');
      subInp.style.cssText = 'flex:1;min-width:130px;padding:9px 10px;border:1px solid #dfd6c8;border-radius:10px;font-size:14px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit;box-sizing:border-box';
      stopInputKeys(subInp);

      STUDY_QUICK_SUBJECTS.forEach(function (sq) {
        var cb = document.createElement('button'); cb.textContent = sq;
        cb.style.cssText = 'border:1px solid #e6ddd0;background:#fff;color:#5a5045;border-radius:999px;padding:4px 9px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit';
        cb.addEventListener('click', function (e) { e.stopPropagation(); subInp.value = sq; });
        chips.appendChild(cb);
      });
      det.appendChild(chips);

      var formRow = d('display:flex;gap:6px;align-items:center;flex-wrap:wrap');
      formRow.appendChild(subInp);
      var hrInp = document.createElement('input');
      hrInp.type = 'number'; hrInp.step = '0.5'; hrInp.min = '0.1'; hrInp.max = '24'; hrInp.value = '1'; hrInp.placeholder = '小時';
      if (hrInp.setAttribute) hrInp.setAttribute('data-goal-hours-input', '1');
      hrInp.style.cssText = 'width:74px;padding:9px 8px;border:1px solid #dfd6c8;border-radius:10px;font-size:14px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit;text-align:center;box-sizing:border-box';
      stopInputKeys(hrInp);
      formRow.appendChild(hrInp);
      formRow.appendChild(d('font-size:12px;color:#6f655a;font-weight:700', '小時'));
      var addBtn = document.createElement('button'); addBtn.textContent = '新增目標';
      if (addBtn.setAttribute) addBtn.setAttribute('data-goal-add-btn', '1');
      addBtn.style.cssText = 'border:0;border-radius:10px;padding:9px 13px;background:#e8833a;color:#fff;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit';
      addBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var r = C.addStudyGoal(S, selDay, subInp.value, hrInp.value);
        if (!r.ok) { notify(r.msg); return; }
        saveState();
        notify('已新增 ' + selDay + ' 目標：' + r.item.subject + ' ' + r.item.hours + ' 小時');
        renderBody();
      });
      formRow.appendChild(addBtn);
      det.appendChild(formRow);

      var shareBtn = document.createElement('button');
      shareBtn.textContent = '分享這天讀書紀錄到讀書交流版';
      if (shareBtn.setAttribute) shareBtn.setAttribute('data-goal-share-btn', '1');
      shareBtn.style.cssText = 'border:0;border-radius:12px;padding:10px 12px;background:#2e7d5b;color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit';
      shareBtn.addEventListener('click', function (e) { e.stopPropagation(); openShareForDay(selDay); });
      det.appendChild(shareBtn);
      bodyWrap.appendChild(det);
    }

    function ensureBoardSubscription() {
      if (boardUnsub) return;
      var dbInst = studyDb();
      if (!dbInst) return;
      try {
        boardUnsub = dbInst.collection(STUDY_BOARD_COL).doc(STUDY_BOARD_DOC_ID).onSnapshot(function (snap) {
          if (snap && snap.exists) {
            var data = snap.data() || {};
            if (data.posts && typeof data.posts === 'object') {
              boardPostsMap = Object.assign({}, boardPostsMap, data.posts);
              saveBoardCache(boardPostsMap);
              if (activeTab === 'board') renderBoardFeedOnly();
            }
          }
        }, function () {});
      } catch (e) {}
    }

    var feedContainer = null;
    function renderBoardFeedOnly() {
      if (!feedContainer) return;
      feedContainer.innerHTML = '';
      var posts = normalizeBoardPosts(boardPostsMap);
      var myCode = (S && S.owner && S.owner.friendCode) || 'LOCAL';
      if (!posts.length) {
        feedContainer.appendChild(d('font-size:13px;color:#8a7f72;text-align:center;padding:18px 8px;background:#fbf7f1;border-radius:14px;border:1px dashed #dfd6c8', '還沒有人發文，成為第一個分享今日讀書成果的同學吧！'));
        return;
      }
      posts.forEach(function (p) {
        var item = d('background:#fbf7f1;border:1px solid #ece4d8;border-radius:14px;padding:11px 12px;display:flex;flex-direction:column;gap:6px');
        if (item.setAttribute) item.setAttribute('data-board-post', p.id);
        var topRow = d('display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap');
        var nameWrap = d('display:flex;align-items:center;gap:6px');
        nameWrap.appendChild(d('font-size:14px;font-weight:800;color:#2b2620', p.name));
        if (p.goldTitle) nameWrap.appendChild(d('font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:linear-gradient(135deg,#fff5b8,#ffd043);color:#4a2b00', '✦ ' + p.goldTitle));
        topRow.appendChild(nameWrap);
        topRow.appendChild(d('font-size:11px;color:#8a7f72', (p.day ? p.day + ' ・ ' : '') + fmtPostTime(p.ts)));
        item.appendChild(topRow);

        var badgeRow = d('display:flex;flex-wrap:wrap;gap:6px;align-items:center');
        badgeRow.appendChild(d('font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;background:#eaf3fb;color:#235789', '讀了 ' + (p.subjects || '綜合複習') + '・' + p.minutes + ' 分鐘'));
        if (p.achieved) {
          badgeRow.appendChild(d('font-size:12px;font-weight:800;padding:3px 9px;border-radius:999px;background:#dff4e7;color:#1f6f46', '✓ 已達成目標'));
        } else if (p.goalHours > 0) {
          badgeRow.appendChild(d('font-size:11px;font-weight:700;padding:3px 8px;border-radius:999px;background:#fff1dc;color:#a85b14', '目標 ' + p.goalHours + ' 小時'));
        }
        item.appendChild(badgeRow);

        if (p.text) {
          item.appendChild(d('font-size:14px;line-height:1.5;color:#2b2620;white-space:pre-wrap;word-break:break-word', p.text));
        }

        var foot = d('display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px');
        var likeCount = Object.keys(p.likes || {}).length;
        var likedMe = !!(p.likes && p.likes[myCode]);
        var likeBtn = document.createElement('button');
        likeBtn.textContent = (likedMe ? '已加油 👍 ' : '加油 👍 ') + likeCount;
        likeBtn.style.cssText = 'border:1px solid ' + (likedMe ? '#e8833a' : '#dfd6c8') + ';background:' + (likedMe ? '#fdeedd' : '#fff') + ';color:' + (likedMe ? '#b8611f' : '#6f655a') + ';border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
        likeBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          toggleStudyPostLike(S, p.id, boardPostsMap).then(function () {
            boardPostsMap = loadBoardCache();
            renderBoardFeedOnly();
          });
        });
        foot.appendChild(likeBtn);
        if (p.code === myCode) {
          var delP = document.createElement('button'); delP.textContent = '刪除';
          delP.style.cssText = 'border:0;background:none;color:#b84a3e;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;padding:4px 6px';
          delP.addEventListener('click', function (e) {
            e.stopPropagation();
            deleteStudyPost(S, p.id).then(function () {
              boardPostsMap = loadBoardCache();
              renderBoardFeedOnly();
              notify('已刪除貼文');
            });
          });
          foot.appendChild(delP);
        }
        item.appendChild(foot);
        feedContainer.appendChild(item);
      });
    }

    function renderBoardTab() {
      ensureBoardSubscription();
      var baseSum = C.studyDaySummary(S, selDay, liveSec || 0, Date.now());
      var draft = shareDraft || {
        day: selDay,
        subjects: baseSum.goals.map(function (g) { return g.subject; }).join('、') || '',
        minutes: baseSum.studiedMin,
        goalHours: baseSum.goalHours,
        achieved: baseSum.achieved,
        text: ''
      };
      shareDraft = null;

      var comp = d('background:#fff;border:1px solid #e8dfd2;border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px');
      if (comp.setAttribute) comp.setAttribute('data-study-board-composer', '1');
      comp.appendChild(d('font-size:14px;font-weight:800;color:#2b2620', '分享讀書成果到交流版'));

      var metaRow = d('display:flex;gap:6px;flex-wrap:wrap;align-items:center');
      var subF = document.createElement('input');
      subF.type = 'text'; subF.value = draft.subjects; subF.placeholder = '讀了什麼科目（例：病理學、藥理學）'; subF.maxLength = 80;
      if (subF.setAttribute) subF.setAttribute('data-board-subjects', '1');
      subF.style.cssText = 'flex:1;min-width:150px;padding:8px 10px;border:1px solid #dfd6c8;border-radius:10px;font-size:13px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit;box-sizing:border-box';
      stopInputKeys(subF);
      metaRow.appendChild(subF);

      var minF = document.createElement('input');
      minF.type = 'number'; minF.min = '0'; minF.max = '1440'; minF.value = String(draft.minutes || 0);
      if (minF.setAttribute) minF.setAttribute('data-board-minutes', '1');
      minF.style.cssText = 'width:70px;padding:8px 6px;border:1px solid #dfd6c8;border-radius:10px;font-size:13px;background:#fbf7f1;color:#2b2620;outline:none;text-align:center;font-family:inherit;box-sizing:border-box';
      stopInputKeys(minF);
      metaRow.appendChild(minF);
      metaRow.appendChild(d('font-size:12px;font-weight:700;color:#6f655a', '分鐘'));
      comp.appendChild(metaRow);

      var achRow = d('display:flex;align-items:center;gap:8px');
      var achChk = document.createElement('input');
      achChk.type = 'checkbox'; achChk.checked = !!draft.achieved;
      if (achChk.setAttribute) achChk.setAttribute('data-board-achieved', '1');
      achChk.style.cssText = 'width:16px;height:16px;accent-color:#2e7d5b;cursor:pointer';
      stopInputKeys(achChk);
      achRow.appendChild(achChk);
      achRow.appendChild(d('font-size:13px;font-weight:700;color:#226b46', '標記為「已達成今日目標」'));
      comp.appendChild(achRow);

      var txtF = document.createElement('textarea');
      txtF.rows = 3; txtF.maxLength = 240; txtF.value = draft.text || '';
      txtF.placeholder = '附上想分享的心得或鼓勵大家的話…';
      if (txtF.setAttribute) txtF.setAttribute('data-board-text', '1');
      txtF.style.cssText = 'width:100%;padding:9px 10px;border:1px solid #dfd6c8;border-radius:10px;font-size:14px;background:#fbf7f1;color:#2b2620;outline:none;font-family:inherit;resize:vertical;box-sizing:border-box';
      stopInputKeys(txtF);
      comp.appendChild(txtF);

      var postBtn = document.createElement('button'); postBtn.textContent = '發布分享';
      if (postBtn.setAttribute) postBtn.setAttribute('data-board-submit', '1');
      postBtn.style.cssText = 'border:0;border-radius:11px;padding:10px 14px;background:#2e7d5b;color:#fff;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit';
      postBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        var subVal = studyClean(subF.value, 80);
        var minVal = Math.max(0, Math.round(Number(minF.value) || 0));
        var msgVal = studyClean(txtF.value, 240);
        if (!subVal && !msgVal) { notify('請填寫讀書科目或心得文字'); return; }
        postBtn.disabled = true;
        publishStudyPost(S, {
          day: draft.day || selDay,
          subjects: subVal || '綜合複習',
          minutes: minVal,
          goalHours: draft.goalHours || 0,
          achieved: !!achChk.checked,
          text: msgVal
        }).then(function () {
          postBtn.disabled = false;
          txtF.value = '';
          boardPostsMap = loadBoardCache();
          renderBoardFeedOnly();
          notify('已分享到讀書交流版！');
        });
      });
      comp.appendChild(postBtn);
      bodyWrap.appendChild(comp);

      bodyWrap.appendChild(d('font-size:13px;font-weight:800;color:#5a5045', '大家的讀書打卡分享'));
      feedContainer = d('display:flex;flex-direction:column;gap:8px');
      if (feedContainer.setAttribute) feedContainer.setAttribute('data-study-board-feed', '1');
      bodyWrap.appendChild(feedContainer);
      renderBoardFeedOnly();
    }

    function renderBody() {
      Object.keys(tabBtns).forEach(function (k) {
        var on = k === activeTab;
        tabBtns[k].style.background = on ? '#fff' : 'transparent';
        tabBtns[k].style.color = on ? '#226b46' : '#6f655a';
        tabBtns[k].style.boxShadow = on ? '0 2px 6px rgba(0,0,0,.08)' : 'none';
      });
      bodyWrap.innerHTML = '';
      feedContainer = null;
      if (activeTab === 'calendar') renderCalendarTab();
      else if (activeTab === 'board') renderBoardTab();
      else renderStatsTab();
    }

    renderBody();
    parentEl.appendChild(mk);
    return mk;
  }

  function mkBtn(txt, css, fn) {
    var b = document.createElement('button'); b.textContent = txt;
    b.style.cssText = 'border:0;border-radius:16px;font-size:15px;font-weight:700;color:#fff;cursor:pointer;font-family:inherit;padding:12px 18px;box-shadow:0 4px 14px rgba(0,0,0,.25);' + (css || '');
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); }); return b;
  }
  Lobby.prototype.hud = function () {
    var self = this, el = this.el;
    var top = document.createElement('div');
    top.style.cssText = 'position:absolute;left:10px;right:10px;top:max(10px,env(safe-area-inset-top));padding:8px 8px 8px 14px;display:flex;align-items:center;gap:10px;background:rgba(30,26,22,.55);border-radius:18px;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);z-index:3';
    var tt = document.createElement('div'); tt.style.cssText = 'flex:1;min-width:0';
    var titleRow = document.createElement('div'); titleRow.style.cssText = 'font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    titleRow.textContent = (this.world && this.world.teleports) ? '臺大校總區・椰林大廳' : '椰林大廳';
    tt.appendChild(titleRow);
    var subRow = document.createElement('div'); subRow.style.cssText = 'display:flex;gap:8px;align-items:center;font-size:12px;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
    this.onlineEl = document.createElement('span'); this.onlineEl.textContent = '線上 1 人';
    this.zoneEl = document.createElement('span'); this.zoneEl.style.cssText = 'opacity:.92';
    this.zoneEl.textContent = '📍 椰林大道';
    if (this.zoneEl.setAttribute) this.zoneEl.setAttribute('data-campus-zone', '1');
    subRow.appendChild(this.onlineEl); subRow.appendChild(this.zoneEl);
    tt.appendChild(subRow);
    top.appendChild(tt);
    this.coinEl = document.createElement('div'); this.coinEl.style.cssText = 'font-weight:700;font-size:14px;background:rgba(255,255,255,.16);padding:6px 10px;border-radius:999px;white-space:nowrap'; top.appendChild(this.coinEl);
    top.appendChild(mkBtn('離開', 'background:rgba(255,255,255,.18);padding:8px 14px;box-shadow:none', function () { self.close(); }));
    el.appendChild(top);
    this.speedFlashEl = document.createElement('div');
    this.speedFlashEl.style.cssText = 'position:absolute;inset:0;background:#ffffff;opacity:0;pointer-events:none;transition:opacity .32s ease-out;z-index:8';
    el.appendChild(this.speedFlashEl);
    this.speedBadgeEl = document.createElement('div');
    this.speedBadgeEl.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 108px);font-size:13px;font-weight:800;background:rgba(30,26,22,.78);padding:6px 14px;border-radius:999px;pointer-events:none;display:none;z-index:4;white-space:nowrap;font-variant-numeric:tabular-nums';
    if (this.speedBadgeEl.setAttribute) this.speedBadgeEl.setAttribute('data-speed-trap-badge', '1');
    el.appendChild(this.speedBadgeEl);
    this.hint = document.createElement('div');
    this.hint.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 66px);font-size:13px;background:rgba(30,26,22,.55);padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;z-index:3';
    this.hint.textContent = ('ontouchstart' in window) ? '左下搖桿移動，右邊滑動轉視角' : 'WASD 移動，拖曳畫面轉視角';
    el.appendChild(this.hint);
    this.studyEl = document.createElement('div');
    this.studyEl.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 66px);font-size:15px;font-weight:700;background:rgba(63,143,99,.85);padding:8px 16px;border-radius:999px;pointer-events:none;display:none;z-index:3;font-variant-numeric:tabular-nums';
    el.appendChild(this.studyEl);

    var look = document.createElement('div'); look.style.cssText = 'position:absolute;inset:0;z-index:1;touch-action:none';
    el.appendChild(look);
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
        self.yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
        self.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, -0.65, 0.95);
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
    zbar.style.cssText = 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);display:flex;flex-direction:column;gap:6px;z-index:3';
    zbar.appendChild(mkBtn('＋', 'width:38px;height:38px;padding:0;border-radius:12px;background:rgba(30,26,22,.58);font-size:18px;box-shadow:none', function () { self.setZoom(self.zoomScale * 0.85); }));
    zbar.appendChild(mkBtn('－', 'width:38px;height:38px;padding:0;border-radius:12px;background:rgba(30,26,22,.58);font-size:18px;box-shadow:none', function () { self.setZoom(self.zoomScale * 1.18); }));
    el.appendChild(zbar);
    var trBar = document.createElement('div');
    trBar.style.cssText = 'position:absolute;right:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);z-index:3;display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;max-width:74vw';
    if (this.world && this.world.teleports) {
      this.mapBtn = mkBtn('🗺 地圖', 'padding:8px 11px;font-size:13px;border-radius:12px;background:rgba(43,124,211,.85);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.openCampusMap(); });
      if (this.mapBtn.setAttribute) this.mapBtn.setAttribute('data-campus-map-btn', '1');
      trBar.appendChild(this.mapBtn);
      this.skyBtn = mkBtn('☀ 實時', 'padding:8px 10px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.cycleTimeOverride(); });
      if (this.skyBtn.setAttribute) this.skyBtn.setAttribute('data-sky-mode-btn', '1');
      trBar.appendChild(this.skyBtn);
    }
    var tlBar = document.createElement('div');
    tlBar.style.cssText = 'position:absolute;left:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);display:flex;gap:6px;align-items:center;z-index:3';
    this.camModeBtn = mkBtn('第一人稱', 'padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.toggleFirstPerson(); });
    this.camModeBtn.title = '切換第一人稱 / 第三人稱視角 (V)';
    if (this.camModeBtn.setAttribute) { this.camModeBtn.setAttribute('data-cam-mode-btn', '1'); this.camModeBtn.setAttribute('data-cam-mode', '3p'); }
    tlBar.appendChild(this.camModeBtn);
    if (this.world && this.world.hasBirdNpcs) {
      this.birdToggleBtn = mkBtn('隱藏鳥類', 'padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.toggleBirdsHidden(); });
      this.birdToggleBtn.title = '隱藏或顯示場景中的鳥類 NPC';
      if (this.birdToggleBtn.setAttribute) { this.birdToggleBtn.setAttribute('data-bird-toggle-btn', '1'); this.birdToggleBtn.setAttribute('data-birds-hidden', '0'); }
      tlBar.appendChild(this.birdToggleBtn);
    }
    el.appendChild(tlBar);
    el.appendChild(trBar);
    if (this.world && this.world.hasBirdNpcs) this.setBirdsHidden(getSavedBirdsHidden());

    var zone = document.createElement('div'); zone.style.cssText = 'position:absolute;left:0;bottom:0;width:48%;height:48%;touch-action:none;z-index:2';
    var base = document.createElement('div'); base.style.cssText = 'position:absolute;left:24px;bottom:calc(30px + env(safe-area-inset-bottom));width:132px;height:132px;border-radius:50%;background:rgba(255,255,255,.2);border:2px solid rgba(255,255,255,.55)';
    var thumb = document.createElement('div'); thumb.style.cssText = 'position:absolute;left:37px;top:37px;width:58px;height:58px;border-radius:50%;background:rgba(255,255,255,.8)';
    base.appendChild(thumb); zone.appendChild(base); el.appendChild(zone);
    var act = false, pid = null;
    function move(e) {
      var rc = base.getBoundingClientRect(), cx = rc.left + rc.width / 2, cy = rc.top + rc.height / 2;
      var dx = e.clientX - cx, dy = e.clientY - cy, d = Math.sqrt(dx * dx + dy * dy), mx = 66, k = d > mx ? mx / d : 1; dx *= k; dy *= k;
      thumb.style.left = (37 + dx) + 'px'; thumb.style.top = (37 + dy) + 'px'; self.jx = dx / mx; self.jy = dy / mx;
    }
    zone.addEventListener('pointerdown', function (e) { act = true; pid = e.pointerId; zone.setPointerCapture(pid); move(e); e.preventDefault(); e.stopPropagation(); });
    zone.addEventListener('pointermove', function (e) { if (act && e.pointerId === pid) move(e); });
    function up(e) { if (e.pointerId !== pid) return; act = false; self.jx = 0; self.jy = 0; thumb.style.left = '37px'; thumb.style.top = '37px'; }
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);

    var side = document.createElement('div');
    side.style.cssText = 'position:absolute;right:14px;bottom:calc(30px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;align-items:flex-end;z-index:3';
    this.bikeBtn = mkBtn('🚲 騎單車', 'background:#d97b3e;min-width:96px;padding:10px 14px;font-size:14px', function () { self.toggleBike(); });
    if (this.bikeBtn.setAttribute) { this.bikeBtn.setAttribute('data-bike-btn', '1'); this.bikeBtn.setAttribute('data-bike-on', '0'); }
    this.discussBtn = mkBtn('討論室', 'background:#4a7c8c;min-width:96px', function () { self.openDiscussMenu(); });
    if (this.discussBtn.setAttribute) this.discussBtn.setAttribute('data-lobby-discuss', '1');
    this.statsBtn = mkBtn('讀書分析', 'background:#2e7d5b;min-width:96px', function () { self.openStudyStats(); });
    this.examBtn = mkBtn('歷屆考題', 'background:#2b7cd3;min-width:96px;display:none', function () { self.enterExamMode(); });
    if (this.examBtn.setAttribute) this.examBtn.setAttribute('data-study-exam-btn', '1');
    this.studyBtn = mkBtn('讀書', 'background:#3f8f63;min-width:96px', function () { self.toggleStudy(); });
    this.restBtn = mkBtn('坐下休息', 'background:#4e9a78;min-width:96px', function () { self.toggleRest(); });
    if (this.restBtn.setAttribute) this.restBtn.setAttribute('data-lobby-rest-btn', '1');
    this.feedBtn = mkBtn('餵寵物', 'background:#e8833a;min-width:96px', function () { self.feedMenu(); });
    side.appendChild(this.bikeBtn); side.appendChild(this.discussBtn); side.appendChild(this.statsBtn); side.appendChild(this.examBtn); side.appendChild(this.feedBtn); side.appendChild(this.restBtn); side.appendChild(this.studyBtn); el.appendChild(side);

    // 臺大土地公廟＆放天燈靠近互動條（置於上方中央空曠區，完全避開頂部按鈕列、左下搖桿與右側按鈕）
    this.templeBar = document.createElement('div');
    this.templeBar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 156px);display:none;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:center;gap:10px;z-index:6;max-width:calc(100vw - 20px);pointer-events:auto';
    if (this.templeBar.setAttribute) this.templeBar.setAttribute('data-temple-bar', '1');
    this.incenseBtn = mkBtn('🕯 點香拜拜', 'background:#b8451e;padding:10px 15px;font-size:14px;white-space:nowrap;flex:none;touch-action:manipulation', function () { self.lightIncense(); });
    if (this.incenseBtn.setAttribute) this.incenseBtn.setAttribute('data-temple-incense-btn', '1');
    this.prayBtn = mkBtn('🙏 拜拜求籤', 'background:#c8342b;padding:10px 15px;font-size:14px;white-space:nowrap;flex:none;touch-action:manipulation', function () { self.openTempleModal(); });
    if (this.prayBtn.setAttribute) this.prayBtn.setAttribute('data-temple-pray-btn', '1');
    this.lanternBtn = mkBtn('🏮 放天燈', 'background:#e07b24;padding:10px 15px;font-size:14px;white-space:nowrap;flex:none;touch-action:manipulation', function () { self.openLanternModal(); });
    if (this.lanternBtn.setAttribute) this.lanternBtn.setAttribute('data-lantern-btn', '1');
    this.templeBar.appendChild(this.incenseBtn);
    this.templeBar.appendChild(this.prayBtn);
    this.templeBar.appendChild(this.lanternBtn);
    el.appendChild(this.templeBar);

    this.npcBar = document.createElement('div');
    this.npcBar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 156px);display:none;flex-direction:row;flex-wrap:nowrap;align-items:center;justify-content:center;gap:12px;z-index:6;max-width:calc(100vw - 24px);pointer-events:auto';
    if (this.npcBar.setAttribute) this.npcBar.setAttribute('data-hospital-npc-bar', '1');
    this.npcInteractBtn = mkBtn('互動', 'background:#2e7d5b;padding:10px 22px;font-size:15px;white-space:nowrap;flex:none;touch-action:manipulation', function () { self.interactHospitalNpc(); });
    if (this.npcInteractBtn.setAttribute) this.npcInteractBtn.setAttribute('data-hospital-npc-interact', '1');
    this.npcBar.appendChild(this.npcInteractBtn);
    el.appendChild(this.npcBar);

    // 走到總圖附近顯示多組總圖討論室入口按鈕，點任何一顆皆開啟總圖討論室大廳選單
    this.libDiscussBar = document.createElement('div');
    this.libDiscussBar.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(120px + env(safe-area-inset-bottom));display:none;flex-direction:column;align-items:center;gap:6px;z-index:3';
    if (this.libDiscussBar.setAttribute) this.libDiscussBar.setAttribute('data-lib-discuss-bar', '1');
    var libCap = document.createElement('div');
    libCap.style.cssText = 'font-size:12px;font-weight:700;background:rgba(30,36,42,.72);padding:4px 12px;border-radius:999px;white-space:nowrap';
    libCap.textContent = '總圖討論室區（點選進入總圖討論室大廳）';
    var libRow = document.createElement('div');
    libRow.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:92vw';
    ['1F 討論室', '2F 討論室', '3F 討論室', 'B1 討論室'].forEach(function (label) {
      var dbBtn = mkBtn(label, 'background:#3f7a8c;padding:9px 12px;font-size:13px', function () { self.openDiscussMenu(); });
      if (dbBtn.setAttribute) dbBtn.setAttribute('data-lib-discuss-btn', label);
      libRow.appendChild(dbBtn);
    });
    this.libDiscussBar.appendChild(libCap);
    this.libDiscussBar.appendChild(libRow);
    el.appendChild(this.libDiscussBar);
    this.near = document.createElement('div');
    this.near.style.cssText = 'position:absolute;left:50%;transform:translateX(-50%);bottom:calc(190px + env(safe-area-inset-bottom));display:none;flex-direction:column;align-items:center;gap:8px;z-index:3';
    this.nearName = document.createElement('div'); this.nearName.style.cssText = 'font-size:13px;background:rgba(30,26,22,.6);padding:5px 12px;border-radius:999px;white-space:nowrap';
    var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px';
    row.appendChild(mkBtn('打招呼', 'background:#f07aa0', function () { self.wave('hi'); }));
    var byeBtn = mkBtn('說掰掰', 'background:#f09c5a', function () { self.wave('bye'); });
    if (byeBtn.setAttribute) byeBtn.setAttribute('data-lobby-bye-btn', '1');
    row.appendChild(byeBtn);
    row.appendChild(mkBtn('交流', 'background:#4aa3df', function () { if (self.nearP && root.PetSocial) root.PetSocial.openChat(self.nearP.code, self.nearP.name); }));
    row.appendChild(mkBtn('對戰', 'background:#e04868', function () { if (self.nearP && root.PetBattle && root.PetBattle.openCreate) root.PetBattle.openCreate({ targetCode: self.nearP.code, targetName: self.nearP.name }); }));
    this.near.appendChild(this.nearName); this.near.appendChild(row); el.appendChild(this.near);
    this.updCoins();
  };
  Lobby.prototype.updCoins = function () { if (this.coinEl) this.coinEl.textContent = this.S().coins + ' 金幣'; };
  Lobby.prototype.toast = function (t) { if (root.PetUI) root.PetUI.toast(t); };

  Lobby.prototype.nearestSeat = function (opts) {
    opts = opts || {};
    var me = this.me.root.position, best = null, bd = 1e9, taken = {};
    for (var k in this.players) { var pl = this.players[k]; if (pl.data.seat) taken[pl.data.seat] = 1; }
    this.world.tables.forEach(function (t, ti) {
      t.seats.forEach(function (s, si) {
        var id = ti + '-' + si; if (taken[id]) return;
        var dx = s.x - me.x, dz = s.z - me.z, d = dx * dx + dz * dz;
        if (d < bd) { bd = d; best = { s: s, id: id }; }
      });
    });
    if (opts.allowBench && this.world.benches) {
      this.world.benches.forEach(function (bn, bi) {
        bn.seats.forEach(function (s, si) {
          var id = 'b' + bi + '-' + si; if (taken[id]) return;
          var dx = s.x - me.x, dz = s.z - me.z, d = dx * dx + dz * dz;
          if (d < bd) { bd = d; best = { s: s, id: id }; }
        });
      });
    }
    var limit = opts.allowBench ? 49 : 36;
    return best && bd < limit ? best : null;
  };
  Lobby.prototype.toggleStudy = function () {
    if (this.seat) {
      if (this.sitMode === 'rest') {
        if (this.seat.s && this.seat.s.kind === 'bench') {
          this.toast('長椅適合休息，走到木桌旁邊再按讀書');
          return;
        }
        this.sitMode = 'study';
        this.restT0 = 0;
        if (this.sitting) this.studyT0 = Date.now();
        this.studyBtn.textContent = '起來';
        if (this.restBtn) this.restBtn.textContent = '坐下休息';
        if (this.examBtn) this.examBtn.style.display = '';
        this.toast('切換為讀書模式');
        this.sendPresence(true);
        return;
      }
      this.standUp(); return;
    }
    var b = this.nearestSeat();
    if (!b) { this.toast('走到木桌旁邊再按讀書'); return; }
    if (this.ridingBike) this.setBike(false, true);
    this.seat = b; this.sitMode = 'study'; this.auto = { x: b.s.x, z: b.s.z, ry: b.s.ry };
    this.studyBtn.textContent = '起來';
    if (this.restBtn) this.restBtn.textContent = '坐下休息';
    if (this.examBtn) this.examBtn.style.display = '';
    this.sendPresence(true);
  };
  Lobby.prototype.toggleRest = function () {
    if (this.seat) {
      if (this.sitMode === 'rest') { this.standUp(); return; }
      // 從讀書中改為純休息
      var sec = this.saveLobbyStudy();
      this.sitMode = 'rest';
      this.restT0 = Date.now();
      this.studyBtn.textContent = '讀書';
      if (this.restBtn) this.restBtn.textContent = '起身';
      if (this.examBtn) this.examBtn.style.display = 'none';
      this.toast(sec >= 1 ? ('已結束讀書（' + fmtDur(sec) + '），坐下休息中') : '改為坐下休息');
      this.sendPresence(true);
      return;
    }
    var b = this.nearestSeat({ allowBench: true });
    if (!b) { this.toast('走到木桌或長椅旁邊再按坐下休息'); return; }
    if (this.ridingBike) this.setBike(false, true);
    this.seat = b; this.sitMode = 'rest'; this.auto = { x: b.s.x, z: b.s.z, ry: b.s.ry };
    this.studyBtn.textContent = '讀書';
    if (this.restBtn) this.restBtn.textContent = '起身';
    if (this.examBtn) this.examBtn.style.display = 'none';
    this.sendPresence(true);
  };
  Lobby.prototype.setFirstPerson = function (on) {
    this.firstPerson = !!on;
    if (this.firstPerson && this.me && this.me.root) {
      this.yaw = this.me.root.rotation.y + Math.PI;
      this.fpPitch = 0;
    }
    if (this.me && this.me.root) this.me.root.visible = !this.firstPerson;
    if (this.camModeBtn) {
      this.camModeBtn.textContent = this.firstPerson ? '第三人稱' : '第一人稱';
      this.camModeBtn.style.background = this.firstPerson ? 'rgba(232,131,58,.9)' : 'rgba(30,26,22,.58)';
      if (this.camModeBtn.setAttribute) this.camModeBtn.setAttribute('data-cam-mode', this.firstPerson ? '1p' : '3p');
    }
    return this.firstPerson;
  };
  Lobby.prototype.toggleFirstPerson = function () {
    var next = this.setFirstPerson(!this.firstPerson);
    this.toast(next ? '已切換為第一人稱視角' : '已切換為第三人稱視角');
    return next;
  };
  Lobby.prototype.setBirdsHidden = function (hide) {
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
  Lobby.prototype.toggleBirdsHidden = function () {
    var next = this.setBirdsHidden(!this.birdsHidden);
    this.toast(next ? '已隱藏場景中的鳥類' : '已顯示場景中的鳥類');
    return next;
  };
  Lobby.prototype.setBike = function (on, silent) {
    if (on && this.seat) this.standUp();
    if (on) this.prayT = 0;
    this.ridingBike = !!on;
    if (this.bikeMesh) this.bikeMesh.visible = this.ridingBike;
    if (this.me && this.me.A && this.me.root) {
      this.me.A.k = this.me.A.k || {};
      if (this.ridingBike) {
        this.me.A.k.pray = 0;
        this.me.A.k.wave = 0;
        this.me.A.k.sit = 0;
        this.me.A.k.study = 0;
      }
      this.me.A.k.bike = this.ridingBike ? 1 : 0;
      this.me.root.position.y = this.ridingBike ? 0.14 : 0;
      AV.animate(this.me.root, this.me.A, 0, this.ridingBike ? 'bike_idle' : 'idle');
      animateBikeMesh(this.bikeMesh, 0, 0, this.me.A);
    }
    if (this.bikeBtn) {
      this.bikeBtn.textContent = this.ridingBike ? '🚲 下車' : '🚲 騎單車';
      this.bikeBtn.style.background = this.ridingBike ? '#c95228' : '#d97b3e';
      if (this.bikeBtn.setAttribute) this.bikeBtn.setAttribute('data-bike-on', this.ridingBike ? '1' : '0');
    }
    if (this.state === 'play') this.sendPresence(true);
    if (!silent) this.toast(this.ridingBike ? '騎上臺大腳踏車！注意椰林大道限速 20 km/h 喔 🚲' : '已停好腳踏車');
    return this.ridingBike;
  };
  Lobby.prototype.toggleBike = function () { return this.setBike(!this.ridingBike); };
  Lobby.prototype.currentSkyHour = function () {
    if (typeof this.timeOverride === 'number' && !isNaN(this.timeOverride)) return this.timeOverride;
    var d = new Date();
    return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  };
  Lobby.prototype.setTimeOverride = function (hour) {
    this.timeOverride = (hour == null || isNaN(hour)) ? null : ((Number(hour) % 24) + 24) % 24;
    if (this.skyBtn) {
      var st = this.updateSky(true);
      var lbl = this.timeOverride == null ? ('☀ 實時' + (st ? '・' + st.label : '')) : ('🕒 ' + (st ? st.label : '自訂'));
      this.skyBtn.textContent = lbl;
      if (this.skyBtn.setAttribute) this.skyBtn.setAttribute('data-sky-hour', String(Math.round(this.currentSkyHour() * 10) / 10));
    } else {
      this.updateSky(true);
    }
    return this.timeOverride;
  };
  Lobby.prototype.cycleTimeOverride = function () {
    this.skyPresetIdx = (this.skyPresetIdx + 1) % SKY_PRESETS.length;
    var p = SKY_PRESETS[this.skyPresetIdx];
    this.setTimeOverride(p.hour);
    this.toast('天空時間：' + p.label);
    return p;
  };
  Lobby.prototype.updateSky = function (force) {
    if (!this.world || !this.world.applySky) return null;
    if (!force && this.skySyncT > 0) return this.world.getLastSky ? this.world.getLastSky() : null;
    this.skySyncT = 0.5;
    var h = this.currentSkyHour();
    var pos = this.me && this.me.root ? this.me.root.position : null;
    var st = this.world.applySky(this.scene, this.hemiLight, this.dirLight, h, pos);
    if (this.el && st && st.skyHex) this.el.style.background = st.skyHex;
    if (this.skyBtn && this.timeOverride == null && st) {
      this.skyBtn.textContent = (st.nightFactor > 0.55 ? '🌙 ' : '☀ ') + st.label;
    }
    return st;
  };
  Lobby.prototype.teleportTo = function (idOrObj) {
    if (!this.me || !this.me.root) return false;
    var target = null;
    if (typeof idOrObj === 'string' && this.world && this.world.teleports) {
      for (var i = 0; i < this.world.teleports.length; i++) {
        if (this.world.teleports[i].id === idOrObj) { target = this.world.teleports[i]; break; }
      }
    } else if (idOrObj && typeof idOrObj === 'object') {
      target = idOrObj;
    }
    if (!target) return false;
    if (this.seat) this.standUp();
    this.me.root.position.set(target.x, 0, target.z);
    if (target.ry != null) {
      this.me.root.rotation.y = target.ry;
      this.yaw = target.ry + Math.PI;
    }
    this.collide(this.me.root.position, 0.35, false);
    var px = this.me.root.position.x, pz = this.me.root.position.z;
    (this.me.pets || []).forEach(function (mp, idx) {
      var a = (target.ry || 0) + 2.4 + idx * 0.7;
      mp.pet.position.set(px + Math.sin(a) * 1.4, 0, pz + Math.cos(a) * 1.4);
    });
    if (this.camPos) this.camPos.set(px + Math.sin(this.yaw) * 7, 4, pz + Math.cos(this.yaw) * 7);
    if (this.world && this.world.zoneAt) {
      this.curZone = this.world.zoneAt(px, pz);
      if (this.zoneEl) this.zoneEl.textContent = '📍 ' + this.curZone;
    }
    this.sendPresence(true);
    this.toast('已前往：' + (target.name || target.short || '指定地點'));
    return true;
  };
  Lobby.prototype.closeCampusModals = function () {
    ['campusMapModal', 'templeModal', 'lanternModal'].forEach(function (k) {
      if (this[k]) { this[k].remove(); this[k] = null; }
    }, this);
  };
  Lobby.prototype.openCampusMap = function () {
    if (!this.world || !this.world.teleports) return null;
    this.closeCampusModals();
    var self = this;
    function d(css, txt) { var e = document.createElement('div'); e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
    var mk = d('position:fixed;inset:0;z-index:10027;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    mk.id = 'petCampusMapModal';
    if (mk.setAttribute) mk.setAttribute('data-campus-map-modal', '1');
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) { mk.remove(); self.campusMapModal = null; } });
    var card = d('background:#fff;color:#2b2620;border-radius:20px;padding:16px;width:min(460px,100%);max-height:90dvh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px;box-sizing:border-box');
    var hd = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
    hd.appendChild(d('font-size:18px;font-weight:800', '🗺 臺大校總區地圖・快速傳送'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f1ebe3;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); mk.remove(); self.campusMapModal = null; });
    hd.appendChild(x); card.appendChild(hd);
    card.appendChild(d('font-size:12px;color:#6f655a', '目前位置：' + (this.curZone || '椰林大道') + '（紅點為你、藍點為線上同學，點下方地標可一鍵傳送）'));

    // 2D 校園縮圖 Canvas（依真實比例繪製全校路網、草坪、所有大樓、玩家位置）
    var cv = document.createElement('canvas');
    cv.width = 400; cv.height = 310;
    cv.style.cssText = 'width:100%;height:auto;border-radius:14px;background:#8fd06a;border:1px solid #d9d0c2;display:block';
    var ctx = cv.getContext && cv.getContext('2d');
    if (ctx) {
      var bnd = this.world.bounds || { x0: -286, x1: 326, z0: -262, z1: 242 };
      var mapX = function (wx) { return ((wx - bnd.x0) / (bnd.x1 - bnd.x0)) * 380 + 10; };
      var mapY = function (wz) { return ((wz - bnd.z0) / (bnd.z1 - bnd.z0)) * 290 + 10; };
      var mapW = function (w) { return (w / (bnd.x1 - bnd.x0)) * 380; };
      var mapH = function (h) { return (h / (bnd.z1 - bnd.z0)) * 290; };
      ctx.fillStyle = '#97d472'; ctx.fillRect(0, 0, 400, 310);

      // 外圍四條主幹道（羅斯福路、新生南路、辛亥路、基隆路）
      ctx.strokeStyle = '#626670'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(mapX(-268), mapY(229)); ctx.lineTo(mapX(220), mapY(229)); ctx.stroke(); // 羅斯福路
      ctx.beginPath(); ctx.moveTo(mapX(-268), mapY(-240)); ctx.lineTo(mapX(-268), mapY(229)); ctx.stroke(); // 新生南路
      ctx.beginPath(); ctx.moveTo(mapX(-268), mapY(-240.5)); ctx.lineTo(mapX(164), mapY(-240.5)); ctx.stroke(); // 辛亥路
      ctx.beginPath(); ctx.moveTo(mapX(164), mapY(-250)); ctx.lineTo(mapX(164), mapY(36)); ctx.stroke(); // 基隆路三段

      // 校內命名大道（椰林、垂葉榕、小椰林、總圖橫道、楓香、舟山、水杉、獸醫道路、北中/西北幹線）
      ctx.strokeStyle = '#d8c8ab'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(mapX(0), mapY(215)); ctx.lineTo(mapX(0), mapY(-30)); ctx.stroke(); // 椰林大道
      ctx.strokeStyle = '#c5bfb4'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(mapX(-255), mapY(111.5)); ctx.lineTo(mapX(108), mapY(111.5)); ctx.stroke(); // 垂葉榕道
      ctx.beginPath(); ctx.moveTo(mapX(-255), mapY(24.5)); ctx.lineTo(mapX(125), mapY(24.5)); ctx.stroke(); // 小椰林道
      ctx.beginPath(); ctx.moveTo(mapX(-200), mapY(-24)); ctx.lineTo(mapX(130), mapY(-24)); ctx.stroke(); // 總圖前橫道
      ctx.beginPath(); ctx.moveTo(mapX(-196), mapY(-79)); ctx.lineTo(mapX(46), mapY(-79)); ctx.stroke(); // 總圖後橫道
      ctx.beginPath(); ctx.moveTo(mapX(-255), mapY(-158.5)); ctx.lineTo(mapX(46), mapY(-158.5)); ctx.stroke(); // 辛亥橫道
      ctx.beginPath(); ctx.moveTo(mapX(-54.5), mapY(-240)); ctx.lineTo(mapX(-54.5), mapY(-24)); ctx.stroke(); // 楓香道
      ctx.beginPath(); ctx.moveTo(mapX(-118.5), mapY(-240)); ctx.lineTo(mapX(-118.5), mapY(196)); ctx.stroke(); // 北中幹線
      ctx.beginPath(); ctx.moveTo(mapX(-194.5), mapY(-240)); ctx.lineTo(mapX(-194.5), mapY(196)); ctx.stroke(); // 西北幹線
      ctx.strokeStyle = '#d5b995'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(mapX(118), mapY(220)); ctx.lineTo(mapX(112), mapY(126)); ctx.lineTo(mapX(98), mapY(56)); ctx.lineTo(mapX(46), mapY(-34)); ctx.stroke(); // 舟山路
      ctx.strokeStyle = '#b87e62'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(mapX(46), mapY(-194)); ctx.lineTo(mapX(46), mapY(-34)); ctx.stroke(); // 水杉道
      ctx.strokeStyle = '#9ea2aa'; ctx.lineWidth = 3.0;
      ctx.beginPath(); ctx.moveTo(mapX(46), mapY(-125.5)); ctx.lineTo(mapX(143), mapY(-125.5)); ctx.stroke(); // 獸醫道路
      ctx.beginPath(); ctx.moveTo(mapX(142.5), mapY(-194)); ctx.lineTo(mapX(142.5), mapY(-68)); ctx.stroke(); // 東側道路
      ctx.beginPath(); ctx.moveTo(mapX(142.5), mapY(-168)); ctx.lineTo(mapX(186), mapY(-168)); ctx.stroke(); // 動物醫院斑馬線

      // 特色綠地與水體：醉月湖、操場、振興草坪、獸醫系後草皮
      ctx.fillStyle = '#4daae0'; ctx.beginPath(); ctx.arc(mapX(-152), mapY(-26), 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c65c48'; ctx.fillRect(mapX(-241), mapY(32), mapW(34), mapH(60));
      ctx.fillStyle = '#6ec952'; ctx.fillRect(mapX(54), mapY(-190), mapW(82), mapH(58)); // 獸醫後草皮
      // 動物醫院大停車場＆醫院本體＆臺科大
      ctx.fillStyle = '#6d727c'; ctx.fillRect(mapX(184), mapY(-198), mapW(74), mapH(60));
      ctx.fillStyle = '#2e7d5b'; ctx.fillRect(mapX(273), mapY(-189), mapW(26), mapH(42));
      ctx.fillStyle = 'rgba(45,92,154,.42)'; ctx.fillRect(mapX(202), mapY(-126), mapW(116), mapH(92));

      // 全校批次建築縮影
      (this.world.buildings || []).forEach(function (b) {
        ctx.fillStyle = b.style === 'brick' ? '#c9885b' : (b.style === 'glass' ? '#7fa7c4' : (b.style === 'green' ? '#6da876' : '#ddd5c7'));
        ctx.fillRect(mapX(b.x - b.w / 2), mapY(b.z - b.d / 2), Math.max(3, mapW(b.w)), Math.max(3, mapH(b.d)));
      });
      // 重點精雕地標
      ctx.fillStyle = '#b4573b'; ctx.fillRect(mapX(-17), mapY(-43), mapW(34), mapH(10)); // 總圖
      ctx.fillStyle = '#c4463a'; ctx.fillRect(mapX(-47), mapY(-50), mapW(22), mapH(16)); // 活大
      ctx.fillStyle = '#c46a4a'; ctx.fillRect(mapX(30), mapY(135), mapW(16), mapH(34)); // 行政大樓
      ctx.fillStyle = '#c9885b';
      ctx.fillRect(mapX(63), mapY(-99), mapW(22), mapH(14)); // 獸醫一館
      ctx.fillRect(mapX(96), mapY(-116), mapW(24), mapH(12)); // 獸醫三館
      ctx.fillStyle = '#d6453a'; ctx.beginPath(); ctx.arc(mapX(138), mapY(178), 5.5, 0, Math.PI * 2); ctx.fill(); // 土地公廟
      // 線上玩家藍點
      Object.keys(this.players || {}).forEach(function (k) {
        var pl = self.players[k];
        if (!pl || !pl.cur) return;
        ctx.fillStyle = '#2b7cd3'; ctx.beginPath(); ctx.arc(mapX(pl.cur.x), mapY(pl.cur.z), 4.2, 0, Math.PI * 2); ctx.fill();
      });
      // 自己紅點
      if (this.me && this.me.root) {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(mapX(this.me.root.position.x), mapY(this.me.root.position.z), 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e83e32'; ctx.beginPath(); ctx.arc(mapX(this.me.root.position.x), mapY(this.me.root.position.z), 4.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#1f2328'; ctx.font = 'bold 9.5px sans-serif';
      ctx.fillText('正門', mapX(-10), mapY(224));
      ctx.fillText('總圖', mapX(-8), mapY(-34));
      ctx.fillText('活大', mapX(-46), mapY(-40));
      ctx.fillText('醉月湖', mapX(-166), mapY(-22));
      ctx.fillText('體大', mapX(-238), mapY(138));
      ctx.fillText('獸醫館', mapX(68), mapY(-102));
      ctx.fillText('後草皮', mapX(74), mapY(-158));
      ctx.fillText('P停車場', mapX(194), mapY(-165));
      ctx.fillText('動物醫院', mapX(264), mapY(-165));
      ctx.fillText('臺科大', mapX(234), mapY(-78));
      ctx.fillText('土地公廟', mapX(124), mapY(172));
    }
    card.appendChild(cv);

    var grid = d('display:grid;grid-template-columns:1fr 1fr;gap:7px');
    this.world.teleports.forEach(function (tp) {
      var b = document.createElement('button');
      b.textContent = tp.short || tp.name;
      if (b.setAttribute) b.setAttribute('data-teleport-id', tp.id);
      b.style.cssText = 'border:0;border-radius:11px;padding:9px 8px;font-size:13px;font-weight:700;color:#fff;background:' + (tp.color || '#3f8f63') + ';cursor:pointer;font-family:inherit;text-align:center';
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        self.teleportTo(tp);
        mk.remove(); self.campusMapModal = null;
      });
      grid.appendChild(b);
    });
    card.appendChild(grid);
    mk.appendChild(card);
    this.el.appendChild(mk);
    this.campusMapModal = mk;
    return mk;
  };
  Lobby.prototype.lightIncense = function (opts) {
    opts = opts || {};
    if (this.ridingBike) this.setBike(false, true);
    if (this.seat) this.standUp();
    var wish = String(opts.wish || '獸醫師國考順利過關').trim().slice(0, 32) || '平安順心・考試過關';
    if (this.me && this.me.root) {
      var rx = this.me.root.position.x, rz = this.me.root.position.z;
      this.me.root.rotation.y = Math.atan2(138 - rx, 178 - rz);
      if (this.me.A) this.me.A.prayPh = 0;
    }
    this.prayT = 3.0;
    this.incenseCount++;
    if (this.world && this.world.plantIncense) {
      this.world.plantIncense({ count: 3, wish: wish });
    }
    this.lastIncense = { count: 3, wish: wish, ts: Date.now() };
    this.sendPresence(true, { incense: this.lastIncense });
    if (!opts.silentToast) {
      this.meBubble('🕯 誠心上香祈福！');
      this.toast('🕯 已點燃三炷清香向臺大土地公三鞠躬並插進香爐：「' + wish + '」香煙裊裊保佑中！');
    }
    return this.lastIncense;
  };
  Lobby.prototype.prayAtTemple = function (opts) {
    opts = opts || {};
    var C = root.PetCampus;
    var fortunes = (C && C.FORTUNES) ? C.FORTUNES : [{ grade: '上上籤', title: '金榜題名', poem: '考運亨通，下筆有神！', blessing: '考試順利過關！' }];
    var wish = String(opts.wish || '獸醫師國考一次過關').trim().slice(0, 40) || '考試順利過關';
    var offerGrassJelly = opts.offerGrassJelly !== false;
    this.lightIncense({ wish: wish, silentToast: true });
    var roll = Math.random();
    var divination = roll < 0.85 ? '聖筊（一正一反・大吉）' : '笑筊（土地公笑咪咪點頭保佑）';
    var idx = Math.floor(Math.random() * fortunes.length);
    var fortune = fortunes[idx];
    this.prayedCount++;
    this.lastFortune = { wish: wish, offerGrassJelly: offerGrassJelly, divination: divination, fortune: fortune, ts: Date.now() };
    this.meBubble('🙏 ' + fortune.grade + '！');
    this.toast('🙏 臺大土地公廟：誠心點香上香，擲出' + divination + '，抽得「' + fortune.grade + '・' + fortune.title + '」！');
    return this.lastFortune;
  };
  Lobby.prototype.openTempleModal = function () {
    this.closeCampusModals();
    var self = this, C = root.PetCampus;
    var optsList = (C && C.PRAY_OPTIONS) ? C.PRAY_OPTIONS : [{ id: 'exam', label: '考試順利過關' }];
    function d(css, txt) { var e = document.createElement('div'); e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
    var mk = d('position:fixed;inset:0;z-index:10027;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    if (mk.setAttribute) mk.setAttribute('data-temple-modal', '1');
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) { mk.remove(); self.templeModal = null; } });
    var card = d('background:#fffaf2;color:#2b2620;border-radius:20px;padding:16px;width:min(440px,100%);max-height:90dvh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px;box-sizing:border-box;border:2px solid #e6b86a');
    var hd = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
    hd.appendChild(d('font-size:18px;font-weight:800;color:#a8241d', '🙏 臺大土地公廟（伯公亭）線上拜拜'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f3e5d0;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); mk.remove(); self.templeModal = null; });
    hd.appendChild(x); card.appendChild(hd);
    card.appendChild(d('font-size:13px;color:#6f5c48;line-height:1.5', '稟報土地公你的祈願，獻上台大考生最靈驗的「仙草蜜」供品，擲筊求考試過關靈籤！'));

    var wishInp = document.createElement('input');
    wishInp.type = 'text'; wishInp.maxLength = 40; wishInp.value = optsList[0].label;
    wishInp.placeholder = '輸入想祈求的考試或心願…';
    if (wishInp.setAttribute) wishInp.setAttribute('data-temple-wish-input', '1');
    wishInp.style.cssText = 'width:100%;padding:10px 12px;border:1px solid #e0c9a6;border-radius:11px;font-size:14px;background:#fff;color:#2b2620;box-sizing:border-box;font-family:inherit';
    ['keydown', 'keyup', 'keypress', 'pointerdown'].forEach(function (ev) { wishInp.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    card.appendChild(wishInp);

    var chips = d('display:flex;flex-wrap:wrap;gap:6px');
    optsList.forEach(function (op) {
      var cb = document.createElement('button'); cb.textContent = op.label;
      cb.style.cssText = 'border:1px solid #e2c59c;background:#fff4e2;color:#8c4218;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit';
      cb.addEventListener('click', function (e) { e.stopPropagation(); wishInp.value = op.label; });
      chips.appendChild(cb);
    });
    card.appendChild(chips);

    var offerRow = d('display:flex;align-items:center;gap:8px;background:#f7eddc;padding:9px 11px;border-radius:12px');
    var offerChk = document.createElement('input'); offerChk.type = 'checkbox'; offerChk.checked = true;
    offerChk.style.cssText = 'width:16px;height:16px;accent-color:#c8342b';
    offerRow.appendChild(offerChk);
    offerRow.appendChild(d('font-size:13px;font-weight:700;color:#5a3b20', '🥫 獻上台大考生必備供品「仙草蜜」'));
    card.appendChild(offerRow);

    var resultBox = d('display:none;background:linear-gradient(155deg,#fff6db,#ffe8b8);border:2px solid #d99728;border-radius:14px;padding:12px;flex-direction:column;gap:6px');
    if (resultBox.setAttribute) resultBox.setAttribute('data-temple-result', '1');
    card.appendChild(resultBox);

    var btnRow = d('display:flex;gap:8px;flex-wrap:wrap');
    var incenseOnlyBtn = document.createElement('button'); incenseOnlyBtn.textContent = '🕯 點香三鞠躬';
    if (incenseOnlyBtn.setAttribute) incenseOnlyBtn.setAttribute('data-temple-modal-incense', '1');
    incenseOnlyBtn.style.cssText = 'flex:1;min-width:130px;border:0;border-radius:12px;padding:11px;font-size:14px;font-weight:800;background:#b8451e;color:#fff;cursor:pointer;font-family:inherit';
    incenseOnlyBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      self.lightIncense({ wish: wishInp.value });
      mk.remove(); self.templeModal = null;
    });
    btnRow.appendChild(incenseOnlyBtn);

    var submitBtn = document.createElement('button'); submitBtn.textContent = '🙏 上香・擲筊求籤';
    if (submitBtn.setAttribute) submitBtn.setAttribute('data-temple-submit', '1');
    submitBtn.style.cssText = 'flex:1.3;min-width:160px;border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:800;background:#c8342b;color:#fff;cursor:pointer;font-family:inherit';
    submitBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var res = self.prayAtTemple({ wish: wishInp.value, offerGrassJelly: !!offerChk.checked });
      resultBox.innerHTML = '';
      resultBox.style.display = 'flex';
      resultBox.appendChild(d('font-size:12px;font-weight:700;color:#9e3c14', '🕯 已點燃三炷清香敬拜插爐'));
      resultBox.appendChild(d('font-size:13px;font-weight:800;color:#a8241d', '🌙 擲筊結果：' + res.divination));
      resultBox.appendChild(d('font-size:16px;font-weight:900;color:#7a3e0a', '📜 ' + res.fortune.grade + '・' + res.fortune.title));
      resultBox.appendChild(d('font-size:13px;color:#4a331d;white-space:pre-line;line-height:1.6', res.fortune.poem));
      resultBox.appendChild(d('font-size:12px;font-weight:700;color:#226b46', '✨ ' + res.fortune.blessing + (res.offerGrassJelly ? '（仙草蜜已敬獻）' : '')));
    });
    btnRow.appendChild(submitBtn);
    card.appendChild(btnRow);

    mk.appendChild(card);
    this.el.appendChild(mk);
    this.templeModal = mk;
    return mk;
  };
  Lobby.prototype.releaseLantern = function (opts) {
    opts = opts || {};
    var colorId = opts.colorId || 'red';
    var wish = String(opts.wish || '獸醫國考一次過關！').trim().slice(0, 24) || '考試順利過關！';
    var lx = this.me && this.me.root ? this.me.root.position.x + Math.sin(this.me.root.rotation.y) * 1.6 : 86;
    var lz = this.me && this.me.root ? this.me.root.position.z + Math.cos(this.me.root.rotation.y) * 1.6 : 15;
    if (this.world && this.world.lanternPos) {
      var dx = lx - this.world.lanternPos.x, dz = lz - this.world.lanternPos.z;
      if (dx * dx + dz * dz > 225) { lx = this.world.lanternPos.x; lz = this.world.lanternPos.z; }
    }
    var item = (this.world && this.world.spawnLantern) ? this.world.spawnLantern({ colorId: colorId, wish: wish, x: lx, z: lz }) : null;
    this.lastLantern = { colorId: colorId, wish: wish, x: Math.round(lx * 10) / 10, z: Math.round(lz * 10) / 10, ts: Date.now() };
    this.sendPresence(true, { lantern: this.lastLantern });
    this.meBubble('🏮 ' + wish.slice(0, 12));
    this.toast('🏮 祈福天燈「' + wish + '」緩緩升空了！');
    return item;
  };
  Lobby.prototype.openLanternModal = function () {
    this.closeCampusModals();
    var self = this, C = root.PetCampus;
    var colors = (C && C.LANTERN_COLORS) ? C.LANTERN_COLORS : [{ id: 'red', name: '鴻運紅', hex: '#e85042', wish: '考試過關！' }];
    var selColor = colors[0];
    function d(css, txt) { var e = document.createElement('div'); e.style.cssText = css; if (txt != null) e.textContent = txt; return e; }
    var mk = d('position:fixed;inset:0;z-index:10027;background:rgba(20,16,12,.58);display:flex;align-items:center;justify-content:center;padding:14px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC",sans-serif');
    if (mk.setAttribute) mk.setAttribute('data-lantern-modal', '1');
    mk.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    mk.addEventListener('click', function (e) { if (e.target === mk) { mk.remove(); self.lanternModal = null; } });
    var card = d('background:#fffaf4;color:#2b2620;border-radius:20px;padding:16px;width:min(430px,100%);max-height:90dvh;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);display:flex;flex-direction:column;gap:10px;box-sizing:border-box;border:2px solid #f0a85c');
    var hd = d('display:flex;align-items:center;justify-content:space-between;gap:8px');
    hd.appendChild(d('font-size:18px;font-weight:800;color:#c25818', '🏮 伯公亭旁・祈福放天燈'));
    var x = document.createElement('button'); x.textContent = '✕';
    x.style.cssText = 'border:0;background:#f3e5d0;color:#2b2620;border-radius:10px;padding:6px 10px;font-size:14px;font-weight:700;cursor:pointer';
    x.addEventListener('click', function (e) { e.stopPropagation(); mk.remove(); self.lanternModal = null; });
    hd.appendChild(x); card.appendChild(hd);
    card.appendChild(d('font-size:13px;color:#6f5c48', '挑選祈福天燈顏色、寫下心願，點火施放看著天燈飛上台大天空！（夜晚放更美喔 ✨）'));

    var cWrap = d('display:flex;flex-wrap:wrap;gap:6px');
    var cBtns = [];
    var wishInp = document.createElement('input');
    wishInp.type = 'text'; wishInp.maxLength = 24; wishInp.value = selColor.wish;
    wishInp.placeholder = '寫在天燈上的祈願（24字內）…';
    if (wishInp.setAttribute) wishInp.setAttribute('data-lantern-wish-input', '1');
    wishInp.style.cssText = 'width:100%;padding:10px 12px;border:1px solid #e0c9a6;border-radius:11px;font-size:14px;background:#fff;color:#2b2620;box-sizing:border-box;font-family:inherit';
    ['keydown', 'keyup', 'keypress', 'pointerdown'].forEach(function (ev) { wishInp.addEventListener(ev, function (e) { e.stopPropagation(); }); });

    function refreshColors() {
      cBtns.forEach(function (it) {
        it.btn.style.outline = it.col.id === selColor.id ? '3px solid #2b2620' : 'none';
      });
    }
    colors.forEach(function (col) {
      var b = document.createElement('button'); b.textContent = col.name;
      if (b.setAttribute) b.setAttribute('data-lantern-color', col.id);
      b.style.cssText = 'border:0;border-radius:999px;padding:6px 11px;font-size:12px;font-weight:700;color:#fff;background:' + col.hex + ';cursor:pointer;font-family:inherit';
      b.addEventListener('click', function (e) { e.stopPropagation(); selColor = col; wishInp.value = col.wish; refreshColors(); });
      cBtns.push({ btn: b, col: col });
      cWrap.appendChild(b);
    });
    refreshColors();
    card.appendChild(cWrap);
    card.appendChild(wishInp);

    var launchBtn = document.createElement('button'); launchBtn.textContent = '🔥 點火放天燈';
    if (launchBtn.setAttribute) launchBtn.setAttribute('data-lantern-submit', '1');
    launchBtn.style.cssText = 'border:0;border-radius:12px;padding:11px;font-size:15px;font-weight:800;background:#e06e24;color:#fff;cursor:pointer;font-family:inherit';
    launchBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      self.releaseLantern({ colorId: selColor.id, wish: wishInp.value });
      mk.remove(); self.lanternModal = null;
    });
    card.appendChild(launchBtn);
    mk.appendChild(card);
    this.el.appendChild(mk);
    this.lanternModal = mk;
    return mk;
  };
  Lobby.prototype.triggerSpeedTrap = function (kmh) {
    var trap = this.world && this.world.speedTrap;
    if (trap) trap.flashT = 0.55;
    this.speedTrapCooldown = 5.5;
    this.speedTickets++;
    if (this.speedFlashEl) {
      this.speedFlashEl.style.opacity = '0.82';
      var fl = this.speedFlashEl;
      setTimeout(function () { if (fl) fl.style.opacity = '0'; }, 90);
    }
    this.meBubble('📸 超速被拍！');
    this.toast('📸 咔嚓！椰林大道測速槍測得 ' + Math.round(kmh) + ' km/h（限速 20）— 駐警隊提醒：校內請減速慢行！');
  };
  Lobby.prototype.enterExamMode = function () {
    if (!this.seat || this.sitMode === 'rest' || this.state === 'closed') { this.toast('請先按下讀書模式'); return false; }
    if (!this.sitting) {
      if (this.auto && this.me && this.me.root) {
        this.me.root.position.set(this.auto.x, 0, this.auto.z);
        this.me.root.rotation.y = this.auto.ry;
      }
      this.auto = null;
      this.sitting = true;
      this.studyT0 = Date.now();
      this.sendPresence(true);
    }
    var self = this;
    this.minimized = true;
    this.setPaused(true);
    if (this.el) this.el.style.display = 'none';
    document.body.style.overflow = '';
    if (root.PetStudyBridge && root.PetStudyBridge.enterExam) {
      root.PetStudyBridge.enterExam({
        source: 'lobby',
        label: '大廳',
        getSec: function () { return self.liveStudySec(); },
        isPaused: function () { return false; },
        onTick: function () {},
        onReturnScene: function () { self.resumeFromExam(); },
        onEnd: function () { self.standUp(); self.close(true); }
      });
    }
    this.toast('已進入歷屆考題，大廳讀書計時持續計算中 📖');
    return true;
  };
  Lobby.prototype.resumeFromExam = function () {
    if (!this.minimized || this.state === 'closed') return false;
    this.minimized = false;
    if (root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'lobby') {
      root.PetStudyBridge.clear();
    }
    if (root.PetUI && root.PetUI.close) root.PetUI.close();
    document.body.style.overflow = 'hidden';
    if (this.el) this.el.style.display = '';
    this.setPaused(false);
    this.updCoins();
    return true;
  };
  Lobby.prototype.liveStudySec = function () {
    return this.sitting && this.sitMode !== 'rest' && this.studyT0 ? Math.max(0, (Date.now() - this.studyT0) / 1000) : 0;
  };
  Lobby.prototype.openStudyStats = function () {
    this.statsModal = openStudyStats(this.el, this.S(), this.liveStudySec());
    return this.statsModal;
  };
  Lobby.prototype.openDiscussMenu = function () {
    if (!root.PetDiscuss || !root.PetDiscuss.openMenu) {
      this.toast('討論室模組未載入，請重新整理');
      return null;
    }
    return root.PetDiscuss.openMenu({ fromLobby: true });
  };
  Lobby.prototype.saveLobbyStudy = function () {
    if (!this.sitting || this.sitMode === 'rest' || !this.studyT0) return 0;
    var sec = Math.floor((Date.now() - this.studyT0) / 1000);
    this.studyT0 = 0;
    if (sec >= 1 && root.PetCore && root.PetCore.recordStudy) {
      root.PetCore.recordStudy(this.S(), sec, 'lobby', Date.now());
      if (root.PetStore && root.PetStore.save) root.PetStore.save(this.S());
    }
    return sec;
  };
  Lobby.prototype.standUp = function () {
    var sec = this.saveLobbyStudy();
    var s = this.seat && this.seat.s; this.seat = null; this.sitMode = null; this.restT0 = 0; this.auto = null; this.sitting = false;
    this.studyBtn.textContent = '讀書';
    if (this.restBtn) this.restBtn.textContent = '坐下休息';
    if (this.examBtn) this.examBtn.style.display = 'none';
    this.studyEl.style.display = 'none';
    if (s) {
      var stepDir = s.kind === 'bench' ? 0.9 : -0.9;
      this.me.root.position.x += Math.sin(s.ry) * stepDir;
      this.me.root.position.z += Math.cos(s.ry) * stepDir;
    }
    if (sec >= 1) this.toast('本次大廳讀書 ' + fmtDur(sec));
    this.sendPresence(true);
  };
  Lobby.prototype.feedMenu = function () {
    var self = this, p = this.petData(), C = root.PetCore;
    if (this.menuEl) { this.menuEl.remove(); this.menuEl = null; return; }
    if (!p) return;
    var m = document.createElement('div');
    m.style.cssText = 'position:absolute;right:14px;bottom:calc(150px + env(safe-area-inset-bottom));background:rgba(255,255,255,.97);color:#2b2620;border-radius:18px;padding:12px;width:min(300px,calc(100vw - 28px));box-shadow:0 10px 30px rgba(0,0,0,.3);z-index:4';
    m.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var list = this.petsData();
    if (list.length > 1) {
      var pwrap = document.createElement('div');
      pwrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid #ece4da';
      list.forEach(function (lp) {
        var on = lp.id === p.id;
        var pb = document.createElement('button');
        pb.textContent = lp.name;
        if (pb.setAttribute) pb.setAttribute('data-pet-id', lp.id);
        pb.style.cssText = 'border:0;border-radius:999px;padding:5px 10px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;background:' + (on ? '#e8833a' : '#f1ebe3') + ';color:' + (on ? '#fff' : '#2b2620');
        pb.onclick = function () {
          if (self.petId === lp.id) return;
          self.petId = lp.id;
          if (self.menuEl) { self.menuEl.remove(); self.menuEl = null; }
          self.feedMenu();
        };
        pwrap.appendChild(pb);
      });
      m.appendChild(pwrap);
    }
    var hd = document.createElement('div'); hd.style.cssText = 'font-weight:800;font-size:15px;margin:2px 4px 8px'; hd.textContent = '餵 ' + p.name + '（今天 ' + p.meals + ' 餐，零食 ' + p.snacks + ' 個）'; m.appendChild(hd);
    var g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px';
    function add(label, sub, fn, bg) {
      var b = document.createElement('button'); b.style.cssText = 'border:0;border-radius:12px;padding:9px 6px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;color:' + (bg ? '#fff' : '#b8611f') + ';background:' + (bg || '#fdeedd');
      b.innerHTML = ''; b.appendChild(document.createTextNode(label)); var sm = document.createElement('small'); sm.style.cssText = 'display:block;font-weight:500;font-size:11px;opacity:.85'; sm.textContent = sub; b.appendChild(sm);
      b.onclick = function () { fn(); }; g.appendChild(b);
    }
    var pid = p.id;
    C.MEALS.forEach(function (x) { add(x.name, x.price + ' 金幣', function () { self.doFeed(C.feed(self.S(), pid, x.id, Date.now()), 'kibble', null, pid); }); });
    add(C.food(p).canned, C.CFG.cannedPrice + ' 金幣', function () { self.doFeed(C.feed(self.S(), pid, 'canned', Date.now()), 'canned', null, pid); }, '#c48a2c');
    C.snackList(p).forEach(function (x) { add(x.name, C.CFG.snackPrice + ' 金幣', function () { self.doFeed(C.snack(self.S(), pid, Date.now(), x.id), 'snack', x.id, pid); }); });
    m.appendChild(g); this.el.appendChild(m); this.menuEl = m;
  };
  Lobby.prototype.doFeed = function (r, kind, snackId, petId) {
    var C = root.PetCore;
    this.toast(r.msg);
    if (this.menuEl) { this.menuEl.remove(); this.menuEl = null; }
    if (!r.ok) return;
    root.PetStore.save(this.S()); this.updCoins();
    var p = C.findPet(this.S(), petId || this.petId) || this.petData(), target = null, i;
    for (i = 0; i < this.me.pets.length; i++) if (this.me.pets[i].id === p.id) { target = this.me.pets[i]; break; }
    if (!target) target = this.me.pets[0];
    if (!target) return;
    this.feedTarget = target;
    var pet = target.pet, U = pet.userData, fy = pet.rotation.y, reach = (U.tl * 0.85 + U.hr * 0.8) * U.scale;
    if (this.feedObj) this.scene.remove(this.feedObj);
    var st = C.feedStyle(p), obj = I.feedProp(st, kind === 'snack' ? null : kind, kind === 'snack' ? snackId : null);
    var hy = (U.upperBase + U.headBase) * U.scale;
    if (st === 'flake') obj.position.set(pet.position.x, U.scale * 1.02, pet.position.z);
    else obj.position.set(pet.position.x + Math.sin(fy) * reach, st === 'tongs' ? hy : 0, pet.position.z + Math.cos(fy) * reach);
    if (st === 'tongs') obj.rotation.y = fy;
    this.scene.add(obj); this.feedObj = obj; this.feedT = kind === 'snack' ? 2.2 : 3.6; this.feedTot = this.feedT; this.feedFace = fy;
    var mp = pet.position, fx = (obj.position.x + mp.x) / 2, fz = (obj.position.z + mp.z) / 2, from = new T.Vector3(fx, 0.35, fz);
    var best = fy + 0.8, cands = [0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 0];
    if (this.world && this.world.isCameraBlocked) {
      for (var ci = 0; ci < cands.length; ci++) {
        var yw = fy + cands[ci];
        if (!this.world.isCameraBlocked(fx, fz, Math.sin(yw), Math.cos(yw), 2.8)) { best = yw; break; }
      }
    } else {
      var rc = new T.Raycaster(); rc.camera = this.cam;
      for (var ci2 = 0; ci2 < cands.length; ci2++) {
        var yw2 = fy + cands[ci2], dir = new T.Vector3(Math.sin(yw2) * Math.cos(0.38), Math.sin(0.38), Math.cos(yw2) * Math.cos(0.38));
        rc.set(from, dir); rc.far = 2.8;
        if (!rc.intersectObject(this.world.group, true).length) { best = yw2; break; }
      }
    }
    this.zoom = { t: this.feedT + 0.6, at: obj.position.clone(), yaw: best };
  };
  Lobby.prototype.meBubble = function (text) {
    if (!this.me || !this.me.root || !AV || !AV.label) return;
    if (this.meBub && this.me.root.remove) this.me.root.remove(this.meBub);
    var b = AV.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 });
    if (b && b.position) b.position.y = 2.35;
    if (b && this.me.root.add) this.me.root.add(b);
    this.meBub = b; this.meBubT = 2.5;
  };
  Lobby.prototype.wave = function (kind) {
    var k = kind === 'bye' ? 'bye' : 'hi';
    this.waveT = 1.8;
    this.meBubble(k === 'bye' ? '掰掰！' : '嗨！');
    if (this.nearP) {
      var me = this.me.root.position, o = this.nearP.cur;
      this.me.root.rotation.y = Math.atan2(o.x - me.x, o.z - me.z);
      this.sendPresence(true, { wave: { to: this.nearP.code, kind: k, ts: Date.now() } });
    } else this.sendPresence(true, { wave: { to: '', kind: k, ts: Date.now() } });
  };
  Lobby.prototype.sendPresence = function (force, extra) {
    if (!root.PetSocial || !this.me) return;
    var r = this.me.root, d = { x: Math.round(r.position.x * 100) / 100, z: Math.round(r.position.z * 100) / 100, ry: Math.round(r.rotation.y * 100) / 100, act: this.sitting ? (this.sitMode === 'rest' ? 'sit' : 'study') : (this.moving ? 'walk' : 'idle'), bike: !!this.ridingBike, seat: this.seat ? this.seat.id : '', petId: this.petId };
    if (root.PetSocial.petSummary) d.pets = this.petsData().map(root.PetSocial.petSummary);
    if (extra && extra.wave) { this.lastWave = extra.wave; }
    if (extra && extra.lantern) { this.lastLantern = extra.lantern; }
    if (extra && extra.incense) { this.lastIncense = extra.incense; }
    d.wave = this.lastWave && Date.now() - this.lastWave.ts < 4000 ? this.lastWave : null;
    if (this.lastLantern && Date.now() - this.lastLantern.ts < 10000) d.lantern = this.lastLantern;
    if (this.lastIncense && Date.now() - this.lastIncense.ts < 8000) d.incense = this.lastIncense;
    root.PetSocial.setPresence(d, force);
  };
  Lobby.prototype.sync = function (list) {
    var self = this, seen = {}, myCode = this.S().owner.friendCode;
    if (!this.scene) return;
    var hadPeers = !!(this.players && Object.keys(this.players).length > 0);
    list.forEach(function (v) {
      seen[v.code] = 1;
      var pl = self.players[v.code];
      var pList = v.pets && v.pets.length ? v.pets : (v.pet ? [v.pet] : []);
      if (!pl) {
        var c = self.makeChar(v.name, v.look, pList, false, v.goldTitle || '');
        c.bikeMesh = buildBikeMesh();
        c.bikeMesh.visible = !!v.bike;
        if (c.root && c.root.add) c.root.add(c.bikeMesh);
        c.root.position.set(v.x || 0, v.bike ? 0.14 : 0, v.z || 0); c.root.rotation.y = v.ry || 0;
        pl = self.players[v.code] = { code: v.code, name: v.name, c: c, cur: c.root.position, data: v, waveSeen: v.wave ? v.wave.ts : 0, lanternSeen: 0, incenseSeen: 0, wv: 0, prayT: 0 };
      }
      var lk = JSON.stringify(v.look || {});
      if (lk !== pl.c.lookSig) {
        var pos = pl.c.root.position.clone(), ry = pl.c.root.rotation.y;
        self.scene.remove(pl.c.root); var nc = AV.build(v.look); nc.position.copy(pos); nc.rotation.y = ry; self.scene.add(nc);
        nc.add(pl.c.label); if (pl.c.bikeMesh) nc.add(pl.c.bikeMesh); pl.c.root.children.forEach(function () {}); pl.c.root = nc; pl.c.lookSig = lk; pl.cur = nc.position;
      }
      if (pl.c.bikeMesh) pl.c.bikeMesh.visible = !!v.bike;
      if (root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        root.PetLeaderboard.syncGoldSprite(pl.c.root, v.goldTitle || '', 2.30);
      }
      self.setCharPets(pl.c, pList);
      pl.data = v; pl.name = v.name;
      if (v.wave && v.wave.ts > pl.waveSeen) {
        pl.waveSeen = v.wave.ts; pl.wv = 1.8;
        var isBye = v.wave.kind === 'bye';
        if (v.wave.to === myCode) {
          self.toast(v.name + (isBye ? ' 向你揮手說掰掰！' : ' 向你打招呼'));
          self.bubble(pl, isBye ? '掰掰！' : '嗨！');
        } else self.bubble(pl, isBye ? '掰掰～' : '嗨～');
      }
      if (v.lantern && v.lantern.ts > (pl.lanternSeen || 0) && Date.now() - v.lantern.ts < 12000) {
        pl.lanternSeen = v.lantern.ts;
        if (self.world && self.world.spawnLantern) {
          self.world.spawnLantern({ colorId: v.lantern.colorId, wish: v.lantern.wish, x: v.lantern.x, z: v.lantern.z });
        }
      }
      if (v.incense && v.incense.ts > (pl.incenseSeen || 0) && Date.now() - v.incense.ts < 10000) {
        pl.incenseSeen = v.incense.ts;
        pl.prayT = 3.0;
        if (pl.c && pl.c.A) pl.c.A.prayPh = 0;
        if (self.world && self.world.plantIncense) {
          self.world.plantIncense({ count: v.incense.count || 3, wish: v.incense.wish });
        }
        self.bubble(pl, '🕯 誠心上香～');
      }
    });
    Object.keys(this.players).forEach(function (k) {
      if (seen[k]) return;
      var pl = self.players[k]; self.scene.remove(pl.c.root); (pl.c.pets || []).forEach(function (mp) { if (mp.pet) self.scene.remove(mp.pet); }); delete self.players[k];
    });
    var peerCount = Object.keys(this.players).length;
    this.onlineEl.textContent = '線上 ' + (peerCount + 1) + ' 人';
    if (!hadPeers && peerCount > 0) this.sendPresence(true);
  };
  Lobby.prototype.bubble = function (pl, text) {
    if (pl.bub) pl.c.root.remove(pl.bub);
    var b = AV.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 }); b.position.y = 2.35; pl.c.root.add(b); pl.bub = b; pl.bubT = 2.5;
  };
  Lobby.prototype.initHospitalNpc = function () {
    if (!this.scene || !this.world || !this.world.bounds || this.world.bounds.x1 < 260) return null;
    var rootObj = (AV && AV.buildHospitalNpc)
      ? AV.buildHospitalNpc()
      : AV.build({ g: 'f', top: 4, bottom: 4, hair: 3, glasses: 0 });
    if (I && I.enableShadows) I.enableShadows(rootObj, { cast: true, receive: true });
    var sh = new T.Mesh(
      new T.CircleGeometry(0.42, 20),
      new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.03;
    rootObj.add(sh);
    rootObj.position.set(262, 0, -168);
    rootObj.rotation.y = -Math.PI / 2;
    this.scene.add(rootObj);
    var npc = {
      root: rootObj,
      A: AV.newAnim(),
      bounds: { xMin: 204, xMax: 270, zMin: -180, zMax: -156 },
      state: 'patrol',
      tx: 236,
      tz: -168,
      idleT: 0.6,
      scoldCooldown: 0,
      scoldPauseT: 0,
      walkAwayT: 0,
      stuckT: 0,
      lastX: 262,
      lastZ: -168,
      bub: null,
      bubT: 0,
      bubText: '',
      lastQuizReply: ''
    };
    this.hospitalNpc = npc;
    this.pickHospitalNpcWaypoint(null);
    return npc;
  };
  Lobby.prototype.pickHospitalNpcWaypoint = function (awayFrom) {
    var npc = this.hospitalNpc;
    if (!npc) return;
    var b = npc.bounds;
    var pos = npc.root.position;
    if (awayFrom) {
      var dx = pos.x - awayFrom.x, dz = pos.z - awayFrom.z;
      var len = Math.sqrt(dx * dx + dz * dz);
      var ux = len > 0.01 ? dx / len : (pos.x > 238 ? -1 : 1);
      var uz = len > 0.01 ? dz / len : 0;
      var best = null, bestScore = -1;
      for (var tries = 0; tries < 10; tries++) {
        var spread = (Math.random() - 0.5) * 1.1;
        var cs = Math.cos(spread), sn = Math.sin(spread);
        var rx = ux * cs - uz * sn, rz = ux * sn + uz * cs;
        var dist = 14 + Math.random() * 14;
        var cx = clamp(pos.x + rx * dist, b.xMin, b.xMax);
        var cz = clamp(pos.z + rz * dist, b.zMin, b.zMax);
        var awayD = Math.hypot(cx - awayFrom.x, cz - awayFrom.z);
        if (awayD > bestScore) { bestScore = awayD; best = { x: cx, z: cz }; }
      }
      npc.tx = best ? best.x : clamp(pos.x > 238 ? b.xMin + 8 : b.xMax - 4, b.xMin, b.xMax);
      npc.tz = best ? best.z : -168;
      return;
    }
    var nearHospital = pos.x > 246;
    var roll = Math.random();
    if (nearHospital && roll < 0.72) {
      npc.tx = b.xMin + Math.random() * (246 - b.xMin);
    } else if (!nearHospital && roll < 0.72) {
      npc.tx = 250 + Math.random() * (b.xMax - 250);
    } else {
      npc.tx = b.xMin + Math.random() * (b.xMax - b.xMin);
    }
    npc.tz = b.zMin + Math.random() * (b.zMax - b.zMin);
  };
  Lobby.prototype.setHospitalNpcBubble = function (text, dur) {
    var npc = this.hospitalNpc;
    if (!npc || !npc.root) return null;
    if (npc.bub && npc.root.remove) npc.root.remove(npc.bub);
    var sp = (AV && AV.speechBubble)
      ? AV.speechBubble(text)
      : AV.label(text, { bg: 'rgba(255,255,255,.96)', fg: '#2b2620', h: 0.34 });
    if (sp && sp.position) sp.position.y = 2.08;
    if (sp && npc.root.add) npc.root.add(sp);
    npc.bub = sp;
    npc.bubT = dur != null ? dur : 5.0;
    npc.bubText = String(text || '');
    return sp;
  };
  Lobby.prototype.updateHospitalNpc = function (dt) {
    var npc = this.hospitalNpc;
    if (!npc || !npc.root || !this.me || !this.me.root) return;
    var pos = npc.root.position;
    var mePos = this.me.root.position;
    var b = npc.bounds;

    if (npc.scoldCooldown > 0 && !this.npcQuizOpen) {
      npc.scoldCooldown = Math.max(0, npc.scoldCooldown - dt);
    }
    if (npc.bubT > 0 && !this.npcQuizOpen) {
      npc.bubT -= dt;
      if (npc.bubT <= 0 && npc.bub) {
        if (npc.root.remove) npc.root.remove(npc.bub);
        npc.bub = null;
        npc.bubText = '';
      }
    }

    var dxMe = mePos.x - pos.x, dzMe = mePos.z - pos.z;
    var distMe = Math.sqrt(dxMe * dxMe + dzMe * dzMe);
    npc.root.visible = distMe < 240;

    var playerInArea = mePos.x >= 182 && mePos.x <= 278 && mePos.z >= -202 && mePos.z <= -134;
    var npcAct = 'idle';

    if (this.npcQuizOpen || npc.state === 'quiz_talk') {
      npc.root.rotation.y += angDiff(Math.atan2(dxMe, dzMe), npc.root.rotation.y) * Math.min(1, dt * 8);
      npcAct = 'idle';
    } else if (npc.state === 'approach') {
      if (!playerInArea || distMe > 22) {
        npc.state = 'patrol';
        npc.idleT = 0.6;
      } else if (distMe <= 3.4) {
        npc.root.rotation.y = Math.atan2(dxMe, dzMe);
        this.setHospitalNpcBubble('臭三八，還在這邊閒晃？國考會過嗎你這個小庸醫。', 6.2);
        npc.scoldCooldown = 20.0;
        npc.scoldPauseT = 5.0;
        npc.walkAwayT = 8.0;
        npc.stuckT = 0;
        npc.state = 'walk_away';
        this.pickHospitalNpcWaypoint(mePos);
        npcAct = 'idle';
      } else {
        var asp = 2.45;
        pos.x += (dxMe / distMe) * asp * dt;
        pos.z += (dzMe / distMe) * asp * dt;
        this.collide(pos, 0.36, false);
        pos.x = clamp(pos.x, b.xMin - 4, b.xMax + 2);
        pos.z = clamp(pos.z, b.zMin - 4, b.zMax + 4);
        npc.root.rotation.y += angDiff(Math.atan2(dxMe, dzMe), npc.root.rotation.y) * Math.min(1, dt * 9);
        npcAct = 'walk';
      }
    } else if (npc.state === 'walk_away') {
      if (npc.scoldPauseT > 0) {
        npc.scoldPauseT = Math.max(0, npc.scoldPauseT - dt);
        npc.root.rotation.y += angDiff(Math.atan2(dxMe, dzMe), npc.root.rotation.y) * Math.min(1, dt * 8);
        npcAct = 'idle';
      } else {
        npc.walkAwayT -= dt;
        var wx = npc.tx - pos.x, wz = npc.tz - pos.z, wd = Math.sqrt(wx * wx + wz * wz);
        if (wd <= 0.75 || npc.walkAwayT <= 0 || npc.stuckT > 1.2) {
          npc.state = 'patrol';
          npc.idleT = 1.2 + Math.random() * 1.4;
          npc.stuckT = 0;
        } else {
          var wsp = 2.3;
          pos.x += (wx / wd) * wsp * dt;
          pos.z += (wz / wd) * wsp * dt;
          this.collide(pos, 0.36, false);
          pos.x = clamp(pos.x, b.xMin, b.xMax);
          pos.z = clamp(pos.z, b.zMin, b.zMax);
          npc.root.rotation.y += angDiff(Math.atan2(wx, wz), npc.root.rotation.y) * Math.min(1, dt * 9);
          npcAct = 'walk';
        }
      }
    } else {
      // patrol: 在台大動物醫院門口與停車場之間隨機徘徊走動
      if (playerInArea && distMe < 14.0 && npc.scoldCooldown <= 0) {
        npc.state = 'approach';
        npc.stuckT = 0;
      } else if (npc.idleT > 0) {
        npc.idleT -= dt;
        if (npc.idleT <= 0) {
          this.pickHospitalNpcWaypoint(null);
          npc.stuckT = 0;
        }
      } else {
        var px = npc.tx - pos.x, pz = npc.tz - pos.z, pd = Math.sqrt(px * px + pz * pz);
        if (pd <= 0.65 || npc.stuckT > 1.2) {
          npc.idleT = 1.2 + Math.random() * 1.8;
          npc.stuckT = 0;
        } else {
          var psp = 1.75;
          pos.x += (px / pd) * psp * dt;
          pos.z += (pz / pd) * psp * dt;
          this.collide(pos, 0.36, false);
          pos.x = clamp(pos.x, b.xMin, b.xMax);
          pos.z = clamp(pos.z, b.zMin, b.zMax);
          npc.root.rotation.y += angDiff(Math.atan2(px, pz), npc.root.rotation.y) * Math.min(1, dt * 7);
          npcAct = 'walk';
        }
      }
    }

    if (npcAct === 'walk') {
      var moved = Math.hypot(pos.x - npc.lastX, pos.z - npc.lastZ);
      npc.stuckT = moved < 0.015 ? (npc.stuckT + dt) : 0;
    } else {
      npc.stuckT = 0;
    }
    npc.lastX = pos.x;
    npc.lastZ = pos.z;

    if (AV && AV.animate) AV.animate(npc.root, npc.A, dt, npcAct);

    var showInteract = distMe <= 4.5 && !this.sitting && !this.npcQuizOpen;
    this.nearHospitalNpc = showInteract;
    if (this.npcBar) {
      this.npcBar.style.display = showInteract ? 'flex' : 'none';
    }
  };
  Lobby.prototype.interactHospitalNpc = function () {
    var npc = this.hospitalNpc;
    if (!npc || this.npcQuizOpen || this.state !== 'play') return false;
    var self = this;
    var pos = npc.root.position, mePos = this.me.root.position;
    npc.root.rotation.y = Math.atan2(mePos.x - pos.x, mePos.z - pos.z);
    npc.state = 'quiz_talk';
    npc.lastQuizReply = '';
    this.npcQuizOpen = true;
    this.nearHospitalNpc = false;
    this.keys = {};
    this.jx = 0;
    this.jy = 0;
    if (this.npcBar) this.npcBar.style.display = 'none';

    if (typeof root.openDirectRandomQuiz !== 'function') {
      this.npcQuizOpen = false;
      npc.state = 'patrol';
      npc.idleT = 1.0;
      this.toast('目前無法開啟題目');
      return false;
    }

    Promise.resolve(root.openDirectRandomQuiz({
      subjects: ['獸醫實驗診斷學'],
      count: 1,
      skipAlert: true,
      onSubmit: function (res) {
        var reply = (res && res.isAllCorrect) ? '被你猜到而已啦。' : '低級';
        npc.lastQuizReply = reply;
        self.setHospitalNpcBubble(reply, 5.5);
      },
      onClose: function (info) {
        self.npcQuizOpen = false;
        self.updCoins();
        if (info && info.submitted && npc.lastQuizReply) {
          self.setHospitalNpcBubble(npc.lastQuizReply, 5.0);
          npc.scoldCooldown = 15.0;
          npc.state = 'patrol';
          npc.idleT = 2.4;
        } else {
          npc.scoldCooldown = Math.max(npc.scoldCooldown, 6.0);
          npc.state = 'patrol';
          npc.idleT = 1.0;
        }
      },
      onEmpty: function () {
        self.npcQuizOpen = false;
        npc.state = 'patrol';
        npc.idleT = 1.0;
        self.toast('目前沒有可用的題目');
      }
    })).catch(function () {
      self.npcQuizOpen = false;
      npc.state = 'patrol';
      npc.idleT = 1.0;
    });
    return true;
  };
  Lobby.prototype.collide = function (p, rad, skipTables) {
    if (this.world && this.world.collide) {
      var hit = this.world.collide(p, rad, skipTables);
      if (hit === 'ntust' && this.me && this.me.root && p === this.me.root.position && this.ntustWarnCooldown <= 0) {
        this.ntustWarnCooldown = 3.0;
        this.toast('🚧 前面是國立臺灣科技大學（台科大）校區，不能進去喔！');
      }
      return hit;
    }
    var ob = this.world.obs, i;
    for (i = 0; i < ob.length; i++) {
      if (skipTables && ob[i].table) continue;
      var dx = p.x - ob[i].x, dz = p.z - ob[i].z, d = Math.sqrt(dx * dx + dz * dz), mr = ob[i].r + rad;
      if (d < mr && d > 1e-4) { p.x = ob[i].x + dx / d * mr; p.z = ob[i].z + dz / d * mr; }
    }
    this.world.boxes.forEach(function (b) {
      if (p.x > b.x0 - rad && p.x < b.x1 + rad && p.z > b.z0 - rad && p.z < b.z1 + rad) p.z = b.z1 + rad;
    });
    p.x = clamp(p.x, -BX, BX); p.z = clamp(p.z, -31, BZ);
    return null;
  };
  Lobby.prototype.setPaused = function (on) {
    this.paused = !!on;
    if (this.paused) {
      this.keys = {}; this.jx = 0; this.jy = 0;
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      if (this.el) this.el.style.visibility = 'hidden';
    } else {
      if (this.el) this.el.style.visibility = '';
      if (this.state === 'play' && !this.raf && this.onFrame) {
        this.last = 0;
        this.raf = requestAnimationFrame(this.onFrame);
      }
    }
  };
  Lobby.prototype.frame = function (ts) {
    if (this.state !== 'play' || this.paused) return;
    var dt = this.last ? Math.min(0.1, (ts - this.last) / 1000) : 0.016; this.last = ts;
    this.step(dt); this.ren.render(this.scene, this.cam);
    this.raf = requestAnimationFrame(this.onFrame);
  };
  Lobby.prototype.step = function (dt) {
    this.tt += dt;
    if (this.speedTrapCooldown > 0) this.speedTrapCooldown = Math.max(0, this.speedTrapCooldown - dt);
    if (this.ntustWarnCooldown > 0) this.ntustWarnCooldown = Math.max(0, this.ntustWarnCooldown - dt);
    if (this.skySyncT > 0) this.skySyncT = Math.max(0, this.skySyncT - dt);
    var k = this.npcQuizOpen ? {} : this.keys, jx = this.npcQuizOpen ? 0 : this.jx, jy = this.npcQuizOpen ? 0 : this.jy, me = this.me, r = me.root, act = 'idle', self = this;
    var prevX = r.position.x, prevZ = r.position.z;
    var kx = (k.arrowright || k.d ? 1 : 0) - (k.arrowleft || k.a ? 1 : 0), kz = (k.arrowdown || k.s ? 1 : 0) - (k.arrowup || k.w ? 1 : 0);
    if (k.q) this.yaw += dt * 1.8; if (k.e) this.yaw -= dt * 1.8;
    if (kx || kz) { var kl = Math.sqrt(kx * kx + kz * kz); jx = kx / kl * (k.shift ? 1 : 0.6); jy = kz / kl * (k.shift ? 1 : 0.6); }
    var mag = Math.min(1, Math.sqrt(jx * jx + jy * jy));
    if (mag > 0.15 && this.seat) this.standUp();
    this.moving = false;
    if (this.auto) {
      var ax = this.auto.x - r.position.x, az = this.auto.z - r.position.z, ad = Math.sqrt(ax * ax + az * az);
      if (ad > 0.06) {
        var sp0 = Math.min(WALK * 1.2, ad * 4);
        r.position.x += ax / ad * sp0 * dt; r.position.z += az / ad * sp0 * dt;
        r.rotation.y += angDiff(Math.atan2(ax, az), r.rotation.y) * Math.min(1, dt * 10); act = 'walk'; this.moving = true;
      } else {
        r.position.x = this.auto.x; r.position.z = this.auto.z;
        r.rotation.y += angDiff(this.auto.ry, r.rotation.y) * Math.min(1, dt * 8);
        var isRest = this.sitMode === 'rest';
        if (!this.sitting) {
          this.sitting = true;
          if (isRest) this.restT0 = Date.now(); else this.studyT0 = Date.now();
          if (this.firstPerson) { this.yaw = this.auto.ry + Math.PI; this.fpPitch = 0; }
          this.sendPresence(true);
          this.toast(isRest ? '坐下休息中' : '開始讀書');
        }
        act = isRest ? 'sit' : 'study';
      }
    } else if (mag > 0.1) {
      act = mag > 0.75 ? 'run' : 'walk';
      var sp = this.ridingBike
        ? BIKE * (0.65 + mag * 0.45)
        : (act === 'run' ? RUN : WALK * (0.5 + mag * 0.6));
      var cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), nx = (jx * cs + jy * sn) / mag, nz = (-jx * sn + jy * cs) / mag;
      r.position.x += nx * sp * dt; r.position.z += nz * sp * dt;
      r.rotation.y += angDiff(Math.atan2(nx, nz), r.rotation.y) * Math.min(1, dt * 10);
      this.moving = true;
    }
    if (!this.auto) this.collide(r.position, 0.35);
    // 計算即時移動時速 (km/h) 並檢查椰林大道測速槍
    var mvDx = r.position.x - prevX, mvDz = r.position.z - prevZ;
    var instSpeed = dt > 1e-4 ? Math.sqrt(mvDx * mvDx + mvDz * mvDz) / dt : 0;
    this.speedKmh = instSpeed * 3.6;
    if (this.world && this.world.speedTrap) {
      var stp = this.world.speedTrap;
      var inTrap = Math.abs(r.position.x - stp.x) <= stp.hx && Math.abs(r.position.z - stp.z) <= stp.hz;
      if (this.speedBadgeEl) {
        if (inTrap) {
          var over = this.speedKmh > stp.limitKmh;
          this.speedBadgeEl.style.display = 'block';
          this.speedBadgeEl.style.background = over ? 'rgba(200,48,38,.9)' : 'rgba(30,26,22,.78)';
          this.speedBadgeEl.textContent = '📡 椰林測速槍：' + Math.round(this.speedKmh) + ' km/h（限速 ' + stp.limitKmh + (over ? '・超速！' : '・安全') + '）';
        } else {
          this.speedBadgeEl.style.display = 'none';
        }
      }
      if (inTrap && this.speedKmh > stp.limitKmh && this.speedTrapCooldown <= 0) {
        this.triggerSpeedTrap(this.speedKmh);
      }
    }
    if (this.moving && this.prayT > 0) this.prayT = 0;
    if (this.prayT > 0) { this.prayT = Math.max(0, this.prayT - dt); act = 'pray'; }
    if (this.waveT > 0) { this.waveT -= dt; if (act === 'idle') act = 'wave'; }
    var avAct = this.prayT > 0 ? 'pray' : (this.ridingBike ? (this.moving ? 'bike' : 'bike_idle') : act);
    AV.animate(r, me.A, dt, avAct);
    animateBikeMesh(this.bikeMesh, dt, this.ridingBike && this.moving ? instSpeed : 0, me.A);
    if (this.meBubT > 0) { this.meBubT -= dt; if (this.meBubT <= 0 && this.meBub) { r.remove(this.meBub); this.meBub = null; } }
    r.position.y = this.ridingBike ? 0.14 : ((act === 'sit' && this.seat && this.seat.s && this.seat.s.kind === 'bench') ? 0.04 : 0);
    if (this.sitting) {
      var isRestNow = this.sitMode === 'rest';
      var t0 = isRestNow ? (this.restT0 || Date.now()) : (this.studyT0 || Date.now());
      var sec = Math.max(0, Math.floor((Date.now() - t0) / 1000));
      this.studyEl.style.display = 'block';
      this.studyEl.style.background = isRestNow ? 'rgba(78,154,120,.88)' : 'rgba(63,143,99,.85)';
      this.studyEl.textContent = (isRestNow ? '休息中 ' : '讀書中 ') + String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
      if (this.hint) { this.hint.remove(); this.hint = null; }
    }

    if (this.feedT > 0) {
      this.feedT -= dt;
      if (this.feedObj) {
        var fo = this.feedObj, left = Math.max(0, this.feedT / this.feedTot);
        var ff = fo.userData.food; if (ff) ff.scale.setScalar(Math.max(0.05, left)); else fo.scale.setScalar(Math.max(0.05, left));
      }
      if (this.feedT <= 0 && this.feedObj) {
        this.scene.remove(this.feedObj); this.feedObj = null;
        var fnm = this.feedTarget && this.feedTarget.name ? this.feedTarget.name : (this.petData() && this.petData().name || '寵物');
        this.feedTarget = null;
        this.toast(fnm + ' 吃飽了');
      }
    }
    var pets = me.pets || [], n = pets.length, pi, pj;
    for (pi = 0; pi < n; pi++) {
      var mp = pets[pi], pet = mp.pet, pact = 'idle', down = false;
      var isFd = this.feedT > 0 && this.feedTarget === mp;
      if (isFd) {
        pact = 'eat';
        pet.rotation.y += angDiff(this.feedFace, pet.rotation.y) * Math.min(1, dt * 6);
      } else {
        var ptx, ptz;
        if (this.seat && this.sitting) {
          var sry = this.seat.s.ry, lat = pi - (n - 1) / 2, rowS = Math.floor(pi / 3), colS = (pi % 3) - (Math.min(3, n - rowS * 3) - 1) / 2;
          ptx = this.seat.s.petX + Math.cos(sry) * colS * 0.85 - Math.sin(sry) * rowS * 0.8;
          ptz = this.seat.s.petZ - Math.sin(sry) * colS * 0.85 - Math.cos(sry) * rowS * 0.8;
        } else {
          var ring = Math.floor(pi / 4), inRing = Math.min(4, n - ring * 4), posInRing = (pi % 4) - (inRing - 1) / 2;
          var bk = r.rotation.y + 2.4 + posInRing * 0.72, fdist = 1.15 + ring * 0.85;
          ptx = r.position.x + Math.sin(bk) * fdist; ptz = r.position.z + Math.cos(bk) * fdist;
        }
        var dx = ptx - pet.position.x, dz = ptz - pet.position.z, dd = Math.sqrt(dx * dx + dz * dz);
        if (dd > 0.25) {
          pact = dd > 3 ? 'run' : 'walk';
          var maxPetSp = this.ridingBike ? BIKE * 1.08 : (pact === 'run' ? RUN * 1.1 : WALK * 1.05);
          var psp = Math.min(dd * 2.4, maxPetSp);
          pet.position.x += dx / dd * psp * dt; pet.position.z += dz / dd * psp * dt;
          pet.rotation.y += angDiff(Math.atan2(dx, dz), pet.rotation.y) * Math.min(1, dt * 8);
        } else if (this.sitting) { down = true; pet.rotation.y += angDiff(this.seat.s.ry + Math.PI / 2, pet.rotation.y) * Math.min(1, dt * 4); }
        else pet.rotation.y += angDiff(Math.atan2(r.position.x - pet.position.x, r.position.z - pet.position.z), pet.rotation.y) * Math.min(1, dt * 3);
      }
      mp._pact = pact; mp._down = down;
    }
    for (pi = 0; pi < n; pi++) {
      for (pj = pi + 1; pj < n; pj++) {
        var ea = pets[pi], eb = pets[pj], pa = ea.pet.position, pb = eb.pet.position;
        var sx = pb.x - pa.x, sz = pb.z - pa.z, sd2 = sx * sx + sz * sz, minD = 0.65;
        if (sd2 < minD * minD) {
          var sd = Math.sqrt(sd2) || 0.01, ux = sd2 > 1e-6 ? sx / sd : 1, uz = sd2 > 1e-6 ? sz / sd : 0, gap = minD - sd;
          var af = this.feedT > 0 && this.feedTarget === ea, bf = this.feedT > 0 && this.feedTarget === eb;
          if (!af && !bf) { pa.x -= ux * gap * 0.5; pa.z -= uz * gap * 0.5; pb.x += ux * gap * 0.5; pb.z += uz * gap * 0.5; }
          else if (!af) { pa.x -= ux * gap; pa.z -= uz * gap; }
          else if (!bf) { pb.x += ux * gap; pb.z += uz * gap; }
        }
      }
    }
    for (pi = 0; pi < n; pi++) {
      var ep = pets[pi], gp = ep.pet, pU = gp.userData || {};
      this.collide(gp.position, 0.3 * (pU.scale || 1) + 0.15, this.sitting);
      petPose(gp, ep.ps, dt, ep._pact, ep._down);
    }

    var nearest = null, nd = NEAR;
    Object.keys(this.players).forEach(function (code) {
      var pl = self.players[code], v = pl.data, c = pl.c, rp = c.root.position;
      var tx = v.x || 0, tz = v.z || 0, ex = tx - rp.x, ez = tz - rp.z, ed = Math.sqrt(ex * ex + ez * ez);
      var isBike = !!v.bike;
      if (c.bikeMesh) c.bikeMesh.visible = isBike;
      var ract = v.act === 'study' ? 'study' : (v.act === 'sit' ? 'sit' : 'idle');
      var snapDist = isBike ? 28 : 14;
      var maxPeerSp = isBike ? BIKE * 1.25 : RUN * 1.15;
      var movingPeer = false, peerSp = 0;
      if (ed > snapDist) {
        rp.x = tx; rp.z = tz;
      } else if (ed > 0.05) {
        var rs = Math.min(ed * (isBike ? 4.2 : 3.4), maxPeerSp);
        rp.x += ex / ed * rs * dt; rp.z += ez / ed * rs * dt;
        if (ed > 0.2) {
          movingPeer = true;
          peerSp = rs;
          if (!isBike && ract !== 'study' && ract !== 'sit') ract = ed > 2.5 ? 'run' : 'walk';
        }
      }
      if (movingPeer && (isBike || ract === 'walk' || ract === 'run')) c.root.rotation.y += angDiff(Math.atan2(ex, ez), c.root.rotation.y) * Math.min(1, dt * 8);
      else c.root.rotation.y += angDiff(v.ry || 0, c.root.rotation.y) * Math.min(1, dt * 6);
      if (movingPeer && pl.prayT > 0) pl.prayT = 0;
      if (pl.prayT > 0) { pl.prayT = Math.max(0, pl.prayT - dt); if (!isBike) ract = 'pray'; }
      if (pl.wv > 0) { pl.wv -= dt; if (!isBike && ract === 'idle') ract = 'wave'; }
      rp.y = isBike ? 0.14 : 0;
      AV.animate(c.root, c.A, dt, isBike ? (movingPeer ? 'bike' : 'bike_idle') : ract);
      animateBikeMesh(c.bikeMesh, dt, isBike && movingPeer ? peerSp : 0, c.A);
      if (pl.bubT > 0) { pl.bubT -= dt; if (pl.bubT <= 0 && pl.bub) { c.root.remove(pl.bub); pl.bub = null; } }
      var rpList = c.pets || [], rn = rpList.length;
      if (rn) {
        var seat = null;
        if (v.seat && (ract === 'study' || ract === 'sit')) {
          var pr = v.seat.split('-');
          if (pr[0].charAt(0) === 'b') { var bn = self.world.benches && self.world.benches[+pr[0].slice(1)]; seat = bn && bn.seats[+pr[1]]; }
          else { var tb = self.world.tables[+pr[0]]; seat = tb && tb.seats[+pr[1]]; }
        }
        rpList.forEach(function (rmp, ri) {
          var qx, qz;
          if (seat) {
            var rRow = Math.floor(ri / 3), rCol = (ri % 3) - (Math.min(3, rn - rRow * 3) - 1) / 2;
            qx = seat.petX + Math.cos(seat.ry) * rCol * 0.85 - Math.sin(seat.ry) * rRow * 0.8;
            qz = seat.petZ - Math.sin(seat.ry) * rCol * 0.85 - Math.cos(seat.ry) * rRow * 0.8;
          } else {
            var rRing = Math.floor(ri / 4), rIn = Math.min(4, rn - rRing * 4), rPos = (ri % 4) - (rIn - 1) / 2;
            var rBk = c.root.rotation.y + 2.4 + rPos * 0.72, rDist = 1.15 + rRing * 0.85;
            qx = rp.x + Math.sin(rBk) * rDist; qz = rp.z + Math.cos(rBk) * rDist;
          }
          var fx = qx - rmp.pet.position.x, fz = qz - rmp.pet.position.z, fd = Math.sqrt(fx * fx + fz * fz), pa = 'idle';
          if (fd > 24) {
            rmp.pet.position.x = qx; rmp.pet.position.z = qz;
          } else if (fd > 0.25) {
            pa = fd > 3 ? 'run' : 'walk';
            var s2 = Math.min(fd * 2.6, isBike ? BIKE * 1.12 : RUN);
            rmp.pet.position.x += fx / fd * s2 * dt; rmp.pet.position.z += fz / fd * s2 * dt;
            rmp.pet.rotation.y += angDiff(Math.atan2(fx, fz), rmp.pet.rotation.y) * Math.min(1, dt * 8);
          }
          petPose(rmp.pet, rmp.ps, dt, pa, !!seat && fd <= 0.25);
        });
      }
      var mx = rp.x - r.position.x, mz = rp.z - r.position.z, md = Math.sqrt(mx * mx + mz * mz);
      var visPeer = md < 250;
      c.root.visible = visPeer;
      (c.pets || []).forEach(function (rmp) { if (rmp.pet) rmp.pet.visible = visPeer; });
      if (md < nd) { nd = md; nearest = pl; }
    });
    if (nearest !== this.nearP) {
      this.nearP = nearest;
      this.near.style.display = nearest ? 'flex' : 'none';
      if (nearest) {
        var npNames = nearest.data.pets && nearest.data.pets.length ? nearest.data.pets.map(function (x) { return x.name; }).join('、') : (nearest.data.pet ? nearest.data.pet.name : '');
        this.nearName.textContent = nearest.name + (npNames ? ' 和 ' + npNames : '');
      }
    }

    if (this.libDiscussBar) {
      var nearLib = r.position.z < -18 && r.position.z > -44 && Math.abs(r.position.x) < 20 && !this.sitting;
      this.libDiscussBar.style.display = nearLib ? 'flex' : 'none';
    }

    if (this.templeBar && this.world && (this.world.templePos || this.world.lanternPos)) {
      var tp0 = this.world.templePos, lp0 = this.world.lanternPos;
      var nearT = tp0 ? (Math.hypot(r.position.x - tp0.x, r.position.z - tp0.z) < 12.5) : false;
      var nearL = lp0 ? (Math.hypot(r.position.x - lp0.x, r.position.z - lp0.z) < 12.5) : false;
      var showTL = (nearT || nearL) && !this.sitting;
      this.templeBar.style.display = showTL ? 'flex' : 'none';
      if (showTL) {
        if (this.incenseBtn) this.incenseBtn.style.display = nearT ? '' : 'none';
        if (this.prayBtn) this.prayBtn.style.display = (nearT || nearL) ? '' : 'none';
        if (this.lanternBtn) this.lanternBtn.style.display = (nearL || nearT) ? '' : 'none';
      }
    }

    if (this.world && this.world.zoneAt) {
      var zName = this.world.zoneAt(r.position.x, r.position.z);
      if (zName !== this.curZone) {
        this.curZone = zName;
        if (this.zoneEl) this.zoneEl.textContent = '📍 ' + zName;
      }
    }

    this.updateSky(false);
    this.updateHospitalNpc(dt);
    this.world.update(this.tt, dt, r.position);
    if (this.firstPerson && !(this.zoom && this.zoom.t > 0)) {
      r.visible = false;
      var eyeY = this.sitting ? 1.32 : 1.56;
      var fpA = 1 - Math.exp(-dt * 16);
      this.camPos.x += (r.position.x - this.camPos.x) * fpA;
      this.camPos.y += (eyeY - this.camPos.y) * fpA;
      this.camPos.z += (r.position.z - this.camPos.z) * fpA;
      this.cam.position.copy(this.camPos);
      var ldx = -Math.sin(this.yaw) * Math.cos(this.fpPitch);
      var ldy = Math.sin(this.fpPitch);
      var ldz = -Math.cos(this.yaw) * Math.cos(this.fpPitch);
      this.lookAt = this.lookAt || new T.Vector3();
      this.lookAt.set(this.camPos.x + ldx * 6, this.camPos.y + ldy * 6, this.camPos.z + ldz * 6);
      this.cam.lookAt(this.lookAt);
    } else {
      r.visible = true;
      var dist = (this.sitting ? 5.2 : 7.5) * this.zoomScale, ph = this.pitch, focus = r.position, fh = 1.1;
      var yw = this.yaw;
      if (this.zoom && this.zoom.t > 0) {
        this.zoom.t -= dt; dist = 2.6; fh = 0.35; ph = 0.38; yw = this.zoom.yaw;
        var zt = this.feedTarget || (this.me.pets && this.me.pets[0]);
        var mp2 = zt ? zt.pet.position : r.position;
        focus = { x: (this.zoom.at.x + mp2.x) / 2, z: (this.zoom.at.z + mp2.z) / 2 };
      }
      var rawCy = fh + Math.sin(ph) * dist;
      var cx = focus.x + Math.sin(yw) * Math.cos(ph) * dist, cz = focus.z + Math.cos(yw) * Math.cos(ph) * dist, cy = Math.max(0.38, rawCy);
      var lookY = fh + Math.max(0, cy - rawCy);
      var a = 1 - Math.exp(-dt * 5);
      this.camPos.x += (cx - this.camPos.x) * a; this.camPos.y += (cy - this.camPos.y) * a; this.camPos.z += (cz - this.camPos.z) * a;
      this.cam.position.copy(this.camPos);
      this.lookAt = this.lookAt || new T.Vector3(focus.x, lookY, focus.z);
      this.lookAt.x += (focus.x - this.lookAt.x) * a; this.lookAt.y += (lookY - this.lookAt.y) * a; this.lookAt.z += (focus.z - this.lookAt.z) * a;
      this.cam.lookAt(this.lookAt);
    }
    var hasLobbyPeers = !!(this.players && Object.keys(this.players).length > 0);
    if (hasLobbyPeers) {
      if (this.moving && root.PetSocial) this.sendPresence(false);
      else if (this.wasMoving && root.PetSocial) this.sendPresence(true);
    }
    this.wasMoving = this.moving;
    if (this.hint && this.tt > 7) { this.hint.remove(); this.hint = null; }
  };
  Lobby.prototype.close = function (silent) {
    if (this.state === 'closed') return;
    if (this.minimized && root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'lobby') {
      root.PetStudyBridge.clear();
    }
    this.minimized = false;
    this.npcQuizOpen = false;
    this.saveLobbyStudy();
    if (this.statsModal) { this.statsModal.remove(); this.statsModal = null; }
    if (this.closeCampusModals) this.closeCampusModals();
    this.state = 'closed';
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.hb) clearInterval(this.hb);
    if (this.unsub) this.unsub();
    if (root.PetDiscuss && root.PetDiscuss.closeMenu) root.PetDiscuss.closeMenu();
    if (root.PetSocial) { root.PetSocial.leaveLobby(); root.PetSocial.closeChat(); }
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    if (this.onLbTitle) window.removeEventListener('petleaderboard:title', this.onLbTitle);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this._renderCtx && typeof this._renderCtx.dispose === 'function') this._renderCtx.dispose();
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow || ''; current = null;
    if (!silent && root.PetUI && root.PetUI.open) root.PetUI.open();
  };

  var current = null;
  function start(petIds, opts) {
    if (current) {
      if (current.minimized) current.resumeFromExam();
      if (opts && opts.spawn && current.teleportTo) current.teleportTo(opts.spawn);
      return;
    }
    if (root.PetUI && root.PetUI.close) root.PetUI.close();
    current = new Lobby(petIds, opts); current.open(petIds);
  }
  root.PetLobby = { shared: { petPose: petPose, mkBtn: mkBtn, angDiff: angDiff, clamp: clamp, openStudyStats: openStudyStats, fmtDur: fmtDur, STUDY_BOARD_DOC_ID: STUDY_BOARD_DOC_ID, publishStudyPost: publishStudyPost, toggleStudyPostLike: toggleStudyPostLike, deleteStudyPost: deleteStudyPost }, start: start, current: function () { return current; } };
})(typeof window !== 'undefined' ? window : globalThis);
