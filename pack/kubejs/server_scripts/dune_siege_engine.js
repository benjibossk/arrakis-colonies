// The siege of a strongpoint: its rules, without a single game call (tested by tools/test_siege.js).
// docs/LIVING_STORY.md, section 6.14. The game side is in dune_siege.js, which is read before this file:
// it only uses these names inside its functions.
//
// The ground is a square of SGE_WIDE columns: the plot in the middle, a margin around it where the army gathers.
// low[i] is the height of the feet on the bare ground of column i, mine[i] the player's blocks above it: { y: 1 }, or 2
// for what is one and a half blocks high (nobody stands on it nor steps over it).

const SGE_PLOT = 32, SGE_EDGE = 12, SGE_WIDE = SGE_PLOT + 2 * SGE_EDGE, SGE_HEART = SGE_WIDE / 2
const SGE_KEEP_OFF = 250             // blocks from a colony, a base, an outpost
const SGE_SLOPE = 8                  // the most the ground may rise from one end to the other
const SGE_BLOCKS = 1200, SGE_TALL = 16
const SGE_FOES = 24, SGE_POSTS = 12, SGE_BASE = 10
const SGE_PACE = 4                   // changes of a block in one second, at most, whatever the script is doing
const SGE_LEASE = 60, SGE_HIRE = 8   // solari
const SGE_PAY = 100, SGE_PAY_AGAIN = 20
const SGE_TIME = 300                 // seconds of one assault
const SGE_TAKE = 15, SGE_NEAR = 4    // seconds the heart must be held by the enemy, blocks around it
const SGE_ALONE = 60                 // seconds without a single player before an assault is called off
const SGE_COVER = 90                 // seconds the riflemen shoot from the edge of the plot
const SGE_SQUAD = 6
const SGE_CHARGES = 3, SGE_WORK = 5, SGE_SAPPERS = 4
const SGE_DIG = 1                    // what a cell to open is worth in steps: little, sappers go straight
// A soldier does not find a road of more than 28 steps by himself (follow range of Soldier.java): his place is set
// SGE_LEAD steps ahead and moved on before he gets there. A man who arrives at a place in between stops there
const SGE_LEAD = 22, SGE_RENEW = 9, SGE_STUCK = 5
// A man who gains less than 2 steps of his road in SGE_STALL seconds is sent to a place SGE_WAYPOINT steps ahead
const SGE_STALL = 8, SGE_WAYPOINT = 6
// A rifleman who marches stops as long as he sees a guard: after SGE_STALL seconds he runs SGE_BOUND steps without shooting
const SGE_BOUND = 12
const SGE_THINK = 20                 // milliseconds of one tick spent on a road looked for again
const SGE_DOCTRINES = ['mass', 'sappers']
const SGE_SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]] // north, east, south, west: where the army comes from
const SGE_SIDE_NAMES = ['n', 'e', 's', 'w']
const SGE_DESIGNS = ['open', 'gate', 'winding', 'thick', 'keep']

const sgeAt = (x, z) => z * SGE_WIDE + x
const sgeInPlot = (x, z) => x >= SGE_EDGE && z >= SGE_EDGE && x < SGE_EDGE + SGE_PLOT && z < SGE_EDGE + SGE_PLOT
const sgeInHeart = (x, z) => Math.abs(x - SGE_HEART) <= 1 && Math.abs(z - SGE_HEART) <= 1
const sgeSteps = (x, z) => Math.hypot(x - SGE_HEART - 0.5, z - SGE_HEART - 0.5)

