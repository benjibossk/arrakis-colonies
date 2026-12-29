// Four more kinds of step for the shared operations: the rules, without a single game call (tested by tools/test_story.js).
// The game side is in dune_ops_acts5.js, the operations that use them in dune_story_p1.js and dune_story_p2.js.
//   posts  three squads to place on three sides: the report leaves two sides in doubt, somebody has to go and look
//   spy    a camp watched from the hills: each person is known only from the side he faces, then one thing to spoil
//   cross  open sand between shelters: noise calls the worm. The straight way lies on drum sand, the long one is watched
//   bout   a fight of guards against a champion: the right answer opens him, the wrong one costs a touch
// State: run.m8, for the step it was made for only. Everything in it can be written as JSON: a restart changes nothing.

const M8_KINDS = ['posts', 'spy', 'cross', 'bout']
const M8_SQUADS = 3, M8_MEN = 3, M8_WAVES = 3, M8_READY = 120 // posts: squads, men in each, waves, seconds to get ready
const M8_NEAR = 7, M8_HELD = 40, M8_LOOKOUT = 28, M8_GLIMPSE = 12 // posts: heart of the place, seconds it holds, blocks to the outlook
const M8_FACES = 5, M8_KNOWN = 4, M8_STARE = 4 // spy: people, how many must be known, seconds on each
const M8_BLIND = 14, M8_EYES = 48, M8_CALM = 14, M8_WARN = 3, M8_SWEEP = 6, M8_SEEN = 4 // spy: blocks, seconds, times seen that lose
const M8_SPOILS = ['guards', 'road', 'stores']
const M8_STAGES = 4, M8_ASIDE = 40, M8_DRUM = 16, M8_REST = 6 // cross: stretches, blocks from the straight line, blocks
const M8_CHANCES = 3, M8_THUMPERS = 2, M8_THUMP = 15 // cross: worms escaped, thumpers and their seconds
const M8_GUARDS = ['high', 'low', 'wide'], M8_TOUCHES = 5, M8_OPEN = 3, M8_PAUSE = 2, M8_LEFT = 20 // bout

const m8State = run => run.m8 && run.m8.step == run.step ? run.m8 : null
const m8Is = step => M8_KINDS.indexOf(step.kind) >= 0
function m8New(run, more) {
  run.m8 = Object.assign({ step: run.step, dim: '' }, more)
  return run.m8
}

// ----- posts -----
// Of three parts of the enemy, two come by one side, one by another, none by the third
function m8Plan(rnd) {
  return m3Mix([2, 1, 0], rnd)
}
function m8Posts(run, rnd) {
  const st = m8New(run, { turn: rnd() * Math.PI * 2, squads: [], phase: 'ready', wave: 0, plan: m8Plan(rnd), told: 0, seen: false, sec: 0, left: 0, sent: 0, breach: 0, calm: 0 })
  for (let i = 0; i < M8_SQUADS; i++) st.squads.push({ side: i, men: M8_MEN })
  st.told = Math.floor(rnd() * 3)
  return st
}
const m8Waves = step => step.waves || M8_WAVES
// The middle of a side, that many blocks from the place
function m8Side(st, at, side, far) {
  const a = st.turn + side * Math.PI * 2 / 3
  return { dim: at.dim, x: Math.floor(at.x + Math.cos(a) * far), z: Math.floor(at.z + Math.sin(a) * far) }
}
// How many come by each side
function m8Coming(st, total) {
  const weak = Math.floor(total / 3)
  return st.plan.map(part => part == 2 ? total - weak : part == 1 ? weak : 0)
}
// What the group knows of a side: 0, 1, 2, or -1 in doubt
const m8Knows = (st, side) => st.seen || st.phase == 'fight' || side == st.told ? st.plan[side] : -1
function m8Place(run, squad, side) {
  const st = m8State(run)
  if (!st || !st.squads || !st.squads[squad] || !(side >= 0 && side < 3)) return 'no'
  if (st.squads[squad].side == side) return 'same'
  st.squads[squad].side = side
  return 'ok'
}
// Getting ready. looks: sides where a player stands at the outlook. 'seen', 'go' (they come) or ''
function m8Waiting(run, dt, looks, now) {
  const st = m8State(run)
  st.sec += dt
  if (now || st.sec >= M8_READY) { st.phase = 'fight'; st.sec = st.breach = st.calm = 0; return 'go' }
  if (st.seen || !looks.some(side => side != st.told)) return ''
  st.seen = true
  return 'seen'
}
// The fight. foes: standing near or on their way, close: those in the heart of the place. 'lost', 'beaten', 'won', 'breach' or ''
function m8Fighting(run, dt, foes, close, rnd) {
  const st = m8State(run), old = st.breach
  st.breach = close > 0 ? st.breach + dt : Math.max(0, st.breach - dt)
  if (st.breach >= M8_HELD) return 'lost'
  st.left = foes
  // a wave is beaten when nobody has been seen for five seconds: those of a chunk that just came back show up late
  st.calm = foes > 0 ? 0 : st.calm + dt
  if (st.calm < 5) return old == 0 && st.breach > 0 ? 'breach' : ''
  st.wave++
  if (st.wave >= m8Waves(opsNow(run))) return 'won'
  st.phase = 'ready'
  st.sec = st.breach = st.calm = st.left = st.sent = 0
  st.plan = m8Plan(rnd)
  st.told = Math.floor(rnd() * 3)
  st.seen = false
  // one man back in each squad: a squad thrown away stays weak
  st.squads.forEach(q => { q.men = Math.min(M8_MEN, q.men + 1) })
  return 'beaten'
}

