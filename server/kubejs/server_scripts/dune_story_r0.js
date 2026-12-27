// Four more kinds of step for the shared operations: the rules, without a single game call (tested by tools/test_story.js).
// The game side is in dune_ops_acts7.js, the operations that use them in dune_story_r1.js and dune_story_r2.js.
//   press  three lines of guards, and two squads of soldiers to command: one keeps the heads down, the other goes round
//   dome   guards under a shield no blow goes through: only what is slow gets in. Walk in crouched, and stop the projector
//   gale   work between the gusts of a storm that is coming: be behind something when the wind blows
//   survey a place seen as a map maker sees it: find the high, low, flat and broken ground asked for, and plant a stake there
// State: run.m10, for the step it was made for only. Everything in it can be written as JSON: a restart changes nothing.

const M10_KINDS = ['press', 'dome', 'gale', 'survey']
const M10_SQUADS = 2, M10_MEN = 3, M10_LINES = 3, M10_GAP = 16, M10_START = 24, M10_AWAY = 18 // press: blocks
const M10_BREATH = 25, M10_BACK = 1.5, M10_EXPOSED = 6 // press: seconds of fire, seconds given back a second, seconds a man lasts
const M10_WAIT = 60, M10_RAID = 90, M10_AGAIN = 20, M10_RETURN = 45 // press: seconds without an order (warning, first raid, the next), of a fallen squad
const M10_FLAT = 4, M10_FAR = 64 // press: height over the whole ground that is good enough, how far from the place it is looked for
const M10_DOME = 9, M10_TOUCH = 3, M10_FAST = 2.5, M10_QUICK = 120 // dome: radius, blocks, blocks a second, seconds
const M10_STOP = [12, 16, 20, 24] // dome: seconds at the projector, by size of the group
const M10_LULL = 14, M10_WARN = 6, M10_GUST = 5, M10_WORK = 12, M10_HAND = 4 // gale: seconds, then blocks
const M10_SPOTS = [5, 6, 7, 8], M10_STAKES = [4, 5, 6, 7] // gale and survey: how many, by size of the group
const M10_WIDE = 40, M10_CELL = 2, M10_OUT = 10, M10_WRONG = 6 // survey: half the map, its grain, the middle left out, mistakes
const M10_SIDES = ['n', 'e', 's', 'w']

const m10State = run => run.m10 && run.m10.step == run.step ? run.m10 : null
const m10Is = step => M10_KINDS.indexOf(step.kind) >= 0
const m10Size = n => n >= 8 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0
function m10New(run, more) {
  run.m10 = Object.assign({ step: run.step, dim: '' }, more)
  return run.m10
}
// Remembered for the steps after this one (`turns`)
function m10Flag(run, flag) {
  run.flags = (run.flags || []).filter(f => f != flag).concat([flag])
}

