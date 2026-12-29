"""Ground, biome map and scenery of the seven planets. Patches the worldgen files in place, everything not named here is kept.
Palettes: docs/PLANET_BIOMES.md. Scenery templates: tools/gen_scenery.py (run it first).
Afterwards run tools/build_ambience.py --bind, which puts the ambience back on the biomes.
Usage: python tools/gen_planets.py [server/kubejs]"""
import glob, json, os, sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else 'server/kubejs'
D = f'{ROOT}/data/dune'
MC = 'minecraft:'

def load(p): return json.load(open(f'{D}/{p}.json', encoding='utf8'))
def save(p, o):
    os.makedirs(os.path.dirname(f'{D}/{p}'), exist_ok=True)
    with open(f'{D}/{p}.json', 'w', encoding='utf8', newline='\n') as f: json.dump(o, f, indent=1)

# ---------- surface rules ----------
def block(n):
    n, _, pr = n.partition('[')
    s = {'Name': n if ':' in n else MC + n}
    if pr: s['Properties'] = dict(kv.split('=') for kv in pr[:-1].split(','))
    return {'type': MC + 'block', 'result_state': s}
def seq(*r): return {'type': MC + 'sequence', 'sequence': [block(x) if isinstance(x, str) else x for x in r]}
def when(c, *r): return {'type': MC + 'condition', 'if_true': c, 'then_run': (block(r[0]) if isinstance(r[0], str) else r[0]) if len(r) == 1 else seq(*r)}
def biome(*b): return {'type': MC + 'biome', 'biome_is': [f'dune:{x}' for x in b]}
def no(c): return {'type': MC + 'not', 'invert': c}
def noise(lo, hi=9, n='surface'): return {'type': MC + 'noise_threshold', 'noise': MC + n, 'min_threshold': lo, 'max_threshold': hi}
def above(y, depth=0): return {'type': MC + 'y_above', 'anchor': {'absolute': y}, 'surface_depth_multiplier': depth, 'add_stone_depth': False}
def deep(offset=0, spread=0, thick=True): return {'type': MC + 'stone_depth', 'offset': offset, 'surface_type': 'floor', 'add_surface_depth': thick, 'secondary_depth_range': spread}
def grad(name, lo, hi, key): return {'type': MC + 'vertical_gradient', 'random_name': name, 'true_at_and_below': {key: lo}, 'false_at_and_above': {key: hi}}
STEEP = {'type': 'dune_creatures:slope', 'rise': 5}  # our own (mods-src/dune-creatures): the vanilla one sees two sides out of four
TOP = deep(thick=False)  # the very first block
DRY = {'type': MC + 'water', 'offset': -1, 'surface_depth_multiplier': 0, 'add_stone_depth': False}
FLOOR = when(grad('bedrock_floor', 0, 5, 'above_bottom'), 'bedrock')
DEEPSLATE = when(grad('deepslate', 0, 8, 'absolute'), 'deepslate')

def strata(bands, bottom, turns):
    """Rock in level layers: [(block, thickness)], repeated upwards from the height `bottom`, wavy by the surface noise."""
    out, y = [], bottom
    for _ in range(turns):
        for b, h in bands: out.append((y, b)); y += h
    return seq(*[when(above(y, 2), b) for y, b in reversed(out)], bands[-1][0])
def turf(top='grass_block', under='dirt'):  # earth never sees the sky under water
    return seq(when(TOP, seq(when(DRY, top), under)), when(deep(2), under))

# Arrakis: tan sand, brown rock in layers, never grey stone in the open
ROCK = [('dripstone_block', 7), ('packed_mud', 3), ('light_gray_terracotta', 5), ('dripstone_block', 4), ('brown_terracotta', 2), ('packed_mud', 6), ('dripstone_block', 5), ('terracotta', 2)]
rock = strata(ROCK, 60, 4)
sand = seq(when(deep(4, 4), 'sand'), when(deep(10, 6), 'sandstone'))
crust = when(deep(5, 4), rock)
arrakis = seq(FLOOR,
    when(biome('polar_cap'), when(deep(3), seq(when(STEEP, 'packed_ice'), when(noise(.45), 'packed_ice'), when(noise(-.12, .02), 'blue_ice'), 'snow_block'))),
    when(biome('salt_flats'), when(above(101, 1), crust)),  # the rock islands stand out of the salt, which lies at 95
    when(biome('salt_flats'), when(deep(1), seq(when(noise(.6), 'sand'), when(noise(-.1, .06, 'gravel'), 'smooth_quartz'), when(noise(-9, -.75), 'white_concrete_powder'), 'calcite'))),
    when(STEEP, crust),
    when(biome('shield_wall'), seq(when(noise(-9, -.25), sand), crust)),
    when(above(120, 2), crust),  # no dune reaches this height: only the rock islands do
    when(noise(.62), when(noise(-.1, n='gravel'), crust)),  # the rock pierces the sand
    sand, DEEPSLATE)

