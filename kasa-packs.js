/* Config-driven City / Ward Pack resolver for Parishkar (exposed as KasaPacks).
   Allows any Indian municipality or ward to load via ?pack=<slug> without cloning HTML/JS. */
(function (root) {
  const SAFE_SLUG = /^[a-z0-9-]+$/;
  const STORAGE_KEY = "pk_active_pack_v1";

  function resolvePackSlug(search) {
    const q = String(search || "");
    const m = q.match(/[?&]pack=([a-zA-Z0-9_-]+)/);
    const slug = m ? m[1].toLowerCase().replace(/_/g, "-") : "purulia";
    return SAFE_SLUG.test(slug) ? slug : "purulia";
  }

  function hasExplicitPack(search) {
    return /[?&]pack=[a-zA-Z0-9_-]+/.test(String(search || ""));
  }

  function getSavedPackSlug() {
    try {
      const s = String(localStorage.getItem(STORAGE_KEY) || "").toLowerCase();
      return SAFE_SLUG.test(s) ? s : "purulia";
    } catch (_) {
      return "purulia";
    }
  }

  function savePackSlug(slug) {
    const clean = SAFE_SLUG.test(String(slug || "")) ? String(slug) : "purulia";
    try {
      if (clean === "purulia") localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, clean);
    } catch (_) {}
    return clean;
  }

  function decoratePackLink(href, slug) {
    const raw = String(href || "").trim();
    const clean = SAFE_SLUG.test(String(slug || "")) ? String(slug) : "purulia";
    if (!raw || clean === "purulia") return raw;
    if (/^(?:[a-z]+:|\/\/|#)/i.test(raw)) return raw;
    if (/[?&]pack=/i.test(raw)) return raw;
    const hashIdx = raw.indexOf("#");
    const hash = hashIdx >= 0 ? raw.slice(hashIdx) : "";
    const base = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
    if (!/\.html(?:\?|$)/i.test(base)) return raw;
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}pack=${encodeURIComponent(clean)}${hash}`;
  }

  function hydratePackDom(pack, doc) {
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !pack) return;
    const slug = pack.slug || "purulia";
    d.querySelectorAll("[data-pack]").forEach((el) => {
      const key = el.getAttribute("data-pack");
      if (key && pack[key] != null) el.textContent = String(pack[key]);
    });
    if (slug !== "purulia") {
      d.querySelectorAll("a[href]").forEach((a) => {
        const next = decoratePackLink(a.getAttribute("href"), slug);
        if (next && next !== a.getAttribute("href")) a.setAttribute("href", next);
      });
    }
  }

  function routeCategory(pack, category) {
    const key = String(category || "").toLowerCase().trim();
    const entry = pack && pack.routing && pack.routing[key];
    if (entry && entry.primary_body && entry.escalation_body) {
      return {
        category: key,
        primary_body: entry.primary_body,
        escalation_body: entry.escalation_body,
        sla_days: (pack.sla_days && pack.sla_days[key]) || 7,
        jurisdiction_status: "assigned"
      };
    }
    return {
      category: key || "other",
      primary_body: "Local Body / Unassigned",
      escalation_body: "District Magistrate",
      sla_days: 7,
      jurisdiction_status: "unassigned"
    };
  }

  function activeSeasonalAnchor(pack, month1to12) {
    const list = (pack && Array.isArray(pack.seasonal_anchors)) ? pack.seasonal_anchors : [];
    const m = Number(month1to12);
    return list.find((a) => Array.isArray(a.months) && a.months.includes(m)) || null;
  }

  async function loadPack(slugOrSearch) {
    let slug = "purulia";
    if (slugOrSearch && slugOrSearch.includes("=")) {
      slug = resolvePackSlug(slugOrSearch);
      if (hasExplicitPack(slugOrSearch)) savePackSlug(slug);
    } else if (slugOrSearch && SAFE_SLUG.test(String(slugOrSearch))) {
      slug = String(slugOrSearch);
    } else {
      slug = getSavedPackSlug();
    }
    const url = "packs/" + slug + ".json";
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("Pack not found: " + slug);
    const pack = await resp.json();
    hydratePackDom(pack);
    return pack;
  }

  root.KasaPacks = {
    resolvePackSlug,
    getSavedPackSlug,
    savePackSlug,
    decoratePackLink,
    hydratePackDom,
    routeCategory,
    activeSeasonalAnchor,
    loadPack
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
