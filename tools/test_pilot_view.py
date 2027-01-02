"""The pilot of every ship sees straight ahead: no solid block in the fan of pilot_view.py, in the structures the game loads."""
import gzip, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import nbtrw
from pilot_view import PITCH, YAW, in_the_way, name

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHIPS = ROOT + '/mods-src/dune-ships/src/main/resources/data/dune_ships/dune_ships/ship'
STRUCT = ROOT + '/server/kubejs/data/dune/structure'


def blocks(structure):
    with open(f'{STRUCT}/{structure.split(":")[1]}.nbt', 'rb') as f: d = nbtrw.load(gzip.decompress(f.read()))
    pal = [p['Name'][1] for p in d['palette'][1][1]]
    return {tuple(b['pos'][1][1]): pal[b['state'][1]] for b in d['blocks'][1][1]}


def main():
    bad = 0; rays = len(YAW) * len(PITCH); files = sorted(os.listdir(SHIPS))
    # the check itself: a wall of stone stops every ray, a wall of glass none
    wall = lambda st: {(x, y, -3): st for x in range(-9, 10) for y in range(-9, 10)}
    assert sum(in_the_way(wall('minecraft:stone'), (0, 0, 0)).values()) == rays and not in_the_way(wall('minecraft:tinted_glass'), (0, 0, 0))
    for f in files:
        with open(f'{SHIPS}/{f}', encoding='utf8') as h: ship = json.load(h)
        b = blocks(ship['structure']); hit = in_the_way(b, ship['pilot_seat']); bad += bool(hit)
        if hit: print(f'FAIL {f[:-5]}: {sum(hit.values())} of {rays} rays stopped by ' + ', '.join(f'{name(b[c])} {list(c)}' for c in sorted(hit)))
    print(f'pilot view: {len(files) - bad} of {len(files)} ships see straight ahead'); sys.exit(bad > 0)


if __name__ == '__main__': main()
