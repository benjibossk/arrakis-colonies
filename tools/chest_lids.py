"""A chest does not open when a full block sits on it: such a chest becomes a barrel, which always opens.
structlib.py calls lids() on each building it saves; run alone, this file mends the .nbt files already made:
  python tools/chest_lids.py [structure folder]
"""
import glob, os, re, sys
CHEST = re.compile(r'^minecraft:(trapped_)?chest(\[|$)')
# what lets the lid of a chest open
FREE = re.compile('air|slab|stairs|chest|barrel|carpet|lantern|torch|glass|pane|trapdoor|candle|sign|button|lever|water|_wall|fence|chain|leaves|pot|head|skull|banner|rod|globe|plate|ladder')


def shut(above):
    return bool(above) and not FREE.search(above.split('[')[0])


def lids(blocks):
    """blocks: {(x, y, z): state}. Changes the shut chests in place and gives their places."""
    out = []
    for (x, y, z), st in list(blocks.items()):
        if CHEST.match(st) and shut(blocks.get((x, y + 1, z))):
            facing = re.search('facing=(\\w+)', st)
            blocks[(x, y, z)] = f"minecraft:barrel[facing={facing.group(1) if facing else 'up'},open=false]"
            out.append((x, y, z))
    return out


def mend(path):
    import nbtlib
    from nbtlib import Compound, Int, String
    f = nbtlib.load(path)
    if 'palette' not in f: return []
    pal = f['palette']; at = {tuple(int(v) for v in b['pos']): b for b in f['blocks']}
    states = {}
    for p, b in at.items():
        q = pal[int(b['state'])]
        states[p] = str(q['Name']) + '[' + ','.join(f'{k}={v}' for k, v in q.get('Properties', {}).items()) + ']'
    done = lids(states)
    for p in done:
        facing = re.search('facing=(\\w+)', states[p]).group(1)
        new = Compound({'Name': String('minecraft:barrel'), 'Properties': Compound({'facing': String(facing), 'open': String('false')})})
        if new not in pal: pal.append(new)
        at[p]['state'] = Int(list(pal).index(new))
        if 'nbt' in at[p] and 'id' in at[p]['nbt']: at[p]['nbt']['id'] = String('minecraft:barrel')
    if done: f.save(path)
    return done


if __name__ == '__main__':
    root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'server', 'kubejs', 'data')
    for path in sorted(glob.glob(root + '/**/*.nbt', recursive=True)):
        done = mend(path)
        if done: print(os.path.basename(path), done)
