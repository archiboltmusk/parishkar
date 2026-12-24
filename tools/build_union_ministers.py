#!/usr/bin/env python3
"""
Union Ministers Seed Builder for Parishkar.
Reads verified incumbent records from places/union_ministers.json and outputs
structured, source-cited Union Minister records for public.ministers.
"""
import json
from pathlib import Path
import sys

DATA_PATH = Path(__file__).resolve().parent.parent / "places" / "union_ministers.json"


def build_seed():
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    source_url = payload.get("source", "")
    rti_url = payload.get("rti_portal_url", "")
    return [
        {
            "name": m["name"],
            "rank": m["rank"],
            "portfolio": m["portfolio"],
            "party": m["party"],
            "state": m["state"],
            "rti_portal_url": rti_url,
            "source_url": source_url,
        }
        for m in payload.get("ministers", [])
    ]


if __name__ == "__main__":
    json.dump(build_seed(), sys.stdout, ensure_ascii=False, indent=2)
    print()
