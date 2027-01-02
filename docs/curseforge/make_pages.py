# -*- coding: utf-8 -*-
"""Pictures of the ten CurseForge pages (the modpack and our nine mods), in the style of the
in-game interface (tools/visuals/ui_style.py).

    set MINECRAFT_JAR=<game folder>/versions/1.21.1/1.21.1.jar
    python docs/curseforge/make_pages.py [name ...]

Sources: game screenshots in docs/img/showcase and docs/curseforge/shots, the model renders of
docs/img and docs/curseforge/img, House flags and planet files of the repository. Nothing is
generated or retouched by an image AI; the pictures are only cropped, resized and framed.
The captions state what is a screenshot, what is a model render and what is a drawn card.
Output: docs/curseforge/img/, 1200 px wide, under 600 KB each."""
import glob, io, json, os, sys
from pathlib import Path
from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools' / 'visuals'))
import ui_style as ui

ui.SCALE, ui.W = 3, 400
S, W = 3, 400
OUT = ROOT / 'docs' / 'curseforge' / 'img'
SHOWCASE = ROOT / 'docs' / 'img' / 'showcase'
SHOTS = ROOT / 'docs' / 'curseforge' / 'shots'
LIMIT = 590_000


def show(key):
    """A full-size showcase screenshot, by the end of its file name (without extension)."""
    hits = [f for f in glob.glob(str(SHOWCASE / '*.webp')) if os.path.basename(f)[:-5].endswith(key)]
    if len(hits) != 1:
        raise SystemExit('%s: %d files match' % (key, len(hits)))
    return Image.open(hits[0]).convert('RGB')


def own(name):
    return Image.open(SHOTS / (name + '.jpg')).convert('RGB')


def crop(im, box):
    """Crop given in fractions of the picture."""
    x0, y0, x1, y1 = box
    return im.crop((round(x0 * im.width), round(y0 * im.height), round(x1 * im.width), round(y1 * im.height)))


