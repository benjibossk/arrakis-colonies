// Commissions: rules only, tested with node (tools/test_commissions.js). The game side is dune_commission.js.
// A client asks for a place that DOES something. No shape is asked for: the inspector walks, breathes, looks, sleeps,
// carries and attacks in the plot as it stands, and says which rule fails, by how much and where.
// The plot is read into a grid (one cell a block, with a ring of one block around it = the outside).

const CMS = {
  rate: 5,          // solari for a planned minute
  held: 24,         // blocks of the work kept in mind for the second look
  heldMin: 22,      // of which so many must still stand
  day: 24000,       // ticks before the second look, which pays the other half
  looks: 3,         // second looks before the other half is lost
  bare: 12,         // worked blocks forgiven in a plot at the time it is marked out
  history: 6
}
// side, high, down: the plot. marks: what the player points out ('spot': where he stands, 'store': the store he looks at).
// rules: [key, numbers...], in the order of the card. live: the trial that runs after the rules. min: planned minutes per step.
// No two ask for the same act: see "Commissions (built)" in docs/MORE_CONTENT.md
const CMS_CARDS = {
  dormitory: { era: 1, client: 'city', side: 12, high: 12, down: 2, marks: {}, min: [12, 20, 6],
    rules: [['min_laid', 80], ['beds', 10], ['bed_walk'], ['bed_roof'], ['bed_light', 8], ['bed_private'], ['lamps_max', 6]] },
  stormcourt: { era: 1, client: 'city', side: 20, high: 10, down: 2, marks: {}, min: [15, 18, 6],
    rules: [['min_laid', 60], ['court', 40], ['wall_high', 4], ['max_laid', 260]] },
  causeway: { era: 1, client: 'choam', side: 34, narrow: 8, high: 16, down: 9, marks: { from: 'spot', to: 'spot' }, min: [14, 18, 6], live: 'walk',
    rules: [['route', 22], ['span', 14], ['holds', 4], ['off_sand'], ['max_laid', 220]] },
  basin: { era: 2, client: 'sietch', side: 15, high: 14, down: 8, marks: { heart: 'spot' }, min: [14, 20, 8],
    rules: [['tight'], ['reach'], ['lock'], ['water_held', 30, 45], ['no_metal'], ['no_glass']] },
  dewfield: { era: 2, client: 'planetologist', side: 14, high: 12, down: 3, marks: {}, min: [16, 18, 8],
    rules: [['min_laid', 30], ['morning', 24], ['noon', 24], ['plant_water', 4], ['water_shade'], ['water_max', 8]] },
  infirmary: { era: 2, client: 'suk', side: 14, high: 12, down: 2, marks: {}, min: [14, 20, 6], live: 'walk',
    rules: [['min_laid', 80], ['beds', 6], ['bed_roof'], ['stretcher'], ['bed_hidden'], ['bed_water', 4], ['water_max', 4]] },
  watchtower: { era: 2, client: 'city', side: 7, high: 34, down: 2, marks: { lookout: 'spot' }, min: [12, 22, 6], view: 40,
    rules: [['tower_high', 12], ['tower_view', 20, 24, 40], ['tower_roof'], ['tower_stair'], ['no_ladder'], ['max_laid', 260]] },
  refuge: { era: 3, client: 'house', side: 16, high: 12, down: 3, marks: { heart: 'spot' }, min: [20, 22, 15], live: 'raid', empty: true,
    rules: [['min_laid', 80], ['two_ways'], ['crew', 8], ['heart_roof'], ['posts', 3], ['no_door'], ['no_water'], ['no_glass']] },
  sorter: { era: 3, client: 'choam', side: 9, high: 14, down: 2, marks: { in: 'store', a: 'store', b: 'store', c: 'store' }, min: [16, 16, 10], live: 'sort', empty: true,
    goods: { 'minecraft:sand': 32, 'minecraft:red_sand': 32, 'minecraft:gravel': 32 }, pile: 8, need: 32, seconds: 120,
    rules: [['stores_empty'], ['clean'], ['no_turn']] },
  assembly: { era: 3, client: 'landsraad', side: 18, high: 13, down: 3, marks: { rostrum: 'spot' }, min: [18, 28, 8], live: 'walk',
    rules: [['seats_see', 24], ['hall_tight'], ['hall_doors', 2, 3], ['evacuate', 20], ['wall_high', 9], ['no_ladder']] },
  lift: { era: 4, client: 'guild', side: 7, high: 24, down: 2, marks: { in: 'store', out: 'store' }, min: [16, 20, 10], live: 'lift', empty: true,
    goods: { 'minecraft:sand': 96 }, pile: 64, need: 96, seconds: 90,
    rules: [['lift_high', 10], ['stores_empty'], ['clean'], ['own_power'], ['no_water']] },
  strongroom: { era: 4, client: 'guild', side: 14, high: 12, down: 4, marks: { guard1: 'spot', guard2: 'spot' }, min: [16, 20, 6],
    rules: [['crates', 4], ['crates_apart'], ['one_door'], ['thick'], ['guards']] },
  hangar: { era: 4, client: 'house', side: 20, high: 16, down: 2, marks: { bay: 'spot' }, min: [14, 24, 6],
    rules: [['bay_clear', 9, 5, 11], ['bay_roof'], ['holds', 4], ['no_wood'], ['max_laid', 340]] },
  beacon: { era: 4, client: 'smuggler', side: 9, high: 12, down: 2, marks: {}, min: [14, 12, 6],
    rules: [['min_laid', 30], ['beacon_two', 5], ['beacon_ahead'], ['beacon_sides'], ['beacon_above'], ['no_glass']] }
}
const CMS_STEPS = ['design', 'build', 'proof']
const CMS_LIVE = { raid: ['raid', 8], lift: ['lift_run', 96, 10, 90], sort: ['sort_run', 32, 120], walk: null }

const cmsPay = id => CMS.rate * CMS_CARDS[id].min.reduce((a, b) => a + b, 0)
const cmsOpen = (era, done) => Object.keys(CMS_CARDS).filter(id => CMS_CARDS[id].era <= era && !done[id])

// ---------- the plot ----------
// Two corners where the player stood: { box, y0 } or { why, args }. y0 is the ground of the plot.
function cmsPlot(id, a, b) {
  const c = CMS_CARDS[id]
  if (a.dim != b.dim) return { why: 'dim', args: [] }
  const box = { dim: a.dim, x1: Math.min(a.x, b.x), z1: Math.min(a.z, b.z), x2: Math.max(a.x, b.x), z2: Math.max(a.z, b.z), y1: Math.min(a.y, b.y) - c.down }
  box.y2 = box.y1 + c.high + c.down - 1
  const wx = box.x2 - box.x1 + 1, wz = box.z2 - box.z1 + 1, narrow = c.narrow || c.side
  if (Math.max(wx, wz) > c.side || Math.min(wx, wz) > narrow || Math.min(wx, wz) < 3) return { why: 'size', args: [wx, wz, c.side, narrow] }
  if (Math.abs(a.y - b.y) > 4) return { why: 'slope', args: [] }
  return { box: box, y0: Math.max(a.y, b.y) }
}
// boxes as short lists [dim, x1, y1, z1, x2, y2, z2]
const cmsShort = b => [b.dim, b.x1, b.y1, b.z1, b.x2, b.y2, b.z2]
const cmsMeet = (p, q) => p[0] == q[0] && p[1] <= q[4] && q[1] <= p[4] && p[2] <= q[5] && q[2] <= p[5] && p[3] <= q[6] && q[3] <= p[6]
const cmsInside = (b, dim, x, y, z) => dim == b.dim && x >= b.x1 && x <= b.x2 && y >= b.y1 && y <= b.y2 && z >= b.z1 && z <= b.z2

