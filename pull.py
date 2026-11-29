#!/usr/bin/env python3
"""Выгрузка меню «Тайны Камчатки» из R_Keeper → menu.json (ПРАВИЛЬНАЯ логика).

Берём СТРОГО активные блюда, у которых есть классификация «Меню для сайта».
  РАЗДЕЛ (оглавление)  = членство в детях классификатора 4608 «Меню для сайта»
                         (4609 Основное, 4614 Завтрак, 4612 Детское, 4610 Винная карта…)
  ПОДКАТЕГОРИЯ         = ПАПКА меню (товарная группа). Цепочка папок строится по
                         MenuItems.Parent → CATEGLIST.Parent (сверху лежит корень «Все»,
                         затем корень-раздел, затем сами подкатегории).
  🚩 Имя папки: «Наименование для доставки» (расш. свойство 1195455, ObjectRefNo=13),
                если заполнено; иначе обычное название группы.
Имя блюда = Фирменное название (иначе кассовое); тянем Состав/Выход/БЖУ/Цену/Аллергены.
Привязки блюдо→классификатор — из справочника DISHGROUPS (Parent=группа, Child=блюдо).
Креды/адрес — ~/.secrets/rkeeper-tayny.
"""
import base64, json, os, ssl, urllib.request
import xml.etree.ElementTree as ET
from collections import OrderedDict, defaultdict
from datetime import datetime, timezone, timedelta
from tkconfig import CFG

CTX = ssl.create_default_context(); CTX.check_hostname = False; CTX.verify_mode = ssl.CERT_NONE
AUTH = base64.b64encode(f"{CFG['user']}:{CFG['pass']}".encode()).decode()


def rk(ref):
    body = (f'<?xml version="1.0" encoding="UTF-8"?><RK7Query>'
            f'<RK7CMD CMD="GetRefData" RefName="{ref}"/></RK7Query>').encode()
    req = urllib.request.Request(CFG['endpoint'], data=body, headers={
        'Content-Type': 'text/xml; charset=utf-8', 'Authorization': 'Basic ' + AUTH})
    return ET.fromstring(urllib.request.urlopen(req, timeout=120, context=CTX).read()).findall('.//Item')


MI = {i.get('Ident'): i for i in rk('MenuItems')}
alg = {i.get('Ident'): i.get('Name') for i in rk('ALLERGENS')}
dat = rk('GENERATEDPROPDATAS')
da = rk('DISHALLERGENS')
pr = rk('PRICES')
dg = rk('DISHGROUPS')
CAT = {c.get('Ident'): c for c in rk('CATEGLIST')}      # товарные группы (папки меню)

# разделы «Меню для сайта» (оглавление) — в порядке показа
SECTIONS = OrderedDict([('4609', 'Основное меню'), ('4614', 'Меню завтраков'),
                        ('4612', 'Детское меню'), ('4610', 'Винная карта'),
                        ('4613', 'Банкетное меню'), ('4611', 'Прочее')])
TYPE = {'1195452': 'brand', '1195451': 'sostav', '1207278': 'vyhod',
        '1350522': 'brand_en', '1350521': 'sostav_en',      # английские: «Фирменное название ENG», «Состав ENG»
        '10032': 'kcal', '10033': 'bel', '10034': 'jir', '10035': 'ugl'}
props = {}
for d in dat:
    if d.get('ObjectRefNo') == '10' and d.get('RKTypeIdent') in TYPE:
        props.setdefault(d.get('ObjectIdent'), {})[TYPE[d.get('RKTypeIdent')]] = (d.get('PropertyVal') or '').strip()

# 🚩 «Наименование для доставки» у ТОВАРНЫХ ГРУПП (ObjectRefNo=13, тип 1195455)
GDELIV = {d.get('ObjectIdent'): (d.get('PropertyVal') or '').strip()
          for d in dat
          if d.get('ObjectRefNo') == '13' and d.get('RKTypeIdent') == '1195455'
          and (d.get('PropertyVal') or '').strip()}

# английское имя группы — «Наименование для доставки ENG» (тип 1000024, тоже ObjectRefNo=13)
GDELIV_EN = {d.get('ObjectIdent'): (d.get('PropertyVal') or '').strip()
             for d in dat
             if d.get('ObjectRefNo') == '13' and d.get('RKTypeIdent') == '1000024'
             and (d.get('PropertyVal') or '').strip()}
SEG_EN = {}   # (раздел, русское имя папки) → английское; заполняет subcat_of

alrg = defaultdict(set)
for d in da:
    alrg[d.get('Child')].add(alg.get(d.get('Parent'), d.get('Parent')))
price = {}
for p in pr:
    # 🚩 Species='psDish' — это именно ЦЕНА. У тех же позиций есть строки psLoLimit
    # (нижний лимит, обычно 0) с тем же PriceType=3 — их брать нельзя, иначе цена «пропадает».
    if (p.get('PriceType') == '3' and p.get('Modifiers') in ('[]', None, '')
            and p.get('Species') == 'psDish'):
        price[p.get('ObjectID')] = int(p.get('Value') or 0)
d2g = defaultdict(set)
for x in dg:
    d2g[x.get('Child')].add(x.get('Parent'))


