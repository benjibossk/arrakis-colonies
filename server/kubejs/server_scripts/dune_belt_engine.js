// The planted belt, pure rules: the balance of water, wind and sand of one plot, judged lane by lane. No game call
// here (tools/test_belt.js). The wiki says Pardot Kynes began the green with a poverty grass, then shrubs and more,
// and caught water in windtraps; the lanes, the numbers and the five grounds are our own.
// The plot is BLT.lanes lanes of BLT.len columns. u grows downwind, v is the lane. A column is
// {h: height of the ground, p: '' | 'grass' | 'bush' | 'tree', c: '' | 'open' | 'covered', t: windtrap}
const BLT = { len: 16, lanes: 8, reach: 3, trap: 40, open: 6, covered: 1, bush: 2, tree: 4, near: 3 }
// sand: the push of the sand at the windward edge; wind: columns sheltered behind one block of height;
// evap: how fast the sun drinks the channel; trap: water of one windtrap; closed: no open water at all
const BLT_KINDS = {
  dune: { sand: 5, wind: 4, evap: 1, trap: 40 },
  hollow: { sand: 3, wind: 5, evap: 3, trap: 40 },
  basin: { sand: 2, wind: 4, evap: 1, trap: 32 },
  corridor: { sand: 6, wind: 2, evap: 2, trap: 40 },
  sietch: { sand: 3, wind: 4, evap: 2, trap: 40, closed: true }
}
const BLT_NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1]]

// A channel column does not change the relief: the ditch or its lid is not a wall
function bltHeights(lane) {
  let out = [], last = null
  lane.forEach(c => { if (!c.c) last = c.h; out.push(c.c ? last : c.h) })
  let first = out.filter(h => h !== null)[0]
  return out.map(h => h === null ? (first === undefined ? 0 : first) : h)
}

// The water: each windtrap feeds the channel columns that touch it, one after the other
function bltWater(kind, grid) {
  let K = BLT_KINDS[kind], dist = {}, queue = [], traps = 0
  grid.forEach((lane, v) => lane.forEach((c, u) => {
    if (!c.t) return
    let fed = false
    BLT_NEXT.forEach(d => {
      let n = grid[v + d[1]] && grid[v + d[1]][u + d[0]]
      if (!n || !n.c) return
      fed = true
      let k = (v + d[1]) + ':' + (u + d[0])
      if (dist[k] === undefined) { dist[k] = 1; queue.push([v + d[1], u + d[0]]) }
    })
    if (fed) traps++
  }))
  for (let i = 0; i < queue.length; i++) {
    let v = queue[i][0], u = queue[i][1]
    BLT_NEXT.forEach(d => {
      let n = grid[v + d[1]] && grid[v + d[1]][u + d[0]], k = (v + d[1]) + ':' + (u + d[0])
      if (n && n.c && dist[k] === undefined) { dist[k] = dist[v + ':' + u] + 1; queue.push([v + d[1], u + d[0]]) }
    })
  }
  let lost = 0, open = 0
  queue.forEach(q => {
    let c = grid[q[0]][q[1]]
    if (c.c == 'open') open++
    lost += (c.c == 'open' ? BLT.open : BLT.covered) * K.evap
  })
  return { traps: traps, supply: traps * K.trap, lost: lost, open: open, dist: dist, cells: queue.length }
}

// Sand walks in from the windward edge: how many columns it takes. A rise holds it, a slip face drives it, grass
// and shrubs stop it
function bltSand(kind, lane) {
  let h = bltHeights(lane), power = BLT_KINDS[kind].sand, front = 0
  for (let u = 0; u < lane.length; u++) {
    if (u > 0 && h[u] > h[u - 1]) power -= 2 * (h[u] - h[u - 1])
    if (u > 0 && h[u] < h[u - 1]) power += h[u - 1] - h[u]
    if (lane[u].p == 'grass') power -= 2
    else if (lane[u].p == 'bush') power -= 1
    if (power <= 0) break
    front = u + 1
  }
  return front
}

