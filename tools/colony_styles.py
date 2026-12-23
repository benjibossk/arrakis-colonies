"""Builds the original MineColonies styles of the Houses (one pack per House) as Structurize blueprints.
usage : python -X utf8 tools/colony_styles.py <output folder> [house]
Each hut is drawn once by level; footprint, anchor and facing never move between levels.
y0 = fill under the floor, y1 = floor (level with the ground), y2 = first block above the ground, anchor included.
Every file goes through check() before it is written."""
import gzip, json, os, re, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw

SUB, SOLID, AIR = 'structurize:blocksubstitution', 'structurize:blocksolidsubstitution', 'minecraft:air'
DIR = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
OPP = {'north': 'south', 'south': 'north', 'west': 'east', 'east': 'west'}


class Plan:
    def __init__(s, hut, path, block, sx, sz, anchor):
        s.hut, s.path, s.block, s.sx, s.sz, s.anchor = hut, path, block, sx, sz, anchor
        s.b, s.te, s.tags, s.beds, s.racks = {}, {}, {}, 0, 0
        s.fill(0, 0, 0, sx - 1, 0, sz - 1, SOLID)

    def set(s, x, y, z, st):
        assert 0 <= x < s.sx and 0 <= z < s.sz and y >= 0, (s.path, x, y, z, st)
        s.b[(x, y, z)] = st; s.te.pop((x, y, z), None)

    def fill(s, x1, y1, z1, x2, y2, z2, st):
        for x in range(x1, x2 + 1):
            for y in range(y1, y2 + 1):
                for z in range(z1, z2 + 1): s.set(x, y, z, st)

    def ring(s, x1, z1, x2, z2, y1, y2, st):
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                if x in (x1, x2) or z in (z1, z2): s.fill(x, y1, z, x, y2, z, st)

    def stairs(s, x1, z1, x2, z2, y, st, top=False, inward=True):
        """Ring of stairs whose high side looks to the middle: sloped foot, cornice (top=True) or roof course."""
        h = 'top' if top else 'bottom'
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                n, so, w, e = z == z1, z == z2, x == x1, x == x2
                if not (n or so or w or e): continue
                f, sh = ('south' if n else 'north' if so else 'east' if w else 'west'), 'straight'
                if n and w or so and e: sh = 'outer_left'
                if n and e or so and w: sh = 'outer_right'
                s.set(x, y, z, f'{st}[facing={f},half={h},shape={sh},waterlogged=false]')

    def door(s, x, y, z, facing, wood, hinge='left'):
        for i, h in enumerate(('lower', 'upper')):
            s.set(x, y + i, z, f'{wood}_door[facing={facing},half={h},hinge={hinge},open=false,powered=false]')

    def bed(s, x, y, z, facing, colour='white'):
        dx, dz = DIR[facing]
        s.set(x, y, z, f'minecraft:{colour}_bed[facing={facing},occupied=false,part=foot]')
        s.set(x + dx, y, z + dz, f'minecraft:{colour}_bed[facing={facing},occupied=false,part=head]')
        for a, b in ((x, z), (x + dx, z + dz)): s.te[(a, y, b)] = {'id': [8, 'minecraft:bed']}
        s.beds += 1

    def rack(s, x, y, z, facing):
        s.set(x, y, z, f'minecolonies:blockminecoloniesrack[facing={facing},variant=blockrackempty]')
        s.te[(x, y, z)] = {'id': [8, 'minecolonies:rack'], 'inventory': empty(27), 'version': [3, 0], 'inWarehouse': [1, 0]}
        s.racks += 1

    def banner(s, x, y, z, facing, house):
        s.set(x, y, z, f'minecraft:white_wall_banner[facing={facing}]')
        s.te[(x, y, z)] = {'id': [8, 'minecraft:banner'], 'patterns': [9, (10, [{'color': [8, 'white'], 'pattern': [8, f'dune:maison_{house}_toile']}])]}

    def ladder(s, x, y1, z, y2, facing):
        for y in range(y1, y2 + 1): s.set(x, y, z, f'minecraft:ladder[facing={facing},waterlogged=false]')

    def tag(s, x, y, z, name): s.tags.setdefault((x, y, z), []).append(name)

    def finish(s):
        ax, ay, az = s.anchor
        s.set(ax, ay, az, f'minecolonies:{s.block}[facing=north]'); s.tag(ax, ay - 1, az, 'groundlevel')
        s.sy = max(k[1] for k in s.b) + 1


