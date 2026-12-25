-- Phase 2 shared live backend for Parishkar demands.html
-- Creates citizen_demands and demand_votes with RLS and an atomic vote RPC.
-- Note: apply this migration to your live Supabase project to enable shared writes.

create table if not exists public.citizen_demands (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'complaint' check (kind in ('complaint', 'suggestion', 'policy')),
  title text not null check (char_length(title) between 4 and 180),
  area text not null check (char_length(area) between 2 and 120),
  city text check (city is null or char_length(city) <= 80),
  category text not null default 'other' check (category in ('roads', 'water', 'drains', 'garbage', 'streetlights', 'health', 'other')),
  severity text not null default 'essential' check (severity in ('essential', 'safety', 'medium', 'critical', 'high', 'low')),
  status text not null default 'open' check (status in ('open', 'in_progress', 'fixed', 'closed')),
  vote_count integer not null default 0 check (vote_count >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_citizen_demands_city_created
  on public.citizen_demands (lower(coalesce(city, '')), created_at desc);

create table if not exists public.demand_votes (
  demand_id uuid not null references public.citizen_demands(id) on delete cascade,
  voter_hash text not null check (char_length(voter_hash) between 8 and 128),
  created_at timestamptz not null default now(),
  primary key (demand_id, voter_hash)
);

alter table public.citizen_demands enable row level security;
alter table public.demand_votes enable row level security;

drop policy if exists "citizen_demands_public_read" on public.citizen_demands;
create policy "citizen_demands_public_read"
  on public.citizen_demands for select
  using (true);

drop policy if exists "citizen_demands_public_insert" on public.citizen_demands;
create policy "citizen_demands_public_insert"
  on public.citizen_demands for insert
  with check (status = 'open' and vote_count = 0);

drop policy if exists "demand_votes_no_direct_read" on public.demand_votes;
create policy "demand_votes_no_direct_read"
  on public.demand_votes for select
  using (false);

create or replace function public.support_citizen_demand(p_demand_id uuid, p_voter_hash text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if p_voter_hash is null or char_length(p_voter_hash) < 8 then
    raise exception 'Invalid voter token';
  end if;

  insert into public.demand_votes (demand_id, voter_hash)
  values (p_demand_id, p_voter_hash)
  on conflict (demand_id, voter_hash) do nothing;

  select count(*)::integer into v_count
  from public.demand_votes
  where demand_id = p_demand_id;

  update public.citizen_demands
  set vote_count = v_count
  where id = p_demand_id;

  return v_count;
end;
$$;

grant execute on function public.support_citizen_demand(uuid, text) to anon, authenticated;
