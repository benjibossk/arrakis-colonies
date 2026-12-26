// Quarters, the plan of the town: the rules, off the game. The game side is dune_quarters.js, the tests tools/test_quarters.js.
// One reading of the town feeds the five plans, so two readings are compared on every figure.
// A reading only looks: it walks from each lived-in home as a colonist would, looks for water on the way, then looks
// from the top of the guard posts. What is not loaded is left out and said, never counted as right or wrong.

const QTR = {
  share: 70, more: 5, moreMax: 10,     // share asked in a plan, more for each other player, at most
  kept: 0.8,                           // of the people or homes there at the first reading must still be there
  hold: 20,                            // a plan already accepted may lose that many points, no more
  read: 80,                            // share of the town that must be loaded for a plan to be accepted
  street: 50, water: 24, basin: 12,    // share of steps on a street; steps to the water; basins closer than that are one
  spaced: 24, link: 96, watch: 48,     // blocks: between two posts, from post to post, from a post to a home
  quiet: 16, gather: 24, haul: 16,     // blocks from a loud trade to a home, to the next loud trade; steps more for its workers
  rate: 5, already: 4,                 // solari a planned minute; a town that is already so is paid a part of it
  faults: 4, history: 12, units: 60    // faults told for each rule; units of work in a tick at most
}
// min: planned minutes of thinking, building, proof (counted in docs/HOURS.md)
const QTR_PLANS = {
  ways: { voice: 'mentat', gauge: 'trade', main: 'near', count: 'walkers', least: 3, min: [10, 36, 5] },
  water: { voice: 'planetologist', gauge: 'water', main: 'wet', count: 'homes', least: 2, min: [10, 8, 5] },
  watch: { voice: 'captain', gauge: 'order', main: 'seen', count: 'homes', least: 2, min: [10, 39, 5] },
  smoke: { voice: 'suk', gauge: 'health', main: 'apart', count: 'loud', least: 2, min: [10, 33, 5] },
  ranks: { voice: 'steward', gauge: '', main: 'pure', count: 'ranked', least: 4, min: [10, 35, 5] }
}
const QTR_STEPS = ['design', 'build', 'proof']
const QTR_HOMES = ['residence', 'tavern']
const QTR_POSTS = ['guardtower', 'gatehouse', 'barracks']
const QTR_LOUD = ['blacksmith', 'smeltery', 'stonesmeltery', 'crusher', 'sawmill', 'stonemason', 'glassblower', 'concretemixer', 'alchemist', 'netherworker', 'mechanic']
const QTR_CALM = ['residence', 'tavern', 'school', 'hospital', 'library', 'university']
const QTR_RANKS = {
  learned: ['library', 'university', 'school', 'hospital', 'enchanter', 'mysticalsite'],
  craft: QTR_LOUD.concat(['builder', 'dyer', 'fletcher', 'baker', 'cook', 'kitchen'])
}
const QTR_RANK_GAUGE = { learned: 'faith', craft: 'trade', hands: 'health' }
const QTR_GUARDS = ['guardtower', 'gatehouse', 'barracks', 'barrackstower', 'archery', 'combatacademy']
// the figures of a reading, in the order they are told: 1 when more is better, -1 when less is
const QTR_FIGS = { way: -1, near: 1, street: 1, wet: 1, basins: -1, posts: 1, seen: 1, apart: 1, gather: 1, pure: 1, beside: 1 }
const QTR_PERCENT = ['near', 'street', 'wet', 'seen', 'apart', 'gather', 'pure', 'beside']

