(function () {
  const DATA = window.DEMANDS_DATA;
  let lang = localStorage.getItem("jago_lang") || "en";
  let activeOwner = "all";
  let activeTime = "all";

  const $ = (id) => document.getElementById(id);
  const t = (k) => (DATA.ui[lang] && DATA.ui[lang][k]) || DATA.ui.en[k] || k;

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function copyText(str) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(str).then(() => toast(t("copied")));
    } else {
      const ta = document.createElement("textarea");
      ta.value = str;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(t("copied"));
    }
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const v = t(el.getAttribute("data-i18n"));
      if (v.includes("<")) el.innerHTML = v;
      else el.textContent = v;
    });
  }

  function renderKpis() {
    const d = DATA.demands;
    const p0 = d.filter((x) => x.priority === "p0").length;
    const p1 = d.filter((x) => x.priority === "p1").length;
    const p2 = d.filter((x) => x.priority === "p2").length;
    $("kpiStrip").innerHTML = `
      <div class="kpi-box"><strong>${d.length}</strong><span>${lang === "en" ? "Formal Demands" : "মোট দাবি"}</span></div>
      <div class="kpi-box"><strong class="c-red">${p0}</strong><span>${lang === "en" ? "Immediate (0–90 Days)" : "জরুরি (০–৯০ দিন)"}</span></div>
      <div class="kpi-box"><strong class="c-amber">${p1}</strong><span>${lang === "en" ? "Medium (3–12 Mo)" : "মাঝারি (৩–১২ মাস)"}</span></div>
      <div class="kpi-box"><strong class="c-green">${p2}</strong><span>${lang === "en" ? "Structural (1–3 Yrs)" : "দীর্ঘমেয়াদি (১–৩ বছর)"}</span></div>
    `;
  }

  function renderFilters() {
    const of = $("ownerFilters");
    of.innerHTML = "";
    DATA.owners.forEach((o) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (activeOwner === o.id ? " active" : "");
      b.textContent = o[lang];
      b.addEventListener("click", () => { activeOwner = o.id; renderFilters(); renderDemands(); });
      of.appendChild(b);
    });

    const tf = $("timeFilters");
    tf.innerHTML = "";
    DATA.timelines.forEach((tm) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (activeTime === tm.id ? " active" : "");
      b.textContent = tm[lang];
      b.addEventListener("click", () => { activeTime = tm.id; renderFilters(); renderDemands(); });
      tf.appendChild(b);
    });
  }

  function formatPoint(d) {
    return [
      `[${d.id}] ${d.title[lang]}`,
      `${t("lblOffice")}: ${d.office[lang]}`,
      `Timeline: ${d.priorityLabel[lang]}`,
      `${t("lblBaseline")}: ${d.baseline[lang]}`,
      `${t("lblSpecs")}:`,
      ...d.specs[lang].map((s, i) => `  ${i + 1}. ${s}`),
      `${t("lblKpi")}: ${d.kpi[lang]}`,
      `${t("lblFund")}: ${d.fund[lang]}`,
      `Sources: ${d.sources.join(", ")}`
    ].join("\n");
  }

  function renderDemands() {
    const list = $("demandsList");
    list.innerHTML = "";
    const filtered = DATA.demands.filter((d) =>
      (activeOwner === "all" || d.owner === activeOwner) &&
      (activeTime === "all" || d.priority === activeTime)
    );

    if (!filtered.length) {
      list.innerHTML = `<div class="demand-card"><p style="margin:0;color:var(--text-md)">${lang === "en" ? "No demands match this filter." : "এই ফিল্টারে কোনো দাবি নেই।"}</p></div>`;
      return;
    }

    filtered.forEach((d) => {
      const sec = window.PARISHKAR_ACCOUNTABILITY_LEDGER && window.PARISHKAR_ACCOUNTABILITY_LEDGER.matchTopic(d.id + " " + d.owner + " " + (d.title.en || ""));
      const pCls = d.priority === "p0" ? "badge-p0" : d.priority === "p1" ? "badge-p1" : "badge-p2";
      const card = document.createElement("article");
      card.className = "demand-card";
      card.id = d.id.toLowerCase();
      card.innerHTML = `
        <div class="demand-top">
          <div class="badge-row">
            <span class="badge badge-id">${d.id}</span>
            <span class="badge badge-owner">${d.ownerLabel[lang]}</span>
            <span class="badge ${pCls}">${d.priorityLabel[lang]}</span>
            <span class="badge" style="border:1px solid rgba(217,119,6,.45);color:#b45309;background:rgba(217,119,6,.08)">${lang === "en" ? "Open · RTI Pending" : "খোলা · RTI বাকি"}</span>
          </div>
          <button type="button" class="btn btn-ghost btn-sm no-print">${t("lblCopyPoint")}</button>
        </div>
        <h3 class="demand-title">${d.title[lang]}</h3>
        <div class="demand-baseline"><strong>${t("lblBaseline")}:</strong> ${d.baseline[lang]}</div>
        <div class="demand-specs">
          <h4>${t("lblSpecs")}</h4>
          <ol>${d.specs[lang].map((s) => `<li>${s}</li>`).join("")}</ol>
        </div>
        <div class="demand-meta-grid">
          <div class="dmeta"><span>${t("lblOffice")}</span><strong>${d.office[lang]}</strong></div>
          <div class="dmeta"><span>${t("lblKpi")}</span><strong>${d.kpi[lang]}</strong></div>
          <div class="dmeta"><span>${t("lblFund")}</span><strong>${d.fund[lang]}</strong></div>
        </div>
        <div class="demand-foot">
          <div class="src-list">${d.sources.map((s) => `<span>• ${s}</span>`).join("")}<span>• Updated: 2026-12-23</span></div>
          <div class="no-print" style="display:flex;gap:0.75rem;align-items:center;font-family:var(--font-mono);font-size:0.74rem">
            ${sec ? `<a href="accountability.html#${sec.id}">${lang === "en" ? "Audit Ledger →" : "অডিট লেজার →"}</a>` : ""}
            <a href="rti.html">${lang === "en" ? "Track via RTI →" : "RTI-এ ট্র্যাক →"}</a>
          </div>
        </div>
      `;
      card.querySelector("button").addEventListener("click", () => copyText(formatPoint(d)));
      list.appendChild(card);
    });
  }

  function downloadMemoTxt() {
    const header = [
      t("title").toUpperCase(),
      t("eyebrow"),
      `Addressed To: ${t("metaToVal")}`,
      `Jurisdiction: ${t("metaJurisVal")}`,
      `URL: https://archiboltmusk.github.io/parishkar/demands.html`,
      "============================================================",
      ""
    ].join("\n");
    const body = DATA.demands.map(formatPoint).join("\n\n------------------------------------------------------------\n\n");
    const blob = new Blob([header + body], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `purulia-demands-charter-${lang}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function renderAll() {
    applyI18n();
    renderKpis();
    renderFilters();
    renderDemands();
  }

  $("langToggle").addEventListener("click", () => {
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    renderAll();
  });
  $("printBtn").addEventListener("click", () => window.print());
  $("downloadTxtBtn").addEventListener("click", downloadMemoTxt);
  $("copyAllBtn").addEventListener("click", () => {
    const sum = `${t("title")}\n\n` + DATA.demands.map((d) => `• ${d.id}: ${d.title[lang]} (${d.ownerLabel[lang]} · ${d.priorityLabel[lang]})`).join("\n") + `\n\nhttps://archiboltmusk.github.io/parishkar/demands.html`;
    copyText(sum);
  });

  renderAll();
})();
