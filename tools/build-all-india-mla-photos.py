#!/usr/bin/env python3
"""Enrich places/mla/<state>.json with verified, legally reusable MLA portraits.

Sources supported (in priority order, matching tools/build-wb-neva-mlas.py &
tools/build-leader-photos.py):
  1. Saved official NeVA member-directory HTML (`--neva-html <file> --base-url <url>`)
     Same card schema (`div.col-item`, `a.card`, `img[src]`) used by WBLA/NeVA.
  2. Wikipedia REST summary + Wikimedia Commons file-page licence check (`--commons`)
     Strictly accepts only CC BY, CC BY-SA, CC0, PD-*, and GODL-India licences.
     Never guesses URLs, never hotlinks unlicensed press/social photos.

Usage:
  # Audit current photo coverage across all places/mla/*.json files:
  python3 tools/build-all-india-mla-photos.py --report

  # Import official portraits from a saved NeVA member-directory HTML export:
  python3 tools/build-all-india-mla-photos.py --state haryana --neva-html /tmp/hrla.html --base-url https://hrla.neva.gov.in

  # Fill remaining seats from Wikipedia / Wikimedia Commons (licence-checked, throttled):
  python3 tools/build-all-india-mla-photos.py --state haryana --commons --limit 25

  # Run Commons fallback across all 28 non-WB states (resumable, safe to stop/restart):
  python3 tools/build-all-india-mla-photos.py --all --commons --limit 50
"""
import argparse
import html as htmllib
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MLA_DIR = ROOT / 'places' / 'mla'
UA = 'ParishkarCivicBot/1.0 (https://archiboltmusk.github.io/parishkar; open civic data)'
SUMMARY = 'https://en.wikipedia.org/api/rest_v1/page/summary/'
COMMONS = 'https://commons.wikimedia.org/wiki/File:'
OPEN_LICENCE = re.compile(
    r'\b(cc[- ]by(?:-sa)?[- ]\d|cc0|public domain|pd-|godl-india)\b',
    re.I,
)
SKIP_FILE = re.compile(
    r'(placeholder|no[-_ ]?image|silhouette|emblem|logo|flag|coat_of_arms|map|seal|icon)',
    re.I,
)
SLEEP = 2.0


def clean(s):
    return re.sub(r'\s+', ' ', (s or '')).strip()


def norm(s):
    s = (s or '').lower()
    s = re.sub(r'\b(dr|smt|shri|sri|mr|mrs|ms|adv|prof|er|thiru|thirumathi|km|md|sk|ji)\.?\b', ' ', s)
    return re.sub(r'[^a-z0-9]+', '', s)


def get_text(url, timeout=15):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode('utf-8', 'ignore')
    except urllib.error.HTTPError as e:
        return e.code, ''
    except Exception:
        return 0, ''


def check_commons_licence(filename):
    """Query Commons imageinfo extmetadata API and return (ok, licence_str, author_str)."""
    api_url = (
        'https://commons.wikimedia.org/w/api.php?action=query&titles='
        + urllib.parse.quote('File:' + filename.replace(' ', '_'), safe='')
        + '&prop=imageinfo&iiprop=extmetadata&format=json'
    )
    st, body = get_text(api_url)
    if st != 200 or not body:
        return False, None, None
    try:
        data = json.loads(body)
        pages = (data.get('query') or {}).get('pages') or {}
        page_obj = next(iter(pages.values()), {})
        ii = (page_obj.get('imageinfo') or [{}])[0]
        meta = ii.get('extmetadata') or {}
    except Exception:
        return False, None, None
    lic = clean(re.sub(r'<[^>]+>', ' ', htmllib.unescape((meta.get('LicenseShortName') or {}).get('value') or '')))
    if not lic:
        lic = clean(re.sub(r'<[^>]+>', ' ', htmllib.unescape((meta.get('UsageTerms') or {}).get('value') or '')))
    if not OPEN_LICENCE.search(lic):
        return False, lic or None, None
    raw_auth = (meta.get('Artist') or {}).get('value') or ''
    author = clean(re.sub(r'<[^>]+>', ' ', htmllib.unescape(raw_auth)))[:120] or None
    return True, lic, author


