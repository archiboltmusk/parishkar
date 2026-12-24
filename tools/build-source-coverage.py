#!/usr/bin/env python3
"""Build verified All-India source registry and per-state data coverage matrix.

Outputs:
  - places/in/source_coverage.json  (36 states/UTs completeness + exact missing gaps)
  - places/in/source_registry.json  (canonical catalog of every verified source & script)
"""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLACES = ROOT / "places"
IN_DIR = PLACES / "in"
OUT_COVERAGE = IN_DIR / "source_coverage.json"
OUT_REGISTRY = IN_DIR / "source_registry.json"


def load_json(path: Path, default):
    if not path.is_file():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def build_coverage() -> dict:
    exec_data = load_json(PLACES / "in_executives.json", {})
    all_mlas = load_json(IN_DIR / "all_mlas.json", {})
    all_officials = load_json(IN_DIR / "all_officials.json", {})
    union_ministers = load_json(PLACES / "union_ministers.json", {})

    mla_by_state = {}
    for row in all_mlas.get("mlas") or []:
        sl = row.get("s")
        if sl:
            mla_by_state[sl] = mla_by_state.get(sl, 0) + 1

    off_by_state = {}
    for row in all_officials.get("officials") or []:
        st = (row.get("s") or "").strip().lower()
        if st:
            off_by_state[st] = off_by_state.get(st, 0) + 1

    mla_dossier_slugs = {p.stem for p in (PLACES / "mla").glob("*.json")} if (PLACES / "mla").is_dir() else set()
    places_list = (exec_data.get("states") or []) + (exec_data.get("union_territories") or [])

    states_out = []
    totals = {
        "states_and_uts": len(places_list),
        "lok_sabha_seats": 0,
        "mplads_covered": 0,
        "prs_covered": 0,
        "affidavit_covered": 0,
        "itemized_works": 0,
        "mla_seats": 0,
        "mla_full_dossier_states": 0,
    }
    gaps_out = {"mplads": [], "prs": [], "affidavit": []}

    for p in places_list:
        slug = p.get("slug") or ""
        name = p.get("name") or slug
        mp_data = load_json(PLACES / "mp" / f"{slug}.json", {})
        seats = mp_data.get("seats") or {}
        g = mp_data.get("gaps") or {}

        seat_count = len(seats)
        mplads_ok = sum(1 for s in seats.values() if s.get("mplads") and s["mplads"].get("allocated") is not None)
        prs_ok = sum(1 for s in seats.values() if s.get("prs") and (s["prs"].get("attendance") is not None or s["prs"].get("questions") is not None))
        aff_ok = sum(1 for s in seats.values() if s.get("affidavit") and s["affidavit"].get("assets") is not None)
        works_n = sum(
            len(((s.get("works") or {}).get("completed") or [])) + len(((s.get("works") or {}).get("recommended") or []))
            for s in seats.values()
        )
        mla_n = mla_by_state.get(slug, 0)
        mla_tier = "full" if slug in mla_dossier_slugs else ("roster" if mla_n > 0 else ("no_legislature" if p.get("type") == "ut" and not p.get("cm") else "pending"))

        for k in ("mplads", "prs", "affidavit"):
            for seat_name in g.get(k) or []:
                gaps_out[k].append({"state": name, "slug": slug, "seat": seat_name})

        totals["lok_sabha_seats"] += seat_count
        totals["mplads_covered"] += mplads_ok
        totals["prs_covered"] += prs_ok
        totals["affidavit_covered"] += aff_ok
        totals["itemized_works"] += works_n
        totals["mla_seats"] += mla_n
        if mla_tier == "full":
            totals["mla_full_dossier_states"] += 1

        states_out.append({
            "slug": slug,
            "name": name,
            "type": p.get("type") or "state",
            "has_cm": bool(p.get("cm")),
            "has_governor": bool(p.get("governor")),
            "lok_sabha_seats": seat_count,
            "mplads_covered": mplads_ok,
            "prs_covered": prs_ok,
            "affidavit_covered": aff_ok,
            "itemized_works": works_n,
            "mla_seats": mla_n,
            "mla_tier": mla_tier,
            "officials_count": off_by_state.get(name.lower(), 0),
            "checked": mp_data.get("checked") or "",
        })

    states_out.sort(key=lambda x: x["name"])
    return {
        "schema": "parishkar-source-coverage/v1",
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        "totals": {
            **totals,
            "union_ministers": (union_ministers.get("counts") or {}).get("total", len(union_ministers.get("ministers") or [])),
            "former_ministers_2026": len(union_ministers.get("former_ministers_2026") or []),
            "total_officials": len(all_officials.get("officials") or []),
        },
        "gap_counts": {k: len(v) for k, v in gaps_out.items()},
        "gaps": gaps_out,
        "states": states_out,
    }


