/* Pearl Dreams secure client: Cloudflare Turnstile -> Worker -> Firebase custom token ("human" claim).
   Exposes window.BV. Does nothing (BV.enabled = false) until bv-config.js is filled in. */
(function () {
  "use strict";
  var C = window.BV_CONFIG || {};
  var BV = (window.BV = { enabled: !!(C.apiBase && C.turnstileSiteKey && C.firebase && C.firebase.apiKey) });
  if (!BV.enabled) return;
  var API = C.apiBase.replace(/\/+$/, ""), FB = "https://www.gstatic.com/firebasejs/10.12.2/";

  /* ---- one shared Firebase app ("bvApp"): chat, reviews, AI and forms all reuse its session ---- */
  var fbp;
  BV.firebase = function () {
    return fbp || (fbp = Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-auth.js")]).then(function (m) {
      var a = m[0], au = m[1], app = a.getApps().filter(function (x) { return x.name === "bvApp"; })[0] || a.initializeApp(C.firebase, "bvApp");
      return { app: app, auth: au.getAuth(app), au: au };
    }).catch(function (e) { fbp = null; throw e; }));
  };

  /* ---- Cloudflare Turnstile (invisible; only shows a box if Cloudflare wants a check) ---- */
  var tsp;
  function loadTurnstile() {
    return tsp || (tsp = new Promise(function (res, rej) {
      if (window.turnstile) return res(window.turnstile);
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true;
      s.onload = function () { res(window.turnstile); };
      s.onerror = function () { tsp = null; rej(new Error("turnstile_load")); };
      document.head.appendChild(s);
    }));
  }
  function turnstileToken() {
    return loadTurnstile().then(function (ts) {
      return new Promise(function (resolve, reject) {
        var box = document.createElement("div"), id, done = false, timer;
        box.style.cssText = "position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:2147483000";
        document.body.appendChild(box);
        function fin(fn, v) { if (done) return; done = true; clearTimeout(timer); try { ts.remove(id); } catch (e) {} box.remove(); fn(v); }
        timer = setTimeout(function () { fin(reject, new Error("turnstile_timeout")); }, 90000);
        id = ts.render(box, { sitekey: C.turnstileSiteKey, appearance: "interaction-only", execution: "execute",
          callback: function (t) { fin(resolve, t); }, "error-callback": function () { fin(reject, new Error("turnstile_error")); } });
        ts.execute(id);
      });
    });
  }

  function claims(tok) { try { return JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch (e) { return {}; } }

  /* ---- verified-human Firebase session (reused until ~5 min before it expires) ---- */
  var inflight = null;
  BV.session = function (force) {
    if (inflight) return inflight;
    inflight = BV.firebase().then(function (f) {
      var u = f.auth.currentUser;
      var have = u ? u.getIdToken().then(function (t) { return claims(t); }, function () { return null; }) : Promise.resolve(null); // revoked/stale user -> just re-verify
      return have.then(function (c) {
        if (c && c.email) return u; // a signed-in admin already satisfies the rules; never replace it
        if (!force && c && c.human && c.human_until * 1000 > Date.now() + 300000) return u;
        return turnstileToken().then(function (ts) {
          var headers = { "content-type": "application/json" };
          var pre = u ? u.getIdToken().then(function (t) { headers.authorization = "Bearer " + t; }, function () {}) : Promise.resolve();
          return pre.then(function () {
            return fetch(API + "/session", { method: "POST", headers: headers, body: JSON.stringify({ turnstile: ts }) });
          });
        }).then(function (r) {
          if (!r.ok) throw new Error("session_" + r.status);
          return r.json();
        }).then(function (d) { return f.au.signInWithCustomToken(f.auth, d.token); }).then(function (cred) { return cred.user; });
      });
    });
    var clear = function () { inflight = null; };
    inflight.then(clear, clear);
    return inflight;
  };

  /* ---- authenticated POST to the Worker (one automatic re-verify on 401/403) ---- */
  BV.post = function (path, body, opts) {
    opts = opts || {};
    function once(force) {
      return BV.session(force).then(function (u) { return u.getIdToken(); }).then(function (tok) {
        return fetch(API + path, { method: "POST", signal: opts.signal, headers: { "content-type": "application/json", authorization: "Bearer " + tok }, body: JSON.stringify(body) });
      });
    }
    return once(false).then(function (r) { return r.status === 401 || r.status === 403 ? once(true) : r; });
  };

  /* ---- form helpers: same field names the EmailJS template already uses ---- */
  BV.sendForm = function (form) {
    var fields = {}, fd = new FormData(form);
    fd.forEach(function (v, k) {
      if (typeof v !== "string" || k === "website") return;
      fields[k] = fields[k] ? fields[k] + ", " + v : v;
    });
    return BV.post("/enquiry", { kind: "enquiry", fields: fields, website: fd.get("website") || "" }).then(function (r) {
      if (!r.ok) throw new Error("enquiry_" + r.status);
      return true;
    });
  };
  BV.notifyChat = function (name, email, message) {
    return BV.post("/enquiry", { kind: "chat", fields: { name: name, email: email, message: message } }).then(function (r) { return r.ok; });
  };
})();
