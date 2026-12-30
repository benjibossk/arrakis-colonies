// The seven kinds of step of the fourth lot in the game (relay, share, tail, sound, lure, terms, power). Their rules are in
// dune_story_n0.js. dune_ops_acts.js calls m7Second, m7Sweep, m7Aim and m7Detail from its own four.
// What stands in the world: people and prey, all tagged dop like every soldier of a mission. No block is set by these steps:
// lights, rods and machines are those of the players and stay theirs.

const M7_AIR = 9 // power: blocks around the place where the machine is looked for

// ---------- people ----------
// The one who stands for number i of this step (several come back with their ground: one is kept)
function m7Man(s, run, st, i) {
  const all = opsSoldiers(s, st.dim, 'dop_m7_' + i).filter(en => en.getTags().contains(OPS_SESSION) == true && en.getTags().contains(opsRunTag(run)) == true && en.getTags().contains('dop_m7s' + run.step) == true)
  all.slice(1).forEach(en => en.discard())
  return all[0] || null
}
function m7Call(s, run, st, i, troop, key, side, x, y, z) {
  const tags = ['dop', OPS_SESSION, opsRunTag(run), 'dop_m7', 'dop_m7s' + run.step, 'dop_m7_' + i], kind = troop.split('@')
  opsCmd(s, st.dim, `summon dune_creatures:${kind[0]} ${x} ${y} ${z} {Tags:[${tags.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],` +
    `PersistenceRequired:1b,Invulnerable:1b,CustomNameVisible:1b,CustomName:'${opsDressed(key, kind[1])}'${opsHands(kind[1], true)}}`)
}
// People who wait in the place, one of each
function m7People(s, run, st, step, at, keys) {
  if (opsMem.ready.m7 && opsMem.clock % 5 != 0) return
  opsMem.ready.m7 = true
  if (!st.spots) st.spots = []
  keys.forEach((key, i) => {
    let spot = st.spots[i]
    // while the ground where this one stands is out, nobody can say that he is gone
    if (spot && !opsLoaded(s, { dim: st.dim, x: spot[0], z: spot[2] })) return
    if (m7Man(s, run, st, i)) return
    spot = opsSpot(s, at, 7, st.spots)
    st.spots[i] = spot
    m7Call(s, run, st, i, [].concat(step.people)[i % [].concat(step.people).length], key, 'ours', spot[0], spot[1], spot[2])
  })
}
const m7Side = (run, side) => 'm7.side.' + run.id + '.' + (side ? 'b' : 'a')
// People and prey of a step that is no longer played (those of a finished mission go with opsSweep)
function m7Sweep(s, data) {
  const run = opsLive(data) ? data.run : null
  opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, 'dop_m7').forEach(en => {
      if (!run || !m7Is(opsNow(run)) || en.getTags().contains('dop_m7s' + run.step) != true) en.discard()
    })
  })
}
// Seen, or heard digging: a patrol, on somebody who is there
function m7Patrol(s, run, st, step, players, where) {
  if (!st.owed) return
  const p = players.filter(q => opsFar(q, where) <= 64).sort((a, b) => opsFar(a, where) - opsFar(b, where))[0]
  if (!step.ambush) st.owed = false
  if (!step.ambush || !p) return
  opsAmbush(s, run, step, { dim: st.dim, x: Math.floor(p.x), z: Math.floor(p.z) }, players)
  if (!run.ambushed) return
  run.ambushed = false
  st.owed = false
}
// An ambush half-way through a work
function m7Half(s, run, st, step, at, players, half) {
  if (!half || !step.ambush || run.ambushed) return
  const p = players.filter(q => opsFar(q, at) <= 64)[0]
  if (p) opsAmbush(s, run, step, { dim: st.dim, x: Math.floor(p.x), z: Math.floor(p.z) }, players)
}

