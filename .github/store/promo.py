"""Promo images for the web page: the link-share card (og-image.jpg) and the install-sheet screenshots.
Usage: python promo.py <store screenshots dir> <output dir> [font dir]
The screenshots come from the store-assets branch (en-*.png, 1920x1080); the font is Nunito (SIL OFL)."""
import os, sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
fonts = sys.argv[3] if len(sys.argv) > 3 else ''
os.makedirs(out, exist_ok=True)


def load(name):
    p = os.path.join(src, name)
    return Image.open(p).convert('RGB') if os.path.exists(p) else None


# install-sheet screenshots (manifest.webmanifest)
for key, name in [('meadow', 'en-1-meadow.png'), ('world', 'en-10-world.png'), ('coop', 'en-5-coop.png'), ('skyroad', 'en-17-skyroad.png')]:
    im = load(name)
    if im:
        im.resize((1280, 720), Image.LANCZOS).save(os.path.join(out, key + '.jpg'), quality=80, optimize=True, progressive=True)


def font(weight, size):
    for f in [os.path.join(fonts, 'nunito-latin-%d-normal.woff' % weight), '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if f and os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


bg = load('en-1-meadow.png')
if bg:
    W, H = 1200, 630
    s = W / bg.width
    bg = bg.resize((W, round(bg.height * s)), Image.LANCZOS)
    top = max(0, (bg.height - H) // 2 - 10)
    img = bg.crop((0, top, W, top + H)).convert('RGBA')
    # a soft dark band on the left so the words read well
    shade = Image.new('RGBA', (W, H))
    d = ImageDraw.Draw(shade)
    for x in range(W):
        a = 0.62 if x < 120 else max(0.0, 0.62 - (x - 120) / 640 * 0.62)
        d.line([(x, 0), (x, H)], fill=(20, 40, 80, round(a * 255)))
    img = Image.alpha_composite(img, shade)
    d = ImageDraw.Draw(img)
    ink = (42, 68, 102, 255)
    big, mid, pill = font(900, 132), font(900, 40), font(800, 25)
    x0, y0 = 64, 88
    d.text((x0, y0 + 9), 'Paytak', font=big, fill=ink, stroke_width=6, stroke_fill=ink)
    d.text((x0, y0), 'Paytak', font=big, fill=(255, 255, 255, 255), stroke_width=6, stroke_fill=ink)
    y = y0 + 168
    for line in ['Wobbly physics co-op', 'across floating islands']:
        d.text((x0 + 2, y + 3), line, font=mid, fill=ink)
        d.text((x0, y), line, font=mid, fill=(255, 255, 255, 255))
        y += 48
    y += 26
    px = x0
    for text, col in [('Free · no ads', (255, 208, 77, 255)), ('1–4 players', (255, 255, 255, 255)), ('Online & same screen', (255, 255, 255, 255))]:
        tw = d.textlength(text, font=pill)
        w = tw + 44
        if px + w > 640:
            px, y = x0, y + 62
        d.rounded_rectangle((px, y + 5, px + w, y + 53), radius=24, fill=(42, 68, 102, 90))
        d.rounded_rectangle((px, y, px + w, y + 48), radius=24, fill=col)
        d.text((px + 22, y + 9), text, font=pill, fill=(33, 50, 74, 255))
        px += w + 12
    img.convert('RGB').save(os.path.join(out, 'og-image.jpg'), quality=86, optimize=True, progressive=True)
print('promo images:', sorted(os.listdir(out)))
