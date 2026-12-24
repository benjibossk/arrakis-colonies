"""dune:fremen_ruins, a city older than the Fremen, on Arrakis (after the production design of the third film):
a fan of long stone slabs half swallowed by the sand and two towers, a sand slope that goes down a crevice, a dark hall,
and behind a tilted square frame cut in the rock the lit chamber where the tribes meet in secret.
Coordinates: x = 0 is the axis, the entrance is south (+z); y = G is the ground block outside, the halls have their floor block at y = F.
Usage: python -X utf8 tools/place_fremen_ruins.py [outdir]"""
import sys, structlib
from voxkit import *
from place_arrakeen import rnd
M = 'minecraft:'; C = 'create:'
DR = fam(C + 'cut_dripstone'); PD = fam(C + 'polished_cut_dripstone'); DB = fam(C + 'cut_dripstone_bricks'); SB = fam(C + 'small_dripstone_bricks')
MUD = fam(M + 'mud_bricks'); OC = fam(C + 'cut_ochrum'); OB = fam(C + 'cut_ochrum_bricks'); PO = fam(C + 'polished_cut_ochrum')
SAND = (M + 'sand', M + 'smooth_sandstone_stairs', M + 'smooth_sandstone_slab'); STONE = M + 'smooth_sandstone'
GLOW = M + 'ochre_froglight[axis=y]'; LANT = M + 'soul_lantern[hanging=false]'
G, F = 16, 2                       # ground outside, floor block of the halls
CZ = -25                           # centre of the fan and of the chamber
CH = (13, -39, -13)                # chamber: half width, back, front
HALL = (12, -8, 6)                 # dark hall: half width, back, front

def old(x, y, z):
    """Weathered slabs: long courses, a few patches of brick."""
    r = rnd(y // 3, (x + 2 * y) // 7, z // 7)
    return (DR, DB, PD)[y % 3] if r < .72 else (SB, MUD, DB)[y % 3]
def warm(x, y, z):
    """Inside: finely cut walls, ochre where the light falls."""
    r = rnd(y // 2, x // 5, z // 5, 7)
    return (OB, OC, OB, PO)[y % 4] if r < .6 else (MUD, OC, DB, MUD)[y % 4]

def turned(cx, cz, ang, r0, r1, half, y0, y1):
    """Slab lying along a radius of the fan."""
    s, c = np.sin(ang), np.cos(ang)
    def f(X, Y, Z):
        u = (X - cx) * s + (Z - cz) * c; w = (X - cx) * c - (Z - cz) * s
        return np.maximum.reduce([r0 - u, u - r1, np.abs(w) - half, y0 - Y, Y - y1])
    return f

def fan(v):
    n = 26
    for i in range(n):
        ang = 2 * np.pi * (i + .5) / n
        if np.cos(ang) > .8: continue                                         # the south is the way in
        r = rnd(i, 3); r0 = 18.2 + 1.5 * (i % 2); end = 29 + 6 * r + 10 * np.sin(ang) ** 2; half = 2.1 - .3 * (i % 2); top = G + 8 + 3 * rnd(i, 5)
        steps = 3 + int((end - 26) / 5 + rnd(i, 9)); d = (end - r0) / steps
        for k in range(steps):                                                # each slab goes down in notches towards the sand
            y1 = top - (k * (top - G - 1) / steps) - .6 * rnd(i, k)
            v.sculpt(turned(.5, CZ, ang, r0 + k * d, r0 + k * d + d + .3, half - .25 * k / steps, 0, y1), (-46, 0, CZ - 36, 46, G + 14, 12), old)
            if rnd(i, k, 2) > .55:                                            # a block left standing on it
                v.sculpt(turned(.5, CZ, ang, r0 + k * d + .5, r0 + k * d + d * .55, half - .7, y1 - 1, y1 + 2.2), (-46, 0, CZ - 36, 46, G + 16, 12), old)

def shells(v):
    """Rock around the two halls, the great tilted slabs of their roofs."""
    w, a, b = CH
    v.sculpt(box(-w - 3, 0, a - 3, w + 4, G + 4, b + 3), (-w - 4, 0, a - 4, w + 4, G + 5, b + 4), old)
    w, a, b = HALL
    v.sculpt(box(-w - 3, 0, a - 5, w + 4, G + 2, b + 3), (-w - 4, 0, a - 6, w + 4, G + 3, b + 4), old)
    for x0, z0, lean, h in ((-15, -13, .16, 5), (-6, -9, -.12, 7), (3, -14, .1, 6), (11, -10, -.15, 5)):      # slabs thrown over the hall
        v.sculpt(lambda X, Y, Z: np.maximum.reduce([x0 - X, X - x0 - 5.4, z0 - Z, Z - 8.5, G - Y, Y - (G + h - .28 * (Z - z0) + lean * (X - x0))]),
                 (x0 - 1, G, z0 - 1, x0 + 7, G + 12, 10), old)

def hall(v):
    w, a, b = HALL
    # the ceiling is made of three slanted planes that lean on one another
    roof = lambda X, Z: np.minimum(15.2 - .5 * np.maximum(X - 1, 0), 11.5 + .42 * (X + w)) - .12 * np.maximum(Z, 0)
    f = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - w - .5, F + 1 - Y, Y - roof(X, Z), a - Z, Z - b - 1])
    skin(v, f, (-w - 3, 1, a - 2, w + 3, G + 1, b + 3))
    for x1, y1, z1, x2, y2, z2 in ((-13, 3, -3, -9, 7, 2), (-13, 3, 2, -8, 5, 7), (9, 3, -4, 13, 9, 0), (10, 3, 0, 13, 6, 4)):   # blocks out of the walls
        v.sculpt(box(x1, y1, z1, x2, y2, z2), (x1, y1, z1, x2, y2, z2), old)