def lookup_commons_photo(person_name):
    """Check English Wikipedia REST summary for a person, then verify Commons licence."""
    if not person_name or person_name.lower() in ('vacant', 'none', '—'):
        return None
    clean_name = re.sub(r'^(dr|smt|shri|sri|mr|mrs|ms|adv|prof|er|thiru|thirumathi)\.?\s+', '', person_name.strip(), flags=re.I)
    title = clean_name.replace(' ', '_')
    url = SUMMARY + urllib.parse.quote(title, safe='')
    st, body = get_text(url)
    if st != 200 or not body:
        return None
    try:
        j = json.loads(body)
    except json.JSONDecodeError:
        return None
    if j.get('type') == 'disambiguation':
        return None
    desc = (j.get('description') or '').lower()
    if not any(w in desc for w in ('politician', 'minister', 'mla', 'member of the legislative', 'legislator', 'indian', 'mp', 'speaker', 'leader')):
        # Guard against homonyms (actors, athletes, etc.)
        return None
    thumb = j.get('thumbnail') or {}
    orig = j.get('originalimage') or {}
    img_url = thumb.get('source') or orig.get('source')
    if not img_url or 'upload.wikimedia.org' not in img_url:
        return None
    if SKIP_FILE.search(img_url):
        return None
    m_fn = re.search(r'/([^/]+)$', urllib.parse.urlparse(orig.get('source') or img_url).path)
    if not m_fn:
        return None
    filename = urllib.parse.unquote(m_fn.group(1))
    ok, lic, author = check_commons_licence(filename)
    if not ok:
        return None
    return {
        'url': img_url,
        'page': COMMONS + urllib.parse.quote(filename.replace(' ', '_'), safe=''),
        'licence': lic,
        'author': author,
        'article': (j.get('content_urls') or {}).get('desktop', {}).get('page'),
        'source': 'commons',
    }


def parse_neva_html(html_path, base_url, state_name):
    """Parse saved NeVA member-directory HTML into list of portrait candidates."""
    try:
        from bs4 import BeautifulSoup
    except ImportError:
        raise SystemExit('Install beautifulsoup4: pip3 install beautifulsoup4')
    raw = Path(html_path).read_text(encoding='utf-8', errors='ignore')
    soup = BeautifulSoup(raw, 'html.parser')
    base = base_url.rstrip('/')
    out = []
    for card in soup.select('div.col-item'):
        a = card.select_one('a.card') or card.select_one('a[href*="Member/Details"]')
        href = (a.get('href') or '').strip() if a else ''
        profile_url = (base + href) if href.startswith('/') else (href or None)
        img = card.select_one('img')
        if not img:
            continue
        src = (img.get('src') or '').strip()
        if not src or SKIP_FILE.search(src):
            continue
        if src.startswith('/'):
            src = base + src
        src = src.replace('FileStructures//Member', 'FileStructures/Member')
        if not src.startswith('http'):
            continue
        name_en = clean(img.get('alt'))
        h3 = card.select_one('h3')
        h3_txt = clean(h3.get_text(' ', strip=True)) if h3 else ''
        if not name_en:
            name_en = h3_txt
        const_txt = ''
        for tr in card.select('tr'):
            tds = [clean(td.get_text(' ', strip=True)) for td in tr.select('td')]
            if len(tds) >= 2 and re.search(r'constituency|निर्বাচনী|निर्वाचन|தொகுதி', tds[0], re.I):
                const_txt = tds[1]
                break
        ac_match = re.search(r'(\d+)\s*$', const_txt)
        out.append({
            'name': name_en,
            'nameAlt': h3_txt,
            'constituency': const_txt,
            'ac': int(ac_match.group(1)) if ac_match else None,
            'photo': {
                'url': src,
                'page': profile_url or (base + '/'),
                'licence': f'Official {state_name} Assembly / NeVA',
                'author': f'{state_name} Legislative Assembly',
                'article': None,
                'source': 'neva',
            },
        })
    return out


def update_counts(doc):
    seats = doc.get('seats') or {}
    c = doc.setdefault('counts', {})
    c['total'] = len(seats)
    c['photo'] = sum(1 for v in seats.values() if isinstance(v, dict) and (v.get('photo') or {}).get('url'))
    return c


