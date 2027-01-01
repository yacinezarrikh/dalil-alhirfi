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

const PHONE_FIRST = true;   // ترتيب النتائج: اللي عندو رقم قبل
const CASABLANCA = { lat: 33.5731, lng: -7.5898, label: 'الدار البيضاء' };

/* ---------- text helpers ---------- */
function arNorm(s) {
  if (!s) return '';
  return s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // é -> e، باش "médecin" و "medecin" يعطيو نفس النتيجة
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

function trDom(root) { if (window.I18N) I18N.translateDom(root || document.body); }

// البحث: نفس السلوك فالحقل ديال الرئيسية و ديال الشريط (وقفة 700ms، 3 حروف، Enter دغيا)
function searchTo(v) {
  const h = '#/q/' + encodeURIComponent(v);
  if (location.hash === h) return;
  state.searchFocusAt = Date.now(); // باش المستعمل يكمل الكتابة بلا ما يعاود يحل الحقل
  location.hash = h;
}

function wireSearch(el) {
  if (!el || el._wired) return;
  el._wired = true;
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const v = el.value.trim();
    if (v.length < 2) return;
    clearTimeout(el._t);
    searchTo(v);
  });
  el.addEventListener('input', () => {
    clearTimeout(el._t);
    const v = el.value.trim();
    if (v.length < 3) return;
    el._t = setTimeout(() => searchTo(v), 700);
  });
  // ملي المستعمل كيخرج من الحقل بيدو، ما بقاش عندنا سبب نرجعو ليه التركيز
  el.addEventListener('blur', () => { if (Date.now() - (state.searchFocusAt || 0) > 600) state.searchFocusAt = 0; });
}

function syncHdrH() {
  const tb = document.getElementById('topbar');
  if (tb) document.documentElement.style.setProperty('--hdr-h', tb.offsetHeight + 'px');
}

function bindLang() {
  const b = document.getElementById('lang');
  if (!b || b._bound) return;
  b._bound = true;
  if (window.I18N) I18N.setLang(I18N.lang);
  b.addEventListener('click', () => {
    if (!window.I18N) return;
    I18N.setLang(I18N.lang === 'fr' ? 'ar' : 'fr');
    route();
    trDom();
  });
}

/* زر تحديد الموقع فالهيدر: كان بلا خدمة (بحال زر الخريطة قبل) */
function bindLocate() {
  const b = document.getElementById('locate');
  if (!b || b._bound) return;
  b._bound = true;
  b.addEventListener('click', () => askLocation((o) => {
    if (!o) { toast('ما قدرناش نجيبو موقعك. اختار مدينة من القائمة.'); return; }
    if (location.hash.indexOf('/near') >= 0) route(); else location.hash = '#/near';
  }));
}

function hideToast() {
  const t = document.getElementById('toast');
  clearTimeout(toast._t);
  if (t) t.hidden = true;
}

/* رقم مغربي صحيح: 0[5-8] + 8 أرقام، ولا +212/00212. ماشي تحذير: الرقم الغالط ما كيتسجلش */
function maNumber(raw) {
  let d = String(raw || '').replace(/[^0-9+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  let r = '';
  if (d.startsWith('212')) r = d.slice(3);
  else if (d.startsWith('0')) r = d.slice(1);
  else if (d.length === 9) r = d;
  return /^[5-8][0-9]{8}$/.test(r) ? '0' + r : '';
}

function maPhone(raw) {
  let d = String(raw || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  let r = '';
  if (d.startsWith('212')) r = d.slice(3);
  else if (d.startsWith('0')) r = d.slice(1);
  else if (d.length === 9) r = d;
  if (!/^[5-8]\d{8}$/.test(r)) return '';
  return '+212 ' + r[0] + ' ' + r.slice(1, 3) + ' ' + r.slice(3, 5) + ' ' + r.slice(5, 7) + ' ' + r.slice(7, 9);
}

function openClaim(p) {
  const tr = (s) => (window.I18N ? I18N.T(s) : s);
  const prev = document.getElementById('claimWrap');
  if (prev) prev.remove();
  const wrap = document.createElement('div');
  wrap.id = 'claimWrap';
  wrap.className = 'claimwrap';
  const cityAr = nearCity(p);
  const city = window.I18N ? I18N.cityName(cityAr) : cityAr;
  const place = [p.name, city].filter(Boolean).join(' — ');
  wrap.innerHTML = '<div class="claimbox" role="dialog" aria-modal="true" aria-labelledby="claimTitle">'
    + '<button class="claimx" type="button" aria-label="' + tr('سد') + '">✕</button>'
    + '<h3 id="claimTitle">' + tr('زيد رقم المحل') + '</h3>'
    + '<p class="claimplace">' + escapeHtml(place) + '</p>'
    + '<label class="claimlbl">' + tr('رقم التيليفون ديال المحل')
    + '<input id="claimPhone" type="tel" inputmode="tel" maxlength="20" placeholder="06 12 34 56 78" autocomplete="tel"></label>'
    + '<p class="claimerr" id="claimErr" hidden>' + tr('الرقم ماشي صحيح. كتب رقم مغربي: 06… ولا 05… ولا +212…') + '</p>'
    + '<a class="btn primary claimwa off" id="claimWa" href="#" aria-disabled="true">' + tr(SUBMIT_TO.whatsapp ? 'صيفط فـ WhatsApp' : 'صيفط بالإيميل') + '</a>'
    + '<p class="claimnote">' + tr('كنتحققو من الرقم قبل ما نزيدوه: كنهزو التيليفون و كنعيطو على صاحب المحل.') + '</p>'
    + '<p class="claimnote">' + tr('إلا كان الرقم مسجل عندنا من قبل، كنحافظو بالجوج و كنراجعو قبل ما نبدلو.') + '</p>'
    + '</div>';
  document.body.appendChild(wrap);
  const input = document.getElementById('claimPhone');
  const err = document.getElementById('claimErr');
  const wa = document.getElementById('claimWa');
  const sync = () => {
    const ph = maPhone(input.value);
    if (!ph) { wa.setAttribute('aria-disabled', 'true'); wa.classList.add('off'); wa.href = '#'; return ''; }
    wa.classList.remove('off');
    wa.setAttribute('aria-disabled', 'false');
    err.hidden = true;
    const payload = 'CLAIM|' + p.key + '|' + (p.name || '') + '|' + ph;
    // رقم الواتساب ديال الطلبات مازال ما تعطاش: الطلب كيمشي للإيميل ديال التطبيق، و الواتساب واجد يتشعل
    wa.href = SUBMIT_TO.whatsapp
      ? 'https://wa.me/' + SUBMIT_TO.whatsapp + '?text=' + encodeURIComponent(payload)
      : 'mailto:' + SUBMIT_TO.email + '?subject=' + encodeURIComponent('طلب محل: ' + (p.name || '')) + '&body=' + encodeURIComponent(payload);
    return ph;
  };
  input.addEventListener('input', sync);
  wa.addEventListener('click', (e) => {
    if (!maPhone(input.value)) { e.preventDefault(); err.hidden = false; input.focus(); return; }
    toast('إلا صيفطتي الطلب، غادي نتحققو و نزيدو الرقم');
  });
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  wrap.querySelector('.claimx').addEventListener('click', () => wrap.remove());
  sync();
  setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
}

/* ===== طلب صاحب المحل: زيد رقمك ===== */


document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('[data-claim]');
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  const i = +b.getAttribute('data-claim');
  const all = (state.places || []).concat(state.shardRows || []);
  const p = all.find((x) => x.i === i);
  if (p) openClaim(p);
});

function toast(msg, ms, action) {
  const t = $('#toast');
  t.textContent = (window.I18N ? I18N.T(msg) : msg);
  if (action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toastbtn';
    b.textContent = window.I18N ? I18N.T(action.label) : action.label;
    b.addEventListener('click', () => { hideToast(); action.run(); });
    t.appendChild(b);
  }
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms || 3200);
}

/* ---------- data ---------- */
/* طبقة التيليفونات: data/phones.json، المفتاح = lat,lng (5 منازل). كتزيد غير التيليفونات المتحققة. */
const PH = Object.create(null);
const CLAIM = Object.create(null);
/* رقم الواتساب اللي كتوصل عليه طلبات أصحاب المحلات (الرسالة خاصها تولي من تيليفون المحل نفسه = دليل الملكية) */
const CLAIM_WA = '212660663709';
let layerReady = false;
const LAYER_DAY = new Date().toISOString().slice(0, 10);   /* كيتبدل كل نهار: باش الطلبات الجديدة تبان دغيا بلا كاش */
let layerStarted = false;
let layerPromise = null;
/* كيتبدا من بعد أول رسم: باش ما يزاحمش الشاشة الأولى على الباندويث */
/* ---- طبقة زايدة: مطاعم، فنادق، مدارس من OpenStreetMap (data/x) ----
   كتبنى من بعد أول رسم، و كتزيد فئات 19/20/21 بلا ما نمسّو data/places.json */
