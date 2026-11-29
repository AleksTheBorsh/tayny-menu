"""raw/<тема>_<w|s|t>.png (или up/ — увеличенная) → ../pdfimg/<тема>_<f>.png (navy-чернила, палитра) + ../pdfimg/index.json {имя: [w, h]}."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ink import ink
from themes import THEMES
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'pdfimg')
os.makedirs(OUT, exist_ok=True)
# потолок в пикселях, одинаковый для всех форматов: в PDF картинка не шире ~466pt и не выше ~700pt →
# 1000×1460 px дают ≥150 точек/дюйм на любом размере (печать в папку), а файл не раздувается
LIM = {'w': (1000, 1460), 's': (1000, 1460), 't': (1000, 1460)}
idx, tot = {}, 0
for k in THEMES:
    for f, (mw, mh) in LIM.items():
        n = f'{k}_{f}'
        src = os.path.join(HERE, 'up', n + '.png')               # увеличенная ×2 (Real-ESRGAN), если есть
        if not os.path.exists(src): src = os.path.join(HERE, 'raw', n + '.png')
        size, b = ink(src, os.path.join(OUT, n + '.png'), mw, mh)
        idx[n] = list(size); tot += b
json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
print(len(idx), 'картинок,', round(tot / 1e6, 1), 'МБ, в среднем', round(tot / len(idx) / 1e3), 'КБ')
