-- Zero-PII "Official Fee vs. Asked" pattern log table (CC BY 4.0 open data).
-- Stores NO reporter email/phone/IP and NO individual accused officer names.
-- Optional shared backend schema; bribe-log.html works locally out of the box.

create table if not exists public.kasa_fee_demand_logs (
  id uuid primary key default gen_random_uuid(),
  reported_on date not null default current_date,
  state text not null check (char_length(state) between 2 and 80),
  city text not null check (char_length(city) between 2 and 120),
  department text not null check (char_length(department) between 2 and 120),
  service_id text not null default 'other' check (char_length(service_id) <= 64),
  service_name text not null check (char_length(service_name) between 2 and 160),
  official_fee_inr integer check (official_fee_inr is null or official_fee_inr >= 0),
  asked_inr integer not null check (asked_inr >= 0),
  paid_inr integer not null default 0 check (paid_inr >= 0),
  mode text not null default 'cash' check (mode in ('cash', 'upi', 'agent', 'other')),
  outcome text not null default 'pending' check (outcome in ('refused_done', 'refused_blocked', 'paid_done', 'paid_blocked', 'pending')),
  note_masked text not null default '' check (char_length(note_masked) <= 320),
  helpful_count integer not null default 0 check (helpful_count >= 0),
  flag_count integer not null default 0 check (flag_count >= 0),
  moderation_status text not null default 'pending' check (moderation_status in ('pending', 'approved', 'hidden')),
  created_at timestamptz not null default now()
);

create index if not exists idx_fee_demand_state_dept
  on public.kasa_fee_demand_logs (state, department, reported_on desc);

create index if not exists idx_fee_demand_approved
  on public.kasa_fee_demand_logs (moderation_status, reported_on desc)
  where moderation_status = 'approved';

alter table public.kasa_fee_demand_logs enable row level security;

-- Public can read ONLY approved, non-hidden aggregate pattern logs.
drop policy if exists "public_read_approved_fee_demand_logs" on public.kasa_fee_demand_logs;
create policy "public_read_approved_fee_demand_logs"
  on public.kasa_fee_demand_logs
  for select
  using (moderation_status = 'approved');

-- Public view with explicit zero-PII column allowlist for CC BY 4.0 exports.
create or replace view public.kasa_fee_demand_public_v as
select
  id,
  reported_on,
  state,
  city,
  department,
  service_id,
  service_name,
  official_fee_inr,
  asked_inr,
  paid_inr,
  mode,
  outcome,
  note_masked,
  helpful_count,
  flag_count
from public.kasa_fee_demand_logs
where moderation_status = 'approved'
order by reported_on desc, created_at desc;

grant select on public.kasa_fee_demand_public_v to anon, authenticated;