def skin(v, f, bounds):
    v.sculpt(lambda X, Y, Z: np.maximum(f(X, Y, Z) - 1.6, -f(X, Y, Z)), bounds, warm)
    v.sculpt(f, bounds, lambda *_: AIR)

def chamber(v):
    w, a, b = CH; top = G + 5
    f = lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - w - .5, F + 1 - Y, Y - G + .22 * np.maximum(X, 0), a - Z, Z - b - 1])
    skin(v, f, (-w - 3, 1, a - 2, w + 3, G + 2, b + 3))
    # a skylight, square and turned, in receding frames
    s, c = np.sin(.55), np.cos(.55)
    q = lambda X, Z: np.maximum(np.abs((X - 1) * c + (Z - CZ) * s), np.abs((Z - CZ) * c - (X - 1) * s))
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([q(X, Z) - 9.6, G - Y, Y - G - 8.5 + .3 * np.abs(q(X, Z) - 8)]), (-14, G, CZ - 14, 16, G + 9, CZ + 14), old)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([q(X, Z) - 7.6 + .7 * np.floor((Y - 12) / 3) * (Y < G + 5) - 0 * X, 11 - Y, Y - G - 9]), (-14, 11, CZ - 14, 16, G + 9, CZ + 14), lambda *_: AIR)
    # blocks that hang from the ceiling and come out of the walls
    for x1, y1, z1, x2, y2, z2 in ((-14, 10, -40, -8, 17, -34), (-14, 7, -34, -10, 17, -29), (8, 9, -40, 14, 15, -35), (10, 5, -35, 14, 14, -30), (-14, 3, -21, -10, 8, -17),
                                   (10, 3, -20, 14, 6, -15), (-14, 12, -20, -7, 17, -13), (-4, 13, -40, 4, 17, -36)):
        v.sculpt(box(x1, y1, z1, x2, y2, z2), (x1, y1, z1, x2, y2, z2), warm)
    # wide steps up to the back, where the speakers stand
    for k, z in enumerate((-24, -28, -32)):
        for x in range(-9, 11):
            for zz in range(a, z + 1): v.set(x, F + 1 + k, zz, PO[0] if zz == z else warm(x, k, zz)[0])
            if x % 4: v.set(x, F + 1 + k, z, f'{PO[2]}[type=bottom]')
        for x in (-6, -2, 2, 6): v.set(x, F + 1 + k, z - 1, GLOW)
    y = F + 4
    for x in range(-1, 3):                                                       # the speaking stone
        v.set(x, y, -36, DB[0]); v.set(x, y + 1, -36, PD[2] + '[type=bottom]')
    for x, yy in ((-7, y), (8, y)): v.set(x, yy, -34, DB[0]); v.set(x, yy + 1, -34, LANT)

def frame(v):
    """The square on its corner between the hall and the chamber, cut deeper and deeper."""
    s, c = np.sin(.62), np.cos(.62)
    q = lambda X, Y: np.maximum(np.abs((X - .5) * c + (Y - 8.2) * s), np.abs((Y - 8.2) * c - (X - .5) * s))
    r = lambda Z: 5 + .75 * np.clip(np.floor((Z + 13) / 1.5), 0, 4)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([q(X, Y) - r(Z), F + 1 - Y, -14.5 - Z, Z + 6.5, np.abs(X - .5) - 11.5]), (-12, F + 1, -15, 13, 17, -6), lambda *_: AIR)
    for x in range(-12, 14):
        for z in range(-13, -7): v.set(x, F, z, warm(x, 1, z)[0])

