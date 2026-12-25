// Dedicated Kolkata Civic Hub regression checks.
//   node tests/kolkata_hub.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'kolkata.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'kolkata.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'kolkata.js'), 'utf8');
const kasaJs = fs.readFileSync(path.join(root, 'kasa.js'), 'utf8');

for (const id of ['kl-map', 'kl-helplines', 'kl-exec-grid', 'kl-borough-body', 'kl-pcs-grid', 'kl-acs-body', 'kl-ward-grid', 'kl-party-bar']) {
  assert.ok(html.includes(`id="${id}"`), `Missing #${id} in kolkata.html`);
}
assert.ok(css.includes('.kl-map-grid') && css.includes('.kl-ward-grid'), 'Missing core layout rules in kolkata.css');

for (const rel of [
  'places/kolkata_councillors.json',
  'places/kolkata_wards.geojson',
  'places/wb_ulb_executives.json',
  'places/wb_leaders.json',
  'places/wb_district_facts.json'
]) {
  assert.ok(js.includes(rel), `kolkata.js should load ${rel}`);
  assert.ok(fs.existsSync(path.join(root, rel)), `Missing dataset ${rel}`);
}

assert.ok(!html.includes('Kartick Chandra Manna'), 'kolkata.html should load councillor names dynamically, not hardcode them');
assert.ok(kasaJs.includes('href="kolkata.html"'), 'kasa.js Places drawer should link to kolkata.html');


// Upgraded features: EN/BN toggle, Agency Splitter, Coverage Matrix, AC/PC spatial mapping, pre-filled RTI handoff
for (const id of ['kl-gate-strip', 'kl-agency-tabs', 'kl-agency-grid', 'sec-coverage']) {
  assert.ok(html.includes(`id="${id}"`), `Missing #${id} in kolkata.html`);
}
assert.ok(js.includes('places/wb_assembly.geojson'), 'kolkata.js should load wb_assembly.geojson for Ward->AC mapping');
assert.ok(js.includes('function buildRtiUrl('), 'kolkata.js should pre-fill RTI handoff URLs');
assert.ok(js.includes('function renderAgencies('), 'kolkata.js should power the Agency Jurisdiction Splitter');
assert.ok(js.includes('function applyLang('), 'kolkata.js should support EN/BN toggle');


assert.ok(html.includes('id="kl-emerg"'), 'Missing emergency quick-dial strip in kolkata.html');
assert.ok(js.includes('function applyHashWard('), 'Missing #ward=N deep-link handler in kolkata.js');
assert.ok(js.includes('function copyWardLink('), 'Missing shareable ward link copy helper in kolkata.js');
assert.ok(js.includes("(br?.office || '').toLowerCase().includes(q)"), 'Search should match Borough office address & PIN');


assert.ok(html.includes('id="kl-export-csv"'), 'Missing Export CSV button in kolkata.html');
assert.ok(html.includes('id="kl-ac-chips"'), 'Missing AC filter chips container in kolkata.html');
assert.ok(js.includes('function exportWardsCsv('), 'Missing CSV export helper in kolkata.js');
assert.ok(js.includes('function renderAcChips('), 'Missing AC filter chip renderer in kolkata.js');
assert.ok(css.includes('@media print'), 'Missing print stylesheet in kolkata.css');


assert.ok(html.includes('id="kl-near-me"'), 'Missing Near me GPS button in kolkata.html');
assert.ok(html.includes('id="kl-my-ward"'), 'Missing My Saved Ward banner in kolkata.html');
assert.ok(js.includes('function findMyWard('), 'Missing GPS findMyWard helper in kolkata.js');
assert.ok(js.includes('function copyWhatsAppSummary('), 'Missing WhatsApp summary helper in kolkata.js');
assert.ok(css.includes('html[data-theme="dark"] #kl-map'), 'Missing dark-mode basemap filter in kolkata.css');
assert.ok(kasaJs.includes('cityHubHref(curSlug)') && kasaJs.includes("kolkata: 'kolkata.html'"), 'kasa.js non-home leaderboard should link to kolkata.html via cityHubHref');


assert.ok(html.includes('id="sec-br-compare"'), 'Missing Borough comparison table in kolkata.html');
assert.ok(html.includes('id="kl-appeal-modal"'), 'Missing RTI 30-day First Appeal modal in kolkata.html');
assert.ok(js.includes('function renderBoroughCompare('), 'Missing renderBoroughCompare in kolkata.js');
assert.ok(js.includes('function openAppealModal('), 'Missing openAppealModal in kolkata.js');
assert.ok(js.includes('AGENCIES_BN'), 'Missing Bengali agency translations in kolkata.js');


assert.ok(html.includes('id="kl-aq-strip"'), 'Missing live AQ strip in kolkata.html');
assert.ok(html.includes('city-hub-utils.js'), 'kolkata.html should load city-hub-utils.js');
assert.ok(js.includes('places/air/openaq.json'), 'kolkata.js should load places/air/openaq.json');
assert.ok(js.includes('function renderAirQuality('), 'kolkata.js missing renderAirQuality');

console.log('kolkata-hub tests passed');