const qtrRank = type => QTR_GUARDS.indexOf(type) >= 0 ? null : QTR_RANKS.learned.indexOf(type) >= 0 ? 'learned' : QTR_RANKS.craft.indexOf(type) >= 0 ? 'craft' : 'hands'
const qtrMinutes = id => QTR_PLANS[id].min.reduce((a, b) => a + b, 0)
const qtrPay = id => QTR.rate * qtrMinutes(id)
const qtrShare = n => QTR.share + Math.min(QTR.moreMax, QTR.more * Math.max(0, n - 1))
const qtrSteps = citizens => Math.min(90, 48 + Math.floor(citizens / 2))
const qtrPart = (n, all) => all ? Math.round(100 * n / all) : null
// how many of so many make the share asked: with 2 both, with 3 two, with 10 seven
const qtrEnough = (n, all, share) => n >= Math.ceil(all * share / 100 - 0.34)
const qtrFar = (a, b) => Math.round(Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.z - b.z) * (a.z - b.z)))
// empty blocks between two footprints
function qtrGap(a, b) {
  const dx = Math.max(0, b.x1 - a.x2 - 1, a.x1 - b.x2 - 1), dz = Math.max(0, b.z1 - a.z2 - 1, a.z1 - b.z2 - 1)
  return Math.round(Math.sqrt(dx * dx + dz * dz))
}
const QTR_WINDS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne']
const qtrWind = (from, to) => QTR_WINDS[(Math.round(Math.atan2(to.z - from.z, to.x - from.x) / (Math.PI / 4)) + 8) % 8]
const qtrMiddle = b => ({ x: Math.round((b.x1 + b.x2) / 2), y: b.y, z: Math.round((b.z1 + b.z2) / 2) })

// ---------- what a block is for the feet ----------
// 0 open, 1 whole, 2 low (stepped on), 3 tall (a fence), 4 climbed, 5 still water, 6 any other fluid; +8 a street block; -1 not loaded
function qtrKind(id, text, top, water, path) {
  const street = path ? 8 : 0
  if (/lava$/.test(id)) return 6
  if (water || /water_cauldron$/.test(id)) return 5
  if (id == 'minecraft:water') return 6
  if (/(ladder|vines?|scaffolding)$/.test(id)) return 4
  if (/trapdoors?$/.test(id) || /:panel$/.test(id) && text.indexOf('open=') >= 0) return text.indexOf('open=true') >= 0 ? 0 : (text.indexOf('half=top') >= 0 ? 1 : 2) + street
  if (/iron_door$/.test(id)) return text.indexOf('open=true') >= 0 ? 0 : 1
  if (/(door|gate)$/.test(id)) return 0
  if (text.indexOf('shape=') >= 0 && text.indexOf('half=bottom') >= 0) return 2 + street   // stairs
  if (!(top > 0)) return /carpet$/.test(id) ? 2 + street : 0
  return top > 1.01 ? 3 : (top <= 0.6 ? 2 : 1) + street
}

