"""The defences of a capital: the great shield projector, the anti-aircraft guns and the radar. Drawn for Caladan, on the plots its plan already holds.

Each builder answers {(x, y, z): state} around its own middle, y 0 being the block people walk on, so that gen_caladan_capital.py can lay it
where it likes. HOUSE gives the stones: another House changes the table, not the shapes.

What works and what does not:
  guns      real Create Big Cannons autocannons on their mounts. They do not aim by themselves: power the mount (the lever) to put the gun
            together, sit at the handles, load flak rounds. Elevation -45 to 90 degrees (the mod's own handle_autocannon.json).
  projector the machine is our dune:house_shield in the hall at the foot; coil, arms and dish are a building and do nothing.
  radar     a building and no more. The dish stands on one mechanical bearing and touches nothing else, so a radar mod can take its place.

Usage: python -X utf8 tools/gen_capital_defenses.py                 checks only
       python -X utf8 tools/gen_capital_defenses.py --views DIR      also draws them (DUNE_CLIENT_DIR, see render_build.py)
NOT wired into the town yet."""
import json, math, os, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
M, CBC = 'minecraft:', 'createbigcannons:'
HOUSE = {'atreides': dict(wall='stone_bricks', worn=('cracked_stone_bricks', 'andesite', 'tuff_bricks'), dark='polished_deepslate', roof='deepslate_tile', stair='stone_brick',
                          metal='waxed_exposed_cut_copper', mesh='waxed_weathered_copper_grate', glow='light_blue_stained_glass')}
AWAY = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
BACK = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}


class Kit:
    def __init__(s, house): s.b = {}; s.h = HOUSE[house]
    def put(s, x, y, z, st): s.b[x, y, z] = st if ':' in st else M + st
    def wall(s, x, y, z):
        import zlib
        q = zlib.crc32(repr((x, y, z, 'defence')).encode()) % 1000 / 1000; w = s.h['worn']
        s.put(x, y, z, w[0] if q < .09 else w[1] if q < .16 else w[2] if q < .26 else s.h['wall'])
    def stair(s, x, y, z, kind, face, half='bottom', shape='straight'): s.put(x, y, z, f'{kind}_stairs[facing={face},half={half},shape={shape},waterlogged=false]')


def octagon(n, cut):
    return [(x, z) for x in range(-n, n + 1) for z in range(-n, n + 1) if abs(x) + abs(z) <= 2 * n - cut]


def rim(cells):
    c = set(cells); return [(x, z) for x, z in cells if any((x + i, z + k) not in c for i, k in AWAY.values())]


