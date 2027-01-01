"""Canvas of the lift balloons (one gore, from seam to seam): beige-brown cloth in sewn quilts, crossed ropes, dark seams.

    python -X utf8 tools/gen_rig_canvas.py          writes textures/rig/canvas.png of dune-ships"""
import os
import numpy as np
from PIL import Image
N = 128; rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'mods-src/dune-ships/src/main/resources/assets/dune_ships/textures/rig/canvas.png')


def noise(cell):
    """Smooth noise that repeats at the edges."""
    g = rng.random((N // cell, N // cell)); g = np.pad(g, ((0, 1), (0, 1)), mode='wrap'); t = np.arange(N) / cell; i = t.astype(int); f = t - i; f = f * f * (3 - 2 * f)
    r = g[i] * (1 - f)[:, None] + g[i + 1] * f[:, None]
    return r[:, i] * (1 - f) + r[:, i + 1] * f


def main():
    y, x = np.mgrid[0:N, 0:N]; base = np.array([158, 128, 92.]); q = N // 2
    light = .84 + .16 * noise(32) + .10 * noise(8) + .07 * rng.random((N, N)) + .02 * ((x + y) % 2)
    # two families of ropes sewn across the cloth: lozenges, each puffed in its middle
    a, b = (x + y) % q, (x - y) % q; near = np.minimum(np.minimum(a, q - a), np.minimum(b, q - b))
    light *= np.clip(.74 + near * .024, .74, 1.06)
    im = base * light[..., None]
    rope = near < 1.5; im[rope] = np.array([92, 72, 50]) * (.8 + .35 * ((x - y)[rope] % 4 < 2))[:, None]
    # some patches, a darker foot of dust in each strip
    patch = noise(64) > .72; im[patch & ~rope] *= [.90, .86, .82]
    edge = np.minimum(x, N - 1 - x); seam = np.clip(edge / 9, 0, 1) ** .6; im *= (.42 + .58 * seam)[..., None]
    stitch = (edge == 5) & (y % 6 < 3); im[stitch] = [196, 168, 126]
    band = (y % q) < 2; im[band] *= .72
    os.makedirs(os.path.dirname(OUT), exist_ok=True); Image.fromarray(np.clip(im, 0, 255).astype('uint8')).save(OUT); print(OUT)


if __name__ == '__main__': main()
