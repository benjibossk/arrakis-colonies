# -*- coding: utf-8 -*-
"""Picture grids of the README, built from in-game screenshots.

    python tools/visuals/tour.py <folder with the screenshots>

The sources are the pictures posted in the project's Discord #showcase channel.
Each tile is named by a fragment of the source file name."""
import glob, io, os, sys
from PIL import Image, ImageDraw, ImageFont
from lib import IMG, FONT

W, GAP, BG = 1600, 8, (24, 22, 24)

def source(folder, key, box=None):
    hits = sorted(f for f in glob.glob(os.path.join(folder, '*')) if key in os.path.basename(f))
    if len(hits) != 1:
        raise SystemExit('%s: %d files match' % (key, len(hits)))
    im = Image.open(hits[0]).convert('RGB')
    if box:  # crop, in fractions of the source
        im = im.crop(tuple(round(v * (im.width, im.height)[i % 2]) for i, v in enumerate(box)))
    return im

def cover(im, w, h):
    r = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * r)), max(h, round(im.height * r))), Image.LANCZOS)
    x, y = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((x, y, x + w, y + h))

def caption(tile, text):
    f = ImageFont.truetype(FONT, 30)
    d = ImageDraw.Draw(tile)
    w = int(d.textlength(text, font=f))
    if w > tile.width - 24:
        raise SystemExit('caption too long: ' + text)
    d.rectangle((0, tile.height - 48, w + 24, tile.height), fill=BG)
    d.text((12, tile.height - 41), text, font=f, fill=(240, 232, 216))

def save(im, name):
    for q in range(85, 40, -3):
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=q, optimize=True, progressive=True)
        if b.tell() < 400_000:
            break
    open(IMG + name, 'wb').write(b.getvalue())
    print(name, im.size, q, b.tell() // 1024, 'KB')

def grid(folder, name, cols, ratio, tiles):
    w = (W - (cols - 1) * GAP) // cols
    h = round(w * ratio)
    rows = (len(tiles) + cols - 1) // cols
    out = Image.new('RGB', (W, rows * h + (rows - 1) * GAP), BG)
    for i, (key, text, *box) in enumerate(tiles):
        tile = cover(source(folder, key, box[0] if box else None), w, h)
        if text:
            caption(tile, text)
        out.paste(tile, ((i % cols) * (w + GAP), (i // cols) * (h + GAP)))
    save(out, name)

GRIDS = [
    ('tour_worlds.jpg', 2, .5625, [
        ('arrakis_rocks', 'Arrakis'), ('caladan_coast', 'Caladan'),
        ('giedi_prime', 'Giedi Prime'), ('kaitain_gardens', 'Kaitain'),
        ('T2042_0_p0', 'Wallach IX'), ('show_salusa', 'Salusa Secundus', (.5, 0, 1, .5))]),
    ('tour_places_arrakis.jpg', 2, .5625, [
        ('T1936_0_show1', "Keep of Muad'Dib"), ('show_carthag', 'Carthag behind the Shield Wall'),
        ('T2132_0_v0', 'Terraformer'), ('T2154_0_v0', 'House of the Guild'),
        ('T2014_0_show0', "Veterans' quarter"), ('T1908_2_2', 'Fremen ruins'),
        ('T1835_0_show', 'Temple of the desert', (0, 0, .5, .5)), ('T0141_2_sietch', 'Fremen sietch')]),
    ('tour_places_worlds.jpg', 2, .5625, [
        ('T0141_4_caladan_keep', 'Keep on Caladan'), ('T0141_6_giedi_arena', 'Arena on Giedi Prime'),
        ('T2213_0_v0', 'Banquet hall of Kaitain'), ('T2042_1_p1', 'Bene Gesserit domes, Wallach IX')]),
    ('tour_colonies.jpg', 2, .5625, [
        ('T1639_0_icone', 'Atreides of Arrakis'), ('2_ca_3', 'Atreides of Caladan'),
        ('2_hk_3', 'Harkonnen'), ('2_co_3', 'Corrino'),
        ('2_fr_3', 'Fremen'), ('2_sm_3', 'Smugglers'),
        ('2_bg_3', 'Bene Gesserit'), ('0_mp1', 'Arrakeen of the Emperor (end game)')]),
    ('tour_people.jpg', 1, .35, [('houses_1', None, (0, 0, .94, 1)), ('houses_2', None, (0, 0, .94, 1))]),
    ('tour_armour.jpg', 1, .31, [('armures_post', None)]),
    ('tour_worm.jpg', 2, .5625, [
        ('show_sizes', 'Four sizes (test platform)'), ('show_worm2', 'Riding a young worm'),
        ('1114_2_spice', 'A spice blow'), ('T0043_0_show', 'Wildlife and patrols')]),
    ('tour_ships.jpg', 2, .5625, [
        ('vol_a', 'Transport ornithopter in flight'), ('sc_jeu', 'Scout ornithopter', (0, 0, .5, .334))]),
    ('tour_ship_models.jpg', 1, .84375, [('block_ships', None)]),
    ('tour_war.jpg', 2, .5625, [
        ('war_raid', 'A raid on your colony'), ('05.18.30', 'CHOAM shares and votes'),
        ('04.55.43', 'The arena of Giedi Prime'), ('story_bg', 'One quest story per House')]),
    ('tour_late.jpg', 2, .5625, [
        ('show_green', 'Greening Arrakis'), ('show_atomic2', 'Family atomics'),
        ('s6_hold', "In the Heighliner's hold"), ('show_jihad', 'The Jihad on other worlds'),
        ('T0246_0_t2', 'Enfeil: the gun tower'), ('T0246_2_w2', 'Enfeil: after the fall')]),
]

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    for g in GRIDS:
        grid(sys.argv[1], *g)
