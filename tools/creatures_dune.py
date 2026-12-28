"""Animals of the four planets (mod dune_creatures): model json + texture, and a contact sheet without the game.
usage: creatures_dune.py <assets/dune_creatures> [sheet.png]
Pixels, y up from the ground, front = -z. Bones are animated by name in CreatureModel.java:
head, neck, saddle, cargo, leg_<l|r><n>, tail, tail2, wing_<l|r>, wing2_<l|r>, claw_<l|r>. References: docs/PLANET_MOBS.md."""
import sys, os, json, math, random
import numpy as np
from PIL import Image, ImageDraw

def rgb(h): return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], float)

class C:
    tous = []
    def __init__(s, nom, anim, ech, mats):
        s.nom, s.anim, s.ech, s.mats, s.os, s.bx = nom, anim, ech, mats, {}, []
        C.tous.append(s); s.bone('body', (0, 0, 0))
    def bone(s, n, piv, parent=None, rot=(0, 0, 0)):
        s.os[n] = dict(piv=piv, parent=parent, rot=rot); return s
    def bones(s, n, piv, parent=None, rot=(0, 0, 0)):
        """right side given (x<0), mirrored to the left; n contains _r"""
        s.bone(n, piv, parent, rot)
        p = parent.replace('_r', '_l') if parent else None
        s.bone(n.replace('_r', '_l'), (-piv[0], piv[1], piv[2]), p, (rot[0], -rot[1], -rot[2])); return s
    def b(s, os_, x, y, z, w, h, d, mat, pat=None):
        s.bx.append((os_, x, y, z, w, h, d, mat, pat)); return s
    def lr(s, os_, x, y, z, w, h, d, mat, pat=None):
        s.b(os_, x, y, z, w, h, d, mat, pat)
        return s.b(os_.replace('_r', '_l'), -(x+w), y, z, w, h, d, mat, pat)
    # ---- texture
    def peindre(s, rnd, w, h, d, mat, pat, face):
        """one face, array h x w x 4"""
        m = s.mats[mat]; haut = rgb(m[0]); bas = rgb(m[1]) if len(m) > 1 and m[1] else haut*.8
        fw, fh = {'top': (w, d), 'bot': (w, d), 'f': (w, h), 'k': (w, h), 'l': (d, h), 'r': (d, h)}[face]
        out = np.zeros((fh, fw, 4)); out[..., 3] = 255
        for j in range(fh):
            t = 0 if face == 'top' else 1 if face == 'bot' else (j+.5)/fh
            for i in range(fw):
                k = max(0, min(1, (t-.45)*2.2)) if face not in ('top', 'bot') else t
                c = haut*(1-k)+bas*k
                a = i if face in ('l', 'r') else j if face == 'top' else 99   # position along the body
                if pat == 'bandes' and a != 99 and a % 3 == 0 and t < .75: c = c*.62
                if pat == 'taches' and t < .7 and rnd.random() < .16: c = c*.4+rgb(s.mats['tache'][0])*.6
                if pat == 'ecailles' and (i+j) % 2 == 0: c = c*.86
                if pat == 'plumes' and (j+(i % 2)) % 3 == 0: c = c*.8
                if pat == 'veines' and rnd.random() < .12: c = c*1.14
                if pat == 'bouts' and (face in ('top', 'bot')) and (j >= fh-2): c = c*.45
                c = c*(1+rnd.uniform(-.055, .055))
                if pat != 'uni' and fw > 3 and fh > 3 and (i in (0, fw-1) or j == fh-1): c = c*.92
                out[j, i, :3] = np.clip(c, 0, 255)
        return out
    def ecrit(s, dossier):
        rnd = random.Random(s.nom); L = 64 if len(s.bx) < 26 else 128
        items = [(q, [max(1, math.ceil(v-1e-6)) for v in q[4:7]]) for q in s.bx]
        tri = sorted(items, key=lambda i: -(i[1][1]+i[1][2])); cx = cy = lig = 0; pos = {}
        for q, (w, h, d) in tri:
            tw, th = 2*(w+d)+1, h+d+1
            if cx+tw > L: cx, cy, lig = 0, cy+lig, 0
            pos[id(q)] = (cx, cy); cx += tw; lig = max(lig, th)
        H = 32
        while H < cy+lig: H *= 2
        tex = np.zeros((H, L, 4)); boites = {n: [] for n in s.os}
        for q, (w, h, d) in items:
            u, v = pos[id(q)]; f = lambda n: s.peindre(rnd, w, h, d, q[7], q[8], n)
            tex[v:v+d, u+d:u+d+w] = f('top'); tex[v:v+d, u+d+w:u+d+2*w] = f('bot')
            tex[v+d:v+d+h, u:u+d] = f('l'); tex[v+d:v+d+h, u+d:u+d+w] = f('f')
            tex[v+d:v+d+h, u+d+w:u+2*d+w] = f('r'); tex[v+d:v+d+h, u+2*d+w:u+2*d+2*w] = f('k')
            px, py, pz = s.os[q[0]]['piv']
            # vanilla space: y down, relative to the bone pivot
            boites[q[0]].append(dict(uv=[u, v], **{'from': [round(q[1]-px, 3), round(py-q[2]-q[5], 3), round(q[3]-pz, 3)], 'size': [q[4], q[5], q[6]]}))
        bones = []
        for n, o in s.os.items():
            pp = s.os[o['parent']]['piv'] if o['parent'] else (0, 24, 0)
            px, py, pz = o['piv']
            bones.append(dict(name=n, parent=o['parent'], pos=[round(px-pp[0], 3), round(pp[1]-py, 3), round(pz-pp[2], 3)], rot=list(o['rot']), boxes=boites[n]))
        s.json = dict(tex=[L, H], anim=s.anim, scale=s.ech, bones=bones); s.tex = tex
        os.makedirs(f'{dossier}/creatures', exist_ok=True); os.makedirs(f'{dossier}/textures/entity', exist_ok=True)
        json.dump(s.json, open(f'{dossier}/creatures/{s.nom}.json', 'w', newline='\n'), separators=(',', ':'))
        Image.fromarray(tex.astype('uint8')).save(f'{dossier}/textures/entity/{s.nom}.png')
    # ---- preview
    def rendu(s, yaw, W=330, H=250, fond=(196, 160, 108)):
        from apercu_relief import rot, boite
        abs_ = {}
        for b in s.json['bones']:
            M, T = rot(b['rot']), np.array(b['pos'], float)
            if b['parent']:
                Mp, Tp = abs_[b['parent']]; M, T = Mp@M, Mp@T+Tp
            abs_[b['name']] = (M, T)
        qs = []
        for b in s.json['bones']:
            M, T = abs_[b['name']]
            for x in b['boxes']: qs += boite(s.tex, x['uv'], x['from'], x['size'], 0., M, T)
        V = rot((16, 0, 0))@rot((0, yaw, 0)); P = np.concatenate([q[0] for q in qs])@V.T
        lo, hi = P.min(0), P.max(0); S = min((W-20)/(hi[0]-lo[0]), (H-20)/(hi[1]-lo[1]), 9.); c = (lo+hi)/2
        img = np.zeros((H, W, 3)); img[:] = fond; zb = np.full((H, W), 1e9)
        for pt, col, k in qs:
            pt = pt@V.T; X = ((pt[:, 0]-c[0])*S+W/2).astype(int); Y = ((pt[:, 1]-c[1])*S+H/2).astype(int)
            g = (X >= 0) & (X < W) & (Y >= 0) & (Y < H) & (col[:, 3] > 0); X, Y, Z, col = X[g], Y[g], pt[g, 2], col[g]
            o = np.argsort(-Z); X, Y, Z, col = X[o], Y[o], Z[o], col[o]; m = Z < zb[Y, X]
            zb[Y[m], X[m]] = Z[m]; img[Y[m], X[m]] = col[m, :3]*k
        return Image.fromarray(np.clip(img*1.15, 0, 255).astype('uint8'))

