#!/usr/bin/env python3
"""Public tender red-flag & collusion anomaly triage screener for Parishkar.

Computes purely factual, non-accusatory statistical anomaly triage scores (0-100)
across Layers 1-3 of public e-procurement records (CPPP / GeM / GePNIC / wbtenders):
  - Layer 1: Tender splitting clusters, compressed bid windows, Cover-1 rejection rate,
             and L1 estimate mirroring (within +/-2% of ECV).
  - Layer 2: Cover-2 bid Coefficient of Variation (CV %), relative gap ratio,
             and uniform cover-bid step spacing.
  - Layer 3: Co-bidding & win-rotation summary across a tender batch.
"""

from __future__ import annotations

import json
import math
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Set


def detect_split_clusters(tenders: Iterable[Dict[str, Any]], max_span_days: int = 30) -> List[Dict[str, Any]]:
    """Flag same-department tender clusters sitting just below ₹5L or ₹10L thresholds."""
    by_dept: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for t in tenders:
        ecv = float(t.get("ecv_lakh") or 0)
        if (4.2 <= ecv <= 5.0) or (8.8 <= ecv <= 10.0):
            by_dept[str(t.get("department") or "Unknown")].append(t)

    clusters: List[Dict[str, Any]] = []
    for dept, items in by_dept.items():
        if len(items) < 2:
            continue
        dated = []
        for it in items:
            raw_d = str(it.get("published_date") or "")[:10]
            try:
                dt = datetime.strptime(raw_d, "%Y-%m-%d")
            except ValueError:
                continue
            dated.append((dt, it))
        if len(dated) < 2:
            continue
        dated.sort(key=lambda pair: pair[0])
        span = (dated[-1][0] - dated[0][0]).days
        if span <= max_span_days:
            ids = [str(it.get("id") or "") for _, it in dated]
            total = round(sum(float(it.get("ecv_lakh") or 0) for _, it in dated), 2)
            threshold = "5L" if float(dated[0][1].get("ecv_lakh") or 0) <= 5.0 else "10L"
            clusters.append({
                "department": dept,
                "threshold": threshold,
                "span_days": span,
                "total_ecv_lakh": total,
                "tender_ids": ids,
            })
    return clusters


def score_tender(tender: Dict[str, Any], split_ids: Set[str] | None = None) -> Dict[str, Any]:
    """Return a factual 0-100 anomaly triage score and triggered red-flag signals."""
    raw_bids = tender.get("bids_lakh") or []
    bids = sorted(float(b) for b in raw_bids if b is not None and float(b) > 0)
    ecv = float(tender.get("ecv_lakh") or 0)
    window_days = int(tender.get("window_days") or 14)
    disq_count = int(tender.get("disqualified_count") or 0)
    pdf_overlap = bool(tender.get("pdf_metadata_overlap", False))

    n = len(bids)
    l1 = bids[0] if n else 0.0
    mean = (sum(bids) / n) if n else 0.0
    variance = (sum((b - mean) ** 2 for b in bids) / n) if n > 1 else 0.0
    sd = math.sqrt(variance)
    cv_pct = round((sd / mean) * 100, 2) if mean > 0 else 0.0
    mirror_pct = round(((l1 - ecv) / ecv) * 100, 2) if (ecv > 0 and l1 > 0) else 0.0

    gap_ratio = None
    if n >= 3:
        rest = bids[1:]
        r_mean = sum(rest) / len(rest)
        r_sd = math.sqrt(sum((b - r_mean) ** 2 for b in rest) / len(rest))
        gap_ratio = round((bids[1] - bids[0]) / r_sd, 2) if r_sd > 0 else 9.9

    uniform_step = False
    if n >= 3:
        diffs = [round(bids[i] - bids[i - 1], 4) for i in range(1, n)]
        max_d, min_d = max(diffs), min(diffs)
        if max_d > 0 and (max_d - min_d) / max_d < 0.08:
            uniform_step = True

    total_applied = n + disq_count
    disq_rate = round((disq_count / total_applied) * 100) if total_applied > 0 else 0

    score = 0
    flags: List[str] = []

    if l1 > 0 and abs(mirror_pct) <= 2.0:
        score += 22
        flags.append(f"estimate_mirroring ({mirror_pct:+.2f}% vs ECV)")
    if window_days <= 7:
        score += 18
        flags.append(f"compressed_window ({window_days}d)")
    if disq_rate >= 50 or n <= 1:
        score += 20
        flags.append(f"high_disqualification_or_single_bid ({disq_count} rejected, {n} opened)")
    if n >= 3 and 0 < cv_pct < 3.0:
        score += 15
        flags.append(f"tight_bid_clustering (CV {cv_pct}%)")
    if uniform_step:
        score += 15
        flags.append("uniform_cover_bid_spacing")
    if split_ids and str(tender.get("id") or "") in split_ids:
        score += 20
        flags.append("tender_splitting_cluster")
    if pdf_overlap:
        score += 15
        flags.append("pdf_metadata_overlap")

    return {
        "id": tender.get("id"),
        "triage_score": min(100, score),
        "l1_lakh": l1,
        "mirror_pct": mirror_pct,
        "cv_pct": cv_pct,
        "gap_ratio": gap_ratio,
        "disq_rate_pct": disq_rate,
        "flags": flags,
    }


def compute_rotation_summary(tenders: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Summarize bidder participation, L1 wins, and frequent co-bidders."""
    stats: Dict[str, Dict[str, Any]] = {}
    for t in tenders:
        bidders = [str(b).strip() for b in (t.get("bidders") or []) if str(b).strip()]
        winner = str(t.get("winner") or "").strip()
        for b in bidders:
            rec = stats.setdefault(b, {"bidder": b, "bids": 0, "wins": 0, "co": defaultdict(int)})
            rec["bids"] += 1
            if b == winner:
                rec["wins"] += 1
            for other in bidders:
                if other != b:
                    rec["co"][other] += 1

    out: List[Dict[str, Any]] = []
    for rec in stats.values():
        share = round((rec["wins"] / rec["bids"]) * 100, 1) if rec["bids"] else 0.0
        top_co = sorted(rec["co"].items(), key=lambda kv: (-kv[1], kv[0]))[:3]
        out.append({
            "bidder": rec["bidder"],
            "bids": rec["bids"],
            "wins": rec["wins"],
            "win_share_pct": share,
            "top_co_bidders": [{"name": k, "co_bids": v} for k, v in top_co],
        })
    out.sort(key=lambda r: (-r["bids"], -r["wins"], r["bidder"]))
    return out


def screen_batch(tenders: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Run all screening layers on a list of normalized tender dicts."""
    clusters = detect_split_clusters(tenders)
    split_ids = {tid for c in clusters for tid in c["tender_ids"]}
    scored = [score_tender(t, split_ids) for t in tenders]
    scored.sort(key=lambda r: (-r["triage_score"], str(r.get("id") or "")))
    return {
        "total_screened": len(tenders),
        "high_risk_count": sum(1 for r in scored if r["triage_score"] >= 65),
        "split_clusters": clusters,
        "rotation_summary": compute_rotation_summary(tenders),
        "ranked_tenders": scored,
    }


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 tools/screen_tenders.py <tenders.json>", file=sys.stderr)
        return 2
    data = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    tenders = data if isinstance(data, list) else data.get("tenders", [])
    print(json.dumps(screen_batch(tenders), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
