"""Arrakis: the house of the Spacing Guild, where a Navigator receives.
Usage: python -X utf8 tools/place_guild_house.py [outdir]
From the "Navigator - Mechanical System" set of Dune: Part Three. Its scale model is a table: a slab on slanted sides over an open hall,
a ribbed pillar through both floors. Above, floor and ceiling are covered with channels that run to one disc ringed with lights;
a scaled arm comes out of the disc and holds the long dark hull of the Navigator.
Axes: +z (south) is the open side, y = 0 the ground, people stand at y = 1, in the audience hall at y = 14.
One layer of stone lies under everything (y = -1), so the ground of the site is `GROUND` -2 in gen_structures.py."""
import math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import structlib
from voxkit import V, AIR, fam, box, inter, minus, plane, union
from place_arrakeen import rnd

M, C = 'minecraft:', 'create:'
SKIN, SKIN2, SKIN3 = fam(C + 'polished_cut_scorchia'), fam(C + 'cut_scorchia'), fam(C + 'cut_scorchia_bricks')
EARTH, EARTH2, EARTH3 = fam(C + 'polished_cut_scoria'), fam(C + 'cut_scoria'), fam(C + 'cut_scoria_bricks')
SCALE, SCALE2 = fam(C + 'polished_cut_ochrum'), fam(C + 'cut_ochrum_bricks')
HULL, HULL2 = fam(M + 'polished_blackstone'), fam(M + 'polished_blackstone_bricks')
LAMP, GLASS = M + 'ochre_froglight[axis=y]', M + 'orange_stained_glass'
D = 13                      # block of the upper floor
IX, IZ, TOP = 21, 19, 33    # inside of the audience hall: half sizes, last block of air
SX = (23, 24, 25)           # the stairs, one in each side
OX, OZ, ROOF = 27, 21, 37   # outside


