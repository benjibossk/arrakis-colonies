"""Whole ornithopters on the ground: dune:thopter_atreides, thopter_harkonnen, thopter_smugglers (the wrecks are other files),
and dune:harvester_carryall, the Harkonnen harvester with a carryall holding it by its cables.

Metal dragonflies: a narrow faceted body, four pairs of long blades on round shoulder joints, a long tail with fins, splayed skids.
Atreides: olive, ochre glass, slim. Harkonnen: black, swollen, blades raised in a V, forked spiked tail.
Smugglers: worn grey-brown, blades folded back over the tail. Original designs.
Front = north (-z), x = 0 is the middle, y = 0 is the ground layer.
Usage: python tools/gen_thopters.py [output directory]   (after gen_harvesters.py: the carryall is set on its harvester)"""
import sys, structlib
from voxkit import *
structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
M = 'minecraft:'
VERD = fam('createdeco:verdant_bricks'); VTILE = fam('createdeco:tiled_verdant_bricks'); DARK = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles')
BLACK = fam(M + 'polished_blackstone'); BBRICK = fam(M + 'polished_blackstone_bricks'); TUFF = fam(M + 'polished_tuff'); DRIP = fam('create:polished_cut_dripstone')
MUD = fam(M + 'mud_bricks'); OCH = fam('create:polished_cut_ochrum'); SCORIA = fam('create:polished_cut_scoria'); RED = fam(M + 'red_nether_bricks'); SCORCH = fam('create:polished_cut_scorchia')
OLV = fam('create:cut_tuff'); XCOP = fam(M + 'waxed_exposed_cut_copper')
IRON = 'create:industrial_iron_block'; SHEET = 'createdeco:industrial_iron_sheet_metal[axis=y]'
def seat(c): return f'create:{c}_seat'
def trap(f, half='bottom', op='false', m='createdeco:industrial_iron'): return f'{m}_trapdoor[facing={f},half={half},open={op}]'
def lamp(f, c='yellow'): return f'createdeco:{c}_industrial_iron_lamp[facing={f},lit=true,inverted=true]'


def hull(st):
    """Faceted body from stations (z, half width, bottom, top, chamfer 1..2: 2 = square section, 1 = diamond)."""
    st = np.array(sorted(st), float)
    def f(X, Y, Z):
        w, b, t, c = (np.interp(Z, st[:, 0], st[:, i]) for i in (1, 2, 3, 4))
        ax = np.abs(X - .5); mid, h = (b + t) / 2, (t - b) / 2; ay = np.abs(Y - mid)
        return np.maximum.reduce([ax - w, ay - h, (ax / w + ay / h - c) * np.minimum(w, h) / 1.414, st[0, 0] - Z, Z - st[-1, 0]])
    return f


def blade(v, root, L, sweep, rise, mat, spar, wide=2.0, tip=None, arm=4, along='x', bend=0.):
    """A wing pair: a bare arm, then a long blade, thin, wider past the middle, cut to a point. Half-block steps follow the slope.
    sweep = drift towards the back per block, rise = climb per block. along='z': folded, the blade runs to the back."""
    x0, y0, z0 = root
    for i in range(L):
        c, h = sweep * i, y0 + rise * i + bend * i * i
        q = int(np.floor(h * 2 + 1e-6)); y, up = q // 2, q % 2
        if i < arm: lo = hi = int(np.floor(c + .5)); fm = spar
        else:
            u = (i - arm) / (L - arm - 1); w = wide * min(1, .45 + u * 1.3) * (1 if u < .72 else (1 - u) / .28)
            lo, hi = int(np.floor(c - w * .35 + .5)), int(np.floor(c + w * .65 + .5)); fm = tip if tip and u > .8 else mat
        for k in range(lo, hi + 1):
            p = (x0 + i, y, z0 + k) if along == 'x' else (x0 + k, y, z0 + i)
            f2 = spar if i >= arm and k == lo and i < L * .8 and hi > lo else fm
            v.sym(*p, f'{f2[2]}[type={"top" if up else "bottom"}]')


def joint(v, x, y, z, ball, cap):
    """Shoulder of a wing: a round knuckle against the body."""
    v.sym(x, y, z, ball); v.sym(x, y + 1, z, f'{cap[2]}[type=bottom]')


