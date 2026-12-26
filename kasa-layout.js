/* Unified viewport inset store for Parishkar map (kasa.html).
   Observes #k-slideout and #k-side with ResizeObserver so .k-map-topbar, .k-map-pill,
   .cs-bar, .maplibregl-ctrl-bottom-left, and MapLibre camera padding share one truth. */
(function () {
  "use strict";

  var last = { left: 0, top: 0, bottom: 0 };
  var ro = null;
  var raf = 0;

  function computeInsets() {
    var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    if (vw <= 640) {
      return { left: 0, top: 0, bottom: 0 };
    }
    var left = 0;
    var slideout = document.getElementById("k-slideout");
    if (slideout && !slideout.hidden && document.body.classList.contains("k-slideout-open")) {
      var mode = slideout.dataset.mode || "narrow";
      var rail = 56;
      var w = mode === "wide"
        ? Math.min(680, Math.round(vw * 0.46), vw - rail)
        : Math.min(420, vw - rail);
      left = Math.max(left, Math.round(rail + w));
    }
    var side = document.getElementById("k-side");
    if (side && side.classList.contains("is-open")) {
      var rect = side.getBoundingClientRect();
      if (rect && rect.right > left) left = Math.round(rect.right);
    }
    return { left: Math.max(0, left), top: 0, bottom: 0 };
  }

  function apply(force) {
    var next = computeInsets();
    if (!force && next.left === last.left && next.top === last.top && next.bottom === last.bottom) {
      return next;
    }
    last = next;
    var root = document.documentElement.style;
    root.setProperty("--map-inset-left", next.left + "px");
    root.setProperty("--map-inset-top", next.top + "px");
    root.setProperty("--map-inset-bottom", next.bottom + "px");
    try {
      window.dispatchEvent(new CustomEvent("parishkar:inset-change", { detail: next }));
    } catch (_) {}
    return next;
  }

  function schedule() {
    if (raf) return;
    raf = requestAnimationFrame(function () {
      raf = 0;
      apply(false);
    });
  }

  function init() {
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(schedule);
      ["k-slideout", "k-side"].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) ro.observe(el);
      });
    }
    if (typeof MutationObserver !== "undefined") {
      var mo = new MutationObserver(schedule);
      mo.observe(document.body, { attributes: true, attributeFilter: ["class", "data-slideout-mode"] });
    }
    window.addEventListener("resize", schedule, { passive: true });
    apply(true);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  window.KasaLayout = {
    getInsets: function () { return { left: last.left, top: last.top, bottom: last.bottom }; },
    getLeftInset: function () { return last.left; },
    refresh: function () { return apply(true); }
  };
})();