def crevice(v):
    """Sand slope between two leaning walls, from the desert down to the hall."""
    z0, z1 = HALL[2], 30
    floor = lambda Z: F + 1 + (G - F) * np.clip((Z - z0 - 1) / (z1 - z0 - 6), 0, 1)
    half = lambda Z: 2.4 + .11 * (Z - z0)
    side = lambda X, Y, Z: np.abs(X - .5 - .8 * np.sin(Z / 5)) - half(Z) - .1 * (Y - floor(Z)) * np.sign(X)
    crest = lambda X, Z: G + 9 - .36 * (Z - z0) + 1.5 * (np.floor(Z / 6) % 2) + np.where(X > 0, 2, 0)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([side(X, Y, Z) - 4.2, -Y, Y - np.maximum(crest(X, Z), floor(Z)), z0 - 1 - Z, Z - z1]), (-13, 0, z0 - 1, 14, G + 13, z1), old)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([side(X, Y, Z), floor(Z) - 3 - Y, Y - G - 14, z0 - 3 - Z, Z - z1 - 1, np.where(Z < z0 + 3, Y - 13, -9)]), (-12, 0, z0 - 3, 13, G + 13, z1), lambda *_: AIR)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([side(X, Y, Z) - .4, F - .5 - Y, Y - floor(Z), z0 - 3 - Z, Z - z1]), (-12, 0, z0 - 3, 13, G + 2, z1), lambda x, y, z: SAND, keep=True)

def drifts(v):
    """Sand that came in with the wind."""
    for cx, cz, rx, rz, h, y0 in ((-9, 4, 6, 6, 2.6, F + 1), (8, 5, 5, 4, 1.8, F + 1), (4, 1, 7, 5, .9, F + 1), (-9, -15, 5, 4, 2.2, F + 1), (9, -23, 4, 5, 1.6, F + 1), (2, -18, 7, 4, .8, F + 1)):
        v.sculpt(lambda X, Y, Z: np.maximum(y0 - Y, Y - y0 - h * (1 - ((X - cx) / rx) ** 2 - ((Z - cz) / rz) ** 2)), (cx - rx, y0, cz - rz, cx + rx, y0 + 3, cz + rz), lambda *_: SAND, keep=True)

def buried(v):
    """The desert covers the roofs, the skylight stays open."""
    for x in range(-17, 19):
        for z in range(CH[1] - 4, HALL[1] - 2):
            for y in range(G + 12, G - 1, -1):
                st = v.get(x, y, z)
                if st in (None, AIR): continue
                if y in (G + 4, G + 5, G + 2, G + 3) and v.get(x, y + 1, z) in (None, AIR) and not (st.endswith(']') or v.get(x, y - 1, z) in (None, AIR)):
                    h = 1 + int(1.7 * rnd(x // 4, z // 4, 11) + .5 * rnd(x, z))
                    if np.hypot(x - 1, z - CZ) < 13: h = 1
                    for k in range(h): v.put(x, y + 1 + k, z, SAND[0])
                    if rnd(x, z, 4) > .5: v.put(x, y + 1 + h, z, SAND[2] + '[type=bottom]')
                break

def dune(v):
    """One long dune over the roof of the hall, the thrown slabs stand out of it."""
    top = lambda X, Z: G + 2.4 + 3.4 * (1 - ((X - .5) / 16) ** 2) + .9 * np.sin(X / 3.1 + Z / 4.3) + .5 * np.sin(Z / 2.3 - X / 7)
    v.sculpt(lambda X, Y, Z: np.maximum.reduce([np.abs(X - .5) - 15.6, HALL[1] - 4 - Z, Z - np.where(np.abs(X - .5) < 7.5, 4, 9), G + .5 - Y, Y - top(X, Z), 14 - np.hypot(X - .5, Z - CZ)]),
             (-16, G, HALL[1] - 4, 17, G + 9, 9), lambda *_: SAND, keep=True)

def towers(v):
    for x, z, r, h in ((-8, -46, 2.6, 17), (-1, -48, 2.2, 14)):
        v.sculpt(lambda X, Y, Z: np.maximum.reduce([np.abs(X - x) - r + .03 * (Y - G), np.abs(Z - z) - r + .03 * (Y - G), -Y, Y - G - h - .5 * (X - x)]), (x - 4, 0, z - 4, x + 4, G + h + 3, z + 4), old)
        for y in range(G + 3, G + h - 1, 3): v.rm(x, y, int(z + r - .5))

def fremen_ruins():
    v = V(); fan(v); shells(v); towers(v); chamber(v); hall(v); frame(v); crevice(v); drifts(v); buried(v); dune(v)
    # sand never hangs over a hole
    for (x, y, z), st in list(v.b.items()):
        if st == M + 'sand' and v.get(x, y - 1, z) in (None, AIR): v.set(x, y, z, STONE)
    v.mark(0, F + 1, -11, 'fremen_ruins')
    for x, y, z in ((-5, F + 4, -33), (6, F + 4, -33), (-7, F + 1, -21), (7, F + 1, -18), (-4, F + 1, -1), (5, F + 1, -2)): v.mark(x, y, z, 'ruins_g')
    v.chest(-9, F + 4, -38, 'south', 'sietch'); v.chest(10, F + 4, -38, 'south', 'sietch')
    v.save('fremen_ruins')

if __name__ == '__main__':
    structlib.OUT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs/data/dune/structure'
    fremen_ruins()
