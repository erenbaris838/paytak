"""Draw Paytak PNG icons (same design as icon.svg). Usage: python icons.py OUTDIR"""
import sys
from PIL import Image, ImageDraw

def draw(size, maskable=False):
    S = 4 * size
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    grad = Image.new('RGB', (1, 2)); grad.putpixel((0, 0), (74, 168, 240)); grad.putpixel((0, 1), (191, 230, 255))
    grad = grad.resize((S, S), Image.BILINEAR).convert('RGBA')
    mask = Image.new('L', (S, S), 0); md = ImageDraw.Draw(mask)
    if maskable: md.rectangle([0, 0, S, S], fill=255)
    else: md.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 112 / 512), fill=255)
    img.paste(grad, (0, 0), mask)
    sc = 0.78 if maskable else 1.0
    u = S / 512 * sc; o = S * (1 - sc) / 2
    P = lambda x, y: (o + x * u, o + y * u)
    def ell(cx, cy, rx, ry, fill, layer=None):
        (x0, y0), (x1, y1) = P(cx - rx, cy - ry), P(cx + rx, cy + ry); (layer or d).ellipse([x0, y0, x1, y1], fill=fill)
    d = ImageDraw.Draw(img)
    clouds = Image.new('RGBA', (S, S), (0, 0, 0, 0)); cd = ImageDraw.Draw(clouds)
    for cx, cy, rx, ry in [(120, 452, 110, 46), (250, 470, 130, 50), (400, 450, 120, 48)]:
        (x0, y0), (x1, y1) = P(cx - rx, cy - ry), P(cx + rx, cy + ry); cd.ellipse([x0, y0, x1, y1], fill=(255, 255, 255, 255))
    clouds.putalpha(Image.composite(clouds.getchannel('A'), Image.new('L', (S, S), 0), mask))
    img = Image.alpha_composite(img, clouds); d = ImageDraw.Draw(img)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ell(256, 440, 104, 18, (42, 68, 102, 46), ImageDraw.Draw(sh)); img = Image.alpha_composite(img, sh); d = ImageDraw.Draw(img)
    ell(140, 318, 30, 36, (236, 102, 64)); ell(372, 318, 30, 36, (236, 102, 64))
    # body: rounded bean
    body = Image.new('RGBA', (S, S), (0, 0, 0, 0)); bd = ImageDraw.Draw(body)
    (x0, y0), (x1, y1) = P(138, 96), P(374, 434); bd.rounded_rectangle([x0, y0, x1, y1], radius=int(118 * u), fill=(250, 128, 88, 255))
    img = Image.alpha_composite(img, body)
    hl = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ell(206, 170, 46, 56, (255, 255, 255, 50), ImageDraw.Draw(hl)); img = Image.alpha_composite(img, hl); d = ImageDraw.Draw(img)
    ell(256, 350, 72, 66, (255, 210, 189))
    for ex in (214, 298): ell(ex, 226, 28, 34, (255, 255, 255)); ell(ex + 4, 230, 15, 19, (27, 31, 42)); ell(ex + 10, 222, 5, 5, (255, 255, 255))
    ch = Image.new('RGBA', (S, S), (0, 0, 0, 0)); chd = ImageDraw.Draw(ch)
    for cx in (180, 332): ell(cx, 272, 16, 10, (255, 127, 143, 140), chd)
    img = Image.alpha_composite(img, ch); d = ImageDraw.Draw(img)
    (x0, y0), (x1, y1) = P(232, 262), P(280, 300); d.arc([x0, y0, x1, y1], 20, 160, fill=(27, 31, 42), width=max(2, int(9 * u)))
    return img.resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    draw(192).save(f'{out}/icon-192.png'); draw(512).save(f'{out}/icon-512.png'); draw(512, True).save(f'{out}/icon-maskable-512.png')
    print('icons ok')
