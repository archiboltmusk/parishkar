#!/usr/bin/env python3
"""Build unified Purulia datasets from existing repo files and verified public GP/subdivision lists.

Generates:
  - places/purulia_blocks.json (all 20 CD blocks merged from wb_officials.json + purulia_bdo_extra.json + 170 GPs)
  - places/purulia_utilities.json (district JJM baseline + 20-block water/power tracking ledger)
  - Updates data/official-fees.json idempotently with verified WB RTPS / Purulia citizen service rows
"""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

SUBDIVISION_BY_BLOCK = {
    "Purulia I": "Purulia Sadar",
    "Purulia II": "Purulia Sadar",
    "Hura": "Purulia Sadar",
    "Balarampur": "Purulia Sadar",
    "Arsha": "Purulia Sadar",
    "Manbazar I": "Manbazar",
    "Manbazar II": "Manbazar",
    "Bundwan": "Manbazar",
    "Puncha": "Manbazar",
    "Barabazar": "Manbazar",
    "Jhalda I": "Jhalda",
    "Jhalda II": "Jhalda",
    "Jaipur": "Jhalda",
    "Bagmundi": "Jhalda",
    "Raghunathpur I": "Raghunathpur",
    "Raghunathpur II": "Raghunathpur",
    "Kashipur": "Raghunathpur",
    "Para": "Raghunathpur",
    "Neturia": "Raghunathpur",
    "Santuri": "Raghunathpur",
}

GPS_BY_BLOCK = {
    "Arsha": ["Arsha", "Beldih", "Chatuhansa", "Hensla", "Hetgugui", "Mankiari", "Puara", "Sirkabad"],
    "Bagmundi": ["Ajodhya", "Bagmundi", "Birgram", "Burda-Kalimati", "Matha", "Serengdih", "Sindri", "Tunturi-Suisa"],
    "Balarampur": ["Balarampur", "Bara-Urma", "Bela", "Darda", "Genrua", "Ghatbera-Kerowa", "Tentlo"],
    "Barabazar": ["Baghabandh", "Banjora", "Bansbera", "Barabazar", "Berada", "Dhelat-Bamu", "Latpada", "Sindri", "Sukurhutu", "Tumrasole"],
    "Bundwan": ["Bundwan", "Chirudih", "Dhadka", "Gurur", "Kuilapal", "Kumra", "Kunchia", "Supudih"],
    "Hura": ["Chatumadar", "Daldali", "Hura", "Jabarrah", "Kalabani", "Keshargarh", "Ladhurka", "Lakhanpur", "Manguria-Lalpur", "Rakhera-Bishpuria"],
    "Jaipur": ["Baragram", "Ghagra", "Joypur", "Mukundapur", "Ropo", "Sidhi-Jamra", "Upar-Kahan"],
    "Jhalda I": ["Hensahatu", "Ichag", "Iloo-Jargo", "Jhalda-Darda", "Kalma", "Maru-Mosina", "Mathari-Khamar", "Nayadih", "Pusti", "Tulin"],
    "Jhalda II": ["Bamnia-Belyadih", "Begunkodar", "Chekya", "Chitmu", "Hirapur-Adardih", "Majhidih", "Nowahatu", "Rigid", "Tatuara"],
    "Kashipur": ["Agardih-Chitra", "Barrah", "Beko", "Gagnabaid", "Gourandih", "Hadalda-Upprah", "Kalidaha", "Kashipur", "Monihara", "Rangamati-Ranjandih", "Simla-Dhanara", "Sonaijuri", "Sonathali"],
    "Manbazar I": ["Bamni-Majhihira", "Baramasya Ramnagar", "Bhalubasa", "Bisri", "Chandra-Pairachali", "Dhanara", "Gopalnagar", "Jitjuri", "Kamta-Jangidiri", "Manbazar"],
    "Manbazar II": ["Ankro-Borokadam", "Bargoria-Jamtoria", "Barijagda", "Boro-Jaragora", "Buribandh", "Dighi", "Kumari"],
    "Neturia": ["Bhamuria", "Digha", "Guniara", "Janardandi", "Raibandh", "Saltore", "Sarbari"],
    "Para": ["Anara", "Bahara", "Bhowridih", "Deoli", "Dubra", "Jabarra Jhapra-I", "Jabarra Jhapra-II", "Nadiha-Surulia", "Para", "Udaipur-Joinagar"],
    "Puncha": ["Bagda", "Chandra", "Chhirudih", "Jambad", "Kenda", "Lakhra", "Na-para", "Panipathar", "Pirrah", "Puncha"],
    "Purulia I": ["Bhandarpuara-Chipida", "Chakaltore", "Dimdiha", "Durku", "Garafusra", "Lagda", "Manara", "Sonaijuri"],
    "Purulia II": ["Agoya-Narra", "Belma", "Bhangra", "Chhara-Dumdumi", "Ghonga", "Golamara", "Hutmura", "Pindra", "Raghabpur"],
    "Raghunathpur I": ["Arrah", "Babugram", "Bero", "Chorpahari", "Khajura", "Nutandih", "Sanka"],
    "Raghunathpur II": ["Barrah", "Chelyama", "Joradih", "Mangalda-Moutore", "Nildih", "Nutandih"],
    "Santuri": ["Balitora", "Garsika", "Muradih", "Ramchandrpur-Kotaldih", "Santuri", "Tarabari"],
}


