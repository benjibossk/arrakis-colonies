#!/usr/bin/env python3
"""The shield breaker: the Fremen rocket launcher and its rocket, models in relief drawn with the engine of objets_dune.py.

Shape after the launcher of the harvester attack (Dune: Part Two), see docs/HOUSE_STYLE.md: open two-pronged tail,
long faceted tube with a dark window in its side, raised collar, neck, boxed head with a chamfered end.
Both lie along Z with the nose to the north (-Z), the way the charge flies when shown by an item display.

Usage:  python tools/gen_breakers_assets.py [--preview FILE]
"""
import argparse

from objets_dune import MAT, Model, fit, sheet

MAT.update({
    'fbody':  ((30, 32, 30), (70, 72, 64), (122, 124, 110), 'metal'),    # matte grey-olive metal
    'fhead':  ((20, 21, 20), (50, 52, 47), (96, 98, 88), 'cast'),
    'fdark':  ((12, 13, 13), (26, 28, 28), (56, 60, 58), 'cast'),
    'fworn':  ((58, 58, 50), (108, 106, 90), (168, 166, 146), 'metal'),  # rubbed edges
    'fglass': ((34, 46, 62), (66, 84, 106), (150, 170, 188), 'metal'),   # the sighting screen
    'frkt':   ((16, 20, 26), (40, 48, 60), (86, 98, 112), 'metal'),      # the rocket, blue-grey
})


def grooves(*at, horizontal=False, col=(20, 22, 22)):
    """Pressed lines across a face, at fractions of its width (or height)."""
    def draw(d, w, h):
        for f in at:
            v = int(f * ((h if horizontal else w) - 1))
            d.line([(0, v), (w - 1, v)] if horizontal else [(v, 0), (v, h - 1)], fill=col + (255,))
    return draw


def slats(d, w, h):
    """The ribbed inside of the side window."""
    for x in range(1, w - 1, 3):
        d.line([(x, 1), (x, h - 2)], fill=(58, 62, 60, 255))


def held(m, third, first):
    """third/first: (rotation, translation, scale); the left hand is mirrored by the game itself."""
    for side in ('right', 'left'):
        for view, (r, t, s) in (('thirdperson', third), ('firstperson', first)):
            m.display[f'{view}_{side}hand'] = {'rotation': list(r), 'translation': list(t), 'scale': [s] * 3}


def slow_launcher():
    m = Model('slow_launcher', size=256)
    lines = grooves(.3, .55, horizontal=True)
    # the tail: two prongs round the open breech
    m.box((5.6, 11.4, 24), (10.4, 13, 30), 'fbody', paint={'west': grooves(.7), 'east': grooves(.3)})
    m.box((5.6, 7, 24), (10.4, 8.8, 30), 'fbody', paint={'west': grooves(.7), 'east': grooves(.3)})
    m.box((6.2, 8.8, 24), (9.8, 11.4, 24.6), 'fdark')                       # the mouth of the tube
    # the long faceted tube
    m.drum((8, 10, 0), 3, 2, 24, 'fbody', axis='z', sides=8)
    m.box((10.8, 8.9, 9), (11.16, 11.6, 19), 'fdark', paint={'east': slats})   # the window, outer side
    for z0, z1 in ((8.4, 9), (19, 19.6)):
        m.box((10.8, 8.6, z0), (11.3, 11.9, z1), 'fworn')
    m.box((6.8, 13, 10), (9.2, 13.3, 23), 'fworn')                          # the worn spine
    m.box((6.9, 6.3, 2.5), (9.1, 7.1, 22), 'fhead')                         # lower rail
    m.box((6.4, 4.6, 8), (9.6, 6.4, 14), 'fhead', paint={'west': lines, 'east': lines})   # box under the tube
    # the raised collar, then the neck
    m.box((4.4, 6.4, -2), (11.6, 13.6, 2.6), 'fbody', paint={'west': grooves(.25, .8), 'east': grooves(.2, .75), 'up': grooves(.5, horizontal=True)})
    m.box((11.6, 8.4, -.8), (11.8, 11.6, 1.4), 'fworn')
    m.box((5.6, 13.6, -1.4), (10.4, 14.1, .4), 'fworn')                     # its lugs
    m.box((6, 8, -3.6), (10, 12, -2), 'fdark')
    m.box((10, 8.8, -3.4), (11.1, 10.6, -2.2), 'fworn')                       # pivot knob
    # the boxed head, longer than tall, chamfered at the end
    m.box((4.5, 7.4, -13.8), (11.5, 14, -3.6), 'fhead',
          paint={'west': grooves(.18, .72), 'east': grooves(.28, .82), 'up': grooves(.6, horizontal=True)})
    for x0 in (4.25, 11.25):
        m.box((x0, 8.4, -12.4), (x0 + .5, 9.2, -5), 'fdark')
    m.box((5.1, 8, -15.2), (10.9, 13.4, -13.8), 'fbody')
    m.box((5.9, 8.8, -16), (10.1, 12.6, -15.2), 'fdark')                    # the muzzle
    m.box((4.3, 13.7, -14.6), (11.7, 14.4, -13), 'fworn')                   # the lip over it
    m.box((5.4, 6.4, -12), (10.6, 7.4, -4.6), 'fbody')                      # the frame under the head
    # the optic on the head
    m.drum((7, 15.6, 0), .9, -8.6, -3.8, 'fdark', axis='z', sides=8)
    m.box((6.3, 14.9, -8.9), (7.7, 16.3, -8.5), 'fglass')
    m.box((6.6, 14, -6.6), (7.4, 14.9, -5.6), 'fbody')
    # the sighting screen beside the tube, by the face
    m.box((.9, 10.2, 4.6), (4.2, 14.6, 5.4), 'fworn')
    m.box((1.4, 10.7, 5.38), (3.7, 14.1, 5.6), 'fglass')
    m.box((4.2, 11, 4.7), (5.4, 11.8, 5.3), 'fdark')
    # grips: the trigger hand under the middle, the other forward under the head
    m.rod((8, 6.4, 6.6), (8, 1.6, 8.6), 1.6, 'fdark', plane='x', w=1.5)
    m.box((7.6, 3.6, 8.4), (8.4, 4.2, 11), 'fhead')                         # trigger guard
    m.rod((8, 6.6, -7), (8, 1.8, -9), 1.9, 'fdark', plane='x', w=1.8)
    m.box((6.6, 5, -9), (9.4, 6.4, -5.8), 'fhead')
    m.rod((8, 2.4, -8.6), (8, 6.4, -4.6), .6, 'fdark', plane='x', w=1)        # its brace
    # the carrying strap, slack under the rear half
    for z in (15, 22):
        m.box((11, 7.8, z), (11.7, 8.6, z + .8), 'fdark')
        m.box((11.3, 4.6, z + .1), (11.6, 7.8, z + .7), 'fdark')
    m.box((11.3, 4.2, 15.1), (11.6, 4.8, 22.7), 'fdark')

    m.display = {'gui': {'rotation': ICON, 'translation': [0, 0, 0], 'scale': [.4] * 3},
                 'ground': {'translation': [0, 3, 0], 'scale': [.35] * 3},
                 'fixed': {'rotation': [0, 90, 0], 'scale': [.4] * 3},
                 'head': {'translation': [0, 13, 0], 'scale': [.55] * 3}}
    # third person: the arm cannot be raised by a model, so the tube is set on the right shoulder as in the film
    held(m, ((72, 0, 0), (1, 0, 12), .55), ((2, -4, 0), (.5, 1.5, -4), .5))
    return m