NOIR = ('12100f', '0c0b0a')

def quad(c, y, xr, zf, zb, wf, wb, mat, sabot=None):
    """four straight legs: hips at height y"""
    for n, z, w in (('1', zf, wf), ('2', zb, wb)):
        c.bones('leg_r'+n, (-xr, y, z)); h = y-(1.5 if sabot else 0)
        c.lr('leg_r'+n, -xr-w/2, y-h, z-w/2, w, h, w, mat)
        if sabot: c.lr('leg_r'+n, -xr-w/2-.25, 0, z-w/2-.5, w+.5, 1.5, w+.5, sabot)

def yeux(c, x, y, z, t=1, mat='oeil'):
    c.b('head', -x-.2, y, z, .4, t, t, mat, 'uni').b('head', x-.2, y, z, .4, t, t, mat, 'uni')

# ================= Arrakis
def muaddib():
    c = C('muaddib', 'hop', .5, dict(poil=('c99c66', 'efe0c4'), creme=('efe0c4',), rose=('d9a08c',), tache=('6e5236',), oeil=NOIR, bout=('4a3626',)))
    c.b('body', -3, 2, -2, 6, 6, 7, 'poil').b('body', -2.5, 3, -5, 5, 4.5, 3, 'poil')
    c.lr('body', -4, .8, 0, 2, 5.2, 4.5, 'poil')
    c.bone('head', (0, 7, -4.5)); c.b('head', -2.5, 5, -9, 5, 4.5, 5, 'poil').b('head', -1.5, 5, -11, 3, 2.5, 2, 'creme').b('head', -.5, 6.7, -11.4, 1, 1, .6, 'rose', 'uni')
    yeux(c, 2.5, 7, -8, 1.5)
    c.bones('ear_r', (-2, 9, -5.5), 'head', (-12, 0, -22)); c.lr('ear_r', -4, 9, -5.8, 3.5, 5.5, 1, 'poil').lr('ear_r', -3.5, 9.5, -6.1, 2.5, 4, .4, 'rose', 'uni')
    c.bones('leg_r2', (-3, 2.5, 2.5)); c.lr('leg_r2', -4, 0, -3, 1.8, 1, 6.5, 'creme')
    c.bones('leg_r1', (-1.6, 4, -4)); c.lr('leg_r1', -2.2, 1.2, -5, 1.2, 3, 1.2, 'creme')
    c.bone('tail', (0, 4, 5), None, (18, 0, 0)); c.b('tail', -.5, 3.5, 4.5, 1, 1, 8, 'poil')
    c.bone('tail2', (0, 4, 12), 'tail', (28, 0, 0)); c.b('tail2', -.5, 3.5, 12, 1, 1, 5, 'poil').b('tail2', -1, 3, 16, 2, 2, 4, 'bout')

def cielago():
    c = C('cielago', 'bat', .55, dict(poil=('6b5440', '9a8062'), aile=('3d2c26', '2c1f1b'), rose=('b57f6c',), oeil=NOIR, os=('57412f',)))
    c.b('body', -2, 4, -2, 4, 4, 7, 'poil')
    c.bone('head', (0, 7, -2)); c.b('head', -2, 5, -5.5, 4, 4, 4, 'poil').b('head', -1, 5, -6.5, 2, 1.5, 1, 'rose', 'uni'); yeux(c, 2, 7, -5, 1)
    c.bones('ear_r', (-1.2, 9, -3.5), 'head', (0, 0, -16)); c.lr('ear_r', -3, 9, -4, 3, 5, 1, 'poil').lr('ear_r', -2.5, 9.5, -4.3, 2, 3.5, .4, 'rose', 'uni')
    c.bones('wing_r', (-2, 7, 0)); c.lr('wing_r', -10, 6.7, -2, 8, .6, 7, 'aile', 'veines').lr('wing_r', -10, 6.5, -2.6, 8, 1, 1, 'os')
    c.bones('wing2_r', (-10, 7, 0), 'wing_r'); c.lr('wing2_r', -18, 6.7, -1.5, 8, .6, 5.5, 'aile', 'veines').lr('wing2_r', -18, 6.5, -2.1, 8, 1, 1, 'os')
    c.lr('body', -1.5, 3, 4.5, 1, 1, 2, 'os')

def cielago_messenger():
    """the bat that carries a distrans message: paler than the wild one, harness of cloth, brass tab, feet to sit on"""
    c = C('cielago_messenger', 'bat', .62, dict(poil=('8a7258', 'c2a882'), ventre=('cdb592', 'b39a78'), aile=('5a4034', '3e2b24'), rose=('c08d78',), oeil=NOIR, os=('735643',), toile=('b5642c', '8f4a1f'), laiton=('d8b25a', 'a8823a'), patte=('4a372c',)))
    c.bone('body', (0, 4.5, 3))   # it sits up on its hips: head and wings follow, the feet stay
    c.b('body', -2, 4, -2, 4, 4, 7, 'poil').b('body', -1.6, 3.6, -1.6, 3.2, .6, 6, 'ventre').b('body', -1.5, 7.8, -2, 3, .7, 4, 'poil').b('body', -2.6, 5.6, -2.9, 5.2, 2.6, 1.6, 'ventre')
    c.bone('head', (0, 7, -2), 'body'); c.b('head', -2, 5, -5.8, 4, 4, 3.6, 'poil').b('head', -1, 5, -7, 2, 1.7, 1.3, 'rose', 'uni').b('head', -.5, 6.6, -6.7, 1, 1.2, .8, 'rose', 'uni').b('head', -1.4, 8.6, -5.4, 2.8, .8, 2.6, 'poil')
    yeux(c, 2, 7.1, -5.3, 1.1); c.lr('head', -1.7, 7.1, -6, .9, 1, .4, 'oeil', 'uni')
    c.bones('ear_r', (-1.2, 9, -3.8), 'head', (-6, 0, -18)); c.lr('ear_r', -3.1, 8.8, -4.3, 3, 4.4, 1, 'poil').lr('ear_r', -2.7, 13, -4.2, 1.9, 1.7, .8, 'poil').lr('ear_r', -2.6, 9.3, -4.6, 2, 3.8, .4, 'rose', 'uni')
    # the harness: two bands around the body, one along the back, the tab where the hums are taken
    c.b('body', -2.3, 3.4, -.3, 4.6, 5.4, 1.1, 'toile').b('body', -2.3, 3.4, 2.9, 4.6, 5, 1.1, 'toile').b('body', -.6, 7.8, .5, 1.2, 1, 2.8, 'toile').b('body', -.9, 8.5, -.4, 1.8, .7, 1.4, 'laiton', 'uni').b('body', -.8, 2.7, -.2, 1.6, 1, 2.2, 'laiton', 'uni')
    c.bones('wing_r', (-2, 7, 0), 'body'); c.lr('wing_r', -9, 6.7, -1.8, 7, .5, 6.6, 'aile', 'veines').lr('wing_r', -9, 6.4, -2.6, 7, 1.1, 1.1, 'os').lr('wing_r', -6, 6.5, -1.6, .6, .9, 6.2, 'os')
    c.bones('wing2_r', (-9, 7, 0), 'wing_r'); c.lr('wing2_r', -16, 6.7, -1.4, 7, .5, 5.4, 'aile', 'veines').lr('wing2_r', -16, 6.4, -2.1, 7, 1, 1, 'os').lr('wing2_r', -9.6, 6.5, -1.4, .6, .9, 6, 'os').lr('wing2_r', -13, 6.5, -1.2, .6, .9, 5.4, 'os').lr('wing2_r', -18, 6.7, -1.4, 2, .4, 3, 'aile').lr('wing2_r', -9.6, 6.6, -3.6, .8, .8, 1.4, 'patte', 'uni')
    c.b('body', -1.5, 4.4, 4.8, 3, .5, 2.6, 'aile', 'veines').b('body', -.4, 4.5, 5, .8, .8, 3.2, 'os')
    c.bones('leg_r', (-1.2, 4, 3)); c.lr('leg_r', -1.7, 1.4, 2.6, 1, 2.8, 1, 'patte').lr('leg_r', -2, .9, 1.4, 1.6, .7, 2, 'patte')