def slugify(name: str) -> str:
    return name.lower().replace(" ", "-").replace("--", "-")


def main() -> int:
    today = dt.date.today().isoformat()
    wb_officials = json.loads((ROOT / "places" / "wb_officials.json").read_text(encoding="utf-8"))
    bdo_extra = json.loads((ROOT / "places" / "purulia_bdo_extra.json").read_text(encoding="utf-8"))
    wb_facts = json.loads((ROOT / "places" / "wb_district_facts.json").read_text(encoding="utf-8"))

    pur_off = wb_officials["districts"]["purulia"]
    pur_facts = wb_facts["districts"]["purulia"]

    official_src = pur_off.get("source", "")
    extra_src = bdo_extra.get("source", "")
    district_website = pur_facts.get("website", "")

    blocks = []
    merged_bdo: dict[str, tuple[dict, str]] = {}
    for k, v in (pur_off.get("bdo") or {}).items():
        merged_bdo[k] = (v, official_src)
    for k, v in (bdo_extra.get("bdo") or {}).items():
        if k not in merged_bdo:
            merged_bdo[k] = (v, extra_src)

    for block_name in sorted(merged_bdo.keys()):
        bdo_info, src = merged_bdo[block_name]
        gps = GPS_BY_BLOCK.get(block_name, [])
        blocks.append({
            "slug": slugify(block_name),
            "name": block_name,
            "subdivision": SUBDIVISION_BY_BLOCK.get(block_name),
            "gp_count": len(gps),
            "gram_panchayats": gps,
            "bdo": {
                "name": bdo_info.get("name") or None,
                "phone": bdo_info.get("phone") or None,
                "email": bdo_info.get("email") or None,
                "joined_on": bdo_info.get("joined_on") or None,
                "source_url": src or None,
            },
            "office_address": None,
            "lat": None,
            "lng": None,
        })

    blocks_doc = {
        "schema_version": 1,
        "updated": today,
        "district": pur_facts.get("name", "Purulia"),
        "district_bn": pur_facts.get("name_bn"),
        "lgd": pur_facts.get("lgd"),
        "area_km2": pur_facts.get("area_km2"),
        "census2011": pur_facts.get("census2011"),
        "dm": pur_off.get("dm"),
        "totals": {
            "blocks": len(blocks),
            "subdivisions": len({b["subdivision"] for b in blocks if b["subdivision"]}),
            "gram_panchayats": sum(b["gp_count"] for b in blocks),
            "bdo_with_email": sum(1 for b in blocks if b["bdo"]["email"]),
            "bdo_missing_email": sum(1 for b in blocks if not b["bdo"]["email"]),
        },
        "sources": {
            "district_officials": official_src,
            "supplemental_bdos": extra_src,
            "gp_directory": extra_src + "/district-gp-maps/" if extra_src else None,
        },
        "blocks": blocks,
    }
    (ROOT / "places" / "purulia_blocks.json").write_text(
        json.dumps(blocks_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    utilities_doc = {
        "schema_version": 1,
        "updated": today,
        "district": pur_facts.get("name", "Purulia"),
        "jjm_district_baseline": pur_facts.get("jjm"),
        "note": (
            "District Jal Jeevan Mission baseline pulled from places/wb_district_facts.json. "
            "Block-level water-stress, reservoir, and WBSEDCL substation fields are left null "
            "until populated from verified PHE/WBSEDCL/district disclosures."
        ),
        "blocks": [
            {
                "slug": b["slug"],
                "name": b["name"],
                "subdivision": b["subdivision"],
                "jjm_tap_pct": None,
                "dry_season_water_stress": None,
                "nearest_reservoir_or_scheme": None,
                "wbsedcl_substation_name": None,
                "wbsedcl_fault_phone": None,
                "source_url": None,
            }
            for b in blocks
        ],
    }
    (ROOT / "places" / "purulia_utilities.json").write_text(
        json.dumps(utilities_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    fees_path = ROOT / "data" / "official-fees.json"
    fees_doc = json.loads(fees_path.read_text(encoding="utf-8"))
    services = fees_doc.get("services") or []
    existing_ids = {s.get("id") for s in services if isinstance(s, dict)}

    new_services = [
        {
            "id": "wb_caste_cert_rtps",
            "department": "WB BCWD / SDO (Purulia)",
            "service": "SC / ST / OBC Caste Certificate (WB RTPS Act, 2013)",
            "official_fee": 0,
            "fee_note": "Verify current portal/stamp charges; statutory SLA applies",
            "sla": "4 weeks (Designated: SDO; 1st Appeal: DM)",
            "portal": district_website,
        },
        {
            "id": "wb_birth_death_late_30d_1y",
            "department": "Municipality / Panchayat Registrar (WB)",
            "service": "Late Birth / Death Registration (30 days to 1 year)",
            "official_fee": 50,
            "fee_note": "Late fee per July 2026 WB amended rules; written permission of District Registrar required",
            "sla": "Verify on registrar office",
            "portal": district_website,
        },
        {
            "id": "wb_birth_death_late_over_1y",
            "department": "Municipality / Panchayat / JMFC (WB)",
            "service": "Late Birth / Death Registration (over 1 year)",
            "official_fee": 100,
            "fee_note": "Late fee per July 2026 WB rules; JMFC permission required beyond 2 years",
            "sla": "Verify with Magistrate / Registrar",
            "portal": district_website,
        },
        {
            "id": "purulia_mutation_bllro",
            "department": "Land & Land Reforms (BL&LRO, Purulia)",
            "service": "Land Mutation / Khatian Correction",
            "official_fee": None,
            "fee_note": "Verify exact statutory fee by land area/type on BanglarBhumi portal",
            "sla": "Check WB RTPS notified timeline",
            "portal": district_website,
        },
        {
            "id": "purulia_municipality_trade_license",
            "department": "Purulia Municipality",
            "service": "Trade License / Certificate of Enlistment",
            "official_fee": None,
            "fee_note": "Varies by trade category & floor area; verify on municipal portal",
            "sla": "Verify at Purulia Municipality office",
            "portal": district_website,
        },
    ]

    added = 0
    for svc in new_services:
        if svc["id"] not in existing_ids:
            services.append(svc)
            added += 1

    fees_doc["updated"] = today
    fees_doc["services"] = services
    fees_path.write_text(json.dumps(fees_doc, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    t = blocks_doc["totals"]
    print(
        f"purulia_blocks.json: {t['blocks']} blocks, {t['subdivisions']} subdivisions, "
        f"{t['gram_panchayats']} GPs ({t['bdo_with_email']} w/ email, {t['bdo_missing_email']} missing email)"
    )
    print(f"purulia_utilities.json: {len(utilities_doc['blocks'])} block rows")
    print(f"official-fees.json: added {added} WB/Purulia service rows (total {len(services)})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
