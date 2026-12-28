#!/usr/bin/env bash
# النشر: كيزيد النسخة فـ sw.js، كيدفع، و كيتحقق من الموقع الحي. كيطيح إلى النسخة ما تبدلاتش.
set -euo pipefail
cd "$(dirname "$0")/.."
# الاستعمال: ./scripts/deploy.sh [--no-data] "الرسالة"
#   --no-data : ما كيدخلش data/ فالكوميت (ملي البيانات كتكون عند وكيل آخر)
NODATA=0
if [ "${1:-}" = "--no-data" ]; then NODATA=1; shift; fi
MSG="${1:-تحديث}"
URL='https://yacinezarrikh.github.io/dalil-alhirfi'
TOKEN=$(cat /workspace/.secrets/gh-token)
REPO="https://x-access-token:${TOKEN}@github.com/yacinezarrikh/dalil-alhirfi.git"

# sw.js بوحدو ما كافي: خاص يكون تبدّل شي حاجة أخرى، ولا sw.js تبدل فيها كثر من رقم النسخة
SWBODY=$(git diff HEAD -- sw.js | grep -E '^[+-]' | grep -vE '^(\+\+\+|---)' | grep -v "VERSION = 'dalil-v" || true)
if git diff --quiet HEAD -- . ':(exclude)sw.js' && [ -z "$(git ls-files -o --exclude-standard | grep -v '^sw.js$' || true)" ] && [ -z "$SWBODY" ]; then
  echo "ما كاين حتى تغيير حقيقي (غير رقم النسخة) — ما تنشر والو."; exit 0
fi
# حارس: أي سمية كتتعيّط من app.js و معرّفة غير فـ app-extra.js كتطيّح boot كامل (v110)
python3 scripts/check-refs.py

OLD=$(grep -oE "dalil-v[0-9]+" sw.js | head -1 | grep -oE '[0-9]+')
NEW=$((OLD + 1))
sed -i "s/dalil-v${OLD}/dalil-v${NEW}/" sw.js
if git diff --quiet HEAD -- sw.js; then
  echo "خطأ: sw.js ما تبدلاتش (v${OLD}). النشر توقف." >&2; exit 1
fi
if [ "$NODATA" = "1" ]; then git add -A -- . ':(exclude)data/'; else git add -A; fi
git -c user.email=agent@instinct.local -c user.name="Instinct agent" commit -q -m "${MSG} (v${NEW})"
# وكلاء آخرون كيدفعو لنفس المستودع: نركبو فوق الجديد قبل ما ندفعو
git fetch "$REPO" main >/dev/null 2>&1 || true
if ! git rebase FETCH_HEAD >/dev/null 2>&1; then
  git rebase --abort >/dev/null 2>&1 || true
  echo "خطأ: تعارض مع تغييرات أخرى على main. الكوميت ديالك محلي و ما دفعناش." >&2; exit 1
fi
git push "$REPO" HEAD:main >/dev/null
echo "دفعنا v${NEW}. كنتسناو الموقع الحي…"
for i in $(seq 1 30); do
  V=$(curl -s -H 'Cache-Control: no-cache' "${URL}/sw.js" | head -1)
  case "$V" in *"dalil-v${NEW}"*) echo "الحي دابا: dalil-v${NEW}"; exit 0;; esac
  sleep 5
done
echo "خطأ: الموقع الحي مازال كيخدم ${V} و الخاصو dalil-v${NEW}." >&2; exit 1
