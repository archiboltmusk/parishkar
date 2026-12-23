#!/usr/bin/env python3
"""Daily automated fetch, ingest, anomaly-score, and manifest builder for Parishkar Radar.

Reads:
  - data/radar-sources.json (explicit public non-CAPTCHA HTML/JSON/CSV URLs)
  - data/radar-inbox/ (optional manually saved HTML/JSON/CSV exports from CAPTCHA portals)

Follows Parishkar's strict source policy:
  - Single polite GET per configured URL (via tender_parse.fetch).
  - Refuses CAPTCHAs and non-200 responses cleanly (logged in fetch_log, never bypassed).
  - Never invents data or attaches accusatory labels.
  - Preserves previous verified records if a source fails temporarily.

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
    import radar_anomaly as ra
    import radar_ingest as ri
    import radar_safety as rs
    import tender_parse as tp
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_anomaly as ra
    import radar_ingest as ri
    import radar_safety as rs
    import tender_parse as tp


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def run_daily_pipeline(
    sources_path: Path,
    out_report: Path,
    out_manifest: Path,
    base_dir: Path,
) -> Dict[str, Any]:
    cfg = json.loads(sources_path.read_text(encoding="utf-8"))
    sources = cfg.get("sources") or []
    inbox_dir = base_dir / str(cfg.get("inbox_dir") or "data/radar-inbox")

    tenders: List[Dict[str, Any]] = []
    entities: List[Dict[str, Any]] = []
    audits: List[Dict[str, Any]] = []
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
                tenders.extend(rows)
                fetch_log.append({"source": name, "url": url, "status": "ok", "count": len(rows)})
            elif kind == "json":
                parsed = json.loads(body)
                if isinstance(parsed, list):
                    tenders.extend(parsed)
                    cnt = len(parsed)
                else:
                    tenders.extend(parsed.get("tenders") or [])
                    entities.extend(parsed.get("entities") or [])
                    audits.extend(parsed.get("audits") or [])
                    cnt = len(parsed.get("tenders") or [])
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
                    parsed = json.loads(fp.read_text(encoding="utf-8"))
                    if isinstance(parsed, list):
                        tenders.extend(parsed)
                        cnt = len(parsed)
                    else:
                        tenders.extend(parsed.get("tenders") or [])
                        entities.extend(parsed.get("entities") or [])
                        audits.extend(parsed.get("audits") or [])
                        cnt = len(parsed.get("tenders") or [])
                    fetch_log.append({"source": fp.name, "kind": "inbox_json", "status": "ok", "count": cnt})
                elif suf in (".html", ".htm"):
                    rows = ri.ingest_html_tender_page(
                        fp.read_text(encoding="utf-8", errors="replace"),
                        source_url=f"inbox:{fp.name}",
                        fetched_at=fetched_at,
                    )
                    tenders.extend(rows)
                    fetch_log.append({"source": fp.name, "kind": "inbox_html", "status": "ok", "count": len(rows)})
                elif suf == ".csv":
                    rows = ri.ingest_csv_tenders(fp, source_url=f"inbox:{fp.name}")
                    tenders.extend(rows)
                    fetch_log.append({"source": fp.name, "kind": "inbox_csv", "status": "ok", "count": len(rows)})
            except Exception as ex:
                fetch_log.append({"source": fp.name, "kind": "inbox", "status": "error", "error": str(ex)[:200], "count": 0})

    feed = ri.build_unified_feed(
        tenders,
        entities=entities,
        audits=audits,
        source_label="Parishkar Daily Automated Radar",
    )
    report = ra.run_radar_engine(feed)
    report["generated_at"] = fetched_at
    report["source_label"] = (
        f"Daily automated run ({fetched_at[:10]}) · {report['total_screened']} records"
        if report["total_screened"] > 0
        else f"Daily automated run ({fetched_at[:10]}) · 0 live sources configured yet"
    )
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
    print(f"OK: radar daily run screened {report['total_screened']} tender(s), {report['high_risk_count']} high-priority.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
