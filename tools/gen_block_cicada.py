"""Study of a small luxury ornithopter (the Cicada of the third film): hull in real blocks, two long faceted wings on each side.
NOT IN THE GAME: no ship definition, no structure in server/kubejs. It writes a structure and renders where it is told to.

Usage: python -X utf8 tools/gen_block_cicada.py <output directory>       Environment: see gen_block_flyers.py

Seen on the pictures: pointed nose, trapezium of glass on each flank, glazed windscreen over the nose, one door on each side, two wing pivots on
each side one above the other (the lower one further aft, in a round fairing), dark faceted wings folded to the back, low jointed skids,
grille on the back with a violet light, padded cream seats. Guessed: size in metres, open wings, span, belly, rear of the cabin.
Front = north (-z), x = 0 is the middle, y = 0 is the ground layer."""
import gzip, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, structlib, ship_check, pilot_view
from gen_block_flyers import Ship, LIME, CDEEP, SCORCH, BRASS, IRON, SHEET, AIR, M, C, D, slab, stair, trap, connect
GLASS = C + 'framed_glass'
NAME = 'block_cicada'
# wings: pivot (x from the middle), then yaw (0 = straight out, 90 = to the back), pitch and roll for each position
WINGS = [dict(at=(2.5, 4.8, 6.5), folded=(80, -10, 40), open=(-12, 7, 4), scale=1.0), dict(at=(3.9, 2.6, 7.5), folded=(80, -9, 40), open=(13, 1, 4), scale=.92)]
LENGTH = 11.6
# along the blade: place, leading edge, trailing edge, height of the ridge, droop
PLAN = [(.15, -.25, .3, .12, 0), (.3, -.6, .9, .3, .05), (.64, -.6, 1.1, .3, 0), (.86, -.42, .85, .2, -.3), (1, -.2, .35, .08, -.8)]


def build():
    v = Ship(NAME, 'Cicada', 400); b = LIME; dk = SCORCH; up = CDEEP
    def both(x, y, z, f):
        """f(facing away from the hull, facing the hull)."""
        v.set(x, y, z, f('east', 'west')); v.set(-x, y, z, f('west', 'east'))
    def corner(x, y, z, front=True, half='bottom'):
        """Outer corner of the nose (front) or of the rear."""
        for s in (1, -1): v.set(x * s, y, z, f"{b[1]}[facing={'south' if front else 'north'},half={half},shape=outer_{'right' if (s > 0) == front else 'left'}]")
    # belly and floor
    v.fill(-1, 1, 2, 1, 1, 9, b[0]); v.fill(-1, 1, 4, 1, 1, 6, SHEET)
    for x in (-1, 0, 1): v.set(x, 1, 1, stair(b, 'south', 'top')); v.set(x, 1, 9, stair(b, 'north', 'top'))
    for z in range(3, 9): both(2, 1, z, lambda o, i: stair(b, i, 'top'))
    # nose: three blocks, pointed
    v.set(0, 1, 0, slab(dk, 'top')); v.set(0, 2, 0, stair(b, 'south')); corner(1, 2, 0); corner(2, 2, 1)
    v.fill(-1, 2, 1, 1, 2, 1, b[0]); v.fill(-1, 2, 2, 1, 2, 2, dk[0])
    # trapezium of glass on each flank, with the door at its rear end
    for s in (1, -1):
        for y, z in ((2, 2), (2, 3), (2, 4), (3, 4)): v.set(2 * s, y, z, GLASS)
        for h, y in (('lower', 2), ('upper', 3)):
            v.set(2 * s, y, 5, f"{C}framed_glass_door[facing={'west' if s > 0 else 'east'},half={h},hinge={'left' if s > 0 else 'right'},open=false]")
        v.fill(2 * s, 2, 6, 2 * s, 3, 8, b[0])
    v.sym(2, 3, 3, GLASS)
    # windscreen: three panes, then two rows of flat panes in the roof, each side of a bar
    v.fill(-1, 3, 2, 1, 3, 2, GLASS)
    for x in (-1, 1):
        for z in (3, 4): v.set(x, 4, z, f'{C}framed_glass_trapdoor[facing=north,half=bottom,open=false]')
    v.set(0, 4, 3, slab(b)); v.set(0, 4, 4, slab(b))
    # roof, back with its grille over the violet light, blunt rear with a dark slot
    v.fill(-1, 4, 5, 1, 4, 8, slab(b)); v.fill(-1, 2, 7, 1, 3, 8, b[0]); v.fill(-1, 2, 9, 1, 2, 9, b[0])
    for z in (7, 8): v.set(0, 3, z, M + 'pearlescent_froglight'); v.set(0, 4, z, trap('north'))
    for x in (-1, 0, 1): v.set(x, 3, 9, stair(b, 'north')); v.set(x, 2, 10, slab(b)); v.set(x, 1, 10, slab(dk, 'top'))
    corner(2, 2, 9, False); corner(2, 3, 9, False); v.sym(2, 2, 9, b[0])
    # wing pivots: low turret on the back, round fairing on the flank
    for z in (5, 7): both(2, 4, z, lambda o, i: slab(b))
    both(2, 4, 6, lambda o, i: slab(dk))
    for z, f in ((6, 'south'), (8, 'north')): both(3, 2, z, lambda o, i: stair(b, f))
    both(3, 2, 7, lambda o, i: dk[0]); both(3, 1, 7, lambda o, i: slab(b, 'top')); both(3, 3, 7, lambda o, i: slab(b))
    # inside: two seats in front, two behind, controls
    v.control('steering wheel', -1, 2, 3); v.control('throttle lever', 1, 2, 3); v.room(0, 2, 3, 0, 3, 4)
    v.station('pilot', -1, 2, 4, 'white'); v.station('copilot', 1, 2, 4, 'white'); v.station('passenger', -1, 2, 6, 'white'); v.station('passenger', 1, 2, 6, 'white')
    v.set(0, 2, 6, slab(b)); v.room(-1, 2, 5, 1, 3, 5)
    # skids: drums under the belly, one jointed arm to each corner, flat shoes; a step under each door
    v.fill(0, 0, 4, 0, 0, 7, up[0])
    for z in (4, 7): v.sym(1, 0, z, up[0])
    v.sym(2, 0, 4, slab(up, 'top')); v.sym(2, 0, 3, slab(up, 'top')); v.sym(2, 0, 2, stair(up, 'south')); v.sym(3, 0, 2, up[0]); v.sym(3, 0, 1, slab(up)); v.sym(3, 0, 0, slab(dk))
    v.sym(2, 0, 7, slab(up, 'top')); v.sym(2, 0, 8, stair(up, 'north')); v.sym(3, 0, 8, up[0]); v.sym(3, 0, 9, slab(up)); v.sym(3, 0, 10, slab(dk))
    v.sym(1, 0, 5, slab(up, 'top')); v.sym(2, 0, 5, slab(up, 'top')); v.sym(3, 0, 5, up[0]); v.sym(3, 1, 5, slab(up)); both(4, 0, 5, lambda o, i: stair(up, i))
    v.men = [(0, 2, 5)]
    return v


