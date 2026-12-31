// The trophy hall, in the game (rules: dune_trophyhall_engine.js). The stand is set down in a colony, under a roof; its
// keeper comes to stand beside it and reads the trophies of champions framed around. Before leaving, the team takes the
// breath of a single one. An operator closes it with /dune_trophies off.
// Read by dune_survival.js (thrNoise) and dune_storms.js (thrHas).
const THR_BLOCK = 'dune:trophy_stand'
const ThrBox = Java.loadClass('net.minecraft.world.phys.AABB')
const THR_KEEPERS = { harkonnen: 'harkonnenofficer', fremen: 'sandwatcher' }   // the others: the archivist
let thrMem = { book: null, gone: {} }
function thrOn(s) { return s.persistentData.getBoolean('dune_trophies_on') }
function thrLoad(s) {
  if (!thrMem.book) {
    let raw = longLoad(s.persistentData, 'dune_trophies')   // dune_long.js
    thrMem.book = raw ? JSON.parse(raw) : thrBook()
  }
  return thrMem.book
}
function thrSave(s) { longSave(s.persistentData, 'dune_trophies', JSON.stringify(thrLoad(s))) }
function thrTeam(s, p) {
  let own = String(p.uuid), id = planParty(own) || own   // dune_plans.js
  if (thrMerge(thrLoad(s), own, id)) thrSave(s)
  return id
}
function thrHas(p, k) {
  let s = p.server
  if (!s || !thrOn(s)) return false
  let r = thrLoad(s).out[String(p.uuid)]
  return r != null && r.k == k
}
function thrNoise(p) { return thrHas(p, 'fremen') ? THR.noise : 1 }
function thrAt(block) { return [String(block.level.dimension), block.x, block.y, block.z] }
function thrAround(level, at, r, h) { return level.getEntitiesWithin(new ThrBox(at[1] - r, at[2] - h, at[3] - r, at[1] + r + 1, at[2] + h + 1, at[3] + r + 1)) }
function thrNear(p, at, r) { return String(p.level.dimension) == at[0] && Math.hypot(p.x - at[1] - 0.5, p.y - at[2], p.z - at[3] - 0.5) <= r }
function thrName(k) { return TR('thr.of.' + k) }

// The trophies framed around the stand
function thrShown(level, at) {
  let out = []
  thrAround(level, at, THR.reach, THR.high).forEach(en => {
    let type = String(en.type)
    if (type != 'minecraft:item_frame' && type != 'minecraft:glow_item_frame') return
    let id = String(en.getItem().id)
    if (id.indexOf('dune:trophy_') != 0) return
    let k = id.substring(12)
    if (THR_POWERS[k] && out.indexOf(k) < 0) out.push(k)
  })
  return out
}
function thrRoof(level, at) { return Number(level.getHeight($Hauteur.MOTION_BLOCKING_NO_LEAVES, at[1], at[3])) > at[2] + 1 }   // dune_terrain.js