// ---------- the grid ----------
const CMS_B = { solid: 1, full: 2, see: 4, door: 8, water: 16, climb: 32, bed: 64, head: 128, store: 256, plant: 512, lamp: 1024,
  laid: 2048, sand: 4096, half: 8192, seat: 16384, sky: 32768, target: 65536, floor: 131072 }
// what a card may forbid, by the name of the block
const CMS_KINDS = {
  metal: /iron|copper|gold|brass|zinc|steel|netherite|industrial|(^|:)(chain|anvil|bell|hopper|cauldron)$/,
  glass: /glass/,
  ladder: /ladder|scaffolding|vine/,
  wood: /oak|spruce|birch|jungle|acacia|mangrove|cherry|bamboo|crimson|warped|plank|wood|_log/,
  door: /_door$|_trapdoor$|_fence_gate$/
}
const CMS_RAW = new RegExp('^minecraft:((cave_|void_)?air|water|lava|(red_|suspicious_)?sand|(suspicious_)?gravel|(coarse_|rooted_)?dirt|grass_block|(packed_)?mud|clay|stone|(cobbled_)?deepslate|' +
  'tuff|calcite|(smooth_)?basalt|dripstone_block|pointed_dripstone|diorite|andesite|granite|blackstone|bedrock|moss_(block|carpet)|cobweb|(packed_|blue_)?ice|snow|snow_block|short_grass|tall_grass|' +
  'fern|dead_bush|cactus|(smooth_|cut_)?(red_)?sandstone|(\\w+_)?terracotta|\\w+_concrete_powder|\\w+_ore|magma_block|obsidian)$|^dune:\\w*(sand|spice|rock|ore)\\w*$')
const cmsRaw = id => CMS_RAW.test(id)
const cmsNothing = id => /[:_]air$/.test(id)

function cmsGrid(box) {
  const w = box.x2 - box.x1 + 3, d = box.z2 - box.z1 + 3, h = box.y2 - box.y1 + 3, n = w * d * h
  const g = { ox: box.x1 - 1, oy: box.y1 - 1, oz: box.z1 - 1, w: w, d: d, h: h, up: w * d, n: n, bits: [], light: [], hits: {}, laid: 0, worked: 0, turning: [], goods: null, view: null, y0: 0 }
  return g
}
const cmsAtOf = (g, i) => ({ x: g.ox + i % g.w, y: g.oy + Math.floor(i / g.up), z: g.oz + Math.floor(i / g.w) % g.d })
const cmsIdx = (g, at) => (at.x - g.ox) + (at.z - g.oz) * g.w + (at.y - g.oy) * g.up
const cmsX = (g, i) => i % g.w
const cmsY = (g, i) => Math.floor(i / g.up)
const cmsZ = (g, i) => Math.floor(i / g.w) % g.d
const cmsIs = (g, i, bit) => i >= 0 && i < g.n && (g.bits[i] & bit) != 0
const cmsRing = (g, i) => { const x = cmsX(g, i), z = cmsZ(g, i); return x == 0 || z == 0 || x == g.w - 1 || z == g.d - 1 || i >= g.n - g.up || i < g.up }
// the six neighbours that are still in the grid
function cmsNear(g, i) {
  const x = cmsX(g, i), z = cmsZ(g, i), out = []
  if (x > 0) out.push(i - 1)
  if (x < g.w - 1) out.push(i + 1)
  if (z > 0) out.push(i - g.w)
  if (z < g.d - 1) out.push(i + g.w)
  if (i >= g.up) out.push(i - g.up)
  if (i < g.n - g.up) out.push(i + g.up)
  return out
}
function cmsAll(g, bit) {
  const out = []
  for (let i = 0; i < g.n; i++) if ((g.bits[i] & bit) != 0 && !cmsRing(g, i)) out.push(i)
  return out
}
// The next cell of the walk. look = { bits, light, id }; base: what stood there when the plot was marked out (or null)
function cmsPut(g, look, base) {
  const i = g.bits.length, ring = cmsRing(g, i)
  let b = look.bits
  const worked = !cmsRaw(look.id), there = !cmsNothing(look.id)
  if (worked && !ring) g.worked++
  if (there && !ring && !(b & CMS_B.water && !(b & CMS_B.solid)) && (worked || (base && !base[i]))) { b |= CMS_B.laid; g.laid++ }
  if (worked && !ring) Object.keys(CMS_KINDS).forEach(k => { if (g.hits[k] === undefined && CMS_KINDS[k].test(look.id)) g.hits[k] = i })
  if ((b & CMS_B.water) != 0 && !ring && g.hits.water === undefined) g.hits.water = i
  g.bits.push(b)
  g.light.push(look.light)
}
// what stands in the plot when it is marked out, six cells a letter
const CMS_ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
function cmsPack(flags) {
  let out = ''
  for (let i = 0; i < flags.length; i += 6) {
    let v = 0
    for (let k = 0; k < 6; k++) if (flags[i + k]) v |= 1 << k
    out += CMS_ABC.charAt(v)
  }
  return out
}
function cmsUnpack(text, n) {
  const out = []
  for (let i = 0; i < n; i++) out.push(((CMS_ABC.indexOf(text.charAt(Math.floor(i / 6))) >> (i % 6)) & 1) == 1)
  return out
}

// ---------- on foot ----------
const cmsBody = (g, i) => i >= g.n || (g.bits[i] & CMS_B.solid) == 0 && (g.bits[i] & CMS_B.water) == 0
// height of the feet of somebody in this cell, in half blocks; -1: nobody stands there
function cmsFeet(g, i) {
  if (!g.feet) {
    g.feet = []
    for (let k = 0; k < g.n; k++) {
      let b = g.bits[k], y = cmsY(g, k), under = k - g.up, v = -1
      if ((b & CMS_B.climb) != 0) v = 2 * y
      else if ((b & CMS_B.half) != 0) { if (cmsBody(g, k + g.up) && cmsBody(g, k + 2 * g.up)) v = 2 * y + 1 }
      else if (under >= 0 && (g.bits[under] & CMS_B.floor) != 0 && cmsBody(g, k) && cmsBody(g, k + g.up)) v = 2 * y
      g.feet.push(v)
    }
  }
  return i >= 0 && i < g.n ? g.feet[i] : -1
}
// one step from i to its neighbour column cell j. calm: nothing higher than half a block, either way
function cmsStep(g, i, j, calm) {
  const a = cmsFeet(g, i), b = cmsFeet(g, j)
  if (a < 0 || b < 0) return false
  const diff = b - a
  if (calm) return Math.abs(diff) <= 1
  if (diff > 2 || diff < -6) return false
  if (diff >= 2 && !cmsBody(g, i + 2 * g.up)) return false
  // falling: the whole column over the landing is free
  for (let y = cmsY(g, j) + 2; y <= cmsY(g, i) + 1; y++) if (!cmsBody(g, j + (y - cmsY(g, j)) * g.up)) return false
  return true
}
// the cells next to i where one can step; back: from where one can step to i
function cmsSteps(g, i, calm, back) {
  const x = cmsX(g, i), z = cmsZ(g, i), out = []
  const side = []
  if (x > 0) side.push(i - 1)
  if (x < g.w - 1) side.push(i + 1)
  if (z > 0) side.push(i - g.w)
  if (z < g.d - 1) side.push(i + g.w)
  side.forEach(k => {
    for (let dy = -3; dy <= 3; dy++) {
      let j = k + dy * g.up
      if (cmsFeet(g, j) >= 0 && (back ? cmsStep(g, j, i, calm) : cmsStep(g, i, j, calm))) out.push(j)
    }
  })
  if (!calm) [i - g.up, i + g.up].forEach(j => { if (cmsFeet(g, j) >= 0 && (cmsIs(g, i, CMS_B.climb) || cmsIs(g, j, CMS_B.climb))) out.push(j) })
  return out
}
// everything reached on foot from these cells: { dist, prev }. stop: cells nobody enters. back: the walk is read towards the starts
function cmsWalk(g, starts, stop, back) {
  const dist = [], prev = [], q = []
  for (let i = 0; i < g.n; i++) { dist.push(-1); prev.push(-1) }
  starts.forEach(i => { if (cmsFeet(g, i) >= 0 && dist[i] < 0 && !(stop && stop[i])) { dist[i] = 0; q.push(i) } })
  for (let k = 0; k < q.length; k++) {
    let i = q[k], next = cmsSteps(g, i, false, back)
    for (let m = 0; m < next.length; m++) {
      let j = next[m]
      if (dist[j] >= 0 || (stop && stop[j])) continue
      dist[j] = dist[i] + 1
      prev[j] = i
      q.push(j)
    }
  }
  return { dist: dist, prev: prev }
}
function cmsPath(walk, i) {
  const out = []
  for (let k = i; k >= 0; k = walk.prev[k]) out.push(k)
  return out
}
// the outside, on foot: the cells of the ring where somebody stands
function cmsOuter(g) {
  if (!g.outer) {
    g.outer = []
    for (let i = 0; i < g.n; i++) if (cmsRing(g, i) && cmsFeet(g, i) >= 0) g.outer.push(i)
  }
  return g.outer
}
const cmsFrom = g => { if (!g.from) g.from = cmsWalk(g, cmsOuter(g)); return g.from }