def blades(where, lift=0.0):
    """Faces of the four wings: (corners, normal, material 0 vane / 1 spar / 2 pale facet), x from the middle. `lift`: part of a beat."""
    out = []
    for w in WINGS:
        yaw, pitch, roll = w[where]; pitch += lift; a, p, r = map(math.radians, (yaw, pitch, roll)); L = LENGTH * w['scale']
        d = np.array([math.cos(a) * math.cos(p), math.sin(p), math.sin(a) * math.cos(p)]); c = np.array([-math.sin(a), 0, math.cos(a)]); n = np.cross(c, d)
        n = n if n[1] > 0 else -n; c, n = c * math.cos(r) + n * math.sin(r), n * math.cos(r) - c * math.sin(r)
        at = np.array(w['at']); P = lambda s, e, h: at + d * s * L + c * e + n * h
        def quad(q, m, up):
            k = np.cross(q[1] - q[0], q[2] - q[0]); k = k if np.linalg.norm(k) > 1e-6 else np.cross(q[2] - q[0], q[3] - q[0]); k = k / np.linalg.norm(k); k = k if k @ up > 0 else -k
            for s in (1, -1): out.append(([(x * s, y, z) for x, y, z in q], (k[0] * s, k[1], k[2]), m))
        # square arm with a collar, then facets on both sides of a ridge
        for s0, s1, t in ((-.03, .17, .14), (-.03, .03, .3), (.09, .12, .22)):
            for u, h in ((c, n), (n, c)):
                for g in (1, -1): quad([at + d * s * L + u * t * g + h * t * f for s, f in ((s0, -1), (s1, -1), (s1, 1), (s0, 1))], 1, u * g)
            quad([at + d * s1 * L + c * t * i + n * t * j for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1, d)
        for (s0, l0, t0, h0, y0), (s1, l1, t1, h1, y1) in zip(PLAN, PLAN[1:]):
            m0, m1 = l0 + (t0 - l0) * .38, l1 + (t1 - l1) * .38
            quad([P(s0, l0, y0), P(s1, l1, y1), P(s1, m1, y1 + h1), P(s0, m0, y0 + h0)], 1, n); quad([P(s0, m0, y0 + h0), P(s1, m1, y1 + h1), P(s1, t1, y1), P(s0, t0, y0)], 0, n)
            quad([P(s0, l0, y0), P(s1, l1, y1), P(s1, m1, y1 - h1 * .5), P(s0, m0, y0 - h0 * .5)], 1, -n); quad([P(s0, m0, y0 - h0 * .5), P(s1, m1, y1 - h1 * .5), P(s1, t1, y1), P(s0, t0, y0)], 0, -n)
    return out


def main():
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); v = build(); v.b = {k: st for k, st in v.b.items() if st != AIR}; connect(v.b)
    err, f = ship_check.check(v, v.limit, v.entities)
    hit = pilot_view.in_the_way(v.b, next(p for w, *p in v.stations if w == 'pilot'))
    print(f"{NAME}: {'x'.join(map(str, f['size']))} (x, y, z), {f['blocks']} blocks, {f['kinds']} kinds, mass {f['mass']:.0f} kpg, headroom {f['headroom']}, {sum(hit.values())} rays of the pilot stopped")
    for e in err: print('  NOTE', e)
    for k in ('folded', 'open'):
        p = np.array([c for q, _, _ in blades(k) for c in q]); q = np.array(list(v.b)); lo = np.minimum(p.min(0), q.min(0) - (.5, 0, 0) + (.5, 0, 0)); hi = np.maximum(p.max(0), q.max(0) + 1)
        print(f'  wings {k}: width {2 * p[:, 0].max():.1f}, length {hi[2] - lo[2]:.1f}, height {hi[1] - lo[1]:.1f}')
    structlib.OUT = out; v.save(NAME); path = f'{out}/{NAME}.nbt'; raw = gzip.decompress(open(path, 'rb').read()); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0))


if __name__ == '__main__': main()
