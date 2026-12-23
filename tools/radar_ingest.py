#!/usr/bin/env python3
"""Layer 1 — Continuous Public Data Ingestion & Normalization for Parishkar Radar.

Normalizes heterogeneous public accountability records (e-procurement tenders,
corporate/vendor registry rows, audit/expenditure notices, and geo-tagged citizen
field reports) into one deduplicated, SHA-256-fingerprinted JSON dataset.

Zero external dependencies (Python 3 standard library only).
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

try:
    import tender_parse
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import tender_parse

LEGAL_SUFFIX_RE = re.compile(
    r"\b(pvt\.?|private|ltd\.?|limited|llp|inc\.?|co\.?|company|enterprises?|constructions?|infra(?:structure)?|traders?|associates?)\b",
    re.I,
)
NON_ALNUM_RE = re.compile(r"[^a-z0-9]+")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def normalize_entity(name: Optional[str]) -> str:
    """Canonical lowercase key for cross-dataset vendor/entity joins."""
    if not name:
        return ""
    cleaned = LEGAL_SUFFIX_RE.sub(" ", str(name).lower())
    return NON_ALNUM_RE.sub(" ", cleaned).strip()


def record_fingerprint(payload: Dict[str, Any]) -> str:
    """Deterministic SHA-256 fingerprint over canonical JSON representation."""
    canonical = json.dumps(payload, sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def _safe_float(val: Any, default: float = 0.0) -> float:
    if val is None or val == "":
        return default
    try:
        return float(str(val).replace(",", "").strip())
    except ValueError:
        return default


def _safe_int(val: Any, default: int = 0) -> int:
    if val is None or val == "":
        return default
    try:
        return int(float(str(val).replace(",", "").strip()))
    except ValueError:
        return default


def normalize_tender_record(raw: Dict[str, Any], source_url: str = "", fetched_at: str = "") -> Dict[str, Any]:
    """Normalize a tender row from JSON, CSV, or tender_parse.py output."""
    tid = str(raw.get("id") or raw.get("tender_id") or "").strip()
    title = str(raw.get("title") or raw.get("work_name") or "").strip()
    dept = str(raw.get("department") or raw.get("organisation") or "Unknown").strip()
    ward = str(raw.get("ward") or "").strip()
    district = str(raw.get("district") or "Purulia").strip()

    ecv_lakh = _safe_float(raw.get("ecv_lakh"), 0.0)
    if ecv_lakh == 0.0 and raw.get("value_inr"):
        ecv_lakh = round(_safe_float(raw.get("value_inr"), 0.0) / 100_000.0, 2)

    final_lakh = _safe_float(raw.get("final_lakh"), 0.0)
    bids_raw = raw.get("bids_lakh") or []
    if isinstance(bids_raw, str):
        bids_lakh = [_safe_float(x) for x in bids_raw.split(";") if x.strip()]
    else:
        bids_lakh = [_safe_float(x) for x in bids_raw if _safe_float(x) > 0]

    bidders_raw = raw.get("bidders") or []
    if isinstance(bidders_raw, str):
        bidders = [x.strip() for x in bidders_raw.split(";") if x.strip()]
    else:
        bidders = [str(x).strip() for x in bidders_raw if str(x).strip()]

    winner = str(raw.get("winner") or "").strip()
    published_date = str(raw.get("published_date") or "").strip()[:10]
    closing_date = str(raw.get("closing_date") or "").strip()[:10]
    window_days = _safe_int(raw.get("window_days"), 0)
    if window_days <= 0 and published_date and closing_date:
        try:
            d1 = datetime.strptime(published_date, "%Y-%m-%d")
            d2 = datetime.strptime(closing_date, "%Y-%m-%d")
            window_days = max(1, (d2 - d1).days)
        except ValueError:
            window_days = 14
    elif window_days <= 0:
        window_days = 14

    core = {
        "record_type": "tender",
        "id": tid,
        "title": title,
        "department": dept,
        "district": district,
        "ward": ward,
        "ecv_lakh": round(ecv_lakh, 2),
        "final_lakh": round(final_lakh, 2) if final_lakh > 0 else None,
        "published_date": published_date or None,
        "closing_date": closing_date or None,
        "window_days": window_days,
        "bids_lakh": bids_lakh,
        "bidders": bidders,
        "bidder_keys": [normalize_entity(b) for b in bidders],
        "winner": winner or None,
        "winner_key": normalize_entity(winner) or None,
        "disqualified_count": _safe_int(raw.get("disqualified_count"), 0),
        "spec_text": str(raw.get("spec_text") or "").strip(),
        "unit_price": _safe_float(raw.get("unit_price"), 0.0) or None,
        "benchmark_unit_price": _safe_float(raw.get("benchmark_unit_price"), 0.0) or None,
        "pdf_metadata_overlap": bool(raw.get("pdf_metadata_overlap", False)),
        "lat": _safe_float(raw.get("lat"), 0.0) or None,
        "lng": _safe_float(raw.get("lng"), 0.0) or None,
        "source_url": str(raw.get("source_url") or source_url).strip(),
        "fetched_at": str(raw.get("fetched_at") or fetched_at or utc_now_iso()).strip(),
    }
    core["record_hash"] = record_fingerprint(core)
    return core


def normalize_entity_record(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a corporate/vendor registry record for graph linking."""
    name = str(raw.get("name") or raw.get("vendor") or "").strip()
    directors = [str(d).strip() for d in (raw.get("directors") or []) if str(d).strip()]
    gstin = str(raw.get("gstin") or "").strip().upper()
    pan = gstin[2:12] if len(gstin) == 15 else str(raw.get("pan") or "").strip().upper()
    core = {
        "record_type": "entity",
        "name": name,
        "entity_key": normalize_entity(name),
        "directors": directors,
        "director_keys": [normalize_entity(d) for d in directors],
        "address": str(raw.get("address") or "").strip(),
        "address_key": NON_ALNUM_RE.sub(" ", str(raw.get("address") or "").lower()).strip(),
        "phone": re.sub(r"\D+", "", str(raw.get("phone") or "")),
        "gstin": gstin or None,
        "pan": pan or None,
        "incorporation_date": str(raw.get("incorporation_date") or "").strip()[:10] or None,
        "source_url": str(raw.get("source_url") or "").strip(),
    }
    core["record_hash"] = record_fingerprint(core)
    return core


