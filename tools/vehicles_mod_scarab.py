"""The closed suspensor car of the noble Houses ("scarab"): four seats under a smoked glass band.

Friendly pixels as in vehicles_mod_models (r = right, u = up, f = forward, 16 = 1 block).
Seats, hitbox and speed: VehicleKind.SUSPENSOR_SCARAB. Belly rings end at u 6, so the car floats 0.4 block.
"""

# the hollow part of the cabin, rear to front
CAB0, CAB1 = -18, 22
# how much narrower the plan gets near the two ends: (length from the end, pixels less on each side)
ROUND = ((2, 9), (3, 5), (4, 2), (5, 1))


# the lower shell: u from, u to, half width, rear, nose, extra pinch of the nose (it thins towards the belly)
HULL = ((9, 11, 19, -35, 33, 4), (11, 14, 20, -37, 35.5, 2), (14, 18, 20, -38, 38, 0),
        (18, 21, 20, -37, 37, 0), (21, 23, 19, -36, 34, 0))


def plan(half, f0, f1, nose=0, steps=ROUND):
    """Stepped, rounded outline as non-overlapping (half width, f start, f end) slices."""
    cuts, done = [], 0
    for length, less in steps:
        cuts.append((done, done + length, less))
        done += length
    out = [(half - less, f0 + a, f0 + b) for a, b, less in cuts]
    out += [(half - less - nose, f1 - b, f1 - a) for a, b, less in cuts]
    out.append((half, f0 + done, f1 - done))
    return out


# coarser corners for the roof, which is read from further away
DOME = ((3, 7), (5, 2))


