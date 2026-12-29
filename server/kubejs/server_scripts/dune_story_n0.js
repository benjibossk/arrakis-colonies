// Seven more kinds of step for the shared operations: the rules, without a single game call (tested by tools/test_story.js).
// The game side is in dune_ops_acts4.js, the operations that use them in dune_story_n1.js and dune_story_n2.js.
//   relay  a chain of lights from `from` to the place: each one near enough to the last, and in sight of it
//   share  three people ask, there is not enough for all: who is served in full makes a later step lighter (`turns`)
//   tail   follow a man on foot without being seen: he stops, turns round, and only those who crouch are missed
//   sound  something is buried: each lightning rod set in the ground tells how far it is, not where
//   lure   enemies wanted alive: they must follow somebody into the ring, a dead one does not count
//   terms  a treaty of three clauses between two sides: they only say how many clauses they refuse
//   power  a Create machine that turns in the place, with its engine far from it
// State: run.m7, for the step it was made for only. Everything in it can be written as JSON: a restart changes nothing.

const M7_KINDS = ['relay', 'share', 'tail', 'sound', 'lure', 'terms', 'power']
const M7_REACH = 40, M7_HOME = 12 // relay: blocks between two lights, and from the last one to the place
const M7_ROLES = ['smiths', 'bearers', 'scouts'], M7_NEEDS = [2, 3, 4], M7_STOCK = 7 // any two of the three, never all
const M7_POINTS = 5, M7_CLOSE = 12, M7_SIGHT = 48, M7_FAR = 56 // tail: stops on the way, blocks
const M7_WARN = 3, M7_LOOK = 5, M7_WAIT = 20, M7_GONE = 20, M7_SEEN = 4 // tail: seconds, and the times seen that lose
const M7_RODS = 6, M7_FOUND = 3, M7_DEAF = 110 // sound: readings before a patrol, blocks
const M7_RING = 6, M7_GROUPS = 3 // lure
const M7_CLAUSES = ['water', 'guard', 'spice'], M7_LEVELS = 4, M7_OFFERS = 6 // terms
const M7_SPEED = 16 // power: turns a minute

const m7State = run => run.m7 && run.m7.step == run.step ? run.m7 : null
const m7Is = step => M7_KINDS.indexOf(step.kind) >= 0
function m7New(run, more) {
  run.m7 = Object.assign({ step: run.step, dim: '' }, more)
  return run.m7
}

// ----- relay -----
const m7Relay = run => m7New(run, { lamps: [], spare: [], home: false })
// Two lights see each other when no ground between them stands above the line. high(x, z): the first free height there
function m7Sees(a, b, high) {
  const d = Math.hypot(b[0] - a[0], b[2] - a[2])
  for (let k = 2; k < d - 1.5; k += 2) {
    let t = k / d
    if (high(Math.floor(a[0] + 0.5 + (b[0] - a[0]) * t), Math.floor(a[2] + 0.5 + (b[2] - a[2]) * t)) > a[1] + (b[1] - a[1]) * t + 0.5) return false
  }
  return true
}
// The end of the chain: its last light, or the place it leaves from
const m7End = (st, from) => st.lamps.length ? st.lamps[st.lamps.length - 1] : [from.x, null, from.z]
function m7Fits(st, from, lamp, high) {
  const last = m7End(st, from)
  if (Math.hypot(lamp[0] - last[0], lamp[2] - last[2]) > M7_REACH) return 'far'
  return last[1] !== null && !m7Sees(last, lamp, high) ? 'hidden' : 'ok'
}
function m7Light(run, from, at, lamp, high) {
  const st = m7State(run), same = l => l.join() == lamp.join()
  if (!st || st.home || st.lamps.some(same)) return 'no'
  const out = m7Fits(st, from, lamp, high)
  if (out != 'ok') return out
  st.lamps.push(lamp)
  st.spare = st.spare.filter(l => !same(l))
  // those left standing after a break take their place again
  for (let i = 0; i < st.spare.length; i++) {
    if (m7Fits(st, from, st.spare[i], high) != 'ok') break
    st.lamps.push(st.spare[i])
    st.spare.splice(i--, 1)
  }
  const last = m7End(st, from)
  st.home = Math.hypot(last[0] - at.x, last[2] - at.z) <= M7_HOME
  return 'ok'
}
// A light is gone: the chain stops before it. True when it was one of them
function m7Dark(run, x, y, z) {
  const st = m7State(run), spot = [x, y, z].join()
  if (!st || !st.lamps) return false
  const i = st.lamps.map(l => l.join()).indexOf(spot)
  st.spare = st.spare.filter(l => l.join() != spot)
  if (i < 0) return false
  st.spare = st.lamps.slice(i + 1).concat(st.spare)
  st.lamps = st.lamps.slice(0, i)
  st.home = false
  return true
}

