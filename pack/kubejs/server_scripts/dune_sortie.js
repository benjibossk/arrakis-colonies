// The outings of the smugglers' crew chief (the chief at the spaceport of Arrakis): three offers, a chosen
// danger, then the carryall to catch. Rules: dune_sortie_engine.js. No ground of dune_spr.js and no block is
// touched, so several crews go out at once. Closed until an operator opens it: /dune_sortie on. State: 'dune_sortie'.

const SRT_KEY = 'srt_on'
const SRT_SESSION = 'dsys' + Math.floor(Math.random() * 1e9)
const SRT_FOES = ['brigand', 'brigand_rifleman']
const SRT_MAX_RUNS = 6
const SRT_GUARDS = 4              // raiders standing at once, for one outing
const SRT_PATCH = 6               // radius of the spice patch, of a beacon, of the cache
const SRT_ABOARD = 8              // under the carryall
const SRT_WORM_EVERY = 120

const srtMem = {}
const srtState = s => {
  if (srtMem.state == null) srtMem.state = frontJson(s, 'dune_sortie', { next: 1, runs: {}, n: {}, day: {}, leaving: [], fast: false })
  return srtMem.state
}
const srtSave = s => frontKeep(s, 'dune_sortie', srtState(s))
const srtOpen = s => s.persistentData.getBoolean(SRT_KEY)
const srtRuns = s => Object.keys(srtState(s).runs).map(k => srtState(s).runs[k])
const srtRunOf = (s, id) => srtRuns(s).filter(run => run.members.some(m => m.id == id))[0]
const srtCount = (s, id) => srtState(s).n[id] || 0
const srtShips = () => typeof sprFerryMake == 'function' && sprLifts != null
const srtBoss = p => smugNear(p, 'smuggler_boss')
const srtMembers = (s, run) => run.members.map(m => frontOnline(s, m.id)).filter(p => p != null)
const srtSay = (s, run, text) => srtMembers(s, run).forEach(p => p.tell(text))
const srtFlat = (p, at) => Math.hypot(p.x - at[0], p.z - at[1])

// ---------------- the offers ----------------

function srtOfferParts(offer) {
  let parts = ['\n', Object.assign(TO('srt.offer', offer.danger, TO('srt.kind.' + offer.kind), srtPay(offer)), { color: 'gold' }), ' ']
  offer.conds.forEach((c, i) => {
    if (i > 0) parts.push(', ')
    parts.push(Object.assign(TO('srt.cond.' + c), { color: 'gray' }))
  })
  return parts
}

function srtBoard(s, p) {
  if (!srtOpen(s) || !srtBoss(p)) return
  let id = frontId(p)
  if (getRep(p, 'smugglers') < 0) { sietchSays(p, 'smuggler_boss', TR('smug.boss_refuse')); return }
  if (srtRunOf(s, id)) {
    sietchSays(p, 'smuggler_boss', TR('srt.boss_out'))
    dvTellraw(s, p, [dvButton('srt.drop', 'red', '/dune_sortie drop')])
    return
  }
  sietchSays(p, 'smuggler_boss', TR('srt.boss_offer'))
  let n = srtCount(s, id), parts = [TO('srt.board')]
  srtOffers(id, n).forEach((offer, i) => {
    srtOfferParts(offer).forEach(x => parts.push(x))
    parts.push(' ')
    parts.push(dvButton('srt.go', 'green', `/dune_sortie take ${n} ${i}`))
  })
  srtRuns(s).filter(run => run.phase == 'work').forEach(run => {
    let first = srtMembers(s, run)[0]
    if (first == null) return
    parts.push('\n')
    parts.push(dvButton('srt.join', 'aqua', `/dune_sortie join ${run.id}`, String(first.username), run.danger, TO('srt.kind.' + run.kind)))
  })
  dvTellraw(s, p, parts)
}

// ---------------- the ground ----------------

