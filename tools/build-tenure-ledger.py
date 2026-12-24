#!/usr/bin/env python3
"""Build places/in/tenure_ledger.json — District DM/SP Tenure & Churn Tracker schema.

Seeds incumbent District Magistrates from verified district Who's Who pages in
places/wb_officials.json. Zero fabricated dates: joined_on stays null until a
dated government transfer notification URL is recorded in postings[].
"""
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'in' / 'tenure_ledger.json'


def main():
    wb = json.loads((ROOT / 'places' / 'wb_officials.json').read_text())
    desks = []
    for slug, info in sorted((wb.get('districts') or {}).items()):
        dm = info.get('dm') or {}
        if not dm.get('name'):
            continue
        desks.append({
            'state': 'west-bengal',
            'stateName': 'West Bengal',
            'districtSlug': slug,
            'district': slug.replace('-', ' ').title(),
            'role': dm.get('role') or 'District Magistrate & Collector',
            'cadre': 'IAS',
            'currentHolder': dm.get('name'),
            'phone': dm.get('phone') or None,
            'email': dm.get('email') or None,
            'sourceUrl': info.get('source') or None,
            'checked': wb.get('checked') or None,
            'joinedOn': None,
            'actingCharge': False,
            'postings': [],
        })

    payload = {
        'schemaVersion': '1.0',
        'generated': date.today().isoformat(),
        'description': 'District DM/SP Tenure & Churn Tracker schema. Tracks verified posting dates, minimum-tenure compliance (Prakash Singh 2006 / TSR Subramanian 2013), and acting-charge vacancies.',
        'postingSchema': {
            'officer': 'Full name of the officer',
            'from': 'YYYY-MM-DD (from official transfer order)',
            'to': 'YYYY-MM-DD or null if incumbent',
            'days': 'Computed integer tenure in days',
            'orderNo': 'Official notification / memo number',
            'orderUrl': 'Direct URL to official transfer order PDF/page',
            'actingCharge': 'Boolean — true if holding additional/acting charge',
        },
        'totals': {
            'statesCovered': 1,
            'totalDesks': len(desks),
            'verifiedIncumbents': len(desks),
            'datedPostings': sum(len(d['postings']) for d in desks),
        },
        'desks': desks,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n')
    print(f'Wrote {OUT}: {payload["totals"]}')


if __name__ == '__main__':
    main()
