/* دليل الحرفي: الكود اللي كيتحمل عند الحاجة (الخريطة، فورم الإضافة، طلب الرقم).
   app.js كيحمّلو بـ ensureExtra() ملي يحتاجو. */

/* ---- maPhone ---- */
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

/* ---- openClaim ---- */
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
    + '<a class="btn primary claimwa off" id="claimWa" href="#" target="_blank" rel="noopener" aria-disabled="true">' + tr('صيفط فـ WhatsApp') + '</a>'
    + '<p class="claimnote">' + tr('خاص الرسالة تولي من التيليفون ديال المحل نفسه. هاكا كنعرفو بلي نتا صاحب المحل، و ما كنقبلوش رقم من شي حد آخر.') + '</p>'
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
    wa.href = 'https://wa.me/' + CLAIM_WA + '?text=' + encodeURIComponent('CLAIM|' + p.key + '|' + (p.name || '') + '|' + ph);
    return ph;
  };
  input.addEventListener('input', sync);
  wa.addEventListener('click', (e) => {
    if (!maPhone(input.value)) { e.preventDefault(); err.hidden = false; input.focus(); return; }
    toast('إلا صيفطتي الرسالة، غادي نتحققو و نزيدو الرقم');
  });
  wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
  wrap.querySelector('.claimx').addEventListener('click', () => wrap.remove());
  sync();
  setTimeout(() => { try { input.focus(); } catch (e) {} }, 60);
}

/* ---- ensureLeaflet ---- */
function ensureLeaflet() {
  if (window.L && window.L.markerClusterGroup) return Promise.resolve();
  if (!leafletPromise) {
    // CSS ديال الخريطة كتجي مع السكريبت، ماشي فالهيد: 5 كيلو ماشي ضروريين قبل أول كارت
    const css = Promise.all([
      loadCssOnce('vendor/leaflet/leaflet.css'),
      loadCssOnce('vendor/leaflet/MarkerCluster.css'),
      loadCssOnce('vendor/leaflet/MarkerCluster.Default.css'),
    ]);
    leafletPromise = Promise.all([
      loadScriptOnce('vendor/leaflet/leaflet.js').then(() => loadScriptOnce('vendor/leaflet/markercluster.js')),
      css,
    ]).then(() => {}).catch((e) => { leafletPromise = null; throw e; });
  }
  return leafletPromise;
}

/* ---- initMap ---- */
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
  state.map.on('dragstart zoomstart', () => { state.userInteracted = true; });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.esri.com">Esri</a>, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(state.map);
  state.layer = L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 46, spiderfyOnMaxZoom: true, disableClusteringAtZoom: 16 }).addTo(state.map);
  setTimeout(() => { if (state.map) state.map.invalidateSize(); }, 60);
}

/* ---- makePlaceMarker ---- */
function makePlaceMarker(p) {
  const m = L.marker([p.lat, p.lng], {
    icon: L.divIcon({ className: 'dot', html: '<i></i>', iconSize: [14, 14], iconAnchor: [7, 7], popupAnchor: [0, -8] }),
    title: p.name,
    keyboard: false,
  });
  m.bindPopup(`<b>${escapeHtml(titleOf(p).t)}</b>
    <div class="pp"><a href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">${window.I18N ? I18N.T('الطريق ←') : 'الطريق ←'}</a></div>`,
    { autoPan: true, autoPanPadding: [14, 14], closeButton: false });
  return m;
}

