"""Kaitain: the banquet hall of the Landsraad. Two leaning walls of pale stone meet at a slot of light; a round window closes the north end,
and one long table stands on a round carpet. After the concept art "Dining Room Flashback" of the third film.
Usage: python -X utf8 tools/place_banquet.py [outdir]
Axes: x = 0 is the axis of symmetry, +z (south) is the entrance, y = 0 the ground layer, people stand at y = 1."""
import math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, structlib
from voxkit import V, AIR, fam

M, C = 'minecraft:', 'create:'
STONE, RIB, TEXT, STEP = fam(C + 'cut_limestone'), fam(C + 'polished_cut_limestone'), fam(C + 'small_limestone_bricks'), fam(C + 'cut_limestone_bricks')
PALE, GRAY = fam(C + 'polished_cut_calcite'), fam(C + 'polished_cut_andesite')
GLASS, PANE, GLOW = M + 'white_stained_glass', M + 'white_stained_glass_pane', M + 'ochre_froglight[axis=y]'
FOOT, LEAN, TOP = 15.5, .72, 25          # half width at the floor, how much the walls lean, height
END, OUT = 17.5, 21.                     # inner and outer face of the two end walls
CY, R = 6., 6.                           # the round window
NORM = math.hypot(1, LEAN)


def st(f, facing, half='bottom'): return f'{f[1]}[facing={facing},half={half}]'
def light(n): return M + f'light[level={n},waterlogged=false]'
def lean(X, Y): return (np.abs(X - .5) - (FOOT - LEAN * (Y - 1))) / NORM       # < 0 inside the hall
def phase(Z): return np.abs((np.abs(Z - .5) + 3) % 6 - 3)                      # distance to the nearest rib


def walls(v):
    def f(X, Y, Z):
        k, p, u = lean(X, Y), phase(Z), np.abs(X - .5)
        lo = np.where(p < 1, -1.3, np.where(p < 1.9, -.3, .7)); hi = np.where(p < 1, 3.4, np.where(p < 1.9, 2.8, 2.1))
        slot = np.where((u < 1.5) & (p >= 1), 1., -1.)
        return np.maximum.reduce([lo - k, k - hi, np.abs(Z - .5) - 21.4, 0 - Y, Y - TOP, slot])
    def pal(x, y, z):
        p = float(phase(np.float64(z + .5)))
        return RIB if p < 1 else STONE if p < 1.9 else TEXT
    v.sculpt(f, (-22, 0, -22, 22, TOP, 22), pal)
    for z in range(-17, 18):                                                   # the slot of light on the ridge
        for x in (-1, 0, 1):
            if v.get(x, 20, z) in (None, AIR): v.set(x, 20, z, GLASS)


def relief(X, Y):
    """How far the face of an end wall stands out (+) or is cut back (-): the ring of the window, the stepped triangles beside it."""
    u = np.abs(X - .5); r = np.hypot(u, Y - CY)
    ring = np.where(r < R + 1.2, 1.9, np.where(r < R + 2.3, 1.2, np.where(r < R + 3.4, .5, 0.)))
    t = np.minimum.reduce([Y - 1.2, (u - 9.5) * .9 - (Y - 1.2) * .1, (15.2 - u) * .81 - (Y - 1.2) * .58])
    return np.where(r < R + 3.4, ring, np.where(t > 1., -2., np.where(t > .15, -1., 0.)))


def ends(v):
    for s in (-1, 1):
        def f(X, Y, Z):
            z, u = (Z - .5) * s, np.abs(X - .5); e = relief(X, Y)
            hole = np.maximum(R - np.hypot(u, Y - CY), np.where((u < 1.) & (Y > CY), 1., -9.))
            return np.maximum.reduce([END - e - z, z - OUT - np.maximum(e, -.9), lean(X, Y) - 1.2, hole, 0 - Y, Y - TOP + 1])
        def pal(x, y, z):
            r = math.hypot(x, y + .5 - CY)
            if r > R + 3.4: return GRAY if float(relief(np.float64(x + .5), np.float64(y + .5))) < -1.5 else STONE
            return RIB if r < R + 1.2 else STEP if r < R + 2.3 else RIB
        v.sculpt(f, (-20, 0, min(15 * s, 24 * s), 20, TOP, max(15 * s, 24 * s)), pal)
        rnd, z = random.Random(1965), 19 * s                                   # the lattice: an uneven screen of stone and light
        for x in range(-7, 8):
            for y in range(1, 13):
                if v.get(x, y, z) not in (None, AIR) or math.hypot(x, y + .5 - CY) > R + .8: continue
                door = s > 0 and (abs(x) < 4 and y < 5, abs(x) == 4 and y < 6 or abs(x) < 5 and y == 5)
                if door and door[0]: continue                                  # the way in
                solid = door and door[1] or rnd.random() < (.62 if x % 3 == 0 or y % 4 == 1 else .1)
                v.set(x, y, z, STEP[0] if solid else PANE)
        for y in range(12, TOP - 1):
            if v.get(0, y, z) in (None, AIR): v.set(0, y, z, GLASS)