# Caladan: wet grass down to dark shingle, grey rock on every slope
cliff = seq(when(noise(.35), 'andesite'), when(noise(-.1, .1, 'gravel'), 'tuff'), when(noise(-9, -.5), 'andesite'), 'stone')
caladan = seq(FLOOR,
    when(biome('caladan_ocean', 'caladan_deep_ocean'), when(deep(1), seq(when(noise(.3), 'stone'), when(noise(-9, -.4), 'sand'), 'gravel'))),
    when(STEEP, when(deep(4), cliff)),
    when(biome('caladan_coast'), seq(when(no(above(65, 1)), when(deep(2), seq(when(noise(.35), 'stone'), when(noise(-.15, .05), 'andesite'), 'gravel'))),
                                     when(noise(.7), when(deep(2), cliff)))),
    when(biome('caladan_highlands'), seq(when(noise(.75), when(deep(2), cliff)), when(noise(-.9, -.72), turf('moss_block')), when(above(135, 2), when(deep(2), cliff)))),
    when(biome('caladan_forest'), seq(when(noise(.35), turf('podzol')), when(noise(-9, -.55), turf('moss_block')), when(noise(-.05, .03), turf('coarse_dirt')))),
    turf(), DEEPSLATE)

# Giedi Prime: black rock and ash, no colour at all
basalt = strata([('smooth_basalt', 5), ('blackstone', 4), ('deepslate', 3), ('smooth_basalt', 3), ('tuff', 1), ('blackstone', 6)], 40, 6)
giedi = seq(FLOOR,
    when(STEEP, when(deep(4, 4), basalt)),
    when(biome('giedi_crags'), when(deep(3), seq(when(noise(.4), 'gravel'), basalt))),
    when(biome('giedi_industrial'), when(deep(1), seq(when(noise(-.08, .05), 'gravel'), when(noise(.5), 'basalt'), when(noise(-9, -.55), 'gray_concrete_powder'), 'blackstone'))),
    when(biome('giedi_wastes'), when(deep(1), seq(when(noise(.45), 'smooth_basalt'), when(noise(-.1, .02), 'gravel'), when(noise(-9, -.4), 'black_concrete_powder'), 'gray_concrete_powder'))),
    when(deep(4, 4), 'blackstone'), DEEPSLATE)

# Kaitain: lawns above cliffs of white stone
marble = strata([('calcite', 6), ('diorite', 2), ('calcite', 4), ('white_terracotta', 1), ('calcite', 5), ('diorite', 3)], 20, 9)
kaitain = seq(FLOOR,
    when(STEEP, when(deep(5, 4), marble)),
    when(biome('kaitain_waters'), when(no(above(34, 1)), when(deep(3), seq(when(noise(.2), 'calcite'), 'sand')))),
    turf(), when(deep(6, 4), marble), DEEPSLATE)

# Salusa Secundus: mud and wet dark stone, a prison world under the rain
slate = strata([('deepslate', 5), ('tuff', 2), ('cobbled_deepslate', 3), ('deepslate', 4), ('smooth_basalt', 2), ('tuff', 3)], 30, 11)
mire = seq(when(noise(.55), 'gravel'), when(noise(-.09, .05), 'packed_mud'), when(noise(-9, -.6), 'coarse_dirt'), when(noise(.1, .3, 'gravel'), 'tuff'), 'mud')
salusa = seq(FLOOR,
    when(STEEP, when(deep(5, 4), slate)),
    when(biome('salusa_ridges'), when(deep(3), seq(when(noise(.4), 'gravel'), when(noise(-9, -.65), 'packed_mud'), slate))),
    when(biome('salusa_scars'), when(no(above(62, 1)), when(deep(2), seq(when(noise(.1), 'gravel'), 'mud')))),
    when(deep(2), mire), when(deep(5, 4), 'packed_mud'), DEEPSLATE)

# Wallach IX: brown mud plains full of pale pools, dark cliffs, thin cold grass
crag = strata([('stone', 4), ('deepslate', 3), ('tuff', 3), ('andesite', 2), ('deepslate', 4), ('stone', 2)], 40, 9)
wallach = seq(FLOOR,
    when(STEEP, when(deep(5, 4), crag)),
    when(no(DRY), when(deep(2), seq(when(noise(.3), 'gravel'), 'clay'))),
    when(biome('wallach_flats'), seq(when(noise(.5), turf('moss_block', 'mud')), when(noise(-.12, .1), turf('coarse_dirt', 'mud')), when(deep(2), seq(when(noise(-9, -.5), 'packed_mud'), 'mud')))),
    when(biome('wallach_cliffs'), seq(when(noise(.35), when(deep(2), crag)), when(noise(-9, -.6), turf('moss_block')))),
    when(noise(-.08, .03), turf('coarse_dirt')), when(noise(.75), when(deep(2), crag)),
    turf(), DEEPSLATE)

