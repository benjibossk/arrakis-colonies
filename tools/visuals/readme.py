# -*- coding: utf-8 -*-
"""The drawn pictures of the README (the screenshot grids are in tour.py).

    MINECRAFT_JAR=<client 1.21.1 jar> python tools/visuals/readme.py <folder with the screenshots> [name ...]

Facts come from docs/VISION.md, docs/GAMEPLAY_DESIGN.md (6.1, difficulty), docs/PLAYER_GUIDE.md and
docs/SHIPS.md. The banners and weapons are drawn from the textures and models of the repository."""
import json, os, sys
from glob import glob
import numpy as np
from PIL import Image, ImageDraw
from ui_style import *

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from apercu_relief import boite, rot

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
PILLARDS = os.path.join(ROOT, 'mods-src', 'dune-pillards', 'src', 'main', 'resources', 'assets', 'dune_pillards')

def cloth(name, w):
    b = Image.open(os.path.join(ROOT, 'pack', 'kubejs', 'assets', 'dune', 'textures', 'entity', 'banner',
                                'maison_%s_toile.png' % name)).convert('RGB').crop((3, 3, 80, 161))
    return b.resize((w * SCALE, round(w * 158 / 77) * SCALE), Image.NEAREST)

def grid_cards(c, y, items, cols, gap=6, margin=8):
    """items: (heading, text, colour). Returns the y below the last row."""
    cw = (c.w - 2 * margin - (cols - 1) * gap) // cols
    for r in range(0, len(items), cols):
        row = items[r:r + cols]
        h = 29 + max(len(wrap(t, cw - 18)) for _, t, _ in row) * 11 + 4
        x = margin
        for head, t, col in row:
            c.panel(x, y, x + cw, y + h, col)
            if title_width(head, 1, 2) > cw - 18:
                raise SystemExit('heading too long: ' + head)
            c.title(x + 9, y + 10, head, col, 1, False, 2)
            c.para(x + 9, y + 23, t, cw - 18)
            x += cw + gap
        y += h + gap
    return y

def page(folder, name, key, draw):
    """Draws once on a tall canvas to measure, then at the right height."""
    h = draw(Canvas(1200)) + 2
    c = Canvas(h)
    draw(c)
    save_png(c.render(backdrop(folder, key, h)), name)

def banner(folder):
    H = 160
    src = shot(folder, 'vol_a')
    src = src.resize((2040, round(src.height * 2040 / src.width)), Image.LANCZOS)
    bg = src.crop((0, 300, W * SCALE, 300 + H * SCALE))
    c = Canvas(H)
    c.panel(8, 8, 222, H - 8, SANDST, 232)
    c.title(115, 18, 'ARRAKIS', BONE, 3, True, 2)
    c.title(115, 45, 'COLONIES', SANDST, 3, True, 2)
    c.relief(22, 208, 72)
    c.text(115, 84, 'Found a colony, build,', BONE, True)
    c.text(115, 95, 'travel the worlds', BONE, True)
    c.text(115, 109, 'Unofficial fan project', DIM, True)
    for i, n in enumerate(('atreides', 'harkonnen', 'corrino', 'bene_gesserit', 'fremen', 'contrebande')):
        x = 29 + i * 30
        c.over.append((cloth(n, 12), x + 5, 123))
    save_png(c.render(bg), 'banner.png')

PILLARS = [
    ('CO-OP FIRST', 'Shared colony and team. Solo works too. PvE only.', FREMEN),
    ('COLONY LOOP', 'MineColonies is the spine: citizens, guards, tribute.', CORRINO),
    ('HOUSE IDENTITY', 'Your House changes look, buildings, skills, quests.', HARKONNEN),
    ('MACHINES', 'Create for spice and water. Aeronautics for craft.', SANDST),
    ('SEVERAL WORLDS', 'Arrakis is home. The Guild flies you elsewhere.', BENE_GESSERIT),
    ('MINECRAFT DUNE', 'Same themes, built from Minecraft rules.', ATREIDES),
]
LOOP = ['Survive', 'Found a colony', 'Gather spice', 'Pay the tribute and trade', 'Unlock', 'Defend',
        'Build craft', 'Reach a new world', 'Play your House story', 'Back to the colony']