def skin(u, f):
    """Half width of the lower shell at height u and position f."""
    for u0, u1, half, rear, front, nose in HULL:
        if u0 <= u < u1:
            return next((w for w, a, b in plan(half, rear, front, nose) if a <= f < b), 0)
    return 0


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
    for u0, u1, half, rear, front, nose in HULL:
        for w, a, b in plan(half, rear, front, nose):
            for lo, hi in ((a, min(b, CAB0)), (max(a, CAB1), b)):
                if hi > lo:
                    box(-w, w, u0, u1, lo, hi, 'shell')
        both(half - 2, half, u0, u1, CAB0, CAB1, 'shell')
    # belly, stepped in under the flanks, and the cabin floor
    for w, a, b in plan(17, -32, 32):
        box(-w, w, 7, 9, a, b, 'shell')
    box(-17, 17, 9, 10, CAB0, CAB1, 'wood')

    # ---- sandstone thread along the flanks, never a band
    for w, a, b in plan(20, -37, 37):
        if w >= 19:                                # flanks only: no dashes round the ends
            both(w - 0.6, w + 0.4, 20, 21, a, b, 'sandstone')

    # ---- door: a fine dark joint and a small bronze handle on each side
    for f in (-4, 13):
        both(19.2, 20.2, 11, 20, f, f + 1, 'joint')
    both(19.2, 20.2, 11, 12, -3, 13, 'joint')
    both(19.6, 20.6, 17, 18, -2, 1, 'oiled')

    # ---- smoked glass, front and sides, with a warm thread of light under it
    def band(u0, u1, mat, out):
        """The outline of the glass: side panes, stepped corners, windscreen."""
        prev = None
        for half, a, b in ((19, CAB0, 19), (17, 19, 25), (14, 25, 29)):
            h = half + out
            both(h - 1, h, u0, u1, a if prev is None else prev[1], b, mat)
            if prev is not None:                       # short pane joining two steps
                both(h, prev[0] - 1, u0, u1, prev[1] - 1, prev[1], mat)
            prev = (h, b)
        box(-prev[0] + 1, prev[0] - 1, u0, u1, prev[1] - 1, prev[1], mat)

    band(23, 24, 'glow', 0.6)
    band(23, 34, 'smoke', 0)

    # ---- closed back: the shell climbs behind the rear seats
    for u0, u1, half, rear in ((23, 25, 19, -35), (25, 27, 19, -34), (27, 29, 19, -33),
                               (29, 31, 18, -32), (31, 34, 18, -30)):
        for w, a, b in plan(half, rear, -rear):
            if a < CAB0:
                box(-w, w, u0, u1, a, min(b, CAB0), 'shell')

    # ---- roof: a rounded shell; the upper steps overlap, so they rise by half a pixel (u, half width, rear, front)
    roof = ((34, 20, -30, 30), (35, 19, -28, 28), (36, 18, -26, 26), (37, 16, -23, 23),
            (38, 14, -20, 20), (38.5, 11, -16, 16), (39, 8, -11, 11))
    for u, half, a, b in roof:
        for w, f0, f1 in plan(half, a, b, steps=DOME):
            if w > 0 and f1 > f0:
                box(-w, w, u, u + 1, f0, f1, 'shell')
    # oiled bronze: a dorsal ridge and two ribs that follow the steps of the roof
    for i, (u, half, a, b) in enumerate(roof):
        inner = roof[i + 1][1] if i + 1 < len(roof) else 0
        top = u + 1.4
        box(-1, 1, top - 1, top, a, b, 'oiled')
        for f in (-13, 5) if half > 10 else ():       # the ribs fade out near the crown
            both(inner, half + 0.4, top - 1, top, f, f + 2, 'oiled')
    # the ridge runs on down the tail and the nose
    for u0, f0, f1 in ((33, -31, -30), (30, -33, -31), (26, -35, -33), (23, -36, -34)):
        box(-1, 1, u0, u0 + 1, f0, f1, 'oiled')
    box(-1, 1, 22.4, 23.4, 29, 34, 'oiled')
    box(-1, 1, 20.4, 21.4, 34, 37, 'oiled')
    # the same two ribs on the flanks, below the glass
    for f in (-13, 17):
        both(19.4, 20.4, 15, 20, f, f + 2, 'oiled')

    # ---- the nose: the bronze rib runs down to the belly, a low dark intake with thin blades
    for u0, u1, front in ((7, 9, 32),) + tuple((h[0], h[1], h[4]) for h in HULL):
        box(-1, 1, u0, u1, front - 0.5, front + 0.5, 'oiled')
    box(-8, -1, 11, 14, 34.7, 35.7, 'vent')            # the blades are painted: no box is thinner than a pixel
    box(1, 8, 11, 14, 34.7, 35.7, 'vent')
    # slim headlights set wide, running back over the rounded corners towards the flanks
    for r0, r1, f in ((5, 11, 38), (11, 15, 36), (15, 18, 33)):
        both(r0, r1, 16, 17, f - 0.6, f + 0.4, 'lamp')
    both(5, 8, 16, 17, -38.4, -37.4, 'glow')

    # ---- the suspensors read from the side: a bronze arch and its light flush in the hull, at the four corners
    for c in (-22, 22):
        for u0, u1, f0, f1, mat in ((13, 14, -5, 5, 'oiled'), (9, 13, -7, -5, 'oiled'), (9, 13, 5, 7, 'oiled'),
                                    (12, 13, -5, 5, 'glow')):
            # cut wherever the shell steps, so that nothing floats off it or sinks in
            us = sorted({u0, u1, *(h[0] for h in HULL if u0 < h[0] < u1)})
            for lo, hi in zip(us, us[1:]):
                run = []
                for i in range(c + f0, c + f1):
                    w = skin(lo, i + 0.5)
                    if run and run[-1][0] == w:
                        run[-1][2] = i + 1
                    else:
                        run.append([w, i, i + 1])
                for w, a, b in run:
                    out = 0.5 if mat == 'oiled' else 0.3
                    both(w + out - 1, w + out, lo, hi, a, b, mat)

    # ---- four suspensor rings sunk in the belly: two octagons with a line of light
    for c in (-18, 18):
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