def sandtrout():
    c = C('sandtrout', 'slide', .9, dict(peau=('a08a68', 'c9b892'), dos=('7e6b50',), bord=('8c7757', 'b8a681'), creux=('4b3d2e',)))
    c.b('body', -4, .3, -6, 8, 2.2, 12, 'peau', 'ecailles').b('body', -2.5, 2.2, -4.5, 5, 1, 9, 'dos', 'bandes').b('body', -3, .3, -8, 6, 1.6, 2, 'peau', 'ecailles').b('body', -1.5, .5, -8.4, 3, .8, .6, 'creux', 'uni')
    c.bones('wing_r', (-4, 1, 0)); c.lr('wing_r', -8, .3, -4.5, 4, 1.1, 9, 'bord', 'ecailles')
    c.bones('wing2_r', (-8, 1, 0), 'wing_r'); c.lr('wing2_r', -10, .3, -2.5, 2, .8, 5, 'bord')
    c.bone('tail', (0, 1, 6)); c.b('tail', -2.5, .3, 6, 5, 1.5, 4, 'peau', 'ecailles')
    c.bone('tail2', (0, 1, 10), 'tail'); c.b('tail2', -1.2, .3, 10, 2.4, 1, 5, 'bord')

def oiseau(nom, ech, mats, env=9, bec=2, huppe=False, queue=6):
    c = C(nom, 'bird', ech, mats)
    c.b('body', -2.5, 3, -4, 5, 5, 8, 'corps', 'plumes').b('body', -2, 3.5, 4, 4, 3, 2, 'corps', 'plumes')
    c.bone('head', (0, 7, -3.5)); c.b('head', -2, 6, -7.5, 4, 4, 4.5, 'tete').b('head', -.8, 6.8, -7.5-bec, 1.6, 1.6, bec, 'bec', 'uni').b('head', -.5, 6, -7.6-bec, 1, 1.4, 1, 'bec', 'uni')
    yeux(c, 2, 8, -6.5, 1)
    c.bones('wing_r', (-2.5, 7, -1)); c.lr('wing_r', -2.5-env, 6.6, -3.5, env, .8, 7, 'aile', 'bouts')
    c.bones('wing2_r', (-2.5-env, 7, -1), 'wing_r'); c.lr('wing2_r', -2.5-2*env, 6.6, -3, env, .6, 5.5, 'aile', 'bouts').lr('wing2_r', -4.5-2*env, 6.6, -2.5, 2, .5, 3, 'bout')
    c.bone('tail', (0, 5, 5)); c.b('tail', -2.5, 4.8, 5, 5, .7, queue, 'aile', 'bouts')
    c.lr('body', -1.8, 2, 2, 1, 1, 3, 'bec', 'uni'); return c

def desert_hawk():
    oiseau('desert_hawk', .75, dict(corps=('5b3826', '8a5a38'), tete=('4a2d20', '6b4430'), aile=('6e3f27', '9a7048'), bout=('2a1c16',), bec=('d8a43a',), oeil=NOIR))

def kit_fox():
    c = C('kit_fox', 'walk', .72, dict(poil=('b9a07c', 'e8dcc4'), gris=('8f8069', 'c9b797'), creme=('efe6d2',), noir=('2b2420',), oeil=NOIR, rose=('c99a86',)))
    c.b('body', -2.5, 5, -5, 5, 5, 10, 'gris')
    c.b('body', -2, 5.5, -6.5, 4, 5, 2, 'creme')
    c.bone('head', (0, 10, -6)); c.b('head', -3, 8.5, -10.5, 6, 5, 5, 'poil').b('head', -1.3, 8.5, -13.5, 2.6, 2.2, 3, 'creme').b('head', -.6, 10, -13.9, 1.2, 1, .6, 'noir', 'uni'); yeux(c, 2, 11, -10.7, 1)
    c.bones('ear_r', (-2, 13, -8), 'head', (0, 0, -10)); c.lr('ear_r', -3.6, 13, -8.5, 3, 5, 1, 'poil').lr('ear_r', -3, 13.3, -8.8, 1.8, 3.5, .4, 'rose', 'uni')
    quad(c, 5.5, 1.6, -3.5, 3.5, 1.6, 1.8, 'poil')
    c.bone('tail', (0, 9, 5), None, (-24, 0, 0)); c.b('tail', -1.5, 7.5, 5, 3, 3, 8, 'gris'); c.b('tail', -1.2, 7.8, 13, 2.4, 2.4, 3, 'noir')

def scorpion():
    c = C('scorpion', 'crawl', 1., dict(cara=('b98a3e', 'd8b86a'), dos=('8a6229', 'b98a3e'), patte=('d1a857', 'c0964a'), dard=('3a2413',), oeil=NOIR))
    c.b('body', -3.5, 3, -5, 7, 3, 6, 'dos').b('body', -4, 2.8, 1, 8, 3.2, 8, 'cara', 'bandes').b('body', -2.5, 3, 9, 5, 2.4, 2, 'cara')
    c.bone('head', (0, 4, -5)); c.b('head', -2.5, 3.2, -6.5, 5, 2.4, 1.6, 'dos').b('head', -1.6, 5.7, -5, 1, .8, 1, 'oeil', 'uni').b('head', .6, 5.7, -5, 1, .8, 1, 'oeil', 'uni').lr('head', -1.6, 2.8, -7.6, 1.2, 1.4, 1.4, 'dard', 'uni')
    c.bones('claw_r', (-3, 4, -4.5), None, (0, 30, 0)); c.lr('claw_r', -4, 3.2, -11, 2, 1.8, 7, 'patte')
    c.bones('claw2_r', (-3, 4, -11), 'claw_r', (0, -48, 0)); c.lr('claw2_r', -5, 2.8, -15, 4, 2.8, 4.5, 'cara').lr('claw2_r', -5, 3.2, -19.5, 1.4, 1.8, 4.5, 'dos').lr('claw2_r', -2.6, 3.2, -19, 1.4, 1.8, 4, 'dos')
    for i, (z, r) in enumerate(((-3.5, -30), (-1, -10), (1.5, 12), (4, 34))):
        n = f'leg_r{i+1}'; c.bones(n, (-3.5, 4, z), None, (0, r, 22)); c.lr(n, -9.5, 3.5, z-.6, 6, 1.2, 1.2, 'patte')
        c.bones(f'foot_r{i+1}', (-9.5, 4, z), n, (0, 0, -62)); c.lr(f'foot_r{i+1}', -15.5, 3.6, z-.5, 6, .9, .9, 'dos')
    p, prec, y, z = None, None, 4.5, 11
    for i, r in enumerate((42, 38, 38, 38)):
        n = 'tail' if i == 0 else f'tail{i+1}'; c.bone(n, (0, y, z), prec, (r, 0, 0)); e = 3-.25*i
        c.b(n, -e/2, y-e/2, z, e, e, 4, 'cara', 'bandes'); prec, z = n, z+3.7
    c.bone('sting', (0, y, z), prec, (45, 0, 0)); c.b('sting', -1.5, y-1.5, z, 3, 3, 3, 'dos').b('sting', -.5, y-.5, z+3, 1, 1, 3, 'dard', 'uni')

