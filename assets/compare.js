/* Before/after slider and tabs for the PepScrub comparison page. */
(function () {
  "use strict";
  var panes = Array.prototype.slice.call(document.querySelectorAll(".ba"));
  panes.forEach(function (ba) {
    var r = ba.querySelector(".ba-range");
    var set = function (v) { ba.style.setProperty("--x", v + "%"); };
    r.addEventListener("input", function () { set(r.value); });
    set(r.value);
    // tap/drag anywhere also works where range inputs are awkward
    var drag = false;
    var at = function (e) {
      var rect = ba.getBoundingClientRect(), x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
      var v = Math.max(0, Math.min(100, (x / rect.width) * 100));
      r.value = v; set(v);
    };
    ba.addEventListener("pointerdown", function (e) { drag = true; at(e); });
    window.addEventListener("pointerup", function () { drag = false; });
    ba.addEventListener("pointermove", function (e) { if (drag) at(e); });
  });
  var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-tab]"));
  tabs.forEach(function (t) {
    t.addEventListener("click", function () {
      tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t ? "true" : "false"); });
      panes.forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== t.getAttribute("data-tab"); });
    });
  });
  // a gentle hint: sweep the first slider once when it scrolls into view
  var first = panes[0];
  if (first && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return;
      io.disconnect();
      var r = first.querySelector(".ba-range"), t0 = performance.now();
      (function step(now) {
        var k = Math.min(1, (now - t0) / 1600), v = 50 + Math.sin(k * Math.PI * 2) * 22 * (1 - k);
        r.value = v; first.style.setProperty("--x", v + "%");
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    }, { threshold: 0.5 });
    io.observe(first);
  }
})();