def projector(house='atreides'):
    """Nine wide, on the ten by ten plot. A thick eight sided hall with the machine in it, a coil of five rings around a blue core, four arms and a dish."""
    s = Kit(house); h = s.h; hall = octagon(4, 2); edge = set(rim(hall))
    for x, z in hall:
        s.put(x, -1, z, h['dark'] if (x, z) in edge else 'deepslate_tiles')
        if (x, z) in edge:
            for y in range(6): s.put(x, y, z, h['dark']) if y == 0 else s.wall(x, y, z)
        s.put(x, 6, z, h['dark'] if (x, z) in edge else 'deepslate_tiles')
    for f, (i, k) in AWAY.items():                                                                       # a door to the south, a slit of blue on the other sides, a hole for the shaft to the north
        for v in (-1, 0, 1):
            x, z = 4 * i + v * abs(k), 4 * k + v * abs(i)
            if f == 'south':
                for y in range(3): s.b.pop((x, y, z), None) if v == 0 else None
                if v == 0: s.put(x, 3, z, 'chiseled_stone_bricks')
            elif v == 0:
                for y in (2, 3, 4): s.put(x, y, z, h['glow'])
    s.b.pop((0, 1, -4), None); s.put(0, 1, -4, 'create:shaft[axis=z,waterlogged=false]')
    for z in (-3, -2, -1): s.put(0, 1, z, 'create:shaft[axis=z,waterlogged=false]')
    s.put(0, 0, 0, h['metal']); s.put(0, 1, 0, 'dune:house_shield')
    for y in range(2, 6): s.put(0, y, 0, h['glow'] if y < 5 else 'sea_lantern')
    for x, z in ((-2, -2), (2, -2), (-2, 2), (2, 2)):                                                    # four pillars that carry the coil
        for y in range(6): s.put(x, y, z, h['metal'] if y in (0, 5) else h['dark'])
    for x, z in rim(octagon(4, 2)):                                                                      # the cornice
        f = 'south' if z == -4 else 'north' if z == 4 else 'east' if x == -4 else 'west' if x == 4 else None
        if f: s.stair(x, 7, z, h['roof'], f)
        else: s.put(x, 7, z, h['roof'] + '_slab[type=bottom,waterlogged=false]')
    ring = rim(octagon(2, 1))
    for y in range(7, 17):                                                                               # the coil
        s.put(0, y, 0, 'sea_lantern')
        for x, z in octagon(1, 1):
            if (x, z) != (0, 0): s.put(x, y, z, h['glow'])
        if y % 2:
            for x, z in ring: s.put(x, y, z, h['metal'])
    for i in (-1, 1):                                                                                    # the arms: up along the hall, then leaning in over the coil
        for k in (-1, 1):
            for y in range(7, 13): s.put(3 * i, y, 3 * k, h['dark'] if y % 3 else h['metal'])
            s.put(3 * i, 13, 3 * k, h['metal'])
            for y in range(14, 18): s.put(3 * i, y, 3 * k, h['dark'])
    for r, y, kind in ((3, 17, h['dark']), (4, 18, h['metal'])):                                         # the dish
        for x, z in octagon(r, 2): s.put(x, y, z, kind)
    lip = rim(octagon(4, 2))
    for x, z in octagon(3, 2): s.b.pop((x, 18, z), None); s.put(x, 18, z, h['glow'] if max(abs(x), abs(z)) < 2 else 'polished_diorite')
    for x, z in lip: s.put(x, 19, z, h['metal'].replace('_cut_copper', '_cut_copper_slab') + '[type=bottom,waterlogged=false]')
    for y, st in ((18, 'sea_lantern'), (19, h['metal']), (20, h['glow']), (21, 'sea_lantern'), (22, 'lightning_rod[facing=up,powered=false,waterlogged=false]')): s.put(0, y, 0, st)
    return s.b


def gun(face, auto=False):
    """One autocannon as it stands before it is put together, around the block that turns: breech, spring, five barrels.
    With handles a player holds it; without, the two shafts of the mount turn it (Create Big Cannons' own ponder says so)."""
    i, k = AWAY[face]; p = CBC + 'steel_autocannon_'
    return {(-i, 0, -k): f'{p}breech[facing={face},handle={str(not auto).lower()}]', (0, 0, 0): f'{p}recoil_spring[facing={face}]',
            **{(i * n, 0, k * n): f'{p}barrel[assembled=false,end={"flanged" if n == 5 else "nothing"},facing={face}]' for n in range(1, 6)}}


def battery(house='atreides', face='north', hole=(-2, 0), auto=False):
    """Two guns side by side on one plinth; `hole` is where the ladder comes up and stays free. Answers the blocks and the two places the guns turn on.
    A mount is put together by a signal on the face BEHIND it and fired by one on its front (CannonMountBlock.hasNeighborSignal): a lever behind each.
    auto: the same guns driven by Create: Radars, for pictures and for later. That mod is not in the pack."""
    s = Kit(house); h = s.h; i, k = AWAY[face]; side = (abs(k), abs(i)); pins = [(side[0] * v, 3, side[1] * v) for v in (-1, 1)]
    for a in (-1, 0, 1):
        for d in (-1, 0, 1):
            p = side[0] * a + i * d, side[1] * a + k * d
            if p != hole: s.put(p[0], 0, p[1], h['metal'] if a == 0 or d == 0 else h['dark'])
    for x, y, z in pins: s.put(x, 1, z, f'{CBC}cannon_mount[assembly_powered=false,facing={face},fire_powered=false,vertical_direction=down]')
    for v in (-1, 1): s.put(side[0] * v - i, 1, side[1] * v - k, f'lever[face=floor,facing={face},powered=false]')
    if not auto: s.put(0, 1, 0, h['metal'])
    else:
        out = -1 if hole and sum(hole) > 0 else 1                                                        # the outer pitch controller goes away from the ladder
        name = {(1, 0): 'east', (-1, 0): 'west', (0, 1): 'south', (0, -1): 'north'}; to = name[-side[0] * out, -side[1] * out]
        for v in (-1, 1):
            x, z = side[0] * v, side[1] * v
            s.put(x, 0, z, 'create_radar:auto_yaw_controller[facing=down,swivel_mode=false]'); s.put(x + i, 0, z + k, f'create_radar:data_link[facing={face},link_style=controller]')
            s.put(x + i, 1, z + k, 'create_radar:fire_controller[powered=false]')
        for v in (0, 2 * out):
            x, z = side[0] * v, side[1] * v; s.put(x, 0, z, h['metal'])
            s.put(x, 1, z, f'create_radar:auto_pitch_controller[facing={to},swivel_mode=false]'); s.put(x, 2, z, 'create_radar:data_link[facing=up,link_style=radar]')
    for a in (-3, 3):                                                                                    # the rounds, and a lamp to search the sky with
        x, z = side[0] * a - i * 2, side[1] * a - k * 2
        s.put(x, 0, z, 'barrel[facing=up,open=false]'); s.put(x + i, 0, z + k, 'barrel[facing=up,open=false]'); s.put(x, 1, z, CBC + 'autocannon_ammo_container')
    return s.b, pins, face


