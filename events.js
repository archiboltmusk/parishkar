(function () {
  const DATA = window.PULSE_DATA;
  const RSVP_KEY = "pulse_rsvp_v1";
  const CUSTOM_KEY = "pulse_custom_events_v1";
  let lang = localStorage.getItem("jago_lang") || "en";
  let activeCat = "all";
  let activeArea = "all";
  let activeLevel = "all";
  let activeSort = "soon";
  let query = "";

  const ICONS = {
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    run: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 4a2 2 0 1 0 0-.01M6 17l4-4 3 3 4-6"/><path d="m14 21 1-5-3-2"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 4 13C4 7 11 3 20 3c0 9-4 17-9 17Z"/><path d="M4 20c3-4 7-7 11-9"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h8l-1 8 10-12h-8l1-8Z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="7" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0"/><circle cx="17" cy="8" r="2.5"/><path d="M18 14a5 5 0 0 1 4 5"/></svg>'
  };

  const $ = (id) => document.getElementById(id);
  const t = (k) => (DATA.ui[lang] && DATA.ui[lang][k]) || DATA.ui.en[k] || k;

  function toast(msg) {
    const el = $("evToast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function loadRsvps() {
    try { return new Set(JSON.parse(localStorage.getItem(RSVP_KEY) || "[]")); }
    catch (_) { return new Set(); }
  }
  function saveRsvps(s) {
    try { localStorage.setItem(RSVP_KEY, JSON.stringify(Array.from(s))); }
    catch (_) {}
  }
  function loadCustomEvents() {
    try { return JSON.parse(localStorage.getItem(CUSTOM_KEY) || "[]"); }
    catch (_) { return []; }
  }
  function getAllEvents() {
    return [...loadCustomEvents(), ...DATA.events];
  }

  function fmtDateParts(iso) {
    const d = new Date(iso + "T00:00:00");
    if (Number.isNaN(d.getTime())) return { m: "SOON", d: "—" };
    return {
      m: d.toLocaleString("en-IN", { month: "short" }),
      d: String(d.getDate()).padStart(2, "0")
    };
  }

  function catObj(id) {
    return DATA.categories.find((c) => c.id === id) || DATA.categories[0];
  }

  function downloadIcs(ev) {
    const ymd = (ev.date || "2026-12-27").replace(/-/g, "");
    const title = (ev.title[lang] || ev.title.en).replace(/[,;]/g, " ");
    const loc = `${ev.venue[lang] || ev.venue.en}, ${ev.area}, Purulia`;
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Purulia Pulse//Parishkar//EN",
      "BEGIN:VEVENT",
      `DTSTART;VALUE=DATE:${ymd}`,
      `DTEND;VALUE=DATE:${ymd}`,
      `SUMMARY:${title}`,
      `LOCATION:${loc}`,
      `DESCRIPTION:${(ev.desc[lang] || ev.desc.en).replace(/\n/g, " ")}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    a.download = `${ev.id}.ics`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast(lang === "en" ? "Calendar file (.ics) downloaded!" : "ক্যালেন্ডার ফাইল ডাউনলোড হয়েছে!");
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    if ($("langLabel")) $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = t(el.getAttribute("data-i18n"));
      if (v.includes("<")) el.innerHTML = v;
      else el.textContent = v;
    });
  }

  function renderStats() {
    const all = getAllEvents();
    const rsvps = loadRsvps();
    const totalGoing = all.reduce((acc, e) => acc + (e.baseRsvp || 0) + (rsvps.has(e.id) ? 1 : 0), 0);
    const areas = new Set(all.map((e) => e.area)).size;
    $("statStrip").innerHTML = `
      <div class="ev-stat"><strong style="color:var(--accent)">${all.length}</strong><span>${lang === "en" ? "Active community sessions" : "সক্রিয় কমিউনিটি সেশন"}</span></div>
      <div class="ev-stat"><strong style="color:var(--green)">${totalGoing}</strong><span>${lang === "en" ? "Total RSVPs logged" : "মোট RSVP"}</span></div>
      <div class="ev-stat"><strong>${areas}</strong><span>${lang === "en" ? "Purulia hubs & online" : "পুরুলিয়ার এলাকা ও অনলাইন"}</span></div>
      <div class="ev-stat"><strong style="color:var(--green)">₹0</strong><span>${lang === "en" ? "Entry fee — always free" : "প্রবেশ ফি — চিরকাল ফ্রি"}</span></div>
    `;
  }

  function renderCats() {
    const row = $("catFilters");
    row.innerHTML = "";
    DATA.categories.forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ev-chip" + (activeCat === c.id ? " active" : "");
      b.innerHTML = `${ICONS[c.icon] || ""}<span>${c[lang]}</span>`;
      b.addEventListener("click", () => { activeCat = c.id; renderCats(); renderEvents(); });
      row.appendChild(b);
    });
  }

  function populateDropdowns() {
    const all = getAllEvents();
    const areas = ["all", ...Array.from(new Set(all.map((e) => e.area))).sort()];
    const levels = ["all", ...Array.from(new Set(all.map((e) => e.level))).sort()];

    $("areaSelect").innerHTML = areas.map((a) => `<option value="${a}" ${a === activeArea ? "selected" : ""}>${a === "all" ? (lang === "en" ? "All Purulia" : "সমগ্র পুরুলিয়া") : a}</option>`).join("");
    $("levelSelect").innerHTML = levels.map((l) => `<option value="${l}" ${l === activeLevel ? "selected" : ""}>${l === "all" ? (lang === "en" ? "All Levels" : "সব স্তর") : l}</option>`).join("");
  }

  function openEventDialog(ev) {
    const rsvps = loadRsvps();
    const isGoing = rsvps.has(ev.id);
    const count = (ev.baseRsvp || 0) + (isGoing ? 1 : 0);
    const cat = catObj(ev.category);
    const dlg = $("eventDialog");

    $("dlgContent").innerHTML = `
      <div class="ev-dlg-head">
        <span class="ev-tag">${ICONS[cat.icon] || ""}${cat[lang]} · ${ev.level}</span>
        <button type="button" class="ev-close" id="closeDlg" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <h3 id="dlgTitle" class="ev-dlg-title">${ev.title[lang] || ev.title.en}</h3>
      <p class="ev-dlg-sub">${ev.desc[lang] || ev.desc.en}</p>
      <div class="ev-meta">
        <div class="ev-meta-row">${ICONS.clock}<span>${ev.date} · ${ev.time}</span></div>
        <div class="ev-meta-row">${ICONS.pin}<span>${ev.venue[lang] || ev.venue.en} (${ev.area})</span></div>
        <div class="ev-meta-row">${ICONS.users}<span>${count} going · Hosted by ${ev.host}</span></div>
      </div>
      <h4 style="margin:1.1rem 0 0.25rem;font-family:var(--mono);font-size:0.7rem;letter-spacing:0.1em;text-transform:uppercase;color:var(--accent)">${t("bring")}</h4>
      <ul class="ev-dlg-list">${(ev.checklist[lang] || ev.checklist.en).map((x) => `<li>${x}</li>`).join("")}</ul>
      <div class="ev-dlg-actions">
        <button type="button" class="ev-btn ev-btn-sm ${isGoing ? "ev-btn-green" : "ev-btn-primary"}" id="dlgRsvpBtn">${isGoing ? t("imGoing") : t("going")}</button>
        <button type="button" class="ev-btn ev-btn-sm ev-btn-ghost" id="dlgCalBtn">${t("addCal")}</button>
        <button type="button" class="ev-btn ev-btn-sm ev-btn-ghost" id="dlgWaBtn">${t("shareWa")}</button>
      </div>
    `;

    $("closeDlg").addEventListener("click", () => dlg.close());
    $("dlgRsvpBtn").addEventListener("click", () => {
      const cur = loadRsvps();
      if (cur.has(ev.id)) cur.delete(ev.id);
      else cur.add(ev.id);
      saveRsvps(cur);
      renderStats();
      renderEvents();
      openEventDialog(ev);
      toast(cur.has(ev.id) ? "Saved your RSVP locally!" : "RSVP removed");
    });
    $("dlgCalBtn").addEventListener("click", () => downloadIcs(ev));
    $("dlgWaBtn").addEventListener("click", () => {
      const msg = `🔥 *${ev.title[lang] || ev.title.en}*\n📅 ${ev.date} · ${ev.time}\n📍 ${ev.venue[lang] || ev.venue.en} (${ev.area})\n💰 FREE · Open to all\n\nRSVP: https://archiboltmusk.github.io/parishkar/events.html`;
      if (navigator.clipboard) navigator.clipboard.writeText(msg).then(() => toast("WhatsApp invite copied!"));
    });

    if (typeof dlg.showModal === "function" && !dlg.open) dlg.showModal();
  }

  function renderEvents() {
    const rsvps = loadRsvps();
    const q = query.trim().toLowerCase();
    let list = getAllEvents().filter((e) => {
      if (activeCat !== "all" && e.category !== activeCat) return false;
      if (activeArea !== "all" && e.area !== activeArea) return false;
      if (activeLevel !== "all" && e.level !== activeLevel) return false;
      if (q && !`${e.title.en} ${e.title.bn} ${e.area} ${e.venue.en} ${e.desc.en}`.toLowerCase().includes(q)) return false;
      return true;
    });

    list.sort((a, b) => {
      if (activeSort === "popular") {
        const ra = (a.baseRsvp || 0) + (rsvps.has(a.id) ? 1 : 0);
        const rb = (b.baseRsvp || 0) + (rsvps.has(b.id) ? 1 : 0);
        return rb - ra;
      }
      return (a.date || "").localeCompare(b.date || "");
    });

    const wrap = $("eventsContainer");
    if (!list.length) {
      wrap.innerHTML = `<div class="ev-empty">${lang === "en" ? "No matching events yet — hit <strong>+ Host</strong> to launch one for Purulia!" : "কোনো ইভেন্ট মেলেনি — <strong>+ শুরু করুন</strong> দিয়ে নিজেই একটি তৈরি করুন!"}</div>`;
      return;
    }

    const groups = [
      { id: "this-week", title: lang === "en" ? "This Week" : "এই সপ্তাহে" },
      { id: "upcoming", title: lang === "en" ? "Coming Up" : "আগামী সেশন" },
      { id: "recurring", title: lang === "en" ? "Monthly & Community" : "মাসিক ও কমিউনিটি" }
    ];

    wrap.innerHTML = "";
    groups.forEach((grp) => {
      const items = list.filter((e) => (e.group || "upcoming") === grp.id);
      if (!items.length) return;
      const sec = document.createElement("div");
      sec.innerHTML = `
        <div class="ev-group-head">
          <h3 class="ev-group-title">${grp.title}</h3>
          <span class="ev-group-count">${items.length}</span>
        </div>
        <div class="ev-grid"></div>
      `;
      const grid = sec.querySelector(".ev-grid");
      items.forEach((ev) => {
        const dp = fmtDateParts(ev.date);
        const cat = catObj(ev.category);
        const isGoing = rsvps.has(ev.id);
        const count = (ev.baseRsvp || 0) + (isGoing ? 1 : 0);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ev-card";
        btn.innerHTML = `
          <div class="ev-card-top">
            <div class="ev-date-badge">
              <span class="ev-date-m">${dp.m}</span>
              <span class="ev-date-d">${dp.d}</span>
            </div>
            <div class="ev-badges">
              <span class="ev-tag">${ICONS[cat.icon] || ""}${cat[lang]}</span>
              <span class="ev-tag ${isGoing ? "ev-tag-going" : "ev-tag-free"}">${isGoing ? (lang === "en" ? "GOING" : "যাচ্ছি") : ev.cost}</span>
            </div>
          </div>
          <h3>${ev.title[lang] || ev.title.en}</h3>
          <p class="ev-card-desc">${ev.desc[lang] || ev.desc.en}</p>
          <div class="ev-meta">
            <div class="ev-meta-row">${ICONS.clock}<span>${ev.time} · ${ev.level}</span></div>
            <div class="ev-meta-row">${ICONS.pin}<span>${ev.venue[lang] || ev.venue.en}</span></div>
          </div>
          <div class="ev-card-foot">
            <span class="ev-rsvp-count">${count} going</span>
            <span class="ev-go-lbl">${t("details")}</span>
          </div>
        `;
        btn.addEventListener("click", () => openEventDialog(ev));
        grid.appendChild(btn);
      });
      wrap.appendChild(sec);
    });
  }

  function renderAll() {
    applyI18n();
    renderStats();
    renderCats();
    populateDropdowns();
    renderEvents();
  }

  // Controls
  if ($("langToggle")) $("langToggle").addEventListener("click", () => {
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    renderAll();
  });
  if ($("themeToggle")) $("themeToggle").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
    localStorage.setItem("pk-theme", next);
  });
  $("searchInput").addEventListener("input", (e) => { query = e.target.value; renderEvents(); });
  $("areaSelect").addEventListener("change", (e) => { activeArea = e.target.value; renderEvents(); });
  $("levelSelect").addEventListener("change", (e) => { activeLevel = e.target.value; renderEvents(); });
  $("sortSelect").addEventListener("change", (e) => { activeSort = e.target.value; renderEvents(); });

  $("eventDialog").addEventListener("click", (e) => { if (e.target === $("eventDialog")) $("eventDialog").close(); });
  const openHost = () => {
    $("hfDate").value = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    $("hostDialog").showModal();
  };
  if ($("openHostBtn")) $("openHostBtn").addEventListener("click", openHost);
  $("heroHostBtn").addEventListener("click", openHost);
  $("closeHost").addEventListener("click", () => $("hostDialog").close());
  $("hostDialog").addEventListener("click", (e) => { if (e.target === $("hostDialog")) $("hostDialog").close(); });

  $("hostForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const titleVal = $("hfTitle").value.trim();
    const areaVal = $("hfArea").value.trim();
    const newEv = {
      id: "custom-" + Date.now(),
      group: "this-week",
      category: $("hfCat").value,
      title: { en: titleVal, bn: titleVal },
      date: $("hfDate").value,
      time: $("hfTime").value.trim(),
      venue: { en: areaVal, bn: areaVal },
      area: areaVal,
      level: "All Paces",
      cost: "FREE",
      host: "Local Organizer",
      baseRsvp: 1,
      desc: { en: $("hfDesc").value.trim(), bn: $("hfDesc").value.trim() },
      checklist: { en: ["Bring water & show up 10 mins early"], bn: ["জল আনুন ও ১০ মিনিট আগে পৌঁছান"] }
    };
    const arr = loadCustomEvents();
    arr.unshift(newEv);
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(arr));
    $("hostDialog").close();
    $("hostForm").reset();
    renderAll();
    toast("Event published to your board!");
  });

  renderAll();
  setTimeout(() => {
    const s = $("evSplash");
    if (s) s.classList.add("is-gone");
  }, 850);
})();
