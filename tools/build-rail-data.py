#!/usr/bin/env python3
"""Build compact static Indian Railways shards for Parishkar's scheduled-rail map layer.

Source: https://github.com/datameet/railways (CC0 / Public Domain)
Outputs:
  - places/rail/stations.json  (national stations with valid coordinates)
  - places/rail/trains.json    (scheduled trains for Purulia-Kolkata/Howrah + major national corridors)

Note: Positions interpolated from these files are SCHEDULED positions, NOT live GPS.
"""
import datetime as dt
import json
import os
import urllib.request
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "places" / "rail"
CACHE_DIR = Path("/tmp/datameet-rail")
BASE = "https://raw.githubusercontent.com/datameet/railways/master"

FILES = ["stations.json", "trains.json", "schedules.json"]

PURULIA_ANCHORS = {"PRR", "ADRA", "BQA", "BKSC", "BURN", "ASN", "DGR", "MURI", "TATA", "KGP"}
KOLKATA_HUBS = {"HWH", "SDAH", "KOAA", "SHM", "SRC", "BNXR", "DKAE"}
MAJOR_HUBS = {
    "NDLS", "DLI", "NZM", "ANVT", "CSMT", "BCT", "MMCT", "BDTS", "LTT",
    "MAS", "MS", "SBC", "YPR", "SC", "HYB", "KCG", "ADI", "PNBE", "BPL",
    "CNB", "LKO", "VNS", "JBP", "NGP", "PUNE", "CBE", "ERS", "TVC",
    "GHY", "DBRG", "BBS", "PURI", "VSKP", "JAIP", "JP", "ASR", "CDG",
    "RNC", "DHN", "RJPB", "MGS", "DDU", "PRYJ", "ALD", "GWL", "AGR", "AGC",
    "SML", "KLK", "IXR", "JAT", "BZA", "MDU", "TEN", "TCR", "CLT", "MAQ",
    "GKP", "LJN", "BSB", "BJU", "NJP", "SGUJ", "HWH", "SDAH", "KOAA", "SHM", "SRC",
}
PRIORITY_KEYWORDS = (
    "RAJDHANI", "SHATABDI", "DURONTO", "VANDE", "TEJAS", "SAMPARK",
    "HUMSAFAR", "JAN SHATABDI", "PURULIA", "RUPASHI", "CHAKRADHAR",
    "ARANYAK", "STEEL", "ISPAT", "BLACK DIAMOND", "AGNIVEENA",
    "SHANTINIKETAN", "LALMATI", "ADRA", "HOWRAH", "SEALDAH", "KOLKATA",
)


