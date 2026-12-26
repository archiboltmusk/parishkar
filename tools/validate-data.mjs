#!/usr/bin/env node
// Build-time validation: checks officer shard index, flipped-name duplicates, and required fields.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const indexPath = path.join(root, 'places', 'in', 'cadre', 'index.json');

if (!fs.existsSync(indexPath)) {
  console.error('MISSING places/in/cadre/index.json — run python3 tools/shard-cadre-officers.py');
  process.exit(1);
}

const idx = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const honorifics = /\b(shri|sri|smt|dr|mr|mrs|ms|prof|adv)\b/gi;
const nameKey = s => String(s || '').toLowerCase().replace(honorifics, '').replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).sort().join(' ');

let errors = 0;
for (const [slug, meta] of Object.entries(idx.states || {})) {
  const shardPath = path.join(root, 'places', 'in', 'cadre', `${slug}.json`);
  if (!fs.existsSync(shardPath)) {
    console.error(`MISSING shard: ${shardPath}`);
    errors++;
    continue;
  }
  const shard = JSON.parse(fs.readFileSync(shardPath, 'utf8'));
  const seen = new Set();
  for (const o of shard.officers || []) {
    if (!o.name || !o.state) {
      console.error(`INVALID officer in ${slug}: missing name/state`);
      errors++;
    }
    const k = `${String(o.service || '').toUpperCase()}:${nameKey(o.name)}`;
    if (seen.has(k)) {
      console.error(`DUPLICATE officer in ${slug}: ${o.name}`);
      errors++;
    }
    seen.add(k);
  }
  if (shard.officers.length !== meta.count) {
    console.error(`COUNT MISMATCH in ${slug}: index=${meta.count}, actual=${shard.officers.length}`);
    errors++;
  }
}

if (errors > 0) {
  console.error(`VALIDATION FAILED with ${errors} error(s).`);
  process.exit(1);
}
console.log(`DATA_VALIDATION_OK: ${Object.keys(idx.states).length} state shards, ${idx.dedupedTotal} unique officers, ${idx.duplicatesRemoved} duplicates stripped at shard time.`);