/* ---- drawMap ---- */
function drawMap(list) {
  if (!state.map) return;
  state.layer.clearLayers();
  state.markers = [];
  const shown = list.slice(0, 400);
  const bounds = [];
  shown.forEach((p) => {
    const m = makePlaceMarker(p);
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

/* ---- focusPlace ---- */
function focusPlace(p) {
  if (!state.map || !p) return;
  state.map.setView([p.lat, p.lng], 16);
  let hit = state.markers.find((x) => x.p.i === p.i);
  if (!hit && state.layer) {
    // الماركر ما كانش مرسوم (اللائحة تبدلت و احنا كنحمّلو)، كنصاوبوه دابا باش النافذة تبان
    const m = makePlaceMarker(p).addTo(state.layer);
    hit = { m, p };
    state.markers.push(hit);
  }
  if (hit) hit.m.openPopup();
  const card = $(`.rcard[data-i="${p.i}"]`);
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ---- clearMap ---- */
function clearMap() {
  if (state.map) {
    try { if (state.layer) state.layer.clearLayers(); state.map.off(); state.map.remove(); } catch (e) {}
    state.map = null; state.layer = null; state.markers = [];
  }
}

/* ---- renderAdd ---- */
function renderAdd() {
  state.view = { kind: 'add' };
  document.title = 'زيد محلك — دليل الحرفي';
  $('#title').textContent = 'زيد محلك';
  $('#sub').textContent = 'عمّر المعلومات و حدد البلاصة على الخريطة';
  $('#mark').hidden = true;
  $('#back').hidden = false;
  $('#locate').hidden = true;
  clearMap();

  const catOpts = state.data.cats.map((c, i) => `<option value="${i}">${c.ar}</option>`).join('');
  const cityOpts = state.data.cities.map((c, i) => `<option value="${i}">${c[0]}</option>`).join('');

  $('#main').className = '';
  $('#main').innerHTML = `
    <section class="sec">
      <h2>المعلومات ديال المحل</h2>
      <div class="form">
        <label>سمية المحل <i>*</i><input id="fName" type="text" autocomplete="organization" maxlength="60" placeholder="مثال: قيسارية النور للأدوات"></label>
        <label>الفئة <i>*</i><select id="fCat">${catOpts}</select></label>
        <label>المدينة<select id="fCity">${cityOpts}</select></label>
        <label>العنوان / الزنقة<input id="fStreet" type="text" maxlength="100" placeholder="الحي، الزنقة، رقم"></label>
        <label>التيليفون<input id="fPhone" type="tel" inputmode="tel" maxlength="20" placeholder="06XXXXXXXX"></label>
        <label>ملاحظة (اختياري)<input id="fNote" type="text" maxlength="100" placeholder="أوقات العمل، خدمات…"></label>
      </div>
    </section>
    <section class="sec">
      <h2>البلاصة <i>*</i></h2>
      <p class="note">حرّك الدبوس حتى يوقف على باب المحل بالضبط، ولا دوس على الخريطة.</p>
      <div class="mapwrap pick"><div id="pickMap"></div></div>
      <p class="pickinfo" id="pickInfo">—</p>
      <button class="btn" id="fUseLoc"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 00-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6.5a2.5 2.5 0 010 5z"/></svg> استعمل موقعي</button>
    </section>
    <section class="sec">
      <button class="btn primary big" id="fSend">صيفط المحل</button>
      <p class="note">كنتحققو من كل محل قبل ما نزيدوه فـ الدليل. المحل كيبان فـ التيليفون ديالك دابا، و عندنا كيوصلنا الطلب.</p>
    </section>
    <div id="fDone"></div>
  `;

  const start = state.origin ? { lat: state.origin.lat, lng: state.origin.lng } : { lat: CASABLANCA.lat, lng: CASABLANCA.lng };
  const pick = { lat: start.lat, lng: start.lng };
  ensureLeaflet().then(() => {
  if (!document.getElementById('pickMap')) return;
  const m = L.map('pickMap', { center: [pick.lat, pick.lng], zoom: 13, zoomAnimation: false, fadeAnimation: false });
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.esri.com">Esri</a>, HERE, Garmin, <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(m);
  const marker = L.marker([pick.lat, pick.lng], { draggable: true }).addTo(m);
  const info = () => { $('#pickInfo').textContent = pick.lat.toFixed(5) + ' , ' + pick.lng.toFixed(5); };
  info();
  marker.on('dragend', () => { const ll = marker.getLatLng(); pick.lat = ll.lat; pick.lng = ll.lng; info(); });
  m.on('click', (e) => { pick.lat = e.latlng.lat; pick.lng = e.latlng.lng; marker.setLatLng(e.latlng); info(); });
  setTimeout(() => { if (state.map === m) m.invalidateSize(); }, 80);

  $('#fUseLoc').addEventListener('click', () => {
    askLocation((o) => {
      if (!o) return;
      pick.lat = o.lat; pick.lng = o.lng;
      marker.setLatLng([o.lat, o.lng]); m.setView([o.lat, o.lng], 17); info();
      toast('تحط الدبوس على موقعك. حرّكو حتى يوقف على باب المحل.');
    });
  });
  }).catch(() => {});

  trDom();
  $('#fSend').addEventListener('click', () => {
    const name = $('#fName').value.trim();
    if (name.length < 2) { toast('كتب سمية المحل'); $('#fName').focus(); return; }
    if (name.length > 60) { toast('سمية المحل طويلة بزاف (60 حرف هو الحد)'); $('#fName').focus(); return; }
    const phone = $('#fPhone').value.trim();
    if (phone && !/^[0-9+()\s-]{8,20}$/.test(phone)) { toast('رقم التيليفون ماشي صحيح. مثال: 0661234567'); $('#fPhone').focus(); return; }
    const shop = {
      name: name,
      cat: +$('#fCat').value,
      city: state.data.cities[+$('#fCity').value][0],
      street: $('#fStreet').value.trim(),
      phone: phone,
      note: $('#fNote').value.trim(),
      lat: +pick.lat.toFixed(6),
      lng: +pick.lng.toFixed(6),
      at: Date.now(),
    };
    const all = myShops(); all.push(shop); setMyShops(all); mergeMyShops();
    const text = shopText(shop);
    const wa = SUBMIT_TO.whatsapp ? `https://wa.me/${SUBMIT_TO.whatsapp}?text=${encodeURIComponent(text)}` : '';
    const mail = SUBMIT_TO.email ? `mailto:${SUBMIT_TO.email}?subject=${encodeURIComponent('محل جديد: ' + shop.name)}&body=${encodeURIComponent(text)}` : '';
    $('#fDone').innerHTML = `
      <div class="card done">
        <b>تسجل المحل فـ التيليفون ديالك</b>
        <p>باش يوصلنا الطلب و نتحققو منو، صيفطو لينا:</p>
        <div class="acts">
          ${mail ? `<a class="btn primary" href="${mail}" id="fMail">صيفط بالإيميل</a>` : ''}
          ${wa ? `<a class="btn${mail ? '' : ' primary'}" href="${wa}" target="_blank" rel="noopener">صيفط فـ WhatsApp</a>` : ''}
          <button class="btn" id="fShare">شارك</button>
          <button class="btn" id="fCopy">نسخ المعلومات</button>
        </div>
        <p class="note">إلا ما صيفطتيش، المحل كيبقى غير فـ التيليفون ديالك.</p>
      </div>`;
    $('#fDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
    const fm = $('#fMail');
    if (fm) fm.addEventListener('click', () => markSent(all.length - 1));
    const sh = $('#fShare');
    if (sh) sh.addEventListener('click', () => {
      if (navigator.share) navigator.share({ text: text }).catch(() => {});
      else toast('المتصفح ما كيدعمش المشاركة. استعمل النسخ.');
    });
    $('#fCopy').addEventListener('click', () => {
      const done = () => toast('تنسخ. لصقو فـ WhatsApp ولا الإيميل.');
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => toast('ما قدرناش ننسخو'));
      else toast('ما قدرناش ننسخو');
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
