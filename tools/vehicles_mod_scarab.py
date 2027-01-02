"""The closed suspensor car of the noble Houses ("scarab"): four seats under a smoked glass band.

Friendly pixels as in vehicles_mod_models (r = right, u = up, f = forward, 16 = 1 block).
Seats, hitbox and speed: VehicleKind.SUSPENSOR_SCARAB. Belly rings end at u 6, so the car floats 0.4 block.
"""

# the hollow part of the cabin, rear to front
CAB0, CAB1 = -18, 22
# The plan is an almond, pointed at both ends: (length from the end, pixels less on each side)
ROUND = ((2, 13), (3, 8.5), (4, 4.5), (4, 2), (3, 0.7))


# The lower shell, a lens in profile too: u from, u to, half width, rear, nose. The tips are at u 15 to 18.
HULL = ((9, 11, 17, -30, 28), (11, 13, 18.5, -34, 32), (13, 15, 19.5, -36.5, 35.5), (15, 18, 20, -38.5, 38.5),
        (18, 21, 20, -37, 36.5), (21, 23, 19, -35.5, 33))


def plan(half, f0, f1, steps=ROUND):
    """Stepped, rounded outline as non-overlapping (half width, f start, f end) slices."""
    cuts, done = [], 0
    for length, less in steps:
        cuts.append((done, done + length, less))
        done += length
    out = [(half - less, f0 + a, f0 + b) for a, b, less in cuts]
    out += [(half - less, f1 - b, f1 - a) for a, b, less in cuts]
    out.append((half, f0 + done, f1 - done))
    return out


# the same for the roof, which is shorter
DOME = ((2, 9), (3, 5.5), (4, 3), (5, 1.2))


def merge(cubes):
    """Joins the boxes of one material that make a single box together, to stay under 300."""
    again = True
    while again:
        again = False
        for i, a in enumerate(cubes):
            for b in cubes[i + 1:]:
                for axis in range(3):
                    rest = [k for k in range(3) if k != axis]
                    if a['mat'] != b['mat'] or any(abs(a['min'][k] - b['min'][k]) > 1e-6
                                                   or abs(a['size'][k] - b['size'][k]) > 1e-6 for k in rest):
                        continue
                    lo = min(a['min'][axis], b['min'][axis])
                    hi = max(a['min'][axis] + a['size'][axis], b['min'][axis] + b['size'][axis])
                    if hi - lo <= a['size'][axis] + b['size'][axis] + 1e-6:
                        a['min'][axis], a['size'][axis] = lo, hi - lo
                        cubes.remove(b)
                        again = True
                        break
                if again:
                    break
            if again:
                break


