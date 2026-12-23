/* Non-invasive Namma Kasa feature layer for kasa.html:
   1. +1 "Me Too" civic confirmation (localStorage-persisted, zero login)
   2. 1-Tap 1080×1080 WhatsApp PNG Report Poster inside #k-sheet
   3. Interactive Before / After Swipe Slider when a report has 2+ photos
   4. Auto BDO Call / BEUP RTI lookup when a Purulia block is detected in #k-sheet
   5. Floating Liquid Glass "Report +" button triggering existing [data-action="report"] */
(function () {
  const METOO_KEY = "pk_metoo_ids_v1";
  let bdoMap = null;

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

  function downloadReportCard(title, meta, statusText) {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, 1080, 1080);

    // GOV.UK Civic Blue top accent bar
    const g = ctx.createLinearGradient(0, 0, 1080, 0);
    g.addColorStop(0, "#1D4ED8");
    g.addColorStop(1, "#60a5fa");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 16);

    ctx.fillStyle = "#60a5fa";
    ctx.font = "700 26px 'JetBrains Mono', monospace";
    ctx.fillText("PARISHKAR BENGAL · PUBLIC CIVIC REPORT", 72, 96);

    const isFixed = /fix|resolv|done|closed/i.test(statusText || "");
    ctx.fillStyle = isFixed ? "rgba(52, 211, 153, 0.18)" : "rgba(248, 113, 113, 0.18)";
    ctx.fillRect(72, 138, 420, 58);
    ctx.fillStyle = isFixed ? "#34d399" : "#f87171";
    ctx.font = "800 24px 'JetBrains Mono', monospace";
    ctx.fillText((statusText || "OPEN REPORT").toUpperCase().slice(0, 26), 96, 176);

    ctx.fillStyle = "#f1f5f9";
    ctx.font = "800 50px 'Plus Jakarta Sans', system-ui, sans-serif";
    let y = wrapText(ctx, title || "Reported Civic Issue", 72, 276, 936, 64);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 28px 'Plus Jakarta Sans', system-ui, sans-serif";
    wrapText(ctx, (meta || "").slice(0, 220), 72, Math.max(y + 28, 480), 936, 40);

    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(72, 850, 936, 110);
    ctx.fillStyle = "#f1f5f9";
    ctx.font = "700 26px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText("Verified with live GPS. Stays open until confirmed fixed.", 104, 914);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 22px 'JetBrains Mono', monospace";
    ctx.fillText("archiboltmusk.github.io/parishkar/kasa.html", 72, 1020);

    const a = document.createElement("a");
    a.download = `parishkar-report-${Date.now()}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    showToast("Report PNG card downloaded!");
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

  async function enhanceSheet() {
    const sheet = document.querySelector("#k-sheet .k-sheet");
    if (!sheet) return;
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

      // 1. Action bar: +1 Me Too, PNG Poster, BDO Call, BEUP RTI
      const bar = document.createElement("div");
      bar.className = "ku-sheet-bar";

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
        downloadReportCard(heading.trim(), text.replace(/\s+/g, " ").trim(), statusMatch ? statusMatch[0] : "OPEN REPORT");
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

    // 2. Do NOT auto-scrape arbitrary <img> tags inside #k-sheet into a fake Before/After slider.
    // Representative portraits (e.g. /reps/*.webp, .k-rep-photo) live inside the sheet and were
    // mistakenly paired with the report photo on unresolved issues. Genuine Before/After pairs
    // are rendered natively by kasa.js beforeAfter(r.photo, r.claim.photo | r.resolvedPhoto).
  }

  function injectFab() {
    // kasa.html already has its own native bottom-right Report button (.k-map-report-btn).
    // Do NOT inject a second overlapping FAB.
  }

  function init() {
    injectFab();
    enhanceListItems();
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
    // Loophole guard: if map canvas hasn't rendered after 6s, guide user to List view gracefully.
    setTimeout(() => {
      const m = document.getElementById("k-map");
      if (m && !m.querySelector("canvas")) {
        showToast("Map is slow to load — tap List view or check connection.");
      }
    }, 6000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  // Global '/' shortcut to focus search (#k-place-search), 'Esc' to blur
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
})();