// ---------- the walk ----------
// Cells are numbered: 1024 x 1024 around the centre, 384 high from y -64
const qtrCell = (w, x, y, z) => (x - w.ox) + (z - w.oz) * 1024 + (y + 64) * 1048576
const qtrIn = (w, x, y, z) => x >= w.ox && x < w.ox + 1024 && z >= w.oz && z < w.oz + 1024 && y > -63 && y < 318
const qtrSpot = (w, k) => ({ x: k % 1024 + w.ox, y: Math.floor(k / 1048576) - 64, z: Math.floor(k / 1024) % 1024 + w.oz })
function qtrLook(w, x, y, z) {
  const k = qtrCell(w, x, y, z)
  let v = w.cells[k]
  if (v === undefined) { v = w.look.cell(x, y, z); if (v >= 0) w.cells[k] = v }
  return v
}
// 0: nobody stands there; 13: on the ground; 10: on a street, where colonists walk faster
function qtrStand(w, f, x, y, z) {
  const feet = qtrLook(w, x, y, z), a = feet & 7
  if (feet < 0) { f.cut = true; return 0 }
  if (a != 0 && a != 2 && a != 4) return 0
  const head = qtrLook(w, x, y + 1, z) & 7
  if (head != 0 && head != 4) return 0
  if (a == 2) return feet & 8 ? 10 : 13
  const under = qtrLook(w, x, y - 1, z), b = under & 7
  if (under < 0) { f.cut = true; return 0 }
  if (a == 4 || b == 4) return 13
  return b == 1 ? (under & 8 ? 10 : 13) : 0
}
// home: a building; targets: buildings to reach; deep: steps at most
function qtrFlood(w, home, targets, deep) {
  const f = { home: home, targets: targets, deep: deep * 13, cost: {}, from: {}, closed: {}, row: [], at: 0, goal: {}, left: targets.length, ways: targets.map(() => null), water: null, sun: null, cut: false, end: false, seenWater: false }
  targets.forEach((b, i) => {
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
      let k = qtrCell(w, b.x + dx, b.y + dy, b.z + dz)
      if (f.goal[k]) f.goal[k].push(i)
      else f.goal[k] = [i]
    }
  })
  for (let r = 1; r <= 2 && !f.row.length; r++) {
    for (let dx = -r; dx <= r; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -r; dz <= r; dz++) {
      if (qtrIn(w, home.x + dx, home.y + dy, home.z + dz) && qtrStand(w, f, home.x + dx, home.y + dy, home.z + dz)) qtrReach(f, qtrCell(w, home.x + dx, home.y + dy, home.z + dz), 0, -1)
    }
  }
  return f
}
function qtrReach(f, k, cost, from) {
  if (cost > f.deep || f.closed[k] || f.cost[k] !== undefined && f.cost[k] <= cost) return
  f.cost[k] = cost
  f.from[k] = from
  if (f.row[cost]) f.row[cost].push(k)
  else f.row[cost] = [k]
}
const QTR_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
// takes some cells of the walk; true when it is over
function qtrFloodStep(w, f, cells) {
  while (cells > 0) {
    while (f.at < f.row.length && (!f.row[f.at] || !f.row[f.at].length)) f.at++
    if (f.at >= f.row.length || !f.left && (f.water || f.at > QTR.water * 13)) { f.end = true; return true }
    let k = f.row[f.at].pop()
    if (f.closed[k]) continue
    f.closed[k] = true
    cells--
    let c = f.at, p = qtrSpot(w, k), x = p.x, y = p.y, z = p.z, goal = f.goal[k]
    if (goal) goal.forEach(i => { if (!f.ways[i]) { f.ways[i] = { steps: Math.round(c / 13), end: k }; f.left-- } })
    let dry = !f.water && c <= QTR.water * 13, up = (qtrLook(w, x, y + 2, z) & 7) % 4 == 0
    for (let i = 0; i < 4; i++) {
      let nx = x + QTR_SIDES[i][0], nz = z + QTR_SIDES[i][1]
      if (!qtrIn(w, nx, y, nz)) continue
      if (dry) for (let d = 0; d >= -1; d--) {
        if (qtrLook(w, nx, y + d, nz) != 5 || f.water) continue
        let kind = w.look.water(nx, y + d, nz)
        if (kind == 1) f.water = { x: nx, y: y + d, z: nz, steps: Math.round(c / 13) }
        else if (kind == 2 && !f.sun) f.sun = { x: nx, y: y + d, z: nz }
      }
      let n = qtrStand(w, f, nx, y, nz)
      if (n) { qtrReach(f, qtrCell(w, nx, y, nz), c + n, k); continue }
      if (up && (n = qtrStand(w, f, nx, y + 1, nz))) { qtrReach(f, qtrCell(w, nx, y + 1, nz), c + n, k); continue }
      if ((qtrLook(w, nx, y + 1, nz) & 7) % 4 == 0 && (n = qtrStand(w, f, nx, y - 1, nz))) qtrReach(f, qtrCell(w, nx, y - 1, nz), c + n, k)
    }
    // a ladder, both ways
    if ((qtrLook(w, x, y, z) & 7) == 4 && qtrStand(w, f, x, y + 1, z)) qtrReach(f, qtrCell(w, x, y + 1, z), c + 13, k)
    if ((qtrLook(w, x, y - 1, z) & 7) == 4 && qtrStand(w, f, x, y - 1, z)) qtrReach(f, qtrCell(w, x, y - 1, z), c + 13, k)
  }
  return false
}
// the way back from the end: how many steps, how many on a street, and the points of it
function qtrTrace(w, f, way) {
  const spots = []
  let steps = 0, street = 0, k = way.end
  while (k >= 0) {
    let from = f.from[k]
    if (from >= 0) { steps++; if (f.cost[k] - f.cost[from] == 10) street++ }
    spots.push(qtrSpot(w, k))
    k = from
  }
  way.length = steps
  way.street = street
  way.spots = spots.filter((s, i) => i % Math.max(1, Math.ceil(spots.length / 40)) == 0)
}

