"""Draw the item textures of the war goods (dune_wargoods_engine.js), 16x16, and a sheet to look at.
Usage: python tools/wargoods_textures.py [sheet.png]"""
import json
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune'
INK = (38, 30, 28, 255)
PAL = {
    'c': '#e8a070', 'C': '#c06f45', 'k': '#8a4a30',  # copper
    'i': '#d8dce0', 'I': '#9aa2aa', 'd': '#646c76', 'D': '#42484f',  # iron
    's': '#dcc090', 'S': '#bf9d68', 'b': '#94744a', 'B': '#6d5334',  # cloth, sand
    'w': '#f2eee2', 'W': '#d3cbb8', 'v': '#aaa08c',  # linen
    'r': '#d8402f', 'R': '#8f2420', 'y': '#ffe07a', 'Y': '#f0a030',
    'u': '#9fe4ff', 'U': '#3f9fdc', 'n': '#23568c',  # shield blue
    'g': '#7d8a62', 'G': '#566142', 'x': '#2a2a2e'}
# '.' is empty; the dark outline is added around the drawing
ART = {
    'wg_belt_open': ['', '', '', '   cccccccccc', '   CCCCCCCCCC', '   k k k k k', '', '   cccccccccc', '   CCCCCCCCCC', '   kkkkkkkkkk', '', '   k k k k k', '   cccccccccc', '   kkkkkkkkkk'],
    'wg_belt': ['', '   y  y  y  y', '   cy cy cy cy', '   Ck Ck Ck Ck', '   Ck Ck Ck Ck', '  bbbbbbbbbbbbb', '  BBBBBBBBBBBBB', '   Ck Ck Ck Ck', '   Ck Ck Ck Ck', '   kk kk kk kk'],
    'wg_dressing': ['', '', '   wwwwwwwwww', '  wwwwwwwwwwWW', '  wwwwGGwwwwWv', '  wwwwGGwwwwWv', '  wwGGGGGGwwWv', '  wwGGGGGGwwWv', '  wwwwGGwwwwWv', '  wwwwGGwwwwWv', '  wwwwwwwwwwWv', '  WWWWWWWWWWvv', '   vvvvvvvvvv'],
    'wg_cell': ['', '     dIId', '     DddD', '   IIIIIIIIII', '   dddddddddD', '   dUuuuuUUdD', '   dUwuuuUUdD', '   dUwuuuUndD', '   dUuuuuUndD', '   dUuuuUUndD', '   dUUUUUnndD', '   dddddddddD', '   IIIIIIIIId', '   DDDDDDDDDD'],
    'wg_felt': ['', '', '', '    WWvWWWvW', '   WvWWWvWWWv', '  vWWWvWWWvWWv', '  WWvWWWvWWWvb', '  WvWWvWWWvWWb', '  vWWWWvWvWWvb', '  WWvWWWWWvWbb', '   bvbbvbbbbb'],
    'wg_filter': ['', '     dIIIId', '    dIIIIIId', '   ddddddddD', '   dwWwWwWwD', '   dwWwWwWwD', '   dwWwWwWwD', '   dwWwWwWwD', '   dwWwWwWwD', '   dwWwWwWwD', '   ddddddddD', '    DdUuUdDD', '     DDDDDD'],
    'wg_ballast': ['', '', '', '', '       ss', '     ssSs', '    sSssSss', '   ssSSssSSs', '   sSsSbSssSS', '  sSSssSSbSSSb', '  SbSSbSSSSbSb', '   bBbbBbbBbb'],
    'wg_sandbag': ['', '', '     ssssss', '   ssssssssSS', '  sssSsssSssSb', '  ssssssSsssSb', '  SsSsssssSSbb', '   bbbbbbbbbB', '  ssssssssssSS', ' ssSssssSsssSSb', ' sssssSssssSsSb', ' SssSssssSsSSbb', '  bbbbbbbbbbbB'],
    'wg_flash': ['', '', '', '', '', '      wwy', '     wwwwI', '    wIwywwI', '   wwwwwIwId', '  wIwywIwwIId', '  IwIIwIIwIdd', '   dddddddDD'],
    'wg_flare': ['      y  y', '    y  yy', '      yww y', '      Ywwy', '      YyyY', '      rrrR', '      rrrR', '      rrrR', '      wwWv', '      rrrR', '      rrrR', '      rrrR', '      ddDD', '      IIdD'],
    'wg_caltrop_raw': ['', '', '   I       I', '   dI     Id', '    dI   Id', '     dI Id', '      dId', '      IdI', '     Id dI', '    Id   dI', '   Id     dI', '   d       d'],
    'wg_caltrop': ['', '       i', '       i', '       I', '      iId', '      iId', '      iId', '     iIIdd', '    iIIdddd', '   iIId dddd', '  iIId   dddD', '  iId     ddD', ' ii         DD'],
    'wg_mortar': ['', '    IiId', '    DxxD', '    iIdD', '     iIdD', '     iIdD', '      iIdD', '      iIdDd', '       iIdDd', '      dIdDD d', '     d  dDD  d', '    d   ddD   d', '   d   IIIddD', '      IIddddDD', '      DDDDDDD'],
    'wg_smoke': ['      IIII', '     W dd W', '    vW dd vW', '      gggG', '     gggggG', '     gggggG', '     wwwwwW', '     gggggG', '     gggggG', '     wwwwwW', '     gggggG', '     gggggG', '     GGGGGG', '      DDDD'],
}


def draw(rows):
    im = Image.new('RGBA', (16, 16))
    px = im.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ' ':
                px[x, y] = tuple(int(PAL[ch][i:i + 2], 16) for i in (1, 3, 5)) + (255,)
    out = im.copy()
    for y in range(16):
        for x in range(16):
            if not px[x, y][3] and any(0 <= x + a < 16 and 0 <= y + b < 16 and px[x + a, y + b][3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), INK)
    return out


images = {k: draw(v) for k, v in ART.items()}
for name, im in images.items():
    im.save(ROOT / f'textures/item/{name}.png')
if len(sys.argv) > 1:
    sheet = Image.new('RGB', (len(images) // 2 * 140, 330), (139, 139, 139))
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(images.items()):
        x, y = i % 7 * 140, i // 7 * 165
        big = im.resize((128, 128), 0)
        sheet.paste(big, (x + 6, y + 4), big)
        sheet.paste(im, (x + 100, y + 134), im)
        d.text((x + 6, y + 138), name, fill='white')
    sheet.save(sys.argv[1])