function applyExtra() {
  if (!state.extraRows || !state.extraRows.length) return 0;
  const have = new Set(state.places.map((p) => p.key + '|' + p.cat));
  const add = state.extraRows.filter((p) => !have.has(p.key + '|' + p.cat));
  if (add.length) state.places = state.places.concat(add);
  state.extraCount = state.extraRows.length;
  return add.length;
}

function loadExtra() {
  if (state.extraPromise) return state.extraPromise;
  state.extraPromise = fetch('data/x/index.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((idx) => {
      if (!idx) return null;
      const ids = Object.keys(idx).filter((k) => /^[0-9]+$/.test(k));
      const files = [];
      ids.forEach((k) => {
        const c = idx[k];
        state.data.cats[+k] = { id: c.id, ar: c.ar };
        for (let i = 0; i < c.chunks; i++) files.push('data/x/' + k + '-' + i + '.json');
      });
      return Promise.all(files.map((f) => fetch(f).then((r) => (r.ok ? r.json() : [])).catch(() => [])))
        .then((parts) => {
          const rows = [].concat.apply([], parts);
          if (!rows.length) return null;
          state.extraRows = mapRows(rows, 100000);   // إحداثيات الكارت: ما كتتصادمش مع الدليل الأساسي
          applyExtra();
          const v = state.view;
          const busy = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
          const onNew = v && (v.kind === 'home' || (v.kind === 'cat' && v.id >= 19) || v.kind === 'query');
          if (!busy && (!v || onNew)) route();
          return mapped.length;
        });
    })
    .catch(() => null);
  return state.extraPromise;
}

function startLayer() {
  if (layerStarted) return layerPromise;
  layerStarted = true;
  layerPromise = Promise.all([
  fetch('data/phones.json?d=' + LAYER_DAY).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  fetch('data/claims.json?d=' + LAYER_DAY).then((r) => (r.ok ? r.json() : null)).catch(() => null),
]).then((res) => {
  const ph = res[0], cl = res[1];
  if (ph && ph.p) for (const k in ph.p) PH[k] = String(ph.p[k]).split('|')[0];
  const c = (cl && cl.claims) || {};
  for (const k in c) {
    CLAIM[k] = c[k];
    if (c[k] && c[k].status === 'accepted' && c[k].phone && !PH[k]) PH[k] = c[k].phone;
  }
  layerReady = true;
  if (state.loaded || state.shardRows) {
    state.loaded = false; state.shardRows = null; state.shardsPromise = null;
    Object.keys(shardCache).forEach((k) => delete shardCache[k]);
    try { route(); } catch (e) {}
  }
}).catch(() => { layerReady = true; });
  return layerPromise;
}

function mapRows(rows, off) {
  const brands = state.data.brands;
  const cats = state.data.cats;
  return rows.map((r, i0) => {
    const i = (off || 0) + i0;
    const b = r[4] ? brands[r[4] - 1] : null;
    const cat = cats[r[3]];
    const p = {
      i,
      name: r[0], lat: r[1], lng: r[2], cat: r[3], catName: cat ? cat.ar : '',
      brand: b ? b[0] : '', brandAr: b ? b[1] : '', brandLat: b ? b[2] : '', brandAl: b && b[5] ? b[5] : '',
      street: r[5] || '', phone: r[6] || PH[(+r[1]).toFixed(5) + ',' + (+r[2]).toFixed(5)] || '', hours: r[7] || '', latin: r[8] || '', exact: r[9] === undefined ? 1 : r[9],
      key: (+r[1]).toFixed(5) + ',' + (+r[2]).toFixed(5),
    };
    p.q = arNorm([p.name, p.brandAr, p.brandLat, p.brandAl, p.catName].join(' '));
    p.claim = CLAIM[p.key] || null;
    if (!r[6] && p.phone && p.claim && p.claim.status === 'accepted') p.owner = true;
    return p;
  });
}

/* شظايا صغيرة حسب الفئة/الماركة: باش النتائج تبان بلا ما نستناو الدليل كامل */
const shardCache = {};
function shardUrl(view) {
  if (!view) return null;
  if (view.kind === 'cat') {
    const cc = state.stats && state.stats.chunkCount && state.stats.chunkCount[String(view.id)];
    return 'data/c/' + view.id + (cc ? '-0' : '') + '.json';
  }
  if (view.kind === 'brand') return 'data/b/' + encodeURIComponent(view.id) + '.json';
  return null;
}
// الفئات الكبيرة: كنعرضو الجزء الأول بسرعة و كنكمّلو الباقي فالخلفية
function loadRestChunks(view) {
  const cc = state.stats && state.stats.chunkCount && state.stats.chunkCount[String(view.id)];
  if (!cc || cc < 2) return;
  state.chunkPending = state.chunkPending || {};
  state.chunkPending[view.id] = (state.stats.counts && state.stats.counts[String(view.id)]) || 0;
  state.chunkToken = (state.chunkToken || 0) + 1;
  const token = state.chunkToken;
  let k = 1;
  const stop = () => { delete state.chunkPending[view.id]; };
  const alive = () => state.chunkToken === token && !state.loaded && state.shardView &&
    state.shardView.kind === 'cat' && state.shardView.id === view.id && state.shardRows;
  const step = () => {
    if (!alive()) { stop(); return; }
    if (k >= cc) {
      stop();
      if (state.shardView && state.shardView.kind === 'cat' && state.shardView.id === view.id && !state.loaded) renderResults(view);
      return;
    }
    const url = 'data/c/' + view.id + '-' + (k++) + '.json';
    fetch(url).then((r) => (r.ok ? r.json() : [])).then((rows) => {
      if (!alive()) { stop(); return; }
      state.shardRows = state.shardRows.concat(mapRows(rows, state.shardRows.length));
      if ($('#list') && state.map) updateResultsInPlace(); else renderResults(view);
      setTimeout(step, 0);
    }).catch(() => stop());
  };
  setTimeout(step, 0);
}

function loadShard(view) {
  const url = shardUrl(view);
  if (!url) return Promise.resolve(null);
  if (!shardCache[url]) {
    const pre = window.__pre && window.__pre.url === url ? window.__pre.p : null;
    const base = pre || fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    shardCache[url] = base.then((rows) => {
      if (rows) return mapRows(rows);
      const plain = url.replace(/-0\.json$/, '.json');
      if (plain === url) return null;
      return fetch(plain).then((r) => (r.ok ? r.json() : null)).catch(() => null)
        .then((r2) => (r2 ? mapRows(r2) : null));
    });
  }
  return shardCache[url];
}

/* البحث الكتابي كيحتاج الدليل كامل: كنحمّلو الشظايا بالتوازي و كنوريو النتائج أول ما توصل */
function showNeedsConnection() {
  state.loadError = true;
  $('#main').innerHTML = `<div class="empty"><b>هاد القسم ما تحمّلش بعد</b><span class="lerrmsg">أول مرة كتحتاج الإنترنت باش يتحمّل هاد القسم. عاود المحاولة ملي تكون متصل.</span><div class="lerrbtns"><button class="retrybtn" id="retryAll" type="button">عاود المحاولة</button></div></div>`;
  trDom($('#main'));
  const rb = document.getElementById('retryAll');
  if (rb) rb.addEventListener('click', () => { state.loadError = false; route(); });
}

