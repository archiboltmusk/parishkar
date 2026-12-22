(function () {
  const THEME_KEY = "pk_purulia_theme";
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === "light") document.documentElement.classList.add("pk-light");

  function syncThemeBtn(btn) {
    const isLight = document.documentElement.classList.contains("pk-light");
    btn.textContent = isLight ? "☾" : "☀";
    btn.title = isLight ? "Switch to dark mode" : "Switch to light mode (sun-readable)";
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
      document.documentElement.classList.toggle("pk-light");
      const isLight = document.documentElement.classList.contains("pk-light");
      localStorage.setItem(THEME_KEY, isLight ? "light" : "dark");
      syncThemeBtn(btn);
    });
    actions.insertBefore(btn, actions.firstChild);
  }

  function getNavLabels() {
    const isBn = (document.documentElement.lang || localStorage.getItem("jago_lang") || "en") === "bn";
    return [
      { href: "kasa.html", icon: "📍", label: isBn ? "ম্যাপ" : "Map", match: ["kasa.html"] },
      { href: "mlalad.html", icon: "₹", label: isBn ? "টাকা" : "Money", match: ["mlalad.html", "rti-vault.html"] },
      { href: "demands.html", icon: "📋", label: isBn ? "দাবিনামা" : "Demands", match: ["demands.html"] },
      { href: "jago.html", icon: "⚡", label: isBn ? "জাগো" : "Jago", match: ["jago.html", "purulia-digest.html"] }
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

    // Keep mobile bottom nav labels synced when EN/বাংলা toggles live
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
