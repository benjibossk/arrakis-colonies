// The siege of a strongpoint, the rest of its rules, without a single game call (tested by tools/test_siege.js): the order
// of the doctrines, the waves, the guns, the knives, the blockade, the landing, and the one fact an explorer can find.
// Read after dune_siege_engine.js, whose names it uses.

const SGE_HOST = 1.8                 // the three waves together, against the single band of before: never more than SGE_FOES
const SGE_BURST = 6                  // soldiers called in one tick
const SGE_WAVE = 45                  // seconds between two waves; sooner when nobody of the last one is left
const SGE_CREW = 2, SGE_SHELLS = 24, SGE_RELOAD = 5, SGE_SPLASH = 2.5, SGE_SHELL_HURT = 8
const SGE_KNIVES = 4, SGE_CLIMB = 3, SGE_WATCH = 7 // seconds to go over a wall, blocks a guard watches
const SGE_AIRBORNE = 6, SGE_FLIGHT = 35, SGE_DROP_CLEAR = 4
const SGE_BURN = 30, SGE_REACH_STORE = 2.5
const SGE_STORE_AT = [[SGE_HEART - 12, SGE_HEART], [SGE_HEART + 12, SGE_HEART]] // water, food: until the player moves them
const SGE_STORES = ['water', 'food']
const SGE_SCOUT_FAR = 110, SGE_SCOUT_WIDE = 40, SGE_FOUND = 8

const sgeHost = n => Math.min(SGE_FOES, Math.round(n * SGE_HOST))
// The first assaults come with fewer men, each place held brings more: mine as in sgeNextDoctrine
const SGE_GREEN = 0.6, SGE_HARDER = 0.1
// They count the guards before they come: below this many men for one guard, the guards alone hold bare ground
const SGE_MATCH = 1.8
const sgeHeld = mine => SGE_DOCTRINES.filter(d => !!(mine || {})['held_' + d]).length
const sgeMen = (n, mine, guards) => Math.max(6, Math.round(sgeHost(n) * Math.min(1, SGE_GREEN + SGE_HARDER * sgeHeld(mine))), Math.min(SGE_FOES, Math.round((guards || 0) * SGE_MATCH)))
const sgeName = doctrine => doctrine.indexOf('+') < 0 ? doctrine : 'mixed'

// ---------- which one comes ----------
// mine: what is written of this player, { held_<doctrine>, lost_<doctrine>, done }. null: the holder of seven has no eighth
function sgeNextDoctrine(mine) {
  let p = mine || {}
  if (p.done) return null
  let next = SGE_DOCTRINES.filter(d => !p['held_' + d])[0]
  if (next) return next
  // the last siege: the two that took the place most often; never the plain mass
  let two = SGE_DOCTRINES.slice(1).map((d, i) => ({ d: d, i: i, n: p['lost_' + d] || 0 })).sort((a, b) => b.n - a.n || b.i - a.i).slice(0, 2)
  return two.sort((a, b) => a.i - b.i).map(q => q.d).join('+')
}
// What nobody is told: drawn from the number of the plot, so that it stays the same after a restart
function sgeSecret(num, side) {
  const roll = (k, n) => Math.floor(num / k) % n
  return { lane: roll(1, 3) - 1, knife: (side + 1 + roll(3, 3)) % 4, first: roll(9, 2), quad: roll(18, 4), charges: 2 + roll(72, 3) }
}
// Where the fact is to be found: far out on the side the army comes from. Offsets from the middle of the square
function sgeScoutAt(side, num) {
  let v = SGE_SIDES[side], w = (Math.floor(num / 7) % (2 * SGE_SCOUT_WIDE + 1)) - SGE_SCOUT_WIDE
  return { x: v[0] * SGE_SCOUT_FAR + (v[0] ? 0 : w), z: v[1] * SGE_SCOUT_FAR + (v[1] ? 0 : w) }
}

// ---------- the waves ----------
// reserve: the men not come yet. Returns those who come at this second, taken out of the reserve
function sgeComing(run, reserve, alive) {
  let out = []
  if (run.wave < 2 && (run.t >= SGE_WAVE * (run.wave + 1) || (!alive && run.t > 2))) run.wave++
  for (let i = reserve.length - 1; i >= 0; i--) {
    let a = reserve[i]
    if (a.air ? run.t >= SGE_FLIGHT || (!alive && run.wave >= 2 && run.t > 2) : a.wave <= run.wave) out.unshift(reserve.splice(i, 1)[0])
  }
  run.left = reserve.length
  return out
}

