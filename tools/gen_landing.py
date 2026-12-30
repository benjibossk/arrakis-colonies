"""Landing copy of a structure: same blocks, without the markers that bring guards or villagers.
A House site is a home for players of any House, so nobody may be posted there (dune_landing.js).
Run again after changing the originals. Usage: python tools/gen_landing.py [--check]"""
import gzip, os, sys
import nbtrw

DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'server/kubejs/data/dune/structure')
# landing_harkonnen (15x15) and landing_fremen (27x27) keep the first, small sietch and bunker: the originals have grown
# since, and dune_landing.js clears the ground for these sizes.
COPIES = {'ecological_station': 'landing_bene_gesserit'}


def load(path):
    b = open(path, 'rb').read()
    return nbtrw.load(gzip.decompress(b) if b[:2] == b'\x1f\x8b' else b)


stale = []
for src, dst in COPIES.items():
    root = load(os.path.join(DIR, src + '.nbt'))
    root['entities'][1] = (10, [])
    out = os.path.join(DIR, dst + '.nbt')
    if '--check' in sys.argv:
        if not os.path.exists(out) or nbtrw.dump(load(out)) != nbtrw.dump(root):
            stale.append(dst)
    else:
        with open(out, 'wb') as f:
            f.write(gzip.compress(nbtrw.dump(root), 6, mtime=0))
        print(dst)
if stale:
    sys.exit('out of date, run tools/gen_landing.py: ' + ', '.join(stale))
