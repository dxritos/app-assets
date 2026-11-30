# Converte as artes de art/ nas imagens dos cards da Home (python3 tools/gen_home_art.py)
from PIL import Image, ImageDraw
import os
ROOT = os.path.join(os.path.dirname(__file__), '..')
ART, IMG = os.path.join(ROOT, 'art'), os.path.join(ROOT, 'images')
W, H, R = 752, 872, 52  # card 376x436 em 2x, raio 26

def rounded_mask(w, h, r):
    m = Image.new('L', (w, h), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), r, fill=255)
    return m

def card(src, dst, zoom=1.0, shift=0.0):
    im = Image.open(os.path.join(ART, src)).convert('RGB')
    w, h = im.size
    inset = int(w * 0.035)  # remove a moldura arredondada da arte original
    im = im.crop((inset, inset, w - inset, h - inset))
    cw, ch = im.size
    # zoom > 1 aproxima; shift > 0 sobe o conteúdo (corta mais em cima)
    if zoom > 1.0:
        nh = int(ch / zoom); nw = int(cw / zoom)
        y0 = int((ch - nh) / 2 + (ch - nh) / 2 * shift); x0 = (cw - nw) // 2
        im = im.crop((x0, y0, x0 + nw, y0 + nh)); cw, ch = im.size
    tw = int(ch * W / H)
    if tw <= cw:
        x = (cw - tw) // 2; im = im.crop((x, 0, x + tw, ch))
    else:
        th = int(cw * H / W); y = (ch - th) // 2; im = im.crop((0, y, cw, y + th))
    im = im.resize((W, H), Image.LANCZOS).convert('RGBA')
    # escurece a base para o texto
    grad = Image.new('RGBA', (W, H), (9, 10, 15, 40))  # leve escurecimento geral
    d = ImageDraw.Draw(grad)
    start, full = int(H * 0.42), int(H * 0.74)
    for y in range(start, H):
        t = min(1.0, (y - start) / (full - start))
        a = int(40 + (250 - 40) * (t ** 1.2))
        d.line([(0, y), (W, y)], fill=(12, 13, 19, a))
    im = Image.alpha_composite(im, grad)
    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out.paste(im, (0, 0), rounded_mask(W, H, R))
    out.save(os.path.join(IMG, dst), optimize=True)

def icon(src, dst, box=(0.255, 0.255, 0.755, 0.755)):
    im = Image.open(os.path.join(ART, src)).convert('RGB')
    w, h = im.size
    im = im.crop((int(w * box[0]), int(h * box[1]), int(w * box[2]), int(h * box[3]))).resize((240, 240), Image.LANCZOS)
    out = Image.new('RGBA', (240, 240), (0, 0, 0, 0))
    out.paste(im, (0, 0), rounded_mask(240, 240, 58))
    out.save(os.path.join(IMG, dst), optimize=True)

card('card_live.webp', 'hcard_live.png', 1.35, 0.55)
card('card_vod.webp', 'hcard_vod.png', 1.35, 0.55)
card('card_series.webp', 'hcard_series.png', 1.35, 0.55)
icon('icon_live.webp', 'hico_live.png')
for ext in ('png', 'jpg', 'jpeg', 'webp'):
    if os.path.exists(os.path.join(ART, 'card_settings.' + ext)):
        card('card_settings.' + ext, 'hcard_settings.png', 1.35, 0.55)
        open(os.path.join(IMG, 'hcard_settings.art'), 'w').write('1')
        break
print('ok')
