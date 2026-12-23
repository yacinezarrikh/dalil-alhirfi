/* دليل الحرفي — خريطة المحلات والبنوك والخدمات فالمغرب */
'use strict';

const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));

const state = {
  data: null,
  places: [],
  origin: null,        // {lat, lng, label}
  map: null,
  layer: null,
  markers: [],
  view: { kind: 'home' },
  shown: 40,
  city: '',
  loaded: false,
};

const CASABLANCA = { lat: 33.5731, lng: -7.5898, label: 'الدار البيضاء' };

/* ---------- text helpers ---------- */
function arNorm(s) {
  if (!s) return '';
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .replace(/[^\w\u0600-\u06FF ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fmtDist(km) {
  if (km == null || !isFinite(km)) return '';
  if (km < 1) return Math.round(km * 1000) + ' م';
  if (km < 10) return km.toFixed(1) + ' كم';
  return Math.round(km) + ' كم';
}

function haversine(a, b, c, d) {
  const R = 6371, r = Math.PI / 180;
  const p1 = a * r, p2 = c * r, dp = (c - a) * r, dl = (d - b) * r;
  const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function toast(msg, ms) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms || 3200);
}

/* ---------- data ---------- */
async function loadData() {
  const res = await fetch('data/places.json', { cache: 'force-cache' });
  const data = await res.json();
  state.data = data;
  const brands = data.brands;
  const cats = data.cats;
  state.places = data.places.map((r, i) => {
    const b = r[4] ? brands[r[4] - 1] : null;
    const cat = cats[r[3]];
    const p = {
      i,
      name: r[0], lat: r[1], lng: r[2], cat: r[3], catName: cat ? cat.ar : '',
      brand: b ? b[0] : '', brandAr: b ? b[1] : '', brandLat: b ? b[2] : '', brandAl: b && b[5] ? b[5] : '',
      street: r[5] || '', phone: r[6] || '', hours: r[7] || '', latin: r[8] || '', exact: r[9] === undefined ? 1 : r[9],
    };
    p.q = arNorm([p.name, p.brandAr, p.brandLat, p.brandAl, p.catName].join(' '));
    return p;
  });
  state.loaded = true;
}

/* ---------- geo ---------- */
function askLocation(cb) {
  if (!navigator.geolocation) { toast('المتصفح ما كيدعمش تحديد الموقع'); cb && cb(null); return; }
  toast('كنقلبو على موقعك…', 6000);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const o = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعك' };
      state.origin = o;
      $('#toast').hidden = true;
      cb && cb(o);
    },
    (err) => {
      $('#toast').hidden = true;
      toast('ما قدرناش نجيبو موقعك. اختار المدينة من القائمة.');
      cb && cb(null);
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}

/* ---------- home ---------- */
function brandGroups() {
  const b = state.data.brands.filter((x) => x[4] > 0);
  const by = (cat) => b.filter((x) => state.data.cats[x[3]].id === cat).sort((p, q) => q[4] - p[4]);
  return [
    { title: 'السوبرماركت', items: by('supermarket') },
    { title: 'البنوك', items: by('bank') },
    { title: 'مواد البناء والأدوات', items: by('build').concat(by('tools')) },
    { title: 'البريد والاتصالات', items: by('post').concat(by('telecom')) },
    { title: 'المحروقات', items: by('fuel') },
  ].filter((g) => g.items.length);
}

function renderHome() {
  state.view = { kind: 'home' };
  if (state.map) { try { if (state.layer) state.layer.clearLayers(); state.map.off(); state.map.remove(); } catch (e) {} state.map = null; state.layer = null; state.markers = []; }
  document.title = 'دليل الحرفي — فين كاين؟';
  $('#title').textContent = 'دليل الحرفي';
  $('#sub').textContent = 'المحلات والبنوك والخدمات فالمغرب';
  $('#mark').hidden = false;
  $('#back').hidden = true;
  $('#locate').hidden = false;

  const cats = state.data.cats;
  const counts = {};
  const bcount = {};
  state.places.forEach((p) => {
    counts[p.cat] = (counts[p.cat] || 0) + 1;
    if (p.brand) bcount[p.brand] = (bcount[p.brand] || 0) + 1;
  });

  const groups = brandGroups().map((g) => `
    <section class="sec">
      <h2>${g.title} <span class="n">${g.items.reduce((s, x) => s + (bcount[x[0]] || 0), 0)} فرع</span></h2>
      <div class="grid">
        ${g.items.map((b) => `
          <a class="bcard" href="#/b/${b[0]}">
            <span class="mono">${(b[2] || b[1]).trim().charAt(0)}</span>
            <span class="nm"><b>${b[1]}</b><span class="l1">${bcount[b[0]] || 0} فرع</span></span>
          </a>`).join('')}
      </div>
    </section>`).join('');

  const chips = cats.filter((c, i) => counts[i] > 0).map((c) => {
    const i = cats.indexOf(c);
    return `<a class="chip" href="#/c/${i}">${c.ar} <b>${counts[i]}</b></a>`;
  }).join('');

  $('#main').className = '';
  $('#main').innerHTML = `
    <div class="searchwrap">
      <input id="q" type="search" inputmode="search" autocomplete="off" placeholder="شنو كتقلب عليه؟ بيم، بريد بنك…" aria-label="قلب">
      <span class="mag" aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19"><path fill="currentColor" d="M10 4a6 6 0 104.47 10.03l4.75 4.75 1.41-1.41-4.75-4.75A6 6 0 0010 4zm0 2a4 4 0 110 8 4 4 0 010-8z"/></svg></span>
    </div>
    <div class="quick">
      <button class="btn primary" id="nearBtn"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg> قريب مني</button>
      <select class="city" id="citySel" aria-label="المدينة">${cityOptions()}</select>
    </div>
    ${groups}
    <section class="sec">
      <h2>تصفح بالفئة</h2>
      <div class="chips">${chips}</div>
    </section>
    <p class="note">المعطيات من <a href="https://www.openstreetmap.org" target="_blank" rel="noopener">OpenStreetMap</a>، ومن <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a>، ومن دلائل المحلات العمومية، فيها ${state.places.length.toLocaleString('en')} محل وفرع وخدمة فالمغرب. كل نقطة فالتطبيق هي موقع المحل نفسه: الفروع اللي عندنا فيها غير العنوان ما كنحطوهاش فـ الخريطة. <a href="privacy.html">سياسة الخصوصية</a></p>
  `;

  const q = $('#q');
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && q.value.trim().length >= 2) location.hash = '#/q/' + encodeURIComponent(q.value.trim());
  });
  q.addEventListener('input', () => {
    clearTimeout(q._t);
    const v = q.value.trim();
    if (v.length >= 3) q._t = setTimeout(() => { location.hash = '#/q/' + encodeURIComponent(v); }, 700);
  });
  $('#nearBtn').addEventListener('click', () => askLocation(() => { location.hash = '#/near'; }));
  $('#citySel').addEventListener('change', (e) => {
    const idx = e.target.value;
    if (idx === '') return;
    const c = state.data.cities[idx];
    state.origin = { lat: c[1], lng: c[2], label: c[0] };
    state.city = c[0];
    toast('كنقلبو حداك ف' + c[0]);
    if (state.view.kind === 'brand' || state.view.kind === 'cat' || state.view.kind === 'near') renderResults(state.view);
    else location.hash = '#/near';
  });
}

