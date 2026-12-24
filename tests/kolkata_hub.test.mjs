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

console.log('kolkata-hub tests passed');
