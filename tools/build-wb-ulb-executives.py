#!/usr/bin/env python3
"""Fetch West Bengal ULB executive contacts from SUDA WB (https://sudawb.org/ULB-FOEO).

Writes places/wb_ulb_executives.json keyed by town slug (matched against places/wb_towns.geojson).
Uses only standard library + BeautifulSoup. Run with:
    SSL_CERT_FILE=/etc/ssl/cert.pem python3 tools/build-wb-ulb-executives.py
"""
import json
import re
import ssl
import sys
import urllib.request
from datetime import date
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'wb_ulb_executives.json'
TOWNS_FILE = ROOT / 'places' / 'wb_towns.geojson'
SOURCE_URL = 'https://sudawb.org/ULB-FOEO'
UA = 'ParishkarBengal/1.0 (civic map; https://github.com/archiboltmusk/parishkar)'

# Normalized SUDA name -> wb_towns.geojson slug overrides
SLUG_ALIAS = {
    'ashokenagarkalyangarh': 'ashoknagar-kalyangarh',
    'burdwan': 'bardhaman',
    'chakdah': 'chakdaha',
    'champdany': 'champdani',
    'coochbehar': 'cooch-behar',
    'cooperscampnaa': 'coopers-camp',
    'dhuliyan': 'dhulian',
    'englishbazar': 'english-bazar',
    'hooglychinsurah': 'chinsurah',
    'hooghlychinsurah': 'chinsurah',
    'joynagarmazilpur': 'jaynagar-majilpur',
    'mekhliganj': 'mekliganj',
    'midnapore': 'medinipur',
    'oldmalda': 'old-malda',
    'rajpursanarpur': 'rajpur-sonarpur',
    'tamralipta': 'tamluk',
    'tarakeshwar': 'tarakeswar',
    'uttarparakotrung': 'uttarpara-kotrung',
    'northbarrackpore': 'north-barrackpore',
    'newbarrackpore': 'new-barrackpore',
    'southdumdum': 'south-dum-dum',
    'northdumdum': 'north-dum-dum',
    'diamondharbour': 'diamond-harbour',
    'budgebudge': 'budge-budge',
    'jiaganjazimganj': 'jiaganj-azimganj',
    'khardah': 'khardaha',
}

BAD_VALS = {'', '-', '--', 'na', 'n/a', 'n.a', 'naa', 'nil', 'no', 'none', 'not available',
            'not present', 'vacant', 'vacant post', 'resigned', 'an'}


def norm(s):
    s = (s or '').lower().replace('–', '-').replace('&', 'and')
    s = re.sub(r'\b(municipal corporation|municipality|corporation|mc|naa)\b', '', s)
    return re.sub(r'[^a-z0-9]', '', s)


def clean_text(s):
    s = re.sub(r'\s+', ' ', (s or '').strip())
    return None if s.lower() in BAD_VALS else s


def clean_phone(s):
    raw = clean_text(s)
    if not raw:
        return None
    # Strip trailing parenthetical notes like "(Whatsup)"
    if re.fullmatch(r'0+|9{7,}', re.sub(r'\D', '', raw)):
        return None
    digits = re.sub(r'\D', '', raw)
    if len(digits) < 7:
        return None
    return raw.lstrip('.')


def load_town_slugs():
    data = json.loads(TOWNS_FILE.read_text(encoding='utf-8'))
    by_norm = {}
    all_slugs = set()
    for f in data.get('features', []):
        p = f.get('properties', {})
        slug = p.get('slug')
        if not slug:
            continue
        all_slugs.add(slug)
        for key in (slug, p.get('name'), p.get('body')):
            if key:
                by_norm[norm(key)] = slug
    return by_norm, all_slugs


def fetch_html(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=45, context=ctx) as resp:
        return resp.read().decode('utf-8', errors='replace')


def parse_table(html, by_norm, all_slugs):
    soup = BeautifulSoup(html, 'html.parser')
    table = None
    for t in soup.find_all('table'):
        head = ' '.join(t.get_text(' ').split()).lower()
        if 'ulb' in head and ('mayor' in head or 'chairman' in head) and 'eo' in head:
            table = t
            break
    if not table:
        raise RuntimeError('Could not locate ULB executive table on SUDA WB page')

    ulbs = {}
    unmatched = []
    rows = table.find_all('tr')
    for tr in rows[1:]:
        cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all(['td', 'th'])]
        if len(cols) < 12 or not cols[0].isdigit():
            continue
        ulb_name = cols[1]
        n = norm(ulb_name)
        slug = SLUG_ALIAS.get(n) if SLUG_ALIAS.get(n) in all_slugs else by_norm.get(n)
        if not slug:
            # Try prefix/exact normalized slug match
            cand = n.replace(' ', '')
            slug = next((s for s in all_slugs if norm(s) == cand), None)
        if not slug:
            clean_name = re.sub(r'\b(municipal corporation|municipality|corporation|mc|naa)\b', '', ulb_name, flags=re.I)
            slug = re.sub(r'[^a-z0-9]+', '-', clean_name.strip().lower()).strip('-')
            unmatched.append(f'{ulb_name} -> {slug}')

        entry = {
            'ulb': ulb_name,
            'sourceUrl': SOURCE_URL,
        }
        # Expected columns:
        # 0:Sl, 1:ULB, 2:Head, 3:Head Mob, 4:EO, 5:EO Mob, 6:FO, 7:FO Mob,
        # 8:HO, 9:HO Mob, 10:SI, 11:SI Mob, 12:ITC, 13:ITC Mob, 14:HH, 15:Last Updated
        roles = [
            ('head', 'Mayor / Chairman / Admin', 2, 3),
            ('eo', 'Executive Officer', 4, 5),
            ('fo', 'Finance Officer', 6, 7),
            ('ho', 'Health Officer', 8, 9),
            ('si', 'Sanitary Inspector', 10, 11),
            ('itc', 'IT Coordinator', 12, 13),
        ]
        officers = []
        for key, label, ni, pi in roles:
            name = clean_text(cols[ni]) if ni < len(cols) else None
            phone = clean_phone(cols[pi]) if pi < len(cols) else None
            if name or phone:
                obj = {'role': key, 'label': label}
                if name:
                    obj['name'] = name
                if phone:
                    obj['phone'] = phone
                officers.append(obj)
        entry['officers'] = officers
        if len(cols) >= 16:
            updated = clean_text(cols[15])
            if updated:
                entry['updated'] = updated
        ulbs[slug] = entry
    return ulbs, unmatched


def main():
    by_norm, all_slugs = load_town_slugs()
    html = fetch_html(SOURCE_URL)
    ulbs, unmatched = parse_table(html, by_norm, all_slugs)
    out = {
        'source': 'State Urban Development Agency (SUDA), West Bengal — ULB Officials Directory',
        'sourceUrl': SOURCE_URL,
        'checked': date.today().isoformat(),
        'count': len(ulbs),
        'ulbs': dict(sorted(ulbs.items())),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Wrote {OUT}: {len(ulbs)} ULBs matched')
    if unmatched:
        print(f'Unmatched ({len(unmatched)}): {", ".join(unmatched)}', file=sys.stderr)


if __name__ == '__main__':
    main()