def st(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def pillar(axis, kind='scoria'): return f'{C}{kind}_pillar[axis={axis}]'


def channel(x, z):
    """The pattern of floors and ceilings: channels run straight, turn once, and end at the disc. -> (axis, 0 groove | 1 | 2)"""
    r = math.hypot(x, z)
    if r < 14.5:
        k = (math.degrees(math.atan2(z, x)) % 360) / (360 / 56)
        return ('x' if abs(x) > abs(z) else 'z'), int(k) % 4 and 1 + int(k) % 2
    along = abs(x) * .9 > abs(z)
    s = (z if along else x) + (int((abs(x) if along else abs(z)) - 14) // 5) * (1 if (z if along else x) > 0 else -1)
    return ('x' if along else 'z'), 0 if s % 4 == 0 else 1 + (s // 4 + s) % 2


def shell(v):
    body = union(box(-OX, 0, -OZ, OX + 1, ROOF, OZ + 1),
                 *[inter(plane(s * 1, .3, 0, 38.4 + (s > 0)), plane(-s, 0, 0, -20), plane(0, -1, 0, 0), plane(0, 1, 0, ROOF - 3), plane(0, .45, 1, 20), plane(0, 0, -1, 17)) for s in (-1, 1)])
    cut = union(box(-IX - .0, 1, -IZ, IX + 1, D - 1, OZ + 8), box(-IX, D + 1, -IZ, IX + 1, TOP + 1, IZ + 1))
    def skin(x, y, z):
        if y in (D - 1, D) or y >= TOP + 2 and (y - TOP) % 2 == 0: return SKIN
        k = z % 6 if abs(x) > OX else (x if abs(z) >= OZ - 1 else z) % 6
        if abs(x) >= OX and k in (2, 3, 4): return EARTH3 if k == 3 else EARTH2        # brown ribs on the slanted sides
        return SKIN if k == 0 else SKIN3 if rnd(4, (x + z) // 6, y // 5) < .3 else SKIN2
    v.sculpt(minus(body, cut), (-41, 0, -23, 41, ROOF, 24), skin)
    face(v)
    for x in range(-39, 40):
        for z in range(-OZ, OZ + 1):
            if v.get(x, 0, z) not in (None, AIR): v.set(x, -1, z, M + 'stone')


def face(v):
    """Relief on the outside: the channels of the hall also run over the front, the back and the roof, to a disc with lights."""
    def rib(k, axis): return pillar(axis) if k == 1 else EARTH3[0]
    for zf, out in ((OZ, 1), (-OZ, -1)):
        for x in range(-OX, OX + 1):
            for y in range(D + 1, ROOF - 1):
                h = y - 24; r = math.hypot(x, h)
                ax, k = channel(x, h * 1.6)
                if r < 5.5:
                    a = int((math.degrees(math.atan2(h, x)) % 360) / 30)
                    v.set(x, y, zf + out, AIR if r < 1.6 else SCALE[0] if (a + int(r / 2)) % 2 else SCALE2[0])
                    if r < 1.6: v.set(x, y, zf, LAMP)
                elif r < 6.6: v.set(x, y, zf, LAMP if int((math.degrees(math.atan2(h, x)) % 360) / 13) % 2 else SKIN[0])
                elif k: v.set(x, y, zf + out, rib(k, 'x' if ax == 'x' else 'y'))
        for x in range(-OX, OX + 1):                       # the edges of the two slabs of the table
            for y in (D - 1, D, ROOF - 1): v.set(x, y, zf + out, SKIN[0])
            v.set(x, D - 1, zf + 2 * out, st(SKIN, 'north' if out > 0 else 'south', 'top')); v.set(x, D, zf + 2 * out, SKIN[2] + '[type=bottom]')
    for x in range(-OX, OX + 1):
        for z in range(-OZ - 1, OZ + 2):
            ax, k = channel(x, z); slot = abs(x) < IX and 0 <= z - round(5 - x * .12) < 3
            if k and not slot: v.set(x, ROOF, z, EARTH2[2] + '[type=bottom]' if k == 1 else EARTH3[2] + '[type=bottom]')


def floors(v):
    for x in range(-IX, IX + 1):
        for z in range(-IZ, IZ + 1):
            ax, k = channel(x, z)
            for y in (0, D):
                v.set(x, y, z, EARTH2[2] + '[type=bottom]' if k == 0 and y == D else SKIN2[0] if k == 0 else pillar(ax) if k == 1 else EARTH3[0])
            v.set(x, D - 1, z, SKIN[0])
            # the ceilings: ribs hang between the grooves
            for top in (D - 2, TOP):
                if top == D - 2 and z > IZ - 1: continue
                v.set(x, top, z, AIR if k == 0 else pillar(ax) if k == 1 else EARTH3[2] + '[type=top]')
    # walls of the audience hall: tall ribs, the same channels standing
    for y in range(D + 1, TOP + 1):
        for x in range(-IX, IX + 1):
            for z in (-IZ, IZ):
                k = x % 4
                v.set(x, y, z, pillar('y') if k in (1, 2) else EARTH3[0] if k == 3 else SKIN2[0])
        for z in range(-IZ + 1, IZ):
            for x in (-IX, IX):
                k = z % 4
                v.set(x, y, z, pillar('y') if k in (1, 2) else EARTH3[0] if k == 3 else SKIN2[0])
    # the slot in the roof: one beam of day across the hall
    for x in range(-IX + 1, IX):
        for w in (0, 1, 2):
            z = round(5 - x * .12) + w
            for y in range(TOP, ROOF): v.set(x, y, z, AIR)
            v.set(x, ROOF - 1, z, M + 'white_stained_glass')


def disc(v):
    # pillar through the lower hall
    for y in range(1, D):
        for x in range(-5, 6):
            for z in range(-5, 6):
                r = math.hypot(x, z); a = int((math.degrees(math.atan2(z, x)) % 360) / 15)
                lim = 4.6 if y < 3 or y > D - 4 else 3.6
                if r < lim: v.set(x, y, z, pillar('y', 'scorchia') if a % 2 else SKIN3[0])
    # disc of plates in the audience hall, an open throat in the middle
    def ring(X, Y, Z):
        r = np.hypot(X - .5, Z - .5)
        return np.maximum.reduce([(np.sqrt(((r - 6.5) / 3.6) ** 2 + ((Y - D - 1) / 2.4) ** 2) - 1) * 2.4, D + 1 - Y])
    def plates(x, y, z):
        a = int((math.degrees(math.atan2(z, x)) % 360) / 18)
        return SCALE if (a + int(math.hypot(x, z) / 2.2)) % 2 else SCALE2
    v.sculpt(ring, (-11, D + 1, -11, 12, D + 4, 12), plates)
    for x in range(-3, 4):
        for z in range(-3, 4):
            if math.hypot(x, z) < 3.3: v.set(x, D, z, HULL[0])
    # fourteen lights around it, under small hoods
    for i in range(14):
        a = math.radians(i * 360 / 14 + 13)
        x, z = round(11.4 * math.cos(a)), round(11.4 * math.sin(a))
        v.set(x, D, z, LAMP)
        f = ('west' if x > 0 else 'east') if abs(x) > abs(z) else ('north' if z > 0 else 'south')
        v.set(x, D + 1, z, st(EARTH, {'west': 'east', 'east': 'west', 'north': 'south', 'south': 'north'}[f], 'top'))


TX, TZ = -9, -3                                  # middle of the upright tank of the audience hall


def navigator(v):
    """The upright tank of the audience hall and the arm that carries it: a curve through control points, scales along it.
    The occupant is not made of blocks: a marker only, dune_tank_creature.js (room nav_upper: 7 x 8 x 5)."""
    P = [np.array(p, float) for p in ((.5, D - 1, .5), (3.2, D + 6, .5), (1.2, D + 12, .2), (-3.5, D + 15.5, -1), (TX + .5, D + 15, TZ + .5))]
    def at(t):
        s = min(int(t * 4), 3); u = t * 4 - s
        p0, p1, p2, p3 = P[max(s - 1, 0)], P[s], P[s + 1], P[min(s + 2, 4)]
        return .5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3)
    def radius(t): return 2.4 if int(t * 34) % 2 else 1.7                 # scales: wide, narrow, wide
    ts = [i / 100 for i in range(101)]
    near = [(at(t), radius(t)) for t in ts]
    def dist(X, Y, Z): return np.minimum.reduce([np.sqrt((X - p[0]) ** 2 + (Y - p[1]) ** 2 + (Z - p[2]) ** 2) - r for p, r in near])
    def where(x, y, z): return min(ts, key=lambda t: np.linalg.norm(at(t) - np.array((x + .5, y + .5, z + .5))))
    v.sculpt(dist, (-13, D, -7, 8, TOP, 6), lambda x, y, z: SCALE if int(where(x, y, z) * 34) % 2 else EARTH3)
    low, high = D + 5, D + 12                                            # the gas, 8 high
    for dx in range(-4, 5):
        for dz in range(-3, 4):
            x, z = TX + dx, TZ + dz
            corner, edge = abs(dx) == 4 and abs(dz) == 3, abs(dx) == 4 or abs(dz) == 3
            if not corner:
                for y in range(D + 1, low):                              # the stem and the floor of the tank
                    if y == low - 1: v.set(x, y, z, LAMP if abs(dx) < 2 and abs(dz) < 2 else HULL[0])
                    elif abs(dx) < 3 and abs(dz) < 2: v.set(x, y, z, (HULL if (dx + y) % 2 else HULL2)[0])
                v.set(x, high + 1, z, HULL[0])                           # the lid
                if abs(dx) < 4 and abs(dz) < 3: v.set(x, high + 2, z, HULL2[0])
            for y in range(low, high + 1):
                if corner: b = HULL[0]
                elif not edge: b = AIR
                elif dz == -3 or abs(dx) == 4 and dz < 0: b = (HULL2 if x % 2 else HULL)[0]   # dark behind: the creature stands out
                else: b = 'create:framed_glass'
                v.set(x, y, z, b)
    for dx in (-3, 3): v.set(TX + dx, high, TZ - 2, M + 'light[level=7,waterlogged=false]')      # no lamp in front of the creature
    v.mark(TX, low, TZ, 'nav_tank', 'nav_upper', 'yaw:0')
    for x, z in ((TX - 3, TZ - 1), (TX + 3, TZ - 1)):                                              # two stays, so that the tank hangs
        for y in range(high + 3, TOP + 1): v.set(x, y, z, pillar('y', 'scorchia'))


def stairs(v):
    """One flight in each side, from the open hall to the audience hall."""
    for s in (-1, 1):
        for i in range(D):                       # goes north
            y, z = 1 + i, 6 - i
            for w in SX:
                for k in range(0, 4): v.set(s * w, y + k, z, AIR)
                v.set(s * w, y, z, st(EARTH, 'north')); v.set(s * w, y - 1, z, EARTH3[0])
        for w in SX:
            for z in range(7, 11):               # foot
                v.set(s * w, 0, z, EARTH3[0])
                for k in range(1, 5): v.set(s * w, k, z, AIR)
            for z in range(-11, -6):             # landing
                v.set(s * w, D, z, EARTH3[0])
                for k in range(1, 5): v.set(s * w, D + k, z, AIR)
        for z in (8, 9):                         # doors
            for y in (1, 2, 3): v.set(s * 22, y, z, AIR); v.set(s * 21, y, z, AIR)
            v.set(s * 22, 0, z, EARTH3[0])
        for z in (-9, -8):
            for y in (1, 2, 3): v.set(s * 22, D + y, z, AIR); v.set(s * 21, D + y, z, AIR)
            v.set(s * 22, D, z, EARTH3[0])
        for y, z in ((3, 10), (8, 3), (D + 3, -11)): v.set(s * 26, y, z, LAMP)
        for y, z in ((4, 7), (D + 4, -10)): v.set(s * 24, y, z, M + 'light[level=14,waterlogged=false]')


def build():
    v = V()
    shell(v); floors(v); disc(v); navigator(v); stairs(v)
    # the stand of the audience, south of the disc: spice is laid on the copper plate
    for x in range(-3, 4):
        for z in (14, 15): v.set(x, D + 1, z, EARTH[2] + '[type=bottom]')
    v.set(0, D + 1, 13, SKIN[0]); v.set(0, D + 2, 13, M + 'waxed_chiseled_copper')
    for x in (-1, 1): v.set(x, D + 1, 13, SKIN[0]); v.set(x, D + 2, 13, SKIN[2] + '[type=bottom]')
    # desk of the agent in the lower hall, benches, store
    for x in range(-14, -7): v.set(x, 1, -10, SKIN[2] + '[type=top]')
    v.set(-13, 2, -10, M + 'lantern[hanging=false]'); v.set(-12, 1, -16, M + 'cartography_table'); v.set(-10, 1, -16, M + 'lectern[facing=south,has_book=false]')
    for x in (8, 9, 11, 12, 14): v.set(x, 1, -16, M + 'barrel[facing=up,open=false]')
    for z in range(-6, 7, 2):
        if abs(z) > 1: v.sym(15, 1, z, st(SKIN, 'east'))
    v.chest(-14, 1, -16, 'south', 'guilde'); v.chest(13, 1, -16, 'south', 'guilde')
    # light: enough to see the channels, the beam stays brighter
    n = 0
    for ys, lv in (((3, 7), 14), ((D + 3, D + 8, D + 13, D + 18), 12)):
        for y in ys:
            for x in range(-20, 21, 4):
                for z in range(-16, 21 if y < D else 17, 4):
                    near = abs(z - 4) < 3 and y > D
                    if v.get(x, y, z) in (None, AIR): v.set(x, y, z, M + f'light[level={15 if near else lv},waterlogged=false]'); n += 1
    print('lights', n)
    import place_rsd_tank; place_rsd_tank.tank(v)      # the Navigator's floating tank, lower hall
    v.mark(0, 1, 8, 'guild_house')
    v.mark(-11, 1, -12, 'guild_agent')
    v.mark(11, 1, -13, 'guild_factor')
    v.mark(0, D + 2, 14, 'navigator')
    # a cell left out of the template keeps the ground of the site: without this a dune stays inside the open lower hall
    for x in range(-IX, IX + 1):
        for z in range(-IZ, OZ + 2):
            for y in list(range(1, D - 1)) + (list(range(D + 1, TOP + 1)) if z <= IZ else []):
                if v.get(x, y, z) is None: v.set(x, y, z, AIR)
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('guild_house')
