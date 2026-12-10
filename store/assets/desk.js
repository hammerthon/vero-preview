/* Lab Desk v3: the chat window for the Vero Labs concept's rule-based, compliance-aware store assistant
   (PepScrub). The knowledge and the rules live in desk-brain.js, which loads the first time someone opens
   Lab Desk or asks it something, so the store's first page load stays small. No AI model and no network calls
   beyond that one file. Refusals run FIRST in the brain, before any other intent. */
(function () {
  "use strict";
  var VL = window.VL, ROOT = document.documentElement.getAttribute("data-root") || "./";
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var IC = VL.icons || {};

  var BRAIN = null, loading = null;
  function ready() {
    if (window.VLBrain) return Promise.resolve(window.VLBrain);
    if (!loading) loading = new Promise(function (res, rej) {
      var sc = document.createElement("script"); sc.src = ROOT + "assets/desk-brain.js"; sc.async = true;
      sc.onload = function () { window.VLBrain ? res(window.VLBrain) : rej(new Error("no brain")); };
      sc.onerror = function () { loading = null; rej(new Error("load failed")); };
      document.head.appendChild(sc);
    });
    return loading;
  }
  function ctx() {
    var c = {}, pdp = $("[data-pdp]");
    if (pdp && VL.bySlug[pdp.getAttribute("data-slug")]) c.pdp = VL.bySlug[pdp.getAttribute("data-slug")];
    if ($("[data-compare-page]")) {
      c.page = "compare";
      var m = location.search.match(/[?&]p=([a-z0-9,-]+)/i);
      c.cmp = (m ? m[1].toLowerCase().split(",") : []).map(function (x) { return VL.bySlug[x]; }).filter(Boolean);
    } else if ($("[data-cart]")) c.page = "cart";
    else if ($("[data-checkout]")) c.page = "checkout";
    else if ($("[data-coa-q]")) c.page = "coa";
    else if ($("[data-quote]")) c.page = "quote";
    else if (/\/holiday\//.test(location.pathname)) c.page = "holiday";
    return c;
  }

  /* ---------- UI ---------- */
  var FLASK = IC.flask || "";
  var SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var TILES = [["Help me choose", IC.check], ["Read a lab report", IC.doc], ["Compare products", IC.search], ["Lowest price per mg", IC.check], ["Track my order", IC.truck], ["Volume quote", IC.building]];

  /* ---------- the Lab Desk character: a little sealed vial with a face (original art) ---------- */
  var AVN = 0;
  function avatar() {
    var k = "lda" + (AVN++);
    return '<svg class="lab-av" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>' +
      '<linearGradient id="' + k + 'g" x1="0" x2="1"><stop offset="0" stop-color="#E6E0D2"/><stop offset=".28" stop-color="#FFFFFF"/><stop offset=".7" stop-color="#F1ECE1"/><stop offset="1" stop-color="#D3CBBA"/></linearGradient>' +
      '<linearGradient id="' + k + 'c" x1="0" x2="1"><stop offset="0" stop-color="#8A6527"/><stop offset=".32" stop-color="#F1DFA9"/><stop offset=".64" stop-color="#B08739"/><stop offset="1" stop-color="#7A5A1F"/></linearGradient>' +
      '<clipPath id="' + k + 'k"><rect x="13" y="18" width="38" height="40" rx="13"/></clipPath></defs>' +
      '<g class="la-all"><rect x="20.5" y="4.5" width="23" height="10.5" rx="3.2" fill="url(#' + k + 'c)"/><rect x="25" y="14.5" width="14" height="4.5" fill="#C7CBD0"/>' +
      '<rect x="13" y="18" width="38" height="40" rx="13" fill="url(#' + k + 'g)"/>' +
      '<g clip-path="url(#' + k + 'k)"><rect x="13" y="39" width="38" height="11" fill="#131315"/><rect x="13" y="39" width="38" height="1.1" fill="#D9B66C"/><rect x="13" y="48.9" width="38" height="1.1" fill="#D9B66C"/>' +
      '<circle cx="27" cy="44.5" r=".9" fill="#D9B66C"/><circle cx="32" cy="44.5" r=".9" fill="#D9B66C"/><circle cx="37" cy="44.5" r=".9" fill="#D9B66C"/>' +
      '<path d="M13 51 Q32 48 51 51 V58 H13 Z" fill="#F3E6C2"/></g>' +
      '<rect x="13" y="18" width="38" height="40" rx="13" fill="none" stroke="#B08739" stroke-width="1.3"/>' +
      '<g class="la-eyes"><g class="la-e"><ellipse class="la-p" cx="25.5" cy="28.6" rx="2.7" ry="3.2" fill="#131315"/><circle class="la-p" cx="26.4" cy="27.5" r=".85" fill="#fff"/></g>' +
      '<g class="la-e"><ellipse class="la-p" cx="38.5" cy="28.6" rx="2.7" ry="3.2" fill="#131315"/><circle class="la-p" cx="39.4" cy="27.5" r=".85" fill="#fff"/></g></g>' +
      '<ellipse cx="20.8" cy="33.6" rx="2.7" ry="1.5" fill="#E8A99A" opacity=".6"/><ellipse cx="43.2" cy="33.6" rx="2.7" ry="1.5" fill="#E8A99A" opacity=".6"/>' +
      '<path class="la-m" d="M28.8 33.6 Q32 36.6 35.2 33.6" fill="none" stroke="#7A5A1F" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M16.8 25 Q16 31 16.6 36.5" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".8" fill="none"/></g></svg>';
  }
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function mood(m, ms) {
    Array.prototype.forEach.call(document.querySelectorAll(".lab-av"), function (a) { a.classList.remove("think", "hop", "talk"); if (m) a.classList.add(m); });
    if (m && ms) setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll(".lab-av." + m), function (a) { a.classList.remove(m); }); }, ms);
  }
  function blinker() {
    if (reduce) return;
    (function next() { setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll(".lab-av"), function (a) { a.classList.add("blink"); setTimeout(function () { a.classList.remove("blink"); }, 160); }); next(); }, 2600 + Math.random() * 3200); })();
    var root = document.documentElement, raf = 0, px = 0, py = 0;
    document.addEventListener("pointermove", function (e) {
      px = e.clientX; py = e.clientY; if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0; var a = document.querySelector(".desk-btn .lab-av"); if (!a) return;
        var r = a.getBoundingClientRect(), dx = px - (r.left + r.width / 2), dy = py - (r.top + r.height / 2), d = Math.max(1, Math.hypot(dx, dy));
        root.style.setProperty("--lex", (dx / d * 1.3).toFixed(2) + "px"); root.style.setProperty("--ley", (dy / d * 1.3).toFixed(2) + "px");
      });
    }, { passive: true });
  }
  function statusFor(q, a) {
    if (a && a.cls === "stop") return "One moment…";
    var l = q.toLowerCase();
    if (/\b(read|x-?ray|walk me through|break down)\b.*\b(report|coa)\b/.test(l)) return "Opening the report…";
    if (/^choose:|\bhelp me (choose|pick|find|decide)\b|\bnot sure\b/.test(l)) return "Let me narrow it down…";
    if (/\b(compare|vs\.?|versus|difference|similar)\b/.test(l)) return "Lining them up…";
    if (/\b(lowest|highest|cheapest|most|per mg|rank|purest)\b/.test(l)) return "Sorting the catalog…";
    if (/\b(coa|lab report|report|purity|hplc|lot)\b/.test(l)) return "Pulling the lab reports…";
    if (/\b(cart|free shipping)\b/.test(l)) return "Checking your cart…";
    if (/\b(track|order)\b/.test(l)) return "Finding your order…";
    if (/\b(what is|what's|mean|define|explain)\b|“/.test(l)) return "Looking that up…";
    return "On it…";
  }
  function stream(m) {
    if (reduce) return;
    var kids = Array.prototype.slice.call(m.children), first = kids[0], words = [];
    if (first && first.tagName === "P") {
      var w = document.createTreeWalker(first, NodeFilter.SHOW_TEXT), nodes = [], n;
      while ((n = w.nextNode())) nodes.push(n);
      nodes.forEach(function (t) {
        var frag = document.createDocumentFragment();
        t.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var sp = document.createElement("span"); sp.className = "sw"; sp.textContent = part; frag.appendChild(sp); words.push(sp);
        });
        t.parentNode.replaceChild(frag, t);
      });
    }
    var rest = kids.slice(words.length ? 1 : 0);
    rest.forEach(function (k) { k.classList.add("sw-b"); });
    var i = 0, step = Math.max(10, Math.min(26, 700 / Math.max(1, words.length)));
    (function tick() {
      if (i < words.length) { words[i++].classList.add("on"); setTimeout(tick, step); return; }
      rest.forEach(function (k, j) { setTimeout(function () { k.classList.add("on"); }, 70 * j); });
    })();
  }
  function build() {
    var btn = document.createElement("button");
    btn.className = "desk-btn"; btn.type = "button"; btn.setAttribute("aria-haspopup", "dialog");
    btn.innerHTML = '<span class="av">' + avatar() + '</span><i aria-hidden="true"></i><span>Lab Desk</span>';
    var panel = document.createElement("section");
    panel.className = "desk"; panel.hidden = true; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Lab Desk store assistant");
    panel.innerHTML = '<div class="desk-h"><span class="av">' + avatar() + '</span><div><b>Lab Desk</b><span data-desk-status>Lab reports · compare · orders · quotes</span></div><button class="desk-x" type="button" aria-label="Close">×</button></div>' +
      '<div class="desk-log" aria-live="polite"></div><div class="desk-chips"></div><form class="desk-f"><input type="text" placeholder="Ask about a product, lab report, price or order" aria-label="Your question" autocomplete="off"><button type="submit" aria-label="Send">' + SEND + "</button></form>" +
      '<p class="desk-note">Rule-based demo, no AI model; nothing leaves your browser. No dosing, preparation or medical advice.</p>';
    document.body.appendChild(btn); document.body.appendChild(panel);
    var log = $(".desk-log", panel), chips = $(".desk-chips", panel), form = $("form", panel), input = $("input", panel);
    function setChips(list) {
      chips.innerHTML = "";
      (list || []).forEach(function (c) { var b = document.createElement("button"); b.type = "button"; b.textContent = c; b.addEventListener("click", function () { ask(c); }); chips.appendChild(b); });
    }
    function push(cls, html) { var m = document.createElement("div"); m.className = "msg " + cls; m.innerHTML = html; log.appendChild(m); log.scrollTop = log.scrollHeight; return m; }
    function tilesHTML() { return '<div class="desk-tiles">' + TILES.map(function (t) { return '<button type="button" data-desk-ask="' + esc(t[0]) + '">' + (t[1] || "") + esc(t[0]) + "</button>"; }).join("") + "</div>"; }
    function wire(m) {
      Array.prototype.forEach.call(m.querySelectorAll("[data-desk-add]"), function (b) {
        b.addEventListener("click", function () { VL.cart.add(b.getAttribute("data-desk-add"), 1, false); b.textContent = "Added ✓"; b.disabled = true; });
      });
      Array.prototype.forEach.call(m.querySelectorAll("[data-desk-qv]"), function (b) { b.addEventListener("click", function () { close(); VL.quickView(b.getAttribute("data-desk-qv")); }); });
      Array.prototype.forEach.call(m.querySelectorAll("[data-desk-ask]"), function (b) { b.addEventListener("click", function () { ask(b.getAttribute("data-desk-ask")); }); });
      Array.prototype.forEach.call(m.querySelectorAll("[data-desk-do]"), function (b) {
        b.addEventListener("click", function () {
          var d = b.getAttribute("data-desk-do");
          if (d === "search") { close(); VL.search(); }
          else if (d === "tour") { close(); if (window.VLFX && VLFX.tour) VLFX.tour(); }
          else if (d.indexOf("cmp:") === 0) { close(); VL.compare(d.slice(4).split(",")); }
        });
      });
    }
    function ask(q, instant) {
      q = String(q || "").trim(); if (!q) return;
      if (q === "Compare products") q = "compare";
      if (q === "Volume quote") q = "volume quote";
      push("me", esc(q));
      var work = push("ai work", '<span class="wav">' + avatar() + '</span><span class="wtx">' + statusFor(q) + '</span><span class="dots"><i></i><i></i><i></i></span>'), t0 = Date.now();
      mood("think"); setStatus("Thinking…");
      ready().then(function (B) {
        var a = B.answer(q, ctx());
        if (!a) { work.remove(); mood(""); setStatus(""); return; }
        var tx = $(".wtx", work); if (tx) tx.textContent = statusFor(q, a);
        setTimeout(function () { render(a, work, instant); }, instant ? 0 : Math.max(0, 560 - (Date.now() - t0)));
      }, function () { work.remove(); mood(""); setStatus(""); push("ai", "<p>Lab Desk couldn’t load just now. Please try again.</p>"); });
    }
    function setStatus(t) { var st = $("[data-desk-status]", panel); if (st) st.textContent = t || "Lab reports · compare · orders · quotes"; }
    function render(a, work, instant) {
        if (work) work.remove();
        mood(a.cls === "stop" ? "" : "hop", 700); setStatus("");
        var acts = (a.acts || []).map(function (x) {
          if (x[2]) return '<button type="button" data-desk-do="' + esc(x[2]) + '">' + esc(x[0]) + "</button>";
          return x[1] ? '<a href="' + x[1] + '"' + (/^https?:/.test(x[1]) ? ' target="_blank" rel="noopener"' : "") + ">" + esc(x[0]) + "</a>" : '<button type="button" data-desk-ask="' + esc(x[0]) + '">' + esc(x[0]) + "</button>";
        }).join("");
        var m = push("ai" + (a.cls ? " " + a.cls : ""), a.html + (a.tiles ? tilesHTML() : "") + (acts ? '<div class="dacts">' + acts + "</div>" : ""));
        wire(m); if (!instant) stream(m);
        setChips(a.chips || (a.noFollow || a.tiles ? [] : (window.VLBrain ? VLBrain.contextChips(ctx()) : [])));
    }
    function open() {
      panel.hidden = false; btn.setAttribute("aria-expanded", "true");
      if (!log.children.length) {
        var pdp = document.querySelector("[data-pdp]"), p = pdp && VL.bySlug[pdp.getAttribute("data-slug")];
        var m = push("ai", "<p>Hi, I’m <b>Lab Desk</b>. " + (p ? "Questions about <b>" + esc(p.name) + "</b>, or anything else in the store?" : "What can I help you find?") + "</p>" + tilesHTML() + '<p class="small" style="margin-top:8px">Everything here is for laboratory research only.</p>');
        wire(m); setChips([]);
        ready().then(function (B) { if (!chips.children.length) setChips(B.contextChips(ctx())); }, function () {});
      }
      setTimeout(function () { input.focus({ preventScroll: true }); }, 50);
    }
    function close() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function () { panel.hidden ? open() : (close(), btn.focus()); });
    $(".desk-x", panel).addEventListener("click", function () { close(); btn.focus(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { close(); btn.focus(); } });
    form.addEventListener("submit", function (e) { e.preventDefault(); var v = input.value; input.value = ""; ask(v); });
    var bubble = null, bubbleT = null;
    function say(html, actions) {
      if (!panel.hidden) return;
      if (bubble) bubble.remove();
      bubble = document.createElement("div"); bubble.className = "desk-say"; bubble.setAttribute("role", "status");
      bubble.innerHTML = '<button class="x" type="button" aria-label="Dismiss">×</button><p>' + html + "</p>" + (actions && actions.length ? '<div class="dacts">' + actions.map(function (a, i) { return '<button type="button" class="' + (a[2] ? "p" : "") + '" data-say="' + i + '">' + esc(a[0]) + "</button>"; }).join("") + "</div>" : "");
      document.body.appendChild(bubble);
      var b = bubble, kill = function () { if (b.parentNode) { b.classList.add("bye"); setTimeout(function () { b.remove(); }, 250); } if (bubble === b) bubble = null; };
      b.querySelector(".x").addEventListener("click", kill);
      Array.prototype.forEach.call(b.querySelectorAll("[data-say]"), function (x) { x.addEventListener("click", function () { var a = actions[+x.getAttribute("data-say")]; kill(); if (a[1]) a[1](); }); });
      clearTimeout(bubbleT); bubbleT = setTimeout(function () { if (!b.matches(":hover") && !b.contains(document.activeElement)) kill(); }, 11000);
      btn.classList.add("talk"); mood("talk", 1400); setTimeout(function () { btn.classList.remove("talk"); }, 900);
    }
    btn.addEventListener("click", function () { if (bubble) { bubble.remove(); bubble = null; } });
    btn.addEventListener("pointerenter", function () { ready().catch(function () {}); });
    btn.addEventListener("focus", function () { ready().catch(function () {}); });
    window.VLDesk = { open: open, close: close, ask: function (q, instant) { open(); ask(q, instant); }, ready: ready,
      answer: function (q) { return window.VLBrain ? VLBrain.answer(q, ctx()) : null; }, say: say };
    blinker();
    var deep = location.search.match(/[?&]ask=([^&]+)/);
    var startDeep = function () {
      if (deep) { var q = ""; try { q = decodeURIComponent(deep[1].replace(/\+/g, " ")); } catch (e) {} if (q) setTimeout(function () { window.VLDesk.ask(q.slice(0, 160)); }, 300); }
      else if (/[?&]desk=open/.test(location.search)) open();
    };
    var gate = $("#gate");
    if (gate && !gate.hidden) document.addEventListener("vl:gate-ok", startDeep, { once: true }); else startDeep();
  }
  document.addEventListener("DOMContentLoaded", build);
})();
