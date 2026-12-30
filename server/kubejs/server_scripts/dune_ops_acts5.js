// The four kinds of step of the fifth lot in the game (posts, spy, cross, bout). Their rules are in dune_story_p0.js.
// dune_story_m0.js calls m8Done; dune_ops_acts.js calls m8Second, m8Sweep, m8Aim and m8Detail; m7Patrol and m7Send come from
// dune_ops_acts4.js. In the world: soldiers and people, all tagged dop. No block is set by these steps.

const M8_CAMP = 14, M8_START = 34 // posts: blocks from the place to a squad, and to where the enemy starts
const M8_TAG = 'dop_m8'

// ---------- those who stand there ----------
const m8Mine = (s, run, st, tag) => opsSoldiers(s, st.dim, tag).filter(en => en.getTags().contains(OPS_SESSION) == true && en.getTags().contains(opsRunTag(run)) == true)
function m8Call(s, run, st, troop, key, side, tags, x, y, z, more) {
  const all = ['dop', OPS_SESSION, opsRunTag(run), M8_TAG, 'dop_m8s' + run.step].concat(tags), kind = troop.split('@')
  opsCmd(s, st.dim, `summon dune_creatures:${kind[0]} ${x} ${y} ${z} {Tags:[${all.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],` +
    `PersistenceRequired:1b,CustomNameVisible:1b,CustomName:'${opsDressed(key, kind[1])}'${opsHands(kind[1], true)}${more || ''}}`)
}
// Those of a step that is no longer played (those of a finished mission go with opsSweep)
function m8Sweep(s, data) {
  const run = opsLive(data) ? data.run : null
  opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, M8_TAG).forEach(en => {
      if (!run || !m8Is(opsNow(run)) || en.getTags().contains('dop_m8s' + run.step) != true) en.discard()
    })
  })
}
const m8Dust = (s, dim, x, y, z, what, n) => opsCmd(s, dim, `particle minecraft:${what} ${x} ${y} ${z} 0.1 0.8 0.1 0 ${n} force`)

// ---------- every second ----------
// false: the mission is lost
function m8Second(s, run, step, at, players, dt) {
  if (run.m8 && run.m8.step != run.step) {
    run.m8 = null
    m8Sweep(s, opsLoad(s))
  }
  if (!m8Is(step)) return true
  let st = m8State(run)
  if (!st) {
    let first = step.from ? run.places[step.from] : at
    if (!players.some(p => opsFar(p, first) <= M7_SIGHT) || !opsLoaded(s, first)) return true
    if (step.kind == 'posts') st = m8Posts(run, Math.random)
    if (step.kind == 'spy') st = m8Spy(run, Math.random)
    if (step.kind == 'cross') st = m8Cross(run, first, at, Math.random)
    if (step.kind == 'bout') st = m8Bout(run)
    st.dim = at.dim
    opsMem.m8pos = {}
    s.tell(m8Rule(run, step).color('gold'))
    if (step.kind == 'posts') m8Report(s, run, st, at, players)
  }
  if (step.kind == 'cross') return m8Crossing(s, run, st, step, at, players, dt)
  if (!opsLoaded(s, at) || !players.some(p => opsFar(p, at) <= OPS_WAKE)) return true
  if (step.kind == 'posts') return m8Posting(s, run, st, step, at, players, dt)
  if (step.kind == 'spy') return m8Spying(s, run, st, step, at, players, dt)
  return m8Bouting(s, run, st, step, at, players, dt)
}

