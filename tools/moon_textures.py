"""The two moons of Arrakis: a large one bearing a fist, a small one bearing a kangaroo mouse.

Drawn here, pixel by pixel. The sky is additive: black is nothing, a darker mark shows as a dimmer patch.
Run from the repository root; an optional argument also writes an enlarged control sheet there.
"""
import os
import random
import sys

from PIL import Image, ImageDraw

SIZE = 64
OUT = 'server/kubejs/assets/dune/textures/environment'


def disc(base, seed):
    """A lit disc with a soft limb and a few craters."""
    rng = random.Random(seed)
    craters = [(rng.randint(8, 55), rng.randint(8, 55), rng.randint(2, 3)) for _ in range(10)]
    img = Image.new('RGBA', (SIZE, SIZE), (0, 0, 0, 0))
    px = img.load()
    c = (SIZE - 1) / 2
    for y in range(SIZE):
        for x in range(SIZE):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / 30
            if d > 1:
                continue
            shade = 1.0 - 0.28 * d ** 3 + rng.uniform(-0.04, 0.04)
            for cx, cy, r in craters:
                q = ((x - cx) ** 2 + (y - cy) ** 2) ** 0.5
                if q <= r:
                    shade *= 0.92 if q < r - 1 else 1.05
            px[x, y] = tuple(max(0, min(255, int(v * shade))) for v in base) + (255,)
    return img


def fist():
    """Knuckles up, thumb folded across, wrist below."""
    m = Image.new('L', (SIZE, SIZE), 0)
    d = ImageDraw.Draw(m)
    for i in range(4):
        d.rounded_rectangle([17 + i * 8, 14 + (2 if i in (0, 3) else 0), 23 + i * 8, 33], 3, fill=255)
    d.rounded_rectangle([17, 28, 47, 43], 4, fill=255)
    d.rounded_rectangle([24, 42, 42, 54], 2, fill=255)
    d.line([(18, 38), (36, 34)], fill=0, width=2)
    d.line([(19, 43), (34, 41)], fill=0, width=2)
    return m


def mouse():
    """A kangaroo mouse in profile: big ear, round body, long hind foot, long tail."""
    m = Image.new('L', (SIZE, SIZE), 0)
    d = ImageDraw.Draw(m)
    d.ellipse([22, 27, 43, 44], fill=255)
    d.ellipse([13, 19, 30, 33], fill=255)
    d.polygon([(8, 29), (16, 24), (17, 32)], fill=255)
    d.ellipse([23, 9, 31, 23], fill=255)
    d.line([(36, 40), (40, 48), (27, 49)], fill=255, width=4)
    d.line([(23, 39), (18, 45)], fill=255, width=2)
    d.line([(41, 36), (50, 38), (53, 31), (50, 22), (54, 17)], fill=255, width=3)
    d.point((15, 25), fill=0)
    d.point((16, 25), fill=0)
    return m


def marked(img, mask, keep):
    px, mk = img.load(), mask.load()
    for y in range(SIZE):
        for x in range(SIZE):
            r, g, b, a = px[x, y]
            if a and mk[x, y]:
                px[x, y] = (int(r * keep), int(g * keep), int(b * keep), a)
    return img


def moons():
    return {
        'moon_fist': marked(disc((226, 208, 174), 3), fist(), 0.55),
        'moon_mouse': marked(disc((196, 194, 190), 8), mouse(), 0.5),
    }


if __name__ == '__main__':
    made = moons()
    os.makedirs(OUT, exist_ok=True)
    for name, img in made.items():
        img.save(f'{OUT}/{name}.png')
    if len(sys.argv) > 1:
        sheet = Image.new('RGBA', (900, 400), (8, 10, 22, 255))
        for i, img in enumerate(made.values()):
            sheet.alpha_composite(img.resize((384, 384), Image.NEAREST), (8 + i * 400, 8))
            sheet.alpha_composite(img, (400 if i == 0 else 800, 330))
        sheet.save(sys.argv[1])
    print('moons:', ', '.join(made))
