-- Zero-PII anonymous submit + community vote RPCs for public.kasa_fee_demand_logs.
-- Server-side regex masks emails, Indian phone numbers, 12-digit IDs, and PAN patterns.
-- New rows ALWAYS enter as moderation_status = 'pending' for review before public display.

create or replace function public.kasa_mask_pii(p_text text)
returns text
language sql
immutable
as $$
  select btrim(
    regexp_replace(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            coalesce(p_text, ''),
            '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}',
            '[email masked]',
            'g'
          ),
          '\m(\+?91[\s-]?)?[6-9][0-9]{4}[\s-]?[0-9]{5}\M',
          '[phone masked]',
          'g'
        ),
        '\m[0-9]{4}[\s-]?[0-9]{4}[\s-]?[0-9]{4}\M',
        '[ID masked]',
        'g'
      ),
      '\m[A-Za-z]{5}[0-9]{4}[A-Za-z]\M',
      '[PAN masked]',
      'g'
    )
  );
$$;

create or replace function public.kasa_submit_fee_demand(
  p_state text,
  p_city text,
  p_department text,
  p_service_id text,
  p_service_name text,
  p_official_fee_inr integer,
  p_asked_inr integer,
  p_paid_inr integer,
  p_mode text,
  p_outcome text,
  p_note text,
  p_reported_on date default current_date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.kasa_fee_demand_logs (
    reported_on, state, city, department, service_id, service_name,
    official_fee_inr, asked_inr, paid_inr, mode, outcome, note_masked,
    moderation_status
  ) values (
    coalesce(p_reported_on, current_date),
    left(public.kasa_mask_pii(p_state), 80),
    left(public.kasa_mask_pii(p_city), 120),
    left(public.kasa_mask_pii(p_department), 120),
    left(coalesce(nullif(btrim(p_service_id), ''), 'other'), 64),
    left(public.kasa_mask_pii(p_service_name), 160),
    case when p_official_fee_inr is null or p_official_fee_inr < 0 then null else p_official_fee_inr end,
    greatest(0, coalesce(p_asked_inr, 0)),
    greatest(0, coalesce(p_paid_inr, 0)),
    case when p_mode in ('cash', 'upi', 'agent', 'other') then p_mode else 'other' end,
    case when p_outcome in ('refused_done', 'refused_blocked', 'paid_done', 'paid_blocked', 'pending') then p_outcome else 'pending' end,
    left(public.kasa_mask_pii(p_note), 320),
    'pending'
  )
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.kasa_vote_fee_demand(
  p_id uuid,
  p_vote text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_vote = 'helpful' then
    update public.kasa_fee_demand_logs
       set helpful_count = helpful_count + 1
     where id = p_id and moderation_status = 'approved';
  elsif p_vote = 'flag' then
    update public.kasa_fee_demand_logs
       set flag_count = flag_count + 1
     where id = p_id and moderation_status = 'approved';
  end if;
end;
$$;

grant execute on function public.kasa_submit_fee_demand(text, text, text, text, text, integer, integer, integer, text, text, text, date) to anon, authenticated;
grant execute on function public.kasa_vote_fee_demand(uuid, text) to anon, authenticated;
