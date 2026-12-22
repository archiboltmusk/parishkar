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

-- Zero direct table writes for anon/authenticated; submissions go through kasa_submit_rti_reply().
revoke all on public.rti_replies from public, anon, authenticated;
grant select on public.rti_replies to anon, authenticated;

-- Public can ONLY read approved public records.
drop policy if exists "Public can view approved RTI replies" on public.rti_replies;
create policy "Public can view approved RTI replies"
  on public.rti_replies
  for select
  to anon, authenticated
  using (status = 'approved');

-- Remove any legacy direct-insert policy; writes are strictly RPC-mediated.
drop policy if exists "Public can submit pending RTI replies" on public.rti_replies;

create or replace function public.kasa_submit_rti_reply(
  p_category text,
  p_block_or_ac text,
  p_title text,
  p_office_replied text,
  p_reply_date date default current_date,
  p_amount_sanctioned_inr bigint default null,
  p_amount_spent_inr bigint default null,
  p_summary text default '',
  p_proof_url text default ''
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_block text := btrim(coalesce(p_block_or_ac, ''));
  v_title text := btrim(coalesce(p_title, ''));
  v_office text := btrim(coalesce(p_office_replied, ''));
  v_summary text := btrim(coalesce(p_summary, ''));
  v_url text := btrim(coalesce(p_proof_url, ''));
  v_date date := coalesce(p_reply_date, current_date);
begin
  if p_category not in ('BEUP / MLALAD', 'MPLADS', 'PHE / Water', 'WBPCB / Air', 'Waste / Municipality', 'Roads / Power', 'Schools / Health') then
    raise exception 'KASA_BAD_FORM';
  end if;
  if char_length(v_block) not between 2 and 120
     or char_length(v_title) not between 5 and 200
     or char_length(v_office) not between 2 and 200
     or char_length(v_summary) not between 10 and 2000
     or v_url !~* '^https://'
     or v_date > current_date
     or (p_amount_sanctioned_inr is not null and p_amount_sanctioned_inr < 0)
     or (p_amount_spent_inr is not null and p_amount_spent_inr < 0) then
    raise exception 'KASA_BAD_FORM';
  end if;

  insert into public.rti_replies (
    category, block_or_ac, title, office_replied, reply_date,
    amount_sanctioned_inr, amount_spent_inr, summary, proof_url, status
  ) values (
    p_category, v_block, v_title, v_office, v_date,
    p_amount_sanctioned_inr, p_amount_spent_inr, v_summary, v_url, 'pending'
  )
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id, 'status', 'pending');
end;
$$;

revoke all on function public.kasa_submit_rti_reply(text, text, text, text, date, bigint, bigint, text, text) from public;
grant execute on function public.kasa_submit_rti_reply(text, text, text, text, date, bigint, bigint, text, text) to anon, authenticated;
