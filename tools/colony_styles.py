"""Builds the original MineColonies styles of the Houses (one pack per House and planet) as Structurize blueprints.
usage : python -X utf8 tools/colony_styles.py <output folder> [house]
Each hut is drawn once by level; footprint, anchor and facing never move between levels.
y0 = fill under the floor, y1 = floor (level with the ground), y2 = first block above the ground, anchor included.
Every file goes through check() before it is written."""
import gzip, json, os, re, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw
import colony_huts

SUB, SOLID, AIR = 'structurize:blocksubstitution', 'structurize:blocksolidsubstitution', 'minecraft:air'
DIR = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
OPP = {'north': 'south', 'south': 'north', 'west': 'east', 'east': 'west'}


class Plan:
    def __init__(s, hut, path, block, sx, sz, anchor):
        s.hut, s.path, s.block, s.sx, s.sz, s.anchor = hut, path, block, sx, sz, anchor
        s.b, s.te, s.tags, s.beds, s.racks, s.pens, s.childs = {}, {}, {}, 0, 0, [], set()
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
    ax, ay, az = p.anchor; name = p.path.split('/')[-1] + (str(level) if level else ''); path = f'{p.path}{level or str()}.blueprint'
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
    if not p.hut: te[p.anchor] = {'id': [8, 'structurize:tagsubstitution'], 'blueprintDataProvider': [10, prov]}
    else: te[p.anchor] = {'id': [8, 'minecolonies:enchanter' if p.hut == 'enchanter' else 'minecolonies:colonybuilding'], 'type': [8, f'minecolonies:{p.hut}'], 'pack': [8, pack], 'path': [8, path], 'mirror': [1, 0], 'rotation': [1, 0], 'colony': [3, 0],
                    'inventory': empty(27), 'version': [3, 0], 'inWarehouse': [1, 0], 'blueprintDataProvider': [10, prov]}
    tes = [{**t, 'x': [2, x], 'y': [2, y], 'z': [2, z]} for (x, y, z), t in te.items()]
    mods = sorted({e['Name'][1].split(':')[0] for e in pal} - {'minecraft', 'structurize'})
    root = {'version': [1, 1], 'mcversion': [3, 3955], 'name': [8, name], 'size_x': [2, p.sx], 'size_y': [2, p.sy], 'size_z': [2, p.sz],
            'required_mods': [9, (8, mods)], 'palette': [9, (10, pal)], 'blocks': [11, struct.pack(f'>{len(ids)}H', *ids)], 'tile_entities': [9, (10, tes)], 'entities': [9, (10, [])],
            'optional_data': [10, {'structurize': [10, {'primary_offset': xyz(ax, ay, az)}]}]}
    f = f'{out}/{path}'; os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'wb').write(gzip.compress(nbtrw.dump(root), 9, mtime=0))


# ---------------------------------------------------------------- checks
THIN = re.compile(r'air$|substitution$|ladder|_door|banner|torch|carpet|lamp|button|lantern|pressure_plate|_gate$')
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
        if any(k in n for k in ('minecoloniesrack', 'blockhut', '_bed')) and not near(c) and c not in p.childs: bad.append(f'unreachable {n} {c}')
        if 'half=lower' in st and 'half=upper' not in g((x, y + 1, z)): bad.append(f'cut door {c}')
        if '_door' in n and 'half=lower' in st and c not in seen: bad.append(f'door not reachable {c}')
        if 'part=foot' in st:
            d = DIR[re.search(r'facing=(\w+)', st)[1]]
            if 'part=head' not in g((x + d[0], y, z + d[1])): bad.append(f'cut bed {c}')
        if 'ladder' in n or 'wall_banner' in n or 'wall_torch' in n:
            d = DIR[OPP[re.search(r'facing=(\w+)', st)[1]]]
            if walk((x + d[0], y, z + d[1])): bad.append(f'{n} without wall {c}')
        if 'lantern' in n and walk((x, y + (1 if 'hanging=true' in st else -1), z)) and 'solid' not in g((x, y + 1, z)): bad.append(f'floating lantern {c}')
        if re.search(r':(sand|gravel|red_sand|.*concrete_powder)$', n) and walk((x, y - 1, z)) and 'solid' not in g((x, y - 1, z)): bad.append(f'falling block {c}')
    if p.beds < {'home': level, 'guardtower': 1}.get(p.hut, 0): bad.append(f'beds {p.beds}')
    if p.hut == 'builder' and p.racks < level: bad.append(f'racks {p.racks}')
    return bad + colony_huts.rules(p, level, lambda b: bool(THIN.search(b.split('[')[0])) and 'solid' not in b)


