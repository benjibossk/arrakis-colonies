"""Discord cards, 1600x900. Text is kept large so it stays readable in a Discord thumbnail."""
from lib import *
import sys
OUT = sys.argv[1] if len(sys.argv) > 1 else IMG
W, H = 1600, 900
TEAL, LRED, LVIO, GREY = (90,190,160), (236,70,70), (180,120,230), (150,144,140)

def ptext(img, xy, s, size=10, scale=2, fill=WHITE, shadow=(0,0,0), w_center=None):
    """Same as lib.ptext, with a redrawn lowercase m: the font fills it in at these sizes."""
    f = font(size); asc, desc = f.getmetrics(); w = int(f.getlength(s))+2; h = asc+desc+2
    m = Image.new('L', (w, h), 0); d = ImageDraw.Draw(m); d.fontmode = '1'
    d.text((0, 0), s.replace('m', ' '), font=f, fill=255)
    base = f.getbbox('x')[3]; top = f.getbbox('x')[1]
    for i, ch in enumerate(s):
        if ch == 'm':
            x = round(f.getlength(s[:i]))
            d.point([(x+k, top) for k in (0, 1, 3)], fill=255)
            for k in (0, 2, 4): d.line((x+k, top+1, x+k, base-1), fill=255)
    m = m.resize((w*scale, h*scale), Image.NEAREST)
    x, y = xy
    if w_center: x += (w_center-int(f.getlength(s))*scale)//2
    x, y = int(x), int(y)
    if shadow: img.paste(Image.new('RGB', m.size, shadow), (x+scale, y+scale), m)
    img.paste(Image.new('RGB', m.size, fill), (x, y), m)
    return int(f.getlength(s))*scale, h*scale

def person(house, col, scale=2):
    """Cut one front-facing character out of a houses_*.png sheet."""
    im = load(f'houses_{house}.png').crop((col*150, 0, col*150+150, 212))
    a = np.array(im).astype(int)
    alpha = (np.abs(a - a[0, 0]).max(axis=2) > 6).astype('uint8')*255
    im.putalpha(Image.fromarray(alpha))
    im = im.crop(im.getbbox())
    return im.resize((im.width*scale, im.height*scale), Image.NEAREST)

def stand(img, im, cx, foot):
    d = ImageDraw.Draw(img)
    d.rectangle((cx-im.width//2+10, foot-16, cx+im.width//2+26, foot+8), fill=(122,76,40))
    img.paste(im, (cx-im.width//2, foot-im.height), im)

def intro():
    img = sandbg(W, H, 5)
    panel(img, (40, 36, 1560, 424))
    ptext(img, (0, 58), 'ARRAKIS COLONIES', 16, 10, GOLD, (70,40,10), w_center=W)
    ptext(img, (0, 262), 'Dune-inspired Minecraft modpack', 12, 5, WHITE, w_center=W)
    ptext(img, (0, 342), 'co-op colonies, Houses, spice, machines', 12, 4, OCRE, w_center=W)
    for i, (h, c) in enumerate([('hk',4),('at',4),('fr',5),('co',4),('ct',5),('bg',8)]):
        stand(img, person(h, c), 160+i*256, 836)
    ptext(img, (0, 846), 'Unofficial fan project, work in progress', 10, 3, WHITE, (40,20,8), w_center=W)
    img.save(OUT+'discord_intro.png')

# 0 not started, 1 started, 2 usable, 3 done. Estimated from the files in the repository.
COLS = ['People','Armour','Weapons','Banners','Camps','Quests','World','Ships']
ROWS = [('Harkonnen',LRED,(3,3,3,3,2,2,1,0)), ('Atreides',TEAL,(1,1,2,2,0,2,1,0)),
        ('Fremen',(110,170,240),(1,1,2,2,2,2,2,0)), ('Corrino',LVIO,(1,1,2,2,0,0,1,0)),
        ('Smugglers',GOLD,(1,1,2,2,0,0,0,0)), ('Bene Gesserit',WHITE,(1,0,0,0,0,0,0,0))]
LEVEL = [(58,54,58), (176,70,40), (226,164,60), (90,180,100)]

def progress():
    img = sandbg(W, H, 8); d = ImageDraw.Draw(img)
    panel(img, (30, 26, 1570, 874))
    ptext(img, (64, 40), 'PROGRESS BY HOUSE', 14, 7, GOLD, (70,40,10))
    x0, cw, y0, rh = 470, 134, 208, 88
    for i, c in enumerate(COLS):
        ptext(img, (x0+i*cw, y0-46), c, 10, 3, WHITE, w_center=cw)
    for r, (n, col, v) in enumerate(ROWS):
        y = y0+r*rh
        ptext(img, (64, y+14), n, 11, 4, col)
        for i, s in enumerate(v):
            x = x0+i*cw+9
            d.rectangle((x, y+6, x+cw-19, y+rh-12), fill=(12,10,12))
            for k in range(3):
                bx = x+7+k*34
                d.rectangle((bx, y+14, bx+29, y+rh-20), fill=LEVEL[s] if k < s else LEVEL[0])
    x = 64
    for s, t in enumerate(['not started','started','usable','done']):
        d.rectangle((x, 757, x+30, 787), fill=LEVEL[s], outline=(12,10,12), width=3)
        x += 44+ptext(img, (x+44, 752), t, 10, 4, WHITE)[0]+44
    ptext(img, (64, 814), 'Estimated from the repository files, not all tested in game', 10, 3, OCRE)
    img.save(OUT+'discord_progress.png')

def wanted():
    img = sandbg(W, H, 11)
    panel(img, (30, 26, 1570, 236))
    ptext(img, (0, 36), 'ARTISTS WANTED', 16, 9, GOLD, (70,40,10), w_center=W)
    ptext(img, (0, 178), 'Help us replace placeholder art', 10, 4, WHITE, w_center=W)
    cards = [('3D MODELLERS',LRED,['Ships, sandworm,','armour']), ('TEXTURES',LVIO,['Blocks, faces,','clothing']),
             ('BUILDERS',GOLD,['Camps and towns','for each House']), ('TRANSLATORS',TEAL,['Review the text','in your language'])]
    for i, (t, c, ls) in enumerate(cards):
        x, y = 30+(i%2)*560, 270+(i//2)*250
        panel(img, (x, y, x+536, y+222), 4+i, c)
        ptext(img, (x+28, y+16), t, 12, 5, c)
        for k, l in enumerate(ls): ptext(img, (x+28, y+100+k*54), l, 10, 4, WHITE)
    stand(img, person('hk', 5), 1262, 740); stand(img, person('fr', 5), 1462, 740)
    panel(img, (30, 776, 1570, 876), 9)
    ptext(img, (0, 796), 'Pick your roles, then say hello', 11, 4, WHITE, w_center=W)
    img.save(OUT+'discord_wanted.png')

intro(); progress(); wanted()
