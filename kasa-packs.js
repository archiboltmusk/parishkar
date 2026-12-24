/* Config-driven City / Ward Pack resolver for Parishkar (exposed as KasaPacks).
   Allows any Indian municipality or ward to load via ?pack=<slug> without cloning HTML/JS. */
(function (root) {
  const SAFE_SLUG = /^[a-z0-9-]+$/;

  function resolvePackSlug(search) {
    const q = String(search || "");
    const m = q.match(/[?&]pack=([a-zA-Z0-9_-]+)/);
    const slug = m ? m[1].toLowerCase().replace(/_/g, "-") : "purulia";
    return SAFE_SLUG.test(slug) ? slug : "purulia";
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
    const slug = slugOrSearch && slugOrSearch.includes("=")
      ? resolvePackSlug(slugOrSearch)
      : (SAFE_SLUG.test(String(slugOrSearch || "")) ? String(slugOrSearch) : "purulia");
    const url = "packs/" + slug + ".json";
    const resp = await fetch(url);
    if (!resp.ok) throw new Error("Pack not found: " + slug);
    return resp.json();
  }

  root.KasaPacks = { resolvePackSlug, routeCategory, activeSeasonalAnchor, loadPack };
})(typeof globalThis !== "undefined" ? globalThis : window);
