"""Server and bot logo: a pixel-art eclipse over dunes. Usage: python logo.py <out_dir>"""
import math, random, sys
from PIL import Image

N = 64
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]
FIRE = [(10, 6, 8), (34, 15, 8), (74, 30, 8), (128, 54, 8), (190, 92, 12), (236, 142, 24), (255, 196, 60), (255, 240, 170)]
SAND = [(58, 28, 12), (104, 54, 20), (158, 90, 34), (214, 138, 58), (250, 190, 96)]


def pick(ramp, v, x, y):
    """Ordered dithering between two neighbouring colours of the ramp."""
    v = max(0.0, min(0.999, v)) * (len(ramp) - 1)
    i = int(v)
    return ramp[i + (1 if v - i > (BAYER[y % 4][x % 4] + .5) / 16 else 0)]


def draw():
    rnd = random.Random(7)
    im = Image.new('RGB', (N, N))
    cx, cy, r = 31.5, 27.5, 17
    for y in range(N):
        for x in range(N):
            dx, dy = x - cx, y - cy
            d, a = math.hypot(dx, dy), math.atan2(dy, dx)
            if d < r:
                c = (6, 4, 6)
            elif d < r + 1.6:
                c = FIRE[7]
            elif d < r + 2.8:
                c = FIRE[6]
            else:
                flare = 1 + .28 * math.sin(a * 3 + .6) + .16 * math.sin(a * 7 + 2)
                c = pick(FIRE, .80 * math.exp(-(d - r - 2.8) / (7.5 * flare)), x, y)
                if d > r + 9 and rnd.random() < .035:
                    c = rnd.choice(FIRE[3:6])
            im.putpixel((x, y), c)
    for base, amp, freq, ph, lo in ((49, 2.5, .10, .5, .0), (55, 3, .075, 2.6, .25)):
        for x in range(N):
            top = round(base + amp * math.sin(x * freq + ph))
            slope = math.cos(x * freq + ph)
            for y in range(top, N):
                light = lo + .38 + .22 * slope - (y - top) * .045
                im.putpixel((x, y), SAND[4] if y == top and slope > -.3 else pick(SAND, light, x, y))
    return im


if __name__ == '__main__':
    out = sys.argv[1]
    im = draw()
    im.resize((1024, 1024), Image.NEAREST).save(f'{out}/logo.png')
    # Check sheet: full size, round crop as Discord shows it, and small sizes.
    from PIL import ImageDraw
    big = im.resize((512, 512), Image.NEAREST)
    m = Image.new('L', (512, 512)); ImageDraw.Draw(m).ellipse((0, 0, 511, 511), fill=255)
    s = Image.new('RGB', (1240, 532), (49, 51, 56))
    s.paste(big, (10, 10)); s.paste(big, (532, 10), m)
    y = 20
    for k in (128, 80, 48, 32):
        s.paste(big.resize((k, k), Image.LANCZOS), (1080, y), m.resize((k, k))); y += k + 20
    s.save(f'{out}/logo_check.png')
