"""Jubba: the Fremen cloak worn OVER the stillsuit, in its own Curios slot (Manteau.java). One generator for the player and the NPC.

tenue_jubba.py <assets/dune_pillards[,other]> [<kubejs assets/dune>]           relief/tenue_jubba.json, its two textures, the icons
tenue_jubba.py --check <assets/dune_pillards>                                  no shared plane with the stillsuit, nothing floats
tenue_jubba.py --preview <assets/dune_pillards> <assets/minecolonies> <player skins dir> <out dir>

Parts carry a slot: "cloak" (always), "hood_up" or "hood_down". Both cloths share the relief, only the texture changes.
The Fremen of pnj_dune.py (pn_sandwatcher) wears manteau() over tenue_distille.corps(): same boxes, same pixels rules.
"""
import json, os, shutil, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from relief_pillards import MAT, R

MAT.update(j_ocre='9a7a45', j_clair='ab8b56', j_ombre='735933', j_ourlet='574228',
           j_lin='b9a98a', j_lin2='9c8c6e', j_linb='74674e')
TOILES = {'': ('j_ocre', 'j_clair', 'j_ourlet', 'j_ombre'), '_linen': ('j_lin', 'j_lin', 'j_linb', 'j_lin2')}   # cloth, edges, frayed hem, folds


PLI = (11, 4.2)    # hinge of the back cape when the wearer crouches: height, and depth of its outer face (no slit shows)


def pan(r, x, y, z, w, h, d, mat, rot, piv, bord=None, miroir=False):
    """a piece of the long back, cut at the hinge: the top follows the chest, the bottom keeps hanging (CoucheRelief.java)"""
    pose = r.lr if miroir else r.b
    haut, bas = min(y+h, PLI[0])-y, y+h-max(y, PLI[0])
    if haut > 0: pose('body', x, y, z, w, haut, d, mat, rot, piv, anim='cape', bord=None if bas > 0 else bord, sans_bas=bas > 0)
    if bas > 0: pose('body', x, max(y, PLI[0]), z, w, bas, d, mat, rot, piv, anim='cape', bord=bord, sans_haut=haut > 0,
                     pli=(PLI[0]-piv[1], PLI[1]-piv[2]))


def manteau(r, toile=''):
    c, c2, b, o = TOILES[toile]
    # shoulders: yoke lying on the suit pads
    r.b('body', -5.5, -1.1, 2.1, 11, 3.2, 1.5, c, (8, 0, 0), bord=b)
    r.lr('body', -6, -1.2, -2.9, 2.6, 1.5, 5.8, c2, (0, 0, -9), bord=b)
    # two open front panels, the chest of the suit stays in view
    r.lr('body', -5.5, -.1, -4.4, 2.5, 10.6, 1, c, (2, 0, 3)); r.lr('body', -3.2, 0, -4.5, .7, 10.4, 1.2, o, (2, 0, 3))
    r.lr('right_leg', -3.6, -1.4, -4.3, 2.6, 8.6, .9, c, (0, 0, 4), bord=b, anim='pan')
    # sides, behind the arms
    pan(r, -5.3, 1.2, 2.2, 1.1, 16, 1.6, o, (5, 0, 3), (0, 0, 2.6), miroir=True)
    # back: long cape, folds, frayed hem
    pan(r, -5.3, .4, 3.3, 10.6, 18.6, .9, c, (5, 0, 0), (0, 0, 2.9), bord=b)
    pan(r, -3.7, 1.6, 4.05, 1, 16.6, .6, o, (5, 0, 0), (0, 0, 2.9), miroir=True)
    pan(r, -.6, 1.6, 4.05, 1.2, 17, .6, o, (5, 0, 0), (0, 0, 2.9))
    for x, l in ((-5.1, 1.6), (-3.2, .9), (-1.2, 2), (.9, 1.2), (2.6, 1.8), (4.2, .8)):
        pan(r, x, 18.8, 3.35, 1, l, .7, b, (5, 0, 0), (0, 0, 2.9))
    # wide half sleeves, the forearm of the suit in view
    r.lr('right_arm', -4.6, -3.4, -3.1, 6, 5.6, 6.2, c, (0, 0, -4), bord=b); r.lr('right_arm', -4.9, 2, -3.3, 4.2, 2.9, 6.6, c2, (0, 0, -2), bord=b)
    # scarf crossing the throat
    r.b('head', -5, -.9, -5.4, 10, 1.8, 1.4, c2, (6, 0, 0)); r.b('body', -4.4, .1, -4.9, 6.4, 1.7, 1, c2, (0, 0, 22), bord=o)