# Enfeil: black sand without end, sheets of rain water, one cape of basalt under thin grass (docs/ENFEIL.md, section 7)
column = seq(when(noise(.3), 'smooth_basalt'), when(noise(-9, -.45), 'blackstone'), 'basalt')
black_sand = seq(when(deep(1), seq(when(noise(.12), when(noise(-.03, .02, 'gravel'), 'gray_concrete_powder')), when(noise(.95), 'smooth_basalt'), 'black_concrete_powder')), 'black_concrete_powder')
enfeil = seq(FLOOR,
    when(STEEP, when(deep(6, 4), column)),
    # never powder under water: it hardens at the first change next to it
    when(no(DRY), when(deep(2), seq(when(biome('enfeil_sea'), seq(when(noise(.35), 'gravel'), 'smooth_basalt')), when(noise(.6), 'smooth_basalt'), 'black_concrete'))),
    when(biome('enfeil_cape'), when(above(72, 1), seq(when(noise(.55), when(deep(2), column)), when(noise(-9, -.65), turf('moss_block', 'coarse_dirt')), when(noise(-.04, .04), turf('smooth_basalt', 'coarse_dirt')), turf(under='coarse_dirt')))),
    when(biome('enfeil_flats'), when(deep(1), seq(when(noise(.35), 'mud'), when(noise(-9, -.7), 'gravel')))),
    when(biome('enfeil_shore'), when(deep(1), when(noise(-.03, .03, 'patch'), 'smooth_basalt'))),
    when(deep(2), black_sand), when(deep(6, 4), 'smooth_basalt'), DEEPSLATE)

# ---------- shape of the ground ----------
def dens(t, **k): return {'type': MC + t, **k}
def add(a, b): return dens('add', argument1=a, argument2=b)
def mul(a, b): return dens('mul', argument1=a, argument2=b)
def clamp(x, lo, hi): return dens('clamp', input=x, min=lo, max=hi)
def flat(x): return dens('flat_cache', argument=x)
EROSION, CONT, RIDGES = MC + 'overworld/erosion', MC + 'overworld/continents', MC + 'overworld/ridges'
def noise2(n, scale): return dens('noise', noise=MC + n, xz_scale=scale, y_scale=0.0)

def gate(x, at, k): return clamp(mul(k, add(-at, x)), 0, 1)  # 0 below `at`, 1 above, k = how abrupt
def arrakis_density():
    """Level sand, seas of dunes and rock islands. 1 = 42 blocks."""
    rocky = clamp(mul(add(.56, mul(-1, EROSION)), 5), .1, 1)
    massif = flat(mul(rocky, dens('max', argument1=0, argument2=add(-.42, noise2('ridge', .7)))))
    wall = flat(mul(1.25, mul(clamp(mul(add(-.42, mul(-1, EROSION)), 14), 0, 1), clamp(mul(add(-.42, CONT), 14), 0, 1))))
    where = add(noise2('continentalness', .9), mul(.25, CONT))
    sea = flat(gate(where, .1, 3))           # the great dunes, few and far apart
    field = flat(gate(where, -.12, 4))       # the low dunes, all around them; elsewhere the plain
    # long crests, the wind blowing to the east (+x): a gentle face towards it, a steep one behind (4 to 1)
    def crest(scale):
        at = lambda dx: flat(dens('shifted_noise', noise=MC + 'clay_bands_offset', xz_scale=scale, y_scale=0.0, shift_x=dx, shift_y=0, shift_z=0))
        n = at(0)   # one smooth octave: its zero lines are long and far apart
        downwind = clamp(mul(50, add(at(8), mul(-1, n))), -1, 1)    # does n grow to the east?
        return clamp(add(1, add(mul(-3.75, dens('abs', argument=n)), mul(-2.25, mul(n, downwind)))), 0, 1)
    great = flat(mul(mul(.46, sea), crest(1.0)))
    low = flat(mul(mul(.13, field), crest(2.0)))
    swell = mul(.1, RIDGES)
    rough = flat(clamp(add(mul(3, massif), mul(.5, wall)), 0, 1))  # overhangs only in the rock: the sand is a height map
    # the salt flats are an old sea bed, no dune on it. The game gives a place to the nearest biome, so this measures the same distances (ranges: dimension/arrakis.json)
    past = lambda x, lo, hi: dens('square', argument=dens('max', argument1=0, argument2=dens('max', argument1=add(lo, mul(-1, x)), argument2=add(-hi, x))))
    far = lambda c, e: add(past(CONT, *c), past(EROSION, *e))
    others = dens('min', argument1=far((-.15, .35), (-.15, .55)), argument2=far((.35, 1.25), (0, 1.15)))  # erg, deep desert
    salt = flat(gate(add(others, mul(-1, far((-.65, .05), (.45, 1.15)))), -.04, 25))
    dunes = mul(add(1, mul(-1, salt)), add(add(great, low), swell))
    # a few lone pitons out of the plain: the top of a small noise, away from the salt, the rock and the great dunes
    apart = add(far((-.65, .05), (.45, 1.15)), mul(-1, others))    # how much farther the salt flats are than the sand
    bare = mul(mul(gate(apart, .06, 25), add(1, mul(-1, sea))), add(1, mul(-1, rough)))
    spike = dens('shifted_noise', noise=MC + 'clay_bands_offset', xz_scale=3.5, y_scale=0.0, shift_x=4096, shift_y=0, shift_z=0)
    piton = flat(mul(bare, clamp(mul(7, add(spike, -.79)), 0, 1)))
    height = add(add(mul(3, massif), dunes), add(wall, mul(.9, piton)))
    ramp = dens('y_clamped_gradient', from_y=40, to_y=240, from_value=1.32, to_value=-3.48)
    return dens('interpolated', argument=add(ramp, add(height, mul(add(rough, mul(.25, piton)), MC + 'overworld/base_3d_noise'))))