// ---------- every second ----------
// false: the mission is lost
function m7Second(s, run, step, at, players, dt) {
  if (run.m7 && run.m7.step != run.step) {
    run.m7 = null
    m7Sweep(s, opsLoad(s))
  }
  if (!m7Is(step)) return true
  const near = opsLoaded(s, at) && players.some(p => opsFar(p, at) <= OPS_WAKE)
  let st = m7State(run)
  if (!st) {
    let first = step.from ? run.places[step.from] : at
    if (!players.some(p => opsFar(p, first) <= M7_SIGHT) || !opsLoaded(s, first)) return true
    if (step.kind == 'relay') st = m7Relay(run)
    if (step.kind == 'share') st = m7Share(run, Math.random)
    if (step.kind == 'tail') st = m7Tail(run, first, at, Math.random)
    if (step.kind == 'sound') st = typeof rsdBury == 'function' && rsdBury(s, run, at) || m7Bury(run, at, Math.random)
    if (step.kind == 'lure') st = m7Lure(run, opsAround(s, at.dim, at.x, at.z, 36, 44, false))
    if (step.kind == 'terms') st = m7Terms(run, Math.random)
    if (step.kind == 'power') st = m7Power(run)
    st.dim = at.dim
    opsMem.m7best = undefined
    opsMem.m7gone = opsMem.m7sec = 0
    s.tell(m7Rule(step).color('gold'))
  }
  if (step.kind == 'relay') m7Relaying(s, run, st, step, at, players)
  if (step.kind == 'share' && near) m7People(s, run, st, step, at, st.men.map(m => 'm7.role.' + m.role))
  if (step.kind == 'terms' && near) m7People(s, run, st, step, at, [0, 1].map(side => m7Side(run, side)))
  if (step.kind == 'tail') return m7Tailing(s, run, st, step, players, dt)
  if (step.kind == 'sound') m7Patrol(s, run, st, step, players, at)
  if (step.kind == 'lure') return m7Luring(s, run, st, step, at, players)
  if (step.kind == 'power') m7Powering(s, run, st, step, at, players, dt)
  return true
}

// ---------- relay ----------
const m7Lamp = id => id.slice(-7) == 'lantern'
function m7Relaying(s, run, st, step, at, players) {
  const from = run.places[step.from]
  if (opsMem.clock % 5 == 0) st.lamps.concat(st.spare).forEach(l => {
    if (opsLoaded(s, { dim: st.dim, x: l[0], z: l[2] }) && !m7Lamp(opsBlockId(s, st.dim, l[0], l[1], l[2])) && m7Dark(run, l[0], l[1], l[2])) s.tell(TR('m7.relay.dark', String(st.lamps.length)).color('red'))
  })
  const end = m7End(st, from), left = Math.hypot(end[0] - at.x, end[2] - at.z)
  m7Half(s, run, st, step, { dim: st.dim, x: end[0], z: end[2] }, players, left < Math.hypot(from.x - at.x, from.z - at.z) / 2)
  players.forEach(p => {
    let d = opsFar(p, { dim: st.dim, x: end[0], z: end[2] })
    if (d < 120) p.setStatusMessage(TR('m7.relay.bar', String(Math.round(d)), String(M7_REACH), String(Math.round(left))).color(d > M7_REACH ? 'red' : 'yellow'))
  })
}