// ---------- the bargain ----------
const sgeFoeHouse = house => house == 'harkonnen' ? 'atreides' : 'harkonnen'
const sgeNextDoctrine = last => last == 'mass' ? 'sappers' : 'mass'
// waves: the multiplier of frontScale, diff: that of FRONT_DIFFICULTY
const sgeCount = (waves, diff) => Math.max(4, Math.min(SGE_FOES, Math.round(SGE_BASE * waves * diff)))
// The army: types of soldiers, the sappers first
function sgeArmy(house, n, doctrine) {
  let out = [], shoot = house == 'harkonnen' ? 4 : 0 // the Atreides of the pack have no rifleman
  for (let i = 0; i < n; i++) {
    let sap = doctrine == 'sappers' && i < SGE_SAPPERS
    let gun = !sap && shoot > 0 && i % shoot == shoot - 1
    out.push({ type: house + (gun ? '_rifleman' : '_trooper'), gun: gun, sap: sap, squad: Math.floor(i / SGE_SQUAD) })
  }
  return out
}
// What a player may set down. at: { x, y, z } on the square, low: the ground there, n: blocks already standing.
// Returns the reason of a refusal, or ''
function sgeRefuse(phase, at, low, n) {
  if (phase != 'build') return 'phase'
  if (!sgeInPlot(at.x, at.z)) return 'outside'
  if (sgeInHeart(at.x, at.z)) return 'heart'
  if (at.y < low) return 'under'
  if (at.y >= low + SGE_TALL) return 'high'
  if (n >= SGE_BLOCKS) return 'many'
  return ''
}
// Plain building blocks only: nothing that falls, opens, burns away, holds a thing or hangs on its neighbour
const SGE_NOT = /(door|_bed$|gate|leaves|ice$|powder|gravel|(^|:)(red_|quick)?sand$|suspicious|tnt|piston|ladder|carpet|button|pressure_plate|sign|torch|lantern|rail|chain|vine|scaffold|sapling|bush|grass$|fern|flower|mushroom|cactus|cane|bamboo|coral|candle|banner|head$|skull|_pot$|potted|snow|fire|slime|honey|redstone|repeater|comparator|lever|hook|string|web|anvil|spawner|portal|command|barrier|bedrock|observer|dispenser|dropper|hopper|chest|barrel|shulker|egg$|drill|deployer|contraption|cauldron|dripstone$|sponge|jigsaw|structure|light$|concrete_powder)/
const sgeAllowed = (id, solid, holds) => solid && !holds && !SGE_NOT.test(id)
const sgeTallKind = id => /(fence|_wall$)/.test(id) ? 2 : 1

