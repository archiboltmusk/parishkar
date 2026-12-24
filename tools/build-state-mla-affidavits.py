#!/usr/bin/env python3
"""Build sworn election affidavit dossiers (MyNeta / ADR) for any state's MLAs.

Usage:
    python3 tools/build-state-mla-affidavits.py maharashtra Maharashtra2024

Reads:
    places/in/<slug>.geojson  (AC outlines, names, sitting MLAs, parties, linked PC & MP)
Writes:
    places/mla/<slug>.json    (matches places/mla/west-bengal.json seat schema)

Zero fabricated data: unmatched seats have affidavit = null and are counted explicitly.
"""
import difflib
import html
import importlib.util
import json
import re
import subprocess
import sys
import time
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'mla'

spec = importlib.util.spec_from_file_location('bmp', ROOT / 'tools' / 'build-mp-profiles.py')
bmp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bmp)


def fetch(url, tries=4):
    for i in range(tries):
        r = subprocess.run(['curl', '-sSfL', '--max-time', '90', '-A', bmp.UA, url], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout:
            time.sleep(0.25)
            return r.stdout
        print(f'retry {i + 1}: {url} ({r.stderr.strip()})', file=sys.stderr)
        time.sleep(1.5 ** i)
    raise RuntimeError(f'failed: {url}')


def myneta_page_live(url):
    doc = bmp.PACKED.sub(bmp.unpack, fetch(url))
    last = max([int(n) for n in re.findall(r'[?&]page=(\d+)', doc)] or [1])
    for n in range(2, last + 1):
        doc += bmp.PACKED.sub(bmp.unpack, fetch(f'{url}&page={n}'))
    return doc


def fetch_winners(folder):
    url = f'{bmp.MYNETA}/{folder}/index.php?action=show_winners&sort=default'
    out = {}
    for td in bmp.myneta_rows(myneta_page_live(url)):
        if len(td) < 8:
            continue
        cid = re.search(r'candidate_id=(\d+)', td[1])
        if not cid:
            continue
        crim = re.search(r'\d+', bmp.prs_text(td[4]))
        out[cid.group(1)] = {
            'person': bmp.prs_text(td[1]),
            'seat': bmp.prs_text(td[2]),
            'party': bmp.prs_text(td[3]),
            'cases': int(crim.group(0)) if crim else None,
            'edu': bmp.prs_text(td[5]) or None,
            'assets': bmp.rupees(td[6]),
            'liab': bmp.rupees(td[7]),
            'url': f'{bmp.MYNETA}/{folder}/candidate.php?candidate_id={cid.group(1)}',
        }
    return out, url


def fetch_serious(folder):
    url = f'{bmp.MYNETA}/{folder}/index.php?action=summary&subAction=winner_serious_crime&sort=candidate'
    try:
        doc = myneta_page_live(url)
        return set(re.findall(r'candidate\.php\?candidate_id=(\d+)', doc))
    except Exception as e:
        print(f'serious crime fetch skipped for {folder}: {e}', file=sys.stderr)
        return set()


def fetch_recontest(folder):
    url = f'{bmp.MYNETA}/{folder}/index.php?action=recontestAssetsComparison'
    out = {}
    try:
        doc = myneta_page_live(url)
        for td in bmp.myneta_rows(doc):
            if len(td) < 4:
                continue
            a = re.search(r"href=['\"]?([^ '\">]*affidavitComparison[^ '\">]*)", td[1])
            if not a:
                continue
            href = html.unescape(a.group(1))
            cid = re.search(r'id1=(\d+)', href)
            prev = re.search(r'myneta_folder2=(\w+)', href)
            prev_assets = bmp.rupees(td[3])
            if cid and prev and prev_assets is not None:
                out[cid.group(1)] = (prev_assets, prev.group(1))
    except Exception as e:
        print(f'recontest fetch skipped for {folder}: {e}', file=sys.stderr)
    return out


def slugify(s):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()))