def kulon():
    """Arrakis: the wild ass of the Asian steppes, used by the smugglers. Sand coat, pale belly, dark mane and back line, long ears.
    Ours, from "modified stillsuits": wraps, nose filter and tube, water skins. Bones saddle and cargo show only when the game
    says so (entity dune_creatures:kulon, a donkey underneath). The back is at 19 px: passengerAttachments in DuneCreatures."""
    c = C('kulon', 'walk', 1., dict(robe=('bd9160', 'd2ae80'), pale=('e2d3b4', 'cdbb97'), crin=('4a3424', '362519'), patte=('c6a272', 'dccaa6'), sabot=('2a211b',), oreille=('b58a5c', 'a57c52'), rose=('b98a76',), oeil=NOIR,
        suit=('57504a', '423c37'), joint=('2f2b28',), tube=('8a6a42', '715534'), outre=('8d5a32', '6a4024'), col=('3b2616',), laiton=('d8b25a', 'a8823a'), sac=('9a8660', '7d6b4a'), couv=('8e3f2a', '6f2f20'), cuir=('5a3a24', '452b1a'), corde=('cbb98e',)))
    # barrel, deeper at the chest, round quarters, pale belly, dark line on the back
    c.b('body', -4, 10.5, -8, 8, 8.5, 16, 'robe').b('body', -4.3, 11, -9.5, 8.6, 7.6, 4, 'robe').b('body', -4.4, 11.5, 4.5, 8.8, 7.8, 5, 'robe')
    c.b('body', -3.4, 9.7, -7, 6.8, 1.2, 14, 'pale').b('body', -.7, 18.7, -8, 1.4, .5, 17, 'crin').b('body', -2.2, 12, 9.2, 4.4, 4.5, .45, 'pale')
    # the stillsuit: a fitted wrap with its seams, a chest band, the catch pocket under the belly, the pipe along the flank
    c.b('body', -4.35, 10.9, -4.5, 8.7, 8.35, 8.6, 'suit', 'ecailles')
    for z in (-4.8, -.6, 3.7): c.b('body', -4.55, 10.7, z, 9.1, 8.75, .8, 'joint', 'uni')
    c.b('body', -4.6, 12.2, -9.8, 9.2, 2, 1.4, 'joint', 'uni').lr('body', -4.65, 12.4, -8.6, .5, 1.2, 4, 'joint', 'uni')
    c.b('body', -2.2, 8.4, -2, 4.4, 1.6, 5, 'suit', 'ecailles').lr('body', -4.95, 12.6, -4, .6, .8, 8, 'tube', 'bandes')
    c.bone('neck', (0, 16, -7), None, (34, 0, 0)); c.b('neck', -2.5, 14.5, -9.8, 5, 9.5, 5, 'robe').b('neck', -2, 14.2, -10.1, 4, 8.5, 1, 'pale')
    c.b('neck', -.6, 16.5, -4.9, 1.2, 9, 1.6, 'crin', 'plumes')
    c.b('neck', -2.75, 16, -10.3, 5.5, 3, 5.7, 'suit', 'ecailles').b('neck', -2.9, 18.8, -10.45, 5.8, .7, 6, 'joint', 'uni').lr('neck', -3.15, 16.5, -8.2, .5, 7.5, .8, 'tube', 'bandes')
    c.bone('head', (0, 23, -7.5), 'neck', (-19, 0, 0)); c.b('head', -2.6, 21, -12.5, 5.2, 5.4, 6, 'robe').b('head', -1.9, 20.8, -16.5, 3.8, 3.8, 4.2, 'pale')
    c.b('head', -.6, 26, -8.6, 1.2, 1.6, 2.2, 'crin', 'plumes').lr('head', -2.85, 23.8, -11, .5, 1.3, 1.5, 'oeil', 'uni').lr('head', -2.9, 25, -11.3, .7, .6, 2.1, 'oreille', 'uni')
    # the nose filter of the suit, its straps and the two nostril plugs
    c.b('head', -2.15, 20.55, -17.1, 4.3, 2.3, 2.6, 'suit', 'ecailles').b('head', -2.05, 22.6, -15.4, 4.1, 2.25, .8, 'joint', 'uni').lr('head', -2.75, 21.8, -13.8, .4, .7, 5.5, 'joint', 'uni').lr('head', -1.45, 23.7, -16.7, .7, .45, .3, 'col', 'uni').lr('head', -1.5, 21, -17.5, 1, 1.2, .5, 'laiton', 'uni').lr('head', -2.5, 20.9, -15.2, .5, .9, 1.1, 'laiton', 'uni')
    c.bones('ear_r', (-1.7, 26, -8.4), 'head', (-8, 0, -17)); c.lr('ear_r', -2.8, 25.8, -8.8, 2.2, 4.6, 1.2, 'oreille').lr('ear_r', -2.3, 26.4, -9, 1.2, 3, .4, 'rose', 'uni').lr('ear_r', -2.5, 30.2, -8.7, 1.6, 1.3, 1, 'crin', 'uni')
    for n, z in (('1', -6), ('2', 6.5)):
        k = 'leg_r'+n; c.bones(k, (-2.6, 11.5, z))
        c.lr(k, -4, 6.8, z-1.6, 2.8, 5.4, 3.4 if n == '2' else 3, 'robe').lr(k, -3.6, 1.6, z-1, 2, 5.4, 2, 'patte')
        c.lr(k, -3.8, 6, z-1.2, 2.4, 1.2, 2.4, 'joint', 'uni').lr(k, -3.8, 1.8, z-1.2, 2.4, 1.6, 2.4, 'suit', 'ecailles').lr(k, -3.9, 0, z-1.6, 2.6, 1.8, 3, 'sabot')
    c.bone('tail', (0, 18, 9.6), None, (12, 0, 0)); c.b('tail', -.7, 10, 9, 1.4, 8.5, 1.4, 'robe').b('tail', -1.2, 5.8, 8.7, 2.4, 4.6, 2, 'crin', 'plumes')
    # water: two skins on each side behind the legs of the rider, their necks and brass stoppers, on one strap
    c.lr('body', -6.6, 10, 2.2, 2.4, 5, 3.4, 'outre').lr('body', -6.3, 15, 3, 1.8, 1.4, 1.8, 'outre').lr('body', -5.9, 16.4, 3.4, 1, 1.2, 1, 'col', 'uni').lr('body', -6, 17.4, 3.3, 1.2, .6, 1.2, 'laiton', 'uni')
    c.lr('body', -6.2, 10.6, 5.9, 2, 4.2, 3, 'outre').lr('body', -5.9, 14.8, 6.5, 1.4, 1.2, 1.6, 'outre').lr('body', -5.7, 16, 6.8, .9, 1, .9, 'col', 'uni').lr('body', -5.8, 16.9, 6.7, 1.1, .6, 1.1, 'laiton', 'uni')
    c.lr('body', -6.75, 12.4, 2, 2.6, .8, 3.8, 'cuir', 'uni').b('body', -4.7, 17.2, 5.4, 9.4, 2.4, .8, 'cuir', 'uni')
    # saddle, only when saddled: blanket, seat, pommel, cantle, girth and stirrups
    c.bone('saddle', (0, 19, 0))
    c.b('saddle', -4.75, 15.5, -4.6, 9.5, 4, 8, 'couv', 'bandes').b('saddle', -3, 19.3, -3.6, 6, 1, 6, 'cuir').b('saddle', -1.5, 20.1, -4, 3, 1.6, 1.2, 'cuir').b('saddle', -2.8, 20.1, 1.6, 5.6, 1.2, 1.2, 'cuir')
    c.b('saddle', -4.8, 9.5, -2.2, 9.6, 6.2, 1.2, 'cuir', 'uni').lr('saddle', -5.3, 12, -3, .5, 5, .8, 'cuir', 'uni').lr('saddle', -5.8, 10.8, -3.5, 1.2, 1.4, 1.8, 'laiton', 'uni')
    # the load, only with its chest: bales roped on the quarters, a roll, two literjons
    c.bone('cargo', (0, 19, 6))
    c.b('cargo', -3.8, 19.2, 3.6, 7.6, 3.8, 5.6, 'sac', 'plumes').b('cargo', -4.6, 23, 4.4, 9.2, 2.4, 2.8, 'couv', 'bandes')
    for x in (-2.6, 1.8): c.b('cargo', x, 19, 3.4, .8, 4.3, 6, 'corde', 'uni')
    c.lr('cargo', -3.4, 19.2, 9.3, 2, 3, 2, 'laiton').lr('cargo', -2.9, 22.2, 9.8, 1, .8, 1, 'col', 'uni')

