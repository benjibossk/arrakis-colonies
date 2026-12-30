"""The crust halt of Ix (template dune:sbo_halt), original design: a rail halt cut into the rock under an open sky,
its platform, the rail car that left the burning city, and two diamond columns of the old vault, one whole, one broken.
No film shows any of it: real mine trains and mine galleries gave the look (refs outside the repository), the
materials those of the Ixian workshop (tools/place_junction_ix.py). x east (front of the car), z south, the platform
south of the car. Footprint 40 x 30, eight layers under the ground.
Usage: python -X utf8 tools/place_sbo.py [out_dir]"""
import math, os, sys
import nbtlib
import structlib
from voxkit import V, AIR
from filmlib import C, CD, MC, box, lamp, railing, stair

W, D = 40, 30
SURF = 7                                  # the top block of the ground; people stand at SURF + 1
BED = 1                                   # rail bed of the trench
FL = 4                                    # floor of the car and top block of the platform
Z = 10                                    # north side of the car

IRON, ANDE, BRASS = C + 'industrial_iron_block', C + 'andesite_casing', C + 'brass_casing'
SC, SCP = C + 'cut_scorchia_bricks', C + 'polished_cut_scorchia'
SCB = C + 'cut_scorchia_brick'            # stem of its stairs and slab
TUFF, PTUFF = C + 'cut_tuff_bricks', C + 'polished_cut_tuff'
TUFFB = C + 'cut_tuff_brick'
GLASS = C + 'framed_glass'                # a full block: no pane anywhere in this place
BODY = C + 'cut_granite_bricks'           # the old rust-red paint of the car
TRIM = C + 'polished_cut_limestone'       # the pale line under the roof
COPPER = C + 'copper_shingle'
GIRDER = C + 'metal_girder[axis=%s,bottom=false,top=false,waterlogged=false,x=%s,z=%s]'
POST = GIRDER % ('y', 'false', 'false')
BEAMX, BEAMZ = GIRDER % ('x', 'true', 'false'), GIRDER % ('z', 'false', 'true')
WHEEL = C + 'large_cogwheel[axis=z,waterlogged=false]'
RAIL = MC + 'rail[shape=east_west,waterlogged=false]'
GLOW = 'dune:glowglobe'
SOUL = MC + 'soul_lantern[hanging=false,waterlogged=false]'
CHAIN = MC + 'chain[axis=x,waterlogged=false]'


def h(x, y, z, n=100):                    # fixed noise: the same template every run
    return ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 1000003 % n


