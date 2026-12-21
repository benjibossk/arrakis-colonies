"""Layered 3D weapons (dune_pillards mod). The blade runs toward -y from the grip (origin), edge toward +z,
thickness along x. Rifles: barrel toward -y, stock/grip toward +z.
usage: python -X utf8 armes_dune.py <dune_pillards assets> <kubejs client> <kubejs server>"""
import sys, json
from pathlib import Path
import importlib.util
spec = importlib.util.spec_from_file_location('rp', Path(__file__).with_name('relief_pillards.py'))
argv, sys.argv = sys.argv, ['x']
rp = importlib.util.module_from_spec(spec); spec.loader.exec_module(rp)
sys.argv = argv
rp.MAT.update(lame_n='34343c', lame_n2='1c1c22', fil='a9adb8', fil2='d4d8e0', os_='e9e1cb', os2='c9bd9e', os3='f6f2e6',
              vert='24523f', vert2='163529', bronze='8a6a3a', or2='d8b04a', cuir2='2f2118', rouille='7a4a2c', acier2='8d909a',
              blanc='d9dadd', toile='8c7450', sang='7a1418')
B = 'body'


def c(r, y0, y1, z0, z1, ep, mat, **k):
    """Block centred on x: from y0 to y1 (toward the tip = negative), from z0 to z1, thickness ep."""
    r.b(B, -ep / 2, min(y0, y1), z0, ep, abs(y1 - y0), z1 - z0, mat, **k)


def poignee(r, haut, bas, mat, bague, ep=1.3):
    c(r, bas, -haut, -.65, .65, ep, mat)
    y = -haut + .5
    while y < bas - .3:
        c(r, y, y + .35, -.8, .8, ep + .3, bague); y += 1.15


def lame(r, segs, ep, corps, fil, dos=None):
    """segs = [(y0, y1, z0, z1)] ; bright edge on the +z side, back on the -z side."""
    for y0, y1, z0, z1 in segs:
        c(r, y0, y1, z0, z1 - .45, ep, corps)
        c(r, y0, y1, z1 - .5, z1, ep * .45, fil)
        if dos: c(r, y0, y1, z0 - .12, z0 + .4, ep * 1.45, dos)


def harkonnen(r):
    poignee(r, 3, 3, 'souple', 'sang')
    c(r, 3, 4.4, -1, 1, 2, 'noir'); c(r, 4.3, 5.4, -.5, .5, 1, 'acier')
    c(r, -3, -4.2, -2.6, 2.8, 1.9, 'noir'); c(r, -3.3, -3.9, -3, 3.2, 1.3, 'sang')
    c(r, -4, -6.2, -3.1, -2.2, 1.2, 'noir'); c(r, -4, -5.6, 2.4, 3.3, 1.2, 'noir')       # horn-like crossguards
    lame(r, [(-4.2, -8, -1.4, 1.5), (-8, -16, -1.6, 1.8), (-16, -21, -1.6, 2.2), (-21, -23, -1.1, 1.9), (-23, -24.6, -.5, 1.5), (-24.6, -26, .1, 1)], .8, 'lame_n', 'fil', 'lame_n2')
    for i in range(6):                                                                    # teeth on the back and the cutting edge
        y = -8.4 - i * 2.2
        c(r, y, y - 1.1, -2.7, -1.5, .7, 'lame_n2'); c(r, y - .55, y - 1.1, -3.3, -2.6, .5, 'acier')
        c(r, y - .4, y - 1.3, 1.6 + (i > 3) * .4, 2.5 + (i > 3) * .4, .35, 'fil2')
    c(r, -5, -19, -.35, .25, 1.05, 'sang'); c(r, -6, -9, -.2, .1, 1.2, 'lueur_r'); c(r, -11, -14, -.2, .1, 1.2, 'lueur_r')


def sardaukar(r):
    poignee(r, 3.4, 3.4, 'cuir2', 'blanc')
    c(r, 3.4, 4.6, -.9, .9, 1.8, 'or_'); c(r, 4.5, 5.1, -.5, .5, 1, 'lueur_r')
    c(r, -3.4, -4.3, -3.4, 3.4, 1.5, 'blanc'); c(r, -3.5, -4.2, -4.1, 4.1, 1, 'or2'); c(r, -3.1, -4.8, -1, 1, 1.9, 'or_')
    for s in (-1, 1): c(r, -4, -5.4, min(s * 3.3, s * 4), max(s * 3.3, s * 4), .9, 'blanc')
    c(r, -4.6, -7, -1.3, 1.3, 1, 'acier2')
    for y0, y1, w in ((-7, -20, 1), (-20, -24, .85), (-24, -26.5, .6), (-26.5, -28, .3)):
        c(r, y0, y1, -w + .25, w - .25, .7, 'acier2'); c(r, y0, y1, -w, w, .3, 'fil2')
    c(r, -5, -19, -.22, .22, .95, 'gris')
    for i in range(3): c(r, -8 - i * 1.3, -8.5 - i * 1.3, -.6, .6, .85, 'vif')                # three claw marks