# ================= Caladan
def caladan_bull():
    c = C('caladan_bull', 'walk', 1.15, dict(robe=('2a211d', '17110f'), garrot=('352823', '1d1613'), corne=('d9cba8', 'e9dfc2'), pointe=('2b2420',), mufle=('4b3b35',), sabot=('15110f',), oeil=('0a0808',), queue=('17110f',)))
    c.b('body', -6, 10, -9, 12, 12, 11, 'robe').b('body', -5, 11, 2, 10, 10, 10, 'robe').b('body', -4, 21, -9, 8, 3.5, 8, 'garrot').b('body', -5, 11, -11.5, 10, 10, 3, 'garrot').b('body', -1.2, 7.5, -10, 2.4, 3, 9, 'garrot')
    c.bone('head', (0, 19, -11), None, (12, 0, 0)); c.b('head', -4, 14, -18, 8, 8, 8, 'robe').b('head', -3, 13, -22, 6, 6, 5, 'robe').b('head', -3.2, 13, -23, 6.4, 3.5, 1.6, 'mufle').lr('head', -2.2, 14.3, -23.3, 1.2, 1.2, .5, 'oeil', 'uni').b('head', -2.5, 22, -16.5, 5, 1.5, 4, 'garrot')
    yeux(c, 4, 18.5, -17.5, 1.5)
    c.bones('ear_r', (-4, 19.5, -12.5), 'head', (0, 20, 14)); c.lr('ear_r', -7.5, 18.8, -13, 3.5, 1.8, 1, 'garrot')
    c.bones('horn_r', (-3, 21.5, -14), 'head', (0, -22, 14)); c.lr('horn_r', -8, 20.7, -15, 5, 2, 2, 'corne')
    c.bones('horn2_r', (-8, 21.7, -14), 'horn_r', (0, -45, 30)); c.lr('horn2_r', -13, 20.9, -14.8, 5, 1.6, 1.6, 'corne').lr('horn2_r', -16, 21.2, -14.5, 3, 1, 1, 'pointe', 'uni')
    quad(c, 11, 3.6, -6, 9, 4, 4, 'robe', 'sabot')
    c.bone('tail', (0, 20, 12), None, (-8, 0, 0)); c.b('tail', -.6, 10, 11.7, 1.2, 10, 1.2, 'robe').b('tail', -1.2, 6.5, 11.2, 2.4, 4, 2.2, 'queue')

def panther_fish():
    c = C('panther_fish', 'swim', 1., dict(flanc=('3a4750', 'c4c9bd'), tete=('323c42', 'b1b6aa'), tache=('14191c',), nag=('7a2e24', '4b1d18'), dent=('f0ead8',), oeil=('e0b13a',)))
    c.b('body', -2.5, 3, -6, 5, 6.5, 8, 'flanc', 'taches').b('body', -2, 3.8, 2, 4, 5, 5, 'flanc', 'taches').b('body', -.4, 9.3, -3, .8, 2.5, 6, 'nag', 'plumes')
    c.bone('head', (0, 6, -6)); c.b('head', -2.2, 4.8, -10.5, 4.4, 4.2, 4.5, 'tete').b('head', -1.7, 5.3, -13.5, 3.4, 2.4, 3, 'tete').b('head', -1.5, 4.7, -13, 3, .7, 2.6, 'dent', 'bandes'); yeux(c, 2.2, 7, -9.5, 1.2)
    c.bone('jaw', (0, 4.5, -8), 'head', (10, 0, 0)); c.b('jaw', -1.8, 3.4, -13, 3.6, 1.3, 6, 'tete')
    c.bones('fin_r', (-2.5, 4, -4), None, (0, 25, 20)); c.lr('fin_r', -6.5, 3.8, -4.5, 4, .6, 3, 'nag', 'plumes')
    c.bone('tail', (0, 6, 7)); c.b('tail', -1.3, 4.6, 7, 2.6, 3.4, 5, 'flanc', 'taches')
    c.bone('tail2', (0, 6, 12), 'tail'); c.b('tail2', -.4, 2, 12, .8, 8.5, 4, 'nag', 'plumes').b('tail2', -.4, .5, 14.5, .8, 2, 3, 'nag').b('tail2', -.4, 10, 14.5, .8, 2, 3, 'nag')

def sea_bird():
    oiseau('sea_bird', .7, dict(corps=('eceae4', 'f6f4ee'), tete=('f4f2ec',), aile=('9aa3a9', 'dfe2e2'), bout=('1f2224',), bec=('e2a03a',), oeil=NOIR), env=10, bec=2.6, queue=4)