// ----- spy -----
const m8Spy = (run, rnd) => m8New(run, { turn: rnd() * Math.PI * 2, spots: [], known: [], stare: [], phase: 'calm', sec: 0, seen: 0, owed: false, spoil: '' })
// The way number i looks, as an angle on the ground
const m8Faces = (st, i) => st.turn + i * Math.PI * 2 / M8_FACES
// Does somebody at x, z stand on the side number i faces? Seventy degrees each way: the camp has to be walked round
function m8Front(st, i, x, z) {
  const spot = st.spots[i]
  if (!spot) return false
  const a = m8Faces(st, i), dx = x - spot[0], dz = z - spot[2], d = Math.hypot(dx, dz)
  return d > 0 && (dx * Math.cos(a) + dz * Math.sin(a)) / d >= 0.34
}
// who: the numbers looked at from the front this second. Returns those just known
function m8Stare(run, dt, who) {
  const st = m8State(run), fresh = []
  who.forEach(i => {
    if (st.known.indexOf(i) >= 0) return
    st.stare[i] = (st.stare[i] || 0) + dt
    if (st.stare[i] < M8_STARE) return
    st.known.push(i)
    fresh.push(i)
  })
  return fresh
}
// Where one of them stands, out of the places tried ([x, y, z]): neither in a hole nor on a roof, to be seen from the hills
const m8Stand = tried => tried.slice().sort((a, b) => a[1] - b[1])[Math.floor(tried.length / 2)]
const m8Ripe = st => st.known.length >= M8_KNOWN
// The sentries: calm, a warning, then they look round. eyes: { d, low, clear }. '', 'warn', 'sweep', 'calm', 'seen' or 'lost'
function m8Sentries(run, dt, eyes) {
  const st = m8State(run)
  st.sec += dt
  const caught = eyes.some(q => q.clear && (q.d < M8_BLIND || (st.phase == 'sweep' && q.d <= M8_EYES && !q.low)))
  if (caught && !(st.grace > 0)) {
    // a hooded face is half recognised at a distance (cibus hood, dune_handarms.js)
    st.seen += eyes.some(q => q.clear && (q.d < M8_BLIND || (st.phase == 'sweep' && q.d <= M8_EYES && !q.low && !q.hood))) ? 1 : 0.5
    st.owed = true
    st.phase = 'calm'
    st.sec = 0
    st.grace = 12
    return st.seen >= M8_SEEN ? 'lost' : 'seen'
  }
  st.grace = Math.max(0, (st.grace || 0) - dt)
  const time = { calm: M8_CALM, warn: M8_WARN, sweep: M8_SWEEP }[st.phase]
  if (st.sec < time) return ''
  st.sec = 0
  st.phase = { calm: 'warn', warn: 'sweep', sweep: 'calm' }[st.phase]
  return st.phase
}
// One thing to spoil, for the steps after this one (`turns`)
function m8Spoil(run, what) {
  const st = m8State(run)
  if (!st || !st.known || st.spoil || M8_SPOILS.indexOf(what) < 0) return 'no'
  if (!m8Ripe(st)) return 'early'
  st.spoil = what
  run.flags = (run.flags || []).concat(['spy.' + what])
  return 'ok'
}

