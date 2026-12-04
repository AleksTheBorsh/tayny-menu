/* Общий генератор PDF меню «Тайны Камчатки».
   Один и тот же код у виджета на сайте (подгружает этот файл по клику с того же CDN, что widget.js)
   и у админки (подключает локально с serve.py) — правки PDF не дублируются.
   Нужен pdfmake 0.2 (window.pdfMake). Экспорт: window.TKPDF.
   Форматы:  mode:'full'  — название RU/EN, выход, цена + состав RU/EN, БЖУ, аллергены
             mode:'short' — название RU/EN, выход, цена (как бумажное меню в зале)

   🚩 Вёрстка — как бумажное меню ресторана (ШЕФ 29.11): папка = заголовок по центру RU + EN капсом,
   блюдо = жирное русское название, под ним английское, справа «1/260 – 2300 ₽», между блюдами
   точечная линия, у вегетарианских — листик на поле. Шрифт Montserrat (pdffont/), без него — Roboto.
   🚩 Папка начинается с новой страницы, если целиком не влезает в остаток текущей.
   🚩 Пустое место внизу страницы может закрываться картинкой-гравюрой по теме папки (pdfimg/, index.json —
   размеры) — переключатель IMAGES; с 30.11 ВЫКЛЮЧЕНО по просьбе ресторана.
   PDF собирается в ДВА прохода: 1) раскладка + замер, где кончается текст на каждой странице
   (невидимые метки после каждого блюда); 2) та же раскладка (разрывы зафиксированы) + картинки
   фоном в пустотах (если включены). Реквизиты прижимаются к низу последней страницы.
*/
(function (W) {
  var PAGE_W = 595.28, PAGE_H = 841.89;
  var ML = 57, MT = 50, MR = 42, MB = 46;            // слева 57pt = 2 см под сшиватель
  var CW = Math.floor(PAGE_W - ML - MR);             // ширина содержимого и всех линеек (496)
  var BOTTOM = PAGE_H - MB;                          // нижняя граница поля набора
  var GAP_CAT = 24;                                  // отступ перед следующей папкой на той же странице
  var MIN_IMG = 56;                                  // картинку ставим в пустоту не ниже этого (pt)
  // 🚩 гравюры в пустотах ВЫКЛЮЧЕНЫ по просьбе ресторана (30.11): «вариант без картинок».
  // Вернуть — true (или opts.images:true); вариант с картинками сохранён тегом pdf-s-kartinkami-2026-11-29.
  var IMAGES = false;
  // как раздел называется в PDF, если печатное название отличается от кассового
  var PRINT_TITLE = { 'Основное меню': 'Меню' };
  var SEC_EN = { 'Основное меню': 'Menu', 'Меню завтраков': 'Breakfast menu', 'Детское меню': 'Kids menu',
                 'Винная карта': 'Wine list', 'Банкетное меню': 'Banquet menu' };
  // английские названия папок — как в бумажном меню ресторана; чего нет в словаре — из R-Keeper
  // («Наименование для доставки ENG» группы → title_en в menu.json)
  var CAT_EN = {
    'Холодные закуски': 'Cold appetizers', 'Горячие закуски': 'Hot appetizers', 'Салаты': 'Salads',
    'Супы': 'Soups', 'Горячее из рыбы и морепродуктов': 'Fish and seafood dishes', 'Мясные блюда': 'Meat dishes',
    'Пельмени и вареники': 'Dumplings and vareniki', 'Гарниры': 'Side dishes', 'Десерты': 'Desserts',
    'Мороженое и сорбеты собственного приготовления': 'Homemade ice cream and sorbets',
    'Горячие напитки': 'Hot drinks', 'Добавки к чаю': 'Homemade jam', 'Напитки': 'Drinks', 'Лимонад': 'Lemonades',
    'Специальное предложение': 'Special offer',
    'Блины': 'Blini', 'Молочные продукты': 'Dairy', 'Каши': 'Porridge', 'Блюда из яиц': 'Egg dishes',
    'Сосиски и сардельки': 'Sausages', 'Добавки на Ваш выбор': 'Additives of your choice',
    'Добавки на Ваш выбор к кашам': 'Porridge additives of your choice', 'Детское меню': 'Kids menu',
    'Игристые вина': 'Sparkling wines', 'Шампанское': 'Champagne', 'Вина России': 'Russian wines',
    'Белые вина': 'White wines', 'Красные вина': 'Red wines', 'Розовые вина': 'Rosé wines',
    'Десертные вина': 'Dessert wines', 'Креплёные вина': 'Fortified wines', 'Малый формат': 'Small bottles',
    'Настойки': 'Liqueur infusions', 'Ликер': 'Liqueurs', 'Ликёр': 'Liqueurs', 'Вермут': 'Vermouth',
    'Водка': 'Vodka', 'Саке': 'Sake', 'Коньяк': 'Cognac', 'Бренди': 'Brandy', 'Ром': 'Rum', 'Виски': 'Whisky',
    'Текила': 'Tequila', 'Джин': 'Gin', 'Граппа': 'Grappa', 'Пиво': 'Beer', 'Коктейли': 'Cocktails'
  };
  // папки, которые в PDF стоят отдельной страницей (ШЕФ 09.11: «Специальное предложение» само по себе)
  var SOLO = ['специальное предложение'];
  function isSolo(t) { return SOLO.indexOf(String(t || '').trim().toLowerCase()) >= 0; }
  var C = { navy: '#1b2a52', navy2: '#4d5a7a', gold: '#9c7a46', soft: '#5d6b74', faint: '#8d97a6',
            dots: '#7f889f', cream: '#fbf8f1', pager: '#b9b2a6' };
  var LEAF = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><g fill="none" stroke="' + C.navy +
    '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20C4 11 10 4 20 4C20 13 14 20 4 20Z"/>' +
    '<path d="M4 20L16 8M8.5 15.5V11.5M8.5 15.5H12.5M12 12V8.5M12 12H15.5"/></g></svg>';

  // ——— темы картинок для пустот: папка → гравюра (pdfimg/<тема>_<w|s|t>.png) ———
  var THEME = [
    [/специальн|special/i, ''], [/добавк[а-я]*\s+к\s+ча|варень|м[её]д/i, 'jam'], [/холодн[а-я]*\s+закуск/i, 'cold'],
    [/горяч[а-я]*\s+закуск/i, 'hotapp'], [/салат/i, 'salad'], [/суп/i, 'soup'], [/рыб|морепрод/i, 'fish'],
    [/мяс|стейк/i, 'meat'], [/пельмен|варени/i, 'dumplings'], [/гарнир/i, 'sides'], [/морожен|сорбет/i, 'icecream'],
    [/десерт/i, 'dessert'], [/горяч[а-я]*\s+напит|чай|кофе/i, 'hotdrinks'], [/напит|лимонад|морс|сок/i, 'drinks'],
    [/детск/i, 'kids'], [/блин|каш|яиц|молоч|сосис|завтрак|добавк/i, 'breakfast']
  ];
  // в алкогольных разделах — свои правила (иначе «Десертные вина» получили бы торт)
  var THEME_BAR = [
    [/игрист|шампан/i, 'sparkling'], [/пиво/i, 'beer'], [/коктейл/i, 'cocktails'],
    [/водк|виски|коньяк|бренди|джин|ром|текил|граппа|лик[её]р|настойк/i, 'spirits']
  ];
  var KAM = ['kam1', 'kam2', 'kam3', 'kam4'];         // Камчатка — для «спецпредложения» и вместо повторов
  var KIN = {};                                      // если и Камчатка кончилась — соседние темы того же рода
  [['wine', 'sparkling', 'spirits', 'cocktails', 'beer'], ['cold', 'hotapp', 'salad', 'fish', 'meat', 'soup', 'sides', 'dumplings'],
   ['dessert', 'icecream', 'jam', 'hotdrinks', 'drinks'], ['breakfast', 'jam', 'hotdrinks', 'kids']].forEach(function (fam) {
    fam.forEach(function (t) { KIN[t] = (KIN[t] || []).concat(fam.filter(function (x) { return x !== t; })); });
  });
  function themeOf(cat, sec) {
    if (/детск/i.test(sec)) return 'kids';
    var bar = /винн|алкогол|барн/i.test(sec), rules = bar ? THEME_BAR : THEME;
    for (var i = 0; i < rules.length; i++) if (rules[i][0].test(cat)) return rules[i][1];
    return bar ? 'wine' : /завтрак/i.test(sec) ? 'breakfast' : '';
  }

  // в кассе «0» и пустота значат «не заполнено» — такие значения не печатаем
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : 0; }
  function bjuLine(b) {
    b = b || {}; var out = [];
    if (num(b.kcal) > 0) out.push(b.kcal + ' ккал');
    if (num(b.bel) > 0) out.push('Б ' + b.bel);
    if (num(b.jir) > 0) out.push('Ж ' + b.jir);
    if (num(b.ugl) > 0) out.push('У ' + b.ugl);
    return out.join(' · ');
  }
  var VEG = /вегетари/i;                                // в кассе это «аллерген» «Вегетаринское блюдо»
  function isVeg(it) { return (it.allergens || []).some(function (a) { return VEG.test(a); }); }
  function lastSeg(t) { var p = String(t || '').split(' · '); return p[p.length - 1]; }
  function catEn(c) {
    var ru = lastSeg(c.title), en = CAT_EN[ru] || CAT_EN[c.title] || c.title_en || '';
    return en.toLowerCase() === ru.toLowerCase() ? '' : en;
  }
  // невидимая метка: по её координатам после раскладки видно, где кончается текст на странице
  function mark(id, extra) {
    var m = { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 1, y2: 0, lineWidth: 0.1, lineColor: C.cream, strokeOpacity: 0 }], id: id };
    for (var k in extra || {}) m[k] = extra[k];
    return m;
  }
  function dots(top) {
    return { canvas: [{ type: 'line', x1: 0, y1: 0, x2: CW, y2: 0, lineWidth: 0.9, lineColor: C.dots,
                        lineCap: 'round', dash: { length: 0.01, space: 2.4 } }], margin: [0, top, 0, 0] };
  }

  // строки одного блюда; top — отступ над названием
  function dishRows(it, mode, F, top) {
    var price = it.price != null ? it.price + ' ₽' : '';
    var right = [];   // выход — мельче и светлее, цена — жирно; одна строка, никогда не переносится
    if (it.weight) right.push({ text: it.weight, fontSize: 9, bold: false, color: C.navy2 });
    if (price) {
      if (right.length) right.push({ text: '  –  ', fontSize: 9, bold: false, color: C.navy2 });
      right.push({ text: price, fontSize: 10.5, bold: true, color: C.navy });
    }
    var left = [];
    if (isVeg(it)) left.push({ svg: LEAF, width: 11, height: 11, relativePosition: { x: -17, y: 1 } });
    left.push({ text: it.name || '', fontSize: 10.5, bold: true, color: C.navy });
    if (it.name_en) left.push({ text: it.name_en, fontSize: 9.5, color: C.navy2, margin: [0, 1, 0, 0] });
    if (mode !== 'short') {
      if (it.desc) left.push({ text: it.desc, fontSize: 8.5, color: C.soft, margin: [0, 3, 0, 0] });
      if (it.desc_en) left.push({ text: it.desc_en, fontSize: 8, color: C.faint, margin: [0, 1.5, 0, 0] });
      var ln = bjuLine(it.bju), al = (it.allergens || []).filter(function (a) { return !VEG.test(a); });
      if (al.length) ln += (ln ? '      ' : '') + 'Аллергены: ' + al.join(', ');
      if (ln) left.push({ text: ln, fontSize: 7.5, color: C.faint, margin: [0, 2.5, 0, 0] });
    }
    return [{ margin: [0, top, 0, 0], columnGap: 16, columns: [
      { stack: left, width: '*' },
      // цена с выходом никогда не переносится — переносится длинное название
      { text: right.length ? right : '', width: 'auto', noWrap: true, alignment: 'right', margin: [0, 1, 0, 0] }
    ] }];
  }

  function catHead(ru, en, F) {
    var h = [{ text: ru.toUpperCase(), font: F.head, fontSize: 14.5, characterSpacing: 0.6, color: C.navy, alignment: 'center' }];
    if (en) h.push({ text: en.toUpperCase(), font: F.body, fontSize: 12, characterSpacing: 0.5, color: C.navy2, alignment: 'center', margin: [0, 1, 0, 0] });
    h[h.length - 1].margin = [0, en ? 1 : 0, 0, 10];
    return h;
  }
  function secHead(g, F, logo) {
    var ru = PRINT_TITLE[g.title] || g.title, en = SEC_EN[g.title] || '';
    var h = [];
    if (logo) h.push({ image: logo, width: 140, alignment: 'center', margin: [0, 0, 0, 12] });
    h.push({ text: ru.toUpperCase(), font: F.head, fontSize: 21, characterSpacing: 2.5, color: C.navy, alignment: 'center' });
    if (en) h.push({ text: en.toUpperCase(), font: F.body, fontSize: 10.5, characterSpacing: 3, color: C.navy2, alignment: 'center', margin: [0, 2, 0, 0] });
    h.push({ canvas: [{ type: 'line', x1: CW / 2 - 28, y1: 0, x2: CW / 2 + 28, y2: 0, lineWidth: 1.4, lineColor: C.gold }], margin: [0, 9, 0, 22] });
    return h;
  }

  // Содержимое: [метка начала папки s:k] [блюдо (неразрывный блок)] [метка e:k:j] …
  // cats[k] = {title, sec, n, first}; plan.breaks — какие папки начинаются с новой страницы (из 1-го прохода)
  function body(groups, mode, F, logo, plan, cats) {
    var c = [], k = 0;
    groups.forEach(function (g, gi) {
      var pending = secHead(g, F, gi === 0 ? logo : null);  // заголовок раздела — приклеится к первому блюду
      var first = true, breakNext = false;
      (g.categories || []).forEach(function (cat) {
        var items = cat.items || [];
        if (!items.length) return;
        var solo = isSolo(cat.title), id = 's:' + k;
        cats[k] = { title: lastSeg(cat.title), sec: g.title, n: items.length, first: first,
                    root: String(cat.title || '').split(' · ')[0] };
        // новая страница: раздел (кроме первого), «одиночная» папка и папка после неё — всегда;
        // остальные — если 1-й проход решил, что целиком не влезают в остаток страницы
        var br = (first && gi > 0) || breakNext || (solo && !first) || !!(plan && plan.breaks[id]);
        c.push(mark(id, br ? { pageBreak: 'before' } : null));
        var head = (cat.title && cat.title !== g.title) ? catHead(lastSeg(cat.title), catEn(cat), F) : [];
        items.forEach(function (it, j) {
          var rows = dishRows(it, mode, F, j === 0 ? 0 : 6);
          // 🚩 блюдо целиком — один неразрывный блок; заголовок папки (и раздела) склеен с ПЕРВЫМ блюдом
          if (j === 0) { rows = pending.concat(head, rows); pending = []; }
          if (j < items.length - 1) rows.push(dots(6));
          c.push({ stack: rows, unbreakable: true });
          c.push(mark('e:' + k + ':' + j, j === items.length - 1 ? { margin: [0, 0, 0, GAP_CAT] } : null));
        });
        breakNext = solo; first = false; k++;
      });
      if (pending.length) c = c.concat(pending);   // раздел без блюд — просто заголовок
    });
    return c;
  }

  function requisites(F, hasVeg) {   // реквизиты мелким шрифтом — одним неразрывным блоком
    var st = [];
    if (hasVeg) st.push({ columns: [{ text: '', width: '*' }, { svg: LEAF, width: 9, height: 9 },
      { text: '  — вегетарианское блюдо · vegetarian dish', width: 'auto', fontSize: 7.5, color: C.soft, margin: [0, 1, 0, 0] },
      { text: '', width: '*' }], margin: [0, 0, 0, 8] });
    st.push({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: CW, y2: 0, lineWidth: .8, lineColor: C.gold }], margin: [0, 0, 0, 8] },
      { text: 'Цены актуальны на ' + new Date().toLocaleDateString('ru-RU'), fontSize: 8, color: C.soft, alignment: 'center', margin: [0, 0, 0, 5] },
      { text: 'ООО «Камчатские тайны», ИНН 4100044714', fontSize: 7.5, color: C.faint, alignment: 'center' },
      { text: 'Ресторан «Тайны Камчатки» · Камчатский край, п. Паратунка, ул. Елизова, 6а', fontSize: 7.5, color: C.faint, alignment: 'center', margin: [0, 2, 0, 0] },
      { text: 'info@mysterykamchatka.com     ·     +7 914 999 88 99', fontSize: 7.5, color: C.faint, alignment: 'center', margin: [0, 2, 0, 0] });
    return { unbreakable: true, stack: st, margin: [0, 10, 0, 0] };
  }

  // docDefinition. plan == null → 1-й проход (правило разрывов + запись координат меток в st);
  // plan = {breaks, place, push} → 2-й проход (разрывы заданы явно, картинки фоном, реквизиты к низу)
  function build(groups, opts, plan, st) {
    opts = opts || {};
    var mode = opts.mode === 'short' ? 'short' : 'full';
    var F = opts.fonts ? { body: 'Mont', head: 'MontH' } : { body: 'Roboto', head: 'Roboto' };
    var cats = [];
    var content = body(groups || [], mode, F, opts.logo, plan, cats);
    var hasVeg = (groups || []).some(function (g) { return (g.categories || []).some(function (c) { return (c.items || []).some(isVeg); }); });
    content.push(mark('r:s'));
    if (plan && (plan.push > 0 || plan.pushBreak))
      content.push(mark('r:push', plan.pushBreak ? { pageBreak: 'before', margin: [0, plan.push, 0, 0] } : { margin: [0, plan.push, 0, 0] }));
    content.push(requisites(F, hasVeg), mark('r:e'));
    // 🚩 «семья» папок: папка и идущие следом её подпапки («Десерты» + «Десерты · Мороженое…»,
    // «Напитки» + «Напитки · Лимонад») не разрываются между страницами (ШЕФ 04.12): если вся семья
    // не влезает в остаток страницы — она целиком начинается с новой. end — индекс последней папки семьи.
    cats.forEach(function (ct, i) {
      var prev = cats[i - 1];
      if (prev && prev.sec === ct.sec && prev.root === ct.root) { ct.end = i; return; }   // член семьи — сам по себе
      var e = i;
      while (cats[e + 1] && cats[e + 1].sec === ct.sec && cats[e + 1].root === ct.root) e++;
      ct.end = e;
    });
    if (st) st.cats = cats;
    var dd = {
      pageSize: 'A4', pageMargins: [ML, MT, MR, MB],
      background: function (page) {
        var bg = [{ canvas: [{ type: 'rect', x: 0, y: 0, w: PAGE_W, h: PAGE_H, color: C.cream }] }];
        var im = plan && plan.place[page];
        if (im) bg.push({ image: im.name, width: im.w, height: im.h, absolutePosition: { x: im.x, y: im.y } });
        return bg;
      },
      content: content,
      footer: function (cur, tot) { return { text: cur + ' / ' + tot, font: F.body, fontSize: 8, color: C.pager, alignment: 'center', margin: [0, 8, 0, 0] }; },
      defaultStyle: { font: F.body, lineHeight: 1.05 }
    };
    if (!plan && st) {
      st.rec = {}; st.breaks = {}; st.famBreak = {};
      // 🚩 папка (вместе с подпапками) не влезает целиком в остаток страницы → с новой страницы.
      // pdfmake зовёт функцию по разу на узел, сверху вниз; после «true» перекладывает документ заново —
      // поэтому записанные координаты меток окончательные.
      dd.pageBreakBefore = function (node, following, nextPage) {
        var id = node.id;
        if (!id) return false;
        st.rec[id] = node.startPosition;
        if (id.charAt(0) !== 's') return false;
        var k = +id.slice(2), cat = cats[k];
        if (!cat || cat.first || node.startPosition.top <= MT + 2) return false;
        var top0 = node.startPosition.top;
        function endOf(e) { return 'e:' + e + ':' + (cats[e].n - 1); }
        function onThisPage(e) {
          for (var i = 0; i < following.length; i++) if (following[i].id === endOf(e)) return true;
          return false;
        }
        var famOn = cat.end > k && !(st.noFam && st.noFam[id]);
        if (onThisPage(famOn ? cat.end : k)) return false;     // папка (с подпапками) влезает — идёт следом
        // семья на свежей странице поместится целиком? (высота = кусок здесь + кусок на следующей)
        if (famOn) {
          var here = top0, there = null, pref = new RegExp('^e:(\\d+):');
          following.forEach(function (n) { var m = pref.exec(n.id || ''); if (m && +m[1] >= k && +m[1] <= cat.end) here = Math.max(here, n.startPosition.top); });
          (nextPage || []).forEach(function (n) { if (n.id === endOf(cat.end)) there = n.startPosition.top; });
          var fits = there != null && (here - top0) + (there - MT) <= BOTTOM - MT;
          // не поместится нигде → как обычная папка: переносим, только если сама папка не влезает
          if (!fits && onThisPage(k)) return false;
          if (onThisPage(k)) st.famBreak[id] = 1;             // перенос только ради семьи — его можно откатить
        }
        st.breaks[id] = 1;
        return true;
      };
    }
    return dd;
  }

  // 🚩 реквизиты одни на последней странице (лист ради юр. строчек) — откатываем последний перенос
  // «ради семьи» и раскладываем заново. Возвращает id папки, для которой выключить правило семьи, или null.
  function relaxFor(st) {
    var re = st.rec && st.rec['r:e'], last = 0;
    if (!re) return null;
    Object.keys(st.rec).forEach(function (id) { if (id.charAt(0) === 'e') last = Math.max(last, st.rec[id].pageNumber); });
    if (re.pageNumber <= last) return null;
    var ids = Object.keys(st.famBreak || {}).sort(function (a, b) { return a.slice(2) - b.slice(2); });
    return ids.length ? ids[ids.length - 1] : null;
  }

  // по координатам меток 1-го прохода: где пустота и какую картинку туда поставить
  function makePlan(st, idx) {
    var rec = st.rec, cats = st.cats || [], pages = {};
    Object.keys(rec).forEach(function (id) {
      if (id.charAt(0) !== 'e') return;
      var p = rec[id], pg = pages[p.pageNumber] || (pages[p.pageNumber] = { bottom: 0, k: 0 });
      if (p.top >= pg.bottom) { pg.bottom = p.top; pg.k = +id.split(':')[1]; }
    });
    var plan = { breaks: st.breaks || {}, place: {}, push: 0 }, used = {}, boxes = {};
    // реквизиты прижимаем к низу последней страницы, пустоту над ними — тоже под картинку
    var rs = rec['r:s'], re = rec['r:e'];
    if (rs && re) {
      // если реквизиты не влезли и уехали на новую страницу, распорку ставим уже там (иначе её «съест» низ
      // предыдущей страницы); отступ блока реквизитов (10) тогда тоже отрабатывает на новой странице
      plan.pushBreak = rs.pageNumber !== re.pageNumber;
      var rTop = plan.pushBreak ? MT : rs.top, rh = re.top - rTop;
      plan.push = Math.max(0, BOTTOM - 2 - re.top - (plan.pushBreak ? 10 : 0));
      var lp = pages[re.pageNumber];
      boxes[re.pageNumber] = { top: lp ? lp.bottom + 14 : MT + 4, bot: BOTTOM - 2 - rh - 4, k: lp ? lp.k : cats.length - 1 };
    }
    Object.keys(pages).forEach(function (n) {
      if (!boxes[n]) boxes[n] = { top: pages[n].bottom + 14, bot: BOTTOM, k: pages[n].k };
    });
    Object.keys(boxes).sort(function (a, b) { return a - b; }).forEach(function (n) {
      var b = boxes[n], h = b.bot - b.top;
      if (h < MIN_IMG) return;
      var cat = cats[b.k] || {}, th = themeOf(cat.title || '', cat.sec || '');
      var order = (th ? [th] : []).concat(KAM, KIN[th] || []), t = null;
      for (var i = 0; i < order.length; i++) if (!used[order[i]]) { t = order[i]; break; }
      t = t || th || KAM[0]; used[t] = 1;
      var best = null;
      ['w', 's', 't'].forEach(function (f) {
        var nm = t + '_' + f, sz = idx[nm];
        if (!sz) return;
        var a = sz[0] / sz[1], w = Math.min(CW * 0.94, h * a), hh = w / a;
        if (!best || w * hh > best.w * best.h) best = { name: nm, w: w, h: hh };
      });
      if (!best) return;
      best.x = ML + (CW - best.w) / 2; best.y = b.top + (h - best.h) / 2;
      plan.place[n] = best;
    });
    plan.images = Object.keys(plan.place).map(function (n) { return plan.place[n].name; })
      .filter(function (v, i, a) { return a.indexOf(v) === i; });
    return plan;
  }

  // старый синхронный вход: документ без картинок (1-й проход)
  function doc(groups, opts) { return build(groups, opts, null, {}); }

  function fileName(title, mode) {
    return 'menu-' + String(title || 'menu').replace(/[^0-9A-Za-zА-Яа-яЁё]+/g, '_') + (mode === 'short' ? '-кратко' : '') + '.pdf';
  }

  // ——— загрузка ресурсов в браузере ———
  function join(base, p) { return base ? String(base).replace(/\/$/, '') + '/' + p : p; }
  function dataUrl(url, cb) {
    fetch(url).then(function (r) { return r.ok ? r.blob() : Promise.reject(); }).then(function (b) {
      var fr = new FileReader();
      fr.onload = function () { cb(fr.result); };
      fr.onerror = function () { cb(''); };
      fr.readAsDataURL(b);
    }).catch(function () { cb(''); });
  }
  var logos = {};   // эмблема для шапки PDF: тянем один раз и отдаём dataURL
  function getLogo(url, cb) {
    if (logos[url] !== undefined) { cb(logos[url]); return; }
    dataUrl(url, function (d) { logos[url] = d; cb(d); });
  }
  var FONT_FILES = { 'tk-m400.ttf': 'pdffont/Montserrat-400.ttf', 'tk-m600.ttf': 'pdffont/Montserrat-600.ttf', 'tk-m700.ttf': 'pdffont/Montserrat-700.ttf' };
  var FONTS = {
    Roboto: { normal: 'Roboto-Regular.ttf', bold: 'Roboto-Medium.ttf', italics: 'Roboto-Italic.ttf', bolditalics: 'Roboto-MediumItalic.ttf' },
    Mont: { normal: 'tk-m400.ttf', bold: 'tk-m600.ttf', italics: 'tk-m400.ttf', bolditalics: 'tk-m600.ttf' },
    MontH: { normal: 'tk-m700.ttf', bold: 'tk-m700.ttf', italics: 'tk-m700.ttf', bolditalics: 'tk-m700.ttf' }
  };
  function loadFonts(base, cb) {
    var vfs = W.pdfMake.vfs = W.pdfMake.vfs || {}, names = Object.keys(FONT_FILES), left = names.length, ok = true;
    names.forEach(function (n) {
      if (vfs[n]) { if (--left === 0) cb(ok); return; }
      dataUrl(join(base, FONT_FILES[n]), function (d) {
        if (d) vfs[n] = d.slice(d.indexOf(',') + 1); else ok = false;
        if (--left === 0) cb(ok);
      });
    });
  }
  var imgIndex = {};
  function getIndex(base, cb) {
    var u = join(base, 'pdfimg/index.json');
    if (imgIndex[u]) { cb(imgIndex[u]); return; }
    fetch(u).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { imgIndex[u] = j; cb(j); }).catch(function () { cb({}); });
  }

  // двухпроходная сборка в браузере; cb(err) — по готовности (файл уже отдан на скачивание)
  function download(groups, opts, cb) {
    opts = opts || {}; cb = cb || function () {};
    var fname = opts.fname || fileName('menu', opts.mode), base = opts.base || '';
    function simple(e) {   // запасной путь: документ без картинок
      try { W.pdfMake.createPdf(doc(groups, opts), null, opts.fonts ? FONTS : undefined).download(fname); cb(e || null); }
      catch (e2) { cb(e2); }
    }
    loadFonts(base, function (fontsOk) {
      opts.fonts = fontsOk;
      var fonts = fontsOk ? FONTS : undefined, st = {};
      try {
        var useImg = opts.images != null ? !!opts.images : IMAGES;
        var pass1 = function (noFam, tries, done) {
          st = { noFam: noFam };
          try {
            W.pdfMake.createPdf(build(groups, opts, null, st), null, fonts).getBuffer(function () {
              var r = tries > 0 && relaxFor(st);
              if (r) { noFam[r] = 1; pass1(noFam, tries - 1, done); } else done();
            });
          } catch (e) { simple(e); }
        };
        pass1({}, 3, function () {
          // без картинок план всё равно нужен: те же разрывы и реквизиты, прижатые к низу последней страницы
          (useImg ? getIndex : function (b, cb2) { cb2({}); })(base, function (idx) {
            var plan;
            try { plan = makePlan(st, idx); } catch (e) { return simple(e); }
            var imgs = {}, left = plan.images.length;
            var fin = function () {
              Object.keys(plan.place).forEach(function (n) { if (!imgs[plan.place[n].name]) delete plan.place[n]; });
              try {
                var dd = build(groups, opts, plan); dd.images = imgs;
                W.pdfMake.createPdf(dd, null, fonts).download(fname);
                cb(null);
              } catch (e) { simple(e); }
            };
            if (!left) return fin();
            plan.images.forEach(function (nm) {
              dataUrl(join(base, 'pdfimg/' + nm + '.png'), function (d) { if (d) imgs[nm] = d; if (--left === 0) fin(); });
            });
          });
        });
      } catch (e) { simple(e); }
    });
  }

  W.TKPDF = { doc: doc, build: build, makePlan: makePlan, relaxFor: relaxFor, download: download, fileName: fileName, getLogo: getLogo,
              num: num, bjuLine: bjuLine, themeOf: themeOf, FONTS: FONTS };
})(typeof window !== 'undefined' ? window : globalThis);