// Out of the wind: higher ground or a wall upwind, or a living shrub or tree close by
function bltSheltered(kind, h, lane, u, dead) {
  let reach = BLT_KINDS[kind].wind
  for (let i = u - 1; i >= 0; i--) {
    if (h[i] > h[u] && u - i <= reach * Math.min(3, h[i] - h[u])) return true
    if (u - i <= BLT.near && (lane[i].p == 'bush' || lane[i].p == 'tree') && !dead[i]) return true
  }
  return false
}

// The whole plot: {water, lanes: [{front, dead: [{u, p, why}], miss: [..], holds}], used, holds, leak}
// why: order (the ground was not ready), sand, wind, water
function bltJudge(kind, grid) {
  let water = bltWater(kind, grid), lanes = [], thirsty = []
  grid.forEach((lane, v) => {
    let h = bltHeights(lane), front = bltSand(kind, lane), dead = {}, grass = false, bush = false
    lane.forEach((c, u) => {
      if (c.p == 'grass') grass = true
      if (c.p != 'bush' && c.p != 'tree') return
      let why = !(c.p == 'bush' ? grass : bush) ? 'order' : u < front ? 'sand' : !bltSheltered(kind, h, lane, u, dead) ? 'wind' : ''
      if (why) { dead[u] = why; return }
      if (c.p == 'bush') bush = true
      let from = 0
      for (let dv = -BLT.reach; dv <= BLT.reach; dv++) for (let du = -BLT.reach; du <= BLT.reach; du++) {
        if (Math.abs(du) + Math.abs(dv) > BLT.reach) continue
        let d = water.dist[(v + dv) + ':' + (u + du)]
        if (d !== undefined && (!from || d < from)) from = d
      }
      thirsty.push({ v: v, u: u, p: c.p, from: from })
    })
    lanes.push({ front: front, dead: dead })
  })
  // the water goes to the plants nearest the windtrap first
  let left = water.supply - water.lost, used = 0
  thirsty.sort((a, b) => a.from - b.from || a.v - b.v || a.u - b.u)
  thirsty.forEach(t => {
    let need = BLT[t.p]
    if (t.from && left >= need) { left -= need; used += need } else lanes[t.v].dead[t.u] = 'water'
  })
  lanes.forEach((l, v) => {
    let lane = grid[v], dead = l.dead, alive = p => lane.some((c, u) => c.p == p && !dead[u])
    l.miss = ['grass', 'bush', 'tree'].filter(p => !lane.some(c => c.p == p))
    l.holds = alive('grass') && alive('bush') && alive('tree') && Object.keys(dead).length == 0
    l.dead = Object.keys(dead).map(u => ({ u: Number(u), p: lane[u].p, why: dead[u] })).sort((a, b) => a.u - b.u)
  })
  let leak = !!BLT_KINDS[kind].closed && water.open > 0
  return { water: water, lanes: lanes, used: used, left: Math.max(0, left), leak: leak, holds: !leak && lanes.every(l => l.holds) }
}

// ---------- the ground a belt asks for ----------
// heights[v][u]; sides: heights beside the plot, two columns out on each flank; rock: columns of rock
function bltGround(kind, heights, sides, rock, sietch) {
  let all = [].concat.apply([], heights), mean = a => a.reduce((s, x) => s + x, 0) / a.length
  if (kind == 'dune') return Math.max.apply(null, all) - Math.min.apply(null, all) >= 3
  if (kind == 'hollow') {
    let ends = [], middle = []
    heights.forEach(l => l.forEach((h, u) => { if (u < 3 || u >= BLT.len - 3) ends.push(h); else if (u >= 5 && u < BLT.len - 5) middle.push(h) }))
    return mean(ends) - mean(middle) >= 1.5
  }
  if (kind == 'basin') return rock * 3 >= all.length
  if (kind == 'corridor') return mean(sides[0]) - mean(all) >= 2 && mean(sides[1]) - mean(all) >= 2
  return !!sietch
}
