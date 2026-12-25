# -*- coding: utf-8 -*-
# "How to help" panel of the README
from panels import *

ROLES = [
    ('ARTISTS', 'Armour, weapons, faces, clothes, banners, blocks.', BLUE_T),
    ('3D MODELLERS', 'Sandworms, ships, creatures.', VIOLET_T),
    ('BUILDERS', 'Places, towns and camps for each House.', GOLD),
    ('TESTERS', 'Play together and report what breaks.', GREEN),
    ('WRITERS', 'Quests and dialogue.', GOLD),
    ('TRANSLATORS', 'Proofread one of the game languages.', VIOLET_T),
    ('DEVELOPERS', 'Java mods, KubeJS scripts, Python tools.', GREEN),
    ('AI USERS', 'Say what you used and check what it made.', RED_T),
]

def draw(img):
    y = title(img, 'HOW TO HELP', 'No GitHub experience needed: join the Discord and say what you like to make.')
    return cards(img, y, ROLES, 4, seed=20)

render('contribute.png', 31, draw)
