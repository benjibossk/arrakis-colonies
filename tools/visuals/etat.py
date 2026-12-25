# -*- coding: utf-8 -*-
# "Where it stands" panel of the README
from panels import *

def draw(img):
    y = title(img, 'WHERE IT STANDS', 'Playable, early beta. Built fast and still young: expect bugs and '
              'rough balance.')
    y = cards(img, y, [
        ('IN THE PACK', 'Six Houses with their own gear, colony style and story. Seven worlds to visit. '
         'Worms, spice, ships, a war between the Houses, contracts, duels and late-game events.', GREEN),
        ('LIGHTLY TESTED', 'Checked by one player in game, and by simulated players for server load. '
         'No session yet with two real players at once. Gamepad never tried with a real pad.', GOLD),
        ('IN PROGRESS', 'The carryall that lifts a harvester. A map of the war and spice prices that '
         'follow it. The last tasks at the Keep. The five skill schools.', BLUE_T),
    ], 3, seed=60)
    return cards(img, y, [('NOT DONE', 'Tuned quest costs and pace, proofread translations, art by real '
                           'artists, a release approved on CurseForge.', RED_T)], 1, seed=70)

render('status.png', 11, draw)