// ----- share -----
function m7Share(run, rnd) {
  const needs = m3Mix(M7_NEEDS, rnd)
  return m7New(run, { men: M7_ROLES.map((r, i) => ({ role: r, need: needs[i], got: 0 })), stock: M7_STOCK })
}
// One crate to man i: 'ok', 'served' (all he asked for: his people help later), 'full' or 'no'
function m7Hand(run, i) {
  const st = m7State(run), man = st && st.men ? st.men[i] : null
  if (!man || !st.stock) return 'no'
  if (man.got >= man.need) return 'full'
  man.got++
  st.stock--
  if (man.got < man.need) return 'ok'
  run.flags = (run.flags || []).concat(['share.' + man.role])
  return 'served'
}

// ----- tail -----
function m7Tail(run, from, to, rnd) {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.max(1, Math.hypot(dx, dz))
  let points = [[Math.floor(from.x), Math.floor(from.z)]]
  for (let k = 1; k <= M7_POINTS; k++) {
    let aside = k == M7_POINTS ? 0 : (rnd() * 2 - 1) * 30
    points.push([Math.round(from.x + dx * k / M7_POINTS - dz / d * aside), Math.round(from.z + dz * k / M7_POINTS + dx / d * aside)])
  }
  // points[at]: where he goes; rest: he stands still until somebody is there to follow him, far enough not to be seen
  return m7New(run, { points: points, at: 1, man: points[0].slice(), phase: 'rest', sec: 0, away: 0, seen: 0, owed: false })
}
// One second or so. eyes: for each player, { d: distance to the man, low: crouching }. there: he has reached points[at]
// 'warn' he slows down, 'look' he turns round, 'walk' he goes on, 'seen', 'lost' (the mission), 'gone' (found again further back)
function m7Watch(run, sec, eyes, there) {
  const st = m7State(run), near = eyes.reduce((m, e) => Math.min(m, e.d), 1e9)
  if (st.at >= st.points.length) return ''
  if (st.phase == 'rest') {
    if (near > M7_SIGHT || near < M7_CLOSE) return ''
    st.phase = 'walk'
    st.sec = 0
    return 'walk'
  }
  st.sec += sec
  if (st.phase == 'wait') {
    if (st.sec < M7_WAIT || near < M7_CLOSE) return ''
    st.phase = 'walk'
    st.sec = 0
    return 'walk'
  }
  if (near < M7_CLOSE || (st.phase == 'look' && eyes.some(e => e.d <= M7_SIGHT && !e.low))) {
    // a hooded face is half recognised at a distance (cibus hood, dune_handarms.js)
    st.seen += near < M7_CLOSE || eyes.some(e => e.d <= M7_SIGHT && !e.low && !e.hood) ? 1 : 0.5
    st.owed = true
    st.phase = 'wait'
    st.sec = 0
    st.away = 0
    return st.seen >= M7_SEEN ? 'lost' : 'seen'
  }
  st.away = near > M7_FAR ? st.away + sec : 0
  if (st.away >= M7_GONE) {
    st.away = 0
    st.at = Math.max(1, st.at - 1)
    st.man = st.points[st.at - 1].slice()
    st.phase = 'rest'
    return 'gone'
  }
  if (st.phase == 'walk' && there) {
    st.sec = 0
    if (st.at == st.points.length - 1) { st.at++; return 'home' }
    st.phase = 'warn'
    return 'warn'
  }
  if (st.phase == 'warn' && st.sec >= M7_WARN) { st.phase = 'look'; st.sec = 0; return 'look' }
  if (st.phase == 'look' && st.sec >= M7_LOOK) { st.phase = 'walk'; st.sec = 0; st.at++; return 'walk' }
  return ''
}

