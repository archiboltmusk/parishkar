#!/usr/bin/env python3
"""Build statewide West Bengal WBCS (Exe.) & key field officers dataset from official district Who's Who pages.

Fetches all 22 West Bengal S3WaaS district portals + Kolkata Collectorate:
- Preserves cadre tags (WBCS (Exe.), IAS, WBA&AS, WBPS, etc.)
- Categorizes officers by job role: dm, adm, sdo, bdo, eo, deputy_collector, other
- Outputs wb_wbcs_officers.json
"""
import html, json, re, ssl, urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date
from pathlib import Path

UA = 'Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)'
OUT = Path(__file__).resolve().parent / 'wb_wbcs_officers.json'

SITES = {
    'alipurduar': 'https://alipurduar.gov.in/about-district/whos-who/',
    'bankura': 'https://bankura.gov.in/whos-who/',
    'birbhum': 'https://birbhum.gov.in/whos-who/',
    'cooch-behar': 'https://coochbehar.gov.in/about-district/whos-who/',
    'dakshin-dinajpur': 'https://ddinajpur.nic.in/about-district/whos-who/',
    'darjeeling': 'https://darjeeling.gov.in/about-district/whos-who/',
    'hooghly': 'https://hooghly.gov.in/about-district/whos-who/',
    'howrah': 'https://howrah.gov.in/whos-who/',
    'jalpaiguri': 'https://jalpaiguri.gov.in/whos-who/',
    'jhargram': 'https://jhargram.gov.in/about-district/whos-who/',
    'kalimpong': 'https://kalimpong.gov.in/about-district/whos-who/',
    'kolkata': 'https://kolkatacollectorate.wb.gov.in/whos-who/',
    'malda': 'https://malda.gov.in/about-district/whos-who/',
    'murshidabad': 'https://murshidabad.gov.in/about-district/whos-who/',
    'nadia': 'https://nadia.gov.in/about-district/whos-who/',
    'north-24-parganas': 'https://north24parganas.gov.in/about-district/whos-who/',
    'paschim-bardhaman': 'https://paschimbardhaman.gov.in/about-district/whos-who/',
    'paschim-medinipur': 'https://paschimmedinipur.gov.in/about-district/whos-who/',
    'purba-bardhaman': 'https://purbabardhaman.gov.in/about-district/whos-who/',
    'purba-medinipur': 'https://purbamedinipur.gov.in/about-district/whos-who/',
    'purulia': 'https://purulia.gov.in/whos-who/',
    'south-24-parganas': 'https://s24pgs.gov.in/about-district/whos-who/',
    'uttar-dinajpur': 'https://uttardinajpur.gov.in/about-district/whos-who/',
}

CTX = ssl.create_default_context()


def fetch(url):
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, context=CTX, timeout=25) as r:
                return r.read().decode('utf-8', errors='ignore')
        except Exception:
            if attempt == 1:
                return None


def clean(s):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', s))).strip()


def clean_email(s):
    if not s:
        return ''
    s = s.replace('[at]', '@').replace('[dot]', '.').replace('(at)', '@').replace('(dot)', '.')
    s = re.sub(r'\s+', '', s).strip('.,;')
    return s if '@' in s and '.' in s.split('@')[-1] else ''


def clean_phone(s):
    if not s:
        return ''
    s = clean(s).replace('\u00a0', ' ').strip(' ,;-')
    digits = re.sub(r'\D', '', s)
    return s if len(digits) >= 6 else ''


def extract_cadre(text):
    t = text or ''
    if re.search(r'W\.?\s?B\.?\s?C\.?\s?S\.?\s*\(?Exe', t, re.I) or re.search(r'\bW\.?\s?B\.?\s?C\.?\s?S\.?\b', t, re.I):
        return 'WBCS (Exe.)'
    if re.search(r'\bI\.?\s?A\.?\s?S\.?\b', t):
        return 'IAS'
    if re.search(r'\bI\.?\s?P\.?\s?S\.?\b', t):
        return 'IPS'
    if re.search(r'\bW\.?\s?B\.?\s?A\.?\s?&\s?A\.?\s?S\.?\b', t, re.I):
        return 'WBA&AS'
    if re.search(r'\bW\.?\s?B\.?\s?P\.?\s?S\.?\b', t, re.I):
        return 'WBPS'
    return ''


def strip_cadre_from_name(name):
    s = re.sub(r'\s*[,\[(]?\s*\b(W\.?\s?B\.?\s?C\.?\s?S|I\.?\s?A\.?\s?S|I\.?\s?P\.?\s?S|W\.?\s?B\.?\s?A\.?\s?&\s?A\.?\s?S|W\.?\s?B\.?\s?P\.?\s?S)\b.*$', '', name, flags=re.I).strip(' ,;:-')
    parts = []
    for w in s.split():
        if len(w.strip('.,')) > 1 and w.isupper():
            parts.append(w.title())
        else:
            parts.append(w)
    return ' '.join(parts)


def classify_job(desig, cat):
    t = f'{desig} {cat}'.lower()
    if re.search(r'\b(district magistrate|collector of kolkata|dm\s*&?\s*collector)\b', desig.lower()) and not re.search(r'\b(additional|addl|deputy|dy\.?|asst|assistant|probate)\b', desig.lower()):
        return 'dm'
    if re.search(r'\b(additional district magistrate|addl\.?\s*district magistrate|a\.?\s?d\.?\s?m\.?|additional collector)\b', t):
        return 'adm'
    if re.search(r'\b(sub[\s-]*divisional officer|s\.?\s?d\.?\s?o\.?)\b', t):
        return 'sdo'
    if re.search(r'\b(block development officer|b\.?\s?d\.?\s?o\.?)\b', t):
        return 'bdo'
    if re.search(r'\b(executive officer|e\.?\s?o\.?)\b', desig.lower()):
        return 'eo'
    if re.search(r'\b(deputy magistrate|deputy collector|probate deputy|dy\.?\s*magistrate|o\.?\s?c\.?|officer[\s-]*in[\s-]*charge|district panchayat|d\.?\s?p\.?\s?r\.?\s?d\.?o|district planning)\b', t):
        return 'dy_magistrate'
    return 'other'


