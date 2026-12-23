#!/usr/bin/env python3
"""Insider-timing and tender corrigendum edit tracker for Parishkar Radar.

Flags strictly factual timing anomalies from public records:
  1. Newly incorporated companies winning contracts within `new_entity_days` (default 90d)
     of incorporation.
  2. Land/asset events registered shortly before a public tender or notification date
     (pre-announcement proximity within `pre_notice_days`, default 60d).
  3. Tender corrigendums (post-publication edits to eligibility or closing date) that
     leave fewer than `min_remaining_days` (default 3d) before submission closes.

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


def detect_timing_and_corrigendum_alerts(
    tenders: Iterable[Dict[str, Any]],
    entities: Iterable[Dict[str, Any]] = (),
    corrigendums: Iterable[Dict[str, Any]] = (),
    pre_events: Iterable[Dict[str, Any]] = (),
    new_entity_days: int = 90,
    pre_notice_days: int = 60,
    min_remaining_days: int = 3,
) -> List[Dict[str, Any]]:
    """Return factual timing and corrigendum-edit alerts sorted by severity."""
    entity_inc: Dict[str, Dict[str, Any]] = {}
    for e in entities:
        ek = ri.normalize_entity(e.get("name") or e.get("entity_name"))
        if ek:
            entity_inc[ek] = e

    tender_map: Dict[str, Dict[str, Any]] = {}
    alerts: List[Dict[str, Any]] = []

    for t in tenders:
        tid = str(t.get("id") or "").strip()
        if tid:
            tender_map[tid] = t
        pub_dt = _parse_date(t.get("published_date"))
        wkey = ri.normalize_entity(t.get("winner"))
        if pub_dt and wkey and wkey in entity_inc:
            inc_dt = _parse_date(entity_inc[wkey].get("incorporation_date"))
            if inc_dt:
                age_days = (pub_dt - inc_dt).days
                if 0 <= age_days <= new_entity_days:
                    alerts.append({
                        "alert_type": "newly_incorporated_winner",
                        "tender_id": tid,
                        "entity_name": str(t.get("winner") or ""),
                        "days": age_days,
                        "summary": f"Winner {t.get('winner')} was incorporated {age_days} day(s) before tender {tid} was published.",
                        "evidence_tier": "tier_1_official",
                    })

    for ev in pre_events:
        tid = str(ev.get("tender_id") or ev.get("notification_id") or "").strip()
        ev_dt = _parse_date(ev.get("event_date"))
        notice_dt = _parse_date(ev.get("notification_date")) or (
            _parse_date(tender_map[tid].get("published_date")) if tid in tender_map else None
        )
        if ev_dt and notice_dt:
            before_days = (notice_dt - ev_dt).days
            if 0 <= before_days <= pre_notice_days:
                alerts.append({
                    "alert_type": "pre_announcement_event",
                    "tender_id": tid,
                    "entity_name": str(ev.get("entity_name") or ""),
                    "days": before_days,
                    "summary": (
                        f"Public record '{ev.get('event_type') or 'event'}' dated {ev_dt.strftime('%Y-%m-%d')} "
                        f"occurred {before_days} day(s) before notification {tid}."
                    ),
                    "source_url": str(ev.get("source_url") or ""),
                    "evidence_tier": "tier_1_official",
                })

    for cor in corrigendums:
        tid = str(cor.get("tender_id") or "").strip()
        edit_dt = _parse_date(cor.get("edit_date"))
        close_dt = _parse_date(cor.get("new_closing_date")) or (
            _parse_date(tender_map[tid].get("closing_date")) if tid in tender_map else None
        )
        if edit_dt and close_dt:
            remaining = (close_dt - edit_dt).days
            if remaining <= min_remaining_days:
                alerts.append({
                    "alert_type": "last_hour_corrigendum",
                    "tender_id": tid,
                    "clause_changed": str(cor.get("clause_changed") or "unspecified"),
                    "days": remaining,
                    "summary": (
                        f"Corrigendum on {tid} edited '{cor.get('clause_changed') or 'clause'}' "
                        f"with {remaining} day(s) remaining before closing ({close_dt.strftime('%Y-%m-%d')})."
                    ),
                    "source_url": str(cor.get("source_url") or ""),
                    "evidence_tier": "tier_1_official",
                })

    alerts.sort(key=lambda a: (a["days"], a["alert_type"], a["tender_id"]))
    return alerts


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 tools/radar_timing.py <input.json>", file=sys.stderr)
        return 2
    raw = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    out = detect_timing_and_corrigendum_alerts(
        raw.get("tenders") or [],
        entities=raw.get("entities") or [],
        corrigendums=raw.get("corrigendums") or [],
        pre_events=raw.get("pre_events") or [],
    )
    print(json.dumps({"timing_alerts": out}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
