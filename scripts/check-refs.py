#!/usr/bin/env python3
"""حارس: app.js ما يعيّطش على شي سمية معرّفة غير فـ app-extra.js.

app-extra.js كيتحمّل من بعد الرسم الأول (ensureExtra)، إذن أي تعيطة مباشرة من app.js
على سمية فيه كتطيح boot كامل و المستعمل كيشوف غير شاشة التحميل. هاد السكربت كيمنع
هاد الصنف من الأخطاء يوصل للإنتاج بلا ما يبان.
"""
import re, sys, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
app = (root / 'app.js').read_text()
extra = (root / 'app-extra.js').read_text()

def defined_in(src):
    names = set(re.findall(r'^function\s+([A-Za-z_$][\w$]*)', src, re.M))
    names |= set(re.findall(r'^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=', src, re.M))
    return names

extra_only = defined_in(extra) - defined_in(app)
problems = []
for name in sorted(extra_only):
    for i, line in enumerate(app.split('\n'), 1):
        if not re.search(r'(?<![.\w$])' + re.escape(name) + r'\s*\(', line):
            continue
        # مسموح غير داخل ensureExtra().then(...) ولا setTimeout/callback مؤجل
        if 'ensureExtra()' in line:
            continue
        problems.append(f'app.js:{i} calls {name}() but {name} lives only in app-extra.js: {line.strip()[:110]}')

if problems:
    print('BOOT GUARD FAILED')
    for p in problems:
        print('  ' + p)
    sys.exit(1)
print(f'boot guard ok: {len(extra_only)} deferred names, none called directly from app.js')
