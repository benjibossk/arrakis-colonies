"""Draws the square avatars of our own mod projects: python docs/curseforge/make_mod_art.py

Original art only: the dunes of make_art.py and hand-drawn 16x16 icons.
"""
from PIL import Image, ImageDraw

from make_art import HERE, SS, scene

SIZE = 512
PALETTE = {
    "k": (24, 18, 20), "K": (52, 44, 48), "g": (112, 104, 104), "G": (176, 168, 160), "w": (244, 238, 222),
    "b": (92, 54, 32), "B": (148, 92, 50), "t": (206, 156, 92), "T": (240, 204, 140),
    "o": (226, 112, 32), "O": (255, 172, 64), "r": (152, 34, 30), "c": (70, 150, 200), "C": (150, 216, 244),
    "y": (236, 190, 72), "e": (60, 112, 84),
}
ICONS = {
    "dune-guide": """
................
..kkkkkkkkkkkk..
.kbBBBBBBBBBBbk.
.kbBBBBBBBBBBwk.
.kbByyyyyyyyBwk.
.kbByBBBBBByBwk.
.kbByBBOOBByBwk.
.kbByBOooOByBwk.
.kbByBOooOByBwk.
.kbByBBOOBByBwk.
.kbByBBBBBByBwk.
.kbByyyyyyyyBwk.
.kbBBBBBBBBBBwk.
.kbwwwwwwwwwwwk.
..kkkkkkkkkkkk..
................""",
    "dune-world": """
.....kkkkkk.....
...kkTTTTTTkk...
..kTTTTttTTTTk..
.kTTTttttttTTtk.
.kTTttTTTTttttk.
kTTTTTTTTTTTTttk
kTttttTTTTTTtttk
kttBBttttTTttttk
ktBBBBBttttttBBk
ktttBBBBBttBBBBk
kttttttBBBBBBBbk
.ktttttttBBBBbk.
.kBBtttttttBbbk.
..kBBBBttBBbbk..
...kkBBBBbbkk...
.....kkkkkk.....""",
    "dune-pillards": """
................
.CCCCCCCCCCCCCC.
.CkkkkkkkkkkkkC.
.CkrrrrGGrrrrkC.
.CkrrrrGGrrrrkC.
.CkrrrrGGrrrrkC.
.CkrryyyyyyrrkC.
.CkrrrrGGrrrrkC.
.CkrrrrGGrrrrkC.
.CkrrrrGGrrrrkC.
.CCkrrrGGrrrkCC.
..CkrrrGGrrrkC..
..CCkrrGGrrkCC..
...CCkrrrrkCC...
....CCkkkkCC....
.....CCCCCC.....""",
    "dune-creatures": """
................
..kk......kk....
.kTTk....kTTk...
.kToTk..kToTk...
.kToTkkkkToTk...
..kTTttttTTk....
...ktttttttk....
..kttkttktttk...
..kttkttkttttk..
..kttttttttttTk.
.kkTTkkTTttttTk.
...kTTTTttttttk.
....kTTtttttTkkk
....kTkTtkTTk..k
....kwkkwkkwk.kk
............kkk.""",
    "dune-vehicles": """
................
kk............kk
CCkk........kkCC
kCCCkk....kkCCCk
.kkCCCkkkkCCCkk.
...kkCCGGCCkk...
.....kGCCGk.....
kkkkkkGCCGkkkkkk
CCCCCCGGGGCCCCCC
kkkkkkGggGkkkkkk
.....kGggGk.....
......kGgk......
......kGgk......
.....kGGggk.....
....kGkkkkgk....
....kk....kk....""",
    "dune-ships": """
................
kGGGGGGk........
.kkkkkkkk.......
.......kkk......
.....kkkkkkk....
...kkyyyyyyyk...
..kyyCCyyyyyyk..
..kyCCccyyyyyykk
..kyyyyyyyyyyyyk
...kBBBBBBBBBkk.
....kkkkkkkkk...
.....k.....k....
....kkk...kkk...
................
................
................""",
    "dune-ui": """
................
.kkkkkkkkkkkkkk.
.kyyyyyyyyyyyyk.
.kyKKKKKKKKKKyk.
.kyKooKKKKKKKyk.
.kyKooKwwwwwKyk.
.kyKKKKKKKKKKyk.
.kyKGGGGGGGGKyk.
.kyKKKKKKKKKKyk.
.kyKGGGGGGKKKyk.
.kyKKKKKKKKKKyk.
.kyyyyyyyyyyyyk.
.kkkkkkkkkkkkkk.
....kyk.........
....kk..........
................""",
    "dune-worms": """
.....kkkkkk.....
...kkBBBBBBkk...
..kBwkwkwkwkBk..
.kBwrrrrrrrrwBk.
.kBkrkkkkkkrkBk.
.kBwrkkkkkkrwBk.
.kBkrkkkkkkrkBk.
.kBwrkkkkkkrwBk.
.kBkrrrrrrrrkBk.
.kbBwkwkwkwkBbk.
.kbbBBBBBBBBbbk.
.kbbbkkkkkkbbbk.
.kbBBBBBBBBBBbk.
.kkbbbbbbbbbbkk.
TTTkkbbbbbbkkTTT
tTTTTTttttTTTTTt""",
}


def avatar(name, rows):
    image = scene(SIZE * SS, SIZE * SS, 0.62).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    draw = ImageDraw.Draw(image)
    lines = rows.strip().splitlines()
    assert len(lines) == 16 and all(len(line) == 16 for line in lines), name
    px, left, top = 24, (SIZE - 16 * 24) // 2, (SIZE - 16 * 24) // 2
    for y, line in enumerate(lines):
        for x, char in enumerate(line):
            if char != ".":
                draw.rectangle([left + x * px, top + y * px, left + (x + 1) * px - 1, top + (y + 1) * px - 1],
                               fill=PALETTE[char])
    image.save(HERE / "avatars" / f"{name}.png", optimize=True)


if __name__ == "__main__":
    (HERE / "avatars").mkdir(exist_ok=True)
    for name, rows in ICONS.items():
        avatar(name, rows)
