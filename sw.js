const VERSION = 'dalil-v72';
const SHELL = [
  './',
  'index.html',
  'style.css',
  'fonts.css',
  'app.js',
  'i18n.js',
  'manifest.webmanifest',
  'data/stats.json',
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
  'fonts/plex-ar-400.woff2',
  'fonts/plex-ar-500.woff2',
  'fonts/plex-ar-600.woff2',
  'fonts/plex-lat-400.woff2',
  'fonts/plex-lat-500.woff2',
  'fonts/plex-lat-600.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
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
    let n = 19;
    try { const j = await meta.json(); n = (j.cats || []).length || 19; } catch (err) {}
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
    // من بعد الفئات: شظايا الماركات (385 كيلو فالمجموع) باش صفحة الماركة تخدم بلا إنترنت
    let brands = [];
    try { const j = await meta.json(); brands = (j.brands || []).map((b) => b[0]).filter(Boolean); } catch (err) {}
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
