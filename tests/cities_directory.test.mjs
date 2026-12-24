// All-India City Hubs directory tests.
//   node tests/cities_directory.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'cities.html'), 'utf8');
const js = fs.readFileSync(path.join(root, 'cities.js'), 'utf8');
const dist = fs.readFileSync(path.join(root, 'districts.html'), 'utf8');

assert.ok(html.includes('id="ct-hub-grid"'), 'Missing #ct-hub-grid in cities.html');
assert.ok(html.includes('city-hub-utils.js'), 'cities.html should load city-hub-utils.js');
assert.ok(js.includes('places/index.json'), 'cities.js should load places/index.json');
assert.ok(dist.includes('href="cities.html"') && dist.includes('href="kolkata.html"'), 'districts.html should link to cities.html and kolkata.html');

console.log('cities-directory tests passed');
