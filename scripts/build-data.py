#!/usr/bin/env python3
"""يبني الملفات المشتقة من data/places.json: stats.json، شظايا الفئات، شظايا الماركات.
الاستعمال: python3 scripts/build-data.py [--dedupe]"""
import json, math, re, sys, collections, urllib.parse, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')

def norm(s):
    s = (s or '').strip().lower()
    s = re.sub(r'[\u064B-\u065F\u0670]', '', s)
    s = s.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي')
    s = s.replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    s = re.sub(r'[^\w\u0600-\u06FF]+', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()

def hav(a, b, c, e):
    R = 6371000
    p1, p2 = math.radians(a), math.radians(c)
    dp, dl = p2 - p1, math.radians(e - b)
    x = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * R * math.asin(math.sqrt(x))

def score(r):
    return sum(1 for v in (r[5], r[6], r[7], r[8]) if v)

def dedupe(places, thresh=40.0):
    groups = collections.defaultdict(list)
    for i, r in enumerate(places):
        groups[(norm(r[0]), r[3])].append(i)
    drop = set()
    for _, idxs in groups.items():
        if len(idxs) < 2:
            continue
        for a in range(len(idxs)):
            i = idxs[a]
            if i in drop:
                continue
            for b in range(a + 1, len(idxs)):
                j = idxs[b]
                if j in drop:
                    continue
                if hav(places[i][1], places[i][2], places[j][1], places[j][2]) > thresh:
                    continue
                si, sj = places[i][5], places[j][5]
                if si and sj and norm(si) != norm(sj):
                    continue           # زنقتين مختلفتين: غالبا فرعان، ما كنحيدوهش
                if score(places[j]) > score(places[i]):
                    drop.add(i)
                    break
                drop.add(j)
    return [p for k, p in enumerate(places) if k not in drop], len(drop)

def merge_empty_dupes(places, thresh=60.0):
    """نفس الاسم+الزنقة+الفئة و 60 متر: إلا واحد منهم بلا تيليفون و بلا ساعات، كنحيدوه.
    ما كنحيدو حتى شي معلومة: اللي كيتحيد ما عندو ما يزيد على الآخر."""
    groups = collections.defaultdict(list)
    for i, r in enumerate(places):
        if r[5]:
            groups[(norm(r[0]), r[3], norm(r[5]))].append(i)
    drop = set()
    for _, idxs in groups.items():
        if len(idxs) < 2:
            continue
        for a in range(len(idxs)):
            i = idxs[a]
            if i in drop:
                continue
            for b in range(a + 1, len(idxs)):
                j = idxs[b]
                if j in drop:
                    continue
                if hav(places[i][1], places[i][2], places[j][1], places[j][2]) > thresh:
                    continue
                ei = not (places[i][6] or places[i][7])
                ej = not (places[j][6] or places[j][7])
                if ei and not ej:
                    drop.add(i); break
                if ej and not ei:
                    drop.add(j)
    return [p for k, p in enumerate(places) if k not in drop], len(drop)

def main():
    raw = json.load(open(os.path.join(DATA, 'places.json'), encoding='utf-8'))
    places = raw['places']
    removed = 0
    if '--dedupe' in sys.argv:
        places, removed = dedupe(places)
        places, removed2 = merge_empty_dupes(places)
        print('merge empty dupes removed', removed2)
        raw['places'] = places
        json.dump(raw, open(os.path.join(DATA, 'places.json'), 'w', encoding='utf-8'),
                  ensure_ascii=False, separators=(',', ':'))
        print('dedupe removed', removed, '->', len(places))

    brands = raw['brands']
    id_by_idx = {i + 1: brands[i][0] for i in range(len(brands))}
    counts = collections.Counter(r[3] for r in places)
    bcount = collections.Counter(id_by_idx.get(r[4]) for r in places if r[4])
    bcount.pop(None, None)

    stats = {
        'generated': raw.get('generated'), 'source': raw.get('source'),
        'cats': raw['cats'], 'brands': brands, 'cities': raw['cities'],
        'n': len(places),
        'counts': {str(k): v for k, v in counts.items()},
        'bcount': dict(bcount),
        'sources': raw.get('sources'),
    }

    os.makedirs(os.path.join(DATA, 'c'), exist_ok=True)
    os.makedirs(os.path.join(DATA, 'b'), exist_ok=True)
    bycat = collections.defaultdict(list)
    bybrand = collections.defaultdict(list)
    for r in places:
        bycat[r[3]].append(r)
        if r[4]:
            bybrand[id_by_idx[r[4]]].append(r)
    chunk_count = {}
    for c, rows in bycat.items():
        open(os.path.join(DATA, 'c', f'{c}.json'), 'w', encoding='utf-8').write(
            json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
        # كل فئة عندها -0 (أول 1000): باش index.html يقدر يبدا التحميل بلا 404
        if len(rows) > 1200:
            n = (len(rows) + 999) // 1000
            for k in range(n):
                part = rows[k * 1000:(k + 1) * 1000]
                open(os.path.join(DATA, 'c', f'{c}-{k}.json'), 'w', encoding='utf-8').write(
                    json.dumps(part, ensure_ascii=False, separators=(',', ':')))
            chunk_count[str(c)] = n
        else:
            open(os.path.join(DATA, 'c', f'{c}-0.json'), 'w', encoding='utf-8').write(
                json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
    for bid, rows in bybrand.items():
        fn = urllib.parse.quote(bid, safe='')
        open(os.path.join(DATA, 'b', fn + '.json'), 'w', encoding='utf-8').write(
            json.dumps(rows, ensure_ascii=False, separators=(',', ':')))

    import gzip
    sizes = [len(gzip.compress(open(os.path.join(DATA, 'c', f'{i}.json'), 'rb').read(), 6))
             for i in range(len(raw['cats']))]
    stats['catSize'] = sizes
    stats['chunkCount'] = chunk_count
    json.dump(stats, open(os.path.join(DATA, 'stats.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, separators=(',', ':'))
    print('places', len(places), 'cats', len(bycat), 'brands', len(bybrand))

if __name__ == '__main__':
    main()
