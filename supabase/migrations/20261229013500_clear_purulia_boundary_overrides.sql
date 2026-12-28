-- Retire all moderator-approved Purulia ward boundary overrides so only the shipped
-- 23-ward purulia_wards.geojson (WBAMRUT GIS via BharatAtlas, CC0-1.0) applies.
-- Preserves audit rows by marking active fix_of = 'purulia' entries rolled back.
begin;

update kasa_private.boundary_changes
set rolled_back_at = now(),
    rollback_note  = 'Superseded by 23-ward WBAMRUT GIS purulia_wards.geojson; moderator overlay removed.'
where fix_of = 'purulia'
  and rolled_back_at is null;

commit;
