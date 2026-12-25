#!/usr/bin/env python3
"""Build a free, 1-tap daily X follow-up queue for unresolved Parishkar reports.

Uses zero X API credits: generates 1-tap X intent links for Day 7, Day 14,
and Day 30 unresolved reports, skips sensitive/review-only categories, caps
output at 3 drafts/day, and tracks sent stages in data/tweet-queue-state.json
so the same report is never queued twice at the same stage.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import pathlib
import re
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_STATE = ROOT / "data" / "tweet-queue-state.json"

# Categories requiring manual moderator review before any public social post
SENSITIVE_CATEGORIES = {
    "encroachment",
    "illegal_construction",
    "illegal_mining",
    "illegal_other",
}

STAGES = (
    (30, "30d"),
    (14, "14d"),
    (7, "7d"),
)
STAGE_RANK = {"": 0, "7d": 1, "14d": 2, "30d": 3}
SEVERITY_RANK = {"critical": 3, "severe": 2, "minor": 1}

CATEGORY_LABEL = {
    "garbage": "Garbage / dumping",
    "dumpsite": "Garbage dump",
    "drain": "Blocked drain",
    "road": "Road / pothole",
    "streetlight": "Broken streetlight",
    "water": "Water supply issue",
    "missing": "Missing cover / hazard",
    "hand_pump": "Broken hand pump",
    "anganwadi": "Anganwadi issue",
    "health_centre": "Health centre issue",
    "other": "Civic issue",
}


def load_config_defaults() -> tuple[str, str, str]:
    url = os.environ.get("SUPABASE_URL", "").strip()
    key = os.environ.get("SUPABASE_ANON_KEY", "").strip()
    site_url = os.environ.get("SITE_URL", "").strip()
    cfg = ROOT / "config.js"
    if cfg.exists() and (not url or not key or not site_url):
        text = cfg.read_text(encoding="utf-8", errors="ignore")
        if not url:
            m = re.search(r"SUPABASE_URL\s*:\s*['\"]([^'\"]+)['\"]", text)
            if m:
                url = m.group(1).strip()
        if not key:
            m = re.search(r"SUPABASE_ANON_KEY\s*:\s*['\"]([^'\"]+)['\"]", text)
            if m:
                key = m.group(1).strip()
        if not site_url:
            m = re.search(r"SITE_URL\s*:\s*['\"]([^'\"]+)['\"]", text)
            if m:
                site_url = m.group(1).strip()
    return url.rstrip("/"), key, site_url.rstrip("/")


def parse_iso(ts: str | None) -> dt.datetime | None:
    if not ts:
        return None
    try:
        s = ts.replace("Z", "+00:00")
        parsed = dt.datetime.fromisoformat(s)
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc)
    except ValueError:
        return None


def stage_for_age(days: int) -> str | None:
    for threshold, label in STAGES:
        if days >= threshold:
            return label
    return None


def place_label(report: dict) -> str:
    ward = report.get("ward")
    if ward not in (None, "", 0):
        return f"Ward {ward}"
    body = (report.get("body") or "").strip()
    block = (report.get("block") or "").strip()
    if body and block:
        return f"{body}, {block}"
    if body:
        return body
    if block:
        return f"{block} block"
    return "Purulia"


def build_tweet_text(report: dict, stage: str, days: int, base_url: str = "") -> str:
    cat = (report.get("category") or "other").strip().lower()
    cat_name = CATEGORY_LABEL.get(cat, "Civic issue")
    place = place_label(report)
    rid = str(report.get("id") or "").strip()
    day_num = stage[:-1]
    link = f"{base_url}/case.html?id={urllib.parse.quote(rid, safe='')}" if base_url else ""
    if link:
        text = (
            f"Day {day_num} follow-up: {cat_name} reported in {place} "
            f"has been open for {days} days. "
            f"Residents' report — please verify & update.\n{link}"
        )
        if len(text) > 275:
            text = f"Day {day_num} follow-up: {cat_name} in {place} ({days}d open).\n{link}"
    else:
        text = (
            f"Day {day_num} follow-up: {cat_name} reported in {place} "
            f"has been open for {days} days (Case {rid}). "
            f"Residents' report — please verify & update."
        )
    return text


def intent_url(text: str) -> str:
    return "https://x.com/intent/tweet?text=" + urllib.parse.quote(text, safe="")


def select_candidates(
    reports: list[dict],
    state: dict[str, str],
    now: dt.datetime,
    limit: int = 3,
    base_url: str = "",
) -> list[dict]:
    candidates: list[dict] = []
    for r in reports:
        status = (r.get("status") or "").strip().lower()
        if status != "open":
            continue
        cat = (r.get("category") or "other").strip().lower()
        if cat in SENSITIVE_CATEGORIES:
            continue
        rid = str(r.get("id") or "").strip()
        if not rid:
            continue
        created = parse_iso(r.get("created_at"))
        if not created:
            continue
        days = (now - created).days
        stage = stage_for_age(days)
        if not stage:
            continue
        prev = state.get(rid, "")
        if STAGE_RANK.get(stage, 0) <= STAGE_RANK.get(prev, 0):
            continue
        sev = (r.get("severity") or "").strip().lower()
        upvotes = int(r.get("upvotes") or r.get("seen_count") or 0)
        text = build_tweet_text(r, stage, days, base_url=base_url)
        candidates.append(
            {
                "id": rid,
                "stage": stage,
                "days": days,
                "category": cat,
                "place": place_label(r),
                "severity": sev,
                "upvotes": upvotes,
                "text": text,
                "intent_url": intent_url(text),
                "_sort": (
                    STAGE_RANK.get(stage, 0),
                    SEVERITY_RANK.get(sev, 0),
                    upvotes,
                    days,
                ),
            }
        )
    candidates.sort(key=lambda c: c["_sort"], reverse=True)
    selected = candidates[: max(0, limit)]
    for item in selected:
        item.pop("_sort", None)
    return selected


def fetch_open_reports(supabase_url: str, anon_key: str) -> list[dict]:
    if not supabase_url or not anon_key:
        raise RuntimeError("Missing SUPABASE_URL or SUPABASE_ANON_KEY")
    qs = urllib.parse.urlencode(
        {
            "select": "id,created_at,ward_no,category,severity,status,landmark,sla_days,area_kind,block_name",
            "status": "eq.open",
            "order": "created_at.asc",
            "limit": "200",
        }
    )
    req = urllib.request.Request(
        f"{supabase_url}/rest/v1/kasa_public_reports?{qs}",
        headers={
            "apikey": anon_key,
            "Authorization": f"Bearer {anon_key}",
            "Accept": "application/json",
            "User-Agent": "parishkar-tweet-queue/1.0",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    if not isinstance(data, list):
        return []
    out = []
    for r in data:
        row = dict(r)
        row.setdefault("ward", r.get("ward_no"))
        row.setdefault("body", r.get("landmark"))
        row.setdefault("block", r.get("block_name"))
        row.setdefault("upvotes", r.get("upvotes") or 0)
        out.append(row)
    return out


def format_markdown(items: list[dict], today: str) -> str:
    lines = [f"### Daily X Follow-up Queue ({today})", ""]
    lines.append("1-tap free drafts for unresolved reports (zero X API cost):")
    lines.append("")
    for idx, item in enumerate(items, 1):
        lines.append(
            f"**{idx}. [{item['stage'].upper()}] {item['place']} — {CATEGORY_LABEL.get(item['category'], item['category'])} ({item['days']}d open)**"
        )
        lines.append(f"> {item['text'].replace(chr(10), ' ')}")
        lines.append(f"- [Post on X →]({item['intent_url']})")
        lines.append("")
    return "\n".join(lines).strip() + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description="Generate free 1-tap X follow-up queue.")
    ap.add_argument("--state", type=pathlib.Path, default=DEFAULT_STATE)
    ap.add_argument("--out", type=pathlib.Path, default=None)
    ap.add_argument("--limit", type=int, default=3)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    state: dict[str, str] = {}
    if args.state.exists():
        state = json.loads(args.state.read_text(encoding="utf-8") or "{}")

    url, key, site_url = load_config_defaults()
    reports = fetch_open_reports(url, key)
    now = dt.datetime.now(dt.timezone.utc)
    items = select_candidates(reports, state, now=now, limit=args.limit, base_url=site_url)

    if not items:
        print("NO_NEW_DRAFTS")
        return 0

    md = format_markdown(items, now.strftime("%Y-%m-%d"))
    if args.out:
        args.out.write_text(md, encoding="utf-8")
    print(md)

    if not args.dry_run:
        for item in items:
            state[item["id"]] = item["stage"]
        args.state.parent.mkdir(parents=True, exist_ok=True)
        args.state.write_text(json.dumps(state, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
