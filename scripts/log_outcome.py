#!/usr/bin/env python3
"""Safely record a verified civic outcome into places/outcomes.json.

Usage:
  python3 scripts/log_outcome.py rti_filed --ref "SPEEDPOST-123" --note "MPLADS solar lights cluster"
  python3 scripts/log_outcome.py reply_uploaded --proof "record/rti-001.pdf"
  python3 scripts/log_outcome.py verified_fixed --proof "report-id-or-link"
"""
import argparse
import datetime
import json
from pathlib import Path

OUT_FILE = Path(__file__).resolve().parent.parent / "places" / "outcomes.json"
KEY_MAP = {
    "rti_filed": "rtis_filed",
    "reply_uploaded": "replies_uploaded",
    "verified_fixed": "verified_fixed",
}

def main():
    p = argparse.ArgumentParser(description="Append a verified outcome to places/outcomes.json")
    p.add_argument("kind", choices=sorted(KEY_MAP.keys()), help="Type of verified outcome")
    p.add_argument("--ref", default="", help="Receipt number or report ID")
    p.add_argument("--proof", default="", help="URL or repo path to scanned receipt/reply/photo")
    p.add_argument("--note", default="", help="Short factual note")
    args = p.parse_args()

    doc = json.loads(OUT_FILE.read_text(encoding="utf-8"))
    field = KEY_MAP[args.kind]
    doc[field] = int(doc.get(field, 0)) + 1
    doc["updated"] = datetime.date.today().isoformat()
    entries = doc.setdefault("entries", [])
    entries.append({
        "date": doc["updated"],
        "kind": args.kind,
        "ref": args.ref,
        "proof": args.proof,
        "note": args.note,
    })
    OUT_FILE.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Recorded {args.kind} -> {field}={doc[field]} (updated {doc['updated']})")

if __name__ == "__main__":
    main()
