"""Store logo art for Paytak: 9:16 poster art and 1:1 box art with the title, and 16:9 super hero art without it.
Usage: python art.py <dir with art-poster-raw.png, art-box-raw.png, en-1-meadow.png> [font dir]
Writes store-poster.png (1440x2160), store-box.png (2160x2160) and store-hero.png (1920x1080) into the same dir."""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

d = sys.argv[1]
fonts = sys.argv[2] if len(sys.argv) > 2 else ''


def font(weight, size):
    for f in [os.path.join(fonts, 'nunito-latin-%d-normal.woff' % weight), '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        if f and os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


INK = (42, 68, 102, 255)


def title(img, size, top, sub=True):
    """'Paytak' in big round letters with a dark outline and a soft drop shadow, centred near the top."""
    W, H = img.size
    big = font(900, size)
    sub_f = font(900, round(size * 0.27))
    shadow = Image.new('RGBA', img.size)
    sd = ImageDraw.Draw(shadow)
    tw = sd.textlength('Paytak', font=big)
    x = (W - tw) / 2
    sw = max(4, round(size * 0.05))
    sd.text((x, top + size * 0.08), 'Paytak', font=big, fill=(20, 40, 80, 150), stroke_width=sw, stroke_fill=(20, 40, 80, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * 0.04))
    img = Image.alpha_composite(img, shadow)
    dr = ImageDraw.Draw(img)
    dr.text((x, top + size * 0.06), 'Paytak', font=big, fill=INK, stroke_width=sw, stroke_fill=INK)
    dr.text((x, top), 'Paytak', font=big, fill=(255, 255, 255, 255), stroke_width=sw, stroke_fill=INK)
    if sub:
        s = 'Wobbly Co-op Adventure'
        stw = dr.textlength(s, font=sub_f)
        sx, sy = (W - stw) / 2, top + size * 1.12
        ssw = max(3, round(size * 0.022))
        dr.text((sx, sy + size * 0.02), s, font=sub_f, fill=INK, stroke_width=ssw, stroke_fill=INK)
        dr.text((sx, sy), s, font=sub_f, fill=(255, 216, 92, 255), stroke_width=ssw, stroke_fill=INK)
    return img


def load(name):
    p = os.path.join(d, name)
    return Image.open(p).convert('RGBA') if os.path.exists(p) else None


im = load('art-poster-raw.png')
if im:
    im = im.resize((1440, 2160), Image.LANCZOS)
    title(im, 330, 300).convert('RGB').save(os.path.join(d, 'store-poster.png'), optimize=True)
im = load('art-box-raw.png')
if im:
    im = im.resize((2160, 2160), Image.LANCZOS)
    title(im, 430, 150).convert('RGB').save(os.path.join(d, 'store-box.png'), optimize=True)
im = load('en-1-meadow.png')
if im:
    im.resize((1920, 1080), Image.LANCZOS).convert('RGB').save(os.path.join(d, 'store-hero.png'), optimize=True)
print('store art:', sorted(f for f in os.listdir(d) if f.startswith('store-')))
