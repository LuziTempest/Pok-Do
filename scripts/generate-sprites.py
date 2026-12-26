"""Membuat semua sprite pixel art PokéDo (orisinal) ke static/sprites.

Jalankan:  pip install pillow  &&  python scripts/generate-sprites.py
Setiap PNG juga bisa diganti manual: pakai nama file dan ukuran yang sama.
"""
import math, os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(__file__), '..', 'static', 'sprites')
os.makedirs(OUT, exist_ok=True)
INK = (32, 34, 58, 255)
T = (0, 0, 0, 0)


def hx(s, a=255):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (a,)


def new(w, h):
    im = Image.new('RGBA', (w, h), T)
    d = ImageDraw.Draw(im)
    d.fontmode = '1'
    return im, d


def outline(im, color=INK):
    src = im.load()
    out = im.copy()
    o = out.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3]:
                    o[x, y] = color
                    break
    return out


def sheet(frames, name):
    w, h = frames[0].size
    s = Image.new('RGBA', (w * len(frames), h), T)
    for i, f in enumerate(frames):
        s.paste(f, (i * w, 0))
    s.save(os.path.join(OUT, name))


# ---------------------------------------------------------------- bola tugas
TEAL = [hx('0c5a6b'), hx('12879a'), hx('22b8c2'), hx('7ee8e0')]
GOLD = [hx('a85a12'), hx('f0a020'), hx('ffd65a')]
CREAM = hx('fffbe8')


def orb(angle=0, size=32, crack=0):
    """Bola toska dengan pita emas miring dan tanda centang."""
    im, d = new(size, size)
    px = im.load()
    c = (size - 1) / 2
    r = size / 2 - 2
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    k = r / 14
    seg = [((-6.2, 0.2), (-1.8, 4.6)), ((-1.8, 4.6), (6.4, -4.8))]
    for y in range(size):
        for x in range(size):
            dx, dy = x - c, y - c
            if dx * dx + dy * dy > r * r:
                continue
            # koordinat pola yang ikut berputar
            u = (dx * ca + dy * sa) / k
            v = (-dx * sa + dy * ca) / k
            li = (-dx - dy) / r + 0.15
            tone = 3 if li > 1.02 else 2 if li > -0.1 else 1 if li > -0.85 else 0
            col = TEAL[tone]
            # pita emas: elips miring yang mengelilingi bola
            bu = u * 0.5 + v * 0.866
            bv = -u * 0.866 + v * 0.5
            ring = math.hypot(bu / 13.2, (bv) / 8.6)
            if 0.86 < ring < 1.09:
                col = GOLD[2 if li > 0.45 else 1 if li > -0.6 else 0]
            # centang
            for (x0, y0), (x1, y1) in seg:
                L = math.hypot(x1 - x0, y1 - y0)
                t = max(0, min(1, ((u - x0) * (x1 - x0) + (v - y0) * (y1 - y0)) / L / L))
                if math.hypot(u - x0 - t * (x1 - x0), v - y0 - t * (y1 - y0)) < 1.75:
                    col = CREAM if li > -0.8 else hx('d9dcc8')
            px[x, y] = col
    # kilau
    s = max(1, round(size / 16))
    hx0, hy0 = round(c - r * 0.55), round(c - r * 0.62)
    d.rectangle([hx0, hy0, hx0 + s, hy0 + s - 1], fill=(255, 255, 255, 255))
    if crack:
        pts = [(c - 2, 2), (c + 2, 7), (c - 3, 12), (c + 3, 17), (c - 1, 22), (c + 2, 29)]
        d.line(pts, fill=hx('fff6b0'), width=1 + crack)
        if crack > 1:
            d.line([(c - 3, 12), (4, 15)], fill=hx('fff6b0'), width=2)
            d.line([(c + 3, 17), (28, 12)], fill=hx('fff6b0'), width=2)
            d.line([(c - 1, 22), (7, 25)], fill=hx('fff6b0'), width=2)
    return outline(im)


