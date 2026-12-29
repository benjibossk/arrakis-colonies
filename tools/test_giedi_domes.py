"""The black domes of Giedi Prime, put together the way the game does from the saved .nbt and JSON: the jigsaw pieces fit
and give back the design, the shell is untouched but for the postern, the chests are those listed and can be opened, one
can walk from the causeway to every room, chest and person, nothing dark enough to spawn in under a roof, the causeway has
its three bands and two slots. Each check is then given a defect it must notice.
Usage: python -X utf8 tools/test_giedi_domes.py"""
import gzip, json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtlib
import place_giedi_domes as G
import place_giedi_domes_inside as I
from chest_lids import shut

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune')
STEP = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
# written here on purpose, not read from the generator: what the two domes hold, and who stands where
CHESTS = {'large': {(-32, 1, -69): 'harkonnen', (32, 1, -34): 'harkonnen', (32, 1, -31): 'harkonnen', (-4, 1, -84): 'harkonnen_capitaine'},
          'small': {(0, 1, -39): 'giedi_usine'}}
PEOPLE = {'large': {'harkonnen_g': 10, 'harkonnen_chef': 1, 'gdm_cook': 1},
          'small': {'gdm_cook': 1, 'gdm_builder': 1, 'gdm_smelter': 1, 'gdm_concretemixer': 1}}
# (x, height of the feet, z): a place in each room, and the plain beside the causeway the walk starts from
ROOMS = {'large': {'gate room': (-10, 1, -21), 'drill court': (0, 1, -50), 'gallery west': (-23, 7, -50), 'gallery east': (23, 7, -50),
                   'gallery north': (0, 7, -71), 'dormitory': (-28, 1, -38), 'canteen': (-28, 1, -58), 'armoury': (30, 1, -38),
                   'cells': (28, 1, -58), 'pay office': (0, 1, -77)},
         'small': {'gate room': (0, 1, -18), 'store': (0, 1, -28)}}
START = {'large': (12, 1, 60), 'small': (12, 1, 4)}
POSTERN = {'large': -15, 'small': -9}
NO_BODY = ('minecraft:air', 'minecraft:light[', 'minecraft:ladder', 'minecraft:lever', 'minecraft:polished_blackstone_button',
           'minecraft:white_banner', 'minecraft:end_rod', 'minecraft:chain')
LOOT = ('chest', 'barrel', 'spawner', 'shulker', 'beacon', 'hopper', 'dispenser', 'dropper', 'furnace', 'vault', 'brewing')
OPEN = ('minecraft:air', 'minecraft:light[', 'createdeco:industrial_iron_bars', 'createdeco:industrial_iron_door', 'createdeco:locked_industrial_iron_door', 'minecraft:end_rod',
        'minecraft:campfire', 'minecraft:soul_lantern', 'minecraft:chain', 'minecraft:ladder', 'minecraft:lever', 'minecraft:polished_blackstone_button', 'minecraft:dark_oak_button')
SHINE = {'minecraft:sea_lantern': 15, 'minecraft:pearlescent_froglight': 15, 'minecraft:campfire': 15, 'minecraft:end_rod': 14, 'minecraft:soul_lantern': 10}


def read_json(path): return json.load(open(os.path.join(DATA, path), encoding='utf8'))


def template(location):
    """(blocks, jigsaws, size, loot tables, markers) of a saved piece; a jigsaw counts as what it leaves behind."""
    f = nbtlib.load(os.path.join(DATA, 'structure', location.split(':')[1] + '.nbt'))
    names = []
    for p in f['palette']:
        props = ','.join(f'{k}={v}' for k, v in p.get('Properties', {}).items())
        names.append(str(p['Name']) + (f'[{props}]' if props else ''))
        assert str(p['Name']) == 'minecraft:chest' or not any(w in str(p['Name']) for w in LOOT), f'{location}: something to take, {p["Name"]}'
    blocks, jigsaws, loot = {}, [], {}
    for b in f['blocks']:
        at = tuple(int(v) for v in b['pos']); s = names[int(b['state'])]
        if s.startswith('minecraft:jigsaw'):
            n = {k: str(v) for k, v in b['nbt'].items()}
            jigsaws.append((at, s.split('orientation=')[1].split('_')[0], n))
            s = n['final_state']
        elif s.startswith('minecraft:chest'):
            loot[at] = str(b['nbt']['LootTable']).split('/')[-1]
        blocks[at] = s
    marks = []
    for e in f['entities']:
        if str(e['nbt']['id']) == 'minecraft:item_display':          # the arms on the racks: looked at, never taken
            assert str(e['nbt']['item']['id']).startswith('dune:fusil_'), f'{location}: {e["nbt"]["item"]["id"]} on a rack'
            continue
        assert str(e['nbt']['id']) == 'minecraft:marker', f'{location}: an entity that is not a marker'
        marks.append((tuple(int(v) for v in e['blockPos']), tuple(str(v) for v in e['nbt']['Tags'])))
    supported(location, blocks)
    return blocks, jigsaws, tuple(int(v) for v in f['size']), loot, marks


