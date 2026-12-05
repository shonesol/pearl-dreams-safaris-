/* Pearl Dreams AI safari assistant. Needs bv-config.js + bv-secure.js; renders nothing until they're configured.
   Talks only to your Worker (the Anthropic key never touches the browser). */
(function () {
  "use strict";
  function start() {
    var BV = window.BV, C = window.BV_CONFIG || {};
    if (!BV || !BV.enabled || document.getElementById("bvai-root")) return;
    var API = C.apiBase.replace(/\/+$/, ""), WA = "https://wa.me/256770462422";
    var history = [], busy = false, greeted = false;

    var css = document.createElement("style");
    css.textContent =
      "#bvai-btn{position:fixed;left:16px;bottom:16px;z-index:9998;background:#2e7d32;color:#ffffff;border:0;border-radius:999px;padding:12px 18px;font:600 14px/1 system-ui,Arial,sans-serif;box-shadow:0 6px 22px rgba(46,125,50,.4);cursor:pointer;display:flex;gap:8px;align-items:center}" +
      "#bvai-btn:hover{background:#1b5e20}#bvai-btn:focus-visible,#bvai-panel button:focus-visible,#bvai-in:focus-visible{outline:3px solid #111111;outline-offset:2px}" +
      "#bvai-panel{position:fixed;left:16px;bottom:70px;z-index:9998;width:min(380px,calc(100vw - 32px));height:min(540px,calc(100vh - 100px));background:#ffffff;color:#1f2937;border-radius:16px;box-shadow:0 12px 48px rgba(0,0,0,.28);display:none;flex-direction:column;overflow:hidden;font:14px/1.45 system-ui,Arial,sans-serif}" +
      "#bvai-panel.open{display:flex}#bvai-head{background:#2e7d32;color:#ffffff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center}" +
      "#bvai-head b{font-size:15px}#bvai-head small{display:block;opacity:.85;font-size:11px}#bvai-x{background:none;border:0;color:#ffffff;font-size:22px;cursor:pointer;line-height:1}" +
      "#bvai-log{flex:1;overflow-y:auto;padding:12px;background:#f6f8f6;display:flex;flex-direction:column;gap:8px}" +
      ".bvai-m{max-width:88%;padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-wrap:break-word}" +
      ".bvai-m.u{align-self:flex-end;background:#2e7d32;color:#ffffff;border-bottom-right-radius:4px}.bvai-m.a{align-self:flex-start;background:#ffffff;border:1px solid #e1e7e4;border-bottom-left-radius:4px}" +
      ".bvai-m a{color:#2e7d32;font-weight:600}.bvai-m.u a{color:#ffffff}.bvai-chips{display:flex;flex-wrap:wrap;gap:6px}" +
      ".bvai-chips button{background:#ffffff;border:1px solid #2e7d32;color:#2e7d32;border-radius:999px;padding:6px 11px;font-size:12.5px;cursor:pointer}.bvai-chips button:hover{background:#e7f3e7}" +
      "#bvai-form{display:flex;gap:8px;padding:10px;border-top:1px solid #e1e7e4;background:#ffffff}#bvai-in{flex:1;border:1px solid #cfd8d4;border-radius:10px;padding:9px 11px;font:inherit;min-width:0}" +
      "#bvai-send{background:#2e7d32;color:#ffffff;border:0;border-radius:10px;padding:0 14px;font-weight:600;cursor:pointer}#bvai-send:disabled{opacity:.5;cursor:default}" +
      "#bvai-foot{font-size:11px;color:#5b6b64;padding:0 12px 8px;background:#ffffff}#bvai-foot a{color:#2e7d32}";
    document.head.appendChild(css);

    var root = document.createElement("div"); root.id = "bvai-root";
    var btn = document.createElement("button"); btn.id = "bvai-btn"; btn.type = "button"; btn.setAttribute("aria-expanded", "false"); btn.setAttribute("aria-controls", "bvai-panel");
    btn.textContent = "\u2728 Ask our AI";
    var panel = document.createElement("div"); panel.id = "bvai-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Pearl Dreams AI assistant");
    var head = document.createElement("div"); head.id = "bvai-head";
    var ht = document.createElement("div"), hb = document.createElement("b"), hs = document.createElement("small");
    hb.textContent = "Pearl Dreams AI"; hs.textContent = "AI assistant \u00B7 can make mistakes"; ht.appendChild(hb); ht.appendChild(hs);
    var x = document.createElement("button"); x.id = "bvai-x"; x.type = "button"; x.setAttribute("aria-label", "Close"); x.textContent = "\u00D7";
    head.appendChild(ht); head.appendChild(x);
    var log = document.createElement("div"); log.id = "bvai-log"; log.setAttribute("aria-live", "polite");
    var form = document.createElement("form"); form.id = "bvai-form";
    var input = document.createElement("input"); input.id = "bvai-in"; input.type = "text"; input.maxLength = 500; input.autocomplete = "off"; input.placeholder = "Ask about gorillas, trips, dates\u2026"; input.setAttribute("aria-label", "Your question");
    var send = document.createElement("button"); send.id = "bvai-send"; send.type = "submit"; send.textContent = "Send";
    form.appendChild(input); form.appendChild(send);
    var foot = document.createElement("div"); foot.id = "bvai-foot";
    foot.appendChild(document.createTextNode("For quotes, permits and bookings, talk to our team on "));
    var wa = document.createElement("a"); wa.href = WA; wa.target = "_blank"; wa.rel = "noopener"; wa.textContent = "WhatsApp"; foot.appendChild(wa); foot.appendChild(document.createTextNode("."));
    panel.appendChild(head); panel.appendChild(log); panel.appendChild(form); panel.appendChild(foot);
    root.appendChild(btn); root.appendChild(panel); document.body.appendChild(root);

    // Safe linkify: builds DOM nodes, https links only.
    function fill(el, text) {
      el.textContent = "";
      var re = /https:\/\/[^\s<>"')]+/g, last = 0, m;
      while ((m = re.exec(text))) {
        el.appendChild(document.createTextNode(text.slice(last, m.index)));
        var a = document.createElement("a"); a.href = m[0]; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = m[0]; el.appendChild(a);
        last = m.index + m[0].length;
      }
      el.appendChild(document.createTextNode(text.slice(last)));
    }
    function bubble(cls, text) { var d = document.createElement("div"); d.className = "bvai-m " + cls; fill(d, text); log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }

    function greet() {
      if (greeted) return; greeted = true;
      bubble("a", "Hello! I'm Pearl Dreams' AI assistant. Ask me about gorilla trekking, chimp tracking or our Uganda & Rwanda safaris. I'm an AI, so please confirm prices, permits and availability with our team.");
      var chips = document.createElement("div"); chips.className = "bvai-chips";
      ["Gorilla trekking in Bwindi", "Best time to visit Uganda", "Help me plan a 7-day trip"].forEach(function (q) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = q;
        b.addEventListener("click", function () { chips.remove(); ask(q); }); chips.appendChild(b);
      });
      log.appendChild(chips);
    }
    function toggle(open) {
      panel.classList.toggle("open", open); btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { greet(); input.focus(); } else btn.focus();
    }
    btn.addEventListener("click", function () { toggle(!panel.classList.contains("open")); });
    x.addEventListener("click", function () { toggle(false); });
    panel.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });

    function fail(el, msg) { el.className = "bvai-m a"; fill(el, msg + " You can also reach us on WhatsApp: " + WA); }
    function ask(text) {
      text = (text || "").trim(); if (!text || busy) return;
      busy = true; send.disabled = true; input.value = "";
      bubble("u", text); history.push({ role: "user", content: text }); history = history.slice(-12);
      var out = bubble("a", "\u2026"), acc = "";
      BV.post("/ai/chat", { messages: history.slice() }).then(function (r) {
        if (r.status === 429) { fail(out, "You're sending messages quickly. Please wait a moment."); return; }
        if (!r.ok || !r.body) { fail(out, "Sorry, the assistant is unavailable right now."); return; }
        var rd = r.body.getReader(), dec = new TextDecoder(), buf = "";
        function pump() {
          return rd.read().then(function (s) {
            if (s.done) return;
            buf += dec.decode(s.value, { stream: true });
            var i;
            while ((i = buf.indexOf("\n\n")) >= 0) {
              var line = buf.slice(0, i).split("\n").filter(function (l) { return l.indexOf("data:") === 0; })[0]; buf = buf.slice(i + 2);
              if (!line) continue;
              var p = line.slice(5).trim(); if (p === "[DONE]") continue;
              try { var d = JSON.parse(p); if (d.t) { acc += d.t; fill(out, acc); log.scrollTop = log.scrollHeight; } else if (d.error && !acc) fail(out, "Sorry, something went wrong."); } catch (e) {}
            }
            return pump();
          });
        }
        return pump().then(function () { if (acc) history.push({ role: "assistant", content: acc }); else if (out.textContent === "\u2026") fail(out, "Sorry, I couldn't answer that."); });
      }).catch(function () { fail(out, "Sorry, I couldn't verify your connection or reach the assistant."); })
        .then(function () { busy = false; send.disabled = false; input.focus(); });
    }
    form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