def ground(v):
    for x in range(-19, 20):
        for z in range(-23, 32):
            hall = abs(z) <= 22
            if not hall and abs(x) > 9: continue
            big = (x + 60) % 5 == 0 or (z + 60) % 5 == 0
            v.set(x, -1, z, M + 'stone'); v.set(x, 0, z, (STEP if big else RIB)[0] if hall else (RIB if abs(x) < 4 else STEP)[0])
    for s in (-1, 1):                                                          # two mirrors of water before the door
        for x in range(5, 9):
            for z in range(24, 31):
                rim = x in (5, 8) or z in (24, 30)
                v.set(s * x, 0, z, PALE[0] if rim else M + 'water[level=0]')
                if rim: v.set(s * x, 1, z, PALE[2] + '[type=bottom]')


def table(v):
    for x in range(-9, 10):                                                    # round carpet, rings of worn colour
        for z in range(-9, 10):
            r = math.hypot(x, z)
            if r < 9.4: v.set(x, 1, z, M + ('gray' if r > 8.4 or 6 < r < 7 or 3 < r < 4 else 'brown') + '_carpet')
    L = 11
    for z in range(-L, L + 1):
        for x in (-1, 0, 1): v.set(x, 1, z, STONE[2] + '[type=top]')
    for z in (-7, 7):
        for x in (-1, 0, 1): v.set(x, 1, z, STONE[0])
        v.set(0, 1, z - 1, st(STONE, 'south', 'top')); v.set(0, 1, z + 1, st(STONE, 'north', 'top'))
    v.set(0, 2, 0, C + 'basin[facing=down]')
    for z in (-1, 1): v.set(0, 2, z, GRAY[2] + '[type=bottom]')
    dishes = ['potted_azalea_bush', 'potted_red_tulip', 'potted_allium', 'potted_flowering_azalea_bush']
    seats = [z for z in range(-10, 11, 4)]
    for i, z in enumerate(seats):
        for s, f in ((-1, 'west'), (1, 'east')):
            v.set(s * 3, 1, z, st(PALE, f))
            v.set(s, 2, z, M + ('brown_candle[candles=3,lit=true,waterlogged=false]' if (i + (s > 0)) % 2 else dishes[i % 4]))
    for s, f in ((-1, 'north'), (1, 'south')):                                 # the two ends of the table: the host and the guest of honour
        v.set(0, 1, s * (L + 2), st(PALE, f)); v.set(0, 2, s * (L - 1), M + dishes[1 if s > 0 else 3])


def build():
    v = V()
    ground(v); walls(v); ends(v); table(v)
    for s in (-1, 1):                                                          # the service, between the ribs
        for z in (-9, 9): v.set(s * 14, 1, z, GLOW)
    v.chest(-13, 1, -14, 'east', 'kaitain'); v.chest(13, 1, -14, 'west', 'kaitain')
    for y in (4, 9, 14):
        for x in range(-12, 13, 4):
            for z in range(-16, 17, 4):
                if float(lean(np.float64(x + .5), np.float64(y + .5))) < -1.5 and v.get(x, y, z) in (None, AIR): v.set(x, y, z, light(15 if z < -8 else 12))
    v.mark(0, 1, 16, 'kaitain_banquet')
    v.mark(0, 3, 0, 'banquet_table')
    for s in (-1, 1): v.mark(6 * s, 1, -14, 'corrino_g'); v.mark(5 * s, 1, 15, 'corrino_g')
    return v


if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    build().save('kaitain_banquet')
