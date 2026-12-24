"""House Synoche of Enfeil (the army of the night landing): four soldiers in the validated House style.
usage: synoche_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw...]]
Marker of a soldier: "dune:synoche/<job>" (PnjRenderer). Nothing in the pack summons them yet: see docs/ENFEIL.md.
Foot soldier and officer follow the production pictures; the marksman's kit and the tower guard are ours."""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H
from relief_pillards import R, MAT
P = H.P
# burnt straw, black, worn steel; the pale rain blue is only a mark of rank
MAT.update(sy_paille='6a573e', sy_brun='3c3126', sy_clair='a08a64', sy_noir='1a1a1d', sy_mat='29282b', sy_acier='717c84', sy_acier2='474f57', sy_bleu='9fc3cf', sy_bleu2='3d5a68')
P.update(sy=dict(a='sy_brun', b='sy_noir', c='sy_paille', m='sy_acier', s='sy_noir', l='sy_bleu', t='sy_clair', p='peau_c', n='sy_bleu'))


def disque(r, y, t, ep, m, os_='head', bord=None, cz=0):
    """Octagon: a square and the same square turned by 45 degrees. t = width across the flats."""
    k = t * .74
    r.b(os_, -t/2, y, cz-k/2+t*.06, t, ep, k*.88, m, bord=bord); r.b(os_, -k*.44, y-.02, cz-t/2, k*.88, ep, t, m, bord=bord)
    r.b(os_, -k/2, y+.03, cz-k/2, k, ep, k, m, (0, 45, 0), (0, y, cz), bord=bord)

def chapeau(r, large=17.5, haut=-6.6, m='sy_brun', n=6, pas=1.15):
    """Very wide ribbed cone, wider than the shoulders."""
    for i in range(n): disque(r, haut-pas*(i+1), large*(1-i/n)+1.2, pas+.25, m, bord='sy_noir')
    pente = math.degrees(math.atan2(pas*n, large/2)); l = math.hypot(pas*n, large/2)
    for k in range(8):                                                    # pale ribs from the tip to the rim
        r.b('head', -.4, haut-pas*n-1.8, -l-.5, .8, 1.5, l+.6, 'sy_clair', (pente, 45*k+22.5, 0), (0, haut-pas*n-.4, 0))
    r.b('head', -.9, haut-pas*n-1.6, -.9, 1.8, 1.6, 1.8, 'sy_noir')

def masque(r, bas_seul=True):
    r.b('head', -4.4, -3.6, -4.9, 8.8, 4, 1.4, 'sy_noir'); r.b('head', -.6, -4.6, -5.8, 1.2, 4.8, 1.4, 'sy_acier2')      # half mask and its ridge
    r.lr('head', -3.6, -2.6, -5.3, 2.4, .6, .7, 'sy_mat'); r.lr('head', -3.4, -1.3, -5.3, 2.2, .6, .7, 'sy_mat')
    r.b('head', -4.7, -3.2, -4.2, 9.4, 3.6, 8.8, 'sy_noir'); r.b('head', -4.5, -8.3, -4.5, 9, 2.2, 9, 'sy_noir'); r.b('head', -4.5, -7, .2, 9, 5, 4.6, 'sy_noir')

def col(r, h=2.6):
    for i in range(3): r.b('body', -4.6+.3*i, -h+.95*i, -3.6-.1*i, 9.2-.6*i, .8, 7.2, 'sy_paille' if i % 2 else 'sy_brun')
    r.b('body', -5.4, -.3, -3.3, 10.8, 1.6, 6.6, 'sy_brun', bord='sy_paille')

