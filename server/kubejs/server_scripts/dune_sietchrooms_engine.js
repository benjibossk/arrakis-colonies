// The common cistern of the tribe and the rooms under the sietch: rules and geometry, without a game call
// (game side: dune_sietchrooms.js, test: tools/test_sietchrooms.js).
// One store of water for the whole server. Each tier it reaches opens one room for good, and brings one choice of the
// tribe: keep the water, plant with it, or lend it. The rooms are dug in sound rock under a sietch already made.

const SROOM = {
  bucket: 1000,                 // mB
  cap: 96, layer: 24,           // buckets; the water stands in four layers behind the wall
  body: 4,                      // buckets a body given to a death-still is worth
  plant: 12, lend: 16, spice: 24, back: 24000,   // back: ticks before the lent water returns
  drops: [9, 13, 18],           // how far under the floor the hall may lie
  near: 3, far: 14              // where the hatch may be, from the naib
}
const SROOM_TIERS = [{ room: 'workshop', at: 24 }, { room: 'garden', at: 48 }, { room: 'quarters', at: 96 }]
const SROOM_CHOICES = ['keep', 'plant', 'lend']

// level and loan in mB; opened: rooms reached; decided: choices made; still: bodies of the death-stills already poured
function sroomNew() { return { level: 0, opened: 0, decided: 0, still: 0, loan: 0, due: 0, keep: 0, plant: 0, sites: [] } }
const sroomSpace = st => SROOM.cap * SROOM.bucket - st.level
const sroomBuckets = st => Math.floor(st.level / SROOM.bucket)

// opens what the level has reached; an open room never closes
function sroomTiers(st) {
  const fresh = []
  while (st.opened < SROOM_TIERS.length && st.level >= SROOM_TIERS[st.opened].at * SROOM.bucket) fresh.push(SROOM_TIERS[st.opened++].room)
  return fresh
}
// returns the mB taken: never more than the cistern can hold, so what is refused stays with whoever pours
function sroomPour(st, mb) {
  const n = Math.max(0, Math.min(Math.floor(mb), sroomSpace(st)))
  st.level += n
  return n
}
// total: bodies given to the death-stills since the world began. A body waits until there is room for all its water.
function sroomBodies(st, total) {
  const n = Math.min(total - st.still, Math.floor(sroomSpace(st) / (SROOM.body * SROOM.bucket)))
  if (n <= 0) return 0
  st.still += n
  st.level += n * SROOM.body * SROOM.bucket
  return n * SROOM.body
}
// n: the number of the choice (decided so far), so that an old button or a double click decides nothing
function sroomDecide(st, n, choice, now) {
  if (n !== st.decided || st.decided >= st.opened || SROOM_CHOICES.indexOf(choice) < 0) return { ok: false, why: 'done' }
  const cost = choice == 'keep' ? 0 : SROOM[choice] * SROOM.bucket
  if (st.level < cost) return { ok: false, why: 'poor' }
  st.decided++
  st.level -= cost
  if (choice == 'keep') st.keep++
  if (choice == 'plant') st.plant++
  if (choice == 'lend') { st.loan += cost; st.due = now + SROOM.back }
  return { ok: true, spice: choice == 'lend' ? SROOM.spice : 0 }
}
// the lent water comes home; what does not fit is owed until there is room
function sroomReturn(st, now) {
  if (!st.loan || now < st.due) return 0
  const n = sroomPour(st, st.loan)
  st.loan -= n
  return Math.floor(n / SROOM.bucket)
}
const sroomLayers = st => Math.min(4, Math.floor(st.level / (SROOM.layer * SROOM.bucket)))