function srtFreeGround(s, lvl, x, z) {
  if (typeof landNear == 'function' && landNear(s, x, z, 96)) return false
  if (typeof sgeHolds == 'function' && sgeHolds(s, x, z, 64)) return false
  let free = true
  ImmColonies.getInstance().getColonies(lvl).forEach(c => {
    if (Math.hypot(Number(c.getCenter().getX()) - x, Number(c.getCenter().getZ()) - z) < 180) free = false
  })
  let claims = ImmClaims.api()
  if (claims.isManagerLoaded() && claims.getManager().getChunk(new ImmChunkPos(lvl, new $Pos(x, 64, z))) != null) free = false
  return free
}

// A point between near and far blocks of the chief, on no one's land
function srtSite(s, lvl, home, near, far) {
  let origin = duneOrigin(s), x = 0, z = 0
  for (let i = 0; i < 40; i++) {
    let a = Math.random() * Math.PI * 2, d = near + Math.random() * (far - near)
    x = Math.floor(home[0] + Math.cos(a) * d)
    z = Math.floor(home[2] + Math.sin(a) * d)
    if (Math.hypot(x - origin.x, z - origin.z) > 200 && srtFreeGround(s, lvl, x, z)) return [x, z]
  }
  return null
}

const srtLoaded = (lvl, x, z) => lvl.getChunkSource().getChunkNow(x >> 4, z >> 4) != null
const srtHigh = (lvl, at, other) => srtLoaded(lvl, at[0], at[1]) ? frontHigh(lvl, at[0], at[1]) : other

// ---------------- taking, joining, leaving ----------------

function srtTake(s, p, n, index) {
  let lvl = stormLevel(s), id = frontId(p), state = srtState(s)
  if (lvl == null || !srtOpen(s) || !srtBoss(p) || getRep(p, 'smugglers') < 0 || srtRunOf(s, id)) return
  if (n != srtCount(s, id)) { srtBoard(s, p); return }
  if (srtRuns(s).length >= SRT_MAX_RUNS) { sietchSays(p, 'smuggler_boss', TR('srt.boss_full')); return }
  let offer = srtOffers(id, n)[index]
  if (offer == null) return
  let home = [Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)]
  let reach = state.fast ? [50, 70] : SRT_REACH[offer.danger]
  let site = srtSite(s, lvl, home, reach[0], reach[1])
  if (site == null) { sietchSays(p, 'smuggler_boss', TR('srt.boss_nosite')); return }
  // the carryall waits some way back, on the side of the chief
  let back = state.fast ? 30 : 100 + Math.floor(Math.random() * 60)
  let len = Math.max(1, Math.hypot(home[0] - site[0], home[2] - site[1]))
  let pickup = [Math.floor(site[0] + (home[0] - site[0]) / len * back), Math.floor(site[1] + (home[2] - site[1]) / len * back)]
  let run = srtRun(state.next++, offer, [id], back)
  run.fast = state.fast === true
  run.home = home
  run.site = site
  run.pickup = pickup
  run.spots = []
  for (let i = 0; i < run.points; i++) {
    let a = i * Math.PI * 2 / run.points + Math.random(), d = run.fast ? 14 : 28 + Math.random() * 22
    run.spots.push([Math.floor(site[0] + Math.cos(a) * d), Math.floor(site[1] + Math.sin(a) * d)])
  }
  if (run.conds.indexOf('double') >= 0) run.second = [site[0] + (run.fast ? 16 : 34), site[1]]
  state.runs[run.id] = run
  srtSave(s)
  sietchSays(p, 'smuggler_boss', TR('srt.boss_go.' + run.kind))
  dvTellraw(s, p, [Object.assign(TO('srt.taken'), { color: 'yellow' }), ' ', dvButton('srt.drop', 'red', '/dune_sortie drop')])
  soundAt(lvl, p.x, p.y, p.z, 'minecraft:block.note_block.bell', 'master', 1, 1)
}

