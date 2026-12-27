#!/usr/bin/env python3
"""كيميّز التيليفونات اللي ما يمكنش يتّصلو: كيحيدهم من phone و كيسجلهم فـ data/unreachable.json
باش يبقاو ظاهرين فالقائمة و ما يبقاش زر اتصال كيدق على رقم مقطوع. --apply باش يكتب."""
import json, os, re, sys

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data')
EMERGENCY = {'15', '19', '177', '911', '150', '141'}


def dialable(ph):
    out = []
    for part in re.split(r'[;,/|]+', ph or ''):
        d = re.sub(r'\D', '', part)
        if len(d) >= 8 or d in EMERGENCY:
            out.append(d)
    return out


def main():
    apply = '--apply' in sys.argv
    raw = json.load(open(os.path.join(DATA, 'places.json'), encoding='utf-8'))
    cats = raw['cats']
    dead = []
    for p in raw['places']:
        ph = p[6] if len(p) > 6 else ''
        if not ph or dialable(ph):
            continue
        dead.append({'name': p[0], 'phone': ph, 'cat': cats[p[3]]['ar'] if p[3] < len(cats) else '',
                     'street': p[5] if len(p) > 5 else '', 'lat': p[1], 'lng': p[2],
                     'city': '', 'source': 'osm'})
        p[6] = ''
    print('unreachable numbers:', len(dead))
    for d in dead:
        print(' -', d['name'], '|', d['phone'], '|', d['cat'])
    if apply:
        json.dump(dead, open(os.path.join(DATA, 'unreachable.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, indent=1)
        json.dump(raw, open(os.path.join(DATA, 'places.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
        print('written: data/unreachable.json + places.json')


if __name__ == '__main__':
    main()
