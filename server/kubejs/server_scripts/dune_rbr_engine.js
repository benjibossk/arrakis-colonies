// The bridge of the Royal Road over the Idaho River (dune:rbr_bridge, tools/place_rbr.py): the pure rules of
// dune_rbr.js, tested by tools/test_rbr.js. Points are those of the template as saved (x along the river, z along the
// road, y from the bed); tools/test_rbr.js holds them to the template.

const RBR_STRUCTURE = 'dune:rbr_bridge'
const RBR_DECK = 25                       // gen: place_rbr.py G_Y + 1, the layer one stands in on the road
const RBR_CART = [24, 35], RBR_END = [24, 9]
const RBR_RIMS = [[24, 12], [24, 58]]     // where a player is set down, on the side of the bridge he was
const RBR_SPAN = { x: [21, 27], y: [19, 26], z: [30, 40] }      // what falls
const RBR_PATCH = [19, 2, 30]             // corner of rbr_span.nbt and rbr_span_broken.nbt
const RBR_DANGER = { x: [19, 29], z: [30, 40] }                 // nobody stays there while it falls, at any height
const RBR_WATER = [[1, 2, 27], [47, 5, 43]]
const RBR_SIZE = [49, 35, 71]
const RBR_FAR = 2000                      // farther than this from Tuono, the mission keeps the bridge of Onn
const RBR_ERA = 4                         // the river runs in the age of the Tyrant only
const RBR_TURNS = ['none', 'clockwise_90', '180', 'counterclockwise_90']
// barrels of the mission: on the deck, clear of the span that falls, [x, layer, z]
const RBR_CACHES = [[22, 25, 17], [26, 25, 19], [22, 25, 21], [26, 25, 23], [22, 25, 25], [26, 25, 27],
  [22, 25, 43], [26, 25, 45], [22, 25, 47], [26, 25, 49], [22, 25, 51], [26, 25, 53], [23, 25, 20], [25, 25, 50]]
// gen: place_rbr.py STONE, what nobody but a builder in creative mode breaks
const RBR_STONE = ['create:cut_ochrum_brick_slab', 'create:cut_ochrum_brick_wall', 'create:cut_ochrum_bricks',
  'create:ochrum', 'minecraft:blackstone', 'minecraft:brown_terracotta', 'minecraft:red_sandstone',
  'minecraft:red_sandstone_stairs', 'minecraft:sandstone', 'minecraft:smooth_sandstone', 'minecraft:terracotta',
  'minecraft:tuff', 'minecraft:yellow_terracotta']
// what would carry the river away
const RBR_DRAINS = ['create:mechanical_pump', 'create:hose_pulley', 'create:fluid_pipe', 'create:encased_fluid_pipe',
  'create:glass_fluid_pipe', 'create:smart_fluid_pipe', 'create:fluid_valve', 'create:portable_fluid_interface']
const RBR_FILLS = ['minecraft:bucket', 'minecraft:glass_bottle', 'dune:literjon']

// the fall, in ticks from the moment the escort is beaten
const RBR_LASER = [60, 90]
const RBR_BREAK = 90, RBR_STEP = 3        // one slice of the span every RBR_STEP ticks, from the middle outwards
const RBR_DROP = 96, RBR_END_TICK = 135
const RBR_SLICES = [35, 34, 36, 33, 37, 32, 38, 31, 39, 30, 40]

function rbrState(raw) {
  let s = raw ? JSON.parse(raw) : {}
  return { phase: s.phase || 'intact', site: s.site || null, wet: !!s.wet, mend: !!s.mend }
}

// height of the cart while it goes down: from the deck to the water
const rbrDrop = t => Math.max(4, RBR_DECK - 0.02 * Math.pow(Math.max(0, t - RBR_DROP), 2))

// what is due at tick t of the fall
function rbrDue(t) {
  const out = []
  if (t >= RBR_LASER[0] && t < RBR_LASER[1] && t % 5 == 0) out.push({ k: 'laser' })
  if (t >= RBR_BREAK && (t - RBR_BREAK) % RBR_STEP == 0) {
    let z = RBR_SLICES[(t - RBR_BREAK) / RBR_STEP]
    if (z !== undefined) out.push({ k: 'slice', z: z })
  }
  if (t >= RBR_DROP && t < RBR_END_TICK) out.push({ k: 'cart', y: rbrDrop(t) })
  if (t >= RBR_END_TICK) out.push({ k: 'end' })
  return out
}

// 'fill', 'drain' or '' : the water the world should hold against what it holds
function rbrWater(open, era, wet) {
  let want = !!open && era == RBR_ERA
  return want == !!wet ? '' : want ? 'fill' : 'drain'
}

// a block of the world as a point of the template; the inverse of stpAt (dune_storyplaces.js)
function rbrLocal(site, x, z) {
  let b = site.box
  if (site.rot == 1) return [z - b[2], b[3] - x]
  if (site.rot == 2) return [b[3] - x, b[5] - z]
  if (site.rot == 3) return [b[5] - z, x - b[0]]
  return [x - b[0], z - b[2]]
}

// the rim a player standing there is sent to, or null when he is out of the way of the fall
function rbrAside(site, x, y, z) {
  let l = rbrLocal(site, x, z), h = y - site.box[1]
  if (h < 0 || h > RBR_DECK + 4) return null
  if (l[0] < RBR_DANGER.x[0] || l[0] > RBR_DANGER.x[1] || l[1] < RBR_DANGER.z[0] || l[1] > RBR_DANGER.z[1]) return null
  return RBR_RIMS[l[1] < RBR_CART[1] ? 0 : 1]
}
