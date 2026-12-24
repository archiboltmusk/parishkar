#!/usr/bin/env python3
"""Build data/national-risk-index.json by combining verified repo audit snapshots:
  - places/in/anomaly_audit.json   (MyNeta/ADR sworn ECI affidavits)
  - places/in/source_coverage.json (36 states/UTs completeness & missing gaps)
  - data/radar-latest-report.json  (daily procurement/tender screening snapshot)

Safety policy: outputs verifiable statistical indicators and missing-disclosure gaps only,
labeled as patterns requiring verification / RTI follow-up — never unverified accusations.
"""
from __future__ import annotations

import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ANOMALY_PATH = ROOT / "places" / "in" / "anomaly_audit.json"
COVERAGE_PATH = ROOT / "places" / "in" / "source_coverage.json"
RADAR_PATH = ROOT / "data" / "radar-latest-report.json"
OUT_PATH = ROOT / "data" / "national-risk-index.json"

WEIGHTS = {
    "asset_jump_100pct": 0.45,
    "serious_criminal_cases": 0.35,
    "disclosure_gap_ratio": 0.20,
}

GAP_FIELDS = (
    "mplads_covered",
    "prs_covered",
    "affidavit_covered",
    "itemized_works",
)


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def build_index() -> dict:
    anomaly = load_json(ANOMALY_PATH)
    coverage = load_json(COVERAGE_PATH)
    radar = load_json(RADAR_PATH) if RADAR_PATH.exists() else {}

    cov_by_slug = {s["slug"]: s for s in coverage.get("states", []) if s.get("slug")}
    anom_by_slug = {s["slug"]: s for s in anomaly.get("states", []) if s.get("slug")}

    all_slugs = sorted(set(cov_by_slug) | set(anom_by_slug))
    rows = []

    for slug in all_slugs:
        a = anom_by_slug.get(slug, {})
        c = cov_by_slug.get(slug, {})
        name = a.get("name") or c.get("name") or slug.replace("-", " ").title()

        affidavits = int(a.get("affidavits") or 0)
        recontests = int(a.get("recontests") or 0)
        jump100 = int(a.get("jump100") or 0)
        serious = int(a.get("serious") or 0)
        with_cases = int(a.get("withCases") or 0)

        jump100_rate = round((jump100 / recontests) * 100.0, 1) if recontests > 0 else 0.0
        serious_rate = round((serious / affidavits) * 100.0, 1) if affidavits > 0 else 0.0

        missing_fields = [f for f in GAP_FIELDS if c and not c.get(f)]
        if c and int(c.get("mla_seats") or 0) == 0 and c.get("type") == "state":
            missing_fields.append("mla_seats")
        gap_ratio = round((len(missing_fields) / (len(GAP_FIELDS) + (1 if c.get("type") == "state" else 0))) * 100.0, 1) if c else 0.0

        risk_score = round(
            WEIGHTS["asset_jump_100pct"] * min(jump100_rate, 100.0)
            + WEIGHTS["serious_criminal_cases"] * min(serious_rate, 100.0)
            + WEIGHTS["disclosure_gap_ratio"] * min(gap_ratio, 100.0),
            1,
        )

        rows.append({
            "slug": slug,
            "name": name,
            "type": c.get("type", "state"),
            "risk_score": risk_score,
            "affidavits": affidavits,
            "recontests": recontests,
            "jump100": jump100,
            "jump100_rate_pct": jump100_rate,
            "serious_cases": serious,
            "serious_cases_rate_pct": serious_rate,
            "with_cases": with_cases,
            "missing_disclosure_fields": missing_fields,
            "disclosure_gap_ratio_pct": gap_ratio,
            "status_label": "pattern_requiring_verification" if (jump100 > 0 or serious > 0) else (
                "missing_disclosure_gap" if missing_fields else "baseline_ok"
            ),
        })

    rows.sort(key=lambda r: (-r["risk_score"], -r["affidavits"], r["name"]))

    inputs = {}
    for p in (ANOMALY_PATH, COVERAGE_PATH, RADAR_PATH):
        if p.exists():
            inputs[str(p.relative_to(ROOT))] = {
                "sha256": sha256_file(p),
                "bytes": p.stat().st_size,
            }

    return {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "safety_note": (
            "Indicators reflect sworn Election Commission affidavits (via MyNeta/ADR), "
            "source coverage disclosures, and automated tender-screening counts. "
            "High scores denote statistical patterns or missing disclosures requiring "
            "independent verification / RTI follow-up — not findings of guilt."
        ),
        "formula": {
            "description": "Weighted sum (0-100) of capped percentage rates.",
            "weights": WEIGHTS,
        },
        "radar_snapshot": {
            "generated_at": radar.get("generated_at"),
            "total_screened": int(radar.get("total_screened") or 0),
            "high_risk_count": int(radar.get("high_risk_count") or 0),
            "split_cluster_count": len(radar.get("split_clusters") or []),
            "timing_alert_count": len(radar.get("timing_alerts") or []),
        },
        "coverage_totals": coverage.get("totals", {}),
        "coverage_gap_counts": coverage.get("gap_counts", {}),
        "inputs": inputs,
        "state_count": len(rows),
        "states": rows,
    }


def main() -> int:
    data = build_index()
    OUT_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    top = data["states"][:3]
    summary = ", ".join(f"{r['name']} ({r['risk_score']})" for r in top)
    print(f"Wrote {OUT_PATH.relative_to(ROOT)} ({data['state_count']} states/UTs). Top pattern scores: {summary}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