def empty(n): return [9, (10, [{'empty': [1, 1]} for _ in range(n)])]
def xyz(x, y, z): return [10, {'x': [3, x], 'y': [3, y], 'z': [3, z]}]


def parse(st):
    n, _, p = st.partition('[')
    e = {'Name': [8, n]}
    if p: e['Properties'] = [10, {k: [8, v] for k, v in (q.split('=') for q in p[:-1].split(','))}]
    return e


def write(p, level, pack, out):
    ax, ay, az = p.anchor; name = p.path.split('/')[-1] + str(level); path = f'{p.path}{level}.blueprint'
    pal, idx, ids = [], {}, []
    for y in range(p.sy):
        for z in range(p.sz):
            for x in range(p.sx):
                st = p.b.get((x, y, z), SUB)
                if st not in idx: idx[st] = len(pal); pal.append(parse(st))
                ids.append(idx[st])
    if len(ids) % 2: ids.append(0)
    prov = {'corner1': xyz(-ax, -ay, -az), 'corner2': xyz(p.sx - 1 - ax, p.sy - 1 - ay, p.sz - 1 - az), 'pack': [8, pack], 'path': [8, path], 'schematicName': [8, name],
            'posTagMap': [9, (10, [{'tagPos': xyz(x - ax, y - ay, z - az), 'tagNameList': [9, (10, [{'tagName': [8, t]} for t in ts])]} for (x, y, z), ts in p.tags.items()])]}
    te = dict(p.te)
    te[p.anchor] = {'id': [8, 'minecolonies:colonybuilding'], 'type': [8, f'minecolonies:{p.hut}'], 'pack': [8, pack], 'path': [8, path], 'mirror': [1, 0], 'rotation': [1, 0], 'colony': [3, 0],
                    'inventory': empty(27), 'version': [3, 0], 'inWarehouse': [1, 0], 'blueprintDataProvider': [10, prov]}
    tes = [{**t, 'x': [2, x], 'y': [2, y], 'z': [2, z]} for (x, y, z), t in te.items()]
    mods = sorted({e['Name'][1].split(':')[0] for e in pal} - {'minecraft', 'structurize'})
    root = {'version': [1, 1], 'mcversion': [3, 3955], 'name': [8, name], 'size_x': [2, p.sx], 'size_y': [2, p.sy], 'size_z': [2, p.sz],
            'required_mods': [9, (8, mods)], 'palette': [9, (10, pal)], 'blocks': [11, struct.pack(f'>{len(ids)}H', *ids)], 'tile_entities': [9, (10, tes)], 'entities': [9, (10, [])],
            'optional_data': [10, {'structurize': [10, {'primary_offset': xyz(ax, ay, az)}]}]}
    f = f'{out}/{path}'; os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'wb').write(gzip.compress(nbtrw.dump(root), 9, mtime=0))


