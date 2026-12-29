#!/usr/bin/env python3
"""كنجيبو المحلات الناقصة (مطاعم، فنادق، مدارس) من OpenStreetMap (Overpass) و كنكتبوهم
فـ data/x/ كطبقة زايدة. ما كنمسّوش data/places.json ولا stats.json: البنية ديالهم عند وكيل آخر.

الاستعمال: python3 scripts/fetch-extra.py [restaurant hotel school]
"""
import json, os, sys, time, urllib.parse, urllib.request, math

UA = 'DalilAlhirfi/1.0 (https://yacinezarrikh.github.io/dalil-alhirfi/; dalilalhirfi@gmail.com)'
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'x')
TAGS = {
    'restaurant': ('amenity', 'restaurant', 19, 'المطاعم'),
    'hotel': ('tourism', 'hotel', 20, 'الفنادق'),
    'school': ('amenity', 'school', 21, 'المدارس'),
}

def overpass(k, v, timeout=180):
    q = f'[out:json][timeout:{timeout}];area["ISO3166-1"="MA"][admin_level=2]->.a;(nwr["{k}"="{v}"](area.a););out center tags;'
    req = urllib.request.Request('https://overpass-api.de/api/interpreter',
                                 data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=timeout + 30) as r:
        return json.loads(r.read().decode('utf-8'))

def hav(a, b, c, d):
    R = 6371000.0
    p1, p2 = math.radians(a), math.radians(c)
    dp, dl = math.radians(c - a), math.radians(d - b)
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))

def rows_for(name, els):
    out = []
    for e in els:
        t = e.get('tags') or {}
        nm = (t.get('name') or '').strip()
        if not nm:
            continue
        lat = e.get('lat') or (e.get('center') or {}).get('lat')
        lng = e.get('lon') or (e.get('center') or {}).get('lng')
        if lat is None or lng is None:
            continue
        phone = (t.get('phone') or t.get('contact:phone') or '').split(';')[0].strip()
        street = (t.get('addr:street') or '').strip()
        if street and t.get('addr:housenumber'):
            street = street + ' ' + t['addr:housenumber']
        hours = (t.get('opening_hours') or '').strip()
        out.append([nm, round(float(lat), 5), round(float(lng), 5), TAGS[name][2], 0, street, phone, hours, '', 1])
    # نفس السمية فـ 60 متر = نفس المحل
    keep, seen = [], {}
    for r in out:
        key = r[0].lower()
        dup = False
        for q in seen.get(key, []):
            if hav(r[1], r[2], q[1], q[2]) < 60:
                dup = True
                break
        if dup:
            continue
        seen.setdefault(key, []).append(r)
        keep.append(r)
    return keep

def main():
    want = sys.argv[1:] or list(TAGS)
    os.makedirs(OUT, exist_ok=True)
    index = {}
    idx_path = os.path.join(OUT, 'index.json')
    if os.path.exists(idx_path):
        try:
            index = json.load(open(idx_path, encoding='utf-8'))
        except Exception:
            index = {}
    for name in want:
        k, v, cid, ar = TAGS[name]
        t0 = time.time()
        data = overpass(k, v)
        rows = rows_for(name, data.get('elements', []))
        rows.sort(key=lambda r: r[0])
        for old in os.listdir(OUT):
            if old.startswith(f'{cid}-') and old.endswith('.json'):
                os.remove(os.path.join(OUT, old))
        n = max(1, (len(rows) + 999) // 1000)
        for i in range(n):
            part = rows[i * 1000:(i + 1) * 1000]
            json.dump(part, open(os.path.join(OUT, f'{cid}-{i}.json'), 'w', encoding='utf-8'),
                      ensure_ascii=False, separators=(',', ':'))
        withphone = sum(1 for r in rows if r[6])
        withstreet = sum(1 for r in rows if r[5])
        index[str(cid)] = {'id': name, 'ar': ar, 'n': len(rows), 'chunks': n,
                           'phone': withphone, 'street': withstreet}
        print(f'{name}: {len(rows)} rows, {n} chunks, phone {withphone}, street {withstreet}, {time.time()-t0:.0f}s', flush=True)
    index['generated'] = time.strftime('%Y-%m-%d')
    index['source'] = 'OpenStreetMap (© OpenStreetMap contributors, ODbL)'
    json.dump(index, open(idx_path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

if __name__ == '__main__':
    main()