def parse_tables(page):
    out = []
    blocks = re.findall(r'(?s)<div class="whoswho"[^>]*data-name="([^"]*)"(.*?)</table>', page)
    if blocks:
        for cat, sec in blocks:
            hdr = [clean(h).lower() for h in re.findall(r'(?s)<th[^>]*>(.*?)</th>', sec)]
            body = sec.split('<tbody>')[-1] if '<tbody>' in sec else sec
            for tr in re.findall(r'(?s)<tr[^>]*>(.*?)</tr>', body):
                tds = [clean(c) for c in re.findall(r'(?s)<td[^>]*>(.*?)</td>', tr)]
                if not tds or len(tds) < 2:
                    continue
                row = dict(zip(hdr, tds)) if hdr and len(hdr) == len(tds) else {}
                row['_cat'] = clean(cat)
                row['_tds'] = tds
                out.append(row)
    else:
        for sec in re.findall(r'(?s)<table[^>]*>(.*?)</table>', page):
            hdr = [clean(h).lower() for h in re.findall(r'(?s)<th[^>]*>(.*?)</th>', sec)]
            body = sec.split('<tbody>')[-1] if '<tbody>' in sec else sec
            for tr in re.findall(r'(?s)<tr[^>]*>(.*?)</tr>', body):
                tds = [clean(c) for c in re.findall(r'(?s)<td[^>]*>(.*?)</td>', tr)]
                if not tds or len(tds) < 2:
                    continue
                row = dict(zip(hdr, tds)) if hdr and len(hdr) == len(tds) else {}
                row['_cat'] = ''
                row['_tds'] = tds
                out.append(row)
    return out


def pick(row, *keys):
    for k in keys:
        for rk, rv in row.items():
            if rk.startswith('_'):
                continue
            if k in rk and rv:
                return rv
    return ''


def process_district(slug, url):
    page = fetch(url)
    if not page:
        return slug, None
    rows = parse_tables(page)
    officers = []
    seen = set()
    for r in rows:
        raw_name = pick(r, 'name', 'officer') or (r['_tds'][0] if r['_tds'] else '')
        desig = pick(r, 'designation', 'post', 'profile') or (r['_tds'][1] if len(r['_tds']) > 1 else '')
        phone = clean_phone(pick(r, 'phone', 'mobile', 'contact', 'tel'))
        email = clean_email(pick(r, 'email', 'e-mail', 'mail'))
        addr = pick(r, 'address', 'office', 'room')
        cat = r.get('_cat', '')
        cadre = extract_cadre(f'{raw_name} {desig}')
        job = classify_job(desig, cat)
        # Keep all WBCS officers, plus DM/ADM/SDO/BDO/EO/Deputy Magistrate officers posted to those jobs
        if cadre != 'WBCS (Exe.)' and job == 'other':
            continue
        name = strip_cadre_from_name(raw_name)
        if not name or len(name) < 3:
            continue
        key = (name.lower(), desig.lower()[:40])
        if key in seen:
            continue
        seen.add(key)
        entry = {
            'name': name,
            'job': job,
            'designation': desig or cat,
        }
        if cadre:
            entry['cadre'] = cadre
        if phone:
            entry['phone'] = phone
        if email:
            entry['email'] = email
        if addr and addr.lower() not in ('-', 'na', 'n/a'):
            entry['office'] = addr
        officers.append(entry)
    return slug, {'sourceUrl': url, 'officers': officers}


def main():
    districts = {}
    with ThreadPoolExecutor(max_workers=6) as ex:
        futs = {ex.submit(process_district, s, u): s for s, u in SITES.items()}
        for fut in as_completed(futs):
            slug, res = fut.result()
            if res is None:
                print(f'{slug:20} UNREACHABLE')
                continue
            districts[slug] = res
            offs = res['officers']
            wbcs = sum(1 for o in offs if o.get('cadre') == 'WBCS (Exe.)')
            by_job = {}
            for o in offs:
                by_job[o['job']] = by_job.get(o['job'], 0) + 1
            print(f'{slug:20} total={len(offs):3d}  wbcs={wbcs:2d}  jobs={by_job}')

    # Sort deterministically
    ordered = {k: districts[k] for k in sorted(districts)}
    all_offs = [o for d in ordered.values() for o in d['officers']]
    summary = {
        'districts_fetched': len(ordered),
        'districts_total': len(SITES),
        'officers_total': len(all_offs),
        'wbcs_tagged': sum(1 for o in all_offs if o.get('cadre') == 'WBCS (Exe.)'),
        'by_job': {j: sum(1 for o in all_offs if o['job'] == j) for j in sorted({o['job'] for o in all_offs})},
    }
    payload = {
        'source': 'West Bengal District Who\'s Who Portals (*.gov.in / ddinajpur.nic.in / kolkatacollectorate.wb.gov.in)',
        'checked': date.today().isoformat(),
        'summary': summary,
        'districts': ordered,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + '\n')
    print('\nSUMMARY:', json.dumps(summary, indent=2))
    print('WROTE:', OUT, f'({OUT.stat().st_size} bytes)')


if __name__ == '__main__':
    main()