def build(m, cube):
    body = m.bone('body')

    def box(r0, r1, u0, u1, f0, f1, mat):
        cube(body, r0, r1, u0, u1, f0, f1, mat)

    def both(r0, r1, u0, u1, f0, f1, mat):
        box(r0, r1, u0, u1, f0, f1, mat)
        box(-r1, -r0, u0, u1, f0, f1, mat)

    # ---- lower shell: solid nose and tail, two walls along the hollow cabin
    for u0, u1, half, rear, front in HULL:
        for w, a, b in plan(half, rear, front):
            # under one pixel a box has no texture: the sliver grows towards the end of the car
            if min(b, CAB0) > a:
                box(-w, w, u0, u1, min(a, CAB0 - 1), min(b, CAB0), 'shell')
            if b > max(a, CAB1):
                box(-w, w, u0, u1, max(a, CAB1), max(b, CAB1 + 1), 'shell')
            lo, hi = max(a, CAB0), min(b, CAB1)
            if hi > lo:
                both(w - 2, w, u0, u1, lo, hi, 'shell')
    # belly, stepped in under the flanks, and the cabin floor
    for w, a, b in plan(15.5, -28, 26):
        box(-w, w, 7, 9, a, b, 'shell')
    box(-17, 17, 9, 10, CAB0, CAB1, 'wood')

    # ---- the only ornament: one fine bronze thread around the whole hull, from tip to tip
    for i, (w, a, b) in enumerate(sorted(plan(20, -38.5, 38.5))):
        top = 19.3 - 0.03 * i                                       # never level where two slices overlap
        for lo, hi in ((a - 0.4, min(b, CAB0)), (max(a, CAB1), b + 0.4)):
            if hi - lo >= 1:
                box(-w - 0.4, w + 0.4, 18, top, lo, hi, 'oiled')
        lo, hi = max(a, CAB0), min(b, CAB1)
        if hi - lo >= 1:
            both(w - 1, w + 0.4, 18, top, lo, hi, 'oiled')

    # ---- doors: a wooden panel in a dark joint, a bronze sill and handle
    both(18.2, 20.3, 11.5, 18, -5, 14, 'joint')
    both(18.2, 20.6, 12.5, 17.2, -4, 13, 'wood')
    both(18, 20.7, 10.8, 11.8, -4, 13, 'oiled')
    both(19.8, 21, 15.4, 16.4, -2, 2, 'oiled')

    # ---- smoked glass, front and sides, with a warm thread of light under it
    def band(u0, u1, mat, out):
        """The outline of the glass: side panes, stepped corners, windscreen."""
        prev = None
        for half, a, b in ((19, CAB0, 17), (17, 17, 22), (13.5, 22, 26), (9, 26, 29)):
            h = half + out
            both(h - 1, h, u0, u1, a if prev is None else prev[1], b, mat)
            if prev is not None:                       # short pane joining two steps
                both(h, prev[0] - 1, u0, u1, prev[1] - 1, prev[1], mat)
            prev = (h, b)
        box(-prev[0] + 1, prev[0] - 1, u0, u1, prev[1] - 1, prev[1], mat)

    band(23, 24, 'glow', 0.6)
    band(23, 34, 'smoke', 0)

    # ---- closed back: the shell climbs behind the rear seats
    for u0, u1, half, rear in ((23, 25, 19, -34.5), (25, 27, 18.9, -33.5), (27, 29, 18.7, -32.5),
                               (29, 31, 18.4, -31.5), (31, 34, 18, -30.5)):
        for w, a, b in plan(half, rear, -rear):
            if a < CAB0:
                box(-w, w, u0, u1, min(a, CAB0 - 1), min(b, CAB0), 'shell')

    # ---- roof: a smooth pointed shell, the last step overlaps
    for u, half, a, b in ((34, 19.6, -32.5, 31), (35, 18.8, -28.5, 29), (36, 17.5, -26, 26), (37, 15.5, -23, 22.5),
                          (38, 13, -19, 18), (38.7, 9.5, -14.5, 13)):
        for w, f0, f1 in plan(half, a, b, steps=DOME):
            if w > 0 and f1 > f0:
                box(-w, w, u, u + 1, f0, f1, 'shell')

    # ---- a low dark intake with thin blades (painted: no box is thinner than a pixel)
    box(-5, 5, 11, 13, 31.5, 32.5, 'vent')
    # slim headlights running back over the steps of the nose towards the flanks
    for r0, r1, f in ((2, 7, 38.5), (7, 11.5, 36.5), (11.5, 15.5, 33.5)):
        both(r0, r1, 16, 17, f - 0.6, f + 0.4, 'lamp')
    both(2, 7, 16, 17, -38.9, -37.9, 'glow')

    # ---- four suspensor rings sunk in the belly: two octagons with a line of light
    for c in (-13, 13):
        for r0, r1, f0, f1, mat, u in (
                (-6, 6, 11, 13, 'oiled', 6.5), (-6, 6, -13, -11, 'oiled', 6.5),
                (11, 13, -6, 6, 'oiled', 6.5), (-13, -11, -6, 6, 'oiled', 6.5),
                (6, 11, 6, 11, 'oiled', 6.5), (-11, -6, 6, 11, 'oiled', 6.5),
                (6, 11, -11, -6, 'oiled', 6.5), (-11, -6, -11, -6, 'oiled', 6.5),
                (-6, 6, 9, 11, 'glow', 6.2), (-6, 6, -11, -9, 'glow', 6.2),
                (9, 11, -6, 6, 'glow', 6.2), (-11, -9, -6, 6, 'glow', 6.2)):
            box(r0, r1, u, u + 1, c + f0, c + f1, mat)

    # ---- inside: two rows of two leather seats, all facing forward (cushion top u 12)
    for f in (6, -10):
        for r in (-8, 8):
            box(r - 5, r + 5, 9, 12, f - 4, f + 4, 'leather')
            box(r - 5, r + 5, 12, 22, f - 6, f - 4, 'leather')
            box(r - 3, r + 3, 22, 23, f - 6, f - 4, 'leather')
    box(-2, 2, 9, 14, -16, 12, 'wood')                 # armrest between the seats
    box(-2, 2, 14, 15, -16, 12, 'oiled')
    both(16.8, 17.8, 16, 17, CAB0, CAB1, 'oiled')      # rail along the lining
    # low desk under the windscreen and the driver's yoke
    box(-17, 17, 19, 22, 21, 23, 'wood')
    box(-12, -4, 22, 23, 21, 22, 'glow')
    box(-9, -7, 15, 18, 19, 21, 'oiled')
    box(-11, -5, 18, 19, 18, 19, 'oiled')

    merge(body['cubes'])
    # the box UV floors each size: a hair under one pixel would leave a face with no texture
    for c in body['cubes']:
        c['size'] = [round(s, 3) for s in c['size']]