function streamAllShards() {
  if (state.loaded) return Promise.resolve();
  if (state.shardsPromise) return state.shardsPromise;
  if (state.loadXhr) { try { state.loadXhr.abort(); } catch (e) {} state.loadPromise = null; }
  const acc = [];
  const total = state.data.cats.length;
  let done = 0;
  let lastRender = 0;
  const onOne = (rows) => {
    done++;
    for (let i = 0; i < rows.length; i++) acc.push(rows[i]);
    setLoadPct(Math.min(99, Math.round((done / total) * 100)));
    if (state.loaded) return;
    state.shardRows = mapRows(acc);
    const now = Date.now();
    const sv = state.shardView;
    if (sv && sv.kind === 'query' && now - lastRender > 1200) {
      const hits = pickPlaces(sv);
      if (hits.length) {
        lastRender = now;
        if ($('#list') && state.map) updateResultsInPlace();   // الشاشة مبنية: نبدلو غير اللائحة و الماركيرات
        else renderResults(sv);
      }
    }
    if (done === total && acc.length) {
      state.places = mapRows(acc);
      applyExtra();
      mergeMyShops();
      state.loaded = true;
      state.shardRows = null;
      state.shardView = null;
      if (state.userInteracted && state.view && state.view.kind === 'query' && $('#list')) {
        // المستخدم كيتفاعل مع الخريطة: كنكمّلو اللائحة بلا ما نعاودو نبنيو الخريطة
        const full = sortPlaces(pickPlaces(state.view));
        const tag = document.querySelector('.maptag');
        if (tag) tag.textContent = cntLabel(full.length);
        drawList(full);
      } else {
        route();
      }
    }
  };
  // كنبداو بالشظايا الصغيرة: النتائج كتظهر أسرع، و الكبيرة كتكمل من بعد
  const sizes = (state.stats && state.stats.catSize) || [];
  const order = [];
  for (let i = 0; i < total; i++) order.push(i);
  order.sort((a, b) => (sizes[a] || 0) - (sizes[b] || 0));
  let next = 0;
  let failed = 0;
  const worker = () => {
    if (next >= order.length) return Promise.resolve();
    const i = order[next++];
    return fetch('data/c/' + i + '.json')
      .then((r) => { if (!r.ok) { failed++; return []; } return r.json(); })
      .catch(() => { failed++; return []; })
      .then(onOne).then(worker);
  };
  const workers = [];
  for (let k = 0; k < 6; k++) workers.push(worker());
  state.shardsPromise = Promise.all(workers).then(() => {
    if (state.loaded) return;
    // كل الشظايا فشلو: الملف الكامل كحل أخير، و إلا هو تاني فشل كنعلنو الخطأ
    state.shardsPromise = null;
    return (startFullLoad ? startFullLoad() : Promise.resolve(null)).then(() => {
      if (state.loaded) return;
      state.loadError = true;
      const offline = !navigator.onLine || failed === total;
      const title = offline ? 'هاد القسم ما تحمّلش بعد' : 'ما قدرناش نحمّلو المعطيات';
      const msg = offline
        ? 'أول مرة كتحتاج الإنترنت باش يتحمّل هاد القسم. عاود المحاولة ملي تكون متصل.'
        : 'عاود المحاولة، ولا تأكد من الإنترنت.';
      $('#main').innerHTML = `<div class="empty"><b>${title}</b><span class="lerrmsg">${msg}</span><div class="lerrbtns"><button class="retrybtn" id="retryAll" type="button">عاود المحاولة</button></div></div>`;
      trDom($('#main'));
      const rb = document.getElementById('retryAll');
      if (rb) rb.addEventListener('click', () => { state.loadError = false; route(); streamAllShards(); });
    });
  });
  return state.shardsPromise;
}

function viewFromHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'b' && parts[1]) return { kind: 'brand', id: parts[1] };
  if (parts[0] === 'c' && parts[1] !== undefined && parts[1] !== '') return { kind: 'cat', id: +parts[1] };
  if (parts[0] === 'q' && parts[1]) return { kind: 'query', q: decodeURIComponent(parts[1]) };
  if (parts[0] === 'add') return { kind: 'add' };
  if (parts[0] === 'near') return { kind: 'near' };
  return null;
}

function loadData() {
  const EXPECTED = 560000; // ~حجم data/places.json مضغوط (gzip)
  let lastEvt = Date.now();
  const tick = setInterval(() => {
    if (Date.now() - lastEvt < 1200) return;
    const el = document.getElementById('loadPct');
    const cur = el ? (parseInt(el.textContent, 10) || 0) : 0;
    if (cur < 90) setLoadPct(cur + 1);
  }, 500);
  // الطلب كيبدا من index.html قبل ما يتقرا leaflet، باش المعطيات تنزل موازية مع السكريبتات.
  const pre = window.__placesReq;
  let xhr = pre && pre.xhr;
  let promise;
  if (xhr) {
    promise = pre.promise;
  } else {
    xhr = new XMLHttpRequest();
    xhr.open('GET', 'data/places.json', true);
    xhr.timeout = 60000;
    promise = new Promise((resolve, reject) => {
      xhr.onload = () => { if (xhr.status !== 200 && xhr.status !== 0) reject(new Error('http ' + xhr.status)); else resolve(xhr.responseText); };
      xhr.onerror = () => reject(new Error('network'));
      xhr.ontimeout = () => reject(new Error('timeout'));
    });
    xhr.send();
  }
  state.loadXhr = xhr;
  xhr.onprogress = (e) => {
    lastEvt = Date.now();
    const total = e.lengthComputable && e.total > 0 ? e.total : EXPECTED;
    setLoadPct(Math.min(99, Math.round((e.loaded / total) * 100)));
  };
  return promise.then((txt) => {
    clearInterval(tick);
    setLoadPct(100);
    return JSON.parse(txt);
  }, (err) => {
    clearInterval(tick);
    throw err;
  }).then((data) => {
  state.data = data;
  state.places = mapRows(data.places);
  applyExtra();
  state.loaded = true;
  state.shardRows = null;
  });
}

/* الخريطة كتتحمّل غير ملي نحتاجوها، باش الصفحة الأولى ما تنطرش ليها */
let leafletPromise = null;
function loadScriptOnce(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => resolve();
    el.onerror = () => reject(new Error('script ' + src));
    document.head.appendChild(el);
  });
}
function loadCssOnce(href) {
  return new Promise((resolve) => {
    if (document.querySelector('link[data-lcss="' + href + '"]')) return resolve();
    const el = document.createElement('link');
    el.rel = 'stylesheet';
    el.href = href;
    el.setAttribute('data-lcss', href);
    el.onload = () => resolve();
    el.onerror = () => resolve();
    document.head.appendChild(el);
  });
}

/* الكود اللي ماشي ضروري لأول كارت (الخريطة، فورم الإضافة، طلب الرقم) كيتحمل عند الحاجة */
let extraPromise = null;
function ensureExtra() {
  if (!extraPromise) extraPromise = loadScriptOnce('app-extra.js').catch((e) => { extraPromise = null; throw e; });
  return extraPromise;
}

function loadingHTML(msg) {
  return `<div class="loading"><div class="spin"></div>${msg || 'كنحمّلو المعطيات…'} <b id="loadPct">0%</b><p class="lphint">أول مرة كتاخد شوية، من بعد كتخدم بلا إنترنت.</p></div>`;
}

