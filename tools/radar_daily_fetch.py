#!/usr/bin/env python3
"""Daily automated fetch, ingest, multi-module scoring, and manifest builder for Parishkar Radar.

Reads:
  - data/radar-sources.json (explicit public non-CAPTCHA HTML/JSON URLs)
  - data/radar-inbox/ (optional saved HTML/JSON/CSV exports from CAPTCHA portals)

Runs all accountability engines automatically every day:
  1. radar_ingest.py          (normalization, dedup, SHA-256 fingerprints)
  2. radar_anomaly.py         (0-100 factual scores, NLP specs, entity graph, outliers)
  3. radar_affidavit_diff.py  (party-blind Form 26 diffs & conflict-of-interest timelines)
  4. radar_timing.py          (new entities, pre-announcement events, last-hour corrigendums)
  5. radar_accountability.py  (evidence-tier gating, quorum, coercion records, Right-of-Reply)
  6. radar_safety.py          (SHA-256 snapshot manifest for mirroring)

Writes:
  - data/radar-latest-report.json
  - data/radar-latest-manifest.json
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

try:
    import radar_accountability as rac
    import radar_affidavit_diff as rad
    import radar_anomaly as ra
    import radar_ingest as ri
    import radar_official_feeds as rof
    import radar_safety as rs
    import radar_timing as rt
    import tender_parse as tp
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_accountability as rac
    import radar_affidavit_diff as rad
    import radar_anomaly as ra
    import radar_ingest as ri
    import radar_official_feeds as rof
    import radar_safety as rs
    import radar_timing as rt
    import tender_parse as tp


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _extend_from_obj(parsed: Any, buckets: Dict[str, List[Dict[str, Any]]]) -> int:
    if isinstance(parsed, list):
        buckets["tenders"].extend(parsed)
        return len(parsed)
    for key in buckets:
        vals = parsed.get(key)
        if isinstance(vals, list):
            buckets[key].extend(vals)
    return len(parsed.get("tenders") or [])


def run_daily_pipeline(
    sources_path: Path,
    out_report: Path,
    out_manifest: Path,
    base_dir: Path,
) -> Dict[str, Any]:
    cfg = json.loads(sources_path.read_text(encoding="utf-8"))
    sources = cfg.get("sources") or []
    inbox_dir = base_dir / str(cfg.get("inbox_dir") or "data/radar-inbox")

    buckets: Dict[str, List[Dict[str, Any]]] = {
        "tenders": [],
        "entities": [],
        "audits": [],
        "affidavits": [],
        "disclosures": [],
        "corrigendums": [],
        "pre_events": [],
        "ground_checks": [],
        "coercion_records": [],
        "right_of_reply": [],
    }
    fetch_log: List[Dict[str, Any]] = []
    fetched_at = utc_now_iso()

    # 1. Fetch explicit public non-CAPTCHA URLs
    for src in sources:
        url = str(src.get("url") or "").strip()
        kind = str(src.get("kind") or "html").lower()
        name = str(src.get("name") or url)
        if not url or not src.get("enabled", True):
            continue
        try:
            body = tp.fetch(url)
            if kind == "html":
                rows = ri.ingest_html_tender_page(body, source_url=url, fetched_at=fetched_at)
                buckets["tenders"].extend(rows)
                fetch_log.append({"source": name, "url": url, "status": "ok", "count": len(rows)})
            elif kind == "json":
                cnt = _extend_from_obj(json.loads(body), buckets)
                fetch_log.append({"source": name, "url": url, "status": "ok", "count": cnt})
            else:
                fetch_log.append({"source": name, "url": url, "status": "skipped_unknown_kind", "count": 0})
        except Exception as ex:
            fetch_log.append({"source": name, "url": url, "status": "refused_or_error", "error": str(ex)[:200], "count": 0})

    # 2. Ingest optional saved HTML/JSON/CSV files from inbox_dir (for CAPTCHA portals)
    if inbox_dir.is_dir():
        for fp in sorted(inbox_dir.iterdir()):
            if not fp.is_file():
                continue
            suf = fp.suffix.lower()
            try:
                if suf == ".json":
                    cnt = _extend_from_obj(json.loads(fp.read_text(encoding="utf-8")), buckets)
                    fetch_log.append({"source": fp.name, "kind": "inbox_json", "status": "ok", "count": cnt})
                elif suf in (".html", ".htm"):
                    rows = ri.ingest_html_tender_page(
                        fp.read_text(encoding="utf-8", errors="replace"),
                        source_url=f"inbox:{fp.name}",
                        fetched_at=fetched_at,
                    )
                    buckets["tenders"].extend(rows)
                    fetch_log.append({"source": fp.name, "kind": "inbox_html", "status": "ok", "count": len(rows)})
                elif suf == ".csv":
                    rows = ri.ingest_csv_tenders(fp, source_url=f"inbox:{fp.name}")
                    buckets["tenders"].extend(rows)
                    fetch_log.append({"source": fp.name, "kind": "inbox_csv", "status": "ok", "count": len(rows)})
            except Exception as ex:
                fetch_log.append({"source": fp.name, "kind": "inbox", "status": "error", "error": str(ex)[:200], "count": 0})

    # Exclude Tier-4 unverified tips from public scoring
    verified_tenders = [t for t in buckets["tenders"] if rac.can_enter_public_score(t)]
    feed = ri.build_unified_feed(
        verified_tenders,
        entities=buckets["entities"],
        audits=buckets["audits"],
        source_label="Parishkar Daily Automated Radar",
    )
    report = ra.run_radar_engine(feed)
    for row in report["ranked_tenders"]:
        row["evidence_tier"] = rac.classify_evidence_tier(row)

    report["affidavit_diffs"] = rad.compute_all_affidavit_diffs(buckets["affidavits"])
    report["conflict_timelines"] = rad.link_conflicts_of_interest(
        buckets["disclosures"], feed["tenders"]
    )
    report["timing_alerts"] = rt.detect_timing_and_corrigendum_alerts(
        feed["tenders"],
        entities=feed["entities"],
        corrigendums=buckets["corrigendums"],
        pre_events=buckets["pre_events"],
    )
    report["accountability"] = rac.build_accountability_overlay({
        "ground_checks": buckets["ground_checks"],
        "coercion_records": buckets["coercion_records"],
        "right_of_reply": buckets["right_of_reply"],
    })
    report["generated_at"] = fetched_at
    report["source_label"] = (
        f"Daily automated run ({fetched_at[:10]}) · {report['total_screened']} records"
        if report["total_screened"] > 0
        else f"Daily automated run ({fetched_at[:10]}) · 0 live sources configured yet"
    )
    official_feeds = cfg.get("official_feeds") or []
    if official_feeds:
        off_res = rof.fetch_official_feeds(official_feeds, only_matched=True)
        report["official_notices"] = off_res["notices"]
        report["official_feed_log"] = off_res["fetch_log"]
    else:
        report["official_notices"] = []
        report["official_feed_log"] = []
    report["fetch_log"] = fetch_log
    report["feed_hash"] = feed["feed_hash"]

    out_report.parent.mkdir(parents=True, exist_ok=True)
    out_report.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    manifest = rs.build_snapshot_manifest([out_report], base_dir=base_dir)
    out_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    return report


def main(argv: List[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Run daily Parishkar Radar ingestion & scoring pipeline.")
    ap.add_argument("--sources", default="data/radar-sources.json")
    ap.add_argument("--out-report", default="data/radar-latest-report.json")
    ap.add_argument("--out-manifest", default="data/radar-latest-manifest.json")
    args = ap.parse_args(argv)

    base = Path.cwd()
    report = run_daily_pipeline(
        sources_path=base / args.sources,
        out_report=base / args.out_report,
        out_manifest=base / args.out_manifest,
        base_dir=base,
    )
    print(
        f"OK: radar daily run screened {report['total_screened']} tender(s), "
        f"{report['high_risk_count']} high-priority, "
        f"{len(report['affidavit_diffs'])} affidavit diff(s), "
        f"{len(report['timing_alerts'])} timing alert(s)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
