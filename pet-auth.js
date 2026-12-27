/* pet-auth.js  Firebase 帳號登入（Google / Email）與寵物系統驗證閘門 */
(function (root) {
  'use strict';

  var currentUser = null;
  var authReady = false;
  var readyResolvers = [];
  var listeners = [];
  var modalEl = null;
  var pendingOnSuccess = null;
  var pendingOnCancel = null;

  function auth() {
    if (root.firebaseAuth) return root.firebaseAuth;
    if (root.firebase && typeof root.firebase.auth === 'function') {
      try {
        root.firebaseAuth = root.firebase.auth();
        return root.firebaseAuth;
      } catch (e) {}
    }
    return null;
  }

  function available() { return !!auth(); }
  function user() { return currentUser; }
  function uid() { return currentUser && !currentUser.isAnonymous ? (currentUser.uid || '') : ''; }
  function email() { return currentUser ? (currentUser.email || '') : ''; }
  function displayName() { return currentUser ? (currentUser.displayName || '') : ''; }
  function provider() {
    if (!currentUser) return '';
    var list = currentUser.providerData;
    if (Array.isArray(list) && list.length) {
      for (var i = 0; i < list.length; i++) {
        var pid = list[i] && list[i].providerId;
        if (pid === 'google.com') return 'google.com';
      }
      if (list[0] && list[0].providerId) return String(list[0].providerId);
    }
    return '';
  }
  function isSignedIn() { return !!(currentUser && !currentUser.isAnonymous); }
  function isReady() { return authReady; }
  var GUEST_KEY = 'pet_auth_guest_mode';
  var LAST_UID_KEY = 'pet_auth_last_uid';
  function getLastUid() {
    try { return String(localStorage.getItem(LAST_UID_KEY) || ''); } catch (e) { return ''; }
  }
  function setLastUid(u) {
    try {
      if (u) localStorage.setItem(LAST_UID_KEY, String(u));
      else localStorage.removeItem(LAST_UID_KEY);
    } catch (e) {}
  }
  function isGuest() {
    if (isSignedIn()) return false;
    try { return sessionStorage.getItem(GUEST_KEY) === '1'; } catch (e) { return false; }
  }
  function expectedUid() {
    var live = uid();
    if (live) return live;
    if (!authReady && !isGuest()) return getLastUid();
    return '';
  }
  function setGuest(on) {
    try {
      if (on) sessionStorage.setItem(GUEST_KEY, '1');
      else sessionStorage.removeItem(GUEST_KEY);
    } catch (e) {}
  }

  function isStandalonePWA() {
    try {
      return !!(window.navigator && window.navigator.standalone === true) ||
        !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) { return false; }
  }

  function isIOS() {
    try {
      var ua = navigator.userAgent || '';
      return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    } catch (e) { return false; }
  }

  function emitChange(u) {
    try {
      root.dispatchEvent(new CustomEvent('petauth:change', { detail: { user: u, uid: uid() } }));
    } catch (e) {}
    listeners.forEach(function (fn) {
      try { fn(u); } catch (e) { console.warn('[PetAuth] listener error:', e); }
    });
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (x) { return x !== fn; });
    };
  }

  function waitReady(timeoutMs) {
    if (authReady || !available()) return Promise.resolve(currentUser);
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve(currentUser);
      }
      readyResolvers.push(finish);
      setTimeout(finish, timeoutMs || 2000);
    });
  }

  function errMsg(e) {
    var code = (e && e.code) || '';
    if (code === 'auth/popup-closed-by-user') return '你關閉了登入視窗，請再試一次。';
    if (code === 'auth/cancelled-popup-request') return '登入視窗已取消，請再試一次。';
    if (code === 'auth/popup-blocked') return '瀏覽器擋住了 Google 登入視窗，請在瀏覽器設定「允許彈出式視窗」後再試一次，或改用下方 Email／密碼登入。';
    if (code === 'auth/unauthorized-domain') return '此網域尚未加入 Firebase 授權網域。';
    if (code === 'auth/invalid-email') return 'Email 格式不正確。';
    if (code === 'auth/user-not-found' || code === 'auth/wrong-password' || code === 'auth/invalid-credential') return 'Email 或密碼錯誤。';
    if (code === 'auth/email-already-in-use') return '這個 Email 已經註冊過了，請直接點「登入」。';
    if (code === 'auth/weak-password') return '密碼至少需要 6 個字元。';
    if (code === 'auth/missing-password') return '請輸入密碼。';
    if (code === 'auth/operation-not-allowed') return '尚未在 Firebase 後台開啟「電子郵件／密碼」登入方式，請先到 Firebase Console → Authentication → 登入方式開啟。';
    if (code === 'auth/network-request-failed') return '網路連線失敗，請檢查網路後重試。';
    if (code === 'auth/too-many-requests') return '嘗試次數過多，請稍後再試。';
    return (e && e.message) ? String(e.message) : '登入失敗，請稍後再試。';
  }

  function finishSignIn(cred) {
    var u = (cred && cred.user) || (auth() && auth().currentUser) || null;
    if (!u || u.isAnonymous) return cred;
    var prevUid = expectedUid();
    currentUser = u;
    authReady = true;
    setGuest(false);
    setLastUid(u.uid || '');
    var okCb = pendingOnSuccess;
    if (modalEl) closeModal(false);
    if (prevUid !== expectedUid()) emitChange(currentUser);
    if (okCb) {
      try { okCb(currentUser); } catch (e) {}
    }
    return cred;
  }

  function signInWithGoogle() {
    var a = auth();
    if (!a || !root.firebase || !root.firebase.auth) {
      return Promise.reject(new Error('Firebase Auth 未載入'));
    }
    var provider = new root.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    // GitHub Pages 與 firebaseapp.com 跨網域下 signInWithRedirect 會被瀏覽器隱私隔離擋掉導致無限跳轉，
    // 統一在點擊事件內直接呼叫 signInWithPopup（支援桌面、手機瀏覽器與 iOS 16.4+ PWA）
    return a.signInWithPopup(provider).then(finishSignIn);
  }

  function signInWithEmail(em, pw) {
    var a = auth();
    if (!a) return Promise.reject(new Error('Firebase Auth 未載入'));
    return a.signInWithEmailAndPassword(String(em || '').trim(), String(pw || '')).then(finishSignIn);
  }

  function signUpWithEmail(em, pw) {
    var a = auth();
    if (!a) return Promise.reject(new Error('Firebase Auth 未載入'));
    return a.createUserWithEmailAndPassword(String(em || '').trim(), String(pw || '')).then(finishSignIn);
  }

  function resetPassword(em) {
    var a = auth();
    if (!a) return Promise.reject(new Error('Firebase Auth 未載入'));
    return a.sendPasswordResetEmail(String(em || '').trim());
  }

  function signOut() {
    var a = auth();
    setLastUid('');
    if (!a) return Promise.resolve();
    return a.signOut();
  }

  function injectCss() {
    if (document.getElementById('petAuthStyle')) return;
    var s = document.createElement('style');
    s.id = 'petAuthStyle';
    s.textContent = [
      '#petAuthModal{position:fixed;inset:0;z-index:100220;background:rgba(20,16,12,.62);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:18px;font-family:-apple-system,BlinkMacSystemFont,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif}',
      '#petAuthModal *{box-sizing:border-box}',
      '#petAuthModal .card{width:min(410px,100%);max-height:92dvh;overflow:auto;background:#fbf7f1;color:#2b2620;border-radius:22px;padding:24px 20px 20px;box-shadow:0 24px 60px rgba(0,0,0,.38);display:flex;flex-direction:column;gap:12px}',
      '#petAuthModal .paw{width:56px;height:56px;margin:0 auto;border-radius:18px;background:linear-gradient(135deg,#f6a65a,#e8833a);color:#fff;display:flex;align-items:center;justify-content:center;font-size:28px}',
      '#petAuthModal h3{margin:2px 0 0;text-align:center;font-size:20px;font-weight:800}',
      '#petAuthModal .sub{margin:0;text-align:center;font-size:13px;color:#6f655a;line-height:1.55}',
      '#petAuthModal .safe-note{background:#eef8f2;border:1px solid #ccebd8;color:#1f6f46;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.5}',
      '#petAuthModal .gbtn{width:100%;border:0;border-radius:14px;padding:13px 16px;font-size:15px;font-weight:700;cursor:pointer;background:#2563eb;color:#fff;display:flex;align-items:center;justify-content:center;gap:8px;font-family:inherit}',
      '#petAuthModal .gbtn:hover{background:#1d4ed8}',
      '#petAuthModal .gbtn:disabled{opacity:.6;cursor:default}',
      '#petAuthModal .ebtn{width:100%;border:1px solid #e2d8ca;border-radius:12px;padding:10px 14px;font-size:14px;font-weight:600;cursor:pointer;background:#fff;color:#2b2620;font-family:inherit}',
      '#petAuthModal .ebtn.pri{background:#e8833a;border-color:#e8833a;color:#fff}',
      '#petAuthModal .ebtn:disabled{opacity:.6;cursor:default}',
      '#petAuthModal .em-box{display:none;flex-direction:column;gap:8px;padding-top:4px;border-top:1px solid #ece4d8}',
      '#petAuthModal .em-box.open{display:flex}',
      '#petAuthModal input{width:100%;font-size:16px;padding:11px 12px;border:1px solid #e2d8ca;border-radius:12px;background:#fff;color:#2b2620;outline:none;font-family:inherit}',
      '#petAuthModal input:focus{border-color:#e8833a;box-shadow:0 0 0 3px rgba(232,131,58,.15)}',
      '#petAuthModal .row{display:flex;gap:8px}',
      '#petAuthModal .row button{flex:1}',
      '#petAuthModal .err{color:#c0392b;font-size:13px;line-height:1.45;min-height:18px;text-align:center}',
      '#petAuthModal .ok{color:#1f6f46;font-size:13px;line-height:1.45;text-align:center}',
      '#petAuthModal .guest-wrap{border-top:1px solid #ece4d8;padding-top:10px;display:flex;flex-direction:column;gap:4px;align-items:center}',
      '#petAuthModal .guest-btn{width:100%;border:1px dashed #d6cab8;border-radius:12px;padding:9px 14px;font-size:13.5px;font-weight:600;cursor:pointer;background:transparent;color:#6f655a;font-family:inherit}',
      '#petAuthModal .guest-btn:hover{background:#f4eee5;color:#2b2620}',
      '#petAuthModal .guest-hint{font-size:11.5px;color:#9a8e80;text-align:center;line-height:1.45}',
      '#petAuthModal .lnk{background:none;border:0;color:#8a7f72;font-size:13px;text-decoration:underline;cursor:pointer;padding:4px;font-family:inherit}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function closeModal(isCancel) {
    if (modalEl) {
      modalEl.remove();
      modalEl = null;
    }
    var cb = isCancel ? pendingOnCancel : null;
    pendingOnSuccess = null;
    pendingOnCancel = null;
    if (cb) {
      try { cb(); } catch (e) {}
    }
  }

  function openModal(opts) {
    opts = opts || {};
    closeModal(false);
    injectCss();
    pendingOnSuccess = typeof opts.onSuccess === 'function' ? opts.onSuccess : null;
    pendingOnCancel = typeof opts.onCancel === 'function' ? opts.onCancel : null;

    var el = document.createElement('div');
    el.id = 'petAuthModal';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');

    var card = document.createElement('div');
    card.className = 'card';

    var paw = document.createElement('div');
    paw.className = 'paw';
    paw.textContent = '🐾';

    var title = document.createElement('h3');
    title.textContent = '登入我的寵物帳號';

    var sub = document.createElement('p');
    sub.className = 'sub';
    sub.textContent = '登入後即可自動雲端同步、保護個人私訊與飼主資料（歷屆考題仍可免登入使用）。';

    var safe = document.createElement('div');
    safe.className = 'safe-note';
    safe.textContent = '你原本在瀏覽器裡的寵物、金幣與好友資料會自動保留並綁定到你的帳號，完全不會不見！';

    var errEl = document.createElement('div');
    errEl.className = 'err';

    var gBtn = document.createElement('button');
    gBtn.type = 'button';
    gBtn.className = 'gbtn';
    gBtn.textContent = '使用 Google 帳號登入';

    var toggleEmBtn = document.createElement('button');
    toggleEmBtn.type = 'button';
    toggleEmBtn.className = 'ebtn';
    toggleEmBtn.textContent = '改用 Email / 密碼登入或註冊';

    var emBox = document.createElement('div');
    emBox.className = 'em-box';

    var emInp = document.createElement('input');
    emInp.type = 'email';
    emInp.placeholder = 'Email 信箱';
    emInp.autocomplete = 'email';

    var pwInp = document.createElement('input');
    pwInp.type = 'password';
    pwInp.placeholder = '密碼（至少 6 碼）';
    pwInp.autocomplete = 'current-password';

    var row = document.createElement('div');
    row.className = 'row';

    var loginBtn = document.createElement('button');
    loginBtn.type = 'button';
    loginBtn.className = 'ebtn pri';
    loginBtn.textContent = '登入';

    var regBtn = document.createElement('button');
    regBtn.type = 'button';
    regBtn.className = 'ebtn';
    regBtn.textContent = '註冊新帳號';

    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'lnk';
    resetBtn.textContent = '忘記密碼？寄送重設信';

    row.appendChild(loginBtn);
    row.appendChild(regBtn);
    emBox.appendChild(emInp);
    emBox.appendChild(pwInp);
    emBox.appendChild(row);
    emBox.appendChild(resetBtn);

    var guestWrap = null;
    if (opts.allowGuest) {
      guestWrap = document.createElement('div');
      guestWrap.className = 'guest-wrap';
      var guestBtn = document.createElement('button');
      guestBtn.type = 'button';
      guestBtn.className = 'guest-btn';
      guestBtn.textContent = '保持未登入狀態進入';
      var guestHint = document.createElement('div');
      guestHint.className = 'guest-hint';
      guestHint.textContent = '僅存於本機瀏覽器，資料易遺失且無法即時雲端同步、使用大廳或好友私訊';
      guestBtn.onclick = function () {
        setGuest(true);
        var okCb = pendingOnSuccess;
        closeModal(false);
        if (okCb) { try { okCb(null); } catch (e) {} }
      };
      guestWrap.appendChild(guestBtn);
      guestWrap.appendChild(guestHint);
    }

    var cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'lnk';
    cancelBtn.textContent = '先回歷屆考題';

    var gBusyTimer = null;
    var emBusyTimer = null;
    function setGoogleBusy(b) {
      if (gBusyTimer) { clearTimeout(gBusyTimer); gBusyTimer = null; }
      gBtn.disabled = !!b;
      gBtn.textContent = b ? '正在開啟 Google 登入…' : '使用 Google 帳號登入';
      if (b) {
        gBusyTimer = setTimeout(function () { setGoogleBusy(false); }, 15000);
      }
    }
    function setEmailBusy(b, activeLabel) {
      if (emBusyTimer) { clearTimeout(emBusyTimer); emBusyTimer = null; }
      loginBtn.disabled = !!b;
      regBtn.disabled = !!b;
      loginBtn.textContent = (b && activeLabel === 'login') ? '登入中…' : '登入';
      regBtn.textContent = (b && activeLabel === 'reg') ? '註冊中…' : '註冊新帳號';
      if (b) {
        emBusyTimer = setTimeout(function () { setEmailBusy(false); }, 15000);
      }
    }

    gBtn.onclick = function () {
      errEl.className = 'err';
      errEl.textContent = '';
      setGoogleBusy(true);
      signInWithGoogle().then(function () {
        setGoogleBusy(false);
      }).catch(function (e) {
        setGoogleBusy(false);
        errEl.className = 'err';
        errEl.textContent = errMsg(e);
      });
    };

    toggleEmBtn.onclick = function () {
      setEmailBusy(false);
      emBox.classList.toggle('open');
      if (emBox.classList.contains('open')) emInp.focus();
    };

    emInp.addEventListener('input', function () { if (loginBtn.disabled) setEmailBusy(false); });
    pwInp.addEventListener('input', function () { if (loginBtn.disabled) setEmailBusy(false); });
    emInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); pwInp.focus(); }
    });
    pwInp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); loginBtn.click(); }
    });

    loginBtn.onclick = function () {
      errEl.className = 'err';
      errEl.textContent = '';
      if (!emInp.value.trim() || !pwInp.value) {
        errEl.textContent = '請輸入 Email 與密碼。';
        return;
      }
      setEmailBusy(true, 'login');
      signInWithEmail(emInp.value, pwInp.value).then(function () {
        setEmailBusy(false);
      }).catch(function (e) {
        setEmailBusy(false);
        errEl.textContent = errMsg(e);
      });
    };

    regBtn.onclick = function () {
      errEl.className = 'err';
      errEl.textContent = '';
      if (!emInp.value.trim() || pwInp.value.length < 6) {
        errEl.textContent = '請輸入正確 Email，且密碼至少 6 個字元。';
        return;
      }
      setEmailBusy(true, 'reg');
      signUpWithEmail(emInp.value, pwInp.value).then(function () {
        setEmailBusy(false);
      }).catch(function (e) {
        setEmailBusy(false);
        errEl.textContent = errMsg(e);
      });
    };

    resetBtn.onclick = function () {
      errEl.className = 'err';
      errEl.textContent = '';
      if (!emInp.value.trim()) {
        errEl.textContent = '請先在上方輸入你的 Email，再點重設密碼。';
        emInp.focus();
        return;
      }
      setEmailBusy(true);
      resetPassword(emInp.value).then(function () {
        setEmailBusy(false);
        errEl.className = 'ok';
        errEl.textContent = '已寄出重設密碼信到 ' + emInp.value.trim() + '，請到信箱查看。';
      }).catch(function (e) {
        setEmailBusy(false);
        errEl.textContent = errMsg(e);
      });
    };

    cancelBtn.onclick = function () { closeModal(true); };

    el.addEventListener('click', function (e) {
      if (e.target === el) closeModal(true);
    });
    ['keydown', 'keyup', 'keypress'].forEach(function (t) {
      el.addEventListener(t, function (e) { e.stopPropagation(); });
    });

    card.appendChild(paw);
    card.appendChild(title);
    card.appendChild(sub);
    card.appendChild(safe);
    card.appendChild(gBtn);
    card.appendChild(toggleEmBtn);
    card.appendChild(emBox);
    card.appendChild(errEl);
    if (guestWrap) card.appendChild(guestWrap);
    card.appendChild(cancelBtn);
    el.appendChild(card);

    document.body.appendChild(el);
    modalEl = el;
  }

  function requireAuth(onAuthed, opts) {
    opts = opts || {};
    if (!available()) {
      if (onAuthed) onAuthed(null);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      if (root.PetUI && root.PetUI.toast) root.PetUI.toast('目前離線，先以本機模式開啟');
      if (onAuthed) onAuthed(null);
      return;
    }
    if (isSignedIn()) {
      if (onAuthed) onAuthed(currentUser);
      return;
    }
    if (opts.allowGuest && isGuest()) {
      if (onAuthed) onAuthed(null);
      return;
    }
    waitReady(1500).then(function () {
      if (isSignedIn()) {
        if (onAuthed) onAuthed(currentUser);
      } else if (opts.allowGuest && isGuest()) {
        if (onAuthed) onAuthed(null);
      } else {
        openModal({ onSuccess: onAuthed, onCancel: opts.onCancel, allowGuest: !!opts.allowGuest });
      }
    });
  }

  function boot() {
    var a = auth();
    if (!a) {
      authReady = true;
      return;
    }
    if (typeof a.getRedirectResult === 'function') {
      a.getRedirectResult().catch(function (e) {
        console.warn('[PetAuth] redirect result:', e && e.code);
      });
    }
    a.onAuthStateChanged(function (u) {
      var prevEffective = expectedUid();
      currentUser = u || null;
      authReady = true;
      if (isSignedIn()) {
        setLastUid(currentUser.uid || '');
      } else {
        setLastUid('');
      }
      while (readyResolvers.length) {
        var r = readyResolvers.shift();
        try { r(); } catch (e) {}
      }
      if (isSignedIn()) {
        setGuest(false);
        var okCb = pendingOnSuccess;
        if (modalEl) closeModal(false);
        if (okCb) {
          try { okCb(currentUser); } catch (e) {}
        }
        try {
          if (sessionStorage.getItem('pet_auth_pending_open') === '1') {
            sessionStorage.removeItem('pet_auth_pending_open');
            if (root.PetUI && root.PetUI.open) setTimeout(function () { root.PetUI.open(); }, 80);
          }
        } catch (e) {}
      }
      if (prevEffective !== expectedUid()) {
        emitChange(currentUser);
      }
    });
  }

  root.PetAuth = {
    available: available,
    ready: isReady,
    waitReady: waitReady,
    user: user,
    uid: uid,
    expectedUid: expectedUid,
    email: email,
    displayName: displayName,
    provider: provider,
    isSignedIn: isSignedIn,
    isGuest: isGuest,
    signInWithGoogle: signInWithGoogle,
    signInWithEmail: signInWithEmail,
    signUpWithEmail: signUpWithEmail,
    resetPassword: resetPassword,
    signOut: signOut,
    openModal: openModal,
    closeModal: closeModal,
    requireAuth: requireAuth,
    onChange: onChange
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
