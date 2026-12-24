"""Main menu: logo, subtitle, splash lines and panorama. python tools/build_title.py [folder of six shots]

The logo uses the lettering of docs/curseforge/make_art.py. The panorama is six square screenshots of the
game (field of view 90, HUD hidden), named 0.png to 5.png: yaw 0, 90, 180, 270, then straight up and down.
"""
import importlib.util
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "server/kubejs/assets/minecraft"
TITLE = OUT / "textures/gui/title"

spec = importlib.util.spec_from_file_location("make_art", ROOT / "docs/curseforge/make_art.py")
art = importlib.util.module_from_spec(spec)
spec.loader.exec_module(art)
art.GLYPHS.update({
    "H": "10001 10001 10001 11111 10001 10001 10001",
    "P": "11110 10001 10001 11110 10000 10000 10000",
    "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110",
    "X": "10001 10001 01010 00100 01010 10001 10001",
})

SPLASHES = """\
Six Houses, one planet!
Mind the worm!
Water is wealth!
Shields up!
Do not walk in step!
The harvester is late!
Pay the tribute!
Trust nobody!
Obey or betray!
The desert remembers!
Drink your own sweat!
Listen to the sand!
Never without a stillsuit!
A slow blade gets through!
The storm is coming!
Smugglers give change!
Smells like cinnamon!
Built by colonists!
The Emperor is watching!
Your sietch needs you!
"""


def lettering(size, text, px, top, light, dark):
    """Text centred in the picture, lit from above, with a dark edge that reads on sky and on sand."""
    image = Image.new("RGBA", size, (0, 0, 0, 0))
    left = (size[0] - art.text_width(text, px)) // 2
    mask = Image.new("L", size, 0)
    art.draw_text(ImageDraw.Draw(mask), text, left, top, px, 255, 0)
    # draw_text paints its shadow first: keep the letters alone
    mask = mask.point(lambda v: 255 if v > 128 else 0)
    edge = mask.filter(ImageFilter.MaxFilter(2 * max(2, px // 3) + 1))
    drop = Image.new("L", size, 0)
    drop.paste(edge, (0, px // 2))
    image.paste((40, 18, 14, 255), (0, 0), drop)
    image.paste((64, 28, 20, 255), (0, 0), edge)
    fill = art.gradient(size[0], size[1], [(0, light), (top / size[1], light), ((top + 7 * px) / size[1], dark), (1, dark)])
    image.paste(fill, (0, 0), mask)
    return image


def panorama(folder):
    for i in range(6):
        shot = Image.open(Path(folder) / f"{i}.png").convert("RGB")
        side = min(shot.size)
        x, y = (shot.width - side) // 2, (shot.height - side) // 2
        shot = shot.crop((x, y, x + side, y + side)).resize((1024, 1024), Image.LANCZOS)
        shot.quantize(256, dither=Image.FLOYDSTEINBERG).save(TITLE / f"background/panorama_{i}.png", optimize=True)


def main():
    (TITLE / "background").mkdir(parents=True, exist_ok=True)
    (OUT / "texts").mkdir(exist_ok=True)
    # the menu shows the top 176 of 256 lines of the logo, and the top 56 of 64 of the subtitle
    logo = lettering((1024, 256), "ARRAKIS COLONIES", 11, 48, (255, 240, 205), (232, 150, 74))
    logo.save(TITLE / "minecraft.png", optimize=True)
    logo.save(TITLE / "minceraft.png", optimize=True)  # the rare misspelt logo of the base game
    lettering((512, 64), "SIX HOUSES ONE PLANET", 3, 14, (255, 226, 170), (240, 180, 110)).save(TITLE / "edition.png", optimize=True)
    (OUT / "texts/splashes.txt").write_text(SPLASHES, encoding="utf8", newline="\n")
    if len(sys.argv) > 1:
        panorama(sys.argv[1])


if __name__ == "__main__":
    main()
