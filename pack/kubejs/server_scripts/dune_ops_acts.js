// The four later kinds of step in the game (trail, judge, guard, drive). Their rules are in dune_story_m0.js, the rest of a
// mission in dune_ops.js, which calls m3Second every second, m3Sweep with its own sweep, m3Detail and m3Aim for the card.
// What stands in the world: barrels (through opsPut, so written in run.marks and taken away with the mission), four people
// (tag dop, like every soldier of a mission) and a lent buggy (tag dop_cart: it outlives a restart, not its step).

const M3_NEAR = 40, M3_LIFT = 10, M3_BLAME = 64
const M3_GOLD = 'gold', M3_RED = 'red'

// ---------- marks ----------
const m3Barrel = kind => `[facing=up]{CustomName:'${TJ('m3.mark.' + kind, 'gold')}'}`
function m3Put(s, run, st, x, z, spread, kind) {
  let spot = opsSpot(s, { dim: st.dim, x: Math.floor(x), z: Math.floor(z) }, spread, st.marks)
  opsClear(s, st.dim, spot)
  opsPut(s, run, st.dim, spot[0], spot[1], spot[2], 'minecraft:barrel', m3Barrel(kind))
  st.marks.push([spot[0], spot[1], spot[2], false])
}
// a barrel of a player may stand where a sign was: only what the mission has set is its own
const m3Ours = (run, dim, m) => (run.marks || []).some(o => o[0] == dim && o[1] == m[0] && o[2] == m[1] && o[3] == m[2])
function m3Take(s, run, dim, m) {
  if (!m[3] && m3Ours(run, dim, m) && opsLoaded(s, { dim: dim, x: m[0], z: m[2] }) && opsBlockId(s, dim, m[0], m[1], m[2]) == 'minecraft:barrel' && !opsFull(s, dim, m[0], m[1], m[2])) {
    opsCmd(s, dim, `setblock ${m[0]} ${m[1]} ${m[2]} minecraft:air`)
    opsUnmark(run, dim, m[0], m[1], m[2])
  }
  m[3] = true
}
// a mark blown up is there again; under a block set by a player, or under the sand, it climbs
function m3Keep(s, run, st, kind) {
  if (opsMem.clock % 5 != 0) return
  st.marks.forEach(m => {
    if (m[3] || !opsLoaded(s, { dim: st.dim, x: m[0], z: m[2] })) return
    let id = opsBlockId(s, st.dim, m[0], m[1], m[2])
    if (id == 'minecraft:barrel' ? !m3Ours(run, st.dim, m) || opsFull(s, st.dim, m[0], m[1], m[2]) : ['minecraft:air', 'minecraft:cave_air'].indexOf(id) < 0) {
      opsUnmark(run, st.dim, m[0], m[1], m[2])
      m[1]++
    }
    opsPut(s, run, st.dim, m[0], m[1], m[2], 'minecraft:barrel', m3Barrel(kind))
  })
}
const m3MarkAt = (run, b) => {
  const st = m3State(run)
  if (!st || !st.marks || String(b.level.dimension) != st.dim) return -1
  for (let i = 0; i < st.marks.length; i++) {
    let m = st.marks[i]
    if (!m[3] && m[0] == b.x && m[1] == b.y && m[2] == b.z && m3Ours(run, st.dim, m)) return opsFilled(b) ? -1 : i
  }
  return -1
}