def print_report():
    total_seats = 0
    total_photos = 0
    print(f"{'State':22s} {'Photos':>10s} {'Coverage':>9s}  Sources")
    print('-' * 68)
    for p in sorted(MLA_DIR.glob('*.json')):
        d = json.loads(p.read_text(encoding='utf-8'))
        seats = d.get('seats') or {}
        n_total = len(seats)
        src_counts = {}
        n_photo = 0
        for v in seats.values():
            ph = v.get('photo') if isinstance(v, dict) else None
            if ph and ph.get('url'):
                n_photo += 1
                s = ph.get('source') or 'unknown'
                src_counts[s] = src_counts.get(s, 0) + 1
        total_seats += n_total
        total_photos += n_photo
        pct = f"{(100.0 * n_photo / n_total):.1f}%" if n_total else '—'
        print(f"{p.stem:22s} {n_photo:4d}/{n_total:<5d} {pct:>9s}  {src_counts if src_counts else '{}'}")
    print('-' * 68)
    pct_all = f"{(100.0 * total_photos / total_seats):.1f}%" if total_seats else '—'
    print(f"{'TOTAL':22s} {total_photos:4d}/{total_seats:<5d} {pct_all:>9s}")


def process_neva(state_slug, neva_html, base_url):
    path = MLA_DIR / f'{state_slug}.json'
    if not path.exists():
        raise SystemExit(f'Missing {path}')
    doc = json.loads(path.read_text(encoding='utf-8'))
    state_name = doc.get('state') or state_slug.replace('-', ' ').title()
    cards = parse_neva_html(neva_html, base_url, state_name)
    by_ac = {c['ac']: c for c in cards if c.get('ac') is not None}
    by_name = {}
    for c in cards:
        for nm in (c.get('name'), c.get('nameAlt')):
            k = norm(nm)
            if k:
                by_name.setdefault(k, c)
    matched = 0
    seats = doc.get('seats') or {}
    for sk, rec in seats.items():
        if not isinstance(rec, dict) or (rec.get('photo') or {}).get('url'):
            continue
        hit = None
        if rec.get('ac') in by_ac:
            hit = by_ac[rec['ac']]
        if not hit:
            hit = by_name.get(norm(rec.get('person')))
        if hit:
            rec['photo'] = hit['photo']
            matched += 1
    doc.setdefault('sources', {})['neva'] = base_url.rstrip('/') + '/'
    doc['sources']['nevaChecked'] = date.today().isoformat()
    c = update_counts(doc)
    path.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"{state_slug}: added {matched} NeVA portraits (total {c['photo']}/{c['total']})")


def process_commons(state_slug, limit=None):
    path = MLA_DIR / f'{state_slug}.json'
    if not path.exists():
        return
    doc = json.loads(path.read_text(encoding='utf-8'))
    seats = doc.get('seats') or {}
    checked = 0
    added = 0
    for sk, rec in seats.items():
        if limit is not None and checked >= limit:
            break
        if not isinstance(rec, dict) or (rec.get('photo') or {}).get('url'):
            continue
        person = rec.get('person')
        if not person or person.lower() == 'vacant':
            continue
        checked += 1
        photo = lookup_commons_photo(person)
        if photo:
            rec['photo'] = photo
            added += 1
            print(f"  [OK] {state_slug}/{sk}: {person} ({photo['licence']})")
        time.sleep(SLEEP)
    if added:
        doc.setdefault('sources', {})['photos'] = 'https://commons.wikimedia.org'
        doc['sources']['photosChecked'] = date.today().isoformat()
        c = update_counts(doc)
        path.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
        print(f"{state_slug}: added {added} Commons portraits ({checked} checked, total {c['photo']}/{c['total']})")
    else:
        print(f"{state_slug}: 0 new Commons portraits ({checked} checked)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--report', action='store_true', help='Print per-state MLA photo coverage table')
    ap.add_argument('--state', help='State slug (e.g. haryana, bihar, tamil-nadu)')
    ap.add_argument('--all', action='store_true', help='Process all non-WB state JSON files')
    ap.add_argument('--neva-html', help='Path to saved NeVA member-directory HTML export')
    ap.add_argument('--base-url', help='Base URL of the NeVA portal (e.g. https://hrla.neva.gov.in)')
    ap.add_argument('--commons', action='store_true', help='Query Wikipedia/Wikimedia Commons with licence check')
    ap.add_argument('--limit', type=int, default=None, help='Max seats to query per state for --commons')
    args = ap.parse_args()

    if args.report or (not args.state and not args.all):
        print_report()
        return

    if args.neva_html:
        if not args.state or not args.base_url:
            raise SystemExit('--neva-html requires both --state and --base-url')
        process_neva(args.state, args.neva_html, args.base_url)

    if args.commons:
        targets = [args.state] if args.state else sorted(
            p.stem for p in MLA_DIR.glob('*.json') if p.stem != 'west-bengal'
        )
        for st in targets:
            process_commons(st, limit=args.limit)


if __name__ == '__main__':
    main()