def under(x, at, k): return gate(mul(-1, x), -at, k)
def ground(level, height, rough):
    """Solid up to `level`, `height` 1 = 40 blocks more; rough = overhangs."""
    ramp = dens('y_clamped_gradient', from_y=level - 80, to_y=level + 200, from_value=2.0, to_value=-5.0)
    return dens('interpolated', argument=add(ramp, add(flat(height), mul(flat(rough), MC + 'overworld/base_3d_noise')) if rough else flat(height)))
# the two planets have their own erosion and continents, smaller than the vanilla ones: a biome is about 400 blocks wide
SMALL = {'erosion': flat(noise2('erosion', .8)), 'continents': flat(noise2('continentalness', .9))}

def salusa_density():
    high = under(SMALL['erosion'], -.28, 9)
    peaks = mul(high, add(.45, mul(2.6, clamp(add(.05, noise2('ridge', .9)), 0, 1))))
    scar = mul(mul(add(1, mul(-1, high)), under(SMALL['continents'], -.08, 8)), clamp(add(1.25, mul(-9, dens('abs', argument=noise2('ridge', .55)))), 0, 1))
    return ground(82, add(add(peaks, mul(-.72, scar)), mul(.012, noise2('gravel', 3))), add(mul(.3, high), mul(.12, scar)))

def wallach_density():
    high = under(SMALL['erosion'], -.25, 11)
    peaks = mul(under(SMALL['erosion'], -.5, 3), add(.4, mul(2.2, clamp(add(.1, noise2('ridge', .8)), 0, 1))))
    pools = mul(-.16, mul(add(1, mul(-1, high)), gate(noise2('patch', .7), .28, 7)))
    return ground(66, add(add(mul(1.05, high), peaks), add(pools, mul(.05, noise2('gravel', 2)))), add(.02, mul(.22, high)))

# Enfeil has no overhang and no three-dimensional noise: the ground is a height map, very flat, and tools/preview_planet.py shows it exactly
ENFEIL = {'erosion': flat(add(noise2('erosion', .7), mul(.035, noise2('gravel', 2.5)))), 'continents': flat(add(noise2('continentalness', .5), mul(.02, noise2('gravel', 1))))}
def enfeil_density():
    cape = under(ENFEIL['erosion'], CAPE, 9)                                            # steep sides, flat top 26 to 36 blocks up
    top = mul(cape, add(.72, mul(.18, noise2('ridge', 1.2))))
    sea = mul(-.42, mul(add(1, mul(-1, cape)), under(ENFEIL['continents'], SEA, 3)))    # a long shallow beach first
    inland = mul(-.05, gate(ENFEIL['continents'], FLATS - .03, 12))                     # the flats lie two blocks lower: half water
    pools = mul(-.06, gate(noise2('patch', .6), .4, 7))                                 # sheets of rain water, one or two blocks deep
    return ground(64.35, add(add(top, sea), add(add(inland, pools), add(mul(.021, noise2('ridge', 1.6)), mul(.012, noise2('gravel', 2))))), 0)

def giedi_density():
    """The industrial plain at 66, a level black floor; only the crags (vanilla erosion < -.38, as in the biome map) rise,
    with steep sides. No sea: the dimension has no fluid, so a basin would only be a dry pit. Takes the place of the vanilla ground inside
    the vanilla cave switch, so the caves stay: hence the factor 6, about the slope of the vanilla density."""
    crag = flat(under(EROSION, -.38, 24))
    peaks = mul(crag, add(.5, mul(1.4, clamp(add(.1, noise2('ridge', 1.3)), 0, 1))))
    ripple = mul(.03, noise2('gravel', 1.5))
    ramp = dens('y_clamped_gradient', from_y=66 - 80, to_y=66 + 200, from_value=2.0, to_value=-5.0)
    return mul(6, add(ramp, add(flat(add(peaks, ripple)), mul(flat(mul(.3, crag)), MC + 'overworld/base_3d_noise'))))

