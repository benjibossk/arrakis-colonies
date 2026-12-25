# -*- coding: utf-8 -*-
"""Shared layout of the README text panels: large pixel text, box heights follow the text."""
from lib import *

W = 1600
LH = 38  # line height of body text

def body(img, xy, text, width, fill=WHITE):
    return para(img, xy, text, width, 15, 2, fill, lh=LH)

def lines(text, width):
    return len(wrap(text, width, 15, 2))

def title(img, text, sub):
    h = 140 + lines(sub, W - 140) * LH + 10
    panel(img, (30, 30, W - 30, 30 + h), seed=4)
    ptext(img, (70, 48), text, 21, 3, GOLD, shadow=(60, 30, 10))
    body(img, (70, 134), sub, W - 140)
    return 30 + h + 30

def cards(img, y, items, cols, seed=10):
    """items: (heading, text, colour). Returns the y below the last row."""
    gap = 28
    cw = (W - 60 - (cols - 1) * gap) // cols
    for r in range(0, len(items), cols):
        row = items[r:r + cols]
        h = 92 + max(lines(t, cw - 48) for _, t, _ in row) * LH + 14
        x = (W - len(row) * cw - (len(row) - 1) * gap) // 2
        for i, (head, text, col) in enumerate(row):
            panel(img, (x, y, x + cw, y + h), seed=seed + r + i, accent=col)
            if ptext_width(head) > cw - 48:
                raise SystemExit('heading too long: ' + head)
            ptext(img, (x + 24, y + 26), head, 17, 2, col)
            body(img, (x + 24, y + 86), text, cw - 48)
            x += cw + gap
        y += h + gap
    return y

def ptext_width(s):
    return measure(s, 17, 2)[0]

def render(name, seed, draw):
    """Draws on a tall canvas, then cuts it under the last box."""
    img = sandbg(W, 1800, seed=seed)
    y = draw(img)
    img = sandbg(W, y, seed=seed)
    draw(img)
    img.quantize(256, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE).save(IMG + name, optimize=True)
    print(name, img.size, os.path.getsize(IMG + name) // 1024, 'KB')

BLUE_T, RED_T, VIOLET_T = (110, 175, 245), (240, 90, 90), (190, 135, 235)