def fetch(name: str) -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    path = CACHE_DIR / name
    if path.exists() and path.stat().st_size > 1000:
        return path
    url = f"{BASE}/{name}"
    print(f"Downloading {url} ...")
    req = urllib.request.Request(url, headers={"User-Agent": "Parishkar-Rail-Builder/1.0"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        path.write_bytes(resp.read())
    print(f"  saved {path.stat().st_size:,} bytes")
    return path


def parse_hhmm(val):
    if not val or val == "None":
        return None
    parts = str(val).strip().split(":")
    if len(parts) < 2:
        return None
    try:
        h, m = int(parts[0]), int(parts[1])
    except ValueError:
        return None
    if not (0 <= h <= 23 and 0 <= m <= 59):
        return None
    return h * 60 + m


def main() -> None:
    stations_raw = json.loads(fetch("stations.json").read_text(encoding="utf-8"))
    trains_raw = json.loads(fetch("trains.json").read_text(encoding="utf-8"))
    schedules_raw = json.loads(fetch("schedules.json").read_text(encoding="utf-8"))

    # 1. Build clean national stations index
    station_rows = []
    station_coords = {}
    station_names = {}
    for feat in stations_raw.get("features", []):
        geom = feat.get("geometry") or {}
        coords = geom.get("coordinates")
        if geom.get("type") != "Point" or not coords or len(coords) < 2:
            continue
        lng, lat = coords[0], coords[1]
        if not isinstance(lng, (int, float)) or not isinstance(lat, (int, float)):
            continue
        if not (67.0 <= lng <= 98.0 and 6.0 <= lat <= 38.0):
            continue
        props = feat.get("properties") or {}
        code = str(props.get("code") or "").strip().upper()
        name = str(props.get("name") or "").strip()
        if not code or not name:
            continue
        zone = str(props.get("zone") or "").strip()
        state = str(props.get("state") or "").strip()
        rlng, rlat = round(float(lng), 4), round(float(lat), 4)
        station_rows.append([code, name, rlng, rlat, zone, state])
        station_coords[code] = [rlng, rlat]
        station_names[code] = name

    station_rows.sort(key=lambda r: r[0])

    # 2. Index train metadata
    train_meta = {}
    for feat in trains_raw.get("features", []):
        p = feat.get("properties") or {}
        num = str(p.get("number") or "").strip()
        if not num:
            continue
        train_meta[num] = {
            "name": str(p.get("name") or "").strip(),
            "type": str(p.get("type") or "").strip(),
            "zone": str(p.get("zone") or "").strip(),
            "from": str(p.get("from_station_code") or "").strip().upper(),
            "to": str(p.get("to_station_code") or "").strip().upper(),
            "from_name": str(p.get("from_station_name") or "").strip(),
            "to_name": str(p.get("to_station_name") or "").strip(),
            "dist": p.get("distance") or 0,
        }

    # 3. Group schedule rows by train number
    by_train = defaultdict(list)
    for row in schedules_raw:
        num = str(row.get("train_number") or "").strip()
        code = str(row.get("station_code") or "").strip().upper()
        if not num or code not in station_coords:
            continue
        arr = parse_hhmm(row.get("arrival"))
        dep = parse_hhmm(row.get("departure"))
        if arr is None and dep is None:
            continue
        try:
            day = max(1, int(row.get("day") or 1))
        except (ValueError, TypeError):
            day = 1
        try:
            seq = int(row.get("id") or 0)
        except (ValueError, TypeError):
            seq = 0
        by_train[num].append((seq, code, arr if arr is not None else dep, dep if dep is not None else arr, day))

    # 4. Score & select trains: ALL Purulia/WB corridor trains + curated national express trains
    purulia_trains = []
    national_trains = []
    for num, raw_stops in by_train.items():
        if len(raw_stops) < 2:
            continue
        raw_stops.sort(key=lambda x: (x[4], x[2], x[0]))
        codes = [s[1] for s in raw_stops]
        code_set = set(codes)
        meta = train_meta.get(num, {})
        name_u = (meta.get("name") or "").upper()
        t_type = (meta.get("type") or "").upper()

        # Deduplicate consecutive identical stations and ensure monotonic time
        stops = []
        last_abs = -1
        for _, code, arr, dep, day in raw_stops:
            if stops and stops[-1][0] == code:
                continue
            arr_abs = (day - 1) * 1440 + arr
            dep_abs = (day - 1) * 1440 + dep
            if dep_abs < arr_abs:
                dep_abs += 1440
            if arr_abs < last_abs:
                # shift day forward if schedule rolled over midnight without day bump
                shift = ((last_abs - arr_abs) // 1440 + 1) * 1440
                arr_abs += shift
                dep_abs += shift
            last_abs = dep_abs
            stops.append([code, arr_abs, dep_abs])

        if len(stops) < 2:
            continue

        # Normalize starting minute relative to first stop day (day 1 = 0..1439)
        day_offset = (stops[0][2] // 1440) * 1440
        if day_offset:
            stops = [[c, a - day_offset, d - day_offset] for c, a, d in stops]

        total_dur = stops[-1][1] - stops[0][2]
        if total_dur <= 15 or total_dur > 4 * 1440:
            continue

        rec = {
            "n": num,
            "name": meta.get("name") or f"Train {num}",
            "t": meta.get("type") or "",
            "z": meta.get("zone") or "",
            "f": stops[0][0],
            "to": stops[-1][0],
            "c": "purulia" if ("PRR" in code_set or ("ADRA" in code_set and bool(code_set & KOLKATA_HUBS))) else "national",
            "s": stops,
        }

        if "PRR" in code_set or (bool(code_set & PURULIA_ANCHORS) and bool(code_set & KOLKATA_HUBS)):
            purulia_trains.append(rec)
        elif (
            bool(code_set & MAJOR_HUBS)
            and (
                t_type in ("RAJ", "SHT", "DRNT", "SF", "JSHT", "GR", "SKr")
                or any(k in name_u for k in PRIORITY_KEYWORDS)
            )
            and len(stops) >= 4
        ):
            score = 0
            if t_type in ("RAJ", "SHT", "DRNT"):
                score += 100
            elif any(k in name_u for k in ("VANDE", "RAJDHANI", "SHATABDI", "DURONTO", "SAMPARK", "HUMSAFAR")):
                score += 90
            elif t_type in ("SF", "JSHT", "GR"):
                score += 50
            score += min(40, len(code_set & MAJOR_HUBS) * 10)
            score += min(20, (meta.get("dist") or 0) // 200)
            national_trains.append((score, rec))

    national_trains.sort(key=lambda x: (-x[0], x[1]["n"]))
    selected_national = [r for _, r in national_trains[:220]]

    # Keep Purulia corridor trains compact (all PRR trains + top ADRA/WB-Kolkata trains)
    prr_exact = [t for t in purulia_trains if any(s[0] == "PRR" for s in t["s"])]
    prr_other = [t for t in purulia_trains if not any(s[0] == "PRR" for s in t["s"])]
    selected_purulia = prr_exact + prr_other[: max(0, 120 - len(prr_exact))]

    seen = set()
    all_trains = []
    for t in selected_purulia + selected_national:
        if t["n"] in seen:
            continue
        seen.add(t["n"])
        all_trains.append(t)

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    today = dt.date.today().isoformat()

    stations_out = {
        "meta": {
            "source": "datameet/railways (CC0)",
            "source_url": "https://github.com/datameet/railways",
            "built": today,
            "count": len(station_rows),
            "note": "Static Indian Railways stations. Scheduled positions are NOT live GPS.",
        },
        "stations": station_rows,
    }
    trains_out = {
        "meta": {
            "source": "datameet/railways (CC0)",
            "source_url": "https://github.com/datameet/railways",
            "built": today,
            "count": len(all_trains),
            "purulia_corridor_count": len(selected_purulia),
            "national_corridor_count": len(selected_national),
            "live_gps": False,
            "note": "Estimated from static CC0 timetable (not live GPS). Live status requires NTES/IRCTC.",
        },
        "trains": all_trains,
    }

    sp = OUT_DIR / "stations.json"
    tp = OUT_DIR / "trains.json"
    sp.write_text(json.dumps(stations_out, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    tp.write_text(json.dumps(trains_out, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")

    print(f"Wrote {sp}: {len(station_rows):,} stations ({sp.stat().st_size / 1024:.1f} KB)")
    print(f"Wrote {tp}: {len(all_trains):,} trains ({len(selected_purulia)} Purulia/WB corridor, {len(selected_national)} national) ({tp.stat().st_size / 1024:.1f} KB)")
    print(f"  PRR exact trains: {len(prr_exact)}")


if __name__ == "__main__":
    main()