// ---------- two abreast: a stretcher, a cart ----------
// the four cells of a square whose first corner is i, all within half a block; null when two do not fit
function cmsSquare(g, i) {
  const f = cmsFeet(g, i), x = cmsX(g, i), z = cmsZ(g, i)
  if (f < 0 || x >= g.w - 1 || z >= g.d - 1) return null
  const out = [i]
  const cols = [i + 1, i + g.w, i + g.w + 1]
  for (let c = 0; c < 3; c++) {
    let got = -1
    for (let dy = -1; dy <= 1 && got < 0; dy++) {
      let k = cols[c] + dy * g.up, v = cmsFeet(g, k)
      if (v >= 0 && Math.abs(v - f) <= 1) got = k
    }
    if (got < 0) return null
    out.push(got)
  }
  return out
}
function cmsWide(g, starts) {
  const dist = [], prev = [], q = []
  for (let i = 0; i < g.n; i++) { dist.push(-1); prev.push(-1) }
  starts.forEach(i => { if (dist[i] < 0 && cmsSquare(g, i)) { dist[i] = 0; q.push(i) } })
  for (let k = 0; k < q.length; k++) {
    let i = q[k], next = cmsSteps(g, i, true)
    for (let m = 0; m < next.length; m++) {
      let j = next[m]
      if (dist[j] >= 0 || !cmsSquare(g, j)) continue
      dist[j] = dist[i] + 1
      prev[j] = i
      q.push(j)
    }
  }
  return { dist: dist, prev: prev }
}

// ---------- the air ----------
// doors that touch are one door: { list: [[cells]], of: cell -> number }
function cmsDoors(g) {
  if (g.doors) return g.doors
  const list = [], of = {}
  cmsAll(g, CMS_B.door).forEach(i => {
    if (of[i] !== undefined) return
    const q = [i]
    of[i] = list.length
    for (let k = 0; k < q.length; k++) cmsNear(g, q[k]).forEach(j => { if (cmsIs(g, j, CMS_B.door) && of[j] === undefined) { of[j] = list.length; q.push(j) } })
    list.push(q)
  })
  g.doors = { list: list, of: of }
  return g.doors
}
// The air spreads from a cell, every door shut but one (open: its number, or -1). { seen, out: cell of the ring or -1, prev }
// Whole blocks, shut doors and water hold it; a slab, a stair, a fence or a pane does not.
function cmsAir(g, start, open) {
  const seen = {}, prev = {}, q = [start], of = cmsDoors(g).of
  seen[start] = true
  let out = -1
  for (let k = 0; k < q.length && out < 0; k++) {
    let i = q[k]
    if (cmsRing(g, i)) { out = i; break }
    let next = cmsNear(g, i)
    for (let m = 0; m < next.length; m++) {
      let j = next[m], b = g.bits[j]
      if (seen[j] || (b & CMS_B.full) != 0 || (b & CMS_B.water) != 0 || ((b & CMS_B.door) != 0 && of[j] !== open)) continue
      seen[j] = true
      prev[j] = i
      q.push(j)
    }
  }
  return { seen: seen, out: out, prev: prev }
}
// the hole on the way out: the tightest cell of the way
function cmsHole(g, air) {
  let best = -1, score = -1
  for (let i = air.out; i !== undefined; i = air.prev[i]) {
    if (cmsRing(g, i)) continue
    let s = cmsNear(g, i).filter(j => cmsIs(g, j, CMS_B.full | CMS_B.door)).length
    if (s > score) { score = s; best = i }
  }
  return best < 0 ? air.out : best
}

// ---------- the eye, the sun, the wind ----------
// points are [x, y, z] in the grid, the middle of a cell is +0.5
const cmsMid = (g, i, dy) => [cmsX(g, i) + 0.5, cmsY(g, i) + dy, cmsZ(g, i) + 0.5]
// does the block of cell i stop a line that crosses it between the heights lo and hi (0 to 1)?
function cmsStops(g, i, lo, hi) {
  const b = g.bits[i]
  if ((b & CMS_B.see) != 0) return true
  if ((b & CMS_B.half) != 0 && (b & CMS_B.bed) == 0) return lo < 0.5
  return (b & CMS_B.floor) != 0 && (b & CMS_B.full) == 0 && hi > 0.5
}
// first cell that stops the line from a along the direction u, over len blocks; -1 when it goes through or leaves the plot.
// It goes from cell to cell, so nothing is jumped over. The cell it starts from does not count.
// skip: cells that do not count. heads: seats whose sitter hides what is behind
function cmsLine(g, a, u, len, skip, heads) {
  const at = [Math.floor(a[0]), Math.floor(a[1]), Math.floor(a[2])], size = [g.w, g.h, g.d], next = [0, 0, 0]
  for (let k = 0; k < 3; k++) next[k] = u[k] > 1e-9 ? (at[k] + 1 - a[k]) / u[k] : u[k] < -1e-9 ? (at[k] - a[k]) / u[k] : 1e9
  while (true) {
    let k = next[0] < next[1] ? next[0] < next[2] ? 0 : 2 : next[1] < next[2] ? 1 : 2, t = next[k]
    if (t >= len) return -1
    at[k] += u[k] > 0 ? 1 : -1
    next[k] += 1 / Math.abs(u[k])
    if (at[k] < 0 || at[k] >= size[k]) return -1
    let i = at[0] + at[2] * g.w + at[1] * g.up, out = Math.min(len, next[0], next[1], next[2])
    if (out - t < 1e-6 || (skip && skip[i])) continue
    let y1 = a[1] + u[1] * t - at[1], y2 = a[1] + u[1] * out - at[1], lo = Math.min(y1, y2), hi = Math.max(y1, y2)
    if (heads && heads[i - g.up] && lo < 0.6) return i
    if (g.bits[i] && cmsStops(g, i, lo, hi)) return i
  }
}
function cmsBetween(g, a, b, skip, heads) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2])
  return len < 0.01 ? -1 : cmsLine(g, a, [d[0] / len, d[1] / len, d[2] / len], len, skip, heads)
}
const cmsOnly = list => { const o = {}; list.forEach(i => { o[i] = true }); return o }
// sun: east is +x, degrees over the horizon seen from the east
const cmsSun = deg => [Math.cos(deg * Math.PI / 180), Math.sin(deg * Math.PI / 180), 0]
// the sand of a storm comes down on a slope of 7 for 10, from the west, the north and the east
const CMS_WINDS = [['west', [-0.819, 0.573, 0]], ['north', [0, 0.573, -0.819]], ['east', [0.819, 0.573, 0]]]

