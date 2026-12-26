/* Optional PMTiles protocol loader for places/parishkar-boundaries.pmtiles (1.5 MB vector archive
 * replacing 3.8 MB across 7 separate GeoJSON fetches). Fails gracefully back to GeoJSON if the
 * pmtiles runtime global (window.pmtiles) is not present or fails to initialize.
 */
(function () {
  'use strict';

  var ARCHIVE_PATH = 'places/parishkar-boundaries.pmtiles';
  var LAYERS = [
    'in_states',
    'wb_districts',
    'wb_parliament',
    'wb_assembly',
    'wb_blocks',
    'wb_towns',
    'kolkata_wards'
  ];
  var readyPromise = null;

  function loadLocalScript(src) {
    return new Promise(function (resolve, reject) {
      if (window.pmtiles) return resolve(window.pmtiles);
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(window.pmtiles || null); };
      s.onerror = function () { reject(new Error('pmtiles runtime unavailable')); };
      document.head.appendChild(s);
    });
  }

  function ensureProtocol() {
    if (readyPromise) return readyPromise;
    readyPromise = (async function () {
      if (!window.maplibregl || typeof window.maplibregl.addProtocol !== 'function') return null;
      var pm = window.pmtiles || null;
      if (!pm && window.PARISHKAR_PMTILES_SCRIPT) {
        pm = await loadLocalScript(window.PARISHKAR_PMTILES_SCRIPT).catch(function () { return null; });
      }
      if (!pm || !pm.Protocol) return null;
      var protocol = new pm.Protocol();
      window.maplibregl.addProtocol('pmtiles', protocol.tile);
      var absUrl = new URL(ARCHIVE_PATH, location.href).href;
      return {
        url: 'pmtiles://' + absUrl,
        sourceUrl: absUrl,
        layers: LAYERS.slice()
      };
    })();
    return readyPromise;
  }

  window.ParishkarPMTiles = {
    ARCHIVE_PATH: ARCHIVE_PATH,
    LAYERS: LAYERS,
    ensure: ensureProtocol
  };
})();