// ---------- the reading ----------
// town: { x, z, citizens, buildings: [{ type, level, x, y, z, x1, z1, x2, z2, name, word, loaded, workers }], people: [{ name, home, work, child }] }
// home and work are places in buildings, or -1. look: { cell, water, top, sight }
function qtrStart(town, look) {
  const B = town.buildings, lived = {}
  town.people.forEach(p => {
    if (p.home < 0 || QTR_HOMES.indexOf(B[p.home].type) < 0) return
    if (!lived[p.home]) lived[p.home] = []
    lived[p.home].push(p)
  })
  const homes = Object.keys(lived).map(Number).filter(i => B[i].level > 0)
  const job = { w: { ox: town.x - 512, oz: town.z - 512, cells: {}, look: look }, town: town, lived: lived, homes: homes.filter(i => B[i].loaded), out: homes.filter(i => !B[i].loaded).map(i => B[i]),
    deep: Math.round(qtrSteps(town.citizens) * 1.6), at: 0, flood: null, ways: [], wet: {}, posts: null, rays: null, links: [], seen: {}, dark: {} }
  return job
}
const qtrMark = (list, b) => { if (list.indexOf(b) < 0) list.push(b) }
// One unit of work. True when the town is read.
function qtrStep(job) {
  const B = job.town.buildings
  if (job.at < job.homes.length) {
    let i = job.homes[job.at], people = job.lived[i].filter(p => p.work >= 0 && p.work != i && !p.child && QTR_GUARDS.indexOf(B[p.work].type) < 0 && B[p.work].level > 0)
    if (!job.flood) {
      let works = []
      people.forEach(p => { if (B[p.work].loaded) { if (works.indexOf(p.work) < 0) works.push(p.work) } else qtrMark(job.out, B[p.work]) })
      job.works = works
      job.flood = qtrFlood(job.w, B[i], works.map(k => B[k]), job.deep)
      return false
    }
    if (!qtrFloodStep(job.w, job.flood, 40)) return false
    let f = job.flood
    f.ways.forEach(way => { if (way) qtrTrace(job.w, f, way) })
    people.forEach(p => {
      let n = job.works.indexOf(p.work)
      if (n < 0) return
      // the walk stopped at a place that is not loaded: nothing is known
      if (!f.ways[n] && f.cut) { qtrMark(job.out, B[p.work]); return }
      job.ways.push({ name: p.name, home: i, work: p.work, way: f.ways[n] })
    })
    if (f.water || !f.cut) job.wet[i] = { water: f.water, sun: f.sun }
    else qtrMark(job.out, B[i])
    job.flood = null
    job.at++
    return false
  }
  if (!job.posts) {
    job.posts = []
    B.forEach((b, i) => {
      if (b.level < 1 || QTR_POSTS.indexOf(b.type) < 0) return
      if (!b.loaded) { qtrMark(job.out, b); return }
      job.posts.push({ b: b, i: i, top: job.w.look.top(b), manned: b.type == 'barracks' ? B.some(o => o.type == 'barrackstower' && o.workers > 0 && qtrGap(o, b) == 0) : b.workers > 0 })
    })
    job.rays = []
    let men = job.posts.filter(o => o.manned && o.top)
    men.forEach((a, n) => {
      men.slice(n + 1).forEach(b => { if (qtrFar(a.b, b.b) <= QTR.link) job.rays.push({ a: a, b: b }) })
    })
    job.homes.forEach(i => {
      let near = men.filter(o => qtrFar(o.b, B[i]) <= QTR.watch).sort((a, b) => qtrFar(a.b, B[i]) - qtrFar(b.b, B[i]))
      if (near.length) job.rays.push({ home: i, near: near })
    })
    return false
  }
  if (job.rays.length) {
    let ray = job.rays[0]
    if (ray.home === undefined) {
      job.rays.shift()
      if (job.w.look.sight(ray.a.top, ray.b.top) == 1) job.links.push([ray.a, ray.b])
      return false
    }
    if (!ray.top) ray.top = job.w.look.top(B[ray.home])
    let sees = ray.top ? job.w.look.sight(ray.near[0].top, ray.top) : -1
    if (sees < 0) job.dark[ray.home] = true
    if (sees == 1) job.seen[ray.home] = true
    ray.near.shift()
    if (sees == 1 || !ray.near.length) job.rays.shift()
    return false
  }
  return true
}