// ---------- what holds up ----------
// Every block laid is so many blocks from a support: ground, or a block that stands on it. Sideways costs 1, hanging 3,
// and a block laid on top of another gives back 2: that is how a vault goes further than a flat roof.
function cmsReach(g) {
  if (g.reach) return g.reach
  const r = [], q = []
  for (let i = 0; i < g.n; i++) {
    let own = (g.bits[i] & CMS_B.solid) != 0 && (g.bits[i] & CMS_B.laid) == 0
    r.push(own ? 0 : 99)
    if (own) q.push(i)
  }
  for (let k = 0; k < q.length; k++) {
    let i = q[k], next = cmsNear(g, i)
    for (let m = 0; m < next.length; m++) {
      let j = next[m]
      if ((g.bits[j] & CMS_B.solid) == 0) continue
      let v = j == i + g.up ? Math.max(0, r[i] - 2) : j == i - g.up ? r[i] + 3 : r[i] + 1
      if (v < r[j]) { r[j] = v; q.push(j) }
    }
  }
  g.reach = r
  return r
}

// ---------- shared readings ----------
const cmsBeds = g => { if (!g.beds) g.beds = cmsAll(g, CMS_B.head); return g.beds }
const cmsPlants = g => { if (!g.plants) g.plants = cmsAll(g, CMS_B.plant); return g.plants }
// the cells of a bed, and the cells beside it at the same level
const cmsBedCells = (g, i) => [i].concat(cmsNear(g, i).filter(j => cmsY(g, j) == cmsY(g, i) && cmsIs(g, j, CMS_B.bed) && !cmsIs(g, j, CMS_B.head)))
function cmsBedside(g, i) {
  const own = cmsBedCells(g, i), out = []
  own.forEach(k => cmsNear(g, k).forEach(j => { if (cmsY(g, j) == cmsY(g, k) && !cmsIs(g, j, CMS_B.bed) && out.indexOf(j) < 0) out.push(j) }))
  return out
}
// crates that touch are one crate
function cmsCrates(g) {
  if (g.crates) return g.crates
  const seen = {}, out = []
  cmsAll(g, CMS_B.store).forEach(i => {
    if (seen[i]) return
    const q = [i]
    seen[i] = true
    for (let k = 0; k < q.length; k++) cmsNear(g, q[k]).forEach(j => { if (cmsIs(g, j, CMS_B.store) && !seen[j]) { seen[j] = true; q.push(j) } })
    out.push(q)
  })
  g.crates = out
  return out
}
// the seats that see the speaker over everybody seated, the best first
function cmsSeats(g, rostrum) {
  if (g.seats) return g.seats
  const from = cmsFrom(g).dist
  const all = cmsAll(g, CMS_B.seat).filter(i => cmsFeet(g, i) >= 0 && from[i] >= 0)
  const heads = cmsOnly(all), eye = cmsMid(g, rostrum, 1.6)
  const see = [], blind = []
  all.forEach(i => { if (cmsBetween(g, cmsMid(g, i, 1.4), eye, cmsOnly([i, i + g.up]), heads) < 0) see.push(i); else blind.push(i) })
  g.seats = { see: see, blind: blind }
  return g.seats
}
// Everybody walks to the nearest way out, four blocks a second, one a cell. shut: cells nobody enters.
// { seconds, tracks, doors: {number: people}, stuck: first seat without a way, or -1 }
function cmsCrowd(g, seats, shut) {
  const to = cmsWalk(g, cmsOuter(g), shut, true), of = cmsDoors(g).of, doors = {}
  const stuck = seats.find(i => to.dist[i] < 0)
  if (stuck !== undefined) return { seconds: -1, tracks: [], doors: doors, stuck: stuck }
  const folk = seats.map(i => ({ at: i, track: [i], out: false })), taken = cmsOnly(seats)
  let step = 0
  for (; step < 480 && folk.some(f => !f.out); step++) {
    folk.filter(f => !f.out).sort((a, b) => to.dist[a.at] - to.dist[b.at]).forEach(f => {
      const next = cmsSteps(g, f.at, false).filter(j => to.dist[j] >= 0 && to.dist[j] < to.dist[f.at] && !taken[j])
        .sort((a, b) => to.dist[a] - to.dist[b])[0]
      if (next !== undefined) {
        taken[f.at] = false
        f.at = next
        if (of[next] !== undefined && f.door != of[next]) { f.door = of[next]; doors[f.door] = (doors[f.door] || 0) + 1 }
        if (to.dist[next] == 0) f.out = true
        else taken[next] = true
      }
      f.track.push(f.at)
    })
  }
  return { seconds: step / 4, tracks: folk.map(f => f.track), doors: doors, stuck: -1 }
}
// where the feet are in the world, for the figures that show a walk
const cmsSpot = (g, i) => ({ x: g.ox + cmsX(g, i) + 0.5, y: g.oy + cmsFeet(g, i) / 2, z: g.oz + cmsZ(g, i) + 0.5 })
const cmsTracks = (g, list) => list.map(t => t.map(i => cmsSpot(g, i)))

