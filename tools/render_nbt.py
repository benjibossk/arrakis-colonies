# Rendu rapide d'une structure .nbt : vue de dessus + vue de face (couleur par bloc)
import sys, hashlib, nbtlib, numpy as np
from PIL import Image
C = {'stone':(125,125,125),'deepslate':(70,70,75),'black':(30,30,30),'gray':(110,110,110),'light_gray':(170,170,170),
     'white':(225,225,225),'orange':(220,120,40),'yellow':(220,200,60),'brown':(110,75,45),'red':(160,40,35),
     'iron':(200,200,200),'glass':(170,210,230),'oak':(160,130,80),'spruce':(100,75,45),'birch':(200,190,140),
     'dark_oak':(65,45,25),'sand':(220,205,150),'copper':(180,110,80),'blue':(50,70,160),'cyan':(40,140,150),'green':(80,110,40)}
def col(n):
    b = n.split('[')[0].split(':')[-1]
    for k in sorted(C, key=len, reverse=True):
        if k in b: return C[k]
    h = hashlib.md5(b.encode()).digest(); return (h[0], h[1], h[2])
f = nbtlib.load(sys.argv[1]); sx, sy, sz = [int(v) for v in f['size']]
pal = [str(p['Name']) for p in f['palette']]
top = np.zeros((sz, sx, 3), np.uint8) + 40; th = np.full((sz, sx), -1)
side = np.zeros((sy, sx, 3), np.uint8) + 40; sd = np.full((sy, sx), 10**9)
for b in f['blocks']:
    x, y, z = [int(v) for v in b['pos']]; c = col(pal[int(b['state'])])
    if y > th[z, x]: th[z, x] = y; top[z, x] = [int(v * (0.55 + 0.45 * y / max(1, sy - 1))) for v in c]
    if z < sd[sy - 1 - y, x]: sd[sy - 1 - y, x] = z; side[sy - 1 - y, x] = c
s = max(1, 600 // max(sx, sz))
a = Image.fromarray(top).resize((sx * s, sz * s), Image.NEAREST); b2 = Image.fromarray(side).resize((sx * s, sy * s), Image.NEAREST)
out = Image.new('RGB', (sx * s, sz * s + sy * s + 10), (0, 0, 0)); out.paste(a, (0, 0)); out.paste(b2, (0, sz * s + 10)); out.save(sys.argv[2])
