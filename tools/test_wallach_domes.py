"""The Wallach domes on uneven ground (tools/footing.py): rock goes down under the rim for the low side, the hill is cut
back above, the porch has a flight down, and the worldgen shapes nothing. Usage: python -X utf8 tools/test_wallach_domes.py"""
import json, os, sys
import test_waterworks as T, footing, place_wallach_domes as P
from voxkit import AIR

v = P.build()
with open(os.path.join(T.KJS, 'data', 'dune', 'worldgen', 'structure', 'wallach_domes.json')) as f: conf = json.load(f)
door, foot = (0, 1, P.FRONT), (0, -14, P.FRONT + 16)


def seated(b, c=conf): return footing.seated(b, v.floor, door, foot, c, T)


bad = seated(v.b)
if footing.trench(v.b, P.FRONT): bad.append('a pit is cut before the porch')
if not footing.trench({**v.b, (0, -3, P.FRONT + 5): AIR}, P.FRONT): bad.append('the test does not notice: a pit')
rim_low = {k: s for k, s in v.b.items() if k[1] >= -1 or (k[0], k[2]) in v.floor and s == AIR}     # the foot taken away
uncut = {k: s for k, s in v.b.items() if not (k[1] > 0 and s == AIR)}
no_flight = {k: s for k, s in v.b.items() if not (k[2] > P.FRONT and abs(k[0]) <= 2)}
box = {k: s for k, s in v.b.items() if (k[0], k[2]) in v.floor}
xs, zs = [x for x, z in v.floor], [z for x, z in v.floor]
for x in range(min(xs) - 4, max(xs) + 5):
    for z in range(min(zs) - 4, max(zs) + 5):
        if (x, z) not in v.floor:
            for y in range(-16, 0): box[(x, y, z)] = 'minecraft:bedrock'
defects = (('no footing', seated(rim_low), 'floats'), ('hill not cut', seated(uncut), 'stay inside'),
           ('no flight', seated(no_flight), 'no way up'), ('a square plinth', seated(box), 'a box'),
           ('a beard', seated(v.b, dict(conf, terrain_adaptation='beard_box')), 'shapes the ground'),
           ('the old start height', seated(v.b, dict(conf, start_height={'absolute': -1})), 'ground level'))
for label, got, word in defects:
    hit = [m for m in got if word in m]
    print(f'  defect "{label}": ' + (f'caught ({hit[0][:70]})' if hit else 'NOT CAUGHT'))
    if not hit: bad.append(f'the test does not notice: {label}')
for m in bad: print('FAIL', m)
print('wallach domes seat:', 'ok' if not bad else 'WRONG')
sys.exit(bool(bad))
