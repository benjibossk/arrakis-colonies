// The four kinds of step of the seventh lot in the game (press, dome, gale, survey). Their rules are in dune_story_r0.js.
// dune_story_m0.js calls m10Done; dune_ops_acts.js calls m10Second, m10Sweep, m10Aim and m10Detail; m7Patrol comes from
// dune_ops_acts4.js, m8Dust from dune_ops_acts5.js. In the world: soldiers, all tagged dop, and the casing of a projector (opsPut).

const M10_TAG = 'dop_m10'

// ---------- those who stand there ----------
const m10Mine = (s, run, st, tag) => opsSoldiers(s, st.dim, tag).filter(en => en.getTags().contains(OPS_SESSION) == true && en.getTags().contains(opsRunTag(run)) == true)
function m10Call(s, run, st, troop, side, tags, x, z, key) {
  const all = ['dop', OPS_SESSION, opsRunTag(run), M10_TAG, 'dop_m10s' + run.step].concat(tags), kind = troop.split('@')
  const y = opsHigh(s, { dim: st.dim, x: x, z: z }, x, z)
  const look = key ? `,CustomNameVisible:1b,CustomName:'${opsDressed(key, kind[1])}'` : kind[1] ? `,CustomName:'${opsDressed('errant.' + kind[1], kind[1])}'` : ''
  opsCmd(s, st.dim, `summon dune_creatures:${kind[0]} ${x} ${y} ${z} {Tags:[${all.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],PersistenceRequired:1b${look}}`)
}
// Those of a step that is no longer played (those of a finished mission go with opsSweep)
function m10Sweep(s, data) {
  const run = opsLive(data) ? data.run : null
  // this runs every five seconds: what the step in play remembers stays
  if (!run || !m10Is(opsNow(run))) opsMem.m10now = null
  opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, M10_TAG).forEach(en => {
      if (!run || !m10Is(opsNow(run)) || en.getTags().contains('dop_m10s' + run.step) != true) en.discard()
    })
  })
}
// Never more than the plan: those who were called again while the others stood on ground that was not loaded
function m10Keep(men, n) {
  men.slice(Math.max(0, n)).forEach(en => en.discard())
  return men.slice(0, Math.max(0, n))
}
// True once somebody has been missed for five seconds
function m10Missing(gone) {
  opsMem.m10none = gone ? (opsMem.m10none || 0) + 1 : 0
  if (opsMem.m10none < 5) return false
  opsMem.m10none = 0
  return true
}
const m10Row = players => players.map(p => ({ x: Number(p.x), z: Number(p.z) }))
// The rest of the mission is lighter after an act played well (turns of dune_story_r1.js and r2.js): it is said on the spot
function m10Thanks(s, run, flag) {
  if ((run.flags || []).indexOf(flag) >= 0) s.tell(TR('m10.thanks').color('aqua'))
}

// ---------- every second ----------
// false: the mission is lost
function m10Second(s, run, step, at, players, dt) {
  if (run.m10 && run.m10.step != run.step) {
    run.m10 = null
    m10Sweep(s, opsLoad(s))
  }
  if (!m10Is(step)) return true
  if (!opsLoaded(s, at)) return true
  let st = m10State(run)
  if (!st) {
    let close = players.filter(p => opsFar(p, at) <= M7_SIGHT)
    if (!close.length) return true
    st = m10Begin(s, run, step, at)
    if (!st) {
      // the ground of the act is not there yet, or there is none: it is said, and tried again
      close.forEach(p => p.setStatusMessage(TR('m10.wait').color('gray')))
      return true
    }
    st.dim = at.dim
    opsMem.ready.m10 = true
    opsMem.m10none = 0
    opsMem.m10was = {}
    opsMem.m10there = [false, false]
    s.tell(m10Rule(run, step).color('gold'))
    if (step.kind == 'press') { m10Muster(s, run, st, step, at); m10Report(s, st, close) }
    if (step.kind == 'dome') m10Put(s, run, st)
    if (step.kind == 'survey') m10Ask(st, close)
  }
  opsMem.m10now = step.kind
  opsMem.m10heart = m10Heart(st, at)
  const near = players.filter(p => opsFar(p, opsMem.m10heart) <= OPS_WAKE && !p.isSpectator())
  if (step.kind == 'press') m10Hush(s, near)
  if (!near.length) return true
  if (step.kind == 'press') return m10Commanding(s, run, st, step, at, near, dt)
  if (step.kind == 'dome') return m10Breaking(s, run, st, step, at, near, dt)
  if (step.kind == 'gale') return m10Storming(s, run, st, step, at, near, dt)
  return m10Drawing(s, run, st, step, at, near)
}
function m10Begin(s, run, step, at) {
  if (step.kind == 'press') {
    let road = m10Road(s, at)
    if (!road) return null
    let st = m10Press(run, road.turn, opsGuards(step, run.n, run.diff))
    st.dx = road.dx
    st.dz = road.dz
    return st
  }
  if (step.kind == 'dome') return m10Dome(run, opsSpot(s, at, 4), opsGuards(step, run.n, run.diff))
  if (step.kind == 'gale') return m10Gale(run, m10Spread(s, at, M10_SPOTS[m10Size(run.n)]))
  const map = m10Chart(s, at)
  return map ? m10Survey(run, map, Math.random) : null
}