function srtJoin(s, p, number) {
  let id = frontId(p), run = srtState(s).runs[number]
  if (!srtOpen(s) || !srtBoss(p) || getRep(p, 'smugglers') < 0 || run == null || run.phase != 'work' || srtRunOf(s, id)) return
  run.members.push({ id: id, part: 0 })
  srtSave(s)
  srtSay(s, run, TR('srt.joined', String(p.username)).color('aqua'))
  dvTellraw(s, p, [dvButton('srt.drop', 'red', '/dune_sortie drop')])
}

// What a member is owed and what follows. The record is written first, then the coins: nothing is paid twice
function srtSettle(s, run, id, aboard) {
  let state = srtState(s), day = Math.floor(campNow(s) / 24000)
  let mine = state.day[id] && state.day[id][0] == day ? state.day[id] : [day, 0, 0]
  let owed = srtShare(run, id, aboard, mine[1])
  if (srtTookPart(run, id)) state.n[id] = (state.n[id] || 0) + 1
  if (owed > 0) mine[1]++
  let first = aboard && owed > 0 && mine[2] == 0
  if (first) mine[2] = 1
  state.day[id] = mine
  run.members = run.members.filter(m => m.id != id)
  srtSave(s)
  let p = frontOnline(s, id)
  if (owed > 0) fieldGive(s, id, DV_MONEY.solari, owed, 'sortie')
  if (p == null) return
  p.tell(TR(aboard && owed > 0 ? 'srt.paid' : owed > 0 ? 'srt.paid_part' : 'srt.paid_none', owed).color(aboard ? 'green' : 'gray'))
  if (first) addRep(p, 1, 'sortie', 'smugglers')
}

// The outing is over for everyone: the raiders and the carryall go
function srtClose(s, run, now) {
  let state = srtState(s)
  delete state.runs[run.id]
  if (run.ship) state.leaving.push({ ship: run.ship, t: now ? 1000 : 0 })
  srtSave(s)
  srtFoes(s, run).forEach(en => en.discard())
}

function srtDrop(s, p) {
  let id = frontId(p), run = srtRunOf(s, id)
  if (run == null) return
  srtSettle(s, run, id, false)
  if (run.members.length == 0) srtClose(s, run, false)
}

function srtEnd(s, run, aboard) {
  run.members.map(m => m.id).forEach(id => {
    let in_ = aboard.indexOf(id) >= 0, p = frontOnline(s, id)
    if (in_ && p != null) deepRun(s, `tp ${p.username} ${run.home[0]} ${run.home[1]} ${run.home[2]}`)
    srtSettle(s, run, id, in_)
  })
  srtClose(s, run, false)
}

function srtStopAll(s) {
  srtRuns(s).forEach(run => {
    srtSay(s, run, TR('srt.called_off').color('gray'))
    run.members.map(m => m.id).forEach(id => srtSettle(s, run, id, false))
    srtClose(s, run, true)
  })
}

// ---------------- raiders ----------------

function srtFoes(s, run) {
  let out = [], lvl = stormLevel(s)
  if (lvl != null && run.kind == 'salvage')
    lvl.getEntities().forEach(en => { if (en.getTags().contains('dsy' + run.id) && en.isAlive()) out.push(en) })
  return out
}

function srtGuard(s, lvl, run, present) {
  if (run.phase != 'work' || run.t % 3 != 0 || !present.some(p => srtFlat(p, run.site) < 48)) return
  let want = Math.min(SRT_GUARDS, srtNeed(run, present.length) - run.kills)
  for (let i = srtFoes(s, run).length; i < want; i++) {
    let a = Math.random() * Math.PI * 2, at = [Math.floor(run.site[0] + Math.cos(a) * 12), Math.floor(run.site[1] + Math.sin(a) * 12)]
    let y = srtHigh(lvl, at, null)
    if (y == null || !lvl.isPositionEntityTicking(new $Pos(at[0], y, at[1]))) return
    deepRun(s, `summon dune_creatures:${SRT_FOES[i % 2]} ${at[0]} ${y} ${at[1]} {Tags:["dsy","${SRT_SESSION}","dsy${run.id}"],PersistenceRequired:1b}`)
  }
}

