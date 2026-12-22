-- Public RTI Reply Vault for Parishkar Bengal / Jago Purulia
-- Stores ONLY moderator-approved public RTI replies (BEUP, MPLADS, PHE, WBPCB, Waste, Roads, Schools).
-- No personal phone/email of submitters is exposed publicly.

create table if not exists public.rti_replies (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('BEUP / MLALAD', 'MPLADS', 'PHE / Water', 'WBPCB / Air', 'Waste / Municipality', 'Roads / Power', 'Schools / Health')),
  block_or_ac text not null check (char_length(block_or_ac) between 2 and 120),
  title text not null check (char_length(title) between 5 and 200),
  office_replied text not null check (char_length(office_replied) between 2 and 200),
  reply_date date not null default current_date,
  amount_sanctioned_inr bigint check (amount_sanctioned_inr is null or amount_sanctioned_inr >= 0),
  amount_spent_inr bigint check (amount_spent_inr is null or amount_spent_inr >= 0),
  summary text not null check (char_length(summary) between 10 and 2000),
  proof_url text not null check (proof_url ~* '^https://'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists idx_rti_replies_status_date on public.rti_replies (status, reply_date desc);
create index if not exists idx_rti_replies_category on public.rti_replies (category) where status = 'approved';

alter table public.rti_replies enable row level security;

-- Table-level grants required for PostgREST / Supabase anon & authenticated roles (RLS still enforces row rules).
grant select, insert on public.rti_replies to anon, authenticated;

-- Public can ONLY read approved public records.
drop policy if exists "Public can view approved RTI replies" on public.rti_replies;
create policy "Public can view approved RTI replies"
  on public.rti_replies
  for select
  to anon, authenticated
  using (status = 'approved');

-- Anyone may submit a new reply strictly into the pending moderation queue.
drop policy if exists "Public can submit pending RTI replies" on public.rti_replies;
create policy "Public can submit pending RTI replies"
  on public.rti_replies
  for insert
  to anon, authenticated
  with check (status = 'pending');

-- No public UPDATE or DELETE policies (only service_role / moderator backend approves).