// ---------- the rules ----------
// Each: (g, m, numbers of the card) => { ok, got, at: cell or nothing, why: key, args }. m: the marks, as cells.
const cmsGot = (ok, got, at, why, args) => ({ ok: ok, got: got, at: at === undefined || at < 0 ? null : at, why: why || null, args: args || [] })
const cmsForbid = kind => g => cmsGot(g.hits[kind] === undefined, null, g.hits[kind])
// how many of a list pass, and the first that does not
function cmsEach(list, test, need, why) {
  const bad = list.filter(i => !test(i)), good = list.length - bad.length
  const ok = need === undefined ? !bad.length && list.length > 0 : good >= need
  return cmsGot(ok, good + '/' + list.length, ok ? -1 : bad[0], ok || !list.length ? null : why)
}
const CMS_RULES = {
  no_metal: cmsForbid('metal'), no_glass: cmsForbid('glass'), no_ladder: cmsForbid('ladder'), no_wood: cmsForbid('wood'), no_door: cmsForbid('door'), no_water: cmsForbid('water'),
  min_laid: (g, m, n) => cmsGot(g.laid >= n, g.laid),
  max_laid: (g, m, n) => cmsGot(g.laid <= n, g.laid),
  lamps_max: (g, m, n) => { const l = cmsAll(g, CMS_B.lamp); return cmsGot(l.length <= n, l.length, l.length > n ? l[l.length - 1] : -1) },
  water_max: (g, m, n) => { const l = cmsAll(g, CMS_B.water); return cmsGot(l.length <= n, l.length, l.length > n ? l[l.length - 1] : -1) },
  wall_high: (g, m, n) => {
    const over = cmsAll(g, CMS_B.laid).filter(i => cmsY(g, i) + g.oy >= g.y0 + n)
    return cmsGot(!over.length, null, over.length ? over[0] : -1)
  },

  // the basin: what leaves with the air is lost
  tight: (g, m) => { const air = cmsAir(g, m.heart, -1); return cmsGot(air.out < 0, null, air.out < 0 ? -1 : cmsHole(g, air), 'leak') },
  reach: (g, m) => cmsGot(cmsFrom(g).dist[m.heart] >= 0, null, m.heart, 'no_way'),
  lock: (g, m) => {
    const doors = cmsDoors(g).list
    if (cmsAir(g, m.heart, -1).out >= 0) return cmsGot(false, doors.length, m.heart, 'leak')
    const bad = doors.findIndex((d, n) => cmsAir(g, m.heart, n).out >= 0)
    return cmsGot(doors.length > 0 && bad < 0, doors.length, bad < 0 ? -1 : doors[bad][0], bad < 0 ? null : 'door')
  },
  water_held: (g, m, lo, hi) => {
    const air = cmsAir(g, m.heart, -1), water = cmsAll(g, CMS_B.water)
    const bad = water.find(i => {
      let k = i
      while (cmsIs(g, k, CMS_B.water)) k += g.up
      return !air.seen[k] && !cmsIs(g, k, CMS_B.full)
    })
    if (bad !== undefined) return cmsGot(false, water.length, bad, 'water_out')
    return cmsGot(water.length >= lo && water.length <= hi, water.length)
  },

  // the dew field: light in the morning, none of the noon
  morning: (g, m, n) => cmsEach(cmsPlants(g), i => cmsLine(g, cmsMid(g, i, 0.5), cmsSun(30), 60, cmsOnly([i])) < 0, n, 'dark'),
  noon: (g, m, n) => cmsEach(cmsPlants(g).filter(i => cmsLine(g, cmsMid(g, i, 0.5), cmsSun(30), 60, cmsOnly([i])) < 0),
    i => [60, 90, 120].every(deg => cmsLine(g, cmsMid(g, i, 0.5), cmsSun(deg), 60, cmsOnly([i])) >= 0), n, 'burnt'),
  plant_water: (g, m, n) => {
    const water = cmsAll(g, CMS_B.water)
    return cmsEach(cmsPlants(g), i => water.some(k => Math.max(Math.abs(cmsX(g, k) - cmsX(g, i)), Math.abs(cmsZ(g, k) - cmsZ(g, i))) <= n && cmsY(g, i) - cmsY(g, k) >= 0 && cmsY(g, i) - cmsY(g, k) <= 1), undefined, 'dry')
  },
  water_shade: g => { const l = cmsAll(g, CMS_B.water).filter(i => cmsIs(g, i, CMS_B.sky)); return cmsGot(!l.length, null, l.length ? l[0] : -1) },

  // beds: the dormitory and the infirmary
  beds: (g, m, n) => cmsGot(cmsBeds(g).length >= n, cmsBeds(g).length),
  bed_walk: g => cmsEach(cmsBeds(g), i => cmsBedside(g, i).some(j => cmsFrom(g).dist[j] >= 0), undefined, 'no_way'),
  bed_roof: g => cmsEach(cmsBeds(g), i => !cmsIs(g, i, CMS_B.sky)),
  bed_light: (g, m, n) => {
    const l = cmsBeds(g).slice().sort((a, b) => g.light[a] - g.light[b])
    return cmsGot(l.length > 0 && g.light[l[0]] >= n, l.length ? g.light[l[0]] : 0, l.length ? l[0] : -1)
  },
  bed_private: g => {
    const l = cmsBeds(g)
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
      if (cmsBetween(g, cmsMid(g, l[a], 0.9), cmsMid(g, l[b], 0.9)) < 0) return cmsGot(false, null, l[a], 'seen', [cmsAtOf(g, l[b])])
    }
    return cmsGot(l.length > 0)
  },
  stretcher: g => {
    const starts = []
    cmsOuter(g).forEach(i => { starts.push(i); if (cmsX(g, i) == g.w - 1) starts.push(i - 1); if (cmsZ(g, i) == g.d - 1) starts.push(i - g.w) })
    const wide = cmsWide(g, starts), beside = {}
    let far = -1
    for (let i = 0; i < g.n; i++) if (wide.dist[i] >= 0) {
      let sq = cmsSquare(g, i)
      for (let k = 0; k < 4; k++) if (beside[sq[k]] === undefined || wide.dist[i] < wide.dist[beside[sq[k]]]) beside[sq[k]] = i
    }
    const res = cmsEach(cmsBeds(g), i => {
      const got = cmsBedside(g, i).filter(j => beside[j] !== undefined).map(j => beside[j]).sort((a, b) => wide.dist[a] - wide.dist[b])[0]
      if (got !== undefined && (far < 0 || wide.dist[got] > wide.dist[far])) far = got
      return got !== undefined
    }, undefined, 'narrow')
    if (res.ok) { let way = cmsPath(wide, far).reverse(); res.tracks = [way, way.slice(0, 1).concat(way)] }
    return res
  },
  bed_hidden: g => {
    const beds = cmsBeds(g), out = cmsOuter(g)
    for (let b = 0; b < beds.length; b++) for (let k = 0; k < out.length; k++) {
      if (cmsBetween(g, cmsMid(g, out[k], 1.6), cmsMid(g, beds[b], 0.7), cmsOnly([beds[b]])) < 0) return cmsGot(false, null, beds[b], 'seen', [cmsAtOf(g, out[k])])
    }
    return cmsGot(beds.length > 0)
  },
  bed_water: (g, m, n) => {
    const water = cmsAll(g, CMS_B.water)
    return cmsEach(cmsBeds(g), i => water.some(k => Math.max(Math.abs(cmsX(g, k) - cmsX(g, i)), Math.abs(cmsZ(g, k) - cmsZ(g, i))) <= n && Math.abs(cmsY(g, k) - cmsY(g, i)) <= 2), undefined, 'dry')
  },

  // the assembly
  seats_see: (g, m, n) => {
    const s = cmsSeats(g, m.rostrum)
    return cmsGot(s.see.length >= n, s.see.length + '/' + (s.see.length + s.blind.length), s.blind.length ? s.blind[0] : -1, s.blind.length ? 'blind' : null)
  },
  hall_tight: (g, m) => CMS_RULES.tight(g, { heart: m.rostrum }),
  hall_doors: (g, m, lo, hi) => {
    if (cmsAir(g, m.rostrum, -1).out >= 0) return cmsGot(false, 0, m.rostrum, 'leak')
    const n = cmsDoors(g).list.filter((d, k) => cmsAir(g, m.rostrum, k).out >= 0).length
    return cmsGot(n >= lo && n <= hi, n)
  },
  evacuate: (g, m, n) => {
    const seats = cmsSeats(g, m.rostrum).see.slice(0, 24)
    if (!seats.length) return cmsGot(false, null, m.rostrum, 'none')
    const all = cmsCrowd(g, seats), busy = Object.keys(all.doors).sort((a, b) => all.doors[b] - all.doors[a])[0]
    if (busy === undefined) return cmsGot(false, null, all.stuck < 0 ? seats[0] : all.stuck, 'no_way')
    const shut = cmsDoors(g).list[Number(busy)], res = cmsCrowd(g, seats, cmsOnly(shut))
    if (res.stuck >= 0) return cmsGot(false, null, res.stuck, 'no_way')
    const out = cmsGot(res.seconds <= n, Math.ceil(res.seconds), shut[0], 'shut')
    out.tracks = res.tracks
    return out
  },

  // the refuge
  two_ways: (g, m) => {
    const w = cmsWays(g, m.heart)
    return cmsGot(!!w.b, w.b ? 2 : w.a ? 1 : 0, w.b ? -1 : w.a ? w.a[Math.floor(w.a.length / 2)] : m.heart, w.a ? 'one_way' : 'no_way')
  },
  crew: (g, m, n) => {
    const walk = cmsWalk(g, [m.heart])
    let room = 0
    for (let i = 0; i < g.n; i++) if (walk.dist[i] >= 0 && walk.dist[i] <= 3) room++
    return cmsGot(room >= n, room)
  },
  heart_roof: (g, m) => cmsGot(!cmsIs(g, m.heart, CMS_B.sky), null, m.heart),
  posts: (g, m, n) => { const l = cmsAll(g, CMS_B.target); return cmsGot(l.length > 0 && l.length <= n, l.length) },

  // the watchtower. The view beyond the plot is read by the game: g.view = { seen, missed: [{x, y, z}] }
  tower_high: (g, m, n) => { const up = cmsY(g, m.lookout) + g.oy - g.y0; return cmsGot(up >= n, up) },
  tower_view: (g, m, n) => {
    const v = g.view || { seen: 0, missed: [] }, res = cmsGot(v.seen >= n, v.seen, -1)
    if (!res.ok && v.missed.length) { res.why = 'unseen'; res.args = [v.missed[0]] }
    return res
  },
  tower_roof: (g, m) => cmsGot(!cmsIs(g, m.lookout, CMS_B.sky), null, m.lookout),
  tower_stair: (g, m) => {
    const open = {}
    for (let i = 0; i < g.n; i++) if (!cmsRing(g, i) && cmsIs(g, i, CMS_B.sky)) open[i] = true
    if (cmsWalk(g, cmsOuter(g), open).dist[m.lookout] >= 0) return cmsGot(true)
    if (cmsFrom(g).dist[m.lookout] < 0) return cmsGot(false, null, m.lookout, 'no_way')
    return cmsGot(false, null, cmsPath(cmsFrom(g), m.lookout).find(i => open[i]))
  },

  // the strongroom
  crates: (g, m, n) => cmsGot(cmsCrates(g).length >= n, cmsCrates(g).length),
  crates_apart: g => {
    const l = cmsCrates(g)
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
      if (cmsBetween(g, cmsMid(g, l[a][0], 0.5), cmsMid(g, l[b][0], 0.5), cmsOnly(l[a].concat(l[b]))) < 0) return cmsGot(false, null, l[a][0], 'seen', [cmsAtOf(g, l[b][0])])
    }
    return cmsGot(l.length > 0)
  },
  one_door: (g, m) => {
    const doors = cmsDoors(g).list, air = cmsAir(g, m.guard1, -1)
    if (air.out >= 0) return cmsGot(false, doors.length, cmsHole(g, air), 'leak')
    if (cmsFrom(g).dist[m.guard1] < 0) return cmsGot(false, doors.length, m.guard1, 'no_way')
    return cmsGot(doors.length == 1, doors.length, doors.length > 1 ? doors[1][0] : -1)
  },
  thick: (g, m) => {
    const air = cmsAir(g, m.guard1, -1)
    if (air.out >= 0) return cmsGot(false, null, cmsHole(g, air), 'leak')
    const cells = Object.keys(air.seen).map(Number)
    for (let k = 0; k < cells.length; k++) {
      let i = cells[k], next = cmsNear(g, i)
      for (let n = 0; n < next.length; n++) {
        let j = next[n], beyond = 2 * j - i
        if (air.seen[j] || cmsIs(g, j, CMS_B.door)) continue
        if (cmsRing(g, j) || !(cmsIs(g, beyond, CMS_B.full) || air.seen[beyond])) return cmsGot(false, null, j, 'thin')
      }
    }
    return cmsGot(true)
  },
  guards: (g, m) => {
    const air = cmsAir(g, m.guard1, -1), eyes = [m.guard1, m.guard2]
    if (!air.seen[m.guard2]) return cmsGot(false, null, m.guard2, 'no_way')
    const spots = Object.keys(air.seen).map(Number).filter(i => cmsFeet(g, i) >= 0 && cmsFrom(g).dist[i] >= 0)
    const seen = (i, dy) => eyes.some(e => e == i || cmsBetween(g, cmsMid(g, e, 1.6), cmsMid(g, i, dy), cmsOnly([e, i])) < 0)
    const bad = spots.find(i => !seen(i, 1))
    if (bad !== undefined) return cmsGot(false, null, bad, 'hidden')
    const crate = cmsCrates(g).find(c => !c.some(i => seen(i, 0.5)))
    return cmsGot(!crate, null, crate ? crate[0] : -1, 'hidden')
  },

  // the lift and the sorting shed
  lift_high: (g, m, n) => { const up = cmsY(g, m.out) - cmsY(g, m.in); return cmsGot(up >= n, up) },
  stores_empty: (g, m) => {
    const names = Object.keys(m), same = names.some((k, a) => names.some((l, b) => b > a && m[k] == m[l]))
    const lost = names.find(k => !cmsIs(g, m[k], CMS_B.store))
    if (lost || same) return cmsGot(false, null, lost ? m[lost] : m[names[0]], 'no_store')
    const full = names.find(k => g.goods && g.goods.full[m[k]])
    return cmsGot(!full, null, full ? m[full] : -1)
  },
  clean: g => { const at = g.goods ? g.goods.dirty : -1; return cmsGot(at < 0, null, at) },
  own_power: g => { const bad = g.turning.find(k => k.speed != 0 && k.sources.indexOf(false) >= 0); return cmsGot(!bad, null, bad ? cmsIdx(g, bad) : -1) },
  no_turn: g => { const bad = g.turning.find(k => k.speed != 0); return cmsGot(!bad, null, bad ? cmsIdx(g, bad) : -1) },

  // the hangar: the clear volume is centred on the mark and leaves straight through one side of the plot
  bay_clear: (g, m, wide, high, long) => {
    let best = null
    const mx = cmsX(g, m.bay), my = cmsY(g, m.bay), mz = cmsZ(g, m.bay), hw = (wide - 1) / 2, hl = (long - 1) / 2
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (let k = 0; k < 4; k++) {
      let dx = dirs[k][0], dz = dirs[k][1], bad = [], end = dx > 0 ? g.w - 1 - mx : dx < 0 ? mx : dz > 0 ? g.d - 1 - mz : mz
      for (let l = -hl; l <= Math.max(hl, end); l++) for (let s = -hw; s <= hw; s++) for (let y = -1; y < high; y++) {
        let x = mx + dx * l + (dx ? 0 : s), z = mz + dz * l + (dz ? 0 : s)
        if (x < 1 || z < 1 || x > g.w - 2 || z > g.d - 2) { if (l <= hl) bad.push(m.bay); continue }
        let i = x + z * g.w + (my + y) * g.up
        if (y < 0 ? l <= hl && !cmsIs(g, i, CMS_B.floor) : !cmsBody(g, i)) bad.push(i)
      }
      if (!best || bad.length < best.length) best = bad
    }
    return cmsGot(!best.length, null, best.length ? best[0] : -1, 'in_way')
  },
  bay_roof: (g, m) => {
    const x0 = cmsX(g, m.bay), z0 = cmsZ(g, m.bay)
    // 9 by 9 around the mark lies in the bay whichever way it faces; the two ends are looked at along both axes
    const cols = []
    for (let a = -4; a <= 4; a++) for (let b = -5; b <= 5; b++) { cols.push([a, b]); cols.push([b, a]) }
    const open = c => { const x = x0 + c[0], z = z0 + c[1]; return x < 1 || z < 1 || x > g.w - 2 || z > g.d - 2 || cmsIs(g, x + z * g.w + cmsY(g, m.bay) * g.up, CMS_B.sky) }
    const across = cols.filter(c => Math.abs(c[0]) <= 4 && open(c)), along = cols.filter(c => Math.abs(c[1]) <= 4 && open(c))
    const bad = across.length < along.length ? across : along
    return cmsGot(!bad.length, null, bad.length ? Math.min(g.w - 1, Math.max(0, x0 + bad[0][0])) + Math.min(g.d - 1, Math.max(0, z0 + bad[0][1])) * g.w + cmsY(g, m.bay) * g.up : -1)
  },
  holds: (g, m, n) => {
    const r = cmsReach(g), bad = cmsAll(g, CMS_B.laid).filter(i => cmsIs(g, i, CMS_B.solid) && r[i] > n)
    return cmsGot(!bad.length, null, bad.length ? bad[0] : -1)
  },

  // the storm court
  court: (g, m, n) => {
    // a covered passage joins two parts of the court, and counts for nothing itself
    const floor = [], calm = {}
    let hit = null
    for (let i = 0; i < g.n; i++) if (!cmsRing(g, i) && cmsFeet(g, i) >= 0 && cmsY(g, i) + g.oy >= g.y0 - 1) {
      if (cmsIs(g, i, CMS_B.sky)) floor.push(i)
      else calm[i] = true
    }
    floor.forEach(i => {
      const a = cmsMid(g, i, 0.5), w = CMS_WINDS.find(x => cmsLine(g, a, x[1], 60, cmsOnly([i])) < 0)
      if (!w) calm[i] = true
      else calm[i] = w[0]
    })
    const seen = {}
    let best = []
    floor.forEach(i => {
      if (calm[i] !== true || seen[i]) return
      const q = [i]
      seen[i] = true
      for (let k = 0; k < q.length; k++) cmsSteps(g, q[k], false).forEach(j => { if (calm[j] === true && !seen[j]) { seen[j] = true; q.push(j) } })
      const open = q.filter(j => cmsIs(g, j, CMS_B.sky))
      if (open.length > best.length) best = open
    })
    if (best.length >= n) return cmsGot(true, best.length)
    // the swept cell next to the largest calm court, and its wind
    best.forEach(i => { if (!hit) { let j = cmsSteps(g, i, false).find(k => calm[k] !== undefined && calm[k] !== true); if (j !== undefined) hit = j } })
    if (!hit && !best.length) hit = floor[Math.floor(floor.length / 2)]
    return cmsGot(false, best.length, hit === null || hit === undefined ? -1 : hit, hit ? 'wind_' + calm[hit] : null)
  },

  // the leading lights: the lower lamp in front, the higher behind; the course is the line that goes from one to the other
  beacon_two: (g, m, n) => {
    const l = cmsAll(g, CMS_B.lamp), b = cmsLights(g)
    return cmsGot(l.length == 2 && !!b && b.far >= n, l.length + (b ? ' / ' + Math.floor(b.far) : ''), l.length > 2 ? l[2] : -1)
  },
  beacon_ahead: g => { const b = cmsLights(g); if (!b) return cmsGot(false, null, -1, 'none'); const bad = [b.front, b.rear].find(i => !cmsShines(g, i, b.dir)); return cmsGot(bad === undefined, null, bad, 'dark') },
  beacon_sides: g => cmsLeak(g, 0),
  beacon_above: g => cmsLeak(g, 1),

  // the causeway
  route: (g, m, n) => {
    const way = cmsRoute(g, m)
    if (!way) return cmsGot(false, null, m.to, 'narrow')
    const a = m.from, b = m.to, len = Math.floor(Math.hypot(cmsX(g, a) - cmsX(g, b), cmsZ(g, a) - cmsZ(g, b)))
    const res = cmsGot(len >= n, len)
    res.tracks = [way, way.slice(0, 1).concat(way), [way[0], way[0], way[0], way[0]].concat(way)]
    return res
  },
  span: (g, m, n) => {
    const way = cmsRoute(g, m)
    if (!way) return cmsGot(false, null, m.to, 'narrow')
    let best = 0, run = 0
    way.forEach(i => { run = cmsSquare(g, i).every(k => cmsHollow(g, k)) ? run + 1 : 0; best = Math.max(best, run) })
    return cmsGot(best >= n, best)
  },
  off_sand: g => {
    const bad = cmsAll(g, CMS_B.laid).filter(i => cmsIs(g, i, CMS_B.solid) && cmsNear(g, i).some(j => cmsIs(g, j, CMS_B.sand)))
    return cmsGot(!bad.length, null, bad.length ? bad[0] : -1)
  }
}
function cmsRoute(g, m) {
  if (g.route !== undefined) return g.route
  const near = i => { const out = []; [0, 1, g.w, g.w + 1].forEach(k => { for (let dy = -1; dy <= 1; dy++) { let j = i - k + dy * g.up, sq = j >= 0 && j < g.n ? cmsSquare(g, j) : null; if (sq && sq.indexOf(i) >= 0) out.push(j) } }); return out }
  const wide = cmsWide(g, near(m.from)), end = near(m.to).filter(i => wide.dist[i] >= 0).sort((a, b) => wide.dist[a] - wide.dist[b])[0]
  g.route = end === undefined ? null : cmsPath(wide, end).reverse()
  return g.route
}
// three free blocks somewhere under the floor of this cell, before the ground
function cmsHollow(g, i) {
  let run = 0
  for (let k = i - g.up; k >= 0; k -= g.up) {
    run = cmsIs(g, k, CMS_B.solid) ? 0 : run + 1
    if (run >= 3) return true
  }
  return false
}
function cmsLights(g) {
  const l = cmsAll(g, CMS_B.lamp)
  if (l.length != 2 || cmsY(g, l[0]) == cmsY(g, l[1])) return null
  const rear = cmsY(g, l[0]) > cmsY(g, l[1]) ? l[0] : l[1], front = rear == l[0] ? l[1] : l[0]
  const dx = cmsX(g, front) - cmsX(g, rear), dz = cmsZ(g, front) - cmsZ(g, rear), far = Math.hypot(dx, dz)
  return far < 1 ? null : { front: front, rear: rear, far: far, dir: [dx / far, 0.03, dz / far] }
}
const cmsShines = (g, i, dir) => cmsLine(g, cmsMid(g, i, 0.5), dir, 60, cmsOnly([i])) < 0
// a lamp seen from anywhere but the course: 30 bearings at the horizon, or from above
function cmsLeak(g, above) {
  const b = cmsLights(g)
  if (!b) return cmsGot(false, null, -1, 'none')
  const a0 = Math.atan2(b.dir[2], b.dir[0]), dirs = []
  if (above) {
    dirs.push([0, 1, 0])
    for (let k = 0; k < 16; k++) dirs.push([0.707 * Math.cos(a0 + k * Math.PI / 8), 0.707, 0.707 * Math.sin(a0 + k * Math.PI / 8)])
  } else for (let k = 2; k <= 30; k++) dirs.push([Math.cos(a0 + k * Math.PI / 16), 0.03, Math.sin(a0 + k * Math.PI / 16)])
  for (let k = 0; k < dirs.length; k++) {
    let bad = [b.front, b.rear].find(i => cmsShines(g, i, dirs[k]))
    if (bad === undefined) continue
    if (above) return cmsGot(false, null, bad, 'shows_up')
    let u = dirs[k]
    return cmsGot(false, null, bad, 'shows_' + (Math.abs(u[0]) > Math.abs(u[2]) ? u[0] > 0 ? 'east' : 'west' : u[2] > 0 ? 'south' : 'north'))
  }
  return cmsGot(true)
}

