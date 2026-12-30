#!/usr/bin/env python3
"""The Cinder Rake: the Harkonnen burning tool of the pack, its ground sled, its hose and its bearer.

Original designs: a forked fishtail nozzle behind a pierced heat shroud, three upright flasks on a sled,
a flat-topped furnace mask and a long apron. Nothing is traced from a film, a mod or a picture.

Usage:  python tools/gen_flame_relief.py
"""
from gen_props_relief import ASSETS, MAT, Prop, check, fit, shown, tile
import relief_pillards as rp
import json

MAT.update({
    'flm_iron':  ((13, 13, 15), (31, 32, 36), (64, 66, 74), 'cast'),
    'flm_edge':  ((44, 46, 54), (78, 82, 94), (122, 128, 142), 'metal'),
    'flm_oxide': ((60, 26, 16), (108, 48, 28), (160, 82, 46), 'cast'),      # heat-rusted steel
    'flm_wrap':  ((40, 10, 12), (78, 21, 24), (114, 40, 40), 'leather'),    # bordeaux hide
    'flm_soot':  ((15, 14, 15), (38, 35, 36), (68, 62, 62), 'cast'),        # sooted steel
    'flm_bone':  ((120, 112, 96), (178, 170, 150), (214, 208, 190), 'cast'),
    'flm_ember': ((168, 62, 8), (255, 140, 36), (255, 224, 140), 'glass'),
})


def rake():
    """Muzzle at -z. Pistol grip at the back, carry bow on top, forked flat mouth in front."""
    p = Prop('flm_rake')
    p.box(6.2, 7, 12, 9.8, 11, 22, 'flm_iron')                    # breech block
    p.box(5.8, 8, 13.5, 6.2, 10, 20, 'flm_edge'); p.box(9.8, 8, 13.5, 10.2, 10, 20, 'flm_edge')
    p.box(6.8, 6, 21.5, 9.2, 9, 25, 'flm_oxide')                  # hose elbow
    p.box(7.2, 3.5, 23, 8.8, 6, 25, 'flm_edge')
    p.box(6.9, 2.5, 18, 9.1, 7, 20.6, 'flm_wrap')                 # pistol grip
    p.box(7.4, 5, 15.4, 8.6, 5.7, 18, 'flm_edge'); p.box(7.4, 5.7, 15.4, 8.6, 7, 16.1, 'flm_edge')
    p.box(6.6, 7.4, 0, 9.4, 10.6, 12, 'flm_oxide')                # inner tube
    for z in (.5, 3.4, 6.3, 9.2):                                 # pierced shroud: rings and rails
        p.box(5.8, 6.6, z, 10.2, 11.4, z + 1.1, 'flm_iron')
    p.box(5.6, 8.5, 1.6, 6.6, 9.5, 9.2, 'flm_edge'); p.box(9.4, 8.5, 1.6, 10.4, 9.5, 9.2, 'flm_edge')
    p.box(7.4, 11, 2.5, 8.6, 14.4, 3.7, 'flm_edge'); p.box(7.4, 11, 9.5, 8.6, 14.4, 10.7, 'flm_edge')
    p.box(6.9, 14, 2.2, 9.1, 15.4, 11, 'flm_wrap')                # carry bow for the other hand
    p.box(5.4, 7.8, -3, 10.6, 10.2, 0, 'flm_iron')                # mouth, widening flat
    p.box(3.8, 8.2, -6, 12.2, 9.8, -3, 'flm_oxide')
    p.box(4.4, 8.6, -6.3, 11.6, 9.4, -6, 'flm_ember')
    p.box(3, 7.8, -10, 4.4, 10.2, -5, 'flm_edge'); p.box(11.6, 7.8, -10, 13, 10.2, -5, 'flm_edge')   # tines
    p.box(7.4, 5.2, -3.5, 8.6, 7.8, -2.5, 'flm_edge')             # pilot cup under the mouth
    p.box(7, 4.6, -5.6, 9, 5.8, -2.3, 'flm_bone'); p.box(7.5, 4.9, -6, 8.5, 5.5, -5.6, 'flm_ember')
    shown(p, (20, -70, 0), ground=.4, third=((0, 0, 0), (0, 1, -3), .8), first=((0, 0, 0), (1.5, 2, -1), .6))
    return p


