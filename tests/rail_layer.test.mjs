import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');

test('places/rail shards contain valid national stations and scheduled trains (not live GPS)', () => {
  const st = JSON.parse(fs.readFileSync(path.join(ROOT, 'places/rail/stations.json'), 'utf8'));
  const tr = JSON.parse(fs.readFileSync(path.join(ROOT, 'places/rail/trains.json'), 'utf8'));

  assert.ok(st.stations.length >= 8000, `expected >=8000 stations, got ${st.stations.length}`);
  assert.equal(tr.meta.live_gps, false);
  assert.ok(tr.trains.length >= 250, `expected >=250 trains, got ${tr.trains.length}`);

  const prr = st.stations.find((s) => s[0] === 'PRR');
  const hwh = st.stations.find((s) => s[0] === 'HWH');
  assert.ok(prr && hwh, 'PRR and HWH stations must exist');

  for (const s of st.stations) {
    assert.ok(s[2] >= 67 && s[2] <= 98, `lng out of India bbox: ${s[0]} ${s[2]}`);
    assert.ok(s[3] >= 6 && s[3] <= 38, `lat out of India bbox: ${s[0]} ${s[3]}`);
  }

  const prrCorridor = tr.trains.filter((t) => t.c === 'purulia');
  assert.ok(prrCorridor.length >= 50, `expected >=50 Purulia corridor trains, got ${prrCorridor.length}`);
});

test('map-layers.js and kasa.html expose the scheduled rail layer safely', () => {
  const ml = fs.readFileSync(path.join(ROOT, 'map-layers.js'), 'utf8');
  const html = fs.readFileSync(path.join(ROOT, 'kasa.html'), 'utf8');

  assert.ok(ml.includes("paintRail"), 'map-layers.js should define paintRail');
  assert.ok(ml.includes("not live GPS"), 'map-layers.js should explicitly label scheduled positions as not live GPS');
  assert.ok(ml.includes("https://enquiry.indianrail.gov.in/"), 'map-layers.js should link to NTES for live status');
  assert.ok(ml.includes("https://tiles.openrailwaymap.org/standard/"), 'map-layers.js should support OpenRailwayMap track tiles');
  assert.ok(ml.includes("runRailSearch"), 'map-layers.js should include train/station search');
  assert.ok(ml.includes("rail-trains-halo"), 'map-layers.js should render halo ring around trains');
  assert.ok(ml.includes("rail-train-labels"), 'map-layers.js should render train number labels');
  assert.ok(ml.includes("rail-track-trail"), 'map-layers.js should render tracked train route trail');
  assert.ok(ml.includes("parseCoordQuery"), 'map-layers.js should parse decimal coordinates and geo: URIs');
  assert.ok(ml.includes("nearbyStationsHtml"), 'map-layers.js should compute nearby stations');
  assert.ok(ml.includes("buildShareUrl"), 'map-layers.js should serialize shareable URL state');
  assert.ok(ml.includes("ensureTownsIndex"), 'map-layers.js should search bundled Indian towns');
  assert.ok(ml.includes("rail-train-arrows"), 'map-layers.js should render heading-rotated train arrows');
  assert.ok(ml.includes("bearingDeg"), 'map-layers.js should compute track bearing');
  assert.ok(ml.includes("parseScopedSearch"), 'map-layers.js should support layer-scoped search');
  assert.ok(ml.includes("LAYER_MANIFEST"), 'map-layers.js should define unified layer manifest');
  assert.ok(ml.includes("k-layer-inspect"), 'map-layers.js should mount viewport Inspect bar');
  assert.ok(ml.includes("data-cam-tilt"), 'map-layers.js should provide 2D/35° tilt toggle');
  assert.ok(ml.includes("countInBounds"), 'map-layers.js should count features inside map bounds');
  assert.ok(html.includes('<option value="rail">'), 'kasa.html should expose rail option in #k-layer-select');
  assert.ok(html.includes('id="k-rail-btn"'), 'kasa.html should expose top-bar Trains button');
  assert.ok(/map-layers\.js\?v=\d+/.test(html), 'kasa.html should cache-bust map-layers.js');
});
