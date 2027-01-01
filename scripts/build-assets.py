"""Menyiapkan paket aset Nusamakhluk untuk PokéDo.

Jalankan:  pip install pillow  &&  python scripts/build-assets.py path/ke/nusamakhluk
Hasil: static/nm (gambar WebP tanpa penurunan mutu) dan src/lib/makhluk-data.ts.
"""
import glob, json, os, shutil, sys
from PIL import Image

SRC = os.path.join(sys.argv[1], 'assets')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'static', 'nm')
shutil.rmtree(OUT, ignore_errors=True)
data = json.load(open(os.path.join(SRC, 'data.json'), encoding='utf-8'))


def load(*p):
    return Image.open(os.path.join(SRC, *p)).convert('RGBA')


def save(im, *p):
    path = os.path.join(OUT, *p)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im.save(path, 'WEBP', lossless=True, quality=100, method=6, exact=False)


for m in data['makhluk']:
    im = load('makhluk', m['id'] + '.png')
    save(im, 'makhluk', m['id'] + '.webp')
    save(load('makhluk-langka', m['id'] + '.png'), 'langka', m['id'] + '.webp')
    m['foot'] = max(im.crop((i * 96, 0, i * 96 + 96, 96)).getbbox()[3] for i in range(4))
for o in data['orang']:
    im = load('orang', o['id'] + '.png')
    save(im, 'orang', o['id'] + '.webp')
    save(load('orang-peta', o['id'] + '.png'), 'jalan', o['id'] + '.webp')
    top = im.crop((0, 0, 96, 40)).getbbox()
    o['head'] = [max(0, (top[0] + top[2]) // 2 - 19), max(0, top[1] - 2)]
for k in data['kristal']:
    save(load('kristal', k['id'] + '.png'), 'kristal', k['id'] + '.webp')
for f in ('latar', 'efek'):
    for p in glob.glob(os.path.join(SRC, f, '*.png')):
        n = os.path.basename(p)
        save(load(f, n), f, n[:-4] + '.webp')
save(load('item', 'item.png'), 'item.webp')
save(load('tile', 'tile.png'), 'tile.webp')

# Pohon dan bangunan dipangkas supaya bagian bawah gambar tepat di tanah.
things = {}
for group in ('alam', 'bangunan'):
    for t in data[group]:
        im, n = load(group, t['id'] + '.png'), t.get('frame', 1)
        w = im.width // n
        frames = [im.crop((i * w, 0, i * w + w, im.height)) for i in range(n)]
        bb = [f.getbbox() for f in frames]
        box = (min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb))
        cw, ch = box[2] - box[0], box[3] - box[1]
        strip = Image.new('RGBA', (cw * n, ch))
        for i, f in enumerate(frames):
            strip.paste(f.crop(box), (i * cw, 0))
        save(strip, 'benda', t['id'] + '.webp')
        things[t['id']] = {'w': cw, 'h': ch, 'n': n}

# Latar halaman per tema, dirangkai dari tile paket
tiles = load('tile', 'tile.png')


def tile(name):
    i = data['tile'][name]
    return tiles.crop((i % 16 * 32, i // 16 * 32, i % 16 * 32 + 32, i // 16 * 32 + 32))


def tint(im, dark, light):
    """Terang-gelap tile dipetakan ke dua warna tema."""
    g = im.convert('L')
    lo, hi = g.getextrema()
    d, l = [tuple(int(c[i:i + 2], 16) for i in (1, 3, 5)) for c in (dark, light)]
    lut = [[int(d[c] + (l[c] - d[c]) * min(1, max(0, (v - lo) / max(1, hi - lo)))) for v in range(256)] for c in range(3)]
    return Image.merge('RGB', [g.point(t) for t in lut]).convert('RGBA')


def ground(names, colors=None):
    im = Image.new('RGBA', (128, 128))
    for i in range(16):
        t = tile(names[(i * 7 + i // 4) % len(names)])
        im.paste(tint(t, *colors) if colors else t, (i % 4 * 32, i // 4 * 32))
    return im


grass = ['rumput-1', 'rumput-2', 'rumput-3', 'rumput-4']
save(ground(grass), 'tema', 'zamrud.webp')
save(ground(['tanah']), 'tema', 'bara.webp')
save(ground(['air-0']), 'tema', 'samudra.webp')
save(ground(grass, ('#8f63ab', '#c79fdc')), 'tema', 'senja.webp')
save(ground(grass, ('#151a35', '#2b3463')), 'tema', 'malam.webp')

# Ikon aplikasi dari Kristal Segel yang menyala
gem = load('kristal', 'biasa.png').crop((352, 0, 384, 32))
gem = gem.crop(gem.getbbox())


def icon(name, size, k, bg=None, ext='png'):
    im = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0))
    g = gem.resize((gem.width * k, gem.height * k), 0)
    im.alpha_composite(g, ((size - g.width) // 2, (size - g.height) // 2))
    (im.convert('RGB') if bg else im).save(os.path.join(OUT, name + '.png'))


BG = (31, 122, 77, 255)
fit = lambda size, part: int(size * part // max(gem.size))
icon('logo', 64, fit(64, 1))
icon('icon-192', 192, fit(192, 0.95))
icon('icon-512', 512, fit(512, 0.95))
icon('maskable-192', 192, fit(192, 0.66), BG)
icon('maskable-512', 512, fit(512, 0.66), BG)
icon('apple-touch-icon', 180, fit(180, 0.74), BG)

# Siluet putih untuk bilah status Android
mark = gem.resize((gem.width * 3, gem.height * 3), 0)
badge = Image.new('RGBA', (96, 96), (255, 255, 255, 0))
badge.paste((255, 255, 255, 255), ((96 - mark.width) // 2, (96 - mark.height) // 2), mark.getchannel('A'))
badge.save(os.path.join(OUT, 'badge.png'))

js = lambda v: json.dumps(v, ensure_ascii=False)
with open(os.path.join(ROOT, 'src', 'lib', 'makhluk-data.ts'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('// Dibuat oleh scripts/build-assets.py dari paket Nusamakhluk.\n')
    for name, key in (('MAKHLUK', 'makhluk'), ('ORANG', 'orang'), ('ITEM', 'item')):
        f.write(f'export const {name} = [\n' + ''.join(f'\t{js(x)},\n' for x in data[key]) + '] as const;\n')
    f.write(f'export const BENDA = {js(things)} as const;\n')
    f.write(f'export const TILE: Record<string, number> = {js(data["tile"])};\n')
print('selesai', len(data['makhluk']), 'makhluk; kristal', gem.size)
