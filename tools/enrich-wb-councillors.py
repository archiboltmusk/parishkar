#!/usr/bin/env python3
"""Enrich ward councillor JSON files with official public-directory details.

Sources (official municipality/corporation portals only — no social media scraping):
  - KMC: https://www.kmcgov.in/KMCPortal/jsp/Councillors{1..10}.jsp + KmcContact.jsp
  - English Bazar: https://www.englishbazarmunicipality.org/administration-details/councillor.php
  - Madhyamgram: https://www.madhyamgrammunicipality.org/Default.aspx?PageId=70
  - Coochbehar: https://www.coochbeharmunicipality.org/councillor
  - Bongaon: https://www.bongaonmunicipality.org/contact-us/

Preserves existing SEC winner names, party, and result dates untouched.
Adds optional fields: role, phone, whatsapp, email, office, photo, photoLicense, sourceUrl, updated.

Run with:
    SSL_CERT_FILE=/etc/ssl/cert.pem python3 tools/enrich-wb-councillors.py
"""
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
TODAY = date.today().isoformat()
UA = 'ParishkarBengal/1.0 (civic map; https://github.com/archiboltmusk/parishkar)'


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    ctx = ssl.create_default_context()
    with urllib.request.urlopen(req, timeout=30, context=ctx) as resp:
        return resp.read().decode('utf-8', errors='replace')


def clean_phone(s):
    s = re.sub(r'\s+', ' ', (s or '').strip())
    if not s or s in ('-', '--', 'NA', 'N/A', 'Nil'):
        return None
    digits = re.sub(r'\D', '', s)
    return s if len(digits) >= 7 else None


def clean_text(s):
    s = re.sub(r'\s+', ' ', (s or '').strip())
    return None if not s or s in ('-', '--', 'NA', 'N/A', 'Nil') else s


def merge_ward(wards, wno, fields):
    key = str(int(wno))
    if key not in wards:
        return False
    entry = wards[key]
    changed = False
    for k, v in fields.items():
        if v:
            entry[k] = v
            changed = True
    if changed:
        entry['updated'] = TODAY
    return changed


def enrich_kmc():
    path = ROOT / 'places' / 'kolkata_councillors.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    wards = data.get('wards', {})
    # Keep official helpline metadata at municipality level
    data['helplines'] = {
        'hq': '5, S.N. Banerjee Road, Kolkata 700 013',
        'officePhone': '+91 33 2286-1000',
        'controlRoom': '+91 33 2286-1212',
        'callCentre': '18003453375',
        'whatsapp': '8335988888',
        'sourceUrl': 'https://www.kmcgov.in/KMCPortal/jsp/KmcContact.jsp',
    }
    matched = 0
    for i in range(1, 11):
        url = f'https://www.kmcgov.in/KMCPortal/jsp/Councillors{i}.jsp'
        try:
            html = fetch(url)
        except Exception as e:
            print(f'  KMC page {i} failed: {e}', file=sys.stderr)
            continue
        soup = BeautifulSoup(html, 'html.parser')
        for tr in soup.find_all('tr'):
            cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all('td')]
            if len(cols) < 4 or not re.fullmatch(r'\d{1,3}', cols[0]):
                continue
            wno = int(cols[0])
            if not (1 <= wno <= 144):
                continue
            office = clean_text(cols[2])
            phone = clean_phone(cols[3])
            fields = {'sourceUrl': url}
            if office:
                fields['office'] = office
            if phone:
                fields['phone'] = phone
            if merge_ward(wards, wno, fields):
                matched += 1
    data['enriched'] = TODAY
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'kolkata: enriched {matched}/{len(wards)} wards')


def enrich_english_bazar():
    slug = 'english-bazar'
    url = 'https://www.englishbazarmunicipality.org/administration-details/councillor.php'
    path = ROOT / 'places' / 'councillors' / f'{slug}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    wards = data.get('wards', {})
    data['helplines'] = {
        'officePhone': '03512 252 324',
        'whatsapp': '8100428704',
        'email': 'englishbazarmunicipality@gmail.com',
        'sourceUrl': url,
    }
    html = fetch(url)
    soup = BeautifulSoup(html, 'html.parser')
    matched = 0
    for tr in soup.find_all('tr'):
        cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all('td')]
        if len(cols) < 3:
            continue
        m = re.search(r'ward\s*(?:no\.?)?\s*(\d+)', cols[0] + ' ' + cols[1], re.I)
        if not m:
            continue
        wno = int(m.group(1))
        phone = clean_phone(cols[2])
        if phone and merge_ward(wards, wno, {'phone': phone, 'sourceUrl': url}):
            matched += 1
    data['enriched'] = TODAY
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{slug}: enriched {matched}/{len(wards)} wards')


