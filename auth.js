/* Sign-in gate for Pro Car Care.
 * Accounts are stored only as salted, iterated SHA-256 hashes of "email\npassword",
 * so neither the email nor the password appears in the shipped files.
 * Add an account: node auth.js <email> <password>  -> prints the hash to add to ACCOUNTS.
 */
(function (root) {
  'use strict';

  var SALT = 'pcc-2026-wrk-7f3a91';
  var ROUNDS = 20000;
  var ACCOUNTS = [
    '94f78a68928e43394bccc60cec3beb663e5cfaf131c2eb23472f3a24dd6b18e8' // main account
  ];
  var SESSION_KEY = 'pcc_session';
  var SESSION_HOURS = 12;

  // ---- SHA-256 (pure JS, works on plain http too) ----
  var K = [];
  (function () {
    var n = 2, c = 0;
    while (c < 64) {
      var p = true;
      for (var f = 2; f * f <= n; f++) if (n % f === 0) { p = false; break; }
      if (p) { K[c++] = (Math.pow(n, 1 / 3) * 4294967296) | 0; }
      n++;
    }
  })();

  function utf8(s) { return unescape(encodeURIComponent(s)); }

  function sha256(str) {
    var s = utf8(str), l = s.length, i, j;
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var words = [];
    for (i = 0; i < l; i++) words[i >> 2] |= s.charCodeAt(i) << (24 - (i % 4) * 8);
    words[l >> 2] |= 0x80 << (24 - (l % 4) * 8);
    var total = ((l + 8) >> 6) * 16 + 16;
    words[total - 1] = l * 8;
    for (i = 0; i < total; i++) words[i] = words[i] | 0;
    var W = new Array(64);
    for (j = 0; j < total; j += 16) {
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        if (i < 16) W[i] = words[j + i];
        else {
          var w15 = W[i - 15], w2 = W[i - 2];
          var s0 = ((w15 >>> 7) | (w15 << 25)) ^ ((w15 >>> 18) | (w15 << 14)) ^ (w15 >>> 3);
          var s1 = ((w2 >>> 17) | (w2 << 15)) ^ ((w2 >>> 19) | (w2 << 13)) ^ (w2 >>> 10);
          W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
        }
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = '';
    for (i = 0; i < 8; i++) out += ('00000000' + (H[i] >>> 0).toString(16)).slice(-8);
    return out;
  }

  function derive(email, password) {
    var h = sha256(SALT + String(email).trim().toLowerCase() + '\n' + password);
    for (var r = 0; r < ROUNDS; r++) h = sha256(h + SALT);
    return h;
  }

  // ---- Node: print a hash for a new account ----
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { derive: derive };
    if (typeof require !== 'undefined' && require.main === module) {
      console.log(derive(process.argv[2] || '', process.argv[3] || ''));
    }
    return;
  }

  // ---- Browser ----
  var doc = root.document;

  function session() {
    try {
      var s = JSON.parse(root.localStorage.getItem(SESSION_KEY) || 'null');
      if (s && s.exp > Date.now() && ACCOUNTS.indexOf(s.k) !== -1) return s;
    } catch (e) { /* ignore */ }
    return null;
  }

  // Two modes:
  //  - server mode (SaaS server answers /api/auth/me): the server checks the password and holds the session.
  //  - local mode (single-workshop server or offline demo, /api/auth/me is 404): hashes in ACCOUNTS above.
  var serverMode = false, signedIn = false;
  var resolveReady;
  // app.js waits for this before loading any data
  root.pccAuthReady = new Promise(function (r) { resolveReady = r; });
  var nativeFetch = root.fetch.bind(root);

  // When a server session expires mid-use, go back to the sign-in screen
  root.fetch = function (input, init) {
    return nativeFetch(input, init).then(function (res) {
      var u = typeof input === 'string' ? input : (input && input.url) || '';
      if (serverMode && signedIn && res.status === 401 && u.indexOf('/api/') !== -1 && u.indexOf('/api/auth/') === -1) root.location.reload();
      return res;
    });
  };

  function signOut() {
    if (serverMode) {
      nativeFetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
        .finally(function () { root.location.reload(); });
      return;
    }
    root.localStorage.removeItem(SESSION_KEY);
    root.location.reload();
  }
  root.pccSignOut = signOut;

  var localOk = !!session();
  if (!localOk) doc.documentElement.classList.add('pcc-locked');

  doc.addEventListener('DOMContentLoaded', function () {
    root.fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' }).then(function (res) {
      if (res.status === 404) return localMode();
      serverMode = true;
      if (res.ok) { unlock(); return; }
      doc.documentElement.classList.add('pcc-locked');
      showSignIn();
    }).catch(localMode);
  });

  function localMode() {
    if (localOk) unlock();
    else showSignIn();
  }

  function unlock() {
    signedIn = true;
    resolveReady();
    doc.documentElement.classList.remove('pcc-locked');
    addSignOutButton();
  }

  function showSignIn() {
    if (doc.getElementById('pcc-signin')) return;
    var wrap = doc.createElement('div');
    wrap.id = 'pcc-signin';
    wrap.innerHTML =
      '<form class="si-card" novalidate>' +
        '<div class="si-brand">' +
          '<div class="si-logo">PRO CAR CARE</div>' +
          '<div class="si-sub">نظام إدارة الورشة</div>' +
        '</div>' +
        '<div class="si-stripe"></div>' +
        '<h1 class="si-title">تسجيل الدخول</h1>' +
        '<label class="si-field"><span>البريد الإلكتروني</span>' +
          '<input type="email" name="email" autocomplete="username" dir="ltr" required></label>' +
        '<label class="si-field"><span>كلمة المرور</span>' +
          '<input type="password" name="password" autocomplete="current-password" dir="ltr" required></label>' +
        '<p class="si-error" role="alert" hidden></p>' +
        '<button type="submit" class="si-btn">دخول</button>' +
      '</form>';
    doc.body.appendChild(wrap);

    var form = wrap.querySelector('form');
    var err = wrap.querySelector('.si-error');
    var btn = wrap.querySelector('.si-btn');
    form.email.focus();

    function fail(msg) {
      btn.disabled = false; btn.textContent = 'دخول';
      form.password.value = ''; form.password.focus();
      err.textContent = msg; err.hidden = false;
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var email = form.email.value, pass = form.password.value;
      if (!email.trim() || !pass) { err.textContent = 'اكتب البريد الإلكتروني وكلمة المرور.'; err.hidden = false; return; }
      btn.disabled = true; btn.textContent = 'جارٍ التحقق…'; err.hidden = true;

      if (serverMode) {
        nativeFetch('/api/auth/login', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email: email, password: pass })
        }).then(function (res) {
          if (res.ok) { root.location.reload(); return; }
          if (res.status === 429) fail('محاولات كثيرة غير صحيحة. جرّب مرة أخرى بعد ١٥ دقيقة.');
          else fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.');
        }).catch(function () { fail('تعذّر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى.'); });
        return;
      }

      setTimeout(function () {
        var k = derive(email, pass);
        if (ACCOUNTS.indexOf(k) === -1) { fail('البريد الإلكتروني أو كلمة المرور غير صحيحة.'); return; }
        root.localStorage.setItem(SESSION_KEY, JSON.stringify({
          k: k, u: email.trim().toLowerCase(), exp: Date.now() + SESSION_HOURS * 3600e3
        }));
        wrap.remove();
        unlock();
      }, 30);
    });
  }

  function addSignOutButton() {
    var actions = doc.querySelector('.header-actions');
    if (!actions || doc.getElementById('pcc-signout')) return;
    var b = doc.createElement('button');
    b.id = 'pcc-signout';
    b.className = 'icon-btn';
    b.type = 'button';
    b.title = 'تسجيل الخروج';
    b.setAttribute('aria-label', 'تسجيل الخروج');
    b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
    b.addEventListener('click', signOut);
    actions.appendChild(b);
  }
})(typeof window !== 'undefined' ? window : globalThis);