def capuche(r, levee, toile=''):
    c, c2, b, o = TOILES[toile]
    if levee:
        r.b('head', -5.4, -9.5, -4.9, 10.8, 1.7, 10.4, c, bord=b); r.lr('head', -5.6, -8.2, -5.2, 1.3, 9, 10.4, c, bord=b)
        r.b('head', -5.3, -8.4, 4.7, 10.6, 7, 2.2, c); r.b('head', -5.5, -2.6, 4.2, 11, 5.2, 3.6, c, (-8, 0, 0), bord=b)
        r.b('head', -3.3, -7.2, 6.4, 6.6, 4.8, 1, o); r.b('head', -3.6, 1.6, 6, 7.2, 2.6, 1.9, o, (-12, 0, 0))
        r.b('head', -5.65, -9.1, -5.9, 11.3, 1.1, 1.2, c2)
    else:   # thrown back: thick enough to hide the rolled hood of the suit (its grey plate at the nape)
        r.b('head', -5.4, -3.3, 3.7, 10.8, 4.6, 4.1, c, (-12, 0, 0), bord=b); r.b('head', -4.2, .4, 6.1, 8.4, 3.2, 2, c2, (-14, 0, 0))
        r.b('head', -3.4, -2.5, 7.1, 6.8, 2.2, 1, o, (-12, 0, 0)); r.lr('head', -6, -1.7, -4.3, 1.4, 2.7, 9, c)


def complet(r, levee, toile=''):
    manteau(r, toile); capuche(r, levee, toile)


def porteur(r):
    """the Fremen who wears it: bare stillsuit, cloak, hood up"""
    import tenue_distille as D
    D.corps(r); complet(r, True)


def modele(toile=''):
    r = R('tenue_jubba'); n = []
    for f, slot in ((manteau, 'cloak'), (lambda r, t: capuche(r, True, t), 'hood_up'), (lambda r, t: capuche(r, False, t), 'hood_down')):
        f(r, toile); n += [slot]*(len(r.p)-len(n))
    return r, n


def cuit(toile=''):
    """(relief, texture) of one cloth"""
    import tenues_joueur as J
    r, slots = modele(toile)
    with tempfile.TemporaryDirectory() as t:
        r.ecrit([t]); j = json.load(open(f'{t}/relief/{r.nom}.json')); im = Image.open(f'{t}/textures/relief/{r.nom}.png').convert('RGBA').copy()
    for q, e, s in zip(r.p, j['parts'], slots):
        e['slot'] = s
        if 'arm' in q['o']: e['slim'] = J.mince(q, e)
    return j, im


def porte(j, levee, slim=False):
    """what CoucheManteau.java draws"""
    import tenues_joueur as J
    return J.porte(j, ('cloak', 'hood_up' if levee else 'hood_down'), slim)


def icone(j, im):
    """32x32: the cloak alone, hood up, seen from the front left"""
    import apercu_relief as A
    a = np.array(A.rendu(np.zeros((64, 64, 4), 'uint8'), [(porte(j, True), np.array(im))], 24, 9)).astype(float)
    plein = (np.abs(a-a[0, 0]).sum(2) > 0).astype(float); ys, xs = np.nonzero(plein)
    a, plein = a[ys.min():ys.max()+1, xs.min():xs.max()+1], plein[ys.min():ys.max()+1, xs.min():xs.max()+1]
    h, w = plein.shape; k = 30/max(h, w); n = max(1, round(w*k)), max(1, round(h*k))
    red = lambda c: np.array(Image.fromarray(c.astype('float32')).resize(n, Image.BOX))
    al = red(plein); rgb = np.stack([red(a[..., i]*plein)/np.maximum(al, 1e-6) for i in range(3)], -1)
    s = np.zeros((32, 32, 4), 'uint8'); y, x = (32-n[1])//2, (32-n[0])//2; ok = al > .5
    s[y:y+n[1], x:x+n[0]][ok] = np.dstack([np.clip((rgb-110)*1.12+110, 0, 255), np.full(al.shape, 255)])[ok]
    m = s[..., 3] > 0; b = np.pad(m, 1); s[(b[:-2, 1:-1]|b[2:, 1:-1]|b[1:-1, :-2]|b[1:-1, 2:])&~m] = (18, 16, 20, 255)
    return Image.fromarray(s)