# 🚩 Уровень папок с таким «Наименованием для доставки» не показываем — соглашение ресторана
#    («Вино» → «*», чтобы было «Игристые вина», а не «Вино · Игристые вина»).
HIDE_LEVEL = {'*'}
# 🚩 Подпапки внутри этих папок сливаются в одну (ШЕФ 09.11: холодные закуски без деления на
#    рыбную/мясную гастрономию, морепродукты и т. д.). Ключ — раздел, значение — папки.
FLATTEN = {'Основное меню': ['Холодные закуски']}


def tidy(section_title, cats):
    """Причёсывает папки раздела. cats: OrderedDict{название: [блюда]} → такой же OrderedDict.
    1) Если ВСЕ папки раздела лежат в одной общей папке-обёртке («Завтрак A la Carte · …»,
       «Винная карта · …») — обёртка ничего не сообщает, убираем её из названий.
    2) Папки из FLATTEN поглощают свои подпапки (блюда идут подряд, по подпапкам)."""
    titles = list(cats)
    firsts = {t.split(' · ')[0] for t in titles}
    if len(titles) > 1 and len(firsts) == 1:
        wrap = firsts.pop() + ' · '
        new = OrderedDict()
        for t, items in cats.items():
            new.setdefault(t[len(wrap):] if t.startswith(wrap) else t, []).extend(items)
        cats = new
    for f in FLATTEN.get(section_title, []):
        new = OrderedDict()
        for t, items in cats.items():
            new.setdefault(f if (t == f or t.startswith(f + ' · ')) else t, []).extend(items)
        cats = new
    return cats


def _num(v):
    try:
        return float(str(v).replace(',', '.'))
    except (TypeError, ValueError):
        return 0.0


def gname(gid):
    """Имя группы: «Наименование для доставки», иначе обычное название."""
    return GDELIV.get(gid) or (CAT[gid].get('Name') if gid in CAT else '') or ''


def gchain(gid):
    """Цепочка групп от корня к листу (идентификаторы)."""
    out, seen = [], set()
    while gid and gid in CAT and gid not in seen:
        seen.add(gid); out.append(gid); gid = CAT[gid].get('Parent')
    return list(reversed(out))


def subcat_of(mi, sec=None):
    """Подкатегория = папки ниже корня-раздела, через « · », с доставочными именами."""
    ch = gchain(mi.get('Parent'))
    if ch and CAT[ch[0]].get('Name') == 'Все':      # глобальный корень торговых групп
        ch = ch[1:]
    if ch:
        levels = ch[1:] or ch[:1]                   # без корня-раздела; если ниже нечего — сам корень
        for g in levels:                            # запоминаем английские имена папок (для PDF)
            if GDELIV_EN.get(g) and gname(g):
                SEG_EN[(sec, gname(g))] = GDELIV_EN[g]
        return ' · '.join(x for x in (gname(g) for g in levels) if x and x.strip() not in HIDE_LEVEL) or 'Прочее'
    # запасной путь: старый разбор «Пути по группам», если группа не нашлась в CATEGLIST
    parts = [x for x in (mi.get('CategPath') or '').split('\\') if x]
    return ' · '.join(parts[1:]) if len(parts) > 1 else (parts[0] if parts else 'Прочее')


# section_id -> OrderedDict{catname: [items]}
buckets = {s: OrderedDict() for s in SECTIONS}
n = 0
for ident, mi in MI.items():
    if mi.get('Status') != 'rsActive':
        continue
    groups = d2g.get(ident, set())
    secs = [s for s in SECTIONS if s in groups]
    if not secs:
        continue                                   # нет классификации «Меню для сайта» → пропуск
    p = props.get(ident, {})
    bju = {k: p[k] for k in ('kcal', 'bel', 'jir', 'ugl') if _num(p.get(k)) > 0}   # «0» в кассе = не заполнено
    item = OrderedDict(
        id=ident,
        name=p.get('brand') or mi.get('Name'),
        name_en=p.get('brand_en') or '',
        pos_name=mi.get('Name'),
        desc=p.get('sostav') or '',
        desc_en=p.get('sostav_en') or '',
        weight=p.get('vyhod') or '',   # только «Выход готового блюда»; пусто — ничего не придумываем
        price=round(price.get(ident, 0) / 100) if price.get(ident) else None,
        allergens=sorted(a for a in alrg.get(ident, []) if a),
        bju=bju,
    )
    for s in secs:
        buckets[s].setdefault(subcat_of(mi, s), []).append(item)
    n += 1

out = OrderedDict(restaurant='Тайны Камчатки', total=n, groups=[])
kam = datetime.now(timezone(timedelta(hours=12)))
out['generated'] = kam.strftime('%d.%m.%Y %H:%M')
for s, title in SECTIONS.items():
    cats = buckets[s]
    if not cats:
        continue
    cats = tidy(title, OrderedDict((t, sorted(v, key=lambda x: x['name'].lower())) for t, v in cats.items()))
    g = OrderedDict(title=title, count=sum(len(v) for v in cats.values()), categories=[])
    for cname, items in cats.items():
        # английское имя папки — по её последнему уровню («Десерты · Мороженое…» → имя «Мороженого…»)
        g['categories'].append(OrderedDict(title=cname, title_en=SEG_EN.get((s, cname.split(' · ')[-1]), ''),
                                           items=items))
    out['groups'].append(g)

HERE = os.path.dirname(os.path.abspath(__file__))
json.dump(out, open(os.path.join(HERE, 'menu.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'menu.json: {n} блюд-в-разделах; разделы: ' +
      ', '.join(f"{g['title']}={g['count']}" for g in out['groups']))
