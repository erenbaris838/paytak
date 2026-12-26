"""The pictures of the web page (promo/) come with the code. Nothing has to be made here any more.
Usage: python promo.py <store screenshots dir> <output dir> [font dir]"""
import os, sys
print('promo images:', sorted(os.listdir(sys.argv[2])) if os.path.isdir(sys.argv[2]) else 'none')
