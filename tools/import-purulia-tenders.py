#!/usr/bin/env python3
"""Import publicly verified Purulia tender / work-order exports (CSV or JSON) into:
  - places/purulia_contractors.json (entries require non-empty source_url)
  - data/ward-contractors.json (grouped by area_id)
  - data/tenders-latest.json (input for tools/screen_tenders.py)

Usage:
  python3 tools/import-purulia-tenders.py path/to/verified_export.csv
  python3 tools/import-purulia-tenders.py path/to/verified_export.json
"""

from __future__ import annotations

import csv
import datetime as dt
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONTRACTORS_PATH = ROOT / "places" / "purulia_contractors.json"
WARD_PATH = ROOT / "data" / "ward-contractors.json"
TENDERS_OUT = ROOT / "data" / "tenders-latest.json"


def _load_rows(input_path: Path) -> list[dict]:
    if input_path.suffix.lower() == ".csv":
        with input_path.open(encoding="utf-8-sig", newline="") as f:
            return list(csv.DictReader(f))
    data = json.loads(input_path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for key in ("entries", "tenders", "rows", "items"):
            if isinstance(data.get(key), list):
                return data[key]
    raise ValueError(f"Unsupported input structure in {input_path}")


def _row_id(row: dict) -> str:
    basis = "|".join([
        str(row.get("tender_id") or row.get("work_id") or ""),
        str(row.get("area_id") or row.get("block") or row.get("ward") or ""),
        str(row.get("name") or row.get("contractor") or ""),
        str(row.get("source_url") or ""),
    ])
    return hashlib.sha1(basis.encode("utf-8")).hexdigest()[:12]


def _clean_row(raw: dict) -> dict | None:
    source_url = str(raw.get("source_url") or "").strip()
    if not source_url:
        return None
    name = str(raw.get("name") or raw.get("contractor") or "").strip()
    if not name:
        return None
    area_id = str(raw.get("area_id") or raw.get("ward") or raw.get("block") or "purulia-district").strip()
    return {
        "id": _row_id(raw),
        "area_id": area_id,
        "name": name,
        "scope": str(raw.get("scope") or raw.get("work_title") or "").strip(),
        "gst_or_reg_id": str(raw.get("gst_or_reg_id") or "").strip() or None,
        "tender_value_inr": raw.get("tender_value_inr") or raw.get("awarded_inr") or None,
        "sanction_date": str(raw.get("sanction_date") or "").strip() or None,
        "completion_date": str(raw.get("completion_date") or "").strip() or None,
        "bill_submitted_date": str(raw.get("bill_submitted_date") or "").strip() or None,
        "bill_paid_date": str(raw.get("bill_paid_date") or "").strip() or None,
        "warranty_months": raw.get("warranty_months") or None,
        "dlp_end_date": str(raw.get("dlp_end_date") or "").strip() or None,
        "paperwork_status": str(raw.get("paperwork_status") or "").strip() or None,
        "outcome_verified": raw.get("outcome_verified"),
        "survived_first_monsoon": raw.get("survived_first_monsoon"),
        "service_delivered": raw.get("service_delivered"),
        "outcome_check_date": str(raw.get("outcome_check_date") or "").strip() or None,
        "outcome_check_note": str(raw.get("outcome_check_note") or "").strip() or None,
        "source_url": source_url,
    }


def main() -> int:
    if len(sys.argv) < 2:
        print("Usage: python3 tools/import-purulia-tenders.py <export.csv|export.json>")
        return 2
    input_path = Path(sys.argv[1]).expanduser().resolve()
    if not input_path.exists():
        print(f"Input not found: {input_path}")
        return 1

    raw_rows = _load_rows(input_path)
    today = dt.date.today().isoformat()

    contractors = json.loads(CONTRACTORS_PATH.read_text(encoding="utf-8"))
    ward_data = json.loads(WARD_PATH.read_text(encoding="utf-8"))

    existing_ids = {e.get("id") for e in (contractors.get("entries") or []) if isinstance(e, dict)}
    areas = ward_data.setdefault("areas", {})

    accepted = []
    skipped = 0
    dupes = 0
    for r in raw_rows:
        cleaned = _clean_row(r) if isinstance(r, dict) else None
        if not cleaned:
            skipped += 1
            continue
        if cleaned["id"] in existing_ids:
            dupes += 1
            continue
        existing_ids.add(cleaned["id"])
        accepted.append(cleaned)
        contractors.setdefault("entries", []).append(cleaned)
        areas.setdefault(cleaned["area_id"], []).append({k: v for k, v in cleaned.items() if k != "area_id"})

    if accepted:
        ward_data["updated_at"] = today
        CONTRACTORS_PATH.write_text(json.dumps(contractors, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        WARD_PATH.write_text(json.dumps(ward_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        TENDERS_OUT.write_text(json.dumps({"updated": today, "tenders": accepted}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Imported {len(accepted)} verified row(s); skipped {skipped} missing source_url/name; {dupes} duplicate(s).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