def cuirasse(r, fine=0):
    r.b('body', -4.7+fine, .9, -3.3, 9.4-2*fine, 6.8, 6.4, 'sy_paille', bord='sy_brun')
    for i, x in enumerate((-3.4, -1.7, 1.1, 2.8)): r.b('body', x, 1.4, -3.75, .6, 5.8, .7, 'sy_clair' if i in (1, 2) else 'sy_brun')
    for y in (2.4, 4.4, 6.3): r.b('body', -4.3+fine, y, -3.9, 8.6-2*fine, .55, .7, 'sy_brun')      # raised crosspieces
    r.b('body', -4.3+fine, 1.6, 2.9, 8.6-2*fine, 5.6, .8, 'sy_brun', bord='sy_clair')
    r.b('body', -4.8+fine, 7.6, -3.4, 9.6-2*fine, 2.2, 6.8, 'sy_noir')
    for x in (-3.6, -1.7, .2, 2.1): r.b('body', x+.35, 8.3, -3.8, .7, .7, .6, 'sy_acier')

def tassettes(r, long=3, w=3.1):
    """Skirt of overlapping strips."""
    for i in range(long):
        m, e = ('sy_paille', 'sy_brun')[i % 2], .22*i
        r.b('body', -w/2-e, 9.6+i*2, -3.7-e, w+2*e, 2.3, .9, m, anim='pan', force=.6, piv=(0, 9.8, -3.2), bord='sy_noir')
        r.lr('body', -5-e, 9.6+i*2, -3.4-e, 3, 2.3, .9, m, anim='pan', force=.45, piv=(-3, 9.8, -3), bord='sy_noir')
        r.lr('body', -5.5-e, 9.6+i*2, -2.4, 1, 2.3, 4.8, m, (0, 0, 5), (-5, 9.6, 0), bord='sy_noir')
        r.b('body', -4.4-e, 9.6+i*2, 2.6+e, 8.8+2*e, 2.3, .9, m, anim='cape', force=.5, piv=(0, 9.8, 2.6), bord='sy_noir')

def manches(r, calotte='sy_acier', n=4):
    for i in range(n): r.lr('right_arm', -4.1+.12*i, -.9+i*1.75, -2.9+.1*i, 5.3-.12*i, 2, 5.8-.2*i, ('sy_brun', 'sy_paille')[i % 2], (0, 0, -5+i), bord='sy_noir')
    if calotte: r.lr('right_arm', -4.9, -3.5, -3.4, 6, 2.9, 6.8, calotte, (0, 0, -9), bord='sy_acier2'); r.lr('right_arm', -4.3, -4.1, -2.6, 4.6, 1, 5.2, calotte, (0, 0, -9))
    r.lr('right_arm', -3.5, 6.1, -2.6, 5, 2.1, 5.2, 'sy_acier2', bord='sy_noir'); r.lr('right_arm', -3.4, 8.2, -2.4, 4.7, 2.1, 4.8, 'sy_noir')

def jambes(r, tibia='sy_brun', bord='sy_paille'):
    r.lr('right_leg', -2.5, .4, -2.5, 5, 6, 5, 'sy_noir'); r.lr('right_leg', -2.4, 5.6, -3.3, 4.8, 1.7, 1.4, 'sy_acier2')
    r.lr('right_leg', -2.5, 7.2, -3, 5, 3.4, 5.6, tibia, bord=bord); r.lr('right_leg', -2.7, 10.3, -3.8, 5.4, 1.8, 6.6, 'sy_noir')

def fourreau(r, long=13, x=5.2, dz=-1.6):
    r.b('body', x, 8.4, -1.4+dz, 1.1, long, 1.7, 'sy_noir', (62, 0, -3), (x+.5, 9, 0)); r.b('body', x-.2, 8.2, -1.7+dz, 1.5, .8, 2.3, 'sy_acier', (62, 0, -3), (x+.5, 9, 0))
    r.b('body', x+.1, 4.6, -1+dz, .9, 3.7, 1, 'sy_clair', (62, 0, -3), (x+.5, 9, 0))

def guard(r):      # foot soldier with the sabre
    chapeau(r); masque(r); col(r); cuirasse(r); tassettes(r); manches(r); jambes(r); fourreau(r)