// ---------- geometry ----------
// A site: { x, y, z } the floor block of the hatch, d its direction (0 east, 1 south, 2 west, 3 north), drop.
// Local frame: u forward, v to the right, h above the floor block of the hall (world y = y - drop + h).
// A box: [u1, v1, h1, u2, v2, h2], both ends included.
const SROOM_FWD = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const SROOM_NAMES = ['east', 'south', 'west', 'north']
function sroomAt(site, u, v, h) {
  const f = SROOM_FWD[site.d]
  return { x: site.x + f[0] * u - f[1] * v, y: site.y - site.drop + h, z: site.z + f[1] * u + f[0] * v }
}
function sroomWorldBox(site, b) {
  const p = sroomAt(site, b[0], b[1], b[2]), q = sroomAt(site, b[3], b[4], b[5])
  return [Math.min(p.x, q.x), p.y, Math.min(p.z, q.z), Math.max(p.x, q.x), q.y, Math.max(p.z, q.z)]
}
// {f} {b} {l} {r} in a block state: forward, back, left, right of the site; {a} the axis it looks along
function sroomState(site, block) {
  const turn = { f: 0, r: 1, b: 2, l: 3 }
  return block.replace(/\{([fblra])\}/g, (m, k) => k == 'a' ? (site.d % 2 ? 'z' : 'x') : SROOM_NAMES[(site.d + turn[k]) % 4])
}
// what must be natural rock or sand before anything is placed; the walls shared with the hall are already ours
function sroomBoxes(name, drop) {
  if (name == 'hall') return [[-3, -5, 0, 9, 5, 6], [-1, -1, 7, 2, 1, drop - 1]]
  if (name == 'workshop') return [[0, -13, 0, 8, -6, 5]]
  if (name == 'garden') return [[0, 6, 0, 8, 13, 5]]
  return [[10, -4, 0, 17, 4, 5]]
}
const SROOM_WALL = 'create:cut_ochrum', SROOM_FLOOR = 'minecraft:terracotta', SROOM_SEAL = 'minecraft:chiseled_sandstone'
const SROOM_LAMP = 'dune:glowglobe'
const SROOM_INTAKE = [1, 0, 1]   // the tank at the foot of the ladder, under the pipe well
const SROOM_DOORS = { workshop: [3, -5, 1, 5, -5, 3], garden: [3, 5, 1, 5, 5, 3], quarters: [9, -1, 1, 9, 1, 3] }

// Crops need light, and the light of new lamps comes some ticks later: they are planted after the room
const sroomCrops = () => [['minecraft:wheat[age=3]', 2, 3], ['minecraft:potatoes[age=3]', 5, 5], ['minecraft:carrots[age=3]', 6, 6]].map(c => [c[1], 8, 1, c[2], 12, 1, c[0]])

