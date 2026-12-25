#!/usr/bin/env python3
"""Compile WEST BENGAL_parliament.geojson (42 Lok Sabha constituencies)
into a compact places/wb_parliament.geojson layer for Parishkar Map.

    python3 tools/build-wb-parliament.py
"""
import json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'WEST BENGAL_parliament.geojson'
OUT = ROOT / 'places' / 'wb_parliament.geojson'
TOL = 0.002  # ~220 m simplification

def clean(s):
    return re.sub(r'\s+', ' ', str(s or '').strip()).title().replace('(Sc)', '(SC)').replace('(St)', '(ST)')

def _perp_dist(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    if dx == 0 and dy == 0:
        return math.hypot(p[0] - a[0], p[1] - a[1])
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)))
    return math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy))

def simplify_ring(pts, tol=TOL):
    if len(pts) <= 6:
        return [[round(x, 4), round(y, 4)] for x, y in pts]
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
            pt = [round(pts[i][0], 4), round(pts[i][1], 4)]
            if not out or out[-1] != pt:
                out.append(pt)
    if len(out) >= 3 and out[0] != out[-1]:
        out.append(out[0])
    if len(out) < 4:
        return [[round(x, 4), round(y, 4)] for x, y in pts]
    return out

def simplify_geom(geom):
    t = geom.get('type')
    coords = geom.get('coordinates')
    if t == 'Polygon':
        return {'type': 'Polygon', 'coordinates': [simplify_ring(r) for r in coords]}
    if t == 'MultiPolygon':
        return {'type': 'MultiPolygon', 'coordinates': [[simplify_ring(r) for r in poly] for poly in coords]}
    return geom

def main():
    raw = json.loads(SRC.read_text(encoding='utf-8'))
    feats = []
    for ft in raw.get('features', []):
        p = ft.get('properties') or {}
        pc_no = p.get('PC_NO')
        pc_name = clean(p.get('PC_NAME'))
        feats.append({
            'type': 'Feature',
            'properties': {'pc_no': pc_no, 'pc_name': pc_name, 'pc_id': p.get('PC_ID')},
            'geometry': simplify_geom(ft['geometry']),
        })
    feats.sort(key=lambda x: x['properties']['pc_no'] or 0)
    payload = json.dumps(
        {
            'type': 'FeatureCollection',
            'attribution': 'Lok Sabha boundaries: ECI delimitation via datta07/INDIAN-SHAPEFILES',
            'features': feats,
        },
        separators=(',', ':'),
        ensure_ascii=False,
    )
    OUT.write_text(payload, encoding='utf-8')
    print(f"Built {OUT.name}: {len(feats)} constituencies, {len(payload)/1024:.1f} KB")

if __name__ == '__main__':
    main()
