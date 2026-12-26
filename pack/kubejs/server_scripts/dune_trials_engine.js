// Trials of flying machines: rules only, tested with node (tools/test_trials.js). The game side is dune_trials.js.
// A client asks for a machine that DOES something in the air. Nothing is asked of the pilot: the proofs are weights,
// angles, heights and seconds, read on the craft by itself. Every figure comes from the physics of the craft (Sable) or
// from its propellers and burners (Aeronautics); what cannot be read is not asked.
// A trial is a list of phases. A phase is won when its conditions hold together for 'hold' seconds, within 'limit' seconds.
// When one slips, the count starts again: nothing is lost before the limit. Only a 'never' ends the trial at once.

const FLY = {
  rate: 5,         // solari for a planned minute, as the commissions
  step: 5,         // ticks between two looks, during a trial only
  crowd: 4,        // players counted at most in the figures
  grace: 3,        // seconds to put the remote away once a phase starts
  loadCells: 4096, // the largest load that is searched
  used: 80, history: 6
}
// min: planned minutes per step. rules: read before the start, [key, numbers...]. more: added to the first number of a rule
// for each player after the first. phases: { k, limit, hold, need, never, ref }; ref 'phase' measures from the start of the
// phase instead of the start of the count.
const FLY_CARDS = {
  haul: { era: 1, client: 'cms.client.choam', load: true, min: [15, 40, 10], more: { load: 75 },
    rules: [['load', 150], ['ratio', 50], ['linked']],
    phases: [{ k: 'lift', limit: 240, hold: 15, need: [['load_rise', 12], ['high', 8], ['tilt', 20]] }] },
  spotter: { era: 1, client: 'fly.client.crew', min: [12, 25, 10], more: { mass: 40 },
    rules: [['mass', 100], ['no_props'], ['no_float']],
    phases: [{ k: 'watch', limit: 300, hold: 60, need: [['crewless'], ['high', 20], ['low', 45], ['still', 2], ['drift', 3]] }] },
  perch: { era: 1, client: 'cms.client.smuggler', min: [12, 28, 12], more: { span: 2 },
    rules: [['span', 11], ['narrow', 25, 5]],
    phases: [
      { k: 'stand', limit: 90, hold: 20, need: [['crewless'], ['rest'], ['tilt', 6]] },
      { k: 'up', limit: 240, hold: 5, need: [['rise', 6], ['tilt', 10]] },
      { k: 'back', limit: 300, hold: 10, need: [['seat', 2], ['rest'], ['tilt', 6]] }] },
  cradle: { era: 2, client: 'cms.client.house', load: true, min: [15, 25, 12], more: { load: 40 },
    rules: [['load', 80], ['ratio', 25], ['linked'], ['arm', 4]],
    phases: [{ k: 'carry', limit: 240, hold: 20, need: [['linked'], ['load_high', 4], ['arm', 4], ['tilt', 6]] }] },
  turn: { era: 2, client: 'cms.client.guild', min: [12, 28, 12], more: { span: 2 },
    rules: [['span', 13]],
    phases: [
      { k: 'ready', limit: 240, hold: 5, need: [['high', 4], ['spin', 2], ['tilt', 10]] },
      { k: 'turn', limit: 40, hold: 0, ref: 'phase', need: [['turned', 180]], never: [['drift', 5], ['tilt', 15]] },
      { k: 'settle', limit: 25, hold: 5, need: [['spin', 2], ['tilt', 10]] }] },
  courier: { era: 2, client: 'cms.client.landsraad', min: [14, 28, 14], more: { mass: 40 },
    rules: [['mass', 120]],
    phases: [{ k: 'run', limit: 300, hold: 20, need: [['crewless'], ['high', 4], ['fast', 2], ['still', 3], ['head', 10], ['line', 4], ['tilt', 10]] }] },
  drop: { era: 3, client: 'cms.client.smuggler', load: true, min: [16, 26, 14], more: { load: 40 },
    rules: [['load', 80], ['ratio', 25], ['linked']],
    phases: [
      { k: 'hang', limit: 240, hold: 5, need: [['linked'], ['load_high', 3], ['load_low', 10], ['tilt', 10]] },
      { k: 'release', limit: 90, hold: 0, ref: 'phase', need: [['freed'], ['parted', 2]] },
      { k: 'after', limit: 20, hold: 15, ref: 'phase', need: [], never: [['crewless'], ['tilt', 12], ['still', 6]] }] },
  rescue: { era: 3, client: 'fly.client.crew', load: true, min: [14, 24, 14], more: { load: 50 },
    rules: [['load', 100], ['linked']],
    phases: [
      { k: 'wait', limit: 150, hold: 'draw', need: [['linked'], ['load_low', 1], ['load_rest']] },
      { k: 'alarm', limit: 25, hold: 0, need: [['linked'], ['load_rise', 12]] },
      { k: 'keep', limit: 30, hold: 5, need: [['linked'], ['load_rise', 12], ['tilt', 20]] }] },
  glass: { era: 3, client: 'cms.client.planetologist', load: true, min: [15, 25, 15], more: { load: 30 },
    rules: [['load', 60], ['linked']],
    phases: [
      { k: 'raise', limit: 240, hold: 0, need: [['linked'], ['load_rise', 8]], never: [['soft', 1.5], ['load_tilt', 12]] },
      { k: 'lower', limit: 240, hold: 3, need: [['load_low', 1], ['load_rest']], never: [['soft', 1.5], ['load_tilt', 12]] },
      { k: 'free', limit: 120, hold: 3, ref: 'phase', need: [['freed'], ['parted', 3], ['load_low', 1]], never: [['soft', 1.5], ['load_tilt', 12]] }] },
  spare: { era: 4, client: 'fly.client.ix', min: [18, 40, 20], more: { props: 1, engines: 1 },
    rules: [['props', 4], ['no_gas'], ['no_float']],
    phases: [
      { k: 'fly', limit: 240, hold: 5, need: [['high', 5], ['engines', 4], ['tilt', 10]] },
      { k: 'cut', limit: 120, hold: 0, need: [['cut']] },
      { k: 'limp', limit: 120, hold: 20, need: [['cut'], ['high', 3], ['still', 3], ['tilt', 10]] }] }
}
const FLY_STEPS = ['design', 'build', 'proof']

