/* pet-lobby.js  椰林大廳：多人、讀書、餵食 */
(function (root) {
  'use strict';
  var T = null, I = null, AV = null;
  var WALK = 2.6, RUN = 5.4, NEAR = 3.2, BX = 33, BZ = 40;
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
    var ground = new T.Mesh(new T.PlaneGeometry(160, 160), toon('#8fd06a')); ground.rotation.x = -Math.PI / 2; g.add(ground);
    var road = new T.Mesh(new T.PlaneGeometry(7, 84), toon('#9a9ca3')); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.02, 2); g.add(road);
    var line = []; for (var z = -36; z < 42; z += 4) line.push({ x: 0, z: z, y: 0.03, sx: 0.15, sy: 1, sz: 1.8, c: '#f5f1e0' });
    g.add(inst(new T.BoxGeometry(1, 0.01, 1), toon(W), line));
    [-1, 1].forEach(function (sd) {
      var sw = new T.Mesh(new T.PlaneGeometry(3.2, 84), toon('#e6d3ae')); sw.rotation.x = -Math.PI / 2; sw.position.set(sd * 5.6, 0.025, 2); g.add(sw);
      var bk = new T.Mesh(new T.PlaneGeometry(1.4, 84), toon('#c97b5a')); bk.rotation.x = -Math.PI / 2; bk.position.set(sd * 3.9, 0.026, 2); g.add(bk);
    });
    var plaza = new T.Mesh(new T.CircleGeometry(9, 40), toon('#e6d3ae')); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.024, -27); g.add(plaza);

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

  function Lobby(petIds) {
    this.petIds = normIds(petIds);
    this.petId = this.petIds[0] || '';
    this.keys = {}; this.jx = 0; this.jy = 0; this.yaw = 0; this.pitch = 0.42; this.zoomScale = 1; this.tt = 0;
    this.players = {}; this.state = 'load'; this.act = 'idle'; this.seat = null; this.sitMode = null; this.restT0 = 0;
    this.firstPerson = false; this.fpPitch = 0; this.birdsHidden = false;
    this.waveT = 0; this.feedT = 0; this.feedTarget = null; this.studySec = 0;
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
    var ld = document.createElement('div'); ld.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#24431c;font-size:16px;font-weight:600;background:linear-gradient(160deg,#cbeaff,#9fd88a)'; ld.textContent = '走進椰林大道…';
    el.appendChild(ld); this.ld = ld;
    this.el = el; document.body.appendChild(el); this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.kd = function (e) {
      if (self.paused || (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA'))) return;
      var k = e.key ? e.key.toLowerCase() : '';
      self.keys[k] = true;
      if (k === 'v' && self.state === 'play' && !e.ctrlKey && !e.metaKey && !e.altKey) self.toggleFirstPerson();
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
    this.scene = new T.Scene(); this.scene.background = new T.Color('#a9dcff'); this.scene.fog = new T.Fog('#a9dcff', 40, 95);
    this.cam = new T.PerspectiveCamera(55, 1.6, 0.1, 220);
    this.scene.add(new T.HemisphereLight(0xffffff, 0xb8d89a, 1.15));
    var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(20, 40, 15); this.scene.add(dl);
    this.world = buildCampus(); this.scene.add(this.world.group);
    var myGoldTitle = (root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '';
    this.me = this.makeChar(o.name, o.look, pets, true, myGoldTitle);
    this.onLbTitle = function (ev) {
      var t = (ev && ev.detail && typeof ev.detail.title === 'string') ? ev.detail.title : ((root.PetLeaderboard && root.PetLeaderboard.getActiveTitle) ? root.PetLeaderboard.getActiveTitle() : '');
      if (self.me && self.me.root && root.PetLeaderboard && root.PetLeaderboard.syncGoldSprite) {
        root.PetLeaderboard.syncGoldSprite(self.me.root, t, 2.30);
      }
      if (root.PetSocial) self.sendPresence(true);
    };
    window.addEventListener('petleaderboard:title', this.onLbTitle);
    var sx = (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 1.8), sz = 16 + Math.random() * 4;
    this.me.root.position.set(sx, 0, sz); this.me.root.rotation.y = Math.PI;
    var n = this.me.pets.length;
    this.me.pets.forEach(function (mp, i) {
      var ring = Math.floor(i / 4), inRing = Math.min(4, n - ring * 4), slot = (i % 4) - (inRing - 1) / 2;
      var ang = Math.PI + 2.4 + slot * 0.65, dist = 1.15 + ring * 0.85;
      mp.pet.position.set(sx + Math.sin(ang) * dist, 0, sz + Math.cos(ang) * dist);
      self.collide(mp.pet.position, 0.3 * ((mp.pet.userData && mp.pet.userData.scale) || 1) + 0.15, false);
    });
    this.yaw = 0;
    this.camPos = new T.Vector3(sx, 4, sz + 7);
    this.hud(); this.resize();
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
      ts: now,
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
      ts: now,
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
      ts: now,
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
    var tt = document.createElement('div'); tt.style.cssText = 'flex:1;min-width:0'; tt.innerHTML = '<div style="font-weight:800;font-size:16px">椰林大廳</div>';
    this.onlineEl = document.createElement('div'); this.onlineEl.style.cssText = 'font-size:12px;opacity:.85'; tt.appendChild(this.onlineEl);
    top.appendChild(tt);
    this.coinEl = document.createElement('div'); this.coinEl.style.cssText = 'font-weight:700;font-size:14px;background:rgba(255,255,255,.16);padding:6px 10px;border-radius:999px'; top.appendChild(this.coinEl);
    top.appendChild(mkBtn('離開', 'background:rgba(255,255,255,.18);padding:8px 14px;box-shadow:none', function () { self.close(); }));
    el.appendChild(top);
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
        self.pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.004, 0.15, 0.95);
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
    trBar.style.cssText = 'position:absolute;right:12px;top:calc(max(10px,env(safe-area-inset-top)) + 68px);z-index:3;display:flex;gap:6px;align-items:center';
    if (this.world && this.world.hasBirdNpcs) {
      this.birdToggleBtn = mkBtn('隱藏鳥類', 'padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.toggleBirdsHidden(); });
      this.birdToggleBtn.title = '隱藏或顯示場景中的鳥類 NPC';
      if (this.birdToggleBtn.setAttribute) { this.birdToggleBtn.setAttribute('data-bird-toggle-btn', '1'); this.birdToggleBtn.setAttribute('data-birds-hidden', '0'); }
      trBar.appendChild(this.birdToggleBtn);
    }
    this.camModeBtn = mkBtn('第一人稱', 'padding:8px 12px;font-size:13px;border-radius:12px;background:rgba(30,26,22,.58);box-shadow:none;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);white-space:nowrap', function () { self.toggleFirstPerson(); });
    this.camModeBtn.title = '切換第一人稱 / 第三人稱視角 (V)';
    if (this.camModeBtn.setAttribute) { this.camModeBtn.setAttribute('data-cam-mode-btn', '1'); this.camModeBtn.setAttribute('data-cam-mode', '3p'); }
    trBar.appendChild(this.camModeBtn);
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
    side.style.cssText = 'position:absolute;right:14px;bottom:calc(30px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:flex-end;z-index:3';
    this.discussBtn = mkBtn('討論室', 'background:#4a7c8c;min-width:96px', function () { self.openDiscussMenu(); });
    if (this.discussBtn.setAttribute) this.discussBtn.setAttribute('data-lobby-discuss', '1');
    this.statsBtn = mkBtn('讀書分析', 'background:#2e7d5b;min-width:96px', function () { self.openStudyStats(); });
    this.examBtn = mkBtn('歷屆考題', 'background:#2b7cd3;min-width:96px;display:none', function () { self.enterExamMode(); });
    if (this.examBtn.setAttribute) this.examBtn.setAttribute('data-study-exam-btn', '1');
    this.studyBtn = mkBtn('讀書', 'background:#3f8f63;min-width:96px', function () { self.toggleStudy(); });
    this.restBtn = mkBtn('坐下休息', 'background:#4e9a78;min-width:96px', function () { self.toggleRest(); });
    if (this.restBtn.setAttribute) this.restBtn.setAttribute('data-lobby-rest-btn', '1');
    this.feedBtn = mkBtn('餵寵物', 'background:#e8833a;min-width:96px', function () { self.feedMenu(); });
    side.appendChild(this.discussBtn); side.appendChild(this.statsBtn); side.appendChild(this.examBtn); side.appendChild(this.feedBtn); side.appendChild(this.restBtn); side.appendChild(this.studyBtn); el.appendChild(side);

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
    var rc = new T.Raycaster(); rc.camera = this.cam; var best = fy + 0.8, cands = [0.8, -0.8, 1.6, -1.6, 2.4, -2.4, 0];
    for (var ci = 0; ci < cands.length; ci++) {
      var yw = fy + cands[ci], dir = new T.Vector3(Math.sin(yw) * Math.cos(0.38), Math.sin(0.38), Math.cos(yw) * Math.cos(0.38));
      rc.set(from, dir); rc.far = 2.8;
      if (!rc.intersectObject(this.world.group, true).length) { best = yw; break; }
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
    var r = this.me.root, d = { x: Math.round(r.position.x * 100) / 100, z: Math.round(r.position.z * 100) / 100, ry: Math.round(r.rotation.y * 100) / 100, act: this.sitting ? (this.sitMode === 'rest' ? 'sit' : 'study') : (this.moving ? 'walk' : 'idle'), seat: this.seat ? this.seat.id : '', petId: this.petId };
    if (root.PetSocial.petSummary) d.pets = this.petsData().map(root.PetSocial.petSummary);
    if (extra && extra.wave) { this.lastWave = extra.wave; }
    d.wave = this.lastWave && Date.now() - this.lastWave.ts < 4000 ? this.lastWave : null;
    root.PetSocial.setPresence(d, force);
  };
  Lobby.prototype.sync = function (list) {
    var self = this, seen = {}, myCode = this.S().owner.friendCode;
    if (!this.scene) return;
    list.forEach(function (v) {
      seen[v.code] = 1;
      var pl = self.players[v.code];
      var pList = v.pets && v.pets.length ? v.pets : (v.pet ? [v.pet] : []);
      if (!pl) {
        var c = self.makeChar(v.name, v.look, pList, false, v.goldTitle || '');
        c.root.position.set(v.x || 0, 0, v.z || 0); c.root.rotation.y = v.ry || 0;
        pl = self.players[v.code] = { code: v.code, name: v.name, c: c, cur: c.root.position, data: v, waveSeen: v.wave ? v.wave.ts : 0, wv: 0 };
      }
      var lk = JSON.stringify(v.look || {});
      if (lk !== pl.c.lookSig) {
        var pos = pl.c.root.position.clone(), ry = pl.c.root.rotation.y;
        self.scene.remove(pl.c.root); var nc = AV.build(v.look); nc.position.copy(pos); nc.rotation.y = ry; self.scene.add(nc);
        nc.add(pl.c.label); pl.c.root.children.forEach(function () {}); pl.c.root = nc; pl.c.lookSig = lk; pl.cur = nc.position;
      }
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
    });
    Object.keys(this.players).forEach(function (k) {
      if (seen[k]) return;
      var pl = self.players[k]; self.scene.remove(pl.c.root); (pl.c.pets || []).forEach(function (mp) { if (mp.pet) self.scene.remove(mp.pet); }); delete self.players[k];
    });
    this.onlineEl.textContent = '線上 ' + (Object.keys(this.players).length + 1) + ' 人';
  };
  Lobby.prototype.bubble = function (pl, text) {
    if (pl.bub) pl.c.root.remove(pl.bub);
    var b = AV.label(text, { bg: 'rgba(255,255,255,.95)', fg: '#2b2620', h: 0.32 }); b.position.y = 2.35; pl.c.root.add(b); pl.bub = b; pl.bubT = 2.5;
  };
  Lobby.prototype.collide = function (p, rad, skipTables) {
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
    var k = this.keys, jx = this.jx, jy = this.jy, me = this.me, r = me.root, act = 'idle', self = this;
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
      var sp = act === 'run' ? RUN : WALK * (0.5 + mag * 0.6);
      var cs = Math.cos(this.yaw), sn = Math.sin(this.yaw), nx = (jx * cs + jy * sn) / mag, nz = (-jx * sn + jy * cs) / mag;
      r.position.x += nx * sp * dt; r.position.z += nz * sp * dt;
      r.rotation.y += angDiff(Math.atan2(nx, nz), r.rotation.y) * Math.min(1, dt * 10);
      this.moving = true;
    }
    if (!this.auto) this.collide(r.position, 0.35);
    if (this.waveT > 0) { this.waveT -= dt; if (act === 'idle') act = 'wave'; }
    AV.animate(r, me.A, dt, act);
    if (this.meBubT > 0) { this.meBubT -= dt; if (this.meBubT <= 0 && this.meBub) { r.remove(this.meBub); this.meBub = null; } }
    r.position.y = (act === 'sit' && this.seat && this.seat.s && this.seat.s.kind === 'bench') ? 0.04 : 0;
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
          var psp = Math.min(dd * 2.2, pact === 'run' ? RUN * 1.1 : WALK * 1.05);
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
      var ract = v.act === 'study' ? 'study' : (v.act === 'sit' ? 'sit' : 'idle');
      if (ed > 8) { rp.x = tx; rp.z = tz; }
      else if (ed > 0.05) { var rs = Math.min(ed * 3, RUN); rp.x += ex / ed * rs * dt; rp.z += ez / ed * rs * dt; if (ed > 0.2 && ract !== 'study' && ract !== 'sit') ract = ed > 2.5 ? 'run' : 'walk'; }
      if (ract === 'walk' || ract === 'run') c.root.rotation.y += angDiff(Math.atan2(ex, ez), c.root.rotation.y) * Math.min(1, dt * 8);
      else c.root.rotation.y += angDiff(v.ry || 0, c.root.rotation.y) * Math.min(1, dt * 6);
      if (pl.wv > 0) { pl.wv -= dt; if (ract === 'idle') ract = 'wave'; }
      AV.animate(c.root, c.A, dt, ract);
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
          if (fd > 0.25) { pa = fd > 3 ? 'run' : 'walk'; var s2 = Math.min(fd * 2.2, RUN); rmp.pet.position.x += fx / fd * s2 * dt; rmp.pet.position.z += fz / fd * s2 * dt; rmp.pet.rotation.y += angDiff(Math.atan2(fx, fz), rmp.pet.rotation.y) * Math.min(1, dt * 8); }
          petPose(rmp.pet, rmp.ps, dt, pa, !!seat && fd <= 0.25);
        });
      }
      var mx = rp.x - r.position.x, mz = rp.z - r.position.z, md = Math.sqrt(mx * mx + mz * mz);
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
      var nearLib = r.position.z < -18 && Math.abs(r.position.x) < 18 && !this.sitting;
      this.libDiscussBar.style.display = nearLib ? 'flex' : 'none';
    }

    this.world.update(this.tt, dt);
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
      var cx = focus.x + Math.sin(yw) * Math.cos(ph) * dist, cz = focus.z + Math.cos(yw) * Math.cos(ph) * dist, cy = fh + Math.sin(ph) * dist;
      var a = 1 - Math.exp(-dt * 5);
      this.camPos.x += (cx - this.camPos.x) * a; this.camPos.y += (cy - this.camPos.y) * a; this.camPos.z += (cz - this.camPos.z) * a;
      this.cam.position.copy(this.camPos);
      this.lookAt = this.lookAt || new T.Vector3(focus.x, fh, focus.z);
      this.lookAt.x += (focus.x - this.lookAt.x) * a; this.lookAt.y += (fh - this.lookAt.y) * a; this.lookAt.z += (focus.z - this.lookAt.z) * a;
      this.cam.lookAt(this.lookAt);
    }
    if (this.moving && root.PetSocial) this.sendPresence(false);
    if (this.hint && this.tt > 7) { this.hint.remove(); this.hint = null; }
  };
  Lobby.prototype.close = function (silent) {
    if (this.state === 'closed') return;
    if (this.minimized && root.PetStudyBridge && root.PetStudyBridge.active && root.PetStudyBridge.active() && root.PetStudyBridge.active().source === 'lobby') {
      root.PetStudyBridge.clear();
    }
    this.minimized = false;
    this.saveLobbyStudy();
    if (this.statsModal) { this.statsModal.remove(); this.statsModal = null; }
    this.state = 'closed';
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.hb) clearInterval(this.hb);
    if (this.unsub) this.unsub();
    if (root.PetDiscuss && root.PetDiscuss.closeMenu) root.PetDiscuss.closeMenu();
    if (root.PetSocial) { root.PetSocial.leaveLobby(); root.PetSocial.closeChat(); }
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    if (this.onLbTitle) window.removeEventListener('petleaderboard:title', this.onLbTitle);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow || ''; current = null;
    if (!silent && root.PetUI && root.PetUI.open) root.PetUI.open();
  };

  var current = null;
  function start(petIds) {
    if (current) {
      if (current.minimized) current.resumeFromExam();
      return;
    }
    if (root.PetUI && root.PetUI.close) root.PetUI.close();
    current = new Lobby(petIds); current.open(petIds);
  }
  root.PetLobby = { shared: { petPose: petPose, mkBtn: mkBtn, angDiff: angDiff, clamp: clamp, openStudyStats: openStudyStats, fmtDur: fmtDur, STUDY_BOARD_DOC_ID: STUDY_BOARD_DOC_ID, publishStudyPost: publishStudyPost, toggleStudyPostLike: toggleStudyPostLike, deleteStudyPost: deleteStudyPost }, start: start, current: function () { return current; } };
})(typeof window !== 'undefined' ? window : globalThis);