def skid(v, x, z1, z2, legs, mat, strut, top, xin):
    """A long ski with a raised tip, on oblique legs that go up to the body at x = xin, y = top."""
    for z in range(z1, z2 + 1): v.sym(x, 0, z, f'{mat[2]}[type=bottom]' if z1 < z < z2 else f'{mat[1]}[facing={"north" if z == z1 else "south"},half=bottom]' if z == z2 else f'{mat[2]}[type=top]')
    for z in legs:
        v.sym(x, 0, z, mat[0])
        for y in range(1, top + 1):
            xx = round(x + (xin - x) * y / top)
            if v.get(xx, y, z) in (None, AIR): v.sym(xx, y, z, strut)
            px = round(x + (xin - x) * (y - 1) / top)
            if px != xx and v.get(px, y, z) in (None, AIR): v.sym(px, y, z, f'{mat[1]}[facing={"west" if xx < px else "east"},half=bottom]')


def floor(v, y, z1, z2, a, b):
    for (x, yy, z), st in list(v.b.items()):
        if yy == y and z1 <= z <= z2 and st == AIR: v.set(x, y, z, b if (x == 0) else a)


def glaze(v, cells, glass, frame):
    """Glass on the listed skin cells: full blocks become glass, the bevelled ones stay as the frame."""
    for (x, y, z), st in list(v.b.items()):
        if st != AIR and cells(x, y, z): v.set(x, y, z, glass if not frame(x, y, z) else st)


