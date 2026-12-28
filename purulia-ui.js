(function () {
  // Use Parishkar's own theme key & data-theme attribute (matches theme-init.js & kasa.css)
  const root = document.documentElement;
  if (!root.getAttribute("data-theme")) {
    const saved =
      localStorage.getItem("parishkar_theme") ||
      localStorage.getItem("kasa_theme") ||
      localStorage.getItem("theme") ||
      localStorage.getItem("pk-theme") ||
      "light";
    root.setAttribute("data-theme", (saved === "dark" || saved === "marauder") ? saved : "light");
  }

  function nextTheme(cur) {
    if (cur === "light") return "dark";
    if (cur === "dark") return "marauder";
    return "light";
  }

  function syncThemeBtn(btn) {
    const cur = root.getAttribute("data-theme");
    const theme = (cur === "dark" || cur === "marauder") ? cur : "light";
    btn.textContent = theme === "light" ? "☾" : (theme === "dark" ? "🗺" : "☀");
    btn.title = theme === "light"
      ? "Switch to dark mode"
      : (theme === "dark" ? "Switch to Marauder's Map theme" : "Switch to light mode");
    btn.setAttribute("aria-label", btn.title);
  }

  function injectThemeToggle() {
    const actions = document.querySelector(".topbar-actions");
    if (!actions || actions.querySelector(".pk-theme-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pk-theme-btn no-print";
    syncThemeBtn(btn);
    btn.addEventListener("click", () => {
      const cur = root.getAttribute("data-theme") || "light";
      const next = nextTheme(cur);
      root.setAttribute("data-theme", next);
      try {
        localStorage.setItem("parishkar_theme", next);
        localStorage.setItem("kasa_theme", next);
        localStorage.setItem("theme", next);
        localStorage.setItem("pk-theme", next);
      } catch (e) {}
      syncThemeBtn(btn);
    });
    actions.insertBefore(btn, actions.firstChild);
  }

  function getNavLabels() {
    const isBn = (document.documentElement.lang || localStorage.getItem("jago_lang") || "en") === "bn";
    return [
      { href: "kasa.html", icon: "📍", label: isBn ? "ম্যাপ" : "Map", match: ["kasa.html", "case.html", "ward.html"] },
      { href: "mlalad.html", icon: "₹", label: isBn ? "টাকা" : "Money", match: ["mlalad.html", "money.html", "mp.html", "offices.html", "rti.html", "rti-letter.html", "rti-vault.html"] },
      { href: "demands.html", icon: "📋", label: isBn ? "পদক্ষেপ" : "Action", match: ["demands.html", "jago.html", "digest.html", "purulia-digest.html"] },
      { href: "methodology.html", icon: "ℹ", label: isBn ? "সম্পর্কে" : "About", match: ["methodology.html", "rules.html", "privacy.html", "terms.html", "open-data.html"] }
    ];
  }

  function renderBottomNav(nav) {
    const path = (location.pathname.split("/").pop() || "jago.html").toLowerCase();
    nav.innerHTML = getNavLabels().map((it) => {
      const act = it.match.includes(path) ? ' class="is-active" aria-current="page"' : "";
      return `<a href="${it.href}"${act}><span class="pk-ic" aria-hidden="true">${it.icon}</span><span>${it.label}</span></a>`;
    }).join("");
  }

  function injectBottomNav() {
    if (document.querySelector(".pk-bottom-nav")) return;
    const nav = document.createElement("nav");
    nav.className = "pk-bottom-nav no-print";
    nav.setAttribute("aria-label", "Mobile navigation");
    renderBottomNav(nav);
    document.body.appendChild(nav);

    if (window.MutationObserver) {
      new MutationObserver(() => renderBottomNav(nav)).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["lang"]
      });
    }
  }

  function getSubNav(path, isBn) {
    const groups = [
      {
        match: ["mlalad.html", "money.html", "mp.html", "offices.html", "rti.html", "rti-letter.html", "rti-vault.html"],
        items: [
          { href: "mlalad.html", label: isBn ? "বিধায়ক তহবিল" : "MLA Funds" },
          { href: "mp.html", label: isBn ? "সাংসদ / MPLADS" : "MP / MPLADS" },
          { href: "offices.html", label: isBn ? "দপ্তর ও ফোন" : "Offices" },
          { href: "rti-vault.html", label: isBn ? "আরটিআই ভল্ট" : "RTI Vault" }
        ]
      },
      {
        match: ["demands.html", "jago.html", "purulia-digest.html", "digest.html"],
        items: [
          { href: "demands.html", label: isBn ? "১২ দফা দাবি" : "12 Demands" },
          { href: "jago.html", label: isBn ? "বাস্তব ঘাটতি" : "Reality Gaps" },
          { href: "purulia-digest.html", label: isBn ? "সাপ্তাহিক কার্ড" : "Weekly Card" }
        ]
      }
    ];
    return groups.find((g) => g.match.includes(path)) || null;
  }

  function injectSubNav() {
    if (document.querySelector(".pk-subnav")) return;
    const path = (location.pathname.split("/").pop() || "").toLowerCase();
    const isBn = (document.documentElement.lang || localStorage.getItem("jago_lang") || "en") === "bn";
    const group = getSubNav(path, isBn);
    const header = document.querySelector("header, .topbar");
    if (!group || !header) return;
    const nav = document.createElement("nav");
    nav.className = "pk-subnav no-print";
    nav.setAttribute("aria-label", "Section tabs");
    nav.innerHTML = group.items.map((it) => {
      const act = it.href === path ? ' class="is-active" aria-current="page"' : "";
      return `<a href="${it.href}"${act}>${it.label}</a>`;
    }).join("");
    header.insertAdjacentElement("afterend", nav);
  }

  function formatPlaceLabel(raw) {
    const cleaned = String(raw || "")
      .replace(/^(wb|in|dist|district|town|block)[:/_-]+/i, "")
      .replace(/[_-]+/g, " ")
      .trim();
    if (!cleaned) return "";
    return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
  }

  function injectBaselineBanner() {
    if (document.querySelector(".pk-baseline-banner")) return;
    let raw = "";
    try {
      raw = localStorage.getItem("parishkar_place") || "";
    } catch (e) {
      return;
    }
    if (!raw || /purulia|puruliya/i.test(raw)) return;
    try {
      if (sessionStorage.getItem("pk_baseline_dismissed") === raw) return;
    } catch (e) {}
    const label = formatPlaceLabel(raw);
    if (!label) return;
    const isBn = (document.documentElement.lang || localStorage.getItem("jago_lang") || "en") === "bn";
    const banner = document.createElement("div");
    banner.className = "pk-baseline-banner no-print";
    banner.setAttribute("role", "status");
    banner.style.cssText = [
      "display:flex",
      "flex-wrap:wrap",
      "align-items:center",
      "justify-content:space-between",
      "gap:8px 14px",
      "padding:8px 14px",
      "margin:0 auto",
      "max-width:1100px",
      "font-size:13px",
      "line-height:1.4",
      "color:var(--pk-text,var(--text-hi,#111))",
      "background:var(--pk-surface,rgba(127,127,127,.08))",
      "border-bottom:1px solid var(--pk-border,rgba(127,127,127,.22))"
    ].join(";");
    const msg = document.createElement("span");
    const q = encodeURIComponent(label);
    msg.innerHTML = isBn
      ? `এখন <strong>পুরুলিয়া বেসলাইন</strong> তথ্য দেখানো হচ্ছে। <strong>${label.replace(/[<>&"]/g, "")}</strong> দেখতে <a href="kasa.html" style="color:var(--pk-accent,#DC2626);font-weight:600;text-decoration:underline;">ম্যাপ</a> বা <a href="cadre.html?q=${q}" style="color:var(--pk-accent,#DC2626);font-weight:600;text-decoration:underline;">IAS/IPS ডিরেক্টরি</a> খুলুন।`
      : `Showing <strong>Purulia baseline</strong> data. For <strong>${label.replace(/[<>&"]/g, "")}</strong>, open <a href="kasa.html" style="color:var(--pk-accent,#DC2626);font-weight:600;text-decoration:underline;">Map</a> or <a href="cadre.html?q=${q}" style="color:var(--pk-accent,#DC2626);font-weight:600;text-decoration:underline;">IAS/IPS Directory</a>.`;
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.setAttribute("aria-label", isBn ? "বার্তা বন্ধ করুন" : "Dismiss notice");
    close.style.cssText = "border:0;background:transparent;color:inherit;font-size:18px;line-height:1;cursor:pointer;padding:0 4px;opacity:.7;";
    close.addEventListener("click", () => {
      try { sessionStorage.setItem("pk_baseline_dismissed", raw); } catch (e) {}
      banner.remove();
    });
    banner.appendChild(msg);
    banner.appendChild(close);
    const anchor = document.querySelector(".pk-subnav") || document.querySelector("header, .topbar");
    if (anchor) {
      anchor.insertAdjacentElement("afterend", banner);
    } else if (document.body.firstChild) {
      document.body.insertBefore(banner, document.body.firstChild);
    }
  }

  function injectShareBtn() {
    const actions = document.querySelector(".topbar-actions");
    if (!actions || actions.querySelector(".pk-share-btn, [data-share]")) return;
    const isBn = (document.documentElement.lang || localStorage.getItem("jago_lang") || "en") === "bn";
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pk-theme-btn pk-share-btn no-print";
    btn.textContent = "↗";
    btn.title = isBn ? "লিঙ্ক শেয়ার করুন" : "Share this page";
    btn.setAttribute("aria-label", btn.title);
    btn.addEventListener("click", async () => {
      const url = location.href;
      if (navigator.share) {
        try {
          await navigator.share({ title: document.title, url });
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      try {
        await navigator.clipboard.writeText(url);
        const prev = btn.textContent;
        btn.textContent = "✓";
        setTimeout(() => { btn.textContent = prev; }, 1400);
      } catch (e) {}
    });
    actions.insertBefore(btn, actions.firstChild);
  }

  function init() {
    injectThemeToggle();
    injectShareBtn();
    injectSubNav();
    injectBaselineBanner();
    injectBottomNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