def atreides(r):
    poignee(r, 3.6, 3.6, 'vert', 'bronze')
    c(r, 3.6, 4.7, -.9, 1.3, 1.7, 'bronze'); c(r, 4.1, 5, .7, 1.7, 1.2, 'bronze')
    c(r, -3.6, -4.4, -1.6, 2.8, 1.8, 'bronze'); c(r, -3.4, -4.6, -1, 1, 2.1, 'vert2')
    c(r, -3, 2.6, 2.3, 2.9, .7, 'bronze'); c(r, 2.2, 3, 1, 2.9, .7, 'bronze')                 # hand guard
    lame(r, [(-4.4, -12, -1.1, 1.2), (-12, -18, -1.2, 1.1), (-18, -22, -1.4, 1), (-22, -24.5, -1.6, .6), (-24.5, -26, -1.7, 0), (-26, -27, -1.7, -.7)], .7, 'lame_n', 'fil2', 'lame_n2')
    c(r, -5, -17, -.5, -.05, .95, 'vert2')
    for s in (-1, 1): c(r, -5 - .2, -6.6, min(0, s * .8), max(0, s * .8), 1, 'blanc')          # falcon wings


def kindjal(r):
    poignee(r, 2.6, 2.6, 'cuir', 'or_')
    c(r, 2.6, 3.6, -1.1, 1.1, 1.8, 'or_'); c(r, -2.6, -3.4, -1.9, 1.9, 1.7, 'or_'); c(r, -2.8, -3.2, -2.3, 2.3, 1.1, 'or2')
    for y0, y1, z, w in ((-3.4, -7, 0, 1.35), (-7, -10, .25, 1.3), (-10, -13, .6, 1.1), (-13, -15, 1, .8), (-15, -16.6, 1.4, .4)):
        c(r, y0, y1, z - w + .3, z + w - .3, .75, 'acier'); c(r, y0, y1, z - w, z + w, .32, 'fil2')
    c(r, -4, -9.5, -.2, .25, 1, 'gris')


def crys(r):
    poignee(r, 2.5, 2.7, 'toile', 'cuir')
    c(r, 2.7, 3.8, -.8, .8, 1.5, 'os2'); c(r, -2.5, -3.5, -1.1, 1.1, 1.6, 'os2'); c(r, -2.7, -3.1, -1.4, 1.4, 1.9, 'cuir')
    for y0, y1, z, w in ((-3.5, -6, 0, 1.05), (-6, -9, .2, 1.05), (-9, -12, .55, .95), (-12, -14.5, 1, .75), (-14.5, -16.5, 1.55, .5), (-16.5, -18, 2.1, .25)):
        c(r, y0, y1, z - w, z + w * .55, .95, 'os_'); c(r, y0, y1, z + w * .4, z + w, .4, 'os3'); c(r, y0, y1, z - w * .3, z + w * .1, 1.15, 'os2')
    c(r, 2.9, 5.6, .3, .8, .4, 'toile'); c(r, 3.2, 6.4, -.6, -.1, .4, 'cuir')                   # straps


def contrebande(r):
    poignee(r, 3, 3, 'cuir', 'toile')
    c(r, 3, 4.2, -.8, 1.4, 1.6, 'rouille'); c(r, -3, -3.8, -2, 2.4, 1.6, 'rouille'); c(r, -3.8, -4.8, -2.4, -1.7, 1, 'rouille'); c(r, 1.6, -3, 2, 2.6, .6, 'acier')
    lame(r, [(-3.8, -8, -.9, 1.1), (-8, -12, -.7, 1.5), (-12, -16, -.8, 1.9), (-16, -19, -1.3, 1.8), (-19, -21.5, -2, 1.2), (-21.5, -23, -2.5, .2), (-23, -24, -2.7, -1)], .7, 'acier', 'fil', 'rouille')
    c(r, -9, -10, .9, 1.7, .5, 'sombre'); c(r, -14, -14.8, 1.4, 2.1, .5, 'sombre')              # breaches
    c(r, -4, -6, -1, 1.2, .95, 'toile')