def ecrire(reliefs, dune=None):
    ref = None
    for t in TOILES:
        j, im = cuit(t); assert ref in (None, j), 'one relief for both cloths'; ref = j
        for d in reliefs:
            json.dump(j, open(f'{d}/relief/tenue_jubba.json', 'w')); im.save(f'{d}/textures/relief/tenue_jubba{t}.png')
        if dune:
            icone(j, im).save(f'{dune}/textures/item/jubba{t}.png')


# ---------------------------------------------------------------- checks
def boites(rel, pose):
    import apercu_relief as A
    for i, p in enumerate(rel['parts']):
        b = p['boxes'][0]; g = np.array(b['grow'], float); a = np.array(b['from'])-g; c = a+np.array(b['size'])+2*g
        yield i, p, A.rot(p['rot']), np.array(p['pos'], float)+np.array(pose[p['bone']][:3]), a, c


def plans(ar):
    """faces of the cloak lying in the same plane as a face of the suit or of the cloak: they would flicker"""
    import apercu_relief as A, tenues_joueur as J
    suit = json.load(open(f'{ar}/relief/tenue_stillsuit.json')); jub = json.load(open(f'{ar}/relief/tenue_jubba.json')); mal = set()
    for slim in (False, True):
        for levee in (True, False):
            v = [('suit',)+x for x in boites(J.porte(suit, slim=slim), A.OS)]+[('cloak',)+x for x in boites(porte(jub, levee, slim), A.OS)]
            F = []
            for nom, i, p, M, pos, a, c in v:
                for ax in range(3):
                    for s in (0, 1):
                        n = M[:, ax]*(1 if s else -1); m = (a+c)/2; m[ax] = (a, c)[s][ax]; w = M@m+pos
                        F.append((nom, i, p, n, float(n@w), M, pos, a, c, ax, s))
            for x, f in enumerate(F):
                for g in F[x+1:]:
                    if (f[0] == g[0] == 'suit') or (f[0], f[1]) == (g[0], g[1]) or f[3]@g[3] < .9999 or abs(f[4]-g[4]) > .008: continue
                    o = [k for k in range(3) if k != f[9]]; L = [np.linspace(f[7][k]+.03, f[8][k]-.03, 14) for k in o]; P = np.zeros((196, 3))
                    P[:, o[0]], P[:, o[1]] = [q.ravel() for q in np.meshgrid(*L)]; P[:, f[9]] = (f[7], f[8])[f[10]][f[9]]
                    Q = ((P@f[5].T+f[6])-g[6])@g[5]; o2 = [k for k in range(3) if k != g[9]]
                    dedans = np.all([(Q[:, k] > g[7][k]+.02)&(Q[:, k] < g[8][k]-.02) for k in o2], 0)
                    if not dedans.any(): continue
                    W = P[dedans]@f[5].T+f[6]+f[3]*.03; cache = np.zeros(len(W), bool)      # hidden under another box: nothing to see
                    for h in v:
                        K = (W-h[4])@h[3]; cache |= ((K > h[5])&(K < h[6])).all(1)
                    if not cache.all(): mal.add((f[0], f[2]['bone'], f[1], g[0], g[2]['bone'], g[1], 'xyz'[f[9]]+'-+'[f[10]]))
    return sorted(mal)