def save(im, name):
    for q in range(90, 40, -4):
        b = io.BytesIO()
        im.convert('RGB').save(b, 'JPEG', quality=q, optimize=True, progressive=True)
        if b.tell() < LIMIT:
            break
    (OUT / (name + '.jpg')).write_bytes(b.getvalue())
    print(name, im.size, q, b.tell() // 1024, 'KB')


def sand(h, key='coriolis-storm-2', dim=0.22):
    """Page background: a darkened screenshot."""
    im = ui.cover(show(key), W * S // 3, h * S // 3)
    return ImageEnhance.Brightness(im).enhance(dim).resize((W * S, h * S), Image.BILINEAR)


# --- headers ---------------------------------------------------------------

def header(name, photo, eyebrow, title, sub, focus=0.5):
    """1200x450: the screenshot full width, the title on a panel at the bottom."""
    h = 150
    pw, ph = W * S, h * S
    r = max(pw / photo.width, ph / photo.height)
    im = photo.resize((max(pw, round(photo.width * r)), max(ph, round(photo.height * r))), Image.LANCZOS)
    y = round((im.height - ph) * focus)
    x = (im.width - pw) // 2
    bg = im.crop((x, y, x + pw, y + ph))
    c = ui.Canvas(h, W)
    half = max(ui.title_width(title, 2), ui.width(sub), ui.width(eyebrow)) // 2 + 14
    if half > W // 2 - 4:
        raise SystemExit('header text too wide: ' + name)
    c.panel(W // 2 - half, 89, W // 2 + half, h - 5, alpha=232)
    c.text(W // 2, 95, eyebrow, ui.SANDST, center=True)
    c.title(W // 2, 108, title, ui.BONE, 2, True)
    c.text(W // 2, 129, sub, ui.DIM, center=True)
    save(c.render(bg), 'head_' + name)


# --- section bands -------------------------------------------------------

def band(name, title, key, focus=0.5):
    h = 34
    photo = show(key)
    r = W * S / photo.width
    im = photo.resize((W * S, round(photo.height * r)), Image.LANCZOS)
    y = round((im.height - h * S) * focus)
    bg = ImageEnhance.Brightness(im.crop((0, y, W * S, y + h * S))).enhance(0.55)
    c = ui.Canvas(h, W)
    half = ui.title_width(title, 2) // 2 + 16
    c.panel(W // 2 - half, 3, W // 2 + half, h - 4, alpha=230, inner=False)
    c.title(W // 2, 9, title, ui.BONE, 2, True)
    c.relief(W // 2 - half + 10, W // 2 + half - 10, 25)
    save(c.render(bg), 'band_' + name)


# --- framed cards ----------------------------------------------------------

def card(name, title, text, rows, bg_key='coriolis-storm-2'):
    """A panel with a title, a line of text and rows of framed pictures.
    rows: list of lists of (picture, caption); the pictures of a row share its width."""
    inner, gap = W - 24, 6
    head = 10
    lines = ui.wrap(text, inner) if text else []
    if title:
        head += 14
    head += len(lines) * 11 + (4 if lines else 0)
    plan, y = [], head
    for row in rows:
        w = (inner - gap * (len(row) - 1)) // len(row)
        # one height per row, that of the first picture: the others are centre-cropped to it
        first = row[0][0]
        ph = round(w * first.height / first.width)
        caps = [ui.wrap(cap, w) if cap else [] for _, cap in row]
        x = 12 + (inner - (w * len(row) + gap * (len(row) - 1))) // 2
        for (im, _), cap in zip(row, caps):
            plan.append((im, cap, x, y, w, ph))
            x += w + gap
        y += ph + max(len(c_) for c_ in caps) * 11 + 9
    h = y + 4
    c = ui.Canvas(h, W)
    c.panel(3, 3, W - 4, h - 4, alpha=242)
    y = 10
    if title:
        if ui.title_width(title, 1) > inner:
            raise SystemExit('card title too wide: ' + name)
        c.title(W // 2, y, title, ui.SANDST, 1, True)
        y += 14
    for line in lines:
        c.text(W // 2, y, line, ui.BONE, center=True)
        y += 11
    for im, cap, x, y, w, ph in plan:
        c.d.rectangle((x - 1, y - 1, x + w, y + ph), outline=ui.BRONZE + (255,))
        method = Image.NEAREST if im.width < w * S / 1.5 else Image.LANCZOS
        r = max(w * S / im.width, ph * S / im.height)
        big = im.resize((max(w * S, round(im.width * r)), max(ph * S, round(im.height * r))), method)
        ox, oy = (big.width - w * S) // 2, (big.height - ph * S) // 2
        c.over.append((big.crop((ox, oy, ox + w * S, oy + ph * S)), x, y))
        for i, line in enumerate(cap):
            c.text(x + w // 2, y + ph + 3 + i * 11, line, ui.DIM, center=True)
    save(c.render(sand(h, bg_key)), name)


def one(name, photo, caption):
    card(name, None, None, [[(photo, caption)]])


# --- Houses ------------------------------------------------------------------

HOUSES = [
    ('at', 'ATREIDES', ui.ATREIDES, 'atreides', 'Caladan', 'easy', 'Honour, water and loyal soldiers.', 'style-caladan-1'),
    ('hk', 'HARKONNEN', ui.HARKONNEN, 'harkonnen', 'Giedi Prime', 'normal', 'Industry, spice and fear.', 'style-harkonnen-1'),
    ('co', 'CORRINO', ui.CORRINO, 'corrino', 'Kaitain', 'normal', 'The throne and its soldiers.', 'style-corrino-1'),
    ('sm', 'SMUGGLERS', ui.SMUGGLERS, 'contrebande', 'Arrakis', 'hard', 'Everything has a price.', 'style-smugglers-1'),
    ('bg', 'BENE GESSERIT', ui.BENE_GESSERIT, 'bene_gesserit', 'Wallach IX', 'hard', 'Patience, plans and the Voice.', 'style-bene-gesserit-1'),
    ('fr', 'FREMEN', ui.FREMEN, 'fremen', 'Arrakis', 'very hard', 'The desert is their home.', 'style-fremen-1'),
]


def house(code, name, colour, flag, world, difficulty, line, key):
    h = 132
    c = ui.Canvas(h, W)
    c.panel(3, 3, W - 4, h - 4, edge=colour, alpha=242)
    f = ui.flag(flag)
    k = min(44 * S / f.width, 104 * S / f.height)
    f = f.resize((round(f.width * k), round(f.height * k)), Image.NEAREST)
    c.over.append((f, 12 + (44 - f.width // S) // 2, (h - f.height // S) // 2))
    c.title(62, 22, name, colour, 1, sp=4)
    y = c.para(62, 40, line, 134) + 6
    c.text(62, y, 'Start: ' + world, ui.SANDST)
    c.text(62, y + 11, 'Difficulty: ' + difficulty, ui.SANDST)
    c.text(62, y + 26, 'Right: its colony style', ui.DIM)
    # the buildings stand in the middle of the capture
    photo = ui.cover(crop(show(key), (0.04, 0.08, 0.96, 0.80)), 188 * S, 112 * S)
    c.d.rectangle((200, 9, 389, 122), outline=colour + (255,))
    c.over.append((photo, 201, 10))
    save(c.render(sand(h)), 'house_card_' + code)


# --- drawn cards ---------------------------------------------------------

def contents_card():
    """The table of contents of the guide, from the entry files of the modpack (not a screenshot)."""
    book = ROOT / 'pack/kubejs/assets/dune/patchouli_books/guide/en_us'
    cats = {}
    for f in (book / 'categories').glob('*.json'):
        d = json.loads(f.read_text(encoding='utf-8'))
        cats['dune:' + f.stem] = (d.get('sortnum', 0), d['name'], [])
    for f in (book / 'entries').rglob('*.json'):
        d = json.loads(f.read_text(encoding='utf-8'))
        cats[d['category']][2].append((d.get('sortnum', 0), d['name']))
    cats = sorted(cats.values())
    h = 34 + 12 * max(len(e) for _, _, e in cats) + 30
    c = ui.Canvas(h, W)
    c.panel(3, 3, W - 4, h - 4, alpha=242)
    c.title(W // 2, 10, 'WHAT THE GUIDE COVERS', ui.SANDST, 1, True)
    w = (W - 30) // len(cats)
    for i, (_, name, entries) in enumerate(cats):
        x = 15 + i * w
        c.text(x + w // 2, 28, name, ui.BONE, center=True)
        c.d.line((x + 20, 38, x + w - 20, 38), fill=ui.BRONZE + (255,))
        for j, (_, entry) in enumerate(sorted(entries)):
            c.text(x + w // 2, 43 + j * 12, entry, ui.DIM, center=True)
    c.text(W // 2, h - 17, 'Drawn from the entry titles: not a screenshot', ui.DIM, center=True)
    save(c.render(sand(h)), 'dune-guide_2')


def planets_card():
    """The six planet files of the world data mod, with their values."""
    order = ['arrakis', 'caladan', 'giedi_prime', 'kaitain', 'salusa_secundus', 'wallach_ix']
    h = 34 + 12 * len(order) + 26
    c = ui.Canvas(h, W)
    c.panel(3, 3, W - 4, h - 4, alpha=242)
    c.title(W // 2, 10, 'SIX PLANET ENTRIES', ui.SANDST, 1, True)
    cols = [(24, 'Planet'), (178, 'Gravity'), (248, 'Temperature'), (340, 'Tier')]
    for x, label in cols:
        c.text(x, 28, label, ui.SANDST)
    c.d.line((20, 39, W - 20, 39), fill=ui.BRONZE + (255,))
    names = {'wallach_ix': 'Wallach IX'}
    for j, key in enumerate(order):
        d = json.loads((ROOT / 'datapacks/arrakis/data/ad_astra/planets' / (key + '.json')).read_text(encoding='utf-8'))
        y = 44 + j * 12
        for (x, _), v in zip(cols, [names.get(key, key.replace('_', ' ').title()), str(d['gravity']),
                                    str(d['temperature']), str(d['tier'])]):
            c.text(x, y, v, ui.BONE)
    c.text(W // 2, h - 17, 'Values read from the planet files of the mod', ui.DIM, center=True)
    save(c.render(sand(h)), 'dune-world_1')


def cloths():
    """The six views drawn behind the House choice screen of the interface mod."""
    tex = ROOT / 'mods-src/dune-ui/src/main/resources/assets/dune_ui/textures/gui'
    views = [(Image.open(tex / (key + '.png')).convert('RGB'), label)
             for key, label in [('atreides', 'Atreides'), ('harkonnen', 'Harkonnen'), ('corrino', 'Corrino'),
                                ('bene_gesserit', 'Bene Gesserit'), ('fremen', 'Fremen'), ('smugglers', 'Smugglers')]]
    card('dune-ui_2', 'BEHIND THE CHOICE SCREEN', 'The view shown for each House, taken in test worlds.',
         [views[0:3], views[3:]])


# --- the set -------------------------------------------------------------

def modpack():
    header('modpack', show('keep-of-muaddib-1'), 'AN UNOFFICIAL, COOPERATIVE MODPACK', 'ARRAKIS COLONIES',
           'Minecraft 1.21.1 - NeoForge - early beta', 0.35)
    band('survive', 'THE DESERT', 'hunts-and-deep-sand-2', 0.55)
    band('colony', 'YOUR COLONY', 'arrakeen-2', 0.4)
    band('houses', 'SIX HOUSES', 'house-citizens-1', 0.5)
    band('war', 'WAR AND TRADE', 'arrakeen-3', 0.55)
    band('travel', 'OTHER WORLDS', 'wallach-domes-2', 0.4)
    band('gallery', 'GALLERY', 'places-of-the-films-2', 0.5)
    band('beta', 'AN EARLY BETA', 'other-planets-3', 0.5)
    card('card_desert', 'SURVIVE, THEN HARVEST', 'Heat, thirst, storms and sandworms on the open sand.',
         [[(show('worm-approach-2'), 'A worm on its way: a column of dust'), (show('first-week-3'), 'On a spice field, with a buggy')]])
    card('card_colony', 'FOUND A COLONY', 'MineColonies citizens and guards, in the building style of your House.',
         [[(show('arrakeen-1'), 'Arrakeen, the Atreides city'), (show('builder-house-plans-1'), 'Building plans of House Corrino')]])
    card('card_war', 'SIX HOUSES AT WAR', 'Daily orders, front operations, raids and contracts.',
         [[(show('war-of-the-houses-1'), 'Atreides soldiers in a Harkonnen colony'), (show('raid-camps-1'), 'A Harkonnen camp')]])
    card('card_travel', 'LEAVE THE PLANET', 'The Spacing Guild carries you between worlds, for solari or spice.',
         [[(show('other-planets-1'), 'A keep on another world'), (show('kaitain-banquet-1'), 'A banquet hall of Kaitain')]])
    for row in HOUSES:
        house(*row)
    for i, (key, caption) in enumerate([
            ('first-flight-1', 'Flying over the rocks of Arrakis'), ('carthag-1', 'Carthag, the Harkonnen city'),
            ('atomics-2', 'Riding a sandworm'), ('wallach-domes-1', 'The domes of Wallach IX, from above'),
            ('throne-room-1', 'An Atreides hall'), ('harkonnen-outposts-1', 'A Harkonnen bunker in the sand'),
            ('green-arrakis-1', 'Late game: grass on Arrakis'), ('coriolis-storm-2', 'A crashed ornithopter on the open sand')], 1):
        one('gal_%d' % i, show(key), caption)


def guide():
    header('dune-guide', show('other-planets-2'), 'ARRAKIS COLONIES - OUR MOD', 'GUIDE BOOK',
           'Needs Patchouli - pages come with the modpack')
    one('dune-guide_1', own('guide_book_fr'), 'The book open in a French game client (cropped screenshot)')
    contents_card()


def world():
    header('dune-world', show('wallach-domes-4'), 'ARRAKIS COLONIES - OUR MOD', 'WORLD DATA',
           'Planet entries for Ad Astra and team names', 0.85)
    planets_card()
    one('dune-world_2', Image.open(ROOT / 'docs/img/tour_worlds.jpg').convert('RGB'),
        'Worlds of the modpack: the terrain ships with the pack, not with this file')


def pillards():
    header('dune-pillards', show('war-of-the-houses-2'), 'DUNE', 'OUTFITS AND SHIELDS',
           'House armour, weapons, banners and Holtzman shields', 0.6)
    one('dune-pillards_1', show('holtzman-shields-2'), 'A Holtzman shield, before and at the moment of a hit')
    one('dune-pillards_2', Image.open(ROOT / 'docs/img/tour_armour.jpg').convert('RGB'), 'Armour sets of the Houses, each with its weapon')
    one('dune-pillards_3', Image.open(ROOT / 'docs/img/tour_people.jpg').convert('RGB'), 'Outfits of the people of the Houses')
    one('dune-pillards_4', show('style-atreides-2'), 'One of the colony styles (Atreides of Arrakis), on a test platform')
    styles = [('atreides', 'Atreides of Arrakis'), ('caladan', 'Atreides of Caladan'), ('harkonnen', 'Harkonnen'),
              ('corrino', 'Corrino'), ('fremen', 'Fremen'), ('smugglers', 'Smugglers'),
              ('bene-gesserit', 'Bene Gesserit'), ('emperor-paul', 'Arrakeen of the Emperor')]
    pics = [(show('style-%s-1' % k), n) for k, n in styles]
    card('dune-pillards_5', 'EIGHT BUILDING STYLES', 'For MineColonies. Screenshots.', [pics[i:i + 2] for i in range(0, 8, 2)])


def creatures():
    header('dune-creatures', own('wolves'), 'DUNE', 'CREATURES', 'Wildlife and soldiers of the worlds of Dune', 0.58)
    one('dune-creatures_1', show('planet-life-1'),
        'Animals and patrols of four worlds (soldiers in House outfits need Outfits and Shields)')
    box = (0.2, 0.2, 0.8, 0.8)
    card('dune-creatures_2', 'SOME OF THE ANIMALS', 'Screenshots from test worlds.',
         [[(crop(own('scorpion'), box), 'Desert Scorpion'), (crop(own('bull'), box), 'Caladan Bull')],
          [(crop(own('tiger'), box), 'Laza Tiger'), (crop(own('wolves'), (0.12, 0.2, 0.72, 0.8)), 'D-wolves')]])
    one('dune-creatures_3', show('sardaukar-ranks-1'), 'Sardaukar at a spaceport, here with the outfits mod')


def vehicles():
    header('dune-vehicles', show('first-week-4'), 'DUNE', 'VEHICLES', 'Cars, sled and ornithopter', 0.55)
    old = Image.open(OUT / 'vehicles.jpg').convert('RGB')
    row = [(old.crop((40, 140, 400, 440)), 'Sandbike: 1 seat'), (old.crop((420, 140, 780, 440)), 'Buggy: 4 seats'),
           (old.crop((830, 140, 1180, 440)), 'Ornithopter: 2 seats')]
    card('dune-vehicles_1', 'THE FIRST THREE', 'Model renders made by the project, not screenshots.', [row])
    one('dune-vehicles_2', show('first-week-3'), 'The buggy parked on a spice field')
    one('dune-vehicles_3', own('scarab'), 'The suspensor scarab, the closed car of a noble House')


def worms():
    header('dune-worms', show('shai-hulud-2'), 'DUNE', 'SANDWORMS', 'A modified fork of Desert Behemoths', 0.45)
    one('dune-worms_1', show('shai-hulud-1'), 'The four sizes side by side on a test platform')
    one('dune-worms_2', show('atomics-2'), 'Riding a worm (maker hooks come with the modpack)')
    one('dune-worms_3', show('shai-hulud-3'), 'The segmented back of a worm')
    one('dune-worms_4', show('shai-hulud-2'), 'A player in front of a giant worm')


def ships():
    header('dune-ships', show('carryall-lift-1'), 'DUNE', 'SHIPS', 'Walkable craft, for Sable', 0.4)
    one('dune-ships_1', show('worm-approach-1'), 'A carryall lifting a crawler')
    one('dune-ships_2', show('eighteen-ships-1'), 'Model renders of the ships, not screenshots')
    one('dune-ships_3', show('walkable-ships-4'), 'The carryall, model render')
    one('dune-ships_4', show('house-frigates-1'), 'A shuttle and its cutaway, model render')
    one('dune-ships_5', show('first-flight-1'), 'An ornithopter in flight above the dunes')
    card('dune-ships_6', 'FOUR HOUSE FRIGATES', 'Model renders with their cutaways, not screenshots.',
         [[(show('house-frigates-2'), 'Atreides'), (show('house-frigates-3'), 'Harkonnen')],
          [(show('house-frigates-4'), 'Corrino'), (show('house-frigates-5'), 'Smugglers')]])


def defenses():
    header('dune-defenses', crop(own('turret_houses'), (0.135, 0.245, 0.855, 0.73)), 'DUNE', 'DEFENSES',
           'A turret that hides underground', 0)
    one('dune-defenses_1', crop(own('turret_plan'), (0.12, 0.3, 0.88, 1)), 'The plan: pale blocks are still to be placed')
    one('dune-defenses_2', crop(own('turret_firing'), (0.02, 0, 0.88, 0.97)), 'The Atreides turret fires at a phantom')
    one('dune-defenses_3', crop(own('turret_doors'), (0.1, 0.24, 0.9, 0.9)), 'The doors open and the head comes up')


def interface():
    header('dune-ui', show('atomics-1'), 'DUNE', 'INTERFACE', 'House choice, dialogues and journal', 0.35)
    one('dune-ui_1', own('choose_house'), 'The House choice screen (English client)')
    cloths()


ALL = {'modpack': modpack, 'dune-guide': guide, 'dune-world': world, 'dune-pillards': pillards,
       'dune-creatures': creatures, 'dune-vehicles': vehicles, 'dune-worms': worms, 'dune-ships': ships,
       'dune-defenses': defenses, 'dune-ui': interface}

if __name__ == '__main__':
    for n in sys.argv[1:] or ALL:
        ALL[n]()