def maula(r):
    c(r, 1.5, -1, .2, 4.6, 1.5, 'cuir', rot=(-14, 0, 0)); c(r, 1.2, -.7, 1, 4, 1.8, 'cuir2', rot=(-14, 0, 0)); c(r, 1.7, -1.2, 4.3, 5.1, 1.8, 'bronze', rot=(-14, 0, 0))
    c(r, 2.2, -6, -1.6, .5, 1.9, 'gris'); c(r, 1.6, -5, -2, -1.4, 1.2, 'noir')
    c(r, -5.5, -11, -1.4, 0, 1.4, 'acier'); c(r, -10.6, -12, -1.7, .3, 2, 'bronze'); c(r, -11.8, -12.2, -1.1, -.3, .8, 'sombre')
    for i in range(4): c(r, -6 - i, -6.5 - i, -1.65, .25, 1.75, 'noir')                          # spring
    c(r, -1, -1.4, .4, 1.9, .5, 'acier'); c(r, -1, -3, 1.7, 2.1, .7, 'acier'); c(r, 1, -1, -1, 0, 2.3, 'or_')
    c(r, -9.6, -10.2, -2.4, -1.6, .4, 'or2')


def lasgun(r):
    c(r, 1.4, -.8, .4, 4.4, 1.5, 'souple', rot=(-14, 0, 0)); c(r, 3, -9, -1.8, .8, 2.3, 'gris'); c(r, 2, -7.6, -2.4, -1.6, 1.6, 'noir')
    c(r, 3, 10, -1.2, .6, 1.5, 'noir'); c(r, 9, 11.4, -1.6, 3, 2, 'gris'); c(r, 11.2, 12, -1.8, 3.2, 2.3, 'souple'); c(r, 4, 9, .9, 1.6, 1.1, 'acier')
    c(r, -8.6, -20, -1.1, .3, 1.4, 'acier'); c(r, -9, -15, -1.7, .9, 2.1, 'noir')
    for i in range(4): c(r, -9.6 - i * 1.4, -10.2 - i * 1.4, -1.9, 1.1, 2.4, 'lueur_o')          # Holtzman rings
    c(r, -19.5, -22, -1.6, .8, 2.2, 'gris'); c(r, -21.8, -22.6, -1, .2, 1.2, 'lueur_o'); c(r, -20, -21.4, -2, 1.2, 1.3, 'or_')
    c(r, -2.5, -5.5, .6, 3.6, 1.7, 'noir'); c(r, -3, -5, 1.2, 3, 2, 'lueur_o'); c(r, -2.4, -5.6, 3.4, 4, 2, 'acier')
    c(r, -1, -6, -4, -2.8, 1.4, 'sombre'); c(r, -5.8, -6.5, -4.2, -2.6, 1.8, 'acier'); c(r, -6.4, -6.7, -3.8, -3, 1, 'lueur_r')
    c(r, -2, -2.6, -3, -2.2, .8, 'acier'); c(r, -5, -5.6, -3, -2.2, .8, 'acier')


ARMES = {'lame_harkonnen': (harkonnen, 32, 5), 'lame_sardaukar': (sardaukar, 33, 5), 'lame_atreides': (atreides, 32, 5), 'lame_kindjal': (kindjal, 21, 4),
         'lame_crys': (crys, 24, 6), 'lame_contrebande': (contrebande, 28, 4), 'fusil_maula': (maula, 16, 2.5), 'fusil_lasgun': (lasgun, 36, 12)}
if __name__ == '__main__':
    assets, cli, srv = map(Path, sys.argv[1:4])
    for n, (f, lon, bas) in ARMES.items():
        r = rp.R('arme_' + n); f(r); r.ecrit([str(assets)])
        p = assets / f'relief/arme_{n}.json'
        j = json.loads(p.read_text()); j.update(longueur=lon, bas=bas, fusil=n.startswith('fusil')); p.write_text(json.dumps(j))
        for k in (cli, srv):
            (k / f'assets/dune/models/item/{n}.json').write_text(json.dumps({'parent': 'builtin/entity', 'gui_light': 'front'}))
            if n.startswith('lame'):
                d = k / 'data/dune/weapon_attributes'; d.mkdir(parents=True, exist_ok=True)
                (d / f'{n}.json').write_text(json.dumps({'parent': 'bettercombat:' + ('dagger' if n in ('lame_crys', 'lame_kindjal') else 'cutlass' if n == 'lame_contrebande' else 'sword')}))
    print(len(ARMES), 'armes')
