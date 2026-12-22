(function () {
  const DATA = window.JAGO_DATA;
  let lang = localStorage.getItem("jago_lang") || "en";
  let activeCategory = "all";
  let activeAuditTab = "missing";
  let activeBlock = "all";
  let activeRoute = "road";
  let activeGap = null;
  let quizIndex = 0;
  let quizScore = 0;
  let quizAnswered = false;
  let voterState = JSON.parse(localStorage.getItem("jago_voter") || "[]");
  let pledgeState = JSON.parse(localStorage.getItem("jago_pledge") || "[]");

  const $ = (id) => document.getElementById(id);

  function t(key) {
    return (DATA.ui[lang] && DATA.ui[lang][key]) || DATA.ui.en[key] || key;
  }

  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast(t("copied")));
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(t("copied"));
    }
  }

  function applyStaticI18n() {
    document.documentElement.lang = lang;
    $("langLabel").textContent = lang === "en" ? "বাংলা" : "English";
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (val.includes("<")) {
        el.innerHTML = val;
      } else {
        el.textContent = val;
      }
    });
  }

  function renderFilters() {
    const bar = $("gapFilters");
    bar.innerHTML = "";
    DATA.categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn" + (activeCategory === cat.id ? " active" : "");
      btn.textContent = cat[lang];
      btn.setAttribute("aria-pressed", activeCategory === cat.id ? "true" : "false");
      btn.addEventListener("click", () => {
        activeCategory = cat.id;
        renderFilters();
        renderGaps();
      });
      bar.appendChild(btn);
    });
  }

  function renderGaps() {
    const grid = $("gapGrid");
    grid.innerHTML = "";
    const items = activeCategory === "all"
      ? DATA.gaps
      : DATA.gaps.filter((g) => g.category === activeCategory);

    items.forEach((g) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "gap-card";
      btn.innerHTML = `
        <div class="gap-card-top">
          <span class="tag">${g.tag[lang]}</span>
        </div>
        <h3 class="gap-card-title">${g.title[lang]}</h3>
        <p class="gap-card-contrast"><strong>${t("lblToday")}:</strong> ${g.now[lang]}</p>
        <p class="gap-card-goal"><strong>${lang === "en" ? "Possible" : "সম্ভব"}:</strong> ${g.world[lang]}</p>
        <span class="gap-card-cta">${t("tapDetail")}</span>
      `;
      btn.addEventListener("click", () => openGapDialog(g));
      grid.appendChild(btn);
    });
  }

  function openGapDialog(gap) {
    activeGap = gap;
    $("dialogTag").textContent = gap.tag[lang];
    $("dialogTitle").textContent = gap.title[lang];
    $("dialogNow").textContent = gap.now[lang];
    $("dialogWorld").textContent = gap.world[lang];
    $("dialogWhy").textContent = gap.why[lang];
    $("dialogLink").href = gap.link;

    const ol = $("dialogMoves");
    ol.innerHTML = "";
    gap.moves[lang].forEach((m) => {
      const li = document.createElement("li");
      li.textContent = m;
      ol.appendChild(li);
    });

    const dlg = $("gapDialog");
    if (typeof dlg.showModal === "function") {
      dlg.showModal();
    } else {
      dlg.setAttribute("open", "");
    }
  }

  function renderBudget() {
    const cr = Number($("budgetSlider").value);
    $("budgetValue").textContent = lang === "en" ? `₹${cr} Cr` : `₹${cr} কোটি`;

    document.querySelectorAll("[data-budget]").forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.budget) === cr);
    });

    const grid = $("budgetUnits");
    grid.innerHTML = "";
    DATA.budgetUnits.forEach((u) => {
      const qty = Math.floor(cr / u.costCr);
      const card = document.createElement("div");
      card.className = "unit-card";
      card.innerHTML = `
        <div class="unit-num">${qty.toLocaleString("en-IN")}</div>
        <div class="unit-name">${u[lang]}</div>
        <div class="unit-note">${u.note[lang]}</div>
      `;
      grid.appendChild(card);
    });
  }

  function renderVoterChecklist() {
    const list = $("voterChecklist");
    list.innerHTML = "";
    DATA.voterChecks.forEach((item, idx) => {
      const checked = voterState.includes(idx);
      const li = document.createElement("li");
      li.className = "check-item" + (checked ? " checked" : "");
      li.innerHTML = `
        <input type="checkbox" id="voter-${idx}" ${checked ? "checked" : ""} />
        <label for="voter-${idx}">${item[lang]}</label>
      `;
      li.querySelector("input").addEventListener("change", (e) => {
        if (e.target.checked) {
          if (!voterState.includes(idx)) voterState.push(idx);
        } else {
          voterState = voterState.filter((i) => i !== idx);
        }
        localStorage.setItem("jago_voter", JSON.stringify(voterState));
        renderVoterChecklist();
      });
      list.appendChild(li);
    });

    const score = voterState.length;
    const total = DATA.voterChecks.length;
    $("voterScoreNum").textContent = `${score} / ${total}`;
    $("voterProgress").style.width = `${Math.round((score / total) * 100)}%`;

    let verdict = "";
    if (score <= 2) {
      verdict = lang === "en" ? "Low accountability — ask hard questions" : "জবাবদিহিতা কম — কঠিন প্রশ্ন করুন";
    } else if (score <= 4) {
      verdict = lang === "en" ? "Mixed record — verify with RTI" : "মিশ্র রেকর্ড — RTI করে যাচাই করুন";
    } else {
      verdict = lang === "en" ? "Strong citizen accountability" : "শক্তিশালী নাগরিক জবাবদিহিতা";
    }
    $("voterVerdict").textContent = verdict;
  }

  function renderYouth() {
    const hrs = Number($("hoursSlider").value);
    $("hoursValue").textContent = lang === "en" ? `${hrs} hrs / day` : `${hrs} ঘণ্টা / দিন`;
    const yr = Math.round(hrs * 365);
    const days = Math.round(yr / 24);
    const half = Math.round(yr / 2);

    $("hoursYear").textContent = yr.toLocaleString("en-IN");
    $("daysYear").textContent = days.toLocaleString("en-IN");
    $("redirectHours").textContent = half.toLocaleString("en-IN");

    const box = $("youthRecommendation");
    if (half < 365) {
      box.innerHTML = lang === "en"
        ? `<h3>90-Day Starter Blueprint (${half} hrs/yr)</h3>
           <p>Enough focused time to break out of drifting and ship real proof of work:</p>
           <ul>
             <li>Learn spoken English + clear writing for remote interviews.</li>
             <li>Finish one practical course (HTML/CSS/JS, Figma, Excel, or Video Editing).</li>
             <li>Publish 3 small projects publicly — build proof, not just certificates.</li>
           </ul>`
        : `<h3>৯০ দিনের স্টার্টার প্ল্যান (${half} ঘণ্টা/বছর)</h3>
           <p>লক্ষ্যহীন সময় থেকে বেরিয়ে বাস্তব কাজ তৈরির জন্য যথেষ্ট সময়:</p>
           <ul>
             <li>রিমোট ইন্টারভিউর জন্য স্পষ্ট ইংরেজি ও লেখা অনুশীলন করুন।</li>
             <li>১টি ব্যবহারিক দক্ষতা শিখুন (HTML/CSS/JS, Figma, Excel বা ভিডিও এডিটিং)।</li>
             <li>শুধু সার্টিফিকেট নয়—৩টি ছোট আসল প্রজেক্ট প্রকাশ করুন।</li>
           </ul>`;
    } else if (half < 900) {
      box.innerHTML = lang === "en"
        ? `<h3>Career-Flip Level (${half} hrs/yr)</h3>
           <p>That’s more than enough time in one year to qualify for real remote income from Purulia:</p>
           <ul>
             <li>Become job-ready in full-stack web dev, UI/UX, data analytics, or digital marketing.</li>
             <li>Crack NEET-PG / JEE / WBCS / SSC / GATE with disciplined mock reviews.</li>
             <li>Launch a branded Purulia channel, homestay platform, or agri-product store.</li>
           </ul>`
        : `<h3>ক্যারিয়ার বদলের স্তর (${half} ঘণ্টা/বছর)</h3>
           <p>এক বছরে পুরুলিয়ায় বসেই ভালো আয়ের যোগ্য হওয়ার জন্য যথেষ্ট:</p>
           <ul>
             <li>ওয়েব ডেভেলপমেন্ট, UI/UX, ডেটা অ্যানালিটিক্স বা ডিজিটাল মার্কেটিংয়ে দক্ষ হন।</li>
             <li>নিয়মিত মক টেস্ট ও রিভিশনে বড় পরীক্ষার প্রস্তুতি নিন।</li>
             <li>পুরুলিয়ার পর্যটন, হোমস্টে বা স্থানীয় পণ্যের নিজস্ব ব্র্যান্ড চালু করুন।</li>
           </ul>`;
    } else {
      box.innerHTML = lang === "en"
        ? `<h3>Founder &amp; Builder Level (${half} hrs/yr)</h3>
           <p>Reclaiming this time puts you ahead of 99% of your peer group in 12 months:</p>
           <ul>
             <li>Master a rare technical skill AND land international/remote freelance clients.</li>
             <li>Build an actual startup or agency employing 2–3 friends right here in Purulia.</li>
             <li>Become the mentor younger students in your town didn’t have.</li>
           </ul>`
        : `<h3>ফাউন্ডার ও বিল্ডার স্তর (${half} ঘণ্টা/বছর)</h3>
           <p>এই সময়টা কাজে লাগালে ১২ মাসেই আপনি ৯৯% মানুষের থেকে এগিয়ে থাকবেন:</p>
           <ul>
             <li>দুর্লভ টেকনিক্যাল দক্ষতা আয়ত্ত করে রিমোট/বিদেশি ক্লায়েন্ট পান।</li>
             <li>পুরুলিয়াতেই ছোট স্টার্টআপ বা এজেন্সি খুলে ২–৩ জন বন্ধুর কর্মসংস্থান করুন।</li>
             <li>শহরের জুনিয়র ছাত্রদের জন্য সেই মেন্টর হয়ে উঠুন যা আপনি পাননি।</li>
           </ul>`;
    }
  }

  function renderClubs() {
    const grid = $("clubGrid");
    grid.innerHTML = "";
    DATA.clubs.forEach((c) => {
      const card = document.createElement("article");
      card.className = "club-card";
      card.innerHTML = `
        <span class="club-meta">${c.meta[lang]}</span>
        <h3 class="club-title">${c.title[lang]}</h3>
        <p class="club-desc">${c.desc[lang]}</p>
        <ol class="club-steps">${c.steps[lang].map((s) => `<li>${s}</li>`).join("")}</ol>
        <button type="button" class="btn btn-ghost btn-small">${lang === "en" ? "Copy WhatsApp Invite" : "WhatsApp ইনভাইট কপি করুন"}</button>
      `;
      card.querySelector("button").addEventListener("click", () => copyText(c.msg[lang]));
      grid.appendChild(card);
    });
  }

  function renderQuiz() {
    const box = $("quizContainer");
    if (quizIndex >= DATA.quiz.length) {
      const pct = Math.round((quizScore / DATA.quiz.length) * 100);
      box.innerHTML = `
        <div class="quiz-meta">${lang === "en" ? "COMPLETE" : "সম্পূর্ণ"}</div>
        <h3 class="quiz-q">${lang === "en" ? `You scored ${quizScore} / ${DATA.quiz.length} (${pct}%)` : `আপনার স্কোর ${quizScore} / ${DATA.quiz.length} (${pct}%)`}</h3>
        <p class="panel-desc">${
          quizScore >= 4
            ? (lang === "en" ? "Sharp civic awareness. Now turn knowledge into one real action this week." : "চমৎকার সচেতনতা। এবার জ্ঞানকে এই সপ্তাহে একটি বাস্তব কাজে বদলে দিন।")
            : (lang === "en" ? "Good start! Share this quiz with friends so more people know their rights and numbers." : "ভালো শুরু! বন্ধুদের সাথে কুইজটি শেয়ার করুন যাতে সবাই নিজের অধিকার জানে।")
        }</p>
        <div class="panel-actions">
          <button type="button" class="btn btn-primary btn-small" id="retryQuiz">${lang === "en" ? "Retake Quiz" : "আবার কুইজ দিন"}</button>
          <button type="button" class="btn btn-ghost btn-small" id="shareQuiz">${lang === "en" ? "Copy Score for WhatsApp" : "স্কোর WhatsApp-এ কপি করুন"}</button>
        </div>
      `;
      $("retryQuiz").addEventListener("click", () => {
        quizIndex = 0;
        quizScore = 0;
        quizAnswered = false;
        renderQuiz();
      });
      $("shareQuiz").addEventListener("click", () => {
        copyText(lang === "en"
          ? `I scored ${quizScore}/${DATA.quiz.length} on the Jago Purulia Civic Awareness Quiz. How well do you know our rights, AQI & public funds?`
          : `জাগো পুরুলিয়া নাগরিক সচেতনতা কুইজে আমার স্কোর ${quizScore}/${DATA.quiz.length}। আপনি কতটা জানেন?`);
      });
      return;
    }

    const q = DATA.quiz[quizIndex];
    box.innerHTML = `
      <div class="quiz-meta">${lang === "en" ? `Question ${quizIndex + 1} of ${DATA.quiz.length}` : `প্রশ্ন ${quizIndex + 1} / ${DATA.quiz.length}`}</div>
      <h3 class="quiz-q">${q.q[lang]}</h3>
      <div class="quiz-options" id="quizOpts"></div>
      <div id="quizFeedback"></div>
    `;

    const optsDiv = $("quizOpts");
    q.opts[lang].forEach((optText, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-opt";
      btn.textContent = optText;
      btn.addEventListener("click", () => {
        if (quizAnswered) return;
        quizAnswered = true;
        const isCorrect = i === q.ans;
        if (isCorrect) quizScore++;
        optsDiv.querySelectorAll("button").forEach((b, bi) => {
          b.disabled = true;
          if (bi === q.ans) b.classList.add("correct");
          else if (bi === i && !isCorrect) b.classList.add("wrong");
        });
        const fb = $("quizFeedback");
        fb.innerHTML = `
          <div class="quiz-explain">${q.explain[lang]}</div>
          <div class="panel-actions">
            <button type="button" class="btn btn-primary btn-small" id="nextQuizBtn">${
              quizIndex === DATA.quiz.length - 1
                ? (lang === "en" ? "See Score" : "স্কোর দেখুন")
                : (lang === "en" ? "Next Question →" : "পরের প্রশ্ন →")
            }</button>
          </div>
        `;
        $("nextQuizBtn").addEventListener("click", () => {
          quizIndex++;
          quizAnswered = false;
          renderQuiz();
        });
      });
      optsDiv.appendChild(btn);
    });
  }

  function renderPledges() {
    const list = $("pledgeList");
    list.innerHTML = "";
    DATA.pledges.forEach((p, idx) => {
      const checked = pledgeState.includes(idx);
      const li = document.createElement("li");
      li.className = "check-item" + (checked ? " checked" : "");
      li.innerHTML = `
        <input type="checkbox" id="pledge-${idx}" ${checked ? "checked" : ""} />
        <label for="pledge-${idx}">${p[lang]}</label>
      `;
      li.querySelector("input").addEventListener("change", (e) => {
        if (e.target.checked) {
          if (!pledgeState.includes(idx)) pledgeState.push(idx);
        } else {
          pledgeState = pledgeState.filter((i) => i !== idx);
        }
        localStorage.setItem("jago_pledge", JSON.stringify(pledgeState));
        renderPledges();
      });
      list.appendChild(li);
    });
    $("pledgeCount").textContent = `${pledgeState.length} / ${DATA.pledges.length}`;
  }

  function renderAudit() {
    const missingPanel = $("auditMissingPanel");
    const upgradesPanel = $("auditUpgradesPanel");
    if (!missingPanel || !upgradesPanel) return;

    document.querySelectorAll("[data-audit-tab]").forEach((btn) => {
      const isActive = btn.dataset.auditTab === activeAuditTab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    missingPanel.hidden = activeAuditTab !== "missing";
    upgradesPanel.hidden = activeAuditTab !== "upgrades";

    missingPanel.innerHTML = "";
    DATA.auditAreas.forEach((area) => {
      const card = document.createElement("article");
      card.className = "audit-card";
      card.innerHTML = `
        <span class="tag">${area.tag[lang]}</span>
        <h3>${area.title[lang]}</h3>
        <ul class="audit-list">${area.points[lang].map((p) => `<li>${p}</li>`).join("")}</ul>
      `;
      missingPanel.appendChild(card);
    });

    const tbody = $("upgradeTableBody");
    tbody.innerHTML = "";
    DATA.techUpgrades.forEach((row) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${row.problem[lang]}</strong></td>
        <td>${row.upgrade[lang]}</td>
        <td>${row.builder[lang]}</td>
        <td><span class="effort-pill ${row.effort.cls}">${row.effort[lang]}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function populateBlockFilter() {
    const sel = $("blockFilter");
    if (!sel) return;
    const blockSet = new Set();
    DATA.villageProblems.forEach((vp) => vp.blocks.forEach((b) => blockSet.add(b)));
    const blocks = Array.from(blockSet).sort();

    sel.innerHTML = `<option value="all">${t("allBlocks")}</option>`;
    blocks.forEach((b) => {
      const opt = document.createElement("option");
      opt.value = b;
      opt.textContent = b;
      if (b === activeBlock) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function renderVillages() {
    const grid = $("villageGrid");
    if (!grid) return;
    populateBlockFilter();
    grid.innerHTML = "";

    const items = activeBlock === "all"
      ? DATA.villageProblems
      : DATA.villageProblems.filter((vp) => vp.blocks.includes(activeBlock) || vp.blocks.includes("District-wide"));

    items.forEach((vp) => {
      const card = document.createElement("article");
      card.className = "village-card";
      const blocksHtml = vp.blocks.map((b) => `<span class="block-chip">${b}</span>`).join("");
      const srcHtml = vp.sources.map((s) => `<a href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name} ↗</a>`).join("");
      card.innerHTML = `
        <div class="gap-card-top"><span class="tag">${vp.tag[lang]}</span></div>
        <h3>${vp.title[lang]}</h3>
        <div class="village-blocks">${blocksHtml}</div>
        <p class="village-detail">${vp.detail[lang]}</p>
        <div class="village-meta">
          <div class="village-src">${srcHtml}</div>
          <a href="${vp.href}">${t("vilAction")}</a>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  function renderRouter() {
    const chips = $("routerChips");
    const result = $("routerResult");
    const tiers = $("tierGrid");
    if (!chips || !result || !tiers) return;

    chips.innerHTML = "";
    DATA.routes.forEach((r) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip-btn" + (r.id === activeRoute ? " active" : "");
      btn.textContent = r.label[lang];
      btn.setAttribute("aria-pressed", r.id === activeRoute ? "true" : "false");
      btn.addEventListener("click", () => {
        activeRoute = r.id;
        renderRouter();
      });
      chips.appendChild(btn);
    });

    const cur = DATA.routes.find((r) => r.id === activeRoute) || DATA.routes[0];
    result.innerHTML = `
      <div class="router-result-top">
        <div>
          <span class="tag">${lang === "en" ? "ACTION PLAN" : "সমাধানের পথ"}</span>
          <h3>${cur.label[lang]}</h3>
        </div>
        <div class="panel-actions" style="margin-top:0">
          <button type="button" class="btn btn-primary btn-small" id="copyRouteBtn">${t("copyWhatsapp")}</button>
          <a class="btn btn-ghost btn-small" href="${cur.href}">${t("openParishkar")}</a>
        </div>
      </div>
      <div class="router-grid">
        <div class="router-box">
          <span>${lang === "en" ? "Responsible Office" : "দায়িত্বপ্রাপ্ত অফিস"}</span>
          <strong>${cur.office[lang]}</strong>
        </div>
        <div class="router-box">
          <span>${lang === "en" ? "How To Report" : "কীভাবে জানাবেন"}</span>
          <strong>${cur.contact[lang]}</strong>
        </div>
        <div class="router-box">
          <span>${lang === "en" ? "Deadline / Escalation" : "সময়সীমা / পরের ধাপ"}</span>
          <strong>${cur.deadline[lang]}</strong>
        </div>
      </div>
    `;
    $("copyRouteBtn").addEventListener("click", () => {
      copyText(`${cur.label[lang]}\n• ${cur.office[lang]}\n• ${cur.contact[lang]}\n• ${cur.deadline[lang]}\nhttps://parishkarbengal.vercel.app/jago.html#router`);
    });

    tiers.innerHTML = "";
    DATA.tiers.forEach((tr) => {
      const card = document.createElement("div");
      card.className = "tier-card";
      card.innerHTML = `<h4>${tr.h[lang]}</h4><p>${tr.p[lang]}</p>`;
      tiers.appendChild(card);
    });
  }

  function renderMyths() {
    const grid = $("mythGrid");
    if (!grid) return;
    grid.innerHTML = "";
    DATA.myths.forEach((m) => {
      const card = document.createElement("article");
      card.className = "myth-card";
      card.innerHTML = `
        <div class="myth-line is-myth"><span class="myth-lbl">${lang === "en" ? "MYTH" : "ভুল ধারণা"}</span>${m.myth[lang]}</div>
        <div class="myth-line is-fact"><span class="myth-lbl">${lang === "en" ? "FACT" : "আসল সত্য"}</span>${m.fact[lang]}</div>
      `;
      grid.appendChild(card);
    });
  }

  function renderSkills() {
    const grid = $("skillGrid");
    if (!grid) return;
    grid.innerHTML = "";
    DATA.skills.forEach((sk) => {
      const card = document.createElement("article");
      card.className = "skill-card";
      card.innerHTML = `
        <div><span class="tag">${sk.tag[lang]}</span></div>
        <h3>${sk.title[lang]}</h3>
        <p>${sk.desc[lang]}</p>
        <div class="skill-links">
          ${sk.links.map((l) => `<a class="skill-link" href="${l.url}" target="_blank" rel="noopener noreferrer">${l.name}</a>`).join("")}
        </div>
      `;
      grid.appendChild(card);
    });
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(" ");
    let line = "";
    let curY = y;
    for (let i = 0; i < words.length; i++) {
      const test = line + words[i] + " ";
      if (ctx.measureText(test).width > maxWidth && i > 0) {
        ctx.fillText(line.trim(), x, curY);
        line = words[i] + " ";
        curY += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line.trim(), x, curY);
    return curY + lineHeight;
  }

  function downloadGapPoster(gap) {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1080;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#0a0805";
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle amber top accent bar
    ctx.fillStyle = "#f0a13a";
    ctx.fillRect(0, 0, 1080, 14);

    // Brand
    ctx.fillStyle = "#f0a13a";
    ctx.font = "700 28px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    ctx.fillText(lang === "en" ? "JAGO PURULIA · REALITY MIRROR" : "জাগো পুরুলিয়া · বাস্তব তুলনা", 72, 92);

    // Tag
    ctx.fillStyle = "#c7beb0";
    ctx.font = "600 22px 'JetBrains Mono', monospace";
    ctx.fillText(gap.tag[lang], 72, 142);

    // Title
    ctx.fillStyle = "#f5f0e6";
    ctx.font = "800 48px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    let y = wrapCanvasText(ctx, gap.title[lang], 72, 224, 936, 62);

    // Today box
    y += 28;
    ctx.fillStyle = "rgba(229, 72, 77, 0.16)";
    ctx.fillRect(72, y, 936, 210);
    ctx.fillStyle = "#e5484d";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText(t("lblToday").toUpperCase(), 104, y + 48);
    ctx.fillStyle = "#f5f0e6";
    ctx.font = "500 29px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    wrapCanvasText(ctx, gap.now[lang], 104, y + 96, 872, 40);

    // World box
    y += 240;
    ctx.fillStyle = "rgba(48, 164, 108, 0.16)";
    ctx.fillRect(72, y, 936, 210);
    ctx.fillStyle = "#30a46c";
    ctx.font = "700 22px 'JetBrains Mono', monospace";
    ctx.fillText(t("lblWorld").toUpperCase(), 104, y + 48);
    ctx.fillStyle = "#f5f0e6";
    ctx.font = "500 29px 'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
    wrapCanvasText(ctx, gap.world[lang], 104, y + 96, 872, 40);

    // Footer
    ctx.fillStyle = "#988f80";
    ctx.font = "600 24px 'JetBrains Mono', monospace";
    ctx.fillText("parishkarbengal.vercel.app/jago.html", 72, 1018);

    const a = document.createElement("a");
    a.download = `jago-purulia-${gap.id}-${lang}.png`;
    a.href = c.toDataURL("image/png");
    a.click();
    toast(lang === "en" ? "PNG poster downloaded!" : "PNG পোস্টার ডাউনলোড হয়েছে!");
  }

  function toggleHeroAudio() {
    const btn = $("listenHeroBtn");
    if (!btn) return;
    if (!("speechSynthesis" in window)) {
      toast(lang === "en" ? "Audio read-aloud not supported on this browser." : "এই ব্রাউজারে অডিও পড়া সমর্থিত নয়।");
      return;
    }
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      btn.textContent = t("listenBtn");
      return;
    }
    const text = lang === "en"
      ? "Jago Purulia. Other cities are building futures. We deserve to know what we are missing. Explore the 6 gaps, see who fixes your problem, understand public funds, and pick one thing to improve this week."
      : "জাগো পুরুলিয়া। অন্য শহরগুলো ভবিষ্যৎ গড়ছে। আমরা কী হারাচ্ছি, তা জানা আমাদের অধিকার। ৬টি ঘাটতি দেখুন, কার দায়িত্ব কী বুঝুন, টাকার হিসাব জানুন, আর এই সপ্তাহেই একটি কাজ শুরু করুন।";
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === "bn" ? "bn-IN" : "en-IN";
    u.rate = 0.96;
    u.onend = () => { btn.textContent = t("listenBtn"); };
    btn.textContent = t("stopListenBtn");
    window.speechSynthesis.speak(u);
  }

  function renderAll() {
    applyStaticI18n();
    renderFilters();
    renderGaps();
    renderAudit();
    renderVillages();
    renderRouter();
    renderMyths();
    renderSkills();
    renderBudget();
    renderVoterChecklist();
    renderYouth();
    renderClubs();
    renderQuiz();
    renderPledges();
  }

  // Events
  $("langToggle").addEventListener("click", () => {
    if ("speechSynthesis" in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    lang = lang === "en" ? "bn" : "en";
    localStorage.setItem("jago_lang", lang);
    renderAll();
  });

  const listenBtn = $("listenHeroBtn");
  if (listenBtn) listenBtn.addEventListener("click", toggleHeroAudio);

  const posterBtn = $("downloadPosterBtn");
  if (posterBtn) {
    posterBtn.addEventListener("click", () => {
      if (activeGap) downloadGapPoster(activeGap);
    });
  }

  $("budgetSlider").addEventListener("input", renderBudget);
  const blockSel = $("blockFilter");
  if (blockSel) {
    blockSel.addEventListener("change", (e) => {
      activeBlock = e.target.value;
      renderVillages();
    });
  }
  document.querySelectorAll("[data-audit-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeAuditTab = btn.dataset.auditTab;
      renderAudit();
    });
  });
  document.querySelectorAll("[data-budget]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("budgetSlider").value = btn.dataset.budget;
      renderBudget();
    });
  });

  $("resetVoterBtn").addEventListener("click", () => {
    voterState = [];
    localStorage.setItem("jago_voter", "[]");
    renderVoterChecklist();
  });

  $("hoursSlider").addEventListener("input", renderYouth);

  $("closeDialog").addEventListener("click", () => $("gapDialog").close());
  $("gapDialog").addEventListener("click", (e) => {
    if (e.target === $("gapDialog")) $("gapDialog").close();
  });
  $("copyGapBtn").addEventListener("click", () => {
    if (!activeGap) return;
    const text = `${activeGap.title[lang]}\n\n${t("lblToday")}: ${activeGap.now[lang]}\n\n${t("lblWorld")}: ${activeGap.world[lang]}\n\n${t("lblMoves")}:\n${activeGap.moves[lang].map((m, i) => `${i + 1}. ${m}`).join("\n")}\n\n${activeGap.link}`;
    copyText(text);
  });

  renderAll();
})();
