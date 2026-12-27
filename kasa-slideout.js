/* Reusable left slide-out drawer host for Parishkar map (kasa.html).
   Injects its own critical layout styles so stale CSS caches never collapse the drawer,
   syncs dark/light theme tokens, supports wide vs. narrow modes, and strips standalone
   site-shell chrome inside same-origin iframes. */
(function () {
  "use strict";

  var ROUTES = {
    "case.html": { title: "Track case", mode: "narrow" },
    "helplines.html": { title: "Helplines", mode: "narrow" },
    "communities.html": { title: "Communities", mode: "narrow" },
    "demands.html": { title: "Demands", mode: "narrow" },
    "adopt.html": { title: "Adopt a spot", mode: "narrow" },
    "events.html": { title: "Events", mode: "narrow" },
    "calendar.html": { title: "Calendar", mode: "narrow" },
    "toilets.html": { title: "Public toilets", mode: "narrow" },
    "schools.html": { title: "Schools", mode: "narrow" },
    "waste.html": { title: "Waste & segregation", mode: "narrow" },
    "join.html": { title: "Join", mode: "narrow" },
    "suggest-feature.html": { title: "Suggest a feature", mode: "narrow" },
    "ward.html": { title: "Ward scorecard", mode: "wide" },
    "mp.html": { title: "MP profile", mode: "narrow" },
    "mla.html": { title: "MLA profile", mode: "narrow" },
    "cadre.html": { title: "IAS & IPS Directory", mode: "wide" },
    "audit.html": { title: "Asset-Jump Audit", mode: "wide" },
    "rti-ledger.html": { title: "RTI Ledger", mode: "wide" },
    "bribe-log.html": { title: "Official Fee vs. Asked", mode: "wide" },
    "anomalies.html": { title: "Public Record Flags", mode: "wide" },
    "power-tree.html": { title: "Who do I call?", mode: "narrow" },
    "mlalad.html": { title: "MP & MLA Funds", mode: "wide" },
    "escalate.html": { title: "Escalate report", mode: "narrow" },
    "add-town.html": { title: "Add your town", mode: "narrow" },
    "digest.html": { title: "Weekly digest", mode: "narrow" },
    "purulia-digest.html": { title: "WhatsApp digest", mode: "narrow" },
    "rti.html": { title: "RTI tracker", mode: "narrow" },
    "rti-letter.html": { title: "RTI letter", mode: "narrow" },
    "rti-vault.html": { title: "RTI reply vault", mode: "narrow" },
    "grievance.html": { title: "Grievance Officer", mode: "narrow" },
    "about.html": { title: "About Parishkar", mode: "narrow" },
    "offices.html": { title: "Offices & open reports", mode: "wide" },
    "noticeboard.html": { title: "Public demands", mode: "wide" },
    "promises.html": { title: "Promises tracker", mode: "wide" },
    "works.html": { title: "Public works", mode: "wide" },
    "record.html": { title: "The record", mode: "wide" },
    "districts.html": { title: "Districts", mode: "wide" },
    "changelog.html": { title: "What's new", mode: "narrow" },
    "verify.html": { title: "Verify before you share", mode: "narrow" },
    "bengaluru.html": { title: "Namma Kasa — Bengaluru", mode: "wide" },
    "municipality.html": { title: "Who runs the municipality", mode: "wide" },
    "faq.html": { title: "FAQ", mode: "narrow" },
    "how-it-works.html": { title: "How it works", mode: "narrow" },
    "rules.html": { title: "Rules & policies", mode: "narrow" },
    "partner.html": { title: "Partner with us", mode: "narrow" },
    "mcc-timeline.html": { title: "MCC timeline", mode: "narrow" },
    "accountability.html": { title: "Accountability", mode: "wide" },
    "scams.html": { title: "Common scams", mode: "wide" },
    "ward-playbook.html": { title: "Ward playbook", mode: "wide" },
    "purulia.html": { title: "Purulia Hub", mode: "wide" },
    "purulia-schools-audit.html": { title: "Purulia School Audit", mode: "wide" },
    "health-check.html": { title: "Health & Chemical Safety", mode: "wide" },
    "reforms.html": { title: "Reform Registry", mode: "wide" },
    "friction-map.html": { title: "Friction Map", mode: "wide" },
    "courts.html": { title: "Courts", mode: "wide" },
    "court-delay.html": { title: "Court Delay", mode: "wide" },
    "degree-guide.html": { title: "Degree & Placement Audit", mode: "wide" },
    "money.html": { title: "Public Money", mode: "wide" }
  };

  var LOAD_TIMEOUT_MS = 10000;
  var drawer = null;
  var titleEl = null;
  var backBtn = null;
  var closeBtn = null;
  var fullLink = null;
  var skelEl = null;
  var errEl = null;
  var errLink = null;
  var frame = null;
  var openUrl = "";
  var historyStack = [];
  var closeTimer = null;
  var loadTimer = null;
  var lastTrigger = null;
  var themeObserver = null;
  var prefetched = Object.create(null);

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function injectHostStyles() {
    if (document.getElementById("k-slideout-style")) return;
    var st = document.createElement("style");
    st.id = "k-slideout-style";
    st.textContent =
      "@keyframes kSlideoutPulse{0%,100%{opacity:.55;}50%{opacity:1;}}" +
      "#k-slideout.k-slideout{--ks-bg:var(--pk-surface,#fff);--ks-bg-2:var(--pk-surface-2,#f8fafc);--ks-bd:var(--pk-border,rgba(17,24,39,.12));--ks-fg:var(--pk-text,#0f172a);--ks-muted:var(--text-md,#475569);--ks-skel:var(--pk-surface-2,#e5e7eb);--ks-w:min(420px,calc(100vw - 56px));position:fixed!important;top:0!important;bottom:0!important;left:56px!important;z-index:950!important;width:var(--ks-w)!important;max-width:calc(100vw - 56px)!important;height:100dvh!important;margin:0!important;transform:translateX(calc(-100% - 56px))!important;opacity:0;visibility:hidden;pointer-events:none;transition:transform .28s cubic-bezier(.32,.72,0,1),width .24s cubic-bezier(.32,.72,0,1),opacity .2s ease,visibility .28s!important;background:var(--ks-bg)!important;color:var(--ks-fg);border-right:1px solid var(--ks-bd)!important;box-shadow:10px 0 32px rgba(0,0,0,.18)!important;display:flex!important;flex-direction:column!important;overflow:hidden!important;will-change:transform,opacity,width;}" +
      "html[data-theme='dark'] #k-slideout.k-slideout{--ks-bg:#111114;--ks-bg-2:#1c1c21;--ks-bd:rgba(255,255,255,.12);--ks-fg:#f4f4f5;--ks-muted:#a1a1aa;--ks-skel:#27272a;box-shadow:10px 0 36px rgba(0,0,0,.52)!important;}" +
      "#k-slideout.k-slideout[data-mode='wide']{--ks-w:min(680px,46vw,calc(100vw - 56px));}" +
      "#k-slideout.k-slideout.is-open{transform:translateX(0)!important;opacity:1;visibility:visible;pointer-events:auto;}" +
      "#k-slideout.k-slideout[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-head{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:.75rem;padding:.7rem .95rem;background:var(--ks-bg);border-bottom:1px solid var(--ks-bd);touch-action:pan-y;}" +
      "#k-slideout .k-slideout-left{display:flex;align-items:center;gap:.45rem;min-width:0;}" +
      "#k-slideout .k-slideout-back{width:28px;height:28px;flex:0 0 28px;border:1px solid var(--ks-bd);border-radius:50%;background:var(--ks-bg-2);color:var(--ks-muted);cursor:pointer;display:grid;place-items:center;padding:0;transition:background .15s ease,color .15s ease;}" +
      "#k-slideout .k-slideout-back[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-back:hover{color:var(--ks-fg);border-color:var(--pk-accent,#dc2626);}" +
      "#k-slideout .k-slideout-title{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:.95rem;font-weight:700;color:var(--ks-fg);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}" +
      "#k-slideout .k-slideout-tools{display:flex;align-items:center;gap:.5rem;flex:0 0 auto;}" +
      "#k-slideout .k-slideout-full{display:inline-flex;align-items:center;gap:4px;padding:.32rem .65rem;border:1px solid var(--ks-bd);border-radius:999px;background:var(--ks-bg-2);color:var(--ks-muted);font-size:.74rem;font-weight:600;text-decoration:none;white-space:nowrap;transition:border-color .15s ease,color .15s ease;}" +
      "#k-slideout .k-slideout-full:hover{border-color:#dc2626;color:#dc2626;}" +
      "#k-slideout .k-slideout-close{width:30px;height:30px;border:1px solid var(--ks-bd);border-radius:50%;background:var(--ks-bg-2);color:var(--ks-muted);font-size:14px;line-height:1;cursor:pointer;display:grid;place-items:center;transition:background .15s ease,color .15s ease,border-color .15s ease;}" +
      "#k-slideout .k-slideout-close:hover{color:var(--ks-fg);border-color:var(--pk-accent,#dc2626);}" +
      "#k-slideout .k-slideout-body{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;background:var(--ks-bg);}" +
      "#k-slideout .k-slideout-frame{display:block;width:100%!important;height:100%!important;min-height:0!important;border:0!important;background:var(--ks-bg)!important;overscroll-behavior:contain;opacity:0;transition:opacity .18s ease;}" +
      "#k-slideout .k-slideout-frame.is-ready{opacity:1;}" +
      "#k-slideout .k-slideout-skel{position:absolute;inset:0;padding:16px 14px;display:flex;flex-direction:column;gap:12px;background:var(--ks-bg);pointer-events:none;transition:opacity .16s ease;}" +
      "#k-slideout .k-slideout-skel[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-skel-bar{border-radius:10px;background:var(--ks-skel);animation:kSlideoutPulse 1.15s ease-in-out infinite;}" +
      "#k-slideout .k-slideout-err{position:absolute;inset:0;padding:28px 20px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:10px;background:var(--ks-bg);color:var(--ks-fg);}" +
      "#k-slideout .k-slideout-err[hidden]{display:none!important;}" +
      "#k-slideout .k-slideout-err strong{font-size:1rem;}" +
      "#k-slideout .k-slideout-err p{margin:0;font-size:.86rem;line-height:1.5;color:var(--ks-muted);}" +
      "#k-slideout .k-slideout-err-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;}" +
      "#k-slideout .k-slideout-retry{padding:.42rem .9rem;border:0;border-radius:999px;background:#dc2626;color:#fff;font:600 .82rem/1.2 inherit;cursor:pointer;}" +
      "body.k-slideout-open .k-ward-card{display:none!important;}" +
      "@media(min-width:900px){.k-map-topbar,.k-map-pill,.maplibregl-ctrl-bottom-left{transition:left .26s cubic-bezier(.32,.72,0,1)!important;}body.k-slideout-open .k-map-topbar,body.k-slideout-open .k-map-pill,body.k-slideout-open .maplibregl-ctrl-bottom-left{left:480px!important;}}" +
      "@media(min-width:1180px){body.k-slideout-open[data-slideout-mode='wide'] .k-map-topbar,body.k-slideout-open[data-slideout-mode='wide'] .k-map-pill,body.k-slideout-open[data-slideout-mode='wide'] .maplibregl-ctrl-bottom-left{left:calc(min(680px,46vw,calc(100vw - 56px)) + 64px)!important;}}" +
      "@media(max-width:640px){#k-slideout.k-slideout,#k-slideout.k-slideout[data-mode='wide']{left:0!important;--ks-w:100vw;width:100vw!important;max-width:100vw!important;transform:translateX(-100%)!important;}#k-slideout.k-slideout.is-open{transform:translateX(0)!important;}}" +
      "@media(prefers-reduced-motion:reduce){#k-slideout.k-slideout,#k-slideout .k-slideout-frame,#k-slideout .k-slideout-skel,.k-map-topbar,.k-map-pill{transition:none!important;}#k-slideout .k-slideout-skel-bar{animation:none!important;}}";
    document.head.appendChild(st);
  }

  function syncThemeToFrame() {
    try {
      var doc = frame && frame.contentDocument;
      if (!doc || !doc.documentElement) return;
      doc.documentElement.setAttribute("data-theme", currentTheme());
    } catch (_) {}
  }

  function observeTheme() {
    if (themeObserver || typeof MutationObserver === "undefined") return;
    themeObserver = new MutationObserver(syncThemeToFrame);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }

  function stripIframeChrome() {
    try {
      var doc = frame && frame.contentDocument;
      if (!doc || !doc.head) return;
      syncThemeToFrame();
      if (!doc.getElementById("k-slideout-embed")) {
        doc.documentElement.classList.add("k-embed");
        var st = doc.createElement("style");
        st.id = "k-slideout-embed";
        st.textContent =
          "html{scroll-behavior:smooth;}" +
          ".k-nav,.k-footer,.an-footer,.ps-nav,.ps-hub-bar,.ps-breadcrumb,.ps-tabs,.ps-footer,.ps-top-btn,.ps-offline-pill,.ps-skip-link,.br-fab,.br-back,.mp-footer,.mp-topbar .mp-back,.au-footer,.pt-footer,.rlg-footer,footer.footer{display:none!important;}" +
          "body{padding-top:0!important;padding-bottom:20px!important;margin-top:0!important;background:var(--pk-surface,#fff)!important;color:var(--text-hi,var(--pk-text,inherit))!important;}" +
          "html[data-theme='dark'] body{background:#111114!important;color:#f4f4f5!important;}" +
          "main{padding:.85rem 14px 2rem!important;}";
        doc.head.appendChild(st);
      }
      if (!doc.documentElement.dataset.kSlideoutEsc) {
        doc.documentElement.dataset.kSlideoutEsc = "1";
        doc.addEventListener("keydown", function (ev) {
          if (ev.key === "Escape" && drawer && !drawer.hidden) {
            close();
          }
        });
      }
    } catch (_) {}
  }

  function clearLoadTimer() {
    if (loadTimer) {
      clearTimeout(loadTimer);
      loadTimer = null;
    }
  }

  function setLoading(loading) {
    clearLoadTimer();
    if (errEl) errEl.hidden = true;
    if (skelEl) skelEl.hidden = !loading;
    if (frame) frame.classList.toggle("is-ready", !loading);
    if (loading) {
      loadTimer = setTimeout(function () {
        if (drawer && !drawer.hidden && skelEl && !skelEl.hidden) {
          skelEl.hidden = true;
          if (errLink) errLink.href = openUrl || "#";
          if (errEl) errEl.hidden = false;
        }
      }, LOAD_TIMEOUT_MS);
    }
  }

  function syncUrl(panelUrl, replace) {
    try {
      var u = new URL(location.href);
      if (panelUrl) {
        u.searchParams.set("panel", panelUrl);
      } else {
        u.searchParams.delete("panel");
        u.searchParams.delete("rep");
      }
      var next = u.pathname + u.search + u.hash;
      if (u.href === location.href) return;
      if (replace) history.replaceState({ kSlideoutPanel: panelUrl || "" }, "", next);
      else history.pushState({ kSlideoutPanel: panelUrl || "" }, "", next);
    } catch (_) {}
  }

  function prefetchRoute(url) {
    if (!url || prefetched[url]) return;
    prefetched[url] = true;
    try {
      var link = document.createElement("link");
      link.rel = "prefetch";
      link.as = "document";
      link.href = url;
      document.head.appendChild(link);
    } catch (_) {}
  }

  function bindSwipeClose(el) {
    var startX = 0;
    var startY = 0;
    var tracking = false;
    el.addEventListener("touchstart", function (e) {
      if (!window.matchMedia || !window.matchMedia("(max-width: 640px)").matches) return;
      if (!e.touches || e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (!tracking || !e.changedTouches || !e.changedTouches.length) return;
      tracking = false;
      var dx = e.changedTouches[0].clientX - startX;
      var dy = e.changedTouches[0].clientY - startY;
      if (dx < -72 && Math.abs(dy) < 48) close();
    }, { passive: true });
  }

  function ensureDrawer() {
    injectHostStyles();
    observeTheme();
    if (drawer) return drawer;
    drawer = document.createElement("aside");
    drawer.id = "k-slideout";
    drawer.className = "k-slideout";
    drawer.setAttribute("aria-hidden", "true");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-label", "Details panel");
    drawer.hidden = true;
    drawer.innerHTML =
      '<div class="k-slideout-head">' +
        '<div class="k-slideout-left">' +
          '<button type="button" class="k-slideout-back" id="k-slideout-back" aria-label="Go back" hidden><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg></button>' +
          '<strong class="k-slideout-title" id="k-slideout-title">Details</strong>' +
        '</div>' +
        '<div class="k-slideout-tools">' +
          '<a class="k-slideout-full" id="k-slideout-full" href="#" target="_blank" rel="noopener" title="Open full page">' +
            'Open full page ' +
            '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>' +
          '</a>' +
          '<button type="button" class="k-slideout-close" id="k-slideout-close" aria-label="Close panel"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>' +
        '</div>' +
      '</div>' +
      '<div class="k-slideout-pulse" id="k-slideout-pulse" hidden style="padding:.32rem .85rem;font-size:.72rem;display:flex;flex-wrap:wrap;gap:.35rem .65rem;align-items:center;border-bottom:1px solid rgba(148,163,184,.22);background:rgba(148,163,184,.07);"></div>' +
      '<div class="k-slideout-body">' +
        '<div class="k-slideout-skel" id="k-slideout-skel" aria-hidden="true">' +
          '<div class="k-slideout-skel-bar" style="height:26px;width:62%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:14px;width:88%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:86px;width:100%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:120px;width:100%;"></div>' +
          '<div class="k-slideout-skel-bar" style="height:56px;width:100%;"></div>' +
        '</div>' +
        '<div class="k-slideout-err" id="k-slideout-err" hidden>' +
          '<strong>This page is taking too long to load</strong>' +
          '<p>Your connection may be slow or offline. You can retry inside the panel or open the full page directly.</p>' +
          '<div class="k-slideout-err-actions">' +
            '<button type="button" class="k-slideout-retry" id="k-slideout-retry">Try again</button>' +
            '<a class="k-slideout-full" id="k-slideout-err-link" href="#" target="_blank" rel="noopener">Open full page ↗</a>' +
          '</div>' +
        '</div>' +
        '<iframe class="k-slideout-frame" id="k-slideout-frame" title="Panel content" loading="eager"></iframe>' +
      '</div>' +
      '<div class="k-slideout-actions" id="k-slideout-actions" style="display:flex;flex-wrap:wrap;gap:.35rem;padding:.45rem .75rem;border-top:1px solid rgba(148,163,184,.25);background:inherit;align-items:center;flex-shrink:0;">' +
        '<a href="kasa.html?report=new" data-no-slideout="1" style="padding:.32rem .72rem;border-radius:7px;background:#15803d;color:#fff;text-decoration:none;font-size:.74rem;font-weight:700;">Report Live</a>' +
        '<button type="button" id="k-slideout-wa-report" style="padding:.28rem .58rem;border-radius:7px;border:1px solid rgba(21,128,61,.55);background:transparent;color:#15803d;font-size:.72rem;font-weight:600;cursor:pointer;">WhatsApp</button>' +
        '<button type="button" data-so-nav="rti-letter.html" style="padding:.28rem .58rem;border-radius:7px;border:1px solid currentColor;background:transparent;color:inherit;font-size:.72rem;font-weight:600;cursor:pointer;">Draft RTI</button>' +
        '<details style="position:relative;margin-left:auto;">' +
          '<summary style="list-style:none;padding:.28rem .55rem;border-radius:7px;border:1px solid rgba(148,163,184,.45);font-size:.71rem;cursor:pointer;user-select:none;">More ▾</summary>' +
          '<div style="position:absolute;right:0;bottom:calc(100% + 6px);min-width:155px;padding:.35rem;border-radius:9px;border:1px solid rgba(148,163,184,.35);background:var(--surface,#fff);color:inherit;box-shadow:0 8px 24px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:.2rem;z-index:20;">' +
            '<button type="button" data-so-nav="purulia.html" data-prl-only="1" hidden style="text-align:left;padding:.32rem .5rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">Purulia Hub</button>' +
            '<button type="button" data-so-nav="purulia-schools-audit.html" data-prl-only="1" hidden style="text-align:left;padding:.32rem .5rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">Schools Audit</button>' +
            '<button type="button" data-so-nav="health-check.html" style="text-align:left;padding:.32rem .5rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">Health &amp; Safety</button>' +
            '<button type="button" data-so-nav="bribe-log.html" style="text-align:left;padding:.32rem .5rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">RTPS SLA Timer</button>' +
            '<button type="button" data-so-nav="reforms.html" style="text-align:left;padding:.32rem .5rem;border:0;border-radius:6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">Reform Registry</button>' +
            '<button type="button" id="k-slideout-copy" style="text-align:left;padding:.32rem .5rem;border:0;border-top:1px solid rgba(148,163,184,.25);border-radius:0 0 6px 6px;background:transparent;color:inherit;font-size:.74rem;cursor:pointer;">Copy clean link</button>' +
          '</div>' +
        '</details>' +
      '</div>';
    document.body.appendChild(drawer);
    titleEl = drawer.querySelector("#k-slideout-title");
    backBtn = drawer.querySelector("#k-slideout-back");
    closeBtn = drawer.querySelector("#k-slideout-close");
    fullLink = drawer.querySelector("#k-slideout-full");
    skelEl = drawer.querySelector("#k-slideout-skel");
    errEl = drawer.querySelector("#k-slideout-err");
    errLink = drawer.querySelector("#k-slideout-err-link");
    frame = drawer.querySelector("#k-slideout-frame");

    bindSwipeClose(drawer.querySelector(".k-slideout-head"));

    function isBn() {
      try { return (localStorage.getItem("kasa_lang") || document.documentElement.lang || "en").toLowerCase().indexOf("bn") === 0; }
      catch (_) { return false; }
    }
    var actBar = drawer.querySelector("#k-slideout-actions");
    function syncActionLang() {
      if (!drawer) return;
      var bn = isBn();
      var rLive = drawer.querySelector('a[href="kasa.html?report=new"]');
      if (rLive) rLive.textContent = bn ? "ছবি তুলে রিপোর্ট" : "Report Live";
      var waBtn = drawer.querySelector("#k-slideout-wa-report");
      if (waBtn) waBtn.textContent = bn ? "হোয়াটসঅ্যাপ" : "WhatsApp";
      var rtiBtn = drawer.querySelector('[data-so-nav="rti-letter.html"]');
      if (rtiBtn) rtiBtn.textContent = bn ? "RTI লিখুন" : "Draft RTI";
      var moreSum = drawer.querySelector("#k-slideout-actions summary");
      if (moreSum) moreSum.textContent = bn ? "আরও ▾" : "More ▾";
      var cBtn = drawer.querySelector("#k-slideout-copy");
      if (cBtn && cBtn.textContent !== "Copied" && cBtn.textContent !== "কপি হয়েছে") {
        cBtn.textContent = bn ? "লিঙ্ক কপি" : "Copy clean link";
      }
      var mMap = {
        "purulia.html": bn ? "পুরুলিয়া হাব" : "Purulia Hub",
        "purulia-schools-audit.html": bn ? "স্কুল অডিট" : "Schools Audit",
        "health-check.html": bn ? "স্বাস্থ্য ও নিরাপত্তা" : "Health & Safety",
        "bribe-log.html": bn ? "RTPS সময়সীমা" : "RTPS SLA Timer",
        "reforms.html": bn ? "সংস্কার তালিকা" : "Reform Registry"
      };
      Object.keys(mMap).forEach(function (k) {
        var el = drawer.querySelector('[data-so-nav="' + k + '"]');
        if (el) el.textContent = mMap[k];
      });
    }
    syncActionLang();
    try {
      new MutationObserver(syncActionLang).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    } catch (_) {}
    if (actBar) {
      actBar.addEventListener("click", function (ev) {
        var b = ev.target && ev.target.closest && ev.target.closest("[data-so-nav]");
        if (!b) return;
        var target = b.getAttribute("data-so-nav");
        if (target) open(target);
      });
    }
    var waRepBtn = drawer.querySelector("#k-slideout-wa-report");
    if (waRepBtn) {
      waRepBtn.addEventListener("click", function () {
        var repUrl = location.origin + location.pathname + "?report=new";
        var msg = isBn()
          ? ("লাইভ ক্যামেরা ছবি ও GPS সহ আপনার এলাকার সমস্যা রিপোর্ট করুন Parishkar-এ: " + repUrl)
          : ("Report a civic issue with a live camera photo & GPS on Parishkar: " + repUrl);
        window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
      });
    }
    var copyLinkBtn = drawer.querySelector("#k-slideout-copy");
    if (copyLinkBtn) {
      copyLinkBtn.addEventListener("click", function () {
        var cleanUrl = openUrl ? (location.origin + new URL(openUrl, location.href).pathname + new URL(openUrl, location.href).search) : (location.origin + location.pathname);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(cleanUrl).then(function () {
            copyLinkBtn.textContent = "Copied";
            setTimeout(function () { copyLinkBtn.textContent = "Copy link"; }, 1800);
          }).catch(function () {});
        }
      });
    }
    var pulseEl = drawer.querySelector("#k-slideout-pulse");
    var _prlPulseLoaded = false;
    var _prlPulseHtml = "";
    function isPuruliaUrl(u) {
      var s = String(u || "").toLowerCase();
      return /purulia|seat=35\b|pc[:%]3a35\b|d=purulia|place=purulia/.test(s);
    }
    function applyDistrictScope(activeUrl) {
      var showPrl = isPuruliaUrl(activeUrl);
      if (drawer) {
        drawer.querySelectorAll("[data-prl-only]").forEach(function (el) { el.hidden = !showPrl; });
      }
      if (!pulseEl) return;
      if (!showPrl) { pulseEl.hidden = true; return; }
      if (_prlPulseHtml) { pulseEl.innerHTML = _prlPulseHtml; pulseEl.hidden = false; return; }
      if (_prlPulseLoaded) return;
      _prlPulseLoaded = true;
      Promise.all([
        fetch("places/purulia_mplads_works.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
        fetch("places/outcomes.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
      ]).then(function (res) {
        var doc = res[0], out = res[1];
        var parts = [];
        if (doc && doc.totals) {
          var t = doc.totals;
          if (t.total_amount_crore != null && t.allocated_limit_crore != null) {
            parts.push("<strong>Purulia MPLADS:</strong> ₹" + t.total_amount_crore + " / ₹" + t.allocated_limit_crore + " Cr");
          }
          if (t.cluster_works_ge_2 != null && t.works != null) {
            parts.push(t.cluster_works_ge_2 + "/" + t.works + " cluster works");
          }
        }
        if (out) {
          parts.push("RTIs filed: " + (out.rtis_filed || 0) + " · Replies: " + (out.replies_uploaded || 0) + " · Fixed: " + (out.verified_fixed || 0));
        }
        if (parts.length) {
          _prlPulseHtml = parts.join(" · ");
          if (isPuruliaUrl(openUrl)) {
            pulseEl.innerHTML = _prlPulseHtml;
            pulseEl.hidden = false;
          }
        }
      });
    }
    drawer.__applyDistrictScope = applyDistrictScope;

    drawer.querySelector("#k-slideout-retry").addEventListener("click", function () {
      if (!openUrl) return;
      setLoading(true);
      frame.src = openUrl;
    });

    frame.addEventListener("load", function () {
      stripIframeChrome();
      setLoading(false);
      try {
        var loc = frame.contentWindow && frame.contentWindow.location;
        if (loc && loc.origin === location.origin) {
          var next = loc.pathname + loc.search + loc.hash;
          var lowPath = (loc.pathname || "").toLowerCase();
          if (lowPath.endsWith("/kasa.html") || lowPath.endsWith("/index.html") || lowPath === "/kasa.html" || lowPath === "/index.html") {
            close({ replaceUrl: true });
            if (location.href !== loc.href) location.href = next;
            return;
          }
          if (next && next !== "about:blank") {
            var r = matchRoute(next);
            var resolvedTitle = (r && r.title) || (frame.contentDocument && frame.contentDocument.title ? frame.contentDocument.title.split("—")[0].trim() : "") || "Details";
            var resolvedMode = (r && r.mode) || drawer.dataset.mode || "wide";
            titleEl.textContent = resolvedTitle;
            drawer.dataset.mode = resolvedMode;
            document.body.dataset.slideoutMode = resolvedMode;
            if (next !== openUrl) {
              openUrl = next;
              fullLink.href = next;
              if (drawer && drawer.__applyDistrictScope) drawer.__applyDistrictScope(next);
              if (!historyStack.length || historyStack[historyStack.length - 1].url !== next) {
                historyStack.push({ url: next, title: resolvedTitle, mode: resolvedMode });
                if (backBtn) backBtn.hidden = historyStack.length < 2;
              }
              if (r && !drawer.hidden) syncUrl(r.url, true);
            }
          }
        }
      } catch (_) {}
    });

    backBtn.addEventListener("click", function () {
      if (historyStack.length < 2) return;
      historyStack.pop();
      var prev = historyStack[historyStack.length - 1];
      drawer.dataset.mode = prev.mode || "wide";
      document.body.dataset.slideoutMode = drawer.dataset.mode;
      titleEl.textContent = prev.title || "Details";
      fullLink.href = prev.url;
      openUrl = prev.url;
      setLoading(true);
      frame.src = prev.url;
      backBtn.hidden = historyStack.length < 2;
      syncUrl(prev.url, true);
    });

    closeBtn.addEventListener("click", function () {
      close();
    });

    return drawer;
  }

  function matchRoute(href) {
    if (!href) return null;
    try {
      var u = new URL(href, location.href);
      if (u.origin !== location.origin) return null;
      var file = (u.pathname.split("/").pop() || "").toLowerCase();
      var cfg = ROUTES[file];
      if (!cfg) return null;
      return { url: u.pathname + u.search + u.hash, file: file, title: cfg.title, mode: cfg.mode };
    } catch (_) {
      return null;
    }
  }

  function closeReportSheetIfOpen() {
    var drawerEl = document.getElementById("k-drawer");
    if (drawerEl && drawerEl.classList.contains("open")) {
      var dClose = document.getElementById("k-drawer-close");
      if (dClose) dClose.click();
    }
    ["k-sheet", "k-rep"].forEach(function (mid) {
      var m = document.getElementById(mid);
      if (m && m.getAttribute("aria-hidden") === "false") {
        var cBtn = m.querySelector("[data-close]");
        if (cBtn) cBtn.click();
      }
    });
    var wc = document.getElementById("k-ward-card");
    if (wc) {
      wc.hidden = true;
      wc.classList.remove("is-preview", "is-pinned");
    }
  }


  function getLeftInset() {
    if (!drawer || drawer.hidden || !document.body.classList.contains("k-slideout-open")) return 0;
    if (window.innerWidth <= 640) return 0;
    var vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    var mode = drawer.dataset.mode || "narrow";
    var rail = 56;
    var w = mode === "wide" ? Math.min(680, Math.round(vw * 0.46), vw - rail) : Math.min(420, vw - rail);
    return Math.max(0, Math.round(rail + w));
  }

  function syncMapInset() {
    var left = getLeftInset();
    document.documentElement.style.setProperty("--map-inset-left", left + "px");
    try {
      window.dispatchEvent(new CustomEvent("parishkar:inset-change", { detail: { left: left } }));
    } catch (_) {}
  }

  var _insetResizeTimer = null;
  window.addEventListener("resize", function () {
    if (_insetResizeTimer) clearTimeout(_insetResizeTimer);
    _insetResizeTimer = setTimeout(syncMapInset, 80);
  });

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.type !== "parishkar:panel-url") return;
    if (!drawer || drawer.hidden) return;
    var nextUrl = e.data.url;
    if (typeof nextUrl === "string" && nextUrl) {
      var route = matchRoute(nextUrl);
      if (route) {
        openUrl = route.url;
        if (fullLink) fullLink.href = route.url;
        try {
          var u = new URL(location.href);
          u.searchParams.set("panel", route.url);
          if (typeof e.data.rep === "string" && e.data.rep) u.searchParams.set("rep", e.data.rep);
          history.replaceState(null, "", u.pathname + u.search + u.hash);
        } catch (_) {}
      }
    }
  });

  function open(href, opts) {
    var route = matchRoute(href);
    var url = route ? route.url : href;
    var title = (opts && opts.title) || (route && route.title) || "Details";
    var mode = (opts && opts.mode) || (route && route.mode) || "narrow";
    var fromPopstate = !!(opts && opts.fromPopstate);
    if (opts && opts.trigger) lastTrigger = opts.trigger;
    ensureDrawer();
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = null;
    }
    closeReportSheetIfOpen();
    drawer.dataset.mode = mode;
    titleEl.textContent = title;
    fullLink.href = url;
    if (drawer && drawer.__applyDistrictScope) drawer.__applyDistrictScope(url);
    if (openUrl !== url) {
      openUrl = url;
      setLoading(true);
      frame.src = url;
      if (!historyStack.length || historyStack[historyStack.length - 1].url !== url) {
        historyStack.push({ url: url, title: title, mode: mode });
      }
    } else {
      syncThemeToFrame();
      setLoading(false);
    }
    if (backBtn) backBtn.hidden = historyStack.length < 2;
    drawer.hidden = false;
    drawer.setAttribute("aria-hidden", "false");
    document.body.classList.add("k-slideout-open");
    document.body.dataset.slideoutMode = mode;
    syncMapInset();
    if (!fromPopstate && route) syncUrl(route.url, !!(opts && opts.replaceUrl));
    requestAnimationFrame(function () {
      if (drawer && !drawer.hidden) {
        drawer.classList.add("is-open");
        if (!fromPopstate && closeBtn) closeBtn.focus({ preventScroll: true });
      }
    });
  }

  function close(opts) {
    if (!drawer) return;
    clearLoadTimer();
    var fromPopstate = !!(opts && opts.fromPopstate);
    var hasRep = false;
    try { hasRep = new URL(location.href).searchParams.has("rep"); } catch (_) {}
    var replaceUrl = (opts && opts.replaceUrl !== undefined) ? !!opts.replaceUrl : hasRep;
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("k-slideout-open");
    delete document.body.dataset.slideoutMode;
    syncMapInset();
    historyStack = [];
    if (backBtn) backBtn.hidden = true;
    if (!fromPopstate) syncUrl("", replaceUrl);
    var trigger = lastTrigger;
    lastTrigger = null;
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(function () {
      if (drawer && !drawer.classList.contains("is-open")) {
        drawer.hidden = true;
        if (trigger && typeof trigger.focus === "function" && document.body.contains(trigger)) {
          trigger.focus({ preventScroll: true });
        }
      }
      closeTimer = null;
    }, 280);
  }

  function syncFromLocation() {
    try {
      var panel = new URL(location.href).searchParams.get("panel");
      if (panel) {
        var route = matchRoute(panel);
        if (route) {
          open(route.url, { title: route.title, mode: route.mode, fromPopstate: true });
          return;
        }
      }
      if (drawer && !drawer.hidden) {
        close({ fromPopstate: true });
      }
    } catch (_) {}
  }

  document.addEventListener("pointerenter", function (e) {
    var a = e.target && e.target.closest && e.target.closest("a[href]");
    if (!a || a.hasAttribute("data-no-slideout")) return;
    var target = (a.getAttribute("target") || "").toLowerCase();
    if (target && target !== "_self") return;
    var route = matchRoute(a.getAttribute("href"));
    if (route) prefetchRoute(route.url);
  }, true);

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    if (a.closest("#k-slideout")) return;
    if (a.hasAttribute("data-no-slideout")) return;
    var target = (a.getAttribute("target") || "").toLowerCase();
    if (target && target !== "_self") return;
    var route = matchRoute(a.getAttribute("href"));
    if (!route) return;
    e.preventDefault();
    open(route.url, { title: route.title, mode: route.mode, trigger: a });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && drawer && !drawer.hidden) {
      close();
    }
  });

  window.addEventListener("popstate", syncFromLocation);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", syncFromLocation, { once: true });
  } else {
    syncFromLocation();
  }

  window.KasaSlideout = { open: open, close: close, getLeftInset: getLeftInset, routes: ROUTES };
})();


