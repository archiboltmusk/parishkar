#!/usr/bin/env python3
"""Build places/in/anomaly_audit.json from verified MyNeta/ADR affidavits in places/mla/ & places/mp/.

Zero fabricated data: every row comes directly from a sworn Election Commission affidavit
indexed on MyNeta/ADR and links back to its exact dossier page and source URL.
"""
import json
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'in' / 'anomaly_audit.json'


def slugify(s):
    return re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()))


def main():
    rows = []
    states_map = {}

    def bump(slug, name, role, has_prev, is_jump100, is_serious, cases):
        st = states_map.setdefault(slug, {
            'slug': slug, 'name': name,
            'affidavits': 0, 'mla': 0, 'mp': 0,
            'recontests': 0, 'jump100': 0, 'serious': 0, 'withCases': 0,
        })
        st['affidavits'] += 1
        st[role.lower()] += 1
        if has_prev:
            st['recontests'] += 1
        if is_jump100:
            st['jump100'] += 1
        if is_serious:
            st['serious'] += 1
        if cases and cases > 0:
            st['withCases'] += 1

    # 1. MLAs (29 states/UTs)
    for f in sorted((ROOT / 'places' / 'mla').glob('*.json')):
        d = json.loads(f.read_text())
        slug = d.get('slug') or f.stem
        st_name = d.get('state') or slug.replace('-', ' ').title()
        for sk, s in d.get('seats', {}).items():
            a = s.get('affidavit')
            if not a:
                continue
            assets = a.get('assets')
            liab = a.get('liab')
            prev = a.get('prevAssets')
            cases = a.get('cases')
            serious = bool(a.get('serious'))
            has_prev = prev is not None and assets is not None and prev > 0
            pct = round((assets - prev) / prev * 100, 1) if has_prev else None
            delta = (assets - prev) if (prev is not None and assets is not None) else None
            ac = s.get('ac')
            if slug == 'west-bengal' and ac is not None:
                href = f'mla.html?ac={ac}'
            else:
                href = f'mla.html?state={slug}&seat={slugify(s.get("name") or sk)}'
            rows.append({
                'r': 'MLA',
                'n': s.get('person') or a.get('person') or '',
                'p': s.get('party') or a.get('party') or '',
                's': slug,
                'sn': st_name,
                'c': s.get('name') or sk,
                'a': assets,
                'l': liab,
                'pa': prev,
                'pe': a.get('prevElection') or '',
                'pct': pct,
                'd': delta,
                'cs': cases if cases is not None else 0,
                'sr': 1 if serious else 0,
                'u': a.get('url') or '',
                'h': href,
            })
            bump(slug, st_name, 'MLA', has_prev, pct is not None and pct >= 100, serious, cases)

    # 2. Lok Sabha MPs (36 states/UTs)
    for f in sorted((ROOT / 'places' / 'mp').glob('*.json')):
        d = json.loads(f.read_text())
        slug = d.get('slug') or f.stem
        st_name = d.get('state') or slug.replace('-', ' ').title()
        for sk, s in d.get('seats', {}).items():
            a = s.get('affidavit')
            if not a:
                continue
            assets = a.get('assets')
            liab = a.get('liab')
            prev = a.get('prevAssets')
            cases = a.get('cases')
            serious = bool(a.get('serious'))
            has_prev = prev is not None and assets is not None and prev > 0
            pct = round((assets - prev) / prev * 100, 1) if has_prev else None
            delta = (assets - prev) if (prev is not None and assets is not None) else None
            mp_obj = s.get('mp') or {}
            href = f'mp.html?state={slug}&seat={slugify(s.get("name") or sk)}'
            rows.append({
                'r': 'MP',
                'n': mp_obj.get('name') or a.get('person') or '',
                'p': mp_obj.get('party') or a.get('party') or '',
                's': slug,
                'sn': st_name,
                'c': s.get('name') or sk,
                'a': assets,
                'l': liab,
                'pa': prev,
                'pe': a.get('prevElection') or '',
                'pct': pct,
                'd': delta,
                'cs': cases if cases is not None else 0,
                'sr': 1 if serious else 0,
                'u': a.get('url') or '',
                'h': href,
            })
            bump(slug, st_name, 'MP', has_prev, pct is not None and pct >= 100, serious, cases)

    totals = {
        'affidavits': len(rows),
        'mla': sum(1 for r in rows if r['r'] == 'MLA'),
        'mp': sum(1 for r in rows if r['r'] == 'MP'),
        'recontests': sum(1 for r in rows if r['pct'] is not None),
        'jump100': sum(1 for r in rows if r['pct'] is not None and r['pct'] >= 100),
        'jump300': sum(1 for r in rows if r['pct'] is not None and r['pct'] >= 300),
        'serious': sum(1 for r in rows if r['sr']),
        'withCases': sum(1 for r in rows if r['cs'] > 0),
        'states': len(states_map),
    }

    payload = {
        'generated': date.today().isoformat(),
        'source': 'Sworn ECI candidate affidavits via MyNeta / ADR (places/mla/*.json & places/mp/*.json)',
        'note': 'A high asset-growth percentage or declared criminal case is a public-record flag, not proof of wrongdoing. Always inspect the linked primary affidavit.',
        'totals': totals,
        'states': sorted(states_map.values(), key=lambda x: x['name']),
        'rows': rows,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + '\n')
    print(f'Wrote {OUT}: {totals}')


if __name__ == '__main__':
    main()
