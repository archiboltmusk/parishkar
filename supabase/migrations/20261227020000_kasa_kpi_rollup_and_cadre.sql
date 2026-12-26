-- Canonical officer directory + KPI rollup view + bbox report query RPC
-- Targets live public.reports schema (id, lat, lng, status, created_at, resolved_at, moderation_status)

CREATE TABLE IF NOT EXISTS public.cadre_officers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key TEXT NOT NULL UNIQUE,
  service TEXT NOT NULL CHECK (service IN ('IAS', 'IPS', 'WBCS', 'IFS', 'OTHER')),
  name TEXT NOT NULL,
  cadre TEXT,
  state TEXT NOT NULL,
  district TEXT,
  designation TEXT,
  place_of_posting TEXT,
  batch TEXT,
  verified_date DATE,
  source_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cadre_officers_state_dist
  ON public.cadre_officers (lower(state), lower(coalesce(district, '')));

ALTER TABLE public.cadre_officers ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cadre_officers' AND policyname = 'Public read cadre_officers'
  ) THEN
    CREATE POLICY "Public read cadre_officers"
      ON public.cadre_officers FOR SELECT
      USING (true);
  END IF;
END $$;

-- Recreate materialized view cleanly against public.reports
DROP MATERIALIZED VIEW IF EXISTS public.kasa_kpi_rollup;

CREATE MATERIALIZED VIEW public.kasa_kpi_rollup AS
SELECT
  count(*)::bigint AS total_reports,
  count(*) FILTER (WHERE coalesce(status, 'open') NOT IN ('resolved', 'fixed', 'closed', 'rejected'))::bigint AS open_reports,
  count(*) FILTER (WHERE status IN ('resolved', 'fixed', 'closed'))::bigint AS resolved_reports,
  CASE
    WHEN count(*) = 0 THEN 0::numeric(5,1)
    ELSE round((count(*) FILTER (WHERE status IN ('resolved', 'fixed', 'closed'))::numeric * 100.0) / count(*), 1)
  END AS resolution_rate_pct,
  percentile_cont(0.5) WITHIN GROUP (
    ORDER BY extract(epoch FROM (coalesce(resolved_at, now()) - created_at)) / 86400.0
  ) FILTER (WHERE created_at IS NOT NULL) AS median_wait_days,
  count(*) FILTER (WHERE created_at >= now() - interval '30 days')::bigint AS filed_last_30d,
  count(*) FILTER (WHERE status IN ('resolved', 'fixed', 'closed') AND resolved_at >= now() - interval '30 days')::bigint AS resolved_last_30d,
  now() AS refreshed_at
FROM public.reports
WHERE coalesce(moderation_status, 'approved') = 'approved';

DROP FUNCTION IF EXISTS public.kasa_reports_in_bbox(double precision, double precision, double precision, double precision, integer);

CREATE OR REPLACE FUNCTION public.kasa_reports_in_bbox(
  p_west DOUBLE PRECISION,
  p_south DOUBLE PRECISION,
  p_east DOUBLE PRECISION,
  p_north DOUBLE PRECISION,
  p_limit INTEGER DEFAULT 500
)
RETURNS TABLE (
  id UUID,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  status TEXT,
  created_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
AS $$
  SELECT r.id, r.lat, r.lng, r.status, r.created_at, r.resolved_at
  FROM public.reports r
  WHERE coalesce(r.moderation_status, 'approved') = 'approved'
    AND r.lng BETWEEN p_west AND p_east
    AND r.lat BETWEEN p_south AND p_north
  ORDER BY r.created_at DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 500), 1), 2000);
$$;