const flyPay = id => FLY.rate * FLY_CARDS[id].min.reduce((a, b) => a + b, 0)
const flyOpen = (era, done) => Object.keys(FLY_CARDS).filter(id => FLY_CARDS[id].era <= era && !done[id])
// the figures grow with the company
function flyScale(id, n, list) {
  const more = FLY_CARDS[id].more || {}, extra = Math.max(0, Math.min(FLY.crowd, n) - 1)
  return list.map(r => more[r[0]] ? [r[0], r[1] + more[r[0]] * extra].concat(r.slice(2)) : r)
}
// a load is always a body by itself, with nothing on it that flies
const flyRules = (id, n) => [['built'], ['own']].concat(FLY_CARDS[id].load ? [['plain']] : [], flyScale(id, n, FLY_CARDS[id].rules))

// ---------- turning ----------
const flyRound = x => Math.round(x * 10) / 10
const flyTurnBy = (q, v) => {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0])
  return [v[0] + q[3] * tx + q[1] * tz - q[2] * ty, v[1] + q[3] * ty + q[2] * tx - q[0] * tz, v[2] + q[3] * tz + q[0] * ty - q[1] * tx]
}
const flyTilt = q => Math.acos(Math.max(-1, Math.min(1, flyTurnBy(q, [0, 1, 0])[1]))) * 180 / Math.PI
const flyHead = q => { const v = flyTurnBy(q, [1, 0, 0]); return Math.atan2(v[2], v[0]) * 180 / Math.PI }
const flyWrap = a => ((a % 360) + 540) % 360 - 180
const flyFar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

const flyGot = (ok, got, why) => ({ ok: !!ok, got: got === undefined || got === null ? null : typeof got == 'number' ? flyRound(got) : got, why: why || null })

// ---------- read before the start ----------
// m: { helm, other, mass, span, props, gas, float, narrow: {cells}, load: null | { same, big, engine, mass, linked, arm } }
const FLY_RULES = {
  built: m => flyGot(!m.helm, null, m.helm ? 'helm' : null),
  own: m => flyGot(!m.other, null, m.other ? 'other' : null),
  plain: m => {
    const why = !m.load ? 'no_load' : m.load.same ? 'same' : m.load.big ? 'big' : m.load.engine ? 'engine' : null
    return flyGot(!why, null, why)
  },
  load: (m, a) => flyGot(m.load && m.load.mass >= a, m.load ? m.load.mass : 0),
  ratio: (m, a) => { const r = m.load && m.mass > 0 ? 100 * m.load.mass / m.mass : 0; return flyGot(r >= a, r) },
  linked: m => flyGot(m.load && m.load.linked, null, m.load && m.load.linked ? null : 'loose'),
  arm: (m, a) => flyGot(m.load && m.load.arm >= a, m.load ? m.load.arm : 0),
  mass: (m, a) => flyGot(m.mass >= a, m.mass),
  span: (m, a) => flyGot(m.span >= a, m.span),
  props: (m, a) => flyGot(m.props >= a, m.props),
  no_props: m => flyGot(m.props == 0, m.props),
  no_gas: m => flyGot(m.gas == 0, m.gas),
  no_float: m => flyGot(!m.float),
  narrow: (m, cells, drop) => flyGot(m.narrow > 0 && m.narrow <= cells, m.narrow, m.narrow > 0 ? null : 'not_standing')
}
const flyRule = (r, m) => Object.assign({ k: r[0], need: r.slice(1) }, FLY_RULES[r[0]].apply(null, [m].concat(r.slice(1))))
const flyProof = (id, n, m) => flyRules(id, n).map(r => flyRule(r, m))

