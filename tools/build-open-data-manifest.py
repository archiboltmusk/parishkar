#!/usr/bin/env python3
"""Build places/manifest.json with row counts, byte sizes, SHA-256 checksums,
last-updated dates, and direct download URLs for every JSON dataset in places/
(including places/mp/, places/mla/, and places/in/)."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLACES_DIR = ROOT / "places"
OUT_PATH = PLACES_DIR / "manifest.json"
SUBDIRS = ("in", "mp", "mla", "mplads", "air")


def count_records(data: object) -> int:
    if isinstance(data, list):
        return len(data)
    if isinstance(data, dict):
        for key in ("items", "records", "rows", "data", "features", "officials", "desks", "entries", "sources"):
            val = data.get(key)
            if isinstance(val, list):
                return len(val)
        sub_maps = [
            len(v) for k, v in data.items()
            if k in ("ac", "pc", "districts", "blocks", "states", "towns", "wards", "ministers", "mlas", "mps", "seats", "union_territories")
            and isinstance(v, (dict, list))
        ]
        if sub_maps:
            return sum(sub_maps)
        meta_keys = {"checked", "updated", "generated_at", "as_of", "source", "sources", "note", "notes", "meta", "version", "description", "license", "licence"}
        content_keys = [k for k in data.keys() if k not in meta_keys]
        return len(content_keys) if content_keys else len(data)
    return 1


def extract_updated(data: object, path: Path) -> str:
    if isinstance(data, dict):
        for key in ("checked", "updated", "last_updated", "lastUpdated", "generated_at", "as_of", "asOf", "date"):
            val = data.get(key)
            if isinstance(val, str) and len(val) >= 10:
                return val[:10]
        meta = data.get("meta")
        if isinstance(meta, dict):
            for key in ("checked", "updated", "generated_at", "as_of", "date"):
                val = meta.get(key)
                if isinstance(val, str) and len(val) >= 10:
                    return val[:10]
    try:
        res = subprocess.run(
            ["git", "log", "-1", "--format=%cs", "--", str(path.relative_to(ROOT))],
            cwd=ROOT,
            capture_output=True,
            text=True,
            timeout=5,
        )
        if res.returncode == 0 and res.stdout.strip():
            return res.stdout.strip()
    except Exception:
        pass
    mtime = dt.datetime.fromtimestamp(path.stat().st_mtime, tz=dt.timezone.utc)
    return mtime.strftime("%Y-%m-%d")


def collect_files() -> list[Path]:
    files = [
        p for p in PLACES_DIR.glob("*.json")
        if p.name != "manifest.json" and p.is_file()
    ]
    for sub in SUBDIRS:
        sub_dir = PLACES_DIR / sub
        if sub_dir.is_dir():
            files.extend(p for p in sub_dir.glob("*.json") if p.is_file())
    return sorted(files, key=lambda p: p.relative_to(PLACES_DIR).as_posix())


def main() -> None:
    files = collect_files()
    datasets = []
    total_bytes = 0
    total_records = 0

    for p in files:
        raw = p.read_bytes()
        sha256 = hashlib.sha256(raw).hexdigest()
        size = len(raw)
        data = json.loads(raw.decode("utf-8"))
        records = count_records(data)
        updated = extract_updated(data, p)
        rel_name = p.relative_to(PLACES_DIR).as_posix()
        rel_url = f"places/{rel_name}"
        datasets.append({
            "name": rel_name,
            "url": rel_url,
            "records": records,
            "bytes": size,
            "sha256": sha256,
            "updated": updated,
        })
        total_bytes += size
        total_records += records

    manifest = {
        "schema": "parishkar-open-data-manifest/v1",
        "license": "CC BY 4.0",
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        "datasetCount": len(datasets),
        "totalRecords": total_records,
        "totalBytes": total_bytes,
        "datasets": datasets,
    }
    OUT_PATH.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {OUT_PATH.relative_to(ROOT)}: {len(datasets)} datasets, {total_records} records, {total_bytes} bytes")


if __name__ == "__main__":
    main()
