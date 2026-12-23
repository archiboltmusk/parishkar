-- ════════════════════════════════════════════════════════════════════════
-- PARISHKAR — Moderated municipal councillor detail suggestions
--
-- Extends kasa_private.official_suggestions so readers can submit missing
-- ward councillor phone numbers, ward office addresses, and roles
-- (Chairman / Vice-Chairman / CIC) with a required official source URL.
-- Additive only: preserves all existing gp / block / district behaviour.
--
-- Safe to re-run.
-- ════════════════════════════════════════════════════════════════════════

begin;

alter table kasa_private.official_suggestions
  add column if not exists town_slug text,
  add column if not exists ward_no   integer,
  add column if not exists office    text,
  add column if not exists party     text;

alter table kasa_private.official_suggestions
  drop constraint if exists official_suggestions_level_check;
alter table kasa_private.official_suggestions
  add constraint official_suggestions_level_check
  check (level in ('gp', 'block', 'district', 'town', 'ward'));

alter table kasa_private.official_suggestions
  drop constraint if exists official_suggestions_role_check;
alter table kasa_private.official_suggestions
  add constraint official_suggestions_role_check
  check (role in ('pradhan', 'sabhapati', 'sabhadhipati', 'bdo', 'dm', 'zp',
                  'councillor', 'chairman', 'vice_chairman', 'cic'));

create index if not exists kasa_official_suggestions_town_idx
  on kasa_private.official_suggestions (town_slug, ward_no, status)
  where town_slug is not null;

-- Submit a missing councillor phone, office address, or role with required source link.
create or replace function public.kasa_submit_councillor_detail(
    p_district   text,
    p_town_slug  text,
    p_ward_no    integer,
    p_role       text default 'councillor',
    p_name       text default null,
    p_phone      text default null,
    p_office     text default null,
    p_source_url text default null,
    p_lat        double precision default null,
    p_lng        double precision default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_ip     text := kasa_private.ip_hash();
  v_name   text := nullif(btrim(p_name), '');
  v_phone  text := nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+ -]', '', 'g'), '');
  v_office text := nullif(btrim(p_office), '');
  v_url    text := nullif(btrim(p_source_url), '');
  v_role   text := coalesce(nullif(btrim(p_role), ''), 'councillor');
begin
  if p_district is null or p_district !~ '^[a-z0-9-]{3,40}$' then
    perform kasa_private.fail('KASA_BAD_FORM', 'Choose the district.');
  end if;
  if p_town_slug is null or p_town_slug !~ '^[a-z0-9-]{2,60}$' then
    perform kasa_private.fail('KASA_BAD_FORM', 'Choose the municipality.');
  end if;
  if p_ward_no is null or p_ward_no < 1 or p_ward_no > 200 then
    perform kasa_private.fail('KASA_BAD_FORM', 'Enter a valid ward number.');
  end if;
  if v_role not in ('councillor', 'chairman', 'vice_chairman', 'cic') then
    perform kasa_private.fail('KASA_BAD_FORM', 'Choose a valid role.');
  end if;
  if v_name is null and v_phone is null and v_office is null then
    perform kasa_private.fail('KASA_BAD_FORM', 'Add at least a phone number, office address, or name.');
  end if;
  if length(coalesce(v_name, '')) > 120 or length(coalesce(v_phone, '')) > 24 or length(coalesce(v_office, '')) > 240 then
    perform kasa_private.fail('KASA_BAD_FORM', 'Keep fields concise.');
  end if;
  if v_url is null or v_url !~* '^https?://[^ ]+\.[^ ]+$' or length(v_url) > 300 then
    perform kasa_private.fail('KASA_BAD_FORM', 'Add the official link where this detail is published.');
  end if;
  if p_lat is not null and (p_lat not between 21.4 and 27.4 or p_lng is null or p_lng not between 85.7 and 90.0) then
    perform kasa_private.fail('KASA_BAD_FORM', 'The place must be in West Bengal.');
  end if;
  if kasa_private.text_verdict(concat_ws(' ', v_name, v_office)) ->> 'level' = 'block' then
    perform kasa_private.fail('KASA_TEXT_BLOCKED', 'Please remove abusive words and try again.');
  end if;
  if (v_ip is not null and (select count(*) from kasa_private.official_suggestions
                            where ip_hash = v_ip and created_at > now() - interval '1 day') >= 10)
     or (select count(*) from kasa_private.official_suggestions where created_at > now() - interval '1 day') >= 200 then
    perform kasa_private.fail('KASA_RATE_LIMIT', 'Too many sent right now. Please try again tomorrow.');
  end if;

  insert into kasa_private.official_suggestions
    (district, town_slug, ward_no, level, role, name, phone, office, source_url, lat, lng, ip_hash)
  values
    (p_district, p_town_slug, p_ward_no, 'ward', v_role, coalesce(v_name, 'Ward ' || p_ward_no), v_phone, v_office, v_url, p_lat, p_lng, v_ip);
  return jsonb_build_object('ok', true, 'status', 'pending');
end $$;

-- Approved community-submitted councillor details for one municipality.
create or replace function public.kasa_councillor_details(p_town_slug text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'ward_no', o.ward_no,
      'role', o.role,
      'name', o.name,
      'phone', o.phone,
      'office', o.office,
      'source_url', o.source_url,
      'checked', o.reviewed_at::date
    )), '[]'::jsonb)
  from (
    select distinct on (ward_no) *
    from kasa_private.official_suggestions
    where town_slug = p_town_slug and level = 'ward' and status = 'approved'
    order by ward_no, reviewed_at desc
  ) o;
$$;

revoke all on function public.kasa_submit_councillor_detail(text, text, integer, text, text, text, text, text, double precision, double precision) from public;
grant execute on function public.kasa_submit_councillor_detail(text, text, integer, text, text, text, text, text, double precision, double precision) to anon, authenticated;
revoke all on function public.kasa_councillor_details(text) from public;
grant execute on function public.kasa_councillor_details(text) to anon, authenticated;

commit;