// ---------- press ----------
// The ground of the three lines (m10Ground): the deep desert has cliffs and pools, so it is looked for around the place
function m10Road(s, at) {
  return m10Ground(at, (x, z) => {
    if (!opsLoaded(s, { dim: at.dim, x: x, z: z })) return null
    let y = opsHigh(s, at, x, z)
    return { y: y, wet: String(s.getLevel(at.dim).getBlock(x, y - 1, z).id) == 'minecraft:water' }
  })
}
// The middle of the act: the lines of a press may stand some way off the place of the card
const m10Heart = (st, at) => st && st.turn !== undefined && st.squads ? { dim: at.dim, x: at.x + (st.dx || 0), z: at.z + (st.dz || 0) } : at
// While the two squads are commanded, the din of their fight is not worm sign: a worm would swallow them where they were
// ordered to stand (dune_landing.js, wormSpares)
function m10Spares(p) {
  const at = opsMem.m10heart
  return opsMem.m10now == 'press' && !!at && opsFar(p, at) <= OPS_WAKE
}
function m10Hush(s, players) {
  if (typeof wormRuns == 'undefined') return
  players.forEach(p => { if (wormRuns[String(p.uuid)]) wormLost(s, String(p.uuid), p, null) })
}
// Squads and guards as many as they should be
function m10Muster(s, run, st, step, at) {
  st.squads.forEach((q, i) => {
    const post = m10Post(st, at, i), men = m10Mine(s, run, st, 'dop_sq' + i)
    if (!opsLoaded(s, post)) return
    men.slice(q.men).forEach(en => en.discard())
    for (let k = men.length; k < q.men; k++) {
      let c = opsSpot(s, post, 2)
      m10Call(s, run, st, step.friends || 'atreides_trooper', 'ours', ['dop_sq', 'dop_sq' + i], c[0], c[2], 'm8.squad.' + (i + 1))
    }
  })
  const line = m10Point(st, at, m10LineAt(st)), live = m10Mine(s, run, st, 'dop_line').length
  if (!opsLoaded(s, line)) return
  let came = opsRoom(s, at.dim, st.left - live)
  for (let k = live; k < live + came; k++) {
    // side by side, across the road
    let c = m10Point(st, at, m10LineAt(st) + (k % 2) * 2, (k - (st.left - 1) / 2) * 2)
    m10Call(s, run, st, step.troops[k % step.troops.length], 'theirs', ['dop_line'], c.x, c.z)
  }
}
function m10March(s, run, st, at, i) {
  const post = m10Post(st, at, i), flank = st.squads[i].job == 'flank'
  m10Mine(s, run, st, 'dop_sq' + i).forEach((en, k) => {
    const x = post.x + k * 2 - 2, z = post.z
    if (!flank && Math.hypot(en.x - x, en.z - z) <= 2.5) return
    en.setTarget(null)
    en.frontOrder(flank ? 'attack' : 'hold', x, opsHigh(s, post, x, z), z, '')
  })
}
function m10Report(s, st, players) {
  players.forEach(p => {
    p.tell(TR('m10.press.line', String(Math.min(st.line + 1, M10_LINES)), String(M10_LINES), String(st.left)).color('gold'))
    st.squads.forEach((q, i) => {
      let row = [Object.assign(TO('m10.press.squad', String(i + 1), String(q.men), String(Math.round(q.breath))), { color: 'yellow' }), ' ']
      ;['cover', 'flank', 'rest'].forEach(job => row.push(dvButton('m10.press.' + job, q.job == job ? 'green' : 'gray', `/dune_m10 send ${i + 1} ${job}`), '  '))
      dvTellraw(s, p, row)
    })
  })
}
function m10Commanding(s, run, st, step, at, players, dt) {
  if (!opsMem.ready.m10) {
    // after a restart everybody is called again, and nobody goes anywhere without an order
    opsMem.ready.m10 = true
    opsSweep(s, opsLoad(s)) // those of before the restart first, or there are two of each for five seconds
    st.squads.forEach(q => { q.job = 'rest'; q.hits = 0 })
    st.idle = 0 // and the guards start counting again: the time before is not held against anyone
    st.raids = 0
    m10Muster(s, run, st, step, at)
    m10Report(s, st, players)
    return true
  }
  const squads = [0, 1].map(i => m10Keep(m10Mine(s, run, st, 'dop_sq' + i), st.squads[i].men)), line = m10Keep(m10Mine(s, run, st, 'dop_line'), st.left)
  if (m10Missing(line.length < st.left || squads.some((men, i) => men.length < st.squads[i].men))) m10Muster(s, run, st, step, at)
  // who holds a post may step out after a man near him (12 blocks, Soldier.java): he still covers from there
  const there = squads.map((men, i) => {
    const post = m10Post(st, at, i)
    return men.length > 0 && men.filter(en => Math.hypot(en.x - post.x, en.z - post.z) <= (st.squads[i].job == 'flank' ? 9 : 13)).length * 2 > men.length
  })
  opsMem.m10there = there
  m10Stand(s, st, at, squads, line)
  const does = m10Pressing(run, dt, there), pinned = m10Pinned(st, there)
  does.shot.forEach(i => {
    let men = m10Mine(s, run, st, 'dop_sq' + i)
    if (men.length > st.squads[i].men) men[0].discard()
    s.tell(TR('m10.press.shot', String(i + 1), String(st.squads[i].men)).color('red'))
  })
  does.raided.forEach(i => {
    let men = m10Mine(s, run, st, 'dop_sq' + i)
    if (men.length > st.squads[i].men) men[0].discard()
    s.tell(TR('m10.press.raid', String(i + 1), String(st.squads[i].men)).color('red'))
  })
  if (does.warn) s.tell(TR('m10.press.idle').color('red'))
  if (does.lost) { s.tell(TR('m10.press.lost').color('red')); return false }
  does.back.forEach(i => s.tell(TR('m10.press.back', String(i + 1)).color('green')))
  if (does.back.length) { m10Muster(s, run, st, step, at); m10Report(s, st, players) }
  does.spent.forEach(i => {
    s.tell(TR('m10.press.spent', String(i + 1)).color('red'))
    m10March(s, run, st, at, i)
  })
  if (does.spent.length) m10Report(s, st, players)
  // those who were pushed aside go back to their post
  if (opsMem.clock % 5 == 0) [0, 1].forEach(i => { if (st.squads[i].men && !there[i]) m10March(s, run, st, at, i) })
  if (pinned && opsMem.clock % 2 == 0) {
    let c = m10Point(st, at, m10LineAt(st) - 1)
    m8Dust(s, st.dim, c.x + 0.5, opsHigh(s, at, c.x, c.z) + 1, c.z + 0.5, 'crit', 20)
  }
  players.forEach(p => p.setStatusMessage(TR(pinned ? 'm10.press.pinned' : 'm10.press.free', String(st.left), String(Math.round(st.squads[0].breath)), String(Math.round(st.squads[1].breath))).color(pinned ? 'green' : 'red')))
  return true
}
// Who holds a post stands there: no soldier with a blade runs off to the enemy while he is to shoot, to rest or to keep a
// line. Who has been pushed away from it forgets the fight and walks back
function m10Stand(s, st, at, squads, line) {
  const still = en => en.potionEffects.add('minecraft:slowness', 40, 6, false, false)
  squads.forEach((men, i) => {
    if (st.squads[i].job == 'flank') return
    const post = m10Post(st, at, i)
    men.forEach(en => { if (Math.hypot(en.x - post.x, en.z - post.z) <= 3.5) still(en); else en.setTarget(null) })
  })
  line.forEach(en => { if (Math.abs(m10Off(st, at, en.x, en.z)) <= 3) still(en); else en.setTarget(null) })
}
function m10SendCmd(s, p, i, job) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'press' ? m10State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  const at = run.places[opsNow(run).place]
  if (opsFar(p, m10Heart(st, at)) > OPS_WAKE) { p.tell(TR('op.too_far').color('red')); return }
  const out = m10Order(run, i, job)
  if (out == 'no') return
  if (out == 'gone' || out == 'breath') { p.tell(TR('m10.press.' + out).color('red')); return }
  m10March(s, run, st, at, i)
  opsSave(s, data)
  s.tell(TR('m10.press.go_' + job, String(p.username), String(i + 1)).color('yellow'))
  m10Report(s, st, [p])
}