def build(slug, folder):
    geo_path = ROOT / 'places' / 'in' / f'{slug}.geojson'
    if not geo_path.exists():
        raise SystemExit(f'Missing {geo_path}')
    idx_data = json.loads((ROOT / 'places' / 'in' / 'index.json').read_text())
    st_meta = idx_data.get('states', {}).get(slug, {})
    state_name = st_meta.get('name') or slug.replace('-', ' ').title()

    geo = json.loads(geo_path.read_text())
    acs = [f['properties'] for f in geo['features'] if (f.get('properties') or {}).get('kind') == 'ac']
    acs.sort(key=lambda p: (int(p['ac']) if p.get('ac') not in (None, '') else 9999, p.get('name') or ''))

    print(f'Fetching {folder} winners from MyNeta...')
    wins, win_url = fetch_winners(folder)
    print(f'  winners: {len(wins)}')
    ser = fetch_serious(folder)
    print(f'  serious crime ids: {len(ser)}')
    prev = fetch_recontest(folder)
    print(f'  recontest comparisons: {len(prev)}')

    # Build lookup by normalized seat name
    by_norm = {}
    for cid, w in wins.items():
        by_norm.setdefault(bmp.norm(w['seat']), []).append(cid)

    seats = {}
    matched = 0
    serious_count = 0
    unmatched = []

    for p in acs:
        ac_num = p.get('ac')
        seat_name = p.get('name') or ''
        person = p.get('mla') or ''
        party = p.get('mla_party') or p.get('party') or ''
        pc_name = p.get('pc') or ''
        mp_name = p.get('mp') or ''
        mp_party = p.get('mp_party') or ''
        seat_key = slugify(seat_name) or str(ac_num)

        ns = bmp.norm(seat_name)
        cids = list(by_norm.get(ns, []))
        if not cids:
            # Fuzzy fallback >= 0.85
            scored = []
            for cid, w in wins.items():
                r = difflib.SequenceMatcher(None, bmp.norm(w['seat']), ns).ratio()
                if r >= 0.85:
                    scored.append((r, cid))
            scored.sort(reverse=True)
            if scored:
                top_r = scored[0][0]
                cids = [c for r, c in scored if r >= top_r - 0.02]

        if len(cids) > 1 and person:
            ranked = sorted(
                ((difflib.SequenceMatcher(None, bmp.norm(wins[c]['person']), bmp.norm(person)).ratio(), c) for c in cids),
                reverse=True
            )
            cids = [ranked[0][1]]

        aff = None
        if len(cids) == 1:
            cid = cids[0]
            w = wins[cid]
            aff = {k: v for k, v in {
                'person': w['person'],
                'party': w['party'],
                'cases': w['cases'],
                'edu': w['edu'],
                'assets': w['assets'],
                'liab': w['liab'],
                'url': w['url'],
                'serious': True if cid in ser else None,
            }.items() if v is not None}
            if cid in prev:
                aff['prevAssets'], aff['prevElection'] = prev[cid][0], prev[cid][1]
            matched += 1
            if aff.get('serious'):
                serious_count += 1
        else:
            unmatched.append(seat_name)

        seats[seat_key] = {
            'ac': ac_num,
            'name': seat_name,
            'person': person or (aff['person'] if aff else ''),
            'party': party or (aff['party'] if aff else ''),
            'pcName': pc_name,
            'pcSlug': slugify(pc_name) if pc_name else '',
            'mp': mp_name,
            'mpParty': mp_party,
            'affidavit': aff,
        }

    out_obj = {
        'state': state_name,
        'slug': slug,
        'checked': date.today().isoformat(),
        'sources': {
            'seats': f'places/in/{slug}.geojson',
            'affidavits': win_url,
            'affidavitsChecked': date.today().isoformat(),
            'officialList': st_meta.get('mla_list') or '',
        },
        'counts': {
            'total': len(seats),
            'affidavit': matched,
            'serious': serious_count,
            'unmatched': len(unmatched),
        },
        'seats': seats,
    }
    OUT.mkdir(parents=True, exist_ok=True)
    out_file = OUT / f'{slug}.json'
    out_file.write_text(json.dumps(out_obj, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'Wrote {out_file}: total={len(seats)}, affidavit={matched}, serious={serious_count}, unmatched={len(unmatched)}')
    if unmatched:
        print('  unmatched sample:', unmatched[:15])


if __name__ == '__main__':
    if len(sys.argv) < 3:
        raise SystemExit('Usage: python3 tools/build-state-mla-affidavits.py <slug> <MyNetaFolder>')
    build(sys.argv[1], sys.argv[2])