// ---------- posts ----------
const m8Way = (st, at, side) => { const c = m8Side(st, at, side, 40); return 'op.dir.' + m3Dir([at.x, at.z], [c.x, c.z]) }
// each wave is a third larger than the first: squads left where they stood hold one, not three
const m8Total = (run, step) => Math.round(opsGuards(step, run.n, run.diff) * (1 + m8State(run).wave / 3))
// What is known of each side, and one row of buttons for each squad
function m8Report(s, run, st, at, players) {
  players.forEach(p => {
    p.tell(TR('m8.posts.wave', String(Math.min(st.wave + 1, m8Waves(opsNow(run)))), String(m8Waves(opsNow(run)))).color('gold'))
    ;[0, 1, 2].forEach(side => {
      let know = m8Knows(st, side)
      p.tell(TR('m8.posts.side', TR(m8Way(st, at, side)), TR('m8.posts.' + (know < 0 ? 'doubt' : ['none', 'few', 'many'][know]))).color(know < 0 ? 'yellow' : know == 2 ? 'red' : 'gray'))
    })
    st.squads.forEach((q, i) => {
      let row = [Object.assign(TO('m8.posts.squad', String(i + 1), String(q.men)), { color: 'yellow' }), ' ']
      ;[0, 1, 2].forEach(side => row.push(dvButton(m8Way(st, at, side), q.side == side ? 'green' : 'gray', `/dune_m8 send ${i + 1} ${side + 1}`), '  '))
      dvTellraw(s, p, row)
    })
    if (st.phase == 'ready') dvTellraw(s, p, [dvButton('m8.posts.ready', 'aqua', '/dune_m8 ready')])
  })
}
// Each squad as many as it should be, on its side
function m8Muster(s, run, st, step, at) {
  st.squads.forEach((q, i) => {
    const post = m8Side(st, at, q.side, M8_CAMP)
    if (!opsLoaded(s, post)) return
    const men = m8Mine(s, run, st, 'dop_m8g' + i)
    men.slice(q.men).forEach(en => en.discard())
    for (let k = men.length; k < q.men; k++) {
      let spot = opsSpot(s, post, 3)
      m8Call(s, run, st, step.friends || 'atreides_trooper', 'm8.squad.' + (i + 1), 'ours', ['dop_m8g' + i], spot[0], spot[1], spot[2])
    }
  })
}
function m8March(s, run, st, at, i) {
  const post = m8Side(st, at, st.squads[i].side, M8_CAMP)
  m8Mine(s, run, st, 'dop_m8g' + i).forEach((en, k) => {
    const x = post.x + k * 2 - 2, z = post.z
    en.frontOrder('hold', x, opsHigh(s, post, x, z), z, '')
  })
}
// The wave, by its sides: after a restart those who were left, all by the strong side
function m8Attack(s, run, st, step, at, back) {
  const coming = back ? st.plan.map(part => part == 2 ? st.left : 0) : m8Coming(st, m8Total(run, step))
  const from = coming.map((n, side) => m8Side(st, at, side, M8_START))
  if (from.some((c, side) => coming[side] > 0 && !opsLoaded(s, c))) return false
  let came = 0
  coming.forEach((n, side) => { if (n > 0) came += opsWave(s, run, step, from[side], n, 'attack') })
  s.scheduleInTicks(5, () => m8Charge(s, run, at, 0))
  st.sent = st.left = came
  return true
}
function m8Charge(s, run, at, beyond) {
  opsSoldiers(s, at.dim, 'dop_foe' + run.step).forEach(en => { if (Math.hypot(en.x - at.x, en.z - at.z) >= beyond) en.frontOrder('attack', at.x, opsHigh(s, at, at.x, at.z), at.z, '') })
}
function m8Posting(s, run, st, step, at, players, dt) {
  if (!opsMem.ready.m8) {
    opsMem.ready.m8 = true
    opsMem.m8thin = [0, 0, 0]
    m8Muster(s, run, st, step, at)
    // the enemies of before a restart went with it
    if (st.phase == 'fight' && st.left > 0) st.sent = 0
    return true
  }
  if (st.phase == 'ready') {
    if (opsMem.clock % 5 == 0) m8Muster(s, run, st, step, at)
    let looks = [0, 1, 2].filter(side => players.some(p => opsFar(p, m8Side(st, at, side, M8_LOOKOUT)) <= M8_GLIMPSE))
    let out = m8Waiting(run, dt, looks, false)
    if (out == 'seen') { s.tell(TR('m8.posts.seen').color('green')); m8Report(s, run, st, at, players) }
    if (out == 'go') s.tell(TR('m8.posts.go').color('red'))
    if (opsMem.clock % 2 == 0) [0, 1, 2].forEach(side => {
      const c = m8Side(st, at, side, M8_LOOKOUT)
      if (m8Knows(st, side) < 0 && opsLoaded(s, c)) m8Dust(s, st.dim, c.x + 0.5, opsHigh(s, c, c.x, c.z) + 1.5, c.z + 0.5, 'end_rod', 6)
    })
    players.forEach(p => { if (opsFar(p, at) < 90) p.setStatusMessage(TR('m8.posts.wait', opsTime(Math.max(0, M8_READY - st.sec))).color('yellow')) })
    return true
  }
  if (!st.sent) {
    m8Attack(s, run, st, step, at, st.left > 0)
    return true
  }
  const foes = m8Mine(s, run, st, 'dop_foe' + run.step), out = m8Fighting(run, dt, foes.length, foes.filter(en => Math.hypot(en.x - at.x, en.z - at.z) <= M8_NEAR).length, Math.random)
  if (out == 'lost') { s.tell(TR('m8.posts.lost').color('red')); return false }
  if (out == 'breach') s.tell(TR('m8.posts.breach', String(M8_HELD)).color('red'))
  if (out == 'beaten') {
    s.tell(TR('m8.posts.beaten', String(st.wave), String(m8Waves(step))).color('green'))
    m8Report(s, run, st, at, players)
    return true
  }
  if (out == 'won') return true
  // a squad gets thinner, but only when it was missed for five seconds: a chunk that comes back brings its people late
  st.squads.forEach((q, i) => {
    const men = m8Mine(s, run, st, 'dop_m8g' + i).length
    opsMem.m8thin[i] = men < q.men && opsLoaded(s, m8Side(st, at, q.side, M8_CAMP)) ? opsMem.m8thin[i] + 1 : 0
    if (opsMem.m8thin[i] < 5) return
    q.men = men
    opsMem.m8thin[i] = 0
    s.tell(TR('m8.posts.thin', String(i + 1), String(men)).color('red'))
  })
  if (opsMem.clock % 10 == 0) {
    m8Charge(s, run, at, 12)
    if (foes.length <= 3) foes.forEach(en => opsCmd(s, st.dim, `effect give ${en.uuid} minecraft:glowing 12 0 true`))
  }
  players.forEach(p => {
    if (opsFar(p, at) < 90) p.setStatusMessage((st.breach > 0 ? TR('m8.posts.breach_bar', String(Math.ceil(M8_HELD - st.breach))) : TR('m8.posts.left', String(foes.length))).color(st.breach > 0 ? 'red' : 'yellow'))
  })
  return true
}
function m8SendCmd(s, p, squad, side) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'posts' ? m8State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  const at = run.places[opsNow(run).place]
  if (opsFar(p, at) > OPS_WAKE) { p.tell(TR('op.too_far').color('red')); return }
  if (squad < 0) {
    if (st.phase != 'ready') return
    m8Waiting(run, 0, [], true)
    s.tell(TR('m8.posts.go').color('red'))
    opsSave(s, data)
    return
  }
  if (m8Place(run, squad, side) != 'ok') return
  opsSave(s, data)
  m8March(s, run, st, at, squad)
  s.tell(TR('m8.posts.sent', String(squad + 1), TR(m8Way(st, at, side))).color('green'))
}

