#!/usr/bin/env python3
"""Parse Purulia MPLADS 'Works Recommended.xlsx' into places/purulia_mplads_works.json.

Uses stdlib zipfile + ElementTree to avoid openpyxl stylesheet bugs on eSakshi/MPLADS exports.
Usage:
  python3 tools/build-purulia-mplads.py [/path/to/Works Recommended.xlsx]
"""

from __future__ import annotations

import datetime as dt
import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_XLSX = Path("/Users/anupam/Downloads/Works Recommended.xlsx")
OUT_PATH = ROOT / "places" / "purulia_mplads_works.json"


def _read_rows(xlsx_path: Path) -> list[list[str]]:
    ns = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
    with zipfile.ZipFile(xlsx_path) as z:
        sst: list[str] = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", ns):
                sst.append("".join(t.text or "" for t in si.findall(".//m:t", ns)))
        sheet = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
        out: list[list[str]] = []
        for r in sheet.findall(".//m:sheetData/m:row", ns):
            vals: list[str] = []
            for c in r.findall("m:c", ns):
                t = c.attrib.get("t")
                v = c.find("m:v", ns)
                is_el = c.find("m:is", ns)
                if t == "s" and v is not None:
                    vals.append(sst[int(v.text)].strip())
                elif t == "inlineStr" and is_el is not None:
                    vals.append("".join(x.text or "" for x in is_el.findall(".//m:t", ns)).strip())
                elif v is not None and v.text is not None:
                    vals.append(v.text.strip())
                else:
                    vals.append("")
            if any(vals):
                out.append(vals)
        return out


def _parse_amount(raw: str) -> float:
    cleaned = raw.replace(",", "").replace("₹", "").strip()
    try:
        return float(cleaned)
    except ValueError:
        return 0.0


def main() -> int:
    xlsx_path = Path(sys.argv[1]).expanduser() if len(sys.argv) > 1 else DEFAULT_XLSX
    if not xlsx_path.exists():
        print(f"Input not found: {xlsx_path}")
        return 1

    rows = _read_rows(xlsx_path)
    header_idx = next((i for i, r in enumerate(rows) if r and r[0].lower().startswith("sr.")), None)
    if header_idx is None:
        print("Could not find header row starting with 'Sr.'")
        return 1

    headers = [h.lower() for h in rows[header_idx]]
    works = []
    cat_counts: Counter[str] = Counter()
    cat_amounts: Counter[str] = Counter()
    mp_name = ""
    constituency = ""
    ida = ""

    band_5l = 0
    band_10l = 0

    for r in rows[header_idx + 1:]:
        if len(r) < 10:
            continue
        sr = r[0]
        if not sr.isdigit():
            continue
        category = r[1]
        work_type = r[2]
        state = r[3]
        ida_val = r[4]
        mp_val = r[5]
        const_val = r[6]
        desc = r[7]
        rec_date = r[8]
        amt = _parse_amount(r[9])

        if not mp_name and mp_val:
            mp_name = mp_val
        if not constituency and const_val:
            constituency = const_val
        if not ida and ida_val:
            ida = ida_val

        cat_counts[work_type or category] += 1
        cat_amounts[work_type or category] += amt

        if 420000 <= amt <= 500000:
            band_5l += 1
        if 880000 <= amt <= 1000000:
            band_10l += 1

        works.append({
            "sr": int(sr),
            "category": category,
            "work": work_type,
            "description": desc,
            "recommended_date": rec_date,
            "amount_inr": round(amt, 2),
        })

    works.sort(key=lambda w: (-w["amount_inr"], w["sr"]))
    total_amt = round(sum(w["amount_inr"] for w in works), 2)

    by_type = [
        {"work": k, "count": cat_counts[k], "amount_inr": round(cat_amounts[k], 2)}
        for k in sorted(cat_counts.keys(), key=lambda x: (-cat_amounts[x], -cat_counts[x]))
    ]

    doc = {
        "schema_version": 1,
        "updated": dt.date.today().isoformat(),
        "source_file": xlsx_path.name,
        "state": "West Bengal",
        "constituency": constituency or "PURULIA",
        "mp": mp_name,
        "ida": ida,
        "note": (
            "Recommended MPLADS works parsed directly from eSakshi/MPLADS export. "
            "Threshold-band counts (₹4.2–5.0L, ₹8.8–10.0L) are neutral statistical checks only."
        ),
        "totals": {
            "works": len(works),
            "total_amount_inr": total_amt,
            "total_amount_crore": round(total_amt / 1e7, 2),
            "near_5l_band": band_5l,
            "near_10l_band": band_10l,
        },
        "by_work_type": by_type,
        "works": works,
    }

    OUT_PATH.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH.relative_to(ROOT)}: {doc['totals']}")
    print("Top 5 categories:", by_type[:5])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
