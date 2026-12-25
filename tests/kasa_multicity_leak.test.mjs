// Multi-city cross-leak regression guard for Parishkar.
//   node tests/kasa_multicity_leak.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';

const kasaJs = fs.readFileSync(new URL('../kasa.js', import.meta.url), 'utf8');
const analyticsJs = fs.readFileSync(new URL('../analytics.js', import.meta.url), 'utf8');
const siteShellJs = fs.readFileSync(new URL('../site-shell.js', import.meta.url), 'utf8');

// 1. Place ward layers must bind hover highlight + tooltip + ward numbers <= zoom 12
assert.ok(kasaJs.includes("place-' + slug + '-hover"), 'Missing place ward hover fill layer');
assert.ok(kasaJs.includes("place-' + slug + '-hover-line"), 'Missing place ward hover line layer');
assert.ok(kasaJs.includes("mainMap.on('mousemove', 'place-' + slug + '-fill'"), 'Missing place ward mousemove handler');
assert.ok(kasaJs.includes("minzoom: 11.2"), 'Place ward label minzoom should be <= 12');

// 2. Stat pill must not fall back to global Purulia totals on non-Purulia cities
assert.ok(kasaJs.includes('const showAll = isHomeCity && all.length === 0 && allMap.length > 0;'), 'updateStats fallback must be gated on isHomeCity');

// 3. Volunteer Communities & Ward Leaderboard drawers must gate on active city
assert.ok(kasaJs.includes('No communities registered in ${esc(curName)} yet'), 'renderCommunities missing non-Purulia empty state');
assert.ok(kasaJs.includes('Ward leaderboard not populated for ${esc(curName)} yet'), 'renderLeaderboard missing non-Purulia empty state');

// 4. syncRailPlace must sync document.title to the active non-Purulia city
assert.ok(kasaJs.includes("document.title = pObj.name + ' — Parishkar';"), 'syncRailPlace missing document.title sync');

// 5. analytics.js must gate Latest civic activity on active city
assert.ok(analyticsJs.includes('No recent events recorded in ${esc(_actCityName)} yet.'), 'analytics.js activity feed missing city gate');

// 6. site-shell.js must hide home-only campaign links on non-Purulia packs
assert.ok(siteShellJs.includes('[a-z]+-digest|jago|events'), 'site-shell.js missing home-only nav link filter');


// 7. Slide-out drawer must re-sync on KasaPlaces brand change and map center on open
assert.ok(kasaJs.includes("if (what !== 'brand' || !activeMode || drawer.hidden) return;"), 'Slide-out drawer must listen for KasaPlaces brand updates');
assert.ok(kasaJs.includes('KasaPlaces.onView(c.lat, c.lng, mainMap.getZoom());'), 'openSide must sync KasaPlaces.onView from current map view');


// 8. renderList and renderPillTray must scope strictly to active city & format tooltip separator
assert.ok(kasaJs.includes('filtered().filter(inScope).filter(onMap)'), 'renderList must filter by inScope');
assert.ok(kasaJs.includes('wardStats(isPurulia ? undefined : cur)'), 'renderPillTray must pass active city slug to wardStats');
assert.ok(kasaJs.includes('<span class="k-wc-sep" aria-hidden="true"> · </span>'), 'ward tooltip must separate unresolved and reported counts');

console.log('kasa-multicity leak guard passed');