def bastion(house='atreides', auto=False):
    """The same battery on the ground: a round stone breastwork eleven wide, one step up, open to the north."""
    s = Kit(house); h = s.h; disc = octagon(5, 3); edge = set(rim(disc))
    for x, z in disc:
        s.put(x, -1, z, h['dark'] if (x, z) in edge else 'stone_bricks')
        if (x, z) in edge and not (abs(x) < 2 and z < 0):
            s.wall(x, 0, z); s.wall(x, 1, z)
            if (x + z) % 2: s.put(x, 2, z, h['roof'] + '_slab[type=bottom,waterlogged=false]')
    for x in (-2, 2): s.put(x, 2, -5, 'lantern[hanging=false,waterlogged=false]')
    b, pins, face = battery(house, 'south', None, auto); s.b.update(b)
    return s.b, pins, face


def radar(house='atreides'):
    """A curved net nine wide and five high on a mast, its horn in front. All above the bearing is one piece that touches nothing else."""
    s = Kit(house); h = s.h
    for x in (-1, 0, 1):
        for z in (-1, 0, 1): s.put(x, 0, z, h['metal'] if 0 in (x, z) else h['dark'])
    s.put(0, 1, 0, h['dark']); s.put(0, 2, 0, 'create:mechanical_bearing[facing=up]'); free = {}
    def d(x, y, z, st): s.put(x, y, z, st); free[x, y, z] = 1
    for y in (3, 4): d(0, y, 0, h['dark'])
    bend = lambda x: -(abs(x) >= 3) - (abs(x) >= 4)
    for x in range(-4, 5):
        for y in range(4, 10):
            if (y in (4, 9)) and abs(x) == 4: continue
            z = 1 + bend(x); frame = y in (4, 9) or abs(x) == 4
            if (x, y) == (0, 4): z = 1
            d(x, y, z, h['metal'] if frame or x == 0 else h['mesh'])
    for x in (-4, 4):
        for y in range(5, 9): d(x, y, 0, h['metal'])                                                     # so that the whole net is one piece
    for x in (-3, 3):
        for y in range(5, 9): d(x, y, 1, h['metal'])
    for y in (5, 6, 7): d(0, y, 2, h['dark'])                                                            # the spine and its counterweight
    d(0, 6, 3, h['dark']); d(0, 5, 3, h['dark'])
    d(0, 5, 0, h['dark'])
    for z in (-1, -2, -3): d(0, 4, z, 'lightning_rod[facing=north,powered=false,waterlogged=false]')     # the horn
    d(0, 4, -4, h['dark']); d(0, 5, -4, 'sea_lantern'); d(0, 6, -4, h['metal'].replace('_cut_copper', '_cut_copper_slab') + '[type=bottom,waterlogged=false]')
    d(0, 10, 1, 'lightning_rod[facing=up,powered=false,waterlogged=false]')
    return s.b, free


