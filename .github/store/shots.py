"""Store screenshots for Paytak. Env: APP, OUT, LANGS, SIZE."""
import asyncio, os
from playwright.async_api import async_playwright
APP = os.environ.get('APP', 'http://localhost:8765/')
OUT = os.environ.get('OUT', 'shots')
LANGS = os.environ.get('LANGS', 'en,tr').split(',')
SIZE = tuple(int(x) for x in os.environ.get('SIZE', '1920x1080').split('x'))
SCENES = [('1-meadow', 'meadow'), ('2-windmill', 'windmill'), ('3-castle', 'castle'), ('4-lighthouse', 'lighthouse'), ('5-coop', 'coop'), ('6-menu', 'menu'), ('7-park', 'park'), ('8-storm', 'storm'), ('9-style', 'style'), ('10-world', 'world'), ('11-drive', 'drive'), ('12-chase', 'chase'), ('13-magnet', 'magnet'), ('14-ropes', 'ropes'), ('15-survival', 'survival'), ('16-snow', 'snow'), ('17-skyroad', 'skyroad'), ('18-wild', 'wild'), ('19-peak', 'peak'), ('20-clocktower', 'clocktower')]
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS)
        # Store logo art (the title is added later by art.py): portrait poster and square box, English run only
        jobs = [(lang, fname, scene, SIZE) for lang in LANGS for fname, scene in SCENES]
        if 'en' in LANGS: jobs += [('en', 'art-poster-raw', 'poster', (1440, 2160)), ('en', 'art-box-raw', 'box', (1920, 1920))]
        for lang, fname, scene, size in jobs:
                ctx = await b.new_context(viewport={'width': size[0], 'height': size[1]}, device_scale_factor=1, locale=lang)
                pg = await ctx.new_page()
                errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)))
                await pg.goto(APP + '?lang=' + lang + '&quality=high', timeout=120000)
                await pg.wait_for_function('window.__pk && window.__pk.world()', timeout=120000)
                await pg.wait_for_timeout(500)
                ok = await pg.evaluate(f"() => window.__pk.shot('{scene}')")
                await pg.wait_for_timeout(6000 if scene == 'menu' else 400)
                path = os.path.join(OUT, fname + '.png' if fname.startswith('art-') else f'{lang}-{fname}.png')
                await pg.screenshot(path=path, timeout=600000)
                errs = [e for e in errs if 'Pointer Lock' not in e and 'pointer lock' not in e.lower()]
                print(path, ok, errs, flush=True)
                if errs or not ok: raise SystemExit('shot failed: ' + scene + ' ' + '; '.join(errs))
                await ctx.close()
        await b.close()
asyncio.run(main())
