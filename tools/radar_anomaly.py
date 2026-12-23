#!/usr/bin/env python3
"""Layer 2 — Multi-Sector Anomaly Engine for Parishkar Public-Audit Radar.

Combines deterministic tender screening (screen_tenders.py) with:
  1. Pre-award NLP / text screening for narrow single-vendor spec clauses
  2. Entity & shell-company link graph (shared directors, addresses, phones, PAN)
  3. Cross-sector outliers (cost-overrun change orders, benchmark unit-price spikes,
     and prior audit-flagged contractors winning fresh contracts)
  4. Explainable 0-100 composite risk scoring using strictly factual record strings.

Zero external dependencies (Python 3 standard library only).
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from itertools import combinations
from pathlib import Path
from typing import Any, Dict, Iterable, List, Set, Tuple

try:
    import radar_ingest as ri
    import screen_tenders as st
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_ingest as ri
    import screen_tenders as st

SINGLE_VENDOR_PATTERNS: List[Tuple[str, re.Pattern[str]]] = [
    ("brand_or_make_lock", re.compile(r"\b(?:make|brand|model)\s*[:\-]\s*[A-Za-z0-9][^\n,;]{1,40}\bonly\b", re.I)),
    ("proprietary_clause", re.compile(r"\b(?:proprietary|sole\s+source|oem\s+authorized\s+dealer\s+only|strictly\s+no\s+equivalent)\b", re.I)),
    ("geographic_lock", re.compile(r"\b(?:same\s+district\s+experience\s+only|local\s+office\s+within\s+\d+\s*km|registered\s+within\s+the\s+municipality\s+only)\b", re.I)),
]


def scan_single_vendor_specs(tender: Dict[str, Any]) -> List[str]:
    """Scan tender title and spec_text for restrictive single-vendor clauses."""
    blob = f"{tender.get('title') or ''}\n{tender.get('spec_text') or ''}"
    hits: List[str] = []
    for label, pattern in SINGLE_VENDOR_PATTERNS:
        m = pattern.search(blob)
        if m:
            snippet = re.sub(r"\s+", " ", m.group(0)).strip()[:60]
            hits.append(f"restrictive_spec:{label} ('{snippet}')")
    return hits


def build_entity_graph(
    entities: Iterable[Dict[str, Any]],
    tenders: Iterable[Dict[str, Any]],
) -> Dict[str, Any]:
    """Map shared directors, addresses, phones, and PANs across vendor records."""
    by_key: Dict[str, Dict[str, Any]] = {}
    attr_buckets: Dict[Tuple[str, str], Set[str]] = defaultdict(set)

    for raw in entities:
        e = raw if raw.get("record_type") == "entity" else ri.normalize_entity_record(raw)
        ek = e["entity_key"]
        if not ek:
            continue
        by_key[ek] = e
        for dk in e.get("director_keys") or []:
            if dk:
                attr_buckets[("shared_director", dk)].add(ek)
        if e.get("address_key") and len(e["address_key"]) >= 8:
            attr_buckets[("shared_address", e["address_key"])].add(ek)
        if e.get("phone") and len(e["phone"]) >= 8:
            attr_buckets[("shared_phone", e["phone"])].add(ek)
        if e.get("pan") and len(e["pan"]) == 10:
            attr_buckets[("shared_pan", e["pan"])].add(ek)

    edges: List[Dict[str, Any]] = []
    linked_pairs: Dict[Tuple[str, str], List[str]] = defaultdict(list)

    for (link_type, val), members in sorted(attr_buckets.items()):
        if len(members) < 2:
            continue
        for a, b in combinations(sorted(members), 2):
            reason = f"{link_type}:{val}"
            linked_pairs[(a, b)].append(reason)
            edges.append({
                "source": by_key[a]["name"],
                "target": by_key[b]["name"],
                "source_key": a,
                "target_key": b,
                "link_type": link_type,
                "shared_value": val,
            })

    tender_entity_alerts: Dict[str, List[str]] = defaultdict(list)
    for t in tenders:
        tid = str(t.get("id") or "")
        bkeys = [ri.normalize_entity(b) for b in (t.get("bidders") or []) if ri.normalize_entity(b)]
        for a, b in combinations(sorted(set(bkeys)), 2):
            reasons = linked_pairs.get((a, b))
            if reasons:
                name_a = by_key[a]["name"] if a in by_key else a
                name_b = by_key[b]["name"] if b in by_key else b
                tender_entity_alerts[tid].append(
                    f"linked_co_bidders ({name_a} & {name_b}: {', '.join(reasons)})"
                )

    return {
        "node_count": len(by_key),
        "edge_count": len(edges),
        "edges": edges,
        "tender_alerts": dict(tender_entity_alerts),
    }


def detect_cross_sector_outliers(
    tenders: Iterable[Dict[str, Any]],
    audits: Iterable[Dict[str, Any]] = (),
) -> Dict[str, List[str]]:
    """Detect cost overruns (>20% above ECV), benchmark unit-price spikes (>1.5x), and audit-flagged winners."""
    audit_by_vendor: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for raw in audits:
        a = raw if raw.get("record_type") == "audit" else ri.normalize_audit_record(raw)
        if a["vendor_key"]:
            audit_by_vendor[a["vendor_key"]].append(a)

    alerts: Dict[str, List[str]] = defaultdict(list)
    for t in tenders:
        tid = str(t.get("id") or "")
        ecv = float(t.get("ecv_lakh") or 0)
        final_val = float(t.get("final_lakh") or 0)
        if ecv > 0 and final_val > ecv * 1.20:
            over_pct = round(((final_val - ecv) / ecv) * 100, 1)
            alerts[tid].append(f"cost_overrun (+{over_pct}% above sanctioned ECV)")

        unit_price = float(t.get("unit_price") or 0)
        bench = float(t.get("benchmark_unit_price") or 0)
        if unit_price > 0 and bench > 0 and unit_price > bench * 1.50:
            ratio = round(unit_price / bench, 2)
            alerts[tid].append(f"benchmark_price_outlier ({ratio}x benchmark unit rate)")

        wkey = ri.normalize_entity(t.get("winner"))
        if wkey and wkey in audit_by_vendor:
            refs = ", ".join(a["audit_id"] or a["report_title"] for a in audit_by_vendor[wkey])
            alerts[tid].append(f"prior_audit_reference ({refs})")

    return dict(alerts)


def run_radar_engine(feed: Dict[str, Any]) -> Dict[str, Any]:
    """Run full Layer 2 anomaly scoring over a unified Layer 1 radar feed."""
    tenders = feed.get("tenders") or []
    entities = feed.get("entities") or []
    audits = feed.get("audits") or []

    base = st.screen_batch(tenders)
    graph = build_entity_graph(entities, tenders)
    outliers = detect_cross_sector_outliers(tenders, audits)
    tender_by_id = {str(t.get("id") or ""): t for t in tenders}

    enriched: List[Dict[str, Any]] = []
    for row in base["ranked_tenders"]:
        tid = str(row.get("id") or "")
        t = tender_by_id.get(tid, {})
        flags = list(row["flags"])
        score = int(row["triage_score"])

        spec_hits = scan_single_vendor_specs(t)
        if spec_hits:
            score += 18
            flags.extend(spec_hits)

        graph_hits = graph["tender_alerts"].get(tid, [])
        if graph_hits:
            score += 22
            flags.extend(graph_hits)

        outlier_hits = outliers.get(tid, [])
        for hit in outlier_hits:
            score += 18 if hit.startswith("cost_overrun") else 15
            flags.append(hit)

        enriched.append({
            **row,
            "title": t.get("title") or "",
            "department": t.get("department") or "Unknown",
            "district": t.get("district") or "",
            "ward": t.get("ward") or "",
            "ecv_lakh": t.get("ecv_lakh"),
            "winner": t.get("winner"),
            "published_date": t.get("published_date"),
            "closing_date": t.get("closing_date"),
            "source_url": t.get("source_url") or "",
            "record_hash": t.get("record_hash") or "",
            "triage_score": min(100, score),
            "flags": flags,
        })

    enriched.sort(key=lambda r: (-r["triage_score"], str(r.get("id") or "")))
    return {
        "schema_version": "1.0",
        "total_screened": len(enriched),
        "high_risk_count": sum(1 for r in enriched if r["triage_score"] >= 65),
        "split_clusters": base["split_clusters"],
        "rotation_summary": base["rotation_summary"],
        "entity_graph": {
            "node_count": graph["node_count"],
            "edge_count": graph["edge_count"],
            "edges": graph["edges"],
        },
        "ranked_tenders": enriched,
    }


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 tools/radar_anomaly.py <radar-feed.json>", file=sys.stderr)
        return 2
    feed = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(run_radar_engine(feed), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