// ---------- press ----------
const m10Press = (run, turn, foes) => m10New(run, {
  turn: turn, line: 0, foes: foes, left: foes, lost: 0, idle: 0, raids: 0,
  squads: [0, 1].map(() => ({ men: M10_MEN, breath: M10_BREATH, job: 'rest', hits: 0 }))
})
// A point of the road through the three lines, `along` blocks from the middle and `side` blocks beside it
const m10Point = (st, at, along, side) => ({
  dim: at.dim,
  x: Math.round(at.x + (st.dx || 0) + Math.cos(st.turn * Math.PI / 4) * along - Math.sin(st.turn * Math.PI / 4) * (side || 0)),
  z: Math.round(at.z + (st.dz || 0) + Math.sin(st.turn * Math.PI / 4) * along + Math.cos(st.turn * Math.PI / 4) * (side || 0))
})
const m10LineAt = st => (Math.min(st.line, M10_LINES - 1) - 1) * M10_GAP
const m10Post = (st, at, i) => m10Point(st, at, m10LineAt(st) - (st.squads[i].job == 'rest' ? M10_START : st.squads[i].job == 'cover' ? M10_AWAY : 0), i ? 6 : -6)
const m10Fires = q => q.job == 'cover' && q.men > 0 && q.breath > 0
// there: for each squad, whether it stands where its order sends it
const m10Pinned = (st, there) => st.squads.some((q, i) => m10Fires(q) && there[i])
// How far along the road a point stands from the line in play
const m10Off = (st, at, x, z) => (x - at.x - (st.dx || 0)) * Math.cos(st.turn * Math.PI / 4) + (z - at.z - (st.dz || 0)) * Math.sin(st.turn * Math.PI / 4) - m10LineAt(st)
// Where the three lines are drawn: the flattest road near the place, never by water. probe(x, z): { y, wet }, null on
// ground that is not loaded. The first road flat enough going outwards, else the least rough one; null when none is loaded
function m10Ground(at, probe) {
  const seen = {}, look = (x, z) => { const k = x + ' ' + z; if (!(k in seen)) seen[k] = probe(x, z); return seen[k] }
  const spots = []
  for (let dx = -M10_FAR; dx <= M10_FAR; dx += 16) for (let dz = -M10_FAR; dz <= M10_FAR; dz += 16) spots.push([dx, dz])
  spots.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
  let best = null
  for (let n = 0; n < spots.length; n++) for (let turn = 0; turn < 8; turn++) {
    let road = { turn: turn, dx: spots[n][0], dz: spots[n][1] }, low = 1e9, high = -1e9, wet = 0, whole = true
    for (let along = -40; along <= 16 && whole; along += 4) for (let side = -6; side <= 6 && whole; side += 6) {
      let c = m10Point(road, at, along, side), g = look(c.x, c.z)
      if (!g) { whole = false; break }
      low = Math.min(low, g.y); high = Math.max(high, g.y)
      if (g.wet) wet++
    }
    if (!whole) continue
    road.rough = high - low
    road.cost = road.rough + wet * 20
    if (road.cost <= M10_FLAT) return road
    if (!best || road.cost < best.cost) best = road
  }
  return best
}
function m10Order(run, i, job) {
  const st = m10State(run), q = st ? st.squads[i] : null
  if (!q || st.line >= M10_LINES || ['cover', 'flank', 'rest'].indexOf(job) < 0) return 'no'
  if (!q.men) return 'gone'
  if (job == 'cover' && q.breath < 5) return 'breath'
  q.job = job // the danger stays: the same order given again is not a shelter
  return job
}
function m10Shot(run, i) {
  const st = m10State(run), q = st.squads[i]
  if (!q.men) return ''
  q.men--
  st.lost++
  q.hits = 0
  return st.squads.some(o => o.men > 0) ? 'shot' : 'lost'
}
// One second: { spent: [i], shot: [i], lost }
function m10Pressing(run, dt, there) {
  const st = m10State(run), does = { spent: [], shot: [], back: [], raided: [], warn: false, lost: false }, pinned = m10Pinned(st, there)
  // guards do not wait for ever on squads that are given nothing to do
  if (st.squads.some(q => q.job != 'rest')) { st.idle = 0; st.raids = 0 }
  else {
    let was = st.idle || 0
    st.idle = was + dt
    does.warn = was < M10_WAIT && st.idle >= M10_WAIT
    if (st.idle >= M10_RAID + (st.raids || 0) * M10_AGAIN) {
      st.raids = (st.raids || 0) + 1
      let i = st.squads[1].men > st.squads[0].men ? 1 : 0
      if (m10Shot(run, i) == 'lost') does.lost = true
      does.raided.push(i)
    }
  }
  // a squad that has fallen is made up again while the other holds: nobody is left without a way to go on
  st.squads.forEach((q, i) => {
    if (q.men || !st.squads[1 - i].men) { q.gone = 0; return }
    q.gone = (q.gone || 0) + dt
    if (q.gone < M10_RETURN) return
    q.gone = 0
    q.men = 1
    q.job = 'rest'
    q.breath = M10_BREATH
    does.back.push(i)
  })
  st.squads.forEach((q, i) => {
    if (q.job == 'rest') q.breath = Math.min(M10_BREATH, q.breath + dt * M10_BACK)
    if (q.job != 'flank') q.hits = Math.max(0, q.hits - dt)
    if (m10Fires(q) && there[i]) {
      q.breath = Math.max(0, q.breath - dt)
      if (!q.breath) { q.job = 'rest'; does.spent.push(i) }
    }
    if (q.job != 'flank' || !q.men || !there[i] || pinned) return
    q.hits += dt
    if (q.hits < M10_EXPOSED) return
    if (m10Shot(run, i) == 'lost') does.lost = true
    does.shot.push(i)
  })
  return does
}
// One of the guards is down
function m10Fell(run) {
  const st = m10State(run)
  if (!st || st.line >= M10_LINES || st.left <= 0) return ''
  st.left--
  if (st.left > 0) return ''
  st.line++
  if (st.line >= M10_LINES) {
    if (st.lost <= 1) m10Flag(run, 'press.clean')
    return 'over'
  }
  st.left = st.foes
  st.idle = 0
  st.raids = 0
  st.squads.forEach(q => {
    q.men = Math.min(M10_MEN, q.men + 1)
    q.breath = M10_BREATH
    q.job = 'rest'
    q.hits = 0
  })
  return 'line'
}

