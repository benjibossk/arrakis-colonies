// The four kinds of step of the sixth lot in the game (course, chase, ambush, trio). Their rules are in dune_story_q0.js.
// dune_story_m0.js calls m9Done; dune_ops_acts.js calls m9Second, m9Sweep, m9Aim and m9Detail; m7Patrol and m7Send come from
// dune_ops_acts4.js, m8Dust from dune_ops_acts5.js. In the world: soldiers only, all tagged dop. No block is set by these steps.

const M9_TAG = 'dop_m9'

// ---------- those who stand there ----------
const m9Mine = (s, run, st, tag) => opsSoldiers(s, st.dim, tag).filter(en => en.getTags().contains(OPS_SESSION) == true && en.getTags().contains(opsRunTag(run)) == true)
function m9Call(s, run, st, troop, side, tags, x, z, more) {
  const all = ['dop', OPS_SESSION, opsRunTag(run), M9_TAG, 'dop_m9s' + run.step].concat(tags), kind = troop.split('@')
  const y = opsHigh(s, { dim: st.dim, x: x, z: z }, x, z)
  const look = kind[1] ? `,CustomName:'${opsDressed('errant.' + kind[1], kind[1])}'` : ''
  opsCmd(s, st.dim, `summon dune_creatures:${kind[0]} ${x} ${y} ${z} {Tags:[${all.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],PersistenceRequired:1b${look}${more || ''}}`)
}
// Those of a step that is no longer played (those of a finished mission go with opsSweep)
function m9Sweep(s, data) {
  const run = opsLive(data) ? data.run : null
  // the sweep runs every five seconds: the column already on the road must not be forgotten
  if (!run || !m9Is(opsNow(run))) opsMem.m9came = null
  opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, M9_TAG).forEach(en => {
      if (!run || !m9Is(opsNow(run)) || en.getTags().contains('dop_m9s' + run.step) != true) en.discard()
    })
  })
}
// True when somebody has to be called again: at once after a restart, else once missed for five seconds
function m9Missing() {
  opsMem.m9none = (opsMem.m9none || 0) + 1
  if (opsMem.ready.m9 && opsMem.m9none < 5) return false
  opsMem.ready.m9 = true
  opsMem.m9none = 0
  return true
}

// ---------- every second ----------
// false: the mission is lost
function m9Second(s, run, step, at, players, dt) {
  if (run.m9 && run.m9.step != run.step) {
    run.m9 = null
    m9Sweep(s, opsLoad(s))
  }
  if (!m9Is(step)) return true
  if (!opsLoaded(s, at)) return true
  let st = m9State(run)
  if (!st) {
    if (!players.some(p => opsFar(p, at) <= M7_SIGHT)) return true
    if (step.kind == 'course') st = m9Course(run, at, Math.random)
    if (step.kind == 'chase') st = m9Chase(run, Math.random)
    if (step.kind == 'ambush') st = m9Ambush(run, Math.random)
    if (step.kind == 'trio') st = m9Trio(run)
    st.dim = at.dim
    opsMem.m9none = 0
    opsMem.m9low = {}
    s.tell(m9Rule(run, step).color('gold'))
    if (step.kind == 'course') m9Tell(run, st, players)
  }
  const near = players.filter(p => opsFar(p, at) <= OPS_WAKE && !p.isSpectator())
  if (!near.length) return true
  if (step.kind == 'course') return m9Coursing(s, run, st, step, near)
  if (step.kind == 'chase') return m9Chasing(s, run, st, step, at, near, dt)
  if (step.kind == 'ambush') return m9Ambushing(s, run, st, step, at, near, dt)
  return m9Trioing(s, run, st, step, at, near, dt)
}