// ---------- every second ----------
// false: the mission is lost
function m3Second(s, run, step, at, players, dt) {
  if (run.m3 && run.m3.step != run.step) {
    // the step is over: its signs, its people and its buggy go
    run.m3.marks.forEach(m => m3Take(s, run, run.m3.dim, m))
    run.m3 = null
    m3Sweep(s, opsLoad(s))
  }
  if (typeof wrSecond == 'function' && !wrSecond(s, run, step, at, players)) return false // dune_written_acts.js
  if (step.kind == 'trail') m3Trailing(s, run, step, at, players)
  if (step.kind == 'judge') m3Judging(s, run, step, at, players)
  if (step.kind == 'drive') m3Driving(s, run, step, at, players)
  if (step.kind == 'guard') return m3Guarding(s, run, step, at, players, dt)
  if (typeof m8Second == 'function' && !m8Second(s, run, step, at, players, dt)) return false // dune_ops_acts5.js
  if (typeof m9Second == 'function' && !m9Second(s, run, step, at, players, dt)) return false // dune_ops_acts6.js
  if (typeof m10Second == 'function' && !m10Second(s, run, step, at, players, dt)) return false // dune_ops_acts7.js
  return typeof m7Second != 'function' || m7Second(s, run, step, at, players, dt) // dune_ops_acts4.js
}
// People and buggies of a step that is no longer played
function m3Sweep(s, data) {
  if (typeof m7Sweep == 'function') m7Sweep(s, data) // dune_ops_acts4.js
  if (typeof m8Sweep == 'function') m8Sweep(s, data) // dune_ops_acts5.js
  if (typeof m9Sweep == 'function') m9Sweep(s, data) // dune_ops_acts6.js
  if (typeof m10Sweep == 'function') m10Sweep(s, data) // dune_ops_acts7.js
  const run = opsLive(data) ? data.run : null, step = run ? opsNow(run) : null
  opsDims(data).forEach(dim => {
    let old = []
    s.getLevel(dim).getEntities().forEach(en => {
      let tags = en.getTags()
      if (tags.contains('dop_suspect') == true && !(step && step.kind == 'judge')) old.push([en, false])
      if (tags.contains('dop_cart') == true && !(step && step.kind == 'drive' && tags.contains(opsRunTag(run)) == true && tags.contains('dop_cart' + run.step) == true)) old.push([en, true])
    })
    old.forEach(o => { if (o[1]) m3TakeBack(s, dim, o[0]); else o[0].discard() })
  })
}
// A false sign followed, an innocent accused: a patrol, once for each mistake. It comes at those who are there, never at
// somebody who stayed in the base; with nobody there, it waits
function m3Patrol(s, run, step, players, where) {
  const st = m3State(run)
  if (!st.owed) return
  const p = players.filter(q => opsFar(q, where) <= M3_BLAME).sort((a, b) => opsFar(a, where) - opsFar(b, where))[0]
  if (!step.ambush) st.owed = false
  if (!step.ambush || !p) return
  opsAmbush(s, run, step, { dim: st.dim, x: Math.floor(p.x), z: Math.floor(p.z) }, players)
  if (!run.ambushed) return
  run.ambushed = false
  st.owed = false
}

// ---------- trail ----------
const m3WayOn = st => TR('m3.trail.way', TR('op.dir.' + m3Dir(st.last, st.points[st.at])), String(st.at), String(st.points.length)).color('yellow')
function m3Trailing(s, run, step, at, players) {
  let st = m3State(run)
  if (!st) {
    let from = run.places[step.from]
    if (!players.some(p => opsFar(p, from) <= M3_NEAR)) return
    st = m3Trail(run, from, at, Math.random)
    st.dim = at.dim
    s.tell(TR('m3.trail.start', TR('m3.look.' + st.look)).color(M3_GOLD))
    s.tell(m3WayOn(st))
  }
  if (st.at >= step.signs) return
  const next = st.points[st.at], where = { dim: st.dim, x: next[0], z: next[1] }
  if (!st.marks.length && players.some(p => opsFar(p, where) <= OPS_WAKE)) {
    // one on each side of the way
    let dx = next[0] - st.last[0], dz = next[1] - st.last[1], d = Math.max(1, Math.hypot(dx, dz))
    let sides = [12, -12].map(k => ({ dim: st.dim, x: Math.floor(next[0] - dz / d * k), z: Math.floor(next[1] + dx / d * k) }))
    if (sides.every(o => opsLoaded(s, o))) sides.forEach(o => m3Put(s, run, st, o.x, o.z, 4, 'trail'))
  }
  m3Keep(s, run, st, 'trail')
  m3Patrol(s, run, step, players, where)
  const left = st.marks.filter(m => !m[3])
  players.forEach(p => {
    if (String(p.level.dimension) != st.dim || !left.length) return
    let d = left.map(m => Math.hypot(m[0] - p.x, m[2] - p.z)).reduce((a, b) => Math.min(a, b), 1e9)
    if (d < 90) p.setStatusMessage(TR('op.hint.' + (d < 7 ? 'hot' : d < 18 ? 'warm' : 'cold')).color(d < 7 ? 'red' : d < 18 ? 'gold' : 'aqua'))
  })
}
function m3Sign(s, data, p, i, block) {
  const run = data.run, st = m3State(run)
  if (!p.isCrouching()) {
    p.tell(TR('m3.trail.reads', TR('m3.look.' + m3Shows(st, i))).color('yellow'))
    p.tell(TR('m3.trail.rule').color('gray'))
    return
  }
  const out = m3Follow(run, i, Math.random)
  if (out == 'no') return
  soundAt(block.level, block.x, block.y, block.z, 'minecraft:block.sand.break', 'block', 1, 1)
  if (out == 'wrong') {
    m3Take(s, run, st.dim, st.marks[i])
    s.tell(TR('m3.trail.wrong').color(M3_RED))
  } else {
    st.marks.forEach(m => m3Take(s, run, st.dim, m))
    st.marks = []
    if (st.at < st.points.length) s.tell(m3WayOn(st))
  }
  opsSave(s, data)
}