# ================= Giedi Prime
def war_hound():
    c = C('war_hound', 'walk', 1., dict(poil=('232224', '161517'), muscle=('2c2a2d', '1a191b'), plaque=('4a4b52', '33343a'), rouge=('8e1b1b',), clou=('9a9aa4',), gueule=('5a2320',), dent=('d9d2c0',), oeil=('ff3a28', 'ff3a28'), patte=('1c1b1d', '111012')))
    c.b('body', -4.5, 8, -8, 9, 9, 8, 'muscle').b('body', -3.5, 9, 0, 7, 7, 9, 'poil').b('body', -5, 13, -7.5, 10, 4.6, 7, 'plaque').b('body', -4, 12.5, .5, 8, 4, 3.2, 'plaque').b('body', -4, 12.5, 4.4, 8, 4, 3.2, 'plaque')
    for z in (-6, -3, 1.5, 5.5): c.b('body', -.8, 17 if z > 0 else 17.6, z, 1.6, 1.8, 1.8, 'clou', 'uni')
    c.b('body', -5.1, 14.5, -5.5, 10.2, 1, 1.2, 'rouge', 'uni')
    c.bone('head', (0, 15, -8)); c.b('head', -3.8, 12, -9.6, 7.6, 7, 2, 'rouge').b('head', -3.5, 12, -14.5, 7, 7, 6, 'muscle').b('head', -2.5, 13, -18.5, 5, 3.6, 4, 'poil').b('head', -1.2, 15.6, -18.9, 2.4, 1.4, 1, 'patte', 'uni').b('head', -3.7, 16.5, -14.8, 7.4, 2.8, 4, 'plaque')
    c.b('head', -2.3, 12.4, -18.2, 4.6, .8, 3.6, 'dent', 'bandes')
    for x in (-3, -.7, 1.6): c.b('head', x, 19, -9.3, 1.4, 1.5, 1.4, 'clou', 'uni')
    c.b('head', -2.6, 15.7, -15, 1.6, 1, .6, 'oeil', 'uni').b('head', 1, 15.7, -15, 1.6, 1, .6, 'oeil', 'uni')
    c.bone('jaw', (0, 13, -13), 'head', (12, 0, 0)); c.b('jaw', -2.2, 11, -18, 4.4, 1.6, 5.5, 'gueule')
    c.bones('ear_r', (-2.5, 19, -11.5), 'head', (0, 0, -12)); c.lr('ear_r', -3.6, 18.8, -12, 2, 2.6, 1, 'poil')
    quad(c, 9.5, 3, -5.5, 6.5, 3.2, 3, 'patte')
    c.bone('tail', (0, 15, 9), None, (-20, 0, 0)); c.b('tail', -.8, 14, 9, 1.6, 1.6, 5, 'poil')

def foundry_rat():
    c = C('foundry_rat', 'walk', .5, dict(poil=('5f564e', '8a7d70'), rose=('c08a7c',), queue=('a5776a',), oeil=NOIR, suie=('3a3531',)))
    c.b('body', -3, 1.5, -4, 6, 5.5, 9, 'poil').b('body', -2.5, 6.5, -2, 5, 1, 6, 'suie').b('body', -2.5, 1.5, 5, 5, 4.5, 2, 'poil')
    c.bone('head', (0, 4.5, -4)); c.b('head', -2.3, 2.5, -8, 4.6, 4.2, 4.5, 'poil').b('head', -1.4, 2.5, -11, 2.8, 2.6, 3, 'poil').b('head', -.6, 3.8, -11.4, 1.2, 1, .6, 'rose', 'uni'); yeux(c, 2.3, 4.8, -7.7, 1)
    c.lr('head', -3.8, 6, -5.5, 2.2, 2.2, .8, 'rose')
    quad(c, 2.2, 2.3, -2.5, 4, 1.3, 1.6, 'rose')
    c.bone('tail', (0, 3, 7)); c.b('tail', -.5, 2.5, 7, 1, 1, 6, 'queue', 'bandes'); c.bone('tail2', (0, 3, 13), 'tail', (8, 0, 0)); c.b('tail2', -.4, 2.6, 13, .8, .8, 6, 'queue', 'bandes')

def smog_crow():
    oiseau('smog_crow', .6, dict(corps=('1d2028', '2a2d36'), tete=('16181e', '22252c'), aile=('15171d', '252833'), bout=('0c0d10',), bec=('2a2a2c',), oeil=('b8b8b8',)), env=8, bec=3, queue=5)

# ================= Kaitain
def peacock():
    c = C('peacock', 'walk', .8, dict(bleu=('1f5fae', '17457f'), corps=('2b6f6a', '1d4a48'), dos=('b08a3c', '7d6a34'), traine=('3f7a45', '2a5a3a'), oeilp=('1d3f9c',), or_=('c79a3a',), patte=('8d8578',), bec=('cfc7b4',), oeil=NOIR, creme=('e9e4d6',)))
    c.b('body', -3, 7, -4.5, 6, 6, 9, 'corps', 'plumes').b('body', -2.6, 12, -2.5, 5.2, 1.6, 7, 'dos', 'ecailles')
    c.bone('head', (0, 12, -4)); c.b('head', -1.8, 10, -6, 3.6, 5, 3.4, 'bleu').b('head', -1.2, 15, -5.6, 2.4, 5, 2.4, 'bleu').b('head', -1.6, 19, -7.2, 3.2, 3, 4, 'bleu').b('head', -.6, 19.8, -9, 1.2, 1.1, 2, 'bec', 'uni').b('head', -1.8, 20, -6.8, 3.6, .6, 2.2, 'creme', 'uni'); yeux(c, 1.7, 20.6, -6.4, .8)
    for i, x in enumerate((-1.3, -.2, .9)): c.b('head', x, 22, -5.5, .4, 3, .4, 'patte', 'uni').b('head', x-.3, 24.7, -5.8, 1, 1, 1, 'bleu', 'uni')
    c.bone('tail', (0, 11, 4.5), None, (-10, 0, 0))
    for i in range(-3, 4):
        n = f'plume{i+3}'; c.bone(n, (i*.6, 11, 4.5), 'tail', (0, i*7, 0)); x = i*.6-.9; L = 19-abs(i)*1.6; y = 11-abs(i)*.25
        c.b(n, x, y, 4.5, 1.8, .7, L, 'traine', 'plumes').b(n, x-.4, y-.05, 4.5+L-1, 2.6, .9, 3, 'or_', 'uni').b(n, x+.2, y+.1, 4.5+L-.4, 1.4, .95, 1.7, 'oeilp', 'uni')
    c.lr('body', -3.6, 8.5, -3, 1, 4, 7, 'dos', 'plumes')
    c.bones('leg_r1', (-1.5, 7.5, 0)); c.lr('leg_r1', -2, 0, -.5, 1, 7.5, 1, 'patte').lr('leg_r1', -2.6, 0, -2.6, 2.2, .7, 3, 'patte')