// posts closer than that to another are one post; the first of the list stands for them
function qtrSpaced(posts) {
  const out = [], close = []
  posts.forEach(o => {
    let by = out.find(x => qtrFar(x.b, o.b) < QTR.spaced)
    if (by) close.push([o, by])
    else out.push(o)
  })
  return { posts: out, close: close }
}
// the largest group of posts that see each other, from one to the next
function qtrChain(posts, links) {
  let best = []
  const done = []
  posts.forEach(o => {
    if (done.indexOf(o) >= 0) return
    let group = [o]
    done.push(o)
    for (let i = 0; i < group.length; i++) links.forEach(l => {
      let other = l[0] === group[i] ? l[1] : l[1] === group[i] ? l[0] : null
      if (other && posts.indexOf(other) >= 0 && done.indexOf(other) < 0) { done.push(other); group.push(other) }
    })
    if (group.length > best.length) best = group
  })
  return best
}

// The town in figures, with the names behind them
function qtrSum(job) {
  const B = job.town.buildings, L = qtrSteps(job.town.citizens), R = { L: L, B: B, out: job.out, ways: job.ways, figs: {}, counts: {} }
  const found = job.ways.filter(w => !!w.way)
  let length = 0, street = 0
  found.forEach(w => { length += w.way.length; street += w.way.street })
  R.homes = job.homes.filter(i => !!job.wet[i]).map(i => Object.assign({ b: B[i], seen: !!job.seen[i], dark: !!job.dark[i] }, job.wet[i]))
  const basins = []
  R.homes.forEach(h => { if (h.water && !basins.some(o => Math.abs(o.x - h.water.x) + Math.abs(o.z - h.water.z) < QTR.basin && Math.abs(o.y - h.water.y) < QTR.basin)) basins.push(h.water) })
  R.basins = basins
  R.idle = job.posts.filter(o => !o.manned)
  const spaced = qtrSpaced(job.posts.filter(o => o.manned && o.top))
  R.posts = spaced.posts
  R.close = spaced.close
  R.chain = qtrChain(spaced.posts, job.links)
  const loud = B.filter(b => b.level > 0 && QTR_LOUD.indexOf(b.type) >= 0), calm = B.filter(b => b.level > 0 && QTR_CALM.indexOf(b.type) >= 0)
  const next = (b, list) => list.filter(o => o !== b).map(o => ({ b: o, gap: qtrGap(b, o) })).sort((a, c) => a.gap - c.gap)[0] || null
  R.loud = loud.map(b => ({ b: b, calm: next(b, calm), loud: next(b, loud) }))
  // the ranks: what is asked is written by the colony itself, no block is read
  R.ranked = []
  Object.keys(job.lived).map(Number).filter(i => B[i].level > 0 && B[i].type == 'residence').forEach(i => {
    let ranks = []
    job.lived[i].forEach(p => {
      let rank = p.child || p.work < 0 ? null : qtrRank(B[p.work].type)
      if (rank && ranks.indexOf(rank) < 0) ranks.push(rank)
    })
    if (ranks.length) R.ranked.push({ b: B[i], ranks: ranks })
  })
  const many = {}
  R.ranked.forEach(h => { h.next = R.ranked.filter(o => o !== h).sort((a, c) => qtrFar(a.b, h.b) - qtrFar(c.b, h.b))[0] || null; h.ranks.forEach(r => { many[r] = (many[r] || 0) + 1 }) })
  R.many = many
  R.sided = R.ranked.filter(h => h.ranks.length > 1 || many[h.ranks[0]] > 1)
  R.beside = R.sided.filter(h => h.ranks.length == 1 && h.next && h.next.ranks.length == 1 && h.next.ranks[0] == h.ranks[0])
  const hall = B.find(b => b.type == 'townhall')
  R.hall = hall ? R.ranked.slice().sort((a, c) => qtrFar(a.b, hall) - qtrFar(c.b, hall)).slice(0, Math.max(2, Math.ceil(R.ranked.length / 4))) : []
  R.near = found.filter(w => w.way.steps <= L)
  R.figs = {
    way: found.length ? Math.round(found.reduce((sum, w) => sum + w.way.steps, 0) / found.length) : null,
    near: qtrPart(R.near.length, job.ways.length), street: qtrPart(street, length),
    wet: qtrPart(R.homes.filter(h => !!h.water).length, R.homes.length), basins: R.homes.length ? basins.length : null,
    posts: R.chain.length, seen: qtrPart(R.homes.filter(h => h.seen).length, R.homes.filter(h => h.seen || !h.dark).length),
    apart: qtrPart(R.loud.filter(o => !o.calm || o.calm.gap >= QTR.quiet).length, loud.length),
    gather: qtrPart(R.loud.filter(o => o.loud && o.loud.gap <= QTR.gather).length, loud.length),
    pure: qtrPart(R.ranked.filter(h => h.ranks.length == 1).length, R.ranked.length), beside: qtrPart(R.beside.length, R.sided.length)
  }
  R.counts = { walkers: job.ways.length, homes: R.homes.length, loud: loud.length, ranked: R.ranked.length }
  R.read = qtrPart(job.ways.length + R.homes.length + job.posts.length, job.ways.length + R.homes.length + job.posts.length + job.out.length)
  return R
}

