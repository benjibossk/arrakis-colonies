#!/usr/bin/env python3
# Item textures and texts of the goods of Caladan (server_scripts/dune_freight.js). Drawing and writing: industry_assets.py
#   python -X utf8 tools/freight_assets.py [sheet.png]     write everything (safe to run again)
import sys
import industry_assets as A
from freight_text import T

A.SHAPES.update({
    'sheaf': ['', '  a1  a1  a1', '  11  11  11', '   2   2   2', '   2  22  2', '    2 22 2', '     2222', '    bbbbbb', '     2222', '    22 222', '   22  2 22', '   3   3  3'],
    'melon': ['', '       33', '      3', '    111111', '   11a2112211', '  11a221122123', '  1a2211221223', '  122112212233', '  122112212233', '   2211221233', '    22222333', '      3333'],
    'slices': ['', '', '', '   11111', '  1222221', '  122a2221', '   3333 11111', '       1222221', '  11111122a2221', ' 1222221 33333', ' 122a2221', '  33333'],
    'fish': ['', '', '', '', '     1111     3', '   11111111  33', '  1a11111111333', '  222222222233', '   2222222   33', '     2222     3'],
    'fillet': ['', '', '', '', '', '     1111111', '   11a1a1a1111', '  1a1a1a1a11222', '  222222222223', '   3333333333'],
    'grapes': ['', '       3 bb', '       3bbbb', '    11 3 11', '   1a2211a221', '   12221 1223', '    33 11 33', '     1a2211', '     122213', '      3311', '      1a223', '       333'],
    'jar': ['', '', '    333333', '    1aaaa3', '   111111133', '   1a2222223', '   1a2222223', '   1a2222223', '   122222223', '   122222223', '    3333333'],
    'bottle': ['', '       bb', '       13', '       13', '      1133', '     1a2223', '     1a2223', '     1bbbb3', '     1bbbb3', '     1a2223', '     122223', '     333333'],
    'crate': ['', '', '  333333333333', '  311111111113', '  313222222313', '  312322223213', '  3122aaaa2213', '  3122aaaa2213', '  312322223213', '  313222222313', '  311111111113', '  333333333333'],
})
WOOD = ((196, 150, 92), (156, 112, 64), (92, 62, 36))
BLEND = {'sun': (150, 40, 52), 'dawn': (208, 160, 64), 'dusk': (96, 52, 112)}
ITEMS = {
    'paddy': ('sheaf', ((216, 190, 100), (170, 146, 70), (110, 92, 44)), (245, 228, 150), (120, 80, 40)),
    'rice': ('pile', ((250, 246, 228), (222, 214, 186), (160, 150, 122)), (255, 255, 250), None),
    'paradan': ('melon', ((214, 196, 96), (172, 160, 62), (112, 104, 40)), (246, 234, 160), None),
    'dried': ('slices', ((236, 170, 80), (200, 128, 52), (128, 76, 32)), (250, 214, 130), None),
    'catch': ('fish', ((150, 170, 186), (102, 122, 144), (62, 78, 100)), (20, 24, 30), None),
    'fillet': ('fillet', ((238, 176, 150), (206, 128, 108), (140, 82, 70)), (250, 226, 214), None),
    'fish': ('fish', ((196, 226, 238), (140, 188, 212), (90, 130, 162)), (20, 24, 30), None),
}
for b, c in BLEND.items():
    tones = (tuple(min(255, v + 45) for v in c), c, tuple(v * 55 // 100 for v in c))
    ITEMS['grapes_' + b] = ('grapes', tones, (245, 220, 230), (90, 130, 60))
    ITEMS['must_' + b] = ('jar', tones, (222, 232, 236), None)
    ITEMS['wine_' + b] = ('bottle', tones, (240, 244, 246), (232, 214, 170))
for k, c in {'rice': (240, 234, 208), 'fruit': (226, 150, 60), 'fish': (130, 180, 210), **BLEND}.items():
    ITEMS['crate_' + k] = ('crate', WOOD, c, None)


def write():
    A.ITEMS.update(ITEMS)
    for name in ITEMS:
        A.icon(name).save(A.ASSETS / 'textures/item' / ('cld_%s.png' % name))
    A.T, A.OWN = T, ('"item.dune.cld_', '"dune.cld.', '"dune.why.freight"')
    A.write_langs()


if __name__ == '__main__':
    write()
    if len(sys.argv) > 1:
        A.ITEMS.clear()
        A.ITEMS.update(ITEMS)
        A.sheet(sys.argv[1])
    print('freight: %d icons, %d texts in %d languages' % (len(ITEMS), len(T), len(A.LANGS)))
