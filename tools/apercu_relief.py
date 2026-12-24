"""Planche d'apercu hors jeu : apercu_relief.py <sortie.png> <assets dune_pillards> <assets minecolonies> <maison=prefixe,...> <classe=metier,...> [yaw] [variantes=4]  (une colonne par variante de tete)"""
import sys, json, math
import numpy as np
from PIL import Image
OS = dict(head=(0,0,0,-4,-8,-4,8,8,8,0,0), body=(0,0,0,-4,0,-2,8,12,4,16,16), right_arm=(-5,2,0,-3,-2,-2,4,12,4,40,16), left_arm=(5,2,0,-1,-2,-2,4,12,4,32,48),
          right_leg=(-1.9,12,0,-2,0,-2,4,12,4,0,16), left_leg=(1.9,12,0,-2,0,-2,4,12,4,16,48))
def rot(r):
    x, y, z = (math.radians(a) for a in r); c, s = math.cos, math.sin
    X = np.array([[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]); Y = np.array([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]]); Z = np.array([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]])
    return Z@Y@X
def boite(tex, uv, fr, sz, gr, M, T):
    u, v = uv; w, h, d = (max(1, math.floor(a)) for a in sz); o = np.array(fr)-gr; e = np.array(sz)+2*gr; q = []
    F = [(u+d,v,w,d,(0,0,1),(1,0,0),(0,0,-1),1.08),(u+d+w,v,w,d,(0,1,1),(1,0,0),(0,0,-1),.5),(u,v+d,d,h,(0,0,1),(0,0,-1),(0,1,0),.75),
         (u+d,v+d,w,h,(0,0,0),(1,0,0),(0,1,0),.95),(u+d+w,v+d,d,h,(1,0,0),(0,0,1),(0,1,0),.75),(u+2*d+w,v+d,w,h,(1,0,1),(-1,0,0),(0,1,0),.95)]
    for x0, y0, fw, fh, c0, du, dv, k in F:
        t = tex[y0:y0+fh, x0:x0+fw]
        if not t.size: continue
        fh, fw = t.shape[:2]
        c = o+np.array(c0)*e; a = np.array(du)*e; b = np.array(dv)*e
        n = int(np.linalg.norm(a)*10)+2; m = int(np.linalg.norm(b)*10)+2
        I, J = np.meshgrid((np.arange(n)+.5)/n, (np.arange(m)+.5)/m)
        p = c+I[..., None]*a+J[..., None]*b
        q.append(((p@M.T+T).reshape(-1, 3), t[(J*fh).astype(int), (I*fw).astype(int)].reshape(-1, 4), k))
    return q
def rendu(skin, rels, yaw, S=5, OS=OS, ciel=16):
    W, H = 30*S, 48*S; img = np.zeros((H, W, 3)); img[:] = (196, 160, 108); zb = np.full((H, W), 1e9); V = rot((14, 0, 0))@rot((0, yaw, 0))
    qs = []
    for px, py, pz, x, y, z, w, h, d, u, v in OS.values(): qs += boite(skin, (u, v), (x, y, z), (w, h, d), 0., np.eye(3), np.array((px, py, pz)))
    for rel, relt in rels:
      for p in rel['parts']:
        for b in p['boxes']: qs += boite(relt, b['uv'], b['from'], b['size'], float(b.get('grow', 0)) if not isinstance(b.get('grow', 0), list) else np.array(b['grow']), rot(p['rot']), np.array(p['pos'])+np.array(OS[p['bone']][:3]))
    for pt, col, k in qs:
        ok = col[:, 3] > 0; pt = pt[ok]@V.T; col = col[ok]
        X = (pt[:, 0]*S+W/2).astype(int); Y = ((pt[:, 1]+ciel)*S).astype(int); g = (X >= 0)&(X < W)&(Y >= 0)&(Y < H); X, Y, Z, col = X[g], Y[g], pt[g, 2], col[g]
        o = np.argsort(-Z); X, Y, Z, col = X[o], Y[o], Z[o], col[o]; m = Z < zb[Y, X]; zb[Y[m], X[m]] = Z[m]; img[Y[m], X[m]] = col[m, :3]*k
    return Image.fromarray(np.clip(img*1.15, 0, 255).astype('uint8'))
def tete_de(ar, h, cl, v, sexe):
    """calque de tete {h}_t{v}{m|f}_{mode} via _tetes.json ; None si absent"""
    try: T = json.load(open(f'{ar}/relief/_tetes.json'))
    except OSError: return None
    n = f"{h}_t{v:02d}{sexe[0]}_{T['modes'][h+'_'+cl]}"; n = T['tetes'].get(n, n)
    return n or None
if __name__ == '__main__':
    out, ar, am, ms, cs = sys.argv[1:6]; yaw = float(sys.argv[6]) if len(sys.argv) > 6 else 28; NV = int(sys.argv[7]) if len(sys.argv) > 7 else 20
    PAR = 10; ouvre = lambda f: np.array(Image.open(f).convert('RGBA')); ld = lambda n: (json.load(open(f'{ar}/relief/{n}.json')), ouvre(f'{ar}/textures/relief/{n}.png'))
    L = []
    for m in ms.split(','):
        maison, h = m.split('=')
        for c in cs.split(','):
            cl, job = c.split('=')
            for sexe in ('male', 'female'):
                skin = ouvre(f'{am}/textures/entity/citizen/{maison}/{job}{sexe}1_a.png'); corps = ld(f'{h}_{cl}')
                for v in range(NV):
                    t = tete_de(ar, h, cl, v, sexe); L.append(rendu(skin, [corps] + ([ld(t)] if t else []), yaw))
    w, h = L[0].size; s = Image.new('RGB', (w*PAR, h*((len(L)+PAR-1)//PAR)))
    for i, x in enumerate(L): s.paste(x, (i % PAR*w, i//PAR*h))
    s.save(out)
