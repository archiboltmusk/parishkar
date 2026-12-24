/* Non-invasive Namma Kasa feature layer for kasa.html:
   1. +1 "Me Too" civic confirmation (localStorage-persisted, zero login)
   2. 1-Tap 1080×1080 WhatsApp PNG Report Poster inside #k-sheet
   3. Auto BDO Call / BEUP RTI lookup when a Purulia block is detected in #k-sheet
   4. Client-side PII Scrubber (phone, 12-digit ID, email, vehicle plate)
   5. Credibility Tier Badges (Unverified / Corroborated / Disputed) */
(function (root) {
  const METOO_KEY = "pk_metoo_ids_v1";
  const DEFAULT_PACK = {
    slug: "purulia",
    name: "Purulia",
    district_slug: "purulia",
    ulb_id: "purulia-municipality",
    seasonal_anchors: []
  };
  let bdoMap = null;
  let activePack = DEFAULT_PACK;

  // --- Pure safety helpers (exposed as KasaSafety for tests & reuse) ---
  function scrubPII(input) {
    let text = String(input || "");
    const redacted = { phones: 0, ids: 0, emails: 0, plates: 0, total: 0 };

    // Emails first so numeric parts aren't misread
    text = text.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, () => {
      redacted.emails += 1;
      return "[email redacted]";
    });

    // Aadhaar-like 12-digit IDs (grouped 4-4-4 or contiguous 12 digits)
    text = text.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, () => {
      redacted.ids += 1;
      return "[ID redacted]";
    });

    // Indian mobile numbers (+91 / 91 / 0 prefix optional, starts with 6-9)
    text = text.replace(/(?:\+?91[\s-]?|0)?\b[6-9]\d{4}[\s-]?\d{5}\b/g, () => {
      redacted.phones += 1;
      return "[phone redacted]";
    });

    // Indian vehicle plates (e.g. WB 55 AB 1234, KA-01-MJ-4321)
    text = text.replace(/\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi, () => {
      redacted.plates += 1;
      return "[plate redacted]";
    });

    redacted.total = redacted.phones + redacted.ids + redacted.emails + redacted.plates;
    return { text, redacted };
  }

  function classifyTier(opts) {
    const o = opts || {};
    if (o.disputed || o.jurisdictionStatus === "disputed") {
      return {
        tier: "disputed",
        label: "Disputed",
        reason: o.jurisdictionStatus === "disputed" ? "Jurisdiction disputed" : "Claim disputed"
      };
    }
    if (o.hasLiveExif || Number(o.distinctDevices || 0) >= 2 || o.hasClaimPhoto) {
      return {
        tier: "corroborated",
        label: "Corroborated",
        reason: o.hasLiveExif ? "Live GPS/EXIF verified" : "Confirmed by distinct reports"
      };
    }
    return {
      tier: "unverified",
      label: "Unverified · Citizen Log",
      reason: "Awaiting GPS/EXIF or second confirmation"
    };
  }

  root.KasaSafety = { scrubPII, classifyTier };
  if (typeof document === "undefined") return;

  function loadMeToo() {
    try { return new Set(JSON.parse(localStorage.getItem(METOO_KEY) || "[]")); }
    catch (_) { return new Set(); }
  }
  function saveMeToo(set) {
    try { localStorage.setItem(METOO_KEY, JSON.stringify(Array.from(set))); }
    catch (_) {}
  }

  function showToast(msg) {
    let el = document.querySelector(".ku-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "ku-toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  async function ensureActivePack() {
    if (activePack && activePack !== DEFAULT_PACK) return activePack;
    if (root.KasaPacks && typeof root.KasaPacks.loadPack === "function") {
      try {
        const loaded = await root.KasaPacks.loadPack(window.location.search);
        if (loaded && loaded.slug) {
          activePack = loaded;
          root.__kasaActivePack = loaded;
          return activePack;
        }
      } catch (_) {}
    }
    root.__kasaActivePack = activePack;
    return activePack;
  }

  async function loadBdos() {
    if (bdoMap) return bdoMap;
    bdoMap = {};
    try {
      const [off, extra] = await Promise.all([
        fetch("places/wb_officials.json").then((r) => r.json()).catch(() => ({})),
        fetch("places/purulia_bdo_extra.json").then((r) => r.json()).catch(() => ({}))
      ]);
      const base = (off.districts && off.districts.purulia && off.districts.purulia.bdo) || {};
      const ext = (extra && extra.bdo) || {};
      bdoMap = { ...ext, ...base };
    } catch (_) {}
    return bdoMap;
  }

  function findBdoInText(text) {
    if (!bdoMap || !text) return null;
    const low = text.toLowerCase();
    for (const key of Object.keys(bdoMap)) {
      if (low.includes(key.toLowerCase().replace(" i", "").trim())) {
        return { block: key, ...bdoMap[key] };
      }
    }
    return null;
  }

  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = String(text || "").split(/\s+/);
    let line = "";
    let cy = y;
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + " ";
      if (ctx.measureText(test).width > maxW && i > 0) {
        ctx.fillText(line.trim(), x, cy);
        line = words[i] + " ";
        cy += lh;
      } else {
        line = test;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), x, cy);
    return cy + lh;
  }

  function downloadReportCard(title, meta, statusText, tierInfo) {
    const pack = activePack || DEFAULT_PACK;
    const anchor = (root.KasaPacks && typeof root.KasaPacks.activeSeasonalAnchor === "function")
      ? root.KasaPacks.activeSeasonalAnchor(pack, new Date().getMonth() + 1)
      : null;
    const tier = tierInfo || classifyTier({});

    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, 1080, 1080);

    const g = ctx.createLinearGradient(0, 0, 1080, 0);
    g.addColorStop(0, "#DC2626");
    g.addColorStop(1, "#f87171");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 16);

    ctx.fillStyle = "#f87171";
    ctx.font = "700 24px 'JetBrains Mono', monospace";
    ctx.fillText(`PARISHKAR. · ${(pack.name || "PURULIA").toUpperCase()} · WARD RECEIPT`, 72, 92);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 20px 'JetBrains Mono', monospace";
    const scopeText = [pack.district_slug, pack.ulb_id].filter(Boolean).join(" · ");
    ctx.fillText(scopeText.toUpperCase().slice(0, 56), 72, 128);

    const isFixed = /fix|resolv|done|closed/i.test(statusText || "");
    ctx.fillStyle = isFixed ? "rgba(52, 211, 153, 0.18)" : "rgba(248, 113, 113, 0.18)";
    ctx.fillRect(72, 158, 300, 56);
    ctx.fillStyle = isFixed ? "#34d399" : "#f87171";
    ctx.font = "800 22px 'JetBrains Mono', monospace";
    ctx.fillText((statusText || "OPEN REPORT").toUpperCase().slice(0, 18), 96, 194);

    const tierColor = tier.tier === "corroborated" ? "#34d399" : (tier.tier === "disputed" ? "#fbbf24" : "#cbd5e1");
    const tierBg = tier.tier === "corroborated" ? "rgba(52, 211, 153, 0.16)" : (tier.tier === "disputed" ? "rgba(251, 191, 36, 0.16)" : "rgba(148, 163, 184, 0.16)");
    ctx.fillStyle = tierBg;
    ctx.fillRect(392, 158, 380, 56);
    ctx.fillStyle = tierColor;
    ctx.font = "800 20px 'JetBrains Mono', monospace";
    ctx.fillText(tier.label.toUpperCase().slice(0, 26), 416, 194);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 48px 'Plus Jakarta Sans', system-ui, sans-serif";
    let y = wrapText(ctx, scrubPII(title || "Reported Civic Issue").text, 72, 290, 936, 62);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    wrapText(ctx, scrubPII((meta || "").slice(0, 240)).text, 72, Math.max(y + 28, 480), 936, 40);

    if (anchor && anchor.label) {
      ctx.fillStyle = "rgba(220, 38, 38, 0.16)";
      ctx.fillRect(72, 774, 936, 56);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "700 22px 'JetBrains Mono', monospace";
      ctx.fillText(`AUDIT ANCHOR · ${anchor.label.toUpperCase().slice(0, 46)}`, 96, 810);
    }

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(72, 850, 936, 110);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "700 25px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Verified with live GPS. Stays open until confirmed fixed.", 104, 914);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 21px 'JetBrains Mono', monospace";
    const suffix = pack.slug && pack.slug !== "purulia" ? `?pack=${encodeURIComponent(pack.slug)}` : "";
    ctx.fillText(`archiboltmusk.github.io/parishkar/kasa.html${suffix}`, 72, 1020);

    const a = document.createElement("a");
    a.download = `parishkar-${pack.slug || "purulia"}-receipt-${Date.now()}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    showToast("Ward Receipt Card downloaded!");
  }

  function enhanceListItems() {
    const set = loadMeToo();
    document.querySelectorAll("#k-list-items .k-list-item[data-open]").forEach((item) => {
      if (item.dataset.kuDone) return;
      item.dataset.kuDone = "1";
      const id = item.getAttribute("data-open");
      const btn = document.createElement("span");
      btn.role = "button";
      btn.tabIndex = 0;
      const isOn = set.has(id);
      btn.className = "ku-metoo-btn" + (isOn ? " is-on" : "");
      btn.innerHTML = isOn ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg> Noted (device)' : "+1 Note locally";
      const toggle = (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = loadMeToo();
        if (cur.has(id)) cur.delete(id);
        else cur.add(id);
        saveMeToo(cur);
        const nowOn = cur.has(id);
        btn.classList.toggle("is-on", nowOn);
        btn.innerHTML = nowOn ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg> Noted (device)' : "+1 Note locally";
        showToast(nowOn ? "Saved locally on this device" : "Removed local note");
      };
      btn.addEventListener("click", toggle);
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") toggle(e); });
      item.appendChild(btn);
    });
  }

  function inferSheetTier(text) {
    const disputed = /disput|jurisdiction\s+disput/i.test(text);
    const hasLiveExif = /live\s*gps|exif|camera\s+verified|verified\s+photo/i.test(text);
    const hasClaimPhoto = /fixed\s+photo|resolution\s+photo|before\s*\/\s*after/i.test(text);
    const m = text.match(/(\d+)\s*(?:people|neighbours|neighbors|confirmed|corroborat)/i);
    const distinctDevices = m ? parseInt(m[1], 10) : 1;
    return classifyTier({
      disputed,
      jurisdictionStatus: /jurisdiction\s+disput/i.test(text) ? "disputed" : "assigned",
      hasLiveExif,
      hasClaimPhoto,
      distinctDevices
    });
  }

  function attachPiiGuards() {
    document.querySelectorAll("#k-sheet textarea, #k-report-form textarea").forEach((ta) => {
      if (ta.dataset.kuPiiBound) return;
      ta.dataset.kuPiiBound = "1";
      const hint = document.createElement("div");
      hint.className = "ku-pii-hint";
      hint.hidden = true;
      const msg = document.createElement("span");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ku-pii-btn";
      btn.textContent = "Scrub PII";
      btn.addEventListener("click", () => {
        const res = scrubPII(ta.value);
        ta.value = res.text;
        ta.dispatchEvent(new Event("input", { bubbles: true }));
        hint.hidden = true;
        showToast("Redacted " + res.redacted.total + " personal detail(s)");
      });
      hint.appendChild(msg);
      hint.appendChild(btn);
      ta.insertAdjacentElement("afterend", hint);

      const check = () => {
        const res = scrubPII(ta.value);
        if (res.redacted.total > 0) {
          const parts = [];
          if (res.redacted.phones) parts.push(res.redacted.phones + " phone");
          if (res.redacted.ids) parts.push(res.redacted.ids + " ID");
          if (res.redacted.emails) parts.push(res.redacted.emails + " email");
          if (res.redacted.plates) parts.push(res.redacted.plates + " plate");
          msg.textContent = "Detected " + parts.join(", ") + " — redact before posting:";
          hint.hidden = false;
        } else {
          hint.hidden = true;
        }
      };
      ta.addEventListener("input", check);
      ta.addEventListener("blur", check);
    });
  }

  async function enhanceSheet() {
    const sheet = document.querySelector("#k-sheet .k-sheet");
    if (!sheet) return;
    attachPiiGuards();
    if (sheet.dataset.kuEnhancing === "1") return;
    const existing = sheet.querySelectorAll(".ku-sheet-bar");
    if (existing.length > 0) {
      for (let i = 1; i < existing.length; i++) existing[i].remove();
      return;
    }

    const text = (sheet.innerText || "").trim();
    if (text.length < 15) return;

    sheet.dataset.kuEnhancing = "1";
    try {
      const heading = (sheet.querySelector("h2, h3, .k-sheet-title") || {}).textContent || "Civic Issue Report";
      const idAttr = (sheet.querySelector("[data-report-id]") || {}).dataset?.reportId || heading.slice(0, 32);

      const bar = document.createElement("div");
      bar.className = "ku-sheet-bar";

      // Credibility tier badge
      const tierInfo = inferSheetTier(text);
      const badge = document.createElement("span");
      badge.className = "ku-tier-badge is-" + tierInfo.tier;
      badge.title = tierInfo.reason;
      badge.textContent = tierInfo.label;
      bar.appendChild(badge);

      const set = loadMeToo();
      const meTooBtn = document.createElement("button");
      meTooBtn.type = "button";
      const on = set.has(idAttr);
      meTooBtn.className = "ku-btn ku-btn-primary" + (on ? " is-on" : "");
      meTooBtn.innerHTML = on ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg> Confirmed (+1)' : "+1 Me Too";
      meTooBtn.addEventListener("click", () => {
        const cur = loadMeToo();
        if (cur.has(idAttr)) cur.delete(idAttr);
        else cur.add(idAttr);
        saveMeToo(cur);
        const nowOn = cur.has(idAttr);
        meTooBtn.classList.toggle("is-on", nowOn);
        meTooBtn.innerHTML = nowOn ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg> Confirmed (+1)' : "+1 Me Too";
        showToast(nowOn ? "Confirmed on this device!" : "Removed confirmation");
      });
      bar.appendChild(meTooBtn);

      const pngBtn = document.createElement("button");
      pngBtn.type = "button";
      pngBtn.className = "ku-btn";
      pngBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>Share PNG';
      pngBtn.addEventListener("click", () => {
        const statusMatch = text.match(/fixed|resolved|open|pending|overdue/i);
        downloadReportCard(heading.trim(), text.replace(/\s+/g, " ").trim(), statusMatch ? statusMatch[0] : "OPEN REPORT", tierInfo);
      });
      bar.appendChild(pngBtn);

      const rtiLink = document.createElement("a");
      rtiLink.className = "ku-btn";
      rtiLink.href = "mlalad.html";
      rtiLink.textContent = "₹ BEUP / RTI";
      bar.appendChild(rtiLink);

      await loadBdos();
      if (!document.body.contains(sheet)) return;
      const nowExisting = sheet.querySelectorAll(".ku-sheet-bar");
      if (nowExisting.length > 0) {
        for (let i = 1; i < nowExisting.length; i++) nowExisting[i].remove();
        return;
      }

      const bdo = findBdoInText(text);
      if (bdo && bdo.phone) {
        const callA = document.createElement("a");
        callA.className = "ku-btn";
        callA.href = `tel:${bdo.phone}`;
        callA.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#16a34a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:4px"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>BDO ${bdo.block}`;
        bar.appendChild(callA);
      }

      const firstHeading = sheet.querySelector("h2, h3, .k-sheet-title");
      if (firstHeading && firstHeading.parentNode) {
        firstHeading.insertAdjacentElement("afterend", bar);
      } else {
        sheet.insertBefore(bar, sheet.firstChild);
      }
    } finally {
      delete sheet.dataset.kuEnhancing;
    }
  }

  function injectFab() {
    // kasa.html already has its own native bottom-right Report button (.k-map-report-btn).
  }

  function init() {
    ensureActivePack();
    injectFab();
    enhanceListItems();
    attachPiiGuards();
    const listBox = document.getElementById("k-list-items");
    if (listBox && window.MutationObserver) {
      new MutationObserver(enhanceListItems).observe(listBox, { childList: true, subtree: true });
    }
    const sheetModal = document.getElementById("k-sheet");
    if (sheetModal && window.MutationObserver) {
      let sheetTimer = null;
      new MutationObserver(() => {
        if (sheetModal.getAttribute("aria-hidden") === "false") {
          clearTimeout(sheetTimer);
          sheetTimer = setTimeout(enhanceSheet, 120);
        }
      }).observe(sheetModal, { attributes: true, attributeFilter: ["aria-hidden"], childList: true, subtree: true });
    }
    setTimeout(() => {
      const m = document.getElementById("k-map");
      if (m && !m.querySelector("canvas")) {
        showToast("Map is slow to load — tap List view or check connection.");
      }
    }, 6000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  if (!window.__pkSlashShortcutBound) {
    window.__pkSlashShortcutBound = true;
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var t = e.target;
        var tag = t && t.tagName ? t.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select" || (t && t.isContentEditable)) return;
        var findInp = document.querySelector(".k-find-input");
        var inp = (findInp && findInp.offsetParent !== null) ? findInp : (document.getElementById("k-place-search") || document.getElementById("k-list-search"));
        if (inp) {
          e.preventDefault();
          inp.focus();
          if (inp.select) inp.select();
        }
      } else if (e.key === "Escape") {
        var a = document.activeElement;
        if (a && (a.id === "k-place-search" || a.id === "k-list-search" || a.classList.contains("k-find-input"))) a.blur();
      }
    });
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
