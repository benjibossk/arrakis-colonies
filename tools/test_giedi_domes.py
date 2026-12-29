"""The black domes of Giedi Prime, put together the way the game does from the saved .nbt and JSON: the jigsaw pieces fit
and give back the design, nothing to take, nothing dark enough to spawn in under a roof, the causeway has its three bands
and two slots. Each check is then given a defect it must notice.
Usage: python -X utf8 tools/test_giedi_domes.py"""
import gzip, json, os, sys, tempfile
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtlib
import place_giedi_domes as G

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data', 'dune')
STEP = {'north': (0, -1), 'south': (0, 1), 'west': (-1, 0), 'east': (1, 0)}
LOOT = ('chest', 'barrel', 'spawner', 'shulker', 'beacon', 'hopper', 'dispenser', 'dropper', 'furnace', 'vault', 'brewing')
OPEN = ('minecraft:air', 'minecraft:light[', 'createdeco:industrial_iron_bars', 'minecraft:end_rod', 'minecraft:campfire')
SHINE = ('minecraft:light[', 'minecraft:sea_lantern', 'minecraft:campfire', 'minecraft:end_rod')


def read_json(path): return json.load(open(os.path.join(DATA, path), encoding='utf8'))


def template(location):
    """(blocks, jigsaws, size) of a saved piece; a jigsaw counts as what it leaves behind."""
    f = nbtlib.load(os.path.join(DATA, 'structure', location.split(':')[1] + '.nbt'))
    assert not f.get('entities'), f'{location}: entities'
    names = []
    for p in f['palette']:
        props = ','.join(f'{k}={v}' for k, v in p.get('Properties', {}).items())
        names.append(str(p['Name']) + (f'[{props}]' if props else ''))
        assert not any(w in str(p['Name']) for w in LOOT), f'{location}: something to take, {p["Name"]}'
    blocks, jigsaws = {}, []
    for b in f['blocks']:
        at = tuple(int(v) for v in b['pos']); s = names[int(b['state'])]
        if s.startswith('minecraft:jigsaw'):
            n = {k: str(v) for k, v in b['nbt'].items()}
            jigsaws.append((at, s.split('orientation=')[1].split('_')[0], n))
            s = n['final_state']
        blocks[at] = s
    return blocks, jigsaws, tuple(int(v) for v in f['size'])


def assemble(size):
    """The pieces as JigsawPlacement joins them, in the coordinates of the start piece."""
    name = f'giedi_dome_{size}'
    st = read_json(f'worldgen/structure/{name}.json')
    def pool(p): return read_json(f'worldgen/template_pool/{p.split(":")[1]}.json')['elements'][0]['element']['location']
    blocks, jigsaws, dim = template(pool(st['start_pool']))
    world = dict(blocks); boxes = [((0, 0, 0), dim)]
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
            cb, cj, cdim = template(pool(n['pool']))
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
            todo.append((cb, cj, o, cdim, depth + 1))
    assert len(boxes) == len(G.PIECES[size]), f'{name}: {len(boxes)} pieces placed, {len(G.PIECES[size])} built'
    return world


def same_as_design(size, world):
    """World keys moved back to design coordinates (y = 0 the top block of the plain)."""
    design = G.build(size)
    lo = [min(k[i] for k in design) for i in range(3)]
    low = [min(k[i] for k in world) for i in range(3)]
    moved = {tuple(k[i] - low[i] + lo[i] for i in range(3)): s for k, s in world.items()}
    wrong = [k for k in set(moved) | set(design) if moved.get(k) != design.get(k)]
    assert not wrong, f'{size}: the pieces do not give back the design, {len(wrong)} blocks, first {min(wrong)}'
    st = read_json(f'worldgen/structure/giedi_dome_{size}.json')
    assert st['start_height']['absolute'] == lo[1] == -G.DEPTH, f'{size}: the plain of the design is not the plain of the world'
    return moved


def dark(blocks):
    """Cells under a roof that no light reaches: there a monster could appear (Giedi: block light 0)."""
    def see_through(k):
        s = blocks.get(k)
        return k[1] >= 1 if s is None else s.startswith(OPEN)
    xs, ys, zs = ([k[i] for k in blocks] for i in range(3))
    box = ((min(xs) - 1, max(xs) + 1), (1, max(ys) + 1), (min(zs) - 1, max(zs) + 1))
    light = {k: 15 for k, s in blocks.items() if s.startswith(SHINE)}
    todo = {level: [] for level in range(16)}; todo[15] = list(light)
    for level in range(15, 1, -1):
        for x, y, z in todo[level]:
            for k in ((x + 1, y, z), (x - 1, y, z), (x, y + 1, z), (x, y - 1, z), (x, y, z + 1), (x, y, z - 1)):
                if all(a <= v <= b for v, (a, b) in zip(k, box)) and see_through(k) and light.get(k, 0) < level - 1:
                    light[k] = level - 1; todo[level - 1].append(k)
    roof = {}
    for (x, y, z), s in blocks.items():
        if not s.startswith(OPEN): roof[x, z] = max(y, roof.get((x, z), 0))
    return [(x, y, z) for (x, z), top in roof.items() for y in range(1, top) if see_through((x, y, z)) and not light.get((x, y, z))]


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


def fails(check, *a):
    try: check(*a)
    except AssertionError: return True
    return False


if __name__ == '__main__':
    for size in G.DOMES:
        world = same_as_design(size, assemble(size))
        unlit = dark(world)
        assert not unlit, f'{size}: {len(unlit)} dark cells under a roof, first {sorted(unlit)[:3]}'
        placement(size)
        print(f'{size}: {len(G.PIECES[size])} pieces, {len(world)} blocks, lit everywhere under its roof')
    large = same_as_design('large', assemble('large'))
    causeway(large, 3, G.DOMES['large']['end'])
    with tempfile.TemporaryDirectory() as out:
        for size in G.DOMES:
            G.save(size, out)
        for f in os.listdir(out):
            a, b = (open(os.path.join(d, f), 'rb').read() for d in (out, os.path.join(DATA, 'structure')))
            assert gzip.decompress(a) == gzip.decompress(b), f'{f} is not what tools/place_giedi_domes.py writes'
    # the defects
    assert dark({k: s for k, s in large.items() if not s.startswith('minecraft:light[')}), 'no light: not noticed'
    assert fails(causeway, {**large, (3, 2, 60): 'minecraft:black_concrete'}, 3, 105), 'filled slot: not noticed'
    assert fails(causeway, {**large, (6, 1, 60): 'minecraft:smooth_stone'}, 3, 105), 'pale joint: not noticed'
    assert fails(same_as_design, 'large', {**large, (0, 40, 0): 'minecraft:stone'}), 'stray block: not noticed'
    real = G.PIECES['large']
    G.PIECES['large'] = {**real, 'extra': (0, 0, 0, 0)}
    assert fails(assemble, 'large'), 'a missing piece: not noticed'
    G.PIECES['large'] = real
    print('test_giedi_domes: ok (5 defects noticed)')
