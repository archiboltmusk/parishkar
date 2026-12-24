import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const hc = fs.readFileSync(path.join(root, 'health-check.html'), 'utf8');
const dg = fs.readFileSync(path.join(root, 'degree-guide.html'), 'utf8');
const rlj = fs.readFileSync(path.join(root, 'rti-letter.js'), 'utf8');
const schema = JSON.parse(fs.readFileSync(path.join(root, 'accountability-schema.json'), 'utf8'));

// 1. Schema verification_routes match health-check.html route IDs
const healthSector = schema.sectors.find((s) => s.id === 'healthcare');
assert.ok(healthSector, 'healthcare sector missing from accountability-schema.json');
const routes = healthSector.responsible.verification_routes;
assert.ok(Array.isArray(routes) && routes.length === 4, 'expected 4 verification_routes');
for (const vr of routes) {
  assert.ok(hc.includes(`${vr.id}:`), `health-check.html missing fallback route ${vr.id}`);
}
assert.ok(hc.includes("fetch('accountability-schema.json')"), 'health-check.html must load accountability-schema.json');

// 2. EN/BN/HI accusatory lint covers all free-text fields
assert.ok(hc.includes('ACCUSATORY_EN'), 'missing ACCUSATORY_EN lint');
assert.ok(hc.includes('ACCUSATORY_INDIC'), 'missing ACCUSATORY_INDIC lint');
assert.ok(hc.includes('ভুয়া ডাক্তার'), 'missing Bengali accusatory lint term');
assert.ok(hc.includes('झोलाछाप'), 'missing Hindi accusatory lint term');
assert.ok(hc.includes('allFieldLintHits'), 'missing multi-field accusatory lint');

// 3. EXIF photo scrubber hardening (size cap, error handlers, remove control)
assert.ok(hc.includes('MAX_PHOTO_BYTES'), 'missing photo size limit');
assert.ok(hc.includes('r.onerror'), 'missing FileReader onerror handler');
assert.ok(hc.includes('img.onerror'), 'missing Image onerror handler');
assert.ok(hc.includes('hcRemovePhoto'), 'missing remove photo control');

// 4. Queue safety (per-item delete, clear-all confirm, aggregate-only export)
assert.ok(hc.includes('data-qdel'), 'missing per-item queue delete');
assert.ok(hc.includes('clearArmed'), 'missing two-click clear-all guard');
assert.ok(hc.includes('parishkar_health_aggregates_v1'), 'missing aggregate JSON schema tag');
assert.ok(
  !hc.match(/buildAggregates[\s\S]*?\bclinic\s*:/),
  'buildAggregates must never include clinic name'
);
assert.ok(
  !hc.match(/buildAggregates[\s\S]*?\bregNo\s*:/),
  'buildAggregates must never include regNo'
);

// 5. RTI handoff switches rti-letter.js to healthcare verification template
assert.ok(hc.includes('parishkar_rti_handoff_v1'), 'health-check.html missing RTI handoff key');
assert.ok(rlj.includes('activeHealthCtx'), 'rti-letter.js missing health verification RTI mode');
assert.ok(
  rlj.includes('statutory verification of healthcare establishment / practitioner credentials'),
  'rti-letter.js missing healthcare verification RTI subject'
);

// 6. Calendar .ics reminder & degree-guide pack carryover
assert.ok(hc.includes('hcRtiIcs'), 'health-check.html missing .ics RTI reminder');
assert.ok(dg.includes('pk_active_pack_v1'), 'degree-guide.html missing pack carryover');

// 7. All target="_blank" links include rel="noopener"
for (const [name, src] of [['health-check.html', hc], ['degree-guide.html', dg]]) {
  const blankTags = src.match(/<a[^>]*target="_blank"[^>]*>/g) || [];
  for (const tag of blankTags) {
    assert.ok(/rel="[^"]*noopener[^"]*"/.test(tag), `${name} target="_blank" missing noopener: ${tag}`);
  }
}

console.log('health-check tests passed');