// ----- sound -----
function m7Bury(run, at, rnd) {
  const r = 20 + rnd() * (opsNow(run).spread - 20), a = rnd() * Math.PI * 2
  return m7New(run, { hid: [Math.round(at.x + Math.cos(a) * r), Math.round(at.z + Math.sin(a) * r)], left: M7_RODS, last: -1, found: false, owed: false })
}
// 'found', 'deaf' (too far to hear anything: not counted), 'heard', or 'late' (heard too, and a patrol with it); the distance is st.last
function m7Rod(run, x, z) {
  const st = m7State(run)
  if (!st || !st.hid || st.found) return 'no'
  const d = Math.hypot(x - st.hid[0], z - st.hid[1])
  if (d > M7_DEAF) return 'deaf'
  if (d <= M7_FOUND) { st.found = true; return 'found' }
  st.last = Math.max(M7_FOUND, Math.round(d / 3) * 3)
  st.left--
  if (st.left > 0) return 'heard'
  st.left = M7_RODS
  st.owed = true
  return 'late'
}

// ----- lure -----
const m7Group = run => opsGuards(opsNow(run), run.n, run.diff)
const m7Wanted = run => Math.ceil(m7Group(run) / 2)
const m7Lure = (run, home) => m7New(run, { pen: [home.x, home.z], groups: 0, live: 0, taken: 0 })
// Too few left to fill the ring: 'more' for another group, 'lost' after the last one
function m7Prey(run) {
  const st = m7State(run)
  if (st.taken + st.live >= m7Wanted(run)) return ''
  if (st.groups >= M7_GROUPS) return 'lost'
  st.groups++
  return 'more'
}
function m7Took(run) {
  const st = m7State(run)
  st.live = Math.max(0, st.live - 1)
  st.taken++
}
function m7Slain(run) {
  const st = m7State(run)
  if (st && st.pen) st.live = Math.max(0, st.live - 1)
}

// ----- terms -----
// For each clause one side wants more and the other less. low and high are the levels both accept, one or two of the four
function m7Terms(run, rnd) {
  const list = M7_CLAUSES.map(() => {
    let low = Math.floor(rnd() * 3)
    return { low: low, high: low + (rnd() < 0.5 ? 0 : 1), more: rnd() < 0.5 ? 0 : 1 }
  })
  // each side lets one limit slip, never on the same clause
  return m7New(run, { list: list, tells: m3Mix([0, 1, 2], rnd).slice(0, 2), offer: [0, 0, 0], left: M7_OFFERS, last: null, signed: false })
}
const m7Refuses = (c, side, level) => c.more == side ? level < c.low : level > c.high
// the limit that side lets slip: the clause, and the first level it accepts
const m7Slip = (st, side) => [st.tells[side], st.list[st.tells[side]].more == side ? st.list[st.tells[side]].low : st.list[st.tells[side]].high]
function m7Set(run, clause, level) {
  const st = m7State(run), i = M7_CLAUSES.indexOf(clause)
  if (!st || !st.list || st.signed || i < 0 || level < 0 || level >= M7_LEVELS) return false
  st.offer[i] = level
  return true
}
function m7Offer(run) {
  const st = m7State(run)
  if (!st || !st.list || st.signed) return 'no'
  st.last = [0, 1].map(side => st.list.filter((c, i) => m7Refuses(c, side, st.offer[i])).length)
  if (st.last[0] + st.last[1] == 0) { st.signed = true; return 'signed' }
  st.left--
  return st.left > 0 ? 'refused' : 'lost'
}

// ----- power -----
const m7Power = run => m7New(run, { sec: 0, why: 'none' })
// machine: null, or { speed, gap: from the machine to the nearest engine of its network, -1 without one }
function m7Turning(run, sec, machine) {
  const st = m7State(run), step = opsNow(run)
  st.why = !machine ? 'none' : Math.abs(machine.speed) < M7_SPEED || machine.gap < 0 ? 'still' : machine.gap < step.gap ? 'close' : 'ok'
  if (st.why == 'ok') st.sec = Math.min(step.sec, st.sec + sec)
  return st.why
}

// Is the step over? Called by m3Done for the kinds it does not know
function m7Done(run) {
  const step = opsNow(run), st = m7State(run)
  if (!st) return false
  if (step.kind == 'relay') return st.home
  if (step.kind == 'share') return st.stock == 0
  if (step.kind == 'tail') return st.at >= st.points.length
  if (step.kind == 'sound') return st.found
  if (step.kind == 'lure') return st.taken >= m7Wanted(run)
  if (step.kind == 'terms') return st.signed
  if (step.kind == 'power') return st.sec >= step.sec
  return false
}