def normalize_audit_record(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Normalize a CAG / state audit finding referencing a vendor or tender."""
    vendor = str(raw.get("vendor") or "").strip()
    core = {
        "record_type": "audit",
        "audit_id": str(raw.get("audit_id") or "").strip(),
        "report_title": str(raw.get("report_title") or "").strip(),
        "state": str(raw.get("state") or "").strip(),
        "year": str(raw.get("year") or "").strip(),
        "vendor": vendor,
        "vendor_key": normalize_entity(vendor),
        "finding_summary": str(raw.get("finding_summary") or "").strip(),
        "source_url": str(raw.get("source_url") or "").strip(),
    }
    core["record_hash"] = record_fingerprint(core)
    return core


def ingest_html_tender_page(html_text: str, source_url: str, fetched_at: str = "") -> List[Dict[str, Any]]:
    """Parse a saved public e-procurement HTML page via tender_parse and normalize."""
    ts = fetched_at or utc_now_iso()
    rows = tender_parse.parse_text(tender_parse.visible_text(html_text), source_url, ts)
    return [normalize_tender_record(r, source_url=source_url, fetched_at=ts) for r in rows]


def ingest_csv_tenders(csv_path: Path, source_url: str = "") -> List[Dict[str, Any]]:
    """Load tender records from a CSV export."""
    out: List[Dict[str, Any]] = []
    with csv_path.open("r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            out.append(normalize_tender_record(row, source_url=source_url))
    return out


def build_unified_feed(
    tenders: Iterable[Dict[str, Any]],
    entities: Iterable[Dict[str, Any]] = (),
    audits: Iterable[Dict[str, Any]] = (),
    source_label: str = "parishkar-radar-ingest",
) -> Dict[str, Any]:
    """Deduplicate and package normalized multi-sector records into one radar feed."""
    seen_tenders: Dict[str, Dict[str, Any]] = {}
    for t in tenders:
        norm = t if t.get("record_type") == "tender" and t.get("record_hash") else normalize_tender_record(t)
        key = norm["id"] or norm["record_hash"]
        seen_tenders[key] = norm

    seen_entities: Dict[str, Dict[str, Any]] = {}
    for e in entities:
        norm = e if e.get("record_type") == "entity" and e.get("record_hash") else normalize_entity_record(e)
        key = norm["entity_key"] or norm["record_hash"]
        seen_entities[key] = norm

    seen_audits: Dict[str, Dict[str, Any]] = {}
    for a in audits:
        norm = a if a.get("record_type") == "audit" and a.get("record_hash") else normalize_audit_record(a)
        key = norm["audit_id"] or norm["record_hash"]
        seen_audits[key] = norm

    feed = {
        "schema_version": "1.0",
        "generated_at": utc_now_iso(),
        "source_label": source_label,
        "counts": {
            "tenders": len(seen_tenders),
            "entities": len(seen_entities),
            "audits": len(seen_audits),
        },
        "tenders": list(seen_tenders.values()),
        "entities": list(seen_entities.values()),
        "audits": list(seen_audits.values()),
    }
    feed["feed_hash"] = record_fingerprint({
        "tenders": [t["record_hash"] for t in feed["tenders"]],
        "entities": [e["record_hash"] for e in feed["entities"]],
        "audits": [a["record_hash"] for a in feed["audits"]],
    })
    return feed


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="Normalize public procurement, entity, and audit records into a unified Radar JSON feed.")
    ap.add_argument("--tenders-json", help="Path to JSON file containing tender records (list or {tenders, entities, audits})")
    ap.add_argument("--tenders-html", help="Path to saved public tender HTML page")
    ap.add_argument("--tenders-csv", help="Path to tender CSV export")
    ap.add_argument("--source-url", default="", help="Source URL for HTML/CSV ingestion")
    ap.add_argument("--out", help="Optional output JSON path (defaults to stdout)")
    args = ap.parse_args(argv)

    tenders: List[Dict[str, Any]] = []
    entities: List[Dict[str, Any]] = []
    audits: List[Dict[str, Any]] = []

    if args.tenders_json:
        raw = json.loads(Path(args.tenders_json).read_text(encoding="utf-8"))
        if isinstance(raw, list):
            tenders.extend(raw)
        else:
            tenders.extend(raw.get("tenders") or [])
            entities.extend(raw.get("entities") or [])
            audits.extend(raw.get("audits") or [])
    if args.tenders_html:
        html_text = Path(args.tenders_html).read_text(encoding="utf-8", errors="replace")
        tenders.extend(ingest_html_tender_page(html_text, source_url=args.source_url))
    if args.tenders_csv:
        tenders.extend(ingest_csv_tenders(Path(args.tenders_csv), source_url=args.source_url))

    if not (args.tenders_json or args.tenders_html or args.tenders_csv):
        ap.error("Provide at least one input: --tenders-json, --tenders-html, or --tenders-csv")

    feed = build_unified_feed(tenders, entities=entities, audits=audits)
    rendered = json.dumps(feed, indent=2, ensure_ascii=False)
    if args.out:
        Path(args.out).write_text(rendered + "\n", encoding="utf-8")
    else:
        print(rendered)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