function cityOptions() {
  const sel = state.origin && state.origin.label === state.city ? ' selected' : '';
  return `<option value="">المدينة</option>` + state.data.cities.map((c, i) =>
    `<option value="${i}"${state.city === c[0] ? ' selected' : ''}>${c[0]}</option>`).join('');
}

/* ---------- results ---------- */
function pickPlaces(view) {
  const all = state.places;
  if (view.kind === 'brand') return all.filter((p) => p.brand === view.id);
  if (view.kind === 'cat') return all.filter((p) => p.cat === view.id);
  if (view.kind === 'query') {
    const nq = arNorm(view.q);
    if (!nq) return [];
    const words = nq.split(' ').filter(Boolean);
    return all.filter((p) => words.every((w) => p.q.indexOf(w) >= 0));
  }
  if (view.kind === 'near') {
    const o = state.origin || CASABLANCA;
    return all.filter((p) => haversine(o.lat, o.lng, p.lat, p.lng) < 8);
  }
  return [];
}

function sortPlaces(list) {
  const o = state.origin;
  if (!o) return list.slice();
  return list
    .map((p) => ({ p, d: haversine(o.lat, o.lng, p.lat, p.lng) }))
    .sort((a, b) => a.d - b.d)
    .map((x) => { x.p.d = x.d; return x.p; });
}

function titleFor(view) {
  if (view.kind === 'brand') {
    const b = state.data.brands.find((x) => x[0] === view.id);
    return { t: b ? b[1] : 'الفروع', s: b ? b[2] : '' };
  }
  if (view.kind === 'cat') return { t: state.data.cats[view.id].ar, s: 'كل المحلات فالخريطة' };
  if (view.kind === 'query') return { t: 'البحث: ' + view.q, s: 'كل النتائج المطابقة' };
  if (view.kind === 'near') return { t: 'قريب منك', s: state.origin ? state.origin.label : '' };
  return { t: 'دليل الحرفي', s: '' };
}