// ---------- dome ----------
const m10Spot = st => ({ dim: st.dim, x: st.spot[0], z: st.spot[2] })
// The projector, and its guards around it
function m10Put(s, run, st) {
  opsPut(s, run, st.dim, st.spot[0], st.spot[1], st.spot[2], 'create:brass_casing')
  m10Guard(s, run, st, opsNow(run))
}
function m10Guard(s, run, st, step) {
  const here = m10Spot(st), live = m10Mine(s, run, st, 'dop_dome').length, came = opsRoom(s, st.dim, st.left - live)
  for (let i = live; i < live + came; i++) {
    let c = opsSpot(s, here, 4, [[here.x, 0, here.z]])
    m10Call(s, run, st, step.troops[i % step.troops.length], 'theirs', st.up ? ['dop_dome'] : ['dop_dome', 'dop_foe'], c[0], c[2])
  }
}
// The edge must be read from outside: small blue dust by day, sparks by night (dune_ops_acts6.js), half of the ring each second,
// so that one half is still there when the other comes. Never more than 100 particles in two seconds
const M10_DAY = 'dust{color:[0.05,0.2,0.9],scale:1.2}'
function m10Ring(s, st) {
  const here = m10Spot(st), foot = opsHigh(s, here, here.x, here.z), what = m9Dark(s) ? 'end_rod' : M10_DAY
  for (let i = opsMem.clock % 2; i < 16; i += 2) {
    let a = i * Math.PI / 8, x = here.x + 0.5 + Math.cos(a) * M10_DOME, z = here.z + 0.5 + Math.sin(a) * M10_DOME
    m8Dust(s, st.dim, x.toFixed(1), opsHigh(s, here, Math.floor(x), Math.floor(z)) + 1, z.toFixed(1), what, 5)
    if (i % 4 == 0) m8Dust(s, st.dim, (here.x + 0.5 + Math.cos(a) * 5).toFixed(1), foot + 7, (here.z + 0.5 + Math.sin(a) * 5).toFixed(1), what, 5)
  }
}
function m10Breaking(s, run, st, step, at, players, dt) {
  const here = m10Spot(st), men = m10Keep(m10Mine(s, run, st, 'dop_dome'), st.left)
  if (!opsMem.ready.m10) { opsMem.ready.m10 = true; opsMem.m10was = {}; opsSweep(s, opsLoad(s)); m10Guard(s, run, st, step); return true }
  if (m10Missing(men.length < st.left)) m10Guard(s, run, st, step)
  if (!st.up) {
    if (opsMem.clock % 5 == 0) men.forEach(en => { if (!en.getTarget() && Math.hypot(en.x - here.x, en.z - here.z) > 12) en.frontOrder('attack', here.x, opsHigh(s, here, here.x, here.z), here.z, '') })
    players.forEach(p => p.setStatusMessage(TR('m10.dome.left', String(Math.max(0, st.left))).color('green')))
    return true
  }
  m10Ring(s, st)
  // only what is slow gets in
  const was = opsMem.m10was || (opsMem.m10was = {})
  players.forEach(p => {
    const name = String(p.username), old = was[name]
    if (!p.isCreative() && m10Refused(st, old, Number(p.x), Number(p.z))) {
      if (p.isPassenger()) p.stopRiding()
      p.teleportTo(old.x, old.y, old.z)
      p.tell(TR('m10.dome.fast').color('red'))
      soundAt(p.level, old.x, old.y, old.z, 'minecraft:item.shield.block', 'player', 1, 0.6)
      return
    }
    was[name] = { x: Number(p.x), y: Number(p.y), z: Number(p.z) }
  })
  const inside = players.filter(p => m10Inside(st, Number(p.x), Number(p.z)) && !p.isCreative())
  men.forEach((en, i) => {
    if (en.getTags().contains('dop_foe') == true) return // those who came to help are outside, and stay free
    let prey = inside.slice().sort((a, b) => en.distanceToEntity(a) - en.distanceToEntity(b))[0]
    if (prey) { if (!en.getTarget()) en.setTarget(prey); return }
    if (!en.getTarget() && Math.hypot(en.x - here.x, en.z - here.z) <= 6) return
    let a = i * Math.PI * 2 / men.length, x = Math.round(here.x + Math.cos(a) * 4), z = Math.round(here.z + Math.sin(a) * 4)
    en.setTarget(null)
    en.frontOrder('hold', x, opsHigh(s, here, x, z), z, '')
  })
  const hand = p => m10AtHand(st, Number(p.x), Number(p.z)) && Math.abs(Number(p.y) - st.spot[1]) <= 4, working = players.some(hand)
  const out = m10Doming(run, dt, working)
  if (out == 'half') {
    let from = opsAround(s, st.dim, here.x, here.z, 24, 32, false), n = opsLoaded(s, from) ? opsRoom(s, st.dim, Math.ceil(opsGuards(step, run.n, run.diff) / 2)) : 0
    for (let i = 0; i < n; i++) {
      let c = opsSpot(s, from, 4)
      m10Call(s, run, st, step.troops[i % step.troops.length], 'theirs', ['dop_dome', 'dop_foe'], c[0], c[2])
    }
    st.left += n
    if (n) {
      s.tell(TR('m10.dome.half').color('red'))
      s.scheduleInTicks(5, () => m10Mine(s, run, st, 'dop_foe').forEach(en => en.frontOrder('attack', here.x, opsHigh(s, here, here.x, here.z), here.z, '')))
    }
  }
  if (out == 'fall') {
    soundAt(s.getLevel(st.dim), here.x, st.spot[1], here.z, 'minecraft:block.beacon.deactivate', 'player', 2, 0.8)
    s.tell(TR('m10.dome.fall').color('green'))
    m10Thanks(s, run, 'dome.quick')
    men.forEach(en => en.addTag('dop_foe'))
    return true
  }
  players.forEach(p => {
    const mine = hand(p)
    if (working && !mine) return // somebody else holds it: neither "you are" nor "nobody is" would be true
    p.setStatusMessage(TR(mine ? 'm10.dome.in' : 'm10.dome.out', String(Math.floor(st.at)), String(m10Need(run))).color(mine ? 'yellow' : 'red'))
  })
  return true
}

