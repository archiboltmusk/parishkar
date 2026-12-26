#!/usr/bin/env node
/**
 * Validates data/reforms-registry.json against accountability-schema.json:
 * - Confirms 100% coverage of all sectors in accountability-schema.json
 * - Checks required keys, kebab-case unique IDs, allowed enums, ISO dates, and https:// URLs
 * - Confirms any linked sector ref file (e.g. data/judiciary-upgrades.json) exists and parses
 * Zero external dependencies. Run: node tests/check_reforms_schema.mjs
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = process.cwd();
const REGISTRY_FILE = resolve(ROOT, 'data/reforms-registry.json');
const ACCOUNTABILITY_FILE = resolve(ROOT, 'accountability-schema.json');

const ALLOWED_STATUSES = new Set(['proposed', 'piloted', 'adopted', 'blocked']);
const ALLOWED_DIFFICULTIES = new Set(['small', 'medium', 'large']);
const ALLOWED_ROLES = new Set(['law_policy', 'data_rti', 'code_api', 'translation', 'domain_expert']);
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const REQUIRED_REFORM_KEYS = [
  'id',
  'sector',
  'title',
  'target_system',
  'loophole',
  'fix',
  'source_label',
  'source_url',
  'status',
  'difficulty',
  'role',
  'contributor',
  'updated',
];

function isHttpsUrl(str) {
  if (typeof str !== 'string') return false;
  try {
    return new URL(str).protocol === 'https:';
  } catch {
    return false;
  }
}

const errors = [];

let registry;
let accountability;
try {
  registry = JSON.parse(readFileSync(REGISTRY_FILE, 'utf8'));
  accountability = JSON.parse(readFileSync(ACCOUNTABILITY_FILE, 'utf8'));
} catch (err) {
  console.error(`FAIL: JSON parse error: ${err.message}`);
  process.exit(1);
}

const accSectorIds = new Set((accountability.sectors || []).map((s) => s.id));
if (accSectorIds.size === 0) {
  errors.push('accountability-schema.json has no sectors.');
}

const regSectors = Array.isArray(registry.sectors) ? registry.sectors : [];
const regSectorIds = new Set();
for (const s of regSectors) {
  if (!s || typeof s.id !== 'string' || !s.id.trim()) {
    errors.push('Each entry in registry.sectors must have a non-empty id.');
    continue;
  }
  if (regSectorIds.has(s.id)) errors.push(`Duplicate sector id in registry.sectors: "${s.id}".`);
  regSectorIds.add(s.id);
  if (s.ref) {
    try {
      const refData = JSON.parse(readFileSync(resolve(ROOT, s.ref), 'utf8'));
      if (!refData || typeof refData !== 'object') {
        errors.push(`Sector "${s.id}" ref "${s.ref}" did not parse to an object.`);
      }
    } catch (err) {
      errors.push(`Sector "${s.id}" ref "${s.ref}" unreadable: ${err.message}`);
    }
  }
}

for (const id of accSectorIds) {
  if (!regSectorIds.has(id)) {
    errors.push(`Missing sector "${id}" in data/reforms-registry.json (present in accountability-schema.json).`);
  }
}

if (!DATE_RE.test(registry.updated || '')) {
  errors.push(`registry.updated must be YYYY-MM-DD (got: ${registry.updated}).`);
}

const reforms = Array.isArray(registry.reforms) ? registry.reforms : [];
if (reforms.length === 0) {
  errors.push('registry.reforms must be a non-empty array.');
}

const seenIds = new Set();
const coveredByReform = new Set();

reforms.forEach((item, idx) => {
  const label = `reforms[${idx}] (${item?.id || 'no-id'})`;
  if (!item || typeof item !== 'object') {
    errors.push(`${label}: must be an object.`);
    return;
  }
  for (const k of REQUIRED_REFORM_KEYS) {
    if (typeof item[k] !== 'string' || !item[k].trim()) {
      errors.push(`${label}: missing or empty "${k}".`);
    }
  }
  if (item.id && !ID_RE.test(item.id)) {
    errors.push(`${label}: id must be lowercase kebab-case.`);
  }
  if (seenIds.has(item.id)) errors.push(`${label}: duplicate id "${item.id}".`);
  seenIds.add(item.id);
  if (!regSectorIds.has(item.sector)) {
    errors.push(`${label}: unknown sector "${item.sector}".`);
  } else {
    coveredByReform.add(item.sector);
  }
  if (!ALLOWED_STATUSES.has(item.status)) errors.push(`${label}: invalid status "${item.status}".`);
  if (!ALLOWED_DIFFICULTIES.has(item.difficulty)) errors.push(`${label}: invalid difficulty "${item.difficulty}".`);
  if (!ALLOWED_ROLES.has(item.role)) errors.push(`${label}: invalid role "${item.role}".`);
  if (!isHttpsUrl(item.source_url)) errors.push(`${label}: source_url must be a valid https:// URL.`);
  if (item.updated && !DATE_RE.test(item.updated)) errors.push(`${label}: updated must be YYYY-MM-DD.`);
});

for (const id of accSectorIds) {
  if (!coveredByReform.has(id)) {
    errors.push(`Sector "${id}" has no reform entry in data/reforms-registry.json.`);
  }
}

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} error(s) in data/reforms-registry.json:`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(`OK: All ${accSectorIds.size} accountability sectors covered with ${reforms.length} validated reform entries.`);
