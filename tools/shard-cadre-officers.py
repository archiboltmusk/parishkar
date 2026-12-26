#!/usr/bin/env python3
"""Shard and deduplicate places/in/ias_ips_officers.json by state slug."""
import json
import os
import re
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'places', 'in', 'ias_ips_officers.json')
OUT_DIR = os.path.join(ROOT, 'places', 'in', 'cadre')
HONORIFICS = re.compile(r'\b(shri|sri|smt|dr|mr|mrs|ms|prof|adv)\b', re.I)

def slugify(s):
    return re.sub(r'[^a-z0-9]+', '-', str(s or '').lower()).strip('-') or 'unknown'

def name_key(s):
    cleaned = HONORIFICS.sub('', str(s or '').lower())
    tokens = re.sub(r'[^a-z0-9]+', ' ', cleaned).strip().split()
    return ' '.join(sorted(tokens))

def score(o):
    return (2 if o.get('batch') else 0) + (2 if o.get('verifiedDate') else 0) + (1 if o.get('sourceUrl') else 0)

def main():
    with open(SRC, 'r', encoding='utf-8') as f:
        data = json.load(f)

    officers = data.get('officers', [])
    by_state = defaultdict(list)
    for o in officers:
        st = o.get('state') or 'Unknown'
        by_state[slugify(st)].append(o)

    os.makedirs(OUT_DIR, exist_ok=True)
    index = {
        'schemaVersion': data.get('schemaVersion', 1),
        'generated': data.get('generated'),
        'sourceTotal': len(officers),
        'dedupedTotal': 0,
        'duplicatesRemoved': 0,
        'states': {}
    }

    total_deduped = 0
    total_dupes = 0
    for st_slug, rows in sorted(by_state.items()):
        # Dedupe within state by (service, sorted name tokens, designation bucket)
        seen = {}
        dupes = 0
        for o in rows:
            nk = name_key(o.get('name'))
            key = (str(o.get('service') or '').upper(), nk)
            if not nk:
                key = (str(o.get('service') or '').upper(), str(o.get('name') or '').lower())
            prev = seen.get(key)
            if prev is None:
                seen[key] = o
            else:
                dupes += 1
                if score(o) > score(prev):
                    seen[key] = o

        deduped = list(seen.values())
        st_name = rows[0].get('state') or st_slug
        shard_path = os.path.join(OUT_DIR, f'{st_slug}.json')
        with open(shard_path, 'w', encoding='utf-8') as out:
            json.dump({
                'state': st_name,
                'slug': st_slug,
                'total': len(deduped),
                'sourceTotal': len(rows),
                'duplicatesRemoved': dupes,
                'officers': deduped
            }, out, ensure_ascii=False, separators=(',', ':'))

        size_bytes = os.path.getsize(shard_path)
        index['states'][st_slug] = {
            'name': st_name,
            'count': len(deduped),
            'duplicatesRemoved': dupes,
            'bytes': size_bytes
        }
        total_deduped += len(deduped)
        total_dupes += dupes

    index['dedupedTotal'] = total_deduped
    index['duplicatesRemoved'] = total_dupes
    with open(os.path.join(OUT_DIR, 'index.json'), 'w', encoding='utf-8') as out:
        json.dump(index, out, ensure_ascii=False, indent=2)

    src_bytes = os.path.getsize(SRC)
    wb_bytes = index['states'].get('west-bengal', {}).get('bytes', 0)
    print(f'Source: {src_bytes/1024:.1f} KB ({len(officers)} officers)')
    print(f'Sharded: {len(by_state)} state files | {total_deduped} unique | {total_dupes} duplicates removed')
    print(f'West Bengal shard: {wb_bytes/1024:.1f} KB ({(1 - wb_bytes/src_bytes)*100:.1f}% smaller than monolith)')

if __name__ == '__main__':
    main()
