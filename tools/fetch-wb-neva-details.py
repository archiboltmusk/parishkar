#!/usr/bin/env python3
"""Fetch WBLA NeVA MLA profile details (bio, permanent address, qualification, family)
and optional legislative tab counts (questions, committees, notices) into places/wb_neva_mlas.json.

Uses only Python stdlib + curl (zero pip packages).
Caches HTML under /tmp/neva_profiles/ so runs are resumable.

Usage:
    python3 tools/fetch-wb-neva-details.py --limit 3   # quick smoke test
    python3 tools/fetch-wb-neva-details.py             # fetch all 293 profile detail pages
    python3 tools/fetch-wb-neva-details.py --with-tabs # also fetch Questions, Committees, Notices
"""
import argparse
import html as htmllib
import json
import re
import subprocess
import time
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'places' / 'wb_neva_mlas.json'
CACHE = Path('/tmp/neva_profiles')
COOKIE = Path('/tmp/neva.ck')
BASE = 'https://wbla.neva.gov.in'

LABEL_MAP = [
    ('fatherName', ("father's name", 'father name', 'father', 'পিতার নাম', 'বাবার নাম')),
    ('maritalStatus', ('marital status', 'বৈবাহিক অবস্থা')),
    ('spouse', ('spouse name', 'spouse', 'স্বামী', 'স্ত্রী')),
    ('children', ('children details', 'children', 'সন্তান')),
    ('permanentAddress', ('permanent address', 'স্থায়ী ঠিকানা', 'স্থায়ী ঠিকানা')),
    ('localAddress', ('local address', 'present address', 'স্থানীয় ঠিকানা', 'বর্তমান ঠিকানা')),
    ('qualification', ('highest qualification', 'qualification', 'শিক্ষাগত যোগ্যতা', 'সর্বোচ্চ যোগ্যতা', 'সর্বচ্চ যোগ্যতা', 'যোগ্যতা')),
    ('category', ('caste category', 'category')),
    ('dob', ('date of birth', 'জন্মতারিখ')),
    ('mobile', ('mobile number', 'মোবাইল নম্বর', 'মোবাইল')),
    ('officePhone', ('office telephone', 'office phone', 'অফিস ফোন')),
    ('email', ('email', 'ইমেইল')),
]


def clean(s):
    s = htmllib.unescape(s or '')
    return re.sub(r'\s+', ' ', s).strip()


def strip_tags(s):
    s = re.sub(r'<(script|style)[^>]*>.*?</\1>', ' ', s, flags=re.S | re.I)
    s = re.sub(r'<br\s*/?>', ' / ', s, flags=re.I)
    s = re.sub(r'<[^>]+>', ' ', s)
    return clean(s)


def match_field(label):
    low = clean(label).lower().rstrip(':').strip()
    if not low or len(low) > 60:
        return None
    for field, keys in LABEL_MAP:
        if any(k in low for k in keys):
            return field
    return None


def member_id_from_url(url):
    m = re.search(r'/Details/(\d+)', urlparse(url or '').path)
    return m.group(1) if m else None


def fetch_html(url, cache_file, ajax=False):
    if cache_file.exists() and cache_file.stat().st_size > 200:
        return cache_file.read_text(encoding='utf-8', errors='ignore'), False
    cmd = ['curl', '-sS', '-L', '--max-time', '20', '-H', f'Referer: {BASE}/']
    if ajax:
        cmd += ['-H', 'X-Requested-With: XMLHttpRequest']
    if COOKIE.exists():
        cmd += ['-b', str(COOKIE), '-c', str(COOKIE)]
    cmd.append(url)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0 or len(r.stdout) < 100:
        return None, True
    cache_file.write_text(r.stdout, encoding='utf-8')
    return r.stdout, True


def parse_profile(raw_html):
    out = {}

    def put(field, val):
        if not field or field in out:
            return
        val = clean(val).lstrip(':').strip()
        if not val or val.lower() in ('-', '—', 'na', 'n/a', 'nil', 'null', 'none'):
            return
        out[field] = val

    # 0. Exact NeVA info-row layout: <div class="info-label">...</div><div class="info-desc">...</div>
    for m in re.finditer(
        r'<div[^>]*class=["\'][^"\']*info-label[^"\']*["\'][^>]*>(.*?)</div>\s*'
        r'<div[^>]*class=["\'][^"\']*info-desc[^"\']*["\'][^>]*>(.*?)</div>',
        raw_html,
        flags=re.S | re.I,
    ):
        put(match_field(strip_tags(m.group(1))), strip_tags(m.group(2)))

    # 1. Table rows: <tr><td>Label</td><td>Value</td></tr>
    for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', raw_html, flags=re.S | re.I):
        cells = re.findall(r'<t[dh][^>]*>(.*?)</t[dh]>', tr, flags=re.S | re.I)
        if len(cells) >= 2:
            put(match_field(strip_tags(cells[0])), strip_tags(cells[1]))

    # 2. Adjacent tag pairs (handles <h4>Label</h4><p>Value</p>, <label>Label</label><span>Value</span>, etc.)
    for m in re.finditer(
        r'<(?:label|strong|h[3-6]|span|p|dt)[^>]*>\s*([^<]{2,60}?)\s*:?\s*</(?:label|strong|h[3-6]|span|p|dt)>'
        r'\s*(?:</(?:div|span)>\s*)?'
        r'<(?:p|span|div|strong|dd)[^>]*>(.*?)</(?:p|span|div|strong|dd)>',
        raw_html,
        flags=re.S | re.I,
    ):
        lbl = strip_tags(m.group(1))
        val = strip_tags(m.group(2))
        if lbl and val and len(val) < 350 and not match_field(val):
            put(match_field(lbl), val)

    # 3. Single-element fallback: "Label : Value"
    text = strip_tags(raw_html)
    for field, keys in LABEL_MAP:
        if field in out:
            continue
        for k in keys:
            m = re.search(re.escape(k) + r'\s*:\s*([^|]{2,180})', text, flags=re.I)
            if m:
                val = m.group(1).strip()
                val = re.split(
                    r'\s+(?:Name|Father\'s Name|Date of Birth|Email|Mobile Number|Party Name|Constituency Name|State Name|Marital Status|Spouse Name|Children Details|Permanent Address|Local Address|Highest Qualification)\s*:',
                    val,
                    maxsplit=1,
                    flags=re.I,
                )[0].strip()
                put(field, val)
                if field in out:
                    break

    if out.get('mobile'):
        d = re.sub(r'\D+', '', out['mobile'])
        out['mobile'] = d[-10:] if len(d) >= 10 else d or None
    if out.get('email'):
        e = out['email'].replace('[at]', '@').replace('[dot]', '.').replace('(at)', '@').replace('(dot)', '.')
        e = re.sub(r'\s+', '', e)
        out['email'] = e if '@' in e else None
    if out.get('dob'):
        m_dob = re.search(r'\b\d{1,2}\s+[A-Z][a-z]{2}\s+\d{4}\b', out['dob'])
        if m_dob:
            out['dob'] = m_dob.group(0)
    return {k: v for k, v in out.items() if v}