def archer(r):     # marksman: narrower hat pushed back over a rangefinder, bare right shoulder, quiver of charges
    chapeau(r, 12.4, -7, 'sy_noir', 4, 1.0); masque(r)
    r.b('head', -4.6, -6.6, -5.4, 9.2, 2.2, 1.2, 'sy_acier2'); r.b('head', -3.6, -6.9, -7.4, 2.9, 2.8, 2.6, 'sy_noir', bord='sy_acier'); r.b('head', -2.8, -6.1, -7.8, 1.3, 1.3, .6, 'sy_bleu')
    col(r, 1.8); cuirasse(r); tassettes(r, 2); manches(r, None); jambes(r)
    r.b('left_arm', -1.1, -3.5, -3.4, 6, 2.9, 6.8, 'sy_acier', (0, 0, 9), bord='sy_acier2'); r.b('left_arm', 2.9, -2.6, -3.7, 1.3, 7.6, 7.4, 'sy_brun', (0, 0, -3), bord='sy_clair')   # firing shield on the forward arm
    r.b('body', -3.9, -.4, 3.6, 7.8, 8.6, 2.6, 'sy_noir', bord='sy_acier2')
    for x in (-3.1, -.85, 1.4): r.b('body', x, -2.6, 4.1, 1.7, 3.2, 1.7, 'sy_acier'); r.b('body', x+.35, -3.1, 4.45, 1, .7, 1, 'sy_bleu')
    for a in (1, -1): r.b('body', -.6, .4, -4.1, 1.2, 8.6, .6, 'sy_noir', (0, 0, 32*a), (0, 4.6, 0))

def officer(r):    # antennae of the mantis, fan of points, stepped shoulders; the blue panel at the back marks the rank
    r.b('head', -4.8, -9, -4.8, 9.6, 5.8, 9.6, 'sy_noir'); r.b('head', -3.9, -10.1, -3.9, 7.8, 1.4, 7.8, 'sy_noir'); r.b('head', -.6, -10.7, -5.2, 1.2, 4.6, 9.8, 'sy_acier2')
    r.b('head', -4.5, -3.8, -4.9, 9, 4, 9.2, 'sy_noir'); r.b('head', -4.9, -6.9, -5.6, 9.8, 1.1, 1.4, 'sy_acier'); r.b('head', -3.6, -5.6, -5.3, 7.2, 1, .8, 'sy_bleu')
    r.b('head', -.7, -4.6, -6.1, 1.4, 4.9, 1.6, 'sy_acier'); r.lr('head', -3.8, -3.6, -5.4, 2.8, 3.2, .9, 'sy_mat', (0, 14, 0))
    for i, (a, l) in enumerate(((0, 8), (24, 7.2), (-24, 7.2), (48, 6), (-48, 6), (70, 4.8), (-70, 4.8))):
        z = 4.3+.12*i; r.b('head', -1, -8-l, z, 2, l, .8, 'sy_paille', (0, 0, a), (0, -6, z), bord='sy_noir'); r.b('head', -.45, -9.6-l, z+.1, .9, 1.8, .6, 'sy_clair', (0, 0, a), (0, -6, z))
    for i in range(3): r.lr('head', -3.2, -9.4-5.4*(i+1), -3.6+.2*i, .75-.12*i, 5.8, .75-.12*i, ('sy_noir', 'sy_noir', 'sy_bleu')[i], (14, 0, -24), (-2.8, -9.4, -3.2))
    col(r, 2); cuirasse(r, .5); tassettes(r, 4, 2.6); manches(r, None); jambes(r, 'sy_noir', 'sy_acier'); fourreau(r, 9)
    for i in range(3): r.lr('right_arm', -4.6-1.1*i, -3-1.5*i, -3.5+.35*i, 6.2-.5*i, 1.5, 7-.7*i, ('sy_paille', 'sy_acier2', 'sy_noir')[i], (0, 0, 16), (-1, -2, 0), bord='sy_noir' if i < 2 else 'sy_acier')
    r.lr('right_leg', -1.3, 3.6, -4.2, 2.6, 2.6, 1.4, 'sy_acier', (0, 0, 45))
    r.b('body', -2.6, 8.4, 3.3, 5.2, 11.6, .8, 'sy_bleu2', (4, 0, 0), (0, 8.4, 3.4), 'cape', bord='sy_bleu')