// ---------- the keeper ----------
// Each keeper carries the place of his stand, and is looked for wide: in an older world he may have run up to 12 blocks after an enemy
function thrMark(at) { return 'thr_at_' + at[1] + '_' + at[2] + '_' + at[3] }
function thrKeepers(level, at) {
  let out = [], mark = thrMark(at)
  thrAround(level, at, 24, 16).forEach(en => { if (en.getTags().contains(mark)) out.push(en) })
  return out
}
function thrSpot(level, at) {
  let free = y => String(level.getBlock(y[0], y[1], y[2]).id) == 'minecraft:air' && String(level.getBlock(y[0], y[1] + 1, y[2]).id) == 'minecraft:air'
  let spot = Array.from([[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]).map(d => [at[1] + d[0], at[2], at[3] + d[1]]).filter(free)[0]
  return spot || null
}
function thrWake(s, level, at, p) {
  let spot = thrSpot(level, at)
  if (!spot) return false
  s.runCommandSilent(`execute in ${at[0]} run summon minecraft:marker ${spot[0] + 0.5} ${spot[1]} ${spot[2] + 0.5} {Tags:["thr_here"]}`)
  let look = THR_KEEPERS[getFaction(p)] || 'chkarchivist'
  resWake(s, 'execute as @e[type=minecraft:marker,tag=thr_here', 'atreides_trooper', `"thr_keeper","${thrMark(at)}"`, `{"translate":"dune.thr.keeper","insertion":"dune:pnj/${look}"}`, true)   // dune_residents.js
  return true
}
// Two looks in a row without a keeper: the beings of a chunk come a little after its blocks
function thrKeep(s, level, at, p) {
  let list = thrKeepers(level, at), k = at.join(',')
  list.slice(1).forEach(en => en.discard())
  if (list.length) {
    thrMem.gone[k] = 0
    let en = list[0], spot = Math.hypot(en.x - at[1] - 0.5, en.y - at[2], en.z - at[3] - 0.5) > 2 ? thrSpot(level, at) : null
    // a keeper turns the head but does not walk: a soldier on hold strolls and runs after every enemy
    if (!en.getTags().contains('thr_still')) {
      s.runCommandSilent(`execute in ${at[0]} run attribute @e[tag=thr_keeper,tag=${thrMark(at)},limit=1] minecraft:generic.movement_speed base set 0`)
      en.addTag('thr_still')
    }
    if (spot) en.teleportTo(spot[0] + 0.5, spot[1], spot[2] + 0.5)
    return
  }
  thrMem.gone[k] = (thrMem.gone[k] || 0) + 1
  if (thrMem.gone[k] >= 2 && thrWake(s, level, at, p)) thrMem.gone[k] = 0
}

// ---------- the card ----------
function thrCard(s, p) {
  if (!thrOn(s)) return p.tell(TR('thr.closed').color('gray'))
  let id = thrTeam(s, p), book = thrLoad(s), hall = book.halls[id], mine = book.out[String(p.uuid)], now = Number(s.overworld().time)
  if (mine) p.tell(TR('thr.mine', thrName(mine.k), String(thrMinutes(mine.left))).color('gold'))
  if (!hall || !thrNear(p, hall.at, THR.near)) return p.tell(TR('thr.far').color('gray'))
  let shown = thrShown(p.level, hall.at)
  p.tell(TR('thr.title', String(shown.length), String(Object.keys(THR_POWERS).length)).color('gold'))
  if (!shown.length) return p.tell(TR('thr.empty').color('gray'))
  p.tell(TR('thr.how', String(thrMinutes(THR.last))).color('gray'))
  let ready = now >= hall.next
  if (!ready) p.tell(TR('thr.wait', String(thrMinutes(hall.next - now))).color('yellow'))
  shown.forEach(k => {
    if (ready) dvTellraw(s, p, [dvButton('thr.take', 'green', '/dune_trophies take ' + k, TO('thr.of.' + k), TO('thr.gives.' + k))])   // dune_voyages.js
    else p.tell(TR('thr.row', thrName(k), TR('thr.gives.' + k)).color('gray'))
  })
}
function thrTake(s, p, k) {
  if (!thrOn(s)) return p.tell(TR('thr.closed').color('gray'))
  let id = thrTeam(s, p), book = thrLoad(s), hall = book.halls[id]
  if (!hall || !p.isAlive() || !thrNear(p, hall.at, THR.near)) return p.tell(TR('thr.far').color('red'))
  if (String(p.level.getBlock(hall.at[1], hall.at[2], hall.at[3]).id) != THR_BLOCK) { thrForget(book, hall.at); thrSave(s); return p.tell(TR('thr.far').color('red')) }
  let bad = councilHere(p) == null ? 'colony' : !thrRoof(p.level, hall.at) ? 'roof' : ''   // dune_council.js
  if (bad) return p.tell(TR('thr.' + bad).color('red'))
  let here = joueurs(s).filter(q => q.isAlive() && thrNear(q, hall.at, THR.near) && (planParty(String(q.uuid)) || String(q.uuid)) == id)
  let now = Number(s.overworld().time), done = thrChoose(book, id, k, thrShown(p.level, hall.at), here.map(q => String(q.uuid)), now)
  if (done.why) return p.tell(TR('thr.' + done.why, String(thrMinutes(hall.next - now))).color('red'))
  thrSave(s)
  joueurs(s).forEach(q => {
    let u = String(q.uuid)
    if (done.lost.indexOf(u) >= 0) { thrBody(s, q); q.tell(TR('thr.replaced', thrName(k)).color('gray')) }
  })
  here.forEach(q => {
    thrBody(s, q)
    q.tell(TR('thr.taken', thrName(k), TR('thr.gives.' + k), String(thrMinutes(THR.last))).color('gold'))
  })
  soundAt(p.level, hall.at[1], hall.at[2], hall.at[3], 'minecraft:block.bell.resonate', 'blocks', 1, 0.8)   // main.js
}
// The one breath that lives on the body: written again at every change, at login too
function thrBody(s, p) {
  let who = `attribute ${p.username} legendarysurvivaloverhaul:heat_resistance modifier `
  s.runCommandSilent(who + 'remove dune:trophy')
  if (thrHas(p, 'harkonnen')) s.runCommandSilent(who + `add dune:trophy ${THR.heat} add_value`)
}

// ---------- the stand ----------
function thrSit(s, p, at) {
  let id = thrTeam(s, p), book = thrLoad(s), why = councilHere(p) == null ? 'colony' : thrSettle(book, id, at)
  if (!why) thrSave(s)
  return why
}
BlockEvents.placed(THR_BLOCK, e => {
  const p = e.player, s = e.server
  if (!p || !s || !thrOn(s)) return
  let why = thrSit(s, p, thrAt(e.block))
  p.tell(TR(why ? 'thr.' + why : 'thr.placed', '').color(why ? 'red' : 'green'))
})
BlockEvents.rightClicked(THR_BLOCK, e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || p.isCrouching()) return
  if (thrOn(s)) {
    let why = thrSit(s, p, thrAt(e.block))
    if (why) p.tell(TR('thr.' + why, '').color('red'))
    else thrCard(s, p)
  } else p.tell(TR('thr.closed').color('gray'))
  e.cancel()
})
BlockEvents.broken(THR_BLOCK, e => {
  const s = e.server || (e.player && e.player.server)
  if (!s) return
  thrKeepers(e.block.level, thrAt(e.block)).forEach(en => en.discard())
  if (thrForget(thrLoad(s), thrAt(e.block))) thrSave(s)
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('thr_keeper')) return
  let s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => { let p = playerNamed(s, name); if (p) thrCard(s, p) })
  e.cancel()
})