def rock(x, y, z):
    """Bedrock of Kaitain: level beds, a few broken stones."""
    k = (y + h(x // 5, 0, z // 5, 3)) % 7
    if h(x, y, z, 14) == 0: return MC + 'cobblestone'
    return MC + ('andesite' if k in (2, 3) else 'tuff' if k == 5 else 'stone')


def half(stem, top=False): return f'{stem}_slab[type={"top" if top else "bottom"},waterlogged=false]'


def ground(v):
    for x in range(W):
        for z in range(D):
            rim = min(x, W - 1 - x, z, D - 1 - z)
            for y in range(SURF):
                v.set(x, y, z, rock(x, y, z))
            top = PTUFF if h(x, 7, z, 9) else MC + 'andesite'
            if rim < 2: top = rock(x, SURF, z) if h(x, 8, z, 3) else MC + 'gravel'
            v.set(x, SURF, z, top)
            box(v, x, x, SURF + 1, SURF + 5, z, z, AIR)


def trench(v):
    box(v, 3, 36, BED + 1, SURF + 5, 8, 21, AIR)
    for x in range(1, W - 1):                                            # ballast, then the two rails
        for z in range(8, 22):
            if 3 <= x <= 36 or 10 <= z <= 16:
                v.set(x, BED, z, MC + 'gravel' if h(x, 1, z, 4) else MC + 'cobblestone')
        for z in (Z + 1, Z + 5):
            v.set(x, BED + 1, z, RAIL)
    for x0, x1 in ((1, 2), (37, 38)):                                    # the two tunnel mouths, an arch each
        box(v, x0, x1, BED + 1, SURF - 2, Z, Z + 6, AIR)
        box(v, x0, x1, SURF - 1, SURF - 1, Z + 1, Z + 5, AIR)
        for z in (Z + 1, Z + 5): v.set(x0, BED + 1, z, RAIL); v.set(x1, BED + 1, z, RAIL)
    for x in (2, 37):
        for z in (Z - 1, Z + 7):
            for y in range(BED + 1, SURF): v.set(x, y, z, SC)
        for z in range(Z, Z + 7): v.set(x, SURF, z, SCP)
        for z in (Z, Z + 6): v.set(x, SURF - 1, z, SC)
    for x in (0, 39):                                                    # the dark at the end of each gallery
        box(v, x, x, BED, SURF - 1, Z, Z + 6, MC + 'deepslate')
    for x in (4, 10, 16, 23, 29, 35):                                    # props set into the faces, a bracket on top
        for z, inner in ((7, 8), (22, 21)):
            if z == 22 and 17 <= x <= 22: continue
            for y in range(BED + 1, SURF): v.set(x, y, z, POST)
            v.set(x, SURF, z, IRON)
        v.set(x, SURF - 1, 8, BEAMZ)
    for x in range(3, 37):                                               # a capping course round the cut
        for z in (7, 22):
            if not (z == 22 and 18 <= x <= 21): v.set(x, SURF, z, SC if x % 6 else SCP)
    for x in (4, 16, 29):
        v.set(x, SURF + 1, 7, SOUL)
    for x in (10, 29):
        v.set(x, SURF + 1, 22, SOUL)


def platform(v):
    for x in range(6, 34):
        for z in range(17, 22):
            step = z == 17 and 8 <= x <= 31                              # under the car: a footboard, not the platform
            if step: continue
            for y in range(BED, FL): v.set(x, y, z, rock(x, y, z) if z > 18 else SC)
            v.set(x, FL, z, BRASS if z == 18 and x % 6 == 0 else SCP if z == 18 else TUFF if (x + z) % 7 else PTUFF)
    for x in range(8, 32):
        v.set(x, FL, 17, half(SCB, top=True))                            # the footboard along the car
    for x0, dx, face in ((5, -1, 'east'), (34, 1, 'west')):              # three steps down to the bed at each end
        for i in range(3):
            x, y = x0 + dx * i, FL - i
            for z in (19, 20, 21):
                v.set(x, y, z, stair(TUFFB, face))
                for yy in range(BED, y): v.set(x, yy, z, rock(x, yy, z))
    for i in range(3):                                                   # the way up to the surface
        z, y = 22 + i, FL + 1 + i
        for x in range(18, 22):
            v.set(x, y, z, stair(TUFFB, 'south'))
            for yy in range(BED, y): v.set(x, yy, z, rock(x, yy, z))
            box(v, x, x, y + 1, SURF + 4, z, z, AIR)
        for x in (17, 22):
            for yy in range(BED, SURF + 1): v.set(x, yy, z, SC)
    for x in (17, 22): v.set(x, SURF + 1, 24, SOUL)
    for x in (9, 15, 25, 31):                                            # lamp posts at the back of the platform
        v.set(x, FL + 1, 21, POST); v.set(x, FL + 2, 21, POST); v.set(x, FL + 3, 21, SOUL)
    for x in (11, 12):
        v.set(x, FL + 1, 21, stair(TUFFB, 'south'))                      # a bench
    for x, y, z in ((27, FL + 1, 21), (28, FL + 1, 21), (28, FL + 2, 21), (29, FL + 1, 21)):
        v.set(x, y, z, MC + 'barrel[facing=up,open=false]')
    v.chest(7, FL + 1, 21, 'north', 'sbo')


def section(v, x, zs, post):
    """One slice of the car at x: walls on the two outer cells of zs, floor, hollow, a low rounded roof."""
    n, s = zs
    for z in range(n, s + 1):
        edge = z in (n, s)
        towards = 'south' if z == n else 'north'
        v.set(x, FL, Z + z, stair(SCB, towards, 'top') if edge else IRON if z != 3 else ANDE)
        for y in range(FL + 1, FL + 5):
            if not edge: v.set(x, y, Z + z, AIR)
            elif y == FL + 1: v.set(x, y, Z + z, BODY)
            elif y == FL + 4: v.set(x, y, Z + z, TRIM)
            else: v.set(x, y, Z + z, BODY if post else GLASS)
        v.set(x, FL + 5, Z + z, stair(SCB, towards) if edge else SC)
    for z in range(n + 1, s):
        if z == n + 1: v.set(x, FL + 6, Z + z, stair(SCB, 'south'))
        elif z == s - 1: v.set(x, FL + 6, Z + z, stair(SCB, 'north'))
        else: v.set(x, FL + 6, Z + z, half(COPPER) if z == 3 and x % 4 == 2 else half(SCB))


def nose(v):
    """The prow: the body narrows in plan, the roof and the glass fall in steps, a lamp and a cowcatcher ahead."""
    section(v, 28, (1, 5), False)
    for z in (2, 3, 4): v.set(28, FL + 6, Z + z, stair(SCB, 'west'))
    for z in range(1, 6):                                                # second slice: one lower
        v.set(29, FL, Z + z, stair(SCB, 'west', 'top') if z in (1, 5) else IRON)
        v.set(29, FL + 1, Z + z, BODY)
        v.set(29, FL + 2, Z + z, GLASS)
        v.set(29, FL + 3, Z + z, GLASS)
        v.set(29, FL + 4, Z + z, stair(SCB, 'west') if z in (1, 5) else TRIM)
        if z not in (1, 5): v.set(29, FL + 5, Z + z, stair(SCB, 'west'))
    for z in (2, 3, 4):                                                  # third: the windscreen leans back
        v.set(30, FL, Z + z, stair(SCB, 'west', 'top'))
        v.set(30, FL + 1, Z + z, BODY)
        v.set(30, FL + 2, Z + z, TRIM)
        v.set(30, FL + 3, Z + z, stair(SCB, 'west'))
    v.set(31, FL + 1, Z + 3, MC + 'ochre_froglight[axis=x]')
    v.set(31, FL + 2, Z + 3, stair(SCB, 'west'))
    for z in (2, 4): v.set(31, FL + 1, Z + z, stair(SCB, 'west'))
    v.set(31, FL, Z + 3, stair(SCB, 'west', 'top'))
    v.set(32, FL, Z + 3, CHAIN)


def car(v):
    for x in range(10, 28):
        section(v, x, (0, 6), x in (10, 14, 17, 20, 23, 27))
    nose(v)
    # the back: a flat end, a small window, an open gallery, the coupling
    for z in range(1, 6):
        for y in range(FL + 1, FL + 6):
            v.set(10, y, Z + z, GLASS if z in (2, 4) and y in (FL + 2, FL + 3) else TRIM if y == FL + 4 else BODY)
        v.set(9, FL, Z + z, half(SCB, top=True)); v.set(8, FL, Z + z, half(SCB, top=True))
        v.set(8, FL + 1, Z + z, railing('west'))
    for z in (Z, Z + 6):
        for y in range(FL + 1, FL + 5): v.set(10, y, z, TRIM if y == FL + 4 else BODY)
    for x in (8, 9): v.set(x, FL + 1, Z + 1, railing('north', 'west') if x == 8 else railing('north'))
    for x in (8, 9): v.set(x, FL + 1, Z + 5, railing('south', 'west') if x == 8 else railing('south'))
    for z in (1, 5): v.set(9, FL + 3, Z + z, lamp('west', 'red'))
    v.set(7, FL, Z + 3, CHAIN); v.set(6, FL, Z + 3, IRON)
    # the open door on the platform side
    for x in (18, 19):
        for y, part in ((FL + 1, 'lower'), (FL + 2, 'upper')):
            v.set(x, y, Z + 6, f'{C}andesite_door[facing=north,half={part},hinge={"left" if x == 18 else "right"},open=true,visible=true]')
        v.set(x, FL + 3, Z + 6, GLASS)
        v.set(x, FL, Z + 6, BRASS)
        v.set(x, FL + 4, Z + 6, TRIM)
    for x in (17, 20):
        for y in range(FL + 1, FL + 5): v.set(x, y, Z + 6, TRIM if y == FL + 4 else BRASS)
    # inside: benches along the walls, globes in the ceiling
    for x in range(12, 27):
        v.set(x, FL + 1, Z + 1, stair(TUFFB, 'north'))
        if not 17 <= x <= 20: v.set(x, FL + 1, Z + 5, stair(TUFFB, 'south'))
    for x in (13, 18, 24): v.set(x, FL + 5, Z + 3, GLOW)
    v.chest(27, FL + 1, Z + 1, 'south', 'sbo')
    # two bogies, their wheels on the rails, and the tanks between them
    for a in (12, 23):
        for x in (a, a + 3):
            for z in (Z + 1, Z + 5): v.set(x, BED + 2, z, WHEEL)
        for x in (a + 1, a + 2):
            v.set(x, BED + 2, Z + 1, BEAMX); v.set(x, BED + 2, Z + 5, BEAMX)
            v.set(x, BED + 2, Z + 3, ANDE)
        for z in (2, 4): v.set(a + 1, BED + 2, Z + z, BEAMZ)
    for x in (18, 19, 20):
        for z in (2, 3, 4): v.set(x, BED + 2, Z + z, C + 'item_vault[axis=x,large=false]')


def octo(cx, cz, r):
    return [(x, z) for x in range(cx - r, cx + r + 1) for z in range(cz - r, cz + r + 1) if abs(x - cx) + abs(z - cz) <= r + 1]


def crystal(x, y, z, core):
    """Facets of the diamond column: clear and pale blocks in oblique bands, a lit spine."""
    if core: return MC + 'sea_lantern' if y % 5 == 0 else MC + 'calcite'
    k = (x + 2 * z + y // 2) % 5
    return (MC + 'light_blue_stained_glass', MC + 'glass', MC + 'light_blue_stained_glass', MC + 'white_stained_glass', MC + 'packed_ice')[k]


def columns(v):
    cz = 3
    # whole: twelve faces up to a cut point
    for y in range(SURF + 1, SURF + 18):
        r = 2 if y < SURF + 15 else 1 if y < SURF + 17 else 0
        for x, z in octo(32, cz, r):
            v.set(x, y, z, crystal(x, y, z, abs(x - 32) + abs(z - cz) == 0))
    # broken aslant: a thick stump cut on a slant, its high side to the west
    for x, z in octo(7, cz, 2):
        cut = SURF + 8 - 2 * (x - 5) + h(x, 3, z, 2)
        for y in range(SURF + 1, max(SURF + 1, cut) + 1):
            v.set(x, y, z, crystal(x, y, z, x == 7 and z == cz))
    # what fell from it: the upper shaft lying across the ground, snapped once
    for x in range(11, 22):
        zc = cz + (1 if x > 16 else 0)
        if x == 16: continue
        for z, y in ((zc - 1, 1), (zc, 1), (zc + 1, 1), (zc - 1, 2), (zc, 2), (zc + 1, 2), (zc, 3)):
            v.set(x, SURF + y, z, crystal(x, y, z, z == zc and y == 2))
    for z in (2, 3, 4): v.set(16, SURF + 1, z, crystal(16, 1, z, False))
    for x, z, t in ((10, 2, 2), (10, 5, 1), (23, 5, 2), (24, 2, 1), (13, 6, 1), (4, 6, 1), (26, 5, 1)):
        for y in range(SURF + 1, SURF + 1 + t): v.set(x, y, z, crystal(x, y, z, False))
    for x, z in ((12, 8), (13, 8), (14, 9), (8, 8)):                      # a few pieces down in the cut
        v.set(x, BED + 1, z, crystal(x, 2, z, False))
    for x in range(3, 24):
        for z in range(1, 7):
            if h(x, 5, z, 5) == 0 and (x, SURF + 1, z) not in {k for k, s in v.b.items() if s != AIR}:
                v.set(x, SURF + 1, z, MC + 'gravel' if h(x, 6, z, 2) else half(MC + 'andesite'))


def marks(v):
    for x, y, z, tag in ((20, SURF + 1, 26, 'sbo_halt'), (19, FL + 1, 19, 'sbo_captain'), (14, FL + 1, 20, 'sbo_foreman'),
                         (23, FL + 1, 20, 'sbo_worker'), (30, FL + 1, 19, 'sbo_worker')):
        v.set(x, y, z, AIR); v.set(x, y + 1, z, AIR)
        v.mark(x, y, z, 'sbo', tag)


def halt():
    v = V()
    ground(v); trench(v); platform(v); car(v); columns(v); marks(v)
    return v


def untag(path):
    """structlib tags every marker 'dune_spawn'; dune_camps.js would sweep ours away, dune_sbo.js wakes them."""
    f = nbtlib.load(path)
    for e in f['entities']:
        e['nbt']['Tags'] = nbtlib.List[nbtlib.String]([t for t in e['nbt']['Tags'] if str(t) != 'dune_spawn'])
    f.save(path)


MAKERS = {'sbo_halt': halt}
if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    for n, make in MAKERS.items():
        make().save(n); untag(os.path.join(structlib.OUT, n + '.nbt'))
