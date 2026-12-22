"""Complete spice harvesters: dune:harvester_harkonnen and dune:harvester_smugglers (the wreck, dune:spice_harvester, is another file).

A long low slab on four trapezoid track units, an intake mouth between the front ones, a framed bay of windows in the
sloped front, a crowded roof with its raised T spine, a bridge at the back. Front = north (-z), x = 0 is the middle.
y = 0 is the ground layer (the tracks sink one block into the sand); the deck is at y = 7, the roof at y = 12.
Inside: control cabin, spice hold, machine room with bunks, ladder to the bridge, rear ramp.
Usage: python tools/gen_harvesters.py [output directory]"""
import sys, structlib
from voxkit import *
structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
M = 'minecraft:'
DARK = fam(M + 'polished_deepslate'); TILE = fam(M + 'deepslate_tiles'); BLACK = fam(M + 'polished_blackstone')
COPPER = fam(M + 'waxed_exposed_cut_copper'); GREEN = fam(M + 'waxed_weathered_cut_copper'); TUFF = fam(M + 'polished_tuff')
DRIP = fam('create:polished_cut_dripstone'); SCORIA = fam('create:polished_cut_scoria'); BRICK = fam('create:cut_scoria_bricks'); WOOD = fam(M + 'spruce_planks', M + 'spruce_stairs', M + 'spruce_slab')
MUD = fam(M + 'mud_bricks'); RED = fam(M + 'red_nether_bricks')
IRON = 'create:industrial_iron_block'; SHEET = 'createdeco:industrial_iron_sheet_metal[axis=y]'
RAILT = 'createdeco:industrial_iron_catwalk_railing'
def trap(f, half='bottom', op='false', m='createdeco:industrial_iron'): return f'{m if ":" in m else M + m}_trapdoor[facing={f},half={half},open={op}]'
def rail(*d): return RAILT + '[' + ','.join(f'{k}={str(k in d).lower()}' for k in DIRS) + ']'


def tracks(v, zc, half, style):
    """One pair of track units centred on z = zc: trapezoid side, ridged links, dark recessed plates, road wheels."""
    prof = [half - 3.2, half - 1.6, half - .4, half, half - .9, half - 2.6]
    def f(X, Y, Z):   # hexagon in the y-z plane
        d = np.abs(Z - zc)
        return np.maximum.reduce([7 - X, X - 12, -Y, Y - 6, (d - np.interp(Y, [0, 3, 3.6, 6], [half - 3.4, half, half, half - 2.8]))])
    def pal(x, y, z): return TILE if z % 2 else DARK
    v.sculpt(f, (6, 0, zc - half - 1, 12, 6, zc + half + 1), pal)
    # side plates: the ring of links stands out by one block
    for z in range(zc - half, zc + half + 1):
        for y in range(1, 5):
            inset = 2 + (abs(y - 3) if y > 3 else 3 - y)
            if abs(z - zc) > half - inset: continue
            for x in (11, 7):
                v.set(x, y, z, M + 'gray_terracotta')
                v.rm(x, y, z) if x == 11 else None
            v.set(10, y, z, M + 'polished_blackstone' if (z - zc) % 4 else M + 'gray_terracotta')
    for i, z in enumerate(range(zc - half + 4, zc + half - 3, 3)):   # road wheels
        v.set(11, 2, z, M + 'polished_basalt[axis=x]')
        v.set(11, 1, z, f'{BLACK[2]}[type=top]')
        for d, a in ((-1, 'south'), (1, 'north')): v.put(11, 2, z + d, trap('east', 'bottom', 'true'))
    for z in range(zc - half + 3, zc + half - 2): v.set(11, 4, z, trap('east', 'top', 'true') if (z - zc) % 3 else M + 'polished_basalt[axis=x]')
    for (x, y, z), st in list(v.b.items()):   # the other side
        if x > 5 and abs(z - zc) <= half + 1: v.set(-x, y, z, flip(st))