function renderResults(view) {
  state.view = view;
  state.shown = 40;
  const { t, s } = titleFor(view);
  document.title = t + ' — دليل الحرفي';
  $('#title').textContent = t;
  $('#sub').textContent = s;
  $('#mark').hidden = true;
  $('#back').hidden = false;
  $('#locate').hidden = false;

  if (!state.origin && !state.geoAsked) {
    state.geoAsked = true;
    askLocation((o) => {
      if (!o) {
        state.origin = { lat: CASABLANCA.lat, lng: CASABLANCA.lng, label: 'الدار البيضاء' };
        toast('كنحسبو المسافة من الدار البيضاء. اختار مدينتك من القائمة فوق.', 4200);
      }
      renderResults(state.view);
    });
  }

  const list = sortPlaces(pickPlaces(view));

  if (state.map) { try { if (state.layer) state.layer.clearLayers(); state.map.off(); state.map.remove(); } catch (e) {} state.map = null; state.layer = null; state.markers = []; }
  $('#main').className = 'wide';
  $('#main').innerHTML = `
    <div class="toolbar">
      <div class="searchwrap" style="flex:1;margin:0;min-width:140px">
        <input id="q2" type="search" inputmode="search" autocomplete="off" placeholder="قلب على محل ولا بنك…" value="${view.kind === 'query' ? escapeHtml(view.q) : ''}">
      </div>
      <button class="btn" id="nearBtn2"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg> قريب مني</button>
      <select class="city" id="citySel2">${cityOptions()}</select>
    </div>
    <div class="mapwrap"><div id="map"></div><button class="fitall" id="fitAll">كل المغرب</button><span class="maptag">${list.length} نتيجة</span></div>
    <div class="list" id="list"></div>
  `;

  const q2 = $('#q2');
  q2.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && q2.value.trim().length >= 2) location.hash = '#/q/' + encodeURIComponent(q2.value.trim());
  });
  $('#nearBtn2').addEventListener('click', () => askLocation(() => renderResults(state.view)));
  $('#citySel2').addEventListener('change', (e) => {
    const idx = e.target.value;
    if (idx === '') return;
    const c = state.data.cities[idx];
    state.origin = { lat: c[1], lng: c[2], label: c[0] };
    state.city = c[0];
    renderResults(state.view);
  });

  initMap();
  drawList(list);
  drawMap(list);
  $('#fitAll').addEventListener('click', () => {
    if (state.allBounds && state.allBounds.length > 1) state.map.fitBounds(state.allBounds, { padding: [30, 30], maxZoom: 14 });
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function nearCity(p) {
  let best = '', bd = 40;
  for (const c of state.data.cities) {
    const d = haversine(p.lat, p.lng, c[1], c[2]);
    if (d < bd) { bd = d; best = c[0]; }
  }
  return best;
}

const AR_RE = /[\u0600-\u06FF]/;

function titleOf(p) {
  if (AR_RE.test(p.name)) return { t: p.name, s: p.latin || '' };
  if (p.brandAr) return { t: p.brandAr, s: p.name };
  return { t: p.name, s: '' };
}

function itemHtml(p, idx) {
  const dist = p.d != null ? `<span class="d">${fmtDist(p.d)}</span>` : '';
  const near = nearCity(p);
  const place = p.street ? escapeHtml(p.street) : (near ? 'قرب ' + escapeHtml(near) : escapeHtml(p.catName));
  const addr = place ? `<span>${place}</span>` : '';
  const catl = p.street ? `<span>${escapeHtml(p.catName)}</span>` : '';
  const hours = p.hours ? `<span>${escapeHtml(p.hours)}</span>` : '';
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  return `<div class="rcard" data-i="${p.i}">
    <span class="idx">${idx}</span>
    <div class="body">
      <b>${escapeHtml(titleOf(p).t)}</b>${titleOf(p).s ? `<span class="lat">${escapeHtml(titleOf(p).s)}</span>` : ''}
      <div class="meta">${dist}${addr}${catl}${hours}</div>
      ${p.exact === 1 ? '' : `<div class="prec ${p.exact === 2 ? 'ok' : 'ap'}">${p.exact === 2 ? 'موقع حسب العنوان' : 'تقريبي حسب العنوان'}</div>`}
      <div class="acts">
        <a class="mini go" href="${dir}" target="_blank" rel="noopener">الطريق</a>
        ${p.phone ? `<a class="mini" href="tel:${escapeHtml(p.phone.split(/[;,]/)[0])}">اتصال</a>` : ''}
        <button class="mini" data-map="${p.i}">الخريطة</button>
      </div>
    </div>
  </div>`;
}

function drawList(list) {
  const el = $('#list');
  if (!list.length) {
    el.innerHTML = `<div class="empty"><b>ما لقيناش شي نتيجة</b>جرب سمية أخرى، ولا اختار مدينة، ولا قلب بسمية المحل بالعربية ولا بالفرنسية.</div>`;
    return;
  }
  const part = list.slice(0, state.shown);
  el.innerHTML = part.map((p, i) => itemHtml(p, i + 1)).join('') +
    (list.length > part.length ? `<button class="more" id="moreBtn">عرض ${Math.min(40, list.length - part.length)} نتائج أخرى (${list.length - part.length} باقية)</button>` : '');

  const more = $('#moreBtn');
  if (more) more.addEventListener('click', () => { state.shown += 40; drawList(list); });
  $$('.rcard [data-map]', el).forEach((b) => {
    b.addEventListener('click', () => {
      const p = list.find((x) => x.i === +b.dataset.map);
      focusPlace(p);
    });
  });
}

/* ---------- map ---------- */
function initMap() {
  if (state.map) return;
  state.map = L.map('map', {
    center: [CASABLANCA.lat, CASABLANCA.lng],
    zoom: 11,
    zoomControl: true,
    attributionControl: true,
    zoomAnimation: false,
    fadeAnimation: false,
    markerZoomAnimation: false,
  });
  state.map.zoomControl.setPosition('topleft');
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.esri.com">Esri</a>, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(state.map);
  state.layer = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 46, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 16 }).addTo(state.map);
  setTimeout(() => state.map.invalidateSize(), 60);
}