# ---------------------------------------------------------------- checks
THIN = re.compile(r'air$|substitution$|ladder|_door|banner|torch|carpet|lamp|button|lantern')
def check(p, level):
    bad = []
    g = lambda c: p.b.get(c, SUB)
    walk = lambda c: bool(THIN.search(g(c).split('[')[0]))
    floor = lambda c: not walk(c) and not re.search(r'_wall|_fence|_pane|bars', g(c).split('[')[0])
    low = lambda c: '_slab' in g(c) and 'type=bottom' in g(c)
    def stand(c): x, y, z = c; return (walk(c) and (floor((x, y - 1, z)) or 'ladder' in g(c)) or low(c)) and walk((x, y + 1, z))
    x0 = [(x, 2, z) for x in range(-1, p.sx + 1) for z in (-1, p.sz)] + [(x, 2, z) for z in range(p.sz) for x in (-1, p.sx)]
    seen, todo = set(x0), list(x0)
    while todo:
        x, y, z = todo.pop()
        nxt = [(x + a, y + d, z + b) for a, b in DIR.values() for d in (0, 1, -1)]
        if 'ladder' in g((x, y, z)): nxt += [(x, y + 1, z), (x, y - 1, z)]
        nxt.append((x, y - 1, z))
        for c in nxt:
            if c in seen or not (0 <= c[0] < p.sx and 0 <= c[2] < p.sz and 1 < c[1]): continue
            if c[1] > y and not ('ladder' in g((x, y, z)) and (c[0], c[2]) == (x, z)) and not walk((x, y + 2, z)): continue
            if c[1] < y and (c[0], c[2]) != (x, z) and not walk((c[0], y + 1, c[2])): continue
            if stand(c): seen.add(c); todo.append(c)
    near = lambda c: any((c[0] + a, c[1] + d, c[2] + b) in seen for a, b in DIR.values() for d in (0, 1, -1))
    for c, st in p.b.items():
        x, y, z = c; n = st.split('[')[0]
        if any(k in n for k in ('rack', 'blockhut', '_bed')) and not near(c): bad.append(f'unreachable {n} {c}')
        if 'half=lower' in st and 'half=upper' not in g((x, y + 1, z)): bad.append(f'cut door {c}')
        if '_door' in n and 'half=lower' in st and c not in seen: bad.append(f'door not reachable {c}')
        if 'part=foot' in st:
            d = DIR[re.search(r'facing=(\w+)', st)[1]]
            if 'part=head' not in g((x + d[0], y, z + d[1])): bad.append(f'cut bed {c}')
        if 'ladder' in n or 'wall_banner' in n or 'wall_torch' in n:
            d = DIR[OPP[re.search(r'facing=(\w+)', st)[1]]]
            if walk((x + d[0], y, z + d[1])): bad.append(f'{n} without wall {c}')
        if 'lantern' in n and walk((x, y + (1 if 'hanging=true' in st else -1), z)): bad.append(f'floating lantern {c}')
        if re.search(r':(sand|gravel|red_sand|.*concrete_powder)$', n): bad.append(f'falling block {c}')
    if p.beds < {'home': level, 'guardtower': 1}.get(p.hut, 0): bad.append(f'beds {p.beds}')
    if p.hut == 'builder' and p.racks < level: bad.append(f'racks {p.racks}')
    return bad


