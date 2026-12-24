// All-India city hub manifest & density-gated leaderboard tests.
//   node tests/places_index.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const idx = JSON.parse(fs.readFileSync(path.join(root, 'places', 'index.json'), 'utf8'));
const kasaJs = fs.readFileSync(path.join(root, 'kasa.js'), 'utf8');

assert.equal(idx.schema, 'parishkar-places-index/v1');
assert.ok(idx.leaderboardGate.minReports >= 5);
assert.ok(idx.leaderboardGate.minWards >= 2);
assert.ok(Array.isArray(idx.hubs) && idx.hubs.length >= 3);

const slugs = new Set();
for (const h of idx.hubs) {
  assert.ok(h.slug && !slugs.has(h.slug), `Duplicate or missing slug: ${h.slug}`);
  slugs.add(h.slug);
  assert.ok(h.bbox.min_lat < h.bbox.max_lat, `Invalid lat bbox for ${h.slug}`);
  assert.ok(h.bbox.min_lng < h.bbox.max_lng, `Invalid lng bbox for ${h.slug}`);
  for (const rel of Object.values(h.packFiles || {})) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing pack file for ${h.slug}: ${rel}`);
  }
}

assert.ok(kasaJs.includes('const LB_MIN_REPORTS = 10;'), 'Missing LB_MIN_REPORTS gate in kasa.js');
assert.ok(kasaJs.includes('const LB_MIN_WARDS = 3;'), 'Missing LB_MIN_WARDS gate in kasa.js');
assert.ok(kasaJs.includes('to unlock'), 'Missing unlock progress copy in non-home leaderboard card');

console.log('places-index tests passed');