// ---------- gale ----------
// The spots of the work, apart from each other
function m10Spread(s, at, n) {
  const list = []
  for (let i = 0; i < 80 && list.length < n; i++) {
    let c = opsSpot(s, at, 26, null, dry => dry[Math.floor(Math.random() * dry.length)]), apart = i < 60 ? 10 : 4
    if (list.every(o => Math.hypot(o[0] - c[0], o[1] - c[2]) >= apart)) list.push([c[0], c[2]])
  }
  return list
}
const m10Hidden = (st, p) => m10Shelter(st.wind, p.isCrouching() == true, (dx, dy, dz) =>
  p.level.getBlock(Math.floor(p.x) + dx, Math.floor(Number(p.y) + 0.1) + dy, Math.floor(p.z) + dz).blockState.blocksMotion() == true)
function m10Storming(s, run, st, step, at, players, dt) {
  if (!opsMem.ready.m10) {
    // after a restart the storm draws breath first
    opsMem.ready.m10 = true
    st.phase = 'lull'
    st.sec = 0
  }
  const here = players.filter(p => opsFar(p, at) <= 44), now = m10Blowing(run, dt, Math.random), from = () => TR('op.dir.' + M10_SIDES[st.wind])
  if (now == 'warn') {
    here.forEach(p => {
      p.tell(TR('m10.gale.warn', from(), String(M10_WARN)).color('red'))
      soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.elytra.flying', 'weather', 0.4, 0.6)
    })
  }
  if (now == 'gust') {
    let open = here.filter(p => !p.isCreative() && !m10Hidden(st, p))
    open.forEach(p => {
      p.tell(TR('m10.gale.caught').color('red'))
      p.potionEffects.add('minecraft:slowness', M10_GUST * 20, 2, false, false)
      if (Number(p.getHealth()) > 8) s.runCommandSilent(`damage ${p.uuid} 3 minecraft:generic`)
    })
    if (open.length && m10Caught(run, open.length) == 'lost') { s.tell(TR('m10.gale.lost').color('red')); return false }
  }
  if (st.phase == 'gust') here.forEach(p => opsCmd(s, st.dim, `particle minecraft:cloud ${Number(p.x).toFixed(1)} ${(Number(p.y) + 1).toFixed(1)} ${Number(p.z).toFixed(1)} 6 1.5 6 0.15 40 force`))
  if (opsMem.clock % 2 == 0) st.spots.forEach((c, i) => {
    if (st.work[i] < M10_WORK) m8Dust(s, st.dim, c[0] + 0.5, opsHigh(s, at, c[0], c[1]) + 0.5, c[1] + 0.5, 'end_rod', 6)
  })
  const did = m10Working(run, dt, m10Row(here))
  if (did == 'spot') s.tell(TR('m10.gale.spot', String(m10Ready(st)), String(st.spots.length)).color('green'))
  if (did == 'over') { m10Thanks(s, run, 'gale.clean'); return true }
  m7Patrol(s, run, st, step, players, at)
  here.forEach(p => {
    if (st.phase == 'warn') {
      let safe = m10Hidden(st, p)
      p.setStatusMessage(TR(safe ? 'm10.gale.safe' : 'm10.gale.hide', from(), String(Math.max(0, Math.ceil(M10_WARN - st.sec)))).color(safe ? 'green' : 'red'))
      return
    }
    if (st.phase == 'gust') { p.setStatusMessage(TR('m10.gale.gust', String(st.miss), String(m10Misses(run))).color('red')); return }
    let next = st.spots.map((c, i) => ({ c: c, i: i })).filter(o => st.work[o.i] < M10_WORK).sort((a, b) => Math.hypot(a.c[0] - p.x, a.c[1] - p.z) - Math.hypot(b.c[0] - p.x, b.c[1] - p.z))[0]
    if (next) p.setStatusMessage(TR('m10.gale.bar', opsWhere(p, { dim: st.dim, x: next.c[0], z: next.c[1] }, 'crs.where'), String(Math.floor(st.work[next.i])), String(M10_WORK), String(Math.max(0, Math.ceil(M10_LULL - st.sec)))).color('yellow'))
  })
  return true
}

