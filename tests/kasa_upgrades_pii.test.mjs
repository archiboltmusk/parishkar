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

console.log('kasa-upgrades PII, tier & redact tests passed');