// Can the plan be asked of this town? null, or { why, need, has }. Told before any reading, from the colony's own books.
function qtrClosed(id, town) {
  const B = town.buildings, homes = []
  let walkers = 0
  town.people.forEach(p => {
    if (p.home < 0 || QTR_HOMES.indexOf(B[p.home].type) < 0) return
    if (homes.indexOf(p.home) < 0) homes.push(p.home)
    if (p.work >= 0 && p.work != p.home && !p.child && QTR_GUARDS.indexOf(B[p.work].type) < 0) walkers++
  })
  if (id == 'ways') return walkers >= 3 ? null : { why: 'walkers', need: 3, has: walkers }
  if (id == 'water' || id == 'watch') return homes.length >= 2 ? null : { why: 'homes', need: 2, has: homes.length }
  if (id == 'smoke') {
    let loud = B.filter(b => b.level > 0 && QTR_LOUD.indexOf(b.type) >= 0).length
    return loud >= 2 ? null : { why: 'loud', need: 2, has: loud }
  }
  const ranks = [], lived = homes.filter(i => B[i].type == 'residence' && town.people.some(p => p.home == i && p.work >= 0 && !p.child && !!qtrRank(B[p.work].type)))
  if (lived.length < 4) return { why: 'residences', need: 4, has: lived.length }
  town.people.forEach(p => { if (lived.indexOf(p.home) >= 0 && p.work >= 0 && !p.child) { let r = qtrRank(B[p.work].type); if (r && ranks.indexOf(r) < 0) ranks.push(r) } })
  return ranks.length >= 2 ? null : { why: 'ranks', need: 2, has: ranks.length }
}