// ---------- survey ----------
// The heights around the place, read once and kept while the server runs. null while a corner is not loaded
function m10Chart(s, at) {
  const key = at.dim + ' ' + at.x + ' ' + at.z, level = s.getLevel(at.dim)
  if (opsMem.m10map && opsMem.m10map.key == key) return opsMem.m10map.map
  if ([[-1, -1], [-1, 1], [1, -1], [1, 1]].some(c => !opsLoaded(s, { dim: at.dim, x: at.x + c[0] * M10_WIDE, z: at.z + c[1] * M10_WIDE }))) return null
  const map = m10Map(at, (x, z) => {
    if (!opsLoaded(s, { dim: at.dim, x: x, z: z })) return null
    let y = opsHigh(s, at, x, z)
    return String(level.getBlock(x, y - 1, z).id) == 'minecraft:water' ? null : y
  })
  opsMem.m10map = { key: key, map: map }
  return map
}
function m10Ask(st, players) {
  const want = st.wants[st.got.length]
  if (!want) return
  players.forEach(p => {
    p.tell(TR('m10.survey.ask', String(st.got.length + 1), String(st.wants.length), TR('m10.survey.' + want[0]), TR('op.dir.' + want[1])).color('yellow'))
    dvTellraw(p.server, p, [dvButton('m10.survey.button', 'aqua', '/dune_m10 stake')])
  })
}
function m10Drawing(s, run, st, step, at, players) {
  const map = m10Chart(s, at), want = st.wants[st.got.length]
  if (!map || !want) return true
  if (opsMem.clock % 2 == 0) st.got.forEach(c => m8Dust(s, st.dim, c[0] + 0.5, opsHigh(s, at, c[0], c[1]) + 0.5, c[1] + 0.5, 'end_rod', 5))
  m7Patrol(s, run, st, step, players, at)
  players.forEach(p => {
    const i = m10Index(Number(p.x), at.x), j = m10Index(Number(p.z), at.z), h = m10Read(map, i, j), slope = h === null ? null : m10Slope(map, i, j, 1)
    if (!slope) { p.setStatusMessage(TR('m10.survey.off').color('gray')); return }
    const up = h - st.base, side = m10Side(p.x - at.x, p.z - at.z)
    p.setStatusMessage(TR('m10.survey.bar', TR('m10.survey.' + want[0]), TR('op.dir.' + want[1]), (up > 0 ? '+' : '') + up, String(slope.range), TR(side ? 'op.dir.' + side : 'm10.survey.middle')).color(side == want[1] ? 'yellow' : 'gray'))
  })
  return true
}
function m10StakeCmd(s, p) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'survey' ? m10State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  const at = run.places[opsNow(run).place], map = m10Chart(s, at), who = String(p.username), want = st.wants[st.got.length]
  if (!map || opsFar(p, at) > OPS_WAKE) { p.tell(TR('op.too_far').color('red')); return }
  const out = m10Stake(run, map, at, Number(p.x), Number(p.y), Number(p.z))
  if (out == 'no') return
  if (out == 'ground') { p.tell(TR('m10.survey.ground').color('gray')); return }
  if (out == 'lost') { s.tell(TR('m10.survey.lost').color('red')); opsLose(s, data, true); return }
  if (out == 'side' || out == 'wrong') {
    s.tell(TR('m10.survey.bad_' + out, who, String(M10_WRONG - st.miss)).color('red'))
    if (st.wrong >= 2) s.tell(TR('m10.survey.hint_' + want[0]).color('gray'))
    opsSave(s, data)
    return
  }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.wood.place', 'player', 1, 0.8)
  s.tell(TR('m10.survey.good', who, String(st.got.length), String(st.wants.length)).color('green'))
  if (out == 'over') { m10Thanks(s, run, 'survey.clean'); opsAdvance(s, data, false); return }
  m10Ask(st, joueurs(s).filter(q => opsFar(q, at) <= OPS_WAKE))
  opsSave(s, data)
}

