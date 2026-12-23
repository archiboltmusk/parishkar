#!/usr/bin/env python3
"""Layer 5 — Automated Investigator Dossier & Action Packet Builder for Parishkar Radar.

Generates strictly factual, Layer-4-linted Markdown evidence dossiers and
pre-filled Section 6(1) RTI applications from Layer 2 anomaly reports, ready
to share with independent newsrooms, audit committees, or public-interest counsel.

Zero external dependencies (Python 3 standard library only).
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

try:
    import radar_anomaly as ra
    import radar_safety as rs
except ImportError:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import radar_anomaly as ra
    import radar_safety as rs


def build_rti_draft(tender_row: Dict[str, Any], applicant_name: str = "[Your Full Name]", applicant_addr: str = "[Your Full Postal Address]") -> str:
    """Generate a pre-filled Section 6(1) RTI application tailored to the flagged tender."""
    tid = tender_row.get("id") or "[Insert Tender ID]"
    title = tender_row.get("title") or "[Insert Work Name]"
    dept = tender_row.get("department") or "[Department / Office]"
    district = tender_row.get("district") or "[District]"
    pub_date = tender_row.get("published_date") or "[DD/MM/YYYY]"
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    return "\n".join([
        "To,",
        "The Public Information Officer (PIO),",
        f"{dept}, {district}",
        "",
        f"Date: {today}",
        f"Subject: Application under Section 6(1) of the RTI Act, 2005 regarding Tender ID: {tid}",
        "",
        "Sir/Madam,",
        "",
        f"I, {applicant_name}, a citizen of India residing at {applicant_addr}, request certified copies of the following public records for \"{title}\" (Tender ID: {tid}, published {pub_date}):",
        "",
        "1. Complete Comparative Statement and Technical Evaluation Committee (TEC) report showing all participating bidders, qualification status, and recorded reasons for any Cover-1 disqualification.",
        "2. Internal file notings, approval notes, and corrigendums relating to eligibility criteria and contract award.",
        "3. Copy of the issued Work Order / Contract Agreement, winning L1 value, original Estimated Contract Value (ECV), and stipulated completion date.",
        "4. Details and approval notings for any post-award cost revisions, supplementary items, or variation/change orders.",
        "5. Certified extracts of the Measurement Book (MB), Running Account (RA) bills paid, and third-party quality test reports.",
        "6. Name and designation of the supervising Junior Engineer / Assistant Engineer certifying the bills.",
        "",
        "(If any item pertains to another office, kindly transfer under Section 6(3) of the RTI Act, 2005 within 5 days.)",
        "",
        "Fee: Rs. 10/- enclosed (IPO / DD / online portal receipt). BPL exemption applies where card is attached.",
        "",
        "Yours faithfully,",
        applicant_name,
        applicant_addr,
    ])


def build_investigator_dossier_markdown(
    tender_row: Dict[str, Any],
    entity_edges: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Assemble a complete, defamation-safe Markdown dossier and verify it via Layer 4 lint."""
    tid = tender_row.get("id") or "Unknown"
    title = tender_row.get("title") or "Untitled Public Work"
    dept = tender_row.get("department") or "Unknown Department"
    ward = tender_row.get("ward") or "Unassigned"
    district = tender_row.get("district") or "Unspecified"
    score = tender_row.get("triage_score", 0)
    ecv = tender_row.get("ecv_lakh")
    l1 = tender_row.get("l1_lakh")
    winner = tender_row.get("winner") or "Not disclosed"
    flags = tender_row.get("flags") or []
    src = tender_row.get("source_url") or "Public e-procurement portal"
    rhash = tender_row.get("record_hash") or "Not computed"
    edges = entity_edges or []

    lines: List[str] = [
        f"# Public-Audit Evidence Dossier — Tender {tid}",
        "",
        "> **Scope Notice:** This dossier compiles verifiable public procurement records and deterministic statistical triage flags. It makes no legal or factual accusation of wrongdoing; every signal below is intended for formal RTI verification and physical site inspection.",
        "",
        "## 1. Official Record Summary",
        f"- **Tender ID:** `{tid}`",
        f"- **Work / Title:** {title}",
        f"- **Procuring Office:** {dept} ({district}, Ward: {ward})",
        f"- **Estimated Contract Value (ECV):** ₹{ecv} Lakh" if ecv is not None else "- **Estimated Contract Value (ECV):** Not listed",
        f"- **Lowest Quoted Bid (L1):** ₹{l1} Lakh" if l1 else "- **Lowest Quoted Bid (L1):** Not listed",
        f"- **Recorded Winner:** {winner}",
        f"- **Timeline:** Published `{tender_row.get('published_date') or 'N/A'}` · Closing `{tender_row.get('closing_date') or 'N/A'}`",
        f"- **Composite Triage Score:** **{score}/100**",
        f"- **Source Reference:** `{src}`",
        f"- **Record SHA-256:** `{rhash}`",
        "",
        "## 2. Triggered Statistical & Record Flags",
    ]
    if flags:
        for fl in flags:
            lines.append(f"- `{fl}`")
    else:
        lines.append("- No deterministic red-flag thresholds triggered.")

    lines.extend(["", "## 3. Connected Entity Records"])
    if edges:
        for e in edges:
            lines.append(f"- **{e['source']}** <-> **{e['target']}** (`{e['link_type']}`: `{e['shared_value']}`)")
    else:
        lines.append("- No shared director, address, phone, or PAN links found in current dataset.")

    lines.extend([
        "",
        "## 4. Citizen Ground-Truth Verification Checklist",
        "- [ ] Visit work site and confirm whether physical work matches official description",
        "- [ ] Photograph Citizen Information Board (contractor, work order #, cost, DLP period)",
        "- [ ] Scrub EXIF/GPS metadata before publishing or sharing field photos",
        "- [ ] Compare physical dimensions/materials against Measurement Book (MB) extracts once received",
        "",
        "## 5. Pre-Filled Section 6(1) RTI Draft",
        "```text",
        build_rti_draft(tender_row),
        "```",
        "",
        "## 6. Distribution & Follow-Up Channels",
        "- File RTI with procuring office PIO (₹10 fee; 30-day statutory clock)",
        "- Archive official reply in Parishkar RTI Vault (`rti-vault.html`) & Open Data snapshots (`open-data.html`)",
        "- Share verified record packet with independent document-driven newsrooms or state audit committees if material discrepancies are confirmed",
    ])

    markdown = "\n".join(lines) + "\n"
    lint = rs.lint_factual_language(markdown)
    return {
        "tender_id": tid,
        "triage_score": score,
        "safety_lint": lint,
        "markdown": markdown,
    }


