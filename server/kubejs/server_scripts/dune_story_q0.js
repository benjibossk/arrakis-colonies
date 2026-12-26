// Four more kinds of step for the shared operations: the rules, without a single game call (tested by tools/test_story.js).
// The game side is in dune_ops_acts6.js, the operations that use them in dune_story_q1.js and dune_story_q2.js.
//   course a chart and a needle that lies: count the paces, correct the bearing, mark the spot. Nothing shows the way
//   chase  a runner faster than anybody between seven stations: two ropes to bar them, until he has no way round
//   ambush a column on a road, its chief in one of three groups: lie still, and give the signal when he is on the mark
//   trio   fighters back to back who cannot be hurt together: draw one out, strike him while he is alone
// State: run.m9, for the step it was made for only. Everything in it can be written as JSON: a restart changes nothing.

const M9_KINDS = ['course', 'chase', 'ambush', 'trio']
const M9_WINDS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
const M9_LEGS = 4, M9_TRIES = 6, M9_GOOD = 7, M9_ALMOST = 14, M9_ROAM = 50 // course: legs, marks that fail, blocks
const M9_RING = 24, M9_ROPES = 2, M9_TOUCH = 3, M9_SHY = 20, M9_ASIDE = 5 // chase: radius, ropes, blocks
const M9_GONE = 300, M9_SOON = 60, M9_STUCK = 9, M9_QUICK = 150 // chase: seconds
const M9_ROAD = 44, M9_GAP = 9, M9_STEP = 1.9, M9_MARK = 5 // ambush: half the road, blocks between groups, blocks a second
const M9_STANDS = 20, M9_LIES = 7, M9_HIDE = 45, M9_SHOCK = 8 // ambush: seen from, seconds
const M9_COVER = 4, M9_NEAR = 7, M9_CALL = 14, M9_CLOSE = 5 // trio: blocks
const M9_DRAW = 2, M9_OUT = 9, M9_REST = 3, M9_NEXT = 8 // trio: seconds

const m9State = run => run.m9 && run.m9.step == run.step ? run.m9 : null
const m9Is = step => M9_KINDS.indexOf(step.kind) >= 0
function m9New(run, more) {
  run.m9 = Object.assign({ step: run.step, dim: '' }, more)
  return run.m9
}
// Remembered for the steps after this one (`turns`)
function m9Flag(run, flag) {
  run.flags = (run.flags || []).filter(f => f != flag).concat([flag])
}

// ---------- course ----------
const m9Ahead = (from, head, far) => [Math.round(from[0] + Math.sin(head * Math.PI / 4) * far), Math.round(from[1] - Math.cos(head * Math.PI / 4) * far)]
function m9Course(run, at, rnd) {
  const points = [[at.x, at.z]], legs = []
  while (legs.length < M9_LEGS) {
    let last = points[points.length - 1], best = null
    for (let i = 0; i < 40 && !best; i++) {
      let head = Math.floor(rnd() * 8), far = 20 + Math.floor(rnd() * 15), to = m9Ahead(last, head, far)
      // not back where they came from, and never far from the place
      if (Math.hypot(to[0] - at.x, to[1] - at.z) <= M9_ROAM && points.every(q => Math.hypot(to[0] - q[0], to[1] - q[1]) >= 16)) best = [head, far, to]
    }
    if (!best) { points.length = 1; legs.length = 0; continue }
    // the needle is wrong by one, two or three eighths of a turn, on either side, and differently at each cairn
    let off = (1 + Math.floor(rnd() * 3)) * (rnd() < 0.5 ? 1 : -1)
    if (legs.length && legs[legs.length - 1].off == off) off = -off
    legs.push({ head: best[0], far: best[1], off: off })
    points.push(best[2])
  }
  return m9New(run, { points: points, legs: legs, at: 0, left: M9_TRIES, wrong: 0, owed: false })
}
// What the players read: the north of the needle as the sun shows it, and the bearing of the chart, by the needle
const m9North = leg => M9_WINDS[(leg.off + 8) % 8]
const m9Reads = leg => M9_WINDS[(leg.head - leg.off + 16) % 8]
function m9Mark(run, x, z) {
  const st = m9State(run)
  if (!st || st.at >= M9_LEGS) return 'no'
  const c = st.points[st.at + 1], d = Math.hypot(x - c[0], z - c[1])
  if (d <= M9_GOOD) {
    st.at++
    st.wrong = 0
    if (st.at == 2) st.owed = true
    if (st.at < M9_LEGS) return 'found'
    if (st.left >= M9_TRIES - 1) m9Flag(run, 'course.clean')
    return 'over'
  }
  st.left--
  st.wrong++
  return st.left <= 0 ? 'lost' : d <= M9_ALMOST ? 'near' : 'miss'
}