def vision(c):
    y = c.heading('THE VISION', 'Found a colony for a Great House on Arrakis, grow it, build machines and '
                  'craft, and travel between the worlds of Dune, the Minecraft way.')
    y = grid_cards(c, y + 3, PILLARS, 2)
    y = grid_cards(c, y, [('PEOPLE FIRST', 'AI saves time. It never replaces real artists, designers and mappers.', BONE)], 1)
    # the loop, as a chain of steps
    rows, x = [[]], 0
    for s in LOOP:
        w = width(s) + 10
        if x + w > c.w - 36:
            rows.append([]); x = 0
        rows[-1].append((s, w)); x += w + 12
    h = 24 + len(rows) * 18 + 4
    c.panel(8, y, c.w - 8, y + h, SANDST)
    c.title(17, y + 10, 'THE LOOP', SANDST, 1, False, 2)
    Y, n = y + 24, 0
    for row in rows:
        x = 17
        for s, w in row:
            c.d.rectangle((x, Y, x + w, Y + 14), fill=SLAB + (255,), outline=BRONZE + (255,))
            c.text(x + 5, Y + 4, s)
            x += w + 12
            n += 1
            if n < len(LOOP):
                c.text(x - 8, Y + 4, '>', SANDST)
        Y += 18
    return y + h + 6

def status(c):
    y = c.heading('WHERE IT STANDS', 'Playable, early beta. Built fast and still young: expect bugs and rough balance.')
    for head, t, col in (
            ('IN THE PACK', 'Six Houses with their own gear, colony style and story. Seven worlds to visit. '
             'Worms, spice, ships, a war between the Houses, spice prices that follow it, a carryall that '
             'lifts a harvester, four great schools, contracts, duels and late-game events. The war story: House '
             'leaders, six kinds of front, shared missions, a great battle, raids, digs, the colony in the war, '
             'commissions and six ages.', ATREIDES),
            ('LIGHTLY TESTED', 'Checked by one player in game, and by simulated players for server load. No '
             'session yet with two real players at once. Not yet played: the colony war with a real colony, a '
             'raid from start to end on a fort, a harvest front. Gamepad never tried with a real pad.', CORRINO),
            ('NOT DONE', 'Tuned quest costs and pace, proofread translations beyond French, art by real artists, a release '
             'approved on CurseForge.', HARKONNEN)):
        y = grid_cards(c, y + 1, [(head, t, col)], 1)
    return y

WAR = [
    ('LEADERS', 'Each House has one, who plans, announces and answers. /dune_leaders', ATREIDES),
    ('THE FRONT', 'Attack, hold, harvest, sabotage, ambush or evacuate. /dune_front', HARKONNEN),
    ('GREAT BATTLE', 'Opens after front operations are won: guns, charges, vehicles. /dune_battle', CORRINO),
    ('SHARED MISSIONS', 'Two ways to win each one. /dune_mission', FREMEN),
    ('THE SIX AGES', 'Choices, endings, then a new cycle with legacies. /dune_era', BENE_GESSERIT),
    ('CONVOYS', 'A real road, an escort and ambushes. /dune_convoy', SANDST),
    ('COMPANIES, PLANS', 'Squads from your barracks; rare plans in three fragments. /dune_company, /dune_plans', SMUGGLERS),
    ('TRADE, CHAMPIONS', 'Crates between worlds, factory orders, six duels. /dune_trade, /dune_champion', CORRINO),
    ('RAIDS AND DIGS', 'Get into a fort unseen; open an old site. /dune_raid, /dune_dig', ATREIDES),
    ('TOWN AND CONTRACTS', 'Your colony in the war; cargoes with a rule. /dune_town, /dune_contracts', FREMEN),
    ('OUTPOSTS', 'A fort of your own, to feed and defend. /dune_outpost', SANDST),
    ('COMMISSIONS', 'Fourteen buildings you design; the game tries them. /dune_commission', BENE_GESSERIT),
]

def war(c):
    y = c.heading('THE WAR STORY', 'The war between the Houses, played: from the first operation to the '
                  'council that closes an age.')
    y = grid_cards(c, y + 3, WAR, 2)
    return grid_cards(c, y, [('NOT PLAYED YET', 'Two real players, the colony war with a real colony, a raid from start '
                              'to end on a fort, a harvest front.', HARKONNEN)], 1)

# name, house texture, colour, start world, difficulty out of 5, its word, a few words
HOUSES = [
    ('ATREIDES', 'atreides', ATREIDES, 'Caladan', 1, 'Easy', 'Sea and green, a calm start.'),
    ('HARKONNEN', 'harkonnen', HARKONNEN, 'Giedi Prime', 2, 'Normal', 'Industrial, dark, hard.'),
    ('CORRINO', 'corrino', CORRINO, 'Kaitain', 2, 'Normal', 'Palace, politics, Sardaukar.'),
    ('SMUGGLERS', 'contrebande', SMUGGLERS, 'Arrakis', 3, 'Hard', 'Trade, contracts, fast craft.'),
    ('BENE GESSERIT', 'bene_gesserit', BENE_GESSERIT, 'Wallach IX', 3, 'Hard', 'Knowledge and influence.'),
    ('FREMEN', 'fremen', FREMEN, 'Arrakis', 4, 'Very hard', 'Deep desert survival.'),
]

