"""The capital of Caladan, checked without the game: the plan keeps its own rules, each rule sees the fault it is there for,
and the files that are written go together again the way the game joins them.
Usage: python -X utf8 tools/test_caladan_capital.py
Env: DUNE_MODS (server folder with mods/), DUNE_CLIENT_DIR (client folder), as for gen_caladan_capital.py"""
import collections, glob, gzip, json, os, re, sys, tempfile
import gen_caladan_capital as C, nbtrw

FAILS = []
def ok(good, *what):
    print('ok  ' if good else 'FAIL', *what)
    if not good: FAILS.append(what)


class Spoilt:
    """Changes the town for the time of one check, then puts it back."""
    def __init__(s, c): s.c, s.old = c, {}
    def set(s, at, st):
        s.old.setdefault(at, s.c.b.get(at))
        if st is None: s.c.b.pop(at, None)
        else: s.c.b[at] = st
    def back(s):
        for at, st in s.old.items():
            if st is None: s.c.b.pop(at, None)
            else: s.c.b[at] = st
        s.old = {}


def read(path):
    with gzip.open(path) as f: n = nbtrw.load(f.read())
    pal = [C.G.state(e) for e in n['palette'][1][1]]; size = tuple(n['size'][1][1]); b, jigs = {}, []
    for q in n['blocks'][1][1]:
        at, st = tuple(q['pos'][1][1]), pal[q['state'][1]]; b[at] = st
        if 'jigsaw[' in st: t = q['nbt'][1]; jigs.append((at, re.search('orientation=([a-z_]+)', st)[1], {k: t[k][1] for k in ('name', 'target', 'pool', 'joint', 'final_state')}))
    return size, b, jigs


WAY = {'up': (0, 1, 0), 'down': (0, -1, 0), 'north': (0, 0, -1), 'south': (0, 0, 1), 'west': (-1, 0, 0), 'east': (1, 0, 0)}
def box(at, size): return tuple((at[i], at[i] + size[i]) for i in range(3))
def hit(a, b): return all(p[0] < q[1] and q[0] < p[1] for p, q in zip(a, b))
def assemble(out):
    """The game's own rule: a piece may not enter the box of a piece that is already there; joined from inside its parent's box, it must stay in that box."""
    def file(nm): return read(f"{out}/structure/{nm.split(':')[1]}.nbt")
    put, world, bad, line, deep = {}, {}, [], collections.deque([('dune:caladan_capital/start', (0, 0, 0), 0)]), 0
    while line:
        nm, at, d = line.popleft(); size, b, jigs = file(nm); put[nm] = box(at, size); deep = max(deep, d)
        for q, st in b.items(): world[tuple(q[i] + at[i] for i in range(3))] = st
        for q, way, t in jigs:
            world[tuple(q[i] + at[i] for i in range(3))] = t['final_state']
            if t['pool'] == 'minecraft:empty': continue
            front, top = way.split('_'); kid = json.load(open(f"{out}/worldgen/template_pool/{t['pool'].split(':')[1]}.json"))['elements'][0]['element']['location']; ksize, _, kjigs = file(kid)
            fit = [(k, w, u) for k, w, u in kjigs if u['name'] == t['target'] and WAY[w.split('_')[0]] == tuple(-i for i in WAY[front])]
            if len(fit) != 1: bad.append(('joints for one place', kid, len(fit))); continue
            k, w, u = fit[0]
            if t['joint'] != 'aligned' or w.split('_')[1] != top: bad.append(('free to turn', kid))
            to = tuple(q[i] + at[i] + WAY[front][i] for i in range(3)); new = tuple(to[i] - k[i] for i in range(3)); nb = box(new, ksize)
            if all(put[nm][i][0] <= to[i] < put[nm][i][1] for i in range(3)): bad.append(('joined inside the box of its parent', kid, nm))
            for o, ob in put.items():
                if hit(nb, ob): bad.append(('enters the box of', kid, o, nb, ob))
            if kid in put: bad.append(('twice', kid)); continue
            put[kid] = nb; line.append((kid, new, d + 1))
    return put, world, bad, deep