// ---------- judge ----------
function m3Suspect(s, run, step, at, i) {
  const man = m3State(run).men[i]
  // where this one stands: while that ground is out, nobody can say that the suspect is gone
  if (man.at && !opsLoaded(s, { dim: at.dim, x: man.at[0], z: man.at[1] })) return
  const spot = opsSpot(s, at, 7), tags = ['dop', OPS_SESSION, opsRunTag(run), 'dop_suspect', 'dop_sus' + i]
  opsCmd(s, at.dim, `summon dune_creatures:${step.troops[0].split('@')[0]} ${spot[0]} ${spot[1]} ${spot[2]} {Tags:[${tags.map(t => '"' + t + '"').join(',')}],DuneSide:"ours",DuneOrder:"hold",DunePost:[I;${spot[0]},${spot[1]},${spot[2]}],` +
    `PersistenceRequired:1b,Invulnerable:1b,CustomNameVisible:1b,CustomName:'${opsDressed('m3.role.' + man.role, step.troops[0].split('@')[1])}'}`)
  man.at = [spot[0], spot[2]]
}
function m3Judging(s, run, step, at, players) {
  let st = m3State(run)
  const near = opsLoaded(s, at) && players.some(p => opsFar(p, at) <= OPS_WAKE)
  if (!st) {
    if (!near) return
    st = m3Judge(run, Math.random)
    st.dim = at.dim
    s.tell(TR('m3.judge.rule').color(M3_GOLD))
  }
  if (near && !st.marks.length) for (let i = 0; i < M3_TRAITS.length; i++) m3Put(s, run, st, at.x, at.z, step.spread, 'judge')
  m3Keep(s, run, st, 'judge')
  if (near && (!opsMem.ready.men || opsMem.clock % 5 == 0)) {
    opsMem.ready.men = true
    let here = opsSoldiers(s, st.dim, 'dop_suspect').filter(en => en.getTags().contains(OPS_SESSION) == true), gone = []
    st.men.forEach((m, i) => {
      let same = here.filter(en => en.getTags().contains('dop_sus' + i) == true)
      // one of each: another one came back with its ground, or stands for somebody already sent away
      same.slice(m.out ? 0 : 1).forEach(en => en.discard())
      if (!m.out && !same.length) gone.push(i)
    })
    if (gone.length) gone.slice(0, opsRoom(s, st.dim, gone.length)).forEach(i => m3Suspect(s, run, step, at, i))
  }
  // the other patrols of the mission do not come from here: the accuser is the one they look for
  m3Patrol(s, run, step.troops[1] ? Object.assign({}, step, { troops: step.troops.slice(1) }) : step, players, at)
}
function m3Clue(s, data, p, i) {
  const st = m3State(data.run)
  st.read[i] = true
  m3Take(s, data.run, st.dim, st.marks[i])
  s.tell(TR('m3.judge.clue', TR('m3.trait.' + m3Trait(i, st.truth[i])), String(st.read.filter(r => r).length)).color('green'))
  opsSave(s, data)
}
function m3Speak(s, data, p, en) {
  const run = data.run, st = m3State(run)
  if (!st || !st.men) return
  let i = -1
  st.men.forEach((m, k) => { if (en.getTags().contains('dop_sus' + k) == true) i = k })
  if (i < 0) return
  const who = TR('m3.role.' + st.men[i].role)
  if (!p.isCrouching()) {
    p.tell(TR('m3.judge.says', who, TR('m3.trait.' + m3Trait(0, st.men[i].t[0])), TR('m3.trait.' + m3Trait(1, st.men[i].t[1])), TR('m3.trait.' + m3Trait(2, st.men[i].t[2]))).color('yellow'))
    return
  }
  const out = m3Accuse(run, i)
  if (out == 'no') return
  if (out != 'ok') en.discard()
  s.tell(TR('m3.judge.' + out, who).color(out == 'ok' ? 'green' : M3_RED))
  if (out == 'lost') { opsLose(s, data, true); return }
  opsSave(s, data)
}

