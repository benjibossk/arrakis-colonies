"""Two more Sardaukar outfits, original designs in the Corrino palette, for NPCs and players alike:
- kaitain: court guard, grey, black and gold, violet half cape, wide-brimmed helmet with a stepped crown (no crest);
- salusa: sealed suit of the Salusa Secundus troops, muted violets and gold, filters, collar seal, back bottles.
Same layering as the ivory armour of relief_pillards.py, which stays the ordinary battle dress.
usage: sardaukar_tenues.py <assets/dune_pillards[,other]> <assets/minecolonies[,other]>   (habitants_dune.py calls ecrire() too)"""
import json
import os
import sys

from relief_pillards import MAT, R
import habitants_dune as H
import tetes_dune as T
import tetes_traits

MAT.update(sd_gris='74767f', sd_gris2='55565f', sd_noir='222127', sd_or='e0bc5a', sd_violet='35223b', sd_violet2='594165', sd_sangle='2a2029')
# cloth painted on the skin under the relief (habitants_dune.base): black undersuit at court, dark violet in the sealed suit
H.P['sdk'] = dict(a='sd_noir', b='sd_noir', c='k_or', m='sd_gris', s='sd_noir', l='lueur_b', t='k_blanc', p='peau_c', n='k_or')
H.P['sds'] = dict(a='sd_violet', b='sd_violet', c='k_or', m='sd_violet2', s='sd_noir', l='lueur_b', t='k_blanc', p='peau_c', n='k_or')

# job of the NPC marker "dune:corrino/<job>" -> (relief, set of heads, palette of the skin)
TENUES = dict(kaitain=('kaitainguard', 'co_kaitain', 'sd_kaitain', 'sdk'), salusa=('salusaguard', 'co_salusa', 'sd_salusa', 'sds'))

# wear of the two closed helmets (planes as in tetes_dune.CASQUES): the shape never changes
tetes_traits.BANDES['sd'] = ('sd_violet2', 'sd_violet')
T.CASQUES['sd_kaitain'] = dict(haut=(-4.4, 4.4, -7.55, -6.6, -6.45), bas=(-3.4, 3.4, -3, -.2, -5.45), cote=(5.05, -6.4, -.6, -3.4, 4), dessus=None, cape=(-12.2, 5.25),
    griffe='sd_noir', plaque=('sd_gris2', 'sd_noir', 'k_or'), poudre='a8936c', lampes=((-2.7, -5.25, -5.5, 1.6, .6, .5), (1.1, -5.25, -5.5, 1.6, .6, .5)))
T.CASQUES['sd_salusa'] = dict(haut=(-4, 4, -7.75, -6.8, -5.85), bas=(-1.5, 1.5, -3.5, -.3, -5.35), cote=(5.05, -6.6, -1, -2.8, 4), dessus=(-10, 3.8, -3.8, 3.8), cape=(-10.9, 5),
    griffe='sd_noir', plaque=('sd_violet2', 'sd_sangle', 'sd_noir'), poudre='75666c', lampes=((-3, -5.65, -6, 1.6, .6, .5), (1.4, -5.65, -6, 1.6, .6, .5)))