// ---------- on the road ----------
function thrPoll(s) {
  let book = thrLoad(s), people = joueurs(s), changed = false
  people.forEach(p => {
    if (!p.isAlive()) return
    let r = thrTurn(book, String(p.uuid))
    if (!r) return
    changed = true
    if (r.sip) hydrate(p, 1)   // dune_survival.js
    if (r.end) { thrBody(s, p); p.tell(TR('thr.end', thrName(r.k)).color('gray')) }
  })
  Object.keys(book.halls).forEach(id => {
    let at = book.halls[id].at, p = at[0] ? people.filter(q => thrNear(q, at, 32))[0] : null
    if (!p || !opsLoaded(s, { dim: at[0], x: at[1], z: at[3] })) return   // dune_ops.js
    if (String(p.level.getBlock(at[1], at[2], at[3]).id) == THR_BLOCK) return thrKeep(s, p.level, at, p)
    thrKeepers(p.level, at).forEach(en => en.discard())
    thrForget(book, at)
    changed = true
  })
  thrStray(book, people)
  if (changed) thrSave(s)
}
// The team moved its hall to another stand: the keeper of the first one goes, as soon as somebody is near him
function thrStray(book, people) {
  let marks = Object.keys(book.halls).map(id => book.halls[id].at).filter(at => at[0]).map(at => at[0] + ' ' + thrMark(at))
  people.forEach(p => {
    let dim = String(p.level.dimension)
    thrAround(p.level, [dim, Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)], 32, 24).forEach(en => {
      if (en.getTags().contains('thr_keeper') && !marks.some(m => m.indexOf(dim + ' ') == 0 && en.getTags().contains(m.substring(dim.length + 1)))) en.discard()
    })
  })
}
function thrQuick(s, p) {
  let r = thrLoad(s).out[String(p.uuid)]
  if (!r || !p.isAlive()) return
  if (r.k == 'corrino' && p.fallDistance > THR.fall && p.vehicle == null) p.potionEffects.add('minecraft:slow_falling', 30, 0, false, false)
  if (r.k == 'bene_gesserit') SCHOOL_POISONS.forEach(x => { if (p.potionEffects.isActive(x)) s.runCommandSilent(`effect clear ${p.username} ${x}`) })   // dune_schools.js
}
ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 5 != 3 || !thrOn(s)) return
  if (Object.keys(thrLoad(s).out).length) joueurs(s).forEach(p => thrQuick(s, p))
  if (t % THR.step == 63) thrPoll(s)
})
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = p.server
  if (!s || !thrOn(s)) return
  let book = thrLoad(s), u = String(p.uuid), r = book.out[u]
  if (!r) return
  delete book.out[u]
  thrSave(s)
  p.tell(TR('thr.died', thrName(r.k)).color('gray'))
})
PlayerEvents.loggedIn(e => { if (e.server && thrOn(e.server)) thrBody(e.server, e.player) })

ServerEvents.recipes(e => {
  e.shaped(THR_BLOCK, [' L ', 'CGC', 'SSS'], { L: 'minecraft:glowstone_dust', C: 'create:copper_sheet', G: 'minecraft:glass', S: 'minecraft:smooth_sandstone' })
})
// ---------- commands (the buttons) ----------
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let root = C.literal('dune_trophies').executes(later(thrCard)), take = C.literal('take')
  Object.keys(THR_POWERS).forEach(k => { take = take.then(C.literal(k).executes(later((s, p) => thrTake(s, p, k)))) })
  root = root.then(take)
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(2)).executes(c => {
      const s = c.source.server
      s.persistentData.putBoolean('dune_trophies_on', what == 'on')
      joueurs(s).forEach(p => thrBody(s, p))
      c.source.sendSystemMessage(TR('thr.' + what))
      return 1
    }))
  })
  e.register(root)
})
