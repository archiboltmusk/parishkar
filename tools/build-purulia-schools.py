#!/usr/bin/env python3
"""Build places/purulia_schools.json from a Purulia school directory Excel export.

Usage:
  python3 tools/build-purulia-schools.py [/path/to/School_List_20260926.xlsx]

Flags objective data-hygiene issues only (never accuses wrongdoing):
  - non_11_digit_udise: UDISE code is not 11 digits
  - possible_dup_key: multiple rows share the exact same normalized (block, village, base_name)
"""

from __future__ import annotations

import datetime as dt
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_XLSX = Path("/Users/anupam/Downloads/School_List_20260926.xlsx")
OUT_PATH = ROOT / "places" / "purulia_schools.json"


def _norm_base_name(name: str) -> str:
    s = re.sub(r"[-\s]*\d{9,12}\s*$", "", str(name or "").strip())
    s = re.sub(r"\s+", " ", s).strip().lower()
    return s


def main() -> int:
    xlsx_path = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_XLSX
    if not xlsx_path.exists():
        print(f"Input not found: {xlsx_path}")
        return 1

    wb = openpyxl.load_workbook(xlsx_path, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]

    rows = []
    block_counts: Counter[str] = Counter()
    dup_buckets: dict[tuple[str, str, str], list[int]] = defaultdict(list)

    for r in ws.iter_rows(min_row=9, values_only=True):
        if not r or not r[5]:
            continue
        block = str(r[2] or "").strip().upper()
        gp = str(r[3] or "").strip().upper()
        village = str(r[4] or "").strip()
        name = str(r[5] or "").strip()
        udise = re.sub(r"\.0$", "", str(r[6] or "").strip())

        idx = len(rows)
        rows.append({
            "b": block,
            "gp": gp,
            "v": village,
            "n": name,
            "u": udise,
            "f": [],
        })
        block_counts[block] += 1
        key = (block, village.lower(), _norm_base_name(name))
        dup_buckets[key].append(idx)

    wb.close()

    bad_udise = 0
    for rec in rows:
        u = rec["u"]
        if not (u.isdigit() and len(u) == 11):
            rec["f"].append("bad_udise")
            bad_udise += 1

    dup_groups = 0
    dup_rows = 0
    for indices in dup_buckets.values():
        if len(indices) > 1:
            dup_groups += 1
            for i in indices:
                rows[i]["f"].append("dup_name")
                dup_rows += 1

    # Compact empty flag lists
    for rec in rows:
        if not rec["f"]:
            del rec["f"]

    doc = {
        "schema_version": 1,
        "updated": dt.date.today().isoformat(),
        "district": "Purulia",
        "source_file": xlsx_path.name,
        "note": (
            "Purulia school directory parsed from Excel export. Flags mark objective data-hygiene "
            "checks only (non-11-digit UDISE code, or identical block/village/base-name pairs) "
            "and do not imply ghost enrollment or wrongdoing."
        ),
        "totals": {
            "schools": len(rows),
            "blocks": len(block_counts),
            "bad_udise_count": bad_udise,
            "dup_name_groups": dup_groups,
            "dup_name_rows": dup_rows,
        },
        "blocks": [
            {"name": name, "schools": count}
            for name, count in sorted(block_counts.items(), key=lambda x: (-x[1], x[0]))
        ],
        "schools": rows,
    }

    OUT_PATH.write_text(json.dumps(doc, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"Wrote {OUT_PATH.relative_to(ROOT)} ({OUT_PATH.stat().st_size:,} bytes): "
        f"{doc['totals']}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
