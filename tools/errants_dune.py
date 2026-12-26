"""Dress of the troops of the late eras: the mechanism only, no troop is drawn yet (METIERS is empty).
usage: errants_dune.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]> [--preview out.png [yaw...]]
Marker: "dune:errants/<job>" (PnjRenderer). A mission asks for one with "<troop>@<job>" (dune_ops.js, opsSummon)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import habitants_dune as H, tetes_dune as T
from relief_pillards import R

# job: (drawing function, face number of H.base, 1 for a woman). Empty: no troop of the late eras is drawn yet.
# Each job also needs its name dune.errant.<job> in every language.
METIERS = {}

def ecrire(reliefs, mc):
    """reliefs, base textures; returns the entry of _regles.json"""
    for n, (f, h, fem) in METIERS.items():
        r = R('er_'+n); f(r); r.ecrit(reliefs)
        for t in 'abdw':
            im = H.base(h, 'garde', t, bool(fem))
            for d in mc:
                q = f'{d}/textures/entity/citizen/errants'; os.makedirs(q, exist_ok=True); im.save(f'{q}/{n}male1_{t}.png')
    return dict(defaut='er_'+next(iter(METIERS)), **{n: 'er_'+n for n in METIERS})

if __name__ == '__main__' and not METIERS: print('errants_dune: no troop drawn, nothing to write')
elif __name__ == '__main__':
    a = sys.argv[1:]; reliefs, mc = a[0].split(','), a[1].split(','); e = ecrire(reliefs, mc)
    for d in reliefs:
        f = d+'/relief/_regles.json'; g = json.load(open(f)); g['citoyens']['errants'] = e; json.dump(g, open(f, 'w'), indent=1)
    if '--preview' in a:
        import numpy as np, apercu_relief as A
        from PIL import Image, ImageDraw
        i = a.index('--preview'); yaws = [float(y) for y in a[i+2:]] or [0, 35, 90, 180]
        o = lambda f: np.array(Image.open(f).convert('RGBA')); S = 9; W, Ht = 30*S, 48*S
        s = Image.new('RGB', (W*(len(yaws)+1), (Ht+18)*len(METIERS)), (24, 22, 20)); d = ImageDraw.Draw(s)
        for k, n in enumerate(METIERS):
            skin = o(f'{mc[0]}/textures/entity/citizen/errants/{n}male1_a.png'); rel = [(json.load(open(f'{reliefs[0]}/relief/er_{n}.json')), o(f'{reliefs[0]}/textures/relief/er_{n}.png'))]
            y0 = k*(Ht+18); d.text((6, y0+3), n, fill=(240, 230, 210))
            for j, y in enumerate(yaws): s.paste(A.rendu(skin, rel, y, S, ciel=18), (j*W, y0+18))
            g = A.rendu(skin, rel, 25, 9, ciel=18); s.paste(g.crop((45, 0, 225, 288)).resize((W, Ht), Image.LANCZOS), (len(yaws)*W, y0+18))
        s.save(a[i+1])