// ---------- the guns ----------
// Where a crew stands: along their side of the margin, to the left, the middle or the right of the gathering
function sgeGunPost(f, muster, side, lane, i) {
  let across = SGE_SIDES[side][0] ? [0, 1] : [1, 0]
  for (let back = 0; back < 8; back++) {
    let t = lane * (11 - back) + i * 2 - 1
    let x = muster.x + across[0] * t, z = muster.z + across[1] * t
    if (x < 0 || z < 0 || x >= SGE_WIDE || z >= SGE_WIDE || sgeInPlot(x, z)) continue
    let y = f.map.low[sgeAt(x, z)]
    if (f.cost[sgeKey(f.map, sgeAt(x, z), y)] !== undefined) return { x: x, y: y, z: z }
  }
  return muster
}
// One second of the guns. A shell takes the two blocks of one column: the first wall on the straight road. It never takes
// anything but the player's blocks. Returns { cells, at } or null
function sgeShell(run, m, men) {
  if (run.shells < 1) return null
  if (!men.some(a => a.crew)) { run.shells = 0; run.crews = 1; return null }
  if (run.t % SGE_RELOAD || !run.aim) return null
  let at = run.aim, cells = sgeBlast(m, at)
  if (!cells.length) return null
  run.shells--
  run.fired++
  run.broke += cells.length
  run.aim = null // until the road has been looked for again
  run.breaches.push(at.slice())
  run.gen++
  return { cells: cells, at: at }
}

// ---------- the knives ----------
const sgeWatched = (guards, x, z) => guards.some(g => Math.hypot(g.x - x, g.z - z) <= SGE_WATCH)
// One second of the knives at the foot of a wall. Nobody watching: over it after SGE_CLIMB seconds. Watched: found out, he
// goes by the road like the others. Returns [{ id, to: {x, y, z} }]
function sgeClimb(run, m, dig, men, guards) {
  let out = []
  if (!dig) return out
  men.forEach(a => {
    if (!a.knife) return
    let k = sgeNode(dig, a.x, a.y, a.z)
    if (k < 0) return
    let road = sgeRoad(dig, k).slice(0, 14), wall = road.findIndex(c => dig.open[c])
    if (wall < 0 || wall > 2) { a.climb = 0; return }
    let after = -1
    for (let i = wall + 1; i < road.length; i++) if (!dig.open[road[i]]) { after = i; break }
    if (after < 0) return
    let to = sgeOf(m, road[after])
    if (sgeWatched(guards, a.x, a.z) || sgeWatched(guards, to.x + 0.5, to.z + 0.5)) { a.knife = false; a.to = null; a.climb = 0; return }
    if ((a.climb = (a.climb || 0) + 1) < SGE_CLIMB) return
    a.climb = 0
    a.to = null
    a.via = 'over:' + sgeSide(a.x, a.z)
    out.push({ id: a.id, to: to })
  })
  return out
}

// ---------- the landing ----------
// n places inside the plot under an open sky, away from the guards, in the quarter drawn (0 north-east, then clockwise).
// Fewer than n, or none, when the player has left no room: the others come on foot
function sgeLanding(m, guards, quad, n) {
  let out = []
  const corner = [[1, -1], [1, 1], [-1, 1], [-1, -1]][quad]
  for (let z = SGE_EDGE + 1; z < SGE_EDGE + SGE_PLOT - 1; z++) for (let x = SGE_EDGE + 1; x < SGE_EDGE + SGE_PLOT - 1; x++) {
    let i = sgeAt(x, z), far = sgeSteps(x + 0.5, z + 0.5)
    if (m.mine[i] || far < 6 || far > 14) continue
    let near = guards.reduce((d, g) => Math.min(d, Math.hypot(g.x - x - 0.5, g.z - z - 0.5)), 40)
    if (near <= SGE_DROP_CLEAR) continue
    let here = (x - SGE_HEART) * corner[0] >= 0 && (z - SGE_HEART) * corner[1] >= 0
    out.push({ x: x, y: m.low[i], z: z, score: (here ? 100 : 0) + near })
  }
  out.sort((a, b) => b.score - a.score)
  // one thopter load: close to the first place found
  if (!out.length) return out
  let first = out[0]
  return out.filter(c => Math.hypot(c.x - first.x, c.z - first.z) <= 5).slice(0, n)
}
