#!/usr/bin/env python3
"""كيدمج طلبات أصحاب المحلات (اللي وصلو فـ WhatsApp) فـ data/claims.json.

كل طلب كيتكتب فـ سطر بحال هكا (SENDER = الرقم اللي صيفط الرسالة):
    +212612345678<TAB>CLAIM|33.99916,-6.84448|Pharmacie Anoual|+212 6 12 34 56 78

القواعد:
  - المفتاح (lat,lng ب 5 منازل) خاصو يكون فـ data/places.json، و السمية خاصها تكون نفسها تقريبا.
  - الرقم خاصو يكون رقم مغربي صحيح (05/06/07/08 ولا +212).
  - رقم اللي صيفط (SENDER) خاصو يساوي الرقم المطلوب: هاكا كتثبت الملكية.
  - إلا كان للمحل رقم متحقق من مصدر آخر و مختلف: كيتسجل conflict و ما كيتبدلش الرقم.

الاستعمال:
  python3 scripts/merge-claims.py --inbox claims-inbox.txt [--dry-run]
"""
import json, os, re, sys, argparse, datetime

def norm(s):
    s = (s or '').strip().lower()
    s = re.sub(r'[\u064B-\u065F\u0670]', '', s)
    for a, b in (('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه'),('ؤ','و'),('ئ','ي')):
        s = s.replace(a, b)
    return re.sub(r'\s+', ' ', re.sub(r'[^\w\u0600-\u06FF]+', ' ', s)).strip()

def digits(s):
    return re.sub(r'\D', '', s or '')

def ma_phone(raw):
    d = digits(raw)
    if d.startswith('00212'):
        d = d[2:]
    if d.startswith('212'):
        r = d[3:]
    elif d.startswith('0') and len(d) == 10:
        r = d[1:]
    elif len(d) == 9 and d[0] in '5678':
        r = d
    else:
        return ''
    if not re.match(r'^[5-8]\d{8}$', r):
        return ''
    return '+212 %s %s %s %s %s' % (r[0], r[1:3], r[3:5], r[5:7], r[7:9])

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--inbox', required=True)
    ap.add_argument('--dry-run', action='store_true')
    ap.add_argument('--sender', default='', help='رقم اللي صيفط، إلا ما كانش فـ كل سطر')
    a = ap.parse_args()
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    data = os.path.join(root, 'data')
    places = json.load(open(os.path.join(data, 'places.json'), encoding='utf-8'))['places']
    by_key = {}
    for r in places:
        by_key['%0.5f,%0.5f' % (r[1], r[2])] = r
    cpath = os.path.join(data, 'claims.json')
    claims = json.load(open(cpath, encoding='utf-8')) if os.path.exists(cpath) else {'v': 1, 'claims': {}}
    claims.setdefault('claims', {})
    added = conflict = rejected = 0
    for line in open(a.inbox, encoding='utf-8'):
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        parts = line.split('\t')
        sender = a.sender
        msg = line
        if len(parts) >= 2:
            sender, msg = parts[0].strip(), '\t'.join(parts[1:]).strip()
        if not msg.startswith('CLAIM|'):
            rejected += 1
            print('reject (format):', msg[:60])
            continue
        _, key, name, phone_raw = (msg.split('|') + ['', '', '', ''])[:4]
        key = key.strip()
        ph = ma_phone(phone_raw)
        row = by_key.get(key)
        if not row:
            rejected += 1
            print('reject (place):', key, name)
            continue
        if norm(name) and norm(name) not in norm(row[0]) and norm(row[0]) not in norm(name):
            rejected += 1
            print('reject (name mismatch):', name, '!=', row[0])
            continue
        if not ph:
            rejected += 1
            print('reject (phone):', phone_raw)
            continue
        if sender and digits(sender)[-9:] != digits(ph)[-9:]:
            rejected += 1
            print('reject (sender != claimed number):', sender, phone_raw)
            continue
        existing = row[6] or ''
        status = 'accepted'
        if existing and digits(existing)[-9:] != digits(ph)[-9:]:
            status = 'conflict'
        claims['claims'][key] = {
            'name': row[0],
            'phone': ph,
            'status': status,
            'sender': sender or '',
            'date': datetime.date.today().isoformat(),
        }
        if status == 'conflict':
            claims['claims'][key]['existing'] = existing
            conflict += 1
        else:
            added += 1
        print(status, key, row[0], ph)
    claims['updated'] = datetime.date.today().isoformat()
    print('accepted', added, 'conflict', conflict, 'rejected', rejected)
    if a.dry_run:
        return
    json.dump(claims, open(cpath, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('written', cpath)

if __name__ == '__main__':
    main()