// ---------- tail ----------
function m7Tailing(s, run, st, step, players, dt) {
  const goal = st.points[Math.min(st.at, st.points.length - 1)]
  let where = { dim: st.dim, x: st.man[0], z: st.man[1] }
  if (!opsLoaded(s, where)) return true
  let en = m7Man(s, run, st, 0)
  if (!en) {
    if (!players.some(p => opsFar(p, where) <= OPS_WAKE)) return true
    opsMem.m7to = null
    m7Call(s, run, st, 0, step.people, 'm7.quarry', 'theirs', st.man[0], opsHigh(s, st, st.man[0], st.man[1]), st.man[1])
    return true
  }
  st.man = [Math.floor(en.x), Math.floor(en.z)]
  where = { dim: st.dim, x: en.x, z: en.z }
  const eyes = players.filter(p => !p.isSpectator() && String(p.level.dimension) == st.dim).map(p => ({ d: opsFar(p, where), low: p.isCrouching() == true, hood: typeof hnaHooded == 'function' && hnaHooded(p) }))
  const out = m7Watch(run, dt, eyes, Math.hypot(goal[0] - en.x, goal[1] - en.z) <= 4)
  if (out == 'gone') en.discard()
  else if (st.phase == 'walk') m7Lead(s, st, en, goal)
  else if (out) {
    en.frontOrder('hold', en.x, en.y, en.z, '')
    opsMem.m7to = null
  }
  if (out && out != 'walk') s.tell(TR('m7.tail.' + out, String(M7_SEEN - st.seen)).color(out == 'seen' || out == 'lost' ? 'red' : out == 'gone' ? 'gold' : 'yellow'))
  if (out == 'lost') return false
  m7Patrol(s, run, st, step, players, where)
  players.forEach(p => {
    let d = opsFar(p, where)
    if (d < 120) p.setStatusMessage(TR('m7.tail.' + (st.phase == 'look' ? 'bar_look' : 'bar'), String(Math.round(d)), String(M7_CLOSE), String(M7_FAR)).color(st.phase == 'look' || d < M7_CLOSE + 4 ? 'red' : d > M7_SIGHT ? 'gold' : 'green'))
  })
  return true
}
// His order leads twelve blocks ahead, never farther: a long way is walked in short stretches. Stopped by the ground, he is set
// a little farther on
function m7Lead(s, st, en, goal) {
  const d = Math.hypot(goal[0] - en.x, goal[1] - en.z), key = Math.round(d)
  if (opsMem.m7best === undefined || opsMem.m7goal != st.at || key < opsMem.m7best - 1) { opsMem.m7best = key; opsMem.m7goal = st.at; opsMem.m7stuck = 0 }
  opsMem.m7stuck = (opsMem.m7stuck || 0) + 1
  const go = Math.min(opsMem.m7stuck > 25 ? 8 : 12, d), x = Math.floor(en.x + (goal[0] - en.x) / Math.max(1, d) * go), z = Math.floor(en.z + (goal[1] - en.z) / Math.max(1, d) * go)
  if (!opsLoaded(s, { dim: st.dim, x: x, z: z })) return
  const y = opsHigh(s, st, x, z)
  if (opsMem.m7stuck > 25) {
    opsMem.m7best = undefined
    opsMem.m7to = null
    en.teleportTo(x + 0.5, y, z + 0.5)
  }
  // an order stops the soldier for up to half a second: a new one only when the end of the last one is near
  const to = opsMem.m7to
  if (to && to.at == st.at && Math.hypot(to.x - en.x, to.z - en.z) > 6) return
  opsMem.m7to = { at: st.at, x: x, z: z }
  en.frontOrder('hold', x, y, z, '')
}