// ---------- the raid on the refuge ----------
// The shortest way in, and the shortest that shares none of its corridor. Lists of cells from the outside to the heart.
function cmsWays(g, heart) {
  if (g.ways) return g.ways
  const to = cmsWalk(g, cmsOuter(g))
  if (to.dist[heart] < 0) { g.ways = {}; return g.ways }
  const a = cmsPath(to, heart).reverse(), stop = {}, hx = cmsX(g, heart), hz = cmsZ(g, heart)
  a.forEach(i => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (let dy = -2; dy <= 2; dy++) {
      let x = cmsX(g, i) + dx, z = cmsZ(g, i) + dz, k = i + dx + dz * g.w + dy * g.up
      if (x < 0 || z < 0 || x >= g.w || z >= g.d || k < 0 || k >= g.n) continue
      if (Math.max(Math.abs(x - hx), Math.abs(z - hz)) > 2) stop[k] = true
    }
  })
  const two = cmsWalk(g, cmsOuter(g).filter(i => !stop[i]), stop)
  g.ways = { a: a, b: two.dist[heart] < 0 ? null : cmsPath(two, heart).reverse() }
  return g.ways
}
const CMS_RAID = { men: 8, life: 20, hit: 5, sight: 12, gap: 8, limit: 720 }  // gap and limit in quarters of a second
// A quarter of a second at a time: a man walks one block, a post fires once a second at the nearest man it sees.
// A post that a man reaches falls silent. Nothing is drawn by lot: the same refuge gives the same raid.
function cmsRaidStart(g, heart) {
  const w = cmsWays(g, heart)
  return { t: 0, heart: heart, over: false, won: false, shots: [],
    men: [0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ way: k % 2 ? w.b : w.a, wait: Math.floor(k / 2) * CMS_RAID.gap, at: 0, life: CMS_RAID.life })),
    posts: cmsAll(g, CMS_B.target).map((i, k) => ({ i: i, lost: -1, turn: k })) }
}
function cmsRaidStep(g, r) {
  r.t++
  r.shots = []
  r.men.forEach(q => { if (q.life > 0 && r.t > q.wait) q.at = Math.min(q.way.length - 1, q.at + 1) })
  const live = r.men.filter(q => q.life > 0 && r.t > q.wait)
  r.posts.forEach(p => {
    if (p.lost >= 0) return
    const px = cmsX(g, p.i), py = cmsY(g, p.i), pz = cmsZ(g, p.i)
    const near = live.map(q => { const i = q.way[q.at]; return { q: q, i: i, d: Math.hypot(cmsX(g, i) - px, cmsY(g, i) - py, cmsZ(g, i) - pz) } })
      .filter(x => x.q.life > 0 && x.d <= CMS_RAID.sight).sort((a, b) => a.d - b.d)
    if (near.length && near[0].d < 1.6) { p.lost = r.t; return }
    if (r.t % 4 != p.turn % 4) return
    const aim = near.find(x => cmsBetween(g, cmsMid(g, p.i, 0.5), cmsMid(g, x.i, 1), cmsOnly([p.i])) < 0)
    if (!aim) return
    aim.q.life -= CMS_RAID.hit
    r.shots.push([p.i, aim.i])
  })
  const inside = r.men.filter(q => q.life > 0 && r.t > q.wait && q.way[q.at] == r.heart)
  if (inside.length) {
    r.over = true
    r.left = r.men.filter(q => q.life > 0).length
    r.first = Math.ceil(r.t / 4)
    r.lost = r.posts.filter(p => p.lost >= 0)
  } else if (r.men.every(q => q.life <= 0)) { r.over = true; r.won = true }
  else if (r.t >= CMS_RAID.limit) { r.over = true; r.left = r.men.filter(q => q.life > 0).length; r.first = Math.ceil(r.t / 4); r.lost = [] }
}
function cmsRaidVerdict(g, r) {
  if (r.won) return cmsGot(true, Math.ceil(r.t / 4))
  return r.lost.length ? cmsGot(false, r.left, r.lost[0].i, 'post_lost', [String(r.left), String(r.first), String(Math.ceil(r.lost[0].lost / 4))])
    : cmsGot(false, r.left, r.heart, 'raid_in', [String(r.left), String(r.first)])
}

