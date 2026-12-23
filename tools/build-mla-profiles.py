#!/usr/bin/env python3
"""Build unified sourced profiles for all 294 West Bengal MLAs -> places/mla/west-bengal.json.

Joins data already verified in this repo (nothing is guessed or estimated):
  - places/wb_leaders.json       (AC number, seat name, MLA name, elected party, PC roster)
  - places/wb_assembly.geojson   (AC -> PC number, district slug)
  - places/wb_affidavits.json    (education, assets, liabilities, criminal cases, serious flag, asset growth, MyNeta URL)
  - places/wb_ministers.json     (cabinet / MoS (IC) / MoS rank and portfolios)
  - places/leader-photos.json    (Wikimedia Commons portrait, licence, author, file page)
  - city.js                      (local Purulia AC 242 portrait fallback in reps/)

Usage:
    python3 tools/build-mla-profiles.py
"""
import json, re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'mla' / 'west-bengal.json'


def slug(s):
    return re.sub(r'-{2,}', '-', re.sub(r'[^a-z0-9]+', '-', s.lower().replace('&', ' and ')).strip('-'))


def pretty_district(s):
    if not s:
        return ''
    return ' '.join(w.capitalize() if w not in ('of', 'and') else w for w in s.replace('-', ' ').split())


def main():
    leaders = json.loads((ROOT / 'places' / 'wb_leaders.json').read_text(encoding='utf-8'))
    aff = json.loads((ROOT / 'places' / 'wb_affidavits.json').read_text(encoding='utf-8'))
    mins = json.loads((ROOT / 'places' / 'wb_ministers.json').read_text(encoding='utf-8'))
    photos = json.loads((ROOT / 'places' / 'leader-photos.json').read_text(encoding='utf-8'))
    geo = json.loads((ROOT / 'places' / 'wb_assembly.geojson').read_text(encoding='utf-8'))

    ac_meta = {}
    for f in geo.get('features', []):
        p = f.get('properties', {})
        if p.get('ac') is not None:
            ac_meta[str(p['ac'])] = {'pc': str(p.get('pc', '')), 'district': p.get('d', '')}

    min_by_ac = {}
    for m in mins.get('ministers', []):
        if m.get('ac') is not None:
            min_by_ac[str(m['ac'])] = {'rank': m.get('rank'), 'portfolios': m.get('portfolios', [])}

    # Purulia town MLA local photo from city.js (AC 242)
    local_photos = {}
    city_js = (ROOT / 'city.js').read_text(encoding='utf-8')
    m_photo = re.search(r"mla:\s*\{[^}]*photo:\s*'([^']+)'", city_js)
    if m_photo:
        local_photos['242'] = {'photo': m_photo.group(1), 'source': 'local', 'licence': None, 'author': None, 'page': None}

    seats = {}
    counts = {'total': 0, 'affidavit': 0, 'minister': 0, 'photo': 0}
    for ac_no, info in sorted(leaders['ac'].items(), key=lambda x: int(x[0])):
        counts['total'] += 1
        meta = ac_meta.get(ac_no, {})
        pc_no = meta.get('pc') or ''
        pc_info = leaders['pc'].get(pc_no) if pc_no else None
        a = aff.get('ac', {}).get(ac_no)
        mn = min_by_ac.get(ac_no)
        ph = photos.get('ac', {}).get(ac_no) or local_photos.get(ac_no)

        if a:
            counts['affidavit'] += 1
        if mn:
            counts['minister'] += 1
        if ph:
            counts['photo'] += 1

        seats[ac_no] = {
            'ac': int(ac_no),
            'name': info['name'],
            'person': info['person'],
            'party': info['party'],
            'district': pretty_district(meta.get('district', '')),
            'districtSlug': meta.get('district', ''),
            'pc': int(pc_no) if pc_no.isdigit() else None,
            'pcName': pc_info['name'] if pc_info else None,
            'pcSlug': slug(pc_info['name']) if pc_info else None,
            'mp': pc_info['person'] if pc_info and not pc_info.get('vacant') else None,
            'mpParty': pc_info['party'] if pc_info and not pc_info.get('vacant') else None,
            'minister': mn,
            'affidavit': a,
            'photo': ({
                'url': ph.get('photo'),
                'page': ph.get('page'),
                'licence': ph.get('licence'),
                'author': ph.get('author') or None,
                'article': ph.get('article') or None,
            } if ph else None),
        }

    out = {
        'state': 'West Bengal',
        'slug': 'west-bengal',
        'checked': date.today().isoformat(),
        'sources': {
            'leaders': leaders.get('sources', {}).get('mla'),
            'leadersChecked': leaders.get('checked'),
            'affidavits': aff.get('sources', {}).get('ac'),
            'affidavitsChecked': aff.get('checked'),
            'ministers': mins.get('source'),
            'ministersChecked': mins.get('checked'),
            'photos': 'https://commons.wikimedia.org',
            'photosChecked': photos.get('checked'),
        },
        'counts': counts,
        'seats': seats,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"wrote {OUT.relative_to(ROOT)}: {counts}")


if __name__ == '__main__':
    main()