def enrich_madhyamgram():
    slug = 'madhyamgram'
    url = 'https://www.madhyamgrammunicipality.org/Default.aspx?PageId=70'
    path = ROOT / 'places' / 'councillors' / f'{slug}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    wards = data.get('wards', {})
    html = fetch(url)
    soup = BeautifulSoup(html, 'html.parser')

    # First pass: collect Chairman / Vice Chairman / CIC roles by normalized name
    roles_by_name = {}
    for tr in soup.find_all('tr'):
        cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all('td')]
        if len(cols) == 2 and any(k in cols[1].upper() for k in ('CHAIRMAN', 'VICE CHAIRMAN', 'CIC')):
            norm_name = re.sub(r'[^a-z]', '', cols[0].lower())
            role_txt = cols[1].title().replace('Cic(', 'CIC (')
            if norm_name:
                roles_by_name[norm_name] = role_txt

    matched = 0
    for tr in soup.find_all('tr'):
        cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all('td')]
        if len(cols) >= 4 and cols[0].isdigit() and cols[1].isdigit():
            wno = int(cols[1])
            name_raw = cols[2]
            phone = clean_phone(cols[3])
            norm_name = re.sub(r'[^a-z]', '', name_raw.lower())
            fields = {'sourceUrl': url}
            if phone:
                fields['phone'] = phone
            if norm_name in roles_by_name:
                fields['role'] = roles_by_name[norm_name]
            if (phone or 'role' in fields) and merge_ward(wards, wno, fields):
                matched += 1
    data['enriched'] = TODAY
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{slug}: enriched {matched}/{len(wards)} wards')


def enrich_cooch_behar():
    slug = 'cooch-behar'
    url = 'https://www.coochbeharmunicipality.org/councillor'
    path = ROOT / 'places' / 'councillors' / f'{slug}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    wards = data.get('wards', {})
    data['helplines'] = {
        'officePhone': '03582-222286',
        'email': 'chairmancdm@gmail.com',
        'hq': 'Cooch Behar Municipality, Sagar Dighi Complex, 736101',
        'sourceUrl': url,
    }
    html = fetch(url)
    soup = BeautifulSoup(html, 'html.parser')
    matched = 0
    photos = 0
    for tr in soup.find_all('tr'):
        tds = tr.find_all('td')
        if len(tds) < 4:
            continue
        texts = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tds]
        m = re.search(r'ward\s*(\d+)', texts[2], re.I)
        if not m:
            continue
        wno = int(m.group(1))
        phone = clean_phone(texts[3])
        fields = {'sourceUrl': url}
        if phone:
            fields['phone'] = phone
        img = tds[0].find('img')
        if img and img.get('src'):
            src = img['src'].strip()
            # Skip generic placeholder image ward.png
            if not re.search(r'/ward\.png$', src, re.I):
                full_url = urllib.parse.urljoin(url, src)
                if full_url.startswith('https://'):
                    fields['photo'] = full_url
                    fields['photoLicense'] = 'Official Coochbehar Municipality directory'
                    photos += 1
        if merge_ward(wards, wno, fields):
            matched += 1
    data['enriched'] = TODAY
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{slug}: enriched {matched}/{len(wards)} wards ({photos} official photos)')


def enrich_bongaon():
    slug = 'bongaon'
    url = 'https://www.bongaonmunicipality.org/contact-us/'
    path = ROOT / 'places' / 'councillors' / f'{slug}.json'
    data = json.loads(path.read_text(encoding='utf-8'))
    wards = data.get('wards', {})
    data['helplines'] = {
        'officePhone': '03215 255 021',
        'tollFree': '1800 345 3315',
        'email': 'chairmanbm@gmail.com',
        'hq': 'SH 1, Bongaon, West Bengal 743235',
        'sourceUrl': url,
    }
    html = fetch(url)
    soup = BeautifulSoup(html, 'html.parser')
    matched = 0
    for tr in soup.find_all('tr'):
        cols = [re.sub(r'\s+', ' ', td.get_text(' ').strip()) for td in tr.find_all('td')]
        if len(cols) < 3 or not re.fullmatch(r'\d{1,2}', cols[0]):
            continue
        wno = int(cols[0])
        name_col = cols[1]
        phone = clean_phone(cols[2])
        fields = {'sourceUrl': url}
        if phone:
            fields['phone'] = phone
        rm = re.search(r'\(([^)]+)\)', name_col)
        if rm:
            fields['role'] = rm.group(1).strip()
        if merge_ward(wards, wno, fields):
            matched += 1
    data['enriched'] = TODAY
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f'{slug}: enriched {matched}/{len(wards)} wards')


def main():
    for fn in (enrich_kmc, enrich_english_bazar, enrich_madhyamgram, enrich_cooch_behar, enrich_bongaon):
        try:
            fn()
        except Exception as e:
            print(f'ERROR in {fn.__name__}: {e}', file=sys.stderr)


if __name__ == '__main__':
    main()
