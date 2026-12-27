/* Purulia Direct Data Layer for kasa.html (MapLibre GL)
   - Plots 20 CD Block HQs (places/purulia_blocks.json, Census 2011 HQ coords)
   - Lazy-loads places/purulia_schools.json (379 KB) only when zoomed into Purulia or on click/toggle
   - Plots 1 Purulia District HQ / pc:35 pulse pin combining MPLADS, JJM baseline, and offices
   - One-tap WhatsApp share + Copy First RTI (₹3,77,801 x 45 solar lights cluster) inside popups */
(function () {
  "use strict";

  var ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function isBn() {
    try { return (localStorage.getItem("kasa_lang") || document.documentElement.lang || "en").toLowerCase().indexOf("bn") === 0; }
    catch (_) { return false; }
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return ESC_MAP[c]; });
  }
  function normBlock(name) {
    return String(name || "").trim().toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
  }
  function openInSlideout(url, title) {
    if (window.KasaSlideout && typeof window.KasaSlideout.open === "function") {
      window.KasaSlideout.open(url, { title: title || "Details", mode: "wide" });
    } else {
      window.location.href = url;
    }
  }
  function aggregateSchools(doc) {
    var schools = (doc && Array.isArray(doc.schools)) ? doc.schools : [];
    var byBlock = Object.create(null);
    var nameCounts = Object.create(null);
    schools.forEach(function (s) {
      var bk = normBlock(s.b);
      var key = bk + "|" + normBlock(s.v) + "|" + normBlock(s.n);
      nameCounts[key] = (nameCounts[key] || 0) + 1;
    });
    schools.forEach(function (s) {
      var bk = normBlock(s.b);
      if (!byBlock[bk]) byBlock[bk] = { total: 0, badUdise: 0, dup: 0, flagged: 0 };
      var st = byBlock[bk];
      st.total++;
      var bad = !/^\d{11}$/.test(String(s.u || "").trim());
      var key = bk + "|" + normBlock(s.v) + "|" + normBlock(s.n);
      var dup = nameCounts[key] > 1;
      if (bad) st.badUdise++;
      if (dup) st.dup++;
      if (bad || dup) st.flagged++;
    });
    Object.keys(byBlock).forEach(function (bk) {
      var st = byBlock[bk];
      st.cleanPct = st.total ? Math.round(((st.total - st.flagged) / st.total) * 100) : 100;
    });
    return { byBlock: byBlock, totalSchools: schools.length };
  }
  /* Generic district-data registry (add any district JSON set here without duplicating layer code) */
  var DISTRICT_CONFIGS = {
    purulia: {
      label: "Purulia Data",
      bounds: { west: 85.6, east: 87.0, south: 22.6, north: 23.8, minZoom: 8 },
      blocksUrl: "places/purulia_blocks.json",
      schoolsUrl: "places/purulia_schools.json",
      mpladsUrl: "places/purulia_mplads_works.json",
      utilitiesUrl: "places/purulia_utilities.json",
      facilitiesUrl: "places/purulia_facilities.json",
      hubUrl: "purulia.html",
      schoolsAuditUrl: "purulia-schools-audit.html",
      mpUrl: "mp.html?state=west-bengal&seat=35"
    }
  };
  var ACTIVE_CFG = DISTRICT_CONFIGS.purulia;
  window.ParishkarDistrictConfigs = DISTRICT_CONFIGS;

  function isNearPurulia(map) {
    try {
      var bd = ACTIVE_CFG.bounds;
      var b = map.getBounds();
      return b.getEast() >= bd.west && b.getWest() <= bd.east && b.getNorth() >= bd.south && b.getSouth() <= bd.north && map.getZoom() >= bd.minZoom;
    } catch (_) {
      return false;
    }
  }
  function makeToggle(map, layerIds, onShow) {
    if (document.getElementById("k-prl-data-toggle")) return;
    var btn = document.createElement("button");
    btn.id = "k-prl-data-toggle";
    btn.type = "button";
    btn.title = "Toggle Purulia Block HQs, School Hygiene & District Pulse pins";
    btn.setAttribute("aria-pressed", "true");
    btn.textContent = isBn() ? "পুরুলিয়া তথ্য" : "Purulia Data";
    btn.style.cssText =
      "position:fixed;right:12px;bottom:86px;z-index:26;padding:.38rem .72rem;border-radius:999px;" +
      "border:1px solid rgba(15,23,42,.22);background:rgba(255,255,255,.94);color:#0f172a;" +
      "font-size:.74rem;font-weight:700;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.12);";
    var visible = true;
    btn.addEventListener("click", function () {
      visible = !visible;
      btn.setAttribute("aria-pressed", String(visible));
      btn.style.opacity = visible ? "1" : "0.62";
      layerIds.forEach(function (id) {
        if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
      });
      if (visible && typeof onShow === "function") onShow();
    });
    document.body.appendChild(btn);
  }

  window.initPuruliaDataLayer = function (map) {
    if (!map || window.__puruliaDataLayerLoaded) return;
    window.__puruliaDataLayerLoaded = true;

    Promise.all([
      fetch(ACTIVE_CFG.blocksUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(ACTIVE_CFG.mpladsUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(ACTIVE_CFG.utilitiesUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(ACTIVE_CFG.facilitiesUrl).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var blocksDoc = res[0];
      var mpladsDoc = res[1];
      var utilsDoc = res[2];
      var facDoc = res[3];
      if (!blocksDoc || !Array.isArray(blocksDoc.blocks)) return;

      var schAgg = { byBlock: Object.create(null), totalSchools: 0, loaded: false };
      var schoolsPromise = null;

      function buildBlockFeatures() {
        var list = [];
        blocksDoc.blocks.forEach(function (b) {
          var lat = Number(b.hq_lat != null ? b.hq_lat : b.lat);
          var lng = Number(b.hq_lng != null ? b.hq_lng : b.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          var st = schAgg.byBlock[normBlock(b.name)] || { total: 0, badUdise: 0, dup: 0, flagged: 0, cleanPct: -1 };
          list.push({
            type: "Feature",
            geometry: { type: "Point", coordinates: [lng, lat] },
            properties: {
              name: b.name || "",
              subdivision: b.subdivision || "",
              sdt_code11: b.sdt_code11 || "",
              gp_count: b.gp_count || 0,
              bdo_name: (b.bdo && b.bdo.name) || "",
              bdo_phone: (b.bdo && b.bdo.phone) || "",
              schools_total: st.total,
              schools_bad_udise: st.badUdise,
              schools_dup: st.dup,
              schools_clean_pct: st.cleanPct
            }
          });
        });
        return list;
      }

      function ensureSchoolsLoaded() {
        if (schoolsPromise) return schoolsPromise;
        schoolsPromise = fetch(ACTIVE_CFG.schoolsUrl)
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (doc) {
            if (!doc) return schAgg;
            var agg = aggregateSchools(doc);
            schAgg.byBlock = agg.byBlock;
            schAgg.totalSchools = agg.totalSchools;
            schAgg.loaded = true;
            var src = map.getSource("purulia-block-hqs");
            if (src) src.setData({ type: "FeatureCollection", features: buildBlockFeatures() });
            return schAgg;
          })
          .catch(function () { return schAgg; });
        return schoolsPromise;
      }

      var hq = blocksDoc.district_hq;
      var hqFeatures = [];
      if (hq && Number.isFinite(Number(hq.lat)) && Number.isFinite(Number(hq.lng))) {
        hqFeatures.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [Number(hq.lng), Number(hq.lat)] },
          properties: { name: hq.name || "Purulia District HQ", dist_lgd: hq.dist_lgd || "321" }
        });
      }

      if (!map.getSource("purulia-block-hqs")) {
        map.addSource("purulia-block-hqs", {
          type: "geojson",
          data: { type: "FeatureCollection", features: buildBlockFeatures() }
        });
        map.addLayer({
          id: "purulia-block-hqs",
          type: "circle",
          source: "purulia-block-hqs",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 4.5, 11, 7.5],
            "circle-color": [
              "case",
              ["<", ["get", "schools_clean_pct"], 0], "#64748b",
              [">=", ["get", "schools_clean_pct"], 95], "#15803d",
              [">=", ["get", "schools_clean_pct"], 85], "#d97706",
              "#b91c1c"
            ],
            "circle-stroke-width": 1.6,
            "circle-stroke-color": "#ffffff"
          }
        });
        map.addLayer({
          id: "purulia-block-hq-labels",
          type: "symbol",
          source: "purulia-block-hqs",
          minzoom: 9,
          layout: {
            "text-field": ["get", "name"],
            "text-size": 10.5,
            "text-offset": [0, 1.25],
            "text-anchor": "top"
          },
          paint: {
            "text-color": "#0f172a",
            "text-halo-color": "#ffffff",
            "text-halo-width": 1.2
          }
        });
      }

      if (hqFeatures.length && !map.getSource("purulia-district-hq")) {
        map.addSource("purulia-district-hq", {
          type: "geojson",
          data: { type: "FeatureCollection", features: hqFeatures }
        });
        map.addLayer({
          id: "purulia-district-hq",
          type: "circle",
          source: "purulia-district-hq",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 7, 11, 10],
            "circle-color": "#1d4ed8",
            "circle-stroke-width": 2.4,
            "circle-stroke-color": "#ffffff"
          }
        });
      }

      makeToggle(map, ["purulia-block-hqs", "purulia-block-hq-labels", "purulia-district-hq"], ensureSchoolsLoaded);
      function syncPuruliaToggle() {
        var btn = document.getElementById("k-prl-data-toggle");
        var near = isNearPurulia(map);
        if (btn) btn.hidden = !near;
        if (near && !schAgg.loaded) ensureSchoolsLoaded();
      }
      syncPuruliaToggle();
      map.on("moveend", syncPuruliaToggle);

      function wirePopupActions(container) {
        container.querySelectorAll("[data-prl-so]").forEach(function (a) {
          a.addEventListener("click", function (ev) {
            ev.preventDefault();
            openInSlideout(a.getAttribute("data-prl-so"), a.getAttribute("data-prl-title") || "Details");
          });
        });
        container.querySelectorAll("[data-prl-copy-rti]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var txt = btn.getAttribute("data-prl-copy-rti") || "";
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(txt).then(function () {
                btn.textContent = "RTI Copied";
                setTimeout(function () { btn.textContent = "Copy First RTI"; }, 2000);
              }).catch(function () {});
            }
          });
        });
      }

      map.on("click", "purulia-block-hqs", function (e) {
        var f = e.features && e.features[0];
        if (!f) return;
        var p = f.properties || {};
        ensureSchoolsLoaded().then(function () {
          var st = schAgg.byBlock[normBlock(p.name)] || { total: p.schools_total || 0, badUdise: p.schools_bad_udise || 0, dup: p.schools_dup || 0, cleanPct: p.schools_clean_pct };
          var bUpper = String(p.name || "").toUpperCase();
          var rtiHref = "rti-letter.html?" + new URLSearchParams({
            dept: p.name + " BDO Office, Purulia",
            place: p.name + " Block, Purulia",
            topic: "School hygiene & public service records"
          }).toString();
          var bn = isBn();
          var waText = bn
            ? (p.name + " ব্লক, পুরুলিয়া (Parishkar):\n" +
               (st.total ? ("স্কুল: " + st.total + " · " + st.cleanPct + "% পরিচ্ছন্ন তথ্য (" + st.badUdise + " ভুল UDISE)\n") : "") +
               "অডিট ও RTI: " + location.origin + "/parishkar/purulia-schools-audit.html?block=" + encodeURIComponent(bUpper))
            : (p.name + " Block, Purulia (Parishkar):\n" +
               (st.total ? ("Schools: " + st.total + " · " + st.cleanPct + "% clean (" + st.badUdise + " non-11-digit UDISE)\n") : "") +
               "Audit & RTI: " + location.origin + "/parishkar/purulia-schools-audit.html?block=" + encodeURIComponent(bUpper));
          var html =
            '<div style="font-size:12.5px;line-height:1.45;min-width:215px;">' +
            '<strong>' + esc(p.name) + ' Block HQ</strong>' +
            '<div style="opacity:.78;font-size:11px;">' + esc(p.subdivision) + (p.sdt_code11 ? ' · SDT ' + esc(p.sdt_code11) : '') + ' · ' + esc(p.gp_count) + ' GPs</div>' +
            (p.bdo_name ? '<div style="margin-top:4px;">BDO: ' + esc(p.bdo_name) + (p.bdo_phone ? ' (' + esc(p.bdo_phone) + ')' : '') + '</div>' : '') +
            '<div style="margin-top:5px;padding:5px 7px;border-radius:6px;background:rgba(15,23,42,.06);">' +
            '<strong>Schools:</strong> ' + esc(st.total) + ' · ' + esc(st.cleanPct >= 0 ? st.cleanPct + '% clean' : 'loading…') + '<br>' +
            '<span style="font-size:11px;">Non-11-digit UDISE: ' + esc(st.badUdise) + ' · Dup rows: ' + esc(st.dup) + '</span>' +
            '</div>' +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;align-items:center;">' +
            '<a href="#" data-prl-so="purulia-schools-audit.html?block=' + encodeURIComponent(bUpper) + '" data-prl-title="' + esc(p.name) + ' Schools" style="font-weight:700;text-decoration:underline;">' + (bn ? 'স্কুল অডিট' : 'Schools Audit') + '</a>' +
            '<a href="#" data-prl-so="bribe-log.html" data-prl-title="RTPS SLA Timer" style="text-decoration:underline;">' + (bn ? 'RTPS সময়' : 'RTPS SLA') + '</a>' +
            '<a href="#" data-prl-so="' + esc(rtiHref) + '" data-prl-title="Draft RTI" style="text-decoration:underline;">' + (bn ? 'RTI লিখুন' : 'Draft RTI') + '</a>' +
            '<a href="https://wa.me/?text=' + encodeURIComponent(waText) + '" target="_blank" rel="noopener" style="color:#15803d;font-weight:700;text-decoration:underline;">' + (bn ? 'হোয়াটসঅ্যাপ' : 'WhatsApp') + '</a>' +
            '</div></div>';
          var popup = new maplibregl.Popup({ maxWidth: "300px" })
            .setLngLat(f.geometry.coordinates)
            .setHTML(html)
            .addTo(map);
          wirePopupActions(popup.getElement());
        });
      });

      map.on("click", "purulia-district-hq", function (e) {
        var f = e.features && e.features[0];
        if (!f) return;
        ensureSchoolsLoaded().then(function () {
          var mt = (mpladsDoc && mpladsDoc.totals) || {};
          var jjm = (utilsDoc && utilsDoc.jjm_district_baseline) || {};
          var facs = (facDoc && Array.isArray(facDoc.facilities)) ? facDoc.facilities : [];
          var dmFac = facs[0];
          var firstRti =
            "To: State Public Information Officer, District Planning Section (MPLADS), Purulia, West Bengal - 723101\n" +
            "Subject: RTI under RTI Act 2005 — MPLADS ₹3,77,801 × 45 solar lights cluster\n" +
            "Please provide: (1) Work order numbers & vendor names, (2) Location list (block/GP/village), " +
            "(3) Measurement book / completion status, and (4) Geotagged photos.\nFee: ₹10 IPO/court-fee stamp.";
          var bn = isBn();
          var waText = bn
            ? ("পুরুলিয়া জেলা (pc:35) — Parishkar:\n" +
               (mt.total_amount_crore != null ? ("MPLADS: ₹" + mt.total_amount_crore + " / ₹" + mt.allocated_limit_crore + " কোটি (" + mt.recommended_pct_of_limit + "%)\n") : "") +
               (mt.cluster_works_ge_2 != null ? (mt.cluster_works_ge_2 + "/" + mt.works + " একই অঙ্কের কাজ (₹3,77,801 × 45 সোলার লাইট সহ)\n") : "") +
               "দেখুন: " + location.origin + "/parishkar/purulia.html")
            : ("Purulia District (pc:35) — Parishkar:\n" +
               (mt.total_amount_crore != null ? ("MPLADS: ₹" + mt.total_amount_crore + " / ₹" + mt.allocated_limit_crore + " Cr (" + mt.recommended_pct_of_limit + "%)\n") : "") +
               (mt.cluster_works_ge_2 != null ? (mt.cluster_works_ge_2 + "/" + mt.works + " exact-amount cluster works (incl. ₹3,77,801 × 45 solar lights)\n") : "") +
               "Explore: " + location.origin + "/parishkar/purulia.html");
          var html =
            '<div style="font-size:12.5px;line-height:1.45;min-width:235px;">' +
            '<strong>Purulia District HQ (pc:35)</strong>' +
            '<div style="margin-top:5px;padding:5px 7px;border-radius:6px;background:rgba(29,78,216,.08);">' +
            (mt.total_amount_crore != null ? '<div><strong>MPLADS:</strong> ₹' + esc(mt.total_amount_crore) + ' / ₹' + esc(mt.allocated_limit_crore) + ' Cr (' + esc(mt.recommended_pct_of_limit) + '%)</div>' : '') +
            (mt.cluster_works_ge_2 != null ? '<div style="font-size:11px;">' + esc(mt.cluster_works_ge_2) + '/' + esc(mt.works) + ' works in exact-amount clusters</div>' : '') +
            (jjm.pct != null ? '<div style="font-size:11px;margin-top:2px;"><strong>JJM Tap Water:</strong> ' + esc(jjm.pct) + '% (WB rank ' + esc(jjm.rank_wb) + '/' + esc(jjm.of_wb || 22) + ')</div>' : '') +
            (schAgg.totalSchools ? '<div style="font-size:11px;margin-top:2px;"><strong>Schools audited:</strong> ' + esc(schAgg.totalSchools) + ' across 20 blocks</div>' : '') +
            '</div>' +
            (dmFac ? '<div style="margin-top:5px;font-size:11px;">' + esc(dmFac.name) + (dmFac.phone ? ' · ' + esc(dmFac.phone) : '') + '</div>' : '') +
            '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;align-items:center;">' +
            '<a href="#" data-prl-so="purulia.html" data-prl-title="Purulia Hub" style="font-weight:700;text-decoration:underline;">Purulia Hub</a>' +
            '<button type="button" data-prl-copy-rti="' + esc(firstRti) + '" style="padding:2px 7px;border-radius:5px;border:1px solid #0f172a;background:transparent;font-size:10.5px;font-weight:700;cursor:pointer;">Copy First RTI</button>' +
            '<a href="https://wa.me/?text=' + encodeURIComponent(waText) + '" target="_blank" rel="noopener" style="color:#15803d;font-weight:700;text-decoration:underline;">WhatsApp</a>' +
            '<a href="#" data-prl-so="mp.html?state=west-bengal&seat=35" data-prl-title="MP profile" style="text-decoration:underline;">MP pc:35</a>' +
            '<a href="#" data-prl-so="reforms.html" data-prl-title="Reform Registry" style="text-decoration:underline;">Reforms</a>' +
            '</div></div>';
          var popup = new maplibregl.Popup({ maxWidth: "320px" })
            .setLngLat(f.geometry.coordinates)
            .setHTML(html)
            .addTo(map);
          wirePopupActions(popup.getElement());
        });
      });

      ["purulia-block-hqs", "purulia-district-hq"].forEach(function (id) {
        map.on("mouseenter", id, function () { map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", id, function () { map.getCanvas().style.cursor = ""; });
      });
    });
  };
})();