function loadStats() {
  // ملف صغير (بضع كيلوبايت) فيه الفئات والماركات والمدن والعدادات، باش الشاشة الرئيسية تبان دغيا
  // إلا بدا التحميل من index.html (window.__preStats) كنستعملو نفس الطلب: بلا RTT زايدة
  if (window.__preStats) {
    const pre = window.__preStats;
    window.__preStats = null;
    return pre.then((st) => st || fetch('data/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null));
  }
  return fetch('data/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
}

function setLoadPct(n) {
  const el = document.getElementById('loadPct');
  if (el) el.textContent = n + '%';
}

/* ---------- geo ---------- */
function askLocation(cb) {
  if (!navigator.geolocation) { toast('المتصفح ما كيدعمش تحديد الموقع'); cb && cb(null); return; }
  toast('كنقلبو على موقعك…', 6000);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const o = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعك' };
      state.origin = o;
      state.originApprox = false;
      state.geoDenied = false;
      $('#toast').hidden = true;
      cb && cb(o);
    },
    (err) => {
      $('#toast').hidden = true;
      state.geoDenied = true;   // التنبيه كيبان فوسط الصفحة، ماشي فوق النتائج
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
  trDom($('#topbar'));

  const cats = state.data.cats;
  // الأعداد كتجي من stats (محسوبة من الدليل الرسمي فقط)، و إلا من المعطيات إلا ما كانش stats
  const stats = state.stats;
  const counts = {};
  const bcount = {};
  if (stats) {
    Object.keys(stats.counts || {}).forEach((k) => { counts[k] = stats.counts[k]; });
    Object.keys(stats.bcount || {}).forEach((k) => { bcount[k] = stats.bcount[k]; });
  } else {
    state.places.filter((p) => !p.mine).forEach((p) => {
      counts[p.cat] = (counts[p.cat] || 0) + 1;
      if (p.brand) bcount[p.brand] = (bcount[p.brand] || 0) + 1;
    });
  }
  // الطبقة الزايدة (مطاعم/فنادق/مدارس) كتزيد فعدادات الفئات، باش الشيب يبان
  if (state.extraRows) state.extraRows.forEach((p) => { counts[p.cat] = (counts[p.cat] || 0) + 1; });
  const totalVerified = stats ? stats.n + (state.extraCount || 0) : state.places.filter((p) => !p.mine).length;

  const groups = brandGroups().map((g) => `
    <section class="sec">
      <h2>${g.title} <span class="n">${g.items.reduce((s, x) => s + (bcount[x[0]] || 0), 0)} فرع</span></h2>
      <div class="grid">
        ${g.items.map((b) => `
          <a class="bcard" href="#/b/${b[0]}">
            <span class="mono">${(b[2] || b[1]).trim().charAt(0)}</span>
            <span class="nm"><b>${escapeHtml(window.I18N && I18N.lang === 'fr' ? (b[2] || b[1]) : b[1])}</b><span class="l1">${bcount[b[0]] || 0} فرع</span></span>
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
      <input id="q" type="search" inputmode="search" autocomplete="off" placeholder="شنو كتقلب عليه؟" aria-label="قلب">
      <span class="mag" aria-hidden="true"><svg viewBox="0 0 24 24" width="19" height="19"><path fill="currentColor" d="M10 4a6 6 0 104.47 10.03l4.75 4.75 1.41-1.41-4.75-4.75A6 6 0 0010 4zm0 2a4 4 0 110 8 4 4 0 010-8z"/></svg></span>
    </div>
    ${state.loadError ? '<div class="loaderr" id="loaderr"><span class="lerrmsg">ما قدرناش نحمّلو الدليل.</span><button class="retrybtn" id="retryLoad" type="button">عاود المحاولة</button></div>' : ''}
    <div class="quick">
      <button class="btn primary" id="nearBtn"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg> قريب مني</button>
      <select class="city" id="citySel" aria-label="المدينة">${cityOptions()}</select>
    </div>
    <a class="addcard" href="#/add"><span class="plus">+</span><span><b>زيد محلك</b><i>صاحب المحل؟ زيدو للدليل</i></span></a>
    ${groups}
    <section class="sec">
      <h2>تصفح بالفئة</h2>
      <div class="chips">${chips}</div>
    </section>
    ${myShopsSection()}
    <p class="note">${window.I18N ? I18N.footNote(totalVerified) : 'المعطيات من OpenStreetMap و Overture Maps: ' + totalVerified + ' محل وفرع وخدمة فالمغرب.'}</p>
  `;

  const rl = $('#retryLoad');
  if (rl) rl.addEventListener('click', () => { state.loadError = false; renderHome(); route(); });

  wireSearch($('#q'));
  wireMyList();
  $('#nearBtn').addEventListener('click', () => askLocation(() => { location.hash = '#/near'; }));
  $('#citySel').addEventListener('change', (e) => {
    const idx = e.target.value;
    if (idx === '') return;
    const c = state.data.cities[idx];
    state.origin = { lat: c[1], lng: c[2], label: c[0] };
    state.originApprox = false;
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

/* ---------- مرادفات البحث (دارجة و فرنسية) ---------- */
const SYN_RAW = {
  'مطعم': 19, 'مطاعم': 19, 'restaurant': 19, 'restaurants': 19, 'snack': 19, 'fastfood': 19, 'fast-food': 19, 'cafe': 19, 'café': 19, 'مقهى': 19, 'مقاهي': 19, 'كافي': 19,
  'فندق': 20, 'فنادق': 20, 'hotel': 20, 'hotels': 20, 'رياض': 20, 'riad': 20, 'auberge': 20, 'residence': 20,
  'مدرسة': 21, 'مدارس': 21, 'école': 21, 'ecole': 21, 'school': 21, 'ثانوية': 21, 'إعدادية': 21, 'اعدادية': 21, 'ابتدائية': 21, 'lycee': 21, 'lycée': 21, 'college': 21, 'collège': 21, 'primaire': 21,
  'quincaillerie': 2, 'droguerie': 2, 'قيساريه': 2, 'قيسارية': 2, 'دروغيري': 2, 'كيساريا': 2, 'حدايد': 2,
  'bricolage': 1, 'bricoma': 1, 'مواد': 1, 'سيمون': 1, 'ciment': 1, 'بناء': 1, 'جير': 1,
  'menuiserie': 3, 'menuisier': 3, 'نجار': 3, 'نجاره': 3, 'منويزي': 3, 'مينويزي': 3, 'bois': 3, 'خشب': 3,
  'peinture': 4, 'peintre': 4, 'صباغ': 4, 'صباغه': 4, 'دهان': 4,
  'electricite': 5, 'electricien': 5, 'الكترونيك': 5, 'كهرباء': 5, 'كهربائي': 5, 'الكتريسيتي': 5,
  'plomberie': 6, 'plombier': 6, 'سباك': 6, 'سباكه': 6, 'بلومبي': 6, 'صحي': 6,
  'carrelage': 7, 'carreleur': 7, 'زليج': 7, 'بلاط': 7, 'رخام': 7, 'marbre': 7,
  'aluminium': 8, 'aluminuim': 8, 'الومينيوم': 8, 'المنيوم': 8, 'verre': 8, 'زاج': 8,
  'soudure': 9, 'soudeur': 9, 'ferronnerie': 9, 'حداد': 9, 'لحام': 9, 'fer': 9, 'حديد': 9,
  'serrurerie': 10, 'serrurier': 10, 'قفل': 10, 'مفاتيح': 10, 'مفتاح': 10,
  // المحروقات
  'carburant': 15, 'essence': 15, 'gasoil': 15, 'gasoline': 15, 'fuel': 15, 'مازوت': 15, 'محطه': 15, 'station': 15,
  // البنوك
  'banque': 12, 'bank': 12, 'atm': 12, 'dab': 12, 'distributeur': 12, 'صراف': 12, 'سحب': 12,
  // البريد
  'poste': 13, 'لابوسط': 13, 'بوسطه': 13,
  // الاتصالات
  'telecom': 14, 'telecommunication': 14, 'internet': 14, 'fibre': 14, 'adsl': 14, 'هاتف': 14, 'تيليفون': 14,
  // الصحة
  'sante': 16, 'صحه': 16,   // "médecin" و "مستشفى" كيقلبو بالسمية، ماشي بالفئة كاملة
  // السوبرماركت و الحوانت
  'epicerie': 0, 'alimentation': 0, 'بقاله': 0, 'حانوت': 0, 'سوبرماركت': 0,
  // الإدارات
  'administration': 18, 'اداره': 18, 'بيرو': 18,
  // النقل و السيارات
  'voiture': 11, 'automobile': 11, 'نقل': 11, 'سيارات': 11,
};
const SYN = {};
Object.keys(SYN_RAW).forEach((k) => { SYN[arNorm(k)] = SYN_RAW[k]; });

// كلمات كتعني نفس الحاجة بلا ما تكون فئة: البحث بوحدة كيلقى الأخرى
const ALIAS_RAW = {
  'كوافير': ['coiffeur', 'coiffure', 'حلاق'],
  'حلاق': ['coiffeur', 'coiffure', 'كوافير'],
  'مطعم': ['restaurant'],
  'restaurant': ['مطعم'],
  'مخبزه': ['boulangerie', 'four'],
  'boulangerie': ['مخبزه'],
  'طبيب': ['medecin', 'docteur'],
  'ميكانيك': ['garage', 'mecanique', 'mecanicien'],
  'كراج': ['garage'],
  'مقهى': ['cafe'],
  'cafe': ['مقهى'],
  'مستشفى': ['hopital', 'clinique'],
  'souk': ['سوق'],
  'سوق': ['souk', 'marche'],
  'marche': ['سوق'],
  'فران': ['four', 'boulangerie'],
};
const ALIAS = {};
Object.keys(ALIAS_RAW).forEach((k) => { ALIAS[arNorm(k)] = ALIAS_RAW[k].map(arNorm); });
function wordAlts(w) {
  const a = ALIAS[w];
  return a ? [w].concat(a) : [w];
}

// الفلترة بالمدينة: نفس السمية اللي كتبان فالكارت (أقرب مدينة فـ 40 كم)
function pickPlaces(view) {
  const base = pickPlacesBase(view);
  if (view.kind === 'near' || !state.city) return base;
  const city = state.city;
  return base.filter((p) => nearCity(p) === city);
}

function pickPlacesBase(view) {
  // إلا كان الدليل مازال كينزل، كنخدمو بالشظايا اللي وصلو (و كنفلتريو فيهم بنفس القواعد)
  const useShard = !state.loaded && state.shardRows && state.shardView && state.shardView.kind === view.kind &&
    (view.kind === 'query' ? state.shardView.q === view.q : state.shardView.id === view.id);
  const all = useShard ? state.shardRows : state.places;
  if (view.kind === 'brand') return all.filter((p) => p.brand === view.id);
  if (view.kind === 'cat') return all.filter((p) => p.cat === view.id);
  if (view.kind === 'query') {
    const nq = arNorm(view.q);
    if (!nq) return [];
    const words = nq.split(' ').filter(Boolean);
    const text = all.filter((p) => words.every((w) => {
      const as = wordAlts(w);
      for (let k = 0; k < as.length; k++) if (as[k] && p.q.indexOf(as[k]) >= 0) return true;
      return false;
    }));
    const cats = new Set(words.map((w) => SYN[w]).filter((c) => c != null));
    if (!cats.size) return text;
    const seen = new Set(text.map((p) => p.i));
    const extra = all.filter((p) => cats.has(p.cat) && !seen.has(p.i));
    return text.concat(extra);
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
    .sort((a, b) => {
      // المحلات اللي عندهم تيليفون قبل: الزبون كيقلب على شي حد كيعيّط ليه. بدّل PHONE_FIRST لـ false باش ترجع
      if (PHONE_FIRST) { const pa = a.p.phone ? 0 : 1; const pb = b.p.phone ? 0 : 1; if (pa !== pb) return pa - pb; }
      return a.d - b.d;
    })
    .map((x) => { x.p.d = x.d; return x.p; });
}

function titleFor(view) {
  if (view.kind === 'brand') {
    const b = state.data.brands.find((x) => x[0] === view.id);
    const fr = !!(window.I18N && I18N.lang === 'fr');
    // فالفرنسية السمية بالحروف اللاتينية، و السمية العربية كتبقى تحت (بيبان بها المحل فالزنقة)
    return { t: b ? (fr ? (b[2] || b[1]) : b[1]) : 'الفروع', s: b ? (fr ? b[1] : b[2]) : '' };
  }
  if (view.kind === 'cat') return { t: state.data.cats[view.id].ar, s: 'كل المحلات فالخريطة' };
  if (view.kind === 'query') return { t: 'البحث: ' + view.q, s: 'كل النتائج المطابقة' };
  if (view.kind === 'near') return { t: 'قريب منك', s: state.origin ? state.origin.label : '' };
  return { t: 'دليل الحرفي', s: '' };
}

function renderResults(view) {
  const fresh = !state.view || state.view.kind !== view.kind || state.view.q !== view.q || state.view.id !== view.id;
  state.view = view;
  state.shown = 40;
  if (fresh) state.userInteracted = false;
  const { t, s } = titleFor(view);
  document.title = t + ' — ' + (window.I18N ? I18N.T('دليل الحرفي') : 'دليل الحرفي');
  $('#title').textContent = t;
  $('#sub').textContent = s;
  // السمية العربية للماركة = معطى، كنعلموها باش تبقى مقروءة فالفرنسية بلا ما تتحسب عيب
  if (view.kind === 'brand' && s && window.I18N && I18N.lang === 'fr') $('#sub').innerHTML = '<span class="bn-ar">' + escapeHtml(s) + '</span>';
  $('#mark').hidden = true;
  $('#back').hidden = false;
  $('#locate').hidden = false;

  if (!state.origin && !state.geoAsked) {
    state.geoAsked = true;
    askLocation((o) => {
      if (!o) {
        state.origin = { lat: CASABLANCA.lat, lng: CASABLANCA.lng, label: 'الدار البيضاء' };
        state.originApprox = true;
      }
      renderResults(state.view);
    });
  }

  const list = sortPlaces(pickPlaces(view));

  if (state.map) { try { if (state.layer) state.layer.clearLayers(); state.map.off(); state.map.remove(); } catch (e) {} state.map = null; state.layer = null; state.markers = []; }
  $('#main').className = 'wide';
  $('#main').innerHTML = `
    <div class="toolbar">
      <div class="searchwrap tbsearch">
        <input id="q2" type="search" inputmode="search" autocomplete="off" placeholder="قلب على محل ولا بنك…" value="${view.kind === 'query' ? escapeHtml(view.q) : ''}">
      </div>
      <button class="btn" id="nearBtn2"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg> قريب مني</button>
      <select class="city" id="citySel2">${cityOptions()}</select>
    </div>
    ${state.originApprox ? `<p class="approxnote">${state.geoDenied ? 'ما قدرناش نجيبو موقعك. المسافة محسوبة من الدار البيضاء، و اختار مدينتك من القائمة فوق.' : 'المسافة محسوبة من الدار البيضاء. اختار مدينتك من القائمة فوق باش تكون المسافة من عندك.'}</p>` : ''}
    <div class="mapwrap"><div id="map"></div><button class="fitall" id="fitAll">كل المغرب</button><span class="maptag">${cntLabel(state.chunkPending && state.chunkPending[view.id] ? state.chunkPending[view.id] : list.length)}</span></div>
    <div class="list" id="list"></div>
  `;

  // ارتفاع الهيدر الثابت: باش الشريط يلصق تحتو بلا ما يبان نص عنصر
  syncHdrH();
  // الترجمة هنا، ماشي فـ route: العنوان و الشريط كيتبدلو من بعد trDom ديال route
  trDom($('#topbar'));
  trDom($('#main'));
  if (!window._hdrBound) {
    window._hdrBound = true;
    window.addEventListener('resize', syncHdrH);
  }

  wireSearch($('#q2'));
  $('#nearBtn2').addEventListener('click', () => askLocation(() => renderResults(state.view)));
  $('#citySel2').addEventListener('change', (e) => {
    const idx = e.target.value;
    if (idx === '') { state.city = ''; renderResults(state.view); return; }
    const c = state.data.cities[idx];
    state.origin = { lat: c[1], lng: c[2], label: c[0] };
    state.city = c[0];
    renderResults(state.view);
  });

  if (state.searchFocusAt && Date.now() - state.searchFocusAt < 1500) {
    const f = $('#q2');
    if (f) { try { f.focus(); const n = f.value.length; f.setSelectionRange(n, n); } catch (e) {} }
  }

  drawList(list);
  ensureExtra().then(() => ensureLeaflet()).then(() => { initMap(); drawMap(list); }).catch(() => {});
  $('#fitAll').addEventListener('click', () => {
    if (state.allBounds && state.allBounds.length > 1) state.map.fitBounds(state.allBounds, { padding: [30, 30], maxZoom: 14 });
  });
}

const EMERGENCY = { '15': 1, '19': 1, '177': 1, '911': 1, '150': 1, '141': 1 };
function fmtNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function cntLabel(n) {
  const fr = window.I18N && I18N.lang === 'fr';
  const s = fmtNum(n);
  if (fr) return s + (n >= 2 ? ' résultats' : ' résultat');
  if (n === 2) return 'نتيجتان';
  const m = n % 100;
  if (n >= 3 && m >= 3 && m <= 10) return s + ' نتائج';
  return s + ' نتيجة';
}
function dialNums(ph) {
  return String(ph || '').split(/[;,/|]+/).map((x) => x.replace(/[^\d+]/g, ''))
    // كل رقم مغربي كيتكتب بصيغة دولية وحدة: +212… — باش يخدم حتى ملي كتعيّط من برا
    .map((x) => {
      const d = x.replace(/\D/g, '');
      if (EMERGENCY[d]) return d;                       // 19 / 15 / 177… كيف ما هو
      if (d.startsWith('212') && d.length === 12) return '+' + d;
      if (d.startsWith('00212') && d.length === 14) return '+' + d.slice(2);
      if (/^0[5-8][0-9]{8}$/.test(d)) return '+212' + d.slice(1);
      return x;
    })
    .filter((x) => { const d = x.replace(/\D/g, ''); return d.length >= 8 || EMERGENCY[d]; }).slice(0, 3);
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* مدن للتسمية فقط: ماشي من stats، باش إعادة بناء البيانات ما تمسحهاش.
   الإحداثيات من Nominatim (OpenStreetMap). */
const LOC_CITIES = [
  ['ورزازات', 'Ouarzazate', 30.9202, -6.9109],
  ['زاكورة', 'Zagora', 30.3279, -5.837],
  ['تنغير', 'Tinghir', 31.5213, -5.5312],
  ['الرشيدية', 'Errachidia', 31.9291, -4.4341],
  ['ميدلت', 'Midelt', 32.6803, -4.7399],
  ['خنيفرة', 'Khenifra', 32.9358, -5.6697],
  ['خريبكة', 'Khouribga', 32.8856, -6.9088],
  ['وادي زم', 'Oued Zem', 32.8625, -6.5711],
  ['تازة', 'Taza', 34.2302, -4.0101],
  ['تاوريرت', 'Taourirt', 34.4134, -2.8938],
  ['جرادة', 'Jerada', 34.3105, -2.16],
  ['بركان', 'Berkane', 34.9267, -2.3294],
  ['الحسيمة', 'Al Hoceima', 35.245, -3.9313],
  ['شفشاون', 'Chefchaouen', 35.1701, -5.2767],
  ['العرائش', 'Larache', 35.1951, -6.154],
  ['القصر الكبير', 'Ksar El Kebir', 34.9991, -5.8998],
  ['سيدي قاسم', 'Sidi Kacem', 34.2264, -5.7114],
  ['سيدي سليمان', 'Sidi Slimane', 34.2599, -5.9273],
  ['سلا', 'Salé', 34.0449, -6.814],
  ['تمارة', 'Témara', 33.9172, -6.9238],
  ['المحمدية', 'Mohammedia', 33.6958, -7.3893],
  ['برشيد', 'Berrechid', 33.2677, -7.5811],
  ['بنجرير', 'Benguérir', 32.2327, -7.9465],
  ['قلعة السراغنة', 'El Kelâat Es-Sraghna', 32.0539, -7.4069],
  ['تارودانت', 'Taroudant', 30.4707, -8.8779],
  ['تيزنيت', 'Tiznit', 29.6986, -9.7313],
  ['كلميم', 'Guelmim', 28.9864, -10.0574],
  ['طانطان', 'Tan-Tan', 28.4376, -11.0987],
  ['سيدي إفني', 'Sidi Ifni', 29.3791, -10.1716],
  ['السمارة', 'Smara', 26.7436, -11.6645],
  ['الداخلة', 'Dakhla', 23.6941, -15.9431],
  ['بوجدور', 'Boujdour', 26.1263, -14.4837],
  ['أزرو', 'Azrou', 35.1302, -3.5444],
  ['صفرو', 'Sefrou', 33.8249, -4.8333],
  ['إنزكان', 'Inezgane', 30.3563, -9.5459],
  ['أيت ملول', 'Aït Melloul', 30.3388, -9.5045],
  ['بيوكرى', 'Biougra', 30.2155, -9.3685],
  ['أولاد تايمة', 'Oulad Teima', 30.3955, -9.2105],
  ['الفنيدق', 'Fnideq', 35.8392, -5.3614],
  ['المضيق', 'M\'Diq', 35.6834, -5.3232],
  ['أصيلة', 'Asilah', 35.4556, -5.9217],
  ['سيدي بنور', 'Sidi Bennour', 32.6508, -8.4242],
  ['اليوسفية', 'Youssoufia', 32.2458, -8.5324],
  ['سوق الأربعاء', 'Souk El Arbaa', 35.1071, -2.7469],
  ['تاونات', 'Taounate', 34.5385, -4.636],
  ['بنسليمان', 'Benslimane', 33.6229, -7.1267],
  ['مرتيل', 'Martil', 35.6174, -5.2742],
  ['كرسيف', 'Guercif', 34.2256, -3.3523],
  ['الفقيه بن صالح', 'Fquih Ben Salah', 32.5, -6.69],
];
window.LOC_FR = {'ورزازات': 'Ouarzazate', 'زاكورة': 'Zagora', 'تنغير': 'Tinghir', 'الرشيدية': 'Errachidia', 'ميدلت': 'Midelt', 'خنيفرة': 'Khenifra', 'خريبكة': 'Khouribga', 'وادي زم': 'Oued Zem', 'تازة': 'Taza', 'تاوريرت': 'Taourirt', 'جرادة': 'Jerada', 'بركان': 'Berkane', 'الحسيمة': 'Al Hoceima', 'شفشاون': 'Chefchaouen', 'العرائش': 'Larache', 'القصر الكبير': 'Ksar El Kebir', 'سيدي قاسم': 'Sidi Kacem', 'سيدي سليمان': 'Sidi Slimane', 'سلا': 'Salé', 'تمارة': 'Témara', 'المحمدية': 'Mohammedia', 'برشيد': 'Berrechid', 'بنجرير': 'Benguérir', 'قلعة السراغنة': 'El Kelâat Es-Sraghna', 'تارودانت': 'Taroudant', 'تيزنيت': 'Tiznit', 'كلميم': 'Guelmim', 'طانطان': 'Tan-Tan', 'سيدي إفني': 'Sidi Ifni', 'السمارة': 'Smara', 'الداخلة': 'Dakhla', 'بوجدور': 'Boujdour', 'أزرو': 'Azrou', 'صفرو': 'Sefrou', 'إنزكان': 'Inezgane', 'أيت ملول': 'Aït Melloul', 'بيوكرى': 'Biougra', 'أولاد تايمة': 'Oulad Teima', 'الفنيدق': 'Fnideq', 'المضيق': 'M\'Diq', 'أصيلة': 'Asilah', 'سيدي بنور': 'Sidi Bennour', 'اليوسفية': 'Youssoufia', 'سوق الأربعاء': 'Souk El Arbaa', 'تاونات': 'Taounate', 'بنسليمان': 'Benslimane', 'مرتيل': 'Martil', 'كرسيف': 'Guercif', 'الفقيه بن صالح': 'Fquih Ben Salah'};

function nearCity(p) {
  let best = '', bd = 40;
  for (const c of state.data.cities) {
    const d = haversine(p.lat, p.lng, c[1], c[2]);
    if (d < bd) { bd = d; best = c[0]; }
  }
  // و المدن اللي زدنا فالتطبيق (ماشي فـ stats): نفس القاعدة، الأقرب بوحدو كيربح
  for (const c of LOC_CITIES) {
    const d = haversine(p.lat, p.lng, c[2], c[3]);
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


/* ---------- أيقونة الفئة ---------- */
const CAT_ICON = {
  0: '<path d="M3 8h18l-1.7 9.2a2 2 0 0 1-2 1.8H6.7a2 2 0 0 1-2-1.8L3 8z"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>',
  1: '<path d="M4 10h7v4H4z"/><path d="M11 6h9v4h-9z"/><path d="M11 14h9v4h-9z"/>',
  2: '<path d="M14 4l6 6-2 2-6-6 2-2z"/><path d="M12 8l-8 8 2 2 8-8"/>',
  3: '<path d="M3 7h18v4H3z"/><path d="M3 13h18v4H3z"/>',
  4: '<path d="M4 5h11v5H4z"/><path d="M15 7h4v4h-4"/><path d="M12 12v3h-2v6h4v-6h-2"/>',
  5: '<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z"/>',
  6: '<path d="M5 4v6a4 4 0 0 0 4 4h6v4"/><path d="M3 4h4"/><path d="M13 14h6"/>',
  7: '<path d="M3 3h8v8H3z"/><path d="M13 3h8v8h-8z"/><path d="M3 13h8v8H3z"/><path d="M13 13h8v8h-8z"/>',
  8: '<path d="M4 3h16v18H4z"/><path d="M12 3v18"/><path d="M4 12h16"/>',
  9: '<path d="M12 3l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z"/>',
  10: '<path d="M15 3a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/><path d="M12 11l-8 8"/><path d="M7 16l2 2"/>',
  11: '<path d="M3 7h11v8H3z"/><path d="M14 10h4l3 3v2h-7z"/><path d="M7 18a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"/><path d="M17 18a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2z"/>',
  12: '<path d="M3 9l9-5 9 5"/><path d="M5 9v8"/><path d="M9.5 9v8"/><path d="M14.5 9v8"/><path d="M19 9v8"/><path d="M3 20h18"/>',
  13: '<path d="M3 6h18v12H3z"/><path d="M3 6l9 7 9-7"/>',
  14: '<path d="M6 3h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A18 18 0 0 1 4 5a2 2 0 0 1 2-2z"/>',
  15: '<path d="M4 4h8v16H4z"/><path d="M12 9h3l3 3v6a2 2 0 0 1-4 0v-4h-2"/>',
  16: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  17: '<path d="M3 8h18v11H3z"/><path d="M9 8V5h6v3"/><path d="M3 13h18"/>',
  18: '<path d="M5 3h9l5 5v13H5z"/><path d="M14 3v5h5"/><path d="M8 13h8"/><path d="M8 17h5"/>',
};
function catIcon(cat) {
  const d = CAT_ICON[cat] || CAT_ICON[17];
  return `<span class="cat" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg></span>`;
}

function itemHtml(p, idx) {
  const dist = p.d != null ? `<span class="d">${fmtDist(p.d)}${state.originApprox ? ' من الدار البيضاء' : ''}</span>` : '';
  const near = nearCity(p);
  const city = near && window.I18N && I18N.cityName ? I18N.cityName(near) : near;
  const place = p.street ? escapeHtml(p.street) : (city ? 'قرب ' + escapeHtml(city) : escapeHtml(p.catName));
  const addr = place ? `<span>${place}</span>` : '';
  /* المدينة دايمًا كتبان: اللي عندو زنقة كانت كتفوت بلا مدينة */
  const catl = p.street && city ? `<span class="citytag">${escapeHtml(city)}</span>`
    : (p.street ? `<span>${escapeHtml(p.catName)}</span>` : '');
  const hours = p.hours ? `<span>${escapeHtml(p.hours)}</span>` : '';
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`;
  return `<div class="rcard" data-i="${p.i}">
    ${catIcon(p.cat)}
    <div class="body">
      <b>${escapeHtml(titleOf(p).t)}</b>${titleOf(p).s ? `<span class="lat">${escapeHtml(titleOf(p).s)}</span>` : ''}
      ${dist ? `<div class="distline">${dist}</div>` : ''}
      <div class="meta">${addr}${catl}${hours}</div>
      ${p.exact === 1 ? '' : (p.exact === 3 ? `<div class="prec ap">محلك — ماشي متأكد بعد</div>` : `<div class="prec ${p.exact === 2 ? 'ok' : 'ap'}">${p.exact === 2 ? 'موقع حسب العنوان' : 'تقريبي حسب العنوان'}</div>`)}
      ${p.owner ? `<div class="prec ok">${window.I18N ? I18N.T('رقم من صاحب المحل') : 'رقم من صاحب المحل'}</div>` : ''}
      ${p.claim && p.claim.status === 'conflict' ? `<div class="prec ap">${window.I18N ? I18N.T('صاحب المحل اقترح رقما آخر — قيد المراجعة') : 'صاحب المحل اقترح رقما آخر — قيد المراجعة'}</div>` : ''}
    </div>
    <div class="acts">
      <a class="mini go" href="${dir}" target="_blank" rel="noopener">الطريق</a>
      ${(() => { const ns = dialNums(p.phone); if (!ns.length) return ''; const lbl = window.I18N ? I18N.T('اتصال') : 'اتصال';
        return ns.map((n, k) => `<a class="mini" href="tel:${n}">${lbl}${ns.length > 1 ? ' ' + (k + 1) : ''}</a>`).join(''); })()}
      <button class="mini" data-map="${p.i}">الخريطة</button>
      ${p.phone ? '' : `<button class="mini add" data-claim="${p.i}">${window.I18N ? I18N.T('زيد رقمك') : 'زيد رقمك'}</button>`}
    </div>
  </div>`;
}

function updateResultsInPlace() {
  if (!state.view || state.userInteracted) return;
  const listEl = $('#list');
  if (!listEl || !state.map) return;                 // مازال ما تبناش الشاشة
  const list = sortPlaces(pickPlaces(state.view));
  const pending = state.chunkPending && state.chunkPending[state.view.id];
  const tag = document.querySelector('.maptag');
  if (tag) tag.textContent = cntLabel(pending || list.length);
  const more = $('#moreBtn');
  if (more) {
    const rest = list.length - state.shown;
    if (rest > 0) {
      more.textContent = 'عرض ' + Math.min(40, rest) + ' نتائج أخرى (' + rest + ' باقية)';
      if (window.trDom) trDom(more);
    }
  }
  if (listEl.querySelectorAll('.rcard').length < 40) {
    drawList(list);
    ensureExtra().then(() => drawMap(list)).catch(() => {});
  }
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
  trDom(el);
  $$('.rcard', el).forEach((card) => { card.setAttribute('role', 'button'); card.setAttribute('tabindex', '0'); });
  state.listItems = list;
  if (!el._delegated) {
    el._delegated = true;
    el.addEventListener('click', (e) => {
      const card = e.target.closest && e.target.closest('.rcard');
      if (!card) return;
      const p = (state.listItems || []).find((x) => x.i === +card.dataset.i);
      if (!p) return;
      const mapBtn = e.target.closest && e.target.closest('[data-map]');
      if (mapBtn) {                                // زر الخريطة: كان بلا خدمة
        state.userInteracted = true;
        ensureExtra().then(() => focusPlace(p)).catch(() => {});
        return;
      }
      if (e.target.closest('a,button')) return;   // الأزرار و الروابط عندهم خدمتهم
      state.userInteracted = true;
      ensureExtra().then(() => focusPlace(p)).catch(() => {});
    });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest && e.target.closest('.rcard');
      if (!card) return;
      const p = (state.listItems || []).find((x) => x.i === +card.dataset.i);
      if (!p) return;
      e.preventDefault();
      state.userInteracted = true;
      ensureExtra().then(() => focusPlace(p)).catch(() => {});
    });
  }
}

/* ---------- map ---------- */





/* ---------- زيد محلك ---------- */
/* فين كتتوصل الطلبات: عمّر النمرة (بصيغة دولية بلا +) و/ولا الإيميل */
const SUBMIT_TO = { whatsapp: '', email: 'dalilalhirfi@gmail.com' };  /* الإيميل اللي كتوصل عليه طلبات المحلات */
const MY_KEY = 'dalil_my_shops_v1';

function myShops() { try { return JSON.parse(localStorage.getItem(MY_KEY) || '[]'); } catch (e) { return []; } }
function setMyShops(a) { try { localStorage.setItem(MY_KEY, JSON.stringify(a)); } catch (e) {} }

function mergeMyShops() {
  const mine = myShops();
  state.places = state.places.filter((p) => !p.mine);
  mine.forEach((s, k) => {
    const cat = state.data.cats[s.cat];
    state.places.push({
      i: 'my' + k, name: s.name, lat: s.lat, lng: s.lng, cat: s.cat,
      catName: cat ? cat.ar : '', brand: '', brandAr: '', brandLat: '', brandAl: '',
      street: s.street || '', phone: s.phone || '', hours: '', latin: '',
      exact: 3, mine: true, q: arNorm([s.name, s.street || '', (cat ? cat.ar : '')].join(' ')),
    });
  });
}



/* ---- shopText ---- */
function shopText(s) {
  const cat = state.data.cats[s.cat] ? state.data.cats[s.cat].ar : '';
  return [
    (window.I18N ? I18N.T('محل جديد فـ دليل الحرفي') : 'محل جديد فـ دليل الحرفي'),
    (window.I18N ? I18N.T('السمية:') : 'السمية:') + ' ' + s.name,
    (window.I18N ? I18N.T('الفئة:') : 'الفئة:') + ' ' + cat,
    (window.I18N ? I18N.T('المدينة:') : 'المدينة:') + ' ' + s.city,
    s.street ? (window.I18N ? I18N.T('العنوان:') : 'العنوان:') + ' ' + s.street : '',
    (window.I18N ? I18N.T('الإحداثيات:') : 'الإحداثيات:') + ' ' + s.lat + ', ' + s.lng,
    'https://www.google.com/maps?q=' + s.lat + ',' + s.lng,
    s.phone ? (window.I18N ? I18N.T('التيليفون:') : 'التيليفون:') + ' ' + s.phone : '',
    s.note ? (window.I18N ? I18N.T('ملاحظة:') : 'ملاحظة:') + ' ' + s.note : '',
  ].filter(Boolean).join('\n');
}

function mailHref(s) {
  if (!SUBMIT_TO.email) return '';
  const cat = state.data.cats[s.cat] ? state.data.cats[s.cat].ar : '';
  const subject = 'محل جديد: ' + s.name + (s.city ? ' — ' + s.city : '');
  return 'mailto:' + SUBMIT_TO.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(shopText(s));
}

function markSent(i, val) {
  const all = myShops();
  if (all[i]) { all[i].sent = val !== false; setMyShops(all); }
}

function myShopsSection() {
  const mine = myShops();
  if (!mine.length) return '';
  const rows = mine.map((s, i) => {
    const href = mailHref(s);
    return `<div class="myrow">
      <div class="mbody"><b>${escapeHtml(s.name)}</b><span class="l1">${escapeHtml(s.city || '')} · <span class="st">${s.sent ? 'متصيفط' : 'مسودة'}</span></span></div>
      ${s.sent ? '' : (href ? `<a class="mini go" href="${href}" data-sent="${i}">صيفط</a>` : `<button class="mini" data-copy="${i}">نسخ</button>`)}
      <button class="mini" data-edit="${i}">بدّل</button>
      <button class="mini" data-del="${i}">حيد</button>
    </div>`;
  }).join('');
  let lastB = 0;
  try { lastB = +(localStorage.getItem('dalil_backup_at') || 0); } catch (e) {}
  const stale = Date.now() - lastB > 7 * 86400000;
  const note = stale
    ? `<p class="note">خد نسخة احتياطية ديال المحلات ديالك — زر «نسخة احتياطية» فوق. المحلات كاينين غير فالتيليفون ديالك.</p>`
    : '';
  return `<section class="sec"><h2>طلباتي <span class="n">${mine.length}</span> <button class="mini" id="backupBtn" type="button">نسخة احتياطية</button> <button class="mini" id="restoreBtn" type="button">رجّع نسخة</button></h2><div class="mylist">${rows}</div>${note}</section>`;
}

/* رجوع النسخة: نسخة احتياطية بلا رجوع ما كتسواش */
function openRestore() {
  const prev = document.getElementById('restoreWrap');
  if (prev) prev.remove();
  const wrap = document.createElement('div');
  wrap.id = 'restoreWrap';
  wrap.className = 'claimwrap';
  wrap.innerHTML = '<div class="claimbox" role="dialog" aria-modal="true">'
    + '<button class="claimx" type="button" aria-label="سد">✕</button>'
    + '<h3>رجّع نسخة</h3>'
    + '<p class="claimnote">لصق هنا النسخة اللي نسختي من «نسخة احتياطية».</p>'
    + '<textarea id="restoreTa" rows="6" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>'
    + '<p class="claimerr" id="restoreErr" hidden>النسخة ماشي صحيحة. خاصها تكون JSON فيه المحلات.</p>'
    + '<button class="btn primary" id="restoreGo" type="button">رجّع</button>'
    + '</div>';
  document.body.appendChild(wrap);
  trDom(wrap);
  const ta = document.getElementById('restoreTa');
  const err = document.getElementById('restoreErr');
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  wrap.querySelector('.claimx').addEventListener('click', () => wrap.remove());
  document.getElementById('restoreGo').addEventListener('click', () => {
    let list = null;
    try {
      const j = JSON.parse(ta.value);
      const arr = Array.isArray(j) ? j : (j && j.shops);
      if (Array.isArray(arr)) list = arr.filter((x) => x && typeof x.name === 'string' && x.name.trim() && isFinite(x.lat) && isFinite(x.lng));
    } catch (e) {}
    if (!list || !list.length) { err.hidden = false; return; }
    const before = myShops();
    setMyShops(list);
    mergeMyShops();
    wrap.remove();
    renderHome();
    toast((window.I18N ? I18N.T('ترجعات النسخة') : 'ترجعات النسخة') + ' (' + list.length + ')', 8000, {
      label: window.I18N ? I18N.T('تراجع') : 'تراجع',
      run: () => { setMyShops(before); mergeMyShops(); renderHome(); },
    });
  });
  setTimeout(() => { try { ta.focus(); } catch (e) {} }, 60);
}

function wireMyList() {
  const rs = $('#restoreBtn');
  if (rs) rs.addEventListener('click', () => openRestore());
  const bk = $('#backupBtn');
  if (bk) bk.addEventListener('click', () => {
    const dump = JSON.stringify({ v: 1, at: Date.now(), shops: myShops() }, null, 1);
    const done = () => { try { localStorage.setItem('dalil_backup_at', String(Date.now())); } catch (e) {}
      toast(window.I18N ? I18N.T('تنسخ. حافظ عليه عندك.') : 'تنسخ. حافظ عليه عندك.'); renderHome(); };
    if (navigator.clipboard) navigator.clipboard.writeText(dump).then(done).catch(() => toast('ما قدرناش ننسخو'));
    else toast('ما قدرناش ننسخو');
  });
  $$('[data-sent]').forEach((a) => a.addEventListener('click', () => {
    const i = +a.dataset.sent;
    // «متصيفط» كيتحط غير ملي كيقول بلي صيفط. قبل: كنا كنحسبوه متصيفط غير حيت حل الإيميل.
    setTimeout(() => renderHome(), 400);
    toast('صيفطتي الطلب؟', 9000, { label: 'صيفطت', run: () => { markSent(i, true); renderHome(); } });
    return;
    setTimeout(() => renderHome(), 400);
    // الإيميل كيتفتح، و إلا ما تصيفطش الطلب كيقدر يرجع
    toast('علّمنا الطلب كمتصل. إلا ما صيفطتيهش، دوس تراجع.', 7000, {
      label: 'تراجع',
      run: () => { markSent(i, false); mergeMyShops(); renderHome(); },
    });
  }));
  $$('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    state.editIndex = +b.dataset.edit;
    state.draft = null;
    location.hash = '#/add';
    if (location.hash === '#/add') route();
  }));
  $$('[data-del]').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.del;
    const all = myShops();
    const removed = all[i];
    if (!removed) return;
    all.splice(i, 1); setMyShops(all); mergeMyShops(); renderHome();
    toast('تحيد المحل من اللائحة.', 7000, {
      label: 'تراجع',
      run: () => {
        const back = myShops(); back.splice(i, 0, removed); setMyShops(back); mergeMyShops(); renderHome();
      },
    });
  }));
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => {
    const s = myShops()[+b.dataset.copy];
    if (s && navigator.clipboard) navigator.clipboard.writeText(shopText(s)).then(() => toast('تنسخ')).catch(() => {});
  }));
}



