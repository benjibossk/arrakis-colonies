"""Glass panes that do not join anything: found (loose_panes) and closed (tight_windows). Standard library only, for the CI."""
import re
OPEN = re.compile(r'(^|:)(air|cave_air|structure_void)$|_(slab|stairs?|wall|fence|fence_gate|door|trapdoor|grate|leaves|rod|bars)$')


def loose_panes(b):
    """Panes of {pos: state} that nothing holds on either axis: a pane does not join a slab, a stair or the air, and the sky
    shows beside it. A pane with a full block behind it is a blind window and hides nothing."""
    name = lambda q: b.get(q, 'minecraft:air').partition('[')[0]
    pane = lambda q: name(q).endswith('_pane')
    held = lambda q: pane(q) or not OPEN.search(name(q))
    out = []
    for x, y, z in sorted(b):
        if not pane((x, y, z)): continue
        e, w, s, n = (held(q) for q in ((x + 1, y, z), (x - 1, y, z), (x, y, z + 1), (x, y, z - 1)))
        blind = any(held(q) and not pane(q) for q in ((x + 1, y, z), (x - 1, y, z), (x, y, z + 1), (x, y, z - 1)))
        if not (e and w or s and n) and not (blind and (e or w) and (s or n)): out.append((x, y, z))
    return out


def tight_windows(b, full, whole=True):
    """The windows with a loose pane get full blocks of the same glass (full: pane -> block), which leave no gap.
    whole: the entire window changes, so that it stays even."""
    todo, seen = loose_panes(b), set()
    while todo:
        p = todo.pop()
        if p in seen: continue
        seen.add(p); nm = b[p].partition('[')[0]; b[p] = full[nm]
        if whole:
            for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)):
                q = tuple(p[i] + d[i] for i in range(3))
                if b.get(q, '').partition('[')[0] == nm: todo.append(q)
    return len(seen)