def knight(r):     # guard of the tower: closed oval helm like the Okimora, heavy black plates, blue slit
    r.b('head', -5, -9.4, -5, 10, 10, 10, 'sy_noir'); r.b('head', -4.1, -11, -4.1, 8.2, 1.8, 8.2, 'sy_noir'); r.b('head', -2.9, -12.2, -2.9, 5.8, 1.4, 5.8, 'sy_mat')
    r.b('head', -4.1, -8.9, -5.9, 8.2, 9.2, 1.2, 'sy_mat', bord='sy_acier2'); r.b('head', -.8, -10.4, -6.5, 1.6, 10.6, 1.2, 'sy_acier2')
    r.lr('head', -3.7, -5.2, -6.2, 2.7, .8, .7, 'sy_bleu'); r.lr('head', -5.8, -7, -2.6, 1.1, 6, 5.2, 'sy_acier2')
    col(r, 1.6); r.b('body', -5.3, .4, -3.9, 10.6, 8, 7.8, 'sy_noir', bord='sy_acier2'); r.lr('body', -4.6, 1.2, -4.7, 4.1, 4.4, 1.2, 'sy_mat', bord='sy_acier')
    for y in (6, 7.5): r.b('body', -3.8, y, -4.4, 7.6, 1, .9, 'sy_acier2')
    r.b('body', -5.1, 8.3, -3.8, 10.2, 1.8, 7.6, 'sy_brun', bord='sy_paille'); tassettes(r, 2, 3.4); jambes(r, 'sy_noir', 'sy_acier')
    r.lr('right_leg', -3, .6, -3.2, 5.6, 4.6, 6, 'sy_mat', bord='sy_acier2')
    for i in range(3): r.lr('right_arm', -5.8+.5*i, -4.2+2.5*i, -4.1+.4*i, 7.3-.6*i, 2.9, 8.2-.8*i, ('sy_noir', 'sy_mat', 'sy_noir')[i], (0, 0, -7), bord='sy_acier')
    r.lr('right_arm', -3.8, 4.4, -2.9, 5.5, 4, 5.8, 'sy_acier2', bord='sy_noir'); r.lr('right_arm', -3.5, 8.3, -2.5, 4.9, 2.1, 5, 'sy_noir')
    r.b('body', -4.4, .8, 3.6, 8.8, 7.4, 1.8, 'sy_mat', bord='sy_acier2'); r.b('body', -1, 1.6, 5.1, 2, 5.6, .6, 'sy_bleu')

# --- weapons, blade toward -y, edge toward +z (tools/armes_dune.py). Drawn only: the items are not registered.
def sabre(r):
    import armes_dune as W
    W.poignee(r, 2.4, 6, 'sy_noir', 'sy_paille', 1.2); W.c(r, 6, 6.8, -.9, .9, 1.7, 'sy_acier2'); W.c(r, -2.4, -3.1, -1.9, 1.9, 2.4, 'sy_acier2'); W.c(r, -3.1, -3.9, -1, 1.1, 1.3, 'sy_clair')
    y, n = -3.9, 11
    for i in range(n):                                                    # slow curve, the tip swept back
        z = -2.6*(i/n)**2; l = 2.15; e = .85-.03*i; w = 1.05-(.55*(i-n+2)/2 if i >= n-2 else 0)
        W.c(r, y, y-l, z-w, z+w-.35, e, 'sy_mat', rot=(0, 0, 0)); W.c(r, y, y-l, z+w-.4, z+w, e*.45, 'sy_acier'); W.c(r, y, y-l, z-w-.15, z-w+.25, e*1.35, 'sy_noir'); y -= l-.02
    W.c(r, y, y-1.2, -2.9, -2.35, .4, 'sy_acier')