def cave_switch(o, ground_density):
    """The vanilla final density chooses caves or ground on the value of the ground: give it ours."""
    if isinstance(o, dict):
        if o.get('type') == MC + 'range_choice' and o.get('max_exclusive') == 1.5625: o['input'] = o['when_in_range'] = ground_density
        else:
            for v in o.values(): cave_switch(v, ground_density)
    return o

def close_caves(o):
    """Kaitain and Giedi: no cave mouth in the open. The part of the density near the surface forgets the cave entrances."""
    if isinstance(o, dict):
        if o.get('type') == MC + 'range_choice' and o.get('input') == MC + 'overworld/sloped_cheese': o['when_in_range'] = MC + 'overworld/sloped_cheese'
        for v in o.values(): close_caves(v)
    return o

# ---------- biome map ----------
ANY = [-1.2, 1.2]
def area(b, temperature=ANY, humidity=ANY, continentalness=ANY, erosion=ANY):
    return {'biome': f'dune:{b}', 'parameters': {'temperature': temperature, 'humidity': humidity, 'continentalness': continentalness, 'erosion': erosion, 'weirdness': [-1.2, 1.2], 'depth': 0, 'offset': 0}}
CAPE, SEA, FLATS = -.54, -.42, .36
LAND = [-.06, 1.2]; HILLS = [-1.2, -.375]; PLAIN = [-.375, 1.2]
MAPS = {
    'caladan': [area('caladan_deep_ocean', continentalness=[-1.2, -.455]), area('caladan_ocean', continentalness=[-.455, -.19]),
                area('caladan_coast', continentalness=[-.19, -.06]), area('caladan_highlands', continentalness=LAND, erosion=HILLS),
                area('caladan_highlands', continentalness=LAND, erosion=PLAIN, humidity=[-1.2, -.12]),
                area('caladan_forest', continentalness=LAND, erosion=PLAIN, humidity=[-.12, 1.2])],
    'giedi_prime': [area('giedi_crags', erosion=HILLS), area('giedi_industrial', erosion=PLAIN, humidity=[-1.2, .02]),
                    area('giedi_wastes', erosion=PLAIN, humidity=[.02, 1.2])],
    'kaitain': [area('kaitain_waters', continentalness=[-1.2, -.19]), area('kaitain_meadows', continentalness=[-.19, 1.2], humidity=[-1.2, -.1]),
                area('kaitain_parks', continentalness=[-.19, 1.2], humidity=[-.1, 1.2], temperature=[-1.2, .02]),
                area('kaitain_gardens', continentalness=[-.19, 1.2], humidity=[-.1, 1.2], temperature=[.02, 1.2])],
    'salusa_secundus': [area('salusa_ridges', erosion=[-2, -.26]), area('salusa_scars', erosion=[-.26, 2], continentalness=[-2, -.02]),
                        area('salusa_barrens', erosion=[-.26, 2], continentalness=[-.02, 2])],
    'wallach_ix': [area('wallach_cliffs', erosion=[-2, -.24]), area('wallach_moors', erosion=[-.24, 2], continentalness=[-2, -.15]),
                   area('wallach_flats', erosion=[-.24, 2], continentalness=[-.15, 2])],
    'enfeil': [area('enfeil_cape', erosion=[-2, CAPE]), area('enfeil_sea', erosion=[CAPE, 2], continentalness=[-2, SEA - .06]),
               # the plain keeps away from the sea and the cape: the battlefield is 176 blocks long and wants level ground
               area('enfeil_shore', erosion=[CAPE, 2], continentalness=[SEA - .06, -.28]), area('enfeil_shore', erosion=[CAPE, -.38], continentalness=[-.28, 2]),
               area('enfeil_plain', erosion=[-.38, 2], continentalness=[-.28, FLATS]), area('enfeil_flats', erosion=[-.38, 2], continentalness=[FLATS, 2])],
}

# ---------- scenery ----------
# name: (templates, sink, max_rise, water depth, one chunk in N, biomes)
def v(name, n): return [f'{name}_{i}' for i in range(1, n + 1)]
# the farms only settle on earth: a tagged dirt block under their middle and near their four corners
ON_EARTH = ('caladan_rice', 'caladan_orchard', 'caladan_vines')
def on_earth():
    at = [{'type': MC + 'any_of', 'predicates': [
        {'type': MC + 'matching_block_tag', 'tag': MC + 'dirt', 'offset': [x, y, z]} for y in (-3, -2, -1, 0)]}
        for x, z in ((0, 0), (-6, -6), (-6, 6), (6, -6), (6, 6))]
    return {'type': MC + 'block_predicate_filter', 'predicate': {'type': MC + 'all_of', 'predicates': at}}
