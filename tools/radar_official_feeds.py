#!/usr/bin/env python3
"""Official public-record RSS/Atom feed adapter for Parishkar Radar.

Single polite GET per feed; refuses non-200 responses, never bypasses CAPTCHAs,
and emits only verbatim official titles, publication dates, and source URLs
tagged as evidence_tier='official_press_release'.
"""
from __future__ import annotations

import hashlib
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Sequence

USER_AGENT = "ParishkarAuditBot/1.0"

ACCOUNTABILITY_KEYWORDS = (
    "audit",
    "cag",
    "cvc",
    "cbi",
    "vigilance",
    "chargesheet",
    "tender",
    "procurement",
    "bribery",
    "corruption",
    "disproportionate assets",
    "debarment",
    "penalty",
    "recovery",
    "ngt",
    "fir",
)


def _strip_ns(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower() if "}" in tag else tag.lower()


def _text(el: ET.Element | None) -> str:
    return " ".join((el.text or "").split()) if el is not None else ""


def match_keywords(title: str, summary: str = "") -> List[str]:
    blob = f"{title} {summary}".lower()
    return [kw for kw in ACCOUNTABILITY_KEYWORDS if kw in blob]


def parse_feed_xml(
    xml_text: str,
    *,
    source_id: str,
    agency: str,
    only_matched: bool = False,
) -> List[Dict[str, Any]]:
    """Parse RSS 2.0 or Atom XML into normalized official-record notice dicts."""
    if not xml_text or not xml_text.strip():
        return []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return []

    items: List[Dict[str, Any]] = []
    seen: set[str] = set()

    for node in root.iter():
        tag = _strip_ns(node.tag)
        if tag not in ("item", "entry"):
            continue
        title = ""
        url = ""
        published = ""
        summary = ""
        for child in node:
            ctag = _strip_ns(child.tag)
            if ctag == "title" and not title:
                title = _text(child)
            elif ctag == "link" and not url:
                href = (child.attrib.get("href") or "").strip()
                url = href or _text(child)
            elif ctag in ("pubdate", "published", "updated") and not published:
                published = _text(child)
            elif ctag in ("description", "summary") and not summary:
                summary = _text(child)[:320]

        if not title or not url:
            continue
        matched = match_keywords(title, summary)
        if only_matched and not matched:
            continue
        fp = hashlib.sha256(f"{agency}|{title}|{url}".encode("utf-8")).hexdigest()
        if fp in seen:
            continue
        seen.add(fp)
        items.append({
            "source_id": source_id,
            "agency": agency,
            "title": title,
            "url": url,
            "published_at": published,
            "keywords_matched": matched,
            "sha256": fp,
            "evidence_tier": "official_press_release",
        })
    return items


def fetch_official_feeds(
    feeds: Sequence[Dict[str, Any]],
    *,
    timeout: int = 12,
    only_matched: bool = True,
) -> Dict[str, Any]:
    """Fetch configured official RSS/Atom feeds politely and return notices + fetch log."""
    notices: List[Dict[str, Any]] = []
    log: List[Dict[str, Any]] = []
    seen_sha: set[str] = set()

    for feed in feeds:
        if not feed or not feed.get("url"):
            continue
        sid = str(feed.get("id") or "feed")
        agency = str(feed.get("agency") or sid)
        url = str(feed["url"]).strip()
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                status = getattr(resp, "status", 200)
                if status != 200:
                    log.append({"id": sid, "url": url, "status": status, "count": 0})
                    continue
                raw = resp.read().decode("utf-8", errors="replace")
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            log.append({"id": sid, "url": url, "status": "error", "error": str(exc)[:160], "count": 0})
            continue

        parsed = parse_feed_xml(raw, source_id=sid, agency=agency, only_matched=only_matched)
        added = 0
        for row in parsed:
            if row["sha256"] in seen_sha:
                continue
            seen_sha.add(row["sha256"])
            notices.append(row)
            added += 1
        log.append({"id": sid, "url": url, "status": 200, "count": added})

    return {"notices": notices, "fetch_log": log}