def main():
    c = C.build(); tiles = C.split(c); bad, fig = C.check(c, tiles); print(fig, 'tiles', len(tiles))
    ok(not bad, 'the town keeps its rules', bad[:5]); ok(fig['beds'] == 40, 'forty beds', fig['beds'])
    s = Spoilt(c); kinds = lambda: {b[0] for b in C.check(c)[0]}
    # each rule sees the fault it is there for
    s.set((100, 60, 150), 'minecraft:stone'); ok(len(C.floating(c)) == 1, 'a floating block is seen'); s.back()
    k, a, r = next(q for q in c.doors if q[2] in C.ROWS)
    for y in range(1, 6):
        for i in (-1, 0, 1):
            for j in (-1, 0, 1):
                if (a[0] + i, a[1] + j) not in set(C.cells(r)): s.set((a[0] + i, y, a[1] + j), 'minecraft:stone')
    ok('no way on foot from the gate' in kinds(), 'a walled up door is seen'); s.back()
    for x in range(60, 63):
        for z in range(216, 224):
            for y in range(2, 30): s.set((x, y, z), None)
        for z in range(205, 216):
            for y in range(2, 30): s.set((x, y, z), None)
    ok('the wall leaks with its gates shut' in kinds(), 'a breach in the wall is seen'); s.back()
    spot = next((x, z) for x in range(9, 200) for z in range(9, 200) if all(q not in c.full and q not in c.surface for q in C.cells((x, z, 11, 11))) and c.b[x, 1, z] == C.GROUND)
    for x, z in C.cells((*spot, 11, 11)):
        s.set((x, 1, z), C.GROUND)
        for y in range(2, 20): s.set((x, y, z), None)
    ok(C.lawns(c), 'a bare lawn is seen', spot); s.back()
    p, q = next((p, q) for p in C.ROWS for q in C.ROWS if p[1] == q[1] and p[0] + p[2] == q[0]); old = c.looks[q]; c.looks[q] = c.looks[p]
    ok(C.twins(c), 'twins are seen'); c.looks[q] = old
    c.boxes.append(('row', (20, 110, 7, 9))); ok('two things on one place' in kinds(), 'an overlap is seen'); c.boxes.pop()
    ok(not C.check(c)[0], 'the town is whole again')
    # the files
    with tempfile.TemporaryDirectory() as out:
        C.cut(c, tiles, out); put, world, bad, deep = assemble(out)
        ok(not bad, 'every piece finds its place', bad[:4]); ok(len(put) == len(tiles) + 2, 'pieces', len(put)); ok(deep <= 20, 'steps from the start', deep)
        off = [put['dune:caladan_capital/keep'][i][0] - v for i, v in enumerate((C.KEEP[0], C.STREET + C.LIFT, C.KEEP[1]))]
        same = lambda a, b: C.name(a or 'minecraft:air').replace('cave_air', 'air') == C.name(b or 'minecraft:air').replace('cave_air', 'air')
        lost = [(k, v, world.get(tuple(k[i] + off[i] for i in range(3)))) for k, v in {**c.b, **c.keep}.items() if not same(v, world.get(tuple(k[i] + off[i] for i in range(3))))]
        ok(not lost, 'the pieces give the whole town back', len(lost), lost[:4])
        big = [f for f in glob.glob(out + '/structure/**/t*.nbt', recursive=True) if max(read(f)[0][::2]) > 48]; ok(not big, 'no tile over 48', len(big))
        cx = (min(b[0][0] for b in put.values()) + max(b[0][1] for b in put.values())) / 2; st = put['dune:caladan_capital/start']
        far = max(abs(e - (st[i][0] + 1.5)) for b in put.values() for i in (0, 2) for e in b[i]); ok(far <= 120, 'farthest edge from the start (the game drops what is past 128)', far)
    sys.exit(f'{len(FAILS)} failed' if FAILS else None)


if __name__ == '__main__': main()