// the top a craft stands on: how many of the squares around it are not at least 'drop' lower than its feet; 0: it stands on nothing
function flyNarrow(low, ground, heights, drop) {
  if (Math.abs(low - ground) > 1.5) return 0
  return Math.max(1, heights.filter(h => h > low - drop).length)
}

// ---------- the trial ----------
// s: a look at the craft { t, x, y, z, low, ground, tilt, head, crew, engines: [{ id, on, push }], load: null | { x, y, z, low, ground, tilt, linked } }
// speeds are measured over about a second of these looks, never taken from one instant
const flyHigh = s => s.low - s.ground
const flyStrong = s => { const sum = s.engines.reduce((a, e) => a + (e.on ? e.push : 0), 0); return s.engines.filter(e => e.on && e.push >= sum * 0.05 && e.push > 0) }
const FLY_LOOKS = {
  high: (s, a) => flyGot(flyHigh(s) >= a[0], flyHigh(s)),
  low: (s, a) => flyGot(flyHigh(s) <= a[0], flyHigh(s)),
  tilt: (s, a) => flyGot(s.tilt <= a[0], s.tilt),
  still: (s, a, ref) => flyGot(Math.abs(s.y - ref.y) <= a[0], Math.abs(s.y - ref.y)),
  drift: (s, a, ref) => flyGot(flyFar(s, ref) <= a[0], flyFar(s, ref)),
  rise: (s, a, ref, run) => flyGot(s.y - run.o.y >= a[0], s.y - run.o.y),
  seat: (s, a, ref, run) => { const d = Math.max(Math.abs(s.y - run.o.y), flyFar(s, run.o)); return flyGot(d <= a[0], d) },
  rest: s => flyGot(s.v.all <= 0.2, s.v.all),
  spin: (s, a) => flyGot(Math.abs(s.v.spin) <= a[0], Math.abs(s.v.spin)),
  turned: (s, a, ref, run) => flyGot(Math.abs(run.turned) >= a[0], Math.abs(run.turned)),
  fast: (s, a) => flyGot(s.v.flat >= a[0], s.v.flat),
  head: (s, a, ref) => { const d = Math.abs(flyWrap(s.head - ref.head)); return flyGot(d <= a[0], d) },
  // the course is what the first eight blocks drew; from there the craft must stay on it
  line: (s, a, ref) => {
    if (!ref.way && flyFar(s, ref) >= 8) ref.way = [(s.x - ref.x) / flyFar(s, ref), (s.z - ref.z) / flyFar(s, ref)]
    const d = ref.way ? Math.abs((s.x - ref.x) * ref.way[1] - (s.z - ref.z) * ref.way[0]) : 0
    return flyGot(d <= a[0], d)
  },
  crewless: s => flyGot(!s.crew, null, s.crew || null),
  linked: s => flyGot(s.load.linked, null, s.load.linked ? null : 'loose'),
  freed: s => flyGot(!s.load.linked, null, s.load.linked ? 'hooked' : null),
  arm: (s, a) => flyGot(flyFar(s, s.load) >= a[0], flyFar(s, s.load)),
  load_rise: (s, a, ref, run) => flyGot(s.load.y - run.o.load.y >= a[0], s.load.y - run.o.load.y),
  load_high: (s, a) => flyGot(flyHigh(s.load) >= a[0], flyHigh(s.load)),
  load_low: (s, a) => flyGot(flyHigh(s.load) <= a[0], flyHigh(s.load)),
  load_rest: s => flyGot(s.v.load <= 0.2, s.v.load),
  load_tilt: (s, a) => flyGot(s.load.tilt <= a[0], s.load.tilt),
  soft: (s, a) => flyGot(Math.abs(s.v.loadY) <= a[0], Math.abs(s.v.loadY)),
  parted: (s, a, ref) => { const d = (s.y - s.load.y) - (ref.y - ref.load.y); return flyGot(d >= a[0], d) },
  engines: (s, a) => flyGot(flyStrong(s).length >= a[0], flyStrong(s).length),
  cut: (s, a, ref, run) => { const e = s.engines.find(x => x.id == run.drawn); return flyGot(!e || !e.on, null, e && e.on ? 'turning' : null) }
}
// the engine that carries the most is the one to lose: a small one beside the others would prove nothing
const flyDraw = s => s.engines.filter(e => e.on).reduce((a, e) => !a || e.push > a.push ? e : a, null)

