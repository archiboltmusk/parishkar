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

    // Deep Palash Orange / Amber top accent bar
    const g = ctx.createLinearGradient(0, 0, 1080, 0);
    g.addColorStop(0, "#ea580c");
    g.addColorStop(1, "#f59e0b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1080, 16);

    ctx.fillStyle = "#f59e0b";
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
      btn.textContent = isOn ? "✓ Noted (device)" : "+1 Note locally";
      const toggle = (e) => {
        e.stopPropagation();
        e.preventDefault();
        const cur = loadMeToo();
        if (cur.has(id)) cur.delete(id);
        else cur.add(id);
        saveMeToo(cur);
        const nowOn = cur.has(id);
        btn.classList.toggle("is-on", nowOn);
        btn.textContent = nowOn ? "✓ Noted (device)" : "+1 Note locally";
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
    if (sheet.querySelector(".ku-sheet-bar")) return;

    const text = (sheet.innerText || "").trim();
    if (text.length < 15) return;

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
    meTooBtn.textContent = on ? "✓ Confirmed (+1)" : "+1 Me Too";
    meTooBtn.addEventListener("click", () => {
      const cur = loadMeToo();
      if (cur.has(idAttr)) cur.delete(idAttr);
      else cur.add(idAttr);
      saveMeToo(cur);
      const nowOn = cur.has(idAttr);
      meTooBtn.classList.toggle("is-on", nowOn);
      meTooBtn.textContent = nowOn ? "✓ Confirmed (+1)" : "+1 Me Too";
      showToast(nowOn ? "Confirmed on this device!" : "Removed confirmation");
    });
    bar.appendChild(meTooBtn);

    const pngBtn = document.createElement("button");
    pngBtn.type = "button";
    pngBtn.className = "ku-btn";
    pngBtn.textContent = "📲 Share PNG";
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
    const bdo = findBdoInText(text);
    if (bdo && bdo.phone) {
      const callA = document.createElement("a");
      callA.className = "ku-btn";
      callA.href = `tel:${bdo.phone}`;
      callA.textContent = `📞 BDO ${bdo.block}`;
      bar.appendChild(callA);
    }

    const firstHeading = sheet.querySelector("h2, h3, .k-sheet-title");
    if (firstHeading && firstHeading.parentNode) {
      firstHeading.insertAdjacentElement("afterend", bar);
    } else {
      sheet.insertBefore(bar, sheet.firstChild);
    }

    // 2. Auto Before / After Swipe Slider if 2+ distinct content photos exist
    const imgs = Array.from(sheet.querySelectorAll("img"))
      .filter((im) => im.src && !im.src.startsWith("data:image/svg") && !im.classList.contains("k-avatar"));
    const uniq = [];
    imgs.forEach((im) => { if (!uniq.includes(im.src)) uniq.push(im.src); });
    if (uniq.length >= 2 && !sheet.querySelector(".ku-compare")) {
      const comp = document.createElement("div");
      comp.className = "ku-compare";
      comp.innerHTML = `
        <img src="${uniq[0]}" alt="Before photo" loading="lazy" />
        <img src="${uniq[1]}" alt="After photo" class="ku-compare-after" loading="lazy" />
        <span class="ku-compare-lbl ku-lbl-b">Before</span>
        <span class="ku-compare-lbl ku-lbl-a">After</span>
        <div class="ku-compare-divider"></div>
        <div class="ku-compare-knob">↔</div>
        <input type="range" min="0" max="100" value="50" aria-label="Drag to compare before and after photos" />
      `;
      const slider = comp.querySelector("input");
      slider.addEventListener("input", () => comp.style.setProperty("--ku-split", `${slider.value}%`));
      bar.insertAdjacentElement("afterend", comp);
    }
  }

  function injectFab() {
    if (document.querySelector(".ku-fab")) return;
    const fab = document.createElement("button");
    fab.type = "button";
    fab.className = "ku-fab";
    fab.setAttribute("aria-label", "Report a civic problem");
    fab.innerHTML = `<span aria-hidden="true">＋</span><span>Report</span>`;
    fab.addEventListener("click", () => {
      const trigger = document.querySelector('[data-action="report"]');
      if (trigger) trigger.click();
    });
    document.body.appendChild(fab);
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
      new MutationObserver(() => {
        if (sheetModal.getAttribute("aria-hidden") === "false") {
          setTimeout(enhanceSheet, 120);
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
})();
