// Tests for KasaSafety (PII scrubbing + credibility tier classification) in kasa-upgrades.js.
//   node tests/kasa_upgrades_pii.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../kasa-upgrades.js', import.meta.url), 'utf8');
const ctx = {
  console,
  setTimeout,
  clearTimeout,
  globalThis: null,
  window: {},
};
ctx.globalThis = ctx;
vm.runInNewContext(src, ctx);

const { scrubPII, classifyTier, normalizeRedactBox } = ctx.KasaSafety;
assert.equal(typeof scrubPII, 'function');
assert.equal(typeof classifyTier, 'function');
assert.equal(typeof normalizeRedactBox, 'function');

// Indian mobile numbers (with and without +91)
let res = scrubPII('Call inspector on +91 9876543210 or 9123456789 immediately');
assert.ok(!res.text.includes('9876543210'));
assert.ok(!res.text.includes('9123456789'));
assert.equal(res.redacted.phones, 2);

// Aadhaar-like 12-digit ID
res = scrubPII('My ID 1234 5678 9012 was demanded');
assert.ok(!res.text.includes('1234 5678 9012'));
assert.equal(res.redacted.ids, 1);

// Email address
res = scrubPII('Send copy to officer.name@example.gov.in please');
assert.ok(!res.text.includes('officer.name@example.gov.in'));
assert.equal(res.redacted.emails, 1);

// Indian vehicle registration plate
res = scrubPII('Vehicle WB 55 AB 1234 and KA-01-MJ-4321 parked near gate');
assert.ok(!res.text.includes('WB 55 AB 1234'));
assert.ok(!res.text.includes('KA-01-MJ-4321'));
assert.equal(res.redacted.plates, 2);

// Clean text is untouched
res = scrubPII('Broken drain near Main Road Ward 4 for 12 days.');
assert.equal(res.text, 'Broken drain near Main Road Ward 4 for 12 days.');
assert.equal(res.redacted.total, 0);

// Tier classification
assert.equal(classifyTier({ hasLiveExif: false, distinctDevices: 1 }).tier, 'unverified');
assert.equal(classifyTier({ hasLiveExif: true, distinctDevices: 1 }).tier, 'corroborated');
assert.equal(classifyTier({ hasLiveExif: false, distinctDevices: 2 }).tier, 'corroborated');
assert.equal(classifyTier({ hasLiveExif: true, jurisdictionStatus: 'disputed' }).tier, 'disputed');
assert.equal(classifyTier({ hasLiveExif: true, disputed: true }).tier, 'disputed');

// Canvas redaction box clamping & reverse-drag normalization
assert.deepEqual({ ...normalizeRedactBox(120, 90, 40, 20, 500, 400) }, { x: 40, y: 20, w: 80, h: 70 });
assert.deepEqual({ ...normalizeRedactBox(-15, -10, 620, 510, 500, 400) }, { x: 0, y: 0, w: 500, h: 400 });

// Duplicate-radius clustering (haversineMeters + findNearbyDuplicates)
const { haversineMeters, findNearbyDuplicates, checkResolutionProof } = ctx.KasaSafety;
assert.ok(haversineMeters(23.3320, 86.3654, 23.3320, 86.3654) < 0.01);
const near = findNearbyDuplicates(
  { id: 'new', lat: 23.3320, lng: 86.3654, category: 'garbage' },
  [
    { id: 'r1', lat: 23.3323, lng: 86.3654, category: 'garbage', status: 'open' }, // ~33 m
    { id: 'r2', lat: 23.3321, lng: 86.3654, category: 'drain', status: 'open' },   // different category
    { id: 'r3', lat: 23.3321, lng: 86.3654, category: 'garbage', status: 'resolved' }, // already fixed
    { id: 'r4', lat: 23.3350, lng: 86.3654, category: 'garbage', status: 'open' }  // >300 m away
  ],
  75
);
assert.equal(near.length, 1);
assert.equal(near[0].id, 'r1');
assert.ok(near[0].distanceM >= 25 && near[0].distanceM <= 45);

// Resolution photo diff checks
assert.equal(checkResolutionProof({ status: 'open', hasBeforePhoto: true, hasAfterPhoto: false }).flag, 'open');
assert.equal(checkResolutionProof({ status: 'resolved', hasBeforePhoto: true, hasAfterPhoto: false }).flag, 'no_after_photo');
assert.equal(checkResolutionProof({ status: 'resolved', hasBeforePhoto: true, hasAfterPhoto: true, verifiedCount: 0 }).flag, 'awaiting_confirm');
assert.equal(checkResolutionProof({ status: 'resolved', hasBeforePhoto: true, hasAfterPhoto: true, verifiedCount: 2 }).flag, 'diff_verified');

// Ward scorecard stat parser
const { parseWardStatsText } = ctx.KasaSafety;
assert.deepEqual(
  { ...parseWardStatsText('14 reported 9 open 5 fixed 2 fake') },
  { reported: 14, open: 9, fixed: 5, fake: 2 }
);
assert.deepEqual(
  { ...parseWardStatsText('3 reported 3 unresolved 0 resolved') },
  { reported: 3, open: 3, fixed: 0, fake: 0 }
);

// Low-light photo brightness assessment
const { assessPhotoBrightness, assessGpsAccuracy } = ctx.KasaSafety;
assert.equal(assessPhotoBrightness(15).level, 'very_dark');
assert.equal(assessPhotoBrightness(15).isDark, true);
assert.equal(assessPhotoBrightness(50).level, 'dark');
assert.equal(assessPhotoBrightness(50).isDark, true);
assert.equal(assessPhotoBrightness(120).isDark, false);
assert.equal(assessPhotoBrightness(NaN).level, 'unknown');

// GPS accuracy lock assessment
assert.equal(assessGpsAccuracy(0).status, 'searching');
assert.equal(assessGpsAccuracy(18).locked, true);
assert.equal(assessGpsAccuracy(18).status, 'locked');
assert.equal(assessGpsAccuracy(42).status, 'settling');
assert.equal(assessGpsAccuracy(95).status, 'weak');

// Viewport pack detection
const { detectViewportPack } = ctx.KasaSafety;
assert.equal(detectViewportPack(12.9947, 77.6577, 'purulia').slug, 'bengaluru');
assert.equal(detectViewportPack(12.9947, 77.6577, 'bengaluru'), null);
assert.equal(detectViewportPack(23.332, 86.364, 'purulia'), null);

console.log('kasa-upgrades PII, tier, redact, cluster, proof, ward card, brightness & GPS tests passed');
