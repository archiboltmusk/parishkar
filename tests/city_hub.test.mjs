// Dynamic All-India city hub tests (city.html?id=<town_id>).
//   node tests/city_hub.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'city.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'city-hub.js'), 'utf8');
const towns = JSON.parse(fs.readFileSync(path.join(root, 'places/in/towns.json'), 'utf8')).towns;

assert.ok(html.includes('city-hub.js') && html.includes('city-hub.css'), 'city.html must load city-hub.js and city-hub.css');
assert.ok(html.includes('id="ch-map"') && html.includes('id="ch-city-search"') && html.includes('id="ch-reps"'), 'city.html missing map, search, or reps container');

const townState = JSON.parse(fs.readFileSync(path.join(root, 'places/in/town_state.json'), 'utf8'));
assert.equal(townState['800100'], 'himachal-pradesh', 'Manali (800100) must map to himachal-pradesh');
assert.ok(Object.keys(townState).length >= 3280, 'town_state.json should cover >3280 towns');

const matches = [...js.matchAll(/id:\s*'(\d+)'/g)].map((m) => m[1]);
assert.ok(matches.length >= 10, 'city-hub.js should define quick metro pills');
for (const id of matches) {
  assert.ok(towns[id], `Quick metro ID ${id} missing from places/in/towns.json`);
  assert.ok(townState[id], `Quick metro ID ${id} missing from places/in/town_state.json`);
  assert.ok(fs.existsSync(path.join(root, `places/in/wards/${id}.geojson`)), `Ward GeoJSON missing for ${id}`);
}

console.log(`city-hub tests passed (${matches.length} quick metros + ${Object.keys(townState).length} town-state entries verified)`);
