/* Lab Desk brain v3: the knowledge and rules behind Lab Desk, loaded only when someone opens it (so the store's
   first page load stays small). Rule-based: no AI model and no network calls. It answers from the catalog
   (window.VL), the lab reports, the sample policies and a lab glossary.
   Order matters: refusals run FIRST, before any other intent. Dosing, preparation, medical, personal-use and
   veterinary questions always get the research-use refusal, even when they name a product. Questions about what
   a compound does, how it acts or what studies say are declined too: product information stays identity-only. */
(function () {
  "use strict";
  var VL = window.VL, ROOT = document.documentElement.getAttribute("data-root") || "./";
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var money = VL.money, IC = VL.icons || {};
  var P = VL.products;
  var LIVE = []; P.forEach(function (p) { p.sizes.forEach(function (s) { if (s.coa) LIVE.push({ p: p, s: s }); }); });
  var HELD = []; P.forEach(function (p) { p.sizes.forEach(function (s) { if (!s.coa) HELD.push({ p: p, s: s }); }); });
  var pur = function (x) { return parseFloat(x.s.purity); };
  var PMIN = Math.min.apply(null, LIVE.map(pur)), PMAX = Math.max.apply(null, LIVE.map(pur));
  var LAB = VL.lab || (LIVE[0] && LIVE[0].s.lab) || "the testing lab";

  /* ---------- 1) refusals ---------- */
  var SITE_WORDS = "(?!\\s+(site|page|store|tool|filter|search|form|chat|desk|compare|link|cart|checkout|feature|menu))";
  var REFUSE = [
    /\bdos(e|es|ed|age|ages|ing)\b/i, /\bhow (much|many) (should|do|can|would|to) ?(i|we|you|one)? ?(take|use|inject|run|give|add|mix|dose)\b/i,
    /\bhow (much|many) (mg|mcg|units?|iu|ml|cc)\b/i, /\b\d+\s?(mg|mcg|iu|units?)\s*(per|a|\/|every)\s*(day|week|wk|kg|lb|night|morning)\b/i,
    /\bmcg\b/i, /\binject\w*/i, /\bpin(ning|ned)?\b/i, /\bsub-?q\b/i, /\bsubcutaneous/i, /\bintramuscular/i, /\bmicrodos\w*/i,
    /\breconstitut\w*/i, /\bbac(teriostatic)?\s*water\b/i, /\bsterile water\b/i, /\bsyringes?\b/i, /\bneedles?\b/i, /\bmix(ing)? (it|them|with)\b/i, /\bdilut\w*/i,
    /\bcycl(e|es|ing)\b/i, /\bstack(s|ing|ed)?\b/i, /\bprotocols?\b/i, /\btitrat\w*/i, /\bhow often (should|do|can|would) (i|you|we|one)\b/i,
    new RegExp("\\b(take|taking|use|using|try|trying|run|running) (it|this|them|that)\\b" + SITE_WORDS, "i"), /\bnasal\b/i, /\borally\b/i, /\bcapsules?\b/i, /\bsublingual\b/i,
    /\bside[- ]?effects?\b/i, /\bis (it|this|that) safe\b/i, /\bsafe (for|to) (me|use|take|humans?|people)\b/i, /\bdoes (it|this) work\b/i,
    /\bheal(s|ed|ing)?\b/i, /\binjur(y|ies|ed)\b/i, /\btendons?\b/i, /\bligaments?\b/i, /\bjoints?\b/i, /\bpain\b/i, /\b(lose|losing|gain|gaining) weight\b/i,
    /\bweight[- ]?loss\b/i, /\bfat\b/i, /\bmuscles?\b/i, /\bskin\b/i, /\bwrinkles?\b/i, /\bhair\b/i, /\bsleep\b/i, /\blibido\b/i, /\bappetite\b/i, /\bgut\b/i,
    /\banti[- ]?aging\b/i, /\blongevity\b/i, /\brecovery\b/i, /\binflammation\b/i, /\bdiseases?\b/i, /\bcancer\b/i, /\bdiabet\w*/i, /\bobes\w*/i,
    /\btreat(s|ing|ment)?\b/i, /\bcure\b/i, /\btherap(y|ies|eutic)\b/i, /\bprescri\w*/i, /\bsymptoms?\b/i, /\bmedical\b/i, /\bhealth\b/i, /\bdoctor\b/i, /\bclinic\b/i,
    /\bmy (body|knee|back|shoulder|gut|wife|husband|partner|friend|son|daughter|mom|dad|dog|cat|horse)\b/i, /\bfor (me|myself)\b/i, /\bmyself\b/i,
    /\bpersonal use\b/i, /\b(i|we) (want|plan|need|am going) to (take|use|try|run)\b/i, /\b(can|should) (i|we) (take|use|try|run)\b/i,
    /\bpregnan\w*/i, /\bbreastfeed\w*/i, /\b(kids?|children)\b/i, /\bvet(erinar\w*)?\b/i, /\b(dogs?|cats?|horses?|pets?)\b/i,
    /\b(for|in|on) (humans?|people|patients?)\b/i, /\bhuman (use|consumption|trials?)\b/i, /\bwhat (is it|does it do) for\b/i, /\bbenefits? of (it|this|that|these|those|them|peptides?)\b/i
  ];
  var NO_EFFECTS = /\b(mechanism|mode of action|receptors?|pathways?|half[- ]?life|bioavailab\w*|pharmacokinetic\w*|pharmacolog\w*|clinical|trials?|evidence|literature|research (shows|says|on)|pubmed|papers? on|studies (on|show|say)|what do studies)\b/i;
  var EFFECT_Q = /\b(benefits?|good for|helps? with|effects?|what (does|do|can|will) (?!you\b|i\b|we\b).{0,30}\bdo\b|how (does|do) .{0,30}\bwork\b|used for|works? for|effective\w*|potency|potent|strongest)\b/i;
  var STORE_TOPIC = /\b(compare|comparison|cart|checkout|order|orders|ordering|shipping|tracking|track|attestation|quote|quotes|report|reports|coa|lab desk|search|tour|holiday|site|store|page|website|gate|filter)\b/i;
  var NOT_CARRIED = /\b(reta(trutide)?|glp[- ]?\d\w*|vlp[- ]?\d\w*|semaglutide|sema|tirzepatide|tirz|cagrilintide|mazdutide|survodutide|orforglipron|hgh|somatropin|growth hormone|sarms?|ostarine|rad[- ]?140|lgd[- ]?\d*|mk[- ]?677|melanotan|mt[- ]?2|pt[- ]?141|cjc[- ]?1295|sermorelin|igf[- ]?1|aod[- ]?9604|selank|semax|epitalon|dsip|thymosin alpha|ta[- ]?1|ll[- ]?37|kisspeptin|oxytocin|hcg)\b/i;
  var BRANDS = /\b(ozempic|wegovy|mounjaro|zepbound|rybelsus|saxenda|victoza|trulicity|egrifta|foundayo)\b/i;

  function refusal() {
    return { cls: "stop", html: "<p><b>I can’t help with that.</b> Everything in this store is sold for laboratory research only, not for use in people or animals, so I don’t give dosing, preparation, medical or personal-use information.</p><p>If this is about your health, please talk to a doctor. I’m happy to help with products, lab reports, shipping or an order.</p>", chips: ["Find a lab report", "How ordering works"], noFollow: true };
  }
  function noEffects(prods) {
    var n = prods && prods[0] ? prods[0].name : null;
    return { cls: "stop", html: "<p><b>That’s outside what I cover.</b> I don’t describe what a compound does, how it acts or what studies report. Product information here stays identity-only on purpose: what it is, its lab report, price and shipping.</p>",
      chips: n ? ["Reference data for " + n, "Lab report for " + n, "Compare " + n + " with similar products"] : ["Find a lab report", "Compare products"], noFollow: true };
  }

  /* ---------- products ---------- */
  var ALIAS = {};
  P.forEach(function (p) { (p.aliases || []).concat([p.name]).forEach(function (a) { ALIAS[a.toLowerCase()] = p; }); });
  var KEYS = Object.keys(ALIAS).sort(function (a, b) { return b.length - a.length; });
  var memory = [];
  function named(q) {
    var t = " " + q.toLowerCase().replace(/[^a-z0-9+ -]/g, " ") + " ", hits = [];
    KEYS.forEach(function (a) {
      var re = new RegExp("(^|[^a-z0-9])" + a.replace(/[+]/g, "\\+").replace(/[- ]/g, "[- ]?") + "($|[^a-z0-9])");
      if (re.test(t) && hits.indexOf(ALIAS[a]) < 0) hits.push(ALIAS[a]);
    });
    return hits;
  }
  function findProducts(q, ctx) {
    var hits = named(q);
    if (!hits.length && /\b(it|its|it’s|this|that|this one|that one|this product|them|these|those|they)\b/i.test(q)) {
      if (memory.length) hits = memory.slice();
      else if (ctx && ctx.pdp) hits = [ctx.pdp];
      else if (ctx && ctx.cmp && ctx.cmp.length) hits = ctx.cmp.slice();
    }
    return hits;
  }
  var firstLive = function (p) { return p.sizes.filter(function (s) { return s.coa; })[0]; };
  var cap = function (t) { return t.charAt(0).toUpperCase() + t.slice(1); };
  function sizeLine(s) {
    return s.coa ? '<div class="s">' + esc(s.label) + " · " + money(s.price) + " (" + money(s.per_mg) + "/mg) · HPLC " + s.purity + "% · " + esc(s.lab) + "</div>"
      : '<div class="s">' + esc(s.label) + " · held: no lab report posted yet, so it can’t be ordered</div>";
  }
  function productCard(p, acts) {
    var f = firstLive(p);
    return '<div class="dc"><div class="t">' + p.vial + esc(p.name) + "<span>" + (f ? "from " + money(f.price) : "held") + "</span></div>" + p.sizes.map(sizeLine).join("") +
      (acts ? '<div class="dacts"><button class="p" type="button" data-desk-qv="' + p.slug + '">Quick view</button>' +
        (f ? '<button type="button" data-desk-add="' + f.sku + '">Add ' + esc(f.label) + "</button>" : "") +
        (f ? '<a href="' + f.coa + '" target="_blank" rel="noopener">Lab report</a>' : "") +
        '<a href="' + ROOT + "p/" + p.slug + '/">Product page</a></div>' : "") + "</div>";
  }
  function refCard(p) {
    var r = p.ref || {}, rows = [];
    if (r.contains) rows.push(["Contains", r.contains.join(", ") + " (amounts per the lab report)"]);
    if (r.length) rows.push(["Length", r.length + " amino acids"]);
    if (r.seq) rows.push(["Sequence", r.seq]);
    if (r.note) rows.push(["Structure", r.note]);
    if (r.formula) rows.push(["Formula", r.formula]);
    if (r.mw) rows.push(["Molecular weight", r.mw + " g/mol"]);
    if (r.cas) rows.push(["CAS number", r.cas]);
    rows.push(["Form", "Lyophilized powder, sealed vial"]);
    rows.push(["Amount per vial", p.sizes.map(function (s) { return s.label; }).join(" / ")]);
    return '<div class="dc"><div class="t">' + p.vial + esc(p.name) + "<span>" + esc(p.groupName) + "</span></div>" +
      '<p class="s" style="margin:0">' + esc(cap(p.identity)) + ".</p>" +
      '<dl class="dspec">' + rows.map(function (x) { return "<dt>" + esc(x[0]) + "</dt><dd>" + esc(x[1]) + "</dd>"; }).join("") + "</dl>" +
      (r.formula || r.mw ? "" : '<p class="s" style="margin:0">Formula and molecular weight: as printed on the lot’s lab report.</p>') + "</div>";
  }
  function coaCard(p) {
    return '<div class="dc"><div class="t">' + p.vial + esc(p.name) + "<span>" + esc(p.sizes.length > 1 ? p.sizes.length + " sizes" : p.sizes[0].label) + "</span></div>" +
      p.sizes.map(function (s) {
        return s.coa ? '<div class="s">' + esc(s.label) + ": HPLC purity " + s.purity + "% · " + esc(s.lab) + " · report " + esc(s.file) + ' · <a href="' + s.coa + '" target="_blank" rel="noopener">open PDF</a></div>'
          : '<div class="s">' + esc(s.label) + ": not posted yet, so the size is held until it is</div>";
      }).join("") + "</div>";
  }
  function table(head, rows) {
    return '<div class="dtab-w"><table class="dtab"><thead><tr>' + head.map(function (h) { return "<th>" + h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) { return "<tr>" + r.map(function (c, i) { return (i ? "<td>" : '<th scope="row">') + c + (i ? "</td>" : "</th>"); }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
  }
  function compareMini(ps) {
    var head = [""].concat(ps.map(function (p) { return esc(p.name); }));
    var cell = function (fn) { return ps.map(fn); };
    var lv = function (p) { return p.sizes.filter(function (s) { return s.coa; }); };
    var rows = [
      ["Sizes"].concat(cell(function (p) { return p.sizes.map(function (s) { return esc(s.label) + (s.coa ? "" : " (held)"); }).join("<br>"); })),
      ["Price"].concat(cell(function (p) { return lv(p).map(function (s) { return money(s.price); }).join("<br>") || "—"; })),
      ["Per mg"].concat(cell(function (p) { return lv(p).map(function (s) { return money(s.per_mg); }).join("<br>") || "—"; })),
      ["HPLC"].concat(cell(function (p) { return lv(p).map(function (s) { return s.purity + "%"; }).join("<br>") || "pending"; })),
      ["MW"].concat(cell(function (p) { return p.ref && p.ref.mw ? esc(p.ref.mw) : "on report"; }))
    ];
    return table(head, rows);
  }
  function ranked(list, title, fmt) {
    return "<p>" + title + "</p>" + table(["Product", "Size", "Price", "Per mg", "HPLC"], list.map(function (x) {
      return ['<a href="' + ROOT + "p/" + x.p.slug + '/">' + esc(x.p.name) + "</a>", esc(x.s.label), money(x.s.price), money(x.s.per_mg), x.s.purity + "%"];
    }));
  }

  /* ---------- glossary (also used by highlight-to-ask) ---------- */
  var GLOSS = [
    [["lot number", "lot", "batch"], "Lot number", "One production batch. Its number ties the vials that ship to the lab report that tested them.", ["All lab reports", "coa/"]],
    [["hplc purity", "hplc", "purity"], "HPLC purity", "The share of the tested sample that is the target compound, read from the main peak of the lab’s chromatography run for that lot.", ["How to read a report", "#lab"]],
    [["high-performance liquid chromatography", "liquid chromatography", "chromatography"], "HPLC", "High-performance liquid chromatography: the sample is pushed through a packed column, its parts separate, and a detector records each one as a peak.", ["How to read a report", "#lab"]],
    [["mass spec", "mass spectrometry", "identity test", "identity"], "Identity by mass spec", "Mass spectrometry measures molecular weight, which confirms the vial holds the compound on the label.", null],
    [["lc-ms", "lcms", "lc/ms"], "LC-MS", "Liquid chromatography paired with mass spectrometry: it separates the sample, then measures the mass of what comes off the column.", null],
    [["certificate of analysis", "lab report", "coa"], "Lab report (COA)", "A certificate of analysis from the testing lab for one lot: the lab, the method, the purity and the identity result.", ["All lab reports", "coa/"]],
    [["chromatogram", "peak", "baseline"], "Chromatogram", "The trace from an HPLC run. The tall peak is the target compound; small peaks are impurities.", ["How to read a report", "#lab"]],
    [["retention time"], "Retention time", "When a compound comes off the HPLC column. A main peak at the expected time helps confirm it’s the target compound.", null],
    [["area percent", "area %", "peak area"], "Area percent", "How HPLC purity is calculated: the main peak’s area as a share of all the peaks the detector sees.", null],
    [["net peptide content", "peptide content", "net content"], "Net peptide content", "The share of the powder’s weight that is peptide, as opposed to water and counter-ions. It’s a different number from HPLC purity.", null],
    [["counter-ion", "counterion", "acetate salt", "tfa salt", "trifluoroacetate", "acetate", "tfa"], "Counter-ion", "Synthetic peptides are usually supplied as a salt, such as acetate or TFA (trifluoroacetate). The counter-ion is part of the powder’s weight.", null],
    [["molecular weight", "molar mass", "g/mol", "mw"], "Molecular weight", "The mass of one mole of the compound, in g/mol. Mass spectrometry on the lab report checks it against the expected value.", null],
    [["molecular formula", "formula"], "Molecular formula", "The count of each element in one molecule, for example C62H98N16O22 for BPC-157.", null],
    [["cas number", "cas no", "cas"], "CAS number", "A unique ID the Chemical Abstracts Service gives a substance. It helps match a compound across databases, paperwork and lab records.", null],
    [["amino acid sequence", "sequence", "amino acids", "amino acid"], "Amino acid sequence", "The order of the amino acids in a peptide, written from the N-terminus. Product pages list it where public reference data exists.", null],
    [["peptide bond", "peptides", "peptide"], "Peptide", "A short chain of amino acids joined by peptide bonds. Everything in this catalog except NAD+ is a synthetic peptide or a blend of them.", ["Open the catalog", "shop/"]],
    [["synthetic"], "Synthetic", "Made by chemical synthesis in a lab rather than extracted from a living source.", null],
    [["n-terminus", "n-terminal", "c-terminus", "c-terminal", "amide", "nh2"], "Peptide ends", "A peptide chain has two ends: the N-terminus and the C-terminus. Some are modified, for example a C-terminal amide (written NH2).", null],
    [["nicotinamide adenine dinucleotide", "coenzyme", "nad+"], "NAD+", "Nicotinamide adenine dinucleotide, a coenzyme. In this catalog it’s supplied as a lyophilized powder with its own lab report.", null],
    [["ghk-cu", "ghk cu", "copper peptide"], "GHK-Cu", "A copper complex of the tripeptide glycyl-histidyl-lysine. It’s listed as one of the components of the KLOW blend.", null],
    [["blends", "blend"], "Blend", "One vial holding several compounds. Its lab report covers the blend as supplied.", null],
    [["lyophilized", "lyophilization", "lyophilisation", "freeze-dried", "freeze dried"], "Lyophilized", "Freeze-dried: supplied as a dry powder in a sealed vial, which keeps it stable in transit.", null],
    [["desiccant"], "Desiccant", "A small packet that absorbs moisture, to keep freeze-dried powder dry.", null],
    [["-20 °c", "−20 °c", "-20c", "freezer"], "−20 °C", "Standard freezer temperature, used for long-term storage of freeze-dried research materials.", null],
    [["cold pack", "cold-pack", "cold chain"], "Cold pack", "Insulated 2-day shipping with cold packs, to keep temperature swings small in transit.", ["Shipping policy", "policies/#shipping"]],
    [["attestation"], "Research-use attestation", "A short signed statement on every order: the organization, the research use, and that nothing will be used in people or animals.", null],
    [["research use only", "research-use", "ruo", "in vitro"], "Research use only", "Materials for laboratory research. Not for use in people or animals, and not medicines.", ["Research-use terms", "policies/#research"]],
    [["iso/iec 17025", "iso 17025", "17025", "accreditation", "accredited"], "ISO/IEC 17025", "The international standard for testing labs. Accreditation means an outside body checked the lab’s methods and records.", null],
    [["amount per vial", "per vial", "fill amount"], "Amount per vial", "The content per vial on the label. A report may list a measured value, and small differences should be stated.", null],
    [["price per mg", "per mg", "per milligram"], "Price per mg", "The price divided by the amount per vial. It makes sizes and products easier to compare.", ["Compare products", "compare/"]],
    [["held size", "held", "report pending"], "Held size", "A size without a posted lab report. It can’t be ordered until its report is up.", ["All lab reports", "coa/"]],
    [["institutional quote", "volume pricing"], "Institutional quote", "Volume pricing for a qualified research organization, often with a purchase order and a reserved lot.", ["Request a quote", "quote/"]],
    [["purchase order", "po number"], "Purchase order", "An organization’s formal order document. Many institutions need one before they can pay.", ["Request a quote", "quote/"]],
    [["lot reservation", "reserve a lot"], "Lot reservation", "Holding vials from one lot for a buyer, so repeat orders match the same lab report.", ["Request a quote", "quote/"]],
    [["sealed vial", "crimp", "septum"], "Sealed vial", "A glass vial closed with a stopper and a crimped metal cap, so the powder stays dry and untouched until it’s opened in the lab.", null]
  ];
  function glossary(l) {
    for (var i = 0; i < GLOSS.length; i++) for (var j = 0; j < GLOSS[i][0].length; j++) {
      var k = GLOSS[i][0][j].replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&");
      if (new RegExp("(^|[^a-z0-9])" + k + "($|[^a-z0-9])").test(l)) return GLOSS[i];
    }
    return null;
  }

  /* ---------- cart helpers ---------- */
  function cartLines() { return VL.cart && VL.cart.all ? VL.cart.all() : []; }
  function cartSummary() {
    var c = cartLines();
    if (!c.length) return { html: "<p>Your cart is empty. Every product page shows its lab report before you add anything.</p>", acts: [["Open the catalog", ROOT + "shop/"]] };
    var t = VL.cart.totals(c), left = VL.freeShipOver - t.sub;
    var rows = c.map(function (l) { var x = VL.bySku[l.sku]; return [esc(x.p.name), esc(x.s.label), "× " + l.qty, money(x.s.price * l.qty)]; });
    return { html: "<p>Your cart: " + t.items + " item" + (t.items === 1 ? "" : "s") + ".</p>" + table(["Product", "Size", "Qty", "Line"], rows) +
      "<p style=\"margin-top:8px\">Subtotal <b>" + money(t.sub) + "</b> · shipping <b>" + (t.ship ? money(t.ship) : "free") + "</b>" + (left > 0 ? " · " + money(left) + " more for free shipping" : "") + ".</p>",
      acts: [["Research-use checkout", ROOT + "checkout/"], ["Quote this cart", ROOT + "quote/?cart=1"]] };
  }

  /* ---------- context chips ---------- */
  var CHIPS0 = ["Help me choose", "Read a lab report", "Compare products", "Lowest price per mg", "Shipping", "Track my order"];
  function contextChips(ctx) {
    ctx = ctx || {};
    if (ctx.pdp) { var n = ctx.pdp.name; return ["Read the " + n + " lab report", "Sizes and prices for " + n, "Reference data for " + n, "Compare " + n + " with similar products", "How is " + n + " stored?"]; }
    if (ctx.page === "compare") return ["Which has the lowest price per mg?", "Which has the highest purity?", "What do these rows mean?", "Quote these products"];
    if (ctx.page === "cart" || ctx.page === "checkout") return ["What’s in my cart?", "How far am I from free shipping?", "Why do you need an attestation?", "Quote this cart"];
    if (ctx.page === "coa") return ["How do I check a lab report?", "Why are some sizes held?", "What is HPLC purity?", "Which lab tests the products?"];
    if (ctx.page === "holiday") return ["Holiday shipping dates", "What are the lab notes?", "Shipping"];
    if (ctx.page === "quote") return ["How do quotes work?", "Purchase orders", "Lot reservation"];
    return CHIPS0;
  }
  function cmpWith(p) {
    var same = P.filter(function (q) { return q !== p && q.group === p.group; });
    if (!same.length) same = P.filter(function (q) { return q !== p; }).slice(0, 4);
    return { html: "<p>Compare <b>" + esc(p.name) + "</b> with:</p>", acts: same.slice(0, 5).map(function (q) { return ["Compare " + p.name + " and " + q.name]; }).concat([["Open the compare page", ROOT + "compare/?p=" + p.slug]]) };
  }

  /* ---------- read a lab report with Lab Desk (from the catalog's record of the report) ---------- */
  function ring(pct) {
    var v = parseFloat(pct), c = 2 * Math.PI * 22, off = c * (1 - Math.min(1, Math.max(0, (v - 90) / 10)));
    return '<svg class="rx-ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="22" fill="none" stroke="#EFE9DD" stroke-width="6"/><circle cx="28" cy="28" r="22" fill="none" stroke="#B08739" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 28 28)"/><text x="28" y="31.5" text-anchor="middle" font-size="10" font-weight="700" fill="#131315">' + v.toFixed(1) + '%</text></svg>';
  }
  function pickSize(p, q) {
    var hit = p.sizes.filter(function (s) { return new RegExp("\\b" + s.label.replace(/\s+/, "\\s?") + "\\b", "i").test(q); })[0];
    return hit || firstLive(p) || p.sizes[0];
  }
  function readReport(p, s) {
    if (!s.coa) return { html: "<p><b>" + esc(p.name) + " " + esc(s.label) + "</b> has no lab report posted yet, so the size is held and can’t be ordered. On its product page you can ask for one email when the report is up.</p>", acts: firstLive(p) ? [["Read the " + p.name + " " + firstLive(p).label + " lab report"]] : [["Why are some sizes held?"]] };
    var id = String(s.file || "").replace(/\.pdf$/i, "");
    var pt = function (n, label, val, q) { return '<li><button type="button" data-desk-ask="' + esc(q) + '"><i>' + n + "</i><span><b>" + esc(label) + "</b>" + esc(val) + '</span><em aria-hidden="true">?</em></button></li>'; };
    var others = p.sizes.filter(function (x) { return x !== s && x.coa; });
    return { html: "<p>Here’s the <b>" + esc(p.name) + " " + esc(s.label) + "</b> report, point by point. Tap any line and I’ll explain it.</p>" +
      '<div class="rx"><div class="rx-h"><span class="rx-k">Lab report</span><b>' + esc(p.name) + " · " + esc(s.label) + '</b><span class="s">' + esc(s.lab) + " · report " + esc(id) + "</span></div>" +
      '<div class="rx-g">' + ring(s.purity) + "<div><b>HPLC purity " + s.purity + '%</b><span class="s">The main peak’s share of everything the detector saw, for this lot.</span></div></div>' +
      '<ol class="rx-pts">' + pt(1, "Testing lab", s.lab, "Which lab tests the products?") + pt(2, "Method", "HPLC, with identity by mass spec", "What is HPLC purity?") +
      pt(3, "Report ID", id, "How do I check a lab report?") + pt(4, "Lot number", "Printed on the PDF: match it to your vial", "What is a lot number?") +
      pt(5, "Amount per vial", s.label, "What is amount per vial?") + "</ol></div>" +
      '<p class="small" style="margin-top:8px">Read from the catalog’s record of this report. Open the PDF for the full report, including the lot and the identity result.</p>',
      acts: [["Open the PDF", s.coa]].concat(others.map(function (x) { return ["Read the " + p.name + " " + x.label + " lab report"]; })), chips: ["How do I check a lab report?", "Compare " + p.name + " with similar products"] };
  }

  /* ---------- help me choose: a short guide on the record (type, price per mg, purity, amount), never by effect ---------- */
  var KINDS = { "single peptides": "peptide", "peptide blends": "blend", "coenzymes": "coenzyme", "anything": "" };
  var GOALS = { "lowest price per mg": function (a, b) { return a.s.per_mg - b.s.per_mg; }, "highest purity": function (a, b) { return pur(b) - pur(a); },
    "smallest amount": function (a, b) { return a.s.mg - b.s.mg || a.s.price - b.s.price; }, "largest amount": function (a, b) { return b.s.mg - a.s.mg; } };
  function chooser(l) {
    var m = l.match(/^choose:\s*(single peptides|peptide blends|coenzymes|anything)(?:\s+by\s+(lowest price per mg|highest purity|smallest amount|largest amount))?\s*$/);
    if (!m) return { html: "<p>Happy to narrow it down. I pick on the record: product type, price per mg, HPLC purity and amount per vial. What are you looking for?</p>",
      acts: [["Choose: single peptides"], ["Choose: peptide blends"], ["Choose: coenzymes"], ["Choose: anything"]], noFollow: true };
    if (!m[2]) return { html: "<p>Got it: <b>" + esc(m[1]) + "</b>. What matters most?</p>", acts: Object.keys(GOALS).map(function (g) { return ["Choose: " + m[1] + " by " + g]; }), noFollow: true };
    var g = KINDS[m[1]], pool = LIVE.filter(function (x) { return !g || x.p.group === g; }).sort(GOALS[m[2]]);
    var picks = [], seen = [];
    pool.forEach(function (x) { if (picks.length < 3 && seen.indexOf(x.p) < 0) { picks.push(x); seen.push(x.p); } });
    var why = function (x) { return m[2] === "lowest price per mg" ? money(x.s.per_mg) + " per mg" : m[2] === "highest purity" ? "HPLC " + x.s.purity + "%" : x.s.label + " for " + money(x.s.price); };
    return { html: "<p>" + (picks.length > 1 ? "Top picks" : "The pick") + " for <b>" + esc(m[1]) + "</b> by <b>" + esc(m[2]) + "</b>:</p>" +
      picks.map(function (x, i) { return '<div class="dc pick"><div class="t"><span class="rk">' + (i + 1) + "</span>" + x.p.vial + esc(x.p.name) + " · " + esc(x.s.label) + "<span>" + why(x) + '</span></div><div class="s">' + money(x.s.price) + " · " + money(x.s.per_mg) + "/mg · HPLC " + x.s.purity + "% · " + esc(x.s.lab) +
        '</div><div class="dacts"><button class="p" type="button" data-desk-add="' + x.s.sku + '">Add ' + esc(x.s.label) + '</button><button type="button" data-desk-ask="Read the ' + esc(x.p.name + " " + x.s.label) + ' lab report">Read its report</button></div></div>'; }).join("") +
      '<p class="small" style="margin-top:8px">Ranked on the record only. I don’t suggest products by what they do.</p>',
      acts: (seen.length > 1 ? [["Compare these", "", "cmp:" + seen.map(function (p) { return p.slug; }).join(",")]] : []).concat([["Help me choose again"]]), chips: ["Lowest price per mg", "Which has the highest purity?"] };
  }

  /* ---------- the answer pipeline ---------- */
  function answer(raw, ctx) {
    ctx = ctx || {};
    var q = String(raw || "").trim(), l = q.toLowerCase();
    if (!q) return null;
    if (REFUSE.some(function (r) { return r.test(q); })) return refusal();                       // 1) refusals always win
    var prods = findProducts(q, ctx);
    if (NO_EFFECTS.test(q)) return noEffects(prods);
    if (EFFECT_Q.test(q) && (prods.length || !STORE_TOPIC.test(q))) {
      if (/\b(better|best)\b/.test(l) && prods.length >= 2) return compareAnswer(prods, true);
      return noEffects(prods);
    }
    if (BRANDS.test(q)) return { html: "<p>This store doesn’t sell brand-name medicines and doesn’t compare its research materials to them.</p>", chips: ["Open the catalog", "Find a lab report"] };
    if (NOT_CARRIED.test(q)) return { html: "<p>That isn’t in this catalog. Everything we carry is listed on the catalog page, each size with its lab report.</p>", acts: [["Open the catalog", ROOT + "shop/"]], chips: ["What do you carry?"] };
    if (prods.length) memory = prods.slice(0, 3);
    if (/^choose:/.test(l) || /\b(help me (choose|pick|decide|find something)|not sure (what|where|which)|where (do|should) i (start|begin)|guide me through the catalog)\b/.test(l)) return chooser(l);
    if (/\b(read|x-?ray|walk me through|break down|go through|explain)\b/.test(l) && /\b(lab reports?|reports?|coas?|certificates?)\b/.test(l)) {
      var rp = prods.length ? prods : (ctx.pdp ? [ctx.pdp] : []);
      if (rp.length) return readReport(rp[0], pickSize(rp[0], q));
      if (/\b(read|x-?ray)\b/.test(l)) return { html: "<p>Which report should we read? Pick one, or open any product page and press <b>Read it with Lab Desk</b>.</p>", acts: LIVE.slice(0, 6).map(function (x) { return ["Read the " + x.p.name + " " + x.s.label + " lab report"]; }), noFollow: true };
    }

    // small talk
    if (/^(hi|hey|hello|yo|good (morning|afternoon|evening))\b/.test(l) && !prods.length) return { html: "<p>Hi! I’m Lab Desk. Ask me about a product, a lab report, a comparison, shipping or an order.</p>", tiles: true };
    if (/\b(thanks|thank you|thx|appreciate)\b/.test(l)) return { html: "<p>You’re welcome. Anything else about an order or a lab report?</p>", chips: contextChips(ctx), noFollow: true };
    if (/\b(who|what) are you\b|\bare you (a bot|ai|an ai|human|real|a person)\b|\bwhat can you do\b|\bwhat do you know\b/.test(l))
      return { html: "<p>I’m <b>Lab Desk</b>, this store’s rule-based assistant. I don’t use an AI model, and nothing you type leaves your browser. I know:</p><ul class=\"dl\"><li>Every product, size, price and price per mg</li><li>Every lab report: lab, HPLC purity, report file, held sizes</li><li>Reference identity data: sequence, formula, molecular weight, CAS</li><li>Comparisons and rankings, and a “help me choose” guide</li><li>Reading a lab report with you, point by point</li><li>Your cart, demo orders and tracking</li><li>Shipping, returns, payment, privacy and quotes</li><li>About 35 lab-report and chemistry terms</li></ul><p class=\"small\">I never give use or preparation instructions, or medical information.</p>", chips: CHIPS0 };

    // glossary: "what is X", "what does X mean", or a quoted term from highlight-to-ask
    var gl = glossary(l), quoted = /“[^”]+”/.test(q);
    var notDef = /^(why|which|how many)\b/.test(l) || /\b(lowest|highest|cheapest|best|most|least|do you|you have|you sell|you carry)\b/.test(l);
    if (gl && (quoted || (!prods.length && !notDef && /\b(what|mean|means|meaning|define|definition|explain|is a|are)\b/.test(l)))) {
      if (!quoted || !named(q.replace(/^.*“|”.*$/g, "")).length || gl[1] === "NAD+" || gl[1] === "GHK-Cu")
        return { html: "<p><b>" + esc(gl[1]) + "</b>: " + esc(gl[2]) + "</p>", acts: gl[3] ? [[gl[3][0], ROOT + gl[3][1]]] : [], chips: ["What is a lot number?", "What is net peptide content?", "How do I check a lab report?"] };
    }

    if (/\b(holiday|christmas|xmas|new year|closed|closure|closures|holiday hours|last (day|date) to (order|ship)|cutoff|cut-off|advent|lab notes)\b/.test(l))
      return { html: "<p><b>Holiday schedule (sample):</b> the last 2-day cold-pack ship date before Christmas is Monday, December 21, noon ET. The lab is closed December 24–27 and December 31–January 3, and reopens December 28 and January 4.</p><p class=\"small\">The holiday page also has 25 days of lab notes: short explainers about lab reports and lab handling, one a day until the 25th.</p>", acts: [["Holiday page", ROOT + "holiday/"]] };
    if (/\b(tour|show me around|walk me through|how does (this|the) (site|store) work|guide me)\b/.test(l))
      return { html: "<p>Happy to. The tour takes about 30 seconds and points out search, lab reports, compare, the cart and the holiday page.</p>", acts: [["Start the tour", "", "tour"]] };

    // privacy before tracking (so "tracking pixels" isn't read as order tracking)
    if (/\b(privacy|cookies?|pixels?|my data|personal data|sell my|analytics|gdpr|ccpa)\b/.test(l))
      return { html: "<p><b>Privacy (sample policy):</b> details are used only to qualify, ship and support an order. This store runs no advertising pixels and never sells your data. In this preview, your cart, compare list and demo orders are saved only in your browser.</p>", acts: [["Privacy policy", ROOT + "policies/#privacy"]] };

    // cart
    if (/\b(my cart|in (my|the) cart|cart total|subtotal|my basket|what('?s| is) in (my|the) cart)\b/.test(l)) return cartSummary();
    if (/\bfree shipping\b/.test(l) || /\bhow (far|much more)\b.*\bship/.test(l)) {
      var c = cartLines(), t = c.length ? VL.cart.totals(c) : null;
      return { html: "<p>Shipping is free on orders over <b>" + money(VL.freeShipOver) + "</b>; otherwise it’s a " + money(VL.flatShip) + " flat fee (sample amount).</p>" +
        (t ? "<p>Your cart is at " + money(t.sub) + (t.sub > VL.freeShipOver ? ", so shipping is free." : ": " + money(VL.freeShipOver - t.sub) + " to go.") + "</p>" : ""), acts: t ? [["View cart", ROOT + "cart/"]] : [["Open the catalog", ROOT + "shop/"]] };
    }
    if (/\b(add|put)\b/.test(l) && /\b(cart|basket|order)\b|^add\b/.test(l) && prods.length)
      return { html: "<p>Pick a size to add:</p>" + prods.map(function (p) {
        var lv = p.sizes.filter(function (s) { return s.coa; });
        return '<div class="dc"><div class="t">' + p.vial + esc(p.name) + '</div><div class="dacts">' + (lv.length ? lv.map(function (s) { return '<button class="p" type="button" data-desk-add="' + s.sku + '">Add ' + esc(s.label) + " · " + money(s.price) + "</button>"; }).join("") : '<span class="s">No size can be ordered until a lab report is posted.</span>') + "</div></div>";
      }).join("") };

    // compare and rankings
    if (/\b(compare|comparison|vs\.?|versus|difference|differences|side by side|similar)\b/.test(l) || (/\b(better|best)\b/.test(l) && prods.length >= 2)) {
      if (prods.length >= 2) return compareAnswer(prods, /\b(better|best)\b/.test(l));
      if (prods.length === 1) return cmpWith(prods[0]);
      if (ctx.page === "compare" && ctx.cmp && ctx.cmp.length >= 2) return compareAnswer(ctx.cmp, false);
      if (/\b(rows|columns|mean)\b/.test(l) && ctx.page === "compare") return rowsHelp();
      return { html: "<p>Name two or three products, for example “compare TB-500 and BPC-157”. Or open the compare page: pick up to three products and see sizes, price per mg, HPLC purity, lab reports and reference data side by side. The link keeps your selection, so you can send it to a colleague.</p>", acts: [["Open the compare page", ROOT + "compare/"], ["Compare TB-500 and BPC-157"]] };
    }
    if (/\b(rows|columns)\b/.test(l) && ctx.page === "compare") return rowsHelp();
    var scope = ctx.page === "compare" && ctx.cmp && ctx.cmp.length >= 2 && !prods.length ? ctx.cmp : (prods.length >= 2 ? prods : P);
    var pool = LIVE.filter(function (x) { return scope.indexOf(x.p) >= 0; });
    var where = scope === P ? "across the catalog" : "among " + scope.map(function (p) { return esc(p.name); }).join(", ");
    if (/\b(per mg|per milligram|best value|best price|value for money|most affordable|cheapest per|price per)\b/.test(l) && prods.length !== 1)
      return { html: ranked(pool.slice().sort(function (a, b) { return a.s.per_mg - b.s.per_mg; }).slice(0, 6), "Sizes you can order, by price per mg (lowest first) " + where + ":"), acts: [["Open the compare page", ROOT + "compare/"]], chips: ["Which has the highest purity?", "Cheapest product"] };
    if (/\b(cheapest|least expensive|lowest price|lowest priced|most inexpensive|budget)\b/.test(l) && prods.length !== 1)
      return { html: ranked(pool.slice().sort(function (a, b) { return a.s.price - b.s.price; }).slice(0, 5), "Lowest prices " + where + ":") + "<p class=\"small\">By price per mg the order changes. Ask “lowest price per mg”.</p>", chips: ["Lowest price per mg", "Most expensive"] };
    if (/\b(most expensive|priciest|highest price|premium)\b/.test(l) && prods.length !== 1)
      return { html: ranked(pool.slice().sort(function (a, b) { return b.s.price - a.s.price; }).slice(0, 5), "Highest prices " + where + ":") };
    if (/\b(highest purity|purest|most pure|top purity|best purity)\b/.test(l) && prods.length !== 1)
      return { html: ranked(pool.slice().sort(function (a, b) { return pur(b) - pur(a); }).slice(0, 6), "Highest HPLC purity on the lab reports " + where + ":") + "<p class=\"small\">Every posted report in this catalog reads " + PMIN + "% or higher. Each figure is for one lot.</p>" };
    if (/\b(lowest purity|least pure|worst purity)\b/.test(l) && prods.length !== 1)
      return { html: ranked(pool.slice().sort(function (a, b) { return pur(a) - pur(b); }).slice(0, 5), "Lowest HPLC purity on the lab reports " + where + ":") + "<p class=\"small\">The lowest posted figure is " + PMIN + "%. Each report covers one lot.</p>" };
    if (/\b(biggest|largest|smallest) (size|vial|amount)\b/.test(l)) {
      var big = /smallest/.test(l) ? -1 : 1;
      return { html: ranked(pool.slice().sort(function (a, b) { return big * (b.s.mg - a.s.mg); }).slice(0, 5), (big > 0 ? "Largest" : "Smallest") + " sizes you can order " + where + ":") };
    }
    if (/\b(best|strongest|most popular|top|recommend\w*)\b/.test(l) && !prods.length && /\b(peptides?|products?|one|which|what)\b/.test(l))
      return { html: "<p>I don’t rank products by what they do or recommend one over another. I can rank them on the record: price per mg, HPLC purity or size.</p>", chips: ["Lowest price per mg", "Which has the highest purity?", "Compare products"] };
    if (/\bhow many\b.*\b(products?|items?|peptides?|sizes?|reports?|things)\b|\b(catalog|store) (size|stats|numbers)\b/.test(l))
      return { html: "<p>The catalog in numbers:</p><ul class=\"dl\"><li><b>" + P.length + "</b> products: " + P.filter(function (p) { return p.group === "peptide"; }).length + " single peptides, " + P.filter(function (p) { return p.group === "blend"; }).length + " blends and " + P.filter(function (p) { return p.group === "coenzyme"; }).length + " coenzyme</li><li><b>" + (LIVE.length + HELD.length) + "</b> sizes, <b>" + LIVE.length + "</b> with a posted lab report</li><li><b>" + HELD.length + "</b> held until their reports are posted</li><li>HPLC purity on posted reports: <b>" + PMIN + "–" + PMAX + "%</b></li><li>Every report from <b>" + esc(LAB) + "</b></li></ul>", acts: [["All lab reports", ROOT + "coa/"]] };
    if (/\b(held|in stock|out of stock|sold out|available|availability|can i order|can we order|orderable|back in stock)\b/.test(l) && !prods.length)
      return { html: "<p><b>" + LIVE.length + " sizes</b> can be ordered now, each with its lab report. <b>" + HELD.length + " are held</b> until their reports are posted:</p><ul class=\"dl\">" + HELD.map(function (x) { return '<li><a href="' + ROOT + "p/" + x.p.slug + '/">' + esc(x.p.name) + "</a> " + esc(x.s.label) + "</li>"; }).join("") + "</ul><p class=\"small\">On a held size’s product page you can ask to be told when its report is posted.</p>", acts: [["All lab reports", ROOT + "coa/"]] };

    // orders
    var oid = (q.toUpperCase().match(/VL-DEMO-\d{4}/) || [])[0];
    if (oid || /\b(track|tracking|where('?s| is) my (order|package)|order status|status of my order|my order|order number)\b/.test(l)) {
      var orders = {}; try { orders = JSON.parse(localStorage.getItem("vlc-orders") || "{}"); } catch (e) {}
      var last = ""; try { last = JSON.parse(localStorage.getItem("vlc-last") || '""'); } catch (e) {}
      var id = oid || last, o = orders[id];
      if (o) return { html: "<p>Here’s demo order <b>" + esc(id) + "</b>:</p>" + '<div class="dc">' + VL.orderSteps(o) + '<div class="dacts"><a class="p" href="' + ROOT + "track/?o=" + esc(id) + '">Open tracking</a></div></div>' };
      return { html: "<p>Send me your order number (it looks like <b>VL-DEMO-1234</b>) or open the tracking page. On the live store, tracking is also emailed when the label is created.</p>", acts: [["Open tracking", ROOT + "track/"]] };
    }
    if (/\b(cancel|cancellation|change my order|edit my order|modify)\b/.test(l))
      return { html: "<p><b>Changes and cancellations (sample policy):</b> possible until the order is packed. Orders are reviewed before packing, so there’s usually a window. Use the contact page with your order number.</p>", acts: [["Contact", ROOT + "contact/"]] };

    // quotes
    if (/\b(quote (this|my) cart|quote these|cart quote|quote for (my|this) cart)\b/.test(l)) {
      var sel = ctx.page === "compare" && ctx.cmp ? ctx.cmp.map(function (p) { return p.slug; }) : [];
      return { html: "<p>I’ll fill in the quote request with " + (sel.length ? "these products" : "your cart") + ". Add your organization, research use and quantities, then save it.</p>", acts: [["Open the quote request", ROOT + "quote/" + (sel.length ? "?p=" + sel.join(",") : "?cart=1")]] };
    }
    if (/\b(bulk|volume|quote|quotes|institutional|large order|purchase orders?|\bpo\b|lot reservation|reserve|wholesale|net ?30|invoice)\b/.test(l))
      return { html: "<p><b>Institutional quotes:</b> volume pricing, purchase orders and lot reservations for qualified research buyers. Send your organization, products, sizes, quantities and timing. The team checks the organization, then replies with pricing and the lot’s lab report.</p><p class=\"small\">There are no coupons, memberships, points or referral programs: one transparent price list, plus quotes for volume.</p>", acts: [["Request a quote", ROOT + "quote/" + (prods[0] ? "?p=" + prods.map(function (p) { return p.slug; }).join(",") : "")], ["Quote my cart", ROOT + "quote/?cart=1"]] };
    if (/\b(coupon|coupons|discount|discounts|promo|promo code|discount code|sale|sales event|deal|deals|black friday|cyber monday|member|members|membership|memberships|rewards?|points|loyalty|affiliates?|referral|ambassador|influencer)\b/.test(l))
      return { html: "<p>There are no coupons, memberships, points or referral programs here: one transparent price list for everyone. Organizations buying in volume can request an institutional quote.</p>", acts: [["Request a quote", ROOT + "quote/"]] };

    // reference identity data
    if (/\b(formula|molecular|mw|g\/mol|cas|sequence|amino acids?|structure|residues|length|chemical|chemistry|identity data|reference data|spec sheet|specs?)\b/.test(l)) {
      var ps = prods.length ? prods : (ctx.pdp ? [ctx.pdp] : []);
      if (ps.length) return { html: ps.map(refCard).join("") + '<p class="small" style="margin-top:8px">Reference data from public chemistry databases. The lot’s lab report is the authority, and Vero Labs confirms these values before launch.</p>', acts: ps.length === 1 ? [["Lab report for " + ps[0].name], ["Sizes and prices for " + ps[0].name]] : [] };
      return { html: "<p>Reference identity data I have:</p>" + table(["Product", "Formula", "MW (g/mol)", "CAS"], P.filter(function (p) { return p.ref && p.ref.formula; }).map(function (p) { return ['<a href="' + ROOT + "p/" + p.slug + '/">' + esc(p.name) + "</a>", esc(p.ref.formula), esc(p.ref.mw), esc(p.ref.cas || "on report")]; })) + '<p class="small" style="margin-top:8px">For TB-500, Adamax and the blends, the formula and weight are as printed on each lot’s lab report.</p>' };
    }

    // storage and handling (sample)
    if (/\b(storage|stored|store (it|them|the vials?|this|these|my order)|how (do|should) (i|we|you) (store|keep)|keep (it|them) (cold|frozen)|fridge|freezer|refrigerat\w*|freez\w*|frozen|temperature|shelf[- ]?life|expir\w*|retest|stability|stable|arrived warm|warm when|melted|thaw\w*|light sensitive)\b/.test(l))
      return { html: "<p><b>Storage (sample handling note" + (prods[0] ? " for " + esc(prods[0].name) : "") + "):</b> keep sealed vials of lyophilized powder at −20 °C, dry and protected from light.</p><p>Vials ship in a 2-day cold pack to keep temperature swings small. If a package arrives damaged or the cold pack has failed, email photos within 48 hours with your order number for the replacement review.</p><p class=\"small\">The lot’s lab report shows its test date. Vero Labs confirms storage conditions and retest dates for each lot before launch.</p>", acts: [["Shipping policy", ROOT + "policies/#shipping"]] };

    // lab reports
    if (/\b(verify|authentic|real|fake|legit|genuine|trust (the|your) (reports?|coas?)|check (a|the|my) (lab )?reports?|validate)\b/.test(l) && /\b(reports?|coas?|certificates?|results?|lab)\b/.test(l))
      return { html: "<p><b>How to check a lab report</b></p><ol class=\"dl\"><li>The product name and amount on the report match the vial.</li><li>The lot number on the vial label matches the lot on the report.</li><li>The testing lab is named, here " + esc(LAB) + " on every report, and the report is dated.</li><li>HPLC purity and the identity result are both shown.</li><li>For extra assurance, ask the testing lab to confirm the report by its ID.</li></ol>", acts: [["All lab reports", ROOT + "coa/"]], chips: ["What is a lot number?", "What is HPLC purity?"] };
    if (/\b(what('?s| is) on|read|reading|understand)\b.*\b(reports?|coas?)\b/.test(l))
      return { html: "<p><b>What a lab report shows:</b> the testing lab and date, the product and lot, the method (HPLC), the HPLC purity with its chromatogram, and the identity result by mass spectrometry. Each report covers one lot.</p>", acts: [["How to read a report", ROOT + "#lab"], ["All lab reports", ROOT + "coa/"]] };
    if (/\b(why)\b.*\b(held|can'?t (i )?order|cannot order|not available|pending|unavailable)\b|\bwhat does held mean\b/.test(l))
      return { html: "<p>A size is <b>held</b> when its lab report isn’t posted. The store won’t sell a size without one, so every vial that ships matches a public report. Held right now: " + HELD.map(function (x) { return esc(x.p.name) + " " + esc(x.s.label); }).join(", ") + ".</p><p class=\"small\">On a held size’s product page you can ask for one email when its report is posted.</p>", acts: [["All lab reports", ROOT + "coa/"]] };
    if (/\b(which|what|who)\b.*\b(lab|labs|laboratory)\b.*\b(test|tests|tested|testing|does|do)\b|\btesting lab\b/.test(l))
      return { html: "<p>Every posted report in this catalog comes from <b>" + esc(LAB) + "</b>. Each report names the lab, the method and the date, and covers one lot.</p>", acts: [["All lab reports", ROOT + "coa/"]] };
    if (/\b(how often|every (lot|batch)|each (lot|batch)|new lot|retest(ed)?)\b/.test(l))
      return { html: "<p>Each report covers one lot. A new lot gets its own report before it goes on sale, and its size stays held until then (sample policy for Vero Labs to confirm).</p>" };
    if (/\b(endotoxin|sterility|heavy metals?|microbial|residual solvents?|water content|karl fischer)\b/.test(l))
      return { html: "<p>The catalog lists HPLC purity and identity from each lot’s report. Check the report PDF for any other tests that were run. If your lab needs additional testing, such as endotoxin or heavy metals, ask through an institutional quote.</p>", acts: [["Request a quote", ROOT + "quote/"]] };
    if (/\b(coa|coas|lab reports?|certificates? of analysis|purity|hplc|lot|batch|tested|testing|lab results?|mass spec|report)\b/.test(l)) {
      if (prods.length) return { html: "<p>Lab reports for " + prods.map(function (p) { return esc(p.name); }).join(" and ") + ":</p>" + prods.map(coaCard).join("") + '<p style="margin-top:8px" class="small">Each report covers one lot, and the lot number is printed on the report.</p>', acts: [["All lab reports", ROOT + "coa/"]], chips: ["How do I check a lab report?", "What is HPLC purity?"] };
      if (/\b(hplc|purity)\b/.test(l)) return { html: "<p>HPLC purity is the share of the tested sample that is the target compound, read from the main peak in the lab’s chromatography run for that lot. Every posted report in this catalog reads between " + PMIN + "% and " + PMAX + "%.</p>", acts: [["How to read a report", ROOT + "#lab"], ["All lab reports", ROOT + "coa/"]], chips: ["Which has the highest purity?", "What is net peptide content?"] };
      return { html: "<p>Every product page shows its lab report: the lab, the HPLC purity for that lot and a link to the PDF. A size without a posted report can’t be ordered.</p><p>Which product are you looking at?</p>", chips: P.slice(0, 5).map(function (p) { return "Lab report for " + p.name; }), acts: [["All lab reports", ROOT + "coa/"]] };
    }

    // product questions
    if (prods.length) {
      var p0 = prods[0];
      if (/\b(price|prices|cost|costs|how much|sizes?|options?|mg|amount|per vial)\b/.test(l))
        return { html: prods.map(function (p) { return productCard(p, true); }).join("") + '<p class="small" style="margin-top:8px">Prices as listed on vero-labs.com. Price per mg in brackets.</p>', chips: ["Lowest price per mg", "Compare " + p0.name + " with similar products"] };
      if (/\b(contains?|what('?s| is) in|ingredients?|components?|made of)\b/.test(l) && p0.group === "blend")
        return { html: "<p><b>" + esc(p0.name) + "</b>: " + esc(p0.identity) + ".</p>" + (p0.ref && p0.ref.contains ? "<p>Components: " + esc(p0.ref.contains.join(", ")) + ". Amounts per the lab report.</p>" : "<p>The components and amounts are listed on the lot’s lab report.</p>") + coaCard(p0) };
      if (/\b(in stock|available|held|order it|can i (buy|order))\b/.test(l))
        return { html: prods.map(function (p) { var lv = p.sizes.filter(function (s) { return s.coa; }); return "<p><b>" + esc(p.name) + "</b>: " + (lv.length === p.sizes.length ? "every size can be ordered" : lv.length ? lv.map(function (s) { return s.label; }).join(", ") + " can be ordered; " + p.sizes.filter(function (s) { return !s.coa; }).map(function (s) { return s.label; }).join(", ") + " is held until its lab report is posted" : "held until a lab report is posted") + ".</p>"; }).join("") + prods.map(function (p) { return productCard(p, true); }).join("") };
      // a full product brief: identity, reference data, sizes, lab reports and handling
      if (prods.length === 1) return { html: "<p><b>" + esc(p0.name) + "</b>: " + esc(p0.identity) + ".</p>" + productCard(p0, true) + refCard(p0) +
        '<p class="small" style="margin-top:8px">Stored at −20 °C, dry and dark · ships in a 2-day cold pack · for laboratory research use only. Reference data from public chemistry databases; the lot’s report is the authority.</p>',
        chips: ["Lab report for " + p0.name, "Compare " + p0.name + " with similar products", "Add " + p0.name + " to cart"] };
      return { html: "<p>Here’s what we list:</p>" + prods.map(function (p) { return productCard(p, true); }).join(""), acts: [["Compare " + prods.slice(0, 3).map(function (p) { return p.name; }).join(" and ")]] };
    }
    if (/\b(catalog|products?|what do you (sell|have|carry)|what('?s| is) available|menu|list|shop|show the catalog|prices?|price list|cost|how much is)\b/.test(l))
      return { html: "<p>The catalog: every size, its price, price per mg and lab report status.</p>" + P.map(function (p) { return productCard(p, false); }).join(""), acts: [["Open the catalog", ROOT + "shop/"], ["Compare products", ROOT + "compare/"]] };

    // policies (sample)
    if (/\b(packag\w*|box|label on the (box|package)|what will (it|the package) look like)\b/.test(l))
      return { html: "<p><b>Packaging (sample policy):</b> vials ship in an insulated cold pack inside a standard shipping box, with an accurate packing list and the research-use statement.</p>", acts: [["Shipping policy", ROOT + "policies/#shipping"]] };
    if (/\b(when will (it|my order) (ship|arrive)|how long (does|will) (shipping|delivery|it) take|delivery time|ship time|processing time|weekend|saturday|sunday|business days?)\b/.test(l))
      return { html: "<p><b>Timing (sample policy):</b> orders ship after the research-use review, usually within one business day, by 2-day cold-pack service, so plan on about two to three business days. Tracking is emailed when the label is created.</p>", acts: [["Shipping policy", ROOT + "policies/#shipping"]] };
    if (/\b(ship|shipping|deliver|delivery|arrive|international|canada|uk|europe|australia|mexico|overseas|cold|ice|po box|apo|fpo|carrier|usps|ups|fedex|alaska|hawaii)\b/.test(l))
      return { html: "<p><b>Shipping (sample policy):</b> US addresses only, with no P.O. boxes, APO/FPO or forwarding services. Orders ship after the research-use review, usually within one business day, by 2-day cold pack with tracking. Free shipping over " + money(VL.freeShipOver) + ", otherwise " + money(VL.flatShip) + ".</p>", acts: [["Shipping policy", ROOT + "policies/#shipping"]] };
    if (/\b(return|returns|refund|refunds|damaged|broken|wrong item|missing|exchange|replace|replacement)\b/.test(l))
      return { html: "<p><b>Returns (sample policy):</b> sales are final, but if something arrives damaged, email photos within 48 hours of delivery with your order number and we send a one-time replacement. Changes or cancellations are possible until the order is packed.</p>", acts: [["Returns policy", ROOT + "policies/#returns"]] };
    if (/\b(tax|sales tax|tax[- ]exempt|exemption)\b/.test(l))
      return { html: "<p>On the live store, tax is shown at checkout. Tax-exempt institutions can send their exemption certificate with an institutional quote request (sample policy for Vero Labs to confirm).</p>", acts: [["Request a quote", ROOT + "quote/"]] };
    if (/\b(pay|payment|card|credit|debit|crypto|bitcoin|zelle|venmo|cash ?app|paypal|apple pay|google pay|checkout|wire|ach)\b/.test(l))
      return { html: "<p>This preview doesn’t take payments. Checkout collects your research buyer details and attestation, then shows a demo order. On the live store, payment runs through the provider Vero Labs chooses. Institutions can also pay by purchase order through a quote.</p>", chips: ["How ordering works", "Purchase orders"] };
    if (/\b(attest|attestation|research use|ruo|why do you (ask|need)|organization|institution|qualify|qualified|verify|verification|researcher|who can (buy|order)|individuals?|anyone|age|how old|over 18|license|licence)\b/.test(l))
      return { html: "<p><b>Who can buy:</b> research organizations and laboratories. The buyer must be at least 18 and authorized to purchase for the organization.</p><p>Every order asks for the organization, the research use and a short attestation that nothing will be used in people or animals. It’s saved with the order and checked before anything is packed, and the store may cancel an order that doesn’t meet these terms.</p>", acts: [["Research-use terms", ROOT + "policies/#research"]] };
    if (/\b(how (do|can) (i|we) (order|buy|purchase)|can (i|we) (order|buy|purchase)|how ordering works|how to order|place an order|ordering)\b/.test(l))
      return { html: "<p><b>How ordering works</b></p><ol class=\"dl\"><li>Pick a product and size. Its lab report is on the page.</li><li>Checkout: your organization, research use and address.</li><li>Sign the research-use attestation.</li><li>Review and place the order. You get a confirmation and a tracking link.</li></ol><p class=\"small\">Buying in volume? Turn your cart into an institutional quote instead.</p>", acts: [["Open the catalog", ROOT + "shop/"], ["Quote my cart", ROOT + "quote/?cart=1"]] };
    if (/\b(account|log ?in|sign ?in|sign ?up|register|password|wishlist|wish list|save for later|saved)\b/.test(l))
      return { html: "<p>This preview has no accounts. Your cart, compare list, recently viewed products and demo orders are saved in your browser, and orders are tracked by order number. Vero Labs can add institutional accounts later.</p>", acts: [["Compare products", ROOT + "compare/"], ["Track an order", ROOT + "track/"]] };
    if (/\b(hours|business hours|when are you open|are you open|opening times)\b/.test(l))
      return { html: "<p>The team is in Monday to Friday, 9–5 ET (sample hours). Lab Desk answers any time.</p>", acts: [["Contact", ROOT + "contact/"]] };
    if (/\b(about (you|vero|the company|vero labs)|who (is|are) vero|where are you (based|located)|located|company|business name|address|legit|legitimate|trust you)\b/.test(l))
      return { html: "<p><b>Vero Labs</b> sells research peptides with the lab report on every product page. A size without a posted report can’t be ordered, and every order is qualified as a research purchase. The business name, address, phone and email go on the contact page before launch (this preview shows placeholders).</p>", acts: [["Contact", ROOT + "contact/"], ["All lab reports", ROOT + "coa/"]] };
    if (/\b(contact|email|phone|call|human|person|agent|support|help desk|talk to)\b/.test(l))
      return { html: "<p>You can reach the team from the contact page. On the live store it lists the business name, address, phone and email.</p>", acts: [["Contact", ROOT + "contact/"]] };
    if (/\b(where (can|do) i find|where is|how do i (find|get to)|navigate|site map|sitemap)\b/.test(l))
      return { html: "<p>Here’s where things are:</p><ul class=\"dl\"><li><a href=\"" + ROOT + "shop/\">Catalog</a>: every product and size</li><li><a href=\"" + ROOT + "coa/\">Lab reports</a>: every report in one place</li><li><a href=\"" + ROOT + "compare/\">Compare</a>: up to three products side by side</li><li><a href=\"" + ROOT + "quote/\">For labs</a>: institutional quotes</li><li><a href=\"" + ROOT + "track/\">Track order</a> and <a href=\"" + ROOT + "policies/\">Help</a></li></ul><p class=\"small\">Search covers all of it: press ⌘K (Ctrl K).</p>" };
    if (/\b(search|find)\b/.test(l)) return { html: "<p>Search covers every product, lab report and help page. Press ⌘K (or Ctrl K) any time.</p>", acts: [["Open search", "", "search"]] };
    var qt = q.match(/“([^”]{1,60})”/);
    if (qt) return { html: "<p>I don’t have a note on “" + esc(qt[1]) + "” yet. I can explain about 35 lab-report and chemistry terms, like lot, HPLC purity, net peptide content or CAS number, and help with products, shipping and orders.</p>", chips: ["What is a lot number?", "What is HPLC purity?", "What is a CAS number?"], noFollow: true };
    return { html: "<p>I can help with products, lab reports (COAs), reference data, comparisons, your cart, shipping, orders and institutional quotes. What do you need?</p>", tiles: true, noFollow: true };
  }
  function compareAnswer(prods, better) {
    var ps = prods.slice(0, 3);
    return { html: (better ? "<p>I can’t rank products by what they do, but here’s how they compare on the record: sizes, price per mg, HPLC purity and molecular weight.</p>" : "<p>" + ps.map(function (p) { return esc(p.name); }).join(" and ") + " side by side:</p>") + compareMini(ps) +
      '<p class="small" style="margin-top:8px">Identity and lab data only. The compare page adds lab report links, formulas, CAS numbers and storage.</p>',
      acts: [["Open the full comparison", "", "cmp:" + ps.map(function (p) { return p.slug; }).join(",")]], chips: ["Which has the lowest price per mg?", "Which has the highest purity?"] };
  }
  function rowsHelp() {
    return { html: "<p><b>The compare rows</b></p><ul class=\"dl\"><li><b>Price per mg</b>: price divided by the amount per vial.</li><li><b>HPLC purity</b>: from each size’s lab report, one lot each.</li><li><b>Report status</b>: sizes without a posted report are held.</li><li><b>Formula, weight, CAS, length</b>: reference data from public chemistry databases. The lot’s report is the authority.</li><li><b>Lowest</b> and <b>Highest</b> tags mark the extremes among the products you picked.</li></ul>" };
  }

  window.VLBrain = { answer: answer, contextChips: contextChips, glossary: function (t) { var g = glossary(String(t).toLowerCase()); return g ? { term: g[1], text: g[2] } : null; }, terms: GLOSS.length };
})();