/* ---------- router ---------- */
function route() {
  setTimeout(() => { trDom(); syncHdrH(); }, 0);   // الترجمة و ارتفاع الهيدر من بعد ما يكمل الرسم
  if (!state.loaded) {
    const h0 = location.hash.replace(/^#\/?/, '');
    if (!h0) return renderHome();          // الرئيسية كتبنى من stats، بلا ما تستنى الدليل
    const v = viewFromHash();
    if (v && v.kind === 'add') return ensureExtra().then(() => renderAdd()).catch(() => {});   // الفورم كيحتاج غير الفئات و المدن من stats
    if (shardUrl(v)) {
      $('#main').innerHTML = loadingHTML('كنحمّلو النتائج…');
      const want = v;
      loadShard(v).then((rows) => {
        if (!rows) {
          if (!navigator.onLine) { showNeedsConnection(); return; }
          state.view = v; state.shardView = v; streamAllShards(); return;
        }
        if (state.loaded) return;                     // الدليل الكامل وصل، الطريق العادي كيتكلف
        state.shardRows = rows;
        state.shardView = want;
        loadRestChunks(want);   // قبل الرسم: باش العداد يبان بالرقم الحقيقي من أول مرة
        renderResults(want);
      });
      return;
    }
    $('#main').innerHTML = loadingHTML('كنحمّلو الدليل…');
    if (v && (v.kind === 'query' || v.kind === 'near')) { state.view = v; state.shardView = v; streamAllShards(); }
    else if (startFullLoad) startFullLoad();
    return;
  }
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/');
  if (parts[0] === 'b' && parts[1]) return renderResults({ kind: 'brand', id: parts[1] });
  if (parts[0] === 'c' && parts[1] !== undefined && parts[1] !== '') return renderResults({ kind: 'cat', id: +parts[1] });
  if (parts[0] === 'q' && parts[1]) return renderResults({ kind: 'query', q: decodeURIComponent(parts[1]) });
  if (parts[0] === 'add') return ensureExtra().then(() => renderAdd()).catch(() => {});
  if (parts[0] === 'near') {
    if (!state.origin) {
      return askLocation((o) => { if (o) renderResults({ kind: 'near' }); else renderHome(); });
    }
    return renderResults({ kind: 'near' });
  }
  const r = renderHome();
  trDom();
  return r;
}

/* ---------- boot ---------- */
let startFullLoad = null;
window.addEventListener('hashchange', () => { hideToast(); if (state.map && location.hash.indexOf('/near') < 0) { /* keep */ } route(); });

(async function boot() {
  // الحل الأخير (الملف الكامل) خاصو يكون معرّف قبل أول route
  startFullLoad = () => {
    if (state.loadPromise) return state.loadPromise;
    state.loadPromise = loadData().then(() => {
      mergeMyShops();
      route();
    }).catch(() => {
      state.loadPromise = null;
      return null;   // الملف الكامل حل أخير فقط: فشلو ما كيعلنش خطأ فشاشة خدامة
    });
    return state.loadPromise;
  };

  // 1) stats الصغير أولاً: الرئيسية كتولي قابلة للاستعمال فثواني
  const st = await loadStats();
  if (st) {
    state.stats = st;
    state.data = { cats: st.cats, brands: st.brands, cities: st.cities, sources: st.sources };
    route();
  } else {
    // حتى المعطيات الصغيرة ما وصلوش: حالة خطأ واضحة مع إعادة المحاولة، ماشي تحميل بلا نهاية
    $('#main').innerHTML = `<div class="empty"><b>ما قدرناش نحمّلو المعطيات</b><span class="lerrmsg">تأكد من الإنترنت و عاود المحاولة.</span><div class="lerrbtns"><button class="retrybtn" id="retryBoot" type="button">عاود المحاولة</button></div></div>`;
    trDom($('#main'));
    const rb = document.getElementById('retryBoot');
    if (rb) rb.addEventListener('click', () => { location.reload(); });
    return;
  }
  // 1.4) طبقة التيليفونات و الطلبات: من بعد أول رسم، ماشي قبلو
  setTimeout(() => { try { startLayer(); } catch (e) {} }, 800);
  // 1.4.1) الطبقة الزايدة (مطاعم/فنادق/مدارس): كتزيد على خاطرها بعد 1.2 ثانية
  setTimeout(() => { try { loadExtra(); } catch (e) {} }, 1200);
  // 1.5) الخطوط كتتحمّل من بعد ما الشاشة الأولى تبان، باش ما تاخدش الباندويث قبلها
  const loadFonts = () => {
    if (document.getElementById('fontscss')) return;
    const l = document.createElement('link');
    l.id = 'fontscss'; l.rel = 'stylesheet'; l.href = 'fonts.css';
    document.head.appendChild(l);
  };
  if (window.requestIdleCallback) requestIdleCallback(loadFonts, { timeout: 2000 }); else setTimeout(loadFonts, 1200);
  // 2) الدليل الكامل كينزل فالكواليس من بعد ما الشاشة تبان، بلا ما يزاحم شظايا الفئات
  bindLang();
  bindLocate();
  // تحميل مسبقي هادي للشظايا: غير من بعد ما الشاشة الأولى تكون خاملة، وحدة بوحدة
  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1500));
  // كنستناو 20 ثانية باش أول فتح ما يتحملش حتى بايت زايد
  setTimeout(() => idle(() => {
    const c = navigator.connection;
    if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => {
      const target = navigator.serviceWorker.controller || reg.active;
      if (target) target.postMessage({ type: 'precache-shards' });
    }).catch(() => {});
  }, { timeout: 6000 }), 20000);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => syncHdrH()).catch(() => {});
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
