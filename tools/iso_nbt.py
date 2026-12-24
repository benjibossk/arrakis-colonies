"""Isometric render of a structure .nbt, average colours of the vanilla textures.
Usage : python -P iso_nbt.py in.nbt out.png [angle 0-3] [y=N | z=N | x=N]   (cut: hides everything above y / in front of z or x)
Environment: DUNE_CLIENT_DIR (client folder, its mods give the textures of the modded blocks)"""
import sys, os, warnings, zipfile, io, glob, re
from nbtlib import load
from PIL import Image, ImageDraw

warnings.filterwarnings('ignore', category=DeprecationWarning)
JAR = os.environ['DUNE_CLIENT_DIR'] + '/versions/1.21.1/1.21.1.jar'
zf = zipfile.ZipFile(JAR); names = set(zf.namelist()); cache = {}

def tex(n):
    p = f'assets/minecraft/textures/block/{n}.png'
    if p not in names: return None
    im = Image.open(io.BytesIO(zf.read(p))).convert('RGBA').crop((0, 0, 16, 16))
    px = [c for c in im.getdata() if c[3] > 100]
    if not px: return None
    return tuple(sum(c[i] for c in px) // len(px) for i in range(3)), len(px) / 256

MODDED = {}   # block textures of the mods, by file name; the stone sets of Create are named the other way round
def modded(ns, n):
    if not MODDED:
        for j in glob.glob(os.environ['DUNE_CLIENT_DIR'] + '/mods/*.jar'):
            z = zipfile.ZipFile(j)
            for q in z.namelist():
                a = q.split('/')
                if q.endswith('.png') and len(a) > 4 and a[0] == 'assets' and a[2] == 'textures' and a[3] == 'block': MODDED.setdefault((a[1], a[-1][:-4]), (z, q))
        MODDED[0] = 0
    b = re.sub('_(slab|stairs|wall)$', '', n)
    for a, r in (('polished_cut_(.+)', '%s_cut_polished'), ('cut_(.+)_bricks?', '%s_cut_brick'), ('small_(.+)_bricks?', '%s_cut_small'), ('cut_(.+)', '%s_cut'), ('layered_(.+)', '%s_cut_layered'), ('(.+)_pillar', '%s_cut_pillar')):
        m = re.fullmatch(a, b)
        if m and (ns, r % m[1]) in MODDED: b = r % m[1]; break
    for c in (n, b, b + 's', b + '_side', b + '_top', b + '_front', b + '_block', b + '_planks'):
        if (ns, c) in MODDED:
            z, q = MODDED[(ns, c)]; im = Image.open(io.BytesIO(z.read(q))).convert('RGBA'); px = [v for v in im.getdata() if v[3] > 100]
            if px: return tuple(sum(v[i] for v in px) // len(px) for i in range(3)), 1

def colour(name):
    if name in cache: return cache[name]
    M={'water':(50,90,170),'blue_industrial_iron_lamp':(110,175,240),'steel_autocannon_barrel':(120,124,130),'industrial_iron_ladder':(96,98,104),'water_cauldron':(70,70,75),'smooth_sandstone_stairs':(222,210,160),'decorated_pot':(150,85,60),'lava':(220,100,20),'campfire':(90,60,40),'chest':(160,110,50),'magma_block':(140,50,20),'smooth_sandstone_slab':(222,210,160),'waxed_weathered_cut_copper_slab':(110,150,110)}
    if name.split(':')[-1] in M: cache[name]=(M[name.split(':')[-1]],1); return cache[name]
    if re.search('_(bed|banner)$', name): name_ = re.sub('_(wall_)?(bed|banner)$', '_wool', name)
    else: name_ = name
    n = name_.split(':')[-1].replace('waxed_', '').replace('smooth_quartz', 'quartz_block_bottom')
    cands = [n]
    for suf in ('_slab', '_stairs', '_wall', '_fence_gate', '_fence', '_trapdoor', '_pressure_plate', '_button', '_pane', '_carpet'):
        if n.endswith(suf):
            b = n[:-len(suf)]; cands += [b, b + 's', b + '_planks', b + '_block', b.replace('brick', 'bricks')]
            if suf == '_carpet': cands.append(b + '_wool')
            if suf == '_pane': cands.append(b)
    cands += [c + s for c in list(cands) for s in ('_top', '_side', '_front', '_block')]
    cands += [n.replace('waxed_', ''), n.replace('waxed_', '') + '_top', n.replace('smooth_', '') + '_top', n.replace('cut_', '')]
    r = None
    for c in cands:
        r = tex(c)
        if r: break
    if not r or not name.startswith('minecraft:'): r = modded(*name.split(':')) or r
    if not r: print('UNKNOWN', name)
    cache[name] = r or ((255, 0, 255), 1)
    return cache[name]

def main(src, out, ang=0, cut=''):
    f = load(src); pal = [p['Name'] for p in f['palette']]
    vox = {}
    for b in f['blocks']:
        nm = pal[int(b['state'])]
        if nm in ('minecraft:air', 'minecraft:structure_void', 'minecraft:cave_air'): continue
        x, y, z = (int(v) for v in b['pos'])
        sx, sz = int(f['size'][0]), int(f['size'][2])
        if cut and (y if cut[0] == 'y' else z if cut[0] == 'z' else x) > int(cut[2:]): continue
        for _ in range(ang): x, z = sz - 1 - z, x; sx, sz = sz, sx
        vox[(x, y, z)] = nm
    S = 6
    xs = [k[0] for k in vox]; zs = [k[2] for k in vox]; ys = [k[1] for k in vox]
    W = (max(xs) + max(zs) + 4) * S * 2; H = (max(xs) + max(zs) + 4) * S + (max(ys) + 4) * S * 2
    img = Image.new('RGB', (W, H), (236, 214, 178)); d = ImageDraw.Draw(img)
    ox, oy = (max(zs) + 2) * S * 2, (max(ys) + 2) * S * 2
    for (x, y, z) in sorted(vox, key=lambda k: (k[0] + k[2], k[1])):
        if (x + 1, y, z) in vox and (x, y + 1, z) in vox and (x, y, z + 1) in vox: continue
        c, a = colour(vox[(x, y, z)])
        px, py = ox + (x - z) * S * 2, oy + (x + z) * S - y * S * 2
        top = [(px, py), (px + 2 * S, py + S), (px, py + 2 * S), (px - 2 * S, py + S)]
        left = [(px - 2 * S, py + S), (px, py + 2 * S), (px, py + 4 * S), (px - 2 * S, py + 3 * S)]
        right = [(px, py + 2 * S), (px + 2 * S, py + S), (px + 2 * S, py + 3 * S), (px, py + 4 * S)]
        sh = lambda k: tuple(int(v * k) for v in c)
        if (x, y + 1, z) not in vox: d.polygon(top, fill=sh(1.0))
        if (x, y, z + 1) not in vox: d.polygon(left, fill=sh(0.72))
        if (x + 1, y, z) not in vox: d.polygon(right, fill=sh(0.86))
    img.save(out); print(out, img.size)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 0, sys.argv[4] if len(sys.argv) > 4 else '')