def kaitain(r):
    g, g2, n, o, o2, v = 'sd_gris', 'sd_gris2', 'sd_noir', 'k_or', 'sd_or', 'k_pourpre'
    b, lr = r.b, r.lr
    # helmet: wide brim, stepped crown, one plain gold band
    b('head', -6.5, -7.7, -6.5, 13, 1.1, 13, g, bord=o)
    b('head', -5.6, -8.3, -5.6, 11.2, .7, 11.2, g2)
    b('head', -4.8, -9.9, -4.8, 9.6, 2.2, 9.6, g)
    b('head', -4.95, -9.1, -4.95, 9.9, .8, 9.9, o)
    b('head', -3.8, -11, -3.8, 7.6, 1.2, 7.6, g2)
    b('head', -2.5, -12, -2.5, 5, 1.1, 5, g)
    lr('head', -5, -6.7, -3.6, 1.1, 6.6, 7.6, g)
    b('head', -4.8, -6.7, 3.9, 9.6, 6.4, 1.3, g); b('head', -3.2, -5.6, 5, 6.4, 3.6, .7, g2)
    b('head', -4.4, -6.6, -5, 8.8, 6.6, 1, g2)
    b('head', -3.6, -5.7, -5.3, 7.2, 1.6, .5, 'verre')
    lr('head', -2.7, -5.2, -5.45, 1.6, .6, .4, 'lueur_b')
    b('head', -4.4, -4, -5.6, 8.8, .8, .8, g)
    b('head', -3, -3.2, -5.5, 6, 3, .8, g); lr('head', -2.2, -2.6, -5.75, .8, 2, .4, n)
    b('head', -.4, -3, -5.85, .8, 2.4, .5, n)
    b('head', -3.2, -.6, -5.7, 6.4, .7, .7, o)
    lr('head', -5.6, -5.4, -.8, .8, 3.2, 3.2, n); lr('head', -5.9, -4.6, 0, .5, 1.6, 1.6, o)
    # high collar behind the nape
    b('body', -5.6, -3.2, 4.6, 11.2, 4.6, .9, g2); b('body', -5.8, -3.8, 4.5, 11.6, .7, 1.1, o)
    lr('body', -5.8, -2.4, 2.4, .9, 3.6, 2.4, g2, bord=o)
    # cuirass over a black undersuit: black breast panel between two gold bars, small status strip
    b('body', -4.6, -1.3, -3.4, 9.2, 1.8, 7, n); b('body', -4.75, .2, -3.55, 9.5, .6, 7.3, o)
    b('body', -4.3, .7, -3.7, 8.6, 5.6, 1.9, g)
    b('body', -2.5, 1.3, -4.3, 5, 4.6, 1, n)
    lr('body', -3, 1.1, -4.45, .6, 5, .8, o)
    b('body', -1.1, 2, -4.65, 2.2, 2.2, .5, o2); b('body', -.5, 2.6, -4.85, 1, 1, .4, n)
    b('body', -1.6, 4.8, -4.6, 3.2, .7, .5, 'lueur_b')
    lr('body', -4.6, .8, -3.2, 1.2, 8.8, 6.4, n)
    b('body', -3.6, 6.4, -3.2, 7.2, 1.5, 1.6, g2); b('body', -3.3, 8, -3.1, 6.6, 1.5, 1.5, g2)
    b('body', -4.9, 9.5, -3.3, 9.8, 2, 6.6, o); b('body', -1.3, 9.2, -3.9, 2.6, 2.6, 1, n); b('body', -.6, 9.9, -4.15, 1.2, 1.2, .5, o2)
    lr('body', -4.8, 9.8, -4.2, 2.2, 3, 1.5, g2, bord=o)
    # long tabard, front and back, gold edges; side tassets
    b('body', -2.7, 11.4, -3.6, 5.4, 8.6, .7, g, anim='pan', force=.5, piv=(0, 11.4, -3.3), bord=o)
    lr('body', -3.1, 11.4, -3.75, .7, 8.6, .8, o, anim='pan', force=.5, piv=(0, 11.4, -3.3))
    b('body', -.45, 12.4, -3.85, .9, 6, .5, n, anim='pan', force=.5, piv=(0, 11.4, -3.3))
    b('body', -3, 11.4, 2.7, 6, 7.4, .7, g2, anim='pan', force=.5, piv=(0, 11.4, 3), bord=o)
    lr('body', -5.6, 11, -2.7, 1.3, 5.4, 5.4, g, (0, 0, 9), piv=(-4.6, 11, 0), bord=o)
    # back plate, black spine, gold bar
    b('body', -3.8, .4, 2, 7.6, 8, 1.8, g); b('body', -1, .8, 3.6, 2, 8.2, .8, n); b('body', -3.6, 2, 3.7, 7.2, .8, .6, o)
    lr('body', -3.4, 4, 3.7, 1.8, 3.6, .7, g2)
    # half cape on the left shoulder, held by a gold clasp and cord
    b('body', 3, -1.9, -3.6, 5.6, 2, 7.6, v, (0, 0, 6), piv=(3, -1.9, 0))
    b('body', 2.2, -1.7, -4, 2, 2, .7, o); b('body', 2.7, -1.2, -4.25, 1, 1, .4, o2)
    b('body', 1.2, -.4, 4.8, 5.6, 19.4, .8, v, anim='cape', force=.8, piv=(4, -.4, 5), bord=o)
    b('body', 2.4, .2, 5.5, 1, 17.8, .5, 'sd_violet', anim='cape', force=.8, piv=(4, -.4, 5))
    b('body', 4.5, .2, 5.5, 1.2, 18.4, .6, 'sd_violet', anim='cape', force=.8, piv=(4, -.4, 5), bord=o)
    b('body', 6.4, .6, 4.2, .9, 14.4, 1.5, v, anim='cape', force=.8, piv=(4, -.4, 5), bord=o)
    b('body', 6.2, -.6, -2.6, 1, 4.6, 7.4, v, bord=o)          # fall of the cloth over the shoulder
    b('body', 1, -1.2, 4.2, 6.2, 1.8, 1.8, 'sd_violet', bord=o)
    # one large gold pauldron on the right, a plain grey one under the cape
    b('right_arm', -6, -3.9, -3.7, 7, 2.6, 7.4, o, (0, 0, -9), bord=o2)
    b('right_arm', -6.3, -1.5, -3.4, 4.2, 2.2, 6.8, o, (0, 0, -12), bord=n)
    b('right_arm', -5.7, .5, -3.1, 3, 2, 6.2, g, (0, 0, -14), bord=o)
    b('right_arm', -4.4, -4.6, -2.4, 4.6, .9, 4.8, o2, (0, 0, -9))
    b('left_arm', -1.2, -3, -3, 4.8, 2.2, 6, g, (0, 0, 9), bord=o)
    b('left_arm', 1, -1, -2.8, 3.2, 2, 5.6, g2, (0, 0, 12), bord=o)
    # arms: black sleeves, grey elbow cop and vambrace, gold cuffs
    lr('right_arm', -3.8, 3.4, -2.7, 5, 1.6, 5.4, g2)
    lr('right_arm', -4.3, 3.7, -1, .9, 1.2, 2, o)
    lr('right_arm', -3.9, 5.4, -2.8, 5.4, 3.4, 5.6, g); lr('right_arm', -4.3, 5.8, -1, .8, 2.6, 2, o)
    lr('right_arm', -3.9, 8.6, -2.8, 5.4, .8, 5.6, o)
    lr('right_arm', -3.6, 9.4, -2.6, 5, 1.6, 5.2, n)
    # legs: grey thigh plates, black knee, tall boots with gold cuffs
    lr('right_leg', -2.7, .6, -2.9, 5, 3.8, 1.5, g, bord=o); lr('right_leg', -3, .4, -2, 1.1, 4.6, 4, g2)
    lr('right_leg', -2.1, 4.4, -3.2, 4.2, 1.6, 1.4, n); lr('right_leg', -1, 4.6, -3.5, 2, 1.2, .5, o)
    lr('right_leg', -2.8, 6, -2.9, 5.4, 4.4, 5.8, g); lr('right_leg', -3, 6, -3.1, 5.8, .9, 6.2, o)
    lr('right_leg', -.7, 6.9, -3.3, 1.4, 3.4, .6, g2)
    lr('right_leg', -2.7, 10, -3.6, 5.2, 2.1, 6.4, n)