function drawMap(list) {
  if (!state.map) return;
  state.layer.clearLayers();
  state.markers = [];
  const shown = list.slice(0, 400);
  const bounds = [];
  shown.forEach((p) => {
    const m = L.marker([p.lat, p.lng], {
      icon: L.divIcon({ className: 'dot', html: '<i></i>', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8] }),
      title: p.name,
      keyboard: false,
    });
    m.bindPopup(`<b>${escapeHtml(titleOf(p).t)}</b><div class="pp">${escapeHtml(p.street || titleOf(p).s || p.catName)}</div>
      <div class="pp"><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">الطريق ←</a></div>`);
    m.on('click', () => {});
    m.addTo(state.layer);
    state.markers.push({ m, p });
    bounds.push([p.lat, p.lng]);
  });
  if (bounds.length === 1) {
    state.map.setView(bounds[0], 15);
  } else if (state.origin) {
    state.map.setView([state.origin.lat, state.origin.lng], 11);
  } else if (bounds.length > 1) {
    state.map.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 });
  }
  state.allBounds = bounds;
  if (state.origin) {
    L.circleMarker([state.origin.lat, state.origin.lng], {
      radius: 7, color: '#fff', weight: 2, fillColor: '#2a6df4', fillOpacity: 1,
    }).addTo(state.layer).bindPopup('نتا هنا');
  }
}

function focusPlace(p) {
  if (!state.map || !p) return;
  state.map.setView([p.lat, p.lng], 16);
  const hit = state.markers.find((x) => x.p.i === p.i);
  if (hit) hit.m.openPopup();
  const card = $(`.rcard[data-i="${p.i}"]`);
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ---------- router ---------- */
function route() {
  if (!state.loaded) return;
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/');
  if (parts[0] === 'b' && parts[1]) return renderResults({ kind: 'brand', id: parts[1] });
  if (parts[0] === 'c' && parts[1] !== undefined && parts[1] !== '') return renderResults({ kind: 'cat', id: +parts[1] });
  if (parts[0] === 'q' && parts[1]) return renderResults({ kind: 'query', q: decodeURIComponent(parts[1]) });
  if (parts[0] === 'near') {
    if (!state.origin) {
      return askLocation((o) => { if (o) renderResults({ kind: 'near' }); else renderHome(); });
    }
    return renderResults({ kind: 'near' });
  }
  return renderHome();
}

/* ---------- boot ---------- */
window.addEventListener('hashchange', () => { if (state.map && location.hash.indexOf('/near') < 0) { /* keep */ } route(); });

(async function boot() {
  $('#main').innerHTML = `<div class="loading"><div class="spin"></div>كنحمّلو الخريطة…</div>`;
  try {
    await loadData();
  } catch (e) {
    $('#main').innerHTML = `<div class="empty"><b>ما قدرناش نحمّلو المعطيات</b>عاود فتح التطبيق، ولا تأكد من الإنترنت.</div>`;
    return;
  }
  route();
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
