# Gera as imagens da marca NexoTV a partir de art/ (python3 tools/gen_brand.py)
from PIL import Image, ImageDraw, ImageFilter
import os
ROOT = os.path.join(os.path.dirname(__file__), '..')
ART, IMG = os.path.join(ROOT, 'art'), os.path.join(ROOT, 'images')
SITE = os.path.join(ROOT, 'site', 'public', 'assets')

src = Image.open(os.path.join(ART, 'logo_light.webp')).convert('RGBA')
bbox = src.getchannel('A').getbbox()          # (151, 44, 1962, 654)
TEXT_X = 660                                   # a partir daqui é o texto "NexoTV"

# "Nexo" escuro -> branco (o ícone e o "X"/"TV" coloridos ficam como estão)
px = src.load()
w, h = src.size
for y in range(h):
    for x in range(TEXT_X, w):
        r, g, b, a = px[x, y]
        if a and max(r, g, b) < 110:
            px[x, y] = (255, 255, 255, a)
logo = src.crop(bbox)
mark = src.crop((bbox[0], bbox[1], 640, bbox[3]))
mark = mark.crop(mark.getchannel('A').getbbox())
RATIO = logo.width / logo.height
print('logo ratio', round(RATIO, 3))

def fit_h(im, hgt):
    return im.resize((round(im.width * hgt / im.height), hgt), Image.LANCZOS)

fit_h(logo, 240).save(os.path.join(IMG, 'logo.png'), optimize=True)
fit_h(logo, 480).save(os.path.join(IMG, 'logo_big.png'), optimize=True)

# Fundo (splash / abertura): degradê roxo escuro igual ao da arte
def background(W, H):
    bg = Image.new('RGB', (W, H), (11, 12, 22))
    glow = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(glow)
    d.ellipse((-W * 0.25, -H * 0.55, W * 0.75, H * 0.85), fill=255)
    glow = glow.filter(ImageFilter.GaussianBlur(W * 0.12))
    purple = Image.new('RGB', (W, H), (42, 30, 102))
    return Image.composite(purple, bg, glow)

splash = background(1920, 1080)
splash.save(os.path.join(IMG, 'splash_fhd.jpg'), quality=92)

# Brilho atrás do logo na abertura
g = Image.new('RGBA', (900, 500), (0, 0, 0, 0))
gd = ImageDraw.Draw(g)
gd.ellipse((150, 120, 750, 380), fill=(110, 80, 255, 150))
g = g.filter(ImageFilter.GaussianBlur(70))
g.save(os.path.join(IMG, 'intro_glow.png'), optimize=True)

# Ícone da tela inicial da Roku (4:3): fundo + logo centralizado
for name, W, H in [('icon_fhd.png', 540, 405), ('icon_hd.png', 290, 218)]:
    base = background(W, H).convert('RGBA')
    lw = int(W * 0.84)
    l = logo.resize((lw, round(lw / RATIO)), Image.LANCZOS)
    base.alpha_composite(l, ((W - l.width) // 2, (H - l.height) // 2))
    base.convert('RGB').save(os.path.join(IMG, name), optimize=True)

# Site: logo, favicon e ícone de atalho
fit_h(logo, 72).save(os.path.join(SITE, 'logo.png'), optimize=True)
for name, size in [('favicon.png', 64), ('icon-192.png', 192)]:
    can = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    m = mark.copy()
    m.thumbnail((size, size), Image.LANCZOS)
    can.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
    can.save(os.path.join(SITE, name), optimize=True)
print('ok')

# App Android (mobile/assets): ícone, ícone adaptativo e abertura
MOB = os.path.join(ROOT, 'mobile', 'assets')
os.makedirs(MOB, exist_ok=True)
def com_marca(W, frac, fundo=True):
    base = background(W, W).convert('RGBA') if fundo else Image.new('RGBA', (W, W), (0, 0, 0, 0))
    m = mark.copy()
    m.thumbnail((int(W * frac), int(W * frac)), Image.LANCZOS)
    base.alpha_composite(m, ((W - m.width) // 2, (W - m.height) // 2))
    return base
com_marca(1024, 0.62).save(os.path.join(MOB, 'icon.png'), optimize=True)
com_marca(1024, 0.46, fundo=False).save(os.path.join(MOB, 'adaptive-foreground.png'), optimize=True)
lw = 900
fit_h(logo, round(lw / RATIO)).save(os.path.join(MOB, 'splash.png'), optimize=True)
fit_h(logo, 120).save(os.path.join(MOB, 'logo.png'), optimize=True)
print('mobile ok')
