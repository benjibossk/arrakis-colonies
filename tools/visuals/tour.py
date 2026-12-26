# -*- coding: utf-8 -*-
"""Picture grids of the README, built from in-game screenshots.

    MINECRAFT_JAR=<client 1.21.1 jar> python tools/visuals/tour.py <folder with the screenshots>

The sources are the pictures posted in the project's Discord #showcase channel.
Each tile is named by a fragment of the source file name. The frames are the ones of ui_style.py."""
import sys
from PIL import Image
from ui_style import *

M, GAP = 8, 5  # margin and gap, logical pixels

def source(folder, key, box=None):
    im = shot(folder, key)
    if box:  # crop, in fractions of the source
        im = im.crop(tuple(round(v * (im.width, im.height)[i % 2]) for i, v in enumerate(box)))
    return im

def framed(c, x, y, w, h, pic, text=None):
    """A screenshot in a double edge, its caption on a plate below it. Returns the height used."""
    total = h + 8 + (13 if text else 0)
    c.panel(x, y, x + w, y + total, SANDST, 244, 2, 2, inner=False)
    c.d.rectangle((x + 3, y + 3, x + w - 3, y + h + 4), fill=(0, 0, 0, 0), outline=BRONZE + (255,))
    c.under.append((cover(pic, (w - 7) * SCALE, h * SCALE), x + 4, y + 4))
    if text:
        if width(text) > w - 8:
            raise SystemExit('caption too long: ' + text)
        c.text(x + w // 2, y + h + 9, text, BONE, True)
    return total

def grid(folder, name, title, sub, cols, ratio, tiles):
    w = (W - 2 * M - (cols - 1) * GAP) // cols
    h = round((w - 7) * ratio)
    cells = [(source(folder, key, box[0] if box else None), text) for key, text, *box in tiles]
    rows = (len(cells) + cols - 1) // cols
    th = h + 8 + (13 if cells[0][1] else 0)
    top = Canvas(200).heading(title, sub)
    c = Canvas(top + rows * (th + GAP) - GAP + M)
    c.heading(title, sub, SANDST)
    # the layer under the frames is plain basalt, the pictures go on it
    for i, (pic, text) in enumerate(cells):
        framed(c, M + (i % cols) * (w + GAP), top + (i // cols) * (th + GAP), w, h, pic, text)
    save_jpg(c.render(None), name)

SHIP_NAMES = ['Assault ornithopter', 'Carryall', 'Sandcrawler', 'Escape pod', 'Fremen transport', 'Atreides frigate',
              'Imperial frigate', 'Harkonnen frigate', 'Smuggler frigate', 'Harkonnen transport', 'Spice harvester',
              "Irulan's ship", 'Manta ornithopter', 'Scout ornithopter', 'Shuttle', 'Transport ornithopter',
              'Troop transport', 'Worm catcher']

def ship_models(folder, name, title, sub):
    """The board of renders is cut into its 3 x 6 cells; their small labels are replaced."""
    board = shot(folder, 'block_ships')
    cw, ch = board.width // 3, board.height // 6
    w = (W - 2 * M - 2 * GAP) // 3
    h = 52
    th = h + 8 + 13
    top = Canvas(200).heading(title, sub)
    c = Canvas(top + 6 * (th + GAP) - GAP + M)
    c.heading(title, sub, SANDST)
    for i, text in enumerate(SHIP_NAMES):
        x, y = (i % 3) * cw, (i // 3) * ch
        framed(c, M + (i % 3) * (w + GAP), top + (i // 3) * (th + GAP), w, h,
               board.crop((x, y + 32, x + cw, y + ch)), text)
    save_jpg(c.render(None), name)

GRIDS = [
    ('tour_worlds.jpg', 'THE WORLDS', 'Screenshots from the game', 2, .5625, [
        ('arrakis_rocks', 'Arrakis'), ('caladan_coast', 'Caladan'),
        ('giedi_prime', 'Giedi Prime'), ('kaitain_gardens', 'Kaitain'),
        ('T2042_0_p0', 'Wallach IX'), ('show_salusa', 'Salusa Secundus', (.5, 0, 1, .5))]),
    ('tour_places_arrakis.jpg', 'PLACES ON ARRAKIS', 'Screenshots from the game', 2, .5625, [
        ('T1936_0_show1', "Keep of Muad'Dib"), ('show_carthag', 'Carthag behind the Shield Wall'),
        ('T2132_0_v0', 'Terraformer'), ('T2154_0_v0', 'House of the Guild'),
        ('T2014_0_show0', "Veterans' quarter"), ('T1908_2_2', 'Fremen ruins'),
        ('T1835_0_show', 'Temple of the desert', (0, 0, .5, .5)), ('T0141_2_sietch', 'Fremen sietch')]),
    ('tour_places_worlds.jpg', 'ON OTHER WORLDS', 'Screenshots from the game', 2, .5625, [
        ('T0141_4_caladan_keep', 'Keep on Caladan'), ('T0141_6_giedi_arena', 'Arena on Giedi Prime'),
        ('T2213_0_v0', 'Banquet hall of Kaitain'), ('T2042_1_p1', 'Bene Gesserit domes, Wallach IX')]),
    ('tour_colonies.jpg', 'COLONY STYLES', 'One building style for each House', 2, .5625, [
        ('T1639_0_icone', 'Atreides of Arrakis'), ('2_ca_3', 'Atreides of Caladan'),
        ('2_hk_3', 'Harkonnen'), ('2_co_3', 'Corrino'),
        ('2_fr_3', 'Fremen'), ('2_sm_3', 'Smugglers'),
        ('2_bg_3', 'Bene Gesserit'), ('0_mp1', 'Arrakeen of the Emperor (end game)')]),
    ('tour_people.jpg', 'THE PEOPLE', 'Each House in its own colours', 1, .35, [('houses_1', None, (0, 0, .94, 1)), ('houses_2', None, (0, 0, .94, 1))]),
    ('tour_armour.jpg', 'ARMOUR', 'The six Houses, each with its weapon', 1, .31, [('armures_post', None)]),
    ('tour_worm.jpg', 'THE DEEP DESERT', 'Sandworms, spice and wildlife', 2, .5625, [
        ('show_sizes', 'Four sizes (test platform)'), ('show_worm2', 'Riding a young worm'),
        ('1114_2_spice', 'A spice blow'), ('T0043_0_show', 'Wildlife and patrols')]),
    ('tour_ships.jpg', 'ORNITHOPTERS', 'Screenshots from the game', 2, .5625, [
        ('vol_a', 'Transport ornithopter in flight'), ('sc_jeu', 'Scout ornithopter', (0, 0, .5, .334))]),
    ('tour_war.jpg', 'WAR AND TRADE', 'Raids, votes, the arena and the quest book', 2, .5625, [
        ('war_raid', 'A raid on your colony'), ('05.18.30', 'CHOAM shares and votes'),
        ('04.55.43', 'The arena of Giedi Prime'), ('story_bg', 'One quest story per House')]),
    ('tour_warstory.jpg', 'THE WAR STORY', 'Screenshots from the game', 2, .5625, [
        ('choose_house', 'First, choose your House'), ('front_squads', 'Squads at the front depot'),
        ('squad_on', 'A squad on the sand'), ('dig_shrine', 'A field dig'),
        ('era4_cart', 'Age 4: a cart and its guards'), ('age_window', 'A second cycle: legacies kept')]),
    ('tour_late.jpg', 'LATE GAME', 'What waits at the end', 2, .5625, [
        ('show_green', 'Greening Arrakis'), ('show_atomic2', 'Family atomics'),
        ('s6_hold', "In the Heighliner's hold"), ('show_jihad', 'The Jihad on other worlds'),
        ('T0246_0_t2', 'Enfeil: the gun tower'), ('T0246_2_w2', 'Enfeil: after the fall')]),
]

if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    for g in GRIDS:
        grid(sys.argv[1], *g)
    ship_models(sys.argv[1], 'tour_ship_models.jpg', 'SHIP MODELS', 'Renders of the models, not screenshots')