// ---------- guard ----------
const m3Xyz = spot => spot.split(',').map(Number)
function m3Guarding(s, run, step, at, players, dt) {
  const st = m3State(run) || m3Guard(run), need = m3Work(run)
  st.dim = at.dim
  const there = players.some(p => opsFar(p, at) <= opsReach(step, run))
  if (opsLoaded(s, at)) {
    // a block on land that is out is taken as standing, and nobody goes for it
    let read = spot => { let b = m3Xyz(spot); return opsLoaded(s, { dim: at.dim, x: b[0], z: b[2] }) }
    let up = run.work.filter(spot => {
      if (!read(spot)) return true
      let b = m3Xyz(spot)
      return opsBlockId(s, at.dim, b[0], b[1], b[2]).slice(-step.block.length) == step.block
    })
    if (!m3Stands(run, dt, up.length)) { s.tell(TR('m3.guard.lost').color(M3_RED)); return false }
    let near = up.filter(read)
    if (near.length) m3Tearing(s, run, st, at, near)
  }
  const low = st.standing < need
  // the attack waits for the work; once begun, its clock stands still while too little is left
  if ((!low || run.wave > 0) && !opsHolding(s, run, step, at, players, there && low ? 0 : dt)) return false
  if (low && there) players.forEach(p => p.setStatusMessage(TR('m3.guard.low', String(st.standing), String(need)).color(M3_RED)))
  return true
}
// One soldier in two does not look for the players: only a blow turns it away from the work
function m3Breaks(s, en) {
  const data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'guard') return false
  const id = String(en.uuid)
  return id.codePointAt(id.length - 1) % 2 == 0
}
// A soldier nobody keeps busy goes for the nearest block, and pulls it down
function m3Tearing(s, run, st, at, up) {
  opsSoldiers(s, at.dim, 'dop_foe' + run.step).forEach(en => {
    if (en.getTarget()) return
    let best = null, near = 1e9
    up.forEach(spot => {
      let b = m3Xyz(spot), d = Math.hypot(b[0] + 0.5 - en.x, b[2] + 0.5 - en.z)
      if (d < near) { near = d; best = spot }
    })
    let b = m3Xyz(best)
    if (near > 3) {
      if (opsMem.clock % 3 == 0) en.frontOrder('attack', b[0], b[1], b[2], '')
      return
    }
    if (!m3Tear(st, best)) return
    // the block falls as an item: the players put it back. Glass gives nothing when it is broken: it is given
    let id = opsBlockId(s, at.dim, b[0], b[1], b[2])
    if (/glass$/.test(id) && id != 'minecraft:tinted_glass') opsCmd(s, at.dim, `summon minecraft:item ${b[0] + 0.5} ${b[1] + 0.3} ${b[2] + 0.5} {Item:{id:"${id}",count:1}}`)
    opsCmd(s, at.dim, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air destroy`)
    s.tell(TR('m3.guard.fell', String(st.standing - 1), String(m3Work(run))).color(M3_RED))
  })
}

// ---------- drive ----------
function m3Cart(s, run, st) {
  const x = Math.floor(st.cart[0]), z = Math.floor(st.cart[2]), y = opsHigh(s, st, x, z)
  opsCmd(s, st.dim, `summon dune_vehicles:buggy ${x + 0.5} ${y} ${z + 0.5} {Tags:["dop_cart","dop_cart${run.step}","${opsRunTag(run)}"],Fuel:24000,Health:40f,Invulnerable:1b,CustomName:'${TJ('m3.drive.cart', 'gold')}'}`)
  st.cart = [x + 0.5, null, z + 0.5]
}
// It never becomes an item, and what its trunk holds stays on the ground (as battleTakeBack, dune_battle.js)
function m3TakeBack(s, dim, en) {
  const nbt = en.nbt, x = en.x, y = en.y, z = en.z, list = nbt && nbt.contains('Trunk') ? nbt.getList('Trunk', 10) : null
  en.ejectPassengers()
  en.discard()
  if (list) for (let i = 0; i < list.size(); i++) opsCmd(s, dim, `summon minecraft:item ${x} ${y + 0.5} ${z} {Item:${list.getCompound(i)}}`)
}
function m3Driving(s, run, step, at, players) {
  const from = run.places[step.from]
  let st = m3State(run)
  if (!st) {
    if (!opsLoaded(s, from) || !players.some(p => opsFar(p, from) <= M3_NEAR)) return
    // beside the middle of the place: the lantern and the people stand there
    st = m3Drive(run, { x: from.x + 5, z: from.z + 5 })
    st.dim = from.dim
    s.tell(TR('m3.drive.rule', String(Math.floor(M3_FAST)), String(M3_NEED), String(M3_JARS)).color(M3_GOLD))
  }
  const carts = opsSoldiers(s, st.dim, 'dop_cart' + run.step).filter(en => en.getTags().contains(opsRunTag(run)) == true), en = carts[0]
  carts.slice(1).forEach(c => m3TakeBack(s, st.dim, c))
  if (!en) {
    // not there though somebody looks at the place: a worm took it, or it has just been asked for
    let spot = { dim: st.dim, x: Math.floor(st.cart[0]), z: Math.floor(st.cart[2]) }
    st.driven = false
    if (!opsLoaded(s, spot) || !players.some(p => opsFar(p, spot) <= M3_NEAR)) return
    st.gone++
    if (st.placed && st.gone < 10) return
    if (st.placed) s.tell(TR('m3.drive.back').color(M3_RED))
    st.gone = 0
    st.placed = true
    m3Cart(s, run, st)
    return
  }
  st.gone = 0
  st.driven = !!en.getControllingPassenger()
  const what = m3Road(st, en.x, en.y, en.z), left = Math.hypot(en.x - at.x, en.z - at.z)
  if (what) {
    soundAt(s.getLevel(st.dim), en.x, en.y, en.z, 'minecraft:block.glass.break', 'block', 2, 1)
    s.tell(TR('m3.drive.' + what, String(st.jars), String(M3_NEED)).color(M3_RED))
  }
  if (what == 'empty') {
    // a full load again, where it was taken
    m3TakeBack(s, st.dim, en)
    st.jars = M3_JARS
    st.cart = [from.x + 5, null, from.z + 5]
    st.placed = false
    return
  }
  if (left <= opsReach(step, run)) st.home = true
  if (step.ambush && !run.ambushed && left < Math.hypot(from.x - at.x, from.z - at.z) / 2) opsAmbush(s, run, step, { dim: st.dim, x: Math.floor(en.x), z: Math.floor(en.z) }, players)
  const line = TR('m3.drive.bar', String(Math.round(st.speed)), String(Math.floor(M3_FAST)), String(st.jars), String(Math.round(left))).color(st.speed > M3_FAST ? M3_RED : 'yellow')
  players.forEach(p => { if (opsFar(p, { dim: st.dim, x: en.x, z: en.z }) <= 24) p.setStatusMessage(line) })
}
// Stopped by a wall or a cliff: empty, it is carried a little way towards the goal. Nobody is stuck, and driving stays faster
function m3Lift(s, data, p, en) {
  const run = data.run, st = m3State(run)
  if (!st || !st.cart) return
  if (en.getPassengers().isEmpty() != true || opsMem.clock < (opsMem.lift || 0)) { p.tell(TR('m3.drive.wait').color(M3_RED)); return }
  const at = run.places[opsNow(run).place], d = Math.max(1, Math.hypot(at.x - en.x, at.z - en.z)), go = Math.min(M3_LIFT, d)
  const x = Math.floor(en.x + (at.x - en.x) / d * go), z = Math.floor(en.z + (at.z - en.z) / d * go)
  if (!opsLoaded(s, { dim: st.dim, x: x, z: z })) return
  const y = opsHigh(s, st, x, z)
  opsMem.lift = opsMem.clock + 10
  en.teleportTo(x + 0.5, y, z + 0.5)
  st.cart = [x + 0.5, null, z + 0.5]
  p.tell(TR('m3.drive.lift').color('green'))
  opsSave(s, data)
}

// ---------- the card ----------
// Where the card points: the last sign and not the end of the trail; the buggy when nobody drives it
// a place that says where its caches may stand (spots) is pointed at there: its own point can be a forecourt far from them
function m3Marks(at, step) {
  if (!step.caches || !at || !at.spots || !at.spots.length) return at
  const mid = i => Math.round(at.spots.reduce((sum, c) => sum + c[i], 0) / at.spots.length)
  return { dim: at.dim, x: mid(0), z: mid(2) }
}
function m3Aim(run, step) {
  if (typeof m7Aim == 'function' && m7Is(step)) return m7Aim(run, step)
  if (typeof m8Aim == 'function' && m8Is(step)) return m8Aim(run, step)
  if (typeof m9Aim == 'function' && m9Is(step)) return m9Aim(run, step)
  if (typeof m10Aim == 'function' && m10Is(step)) return m10Aim(run, step)
  if (step.kind != 'trail' && step.kind != 'drive') return m3Marks(run.places[step.place], step)
  const st = m3State(run)
  if (!st) return run.places[step.from]
  if (step.kind == 'trail') return { dim: st.dim, x: st.last[0], z: st.last[1] }
  return st.driven ? run.places[step.place] : { dim: st.dim, x: Math.floor(st.cart[0]), z: Math.floor(st.cart[2]) }
}
function m3Detail(p, run) {
  const step = opsNow(run), st = m3State(run)
  if (typeof wrDetail == 'function') wrDetail(p, run) // dune_written_acts.js
  if (typeof m7Detail == 'function') m7Detail(p, run)
  if (typeof m8Detail == 'function') m8Detail(p, run)
  if (typeof m9Detail == 'function') m9Detail(p, run)
  if (typeof m10Detail == 'function') m10Detail(p, run)
  if (step.kind == 'trail') {
    if (!st) p.tell(TR('m3.trail.wait').color('gray'))
    else if (st.at < st.points.length) {
      p.tell(TR('m3.trail.start', TR('m3.look.' + st.look)).color('gray'))
      p.tell(m3WayOn(st))
    }
    p.tell(TR('m3.trail.rule').color('gray'))
  }
  if (step.kind == 'judge') {
    p.tell(TR('m3.judge.rule').color('gray'))
    if (st) st.read.forEach((r, i) => { if (r) p.tell(TR('m3.judge.known', TR('m3.trait.' + m3Trait(i, st.truth[i]))).color('green')) })
  }
  if (step.kind == 'guard') p.tell(TR('m3.guard.rule', String(m3Work(run)), opsTime(step.sec)).color('gray'))
  if (step.kind == 'drive') {
    p.tell(TR('m3.drive.rule', String(Math.floor(M3_FAST)), String(M3_NEED), String(M3_JARS)).color('gray'))
    p.tell(TR('m3.drive.help').color('gray'))
  }
}

// ---------- what the players do ----------
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.block.id) != 'minecraft:barrel') return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const i = m3MarkAt(data.run, e.block)
  if (i < 0) return
  if (opsNow(data.run).kind == 'trail') m3Sign(s, data, p, i, e.block)
  else m3Clue(s, data, p, i)
  e.cancel()
})
BlockEvents.broken(e => {
  if (!e.server || String(e.block.id) != 'minecraft:barrel') return
  const data = opsLoad(e.server)
  if (opsLive(data) && m3MarkAt(data.run, e.block) >= 0) e.cancel()
})
BlockEvents.placed(e => {
  const p = e.player
  if (!p || !e.server) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'guard') return
  const run = data.run, step = opsNow(run), at = run.places[step.place], b = e.block, spot = b.x + ',' + b.y + ',' + b.z
  if (String(b.level.dimension) != at.dim || Math.hypot(b.x - at.x, b.z - at.z) > M3_NEAR || String(b.id).slice(-step.block.length) != step.block) return
  if (!run.work) run.work = []
  // Only what the mission had built is attacked: a fallen block counts again once back in its place, and the other blocks
  // of the players are theirs. New places are taken only when the building was cut short (step skipped by an operator)
  if (run.work.length >= step.count || run.work.indexOf(spot) >= 0) return
  run.work.push(spot)
  opsSave(s, data)
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND') return
  const tags = e.target.getTags(), man = tags.contains('dop_suspect') == true
  if (!man && tags.contains('dop_cart') != true) return
  if (!man && !p.isCrouching()) return // the driver gets in
  const data = opsLoad(s)
  if (!opsLive(data) || tags.contains(opsRunTag(data.run)) != true) return
  if (man) m3Speak(s, data, p, e.target)
  else m3Lift(s, data, p, e.target)
  e.cancel()
})