// ---------- the ground as a man walks it ----------
function sgeMap(low, blocks) {
  let mine = []
  for (let i = 0; i < low.length; i++) mine.push(null)
  // blocks: [x, y, z, kind]
  blocks.forEach(b => {
    let i = sgeAt(b[0], b[2])
    if (!mine[i]) mine[i] = {}
    mine[i][b[1]] = b[3] || 1
  })
  let base = 1e9
  low.forEach(y => { if (y < base) base = y })
  return { low: low, mine: mine, base: base - 1 }
}
const sgeFull = (m, i, y) => y < m.low[i] || (!!m.mine[i] && m.mine[i][y] !== undefined)
// a man can have his feet there
function sgeStand(m, i, y) {
  if (sgeFull(m, i, y) || sgeFull(m, i, y + 1)) return false
  return y == m.low[i] || (!!m.mine[i] && m.mine[i][y - 1] == 1)
}
// a man could have his feet there once the player's blocks in his way are gone: how many of them, 0 when none, -1 when he never could
function sgeDug(m, i, y) {
  if (y < m.low[i]) return -1
  if (y > m.low[i] && !(m.mine[i] && m.mine[i][y - 1] == 1)) return -1
  return (sgeFull(m, i, y) ? 1 : 0) + (sgeFull(m, i, y + 1) ? 1 : 0)
}
const sgeKey = (m, i, y) => i * 64 + y - m.base
const sgeOf = (m, k) => ({ x: Math.floor(k / 64) % SGE_WIDE, z: Math.floor(k / 64 / SGE_WIDE), y: k % 64 + m.base })
// The four columns beside column i
function sgeBeside(i) {
  let x = i % SGE_WIDE, out = []
  if (x > 0) out.push(i - 1)
  if (x < SGE_WIDE - 1) out.push(i + 1)
  if (i >= SGE_WIDE) out.push(i - SGE_WIDE)
  if (i < SGE_WIDE * (SGE_WIDE - 1)) out.push(i + SGE_WIDE)
  return out
}
// Can a man go from (a, ya) to (b, yb), one block up, three down
function sgeStep(m, a, ya, b, yb) {
  if (yb - ya > 1 || ya - yb > 3) return false
  if (yb > ya) return !sgeFull(m, a, ya + 2)
  for (let y = yb + 2; y <= ya + 1; y++) if (sgeFull(m, b, y)) return false
  return true
}
// The way to a goal from everywhere: cost and next step of each place a man can stand. dig: cells may be opened, at SGE_DIG each. most: no farther than that
function sgeField(m, goal, dig, most) {
  let job = sgeSearch(m, goal, dig, most)
  sgeSearchOn(job)
  return job.field
}
// The same, in pieces: a whole field takes too long for one tick of the server
function sgeSearch(m, goal, dig, most) {
  let cost = {}, start = sgeKey(m, sgeAt(goal.x, goal.z), goal.y)
  cost[start] = 0
  return { field: { map: m, cost: cost, next: {}, open: {}, goal: start }, rings: [[start]], dig: dig, most: most, d: 0, q: 0, n: 0 }
}
// Goes on while goOn() says so (asked every 32 places; without it, to the end). True when the field is done
function sgeSearchOn(job, goOn) {
  let m = job.field.map, cost = job.field.cost, next = job.field.next, open = job.field.open, rings = job.rings, dig = job.dig
  for (; job.d < rings.length && !(job.most && job.d > job.most); job.d++, job.q = 0) {
    let d = job.d, ring = rings[d]
    if (!ring) continue
    for (; job.q < ring.length; job.q++) {
      if (goOn && ++job.n % 32 == 0 && !goOn()) return false
      let k = ring[job.q]
      if (cost[k] != d) continue
      let b = Math.floor(k / 64), yb = k % 64 + m.base, more = open[k] ? SGE_DIG : 0
      sgeBeside(b).forEach(a => {
        // bare ground has one place to stand on: most of the square
        let bare = !m.mine[a], from = bare ? m.low[a] : Math.max(m.low[a], yb - 1), to = bare ? from : yb + 3
        if (from < yb - 1 || from > yb + 3) return
        for (let ya = from; ya <= to; ya++) {
          let dug = 0
          if (!sgeStand(m, a, ya)) {
            if (!dig) continue
            dug = sgeDug(m, a, ya)
            if (dug < 1) continue
          }
          // a cell to open is entered and left on the level
          if ((dug || more) ? ya != yb : !sgeStep(m, a, ya, b, yb)) continue
          let ka = sgeKey(m, a, ya), c = d + 1 + more
          if (cost[ka] !== undefined && cost[ka] <= c) continue
          cost[ka] = c
          next[ka] = k
          open[ka] = dug > 0
          while (rings.length <= c) rings.push(null)
          if (!rings[c]) rings[c] = []
          rings[c].push(ka)
        }
      })
    }
  }
  return true
}
// The place of the field where somebody at (x, y, z) is, or -1
function sgeNode(f, x, y, z) {
  let m = f.map, bx = Math.floor(x), bz = Math.floor(z), best = -1, far = 1e9
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    let cx = bx + dx, cz = bz + dz
    if (cx < 0 || cz < 0 || cx >= SGE_WIDE || cz >= SGE_WIDE) continue
    for (let cy = Math.floor(y) - 1; cy <= Math.floor(y) + 2; cy++) {
      let k = sgeKey(m, sgeAt(cx, cz), cy)
      if (cy <= m.base || f.cost[k] === undefined || f.open[k]) continue
      let off = Math.hypot(cx + 0.5 - x, cz + 0.5 - z) + Math.abs(cy - y) * 1.5
      if (off < far) { far = off; best = k }
    }
  }
  return best
}
// The road from there to the goal, the place itself first
function sgeRoad(f, k) {
  let out = []
  while (k !== undefined && out.length < 4000) {
    out.push(k)
    if (k == f.goal) break
    k = f.next[k]
  }
  return out
}
const sgeHeartOf = low => ({ x: SGE_HEART, z: SGE_HEART, y: low[sgeAt(SGE_HEART, SGE_HEART)] })
// Where the army gathers: on its side of the margin, the place nearest the heart by foot. null: no way in at all.
// A closed box is never attacked: measured in game, on foot nobody passes a closed wall
// f: the field on foot; for sappers the one that opens walls, since they go straight
function sgeMuster(f, side) {
  let v = SGE_SIDES[side], best = -1, m = f.map
  for (let t = 6; t < SGE_WIDE - 6; t++) {
    let x = v[0] ? (v[0] < 0 ? 3 : SGE_WIDE - 4) : t, z = v[1] ? (v[1] < 0 ? 3 : SGE_WIDE - 4) : t
    let k = sgeKey(m, sgeAt(x, z), m.low[sgeAt(x, z)])
    if (f.cost[k] === undefined || f.open[k]) continue
    // among equals, the one in the middle
    let c = f.cost[k] + Math.abs(t - SGE_HEART) / 100
    if (best < 0 || c < best.c) best = { k: k, c: c }
  }
  return best < 0 ? null : Object.assign(sgeOf(m, best.k), { steps: f.cost[best.k] })
}
// n places around the muster, all on foot with it
function sgeRanks(f, at, n) {
  let k0 = sgeKey(f.map, sgeAt(at.x, at.z), at.y), seen = {}, list = [k0], out = []
  seen[k0] = true
  for (let q = 0; q < list.length && out.length < n; q++) {
    let c = sgeOf(f.map, list[q])
    if (!sgeInPlot(c.x, c.z)) out.push(c)
    sgeBeside(sgeAt(c.x, c.z)).forEach(b => {
      for (let y = c.y - 1; y <= c.y + 1; y++) {
        let k = sgeKey(f.map, b, y)
        if (f.cost[k] === undefined || f.open[k] || seen[k]) continue
        seen[k] = true
        list.push(k)
      }
    })
  }
  return out
}