# ---------------------------------------------------------------- House Atreides: battered masses, one skin per planet
class Atreides:
    """Shared drawing of the House. Every wall leans inwards; the subclasses give the slope, the roof, the portal and the materials."""
    Plan = Plan
    KEEP = 99                                                          # slope value of a vertical face
    WIN = (5, 6)                                                       # layers of the ground floor windows
    HUTS_K = (2, 3, 3, 3)                                              # layers per one block of setback: north, south, west, east

    def st(s, name, facing, half='bottom', shape='straight'): return f'{name}[facing={facing},half={half},shape={shape},waterlogged=false]'
    def lantern(s, p, x, y, z, hang=True): p.set(x, y, z, f'{s.LANTERN}[hanging={str(hang).lower()},waterlogged=false]')
    def lamp(s, p, x, y, z, facing): p.set(x, y, z, f'createdeco:blue_iron_lamp[facing={facing},inverted=true,lit=true,waterlogged=false]')

    def rect(s, r, k, i):
        x1, z1, x2, z2 = r; n, so, w, e = k
        return x1 + i // w, z1 + i // n, x2 - i // e, z2 - i // so

    def mass(s, p, r, y, h, k=None, room=None, solid=False):
        """Leaning hollow block: h layers from y, the last one closed. room = widest inner rectangle. Returns the rectangle of the top."""
        k = k or s.HUTS_K
        for i in range(h):
            x1, z1, x2, z2 = s.rect(r, k, i); a1, b1, a2, b2 = s.rect(r, k, i + 1)
            for x in range(x1, x2 + 1):
                for z in range(z1, z2 + 1):
                    n, so, w, e = z < b1, z > b2, x < a1, x > a2; f = 'south' if n else 'north' if so else 'east' if w else 'west'
                    sh = 'outer_left' if n and w or so and e else 'outer_right' if n and e or so and w else 'straight'
                    p.set(x, y + i, z, s.st(s.STAIR, f, shape=sh) if n or so or w or e else s.FOOT if i == 0 else s.WALL)
            if solid or i == h - 1: continue
            m = room or r
            p.fill(max(m[0], x1 + 1), y + i, max(m[1], z1 + 1), min(m[2], x2 - 1), y + i, min(m[3], z2 - 1), AIR)
        return s.rect(r, k, h - 1)

    def slit(s, p, side, c, ys, r, y0, k=None, room=None, pane=True):
        """Deep narrow opening cut through a leaning wall."""
        k = k or s.HUTS_K; m = room or r; ns = side in ('north', 'south')
        arms = 'east=true,north=false,south=false,west=true' if ns else 'east=false,north=true,south=true,west=false'
        done = False
        for y in ys:
            x1, z1, x2, z2 = s.rect(r, k, y - y0)
            line = {'west': range(x1, max(m[0], x1 + 1)), 'east': range(x2, min(m[2], x2 - 1), -1), 'north': range(z1, max(m[1], z1 + 1)), 'south': range(z2, min(m[3], z2 - 1), -1)}[side]
            line = list(line)
            if len(line) == 1 and s.rect(r, k, y - y0) != s.rect(r, k, y - y0 + 1) and pane:
                if done: break                                         # never a slit in two halves
                continue
            done = True
            for q in line: p.set(*((c, y, q) if ns else (q, y, c)), AIR)
            q = line[-1]; p.set(*((c, y, q) if ns else (q, y, c)), f'{s.GLASS}[{arms},waterlogged=false]' if pane else AIR)

    def hanging(s, p, x, y, z):
        """Long green hanging: a plain black cloth above the hawk one."""
        p.set(x, y, z, 'minecraft:black_wall_banner[facing=north]'); p.te[(x, y, z)] = {'id': [8, 'minecraft:banner']}
        p.banner(x, y - 2, z, 'north', 'atreides')

    def beds(s, p, spots, n):
        for x, y, z, f in spots[:n]: p.bed(x, y, z, f, 'green')

    # -- residence 13x13, N beds
    def residence(s, n):
        p = Plan('home', 'fundamentals/residence', 'blockhutcitizen', 13, 13, (9, 2, 9)); p.fill(0, 1, 0, 12, 1, 12, s.PAVE)
        r, room = (0, 1, 12, 12), (2, 3, 10, 10)
        top = s.mass(p, r, 2, 6, room=room); p.fill(2, 1, 3, 10, 1, 10, s.FLOOR)
        for z in (4, 6, 8) if n < 2 else (4, 6, 8, 10)[:4 if n > 3 else 3]:
            for side in ('west', 'east'): s.slit(p, side, z, s.WIN, r, 2, room=room)
        for x in (4, 6, 8): s.slit(p, 'south', x, s.WIN, r, 2, room=room)
        s.portal(p, 6, 1, n)
        for z in (5, 8): s.lantern(p, 6, 6, z)
        s.beds(p, [(2, 2, 9, 'south'), (4, 2, 9, 'south'), (6, 2, 9, 'south')], n)
        p.set(10, 2, 4, 'minecraft:crafting_table'); p.set(10, 2, 5, 'minecraft:furnace[facing=west,lit=false]'); p.set(2, 2, 4, 'minecraft:barrel[facing=up,open=false]')
        if n >= 2: p.fill(5, 2, 4, 7, 2, 7, 'minecraft:green_carpet')
        if n < 3: s.roof(p, top, 8, n)
        else:
            r2 = (2, 5, 10, 11); k2 = (4, s.KEEP, 5, 5); t2 = s.mass(p, r2, 8, 6, k2)
            s.terrace(p, top, 8, r2); p.fill(3, 7, 6, 9, 7, 10, s.FLOOR)
            p.set(6, 8, 5, AIR); p.set(6, 9, 5, AIR); p.door(6, 8, 5, 'south', s.WOOD)
            for x in (4, 8): s.slit(p, 'north', x, (9, 10), r2, 8, k2)
            for z in (7, 9) if n < 4 or s.id != 'atreides_arrakis' else (): [s.slit(p, d, z, (9, 10), r2, 8, k2) for d in ('west', 'east')]
            p.ladder(8, 2, 10, 7, 'north'); p.fill(8, 2, 11, 8, 7, 11, s.WALL); p.ladder(8, 7, 10, 8, 'north'); s.lantern(p, 6, 12, 8)
            s.beds(p, [(3, 8, 9, 'south'), (5, 8, 9, 'south')], n - 3)
            if n >= 4: s.blades(p, r2, 8, 7)
            s.roof(p, t2, 14, n)
        p.finish(); return p

    # -- builder 15x15: open yard between two sloping walls, workshop behind
    def builder(s, n):
        p = Plan('builder', 'fundamentals/builder', 'blockhutbuilder', 15, 15, (11, 2, 12)); p.fill(0, 1, 0, 14, 1, 14, s.PAVE)
        r, room = (0, 5, 14, 14), (2, 7, 12, 12)
        top = s.mass(p, r, 2, 6, room=room); p.fill(2, 1, 7, 12, 1, 12, s.FLOOR)
        for z in (8, 10): [s.slit(p, d, z, s.WIN, r, 2, room=room) for d in ('west', 'east')]
        for x in (3, 5, 7, 9, 11): s.slit(p, 'south', x, s.WIN, r, 2, room=room)
        for x in (0, 14):                                              # wing walls running down to the street
            for z, h in ((4, 4), (3, 3), (2, 2), (1, 1)):
                p.fill(x, 2, z, x, 1 + h, z, s.WALL); p.set(x, 1 + h, z, s.st(s.STAIR, 'south'))
        s.portal(p, 7, 5, n)
        for x in (4, 10): s.lantern(p, x, 6, 9)
        for i in range(n + 1): p.rack(2 + i, 2, 12, 'north')
        p.set(12, 2, 8, 'minecraft:crafting_table'); p.set(12, 2, 9, 'minecraft:stonecutter[facing=west]')
        p.fill(2, 2, 1, 3, 2, 3, s.WOOD_LOG + '[axis=z]'); p.fill(11, 2, 1, 12, 2, 2, s.TRIM)
        if n >= 2: p.set(2, 3, 2, s.WOOD_LOG + '[axis=z]'); p.set(12, 3, 1, s.TRIM)
        if n < 3: s.roof(p, top, 8, n)
        else:                                                          # drawing room, off centre
            r2 = (5, 8, 12, 13); k2 = (4, s.KEEP, 4, 5); t2 = s.mass(p, r2, 8, 5, k2); s.terrace(p, top, 8, r2)
            p.fill(6, 7, 9, 11, 7, 12, s.FLOOR); p.set(8, 8, 8, AIR); p.set(8, 9, 8, AIR); p.door(8, 8, 8, 'south', s.WOOD)
            s.slit(p, 'north', 10, (9, 10), r2, 8, k2); s.slit(p, 'east', 10, (9, 10), r2, 8, k2)
            p.ladder(10, 2, 11, 8, 'north'); p.fill(10, 2, 12, 10, 7, 12, s.WALL); p.set(10, 8, 12, s.WALL); s.lantern(p, 8, 11, 11)
            p.set(6, 8, 12, 'minecraft:barrel[facing=up,open=false]'); p.set(7, 8, 12, 'minecraft:cartography_table')
            s.roof(p, t2, 13, n)
        if n >= 4:                                                     # crane on the terrace
            p.fill(3, 8, 10, 3, 12, 10, s.WOOD_LOG + '[axis=y]')
            for z in range(4, 12): p.set(3, 13, z, s.WOOD_LOG + '[axis=z]')
            for y in (11, 12): p.set(3, y, 4, 'minecraft:chain[axis=y,waterlogged=false]')
            p.set(3, 10, 4, s.TRIM); p.set(3, 12, 11, s.TRIM)
        p.finish(); return p

    # -- guard tower 9x9: leaning blade with an upright back, three layers more per level
    def guardtower(s, n):
        p = Plan('guardtower', 'military/guardtower', 'blockhutguardtower', 9, 9, (5, 2, 5)); h = 7 + 3 * n; e = h // 2 + 1
        p.fill(0, 1, 0, 8, 1, 8, s.PAVE); r, room = (0, 0, 8, 8), (2, 2, 6, 7); k = (h // 3 + 1, s.KEEP, e, e)
        t = s.mass(p, r, 2, h, k, room); p.fill(2, 1, 2, 6, 1, 7, s.FLOOR); top = 1 + h
        for y in range(7, top - 3, 5):
            i = s.rect(r, k, y - 2); p.fill(max(2, i[0] + 1), y, max(2, i[1] + 1), min(6, i[2] - 1), y, 7, s.PLANK); s.lantern(p, 4, y - 1, 4)
        for y in range(4, top - 3, 5):
            for d in ('west', 'east'): s.slit(p, d, 5, (y, y + 1), r, 2, k, room)
            if y > 6 and (n < 3 or y < top - 6): s.slit(p, 'north', 4, (y, y + 1, y + 2), r, 2, k, room)
        s.portal(p, 4, 0, n, small=True)
        x1, z1, x2, z2 = t; s.lookout(p, t, top + 1, n)
        if n >= 3: s.hanging(p, 4, top, z1 - 1)
        if n >= 5: s.lamp(p, 3, top, z1 - 1, 'north'); s.lamp(p, 5, top, z1 - 1, 'north')
        p.ladder(4, 2, 7, top, 'north'); p.bed(6, 2, 3, 'north', 'green'); p.rack(2, 2, 6, 'east')
        s.lantern(p, 5, top - 1, 5)
        p.finish(); return p

    def blades(s, p, r2, y, h): pass

    HUTS = [(builder, 5), (residence, 5), (guardtower, 5)]


class AtreidesArrakis(colony_huts.Town, Atreides):
    """Arrakeen: monumental sand-coloured masses, louvred wedges over a shadow joint, terraces and blades. No battlements, no courtyards."""
    id, name = 'atreides_arrakis', 'House Atreides - Arrakis'
    desc = 'House Atreides on Arrakis: great leaning masses of pale concrete, terraces, deep slits and long green hangings.'
    WALL, FOOT, STAIR, TRIM, DARK = 'create:polished_cut_limestone', 'create:cut_limestone', 'create:polished_cut_limestone_stairs', 'minecraft:polished_andesite', 'minecraft:brown_terracotta'
    PAVE, FLOOR, GLASS, WOOD, PLANK, WOOD_LOG = 'minecraft:smooth_stone', 'minecraft:polished_andesite', 'minecraft:brown_stained_glass_pane', 'dunemm:mesquite', 'dunemm:mesquite_planks', 'dunemm:mesquite_log'
    LANTERN = 'minecraft:lantern'

    STAIR2 = 'create:cut_limestone_stairs'

    def groove(s, q, i): return q % 2

    def slope(s, p, r, y, h, side='north', skin='louvre'):
        """One long slope, three upright faces. louvre = grooves over the whole width, slab = smooth courses split by one dark channel."""
        k = tuple(1 if d == side else s.KEEP for d in ('north', 'south', 'west', 'east')); ns = side in ('north', 'south')
        h = min(h, (r[3] - r[1] if ns else r[2] - r[0]) - 1); s.mass(p, r, y, h, k, solid=True)
        for i in range(h):
            x1, z1, x2, z2 = s.rect(r, k, i); lo, hi = (x1, x2) if ns else (z1, z2)
            e, d = {'north': (z1, 1), 'south': (z2, -1), 'west': (x1, 1), 'east': (x2, -1)}[side]
            for q in range(lo, hi + 1):
                cut = s.groove(q - lo, i) and lo < q < hi if skin == 'louvre' else hi - lo > 3 and q == (lo + hi) // 2
                at = lambda c: (q, y + i, c) if ns else (c, y + i, q)
                if cut: p.set(*at(e), AIR); p.set(*at(e + d), s.DARK)
                else: p.set(*at(e), s.st(s.STAIR if skin == 'louvre' or i % 3 < 2 else s.STAIR2, OPP[side]))

    def joint(s, p, r, y): p.fill(r[0] + 1, y, r[1] + 1, r[2] - 1, y, r[3] - 1, s.DARK)

    def bunker(s, p, r, y):
        """Heavy overhanging slab and a smaller one on top."""
        x1, z1, x2, z2 = r; p.fill(x1, y, z1, x2, y, z2, s.WALL); p.stairs(x1, z1, x2, z2, y, s.STAIR, top=True)
        p.fill(x1 + 2, y + 1, z1 + 2, x2 - 2, y + 1, z2 - 1, s.WALL); p.stairs(x1 + 2, z1 + 2, x2 - 2, z2 - 1, y + 1, s.STAIR)

    def wing(s, p, r, y, h):
        """Slab rising sideways and shooting past the wall, like the hangar of the landing field."""
        s.slope(p, r, y, h, 'west', 'slab'); x, t = r[2], y + h - 1
        for j in (1, 2):
            if x + j >= p.sx: break
            p.fill(x + j, t, r[1], x + j, t, r[3], s.WALL)
            p.fill(x + j, t - 1, r[1], x + j, t - 1, r[3], s.WALL if j == 1 else s.st(s.STAIR, 'west', 'top'))
        p.fill(x + 1, t - 2, r[1], x + 1, t - 2, r[3], s.st(s.STAIR, 'west', 'top'))

    def palace(s, p, r, y, h):
        """The palace front: one broad smooth monolith, a single dark slot from top to bottom, a flat notched crown."""
        c = (r[0] + r[2]) // 2; k = (4, s.KEEP, 5, 5); s.mass(p, r, y, h, k, solid=True)
        for i in range(h):
            x1, z1, x2, z2 = s.rect(r, k, i); p.fill(c, y + i, z1, c, y + i, z1 + 1, AIR); p.set(c, y + i, z1 + 1, s.DARK)
        x1, z1, x2, z2 = s.rect(r, k, h - 1); t = y + h
        for a, b, f in ((x1, c - 1, 'east'), (c + 1, x2, 'west')):            # two shoulders framing the notch
            p.fill(a, t, z1, b, t, z2, s.WALL)
            for x in range(a, b + 1): p.set(x, t, z1, s.st(s.STAIR, 'south'))
            e = a if f == 'east' else b; p.fill(e, t + 1, z1 + 1, e, t + 1, z2, s.WALL); p.set(e, t + 1, z1 + 1, s.st(s.STAIR, 'south'))
        p.fill(c, t, z1, c, t, z2, AIR)

    def buttresses(s, p, r, y, zs):
        """Ribs climbing the side walls of the ground floor."""
        for z in zs:
            for x, d, f in ((r[0], 1, 'east'), (r[2], -1, 'west')):
                p.fill(x, y, z, x, y + 4, z, s.WALL); p.set(x, y + 5, z, s.st(s.STAIR, f)); p.fill(x + d, y + 5, z, x + d, y + 6, z, s.WALL); p.set(x + d, y + 7, z, s.st(s.STAIR, f))

    def awning(s, p, x1, x2, y, z1, z2):
        """Cloth stretched over a terrace."""
        for x in (x1, x2): p.fill(x, y, z1, x, y + 2, z1, f'{s.WOOD}_fence[east=false,north=false,south=false,waterlogged=false,west=false]')
        for x in range(x1, x2 + 1): p.fill(x, y + 3, z1, x, y + 3, z2, 'minecraft:brown_wool')

    def roof(s, p, r, y, n):
        """The film is level 5; each level is a step towards it: bunker, city volumes, louvred wedge, cantilevered wing, palace."""
        x1, z1, x2, z2 = r; s.joint(p, r, y); y += 1; home = p.hut == 'home'
        if n == 1: s.bunker(p, r, y)
        elif n == 2:
            parts = ((x1, x1 + 6, 6, 'louvre'), (x1 + 7, x2, 3, 'slab')) if home else ((x1, x1 + 4, 5, 'louvre'), (x1 + 5, x1 + 7, 2, 'slab'), (x1 + 8, x2, 6, 'louvre'))
            for a, b, h, skin in parts: s.slope(p, (a, z1, b, z2), y, h, skin=skin)
        elif n == 3:
            s.slope(p, r, y, 5)
            if not home: s.slope(p, (1, 8, 3, 13), 8, 4)
        elif n == 4:
            s.wing(p, r, y, 5)
            if home: s.awning(p, 7, 9, 8, 2, 4)
        else: s.palace(p, r, y, 9); s.buttresses(p, (0, 0, p.sx - 1, 0), 2, (5, 7, 9, 11) if home else (7, 9, 11, 13))

    def blades(s, p, r2, y, h):
        """Two tall blades clasping the upper block."""
        for x in (r2[0] - 1, r2[2] + 1):
            for i, z in enumerate(range(r2[1], r2[3] + 1)):
                t = min(h, 1 + 2 * i); p.fill(x, y, z, x, y + t - 1, z, s.WALL); p.set(x, y + t, z, s.st(s.STAIR, 'south'))

    def terrace(s, p, r, y, r2):
        """Ribs running from the upper block down to the edge of the terrace."""
        x1, z1, x2, z2 = r
        for x in (r2[0], r2[2]):
            for z in range(z1, r2[1]): p.set(x, y, z, s.st(s.STAIR, 'south') if z == z1 else s.WALL)

    def portal(s, p, x, z, n, small=False):
        """Tall notch between two leaning jambs, under a heavy lintel."""
        w = 1 if small else 2; h = 4 if small else 5
        for d in (-w, w):
            for y in range(2, 2 + h): p.set(x + d, y, z, s.WALL); p.set(x + d, y, z + 1, s.WALL)
            if z: p.set(x + d, 2, z - 1, s.st(s.STAIR, 'south'))
        for a in range(-w + 1, w):
            p.fill(x + a, 2, z, x + a, h, z, AIR); p.fill(x + a, 2, z + 1, x + a, h, z + 1, s.DARK if a else s.TRIM)
        p.fill(x - w, 1 + h, z, x + w, 1 + h, z + 1, s.WALL)
        for a in range(-w, w + 1): p.set(x + a, 2 + h, z, s.st(s.STAIR, 'south')) if not small else None
        p.door(x, 2, z + 1, 'south', s.WOOD)
        if z + 2 < p.sz: p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if n >= 2 and not small:
            for a in (-4, 4): s.flag(p, x + a, 6, z)
        if n >= 3 and not small: s.lamp(p, x, h, z, 'north')

    def flag(s, p, x, y, z):
        """Upright pylon cut in the slope to carry the hanging."""
        p.fill(x - 1, 2, z + 1, x + 1, y + 1, z + 1, s.WALL); p.fill(x - 1, 2, z, x + 1, y + 1, z, AIR)
        for a in (-1, 0, 1): p.set(x + a, y + 1, z + 1, s.st(s.STAIR, 'south'))
        s.hanging(p, x, y, z)

    def lookout(s, p, r, y, n):
        x1, z1, x2, z2 = r
        p.fill(x1, y, z2, x2, y + 2, z2, s.WALL)
        for x in (x1, x2):
            for z in range(z1, z2): p.fill(x, y, z, x, y + (1 if z > z1 else 0), z, s.WALL)
            p.set(x, y + 1, z1, s.st(s.STAIR, 'south'))
        p.fill(x1 + 1, y, z1, x2 - 1, y, z1, s.st(s.STAIR, 'south'))
        if n >= 3:
            for x in (x1, x2): p.fill(x, y, z2 - 2, x, y + 2, z2, s.WALL)
            p.fill(x1, y + 3, z1, x2, y + 3, z2, s.WALL)
            for x in (x1, x2): p.set(x, y + 2, z1, s.WALL); p.set(x, y + 1, z1, s.WALL)
        if n == 2:                                                     # two horns on the back wall
            for x in (x1, x2): p.fill(x, y + 3, z2, x, y + 4, z2, s.WALL); p.set(x, y + 3, z2 - 1, s.st(s.STAIR, 'south'))
        if n == 3: s.slope(p, r, y + 4, 3)
        if n == 4:                                                     # two tall blades and a low louvred middle
            s.slope(p, (x1 + 1, z1, x2 - 1, z2), y + 4, 2)
            for x in (x1, x2): s.slope(p, (x, z1, x, z2), y + 4, 6, skin='slab')
        if n >= 5: s.joint(p, r, y + 4); s.palace(p, r, y + 5, 7)


AtreidesArrakis.HUTS = Atreides.HUTS + colony_huts.huts(AtreidesArrakis)


class AtreidesCaladan(Atreides):
    """Caladan: wet grey stone, heavy sloped feet, round wooden doors, wide tiered slate roofs, timber inside."""
    id, name = 'atreides_caladan', 'House Atreides - Caladan'
    desc = 'House Atreides on Caladan: grey leaning stone, round wooden doors, tiered slate roofs, timber halls and long green hangings.'
    HUTS_K, WIN = (3, 4, 4, 4), (4, 5)
    WALL, FOOT, STAIR, TRIM = 'minecraft:stone_bricks', 'minecraft:mossy_stone_bricks', 'minecraft:stone_brick_stairs', 'minecraft:polished_andesite'
    PAVE, FLOOR, GLASS, WOOD, PLANK, WOOD_LOG = 'minecraft:andesite', 'minecraft:spruce_planks', 'minecraft:glass_pane', 'minecraft:spruce', 'minecraft:spruce_planks', 'minecraft:spruce_log'
    ROOF, TILE, SLAB, LANTERN = 'minecraft:deepslate_tile_stairs', 'minecraft:deepslate_tiles', 'minecraft:deepslate_tile_slab', 'minecraft:lantern'

    def roof(s, p, r, y, n, tiers=None):
        """Wide eaves, two slate courses, then a smaller lantern storey with its own roof."""
        x1, z1, x2, z2 = r[0] - 1, max(0, r[1] - 1), r[2] + 1, min(p.sz - 1, r[3] + 1)
        def courses(x1, z1, x2, z2, y, m):
            for i in range(m):
                if x2 - x1 < 2 or z2 - z1 < 2: break
                p.fill(x1, y, z1, x2, y, z2, s.TILE); p.stairs(x1, z1, x2, z2, y, s.ROOF); x1 += 1; z1 += 1; x2 -= 1; z2 -= 1; y += 1
            return x1, z1, x2, z2, y
        x1, z1, x2, z2, y = courses(x1, z1, x2, z2, y, 1 if n >= 4 else 2)
        for t in range({1: 0, 2: 1, 3: 1, 4: 1, 5: 2}[n]):
            if x2 - x1 < 4 or z2 - z1 < 4: break
            for i in range(2 if n >= 4 and not t else 1): p.fill(x1 + 1, y, z1 + 1, x2 - 1, y, z2 - 1, s.TRIM if i else s.PLANK); y += 1
            x1, z1, x2, z2, y = courses(x1, z1, x2, z2, y, 1 if n >= 5 and not t else 9)
        if n >= 5: p.fill((x1 + x2) // 2, y, (z1 + z2) // 2, (x1 + x2) // 2, y + 1, (z1 + z2) // 2, s.TRIM); y += 2; x1 = x2 = (x1 + x2) // 2; z1 = z2 = (z1 + z2) // 2
        p.fill(x1, y, z1, x2, y, z2, s.SLAB + '[type=bottom,waterlogged=false]') if x1 <= x2 and z1 <= z2 else None

    def terrace(s, p, r, y, r2):
        x1, z1, x2, z2 = r
        for x in (x1, x2):
            for z in range(z1, r2[1]): p.set(x, y, z, s.TRIM if z == z1 else s.SLAB + '[type=bottom,waterlogged=false]')
        p.fill(x1 + 1, y, z1, x2 - 1, y, z1, s.SLAB + '[type=bottom,waterlogged=false]')

    def portal(s, p, x, z, n, small=False):
        """Round wooden door in a stone ring, under a lintel carried by two pillars."""
        if small:
            p.fill(x - 2, 2, z, x + 2, 5, z + 1, s.TRIM); p.fill(x - 1, 2, z, x + 1, 4, z, AIR); p.fill(x - 1, 2, z + 1, x + 1, 4, z + 1, s.PLANK)
        else:
            p.fill(x - 3, 2, z, x + 3, 7, z + 1, s.TRIM); p.fill(x - 2, 2, z, x + 2, 6, z, AIR); p.fill(x - 2, 2, z + 1, x + 2, 6, z + 1, s.PLANK)
        w, t = (1, 4) if small else (2, 6)
        for a, f in ((-w, 'west'), (w, 'east')):                       # the corners make the circle
            p.set(x + a, t, z, s.st('minecraft:polished_andesite_stairs', f, 'top'))
            if not small: p.set(x + a, 2, z, s.st('minecraft:polished_andesite_stairs', f))
        p.door(x, 2, z + 1, 'south', s.WOOD); p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if not small:
            if n >= 2:
                for a in (-5, 5): s.flag(p, x + a, 6, z)
            if n >= 3: s.lamp(p, x, 6, z, 'north')

    def flag(s, p, x, y, z):
        p.fill(x, 2, z + 1, x, y + 1, z + 1, s.WALL); p.fill(x, 2, z, x, y, z, AIR); s.hanging(p, x, y, z)

    def lookout(s, p, r, y, n):
        x1, z1, x2, z2 = r; p.ring(x1, z1, x2, z2, y, y, s.TRIM)
        for x in (x1, x2):
            for z in (z1, z2): p.fill(x, y, z, x, y + 2, z, s.WOOD_LOG + '[axis=y]')
        p.fill(x1, y + 3, z1, x2, y + 3, z2, s.PLANK); s.roof(p, r, y + 4, 1 if n < 3 else 2)


class MuadDib(AtreidesArrakis):
    """Arrakeen once Paul rules (third film), late game: folded sandstone, doors inside stepped rings, a disc on every monolith, water and palms in the open."""
    id, name = 'atreides_muaddib', 'House Atreides - Emperor Paul'
    desc = 'Arrakeen under Emperor Paul: carved sandstone, round doors inside stepped rings, great discs, open water and palms. Opens at the end of the game.'
    WALL, FOOT, STAIR, STAIR2, TRIM, DARK = 'minecraft:smooth_sandstone', 'minecraft:cut_sandstone', 'minecraft:smooth_sandstone_stairs', 'minecraft:sandstone_stairs', 'minecraft:chiseled_sandstone', 'minecraft:brown_terracotta'
    PAVE, FLOOR, ARENA = 'create:polished_cut_limestone', 'minecraft:terracotta', 'create:cut_limestone'
    FENCE, RUG, HOUSES = 'minecraft:sandstone_wall', 'minecraft:red_carpet', ('atreides', 'fremen')
    LEAF, TRUNK = 'minecraft:jungle_leaves[distance=1,persistent=true,waterlogged=false]', 'minecraft:jungle_log[axis=y]'
    BUSH, WATER = 'minecraft:flowering_azalea_leaves[distance=1,persistent=true,waterlogged=false]', 'minecraft:water[level=0]'
    MID, BAND, BAND_STAIR = 'create:cut_limestone', 'create:cut_ochrum', 'create:cut_ochrum_stairs'
    w = None

    def ring_tone(s, j): return (s.WALL, s.BAND, s.MID)[j % 3]

    def slope(s, p, r, y, h, side='north', skin='louvre'):
        """Stepped face in level courses from edge to edge, never upright louvres; every third one is ochre."""
        k = tuple(1 if d == side else s.KEEP for d in ('north', 'south', 'west', 'east')); ns = side in ('north', 'south')
        h = min(h, (r[3] - r[1] if ns else r[2] - r[0]) - 1); s.mass(p, r, y, h, k, solid=True)
        for i in range(h):
            x1, z1, x2, z2 = s.rect(r, k, i); lo, hi = (x1, x2) if ns else (z1, z2); e = {'north': z1, 'south': z2, 'west': x1, 'east': x2}[side]
            for q in range(lo, hi + 1):
                tone = s.STAIR if i % 3 != 1 else s.BAND_STAIR
                p.set(*((q, y + i, e) if ns else (e, y + i, q)), s.st(tone, OPP[side]))

    def seal(s, p, r, y):
        """Ring-cut floor of the council chamber, laid flush in a flat roof, with a round eye of blue glass."""
        x1, z1, x2, z2 = r; cx, cz = (x1 + x2) / 2, (z1 + z2) / 2; rad = (min(x2 - x1, z2 - z1)) / 2
        if rad < 3: return
        for x in range(x1, x2 + 1):
            for z in range(z1, z2 + 1):
                d = ((x - cx) ** 2 + (z - cz) ** 2) ** .5
                if d <= rad + .3: p.set(x, y, z, 'minecraft:light_blue_stained_glass' if d < 1.3 else s.ring_tone(int(rad + .3 - d)))

    def steps(s, p, r, y, m, h=2):
        t, y2 = super().steps(p, r, y, m, h); s.seal(p, t, y2 - 1); return t, y2

    def r_civic(s, p, r, y, n):
        if n < 5: return super().r_civic(p, r, y, n)
        s.palace(p, r, y, s.tall(r, 11))                               # the great disc takes the whole front

    def bunker(s, p, r, y):
        """Truncated pyramid with one steep stair, like the tribune."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; h = min(3, (min(x2 - x1, z2 - z1) + 1) // 3); s.mass(p, r, y, h, (1, s.KEEP, 1, 1), solid=True)
        s.seal(p, (x1 + h, z1 + h, x2 - h, z2), y + h - 1)
        for i in range(h):
            for x in (c - 1, c, c + 1): p.set(x, y + i, z1 + i, s.st(s.STAIR2, 'south'))
            for x in (c - 2, c + 2):
                if x1 + i <= x <= x2 - i: p.set(x, y + i, z1 + i, s.TRIM)

    def disc(s, p, x, cy, z, rad, eye=1.5):
        """Concentric rings of contrasting stone set in an upright face at z, one step deeper inside the rim, around a deep eye."""
        for a in range(-rad, rad + 1):
            for b in range(-rad, rad + 1):
                d = (a * a + b * b) ** .5
                if d > rad + .4: continue
                j = int(rad + .4 - d); deep = 2 if d < eye else min(1, j); n = s.DARK if d < eye else s.ring_tone(j + 1)
                for k in range(deep): p.set(x + a, cy + b, z + k, AIR)
                p.set(x + a, cy + b, z + deep, n)

    def palace(s, p, r, y, h):
        """Upright monolith carrying the great disc, split above it by the slot of light."""
        x1, z1, x2, z2 = r; c = (x1 + x2) // 2; wide = min((x2 - x1) // 2 - 1, 7); k = (s.KEEP,) * 4 if wide >= 4 else (s.KEEP, s.KEEP, 5, 5)
        if wide >= 4: h = max(h, 2 * wide + 1)
        s.mass(p, r, y, h, k, solid=True); a, _, b, _ = s.rect(r, k, h - 1); rad = min((b - a) // 2, (h - 1) // 2); t = y + h
        for q, e in ((a, c - 1), (c + 1, b)):
            p.fill(q, t, z1, e, t, z2, s.WALL); p.fill(q, t + 1, z1, e, t + 1, z2, s.FOOT)
        for x in (a, b): p.fill(x, t + 2, z1, x, t + 2, z2, s.WALL)
        if rad >= 3:
            cy = y + rad; s.disc(p, c, cy, z1, rad); lo = cy + rad
        else: lo = y + 1
        for i in range(lo, t + 2): p.set(c, i, z1, AIR); p.set(c, i, z1 + 1, s.DARK) if i < t else p.fill(c, i, z1, c, i, z2, AIR)

    def portal(s, p, x, z, n, small=False):
        """Door at the heart of half rings; one more ring with every level."""
        room = min(x, p.sx - 1 - x) if s.w is None else (s.w - 1) // 2
        if room < 8: room = min(room, 4)                               # small fronts keep a small gate
        rad = 2 if small else min(1 + n, 6, room - 1); cy = 3; front = z - 1 if z >= 1 and rad > 3 else z
        for a in range(-rad, rad + 1):
            for y in range(2, cy + rad + 1):
                d = (a * a + max(0, y - cy) ** 2) ** .5
                if d > rad + .4: continue
                j = int(rad + .4 - d); n1 = s.ring_tone(j); hole = d < 1.2 and y < 5
                face = front if j == 0 else z if rad - j > 1 and not hole else z + 1
                for q in range(front, z + 2): p.set(x + a, y, q, AIR if q < face else s.DARK if hole else n1)
        for y in range(5, cy + rad + 1):                               # the slot of light over the door
            for q in range(front, z + 1): p.set(x, y, q, AIR)
            p.set(x, y, z + 1, 'minecraft:orange_stained_glass' if y < 7 and not small else s.DARK)
        p.door(x, 2, z + 1, 'south', s.WOOD)
        if z + 2 < p.sz: p.fill(x, 2, z + 2, x, 3, z + 2, AIR)
        if n >= 2 and not small and room >= rad + 3:
            for a in (-rad - 2, rad + 2): s.flag(p, x + a, 6, z)

    def free(s, p, x, y, z): return 0 <= x < p.sx and 0 <= z < p.sz and re.search('air$|substitution', p.b.get((x, y, z), SUB))

    def palm(s, p, x, z, h):
        cells = [(x, h, z)] + [(x + a * k, h - (k > 1), z + b * k) for a, b in DIR.values() for k in (1, 2)]
        if not all(s.free(p, x, y, z) for y in range(2, h)): return
        p.set(x, 1, z, colony_huts.SOIL); p.fill(x, 2, z, x, h - 1, z, s.TRUNK)
        for c in cells:
            if s.free(p, *c): p.set(*c, s.LEAF)

    def hall(s, p, r, n, *a, **k):
        x1, z1, x2, z2 = r; s.w = x2 - x1 + 1; out = super().hall(p, r, n, *a, **k); c = (x1 + x2) // 2; wide = s.w >= 23; s.w = None
        if n >= 3 and wide and z1 >= 4:                                # water shown in the open, on both sides of the walk
            for lo, hi in ((x1 + 1, c - 4), (c + 4, x2 - 1)):
                p.fill(lo, 1, 0, hi, 1, 2, s.WALL); p.fill(lo + 1, 1, 1, hi - 1, 1, 1, s.WATER)
                for x in (lo, hi): s.palm(p, x, 1, 5 + n // 2) if n >= 4 else p.set(x, 2, 1, s.BUSH)
        return out

    def terrace(s, p, r, y, r2):
        super().terrace(p, r, y, r2); c = (r[0] + r[2]) // 2           # hanging garden along the edge of the terrace
        for x in range(r2[0] + 1, r2[2]):
            if abs(x - c) > 2 and x % 2 and s.free(p, x, y, r[1]): p.set(x, y, r[1], s.BUSH)


def houses():
    """The styles above, then one module per House: tools/colony_house_<house>.py with a STYLES tuple."""
    import glob, importlib
    sys.modules.setdefault('colony_styles', sys.modules[__name__])
    found = [AtreidesArrakis, MuadDib, AtreidesCaladan]
    for f in sorted(glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'colony_house_*.py'))):
        found += importlib.import_module(os.path.basename(f)[:-3]).STYLES
    return {h.id: h for h in found}


if __name__ == '__main__':
    errors = 0
    for hid, H in houses().items():
        if len(sys.argv) > 2 and sys.argv[2] != hid: continue
        h = H(); out = f'{sys.argv[1]}/{hid}'; os.makedirs(out, exist_ok=True); n = 0
        for f, levels in H.HUTS:
            size = set()
            for lv in range(1, levels + 1) if levels else (0,):              # 0 = a file without level: gallery, camp
                p = f(h, lv); size.add((p.sx, p.sz, p.anchor)); bad = check(p, lv)
                for b in bad: print('ERROR', p.path, lv, b)
                errors += len(bad); write(p, lv, h.name, out); n += 1
                print(p.path, lv, (p.sx, p.sy, p.sz), sum(1 for b in p.b.values() if not re.search('air$|substitution', b)), 'blocks')
            if len(size) > 1: errors += 1; print('ERROR footprint moves', size)
        json.dump({'version': '1', 'pack-format': '1', 'name': h.name, 'desc': h.desc, 'authors': ['Arrakis Colonies'], 'mods': ['structurize', 'minecolonies', 'dunemm', 'create', 'createdeco'], 'icon': f'{hid}.png'}, open(f'{out}/pack.json', 'w'), indent=2)
        print(hid, n, 'files', errors, 'errors')
    sys.exit(bool(errors))
