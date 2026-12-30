#!/usr/bin/env python3
"""The stand of the trophy hall as a model in relief.

Drawn again from two images of the recent films, looked at and never copied: the stepped dais of the imperial throne
and the round window of light, behind an upright lattice, of the dark hall of Arrakeen.
Same options as gen_props_surplus_relief.py:  python tools/gen_props_trophyhall_relief.py [--preview FILE] [--check] [--dry]
"""
from gen_props_surplus_relief import block, main


def trophy_stand():
    p = block('trophy_stand', (22, 155, 0))
    for i, (a, z) in enumerate(((0, 0), (1.2, 2.2), (2.4, 4.4))):                    # the dais, open to the front
        p.box(a, i * 1.5, z, 16 - a, i * 1.5 + 1.5, 16 - i * .3, 'surwall' if i % 2 else 'surring')
    p.box(6, 4.5, 6, 10, 5.1, 9, 'surbrass')                                          # where a hand is laid
    c = 12.4
    for r, h, g in ((7.4, 3.1, 0), (6.8, 4.6, .04), (5.6, 5.9, .08), (3.4, 6.9, .12)):   # the ring of stone
        p.box(8 - r, c - h, 11 + g, 8 + r, c + h, 14.6 - g, 'surframe')
    for r, h, g in ((5.6, 2.2, 0), (4.9, 3.6, .03), (3.7, 4.7, .06), (2, 5.4, .09)):     # the light, seen on both sides
        p.box(8 - r, c - h, 10.7 - g, 8 + r, c + h, 11, 'surglow')
        p.box(8 - r, c - h, 14.6, 8 + r, c + h, 14.9 + g, 'surglow')
    for x, h in ((-4.2, 3.2), (-2.5, 4.6), (-.8, 5.3), (.9, 5.3), (2.6, 4.6), (4.3, 3.2)):   # the lattice
        p.box(8 + x - .3, c - h, 10.1, 8 + x + .3, c + h, 10.7, 'surframe')
    for y in (-2.4, 0, 2.4):
        p.box(3.4, c + y - .25, 10.2, 12.5, c + y + .25, 10.4, 'surscreen')
    for x in (.4, 13.4):                                                              # two posts that carry it
        p.box(x, 4.5, 11.6, x + 2.2, 7.4, 14.2, 'surframe')
        p.box(x + .4, 7.4, 12, x + 1.8, 8, 13.8, 'surbrass')
    return p


if __name__ == '__main__':
    main((trophy_stand,))