def hull(style):
    smug = style == 'smugglers'
    f = inter(box(-11, 6, -22, 12, 13, 21), plane(0, 1, 0, 12.5),
              plane(0, -.75, -1, 15.2), plane(0, 1.15, -1, 32.4),       # front: undercut below, long slope above
              plane(0, 1, 1, 31.2), plane(0, -1, 1, 13.8),              # back
              mirror(plane(1, .9, 0, 21.4)), mirror(plane(1, -1, 0, 4.6)),    # flanks
              mirror(plane(1, 0, -1, 28.5)), mirror(plane(1, 0, 1, 29.5)))   # corners cut in plan
    def pal(x, y, z):
        a = abs(x)
        if y == 6: return DARK if (z % 6 == 0) else SCORIA
        if y >= 11 and a < 9 and -17 < z < 19: return (DRIP if (a // 3 + (z + 30) // 4) % 3 else COPPER) if not smug else (GREEN if (a * 3 + (z + 30) // 3 * 5) % 7 == 0 else MUD if (x // 3 + (z + 30) // 5) % 3 else WOOD)
        if z % 6 == 0 and a > 8: return DARK                                           # frames
        if y == 7: return BRICK
        if smug:
            k = ((z + 40) // 3 * 7 + y // 2 * 3 + (x > 0) * 2) % 9
            return GREEN if k == 0 else WOOD if k in (3, 7) else MUD if k in (1, 5) else COPPER if k == 4 else SCORIA
        return (DRIP if (z + 40) // 6 % 2 else COPPER) if y == 8 or (z * 5 + y * 3) % 7 else SCORIA
    return f, pal


def harvester(style):
    v = V(); smug = style == 'smugglers'
    f, pal = hull(style)
    v.sculpt(f, (-12, 5, -23, 12, 13, 22), pal, shell=1.0)
    tracks(v, -11, 7, style); tracks(v, 11, 7, style)
    deck(v, smug); front(v, smug); mouth(v, smug); flanks(v, smug); roof(v, smug); bridge(v, smug); ramp(v, smug); interior(v, smug)
    people(v, smug)
    v.save('harvester_' + style)


def deck(v, smug):
    for (x, y, z), st in list(v.b.items()):   # floor laid on the bottom plates
        if y == 7 and st == AIR:
            v.set(x, y, z, SHEET if abs(x) < 2 else M + ('spruce_planks' if smug and z > 5 else 'polished_deepslate' if (x + z) % 4 else 'deepslate_tiles'))
    # belly between the tracks: a keel with beams, pipes and lamps
    for z in range(-6, 17):
        for x in range(-4, 5): v.set(x, 5, z, (M + 'polished_blackstone' if abs(x) < 4 else f'{DARK[1]}[facing={"west" if x > 0 else "east"},half=top]') if z % 5 else M + 'deepslate_tiles')
        if z % 5 == 0: v.set(0, 4, z, 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
        for x in (-2, 2): v.set(x, 4, z, M + 'waxed_weathered_copper_grate' if z % 3 == 0 else M + 'polished_basalt[axis=z]')
    for zc in (-11, 11):   # suspension arms between the hull and the track units
        for z in (zc - 3, zc, zc + 3):
            for x in (5, 6): v.sym(x, 5, z, IRON); v.sym(x, 4, z, f'{BLACK[1]}[facing=east,half=top]')
            v.sym(6, 3, z, IRON)


def front(v, smug):
    glass = M + 'orange_stained_glass'
    for (x, y, z), st in list(v.b.items()):
        if y in (9, 10) and z < -16 and st != AIR and abs(x) < 10 and (x, y, z - 1) not in v.b:
            a = abs(x)
            if a in (3, 4, 6, 7):
                v.set(x, y, z, glass)
                for q in range(z + 1, z + 4):
                    if v.get(x, y, q) not in (AIR, None): v.set(x, y, q, AIR)
            elif a in (2, 5, 8): v.set(x, y, z, M + 'polished_deepslate'); v.put(x, y, z - 1, 'createdeco:industrial_iron_support[facing=north]' if y == 9 else f'{DARK[2]}[type=bottom]')
    # ribbed centre
    for y in range(7, 12):
        zs = [z for (x, yy, z) in v.b if x == 0 and yy == y]
        z = min(zs)
        for x in (-1, 0, 1): v.set(x, y, z, SHEET if x == 0 else M + 'polished_basalt[axis=y]')
        v.put(0, y, z - 1, f'{BLACK[2]}[type={"top" if y % 2 else "bottom"}]')
    for x in (4, 7):
        zs = min(z for (a, yy, z) in v.b if a == x and yy == 8)
        v.sym(x, 8, zs - 1, 'createdeco:yellow_industrial_iron_lamp[facing=north,inverted=true,lit=true]')


def mouth(v, smug):
    """Intake between the front tracks: open throat with a slanted chute, toothed drum in front, spice running up."""
    wall = SCORIA if smug else BRICK
    for z in range(-22, -8):
        h = (z + 21) * .42
        y = max(int(h), 0); half = 'top' if h - int(h) >= .5 else 'bottom'
        for x in range(-5, 6):
            if z < -21: continue
            for q in range(0, y): v.set(x, q, z, (DARK if (z + x) % 5 else TILE)[0]) if q >= y - 1 else None
            v.set(x, y, z, ('dunemm:spice_sand' if half == 'top' else f'{DARK[2]}[type=bottom]') if abs(x) < 4 else DARK[0])
        for q in range(max(y - 1, 0), 7):
            if z < -21 + (q < 2) + (q > 4): continue
            v.sym(6, q, z, IRON if z % 5 == 0 else wall[0])
        if z % 5 == 0:
            for x in range(-5, 6): v.set(x, 6, z, IRON)
            v.sym(5, 5, z, f'{DARK[1]}[facing=east,half=top]')
    for q in range(0, 6): v.sym(6, q, -22, f'{DARK[1]}[facing=south,half={"top" if q % 2 else "bottom"}]')
    for x in range(-5, 6):   # drum and teeth
        v.set(x, 1, -22, IRON if x % 2 else M + 'polished_basalt[axis=x]')
        v.set(x, 1, -23, 'create:mechanical_drill[facing=north]' if x % 2 == 0 else f'{BLACK[1]}[facing=south,half=bottom]')
        v.set(x, 2, -22, f'{BLACK[2]}[type=bottom]' if x % 2 == 0 else 'create:mechanical_drill[facing=up]')
        v.set(x, 0, -22, f'{DARK[1]}[facing=south,half=top]')
        v.set(x, 0, -23 - (x % 3 == 0), 'dunemm:spice_sand')
    for x in (-3, 0, 3): v.set(x, 5, -19, 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]')
    v.sym(6, 6, -22, IRON); v.sym(7, 1, -22, f'{DARK[1]}[facing=west,half=bottom]')


def flanks(v, smug):
    glass = M + 'orange_stained_glass'
    for z in range(-16, 18):
        k = z % 6
        x = max((a for (a, y, zz) in v.b if y == 9 and zz == z), default=0)
        for y in (9, 10):
            xx = max((a for (a, q, zz) in v.b if q == y and zz == z), default=0)
            if xx < 10: continue
            if k in (2, 3, 4) and (z // 6) % 2 == 0: v.sym(xx, y, z, M + 'waxed_exposed_copper_grate' if y == 10 or k != 3 else glass)
            elif k in (2, 3, 4): v.sym(xx, y, z, M + 'gray_terracotta'); v.sym(xx + 1, y, z, trap('east', 'bottom', 'true', 'waxed_exposed_copper' if y == 9 or not smug else 'spruce'))
            elif k == 0: v.sym(xx + 1, y, z, f'{DARK[1]}[facing=west,half={"top" if y == 9 else "bottom"}]')
    if not smug:   # House colours: red band under the windows, banners on the frames
        for (x, y, z), st in list(v.b.items()):
            if y == 8 and abs(x) >= 10 and st != AIR and abs(z) < 17 and abs(z) > 1 and z % 6: v.set(x, y, z, RED[0])
        for z in (-12, -6, 6, 12):
            for sx, f in ((1, 'east'), (-1, 'west')):
                x = max(a for (a, y, zz) in v.b if y == 9 and zz == z)
                v.set(sx * (x + (0 if (x, 9, z) not in v.b or 'stairs' in v.b[(x, 9, z)] else 1)), 10, z, f'{M}red_wall_banner[facing={f}]')
    # gantries over the gap between the tracks
    for z in range(-7, 8):
        for x in (11, 12): v.sym(x, 6, z, 'createdeco:industrial_iron_catwalk[bottom=true]')
        d = ['east'] + (['north'] if z == -7 else []) + (['south'] if z == 7 else [])
        if z not in (0,): v.sym(12, 7, z, rail(*d))
        if z in (-7, 7): v.sym(11, 7, z, rail('north' if z < 0 else 'south'))
        if z % 7 == 0 and z: v.sym(12, 5, z, 'createdeco:industrial_iron_support[facing=down]'); v.sym(11, 5, z, f'{DARK[1]}[facing=west,half=top]')
    for y in range(0, 7): v.sym(13, y, 0, 'createdeco:industrial_iron_ladder[facing=east]'); v.sym(12, y, 0, M + 'polished_basalt[axis=y]')
    for y in range(8, 10):   # doors on the gantries
        for x in range(8, 13): v.sym(x, y, 0, AIR)
        v.sym(9, y, 0, f'createdeco:industrial_iron_door[facing=west,half={"lower" if y == 8 else "upper"},hinge=left,open=false]')
    for x in (9, 10, 11): v.sym(x, 7, 0, M + 'polished_deepslate')
    for y in range(7, 11):
        for z in (-1, 1): v.sym(10, y, z, M + 'polished_deepslate')


def roof(v, smug):
    Y = 12
    top = {}
    for (x, y, z), st in v.b.items():
        if st != AIR and y >= 10: top[(x, z)] = max(top.get((x, z), 0), y)
    flat = {k for k, y in top.items() if y == Y or (y == 11)}
    lvl = Y + 1 if any(y == Y for y in top.values()) else Y
    # raised T spine
    sp = union(box(-2, lvl, -12, 3, lvl + 1.5, 8), box(-7, lvl, -14, 8, lvl + 1.5, -9), box(-1, lvl, -13, 2, lvl + 2, 7))
    v.sculpt(sp, (-8, lvl, -15, 8, lvl + 2, 8), lambda x, y, z: DARK if z % 4 == 0 else SCORIA if not smug else BRICK)
    for z in range(-7, 8, 3): v.sym(3, lvl, z, f'{DARK[1]}[facing=west,half=bottom]')
    # panels, hatches, pipes
    for x in range(4, 10):
        for z in range(-7, 9):
            if (x, z) not in flat: continue
            c, r = (x - 4) // 3, (z + 7) // 4
            u, w2 = (x - 4) % 3, (z + 7) % 4
            for sx in (1, -1):
                k = (c * 3 + r * 5 + (sx > 0) * 2) % 6
                if u == 2 or w2 == 3: continue
                if k in (0, 1): st = f'{(COPPER if not smug else GREEN)[2]}[type=bottom]'
                elif k == 2: st = trap('north')
                elif k == 3: st = f'{TILE[2]}[type=bottom]'
                elif k == 4 and u == 0: st = M + 'waxed_exposed_copper_grate' if w2 == 1 else f'{DARK[2]}[type=bottom]'
                elif k == 5 and u == 1: st = M + f'{"polished_basalt"}[axis=z]'
                else: continue
                v.put(sx * x, lvl, z, st)
    for z in range(-16, 18):    # edge railing, with the pipes running along it
        xs = [x for (x, zz) in flat if zz == z]
        if xs and max(xs) >= 9: v.sym(max(xs), lvl, z, 'createdeco:industrial_iron_mesh_fence' if z % 6 else M + 'polished_deepslate') if top[(max(xs), z)] == lvl - 1 else None
    # exhaust stacks on both sides of the bridge
    for z, h in ((9, 6), (12, 5), (15, 4)):
        for y in range(h):
            v.sym(8, lvl + y, z, M + ('polished_basalt[axis=y]' if y else 'polished_deepslate') if y % 3 != 2 else M + 'waxed_exposed_cut_copper')
        v.sym(8, lvl + h, z, 'create:cut_scoria_brick_wall'); v.sym(9, lvl, z, f'{DARK[1]}[facing=west,half=bottom]')
        v.sym(7, lvl, z, 'createdeco:industrial_iron_support[facing=east]')
    if smug:   # awning of patched sails, tied crates, a lookout mast
        for x in range(4, 10):
            for z in range(-6, 5):
                y = lvl + 3 + (x < 6)
                v.set(x, y, z, f'{M}{("white", "light_gray", "brown", "white", "orange")[(x * 2 + z // 2) % 5]}_carpet' if False else f'{M}{("light_gray", "white", "brown", "light_gray", "orange")[(x // 2 + z // 3) % 5]}_wool')
        for x, z in ((4, -6), (9, -6), (4, 4), (9, 4)):
            for y in range(lvl, lvl + 3 + (x < 6)): v.set(x, y, z, M + 'spruce_fence')
        for x, y, z, st in ((-6, 0, -4, 'barrel[facing=up]'), (-7, 0, -4, 'barrel[facing=east]'), (-6, 1, -4, 'barrel[facing=south]'), (-6, 0, -3, 'spruce_planks'), (-7, 0, 1, 'brown_wool'),
                            (-7, 0, 2, 'brown_wool'), (-6, 0, 2, 'brown_wool'), (-7, 1, 2, 'brown_carpet'), (6, 0, -2, 'barrel[facing=up]'), (7, 0, -2, 'hay_block[axis=x]'), (7, 0, 1, 'composter')):
            v.set(x, lvl + y, z, M + st)


def bridge(v, smug):
    b = 12 if (0, 12, 12) not in v.b else 13
    f = inter(box(-5, b, 8, 6, b + 5, 18), plane(0, .6, -1, .6 * b - 8 + .4), mirror(plane(1, .5, 0, 6.2 + .5 * b)), plane(0, .8, 1, 18.6 + .8 * b))
    v.sculpt(f, (-6, b, 7, 6, b + 5, 18), lambda x, y, z: (DARK if y == b else COPPER if (x + z) % 5 else SCORIA) if not smug else (WOOD if y % 2 else MUD if x > 0 else GREEN), shell=1.0)
    glass = M + 'orange_stained_glass'
    y = b + 2
    for (x, yy, z), st in list(v.b.items()):
        if yy == y and 7 <= z <= 18 and abs(x) <= 6 and st != AIR:
            n = [d for d, q in DIRS.items() if (x + q[0], y, z + q[2]) not in v.b]
            if len(n) == 1 and (x % 3 if n[0] in ('north', 'south') else z % 3):
                v.set(x, y, z, glass); q = DIRS[n[0]]
                if v.get(x - q[0], y, z - q[2]) not in (AIR, None): v.set(x - q[0], y, z - q[2], AIR)
    v.B = b
    for x in range(-2, 3):
        for z in (11, 12): v.set(x, b + 5, z, f'{DARK[2]}[type=bottom]')
    v.set(0, b + 5, 13, IRON); v.set(0, b + 6, 13, 'create:cut_scoria_brick_wall'); v.set(0, b + 7, 13, M + 'lightning_rod[facing=up]')
    v.set(3, b + 5, 14, M + 'lightning_rod[facing=up]'); v.set(-3, b + 5, 12, 'createdeco:red_industrial_iron_lamp[facing=up,inverted=true,lit=true]')


def ramp(v, smug):
    m = WOOD if smug else DARK
    zb = max(z for (x, y, z) in v.b if x == 0 and y == 8)
    for x in range(-2, 3):
        for y in (8, 9, 10):
            for z in range(zb - 1, zb + 2): v.set(x, y, z, AIR)
        for z in range(zb - 1, zb + 1): v.set(x, 7, z, M + 'polished_deepslate')
        for i in range(8):
            y, z = 7 - i, zb + 1 + i
            v.set(x, y, z, f'{m[1]}[facing=north,half=bottom]')
            if y: v.set(x, y - 1, z, f'{DARK[1]}[facing=south,half=top]')
    for i in range(7):
        y, z = 7 - i, zb + 1 + i
        v.sym(3, y, z, IRON if i % 3 == 0 else f'{BLACK[2]}[type=top]'); v.sym(3, y + 1, z, 'createdeco:industrial_iron_mesh_fence')
    for y in (8, 9, 10): v.sym(3, y, zb, IRON)
    for x in range(-3, 4): v.set(x, 11, zb, M + 'polished_deepslate')
    v.sym(3, 10, zb + 1, 'createdeco:yellow_industrial_iron_lamp[facing=south,inverted=true,lit=true]')
    v.zb = zb


def interior(v, smug):
    s = v.set; lamp = 'createdeco:yellow_industrial_iron_lamp[facing=down,inverted=true,lit=true]'
    ins = {(x, z) for (x, y, z), st in v.b.items() if y == 9 and st == AIR and abs(x) < 11}
    # bulkheads at z = -12 and z = 6
    for zb in (-12, 6):
        for x in range(-11, 12):
            for y in range(8, 12):
                if v.get(x, y, zb) == AIR: s(x, y, zb, M + ('polished_deepslate' if x % 4 == 0 else 'polished_tuff' if smug else 'gray_terracotta') if y != 10 or x % 4 == 0 else 'createdeco:industrial_iron_window')
        for y in (8, 9, 10): v.set(0, y, zb, AIR)
        for x in (-1, 1):
            for y in (8, 9, 10): s(x, y, zb, IRON)
        s(0, 10, zb, f'{DARK[2]}[type=top]')
    # control cabin
    zf = min(z for x, z in ins if abs(x) < 2)
    for x in range(-7, 8):
        zz = min((z for a, z in ins if a == x), default=None)
        if zz is None or zz > -14: continue
        s(x, 8, zz, f'{BLACK[1]}[facing=north,half=top]' if x % 3 else M + 'observer[facing=up,powered=false]')
        s(x, 9, zz, (M + 'lever[face=floor,facing=north,powered=false]', M + 'stone_button[face=floor,facing=north,powered=false]', M + 'daylight_detector', M + 'lever[face=floor,facing=north,powered=true]')[x % 4])
    for x in (-4, 0, 4): s(x, 8, zf + 2, 'create:brown_seat'); s(x, 8, zf + 3, trap('south', 'bottom', 'true', 'spruce'))
    for x in (-8, 8):
        s(x, 8, -13, M + 'barrel[facing=up]'); s(x, 9, -13, M + 'lantern[hanging=false]')
    s(5, 8, -13, M + 'cartography_table'); s(-5, 8, -13, M + 'lodestone')
    # hold: spice heaped along the middle, walkways on the sides, hoist beam above
    for x in range(-5, 6):
        for z in range(-10, 5):
            d = max(abs(x) - 1.5, 0) * 1.0 + abs(z + 3) * .32
            h = 3.4 - d + ((x * 7 + z * 3) % 5) * .12
            if abs(x) == 5 or z in (-10, 4): continue
            if abs(z) == 0 and abs(x) > 2: continue
            if h > .5: s(x, 8, z, 'dunemm:spice_sand' if (x + z) % 3 else 'dunemm:spice_block')
            if h > 1.5: s(x, 9, z, 'dunemm:spice_sand')
            elif h > .2 and v.get(x, 8, z) == AIR: pass
    for z in range(-10, 5):
        if z % 5 and z: v.sym(6, 8, z, rail('west')); 
        elif z: v.sym(6, 8, z, 'createdeco:industrial_iron_mesh_fence')
        if v.get(9, 11, z) == AIR: pass
        s(0, 11, z, IRON if z % 4 else lamp)
        for x in (-7, 7): s(x, 11, z, M + 'waxed_exposed_copper_grate' if z % 3 == 0 else M + 'polished_basalt[axis=z]')
    for z in (-6, 0, 3): s(0, 10, z, M + 'chain[axis=y]') if z else None
    for x, z in ((9, -9), (9, -8), (9, 3), (8, 4), (-9, 3), (-9, -9)):
        if v.get(x, 8, z) == AIR: s(x, 8, z, M + 'barrel[facing=up]'); s(x, 9, z, M + ('barrel[facing=west]' if z % 2 else 'spruce_trapdoor[facing=north,half=bottom,open=false]'))
    v.chest(-8, 8, 4, 'north', 'harkonnen_epice')
    # machine room: two engines with their pipes, bunks, stores
    for sx in (1, -1):
        for z in (9, 10, 11):
            s(sx * 8, 8, z, M + ('blast_furnace' if z == 10 else 'polished_blackstone_bricks') + (f'[facing={"west" if sx > 0 else "east"},lit=true]' if z == 10 else ''))
            s(sx * 8, 9, z, M + 'waxed_exposed_cut_copper' if z != 10 else IRON)
            s(sx * 9, 8, z, IRON); s(sx * 9, 9, z, M + 'waxed_exposed_copper_grate')
        s(sx * 8, 10, 10, M + 'polished_basalt[axis=y]'); s(sx * 8, 11, 10, M + 'polished_basalt[axis=y]')
        s(sx * 7, 8, 12, f'{M}lever[face=floor,facing=north,powered=false]')
    for x, z in ((6, 16), (-6, 16)):
        for y in (8, 10):
            if v.get(x, y, z) == AIR:
                s(x, y, z, M + ('brown' if smug else 'red') + '_bed[facing=south,part=foot,occupied=false]'); s(x, y, z + 1, M + ('brown' if smug else 'red') + '_bed[facing=south,part=head,occupied=false]')
        s(x + (1 if x > 0 else -1), 8, 17, M + 'barrel[facing=up]')
        for z2 in (z, z + 1):   # the upper bunk rests on a plate
            if v.get(x, 9, z2) == AIR: s(x, 9, z2, 'createdeco:industrial_iron_trapdoor[facing=south,half=top,open=false,powered=false,waterlogged=false]')
    v.chest(5, 8, 7, 'south', 'harkonnen'); s(6, 8, 7, M + 'smithing_table'); s(-5, 8, 7, M + 'stonecutter[facing=south]'); s(-6, 8, 7, M + 'water_cauldron[level=3]')
    for x in (-3, 3): s(x, 11, 9, lamp); s(x, 11, 14, lamp)
    # ceiling ribs, lockers, tool wall, mess table, pipes
    for z in range(-10, 20, 4):
        for x in range(-9, 10):
            if v.get(x, 10, z) == AIR and v.get(x, 11, z) != AIR and (x, z) != (-4, 14): s(x, 10, z, f'{DARK[2]}[type=top]')
    for z in range(8, 19):
        for x in (-7, 7):
            if v.get(x, 10, z) in (AIR, f'{DARK[2]}[type=top]'): s(x, 10, z, M + 'polished_basalt[axis=z]' if z % 4 else IRON)
    def free(x, y, z): return v.get(x, y, z) == AIR
    for sx in (1, -1):
        for z in (13, 14, 15):
            for y in (8, 9):
                if free(sx * 9, y, z): s(sx * 9, y, z, f'{M}barrel[facing={"west" if sx > 0 else "east"}]' if (y + z) % 3 else IRON)
            if free(sx * 9, 10, z): s(sx * 9, 10, z, f'{DARK[2]}[type=bottom]')
        for z in (-9, -6, -3, 3):
            if free(sx * 9, 8, z): s(sx * 9, 8, z, f'{DARK[1]}[facing={"east" if sx > 0 else "west"},half=bottom]')
        s(sx * 3, 8, 7, f'{M}{"anvil" if sx > 0 else "grindstone"}[{"facing=north" if sx > 0 else "face=floor,facing=north"}]')
    s(3, 8, 11, M + 'spruce_fence'); s(3, 9, 11, M + 'spruce_pressure_plate[powered=false]'); s(4, 8, 11, M + 'spruce_fence'); s(4, 9, 11, M + 'spruce_pressure_plate[powered=false]')
    s(3, 8, 12, f'{WOOD[1]}[facing=south,half=bottom]'); s(4, 8, 10, f'{WOOD[1]}[facing=north,half=bottom]')
    s(-3, 8, 10, M + 'barrel[facing=up]'); s(-4, 8, 10, 'dunemm:spice_block'); s(-3, 9, 10, M + 'lantern[hanging=false]')
    # ladder up to the bridge
    b = v.B
    for y in range(8, b + 1): s(-4, y, 14, f'createdeco:industrial_iron_ladder[facing=east]'); s(-5, y, 14, IRON) if y < b else None
    for x in range(-3, 4):
        for z in range(10, 17):
            if (x, z) != (-4, 14): s(x, b, z, M + 'polished_deepslate' if (x + z) % 2 else M + 'deepslate_tiles')
    s(-4, b + 1, 14, AIR); s(-4, b, 13, M + 'polished_deepslate'); s(-4, b, 15, M + 'polished_deepslate')
    for x in range(-3, 4):
        if v.get(x, b + 1, 10) == AIR: s(x, b + 1, 10, f'{BLACK[1]}[facing=north,half=top]')
    s(0, b + 1, 12, 'create:brown_seat'); v.chest(3, b + 1, 15, 'north', 'harkonnen_capitaine' if False else 'harkonnen'); s(2, b + 1, 15, M + 'lectern[facing=north]'); s(-1, b + 1, 15, M + 'lantern')
    if not smug:
        for x in (-6, 6): s(x, 10, 7, f'{M}red_wall_banner[facing=south]') if v.get(x, 10, 7) == AIR else None


def people(v, smug):
    g = ('smugglers', 'smuggler_g') if smug else ('harkonnen', 'harkonnen_g')
    for p in ((-3, 8, -14), (7, 8, -3), (-7, 8, 1), (3, 8, 13)): v.mark(*p, *g)
    if smug: v.mark(-11, 7, 3, *g); v.mark(0, 8, 9, 'smugglers', 'smuggler_chief', 'smuggler_harvester')
    else: v.mark(11, 7, 3, *g); v.mark(0, 8, 9, 'harkonnen', 'harkonnen_chef', 'harkonnen_moissonneuse')


if __name__ == '__main__':
    harvester('harkonnen'); harvester('smugglers')
