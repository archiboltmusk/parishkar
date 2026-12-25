// Regression guard: shared DATA & STATS sub-nav must not hardcode a single non-home city.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const src = fs.readFileSync(new URL('../site-shell.js', import.meta.url), 'utf8');
const m = src.match(/stats:\s*\{[\s\S]*?tabs:\s*\[([\s\S]*?)\]/);
assert.ok(m, 'stats.tabs not found in site-shell.js');
const tabsBlock = m[1];
assert.ok(!tabsBlock.includes('bengaluru.html'), 'stats.tabs must not hardcode bengaluru.html');
assert.ok(!tabsBlock.includes('kolkata.html'), 'stats.tabs must not hardcode kolkata.html');
assert.ok(tabsBlock.includes('cities.html'), 'stats.tabs should link cities.html');
console.log('site-shell-nav regression guard passed');
