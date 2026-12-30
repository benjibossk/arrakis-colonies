"""Draws the CurseForge logo and banner: python docs/curseforge/make_art.py

Made from a real screenshot of the pack and our own lettering, no drawn scene.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance

HERE = Path(__file__).resolve().parent
SHOT = HERE.parent / "img/showcase/2026-12-24-shai-hulud-1.webp"

GLYPHS = {
    " ": "000 000 000 000 000 000 000",
    "A": "01110 10001 10001 11111 10001 10001 10001",
    "C": "01111 10000 10000 10000 10000 10000 01111",
    "E": "11111 10000 10000 11110 10000 10000 11111",
    "I": "111 010 010 010 010 010 111",
    "K": "10001 10010 10100 11000 10100 10010 10001",
    "L": "10000 10000 10000 10000 10000 10000 11111",
    "N": "10001 11001 11001 10101 10011 10011 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110",
    "R": "11110 10001 10001 11110 10100 10010 10001",
    "S": "01111 10000 10000 01110 00001 00001 11110",
}


def text_width(text, px):
    return sum(len(GLYPHS[c].split()[0]) + 1 for c in text) * px - px


def draw_text(draw, text, x, y, px, fill, shadow):
    for offset, colour in ((px * 0.55, shadow), (0, fill)):
        cx = x
        for char in text:
            rows = GLYPHS[char].split()
            for r, row in enumerate(rows):
                for c, bit in enumerate(row):
                    if bit == "1":
                        left, top = cx + c * px + offset, y + r * px + offset
                        draw.rectangle([left, top, left + px - 1, top + px - 1], fill=colour)
            cx += (len(rows[0]) + 1) * px


def gradient(width, height, stops):
    ys = np.linspace(0, 1, height)
    positions = [p for p, _ in stops]
    columns = [np.interp(ys, positions, [c[i] for _, c in stops]) for i in range(3)]
    rows = np.stack(columns, axis=1).astype(np.uint8)
    return Image.fromarray(np.repeat(rows[:, None, :], width, axis=1), "RGB").convert("RGBA")


def graded(box, width, height):
    """A cut of the real screenshot, warmer and with more contrast so that it reads as a small icon."""
    image = Image.open(SHOT).convert("RGB").crop(box).resize((width, height), Image.LANCZOS)
    image = ImageEnhance.Contrast(ImageEnhance.Color(image).enhance(1.5)).enhance(1.3)
    light = gradient(width, height, [(0, (150, 60, 50)), (0.6, (250, 170, 95)), (1, (230, 140, 70))]).convert("RGB")
    return Image.blend(image, ImageChops.multiply(image, light), 0.75)


def banner():
    image = graded((0, 135, 1600, 635), 1600, 500)
    title, px = "ARRAKIS COLONIES", 11
    draw_text(ImageDraw.Draw(image), title, 1540 - text_width(title, px), 44, px, (255, 235, 196), (58, 24, 40))
    image.save(HERE / "banner.png", optimize=True)


def logo():
    """The mouth of the worm and a man for scale: one shape, no text, still clear at 48 pixels."""
    graded((112, 172, 612, 672), 400, 400).save(HERE / "logo.png", optimize=True)


if __name__ == "__main__":
    banner()
    logo()
