"""Extrait les constructions d'un monde Minecraft téléchargé vers des structures NBT.
Usage : python -I extract_build.py <world_dir> <out_prefix> [min_blocks]
Repère le sol (couche la plus remplie), garde ce qui est au-dessus, découpe en
composantes connexes et écrit <out_prefix>_<n>.nbt par construction."""
import sys, os, zlib, gzip, io, struct, collections
from nbtlib import File, Compound, List, Int, String
import nbtlib

world, out = sys.argv[1], sys.argv[2]
MINB = int(sys.argv[3]) if len(sys.argv) > 3 else 300
AIR = {'minecraft:air', 'minecraft:cave_air', 'minecraft:void_air'}
GROUND = {'minecraft:grass_block', 'minecraft:dirt', 'minecraft:stone', 'minecraft:bedrock', 'minecraft:sand',
          'minecraft:sandstone', 'minecraft:water', 'minecraft:red_sand', 'minecraft:deepslate', 'minecraft:gravel',
          'minecraft:short_grass', 'minecraft:grass', 'minecraft:tall_grass', 'minecraft:snow', 'minecraft:barrier',
          'minecraft:white_concrete', 'minecraft:smooth_stone', 'minecraft:snow_block', 'minecraft:end_stone'}


def read_nbt(raw):
    return nbtlib.File.parse(io.BytesIO(raw))


def unpack(longs, bits, n=4096):
    per = 64 // bits; mask = (1 << bits) - 1; out = []
    for L in longs:
        v = int(L) & 0xFFFFFFFFFFFFFFFF
        for i in range(per):
            out.append((v >> (i * bits)) & mask)
            if len(out) == n: return out
    return out


def state(c):
    if hasattr(c, 'keys'):
        name = str(c.get('Name') or c.get('id') or c.get(''))
        props = c.get('Properties') or c.get('properties')
    else:
        name, props = str(c), None
    if ':' not in name: name = 'minecraft:' + name
    if props:
        return name + '[' + ','.join(f'{k}={v}' for k, v in sorted(props.items())) + ']'
    return name


blocks = {}
regdir = os.path.join(world, 'region')
if not os.path.isdir(regdir): regdir = os.path.join(world, 'dimensions', 'minecraft', 'overworld', 'region')
for fn in os.listdir(regdir):
    if not fn.endswith('.mca'): continue
    data = open(os.path.join(regdir, fn), 'rb').read()
    if len(data) < 8192: continue
    for i in range(1024):
        off = struct.unpack('>I', data[i * 4:i * 4 + 4])[0]
        if not off: continue
        p = (off >> 8) * 4096
        ln, ct = struct.unpack('>IB', data[p:p + 5])
        raw = data[p + 5:p + 4 + ln]
        raw = zlib.decompress(raw) if ct == 2 else gzip.decompress(raw) if ct == 1 else raw
        ch = read_nbt(raw)
        lvl = ch['Level'] if 'Level' in ch else ch
        cx, cz = int(lvl['xPos']), int(lvl['zPos'])
        secs = lvl.get('sections') or lvl.get('Sections') or []
        for s in secs:
            sy = int(s['Y'])
            if 'block_states' in s:
                bs = s['block_states']; pal = bs['palette']; dat = bs.get('data')
            elif 'Palette' in s:
                pal = s['Palette']; dat = s.get('BlockStates')
            else:
                continue
            names = [state(c) for c in pal]
            if all(n.split('[')[0] in AIR for n in names): continue
            if dat is None:
                idx = [0] * 4096
            else:
                bits = max(4, (len(pal) - 1).bit_length())
                idx = unpack(dat, bits)
            for k, pi in enumerate(idx):
                n = names[pi]
                if n.split('[')[0] in AIR: continue
                x = cx * 16 + (k & 15); z = cz * 16 + ((k >> 4) & 15); y = sy * 16 + (k >> 8)
                blocks[(x, y, z)] = n

print('blocs non-air :', len(blocks))
# sol : couches très remplies en bas + tout bloc "naturel"
lay = collections.Counter(p[1] for p in blocks)
top = max(lay.values()); ys = sorted(lay)
gy = ys[0] - 1
for y in ys:
    if lay[y] >= 0.3 * top: gy = y
    else: break
print('sol jusqu a y =', gy)
keep = {p: n for p, n in blocks.items() if p[1] > gy and n.split('[')[0] not in GROUND}
# composantes connexes (26-voisinage)
seen = set(); comps = []
for p in keep:
    if p in seen: continue
    q = [p]; seen.add(p); comp = []
    while q:
        c = q.pop(); comp.append(c)
        x, y, z = c
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    nb = (x + dx, y + dy, z + dz)
                    if nb in keep and nb not in seen:
                        seen.add(nb); q.append(nb)
    comps.append(comp)
comps = sorted([c for c in comps if len(c) >= MINB], key=len, reverse=True)

for i, comp in enumerate(comps):
    mn = [min(p[a] for p in comp) for a in range(3)]
    mx = [max(p[a] for p in comp) for a in range(3)]
    pal, pidx, bl = [], {}, []
    for p in comp:
        n = keep[p]
        if n not in pidx:
            pidx[n] = len(pal)
            nm, _, pr = n.partition('[')
            c = Compound({'Name': String(nm)})
            if pr:
                c['Properties'] = Compound({k: String(v) for k, v in (kv.split('=') for kv in pr[:-1].split(','))})
            pal.append(c)
        bl.append(Compound({'pos': List[Int]([Int(p[a] - mn[a]) for a in range(3)]), 'state': Int(pidx[n])}))
    size = [mx[a] - mn[a] + 1 for a in range(3)]
    path = f'{out}_{i}.nbt'
    File({'DataVersion': Int(3955), 'size': List[Int]([Int(s) for s in size]), 'palette': List[Compound](pal),
          'blocks': List[Compound](bl), 'entities': List[Compound]([])}, gzipped=True).save(path)
    print(f'{path} : {len(comp)} blocs, taille {size}, origine {mn}')
