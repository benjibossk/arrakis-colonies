import json, os, sys, random
from nbtlib import File, Compound, List, Int, String, Double, Float
from chest_lids import lids
from panes import loose_panes, tight_windows
OUT = '.'
class T:
    def __init__(s): s.b = {}; s.ent = []; s.nbt = {}
    def chest(s, x, y, z, facing, loot):
        assert ':' not in loot and '/' not in loot, f'{loot}: the bare name of the table, the save adds dune:chests/'
        s.b[(x, y, z)] = f'minecraft:chest[facing={facing}]'; s.nbt[(x, y, z)] = loot
    def banner(s, x, y, z, maison, rot=0): s.b[(x, y, z)] = f'minecraft:white_banner[rotation={rot}]'; s.nbt[(x, y, z)] = '#' + maison
    def set(s, x, y, z, st): s.b[(x, y, z)] = st
    def fill(s, x1, y1, z1, x2, y2, z2, st, hollow=False):
        for x in range(min(x1, x2), max(x1, x2) + 1):
            for y in range(min(y1, y2), max(y1, y2) + 1):
                for z in range(min(z1, z2), max(z1, z2) + 1):
                    edge = x in (x1, x2) or y in (y1, y2) or z in (z1, z2)
                    s.b[(x, y, z)] = st if (edge or not hollow) else 'minecraft:air'
    def mark(s, x, y, z, *tags): s.ent.append((x, y, z, tags))
    def save(s, name):
        for p in lids(s.b): print(name, 'chest under a block, made a barrel', p)
        mn = [min(k[i] for k in s.b) for i in range(3)]; mx = [max(k[i] for k in s.b) for i in range(3)]
        pal, idx, blocks = [], {}, []
        for (x, y, z), st in sorted(s.b.items()):
            if st not in idx:
                nm, _, pr = st.partition('[')
                c = {'Name': String(nm)}
                if pr: c['Properties'] = Compound({k: String(v) for k, v in (kv.split('=') for kv in pr[:-1].split(','))})
                idx[st] = len(pal); pal.append(Compound(c))
            v = s.nbt.get((x, y, z))
            bc = None if not v else {'LootTable': String('dune:chests/' + v)} if v[0] != '#' else {'id': String('minecraft:banner'), 'patterns': List[Compound]([Compound({'color': String('white'), 'pattern': String(f'dune:maison_{v[1:]}_toile')})])}
            blocks.append(Compound({**({'nbt': Compound(bc)} if bc else {}), 'pos': List[Int]([Int(x - mn[0]), Int(y - mn[1]), Int(z - mn[2])]), 'state': Int(idx[st])}))
        ents = []
        for x, y, z, tags in s.ent:
            p = [x - mn[0], y - mn[1], z - mn[2]]
            yaw = next((float(t[4:]) for t in tags if t.startswith('yaw:')), None)
            nbt = Compound({'id': String('minecraft:marker'), 'Tags': List[String](([] if 'nav_tank' in tags else [String('dune_spawn')]) + [String(t) for t in tags if not t.startswith('yaw:')])})   # a tank is no NPC: the camps must not remove it
            if yaw is not None: nbt['Rotation'] = List[Float]([Float(yaw), Float(0)])   # turned with the structure when it is placed
            ents.append(Compound({'pos': List[Double]([Double(p[0] + .5), Double(p[1]), Double(p[2] + .5)]),
                                  'blockPos': List[Int]([Int(v) for v in p]),
                                  'nbt': nbt}))
        os.makedirs(f'{OUT}', exist_ok=True)
        File({'DataVersion': Int(3955), 'size': List[Int]([Int(mx[i] - mn[i] + 1) for i in range(3)]), 'palette': List[Compound](pal),
              'blocks': List[Compound](blocks), 'entities': List[Compound](ents)}, gzipped=True).save(f'{OUT}/{name}.nbt')
        print(name, len(blocks), 'blocs', len(ents), 'PNJ', [mx[i] - mn[i] + 1 for i in range(3)])