// ---------- dome ----------
const m10Dome = (run, spot, foes) => m10New(run, { spot: spot, up: true, at: 0, sec: 0, half: false, left: foes })
const m10Need = run => M10_STOP[m10Size(run.n)]
const m10Inside = (st, x, z) => Math.hypot(x - st.spot[0] - 0.5, z - st.spot[2] - 0.5) <= M10_DOME
// No blow goes through, one way or the other
const m10Shields = (st, a, b) => st.up && m10Inside(st, a.x, a.z) != m10Inside(st, b.x, b.z)
// was: where they stood a second ago, null after a restart
const m10Refused = (st, was, x, z) => st.up && !!was && !m10Inside(st, was.x, was.z) && m10Inside(st, x, z) && Math.hypot(x - was.x, z - was.z) > M10_FAST
const m10AtHand = (st, x, z) => Math.hypot(x - st.spot[0] - 0.5, z - st.spot[2] - 0.5) <= M10_TOUCH
// One second. working: whether somebody is at the projector
function m10Doming(run, dt, working) {
  const st = m10State(run)
  if (!st.up) return ''
  st.sec += dt
  st.at = working ? st.at + dt : Math.max(0, st.at - dt / 2)
  if (st.at >= m10Need(run)) {
    st.up = false
    if (st.sec <= M10_QUICK) m10Flag(run, 'dome.quick')
    return 'fall'
  }
  if (!st.half && st.at >= m10Need(run) / 2) { st.half = true; return 'half' }
  return ''
}

// ---------- gale ----------
const m10Gale = (run, spots) => m10New(run, { spots: spots, work: spots.map(() => 0), phase: 'lull', sec: 0, wind: 0, miss: 0, owed: false, half: false })
const m10Misses = run => opsRow(run.n)[4]
const m10Ready = st => st.work.filter(w => w >= M10_WORK).length
// Where the wind comes from, i blocks away
const m10Upwind = (wind, i) => [[0, -1], [1, 0], [0, 1], [-1, 0]][wind].map(v => v * i)
// solid(dx, dy, dz): a block that stops the wind, counted from the feet
function m10Shelter(wind, low, solid) {
  for (let i = 1; i <= 3; i++) {
    let c = m10Upwind(wind, i)
    if (solid(c[0], 0, c[1]) && (low || solid(c[0], 1, c[1]))) return true
  }
  return false
}
// One second of the storm
function m10Blowing(run, dt, rnd) {
  const st = m10State(run)
  st.sec += dt
  if (st.phase == 'lull' && st.sec >= M10_LULL) {
    st.phase = 'warn'
    st.sec = 0
    st.wind = Math.floor(rnd() * 4)
    return 'warn'
  }
  if (st.phase == 'warn' && st.sec >= M10_WARN) { st.phase = 'gust'; st.sec = 0; return 'gust' }
  if (st.phase == 'gust' && st.sec >= M10_GUST) { st.phase = 'lull'; st.sec = 0; return 'lull' }
  return ''
}
// n players in the open when the gust came
function m10Caught(run, n) {
  const st = m10State(run)
  st.miss += n
  return st.miss >= m10Misses(run) ? 'lost' : ''
}
// The spots where somebody is at work, one second. Nobody works in a gust
function m10Working(run, dt, list) {
  const st = m10State(run)
  if (st.phase == 'gust') return ''
  let out = ''
  st.spots.forEach((c, i) => {
    if (st.work[i] >= M10_WORK || !list.some(p => Math.hypot(p.x - c[0] - 0.5, p.z - c[1] - 0.5) <= M10_HAND)) return
    st.work[i] = Math.min(M10_WORK, st.work[i] + dt)
    if (st.work[i] >= M10_WORK) out = 'spot'
  })
  if (!out) return ''
  if (m10Ready(st) >= st.spots.length) {
    if (st.miss <= 1) m10Flag(run, 'gale.clean')
    return 'over'
  }
  if (!st.half && m10Ready(st) >= st.spots.length / 2) st.half = st.owed = true
  return out
}

