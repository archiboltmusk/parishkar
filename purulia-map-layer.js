/* Purulia Direct Data Layer for kasa.html (MapLibre GL)
   Plots:
   - 20 CD Block HQs (places/purulia_blocks.json, Census 2011 HQ coords) colored by school-record clean %
     aggregated live from places/purulia_schools.json (4,049 schools)
   - 1 Purulia District HQ / pc:35 pulse pin combining MPLADS (places/purulia_mplads_works.json),
     JJM baseline (places/purulia_utilities.json), and mapped offices (places/purulia_facilities.json)
   All popup action buttons open directly inside window.KasaSlideout so users stay on the map. */
(function () {
  "use strict";

  var ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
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

  function makeToggle(map, layerIds) {
    if (document.getElementById("k-prl-data-toggle")) return;
    var btn = document.createElement("button");
    btn.id = "k-prl-data-toggle";
    btn.type = "button";
    btn.title = "Toggle Purulia Block HQs, School Hygiene & District Pulse pins";
    btn.setAttribute("aria-pressed", "true");
    btn.textContent = "Purulia Data";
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
        if (map.getLayer(id)) {
          map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
        }
      });
    });
    document.body.appendChild(btn);
  }

  window.initPuruliaDataLayer = function (map) {
    if (!map || window.__puruliaDataLayerLoaded) return;
    window.__puruliaDataLayerLoaded = true;

    Promise.all([
      fetch("places/purulia_blocks.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("places/purulia_schools.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("places/purulia_mplads_works.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("places/purulia_utilities.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch("places/purulia_facilities.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      var blocksDoc = res[0];
      var schoolsDoc = res[1];
      var mpladsDoc = res[2];
      var utilsDoc = res[3];
      var facDoc = res[4];
      if (!blocksDoc || !Array.isArray(blocksDoc.blocks)) return;

      var schAgg = aggregateSchools(schoolsDoc);

      var blockFeatures = [];
      blocksDoc.blocks.forEach(function (b) {
        var lat = Number(b.hq_lat != null ? b.hq_lat : b.lat);
        var lng = Number(b.hq_lng != null ? b.hq_lng : b.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        var st = schAgg.byBlock[normBlock(b.name)] || { total: 0, badUdise: 0, dup: 0, flagged: 0, cleanPct: 100 };
        blockFeatures.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [lng, lat] },
          properties: {
            name: b.name || "",
            subdivision: b.subdivision || "",
            sdt_code11: b.sdt_code11 || "",
            gp_count: b.gp_count || 0,
            bdo_name: (b.bdo && b.bdo.name) || "",
            bdo_phone: (b.bdo && b.bdo.phone) || "",
            bdo_email: (b.bdo && b.bdo.email) || "",
            schools_total: st.total,
            schools_bad_udise: st.badUdise,
            schools_dup: st.dup,
            schools_clean_pct: st.cleanPct
          }
        });
      });

      var hq = blocksDoc.district_hq;
      var hqFeatures = [];
      if (hq && Number.isFinite(Number(hq.lat)) && Number.isFinite(Number(hq.lng))) {
        hqFeatures.push({
          type: "Feature",
          geometry: { type: "Point", coordinates: [Number(hq.lng), Number(hq.lat)] },
          properties: {
            name: hq.name || "Purulia District HQ",
            dist_lgd: hq.dist_lgd || "321"
          }
        });
      }

      if (!map.getSource("purulia-block-hqs")) {
        map.addSource("purulia-block-hqs", {
          type: "geojson",
          data: { type: "FeatureCollection", features: blockFeatures }
        });
        map.addLayer({
          id: "purulia-block-hqs",
          type: "circle",
          source: "purulia-block-hqs",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 4.5, 11, 7.5],
            "circle-color": [
              "case",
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

      var layerIds = ["purulia-block-hqs", "purulia-block-hq-labels", "purulia-district-hq"];
      makeToggle(map, layerIds);

      function wirePopupLinks(container) {
        container.querySelectorAll("[data-prl-so]").forEach(function (a) {
          a.addEventListener("click", function (ev) {
            ev.preventDefault();
            openInSlideout(a.getAttribute("data-prl-so"), a.getAttribute("data-prl-title") || "Details");
          });
        });
      }

      map.on("click", "purulia-block-hqs", function (e) {
        var f = e.features && e.features[0];
        if (!f) return;
        var p = f.properties || {};
        var bUpper = String(p.name || "").toUpperCase();
        var rtiHref = "rti-letter.html?" + new URLSearchParams({
          dept: p.name + " BDO Office, Purulia",
          place: p.name + " Block, Purulia",
          topic: "School hygiene & public service records"
        }).toString();
        var html =
          '<div style="font-size:12.5px;line-height:1.45;min-width:210px;">' +
          '<strong>' + esc(p.name) + ' Block HQ</strong>' +
          '<div style="opacity:.78;font-size:11px;">' + esc(p.subdivision) + (p.sdt_code11 ? ' · SDT ' + esc(p.sdt_code11) : '') + ' · ' + esc(p.gp_count) + ' GPs</div>' +
          (p.bdo_name ? '<div style="margin-top:4px;">BDO: ' + esc(p.bdo_name) + (p.bdo_phone ? ' (' + esc(p.bdo_phone) + ')' : '') + '</div>' : '') +
          '<div style="margin-top:5px;padding:5px 7px;border-radius:6px;background:rgba(15,23,42,.06);">' +
          '<strong>Schools:</strong> ' + esc(p.schools_total) + ' · ' + esc(p.schools_clean_pct) + '% clean<br>' +
          '<span style="font-size:11px;">Non-11-digit UDISE: ' + esc(p.schools_bad_udise) + ' · Dup rows: ' + esc(p.schools_dup) + '</span>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;">' +
          '<a href="#" data-prl-so="purulia-schools-audit.html?block=' + encodeURIComponent(bUpper) + '" data-prl-title="' + esc(p.name) + ' Schools" style="font-weight:700;text-decoration:underline;">Schools Audit</a>' +
          '<a href="#" data-prl-so="bribe-log.html" data-prl-title="RTPS SLA Timer" style="text-decoration:underline;">RTPS SLA</a>' +
          '<a href="#" data-prl-so="' + esc(rtiHref) + '" data-prl-title="Draft RTI" style="text-decoration:underline;">Draft RTI</a>' +
          '</div></div>';
        var popup = new maplibregl.Popup({ maxWidth: "290px" })
          .setLngLat(f.geometry.coordinates)
          .setHTML(html)
          .addTo(map);
        wirePopupLinks(popup.getElement());
      });

      map.on("click", "purulia-district-hq", function (e) {
        var f = e.features && e.features[0];
        if (!f) return;
        var mt = (mpladsDoc && mpladsDoc.totals) || {};
        var jjm = (utilsDoc && utilsDoc.jjm_district_baseline) || {};
        var facs = (facDoc && Array.isArray(facDoc.facilities)) ? facDoc.facilities : [];
        var dmFac = facs[0];
        var html =
          '<div style="font-size:12.5px;line-height:1.45;min-width:230px;">' +
          '<strong>Purulia District HQ (pc:35)</strong>' +
          '<div style="margin-top:5px;padding:5px 7px;border-radius:6px;background:rgba(29,78,216,.08);">' +
          (mt.total_amount_crore != null ? '<div><strong>MPLADS:</strong> ₹' + esc(mt.total_amount_crore) + ' / ₹' + esc(mt.allocated_limit_crore) + ' Cr (' + esc(mt.recommended_pct_of_limit) + '%)</div>' : '') +
          (mt.cluster_works_ge_2 != null ? '<div style="font-size:11px;">' + esc(mt.cluster_works_ge_2) + '/' + esc(mt.works) + ' works in exact-amount clusters</div>' : '') +
          (jjm.pct != null ? '<div style="font-size:11px;margin-top:2px;"><strong>JJM Tap Water:</strong> ' + esc(jjm.pct) + '% (WB rank ' + esc(jjm.rank_wb) + '/' + esc(jjm.of_wb || 22) + ')</div>' : '') +
          '<div style="font-size:11px;margin-top:2px;"><strong>Schools audited:</strong> ' + esc(schAgg.totalSchools) + ' across 20 blocks</div>' +
          '</div>' +
          (dmFac ? '<div style="margin-top:5px;font-size:11px;">' + esc(dmFac.name) + (dmFac.phone ? ' · ' + esc(dmFac.phone) : '') + '</div>' : '') +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;">' +
          '<a href="#" data-prl-so="purulia.html" data-prl-title="Purulia Hub" style="font-weight:700;text-decoration:underline;">Purulia Hub</a>' +
          '<a href="#" data-prl-so="mp.html?state=west-bengal&seat=35" data-prl-title="MP profile" style="text-decoration:underline;">MP pc:35</a>' +
          '<a href="#" data-prl-so="purulia-schools-audit.html" data-prl-title="Purulia School Audit" style="text-decoration:underline;">Schools</a>' +
          '<a href="#" data-prl-so="health-check.html" data-prl-title="Health & Chemical Safety" style="text-decoration:underline;">Health</a>' +
          '<a href="#" data-prl-so="reforms.html" data-prl-title="Reform Registry" style="text-decoration:underline;">Reforms</a>' +
          '</div></div>';
        var popup = new maplibregl.Popup({ maxWidth: "310px" })
          .setLngLat(f.geometry.coordinates)
          .setHTML(html)
          .addTo(map);
        wirePopupLinks(popup.getElement());
      });

      ["purulia-block-hqs", "purulia-district-hq"].forEach(function (id) {
        map.on("mouseenter", id, function () { map.getCanvas().style.cursor = "pointer"; });
        map.on("mouseleave", id, function () { map.getCanvas().style.cursor = ""; });
      });
    });
  };
})();