// ---------- chase ----------
// Six stations around a seventh. The even ones also lead to the middle
const m9Links = i => i == 6 ? [0, 2, 4] : [(i + 1) % 6, (i + 5) % 6].concat(i % 2 ? [] : [6])
const m9Post = (at, i) => i == 6 ? [at.x, at.z] : [Math.round(at.x + Math.cos(i * Math.PI / 3) * M9_RING), Math.round(at.z + Math.sin(i * Math.PI / 3) * M9_RING)]
const m9Chase = (run, rnd) => m9New(run, { node: Math.floor(rnd() * 6), next: -1, ropes: [], sec: 0, wait: 0, awake: false, corner: false, caught: false, owed: true })
// how far a point is from the way between two others
function m9Beside(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], long = dx * dx + dz * dz
  const k = long ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / long)) : 0
  return Math.hypot(p.x - a[0] - dx * k, p.z - a[1] - dz * k)
}
const m9Open = (st, at, pos, list) => m9Links(st.node).filter(i => st.ropes.indexOf(i) < 0 && list.every(p => m9Beside(p, pos, m9Post(at, i)) >= M9_ASIDE))
// One second: '' | run (he goes to st.next) | corner | soon | drag (he is stuck: put him at st.node) | caught | lost
function m9Running(run, dt, at, pos, list) {
  const st = m9State(run)
  if (!st || st.caught) return ''
  const near = i => Math.min.apply(null, list.map(p => Math.hypot(p.x - i[0], p.z - i[1])).concat([1e9]))
  const close = near(pos)
  if (close <= M9_SHY) st.awake = true
  if (st.awake) {
    st.sec += dt
    if (st.sec >= M9_GONE) return 'lost'
  }
  if (close <= M9_TOUCH) {
    st.caught = true
    if (st.sec <= M9_QUICK) m9Flag(run, 'chase.quick')
    return 'caught'
  }
  if (st.next >= 0) {
    let goal = m9Post(at, st.next)
    st.wait += dt
    if (Math.hypot(pos[0] - goal[0], pos[1] - goal[1]) > 3.5) {
      if (st.wait < M9_STUCK) return ''
      st.node = st.next
      st.next = -1
      return 'drag'
    }
    st.node = st.next
    st.next = -1
  }
  if (close <= M9_SHY) {
    let ways = m9Open(st, at, pos, list).sort((a, b) => near(m9Post(at, b)) - near(m9Post(at, a)))
    if (ways.length) {
      st.next = ways[0]
      st.wait = 0
      st.corner = false
      return 'run'
    }
    if (!st.corner) { st.corner = true; return 'corner' }
  }
  return st.awake && st.sec >= M9_GONE - M9_SOON && st.sec - dt < M9_GONE - M9_SOON ? 'soon' : ''
}
// A rope across a station, or back into the bag: set | taken | far | his | none
function m9Rope(run, at, x, z) {
  const st = m9State(run), i = [0, 1, 2, 3, 4, 5, 6].filter(k => Math.hypot(x - m9Post(at, k)[0], z - m9Post(at, k)[1]) <= 6)[0]
  if (!st || st.caught) return 'none'
  if (i === undefined) return 'far'
  if (st.ropes.indexOf(i) >= 0) { st.ropes = st.ropes.filter(k => k != i); return 'taken' }
  if (i == (st.next >= 0 ? st.next : st.node)) return 'his'
  if (st.ropes.length >= M9_ROPES) return 'none'
  st.ropes.push(i)
  return 'set'
}

// ---------- ambush ----------
const m9Ambush = (run, rnd) => m9New(run, { turn: rnd() * Math.PI * 2, chief: Math.floor(rnd() * 3), gone: 0, sec: 0, phase: 'hide', clean: false, left: -1, shock: 0 })
// where the group number g is on the road: from one end (-M9_ROAD) to the other
const m9Along = (st, g) => st.gone - M9_ROAD - M9_GAP * g
const m9Road = (st, at, s) => ({ dim: at.dim, x: Math.round(at.x + Math.cos(st.turn) * s), z: Math.round(at.z + Math.sin(st.turn) * s) })
const m9OnRoad = s => s > -M9_ROAD - 1 && s < M9_ROAD
// One second. list: {x, z, low}: '' | come | seen | lost
function m9Marching(run, dt, at, list) {
  const st = m9State(run)
  if (!st) return ''
  if (st.phase == 'hide') {
    st.sec += dt
    if (st.sec < M9_HIDE) return ''
    st.phase = 'walk'
    return 'come'
  }
  if (st.phase != 'walk') {
    if (st.shock > 0) st.shock = Math.max(0, st.shock - dt)
    return ''
  }
  st.gone += M9_STEP * dt
  if (m9Along(st, st.chief) > M9_ROAD - 4) return 'lost'
  const seen = [0, 1, 2].some(g => {
    const s = m9Along(st, g), c = m9Road(st, at, s)
    return m9OnRoad(s) && list.some(p => Math.hypot(p.x - c.x, p.z - c.z) <= (p.low ? M9_LIES : M9_STANDS))
  })
  if (!seen) return ''
  m9Spring(run, false)
  return 'seen'
}
function m9Spring(run, clean) {
  const st = m9State(run)
  st.phase = 'fight'
  st.clean = clean
  st.shock = clean ? M9_SHOCK : 0
  if (clean) m9Flag(run, 'ambush.clean')
}
// The signal: clean | early | late | no
function m9Signal(run) {
  const st = m9State(run)
  if (!st || st.phase != 'walk') return 'no'
  const s = m9Along(st, st.chief), good = Math.abs(s) <= M9_MARK
  m9Spring(run, good)
  return good ? 'clean' : s < 0 ? 'early' : 'late'
}
// men of the column. Warned, they are half as many again
const m9Column = (run, step) => Math.max(5, opsGuards(step, run.n, run.diff))
// which group each man walks in: the chief (0) is alone in his, the others share the two that are left
const m9Group = (st, i) => i == 0 ? st.chief : [0, 1, 2].filter(g => g != st.chief)[i % 2]
const m9Extra = total => Math.ceil(total / 2)

