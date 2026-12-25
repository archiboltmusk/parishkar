#!/usr/bin/env python3
"""Split Purulia village (mouza) polygons from WEST BENGAL_VILLAGES.geojson
into compact per-block GeoJSON files for lazy loading on Parishkar Map.

    python3 tools/build-purulia-villages.py "WEST BENGAL_VILLAGES.geojson"

Outputs:
  places/villages/purulia/index.json
  places/villages/purulia/<block_lgd>.geojson
"""
import json, math, re, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'WEST BENGAL_VILLAGES.geojson'
OUT = ROOT / 'places' / 'villages' / 'purulia'
OUT.mkdir(parents=True, exist_ok=True)

TOL = 0.00018  # ~20m Douglas-Peucker tolerance in degrees

def clean(s):
    return re.sub(r'\s+', ' ', str(s or '').replace('ÿ', ' ')).strip()

def _perp_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    if dx == 0 and dy == 0:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))

def simplify_ring(pts, tol=TOL):
    if len(pts) <= 6:
        return [[round(x, 5), round(y, 5)] for x, y in pts]
    # Iterative Douglas-Peucker (closed rings handled by keeping endpoints)
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        s, e = stack.pop()
        if e - s <= 1:
            continue
        max_d, idx = -1.0, -1
        a, b = pts[s], pts[e]
        for i in range(s + 1, e):
            d = _perp_dist(pts[i], a, b)
            if d > max_d:
                max_d, idx = d, i
        if max_d > tol and idx != -1:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    out = []
    for i, k in enumerate(keep):
        if k:
            pt = [round(pts[i][0], 5), round(pts[i][1], 5)]
            if not out or out[-1] != pt:
                out.append(pt)
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0])
    if len(out) < 4:
        return [[round(x, 5), round(y, 5)] for x, y in pts]
    return out

def simplify_geom(geom):
    t = geom.get('type')
    coords = geom.get('coordinates')
    if t == 'Polygon':
        return {'type': 'Polygon', 'coordinates': [simplify_ring(r) for r in coords]}
    if t == 'MultiPolygon':
        return {'type': 'MultiPolygon', 'coordinates': [[simplify_ring(r) for r in poly] for poly in coords]}
    return geom

def geom_bbox(geom):
    xs, ys = [], []
    def walk(c):
        if isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for item in c:
                walk(item)
    walk(geom['coordinates'])
    return [round(min(xs), 4), round(min(ys), 4), round(max(xs), 4), round(max(ys), 4)]

def main():
    if not SRC.exists():
        sys.exit(f"Source file not found: {SRC}")
    blocks = defaultdict(list)
    block_names = {}
    with SRC.open('r', encoding='utf-8') as f:
        for line in f:
            if '"type":"Feature"' not in line and '"type": "Feature"' not in line:
                continue
            if 'purul' not in line.lower():
                continue
            s = line.strip().rstrip(',')
            try:
                feat = json.loads(s)
            except Exception:
                continue
            p = feat.get('properties') or {}
            dt = clean(p.get('dtname')).lower()
            if 'purul' not in dt:
                continue
            b_code = str(p.get('block_lgd') or p.get('subdt_lgd') or '').strip()
            b_name = clean(p.get('block_name') or p.get('sdtname'))
            if not b_code:
                b_code = re.sub(r'[^a-z0-9]+', '-', b_name.lower()).strip('-') or 'unknown'
            name = clean(p.get('vilname11') or p.get('vilnam_soi'))
            if not name:
                continue
            geom = simplify_geom(feat['geometry'])
            props = {
                'n': name,
                'gp': clean(p.get('gp_name')),
                'b': b_name,
                'lgd': str(p.get('vil_lgd') or ''),
                'ac': p.get('ac_no') or None,
            }
            blocks[b_code].append({'type': 'Feature', 'properties': props, 'geometry': geom})
            block_names[b_code] = b_name

    index = []
    total_feats = 0
    total_bytes = 0
    for code in sorted(blocks.keys()):
        feats = blocks[code]
        bboxes = [geom_bbox(ft['geometry']) for ft in feats]
        bb = [
            round(min(b[0] for b in bboxes), 4),
            round(min(b[1] for b in bboxes), 4),
            round(max(b[2] for b in bboxes), 4),
            round(max(b[3] for b in bboxes), 4),
        ]
        fname = f"{code}.geojson"
        payload = json.dumps(
            {'type': 'FeatureCollection', 'features': feats},
            separators=(',', ':'),
            ensure_ascii=False,
        )
        (OUT / fname).write_text(payload, encoding='utf-8')
        sz = len(payload.encode('utf-8'))
        total_feats += len(feats)
        total_bytes += sz
        index.append({
            'id': code,
            'name': block_names[code],
            'count': len(feats),
            'bbox': bb,
            'bytes': sz,
            'file': f'places/villages/purulia/{fname}',
        })

    index.sort(key=lambda x: x['name'].lower())
    (OUT / 'index.json').write_text(
        json.dumps(
            {
                'district': 'Purulia',
                'source': 'Survey of India / LGD via datta07/INDIAN-SHAPEFILES (MIT)',
                'total_villages': total_feats,
                'total_blocks': len(index),
                'blocks': index,
            },
            separators=(',', ':'),
            ensure_ascii=False,
        ),
        encoding='utf-8',
    )
    print(f"Built {len(index)} Purulia blocks, {total_feats} villages, {total_bytes/1024:.1f} KB total")
    for b in index[:8]:
        print(f"  {b['name']:22s} ({b['id']}): {b['count']:3d} villages, {b['bytes']/1024:5.1f} KB")

if __name__ == '__main__':
    main()
