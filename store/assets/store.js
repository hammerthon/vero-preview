/* Vero Labs concept store v2 (PepScrub): research-use gate, cart drawer, quick view, compare, search palette,
   recently viewed, tabs, lab-report explainer, demo checkout, tracking and quote form.
   Demo only: nothing leaves the browser. Cart, orders and lists live in localStorage. */
(function () {
  "use strict";
  var VL = window.VL || { products: [] };
  var ROOT = document.documentElement.getAttribute("data-root") || "./";
  VL.products.forEach(function (p) { p.vial = String(p.vial).split("{R}").join(ROOT); });
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var money = function (n) { return "$" + n.toFixed(2); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var IC = VL.icons || {};
  var bySku = {}, bySlug = {};
  VL.products.forEach(function (p) { bySlug[p.slug] = p; p.sizes.forEach(function (s) { bySku[s.sku] = { p: p, s: s }; }); });
  VL.bySku = bySku; VL.bySlug = bySlug; VL.money = money; VL.esc = esc;
  var firstLive = function (p) { return p.sizes.filter(function (s) { return s.coa; })[0]; };
  VL.firstLive = firstLive;

  /* ---------- toast ---------- */
  var toastT;
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }
  VL.toast = toast;

  /* ---------- overlays (drawer, modal, palette) ---------- */
  var scrim, lastFocus = null;
  function openLayer(el) {
    lastFocus = document.activeElement;
    closeLayers(true);
    scrim.classList.add("show"); el.classList.add("show");
    document.body.style.overflow = "hidden";
    setTimeout(function () { var f = el.querySelector("input,button,a,[tabindex]"); (f || el).focus({ preventScroll: true }); }, 60);
  }
  function closeLayers(keepFocus) {
    $$(".drawer.show,.modal.show,.palette.show").forEach(function (x) { x.classList.remove("show"); });
    if (scrim) scrim.classList.remove("show");
    document.body.style.overflow = "";
    if (!keepFocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  VL.closeLayers = closeLayers;

  /* ---------- research-use gate ---------- */
  function gate() {
    var g = $("#gate"); if (!g) return;
    var ok = false;
    try { ok = localStorage.getItem("vero_demo_gate") === "ok"; } catch (e) {}
    if (/[?&]gate=skip/.test(location.search)) ok = true;
    if (ok) { g.hidden = true; return; }
    g.hidden = false;
    var boxes = $$("input[type=checkbox]", g), go = $("[data-gate-go]", g);
    var focusGate = function () { if (!g.hidden && boxes[0]) boxes[0].focus({ preventScroll: true }); };
    if (document.querySelector(".intro")) document.addEventListener("vl:intro-done", focusGate, { once: true }); else setTimeout(focusGate, 50);
    var sync = function () { go.disabled = !boxes.every(function (b) { return b.checked; }); };
    boxes.forEach(function (b) { b.addEventListener("change", sync); });
    sync();
    go.addEventListener("click", function () { try { localStorage.setItem("vero_demo_gate", "ok"); } catch (e) {} g.hidden = true; document.dispatchEvent(new CustomEvent("vl:gate-ok")); });
  }

  /* ---------- cart ---------- */
  function cart() { return store.get("vlc-cart", []).filter(function (l) { return bySku[l.sku]; }); }
  function saveCart(c) { store.set("vlc-cart", c); paintCount(); renderDrawer(); document.dispatchEvent(new CustomEvent("vl:cart")); }
  function totals(c) {
    var sub = c.reduce(function (t, l) { return t + bySku[l.sku].s.price * l.qty; }, 0);
    var ship = sub === 0 || sub >= VL.freeShipOver ? 0 : VL.flatShip;
    return { sub: sub, ship: ship, total: sub + ship, items: c.reduce(function (t, l) { return t + l.qty; }, 0) };
  }
  function add(sku, qty, openDrawer) {
    var c = cart(), hit = c.filter(function (l) { return l.sku === sku; })[0];
    if (hit) hit.qty = Math.min(20, hit.qty + qty); else c.push({ sku: sku, qty: qty });
    saveCart(c);
    var x = bySku[sku];
    if (openDrawer) openCart();
    else if (window.VLDesk && VLDesk.say && !store.get("vlc-shot", false)) document.dispatchEvent(new CustomEvent("vl:added", { detail: { sku: sku } }));
    else toast("Added " + x.p.name + " " + x.s.label + " to your cart");
  }
  function paintCount() {
    var n = totals(cart()).items;
    $$("[data-count]").forEach(function (el) { el.textContent = n; el.setAttribute("data-n", n); });
  }
  function shipBar(t) {
    if (!t.sub) return "";
    var left = VL.freeShipOver - t.sub, pct = Math.min(100, t.sub / VL.freeShipOver * 100);
    return '<div class="tiny" style="color:var(--ink-2)">' + (left > 0 ? "Free shipping on orders over " + money(VL.freeShipOver) + " · " + money(left) + " to go" : "Free 2-day cold-pack shipping") +
      '</div><div class="ship-bar"><i style="width:' + pct.toFixed(0) + '%"></i></div>';
  }
  function lineHTML(l, compact) {
    var x = bySku[l.sku];
    return '<div class="line"><div class="art">' + x.p.vial + '</div><div><h3>' + esc(x.p.name) + ' · ' + esc(x.s.label) + '</h3>' +
      '<div class="coa-line">' + IC.doc + ' HPLC ' + x.s.purity + '% · report on file</div>' +
      '<div class="tiny">' + money(x.s.price) + ' each</div></div><div class="end"><div class="qty" style="height:38px"><button type="button" aria-label="One less" data-q="-1" data-sku="' + l.sku + '">−</button><input aria-label="Quantity" value="' + l.qty + '" readonly><button type="button" aria-label="One more" data-q="1" data-sku="' + l.sku + '">+</button></div>' +
      '<b class="price">' + money(x.s.price * l.qty) + '</b><button class="rm" type="button" data-rm="' + l.sku + '">Remove</button></div></div>';
  }
  function wireLines(host, after) {
    $$("[data-q]", host).forEach(function (b) {
      b.addEventListener("click", function () {
        var cc = cart(), sku = b.getAttribute("data-sku");
        cc.forEach(function (l) { if (l.sku === sku) l.qty = Math.max(1, Math.min(20, l.qty + parseInt(b.getAttribute("data-q"), 10))); });
        saveCart(cc); if (after) after();
      });
    });
    $$("[data-rm]", host).forEach(function (b) {
      b.addEventListener("click", function () { saveCart(cart().filter(function (l) { return l.sku !== b.getAttribute("data-rm"); })); if (after) after(); });
    });
  }
  function renderDrawer() {
    var body = $("[data-drawer-body]"), foot = $("[data-drawer-foot]"); if (!body) return;
    var c = cart(), t = totals(c);
    if (!c.length) {
      body.innerHTML = '<div class="empty"><b>Your cart is empty</b><p class="small">Every product page shows its lab report before you add it.</p><p style="margin-top:14px"><a class="btn pri" href="' + ROOT + 'shop/">Explore the catalog</a></p></div>';
      foot.innerHTML = ""; return;
    }
    body.innerHTML = c.map(function (l) { return lineHTML(l, true); }).join("");
    foot.innerHTML = shipBar(t) + '<div class="sum" style="box-shadow:none;border:0;padding:0"><div class="r"><span>Subtotal</span><b>' + money(t.sub) + '</b></div><div class="r"><span>Shipping</span><b>' + (t.ship ? money(t.ship) : "Free") + '</b></div></div>' +
      '<a class="btn pri block" href="' + ROOT + 'checkout/">Research-use checkout</a><a class="btn ghost block" href="' + ROOT + 'cart/">View cart</a><p class="tiny"><a href="' + ROOT + 'quote/?cart=1" data-cart-quote>Buying in volume? Turn this cart into a quote request</a></p><p class="tiny">Demo store: no payment is taken and nothing ships.</p>';
    wireLines(body);
  }
  function openCart() { var d = $("[data-drawer]"); if (!d) return; renderDrawer(); openLayer(d); }
  VL.cart = { all: cart, add: add, totals: totals, open: openCart };

  /* ---------- quick view ---------- */
  function sizePicker(p, name) {
    var f = firstLive(p);
    return '<div class="sizes" role="radiogroup" aria-label="Size">' + p.sizes.map(function (s) {
      return '<label><input type="radio" name="' + name + '" value="' + s.sku + '"' + (s === f ? " checked" : "") + (s.coa ? "" : " disabled") + '><b>' + esc(s.label) + '</b><span>' + (s.coa ? money(s.price) : "Lab report pending") + "</span>" + (s.coa ? "<em>" + money(s.per_mg) + " per mg</em>" : "") + "</label>";
    }).join("") + "</div>";
  }
  function quickView(slug) {
    var p = bySlug[slug], m = $("[data-modal]"); if (!p || !m) return;
    var f = firstLive(p);
    $("[data-modal-body]", m).innerHTML = '<div class="qv-in"><div class="gallery">' + p.vial + '</div><div class="side"><span class="kicker">' + esc(p.groupName) + '</span><h2>' + esc(p.name) + '</h2><p class="muted small">' + esc(p.identity.charAt(0).toUpperCase() + p.identity.slice(1)) + '.</p>' +
      sizePicker(p, "qv-size") +
      (f ? '<div class="report" style="margin-top:10px;box-shadow:none"><div class="coa-line">' + IC.doc + ' <span data-qv-coa>' + esc(f.lab) + " · HPLC purity " + f.purity + '%</span></div></div><div class="buy"><button class="btn pri" type="button" data-qv-add>Add to cart · <span data-qv-price>' + money(f.price) + '</span></button></div>'
        : '<p class="note">Held until its lab report is posted.</p>') +
      '<p style="margin-top:12px"><a class="small" href="' + ROOT + 'p/' + p.slug + '/">Full details and lab report →</a></p><div class="ruo">' + (IC.shield || "") + '<span>For laboratory research use only. Not for human or veterinary use.</span></div></div></div>';
    var cur = function () { var r = $("input[name=qv-size]:checked", m); return r ? r.value : null; };
    $$("input[name=qv-size]", m).forEach(function (r) {
      r.addEventListener("change", function () { var x = bySku[cur()]; $("[data-qv-price]", m).textContent = money(x.s.price); $("[data-qv-coa]", m).textContent = x.s.lab + " · HPLC purity " + x.s.purity + "%"; });
    });
    var b = $("[data-qv-add]", m);
    if (b) b.addEventListener("click", function () { var s = cur(); if (s) { closeLayers(true); add(s, 1, true); } });
    openLayer(m);
  }
  VL.quickView = quickView;

  /* ---------- compare (up to 3): catalog checkboxes, product-page toggle, compare bar and the compare page ---------- */
  var CMP_MAX = 3;
  function cmpList() { return store.get("vlc-cmp", []).filter(function (s) { return bySlug[s]; }); }
  function cmpURL(slugs) { return ROOT + "compare/?p=" + slugs.join(","); }
  function cmpToggle(slug) {
    var l = cmpList(), i = l.indexOf(slug);
    if (i >= 0) l.splice(i, 1);
    else { if (l.length >= CMP_MAX) { toast("Compare up to three products"); return false; } l.push(slug); }
    store.set("vlc-cmp", l); paintCmp(); return true;
  }
  function paintCmp() {
    var l = cmpList(), bar = $("[data-cmpbar]");
    $$("[data-cmp]").forEach(function (c) { c.checked = l.indexOf(c.getAttribute("data-cmp")) >= 0; });
    $$("[data-pdp-cmp]").forEach(function (b) {
      var on = l.indexOf(b.getAttribute("data-pdp-cmp")) >= 0;
      b.setAttribute("aria-pressed", on ? "true" : "false");
      var t = $("span", b); if (t) t.textContent = on ? "In compare ✓" : "Add to compare";
    });
    if (!bar) return;
    bar.classList.toggle("show", l.length > 0 && !$("[data-compare-page]"));
    $("[data-cmpbar-txt]", bar).textContent = l.length + " of 3 selected" + (l.length < 2 ? " · pick another" : "");
    $("[data-cmp-open]", bar).disabled = l.length < 2;
  }
  function cmpRows(ps) {
    var live = function (p) { return p.sizes.filter(function (s) { return s.coa; }); };
    var all = []; ps.forEach(function (p) { live(p).forEach(function (s) { all.push(s); }); });
    var minPer = all.length ? Math.min.apply(null, all.map(function (s) { return s.per_mg; })) : 0;
    var maxPur = all.length ? Math.max.apply(null, all.map(function (s) { return parseFloat(s.purity); })) : 0;
    var multi = all.length > 1, R = function (p) { return p.ref || {}; };
    var badge = function (t) { return ' <span class="best">' + t + "</span>"; };
    return [
      ["Type", function (p) { return esc(p.groupName); }],
      ["Identity", function (p) { return esc(p.identity.charAt(0).toUpperCase() + p.identity.slice(1)); }],
      ["Sizes", function (p) { return p.sizes.map(function (s) { return esc(s.label) + (s.coa ? "" : ' <span class="held">held</span>'); }).join("<br>"); }],
      ["Price", function (p) { return live(p).map(function (s) { return esc(s.label) + ": " + money(s.price); }).join("<br>") || "—"; }],
      ["Price per mg", function (p) { return live(p).map(function (s) { return esc(s.label) + ": " + money(s.per_mg) + (multi && s.per_mg === minPer ? badge("Lowest") : ""); }).join("<br>") || "—"; }],
      ["HPLC purity", function (p) { return live(p).map(function (s) { return esc(s.label) + ": " + s.purity + "%" + (multi && parseFloat(s.purity) === maxPur ? badge("Highest") : ""); }).join("<br>") || "Report pending"; }],
      ["Lab report", function (p) { return live(p).map(function (s) { return '<a href="' + s.coa + '" target="_blank" rel="noopener">' + esc(s.label) + " PDF</a>"; }).join("<br>") || "—"; }],
      ["Testing lab", function (p) { var f = firstLive(p); return f ? esc(f.lab) : "—"; }],
      ["Report status", function (p) { var n = live(p).length, t = p.sizes.length; return n === t ? "Every size on file" : n + " of " + t + " sizes on file, the rest held"; }],
      ["Contains", function (p) { return R(p).contains ? esc(R(p).contains.join(", ")) : (p.group === "blend" ? "Per the lab report" : "Single compound"); }],
      ["Molecular formula", function (p) { return R(p).formula ? esc(R(p).formula) : "On the lot’s report"; }],
      ["Molecular weight", function (p) { return R(p).mw ? esc(R(p).mw) + " g/mol" : "On the lot’s report"; }],
      ["CAS number", function (p) { return R(p).cas ? esc(R(p).cas) : "On the lot’s report"; }],
      ["Length", function (p) { return R(p).length ? R(p).length + " amino acids" : "—"; }],
      ["Form", function () { return "Lyophilized powder, sealed vial"; }],
      ["Storage", function () { return "−20 °C, dry, protected from light"; }],
      ["Shipping", function () { return "2-day cold pack, US only"; }]
    ];
  }
  function compareTable(slugs) {
    var ps = slugs.map(function (s) { return bySlug[s]; }).filter(Boolean), rows = cmpRows(ps);
    return '<div class="cmp-scroll"><table class="cmp-table big"><thead><tr><th scope="col"><span class="tiny">' + ps.length + " products</span></th>" +
      ps.map(function (p) {
        var f = firstLive(p);
        return '<th scope="col"><div class="ch"><a class="cv" href="' + ROOT + "p/" + p.slug + '/" tabindex="-1" aria-hidden="true">' + p.vial + '</a><div><a href="' + ROOT + "p/" + p.slug + '/">' + esc(p.name) + '</a><span class="tiny">' + (f ? "from " + money(f.price) : "Held") + '</span></div><button class="x" type="button" data-cmp-rm="' + p.slug + '" aria-label="Remove ' + esc(p.name) + '">×</button></div></th>';
      }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        var cells = ps.map(r[1]), same = ps.length > 1 && cells.every(function (c) { return c === cells[0]; });
        return "<tr" + (same ? " data-same" : "") + '><th scope="row">' + r[0] + "</th>" + cells.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>";
      }).join("") +
      '<tr class="acts"><th scope="row"><span class="sr">Add to cart</span></th>' + ps.map(function (p) {
        var f = firstLive(p);
        return "<td>" + (f ? '<button class="btn pri sm" type="button" data-cmp-add="' + f.sku + '">Add ' + esc(f.label) + "</button>" : '<a class="btn ghost sm" href="' + ROOT + "p/" + p.slug + '/">View</a>') + "</td>";
      }).join("") + "</tr></tbody></table></div>";
  }
  var SUGGEST = [["TB-500, BPC-157 and KPV", ["tb-500", "bpc-157", "kpv"]], ["Tesamorelin and MOTS-c", ["tesamorelin", "mots-c"]], ["The two blends", ["klow-blend", "glow-blend"]]];
  function comparePage() {
    var host = $("[data-compare-page]"); if (!host) return;
    var q = (location.search.match(/[?&]p=([a-z0-9,+-]+)/i) || [])[1];
    var sel = (q ? q.toLowerCase().split(",") : cmpList()).filter(function (x, i, a) { return bySlug[x] && a.indexOf(x) === i; }).slice(0, CMP_MAX);
    var diff = $("[data-cmp-diff]");
    function paint() {
      store.set("vlc-cmp", sel); paintCmp();
      $$("[data-pick]").forEach(function (b) { b.setAttribute("aria-pressed", sel.indexOf(b.getAttribute("data-pick")) >= 0 ? "true" : "false"); });
      try { history.replaceState(null, "", sel.length ? "?p=" + sel.join(",") : location.pathname); } catch (e) {}
      if (sel.length < 2) {
        host.innerHTML = '<div class="cmp-empty"><b>' + (sel.length ? "Pick one or two more products above." : "Pick two or three products above.") + '</b><p class="small">Or start with a suggested set:</p><div class="dacts">' +
          SUGGEST.map(function (x, i) { return '<button type="button" data-sug="' + i + '">' + esc(x[0]) + "</button>"; }).join("") + "</div></div>";
        $$("[data-sug]", host).forEach(function (b) { b.addEventListener("click", function () { sel = SUGGEST[+b.getAttribute("data-sug")][1].slice(); paint(); }); });
        return;
      }
      host.innerHTML = compareTable(sel);
      host.classList.toggle("only-diff", !!(diff && diff.checked));
      $$("[data-cmp-rm]", host).forEach(function (b) { b.addEventListener("click", function () { sel = sel.filter(function (x) { return x !== b.getAttribute("data-cmp-rm"); }); paint(); }); });
      $$("[data-cmp-add]", host).forEach(function (b) { b.addEventListener("click", function () { add(b.getAttribute("data-cmp-add"), 1, true); }); });
    }
    $$("[data-pick]").forEach(function (b) {
      b.addEventListener("click", function () {
        var x = b.getAttribute("data-pick"), i = sel.indexOf(x);
        if (i >= 0) sel.splice(i, 1);
        else if (sel.length >= CMP_MAX) { toast("Compare up to three products. Remove one first."); return; }
        else sel.push(x);
        paint();
      });
    });
    if (diff) diff.addEventListener("change", function () { host.classList.toggle("only-diff", diff.checked); });
    var cp = $("[data-cmp-copy]"), pr = $("[data-cmp-print]"), ak = $("[data-cmp-ask]");
    if (cp) cp.addEventListener("click", function () {
      var u = location.href, ok = function () { toast("Link copied"); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, function () { window.prompt("Copy this link", u); });
      else window.prompt("Copy this link", u);
    });
    if (pr) pr.addEventListener("click", function () { window.print(); });
    if (ak) ak.addEventListener("click", function () {
      if (!window.VLDesk) return;
      if (sel.length < 2) VLDesk.ask("How does compare work?");
      else VLDesk.ask("compare " + sel.map(function (x) { return bySlug[x].name; }).join(" and "));
    });
    paint();
  }
  function openCompare(slugs) { var l = (slugs && slugs.length ? slugs : cmpList()); location.href = cmpURL(l); }
  VL.compare = openCompare; VL.compareTable = compareTable; VL.cmpToggle = cmpToggle;
  function wireCompare() {
    $$("[data-cmp]").forEach(function (c) {
      c.addEventListener("change", function () {
        var l = cmpList(), s = c.getAttribute("data-cmp"), i = l.indexOf(s);
        if (c.checked && i < 0) { if (l.length >= CMP_MAX) { c.checked = false; toast("Compare up to three products"); return; } l.push(s); }
        if (!c.checked && i >= 0) l.splice(i, 1);
        store.set("vlc-cmp", l); paintCmp();
      });
    });
    $$("[data-pdp-cmp]").forEach(function (b) {
      b.addEventListener("click", function () {
        var slug = b.getAttribute("data-pdp-cmp"), was = cmpList().indexOf(slug) >= 0;
        if (cmpToggle(slug)) toast(was ? "Removed from compare" : "Added to compare. Pick another product to see them side by side.");
      });
    });
    var o = $("[data-cmp-open]"), x = $("[data-cmp-clear]");
    if (o) o.addEventListener("click", function () { openCompare(); });
    if (x) x.addEventListener("click", function () { store.set("vlc-cmp", []); paintCmp(); });
    paintCmp();
  }

  /* ---------- search palette ---------- */
  var PAGES = [["Catalog", "All products and sizes", "shop/"], ["Lab reports", "Every report in one place", "coa/"], ["Track an order", "Status by order number", "track/"],
    ["Institutional quotes", "Volume pricing for research organizations", "quote/"], ["Shipping", "US only, 2-day cold pack", "policies/#shipping"], ["Returns", "Damaged in transit", "policies/#returns"],
    ["Compare", "Products side by side, with price per mg", "compare/"], ["Terms of sale", "Research-use conditions", "policies/#terms"], ["Privacy", "No advertising pixels", "policies/#privacy"], ["Contact", "Talk to the team", "contact/"], ["Cart", "Your cart", "cart/"]];
  var palSel = 0;
  function searchItems(q) {
    q = q.trim().toLowerCase();
    var hit = function (t) { return !q || t.toLowerCase().indexOf(q) >= 0; };
    var prods = VL.products.filter(function (p) { return hit(p.name + " " + p.aliases.join(" ") + " " + p.groupName + " " + p.sizes.map(function (s) { return s.label; }).join(" ")); });
    var reps = [];
    VL.products.forEach(function (p) { p.sizes.forEach(function (s) { if (s.coa && (hit(p.name + " " + s.label + " lab report coa") || (q && "lab report coa certificate".indexOf(q) >= 0))) reps.push({ p: p, s: s }); }); });
    var pages = PAGES.filter(function (x) { return hit(x[0] + " " + x[1]); });
    return { prods: prods.slice(0, 6), reps: reps.slice(0, 5), pages: pages.slice(0, 5) };
  }
  function renderPalette() {
    var q = $("[data-palette-q]").value, r = searchItems(q), out = [];
    if (r.prods.length) out.push('<div class="gh">Products</div>' + r.prods.map(function (p) { var f = firstLive(p); return '<a role="option" href="' + ROOT + "p/" + p.slug + '/">' + p.vial + '<div><b>' + esc(p.name) + '</b><span>' + esc(p.groupName) + " · " + (f ? "from " + money(f.price) + " · lab report " + f.purity + "%" : "held, report pending") + "</span></div></a>"; }).join(""));
    if (r.reps.length) out.push('<div class="gh">Lab reports</div>' + r.reps.map(function (x) { return '<a role="option" href="' + x.s.coa + '" target="_blank" rel="noopener"><span class="ic">' + IC.doc + '</span><div><b>' + esc(x.p.name) + " · " + esc(x.s.label) + '</b><span>' + esc(x.s.lab) + " · HPLC " + x.s.purity + "% · PDF</span></div></a>"; }).join(""));
    if (r.pages.length) out.push('<div class="gh">Help and pages</div>' + r.pages.map(function (x) { return '<a role="option" href="' + ROOT + x[2] + '"><span class="ic">' + IC.arrow + '</span><div><b>' + esc(x[0]) + "</b><span>" + esc(x[1]) + "</span></div></a>"; }).join(""));
    if (!out.length) out.push('<p class="tiny" style="padding:14px">Nothing matches “' + esc(q) + '”. Try a product name, “lab report” or “shipping”.</p>');
    $("[data-palette-res]").innerHTML = out.join("");
    palSel = 0; markSel();
  }
  function markSel() { $$("[data-palette-res] a").forEach(function (a, i) { a.setAttribute("aria-selected", i === palSel ? "true" : "false"); if (i === palSel) a.scrollIntoView({ block: "nearest" }); }); }
  function openPalette() { var p = $("[data-palette]"); if (!p) return; $("[data-palette-q]").value = ""; renderPalette(); openLayer(p); }
  VL.search = openPalette;
  function wirePalette() {
    var q = $("[data-palette-q]"); if (!q) return;
    q.addEventListener("input", renderPalette);
    q.addEventListener("keydown", function (e) {
      var items = $$("[data-palette-res] a");
      if (e.key === "ArrowDown") { e.preventDefault(); palSel = Math.min(items.length - 1, palSel + 1); markSel(); }
      if (e.key === "ArrowUp") { e.preventDefault(); palSel = Math.max(0, palSel - 1); markSel(); }
      if (e.key === "Enter" && items[palSel]) { e.preventDefault(); items[palSel].click(); }
    });
    $$("[data-search]").forEach(function (b) { b.addEventListener("click", openPalette); });
    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); openPalette(); }
      else if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openPalette(); }
      if (e.key === "Escape") closeLayers();
    });
  }

  /* ---------- catalog: filters, sort, quick view, add ---------- */
  function wireCatalog() {
    $$("[data-add]").forEach(function (b) { b.addEventListener("click", function () { add(b.getAttribute("data-add"), 1, false); }); });
    $$("[data-qv]").forEach(function (b) { b.addEventListener("click", function () { quickView(b.getAttribute("data-qv")); }); });
    var bar = $("[data-filters]");
    if (bar) $$("button", bar).forEach(function (b) {
      b.addEventListener("click", function () {
        $$("button", bar).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
        var g = b.getAttribute("data-g");
        $$("[data-grid] [data-group]").forEach(function (c) { c.hidden = g !== "all" && c.getAttribute("data-group") !== g; });
      });
    });
    var sort = $("[data-sort]"), grid = $("[data-grid]");
    if (sort && grid) sort.addEventListener("change", function () {
      var cards = $$("[data-grid] > .card"), v = sort.value;
      cards.sort(function (a, b) {
        if (v === "az") return a.getAttribute("data-name").localeCompare(b.getAttribute("data-name"));
        var pa = parseFloat(a.getAttribute("data-price")), pb = parseFloat(b.getAttribute("data-price"));
        var ha = pa >= 9999, hb = pb >= 9999;            // held products (no posted report) always sort last
        if (ha !== hb) return ha ? 1 : -1;
        return v === "lo" ? pa - pb : pb - pa;
      });
      cards.forEach(function (c) { grid.appendChild(c); });
    });
  }

  /* ---------- recently viewed ---------- */
  function recent() {
    var pdp = $("[data-pdp]"), l = store.get("vlc-recent", []);
    if (pdp) { var s = pdp.getAttribute("data-slug"); l = [s].concat(l.filter(function (x) { return x !== s; })).slice(0, 6); store.set("vlc-recent", l); }
    var box = $("[data-recent]"); if (!box) return;
    l = l.filter(function (s) { return bySlug[s]; });
    if (!l.length) return;
    $("[data-recent-row]", box).innerHTML = l.map(function (s) { var p = bySlug[s]; return '<a href="' + ROOT + "p/" + s + '/">' + p.vial + esc(p.name) + "</a>"; }).join("");
    box.hidden = false;
  }

  /* ---------- product page: sizes, qty, tabs, sticky bar ---------- */
  function wirePDP() {
    var pdp = $("[data-pdp]"); if (!pdp) return;
    var qty = $("[data-qty]", pdp), price = $("[data-price]", pdp), btn = $("[data-pdp-add]", pdp);
    var cur = function () { var r = $("input[name=size]:checked", pdp); return r ? r.value : null; };
    var sync = function () {
      var sku = cur(); if (!btn) return;
      if (!sku) { btn.disabled = true; return; }
      btn.disabled = false; price.textContent = money(bySku[sku].s.price);
      var sp = $("[data-sticky-price]"); if (sp) sp.textContent = bySku[sku].s.label + " · " + money(bySku[sku].s.price);
      $$("[data-coa-for]", pdp).forEach(function (el) { el.hidden = el.getAttribute("data-coa-for") !== sku; });
    };
    $$("input[name=size]", pdp).forEach(function (r) { r.addEventListener("change", sync); });
    $$("[data-step]", pdp).forEach(function (b) {
      b.addEventListener("click", function () { qty.value = Math.max(1, Math.min(20, (parseInt(qty.value, 10) || 1) + parseInt(b.getAttribute("data-step"), 10))); });
    });
    var doAdd = function () { var s = cur(); if (s) add(s, Math.max(1, Math.min(20, parseInt(qty.value, 10) || 1)), true); };
    if (btn) btn.addEventListener("click", doAdd);
    var sa = $("[data-sticky-add]"); if (sa) sa.addEventListener("click", doAdd);
    sync();
    var ask = $("[data-ask-product]");
    if (ask) ask.addEventListener("click", function () { if (window.VLDesk) VLDesk.open(); });
    var sticky = $("[data-sticky]"), buy = $("[data-buy]");
    if (sticky && buy && "IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { var show = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; sticky.classList.toggle("show", show); document.body.classList.toggle("has-sticky", show); }).observe(buy);
    }
  }
  function wireTabs() {
    $$("[data-tabs]").forEach(function (tabs) {
      var host = tabs.parentNode;
      $$("[data-tab]", tabs).forEach(function (t) {
        t.addEventListener("click", function () {
          $$("[data-tab]", tabs).forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); });
          $$("[data-pane]", host).forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== t.getAttribute("data-tab"); });
        });
      });
    });
  }

  /* ---------- lab report explainer ---------- */
  var TAPS = {
    "1": ["Start with the lot number", "It ties the report to the vials that ship. The same lot number appears on the report and on your packing paperwork."],
    "2": ["HPLC purity", "The share of the sample that is the target compound in the lab’s chromatography run, read from the main peak. It applies to that lot only."],
    "3": ["Identity by mass spec", "Mass spectrometry checks the molecule’s weight, which confirms the vial holds the compound on the label."],
    "4": ["Testing lab and date", "Who ran the test and when. Look for a named lab and a recent date; you can contact the lab to confirm the report."]
  };
  function wireExplainer() {
    var ex = $("[data-explain]"); if (!ex) return;
    $$("[data-tap]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-tap"), t = TAPS[k];
        ex.innerHTML = "<b>" + t[0] + "</b><p>" + t[1] + "</p>";
        $$("[data-tap]").forEach(function (x) { x.setAttribute("aria-pressed", x.getAttribute("data-tap") === k ? "true" : "false"); });
      });
    });
  }

  /* ---------- lab reports page ---------- */
  function coaPage() {
    var q = $("[data-coa-q]"), fl = $("[data-coa-filter]"); if (!q) return;
    var status = "all";
    var apply = function () {
      var v = q.value.trim().toLowerCase();
      $$("[data-coa-row]").forEach(function (r) { r.hidden = (v && r.getAttribute("data-coa-row").indexOf(v) < 0) || (status !== "all" && r.getAttribute("data-status") !== status); });
    };
    q.addEventListener("input", apply);
    if (fl) $$("button", fl).forEach(function (b) {
      b.addEventListener("click", function () { $$("button", fl).forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); }); status = b.getAttribute("data-s"); apply(); });
    });
  }

  /* ---------- cart page ---------- */
  function cartPage() {
    var host = $("[data-cart]"); if (!host) return;
    var paint = function () {
      var c = cart(), t = totals(c);
      if (!c.length) { host.innerHTML = '<div class="empty"><b>Your cart is empty</b><p class="small">Every product page shows its lab report before you add it.</p><p style="margin-top:14px"><a class="btn pri" href="' + ROOT + 'shop/">Explore the catalog</a></p></div>'; return; }
      host.innerHTML = '<div class="two"><div class="list">' + c.map(function (l) { return lineHTML(l); }).join("") + '</div><aside class="sum">' + shipBar(t) +
        '<div class="r"><span>Subtotal</span><b>' + money(t.sub) + '</b></div><div class="r"><span>Shipping (US only, 2-day cold pack)</span><b>' + (t.ship ? money(t.ship) : "Free") + '</b></div>' +
        '<div class="r t"><span>Total</span><span>' + money(t.total) + '</span></div><a class="btn pri block" href="' + ROOT + 'checkout/">Research-use checkout</a><a class="btn ghost block" href="' + ROOT + 'quote/?cart=1" data-cart-quote>Request a volume quote for this cart</a><p class="tiny">Demo store: no payment is taken and nothing ships.</p></aside></div>';
      wireLines(host, paint);
    };
    paint();
    document.addEventListener("vl:cart", paint);
  }

  /* ---------- checkout (demo) ---------- */
  function checkout() {
    var host = $("[data-checkout]"); if (!host) return;
    var step = 1, data = store.get("vlc-buyer", {});
    var c = cart();
    var m = location.search.match(/[?&]done=([A-Z0-9-]+)/);
    if (m) { return confirmation(m[1]); }
    if (!c.length) { host.innerHTML = '<div class="empty"><b>Your cart is empty</b><p style="margin-top:14px"><a class="btn pri" href="' + ROOT + 'shop/">Explore the catalog</a></p></div>'; return; }
    var demo = { name: "Dr. Sam Rivera", org: "Example University, Dept. of Biochemistry", role: "Principal investigator", email: "lab@example.edu",
      use: "In vitro assay development", addr: "100 Example Science Dr, Lab 214", city: "Madison", state: "WI", zip: "53706" };
    function field(id, label, type, hint, opts) {
      var v = esc(data[id] || "");
      if (opts) return '<div class="f"><label for="ck-' + id + '">' + label + '</label><select id="ck-' + id + '" data-f="' + id + '" required><option value="">Choose…</option>' + opts.map(function (o) { return "<option" + (data[id] === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>" + (hint ? '<span class="hint">' + hint + "</span>" : "") + "</div>";
      return '<div class="f"><label for="ck-' + id + '">' + label + '</label><input id="ck-' + id + '" data-f="' + id + '" type="' + (type || "text") + '" value="' + v + '" required>' + (hint ? '<span class="hint">' + hint + "</span>" : "") + "</div>";
    }
    function stepsBar() {
      return '<div class="steps"><span class="' + (step > 1 ? "done" : "on") + '">1 · Research buyer</span><span class="' + (step > 2 ? "done" : step === 2 ? "on" : "") + '">2 · Attestation</span><span class="' + (step === 3 ? "on" : "") + '">3 · Review</span></div>';
    }
    function summary() {
      var t = totals(c);
      return '<aside class="sum"><b style="font:400 22px var(--serif)">Order summary</b>' + c.map(function (l) { var x = bySku[l.sku]; return '<div class="r"><span>' + l.qty + " × " + esc(x.p.name) + " " + esc(x.s.label) + "</span><span>" + money(x.s.price * l.qty) + "</span></div>"; }).join("") +
        '<div class="r"><span>Shipping</span><span>' + (t.ship ? money(t.ship) : "Free") + '</span></div><div class="r t"><span>Total</span><span>' + money(t.total) + "</span></div></aside>";
    }
    function paint() {
      var body = "";
      if (step === 1) {
        body = '<div class="form panel"><p class="small muted">Every order is qualified as a research purchase. Use your organization’s details. <b>This is a demo: don’t enter real personal data.</b></p><p><button type="button" class="btn ghost sm" data-demo>Fill demo details</button></p>' +
          '<div class="f2">' + field("name", "Full name") + field("org", "Organization or lab", "text", "University, company or independent lab") + "</div>" +
          '<div class="f2">' + field("role", "Your role") + field("email", "Work email", "email") + "</div>" +
          field("use", "Research use", null, "Shown on the invoice and packing slip", ["In vitro assay development", "Analytical reference standard", "Method development and validation", "Cell-culture research", "Other laboratory research"]) +
          field("addr", "Shipping address (organization)", "text", "US addresses only. No P.O. boxes, APO/FPO or forwarding services.") +
          '<div class="f2">' + field("city", "City") + '<div class="f2">' + field("state", "State") + field("zip", "ZIP") + "</div></div>" +
          '<button class="btn pri" type="button" data-next>Continue to attestation</button></div>';
      } else if (step === 2) {
        body = '<div class="form panel"><p class="small muted">Required on every order. Your answers are saved with the order record.</p>' +
          '<label class="check"><input type="checkbox" data-att> <span>I attest that these materials are for laboratory research by <b>' + esc(data.org || "my organization") + '</b> and will not be used in humans or animals, or for diagnosis or treatment.</span></label>' +
          '<label class="check"><input type="checkbox" data-att> <span>I am at least 18, I am authorized to purchase for this organization, and the research use above is accurate.</span></label>' +
          '<label class="check"><input type="checkbox" data-att> <span>I have read the <a href="' + ROOT + 'policies/#terms" target="_blank">terms of sale</a>, including the research-use conditions.</span></label>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" type="button" data-back>Back</button><button class="btn pri" type="button" data-next disabled>Continue to review</button></div></div>';
      } else {
        body = '<div class="form"><div class="panel"><h2>Research buyer</h2><dl class="spec"><dt>Name</dt><dd>' + esc(data.name) + '</dd><dt>Organization</dt><dd>' + esc(data.org) + '</dd><dt>Research use</dt><dd>' + esc(data.use) + '</dd><dt>Ship to</dt><dd>' + esc(data.addr + ", " + data.city + ", " + data.state + " " + data.zip) + '</dd><dt>Attestation</dt><dd>Signed for this order</dd></dl></div>' +
          '<div class="demo-pay"><b>Payment: demo only.</b> This preview collects no card or bank details and charges nothing. On the live store, this step uses the payment provider Vero Labs chooses.</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn ghost" type="button" data-back>Back</button><button class="btn gold" type="button" data-place>Place demo order</button></div></div>';
      }
      host.innerHTML = stepsBar() + '<div class="two"><div>' + body + "</div>" + summary() + "</div>";
      var demoBtn = $("[data-demo]", host);
      if (demoBtn) demoBtn.addEventListener("click", function () { data = Object.assign({}, demo); store.set("vlc-buyer", data); paint(); });
      $$("[data-f]", host).forEach(function (i) { i.addEventListener("input", function () { data[i.getAttribute("data-f")] = i.value; store.set("vlc-buyer", data); }); });
      var atts = $$("[data-att]", host), nx = $("[data-next]", host);
      if (atts.length) atts.forEach(function (a) { a.addEventListener("change", function () { nx.disabled = !atts.every(function (x) { return x.checked; }); }); });
      if (nx) nx.addEventListener("click", function () {
        if (step === 1) {
          var miss = $$("[data-f]", host).filter(function (i) { return !i.value.trim(); });
          if (miss.length) { miss[0].focus(); toast("Please fill in " + miss[0].previousElementSibling.textContent.toLowerCase()); return; }
        }
        step++; paint(); window.scrollTo(0, 0);
      });
      var bk = $("[data-back]", host);
      if (bk) bk.addEventListener("click", function () { step--; paint(); });
      var pl = $("[data-place]", host);
      if (pl) pl.addEventListener("click", function () {
        var id = "VL-DEMO-" + (1000 + Math.floor(Math.random() * 9000));
        var orders = store.get("vlc-orders", {});
        orders[id] = { id: id, at: Date.now(), lines: c, totals: totals(c), org: data.org, use: data.use, city: data.city, state: data.state };
        store.set("vlc-orders", orders); store.set("vlc-last", id);
        saveCart([]);
        location.href = ROOT + "checkout/?done=" + id;
      });
    }
    paint();
  }

  function orderSteps(o) {
    var mins = (Date.now() - o.at) / 60000;
    var st = [["Order received", "Research buyer details and attestation saved with the order"], ["Research-use review", "Organization and research use checked before anything is packed"],
      ["Packed with lot paperwork", "The lot numbers on the vials match the lab reports on each product page"], ["Shipped, 2-day cold pack", "Tracking number emailed when the label is created (demo: no label)"],
      ["Delivered", "Signature may be required for organization addresses"]];
    var reached = mins < 1 ? 1 : mins < 3 ? 2 : mins < 6 ? 3 : mins < 10 ? 4 : 5;
    return '<ol class="tl">' + st.map(function (s, i) {
      var cls = i < reached ? "done" : i === reached ? "now" : "";
      return '<li class="' + cls + '"><i class="dot">' + (i < reached ? IC.tick : i + 1) + '</i><div><b>' + s[0] + "</b><span>" + s[1] + "</span></div></li>";
    }).join("") + '</ol><p class="tiny">Demo timeline: it advances every few minutes so you can see each step.</p>';
  }
  VL.orderSteps = orderSteps;

  function confirmation(id) {
    var host = $("[data-checkout]"), o = store.get("vlc-orders", {})[id];
    if (!o) { host.innerHTML = '<div class="empty">That demo order isn’t in this browser.</div>'; return; }
    host.innerHTML = '<div class="two"><div class="panel"><span class="chip ok">' + IC.check + ' Demo order placed</span><h2 style="font-size:clamp(28px,7vw,40px);font-weight:300;margin:14px 0 6px">Order ' + esc(id) + '</h2><p class="muted small">Nothing was charged and nothing will ship. On the live store, a confirmation email with this summary and a tracking link goes out right away.</p><div style="margin-top:18px">' + orderSteps(o) + '</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><a class="btn pri" href="' + ROOT + 'track/?o=' + esc(id) + '">Track this order</a><a class="btn ghost" href="' + ROOT + 'shop/">Back to the catalog</a></div></div>' +
      '<aside class="sum"><b style="font:400 22px var(--serif)">Receipt preview</b>' + o.lines.map(function (l) { var x = bySku[l.sku]; return x ? '<div class="r"><span>' + l.qty + " × " + esc(x.p.name) + " " + esc(x.s.label) + "</span><span>" + money(x.s.price * l.qty) + "</span></div>" : ""; }).join("") +
      '<div class="r"><span>Shipping</span><span>' + (o.totals.ship ? money(o.totals.ship) : "Free") + '</span></div><div class="r t"><span>Total</span><span>' + money(o.totals.total) + '</span></div><p class="tiny">Research use: ' + esc(o.use || "") + "<br>Organization: " + esc(o.org || "") + "</p></aside></div>";
  }

  function track() {
    var host = $("[data-track]"); if (!host) return;
    var inp = $("input", host), out = $("[data-track-out]", host), f = $("form", host);
    var q = (location.search.match(/[?&]o=([A-Z0-9-]+)/) || [])[1] || store.get("vlc-last", "");
    if (q) inp.value = q;
    var show = function () {
      var id = inp.value.trim().toUpperCase(), o = store.get("vlc-orders", {})[id];
      if (!id) { out.innerHTML = ""; return; }
      out.innerHTML = o ? '<div class="panel"><h2>Order ' + esc(id) + "</h2>" + orderSteps(o) + "</div>"
        : '<div class="empty"><b>No demo order ' + esc(id) + '</b>Place one from the <a href="' + ROOT + 'shop/">catalog</a> to see tracking.</div>';
    };
    f.addEventListener("submit", function (e) { e.preventDefault(); show(); });
    if (q) show();
  }

  function quote() {
    var f = $("[data-quote]"); if (!f) return;
    var pre = ((location.search.match(/[?&]p=([a-z0-9,-]+)/) || [])[1] || "").split(",").filter(Boolean);
    if (/[?&]cart=1/.test(location.search)) {
      var c = cart(), notes = $("[data-qf=notes]", f);
      c.forEach(function (l) { var x = bySku[l.sku]; if (pre.indexOf(x.p.slug) < 0) pre.push(x.p.slug); });
      if (c.length && notes && !notes.value) notes.value = c.map(function (l) { var x = bySku[l.sku]; return x.p.name + " " + x.s.label + " × " + l.qty; }).join("; ") + ". Volume and timing: ";
      var h = $(".page-h p"); if (c.length && h) h.insertAdjacentHTML("afterend", '<p class="chip ok" data-from-cart style="margin-top:12px">' + (IC.check || "") + "Your cart (" + totals(c).items + " items) is filled in below</p>");
    }
    $$("[data-q-item]", f).forEach(function (c) { if (pre.indexOf(c.getAttribute("data-q-item")) >= 0) c.checked = true; });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var items = $$("[data-q-item]:checked", f).map(function (c) { return c.value; });
      if (!items.length) { toast("Pick at least one product"); return; }
      var rec = { at: Date.now(), items: items };
      $$("[data-qf]", f).forEach(function (i) { rec[i.getAttribute("data-qf")] = i.value; });
      var all = store.get("vlc-quotes", []); all.push(rec); store.set("vlc-quotes", all);
      $("[data-q-out]", f).innerHTML = "<b>Saved in this browser (demo).</b> Nothing was sent. On the live store, the team replies with volume pricing after checking the organization.";
      toast("Quote request saved (demo)");
    });
  }

  /* ---------- held sizes: notify when the report is posted (demo, browser only) ---------- */
  function notify() {
    $$("[data-notify]").forEach(function (f) {
      var out = $("[data-notify-out]", f), slug = f.getAttribute("data-notify"), sizes = f.getAttribute("data-sizes");
      var done = function () { out.innerHTML = "<b>You’re on the list (demo).</b> Only a note in this browser was saved, and nothing was sent. On the live store you’d get one email when the " + esc(sizes) + " report is posted."; };
      if (store.get("vlc-notify", {})[slug]) done();
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        var inp = $("input", f);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inp.value.trim())) { toast("Enter a work email"); inp.focus(); return; }
        var all = store.get("vlc-notify", {}); all[slug] = { sizes: sizes, at: Date.now() }; store.set("vlc-notify", all);
        inp.value = ""; done(); toast("Saved. We’d email you when the report is up (demo)");
      });
    });
  }

  function readButtons() {
    $$("[data-read-report]").forEach(function (b) { b.addEventListener("click", function () { if (window.VLDesk) VLDesk.ask("Read the " + b.getAttribute("data-read-report") + " lab report"); }); });
  }

  function menu() {
    var b = $("[data-menu]"), m = $("#mnav"); if (!b || !m) return;
    b.addEventListener("click", function () { var o = m.classList.toggle("open"); b.setAttribute("aria-expanded", o ? "true" : "false"); });
  }

  document.addEventListener("DOMContentLoaded", function () {
    scrim = $("[data-scrim]");
    if (scrim) scrim.addEventListener("click", function () { closeLayers(); });
    $$("[data-close]").forEach(function (b) { b.addEventListener("click", function () { closeLayers(); }); });
    $$("[data-open-cart]").forEach(function (a) { a.addEventListener("click", function (e) { if (!/\/cart\/?$/.test(location.pathname)) { e.preventDefault(); openCart(); } }); });
    gate(); paintCount(); renderDrawer(); wireCatalog(); wireCompare(); wirePalette(); recent(); wirePDP(); wireTabs(); wireExplainer(); coaPage(); cartPage(); checkout(); track(); quote(); notify(); comparePage(); readButtons(); menu();
  });
})();