def park_deer():
    c = C('park_deer', 'walk', .95, dict(robe=('9c5f35', 'e4cfae'), cou=('a4683d', 'd8bd97'), tache=('f0e2c8',), creme=('efe3cc',), bois=('b79a72', '8d7350'), sabot=('231a15',), patte=('8c5732', '7a4b2b'), oeil=NOIR))
    c.b('body', -3.5, 12, -7, 7, 7.5, 15, 'robe', 'taches').b('body', -3, 12.5, 8, 6, 6, 1.6, 'creme')
    c.bone('neck', (0, 18, -6), None, (24, 0, 0)); c.b('neck', -2, 16, -8.5, 4, 10, 4, 'cou')
    c.bone('head', (0, 25, -7)); c.b('head', -2.3, 23.5, -13.5, 4.6, 4.6, 6, 'cou').b('head', -1.5, 23.5, -17, 3, 2.8, 3.6, 'cou').b('head', -.9, 25, -17.4, 1.8, 1.2, .7, 'sabot', 'uni'); yeux(c, 2.3, 25.8, -11.8, 1.2)
    c.bones('ear_r', (-2, 27.3, -8.5), 'head', (0, 20, 24)); c.lr('ear_r', -6, 26.6, -9, 4, 2, .9, 'robe')
    c.bones('horn_r', (-1.2, 28, -9.5), 'head', (-18, 0, -18)); c.lr('horn_r', -1.8, 28, -10, 1.1, 6, 1.1, 'bois').lr('horn_r', -1.8, 30, -12.5, 1, 1, 3, 'bois')
    c.bones('horn2_r', (-1.3, 34, -9.5), 'horn_r', (22, 0, 12)); c.lr('horn2_r', -1.8, 34, -10, 1, 6, 1, 'bois').lr('horn2_r', -4.4, 36.5, -10, 3, 1, 1, 'bois').lr('horn2_r', -1.8, 37.5, -12.4, 1, 1, 3, 'bois')
    quad(c, 13, 2.3, -5, 6, 2, 2.4, 'patte', 'sabot')
    c.bone('tail', (0, 18, 9.5), None, (-24, 0, 0)); c.b('tail', -1, 14.5, 9.2, 2, 4, 1.2, 'creme')

def imperial_lion():
    c = C('imperial_lion', 'walk', 1.1, dict(robe=('c79a58', 'e2c694'), crin=('7c4a22', '5a3318'), crin2=('9b6430', '6b3f1c'), mufle=('e6d4ae',), nez=('4b2d22',), oeil=('e3b43c', '8a5a18'), or_=('d4a93e',), patte=('bd9050', 'cfae74'), bout=('3a2314',)))
    c.b('body', -4, 10, -8, 8, 9, 9, 'robe').b('body', -3.6, 10.5, 1, 7.2, 8, 10, 'robe')
    c.b('body', -5, 9.5, -10, 10, 11, 5, 'crin', 'plumes')
    c.bone('head', (0, 18, -9)); c.b('head', -5.5, 12, -12.5, 11, 12.5, 4.5, 'crin2', 'plumes').b('head', -4.5, 13, -14, 9, 10.5, 2, 'crin', 'plumes').b('head', -3.3, 14.5, -17.5, 6.6, 7, 6, 'robe').b('head', -2.3, 14.5, -21, 4.6, 3.8, 4, 'mufle').b('head', -1.2, 17.4, -21.4, 2.4, 1.1, 1.2, 'nez', 'uni')
    c.b('head', -2.7, 18.8, -17.8, 1.4, 1, .6, 'oeil', 'uni').b('head', 1.3, 18.8, -17.8, 1.4, 1, .6, 'oeil', 'uni').lr('head', -4.6, 21.5, -15, 2.2, 2.4, 1, 'robe')
    c.b('head', -5.7, 12.6, -10.2, 11.4, 1.4, 2.4, 'or_', 'uni')
    c.bone('jaw', (0, 15, -16), 'head', (6, 0, 0)); c.b('jaw', -2, 13.2, -20.4, 4, 1.4, 5, 'mufle')
    quad(c, 11, 2.6, -5.5, 8, 3, 3.2, 'patte')
    c.bone('tail', (0, 17.5, 11), None, (-38, 0, 0)); c.b('tail', -.6, 16.8, 11, 1.2, 1.2, 9, 'robe'); c.bone('tail2', (0, 17.4, 20), 'tail', (30, 0, 0)); c.b('tail2', -.6, 16.8, 20, 1.2, 1.2, 4, 'robe').b('tail2', -1.3, 16.1, 24, 2.6, 2.6, 3.4, 'bout')

def laza_tiger():
    """Salusa Secundus: long, low, striped; the servo implant of the Corrinos behind the skull"""
    c = C('laza_tiger', 'walk', 1.15, dict(robe=('a8692f', 'd8c3a0'), sombre=('8f5426', '6f3f1e'), tete=('ad6e33', 'd9c4a2'), mufle=('e4d8c2',), nez=('3a201c',), oeil=('d8e04a', '8a8f22'), acier=('7d8488', '51585c'), feu=('e02a1a',), croc=('f0e8d4',), patte=('9d602b', 'c9ae88'), bout=('1d1512',)))
    c.b('body', -4, 9.5, -9, 8, 8.5, 10, 'robe', 'bandes').b('body', -3.5, 10, 1, 7, 7.5, 11, 'robe', 'bandes').b('body', -3, 17.6, -9, 6, 1.6, 6, 'sombre', 'bandes')
    c.bone('head', (0, 16.5, -9)); c.b('head', -4, 13, -16, 8, 7.5, 7.5, 'tete', 'bandes').b('head', -2.6, 13, -19.5, 5.2, 4, 4, 'mufle').b('head', -1.3, 16.2, -19.9, 2.6, 1.1, 1.2, 'nez', 'uni')
    c.b('head', -5, 12.6, -13.5, 10, 5, 3, 'mufle', 'plumes').lr('head', -3.9, 19.8, -13, 2.4, 2, 1, 'sombre')
    c.b('head', -3, 17.3, -16.3, 1.6, 1, .6, 'oeil', 'uni').b('head', 1.4, 17.3, -16.3, 1.6, 1, .6, 'oeil', 'uni').lr('head', -2.3, 11.2, -19.2, .8, 2, .8, 'croc', 'uni')
    c.b('head', -1.5, 20.3, -12, 3, 1.4, 4, 'acier', 'uni').b('head', -.5, 21.6, -10.8, 1, 1, 1, 'feu', 'uni')
    c.bone('jaw', (0, 14, -15), 'head', (8, 0, 0)); c.b('jaw', -2.2, 11.6, -19, 4.4, 1.5, 5, 'mufle')
    quad(c, 10.5, 2.7, -6, 9, 3.2, 3.4, 'patte')
    c.bone('tail', (0, 16.5, 12), None, (-30, 0, 0)); c.b('tail', -.8, 15.8, 12, 1.6, 1.6, 9, 'robe', 'bandes'); c.bone('tail2', (0, 16.6, 21), 'tail', (34, 0, 0)); c.b('tail2', -.8, 15.8, 21, 1.6, 1.6, 7, 'sombre', 'bandes').b('tail2', -.9, 15.7, 27.5, 1.8, 1.8, 2.5, 'bout')