// ---------------- what is seen ----------------

function srtGoal(run, p) {
  if (run.phase != 'work') return false
  if (run.kind == 'spice')
    return srtFlat(p, run.site) <= SRT_PATCH || run.second != null && srtFlat(p, run.second) <= SRT_PATCH
  if (run.kind == 'salvage') return srtFlat(p, run.site) <= SRT_PATCH
  for (let i = 0; i < run.spots.length; i++)
    if (run.done.indexOf(i) < 0 && srtFlat(p, run.spots[i]) <= SRT_PATCH) return i
  return false
}

// the places still to be reached, for one player
function srtAims(run, p) {
  if (run.phase != 'work') return [run.pickup]
  if (run.kind == 'beacons') return run.spots.filter((x, i) => run.done.indexOf(i) < 0).sort((a, b) => srtFlat(p, a) - srtFlat(p, b))
  return run.second != null ? [run.site, run.second].sort((a, b) => srtFlat(p, a) - srtFlat(p, b)) : [run.site]
}

function srtMarks(s, lvl, run, p) {
  let aims = srtAims(run, p)
  aims.forEach(at => {
    if (srtFlat(p, at) > 160) return
    let y = srtHigh(lvl, at, Math.floor(p.y))
    let dust = run.phase != 'work' ? '0.2,0.9,0.3' : run.kind == 'spice' ? '0.95,0.5,0.05' : '0.3,0.6,1.0'
    let wide = run.phase != 'work' ? SRT_ABOARD / 2 : SRT_PATCH / 2
    deepRun(s, `particle minecraft:dust{color:[${dust}],scale:2.0} ${at[0]} ${y + 0.5} ${at[1]} ${wide} 0.2 ${wide} 0 30 force ${p.username}`)
    deepRun(s, `particle minecraft:dust{color:[${dust}],scale:3.0} ${at[0]} ${y + 9} ${at[1]} 0.2 5 0.2 0 25 force ${p.username}`)
  })
}

function srtBar(s, run, p, present) {
  let at = srtAims(run, p)[0]
  if (at == null) return
  let d = Math.floor(srtFlat(p, at))
  // in the haze the distance is told, not the way
  let way = run.conds.indexOf('fog') >= 0 ? TO('srt.haze') : TO(directionKey(at[0] - p.x, at[1] - p.z))
  let json
  if (run.phase != 'work') json = TJ('srt.bar_leave', 'green', run.left, d, way)
  else if (run.kind == 'spice') json = TJ('srt.bar_spice', 'gold', run.got, srtNeed(run, present), d, way)
  else if (run.kind == 'beacons') json = TJ('srt.bar_beacons', 'aqua', run.done.length, run.points, d, way)
  else if (!run.cleared) json = TJ('srt.bar_salvage', 'red', Math.min(run.kills, srtNeed(run, present)), srtNeed(run, present), d, way)
  else json = TJ('srt.bar_cache', 'gold', run.hold, SRT_CACHE_HOLD, d, way)
  fieldBar(s, [p], json)
}

function srtConditions(s, run, present) {
  present.forEach(p => {
    if (!p.isAlive() || srtFlat(p, run.site) > 100) return
    if (run.conds.indexOf('sand') >= 0 && overSand(p)) deepRun(s, `effect give ${p.username} minecraft:slowness 3 0 true`)
    if (run.conds.indexOf('fog') >= 0)
      deepRun(s, `particle minecraft:dust{color:[0.85,0.45,0.1],scale:3.0} ${p.x.toFixed(1)} ${(p.y + 2).toFixed(1)} ${p.z.toFixed(1)} 7 2 7 0 70 normal ${p.username}`)
  })
  if (run.conds.indexOf('worm') < 0 || run.t % SRT_WORM_EVERY != 60) return
  let sand = present.filter(p => p.isAlive() && srtFlat(p, run.site) < 150 && overSand(p))
  if (sand.length > 0 && typeof callWorm == 'function') callWorm(sand[Math.floor(Math.random() * sand.length)], 'walk', null, true)
}

