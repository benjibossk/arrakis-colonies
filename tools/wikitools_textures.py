"""Draw the item textures of the cutteray, solido, Ixian damper and spice kitchen, 16x16, and a sheet to look at.
Our own designs. Usage: python tools/wikitools_textures.py [sheet.png]"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent / 'server/kubejs/assets/dune'
INK = (38, 30, 28, 255)
PAL = {
    'c': '#e8a070', 'C': '#c06f45', 'k': '#8a4a30',  # copper
    'i': '#d8dce0', 'I': '#9aa2aa', 'd': '#646c76', 'D': '#42484f',  # iron
    's': '#dcc090', 'b': '#94744a', 'B': '#6d5334',  # wood, sand
    'w': '#f2eee2', 'v': '#c9c0aa',  # foam, cloth
    'o': '#f0892a', 'O': '#b9581a',  # spice
    'y': '#ffe07a', 'Y': '#f0b830', 'm': '#c88a18',  # yellow berries, beer
    'u': '#9fe4ff', 'U': '#3f9fdc', 'n': '#23568c',  # light
    'g': '#7d8a62', 'G': '#566142', 'p': '#b79be0', 'P': '#7a5cae',
    'f': '#7a4a2c', 'F': '#4e2d1c'}  # coffee
ART = {
    # a short thick emitter on a grip, the beam leaving its lens
    'cutteray': ['', '', '  u', '   u', '    uUIi', '    UIiiId', '     IiCCId', '      dCcCId', '       dCCIId', '        ddIkkk', '          DkKk', '          Dkkk', '           kkk'],
    # a flat round base, a cone of light and a little picture above it
    'solido': ['', '      uu', '     uwwu', '      uu', '     uUUu', '    u uu u', '   U  uu  U', '   U U  U U', '  U        U', '  UUUUUUUUUU', '  IiiiiiiiiI', ' dIIIuIIuIIId', ' dddddddddddd', '  DDDDDDDDDD'],
    # a squat drum with a ring of holes and a violet eye
    'ix_damper': ['', '', '      II', '      dd', '    IiiiiI', '   IiIIIIiI', '  IiIPppPIiI', '  iIIpwpPIId', '  iIIppPPIId', '  dIIPPPPIdd', '   dIIIIIIdD', '  DdDdDdDdDD', '   DDDDDDDDD'],
    'akarso': ['', '', '         gG', '        gG', '      bgG', '     b  G g', '    yY  bGg', '   yYYm yY', '   YYmmyYYm', '    mm YYYm', '   yY   mm', '  yYYm', '  YYmm', '   mm'],
    'rachag': ['', '', '', '', '        mf', '    mf mffF', '   mffFmffF', '   fffF fF  m', '    fF mf  mfF', '      mffFmffF', '  mf  fffF fF', ' mffF  fF', ' fffF', '  fF'],
    # a low cup, the coffee dusted with spice, steam above
    'spice_coffee': ['', '     v   v', '    v   v', '     v   v', '', '  wwwwwwwwww', '  wfofFffofv', '  vwwwwwwwwv ww', '  vOOOOOOOOv  v', '  vwwwwwwwwv vv', '   vwwwwwwvvv', '    vvvvvv', '  IiiiiiiiiI', '   dddddddd'],
    # a mug with a head of foam, an orange thread of spice
    'spice_beer': ['', '     www w', '   wwwwwwww', '  wwvwwwvwww', '  vvvvvvvvvv', '  bYyYYYYmYb', '  byoYYYYmYbbb', '  bYoYYYYmYb b', '  dIIIIIIIId b', '  byYoYYYmYb b', '  bYYoYYmmYbbb', '  bYYYYmmmmb', '  dIIIIIIIId', '  BBBBBBBBBB'],
}


def draw(rows):
    px = Image.new('RGBA', (16, 16))
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch != ' ':
                col = PAL[ch.lower()] if ch == 'K' else PAL[ch]
                px.putpixel((x, y), tuple(int(col[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
    out = px.copy()
    for y in range(16):
        for x in range(16):
            if not px.getpixel((x, y))[3] and any(0 <= x + a < 16 and 0 <= y + b < 16 and px.getpixel((x + a, y + b))[3] for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                out.putpixel((x, y), INK)
    return out


images = {k: draw(v) for k, v in ART.items()}
for name, im in images.items():
    assert all(len(r) <= 16 for r in ART[name]) and len(ART[name]) <= 16, name
    im.save(ROOT / f'textures/item/{name}.png')
if len(sys.argv) > 1:
    sheet = Image.new('RGB', (4 * 150, 330), (139, 139, 139))
    d = ImageDraw.Draw(sheet)
    for i, (name, im) in enumerate(images.items()):
        x, y = i % 4 * 150, i // 4 * 165
        big = im.resize((128, 128), 0)
        sheet.paste(big, (x + 6, y + 4), big)
        sheet.paste(im, (x + 128, y + 138), im)
        d.text((x + 6, y + 140), name, fill='white')
    sheet.save(sys.argv[1])
