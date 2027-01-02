"""Where each box of a vehicle model lies in its texture, as the game reads it."""
import math


def size_px(cube):
    # box UV uses the floored integer size, like the game
    return [int(math.floor(s)) for s in cube['size']]


def pack_uv(model, width=256):
    cubes = [c for b in model.bones for c in b['cubes']]
    x = y = row = 0
    for c in sorted(cubes, key=lambda c: -(size_px(c)[1] + size_px(c)[2])):
        dx, dy, dz = size_px(c)
        w, h = 2 * dz + 2 * dx + 1, dz + dy + 1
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
