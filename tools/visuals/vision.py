# -*- coding: utf-8 -*-
# Pillars and core loop, from docs/VISION.md
from panels import *

PILLARS = [
    ('1 CO-OP FIRST', 'Shared colony and team. Solo works too. PvE only.', BLUE_T),
    ('2 COLONY LOOP', 'MineColonies is the spine: citizens, guards, tribute.', GOLD),
    ('3 HOUSE IDENTITY', 'Your House changes look, buildings, skills, quests.', RED_T),
    ('4 MACHINES', 'Create for spice and water. Aeronautics for craft.', OCRE),
    ('5 SEVERAL WORLDS', 'Arrakis is home. The Guild flies you elsewhere.', VIOLET_T),
    ('6 MINECRAFT DUNE', 'Same themes, built from Minecraft rules.', GREEN),
]

def draw(img):
    y = title(img, 'THE VISION', 'Found a colony for a Great House on Arrakis, grow it, build machines '
              'and craft, and travel between the worlds, the Minecraft way.')
    y = cards(img, y, PILLARS, 3)
    y = cards(img, y, [('7 PEOPLE FIRST', 'AI saves time. It never replaces real artists, designers and mappers.', WHITE)], 1, seed=30)
    return cards(img, y, [('THE LOOP', 'Survive, found a colony, gather spice, pay the tribute and trade, '
                           'unlock, defend, build craft, reach a new world, play your House story, '
                           'then come back to the colony.', GOLD)], 1, seed=40)

render('vision.png', 21, draw)
