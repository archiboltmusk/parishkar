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
  let dmInfo = null;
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

  function normalizeRedactBox(x1, y1, x2, y2, maxW, maxH) {
    const wBound = Math.max(0, Number(maxW) || 0);
    const hBound = Math.max(0, Number(maxH) || 0);
    const clamp = (v, hi) => Math.max(0, Math.min(hi, v));
    const ax = clamp(Number(x1) || 0, wBound);
    const ay = clamp(Number(y1) || 0, hBound);
    const bx = clamp(Number(x2) || 0, wBound);
    const by = clamp(Number(y2) || 0, hBound);
    return {
      x: Math.round(Math.min(ax, bx)),
      y: Math.round(Math.min(ay, by)),
      w: Math.round(Math.abs(bx - ax)),
      h: Math.round(Math.abs(by - ay))
    };
  }

  function haversineMeters(aLat, aLng, bLat, bLng) {
    const la1 = Number(aLat), lo1 = Number(aLng), la2 = Number(bLat), lo2 = Number(bLng);
    if (![la1, lo1, la2, lo2].every(Number.isFinite)) return Infinity;
    const rad = (n) => n * Math.PI / 180;
    const dLat = rad(la2 - la1);
    const dLng = rad(lo2 - lo1);
    const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(dLng / 2) ** 2;
    return 6371000 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  }

  function findNearbyDuplicates(candidate, reports, radiusMeters) {
    const c = candidate || {};
    const radius = Number.isFinite(Number(radiusMeters)) ? Number(radiusMeters) : 75;
    if (!Number.isFinite(Number(c.lat)) || !Number.isFinite(Number(c.lng))) return [];
    const cat = c.category ? String(c.category).toLowerCase() : "";
    const out = [];
    for (const r of (Array.isArray(reports) ? reports : [])) {
      if (!r || r.duplicate) continue;
      if (c.id != null && String(r.id) === String(c.id)) continue;
      if (r.status === "resolved") continue;
      if (cat && r.category && String(r.category).toLowerCase() !== cat) continue;
      const d = haversineMeters(c.lat, c.lng, r.lat, r.lng);
      if (d <= radius) out.push({ id: r.id, distanceM: Math.round(d), category: r.category, status: r.status });
    }
    out.sort((a, b) => a.distanceM - b.distanceM);
    return out;
  }

  function checkResolutionProof(opts) {
    const o = opts || {};
    const isResolved = /fix|resolv|closed/i.test(String(o.status || ""));
    if (!isResolved) {
      return { verified: false, flag: "open", label: "Unresolved" };
    }
    if (!o.hasAfterPhoto) {
      return {
        verified: false,
        flag: "no_after_photo",
        label: "Marked fixed — no after-photo attached"
      };
    }
    if (o.hasBeforePhoto && Number(o.verifiedCount || 0) >= 1) {
      return {
        verified: true,
        flag: "diff_verified",
        label: "Before / after proof confirmed"
      };
    }
    return {
      verified: false,
      flag: "awaiting_confirm",
      label: "After-photo attached — awaiting confirmation"
    };
  }

  function parseWardStatsText(text) {
    const raw = String(text || "");
    const grab = (re) => {
      const m = raw.match(re);
      return m ? parseInt(m[1], 10) : 0;
    };
    return {
      reported: grab(/(\d+)\s*reported/i),
      open: grab(/(\d+)\s*(?:open|unresolved)/i),
      fixed: grab(/(\d+)\s*(?:fixed|resolved)/i),
      fake: grab(/(\d+)\s*(?:fake|rejected)/i)
    };
  }

  function extractSheetMetrics(text) {
    const raw = String(text || "");
    const daysMatch = raw.match(/(\d+)\s*days?\s*(?:open|ago|unresolved|pending)/i);
    const seenMatch = raw.match(/(\d+)\s*(?:people\s*saw|person\s*saw|saw\s*this|seen|neighbours|neighbors)/i);
    const wardMatch = raw.match(/\bward\s*(?:no\.?\s*)?#?(\d+)/i);
    return {
      daysOpen: daysMatch ? parseInt(daysMatch[1], 10) : null,
      peopleSaw: seenMatch ? parseInt(seenMatch[1], 10) : null,
      wardNum: wardMatch ? wardMatch[1] : ""
    };
  }

  function buildRtiLetterUrl(info) {
    const o = info || {};
    const params = new URLSearchParams();
    if (o.issue) params.set("issue", String(o.issue).slice(0, 120));
    if (o.ward) params.set("ward", String(o.ward));
    if (o.days != null && Number.isFinite(Number(o.days))) params.set("days", String(o.days));
    const qs = params.toString();
    return qs ? `rti-letter.html?${qs}` : "rti-letter.html";
  }

  function assessPhotoBrightness(avgLuma) {
    const l = Number(avgLuma);
    if (!Number.isFinite(l)) return { isDark: false, level: "unknown", hint: "" };
    if (l < 25) {
      return { isDark: true, level: "very_dark", hint: "Very dark photo — move into light or use flash" };
    }
    if (l < 65) {
      return { isDark: true, level: "dark", hint: "It is dark. Stand close so the photo is clear" };
    }
    return { isDark: false, level: "ok", hint: "" };
  }

  const PACK_CENTERS = [
    { slug: "bengaluru", name: "Bengaluru", lat: 12.9716, lng: 77.5946, radiusKm: 65 }
  ];

  function detectViewportPack(lat, lng, activeSlug, extraCenters) {
    const la = Number(lat), ln = Number(lng);
    if (!Number.isFinite(la) || !Number.isFinite(ln)) return null;
    const current = String(activeSlug || "").toLowerCase();
    const list = Array.isArray(extraCenters) && extraCenters.length ? extraCenters : PACK_CENTERS;
    let best = null, bestDist = Infinity;
    for (const c of list) {
      if (!c || !c.slug || c.slug === current) continue;
      const d = haversineMeters(la, ln, c.lat, c.lng) / 1000;
      const lim = Number(c.radiusKm) || 60;
      if (d <= lim && d < bestDist) {
        best = c;
        bestDist = d;
      }
    }
    return best;
  }

  function assessGpsAccuracy(meters) {
    const m = Number(meters);
    if (!Number.isFinite(m) || m <= 0) {
      return { locked: false, status: "searching", label: "Finding your location — stand still for a moment" };
    }
    if (m <= 25) {
      return { locked: true, status: "locked", label: `Exact spot locked (±${Math.round(m)} m)` };
    }
    if (m <= 60) {
      return { locked: false, status: "settling", label: `Improving accuracy (±${Math.round(m)} m)` };
    }
    return { locked: false, status: "weak", label: `Stand still for a moment (±${Math.round(m)} m)` };
  }

  root.KasaSafety = {
    scrubPII,
    classifyTier,
    normalizeRedactBox,
    haversineMeters,
    findNearbyDuplicates,
    checkResolutionProof,
    parseWardStatsText,
    extractSheetMetrics,
    buildRtiLetterUrl,
    assessPhotoBrightness,
    assessGpsAccuracy,
    detectViewportPack
  };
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
      const pur = (off.districts && off.districts.purulia) || {};
      dmInfo = pur.dm && pur.dm.name ? pur.dm : null;
      const base = pur.bdo || {};
      const ext = (extra && extra.bdo) || {};
      bdoMap = { ...ext, ...base };
    } catch (_) {}
    return bdoMap;
  }

  let contractorsData = null;
  async function loadContractors() {
    if (contractorsData) return contractorsData;
    contractorsData = [];
    try {
      const json = await fetch("places/purulia_contractors.json").then((r) => r.json()).catch(() => ({}));
      const list = Array.isArray(json.entries) ? json.entries : [];
      contractorsData = list.filter((e) => e && e.name && e.category && e.source_url && /^https?:\/\//i.test(e.source_url));
    } catch (_) {}
    return contractorsData;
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
      (item.querySelector(".k-list-main") || item).appendChild(btn);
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

      // Floating "I saw this too" overlay pill on report photo + anonymous trust note
      const gallery = sheet.querySelector(".k-gallery");
      if (gallery && gallery.querySelector("img") && !gallery.querySelector(".ku-photo-overlay-btn")) {
        gallery.classList.add("ku-photo-wrap");
        const ovBtn = document.createElement("button");
        ovBtn.type = "button";
        const syncOv = (active) => {
          ovBtn.className = "ku-photo-overlay-btn" + (active ? " is-on" : "");
          ovBtn.textContent = active ? "✓ I saw this too" : "👍 I saw this too";
        };
        syncOv(loadMeToo().has(idAttr));
        ovBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          const cur = loadMeToo();
          if (cur.has(idAttr)) cur.delete(idAttr);
          else cur.add(idAttr);
          saveMeToo(cur);
          const nowOn = cur.has(idAttr);
          syncOv(nowOn);
          meTooBtn.classList.toggle("is-on", nowOn);
          meTooBtn.innerHTML = nowOn ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px"><path d="M20 6 9 17l-5-5"/></svg> Confirmed (+1)' : "+1 Me Too";
          showToast(nowOn ? "Confirmed on this device!" : "Removed confirmation");
        });
        gallery.appendChild(ovBtn);
        if (!sheet.querySelector(".ku-anon-note")) {
          const anon = document.createElement("div");
          anon.className = "ku-anon-note";
          anon.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg><span>All reports are anonymous</span>';
          gallery.insertAdjacentElement("afterend", anon);
        }
      }

      // 3-column summary strip (real extracted values only; "—" when unavailable)
      const metrics = extractSheetMetrics(text);
      const isResolvedState = /^fixed\b|^resolved\b|marked fixed|status.*resolved/i.test((sheet.querySelector(".k-sheet-state") || {}).textContent || "");
      if (!sheet.querySelector(".ku-stat-strip") && (metrics.peopleSaw != null || metrics.daysOpen != null)) {
        const strip = document.createElement("div");
        strip.className = "ku-stat-strip";
        const cells = [
          { val: metrics.peopleSaw != null ? String(metrics.peopleSaw) : "—", lbl: "People saw it" },
          { val: metrics.daysOpen != null ? String(metrics.daysOpen) : "—", lbl: "Days open" },
          { val: heading.trim().slice(0, 18) || "Civic Issue", lbl: "Issue" }
        ];
        strip.innerHTML = cells.map((c) => `<div class="ku-stat-cell"><b>${c.val.replace(/</g, "&lt;")}</b><span>${c.lbl}</span></div>`).join("");
        bar.insertAdjacentElement("afterend", strip);
      }

      // Escalation age card + pre-filled formal complaint letter handoff (open reports >= 7 days)
      if (!isResolvedState && metrics.daysOpen != null && metrics.daysOpen >= 7 && !sheet.querySelector(".ku-esc-card")) {
        const pack = activePack || DEFAULT_PACK;
        const wardLabel = metrics.wardNum ? `Ward ${metrics.wardNum}` : (pack.name || "Purulia");
        const tweetText = `${heading.trim()} (${wardLabel}) has been open for ${metrics.daysOpen} days on Parishkar.`;
        const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}&url=${encodeURIComponent(window.location.href)}`;
        const rtiUrl = buildRtiLetterUrl({
          issue: heading.trim(),
          ward: metrics.wardNum,
          days: metrics.daysOpen
        });
        const escCard = document.createElement("div");
        escCard.className = "ku-esc-card";
        escCard.innerHTML = `
          <div class="ku-esc-title">${metrics.daysOpen} days open</div>
          <p class="ku-esc-sub">Past expected turnaround. Public escalation and formal letters reach officials faster.</p>
          <div class="ku-esc-actions">
            <a class="ku-esc-btn ku-esc-x" href="${tweetUrl}" target="_blank" rel="noopener">Post on X</a>
            <a class="ku-esc-btn ku-esc-outline" href="escalate.html">Escalate</a>
          </div>
          <a class="ku-letter-row" href="${rtiUrl}">
            <span class="ku-letter-ico" aria-hidden="true">✉</span>
            <span class="ku-letter-txt"><b>Write a formal complaint letter</b><small>Pre-filled for ${wardLabel}</small></span>
            <span class="ku-letter-arr" aria-hidden="true">›</span>
          </a>
        `;
        const anchorEl = sheet.querySelector(".ku-stat-strip") || bar;
        anchorEl.insertAdjacentElement("afterend", escCard);
      }

      // Visual "Know Your Ward / Block" escalation ladder (verified places/wb_officials.json only)
      if ((dmInfo || bdo) && !sheet.querySelector(".ku-hier-card")) {
        const esc = (s) => String(s || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
        const wardBadge = metrics.wardNum ? `Ward #${esc(metrics.wardNum)}` : (bdo && bdo.block ? `${esc(bdo.block)} Block` : "Purulia District");
        const dmHtml = dmInfo ? `
          <div class="ku-hier-node">
            <span class="ku-hier-tag">DM</span>
            <div class="ku-hier-info">
              <b>${esc(dmInfo.role || "District Magistrate")}</b>
              <span>${esc(dmInfo.name)}</span>
              <div class="ku-hier-contact">
                ${dmInfo.phone ? `<a href="tel:${esc(dmInfo.phone)}">${esc(dmInfo.phone)}</a>` : ""}
                ${dmInfo.email ? `<a href="mailto:${esc(dmInfo.email)}">Email</a>` : ""}
              </div>
            </div>
          </div>` : "";
        const bdoHtml = (bdo && bdo.phone) ? `
          <div class="ku-hier-line" aria-hidden="true"></div>
          <div class="ku-hier-node is-primary">
            <span class="ku-hier-tag is-red">BDO</span>
            <div class="ku-hier-info">
              <b>Block Development Officer · Start here</b>
              <span>${esc(bdo.block)}</span>
              <div class="ku-hier-contact">
                <a href="tel:${esc(bdo.phone)}">${esc(bdo.phone)}</a>
              </div>
            </div>
          </div>` : "";
        const hierCard = document.createElement("div");
        hierCard.className = "ku-hier-card";
        hierCard.innerHTML = `
          <div class="ku-hier-kicker">Know your escalation chain</div>
          <div class="ku-hier-pill">${wardBadge}</div>
          <div class="ku-hier-tree">${dmHtml}${bdoHtml}</div>
          <div class="ku-hier-links">
            <a href="offices.html">All offices →</a>
            <a href="mp.html">MP &amp; MLA records →</a>
          </div>
        `;
        const mountAfter = sheet.querySelector(".ku-esc-card") || sheet.querySelector(".ku-stat-strip") || bar;
        mountAfter.insertAdjacentElement("afterend", hierCard);
      }

      // Source-backed contractors card (renders only entries with verified https:// source_url)
      const contractors = await loadContractors();
      if (contractors.length && !sheet.querySelector(".ku-contractors-card")) {
        const wNum = metrics.wardNum ? String(metrics.wardNum) : "";
        const matched = contractors.filter((e) => !e.ward || String(e.ward) === wNum);
        if (matched.length) {
          const escC = (s) => String(s || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
          const ctrCard = document.createElement("div");
          ctrCard.className = "ku-contractors-card";
          ctrCard.innerHTML = `
            <div class="ku-ctr-kicker">Contractors</div>
            ${matched.map((c) => `
              <div class="ku-ctr-row">
                <div class="ku-ctr-meta">
                  <small>${escC(c.category)}</small>
                  <b>${escC(c.name)}</b>
                  ${c.note ? `<small>${escC(c.note)}</small>` : ""}
                </div>
                <a class="ku-ctr-src" href="${escC(c.source_url)}" target="_blank" rel="noopener">Source ↗</a>
              </div>`).join("")}
            <p class="ku-ctr-foot">Public tender records only.</p>
          `;
          const ctrAnchor = sheet.querySelector(".ku-hier-card") || sheet.querySelector(".ku-esc-card") || sheet.querySelector(".ku-stat-strip") || bar;
          ctrAnchor.insertAdjacentElement("afterend", ctrCard);
        }
      }

      // Resolution photo before/after diff check (prevents silent "fixed on paper" closures)
      if (isResolvedState) {
        const hasDiffSlider = !!sheet.querySelector(".k-ba-slider, .ku-compare");
        const hasBeforeImg = !!sheet.querySelector(".k-gallery img, .k-ba-slider img");
        const confirmMatch = text.match(/(\d+)\s*(?:confirm|verified\s+by)/i);
        const proof = checkResolutionProof({
          status: "resolved",
          hasBeforePhoto: hasBeforeImg,
          hasAfterPhoto: hasDiffSlider,
          verifiedCount: confirmMatch ? parseInt(confirmMatch[1], 10) : 0
        });
        if (!sheet.querySelector(".ku-proof-note")) {
          const note = document.createElement("div");
          note.className = "ku-proof-note is-" + proof.flag;
          note.textContent = proof.label;
          bar.insertAdjacentElement("afterend", note);
        }
      }
    } finally {
      delete sheet.dataset.kuEnhancing;
    }
  }

  function pixelateBox(ctx, sourceCanvas, box) {
    if (!box || box.w < 2 || box.h < 2) return;
    const blockSize = Math.max(10, Math.round(Math.max(sourceCanvas.width, sourceCanvas.height) / 48));
    const sw = Math.max(2, Math.round(box.w / blockSize));
    const sh = Math.max(2, Math.round(box.h / blockSize));
    const tiny = document.createElement("canvas");
    tiny.width = sw;
    tiny.height = sh;
    const tctx = tiny.getContext("2d");
    tctx.imageSmoothingEnabled = true;
    tctx.drawImage(sourceCanvas, box.x, box.y, box.w, box.h, 0, 0, sw, sh);
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, sw, sh, box.x, box.y, box.w, box.h);
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  function openRedactModal(imgEl) {
    if (!imgEl || !imgEl.src) return;
    if (document.querySelector(".ku-redact-modal")) return;

    const modal = document.createElement("div");
    modal.className = "ku-redact-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Blur or redact photo");

    const card = document.createElement("div");
    card.className = "ku-redact-card";

    const head = document.createElement("div");
    head.className = "ku-redact-head";
    const headText = document.createElement("div");
    const title = document.createElement("h3");
    title.className = "ku-redact-title";
    title.textContent = "Blur / redact photo on-device";
    const sub = document.createElement("p");
    sub.className = "ku-redact-sub";
    sub.textContent = "Drag boxes over faces, vehicle plates, or IDs. Applied locally before upload.";
    headText.appendChild(title);
    headText.appendChild(sub);
    head.appendChild(headText);

    const stage = document.createElement("div");
    stage.className = "ku-redact-stage";
    const canvas = document.createElement("canvas");
    canvas.className = "ku-redact-canvas";
    stage.appendChild(canvas);

    const toolbar = document.createElement("div");
    toolbar.className = "ku-redact-toolbar";
    const leftGroup = document.createElement("div");
    leftGroup.className = "ku-redact-group";
    const undoBtn = document.createElement("button");
    undoBtn.type = "button";
    undoBtn.className = "ku-redact-btn";
    undoBtn.textContent = "Undo";
    undoBtn.disabled = true;
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "ku-redact-btn";
    clearBtn.textContent = "Clear";
    clearBtn.disabled = true;
    leftGroup.appendChild(undoBtn);
    leftGroup.appendChild(clearBtn);

    const rightGroup = document.createElement("div");
    rightGroup.className = "ku-redact-group";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "ku-redact-btn";
    cancelBtn.textContent = "Cancel";
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = "ku-redact-btn ku-redact-btn-apply";
    applyBtn.textContent = "Apply redacted photo";
    applyBtn.disabled = true;
    rightGroup.appendChild(cancelBtn);
    rightGroup.appendChild(applyBtn);

    toolbar.appendChild(leftGroup);
    toolbar.appendChild(rightGroup);

    card.appendChild(head);
    card.appendChild(stage);
    card.appendChild(toolbar);
    modal.appendChild(card);
    document.body.appendChild(modal);

    const boxes = [];
    let dragStart = null;
    let activeBox = null;
    const srcCanvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    function updateButtons() {
      const hasBoxes = boxes.length > 0;
      undoBtn.disabled = !hasBoxes;
      clearBtn.disabled = !hasBoxes;
      applyBtn.disabled = !hasBoxes;
    }

    function render(showOutline) {
      if (!srcCanvas.width || !srcCanvas.height) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(srcCanvas, 0, 0);
      for (let i = 0; i < boxes.length; i++) {
        pixelateBox(ctx, srcCanvas, boxes[i]);
      }
      if (showOutline && activeBox && activeBox.w >= 2 && activeBox.h >= 2) {
        pixelateBox(ctx, srcCanvas, activeBox);
        ctx.save();
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = Math.max(2, Math.round(canvas.width / 240));
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(activeBox.x, activeBox.y, activeBox.w, activeBox.h);
        ctx.restore();
      }
    }

    function close() {
      document.removeEventListener("keydown", onKey);
      modal.remove();
    }

    function onKey(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    }
    document.addEventListener("keydown", onKey);

    function toCanvasPoint(e) {
      const rect = canvas.getBoundingClientRect();
      const sx = rect.width ? canvas.width / rect.width : 1;
      const sy = rect.height ? canvas.height / rect.height : 1;
      return {
        x: (e.clientX - rect.left) * sx,
        y: (e.clientY - rect.top) * sy
      };
    }

    canvas.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      }
      dragStart = toCanvasPoint(e);
      activeBox = null;
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!dragStart) return;
      e.preventDefault();
      const pt = toCanvasPoint(e);
      activeBox = normalizeRedactBox(dragStart.x, dragStart.y, pt.x, pt.y, canvas.width, canvas.height);
      render(true);
    });

    function finishDrag() {
      if (!dragStart) return;
      if (activeBox && activeBox.w >= 6 && activeBox.h >= 6) {
        boxes.push(activeBox);
      }
      dragStart = null;
      activeBox = null;
      updateButtons();
      render(false);
    }
    canvas.addEventListener("pointerup", finishDrag);
    canvas.addEventListener("pointercancel", finishDrag);

    undoBtn.addEventListener("click", () => {
      boxes.pop();
      updateButtons();
      render(false);
    });
    clearBtn.addEventListener("click", () => {
      boxes.length = 0;
      updateButtons();
      render(false);
    });
    cancelBtn.addEventListener("click", close);
    modal.addEventListener("click", (e) => {
      if (e.target === modal) close();
    });

    applyBtn.addEventListener("click", () => {
      if (!boxes.length) return;
      render(false);
      applyBtn.disabled = true;
      canvas.toBlob((blob) => {
        if (!blob) {
          applyBtn.disabled = false;
          showToast("Could not export redacted photo");
          return;
        }
        const fileInput = document.getElementById("k-photo-file");
        let appliedViaInput = false;
        if (fileInput && typeof DataTransfer === "function" && typeof File === "function") {
          try {
            const redactedFile = new File([blob], `redacted-${Date.now()}.jpg`, { type: "image/jpeg" });
            const dt = new DataTransfer();
            dt.items.add(redactedFile);
            fileInput.files = dt.files;
            fileInput.dispatchEvent(new Event("change", { bubbles: true }));
            appliedViaInput = true;
          } catch (_) {}
        }
        if (!appliedViaInput && imgEl) {
          const url = URL.createObjectURL(blob);
          imgEl.src = url;
        }
        showToast("Redacted photo applied (original cleared)");
        close();
      }, "image/jpeg", 0.85);
    });

    const loader = new Image();
    loader.crossOrigin = "anonymous";
    loader.onload = () => {
      const natW = loader.naturalWidth || loader.width;
      const natH = loader.naturalHeight || loader.height;
      const maxEdge = 1280;
      const scale = Math.min(1, maxEdge / Math.max(natW, natH, 1));
      const w = Math.max(1, Math.round(natW * scale));
      const h = Math.max(1, Math.round(natH * scale));
      srcCanvas.width = w;
      srcCanvas.height = h;
      canvas.width = w;
      canvas.height = h;
      srcCanvas.getContext("2d").drawImage(loader, 0, 0, w, h);
      render(false);
    };
    loader.onerror = () => {
      showToast("Unable to load photo for redaction");
      close();
    };
    loader.src = imgEl.src;
  }

  function checkPreviewBrightness(img, preview) {
    const existing = document.querySelector(".ku-bright-hint");
    if (!img || !img.getAttribute("src")) {
      if (existing) existing.remove();
      return;
    }
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.onload = () => {
      try {
        const c = document.createElement("canvas");
        c.width = 32;
        c.height = 32;
        const ctx = c.getContext("2d");
        ctx.drawImage(probe, 0, 0, 32, 32);
        const data = ctx.getImageData(0, 0, 32, 32).data;
        let sum = 0;
        for (let i = 0; i < data.length; i += 4) {
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        }
        const avg = sum / (data.length / 4);
        const res = assessPhotoBrightness(avg);
        let pill = document.querySelector(".ku-bright-hint");
        if (!res.isDark) {
          if (pill) pill.remove();
          return;
        }
        if (!pill) {
          pill = document.createElement("div");
          pill.className = "ku-bright-hint";
          pill.setAttribute("role", "status");
          preview.insertAdjacentElement("afterend", pill);
        }
        pill.textContent = res.hint;
      } catch (_) {}
    };
    probe.src = img.src;
  }

  function enhancePhotoPreview() {
    const preview = document.getElementById("k-photo-preview");
    if (!preview) return;
    const img = preview.querySelector("img");
    let trigger = document.querySelector(".ku-redact-trigger");
    if (!img || !img.getAttribute("src")) {
      if (trigger) trigger.remove();
      const oldHint = document.querySelector(".ku-bright-hint");
      if (oldHint) oldHint.remove();
      return;
    }
    if (!trigger) {
      trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "ku-redact-trigger";
      trigger.textContent = "Blur / redact faces or plates";
      trigger.addEventListener("click", () => {
        const currentImg = preview.querySelector("img");
        if (currentImg) openRedactModal(currentImg);
      });
      preview.insertAdjacentElement("afterend", trigger);
    }
    checkPreviewBrightness(img, preview);
  }

  function injectFab() {
    // kasa.html already has its own native bottom-right Report button (.k-map-report-btn).
  }

  function downloadWardCard(info) {
    const pack = activePack || DEFAULT_PACK;
    const anchor = (root.KasaPacks && typeof root.KasaPacks.activeSeasonalAnchor === "function")
      ? root.KasaPacks.activeSeasonalAnchor(pack, new Date().getMonth() + 1)
      : null;

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 630;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#09090b";
    ctx.fillRect(0, 0, 1200, 630);

    const g = ctx.createLinearGradient(0, 0, 1200, 0);
    g.addColorStop(0, "#DC2626");
    g.addColorStop(1, "#f87171");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1200, 14);

    ctx.fillStyle = "#f87171";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText(`PARISHKAR. · ${(pack.name || "PURULIA").toUpperCase()} · WARD SCORECARD`, 64, 72);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 18px 'JetBrains Mono', monospace";
    const scopeText = [pack.district_slug, pack.ulb_id].filter(Boolean).join(" · ");
    ctx.fillText(scopeText.toUpperCase().slice(0, 64), 64, 104);

    const cleanTitle = scrubPII(info.title || "Ward Scorecard").text;
    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 54px 'Plus Jakarta Sans', system-ui, sans-serif";
    ctx.fillText(cleanTitle.slice(0, 32), 64, 182);

    if (info.sub) {
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "600 26px 'Plus Jakarta Sans', system-ui, sans-serif";
      ctx.fillText(scrubPII(info.sub).text.slice(0, 56), 64, 228);
    }

    const stats = info.stats || { reported: 0, open: 0, fixed: 0, fake: 0 };
    const tiles = [
      { label: "OPEN", val: String(stats.open), bg: "rgba(248, 113, 113, 0.16)", color: "#f87171" },
      { label: "FIXED", val: String(stats.fixed), bg: "rgba(52, 211, 153, 0.16)", color: "#34d399" },
      { label: "REPORTED", val: String(stats.reported), bg: "rgba(148, 163, 184, 0.16)", color: "#f8fafc" }
    ];
    tiles.forEach((t, i) => {
      const x = 64 + i * 366;
      ctx.fillStyle = t.bg;
      ctx.fillRect(x, 282, 340, 156);
      ctx.fillStyle = t.color;
      ctx.font = "800 66px 'JetBrains Mono', monospace";
      ctx.fillText(t.val, x + 28, 368);
      ctx.font = "700 20px 'JetBrains Mono', monospace";
      ctx.fillText(t.label, x + 28, 412);
    });

    if (stats.fake > 0) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.18)";
      ctx.fillRect(64, 462, 340, 48);
      ctx.fillStyle = "#fde68a";
      ctx.font = "700 20px 'JetBrains Mono', monospace";
      ctx.fillText(`${stats.fake} FAKE CLAIM(S) REJECTED`, 84, 493);
    } else if (anchor && anchor.label) {
      ctx.fillStyle = "rgba(220, 38, 38, 0.16)";
      ctx.fillRect(64, 462, 1072, 48);
      ctx.fillStyle = "#fca5a5";
      ctx.font = "700 20px 'JetBrains Mono', monospace";
      ctx.fillText(`AUDIT ANCHOR · ${anchor.label.toUpperCase().slice(0, 56)}`, 84, 493);
    }

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 20px 'JetBrains Mono', monospace";
    const wardNum = (cleanTitle.match(/(\d+)/) || [])[1];
    const params = [];
    if (pack.slug && pack.slug !== "purulia") params.push(`pack=${encodeURIComponent(pack.slug)}`);
    if (wardNum) params.push(`ward=${encodeURIComponent(wardNum)}`);
    const suffix = params.length ? `?${params.join("&")}` : "";
    ctx.fillText(`archiboltmusk.github.io/parishkar/kasa.html${suffix}`, 64, 572);

    const a = document.createElement("a");
    a.download = `parishkar-${pack.slug || "purulia"}-ward-${wardNum || "card"}-og.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    showToast("Ward OG card downloaded!");
  }

  function enhanceWardCard() {
    const wc = document.getElementById("k-ward-card");
    if (!wc || wc.hidden || !wc.classList.contains("is-pinned")) return;
    const actions = wc.querySelector(".k-ward-actions");
    if (!actions || actions.querySelector(".ku-ward-png-btn")) return;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "k-ward-filter ku-ward-png-btn";
    btn.textContent = "Export OG PNG";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const title = (wc.querySelector(".k-ward-title") || {}).textContent || "Ward";
      const sub = (wc.querySelector(".k-ward-sub") || {}).textContent || "";
      const numsText = (wc.querySelector(".k-ward-nums") || {}).textContent || "";
      downloadWardCard({
        title: title.trim(),
        sub: sub.trim(),
        stats: parseWardStatsText(numsText)
      });
    });
    actions.appendChild(btn);
  }

  function initMobileBottomBar() {
    if (document.querySelector(".ku-mob-bottom-bar")) return;
    const bar = document.createElement("div");
    bar.className = "ku-mob-bottom-bar";
    bar.setAttribute("role", "navigation");
    bar.setAttribute("aria-label", "Quick actions");

    const pair = document.createElement("div");
    pair.className = "ku-mob-navpair";

    const commBtn = document.createElement("button");
    commBtn.type = "button";
    commBtn.className = "ku-mob-navbtn";
    commBtn.dataset.kuSide = "communities";
    commBtn.setAttribute("aria-label", "Volunteer Communities");
    commBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c0-3 2.4-5 5.5-5s5.5 2 5.5 5"/><circle cx="16.8" cy="9.5" r="2.3"/><path d="M16.8 14c2.1 0 3.7 1.4 3.7 3.8"/></svg>';

    const lbBtn = document.createElement("button");
    lbBtn.type = "button";
    lbBtn.className = "ku-mob-navbtn";
    lbBtn.dataset.kuSide = "leaderboard";
    lbBtn.setAttribute("aria-label", "Ward Leaderboard");
    lbBtn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><path d="M7 20v-7"/><path d="M12 20V6"/><path d="M17 20v-10"/></svg>';

    const openSide = (side, fallbackUrl) => {
      const target = document.querySelector(`.k-nav-links a[data-side="${side}"]`);
      if (target) target.click();
      else if (fallbackUrl) window.location.href = fallbackUrl;
    };
    commBtn.addEventListener("click", () => openSide("communities", "communities.html"));
    lbBtn.addEventListener("click", () => openSide("leaderboard", "ward.html"));

    pair.appendChild(commBtn);
    pair.appendChild(lbBtn);
    bar.appendChild(pair);
    document.body.appendChild(bar);

    const syncActive = () => {
      const cls = document.body.classList;
      commBtn.classList.toggle("is-active", cls.contains("k-side-open") && !cls.contains("k-side-lb-open"));
      lbBtn.classList.toggle("is-active", cls.contains("k-side-lb-open"));
    };
    syncActive();
    if (window.MutationObserver) {
      new MutationObserver(syncActive).observe(document.body, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
  }

  function initMobileDropdowns() {
    const selects = [
      document.getElementById("k-filter-severity"),
      document.getElementById("k-filter-status")
    ].filter(Boolean);
    if (!selects.length) return;

    const closeAll = (except) => {
      document.querySelectorAll(".ku-dd-wrap").forEach((w) => {
        if (w !== except) {
          w.classList.remove("is-open");
          const b = w.querySelector(".ku-dd-btn");
          if (b) b.setAttribute("aria-expanded", "false");
        }
      });
    };

    selects.forEach((sel) => {
      if (sel.dataset.kuDdBound) return;
      sel.dataset.kuDdBound = "1";

      const wrap = document.createElement("div");
      wrap.className = "ku-dd-wrap";
      wrap.dataset.kuFor = sel.id;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ku-dd-btn";
      btn.setAttribute("aria-haspopup", "listbox");
      btn.setAttribute("aria-expanded", "false");

      const lbl = document.createElement("span");
      lbl.className = "ku-dd-label";
      const chev = document.createElement("span");
      chev.className = "ku-dd-chev";
      chev.setAttribute("aria-hidden", "true");
      chev.innerHTML = '<svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6l4 4 4-4"/></svg>';
      btn.appendChild(lbl);
      btn.appendChild(chev);

      const menu = document.createElement("div");
      menu.className = "ku-dd-menu";
      menu.setAttribute("role", "listbox");

      const sync = () => {
        const cur = sel.options[sel.selectedIndex] || sel.options[0];
        lbl.textContent = cur ? cur.textContent.trim() : "";
        menu.innerHTML = "";
        Array.from(sel.options).forEach((opt) => {
          const item = document.createElement("button");
          item.type = "button";
          item.className = "ku-dd-opt" + (opt.value === sel.value ? " is-active" : "");
          item.setAttribute("role", "option");
          item.setAttribute("aria-selected", opt.value === sel.value ? "true" : "false");
          item.textContent = opt.textContent.trim();
          item.addEventListener("click", (e) => {
            e.stopPropagation();
            sel.value = opt.value;
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            sync();
            closeAll(null);
          });
          menu.appendChild(item);
        });
      };

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !wrap.classList.contains("is-open");
        closeAll(wrap);
        if (willOpen) sync();
        wrap.classList.toggle("is-open", willOpen);
        btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      });

      sel.addEventListener("change", sync);
      sel.insertAdjacentElement("afterend", wrap);
      wrap.appendChild(btn);
      wrap.appendChild(menu);
      sync();
    });

    document.addEventListener("click", () => closeAll(null));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAll(null);
    });
  }

  async function initCityLaunchSheet() {
    const pack = await ensureActivePack();
    if (!pack || !pack.slug || pack.slug === "purulia") return;
    const seenKey = `pk_launch_seen_${pack.slug}`;
    try { if (localStorage.getItem(seenKey)) return; } catch (_) {}
    if (document.querySelector(".ku-launch-modal")) return;

    const modal = document.createElement("div");
    modal.className = "ku-launch-modal";
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", `Parishkar is now in ${pack.name || pack.slug}`);

    const sheet = document.createElement("div");
    sheet.className = "ku-launch-sheet";
    const escL = (s) => String(s || "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
    const name = escL(pack.name || pack.slug);
    sheet.innerHTML = `
      <div class="ku-launch-handle" aria-hidden="true"></div>
      <div class="ku-launch-kicker">New city pack</div>
      <h2 class="ku-launch-title">Parishkar is now in ${name}</h2>
      <p class="ku-launch-sub">Report civic issues anywhere in ${name}. Every pin stays public until verified fixed on the spot.</p>
      <button type="button" class="ku-launch-btn">Open the ${name} map</button>
    `;
    modal.appendChild(sheet);
    document.body.appendChild(modal);

    const dismiss = () => {
      try { localStorage.setItem(seenKey, "1"); } catch (_) {}
      modal.remove();
    };
    sheet.querySelector(".ku-launch-btn").addEventListener("click", dismiss);
    modal.addEventListener("click", (e) => { if (e.target === modal) dismiss(); });
    document.addEventListener("keydown", function onEsc(e) {
      if (e.key === "Escape") { document.removeEventListener("keydown", onEsc); dismiss(); }
    });
  }

  function init() {
    ensureActivePack();
    initCityLaunchSheet();
    injectFab();
    initMobileBottomBar();
    initMobileDropdowns();
    enhanceListItems();
    attachPiiGuards();
    enhancePhotoPreview();
    enhanceWardCard();
    const wardCard = document.getElementById("k-ward-card");
    if (wardCard && window.MutationObserver) {
      new MutationObserver(enhanceWardCard).observe(wardCard, {
        childList: true,
        attributes: true,
        attributeFilter: ["hidden", "class"]
      });
    }
    const photoPreview = document.getElementById("k-photo-preview");
    if (photoPreview && window.MutationObserver) {
      new MutationObserver(enhancePhotoPreview).observe(photoPreview, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src"]
      });
    }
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

  function initViewportPackSync() {
    if (typeof document === "undefined" || typeof location === "undefined") return;
    const baseTitle = document.title;
    const activeSlug = (root.KasaPacks && typeof root.KasaPacks.resolvePackSlug === "function")
      ? root.KasaPacks.resolvePackSlug(location.search)
      : "";
    let centers = PACK_CENTERS.slice();
    let currentMatch = null;
    let dismissedSlug = "";
    let lbObs = null;

    function clearMismatchUi() {
      currentMatch = null;
      document.title = baseTitle;
      document.getElementById("k-viewport-pack-pill")?.remove();
      document.querySelector(".k-pill-scope")?.remove();
      document.querySelector(".k-lb-scope-note")?.remove();
    }

    function injectLbNote() {
      if (!currentMatch) return;
      const split = document.querySelector(".k-lb-split");
      if (!split || split.previousElementSibling?.classList?.contains("k-lb-scope-note")) return;
      const note = document.createElement("div");
      note.className = "k-lb-scope-note";
      const msg = document.createElement("span");
      msg.textContent = "Map is focused on " + currentMatch.name + ", while rankings below are from the default pack.";
      const a = document.createElement("a");
      a.href = "kasa.html?pack=" + encodeURIComponent(currentMatch.slug);
      a.textContent = "Switch pack →";
      note.appendChild(msg);
      note.appendChild(a);
      split.parentNode.insertBefore(note, split);
    }

    function evaluateLatLng(lat, lng) {
      const match = detectViewportPack(lat, lng, activeSlug, centers);
      if (!match) {
        if (currentMatch) clearMismatchUi();
        return;
      }
      if (currentMatch && currentMatch.slug === match.slug) return;
      currentMatch = match;
      document.title = match.name + " — Parishkar";

      const pill = document.querySelector(".k-map-pill");
      if (pill && !pill.querySelector(".k-pill-scope")) {
        const badge = document.createElement("span");
        badge.className = "k-pill-scope";
        badge.textContent = "Home pack";
        badge.title = "These totals reflect the default city pack, not " + match.name;
        pill.insertBefore(badge, pill.firstChild);
      }

      document.getElementById("k-viewport-pack-pill")?.remove();
      if (dismissedSlug !== match.slug) {
        const bar = document.createElement("div");
        bar.id = "k-viewport-pack-pill";
        bar.className = "k-viewport-pack-pill";
        bar.setAttribute("role", "status");
        const txt = document.createElement("span");
        txt.textContent = "Viewing " + match.name;
        const link = document.createElement("a");
        link.href = "kasa.html?pack=" + encodeURIComponent(match.slug);
        link.textContent = "Switch to " + match.name + " pack →";
        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.setAttribute("aria-label", "Dismiss");
        closeBtn.textContent = "×";
        closeBtn.addEventListener("click", function () {
          dismissedSlug = match.slug;
          bar.remove();
        });
        bar.appendChild(txt);
        bar.appendChild(link);
        bar.appendChild(closeBtn);
        document.body.appendChild(bar);
      }

      injectLbNote();
      if (!lbObs) {
        lbObs = new MutationObserver(injectLbNote);
        lbObs.observe(document.body, { childList: true, subtree: true });
      }
    }

    function checkFromSearch() {
      const m = String(location.search || "").match(/[?&]at=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:,\d+(?:\.\d+)?)?/);
      if (m) evaluateLatLng(parseFloat(m[1]), parseFloat(m[2]));
    }

    function bindMapMove() {
      let tries = 0;
      const timer = setInterval(function () {
        tries += 1;
        const mapObj = root.map || root._kasaMap || null;
        if (mapObj && typeof mapObj.on === "function" && typeof mapObj.getCenter === "function") {
          clearInterval(timer);
          let debounce = null;
          mapObj.on("moveend", function () {
            clearTimeout(debounce);
            debounce = setTimeout(function () {
              const c = mapObj.getCenter();
              if (c) evaluateLatLng(c.lat, c.lng);
            }, 220);
          });
        } else if (tries >= 20) {
          clearInterval(timer);
        }
      }, 500);
    }

    checkFromSearch();
    bindMapMove();

    if (typeof fetch === "function") {
      fetch("packs/index.json")
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (data) {
          if (!data || !Array.isArray(data.packs)) return;
          centers = data.packs
            .filter(function (p) { return p && p.slug && Array.isArray(p.center) && p.center.length === 2; })
            .map(function (p) {
              return {
                slug: String(p.slug),
                name: String(p.name || p.slug),
                lat: Number(p.center[0]),
                lng: Number(p.center[1]),
                radiusKm: Number(p.radiusKm) || 60
              };
            });
          checkFromSearch();
        })
        .catch(function () {});
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initViewportPackSync);
    else initViewportPackSync();
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
