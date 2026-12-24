// Tests for kasa-packs.js and packs/*.json configs.
//   node tests/kasa_packs.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../kasa-packs.js', import.meta.url), 'utf8');
const ctx = { console, globalThis: null, window: {} };
ctx.globalThis = ctx;
vm.runInNewContext(src, ctx);

const { resolvePackSlug, routeCategory, activeSeasonalAnchor } = ctx.KasaPacks;

// Slug resolution
assert.equal(resolvePackSlug(''), 'purulia');
assert.equal(resolvePackSlug('?pack=bengaluru'), 'bengaluru');
assert.equal(resolvePackSlug('?foo=1&pack=my_town'), 'my-town');
assert.equal(resolvePackSlug('?pack=../../etc'), 'purulia');

// Validate both shipped packs
for (const slug of ['purulia', 'bengaluru']) {
  const pack = JSON.parse(fs.readFileSync(new URL(`../packs/${slug}.json`, import.meta.url), 'utf8'));
  assert.equal(pack.slug, slug);
  assert.ok(Array.isArray(pack.center) && pack.center.length === 2);
  assert.ok(Array.isArray(pack.languages) && pack.languages.length >= 1);
  assert.ok(fs.existsSync(new URL(`../${pack.mla_file}`, import.meta.url)), `Missing mla_file for ${slug}`);

  const drain = routeCategory(pack, 'drain');
  assert.equal(drain.jurisdiction_status, 'assigned');
  assert.ok(drain.primary_body && drain.escalation_body && drain.sla_days > 0);

  const unknown = routeCategory(pack, 'unknown-cat');
  assert.equal(unknown.jurisdiction_status, 'unassigned');
}

const purulia = JSON.parse(fs.readFileSync(new URL('../packs/purulia.json', import.meta.url), 'utf8'));
assert.equal(activeSeasonalAnchor(purulia, 7).id, 'monsoon-drainage');
assert.equal(activeSeasonalAnchor(purulia, 10).id, 'puja-sanitation');
assert.equal(activeSeasonalAnchor(purulia, 2), null);

console.log('kasa-packs tests passed');
