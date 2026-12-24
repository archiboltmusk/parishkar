#!/usr/bin/env python3
"""Build All-India IAS & IPS Officers & Place-of-Posting index.

Outputs: places/in/ias_ips_officers.json

Grounded strictly in verified public records:
1. Built-in: West Bengal IAS/IPS officers from places/wb_sector_officials.json
   (97 verified entries with placeOfPosting, office, phone/email, and *.gov.in sourceUrl).
2. Optional DoPT IAS Civil List CSV ingestion (--ias-csv <officers.csv> --postings-csv <postings.csv>)
   compatible with knowmoreindia/ias-officers-data (CC BY 4.0) or any CSV with
   name/cadre/allotment_year/posting columns.
3. Optional MHA IPS Civil List CSV ingestion (--ips-csv <ips.csv>).

Never fabricates officers, batch years, or places of posting.
"""
import argparse
import csv
import json
import os
import re
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WB_PATH = os.path.join(ROOT, "places", "wb_sector_officials.json")
OUT_PATH = os.path.join(ROOT, "places", "in", "ias_ips_officers.json")

CADRE_TO_STATE = {
    "AGMUT": "AGMUT (Delhi, Goa, Mizoram, Arunachal & UTs)",
    "AM": "Assam-Meghalaya",
    "AP": "Andhra Pradesh",
    "BH": "Bihar",
    "CG": "Chhattisgarh",
    "GJ": "Gujarat",
    "HR": "Haryana",
    "HP": "Himachal Pradesh",
    "JH": "Jharkhand",
    "KA": "Karnataka",
    "KL": "Kerala",
    "MH": "Maharashtra",
    "MN": "Manipur",
    "MP": "Madhya Pradesh",
    "NL": "Nagaland",
    "OD": "Odisha",
    "OR": "Odisha",
    "PB": "Punjab",
    "RJ": "Rajasthan",
    "SK": "Sikkim",
    "TG": "Telangana",
    "TS": "Telangana",
    "TN": "Tamil Nadu",
    "TR": "Tripura",
    "UK": "Uttarakhand",
    "UT": "Uttarakhand",
    "UP": "Uttar Pradesh",
    "WB": "West Bengal",
}


def clean(val):
    return re.sub(r"\s+", " ", str(val or "")).strip()


def load_wb_officers():
    if not os.path.exists(WB_PATH):
        return []
    with open(WB_PATH, encoding="utf-8") as f:
        data = json.load(f)
    rows = []
    seen = set()

    def push(o, district_slug, sector_key):
        cadre_raw = clean(o.get("cadre")).upper()
        if "IAS" not in cadre_raw and "IPS" not in cadre_raw:
            return
        service = "IPS" if "IPS" in cadre_raw else "IAS"
        name = clean(o.get("name"))
        if not name:
            return
        desig = clean(o.get("designation"))
        posting = clean(o.get("placeOfPosting")) or clean(o.get("office"))
        key = (service, name.lower(), district_slug.lower(), desig.lower())
        if key in seen:
            return
        seen.add(key)
        row = {
            "service": service,
            "name": name,
            "cadre": "WB",
            "state": "West Bengal",
            "designation": desig,
            "placeOfPosting": posting,
            "sector": sector_key,
        }
        if district_slug != "state":
            row["district"] = district_slug.replace("-", " ").title()
        if o.get("office"):
            row["office"] = clean(o.get("office"))
        if o.get("phone"):
            row["phone"] = clean(o.get("phone"))
        if o.get("email"):
            row["email"] = clean(o.get("email"))
        if o.get("verifiedDate"):
            row["verifiedDate"] = clean(o.get("verifiedDate"))
        if o.get("sourceUrl"):
            row["sourceUrl"] = clean(o.get("sourceUrl"))
        rows.append(row)

    for sk, lst in (data.get("stateHeads") or {}).items():
        for o in lst:
            push(o, "state", sk)
    for dk, secs in (data.get("districts") or {}).items():
        for sk, lst in secs.items():
            for o in lst:
                push(o, dk, sk)
    return rows