def radar_real(house='atreides'):
    """The same tower top with the working blocks of Create: Radars: bearing, receiver, plates around and dishes inside, and the desk below. Not in the pack."""
    s = Kit(house); h = s.h; R = 'create_radar:'; free = {}
    for x in (-1, 0, 1):
        for z in (-1, 0, 1): s.put(x, 0, z, h['metal'] if 0 in (x, z) else h['dark'])
    s.put(0, 1, 0, h['dark']); s.put(0, 2, 0, R + 'radar_bearing[facing=up]')
    def d(x, y, z, st): s.put(x, y, z, st); free[x, y, z] = 1
    d(0, 3, 0, R + 'radar_receiver_block[facing=north]')
    for x in range(-4, 5):
        for y in range(4, 10):
            if y in (4, 9) and abs(x) == 4: continue
            d(x, y, 0, R + ('radar_plate_block' if y in (4, 9) or abs(x) == 4 else 'radar_dish_block') + '[facing=north]')
    for x, n in ((1, 'left'), (0, 'right')):                                                             # the desk: a screen two by two, the network's own block, its links
        for y, m in ((0, 'lower'), (1, 'upper')): s.put(x, y, -3, f'{R}monitor[facing=north,shape={m}_{n}]')
    s.put(-1, 0, -3, R + 'network_filterer[facing=up]'); s.put(2, 1, -3, R + 'data_link[facing=east,link_style=radar]'); s.put(1, 2, 0, R + 'data_link[facing=east,link_style=radar]')
    return s.b, free


# ---------------------------------------------------------------- where they stand in Caladan: nothing of the plan moves
SHIELD_AT = (149, 2, 60)
GUNS = [(3, 52), (210, 52), (36, 2), (3, 150)]                                                           # four of the five open towers; the one of the east wall stands between the two pads
BASTION_AT = (177, 2, 187)                                                                               # the west side of the parade ground, inside it
RADAR_ON = (140, 2)
DOME = (112, 112, 160)                                                                                   # middle and radius of the one dome that would take in the town


def place(town, auto=False):
    """The defences as blocks of the town, the guns apart. town: gen_caladan_capital's Town. Answers blocks, blocks to take away, guns."""
    fires = {(x, z): p for p, st in town.b.items() if 'campfire' in st for x, z in GUNS + [RADAR_ON] if x <= p[0] < x + 9 and z <= p[2] < z + 9 and p[1] > 10}
    new, gone, guns = {}, set(), []
    def lay(b, at): new.update({(x + at[0], y + at[1], z + at[2]): st for (x, y, z), st in b.items()})
    lay(projector(), SHIELD_AT)
    gone |= {p for p in town.b if 145 <= p[0] < 155 and 56 <= p[2] < 66 and p[1] >= 2}
    for spot in GUNS + [RADAR_ON]:
        x, y, z = fires[spot]; at = (x, y - 1, z); gone |= {(x, y, z), (x, y - 1, z)}
        lad = next((p for p, st in town.b.items() if 'ladder' in st and p[1] == y - 2 and spot[0] <= p[0] < spot[0] + 9 and spot[1] <= p[2] < spot[1] + 9)); hole = lad[0] - x, lad[2] - z
        if spot == RADAR_ON: lay((radar_real if auto else radar)()[0], at); continue
        b, pins, f = battery(face='north' if hole[0] else 'west', hole=hole, auto=auto); lay(b, at); guns += [((p[0] + at[0], p[1] + at[1], p[2] + at[2]), f) for p in pins]
    b, pins, f = bastion(auto=auto); lay(b, BASTION_AT); guns += [(tuple(p[i] + BASTION_AT[i] for i in range(3)), f) for p in pins]
    return new, gone, guns


