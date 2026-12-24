// Reusable city-hub-utils.js unit tests.
//   node tests/city_hub_utils.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const code = fs.readFileSync(path.join(root, 'city-hub-utils.js'), 'utf8');
const ctx = { window: {}, URLSearchParams };
ctx.globalThis = ctx;
vm.runInNewContext(code, ctx);
const H = ctx.window.ParishkarHub;

assert.ok(H, 'ParishkarHub should attach to window');
assert.equal(H.esc(`<a href="x">&'</a>`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
assert.equal(H.cleanTel('+91 33 2286-1212'), '+913322861212');
assert.equal(H.csvCell('=SUM(A1:A2)'), `"'=SUM(A1:A2)"`);
assert.equal(H.pointInGeom([1, 1], { type: 'Polygon', coordinates: [[[0,0],[2,0],[2,2],[0,2],[0,0]]] }), true);
assert.equal(H.pointInGeom([5, 5], { type: 'Polygon', coordinates: [[[0,0],[2,0],[2,2],[0,2],[0,0]]] }), false);
assert.ok(H.buildRtiUrl({ state: 'West Bengal', district: 'Kolkata', place: 'Ward 1' }).startsWith('rti-letter.html?'));

console.log('city-hub-utils tests passed');