// ----- cross -----
function m8Cross(run, from, at, rnd) {
  const d = Math.max(1, Math.hypot(at.x - from.x, at.z - from.z)), ux = (at.x - from.x) / d, uz = (at.z - from.z) / d, stops = []
  let side = rnd() < 0.5 ? 1 : -1
  for (let k = 1; k <= M8_STAGES; k++) {
    let x = from.x + (at.x - from.x) * k / M8_STAGES, z = from.z + (at.z - from.z) * k / M8_STAGES, straight = [Math.floor(x), Math.floor(z)]
    stops.push(k == M8_STAGES ? [straight] : [straight, [Math.floor(x - uz * M8_ASIDE * side), Math.floor(z + ux * M8_ASIDE * side)]])
  }
  return m8New(run, { from: [from.x, from.z], to: [at.x, at.z], stops: stops, at: 0, last: [from.x, from.z], noise: 0, drums: M8_THUMPERS, quiet: 0, chances: M8_CHANCES, owed: false, over: false })
}
// Shelters: where the way began, the last one reached, those of the stretch and the end
function m8Sheltered(st, x, z) {
  return [st.last].concat(st.stops[Math.min(st.at, st.stops.length - 1)]).some(c => Math.hypot(c[0] - x, c[1] - z) <= M8_REST)
}
// Drum sand lies along the straight line, but for the first and the last blocks
function m8Drum(st, x, z) {
  const dx = st.to[0] - st.from[0], dz = st.to[1] - st.from[1], d = Math.max(1, Math.hypot(dx, dz))
  const along = ((x - st.from[0]) * dx + (z - st.from[1]) * dz) / d, aside = Math.abs((x - st.from[0]) * dz - (z - st.from[1]) * dx) / d
  return along > M8_DRUM && along < d - M8_DRUM && aside < M8_DRUM
}
// Is somebody at x, z on the way? The straight line, the way round and some ground beside: whoever works farther off has
// nothing to do with the crossing, makes no noise in it and is not thrown back
function m8OnWay(st, x, z) {
  const dx = st.to[0] - st.from[0], dz = st.to[1] - st.from[1], d2 = Math.max(1, dx * dx + dz * dz)
  const k = Math.max(0, Math.min(1, ((x - st.from[0]) * dx + (z - st.from[1]) * dz) / d2))
  return Math.hypot(x - st.from[0] - k * dx, z - st.from[1] - k * dz) <= M8_ASIDE + 25
}
// How loud is somebody who goes at that speed (blocks a second)?
function m8Loud(speed, low, ride) {
  if (speed < 0.4) return 0
  if (ride) return 12
  return low ? 1 : speed > 4.9 ? 10 : 4
}
// walkers: { x, z, speed, low, ride }. '', 'half' (it listens), 'worm' or 'lost'
function m8Walking(run, dt, walkers) {
  const st = m8State(run), out = walkers.filter(w => !m8Sheltered(st, w.x, w.z)), old = st.noise
  if (st.quiet > 0) { st.quiet = Math.max(0, st.quiet - dt); return '' }
  const loud = out.map(w => m8Loud(w.speed, w.low, w.ride) * (m8Drum(st, w.x, w.z) ? 2.5 : 1)).filter(n => n > 0)
  const most = loud.reduce((a, b) => Math.max(a, b), 0)
  const change = most > 0 ? most * (1 + 0.15 * (loud.length - 1)) : out.length ? -8 : -15
  st.noise = Math.max(0, Math.min(100, st.noise + change * dt))
  if (st.noise < 100) return old < 60 && st.noise >= 60 ? 'half' : ''
  st.noise = 0
  st.chances--
  return st.chances > 0 ? 'worm' : 'lost'
}
// Somebody on foot stands in a shelter of the stretch. '', 'straight', 'aside' or 'over'
function m8Reach(run, x, z) {
  const st = m8State(run), stop = st.over ? [] : st.stops[st.at], i = stop.map(c => Math.hypot(c[0] - x, c[1] - z) <= M8_REST).indexOf(true)
  if (i < 0) return ''
  st.last = stop[i]
  st.at++
  if (st.at >= st.stops.length) { st.over = true; return 'over' }
  if (i == 1) st.owed = true // the long way is watched
  return i == 1 ? 'aside' : 'straight'
}
function m8Thump(run) {
  const st = m8State(run)
  if (!st || !st.stops || st.drums < 1 || st.quiet > 0) return 'no'
  st.drums--
  st.quiet = M8_THUMP
  return 'ok'
}

