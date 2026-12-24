#!/usr/bin/env python3
"""Idempotently enrich all public Parishkar HTML pages with missing canonical links,
og:image preview tags, and compact Schema.org JSON-LD (WebPage + BreadcrumbList).

Skips admin.html, poster.html, and og-card.html. Safe to re-run anytime.
"""
from html import unescape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
BASE_URL = "https://archiboltmusk.github.io/parishkar/"
OG_IMAGE = BASE_URL + "og-bengal.jpg"
SKIP = {"admin.html", "poster.html", "og-card.html"}


def extract_title(html: str, fallback: str) -> str:
    m = re.search(r"<title[^>]*>(.*?)</title>", html, re.I | re.S)
    if not m:
        return fallback
    return re.sub(r"\s+", " ", unescape(m.group(1))).strip()


def extract_desc(html: str) -> str:
    m = re.search(
        r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)["\']',
        html,
        re.I,
    )
    if not m:
        m = re.search(
            r'<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']description["\']',
            html,
            re.I,
        )
    return re.sub(r"\s+", " ", unescape(m.group(1))).strip() if m else ""


def build_json_ld(name: str, url: str, title: str, desc: str) -> str:
    short_name = title.split("—")[0].split("|")[0].strip() or name.replace(".html", "")
    items = [
        {"@type": "ListItem", "position": 1, "name": "Parishkar", "item": BASE_URL}
    ]
    if name != "index.html":
        items.append({"@type": "ListItem", "position": 2, "name": short_name, "item": url})
    data = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": title,
        "url": url,
        "description": desc,
        "isPartOf": {"@type": "WebSite", "name": "Parishkar", "url": BASE_URL},
        "breadcrumb": {"@type": "BreadcrumbList", "itemListElement": items},
    }
    return '<script type="application/ld+json">' + json.dumps(data, ensure_ascii=False) + "</script>"


def main() -> None:
    updated = 0
    counts = {"canonical": 0, "og_image": 0, "json_ld": 0}
    for path in sorted(ROOT.glob("*.html")):
        if path.name in SKIP:
            continue
        html = path.read_text(encoding="utf-8")
        if "</head>" not in html.lower():
            continue

        page_url = BASE_URL if path.name == "index.html" else BASE_URL + path.name
        title = extract_title(html, path.name.replace(".html", "").title() + " — Parishkar")
        desc = extract_desc(html)

        additions = []
        if not re.search(r'<link[^>]+rel=["\']canonical["\']', html, re.I):
            additions.append(f'<link rel="canonical" href="{page_url}">')
            counts["canonical"] += 1
        if not re.search(r'<meta[^>]+property=["\']og:image["\']', html, re.I):
            additions.append(f'<meta property="og:image" content="{OG_IMAGE}">')
            counts["og_image"] += 1
        if "application/ld+json" not in html.lower():
            additions.append(build_json_ld(path.name, page_url, title, desc))
            counts["json_ld"] += 1

        if additions:
            block = "\n".join(additions) + "\n</head>"
            new_html = re.sub(r"</head>", lambda _: block, html, count=1, flags=re.I)
            path.write_text(new_html, encoding="utf-8")
            updated += 1

    print(
        f"OK: enriched {updated} page(s) "
        f"(+{counts['canonical']} canonical, +{counts['og_image']} og:image, +{counts['json_ld']} json-ld)"
    )


if __name__ == "__main__":
    main()