sheet([orb(i * 45) for i in range(8)], 'orb.png')
sheet([orb(0, crack=1), orb(0, crack=2), orb(0, crack=3)], 'orb-crack.png')
orb().save(os.path.join(OUT, 'logo.png'))
orb().resize((192, 192), 0).save(os.path.join(OUT, 'icon-192.png'))
orb().resize((512, 512), 0).save(os.path.join(OUT, 'icon-512.png'))
# Berlatar penuh: Android memotongnya jadi bulat atau kotak, iPhone membulatkan sudutnya.
for name, size, ball in (('maskable-192', 192, 128), ('maskable-512', 512, 320), ('apple-touch-icon', 180, 128)):
    big = Image.new('RGBA', (size, size), hx('1f7a4d'))
    o = orb().resize((ball, ball), 0)
    big.paste(o, ((size - ball) // 2, (size - ball) // 2), o)
    big.convert('RGB').save(os.path.join(OUT, name + '.png'))

# ---------------------------------------------------------------- pelempar
SKIN, SKIN_D = hx('f3bf8f'), hx('d18f62')
HAIR, HAIR_L = hx('4a2f4f'), hx('6e4a70')
COAT, COAT_D, COAT_L = hx('f2a33a'), hx('c9731f'), hx('ffc966')
SCARF, SCARF_D = hx('2aa79b'), hx('177469')
PANT, PANT_D = hx('46508c'), hx('303765')
BAG, BAG_D, BAG_L = hx('8a5a3c'), hx('643d28'), hx('ab7852')
BOOT = hx('5b3a2e')
LONG, CAP = False, None


def limb(d, a, b, col, w):
    n = max(abs(a[0] - b[0]), abs(a[1] - b[1]), 1)
    for i in range(int(n) + 1):
        t = i / n
        x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        d.ellipse([round(x - w / 2), round(y - w / 2), round(x + w / 2 - 1), round(y + w / 2 - 1)], fill=col)


def thrower(hip, chest, head, elbow, hand, lelbow, lhand, footL, footR, kneeL, kneeR, flow, hold=False):
    im, d = new(72, 72)
    # kaki
    for hipo, knee, foot, c in ((-3, kneeL, footL, PANT_D), (4, kneeR, footR, PANT)):
        limb(d, (hip[0] + hipo, hip[1]), knee, c, 8)
        limb(d, knee, (foot[0], foot[1] - 3), c, 7)
        d.rectangle([foot[0] - 4, foot[1] - 4, foot[0] + 5, foot[1]], fill=BOOT)
        d.line([foot[0] - 4, foot[1], foot[0] + 5, foot[1]], fill=hx('3b241e'))
    # lengan jauh
    ls = (chest[0] + 7, chest[1] - 3)
    limb(d, ls, lelbow, COAT_D, 6)
    limb(d, lelbow, lhand, COAT_D, 5)
    limb(d, lhand, lhand, SKIN_D, 5)
    # badan
    d.polygon([(chest[0] - 9, chest[1] - 7), (chest[0] + 9, chest[1] - 7), (hip[0] + 9, hip[1] + 3), (hip[0] - 8, hip[1] + 3)], fill=COAT)
    d.polygon([(chest[0] + 4, chest[1] - 7), (chest[0] + 9, chest[1] - 7), (hip[0] + 9, hip[1] + 3), (hip[0] + 4, hip[1] + 3)], fill=COAT_L)
    d.rectangle([hip[0] - 8, hip[1] + 1, hip[0] + 9, hip[1] + 3], fill=COAT_D)
    # ransel
    bx, by = chest[0] - 5, chest[1] + 3
    d.rounded_rectangle([bx - 9, by - 9, bx + 7, by + 9], 3, fill=BAG)
    d.rectangle([bx - 7, by - 9, bx + 5, by - 4], fill=BAG_L)
    d.rectangle([bx - 6, by + 2, bx + 4, by + 7], fill=BAG_D)
    d.rectangle([bx - 2, by + 2, bx, by + 4], fill=GOLD[2])
    # kepala
    hx_, hy = head
    d.ellipse([hx_ - 9, hy - 9, hx_ + 9, hy + 8], fill=HAIR)
    d.polygon([(hx_ + 3, hy - 1), (hx_ + 9, hy - 2), (hx_ + 9, hy + 4), (hx_ + 6, hy + 8), (hx_ + 2, hy + 8)], fill=SKIN)
    d.rectangle([hx_ + 7, hy, hx_ + 7, hy + 2], fill=INK)
    d.rectangle([hx_ + 1, hy + 1, hx_ + 3, hy + 4], fill=SKIN_D)
    for sx, sy in ((-9, -6), (-10, 0), (-8, 6), (-4, -10), (2, -11), (7, -8)):
        d.polygon([(hx_ + sx, hy + sy), (hx_ + sx * 0.4, hy + sy * 0.4 - 2), (hx_ + sx * 0.4 + 3, hy + sy * 0.4 + 3)], fill=HAIR)
    d.line([hx_ - 5, hy - 6, hx_ + 1, hy - 8], fill=HAIR_L)
    d.line([hx_ - 6, hy - 5, hx_ - 4, hy - 6], fill=HAIR_L)
    if LONG:
        d.rounded_rectangle([hx_ - 10, hy - 3, hx_ - 2, hy + 12], 3, fill=HAIR)
    if CAP:
        d.pieslice([hx_ - 10, hy - 13, hx_ + 9, hy + 5], 180, 360, fill=CAP[0])
        d.rectangle([hx_ - 12, hy - 5, hx_ + 12, hy - 4], fill=CAP[1])
    # ikat kepala
    d.line([hx_ - 9, hy - 1, hx_ + 9, hy - 3], fill=SCARF, width=3)
    d.polygon([(hx_ - 9, hy - 2), (hx_ - 9 - flow, hy - 5), (hx_ - 8 - flow, hy), (hx_ - 9, hy + 1)], fill=SCARF_D)
    # syal
    d.rounded_rectangle([chest[0] - 8, chest[1] - 10, chest[0] + 9, chest[1] - 5], 2, fill=SCARF)
    d.line([chest[0] - 8, chest[1] - 5, chest[0] + 9, chest[1] - 5], fill=SCARF_D)
    # lengan pelempar (dekat)
    sh = (chest[0] - 3, chest[1] - 2)
    limb(d, sh, elbow, COAT, 7)
    limb(d, elbow, hand, COAT, 6)
    limb(d, sh, sh, COAT_L, 5)
    limb(d, hand, hand, SKIN, 6)
    im = outline(im)
    if hold:
        o = orb(20, 14)
        im.alpha_composite(o, (max(0, hand[0] - 7), max(0, hand[1] - 11)))
    return im


def throw_frames():
    return [
        # siap
        thrower((32, 46), (32, 33), (33, 17), (24, 41), (27, 49), (44, 40), (45, 47), (27, 69), (38, 69), (28, 57), (37, 57), 5, True),
        # ancang-ancang
        thrower((29, 47), (27, 34), (26, 18), (15, 30), (10, 18), (42, 34), (50, 28), (24, 69), (41, 66), (25, 58), (40, 55), 4, True),
        # ayun
        thrower((33, 47), (35, 33), (36, 17), (30, 20), (26, 10), (47, 38), (52, 44), (22, 69), (45, 69), (26, 58), (43, 57), 8, True),
        # lepas
        thrower((36, 48), (42, 36), (46, 21), (52, 31), (63, 26), (36, 46), (28, 48), (19, 69), (51, 69), (27, 59), (49, 58), 11),
        # selesai
        thrower((35, 48), (40, 36), (43, 21), (50, 42), (54, 51), (38, 46), (32, 51), (21, 69), (48, 69), (28, 59), (46, 58), 7),
        # diam, bola sudah dilempar
        thrower((32, 46), (32, 33), (33, 17), (25, 41), (27, 49), (44, 40), (45, 47), (27, 69), (38, 69), (28, 57), (37, 57), 5),
    ]


# hair, hair terang, jaket, jaket gelap, jaket terang, syal, syal gelap, kulit, kulit gelap, rambut panjang, topi
LOOKS = [
    ('4a2f4f', '6e4a70', 'f2a33a', 'c9731f', 'ffc966', '2aa79b', '177469', 'f3bf8f', 'd18f62', False, None),
    ('b5532a', 'e0804a', '3f8f5f', '2c6a45', '6fc487', 'ffd65a', 'd19a2a', 'f3bf8f', 'd18f62', True, None),
    ('2b2d42', '55597c', 'b8405e', '8a2c45', 'e2738c', 'fff0d2', 'd6c094', 'b87a52', '8f5838', False, None),
    ('e8c15a', 'fff0a8', '4a6fc4', '34509a', '86a6ee', 'f28f3b', 'b9611c', 'f3bf8f', 'd18f62', True, None),
    ('5a4634', '826850', '6d5aa8', '4d3f80', '9a86d8', '7ee8e0', '3fa9a4', 'f3bf8f', 'd18f62', False, ('c9a45c', '8f6c34')),
    ('7a8a99', 'b0bfcc', '2f4858', '1f3240', '4f7488', 'ef6f6c', 'b84543', '8d5a3c', '6b4029', True, None),
]


def wear(look):
    global HAIR, HAIR_L, COAT, COAT_D, COAT_L, SCARF, SCARF_D, SKIN, SKIN_D, LONG, CAP
    HAIR, HAIR_L, COAT, COAT_D, COAT_L, SCARF, SCARF_D, SKIN, SKIN_D = [hx(c) for c in look[:9]]
    LONG, CAP = look[9], look[10] and [hx(c) for c in look[10]]


rows = []
for look in LOOKS:
    wear(look)
    rows.append(throw_frames())
im = Image.new('RGBA', (72 * 6, 72 * len(rows)), T)
for y, r in enumerate(rows):
    for x, f in enumerate(r):
        im.paste(f, (x * 72, y * 72))
im.save(os.path.join(OUT, 'thrower.png'))
wear(LOOKS[0])

# ---------------------------------------------------------------- Dodo, maskot
B, B_D, B_L = hx('8f86d8'), hx('655bb0'), hx('b9b2f0')
BELLY = hx('fff0d2')
BEAK, BEAK_D = hx('f5b942'), hx('c7821c')


def dodo(bob=0, mood='ok'):
    im, d = new(32, 32)
    y = bob
    d.rectangle([11, 26, 12, 29], fill=BEAK_D); d.rectangle([18, 26, 19, 29], fill=BEAK_D)
    d.rectangle([10, 29, 13, 30], fill=BEAK); d.rectangle([17, 29, 20, 30], fill=BEAK)
    d.ellipse([1, 12 + y, 7, 18 + y], fill=B_L); d.ellipse([2, 16 + y, 8, 21 + y], fill=B_L)
    d.ellipse([4, 13 + y, 23, 28 + y], fill=B)
    d.ellipse([12, 16 + y, 23, 28 + y], fill=BELLY)
    d.ellipse([11, 3 + y, 23, 15 + y], fill=B); d.rectangle([13, 11 + y, 21, 17 + y], fill=B)
    d.ellipse([12, 4 + y, 17, 8 + y], fill=B_L)
    d.rectangle([14, 1 + y, 15, 4 + y], fill=B_L); d.rectangle([17, 1 + y, 17, 3 + y], fill=B_L)
    d.polygon([(21, 7 + y), (28, 7 + y), (30, 10 + y), (30, 13 + y), (28, 13 + y), (26, 11 + y), (21, 12 + y)], fill=BEAK)
    d.line([22, 11 + y, 26, 10 + y], fill=BEAK_D)
    wy = -3 if mood == 'happy' else 0
    d.ellipse([6, 17 + y + wy, 14, 24 + y + wy], fill=B_D)
    d.line([8, 20 + y + wy, 12, 21 + y + wy], fill=B)
    im = outline(im)
    d = ImageDraw.Draw(im)
    if mood == 'happy':
        d.line([17, 9 + y, 18, 8 + y], fill=INK); d.line([18, 8 + y, 19, 9 + y], fill=INK)
    elif mood == 'sad':
        d.rectangle([17, 8 + y, 19, 10 + y], fill=INK); d.line([16, 6 + y, 19, 7 + y], fill=INK)
        d.point((18, 12 + y), fill=hx('7fd3ff')); d.point((18, 13 + y), fill=hx('7fd3ff'))
    else:
        d.rectangle([17, 7 + y, 19, 10 + y], fill=INK); d.point((18, 8 + y), fill=(255, 255, 255, 255))
    return im


sheet([dodo(0), dodo(1), dodo(0, 'happy'), dodo(1, 'sad')], 'dodo.png')


# ---------------------------------------------------------------- avatar
def avatar(hair, hair_l, coat, coat_l, scarf, skin=SKIN, skin_d=SKIN_D, long=False, cap=None):
    im, d = new(32, 32)
    d.rounded_rectangle([7, 23, 24, 34], 3, fill=coat)
    d.rectangle([7, 25, 9, 32], fill=coat_l)
    d.rectangle([15, 26, 16, 32], fill=coat_l)
    if long:
        d.rounded_rectangle([5, 9, 26, 25], 4, fill=hair)
    d.rounded_rectangle([8, 7, 23, 22], 5, fill=skin)
    d.rectangle([9, 20, 22, 21], fill=skin_d)
    d.rounded_rectangle([9, 22, 22, 25], 1, fill=scarf)
    d.pieslice([6, 1, 25, 20], 180, 360, fill=hair)
    d.rectangle([6, 9, 8, 15], fill=hair); d.rectangle([23, 9, 25, 15], fill=hair)
    for x in (9, 14, 19):
        d.polygon([(x, 9), (x + 4, 9), (x + 1, 13)], fill=hair)
    d.line([10, 5, 15, 3], fill=hair_l); d.line([9, 6, 11, 5], fill=hair_l)
    if cap:
        d.pieslice([6, 0, 25, 17], 180, 360, fill=cap[0]); d.rectangle([4, 8, 27, 9], fill=cap[1])
    im = outline(im)
    d = ImageDraw.Draw(im)
    for x in (11, 19):
        d.rectangle([x, 14, x + 1, 17], fill=INK); d.point((x, 14), fill=(255, 255, 255, 255))
    d.point((9, 18), fill=hx('ef8f7a')); d.point((22, 18), fill=hx('ef8f7a'))
    d.line([15, 19, 16, 19], fill=hx('a05040'))
    return im


sheet([
    avatar(HAIR, HAIR_L, COAT, COAT_L, SCARF),
    avatar(hx('b5532a'), hx('e0804a'), hx('3f8f5f'), hx('6fc487'), hx('ffd65a'), long=True),
    avatar(hx('2b2d42'), hx('55597c'), hx('b8405e'), hx('e2738c'), hx('fff0d2'), hx('b87a52'), hx('8f5838')),
    avatar(hx('e8c15a'), hx('fff0a8'), hx('4a6fc4'), hx('86a6ee'), hx('f28f3b'), long=True),
    avatar(hx('5a4634'), hx('826850'), hx('6d5aa8'), hx('9a86d8'), hx('7ee8e0'), cap=(hx('c9a45c'), hx('8f6c34'))),
    avatar(hx('7a8a99'), hx('b0bfcc'), hx('2f4858'), hx('4f7488'), hx('ef6f6c'), hx('8d5a3c'), hx('6b4029'), long=True),
], 'avatars.png')

# ---------------------------------------------------------------- alam
G = [hx('1f5c3a'), hx('2f8a4c'), hx('55b45c'), hx('9adf7a')]


def tree():
    im, d = new(32, 44)
    d.rectangle([13, 32, 18, 42], fill=hx('7a4b2e')); d.rectangle([13, 32, 14, 42], fill=hx('9c683f'))
    for (cx, cy, r) in ((16, 24, 12), (16, 16, 10), (16, 9, 7)):
        d.ellipse([cx - r, cy - r + 1, cx + r, cy + r - 2], fill=G[1])
        d.ellipse([cx - r, cy - r + 1, cx + r - 5, cy + r - 6], fill=G[2])
        d.ellipse([cx - r + 3, cy - r + 2, cx - r + 9, cy - r + 6], fill=G[3])
        d.arc([cx - r, cy - r + 1, cx + r, cy + r - 2], 20, 160, fill=G[0], width=2)
    return outline(im, hx('17402b'))


tree().save(os.path.join(OUT, 'tree.png'))


def cloud():
    im, d = new(48, 18)
    for b in ([4, 6, 20, 17], [13, 1, 32, 17], [26, 5, 44, 17]):
        d.ellipse(b, fill=(255, 255, 255, 255))
    d.rectangle([8, 11, 40, 17], fill=(255, 255, 255, 255))
    d.rectangle([6, 15, 42, 17], fill=hx('cfe6f5'))
    return im


cloud().save(os.path.join(OUT, 'cloud.png'))

# ubin rumput 32x32 transparan, supaya warnanya mengikuti tema
im, d = new(32, 32)
for (x, y) in ((4, 5), (21, 9), (11, 20), (27, 25)):
    for dx, h in ((0, 2), (2, 3), (4, 2)):
        d.line([x + dx, y - h, x + dx, y], fill=(0, 0, 0, 46))
    d.point((x + 2, y - 4), fill=(255, 255, 255, 70))
for (x, y) in ((14, 3), (3, 28)):
    d.point([(x, y - 1), (x - 1, y), (x + 1, y), (x, y + 1)], fill=(255, 255, 255, 120))
    d.point((x, y), fill=(255, 214, 90, 190))
im.save(os.path.join(OUT, 'tile.png'))



# ---------------------------------------------------------------- tokoh berjalan 16x24
# kolom: depan (3), belakang (3), samping kanan (3). Baris: karakter.
def walker(face, step):
    im, d = new(18, 26)
    b = 1 if step else 0
    a, c = (0, -2) if step == 1 else (-2, 0) if step == 2 else (0, 0)
    if face == 'side':
        off = {0: 0, 1: 2, 2: -2}[step]
        d.rectangle([7 - off, 20, 9 - off, 23], fill=PANT_D); d.rectangle([6 - off, 23, 10 - off, 24], fill=BOOT)
        d.rectangle([8 + off, 20, 10 + off, 23], fill=PANT); d.rectangle([8 + off, 23, 11 + off, 24], fill=BOOT)
        d.rounded_rectangle([5, 13 + b, 12, 20 + b], 2, fill=COAT); d.rectangle([3, 14 + b, 6, 19 + b], fill=BAG)
        d.rectangle([8, 15 + b, 9, 18 + b], fill=COAT_D); d.rectangle([8, 19 + b, 9, 19 + b], fill=SKIN)
    else:
        d.rectangle([5, 20, 8, 23 + a], fill=PANT); d.rectangle([5, 23 + a, 8, 24 + a], fill=BOOT)
        d.rectangle([10, 20, 13, 23 + c], fill=PANT_D); d.rectangle([10, 23 + c, 13, 24 + c], fill=BOOT)
        d.rounded_rectangle([4, 13 + b, 14, 20 + b], 2, fill=COAT); d.rectangle([4, 19 + b, 14, 20 + b], fill=COAT_D)
        d.rectangle([3, 15 + b, 4, 18 + b], fill=COAT_L); d.rectangle([14, 15 + b, 15, 18 + b], fill=COAT_D)
        if face == 'back':
            d.rounded_rectangle([5, 14 + b, 13, 20 + b], 1, fill=BAG); d.rectangle([6, 15 + b, 12, 16 + b], fill=BAG_L)
    if LONG:
        d.rounded_rectangle([2, 5 + b, 15, 16 + b], 3, fill=HAIR) if face != 'side' else d.rounded_rectangle([2, 5 + b, 9, 16 + b], 3, fill=HAIR)
    d.rectangle([5, 13 + b, 13, 14 + b], fill=SCARF)
    d.ellipse([2, 1 + b, 16, 13 + b], fill=HAIR)
    if face == 'front':
        d.rounded_rectangle([4, 6 + b, 14, 12 + b], 2, fill=SKIN)
        for x in (4, 8, 11):
            d.polygon([(x, 5 + b), (x + 3, 5 + b), (x + 1, 7 + b)], fill=HAIR)
    elif face == 'side':
        d.polygon([(9, 6 + b), (15, 6 + b), (15, 11 + b), (13, 12 + b), (9, 12 + b)], fill=SKIN)
    d.line([5, 3 + b, 8, 2 + b], fill=HAIR_L)
    if CAP:
        d.pieslice([2, 0 + b, 16, 11 + b], 180, 360, fill=CAP[0]); d.rectangle([1, 5 + b, 17, 6 + b], fill=CAP[1])
    im = outline(im)
    d = ImageDraw.Draw(im)
    if face == 'front':
        d.rectangle([6, 8 + b, 7, 10 + b], fill=INK); d.rectangle([11, 8 + b, 12, 10 + b], fill=INK)
    elif face == 'side':
        d.rectangle([12, 8 + b, 13, 10 + b], fill=INK)
    return im


im = Image.new('RGBA', (18 * 9, 26 * 6), T)
for y, look in enumerate(LOOKS):
    wear(look)
    for i, face in enumerate(('front', 'back', 'side')):
        for k in range(3):
            im.paste(walker(face, k), ((i * 3 + k) * 18, y * 26))
im.save(os.path.join(OUT, 'walkers.png'))


# ---------------------------------------------------------------- makhluk, 40x40
# Kolom: kecil A, kecil B, besar A, besar B. Baris: jenis.
class Pen:
    """Menggambar pada kanvas 40x40; bentuk kecil adalah versi 74% yang menapak di tanah yang sama."""
    def __init__(self, big):
        self.im, self.d = new(40, 40)
        self.k = 1 if big else 0.74

    def pt(self, x, y):
        return round(20 + (x - 20) * self.k), round(38 + (y - 38) * self.k)

    def e(self, x0, y0, x1, y1, c): self.d.ellipse([*self.pt(x0, y0), *self.pt(x1, y1)], fill=hx(c))
    def r(self, x0, y0, x1, y1, c): self.d.rectangle([*self.pt(x0, y0), *self.pt(x1, y1)], fill=hx(c))
    def p(self, pts, c): self.d.polygon([self.pt(*q) for q in pts], fill=hx(c))
    def l(self, pts, c, w=1): self.d.line([self.pt(*q) for q in pts], fill=hx(c), width=w)

    def finish(self):
        self.im = outline(self.im)
        self.d = ImageDraw.Draw(self.im)
        self.d.fontmode = '1'
        return self

    def eye(self, x, y, w=3):
        x, y = self.pt(x, y)
        self.d.rectangle([x, y, x + w - 1, y + w], fill=INK)
        self.d.point((x + w - 2, y + 1), fill=(255, 255, 255, 255))


def kodara(q, f, big):  # kodok berlampu tanda bahaya
    q.e(4, 30, 13, 38, '8f2a2f'); q.e(27, 30, 36, 38, '8f2a2f')
    q.e(6, 18, 34, 38, 'd24a42'); q.e(11, 27, 29, 38, 'ffe3c0')
    q.e(7, 13, 17, 23, 'd24a42'); q.e(23, 13, 33, 23, 'd24a42')
    q.r(16, 13, 24, 18, '5a5e78'); q.e(16, 6, 24, 16, 'ffd65a' if f else 'f08a2a')
    if big:
        q.r(3, 21, 7, 25, 'ffd65a' if not f else 'f08a2a'); q.r(33, 21, 37, 25, 'ffd65a' if not f else 'f08a2a')
        q.l([(9, 25), (12, 28)], '8f2a2f', 2); q.l([(31, 25), (28, 28)], '8f2a2f', 2)
    q.finish(); q.e(9, 15, 15, 21, 'fffbe8'); q.e(25, 15, 31, 21, 'fffbe8'); q.eye(11, 16); q.eye(27, 16)
    q.l([(15, 26), (18, 28), (22, 28), (25, 26)], '5c1a20')


def anglora(q, f, big):  # tungku tanah liat yang hidup
    h = 0 if big else 4
    q.p([(11, 20), (13, 8 + h + f * 2), (17, 13), (20, 3 + h - f), (24, 12), (28, 7 + h + (1 - f) * 2), (29, 20)], 'e8541e')
    q.p([(14, 20), (16, 13), (20, 9 + h), (24, 14), (26, 20)], 'ffc23a')
    q.r(11, 34, 15, 38, '7d3c22'); q.r(25, 34, 29, 38, '7d3c22')
    q.p([(8, 21), (32, 21), (28, 36), (12, 36)], 'c8703f'); q.p([(25, 21), (32, 21), (28, 36), (24, 36)], 'a4532b')
    q.r(6, 18, 34, 21, 'e09a62')
    if big:
        q.e(2, 21, 9, 29, 'a4532b'); q.e(31, 21, 38, 29, 'a4532b'); q.r(13, 34, 27, 35, 'ffd65a')
    q.finish(); q.eye(13, 23); q.eye(23, 23)
    q.r(16, 30, 24, 33, '43201a'); q.r(18, 31, 20, 32, 'ffc23a' if f else 'e8541e'); q.r(22, 31, 23, 32, 'e8541e' if f else 'ffc23a')


def tarsila(q, f, big):  # tarsius dengan bintang di ujung ekor
    q.l([(14, 34), (6, 34), (4, 27), (5, 20 + f)], '8a5a2c', 2)
    sx, sy = 5, 16 + f
    q.p([(sx, sy - 5), (sx + 2, sy - 1), (sx + 5, sy), (sx + 2, sy + 2), (sx + 3, sy + 5), (sx, sy + 3), (sx - 3, sy + 5), (sx - 2, sy + 2), (sx - 4, sy), (sx - 1, sy - 1)], 'ffd65a')
    q.e(13, 22, 29, 38, 'c08a48'); q.e(17, 26, 27, 38, 'ffe9bd')
    q.e(8, 6, 15, 14, '8a5a2c'); q.e(27, 6, 34, 14, '8a5a2c')
    q.e(9, 7, 33, 27, 'c08a48'); q.r(14, 36, 18, 38, '8a5a2c'); q.r(24, 36, 28, 38, '8a5a2c')
    if big:
        q.p([(13, 26), (29, 26), (32, 35), (27, 31), (21, 34), (15, 31), (10, 35)], '3d5fb0'); q.r(19, 26, 23, 28, 'ffd65a')
    q.finish(); q.e(10, 11, 20, 21, 'fff3a8'); q.e(22, 11, 32, 21, 'fff3a8')
    q.eye(14, 14, 4 if big else 3); q.eye(25, 14, 4 if big else 3); q.r(20, 21, 22, 22, '5c3418')


def trengga(q, f, big):  # trenggiling bersisik wajik
    q.p([(12, 24), (1, 33), (3, 38), (14, 37)], '6a3f9c')
    q.r(12, 34, 16, 38, 'c9a3a8'); q.r(24, 34, 28, 38, 'c9a3a8')
    q.e(7, 13, 31, 37, '8a56c4'); q.p([(27, 21), (33, 22), (39, 30 + f), (37, 33 + f), (28, 33)], 'e6c3c0'); q.e(24, 18, 33, 28, '8a56c4')
    for y in range(4):
        for x in range(5):
            cx, cy = 9 + x * 5 + (y % 2) * 2, 17 + y * 5
            if (cx - 19) ** 2 + (cy - 25) ** 2 < 105:
                q.p([(cx, cy - 2), (cx + 2, cy), (cx, cy + 3), (cx - 2, cy)], 'b98ae6' if y < 2 else '6a3f9c')
    if big:
        for x, y in ((10, 13), (16, 10), (22, 10)):
            q.p([(x - 1, y + 5), (x + 2, y - 3), (x + 5, y + 4)], 'ffd65a')
    q.finish(); q.eye(30, 23 + f, 2)


def kupustaka(q, f, big):  # ngengat bersayap buku terbuka
    w = 0 if f else 3
    if big:
        q.p([(18, 30), (22, 30), (23, 38), (20, 35), (17, 38)], 'd24a42')
    for s in (-1, 1):
        X = lambda v: 20 + s * v
        q.p([(X(1), 15), (X(18 - w), 8), (X(18 - w), 29), (X(1), 33)], '2b5fb0')
        q.p([(X(1), 13), (X(16 - w), 7), (X(16 - w), 26), (X(1), 30)], 'fff8e0')
        for i in range(4):
            q.l([(X(5), 15 + i * 3.6), (X(13 - w), 12 + i * 3.6)], '9db4d8')
    q.e(16, 11, 24, 33, '3d7fd6'); q.r(17, 24, 23, 25, '2b5fb0'); q.r(17, 28, 23, 29, '2b5fb0')
    q.e(14, 7, 26, 18, '3d7fd6'); q.l([(17, 8), (14, 3)], 'ffd65a'); q.l([(23, 8), (26, 3)], 'ffd65a')
    if big:
        q.r(15, 5, 25, 7, '23365c'); q.p([(20, 2), (28, 5), (20, 8), (12, 5)], '23365c')
    q.finish(); q.eye(16, 11); q.eye(22, 11)


def lipata(q, f, big):  # burung kertas lipat
    up = -4 if f else 0
    q.p([(14, 28), (2, 20), (10, 34)], '9fb0c4')
    if big:
        q.p([(17, 27), (4, 8 + up), (13, 31)], 'e06a5a'); q.p([(21, 27), (32, 12 + up), (26, 30)], 'e06a5a')
    q.p([(8, 30), (29, 27), (22, 38), (15, 38)], 'dfe8f2'); q.p([(18, 29), (29, 27), (22, 38)], 'b9c7d8')
    q.p([(26, 29), (31, 10), (34, 12), (30, 30)], 'dfe8f2'); q.p([(30, 9), (39, 14), (32, 16)], 'f0a020')
    q.p([(12, 30), (14, 7 + up), (24, 29)], 'f8fbff'); q.p([(14, 7 + up), (24, 29), (19, 29)], 'c6d3e2')
    q.r(16, 37, 21, 38, '9fb0c4')
    q.finish(); q.eye(31, 12, 2)


def kancilo(q, f, big):  # kancil bertelinga daun
    for i, x in enumerate((11, 15, 23, 27)):
        q.r(x, 29, x + 1, 38 - (1 if f and i % 2 else 0), '7a4d2c')
    q.e(7, 18, 31, 33, 'b67a48'); q.e(11, 25, 28, 34, 'ffe9cf')
    for x, y in ((12, 21), (17, 20), (15, 25), (22, 22)):
        q.r(x, y, x + 1, y + 1, 'ffe9cf')
    q.p([(25, 25), (26, 13), (31, 13), (31, 24)], 'b67a48'); q.e(24, 8, 37, 20, 'b67a48'); q.e(31, 13, 38, 20, 'ffe9cf')
    q.p([(25, 11), (16, 5 + f), (18, 12), (25, 15)], '4fae5c'); q.p([(29, 10), (29, 1 + f), (34, 5), (33, 11)], '6cc873')
    q.p([(8, 21), (3, 17), (5, 25)], '4fae5c')
    if big:
        q.p([(9, 20), (14, 14), (18, 19)], '6cc873'); q.p([(15, 19), (21, 13), (25, 19)], '4fae5c'); q.e(12, 12, 16, 16, 'f59ab5'); q.e(20, 10, 24, 14, 'f59ab5')
    q.finish(); q.eye(29, 12); q.r(36, 14, 38, 16, '3a2418')


def keongga(q, f, big):  # keong bercangkang rumah
    q.p([(6, 38), (9, 31), (30, 31), (33, 19 - f), (38, 19 - f), (38, 34), (34, 38)], 'f2b9a0'); q.r(8, 36, 35, 38, 'd98f78')
    q.l([(34, 20 - f), (33, 13 - f)], 'f2b9a0', 2); q.l([(37, 20 - f), (38, 13 - f)], 'f2b9a0', 2)
    q.e(6, 11, 30, 35, 'e8a92e'); q.e(9, 13, 25, 29, 'ffd65a'); q.e(12, 17, 25, 30, 'e8a92e'); q.e(15, 19, 23, 27, 'fff0b0'); q.e(17, 21, 22, 26, 'c97f16')
    if big:
        q.p([(3, 16), (18, 3), (33, 16)], 'c8503a'); q.p([(18, 3), (33, 16), (24, 16)], '98352a'); q.r(24, 4, 27, 9, '7d3c22'); q.r(14, 11, 21, 15, 'fff0b0')
    q.finish(); q.eye(34, 23 - f, 2); q.r(35, 28, 37, 28, '8f4a3a')


KINDS = [kodara, anglora, tarsila, trengga, kupustaka, lipata, kancilo, keongga]
im = Image.new('RGBA', (160, 40 * len(KINDS)), T)
for y, fn in enumerate(KINDS):
    for x, (big, f) in enumerate(((0, 0), (0, 1), (1, 0), (1, 1))):
        q = Pen(big); fn(q, f, big); im.paste(q.im, (x * 40, y * 40))
im.save(os.path.join(OUT, 'creatures.png'))

# ---------------------------------------------------------------- desa
im, d = new(76, 60)  # rumah beratap joglo
d.rectangle([12, 32, 63, 57], fill=hx('f3dfb4')); d.rectangle([12, 32, 63, 35], fill=hx('cfae78')); d.rectangle([12, 53, 63, 57], fill=hx('b08a5c'))
for x in (12, 26, 47, 61):
    d.rectangle([x, 32, x + 2, 57], fill=hx('8a5a3c'))
d.rectangle([33, 39, 43, 57], fill=hx('7a4b2e')); d.rectangle([35, 41, 41, 48], fill=hx('9c683f')); d.point((41, 51), fill=hx('ffd65a'))
for x in (17, 52):
    d.rectangle([x, 40, x + 7, 48], fill=hx('5fb0d8')); d.rectangle([x, 40, x + 7, 41], fill=hx('c9ecfb')); d.line([x + 3, 40, x + 3, 48], fill=hx('8a5a3c'))
d.polygon([(2, 34), (16, 20), (59, 20), (73, 34)], fill=hx('c2593a')); d.polygon([(20, 21), (30, 4), (45, 4), (55, 21)], fill=hx('d97048'))
for y in range(7, 20, 4): d.line([30 - (y - 4) // 2, y, 45 + (y - 4) // 2, y], fill=hx('b04a2f'))
for y in range(24, 33, 4): d.line([16 - (y - 20), y, 59 + (y - 20), y], fill=hx('97402a'))
d.rectangle([28, 2, 47, 4], fill=hx('8a3524'))
outline(im).save(os.path.join(OUT, 'house.png'))

im, d = new(62, 22)  # kolam
d.ellipse([1, 1, 60, 20], fill=hx('cbb27a')); d.ellipse([4, 3, 57, 18], fill=hx('2f86c4')); d.ellipse([6, 5, 55, 18], fill=hx('4aa8e0'))
for x, y in ((14, 9), (30, 13), (42, 8)): d.line([x, y, x + 6, y], fill=hx('bfe8fa'))
d.ellipse([20, 13, 27, 16], fill=hx('4fae5c')); d.rectangle([23, 12, 24, 13], fill=hx('f59ab5'))
outline(im, hx('6b5a34')).save(os.path.join(OUT, 'pond.png'))

im, d = new(16, 14)  # pagar, bisa disambung
for x in (2, 10):
    d.rectangle([x, 1, x + 3, 13], fill=hx('e8d3a4')); d.rectangle([x + 3, 2, x + 3, 13], fill=hx('b8965c')); d.rectangle([x + 1, 0, x + 2, 0], fill=hx('e8d3a4'))
for y in (4, 9): d.rectangle([0, y, 15, y + 1], fill=hx('cfae78')); d.line([0, y + 2, 15, y + 2], fill=hx('7a5a34'))
im.save(os.path.join(OUT, 'fence.png'))

im, d = new(48, 14)  # semak dan 2 warna bunga
d.ellipse([1, 2, 14, 13], fill=G[1]); d.ellipse([1, 2, 10, 9], fill=G[2]); d.ellipse([4, 3, 7, 5], fill=G[3])
for ox, c in ((16, 'ef6f8f'), (32, 'ffd65a')):
    for x, y in ((3, 6), (9, 3), (11, 9)):
        d.line([ox + x, y + 1, ox + x, y + 4], fill=G[1]); d.rectangle([ox + x - 1, y - 1, ox + x + 1, y + 1], fill=hx(c)); d.point((ox + x, y), fill=hx('fffbe8'))
im.save(os.path.join(OUT, 'plants.png'))
print('selesai')
