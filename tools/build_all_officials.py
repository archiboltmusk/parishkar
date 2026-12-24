#!/usr/bin/env python3
"""Build compact nationwide index of all verified government officials for promises.html."""
import glob
import json
import os
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "places", "in", "all_officials.json")


def clean(val):
    return " ".join(str(val or "").split()).strip()


def load_json(rel):
    path = os.path.join(ROOT, rel)
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def main():
    officials = []
    counts = {}

    def add(name, role, cat, state, party="", url="", source=""):
        n = clean(name)
        if not n or n.lower() in ("vacant", "none", "tbd", "n/a", "-", "seat vacant"):
            return
        row = {
            "n": n,
            "r": clean(role),
            "c": cat,
            "s": clean(state) or "India",
        }
        p = clean(party)
        if p:
            row["p"] = p
        if url:
            row["u"] = url
        if source:
            row["src"] = source
        officials.append(row)
        counts[cat] = counts.get(cat, 0) + 1

    # 1. Union Council of Ministers
    um = load_json("places/union_ministers.json") or {}
    for m in um.get("ministers") or []:
        rank = clean(m.get("rank")) or "Minister"
        port = clean(m.get("portfolio"))
        role = f"Union {rank}" + (f" · {port}" if port else "")
        add(m.get("name"), role, "union_minister", m.get("state") or "India", m.get("party"), "offices.html#all-india-directory")

    # 2. Chief Ministers & Governors / UT Heads
    ex = load_json("places/in_executives.json") or {}
    for st in (ex.get("states") or []) + (ex.get("union_territories") or []):
        sname = clean(st.get("name"))
        if st.get("cm"):
            add(st.get("cm"), f"Chief Minister · {sname}", "cm", sname, st.get("cm_party"), "offices.html#all-india-directory")
        if st.get("governor"):
            ht = clean(st.get("head_title")) or "Governor"
            add(st.get("governor"), f"{ht} · {sname}", "governor", sname, "", "offices.html#all-india-directory")

    # 3. Lok Sabha MPs (all 36 states/UTs)
    for path in sorted(glob.glob(os.path.join(ROOT, "places", "mp", "*.json"))):
        slug = os.path.splitext(os.path.basename(path))[0]
        with open(path, encoding="utf-8") as f:
            d = json.load(f)
        sname = clean(d.get("state")) or slug.replace("-", " ").title()
        for seat_key, s in (d.get("seats") or {}).items():
            if s.get("vacant"):
                continue
            mp = s.get("mp") or {}
            seat_name = clean(s.get("name")) or seat_key
            add(
                mp.get("name"),
                f"MP (Lok Sabha) · {seat_name}",
                "mp",
                sname,
                mp.get("party"),
                f"mp.html?state={slug}&seat={seat_key}",
            )

    # 4. West Bengal State Ministers
    wbm = load_json("places/wb_ministers.json") or {}
    for m in wbm.get("ministers") or []:
        rank_map = {"cm": "Chief Minister", "cabinet": "Cabinet Minister", "mos_ic": "MoS (I/C)", "mos": "MoS"}
        rk = rank_map.get(clean(m.get("rank")).lower(), "Minister")
        ports = ", ".join(clean(x) for x in (m.get("portfolios") or [])[:2] if clean(x))
        role = f"WB {rk}" + (f" · {ports}" if ports else "")
        ac = m.get("ac")
        url = f"mla.html?ac={ac}" if ac else "offices.html"
        add(m.get("name"), role, "state_minister", "West Bengal", "", url)

    # 5. MLAs across India
    am = load_json("places/in/all_mlas.json") or {}
    for m in am.get("mlas") or []:
        if m.get("vac") or not m.get("m"):
            continue
        sslug = clean(m.get("s"))
        sname = clean(m.get("sn")) or sslug.replace("-", " ").title()
        ac = m.get("ac")
        ac_name = clean(m.get("n"))
        role = f"MLA · AC {ac} {ac_name}".strip() if ac else f"MLA · {ac_name}".strip()
        url = f"mla.html?ac={ac}" if sslug == "west-bengal" and ac else f"mla.html?state={sslug}"
        add(m.get("m"), role, "mla", sname, m.get("p"), url)

    # 6. WB District Officials (DM / SP / ADM / etc.)
    wbo = load_json("places/wb_officials.json") or {}
    for dslug, dobj in sorted((wbo.get("districts") or {}).items()):
        dname = dslug.replace("-", " ").title()
        src = clean(dobj.get("source"))
        for key, val in dobj.items():
            if key == "source":
                continue
            if isinstance(val, dict) and val.get("name"):
                role = clean(val.get("role")) or key.upper()
                add(val.get("name"), f"{role} · {dname}", "district_officer", "West Bengal", "", "offices.html", src)
            elif isinstance(val, list):
                for item in val:
                    if isinstance(item, dict) and item.get("name"):
                        role = clean(item.get("role")) or key.upper()
                        add(item.get("name"), f"{role} · {dname}", "district_officer", "West Bengal", "", "offices.html", src)

    # 7. WB Municipal / ULB Executives
    ulbs = load_json("places/wb_ulb_executives.json") or {}
    for u in ulbs.get("ulbs") or []:
        if not isinstance(u, dict):
            continue
        uname = clean(u.get("ulb") or u.get("name"))
        dist = clean(u.get("district"))
        place_lbl = f"{uname} ({dist})" if uname and dist else (uname or dist or "West Bengal")
        for key, label in (("eo", "Executive Officer"), ("fo", "Finance Officer"), ("chairman", "Chairperson"), ("chairperson", "Chairperson")):
            entry = u.get(key)
            if isinstance(entry, dict) and entry.get("name"):
                add(entry.get("name"), f"{label} · {place_lbl}", "municipal", "West Bengal", "", "municipality.html")
            elif isinstance(entry, str) and entry.strip():
                add(entry, f"{label} · {place_lbl}", "municipal", "West Bengal", "", "municipality.html")

    # 8. Kolkata Municipal Corporation Councillors
    kmc = load_json("places/kolkata_councillors.json") or {}
    for wkey, wobj in sorted((kmc.get("wards") or {}).items()):
        if not isinstance(wobj, dict):
            continue
        cname = wobj.get("councillor") or wobj.get("name")
        if cname:
            add(cname, f"Councillor · KMC Ward {wkey}", "municipal", "West Bengal", wobj.get("party"), "ward.html")

    payload = {
        "updated": date.today().isoformat(),
        "total": len(officials),
        "counts": counts,
        "officials": officials,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    size_kb = os.path.getsize(OUT_PATH) / 1024
    print(f"Wrote {OUT_PATH}: {len(officials)} officials ({size_kb:.1f} KB)")
    print("Counts:", json.dumps(counts, indent=2))


if __name__ == "__main__":
    main()
