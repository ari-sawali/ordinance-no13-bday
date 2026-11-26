# make_faces.py — custom anime face decals for Jimmy & Emma (Ordinance No. 13)
# v2: lash sits ON the eye rim, brows tilt from the INNER end (side-aware),
# deadpan via squashed eye + chord lash, softer tears, bigger happy mouth.
# Drawn at 2048 supersample, saved 1024x1024 transparent PNG.
# Layout matches classic Roblox decal grid (128px: eye centres x 52.5/74.5,
# y ~39; mouth y ~92) scaled x16 -> centres (840, 608) & (1192, 608).
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import math, os

S = 2048
INK = (42, 26, 18, 255)
BROWC = (58, 36, 22, 255)
OUT = 'public/r6/cast'
EX = (840, 1192)
EY = 608

def base():
    return Image.new('RGBA', (S, S), (0, 0, 0, 0))

def eye(d, cx, cy, iris_col, *, w=320, h=400, look=(0, 0), squash=1.0, tear_shine=False):
    hh = int(h * squash)
    x0, y0, x1, y1 = cx - w // 2, cy - hh // 2, cx + w // 2, cy + hh // 2
    d.ellipse([x0, y0, x1, y1], fill=(255, 252, 248, 255))                    # white
    ir = int(118 * (0.55 + 0.45 * squash)) + 26
    ix, iy = cx + look[0], cy + int(20 * squash) + look[1]
    d.ellipse([ix - ir, iy - ir, ix + ir, iy + ir], fill=iris_col + (255,))   # iris
    d.ellipse([ix - ir, iy - ir - 26, ix + ir, iy + ir // 3], fill=(0, 0, 0, 30))  # soft top shade
    pr = 54
    d.ellipse([ix - pr, iy - pr, ix + pr, iy + pr], fill=(24, 12, 8, 255))   # pupil
    d.ellipse([ix - 64, iy - 70, ix - 8, iy - 14], fill=(255, 255, 255, 255)) # big catchlight
    d.ellipse([ix + 28, iy + 36, ix + 60, iy + 68], fill=(255, 255, 255, 235))
    if tear_shine:
        d.ellipse([ix - 84, iy + 70, ix + 84, iy + 116], fill=(185, 222, 255, 120))
    # upper lash ON the rim
    d.arc([x0 - 4, y0 - 10, x1 + 4, y1 - 30], 180, 360, fill=INK, width=46)
    # outer flick (outer side = away from nose)
    outer = x0 if cx < 1024 else x1
    sgn = -1 if cx < 1024 else 1
    d.line([outer, y0 + 58, outer + sgn * 44, y0 + 22], fill=INK, width=30)
    # lower lid hint
    d.arc([x0 + 36, y0 + 66, x1 - 36, y1 + 4], 25, 155, fill=(42, 26, 18, 110), width=11)

def deadpan_eye(d, cx, cy, iris_col):
    # squashed eye, then a straight-ish heavy lash chord across the top
    eye(d, cx, cy + 40, iris_col, squash=0.55)
    d.line([cx - 168, cy - 66, cx + 168, cy - 66], fill=INK, width=44)
    d.line([cx - 168, cy - 66, cx - 196, cy - 44], fill=INK, width=30)

def brow(d, cx, cy, w=300, inner_dy=0, lift=0):
    """inner_dy>0: inner end DOWN (angry). <0: inner end UP (sad/worried)."""
    x0, x1 = cx - w // 2, cx + w // 2
    pts = []
    for i in range(21):
        t = i / 20
        x = x0 + (x1 - x0) * t
        y = cy - math.sin(t * math.pi) * 30 + lift
        inner_t = t if cx > 1024 else (1 - t)   # inner end faces the nose
        y += inner_dy * inner_t
        pts.append((x, y))
    d.line(pts, fill=BROWC, width=36, joint='curve')

def blush(img, strength=110, y=946):
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx in (692, 1340):
        d.ellipse([cx - 132, y - 52, cx + 132, y + 52], fill=(255, 138, 148, strength))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(26)))

def nose(d):
    d.line([1018, 1096, 1005, 1130], fill=(42, 26, 18, 125), width=13)

def mouth(d, kind):
    cx, cy = 1016, 1408
    if kind == 'open_smile':
        d.pieslice([cx - 150, cy - 110, cx + 150, cy + 130], 0, 180, fill=(96, 34, 30, 255))
        d.ellipse([cx - 96, cy + 34, cx + 96, cy + 118], fill=(233, 118, 128, 255))
        d.arc([cx - 150, cy - 110, cx + 150, cy + 130], 0, 180, fill=INK, width=15)
    elif kind == 'small_smile':
        d.arc([cx - 88, cy - 72, cx + 88, cy + 70], 15, 165, fill=INK, width=27)
    elif kind == 'gentle_smile':
        d.arc([cx - 104, cy - 80, cx + 104, cy + 84], 10, 170, fill=INK, width=29)
    elif kind == 'frown':
        d.arc([cx - 80, cy + 8, cx + 80, cy + 134], 200, 340, fill=INK, width=25)
    elif kind == 'wavy':
        pts = [(cx - 88 + i * 15, cy + int(math.sin(i * 1.2) * 18)) for i in range(13)]
        d.line(pts, fill=INK, width=23, joint='curve')
    elif kind == 'flat':
        d.line([cx - 76, cy, cx + 76, cy], fill=INK, width=25)
    elif kind == 'slant':
        d.line([cx - 72, cy + 17, cx + 72, cy - 15], fill=INK, width=25)
    elif kind == 'o':
        d.ellipse([cx - 52, cy - 48, cx + 52, cy + 62], fill=(96, 34, 30, 255))
        d.ellipse([cx - 52, cy - 48, cx + 52, cy + 62], outline=INK, width=14)

