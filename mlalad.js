(function () {
  const PURULIA_ACS = ["238", "239", "240", "241", "242", "243", "244", "245", "246"];
  const qp = new URLSearchParams(location.search);
  let lang = localStorage.getItem("jago_lang") || "en";
  let data = null;
  let districtMap = { purulia: PURULIA_ACS };
  let acToDistrict = {};
  PURULIA_ACS.forEach((id) => { acToDistrict[id] = "purulia"; });
  let selectedDistrict = (qp.get("d") || "").toLowerCase().trim() || "purulia";
  let selectedAc = (qp.get("ac") || "").trim() || "242";
  function distLabel(slug) {
    return String(slug || "purulia").replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  }

  const UI = {
    en: {
      brand: "WB BEUP / MLALAD TRACKER",
      navJago: "Jago Purulia",
      navMp: "MP MPLADS",
      navDemands: "Demands",
      navRti: "RTI Helper",
      navHome: "Parishkar",
      eyebrow: "WEST BENGAL · BIDHAYAK ELAKA UNNAYAN PRAKALPA (BEUP)",
      title: "Purulia MLALAD (BEUP) Fund Tracker",
      sub: "Unlike Lok Sabha MPLADS (tracked publicly on <code>empoweredindian.in/mplads</code>), West Bengal has <strong>no centralized public machine-readable portal</strong> for BEUP spending. Below are all <strong>9 Purulia MLAs</strong> live-synced from Parishkar, their statutory entitlement, verified online findings, and a <strong>1-click RTI letter generator</strong> to get real spent/unspent work ledgers from the District Planning Officer, Purulia.",
      k1: "Current statutory BEUP allocation per MLA",
      k2: "5-year term entitlement per MLA",
      k3: "Total across 9 Purulia MLAs (₹45 Cr / term)",
      k4Val: "Not Published",
      k4: "Online spent/unspent ledger — request via RTI",
      honestTitle: "Why spent/unspent figures show “Request via RTI”",
      honestDesc: "Parishkar’s rule is simple: <strong>zero fabricated or guessed numbers.</strong> BEUP entries are maintained internally by the District Planning Section, Purulia. Where official portals do not publish a public work ledger, this page links real sources (CAG audits, guidelines, regional reports) and lets you generate an exact RTI to get the signed figures in 30 days.",
      mlaTitle: "All 9 Purulia Assembly Constituencies (AC 238–246)",
      mlaSub: "Click <strong>Generate BEUP RTI</strong> on any MLA card to create a pre-filled Right to Information letter for that constituency.",
      sourcesTitle: "Verified Online Sources & Official Contacts",
      s1h: "₹1 Crore/Year Per MLA",
      s1p: "West Bengal raised annual BEUP entitlement from ₹60L → ₹70L → ₹1 Cr per MLA. Released in installments tied to Utilization Certificates (UCs).",
      s2h: "CAG Audits & Local Reporting",
      s2p: "CAG reports flagged unspent BEUP balances retained in PD/PL accounts past deadlines; regional press reported end-of-term foundation-stone rushes in Purulia.",
      s3h: "District Planning Section, Purulia",
      s3p: "BEUP schemes, sanctions, and UCs are handled by the District Planning Officer (DPO) at the Purulia Collectorate / District Administrative Building.",
      rtiTag: "RTI ACT, 2005 · 30-DAY REPLY",
      rtiTitle: "Ready-to-File BEUP (MLALAD) RTI Letter",
      copyRti: "Copy RTI Text",
      dlRti: "Download .txt",
      printRti: "Print",
      pickMla: "Select Constituency / MLA",
      rtiFoot: 'Note: Attach the prescribed ₹10 RTI fee (IPO / court fee stamp / online portal where applicable), keep a signed photocopy &amp; postal receipt, and track the 30-day deadline on <a href="rti.html">RTI Helper</a>.',
      footerNote: 'Built on <a href="index.html">Parishkar Bengal</a> · Live MLA &amp; DM data synced from <code>places/wb_leaders.json</code>, <code>places/wb_affidavits.json</code>, and <code>places/wb_officials.json</code>.',
      copied: "RTI letter copied!"
    },
    bn: {
      brand: "WB BEUP / MLALAD ট্র্যাকার",
      navJago: "জাগো পুরুলিয়া",
      navMp: "MP MPLADS",
      navDemands: "দাবিনামা",
      navRti: "RTI সহায়ক",
      navHome: "পরিষ্কার",
      eyebrow: "পশ্চিমবঙ্গ · বিধায়ক এলাকা উন্নয়ন প্রকল্প (BEUP)",
      title: "পুরুলিয়া MLALAD (BEUP) তহবিল ট্র্যাকার",
      sub: "লোকসভার MPLADS (<code>empoweredindian.in/mplads</code>)-এর মতো পশ্চিমবঙ্গে BEUP খরচের <strong>কোনো কেন্দ্রীয় পাবলিক পোর্টাল নেই</strong>। নিচে পুরুলিয়ার সব <strong>৯ জন বিধায়কের</strong> লাইভ তথ্য, সরকারি বরাদ্দ, যাচাইকৃত সূত্র ও আসল হিসাব জানার <strong>১-ক্লিক RTI চিঠি</strong> দেওয়া হলো।",
      k1: "প্রতি বিধায়কের বর্তমান বার্ষিক BEUP বরাদ্দ",
      k2: "৫ বছরে প্রতি বিধায়কের মোট বরাদ্দ",
      k3: "৯ জন বিধায়কের মোট (৫ বছরে ₹৪৫ কোটি)",
      k4Val: "প্রকাশিত নয়",
      k4: "অনলাইন খরচের তালিকা নেই — RTI-এ চান",
      honestTitle: "খরচ/অব্যয়িত ঘরে “RTI-এ চান” কেন লেখা আছে?",
      honestDesc: "পরিষ্কারের নিয়ম স্পষ্ট: <strong>কোনো বানানো বা অনুমান করা সংখ্যা নয়।</strong> BEUP-এর হিসাব জেলা পরিকল্পনা দপ্তর (পুরুলিয়া)-র অভ্যন্তরে থাকে। তাই সঠিক হিসাব পেতে ৩০ দিনের RTI চিঠি তৈরি করে দেওয়া হয়েছে।",
      mlaTitle: "পুরুলিয়ার ৯টি বিধানসভা কেন্দ্র (AC 238–246)",
      mlaSub: "যে কোনো বিধায়কের কার্ডে <strong>BEUP RTI তৈরি করুন</strong> বাটনে ক্লিক করে চিঠি পান।",
      sourcesTitle: "যাচাইকৃত অনলাইন সূত্র ও সরকারি অফিস",
      s1h: "বছরে ₹১ কোটি / বিধায়ক",
      s1p: "পশ্চিমবঙ্গ সরকার BEUP বরাদ্দ ₹৬০ লক্ষ → ₹৭০ লক্ষ → ₹১ কোটিতে উন্নীত করেছে।",
      s2h: "CAG অডিট ও সংবাদ প্রতিবেদন",
      s2p: "CAG রিপোর্টে অব্যয়িত তহবিল PD/PL অ্যাকাউন্টে পড়ে থাকার কথা বলা হয়েছে; আঞ্চলিক সংবাদমাধ্যমে মেয়াদের শেষে তড়িঘড়ি শিলান্যাসের অভিযোগ উঠেছে।",
      s3h: "জেলা পরিকল্পনা বিভাগ, পুরুলিয়া",
      s3p: "BEUP প্রকল্প ও ইউটিলাইজেশন সার্টিফিকেট (UC) পুরুলিয়া কালেক্টরেটের District Planning Officer (DPO) পরিচালনা করেন।",
      rtiTag: "RTI আইন ২০০৫ · ৩০ দিনে জবাব",
      rtiTitle: "BEUP (MLALAD) হিসাব চাওয়ার RTI চিঠি",
      copyRti: "RTI টেক্সট কপি",
      dlRti: ".txt ডাউনলোড",
      printRti: "প্রিন্ট",
      pickMla: "বিধানসভা / বিধায়ক বেছে নিন",
      rtiFoot: 'টীকা: নির্ধারিত ₹১০ RTI ফি যুক্ত করুন, স্বাক্ষরিত কপি ও ডাক রসিদ রাখুন এবং <a href="rti.html">RTI সহায়ক</a>-এ ৩০ দিনের সময়সীমা ট্র্যাক করুন।',
      footerNote: '<a href="index.html">পরিষ্কার বেঙ্গল</a>-এ নির্মিত · <code>places/wb_leaders.json</code>, <code>wb_affidavits.json</code> ও <code>wb_officials.json</code> থেকে লাইভ যুক্ত।',
      copied: "RTI চিঠি কপি হয়েছে!"
    }
  };

  const $ = (id) => document.getElementById(id);
  const t = (k) => (UI[lang] && UI[lang][k]) || UI.en[k] || k;

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove("show"), 2000);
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

  function buildRtiLetter(acId) {
    const dSlug = acToDistrict[acId] || selectedDistrict || "purulia";
    const dName = distLabel(dSlug);
    const mla = (data && data.leaders.ac[acId]) || { name: dName, person: "[MLA Name]", party: "" };
    const dm = (data && data.officials.districts[dSlug] && data.officials.districts[dSlug].dm) || {};
    const phoneFallback = dSlug === "purulia" ? "03252222302" : "";
    const emailFallback = dSlug === "purulia" ? "dm-pur-wb@nic.in" : "";
    const refParts = [dm.phone || phoneFallback, dm.email || emailFallback].filter(Boolean);
    const refLineEn = refParts.length ? `(DM Office Ref: ${refParts.join(" | ")})` : `(DM Office: Collectorate, ${dName})`;
    const refLineBn = refParts.length ? `(জেলাশাসক কার্যালয়: ${refParts.join(", ")})` : `(জেলাশাসক কার্যালয়: ${dName})`;
    if (lang === "bn") {
      return [
        "প্রাপক,",
        "জনতথ্য আধিকারিক (SPIO),",
        "জেলা পরিকল্পনা দপ্তর (District Planning Section),",
        `${dName} কালেক্টরেট / জেলা প্রশাসনিক ভবন, পশ্চিমবঙ্গ।`,
        refLineBn,
        "",
        `বিষয়: তথ্য জানার অধিকার আইন, ২০০৫ (RTI Act)-এর অধীনে ${mla.name} (AC-${acId}) বিধানসভার বিগত ৫ বছরের BEUP (বিধায়ক এলাকা উন্নয়ন প্রকল্প / MLALAD) তহবিলের তথ্য প্রদান।`,
        "",
        "মহাশয়/মহাশয়া,",
        `অনুগ্রহ করে ${mla.name} (AC-${acId}, বর্তমান বিধায়ক: ${mla.person}) বিধানসভা কেন্দ্রের গত ৫ অর্থবর্ষের BEUP তহবিলের নিম্নলিখিত প্রত্যয়িত তথ্য সরবরাহ করুন:`,
        "১. বছরওয়ারি মোট বরাদ্দ, প্রাপ্ত অর্থ, ব্যয়িত অর্থ এবং অব্যয়িত (Unspent) অর্থের পরিমাণ।",
        "২. সুপারিশকৃত ও অনুমোদিত প্রতিটি কাজের তালিকা (কাজের নাম, স্থান/ওয়ার্ড/গ্রাম, অনুমোদিত টাকা, ঠিকাদারের নাম, শুরুর তারিখ ও বর্তমান অবস্থা)।",
        "৩. প্রতিটি সম্পন্ন কাজের ইউটিলাইজেশন সার্টিফিকেট (UC) জমা দেওয়ার তারিখ।",
        "৪. যেসব কাজ অনুমোদিত হয়েও শুরু বা শেষ হয়নি, তার কারণ।",
        "",
        "বিনীত,",
        "নাম: ____________________________",
        "ঠিকানা ও ফোন নম্বর: ____________________________",
        "তারিখ: ____________________________"
      ].join("\n");
    }
    return [
      "To,",
      "The State Public Information Officer (SPIO),",
      "Office of the District Planning Officer (District Planning Section),",
      `${dName} Collectorate / District Administrative Building, West Bengal.`,
      refLineEn,
      "",
      `Subject: Request for certified 5-year BEUP (Bidhayak Elaka Unnayan Prakalpa / MLALAD) fund & work ledger for ${mla.name} Assembly Constituency (AC-${acId}) under RTI Act, 2005.`,
      "",
      "Sir / Madam,",
      `Please provide certified information regarding the BEUP (MLALAD) funds for ${mla.name} (AC-${acId}, MLA: ${mla.person}, ${mla.party}) for the last five financial years:`,
      "1. Financial-year-wise total allocation, funds released, total expenditure, and unspent balance (including any balance held in PD/PL accounts).",
      "2. Complete list of recommended and sanctioned works: work description, exact location (block/GP/ward), sanctioned amount (Rs.), paid amount (Rs.), executing agency/contractor, start date, and current status.",
      "3. Dates of submission of Utilization Certificates (UCs) for completed works.",
      "4. Reasons for works recommended/sanctioned but not started or still pending.",
      "",
      "I am enclosing the prescribed RTI fee of Rs. 10/-. Kindly reply within 30 days as mandated under Section 7(1) of the RTI Act, 2005.",
      "",
      "Sincerely,",
      "Name: ____________________________",
      "Address & Phone: ____________________________",
      "Date: ____________________________"
    ].join("\n");
  }

  function ensureDistrictPicker() {
    const grid = $("mlaGrid");
    if (!grid || $("districtSelect")) return;
    const keys = Object.keys(districtMap).sort();
    if (keys.length < 2) return;
    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:0 0 14px;";
    const lbl = document.createElement("label");
    lbl.htmlFor = "districtSelect";
    lbl.style.cssText = "font-size:13px;font-weight:600;color:var(--text-md);";
    lbl.textContent = lang === "bn" ? "জেলা বেছে নিন:" : "District:";
    const sel = document.createElement("select");
    sel.id = "districtSelect";
    sel.style.cssText = "padding:7px 12px;border-radius:10px;border:1px solid var(--pk-border,var(--border));background:var(--pk-surface,#fff);color:var(--pk-text,var(--text-hi));font:inherit;font-size:14px;cursor:pointer;";
    keys.forEach((slug) => {
      const opt = document.createElement("option");
      opt.value = slug;
      opt.textContent = `${distLabel(slug)} (${districtMap[slug].length})`;
      if (slug === selectedDistrict) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.addEventListener("change", () => {
      selectedDistrict = sel.value;
      const list = districtMap[selectedDistrict] || PURULIA_ACS;
      selectedAc = list[0];
      try {
        const u = new URL(location.href);
        u.searchParams.set("d", selectedDistrict);
        u.searchParams.delete("ac");
        history.replaceState(null, "", u.toString());
      } catch (e) {}
      render();
    });
    bar.appendChild(lbl);
    bar.appendChild(sel);
    grid.parentNode.insertBefore(bar, grid);
  }

  function render() {
    applyI18n();
    if (!data) return;

    if (!districtMap[selectedDistrict]) selectedDistrict = "purulia";
    const activeAcs = districtMap[selectedDistrict] || PURULIA_ACS;
    if (!activeAcs.includes(selectedAc)) selectedAc = activeAcs[0];

    const dName = distLabel(selectedDistrict);
    const n = activeAcs.length;
    document.title = `WB MLALAD (BEUP) Tracker — ${dName} — Parishkar`;
    const titleEl = document.querySelector("[data-i18n='title']");
    if (titleEl) titleEl.textContent = lang === "bn" ? `${dName} MLALAD (BEUP) তহবিল ট্র্যাকার` : `${dName} MLALAD (BEUP) Fund Tracker`;
    const k3El = document.querySelector("[data-i18n='k3']");
    if (k3El) {
      const boxStrong = k3El.parentNode && k3El.parentNode.querySelector("strong");
      if (boxStrong) boxStrong.textContent = `₹${n} Cr / yr`;
      k3El.textContent = lang === "bn"
        ? `${n} জন বিধায়কের মোট (৫ বছরে ₹${n * 5} কোটি)`
        : `Total across ${n} ${dName} MLAs (₹${n * 5} Cr / term)`;
    }
    const mlaTitleEl = document.querySelector("[data-i18n='mlaTitle']");
    if (mlaTitleEl && activeAcs.length) {
      const range = activeAcs.length > 1 ? `AC ${activeAcs[0]}–${activeAcs[activeAcs.length - 1]}` : `AC ${activeAcs[0]}`;
      mlaTitleEl.textContent = lang === "bn"
        ? `${dName}-র ${n}টি বিধানসভা কেন্দ্র (${range})`
        : `All ${n} ${dName} Assembly Constituencies (${range})`;
    }
    ensureDistrictPicker();
    const dSel = $("districtSelect");
    if (dSel && dSel.value !== selectedDistrict) dSel.value = selectedDistrict;

    const dm = (data.officials.districts[selectedDistrict] && data.officials.districts[selectedDistrict].dm) || null;
    if ($("dmContactInline")) {
      $("dmContactInline").innerHTML = dm
        ? `DM (${dName}): ${dm.name} · <a href="tel:${dm.phone}">${dm.phone}</a> · <a href="mailto:${dm.email}">${dm.email}</a>`
        : `${dName} District Planning Office — see district portal for current DM contact.`;
    }

    const grid = $("mlaGrid");
    const sel = $("mlaSelect");
    grid.innerHTML = "";
    sel.innerHTML = "";

    activeAcs.forEach((acId) => {
      const mla = data.leaders.ac[acId];
      if (!mla) return;
      const aff = (data.affidavits.ac && data.affidavits.ac[acId]) || {};

      const opt = document.createElement("option");
      opt.value = acId;
      opt.textContent = `AC-${acId} · ${mla.name} — ${mla.person}`;
      if (acId === selectedAc) opt.selected = true;
      sel.appendChild(opt);

      const card = document.createElement("article");
      card.className = "mla-card";
      card.innerHTML = `
        <span class="tag">AC-${acId} · ${mla.name} · ${mla.party}</span>
        <h3>${mla.person}</h3>
        <div class="mla-meta">
          <span>${lang === "en" ? "Statutory BEUP: ₹1 Cr/yr · ₹5 Cr/term" : "সরকারি বরাদ্দ: ₹১ কোটি/বছর · ₹৫ কোটি/মেয়াদ"}</span>
          ${aff.edu ? `<span>${lang === "en" ? "Education" : "শিক্ষা"}: ${aff.edu}</span>` : ""}
          ${aff.cases !== undefined ? `<span>${lang === "en" ? "Declared Cases" : "মামলা"}: ${aff.cases}</span>` : ""}
        </div>
        <div class="mla-status">${lang === "en" ? "Spent / Unspent ledger: Not published online — Request via RTI" : "খরচ/অব্যয়িত হিসাব: অনলাইনে প্রকাশিত নয় — RTI-এ চান"}</div>
        <div class="mla-actions">
          <button type="button" class="btn btn-primary btn-sm" data-gen="${acId}">${lang === "en" ? "Generate BEUP RTI" : "BEUP RTI তৈরি করুন"}</button>
          ${aff.url ? `<a class="btn btn-ghost btn-sm" href="${aff.url}" target="_blank" rel="noopener noreferrer">MyNeta ↗</a>` : ""}
        </div>
      `;
      card.querySelector("[data-gen]").addEventListener("click", () => {
        selectedAc = acId;
        $("mlaSelect").value = acId;
        $("rtiPreview").textContent = buildRtiLetter(acId);
        $("rtiBuilder").scrollIntoView({ behavior: "smooth" });
      });
      grid.appendChild(card);
    });

    $("rtiPreview").textContent = buildRtiLetter(selectedAc);
  }

  async function init() {
    applyI18n();
    try {
      const [leaders, affidavits, officials, assemblyGeo] = await Promise.all([
        fetch("places/wb_leaders.json").then((r) => r.json()),
        fetch("places/wb_affidavits.json").then((r) => r.json()),
        fetch("places/wb_officials.json").then((r) => r.json()),
        fetch("places/wb_assembly.geojson").then((r) => r.ok ? r.json() : null).catch(() => null)
      ]);
      if (assemblyGeo && Array.isArray(assemblyGeo.features)) {
        const map = {};
        const rev = {};
        assemblyGeo.features.forEach((f) => {
          const p = f && f.properties;
          if (!p || !p.ac || !p.d) return;
          const id = String(p.ac);
          const slug = String(p.d).toLowerCase();
          if (!map[slug]) map[slug] = [];
          if (!map[slug].includes(id)) map[slug].push(id);
          rev[id] = slug;
        });
        Object.keys(map).forEach((s) => map[s].sort((a, b) => Number(a) - Number(b)));
        if (Object.keys(map).length) {
          districtMap = map;
          acToDistrict = rev;
        }
      }
      if (qp.get("ac") && acToDistrict[selectedAc]) {
        selectedDistrict = acToDistrict[selectedAc];
      }
      data = { leaders, affidavits, officials };
      render();
    } catch (e) {
      $("mlaGrid").innerHTML = `<div class="sec-sub" role="alert" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;"><span>Something went wrong loading MLA records. কিছু ভুল হয়েছে।</span><button type="button" class="btn btn-ghost btn-sm" onclick="location.reload()">Reload</button></div>`;
      $("rtiPreview").textContent = buildRtiLetter(selectedAc);
    }
  }

  $("langToggle").addEventListener("click", () => {
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    render();
  });
  $("mlaSelect").addEventListener("change", (e) => {
    selectedAc = e.target.value;
    $("rtiPreview").textContent = buildRtiLetter(selectedAc);
  });
  $("copyRtiBtn").addEventListener("click", () => {
    const txt = $("rtiPreview").textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast(t("copied")));
    }
  });
  $("downloadRtiBtn").addEventListener("click", () => {
    const blob = new Blob([$("rtiPreview").textContent], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `beup-rti-ac-${selectedAc}-${lang}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  });
  $("printRtiBtn").addEventListener("click", () => window.print());

  init();
})();

(function () {
  const IN_STATES = [
    ["andaman-and-nicobar-islands", "Andaman and Nicobar Islands"], ["andhra-pradesh", "Andhra Pradesh"],
    ["arunachal-pradesh", "Arunachal Pradesh"], ["assam", "Assam"], ["bihar", "Bihar"], ["chandigarh", "Chandigarh"],
    ["chhattisgarh", "Chhattisgarh"], ["dadra-and-nagar-haveli-and-daman-and-diu", "Dadra and Nagar Haveli and Daman and Diu"],
    ["delhi", "Delhi"], ["goa", "Goa"], ["gujarat", "Gujarat"], ["haryana", "Haryana"],
    ["himachal-pradesh", "Himachal Pradesh"], ["jammu-and-kashmir", "Jammu and Kashmir"], ["jharkhand", "Jharkhand"],
    ["karnataka", "Karnataka"], ["kerala", "Kerala"], ["ladakh", "Ladakh"], ["lakshadweep", "Lakshadweep"],
    ["madhya-pradesh", "Madhya Pradesh"], ["maharashtra", "Maharashtra"], ["manipur", "Manipur"],
    ["meghalaya", "Meghalaya"], ["mizoram", "Mizoram"], ["nagaland", "Nagaland"], ["odisha", "Odisha"],
    ["puducherry", "Puducherry"], ["punjab", "Punjab"], ["rajasthan", "Rajasthan"], ["sikkim", "Sikkim"],
    ["tamil-nadu", "Tamil Nadu"], ["telangana", "Telangana"], ["tripura", "Tripura"],
    ["uttar-pradesh", "Uttar Pradesh"], ["uttarakhand", "Uttarakhand"], ["west-bengal", "West Bengal"]
  ];
  const sel = document.getElementById("mpStateSelect");
  const qEl = document.getElementById("mpFundQ");
  const sortEl = document.getElementById("mpFundSort");
  const kpis = document.getElementById("mpFundKpis");
  const grid = document.getElementById("mpFundGrid");
  if (!sel || !kpis || !grid) return;

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => {
    if (n == null || isNaN(n)) return "Not on record";
    const abs = Math.abs(n);
    if (abs >= 1e7) return "₹" + (abs / 1e7).toFixed(2) + " cr";
    if (abs >= 1e5) return "₹" + (abs / 1e5).toFixed(1) + " lakh";
    return "₹" + Math.round(abs).toLocaleString("en-IN");
  };

  const params = new URLSearchParams(location.search);
  let activeSlug = IN_STATES.some((x) => x[0] === params.get("state")) ? params.get("state") : "west-bengal";
  let stateJson = null;

  sel.innerHTML = IN_STATES.map(([slug, name]) =>
    `<option value="${esc(slug)}"${slug === activeSlug ? " selected" : ""}>${esc(name)}</option>`
  ).join("");

  function draw() {
    if (!stateJson || !stateJson.seats) return;
    const entries = Object.keys(stateJson.seats).map((key) => {
      const s = stateJson.seats[key] || {};
      const m = s.mplads || null;
      const alloc = m && m.allocated > 0 ? Number(m.allocated) : 0;
      const spent = m && m.spent != null ? Number(m.spent) : 0;
      const rec = m && m.recommended != null ? Number(m.recommended) : 0;
      const wc = m && m.worksCompleted != null ? Number(m.worksCompleted) : 0;
      const wr = m && m.worksRecommended != null ? Number(m.worksRecommended) : 0;
      const pct = alloc > 0 ? Math.min(100, Math.round((spent / alloc) * 100)) : null;
      return { key, s, mp: s.mp || {}, m, alloc, spent, rec, wc, wr, pct };
    });

    const totAlloc = entries.reduce((sum, e) => sum + e.alloc, 0);
    const totSpent = entries.reduce((sum, e) => sum + e.spent, 0);
    const totWorks = entries.reduce((sum, e) => sum + e.wc, 0);
    const totPct = totAlloc > 0 ? Math.round((totSpent / totAlloc) * 100) : 0;
    kpis.innerHTML = `
      <div class="kpi-box"><strong class="c-cream">${entries.length}</strong><span>Lok Sabha seats in ${esc(stateJson.state || activeSlug)}</span></div>
      <div class="kpi-box"><strong class="c-amber">${inr(totAlloc)}</strong><span>Total MPLADS allocated</span></div>
      <div class="kpi-box"><strong class="c-red">${inr(totSpent)} (${totPct}%)</strong><span>Total MPLADS spent</span></div>
      <div class="kpi-box"><strong class="c-cream">${totWorks.toLocaleString("en-IN")}</strong><span>Completed works on record</span></div>
    `;

    const q = (qEl ? qEl.value : "").trim().toLowerCase();
    const sf = sortEl ? sortEl.value : "pct";
    const list = entries.filter((e) => {
      if (!q) return true;
      return ((e.s.name || "") + " " + (e.mp.name || "") + " " + (e.mp.party || "")).toLowerCase().includes(q);
    });
    list.sort((a, b) => {
      if (sf === "spent") return b.spent - a.spent;
      if (sf === "works") return b.wc - a.wc;
      if (sf === "seat") return String(a.s.name || a.key).localeCompare(String(b.s.name || b.key));
      return (b.pct == null ? -1 : b.pct) - (a.pct == null ? -1 : a.pct);
    });

    if (!list.length) {
      grid.innerHTML = `<p class="sec-sub">No matching MPs found in ${esc(stateJson.state || activeSlug)}.</p>`;
      return;
    }

    grid.innerHTML = list.map((e) => {
      const name = e.s.vacant ? "Seat vacant" : (e.mp.name || "Not on record");
      const meta = e.m
        ? `<span>Allocated: ${inr(e.alloc)}</span><span>Spent: ${inr(e.spent)}${e.pct != null ? ` (${e.pct}%)` : ""}</span><span>Works: ${e.wc} done / ${e.wc + e.wr} total</span>`
        : `<span>MPLADS figures not on record yet</span>`;
      const bar = e.pct != null
        ? `<div style="height:6px;background:rgba(128,128,128,.2);border-radius:999px;overflow:hidden;margin:8px 0 4px;"><div style="height:100%;width:${e.pct}%;background:#dc2626;"></div></div>`
        : "";
      return `<article class="mla-card">
        <span class="tag">${esc(e.s.name || e.key)}${e.mp.party ? " · " + esc(e.mp.party) : ""}</span>
        <h3>${esc(name)}</h3>
        <div class="mla-meta">${meta}</div>
        ${bar}
        <div class="mla-actions">
          <a class="btn btn-primary btn-sm" href="mp.html?state=${encodeURIComponent(activeSlug)}&seat=${encodeURIComponent(e.key)}">Full MP record →</a>
        </div>
      </article>`;
    }).join("");
  }

  function load(slug) {
    activeSlug = slug;
    grid.innerHTML = `<div class="mla-card"><div class="pk-skel pk-skel-lg"></div><div class="pk-skel"></div></div>`;
    fetch(`places/mp/${encodeURIComponent(slug)}.json`).then((r) => {
      if (!r.ok) throw new Error("not found");
      return r.json();
    }).then((d) => {
      stateJson = d;
      draw();
    }).catch(() => {
      grid.innerHTML = `<div class="sec-sub" role="alert" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;"><span>Something went wrong loading MPLADS data. কিছু ভুল হয়েছে।</span><button type="button" class="btn btn-ghost btn-sm" onclick="location.reload()">Reload</button></div>`;
    });
  }

  sel.addEventListener("change", () => {
    const next = sel.value;
    try {
      const u = new URL(location.href);
      u.searchParams.set("state", next);
      history.replaceState(null, "", u.pathname + u.search);
    } catch (_) {}
    load(next);
  });
  if (qEl) qEl.addEventListener("input", draw);
  if (sortEl) sortEl.addEventListener("change", draw);
  load(activeSlug);
})();
