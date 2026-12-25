import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const js = fs.readFileSync(path.join(ROOT, 'demands-live.js'), 'utf8');

// Shared Supabase backend wiring checks
assert.ok(js.includes('/rest/v1/citizen_demands'), 'demands-live.js must query citizen_demands');
assert.ok(js.includes('/rest/v1/rpc/support_citizen_demand'), 'demands-live.js must call support_citizen_demand RPC');
assert.ok(!/\bdocument\.write\s*\(/.test(js), 'demands-live.js must not use document.write');
assert.ok(js.includes('dl-quorum'), 'demands-live.js must render quorum progress bar');
assert.ok(js.includes('data-print-demand'), 'demands-live.js must render Print Sheet button');
assert.ok(js.includes('wa.me/?text='), 'demands-live.js must include WhatsApp share link');
assert.ok(js.includes('dl-voice-btn'), 'demands-live.js must wire optional voice input');

// Guard against reversed --ink white text token across civic stylesheets
for (const cssFile of ['demands-live.css', 'city-hub.css', 'civic-stack.css']) {
  const css = fs.readFileSync(path.join(ROOT, cssFile), 'utf8');
  assert.ok(!/color\s*:\s*var\(\s*--ink\b/.test(css), `${cssFile} must not use var(--ink) as a text color`);
}

console.log('demands-live tests passed');