def load_latest_postings(postings_csv):
    latest = {}
    if not postings_csv or not os.path.exists(postings_csv):
        return latest
    with open(postings_csv, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for r in reader:
            ok = clean(r.get("officer_key") or r.get("id") or r.get("identity_number"))
            if not ok:
                continue
            start = clean(r.get("start_date") or r.get("from_date") or r.get("period_from"))
            end = clean(r.get("end_date") or r.get("to_date") or r.get("period_to"))
            desig = clean(r.get("designation") or r.get("post") or r.get("position"))
            org = clean(r.get("organisation") or r.get("organization") or r.get("ministry") or r.get("department") or r.get("office"))
            loc = clean(r.get("location") or r.get("place_of_posting") or r.get("district") or r.get("place"))
            posting = ", ".join(x for x in [loc, org] if x)
            score = (1 if not end else 0, start)
            prev = latest.get(ok)
            if not prev or score >= prev[0]:
                latest[ok] = (score, desig, posting, org, start)
    return latest


def load_service_csv(csv_path, service, latest_postings=None, source_label=""):
    rows = []
    if not csv_path or not os.path.exists(csv_path):
        return rows
    latest_postings = latest_postings or {}
    with open(csv_path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        for r in reader:
            # When DoPT on_current_list exists, strictly keep only currently serving officers.
            ocl = clean(r.get("on_current_list")).lower()
            if "on_current_list" in r and ocl not in ("true", "1", "yes"):
                continue
            status = clean(r.get("status") or r.get("serving_status")).lower()
            if status in ("retired", "superannuated", "deceased", "resigned", "n.a."):
                continue
            name = clean(r.get("name") or r.get("officer_name"))
            if not name:
                continue
            ok = clean(r.get("officer_key") or r.get("id") or r.get("identity_number"))
            cadre = clean(r.get("cadre")).upper()
            state = CADRE_TO_STATE.get(cadre, clean(r.get("state")) or cadre or "India")
            batch = clean(r.get("allotment_year") or r.get("batch"))
            desig = clean(r.get("posting_designation") or r.get("designation") or r.get("present_post") or r.get("post"))
            posting_place = clean(r.get("posting_place") or r.get("place_of_posting") or r.get("location"))
            posting_full = clean(r.get("posting"))
            posting = posting_place or posting_full
            org = posting_full if (posting_place and posting_full and posting_full != posting_place) else clean(r.get("office") or r.get("organisation") or r.get("department"))
            since = clean(r.get("posting_since") or r.get("posting_date") or r.get("since"))
            if ok in latest_postings:
                _, p_desig, p_post, p_org, p_start = latest_postings[ok]
                if not desig and p_desig:
                    desig = p_desig
                if not posting and p_post:
                    posting = p_post
                if not org and p_org and p_org.lower() != "cadre (ais)":
                    org = p_org
                if not since and p_start:
                    since = p_start
            row = {
                "service": service,
                "name": name,
                "cadre": cadre,
                "state": state,
                "designation": desig,
                "placeOfPosting": posting,
            }
            if batch:
                row["batch"] = batch
            if org:
                row["office"] = org
            if since:
                row["verifiedDate"] = since
            if source_label:
                row["sourceUrl"] = source_label
            rows.append(row)
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--ias-csv", help="Path to IAS officers CSV (e.g. knowmoreindia/ias-officers-data data/officers.csv)")
    ap.add_argument("--postings-csv", help="Path to IAS postings CSV (e.g. data/postings.csv)")
    ap.add_argument("--ips-csv", help="Path to IPS officers CSV (e.g. MHA IPS Civil List export)")
    ap.add_argument("--source-label", default="", help="Source URL or label for CSV rows")
    args = ap.parse_args()

    officers = []
    if args.ias_csv:
        latest = load_latest_postings(args.postings_csv)
        officers.extend(load_service_csv(args.ias_csv, "IAS", latest, args.source_label))
    if args.ips_csv:
        officers.extend(load_service_csv(args.ips_csv, "IPS", None, args.source_label))

    # Merge verified WB district/state officers (deduplicated against CSV by service + name)
    existing_keys = {(o["service"], o["name"].lower()) for o in officers}
    for wb_row in load_wb_officers():
        k = (wb_row["service"], wb_row["name"].lower())
        if k not in existing_keys:
            officers.append(wb_row)
            existing_keys.add(k)
        else:
            # Enrich CSV row with verified WB phone/email/office/sourceUrl when present
            for o in officers:
                if o["service"] == wb_row["service"] and o["name"].lower() == wb_row["name"].lower():
                    for fld in ("district", "office", "phone", "email", "verifiedDate", "sourceUrl"):
                        if wb_row.get(fld) and not o.get(fld):
                            o[fld] = wb_row[fld]
                    if wb_row.get("placeOfPosting") and not o.get("placeOfPosting"):
                        o["placeOfPosting"] = wb_row["placeOfPosting"]
                    break

    officers.sort(key=lambda o: (o.get("state", ""), o.get("service", ""), o.get("name", "")))
    by_service = {"IAS": 0, "IPS": 0}
    by_state = {}
    with_posting = 0
    for o in officers:
        by_service[o["service"]] = by_service.get(o["service"], 0) + 1
        st = o.get("state") or "Unknown"
        by_state[st] = by_state.get(st, 0) + 1
        if o.get("placeOfPosting"):
            with_posting += 1

    out = {
        "schemaVersion": "1.0",
        "generated": str(date.today()),
        "sources": [
            "West Bengal District Who's Who & State Dept. Directories (places/wb_sector_officials.json)",
            "DoPT IAS Civil List (supremo.nic.in) — supply --ias-csv / --postings-csv for all-India expansion",
            "MHA IPS Civil List (ips.gov.in) — supply --ips-csv for all-India expansion",
        ],
        "summary": {
            "total": len(officers),
            "ias": by_service.get("IAS", 0),
            "ips": by_service.get("IPS", 0),
            "withPosting": with_posting,
            "statesCovered": len(by_state),
        },
        "byState": by_state,
        "officers": officers,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print(f"Wrote {OUT_PATH}: total={len(officers)} ias={by_service.get('IAS',0)} ips={by_service.get('IPS',0)} withPosting={with_posting} states={len(by_state)}")


if __name__ == "__main__":
    main()
