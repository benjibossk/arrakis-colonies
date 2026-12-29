"""Dress of the people who live on Salusa Secundus, in relief, with the generators of the Houses: a convict at work, a woman who
spins shigawire, a gardener of the exiled court. Our own invention: no film shows the people of that world and the books give
their trades, not their clothes. No beard, crest, jewel or hair of its own; the heads are those already made.
usage: salusa_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw...]]
Marker: "dune:salusa/<job>" (PnjRenderer). Summoned by server_scripts/dune_salusafolk.js."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H
from relief_pillards import R, MAT

MAT.update(sl_brun='57504a', sl_brun2='453f3a', sl_gris='6d6a66', sl_nuit='23262a', sl_cuir='3a2f27', sl_fer='4d5357', sl_plaque='a39a86', sl_encre='2b2723',
           sl_fil='7f7c74', sl_fil2='a39e92', sl_gant='2f2a26', sl_vert='4a5243', sl_vert2='616a55', sl_toile='8b8371', sl_terre='5b4a38', sl_plant='5a6b3c')
H.P.update(
  slc=dict(a='sl_brun', b='sl_brun2', c='sl_nuit', m='sl_fer', s='sl_nuit', l='lueur_b', t='sl_gris', p='peau_c', n='sl_fer'),
  sls=dict(a='sl_gris', b='sl_brun2', c='sl_nuit', m='sl_fer', s='sl_nuit', l='lueur_b', t='sl_cuir', p='peau_c', n='sl_fer'),
  slg=dict(a='sl_vert', b='sl_terre', c='sl_nuit', m='sl_fer', s='sl_cuir', l='lueur_b', t='sl_toile', p='peau_c', n='sl_toile'))

def boots(r,m='sl_nuit',h=5):
    r.lr('right_leg',-2.6,12-h,-2.6,4.45,h-1,5.2,m); r.lr('right_leg',-2.75,12-h-.6,-2.75,4.6,1,5.5,'sl_cuir'); r.lr('right_leg',-2.65,10.6,-3.7,4.5,1.4,6.4,m)
def hood(r,m,b):
    r.b('head',-5,-9,-4.6,10,1.5,9.7,m,bord=b); r.lr('head',-5.7,-7.9,-4.7,1.7,8.2,9.6,m,bord=b); r.b('head',-4.6,-7.9,4.3,9.2,8.6,1.4,m); r.b('head',-5.2,-8.7,-5.7,10.4,1,1.4,b)
def convict(r):
    m,b='sl_brun','sl_brun2'; hood(r,m,b); r.b('head',-4.9,-1.2,-4.9,9.8,2,9.6,b)
    r.b('body',-4.9,-.6,-3.1,9.8,10.8,6.2,m,bord=b)
    for y in (2.2,4.6,7): r.b('body',-5,y,-3.35,10,.45,6.7,b)          # quilting
    r.b('body',-.5,.6,-3.6,1,9.4,.7,'sl_nuit'); r.b('body',1.1,2.9,-3.9,2.7,1.7,.7,'sl_plaque',bord='sl_encre'); r.b('body',1.7,3.5,-4.1,1.5,.5,.5,'sl_encre')
    r.b('body',-5.1,9,-3.5,10.2,1.4,7,'sl_cuir'); r.b('body',-3.6,-1,3,7.2,8.6,1.6,b,bord='sl_nuit')
    r.lr('right_leg',-2.8,-1.6,-2.9,4.6,5.6,5.8,m,bord=b)
    r.lr('right_arm',-3.7,-2.6,-2.7,5,9,5.4,m,bord=b); r.lr('right_arm',-3.8,1.2,-2.8,5.2,.5,5.6,b); r.lr('right_arm',-3.9,6.2,-2.9,5.4,1.6,5.8,'sl_fer',bord='sl_nuit'); r.lr('right_arm',-3.5,7.8,-2.5,4.8,2.4,5,'sl_gant')
    r.lr('right_leg',-2.4,4.4,-2.9,4.2,1.6,1,'sl_cuir'); boots(r)
def spinner(r):
    m,b='sl_gris','sl_brun2'
    r.b('head',-4.8,-8.9,-4.5,9.6,2.6,9.2,b); r.b('head',-4.6,-6.4,3.7,9.2,6.6,1.4,b); r.b('head',-4.9,-6.9,-4.8,9.8,1,9.6,'sl_cuir'); r.lr('head',-4.7,-6,-3.2,1,6,7.4,b); r.b('head',-4.8,-1,-4.8,9.6,2,9.4,m)
    r.b('body',-4.7,-.6,-2.9,9.4,10.4,5.8,m,bord=b)
    r.b('body',-3.4,1.2,-3.7,6.8,9.4,1,'sl_cuir',bord='sl_nuit'); r.lr('body',-3.3,-1.1,-3.5,1.2,2.8,6.6,'sl_cuir')
    r.b('body',-5,8.9,-3.3,10,1.4,6.6,'sl_nuit')
    for x in (-5.7,3.3): r.b('body',x,9.6,-3.1,2.4,3.1,2.4,'sl_fil',bord='sl_fil2'); r.b('body',x-.3,9.2,-3.4,3,.7,3,'sl_fer'); r.b('body',x-.3,12.4,-3.4,3,.7,3,'sl_fer')
    r.b('body',-2.8,2,2.7,5.6,5.6,2.6,'sl_fil',bord='sl_fil2'); r.lr('body',-3.7,1.4,2.5,1,6.8,3.2,'sl_fer')      # big spool on the back
    r.b('right_leg',-2,-1.2,-3.6,3.9,7,.9,'sl_cuir',bord='sl_nuit',anim='pan'); r.b('left_leg',-1.9,-1.2,-3.6,3.9,7,.9,'sl_cuir',bord='sl_nuit',anim='pan')
    r.lr('right_arm',-3.5,-2.5,-2.5,4.8,6.6,5,m,bord=b); r.lr('right_arm',-3.8,3.9,-2.8,5.2,6.2,5.6,'sl_gant',bord='sl_cuir'); r.lr('right_arm',-4,3.6,-3,5.6,1.1,6,'sl_fer'); boots(r,h=6)
def gardener(r):
    m,b='sl_vert','sl_vert2'
    r.b('head',-5.6,-8.6,-5.6,11.2,1,11.2,'sl_toile',bord='sl_terre'); r.b('head',-4.4,-10,-4.4,8.8,1.6,8.8,'sl_toile'); r.b('head',-4.5,-8.2,3.8,9,8.4,1.2,'sl_toile'); r.b('head',-4.8,-1,-4.8,9.6,2,9.4,b)
    r.b('body',-4.8,-.6,-3,9.6,10.6,6,m,bord=b); r.b('body',-.7,.8,-3.5,1.4,9.4,.8,b); r.b('body',-5,9,-3.3,10,1.4,6.6,'sl_cuir')
    r.b('body',-5,1,-3.6,1.1,9.4,.9,'sl_cuir',(0,0,-38)); r.b('body',2.6,8.4,-4.3,3.4,3.6,3,'sl_toile',bord='sl_terre')
    r.b('body',-3.3,.8,2.9,6.6,8,2.8,'sl_terre',bord='sl_cuir'); r.lr('body',-2,-2.6,3.4,1,3.6,1,'sl_plant',(0,0,-10)); r.b('body',-.5,-3.6,3.7,1,4.6,1,'sl_plant')
    r.lr('right_leg',-2.9,-1.6,-3,4.7,8.6,6,m,bord=b,anim='pan')
    r.lr('right_arm',-3.6,-2.6,-2.6,4.9,8.4,5.2,m,bord=b); r.lr('right_arm',-3.7,5.8,-2.7,5.1,3.4,5.4,'sl_gant'); boots(r,'sl_cuir')

# job: outfit, palette, a woman, the heads already made that go under it (relief/_tetes.json), and whether the face alone is kept
JOBS = dict(convict=(convict, 'slc', False, 'er_matretrooper', True), spinner=(spinner, 'sls', True, 'er_fishspeaker', False),
            gardener=(gardener, 'slg', False, 'er_matretrooper', False))

def heads(reliefs):
    """no new layer: the three outfits only name layers that exist"""
    man = json.load(open(reliefs[0]+'/relief/_tetes.json')); t = man['tetes']
    for n, (_, _, _, base, bare) in JOBS.items():
        l = [v[:1] if bare else v for v in t[base]['m']]
        man['jeux']['sl_'+n] = 'sl_'+n; t['sl_'+n] = dict(m=l, f=l)
    for d in reliefs: json.dump(man, open(d+'/relief/_tetes.json', 'w', newline='\n'), separators=(',', ':'))
    return man

def ecrire(reliefs, mc):
    """reliefs, base textures, heads; returns the entry of _regles.json. After errants_dune.py, which makes the heads."""
    heads(reliefs)
    for n, (f, h, fem, _, _) in JOBS.items():
        r = R('sl_'+n); f(r); r.ecrit(reliefs)
        for t in 'abdw':
            im = H.base(h, 'garde', t, fem)
            for d in mc:
                q = f'{d}/textures/entity/citizen/salusa'; os.makedirs(q, exist_ok=True); im.save(f'{q}/{n}male1_{t}.png')
    return dict(defaut='sl_convict', **{n: 'sl_'+n for n in JOBS})

def planche(reliefs, mc, sortie, yaws, S=9):
    """one row per job, one column per yaw, another head in each"""
    import numpy as np, apercu_relief as A
    from PIL import Image
    o = lambda f: np.array(Image.open(f).convert('RGBA')); W, Ht = 30*S, 48*S
    man = json.load(open(f'{reliefs[0]}/relief/_tetes.json'))['tetes']
    couche = lambda n: (json.load(open(f'{reliefs[0]}/relief/{n}.json')), o(f'{reliefs[0]}/textures/relief/{n}.png'))
    s = Image.new('RGB', (W*len(yaws), Ht*len(JOBS)), (24, 22, 20))
    for k, n in enumerate(JOBS):
        for j, y in enumerate(yaws):
            skin = o(f'{mc[0]}/textures/entity/citizen/salusa/{n}male1_{"abdw"[j % 4]}.png')
            s.paste(A.rendu(skin, [couche('sl_'+n)]+[couche(c) for c in man['sl_'+n]['m'][j*3]], y, S, ciel=18), (j*W, k*Ht))
    s.save(sortie)

if __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(','); e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['salusa'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        i = a.index('--preview'); planche(reliefs, mc, a[i+1], [float(y) for y in a[i+2:]] or [0, 35, 90, 180])
