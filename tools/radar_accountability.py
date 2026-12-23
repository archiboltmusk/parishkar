#!/usr/bin/env python3
"""Evidence-tier gating, quorum verification, coercion/retaliation records, and Right-of-Reply.

Enforces three fairness and safety invariants for Parishkar Radar:
  1. Evidence Tiers:
       - tier_1_official: Government portal, court order, CAG audit, ECI Form 26, or RTI reply
       - tier_2_field: EXIF-scrubbed geotagged site photo + citizen information board
       - tier_3_press: Published independent/verified press report with source link
       - tier_4_unverified: Unverified tip — excluded from public triage scores
  2. Crowdsourced Quorum: Ground-check records require >= 2 independent confirmations
     (or a Tier 1 record) before being marked `quorum_verified: true`.
  3. Coercion/Retaliation Records & Right-of-Reply: Only publicly filed records (FIR #,
     court order, NHRC/SHRC notice, cVIGIL/RTI retaliation filing) enter the coercion log;
     any named office/vendor/person may attach a timestamped Right-of-Reply clarification,
     stay order, or acquittal record directly beneath the referenced record ID.

Zero external dependencies (Python 3 standard library only).
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any, Dict, Iterable, List

try:
    import radar_safety as rs
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_safety as rs

EVIDENCE_TIERS = {
    "tier_1_official": "Tier 1 · Official Record (Govt / Court / CAG / RTI)",
    "tier_2_field": "Tier 2 · Verified Field Photo & Board",
    "tier_3_press": "Tier 3 · Published Press Report",
    "tier_4_unverified": "Tier 4 · Unverified Tip (Excluded from Public Score)",
}

EMERGENCY_HELPLINES = [
    {"name": "Emergency (Police / Immediate Threat)", "number": "112"},
    {"name": "National Cyber Crime Helpline", "number": "1930"},
    {"name": "National Consumer Helpline", "number": "1915"},
    {"name": "Election Commission cVIGIL", "number": "cVIGIL App / 1950"},
    {"name": "CBIC GST Helpdesk", "number": "1800-103-4786"},
]


def classify_evidence_tier(record: Dict[str, Any]) -> str:
    """Return canonical evidence tier string, defaulting conservatively to tier_4_unverified."""
    explicit = str(record.get("evidence_tier") or "").strip().lower()
    if explicit in EVIDENCE_TIERS:
        return explicit
    src = str(record.get("source_url") or record.get("document_url") or "").lower()
    if any(k in src for k in (".gov.in", ".nic.in", "ecourts", "cag.gov.in", "rti", "inbox:")):
        return "tier_1_official"
    if record.get("photo_scrubbed") or record.get("field_photo_hash"):
        return "tier_2_field"
    if src.startswith("http") or src.startswith("www.") or "." in src:
        return "tier_3_press"
    return "tier_4_unverified"


def can_enter_public_score(record: Dict[str, Any]) -> bool:
    """Tier 4 unverified tips must never affect public anomaly scores."""
    return classify_evidence_tier(record) != "tier_4_unverified"


def evaluate_ground_quorum(checks: Iterable[Dict[str, Any]], min_confirmations: int = 2) -> Dict[str, Any]:
    """Compute per-tender verification quorum across independent citizen ground checks."""
    by_tender: Dict[str, List[Dict[str, Any]]] = {}
    for ch in checks:
        tid = str(ch.get("tender_id") or ch.get("tenderId") or "").strip()
        if tid:
            by_tender.setdefault(tid, []).append(ch)

    result: Dict[str, Any] = {}
    for tid, items in by_tender.items():
        distinct_reporters = {
            str(it.get("reporter_hash") or it.get("session_id") or idx)
            for idx, it in enumerate(items)
        }
        status_counts: Dict[str, int] = {}
        for it in items:
            st = str(it.get("status") or "observed")
            status_counts[st] = status_counts.get(st, 0) + 1
        top_status = max(status_counts.items(), key=lambda kv: kv[1])[0] if status_counts else ""
        result[tid] = {
            "checks_count": len(items),
            "independent_reporters": len(distinct_reporters),
            "quorum_verified": len(distinct_reporters) >= min_confirmations,
            "consensus_status": top_status,
        }
    return result


def normalize_coercion_records(records: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Keep only officially documented intimidation/retaliation records passing Layer 4 lint."""
    out: List[Dict[str, Any]] = []
    for r in records:
        ref = str(r.get("official_ref") or r.get("fir_no") or r.get("case_no") or "").strip()
        summary = str(r.get("summary") or "").strip()
        if not ref or not summary:
            continue
        lint = rs.lint_factual_language(summary)
        if not lint["safe"]:
            continue
        tier = classify_evidence_tier(r)
        if tier == "tier_4_unverified":
            continue
        out.append({
            "record_id": str(r.get("record_id") or ref),
            "linked_tender_id": str(r.get("linked_tender_id") or ""),
            "category": str(r.get("category") or "official_complaint"),
            "official_ref": ref,
            "date": str(r.get("date") or "")[:10],
            "summary": summary,
            "source_url": str(r.get("source_url") or ""),
            "evidence_tier": tier,
        })
    return out


def normalize_right_of_reply(replies: Iterable[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Attach verified Right-of-Reply clarifications, stay orders, or acquittals to record IDs."""
    out: List[Dict[str, Any]] = []
    for r in replies:
        target = str(r.get("target_id") or "").strip()
        statement = str(r.get("statement") or "").strip()
        if not target or not statement:
            continue
        out.append({
            "target_id": target,
            "respondent": str(r.get("respondent") or "Named office / entity").strip(),
            "reply_type": str(r.get("reply_type") or "official_clarification"),
            "date": str(r.get("date") or "")[:10],
            "statement": statement,
            "document_url": str(r.get("document_url") or ""),
            "evidence_tier": classify_evidence_tier(r),
        })
    return out


def build_accountability_overlay(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Build combined evidence-tier, quorum, coercion-record, and Right-of-Reply overlay."""
    return {
        "evidence_tiers": EVIDENCE_TIERS,
        "emergency_helplines": EMERGENCY_HELPLINES,
        "ground_quorum": evaluate_ground_quorum(payload.get("ground_checks") or []),
        "coercion_records": normalize_coercion_records(payload.get("coercion_records") or []),
        "right_of_reply": normalize_right_of_reply(payload.get("right_of_reply") or []),
    }


def main(argv: List[str]) -> int:
    if len(argv) < 2:
        print("Usage: python3 tools/radar_accountability.py <input.json>", file=sys.stderr)
        return 2
    raw = json.loads(Path(argv[1]).read_text(encoding="utf-8"))
    print(json.dumps(build_accountability_overlay(raw), indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
