# -*- coding: utf-8 -*-
# Houses, start worlds and travel, from docs/PLAYER_GUIDE.md and docs/SHIPS.md
from panels import *

HOUSES = [
    ('ATREIDES', 'Start: Caladan. Easy. Sea and green, a calm start.', GREEN),
    ('HARKONNEN', 'Start: Giedi Prime. Normal. Industrial, dark, hard.', RED_T),
    ('CORRINO', 'Start: Kaitain. Normal. Palace, politics, Sardaukar.', VIOLET_T),
    ('SMUGGLERS', 'Start: Arrakis. Hard. Trade, contracts, fast craft.', GOLD),
    ('BENE GESSERIT', 'Start: Wallach IX. Hard. Knowledge and influence.', WHITE),
    ('FREMEN', 'Start: Arrakis. Very hard. Deep desert survival.', BLUE_T),
]

def draw(img):
    y = title(img, 'ONE HOUSE, ONE START', 'The oath you swear decides your home world and your difficulty. '
              'Arrakis is where every House ends up, for the spice.')
    y = cards(img, y, HOUSES, 3, seed=50)
    return cards(img, y, [('TRAVEL', 'Only the Spacing Guild crosses space: board at a spaceport and pay in '
                           'solari or spice. Your own craft fly inside one world. Other places to reach: '
                           'Salusa Secundus and the battlefield of Enfeil.', GOLD)], 1, seed=90)

render('worlds.png', 33, draw)