// ----- bout -----
const m8Fresh = () => ({ who: '', given: 0, got: 0, phase: 'wait', guard: '', next: '', sec: 0, fast: 0, hits: 0, gone: 0 })
const m8Bout = run => m8New(run, m8Fresh())
// Touches to give: a group takes turns, and the champion rests less
// a step may ask for fewer touches (`touches`): the man was watched beforehand
const m8Need = run => ((run.id && opsNow(run) || {}).touches || M8_TOUCHES) + Math.min(3, Math.floor((Math.max(1, run.n) - 1) / 2))
const m8Sight = (run, st) => Math.max(2, ({ story: 4, harsh: 2 }[run.diff] || 3) - st.fast)
function m8Accept(run, who) {
  const st = m8State(run)
  if (!st || st.phase === undefined || st.guard === undefined || (st.who && st.who != who)) return 'no'
  if (st.who == who) return 'same'
  Object.assign(st, { who: who, given: 0, got: 0, phase: 'rest', sec: 0, fast: 0, hits: 0, gone: 0, guard: '', next: '' })
  return 'ok'
}
// high: under it. low: out of its reach. wide: inside it
function m8Answer(guard, d, low) {
  return guard == 'high' ? low : guard == 'low' ? d > 5 : d < 2.6
}
// foe: { d, low } of the one who fights, or null when he is not there. '', 'left', 'guard', 'feint', 'open', 'touched', 'lost', 'rest'
function m8Fencing(run, dt, foe, rnd) {
  const st = m8State(run)
  if (!st.who) return ''
  if (!foe) {
    st.gone += dt
    if (st.gone < M8_LEFT) return ''
    Object.assign(st, { who: '', phase: 'wait', given: 0, got: 0, gone: 0 })
    return 'left'
  }
  st.gone = 0
  st.sec += dt
  if (st.phase == 'rest') {
    if (st.sec < M8_PAUSE) return ''
    st.phase = 'guard'
    st.sec = 0
    st.guard = M8_GUARDS[Math.floor(rnd() * 3)]
    // from his third touch on he may begin one guard and end another
    st.next = st.given >= 3 && rnd() < 0.5 ? M8_GUARDS[(M8_GUARDS.indexOf(st.guard) + 1 + Math.floor(rnd() * 2)) % 3] : ''
    return 'guard'
  }
  if (st.phase == 'guard') {
    if (st.next && st.sec >= 1) { st.guard = st.next; st.next = ''; st.sec = 0; return 'feint' }
    if (st.sec < m8Sight(run, st)) return ''
    st.sec = 0
    if (m8Answer(st.guard, foe.d, foe.low)) { st.phase = 'open'; st.hits = 0; return 'open' }
    st.phase = 'rest'
    st.fast = 0
    st.got++
    return st.got >= M8_TOUCHES ? 'lost' : 'touched'
  }
  if (st.sec < M8_OPEN) return ''
  st.phase = 'rest'
  st.sec = 0
  return 'rest'
}
// A blow of the one who fights. The first of an opening counts; a second one counts too, and the next guards are shorter
function m8Strike(run, who) {
  const st = m8State(run)
  if (!st || !st.who || st.who != who || st.phase != 'open' || st.hits >= 2) return 'no'
  st.hits++
  st.given++
  st.fast = st.hits == 2 ? 1 : 0
  return st.given >= m8Need(run) ? 'won' : st.hits == 2 ? 'pressed' : 'hit'
}

// Is the step over? Called by m3Done for the kinds it does not know
function m8Done(run) {
  const step = opsNow(run), st = m8State(run)
  if (!st) return false
  if (step.kind == 'posts') return st.wave >= m8Waves(step)
  if (step.kind == 'spy') return !!st.spoil
  if (step.kind == 'cross') return st.over
  if (step.kind == 'bout') return st.given >= m8Need(run)
  return false
}