// ---------- the assault ----------
// run: what is known of the assault, in one plain object that can be written down. No clock of its own: `t` counts the seconds
function sgeBegin(doctrine, side, muster) {
  return { doctrine: doctrine, side: side, at: { x: muster.x, y: muster.y, z: muster.z }, t: 0, charges: doctrine == 'sappers' ? SGE_CHARGES : 0, work: 0, front: null,
    hold: 0, alone: 0, gen: 0, breaches: [], came: {}, seen: [0, 0, 0, 0], dead: 0, used: {}, lost: [], steps: 0 }
}
// The road of the moment. Sappers alive with charges: straight on, up to the first wall; otherwise the way on foot.
// Called at the start, after each breach, and when the last sapper falls
function sgePlan(run, m) { return sgePlanOn(sgePlanner(run, m), run) }
// known: { walk, dig }, fields of this very map that are already worked out. No sapper works until the plan is made
function sgePlanner(run, m, known) {
  run.front = null
  return { m: m, walk: known && known.walk || null, dig: known && known.dig || null, face: null, search: null }
}
// The plan, or null when goOn() has said stop before the end
function sgePlanOn(job, run, goOn) {
  let m = job.m, heart = sgeHeartOf(m.low)
  const field = (goal, dig) => {
    if (!job.search) job.search = sgeSearch(m, goal, dig)
    if (!sgeSearchOn(job.search, goOn)) return null
    let out = job.search.field
    job.search = null
    return out
  }
  if (!job.walk) job.walk = field(heart, false)
  if (!job.walk) return null
  if (run.charges > 0 && !job.face) {
    if (!job.dig) job.dig = field(heart, true)
    if (!job.dig) return null
    let dig = job.dig, road = sgeRoad(dig, sgeNode(dig, run.at.x + 0.5, run.at.y, run.at.z + 0.5))
    let hit = road.findIndex(k => dig.open[k])
    if (hit > 0) job.face = { at: sgeOf(m, road[hit - 1]), cell: sgeOf(m, road[hit]) }
  }
  if (!job.face) return { walk: job.walk, field: job.walk, toHeart: true }
  let out = field(job.face.at, false), f = job.face.at, c = job.face.cell
  if (!out) return null
  run.front = { x: f.x, y: f.y, z: f.z, cell: [c.x, c.y, c.z] }
  return { walk: job.walk, field: out, toHeart: false }
}
// The blocks a charge takes away: those of the player in one hole, 1 wide and 2 high, and nothing else
function sgeBlast(m, cell) {
  let i = sgeAt(cell[0], cell[2]), out = []
  for (let y = cell[1]; y <= cell[1] + 1; y++) if (m.mine[i] && m.mine[i][y] !== undefined) out.push([cell[0], y, cell[2]])
  return out
}
// One second of the sappers' work. men: the living, { x, y, z, sap }. Returns the blocks that go, or null
function sgeSap(run, m, men) {
  if (!run.front || run.charges < 1) return null
  let f = run.front
  if (!men.some(a => a.sap && Math.abs(a.y - f.y) < 2 && Math.hypot(a.x - f.x - 0.5, a.z - f.z - 0.5) < 2.5)) return null
  if (++run.work < SGE_WORK) return null
  run.work = 0
  run.charges--
  run.at = { x: f.x, y: f.y, z: f.z } // the next road starts from here
  run.breaches.push(f.cell.slice())
  run.gen++
  return sgeBlast(m, f.cell)
}
// Who is sent on, and where: at most one man of each squad in one second, never a new order to everybody at once.
// men: { id, squad, gun, x, y, z, to, gen, last, lx, lz, still, best, gained, short }; the fields after z are kept by this function.
// Who moves every second may still get nowhere (to and fro under a wall): what counts is the road gained over SGE_STALL seconds
function sgeOrders(run, plan, men) {
  let squads = {}, out = []
  men.forEach(a => {
    a.still = a.lx !== undefined && Math.hypot(a.x - a.lx, a.z - a.lz) < 0.7 ? (a.still || 0) + 1 : 0
    a.lx = a.x
    a.lz = a.z
    let left = a.to ? Math.hypot(a.x - a.to[0] - 0.5, a.z - a.to[2] - 0.5) : 0, rank = 0
    if (a.waits && run.t < SGE_COVER) return // a rifleman at his place
    let k = sgeNode(plan.field, a.x, a.y, a.z), cost = k < 0 ? undefined : plan.field.cost[k]
    if (a.gained === undefined || a.gen != run.gen || (cost !== undefined && !(cost > a.best - 2))) { a.best = cost; a.gained = run.t }
    let stalled = !!a.to && left > 3 && run.t - a.gained >= SGE_STALL
    if (!a.to || a.waits) rank = 4
    else if (a.gen != run.gen) rank = 3
    // before the next: his place may be close by, behind a wall, and he would be sent there every second
    else if (stalled) rank = 2.5
    else if (!a.end && left < (a.short ? 2.5 : SGE_RENEW)) rank = 2
    else if (a.still >= SGE_STUCK && left > 3) rank = 1
    if (!rank) return
    let best = squads[a.squad], since = run.t - (a.last === undefined ? -100 : a.last)
    if (!best || rank > best.rank || (rank == best.rank && since > best.since)) squads[a.squad] = { a: a, rank: rank, since: since, stalled: stalled }
  })
  Object.keys(squads).forEach(q => {
    let a = squads[q].a, f = plan.field, k = sgeNode(f, a.x, a.y, a.z)
    a.last = run.t
    a.still = 0
    if (k < 0) return
    // no nearer after a run either: the road itself is the trouble, a place close by as for the others
    a.push = !!a.gun && squads[q].stalled && !a.push
    a.short = squads[q].stalled
    // being sent on is no gain: only a stalled man starts to count again
    if (squads[q].stalled) { a.best = f.cost[k]; a.gained = run.t }
    let road = sgeRoad(f, k), n = Math.min(a.push ? SGE_BOUND : a.short ? SGE_WAYPOINT : SGE_LEAD, road.length - 1)
    a.end = n == road.length - 1
    a.waits = false
    if (a.gun && run.t < SGE_COVER) {
      // the riflemen stop where the road enters the plot and shoot from there
      let edge = road.findIndex(c => { let p = sgeOf(f.map, c); return sgeInPlot(p.x, p.z) })
      if (edge >= 0 && edge <= n) { n = edge; a.end = true; a.waits = true }
    }
    let to = sgeOf(f.map, road[n])
    let same = squads[q].rank == 2 && a.to[0] == to.x && a.to[1] == to.y && a.to[2] == to.z
    a.to = [to.x, to.y, to.z]
    a.gen = run.gen
    if (same) return // he goes there already: an order makes him stop and look again
    out.push({ id: a.id, to: a.to, order: a.waits ? 'hold' : a.short && a.gun ? 'push' : 'march' })
  })
  return out
}
// The passages of the road: cells held between two of the player's blocks, or a hole of the sappers
function sgeGaps(m, field, from) {
  let k = sgeNode(field, from.x + 0.5, from.y, from.z + 0.5)
  if (k < 0) return []
  return sgeRoad(field, k).map(c => sgeOf(m, c)).filter(p => {
    let has = (x, z) => x >= 0 && z >= 0 && x < SGE_WIDE && z < SGE_WIDE && !!m.mine[sgeAt(x, z)] && m.mine[sgeAt(x, z)][p.y] !== undefined
    return (has(p.x - 1, p.z) && has(p.x + 1, p.z)) || (has(p.x, p.z - 1) && has(p.x, p.z + 1))
  })
}
// The side of the heart a point is on: 0 north, 1 east, 2 south, 3 west
function sgeSide(x, z) {
  let dx = x - SGE_HEART - 0.5, dz = z - SGE_HEART - 0.5
  return Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : (dz > 0 ? 2 : 0)
}
// One second of the fight, once everybody has moved. men: the living enemies, guards: the defenders alive (soldiers and
// players) as { x, z }. Returns '' or 'taken', 'held', 'time'
function sgeSecond(run, men, guards, gaps) {
  run.t++
  men.forEach(a => {
    if (sgeInPlot(Math.floor(a.x), Math.floor(a.z))) run.seen[sgeSide(a.x, a.z)]++
    // by where he last passed: a hole, a passage, or open ground
    let hole = run.breaches.some(b => Math.hypot(b[0] + 0.5 - a.x, b[2] + 0.5 - a.z) < 1.2)
    let gap = !hole && gaps.some(b => Math.hypot(b.x + 0.5 - a.x, b.z + 0.5 - a.z) < 1.2)
    if (hole || gap) a.via = (hole ? 'hole' : 'gap') + ':' + sgeSide(a.x, a.z)
    if (!a.in && sgeSteps(a.x, a.z) < SGE_NEAR + 1) {
      a.in = true
      let how = a.via || 'open:' + sgeSide(a.x, a.z)
      run.came[how] = (run.came[how] || 0) + 1
    }
  })
  let near = list => list.filter(a => sgeSteps(a.x, a.z) <= SGE_NEAR).length
  let foes = near(men)
  if (foes > 0 && foes > near(guards)) run.hold++
  if (run.hold >= SGE_TAKE) return 'taken'
  if (!men.length) return 'held'
  return run.t >= SGE_TIME ? 'time' : ''
}
// What the player reads afterwards. blocks: the list before the assault [x, y, z], posts: how many
function sgeReport(run, end, blocks, posts, left) {
  let walls = [0, 0, 0, 0], idle = []
  blocks.forEach(b => { walls[sgeSide(b[0] + 0.5, b[2] + 0.5)]++ })
  for (let i = 0; i < 4; i++) if (walls[i] > 0 && !run.seen[i]) idle.push([i, walls[i]])
  let unused = []
  for (let i = 0; i < posts; i++) if (!run.used[i]) unused.push(i)
  return { end: end, doctrine: run.doctrine, side: run.side, t: run.t, dead: run.dead, left: left, came: run.came, breaches: run.breaches.map(b => sgeSide(b[0] + 0.5, b[2] + 0.5)),
    walls: walls, idle: idle, unused: unused, posts: posts, lost: run.lost.length, charges: run.charges, steps: run.steps }
}

