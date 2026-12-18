/* pet-avatar.js  飼主形象（Three.js） */
(function (root) {
  'use strict';
  var T = null, I = null;
  function need() { if (!T) { I = root.Pet3D._i(); T = I.T; } }
  function L() { return root.PetCore.LOOK; }
  function col(arr, i) { return arr[Math.max(0, Math.min(arr.length - 1, i | 0))]; }
  function cap(r, len) { return new T.CapsuleGeometry(r, len, 6, 12); }

  function P(kind, c, extra) {
    if (I && typeof I.mat === 'function') return I.mat(kind, c, extra);
    return (I && typeof I.toon === 'function') ? I.toon(c, extra) : new T.MeshBasicMaterial({ color: c });
  }
  function withKind(kind, fn) {
    if (I && typeof I.withMatKind === 'function') return I.withMatKind(kind, fn);
    return fn();
  }
  function metalMat(kind, extra) {
    var isGold = kind === 1;
    var c = isGold ? '#f5c748' : '#dde4ee';
    var em = isGold ? '#5a3a00' : '#263240';
    var opts = { metalness: 0.78, roughness: 0.22, emissive: em, emissiveIntensity: 0.16 };
    if (extra) for (var k in extra) opts[k] = extra[k];
    return P('metal', c, opts);
  }
  function lensMat(hex, opacity, shininess) {
    var op = opacity == null ? 0.92 : opacity;
    return P('glass', hex, {
      metalness: shininess || 0.35,
      roughness: 0.10,
      transparent: op < 1,
      opacity: op,
      depthWrite: op >= 1
    });
  }
  function makeCanvasMat(w, h, drawFn, opts) {
    opts = opts || {};
    if (typeof document === 'undefined' || !document.createElement || !T.CanvasTexture) {
      return new T.MeshBasicMaterial({ color: opts.fallback || '#222630' });
    }
    try {
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var ctx = cv.getContext && cv.getContext('2d');
      if (!ctx) return new T.MeshBasicMaterial({ color: opts.fallback || '#222630' });
      drawFn(ctx, w, h);
      var tex = new T.CanvasTexture(cv);
      if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      return new T.MeshBasicMaterial({ map: tex, transparent: !!opts.transparent, side: opts.doubleSide ? T.DoubleSide : undefined });
    } catch (e) {
      return new T.MeshBasicMaterial({ color: opts.fallback || '#222630' });
    }
  }
  function vetLifePatchMat(bgHex, inkHex) {
    return makeCanvasMat(256, 128, function (x, w, h) {
      x.clearRect(0, 0, w, h);
      if (bgHex) {
        x.fillStyle = bgHex;
        x.fillRect(0, 0, w, h);
      }
      x.fillStyle = inkHex || '#fffaf0';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '800 54px -apple-system,"PingFang TC","Noto Sans TC",Georgia,sans-serif';
      x.fillText('Vet life', w / 2, h / 2 - 4);
      x.fillStyle = inkHex || '#fffaf0';
      x.globalAlpha = 0.75;
      x.fillRect(w * 0.24, h * 0.78, w * 0.52, 5);
    }, { transparent: true, fallback: inkHex || '#fffaf0' });
  }
  function vmWatchScreenMat(accent) {
    return makeCanvasMat(128, 128, function (x, w, h) {
      x.fillStyle = '#0e131b';
      x.fillRect(0, 0, w, h);
      x.strokeStyle = accent || '#4ce0a0';
      x.lineWidth = 7;
      x.beginPath();
      x.arc(w / 2, h / 2, 48, -Math.PI * 0.65, Math.PI * 1.15);
      x.stroke();
      x.fillStyle = '#7be6ff';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '900 38px -apple-system,"PingFang TC",sans-serif';
      x.fillText('VM', w / 2, h / 2 - 12);
      x.fillStyle = '#ffffff';
      x.font = '700 22px ui-monospace,Menlo,monospace';
      x.fillText('10:09', w / 2, h / 2 + 24);
    }, { fallback: '#0e131b' });
  }
  function varsityBadgeMat() {
    return makeCanvasMat(128, 128, function (x, w, h) {
      x.clearRect(0, 0, w, h);
      x.fillStyle = '#f8f2e2';
      x.beginPath();
      x.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
      x.fill();
      x.lineWidth = 8;
      x.strokeStyle = '#c89b3c';
      x.stroke();
      x.fillStyle = '#1e2d4d';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.font = '900 54px -apple-system,Georgia,sans-serif';
      x.fillText('VM', w / 2, h / 2 + 3);
    }, { transparent: true, fallback: '#f8f2e2' });
  }

  function isLightColor(hex) {
    if (!hex || hex.charAt(0) !== '#') return false;
    var c = parseInt(hex.slice(1), 16);
    if (isNaN(c)) return false;
    return (0.299 * ((c >> 16) & 255) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255)) > 175;
  }

  // ===== Phase 4B: Sculpted Avatar Face, Layered Eyes & Streamlined Hair Locks =====
  var faceTexCache = {};
  function makeAvatarFaceTex(skinHex, fem, isSenior) {
    var key = skinHex + '|' + (fem ? 1 : 0) + '|' + (isSenior ? 1 : 0);
    if (faceTexCache[key] !== undefined) return faceTexCache[key];
    if (typeof document === 'undefined' || !document.createElement || !T.CanvasTexture) {
      faceTexCache[key] = null;
      return null;
    }
    try {
      var cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      var ctx = cv.getContext && cv.getContext('2d');
      if (!ctx) { faceTexCache[key] = null; return null; }
      ctx.fillStyle = skinHex;
      ctx.fillRect(0, 0, 256, 256);
      // Soft jaw & temple contour shading (equirectangular sphere UV: front face around u=0.25)
      var jawG = ctx.createLinearGradient(0, 150, 0, 256);
      jawG.addColorStop(0, 'rgba(120,72,54,0)');
      jawG.addColorStop(1, 'rgba(108,64,48,0.16)');
      ctx.fillStyle = jawG;
      ctx.fillRect(0, 150, 256, 106);
      // Subtle forehead/nose-bridge warm highlight
      var hiG = ctx.createRadialGradient(64, 122, 4, 64, 122, 42);
      hiG.addColorStop(0, 'rgba(255,244,234,0.16)');
      hiG.addColorStop(1, 'rgba(255,244,234,0)');
      ctx.fillStyle = hiG;
      ctx.fillRect(16, 76, 96, 96);
      // Soft rosy cheek blush gradients
      var blushAlpha = isSenior ? 0.18 : (fem ? 0.30 : 0.16);
      var blushRGB = isSenior ? '218,136,128' : '244,132,158';
      [44, 84].forEach(function (cx) {
        var bg = ctx.createRadialGradient(cx, 146, 2, cx, 146, 18);
        bg.addColorStop(0, 'rgba(' + blushRGB + ',' + blushAlpha + ')');
        bg.addColorStop(1, 'rgba(' + blushRGB + ',0)');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - 20, 126, 40, 40);
      });
      if (isSenior) {
        // Gentle warm under-eye & smile-line contour for senior NPC
        ctx.strokeStyle = 'rgba(135,92,74,0.18)';
        ctx.lineWidth = 2;
        [48, 80].forEach(function (ex) {
          ctx.beginPath();
          ctx.arc(ex, 126, 9, 0.25 * Math.PI, 0.75 * Math.PI);
          ctx.stroke();
        });
      }
      var tex = new T.CanvasTexture(cv);
      if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
      tex.needsUpdate = true;
      faceTexCache[key] = tex;
      return tex;
    } catch (e) {
      faceTexCache[key] = null;
      return null;
    }
  }
  function makeHeadMat(skinHex, fem, isSenior) {
    var ftex = makeAvatarFaceTex(skinHex, fem, isSenior);
    if (ftex && I && typeof I.texMat === 'function') {
      return I.texMat('skin', skinHex, { map: ftex });
    }
    return P('skin', skinHex);
  }
  function hairLockGeo() {
    return (I && typeof I.teardropTuftGeo === 'function') ? I.teardropTuftGeo({ segs: 8 }) : I.sph(1);
  }
  function addHairLock(parent, mat, x, y, z, sx, sy, sz, rx, ry, rz) {
    var lk = I.mesh(hairLockGeo(), mat, x, y, z, sx, sy, sz, 0.032);
    if (rx) lk.rotation.x = rx;
    if (ry) lk.rotation.y = ry;
    if (rz) lk.rotation.z = rz;
    lk.userData = { hairLock: true };
    parent.add(lk);
    return lk;
  }
  function addSculptedHeadBase(head, hr, faceW, headMat, skinMat, fem, isSenior, hasBelly) {
    var M = I.mesh, S = I.sph;
    // Main cranium with soft facial shading texture
    var cranium = M(S(hr), headMat, 0, 0.008, 0, faceW, 0.94, 0.94, 0.036);
    head.add(cranium);
    // Softened jawline & chin taper
    var jawW = faceW * (fem ? 0.80 : (isSenior ? 0.82 : 0.85));
    head.add(M(S(hr * 0.74), skinMat, 0, -hr * 0.25, hr * 0.14, jawW, 0.72, 0.80));
    // Subtle zygomatic cheek softness
    [-1, 1].forEach(function (sd) {
      head.add(M(S(hr * 0.34), skinMat, sd * hr * 0.50 * faceW, -hr * 0.14, hr * 0.52, 0.85, 0.78, 0.62));
    });
    if (hasBelly) {
      [-1, 1].forEach(function (sd) {
        head.add(M(S(0.085), skinMat, sd * 0.165 * faceW, -0.085, hr * 0.56, 1.0, 0.85, 0.72));
      });
    }
  }
  function buildAvatarLayeredEye(head, r, fem, isSenior, skinHex, sd, ex, ey, ez) {
    var M = I.mesh, S = I.sph;
    // Stationary 3D orbital socket rim & upper eyelid arch (stays anchored during blink)
    var socketG = new T.Group();
    socketG.position.set(ex, ey, ez - r * 0.18);
    socketG.rotation.y = sd * 0.18;
    var lidCol = isSenior ? '#c9a68e' : '#d2a992';
    var lidArch = new T.Mesh(new T.TorusGeometry(r * 1.12, r * 0.17, 6, 14, Math.PI), P('skin', lidCol));
    lidArch.position.set(0, r * 0.16, r * 0.24);
    lidArch.scale.set(1.06, fem ? 1.15 : 1.0, 0.65);
    socketG.add(lidArch);
    var upperLashLine = new T.Mesh(new T.TorusGeometry(r * 1.06, r * 0.10, 6, 14, Math.PI), P('eye', '#221a18'));
    upperLashLine.position.set(0, r * 0.10, r * 0.34);
    upperLashLine.scale.set(1.04, fem ? 1.12 : 0.96, 0.60);
    socketG.add(upperLashLine);
    socketG.userData = { eyeSocket: true };
    head.add(socketG);

    // Animated double-layered eyeball group (pushed to U.eyes for blink scaling)
    var eyeG = new T.Group();
    eyeG.position.set(ex, ey, ez);
    eyeG.scale.set(1, fem ? 1.38 : (isSenior ? 1.18 : 1.2), 0.5);
    // Sclera base (flattened along Z so front surface sits at z = 0.552r, cleanly behind iris & pupil)
    eyeG.add(M(S(r * 1.02), P('eye', '#f7f5f0', { roughness: 0.18 }), 0, 0, -r * 0.08, 1, 1, 0.62));
    // Iris layer (uses Phase 4A irisTex on a front-facing disc when available, or dark iris dome)
    var irisCol = isSenior ? '#3d2e26' : '#3a271d';
    var irisT = (I && typeof I.irisTex === 'function') ? I.irisTex({ irisCol: irisCol, pupilShape: 'round' }) : null;
    var irisMat = (irisT && I && typeof I.texMat === 'function')
      ? I.texMat('eye', irisCol, { map: irisT }, { roughness: 0.08 })
      : P('eye', isSenior ? '#251e1b' : '#1d1715', { roughness: 0.08 });
    var irisMesh = irisT && typeof T.CircleGeometry === 'function'
      ? M(new T.CircleGeometry(r * 0.78, 20), irisMat, 0, 0, r * 0.62)
      : M(S(r * 0.82), irisMat, 0, 0, r * 0.24, 1, 1, 0.56);
    irisMesh.userData = { eyePart: 'iris' };
    eyeG.add(irisMesh);
    // Deep pupil core (front surface at z = 0.798r, always cleanly in front of iris & sclera)
    var pupilMesh = M(S(r * 0.44), P('eye', '#100d0c', { roughness: 0.05 }), 0, 0, r * 0.64, 1, 1, 0.36);
    pupilMesh.userData = { eyePart: 'pupil' };
    eyeG.add(pupilMesh);
    // Glossy clearcoat cornea dome (depthWrite: false so it never occludes iris/pupil)
    var cornea = M(S(r * 0.96), P('eye', '#ffffff', { transparent: true, opacity: 0.16, roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.04, depthWrite: false }), 0, 0, r * 0.20, 1, 1, 0.74);
    cornea.userData = { eyePart: 'cornea' };
    eyeG.add(cornea);
    // Dual specular catchlights
    eyeG.add(M(S(r * 0.30), P('eye', '#ffffff'), r * 0.28, r * 0.30, r * 0.90));
    eyeG.add(M(S(r * 0.15), P('eye', '#ffffff'), -r * 0.24, -r * 0.24, r * 0.90));
    eyeG.userData = { layeredEye: true };
    head.add(eyeG);
    return eyeG;
  }

  function build(look) {
    need();
    return withKind('fabric', function () { return buildInner(look); });
  }
  function buildInner(look) {
    if (root.PetCore && root.PetCore.normalizeLook) look = root.PetCore.normalizeLook(Object.assign({}, look || root.PetCore.defaultLook('m')));
    else look = look || root.PetCore.defaultLook('m');
    var LK = L(), skinHex = col(LK.skin, look.skin), skin = P('skin', skinHex), hc = col(LK.hairCol, look.hairCol);
    var tc = col(LK.cloth, look.topCol), bc = col(LK.cloth, look.botCol);
    var top = look.top | 0, bot = look.bottom | 0, hair = look.hair | 0, fem = look.g === 'f';
    var bodyType = Math.max(0, Math.min(2, look.body == null ? 1 : (look.body | 0))); // 0=瘦, 1=適中, 2=胖
    var BODY_P = [
      { bw: 0.80, bd: 0.80, limb: 0.82, faceW: 0.92, belly: 0 },
      { bw: 1.00, bd: 1.00, limb: 1.00, faceW: 1.00, belly: 0 },
      { bw: 1.28, bd: 1.32, limb: 1.22, faceW: 1.12, belly: 1 }
    ][bodyType];
    var bw = BODY_P.bw, bd = BODY_P.bd, limb = BODY_P.limb, faceW = BODY_P.faceW;
    var M = I.mesh, S = I.sph, toon = I.toon;
    var g = new T.Group(), U = { legs: [], knees: [], arms: [], elbows: [], bodyType: bodyType, acc: {} };
    var body = new T.Group(); g.add(body); U.body = body;
    var hipY = 0.5;

    // Bottom styling:
    // 0:長褲 1:短褲 2:裙子 3:工作褲 4:寬深色牛仔褲 5:淡藍牛仔褲 6:工裝褲 7:百褶短裙 8:優雅長裙 9:休閒卡其褲 10:寬版運動棉褲 11:純白內褲
    var isBallet = top === 16;
    var isSkirt = !isBallet && (bot === 2 || bot === 7 || bot === 8 || top === 3);
    var isLongSkirt = !isBallet && bot === 8 && top !== 3;
    var isPleated = !isBallet && bot === 7 && top !== 3;
    var isShorts = !isBallet && bot === 1 && top !== 3;
    var isWideDarkJeans = !isBallet && bot === 4 && top !== 3;
    var isLightBlueJeans = !isBallet && bot === 5 && top !== 3;
    var isCargo = !isBallet && bot === 6 && top !== 3;
    var isChino = !isBallet && bot === 9 && top !== 3;
    var isSweat = !isBallet && bot === 10 && top !== 3;
    var isBriefs = !isBallet && bot === 11 && top !== 3;
    var longPants = isBallet || (!isSkirt && !isShorts && !isBriefs);
    var pantCol = isBallet ? '#fff4f8' : (isWideDarkJeans ? '#1d2b45' : (isLightBlueJeans ? '#81add9' : (isChino && (look.botCol | 0) === 1 ? '#c8a882' : bc)));
    var denimBotTex = (isWideDarkJeans || isLightBlueJeans) && I.fabricTex ? I.fabricTex({ style: 'denim', color: pantCol, repeat: [2, 2] }) : null;
    var pantMat = (denimBotTex && I.texMat) ? I.texMat('fabric', pantCol, denimBotTex) : pantCol;
    var legW = isBallet ? 0.94 : (isWideDarkJeans ? 1.28 : (isSweat ? 1.22 : (isCargo ? 1.16 : (isLightBlueJeans ? 1.1 : 1.0))));

    [-1, 1].forEach(function (sd) {
      var hip = new T.Group(); hip.position.set(sd * (0.095 * bw + 0.01), hipY, 0); body.add(hip);
      var thighR = 0.068 * limb * (isSkirt || isBriefs ? 0.96 : legW);
      hip.add(M(cap(thighR, 0.12), (isSkirt || isBriefs) ? skin : pantMat, 0, -0.12, 0, 1, 1, 1, 0.055));
      if (isCargo) {
        // 工裝褲大腿外側 3D 翻蓋大口袋
        hip.add(M(new T.BoxGeometry(0.036 * limb, 0.105, 0.088 * limb), pantCol, sd * (thighR + 0.008), -0.13, 0.005, 1, 1, 1, 0.05));
        hip.add(M(new T.BoxGeometry(0.04 * limb, 0.028, 0.092 * limb), '#2b2b33', sd * (thighR + 0.01), -0.09, 0.005));
      }
      if (isSweat) {
        // 運動棉褲側邊雙白條紋
        hip.add(M(new T.BoxGeometry(0.012, 0.18, 0.022), '#ffffff', sd * (thighR + 0.002), -0.12, 0));
      }
      var knee = new T.Group(); knee.position.set(0, -0.24, 0); hip.add(knee);
      var calfR = 0.060 * limb * (longPants ? legW : 0.96);
      if (isWideDarkJeans) {
        knee.add(M(new T.CylinderGeometry(calfR * 0.98, calfR * 1.16, 0.18, 14), pantMat, 0, -0.095, 0, 1, 1, 1, 0.05));
        // 深色牛仔褲反折褲腳
        knee.add(M(new T.CylinderGeometry(calfR * 1.18, calfR * 1.18, 0.036, 14), '#32486c', 0, -0.175, 0));
      } else if (isLightBlueJeans) {
        knee.add(M(new T.CylinderGeometry(calfR * 0.96, calfR * 1.04, 0.18, 14), pantMat, 0, -0.095, 0, 1, 1, 1, 0.05));
        knee.add(M(new T.CylinderGeometry(calfR * 1.06, calfR * 1.06, 0.034, 14), '#b5d2ef', 0, -0.175, 0));
      } else {
        knee.add(M(cap(calfR, 0.1), longPants ? pantCol : skin, 0, -0.1, 0, 1, 1, 1, 0.055));
        if (isCargo || isSweat) {
          // 束口褲腳
          knee.add(M(new T.TorusGeometry(calfR * 0.96, 0.015, 6, 14), isSweat ? '#ffffff' : pantCol, 0, -0.17, 0).rotateX(Math.PI / 2));
        } else if (longPants && !isBallet) {
          // 標準長褲反折褲管折邊
          knee.add(M(new T.TorusGeometry(calfR * 0.98, 0.009, 6, 14), pantCol, 0, -0.168, 0).rotateX(Math.PI / 2));
        }
        if (isSweat) {
          knee.add(M(new T.BoxGeometry(0.012, 0.16, 0.022), '#ffffff', sd * (calfR + 0.002), -0.1, 0));
        }
      }
      if (isPleated) {
        // 百褶裙配小腿白襪
        knee.add(M(new T.CylinderGeometry(calfR * 1.04, calfR * 1.02, 0.1, 12), '#ffffff', 0, -0.135, 0));
      }
      if (isBallet) {
        // 絲緞芭蕾舞鞋＋腳踝交叉緞帶
        var ptCol = '#f9e2d8';
        var ribCol = '#f2c7bc';
        knee.add(M(S(0.072 * Math.min(1.15, limb)), ptCol, 0, -0.218, 0.04, 0.94, 0.56, 1.48, 0.035));
        knee.add(M(new T.TorusGeometry(calfR * 1.03, 0.008, 6, 16), ribCol, 0, -0.172, 0).rotateX(Math.PI / 2 + 0.24));
        knee.add(M(new T.TorusGeometry(calfR * 1.03, 0.008, 6, 16), ribCol, 0, -0.142, 0).rotateX(Math.PI / 2 - 0.24));
      } else {
        // 精緻球鞋／皮鞋（鞋身＋鞋頭護片＋鞋口滾邊＋白中底，精準維持鞋底接觸面 y=-0.259）
        var shoeSc = Math.min(1.15, limb);
        var isSneaker = isWideDarkJeans || isLightBlueJeans || isSweat;
        var shoeCol = isSneaker ? '#f4f4f6' : (isPleated || isLongSkirt ? '#3a2b25' : '#3a2f2a');
        var trimCol = isSneaker ? '#dce2ea' : '#58463e';
        knee.add(M(S(0.076 * shoeSc), P('keratin', shoeCol), 0, -0.215, 0.038, 1, 0.62, 1.48, 0.045));
        knee.add(M(S(0.056 * shoeSc), P('keratin', trimCol), 0, -0.222, 0.096, 1.02, 0.44, 0.72));
        knee.add(M(new T.TorusGeometry(0.056 * shoeSc, 0.011, 6, 14), P('fabric', trimCol), 0, -0.184, 0.004, 1.0, 1.0, 1.15).rotateX(Math.PI / 2));
        if (isSneaker) {
          knee.add(M(new T.BoxGeometry(0.044 * shoeSc, 0.008, 0.014), P('fabric', '#ffffff'), 0, -0.186, 0.056));
          knee.add(M(new T.BoxGeometry(0.042 * shoeSc, 0.008, 0.014), P('fabric', '#ffffff'), 0, -0.194, 0.074));
        }
        // 鞋底與中底（底面維持 y = -0.248 - 0.011 = -0.259，確保單車踏板 IK 誤差 < 1.5 cm）
        knee.add(M(new T.CylinderGeometry(0.068 * shoeSc, 0.072 * shoeSc, 0.022, 14), P('keratin', '#ffffff'), 0, -0.248, 0.038, 1, 1, 1.42));
        knee.add(M(new T.TorusGeometry(0.069 * shoeSc, 0.005, 6, 14), P('keratin', trimCol), 0, -0.236, 0.038, 1, 1, 1.42).rotateX(Math.PI / 2));
      }
      U.legs.push(hip); U.knees.push(knee);
    });

    var torso = new T.Group(); torso.position.y = hipY; body.add(torso); U.torso = torso;
    // Top styling:
    // 0:T恤 1:帽T 2:襯衫 3:連身裙 4:實驗袍 5:條紋衫 6:Polo衫 7:毛茸茸外套 8:風衣外套 9:Vet life棉連帽外套
    // 10:針織毛衣 11:西裝外套 12:短版針織開襟衫 13:露肩澎袖上衣 14:牛仔夾克 15:復古棒球外套 16:芭蕾舞衣
    var isJacketBulk = top === 7 || top === 8 || top === 9 || top === 11 || top === 14 || top === 15;
    var bulkW = isJacketBulk ? (top === 7 ? 1.12 : (top === 9 ? 1.09 : 1.06)) : 1.0;
    var balletCol = (look.topCol | 0) === 5 ? '#ffdce9' : ((look.topCol | 0) === 0 || (look.topCol | 0) === 10 ? '#fff9f0' : tc);
    var tmain = isBallet ? balletCol : (top === 4 ? '#ffffff' : (top === 14 && (look.topCol | 0) === 0 ? '#4d6f9a' : tc));
    var topFabStyle = top === 14 ? 'denim' : ((top === 10 || top === 12) ? 'knit' : '');
    var topFabTex = (topFabStyle && I.fabricTex) ? I.fabricTex({ style: topFabStyle, color: tmain, repeat: [2, 2] }) : null;
    var tmainMat = (topFabTex && I.texMat) ? I.texMat('fabric', tmain, topFabTex) : tmain;
    var topR1 = (fem ? 0.162 : 0.178) * bw * bulkW;
    var topR2 = (fem ? 0.186 : 0.198) * bw * bulkW;
    var torsoDepth = 0.8 * bd * (isJacketBulk ? 1.06 : 1.0);
    torso.add(M(new T.CylinderGeometry(topR1, topR2, 0.42, 20), tmainMat, 0, 0.22, 0, 1, 1, torsoDepth, 0.038));
    torso.add(M(S(topR1), (top === 13 || isBallet) ? skin : tmainMat, 0, 0.42, 0, 1.04, 0.48, torsoDepth * 1.02));
    if (BODY_P.belly) {
      // 胖體型專屬圓潤可愛小肚腩輪廓
      torso.add(M(S(0.185 * bw), tmainMat, 0, 0.16, 0.045 * bd, 1.04, 0.92, 0.9 * bd));
    }
    // 頸肩柔順過渡（斜方肌銜接＋頸柱）
    var neckScale = Math.min(1.15, bw);
    torso.add(M(new T.CylinderGeometry(0.072 * neckScale, 0.118 * bw, 0.056, 16), (top === 13 || isBallet) ? skin : tmainMat, 0, 0.442, 0, 1.04, 1, torsoDepth * 0.92));
    torso.add(M(new T.CylinderGeometry(0.062 * neckScale, 0.076 * neckScale, 0.12, 14), skin, 0, 0.492, 0, 1, 1, 0.95, 0.03));
    if (top === 0 || top === 5) {
      // 基本款圓領羅紋細節滾邊
      torso.add(M(new T.TorusGeometry(0.082 * neckScale, 0.011, 6, 18), tmain, 0, 0.448, 0.004, 1.04, 0.95, 0.94).rotateX(Math.PI / 2 + 0.08));
    }

    if (isBriefs) {
      // 純白三角內褲（彈性鬆緊帶＋倒三角剪裁＋腿口滾邊，固定純白色）
      var bwR = topR2 * 1.01;
      torso.add(M(new T.CylinderGeometry(bwR, bwR, 0.034, 20), '#f4f7fb', 0, 0.048, 0, 1, 1, torsoDepth * 1.0, 0.03));
      torso.add(M(new T.CylinderGeometry(bwR * 1.008, bwR * 1.008, 0.01, 20), '#dbe2ec', 0, 0.063, 0, 1, 1, torsoDepth * 1.006));
      torso.add(M(new T.CylinderGeometry(topR2 * 1.0, topR2 * 0.93, 0.044, 20), '#ffffff', 0, 0.012, 0, 1, 1, torsoDepth * 0.985, 0.03));
      var tri = M(new T.ConeGeometry(topR2 * 0.93, 0.138, 16), '#ffffff', 0, -0.062, 0, 0.96, 1, torsoDepth * 0.96, 0.032);
      tri.rotation.x = Math.PI;
      torso.add(tri);
      torso.add(M(S(0.068 * bw), '#ffffff', 0, -0.098, 0.004, 0.92, 0.68, torsoDepth * 0.98, 0.028));
      [-1, 1].forEach(function (sd) {
        var edge = M(new T.TorusGeometry(0.088 * bw, 0.0085, 8, 16), '#e4eaf2', sd * (0.096 * bw), -0.052, 0.005, 0.92, 1.06, torsoDepth * 1.02);
        edge.rotation.y = Math.PI / 2;
        edge.rotation.x = sd * 0.44;
        torso.add(edge);
      });
      U.acc.briefs = true;
    } else if (!isSkirt && !isBallet) {
      torso.add(M(new T.CylinderGeometry(topR2 * 0.99, topR2 * 0.99, 0.085, 20), pantCol, 0, 0.02, 0, 1, 1, torsoDepth * 0.98, 0.035));
      if (isWideDarkJeans || isLightBlueJeans || isChino || isCargo) {
        // 精緻皮帶＋金屬皮帶扣
        torso.add(M(new T.CylinderGeometry(topR2 * 1.02, topR2 * 1.02, 0.028, 20), '#3a2a20', 0, 0.055, 0, 1, 1, torsoDepth * 0.99));
        torso.add(M(new T.BoxGeometry(0.044, 0.034, 0.02), metalMat(1), 0, 0.055, topR2 * torsoDepth + 0.008));
      }
    }
    if (isSkirt) {
      var sc = top === 3 ? tc : bc;
      var skH = isLongSkirt ? 0.44 : 0.28;
      var skY = isLongSkirt ? -0.16 : -0.08;
      var skR2 = (isLongSkirt ? 0.34 : 0.31) * bw;
      torso.add(M(new T.CylinderGeometry(topR2 * 0.96, skR2, skH, 22, 1, true), P('fabric', sc, { side: T.DoubleSide }), 0, skY, 0, 1, 1, 0.86 * bd, 0.03));
      if (isPleated) {
        for (var pl = 0; pl < 12; pl++) {
          var pa = pl / 12 * Math.PI * 2;
          var pr = M(new T.BoxGeometry(0.016, skH * 0.94, 0.026), '#22222a', Math.sin(pa) * skR2 * 0.84, skY, Math.cos(pa) * skR2 * 0.72 * bd);
          pr.rotation.y = pa;
          torso.add(pr);
        }
      }
      if (top === 3) {
        // 連身裙腰間蝴蝶結緞帶
        torso.add(M(new T.CylinderGeometry(topR2 * 1.02, topR2 * 1.02, 0.032, 20), '#ffffff', 0, 0.06, 0, 1, 1, torsoDepth * 0.99));
        [-1, 1].forEach(function (sd) {
          var bwL = M(S(0.032), '#ffffff', sd * 0.034, 0.06, topR2 * torsoDepth + 0.015, 1.3, 0.75, 0.5);
          bwL.rotation.z = sd * 0.25; torso.add(bwL);
        });
      }
    }

    var frontZ = topR2 * torsoDepth * 0.95;
    if (top === 1) {
      // 帽 T
      torso.add(M(new T.TorusGeometry(0.13 * bw, 0.052, 8, 18), tc, 0, 0.44, -0.055 * bd, 1, 1, 0.82 * bd));
      torso.add(M(new T.BoxGeometry(0.22 * bw, 0.105, 0.024), tc, 0, 0.12, frontZ + 0.008, 1, 1, 1, 0.06));
      [-1, 1].forEach(function (sd) {
        torso.add(M(new T.CylinderGeometry(0.006, 0.006, 0.14, 6), '#fffaf0', sd * 0.042, 0.34, frontZ + 0.012));
      });
    } else if (top === 2) {
      // 襯衫（挺立領片＋中線門襟＋鈕扣＋胸口袋）
      [-1, 1].forEach(function (sd) {
        var c = M(new T.ConeGeometry(0.052, 0.11, 4), '#ffffff', sd * 0.064 * bw, 0.435, frontZ * 0.85, 1, 1, 0.42);
        c.rotation.z = Math.PI + sd * 0.52; torso.add(c);
      });
      torso.add(M(new T.BoxGeometry(0.028, 0.38, 0.014), isLightColor(tc) ? '#e6e2da' : '#ffffff', 0, 0.23, frontZ + 0.004));
      [0.35, 0.27, 0.19, 0.11].forEach(function (y) { torso.add(M(S(0.012), '#f2f0ec', 0, y, frontZ + 0.012)); });
      torso.add(M(new T.BoxGeometry(0.068, 0.068, 0.014), tmain, 0.08 * bw, 0.30, frontZ + 0.008, 1, 1, 1, 0.06));
    } else if (top === 4) {
      // 實驗袍
      torso.add(M(new T.BoxGeometry(0.12 * bw, 0.38, 0.022), tc, 0, 0.24, frontZ + 0.002));
      torso.add(M(new T.CylinderGeometry(topR2 * 1.03, topR2 * 1.18, 0.36, 18, 1, true), P('fabric', '#ffffff', { side: T.DoubleSide }), 0, -0.1, 0, 1, 1, torsoDepth * 1.02, 0.03));
      torso.add(M(new T.BoxGeometry(0.06, 0.05, 0.02), '#4aa3df', 0.09 * bw, 0.32, frontZ + 0.012));
    } else if (top === 5) {
      // 條紋衫
      [0.08, 0.2, 0.32].forEach(function (y) {
        torso.add(M(new T.CylinderGeometry(topR2 - y * 0.055, topR2 - y * 0.055, 0.04, 18, 1, true), P('fabric', '#ffffff', { side: T.DoubleSide }), 0, y, 0, 1.015, 1, torsoDepth * 1.015));
      });
    } else if (top === 6) {
      // Polo 衫（羅紋翻領＋兩顆鈕扣門襟＋左胸刺繡徽章）
      torso.add(M(new T.TorusGeometry(0.095 * bw, 0.024, 8, 18), tmain, 0, 0.445, 0, 1, 0.85, 0.92 * bd).rotateX(Math.PI / 2));
      [-1, 1].forEach(function (sd) {
        var pc = M(new T.ConeGeometry(0.048, 0.09, 4), tmain, sd * 0.058 * bw, 0.43, frontZ * 0.86, 1, 1, 0.42, 0.05);
        pc.rotation.z = Math.PI + sd * 0.45; torso.add(pc);
      });
      torso.add(M(new T.BoxGeometry(0.036, 0.14, 0.016), isLightColor(tc) ? '#d6d2c8' : '#ffffff', 0, 0.355, frontZ + 0.005));
      [0.39, 0.34].forEach(function (y) { torso.add(M(S(0.011), '#f6f2e8', 0, y, frontZ + 0.015)); });
      torso.add(M(S(0.022), isLightColor(tc) ? '#1e2d4d' : '#f5c748', 0.082 * bw, 0.31, frontZ + 0.008, 1, 1, 0.45));
    } else if (top === 7) {
      // 毛茸茸外套（蓬鬆羊羔絨領口、蓬鬆前襟、內搭白T、金屬拉鍊）
      torso.add(M(new T.BoxGeometry(0.095 * bw, 0.36, 0.02), '#fffaf0', 0, 0.24, frontZ + 0.002));
      torso.add(M(new T.BoxGeometry(0.016, 0.36, 0.022), metalMat(2), 0, 0.24, frontZ + 0.01));
      // 蓬鬆毛絨領子一圈＋衣襬毛邊
      for (var fi = 0; fi < 10; fi++) {
        var fa = fi / 10 * Math.PI * 2;
        torso.add(M(S(0.052), tmain, Math.sin(fa) * 0.125 * bw, 0.445, Math.cos(fa) * 0.11 * bd - 0.01, 1.05, 0.88, 1.05, 0.035));
      }
      [-1, 1].forEach(function (sd) {
        for (var fy = 0; fy < 4; fy++) {
          torso.add(M(S(0.044), tmain, sd * (0.068 * bw), 0.10 + fy * 0.095, frontZ + 0.004, 1.15, 1.0, 0.82));
        }
      });
      torso.add(M(new T.TorusGeometry(topR2 * 0.96, 0.038, 8, 18), tmain, 0, 0.055, 0, 1, 1, torsoDepth * 0.98).rotateX(Math.PI / 2));
    } else if (top === 8) {
      // 風衣外套（挺闊大翻領＋雙排扣＋腰帶＋飄逸長風衣下襬）
      var trenchC = (look.topCol | 0) === 0 ? '#c8a882' : tc;
      torso.add(M(new T.BoxGeometry(0.09 * bw, 0.34, 0.018), '#fffaf0', 0, 0.26, frontZ + 0.002));
      [-1, 1].forEach(function (sd) {
        var lap = M(new T.BoxGeometry(0.075 * bw, 0.18, 0.024), trenchC, sd * 0.062 * bw, 0.34, frontZ + 0.008, 1, 1, 1, 0.04);
        lap.rotation.z = -sd * 0.24; torso.add(lap);
        // 雙排風衣鈕扣
        [0.25, 0.16, 0.07].forEach(function (y) {
          torso.add(M(S(0.013), '#4a3525', sd * 0.045 * bw, y, frontZ + 0.016));
        });
      });
      // 風衣腰帶＋金屬扣
      torso.add(M(new T.CylinderGeometry(topR2 * 1.04, topR2 * 1.04, 0.04, 20), trenchC, 0, 0.12, 0, 1, 1, torsoDepth * 1.02, 0.03));
      torso.add(M(new T.BoxGeometry(0.046, 0.046, 0.022), '#4a3525', 0, 0.12, frontZ + 0.014));
      // 飄逸中長風衣下襬
      torso.add(M(new T.CylinderGeometry(topR2 * 1.03, topR2 * 1.24, 0.38, 20, 1, true, 0.35, Math.PI * 2 - 0.7), P('fabric', trenchC, { side: T.DoubleSide }), 0, -0.14, 0, 1, 1, torsoDepth * 1.02, 0.03));
    } else if (top === 9) {
      // Vet life 中厚棉連帽外套（加厚立體連帽＋雙抽繩＋拉鍊＋袋鼠口袋＋胸前與背後 "Vet life" 印花！）
      var vetInk = isLightColor(tmain) ? '#25324a' : '#fffaf0';
      // 加厚連帽
      torso.add(M(new T.TorusGeometry(0.145 * bw, 0.062, 10, 20), tmain, 0, 0.445, -0.055 * bd, 1, 1, 0.88 * bd, 0.035));
      torso.add(M(S(0.115 * bw), tmain, 0, 0.38, -topR1 * torsoDepth - 0.035, 1.15, 0.92, 0.65, 0.035));
      // 中央拉鍊線＋左右袋鼠口袋
      torso.add(M(new T.BoxGeometry(0.012, 0.38, 0.016), metalMat(2), 0, 0.22, frontZ + 0.008));
      [-1, 1].forEach(function (sd) {
        torso.add(M(new T.BoxGeometry(0.095 * bw, 0.105, 0.024), tmain, sd * 0.075 * bw, 0.115, frontZ + 0.008, 1, 1, 1, 0.05));
        // 抽繩＋金屬繩頭
        torso.add(M(new T.CylinderGeometry(0.0065, 0.0065, 0.15, 6), '#fffaf0', sd * 0.042, 0.35, frontZ + 0.016));
        torso.add(M(new T.CylinderGeometry(0.008, 0.008, 0.02, 6), metalMat(2), sd * 0.042, 0.275, frontZ + 0.016));
      });
      // 下襬羅紋
      torso.add(M(new T.CylinderGeometry(topR2 * 1.02, topR2 * 0.98, 0.052, 20), tmain, 0, 0.042, 0, 1, 1, torsoDepth * 1.01));
      // 胸前與背後 "Vet life" 字樣！
      var vlMat = vetLifePatchMat(null, vetInk);
      var vlFront = new T.Mesh(new T.PlaneGeometry(0.24 * bw, 0.11), vlMat);
      vlFront.position.set(0, 0.275, frontZ + 0.016);
      torso.add(vlFront);
      var vlBack = new T.Mesh(new T.PlaneGeometry(0.26 * bw, 0.12), vlMat);
      vlBack.position.set(0, 0.26, -(frontZ + 0.016));
      vlBack.rotation.y = Math.PI;
      torso.add(vlBack);
      U.acc.vetLife = true;
    } else if (top === 10) {
      // 針織毛衣（粗羅紋圓領＋編織橫紋＋下襬羅紋）
      torso.add(M(new T.TorusGeometry(0.10 * bw, 0.032, 8, 18), tmain, 0, 0.44, 0, 1, 0.9, 0.92 * bd).rotateX(Math.PI / 2));
      [0.10, 0.18, 0.26, 0.34].forEach(function (y) {
        torso.add(M(new T.TorusGeometry((topR2 - y * 0.06) * 0.98, 0.014, 6, 20), tmain, 0, y, 0, 1, 1, torsoDepth * 1.01).rotateX(Math.PI / 2));
      });
    } else if (top === 11) {
      // 西裝外套（俐落翻領＋內搭白襯衫＋領帶／口袋巾）
      torso.add(M(new T.BoxGeometry(0.10 * bw, 0.36, 0.018), '#ffffff', 0, 0.25, frontZ + 0.002));
      torso.add(M(new T.BoxGeometry(0.026, 0.24, 0.02), '#c0392b', 0, 0.28, frontZ + 0.008));
      [-1, 1].forEach(function (sd) {
        var bLap = M(new T.BoxGeometry(0.068 * bw, 0.22, 0.022), tmain, sd * 0.065 * bw, 0.31, frontZ + 0.008, 1, 1, 1, 0.04);
        bLap.rotation.z = -sd * 0.22; torso.add(bLap);
      });
      torso.add(M(new T.BoxGeometry(0.048, 0.018, 0.014), '#ffffff', 0.095 * bw, 0.30, frontZ + 0.012));
    } else if (top === 12) {
      // 短版針織開襟衫（女生時尚疊穿＋珍珠鈕扣）
      torso.add(M(new T.BoxGeometry(0.11 * bw, 0.36, 0.018), '#ffffff', 0, 0.23, frontZ + 0.002));
      [0.34, 0.26, 0.18].forEach(function (y) {
        [-1, 1].forEach(function (sd) {
          torso.add(M(S(0.013), '#fff7ea', sd * 0.058 * bw, y, frontZ + 0.012));
        });
      });
    } else if (top === 13) {
      // 露肩澎袖上衣（一字領荷葉邊）
      torso.add(M(new T.TorusGeometry(topR1 * 1.04, 0.028, 8, 22), tmain, 0, 0.355, 0, 1, 0.9, torsoDepth * 1.02).rotateX(Math.PI / 2));
    } else if (top === 14) {
      // 牛仔夾克（硬挺翻領＋雙胸袋＋金屬鈕扣＋內搭白T）
      torso.add(M(new T.BoxGeometry(0.095 * bw, 0.35, 0.018), '#ffffff', 0, 0.24, frontZ + 0.002));
      [-1, 1].forEach(function (sd) {
        var dc = M(new T.ConeGeometry(0.052, 0.1, 4), tmain, sd * 0.065 * bw, 0.43, frontZ * 0.88, 1, 1, 0.42, 0.05);
        dc.rotation.z = Math.PI + sd * 0.48; torso.add(dc);
        torso.add(M(new T.BoxGeometry(0.066 * bw, 0.064, 0.02), tmain, sd * 0.082 * bw, 0.30, frontZ + 0.008, 1, 1, 1, 0.05));
        torso.add(M(S(0.011), metalMat(2), sd * 0.052 * bw, 0.21, frontZ + 0.014));
      });
    } else if (top === 15) {
      // 復古棒球外套（撞色奶油袖＋條紋羅紋領口下襬＋VM 胸章）
      torso.add(M(new T.TorusGeometry(0.105 * bw, 0.026, 8, 18), '#f8f2e2', 0, 0.44, 0, 1, 0.9, 0.95 * bd).rotateX(Math.PI / 2));
      torso.add(M(new T.CylinderGeometry(topR2 * 1.02, topR2 * 1.0, 0.048, 20), '#f8f2e2', 0, 0.045, 0, 1, 1, torsoDepth * 1.02));
      [0.35, 0.27, 0.19, 0.11].forEach(function (y) { torso.add(M(S(0.012), '#f8f2e2', 0, y, frontZ + 0.014)); });
      var vmb = new T.Mesh(new T.PlaneGeometry(0.088, 0.088), varsityBadgeMat());
      vmb.position.set(0.085 * bw, 0.30, frontZ + 0.016);
      torso.add(vmb);
    } else if (top === 16) {
      // 精緻動態閃亮芭蕾舞衣（桃心領透膚 V 字刺繡＋金絲巴洛克雕花＋多層硬紗蓬蓬圓盤裙＋漂浮星光水晶）
      var bGold = P('metal', '#dfb24e', { side: T.DoubleSide });
      var bGoldGlow = new T.MeshBasicMaterial({ color: 0xffe488 });
      var bTulleWhite = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.80, side: T.DoubleSide });
      var bTulleBlush = new T.MeshBasicMaterial({ color: 0xffdbe8, transparent: true, opacity: 0.72, side: T.DoubleSide });
      var bTulleBase = P('fabric', tmain, { side: T.DoubleSide });
      var bGemWhite = new T.MeshBasicMaterial({ color: 0xffffff });
      var bGemGold = new T.MeshBasicMaterial({ color: 0xfff0b3 });
      var bGemPink = new T.MeshBasicMaterial({ color: 0xffd1e6 });
      var balletGems = [];
      var balletSparkles = [];

      // 透膚桃心領 V 字前胸薄紗＋細肩帶＋金絲雕花滾邊
      var vMesh = M(new T.ConeGeometry(0.068 * bw, 0.21, 3), '#f6cab6', 0, 0.305, frontZ * 0.96, 1, 1, 0.28);
      vMesh.rotation.x = Math.PI;
      torso.add(vMesh);
      [-1, 1].forEach(function (sd) {
        // 細肩帶
        var strap = M(new T.CylinderGeometry(0.006, 0.006, 0.12, 6), '#f4d9b5', sd * 0.095 * bw, 0.415, frontZ * 0.38);
        strap.rotation.z = sd * 0.18;
        torso.add(strap);
        // 桃心領弧線金邊
        var sweet = M(new T.TorusGeometry(0.056 * bw, 0.011, 6, 14, Math.PI), bGold, sd * 0.068 * bw, 0.365, frontZ * 0.96, 1.0, 0.72, 0.7);
        sweet.rotation.z = -sd * 0.22;
        torso.add(sweet);
        // V 字金色巴洛克刺繡斜條
        var vBar = M(new T.CylinderGeometry(0.0085, 0.007, 0.20, 6), bGold, sd * 0.038 * bw, 0.295, frontZ + 0.006);
        vBar.rotation.z = sd * 0.34;
        torso.add(vBar);
      });
      // 胸前中心垂墜水晶鑽
      [0.24, 0.185, 0.14].forEach(function (gy, gi) {
        var cg = new T.Mesh(new T.OctahedronGeometry(gi === 0 ? 0.018 : 0.013, 0), gi === 0 ? bGemWhite : bGemGold);
        cg.position.set(0, gy, frontZ + 0.014);
        torso.add(cg);
        balletGems.push({ m: cg, ph: gi * 0.8 });
      });

      // 緊身馬甲下緣＋多層古典硬紗圓盤蓬蓬裙（Pancake Tutu）
      var tutuG = new T.Group();
      tutuG.position.set(0, 0.025, 0);
      var trInner = topR2 * 0.98;
      var trOut = 0.56 * bw;
      // 4 層立體圓盤薄紗（象牙底層＋櫻粉透紗中層＋純白透紗上層＋蕾絲收邊）
      tutuG.add(M(new T.CylinderGeometry(trInner, trOut * 0.92, 0.065, 28, 1, true), bTulleBase, 0, -0.042, 0, 1, 1, 0.94 * bd));
      tutuG.add(M(new T.CylinderGeometry(trInner * 0.98, trOut * 1.0, 0.055, 28, 1, true), bTulleBlush, 0, -0.018, 0, 1, 1, 0.95 * bd));
      tutuG.add(M(new T.CylinderGeometry(trInner * 0.96, trOut * 1.05, 0.045, 28, 1, true), bTulleWhite, 0, 0.006, 0, 1, 1, 0.96 * bd));
      // 蓬蓬裙底蓬度襯紗
      tutuG.add(M(new T.CylinderGeometry(trInner * 0.95, trOut * 0.72, 0.08, 22, 1, true), bTulleWhite, 0, -0.065, 0, 1, 1, 0.92 * bd));
      // 腰間金色巴洛克腰帶
      tutuG.add(M(new T.TorusGeometry(trInner * 1.02, 0.016, 8, 24), bGold, 0, 0.032, 0, 1, 1, torsoDepth * 1.02).rotateX(Math.PI / 2));

      // 18 瓣外圈波浪輕紗裙緣（還原附圖立體蕾絲層次）
      for (var bp = 0; bp < 18; bp++) {
        var bpa = (bp / 18) * Math.PI * 2;
        var bpr = trOut * 0.98;
        tutuG.add(M(S(0.062 * bw), bp % 2 === 0 ? bTulleWhite : bTulleBlush, Math.cos(bpa) * bpr, -0.012, Math.sin(bpa) * bpr * 0.95 * bd, 1.35, 0.34, 1.35));
      }
      // 12 組放射狀巴洛克金線捲花刺繡＋16 顆閃耀水晶鑽
      for (var bj = 0; bj < 12; bj++) {
        var bja = (bj / 12) * Math.PI * 2;
        var scR = trOut * 0.66;
        var scroll = M(new T.TorusGeometry(0.056 * bw, 0.008, 6, 12, Math.PI * 1.4), bGold, Math.cos(bja) * scR, 0.022, Math.sin(bja) * scR * 0.95 * bd);
        scroll.rotation.x = Math.PI / 2;
        scroll.rotation.z = bja;
        tutuG.add(scroll);
        var bead = M(S(0.011), bGoldGlow, Math.cos(bja) * trOut * 0.50, 0.026, Math.sin(bja) * trOut * 0.50 * 0.95 * bd);
        tutuG.add(bead);
        var gem = new T.Mesh(new T.OctahedronGeometry(0.018 * bw, 0), bj % 3 === 0 ? bGemWhite : (bj % 3 === 1 ? bGemGold : bGemPink));
        gem.position.set(Math.cos(bja) * trOut * 0.80, 0.028, Math.sin(bja) * trOut * 0.80 * 0.95 * bd);
        tutuG.add(gem);
        balletGems.push({ m: gem, ph: bj * 0.55 });
      }
      torso.add(tutuG);

      // 10 顆環繞漂浮星光粒子（動態旋轉閃爍）
      var spCols = [bGemWhite, bGemGold, bGemPink];
      for (var bs = 0; bs < 10; bs++) {
        var spm = new T.Mesh(new T.OctahedronGeometry(0.016, 0), spCols[bs % spCols.length]);
        var ang0 = (bs / 10) * Math.PI * 2;
        var rad0 = trOut * (0.88 + (bs % 3) * 0.16);
        var y0 = -0.02 + (bs % 4) * 0.13;
        spm.position.set(Math.cos(ang0) * rad0, y0, Math.sin(ang0) * rad0);
        torso.add(spm);
        balletSparkles.push({ m: spm, a: ang0, r: rad0, y: y0, spd: 0.75 + (bs % 3) * 0.25, ph: bs * 0.7 });
      }
      U.acc.ballet = { tutu: tutuG, gems: balletGems, sparkles: balletSparkles, puffs: [], tiara: null };
    }

    // 項鏈（金/銀、細/中/粗、小蝴蝶/相扣兩環/相扣三環）
    var neckMetal = look.neckMetal | 0; // 0:無 1:金 2:銀
    if (neckMetal === 1 || neckMetal === 2) {
      var nm = metalMat(neckMetal);
      var nt = [0.006, 0.0105, 0.0165][Math.max(0, Math.min(2, look.neckThick == null ? 1 : (look.neckThick | 0)))];
      var chainR = 0.102 * Math.min(1.18, bw) + 0.012;
      var chainG = new T.Group();
      chainG.position.set(0, 0.442, 0.016 * bd);
      chainG.rotation.x = 0.34;
      var chainMesh = M(new T.TorusGeometry(chainR, nt, 8, 28), nm, 0, 0, 0, 1, 0.92, 1);
      chainMesh.rotation.x = Math.PI / 2;
      chainG.add(chainMesh);
      var charm = look.neckCharm | 0; // 0:無 1:小蝴蝶 2:相扣兩環 3:相扣三環
      if (charm > 0) {
        var pend = new T.Group();
        pend.position.set(0, -0.022, chainR * 0.98 + nt);
        pend.rotation.x = -0.34;
        if (charm === 1) {
          // 精緻小蝴蝶墜飾（上下四片翅膀＋蝶身）
          [-1, 1].forEach(function (sd) {
            var uw = M(S(0.022), nm, sd * 0.022, 0.012, 0.004, 1.25, 0.88, 0.32);
            uw.rotation.z = sd * 0.32; pend.add(uw);
            var lw = M(S(0.016), nm, sd * 0.017, -0.012, 0.004, 1.05, 0.85, 0.32);
            lw.rotation.z = -sd * 0.25; pend.add(lw);
          });
          pend.add(M(new T.CapsuleGeometry(0.0055, 0.024, 4, 8), nm, 0, 0, 0.006));
        } else if (charm === 2) {
          // 相扣兩環
          var r1 = M(new T.TorusGeometry(0.021, Math.max(0.005, nt * 0.65), 8, 18), nm, -0.012, -0.004, 0.004);
          r1.rotation.y = 0.45; pend.add(r1);
          var r2 = M(new T.TorusGeometry(0.021, Math.max(0.005, nt * 0.65), 8, 18), nm, 0.012, -0.004, 0.004);
          r2.rotation.y = -0.45; pend.add(r2);
        } else if (charm === 3) {
          // 相扣三環
          var t1 = M(new T.TorusGeometry(0.019, Math.max(0.0048, nt * 0.6), 8, 18), nm, -0.018, -0.006, 0.004);
          t1.rotation.y = 0.52; pend.add(t1);
          var t2 = M(new T.TorusGeometry(0.019, Math.max(0.0048, nt * 0.6), 8, 18), nm, 0, 0.004, 0.006);
          t2.rotation.x = 0.28; pend.add(t2);
          var t3 = M(new T.TorusGeometry(0.019, Math.max(0.0048, nt * 0.6), 8, 18), nm, 0.018, -0.006, 0.004);
          t3.rotation.y = -0.52; pend.add(t3);
        }
        chainG.add(pend);
      }
      torso.add(chainG);
      U.acc.necklace = { metal: neckMetal, thick: look.neckThick | 0, charm: charm, group: chainG };
    }

    // 手臂、手鐲（左手/右手金銀粗細）與智慧手錶 VM watch
    var longSleeve = top === 1 || top === 2 || top === 4 || top === 7 || top === 8 || top === 9 || top === 10 || top === 11 || top === 12 || top === 14 || top === 15;
    var sleeveC = top === 4 ? '#ffffff' : (top === 15 ? '#f8f2e2' : (top === 8 && (look.topCol | 0) === 0 ? '#c8a882' : tmain));
    var armBulk = isJacketBulk ? 1.12 : 1.0;
    var vmWatch = look.vmWatch | 0; // 0:無, 1:左黑, 2:右黑, 3:左銀, 4:右銀, 5:左金, 6:右金

    [-1, 1].forEach(function (sd) {
      // sd === 1 (+X) is character's LEFT arm; sd === -1 (-X) is character's RIGHT arm
      var isLeftArm = sd === 1;
      var sh = new T.Group(); sh.position.set(sd * (0.205 * bw * bulkW + 0.022), 0.395, 0); torso.add(sh);
      var upR = 0.052 * limb * armBulk;
      if (top === 13) {
        // 露肩澎袖
        sh.add(M(cap(0.048 * limb, 0.07), skin, 0, -0.05, 0, 1, 1, 1, 0.05));
        sh.add(M(S(0.078 * limb), sleeveC, 0, -0.105, 0, 1.08, 1.05, 1.08, 0.045));
      } else if (isBallet) {
        // 芭蕾舞衣露肩手臂＋浪漫蕾絲薄紗袖套（參考附圖）
        sh.add(M(cap(0.047 * limb, 0.10), skin, 0, -0.08, 0, 1, 1, 1, 0.05));
        var puffG = new T.Group();
        puffG.position.set(0, -0.075, 0);
        var pMat1 = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: T.DoubleSide });
        var pMat2 = new T.MeshBasicMaterial({ color: 0xffdfe9, transparent: true, opacity: 0.72, side: T.DoubleSide });
        puffG.add(M(new T.CylinderGeometry(0.052 * limb, 0.095 * limb, 0.068, 14, 1, true), pMat1, 0, 0, 0));
        puffG.add(M(new T.TorusGeometry(0.068 * limb, 0.022 * limb, 6, 14), pMat2, 0, -0.015, 0).rotateX(Math.PI / 2));
        puffG.add(M(new T.TorusGeometry(0.054 * limb, 0.008, 6, 14), '#dfb24e', 0, 0.025, 0).rotateX(Math.PI / 2));
        sh.add(puffG);
        if (U.acc.ballet) U.acc.ballet.puffs.push({ g: puffG, sd: sd });
      } else {
        sh.add(M(cap(upR, 0.1), sleeveC, 0, -0.08, 0, 1, 1, 1, 0.055));
      }
      var el = new T.Group(); el.position.set(0, -0.17, 0); sh.add(el);
      var loR = 0.047 * limb * (longSleeve ? armBulk : 1.0);
      el.add(M(cap(loR, 0.08), longSleeve ? sleeveC : skin, 0, -0.07, 0, 1, 1, 1, 0.055));
      if (top === 7 || top === 9 || top === 15) {
        // 外套袖口羅紋／毛邊
        el.add(M(new T.TorusGeometry(loR * 0.98, top === 7 ? 0.02 : 0.012, 6, 14), top === 15 ? tmain : sleeveC, 0, -0.118, 0).rotateX(Math.PI / 2));
      } else if (longSleeve) {
        // 長袖袖口立體折邊＋微光鈕扣細節
        el.add(M(new T.TorusGeometry(loR * 0.98, 0.0085, 6, 14), sleeveC, 0, -0.116, 0).rotateX(Math.PI / 2));
        if (top === 2 || top === 11 || top === 14) {
          el.add(M(S(0.008), metalMat(top === 14 ? 2 : 1), sd * (loR + 0.006), -0.112, -0.012));
        }
      }
      el.add(M(S(0.054 * limb), skin, 0, -0.16, 0, 1, 1, 1, 0.055));

      var watchOnThisArm = (isLeftArm && (vmWatch === 1 || vmWatch === 3 || vmWatch === 5)) || (!isLeftArm && (vmWatch === 2 || vmWatch === 4 || vmWatch === 6));
      var wristR = loR * 1.04;
      if (watchOnThisArm) {
        var watchG = new T.Group();
        watchG.position.set(0, -0.116, 0);
        var wStyle = vmWatch <= 2 ? { band: '#23262e', bezel: '#2c303a', acc: '#4ce0a0' }
          : (vmWatch <= 4 ? { band: '#e8edf2', bezel: '#cfd7e3', acc: '#4aa3df' }
            : { band: '#f1dfc8', bezel: '#e8bf5a', acc: '#f5b041' });
        watchG.add(M(new T.TorusGeometry(wristR, 0.011, 8, 18), wStyle.band, 0, 0, 0).rotateX(Math.PI / 2));
        // 智慧手錶錶殼＋發光螢幕（VM）＋側邊錶冠
        var faceDir = sd;
        var caseM = M(new T.BoxGeometry(0.022, 0.046, 0.040), wStyle.bezel, faceDir * (wristR + 0.009), 0, 0, 1, 1, 1, 0.03);
        watchG.add(caseM);
        var scr = new T.Mesh(new T.PlaneGeometry(0.032, 0.036), vmWatchScreenMat(wStyle.acc));
        scr.position.set(faceDir * (wristR + 0.021), 0, 0);
        scr.rotation.y = faceDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        watchG.add(scr);
        watchG.add(M(new T.CylinderGeometry(0.005, 0.005, 0.01, 8), wStyle.bezel, faceDir * (wristR + 0.012), 0.012, 0.023).rotateX(Math.PI / 2));
        el.add(watchG);
        U.acc.vmWatch = { side: isLeftArm ? 'left' : 'right', variant: vmWatch, group: watchG };
      }

      var bMetal = isLeftArm ? (look.braceLMetal | 0) : (look.braceRMetal | 0);
      var bThickIdx = isLeftArm ? (look.braceLThick == null ? 1 : (look.braceLThick | 0)) : (look.braceRThick == null ? 1 : (look.braceRThick | 0));
      if (bMetal === 1 || bMetal === 2) {
        var bTube = [0.0065, 0.0115, 0.018][Math.max(0, Math.min(2, bThickIdx))];
        var bY = watchOnThisArm ? -0.072 : -0.118;
        var bangle = M(new T.TorusGeometry(wristR + bTube * 0.45, bTube, 8, 20), metalMat(bMetal), 0, bY, 0);
        bangle.rotation.x = Math.PI / 2;
        el.add(bangle);
        U.acc[isLeftArm ? 'braceletLeft' : 'braceletRight'] = { metal: bMetal, thick: bThickIdx, mesh: bangle };
      }

      sh.rotation.z = sd * 0.12;
      U.arms.push(sh); U.elbows.push(el);
    });

    // 頭部、柔化下巴臉型、立體眼眶雙層眼球、耳環、墨鏡、流線髮束髮型
    var head = new T.Group(); head.position.y = hipY + 0.72; body.add(head); U.head = head;
    var hr = 0.27;
    var headMat = makeHeadMat(skinHex, fem, false);
    addSculptedHeadBase(head, hr, faceW, headMat, skin, fem, false, !!BODY_P.belly);
    if (isBallet && U.acc.ballet) {
      // 頭頂精緻閃亮水晶小皇冠（Tiara）
      var tiaraG = new T.Group();
      tiaraG.position.set(0, hr * 0.94, hr * 0.12);
      var tGold = P('metal', '#e4b95a', { side: T.DoubleSide });
      var tGemW = new T.MeshBasicMaterial({ color: 0xffffff });
      var tGemG = new T.MeshBasicMaterial({ color: 0xfff0b3 });
      var tArch = M(new T.TorusGeometry(0.135 * faceW, 0.010, 8, 18, Math.PI * 1.1), tGold, 0, 0, 0);
      tArch.rotation.x = Math.PI / 2 + 0.28;
      tArch.rotation.z = -Math.PI * 0.05;
      tiaraG.add(tArch);
      [-2, -1, 0, 1, 2].forEach(function (ti) {
        var ang = ti * 0.35;
        var sh = ti === 0 ? 0.075 : (Math.abs(ti) === 1 ? 0.054 : 0.038);
        var sx = Math.sin(ang) * 0.125 * faceW;
        var sz = Math.cos(ang) * 0.115;
        tiaraG.add(M(new T.ConeGeometry(0.011, sh, 6), tGold, sx, sh * 0.48, sz));
        var tGem = new T.Mesh(new T.OctahedronGeometry(ti === 0 ? 0.019 : 0.013, 0), ti === 0 ? tGemW : tGemG);
        tGem.position.set(sx, sh + 0.008, sz);
        tiaraG.add(tGem);
        U.acc.ballet.gems.push({ m: tGem, ph: ti * 0.85 + 2.0 });
      });
      head.add(tiaraG);
      U.acc.ballet.tiara = tiaraG;
    }
    // 精緻立體小鼻頭
    head.add(M(S(0.018), skin, 0, -0.035, hr * 0.94, 0.85, 0.75, 0.85));

    var earring = look.earring | 0; // 0:無 1:金耳釘 2:銀耳釘 3:金圓環 4:銀圓環 5:珍珠垂墜 6:星星垂墜
    [-1, 1].forEach(function (sd) {
      var e = buildAvatarLayeredEye(head, 0.035, fem, false, skinHex, sd, sd * 0.088 * faceW, 0.005, hr * 0.90);
      (U.eyes = U.eyes || []).push(e);
      // 細緻眉毛（搭配髮色）
      var brow = M(new T.CapsuleGeometry(0.007, 0.052, 4, 8), P('fur', hc), sd * 0.09 * faceW, 0.075, hr * 0.9, 1, 1, 0.5);
      brow.rotation.z = Math.PI / 2 - sd * 0.1; head.add(brow);
      if (fem) {
        // 淡淡睫毛上揚點綴
        var lash = M(new T.BoxGeometry(0.022, 0.007, 0.008), '#1d1715', sd * 0.122 * faceW, 0.032, hr * 0.89);
        lash.rotation.z = sd * 0.35; head.add(lash);
      }
      var ch = new T.Mesh(new T.CircleGeometry(0.034, 14), new T.MeshBasicMaterial({ color: 0xff8aa8, transparent: true, opacity: fem ? 0.34 : 0.22 }));
      ch.position.set(sd * 0.145 * faceW, -0.06, hr * 0.84); ch.rotation.y = sd * 0.5; head.add(ch);
      // 耳朵
      head.add(M(S(0.045), skin, sd * hr * 0.96 * faceW, -0.02, 0, 0.5, 0.82, 0.6));
      // 耳環
      if (earring > 0) {
        var ex = sd * (hr * 0.98 * faceW + 0.008), ey = -0.054, ez = 0.012;
        var eg = new T.Group(); eg.position.set(ex, ey, ez);
        if (earring === 1 || earring === 2) {
          eg.add(M(S(0.014), metalMat(earring), 0, 0, 0));
        } else if (earring === 3 || earring === 4) {
          var hp = M(new T.TorusGeometry(0.026, 0.0055, 8, 18), metalMat(earring === 3 ? 1 : 2), 0, -0.022, 0);
          hp.rotation.y = Math.PI / 2; eg.add(hp);
        } else if (earring === 5) {
          // 珍珠垂墜
          eg.add(M(S(0.009), metalMat(1), 0, 0, 0));
          eg.add(M(new T.CylinderGeometry(0.003, 0.003, 0.026, 6), metalMat(1), 0, -0.014, 0));
          eg.add(M(S(0.017), '#fffaf2', 0, -0.032, 0));
        } else if (earring === 6) {
          // 星星垂墜
          eg.add(M(S(0.009), metalMat(1), 0, 0, 0));
          eg.add(M(new T.CylinderGeometry(0.003, 0.003, 0.026, 6), metalMat(1), 0, -0.014, 0));
          var st1 = M(new T.ConeGeometry(0.018, 0.032, 4), metalMat(1), 0, -0.032, 0, 1, 1, 0.35);
          var st2 = M(new T.ConeGeometry(0.018, 0.032, 4), metalMat(1), 0, -0.032, 0, 1, 1, 0.35);
          st2.rotation.z = Math.PI;
          eg.add(st1); eg.add(st2);
        }
        head.add(eg);
        U.acc.earring = earring;
      }
    });

    var mouth = new T.Mesh(new T.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), new T.MeshBasicMaterial({ color: 0x5a2a2a }));
    mouth.position.set(0, -0.1, hr * 0.92); mouth.rotation.z = Math.PI; head.add(mouth); U.mouth = mouth;

    // 各種墨鏡（1:經典黑 2:飛行員 3:復古圓 4:貓眼 5:運動反光 6:琥珀茶）
    var glasses = look.glasses | 0;
    if (glasses > 0) {
      var glG = new T.Group();
      glG.position.set(0, 0.01, hr * 0.935);
      var gx = 0.095 * faceW;
      var templeLen = hr * 0.92;
      var templeX = hr * 0.97 * faceW;
      if (glasses === 1) {
        // 經典黑墨鏡（Wayfarer）
        var f1 = P('keratin', '#191a20'), l1 = lensMat('#101318', 0.92, 0.45);
        [-1, 1].forEach(function (sd) {
          glG.add(M(new T.BoxGeometry(0.118, 0.078, 0.016), f1, sd * gx, 0, 0));
          glG.add(M(new T.BoxGeometry(0.10, 0.060, 0.020), l1, sd * gx, -0.002, 0.002));
          glG.add(M(new T.BoxGeometry(0.012, 0.018, templeLen), f1, sd * templeX, 0.008, -templeLen * 0.5));
        });
        glG.add(M(new T.BoxGeometry(0.09 * faceW, 0.018, 0.016), f1, 0, 0.022, 0));
      } else if (glasses === 2) {
        // 飛行員墨鏡（金框雙樑＋水滴鏡片）
        var f2 = metalMat(1), l2 = lensMat('#1a332b', 0.88, 0.55);
        [-1, 1].forEach(function (sd) {
          glG.add(M(new T.CylinderGeometry(0.056, 0.044, 0.012, 16), l2, sd * gx, -0.008, 0.002, 1.05, 1, 1.08).rotateX(Math.PI / 2));
          glG.add(M(new T.TorusGeometry(0.055, 0.006, 6, 18), f2, sd * gx, -0.006, 0.002, 1.05, 1.06, 1));
          glG.add(M(new T.BoxGeometry(0.008, 0.009, templeLen), f2, sd * templeX, 0.008, -templeLen * 0.5));
        });
        glG.add(M(new T.BoxGeometry(0.11 * faceW, 0.008, 0.01), f2, 0, 0.038, 0.002));
        glG.add(M(new T.BoxGeometry(0.07 * faceW, 0.008, 0.01), f2, 0, 0.016, 0.002));
      } else if (glasses === 3) {
        // 復古圓墨鏡
        var f3 = metalMat(2), l3 = lensMat('#221f2b', 0.88, 0.45);
        [-1, 1].forEach(function (sd) {
          glG.add(M(new T.CylinderGeometry(0.052, 0.052, 0.01, 20), l3, sd * gx, 0, 0.002).rotateX(Math.PI / 2));
          glG.add(M(new T.TorusGeometry(0.053, 0.0065, 6, 20), f3, sd * gx, 0, 0.002));
          glG.add(M(new T.BoxGeometry(0.008, 0.008, templeLen), f3, sd * templeX, 0.005, -templeLen * 0.5));
        });
        glG.add(M(new T.BoxGeometry(0.07 * faceW, 0.008, 0.01), f3, 0, 0.01, 0.002));
      } else if (glasses === 4) {
        // 貓眼墨鏡（外角微揚時尚框）
        var f4 = P('keratin', '#241820'), l4 = lensMat('#311428', 0.90, 0.48);
        [-1, 1].forEach(function (sd) {
          var cf = M(new T.BoxGeometry(0.118, 0.068, 0.016), f4, sd * (gx + 0.004), 0.004, 0);
          cf.rotation.z = sd * 0.18; glG.add(cf);
          var cl = M(new T.BoxGeometry(0.098, 0.052, 0.020), l4, sd * (gx + 0.004), 0.002, 0.002);
          cl.rotation.z = sd * 0.18; glG.add(cl);
          glG.add(M(new T.BoxGeometry(0.01, 0.014, templeLen), f4, sd * templeX, 0.012, -templeLen * 0.5));
        });
        glG.add(M(new T.BoxGeometry(0.075 * faceW, 0.014, 0.016), f4, 0, 0.012, 0));
      } else if (glasses === 5) {
        // 運動反光墨鏡（一體成型流線反光護目鏡）
        var f5 = P('keratin', '#1b2028'), l5 = lensMat('#1cd8e8', 0.88, 0.72);
        glG.add(M(new T.BoxGeometry(0.28 * faceW, 0.082, 0.022), f5, 0, 0.004, -0.004));
        glG.add(M(new T.BoxGeometry(0.265 * faceW, 0.066, 0.024), l5, 0, 0.002, 0.004));
        [-1, 1].forEach(function (sd) {
          glG.add(M(new T.BoxGeometry(0.014, 0.022, templeLen), f5, sd * templeX, 0.008, -templeLen * 0.5));
        });
      } else if (glasses === 6) {
        // 琥珀茶色墨鏡
        var f6 = P('keratin', '#7a451d'), l6 = lensMat('#6a3d16', 0.78, 0.38);
        [-1, 1].forEach(function (sd) {
          glG.add(M(new T.BoxGeometry(0.116, 0.082, 0.016), f6, sd * gx, 0, 0));
          glG.add(M(new T.BoxGeometry(0.098, 0.064, 0.020), l6, sd * gx, -0.002, 0.002));
          glG.add(M(new T.BoxGeometry(0.012, 0.016, templeLen), f6, sd * templeX, 0.008, -templeLen * 0.5));
        });
        glG.add(M(new T.BoxGeometry(0.085 * faceW, 0.016, 0.016), f6, 0, 0.02, 0));
      }
      head.add(glG);
      U.acc.glasses = glasses;
    }

    // 美化髮型系統（0~11，全面以多股流線弧面髮束雕塑，消除球體堆疊感）
    var hm = P('fur', hc, { side: T.DoubleSide, roughness: 0.80, sheen: 0.16 });
    function hairCap(thetaLen, sx, sy, sz) {
      var c = new T.Mesh(new T.SphereGeometry(hr * 1.07, 24, 16, 0, Math.PI * 2, 0, thetaLen || 1.48), hm);
      c.scale.set((sx || 1) * faceW, sy || 0.98, sz || 1);
      c.rotation.x = -0.26;
      return c;
    }
    function airyBangs(style) {
      // 多股流線錐形瀏海（貼合額頭弧面自然垂落）
      var specs = style === 'center'
        ? [
            [-0.085, 0.145, 0.225, 0.056, 0.135, 0.042, 0.22, -0.22, -0.44],
            [0.085, 0.145, 0.225, 0.056, 0.135, 0.042, 0.22, 0.22, 0.44],
            [-0.155, 0.085, 0.185, 0.048, 0.165, 0.038, 0.16, -0.35, -0.22],
            [0.155, 0.085, 0.185, 0.048, 0.165, 0.038, 0.16, 0.35, 0.22]
          ]
        : style === 'side'
          ? [
              [-0.11, 0.145, 0.22, 0.068, 0.135, 0.042, 0.22, -0.18, -0.34],
              [-0.01, 0.155, 0.23, 0.070, 0.125, 0.040, 0.26, 0.06, -0.16],
              [0.09, 0.145, 0.22, 0.062, 0.125, 0.040, 0.24, 0.20, 0.18],
              [0.165, 0.105, 0.175, 0.046, 0.145, 0.036, 0.18, 0.32, 0.30]
            ]
          : [
              [-0.125, 0.145, 0.215, 0.052, 0.135, 0.040, 0.22, -0.22, -0.18],
              [-0.045, 0.155, 0.232, 0.054, 0.130, 0.038, 0.26, -0.06, -0.06],
              [0.045, 0.155, 0.232, 0.054, 0.130, 0.038, 0.26, 0.06, 0.06],
              [0.125, 0.145, 0.215, 0.052, 0.135, 0.040, 0.22, 0.22, 0.18]
            ];
      specs.forEach(function (b) {
        addHairLock(head, hm, b[0] * faceW, b[1], b[2], b[3] * faceW, b[4], b[5], Math.PI + b[6], b[7], b[8]);
      });
    }
    if (hair === 0) {
      // 0: 清爽短髮（多股頂部流線髮流＋鬢角修飾束）
      head.add(hairCap(1.52, 1.02, 1.02, 1.02));
      airyBangs('side');
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.235 * faceW, 0.01, 0.055, 0.038, 0.165, 0.040, Math.PI + 0.08, sd * 0.2, sd * 0.10);
        addHairLock(head, hm, sd * 0.12 * faceW, 0.245, -0.02, 0.068 * faceW, 0.18, 0.055, -0.95, 0, -sd * 0.32);
      });
      addHairLock(head, hm, 0, 0.26, -0.01, 0.085 * faceW, 0.21, 0.058, -1.05, 0, -0.08);
    } else if (hair === 1) {
      // 1: 潮流刺蝟頭（多層流線前衝立體髮束＋俐落兩側）
      head.add(hairCap(1.22, 1.0, 0.98, 1.0));
      for (var k = 0; k < 11; k++) {
        var a = (k / 11) * Math.PI * 2;
        addHairLock(head, hm, Math.cos(a) * 0.125 * faceW, 0.225, Math.sin(a) * 0.125 - 0.01, 0.048, 0.175, 0.046, Math.sin(a) * 0.52 - 0.12, 0, -Math.cos(a) * 0.52);
      }
      addHairLock(head, hm, 0, 0.295, 0.04, 0.064, 0.20, 0.058, 0.22, 0, 0);
      addHairLock(head, hm, 0, 0.265, -0.08, 0.056, 0.17, 0.052, -0.38, 0, 0);
    } else if (hair === 2) {
      // 2: 韓系中分（蓬鬆八字瀏海＋流線修飾臉頰雙層側髮）
      head.add(hairCap(1.56, 1.04, 1.02, 1.02));
      airyBangs('center');
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.238 * faceW, -0.02, 0.09, 0.052, 0.24, 0.046, Math.PI + 0.14, sd * 0.22, sd * 0.16);
        addHairLock(head, hm, sd * 0.22 * faceW, -0.04, -0.04, 0.054, 0.22, 0.052, Math.PI - 0.08, sd * 0.15, sd * 0.10);
      });
    } else if (hair === 3) {
      // 3: 高馬尾（圓順包頭＋氣質髮圈＋多股流線分層長馬尾）
      head.add(hairCap(1.52, 1.02, 1.0, 1.02));
      airyBangs('airy');
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.222 * faceW, -0.04, 0.112, 0.032, 0.195, 0.030, Math.PI + 0.12, sd * 0.18, sd * 0.08);
      });
      var pt = new T.Group(); pt.position.set(0, 0.16, -0.26); head.add(pt);
      pt.add(M(new T.TorusGeometry(0.048, 0.018, 8, 16), '#e86882', 0, 0, 0));
      addHairLock(pt, hm, 0, -0.18, -0.055, 0.078, 0.40, 0.068, Math.PI + 0.08, 0, 0);
      [-1, 1].forEach(function (sd) {
        addHairLock(pt, hm, sd * 0.042, -0.17, -0.046, 0.052, 0.36, 0.052, Math.PI + 0.10, sd * 0.2, sd * 0.12);
      });
      pt.rotation.x = 0.36; U.pony = pt;
    } else if (hair === 4) {
      // 4: 柔順長直髮（弧形包覆後長髮＋多股流線髮束層次＋空氣瀏海）
      head.add(hairCap(1.58, 1.05, 1.02, 1.04));
      airyBangs('airy');
      var backCurtain = M(new T.CylinderGeometry(hr * 1.04, hr * 1.15, 0.52, 22, 1, false, Math.PI * 0.62, Math.PI * 0.76), hm, 0, -0.18, -0.02, faceW, 1, 1.02);
      head.add(backCurtain);
      for (var li = -2; li <= 2; li++) {
        var la = Math.PI + li * 0.26;
        addHairLock(head, hm, Math.sin(la) * 0.265 * faceW, -0.22, Math.cos(la) * 0.255 - 0.02, 0.064, 0.46, 0.044, Math.PI - 0.05, li * 0.18, -li * 0.05);
      }
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.245 * faceW, -0.15, 0.088, 0.052, 0.39, 0.044, Math.PI + 0.08, sd * 0.18, sd * 0.06);
      });
    } else if (hair === 5) {
      // 5: 氣質丸子頭（立體交疊編束盤髮包＋髮圈＋耳際碎髮）
      head.add(hairCap(1.5, 1.02, 1.0, 1.02));
      airyBangs('airy');
      head.add(M(S(0.108), hm, 0, 0.315, -0.06, 1.08, 0.90, 1.04, 0.035));
      for (var bi = 0; bi < 4; bi++) {
        var ba = bi * Math.PI * 0.5;
        addHairLock(head, hm, Math.cos(ba) * 0.048, 0.32, -0.06 + Math.sin(ba) * 0.048, 0.056, 0.135, 0.044, Math.PI * 0.45, ba, 0.45);
      }
      head.add(M(new T.TorusGeometry(0.086, 0.022, 8, 18), '#f07aa0', 0, 0.245, -0.06).rotateX(Math.PI / 2));
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.215 * faceW, -0.05, 0.115, 0.028, 0.175, 0.026, Math.PI + 0.10, sd * 0.18, sd * 0.06);
      });
    } else if (hair === 6) {
      // 6: 日系鮑伯頭（圓潤內彎流線髮束包覆＋空氣瀏海）
      head.add(hairCap(1.78, 1.07, 1.02, 1.05));
      airyBangs('airy');
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.242 * faceW, -0.075, 0.055, 0.064, 0.275, 0.058, Math.PI + 0.12, sd * 0.25, -sd * 0.14);
        addHairLock(head, hm, sd * 0.228 * faceW, -0.085, -0.075, 0.068, 0.265, 0.062, Math.PI - 0.10, sd * 0.15, -sd * 0.12);
      });
      addHairLock(head, hm, 0, -0.085, -0.235, 0.135 * faceW, 0.245, 0.062, Math.PI - 0.16, 0, 0);
    } else if (hair === 7) {
      // 7: 浪漫大捲髮（流線弧面多股波浪捲束，徹底取代球體堆疊）
      head.add(hairCap(1.58, 1.06, 1.04, 1.04));
      airyBangs('center');
      for (var wi = 0; wi < 7; wi++) {
        var wa = Math.PI * 0.58 + (wi / 6) * Math.PI * 0.84;
        var wx = Math.sin(wa) * 0.265 * faceW;
        var wz = Math.cos(wa) * 0.265 - 0.015;
        var tilt = (wi % 2 === 0 ? 0.14 : -0.14);
        addHairLock(head, hm, wx, -0.12, wz, 0.068, 0.28, 0.058, Math.PI - 0.08, wa, tilt);
        addHairLock(head, hm, wx * 1.06, -0.29, wz * 1.04, 0.064, 0.26, 0.054, Math.PI + 0.12, wa, -tilt);
      }
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.248 * faceW, -0.11, 0.095, 0.056, 0.26, 0.050, Math.PI + 0.14, sd * 0.25, sd * 0.16);
        addHairLock(head, hm, sd * 0.255 * faceW, -0.27, 0.075, 0.052, 0.24, 0.048, Math.PI - 0.10, sd * 0.20, -sd * 0.14);
      });
    } else if (hair === 8) {
      // 8: 雙馬尾（左右蓬鬆流線分層雙馬尾＋可愛髮飾）
      head.add(hairCap(1.52, 1.03, 1.0, 1.02));
      airyBangs('airy');
      U.twins = [];
      [-1, 1].forEach(function (sd) {
        var tw = new T.Group(); tw.position.set(sd * 0.24 * faceW, 0.14, -0.06); head.add(tw);
        tw.add(M(new T.TorusGeometry(0.04, 0.015, 8, 14), '#f6c343', 0, 0, 0));
        addHairLock(tw, hm, sd * 0.04, -0.19, -0.02, 0.064, 0.39, 0.058, Math.PI + 0.06, 0, sd * 0.08);
        addHairLock(tw, hm, sd * 0.068, -0.17, -0.01, 0.042, 0.33, 0.044, Math.PI + 0.10, sd * 0.2, sd * 0.18);
        tw.rotation.z = sd * 0.22;
        U.twins.push(tw);
      });
    } else if (hair === 9) {
      // 9: 狼尾層次頭（前額碎瀏海＋立體流線長羽後尾）
      head.add(hairCap(1.58, 1.04, 1.02, 1.04));
      airyBangs('side');
      [-1, 1].forEach(function (sd) {
        addHairLock(head, hm, sd * 0.245 * faceW, -0.06, 0.07, 0.046, 0.26, 0.042, Math.PI + 0.10, sd * 0.22, sd * 0.14);
      });
      for (var mi = -2; mi <= 2; mi++) {
        addHairLock(head, hm, mi * 0.082 * faceW, -0.22, -0.215 + Math.abs(mi) * 0.03, 0.054, 0.31, 0.044, Math.PI - 0.20, mi * 0.16, -mi * 0.12);
      }
    } else if (hair === 10) {
      // 10: 油頭側分（立體流線後梳浪潮髮束＋俐落漸層兩側）
      head.add(hairCap(1.26, 1.0, 0.98, 1.0));
      addHairLock(head, hm, 0.03 * faceW, 0.255, 0.04, 0.125 * faceW, 0.32, 0.082, -1.25, 0.12, -0.18);
      addHairLock(head, hm, -0.08 * faceW, 0.235, 0.02, 0.082 * faceW, 0.26, 0.068, -1.18, -0.16, 0.22);
      addHairLock(head, hm, 0.13 * faceW, 0.21, 0.02, 0.072 * faceW, 0.22, 0.058, -1.05, 0.22, -0.26);
    } else {
      // 11: 法式公主頭（半綁絲帶蝴蝶結＋多股流線披肩長髮）
      head.add(hairCap(1.56, 1.05, 1.02, 1.04));
      airyBangs('center');
      var pBack = M(new T.CylinderGeometry(hr * 1.02, hr * 1.16, 0.46, 22, 1, false, Math.PI * 0.64, Math.PI * 0.72), hm, 0, -0.16, -0.02, faceW, 1, 1.02);
      head.add(pBack);
      for (var pi = -2; pi <= 2; pi++) {
        var pa = Math.PI + pi * 0.24;
        addHairLock(head, hm, Math.sin(pa) * 0.258 * faceW, -0.20, Math.cos(pa) * 0.248 - 0.02, 0.058, 0.42, 0.044, Math.PI - 0.06, pi * 0.16, -pi * 0.05);
      }
      // 半綁絲帶蝴蝶結
      [-1, 1].forEach(function (sd) {
        var rb = M(S(0.044), '#e86882', sd * 0.048, 0.08, -0.275, 1.3, 0.7, 0.42);
        rb.rotation.z = sd * 0.2; head.add(rb);
        addHairLock(head, hm, sd * 0.236 * faceW, -0.12, 0.09, 0.048, 0.34, 0.042, Math.PI + 0.10, sd * 0.18, sd * 0.08);
      });
      head.add(M(S(0.026), '#e86882', 0, 0.08, -0.28));
    }

    var book = new T.Group(); book.visible = false; book.position.set(0, 0.30, 0.34); torso.add(book);
    var cover = col(['#c0392b', '#2e86c1', '#27ae60', '#8e44ad'], (look.topCol | 0) % 4);
    book.add(M(new T.BoxGeometry(0.34, 0.02, 0.24), cover, 0, 0, 0));
    book.add(M(new T.BoxGeometry(0.32, 0.025, 0.22), '#fffdf5', 0, 0.015, 0));
    var page = new T.Group(); page.position.set(0, 0.03, 0); book.add(page);
    var pg = M(new T.BoxGeometry(0.16, 0.004, 0.21), '#ffffff', 0.08, 0, 0); page.add(pg);
    book.rotation.x = -0.4; U.book = book; U.page = page;
    var phone = new T.Group(); phone.visible = false; phone.position.set(0, 0.36, 0.3); phone.rotation.x = 0.93; torso.add(phone);
    phone.add(M(new T.BoxGeometry(0.08, 0.15, 0.012), '#2b2b33', 0, 0, 0, 1, 1, 1, 0.05));
    phone.add(M(new T.BoxGeometry(0.068, 0.13, 0.004), '#7fd0ff', 0, 0, -0.0065));
    U.phone = phone;
    var inc = buildIncenseProp(M, S); torso.add(inc.group); U.incense = inc.group; U.incenseWisps = inc.wisps;
    g.userData = U;
    return g;
  }

  function buildIncenseProp(M, S) {
    var grp = new T.Group();
    grp.visible = false;
    grp.position.set(0, 0.25, 0.30);
    grp.rotation.x = 0.26;
    var emberMat = new T.MeshBasicMaterial({ color: 0xff4d1a });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.65 });
    [-1, 0, 1].forEach(function (idx) {
      var st = new T.Group();
      st.position.set(idx * 0.012, 0, Math.abs(idx) * -0.004);
      st.rotation.z = -idx * 0.07;
      // 紅色香腳＋檀香柱＋發亮紅火頭
      st.add(M(new T.CylinderGeometry(0.004, 0.004, 0.11, 6), '#c8342b', 0, 0.055, 0));
      st.add(M(new T.CylinderGeometry(0.0045, 0.0045, 0.20, 6), '#cdb183', 0, 0.21, 0));
      st.add(M(S(0.009), emberMat, 0, 0.315, 0));
      st.add(M(S(0.016), glowMat, 0, 0.318, 0));
      grp.add(st);
    });
    var wisps = [];
    for (var wi = 0; wi < 3; wi++) {
      var wMat = new T.MeshBasicMaterial({ color: 0xf5f2ec, transparent: true, opacity: 0.42 });
      var wm = M(S(0.022 + wi * 0.006), wMat, 0, 0.36 + wi * 0.06, 0);
      grp.add(wm);
      wisps.push({ mesh: wm, phase: wi / 3 });
    }
    return { group: grp, wisps: wisps };
  }

  function buildHospitalNpc() {
    need();
    return withKind('fabric', function () { return buildHospitalNpcInner(); });
  }
  function buildHospitalNpcInner() {
    var M = I.mesh, S = I.sph, toon = I.toon;
    var g = new T.Group();
    var U = {
      legs: [], knees: [], arms: [], elbows: [], bodyType: 1,
      acc: { glasses: 0 },
      npcProfile: {
        ageApprox: 60,
        gender: 'f',
        glasses: false,
        bangs: 'center-part',
        hair: 'long-ponytail',
        coat: 'long-doctor-coat',
        pants: 'scimitar-pants',
        shoes: 'white-dad-sneakers'
      }
    };
    var body = new T.Group(); g.add(body); U.body = body;
    var hipY = 0.50;
    var bw = 0.96, bd = 0.96, limb = 0.96, faceW = 0.96;

    var skin = P('skin', '#ebcfb8');
    var hairMain = '#343137';
    var hairSilver = '#a3a7b0';
    var coatWhite = '#f8f9fb';
    var coatShade = '#e9eef4';
    var innerTop = '#446078';
    var pantCol = '#39424f';
    var pantCuff = '#2d3540';

    // 彎刀褲（大腿至膝蓋外側寬弧彎出，小腿往下微微內收）＋ 白色老爹鞋（厚底立體老爹鞋）
    [-1, 1].forEach(function (sd) {
      var hip = new T.Group();
      hip.position.set(sd * (0.095 * bw + 0.012), hipY, 0);
      body.add(hip);

      // 彎刀褲大腿段：向外微斜展寬＋外側彎弧
      var thigh = M(new T.CylinderGeometry(0.076 * limb, 0.112 * limb, 0.255, 16), pantCol, sd * 0.020, -0.125, 0, 1, 1, 1.02, 0.045);
      thigh.rotation.z = sd * 0.11;
      hip.add(thigh);
      var outerArc = M(S(0.098 * limb), pantCol, sd * 0.046, -0.175, 0.004, 0.84, 1.32, 1.06, 0.04);
      hip.add(outerArc);

      var knee = new T.Group();
      knee.position.set(0, -0.24, 0);
      hip.add(knee);

      // 彎刀褲小腿段：膝蓋處最寬、外側圓弧向腳踝內收
      var calf = M(new T.CylinderGeometry(0.108 * limb, 0.068 * limb, 0.195, 16), pantCol, sd * 0.020, -0.092, 0, 1, 1, 1.02, 0.045);
      calf.rotation.z = -sd * 0.12;
      knee.add(calf);
      knee.add(M(new T.CylinderGeometry(0.070 * limb, 0.066 * limb, 0.026, 16), pantCuff, 0, -0.184, 0));

      // 白色老爹鞋（厚實微外擴中底＋多層白灰鞋面＋微翹厚鞋跟）
      var shoeG = new T.Group();
      shoeG.position.set(0, -0.215, 0.032);
      // 耐磨淺灰大底
      shoeG.add(M(new T.CylinderGeometry(0.086 * limb, 0.094 * limb, 0.016, 16), P('keratin', '#cfd5de'), 0, -0.036, 0, 1.05, 1, 1.66));
      // 加厚立體白色老爹鞋中底
      shoeG.add(M(new T.CylinderGeometry(0.084 * limb, 0.092 * limb, 0.040, 16), P('keratin', '#ffffff'), 0, -0.011, 0, 1.06, 1, 1.64, 0.035));
      // 老爹鞋突出後跟厚底塊
      shoeG.add(M(S(0.074 * limb), P('keratin', '#f3f5f8'), 0, -0.010, -0.096, 1.06, 0.50, 0.92, 0.03));
      // 兩側立體波浪厚底貼片
      [-1, 1].forEach(function (lsd) {
        shoeG.add(M(S(0.044 * limb), '#e4e9f0', lsd * 0.050, -0.008, 0.020, 0.92, 0.48, 1.25));
      });
      // 白色澎厚鞋身＋鞋頭層次
      shoeG.add(M(S(0.079 * limb), '#ffffff', 0, 0.022, 0.008, 1.02, 0.64, 1.48, 0.04));
      shoeG.add(M(S(0.064 * limb), '#f1f4f8', 0, 0.016, 0.076, 1.04, 0.46, 0.85));
      // 澎軟鞋領與厚鞋舌＋白鞋帶
      shoeG.add(M(new T.CylinderGeometry(0.064 * limb, 0.070 * limb, 0.046, 14), '#f4f6f9', 0, 0.042, -0.036));
      [0.016, 0.034, 0.052].forEach(function (lz, li) {
        shoeG.add(M(new T.BoxGeometry(0.056 * limb, 0.009, 0.014), '#e8ecf2', 0, 0.054 - li * 0.008, lz));
      });
      knee.add(shoeG);

      U.legs.push(hip);
      U.knees.push(knee);
    });

    // 軀幹＋內搭上衣＋長版白色醫師袍
    var torso = new T.Group();
    torso.position.y = hipY;
    body.add(torso);
    U.torso = torso;

    var topR1 = 0.160 * bw, topR2 = 0.184 * bw, torsoDepth = 0.80 * bd;
    // 內搭素色上衣與褲頭
    torso.add(M(new T.CylinderGeometry(topR1 * 0.96, topR2 * 0.96, 0.41, 20), innerTop, 0, 0.22, 0, 1, 1, torsoDepth * 0.96, 0.035));
    torso.add(M(S(topR1 * 0.98), innerTop, 0, 0.415, 0, 1.02, 0.46, torsoDepth * 0.98));
    torso.add(M(new T.CylinderGeometry(topR2 * 0.98, topR2 * 0.98, 0.085, 20), pantCol, 0, 0.02, 0, 1, 1, torsoDepth * 0.97));
    // 頸肩柔順過渡
    torso.add(M(new T.CylinderGeometry(0.068, 0.112 * bw, 0.054, 16), innerTop, 0, 0.440, 0, 1.04, 1, torsoDepth * 0.92));
    torso.add(M(new T.CylinderGeometry(0.060, 0.072, 0.12, 14), skin, 0, 0.492, 0, 1, 1, 0.95, 0.03));

    var coatR1 = topR1 * 1.10, coatR2 = topR2 * 1.11, coatDepth = torsoDepth * 1.08;
    var frontZ = coatR2 * coatDepth * 0.95;
    // 長醫師袍上半身（前開襟露出內搭）
    torso.add(M(new T.CylinderGeometry(coatR1, coatR2, 0.43, 22, 1, true, 0.40, Math.PI * 2 - 0.80), P('fabric', coatWhite, { side: T.DoubleSide }), 0, 0.22, 0, 1, 1, coatDepth, 0.03));
    torso.add(M(new T.SphereGeometry(coatR1 * 1.02, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), P('fabric', coatWhite, { side: T.DoubleSide }), 0, 0.415, 0, 1.04, 0.46, coatDepth * 1.01));
    // 醫師袍硬挺翻領（左右各一）
    [-1, 1].forEach(function (sd) {
      var lapel = M(new T.BoxGeometry(0.068 * bw, 0.21, 0.022), coatWhite, sd * 0.072 * bw, 0.32, frontZ + 0.004, 1, 1, 1, 0.04);
      lapel.rotation.z = -sd * 0.24;
      torso.add(lapel);
      // 前襟直條白布片
      torso.add(M(new T.BoxGeometry(0.066 * bw, 0.24, 0.018), coatWhite, sd * 0.088 * bw, 0.14, frontZ - 0.004, 1, 1, 1, 0.035));
    });
    // 左胸口袋＋筆夾
    torso.add(M(new T.BoxGeometry(0.068, 0.064, 0.014), coatShade, 0.095 * bw, 0.30, frontZ + 0.008));
    torso.add(M(new T.CylinderGeometry(0.006, 0.006, 0.048, 6), '#29578c', 0.112 * bw, 0.338, frontZ + 0.014));
    // 醫師袍鈕扣
    [0.21, 0.12, 0.03].forEach(function (by) {
      torso.add(M(S(0.011), '#dce2ea', -0.062 * bw, by, frontZ + 0.010));
    });

    // 長醫師袍下襬（過膝長袍，前開衩設計，完整顯現彎刀褲與白色老爹鞋）
    torso.add(M(
      new T.CylinderGeometry(coatR2 * 1.01, coatR2 * 1.24, 0.40, 24, 1, true, 0.50, Math.PI * 2 - 1.00),
      P('fabric', coatWhite, { side: T.DoubleSide }),
      0, -0.17, 0, 1, 1, coatDepth * 1.04, 0.028
    ));
    // 醫師袍兩側大口袋
    [-1, 1].forEach(function (sd) {
      var pkt = M(new T.BoxGeometry(0.088, 0.102, 0.018), coatShade, sd * (coatR2 * 0.92), -0.06, frontZ * 0.42);
      pkt.rotation.y = sd * 0.95;
      torso.add(pkt);
    });

    // 醫師袍長袖手臂
    [-1, 1].forEach(function (sd) {
      var sh = new T.Group();
      sh.position.set(sd * (0.205 * bw * 1.08 + 0.022), 0.395, 0);
      torso.add(sh);
      sh.add(M(cap(0.056 * limb, 0.10), coatWhite, 0, -0.08, 0, 1, 1, 1, 0.05));
      var el = new T.Group();
      el.position.set(0, -0.17, 0);
      sh.add(el);
      el.add(M(cap(0.051 * limb, 0.085), coatWhite, 0, -0.07, 0, 1, 1, 1, 0.05));
      el.add(M(new T.TorusGeometry(0.049 * limb, 0.010, 6, 14), coatShade, 0, -0.118, 0).rotateX(Math.PI / 2));
      el.add(M(S(0.052 * limb), skin, 0, -0.16, 0, 1, 1, 1, 0.05));
      sh.rotation.z = sd * 0.12;
      U.arms.push(sh);
      U.elbows.push(el);
    });

    // 頭部：約 60 歲女性、無眼鏡、中分瀏海（絕非妹妹頭）、綁長馬尾
    var head = new T.Group();
    head.position.y = hipY + 0.72;
    body.add(head);
    U.head = head;
    var hr = 0.265;
    var npcHeadMat = makeHeadMat('#ebcfb8', true, true);
    addSculptedHeadBase(head, hr, faceW, npcHeadMat, skin, true, true, false);
    head.add(M(S(0.017), skin, 0, -0.032, hr * 0.94, 0.85, 0.75, 0.85));

    [-1, 1].forEach(function (sd) {
      var e = buildAvatarLayeredEye(head, 0.031, false, true, '#ebcfb8', sd, sd * 0.086 * faceW, 0.008, hr * 0.90);
      (U.eyes = U.eyes || []).push(e);

      // 俐落微揚眉形（自然熟齡）
      var brow = M(new T.CapsuleGeometry(0.0065, 0.050, 4, 8), '#434047', sd * 0.088 * faceW, 0.072, hr * 0.90, 1, 1, 0.5);
      brow.rotation.z = Math.PI / 2 - sd * 0.15;
      head.add(brow);

      // 細緻眼尾線條
      var lash = M(new T.BoxGeometry(0.019, 0.006, 0.007), '#2a2320', sd * 0.118 * faceW, 0.026, hr * 0.88);
      lash.rotation.z = sd * 0.20;
      head.add(lash);

      // 柔和熟齡法令紋與淡腮紅（約 60 歲自然韻味）
      var crease = M(new T.CapsuleGeometry(0.0032, 0.034, 4, 6), '#cba78e', sd * 0.072 * faceW, -0.078, hr * 0.90, 1, 1, 0.5);
      crease.rotation.z = sd * 0.36;
      head.add(crease);

      var ch = new T.Mesh(new T.CircleGeometry(0.030, 14), new T.MeshBasicMaterial({ color: 0xe39a92, transparent: true, opacity: 0.18 }));
      ch.position.set(sd * 0.142 * faceW, -0.056, hr * 0.84);
      ch.rotation.y = sd * 0.5;
      head.add(ch);

      // 耳朵
      head.add(M(S(0.044), skin, sd * hr * 0.96 * faceW, -0.02, 0, 0.5, 0.82, 0.6));
    });

    // 俐落嚴肅微抿嘴唇
    var mouth = M(new T.CapsuleGeometry(0.0065, 0.048, 4, 8), '#9b5856', 0, -0.102, hr * 0.92, 1, 0.85, 0.5);
    mouth.rotation.z = Math.PI / 2;
    head.add(mouth);
    U.mouth = mouth;

    // 髮型：深黑棕帶自然銀白髮絲、流線中分瀏海（額頭正中央清晰分線，無任何妹妹頭平瀏海）＋ 綁長馬尾
    var hm = P('fur', hairMain, { side: T.DoubleSide, roughness: 0.80, sheen: 0.16 });
    var sm = P('fur', hairSilver, { side: T.DoubleSide, roughness: 0.78, sheen: 0.16 });

    // 主髮帽略向後仰，讓額頭中央中分線清爽露出
    var capMesh = new T.Mesh(new T.SphereGeometry(hr * 1.07, 24, 16, 0, Math.PI * 2, 0, 1.48), hm);
    capMesh.scale.set(1.02 * faceW, 0.99, 1.03);
    capMesh.rotation.x = -0.32;
    head.add(capMesh);

    // 頭頂兩側自然後梳流線髮束（中分線位於 x = 0，絕不遮額頭正中）
    [-1, 1].forEach(function (sd) {
      // 中分八字瀏海：多股流線從額角中分處左右分開往兩頰滑落
      addHairLock(head, hm, sd * 0.092 * faceW, 0.155, 0.195, 0.058 * faceW, 0.145, 0.044, Math.PI + 0.22, sd * 0.24, sd * 0.52);
      addHairLock(head, hm, sd * 0.172 * faceW, 0.068, 0.168, 0.046, 0.215, 0.038, Math.PI + 0.14, sd * 0.28, sd * 0.28);
      addHairLock(head, hm, sd * 0.216 * faceW, -0.045, 0.118, 0.036, 0.185, 0.034, Math.PI + 0.08, sd * 0.22, sd * 0.10);
      // 熟齡銀白挑染流線髮絲（低調自然呈現約 60 歲氣質）
      addHairLock(head, sm, sd * 0.135 * faceW, 0.118, 0.190, 0.018, 0.165, 0.018, Math.PI + 0.18, sd * 0.24, sd * 0.42);
    });

    // 後腦收束與多股流線長馬尾（綁長馬尾，垂至中背且走路自然擺動）
    head.add(M(S(0.085), hm, 0, 0.08, -0.235, 1.05, 0.9, 0.85));
    var pt = new T.Group();
    pt.position.set(0, 0.09, -0.265);
    head.add(pt);
    // 素雅深色髮圈
    pt.add(M(new T.TorusGeometry(0.046, 0.016, 8, 16), '#25272e', 0, 0, 0));
    // 多股流線長馬尾（總長明顯垂落於背後）
    addHairLock(pt, hm, 0, -0.29, -0.064, 0.074, 0.62, 0.064, Math.PI + 0.06, 0, 0);
    [-1, 1].forEach(function (sd) {
      addHairLock(pt, hm, sd * 0.038, -0.26, -0.056, 0.048, 0.54, 0.048, Math.PI + 0.08, sd * 0.18, sd * 0.08);
    });
    // 長馬尾中的自然銀灰流線髮絲
    addHairLock(pt, sm, 0.032, -0.28, -0.084, 0.018, 0.44, 0.018, Math.PI + 0.06, 0.15, 0.04);
    addHairLock(pt, sm, -0.028, -0.33, -0.090, 0.016, 0.40, 0.016, Math.PI + 0.06, -0.15, -0.04);
    pt.rotation.x = 0.36;
    U.pony = pt;

    // 保留空 book/phone/incense 節點相容 animate()
    var book = new T.Group(); book.visible = false; torso.add(book); U.book = book;
    var page = new T.Group(); book.add(page); U.page = page;
    var phone = new T.Group(); phone.visible = false; torso.add(phone); U.phone = phone;
    var incNpc = buildIncenseProp(M, S); torso.add(incNpc.group); U.incense = incNpc.group; U.incenseWisps = incNpc.wisps;

    g.userData = U;
    return g;
  }

  var ANIM_KEYS = ['sit', 'study', 'wave', 'push', 'sleep', 'phone', 'bike', 'pray'];
  function avWrapAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }
  function avSpringStep(st, target, stiffness, damping, dt) {
    var d = Math.min(0.05, Math.max(0.0001, dt || 0.016));
    var f = (target - st.x) * stiffness - st.v * damping;
    st.v += f * d;
    st.x += st.v * d;
    return st.x;
  }

  function newAnim() {
    return {
      t: 0, ph: 0, bikePh: 0.65, prayPh: 0,
      bl: 2.2, blPhase: 0, blDouble: false,
      prevYaw: null, prevBodyY: null,
      ponyX: { x: 0.36, v: 0 }, ponyZ: { x: 0, v: 0 },
      twin0Z: { x: -0.22, v: 0 }, twin1Z: { x: 0.22, v: 0 },
      twin0X: { x: 0, v: 0 }, twin1X: { x: 0, v: 0 },
      k: { sit: 0, study: 0, wave: 0, push: 0, sleep: 0, phone: 0, bike: 0, pray: 0 }
    };
  }
  function animate(g, A, dt, act) {
    var U = g.userData, i, k = Math.min(1, dt * 10);
    if (!U || !U.legs) return;
    A.k = A.k || { sit: 0, study: 0, wave: 0, push: 0, sleep: 0, phone: 0, bike: 0, pray: 0 };
    A.t = (A.t || 0) + dt;
    var isBikeMove = act === 'bike';
    var isBikeAny = isBikeMove || act === 'bike_idle';
    var walk = act === 'walk' || act === 'run' || act === 'push';
    A.ph = (A.ph || 0) + dt * (act === 'run' ? 13 : (walk ? 8 : 0));
    if (A.bikePh == null) A.bikePh = 0.65;
    if (isBikeMove) A.bikePh += dt * 9.5;
    if (act === 'pray') A.prayPh = (A.prayPh || 0) + dt * 1.05;
    else if ((A.k.pray || 0) < 0.05) A.prayPh = 0;

    for (i = 0; i < ANIM_KEYS.length; i++) {
      var n = ANIM_KEYS[i];
      if (A.k[n] == null) A.k[n] = 0;
      var on = n === act
        || (n === 'sit' && (act === 'study' || act === 'phone'))
        || (n === 'study' && act === 'phone')
        || (n === 'bike' && isBikeAny);
      A.k[n] += ((on ? 1 : 0) - A.k[n]) * k;
    }
    var sit = A.k.sit, st = A.k.study, wv = A.k.wave, ps = A.k.push, sl = A.k.sleep, pn = A.k.phone;
    var bk = A.k.bike || 0, pr = A.k.pray || 0;
    // 嚴格隔離騎單車與點香拜拜的 FK/IK：freeK 在 bike/pray 時收斂為 0，避免任何待機／呼吸偏移破壞手掌或腳掌貼合
    var freeK = Math.max(0, 1 - Math.max(bk, pr));
    var amp = act === 'run' ? 0.9 : (walk ? 0.55 : 0), s = Math.sin(A.ph) * amp;
    var bow = pr > 0.01 ? (0.5 - 0.5 * Math.cos((A.prayPh || 0) * Math.PI * 2)) : 0;

    // 雙連桿逆向運動學 (2-Link Analytical IK)：鞋底精準鎖定於單車左右旋轉踏板頂面
    // 髖關節於 me.root 座標 (Y = 0.58, Z = 0)，單車大盤軸心 (Y = 0.21, Z = 0.16)，曲柄半徑 R = 0.10
    var L1 = 0.24, soleY = -0.250, soleZ = 0.038;
    var L2 = Math.sqrt(soleY * soleY + soleZ * soleZ); // ~0.25287
    var alpha0 = Math.atan2(soleZ, -soleY);            // ~0.15084

    for (i = 0; i < 2; i++) {
      var sd = i === 0 ? 1 : -1;
      var baseHip = s * sd * (1 - sit) - 1.5 * sit;
      var baseKnee = Math.max(0, -s * sd) * 0.6 * (1 - sit) + 1.5 * sit;
      // i=0 為右腳(x<0, 相位 bikePh)，i=1 為左腳(x>0, 相位 bikePh + π)
      var phB = A.bikePh + (i === 0 ? 0 : Math.PI);
      var pedTopY = 0.21 + 0.10 * Math.cos(phB) + 0.012;
      var pedTopZ = 0.16 + 0.10 * Math.sin(phB);
      var dy = 0.58 - pedTopY;
      var dz = pedTopZ;
      var D = Math.max(0.10, Math.min(L1 + L2 - 0.003, Math.sqrt(dy * dy + dz * dz)));
      var cosB = Math.max(-1, Math.min(1, (D * D - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
      var beta = Math.acos(cosB);
      var gamma = Math.atan2(dz, dy);
      var delta = Math.atan2(L2 * Math.sin(beta), L1 + L2 * cosB);
      var bikeHip = -(gamma + delta);
      var bikeKnee = beta + alpha0;
      U.legs[i].rotation.x = baseHip * (1 - bk) + bikeHip * bk;
      U.knees[i].rotation.x = baseKnee * (1 - bk) + bikeKnee * bk;

      var ar = -s * sd * 0.8 * (1 - ps);
      var baseArmX = ar * (1 - st) - 1.05 * st - 1.2 * ps;
      var baseElbX = -0.25 * walk - 0.6 * st + (i === 1 ? Math.sin(A.t * 9) * 0.15 * st : 0) - 0.2 * ps;
      var baseArmZ = (i === 0 ? -0.12 : 0.12);

      // 騎單車雙手精準握住龍頭左右橡膠握套 (±0.195, 0.873, 0.404)，自動適配纖細/標準/圓潤體型肩寬
      var bikeBob = isBikeMove ? Math.sin(A.bikePh * 2) * 0.012 : 0;
      var shAbsX = Math.abs(U.arms[i].position.x) || 0.227;
      var bikeArmZ = ((shAbsX - 0.195) / 0.32) * (i === 0 ? 1 : -1);
      var armX = baseArmX * (1 - bk) + (-1.36 + bikeBob) * bk;
      var elbX = baseElbX * (1 - bk) + (-0.34) * bk;
      var armZ = baseArmZ * (1 - bk) + bikeArmZ * bk;

      // 點香拜拜雙手合十持香於胸前並隨鞠躬微舉
      if (pr > 0.01) {
        var prayArmX = -1.06 - bow * 0.16;
        var prayElbX = -0.78 - bow * 0.08;
        var prayArmZ = i === 0 ? 0.42 : -0.42;
        armX = armX * (1 - pr) + prayArmX * pr;
        elbX = elbX * (1 - pr) + prayElbX * pr;
        armZ = armZ * (1 - pr) + prayArmZ * pr;
      }
      U.arms[i].rotation.x = armX;
      U.elbows[i].rotation.x = elbX;
      U.arms[i].rotation.z = armZ;
    }
    if (wv > 0.01 && pr < 0.2) {
      U.arms[1].rotation.z = 0.12 + wv * (2.5 + Math.sin(A.t * 12) * 0.35);
      U.arms[1].rotation.x *= 1 - wv; U.elbows[1].rotation.x = -0.3 * wv;
    }
    U.body.position.y = (walk ? Math.abs(Math.sin(A.ph)) * (act === 'run' ? 0.05 : 0.025) : 0) - 0.04 * sit + 0.08 * bk;
    U.body.rotation.x = -Math.PI / 2 * sl;
    U.torso.rotation.x = 0.08 * ps + 0.1 * st + 0.24 * bk + pr * (0.12 + 0.36 * bow);
    // 柔和胸腔呼吸起伏（在 bike/pray 狀態下由 freeK=0 完全收斂，零 FK/IK 誤差）
    var avBreath = Math.sin(A.t * 2.15) * freeK * (1 - sl * 0.45);
    if (U.torso.scale) U.torso.scale.y = 1 + avBreath * 0.012;
    U.head.rotation.x = 0.3 * st - 0.14 * bk + pr * (0.14 + 0.26 * bow) + Math.sin(A.t * 1.5) * 0.03 * freeK + Math.sin(A.t * 0.9) * 0.08 * st;
    U.head.rotation.y = Math.sin(A.t * 0.6) * 0.15 * (1 - st) * freeK * (walk || isBikeMove ? 0.2 : 1);
    U.head.position.y = 0.5 + 0.72 + avBreath * 0.0055;
    U.book.visible = st > 0.4 && pn < 0.4 && pr < 0.3;
    U.phone.visible = pn > 0.4 && pr < 0.3;
    if (U.incense) {
      U.incense.visible = pr > 0.25;
      if (U.incense.visible) {
        U.incense.rotation.x = 0.26 - bow * 0.22;
        if (U.incenseWisps) {
          for (i = 0; i < U.incenseWisps.length; i++) {
            var wp = U.incenseWisps[i];
            wp.phase = (wp.phase + dt * 0.55) % 1;
            wp.mesh.position.set(Math.sin(A.t * 3 + wp.phase * 5) * 0.018, 0.34 + wp.phase * 0.18, Math.cos(A.t * 2.4 + wp.phase * 4) * 0.012);
            var wsc = 0.7 + wp.phase * 0.9;
            wp.mesh.scale.set(wsc, wsc, wsc);
            if (wp.mesh.material) wp.mesh.material.opacity = (1 - wp.phase) * 0.44;
          }
        }
      }
    }

    if (U.book.visible) {
      var cyc = (A.t % 4) / 4;
      U.page.rotation.z = cyc > 0.85 ? Math.PI * (cyc - 0.85) / 0.15 : 0;
    }

    // 二次物理延遲（長馬尾／雙馬尾彈簧阻尼慣性，響應跑跳上下起伏與轉彎角速度）
    var curYaw = (g.rotation ? g.rotation.y : 0) + (g.parent && g.parent.rotation ? g.parent.rotation.y : 0);
    var safeDt = Math.max(0.004, Math.min(0.05, dt || 0.016));
    var yawVel = 0;
    if (A.prevYaw != null) {
      yawVel = Math.max(-6, Math.min(6, avWrapAngle(curYaw - A.prevYaw) / safeDt));
    }
    A.prevYaw = curYaw;
    var bodyVelY = 0;
    if (A.prevBodyY != null) {
      bodyVelY = Math.max(-4, Math.min(4, (U.body.position.y - A.prevBodyY) / safeDt));
    }
    A.prevBodyY = U.body.position.y;

    if (U.pony) {
      if (!A.ponyX) A.ponyX = { x: 0.36, v: 0 };
      if (!A.ponyZ) A.ponyZ = { x: 0, v: 0 };
      var tPonyX = 0.36
        + (walk ? (Math.sin(A.ph) * 0.16 + (act === 'run' ? 0.20 : 0.06)) : Math.sin(A.t * 1.4) * 0.018 * freeK)
        + (isBikeMove ? 0.28 + Math.sin(A.bikePh * 2) * 0.05 : 0)
        - bodyVelY * 0.28;
      var tPonyZ = Math.max(-0.52, Math.min(0.52, -yawVel * 0.14 + (walk ? Math.cos(A.ph) * 0.06 : 0)));
      U.pony.rotation.x = avSpringStep(A.ponyX, tPonyX, 54, 7.2, safeDt);
      U.pony.rotation.z = avSpringStep(A.ponyZ, tPonyZ, 48, 6.6, safeDt);
    }
    if (U.twins) {
      if (!A.twin0Z) A.twin0Z = { x: -0.22, v: 0 };
      if (!A.twin1Z) A.twin1Z = { x: 0.22, v: 0 };
      if (!A.twin0X) A.twin0X = { x: 0, v: 0 };
      if (!A.twin1X) A.twin1X = { x: 0, v: 0 };
      for (i = 0; i < U.twins.length; i++) {
        var tsd = i === 0 ? -1 : 1;
        var stZ = i === 0 ? A.twin0Z : A.twin1Z;
        var stX = i === 0 ? A.twin0X : A.twin1X;
        var tTwZ = tsd * (0.22 + (walk ? Math.sin(A.ph + i * 0.6) * 0.13 : Math.sin(A.t * 1.3 + i) * 0.015 * freeK) + (isBikeMove ? 0.10 : 0))
          - Math.max(-0.38, Math.min(0.38, yawVel * 0.12));
        var tTwX = (act === 'run' ? 0.22 : (walk ? 0.08 : 0)) + (isBikeMove ? 0.26 : 0) - bodyVelY * 0.24;
        U.twins[i].rotation.z = avSpringStep(stZ, tTwZ, 52, 6.8, safeDt);
        U.twins[i].rotation.x = avSpringStep(stX, tTwX, 56, 7.2, safeDt);
      }
    }
    if (U.acc && U.acc.ballet) {
      var bl = U.acc.ballet, bt = A.t || 0;
      if (bl.tutu) {
        bl.tutu.position.y = 0.025 + Math.sin(bt * 4.2) * 0.008 + (walk ? Math.abs(Math.sin(A.ph)) * 0.014 : 0);
        bl.tutu.rotation.z = Math.sin(bt * 3.1) * 0.045 + (walk ? Math.sin(A.ph) * 0.065 : 0);
        bl.tutu.rotation.x = Math.cos(bt * 2.5) * 0.03;
      }
      if (bl.tiara) bl.tiara.rotation.z = Math.sin(bt * 2.4) * 0.03;
      if (bl.puffs) {
        for (i = 0; i < bl.puffs.length; i++) {
          bl.puffs[i].g.rotation.z = bl.puffs[i].sd * Math.sin(bt * 4.6 + i) * 0.08;
        }
      }
      if (bl.gems) {
        for (i = 0; i < bl.gems.length; i++) {
          var bg = bl.gems[i];
          var bsc = 0.72 + 0.58 * Math.abs(Math.sin(bt * 5.4 + bg.ph));
          bg.m.scale.setScalar(bsc);
          bg.m.rotation.y = bt * 2.6 + bg.ph;
        }
      }
      if (bl.sparkles) {
        for (i = 0; i < bl.sparkles.length; i++) {
          var spk = bl.sparkles[i];
          var ang = spk.a + bt * spk.spd;
          spk.m.position.set(Math.cos(ang) * spk.r, spk.y + Math.sin(bt * 3.2 + spk.ph) * 0.055, Math.sin(ang) * spk.r);
          var ssc = 0.55 + 0.75 * Math.abs(Math.sin(bt * 6.0 + spk.ph));
          spk.m.scale.setScalar(ssc);
          spk.m.rotation.y = bt * 3.4 + spk.ph;
          spk.m.rotation.x = bt * 2.2 + spk.ph;
        }
      }
    }
    if (U.eyes) {
      if (A.bl == null) A.bl = 2.2;
      if (A.blPhase == null) A.blPhase = 0;
      var b = 1;
      if (A.blPhase > 0) {
        A.blPhase += safeDt / 0.14;
        if (A.blPhase >= 1) {
          A.blPhase = 0;
          if (A.blDouble) { A.blDouble = false; A.bl = 0.13; }
          else A.bl = 2.1 + Math.random() * 3.2;
        } else {
          var bc = 0.5 - 0.5 * Math.cos(A.blPhase * Math.PI * 2);
          b = 1 - 0.88 * bc;
        }
      } else {
        A.bl -= safeDt;
        if (A.bl <= 0) {
          A.blPhase = 0.001;
          A.blDouble = Math.random() < 0.22;
        }
      }
      var eyeBaseY = sl > 0.5 ? 0.08 : (st > 0.5 ? 0.7 : 1.25);
      for (i = 0; i < U.eyes.length; i++) U.eyes[i].scale.y = eyeBaseY * b;
    }
  }

  function label(text, opts) {
    need(); opts = opts || {};
    var c = document.createElement('canvas'), x = c.getContext('2d'), fs = 44;
    x.font = '600 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    var w = Math.ceil(x.measureText(text).width) + 40; c.width = w; c.height = 70;
    x.font = '600 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    x.fillStyle = opts.bg || 'rgba(30,26,22,.72)';
    var r = 30; x.beginPath(); x.moveTo(r, 4); x.lineTo(w - r, 4); x.arc(w - r, 35, 31, -Math.PI / 2, Math.PI / 2); x.lineTo(r, 66); x.arc(r, 35, 31, Math.PI / 2, -Math.PI / 2); x.fill();
    x.fillStyle = opts.fg || '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, 37);
    var tex = new T.CanvasTexture(c); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    var hgt = opts.h || 0.26; sp.scale.set(hgt * w / 70, hgt, 1); sp.renderOrder = 10;
    return sp;
  }

  function speechBubble(text, opts) {
    need(); opts = opts || {};
    var raw = String(text || '');
    var maxChars = opts.maxLineChars || 13;
    var lines = [];
    if (raw.length <= maxChars) {
      lines.push(raw);
    } else {
      var splitAt = -1;
      for (var bi = Math.min(raw.length - 2, maxChars + 2); bi >= Math.max(4, maxChars - 5); bi--) {
        if ('？?！!，,。；;'.indexOf(raw.charAt(bi)) >= 0) { splitAt = bi + 1; break; }
      }
      if (splitAt > 0 && splitAt < raw.length) {
        lines.push(raw.slice(0, splitAt));
        lines.push(raw.slice(splitAt));
      } else {
        var mid = Math.ceil(raw.length / 2);
        lines.push(raw.slice(0, mid));
        lines.push(raw.slice(mid));
      }
    }
    var c = document.createElement('canvas'), x = c.getContext('2d');
    var fs = 38, lineH = 50, padX = 34, padY = 22, tailH = 18;
    x.font = '700 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    var maxW = 0;
    lines.forEach(function (ln) { maxW = Math.max(maxW, Math.ceil(x.measureText(ln).width)); });
    var boxW = Math.max(120, maxW + padX * 2);
    var boxH = lines.length * lineH + padY * 2;
    var w = boxW + 16, h = boxH + tailH + 16;
    c.width = w; c.height = h;
    x.font = '700 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    var bx = 8, by = 8, r = Math.min(28, boxH / 2);
    x.fillStyle = opts.bg || 'rgba(255,255,255,.97)';
    x.strokeStyle = opts.border || 'rgba(43,38,32,.26)';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(bx + r, by);
    x.lineTo(bx + boxW - r, by);
    x.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
    x.lineTo(bx + boxW, by + boxH - r);
    x.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
    x.lineTo(w / 2 + 14, by + boxH);
    x.lineTo(w / 2, by + boxH + tailH);
    x.lineTo(w / 2 - 14, by + boxH);
    x.lineTo(bx + r, by + boxH);
    x.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
    x.lineTo(bx, by + r);
    x.quadraticCurveTo(bx, by, bx + r, by);
    x.closePath();
    x.fill();
    x.stroke();
    x.fillStyle = opts.fg || '#2b2620';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    lines.forEach(function (ln, idx) {
      x.fillText(ln, w / 2, by + padY + lineH * (idx + 0.5));
    });
    var tex = new T.CanvasTexture(c); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    var hgt = opts.h || (lines.length > 1 ? 0.62 : 0.42);
    sp.scale.set(hgt * w / h, hgt, 1);
    sp.renderOrder = 12;
    sp.userData = { text: raw };
    return sp;
  }

  function goldTitle(text, opts) {
    need(); opts = opts || {};
    var labelTxt = '✦ ' + String(text || '').trim() + ' ✦';
    var c = document.createElement('canvas'), x = c.getContext('2d'), fs = 40;
    x.font = '800 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    var tw = Math.ceil(x.measureText(labelTxt).width);
    var padX = 48, padY = 24, pillH = 64, w = tw + padX * 2, h = pillH + padY * 2;
    c.width = w; c.height = h;
    x.font = '800 ' + fs + 'px -apple-system,"PingFang TC","Noto Sans TC",sans-serif';
    var rx = padY, ry = padY, rw = w - padY * 2, r = pillH / 2;
    x.save();
    x.shadowColor = 'rgba(255, 215, 64, 0.98)';
    x.shadowBlur = 22;
    var grad = x.createLinearGradient(rx, ry, rx, ry + pillH);
    grad.addColorStop(0, '#fff7c2');
    grad.addColorStop(0.45, '#ffd447');
    grad.addColorStop(1, '#d88c12');
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(rx + r, ry);
    x.lineTo(rx + rw - r, ry);
    x.arc(rx + rw - r, ry + r, r, -Math.PI / 2, Math.PI / 2);
    x.lineTo(rx + r, ry + pillH);
    x.arc(rx + r, ry + r, r, Math.PI / 2, -Math.PI / 2);
    x.closePath();
    x.fill();
    x.lineWidth = 3.5;
    x.strokeStyle = '#fff9d6';
    x.stroke();
    x.restore();
    x.save();
    x.shadowColor = 'rgba(255, 245, 190, 0.85)';
    x.shadowBlur = 8;
    x.fillStyle = '#3d2200';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(labelTxt, w / 2, ry + pillH / 2 + 1);
    x.restore();
    var tex = new T.CanvasTexture(c); if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    var sp = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    var hgt = opts.h || 0.34; sp.scale.set(hgt * w / h, hgt, 1); sp.renderOrder = 11;
    sp.userData = { isGoldTitle: true, titleText: String(text || '').trim() };
    return sp;
  }

  function preview(container, look) {
    return root.Pet3D.loadThree().then(function () {
      need();
      var ren = new T.WebGLRenderer({ antialias: true, alpha: true });
      ren.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      ren.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
      container.appendChild(ren.domElement);
      var scene = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 20);
      cam.position.set(0, 1.05, 3.6); cam.lookAt(0, 0.82, 0);
      var renderCtx = null;
      if (I && I.initSceneRendering) {
        renderCtx = I.initSceneRendering(ren, scene, { preset: 'preview', envMode: 'preview' });
      } else {
        scene.add(new T.HemisphereLight(0xffffff, 0xd9c2a0, 1.2));
        var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(2, 4, 3); scene.add(dl);
      }
      var useShadowFloor = typeof T.ShadowMaterial === 'function' && (!I.getQuality || I.getQuality() !== 'toon');
      var floorMat = useShadowFloor ? new T.ShadowMaterial({ opacity: 0.22 }) : new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 });
      var floor = new T.Mesh(new T.CircleGeometry(useShadowFloor ? 1.4 : 0.75, 32), floorMat);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      var av = build(look), A = newAnim(), yaw = 0.5, zoomScale = 1, drag = null, pts = {}, pinch = null, raf = 0, last = 0, alive = true, waveT = 0;
      if (I && I.enableShadows) I.enableShadows(av, { cast: true, receive: true });
      scene.add(av);
      function updCam() { cam.position.set(0, 0.82 + 0.23 * zoomScale, 3.6 * zoomScale); cam.lookAt(0, 0.82, 0); }
      function setZoom(z) { zoomScale = Math.max(0.5, Math.min(1.8, z)); updCam(); }
      function pd() { var k = Object.keys(pts); if (k.length < 2) return 0; var p = pts[k[0]], q = pts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
      function size() { var w = container.clientWidth || 200, h = container.clientHeight || 220; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      size(); updCam();
      ren.domElement.addEventListener('pointerdown', function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (Object.keys(pts).length >= 2) { pinch = { d: pd(), z: zoomScale }; drag = null; return; }
        drag = { id: e.pointerId, x: e.clientX, y: yaw, moved: false };
      });
      ren.domElement.addEventListener('pointermove', function (e) {
        if (pts[e.pointerId]) { pts[e.pointerId].x = e.clientX; pts[e.pointerId].y = e.clientY; }
        if (pinch) { var d = pd(); if (d > 10) setZoom(pinch.z * pinch.d / d); return; }
        if (drag && e.pointerId === drag.id) { var dx = e.clientX - drag.x; if (Math.abs(dx) > 4) drag.moved = true; yaw = drag.y + dx * 0.012; }
      });
      function up(e) {
        if (e) delete pts[e.pointerId];
        if (pinch && Object.keys(pts).length < 2) pinch = null;
        if (drag && (!e || e.pointerId === drag.id)) { if (!drag.moved) waveT = 1.6; drag = null; }
      }
      root.addEventListener('pointerup', up);
      root.addEventListener('pointercancel', up);
      ren.domElement.addEventListener('wheel', function (e) { setZoom(zoomScale * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); }, { passive: false });
      var zbar = null;
      if (typeof document !== 'undefined' && document.createElement) {
        zbar = document.createElement('div'); zbar.style.cssText = 'position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:4px;z-index:2';
        [['＋', 0.85], ['－', 1.18]].forEach(function (it) {
          var b = document.createElement('button'); b.textContent = it[0];
          b.style.cssText = 'width:28px;height:28px;border:0;border-radius:9px;background:rgba(43,38,32,.48);color:#fff;font-size:15px;font-weight:700;cursor:pointer;padding:0;line-height:28px';
          b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          b.addEventListener('click', function (e) { e.stopPropagation(); setZoom(zoomScale * it[1]); });
          zbar.appendChild(b);
        });
        container.appendChild(zbar);
      }
      function frame(ts) {
        if (!alive) return;
        if (!container.isConnected) { api.dispose(); return; }
        var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
        if (!drag) yaw += dt * 0.35;
        if (waveT > 0) waveT -= dt;
        av.rotation.y = yaw; animate(av, A, dt, waveT > 0 ? 'wave' : 'idle');
        ren.render(scene, cam); raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      var api = {
        setZoom: setZoom,
        update: function (lk) { scene.remove(av); av = build(lk); if (I && I.enableShadows) I.enableShadows(av, { cast: true, receive: true }); av.rotation.y = yaw; scene.add(av); waveT = 1.2; },
        dispose: function () { alive = false; cancelAnimationFrame(raf); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (zbar && zbar.parentNode) zbar.parentNode.removeChild(zbar); if (renderCtx && typeof renderCtx.dispose === 'function') renderCtx.dispose(); ren.dispose(); if (ren.forceContextLoss) ren.forceContextLoss(); if (ren.domElement.parentNode) ren.domElement.parentNode.removeChild(ren.domElement); }
      };
      return api;
    });
  }

  function previewPet(container, breedId) {
    return root.Pet3D.loadThree().then(function () {
      need();
      var ren = new T.WebGLRenderer({ antialias: true, alpha: true });
      ren.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
      ren.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y';
      container.appendChild(ren.domElement);
      var scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.05, 40);
      var renderCtx = null;
      if (I && I.initSceneRendering) {
        renderCtx = I.initSceneRendering(ren, scene, { preset: 'preview', envMode: 'preview' });
      } else {
        scene.add(new T.HemisphereLight(0xffffff, 0xd9c2a0, 1.2));
        var dl = new T.DirectionalLight(0xffffff, 1.3); dl.position.set(2, 4, 3); scene.add(dl);
      }
      var useShadowFloor = typeof T.ShadowMaterial === 'function' && (!I.getQuality || I.getQuality() !== 'toon');
      var floorMat = useShadowFloor ? new T.ShadowMaterial({ opacity: 0.22 }) : new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.12 });
      var floor = new T.Mesh(new T.CircleGeometry(useShadowFloor ? 1.8 : 1, 32), floorMat);
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
      var pet, ps, yaw = 0.7, zoomScale = 1, baseD = 2, baseCt = { y: 0.4 }, drag = null, pts = {}, pinch = null, raf = 0, last = 0, alive = true;
      var anim = root.PetPlay && root.PetPlay._animatePet;
      function updCam() { cam.position.set(0, baseCt.y + baseD * 0.28 * zoomScale, baseD * zoomScale); cam.lookAt(0, baseCt.y * 0.9, 0); }
      function setZoom(z) { zoomScale = Math.max(0.5, Math.min(1.8, z)); updCam(); }
      function pd() { var k = Object.keys(pts); if (k.length < 2) return 0; var p = pts[k[0]], q = pts[k[1]]; return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)); }
      function make(id) {
        if (pet) scene.remove(pet);
        pet = I.buildPet({ breedId: id, bcs: 5, muscle: 0, wear: '', items: { harness: false, clothes: {} }, equip: {} }, 1);
        if (I && I.enableShadows) I.enableShadows(pet, { cast: true, receive: true });
        ps = { t: 0, phase: 0, leg: [0, 0, 0, 0], lean: 0, blink: 2 };
        scene.add(pet); pet.rotation.y = yaw; pet.updateMatrixWorld(true);
        var bx = new T.Box3().setFromObject(pet), sz = new T.Vector3(), ct = new T.Vector3(); bx.getSize(sz); bx.getCenter(ct);
        var r = Math.max(sz.x, sz.y, sz.z) * 0.62 + 0.05;
        baseD = r / Math.tan(15 * Math.PI / 180); baseCt = { y: ct.y };
        floor.scale.setScalar(Math.max(sz.x, sz.z) * 0.6);
        updCam();
      }
      make(breedId);
      function size() { var w = container.clientWidth || 200, h = container.clientHeight || 200; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
      size();
      ren.domElement.addEventListener('pointerdown', function (e) {
        pts[e.pointerId] = { x: e.clientX, y: e.clientY };
        if (Object.keys(pts).length >= 2) { pinch = { d: pd(), z: zoomScale }; drag = null; return; }
        drag = { id: e.pointerId, x: e.clientX, y: yaw };
      });
      ren.domElement.addEventListener('pointermove', function (e) {
        if (pts[e.pointerId]) { pts[e.pointerId].x = e.clientX; pts[e.pointerId].y = e.clientY; }
        if (pinch) { var d = pd(); if (d > 10) setZoom(pinch.z * pinch.d / d); return; }
        if (drag && e.pointerId === drag.id) yaw = drag.y + (e.clientX - drag.x) * 0.012;
      });
      function up(e) { if (e) delete pts[e.pointerId]; if (pinch && Object.keys(pts).length < 2) pinch = null; if (drag && (!e || e.pointerId === drag.id)) drag = null; }
      root.addEventListener('pointerup', up);
      root.addEventListener('pointercancel', up);
      ren.domElement.addEventListener('wheel', function (e) { setZoom(zoomScale * (e.deltaY > 0 ? 1.08 : 0.93)); e.preventDefault(); }, { passive: false });
      var zbar = null;
      if (typeof document !== 'undefined' && document.createElement) {
        zbar = document.createElement('div'); zbar.style.cssText = 'position:absolute;right:8px;top:8px;display:flex;flex-direction:column;gap:4px;z-index:2';
        [['＋', 0.85], ['－', 1.18]].forEach(function (it) {
          var b = document.createElement('button'); b.textContent = it[0];
          b.style.cssText = 'width:28px;height:28px;border:0;border-radius:9px;background:rgba(43,38,32,.48);color:#fff;font-size:15px;font-weight:700;cursor:pointer;padding:0;line-height:28px';
          b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
          b.addEventListener('click', function (e) { e.stopPropagation(); setZoom(zoomScale * it[1]); });
          zbar.appendChild(b);
        });
        container.appendChild(zbar);
      }
      function frame(ts) {
        if (!alive) return;
        if (!container.isConnected) { api.dispose(); return; }
        var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts;
        if (!drag) yaw += dt * 0.4;
        pet.rotation.y = yaw; if (anim) anim(pet, ps, dt, 'idle');
        ren.render(scene, cam); raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      var api = {
        setZoom: setZoom,
        update: function (id) { make(id); },
        dispose: function () { alive = false; cancelAnimationFrame(raf); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (zbar && zbar.parentNode) zbar.parentNode.removeChild(zbar); if (renderCtx && typeof renderCtx.dispose === 'function') renderCtx.dispose(); ren.dispose(); if (ren.forceContextLoss) ren.forceContextLoss(); if (ren.domElement.parentNode) ren.domElement.parentNode.removeChild(ren.domElement); }
      };
      return api;
    });
  }

  function stroller(kind) {
    need();
    if (kind && kind !== 'stroller' && I.container) return I.container(kind);
    var M = I.mesh, g = new T.Group();
    var frame = P('metal', '#3a3f4a'), fab = P('fabric', '#e8833a');
    g.add(M(new T.BoxGeometry(0.9, 0.42, 1.25), fab, 0, 0.62, 0, 1, 1, 1, 0.03));
    g.add(M(new T.BoxGeometry(0.8, 0.06, 1.15), P('fabric', '#fff3e0'), 0, 0.84, 0));
    var hood = new T.Mesh(new T.SphereGeometry(0.5, 16, 8, 0, Math.PI, 0, Math.PI / 2), P('fabric', '#c96a2a', { side: T.DoubleSide }));
    hood.scale.set(0.95, 0.8, 0.85); hood.position.set(0, 0.83, -0.42); hood.rotation.y = Math.PI / 2; hood.rotation.z = 0; g.add(hood);
    hood.rotation.set(0, 0, 0); hood.rotation.y = Math.PI; hood.position.z = -0.45;
    [[-0.42, 0.5], [0.42, 0.5], [-0.42, -0.5], [0.42, -0.5]].forEach(function (w) {
      var wh = M(new T.TorusGeometry(0.15, 0.05, 8, 18), P('keratin', '#22252b'), w[0] * 1.05, 0.18, w[1]); wh.rotation.y = Math.PI / 2; g.add(wh);
      g.add(M(new T.CylinderGeometry(0.02, 0.02, 0.36, 6), frame, w[0], 0.36, w[1]));
    });
    var hd = M(new T.CylinderGeometry(0.025, 0.025, 0.9, 8), frame, 0, 1.15, -0.85); hd.rotation.z = Math.PI / 2; g.add(hd);
    [-1, 1].forEach(function (sd) { var b = M(new T.CylinderGeometry(0.022, 0.022, 0.65, 8), frame, sd * 0.42, 0.95, -0.72); b.rotation.x = -0.6; g.add(b); });
    g.userData = { seatY: 0.84, handleZ: -0.85 };
    return g;
  }

  root.PetAvatar = { build: build, buildHospitalNpc: buildHospitalNpc, stroller: stroller, animate: animate, newAnim: newAnim, label: label, speechBubble: speechBubble, goldTitle: goldTitle, preview: preview, previewPet: previewPet };
})(typeof window !== 'undefined' ? window : globalThis);