def salusa(r):
    v, w, d, o, o2, n, s = 'k_pourpre', 'sd_violet2', 'sd_violet', 'k_or', 'sd_or', 'sd_noir', 'sd_sangle'
    b, lr = r.b, r.lr
    # helmet: closed stepped dome, gold visor band
    b('head', -4.9, -8.6, -4.9, 9.8, 8.4, 9.8, v)
    b('head', -5.2, -8.9, -5.1, 10.4, 1.2, 10.4, w)
    b('head', -3.8, -10, -3.8, 7.6, 1.5, 7.6, v); b('head', -2.4, -10.9, -2.4, 4.8, 1.1, 4.8, w)
    b('head', -.7, -11.2, -.7, 1.4, .5, 1.4, o)
    b('head', -4.8, -7.8, -5.8, 9.6, 1.1, 1.4, d)
    b('head', -4.4, -6.7, -5.6, 8.8, 3, .9, o)
    b('head', -3.8, -6.2, -5.9, 7.6, 2, .5, 'verre')
    lr('head', -3, -5.6, -6.05, 1.6, .6, .4, 'lueur_b')
    lr('head', -5.2, -6.6, -3.4, .8, 5, 6.4, d); lr('head', -5.7, -5.6, -.8, .7, 3, 3, o); lr('head', -6, -4.8, 0, .5, 1.4, 1.4, n)
    b('head', -4, -6, 4.8, 8, 4.6, .8, d); b('head', -1, -5.2, 5.4, 2, 2.6, .6, o)
    # breathing mask: grille and two filter cartridges with their hoses
    b('head', -1.7, -3.6, -5.8, 3.4, 3.4, 1.2, n); lr('head', -1.2, -3, -6, .5, 2.2, .4, o)
    lr('head', -5, -2.5, -6.2, 2.4, 2.4, 1.8, o); lr('head', -4.7, -2.2, -6.9, 1.8, 1.8, .8, 'sd_violet2')
    for y in (-1.9, -1.1): lr('head', -4.5, y, -7.1, 1.4, .3, .3, n)
    lr('head', -5.6, -2.2, -4.6, .9, 1.1, 5.6, n)
    # seal ring of the collar
    b('body', -4.9, .7, -3.8, 9.8, .9, 7.6, n)
    b('body', -5.3, -.9, -4.1, 10.6, 1.7, 8.2, o); lr('body', -3.4, -.5, -4.4, 1.2, .9, .5, n)
    # chest: plate, instrument box, straps of the bottles, abdomen seals, belt
    b('body', -4.3, 1.5, -3.6, 8.6, 4.8, 1.7, w, bord=o)
    b('body', -2.2, 2.1, -4.4, 4.4, 3.4, 1, n)
    b('body', -1.7, 2.6, -4.65, 2, 1, .4, 'lueur_b'); b('body', .7, 2.6, -4.65, 1, 1, .4, 'lueur_o')
    b('body', -1.6, 4.3, -4.65, 3.2, .6, .4, o)
    lr('body', -4.1, -.2, -4.3, 1.3, 9.8, .8, s); lr('body', -4.25, 6.2, -4.6, 1.6, 1.4, .5, o)
    lr('body', -4.6, 1.6, -3.1, 1, 8, 6.2, d)
    for y, m in ((6.5, d), (7.6, n), (8.5, v)): b('body', -3.5, y, -3.2, 7, 1, 1.4, m)
    b('body', -4.9, 9.5, -3.3, 9.8, 1.9, 6.6, s); b('body', -5, 9.9, -3.45, 10, .6, 6.9, o)
    b('body', -1.5, 9.3, -4.1, 3, 2.3, 1, o2); b('body', -.6, 9.9, -4.35, 1.2, 1.1, .5, n)
    lr('body', -4.9, 10.2, -4.4, 2.4, 3, 1.8, w, bord=o)
    b('body', 4.6, 10.6, -1.4, 1.6, 4, 2.8, n); b('body', 4.55, 11.2, -1.55, 1.7, .6, 3.1, o)
    b('body', -1.7, 11.4, -3.3, 3.4, 4.4, .7, v, anim='pan', force=.5, piv=(0, 11.4, -3), bord=o)
    lr('body', -5.6, 11, -2.7, 1.3, 5, 5.4, v, (0, 0, 9), piv=(-4.6, 11, 0), bord=o)
    # back: two tall bottles that show over the shoulders, frame, hoses to the filters
    lr('body', -7.6, -6, 3, 3.6, 15.6, 3.6, w)
    lr('body', -7.2, -7.4, 3.4, 2.8, 1.5, 2.8, o); lr('body', -6.4, -8.5, 4.2, 1.2, 1.2, 1.2, n)
    for y in (-4, 2.4, 8): lr('body', -7.8, y, 2.8, 4, .9, 4, o)
    b('body', -3.3, .6, 2, 6.6, 8.6, 2.2, v); b('body', -2.4, 1.8, 4, 4.8, 3.4, .9, n); b('body', -1.8, 2.4, 4.7, 3.6, .7, .5, 'lueur_b')
    b('body', -3.5, 6.4, 3.9, 7, 1, .7, o)
    lr('body', -5.6, -2.2, -.4, 1, 1.1, 4, n)
    # round shoulders in two lames
    lr('right_arm', -5.6, -3.1, -3.4, 5.8, 2.8, 6.8, w, (0, 0, -8), bord=o)
    lr('right_arm', -5.9, -.6, -3.1, 3.8, 2.4, 6.2, v, (0, 0, -11), bord=o)
    lr('right_arm', -4.3, -3.9, -2.3, 3.8, 1, 4.6, v, (0, 0, -8))
    # arms: ribbed elbow seal, forearm guard, long sealed gloves with gold cuffs
    for y, m in ((2.9, n), (3.9, w), (4.6, n)): lr('right_arm', -3.7, y, -2.65, 5, .8, 5.3, m)
    lr('right_arm', -3.9, 5.5, -2.8, 5.4, 2.6, 5.6, v); lr('right_arm', -4.3, 5.9, -1.2, .8, 1.8, 2.4, o)
    lr('right_arm', -4, 8, -2.9, 5.6, .9, 5.8, o)
    lr('right_arm', -3.9, 8.9, -2.8, 5.4, 2.3, 5.6, n)
    # legs: thigh plates, knee seal, heavy sealed boots
    lr('right_leg', -2.6, .8, -2.9, 4.9, 3.6, 1.5, w, bord=o); lr('right_leg', -3, 1, -2, 1.1, 4, 4, v)
    lr('right_leg', -2.3, 1.8, 1.8, 4.4, .9, .7, s)
    lr('right_leg', -2.4, 4.6, -3, 4.6, 1.9, 1.3, n); lr('right_leg', -1.1, 4.8, -3.4, 2.2, 1.4, .6, o)
    lr('right_leg', -3, 6.6, -3.2, 5.8, 3.8, 6.4, v); lr('right_leg', -3.2, 6.4, -3.4, 6.2, 1.1, 6.8, w, bord=o)
    lr('right_leg', -3.1, 8.6, -3.5, 6, .8, .5, o)
    lr('right_leg', -3.2, 10.2, -4.2, 6, 1.9, 7.6, n)