// ---------- the loads ----------
// held: { mark: { id: count } } as the stores are now. { ok, over, got, why, args }
function cmsLoadVerdict(id, held, over) {
  const c = CMS_CARDS[id], kinds = Object.keys(c.goods)
  // more than the inspector brought: somebody feeds the stores from outside
  const extra = kinds.find(k => Object.keys(held).reduce((sum, m) => sum + (held[m][k] || 0), 0) > c.goods[k])
  if (extra) return { over: true, ok: false, got: 0, why: 'too_many', args: [] }
  if (c.live == 'lift') {
    let n = held.out[kinds[0]] || 0
    return { over: over || n >= c.need, ok: n >= c.need, got: n, why: 'short', args: [String(n), String(c.need)] }
  }
  const crates = ['a', 'b', 'c'], owner = {}
  let least = 9999
  for (let k = 0; k < 3; k++) {
    let here = Object.keys(held[crates[k]]).filter(x => held[crates[k]][x] > 0)
    if (here.length > 1) return { over: true, ok: false, got: 0, why: 'mixed', args: [], mark: crates[k] }
    if (here.length && (!c.goods[here[0]] || owner[here[0]])) return { over: true, ok: false, got: 0, why: 'mixed', args: [], mark: crates[k] }
    if (here.length) owner[here[0]] = true
    let n = here.length ? held[crates[k]][here[0]] : 0
    least = Math.min(least, n)
  }
  return { over: over || least >= c.need, ok: least >= c.need, got: least, why: 'short', args: [String(least), String(c.need)] }
}

