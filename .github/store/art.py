"""The covers of the Store (box 1:1, poster 2:3, wide picture 16:9 without words, tile icon) as PNG files.
Usage: python art.py <output dir> [font dir]"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from icons import draw
HERE = os.path.dirname(os.path.abspath(__file__)); d = sys.argv[1]
for name, size in [('box', (2160, 2160)), ('poster', (1440, 2160)), ('hero', (1920, 1080))]:
    im = Image.open(os.path.join(HERE, 'raw', ('1-rope' if name == 'hero' else name) + '.jpg')).convert('RGB')
    if im.size != size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(d, 'store-%s.png' % name), optimize=True)
bg = Image.new('RGBA', (300, 300), (18, 105, 92, 255)); bg.alpha_composite(draw(300, True)); bg.convert('RGB').save(os.path.join(d, 'store-icon.png'), optimize=True)
print('store art:', sorted(f for f in os.listdir(d) if f.startswith('store-')))
