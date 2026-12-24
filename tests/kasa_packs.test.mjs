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
for (const slug of ['purulia', 'bengaluru', 'kolkata']) {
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

// Pack link propagator
const { decoratePackLink } = ctx.KasaPacks;
assert.equal(decoratePackLink('ward.html', 'purulia'), 'ward.html');
assert.equal(decoratePackLink('ward.html', 'bengaluru'), 'ward.html?pack=bengaluru');
assert.equal(decoratePackLink('ward.html#top', 'bengaluru'), 'ward.html?pack=bengaluru#top');
assert.equal(decoratePackLink('kasa.html?view=list', 'bengaluru'), 'kasa.html?view=list&pack=bengaluru');
assert.equal(decoratePackLink('kasa.html?pack=other', 'bengaluru'), 'kasa.html?pack=other');
assert.equal(decoratePackLink('https://example.com/a.html', 'bengaluru'), 'https://example.com/a.html');
assert.equal(decoratePackLink('tel:+9112345', 'bengaluru'), 'tel:+9112345');
assert.equal(decoratePackLink('#section', 'bengaluru'), '#section');

// Optional pack page data URL + graceful 404 fallback
const { resolvePackPageDataUrl, loadPackPageData } = ctx.KasaPacks;
assert.equal(resolvePackPageDataUrl('bengaluru', 'offices'), 'packs/bengaluru/offices.json');
assert.equal(resolvePackPageDataUrl('../evil', 'offices'), null);
assert.equal(resolvePackPageDataUrl('bengaluru', 'bad/key'), null);

ctx.fetch = async () => ({ ok: false, status: 404 });
const missing = await loadPackPageData('bengaluru', 'offices');
assert.equal(missing, null);

ctx.fetch = async () => ({ ok: true, json: async () => ({ items: [] }) });
const found = await loadPackPageData('bengaluru', 'offices');
assert.deepEqual(found, { items: [] });

// Share view URL preservation (?pack= + ?at=)
const { buildShareViewUrl } = ctx.KasaPacks;
assert.equal(buildShareViewUrl('kasa.html', 'bengaluru', 12.9947, 77.6577, 11.4), 'kasa.html?pack=bengaluru&at=12.9947,77.6577,11');
assert.equal(buildShareViewUrl('kasa.html', 'purulia', 23.3321, 86.3655, 13), 'kasa.html?at=23.3321,86.3655,13');
assert.equal(buildShareViewUrl('kasa.html#map', 'bengaluru', NaN, NaN, NaN), 'kasa.html?pack=bengaluru#map');

// Validate packs/index.json
const idx = JSON.parse(fs.readFileSync(new URL('../packs/index.json', import.meta.url), 'utf8'));
assert.ok(Array.isArray(idx.packs) && idx.packs.length >= 3);
for (const entry of idx.packs) {
  assert.ok(fs.existsSync(new URL(`../${entry.file}`, import.meta.url)), `Missing pack file ${entry.file}`);
}

console.log('kasa-packs tests passed');
