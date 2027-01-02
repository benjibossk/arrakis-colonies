"""Where each box of a vehicle model lies in its texture, as the game reads it."""
import math

import numpy as np


def size_px(cube):
    # the texels that are painted; the game itself lays the box UV out with the exact sizes (see bleed)
    return [int(math.floor(s)) for s in cube['size']]


def pack_uv(model, width=256):
    cubes = [c for b in model.bones for c in b['cubes']]
    x = y = row = 0
    for c in sorted(cubes, key=lambda c: -(size_px(c)[1] + size_px(c)[2])):
        dx, dy, dz = c['size']
        w, h = math.ceil(2 * dz + 2 * dx - 1e-6) + 1, math.ceil(dz + dy - 1e-6) + 1
        if x + w > width:
            x, y, row = 0, y + row, 0
        c['uv'] = [x, y]
        x, row = x + w, max(row, h)
    height = 64
    while height < y + row:
        height *= 2
    return width, height


def faces_uv(c):
    """Texture rectangles (u, v, w, h) of the six faces, named in friendly directions."""
    u, v = c['uv']
    dx, dy, dz = size_px(c)
    return {'top': (u + dz, v, dx, dz), 'bottom': (u + dz + dx, v, dx, dz),
            'right': (u, v + dz, dz, dy), 'front': (u + dz, v + dz, dx, dy),
            'left': (u + dz + dx, v + dz, dz, dy), 'back': (u + 2 * dz + dx, v + dz, dx, dy)}


def bleed(tex, c):
    """The game reads a box with its exact sizes, so a size with a fraction reaches past the painted texels and
    shows a see-through slit. Each of those texels takes the colour of the nearest painted one of the same box."""
    u, v = c['uv']
    dx, dy, dz = c['size']
    own = np.zeros(tex.shape[:2], bool)
    for fu, fv, w, h in faces_uv(c).values():
        own[fv:fv + h, fu:fu + w] = True
    painted = np.argwhere(own)
    if not len(painted):
        return
    for x0, x1, y0, y1 in ((dz, dz + 2 * dx, 0, dz), (0, 2 * dz + 2 * dx, dz, dz + dy)):
        for y in range(v + int(y0), v + math.ceil(y1 - 1e-6)):
            for x in range(u + int(x0), u + math.ceil(x1 - 1e-6)):
                if not own[y, x]:
                    near = painted[np.abs(painted - (y, x)).sum(axis=1).argmin()]
                    tex[y, x] = tex[near[0], near[1]]
