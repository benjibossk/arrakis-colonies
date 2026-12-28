// Four more kinds of step for the shared operations: the rules, without a single game call (tested by tools/test_story.js).
// The game side is in dune_ops_acts.js, the operations that use them in dune_story_m1.js and dune_story_m2.js.
//   trail  follow tracks from `from` to the place, `signs` times: two signs each time, only one carries the mark of the quarry
//   judge  one of four people is the one looked for: three clues around the place, what each of them says, one mistake allowed
//   guard  after a `build` in the same place: keep half of what was just built standing, `sec` seconds, against `waves`
//   drive  bring a lent buggy and its jars from `from` to the place: too fast, or too steep a fall, and a jar breaks
// State: run.m3, for the step it was made for only. Everything in it can be written as JSON: a restart changes nothing.

const M3_MARKS = ['deep', 'light', 'water', 'thread']
const M3_ROLES = ['porter', 'cook', 'groom', 'clerk']
const M3_TRAITS = ['smell', 'hand', 'came'] // three families of three
const M3_JARS = 8, M3_NEED = 4
const M3_FAST = 6.5, M3_FALL = 3 // blocks a second: a buggy does 8 to 10 when nobody holds it back
const M3_LOW = 60 // seconds with too little standing before the work is lost
const M3_TEAR = 20 // seconds a soldier needs against one block

const m3State = run => run.m3 && run.m3.step == run.step ? run.m3 : null
function m3Mix(list, rnd) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), kept = out[i]
    out[i] = out[j]
    out[j] = kept
  }
  return out
}

// ----- trail -----
// The points stand along the way, up to 35 blocks aside; the last one is the place itself
function m3Trail(run, from, to, rnd) {
  const n = opsNow(run).signs, dx = to.x - from.x, dz = to.z - from.z, d = Math.max(1, Math.hypot(dx, dz))
  let looks = m3Mix(M3_MARKS, rnd), points = []
  for (let k = 1; k <= n; k++) {
    let aside = k == n ? 0 : (rnd() * 2 - 1) * Math.min(35, d / n / 2)
    points.push([Math.round(from.x + dx * k / n - dz / d * aside), Math.round(from.z + dz * k / n + dx / d * aside)])
  }
  run.m3 = { step: run.step, look: looks[0], points: points, last: [Math.floor(from.x), Math.floor(from.z)], at: 0, other: looks[1], first: rnd() < 0.5, marks: [], wrong: 0, owed: false }
  return run.m3
}
// what sign i (0 or 1) of the present point shows
const m3Shows = (st, i) => (i == 0) == st.first ? st.look : st.other
function m3Follow(run, i, rnd) {
  const st = m3State(run)
  if (!st || !st.points || !st.marks[i] || st.marks[i][3]) return 'no'
  if (m3Shows(st, i) != st.look) {
    st.wrong++
    st.owed = true
    return 'wrong'
  }
  st.last = st.points[st.at]
  st.at++
  st.first = rnd() < 0.5
  st.other = m3Mix(M3_MARKS.filter(l => l != st.look), rnd)[0]
  return 'ok'
}
// the way from the last point to the next one, as one of eight directions: no distance
function m3Dir(a, b) {
  const dirs = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
  return dirs[(Math.round(Math.atan2(b[0] - a[0], a[1] - b[1]) / (Math.PI / 4)) + 8) % 8]
}

// ----- judge -----
// Each of the three others shares two traits with the guilty one: two clues leave two people, three leave one
function m3Judge(run, rnd) {
  const truth = M3_TRAITS.map(() => Math.floor(rnd() * 3)), roles = m3Mix(M3_ROLES, rnd)
  let looks = [truth]
  M3_TRAITS.forEach((f, i) => { looks.push(truth.map((v, k) => k == i ? (v + 1 + Math.floor(rnd() * 2)) % 3 : v)) })
  looks = m3Mix(looks, rnd)
  run.m3 = { step: run.step, truth: truth, men: looks.map((t, i) => ({ role: roles[i], t: t, out: false })), read: [false, false, false], marks: [], wrong: 0, owed: false, named: false }
  return run.m3
}
const m3Trait = (family, v) => M3_TRAITS[family] + '.' + v
function m3Accuse(run, i) {
  const st = m3State(run)
  if (!st || !st.men || !st.men[i] || st.men[i].out || st.named) return 'no'
  if (st.men[i].t.join() == st.truth.join()) {
    st.named = true
    return 'ok'
  }
  st.men[i].out = true
  st.wrong++
  st.owed = true
  return st.wrong > 1 ? 'lost' : 'wrong'
}

// ----- guard -----
const m3Work = run => Math.ceil(opsNow(run).count / 2)
function m3Guard(run) {
  run.m3 = { step: run.step, low: 0, tear: {}, standing: 0, marks: [] }
  if (!run.work) run.work = []
  return run.m3
}
// Too little standing: a minute to put it back, counted once the attack has begun
function m3Stands(run, sec, standing) {
  const st = m3State(run)
  st.standing = standing
  if (standing >= m3Work(run)) st.low = 0
  else if (run.wave > 0) st.low += sec
  return st.low < M3_LOW
}
// One soldier at one block; true when the block falls
function m3Tear(st, spot) {
  st.tear[spot] = (st.tear[spot] || 0) + 1
  if (st.tear[spot] < M3_TEAR) return false
  delete st.tear[spot]
  return true
}

// ----- drive -----
function m3Drive(run, from) {
  run.m3 = { step: run.step, jars: M3_JARS, cart: [from.x, null, from.z], fast: 0, gone: 0, cool: 0, home: false, again: false, marks: [] }
  return run.m3
}
// One second of road, from the last place of the cart to this one: 'break', 'empty' (a new load is needed) or ''
function m3Road(st, x, y, z) {
  const old = st.cart, speed = Math.hypot(x - old[0], z - old[2]), fall = old[1] === null ? 0 : old[1] - y
  st.cart = [x, y, z]
  st.speed = speed
  // carried by something else than its wheels (a command, the men who lift it)
  if (old[1] === null || speed > 24) { st.fast = 0; return '' }
  st.fast = speed > M3_FAST ? st.fast + 1 : 0
  if (st.fast < 2 && fall <= M3_FALL) return ''
  st.fast = 0
  st.jars--
  return st.jars < M3_NEED ? 'empty' : 'break'
}

// Is the step over? Called by opsDone for the kinds it does not know
function m3Done(run, facts) {
  const step = opsNow(run), st = m3State(run)
  if (typeof wrIs == 'function' && wrIs(step)) return wrDone(run) // dune_written_engine.js
  if (typeof m7Is == 'function' && m7Is(step)) return m7Done(run) // dune_story_n0.js
  if (typeof m8Is == 'function' && m8Is(step)) return m8Done(run) // dune_story_p0.js
  if (typeof m9Is == 'function' && m9Is(step)) return m9Done(run) // dune_story_q0.js
  if (typeof m10Is == 'function' && m10Is(step)) return m10Done(run) // dune_story_r0.js
  if (!st) return false
  if (step.kind == 'trail') return st.at >= step.signs
  if (step.kind == 'judge') return st.named
  if (step.kind == 'guard') return run.held >= step.sec && st.standing >= m3Work(run)
  if (step.kind == 'drive') return st.home && st.jars >= M3_NEED
  return false
}