// ---------------- the carryall ----------------

function srtShip(s, lvl, run, present) {
  if (!srtShips() || run.phase != 'leave') return
  let x = run.pickup[0], z = run.pickup[1]
  if (!run.ship) {
    if (run.called || !srtLoaded(lvl, x, z) || !present.some(p => srtFlat(p, run.pickup) < 160)) return
    run.called = true
    let y = frontHigh(lvl, x, z) + SPR_FERRY_HIGH, id = null
    for (let i = 0; i < SPR_FERRY_SOUTH.length && id == null; i++)
      id = sprFerryMake(s, lvl, `dune_ship spawn ${SPR_FERRY_SHIP} ${x} ${y} ${z + 18 + SPR_FERRY_SOUTH[i]}`)
    if (id != null) run.ship = id
    return
  }
  let ship = sprFerrySubs(lvl)[run.ship]
  if (ship != null) sprFerryDrive(s, { ship: run.ship }, sprDrive(ship[2], z), 0)
}

// the ships that fly off, then leave the world. One that cannot be found is forgotten after ten minutes
function srtLeaving(s, lvl) {
  let state = srtState(s)
  if (!srtShips() || state.leaving.length == 0) return
  let subs = sprFerrySubs(lvl)
  state.leaving = state.leaving.filter(f => {
    f.t++
    let here = subs[f.ship] != null
    if (f.t < SPR_FERRY_GONE) {
      if (here) sprFerryDrive(s, f, 1, 1)
      return true
    }
    if (!here) return f.t < 1600
    sprFerryRemove(lvl, [f.ship])
    return false
  })
  srtSave(s)
}

// ---------------- each second ----------------

function srtTick(s) {
  let lvl = stormLevel(s)
  if (lvl == null) return
  srtLeaving(s, lvl)
  srtRuns(s).forEach(run => {
    let present = srtMembers(s, run).filter(p => String(p.level.dimension) == 'dune:arrakis')
    if (present.length == 0) return
    let seen = present.map(p => ({ id: frontId(p), near: srtFlat(p, run.site) < 64, goal: srtGoal(run, p),
      pickup: srtFlat(p, run.pickup) <= SRT_ABOARD, alive: p.isAlive() }))
    let events = srtStep(run, seen, 0)
    events.forEach(event => {
      if (event == 'point') srtSay(s, run, TR('srt.point', run.done.length, run.points).color('aqua'))
      if (event == 'killed') srtSay(s, run, TR('srt.cleared').color('gold'))
      if (event == 'work_done') {
        srtSay(s, run, TR('srt.work_done', run.left).color('green'))
        srtFoes(s, run).forEach(en => en.discard())
        present.forEach(p => soundAt(lvl, p.x, p.y, p.z, 'minecraft:block.note_block.pling', 'master', 1, 1.5))
      }
    })
    if (events.indexOf('depart') >= 0) { srtEnd(s, run, run.aboard); return }
    if (events.indexOf('late') >= 0) { srtSay(s, run, TR('srt.late').color('red')); srtEnd(s, run, []); return }
    if (run.kind == 'salvage') srtGuard(s, lvl, run, present)
    srtConditions(s, run, present)
    srtShip(s, lvl, run, present)
    present.forEach(p => {
      if (run.t % 2 == 0) srtMarks(s, lvl, run, p)
      srtBar(s, run, p, present.length)
    })
    srtSave(s)
  })
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 7) return
  let state = srtState(e.server)
  if (state.leaving.length > 0 || Object.keys(state.runs).length > 0) srtTick(e.server)
})