def tears(img):
    layer = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for cx in EX:
        pts_l, pts_r = [], []
        for i in range(13):
            t = i / 12
            y = 852 + t * 250
            wob = math.sin(t * 5.0 + cx) * 9
            half = 30 * (1 - t) + 9
            pts_l.append((cx + wob - half, y)); pts_r.append((cx + wob + half, y))
        d.polygon(pts_l + pts_r[::-1], fill=(168, 214, 255, 96))
        d.ellipse([cx - 22, 1080, cx + 22, 1160], fill=(168, 214, 255, 130))
    img.alpha_composite(layer.filter(ImageFilter.GaussianBlur(5)))

def finish(img, name):
    img.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{name}.png')
    print('face', name)

JIMMY_IRIS = (124, 76, 34)
EMMA_IRIS = (36, 112, 94)

def jimmy(kind):
    img = base(); d = ImageDraw.Draw(img)
    if kind == 'happy':
        for cx in EX: eye(d, cx, EY, JIMMY_IRIS)
        brow(d, EX[0], 388); brow(d, EX[1], 388)
        nose(d); mouth(d, 'open_smile'); blush(img, 125)
    elif kind == 'hopeful':
        for cx in EX: eye(d, cx, EY, JIMMY_IRIS, look=(0, -20))
        brow(d, EX[0], 372); brow(d, EX[1], 372)
        nose(d); mouth(d, 'small_smile'); blush(img, 100)
    elif kind in ('sad', 'crying'):
        for cx in EX: eye(d, cx, EY + 12, JIMMY_IRIS, look=(0, 18), tear_shine=(kind == 'crying'))
        brow(d, EX[0], 398, inner_dy=-72); brow(d, EX[1], 398, inner_dy=-72)
        nose(d); mouth(d, 'frown' if kind == 'sad' else 'wavy'); blush(img, 60)
        if kind == 'crying': tears(img)
    elif kind == 'shocked':
        for cx in EX:
            d.ellipse([cx - 132, EY - 154, cx + 132, EY + 154], fill=(255, 252, 248, 255), outline=INK, width=20)
            d.ellipse([cx - 46, EY - 46, cx + 46, EY + 46], fill=JIMMY_IRIS + (255,))
            d.ellipse([cx - 21, EY - 21, cx + 21, EY + 21], fill=(24, 12, 8, 255))
            d.ellipse([cx - 32, EY - 36, cx - 6, EY - 10], fill=(255, 255, 255, 255))
        brow(d, EX[0], 336); brow(d, EX[1], 336)
        nose(d); mouth(d, 'o'); blush(img, 50)
    finish(img, f'face_anime_jimmy_{kind}')

def emma(kind):
    img = base(); d = ImageDraw.Draw(img)
    if kind == 'deadpan':
        for cx in EX: deadpan_eye(d, cx, EY, EMMA_IRIS)
        brow(d, EX[0], 428); brow(d, EX[1], 428)
        nose(d); mouth(d, 'flat'); blush(img, 55)
    elif kind == 'annoyed':
        for cx in EX: eye(d, cx, EY, EMMA_IRIS, look=(38, 8))
        brow(d, EX[0], 404, inner_dy=66); brow(d, EX[1], 392, inner_dy=10)
        nose(d); mouth(d, 'slant'); blush(img, 45)
    elif kind == 'soft':
        for cx in EX: eye(d, cx, EY, EMMA_IRIS)
        brow(d, EX[0], 394); brow(d, EX[1], 394)
        nose(d); mouth(d, 'small_smile'); blush(img, 95)
    elif kind == 'gentle':
        for cx in EX: eye(d, cx, EY, EMMA_IRIS, tear_shine=True)
        brow(d, EX[0], 400, inner_dy=-34); brow(d, EX[1], 400, inner_dy=-34)
        nose(d); mouth(d, 'gentle_smile'); blush(img, 145)
    finish(img, f'face_anime_emma_{kind}')

os.makedirs(OUT, exist_ok=True)
for k in ('happy', 'hopeful', 'sad', 'crying', 'shocked'):
    jimmy(k)
for k in ('deadpan', 'annoyed', 'soft', 'gentle'):
    emma(k)

names = [f'face_anime_jimmy_{k}' for k in ('happy', 'hopeful', 'sad', 'crying', 'shocked')] + \
        [f'face_anime_emma_{k}' for k in ('deadpan', 'annoyed', 'soft', 'gentle')]
sheet = Image.new('RGB', (5 * 220, 2 * 220), (234, 184, 146))
for i, n in enumerate(names):
    im = Image.open(f'{OUT}/{n}.png').resize((220, 220))
    sheet.paste(im, ((i % 5) * 220, (i // 5) * 220), im)
sheet.save('qa/faces-sheet.png')
print('sheet ok')