// ---------- lure ----------
// An order stops a soldier for up to half a second: the same one is not given again before five seconds, unless the goal moved
function m7Send(en, x, y, z) {
  const all = opsMem.m7sent || (opsMem.m7sent = {}), id = String(en.uuid), old = all[id]
  if (old && opsMem.clock - old.t < 5 && Math.hypot(old.x - x, old.z - z) < 3) return
  all[id] = { x: x, z: z, t: opsMem.clock }
  en.frontOrder('hold', x, y, z, '')
}
function m7Luring(s, run, st, step, at, players) {
  const home = { dim: st.dim, x: st.pen[0], z: st.pen[1] }
  if (!opsLoaded(s, home) || !players.some(p => Math.min(opsFar(p, home), opsFar(p, at)) <= OPS_WAKE)) return true
  const send = n => {
    let came = opsRoom(s, st.dim, n)
    for (let i = 0; i < came; i++) opsSummon(s, run, step.troops[i % step.troops.length], 'theirs', home, 'hold', ['dop_foe', 'dop_prey', 'dop_m7', 'dop_m7s' + run.step])
    return came
  }
  if (!opsMem.ready.m7) {
    // after a restart, those who were left
    opsMem.ready.m7 = true
    if (st.live) { st.live = send(st.live); return true }
  }
  let prey = opsSoldiers(s, st.dim, 'dop_prey').filter(en => en.getTags().contains(OPS_SESSION) == true)
  // gone without a blow (a worm, the void): only counted when nothing is seen for a while
  opsMem.m7gone = prey.length < st.live ? (opsMem.m7gone || 0) + 1 : 0
  if (opsMem.m7gone >= 30) { st.live = prey.length; opsMem.m7gone = 0 }
  prey.forEach(en => {
    if (Math.hypot(en.x - at.x, en.z - at.z) <= M7_RING) {
      opsCmd(s, st.dim, `particle minecraft:poof ${en.x} ${en.y + 1} ${en.z} 0.3 0.6 0.3 0.02 16 force`)
      en.discard()
      m7Took(run)
      s.tell(TR('m7.lure.taken', String(st.taken), String(m7Wanted(run))).color('green'))
      return
    }
    // he goes where the nearest one he sees goes: back to his place when nobody is close
    let lead = players.filter(p => !p.isCreative() && !p.isSpectator() && opsFar(p, { dim: st.dim, x: en.x, z: en.z }) < (p.isCrouching() ? 7 : 22))
      .sort((a, b) => en.distanceToEntity(a) - en.distanceToEntity(b))[0]
    if (lead) m7Send(en, Math.floor(lead.x), Math.floor(lead.y), Math.floor(lead.z))
    else if (opsMem.clock % 3 == 0) m7Send(en, home.x, opsHigh(s, home, home.x, home.z), home.z)
  })
  if (opsMem.clock % 2 == 0) for (let i = 0; i < 12; i++) {
    let x = Math.floor(at.x + Math.cos(i * Math.PI / 6) * M7_RING), z = Math.floor(at.z + Math.sin(i * Math.PI / 6) * M7_RING)
    opsCmd(s, st.dim, `particle minecraft:end_rod ${x + 0.5} ${opsHigh(s, at, x, z) + 0.5} ${z + 0.5} 0 0.2 0 0 2 force`)
  }
  if (m7Done(run)) return true
  const next = m7Prey(run)
  if (next == 'lost') { s.tell(TR('m7.lure.lost').color('red')); return false }
  if (next == 'more') {
    let came = send(m7Group(run))
    st.live += came
    // no room for all of them now: the rest of this group is still to come
    if (st.taken + st.live < m7Wanted(run)) st.groups--
    else if (st.groups > 1) s.tell(TR('m7.lure.more', String(st.groups), String(M7_GROUPS)).color('gold'))
  }
  players.forEach(p => { if (opsFar(p, at) < 90) p.setStatusMessage(TR('m7.lure.taken', String(st.taken), String(m7Wanted(run))).color('yellow')) })
  return true
}