ServerEvents.loaded(e => { srtMem.state = null })

// a raider of an outing that no longer runs, or of before a restart, does not come back in
SRT_FOES.forEach(kind => {
  EntityEvents.spawned('dune_creatures:' + kind, e => {
    let tags = e.entity.getTags()
    if (tags.contains('dsy') != true) return
    let state = srtState(e.entity.server)
    if (tags.contains(SRT_SESSION) != true || !Object.keys(state.runs).some(k => tags.contains('dsy' + k))) e.cancel()
  })
  EntityEvents.death('dune_creatures:' + kind, e => {
    let tags = e.entity.getTags()
    if (tags.contains('dsy') != true) return
    let state = srtState(e.entity.server)
    Object.keys(state.runs).forEach(k => { if (tags.contains('dsy' + k)) state.runs[k].kills++ })
  })
})

ItemEvents.entityInteracted(e => {
  if (String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (!e.target.tags.contains('dune_npc_smuggler_boss') || e.target.tags.contains('dune_smb_chief') || !srtOpen(e.server)) return
  let p = e.player, s = e.server
  // after the words of the chief and the buttons of the contracts
  s.scheduleInTicks(2, () => dvTellraw(s, p, [dvButton('srt.ask', 'gold', '/dune_sortie board')]))
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p, c))
    return 1
  }
  const op = fn => c => {
    const s = c.source.server
    fn(s, text => c.source.sendSystemMessage(text))
    return 1
  }
  const num = () => C.argument('n', A.INTEGER.create(e))
  const cmd = C.literal('dune_sortie')
  cmd.then(C.literal('board').executes(later((s, p) => srtBoard(s, p))))
  cmd.then(C.literal('drop').executes(later((s, p) => srtDrop(s, p))))
  cmd.then(C.literal('join').then(num().executes(c => {
    const number = A.INTEGER.getResult(c, 'n')
    return later((s, p) => srtJoin(s, p, number))(c)
  })))
  cmd.then(C.literal('take').then(num().then(C.argument('i', A.INTEGER.create(e)).executes(c => {
    const n = A.INTEGER.getResult(c, 'n'), i = A.INTEGER.getResult(c, 'i')
    return later((s, p) => srtTake(s, p, n, i))(c)
  }))))
  const admin = name => C.literal(name).requires(src => src.hasPermission(2))
  cmd.then(admin('on').executes(op((s, say) => {
    s.persistentData.putBoolean(SRT_KEY, true)
    say(Text.of('outings open'))
  })))
  cmd.then(admin('off').executes(op((s, say) => {
    s.persistentData.putBoolean(SRT_KEY, false)
    srtStopAll(s)
    srtState(s).fast = false
    srtSave(s)
    say(Text.of('outings closed, running ones called off'))
  })))
  cmd.then(admin('test').executes(op((s, say) => {
    srtState(s).fast = !srtState(s).fast
    srtSave(s)
    say(Text.of('short outings for testing: ' + srtState(s).fast))
  })))
  cmd.then(admin('reset').executes(op((s, say) => {
    srtStopAll(s)
    srtState(s).n = {}
    srtState(s).day = {}
    srtSave(s)
    say(Text.of('draws and daily pay counts cleared'))
  })))
  cmd.then(admin('status').executes(op((s, say) => {
    say(Text.of(`open ${srtOpen(s)}, short ${srtState(s).fast}, ships ${srtShips()}, running ${srtRuns(s).length}`))
    srtRuns(s).forEach(run => say(Text.of(`#${run.id} ${run.kind} d${run.danger} [${run.conds}] ${run.phase} ${Math.floor(srtFraction(run) * 100)}% t=${run.t} site ${run.site} pickup ${run.pickup}`)))
  })))
  e.register(cmd)
})