# the heights a feature may ask for do not see what another one has just built: read the blocks of the farms themselves
FARM = ['stone_bricks', 'mossy_stone_bricks', 'mud', 'cobblestone', 'oak_fence', 'oak_log', 'oak_leaves', 'melon', 'azalea_leaves', 'flowering_azalea_leaves']
def off_farms(reach, step, more=()):
    seen = [{'type': MC + 'matching_blocks', 'blocks': [MC + b for b in (*FARM, *more)], 'offset': [x, y, z]}
            for x in range(-reach, reach + 1, step) for z in range(-reach, reach + 1, step) for y in range(-1, 4)]
    return {'type': MC + 'block_predicate_filter', 'predicate': {'type': MC + 'not', 'predicate': {'type': MC + 'any_of', 'predicates': seen}}}
OFF_FARMS = {**{n: (10, 5, ('coarse_dirt',)) for n in ON_EARTH}, 'caladan_boulders': (6, 3), 'caladan_stones': (9, 3)}
SCENERY = {
    'arrakis_spires': (v('rock_spires', 3), 3, 12, 0, 110, ['erg', 'deep_desert']),
    'arrakis_arch': (v('rock_arch', 2), 3, 12, 0, 180, ['erg', 'deep_desert', 'shield_wall']),
    'arrakis_fin': (v('rock_fin', 3), 3, 12, 0, 140, ['erg', 'deep_desert']),
    'arrakis_boulders': (v('rock_boulder', 3), 2, 7, 0, 9, ['shield_wall']),
    'arrakis_erg_boulders': (v('rock_boulder', 3), 2, 7, 0, 100, ['erg']),   # the open sand of the films is empty: a rock every 90 blocks or more
    'arrakis_salt': (v('salt_crust', 3), 1, 3, 0, 4, ['salt_flats']),
    'arrakis_salt_teeth': (v('salt_teeth', 2), 2, 5, 0, 60, ['salt_flats']),
    'arrakis_ice': (v('ice_fin', 3), 3, 12, 0, 8, ['polar_cap']),
    # farms of Caladan first: they cut the ground, so nothing must stand there yet
    'caladan_rice': (v('rice_terrace', 2), 2, 2, 0, 2, ['caladan_coast', 'caladan_highlands']),
    'caladan_orchard': (v('orchard', 2), 1, 2, 0, 3, ['caladan_coast', 'caladan_highlands']),
    'caladan_vines': (v('vineyard', 2), 1, 2, 0, 3, ['caladan_coast', 'caladan_highlands']),
    'caladan_stacks': (v('sea_stack', 3), 3, 14, 18, 14, ['caladan_coast', 'caladan_ocean']),
    'caladan_stones': (v('standing_stones', 3), 2, 6, 0, 40, ['caladan_highlands', 'caladan_coast']),
    'caladan_boulders': (v('mossy_boulder', 3), 2, 6, 0, 7, ['caladan_highlands', 'caladan_forest', 'caladan_coast']),
    'caladan_logs': (v('fallen_log', 2), 0, 2, 0, 9, ['caladan_forest']),
    'kaitain_pool': (v('lily_pool', 2), 2, 1, 0, 16, ['kaitain_gardens', 'kaitain_parks']),
    'kaitain_cypress': (v('cypress', 3), 1, 6, 0, 3, ['kaitain_gardens', 'kaitain_parks']),
    'kaitain_topiary': (v('topiary', 3), 1, 3, 0, 9, ['kaitain_gardens', 'kaitain_parks']),
    'kaitain_garden': (v('formal_garden', 2), 1, 3, 0, 26, ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows']),
    'kaitain_obelisk': (v('obelisk', 2), 2, 5, 0, 60, ['kaitain_gardens', 'kaitain_parks', 'kaitain_meadows']),
    'kaitain_elder': (v('elder_tree', 3), 2, 2, 0, 20, ['kaitain_gardens', 'kaitain_parks']),  # last: nothing digs into it
    'giedi_columns': (v('basalt_columns', 3), 4, 12, 0, 8, ['giedi_crags', 'giedi_wastes']),
    'giedi_slag': (v('slag_heap', 3), 2, 7, 0, 14, ['giedi_industrial', 'giedi_wastes']),
    'giedi_pylon': (v('pylon', 2), 2, 6, 0, 22, ['giedi_industrial']),
    'giedi_pipe': (v('pipeline', 2), 1, 4, 0, 26, ['giedi_industrial']),
    'giedi_vent': (v('vent', 2), 2, 6, 0, 16, ['giedi_industrial', 'giedi_wastes']),
    'giedi_dead_tree': (v('dead_tree', 3), 1, 5, 0, 7, ['giedi_wastes', 'giedi_crags']),
    'salusa_monolith': (v('slate_monolith', 3), 4, 8, 0, 12, ['salusa_barrens', 'salusa_ridges']),
    'salusa_ruin': (v('prison_ruin', 3), 2, 4, 0, 18, ['salusa_barrens', 'salusa_scars']),
    'salusa_boulders': (v('slate_boulder', 3), 2, 8, 0, 8, ['salusa_barrens', 'salusa_scars', 'salusa_ridges']),
    'salusa_dead_tree': (v('dead_tree', 3), 1, 5, 0, 12, ['salusa_barrens', 'salusa_scars']),
    'wallach_needle': (v('flared_needle', 2), 2, 4, 3, 40, ['wallach_flats', 'wallach_moors']),
    'wallach_platform': (v('round_platform', 2), 2, 4, 3, 45, ['wallach_flats', 'wallach_moors']),
    'wallach_boulders': (v('slate_boulder', 3), 2, 7, 0, 12, ['wallach_moors', 'wallach_cliffs']),
    'wallach_wind_tree': (v('wind_tree', 3), 1, 4, 0, 9, ['wallach_moors', 'wallach_cliffs']),
    # the black plain stays empty: that is its look, and the battle needs the room
    'enfeil_stacks': (v('black_stack', 3), 3, 14, 18, 16, ['enfeil_sea']),
    'enfeil_columns': (v('basalt_columns', 3), 4, 12, 0, 9, ['enfeil_cape']),
    'enfeil_boulders': (v('slate_boulder', 3), 2, 6, 0, 22, ['enfeil_cape', 'enfeil_shore']),
}

# ---------- biomes: air and plants ----------
AIR = {  # effects changed: sky, fog, grass, foliage, water; particle (options, probability)
    'erg': dict(sky_color=0xDECBAE, fog_color=0xD6BC96, particle=({'type': 'falling_dust', 'block_state': {'Name': 'minecraft:sand'}}, .0012)),
    'deep_desert': dict(sky_color=0xDBC3A0, fog_color=0xD0B28A, particle=({'type': 'falling_dust', 'block_state': {'Name': 'minecraft:sand'}}, .0018)),
    'shield_wall': dict(sky_color=0xDDBB90, fog_color=0xCDAE86),
    'salt_flats': dict(sky_color=0xEDE0C8, fog_color=0xEFE4D2),
    'polar_cap': dict(particle=({'type': 'snowflake'}, .003)),
    **{f'caladan_{b}': dict(grass_color=0x5C6B45, foliage_color=0x46573A, sky_color=0x8F9CA6, fog_color=0xA3ABAF) for b in ('coast', 'forest', 'highlands', 'ocean', 'deep_ocean')},
    'giedi_industrial': dict(sky_color=0x44474A, fog_color=0x36393B, particle=({'type': 'ash'}, .02)),
    'giedi_wastes': dict(sky_color=0x505356, fog_color=0x424547, particle=({'type': 'white_ash'}, .012)),
    'giedi_crags': dict(sky_color=0x4A4D50, fog_color=0x3A3D40, particle=({'type': 'ash'}, .008)),
    **{f'salusa_{b}': dict(sky_color=0x6F7473, fog_color=0x7C7F7A, grass_color=0x5E5A3E, foliage_color=0x54503A, particle=({'type': 'rain'}, .02)) for b in ('barrens', 'scars', 'ridges')},
    **{f'wallach_{b}': dict(sky_color=0x9FB0BC, fog_color=0xB3BEC4, grass_color=0x6C7048, foliage_color=0x5A6040) for b in ('flats', 'moors', 'cliffs')},
    # low cloud and cold blue rain, seen on every picture of the assault
    **{f'enfeil_{b}': dict(sky_color=0x767784, fog_color=0x848E93, water_color=0x46525C, water_fog_color=0x0A1627, grass_color=0x4E583B, foliage_color=0x485237, particle=({'type': 'white_ash'}, .04)) for b in ('plain', 'shore', 'flats', 'sea', 'cape')},
    'kaitain_gardens': dict(particle=({'type': 'cherry_leaves'}, .0006)),
}
DROP = {'forest_rock', 'spring_lava', 'patch_dead_bush', 'patch_pumpkin', 'patch_grass_badlands'}
PLANTS = {  # vegetation added where the vanilla list is poor
    'caladan_coast': ['patch_grass_plain'], 'caladan_highlands': ['patch_grass_plain'],
    'kaitain_parks': ['patch_grass_plain'], 'enfeil_cape': ['patch_grass_plain'],
}

def enfeil_base():
    """Enfeil is written whole: dimension type, ground settings and biomes start from those of Wallach IX."""
    o = load('dimension_type/wallach_ix')
    # The hour never changes: 0 is the break of day, a golden band low in the east under a pale grey sky (23000 was still night: stars, and black sand nobody could read). Beds stay allowed: elsewhere they explode.
    save('dimension_type/enfeil', {**o, 'fixed_time': 0, 'ambient_light': .16})
    save('dimension/enfeil', {**load('dimension/wallach_ix'), 'type': 'dune:enfeil'})
    o = load('worldgen/noise_settings/wallach_ix'); o['default_block'] = {'Name': MC + 'blackstone'}; o['noise_router'].update(ENFEIL, final_density=enfeil_density())
    save('worldgen/noise_settings/enfeil', o)
    o = load('dimension/enfeil'); o['generator']['settings'] = 'dune:enfeil'; save('dimension/enfeil', o)
    for b in ('plain', 'shore', 'flats', 'sea', 'cape'):
        o = load('worldgen/biome/wallach_cliffs')
        save(f'worldgen/biome/enfeil_{b}', {**o, 'creature_spawn_probability': 0.0, 'spawners': {}, 'features': [[]] * 10 + [[MC + 'freeze_top_layer']]})

def main():
    enfeil_base()
    for planet, rule in (('arrakis', arrakis), ('caladan', caladan), ('giedi_prime', giedi), ('kaitain', kaitain),
                         ('salusa_secundus', salusa), ('wallach_ix', wallach), ('enfeil', enfeil)):
        o = load(f'worldgen/noise_settings/{planet}'); o['surface_rule'] = rule
        if planet == 'arrakis': o['noise_router']['final_density'] = arrakis_density()
        if planet in ('salusa_secundus', 'wallach_ix'):
            o['noise_router'].update(SMALL, final_density=salusa_density() if planet == 'salusa_secundus' else wallach_density())
        if planet in ('giedi_prime', 'kaitain'): close_caves(o['noise_router']['final_density'])
        if planet == 'giedi_prime': cave_switch(o['noise_router']['final_density'], giedi_density())
        save(f'worldgen/noise_settings/{planet}', o)
        if planet in MAPS:
            o = load(f'dimension/{planet}'); o['generator']['biome_source'] = {'type': MC + 'multi_noise', 'biomes': MAPS[planet]}
            save(f'dimension/{planet}', o)
    for name, (tpl, sink, rise, depth, chance, biomes) in SCENERY.items():
        for t in tpl: assert os.path.exists(f'{D}/structure/scenery/{t}.nbt'), t
        c = {'templates': [f'dune:scenery/{t}' for t in tpl], 'sink': sink, 'max_rise': rise}
        if depth: c['depth'] = depth
        if name in ON_EARTH: c.update(open=8, apart=['dune:caladan_forest'])  # a farm never stands in the wood nor over a tree already grown
        save(f'worldgen/configured_feature/scenery/{name}', {'type': 'dune_creatures:scenery', 'config': c})
        save(f'worldgen/placed_feature/scenery/{name}', {'feature': f'dune:scenery/{name}', 'placement': [
            {'type': MC + 'rarity_filter', 'chance': chance}, {'type': MC + 'in_square'},
            {'type': MC + 'heightmap', 'heightmap': 'OCEAN_FLOOR_WG'}, {'type': MC + 'biome'}]
            + ([on_earth()] if name in ON_EARTH else [])
            + ([off_farms(*OFF_FARMS[name])] if name in OFF_FARMS else [])})
    for f in sorted(glob.glob(f'{D}/worldgen/biome/*.json')):
        b = os.path.basename(f)[:-5]; o = load(f'worldgen/biome/{b}'); fx = o['effects']
        for k, val in AIR.get(b, {}).items():
            if k == 'particle': fx[k] = {'options': {**val[0], 'type': MC + val[0]['type']}, 'probability': val[1]}
            else: fx[k] = val
        steps = o['features'] + [[] for _ in range(11 - len(o['features']))]
        steps = [[x for x in s if x.removeprefix(MC) not in DROP and not x.startswith('dune:scenery/')] for s in steps]
        steps[9] = [x for x in steps[9] if x != MC + 'patch_grass_plain' or b not in PLANTS]
        # one order for every biome of a planet, or the game refuses the feature cycle
        steps[2] = [f'dune:scenery/{n}' for n, s in SCENERY.items() if b in s[5]]
        at = next((i for i, x in enumerate(steps[9]) if 'mushroom' in x), len(steps[9]))
        steps[9][at:at] = [MC + x for x in PLANTS.get(b, [])]
        o['features'] = steps
        if b.startswith('kaitain') or b.startswith('giedi'): o['carvers'] = {}
        if b.startswith('wallach'): o['creature_spawn_probability'] = 0.03  # one species only: a few herds, not one per hill
        save(f'worldgen/biome/{b}', o)

if __name__ == '__main__': main()
