"""Paytak's PNG icons out of two drawings (the same as icon.svg). Usage: python icons.py OUTDIR"""
import os, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))

def draw(size, maskable=False):
    return Image.open(os.path.join(HERE, 'icon-mask.png' if maskable else 'icon-src.png')).convert('RGBA').resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    draw(192).save(f'{out}/icon-192.png'); draw(512).save(f'{out}/icon-512.png'); draw(512, True).save(f'{out}/icon-maskable-512.png')
    print('icons ok')