// ---------- course ----------
function m9Tell(run, st, players) {
  const leg = st.legs[st.at]
  if (!leg) return
  players.forEach(p => {
    p.tell(TR('m9.course.needle', String(st.at + 1), String(M9_LEGS), TR('op.dir.' + m9North(leg))).color('yellow'))
    p.tell(TR('m9.course.leg', String(leg.far), TR('op.dir.' + m9Reads(leg))).color('yellow'))
    dvTellraw(p.server, p, [dvButton('m9.course.button', 'aqua', '/dune_m9 mark')])
  })
}
function m9Coursing(s, run, st, step, players) {
  const c = st.points[st.at], here = { dim: st.dim, x: c[0], z: c[1] }
  if (!opsLoaded(s, here)) return true
  if (opsMem.clock % 2 == 0) m8Dust(s, st.dim, c[0] + 0.5, opsHigh(s, here, c[0], c[1]) + 1, c[1] + 0.5, 'end_rod', 8)
  m7Patrol(s, run, st, step, players, here)
  players.forEach(p => {
    // 0 is south for the game, and it turns by the west
    let face = M9_WINDS[((Math.round(yawOf(p) / 45) + 4) % 8 + 8) % 8]
    p.setStatusMessage(TR('m9.course.bar', String(Math.round(opsFar(p, here))), TR('op.dir.' + face), String(st.left)).color('yellow'))
  })
  return true
}
function m9MarkCmd(s, p) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'course' ? m9State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  if (opsFar(p, run.places[opsNow(run).place]) > OPS_WAKE + 16) { p.tell(TR('op.too_far').color('red')); return }
  const leg = st.legs[st.at], out = m9Mark(run, Number(p.x), Number(p.z)), who = String(p.username)
  if (out == 'no') return
  if (out == 'near' || out == 'miss') {
    s.tell(TR('m9.course.' + out, who, String(st.left)).color('red'))
    if (st.wrong >= 2) s.tell(TR('m9.course.hint', TR('op.dir.' + M9_WINDS[leg.head]), String(leg.far)).color('gray'))
  }
  if (out == 'lost') { s.tell(TR('m9.course.lost').color('red')); opsLose(s, data, true); return }
  if (out == 'found' || out == 'over') {
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.stone.place', 'player', 1, 0.8)
    s.tell(TR('m9.course.' + out, who).color('green'))
    if (out == 'over') m9Thanks(s, run, 'course.clean')
    if (out == 'over') { opsAdvance(s, data, false); return }
    m9Tell(run, st, joueurs(s).filter(q => opsFar(q, run.places[opsNow(run).place]) <= OPS_WAKE + 16))
  }
  opsSave(s, data)
}

// ---------- chase ----------
// The seven posts. A spark is lost on pale sand under the sun and coloured dust is dark at night: by day big dust, blue for
// a free post and red for a roped one. By night sparks, low on a free post; a flame is small and gone in a second, so a
// roped post is a tall column of the same sparks, which last three seconds, with a few flames at its foot
const M9_DAY_FREE = 'dust{color:[0.05,0.2,0.9],scale:3.0}', M9_DAY_SHUT = 'dust{color:[0.8,0.05,0.05],scale:3.0}'
const m9Dark = s => Math.abs(Number(s.overworld().dayTime()) % 24000 - 17999.5) < 5000   // 13000 to 22999
function m9Marks(s, st, at) {
  const dark = m9Dark(s)
  for (let i = 0; i < 7; i++) {
    let c = m9Post(at, i), shut = st.ropes.indexOf(i) >= 0
    let y = opsHigh(s, at, c[0], c[1])
    if (dark && shut) opsCmd(s, st.dim, `particle minecraft:end_rod ${c[0] + 0.5} ${y + 4} ${c[1] + 0.5} 0.1 2 0.1 0 18 force`)
    let what = dark ? (shut ? 'flame' : 'end_rod') : shut ? M9_DAY_SHUT : M9_DAY_FREE
    let n = dark ? (shut ? 6 : 5) : shut ? 16 : 8
    m8Dust(s, st.dim, c[0] + 0.5, y + (dark ? 0.5 : 1), c[1] + 0.5, what, n)
  }
}
function m9Chasing(s, run, st, step, at, players, dt) {
  const men = m9Mine(s, run, st, 'dop_runner'), en = men[0], from = m9Post(at, st.node)
  men.slice(1).forEach(m => m.discard())
  if (opsMem.clock % 2 == 0) m9Marks(s, st, at)
  if (!en) {
    // about 8.5 blocks a second (2.2 x (1.1 x 0.4)^2 a tick), a player runs at 5.6; nobody can hurt him, he has to be caught
    if (m9Missing()) {
      st.next = -1
      m9Call(s, run, st, step.runner || 'smuggler_trooper', 'theirs', ['dop_runner'], from[0], from[1], ',Invulnerable:1b,attributes:[{id:"minecraft:generic.movement_speed",base:0.4d}]')
    }
    return true
  }
  opsMem.m9none = 0
  opsMem.ready.m9 = true
  const list = players.map(p => ({ x: Number(p.x), z: Number(p.z) }))
  const out = m9Running(run, dt, at, [Number(en.x), Number(en.z)], list)
  if (out == 'drag') en.teleportTo(m9Post(at, st.node)[0] + 0.5, opsHigh(s, at, m9Post(at, st.node)[0], m9Post(at, st.node)[1]), m9Post(at, st.node)[1] + 0.5)
  if (st.next >= 0) {
    let to = m9Post(at, st.next)
    m7Send(en, to[0], opsHigh(s, at, to[0], to[1]), to[1])
  }
  if (out == 'corner' || out == 'soon') s.tell(TR('m9.chase.' + out).color(out == 'corner' ? 'green' : 'red'))
  if (out == 'lost') { s.tell(TR('m9.chase.lost').color('red')); return false }
  if (out == 'caught') {
    soundAt(en.level, en.x, en.y, en.z, 'minecraft:entity.player.attack.knockback', 'player', 1, 1)
    s.tell(TR('m9.chase.caught').color('green'))
    m9Thanks(s, run, 'chase.quick')
    en.discard()
    return true // the engine sees that the step is over
  }
  if (st.awake) m7Patrol(s, run, st, step, players, at)
  // two seconds crouched on a station: the rope is tied, or untied
  const low = opsMem.m9low || (opsMem.m9low = {})
  players.forEach(p => {
    const name = String(p.username)
    low[name] = p.isCrouching() == true ? (low[name] || 0) + 1 : 0
    if (low[name] == 2) {
      let did = m9Rope(run, at, Number(p.x), Number(p.z))
      p.tell(TR('m9.chase.rope_' + did).color(did == 'set' ? 'green' : 'gray'))
      if (did == 'set') soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.wool.place', 'player', 1, 0.8)
    }
    p.setStatusMessage(TR('m9.chase.bar', opsWhere(p, { dim: st.dim, x: Number(en.x), z: Number(en.z) }, 'crs.where'), String(M9_ROPES - st.ropes.length), opsTime(Math.max(0, M9_GONE - st.sec))).color(st.corner ? 'green' : 'yellow'))
  })
  return true
}

