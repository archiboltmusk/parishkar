(function () {
  // Use Parishkar's own theme key & data-theme attribute (matches theme-init.js & kasa.css)
  const root = document.documentElement;
  if (!root.getAttribute("data-theme")) {
    const saved = localStorage.getItem("theme") || localStorage.getItem("pk-theme") || "light";
    root.setAttribute("data-theme", saved === "dark" ? "dark" : "light");
  }

  function syncThemeBtn(btn) {
    const isDark = root.getAttribute("data-theme") === "dark";
    btn.textContent = isDark ? "☀" : "☾";
    btn.title = isDark ? "Switch to light mode" : "Switch to dark mode";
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
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      localStorage.setItem("theme", next);
      localStorage.setItem("pk-theme", next);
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

  function init() {
    injectThemeToggle();
    injectBottomNav();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