def count_records(raw_html):
    txt = strip_tags(raw_html).lower()
    if not txt or 'no record found' in txt or 'কোনও রেকর্ড পাওয়া যায়নি' in txt or 'কোন রেকর্ড পাওয়া যায়নি' in txt:
        return 0
    rows = re.findall(r'<tbody[^>]*>(.*?)</tbody>', raw_html, flags=re.S | re.I)
    if rows:
        return len(re.findall(r'<tr[^>]*>', rows[0], flags=re.I))
    trs = len(re.findall(r'<tr[^>]*>', raw_html, flags=re.I))
    return max(0, trs - 1) if trs > 1 else 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--limit', type=int, default=0, help='Fetch at most N uncached MLAs (0 = all)')
    ap.add_argument('--delay', type=float, default=0.12, help='Seconds between network fetches')
    ap.add_argument('--with-tabs', action='store_true', help='Also fetch Questions, Committees, and Notices counts')
    args = ap.parse_args()

    CACHE.mkdir(parents=True, exist_ok=True)
    data = json.loads(DATA.read_text(encoding='utf-8'))
    seats = data['seats']

    done_new = 0
    for ac, s in sorted(seats.items(), key=lambda x: int(x[0])):
        url = s.get('profileUrl')
        mid = member_id_from_url(url)
        if not url or not mid:
            continue
        f_main = CACHE / f'ac_{ac}.html'
        f_det = CACHE / f'ac_{ac}_detail.html'
        need_net = (not f_main.exists()) or (not f_det.exists())
        if need_net and args.limit and done_new >= args.limit:
            continue

        did_fetch = False
        raw_main, f1 = fetch_html(url, f_main, ajax=False)
        if f1:
            did_fetch = True
            time.sleep(args.delay)
        if raw_main:
            for k, v in parse_profile(raw_main).items():
                if k in ('mobile', 'email', 'dob') and s.get(k):
                    continue
                s[k] = v

        det_url = f'{BASE}/Member/Member_ProfileDetail?MemberId={mid}&AssemblyID=18'
        raw_det, f2 = fetch_html(det_url, f_det, ajax=True)
        if f2:
            did_fetch = True
            time.sleep(args.delay)
        if raw_det:
            for k, v in parse_profile(raw_det).items():
                if k in ('mobile', 'email', 'dob') and s.get(k):
                    continue
                s[k] = v

        if args.with_tabs:
            for field, path in (
                ('questions', f'/Member/Member_Question?MemberId={mid}&AssemblyID=18'),
                ('committees', f'/Member/Member_Committee?MemberId={mid}'),
                ('notices', f'/Member/Member_Notice?MemberId={mid}&AssemblyID=18'),
            ):
                fc = CACHE / f'ac_{ac}_{field}.html'
                raw_t, ft = fetch_html(BASE + path, fc, ajax=True)
                if ft:
                    did_fetch = True
                    time.sleep(args.delay)
                if raw_t:
                    s[field] = count_records(raw_t)

        if did_fetch:
            done_new += 1
            if done_new % 25 == 0:
                print(f'  fetched {done_new} MLAs...')

    data['checked'] = date.today().isoformat()
    data['counts'] = {
        'total': len(seats),
        'photo': sum(1 for v in seats.values() if v.get('photo')),
        'mobile': sum(1 for v in seats.values() if v.get('mobile')),
        'email': sum(1 for v in seats.values() if v.get('email')),
        'dob': sum(1 for v in seats.values() if v.get('dob')),
        'permanentAddress': sum(1 for v in seats.values() if v.get('permanentAddress')),
        'fatherName': sum(1 for v in seats.values() if v.get('fatherName')),
        'maritalStatus': sum(1 for v in seats.values() if v.get('maritalStatus')),
        'spouse': sum(1 for v in seats.values() if v.get('spouse')),
        'children': sum(1 for v in seats.values() if v.get('children')),
        'qualification': sum(1 for v in seats.values() if v.get('qualification')),
        'profileUrl': sum(1 for v in seats.values() if v.get('profileUrl')),
    }
    DATA.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(f"updated {DATA.relative_to(ROOT)}: {data['counts']} (newly fetched: {done_new})")


if __name__ == '__main__':
    main()
