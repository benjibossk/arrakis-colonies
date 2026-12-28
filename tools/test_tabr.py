"""Sietch Tabr: known blocks, water that cannot leak, nothing floating, every room reached on foot from the sand,
doors that open on two free sides, light in every corner a player can stand, and mod blocks for most of what is seen.
Usage: python -X utf8 tools/test_tabr.py
Env: DUNE_CLIENT_DIR (client folder with versions/1.21.1/1.21.1.jar and mods/) to check the block states."""
import sys
import place_tabr as P
import test_waterworks as T
from voxkit import props, sturdy

SIX = ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1), (0, 1, 0), (0, -1, 0))

# a cell of each place, in the coordinates of tools/place_tabr.py (x, feet, z)
ROOMS = {
    'the lock': (10, 8, 47), 'the great hall': (10, 8, 38), 'the west stair head': (2, 13, 39), 'the west gallery': (0, 13, 42),
    'the north gallery': (10, 13, 30), 'the east gallery': (20, 13, 42), 'the cistern walkway': (2, 8, 10),
    'the cistern workshop': (-3, 8, 10), 'the cistern garden': (6, 8, -3), 'the cistern quarters': (23, 8, 10),
    'the rite hall': (-9, 8, 37), 'the school': (-7, 13, 33), "Chani's laboratory": (29, 8, 33), 'the funeral still': (26, 8, 39),
    "Stilgar's room of audience": (26, 13, 34), "Stilgar's room of sleep": (27, 13, 40), 'the watch ledge': (19, 13, 58),
    'the windtrap': (10, 20, 33),
}


_PASS = T.passable
T.passable = lambda st: _PASS(st) or st.split('[')[0].endswith('_carpet')


def opaque(st):
    return st is not None and all(sturdy(st, d) for d in ('north', 'south', 'east', 'west', 'up'))


def light(b):
    """Block light of the glowglobes and lamps: 15 at the source, one less per block, stopped by full blocks."""
    lit = {k: 15 for k, st in b.items() if st == 'dune:glowglobe' or 'froglight' in st or 'copper_lamp' in st and 'lit=true' in st}
    lit.update({k: 3 * int(props(st)[1]['candles']) for k, st in b.items() if st.startswith('minecraft:candle[')})
    todo = sorted(lit, key=lambda k: -lit[k])
    for k in todo:                                   # breadth first, the strongest sources first
        v = lit[k] - 1
        if v <= 0: continue
        for d in SIX:
            q = (k[0] + d[0], k[1] + d[1], k[2] + d[2])
            if lit.get(q, 0) < v and q in b and not opaque(b[q]): lit[q] = v; todo.append(q)
    return lit


def doors(b):
    out = []
    for (x, y, z), st in b.items():
        n, p = props(st)
        if not n.endswith('_door') or p.get('half') != 'lower': continue
        dx, dz = (0, 1) if p['facing'] in ('north', 'south') else (1, 0)
        up = b.get((x, y + 1, z), '')
        ok = n in up and 'half=upper' in up and sturdy(b.get((x, y - 1, z)), 'up')
        ok = ok and all(T.passable(b.get((x + s * dx, y + h, z + s * dz))) for s in (1, -1) for h in (0, 1))
        ok = ok and all(b.get((x + s * dz, y + h, z + s * dx)) is not None and not T.passable(b.get((x + s * dz, y + h, z + s * dx))) for s in (1, -1) for h in (0, 1))
        out.append(((x, y, z), ok))
    return out


def main():
    v = P.sietch_tabr()
    mn = [min(k[i] for k in v.b) for i in range(3)]
    at = lambda x, y, z: (x - mn[0], y - mn[1], z - mn[2])
    fresh = T.built(v)
    b = T.read(P.NAME)
    T.check(b == fresh, 'sietch_tabr.nbt is not what tools/place_tabr.py writes')
    # the models of chests, beds, pots and banners do not list their properties: they are left out of the check of the states
    T.states({s for s in b.values() if not s.startswith(('minecraft:chest[', 'minecraft:brown_bed[', 'minecraft:decorated_pot[')) and '_wall_banner[' not in s})
    l = T.leaks(b)
    T.check(not l, f'water leaks, {len(l)} places, first {l[:3]}')
    f = T.floating(b)
    T.check(not f, f'floating: {len(f)}, first {f[:6]}')
    washed = [p for p, s in b.items() if s == 'dune:glowglobe' and any(T.water(b.get((p[0] + d[0], p[1] + d[1], p[2] + d[2]))) for d in SIX)]
    T.check(not washed, f'glowglobe washed away {washed[:3]}')
    T.check(mn[1] == 0 and all(at(x, 0, z) in b for x, z in ((10, 20), (-12, 40), (30, 40))), 'the buried layers are missing')

    # from the sand, three steps south of the entry
    start = at(13, P.H, P.Z1 + 4)
    seen = T.walk(b, start, ground=P.H - mn[1])
    for name, cell in ROOMS.items():
        T.check(at(*cell) in seen, f'not reached on foot: {name} {cell}')
    d = doors(b)
    T.check(len(d) >= 6 and all(ok for _, ok in d), f'doors: {len(d)}, unusable {[k for k, ok in d if not ok]}')
    # shut: the entry doors are the only way in
    walled = {k: (P.BRICK if '_door' in s else s) for k, s in b.items()}
    T.check(at(10, P.H, 38) not in T.walk(walled, start, ground=P.H - mn[1]), 'the hall can be reached without the doors of the lock')

    lit = light(b)
    inside = [k for k in seen if k in b and any((k[0], y, k[2]) in b and b[(k[0], y, k[2])] != 'minecraft:air' for y in range(k[1] + 2, k[1] + 30))]
    # dim as in the film, and no monster: in dune:arrakis one only appears at block light 0 (monster_spawn_block_light_limit),
    # and dune_immersion.js cancels the vanilla ones; the margin of 4 holds even if a lamp is broken next door
    dark = [k for k in inside if lit.get(k, 0) < 4 and not T.water(b.get(k)) and "hand_crank" not in b.get(k)]
    T.check(not dark, f'dark (under 4): {len(dark)} cells of {len(inside)}, first {[(k[0] + mn[0], k[1] + mn[1], k[2] + mn[2], lit.get(k, 0)) for k in sorted(dark)[:8]]}')
    share, n = T.share(b)
    T.check(share > .9, f'only {share:.0%} of what is seen is made of mod blocks')
    T.check(sum('fremen_chef' in t for *_, t in v.ent) == 1, 'there must be one naib marker')
    for *p, tags in v.ent:
        T.check(T.passable(b.get(at(*p))) and at(*p) in seen, f'marker {tags} at {p} is not where a player can go')
    print(f'{len(b)} blocks, {len(seen)} cells reached, {len(inside)} of them roofed, mod share {share:.0%} of {n}')
    for m in T.FAILS: print('FAIL', m)
    print('OK' if not T.FAILS else f'{len(T.FAILS)} failure(s)')
    sys.exit(bool(T.FAILS))


if __name__ == '__main__':
    main()