// ---------- the five plans ----------
const qtrB = b => ({ name: b.name, word: b.word })
// Every rule of a plan, met or not: { k, need, got, ok, faults: [{ why, args, at }] }
// more: { share, base: people or homes at the first reading, done: the plans already accepted }
function qtrRules(id, R, more) {
  const out = [], plan = QTR_PLANS[id], S = more.share, f = R.figs
  const rule = (k, need, got, ok, faults) => out.push({ k: k, need: need, got: got, ok: ok, faults: ok ? [] : (faults || []).slice(0, QTR.faults) })
  const slow = list => list.slice().sort((a, b) => (b.way ? b.way.steps : 1e6) - (a.way ? a.way.steps : 1e6)).map(w => w.way
    ? { why: 'way', args: [w.name, qtrB(R.B[w.home]), qtrB(R.B[w.work]), w.way.steps], at: R.B[w.home], spots: w.way.spots }
    : { why: 'noway', args: [w.name, qtrB(R.B[w.home]), qtrB(R.B[w.work])], at: R.B[w.home] })
  const least = Math.max(plan.least, Math.floor(QTR.kept * (more.base || 0)))
  rule(plan.count, [least], R.counts[plan.count], R.counts[plan.count] >= least)
  if (id == 'ways') {
    rule('near', [S, R.L], f.near, qtrEnough(R.near.length, R.ways.length, S) && R.ways.length > 0, slow(R.ways.filter(w => R.near.indexOf(w) < 0)))
    rule('street', [QTR.street], f.street, f.street !== null && f.street >= QTR.street, R.ways.filter(w => w.way && w.way.length > 0).sort((a, b) => a.way.street / a.way.length - b.way.street / b.way.length)
      .map(w => ({ why: 'bare', args: [qtrB(R.B[w.home]), qtrB(R.B[w.work]), qtrPart(w.way.street, w.way.length)], at: R.B[w.home], spots: w.way.spots })))
  }
  if (id == 'water') {
    let wet = R.homes.filter(h => !!h.water), most = Math.max(1, Math.ceil(R.homes.length / 2))
    rule('wet', [S, QTR.water], f.wet, qtrEnough(wet.length, R.homes.length, S) && wet.length > 0, R.homes.filter(h => !h.water).map(h => h.sun ? { why: 'sun', args: [qtrB(h.b)], at: h.sun } : { why: 'dry', args: [qtrB(h.b)], at: h.b }))
    rule('basins', [most], R.basins.length, R.basins.length <= most, R.basins.map(b => ({ why: 'basin', args: [], at: b })))
  }
  if (id == 'watch') {
    let most = Math.min(6, Math.max(2, Math.ceil(R.homes.length / 4))), known = R.homes.filter(h => h.seen || !h.dark), seen = known.filter(h => h.seen)
    rule('posts', [most, QTR.spaced], R.posts.length, R.posts.length >= most, R.close.map(c => ({ why: 'close', args: [qtrB(c[0].b), qtrB(c[1].b), qtrFar(c[0].b, c[1].b)], at: c[0].b }))
      .concat(R.idle.map(o => ({ why: 'unmanned', args: [qtrB(o.b)], at: o.b }))))
    rule('linked', [most], R.chain.length, R.chain.length >= most, R.posts.filter(o => R.chain.indexOf(o) < 0).map(o => ({ why: 'alone', args: [qtrB(o.b)], at: o.b })))
    rule('seen', [S, QTR.watch], f.seen, seen.length > 0 && qtrEnough(seen.length, known.length, S), known.filter(h => !h.seen).map(h => ({ why: 'blind', args: [qtrB(h.b)], at: h.b })))
  }
  if (id == 'smoke') {
    let bad = R.loud.filter(o => o.calm && o.calm.gap < QTR.quiet), lone = R.loud.filter(o => !o.loud || o.loud.gap > QTR.gather)
    rule('apart', [S, QTR.quiet], f.apart, R.loud.length > 0 && qtrEnough(R.loud.length - bad.length, R.loud.length, S), bad.sort((a, b) => a.calm.gap - b.calm.gap).map(o => ({ why: 'smoke', args: [qtrB(o.b), qtrB(o.calm.b), o.calm.gap], at: o.b })))
    rule('gather', [S, QTR.gather], f.gather, R.loud.length > 0 && qtrEnough(R.loud.length - lone.length, R.loud.length, S), lone.map(o => ({ why: 'lone', args: [qtrB(o.b), o.loud ? o.loud.gap : 0], at: o.b })))
    let hands = R.ways.filter(w => QTR_LOUD.indexOf(R.B[w.work].type) >= 0), late = hands.filter(w => !w.way || w.way.steps > R.L + QTR.haul)
    if (hands.length) rule('haul', [S, R.L + QTR.haul], qtrPart(hands.length - late.length, hands.length), qtrEnough(hands.length - late.length, hands.length, S), slow(late))
  }
  if (id == 'ranks') {
    let mixed = R.ranked.filter(h => h.ranks.length > 1), kinds = Object.keys(R.many), first = R.hall.length ? R.hall[0].ranks[0] : null
    rule('ranks', [2], kinds.length, kinds.length >= 2)
    rule('pure', [S], f.pure, R.ranked.length > 0 && qtrEnough(R.ranked.length - mixed.length, R.ranked.length, S), mixed.map(h => ({ why: 'mixed', args: [qtrB(h.b), { rank: h.ranks[0] }, { rank: h.ranks[1] }], at: h.b })))
    rule('beside', [S], f.beside, R.sided.length > 0 && qtrEnough(R.beside.length, R.sided.length, S), R.sided.filter(h => R.beside.indexOf(h) < 0 && h.ranks.length == 1 && h.next)
      .map(h => ({ why: 'stranger', args: [qtrB(h.b), { rank: h.ranks[0] }, qtrB(h.next.b), { rank: h.next.ranks.find(r => r != h.ranks[0]) || h.next.ranks[0] }], at: h.b })))
    let strange = R.hall.filter(h => h.ranks.length > 1 || h.ranks[0] != first)
    rule('hall', [R.hall.length], R.hall.length - strange.length, R.hall.length > 0 && !strange.length, strange.map(h => ({ why: 'hall', args: [qtrB(h.b), { rank: h.ranks.find(r => r != first) || first }, { rank: first }], at: h.b })))
  }
  // a new plan does not undo the others
  Object.keys(more.done || {}).forEach(o => {
    let main = QTR_PLANS[o].main, floor = S - QTR.hold
    if (o != id && f[main] !== null && R.counts[QTR_PLANS[o].count] >= QTR_PLANS[o].least) rule('hold', [{ plan: o }, floor], f[main], f[main] >= floor)
  })
  rule('read', [QTR.read], R.read === null ? 0 : R.read, R.read !== null && R.read >= QTR.read)
  // told even when enough was read: what is left out is neither right nor wrong
  out[out.length - 1].faults = R.out.slice(0, QTR.faults).map(b => ({ why: 'unread', args: [qtrB(b)], at: b }))
  return out
}
const qtrGauge = (id, R) => QTR_PLANS[id].gauge || (R.hall.length ? QTR_RANK_GAUGE[R.hall[0].ranks[0]] : 'order')

