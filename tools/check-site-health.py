#!/usr/bin/env python3
"""Automated link, shell, theme, and service-worker health check for Parishkar."""
from pathlib import Path
from bs4 import BeautifulSoup
import re
import sys

ROOT = Path(__file__).resolve().parent.parent
SKIP_SHELL = {"kasa.html", "og-card.html", "index.html"}


def main() -> int:
    errors = []
    html_files = sorted(ROOT.glob("*.html"))

    for p in html_files:
        raw = p.read_text(encoding="utf-8", errors="replace")
        soup = BeautifulSoup(raw, "html.parser")

        if p.name != "index.html" and "theme-init.js" not in raw:
            errors.append(f"{p.name}: missing theme-init.js")

        if p.name not in SKIP_SHELL:
            if "site-shell.css" not in raw or "site-shell.js" not in raw:
                errors.append(f"{p.name}: missing unified site-shell assets")

        for a in soup.find_all("a"):
            val = a.get("href", "")
            if not val or val.startswith(("http", "mailto:", "tel:", "#", "javascript:", "data:")):
                continue
            target = val.split("?")[0].split("#")[0]
            if target and not (ROOT / target).exists():
                errors.append(f"{p.name}: broken link -> {val}")

    sw_txt = (ROOT / "sw.js").read_text(encoding="utf-8", errors="replace")
    m = re.search(r"const SHELL = \[(.*?)\];", sw_txt, re.S)
    if m:
        for item in re.findall(r"'([^']+)'", m.group(1)):
            base = item.split("?")[0]
            if not (ROOT / base).exists():
                errors.append(f"sw.js: missing SHELL asset -> {item}")

    bn_short_re = re.compile(r"বাং(?![\u0980-\u09FF])")
    legacy_blue_re = re.compile(r"#1d70b8", re.I)
    legacy_alias_re = re.compile(r"var\(--(?:cream|amber|ink[23]?)\)")
    font_sheet_re = re.compile(r'<link[^>]+href="https://fonts\.googleapis\.com/css2\?[^"]*"[^>]*>', re.I)
    for p in html_files:
        raw = p.read_text(encoding="utf-8", errors="replace")
        if bn_short_re.search(raw):
            errors.append(f"{p.name}: abbreviated 'বাং' toggle label (use 'বাংলা')")
        if legacy_blue_re.search(raw):
            errors.append(f"{p.name}: legacy accent '#1D70B8' found (use '#1D4ED8')")
        if legacy_alias_re.search(raw):
            errors.append(f"{p.name}: deprecated CSS alias var(--cream/--amber/--ink*) found (use tokens.css)")
        font_links = font_sheet_re.findall(raw)
        if len(font_links) != 1:
            errors.append(f"{p.name}: expected 1 Google Fonts stylesheet link, found {len(font_links)}")
        elif "Noto+Sans+Bengali" not in font_links[0] or "Noto+Sans+Devanagari" not in font_links[0]:
            errors.append(f"{p.name}: Google Fonts link missing Noto Sans Bengali/Devanagari")

    if errors:
        print(f"FAIL ({len(errors)} issue(s)):")
        for e in errors:
            print("  -", e)
        return 1

    print(f"OK: {len(html_files)} HTML pages verified (0 broken links, 100% shell, theme & Indic font coverage, 0 abbreviated 'বাং' labels, 0 legacy accents/aliases, sw.js valid).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
