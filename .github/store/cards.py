"""Pictures of the levels: cards/<id>.webp for the menu and cards/<id>.big.webp for the big picture you walk into at the end of the level before.
Env: APP, OUT, QUALITY, IDS. With --check it only says whether something is missing."""
import io, os, re, sys, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
IDS = os.environ.get('IDS', '').split() or re.findall(r"'(\w+)'", re.search(r"const CHAIN = \[([^\]]+)\]", open(os.path.join(ROOT, 'main.js'), encoding='utf-8').read()).group(1))
OUT = os.environ.get('OUT', os.path.join(ROOT, 'cards'))
todo = [i for i in IDS if not all(os.path.exists(os.path.join(OUT, i + e)) for e in ('.webp', '.big.webp'))]
if '--check' in sys.argv: sys.exit(1 if todo else 0)
from PIL import Image
from playwright.sync_api import sync_playwright
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    for i in todo:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        pg = b.new_page(viewport={'width': 1440, 'height': 900}); t = time.time()
        try:
            pg.goto(os.environ.get('APP', 'http://localhost:8765/') + '?lang=en&quality=' + os.environ.get('QUALITY', 'high') + '&nocine=1&xmas=0&wx=clear', timeout=120000)
            pg.wait_for_function('window.__pk && window.__pk.world()', timeout=120000)
            grab = lambda: Image.open(io.BytesIO(pg.screenshot(timeout=300000))).convert('RGB')
            ok = pg.evaluate("id => window.__pk.card(id)", i); pg.wait_for_timeout(2500); pg.evaluate("() => { for (let i = 0; i < 3; i++) window.__pk.renderNow(1 / 60); }")   # the picture you came out of has arrived by now
            grab().resize((560, 350), Image.LANCZOS).save(os.path.join(OUT, i + '.webp'), quality=78, method=6)
            pg.evaluate("() => window.__pk.cardBare()"); pg.wait_for_timeout(300)
            grab().save(os.path.join(OUT, i + '.big.webp'), quality=76, method=6)
            print(i, ok, round(time.time() - t), 's', flush=True)
        except Exception as e: print(i, 'failed', str(e)[:200], flush=True)
        b.close()
