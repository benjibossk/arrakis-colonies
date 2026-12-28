"""The Giedi tram station: both flights are climbed on foot, without a jump. The catwalk stairs of createdeco face the
other way from a vanilla stair (seen in game): their `facing` is the LOW side.
Usage: python -X utf8 tools/test_giedi_tram.py"""
import sys
import test_waterworks as T, place_giedi_tram as P
from voxkit import connect, props

BACK = {'north': 'south', 'south': 'north', 'east': 'west', 'west': 'east'}


def as_walked(b):
    """The catwalk stairs as the vanilla stairs a walker meets."""
    out = {}
    for k, st in b.items():
        name, p = props(st)
        out[k] = f"minecraft:iron_stairs[facing={BACK[p['facing']]},half=bottom]" if name.endswith('catwalk_stairs') else st
    return out


def unreached(v):
    b = as_walked(T.built(v))
    mn = [min(k[i] for k in v.b) for i in range(3)]
    at = lambda x, y, z: (x - mn[0], y - mn[1], z - mn[2])
    bad = []
    for end in (-1, 1):
        foot, deck = at(12, 1, 18 * end - 15 * end), at(12, P.DECK + 1, 18 * end)
        if deck not in T.walk(b, foot, ground=1 - mn[1], jump=False): bad.append(end)
    return bad


v = P.tram()
fails = [f'platform {e}: the stairs are not walked up' for e in unreached(v)]
written = T.read('giedi_tram')
if written != T.built(P.tram()): fails.append('giedi_tram.nbt is not what tools/place_giedi_tram.py writes')
old = P.tram()
for k, st in old.b.items():
    name, p = props(st)
    if name.endswith('catwalk_stairs'): old.b[k] = f"{name}[facing={BACK[p['facing']]}]"
caught = unreached(old)
print('  defect "stairs turned as vanilla ones": ' + ('caught, both platforms' if len(caught) == 2 else f'NOT CAUGHT {caught}'))
if len(caught) != 2: fails.append('the test does not notice stairs the wrong way round')
for m in fails: print('FAIL', m)
print('OK, both flights walked up' if not fails else f'{len(fails)} failure(s)')
sys.exit(bool(fails))
