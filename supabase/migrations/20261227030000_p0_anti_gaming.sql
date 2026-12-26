-- P0 Anti-Gaming migration for Parishkar:
-- 1. Closure verification columns (GPS distance from original pin + duplicate photo hash)
-- 2. Immutable SLA clock audit trail (public.report_events — never resets created_at)
-- 3. Citizen reopen RPC (public.kasa_reopen_report — logs "Still Not Fixed" disputes)
-- Strictly additive & idempotent; uses pure SQL Haversine (no PostGIS required).

alter table public.reports
  add column if not exists resolved_lat double precision,
  add column if not exists resolved_lng double precision,
  add column if not exists resolved_photo_hash text,
  add column if not exists closure_distance_m integer,
  add column if not exists reopen_count integer not null default 0,
  add column if not exists last_reopened_at timestamptz;

create index if not exists idx_reports_resolved_photo_hash
  on public.reports (resolved_photo_hash)
  where resolved_photo_hash is not null;

create index if not exists idx_reports_reopen_count
  on public.reports (reopen_count)
  where reopen_count > 0;

-- Pure SQL Haversine distance in meters (returns NULL if any coordinate is missing)
create or replace function public.kasa_haversine_m(
  lat1 double precision,
  lng1 double precision,
  lat2 double precision,
  lng2 double precision
)
returns integer
language plpgsql
immutable
as $$
declare
  r double precision := 6371000.0;
  dlat double precision;
  dlng double precision;
  a double precision;
begin
  if lat1 is null or lng1 is null or lat2 is null or lng2 is null then
    return null;
  end if;
  dlat := radians(lat2 - lat1);
  dlng := radians(lng2 - lng1);
  a := power(sin(dlat / 2.0), 2)
     + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(dlng / 2.0), 2);
  return round(2.0 * r * atan2(sqrt(a), sqrt(greatest(0.0, 1.0 - a))))::integer;
end $$;

-- Automatically compute closure_distance_m whenever resolved coordinates are present
create or replace function public.kasa_compute_closure_distance()
returns trigger
language plpgsql
as $$
begin
  if new.resolved_lat is not null and new.resolved_lng is not null then
    new.closure_distance_m := public.kasa_haversine_m(
      new.lat, new.lng, new.resolved_lat, new.resolved_lng
    );
  else
    new.closure_distance_m := null;
  end if;
  -- Guard: created_at SLA clock is immutable on updates
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists trg_reports_compute_closure_distance on public.reports;
create trigger trg_reports_compute_closure_distance
  before insert or update on public.reports
  for each row
  execute function public.kasa_compute_closure_distance();

-- Immutable audit trail (zero PII): tracks reassignment, closure, and citizen reopens
create table if not exists public.report_events (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  event_type text not null check (event_type in ('created', 'reassigned', 'resolved', 'reopened', 'note')),
  detail text,
  closure_distance_m integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_report_events_report_id
  on public.report_events (report_id, created_at desc);

alter table public.report_events enable row level security;

drop policy if exists "report_events_public_read" on public.report_events;
create policy "report_events_public_read"
  on public.report_events
  for select
  to anon, authenticated
  using (true);

revoke insert, update, delete on public.report_events from anon, authenticated;

-- Citizen reopen RPC: increments reopen_count, clears resolved_at, keeps created_at immutable
drop function if exists public.kasa_reopen_report(uuid, text);
create or replace function public.kasa_reopen_report(
  p_report_id uuid,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reopen_count integer;
  v_created_at timestamptz;
begin
  if p_report_id is null then
    return jsonb_build_object('ok', false, 'error', 'report_id required');
  end if;

  update public.reports
  set status = 'open',
      resolved_at = null,
      reopen_count = coalesce(reopen_count, 0) + 1,
      last_reopened_at = now()
  where id = p_report_id
    and status in ('resolved', 'closed')
  returning reopen_count, created_at into v_reopen_count, v_created_at;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'report not found or already open');
  end if;

  insert into public.report_events (report_id, event_type, detail)
  values (p_report_id, 'reopened', left(coalesce(nullif(trim(p_reason), ''), 'Citizen marked still not fixed'), 280));

  return jsonb_build_object(
    'ok', true,
    'report_id', p_report_id,
    'reopen_count', v_reopen_count,
    'sla_anchor', v_created_at
  );
end $$;

revoke all on function public.kasa_reopen_report(uuid, text) from public;
grant execute on function public.kasa_reopen_report(uuid, text) to anon, authenticated;

-- Zero-PII anti-gaming summary view for dashboards & open-data audits
create or replace view public.v_reports_verification_summary as
select
  count(*)::integer as total_reports,
  count(*) filter (where status in ('resolved', 'closed'))::integer as closed_reports,
  count(*) filter (where status in ('resolved', 'closed') and closure_distance_m is not null and closure_distance_m <= 50)::integer as verified_closures_50m,
  count(*) filter (where status in ('resolved', 'closed') and (closure_distance_m is null or closure_distance_m > 50))::integer as unverified_closures,
  count(*) filter (where coalesce(reopen_count, 0) > 0)::integer as reopened_reports,
  coalesce(sum(reopen_count), 0)::integer as total_reopens
from public.reports;

grant select on public.v_reports_verification_summary to anon, authenticated;

notify pgrst, 'reload schema';
