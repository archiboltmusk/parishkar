/* Config-driven City / Ward Pack resolver for Parishkar (exposed as KasaPacks).
   Allows any Indian municipality or ward to load via ?pack=<slug> without cloning HTML/JS. */
(function (root) {
  const SAFE_SLUG = /^[a-z0-9-]+$/;
  const STORAGE_KEY = "pk_active_pack_v1";
  const DEFAULT_SLUG = "purulia";

  function resolvePackSlug(search) {
    const q = String(search || "");
    const m = q.match(/[?&]pack=([a-zA-Z0-9_-]+)/);
    const slug = m ? m[1].toLowerCase().replace(/_/g, "-") : "purulia";
    return SAFE_SLUG.test(slug) ? slug : DEFAULT_SLUG;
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
      if (clean === DEFAULT_SLUG) localStorage.removeItem(STORAGE_KEY);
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

  function buildShareViewUrl(href, slug, lat, lng, zoom) {
    const raw = String(href || "kasa.html");
    const base = raw.split("#")[0].split("?")[0] || "kasa.html";
    const hash = raw.includes("#") ? raw.slice(raw.indexOf("#")) : "";
    const params = [];
    const cleanSlug = SAFE_SLUG.test(String(slug || "")) ? String(slug) : "";
    if (cleanSlug && cleanSlug !== DEFAULT_SLUG) params.push("pack=" + encodeURIComponent(cleanSlug));
    const la = Number(lat), ln = Number(lng), zm = Number(zoom);
    if (Number.isFinite(la) && Number.isFinite(ln)) {
      const at = Number.isFinite(zm)
        ? `${la.toFixed(4)},${ln.toFixed(4)},${Math.round(zm)}`
        : `${la.toFixed(4)},${ln.toFixed(4)}`;
      params.push("at=" + at);
    }
    return base + (params.length ? "?" + params.join("&") : "") + hash;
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

  const PACK_PAGE_LABELS = {
    offices: "office accountability directory",
    ward: "ward-by-ward scorecards",
    analytics: "civic analytics",
    communities: "volunteer communities",
    demands: "citizen charter & demands"
  };

  function resolvePackPageDataUrl(slug, pageKey) {
    const cleanSlug = SAFE_SLUG.test(String(slug || "")) ? String(slug) : "";
    const cleanKey = SAFE_SLUG.test(String(pageKey || "")) ? String(pageKey) : "";
    if (!cleanSlug || !cleanKey) return null;
    return "packs/" + cleanSlug + "/" + cleanKey + ".json";
  }

  async function loadPackPageData(slug, pageKey) {
    const url = resolvePackPageDataUrl(slug, pageKey);
    if (!url || typeof fetch !== "function") return null;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return null;
      return await resp.json();
    } catch (_) {
      return null;
    }
  }

  function mountPackNotice(pack, pageKey, pageData, doc) {
    const d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || !pack || !pack.slug || pack.slug === "purulia" || pageData != null) return null;
    if (d.getElementById("pk-pack-notice")) return d.getElementById("pk-pack-notice");

    const name = String(pack.name || pack.slug);
    const label = PACK_PAGE_LABELS[pageKey] || "records";
    const routes = pack.routing ? Object.keys(pack.routing).length : 0;
    const bar = d.createElement("aside");
    bar.id = "pk-pack-notice";
    bar.setAttribute("role", "status");
    bar.style.cssText = [
      "margin:0.75rem auto 1rem",
      "max-width:1080px",
      "padding:0.75rem 1rem",
      "border:1px solid var(--pk-border,#d1d5db)",
      "border-left:4px solid var(--pk-accent,#dc2626)",
      "border-radius:10px",
      "background:var(--pk-surface,#fff8f6)",
      "color:var(--pk-text,#111827)",
      "font:500 0.9rem/1.45 system-ui,-apple-system,sans-serif",
      "display:flex",
      "flex-wrap:wrap",
      "align-items:center",
      "justify-content:space-between",
      "gap:0.5rem 1rem"
    ].join(";");

    const msg = d.createElement("span");
    const strong = d.createElement("strong");
    strong.textContent = name + " pack active";
    msg.appendChild(strong);
    msg.appendChild(d.createTextNode(
      " (" + routes + " routing rules loaded). Dedicated " + label +
      " data for " + name + " is not onboarded yet — showing Purulia baseline records below."
    ));

    const actions = d.createElement("span");
    actions.style.cssText = "display:inline-flex;flex-wrap:wrap;gap:0.75rem;align-items:center;";

    const mapLink = d.createElement("a");
    mapLink.href = "kasa.html?pack=" + encodeURIComponent(pack.slug);
    mapLink.textContent = "Open " + name + " map →";
    mapLink.style.cssText = "color:var(--pk-accent,#dc2626);font-weight:600;text-decoration:underline;";

    const resetLink = d.createElement("a");
    const pagePath = (typeof location !== "undefined" && location.pathname)
      ? location.pathname.split("/").pop() || "kasa.html"
      : "kasa.html";
    resetLink.href = pagePath + "?pack=purulia";
    resetLink.textContent = "Switch to Purulia";
    resetLink.style.cssText = "color:inherit;opacity:0.85;text-decoration:underline;";

    actions.appendChild(mapLink);
    actions.appendChild(resetLink);
    bar.appendChild(msg);
    bar.appendChild(actions);

    const anchor = d.querySelector("main") || d.body;
    if (anchor && anchor.firstChild) anchor.insertBefore(bar, anchor.firstChild);
    else if (anchor) anchor.appendChild(bar);
    return bar;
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

  async function initPackPage() {
    if (typeof document === "undefined" || !document.body) return;
    const pageKey = document.body.getAttribute("data-pack-page");
    if (!pageKey) return;
    const search = (typeof location !== "undefined" && location.search) || "";
    const slug = hasExplicitPack(search) ? resolvePackSlug(search) : getSavedPackSlug();
    if (!slug || slug === "purulia") return;
    try {
      const pack = await loadPack(hasExplicitPack(search) ? search : slug);
      const pageData = await loadPackPageData(pack.slug, pageKey);
      mountPackNotice(pack, pageKey, pageData, document);
      if (typeof CustomEvent === "function" && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("kasa:pack-ready", { detail: { pack, pageKey, pageData } }));
      }
    } catch (_) {
      // Unknown pack slug — keep Purulia baseline intact without breaking the page
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initPackPage);
    } else {
      initPackPage();
    }
  }

  root.KasaPacks = {
    resolvePackSlug,
    getSavedPackSlug,
    savePackSlug,
    decoratePackLink,
    hydratePackDom,
    routeCategory,
    activeSeasonalAnchor,
    resolvePackPageDataUrl,
    loadPackPageData,
    mountPackNotice,
    buildShareViewUrl,
    loadPack
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