def check():
    bad = []; p = projector()
    if max(abs(c) for q in p for c in (q[0], q[2])) > 4: bad.append('the projector leaves its plot')
    if sum(st == 'dune:house_shield' for st in p.values()) != 1: bad.append('one machine, no more, no less')
    if any((0, y, 4) in p for y in range(3)): bad.append('the door is shut')
    for b, free in (radar(), radar_real()):
        near = [q for q in free for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)) if (r := tuple(q[i] + d[i] for i in range(3))) in b and r not in free and r != (0, 2, 0)]
        if near: bad.append(f'the dish touches its tower {near[:3]}')
        seen, todo = {(0, 3, 0)}, [(0, 3, 0)]
        while todo:
            q = todo.pop()
            for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
                r = tuple(q[i] + d[i] for i in range(3))
                if r in free and r not in seen: seen.add(r); todo.append(r)
        if len(seen) != len(free): bad.append(f'the dish is in pieces {sorted(set(free) - seen)[:4]}')
    for hole in ((-2, 0), (2, 0), (0, 2), (0, -2)):
        q, pins, _ = battery(face='north' if hole[0] else 'west', hole=hole)
        if (hole[0], 0, hole[1]) in q or (hole[0], 1, hole[1]) in q: bad.append(f'the ladder is shut {hole}')
        for auto in (False, True):
            q, pins, f = battery(face='north' if hole[0] else 'west', hole=hole, auto=auto); i, k = AWAY[f]
            if (hole[0], 0, hole[1]) in q or (hole[0], 1, hole[1]) in q: bad.append(f'the ladder is shut {hole} {auto}')
            for x, y, z in pins:
                if 'cannon_mount' not in q.get((x, y - 2, z), ''): bad.append('a gun without a mount')
                if 'lever' not in q.get((x - i, y - 2, z - k), ''): bad.append('no lever on the face that puts the gun together')
                if (x, y - 1, z) in q: bad.append('the gun cannot turn')
                if auto and ('auto_yaw' not in q.get((x, y - 3, z), '') or sum('auto_pitch' in q.get((x + a, y - 2, z + c), '') for a, c in AWAY.values()) < 1): bad.append('a gun without its controllers')
    return bad


# ---------------------------------------------------------------- pictures
def picture(out, blocks, guns, spec, size, pitch, auto=False):
    """Like render_cpu.draw, with the guns tilted as the game shows them once they are put together (pitch 0: as they are laid)."""
    import numpy as np, render_cpu as R
    own = os.path.join(tempfile.gettempdir(), 'dune_house_shield.json'); json.dump({'variants': {'': {'model': 'dune:block/house_shield'}}}, open(own, 'w'))
    R.R.SRC['assets/dune/blockstates/house_shield.json'] = own                                           # KubeJS makes this file when the game starts
    extra = os.environ.get('DUNE_EXTRA_JAR')                                                             # Create: Radars, read as pictures only
    if extra and not any('create_radar' in n for n in R.R.SRC):
        import zipfile; z = zipfile.ZipFile(extra); R.R.SRC.update({n: z for n in z.namelist() if n.startswith('assets/') and any(k in n for k in ('/blockstates/', '/models/', '/textures/'))})
    yoke = os.path.join(tempfile.gettempdir(), 'dune_yoke.json')                                         # the fork of the mount, which the game draws by itself one block up
    json.dump({'variants': {f'facing={f}': {'model': CBC + 'block/cannon_mount/rotating_mount', 'y': 90 * (f in ('east', 'west'))} for f in AWAY}}, open(yoke, 'w'))
    R.R.SRC['assets/createbigcannons/blockstates/yoke.json'] = yoke
    blocks = {**blocks, **{(x, y - 1, z): f'{CBC}yoke[facing={f}]' for (x, y, z), f in guns}}
    meshes = []; sz, pal, P, S, mn = R.view(blocks, spec); meshes.append(R.R.mesh(sz, pal, P, S))
    hi = np.array(sz, float); hi[1] += 5 * bool(guns)
    for (x, y, z), f in guns:
        s2, p2, P2, S2, m2 = R.view(gun(f, auto), spec); t = R.R.mesh(s2, p2, P2, S2).copy(); t[:, :3] += m2 - .5                                                   # around the middle of the block that turns
        i, k = AWAY[f]; a = math.radians(pitch); u = np.array([i, 0, k], float); up = np.array([0., 1, 0]); side = np.cross(u, up)
        for c in (slice(0, 3), slice(3, 6)):
            v = t[:, c]; fw, h, l = v @ u, v @ up, v @ side; t[:, c] = np.outer(fw * math.cos(a) - h * math.sin(a), u) + np.outer(fw * math.sin(a) + h * math.cos(a), up) + np.outer(l, side)
        t[:, :3] += np.array([x, y, z]) - mn + .5; meshes.append(t)
    tri = np.concatenate(meshes); w, h = size
    pts = np.array([[x, y, z] for x in (0, hi[0]) for y in (0, hi[1]) for z in (0, hi[2])], float)
    if spec[0] == 'orbit': Mx, eye = R.R.ortho(pts, spec[1], spec[2], w, h, spec[3] if len(spec) > 3 else 1), False
    else: Mx, eye = R.R.persp(np.array(spec[1:4], float) - mn, spec[4], spec[5], spec[6], w, h), True
    lights = [p + .5 for p, q in zip(P, S) if pal[q][1].get('lit') == 'true']
    img = R.shade(*R.raster(tri, Mx, w * 2, h * 2, eye), lights, False, eye)
    R.Image.fromarray(img).resize(size, R.Image.LANCZOS).save(out); print('drawn', out, flush=True)