// ---------- blows ----------
EntityEvents.beforeHurt(e => {
  if (opsMem.m10now != 'press' && opsMem.m10now != 'dome') return
  const v = e.entity, foe = v ? e.source.actual : null
  if (!foe) return
  const ours = en => en.isPlayer() != true && en.getTags().contains(M10_TAG) == true && en.getTags().contains(OPS_SESSION) == true
  if (!ours(v) && !ours(foe)) return
  const s = v.server, data = opsLoad(s), st = opsLive(data) && opsNow(data.run).kind == opsMem.m10now ? m10State(data.run) : null
  if (!st) return
  const player = foe.isPlayer() == true
  let stop = false, why = ''
  if (opsMem.m10now == 'dome') {
    stop = m10Shields(st, { x: Number(foe.x), z: Number(foe.z) }, { x: Number(v.x), z: Number(v.z) })
    why = 'm10.dome.stopped'
  } else {
    let pinned = m10Pinned(st, opsMem.m10there || [false, false]), hit = ours(v) && v.getTags().contains('dop_line') == true, shot = ours(foe) && foe.getTags().contains('dop_line') == true
    // a squad that covers keeps the heads down, it does not aim
    if (hit && !player) stop = [0, 1].some(i => st.squads[i].job != 'flank' && foe.getTags().contains('dop_sq' + i) == true)
    // a squad that is not going round stays behind its own cover: nothing of the line reaches it
    if (!stop && shot) stop = [0, 1].some(i => st.squads[i].job != 'flank' && v.getTags().contains('dop_sq' + i) == true)
    // one blow in three against a line behind its cover, and one in three from a line that is pinned
    if (!stop && (hit && !pinned || shot && pinned)) stop = (opsMem.m10blow = (opsMem.m10blow || 0) + 1) % 3 != 0
    // taken from the side while their heads are down: a guard falls in four blows of the squad at most
    if (!stop && hit && !player && pinned) e.damage = Math.max(e.damage * 2, v.getMaxHealth() / 4)
    why = 'm10.press.covered'
  }
  if (!stop) return
  if (player) {
    foe.setStatusMessage(TR(why).color('red'))
    soundAt(v.level, v.x, v.y, v.z, 'minecraft:item.shield.block', 'hostile', 1, 1)
  }
  e.cancel()
})
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (tags.contains(M10_TAG) != true || tags.contains(OPS_SESSION) != true) return
  const s = en.server, data = opsLoad(s), run = data.run
  if (!opsLive(data) || tags.contains(opsRunTag(run)) != true || tags.contains('dop_m10s' + run.step) != true) return
  const st = m10State(run), step = opsNow(run)
  if (!st) return
  if (tags.contains('dop_line') == true) {
    let out = m10Fell(run)
    if (out == 'line') {
      let at = run.places[step.place]
      s.tell(TR('m10.press.taken', String(st.line), String(M10_LINES)).color('green'))
      // the ground of the next line is measured when its guards are called
      s.scheduleInTicks(1, () => {
        m10Muster(s, run, st, step, at)
        ;[0, 1].forEach(i => m10March(s, run, st, at, i))
        m10Report(s, st, joueurs(s).filter(p => opsFar(p, at) <= OPS_WAKE))
      })
    }
    if (out == 'over') m10Thanks(s, run, 'press.clean')
  } else if (tags.contains('dop_sq') == true) {
    let i = tags.contains('dop_sq0') == true ? 0 : 1
    let out = m10Shot(run, i)
    if (out == 'lost') { s.tell(TR('m10.press.lost').color('red')); opsLose(s, data, true); return }
    if (out == 'shot') s.tell(TR('m10.press.fell', String(i + 1), String(st.squads[i].men)).color('red'))
  } else if (tags.contains('dop_dome') == true) { if (st.left > 0) st.left-- } else return
  if (m10Done(run)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
})