// ---------- the bill ----------
// count: { block: how many were found standing or were broken by the army }
function sgeOwed(count, half) {
  let out = {}
  Object.keys(count).forEach(id => { if (count[id] > 0) out[id] = half ? Math.ceil(count[id] / 2) : count[id] })
  return out
}
const sgeReward = again => again ? SGE_PAY_AGAIN : SGE_PAY

// ---------- the reference defences ----------
// For the tests and for the trial command. side: where the army comes from. Returns { cells: [[x, z, high]], posts: [[x, z, up]] }
// on the square; drawn for an army from the north, then turned. A wall two blocks high stops a man on foot, and the
// riflemen on a higher one see over it
const SGE_DRAWN = {
  open: { rings: [], up: 0, posts: [[-5, -4], [5, -4], [-5, 4], [5, 4], [0, -6], [0, 6], [-7, 0], [7, 0], [-3, -7], [3, -7], [-7, -3], [7, -3]] },
  gate: { rings: [[8, 1, 3, 'n']], posts: [[-3, -8], [3, -8], [-7, -8], [7, -8], [-8, 0], [8, 0], [-4, 8], [4, 8], [-5, -8], [5, -8], [-8, -4], [8, -4]] },
  winding: { rings: [[14, 1, 2, 's'], [7, 1, 3, 'n']], posts: [[-4, -7], [4, -7], [-7, -5], [7, -5], [-7, -1], [7, -1], [-7, 3], [7, 3], [-7, 7], [7, 7], [-3, 7], [3, 7]] },
  thick: { rings: [[9, 4, 3, 'e']], posts: [[-3, -8], [3, -8], [-7, -8], [7, -8], [8, 3], [8, -3], [-8, 0], [0, 8], [0, -8], [8, -6], [6, 3], [6, -3]] },
  keep: { rings: [[14, 2, 2, 's'], [10, 1, 2, 'n'], [6, 2, 3, 's']], posts: [[-3, -6], [3, -6], [-6, -6], [6, -6], [-6, -2], [6, -2], [-6, 2], [6, 2], [-6, 6], [6, 6], [-3, 6], [3, 6]] }
}
function sgeDesign(id, side) {
  let cells = {}, c = SGE_HEART, plan = SGE_DRAWN[id]
  // [radius, thickness, height, side of its one gate]
  plan.rings.forEach(q => {
    let r = q[0], g = q[3]
    for (let z = c - r; z <= c + r; z++) for (let x = c - r; x <= c + r; x++) {
      let way = g == 'n' ? x == c && z < c : g == 's' ? x == c && z > c : z == c && x > c
      if (!way && Math.max(Math.abs(x - c), Math.abs(z - c)) > r - q[1]) cells[x + ',' + z] = [x, z, q[2]]
    }
  })
  let up = plan.up === undefined ? 3 : plan.up, posts = plan.posts.map(p => [c + p[0], c + p[1], up])
  if (up) posts.forEach(p => { cells[p[0] + ',' + p[1]] = p })
  // a quarter turn takes north to east
  const turn = p => {
    let x = p[0], z = p[1]
    for (let i = 0; i < side; i++) { let t = x; x = 2 * c - z; z = t }
    return [x, z, p[2]]
  }
  return { cells: Object.keys(cells).map(k => turn(cells[k])), posts: posts.map(turn) }
}
