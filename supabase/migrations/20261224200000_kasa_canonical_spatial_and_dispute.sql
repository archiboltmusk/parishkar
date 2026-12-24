-- Canonical spatial keys, jurisdiction dispute tracking, verification tier,
-- and PostGIS-guarded lookup helper for public.reports.
-- Strictly additive & idempotent; safe on CI databases without PostGIS.

alter table public.reports
  add column if not exists ward_id text,
  add column if not exists ulb_id text,
  add column if not exists ac_slug text,
  add column if not exists pc_slug text,
  add column if not exists district_slug text,
  add column if not exists primary_body text,
  add column if not exists escalation_body text,
  add column if not exists jurisdiction_status text,
  add column if not exists verification_tier text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'kasa_reports_jurisdiction_status_chk'
  ) then
    alter table public.reports
      add constraint kasa_reports_jurisdiction_status_chk
      check (
        jurisdiction_status is null
        or jurisdiction_status in ('assigned', 'disputed', 'unassigned', 'resolved')
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'kasa_reports_verification_tier_chk'
  ) then
    alter table public.reports
      add constraint kasa_reports_verification_tier_chk
      check (
        verification_tier is null
        or verification_tier in ('unverified', 'corroborated', 'disputed')
      );
  end if;
end $$;

create index if not exists idx_reports_ward_id on public.reports (ward_id) where ward_id is not null;
create index if not exists idx_reports_ulb_id on public.reports (ulb_id) where ulb_id is not null;
create index if not exists idx_reports_ac_slug on public.reports (ac_slug) where ac_slug is not null;
create index if not exists idx_reports_pc_slug on public.reports (pc_slug) where pc_slug is not null;
create index if not exists idx_reports_district_slug on public.reports (district_slug) where district_slug is not null;
create index if not exists idx_reports_jurisdiction_status on public.reports (jurisdiction_status) where jurisdiction_status is not null;
create index if not exists idx_reports_verification_tier on public.reports (verification_tier) where verification_tier is not null;

-- Guarded spatial lookup helper: returns matching jurisdiction count and status
-- ('assigned' = 1 match, 'disputed' = 2+ overlapping matches, 'unassigned' = 0 matches).
create or replace function public.kasa_resolve_spatial_keys(
  p_lat double precision,
  p_lng double precision
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_ext text;
  v_jcount integer := 0;
  v_status text := 'unassigned';
begin
  if p_lat is null or p_lng is null then
    return jsonb_build_object(
      'jurisdiction_count', 0,
      'jurisdiction_status', 'unassigned'
    );
  end if;

  select n.nspname into v_ext
  from pg_extension e
  join pg_namespace n on n.oid = e.extnamespace
  where e.extname = 'postgis';

  if v_ext is null then
    return jsonb_build_object(
      'jurisdiction_count', 0,
      'jurisdiction_status', 'unassigned',
      'postgis', false
    );
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'kasa_private'
      and table_name = 'jurisdictions'
      and column_name = 'geom'
  ) then
    execute format(
      $q$select count(*)::integer
         from kasa_private.jurisdictions
         where geom is not null
           and %1$I.st_covers(geom, %1$I.st_setsrid(%1$I.st_makepoint($1, $2), 4326))$q$,
      v_ext
    ) into v_jcount using p_lng, p_lat;
  end if;

  v_status := case
    when v_jcount = 1 then 'assigned'
    when v_jcount > 1 then 'disputed'
    else 'unassigned'
  end;

  return jsonb_build_object(
    'jurisdiction_count', v_jcount,
    'jurisdiction_status', v_status,
    'postgis', true
  );
end $$;

revoke all on function public.kasa_resolve_spatial_keys(double precision, double precision) from public;
grant execute on function public.kasa_resolve_spatial_keys(double precision, double precision) to anon, authenticated;

-- Public aggregated rollup by canonical spatial key & verification tier (zero PII).
create or replace view public.v_reports_spatial_summary as
select
  coalesce(district_slug, 'unassigned') as district_slug,
  coalesce(ac_slug, 'unassigned') as ac_slug,
  coalesce(ulb_id, 'unassigned') as ulb_id,
  coalesce(ward_id, 'unassigned') as ward_id,
  category,
  coalesce(jurisdiction_status, 'unassigned') as jurisdiction_status,
  coalesce(verification_tier, 'unverified') as verification_tier,
  count(*)::integer as report_count
from public.reports
group by 1, 2, 3, 4, 5, 6, 7;

grant select on public.v_reports_spatial_summary to anon, authenticated;

notify pgrst, 'reload schema';