if __name__ == '__main__':
    bad = check()
    for b in bad: print('FAULT', b)
    p, g, r = projector(), battery()[0], radar()[0]; print('projector', len(p), 'battery', len(g), 'bastion', len(bastion()[0]), 'radar', len(r), 'blocks')
    if '--views' in sys.argv:
        d = sys.argv[sys.argv.index('--views') + 1]; os.makedirs(d, exist_ok=True)
        only = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else None
        def shot(n, *a, **k):
            if not only or n in only: picture(f'{d}/{n}.png', *a, **k)
        shot('projector', p, [], ('orbit', 25, 22), (1000, 1200), 0)
        shot('radar', r, [], ('orbit', 205, 15), (1000, 1000), 0)
        b, q, f = bastion(); shot('bastion', b, [(x, f) for x in q], ('orbit', 205, 28), (1100, 900), 50)
        if os.environ.get('DUNE_EXTRA_JAR'):
            shot('radar_real', radar_real()[0], [], ('orbit', 205, 15), (1000, 1000), 0)
            b, q, f = battery(face='north', auto=True); shot('guns_auto', b, [(x, f) for x in q], ('orbit', 205, 20), (1100, 1000), 40, True)
        b, q, f = battery(face='north'); shot('guns_hand', b, [(x, f) for x in q], ('orbit', 25, 20), (1100, 1000), 40)
        import gen_caladan_capital as C
        town = C.build()
        def whole(auto):
            new, gone, guns = place(town, auto); w = {p: st for p, st in {**town.b, **town.keep}.items() if p not in gone}; w.update(new)
            return {p: st for p, st in w.items() if p[1] > 0 and not st.split('[')[0].endswith((':air', 'structure_void'))}, guns
        w, guns = whole(False)
        def near(x0, z0, x1, z1, y0=0): return {p: st for p, st in w.items() if x0 <= p[0] < x1 and z0 <= p[2] < z1 and p[1] >= y0}, [g for g in guns if x0 <= g[0][0] < x1 and z0 <= g[0][2] < z1]
        cut = {p: st for p, st in near(144, 55, 156, 67)[0].items() if p[2] <= 60}
        shot('projector_cut', cut, [], ('orbit', 0, 8), (900, 1200), 0)
        for n, box, spec, size in (('tower_guns', (206, 48, 224, 66), ('orbit', 325, 22), (1000, 1100)), ('tower_guns_near', (206, 48, 224, 66, 14), ('orbit', 325, 35), (1400, 1100)),
                                   ('tower_radar', (135, 0, 155, 12), ('orbit', 205, 15), (1000, 1200)),
                                   ('by_the_pads', (136, 0, 224, 110), ('orbit', 30, 32), (2000, 1400)), ('parade', (165, 160, 224, 212), ('orbit', 330, 30), (1700, 1100)),
                                   ('town', (0, 0, 224, 224), ('orbit', 330, 32), (2600, 1600))):
            b, q = near(*box); shot(n, b, q, spec, size, 50)
        if os.environ.get('DUNE_EXTRA_JAR'):
            w, guns = whole(True); b, q = near(135, 0, 155, 12); shot('tower_radar_real', b, q, ('orbit', 205, 15), (1000, 1200), 50)
            b, q = near(206, 48, 224, 66, 14); shot('tower_guns_auto', b, q, ('orbit', 325, 35), (1400, 1100), 50, True)
    sys.exit(bool(bad))
