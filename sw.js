const VERSION = 'dalil-v114';
const SHELL = [
  './',
  'index.html',
  'style.css',
  'fonts.css',
  'app.js',
  'i18n.js',
  'manifest.webmanifest',
  'data/stats.json',
  'data/phones.json',
  'data/claims.json',
  'vendor/leaflet/leaflet.js',
  'vendor/leaflet/leaflet.css',
  'vendor/leaflet/markercluster.js',
  'vendor/leaflet/MarkerCluster.css',
  'vendor/leaflet/MarkerCluster.Default.css',
  'vendor/leaflet/images/marker-icon.png',
  'vendor/leaflet/images/marker-icon-2x.png',
  'vendor/leaflet/images/marker-shadow.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
  // الخطوط ماشي فـ SHELL: 126 كيلو على الوير فالتثبيت، و هي كتتحمل من بعد أول رسم
];

self.addEventListener('install', (e) => {
  /* cache: 'reload' — بلاها المتصفح كيجيب النسخة القديمة من الكاش ديال HTTP من بعد كل نشر */
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

// كل تطبيقاتنا على نفس الدومين: ما كنمسحوش غير الكاشات اللي بدات بـ dalil-
const PREFIX = 'dalil-';

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.indexOf(PREFIX) === 0)
        .filter((k) => k !== VERSION && k !== VERSION + '-tiles')
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});


// تحميل مسبق تدريجي للشظايا: كيطلب من الصفحة من بعد ما الشاشة الأولى تكون خاملة
self.addEventListener('message', (e) => {
  if (!e.data || e.data.type !== 'precache-shards') return;
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    const meta = await cache.match('data/stats.json');
    if (!meta) return;
    // الخطوط: فالتثبيت كانت 126 كيلو كتزاحم أول رسم. دابا كتتحمل هنا، من بعد ما الشاشة تكون واجدة.
    const FONTS = ['fonts/plex-ar-400.woff2', 'fonts/plex-ar-500.woff2', 'fonts/plex-ar-600.woff2',
      'fonts/plex-lat-400.woff2', 'fonts/plex-lat-500.woff2', 'fonts/plex-lat-600.woff2'];
    // app-extra.js (الخريطة، الفورم، الطلب): كيتحمل هنا ماشي فالتثبيت
    if (!(await cache.match('app-extra.js'))) {
      try { const r = await fetch('app-extra.js'); if (r && r.ok) await cache.put('app-extra.js', r.clone()); } catch (err) {}
    }
    for (const f of FONTS) {
      if (await cache.match(f)) continue;
      try { const res = await fetch(f); if (res && res.ok) await cache.put(f, res.clone()); } catch (err) { break; }
      await new Promise((r) => setTimeout(r, 200));
    }
    let j = {};
    try { j = await meta.clone().json(); } catch (err) {}
    const n = (j.cats || []).length || 19;
    for (let i = 0; i < n; i++) {
      const url = 'data/c/' + i + '.json';
      if (await cache.match(url)) continue;
      try {
        const res = await fetch(url);
        if (res && res.ok) await cache.put(url, res.clone());
        else return;                      // مشكل فالسيرفر: كنوقفو
      } catch (err) { return; }           // بلا إنترنت: كنوقفو
      await new Promise((r) => setTimeout(r, 400));   // بلا ما نحتلو الباندويث
    }
    // أجزاء الفئات الكبيرة (data/c/16-0.json ...) حتى هي خاصها تكون فال كاش
    const cc = j.chunkCount || {};
    for (const c of Object.keys(cc)) {
      for (let k = 0; k < cc[c]; k++) {
        const url = 'data/c/' + c + '-' + k + '.json';
        if (await cache.match(url)) continue;
        try {
          const res = await fetch(url);
          if (res && res.ok) await cache.put(url, res.clone());
          else if (res && res.status === 404) continue;
          else return;
        } catch (err) { return; }
        await new Promise((r) => setTimeout(r, 400));
      }
    }
    // من بعد الفئات: شظايا الماركات (385 كيلو فالمجموع) باش صفحة الماركة تخدم بلا إنترنت
    const brands = (j.brands || []).map((b) => b[0]).filter(Boolean);
    for (const name of brands) {
      const url = 'data/b/' + encodeURIComponent(name) + '.json';
      if (await cache.match(url)) continue;
      try {
        const res = await fetch(url);
        if (res && res.ok) await cache.put(url, res.clone());
        else if (res && res.status === 404) continue;   // ماركة صغيرة بلا شظية
        else return;
      } catch (err) { return; }
      await new Promise((r) => setTimeout(r, 400));
    }
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // map tiles: network first, fall back to cache
  if (url.hostname.endsWith('arcgisonline.com')) {
    e.respondWith(
      fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(VERSION + '-tiles').then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // data/c/<id>-0.json: الفئات الصغيرة ما عندهاش أجزاء. بدل ما يرجع 404 (و يبان خطأ فالكونزول)،
  // كنرجعو الملف الكامل ديال الفئة.
  const m0 = /\/data\/c\/(\d+)-0\.json$/.exec(url.pathname);
  if (m0) {
    e.respondWith((async () => {
      const hit = await caches.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      const r = await fetch(e.request).catch(() => null);
      if (r && r.ok) {
        const copy = r.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy)).catch(() => {});
        return r;
      }
      const plain = await fetch('data/c/' + m0[1] + '.json').catch(() => null);
      return plain || new Response('[]', { headers: { 'content-type': 'application/json' } });
    })());
    return;
  }

  // app shell + data: cache first, refresh in background
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
