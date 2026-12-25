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
            errors.append(f"{p.name}: legacy accent '#1D70B8' found (use '#DC2626')")
        if legacy_alias_re.search(raw):
            errors.append(f"{p.name}: deprecated CSS alias var(--cream/--amber/--ink*) found (use tokens.css)")
        font_links = font_sheet_re.findall(raw)
        if len(font_links) != 1:
            errors.append(f"{p.name}: expected 1 Google Fonts stylesheet link, found {len(font_links)}")
        elif "Noto+Sans+Bengali" not in font_links[0] or "Noto+Sans+Devanagari" not in font_links[0]:
            errors.append(f"{p.name}: Google Fonts link missing Noto Sans Bengali/Devanagari")

    slideout_js = ROOT / "kasa-slideout.js"
    if slideout_js.exists():
        sj = slideout_js.read_text(encoding="utf-8", errors="replace")
        if 'endsWith("/kasa.html")' not in sj or "close();" not in sj:
            errors.append("kasa-slideout.js: missing anti-nesting guard for kasa.html inside iframe")
    else:
        errors.append("kasa-slideout.js: file missing")

    slideout_pages = (
        "mp.html", "mla.html", "ward.html", "case.html", "helplines.html",
        "communities.html", "demands.html", "adopt.html", "events.html",
        "calendar.html", "toilets.html", "schools.html", "waste.html",
        "join.html", "suggest-feature.html",
    )
    kasa_link_re = re.compile(r'<a\b([^>]*?href="kasa\.html[^"]*"[^>]*?)>', re.I)
    for sp in slideout_pages:
        sp_path = ROOT / sp
        if not sp_path.exists():
            continue
        sp_raw = sp_path.read_text(encoding="utf-8", errors="replace")
        for m in kasa_link_re.finditer(sp_raw):
            if not re.search(r"\btarget\s*=", m.group(1), re.I):
                errors.append(f"{sp}: kasa.html link missing target=\"_top\" inside slide-out iframe")

    # Ratchet guard: prevent new hardcoded Purulia strings in shared JS modules.
    # Exempt official handles/domains; use {place} in kasa-i18n.js or KasaPacks data instead.
    place_re = re.compile(r"purulia|পুরুলিয়া|पुरुलिया", re.I)
    place_exempt_re = re.compile(r"parishkarpurulia|purulia\.gov\.in|archiboltmusk\.github\.io/parishkar", re.I)
    place_allowlist = {
        "kasa-i18n.js": 15,
        "kasa-packs.js": 17,
        "site-shell.js": 8,
        "kasa-upgrades.js": 17,
        "kasa-slideout.js": 1,
    }
    for rel, max_hits in place_allowlist.items():
        fp = ROOT / rel
        if not fp.exists():
            continue
        hits = 0
        for line in fp.read_text(encoding="utf-8", errors="replace").splitlines():
            hits += len(place_re.findall(place_exempt_re.sub("", line)))
        if hits > max_hits:
            errors.append(
                f"{rel}: {hits} hardcoded Purulia reference(s) exceeds ratchet limit {max_hits} "
                f"(use {{place}} or KasaPacks config instead)"
            )

    # Security regression checks: no target="_blank" without rel="noopener", no eval/Function/document.write
    sec_skip = {"admin.html", "admin.js", "poster.html", "og-card.html", "i18n.js"}
    dangerous_sink_re = re.compile(r"\beval\s*\(|\bnew\s+Function\b|document\.write\s*\(")
    for p in html_files:
        if p.name in sec_skip:
            continue
        raw = p.read_text(encoding="utf-8", errors="replace")
        soup = BeautifulSoup(raw, "html.parser")
        for a in soup.find_all("a", target="_blank"):
            rel = " ".join(a.get("rel", [])).lower()
            if "noopener" not in rel:
                errors.append(f"{p.name}: target=\"_blank\" link missing rel=\"noopener\" -> {a.get('href', '')}")
        if dangerous_sink_re.search(raw):
            errors.append(f"{p.name}: dangerous JS sink (eval/new Function/document.write) found")
    for j in sorted(ROOT.glob("*.js")):
        if j.name in sec_skip:
            continue
        jraw = j.read_text(encoding="utf-8", errors="replace")
        if dangerous_sink_re.search(jraw):
            errors.append(f"{j.name}: dangerous JS sink (eval/new Function/document.write) found")

    for css_name in ("civic-stack.css", "demands-live.css", "city-hub.css"):
        cp = ROOT / css_name
        if cp.exists() and "var(--ink" in cp.read_text(encoding="utf-8", errors="replace"):
            errors.append(f"{css_name}: uses reversed var(--ink) token; use var(--text-primary) instead")

    if errors:
        print(f"FAIL ({len(errors)} issue(s)):")
        for e in errors:
            print("  -", e)
        return 1

    sw_path = ROOT / "sw.js"
    if sw_path.exists():
        sw_txt = sw_path.read_text(encoding="utf-8", errors="replace")
        if not re.search(r"const\s+VERSION\s*=\s*['\"]kasa-v\d+-\d+['\"]", sw_txt):
            errors.append("sw.js: VERSION constant missing or not matching kasa-v<major>-<n>")
        else:
            import subprocess
            try:
                diff = subprocess.check_output(["git", "diff", "--name-only"], cwd=ROOT, text=True).splitlines()
                shell_touched = [f for f in diff if f.endswith((".html", ".js", ".css")) and f != "sw.js"]
                if shell_touched and "sw.js" not in diff:
                    print(f"WARN: {len(shell_touched)} unstaged web asset(s) modified without bumping sw.js VERSION ({', '.join(shell_touched[:4])})")
            except Exception:
                pass

    if errors:
        print(f"FAIL ({len(errors)} issue(s)):")
        for e in errors:
            print("  -", e)
        return 1

    print(f"OK: {len(html_files)} HTML pages verified (0 broken links, 100% shell, theme & Indic font coverage, 0 abbreviated 'বাং' labels, 0 legacy accents/aliases, hardcoding ratchet OK, sw.js valid).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
