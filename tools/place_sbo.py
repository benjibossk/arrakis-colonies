"""The crust halt of Ix (template dune:sbo_halt), original design: a rail halt cut into the rock under an open sky,
its platform, the narrow gauge ore train that left the burning city, and two diamond columns of the old vault, one whole, one broken.
No film shows any of it: real mine trains and mine galleries gave the look (refs outside the repository), the
materials those of the Ixian workshop (tools/place_junction_ix.py). x east, z south, the engine at the west end, the
platform south of the train. The train is scenery here; /dune_trains on (dune_trains.js) makes a real Create train of it.
 Footprint 40 x 30, eight layers under the ground.
Usage: python -X utf8 tools/place_sbo.py [out_dir]"""
import math, os, sys
import nbtlib
import structlib
from voxkit import V, AIR
from filmlib import C, CD, MC, box, stair

W, D = 40, 30
SURF = 7                                  # the top block of the ground; people stand at SURF + 1
BED = 1                                   # rail bed of the trench
FL = 4                                    # floor of the train and top block of the platform
Z = 10                                    # north side of the rail bed
LINE, HEAD = 13, 14                       # z of the track, x of the front bogie

IRON, ANDE, BRASS = C + 'industrial_iron_block', C + 'andesite_casing', C + 'brass_casing'
SC, SCP = C + 'cut_scorchia_bricks', C + 'polished_cut_scorchia'
TUFF, PTUFF = C + 'cut_tuff_bricks', C + 'polished_cut_tuff'
TUFFB = C + 'cut_tuff_brick'
GLASS = C + 'framed_glass'                # a full block: no pane anywhere in this place
GIRDER = C + 'metal_girder[axis=%s,bottom=false,top=false,waterlogged=false,x=%s,z=%s]'
POST = GIRDER % ('y', 'false', 'false')
BEAMZ = GIRDER % ('z', 'false', 'true')
RAIL = 'railways:track_blackstone_narrow[shape=xo,turn=false,waterlogged=false]'
BOGEY = 'railways:narrow_small_bogey[axis=x,waterlogged=false]'
IRONWALL = CD + 'industrial_iron_sheet_metal[axis=y]'
LAMP = MC + 'waxed_copper_bulb[lit=true,powered=false]'
SOUL = MC + 'soul_lantern[hanging=false,waterlogged=false]'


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
        v.set(x, BED + 1, LINE, RAIL)
    for x0, x1 in ((1, 2), (37, 38)):                                    # the two tunnel mouths, an arch each
        box(v, x0, x1, BED + 1, SURF - 2, Z, Z + 6, AIR)
        box(v, x0, x1, SURF - 1, SURF - 1, Z + 1, Z + 5, AIR)
        v.set(x0, BED + 1, LINE, RAIL); v.set(x1, BED + 1, LINE, RAIL)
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
        for z in range(15, 22):
            for y in range(BED, FL): v.set(x, y, z, rock(x, y, z) if z > 18 else SC)
            v.set(x, FL, z, BRASS if z == 15 and x % 6 == 0 else SCP if z == 15 else TUFF if (x + z) % 7 else PTUFF)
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
    for x in (7, 32): v.chest(x, FL + 1, 21, 'north', 'sbo')


def engine():
    """The mine engine (x 14 to 18): narrow, tall and black, two front windows under a round lamp, a door on the platform side."""
    b = {}
    def put(u, w, y, st): b[(HEAD + u, y, LINE + w)] = st
    for u in range(5):
        for w, up in ((-1, 'south'), (0, None), (1, 'north')):
            put(u, w, FL, IRON)                                                 # the dark frame
            put(u, w, FL + 3, stair(C + 'polished_cut_scorchia', up) if up else SC)   # a rounded black roof
            if u in (0, 4) or w:
                put(u, w, FL + 1, IRONWALL)
                put(u, w, FL + 2, IRONWALL)
    for u, w in ((0, -1), (0, 1), (4, -1), (4, 1), (1, -1), (1, 1)): put(u, w, FL + 2, GLASS)   # two windows at each end
    for y in (FL + 1, FL + 2): b.pop((HEAD + 3, y, LINE + 1))                  # the open door
    for u in (0, 4):
        for y in (FL + 1, FL + 2): put(u, 0, y, SC)                            # the centre post between the windows
    put(0, 0, FL + 3, LAMP)                                                     # the headlamp
    put(1, 0, FL + 1, C + 'controls[facing=east,open=false,virtual=false,waterlogged=false]')
    for u in (0, 3): put(u, 0, FL - 1, BOGEY)
    return b


def wagon(u0):
    """An ore tub of riveted iron, 4 long: its load in the middle, two real chests on the platform side."""
    b = {}
    def put(u, w, y, st): b[(HEAD + u0 + u, y, LINE + w)] = st
    for u in range(4):
        for w, side in ((-1, 'south'), (0, None), (1, 'north')):               # the belly of the tub slopes in
            put(u, w, FL, stair(C + 'cut_scorchia_brick', side, 'top') if side else IRON)
        put(u, -1, FL + 1, IRON if u in (0, 3) else IRONWALL)
    for u in (0, 3):
        for w in (0, 1): put(u, w, FL + 1, IRON)
    for u in (1, 2):
        put(u, 0, FL + 1, MC + 'raw_iron_block')
        put(u, 1, FL + 1, MC + f'chest[facing=south,type=single,waterlogged=false]')
    put(1, 0, FL - 1, BOGEY)
    return b


def cars():
    """[(blocks, glue box)] from the front of the train; the front bogie is the first block after the station's target."""
    return [(engine(), (HEAD, FL - 1, LINE - 1, HEAD + 4, FL + 3, LINE + 1))] + [
        (wagon(u0), (HEAD + u0, FL - 1, LINE - 1, HEAD + u0 + 3, FL + 1, LINE + 1)) for u0 in (6, 11)]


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
    ground(v); trench(v); platform(v)
    for blocks, _ in cars(): v.b.update(blocks)
    columns(v); marks(v)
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