// ---------- power ----------
// null, or how fast that machine turns and how far from it the nearest engine of its network stands
function m7Machine(be) {
  if (!be || typeof be.getSpeed != 'function' || typeof be.hasNetwork != 'function') return null
  const here = be.getBlockPos()
  let gap = -1
  if (be.hasNetwork() == true) be.getOrCreateNetwork().sources.keySet().forEach(k => {
    let at = k.getBlockPos(), d = Math.hypot(at.getX() - here.getX(), at.getZ() - here.getZ())
    if (gap < 0 || d < gap) gap = d
  })
  return { speed: Number(be.getSpeed()), gap: gap }
}
// The best one around the place: far enough and turning, before one that is only there. The chunks know their machines: at most
// four chunks, no block read one by one, and any height (the place may have a roof by now)
function m7Look(s, step, at) {
  const level = s.getLevel(at.dim), chunks = level.getChunkSource()
  let best = null
  const worth = m => (m.gap >= step.gap ? 2 : m.gap >= 0 ? 1 : 0) + (Math.abs(m.speed) >= M7_SPEED ? 1 : 0)
  for (let cx = (at.x - M7_AIR) >> 4; cx <= (at.x + M7_AIR) >> 4; cx++) for (let cz = (at.z - M7_AIR) >> 4; cz <= (at.z + M7_AIR) >> 4; cz++) {
    let chunk = chunks.getChunkNow(cx, cz)
    if (chunk) chunk.getBlockEntities().forEach((pos, be) => {
      if (!be || Math.abs(pos.getX() - at.x) > M7_AIR || Math.abs(pos.getZ() - at.z) > M7_AIR) return
      if (typeof be.getSpeed != 'function' || String(level.getBlock(pos.getX(), pos.getY(), pos.getZ()).id) != step.block) return
      let m = null
      try { m = m7Machine(be) } catch (err) { console.warn('mission: engine not read: ' + err) }
      if (m && (!best || worth(m) > worth(best))) best = m
    })
  }
  return best
}
function m7Powering(s, run, st, step, at, players, dt) {
  if (!opsLoaded(s, at) || !players.some(p => opsFar(p, at) <= OPS_WAKE)) return
  opsMem.m7sec = (opsMem.m7sec || 0) + dt
  if (opsMem.clock % 5 == 0) {
    let old = st.why, machine = m7Look(s, step, at), why = m7Turning(run, Math.min(10, opsMem.m7sec), machine)
    opsMem.m7sec = 0
    if (why != old) s.tell(m7Why(st, step, machine).color(why == 'ok' ? 'green' : 'red'))
  }
  m7Half(s, run, st, step, at, players, st.sec >= step.sec / 2)
  if (st.why == 'ok') players.forEach(p => p.setStatusMessage(TR('m7.power.bar', opsTime(st.sec), opsTime(step.sec)).color('green')))
}
const m7Why = (st, step, machine) => TR('m7.power.' + st.why, Item.of(step.block).getHoverName(), String(step.gap), String(machine ? Math.round(machine.gap) : 0), String(M7_SPEED))

// ---------- the card ----------
function m7Rule(step) {
  if (step.kind == 'relay') return TR('m7.relay.rule', String(M7_REACH))
  if (step.kind == 'tail') return TR('m7.tail.rule', String(M7_CLOSE), String(M7_FAR), String(M7_SEEN))
  if (step.kind == 'sound') return TR('m7.sound.rule', String(M7_FOUND), String(M7_RODS))
  if (step.kind == 'lure') return TR('m7.lure.rule')
  if (step.kind == 'power') return TR('m7.power.rule', Item.of(step.block).getHoverName(), String(step.gap), opsTime(step.sec), String(M7_SPEED))
  return TR('m7.' + step.kind + '.rule')
}
// Where the card points: the end of the chain, the man who walks
function m7Aim(run, step) {
  const st = m7State(run)
  if (step.from && !st) return run.places[step.from]
  if (step.kind == 'relay') {
    let end = m7End(st, run.places[step.from])
    return { dim: st.dim, x: end[0], z: end[2] }
  }
  if (step.kind == 'tail') return { dim: st.dim, x: st.man[0], z: st.man[1] }
  return run.places[step.place]
}
function m7Detail(p, run) {
  const step = opsNow(run), st = m7State(run)
  if (!m7Is(step)) return
  p.tell(m7Rule(step).color('gray'))
  if (step.kind == 'share') p.tell(TR('m7.share.help').color('gray'))
  if (!st) return
  // the end of a relay is not where the card points: its bearing too
  if (step.kind == 'relay') p.tell(TR('m7.relay.goal', opsWhere(p, run.places[step.place], 'crs.where'), String(st.lamps.length)).color('gray'))
  if (step.kind == 'share') st.men.forEach(m => p.tell(TR('m7.share.line', TR('m7.role.' + m.role), String(m.got), String(m.need)).color(m.got < m.need ? 'gray' : 'green')))
  if (step.kind == 'share') p.tell(TR('m7.share.left', String(st.stock)).color('yellow'))
  if (step.kind == 'sound' && st.last >= 0) p.tell(TR('m7.sound.heard', String(st.last), String(st.left)).color('gray'))
  if (step.kind == 'lure') p.tell(TR('m7.lure.taken', String(st.taken), String(m7Wanted(run))).color('gray'))
  if (step.kind == 'power') p.tell(TR('m7.power.bar', opsTime(st.sec), opsTime(step.sec)).color('gray'))
  if (step.kind == 'terms') m7Table(p.server, p, run)
}