DESSINS = dict(kaitain=kaitain, salusa=salusa)


def modele(cl):
    """(generator object, NPC skin), the form tenues_joueur.modeles() expects"""
    r = R('co_' + cl); DESSINS[cl](r)
    return r, H.base(TENUES[cl][3], 'garde', 'a', False)


def ecrire(reliefs, mc):
    """NPC reliefs, skins and helmet wear; returns the jobs to add to _regles.json under citoyens.corrino"""
    man = json.load(open(reliefs[0] + '/relief/_tetes.json'))
    jobs = {}
    for cl, (job, relief, heads, pal) in TENUES.items():
        modele(cl)[0].ecrit(reliefs)
        layers = []
        for v in range(man['nv']):
            r = T.usure(heads, v); r.ecrit(reliefs); layers.append([r.nom])
        man['tetes'][heads] = dict(m=layers, f=layers); man['jeux'][relief] = heads
        for d in mc:
            os.makedirs(f'{d}/textures/entity/citizen/corrino', exist_ok=True)
            for t in 'abdw': H.base(pal, 'garde', t, False).save(f'{d}/textures/entity/citizen/corrino/{job}male1_{t}.png')
        jobs[job] = relief
    for d in reliefs: json.dump(man, open(d + '/relief/_tetes.json', 'w'), separators=(',', ':'))
    return jobs


if __name__ == '__main__':
    reliefs, mc = sys.argv[1].split(','), sys.argv[2].split(',')
    jobs = ecrire(reliefs, mc)
    for d in reliefs:
        path = d + '/relief/_regles.json'; rules = json.load(open(path))
        rules['citoyens']['corrino'].update(jobs); json.dump(rules, open(path, 'w'), indent=1)
    print('sardaukar outfits', ', '.join(jobs))
