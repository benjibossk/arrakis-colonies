// Shared operations in the game ("missions"): the card, the places, the checks, the times, the commands.
// The rules and the data are in dune_ops_engine.js (tested by tools/test_ops.js).
// Saved in persistentData 'dune_ops' { run, num, done, owed }, finished runs in 'dune_ops_history'. Soldiers only live in the world:
// after a restart those of the former session are discarded and the step puts back what is still to beat.

const OPS_SESSION = 'dops' + Math.floor(Math.random() * 1e9)
const OPS_GIEDI = 'dune:giedi_prime', OPS_ARRAKIS = 'dune:arrakis'
const OPS_BAR = 'dune:mission'
const OPS_AT_HAND = 16, OPS_BUILD = 12, OPS_WAKE = 64, OPS_HISTORY = 12
const opsMem = { ready: {}, last: 0, seen: {}, confirm: {}, empty: 0, clock: 0 }

// ---------- saved data ----------
function opsLoad(s) {
  let raw = String(s.persistentData.getString('dune_ops') || '')
  if (raw == '') return { run: null, num: 0, done: {}, owed: {} }
  let data = JSON.parse(raw), at = data.run ? data.run.places : null
  if (at && at.cave && !at.halt_a) Object.assign(at, opsRoute(at.post, at.cave, 1)) // a mission begun before the halts
  return data
}
const opsSave = (s, data) => s.persistentData.putString('dune_ops', JSON.stringify(data))
const opsHistory = s => JSON.parse(String(s.persistentData.getString('dune_ops_history') || '') || '[]')
const opsLive = data => !!data.run && data.run.state == 'run'
const opsRunTag = run => 'dopr' + run.num
const opsCmd = (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`)
const opsFar = (p, at) => String(p.level.dimension) == at.dim ? Math.hypot(p.x - at.x, p.z - at.z) : 1e9
const opsAlive = s => joueurs(s).filter(p => p.isAlive())
const opsLoaded = (s, at) => s.getLevel(at.dim).isLoaded(new FrontPos(at.x, 64, at.z))
const opsHigh = (s, at, x, z) => Number(s.getLevel(at.dim).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
// the point of a structure is one of its corners: give it room
const opsReach = step => step.radius || (step.place == 'sietch' || step.place.indexOf('station') == 0 ? 40 : OPS_AT_HAND)
const opsName = run => TR('op.' + run.id + '.name')
const opsStepName = (run, step) => TR('op.' + run.id + '.step.' + step)

// ---------- the places ----------
function opsFind(s, name, x, z) {
  try {
    let at = s.getLevel(OPS_ARRAKIS).findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + name)), new ArkPos(x, 80, z), 32, false) // dune_arrakeen.js
    if (at) return { dim: OPS_ARRAKIS, x: Number(at.getX()), z: Number(at.getZ()) }
  } catch (err) { console.warn('mission: ' + name + ' not found: ' + err) }
  return null
}
// a point "near" to "far" blocks away; rock asks the noise biome, no chunk is loaded for it
function opsAround(s, dim, x, z, near, far, rock) {
  let level = s.getLevel(dim), at = null
  for (let i = 0; i < 40 && !at; i++) {
    let a = Math.random() * Math.PI * 2, d = near + Math.random() * (far - near)
    let px = Math.floor(x + Math.cos(a) * d), pz = Math.floor(z + Math.sin(a) * d)
    if (!rock || i == 39 || String(level.getUncachedNoiseBiome(px >> 2, 20, pz >> 2).getRegisteredName()) != 'dune:erg') at = { dim: dim, x: px, z: pz }
  }
  return at
}
// Every place of the chosen way, found once when the mission starts
function opsPlaces(s, p, run) {
  let places = { post: { dim: OPS_ARRAKIS, x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) } }
  let post = places.post, wants = opsSteps(run).map(step => step.place)
  if (wants.indexOf('store') >= 0) {
    places.store = opsAround(s, OPS_GIEDI, DV_PLANETS.giedi.x, DV_PLANETS.giedi.z, 220, 300, false)
    let d = Math.max(1, Math.hypot(places.store.x, places.store.z))
    places.watch = { dim: OPS_GIEDI, x: Math.floor(places.store.x - places.store.x / d * 56), z: Math.floor(places.store.z - places.store.z / d * 56) }
  }
  if (wants.indexOf('cave') >= 0) places.cave = opsAround(s, OPS_ARRAKIS, post.x, post.z, 300, 420, true)
  if (places.cave) {
    // the side with more rock: worms
    let level = s.getLevel(OPS_ARRAKIS), rock = at => String(level.getUncachedNoiseBiome(at.x >> 2, 20, at.z >> 2).getRegisteredName()) != 'dune:erg' ? 1 : 0
    let sides = [1, -1].map(side => opsRoute(post, places.cave, side)), dry = sides.map(r => rock(r.halt_a) + rock(r.halt_b))
    Object.assign(places, sides[dry[1] > dry[0] ? 1 : 0])
  }
  if (wants.indexOf('sietch') >= 0) places.sietch = opsFind(s, 'sietch', post.x, post.z) || opsAround(s, OPS_ARRAKIS, post.x, post.z, 500, 700, true)
  // an operation may use the second station only (c1_officer)
  if (wants.indexOf('station_a') >= 0 || wants.indexOf('station_b') >= 0) {
    let a = opsFind(s, 'ecological_station', post.x, post.z) || opsAround(s, OPS_ARRAKIS, post.x, post.z, 600, 800, false)
    let b = null
    Array.from([[1500, 0], [0, 1500], [-1500, 0], [0, -1500]]).forEach(o => {
      if (b) return
      let found = opsFind(s, 'ecological_station', a.x + o[0], a.z + o[1])
      if (found && Math.hypot(found.x - a.x, found.z - a.z) > 300) b = found
    })
    places.station_a = a
    places.station_b = b || opsAround(s, OPS_ARRAKIS, a.x, a.z, 600, 800, false)
  }
  return places
}

// ---------- soldiers ----------
// to: where the order leads, its own place without it
function opsSummon(s, run, troop, side, at, order, tags, to) {
  let x = Math.floor(at.x + Math.random() * 9 - 4), z = Math.floor(at.z + Math.random() * 9 - 4)
  let y = opsHigh(s, at, x, z)
  let px = to ? Math.floor(to.x) : x, pz = to ? Math.floor(to.z) : z, py = to ? opsHigh(s, at, px, pz) : y
  let all = ['dop', OPS_SESSION, opsRunTag(run)].concat(tags)
  opsCmd(s, at.dim, `summon dune_creatures:${troop} ${x} ${y} ${z} {Tags:[${all.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"${order}",DunePost:[I;${px},${py},${pz}],PersistenceRequired:1b}`)
}
function opsSoldiers(s, dim, tag) {
  let out = []
  s.getLevel(dim).getEntities().forEach(en => { if (en.getTags().contains(tag) && en.isAlive()) out.push(en) })
  return out
}
// Strays: of a former session, of a finished mission, or of every mission when none runs
function opsSweep(s, data) {
  let tag = opsLive(data) ? opsRunTag(data.run) : ''
  Array.from([OPS_ARRAKIS, OPS_GIEDI]).forEach(dim => {
    opsSoldiers(s, dim, 'dop').filter(en => !en.getTags().contains(OPS_SESSION) || !en.getTags().contains(tag)).forEach(en => en.discard())
  })
}

// ---------- preparing a step, once its ground is loaded ----------
function opsLantern(s, at) {
  if (at.lit) return
  at.lit = true
  let x = at.x + 2, z = at.z + 2, y = opsHigh(s, at, x, z)
  for (let i = 0; i < 3; i++) opsCmd(s, at.dim, `setblock ${x} ${y + i} ${z} minecraft:dark_oak_fence keep`)
  opsCmd(s, at.dim, `setblock ${x} ${y + 3} ${z} minecraft:lantern keep`)
}
function opsCaches(s, run) {
  let at = run.places.store
  if (run.places.caches) {
    // a cache blown up before it was burnt comes back
    if (opsNow(run).kind == 'use') run.places.caches.forEach((c, i) => {
      if (run.used.indexOf(i) < 0) opsCmd(s, at.dim, `setblock ${c[0]} ${c[1]} ${c[2]} minecraft:barrel[facing=up]{CustomName:'${TJ('op.cache', 'gold')}'} keep`)
    })
    return
  }
  run.places.caches = []
  Array.from([[0, 0], [5, 2], [-3, 5]]).forEach(o => {
    let x = at.x + o[0], z = at.z + o[1], y = opsHigh(s, at, x, z)
    opsCmd(s, at.dim, `setblock ${x} ${y} ${z} minecraft:barrel[facing=up]{CustomName:'${TJ('op.cache', 'gold')}'}`)
    run.places.caches.push([x, y, z])
  })
  opsLantern(s, at)
}
function opsWounded(s, run, step) {
  let at = run.places.hurt || run.places.cave
  if (!opsLoaded(s, at)) return
  for (let i = run.lost; i < step.wounded; i++) opsSummon(s, run, 'atreides_trooper', 'ours', at, 'hold', ['dop_hurt'])
  if (!opsSoldiers(s, at.dim, 'dop_friend').length) for (let i = 0; i < (step.friends || 0); i++) opsSummon(s, run, 'fremen_warrior', 'ours', at, 'hold', ['dop_friend'])
  s.runCommandSilent(`effect give @e[tag=dop_hurt] minecraft:slowness infinite 0 true`)
  opsMem.ready.hurt = true
}
const opsEscortStep = run => opsSteps(run).filter(step => step.kind == 'escort')[0]

function opsPrepare(s, run, players) {
  let step = opsNow(run), at = run.places[step.place]
  let near = players.some(p => opsFar(p, at) <= OPS_WAKE) && opsLoaded(s, at)
  if (near) {
    if (step.place == 'cave' || step.place == 'watch' || step.place.indexOf('halt') == 0) opsLantern(s, at)
    if (step.place == 'store') opsCaches(s, run)
    if (step.kind == 'clear' && !opsMem.ready.guards) {
      opsMem.ready.guards = true
      if (!run.spawned) run.spawned = opsGuards(step, run.n, run.diff)
      let tag = 'dop_foe' + run.step
      for (let i = run.dead; i < run.spawned; i++) opsSummon(s, run, step.troops[i % step.troops.length], 'foe', at, 'hold', ['dop_foe', tag])
    }
  }
  // the wounded wait in their cave as soon as someone is there
  let escort = opsEscortStep(run)
  // not before the besiegers are beaten
  if (escort && !opsMem.ready.hurt && ((step.place == 'cave' && step.kind == 'give') || step.kind == 'escort')) {
    let where = run.places.hurt || run.places.cave
    if (players.some(p => opsFar(p, where) <= OPS_WAKE)) opsWounded(s, run, escort)
  }
}

// The wounded follow whoever is close; half-way to each halt, a patrol falls on them
function opsEscort(s, run, players) {
  let step = opsNow(run), goal = run.places[step.place], arrived = 0
  let hurt = opsSoldiers(s, OPS_ARRAKIS, 'dop_hurt'), column = hurt.concat(opsSoldiers(s, OPS_ARRAKIS, 'dop_friend'))
  column.forEach(en => {
    let leader = players.filter(p => String(p.level.dimension) == OPS_ARRAKIS && Math.hypot(p.x - en.x, p.z - en.z) < 24)[0]
    if (leader && String(en.frontOrderName()) != 'follow') en.frontOrder('follow', en.x, en.y, en.z, String(leader.uuid))
  })
  // those the ground stops: dune_follow.js
  let foes = opsSoldiers(s, OPS_ARRAKIS, 'dop').filter(en => en.getTags().contains('dop_ambush') || en.getTags().contains('dop_foe'))
  players.filter(p => String(p.level.dimension) == OPS_ARRAKIS).forEach(p => {
    followHelp(s, p, column.filter(en => followGap(p, en) <= 40 && !players.some(q => q != p && opsFar(q, { dim: OPS_ARRAKIS, x: en.x, z: en.z }) < opsFar(p, { dim: OPS_ARRAKIS, x: en.x, z: en.z }))), foes)
  })
  hurt.forEach(en => { if (Math.hypot(en.x - goal.x, en.z - goal.z) <= step.radius) arrived++ })
  if (!hurt.length) return arrived
  let first = hurt[0]
  run.places.hurt = { dim: OPS_ARRAKIS, x: Math.floor(first.x), z: Math.floor(first.z) }
  if (opsAmbushDue(run, Math.hypot(first.x - goal.x, first.z - goal.z))) {
    let from = opsAround(s, OPS_ARRAKIS, run.places.hurt.x, run.places.hurt.z, 24, 32, false)
    if (opsLoaded(s, from)) { // else the next second, elsewhere
      run.ambushed = true
      let n = opsGuards({ guards: step.ambush }, run.n, run.diff)
      for (let i = 0; i < n; i++) opsSummon(s, run, i % 2 ? 'harkonnen_rifleman' : 'harkonnen_trooper', 'foe', from, 'attack', ['dop_ambush'], first)
      players.forEach(p => p.tell(TR('op.ambush').color('red')))
    }
  }
  return arrived
}

// ---------- the card and the bar ----------
function opsWhere(p, at) {
  if (String(p.level.dimension) != at.dim) return TR(at.dim == OPS_GIEDI ? 'op.where.giedi' : 'op.where.arrakis').color('yellow')
  let dirs = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
  let k = Math.round(Math.atan2(at.x - p.x, p.z - at.z) / (Math.PI / 4))
  return TR('op.where', String(Math.round(opsFar(p, at))), TR('op.dir.' + dirs[(k + 8) % 8])).color('yellow')
}
function opsDetail(p, run) {
  let step = opsNow(run)
  if (step.kind == 'give') opsMissing(run).forEach(i => p.tell(TR('op.missing', String(i[1]), Item.of(i[0]).getHoverName()).color('gray')))
  if (step.kind == 'clear' && run.spawned) p.tell(TR('op.guards', String(Math.max(0, run.spawned - run.dead))).color('gray'))
  if (step.kind == 'use') {
    p.tell(TR('op.caches', String(run.used.length), String(step.caches), Item.of(step.item).getHoverName()).color('gray'))
    if (step.sneak) p.tell(TR('op.sneak').color('gray'))
  }
  if (step.kind == 'build') p.tell(TR('op.built', String(run.built.length), String(step.count)).color('gray'))
  if (step.kind == 'escort') p.tell(TR('op.wounded', String(opsWoundedAlive(run)), String(opsWoundedNeed(step))).color('gray'))
}
// brief: after the line that names the next step, what to do and where, not the whole card again
function opsCard(s, p, brief) {
  let data = opsLoad(s), run = data.run
  if (!brief) p.tell(TR('op.title').color('gold'))
  if (!opsLive(data)) {
    p.tell(TR('op.none').color('gray'))
    Object.keys(OPS).filter(id => typeof eraShows != 'function' || eraShows(s, id) === true).forEach(id => {
      p.tell(TR('op.' + id + '.name').color(data.done[id] ? 'green' : 'white'))
      p.tell(TR('op.' + id + '.about').color('gray'))
      let row = []
      Object.keys(OPS[id].ways).forEach(way => row.push(dvButton('op.' + id + '.way.' + way, 'aqua', `/dune_mission start ${id} ${way}`), ' '))
      dvTellraw(s, p, row)
    })
    return
  }
  let step = opsNow(run)
  if (!brief) p.tell(opsName(run).color('white'))
  if (!brief) p.tell(TR('op.step', String(run.step + 1), String(opsSteps(run).length), opsStepName(run, step.id)).color('white'))
  opsDetail(p, run)
  p.tell(opsWhere(p, run.places[step.place]))
  if (!brief) p.tell((step.roles.length > 1 ? TR('op.roles2', TR('op.role.' + step.roles[0]), TR('op.role.' + step.roles[1])) : TR('op.roles1', TR('op.role.' + step.roles[0]))).color('dark_aqua'))
  let row = []
  if (step.kind == 'give') row.push(dvButton('op.button.give', 'green', '/dune_mission give'), ' ')
  row.push(dvButton('op.button.card', 'aqua', '/dune_mission'), ' ', dvButton('op.button.stop', 'red', '/dune_mission stop'))
  dvTellraw(s, p, row)
}
function opsBar(s, run) {
  let name = JSON.stringify(TO('op.bar', TO('op.' + run.id + '.name'), TO('op.' + run.id + '.step.' + opsNow(run).id)))
  if (!opsMem.ready.bar) { opsMem.ready.bar = true; s.runCommandSilent(`bossbar add ${OPS_BAR} ${name}`); s.runCommandSilent(`bossbar set ${OPS_BAR} color yellow`) }
  s.runCommandSilent(`bossbar set ${OPS_BAR} name ${name}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} max ${opsSteps(run).length}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} value ${run.step}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} players @a`)
}
const opsBarOff = s => s.runCommandSilent(`bossbar remove ${OPS_BAR}`)

// ---------- the end ----------
// Those who have time on any step are the ones who took part
function opsTeam(run) {
  let names = {}
  run.log.forEach(line => Object.keys(line.players).forEach(n => { names[n] = true }))
  return Object.keys(names)
}
function opsClose(s, data, won, counts) {
  let run = data.run, first = won && !data.done[run.id]
  let past = [{ id: run.id, way: run.way, n: run.n, diff: run.diff, won: won, log: run.log }].concat(opsHistory(s)).slice(0, OPS_HISTORY)
  s.persistentData.putString('dune_ops_history', JSON.stringify(past))
  // war and pay only once per operation won: a replay is free and pays nothing
  if (counts && !data.done[run.id]) {
    let st = warGet(s)
    opsConsequence(st, run.id, won)
    warPut(s, st)
  }
  if (first) {
    data.done[run.id] = true
    let team = opsTeam(run), share = Math.floor(opsPay(run.id, run.n) / Math.max(1, team.length))
    team.forEach(name => {
      let p = playerNamed(s, name)
      if (!p) { data.owed[name] = (data.owed[name] || 0) + share; return }
      frontGive(s, p, share) // dune_front.js
      addRep(p, OPS[run.id].rep, 'mission', OPS[run.id].house)
    })
  }
  s.tell(TR(won ? 'op.' + run.id + '.won' : 'op.lost', opsName(run)).color(won ? 'green' : 'red'))
  data.run = null
  opsBarOff(s)
  opsMem.ready = {}
  opsSave(s, data)
  opsSweep(s, data)
}
function opsAdvance(s, data, skipped) {
  let run = data.run, out = opsNext(run, skipped)
  opsMem.ready = { bar: opsMem.ready.bar, hurt: opsMem.ready.hurt }
  // between two stretches the column stays where it is
  if (out != 'won' && opsNow(run).kind != 'escort') Array.from(['dop_hurt', 'dop_friend']).forEach(tag => {
    opsSoldiers(s, OPS_ARRAKIS, tag).forEach(en => en.frontOrder('hold', en.x, en.y, en.z, ''))
  })
  joueurs(s).forEach(p => soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 'master', 1, 1))
  if (out == 'won') { opsClose(s, data, true, true); return }
  s.tell(TR('op.next', opsName(run), opsStepName(run, opsNow(run).id)).color('gold'))
  opsSave(s, data)
  opsBar(s, run)
  joueurs(s).forEach(p => opsCard(s, p, true))
}
function opsLose(s, data, counts) {
  opsFail(data.run)
  opsClose(s, data, false, counts)
}

// ---------- every second ----------
function opsSecond(s) {
  opsMem.clock++
  let data = opsLoad(s), now = Date.now()
  let dt = opsMem.last ? Math.min(5, (now - opsMem.last) / 1000) : 0
  opsMem.last = now
  if (opsMem.clock % 5 == 0) opsSweep(s, data)
  if (!opsLive(data)) return
  let run = data.run, players = opsAlive(s)
  if (!players.length) return
  opsClock(run, dt, joueurs(s).map(p => String(p.username)))
  opsPrepare(s, run, players)
  let step = opsNow(run), at = run.places[step.place]
  let facts = { there: players.some(p => opsFar(p, at) <= opsReach(step)), arrived: 0 }
  if (step.kind == 'escort') {
    if (opsEscortLost(run)) { opsLose(s, data, true); return }
    facts.arrived = opsEscort(s, run, players)
    // same for the wounded: those still alive are found again where they were last seen
    let last = run.places.hurt || run.places.cave
    if (opsMem.ready.hurt && players.some(p => opsFar(p, last) <= 24) && !opsSoldiers(s, OPS_ARRAKIS, 'dop_hurt').length) {
      opsMem.gone = (opsMem.gone || 0) + 1
      if (opsMem.gone >= 30) { opsMem.gone = 0; opsMem.ready.hurt = false }
    } else opsMem.gone = 0
  }
  // soldiers that vanished without dying (a worm, a void) do not block the step
  if (step.kind == 'clear' && opsMem.ready.guards && players.some(p => opsFar(p, at) <= 24) && !opsSoldiers(s, at.dim, 'dop_foe' + run.step).length) {
    opsMem.empty++
    if (opsMem.empty >= 30) run.dead = run.spawned
  } else opsMem.empty = 0
  if (opsDone(run, facts)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
  opsBar(s, run)
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 == 7) opsSecond(e.server)
})

// ---------- what the players do ----------
function opsStartCmd(s, p, id, way) {
  let data = opsLoad(s)
  if (opsLive(data)) { p.tell(TR('op.busy').color('red')); return }
  if (!OPS[id] || !OPS[id].ways[way]) { p.tell(TR('op.unknown').color('red')); return }
  if (typeof eraShows == 'function' && !eraShows(s, id)) { p.tell(TR('era.locked').color('red')); return } // dune_eras.js
  if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('op.from_arrakis').color('red')); return }
  if (OPS[id].ways[way].some(step => step.place == 'store') && (!dvTravelOpen(p) || dvShut(s, 'giedi'))) { p.tell(TR('op.no_travel').color('red')); return }
  data.num++
  let run = opsStart(id, way, frontPlayerCount(s), difficultyName(s), data.num)
  run.places = opsPlaces(s, p, run)
  data.run = run
  opsMem.ready = {}
  opsMem.last = Date.now()
  opsLantern(s, run.places.post)
  opsSave(s, data)
  s.tell(TR('op.started', p.username, opsName(run)).color('gold'))
  opsBar(s, run)
  opsCard(s, p)
}
function opsGiveCmd(s, p) {
  let data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'give') { p.tell(TR('op.nothing').color('gray')); return }
  let run = data.run, at = run.places[opsNow(run).place]
  if (opsFar(p, at) > opsReach(opsNow(run))) { p.tell(TR('op.too_far').color('red')); p.tell(opsWhere(p, at)); return }
  let gave = 0
  opsMissing(run).forEach(i => {
    let n = opsGive(run, i[0], dvCount(p, i[0]))
    if (n) { dvTake(p, i[0], n); gave += n }
  })
  if (!gave) { p.tell(TR('op.empty_handed').color('gray')); opsDetail(p, run); return }
  p.tell(TR('op.taken', String(gave)).color('green'))
  if (opsDone(run, {})) { opsAdvance(s, data, false); return }
  opsSave(s, data)
  opsDetail(p, run)
}
function opsStopCmd(s, p) {
  let data = opsLoad(s), id = String(p.uuid), now = Date.now()
  if (!opsLive(data)) { p.tell(TR('op.none').color('gray')); return }
  if (!opsMem.confirm[id] || now - opsMem.confirm[id] > 10000) {
    opsMem.confirm[id] = now
    p.tell(TR('op.confirm_stop').color('yellow'))
    return
  }
  delete opsMem.confirm[id]
  opsLose(s, data, false)
}

// ---------- caches, building, deaths ----------
function opsCacheAt(data, block) {
  let run = data.run
  if (!run || !run.places.caches || String(block.level.dimension) != OPS_GIEDI) return -1
  for (let i = 0; i < run.places.caches.length; i++) {
    let c = run.places.caches[i]
    if (block.x == c[0] && block.y == c[1] && block.z == c[2]) return i
  }
  return -1
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.block.id) != 'minecraft:barrel') return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const cache = opsCacheAt(data, e.block)
  if (cache < 0) return
  const out = opsUse(data.run, cache, String(p.mainHandItem.id), p.isCrouching())
  if (out == 'ok') {
    dvTake(p, String(p.mainHandItem.id), 1)
    opsCmd(s, OPS_GIEDI, `setblock ${e.block.x} ${e.block.y} ${e.block.z} minecraft:air`)
    opsCmd(s, OPS_GIEDI, `particle minecraft:campfire_cosy_smoke ${e.block.x} ${e.block.y + 1} ${e.block.z} 0.5 1 0.5 0.01 60 force`)
    soundAt(e.block.level, e.block.x, e.block.y, e.block.z, 'minecraft:item.firecharge.use', 'block', 2, 1)
    p.tell(TR('op.burnt').color('green'))
    opsSave(s, data)
  } else if (out == 'item') p.tell(TR('op.need_item', Item.of(opsNow(data.run).item).getHoverName()).color('red'))
  else if (out == 'sneak') p.tell(TR('op.sneak').color('red'))
  else if (out == 'no') p.tell(TR('op.nothing').color('gray'))
  e.cancel()
})
BlockEvents.placed(e => {
  const p = e.player
  if (!p || !e.server) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'build') return
  const run = data.run, at = run.places[opsNow(run).place], b = e.block
  if (String(b.level.dimension) != at.dim || Math.hypot(b.x - at.x, b.z - at.z) > Math.max(OPS_BUILD, opsNow(run).place == 'post' ? 0 : 40)) return
  if (opsBuild(run, String(b.id), b.x + ',' + b.y + ',' + b.z)) {
    opsSave(s, data)
    p.tell(TR('op.built', String(run.built.length), String(opsNow(run).count)).color('green'))
  }
})
BlockEvents.broken(e => {
  if (!e.server) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const b = e.block
  if (opsCacheAt(data, b) >= 0) { e.cancel(); return }
  if (opsNow(data.run).kind != 'build' || !data.run.built.length) return
  opsUnbuild(data.run, b.x + ',' + b.y + ',' + b.z)
  opsSave(s, data)
})
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (!tags.contains('dop') || !tags.contains(OPS_SESSION)) return
  const s = en.server, data = opsLoad(s)
  if (!opsLive(data) || !tags.contains(opsRunTag(data.run))) return
  const run = data.run
  if (tags.contains('dop_foe' + run.step)) run.dead++
  else if (tags.contains('dop_hurt')) {
    run.lost++
    s.tell(TR('op.wounded_down').color('red'))
    if (opsEscortLost(run)) { opsLose(s, data, true); return }
  } else return
  opsSave(s, data)
})
// Falling again and again in the fight of the mission loses it: the group starts it again, its base untouched
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const run = data.run, step = opsNow(run)
  if (step.kind != 'clear' && step.kind != 'escort' && step.kind != 'use') return
  const at = step.kind == 'escort' ? (run.places.hurt || run.places.cave) : run.places[step.place]
  if (opsFar(p, at) > 96) return
  if (opsDeath(run)) { opsLose(s, data, true); return }
  opsSave(s, data)
})
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(220, () => {
    let q = playerNamed(s, name)
    if (!q) return
    let data = opsLoad(s), n = data.owed[name] || 0
    if (n > 0) {
      delete data.owed[name]
      opsSave(s, data)
      frontGive(s, q, n)
    }
    if (opsLive(data)) q.tell(TR('op.resume', opsName(data.run)).color('gold'))
  })
})

// ---------- times, for the operators ----------
const opsTime = sec => Math.floor(sec / 60) + ':' + ('0' + Math.floor(sec % 60)).slice(-2)
function opsTimesOf(s, p, id, way, n, log, state) {
  p.tell(TR('op.time.head', TR('op.' + id + '.name'), TR('op.' + id + '.way.' + way), String(n), TR('op.state.' + state)).color('gold'))
  let total = 0, plan = 0
  log.forEach(line => {
    total += line.sec
    plan += line.min
    let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
    let key = line.skipped ? 'op.time.skipped' : line.failed ? 'op.time.failed' : 'op.time.line'
    p.tell(TR(key, TR('op.' + id + '.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    console.info(`[mission] ${id}/${way} ${line.step} players=${n} seconds=${line.sec} plan=${line.min}min ${who}`)
  })
  p.tell(TR('op.time.total', opsTime(total), String(plan), String(opsEstimate(id, way))).color('white'))
}
function opsTimes(s, p) {
  let data = opsLoad(s)
  if (opsLive(data)) {
    let run = data.run, step = opsNow(run)
    let now = { step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players }
    opsTimesOf(s, p, run.id, run.way, run.n, run.log.concat([now]), 'run')
  }
  let past = opsHistory(s)
  past.slice(0, 3).forEach(h => opsTimesOf(s, p, h.id, h.way, h.n, h.log, h.won ? 'won' : 'lost'))
  // the town council is timed with the operations
  let told = typeof councilTimes == 'function' ? councilTimes(s, p) : 0
  if (!opsLive(data) && !past.length && !told) p.tell(TR('op.time.none').color('gray'))
}
function opsOperator(s, p, what) {
  let data = opsLoad(s)
  if (what == 'reset') {
    data.done = {}
    data.run = null
    opsBarOff(s)
    opsMem.ready = {}
    opsSave(s, data)
    opsSweep(s, data)
    p.tell(TR('op.reset').color('gray'))
    return
  }
  if (!opsLive(data)) { p.tell(TR('op.none').color('gray')); return }
  if (what == 'skip') opsAdvance(s, data, true)
  if (what == 'fail') opsLose(s, data, true)
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let start = C.literal('start')
  Object.keys(OPS).forEach(id => {
    let one = C.literal(id)
    Object.keys(OPS[id].ways).forEach(way => { one.then(C.literal(way).executes(later((s, p) => opsStartCmd(s, p, id, way)))) })
    start.then(one)
  })
  e.register(C.literal('dune_mission').executes(later(opsCard))
    .then(start)
    .then(C.literal('give').executes(later(opsGiveCmd)))
    .then(C.literal('stop').executes(later(opsStopCmd)))
    .then(C.literal('times').requires(op).executes(later(opsTimes)))
    .then(C.literal('skip').requires(op).executes(later((s, p) => opsOperator(s, p, 'skip'))))
    .then(C.literal('fail').requires(op).executes(later((s, p) => opsOperator(s, p, 'fail'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => opsOperator(s, p, 'reset')))))
})
