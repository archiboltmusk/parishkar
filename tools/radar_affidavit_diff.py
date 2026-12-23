#!/usr/bin/env python3
"""Party-blind ECI Form 26 Affidavit Diff & Conflict-of-Interest Linker.

Applies identical deterministic rules to candidates and elected representatives
from every political party equally (no party weighting or opinionated labels).

Functions:
  - diff_affidavits(prev_row, curr_row): computes asset growth %, liability change,
    income change, and criminal-case / serious-charge delta across two elections.
  - link_conflicts_of_interest(disclosures, contracts, max_days=180): flags factual
    timeline overlaps between corporate/donor links and awarded public contracts
    or clearances within `max_days`.

Zero external dependencies (Python 3 standard library only).
"""

from __future__ import annotations

import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

try:
    import radar_ingest as ri
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_ingest as ri


def _parse_date(raw: Optional[str]) -> Optional[datetime]:
    if not raw:
        return None
    try:
        return datetime.strptime(str(raw)[:10], "%Y-%m-%d")
    except ValueError:
        return None


def _num(val: Any) -> float:
    try:
        return float(val or 0)
    except (TypeError, ValueError):
        return 0.0


def _pct_change(old: float, new: float) -> Optional[float]:
    if old <= 0:
        return None
    return round(((new - old) / old) * 100.0, 1)


def diff_affidavits(prev_row: Dict[str, Any], curr_row: Dict[str, Any]) -> Dict[str, Any]:
    """Compare two consecutive Form 26 affidavit declarations for the same person."""
    prev_assets = _num(prev_row.get("assets_inr"))
    curr_assets = _num(curr_row.get("assets_inr"))
    prev_liab = _num(prev_row.get("liabilities_inr"))
    curr_liab = _num(curr_row.get("liabilities_inr"))
    prev_cases = int(_num(prev_row.get("criminal_cases")))
    curr_cases = int(_num(curr_row.get("criminal_cases")))
    prev_serious = int(_num(prev_row.get("serious_charges")))
    curr_serious = int(_num(curr_row.get("serious_charges")))

    asset_delta = round(curr_assets - prev_assets, 2)
    asset_pct = _pct_change(prev_assets, curr_assets)
    liab_delta = round(curr_liab - prev_liab, 2)
    cases_delta = curr_cases - prev_cases
    serious_delta = curr_serious - prev_serious

    flags: List[str] = []
    if asset_pct is not None and asset_pct >= 100.0:
        flags.append(f"declared_asset_growth (+{asset_pct}% between {prev_row.get('year')} and {curr_row.get('year')})")
    if cases_delta > 0:
        flags.append(f"new_declared_cases (+{cases_delta} pending case(s))")
    if serious_delta > 0:
        flags.append(f"new_serious_charges (+{serious_delta} serious charge(s))")
    if prev_assets > 0 and curr_liab > curr_assets:
        flags.append("liabilities_exceed_declared_assets")

    return {
        "name": str(curr_row.get("name") or prev_row.get("name") or "").strip(),
        "party": str(curr_row.get("party") or "").strip(),
        "constituency": str(curr_row.get("constituency") or "").strip(),
        "from_year": str(prev_row.get("year") or ""),
        "to_year": str(curr_row.get("year") or ""),
        "assets_prev_inr": prev_assets,
        "assets_curr_inr": curr_assets,
        "asset_delta_inr": asset_delta,
        "asset_growth_pct": asset_pct,
        "liabilities_delta_inr": liab_delta,
        "criminal_cases_prev": prev_cases,
        "criminal_cases_curr": curr_cases,
        "criminal_cases_delta": cases_delta,
        "serious_charges_curr": curr_serious,
        "serious_charges_delta": serious_delta,
        "flags": flags,
        "source_prev": str(prev_row.get("source_url") or ""),
        "source_curr": str(curr_row.get("source_url") or ""),
        "evidence_tier": "tier_1_official",
    }


def compute_all_affidavit_diffs(records: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Group affidavit rows by canonical person key and diff consecutive years."""
    by_person: Dict[str, List[Dict[str, Any]]] = {}
    for row in records:
        key = ri.normalize_entity(row.get("name"))
        if not key:
            continue
        by_person.setdefault(key, []).append(row)

    diffs: List[Dict[str, Any]] = []
    for rows in by_person.values():
        rows.sort(key=lambda r: int(_num(r.get("year"))))
        for i in range(1, len(rows)):
            diffs.append(diff_affidavits(rows[i - 1], rows[i]))

    diffs.sort(key=lambda d: (-(d["asset_growth_pct"] or 0.0), -d["serious_charges_delta"], d["name"]))
    return diffs


def link_conflicts_of_interest(
    disclosures: Iterable[Dict[str, Any]],
    contracts: Iterable[Dict[str, Any]],
    max_days: int = 180,
) -> List[Dict[str, Any]]:
    """Flag factual timeline overlaps between disclosed donations/links and public awards."""
    by_entity: Dict[str, List[Dict[str, Any]]] = {}
    for d in disclosures:
        ek = ri.normalize_entity(d.get("entity_name"))
        if ek:
            by_entity.setdefault(ek, []).append(d)

    timelines: List[Dict[str, Any]] = []
    for c in contracts:
        wkey = ri.normalize_entity(c.get("winner") or c.get("entity_name"))
        award_dt = _parse_date(c.get("published_date") or c.get("award_date") or c.get("closing_date"))
        if not wkey or wkey not in by_entity:
            continue
        for d in by_entity[wkey]:
            disc_dt = _parse_date(d.get("date"))
            if award_dt and disc_dt:
                gap_days = (award_dt - disc_dt).days
                if 0 <= gap_days <= max_days:
                    timelines.append({
                        "entity_name": str(c.get("winner") or d.get("entity_name") or "").strip(),
                        "disclosure_type": str(d.get("type") or "disclosure"),
                        "disclosure_date": str(d.get("date") or "")[:10],
                        "disclosure_amount_inr": _num(d.get("amount_inr")),
                        "recipient_or_link": str(d.get("recipient") or d.get("linked_person") or "").strip(),
                        "contract_id": str(c.get("id") or ""),
                        "contract_date": award_dt.strftime("%Y-%m-%d"),
                        "contract_ecv_lakh": _num(c.get("ecv_lakh")),
                        "days_apart": gap_days,
                        "note": (
                            f"Official record timeline: {d.get('type') or 'disclosure'} dated "
                            f"{str(d.get('date') or '')[:10]} preceded contract/clearance {c.get('id') or ''} "
                            f"by {gap_days} day(s)."
                        ),
                        "source_disclosure": str(d.get("source_url") or ""),
                        "source_contract": str(c.get("source_url") or ""),
                        "evidence_tier": "tier_1_official",
                    })
    timelines.sort(key=lambda t: (t["days_apart"], -t["contract_ecv_lakh"]))
    return timelines


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 tools/radar_affidavit_diff.py <input.json>", file=sys.stderr)
        return 2
    raw = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    out = {
        "affidavit_diffs": compute_all_affidavit_diffs(raw.get("affidavits") or []),
        "conflict_timelines": link_conflicts_of_interest(
            raw.get("disclosures") or [],
            raw.get("tenders") or raw.get("contracts") or [],
        ),
    }
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
