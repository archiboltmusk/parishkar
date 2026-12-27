#!/usr/bin/env python3
"""Compute per-area vendor award concentration (share % and HHI) from ward-contractors.json.

Outputs data/vendor-concentration.json with neutral, math-only concentration metrics.
Does not infer wrongdoing; high HHI can reflect small markets, specialized works, or
incomplete data entry.
"""

from __future__ import annotations

import datetime as dt
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INPUT_PATH = ROOT / "data" / "ward-contractors.json"
OUTPUT_PATH = ROOT / "data" / "vendor-concentration.json"


def _vendor_key(entry: dict) -> str:
    reg = str(entry.get("gst_or_reg_id") or "").strip().upper()
    if reg:
        return reg
    return str(entry.get("name") or "unknown").strip().lower()


def _parse_value(raw) -> float:
    if raw is None or raw == "":
        return 0.0
    try:
        return max(0.0, float(str(raw).replace(",", "").strip()))
    except ValueError:
        return 0.0


def build_concentration(data: dict) -> dict:
    areas_raw = data.get("areas") or {}
    area_reports = []
    overall_totals: dict[str, dict] = defaultdict(lambda: {"label": "", "count": 0, "value_inr": 0.0})

    for area_id, entries in sorted(areas_raw.items()):
        if not isinstance(entries, list) or not entries:
            continue
        by_vendor: dict[str, dict] = defaultdict(lambda: {"label": "", "reg_id": "", "count": 0, "value_inr": 0.0})
        total_value = 0.0
        total_count = 0

        for entry in entries:
            if not isinstance(entry, dict):
                continue
            key = _vendor_key(entry)
            label = str(entry.get("name") or key).strip()
            reg_id = str(entry.get("gst_or_reg_id") or "").strip()
            val = _parse_value(entry.get("tender_value_inr"))

            rec = by_vendor[key]
            if not rec["label"]:
                rec["label"] = label
            if not rec["reg_id"] and reg_id:
                rec["reg_id"] = reg_id
            rec["count"] += 1
            rec["value_inr"] += val

            ov = overall_totals[key]
            if not ov["label"]:
                ov["label"] = label
            ov["count"] += 1
            ov["value_inr"] += val

            total_value += val
            total_count += 1

        if total_count == 0:
            continue

        use_value = total_value > 0
        denom = total_value if use_value else float(total_count)
        vendors_out = []
        hhi = 0.0
        for rec in by_vendor.values():
            basis = rec["value_inr"] if use_value else float(rec["count"])
            share_pct = round((basis / denom) * 100.0, 2) if denom > 0 else 0.0
            hhi += share_pct * share_pct
            vendors_out.append({
                "name": rec["label"],
                "gst_or_reg_id": rec["reg_id"] or None,
                "contracts": rec["count"],
                "value_inr": round(rec["value_inr"], 2),
                "share_pct": share_pct,
            })

        vendors_out.sort(key=lambda x: (-x["share_pct"], -x["contracts"], x["name"].lower()))
        top_share = vendors_out[0]["share_pct"] if vendors_out else 0.0
        hhi_rounded = round(hhi, 1)
        level = "low"
        if hhi_rounded >= 2500:
            level = "high"
        elif hhi_rounded >= 1500:
            level = "moderate"

        area_reports.append({
            "area_id": area_id,
            "contracts": total_count,
            "unique_vendors": len(vendors_out),
            "basis": "tender_value_inr" if use_value else "contract_count",
            "total_value_inr": round(total_value, 2),
            "top_vendor_share_pct": top_share,
            "hhi": hhi_rounded,
            "concentration_band": level,
            "vendors": vendors_out,
        })

    area_reports.sort(key=lambda x: (-x["hhi"], -x["contracts"], x["area_id"]))
    return {
        "schema_version": 1,
        "updated": dt.date.today().isoformat(),
        "source": "data/ward-contractors.json",
        "methodology": (
            "Herfindahl-Hirschman Index (HHI, 0-10000) computed from each vendor's share (%) "
            "of total awarded tender value (or contract count when values are absent) per area. "
            "Bands: <1500 low, 1500-2499 moderate, >=2500 high. Neutral statistical check only."
        ),
        "totals": {
            "areas_analyzed": len(area_reports),
            "unique_vendors": len(overall_totals),
            "contracts": sum(a["contracts"] for a in area_reports),
            "high_concentration_areas": sum(1 for a in area_reports if a["concentration_band"] == "high"),
        },
        "areas": area_reports,
    }


def main() -> int:
    if not INPUT_PATH.exists():
        print(f"Input missing: {INPUT_PATH}")
        return 1
    with INPUT_PATH.open(encoding="utf-8") as f:
        source_data = json.load(f)
    result = build_concentration(source_data)
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    t = result["totals"]
    print(
        f"Wrote {OUTPUT_PATH.relative_to(ROOT)}: "
        f"{t['areas_analyzed']} areas, {t['contracts']} contracts, {t['unique_vendors']} vendors"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