def slow_charge():
    """The rocket: long, square in section, grooved, with a bevelled point."""
    m = Model('slow_charge', size=64)
    side = grooves(.28, .72, horizontal=True, col=(12, 16, 22))
    edge = grooves(.5, horizontal=True, col=(96, 108, 120))
    m.box((6.6, 6.6, 3), (9.4, 9.4, 14), 'frkt', paint={'west': side, 'east': side, 'up': grooves(.5, col=(12, 16, 22)), 'down': grooves(.5, col=(12, 16, 22))})
    m.box((6.45, 7.7, 4), (9.55, 8.3, 12.5), 'frkt', paint={'west': edge, 'east': edge})
    for i, h in enumerate((1.25, 1.05, .85, .65, .45, .25)):               # the bevelled point
        m.box((8 - h, 8 - h, 2.2 - .75 * i), (8 + h, 8 + h, 3 - .75 * i), 'frkt')
    for y in (6.75, 9.25):
        m.box((7.3, y - .2, 2), (8.7, y + .2, 3.4), 'fdark')
    for y in (6.45, 9.4):                                                 # ribs above and below
        m.box((7.75, y, 4), (8.25, y + .15, 12.5), 'frkt')
    for x in (6.4, 9.3):
        m.box((x, 7.3, 2), (x + .3, 8.7, 3.4), 'fdark')
    for x, y in ((6.3, 8), (9.7, 8), (8, 6.3), (8, 9.7)):                 # dark tips of the tail fins
        m.box((x - .3, y - .3, 15.5), (x + .3, y + .3, 16), 'fdark')
    m.box((7, 7, 14), (9, 9, 14.8), 'fdark')                               # tail
    m.box((6.3, 7.6, 13), (9.7, 8.4, 16), 'fhead')
    m.box((7.6, 6.3, 13), (8.4, 9.7, 16), 'fhead')
    m.box((6.55, 6.55, 11.2), (9.45, 9.45, 11.8), 'fworn')

    m.display = {'gui': {'rotation': ICON, 'translation': [0, 0, 0], 'scale': [.8] * 3},
                 'ground': {'translation': [0, 3, 0], 'scale': [.5] * 3},
                 'fixed': {'rotation': [0, 90, 0], 'scale': [.8] * 3},
                 'head': {'translation': [0, 13, 0], 'scale': [.6] * 3}}
    held(m, ((72, 0, 0), (0, 2.5, 1), .5), ((0, 12, 0), (0, 2, -1), .55))
    return m


# inventory view: seen from its left side, the length on the diagonal, nose up and to the right
ICON = [-68, -137, -82]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview')
    a = ap.parse_args()
    models = [slow_launcher(), slow_charge()]
    for m in models:
        fit(m, 15.6)
        m.save()
        print(m.name, len(m.elements), 'boxes, atlas filled to', m.y + m.row, '/', m.size)
    if a.preview:
        sheet(models, a.preview)


if __name__ == '__main__':
    main()