def worlds(c):
    y = c.heading('ONE HOUSE, ONE START', 'The oath you swear decides your home world and your difficulty. '
                  'Arrakis is where every House ends up, for the spice.') + 3
    for i, (name, tex, col, world, level, word, line) in enumerate(HOUSES):
        x, Y = 8 + (i % 2) * 205, y + (i // 2) * 103
        c.panel(x, Y, x + 199, Y + 97, col)
        c.over.append((cloth(tex, 40), x + 9, Y + 7))
        c.title(x + 58, Y + 11, name, col, 1, False, 2)
        c.text(x + 58, Y + 24, 'Starts on ' + world)
        for j in range(5):
            X = x + 58 + j * 9
            c.d.rectangle((X, Y + 38, X + 6, Y + 44), fill=(col if j < level else SLAB) + (255,), outline=col + (255,))
        c.text(x + 106, Y + 38, word, col)
        c.para(x + 58, Y + 53, line, 132, DIM)
    y += 3 * 103
    return grid_cards(c, y, [('TRAVEL', 'Only the Spacing Guild crosses space: board at a spaceport and pay in '
                              'solari or spice. Your own craft fly inside one world. Other places to reach: '
                              'Salusa Secundus and the battlefield of Enfeil.', SANDST)], 1)

def banners(folder):
    items = [('ATREIDES', 'atreides', ATREIDES), ('HARKONNEN', 'harkonnen', HARKONNEN), ('CORRINO', 'corrino', CORRINO),
             ('BENE GESSERIT', 'bene_gesserit', BENE_GESSERIT), ('FREMEN', 'fremen', FREMEN),
             ('SMUGGLERS', 'contrebande', SMUGGLERS)]
    def draw(c):
        y = c.heading('HOUSE BANNERS', 'A flag and a pennant for each House.') + 3
        cw, ch = 131, 184
        for i, (name, tex, col) in enumerate(items):
            x, Y = 8 + (i % 3) * (cw + 5), y + (i // 3) * (ch + 5)
            c.panel(x, Y, x + cw, Y + ch, col)
            f, p = flag(tex), flag('fanion_' + tex)
            # one texture pixel = one logical pixel
            c.over.append((f.resize((f.width * SCALE, f.height * SCALE), Image.NEAREST),
                           x + (cw - f.width) // 2, Y + 9 + (120 - f.height) // 2))
            c.over.append((p.resize((p.width * SCALE, p.height * SCALE), Image.NEAREST),
                           x + (cw - p.width) // 2, Y + 135 + (30 - p.height) // 2))
            c.title(x + cw // 2 + 1, Y + 170, name, col, 1, True, 2)
        return y + 2 * ch + 5 + 6
    page(folder, 'drapeaux.png', 'arrakis_rocks', draw)

WEAPONS = [('lame_atreides', 'Atreides Saber', ATREIDES), ('lame_harkonnen', 'Harkonnen Dirk', HARKONNEN),
           ('lame_sardaukar', 'Sardaukar Blade', CORRINO), ('lame_crys', 'Crysknife', FREMEN),
           ('lame_contrebande', 'Smuggler Cutlass', SMUGGLERS), ('lame_gom_jabbar', 'Gom Jabbar', BENE_GESSERIT),
           ('lame_kindjal', 'Kindjal', SANDST), ('fusil_maula', 'Maula Pistol', SANDST),
           ('fusil_lasgun', 'Lasgun', SANDST), ('fusil_harkonnen', 'Harkonnen Dart Rifle', HARKONNEN),
           ('fusil_pistolet_harkonnen', 'Harkonnen Dart Pistol', HARKONNEN)]

def weapon(name, S=11):
    """Profile view of a weapon model, transparent around it."""
    j = json.load(open(os.path.join(PILLARDS, 'relief', 'arme_%s.json' % name)))
    t = np.array(Image.open(os.path.join(PILLARDS, 'textures', 'relief', 'arme_%s.png' % name)).convert('RGBA'))
    w, h = 40 * S, 70 * S
    img, zb, V = np.zeros((h, w, 4)), np.full((h, w), 1e9), rot((8, 0, 0)) @ rot((0, 90, 0))
    for p in j['parts']:
        for b in p['boxes']:
            for pt, col, k in boite(t, b['uv'], b['from'], b['size'], np.array(b['grow']), rot(p['rot']), np.array(p['pos'])):
                ok = col[:, 3] > 0
                pt, col = pt[ok] @ V.T, col[ok]
                X, Y = (pt[:, 0] * S + w / 2).astype(int), ((pt[:, 1] + 45) * S).astype(int)
                g = (X >= 0) & (X < w) & (Y >= 0) & (Y < h)
                X, Y, Z, col = X[g], Y[g], pt[g, 2], col[g]
                o = np.argsort(-Z)
                X, Y, Z, col = X[o], Y[o], Z[o], col[o]
                m = Z < zb[Y, X]
                zb[Y[m], X[m]] = Z[m]
                img[Y[m], X[m], :3] = col[m, :3] * k * 1.6 + 10
                img[Y[m], X[m], 3] = 255
    im = Image.fromarray(np.clip(img, 0, 255).astype('uint8'), 'RGBA')
    return im.crop(im.getbbox())

def weapons(folder):
    def draw(c):
        y = c.heading('WEAPONS OF THE PACK', 'Blades for the slow strike, guns for the rest.') + 3
        cw, ch = 131, 70
        rows = (len(WEAPONS) + 2) // 3
        for i, (key, name, col) in enumerate(WEAPONS):
            row = i // 3
            in_row = min(3, len(WEAPONS) - row * 3)
            x = (c.w - in_row * cw - (in_row - 1) * 5) // 2 + (i % 3) * (cw + 5)
            Y = y + row * (ch + 5)
            c.panel(x, Y, x + cw, Y + ch, col, 242, fill=(74, 62, 52))
            im = weapon(key).transpose(Image.ROTATE_270)  # lying down, the tip to the right
            if im.width > (cw - 10) * SCALE or im.height > 46 * SCALE:
                raise SystemExit('weapon too large: %s %s' % (key, im.size))
            c.over.append((im, x + (cw - im.width // SCALE) // 2, Y + 7 + (46 - im.height // SCALE) // 2))
            c.text(x + cw // 2, Y + 56, name, col, True)
        return y + rows * (ch + 5) + 1
    page(folder, 'armes.png', 'arrakis_rocks', draw)

ROLES = [
    ('ARTISTS', 'Armour, weapons, faces, clothes, banners, blocks.', FREMEN),
    ('MODELLERS', 'In 3D: sandworms, ships, creatures.', BENE_GESSERIT),
    ('BUILDERS', 'Places, towns and camps for each House.', CORRINO),
    ('TESTERS', 'Play together and report what breaks.', ATREIDES),
    ('WRITERS', 'Quests and dialogue.', SMUGGLERS),
    ('TRANSLATORS', 'Proofread one of the game languages.', BENE_GESSERIT),
    ('DEVELOPERS', 'Java mods, KubeJS scripts, Python tools.', ATREIDES),
    ('AI USERS', 'Say what you used and check what it made.', HARKONNEN),
]

def contribute(c):
    y = c.heading('HOW TO HELP', 'No GitHub experience needed: join the Discord and say what you like to make.')
    return grid_cards(c, y + 3, ROLES, 2)

ROBOT = ["...#...#...", "...#...#...", ".#########.", "#..#####..#", "#.#.###.#.#", "#.#######.#", "#..#####..#",
         ".#########.", "..##...##..", "..##...##.."]

def ai(c):
    y = c.heading('AI USERS', 'Your skills and agents are welcome', SANDST) + 3
    lines = ['Generate structures, textures, quests and translations',
             'Share your skills and agents in the repository',
             'Every contribution is reviewed before merging']
    c.panel(8, y, c.w - 8, y + 62, HARKONNEN)
    for j, r in enumerate(ROBOT):
        for i, p in enumerate(r):
            if p == '#':
                c.d.rectangle((22 + i * 4, y + 11 + j * 4, 25 + i * 4, y + 14 + j * 4), fill=HARKONNEN + (255,))
    for i, t in enumerate(lines):
        Y = y + 14 + i * 14
        c.d.rectangle((84, Y + 2, 87, Y + 5), fill=SANDST + (255,))
        c.text(94, Y, t)
    return y + 68

PAGES = {
    'banner': banner,
    'vision': lambda f: page(f, 'vision.png', 'show_green', vision),
    'status': lambda f: page(f, 'status.png', 'show_carthag', status),
    'war': lambda f: page(f, 'war_story.png', 'show_jihad', war),
    'worlds': lambda f: page(f, 'worlds.png', 'caladan_coast', worlds),
    'banners': banners,
    'weapons': weapons,
    'contribute': lambda f: page(f, 'contribute.png', 'T1936_0_show1', contribute),
    'ai': lambda f: page(f, 'ia.png', 'arrakis_rocks', ai),
}

if __name__ == '__main__':
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    for n in sys.argv[2:] or PAGES:
        PAGES[n](sys.argv[1])