// ---------- trio ----------
const m9Men = run => 3 + Math.min(3, Math.floor((run.n - 1) / 2))
const m9Outs = run => 1 + Math.min(2, Math.floor((run.n - 1) / 2))
const m9Rings = step => step.rings || 2
const m9Trio = run => m9New(run, { ring: 0, dead: [], out: [], sec: 0, rest: 0, last: -1, wait: 0 })
const m9Alive = run => { const st = m9State(run), all = []; for (let i = 0; i < m9Men(run); i++) if (st.dead.indexOf(i) < 0) all.push(i); return all }
// Nobody hurts one who has a companion at his side. men: [{i, x, z}] of those who live
function m9Covered(men, i) {
  const me = men.filter(m => m.i == i)[0]
  return !!me && men.some(m => m.i != i && Math.hypot(m.x - me.x, m.z - me.z) <= M9_COVER)
}
// One second. list: [{id, x, z}]. What each does: { back: [i], out: null | {i, id}, strike: id | null }
function m9Standing(run, dt, at, men, list) {
  const st = m9State(run), does = { back: [], out: null, strike: null }, far = p => Math.hypot(p.x - at.x, p.z - at.z)
  st.out.forEach(o => { o.sec -= dt })
  st.out.filter(o => o.sec <= 0).forEach(o => { does.back.push(o.i); st.rest = M9_REST })
  st.out = st.out.filter(o => o.sec > 0)
  st.rest = Math.max(0, st.rest - dt)
  const inside = list.filter(p => far(p) <= M9_CLOSE).sort((a, b) => far(a) - far(b))[0]
  if (inside) does.strike = inside.id
  const bold = list.filter(p => far(p) > M9_NEAR && far(p) <= M9_CALL).sort((a, b) => far(a) - far(b))[0]
  const stay = men.filter(m => !st.out.some(o => o.i == m.i))
  // the last one has nobody to go back to: he simply fights
  if (!bold || st.rest > 0 || men.length < 2 || !stay.length || st.out.length >= m9Outs(run)) { st.wait = 0; return does }
  st.wait += dt
  if (st.wait < M9_DRAW) return does
  st.wait = 0
  const by = stay.slice().sort((a, b) => Math.hypot(a.x - bold.x, a.z - bold.z) - Math.hypot(b.x - bold.x, b.z - bold.z))
  const pick = by.length > 1 && by[0].i == st.last ? by[1] : by[0]
  st.last = pick.i
  st.out.push({ i: pick.i, sec: M9_OUT })
  does.out = { i: pick.i, id: bold.id }
  return does
}
// One of them is dead: '' | ring (these are beaten, others come) | over
function m9Fell(run, i) {
  const st = m9State(run), step = opsNow(run)
  if (!st || st.ring >= m9Rings(step) || st.dead.indexOf(i) >= 0) return ''
  st.dead.push(i)
  st.out = st.out.filter(o => o.i != i)
  if (m9Alive(run).length) return ''
  st.ring++
  st.dead = []
  st.out = []
  st.last = -1
  st.sec = M9_NEXT
  return st.ring >= m9Rings(step) ? 'over' : 'ring'
}

// Is the step over? Called by m3Done for the kinds it does not know
function m9Done(run) {
  const step = opsNow(run), st = m9State(run)
  if (!st) return false
  if (step.kind == 'course') return st.at >= M9_LEGS
  if (step.kind == 'chase') return st.caught
  if (step.kind == 'ambush') return st.phase == 'fight' && st.left == 0
  if (step.kind == 'trio') return st.ring >= m9Rings(step)
  return false
}
