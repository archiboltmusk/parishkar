#!/usr/bin/env python3
"""Track SHA-256 hashes and row counts of public accountability JSON feeds.

Detects silent deletions, sudden feed shrinkage (>20% drop), or missing files
compared against the stored baseline in data/feed-integrity.json.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE_PATH = ROOT / "data" / "feed-integrity.json"

TRACKED_FEEDS = [
    ("data/official-fees.json", "fees"),
    ("data/public-anomalies.json", "records"),
    ("data/ward-contractors.json", "areas"),
    ("data/vendor-concentration.json", "areas"),
    ("places/in/anomaly_audit.json", None),
    ("places/in/tenure_ledger.json", "desks"),
]

SHRINK_THRESHOLD = 0.20


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _count_rows(data, key: str | None) -> int:
    if isinstance(data, list):
        return len(data)
    if not isinstance(data, dict):
        return 0
    if key and key in data:
        val = data[key]
        if isinstance(val, (list, dict)):
            return len(val)
    for fallback in ("records", "rows", "items", "flagged", "desks", "areas", "fees"):
        val = data.get(fallback)
        if isinstance(val, (list, dict)):
            return len(val)
    return len(data)


def snapshot_feeds() -> dict[str, dict]:
    current: dict[str, dict] = {}
    for rel, key in TRACKED_FEEDS:
        path = ROOT / rel
        if not path.exists():
            current[rel] = {"exists": False, "bytes": 0, "sha256": None, "row_count": 0}
            continue
        raw_bytes = path.stat().st_size
        digest = _sha256(path)
        try:
            parsed = json.loads(path.read_text(encoding="utf-8"))
            count = _count_rows(parsed, key)
        except Exception:
            count = -1
        current[rel] = {
            "exists": True,
            "bytes": raw_bytes,
            "sha256": digest,
            "row_count": count,
        }
    return current


def compare(prev_feeds: dict[str, dict], curr_feeds: dict[str, dict]) -> list[dict]:
    alerts = []
    for rel, curr in curr_feeds.items():
        prev = prev_feeds.get(rel)
        if not curr["exists"]:
            alerts.append({"feed": rel, "severity": "high", "reason": "file_missing", "prev": prev, "curr": curr})
            continue
        if curr["row_count"] < 0:
            alerts.append({"feed": rel, "severity": "high", "reason": "invalid_json", "prev": prev, "curr": curr})
            continue
        if not prev or not prev.get("exists"):
            continue
        prev_n = prev.get("row_count", 0)
        curr_n = curr["row_count"]
        if prev_n > 0 and curr_n < prev_n:
            drop_ratio = (prev_n - curr_n) / prev_n
            if drop_ratio > SHRINK_THRESHOLD:
                alerts.append({
                    "feed": rel,
                    "severity": "high" if drop_ratio >= 0.5 else "warn",
                    "reason": "row_count_shrink",
                    "prev_rows": prev_n,
                    "curr_rows": curr_n,
                    "drop_pct": round(drop_ratio * 100.0, 1),
                })
    return alerts


def main() -> int:
    parser = argparse.ArgumentParser(description="Check public JSON feeds for silent deletions or shrinkage.")
    parser.add_argument("--update-baseline", action="store_true", help="Write current snapshot as the new baseline.")
    args = parser.parse_args()

    prev_data = {}
    if BASELINE_PATH.exists():
        try:
            prev_data = json.loads(BASELINE_PATH.read_text(encoding="utf-8"))
        except Exception:
            prev_data = {}

    curr_feeds = snapshot_feeds()
    alerts = compare(prev_data.get("feeds", {}), curr_feeds)

    report = {
        "schema_version": 1,
        "checked_at": dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat(),
        "shrink_threshold_pct": int(SHRINK_THRESHOLD * 100),
        "alert_count": len(alerts),
        "alerts": alerts,
        "feeds": curr_feeds if (args.update_baseline or not BASELINE_PATH.exists()) else prev_data.get("feeds", curr_feeds),
    }

    if args.update_baseline or not BASELINE_PATH.exists() or alerts:
        BASELINE_PATH.parent.mkdir(parents=True, exist_ok=True)
        BASELINE_PATH.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    print(f"Checked {len(curr_feeds)} feeds: {len(alerts)} alert(s).")
    for a in alerts:
        print(f"  ALERT [{a['severity']}] {a['feed']}: {a['reason']} {a.get('drop_pct', '')}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