# ---------------------------------------------------------------- House Atreides: sober fortified manor, sloped feet, slate roofs, green band
class Atreides:
    id, name = 'atreides', 'House Atreides'
    desc = 'Fortified manors of House Atreides: pale stone, sloped feet, slate roofs, green bands and hawk banners.'
    STONE, FOOT, WALL, TRIM = 'minecraft:stone_bricks', 'minecraft:stone_brick_stairs', 'dunemm:arrakis_sandstone', 'minecraft:cut_sandstone'
    CORN, SLAB, ROOF = 'minecraft:smooth_sandstone_stairs', 'minecraft:smooth_sandstone_slab', 'minecraft:deepslate_tile_stairs'
    ROOFB, ROOFS, BAND, WOOD, GLASS = 'minecraft:deepslate_tiles', 'minecraft:deepslate_tile_slab', 'minecraft:green_terracotta', 'dunemm:mesquite', 'minecraft:glass_pane'
    FLOOR = 'minecraft:smooth_sandstone'

    def body(s, p, x1, z1, x2, z2, y, top, foot=True, band=False):
        """Walls from y to top, corner piers, one stone course, cornice drawn by the caller."""
        p.fill(x1, y - 1, z1, x2, y - 1, z2, s.FLOOR); p.fill(x1, y, z1, x2, top, z2, AIR)
        p.ring(x1, z1, x2, z2, y, top, s.WALL)
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, y, z, x, top, z, s.TRIM)
        if foot:
            p.ring(x1, z1, x2, z2, y, y, s.STONE); p.stairs(x1 - 1, z1 - 1, x2 + 1, z2 + 1, y, s.FOOT); p.ring(x1 - 1, z1 - 1, x2 + 1, z2 + 1, y - 1, y - 1, s.STONE)
        if band: p.ring(x1, z1, x2, z2, top - 1, top - 1, s.BAND)

    def cornice(s, p, x1, z1, x2, z2, top, crenel=True):
        """Overhanging cornice at the wall top, terrace, then merlons."""
        p.fill(x1, top + 1, z1, x2, top + 1, z2, s.STONE)
        p.stairs(x1 - 1, z1 - 1, x2 + 1, z2 + 1, top + 1, s.CORN, top=True)
        if not crenel: p.ring(x1, z1, x2, z2, top + 1, top + 1, s.FLOOR)
        if crenel:
            p.ring(x1 - 1, z1 - 1, x2 + 1, z2 + 1, top + 2, top + 2, s.SLAB + '[type=bottom,waterlogged=false]')
            X = [x1 - 1, x2 + 1]; Z = [z1 - 1, z2 + 1]
            for x in range(x1 - 1, x2 + 2):
                for z in Z:
                    if min(x - X[0], X[1] - x) % 3 == 0: p.set(x, top + 2, z, s.TRIM)
            for z in range(z1 - 1, z2 + 2):
                for x in X:
                    if min(z - Z[0], Z[1] - z) % 3 == 0: p.set(x, top + 2, z, s.TRIM)

    def hip(s, p, x1, z1, x2, z2, y, cap=True):
        """Slate hip roof."""
        while x2 - x1 >= 2 and z2 - z1 >= 2:
            p.stairs(x1, z1, x2, z2, y, s.ROOF); p.fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, s.ROOFB if x2 - x1 < 5 or z2 - z1 < 5 else AIR)
            x1 += 1; z1 += 1; x2 -= 1; z2 -= 1; y += 1
        p.fill(x1, y, z1, x2, y, z2, s.ROOFS + '[type=bottom,waterlogged=false]')
        return x1, z1, x2, z2, y

    def pier(s, p, x, y, z, facing, h, stone=2):
        """Buttress against a wall: stone foot, dressed shaft, sloped cap. facing = towards the wall."""
        for i in range(h): p.set(x, y + i, z, s.STONE if i < stone else s.TRIM)
        p.set(x, y + h, z, s.CORN + f'[facing={facing},half=bottom,shape=straight,waterlogged=false]')

    def clasp(s, p, x1, z1, x2, z2, y, h, stone=2):
        """Clasping buttress on each corner of a wall ring."""
        for x, dx, fx in ((x1 - 1, 1, 'east'), (x2 + 1, -1, 'west')):
            for z, dz, fz in ((z1 - 1, 1, 'south'), (z2 + 1, -1, 'north')):
                s.pier(p, x + dx, y, z, fz, h, stone); s.pier(p, x, y, z + dz, fx, h, stone)
                for i in range(h): p.set(x, y + i, z, s.STONE if i < stone else s.TRIM)
                p.set(x, y + h, z, s.SLAB + '[type=bottom,waterlogged=false]')

    def window(s, p, x, y, z, side, h=2):
        """Tall slit with a stone sill and a dark hood."""
        ns = side in ('north', 'south'); arms = 'east=true,north=false,south=false,west=true' if ns else 'east=false,north=true,south=true,west=false'
        for i in range(h): p.set(x, y + i, z, f'{s.GLASS}[{arms},waterlogged=false]')
        p.set(x, y - 1, z, s.TRIM); p.set(x, y + h, z, s.TRIM)

    def gate(s, p, x, y, z, foot=True):
        """Double door in a north wall, framed by two piers."""
        for i, h in ((0, 'right'), (1, 'left')): p.door(x + i, y, z, 'south', s.WOOD, h)
        for d in (-1, 2): p.fill(x + d, y, z, x + d, y + 2, z, s.TRIM)
        p.fill(x, y + 2, z, x + 1, y + 2, z, s.TRIM)
        if foot:
            for i in (0, 1): p.set(x + i, y, z - 1, AIR); p.set(x + i, y - 1, z - 1, s.STONE)
            for d in (-1, 2): p.fill(x + d, y, z - 1, x + d, y + 2, z - 1, s.TRIM)
            for d, f in ((-1, 'east'), (0, 'west'), (1, 'east'), (2, 'west')): p.set(x + d, y + 3, z - 1, s.CORN + f'[facing=south,half=bottom,shape=straight,waterlogged=false]')

    def lamp(s, p, x, y, z, facing): p.set(x, y, z, f'createdeco:blue_iron_lamp[facing={facing},inverted=true,lit=true,waterlogged=false]')
    def lantern(s, p, x, y, z, hang=True): p.set(x, y, z, f'minecraft:lantern[hanging={str(hang).lower()},waterlogged=false]')
    def slab(s, p, x1, y, z1, x2, z2): p.fill(x1, y, z1, x2, y, z2, s.WOOD + '_planks')

    # -- residence 13x13, N beds
    def residence(s, n):
        p = Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 9)); g = n >= 3
        p.fill(0, 1, 0, 12, 1, 12, s.FLOOR)
        top = 6
        s.body(p, 1, 1, 11, 11, 2, top, band=g); s.cornice(p, 1, 1, 11, 11, top, crenel=n >= 2)
        s.clasp(p, 1, 1, 11, 11, 2, 4)
        for z in ((6,) if n < 2 else (4, 8)): s.pier(p, 0, 2, z, 'east', 4); s.pier(p, 12, 2, z, 'west', 4)
        for x in (6,): s.pier(p, x, 2, 12, 'north', 4)
        s.gate(p, 5, 2, 1)
        for x in (3, 9): s.window(p, x, 4, 1, 'north')
        for z in ((4, 8) if n < 2 else (3, 6, 9)): s.window(p, 1, 4, z, 'west'); s.window(p, 11, 4, z, 'east')
        for x in (3, 9): s.window(p, x, 4, 11, 'south')
        s.lantern(p, 6, top, 4); s.lantern(p, 6, top, 8)
        p.bed(2, 2, 9, 'south'); p.set(3, 2, 10, 'minecraft:barrel[facing=up,open=false]')
        p.set(10, 2, 2, 'minecraft:crafting_table'); p.set(10, 2, 3, 'minecraft:furnace[facing=west,lit=false]')
        if n >= 2: p.bed(4, 2, 9, 'south'); p.fill(5, 2, 5, 7, 2, 8, 'minecraft:green_carpet')
        if n >= 2: s.banner_pair(p, 3, 8, 7, 0)
        if n >= 3:                                                     # upper floor, set back
            t2 = 12; p.fill(1, 8, 1, 11, 8, 11, AIR)
            s.body(p, 2, 5, 10, 11, 8, t2, foot=False, band=n >= 5)
            p.fill(1, 7, 1, 11, 7, 11, s.STONE); p.fill(3, 7, 6, 9, 7, 10, s.WOOD + '_planks')
            for x in (4, 8): s.window(p, x, 9, 5, 'north')
            s.window(p, 2, 9, 8, 'west'); s.window(p, 10, 9, 8, 'east'); p.door(6, 8, 5, 'south', s.WOOD)
            p.ladder(8, 2, 10, 8, 'north'); p.bed(3, 8, 9, 'south'); s.lantern(p, 6, t2, 8)
            if n < 4: s.flat(p, 2, 5, 10, 11, t2)
            for x, f in ((1, 'east'), (11, 'west')): s.pier(p, x, 8, 6, f, 3, 0); s.pier(p, x, 8, 10, f, 3, 0)
            if n >= 4:
                p.bed(5, 8, 9, 'south'); p.fill(2, t2 + 1, 5, 10, t2 + 1, 11, s.FLOOR); s.hip(p, 1, 4, 11, 12, t2 + 1)
                p.fill(3, t2 + 1, 6, 9, t2 + 1, 10, s.WOOD + '_planks')
                for x in (3, 9): p.set(x, 8, 2, 'minecraft:flower_pot')
            if n >= 5:
                p.bed(9, 8, 7, 'north'); s.lamp(p, 3, 10, 4, 'north'); s.lamp(p, 9, 10, 4, 'north')
                p.banner(6, 11, 4, 'north', s.id)
        p.finish(); return p

    def banner_pair(s, p, x1, x2, y, z):
        """Hawk banners under the front cornice."""
        for x in (x1, x2): p.banner(x + (1 if x == x2 else 0), y - 2, z, 'north', s.id)

    def flat(s, p, x1, z1, x2, z2, top):
        p.fill(x1, top + 1, z1, x2, top + 1, z2, s.STONE); p.stairs(x1 - 1, z1 - 1, x2 + 1, z2 + 1, top + 1, s.CORN, top=True)
        p.ring(x1, z1, x2, z2, top + 2, top + 2, s.SLAB + '[type=bottom,waterlogged=false]')

    # -- builder 15x15: yard in front, workshop behind, stair tower from level 3
    def builder(s, n):
        p = Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12)); top = 6
        p.fill(0, 1, 0, 14, 1, 14, s.FLOOR); p.fill(1, 1, 1, 13, 1, 4, s.STONE); p.fill(0, 2, 0, 14, 4, 5, AIR)
        s.body(p, 1, 6, 13, 13, 2, top, band=n >= 3); s.cornice(p, 1, 6, 13, 13, top, crenel=n >= 2)
        for x in (1, 12): s.pier(p, x, 2, 5, 'south', 4)
        s.clasp(p, 1, 6, 13, 13, 2, 4)
        for z in ((9,) if n < 2 else (8, 11)): s.pier(p, 0, 2, z, 'east', 4); s.pier(p, 14, 2, z, 'west', 4)
        for x in (5, 9): s.pier(p, x, 2, 14, 'north', 4)
        s.gate(p, 6, 2, 6)
        for x in (3, 10): s.window(p, x, 4, 6, 'north')
        for x in (3, 7, 11): s.window(p, x, 4, 13, 'south')
        [s.window(p, a, 4, z, d) for a, d in ((1, 'west'), (13, 'east')) for z in ((7 + 4,) if n < 2 else (9 + 1,))]
        for x in (4, 10): s.lantern(p, x, top, 9)
        for i in range(n + 1): p.rack(2 + i, 2, 12, 'north')
        p.set(12, 2, 7, 'minecraft:crafting_table'); p.set(12, 2, 8, 'minecraft:stonecutter[facing=west]')
        # yard: low wall, gate piers, material piles
        h = 2 if n < 2 else 3
        p.ring(0, 0, 14, 5, 2, h, s.WALL); p.fill(1, 2, 5, 13, h, 5, AIR); [s.pier(p, x, 2, 5, "south", 4) for x in (1, 12)]
        for x in (2, 3, 4, 9, 10, 11): p.set(x, 2, 5, s.FOOT + '[facing=south,half=bottom,shape=straight,waterlogged=false]')
        s.clasp(p, 1, 6, 13, 13, 2, 4)
        s.gate(p, 6, 2, 6)
        p.fill(6, 2, 0, 7, h, 0, AIR)
        for x in (0, 5, 8, 14): p.fill(x, 2, 0, x, h + 1, 0, s.TRIM)
        for x in [*range(1, 5), *range(9, 14)]: p.set(x, h + 1, 0, s.SLAB + '[type=bottom,waterlogged=false]')
        for x in (0, 14):
            for z in range(1, 5): p.set(x, h + 1, z, s.SLAB + '[type=bottom,waterlogged=false]')
        for x in (5, 8): s.lantern(p, x, h + 2, 0, hang=False)
        p.fill(1, 2, 1, 2, 2, 2, s.WOOD + '_log[axis=z]'); p.fill(11, 2, 1, 13, 2, 2, s.STONE); p.set(12, 3, 1, s.STONE)
        if n >= 2:
            p.set(1, 3, 1, s.WOOD + '_log[axis=z]'); p.fill(11, 3, 1, 12, 3, 2, s.TRIM)
            for x in (3, 10): p.banner(x + (0 if x == 3 else 1), 5, 5, 'north', s.id)
        if n >= 3:                                                     # drawing room on the right, set back
            t2 = 11; s.body(p, 7, 7, 13, 13, 8, t2, foot=False, band=n >= 4)
            p.fill(1, 7, 6, 13, 7, 13, s.STONE); p.fill(8, 7, 8, 12, 7, 12, s.WOOD + '_planks'); s.window(p, 10, 9, 7, 'north'); s.window(p, 13, 9, 10, 'east'); s.window(p, 10, 9, 13, 'south')
            p.ladder(12, 2, 12, 8, 'north'); p.door(7, 8, 10, 'east', s.WOOD); s.lantern(p, 10, t2, 10)
            p.set(8, 8, 12, 'minecraft:cartography_table'); p.set(8, 8, 8, 'minecraft:barrel[facing=up,open=false]')
            if n == 3: s.flat(p, 7, 7, 13, 12, t2); p.fill(7, t2 + 1, 13, 13, t2 + 1, 13, s.FLOOR)
            else: p.fill(7, t2 + 1, 7, 13, t2 + 1, 13, s.FLOOR); s.hip(p, 6, 6, 14, 14, t2 + 1); p.fill(8, t2 + 1, 8, 12, t2 + 1, 12, s.WOOD + '_planks')
        if n >= 4:                                                     # crane on the terrace
            p.fill(3, 8, 8, 3, 12, 8, s.WOOD + '_log[axis=y]')
            for z in range(3, 11): p.set(3, 13, z, s.WOOD + '_log[axis=z]')
            for y in (11, 12): p.set(3, y, 3, 'minecraft:chain[axis=y,waterlogged=false]')
            p.set(3, 10, 3, s.TRIM); p.set(3, 12, 10, s.STONE)
        if n >= 5:
            s.lamp(p, 9, 10, 6, 'north'); s.lamp(p, 11, 10, 6, 'north')
            for x in (0, 14): p.fill(x, 2, 0, x, 6, 0, s.TRIM); s.lantern(p, x, 7, 0, hang=False)
            p.fill(5, 5, 0, 5, 5, 0, s.TRIM); p.fill(8, 5, 0, 8, 5, 0, s.TRIM); p.fill(5, 6, 0, 8, 6, 0, s.TRIM); p.fill(6, 7, 0, 7, 7, 0, s.BAND)
            for x in (5, 8): p.set(x, 7, 0, s.SLAB + '[type=bottom,waterlogged=false]')
        p.finish(); return p

    # -- guard tower 9x9: one floor more per level, slate roof at the end
    def guardtower(s, n):
        p = Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 5)); top = 7 + 3 * n
        p.fill(0, 1, 0, 8, 1, 8, s.FLOOR)
        s.body(p, 1, 1, 7, 7, 2, top, band=n >= 3)
        s.clasp(p, 1, 1, 7, 7, 2, top - 4, 3 + n)
        for x, z, f in ((0, 4, 'east'), (8, 4, 'west'), (4, 8, 'north')): s.pier(p, x, 2, z, f, 1, 1)
        s.door1(p, 4, 2, 1)
        fl = [7] + ([13] if top >= 16 else []) + ([19] if top >= 22 else [])
        for y in fl: s.slab(p, 2, y, 2, 6, 6); p.ring(1, 1, 7, 7, y, y, s.TRIM)
        for y in [4] + [f + 2 for f in fl if f + 4 < top]:
            for a, b, d in ((1, 4, 'west'), (7, 4, 'east'), (4, 7, 'south')) + (((4, 1, 'north'),) if y > 4 and y + 2 < top - 3 else ()): s.window(p, a, y + 0, b, d)
        s.cornice(p, 1, 1, 7, 7, top); p.ladder(2, 2, 6, top + 1, 'north')
        for y in fl: s.lantern(p, 4, y - 1, 4)
        s.lantern(p, 4, top, 4)
        p.bed(6, 2, 2, 'south'); p.rack(6, 2, 6, 'north')
        p.set(3, 8, 2, 'minecraft:barrel[facing=up,open=false]')
        if n >= 2: p.banner(4, top - 2, 0, 'north', s.id)
        if n >= 4:                                                     # covered lookout
            for x in (1, 7):
                for z in (1, 7): p.fill(x, top + 2, z, x, top + 4, z, s.TRIM)
            p.ring(1, 1, 7, 7, top + 5, top + 5, s.TRIM); p.fill(2, top + 5, 2, 6, top + 5, 6, AIR)
            _, _, _, _, y = s.hip(p, 0, 0, 8, 8, top + 6)
            p.fill(2, top + 5, 2, 6, top + 5, 6, s.WOOD + '_planks'); s.lantern(p, 4, top + 4, 4)
            if n >= 5:
                p.set(4, y, 4, s.ROOFB); p.set(4, y + 1, 4, 'minecraft:lightning_rod[facing=up,powered=false,waterlogged=false]')
                for x in (2, 6): s.lamp(p, x, top - 3, 0, 'north')
        p.finish(); return p

    def door1(s, p, x, y, z):
        p.door(x, y, z, 'south', s.WOOD); p.set(x, y, z - 1, AIR); p.fill(x, y + 2, z, x, y + 2, z, s.TRIM)
        for d in (-1, 1): p.fill(x + d, y, z - 1, x + d, y + 1, z - 1, s.TRIM); p.set(x + d, y + 2, z - 1, s.CORN + '[facing=south,half=bottom,shape=straight,waterlogged=false]')
        p.set(x, y + 2, z - 1, s.CORN + '[facing=south,half=bottom,shape=straight,waterlogged=false]')

    HUTS = [(builder, 5), (residence, 5), (guardtower, 5)]


