# The two ships the battle of Rakis puts on its field (dune_rakis_decor.js): the existing troop transport turned
# to face the depot and the existing no-ship, both with nothing left that a player could use or take.
#   python tools/gen_rakis_decor_ships.py [--check]      to run again after either source changes
import gzip, os, sys
import nbtrw

HERE = os.path.dirname(os.path.abspath(__file__))
STRUCTURES = os.path.join(HERE, '..', 'server', 'kubejs', 'data', 'dune', 'structure')
# name of the copy: (source, half turn so that the bow faces south)
# the field was laid out for the first troop transport, 25 x 18 x 41: the larger one of today would not fit its aprons
COPIES = {'rakis_apron_transport': ('block_troop_transport_v1', True), 'rakis_apron_noship': ('no_ship', False)}
OPPOSITE = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}
# beds, seats and doors leave a hole, anything that holds or turns becomes plain plate
HOLES = ('_bed', '_seat', 'cushion', '_door')
PLATE = ('chest', 'barrel', 'item_vault', 'fluid_tank', 'mechanical_pump', 'gearbox', 'flywheel', 'encased_fan',
         'nixie_tube', 'display_board')
PLAIN = 'create:industrial_iron_block'
AIR = 'minecraft:air'


def load(path):
    with open(path, 'rb') as f:
        b = f.read()
    return nbtrw.load(gzip.decompress(b))


def turn(props):
    out = {}
    for key, (kind, value) in props.items():
        if key == 'facing':
            value = OPPOSITE.get(value, value)
        elif key == 'rotation':
            value = str((int(value) + 8) % 16)
        out[OPPOSITE.get(key, key)] = [kind, value]
    return out


def copy_of(source, half_turn):
    root = load(os.path.join(STRUCTURES, source + '.nbt'))
    size = root['size'][1][1]
    old = root['palette'][1][1]
    palette, seen, blocks = [], {}, []

    def state(name, props):
        key = (name, tuple(sorted((k, v[1]) for k, v in props.items())))
        if key not in seen:
            seen[key] = len(palette)
            entry = {'Name': [8, name]}
            if props:
                entry['Properties'] = [10, props]
            palette.append(entry)
        return seen[key]

    for block in root['blocks'][1][1]:
        x, y, z = block['pos'][1][1]
        entry = old[block['state'][1]]
        name, props = entry['Name'][1], entry.get('Properties', [10, {}])[1]
        if name.endswith(HOLES):
            name, props = AIR, {}
        elif name.split(':')[1] in PLATE or ('nbt' in block and name != 'dune:glowglobe'):
            name, props = PLAIN, {}
        if half_turn:
            x, z, props = size[0] - 1 - x, size[2] - 1 - z, turn(props)
        blocks.append({'pos': [9, (3, [x, y, z])], 'state': [3, state(name, props)]})
    root['palette'] = [9, (10, palette)]
    root['blocks'] = [9, (10, blocks)]
    root['entities'] = [9, (10, [])]
    return root


def main():
    check = '--check' in sys.argv
    stale = []
    for name, (source, half_turn) in COPIES.items():
        out = os.path.join(STRUCTURES, name + '.nbt')
        want = nbtrw.dump(copy_of(source, half_turn))
        if os.path.exists(out) and nbtrw.dump(load(out)) == want:
            continue
        stale.append(name)
        if not check:
            with open(out, 'wb') as f:
                f.write(gzip.compress(want, 6, mtime=0))
    if check and stale:
        sys.exit('out of date: ' + ', '.join(stale))
    print('ok' if check else 'written: %s' % (', '.join(stale) or 'nothing'))


if __name__ == '__main__':
    main()
