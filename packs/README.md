# Parishkar District Packs

Each JSON file in `packs/` declaratively configures a municipality, block, or district inside Parishkar without cloning HTML/JS.

## Files
- `schema.json` — JSON Schema (`draft/2020-12`) defining required and optional fields.
- `purulia.json` — Reference production pack for Purulia, West Bengal.
- `TEMPLATE-district-pack.json` — Clean starter template with placeholder values only (no fabricated metrics).
- `../district-kit.html` — Interactive browser generator that previews and downloads `<slug>.json`.

## Adding a New District
1. Open `district-kit.html` (or copy `TEMPLATE-district-pack.json` to `packs/<slug>.json`).
2. Fill verified coordinates (`center: [lat, lng]`), supported ISO language codes, authority routing (`primary_body`, `escalation_body`), and local `sla_days`.
3. Register the new pack slug inside `packs/index.json`.
4. Add boundary GeoJSONs (`wards`, `blocks`, `towns`, `gps`) when verified, or leave fields `null` until ready.
5. Run `python3 tools/check-site-health.py` before opening a pull request.