HOUSES = {h.id: h for h in (Atreides,)}
if __name__ == '__main__':
    errors = 0
    for hid, H in HOUSES.items():
        if len(sys.argv) > 2 and sys.argv[2] != hid: continue
        h = H(); out = f'{sys.argv[1]}/{hid}'; os.makedirs(out, exist_ok=True); n = 0
        for f, levels in H.HUTS:
            size = set()
            for lv in range(1, levels + 1):
                p = f(h, lv); size.add((p.sx, p.sz, p.anchor)); bad = check(p, lv)
                for b in bad: print('ERROR', p.path, lv, b)
                errors += len(bad); write(p, lv, h.name, out); n += 1
                print(p.path, lv, (p.sx, p.sy, p.sz), sum(1 for b in p.b.values() if not re.search('air$|substitution', b)), 'blocks')
            if len(size) > 1: errors += 1; print('ERROR footprint moves', size)
        json.dump({'version': '1', 'pack-format': '1', 'name': h.name, 'desc': h.desc, 'authors': ['Arrakis Colonies'], 'mods': ['structurize', 'minecolonies', 'dunemm', 'createdeco'], 'icon': f'{hid}.png'}, open(f'{out}/pack.json', 'w'), indent=2)
        print(hid, n, 'files', errors, 'errors')
    sys.exit(bool(errors))