// ---------- the whole look ----------
// one rule at a time: the game gives each its own tick. marks are places in the world
function cmsRule(id, n, g, marks) {
  const rule = CMS_CARDS[id].rules[n], m = {}
  Object.keys(CMS_CARDS[id].marks).forEach(k => { m[k] = cmsIdx(g, marks[k]) })
  const res = CMS_RULES[rule[0]].apply(null, [g, m].concat(rule.slice(1)))
  return { k: rule[0], need: rule.slice(1), ok: !!res.ok, got: res.got === undefined ? null : res.got, at: res.ok || res.at === null ? null : cmsAtOf(g, res.at),
    why: res.ok ? null : res.why, args: res.args, tracks: res.tracks ? cmsTracks(g, res.tracks) : null }
}
// blocks of the work, spread over it, that the second look asks for again
function cmsProof(g) {
  const l = cmsAll(g, CMS_B.laid).filter(i => cmsIs(g, i, CMS_B.solid)), out = [], n = Math.min(CMS.held, l.length)
  for (let k = 0; k < n; k++) { let c = cmsAtOf(g, l[Math.floor((k + 0.5) * l.length / n)]); out.push([c.x, c.y, c.z]) }
  return out
}
const cmsHeld = (standing, total) => standing >= Math.floor(total * CMS.heldMin / CMS.held)

// ---------- the work under way ----------
const cmsStart = (id, n) => ({ id: id, n: n, stage: 'design', tries: 0, looks: 0, sec: 0, players: {}, log: [], a: null, b: null, base: null, marks: {} })
// closes the step under way and opens the next one; a step never comes back
function cmsStage(t, stage) {
  const order = CMS_STEPS.concat(['done'])
  if (order.indexOf(stage) <= order.indexOf(t.stage)) return
  t.log.push({ step: t.stage, sec: Math.round(t.sec), min: CMS_CARDS[t.id].min[CMS_STEPS.indexOf(t.stage)], players: t.players })
  t.stage = stage
  t.sec = 0
  t.players = {}
}