// ---------- the card ----------
function m10Rule(run, step) {
  if (step.kind == 'press') return TR('m10.press.rule', String(M10_LINES))
  if (step.kind == 'dome') return TR('m10.dome.rule', String(m10Need(run)))
  if (step.kind == 'gale') return TR('m10.gale.rule', String(M10_SPOTS[m10Size(run.n)]), String(m10Misses(run)))
  return TR('m10.survey.rule', String(M10_WRONG))
}
// Where the card points: the line to take, the next spot of the work
function m10Aim(run, step) {
  const st = m10State(run), at = run.places[step.place]
  if (!st) return at
  if (step.kind == 'press') return m10Point(st, at, m10LineAt(st))
  if (step.kind != 'gale') return at
  const c = st.spots.filter((o, i) => st.work[i] < M10_WORK)[0]
  return c ? { dim: st.dim, x: c[0], z: c[1] } : at
}
function m10Detail(p, run) {
  const step = opsNow(run), st = m10State(run)
  if (!m10Is(step)) return
  p.tell(m10Rule(run, step).color('gray'))
  p.tell(TR('m10.' + step.kind + '.help').color('gray'))
  if (st && step.kind == 'press') m10Report(p.server, st, [p])
  if (st && step.kind == 'survey') m10Ask(st, [p])
}

// ---------- what the players do ----------
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let send = C.literal('send')
  ;[1, 2].forEach(n => {
    let squad = C.literal(String(n))
    ;['cover', 'flank', 'rest'].forEach(job => { squad = squad.then(C.literal(job).executes(later((s, p) => m10SendCmd(s, p, n - 1, job)))) })
    send = send.then(squad)
  })
  e.register(C.literal('dune_m10').then(send).then(C.literal('stake').executes(later(m10StakeCmd))))
})
