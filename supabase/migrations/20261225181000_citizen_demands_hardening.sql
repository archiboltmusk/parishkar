-- ════════════════════════════════════════════════════════════════════════
-- PARISHKAR — Security hardening for public.citizen_demands & demand_votes
--
-- Closes Sybil/spam loopholes on citizen_demands before public scale:
-- 1. Sets empty search_path = '' on SECURITY DEFINER RPC.
-- 2. Adds ip_hash + per-network rate limits via kasa_private.net_limit().
-- 3. Caps votes to 1 per (demand_id, voter_hash) AND 1 per (demand_id, ip_hash)
--    so looping fake client voter IDs cannot stuff quorum counts.
-- 4. Blocks abusive text via kasa_private.text_verdict() on INSERT.
-- 5. Revokes direct table mutations on demand_votes from anon/authenticated.
--
-- Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

begin;

alter table public.citizen_demands
  add column if not exists ip_hash text;

alter table public.demand_votes
  add column if not exists ip_hash text;

create unique index if not exists idx_demand_votes_unique_ip
  on public.demand_votes (demand_id, ip_hash)
  where ip_hash is not null;

-- Keep anon/authenticated strictly out of direct demand_votes writes.
revoke insert, update, delete on public.demand_votes from anon, authenticated;

-- Guard citizen_demands INSERT: force open/0 votes, block abusive text, rate-limit per network.
create or replace function kasa_private.guard_citizen_demand_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ip text := kasa_private.ip_hash();
begin
  new.title := btrim(coalesce(new.title, ''));
  new.area  := btrim(coalesce(new.area, ''));
  new.city  := nullif(btrim(coalesce(new.city, '')), '');
  new.status := 'open';
  new.vote_count := 0;
  new.ip_hash := v_ip;

  if (kasa_private.text_verdict(new.title) ->> 'level') = 'block'
     or (kasa_private.text_verdict(new.area) ->> 'level') = 'block' then
    raise exception 'Please remove abusive words and try again.';
  end if;

  perform kasa_private.net_limit(
    'demand_post', 5, 15,
    'Too many demands posted from this network. Please try again later.'
  );

  return new;
end;
$$;

drop trigger if exists trg_guard_citizen_demand_insert on public.citizen_demands;
create trigger trg_guard_citizen_demand_insert
  before insert on public.citizen_demands
  for each row execute function kasa_private.guard_citizen_demand_insert();

-- Hardened atomic vote RPC: empty search_path, per-network rate limit, voter_hash + ip_hash dedupe.
create or replace function public.support_citizen_demand(p_demand_id uuid, p_voter_hash text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ip    text := kasa_private.ip_hash();
  v_count integer;
begin
  if p_demand_id is null then
    raise exception 'Invalid demand id';
  end if;

  if p_voter_hash is null or char_length(btrim(p_voter_hash)) between 1 and 7 or char_length(btrim(p_voter_hash)) > 128 or char_length(btrim(p_voter_hash)) = 0 then
    raise exception 'Invalid voter token';
  end if;

  if not exists (select 1 from public.citizen_demands where id = p_demand_id) then
    raise exception 'Demand not found';
  end if;

  perform kasa_private.net_limit(
    'demand_vote', 30, 120,
    'Too many votes from this network. Please try again later.'
  );

  -- Skip duplicate from same network IP on the same demand.
  if v_ip is null or not exists (
    select 1 from public.demand_votes
    where demand_id = p_demand_id and ip_hash = v_ip
  ) then
    insert into public.demand_votes (demand_id, voter_hash, ip_hash)
    values (p_demand_id, btrim(p_voter_hash), v_ip)
    on conflict (demand_id, voter_hash) do nothing;
  end if;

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

commit;
