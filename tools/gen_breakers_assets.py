#!/usr/bin/env python3
"""The shield breaker: slow-pellet launcher and slow charge, models in relief drawn with the engine of objets_dune.py.

Both lie along Z with the nose to the north (-Z), the way the charge flies when shown by an item display.

Usage:  python tools/gen_breakers_assets.py [--preview FILE]
"""
import argparse

from objets_dune import Model, fit, sheet, show


def slow_launcher():
    m = Model('slow_launcher', size=128)
    m.ring((8, 9, 7), 2.1, .9, 18, 'plast')                  # the tube
    for z, mat in ((-2, 'bronze'), (3, 'gun'), (12, 'gun'), (16.4, 'bronze')):
        m.ring((8, 9, z), 2.55, .9, 1.4, mat)                # muzzle, bands, breech
    m.box((6.4, 7.4, 16.6), (9.6, 10.6, 18), 'gun')          # breech plug
    m.box((7.3, 8.3, -1.4), (8.7, 9.7, -.4), 'blue')         # the charge seen at the muzzle
    m.box((7.2, 4.2, 5), (8.8, 7, 7.2), 'hide')              # grip
    m.box((7.4, 4.6, 8.6), (8.6, 7, 9.4), 'gun')             # trigger guard
    m.box((7, 4.8, 12), (9, 7, 15.4), 'hide')                # shoulder rest
    m.box((7.2, 11.2, 4), (8.8, 12, 10), 'gun')              # sight rail
    m.box((7.4, 12, 4.4), (8.6, 14, 5.6), 'bronze')
    m.box((7.6, 12.4, 4.2), (8.4, 13.6, 4.4), 'blue')        # its lens
    m.box((9.8, 8, 4), (10.8, 10, 11), 'bronze')             # power cell of the lock
    for z in (5, 7, 9):
        m.box((10.8, 8.5, z), (11.2, 9.5, z + 1), 'blue')
    show(m, (25, 135, 0), .7, (0, 0, 0), 'object', .5)
    return m


def slow_charge():
    m = Model('slow_charge', size=64)
    m.ring((8, 8, 8.5), 1.5, 1.3, 8, 'steel')                # casing
    m.box((7, 7, 4.5), (9, 9, 12.5), 'gun')
    m.ring((8, 8, 6.5), 2.3, .7, 1.2, 'bronze')              # the two field coils that slow it
    m.ring((8, 8, 10), 2.3, .7, 1.2, 'bronze')
    m.box((6.9, 6.9, 3), (9.1, 9.1, 4.5), 'bronze')          # nose
    m.box((7.4, 7.4, 1.6), (8.6, 8.6, 3), 'blue')            # contact point
    m.box((7.2, 7.2, 12.5), (8.8, 8.8, 13.6), 'blue')        # suspensor
    for a, b in (((8, 10, 11), (8, 12, 13.6)), ((8, 4, 11), (8, 6, 13.6))):
        m.box((7.7, a[1], a[2]), (8.3, b[1], b[2]), 'gun')   # fins
    for x0 in (4, 10):
        m.box((x0, 7.7, 11), (x0 + 2, 8.3, 13.6), 'gun')
    show(m, (25, 135, 0), 1.0, (0, 0, 0), 'object', .5)
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    a = ap.parse_args()
    models = [slow_launcher(), slow_charge()]
    for m in models:
        fit(m)
        m.save()
        print(m.name, len(m.elements), 'boxes, atlas filled to', m.y + m.row, '/', m.size)
    if a.preview:
        sheet(models, a.preview)


if __name__ == '__main__':
    main()