// ---------- spy ----------
const M8_JOBS = ['chief', 'keeper', 'guard', 'runner', 'cook']
const m8Name = (st, i) => st.known.indexOf(i) >= 0 ? 'm8.spy.job.' + M8_JOBS[i] : 'm8.spy.unknown'
// The five, in their places and turned their way. They do not move: a man who turned would tell nothing
function m8Camp(s, run, st, step, at) {
  if (opsMem.ready.m8 && opsMem.clock % 5 != 0) return
  opsMem.ready.m8 = true
  const men = m8Mine(s, run, st, M8_TAG)
  for (let i = 0; i < M8_FACES; i++) {
    let spot = st.spots[i]
    if (spot && !opsLoaded(s, { dim: st.dim, x: spot[0], z: spot[2] })) continue
    let mine = men.filter(en => en.getTags().contains('dop_m8_' + i) == true)
    mine.slice(1).forEach(en => en.discard())
    if (mine.length) continue
    // three blocks apart at least: two of them in the same place hide each other
    if (!spot) for (let k = 0; k < 12; k++) {
      spot = opsSpot(s, at, 7, st.spots, m8Stand)
      if (!st.spots.some(c => c && Math.hypot(c[0] - spot[0], c[2] - spot[2]) < 3)) break
    }
    st.spots[i] = spot
    let a = m8Faces(st, i), yaw = Math.round(Math.atan2(-Math.cos(a), Math.sin(a)) * 180 / Math.PI)
    m8Call(s, run, st, step.troops[i % step.troops.length], m8Name(st, i), 'theirs', ['dop_m8_' + i], spot[0], spot[1], spot[2], `,Invulnerable:1b,NoAI:1b,Rotation:[${yaw}.0f,0.0f]`)
  }
}
// Which one of them somebody looks at: the nearest to the middle of the view, not farther than ten degrees
function m8Gaze(p, men) {
  let best = null, most = 0.985
  men.forEach(en => {
    const d = Math.hypot(en.x - p.x, en.z - p.z), a = d >= M8_BLIND && d <= M8_EYES ? followAhead(p, { x: en.x, y: en.y + 1.2, z: en.z }) : 0
    if (a > most) { best = en; most = a }
  })
  return best && p.hasLineOfSight(best) === true ? best : null
}
function m8Spying(s, run, st, step, at, players, dt) {
  m8Camp(s, run, st, step, at)
  const men = m8Mine(s, run, st, M8_TAG)
  if (!men.length) return true
  // one already known never hides the one behind him
  const news = men.filter(en => !st.known.some(i => en.getTags().contains('dop_m8_' + i) == true))
  const near = players.filter(p => !p.isSpectator() && opsFar(p, at) <= 80), who = [], bars = []
  near.forEach(p => {
    const en = m8Gaze(p, news)
    if (!en) return
    let i = 0
    while (i < M8_FACES && en.getTags().contains('dop_m8_' + i) != true) i++
    if (i == M8_FACES) return
    if (!m8Front(st, i, p.x, p.z)) { bars.push([p, 'back']); return }
    if (who.indexOf(i) < 0) who.push(i)
    bars.push([p, 'look'])
  })
  if (st.known.length < M8_FACES) m8Stare(run, dt, who).forEach(i => {
    s.tell(TR('m8.spy.known', TR('m8.spy.job.' + M8_JOBS[i]), String(Math.min(st.known.length, M8_KNOWN)), String(M8_KNOWN)).color('green'))
    men.forEach(en => { if (en.getTags().contains('dop_m8_' + i) == true) opsCmd(s, st.dim, `data merge entity ${en.uuid} {CustomName:'${opsDressed(m8Name(st, i), step.troops[i % step.troops.length].split('@')[1])}'}`) })
    if (st.known.length == M8_KNOWN) m8Choice(s, run, near)
  })
  const eyes = near.filter(p => !p.isCreative()).map(p => {
    const en = men.slice().sort((a, b) => a.distanceToEntity(p) - b.distanceToEntity(p))[0], d = en.distanceToEntity(p)
    return { d: d, low: p.isCrouching() == true, hood: typeof hnaHooded == 'function' && hnaHooded(p), clear: d <= M8_EYES && (d < M8_BLIND || st.phase == 'sweep') && en.hasLineOfSight(p) == true }
  })
  const out = m8Sentries(run, dt, eyes)
  if (out == 'seen' || out == 'lost') s.tell(TR('m8.spy.' + out, String(M8_SEEN - st.seen)).color('red'))
  if (out == 'lost') return false
  if (out == 'warn') near.forEach(p => soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.note_block.bell', 'master', 0.6, 0.7))
  m7Patrol(s, run, st, step, players, at)
  near.forEach(p => {
    const b = bars.filter(b => b[0] == p)[0], key = st.phase != 'calm' ? st.phase : b ? b[1] : 'bar'
    p.setStatusMessage(TR('m8.spy.' + (key == 'bar' ? 'bar' : 'bar_' + key), String(Math.min(st.known.length, M8_KNOWN)), String(M8_KNOWN)).color(st.phase == 'sweep' ? 'red' : st.phase == 'warn' ? 'gold' : b && b[1] == 'look' ? 'green' : 'yellow'))
  })
  return true
}
function m8Choice(s, run, players) {
  players.forEach(p => {
    p.tell(TR('m8.spy.choose').color('gold'))
    M8_SPOILS.forEach(what => dvTellraw(s, p, [dvButton('m8.spy.spoil.' + what, 'aqua', '/dune_m8 spoil ' + what), ' ', Object.assign(TO('m8.spy.why.' + what), { color: 'gray' })]))
  })
}
function m8SpoilCmd(s, p, what) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'spy' ? m8State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  if (opsFar(p, run.places[opsNow(run).place]) > OPS_WAKE) { p.tell(TR('op.too_far').color('red')); return }
  const out = m8Spoil(run, what)
  if (out == 'early') p.tell(TR('m8.spy.early', String(M8_KNOWN - st.known.length)).color('red'))
  if (out != 'ok') return
  s.tell(TR('m8.spy.done', TR('m8.spy.spoil.' + what)).color('green'))
  opsAdvance(s, data, false)
}

