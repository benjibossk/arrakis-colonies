"""Images of the CurseForge page, 1200 px wide.

    python curseforge_page.py RENDERS SCREENSHOTS OUT

RENDERS holds the local item, vehicle and ship renders, SCREENSHOTS the 1920x1080 game captures.
"""
import sys
from discord_cards import *
from ui_style import flag
R, S, O = [a.rstrip('/')+'/' for a in sys.argv[1:4]]
W = 1200

def cut(im, tol=14):
    """Remove the flat background, keep the subject."""
    im = im.convert('RGBA'); a = np.array(im).astype(int)
    diff = np.abs(a[..., :3]-a[1, 1, :3]).max(axis=2) > tol
    im.putalpha(Image.fromarray(diff.astype('uint8')*255))
    return im.crop(im.getbbox())

def fit(im, w, h):
    k = min(w/im.width, h/im.height)
    return im.resize((round(im.width*k), round(im.height*k)), Image.LANCZOS if k < 1 else Image.NEAREST)

def put(img, im, cx, cy):
    img.paste(im, (int(cx-im.width/2), int(cy-im.height/2)), im)

def save(img, name):
    img.convert('RGB').save(O+name+'.jpg', quality=88, optimize=True, progressive=True)

def title(t, h, seed):
    img = sandbg(W, h, seed)
    panel(img, (24, 20, W-24, 116))
    ptext(img, (0, 30), t, 14, 5, GOLD, (70, 40, 10), w_center=W)
    return img

def shots():
    save(Image.open('docs/curseforge/banner.png').convert('RGB').resize((1200, 375), Image.LANCZOS), 'header')
    for n, f in [('arrival', '01-crash-site'), ('colony', '02-colony'), ('guards', '03-harkonnen-guards'),
                 ('sandworm', '04-sandworm'), ('spice', '06-spice-field'), ('flight', '07-ornithopter')]:
        save(Image.open(S+f+'.png').convert('RGB').resize((1200, 675), Image.LANCZOS), n)

FLAG = {'hk': 'harkonnen', 'at': 'atreides', 'fr': 'fremen', 'co': 'corrino', 'ct': 'contrebande'}
HOUSES = [('hk', 'HOUSE HARKONNEN', LRED, 'Industry, fear and profit', (0, 4, 5, 7, 8)),
          ('at', 'HOUSE ATREIDES', TEAL, 'Honour, duty and loyalty', (0, 4, 5, 7, 8)),
          ('fr', 'THE FREMEN', (110, 170, 240), 'The desert is their home', (0, 4, 5, 7, 8)),
          ('co', 'HOUSE CORRINO', LVIO, 'The throne and its soldiers', (0, 4, 5, 7, 8)),
          ('ct', 'THE SMUGGLERS', GOLD, 'Everything has a price', (0, 4, 5, 7, 8)),
          ('bg', 'BENE GESSERIT', WHITE, 'Patience, plans and the Voice', (0, 7))]

def houses():
    for i, (k, name, col, line, who) in enumerate(HOUSES):
        img = sandbg(W, 400, 20+i)
        panel(img, (20, 18, W-20, 132), 3+i, col)
        ptext(img, (320, 24), name, 14, 5, col)
        ptext(img, (322, 90), line, 10, 3, WHITE)
        if k == 'bg':
            b = Image.open(R+'armes/bannieres.png').crop((20, 20, 285, 520))
        else:
            f = flag(FLAG[k]); b = Image.new('RGBA', (f.width+8, f.height+8), (222, 180, 120, 255))
            b.alpha_composite(f, (4, 4)); b = b.resize((b.width*4, b.height*4), Image.NEAREST)
        put(img, fit(cut(b), 250, 360), 170, 200)
        step = 820/len(who)
        for j, c in enumerate(who):
            p = person(k, c, 1); stand(img, p.resize((round(p.width*1.12), round(p.height*1.12)), Image.LANCZOS),
                                      int(330+step*(j+.5)), 380)
        save(img, 'house_'+k)

def gear():
    img = title('WEAPONS AND ARMOUR', 900, 31)
    ar = Image.open(R+'armes/ar.png').convert('RGB'); cw = ar.width/8
    for n in range(8):
        r, c = divmod(n, 4)
        x = (c*2+1)*cw
        put(img, fit(cut(ar.crop((int(x)+3, r*390+3, int(x+cw)-3, r*390+387))), 210, 250), 170+c*287, 262+r*262)
    a = Image.open(R+'peuples/armures.png').crop((0, 0, 1920, 284))
    put(img, fit(cut(a), 1150, 220), W/2, 766)
    save(img, 'gear')

def vehicles():
    img = title('VEHICLES', 520, 33)
    for i, (f, n) in enumerate([('sandbike', 'Sandbike'), ('buggy', 'Dune Buggy'), ('ornithopter', 'Ornithopter')]):
        put(img, fit(cut(Image.open(R+f'vehicules/{f}.png').crop((0, 0, 600, 600))), 370, 300), 210+i*390, 285)
        panel(img, (40+i*390, 440, 380+i*390, 500), 5+i)
        ptext(img, (40+i*390, 455), n, 10, 3, WHITE, w_center=340)
    save(img, 'vehicles')

def ships():
    img = title('FACTION SHIPS', 940, 36)
    for i, (f, n) in enumerate([('guild', 'Spacing Guild'), ('atreides', 'Atreides'), ('harkonnen', 'Harkonnen'),
                                ('corrino', 'Corrino'), ('smugglers', 'Smugglers')]):
        cx, cy = ((330, 260), (870, 260), (210, 660), (600, 660), (990, 660))[i]
        w = 500 if i < 2 else 370
        put(img, fit(cut(Image.open(R+f'voyages/{f}0.png'), 10), w, 270), cx, cy+10)
        panel(img, (cx-170, cy+165, cx+170, cy+225), 5+i)
        ptext(img, (cx-170, cy+180), n, 10, 3, WHITE, w_center=340)
    save(img, 'ships')

if __name__ == '__main__':
    shots(); houses(); gear(); vehicles(); ships()