def atreides():
    v = V(); s = v.set
    st = [(-15, 1.2, 4, 5.6, 1.7), (-12, 2.4, 3.2, 7, 1.6), (-7, 3.5, 3, 9, 1.55), (0, 3.6, 3, 9.2, 1.55), (6, 3.2, 3.4, 9, 1.5), (10, 2.2, 5, 8.6, 1.5), (14, 1.5, 6.3, 8.6, 1.6), (29, 1.0, 7, 8.6, 2)]
    pal = lambda x, y, z: DARK if y <= 3 else TILE if z > 13 and z % 5 == 0 else VTILE if (y >= 7 or z % 6 == 0) else VERD
    v.sculpt(hull(st), (-5, 2, -16, 5, 10, 30), pal, shell=.9)
    glaze(v, lambda x, y, z: -14 <= z <= -5 and y >= 5, M + 'brown_stained_glass', lambda x, y, z: z in (-11, -8, -5) or x == 0 and z > -13)
    for x, y, z in list(v.b):
        if z in (-11, -8, -5) and y >= 5 and v.b[x, y, z].startswith('createdeco'): s(x, y, z, v.b[x, y, z].replace('tiled_verdant', 'verdant'))
    # engines behind the cabin, louvred
    for sx in (1, -1):
        for z in range(2, 9):
            for x in (1, 2):
                s(sx * x, 9, z, VERD[0]); s(sx * x, 10, z, f'{VTILE[1]}[facing={"west" if sx > 0 else "east"},half=bottom]' if x == 2 else VTILE[0])
            s(sx * 3, 9, z, trap('east' if sx > 0 else 'west', 'bottom', 'true'))
        for x in (1, 2):
            s(sx * x, 9, 1, 'createdeco:industrial_iron_bars'); s(sx * x, 10, 1, f'{VTILE[1]}[facing=south,half=bottom]')
            s(sx * x, 9, 9, f'{DARK[1]}[facing=north,half=top]'); s(sx * x, 10, 9, f'{VTILE[1]}[facing=north,half=bottom]')
    for z in range(1, 10): s(0, 9, z, f'{DARK[2]}[type=bottom]')
    # shoulders and blades
    for z, sw, r in ((-4, -.24, .10), (-1, -.07, .05), (2, .09, .05), (5, .26, .10)):
        joint(v, 4, 7, z, M + 'waxed_copper_block', DARK); s(5, 7, z, IRON); s(-5, 7, z, IRON)
        blade(v, (6, 7.5, z), 23, sw, r, TUFF, DARK, 2.4, tip=VTILE)
    # tail fins
    for i in range(5):
        for z in range(24 + i, 28 + i // 2 + 1):
            v.sym(1 + i, 8 + i, z, f'{VTILE[1]}[facing=east,half=bottom]'); v.sym(2 + i, 8 + i, z, f'{VERD[1]}[facing=west,half=top]')
    for y, a, b in ((6, 25, 29), (5, 27, 30)):
        for z in range(a, b + 1): s(0, y, z, VERD[0] if a < z < b else f'{VERD[1]}[facing={"south" if z == a else "north"},half=top]')
    s(0, 9, 27, lamp('up', 'red'))
    skid(v, 6, -10, -3, (-7, -5), DARK, 'createdeco:industrial_iron_support', 3, 3); skid(v, 6, 3, 9, (5, 7), DARK, 'createdeco:industrial_iron_support', 3, 3)
    # cannon under the nose
    s(0, 2, -9, IRON); v.sym(1, 2, -9, trap('east', 'top')); s(0, 2, -10, M + 'polished_basalt[axis=z]'); s(0, 2, -11, M + 'lightning_rod[facing=north]')
    interior(v, 'cyan', VERD, DARK, -9, 6); hatch(v, 0, VERD)
    v.sym(1, 7, 4, 'createdeco:industrial_iron_support') if v.get(1, 7, 4) == AIR else None
    v.chest(0, 4, 7, 'north', 'caladan')
    for p in ((6, 1, -1), (-7, 1, 1), (-3, 1, -13)): v.mark(*p, 'atreides_patrol', 'atreides_thopter')
    return v


def harkonnen():
    v = V(); s = v.set
    st = [(-13, 2.6, 4, 6.5, 1.75), (-10, 4.2, 3, 9.5, 1.6), (-5, 5.2, 2.6, 11, 1.55), (3, 5.3, 2.6, 11.4, 1.5), (8, 4.4, 3.4, 11, 1.45), (13, 3, 5.4, 10.2, 1.5), (18, 2.2, 6.6, 9.8, 1.6)]
    def pal(x, y, z):
        if y <= 3 or (z % 5 == 2 and z > -6): return BBRICK
        return SCORCH if y >= 9 and z > -5 and abs(x) <= 2 else BLACK
    v.sculpt(hull(st), (-7, 1, -15, 7, 12, 20), pal, shell=.9)
    # rounded cabin: windows between thick ribs
    glaze(v, lambda x, y, z: -13 <= z <= -5 and 6 <= y <= 9, M + 'red_stained_glass', lambda x, y, z: (abs(x) in (0, 3) and z < -8) or z in (-10, -7))
    # spine and engines
    for z in range(-3, 17):
        h = 11 if z < 9 else 10 if z < 14 else 9
        if z % 3 == 0: s(0, h, z, f'{BLACK[1]}[facing=north,half=bottom]')
        else: s(0, h, z, f'{BBRICK[2]}[type=bottom]')
    for sx in (1, -1):
        v.sculpt(cyl('z', sx * 4 + .5, 10.5, 1.7, 3, 13), (sx * 4 - 2, 8, 3, sx * 4 + 2, 12, 12), lambda x, y, z: BBRICK if z in (3, 7, 12) else BLACK, keep=False)
        s(sx * 4, 10, 13, 'create:encased_fan[facing=south]'); s(sx * 4, 10, 2, 'createdeco:industrial_iron_bars')
        for z in (5, 6, 9, 10): s(sx * 6, 10, z, trap('east' if sx > 0 else 'west', 'bottom', 'true'))
    # blades raised in a V
    for z, sw, r in ((-5, -.30, .42), (-2, -.10, .5), (1, .10, .5), (4, .30, .42)):
        v.sym(5, 9, z, IRON); joint(v, 6, 9, z, M + 'netherite_block', BLACK)
        blade(v, (7, 9.5, z), 21, sw, r, SCORCH, BLACK, 2.8, tip=BBRICK, arm=5)
    # forked tail, each branch ends in spikes
    for i in range(13):
        x = 1 + round(i * .42); z = 18 + i; y = 8
        for k in (0, 1):
            v.sym(x + k, y, z, BLACK[0] if i % 4 else BBRICK[0])
        v.sym(x, y - 1, z, f'{BBRICK[1]}[facing=east,half=top]'); v.sym(x + 1, y + 1, z, f'{BLACK[1]}[facing=west,half=bottom]')
    for i in range(5):
        v.sym(7 + i, 9 + i, 28 + i // 2, f'{BLACK[1]}[facing=east,half=bottom]'); v.sym(8 + i, 9 + i, 28 + i // 2, f'{BLACK[1]}[facing=west,half=top]')
        v.sym(7 + i, 9 + i, 29 + i // 2, f'{BLACK[1]}[facing=east,half=bottom]'); v.sym(8 + i, 9 + i, 29 + i // 2, f'{BLACK[1]}[facing=west,half=top]')
    for i in range(3): v.sym(7 + i // 2, 7 - i, 28 + i, f'{BLACK[1]}[facing=north,half=top]'); v.sym(7 + i // 2, 7 - i, 29 + i, f'{BLACK[1]}[facing=south,half=bottom]')
    skid(v, 7, -9, -2, (-7, -4), BLACK, BBRICK[0], 3, 4); skid(v, 7, 4, 11, (6, 9), BLACK, BBRICK[0], 3, 4)
    for x in (2,):   # twin guns
        v.sym(x, 3, -13, BBRICK[0]); v.sym(x, 3, -14, M + 'polished_basalt[axis=z]'); v.sym(x, 3, -15, M + 'polished_basalt[axis=z]'); v.sym(x, 3, -16, M + 'lightning_rod[facing=north]')
    interior(v, 'red', BLACK, DARK, -8, 8); hatch(v, 0, BLACK)
    v.chest(0, 4, 9, 'north', 'harkonnen')
    for p in ((7, 1, -1), (-8, 1, 1), (-4, 1, -14), (3, 1, 14)): v.mark(*p, 'harkonnen', 'harkonnen_g', 'harkonnen_thopter')
    return v


def smugglers():
    v = V(); s = v.set
    st = [(-14, 1.4, 4, 5.8, 1.7), (-11, 2.8, 3.2, 7.4, 1.6), (-6, 3.6, 3, 8.8, 1.55), (5, 3.6, 3, 8.8, 1.5), (10, 2.4, 4.6, 8.2, 1.5), (14, 1.5, 6, 8, 1.7), (24, 1.0, 6.6, 8, 2)]
    def pal(x, y, z):
        if y <= 3: return SCORIA
        if (x > 0 and 3 <= z <= 5 and y < 7) or (x < 0 and -4 <= z <= -3): return OCH
        if (x > 0 and -5 <= z <= -3 and y >= 6) or (x < 0 and 6 <= z <= 9): return XCOP
        return MUD if z % 6 == 1 else TUFF if (x * 3 + z) % 11 < 4 else OLV
    v.sculpt(hull(st), (-5, 2, -16, 5, 10, 25), pal, shell=.9)
    glaze(v, lambda x, y, z: -13 <= z <= -6 and y >= 5, M + 'brown_stained_glass', lambda x, y, z: z in (-11, -8) or (x == 0 and z > -12) or (x == 2 and z == -7))
    for sx in (1, -1):
        v.sym(4, 7, -4, 'create:copper_casing')
        for z, y in ((-4, 8), (-1, 8), (2, 8), (5, 8)): v.sym(3, y, z, M + 'waxed_exposed_copper'); v.sym(4, y, z, IRON)
    # blades folded to the back, in two layers, a little apart like closed fans
    for x, y, z, sw, L, m in ((1, 9.0, -1, .03, 30, TUFF), (3, 9.0, -3, .16, 30, OLV), (2, 10.0, -4, .09, 31, TUFF), (4, 10.0, -5, .24, 29, OLV)):
        blade(v, (x, y, z), L, sw, .055, m, SCORIA, 3.0, tip=OCH, arm=3, along='z')
    for i in range(3):
        for z in (22 + i, 23 + i): v.sym(1 + i, 6 - i, z, f'{OLV[1]}[facing=east,half=top]'); v.sym(2 + i, 6 - i, z, f'{SCORIA[1]}[facing=west,half=bottom]')
    skid(v, 6, -10, -3, (-7, -5), SCORIA, 'createdeco:industrial_iron_support', 3, 3); skid(v, 6, 3, 9, (5, 7), SCORIA, 'createdeco:industrial_iron_support', 3, 3)
    interior(v, 'brown', OLV, SCORIA, -9, 6); hatch(v, 0, OLV)
    # unloaded goods
    for x, y, z, b in ((9, 0, 3, M + 'barrel[facing=up]'), (9, 1, 3, M + 'barrel[facing=north]'), (10, 0, 3, 'dunemm:spice_block'), (10, 0, 4, M + 'barrel[facing=up]'), (9, 0, 5, 'dunemm:spice_block'),
                       (-9, 0, -3, 'create:item_vault[axis=z,large=false]'), (-9, 0, -2, 'create:item_vault[axis=z,large=false]'), (-9, 1, -2, M + 'lantern[hanging=false]')): s(x, y, z, b)
    v.chest(0, 4, 7, 'north', 'harkonnen_epice'); v.chest(10, 0, 5, 'east', 'harkonnen_epice')
    for p in ((8, 1, 1), (-8, 1, 1), (-3, 1, -13)): v.mark(*p, 'smugglers', 'smuggler_g', 'smuggler_thopter')
    v.mark(8, 1, -2, 'smugglers', 'smuggler_chief')
    return v


def interior(v, dye, fm, dark, z1, z2):
    """Deck at y = 3, two pilots, benches, lights."""
    floor(v, 3, -20, 20, dark[0], SHEET)
    def free(x, y, z): return v.get(x, y, z) == AIR
    for sx in (1, -1):
        if free(sx, 4, z1): v.set(sx, 4, z1, seat(dye))
        if free(sx, 4, z1 - 2): v.set(sx, 4, z1 - 2, f'{dark[1]}[facing=north,half=bottom]')
        if free(sx, 5, z1 - 2): v.set(sx, 5, z1 - 2, M + f'lever[face=floor,facing=north,powered={str(sx > 0).lower()}]')
        for z in range(2, z2):
            x, y = next(((x, y) for y in (4, 5) for x in (3, 2) if free(sx * x, y, z) and v.get(sx * x, y - 1, z) not in (None, AIR)), (0, 0))
            if x and z % 2 == 0: v.set(sx * x, y, z, seat('gray' if dye != 'cyan' else 'green'))
    if free(0, 4, z1 - 2): v.set(0, 4, z1 - 2, M + 'lectern[facing=south]')
    for z in (-4, 1, 5):
        for y in (10, 9, 8, 7, 6):
            if free(0, y, z) and v.get(0, y + 1, z) not in (None, AIR):
                v.set(0, y, z, M + 'lantern[hanging=true]'); break


def hatch(v, z0, fm):
    """Side door on the right flank, with steps to the ground."""
    for z in (z0, z0 + 1):
        for x in range(2, 7):
            for y in range(4, 7):
                if v.get(x, y, z) is not None and (y < 6 or x < 4): v.set(x, y, z, AIR)
        for i, x in enumerate((4, 5, 6)):
            v.set(x, 3 - i - (0), z, f'{fm[1]}[facing=west,half=bottom]')
            if i < 2: v.set(x, 2 - i, z, f'{fm[1]}[facing=east,half=top]')
        v.set(7, 0, z, f'{fm[1]}[facing=west,half=bottom]')
        for x in (2, 3): v.set(x, 3, z, SHEET)


def load(name, ox, oz):
    """An existing template back into a V, moved so that (ox, oz) becomes the origin."""
    import nbtlib
    f = nbtlib.load(f'{structlib.OUT}/{name}.nbt'); v = V(); pal = []
    for p in f['palette']:
        pr = ','.join(f'{k}={x}' for k, x in p.get('Properties', {}).items()); pal.append(str(p['Name']) + (f'[{pr}]' if pr else ''))
    for b in f['blocks']:
        x, y, z = map(int, b['pos']); k = (x - ox, y, z - oz); v.b[k] = pal[int(b['state'])]
        if 'nbt' in b and 'LootTable' in b['nbt']: v.nbt[k] = str(b['nbt']['LootTable']).split('dune:chests/')[1]
    for e in f['entities']:
        x, y, z = map(int, e['blockPos']); v.mark(x - ox, y, z - oz, *[str(t) for t in e['nbt']['Tags'] if str(t) != 'dune_spawn'])
    return v


def carryall():
    """Hovering over the harvester: a low disc of machinery, four bundles of cables, four ribbed balloons."""
    v = load('harvester_harkonnen', 13, 22); s = v.set
    B = 30   # underside of the disc
    def disc(rx, rz, y1, y2, sl):   # octagon with sloped rim
        def f(X, Y, Z):
            x, z, y = np.abs(X - .5) / rx, np.abs(Z - .5) / rz, np.maximum(y1 - Y, Y - y2)
            return np.maximum(np.maximum(np.maximum(x, z), (x + z) * .72) * rx - rx + sl * np.abs(Y - (y1 + y2) / 2), y)
        return f
    bd = (-20, B - 8, -20, 20, B + 12, 20)
    noise = lambda x, y, z: ((abs(x) // 3) * 7 + y * 4 + (z // 4) * 5) % 9   # panels, not speckles
    # tapered keel, main disc, upper deck
    v.sculpt(lambda X, Y, Z: disc(1, 1.1, 0, 1, 0)(X * 0, Y * 0, Z * 0) * 0 + np.maximum(np.maximum(np.hypot(X - .5, (Z - .5) * .9) - (3.5 + (Y - B + 5) * 1.5), Y - B), B - 5 - Y), bd,
             lambda x, y, z: SCORIA if y % 2 else MUD, shell=1.2)
    v.sculpt(disc(15.5, 17, B, B + 3, .9), bd, lambda x, y, z: SCORIA if y in (B, B + 3) else DARK if noise(x, y, z) < 3 else MUD if noise(x, y, z) < 5 else SCORIA, shell=1.2)
    v.sculpt(disc(10.5, 12, B + 3, B + 5, .6), bd, lambda x, y, z: DRIP if noise(x, y, z) < 4 else SCORIA, shell=1.2)
    v.sculpt(disc(6, 7, B + 5, B + 7, .8), bd, lambda x, y, z: SCORIA if y == B + 5 else DRIP, shell=1.2)
    # broken rim: machinery blocks, tanks and beams of uneven length
    for i, (a, w, d, h) in enumerate(((0, 3, 5, 2), (28, 2, 3, 3), (55, 1, 5, 1), (78, 2, 3, 2), (102, 2, 4, 3), (128, 1, 4, 1), (152, 2, 3, 2), (180, 3, 4, 3))):
        r = np.radians(a); cx, cz = np.sin(r) * 14.5, -np.cos(r) * 15.5
        for q in range(-2, d):
            for k in range(-w // 2 + 1, w // 2 + 1):
                x, z = int(np.floor(cx + np.sin(r) * q + np.cos(r) * k + .51)), int(np.floor(cz - np.cos(r) * q + np.sin(r) * k + .51))   # not round(): it skips every other .5
                for y in range(B + 1, B + 1 + h):
                    m = (SCORIA[0], DARK[0], MUD[0], IRON)[(i + y) % 4]
                    v.sym(x, y, z, m if q < d - 1 or y != B + h else f'{SCORIA[2]}[type=bottom]')
    # tanks, vents and walkway on the upper deck
    for x, z in ((8, -5), (8, 4), (4, -10), (4, 9)):
        for q in (0, 1):
            v.sym(x, B + 5, z + q, 'create:copper_casing' if q else IRON); v.sym(x, B + 6, z + q, f'{MUD[2]}[type=bottom]')
    for z in range(-6, 7, 3): v.sym(11, B + 3, z, IRON); v.sym(11, B + 4, z, 'create:encased_fan[facing=up]')
    # control cabin hung at the front of the keel, amber windows
    for x in range(-3, 4):
        for z in range(-13, -8):
            for y in range(B - 4, B):
                e = abs(x) == 3 or z in (-13, -9) or y == B - 4
                s(x, y, z, (M + 'orange_stained_glass' if y == B - 2 and x % 2 == 0 and z != -9 else SCORIA[0] if y != B - 3 else DARK[0]) if e else AIR)
    for x in (-1, 1): s(x, B - 3, -11, seat('brown'))
    s(0, B - 1, -11, M + 'lantern[hanging=true]')
    for x in range(-3, 4): s(x, B - 4, -14, f'{SCORIA[1]}[facing=south,half=top]')
    for a in range(-9, 10, 6): v.sym(9, B - 1, a, lamp('down', 'yellow'))
    # crew way: ladder from the harvester's roof into the keel, then the hold in the disc and the cabin
    for z in range(-9, -5):
        for x in (-1, 0, 1):
            for y in range(B - 4, B): s(x, y, z, AIR if x == 0 and y in (B - 3, B - 2) else DARK[0])
    for y in range(15, B + 2):
        s(0, y, 4, 'create:metal_girder' if y < B - 5 else IRON); s(0, y, 3, 'createdeco:industrial_iron_ladder[facing=north]')
        if y >= B - 4: s(0, y, 2, AIR)
    s(0, B - 4, 0, M + 'lantern'); s(-3, B + 1, 4, M + 'lantern'); s(4, B + 1, -4, M + 'lantern')
    v.chest(3, B + 1, 4, 'south', 'harkonnen_epice'); v.chest(-3, B + 1, -4, 'north', 'harkonnen_capitaine')
    for x, z in ((6, 3), (6, 4), (-6, 3), (7, -3), (-6, -3), (-7, -3)): s(x, B + 1, z, 'dunemm:spice_block' if x > 0 else M + 'barrel[facing=up]')
    # bundles of cables, from the rim to clamps on the harvester's shoulders
    def line(p, q, st):
        n = max(abs(q[1] - p[1]) * 2, 1)
        o = None
        for i in range(n + 1):
            c = tuple(round(p[k] + (q[k] - p[k]) * i / n) for k in range(3)); run = [c]
            if o and o != c:   # one axis at a time, so that the cable never breaks at a corner
                a = o
                for k in (1, 0, 2):
                    if a[k] != c[k]: a = tuple(c[j] if j == k else a[j] for j in range(3)); run.append(a)
            for a in run:
                if v.b.get(a, AIR) == AIR: v.b[a] = st
            o = c
    for sx in (1, -1):
        for sz in (1, -1):
            for dx in (0, 1):
                for dz in (0, 1): s(sx * (8 + dx), 13, sz * (13 + dz), DARK[0] if dx ^ dz else IRON)
            for tx, tz in ((3, 9), (6, 7), (9, 4)): line((sx * (8 + (tx > 3)), 14, sz * (13 + (tx < 9))), (sx * tx, B - 1, sz * tz), M + 'polished_blackstone_wall')
    # balloons: ribbed drops, narrow at the neck
    CLOTH = fam(M + 'smooth_sandstone'); H = 30; Y0 = B + 7
    def drop(cx, cz, tilt, R, H):
        def f(X, Y, Z):
            u = np.clip((Y - Y0) / H, 0, 1); r = R * np.sqrt(np.clip(1 - ((u - .64) / np.where(u > .64, .36, .64)) ** 2, 0, 1)) ** np.where(u > .64, 1, 1.5) + np.where(u < .9, .8, 0)
            ax, az = X - .5 - cx - tilt[0] * u, Z - .5 - cz - tilt[1] * u; th = np.arctan2(az, ax)
            return np.maximum(np.hypot(ax, az) - r * (1 + .07 * np.abs(np.sin(th * 4))), np.maximum(Y0 - Y, Y - Y0 - H))
        def pal(x, y, z):
            u = (y - Y0) / H; th = np.arctan2(z - cz - tilt[1] * u, x - cx - tilt[0] * u)
            return DRIP if abs(np.sin(th * 4)) < 2.9 / max(np.hypot(z - cz - tilt[1] * u, x - cx - tilt[0] * u), 3) and .06 < u < .93 else MUD if u < .06 else CLOTH
        v.sculpt(f, (-24, Y0, -24, 24, Y0 + H, 24), pal, shell=1.1, inside=None, keep=True)
    drop(-4, -4, (-5, -5), 8, H); drop(4, -4, (5, -5), 8, H - 2); drop(-4, 4, (-5, 5), 8, H - 3); drop(4, 4, (5, 5), 8, H - 1)
    return v


def save(v, n):
    if n.startswith('thopter'):   # stands on the sand; only the pads under the skids go in
        skids = [(x, z) for x, y, z in v.b if y == 0 and abs(x) in (6, 7, 8) and v.b[x, y, z] != AIR]
        v.b = {(x, y + 1, z): st for (x, y, z), st in v.b.items()}; v.nbt = {(x, y + 1, z): st for (x, y, z), st in v.nbt.items()}
        for x, z in skids: v.b[x, 0, z] = DARK[0]
    v.save(n); print(n, len(v.b))


if __name__ == '__main__':
    save(atreides(), 'thopter_atreides'); save(harkonnen(), 'thopter_harkonnen'); save(smugglers(), 'thopter_smugglers')
    save(carryall(), 'harvester_carryall')