// ---------- ambush ----------
// Buried under the sand with a sandsnork (dune_snork.js): better than crouched, not even seen from close
const m9Buried = p => p.vehicle != null && String(p.vehicle.type) == 'dune_worms:sandsnork'
const m9Low = p => p.isCrouching() == true || m9Buried(p)
// Stilgar's old trick: each player gets the tube once
function m9Tube(run, p) {
  if (run.id != 'q1_tube' || p.persistentData.getString('dune_tube') == '1') return
  p.persistentData.putString('dune_tube', '1')
  p.give('dune:sand_snorkel')
  p.tell(TR('snk.gift').color('gold'))
}
function m9Ambushing(s, run, st, step, at, players, dt) {
  const total = m9Column(run, step), dist = q => Math.hypot(q.x - at.x, q.z - at.z)
  if (st.phase != 'fight') {
    if (opsMem.clock % 2 == 0) m8Dust(s, st.dim, at.x + 0.5, opsHigh(s, at, at.x, at.z) + 0.3, at.z + 0.5, 'flame', 6)
    let out = m9Marching(run, dt, at, players.filter(p => !m9Buried(p)).map(p => ({ x: Number(p.x), z: Number(p.z), low: p.isCrouching() == true })))
    if (out == 'lost') { s.tell(TR('m9.ambush.lost').color('red')); return false }
    if (out == 'seen') { m9Alarm(s, run, st, step, at, 'seen'); return true }
    if (st.phase == 'hide') {
      players.forEach(p => m9Tube(run, p))
      let end = m9Road(st, at, -M9_ROAD), way = TR('op.dir.' + m3Dir([at.x, at.z], [end.x, end.z]))
      players.forEach(p => p.setStatusMessage(TR('m9.ambush.wait', opsTime(Math.max(0, M9_HIDE - st.sec)), way).color('yellow')))
      return true
    }
    if (out == 'come') {
      s.tell(TR('m9.ambush.come').color('gold'))
      opsMem.ready.m9 = true
      opsMem.m9came = {}
    }
    if (!opsMem.ready.m9) { opsMem.ready.m9 = true; opsMem.m9came = {} } // after a restart: those on the road come back
    let came = opsMem.m9came || (opsMem.m9came = {})
    for (let g = 0; g < 3; g++) {
      let along = m9Along(st, g), c = m9Road(st, at, Math.min(M9_ROAD, along))
      if (along < -M9_ROAD || !opsLoaded(s, c)) continue
      if (!came[g]) {
        came[g] = true
        for (let i = 0; i < total; i++) if (m9Group(st, i) == g) m9Call(s, run, st, step.troops[i % step.troops.length], 'theirs', ['dop_col', 'dop_col' + g], c.x + (i % 3) - 1, c.z + (Math.floor(i / 3) % 3) - 1)
        continue
      }
      let to = m9Road(st, at, Math.min(M9_ROAD, along + 2))
      m9Mine(s, run, st, 'dop_col' + g).forEach((en, i) => m7Send(en, to.x + (i % 3) - 1, opsHigh(s, at, to.x, to.z), to.z + (Math.floor(i / 3) % 3) - 1))
    }
    players.forEach(p => {
      if (dist(p) <= M9_ROAD) p.setStatusMessage(TR(m9Low(p) ? 'm9.ambush.low' : 'm9.ambush.high').color(m9Low(p) ? 'yellow' : 'red'))
    })
    return true
  }
  // the fight: as many as are left, whatever became of the others
  m9Marching(run, dt, at, [])
  const live = m9Mine(s, run, st, 'dop_col')
  if (live.length >= st.left) { opsMem.m9none = 0; opsMem.ready.m9 = true }
  else if (m9Missing()) {
    if (live.length) st.left = live.length
    else m9More(s, run, st, step, at, st.left)
  }
  if (opsMem.clock % 5 == 0) live.forEach(en => { if (!en.getTarget() && dist(en) > 12) en.frontOrder('attack', at.x, opsHigh(s, at, at.x, at.z), at.z, '') })
  players.forEach(p => p.setStatusMessage(TR('m9.ambush.left', String(Math.max(0, st.left))).color(st.shock > 0 ? 'green' : 'red')))
  return true
}
// n more of them, who come from a distance
function m9More(s, run, st, step, at, n) {
  let from = opsAround(s, at.dim, at.x, at.z, 26, 34, false)
  if (!opsLoaded(s, from)) from = at
  const came = opsRoom(s, at.dim, n)
  for (let i = 0; i < came; i++) {
    let spot = opsSpot(s, from, 4)
    m9Call(s, run, st, step.troops[i % step.troops.length], 'theirs', ['dop_col', 'dop_foe'], spot[0], spot[2])
  }
  s.scheduleInTicks(5, () => m9Mine(s, run, st, 'dop_col').forEach(en => { if (!en.getTarget()) en.frontOrder('attack', at.x, opsHigh(s, at, at.x, at.z), at.z, '') }))
  return came
}
// An act played well makes a later step of the mission lighter (turns of dune_story_q1.js and q2.js): it is said on the spot
function m9Thanks(s, run, flag) {
  if ((run.flags || []).indexOf(flag) >= 0) s.tell(TR('m9.thanks').color('aqua'))
}
// The road is cut: at the signal (clean), or because the column knows (seen, early, late)
function m9Alarm(s, run, st, step, at, how) {
  const men = m9Mine(s, run, st, 'dop_col'), total = m9Column(run, step)
  opsMem.m9came = null
  const spot = { x: at.x, y: opsHigh(s, at, at.x, at.z), z: at.z }
  s.tell(TR('m9.ambush.' + how).color(how == 'clean' ? 'green' : 'red'))
  if (how == 'clean') m9Thanks(s, run, 'ambush.clean')
  soundAt(s.getLevel(at.dim), spot.x, spot.y, spot.z, how == 'clean' ? 'minecraft:block.sand.break' : 'minecraft:entity.pillager.celebrate', 'hostile', 2, 0.8)
  men.forEach(en => {
    en.addTag('dop_foe')
    if (how == 'clean') {
      en.potionEffects.add('minecraft:slowness', M9_SHOCK * 20, 2, false, false)
      en.potionEffects.add('minecraft:weakness', M9_SHOCK * 20, 1, false, false)
    }
    en.frontOrder('attack', spot.x, spot.y, spot.z, '')
  })
  st.left = men.length
  if (how == 'clean') {
    // they were under the sand all along
    let friends = opsRoom(s, at.dim, Math.min(6, 2 + run.n))
    for (let i = 0; i < friends; i++) {
      let c = opsSpot(s, at, 7)
      m9Call(s, run, st, step.friends || 'fremen_warrior', 'ours', ['dop_m9f'], c[0], c[2])
      m8Dust(s, st.dim, c[0] + 0.5, c[1] + 0.3, c[2] + 0.5, 'poof', 20)
    }
    // the part of the column that had not reached the road yet
    if (men.length < total) st.left += m9More(s, run, st, step, at, total - men.length)
  } else st.left += m9More(s, run, st, step, at, total - Math.min(total, men.length) + m9Extra(total))
}
function m9Signaled(s, p) {
  const data = opsLoad(s), run = data.run
  if (!opsLive(data) || opsNow(run).kind != 'ambush') return
  const step = opsNow(run), at = run.places[step.place], out = m9Signal(run)
  if (out == 'no') return
  m9Alarm(s, run, m9State(run), step, at, out)
  opsSave(s, data)
}
const m9Lies = (run, p) => m9State(run) && m9State(run).phase == 'walk' && m9Low(p) && opsFar(p, run.places[opsNow(run).place]) <= 32
// Crouched, the flat of the hand on the ground: the signal
BlockEvents.rightClicked(e => {
  const p = e.player, s = p ? p.server : null
  if (!s || !opsMem.m9came || String(e.hand) != 'MAIN_HAND') return
  const data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'ambush' || !m9Lies(data.run, p)) return
  s.scheduleInTicks(1, () => m9Signaled(s, p))
  e.cancel()
})