// Two readings side by side: [{ k, was, now, better }] for the figures that moved, and how many did not
function qtrCompare(was, now) {
  const moved = []
  let same = 0
  Object.keys(QTR_FIGS).forEach(k => {
    if (was[k] === now[k]) { if (now[k] !== null) same++; return }
    moved.push({ k: k, was: was[k], now: now[k], better: was[k] === null || now[k] === null ? 0 : (now[k] - was[k]) * QTR_FIGS[k] > 0 ? 1 : -1 })
  })
  return { moved: moved, same: same }
}

// ---------- the plan under way ----------
const qtrTown = () => ({ done: {}, base: {}, bad: {}, cur: null, last: null })
const qtrTake = (id, n) => ({ id: id, n: n, first: null, kept: null, stage: 'design', sec: 0, players: {}, log: [], tries: 0 })
function qtrStage(t, stage) {
  const order = QTR_STEPS.concat(['done'])
  if (order.indexOf(stage) <= order.indexOf(t.stage)) return
  t.log.push({ step: t.stage, sec: Math.round(t.sec), min: QTR_PLANS[t.id].min[QTR_STEPS.indexOf(t.stage)], players: t.players })
  t.stage = stage
  t.sec = 0
  t.players = {}
}
// Who is paid, and how much each: once for a plan and a town, a team, a player. Leaving the team or founding again gives nothing more.
// paid: [{ id, key, team, who }]. here: the uuids of the managers online.
function qtrShares(paid, id, key, team, here, sum) {
  const old = paid.filter(x => x.id == id)
  if (!here.length || old.some(x => x.key == key || x.team == team)) return { who: [], each: 0 }
  return { who: here.filter(u => !old.some(x => x.who.indexOf(u) >= 0)), each: Math.floor(sum / here.length) }
}
