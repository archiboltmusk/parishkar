// Supabase Edge Function: public read-only civic report summary endpoint.
// Returns aggregate counts, median wait days, aging buckets, severity split, and top open areas.
// Zero reporter PII, zero personal identifiers, safe for journalists, researchers, and MCP tools.
//
// Deploy: supabase functions deploy kasa-summary --no-verify-jwt

import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey',
  'Cache-Control': 'public, max-age=300',
  'Content-Type': 'application/json; charset=utf-8',
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: CORS });

function isResolved(row: { status?: string | null; resolved_at?: string | null }): boolean {
  return row.status === 'resolved' || row.status === 'closed' || Boolean(row.resolved_at);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'GET') return reply(405, { error: 'GET only' });

  const url = new URL(req.url);
  const blockFilter = (url.searchParams.get('block') || '').trim().toLowerCase();
  const wardParam = url.searchParams.get('ward');
  const wardFilter = wardParam && /^\d+$/.test(wardParam) ? Number(wardParam) : null;

  const client = createClient(SUPABASE_URL, ANON_KEY);
  let query = client
    .from('kasa_public_reports')
    .select('created_at,resolved_at,status,severity,ward_no,block_name,category')
    .order('created_at', { ascending: false })
    .limit(2000);

  if (wardFilter !== null) query = query.eq('ward_no', wardFilter);
  if (blockFilter) query = query.ilike('block_name', blockFilter);

  const { data, error } = await query;
  if (error) return reply(502, { error: 'Upstream query failed' });

  const rows = data || [];
  const now = Date.now();
  const openAges: number[] = [];
  const waitBuckets = { under_1w: 0, weeks_1_4: 0, months_1_3: 0, over_3m: 0 };
  const severity = { minor: 0, moderate: 0, severe: 0, critical: 0, unspecified: 0 };
  const areaCounts = new Map<string, number>();

  let openCount = 0;
  let clearedCount = 0;

  for (const r of rows) {
    if (isResolved(r)) {
      clearedCount++;
      continue;
    }
    openCount++;
    const created = Date.parse(r.created_at || '');
    const days = Number.isFinite(created) ? Math.max(0, Math.floor((now - created) / 86400000)) : 0;
    openAges.push(days);

    if (days < 7) waitBuckets.under_1w++;
    else if (days < 28) waitBuckets.weeks_1_4++;
    else if (days < 90) waitBuckets.months_1_3++;
    else waitBuckets.over_3m++;

    const sev = String(r.severity || '').trim().toLowerCase();
    if (sev === 'minor' || sev === 'low' || sev === '1') severity.minor++;
    else if (sev === 'moderate' || sev === 'medium' || sev === '2') severity.moderate++;
    else if (sev === 'severe' || sev === 'high' || sev === '3') severity.severe++;
    else if (sev === 'critical' || sev === 'urgent' || sev === '4') severity.critical++;
    else severity.unspecified++;

    const areaKey = r.ward_no != null ? `Ward ${r.ward_no}` : (r.block_name ? `${r.block_name} Block` : 'Unspecified');
    areaCounts.set(areaKey, (areaCounts.get(areaKey) || 0) + 1);
  }

  openAges.sort((a, b) => a - b);
  const medianWaitDays = openAges.length ? openAges[Math.floor(openAges.length / 2)] : 0;
  const oldestWaitDays = openAges.length ? openAges[openAges.length - 1] : 0;
  const topOpenAreas = Array.from(areaCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([area, open]) => ({ area, open }));

  return reply(200, {
    source: 'Parishkar',
    generated_at: new Date().toISOString(),
    scope: { block: blockFilter || null, ward: wardFilter },
    totals: {
      sampled: rows.length,
      open: openCount,
      cleared: clearedCount,
      median_wait_days: medianWaitDays,
      oldest_wait_days: oldestWaitDays,
    },
    wait_buckets: waitBuckets,
    severity,
    top_open_areas: topOpenAreas,
    privacy: 'Read-only aggregate counts only. No reporter names, contacts, or personal data.',
  });
});
