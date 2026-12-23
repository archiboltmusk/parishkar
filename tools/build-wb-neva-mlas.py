#!/usr/bin/env python3
"""Parse West Bengal 18th Assembly MLA directory data from saved NeVA exports -> places/wb_neva_mlas.json.

Usage:
    python3 tools/build-wb-neva-mlas.py
    python3 tools/build-wb-neva-mlas.py --html /tmp/neva_18th.html --xlsx /tmp/neva_members.xlsx
"""
import argparse
import json
import re
from datetime import date
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'places' / 'wb_neva_mlas.json'
BASE = 'https://wbla.neva.gov.in'


def clean(s):
    return re.sub(r'\s+', ' ', (s or '')).strip()


def decode_email(s):
    s = clean(s)
    if not s:
        return None
    s = s.replace('[at]', '@').replace('[dot]', '.').replace('(at)', '@').replace('(dot)', '.')
    s = re.sub(r'\s+', '', s)
    return s if '@' in s else None


def bn_key(s):
    s = clean(s)
    s = re.sub(r'^(ডাঃ|ডঃ|ড\.|শ্রীমতি|শ্রীমতী|শ্রী|শেখ|মোঃ|মোহাম্মদ|হাজী|অধ্যাপক|অ্যাডভোকেট)\s*', '', s)
    return re.sub(r'\s+', '', s)


def parse_xlsx(path):
    """Return dict keyed by AC number string from NeVA's HTML-table Excel export."""
    soup = BeautifulSoup(Path(path).read_text(encoding='utf-8', errors='ignore'), 'html.parser')
    by_ac = {}
    for tr in soup.select('tr')[1:]:
        tds = [clean(td.get_text(' ', strip=True)) for td in tr.select('td')]
        if len(tds) < 7:
            continue
        name_bn, const_raw, local_addr, perm_addr, mobile, office_phone, email_raw = tds[:7]
        m = re.search(r'-(\d+)\s*$', const_raw)
        if not m:
            continue
        ac = m.group(1)
        const_bn = clean(re.sub(r'-\d+\s*$', '', const_raw))
        mob = re.sub(r'\D+', '', mobile) or None
        off = clean(office_phone) or None
        by_ac[ac] = {
            'ac': int(ac),
            'nameBn': name_bn or None,
            'constituencyBn': const_bn or None,
            'localAddress': local_addr or None,
            'permanentAddress': perm_addr or None,
            'mobile': mob,
            'officePhone': off,
            'email': decode_email(email_raw),
        }
    return by_ac


def parse_html(path):
    """Return list of member card dicts from the saved NeVA member list HTML."""
    soup = BeautifulSoup(Path(path).read_text(encoding='utf-8', errors='ignore'), 'html.parser')
    out = []
    for card in soup.select('div.col-item'):
        a = card.select_one('a.card')
        href = a.get('href', '').strip() if a else ''
        profile_url = (BASE + href) if href.startswith('/') else (href or None)
        img = card.select_one('img')
        photo = None
        name_en = None
        if img:
            src = (img.get('src') or '').strip()
            if src.startswith('http'):
                photo = src.replace('FileStructures//Member', 'FileStructures/Member')
            name_en = clean(img.get('alt')) or None
        h3 = card.select_one('h3')
        name_bn = clean(h3.get_text(' ', strip=True)) if h3 else None
        h6 = card.select_one('h6')
        party_bn = clean(h6.get_text(' ', strip=True)) if h6 else None

        const_bn = None
        dob = None
        for tr in card.select('tr'):
            tds = [clean(td.get_text(' ', strip=True)) for td in tr.select('td')]
            if len(tds) < 2:
                continue
            label, val = tds[0], tds[1]
            if 'নির্বাচনী' in label or 'Constituency' in label:
                const_bn = val
            elif 'জন্ম' in label or 'Birth' in label:
                m_dob = re.search(r'\b\d{1,2}\s+[A-Z][a-z]{2}\s+\d{4}\b', val)
                if m_dob:
                    dob = m_dob.group(0)
        if not dob:
            m_dob = re.search(r'\b\d{1,2}\s+[A-Z][a-z]{2}\s+\d{4}\b', card.get_text(' ', strip=True))
            if m_dob:
                dob = m_dob.group(0)

        out.append({
            'nameEn': name_en,
            'nameBn': name_bn,
            'partyBn': party_bn,
            'constituencyCard': const_bn,
            'dob': dob,
            'photo': photo,
            'profileUrl': profile_url,
        })
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--html', default='/tmp/neva_18th.html')
    ap.add_argument('--xlsx', default='/tmp/neva_members.xlsx')
    args = ap.parse_args()

    by_ac = parse_xlsx(args.xlsx)
    cards = parse_html(args.html)

    cards_by_bn = {}
    cards_by_raw = {}
    for c in cards:
        k_raw = re.sub(r'\s+', '', c['nameBn'] or '')
        if k_raw:
            cards_by_raw.setdefault(k_raw, []).append(c)
        k_bn = bn_key(c['nameBn'] or '')
        if k_bn:
            cards_by_bn.setdefault(k_bn, []).append(c)

    used = set()
    seats = {}
    unmatched = []
    for ac, row in sorted(by_ac.items(), key=lambda x: int(x[0])):
        hit = None
        k_raw = re.sub(r'\s+', '', row['nameBn'] or '')
        k_bn = bn_key(row['nameBn'] or '')
        for c in cards_by_raw.get(k_raw, []):
            if id(c) not in used:
                hit = c
                break
        if not hit:
            for c in cards_by_bn.get(k_bn, []):
                if id(c) not in used:
                    hit = c
                    break
        if not hit and row['constituencyBn']:
            c_pref = row['constituencyBn'].replace(' ', '')
            for c in cards:
                if id(c) not in used and c_pref and c_pref in (c['constituencyCard'] or '').replace(' ', ''):
                    hit = c
                    break

        rec = {
            'ac': int(ac),
            'nameEn': hit['nameEn'] if hit else None,
            'nameBn': row['nameBn'],
            'partyBn': hit['partyBn'] if hit else None,
            'dob': hit['dob'] if hit else None,
            'mobile': row['mobile'],
            'officePhone': row['officePhone'],
            'email': row['email'],
            'localAddress': row['localAddress'],
            'permanentAddress': row['permanentAddress'],
            'photo': hit['photo'] if hit else None,
            'profileUrl': hit['profileUrl'] if hit else None,
        }
        if hit:
            used.add(id(hit))
        else:
            unmatched.append((ac, row['nameBn']))
        seats[ac] = {k: v for k, v in rec.items() if v is not None}

    counts = {
        'total': len(seats),
        'photo': sum(1 for v in seats.values() if v.get('photo')),
        'mobile': sum(1 for v in seats.values() if v.get('mobile')),
        'email': sum(1 for v in seats.values() if v.get('email')),
        'dob': sum(1 for v in seats.values() if v.get('dob')),
        'profileUrl': sum(1 for v in seats.values() if v.get('profileUrl')),
        'permanentAddress': sum(1 for v in seats.values() if v.get('permanentAddress')),
    }

    out = {
        'source': BASE + '/',
        'assembly': '18th West Bengal Legislative Assembly',
        'checked': date.today().isoformat(),
        'counts': counts,
        'seats': seats,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"wrote {OUT.relative_to(ROOT)}: {counts}")
    if unmatched:
        print(f"unmatched cards ({len(unmatched)}): {unmatched[:10]}")


if __name__ == '__main__':
    main()
