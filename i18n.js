/* الترجمة: العربية (الأصل) و الفرنسية. الكود كيترجم النصوص اللي كتبان للمستخدم، و معطيات المحلات كتبقى كيفما هي. */
(function () {
  const KEY = 'dalil_lang';
  const CITY_FR = {
    'الدار البيضاء': 'Casablanca', 'الرباط': 'Rabat', 'فاس': 'Fès', 'مراكش': 'Marrakech', 'طنجة': 'Tanger',
    'مكناس': 'Meknès', 'القنيطرة': 'Kénitra', 'أكادير': 'Agadir', 'وجدة': 'Oujda', 'آسفي': 'Safi',
    'تطوان': 'Tétouan', 'العيون': 'Laâyoune', 'الجديدة': 'El Jadida', 'الناظور': 'Nador', 'سطات': 'Settat',
    'الصويرة': 'Essaouira', 'بني ملال': 'Béni Mellal',
  };
  const FR = {
    // الواجهة
    'دليل الحرفي': 'Dalil Alhirfi',
    'دليل الحرفي — فين كاين؟': 'Dalil Alhirfi — Où est-ce ?',
    'المحلات والبنوك والخدمات فالمغرب': 'Commerces et services au Maroc',
    'شنو كتقلب عليه؟': 'Que cherchez-vous ?',
    'قلب على محل ولا بنك…': 'Commerce, banque…',
    'قلب': 'Rechercher',
    'قريب مني': 'Près de moi',
    'المدينة': 'Ville',
    'زيد محلك': 'Ajouter mon commerce',
    'صاحب المحل؟ زيدو للدليل': 'Vous êtes commerçant ? Ajoutez-le à l\'annuaire',
    'تصفح بالفئة': 'Parcourir par catégorie',
    'كل المغرب': 'Tout le Maroc',
    'طلباتي': 'Mes demandes',
    'متصيفط': 'envoyé',
    'ما تصيفطش': 'non envoyé',
    'صيفط': 'Envoyer',
    'نسخ': 'Copier',
    'حيد': 'Supprimer',
    'تنسخ': 'Copié',
    'الطريق': 'Itinéraire',
    'الطريق ←': 'Itinéraire →',
    'الخريطة': 'Carte',
    'اتصال': 'Appeler',
    'زيد رقمك': 'Ajoutez votre numéro',
    'زيد رقم المحل': 'Ajoutez le numéro du commerce',
    'سد': 'Fermer',
    'رقم التيليفون ديال المحل': 'Numéro de téléphone du commerce',
    'الرقم ماشي صحيح. كتب رقم مغربي: 06… ولا 05… ولا +212…': 'Numéro invalide. Saisissez un numéro marocain : 06…, 05… ou +212…',
    'صيفط فـ WhatsApp': 'Envoyer sur WhatsApp',
    'خاص الرسالة تولي من التيليفون ديال المحل نفسه. هاكا كنعرفو بلي نتا صاحب المحل، و ما كنقبلوش رقم من شي حد آخر.': "Le message doit partir du téléphone du commerce lui-même : c'est ainsi que nous savons que vous en êtes le propriétaire. Nous n'acceptons pas un numéro envoyé par quelqu'un d'autre.",
    'إلا كان الرقم مسجل عندنا من قبل، كنحافظو بالجوج و كنراجعو قبل ما نبدلو.': 'Si un numéro est déjà enregistré pour ce commerce, nous gardons les deux et vérifions avant de changer.',
    'رقم من صاحب المحل': 'Numéro fourni par le commerçant',
    'صاحب المحل اقترح رقما آخر — قيد المراجعة': 'Le commerçant propose un autre numéro — en vérification',
    'إلا صيفطتي الرسالة، غادي نتحققو و نزيدو الرقم': 'Une fois le message envoyé, nous vérifions puis ajoutons le numéro',
    'نتا هنا': 'Vous êtes ici',
    'الفروع': 'Agences',
    'قريب منك': 'Près de vous',
    'كل النتائج المطابقة': 'Tous les résultats',
    'كل المحلات فالخريطة': 'Tous les commerces sur la carte',
    'محلك — ماشي متأكد بعد': 'Votre commerce — pas encore vérifié',
    'موقع حسب العنوان': 'Position selon l\'adresse',
    'تقريبي حسب العنوان': 'Approximatif selon l\'adresse',
    'ما لقيناش شي نتيجة': 'Aucun résultat',
    'جرب سمية أخرى، ولا اختار مدينة، ولا قلب بسمية المحل بالعربية ولا بالفرنسية.': 'Essayez un autre nom, choisissez une ville, ou cherchez en arabe comme en français.',
    'موقعك': 'votre position',
    'كنقلبو على موقعك…': 'Recherche de votre position…',
    'المتصفح ما كيدعمش تحديد الموقع': 'Ce navigateur ne gère pas la géolocalisation',
    'كنحمّلو المعطيات…': 'Chargement des données…',
    'أول مرة كتاخد شوية، من بعد كتخدم بلا إنترنت.': 'La première fois prend un peu de temps ; ensuite l\'app fonctionne hors ligne.',
    'كنحمّلو الدليل فالكواليس… البحث كيخدم من بعد شوية': 'Annuaire en cours de chargement… la recherche arrive dans un instant',
    'كنحمّلو الدليل…': 'Chargement de l\'annuaire…',
    'كنحمّلو النتائج…': 'Chargement des résultats…',
    'علّمنا الطلب كمتصل. إلا ما صيفطتيهش، دوس تراجع.': 'Demande marquée comme envoyée. Si vous ne l\'avez pas envoyée, appuyez sur Annuler.',
    'محل جديد فـ دليل الحرفي': 'Nouveau commerce dans Dalil Alhirfi',
    'السمية:': 'Nom :',
    'الفئة:': 'Catégorie :',
    'المدينة:': 'Ville :',
    'العنوان:': 'Adresse :',
    'الإحداثيات:': 'Coordonnées :',
    'التيليفون:': 'Téléphone :',
    'ملاحظة:': 'Remarque :',
    'محل جديد': 'Nouveau commerce',
    'تراجع': 'Annuler',
    'تحيد المحل من اللائحة.': 'Commerce retiré de la liste.',
    'ما قدرناش نحمّلو الدليل.': 'Impossible de charger l\'annuaire.',
    'هاد القسم ما تحمّلش بعد': 'Cette rubrique n\'est pas encore chargée',
    'أول مرة كتحتاج الإنترنت باش يتحمّل هاد القسم. عاود المحاولة ملي تكون متصل.': 'Elle a besoin d\'une connexion la première fois. Réessayez une fois connecté.',
    'عاود المحاولة': 'Réessayer',
    'ما قدرناش نحمّلو المعطيات': 'Impossible de charger les données',
    'عاود فتح التطبيق، ولا تأكد من الإنترنت.': 'Rouvrez l\'app ou vérifiez votre connexion.',
    'ما قدرناش نحمّلو الدليل. عاود فتح التطبيق من بعد': 'Annuaire indisponible. Rouvrez l\'app plus tard.',
    'ما قدرناش نجيبو موقعك. المسافة محسوبة من الدار البيضاء، و اختار مدينتك من القائمة فوق.': 'Position indisponible. Distances calculées depuis Casablanca ; choisissez votre ville dans la liste ci-dessus.',
    'المسافة محسوبة من الدار البيضاء. اختار مدينتك من القائمة فوق باش تكون المسافة من عندك.': 'Distances calculées depuis Casablanca. Choisissez votre ville pour avoir les distances depuis chez vous.',
    // إضافة محل
    'زيد محلك — دليل الحرفي': 'Ajouter mon commerce — Dalil Alhirfi',
    'عمّر المعلومات و حدد البلاصة على الخريطة': 'Remplissez les informations et placez le point sur la carte',
    'المعلومات ديال المحل': 'Informations du commerce',
    'سمية المحل': 'Nom du commerce',
    'مثال: قيسارية النور للأدوات': 'Ex. : Quincaillerie Ennour',
    'الفئة': 'Catégorie',
    'العنوان / الزنقة': 'Adresse / rue',
    'الحي، الزنقة، رقم': 'Quartier, rue, numéro',
    'التيليفون': 'Téléphone',
    'ملاحظة (اختياري)': 'Remarque (facultatif)',
    'أوقات العمل، خدمات…': 'Horaires, services…',
    'البلاصة': 'Emplacement',
    'حرّك الدبوس حتى يوقف على باب المحل بالضبط، ولا دوس على الخريطة.': 'Faites glisser le repère sur la porte du commerce, ou touchez la carte.',
    'استعمل موقعي': 'Utiliser ma position',
    'صيفط المحل': 'Envoyer le commerce',
    'كنتحققو من كل محل قبل ما نزيدوه فـ الدليل. المحل كيبان فـ التيليفون ديالك دابا، و عندنا كيوصلنا الطلب.': 'Nous vérifions chaque commerce avant de l\'ajouter. Il apparaît dès maintenant sur votre téléphone et nous recevons votre demande.',
    'تسجل المحل فـ التيليفون ديالك': 'Commerce enregistré sur votre téléphone',
    'باش يوصلنا الطلب و نتحققو منو، صيفطو لينا:': 'Pour que nous recevions la demande et la vérifiions, envoyez-la :',
    'صيفط بالإيميل': 'Envoyer par e-mail',
    'صيفط فـ WhatsApp': 'Envoyer sur WhatsApp',
    'شارك': 'Partager',
    'نسخ المعلومات': 'Copier les informations',
    'إلا ما صيفطتيش، المحل كيبقى غير فـ التيليفون ديالك.': 'Sans envoi, le commerce reste uniquement sur votre téléphone.',
    'المتصفح ما كيدعمش المشاركة. استعمل النسخ.': 'Ce navigateur ne partage pas. Utilisez « Copier ».',
    'تنسخ. لصقو فـ WhatsApp ولا الإيميل.': 'Copié. Collez-le dans WhatsApp ou un e-mail.',
    'ما قدرناش ننسخو': 'Copie impossible',
    'كتب سمية المحل': 'Indiquez le nom du commerce',
    'سمية المحل طويلة بزاف (60 حرف هو الحد)': 'Nom trop long (60 caractères maximum)',
    'رقم التيليفون ماشي صحيح. مثال: 0661234567': 'Numéro de téléphone invalide. Ex. : 0661234567',
    'تحط الدبوس على موقعك. حرّكو حتى يوقف على باب المحل.': 'Repère placé sur votre position. Déplacez-le jusqu\'à la porte du commerce.',
    // الفئات
    'السوبرماركت والحوانت': 'Supermarchés et épiceries',
    'مواد البناء': 'Matériaux de construction',
    'الأدوات والحديد': 'Outillage et quincaillerie',
    'الخشب والنجارة': 'Bois et menuiserie',
    'الصباغة': 'Peinture',
    'الكهرباء': 'Électricité',
    'السباكة والصحية': 'Plomberie et sanitaire',
    'البلاط والرخام': 'Carrelage et marbre',
    'الألمنيوم والزجاج': 'Aluminium et verre',
    'الحدادة واللحام': 'Ferronnerie et soudure',
    'الأقفال والمفاتيح': 'Serrurerie et clés',
    'النقل والسيارات': 'Transport et automobile',
    'البنوك': 'Banques',
    'البريد': 'Poste',
    'الاتصالات': 'Télécoms',
    'المحروقات': 'Carburants',
    'الصحة': 'Santé',
    'خدمات ومهن': 'Services et métiers',
    'ترجعات النسخة': 'Sauvegarde restaurée',
    'كنتحققو من الرقم قبل ما نزيدوه: كنهزو التيليفون و كنعيطو على صاحب المحل.': 'Nous vérifions le numéro avant de l\'ajouter : nous appelons le commerce pour confirmer.',
    'حدد البلاصة على الخريطة: الدبوس مازال فالدار البيضاء. دوس على الخريطة ولا حرّكو على باب المحل.': 'Placez le repère sur la carte : il est encore à Casablanca. Touchez la carte ou déplacez le repère sur la porte du commerce.',
    'نسخة احتياطية': 'Sauvegarde',
    'رجّع نسخة': 'Restaurer',
    'بدّل': 'Modifier',
    'مسودة': 'Brouillon',
    'متصيفط': 'Envoyé',
    'صيفط': 'Envoyer',
    'حيد': 'Supprimer',
    'رجّع': 'Restaurer',
    'سد': 'Fermer',
    'تراجع': 'Annuler',
    'لصق هنا النسخة اللي نسختي من «نسخة احتياطية».': 'Collez ici la sauvegarde copiée avec « Sauvegarde ».',
    'النسخة ماشي صحيحة. خاصها تكون JSON فيه المحلات.': 'Sauvegarde invalide. Il faut un JSON contenant les commerces.',
    'خد نسخة احتياطية ديال المحلات ديالك — زر «نسخة احتياطية» فوق. المحلات كاينين غير فالتيليفون ديالك.': 'Pensez à sauvegarder vos commerces — bouton « Sauvegarde » ci-dessus. Ils existent uniquement sur votre téléphone.',
    'تنسخ. حافظ عليه عندك.': 'Copié. Gardez-le de côté.',
    'المطاعم': 'Restaurants',
    'الفنادق': 'Hôtels',
    'المدارس': 'Écoles',
    'مطعم': 'restaurant',
    'فندق': 'hôtel',
    'مدرسة': 'école',
    'الإدارات': 'Administrations',
    // مجموعات الماركات
    'السوبرماركت': 'Supermarchés',
    'مواد البناء والأدوات': 'Matériaux et outillage',
    'البريد والاتصالات': 'Poste et télécoms',
    // الفوتر
    'المعطيات من': 'Données de',
    '، ومن': ', de',
    'سياسة الخصوصية': 'Confidentialité',
  };
  Object.keys(CITY_FR).forEach((k) => { FR[k] = CITY_FR[k]; });

  const PATTERNS = [
    [/^([\d,]+) فرع$/, '$1 agences'],
    [/^([\d,]+) نتيجة$/, '$1 résultats'],
    [/^عرض (\d+) نتائج أخرى \((\d+) باقية\)$/, 'Afficher $1 autres résultats ($2 restants)'],
    [/^البحث: (.+)$/, 'Recherche : $1'],
    [/^قرب (.+)$/, 'près de $1'],
    [/^كنقلبو حداك ف (.+)$/, 'Recherche autour de $1'],
    [/^([\d.,]+) م$/, (m, n) => n.replace('.', ',') + ' m'],
    [/^([\d.,]+) كم$/, (m, n) => n.replace('.', ',') + ' km'],
    [/^([\d.,]+) م من الدار البيضاء$/, (m, n) => 'à ' + n.replace('.', ',') + ' m de Casablanca'],
    [/^([\d.,]+) كم من الدار البيضاء$/, (m, n) => 'à ' + n.replace('.', ',') + ' km de Casablanca'],
    [/^، ومن دلائل المحلات العمومية (© مساهمو OpenStreetMap، رخصة ODbL · Overture Maps Foundation، رخصة CDLA-Permissive-2.0 · Foursquare، رخصة Apache-2.0)، فيها ([\d,]+) محل وفرع وخدمة فالمغرب\. كل نقطة فالتطبيق هي موقع المحل نفسه: الفروع اللي عندنا فيها غير العنوان ما كنحطوهاش فـ الخريطة\.$/,
      ', et d\'annuaires publics (© OpenStreetMap contributors, ODbL · Overture Maps Foundation, CDLA-Permissive-2.0 · Foursquare, Apache-2.0) : $1 commerces, agences et services au Maroc. Chaque point est la position réelle du commerce ; les agences dont nous n\'avons que l\'adresse ne sont pas placées sur la carte.'],
  ];

  let LANG = 'ar';
  try { LANG = localStorage.getItem(KEY) === 'fr' ? 'fr' : 'ar'; } catch (e) {}

  function T(s) {
    if (LANG !== 'fr' || !s) return s;
    const key = String(s).trim();
    if (FR[key] != null) return FR[key];
    for (let i = 0; i < PATTERNS.length; i++) {
      if (PATTERNS[i][0].test(key)) return key.replace(PATTERNS[i][0], PATTERNS[i][1]);
    }
    return s;
  }

  function hasArabic(s) { return /[\u0600-\u06FF]/.test(s); }

  function translateDom(root) {
    if (!root) return;
    if (LANG !== 'fr') return;
    const skip = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1 };
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(n) {
        if (n.nodeType === 1) {
          if (skip[n.tagName]) return NodeFilter.FILTER_REJECT;
          if (n.tagName === 'INPUT' || n.tagName === 'TEXTAREA' || n.tagName === 'SELECT') {
            if (n.placeholder) n.placeholder = T(n.placeholder);
            if (n.getAttribute('aria-label')) n.setAttribute('aria-label', T(n.getAttribute('aria-label')));
            if (n.title) n.title = T(n.title);
          }
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const raw = n.nodeValue;
      if (!raw || !hasArabic(raw)) continue;
      const trimmed = raw.trim();
      const fr = T(trimmed);
      if (fr !== trimmed) {
        const lead = raw.slice(0, raw.indexOf(trimmed));
        const trail = raw.slice(raw.indexOf(trimmed) + trimmed.length);
        n.nodeValue = lead + fr + trail;
      }
    }
  }

  function setLang(l) {
    LANG = l === 'fr' ? 'fr' : 'ar';
    try { localStorage.setItem(KEY, LANG); } catch (e) {}
    document.documentElement.lang = LANG;
    document.documentElement.dir = LANG === 'fr' ? 'ltr' : 'rtl';
    const b = document.getElementById('lang');
    if (b) {
      b.textContent = LANG === 'fr' ? 'ع' : 'FR';
      b.setAttribute('aria-label', LANG === 'fr' ? 'التبديل إلى العربية' : 'Passer au français');
      b.setAttribute('title', LANG === 'fr' ? 'التبديل إلى العربية' : 'Passer au français');
    }
  }

  function cityName(n) { return LANG === 'fr' ? (CITY_FR[n] || (window.LOC_FR && window.LOC_FR[n]) || n) : n; }

  function footNote(n) {
    // الفرنسية كتكتب 24 396، و العربية كتكتب 24,396
    const num = LANG === 'fr'
      ? Number(n).toLocaleString('fr').replace(/\u202f|\u00a0/g, ' ')
      : Number(n).toLocaleString('en');
    if (LANG === 'fr') {
      return 'Données d\'<a href="https://www.openstreetmap.org" target="_blank" rel="noopener">OpenStreetMap</a>, ' +
        'd\'<a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a> (dont des données Foursquare) et d\'annuaires publics : ' +
        num + ' commerces, agences et services au Maroc. Chaque point est la position réelle du commerce ; les agences dont nous n\'avons que l\'adresse ne sont pas placées sur la carte. ' +
        '<a href="privacy.html">Confidentialité</a>';
    }
    return 'المعطيات من <a href="https://www.openstreetmap.org" target="_blank" rel="noopener">OpenStreetMap</a>، ' +
      'ومن <a href="https://overturemaps.org" target="_blank" rel="noopener">Overture Maps</a> (وفيها معطيات Foursquare)، ومن دلائل المحلات العمومية، فيها ' +
      num + ' محل وفرع وخدمة فالمغرب. كل نقطة فالتطبيق هي موقع المحل نفسه: الفروع اللي عندنا فيها غير العنوان ما كنحطوهاش فـ الخريطة. ' +
      '<a href="privacy.html">سياسة الخصوصية</a>';
  }

  window.I18N = { T, setLang, translateDom, footNote, cityName, get lang() { return LANG; } };
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === 'fr' ? 'ltr' : 'rtl';
})();