def main(argv: Optional[List[str]] = None) -> int:
    ap = argparse.ArgumentParser(description="Build Layer 5 investigator dossiers from a Layer 1 feed or Layer 2 anomaly report.")
    ap.add_argument("input_json", help="Path to unified radar feed or anomaly report JSON")
    ap.add_argument("--tender-id", help="Optional specific Tender ID (defaults to highest-scoring tender)")
    ap.add_argument("--out", help="Optional output Markdown path (defaults to stdout)")
    args = ap.parse_args(argv)

    raw = json.loads(Path(args.input_json).read_text(encoding="utf-8"))
    report = raw if "ranked_tenders" in raw else ra.run_radar_engine(raw)
    ranked = report.get("ranked_tenders") or []
    if not ranked:
        print("No tenders found in input.", file=sys.stderr)
        return 1

    target = ranked[0]
    if args.tender_id:
        matches = [r for r in ranked if str(r.get("id")) == args.tender_id]
        if not matches:
            print(f"Tender ID not found: {args.tender_id}", file=sys.stderr)
            return 1
        target = matches[0]

    edges = (report.get("entity_graph") or {}).get("edges") or []
    dossier = build_investigator_dossier_markdown(target, entity_edges=edges)
    if not dossier["safety_lint"]["safe"]:
        print(f"Safety lint failed: {dossier['safety_lint']}", file=sys.stderr)
        return 1

    if args.out:
        Path(args.out).write_text(dossier["markdown"], encoding="utf-8")
    else:
        print(dossier["markdown"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