def build_registry() -> dict:
    return {
        "schema": "parishkar-source-registry/v1",
        "generated": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d"),
        "policy": "Only official public records and cited open datasets. Missing fields stay null and are surfaced in source_coverage.json.",
        "sources": [
            {
                "id": "empowered-indian-mplads",
                "name": "Empowered Indian — Official MPLADS API",
                "category": "Funds & Works",
                "scope": "all-india",
                "url": "https://empoweredindian.in/mplads",
                "script": "tools/build-mp-profiles.py",
                "cadence": "On refresh",
                "status": "active",
            },
            {
                "id": "prs-mp-track",
                "name": "PRS Legislative Research — 18th Lok Sabha MP Track",
                "category": "Parliamentary Performance",
                "scope": "all-india",
                "url": "https://prsindia.org/mptrack/18th-lok-sabha",
                "script": "tools/build-mp-profiles.py",
                "cadence": "Session-wise",
                "status": "active",
            },
            {
                "id": "myneta-adr",
                "name": "ADR / MyNeta — Election Affidavits",
                "category": "Assets & Criminal Cases",
                "scope": "all-india",
                "url": "https://myneta.info/LokSabha2024/",
                "script": "tools/build-mp-profiles.py",
                "cadence": "Per election / by-election",
                "status": "active",
            },
            {
                "id": "lgd-boundaries",
                "name": "Local Government Directory Boundaries (CC0, india-geodata)",
                "category": "Boundaries & Maps",
                "scope": "all-india",
                "url": "https://lgdirectory.gov.in/",
                "script": "tools/build-in-map.py",
                "cadence": "Delimitation / boundary updates",
                "status": "active",
            },
            {
                "id": "rti-online",
                "name": "Central RTI Online Portal",
                "category": "Citizen Redressal",
                "scope": "all-india",
                "url": "https://rtionline.gov.in/",
                "script": "rti-letter.js",
                "cadence": "Live portal link",
                "status": "active",
            },
            {
                "id": "cpgrams",
                "name": "CPGRAMS — Central Public Grievance Portal",
                "category": "Citizen Redressal",
                "scope": "all-india",
                "url": "https://pgportal.gov.in/",
                "script": "kasa.js / rti-letter.js",
                "cadence": "Live portal link",
                "status": "active",
            },
            {
                "id": "cityfinance",
                "name": "MoHUA CityFinance — Municipal Finances",
                "category": "Municipal Finances",
                "scope": "all-india",
                "url": "https://www.cityfinance.in/",
                "script": "municipality.html",
                "cadence": "Live portal link",
                "status": "active",
            },
            {
                "id": "openaq",
                "name": "OpenAQ — Air Quality Stations",
                "category": "Environment",
                "scope": "all-india",
                "url": "https://openaq.org/",
                "script": "tools/build-openaq.py",
                "cadence": "Daily workflow (.github/workflows/openaq-refresh.yml)",
                "status": "active",
            },
            {
                "id": "rbi-cag-money",
                "name": "RBI State Finances & CAG Audit Reports",
                "category": "State Finances",
                "scope": "all-india",
                "url": "https://rbi.org.in/",
                "script": "tools/build-money.py",
                "cadence": "Annual",
                "status": "active",
            },
            {
                "id": "wbla-neva",
                "name": "West Bengal Legislative Assembly (NeVA)",
                "category": "MLA Contacts & Profiles",
                "scope": "west-bengal",
                "url": "https://wbla.neva.gov.in/",
                "script": "tools/build-wb-neva-mlas.py",
                "cadence": "On refresh",
                "status": "active",
            },
            {
                "id": "wb-sec-councillors",
                "name": "WB State Election Commission — Councillors",
                "category": "Municipal Representatives",
                "scope": "west-bengal",
                "url": "https://portal.wbme.org/",
                "script": "tools/build-wb-councillors.py",
                "cadence": "Per municipal election",
                "status": "active",
            },
            {
                "id": "wbtenders",
                "name": "WB e-Tenders Portal (Manual / Inbox Export)",
                "category": "Public Works Tenders",
                "scope": "west-bengal",
                "url": "https://wbtenders.gov.in/",
                "script": "tools/radar_daily_fetch.py",
                "cadence": "CAPTCHA-gated (data/radar-inbox)",
                "status": "manual_inbox",
            },
        ],
    }


def main() -> None:
    IN_DIR.mkdir(parents=True, exist_ok=True)
    cov = build_coverage()
    reg = build_registry()
    OUT_COVERAGE.write_text(json.dumps(cov, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_REGISTRY.write_text(json.dumps(reg, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    t = cov["totals"]
    print(
        f"Wrote {OUT_COVERAGE.relative_to(ROOT)} & {OUT_REGISTRY.relative_to(ROOT)}: "
        f"{t['states_and_uts']} states/UTs, {t['lok_sabha_seats']} LS seats, "
        f"{t['mplads_covered']} MPLADS, {t['prs_covered']} PRS, {t['affidavit_covered']} affidavits, "
        f"{t['itemized_works']} works, {t['mla_seats']} MLAs, {t['total_officials']} officials."
    )


if __name__ == "__main__":
    main()