def fusil(r):
    import armes_dune as W
    c = W.c
    c(r, 9, 13.5, -1.5, 2.6, 1.5, 'sy_noir'); c(r, 13.5, 14.2, -1.7, 2.8, 1.8, 'sy_paille'); c(r, 2, 9.2, -1.4, .7, 1.3, 'sy_brun')                      # stock
    c(r, -9, 2.4, -2.1, .6, 2, 'sy_mat', bord='sy_acier2'); c(r, -.4, 1.4, .5, 4.4, 1.2, 'sy_paille'); c(r, -5.6, -2.8, .5, 3, 1.6, 'sy_noir', bord='sy_acier'); c(r, -5, -3.4, 2.7, 3.5, 1.2, 'sy_bleu')
    for i in range(6): c(r, -10.2-i*2.3, -8.6-i*2.3, -2-.02*i, .2, 1.9-.12*i, ('sy_paille', 'sy_brun')[i % 2], bord='sy_noir')                          # laminated shroud, like the sleeves
    c(r, -29, -8, -1.5, -.5, .8, 'sy_noir'); c(r, -30.6, -28.4, -1.9, -.1, 1.5, 'sy_acier2'); c(r, -30.9, -30.5, -1.3, -.7, .7, 'sy_bleu')
    c(r, -7, .4, -3.6, -2.6, 1, 'sy_noir', bord='sy_acier'); c(r, -7.4, -6.9, -3.5, -2.7, .8, 'sy_bleu'); c(r, -5.6, -4.8, -2.8, -2, .7, 'sy_acier'); c(r, -1.8, -1, -2.8, -2, .7, 'sy_acier')
ARMES = dict(lame_synoche=(sabre, 34, 6.8), fusil_synoche=(fusil, 45, 14.2))

METIERS = dict(guard=guard, archer=archer, officer=officer, knight=knight)

def ecrire(reliefs, mc):
    """reliefs, base textures; returns the entry of _regles.json"""
    for n, f in METIERS.items():
        r = R('sy_'+n); f(r); r.ecrit(reliefs)
        for t in 'abdw':
            im = H.base('sy', 'garde', t, False)
            for d in mc:
                q = f'{d}/textures/entity/citizen/synoche'; os.makedirs(q, exist_ok=True); im.save(f'{q}/{n}male1_{t}.png')
    import armes_dune as W
    W.rp.MAT.update({k: v for k, v in MAT.items() if k.startswith('sy_')})
    for n, (f, lon, bas) in ARMES.items():
        r = W.rp.R('arme_'+n); f(r); r.ecrit(reliefs)
        for d in reliefs:
            q = f'{d}/relief/arme_{n}.json'; j = json.load(open(q)); j.update(longueur=lon, bas=bas, fusil=n.startswith('fusil')); json.dump(j, open(q, 'w'))
    return dict(defaut='sy_guard', **{n: 'sy_'+n for n in METIERS})

if __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(','); e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['synoche'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        import numpy as np, apercu_relief as A
        from PIL import Image
        i = a.index('--preview'); yaws = [float(y) for y in a[i+2:]] or [0, 35, 90, 180, 215]
        o = lambda f: np.array(Image.open(f).convert('RGBA')); L = []
        for n in METIERS:
            for j, y in enumerate(yaws):
                L.append(A.rendu(o(f'{mc[0]}/textures/entity/citizen/synoche/{n}male1_{"abdwa"[j%5]}.png'), [(json.load(open(f'{reliefs[0]}/relief/sy_{n}.json')), o(f'{reliefs[0]}/textures/relief/sy_{n}.png'))], y, 10, ciel=24))
        w, h = L[0].size; k = len(yaws); s = Image.new('RGB', (w*k, h*len(METIERS)))
        for j, x in enumerate(L): s.paste(x, (j % k*w, j//k*h))
        s.save(a[i+1]); L = []; vide = np.zeros((64, 64, 4), 'uint8')
        for n in ARMES:
            for y in (90, 60, -50): L.append(A.rendu(vide, [(json.load(open(f'{reliefs[0]}/relief/arme_{n}.json')), o(f'{reliefs[0]}/textures/relief/arme_{n}.png'))], y, 10, ciel=32))
        w, h = L[0].size; s = Image.new('RGB', (w*len(L), h))
        for j, x in enumerate(L): s.paste(x, (j*w, 0))
        s.save(a[i+1].replace('.png', '_armes.png'))
