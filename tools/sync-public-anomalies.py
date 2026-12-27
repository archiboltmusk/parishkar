#!/usr/bin/env python3
"""Sync objective affidavit asset-jump flags (>=100%) from places/in/anomaly_audit.json
into data/public-anomalies.json.

Preserves all manual records and all non-affidavit_asset_jump rule records.
Only emits neutral, source-linked, caveat-bearing statistical flags.
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIT_PATH = ROOT / "places" / "in" / "anomaly_audit.json"
FLAGS_PATH = ROOT / "data" / "public-anomalies.json"
MIN_PCT = 100.0
HIGH_PCT = 300.0


def _fmt_inr_crore(value) -> str:
    if value is None:
        return "n/a"
    try:
        num = float(value)
    except (TypeError, ValueError):
        return "n/a"
    if abs(num) >= 1e7:
        return f"₹{num / 1e7:.2f} Cr"
    if abs(num) >= 1e5:
        return f"₹{num / 1e5:.2f} L"
    return f"₹{num:,.0f}"


def _make_id(row: dict) -> str:
    raw = "|".join([
        str(row.get("r") or ""),
        str(row.get("s") or ""),
        str(row.get("c") or ""),
        str(row.get("n") or ""),
        str(row.get("pe") or ""),
    ])
    digest = hashlib.sha1(raw.encode("utf-8")).hexdigest()[:12]
    return f"auto-affidavit-{digest}"


def _build_record(row: dict, generated_date: str) -> dict:
    pct = float(row.get("pct") or 0.0)
    role = str(row.get("r") or "").strip() or "Representative"
    name = str(row.get("n") or "Unknown").strip()
    party = str(row.get("p") or "").strip()
    state_name = str(row.get("sn") or row.get("s") or "").strip()
    constituency = str(row.get("c") or "").strip()
    prior_el = str(row.get("pe") or "").strip()

    label_parts = [name]
    meta = [x for x in (role, party) if x]
    if meta:
        label_parts.append(f"({' / '.join(meta)})")
    subject_label = " ".join(label_parts)

    prior_txt = _fmt_inr_crore(row.get("pa"))
    curr_txt = _fmt_inr_crore(row.get("a"))
    delta_txt = _fmt_inr_crore(row.get("d"))
    metric_summary = (
        f"Declared assets {prior_txt} ({prior_el or 'prior election'}) → {curr_txt} "
        f"({pct:+.1f}%, Δ {delta_txt})."
    )

    return {
        "id": _make_id(row),
        "rule_id": "affidavit_asset_jump",
        "leakage_stage": "policy",
        "neutral_status": "Needs explanation" if pct >= HIGH_PCT else "Pending review",
        "subject_label": subject_label,
        "geography_type": "constituency",
        "state": state_name,
        "district": constituency,
        "lat": None,
        "lng": None,
        "metric_summary": metric_summary,
        "source_title": f"Election affidavit comparison ({prior_el or 'prior'} vs latest)" if prior_el else "Election affidavit comparison",
        "source_url": str(row.get("u") or "").strip(),
        "filing_date": generated_date,
        "caveat": (
            "Self-declared affidavit figures only. Increases may reflect property revaluation, "
            "inheritance, spouse or business income, or disclosure changes and do not indicate wrongdoing."
        ),
    }


def main() -> int:
    if not AUDIT_PATH.exists():
        print(f"Input missing: {AUDIT_PATH}")
        return 1
    if not FLAGS_PATH.exists():
        print(f"Target missing: {FLAGS_PATH}")
        return 1

    audit = json.loads(AUDIT_PATH.read_text(encoding="utf-8"))
    flags = json.loads(FLAGS_PATH.read_text(encoding="utf-8"))

    generated = str(audit.get("generated") or dt.date.today().isoformat())
    rows = audit.get("rows") or []

    preserved = [
        rec for rec in (flags.get("records") or [])
        if not (isinstance(rec, dict) and str(rec.get("id") or "").startswith("auto-affidavit-"))
    ]

    flagged_rows = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        pct = row.get("pct")
        if pct is None:
            continue
        try:
            pct_val = float(pct)
        except (TypeError, ValueError):
            continue
        if pct_val >= MIN_PCT:
            flagged_rows.append((pct_val, row))

    flagged_rows.sort(key=lambda item: -item[0])
    synced = [_build_record(row, generated) for _, row in flagged_rows]

    flags["updated"] = dt.date.today().isoformat()
    flags["records"] = preserved + synced

    FLAGS_PATH.write_text(json.dumps(flags, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"Synced {len(synced)} affidavit_asset_jump rows (>={int(MIN_PCT)}%), "
        f"preserved {len(preserved)} existing record(s) -> {FLAGS_PATH.relative_to(ROOT)}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
