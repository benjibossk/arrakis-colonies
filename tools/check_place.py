"""Checks a world structure before it goes in the game.
Usage: python -X utf8 tools/check_place.py [name[@level]...]   (default: every place; level = height where people stand at the edge, 1 if absent)
Environment: DUNE_CLIENT_DIR, to know the blocks that exist.
Looks for: unknown blocks, pieces that float, markers without a floor or headroom, markers and chests that nobody can
walk to from outside (steps of one block, stairs, ladders, doors), too large a size, markers too far from the first one."""
import glob, os, re, sys, zipfile
from collections import deque
import nbtlib
D = 'server/kubejs/data/dune/structure/'
SOFT = re.compile('air$|:light$|carpet|torch|_door|button|pressure_plate|sign|banner|rail$|grass$|fern|flower|poppy|dandelion|bush|sapling|vine|ladder|structure_void|lever|tripwire|water|coral_fan|wheat|roots|candle$|chain$')
LOW = re.compile('slab|stairs|snow$|bed$|chest|campfire|daylight|farmland|lectern|trapdoor|cauldron|composter')
KNOWN = set()
def floats(n, p, b):   # meant to float: the Navigator's tank (tools/place_rsd_tank.py), inside its own box only
    if n == 'imperial_hutment': return p[1] >= 30   # the Emperor's sphere hangs over the hutment (tools/place_emperor.py)
    return n == 'guild_house' and 44 <= p[0] <= 46 and 4 <= p[1] <= 12 and 11 <= p[2] <= 13
def known():
    if not KNOWN:
        c = os.environ['DUNE_CLIENT_DIR']
        for j in [c + '/versions/1.21.1/1.21.1.jar'] + glob.glob(c + '/mods/*.jar'):
            for n in zipfile.ZipFile(j).namelist():
                m = re.fullmatch('assets/([^/]+)/blockstates/(.+)\\.json', n)
                if m: KNOWN.add(m[1] + ':' + m[2])
    return KNOWN
def check(n):
    n, _, g = n.partition('@'); g = int(g or 1)
    f = nbtlib.load(D + n + '.nbt'); size = [int(v) for v in f['size']]; pal = [str(p['Name']) for p in f['palette']]; bad = []
    b = {tuple(int(v) for v in k['pos']): pal[int(k['state'])] for k in f['blocks']}
    if max(size[0], size[2]) > 96 or size[1] > (80 if n == 'imperial_hutment' else 60): bad.append(f'too large {size}')
    bad += [f'unknown block {p}' for p in set(pal) if p not in known() and not p.startswith(('dune:', 'kubejs:'))]
    solid = {p for p, v in b.items() if not re.search('air$|:light$|structure_void|:glowglobe$', v)}   # a glowglobe holds itself up (suspensor)
    seen = {p for p in solid if p[1] <= 1}; q = deque(seen)          # everything must hang on the ground, corners count
    near = [(i, j, k) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1) if abs(i) + abs(j) + abs(k) in (1, 2)]
    while q:
        x, y, z = q.popleft()
        for i, j, k in near:
            p = (x + i, y + j, z + k)
            if p in solid and p not in seen: seen.add(p); q.append(p)
    lost = sorted(p for p in solid - seen if not floats(n, p, b))
    if lost: bad.append(f'{len(lost)} blocks float, first {lost[:3]}')
    open_ = lambda p: p not in b or bool(SOFT.search(b[p]))
    def stand(p):      # feet in p
        x, y, z = p; low = p in b and LOW.search(b[p]) and not SOFT.search(b[p])
        if not (open_(p) or low) or not open_((x, y + 1, z)): return False
        return bool(low) or 'ladder' in b.get(p, '') or 'water' in b.get(p, '') or not open_((x, y - 1, z)) or y == g and (x, g - 1, z) not in b
    X, Y, Z = size; start = [p for x in range(X) for z in range(Z) for y in (g, g + 1, g + 2) if (x in (0, X - 1) or z in (0, Z - 1)) and stand(p := (x, y, z))]
    # the Emperor's ship is reached by the suspensor column: from one lodestone to the other (dune_emperor.js)
    if n == 'imperial_hutment': start += [(x, y + 1, z) for (x, y, z), v in b.items() if v == 'minecraft:lodestone' and stand((x, y + 1, z))]
    walk = set(start); q = deque(start)
    while q:
        x, y, z = q.popleft()
        steps = [(x + i, y + j, z + k) for i, k in ((1, 0), (-1, 0), (0, 1), (0, -1)) for j in (0, 1, -1, -2, -3)]
        if 'ladder' in b.get((x, y, z), '') or 'water' in b.get((x, y, z), ''): steps += [(x, y + 1, z)]
        steps += [(x, y - 1, z)]
        for p in steps:
            if p not in walk and 0 <= p[0] < X and 0 <= p[2] < Z and p[1] >= 0 and stand(p):
                if p[1] > y and not open_((x, y + 2, z)): continue
                if p[1] < y and (p[0], p[2]) != (x, z) and not all(open_((p[0], h, p[2])) for h in range(p[1] + 1, y + 2)): continue
                walk.add(p); q.append(p)
    if not start: bad.append('no ground to walk in from')
    ms = [tuple(int(float(v) // 1) for v in e['pos']) for e in f['entities']]; tags = [[str(t) for t in e['nbt']['Tags']] for e in f['entities']]
    for p, t in zip(ms, tags):
        if not stand(p): bad.append(f'marker {t[1:]} {p}: no floor or no headroom ({b.get((p[0], p[1] - 1, p[2]))} / {b.get(p)})')
        elif p not in walk: bad.append(f'marker {t[1:]} {p}: out of reach')
        if t[0] == 'dune_spawn' and sum((a - c) ** 2 for a, c in zip(p, ms[0])) > 40 ** 2: bad.append(f'marker {t[1:]} {p}: over 40 blocks from the first one')
    if not ms: bad.append('no marker')
    chests = [tuple(int(v) for v in k['pos']) for k in f['blocks'] if 'nbt' in k and 'LootTable' in k['nbt']]
    for x, y, z in chests:
        if not any((x + i, y + j, z + k) in walk for i in (-1, 0, 1) for k in (-1, 0, 1) for j in (-1, 0, 1)): bad.append(f'chest {(x, y, z)}: out of reach')
    print(('BAD ' if bad else 'ok  ') + n, size, len(solid), 'blocks,', len(ms), 'markers,', len(chests), 'chests'); [print('    ' + v) for v in bad[:14]]
    return not bad
if __name__ == '__main__':
    r = [check(n) for n in sys.argv[1:] or ['arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district@2', 'sietch_tabr@8', 'fremen_ruins@17', 'sietch', 'ecological_station', 'ecological_station_deep@15', 'harkonnen_fort', 'harkonnen_bunker', 'harkonnen_watchtower', 'giedi_factory', 'giedi_arena', 'caladan_keep', 'caladan_hamlet', 'kaitain_pavilion', 'kaitain_theatre', 'salusa_parade', 'salusa_prison', 'wallach_school', 'wallach_domes@2', 'terraformer@2', 'guild_house@2', 'kaitain_banquet@2', 'rsd_dar_es_balat@13']]
    sys.exit(not all(r))
