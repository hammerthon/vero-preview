/* Vero Labs concept v3 extras (PepScrub): intro, holiday snow, guided tour, highlight-to-ask, confetti,
   Lab Desk speech bubbles, and the holiday page (countdown, shipping calendar, 25 days of lab notes, count-up).
   Everything stays in the browser. No promotions, no prices or deals that the store doesn't really list. */
(function () {
  "use strict";
  var VL = window.VL || {}, ROOT = document.documentElement.getAttribute("data-root") || "./";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ls = { get: function (k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  var ss = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var SHOT = ls.get("vlc-shot", false);           // screenshot mode: no bubbles, no tour offers
  var FX = window.VLFX = {};

  /* ---------- intro: "VERO LABS" once per visit ---------- */
  function intro() {
    var el = $(".intro"); if (!el) return;
    if (document.documentElement.classList.contains("no-intro")) { el.remove(); return; }
    ss.set("vl-intro", "1");
    var done = function () { if (!el.parentNode) return; el.classList.add("out"); setTimeout(function () { el.remove(); document.dispatchEvent(new CustomEvent("vl:intro-done")); }, 700); };
    var t = setTimeout(done, 2500);
    el.addEventListener("click", function () { clearTimeout(t); done(); });
    document.addEventListener("keydown", function k() { clearTimeout(t); done(); document.removeEventListener("keydown", k); });
  }
  var introRunning = function () { return !!$(".intro"); };
  function afterIntro(fn) { if (introRunning()) document.addEventListener("vl:intro-done", fn, { once: true }); else fn(); }

  /* ---------- snow (holiday season) ---------- */
  var snowOn, snowCanvas, snowRaf, flakes = [];
  function seasonal() { var d = new Date(), m = d.getMonth(), day = d.getDate(); return m === 11 || (m === 0 && day <= 6); }
  function snowStart() {
    if (REDUCED || snowCanvas) return;
    snowCanvas = document.createElement("canvas"); snowCanvas.className = "snow"; snowCanvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(snowCanvas);
    var ctx = snowCanvas.getContext("2d"), W, H, dpr = Math.min(2, window.devicePixelRatio || 1);
    var size = function () { W = innerWidth; H = innerHeight; snowCanvas.width = W * dpr; snowCanvas.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size(); addEventListener("resize", size);
    var n = Math.round(Math.min(90, W / 14));
    flakes = [];
    for (var i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: .6 + Math.random() * 2.2, s: .25 + Math.random() * .7, w: Math.random() * 6.28, g: Math.random() < .28 });
    var last = performance.now();
    (function loop(now) {
      var dt = Math.min(50, now - last) / 16.7; last = now;
      ctx.clearRect(0, 0, W, H);
      flakes.forEach(function (f) {
        f.y += f.s * dt; f.w += .012 * dt; f.x += Math.sin(f.w) * .35 * dt;
        if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283);
        ctx.fillStyle = f.g ? "rgba(233,210,154,.75)" : "rgba(255,255,255,.78)"; ctx.fill();
      });
      snowRaf = requestAnimationFrame(loop);
    })(last);
  }
  function snowStop() { if (snowRaf) cancelAnimationFrame(snowRaf); if (snowCanvas) snowCanvas.remove(); snowCanvas = null; snowRaf = null; }
  function snowSet(on) {
    snowOn = on; ls.set("vlc-snow", on ? "on" : "off");
    on ? snowStart() : snowStop();
    $$("[data-snow]").forEach(function (b) { b.setAttribute("aria-pressed", on ? "true" : "false"); b.title = on ? "Snow on" : "Snow off"; });
  }
  function snow() {
    var pref = ls.get("vlc-snow", null);
    var onHoliday = !!$("[data-holiday]");
    var on = onHoliday ? (pref ? pref === "on" : true) : false;   // snow only on the holiday page now
    $$("[data-snow]").forEach(function (b) { b.addEventListener("click", function () { snowSet(!snowOn); VL.toast && VL.toast(snowOn ? "Let it snow ✦" : "Snow off"); }); });
    afterIntro(function () { snowSet(on); });
    document.addEventListener("visibilitychange", function () { if (document.hidden) { if (snowRaf) cancelAnimationFrame(snowRaf); snowRaf = null; } else if (snowOn) { snowStop(); snowStart(); } });
  }

  /* ---------- confetti (order placed) ---------- */
  FX.confetti = function () {
    if (REDUCED) return;
    var c = document.createElement("canvas"); c.className = "confetti"; c.setAttribute("aria-hidden", "true"); document.body.appendChild(c);
    var ctx = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight, P = [];
    var cols = ["#F4E4B8", "#D9B66C", "#A87D33", "#FBF4E2", "#131315"];
    for (var i = 0; i < 140; i++) P.push({ x: W / 2 + (Math.random() - .5) * 120, y: H * .32, vx: (Math.random() - .5) * 14, vy: -6 - Math.random() * 9, r: Math.random() * 6.28, vr: (Math.random() - .5) * .3, w: 5 + Math.random() * 6, h: 8 + Math.random() * 8, c: cols[i % cols.length] });
    var t0 = performance.now();
    (function loop(now) {
      var k = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += .32; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, 1 - k / 2.6); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
      if (k < 2.8) requestAnimationFrame(loop); else c.remove();
    })(t0);
  };

  /* ---------- guided tour ---------- */
  var TOUR = [
    ["[data-search]", "Search everything", "Products, lab reports and help pages in one box. Press ⌘K (or Ctrl K) any time."],
    ["[data-grid] .card", "Every card shows its lab report", "Quick view shows sizes and the lab’s purity figure. Tick Compare to line up to three products side by side."],
    ["#lab .coa-ex", "Learn to read a report", "Tap the numbers on the example: lot, HPLC purity, identity and the testing lab."],
    ["[data-open-cart]", "Your cart, as a drawer", "It slides in from the side and shows how close you are to free shipping."],
    [".desk-btn", "Lab Desk", "Store questions answered in seconds: lab reports, shipping, orders and quotes. It never gives use or medical advice."],
    ["[data-holiday-chip], .nav a[href$='holiday/']", "Holiday season", "Shipping dates, lab closures and 25 days of lab notes, one a day until the 25th."]
  ];
  var tourI = 0, hole, card;
  function visible(el) { if (!el) return false; var r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; }
  function target(i) { return $$(TOUR[i][0]).filter(visible)[0]; }
  function tourStep(i) {
    while (i < TOUR.length && !target(i)) i++;
    if (i >= TOUR.length) return tourEnd();
    tourI = i;
    var el = target(i);
    document.documentElement.style.scrollBehavior = "auto";
    var r0 = el.getBoundingClientRect();
    if (r0.top < 90 || r0.bottom > innerHeight - 40) el.scrollIntoView({ block: "center" });
    requestAnimationFrame(function () {
      var r = el.getBoundingClientRect(), pad = 8;
      Object.assign(hole.style, { left: (r.left - pad) + "px", top: (r.top - pad) + "px", width: (r.width + pad * 2) + "px", height: (r.height + pad * 2) + "px" });
      var steps = TOUR.length;
      card.innerHTML = '<span class="kicker">Tour · ' + (i + 1) + " of " + steps + "</span><b>" + TOUR[i][1] + "</b><p>" + TOUR[i][2] + '</p><div class="tour-acts"><button type="button" class="btn ghost sm" data-tour-x>Skip</button>' +
        (i > 0 ? '<button type="button" class="btn ghost sm" data-tour-b>Back</button>' : "") + '<button type="button" class="btn pri sm" data-tour-n>' + (i === steps - 1 ? "Done" : "Next") + "</button></div>";
      var cw = Math.min(330, innerWidth - 24), below = r.bottom + 14 + 190 < innerHeight;
      card.style.width = cw + "px";
      card.style.left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) + "px";
      card.style.top = (below ? r.bottom + 14 : Math.max(12, r.top - 14 - card.offsetHeight)) + "px";
      $("[data-tour-n]", card).addEventListener("click", function () { tourStep(tourI + 1); });
      var b = $("[data-tour-b]", card); if (b) b.addEventListener("click", function () { var j = tourI - 1; while (j > 0 && !target(j)) j--; tourStep(Math.max(0, j)); });
      $("[data-tour-x]", card).addEventListener("click", tourEnd);
      $("[data-tour-n]", card).focus({ preventScroll: true });
    });
  }
  function tourStart() {
    if (!$("[data-grid]")) { location.href = ROOT + "?tour=1"; return; }
    if (window.VLDesk) VLDesk.close();
    hole = document.createElement("div"); hole.className = "tour-hole";
    card = document.createElement("div"); card.className = "tour-card"; card.setAttribute("role", "dialog"); card.setAttribute("aria-label", "Store tour");
    document.body.appendChild(hole); document.body.appendChild(card);
    document.addEventListener("keydown", tourKey);
    tourStep(0);
  }
  function tourKey(e) { if (e.key === "Escape") tourEnd(); if (e.key === "ArrowRight") tourStep(tourI + 1); }
  function tourEnd() {
    if (hole) hole.remove(); if (card) card.remove(); hole = card = null;
    document.removeEventListener("keydown", tourKey);
    ls.set("vlc-toured", true);
    if (window.VLDesk && VLDesk.say) VLDesk.say("That’s the tour. Ask me anything about a product, a lab report or an order.", [["Ask Lab Desk", function () { VLDesk.open(); }]]);
  }
  FX.tour = tourStart;

  /* ---------- highlight to ask ---------- */
  function highlight() {
    var pill = document.createElement("button");
    pill.type = "button"; pill.className = "ask-pill"; pill.hidden = true;
    document.body.appendChild(pill);
    var text = "";
    var check = function () {
      var sel = window.getSelection(), t = sel ? String(sel).trim().replace(/\s+/g, " ") : "";
      if (!t || t.length < 2 || t.length > 48 || !sel.rangeCount) { pill.hidden = true; return; }
      var node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentNode);
      if (!node || !node.closest("main") || node.closest("input,textarea,.desk")) { pill.hidden = true; return; }
      var r = sel.getRangeAt(0).getBoundingClientRect();
      text = t;
      pill.innerHTML = (VL.icons && VL.icons.flask ? VL.icons.flask : "") + "Ask Lab Desk about “" + esc(t.length > 24 ? t.slice(0, 22) + "…" : t) + "”";
      pill.hidden = false;
      var w = pill.offsetWidth;
      pill.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + "px";
      pill.style.top = Math.max(8, r.top - 46) + "px";
    };
    document.addEventListener("mouseup", function () { setTimeout(check, 10); });
    document.addEventListener("touchend", function () { setTimeout(check, 260); });
    document.addEventListener("scroll", function () { pill.hidden = true; }, { passive: true });
    pill.addEventListener("mousedown", function (e) { e.preventDefault(); });
    pill.addEventListener("click", function () { pill.hidden = true; window.getSelection().removeAllRanges(); if (window.VLDesk) VLDesk.ask("What is “" + text + "”?"); });
  }

  /* ---------- Lab Desk talks: first visit, welcome back, added to cart ---------- */
  function deskTalk() {
    if (SHOT || !window.VLDesk || !VLDesk.say) return;
    var home = !!$("[data-grid]") && !!$(".hero");
    var seen = ls.get("vlc-seen", false);
    var go = function () {
      if (/[?&]tour=1/.test(location.search) && home) { setTimeout(tourStart, 500); return; }
      if (ss.get("vl-talked")) return;
      ss.set("vl-talked", "1"); ss.set("vl-said-now", "1"); setTimeout(function () { ss.set("vl-said-now", ""); }, 4000);
      if (!seen && home) {
        ls.set("vlc-seen", true);
        setTimeout(function () { VLDesk.say("New here? I can show you around in 30 seconds.", [["Show me around", tourStart, true], ["Later", null]]); }, 900);
        return;
      }
      ls.set("vlc-seen", true);
      var cart = VL.cart ? VL.cart.all() : [], recent = ls.get("vlc-recent", []).filter(function (s) { return VL.bySlug && VL.bySlug[s]; });
      if (cart.length) {
        var n = cart.reduce(function (t, l) { return t + l.qty; }, 0);
        setTimeout(function () { VLDesk.say("Welcome back. Your cart still has " + n + " item" + (n === 1 ? "" : "s") + ".", [["Checkout", function () { location.href = ROOT + "checkout/"; }, true], ["View cart", function () { VL.cart.open(); }]]); }, 900);
      } else if (recent.length && home) {
        var p = VL.bySlug[recent[0]];
        setTimeout(function () { VLDesk.say("Welcome back. Pick up where you left off: " + esc(p.name) + "?", [["Open " + p.name, function () { location.href = ROOT + "p/" + p.slug + "/"; }, true], ["No thanks", null]]); }, 900);
      }
    };
    var gate = $("#gate");
    var whenReady = function () { afterIntro(go); };
    if (gate && !gate.hidden) document.addEventListener("vl:gate-ok", whenReady, { once: true }); else whenReady();
    // one page-aware line per page per visit, when nothing else was said on arrival
    var pageLine = function () {
      var key = "vl-pl-" + location.pathname; if (ss.get(key) || ss.get("vl-said-now")) return;
      var pdp = $("[data-pdp]"), p = pdp && VL.bySlug && VL.bySlug[pdp.getAttribute("data-slug")], line = null;
      if ($("[data-compare-page]")) line = ["Want me to walk you through the differences, or rank these by price per mg?", [["Explain the differences", function () { VLDesk.ask("compare these"); }, true], ["Rank by price per mg", function () { VLDesk.ask("Which has the lowest price per mg?"); }]]];
      else if ($("[data-coa-q]")) line = ["I can read any of these reports with you, point by point.", [["Read one with me", function () { VLDesk.ask("Read a lab report"); }, true], ["Not now", null]]];
      else if (p && p.sizes.some(function (x) { return x.coa; })) line = ["Questions about " + esc(p.name) + "? I can read its lab report with you.", [["Read the report", function () { VLDesk.ask("Read the " + p.name + " lab report"); }, true], ["Not now", null]]];
      if (!line) return;
      ss.set(key, "1");
      setTimeout(function () { if (!document.querySelector(".desk-say") && document.querySelector(".desk[hidden]")) VLDesk.say(line[0], line[1]); }, 2600);
    };
    afterIntro(function () { var g = $("#gate"); if (g && !g.hidden) document.addEventListener("vl:gate-ok", pageLine, { once: true }); else pageLine(); });
    document.addEventListener("vl:added", function (e) {
      var x = VL.bySku && VL.bySku[e.detail && e.detail.sku]; if (!x) return;
      VLDesk.say("Added " + esc(x.p.name) + " · " + esc(x.s.label) + ". Lab report on file: HPLC " + x.s.purity + "% from " + esc(x.s.lab) + ".", [["Checkout", function () { location.href = ROOT + "checkout/"; }, true], ["Keep browsing", null]]);
    });
  }

  /* ---------- holiday page ---------- */
  var NOTES = [
    ["What a lot number is", "A lot is one production batch. Its number ties the vials that ship to the lab report that tested them, so always match the lot on the report to your paperwork."],
    ["Reading HPLC purity", "HPLC separates a sample into its parts. Purity is the main peak’s share of everything the detector saw, for that lot only."],
    ["Identity by mass spec", "Purity says how much of the sample is one compound; mass spectrometry confirms which compound it is, by its molecular weight."],
    ["Why the lab’s name matters", "A report should name the lab that ran it and the date. You can contact the lab to confirm a report is genuine."],
    ["Lyophilized, explained", "Lyophilized means freeze-dried: the material is supplied as a dry powder in a sealed vial, which keeps it stable in transit."],
    ["Storage basics", "Sealed vials keep best at −20 °C, dry and away from light. Note the arrival date and lot in your records."],
    ["Why cold-pack shipping", "Two-day cold packs keep temperature swings small in transit. Plan around weekends and holidays so packages don’t sit in a depot."],
    ["Match the report to the vial", "Check three things: product name, amount per vial and lot number. All three should agree between the report and what arrived."],
    ["What research use only means", "Research-use-only materials are for laboratory work. They are not for use in people or animals, and they are not medicines."],
    ["Why checkout asks for attestation", "Every order records the organization, the research use and a signed attestation. It is reviewed before anything is packed."],
    ["Purity versus identity", "A high purity number with the wrong identity is still the wrong compound. Look for both on every report."],
    ["Peaks and baselines", "On a chromatogram, the tall peak is the target compound and small peaks are impurities. A flat, clean baseline makes the reading more reliable."],
    ["ISO/IEC 17025, in one line", "It is the international standard for testing labs. Accreditation means an outside body checked the lab’s methods and records."],
    ["Amount per vial", "The amount on the label is the content per vial. Reports may list a measured value; small differences are normal and should be stated."],
    ["One lot, one report", "Lots can differ slightly, which is why each lot gets its own report. A report from an older lot doesn’t cover a newer one."],
    ["Keep the PDF", "Save each report with your lab notebook entry for that lot. It makes your records complete and easy to audit."],
    ["Volume for a lab", "Ordering regularly? An institutional quote covers volume pricing, purchase orders and lot reservations for research organizations."],
    ["Track without emails", "Your order number opens a status timeline on the tracking page: review, packing, shipping and delivery."],
    ["Compare side by side", "Tick Compare on up to three products to line up sizes, prices and lab data in one table."],
    ["Search faster", "Press ⌘K (or Ctrl K) anywhere to search products, lab reports and help pages."],
    ["Holiday cold chain", "The last 2-day ship date before the break is on this page. Orders after it ship when the lab reopens."],
    ["Read before you add", "Every product page shows its lab report before the Add button, so the documentation comes first."],
    ["Questions, answered", "Lab Desk answers store questions in seconds. For anything about use in people or animals, the answer is always no."],
    ["Our holiday hours", "The lab team takes a short break around Christmas and New Year. The calendar on this page shows the closed days."],
    ["Season’s greetings", "Thank you for a year of careful research. From all of us at the lab: happy holidays, and see you in 2027."]
  ];
  var SHIP = { last: new Date("2026-12-21T12:00:00-05:00"), closed: ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"], reopen: ["2026-12-28", "2027-01-04"], lastDay: "2026-12-21", lastNY: "2026-12-29" };
  function holiday() {
    var h = $("[data-holiday]"); if (!h) return;
    // countdown
    var cd = $("[data-countdown]");
    var tick = function () {
      var ms = SHIP.last - new Date();
      if (ms <= 0) { cd.innerHTML = '<div><b>Passed</b><span>Orders now ship after the break</span></div>'; return; }
      var d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5), mm = Math.floor(ms % 36e5 / 6e4), sc = Math.floor(ms % 6e4 / 1e3);
      cd.innerHTML = [[d, "days"], [hh, "hours"], [mm, "minutes"], [sc, "seconds"]].map(function (x) { return "<div><b>" + String(x[0]).padStart(2, "0") + "</b><span>" + x[1] + "</span></div>"; }).join("");
    };
    if (cd) { tick(); setInterval(tick, 1000); }
    // calendar
    var cal = $("[data-cal]");
    if (cal) {
      var y = 2026, m = 11, first = new Date(y, m, 1).getDay(), days = 31, today = new Date(), out = [];
      ["S", "M", "T", "W", "T", "F", "S"].forEach(function (d) { out.push('<span class="dow">' + d + "</span>"); });
      for (var i = 0; i < first; i++) out.push("<span></span>");
      for (var d = 1; d <= days; d++) {
        var iso = "2026-12-" + String(d).padStart(2, "0"), dow = new Date(y, m, d).getDay(), cls = "", tip = "Ships";
        if (dow === 0 || dow === 6) { cls = "wk"; tip = "Weekend"; }
        if (SHIP.closed.indexOf(iso) >= 0) { cls = "closed"; tip = "Lab closed"; }
        if (iso === SHIP.lastDay) { cls = "last"; tip = "Last 2-day ship before Christmas"; }
        if (iso === SHIP.lastNY) { cls = "last"; tip = "Last ship before New Year"; }
        if (SHIP.reopen.indexOf(iso) >= 0) { cls = "open"; tip = "Back open"; }
        var isToday = today.getFullYear() === y && today.getMonth() === m && today.getDate() === d;
        out.push('<span class="d ' + cls + (isToday ? " today" : "") + '" title="' + tip + '">' + d + "</span>");
      }
      cal.innerHTML = out.join("");
    }
    // advent: doors open up to today (all open after Dec 25, none before Dec 1)
    var grid = $("[data-advent]");
    if (grid) {
      var now = new Date(), opened = ls.get("vlc-advent", []);
      var openTo = now < new Date(2026, 11, 1) ? 0 : now > new Date(2026, 11, 25, 23, 59) ? 25 : now.getDate();
      if (now.getFullYear() > 2026) openTo = 25;
      grid.innerHTML = NOTES.map(function (n, i) {
        var day = i + 1, can = day <= openTo, was = opened.indexOf(day) >= 0;
        return '<button type="button" class="door' + (can ? " can" : "") + (was ? " was" : "") + (day === 25 ? " star" : "") + '" data-day="' + day + '"' + (can ? "" : ' aria-disabled="true"') +
          ' aria-label="December ' + day + (can ? ", " + n[0] : ", opens December " + day) + '"><span class="num">' + day + "</span><span class=\"lbl\">" + (can ? (was ? esc(n[0]) : "Open") : "Dec " + day) + "</span></button>";
      }).join("");
      $$(".door", grid).forEach(function (b) {
        b.addEventListener("click", function () {
          var day = +b.getAttribute("data-day");
          if (day > openTo) { VL.toast && VL.toast("This door opens on December " + day); return; }
          if (opened.indexOf(day) < 0) { opened.push(day); ls.set("vlc-advent", opened); b.classList.add("was"); $(".lbl", b).textContent = NOTES[day - 1][0]; }
          var m = $("[data-modal]");
          $("[data-modal-body]", m).innerHTML = '<div class="note-card"><span class="kicker">December ' + day + ' · lab note</span><h2>' + esc(NOTES[day - 1][0]) + "</h2><p>" + esc(NOTES[day - 1][1]) + '</p><p class="tiny">For laboratory research use only.</p>' +
            (day < openTo ? '<button class="btn ghost sm" type="button" data-next-door="' + (day + 1) + '">Next note →</button>' : "") + "</div>";
          var nx = $("[data-next-door]", m);
          if (nx) nx.addEventListener("click", function () { VL.closeLayers && VL.closeLayers(true); setTimeout(function () { var nb = $('.door[data-day="' + nx.getAttribute("data-next-door") + '"]'); if (nb) nb.click(); }, 120); });
          m.classList.add("show"); $("[data-scrim]").classList.add("show"); document.body.style.overflow = "hidden";
          if (day === 25) FX.confetti();
        });
      });
      var c = $("[data-advent-count]"); if (c) c.textContent = openTo;
    }
    // count up
    var nums = $$("[data-count-to]");
    if (nums.length && "IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return; io.unobserve(e.target);
          var el = e.target, to = parseFloat(el.getAttribute("data-count-to")), dec = (el.getAttribute("data-count-to").split(".")[1] || "").length, t0 = performance.now(), suf = el.getAttribute("data-suffix") || "";
          (function step(now) { var k = Math.min(1, (now - t0) / 1100), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = v.toFixed(dec) + suf; if (k < 1 && !REDUCED) requestAnimationFrame(step); else el.textContent = to.toFixed(dec) + suf; })(t0);
        });
      }, { threshold: .4 });
      nums.forEach(function (n) { io.observe(n); });
    }
  }

  function tourLinks() { $$("[data-tour]").forEach(function (b) { b.addEventListener("click", function (e) { e.preventDefault(); tourStart(); }); }); }

  document.addEventListener("DOMContentLoaded", function () {
    intro(); snow(); highlight(); holiday(); tourLinks();
    setTimeout(deskTalk, 0);
    if (/[?&]done=/.test(location.search) && $("[data-checkout]")) afterIntro(function () { setTimeout(FX.confetti, 300); });
  });
})();