// ---------- trio ----------
const m9Seat = (st, i, men) => [Math.round(st.spot[0] + Math.cos(i * Math.PI * 2 / men) * 1.5), Math.round(st.spot[1] + Math.sin(i * Math.PI * 2 / men) * 1.5)]
const m9Number = en => [0, 1, 2, 3, 4, 5].filter(i => en.getTags().contains('dop_trio' + i) == true)[0]
function m9Trioing(s, run, st, step, at, players, dt) {
  if (st.sec > 0) {
    st.sec = Math.max(0, st.sec - dt)
    if (st.sec > 0) return true
    s.tell(TR('m9.trio.next', String(st.ring + 1), String(m9Rings(step))).color('red'))
    opsMem.ready.m9 = false
  }
  if (!st.spot) {
    let c = opsSpot(s, at, 4)
    st.spot = [c[0], c[2]]
  }
  const all = m9Men(run), here = { dim: st.dim, x: st.spot[0], z: st.spot[1] }, live = m9Mine(s, run, st, 'dop_trio')
  const alive = m9Alive(run), by = {}
  live.forEach(en => { by[m9Number(en)] = en })
  const gone = alive.filter(i => !by[i])
  if (!gone.length) { opsMem.m9none = 0; opsMem.ready.m9 = true }
  else if (m9Missing()) gone.forEach(i => {
    let c = m9Seat(st, i, all)
    m9Call(s, run, st, step.troops[i % step.troops.length], 'theirs', ['dop_trio', 'dop_trio' + i], c[0], c[1])
  })
  const men = alive.filter(i => by[i]).map(i => ({ i: i, x: Number(by[i].x), z: Number(by[i].z) }))
  if (!men.length) return true
  const goHome = i => {
    let c = m9Seat(st, i, all)
    by[i].setTarget(null)
    by[i].frontOrder('hold', c[0], opsHigh(s, here, c[0], c[1]), c[1], '')
  }
  const list = players.filter(p => !p.isCreative()).map(p => ({ id: String(p.uuid), x: Number(p.x), z: Number(p.z) })), of = id => players.filter(p => String(p.uuid) == id)[0]
  const does = m9Standing(run, dt, here, men, list), out = st.out.map(o => o.i)
  does.back.forEach(i => { if (by[i]) goHome(i) })
  if (does.out) {
    by[does.out.i].setTarget(of(does.out.id))
    soundAt(by[does.out.i].level, by[does.out.i].x, by[does.out.i].y, by[does.out.i].z, 'minecraft:item.trident.return', 'hostile', 1, 0.7)
  }
  men.forEach(m => {
    let en = by[m.i], far = Math.hypot(m.x - here.x, m.z - here.z)
    if (men.length == 1) {
      // alone at last: he goes for the nearest, and comes back only when there is nobody
      let near = list.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]
      if (!en.getTarget() && near && Math.hypot(near.x - m.x, near.z - m.z) <= 22) en.setTarget(of(near.id))
    } else if (out.indexOf(m.i) < 0) {
      if (does.strike) { if (!en.getTarget()) en.setTarget(of(does.strike)) }
      else if (does.back.indexOf(m.i) < 0 && (en.getTarget() || far > 4)) goHome(m.i)
    }
    if (opsMem.clock % 2 == 0) m8Dust(s, st.dim, en.x, Number(en.y) + 2.4, en.z, m9Covered(men, m.i) ? 'enchanted_hit' : 'flame', 4)
  })
  const free = men.filter(m => !m9Covered(men, m.i)).length
  players.forEach(p => p.setStatusMessage(TR(free ? 'm9.trio.open' : 'm9.trio.shut', String(men.length), String(st.ring + 1), String(m9Rings(step))).color(free ? 'green' : 'red')))
  return true
}
EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (!v || v.getTags().contains(M9_TAG) != true || v.getTags().contains(OPS_SESSION) != true) return
  const foe = e.source.actual, s = v.server, tags = v.getTags()
  if (!foe || !foe.isPlayer()) return
  if (tags.contains('dop_col') == true && tags.contains('dop_foe') != true) {
    // a shot before the signal is a signal, and a bad one
    s.scheduleInTicks(1, () => {
      const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'ambush' ? m9State(run) : null
      if (!st || st.phase != 'walk') return
      m9Spring(run, false)
      m9Alarm(s, run, st, opsNow(run), run.places[opsNow(run).place], 'early')
      opsSave(s, data)
    })
    return
  }
  if (tags.contains('dop_trio') != true) return
  const data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'trio' || !m9State(data.run)) return
  const men = m9Mine(s, data.run, m9State(data.run), 'dop_trio').map(en => ({ i: m9Number(en), x: Number(en.x), z: Number(en.z) }))
  if (!m9Covered(men, m9Number(v))) return
  foe.setStatusMessage(TR('m9.trio.covered').color('red'))
  soundAt(v.level, v.x, v.y, v.z, 'minecraft:item.shield.block', 'hostile', 1, 1)
  e.cancel()
})
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (tags.contains(M9_TAG) != true || tags.contains(OPS_SESSION) != true) return
  const s = en.server, data = opsLoad(s), run = data.run
  if (!opsLive(data) || tags.contains(opsRunTag(run)) != true || tags.contains('dop_m9s' + run.step) != true) return
  const st = m9State(run)
  if (!st) return
  if (tags.contains('dop_col') == true && st.phase == 'fight' && st.left > 0) st.left--
  else if (tags.contains('dop_trio') == true) {
    let out = m9Fell(run, m9Number(en))
    if (out == 'ring') s.tell(TR('m9.trio.ring').color('green'))
  } else return
  if (m9Done(run)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
})

// ---------- the card ----------
function m9Rule(run, step) {
  if (step.kind == 'course') return TR('m9.course.rule', String(M9_LEGS), String(M9_TRIES))
  if (step.kind == 'chase') return TR('m9.chase.rule', String(M9_ROPES), opsTime(M9_GONE))
  if (step.kind == 'ambush') return TR('m9.ambush.rule', opsTime(M9_HIDE))
  return TR('m9.trio.rule', String(m9Men(run)), String(m9Rings(step)))
}
// Where the card points. A course: the last cairn, never the next one
function m9Aim(run, step) {
  const st = m9State(run)
  if (!st || step.kind != 'course') return run.places[step.place]
  const c = st.points[Math.min(st.at, st.points.length - 1)]
  return { dim: st.dim, x: c[0], z: c[1] }
}
function m9Detail(p, run) {
  const step = opsNow(run), st = m9State(run)
  if (!m9Is(step)) return
  p.tell(m9Rule(run, step).color('gray'))
  p.tell(TR('m9.' + step.kind + '.help').color('gray'))
  if (st && step.kind == 'course') m9Tell(run, st, [p])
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
  e.register(C.literal('dune_m9').then(C.literal('mark').executes(later(m9MarkCmd))))
})
