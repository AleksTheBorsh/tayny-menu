"""Гравюра (чёрная тушь на белом) → тёмно-синие «чернила» на прозрачном фоне, обрезка по рисунку."""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
NAVY = (0x1b, 0x2a, 0x52)

def ink(src, dst, maxw, maxh=None):
    im = Image.open(src).convert('L')
    a = np.asarray(im).astype(np.float32)
    wp = min(np.percentile(a, 92), 250) - 6          # белая точка — по фону
    bp = max(np.percentile(a, 2), 10) + 10          # чёрная — по самым тёмным штрихам
    al = np.clip((wp - a) / (wp - bp), 0, 1) ** 0.9
    h, w = al.shape
    yy, xx = np.mgrid[0:h, 0:w]                      # мягкое затухание к краям кадра
    ex = np.minimum(xx, w - 1 - xx) / (0.05 * w); ey = np.minimum(yy, h - 1 - yy) / (0.06 * h)
    al *= np.clip(np.minimum(ex, ey), 0, 1)
    al[al < 0.07] = 0                                # убираем пыль/зерно фона — легче файл
    A = Image.fromarray((al * 255).astype(np.uint8))
    out = Image.new('RGBA', (w, h), NAVY + (0,)); out.putalpha(A)
    # рамка рисунка — по заметным штрихам (размытая альфа > 25 %), а не по пыли фона
    bbox = A.filter(ImageFilter.GaussianBlur(3)).point(lambda v: 255 if v > 64 else 0).getbbox()
    if bbox:
        pad = 10; bbox = (max(0, bbox[0]-pad), max(0, bbox[1]-pad), min(w, bbox[2]+pad), min(h, bbox[3]+pad))
        out = out.crop(bbox)
    sc = min(1.0, maxw / out.width, (maxh or 10**9) / out.height)
    if sc < 1: out = out.resize((round(out.width*sc), round(out.height*sc)), Image.LANCZOS)
    save_pal(out, dst)
    return out.size, os.path.getsize(dst)

LEVELS = 16
def save_pal(rgba, dst):
    """Цвет один (navy), меняется только прозрачность → палитровый PNG на 32 уровня альфы:
    в 4-5 раз легче RGBA, pdfkit умеет индексную прозрачность (SMask)."""
    a = np.asarray(rgba.getchannel('A')).astype(np.float32)
    idx = np.rint(a / 255 * (LEVELS - 1)).astype(np.uint8)
    P = Image.fromarray(idx, 'P')
    P.putpalette(list(NAVY) * LEVELS + [0, 0, 0] * (256 - LEVELS))
    P.save(dst, optimize=True, transparency=bytes(round(i * 255 / (LEVELS - 1)) for i in range(LEVELS)))

def preview(png, jpg, bg=(0xfb, 0xf8, 0xf1)):
    o = Image.open(png).convert("RGBA"); b = Image.new('RGB', o.size, bg); b.paste(o, (0, 0), o)
    b.thumbnail((1100, 700)); b.save(jpg, quality=88)

if __name__ == '__main__':
    print(ink(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else None))