// ---------- share and terms: the people ----------
// [ water: 1 2 3 4 ] for each clause, then the offer
function m7Table(s, p, run) {
  const st = m7State(run)
  M7_CLAUSES.forEach((c, i) => {
    let row = [Object.assign(TO('m7.clause.' + c), { color: 'yellow' }), ' ']
    for (let k = 0; k < M7_LEVELS; k++) row.push(dvButton('m7.level', st.offer[i] == k ? 'green' : 'gray', `/dune_terms ${c} ${k + 1}`, String(k + 1)), ' ')
    dvTellraw(s, p, row)
  })
  dvTellraw(s, p, [dvButton('m7.terms.offer', 'aqua', '/dune_terms offer', String(st.left))])
}
function m7Talk(s, data, p, i) {
  const run = data.run, step = opsNow(run), st = m7State(run)
  if (!st) return
  if (step.kind == 'terms') {
    p.tell(TR('m7.terms.wants', TR(m7Side(run, i))).color('gold'))
    st.list.forEach((c, k) => p.tell(TR('m7.terms.' + (c.more == i ? 'more' : 'less'), TR('m7.clause.' + M7_CLAUSES[k])).color('yellow')))
    let slip = m7Slip(st, i)
    p.tell(TR('m7.terms.slip_' + (st.list[slip[0]].more == i ? 'more' : 'less'), TR('m7.clause.' + M7_CLAUSES[slip[0]]), String(slip[1] + 1)).color('aqua'))
    m7Table(s, p, run)
    return
  }
  if (step.kind != 'share' || !st.men[i]) return
  const man = st.men[i], who = TR('m7.role.' + man.role)
  if (!p.isCrouching()) {
    p.tell(TR('m7.share.asks', who, String(man.need), String(man.got)).color('yellow'))
    p.tell(TR('m7.share.why.' + man.role).color('aqua'))
    p.tell(TR('m7.share.left', String(st.stock)).color('gray'))
    return
  }
  const out = m7Hand(run, i)
  if (out == 'no') return
  if (out == 'full') { p.tell(TR('m7.share.full', who).color('gray')); return }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.item.pickup', 'player', 1, 1)
  if (out == 'served') s.tell(TR('m7.share.served', who).color('green'))
  s.tell(TR('m7.share.left', String(st.stock)).color('yellow'))
  if (m7Done(run)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
}
function m7TermsCmd(s, p, clause, level) {
  const data = opsLoad(s), run = data.run, st = opsLive(data) && opsNow(run).kind == 'terms' ? m7State(run) : null
  if (!st) { p.tell(TR('op.nothing').color('gray')); return }
  if (opsFar(p, run.places[opsNow(run).place]) > OPS_WAKE) { p.tell(TR('op.too_far').color('red')); return }
  if (clause) {
    m7Set(run, clause, level - 1)
    opsSave(s, data)
    m7Table(s, p, run)
    return
  }
  const out = m7Offer(run)
  if (out == 'no') return
  s.tell(TR('m7.terms.put', st.offer.map(v => v + 1).join(' - ')).color('white'))
  if (out == 'signed') { s.tell(TR('m7.terms.signed').color('green')); opsAdvance(s, data, false); return }
  ;[0, 1].forEach(side => s.tell(TR('m7.terms.refuses', TR(m7Side(run, side)), String(st.last[side])).color('red')))
  if (out == 'lost') { s.tell(TR('m7.terms.lost').color('red')); opsLose(s, data, true); return }
  opsSave(s, data)
  m7Table(s, p, run)
}

// ---------- what the players do ----------
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND') return
  const tags = e.target.getTags()
  if (tags.contains('dop_m7') != true || tags.contains('dop_prey') == true) return
  const data = opsLoad(s)
  if (!opsLive(data) || tags.contains(opsRunTag(data.run)) != true || tags.contains('dop_m7s' + data.run.step) != true) return
  ;[0, 1, 2].forEach(i => { if (tags.contains('dop_m7_' + i) == true) m7Talk(s, data, p, i) })
  e.cancel()
})
BlockEvents.placed(e => {
  const p = e.player, id = String(e.block.id)
  if (!p || !e.server || (id != 'minecraft:lightning_rod' && !m7Lamp(id))) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const run = data.run, step = opsNow(run), st = m7State(run), b = e.block
  if (!st || String(b.level.dimension) != st.dim) return
  if (step.kind == 'relay' && m7Lamp(id)) {
    let from = run.places[step.from], end = m7End(st, from)
    if (Math.hypot(b.x - end[0], b.z - end[2]) > 120) return // the lamps of a base are not in question
    let out = m7Light(run, from, run.places[step.place], [b.x, b.y, b.z], (x, z) => opsHigh(s, st, x, z))
    if (out == 'no') return
    p.tell(TR('m7.relay.' + out, String(out == 'ok' ? st.lamps.length : M7_REACH)).color(out == 'ok' ? 'green' : 'red'))
    if (out == 'ok') opsSave(s, data)
  }
  if (step.kind == 'sound' && id == 'minecraft:lightning_rod') {
    let out = typeof rsdRod == 'function' ? rsdRod(s, run, st, b) : m7Rod(run, b.x, b.z)
    if (out == 'no') return
    soundAt(b.level, b.x, b.y, b.z, 'minecraft:block.note_block.bass', 'block', 2, 1)
    if (out == 'under') s.tell(TR('rsd.under').color('aqua'))
    else if (out == 'found' || out == 'deaf') s.tell(TR('m7.sound.' + out).color(out == 'found' ? 'green' : 'gray'))
    else s.tell(TR('m7.sound.heard', String(st.last), String(st.left)).color('aqua'))
    if (out == 'late') s.tell(TR('m7.sound.late').color('red'))
    opsSave(s, data)
  }
})
BlockEvents.broken(e => {
  if (!e.server || !m7Lamp(String(e.block.id))) return
  const data = opsLoad(e.server), b = e.block
  if (!opsLive(data) || opsNow(data.run).kind != 'relay' || !m7State(data.run) || String(b.level.dimension) != m7State(data.run).dim) return
  if (!m7Dark(data.run, b.x, b.y, b.z)) return
  e.server.tell(TR('m7.relay.dark', String(m7State(data.run).lamps.length)).color('red'))
  opsSave(e.server, data)
})
// One of the prey killed: fewer to bring
EntityEvents.death(e => {
  const tags = e.entity.getTags()
  if (tags.contains('dop_prey') != true || tags.contains(OPS_SESSION) != true) return
  const s = e.entity.server, data = opsLoad(s)
  if (!opsLive(data) || tags.contains(opsRunTag(data.run)) != true || opsNow(data.run).kind != 'lure') return
  m7Slain(data.run)
  opsSave(s, data)
})
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const root = C.literal('dune_terms')
  M7_CLAUSES.forEach(clause => {
    let one = C.literal(clause)
    ;[1, 2, 3, 4].forEach(level => { one.then(C.literal(String(level)).executes(later((s, p) => m7TermsCmd(s, p, clause, level)))) })
    root.then(one)
  })
  e.register(root.then(C.literal('offer').executes(later((s, p) => m7TermsCmd(s, p, null, 0)))))
})
