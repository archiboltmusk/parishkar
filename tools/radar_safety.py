#!/usr/bin/env python3
"""Layer 4 — Built-In Legal & Physical Safety Guardrails for Parishkar Radar.

Provides three zero-dependency safety primitives:
  1. Record-only defamation linter (`lint_factual_language`) that blocks
     accusatory labels and enforces strictly factual record phrasing.
  2. Binary JPEG metadata scrubber (`strip_jpeg_metadata`) that removes EXIF,
     GPS coordinates, camera/device identifiers (APP1), IPTC (APP13), and
     embedded comments (COM) before publishing citizen evidence photos.
  3. Distributed archive integrity manifest (`build_snapshot_manifest` &
     `verify_snapshot_manifest`) using SHA-256 hashes for GitHub/IPFS mirroring.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

ACCUSATORY_TERMS = (
    "corrupt",
    "guilty",
    "thief",
    "scammer",
    "fraudster",
    "bribe-taker",
    "crook",
    "looted",
    "stole",
    "stolen",
    "criminal",
    "rigged",
)
ACCUSATORY_RE = re.compile(
    r"\b(" + "|".join(re.escape(t) for t in ACCUSATORY_TERMS) + r")\b",
    re.I,
)


def lint_factual_language(text: str) -> Dict[str, Any]:
    """Verify public anomaly text contains no accusatory/defamatory labels."""
    matches = sorted({m.group(1).lower() for m in ACCUSATORY_RE.finditer(text or "")})
    return {
        "safe": len(matches) == 0,
        "violations": matches,
        "guidance": (
            "OK: strictly record-based phrasing."
            if not matches
            else f"Replace accusatory terms ({', '.join(matches)}) with verifiable record statements."
        ),
    }


def strip_jpeg_metadata(data: bytes) -> bytes:
    """Strip APP1 (EXIF/GPS/XMP), APP2-APP15, and COM segments from JPEG bytes.

    Preserves SOI (FFD8), APP0 (JFIF), DQT, DHT, SOF, DRI, and SOS image scan data.
    Raises ValueError if input is not a valid JPEG stream.
    """
    if len(data) < 4 or data[0:2] != b"\xff\xd8":
        raise ValueError("Input is not a valid JPEG (missing SOI marker 0xFFD8).")

    out = bytearray(b"\xff\xd8")
    i = 2
    n = len(data)

    while i < n:
        if data[i] != 0xFF:
            raise ValueError(f"Invalid JPEG marker alignment at offset {i}.")
        while i < n and data[i] == 0xFF:
            i += 1
        if i >= n:
            break
        marker = data[i]
        i += 1

        # Start of Scan (SOS, 0xDA): copy marker + rest of compressed image stream verbatim
        if marker == 0xDA:
            out.extend(b"\xff\xda")
            out.extend(data[i:])
            break
        # End of Image (EOI, 0xD9) or standalone restart/TEM markers
        if marker == 0xD9 or (0xD0 <= marker <= 0xD7) or marker == 0x01:
            out.extend(bytes((0xFF, marker)))
            if marker == 0xD9:
                break
            continue

        if i + 2 > n:
            raise ValueError("Truncated JPEG segment length.")
        seg_len = int.from_bytes(data[i : i + 2], "big")
        if seg_len < 2 or i + seg_len > n:
            raise ValueError("Invalid JPEG segment length.")

        # Drop APP1..APP15 (0xE1..0xEF, including EXIF/GPS/XMP/IPTC) and COM (0xFE)
        if (0xE1 <= marker <= 0xEF) or marker == 0xFE:
            i += seg_len
            continue

        out.extend(bytes((0xFF, marker)))
        out.extend(data[i : i + seg_len])
        i += seg_len

    return bytes(out)


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def build_snapshot_manifest(paths: Iterable[Path], base_dir: Optional[Path] = None) -> Dict[str, Any]:
    """Build a deterministic SHA-256 manifest for distributed GitHub/IPFS mirroring."""
    root = base_dir.resolve() if base_dir else None
    entries: List[Dict[str, Any]] = []
    for p in sorted((Path(x).resolve() for x in paths), key=lambda x: str(x)):
        if not p.is_file():
            continue
        rel = str(p.relative_to(root)) if (root and p.is_relative_to(root)) else p.name
        entries.append({
            "path": rel,
            "bytes": p.stat().st_size,
            "sha256": sha256_file(p),
        })
    manifest_core = {
        "schema_version": "1.0",
        "generated_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "file_count": len(entries),
        "files": entries,
    }
    digest_input = json.dumps(entries, sort_keys=True, separators=(",", ":")).encode("utf-8")
    manifest_core["manifest_sha256"] = hashlib.sha256(digest_input).hexdigest()
    return manifest_core


def verify_snapshot_manifest(manifest: Dict[str, Any], base_dir: Path) -> Dict[str, Any]:
    """Verify every listed file on disk against its manifest SHA-256 digest."""
    mismatches: List[str] = []
    missing: List[str] = []
    checked = 0
    for entry in manifest.get("files") or []:
        target = base_dir / entry["path"]
        if not target.is_file():
            missing.append(entry["path"])
            continue
        checked += 1
        if sha256_file(target) != entry["sha256"]:
            mismatches.append(entry["path"])
    return {
        "ok": not mismatches and not missing,
        "checked": checked,
        "missing": missing,
        "mismatches": mismatches,
    }


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="Parishkar Radar Layer 4 safety utilities.")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p_lint = sub.add_parser("lint", help="Check a text file for accusatory language.")
    p_lint.add_argument("file")

    p_exif = sub.add_parser("scrub-jpeg", help="Strip EXIF/GPS/COM metadata from a JPEG.")
    p_exif.add_argument("input_jpg")
    p_exif.add_argument("output_jpg")

    p_man = sub.add_parser("manifest", help="Generate SHA-256 archive manifest for files.")
    p_man.add_argument("files", nargs="+")

    args = ap.parse_args(argv)
    if args.cmd == "lint":
        res = lint_factual_language(Path(args.file).read_text(encoding="utf-8"))
        print(json.dumps(res, indent=2))
        return 0 if res["safe"] else 1
    if args.cmd == "scrub-jpeg":
        cleaned = strip_jpeg_metadata(Path(args.input_jpg).read_bytes())
        Path(args.output_jpg).write_bytes(cleaned)
        print(f"Scrubbed JPEG written to {args.output_jpg} ({len(cleaned)} bytes)")
        return 0
    if args.cmd == "manifest":
        res = build_snapshot_manifest([Path(f) for f in args.files], base_dir=Path.cwd())
        print(json.dumps(res, indent=2))
        return 0
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