def sled():
    """Ground unit: runners, three flasks in a row, one manifold, a hand wheel and the hose outlet."""
    p = Prop('flm_sled')
    for x in (-3, 17):
        p.box(x, 0, 0, x + 2, 1.6, 16, 'flm_edge')
        p.box(x, 1.6, -1, x + 2, 3.2, 1, 'flm_edge'); p.box(x, 1.6, 15, x + 2, 3.2, 17, 'flm_edge')
    p.box(-2, 1.4, 2, 18, 3, 14, 'flm_iron')
    for x in (-1.6, 5.2, 12):
        p.box(x, 3, 5, x + 5.6, 15, 11, 'flm_soot')
        p.box(x + 1.2, 3, 3.8, x + 4.4, 15, 5, 'flm_soot'); p.box(x + 1.2, 3, 11, x + 4.4, 15, 12.2, 'flm_soot')
        p.box(x + .8, 15, 5.6, x + 4.8, 16.6, 10.4, 'flm_iron')
        p.box(x + 2, 16.6, 7, x + 3.6, 18.4, 9, 'flm_edge')
    p.box(-1.2, 3.6, 3.6, .4, 5.2, 3.8, 'flm_oxide')            # rust where the paint has burnt off
    p.box(9.4, 13.4, 4.8, 10.2, 14.2, 5, 'flm_oxide'); p.box(14.6, 8, 3.6, 15.8, 9, 3.8, 'flm_oxide')
    p.box(6.6, 3.6, 12.2, 8.6, 4.6, 12.4, 'flm_oxide')
    for y in (5.5, 11.5):
        p.box(-2.2, y, 3.2, 18.2, y + 1.2, 3.8, 'flm_iron'); p.box(-2.2, y, 12.2, 18.2, y + 1.2, 12.8, 'flm_iron')
        p.box(-2.2, y, 3.8, -1.6, y + 1.2, 12.2, 'flm_iron'); p.box(17.6, y, 3.8, 18.2, y + 1.2, 12.2, 'flm_iron')
    p.box(1.2, 18.4, 7.4, 14.8, 19.6, 8.6, 'flm_edge')            # manifold
    p.box(7.4, 19.6, 7.4, 8.6, 21, 8.6, 'flm_edge')
    p.box(5.6, 21, 5.6, 10.4, 21.8, 10.4, 'flm_wrap')             # hand wheel
    p.box(6, 8, 10.9, 10, 10.6, 13.6, 'flm_bone'); p.box(7.2, 8.8, 13.6, 8.8, 9.8, 13.9, 'flm_ember')  # gauge
    p.box(17.4, 2.6, 6.6, 21, 5.4, 9.4, 'flm_edge'); p.box(21, 3.4, 7, 23, 5, 9, 'flm_iron')             # outlet
    shown(p, (28, 35, 0), ground=.45)
    return p


def hose():
    """One straight length of armoured hose, lying on the floor; the game chains them."""
    p = Prop('flm_hose')
    p.box(7, 0, 0, 9, 2, 16, 'flm_iron')
    for z in (1, 5, 9, 13):
        p.box(6.7, 0, z, 9.3, 2.3, z + 1.4, 'flm_edge')
    shown(p, (30, 45, 0))
    return p


def bearer():
    """The burner: a trooper of the House (same torso, legs, shoulders) with a low flat-lidded furnace mask,
    a black front flap edged in dark red and a slightly heavier left glove."""
    r = rp.R('flm_bruleur')
    r.b('head', -4.6, -8.6, -4.6, 9.2, 8.6, 9.2, 'h_coque')                              # closed shell
    r.b('head', -4.9, -9.4, -4.9, 9.8, 1, 9.8, 'h_noir', bord='h_arete')                 # flat lid
    r.b('head', -4.0, -7.6, -5.4, 8.0, 6.8, .8, 'h_noir', bord='h_arete')                # flat mask
    for y in (-5.6, -4.2):
        r.b('head', -2.6, y, -5.65, 5.2, .45, .25, 'lueur_o')
    r.b('head', -4.5, -7.9, -5.9, 9.0, .9, 1.3, 'h_coque', bord='h_arete')               # brow ledge
    r.b('head', -1.8, -2.6, -6.2, 3.6, 2.0, .8, 'h_coque', bord='h_sous')                # filter block
    r.lr('head', -5.2, -5.8, -1.6, .6, 3.4, 3.4, 'h_noir')
    rp.torse_h(r); rp.dos_h(r); rp.jambes_h(r, True); rp.flancs(r)
    rp.tabard(r)
    r.b('body', -2.7, 17.9, -3.5, 5.4, .6, 1.1, 'bordeaux', anim='pan', force=.6, piv=(0, 11, -3.4))
    rp.bras_h(r, ('right_arm',))
    rp.bras_h(r, ('left_arm',), grand=.4)
    r.b('left_arm', -1.55, 5.9, -2.95, 5.3, 2.2, 5.9, 'h_noir', bord='bordeaux')         # glove cuff
    return r


PROPS = (rake, sled, hose)


def main():
    props = [f() for f in PROPS]
    for p in props:
        fit(p)
        print(p.name, len(p.els), 'boxes')
        for line in check(p):
            print('  !', line)
    tex = ASSETS / 'textures/block/props'
    out = ASSETS / 'models/item'
    out.mkdir(parents=True, exist_ok=True)
    for m in sorted({e[2] for p in props for e in p.els}):
        tile(m).save(tex / f'{m}.png', optimize=True)
    for p in props:
        (out / f'{p.name}.json').write_text(json.dumps(p.json(), separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    root = ASSETS.parents[3]
    reliefs = root / 'mods-src/dune-pillards/src/main/resources/assets/dune_pillards'
    bearer().ecrit([str(reliefs)])
    f = reliefs / 'relief/_regles.json'                            # the job "bruleur" of the House
    g = json.loads(f.read_text(encoding='utf-8'))
    g['citoyens']['harkonnen']['bruleur'] = 'flm_bruleur'
    f.write_bytes(json.dumps(g, indent=1).encode('utf-8'))
    # its base skin is the House guard's own, under the new job name
    for base in (root / 'server/kubejs/assets', ):
        d = base / 'minecolonies/textures/entity/citizen/harkonnen'
        for t in 'abdw':
            (d / f'bruleurmale1_{t}.png').write_bytes((d / f'knightmale1_{t}.png').read_bytes())


if __name__ == '__main__':
    main()
