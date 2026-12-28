#!/usr/bin/env python3
"""The house shield projector of a colony: a block in relief, drawn with the engine of objets_dune.py (nothing copied).

Plated plinth, four bronze buttresses, stacked field coils around a lit core, emitter dish on top.

Usage:  python tools/gen_house_shield.py [--preview FILE]
"""
import argparse

from objets_dune import Model, sheet


def house_shield():
    m = Model('house_shield', kind='block', size=128)
    c = (8, 0, 8)
    m.box((0, 0, 0), (16, 2.6, 16), 'gun', paint={'up': lambda d, w, h: (
        d.rectangle((2, 2, w - 3, h - 3), outline=(36, 37, 41, 255)),
        [d.rectangle((x, y, x + 1, y + 1), fill=(198, 201, 204, 255)) for x in (4, w - 6) for y in (4, h - 6)])})
    m.drum(c, 6.2, 2.6, 4, 'black', sides=16)
    m.drum(c, 3, 4, 12.4, 'blue', sides=16)                  # the core
    for y in (4.6, 7, 9.4):                                  # field coils
        m.drum(c, 4.6, y, y + 1.3, 'bronze', sides=16)
    for x in (1, 12.6):                                      # buttresses
        for z in (1, 12.6):
            m.box((x, 2.6, z), (x + 2.4, 11, z + 2.4), 'bronze')
            m.box((x + .5, 11, z + .5), (x + 1.9, 13, z + 1.9), 'steel')
            m.box((x + .8, 13, z + .8), (x + 1.6, 13.8, z + 1.6), 'blue')
    for z in (1.9, 13.1):                                    # bus bars
        m.box((3.4, 3, z), (12.6, 3.8, z + 1), 'gold')
        m.box((z, 3, 3.4), (z + 1, 3.8, 12.6), 'gold')
    m.drum(c, 5.2, 12.4, 13.4, 'gun', sides=16)              # emitter dish
    m.drum(c, 3.6, 13.4, 14.2, 'pale', sides=16)
    m.drum(c, 1.4, 14.2, 16, 'blue')
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    a = ap.parse_args()
    m = house_shield()
    m.save()
    print(m.name, len(m.elements), 'boxes, atlas filled to', m.y + m.row, '/', m.size)
    if a.preview:
        sheet([m], a.preview)


if __name__ == '__main__':
    main()