def flotte(ar):
    """a part must touch the body or a chain of parts that touches it"""
    import apercu_relief as A
    from tenues_joueur import OS_MINCE
    jub = json.load(open(f'{ar}/relief/tenue_jubba.json')); mal = []
    for slim in (False, True):
        corps = dict(A.OS, **OS_MINCE) if slim else A.OS
        for levee in (True, False):
            v = [(p['bone'], pos, M, a, c) for i, p, M, pos, a, c in boites(porte(jub, levee, slim), corps)]
            v = [(o, np.array(q[:3], float), np.eye(3), np.array(q[3:6], float)-1.7, np.array(q[3:6], float)+np.array(q[6:9])+1.7) for o, q in corps.items()]+v   # 1.7: thickness of the suit
            def dans(a, b):
                P = np.stack(np.meshgrid(*[np.linspace(a[3][i], a[4][i], max(3, int((a[4][i]-a[3][i])*4))) for i in range(3)]), -1).reshape(-1, 3)@a[2].T+a[1]
                K = (P-b[1])@b[2]; return bool(((K >= b[3]-.12)&(K <= b[4]+.12)).all(1).any())
            tient = set(range(len(corps)))
            while True:
                n = {i for i in range(len(v)) if i not in tient and any(v[k][0] == v[i][0] and (dans(v[i], v[k]) or dans(v[k], v[i])) for k in tient)}
                if not n: break
                tient |= n
            mal += [(slim, levee, v[i][0], i-len(corps)) for i in range(len(v)) if i not in tient]
    return mal


def planches(ar, am, peaux, out):
    import apercu_relief as A, tenues_joueur as J
    from PIL import ImageDraw
    o = lambda f: np.array(Image.open(f).convert('RGBA')); os.makedirs(out, exist_ok=True); S = 8
    ld = lambda n, t=None: (json.load(open(f'{ar}/relief/{n}.json')), o(f'{ar}/textures/relief/{t or n}.png'))
    steve, alex = o(f'{peaux}/wide/steve.png'), o(f'{peaux}/slim/alex.png'); mince = dict(A.OS, **J.OS_MINCE); suit = ld('tenue_stillsuit')
    V = (('front', 0), ('3/4', 35), ('side', 90), ('back', 180), ('back 3/4', 215))
    def rang(toile, levee, slim, distille=True):
        j, t = ld('tenue_jubba', 'tenue_jubba'+toile)
        return [A.rendu(alex if slim else steve, ([(J.porte(suit[0], slim=slim), suit[1])] if distille else [])+[(porte(j, levee, slim), t)], y, S, mince if slim else A.OS) for _, y in V]
    pnj = o(f'{am}/textures/entity/citizen/pnj/sandwatchermale1.png')
    lignes = [('player, ochre, hood up', rang('', True, False)), ('player, ochre, hood down', rang('', False, False)), ('NPC sand watcher', [A.rendu(pnj, [ld('pn_sandwatcher')], y, S) for _, y in V]),
              ('slim, linen, hood down', rang('_linen', False, True)), ('slim, linen, hood up', rang('_linen', True, True)), ('no stillsuit, ochre, hood up', rang('', True, False, False))]
    w, h = lignes[0][1][0].size; m = 20
    for k in (0, 3):
        s = Image.new('RGB', (w*5, (h+m)*3), (40, 36, 32)); d = ImageDraw.Draw(s)
        for y, (n, ims) in enumerate(lignes[k:k+3]):
            for x, i in enumerate(ims): s.paste(i, (x*w, y*(h+m)+m)); d.text((x*w+6, y*(h+m)+4), f'{n}, {V[x][0]}', fill=(240, 230, 210))
        s.save(f'{out}/jubba_{1+k//3}.png')


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == '--check':
        p, f = plans(a[1]), flotte(a[1])
        for x in p: print('SAME PLANE', *x)
        for x in f: print('FLOATS', *x)
        print('jubba', 'FAILED' if p or f else 'ok'); sys.exit(bool(p or f))
    elif a[0] == '--preview': planches(*a[1:5])
    else: ecrire(a[0].split(','), a[1] if len(a) > 1 else None)
