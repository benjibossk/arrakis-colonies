"""The Mother School on uneven ground: rock goes down all round it for the low side, the hill is cut back above it for
the high side, and the worldgen shapes nothing. Usage: python -X utf8 tools/test_wallach_school.py"""
import json, os, sys
import test_waterworks as T, footing, place_wallach as P

AIR = 'minecraft:air'


def seated(b, conf):
    """What is wrong (generator coordinates, people stand at y = 1), as short sentences."""
    x1, x2, z1, z2 = P.PAVED
    bad = []
    rim = [(x, z) for x in range(x1, x2 + 1) for z in range(z1, z2 + 1) if x in (x1, x2) or z in (z1, z2)]
    hang = [k for k in rim if any(b.get((k[0], y, k[1]), AIR) == AIR for y in range(-12, 1))]
    if hang: bad.append(f'it floats over lower ground: {len(hang)} rim columns with no rock 12 blocks down')
    void = sum(1 for x in range(x1, x2 + 1) for z in range(z1, z2 + 1) for y in range(1, 15) if (x, y, z) not in b)
    if void: bad.append(f'the hill would stay inside: {void} cells left to the terrain')
    mn = [min(k[i] for k in b) for i in range(3)]
    t = {(x - mn[0], y - mn[1], z - mn[2]): s for (x, y, z), s in b.items()}
    door, foot = (0 - mn[0], 1 - mn[1], z2 - mn[2]), (0 - mn[0], 2 - P.DEEP - mn[1], z2 + P.DEEP - mn[2])
    if door not in T.walk(t, foot, jump=False): bad.append('no way up to the door from the low side')
    top = {}
    for (x, y, z), st in b.items():
        if y < 0 and st != AIR and not (x1 <= x <= x2 and z1 <= z <= z2): top[(x, z)] = max(y, top.get((x, z), -99))
    if len(set(top.values())) < 5 or len({z for x, z in top if x == x2 + 4}) > (z2 - z1) * .9: bad.append('the footing is a box, not broken rock')
    if conf['terrain_adaptation'] != 'none': bad.append('the worldgen shapes the ground round it')
    low = min(y for x, y, z in b)
    if conf['start_height']['absolute'] != low - 1: bad.append(f"ground level: start_height {conf['start_height']['absolute']}, lowest layer {low}")
    return bad


v = P.school()
with open(os.path.join(T.KJS, 'data', 'dune', 'worldgen', 'structure', 'wallach_school.json')) as f: conf = json.load(f)
fails = seated(v.b, conf)
if footing.trench(v.b, P.PAVED[3]): fails.append('a pit is cut before the gate')
if not footing.trench({**v.b, (0, -3, P.PAVED[3] + 5): AIR}, P.PAVED[3]): fails.append('the test does not notice: a pit')
if T.read('wallach_school') != T.built(P.school()): fails.append('wallach_school.nbt is not what tools/place_wallach.py writes')
flat = {k: s for k, s in v.b.items() if k[1] >= 0 and s != AIR}             # as it was: a floor laid on the site
steps = {k: s for k, s in v.b.items() if not (k[1] < 0 and 'stairs' in s)}
for label, got, word in (('no footing', seated(flat, conf), 'floats'), ('no cutting', seated(flat, conf), 'hill'),
                         ('no flight', seated(steps, conf), 'way up'),
                         ('a beard', seated(v.b, dict(conf, terrain_adaptation='beard_thin')), 'shapes the ground')):
    hit = [m for m in got if word in m]
    print(f'  defect "{label}": ' + (f'caught ({hit[0][:70]})' if hit else 'NOT CAUGHT'))
    if not hit: fails.append(f'the test does not notice: {label}')
for m in fails: print('FAIL', m)
print('OK' if not fails else f'{len(fails)} failure(s)')
sys.exit(bool(fails))
