/* pet-room.js  我的房間：走動、寵物跟隨、魚缸、睡覺、書桌（讀書／玩手機計時）、右側抽屜（餵食／玩具／技能） */
(function (root) {
  'use strict';
  var T = null, I = null, AV = null, SH = null;
  var WALK = 2.2, RUN = 4.2, RW = 12, RD = 9, HW = RW / 2, HD = RD / 2;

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

  function buildRoom(fishPets) {
    var g = new T.Group(), boxes = [], tanks = [], M = I.mesh, toon = I.toon;
    function B(w, h, d) { return new T.BoxGeometry(w, h, d); }
    var floor = new T.Mesh(new T.PlaneGeometry(RW, RD), toon('#d9b88a')); floor.rotation.x = -Math.PI / 2; g.add(floor);
    function wall(w, x, z, ry, col) { var m = new T.Mesh(new T.PlaneGeometry(w, 3.6), toon(col)); m.position.set(x, 1.8, z); m.rotation.y = ry; g.add(m); }
    wall(RW, 0, -HD, 0, '#f6e7cf'); wall(RW, 0, HD, Math.PI, '#f6e7cf');
    wall(RD, -HW, 0, Math.PI / 2, '#f1dfc4'); wall(RD, HW, 0, -Math.PI / 2, '#f1dfc4');
    g.add(M(B(RW, 0.2, 0.1), '#c9a27a', 0, 0.1, -HD + 0.05));

    var win = new T.Group(); win.position.set(-1.2, 2.2, -HD + 0.04); g.add(win);
    win.add(M(B(2.4, 1.6, 0.06), '#ffffff', 0, 0, 0));
    var sky = new T.Mesh(new T.PlaneGeometry(2.1, 1.3), new T.MeshBasicMaterial({ color: 0xbfe6ff })); sky.position.z = 0.04; win.add(sky);
    win.add(M(B(0.06, 1.3, 0.06), '#ffffff', 0, 0, 0.06)); win.add(M(B(2.1, 0.06, 0.06), '#ffffff', 0, 0, 0.06));
    g.add(M(new T.CylinderGeometry(1.8, 1.8, 0.03, 36), '#eab5a8', 0, 0.02, 0.6));

    var bed = new T.Group(); bed.position.set(-4.6, 0, -2.95); g.add(bed);
    bed.add(M(B(2.1, 0.4, 3.0), '#a8703a', 0, 0.2, 0, 1, 1, 1, 0.03));
    bed.add(M(B(1.9, 0.22, 2.8), '#fff5e0', 0, 0.5, 0, 1, 1, 1, 0.03));
    bed.add(M(B(1.95, 0.14, 1.7), '#7da7d9', 0, 0.66, 0.55, 1, 1, 1, 0.03));
    bed.add(M(B(1.2, 0.16, 0.55), '#ffffff', 0, 0.68, -1.05, 1, 1, 1, 0.04));
    bed.add(M(B(2.1, 0.95, 0.12), '#7a4e26', 0, 0.7, -1.44, 1, 1, 1, 0.03));
    boxes.push({ x0: -5.65, x1: -3.55, z0: -4.45, z1: -1.45 });

    var desk = new T.Group(); desk.position.set(3.4, 0, -3.55); g.add(desk);
    desk.add(M(B(2.6, 0.1, 1.1), '#a8703a', 0, 0.64, 0, 1, 1, 1, 0.03));
    [[-1.2, -0.45], [1.2, -0.45], [-1.2, 0.45], [1.2, 0.45]].forEach(function (q) { desk.add(M(B(0.1, 0.6, 0.1), '#7a4e26', q[0], 0.3, q[1])); });
    boxes.push({ x0: 2.1, x1: 4.7, z0: -4.45, z1: -3.0 });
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
      tanks.push({ pet: fp, g: f });
    });
    return {
      group: g, boxes: boxes, tanks: tanks,
      bed: { side: { x: -3.0, z: -2.4 }, lie: { x: -4.6, y: 0.9, z: -2.78 }, pet: { x: -3.0, z: -1.85 } },
      desk: { seat: { x: 3.4, z: -2.8, ry: Math.PI }, out: { x: 3.4, z: -1.7 }, pet: { x: 2.3, z: -2.5 } }
    };
  }

  function controls(parent, host) {
    var look = div('position:absolute;inset:0;z-index:1;touch-action:none'); parent.appendChild(look);
    var drag = null;
    look.addEventListener('pointerdown', function (e) { drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw: host.yaw, pitch: host.pitch }; look.setPointerCapture(e.pointerId); });
    look.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      host.yaw = drag.yaw - (e.clientX - drag.x) * 0.008;
      host.pitch = SH.clamp(drag.pitch + (e.clientY - drag.y) * 0.004, 0.25, 1.2);
    });
    function lu(e) { if (drag && e.pointerId === drag.id) drag = null; }
    look.addEventListener('pointerup', lu); look.addEventListener('pointercancel', lu);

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
  }

  function Room(petId) {
    this.petId = petId; this.keys = {}; this.jx = 0; this.jy = 0; this.yaw = 0; this.pitch = 0.7; this.tt = 0; this.state = 'load';
    this.mode = 'free'; this.dim = 1; this.sess = null; this.want = ''; this.statusKey = '';
    this.feed = null; this.fx = null; this.dOpen = false; this.dTab = 'feed';
  }
  Room.prototype.S = function () { return root.PetUI.state(); };
  Room.prototype.petData = function () { return root.PetCore.findPet(this.S(), this.petId); };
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
    this.ld = div('position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#6b4a2a;font-size:16px;font-weight:600', '走進房間…');
    el.appendChild(this.ld); this.el = el; document.body.appendChild(el);
    this.blockUi();
    this.prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden';
    this.kd = function (e) { if (e.target && e.target.tagName === 'INPUT') return; self.keys[e.key.toLowerCase()] = true; };
    this.ku = function (e) { self.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku);
    root.Pet3D.loadThree().then(function () {
      I = root.Pet3D._i(); T = I.T; AV = root.PetAvatar; self.build();
    }, function () { self.ld.textContent = '3D 載入失敗，請連線後再試'; setTimeout(function () { self.close(); }, 1800); });
  };
  Room.prototype.build = function () {
    var self = this, C = root.PetCore, p = this.petData(), S = this.S(), o = S.owner;
    if (!p) { this.close(); return; }
    var st = root.Pet3D.stage && root.Pet3D.stage(); if (st) st.setActive(false);
    this.ld.remove();
    this.ren = new T.WebGLRenderer({ antialias: true }); this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.domElement.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    this.el.appendChild(this.ren.domElement);
    this.scene = new T.Scene(); this.scene.background = new T.Color('#f1dfc4');
    this.cam = new T.PerspectiveCamera(50, 1.6, 0.1, 80);
    this.hemi = new T.HemisphereLight(0xffffff, 0xd9c2a0, 1.15); this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffffff, 1.3); this.sun.position.set(4, 9, 6); this.scene.add(this.sun);
    this.world = buildRoom(S.pets.filter(function (x) { return C.spOf(x) === 'fish'; }));
    this.scene.add(this.world.group);

    this.me = { root: AV.build(o.look), A: AV.newAnim() };
    this.me.root.position.set(0, 0, 2.6); this.me.root.rotation.y = Math.PI;
    var lb = AV.label(o.name || '玩家', { bg: 'rgba(232,131,58,.9)' }); lb.position.y = 1.95; this.me.root.add(lb);
    this.me.shadow = shadow(0.42, 0.22); this.me.root.add(this.me.shadow); this.scene.add(this.me.root);
    if (C.spOf(p) !== 'fish') {
      this.pet = I.buildPet(p, 0.9); this.ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 3 };
      var sc = this.pet.userData.scale, ps = shadow(0.5, 0.2); ps.scale.set(1 / sc, 1.4 / sc, 1); this.pet.add(ps);
      this.pet.position.set(-0.8, 0, 3.6); this.scene.add(this.pet);
    }
    this.camPos = new T.Vector3(0, 5, 8); this.lookAt = new T.Vector3(0, 1, 2.6);
    this.hud(); this.resize();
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
    top.appendChild(div('flex:1;min-width:0;font-weight:800;font-size:16px', '我的房間'));
    this.coinEl = div('font-weight:700;font-size:14px;background:rgba(255,255,255,.16);padding:6px 10px;border-radius:999px'); top.appendChild(this.coinEl);
    top.appendChild(SH.mkBtn('離開', 'background:rgba(255,255,255,.18);padding:8px 14px;box-shadow:none', function () { self.close(); }));
    this.el.appendChild(top);
    var tip = 'position:absolute;left:50%;transform:translateX(-50%);top:calc(max(10px,env(safe-area-inset-top)) + 66px);font-size:13px;padding:8px 14px;border-radius:999px;pointer-events:none;white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;z-index:3;';
    this.hint = div(tip + 'background:rgba(30,26,22,.55)', ('ontouchstart' in window) ? '左下搜桿移動，右邊滑動轉視角' : 'WASD 移動，拖曳畫面轉視角');
    this.el.appendChild(this.hint);
    this.statusEl = div(tip + 'display:none;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums'); this.el.appendChild(this.statusEl);
    controls(this.el, this);
    this.side = div('position:absolute;right:14px;bottom:calc(30px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:flex-end;z-index:3');
    this.sleepBtn = SH.mkBtn('睡覺', 'background:#5a6fb8;min-width:96px', function () { self.toggleSleep(); });
    this.studyBtn = SH.mkBtn('讀書', 'background:#3f8f63;min-width:96px', function () { self.pickDesk('study'); });
    this.phoneBtn = SH.mkBtn('玩手機', 'background:#8d6bd1;min-width:96px', function () { self.pickDesk('phone'); });
    this.pauseBtn = SH.mkBtn('暫停', 'background:#d9822b;min-width:96px', function () { self.togglePause(); });
    this.endBtn = SH.mkBtn('結束', 'background:#c0392b;min-width:96px', function () { self.endSession(); });
    [this.sleepBtn, this.studyBtn, this.phoneBtn, this.pauseBtn, this.endBtn].forEach(function (b) { self.side.appendChild(b); });
    this.el.appendChild(this.side);
    this.buildDrawer();
    this.syncBtns(); this.updCoins();
  };
  Room.prototype.updCoins = function () { if (this.coinEl) this.coinEl.textContent = this.S().coins + ' 金幣'; };

  /* ---------- 右側抽屜：餵食／玩具／技能 ---------- */
  Room.prototype.buildDrawer = function () {
    var self = this;
    this.dHandle = SH.mkBtn('抽屜', 'position:absolute;right:0;top:50%;transform:translateY(-50%);z-index:4;border-radius:14px 0 0 14px;padding:14px 8px;background:rgba(30,26,22,.65);box-shadow:none;font-size:14px', function () { self.toggleDrawer(true); });
    this.el.appendChild(this.dHandle);
    var pn = div('position:absolute;right:0;top:calc(max(10px,env(safe-area-inset-top)) + 66px);bottom:calc(14px + env(safe-area-inset-bottom));width:min(300px,78vw);background:rgba(255,255,255,.97);color:#2b2620;border-radius:18px 0 0 18px;padding:10px;z-index:5;display:flex;flex-direction:column;box-shadow:-6px 0 24px rgba(0,0,0,.28);transform:translateX(110%);transition:transform .22s ease;pointer-events:none');
    pn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    var tabs = div('display:flex;gap:6px;align-items:center;margin-bottom:8px');
    this.dTabBtns = {};
    [['feed', '餵食'], ['toy', '玩具'], ['skill', '技能']].forEach(function (t) {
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
    if (this.dOpen) this.renderDrawer();
  };
  Room.prototype.go = function (fn) {
    var self = this;
    return function () { self.toggleDrawer(false); fn(); };
  };
  Room.prototype.renderDrawer = function () {
    if (!this.dOpen || !this.dBody) return;
    var self = this, p = this.petData(), C = root.PetCore, body = this.dBody, k;
    while (body.firstChild) body.removeChild(body.firstChild);
    for (k in this.dTabBtns) {
      var on = k === this.dTab;
      this.dTabBtns[k].style.background = on ? '#2b2620' : '#f1ebe3';
      this.dTabBtns[k].style.color = on ? '#fff' : '#2b2620';
    }
    if (!p) return;
    if (this.dTab === 'feed') this.drawFeed(p, C, body);
    else if (this.dTab === 'toy') this.drawToy(p, C, body);
    else this.drawSkill(p, C, body);
  };
  function head(text) { return div('font-weight:800;font-size:15px;margin:2px 4px 8px', text); }
  function grid() { return div('display:grid;grid-template-columns:1fr 1fr;gap:6px'); }
  Room.prototype.drawFeed = function (p, C, body) {
    var self = this, g = grid();
    body.appendChild(head('餵 ' + p.name + '（今天 ' + p.meals + ' 餐，零食 ' + p.snacks + ' 個）'));
    C.MEALS.forEach(function (x) {
      g.appendChild(dbtn(x.name, x.price + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.feed(self.S(), p.id, x.id, Date.now()), 'kibble'); })));
    });
    g.appendChild(dbtn(C.food(p).canned, C.CFG.cannedPrice + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.feed(self.S(), p.id, 'canned', Date.now()), 'canned'); }), '#c48a2c'));
    C.snackList(p).forEach(function (x) {
      g.appendChild(dbtn(x.name, C.CFG.snackPrice + ' 金幣', self.go(function () { if (!self.canAct()) return; self.doFeed(C.snack(self.S(), p.id, Date.now(), x.id), 'snack', x.id); })));
    });
    body.appendChild(g);
  };
  Room.prototype.drawToy = function (p, C, body) {
    var self = this, g = grid(), n = 0;
    body.appendChild(head(p.name + ' 的玩具'));
    Object.keys(C.TOYS).forEach(function (k) {
      var it = C.TOYS[k];
      if (it.sp.indexOf(C.spOf(p)) < 0) return;
      n++;
      var owned = p.items && p.items[k], done = p.daily && p.daily[k], gain = k === 'toy' ? C.CFG.toyGain : C.CFG.scratchGain;
      if (!owned) { g.appendChild(dbtn(it.name, '未購買（商店）', function () { self.toast('先到商店買 ' + it.name); }, '#9a9186', true)); return; }
      g.appendChild(dbtn(it.name, done ? '今天玩過了' : '+' + gain + ' 開心', self.go(function () {
        if (!self.canAct()) return;
        var r = C.useToy(self.S(), p.id, k, Date.now());
        self.afterAct(r, 'jump');
      }), '#2e78b7', done));
    });
    if (!n) body.appendChild(div('color:#8a7f72;font-size:13px;padding:6px', '這隻寵物沒有適合的玩具'));
    else body.appendChild(g);
  };
  Room.prototype.drawSkill = function (p, C, body) {
    var self = this, g = grid(), n = 0, tr = p.tricks || {};
    body.appendChild(head(p.name + ' 的技能'));
    ['shake', 'down', 'spin', 'grin', 'nails'].forEach(function (k) {
      if (!C.trickOk(p, k)) return;
      n++;
      if (!tr[k]) { g.appendChild(dbtn(k === 'nails' ? '剪指甲' : C.TRICKS[k].name, '未學會（商店）', function () { self.toast('先到商店學技能'); }, '#9a9186', true)); return; }
      if (k === 'nails') {
        g.appendChild(dbtn('剪指甲', C.nailDue(p, Date.now()) ? '該剪了' : '還不用', self.go(function () {
          if (!self.canAct()) return;
          self.afterAct(C.trimNails(self.S(), p.id, Date.now()), 'jump');
        }), '#8a4bb8'));
        return;
      }
      g.appendChild(dbtn(C.TRICKS[k].name, p.tricksToday >= C.CFG.trickMax ? '今天練夠了' : '+' + C.CFG.trickGain + ' 開心', self.go(function () {
        if (!self.canAct()) return;
        self.afterAct(C.perform(self.S(), p.id, k, Date.now()), k === 'spin' ? 'spin' : k === 'down' ? 'down' : 'jump');
      }), '#8a4bb8'));
    });
    if (!n) body.appendChild(div('color:#8a7f72;font-size:13px;padding:6px', '這隻寵物沒有技能可練'));
    else body.appendChild(g);
  };
  Room.prototype.canAct = function () {
    if (this.mode !== 'free') { this.toast(this.mode === 'desk' || this.mode === 'toDesk' ? '先離開書桌再操作' : '先起床再操作'); return false; }
    if (this.feed || this.fx) { this.toast('等牲忙完再試'); return false; }
    return true;
  };
  Room.prototype.afterAct = function (r, kind) {
    this.toast(r.msg);
    if (!r.ok) return;
    root.PetStore.save(this.S()); this.updCoins();
    if (this.pet) this.fx = { kind: kind, t: kind === 'down' ? 2.5 : kind === 'spin' ? 1.6 : 1.3 };
    this.renderDrawer();
  };
  Room.prototype.doFeed = function (r, kind, snackId) {
    var C = root.PetCore;
    this.toast(r.msg);
    if (!r.ok) return;
    root.PetStore.save(this.S()); this.updCoins();
    var p = this.petData(), st = C.feedStyle(p), obj = I.feedProp(st, kind === 'snack' ? null : kind, kind === 'snack' ? snackId : null), dur = kind === 'snack' ? 2.2 : 3.6, fy = 0;
    if (this.pet) {
      var pet = this.pet, U = pet.userData, reach = (U.tl * 0.85 + U.hr * 0.8) * U.scale, hy = (U.upperBase + U.headBase) * U.scale;
      fy = pet.rotation.y;
      if (st === 'flake') obj.position.set(pet.position.x, U.scale * 1.02, pet.position.z);
      else obj.position.set(pet.position.x + Math.sin(fy) * reach, st === 'tongs' ? hy : 0, pet.position.z + Math.cos(fy) * reach);
      if (st === 'tongs') obj.rotation.y = fy;
    } else {
      var tk = null; this.world.tanks.forEach(function (t) { if (t.pet.id === p.id) tk = t; });
      if (tk) { var tp = tk.g.parent.position; obj.position.set(tp.x, 0.64 + tk.g.userData.scale * 1.02, tp.z); }
    }
    this.scene.add(obj); this.feed = { obj: obj, t: dur, tot: dur, face: fy };
    this.renderDrawer();
  };
  Room.prototype.setStatus = function (text, bg) {
    var key = text + '|' + (bg || ''); if (key === this.statusKey) return; this.statusKey = key;
    this.statusEl.textContent = text; this.statusEl.style.display = text ? 'block' : 'none';
    if (bg) this.statusEl.style.background = bg;
    if (text && this.hint) { this.hint.remove(); this.hint = null; }
  };
  Room.prototype.setMode = function (m) { this.mode = m; this.syncBtns(); };
  Room.prototype.syncBtns = function () {
    var m = this.mode, bed = m === 'toBed' || m === 'sleep', desk = m === 'desk', k = this.sess ? this.sess.kind : this.want;
    this.sleepBtn.textContent = bed ? '起床' : '睡覺';
    this.sleepBtn.style.display = (m === 'free' || bed) ? '' : 'none';
    this.studyBtn.style.display = this.phoneBtn.style.display = bed ? 'none' : '';
    this.pauseBtn.style.display = this.endBtn.style.display = desk ? '' : 'none';
    this.pauseBtn.textContent = this.sess && !this.sess.run ? '繼續' : '暫停';
    this.studyBtn.style.outline = (desk || m === 'toDesk') && k === 'study' ? '3px solid #fff' : 'none';
    this.phoneBtn.style.outline = (desk || m === 'toDesk') && k === 'phone' ? '3px solid #fff' : 'none';
  };
  Room.prototype.toggleSleep = function () {
    if (this.mode !== 'free') { this.wake(); return; }
    var b = this.world.bed.side, p = this.me.root.position;
    if (Math.hypot(b.x - p.x, b.z - p.z) > 3.5) { this.toast('走到床旁邊再按睡覺'); return; }
    this.setMode('toBed');
  };
  Room.prototype.wake = function () {
    var s = this.world.bed.side, r = this.me.root;
    if (this.mode === 'sleep') r.position.set(s.x, r.position.y, s.z);
    this.setMode('free'); this.setStatus('');
  };
  Room.prototype.pickDesk = function (kind) {
    if (this.mode === 'desk') { this.sess.kind = kind; this.syncBtns(); return; }
    if (this.mode === 'toDesk') { this.want = kind; this.syncBtns(); return; }
    var s = this.world.desk.seat, p = this.me.root.position;
    if (Math.hypot(s.x - p.x, s.z - p.z) > 4) { this.toast('走到書桌旁邊再按'); return; }
    this.want = kind; this.setMode('toDesk');
  };
  Room.prototype.tick = function () {
    var s = this.sess; if (!s) return;
    var now = Date.now();
    if (s.run) {
      s.sec[s.kind] += (now - s.last) / 1000;
      var n = Math.floor(s.sec.study / 600) - s.paid;
      if (n > 0) {
        var S = this.S(); s.paid += n; S.coins += n; root.PetStore.save(S); this.updCoins();
        this.toast('讀書滿 ' + (s.paid * 10) + ' 分鐘，+' + n + ' 金幣');
      }
    }
    s.last = now;
  };
  Room.prototype.togglePause = function () {
    if (!this.sess) return;
    this.tick(); this.sess.run = !this.sess.run; this.sess.last = Date.now(); this.syncBtns();
  };
  Room.prototype.endSession = function () {
    var s = this.sess; if (!s) return;
    this.tick(); this.sess = null;
    if (this.mode === 'desk') { var o = this.world.desk.out, p = this.me.root.position; p.x = o.x; p.z = o.z; this.setMode('free'); }
    this.setStatus('');
    this.toast('讀書 ' + fmt(s.sec.study) + '・玩手機 ' + fmt(s.sec.phone) + (s.paid ? '・+' + s.paid + ' 金幣' : ''));
  };
  Room.prototype.collide = function (p, rad) {
    var b = this.world.boxes, i;
    for (i = 0; i < b.length; i++) pushOut(p, rad, b[i]);
    p.x = SH.clamp(p.x, -HW + 0.4, HW - 0.4); p.z = SH.clamp(p.z, -HD + 0.4, HD - 0.4);
  };
  Room.prototype.frame = function (ts) {
    if (this.state !== 'play') return;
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
    if (mag > 0.1 && (this.mode === 'toBed' || this.mode === 'sleep')) this.wake();
    if (mag > 0.1 && this.mode === 'toDesk') this.setMode('free');
    if (this.mode !== 'sleep') r.position.y += -r.position.y * Math.min(1, dt * 8);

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
      this.setStatus((ss.kind === 'phone' ? '玩手機 ' : '讀書中 ') + fmt(ss.sec[ss.kind]) + (ss.run ? '' : '（暫停）') + (ss.kind === 'study' && ss.paid ? '・+' + ss.paid + ' 金幣' : ''),
        !ss.run ? 'rgba(90,90,100,.85)' : ss.kind === 'phone' ? 'rgba(110,80,180,.85)' : 'rgba(63,143,99,.85)');
    }
    if (this.mode === 'sleep') {
      var l = bed.lie, kk = Math.min(1, dt * 4);
      r.position.x += (l.x - r.position.x) * kk; r.position.y += (l.y - r.position.y) * kk; r.position.z += (l.z - r.position.z) * kk;
      r.rotation.y += SH.angDiff(0, r.rotation.y) * Math.min(1, dt * 6);
      act = 'sleep';
    }
    AV.animate(r, this.me.A, dt, act);
    this.me.shadow.visible = this.mode !== 'sleep';

    var pet = this.pet, sleeping = this.mode === 'sleep', rest = sleeping ? { t: bed.pet, f: bed.lie } : (this.mode === 'desk' ? { t: desk.pet, f: desk.seat } : null);
    var fd = this.feed, fx = this.fx;
    if (fd) {
      fd.t -= dt;
      var ff = fd.obj.userData && fd.obj.userData.food, lf = Math.max(0.05, fd.t / fd.tot);
      if (ff) ff.scale.setScalar(lf); else fd.obj.scale.setScalar(lf);
      if (fd.t <= 0) { this.scene.remove(fd.obj); this.feed = null; fd = null; }
    }
    if (fx) { fx.t -= dt; if (fx.t <= 0) { this.fx = null; fx = null; } }
    if (pet) {
      var pact = 'idle', arrived = false, hold = !!fd || (!!fx && (fx.kind === 'spin' || fx.kind === 'down'));
      if (fd) {
        pact = 'eat';
        pet.rotation.y += SH.angDiff(fd.face, pet.rotation.y) * Math.min(1, dt * 6);
      } else if (hold) {
        if (fx.kind === 'spin') pet.rotation.y += dt * 4;
      } else {
        var bk = r.rotation.y + 2.4, ptx = r.position.x + Math.sin(bk) * 1.1, ptz = r.position.z + Math.cos(bk) * 1.1;
        if (rest) { ptx = rest.t.x; ptz = rest.t.z; }
        var dx = ptx - pet.position.x, dz = ptz - pet.position.z, dd = Math.sqrt(dx * dx + dz * dz);
        arrived = dd <= 0.25;
        if (!arrived) {
          pact = dd > 3 ? 'run' : 'walk';
          var psp = Math.min(dd * 2.2, pact === 'run' ? RUN : WALK * 1.05);
          pet.position.x += dx / dd * psp * dt; pet.position.z += dz / dd * psp * dt;
          pet.rotation.y += SH.angDiff(Math.atan2(dx, dz), pet.rotation.y) * Math.min(1, dt * 8);
        } else {
          var fx2 = rest ? rest.f.x : r.position.x, fz = rest ? rest.f.z : r.position.z;
          pet.rotation.y += SH.angDiff(Math.atan2(fx2 - pet.position.x, fz - pet.position.z), pet.rotation.y) * Math.min(1, dt * 3);
        }
      }
      pet.position.y = fx && fx.kind === 'jump' ? Math.abs(Math.sin(this.tt * 9)) * 0.25 : 0;
      this.collide(pet.position, 0.2 + pet.userData.scale * 0.2);
      SH.petPose(pet, this.ps, dt, pact, (!!rest && arrived) || (!!fx && fx.kind === 'down'));
    }
    this.world.tanks.forEach(function (t) { var U = t.g.userData; if (U.swimFn) U.swimFn(self.tt, false); });

    this.dim += ((sleeping ? 0.55 : 1) - this.dim) * Math.min(1, dt * 3);
    this.hemi.intensity = 1.15 * this.dim; this.sun.intensity = 1.3 * this.dim;

    var focus = r.position, dist = 5.2, ph = this.pitch, fh = 1.0;
    var cx = focus.x + Math.sin(this.yaw) * Math.cos(ph) * dist, cz = focus.z + Math.cos(this.yaw) * Math.cos(ph) * dist, cy = fh + Math.sin(ph) * dist;
    var a = 1 - Math.exp(-dt * 5);
    this.camPos.x += (cx - this.camPos.x) * a; this.camPos.y += (cy - this.camPos.y) * a; this.camPos.z += (cz - this.camPos.z) * a;
    this.lookAt.x += (focus.x - this.lookAt.x) * a; this.lookAt.y += (fh - this.lookAt.y) * a; this.lookAt.z += (focus.z - this.lookAt.z) * a;
    this.cam.position.copy(this.camPos); this.cam.lookAt(this.lookAt);
    if (this.hint && this.tt > 7) { this.hint.remove(); this.hint = null; }
  };
  Room.prototype.close = function () {
    if (this.state === 'closed') return;
    this.endSession(); this.state = 'closed';
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    if (this.onResize) window.removeEventListener('resize', this.onResize);
    this.unblockUi();
    if (this.ren) { this.ren.dispose(); if (this.ren.forceContextLoss) this.ren.forceContextLoss(); }
    this.el.remove(); document.body.style.overflow = this.prevOverflow;
    current = null;
    if (root.PetUI) root.PetUI.open();
  };

  var current = null;
  function start(petId) {
    if (current) return;
    SH = root.PetLobby && root.PetLobby.shared;
    if (!SH) { if (root.PetUI) root.PetUI.toast('房間需要先更新 pet-lobby.js（shared 匯出）'); return; }
    if (root.PetUI) root.PetUI.close();
    current = new Room(petId); current.open();
  }
  root.PetRoom = { start: start, current: function () { return current; } };
})(typeof window !== 'undefined' ? window : globalThis);
