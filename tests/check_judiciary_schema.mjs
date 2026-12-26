#!/usr/bin/env node
/**
 * Validates data/judiciary-upgrades.json for required fields, allowed enums,
 * unique IDs, and valid HTTPS source URLs. Zero external dependencies.
 * Run: node tests/check_judiciary_schema.mjs
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FILE = resolve(process.cwd(), 'data/judiciary-upgrades.json');

const ALLOWED_LAYERS = new Set(['intake', 'listing', 'summons', 'digitization', 'ai_audit', 'translation', 'governance']);
const ALLOWED_STATUSES = new Set(['proposed', 'piloted', 'adopted', 'blocked']);
const ALLOWED_DIFFICULTIES = new Set(['small', 'medium', 'large']);
const ALLOWED_ROLES = new Set(['law_policy', 'data_rti', 'code_api', 'translation']);
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const REQUIRED_UPGRADE_KEYS = [
  'id',
  'title',
  'layer',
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
    const u = new URL(str);
    return u.protocol === 'https:';
  } catch {
    return false;
  }
}

const errors = [];
let data;

try {
  data = JSON.parse(readFileSync(FILE, 'utf8'));
} catch (err) {
  console.error(`FAIL: Cannot parse ${FILE}: ${err.message}`);
  process.exit(1);
}

if (!data || typeof data !== 'object') {
  errors.push('Root JSON must be an object.');
} else {
  if (typeof data.schema_version !== 'string' || !data.schema_version.trim()) {
    errors.push('Missing or invalid schema_version.');
  }
  if (!DATE_RE.test(data.updated || '')) {
    errors.push(`updated must be YYYY-MM-DD (got: ${data.updated}).`);
  }
  if (!Array.isArray(data.metrics) || data.metrics.length === 0) {
    errors.push('metrics must be a non-empty array.');
  } else {
    const metricIds = new Set();
    data.metrics.forEach((m, idx) => {
      for (const k of ['id', 'label', 'value', 'detail', 'source', 'source_url']) {
        if (typeof m[k] !== 'string' || !m[k].trim()) {
          errors.push(`metrics[${idx}]: missing or empty "${k}".`);
        }
      }
      if (metricIds.has(m.id)) errors.push(`metrics[${idx}]: duplicate id "${m.id}".`);
      metricIds.add(m.id);
      if (!isHttpsUrl(m.source_url)) {
        errors.push(`metrics[${idx}]: source_url must be a valid https:// URL (got: ${m.source_url}).`);
      }
    });
  }

  if (!Array.isArray(data.upgrades) || data.upgrades.length === 0) {
    errors.push('upgrades must be a non-empty array.');
  } else {
    const seen = new Set();
    data.upgrades.forEach((item, idx) => {
      const label = `upgrades[${idx}] (${item?.id || 'no-id'})`;
      if (!item || typeof item !== 'object') {
        errors.push(`${label}: must be an object.`);
        return;
      }
      for (const k of REQUIRED_UPGRADE_KEYS) {
        if (typeof item[k] !== 'string' || !item[k].trim()) {
          errors.push(`${label}: missing or empty "${k}".`);
        }
      }
      if (item.id && !ID_RE.test(item.id)) {
        errors.push(`${label}: id must be lowercase kebab-case.`);
      }
      if (seen.has(item.id)) {
        errors.push(`${label}: duplicate id "${item.id}".`);
      }
      seen.add(item.id);
      if (!ALLOWED_LAYERS.has(item.layer)) {
        errors.push(`${label}: invalid layer "${item.layer}".`);
      }
      if (!ALLOWED_STATUSES.has(item.status)) {
        errors.push(`${label}: invalid status "${item.status}".`);
      }
      if (!ALLOWED_DIFFICULTIES.has(item.difficulty)) {
        errors.push(`${label}: invalid difficulty "${item.difficulty}".`);
      }
      if (!ALLOWED_ROLES.has(item.role)) {
        errors.push(`${label}: invalid role "${item.role}".`);
      }
      if (!isHttpsUrl(item.source_url)) {
        errors.push(`${label}: source_url must be a valid https:// URL (got: ${item.source_url}).`);
      }
      if (item.updated && !DATE_RE.test(item.updated)) {
        errors.push(`${label}: updated must be YYYY-MM-DD (got: ${item.updated}).`);
      }
    });
  }
}

if (errors.length > 0) {
  console.error(`FAIL: ${errors.length} validation error(s) in data/judiciary-upgrades.json:`);
  errors.forEach((e) => console.error(`  - ${e}`));
  process.exit(1);
}

console.log(`OK: ${data.metrics.length} metrics and ${data.upgrades.length} judiciary upgrades validated cleanly.`);
