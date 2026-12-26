"""Store pictures: eight scenes (raw/*.jpg, taken in the game) with a line of text on each, in every language. Env: OUT, LANGS."""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.environ.get('OUT', 'shots'); LANGS = os.environ.get('LANGS', 'en,tr').split(',')
SCENES = ['1-rope', '2-cooker', '3-attic', '4-people', '5-monkey', '6-pizza', '7-pan', '8-tv']
TEXT = {
    'en': ['Four friends, one rope', 'Beat the giant kitchen together', 'Tiny you. Giant house.', 'Make yourself', 'Not every toy is friendly', 'Or fight on a giant pizza', 'Careful, the pan is hot', 'Jump into the television'],
    'tr': ['Dört arkadaş, tek ip', 'Dev mutfağı birlikte yenin', 'Sen miniksin. Ev dev gibi.', 'Kendini yap', 'Her oyuncak dost değil', 'Ya da dev pizzada kapışın', 'Dikkat, tava sıcak', 'Televizyonun içine atla'],
    'de': ['Vier Freunde, ein Seil', 'Bezwingt zusammen die Riesenküche', 'Du winzig. Das Haus riesig.', 'Bau dich selbst', 'Nicht jedes Spielzeug ist nett', 'Oder kämpft auf der Riesenpizza', 'Vorsicht, die Pfanne ist heiß', 'Spring in den Fernseher'],
    'es': ['Cuatro amigos, una cuerda', 'Venced juntos a la cocina gigante', 'Tú, diminuto. La casa, gigante.', 'Créate a ti mismo', 'No todos los juguetes son amigos', 'O pelead sobre una pizza gigante', 'Cuidado, la sartén quema', 'Salta dentro del televisor'],
    'fr': ['Quatre amis, une corde', 'Affrontez ensemble la cuisine géante', 'Toi, minuscule. La maison, géante.', 'Crée ton double', 'Tous les jouets ne sont pas gentils', 'Ou battez-vous sur une pizza géante', 'Attention, la poêle est brûlante', 'Saute dans la télévision'],
    'it': ['Quattro amici, una corda', 'Battete insieme la cucina gigante', 'Tu minuscolo. La casa gigante.', 'Crea te stesso', 'Non tutti i giocattoli sono amici', 'O lottate su una pizza gigante', 'Attento, la padella scotta', 'Salta dentro il televisore'],
    'pt': ['Quatro amigos, uma corda', 'Vençam juntos a cozinha gigante', 'Você, minúsculo. A casa, gigante.', 'Crie você mesmo', 'Nem todo brinquedo é amigo', 'Ou lutem em uma pizza gigante', 'Cuidado, a frigideira está quente', 'Pule para dentro da TV'],
    'ru': ['Четыре друга, одна верёвка', 'Победите гигантскую кухню вместе', 'Ты крошечный. Дом огромный.', 'Создай себя', 'Не все игрушки добрые', 'Или деритесь на гигантской пицце', 'Осторожно, сковорода горячая', 'Прыгай в телевизор'],
    'ja': ['4人の友だち、1本のロープ', '力を合わせて巨大キッチンに挑め', 'きみは小さい。家は巨大。', '自分をつくろう', 'やさしいおもちゃばかりじゃない', '巨大ピザの上で対決', '気をつけて、フライパンは熱い', 'テレビの中へ飛びこもう'],
    'zh': ['四个朋友，一根绳子', '一起战胜巨大的厨房', '你很小，房子巨大。', '做一个自己', '不是每个玩具都友好', '也可以在巨型披萨上对战', '小心，平底锅很烫', '跳进电视里'],
}
CJK = ['/usr/share/fonts/opentype/noto/NotoSansCJK-Black.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc', '/usr/share/fonts/truetype/noto/NotoSansCJK-Bold.ttc']

def font(lang, size):
    if lang in ('ja', 'zh'):
        for p in CJK:
            if os.path.exists(p): return ImageFont.truetype(p, size, index=0 if lang == 'ja' else 2)
        raise SystemExit('no font for ' + lang)
    f = ImageFont.truetype(os.path.join(ROOT, 'vendor', 'fonts', 'nunito-%s-wght-normal.woff2' % ('cyrillic' if lang == 'ru' else 'latin')), size); f.set_variation_by_axes([1000]); return f

def runs(lang, text, size):
    """letters that are not in the main part of the font (ş, ğ, ı …) come from the other part"""
    a = font(lang, size)
    if lang in ('ja', 'zh'): return [(text, a)]
    b = ImageFont.truetype(os.path.join(ROOT, 'vendor', 'fonts', 'nunito-latin-ext-wght-normal.woff2'), size); b.set_variation_by_axes([1000]); la = font('en', size); out = []
    for c in text:
        o = ord(c); f = b if 0x100 <= o < 0x250 and o != 0x131 else la if o < 0x250 else a
        if out and out[-1][1] is f: out[-1][0] += c
        else: out.append([c, f])
    return out

def caption(im, lang, text):
    W, H = im.size; size = round(H * 0.092); S = 2
    while True:
        R = runs(lang, text, size * S); w = sum(f.getlength(t) for t, f in R)
        if w < W * S * 0.86: break
        size -= 2
    shade = Image.new('L', (1, H))
    for y in range(H): shade.putpixel((0, y), int(178 * max(0, 1 - y / (H * 0.30)) ** 1.2))
    im = im.copy(); im.paste(Image.new('RGB', (W, H), (34, 14, 40)), (0, 0), shade.resize((W, H)))
    band = Image.new('L', (W * S, round(size * 2.1) * S)); d = ImageDraw.Draw(band); x = (W * S - w) / 2
    for t, f in R: d.text((x, size * S * 1.38), t, font=f, fill=255, anchor='ls'); x += f.getlength(t)
    edge = band.filter(ImageFilter.GaussianBlur(size * S * 0.030)).point(lambda v: 255 if v > 14 else int(v * 255 / 14)); q = (W, band.height // S); band = band.resize(q, Image.LANCZOS); edge = edge.resize(q, Image.LANCZOS); top = round(H * 0.022)
    for k in range(max(2, round(size * 0.07)), 0, -1): im.paste(Image.new('RGB', q, (38, 14, 18)), (0, top + k), edge)
    im.paste(Image.new('RGB', q, (66, 26, 24)), (0, top), edge); im.paste(Image.new('RGB', q, (255, 250, 238)), (0, top), band); return im

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for lang in LANGS:
        for i, name in enumerate(SCENES):
            im = Image.open(os.path.join(HERE, 'raw', name + '.jpg')).convert('RGB'); p = os.path.join(OUT, f'{lang}-{name}.png'); caption(im, lang, TEXT[lang][i]).save(p, optimize=True); print(p, os.path.getsize(p) // 1024, 'KB', flush=True)
