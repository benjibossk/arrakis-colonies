"""Off-game sheet of the weapons: apercu_armes.py <output> <dune_pillards assets> ; two views (profile, three-quarter)."""
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0, __file__.rsplit('apercu_armes', 1)[0] or '.')
from apercu_relief import boite, rot
from glob import glob
out, a = sys.argv[1:3]; S = 13; L = []
for f in sorted(glob(a + '/relief/arme_*.json')):
    j = json.load(open(f)); n = f.replace('\\', '/').split('/')[-1][:-5]; t = np.array(Image.open(f'{a}/textures/relief/{n}.png').convert('RGBA'))
    for yaw in (90, 40):
        W, H = 16 * S, 45 * S; img = np.zeros((H, W, 3)); img[:] = (196, 160, 108); zb = np.full((H, W), 1e9); V = rot((8, 0, 0)) @ rot((0, yaw, 0))
        for p in j['parts']:
            for b in p['boxes']:
                for pt, col, k in boite(t, b['uv'], b['from'], b['size'], np.array(b['grow']), rot(p['rot']), np.array(p['pos'])):
                    ok = col[:, 3] > 0; pt = pt[ok] @ V.T; col = col[ok]
                    X = (pt[:, 0] * S + W / 2).astype(int); Y = ((pt[:, 1] + 30) * S).astype(int); g = (X >= 0) & (X < W) & (Y >= 0) & (Y < H)
                    X, Y, Z, col = X[g], Y[g], pt[g, 2], col[g]; o = np.argsort(-Z); X, Y, Z, col = X[o], Y[o], Z[o], col[o]
                    m = Z < zb[Y, X]; zb[Y[m], X[m]] = Z[m]; img[Y[m], X[m]] = col[m, :3] * k
        L.append(Image.fromarray(np.clip(img * 1.15, 0, 255).astype('uint8')))
s = Image.new('RGB', (sum(i.width for i in L[:8]), L[0].height * 2))
for i, x in enumerate(L): s.paste(x, (i % 8 * x.width, i // 8 * x.height))
s.resize((s.width * 2 // 3, s.height * 2 // 3)).save(out)