def moor_goat():
    """Wallach IX: small, grey, long coat to the knees, horns swept back"""
    c = C('moor_goat', 'walk', .9, dict(laine=('8f8b84', '5d5954'), dos=('55504a', '6c6761'), face=('4a4540', '3a3632'), museau=('b5afa5',), corne=('6f6353', '3f372d'), barbe=('c9c4ba', '9d978c'), sabot=('1d1a18',), patte=('6d6861', '4b4743'), oeil=('d6a93a', '7a5a16')))
    c.b('body', -4, 8.5, -7, 8, 9, 14, 'laine', 'plumes').b('body', -2.5, 17, -7, 5, 1.2, 14, 'dos', 'plumes').b('body', -4.4, 6.5, -5.5, 8.8, 4, 11, 'laine', 'plumes')
    c.bone('neck', (0, 15, -6), None, (18, 0, 0)); c.b('neck', -2.4, 13, -9, 4.8, 8, 5, 'laine', 'plumes')
    c.bone('head', (0, 20, -8)); c.b('head', -2.2, 18.5, -13, 4.4, 4.6, 6, 'face').b('head', -1.6, 18.3, -15.5, 3.2, 3, 3, 'museau').b('head', -.9, 14.8, -14.2, 1.8, 3.8, 1.6, 'barbe', 'plumes'); yeux(c, 2.2, 21, -11.6, 1.1)
    c.bones('ear_r', (-2, 21.8, -8.5), 'head', (0, 20, -14)); c.lr('ear_r', -5, 21, -9, 3.2, 1.6, .9, 'face')
    c.bones('horn_r', (-1.3, 22.6, -9.5), 'head', (-35, 0, -14)); c.lr('horn_r', -2.1, 22.6, -10.3, 1.7, 5, 1.8, 'corne', 'plumes')
    c.bones('horn2_r', (-1.3, 27.4, -9.5), 'horn_r', (-48, 0, -8)); c.lr('horn2_r', -1.9, 27.2, -10.1, 1.3, 5, 1.4, 'corne', 'plumes')
    quad(c, 9, 2.5, -4.6, 5, 2.2, 2.4, 'patte', 'sabot')
    c.bone('tail', (0, 16.5, 7), None, (28, 0, 0)); c.b('tail', -1, 15.5, 6.8, 2, 1.6, 3, 'dos')

def d_wolf():
    """Rakis, the last desert of Leto II: the tall lean wolf that guards it. The books name it and do not describe it: this look is ours,
    dust-grey coat, dark saddle and mane, pale throat, long legs and wide paws for the sand"""
    c = C('d_wolf', 'walk', 1.12, dict(robe=('8d857a', 'c6b9a2'), selle=('4d4843', '6e675e'), criniere=('3a3633', '5a544d'), gorge=('cfc3ad', 'ddd3bf'), face=('847b70', 'b5a892'), museau=('b9ac96',), nez=('17140f',), gueule=('6b3029',), croc=('efe6d3',), oeil=('e8b13a', 'a8741c'), patte=('8a8175', 'b3a68f'), pied=('57504a', '3f3a36'), oreille=('6b5a50',)))
    # deep narrow chest, tucked belly, saddle; mane in three steps from the skull to the back
    c.b('body', -3.8, 11.5, -8.5, 7.6, 9, 9, 'robe', 'plumes').b('body', -3, 13.6, .5, 6, 6.4, 5, 'robe', 'plumes').b('body', -3.4, 12.8, 5, 6.8, 7.4, 5.5, 'robe', 'plumes')
    c.b('body', -3.2, 19.9, -2, 6.4, 1.1, 11.5, 'selle', 'plumes').b('body', -2.7, 10.6, -8, 5.4, 1.5, 7.5, 'gorge', 'plumes')
    c.b('body', -4.3, 15.4, -9.3, 8.6, 6.2, 4.6, 'criniere', 'plumes').b('body', -2.2, 21, -7.5, 4.4, 1.4, 7, 'criniere', 'plumes').lr('body', -4, 12.4, 6, 1.2, 6, 4, 'robe', 'plumes')
    c.bone('neck', (0, 18, -7.5), None, (24, 0, 0)); c.b('neck', -2.9, 15.2, -13, 5.8, 6.4, 6.5, 'criniere', 'plumes').b('neck', -2.3, 14, -12.6, 4.6, 2, 6, 'gorge', 'plumes')
    c.bone('head', (0, 19.5, -12.2), 'neck', (-20, 0, 0)); c.b('head', -3.1, 17, -17, 6.2, 5.8, 5.6, 'face').b('head', -1.9, 17.7, -22.4, 3.8, 2.9, 5.8, 'museau').b('head', -1.5, 20.3, -21, 3, .9, 4.4, 'face').b('head', -.9, 19.4, -22.9, 1.8, 1.3, .9, 'nez', 'uni')
    c.lr('head', -4, 16.6, -14.6, 1.6, 5, 2.8, 'gorge', 'plumes').b('head', -2, 22.6, -16, 4, .8, 4.6, 'selle').lr('head', -2.7, 20.3, -17.4, 1.5, 1.1, .6, 'oeil', 'uni').lr('head', -2.9, 21.4, -17.6, 2.1, .7, 1, 'selle', 'uni').lr('head', -1.8, 16.6, -21.8, .6, 1.4, .7, 'croc', 'uni')
    c.bone('jaw', (0, 17.8, -16.6), 'head', (10, 0, 0)); c.b('jaw', -1.6, 16.4, -21.2, 3.2, 1.3, 5.2, 'museau').b('jaw', -1.1, 17.6, -20.6, 2.2, .4, 4.2, 'gueule', 'uni')
    c.bones('ear_r', (-2, 22.6, -13.2), 'head', (-6, 0, -10)); c.lr('ear_r', -3.1, 22.2, -13.6, 2.2, 2.6, 1.3, 'selle').lr('ear_r', -2.7, 22.4, -13.9, 1.3, 1.9, .5, 'oreille', 'uni').lr('ear_r', -2.6, 24.7, -13.4, 1.1, .9, .9, 'selle')
    for n, z, w in (('1', -5.6, 2.5), ('2', 7.4, 2.5)):
        c.bones('leg_r'+n, (-2.5, 13, z)); k = 'leg_r'+n
        c.lr(k, -4.1, 7, z-1.9, 2.9, 6.8, 4 if n == '2' else 3.4, 'robe', 'plumes').lr(k, -3.6, 1.2, z-(.2 if n == '2' else 1), 2, 6.2, 2, 'patte').lr(k, -4, 0, z-2.4, 2.8, 1.5, 4.2, 'pied')
    c.bone('tail', (0, 19, 10), None, (-52, 0, 0)); c.b('tail', -1.2, 17.8, 9, 2.4, 2.4, 6.4, 'robe', 'plumes'); c.bone('tail2', (0, 19, 14.4), 'tail', (14, 0, 0)); c.b('tail2', -1.6, 17.4, 14, 3.2, 3.2, 6.5, 'selle', 'plumes').b('tail2', -1.1, 17.9, 20.3, 2.2, 2.2, 2.2, 'criniere', 'plumes')

for f in (muaddib, cielago, sandtrout, desert_hawk, kit_fox, scorpion, kulon, caladan_bull, panther_fish, sea_bird, war_hound, foundry_rat, smog_crow, peacock, park_deer, imperial_lion, laza_tiger, moor_goat, d_wolf, cielago_messenger): f()

if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    for c in C.tous: c.ecrit(sys.argv[1])
    print(len(C.tous), 'creatures')
    if len(sys.argv) > 2:
        W, H = 330, 250; s = Image.new('RGB', (W*6, (H+18)*((len(C.tous)+2)//3)), (24, 22, 20)); d = ImageDraw.Draw(s)
        FOND = dict(caladan_bull=0, panther_fish=0, sea_bird=0, war_hound=1, foundry_rat=1, smog_crow=1, peacock=2, park_deer=2, imperial_lion=2, laza_tiger=1, moor_goat=0)
        for i, c in enumerate(C.tous):
            fond = [(120, 145, 120), (125, 122, 126), (150, 165, 125)][FOND[c.nom]] if c.nom in FOND else (196, 160, 108)
            for j, yaw in enumerate((38, 205)):
                x, y = (i % 3*2+j)*W, i//3*(H+18); s.paste(c.rendu(yaw, W, H, fond), (x, y+18)); d.text((x+6, y+3), c.nom, fill=(240, 230, 210))
        s.save(sys.argv[2])