/* Custom floating dropdowns for #k-filter-severity & #k-filter-status (native <select> preserved & synced) */
(function () {
  var DOT_MAP = {
    minor: '#d97706',
    severe: '#b91c1c',
    critical: '#991b1b',
    open: '#dc2626',
    claimed: '#7c3aed',
    resolved: '#16a34a'
  };
  var CHEV = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

  function enhanceSelect(sel) {
    if (!sel || sel.dataset.ddEnhanced) return;
    sel.dataset.ddEnhanced = '1';

    var wrap = document.createElement('div');
    wrap.className = 'k-dd';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'k-dd-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');

    var menu = document.createElement('div');
    menu.className = 'k-dd-menu';
    menu.setAttribute('role', 'listbox');
    menu.hidden = true;

    sel.parentNode.insertBefore(wrap, sel);
    wrap.appendChild(btn);
    wrap.appendChild(menu);
    wrap.appendChild(sel);
    sel.classList.add('k-dd-native');

    function render() {
      var cur = sel.options[sel.selectedIndex] || sel.options[0];
      btn.innerHTML = '<span>' + (cur ? cur.textContent : '') + '</span><span class="k-dd-chev">' + CHEV + '</span>';
      menu.innerHTML = '';
      for (var i = 0; i < sel.options.length; i++) {
        (function (opt) {
          var item = document.createElement('button');
          item.type = 'button';
          item.className = 'k-dd-opt';
          item.setAttribute('role', 'option');
          item.setAttribute('aria-selected', String(opt.value === sel.value));
          var dot = DOT_MAP[opt.value]
            ? '<span class="k-dd-dot" style="background:' + DOT_MAP[opt.value] + '"></span>'
            : '';
          var check = opt.value === sel.value ? '<span class="k-dd-check" aria-hidden="true">✓</span>' : '';
          item.innerHTML = dot + '<span class="k-dd-label">' + opt.textContent + '</span>' + check;
          item.addEventListener('click', function () {
            sel.value = opt.value;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            close();
            render();
            btn.focus();
          });
          menu.appendChild(item);
        })(sel.options[i]);
      }
    }

    function open() {
      document.querySelectorAll('.k-dd.is-open').forEach(function (el) {
        if (el !== wrap) {
          el.classList.remove('is-open');
          var m = el.querySelector('.k-dd-menu');
          var b = el.querySelector('.k-dd-btn');
          if (m) m.hidden = true;
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      });
      render();
      wrap.classList.add('is-open');
      menu.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
    }

    function close() {
      wrap.classList.remove('is-open');
      menu.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) open(); else close();
    });
    document.addEventListener('click', function (e) {
      if (!wrap.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !menu.hidden) { close(); btn.focus(); }
    });
    sel.addEventListener('change', render);
    render();
  }

  function init() {
    enhanceSelect(document.getElementById('k-filter-severity'));
    enhanceSelect(document.getElementById('k-filter-status'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

(function () {
  var PRIMARY = { '': 1, garbage: 1, drain: 1, road: 1, streetlight: 1, water: 1 };
  var SHORT_LABEL = { '': 'All', garbage: 'Garbage', drain: 'Drain', road: 'Road', streetlight: 'Streetlight', water: 'Water' };
  var showMore = false;

  function cleanLabel(txt) {
    return (txt || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').trim();
  }

  function initFilterPopover() {
    var catSel = document.getElementById('k-filter-category');
    var chipBox = document.getElementById('k-cat-chips');
    var resetBtn = document.getElementById('k-filter-reset');
    var closeBtn = document.getElementById('k-filter-close');
    var toggleBtn = document.getElementById('k-filter-toggle');
    var topbar = document.querySelector('.k-map-topbar');
    var sevSel = document.getElementById('k-filter-severity');
    var stSel = document.getElementById('k-filter-status');
    var wardInp = document.getElementById('k-search-ward');
    var layerSel = document.getElementById('k-layer-select');

    function updateReset() {
      if (!resetBtn) return;
      var active = !!(
        (catSel && catSel.value) ||
        (sevSel && sevSel.value) ||
        (stSel && stSel.value) ||
        (wardInp && wardInp.value) ||
        (layerSel && layerSel.value && layerSel.value !== 'reports')
      );
      resetBtn.hidden = !active;
    }

    function renderChips() {
      if (!catSel || !chipBox) return;
      var opts = Array.prototype.slice.call(catSel.options);
      if (!opts.length) return;
      var hasActiveHidden = false;
      var hiddenCount = 0;
      opts.forEach(function (o) {
        if (!PRIMARY[o.value]) {
          hiddenCount++;
          if (o.value === catSel.value) hasActiveHidden = true;
        }
      });
      var expanded = showMore || hasActiveHidden;
      chipBox.innerHTML = '';
      opts.forEach(function (o) {
        var isPrimary = !!PRIMARY[o.value];
        if (!isPrimary && !expanded) return;
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'k-chip' + (o.value === catSel.value ? ' is-active' : '');
        b.textContent = SHORT_LABEL[o.value] || cleanLabel(o.textContent);
        b.setAttribute('aria-pressed', o.value === catSel.value ? 'true' : 'false');
        b.addEventListener('click', function () {
          if (catSel.value === o.value) return;
          catSel.value = o.value;
          catSel.dispatchEvent(new Event('change', { bubbles: true }));
          renderChips();
          updateReset();
        });
        chipBox.appendChild(b);
      });
      if (hiddenCount > 0) {
        var more = document.createElement('button');
        more.type = 'button';
        more.className = 'k-chip k-chip-more';
        more.textContent = expanded ? 'Less' : 'More (' + hiddenCount + ')';
        more.addEventListener('click', function () {
          showMore = !showMore;
          renderChips();
        });
        chipBox.appendChild(more);
      }
      updateReset();
    }


    var barEl = document.getElementById('k-filter-bar');
    function positionPopover() {
      if (!barEl || !toggleBtn || window.innerWidth < 900) return;
      var r = toggleBtn.getBoundingClientRect();
      var w = barEl.offsetWidth || 332;
      var left = Math.min(Math.max(68, Math.round(r.left)), window.innerWidth - w - 16);
      barEl.style.setProperty('top', Math.round(r.bottom + 10) + 'px', 'important');
      barEl.style.setProperty('left', left + 'px', 'important');
    }
    if (toggleBtn && barEl) {
      toggleBtn.addEventListener('click', function () {
        requestAnimationFrame(positionPopover);
      });
      window.addEventListener('resize', function () {
        if (topbar && topbar.classList.contains('k-filters-open')) positionPopover();
      });
    }

    if (closeBtn && topbar) {
      closeBtn.addEventListener('click', function () {
        topbar.classList.remove('k-filters-open');
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', 'false');
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        [catSel, sevSel, stSel].forEach(function (el) {
          if (el && el.value) {
            el.value = '';
            el.dispatchEvent(new Event('change', { bubbles: true }));
          }
        });
        if (wardInp && wardInp.value) {
          wardInp.value = '';
          wardInp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        if (layerSel && layerSel.value !== 'reports') {
          layerSel.value = 'reports';
          layerSel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        renderChips();
        updateReset();
      });
    }

    [catSel, sevSel, stSel, layerSel].forEach(function (el) {
      if (el) el.addEventListener('change', function () { renderChips(); updateReset(); });
    });
    if (wardInp) wardInp.addEventListener('input', updateReset);

    if (catSel && window.MutationObserver) {
      new MutationObserver(renderChips).observe(catSel, { childList: true });
    }
    renderChips();
    updateReset();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFilterPopover);
  else initFilterPopover();
})();

(function () {
  function initPlaceRail() {
    var link = document.getElementById('k-rail-place');
    var pick = document.getElementById('k-place-pick');
    var dlg = document.getElementById('k-place-dialog');
    if (!link || !dlg) return;

    link.addEventListener('click', function (e) {
      e.preventDefault();
      if (dlg.open && typeof dlg.close === 'function') {
        dlg.close();
        return;
      }
      if (pick) pick.click();
      else if (typeof dlg.showModal === 'function') dlg.showModal();
    });

    // Close when clicking the soft backdrop outside the dialog card
    dlg.addEventListener('click', function (e) {
      if (e.target === dlg && typeof dlg.close === 'function') dlg.close();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPlaceRail);
  else initPlaceRail();
})();