// luck: 0 to 1, for the moment of the alarm
const flyBegin = (id, n, luck) => ({ id: id, n: n, i: 0, o: null, p0: null, from: null, best: 0, turned: 0, wait: 5 + Math.floor(15 * luck), last: [], drawn: null, lack: null })

function flySpeeds(run, s) {
  const a = run.last.length ? run.last[0] : s, b = run.last.length ? run.last[run.last.length - 1] : s, dt = Math.max(0.05, s.t - a.t)
  run.turned += flyWrap(s.head - b.head)
  let turned = 0
  run.last.concat([s]).forEach((x, i, all) => { if (i) turned += flyWrap(x.head - all[i - 1].head) })
  s.v = {
    all: Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) / dt, flat: flyFar(s, a) / dt, spin: turned / dt,
    loadY: s.load ? (s.load.y - a.load.y) / dt : 0,
    load: s.load ? Math.hypot(s.load.x - a.load.x, s.load.y - a.load.y, s.load.z - a.load.z) / dt : 0
  }
  run.last.push(s)
  while (run.last.length > 2 && s.t - run.last[1].t >= 1) run.last.shift()
}
const flyPhase = run => FLY_CARDS[run.id].phases[run.i]
const flyHoldOf = run => flyPhase(run).hold == 'draw' ? run.wait : flyPhase(run).hold

// One look. Returns null while it goes on, { won: true }, or { bad: [results] }. run.now says where it stands.
function flyLook(run, s) {
  if (!run.o) run.o = s
  flySpeeds(run, s)
  const phase = flyPhase(run)
  if (!run.p0) { run.p0 = s; run.from = null; run.best = 0; run.turned = 0; run.lack = null; run.broke = [] }
  const see = (list, ref) => flyScale(run.id, run.n, list).map(r => Object.assign({ k: r[0], need: r.slice(1) }, FLY_LOOKS[r[0]](s, r.slice(1), ref, run)))
  const since = s.t - run.p0.t
  const broken = see(phase.never || [], run.p0).filter(r => !r.ok && (r.k != 'crewless' || since >= FLY.grace))
  if (broken.length) return { bad: broken }
  const lack = see(phase.need, phase.ref == 'phase' ? run.p0 : run.from || s).filter(r => !r.ok)
  const hold = flyHoldOf(run)
  // what ended the longest count is told at the end, with what fails at that moment
  if (lack.length) { if (run.from && s.t - run.from.t >= run.best) run.broke = lack; run.from = null; run.lack = lack } else if (!run.from) run.from = s
  const held = run.from ? s.t - run.from.t : 0
  run.best = Math.max(run.best, held)
  run.now = { k: phase.k, held: Math.floor(held), hold: hold, secret: phase.hold == 'draw', left: Math.max(0, Math.ceil(phase.limit - since)), lack: lack }
  if (run.from && held >= hold) {
    if (run.i + 1 >= FLY_CARDS[run.id].phases.length) return { won: true }
    run.i++
    run.p0 = null
    if (flyPhase(run).k == 'cut') run.drawn = flyDraw(s).id
    return null
  }
  if (since < phase.limit) return null
  let bad = lack.length ? lack : run.lack || []
  bad = bad.concat(run.broke.filter(r => !bad.some(x => x.k == r.k)))
  return { bad: hold ? bad.concat([{ k: 'held', need: [hold], ok: false, got: Math.floor(run.best), why: null }]) : bad }
}

// ---------- the work under way ----------
const flyStart = (id, n) => ({ id: id, n: n, stage: 'design', tries: 0, sec: 0, players: {}, log: [], craft: null, load: null })
// closes the step under way and opens the next one; a step never comes back
function flyStage(t, stage) {
  const order = FLY_STEPS.concat(['done'])
  if (order.indexOf(stage) <= order.indexOf(t.stage)) return
  t.log.push({ step: t.stage, sec: Math.round(t.sec), min: FLY_CARDS[t.id].min[FLY_STEPS.indexOf(t.stage)], players: t.players })
  t.stage = stage
  t.sec = 0
  t.players = {}
}
