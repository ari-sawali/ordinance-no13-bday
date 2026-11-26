# make_faces2.py — BOLD classic-Roblox-style face decals (reference 2CNBQtK2tes:
# animated production, faces swap BIG per beat — huge grin, shocked, smug...).
# Same decal layout as make_faces.py (S=2048 supersample -> 1024 PNG;
# eye centres (840,1192) y 608; mouth cy 1408) so seating is unchanged.
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, os

S = 2048
INK = (16, 12, 10, 255)
OUT = 'public/r6/cast'
EX = (756, 1276)
EY = 608
MX, MY = 1016, 1408

def base():
    return Image.new('RGBA', (S, S), (0, 0, 0, 0))

def oval_eye(d, cx, cy=EY, w=345, h=445, look=(0, 0)):
    d.ellipse([cx - w // 2 + look[0], cy - h // 2 + look[1],
               cx + w // 2 + look[0], cy + h // 2 + look[1]], fill=INK)
    # tiny catchlight dot (classic faces are flat, keep it minimal)
    d.ellipse([cx - 56 + look[0], cy - 118 + look[1], cx + 8 + look[0], cy - 54 + look[1]],
              fill=(255, 255, 255, 255))

def happy_eye(d, cx, cy=EY):
    # closed ^ ^ eye: thick inverted-U arc
    d.arc([cx - 218, cy - 140, cx + 218, cy + 205], 180, 360, fill=INK, width=94)

def lid_eye(d, cx, cy=EY):
    # deadpan half-mast: flat-top oval + heavy lid line
    d.ellipse([cx - 150, cy - 88, cx + 150, cy + 220], fill=INK)
    d.rectangle([cx - 176, cy - 170, cx + 176, cy - 86], fill=INK)

def shocked_eye(d, cx, cy=EY):
    d.ellipse([cx - 192, cy - 216, cx + 192, cy + 216], fill=(255, 252, 248, 255), outline=INK, width=36)
    d.ellipse([cx - 58, cy - 44, cx + 58, cy + 72], fill=INK)
    d.ellipse([cx - 78, cy - 92, cx - 30, cy - 44], fill=(255, 255, 255, 255))

def brow(d, cx, cy, w=520, inner_dy=0, thick=62):
    x0, x1 = cx - w // 2, cx + w // 2
    pts = []
    for i in range(21):
        t = i / 20
        x = x0 + (x1 - x0) * t
        y = cy - math.sin(t * math.pi) * 26
        inner_t = t if cx > 1024 else (1 - t)
        y += inner_dy * inner_t
        pts.append((x, y))
    d.line(pts, fill=INK, joint='curve', width=thick)

def grin(d, w=1240, h=680, teeth=True):
    # HUGE toothy grin: black D mouth, white teeth grid masked INSIDE it
    x0, y0, x1, y1 = MX - w // 2, MY - h // 2, MX + w // 2, MY + h // 2
    d.pieslice([x0, y0, x1, y1], 0, 180, fill=INK)
    if not teeth:
        return None
    mask = Image.new('L', (S, S), 0)
    md = ImageDraw.Draw(mask)
    md.pieslice([x0 + 14, y0 + 8, x1 - 14, y1 - 6], 0, 180, fill=255)
    band = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    bd = ImageDraw.Draw(band)
    th = int(h * 0.30)
    bd.rectangle([x0 + 40, MY - 14, x1 - 40, MY + th], fill=(255, 255, 255, 255))
    for k in range(1, 6):
        tx = x0 + 40 + (x1 - x0 - 80) * k // 6
        bd.line([tx, MY - 14, tx, MY + th], fill=(168, 158, 148, 255), width=11)
    bd.line([x0 + 40, MY + th, x1 - 40, MY + th], fill=(168, 158, 148, 255), width=11)
    out = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    out.paste(band, (0, 0), ImageChops.multiply(band.split()[3], mask))
    return out

def open_smile(d, w=900, h=540):
    x0, y0, x1, y1 = MX - w // 2, MY - h // 2, MX + w // 2, MY + h // 2
    d.pieslice([x0, y0, x1, y1], 0, 180, fill=(88, 26, 22, 255))
    d.ellipse([MX - w // 4, MY + h // 6, MX + w // 4, MY + h // 2 - 8], fill=(233, 118, 128, 255))
    d.arc([x0, y0, x1, y1], 0, 180, fill=INK, width=20)

def smile_arc(d, w=730, thick=60):
    d.arc([MX - w // 2, MY - 190, MX + w // 2, MY + 180], 15, 165, fill=INK, width=thick)

def frown(d, w=560):
    d.arc([MX - w // 2, MY + 40, MX + w // 2, MY + 420], 200, 340, fill=INK, width=54)

def wavy(d, w=480):
    pts = [(MX - w // 2 + i * (w // 12), MY + int(math.sin(i * 1.25) * 26)) for i in range(13)]
    d.line(pts, fill=INK, width=52, joint='curve')

def flat(d, w=400):
    d.line([MX - w // 2, MY + 10, MX + w // 2, MY + 10], fill=INK, width=54)

def o_mouth(d, r=155):
    d.ellipse([MX - r, MY - r + 10, MX + r, MY + r + 30], fill=(88, 26, 22, 255), outline=INK, width=20)
    d.ellipse([MX - r + 20, MY + 30, MX + r - 20, MY + r + 22], fill=(233, 118, 128, 255))

def blush(img, strength=120, y=980):
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx in (590, 1442):
        d.ellipse([cx - 180, y - 72, cx + 180, y + 72], fill=(255, 120, 130, strength))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(28)))

def tears(img, squeeze=False):
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx in EX:
        pts_l, pts_r = [], []
        for i in range(13):
            t = i / 12
            y = 830 + t * 300
            wob = math.sin(t * 5.0 + cx) * 10
            half = 36 * (1 - t) + 10
            pts_l.append((cx + wob - half, y)); pts_r.append((cx + wob + half, y))
        d.polygon(pts_l + pts_r[::-1], fill=(140, 200, 255, 150))
        d.ellipse([cx - 26, 1090, cx + 26, 1180], fill=(140, 200, 255, 170))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(4)))

def mustache(d, cy=1262):
    # big classic moustache: two fat lobes under the nose
    for sgn in (-1, 1):
        cx = MX + sgn * 175
        d.ellipse([cx - 265, cy - 105, cx + 265, cy + 120], fill=INK)
    d.ellipse([MX - 130, cy - 130, MX + 130, cy + 40], fill=INK)

def finish(img, extra, name):
    if extra is not None:
        img.alpha_composite(extra)
    img.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{name}.png')
    print('face', name)

def make(kind):
    img = base(); d = ImageDraw.Draw(img); extra = None
    if kind == 'grin':
        for cx in EX: oval_eye(d, cx)
        brow(d, EX[0], 360); brow(d, EX[1], 360)
        extra = grin(d); blush(img, 90)
    elif kind == 'happy':
        for cx in EX: happy_eye(d, cx)
        brow(d, EX[0], 350); brow(d, EX[1], 350)
        open_smile(d); blush(img, 140)
    elif kind == 'hopeful':
        for cx in EX: oval_eye(d, cx, look=(0, -26))
        brow(d, EX[0], 348); brow(d, EX[1], 348)
        smile_arc(d, 780, 62); blush(img, 100)
    elif kind == 'smile':
        for cx in EX: oval_eye(d, cx)
        brow(d, EX[0], 366); brow(d, EX[1], 366)
        smile_arc(d, 730, 60); blush(img, 80)
    elif kind == 'deadpan':
        for cx in EX: lid_eye(d, cx)
        brow(d, EX[0], 330, thick=36); brow(d, EX[1], 330, thick=36)
        flat(d)
    elif kind == 'soft':
        for cx in EX: oval_eye(d, cx, h=368)
        brow(d, EX[0], 372); brow(d, EX[1], 372)
        smile_arc(d, 560, 54); blush(img, 110)
    elif kind == 'gentle':
        for cx in EX: oval_eye(d, cx, h=380)
        brow(d, EX[0], 380, inner_dy=-40)
        brow(d, EX[1], 380, inner_dy=-40)
        smile_arc(d, 620, 56); blush(img, 160)
    elif kind == 'annoyed':
        for cx in EX: oval_eye(d, cx, look=(52, 6))
        brow(d, EX[0], 392, inner_dy=84); brow(d, EX[1], 380, inner_dy=16)
        d.line([MX - 140, MY + 36, MX + 140, MY - 32], fill=INK, width=52)
    elif kind == 'sad':
        for cx in EX: oval_eye(d, cx, h=250, look=(0, 22))
        brow(d, EX[0], 386, inner_dy=-88); brow(d, EX[1], 386, inner_dy=-88)
        frown(d); blush(img, 50)
    elif kind == 'worried':
        for cx in EX: oval_eye(d, cx, h=392, look=(0, -8))
        brow(d, EX[0], 372, inner_dy=-96); brow(d, EX[1], 372, inner_dy=-96)
        wavy(d)
    elif kind == 'crying':
        for cx in EX: oval_eye(d, cx, h=362, look=(0, 16))
        brow(d, EX[0], 380, inner_dy=-92); brow(d, EX[1], 380, inner_dy=-92)
        wavy(d, 420); tears(img); blush(img, 40)
    elif kind == 'shocked':
        for cx in EX: shocked_eye(d, cx)
        brow(d, EX[0], 322); brow(d, EX[1], 322)
        o_mouth(d); blush(img, 40)
    elif kind == 'mustache':
        for cx in EX: oval_eye(d, cx)
        brow(d, EX[0], 366); brow(d, EX[1], 366)
        mustache(d)
        d.arc([MX - 200, MY - 80, MX + 200, MY + 200], 25, 155, fill=INK, width=48)
    elif kind == 'mustache_sad':
        for cx in EX: oval_eye(d, cx, h=374, look=(0, 20))
        brow(d, EX[0], 384, inner_dy=-80); brow(d, EX[1], 384, inner_dy=-80)
        mustache(d)
        d.arc([MX - 185, MY + 90, MX + 185, MY + 360], 205, 335, fill=INK, width=46)
    finish(img, extra, f'face_bold_{kind}')

os.makedirs(OUT, exist_ok=True)
KINDS = ['grin', 'happy', 'hopeful', 'smile', 'deadpan', 'soft', 'gentle',
         'annoyed', 'sad', 'worried', 'crying', 'shocked', 'mustache', 'mustache_sad']
for k in KINDS:
    make(k)

sheet = Image.new('RGB', (5 * 220, 3 * 220), (234, 184, 146))
for i, k in enumerate(KINDS):
    im = Image.open(f'{OUT}/face_bold_{k}.png').resize((220, 220))
    sheet.paste(im, ((i % 5) * 220, (i // 5) * 220), im)
sheet.save('qa/faces-bold-sheet.png')
print('sheet ok')