// ---------- survey ----------
// The map: heights every M10_CELL blocks, null where nothing is known (water, ground that is not loaded)
const m10Cells = M10_WIDE / M10_CELL
function m10Map(at, height) {
  const rows = []
  for (let i = -m10Cells; i <= m10Cells; i++) {
    let row = []
    for (let j = -m10Cells; j <= m10Cells; j++) row.push(height(at.x + i * M10_CELL, at.z + j * M10_CELL))
    rows.push(row)
  }
  return rows
}
const m10Read = (map, i, j) => map[i] === undefined || map[i][j] === undefined ? null : map[i][j]
const m10Index = (v, mid) => Math.round((v - mid) / M10_CELL) + m10Cells
const m10Side = (dx, dz) => Math.max(Math.abs(dx), Math.abs(dz)) < M10_OUT ? '' : Math.abs(dx) >= Math.abs(dz) ? dx > 0 ? 'e' : 'w' : dz > 0 ? 's' : 'n'
// How much the ground changes around a cell, and how far it falls from it
function m10Slope(map, i, j, r) {
  const here = m10Read(map, i, j)
  let top = here, foot = here
  for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    let h = m10Read(map, i + a, j + b)
    if (h === null) return null
    top = Math.max(top, h)
    foot = Math.min(foot, h)
  }
  return { range: top - foot, fall: here - foot }
}
function m10Fits(map, st, kind, i, j) {
  const h = m10Read(map, i, j)
  if (h === null) return false
  if (kind == 'high') return h >= st.high
  if (kind == 'low') return h <= st.low
  const slope = m10Slope(map, i, j, kind == 'flat' ? 1 : 2)
  return !!slope && (kind == 'flat' ? slope.range <= 1 : slope.fall >= 4)
}
// What is asked is always there: three cells of the map answer at least
function m10Survey(run, map, rnd) {
  const all = []
  map.forEach(row => row.forEach(h => { if (h !== null) all.push(h) }))
  if (all.length < 200) return null
  all.sort((a, b) => a - b)
  const st = m10New(run, { low: all[Math.floor(all.length * 0.1)], high: all[Math.floor(all.length * 0.9)], base: all[Math.floor(all.length / 2)], wants: [], got: [], wrong: 0, miss: 0, owed: false })
  const kinds = (st.high - st.low >= 3 ? ['high', 'low'] : []).concat(['flat', 'edge']), found = {}, made = {}
  map.forEach((row, i) => row.forEach((h, j) => {
    let side = m10Side((i - m10Cells) * M10_CELL, (j - m10Cells) * M10_CELL)
    if (side) kinds.forEach(kind => { if (m10Fits(map, st, kind, i, j)) found[kind + side] = (found[kind + side] || 0) + 1 })
  }))
  let open = Object.keys(found).filter(k => found[k] >= 3)
  while (open.length && st.wants.length < M10_STAKES[m10Size(run.n)]) {
    // the kind asked for the least so far, then the dice
    let least = Math.min.apply(null, open.map(k => made[k.slice(0, -1)] || 0)), list = open.filter(k => (made[k.slice(0, -1)] || 0) == least)
    let one = list[Math.floor(rnd() * list.length)], kind = one.slice(0, -1)
    made[kind] = (made[kind] || 0) + 1
    st.wants.push([kind, one.slice(-1)])
    open = open.filter(k => k != one)
  }
  if (st.wants.length) return st
  run.m10 = null
  return null
}
// A stake where somebody stands: x, y, z of the feet
function m10Stake(run, map, at, x, y, z) {
  const st = m10State(run)
  if (!st || st.got.length >= st.wants.length) return 'no'
  const want = st.wants[st.got.length], i = m10Index(x, at.x), j = m10Index(z, at.z), h = m10Read(map, i, j)
  // the ground as it was: a tower is not a hill
  if (h === null || Math.abs(y - h) > 3) return 'ground'
  const side = m10Side(x - at.x, z - at.z), good = m10Fits(map, st, want[0], i, j)
  if (side == want[1] && good) {
    st.got.push([Math.floor(x), Math.floor(z)])
    st.wrong = 0
    if (st.got.length < st.wants.length) return 'good'
    if (st.miss <= 1) m10Flag(run, 'survey.clean')
    return 'over'
  }
  st.miss++
  st.wrong++
  if (st.miss == 1) st.owed = true
  return st.miss >= M10_WRONG ? 'lost' : good ? 'side' : 'wrong'
}

// Is the step over? Called by m3Done for the kinds it does not know
function m10Done(run) {
  const step = opsNow(run), st = m10State(run)
  if (!st) return false
  if (step.kind == 'press') return st.line >= M10_LINES
  if (step.kind == 'dome') return !st.up && st.left <= 0
  if (step.kind == 'gale') return m10Ready(st) >= st.spots.length
  if (step.kind == 'survey') return st.got.length >= st.wants.length
  return false
}