// The works of a place, in order: [u1, v1, h1, u2, v2, h2, block]
function sroomPlan(name, drop) {
  const out = []
  const box = (b, id) => out.push(b.concat([id]))
  const one = (u, v, h, id) => out.push([u, v, h, u, v, h, id])
  if (name == 'hall') {
    sroomBoxes('hall', drop).forEach(b => box(b, SROOM_WALL))
    box([0, -4, 0, 8, 4, 0], SROOM_FLOOR)
    box([0, -4, 1, 8, 4, 5], 'minecraft:air')
    // the dress of the common cistern: two squat pillars at the far end, the feed pipes running along both walls
    ;[-4, 4].forEach(v => {
      box([8, v, 1, 8, v, 5], 'create:ochrum_pillar[axis=y]')
      box([1, v, 5, 7, v, 5], 'create:glass_fluid_pipe[alt=false,axis={a}]')
    })
    // the two panels of the cistern, behind a wall nobody sees nor breaks: the water cannot be taken back
    ;[[-4, -2], [2, 4]].forEach(q => {
      box([-1, q[0], 1, -1, q[1], 4], 'minecraft:barrier')
      box([-2, q[0], 1, -2, q[1], 4], 'minecraft:air')
    })
    Object.keys(SROOM_DOORS).forEach(k => box(SROOM_DOORS[k], SROOM_SEAL))
    ;[[2, -3], [2, 3], [6, -3], [6, 3]].forEach(q => one(q[0], q[1], 5, SROOM_LAMP))
    box([0, 0, 1, 0, 0, drop - 1], 'minecraft:ladder[facing={f}]')
    box([1, 0, 2, 1, 0, drop - 1], 'minecraft:air')
    one(SROOM_INTAKE[0], SROOM_INTAKE[1], SROOM_INTAKE[2], 'create:fluid_tank')
    one(0, 0, drop, 'minecraft:spruce_trapdoor[facing={f},half=top]')
    one(1, 0, drop, 'minecraft:spruce_trapdoor[facing={f},half=top]')
    return out
  }
  const b = sroomBoxes(name, drop)[0]
  box(b, SROOM_WALL)
  if (name == 'workshop') {
    box([1, -12, 0, 7, -6, 0], SROOM_FLOOR)
    box([1, -12, 1, 7, -6, 4], 'minecraft:air')
    ;['minecraft:crafting_table', 'minecraft:smithing_table', 'minecraft:anvil[facing={f}]', 'minecraft:grindstone[face=floor,facing={r}]',
      'minecraft:blast_furnace[facing={r}]', 'minecraft:stonecutter[facing={r}]', 'minecraft:chest[facing={r}]'].forEach((id, i) => one(1 + i, -12, 1, id))
  } else if (name == 'garden') {
    box([1, 6, 0, 7, 12, 0], SROOM_FLOOR)
    box([1, 6, 1, 7, 12, 4], 'minecraft:air')
    box([2, 8, 0, 6, 12, 0], 'minecraft:farmland[moisture=7]')
    one(4, 10, 0, 'minecraft:sandstone_slab[type=bottom,waterlogged=true]')   // it wets the plot and cannot run away
    one(4, 10, 1, 'minecraft:barrier')
    one(1, 6, 1, 'minecraft:composter')
    ;[[2, 8], [2, 11], [6, 8], [6, 11]].forEach(q => one(q[0], q[1], 5, 'minecraft:glowstone'))
  } else {
    box([10, -3, 0, 16, 3, 0], SROOM_FLOOR)
    box([10, -3, 1, 16, 3, 4], 'minecraft:air')
    ;[-2, 0, 2].forEach(v => {
      one(15, v, 1, 'minecraft:red_bed[part=foot,facing={f}]')
      one(16, v, 1, 'minecraft:red_bed[part=head,facing={f}]')
    })
    one(12, -3, 1, 'minecraft:chest[facing={r}]')
    one(12, 3, 1, 'minecraft:chest[facing={l}]')
  }
  if (name != 'garden') (name == 'workshop' ? [[2, -9], [6, -9]] : [[12, 0], [15, -3], [15, 3]]).forEach(q => one(q[0], q[1], 4, SROOM_LAMP))
  box(SROOM_DOORS[name], 'minecraft:air')
  return out
}
// the water behind the wall: both panels, up to the level
function sroomGauge(layers) {
  const out = []
  ;[[-4, -2], [2, 4]].forEach(q => {
    if (layers < 4) out.push([-2, q[0], layers + 1, -2, q[1], 4, 'minecraft:air'])
    if (layers > 0) out.push([-2, q[0], 1, -2, q[1], layers, 'minecraft:water'])
  })
  return out
}

// ---------- the ground ----------
const SROOM_NATURAL = ['minecraft:stone', 'minecraft:sand', 'minecraft:red_sand', 'minecraft:sandstone', 'minecraft:red_sandstone',
  'minecraft:gravel', 'minecraft:dirt', 'minecraft:granite', 'minecraft:diorite', 'minecraft:andesite', 'minecraft:deepslate',
  'minecraft:tuff', 'minecraft:calcite', 'minecraft:dripstone_block', 'minecraft:terracotta', 'minecraft:brown_terracotta',
  'minecraft:light_gray_terracotta', 'minecraft:orange_terracotta', 'minecraft:packed_mud', 'create:ochrum', 'create:scoria',
  'create:scorchia', 'create:limestone', 'create:asurine', 'create:crimsite', 'create:veridium']
const sroomNatural = id => SROOM_NATURAL.indexOf(id) >= 0 || (id.indexOf('minecraft:') == 0 || id.indexOf('create:') == 0) && id.slice(-4) == '_ore'
// the floors of the sietch (tools/place_sietch.py): a hatch may only replace one of these
const SROOM_SIETCH_FLOOR = ['create:cut_ochrum', 'create:polished_cut_ochrum', 'minecraft:terracotta', 'minecraft:brown_terracotta',
  'minecraft:packed_mud', 'minecraft:chiseled_sandstone', 'minecraft:sandstone', 'minecraft:smooth_sandstone']

// places to try for the hatch, the nearest to the naib first: [dx, dz]
function sroomRing() {
  const out = []
  for (let dx = -SROOM.far; dx <= SROOM.far; dx++)
    for (let dz = -SROOM.far; dz <= SROOM.far; dz++)
      if (Math.max(Math.abs(dx), Math.abs(dz)) >= SROOM.near) out.push([dx, dz])
  return out.sort((a, b) => a[0] * a[0] + a[1] * a[1] - b[0] * b[0] - b[1] * b[1])
}