def full(s):
    """A full face on every side: what a button, a lever or a ladder can hang on."""
    return bool(s) and not s.startswith(OPEN) and not any(w in s.split('[')[0] for w in ('_slab', '_stairs', '_fence', '_wall', 'chest', 'banner'))


def supported(location, blocks):
    """Inside one piece: the game places them one after the other, a support in the next piece may come too late."""
    for (x, y, z), s in blocks.items():
        name = s.split('[')[0]
        below = blocks.get((x, y - 1, z))
        if name in ('minecraft:ladder', 'minecraft:lever', 'minecraft:polished_blackstone_button'):
            dx, dz = STEP[s.split('facing=')[1].split(',')[0].rstrip(']')]
            assert full(blocks.get((x - dx, y, z - dz))), f'{location}: {name} without its support at {(x, y, z)}'
        elif name in ('minecraft:white_banner', 'minecraft:soul_lantern', 'minecraft:chest') or 'half=lower' in s and '_door' in name:
            assert full(below) or bool(below) and ('type=top' in below or name == 'minecraft:chest'), f'{location}: {name} on nothing at {(x, y, z)}'


def assemble(size):
    """The pieces as JigsawPlacement joins them, in the coordinates of the start piece."""
    name = f'giedi_dome_{size}'
    st = read_json(f'worldgen/structure/{name}.json')
    def pool(p): return read_json(f'worldgen/template_pool/{p.split(":")[1]}.json')['elements'][0]['element']['location']
    blocks, jigsaws, dim, loot, marks = template(pool(st['start_pool']))
    world, loots, people = dict(blocks), dict(loot), list(marks); boxes = [((0, 0, 0), dim)]
    mid = (dim[0] // 2, dim[2] // 2); reach = st['max_distance_from_center']
    assert st['terrain_adaptation'] == 'none' and reach <= 128, 'reach'
    todo = [(blocks, jigsaws, (0, 0, 0), dim, 0)]
    while todo:
        _, joints, at, dim, depth = todo.pop(0)
        for pos, face, n in joints:
            if n['pool'] == 'minecraft:empty': continue
            assert depth < st['size'], f'{name}: the chain is deeper than "size" {st["size"]}'
            front = (at[0] + pos[0] + STEP[face][0], at[1] + pos[1], at[2] + pos[2] + STEP[face][1])
            assert not all(at[i] <= front[i] < at[i] + dim[i] for i in range(3)), f'{name}: a joint looks into its own piece {n["pool"]}'
            cb, cj, cdim, cl, cm = template(pool(n['pool']))
            back = {'north': 'south', 'south': 'north', 'west': 'east', 'east': 'west'}[face]
            q = [p for p, f, m in cj if f == back and m['name'] == n['target']]
            assert len(q) == 1, f'{name}: {n["pool"]} has no joint to answer {n["target"]}'
            o = tuple(front[i] - q[0][i] for i in range(3))
            assert max(cdim[0], cdim[2]) <= 48, f'{n["pool"]}: wider than 48'
            for bo, bd in boxes:
                assert not all(o[i] < bo[i] + bd[i] and bo[i] < o[i] + cdim[i] for i in range(3)), f'{name}: {n["pool"]} overlaps a piece'
            assert mid[0] - reach <= o[0] and o[0] + cdim[0] <= mid[0] + reach + 1 and mid[1] - reach <= o[2] \
                and o[2] + cdim[2] <= mid[1] + reach + 1, f'{name}: {n["pool"]} beyond max_distance_from_center'
            boxes.append((o, cdim))
            world.update({(o[0] + x, o[1] + y, o[2] + z): s for (x, y, z), s in cb.items()})
            loots.update({(o[0] + x, o[1] + y, o[2] + z): v for (x, y, z), v in cl.items()})
            people += [((o[0] + x, o[1] + y, o[2] + z), tags) for (x, y, z), tags in cm]
            todo.append((cb, cj, o, cdim, depth + 1))
    assert len(boxes) == len(G.PIECES[size]), f'{name}: {len(boxes)} pieces placed, {len(G.PIECES[size])} built'
    return world, loots, people


def same_as_design(size, assembled):
    """World keys moved back to design coordinates (y = 0 the top block of the plain)."""
    world, loots, people = assembled
    design = G.build(size)
    lo = [min(k[i] for k in design) for i in range(3)]
    low = [min(k[i] for k in world) for i in range(3)]
    def back(k): return tuple(k[i] - low[i] + lo[i] for i in range(3))
    moved = {back(k): s for k, s in world.items()}
    wrong = [k for k in set(moved) | set(design) if moved.get(k) != design.get(k)]
    assert not wrong, f'{size}: the pieces do not give back the design, {len(wrong)} blocks, first {min(wrong)}'
    st = read_json(f'worldgen/structure/giedi_dome_{size}.json')
    assert st['start_height']['absolute'] == lo[1] == -G.DEPTH, f'{size}: the plain of the design is not the plain of the world'
    return moved, {back(k): v for k, v in loots.items()}, [(back(k), tags) for k, tags in people]


def dark(blocks):
    """Cells under a roof that no light reaches: there a monster could appear (Giedi: block light 0)."""
    def see_through(k):
        s = blocks.get(k)
        return k[1] >= 1 if s is None else s.startswith(OPEN)
    xs, ys, zs = ([k[i] for k in blocks] for i in range(3))
    box = ((min(xs) - 1, max(xs) + 1), (1, max(ys) + 1), (min(zs) - 1, max(zs) + 1))
    light = {k: SHINE[s.split('[')[0]] for k, s in blocks.items() if s.split('[')[0] in SHINE}
    light.update({k: int(s.split('level=')[1].split(',')[0]) for k, s in blocks.items() if s.startswith('minecraft:light[')})
    todo = {level: [] for level in range(16)}
    for k, level in light.items(): todo[level].append(k)
    for level in range(15, 1, -1):
        for x, y, z in todo[level]:
            for k in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
                if all(a <= v <= b for v, (a, b) in zip(k, box)) and see_through(k) and light.get(k, 0) < level - 1:
                    light[k] = level - 1; todo[level - 1].append(k)
    roof = {}
    for (x, y, z), s in blocks.items():
        if not s.startswith(OPEN): roof[x, z] = max(y, roof.get((x, z), 0))
    return [(x, y, z) for (x, z), top in roof.items() for y in range(1, top) if see_through((x, y, z)) and not light.get((x, y, z))]


def chests(size, world, loots):
    have = {k: s for k, s in world.items() if s.startswith('minecraft:chest')}
    assert loots == CHESTS[size] and set(have) == set(loots), f'{size}: chests {loots}'
    for (x, y, z) in have:
        above = world.get((x, y + 1, z))
        assert not shut(above and above.split('[')[0]), f'{size}: chest shut by {above} at {(x, y, z)}'


def halves(world, x, y, z):
    """The half blocks a body cannot be in, of the cell at height y."""
    s = world.get((x, y, z))
    if s is None: return (0, 1) if y <= 0 else ()
    name = s.split('[')[0]
    if s.startswith(NO_BODY) or name.endswith('_door'): return ()          # doors: see doors()
    if name.endswith('_slab'): return (1,) if 'type=top' in s else (0,) if 'type=bottom' in s else (0, 1)
    if name.endswith('_stairs'): return (0,)
    if name.endswith(('_fence', '_wall')) or name == 'minecraft:campfire': return (0, 1, 2)
    return (0, 1)


def stands(world, x, h, z):
    """Can a player be with the feet at h half blocks in this column? (two blocks of room, something underfoot)"""
    def taken(k): return any(i in halves(world, x, k // 2 - j, z) for j in (0, 1) for i in [k % 2 + 2 * j])
    if any(taken(k) for k in range(h, h + 4) if not (k == h and stair(world, x, h, z))): return False
    return taken(h - 1) or stair(world, x, h, z) or ladder(world, x, h, z)


def stair(world, x, h, z):
    s = world.get((x, h // 2, z), '')
    return s if h % 2 and '_stairs' in s else ''


def ladder(world, x, h, z): return h % 2 == 0 and world.get((x, h // 2, z), '').startswith('minecraft:ladder')


def walk(size, world):
    """Every (x, half height, z) reached from the plain, by steps that can be walked both ways, and by the ladders."""
    x, y, z = START[size]
    seen = {(x, 2 * y, z)}; todo = list(seen)
    assert stands(world, x, 2 * y, z), f'{size}: nowhere to start from'
    while todo:
        x, h, z = todo.pop()
        steps = [(x, h + d, z) for d in (-2, 2) if ladder(world, x, h, z) or ladder(world, x, h + d, z)]
        for face, (dx, dz) in STEP.items():
            for d in (-2, -1, 0, 1, 2):
                if abs(d) == 2:                                            # a whole block: only stairs that way, or off a ladder
                    along = ('facing=north', 'facing=south') if dz else ('facing=east', 'facing=west')
                    st = stair(world, x, h, z) or stair(world, x + dx, h + d, z + dz)
                    if not (st and any(a in st for a in along) or ladder(world, x, h, z) or ladder(world, x + dx, h + d, z + dz)): continue
                steps.append((x + dx, h + d, z + dz))
        for k in steps:
            if k not in seen and abs(k[0]) <= 60 and -110 <= k[2] <= 110 and 0 < k[1] < 60 and stands(world, *k):
                seen.add(k); todo.append(k)
    return seen


def wide(size, world):
    """Every room of the floor is joined to the gate room by a way two blocks wide, doors open."""
    free = lambda x, z: not halves(world, x, 1, z) and not halves(world, x, 2, z) and bool(halves(world, x, 0, z))
    two = lambda x, z: all(free(x + i, z + j) for i in (0, 1) for j in (0, 1))
    near = lambda at: {(at[0] + i, at[2] + j) for i in range(-3, 3) for j in range(-3, 3) if two(at[0] + i, at[2] + j)}
    seen = near(ROOMS[size]['gate room']); todo = list(seen)
    while todo:
        x, z = todo.pop()
        for dx, dz in STEP.values():
            k = (x + dx, z + dz)
            if k not in seen and abs(k[0]) <= 60 and -110 <= k[1] <= 0 and two(*k):
                seen.add(k); todo.append(k)
    for room, at in ROOMS[size].items():
        assert at[1] != 1 or near(at) & seen, f'{size}: no way two wide to the {room}'


def powers(world, k, s):
    """The cells a lever or a button powers: around itself and its block, and along redstone dust that touches its
    block (dust gives power to what it touches and to the block it lies on). Enough for the wiring of these rooms."""
    dx, dz = STEP[s.split('facing=')[1].split(',')[0]]
    on = (k[0] - dx, k[1], k[2] - dz)
    def around(c): return [(c[0] + i, c[1] + j, c[2] + q) for i, j, q in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]
    assert full(world.get(on)), f'a control on nothing at {k}'
    out = set(around(on)) | set(around(k))
    wire = lambda c: world.get(c, '').startswith('minecraft:redstone_wire')
    todo = [c for c in around(on) if wire(c)]; seen = set(todo)
    while todo:
        c = todo.pop()
        assert full(world.get((c[0], c[1] - 1, c[2]))), f'dust on nothing at {c}'
        out.update(around(c)); out.update(around((c[0], c[1] - 1, c[2])))
        for n in ((c[0] + i, c[1], c[2] + q) for i, q in STEP.values()):
            if n not in seen and wire(n): seen.add(n); todo.append(n)
    assert len(seen) <= 15, 'dust too long'
    return out


def doors(size, world):
    """Each leaf of each door can be opened from both sides, and one lever or button opens both leaves of a pair.
    The doors are those no hand opens: a plain createdeco iron door opens on a click and ignores its wiring."""
    leaves = [(k, s) for k, s in world.items() if '_door[' in s and 'half=lower' in s]
    assert all(s.startswith('createdeco:locked_') for _, s in leaves), f'{size}: a door a hand opens'
    controls = [(k, powers(world, k, t)) for k, t in world.items() if t.startswith(('minecraft:lever',)) or '_button[' in t]
    opens = [{(x, y, z) for (x, y, z), _ in leaves if {(x, y, z), (x, y + 1, z)} & p} for _, p in controls]
    for (x, y, z), s in leaves:
        assert 'half=upper' in world.get((x, y + 1, z), ''), f'{size}: half a door at {(x, y, z)}'
        axis = 2 if s.split('facing=')[1].split(',')[0] in ('north', 'south') else 0
        sides = {k[axis] > (x, y, z)[axis] for (k, _), got in zip(controls, opens) if (x, y, z) in got and k[axis] != (x, y, z)[axis]}
        assert sides == {True, False}, f'{size}: the door at {(x, y, z)} cannot be opened from both sides'
        twins = [(x + i, y, z + q) for i, q in STEP.values() if (x + i, y, z + q) in dict(leaves)]
        for got in opens:
            assert (x, y, z) not in got or all(t in got for t in twins), f'{size}: a control opens one leaf of the pair at {(x, y, z)}'
    zg = POSTERN[size]
    assert '_door[' in world.get((0, 1, zg), '') and len(leaves) == (9 if size == 'large' else 1), f'{size}: postern or grille missing'


def reach(size, world, loots):
    seen = walk(size, world)
    for room, (x, y, z) in ROOMS[size].items():
        assert (x, 2 * y, z) in seen, f'{size}: no way on foot to the {room} at {(x, y, z)}'
    for x, y, z in loots:
        assert any((x + dx, 2 * y, z + dz) in seen for dx, dz in STEP.values()), f'{size}: chest out of reach at {(x, y, z)}'
    return seen


def markers(size, world, people, seen):
    count = {}
    for (x, y, z), tags in people:
        tag = [t for t in tags if t != 'dune_spawn']
        assert len(tag) == 1, f'{size}: tags {tags}'
        count[tag[0]] = count.get(tag[0], 0) + 1
        assert ('dune_spawn' in tags) != tag[0].startswith('gdm_'), f'{size}: {tags}: the camps loop would eat or miss it'
        for h in (y, y + 1):
            assert world.get((x, h, z), 'minecraft:air').startswith(('minecraft:air', 'minecraft:light[')), f'{size}: {tag[0]} in a block at {(x, h, z)}'
        assert full(world.get((x, y - 1, z))), f'{size}: no floor under {tag[0]} at {(x, y, z)}'
        assert (x, 2 * y, z) in seen, f'{size}: {tag[0]} in a closed place at {(x, y, z)}'
    assert count == PEOPLE[size], f'{size}: people {count}'


def untouched(size, world):
    """Against the dome as it is without its rooms: only the hollow, its floor and the postern changed. Returns the blocks added."""
    real = I.furnish, I.lights
    I.furnish = I.lights = lambda *a: None
    bare = G.build(size)
    I.furnish, I.lights = real
    room = I.Room(dict(bare), size, G.DOMES[size])
    zg = POSTERN[size]
    hole = {(x, y, z) for x in (-1, 0, 1) for y in (0, 1, 2) for z in (zg - 2, zg - 1, zg, zg + 1)}
    hole |= {(x, y, z) for x in range(-2, 3) for y in (1, 2) for z in (-1, 0)}          # the steps up to the causeway
    moved = [k for k in set(world) | set(bare) if world.get(k) != bare.get(k)]
    out = [k for k in moved if k not in room.cells and k not in hole and not (k[1] == 0 and (k[0], k[2]) in room.columns)
           and world.get(k, '').split('[')[0] != bare.get(k, '').split('[')[0]]
    assert not out, f'{size}: the shell changed, {len(out)} blocks, first {sorted(out)[:3]}'
    return sum(1 for k in moved if not world.get(k, 'minecraft:air').startswith(('minecraft:air', 'minecraft:light[')) and k[1] > 0)


def causeway(blocks, z1, z2):
    for z in range(z1, z2 - 3):
        for x in (0, 1, 2, 4, 5):
            for s in (x, -x): assert blocks.get((s, 2, z), '').startswith(('minecraft:polished_deepslate', 'minecraft:deepslate_tiles', 'minecraft:black_concrete')), f'band broken at {(s, z)}'
        for s in (-3, 3):
            empty = [blocks.get((s, y, z), 'minecraft:air') == 'minecraft:air' for y in (1, 2)]
            assert empty[1] and (empty[0] or z % 12 == 6), f'slot filled at {(s, z)}'
    ribbed = [blocks.get((7, 1, z), '').startswith('minecraft:polished_basalt') for z in range(z1, z2)]
    assert any(ribbed) and not all(ribbed), 'no repeated ribs'
    pale = {s for (x, y, z), s in blocks.items() if z > 1 and ('smooth_stone' in s or 'andesite' in s or 'white' in s or 'light_gray' in s)}
    assert not pale, f'pale joints on the causeway: {pale}'


def placement(size):
    name = f'giedi_dome_{size}'
    set_ = read_json(f'worldgen/structure_set/{name}.json')['placement']
    foot = set_['ground']['footprint']
    assert tuple(foot[k] for k in ('width', 'depth', 'x1', 'z1', 'x2', 'z2')) == G.footprint(size), f'{name}: footprint in the set'
    zones = {z['set']: z.get('box') for z in set_['clear_of']}
    assert all(zones.values()), f'{name}: a zone without its box'
    if size == 'small': assert zones['dune:giedi_dome_large'] == list(G.footprint('large')[2:]), 'box of the large dome'


def assert_(ok): assert ok


def fails(check, *a):
    try: check(*a)
    except AssertionError: return True
    return False


if __name__ == '__main__':
    built = {}
    for size in G.DOMES:
        world, loots, people = built[size] = same_as_design(size, assemble(size))
        unlit = dark(world)
        assert not unlit, f'{size}: {len(unlit)} dark cells under a roof, first {sorted(unlit)[:3]}'
        placement(size)
        chests(size, world, loots)
        doors(size, world)
        wide(size, world)
        markers(size, world, people, reach(size, world, loots))
        added = untouched(size, world)
        print(f'{size}: {len(G.PIECES[size])} pieces, {len(world)} entries, {added} blocks added inside, lit everywhere under its roof')
    large, loots, people = built['large']
    causeway(large, 3, G.DOMES['large']['end'])
    with tempfile.TemporaryDirectory() as out:
        for size in G.DOMES:
            G.save(size, out)
        for f in os.listdir(out):
            a, b = (open(os.path.join(d, f), 'rb').read() for d in (out, os.path.join(DATA, 'structure')))
            assert gzip.decompress(a) == gzip.decompress(b), f'{f} is not what tools/place_giedi_domes.py writes'
    # the defects, put back on purpose
    air = 'minecraft:air'
    def without(start): return {k: s for k, s in large.items() if not s.startswith(start)}
    seen = walk('large', large)
    defects = {
        'no light': lambda: (assert_(not dark(without('minecraft:light['))),),
        'filled slot': lambda: causeway({**large, (3, 2, 60): 'minecraft:black_concrete'}, 3, 105),
        'pale joint': lambda: causeway({**large, (6, 1, 60): 'minecraft:smooth_stone'}, 3, 105),
        'stray block': lambda: same_as_design('large', ({**assemble('large')[0], (0, 90, 0): 'minecraft:stone'}, {}, [])),
        'block on a chest': lambda: chests('large', {**large, (32, 2, -34): 'minecraft:deepslate_tiles'}, loots),
        'one chest more': lambda: chests('large', {**large, (0, 1, -50): 'minecraft:chest[facing=south]'}, loots),
        'no lever inside the armoury': lambda: doors('large', {**large, (26, 3, -41): air, (26, 3, -38): air}),
        'one leaf of a pair unwired': lambda: doors('large', {**large, (25, 4, -39): air}),
        'a door a hand opens': lambda: doors('large', {k: v.replace('locked_', '') for k, v in large.items()}),
        'no button outside the postern': lambda: doors('large', {**large, (1, 2, -14): air}),
        'lever without its block': lambda: supported('large', {**large, (25, 3, -41): 'createdeco:industrial_iron_bars'}),
        'ladder without its column': lambda: supported('large', {**large, (-22, 3, -31): air}),
        'passage bricked up': lambda: reach('large', {**large, **{(x, y, -73): 'minecraft:deepslate_tiles' for x in range(-2, 2) for y in range(1, 5)}}, loots),
        'no steps down from the causeway': lambda: assert_((0, 6, 3) in walk('large', {**large, **{(x, y, z): air for x in range(-2, 3) for y in (1, 2) for z in (-1, 0)}})),
        'passage one wide': lambda: wide('large', {**large, **{(x, y, -73): 'minecraft:deepslate_tiles' for x in (-2, -1, 0) for y in (1, 2)}}),
        'ladders gone': lambda: reach('large', without('minecraft:ladder'), loots),
        'guard in a pillar': lambda: markers('large', {**large, (-15, 1, -21): 'minecraft:deepslate_tiles'}, people, seen),
        'worker the camps would eat': lambda: markers('large', large, [(k, v + ('dune_spawn',) if 'gdm_cook' in v else v) for k, v in people], seen),
        'hole in the shell': lambda: untouched('large', {**large, (0, G.height('large', 0, -48) // 2, -48): air}),
    }
    for what, make in defects.items():
        assert fails(make), f'{what}: not noticed'
    real = G.PIECES['large']
    G.PIECES['large'] = {**real, 'extra': (0, 0, 0, 0)}
    assert fails(assemble, 'large'), 'a missing piece: not noticed'
    G.PIECES['large'] = real
    print(f'test_giedi_domes: ok ({len(defects) + 1} defects noticed)')