// ---------- cross ----------
function m8Crossing(s, run, st, step, at, players, dt) {
  const here = players.filter(p => !p.isSpectator() && !p.isCreative() && String(p.level.dimension) == st.dim && m8OnWay(st, p.x, p.z)), pos = opsMem.m8pos || (opsMem.m8pos = {})
  if (!here.length) { opsMem.m8pos = {}; return true }
  const tick = Number(s.getTickCount()), walkers = here.map(p => {
    const id = String(p.uuid), old = pos[id], gone = old && dt > 0 ? Math.hypot(p.x - old[0], p.z - old[1]) / dt : 0
    pos[id] = [p.x, p.z]
    // one worm at a time: the others leave those who cross alone (dune_landing.js)
    if (typeof landSpared == 'object' && !(landSpared[id] > tick + 60)) landSpared[id] = tick + 60
    // the one already on its way to them gives up
    if (typeof wormRuns == 'object' && wormRuns[id]) wormLost(s, id, null, null)
    // whoever is at home, in a colony or a claim, is no walker either
    if (typeof immInBase == 'function' && immInBase(p) == true) return { x: p.x, z: p.z, speed: 0, home: true }
    return { x: p.x, z: p.z, speed: gone > 40 ? 0 : gone, low: p.isCrouching() == true, ride: p.isPassenger() == true }
  })
  const out = m8Walking(run, dt, walkers)
  if (out == 'half') here.forEach(p => { p.tell(TR('m8.cross.half').color('yellow')); soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.warden.dig', 'hostile', 0.5, 0.5) })
  if (out == 'worm' || out == 'lost') {
    s.tell(TR('m8.cross.' + out, String(st.chances)).color('red'))
    here.forEach((p, i) => { if (!walkers[i].home && !m8Sheltered(st, walkers[i].x, walkers[i].z)) m8Thrown(s, st, p) })
    opsMem.m8pos = {}
    if (out == 'lost') return false
  }
  let got = ''
  here.forEach(p => {
    if (got || p.isPassenger() == true || !opsLoaded(s, { dim: st.dim, x: p.x, z: p.z })) return
    if (Math.abs(p.y - opsHigh(s, st, Math.floor(p.x), Math.floor(p.z))) > 4) return
    got = m8Reach(run, p.x, p.z)
  })
  if (got && got != 'over') s.tell(TR('m8.cross.' + got, String(st.at), String(M8_STAGES)).color('green'))
  m7Patrol(s, run, st, step, players, { dim: st.dim, x: st.last[0], z: st.last[1] })
  if (st.over) return true
  if (opsMem.clock % 2 == 0) st.stops[st.at].forEach((c, i) => {
    if (!opsLoaded(s, { dim: st.dim, x: c[0], z: c[1] }) || !here.some(p => opsFar(p, { dim: st.dim, x: c[0], z: c[1] }) <= 110)) return
    for (let k = 0; k < 6; k++) {
      let x = Math.floor(c[0] + Math.cos(k * Math.PI / 3) * M8_REST), z = Math.floor(c[1] + Math.sin(k * Math.PI / 3) * M8_REST)
      m8Dust(s, st.dim, x + 0.5, opsHigh(s, st, x, z) + 0.6, z + 0.5, i ? 'happy_villager' : 'end_rod', 3)
    }
    m8Dust(s, st.dim, c[0] + 0.5, opsHigh(s, st, c[0], c[1]) + 6, c[1] + 0.5, i ? 'happy_villager' : 'end_rod', 12)
  })
  here.forEach((p, i) => {
    const w = walkers[i], key = st.quiet > 0 ? 'quiet' : m8Sheltered(st, w.x, w.z) ? 'safe' : m8Drum(st, w.x, w.z) ? 'drum' : 'sand'
    p.setStatusMessage(TR('m8.cross.bar_' + key, String(Math.round(key == 'quiet' ? st.quiet : st.noise))).color(st.noise >= 60 ? 'red' : key == 'drum' ? 'gold' : key == 'sand' ? 'yellow' : 'green'))
  })
  return true
}
// The worm passes: back to the last shelter, hurt but never killed by it
function m8Thrown(s, st, p) {
  const x = Math.floor(st.last[0]) + 0.5, z = Math.floor(st.last[1]) + 0.5
  if (!opsLoaded(s, { dim: st.dim, x: x, z: z })) return
  if (p.isPassenger() == true) p.stopRiding()
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.warden.roar', 'hostile', 1.5, 0.5)
  opsCmd(s, st.dim, `particle minecraft:explosion ${p.x} ${p.y + 1} ${p.z} 2 1 2 0 12 force`)
  p.teleportTo(x, opsHigh(s, st, Math.floor(x), Math.floor(z)), z)
  if (Number(p.getHealth()) > 8) s.runCommandSilent(`damage ${p.uuid} 6 minecraft:generic`)
}
function m8ThumpCmd(s, p) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'cross' ? m8State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  if (opsFar(p, { dim: st.dim, x: st.last[0], z: st.last[1] }) > 110) { p.tell(TR('op.too_far').color('red')); return }
  if (m8Thump(run) != 'ok') { p.tell(TR('m8.cross.no_drum').color('gray')); return }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.note_block.basedrum', 'player', 2, 0.6)
  s.tell(TR('m8.cross.thump', String(M8_THUMP), String(st.drums)).color('aqua'))
  opsSave(s, data)
}

// ---------- bout ----------
function m8Bouting(s, run, st, step, at, players, dt) {
  let men = m8Mine(s, run, st, 'dop_champ'), en = men[0]
  // after a restart nobody is thrown back into a fight: he waits to be challenged again
  if (!opsMem.ready.m8 && st.who) Object.assign(st, m8Fresh())
  if (en) opsMem.ready.m8 = true
  men.slice(1).forEach(m => m.discard())
  if (!en) {
    opsMem.m8none = (opsMem.m8none || 0) + 1
    if (opsMem.ready.m8 && opsMem.m8none < 5) return true
    opsMem.ready.m8 = true
    opsMem.m8none = 0
    let spot = opsSpot(s, at, 5)
    m8Call(s, run, st, step.troops[0], 'm8.champion.' + run.id, 'ours', ['dop_champ'], spot[0], spot[1], spot[2])
    return true
  }
  opsMem.m8none = 0
  const p = st.who ? players.filter(q => String(q.username) == st.who)[0] : null
  const d = p && String(p.level.dimension) == st.dim ? Math.hypot(p.x - en.x, p.z - en.z) : 99
  const out = m8Fencing(run, dt, p && d <= 24 ? { d: d, low: p.isCrouching() == true } : null, Math.random)
  if (out == 'left') s.tell(TR('m8.bout.left').color('yellow'))
  if (!st.who || !p || d > 24) {
    if (opsMem.clock % 3 == 0) players.forEach(q => { if (opsFar(q, at) < 40) q.setStatusMessage(TR('m8.bout.wait').color('yellow')) })
    return true
  }
  if (out == 'touched' || out == 'lost') {
    if (Number(p.getHealth()) > 7) s.runCommandSilent(`damage ${p.uuid} 3 minecraft:generic`)
    s.tell(TR('m8.bout.touched', st.who, String(st.got), String(M8_TOUCHES)).color('red'))
    if (out == 'lost') { s.tell(TR('m8.bout.lost').color('red')); return false }
  }
  if (out == 'guard' || out == 'feint') {
    soundAt(p.level, en.x, en.y, en.z, 'minecraft:entity.player.attack.sweep', 'hostile', 1, out == 'feint' ? 1.6 : { high: 1.3, low: 0.6, wide: 0.9 }[st.guard])
    if (out == 'feint') p.tell(TR('m8.bout.feint').color('gold'))
  }
  // he comes nearer between two guards only: during one, the distance belongs to the other
  if (st.phase == 'rest' && d > 3.5) m7Send(en, Math.floor(p.x + (en.x - p.x) / d * 2.5), Math.floor(p.y), Math.floor(p.z + (en.z - p.z) / d * 2.5))
  if (st.phase == 'guard') m8Dust(s, st.dim, en.x, en.y + ({ high: 2.6, low: 0.3, wide: 1.4 }[st.guard]), en.z, st.guard == 'wide' ? 'sweep_attack' : 'crit', 6)
  const key = st.phase == 'guard' ? 'guard_' + st.guard : st.phase
  p.setStatusMessage(TR('m8.bout.' + key, String(st.given), String(m8Need(run)), String(st.got)).color(st.phase == 'guard' ? 'gold' : st.phase == 'open' ? 'green' : 'gray'))
  return true
}
EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (!v || v.getTags().contains('dop_champ') != true) return
  const foe = e.source.actual, s = v.server, shot = !foe || !e.source.immediate || String(foe.uuid) != String(e.source.immediate.uuid)
  if (foe && foe.isPlayer() && v.getTags().contains(OPS_SESSION) == true) {
    if (shot) foe.setStatusMessage(TR('duel.blade_only').color('red'))
    else s.scheduleInTicks(1, () => m8Blow(s, foe))
  }
  e.cancel()
})
function m8Blow(s, p) {
  const data = opsLoad(s), run = data.run
  if (!opsLive(data) || opsNow(run).kind != 'bout') return
  const out = m8Strike(run, String(p.username)), st = m8State(run)
  if (out == 'no') return
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.attack.crit', 'player', 1, 1)
  s.tell(TR('m8.bout.' + (out == 'pressed' ? 'pressed' : 'hit'), String(p.username), String(st.given), String(m8Need(run))).color('green'))
  if (m8Done(run)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
}

// ---------- the card ----------
function m8Rule(run, step) {
  if (step.kind == 'posts') return TR('m8.posts.rule', String(m8Waves(step)), String(M8_HELD))
  if (step.kind == 'spy') return TR('m8.spy.rule', String(M8_KNOWN), String(M8_BLIND), String(M8_SEEN))
  if (step.kind == 'cross') return TR('m8.cross.rule', String(M8_CHANCES))
  return TR('m8.bout.rule', String(m8Need(run)), String(M8_TOUCHES))
}
// Where the card points: the next shelter of the straight way
function m8Aim(run, step) {
  const st = m8State(run)
  if (step.kind != 'cross') return run.places[step.place]
  if (!st) return run.places[step.from]
  const c = st.stops[Math.min(st.at, st.stops.length - 1)][0]
  return { dim: st.dim, x: c[0], z: c[1] }
}
function m8Detail(p, run) {
  const step = opsNow(run), st = m8State(run), s = p.server
  if (!m8Is(step)) return
  p.tell(m8Rule(run, step).color('gray'))
  if (step.kind == 'bout') [1, 2, 3].forEach(i => p.tell(TR('m8.bout.help_' + M8_GUARDS[i - 1]).color('gray')))
  if (step.kind == 'cross') p.tell(TR('m8.cross.help').color('gray'))
  if (step.kind == 'spy') p.tell(TR('m8.spy.help').color('gray'))
  if (step.kind == 'posts') p.tell(TR('m8.posts.help').color('gray'))
  if (!st) return
  if (step.kind == 'posts') m8Report(s, run, st, run.places[step.place], [p])
  if (step.kind == 'spy' && m8Ripe(st)) m8Choice(s, run, [p])
  if (step.kind == 'cross') {
    let c = st.stops[Math.min(st.at, st.stops.length - 1)]
    if (c[1]) p.tell(TR('m8.cross.other', opsWhere(p, { dim: st.dim, x: c[1][0], z: c[1][1] }, 'crs.where')).color('gray'))
    dvTellraw(s, p, [dvButton('m8.cross.button', 'aqua', '/dune_m8 thump', String(st.drums))])
  }
}

// ---------- what the players do ----------
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND') return
  const tags = e.target.getTags()
  if (tags.contains('dop_champ') != true) return
  const data = opsLoad(s)
  if (!opsLive(data) || tags.contains(opsRunTag(data.run)) != true || tags.contains('dop_m8s' + data.run.step) != true) return
  const out = m8Accept(data.run, String(p.username))
  if (out == 'ok') { s.tell(TR('m8.bout.start', String(p.username)).color('gold')); opsSave(s, data) }
  else if (out == 'no') p.tell(TR('m8.bout.busy').color('gray'))
  e.cancel()
})
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const send = C.literal('send'), spoil = C.literal('spoil')
  ;[1, 2, 3].forEach(squad => {
    let one = C.literal(String(squad))
    ;[1, 2, 3].forEach(side => { one.then(C.literal(String(side)).executes(later((s, p) => m8SendCmd(s, p, squad - 1, side - 1)))) })
    send.then(one)
  })
  M8_SPOILS.forEach(what => { spoil.then(C.literal(what).executes(later((s, p) => m8SpoilCmd(s, p, what)))) })
  e.register(C.literal('dune_m8').then(send).then(spoil)
    .then(C.literal('ready').executes(later((s, p) => m8SendCmd(s, p, -1, 0))))
    .then(C.literal('thump').executes(later(m8ThumpCmd))))
})
