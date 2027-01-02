// The guerrilla in the world (rules: dune_ambush_engine.js). One column at a time: tracks to read, a road to
// guess, a kill position, charges, the blow, the flight with the loot. The column and its guards exist only while a
// player is near. Closed until /dune_guerrilla on. Soldiers go through dune_field.js.
const AMB_DIM = 'dune:arrakis', AMB_SEEN = 150, AMB_TEAM = 220, AMB_ALERT = 12, AMB_GUARD = 8

function ambOpenNow(s) { return s.persistentData.getBoolean('dune_guerrilla_on') }
const ambTesting = s => s.persistentData.getBoolean('dune_guerrilla_test')
function ambGet(s) {
  let box = frontJson(s, 'dune_ambush', {})
  return box.a || null
}
const ambPut = (s, a) => frontKeep(s, 'dune_ambush', a ? { a: a } : {})
function ambMem(s) {
  let m = frontJson(s, 'dune_ambush_mem', {})
  return m.v ? m : ambMemory()
}
const ambMemPut = (s, m) => frontKeep(s, 'dune_ambush_mem', m)
const ambDay = s => Math.floor(Number(s.overworld().time) / 24000)

// The campaign of the desert, when it is this war
function ambCampaign(s, a) {
  if (typeof cmpOpen != 'function' || !cmpOpen(s)) return null
  let c = cmpGet(s)
  return c && c.state != 'over' && c.house == a.house && c.foe == a.foe ? c : null
}
function ambFoeOf(s, house) {
  if (typeof cmpOpen == 'function' && cmpOpen(s)) {
    let c = cmpGet(s)
    if (c && c.state != 'over' && c.house == house) return c.foe
  }
  let foes = WAR_HOUSES[house] ? warFoes(warGet(s), house).filter(k => !!FRONT_FOES[k]) : []
  return foes.length ? foes[0] : house == 'harkonnen' ? 'atreides' : 'harkonnen'
}

const ambSay = (p, text, color) => p.tell(text.color(color || 'gold'))
function ambTeam(s, a) {
  let at = a.site || a.routes[Math.max(0, a.guess)]
  return joueurs(s).filter(p => String(p.username) == a.owner || frontFar(p, a.o.x, a.o.z) <= AMB_TEAM || frontFar(p, at.x, at.z) <= AMB_TEAM)
}
const ambTell = (s, a, text, color) => ambTeam(s, a).forEach(p => ambSay(p, text, color))
// In a chat line: TR. Inside JSON (bar, card) only plain objects: TO
const ambWayName = way => TR('gue.way.' + way)
const ambWayJson = way => TO('gue.way.' + way)
const ambInk = (o, color) => Object.assign(o, { color: color })
const ambOwner = (s, a) => playerNamed(s, a.owner)
const ambSandUnder = (s, x, y, z) => String(frontLevel(s).getBlock(Math.floor(x), Math.floor(y) - 1, Math.floor(z)).id).indexOf('sand') >= 0

// ---------- entities ----------
function ambClear(s) {
  let ix = fieldScan(s)
  Object.keys(ix.groups).filter(k => k.indexOf('amb-') == 0).forEach(k => fieldDismiss(ix.groups[k]))
  ambCarts(ix).forEach(en => en.discard())
}
const ambCarts = ix => ix.cart.filter(en => [0, 1, 2].some(i => en.getTags().contains('damb' + i)))
const ambCartOf = (ix, i) => ix.cart.filter(en => !!en.getTags().contains('damb' + i))[0] || null

// One cart, on its spot: summoned when a player is near and the ground is loaded
function ambCartShow(s, a, ix, i) {
  let at = ambCartAt(a, i), x = Math.floor(at.x), z = Math.floor(at.z)
  let cart = ambCartOf(ix, i)
  if (!cart) {
    if (!fieldLoaded(s, x, z)) return null
    fieldRun(s, `summon dune_vehicles:buggy ${x + 0.5} ${frontHigh(frontLevel(s), x, z)} ${z + 0.5} {Invulnerable:1b,Tags:["dune_field","dune_field_cart","damb${i}","${FIELD_SESSION}"]}`)
    frontLevel(s).getEntities().forEach(en => { if (en.getTags().contains('damb' + i) && en.getTags().contains(FIELD_SESSION)) cart = en })
    if (cart) ix.cart.push(cart)
  }
  if (cart) {
    // from where it was a second ago to where it is now: ambRoll moves it in between, like the convoy's cart
    let r = a.routes[a.real], was = ambRun[i]
    ambRun[i] = { cart: cart, from: was ? was.to : at, to: at, tick: s.tickCount, face: Math.atan2(r.ax - r.bx, r.bz - r.az) * 180 / Math.PI }
    if (!was) convoyDraw(s, ambRun[i])
  }
  return cart
}
let ambRun = {}    // cart number -> what ambRoll draws
// Every other tick (dune_field.js)
function ambRoll(s) {
  Object.keys(ambRun).forEach(i => { let r = ambRun[i]; if (r.cart.isAlive()) convoyDraw(s, r); else delete ambRun[i] })
}
// A vehicle on sand draws the worm: the carts of the column too, though nobody drives them. Seconds of rolling on sand
// add up, then a worm hears them and comes for the nearest player (the worm of the vehicles: dune_wormsign.js 'drive')
const AMB_WORM = 30
function ambWorm(s, a) {
  if (a.phase != 'march' && a.phase != 'fight') return
  const level = frontLevel(s)
  let id = Object.keys(ambRun).filter(i => { let r = ambRun[i]; return r.cart.isAlive() && Math.hypot(r.to.x - r.from.x, r.to.z - r.from.z) > 0.1 && noiseSand(level, r.to.x, r.to.z, 4) })[0]
  if (id == null) return
  a.noise = (a.noise || 0) + 1
  if (a.noise < AMB_WORM) return
  let at = ambRun[id].to, p = noiseNearest(level, at.x, at.z, NOISE_DIG_NEAR)
  if (!p || wormPending[String(p.uuid)] || immInBase(p)) return
  a.noise = 0
  p.tell(TR('gue.worm').color('red'))
  callWorm(p, 'drive', noiseReach)
}

// Each section of guards walks with its cart, up to the men it still has
function ambSection(s, a, ix, i, cart) {
  let part = AMB_PARTS[i], g = fieldGroup(ix, 'amb-' + part), troops = FRONT_FOES[a.foe] || FRONT_FOES.harkonnen
  let at = ambCartAt(a, i)
  for (let n = g.theirs.length; n < a.men[part]; n++) {
    let ok = fieldSummon(s, ix, 'amb-' + part, troops[n % troops.length], 'theirs', at, at, 'escort', cart ? fieldUuid(cart) : '')
    if (!ok) break
  }
  if (typeof flmArm == 'function') flmArm(s, a, g.theirs)   // dune_flm.js: one of them takes the flamethrower
}
function ambAllyShow(s, a, ix) {
  let p = ambOwner(s, a)
  if (!a.allies || !p || !p.isAlive() || String(p.level.dimension) != AMB_DIM) return
  let g = fieldGroup(ix, 'amb-ally'), at = { x: p.x, z: p.z }
  for (let n = g.ours.length; n < a.allies; n++) {
    let ok = fieldSummon(s, ix, 'amb-ally', n % 2 ? 'fremen_rifleman' : 'fremen_warrior', 'ours', at, at, 'follow', fieldUuid(p),
      `,CustomName:'{"translate":"dune.gue.fedaykin"}'`)
    if (!ok) break
  }
}

// An order stops a soldier and makes him forget his foe: an attack is told again only to a man
// who fights no one, once the place has moved; any other order once
const ambAimed = {} // soldier -> the last place he was sent to
function ambOrder(list, order, x, y, z) {
  list.forEach(en => {
    let now = String(en.frontOrderName()), id = String(en.uuid), last = ambAimed[id]
    if (order != 'attack') { if (now != order) en.frontOrder(order, x, y, z, ''); return }
    if (now == 'attack' || now == 'hold') {
      if (en.getTarget()) return
      if (last && Math.abs(last.x - x) + Math.abs(last.z - z) < 4) return
    }
    ambAimed[id] = { x: x, z: z }
    en.frontOrder(order, x, y, z, '')
  })
}

// Before the fight the Fedaykin stand where they are while their leader is near, walk to him when he moves on, and
// catch up at once when he has run or driven out of their reach (a 'follow' order is dropped beyond 32 blocks)
const AMB_NEAR = 12, AMB_LOST = 32
function ambBeside(s, a, allies) {
  let p = ambOwner(s, a)
  let here = p && p.isAlive() && String(p.level.dimension) == AMB_DIM
  allies.forEach((en, n) => {
    let far = here ? Math.hypot(p.x - en.x, p.z - en.z) : 0
    if (far <= AMB_NEAR) {
      if (String(en.frontOrderName()) == 'hold') return
      delete ambAimed[String(en.uuid)]
      en.frontOrder('hold', Math.floor(en.x), Math.floor(en.y), Math.floor(en.z), '')
      return
    }
    let x = Math.floor(p.x) + (n % 2 ? 2 : -2), z = Math.floor(p.z) + 2, id = String(en.uuid), last = ambAimed[id]
    let y = frontHigh(frontLevel(s), x, z)
    if (far > AMB_LOST) en.teleportTo(x + 0.5, y, z + 0.5)
    else if (last && Math.abs(last.x - x) + Math.abs(last.z - z) < 4) return
    ambAimed[id] = { x: x, z: z }
    en.frontOrder('hold', x, y, z, '')
  })
}

// The guards: stunned after a blast, then on whoever is nearest. Some go to silence a thumper
function ambDrive(s, a, ix) {
  let players = ambTeam(s, a).filter(p => p.isAlive() && String(p.level.dimension) == AMB_DIM)
  let allies = fieldGroup(ix, 'amb-ally').ours
  if (!a.struck && !a.alert) {
    a.alert = players.some(p => [0, 1, 2].some(i => !a.gone[i] && frontFar(p, ambCartAt(a, i).x, ambCartAt(a, i).z) <= AMB_ALERT))
    if (a.alert) ambTell(s, a, TR('gue.seen'), 'red')
  }
  let fighting = a.struck || a.alert
  if (!fighting) { ambBeside(s, a, allies); return }
  players.forEach(p => fieldFighters(p))
  if (players.length) {
    let t = players[0]
    ambOrder(allies, 'attack', Math.floor(t.x), Math.floor(t.y), Math.floor(t.z))
  }
  if (a.stun > 0) return
  AMB_PARTS.forEach((part, i) => {
    let men = fieldGroup(ix, 'amb-' + part).theirs
    if (!men.length) return
    let sent = a.thumper && a.struck && part == 'tail' ? men.slice(0, 4) : []
    if (sent.length) ambOrder(sent, 'attack', a.thumper.x, frontHigh(frontLevel(s), a.thumper.x, a.thumper.z), a.thumper.z)
    let rest = men.filter(en => sent.indexOf(en) < 0)
    if (!players.length) return
    let at = ambCartAt(a, i), t = players.slice().sort((p, q) => frontFar(p, at.x, at.z) - frontFar(q, at.x, at.z))[0]
    ambOrder(rest, 'attack', Math.floor(t.x), Math.floor(t.y), Math.floor(t.z))
  })
}

// ---------- the clock ----------
function ambShown(s) { return ambGet(s) != null }

// Called by fieldSecond with the entities found. true while the column has something in the world
function ambSecond(s, ix) {
  let a = ambGet(s)
  if (!a) {
    // left over by a hunt that ended while nobody was there
    Object.keys(ix.groups).filter(k => k.indexOf('amb-') == 0).forEach(k => fieldDismiss(ix.groups[k]))
    ambCarts(ix).forEach(en => en.discard())
    return false
  }
  if (a.phase == 'tracks') ambTracks(s, a)
  let ev = ambStep(a)
  for (let i = 0; i < ev.length; i++) {
    let e = ev[i]
    if (e.k == 'blast') ambBlast(s, a, e)
    else if (e.k == 'arrive') ambLookoutCall(s, a)
    else if (e.k == 'march') ambStart(s, a)
    else if (e.k == 'escaped') ambEscaped(s, a, ix, e.cart)
    else if (e.k == 'lost') { ambEnd(s, a, false, a.phase == 'flee' ? 'slow' : a.phase == 'tracks' ? 'cold' : 'gone'); return false }
  }
  if (a.stun > 0) a.stun--
  let shown = false
  if (a.phase == 'setup') {
    if (ambNear(s, a)) ambAllyShow(s, a, ix)
    let t = fieldGroup(ix, 'amb-ally').ours
    if (t.length) ambBeside(s, a, t)
    shown = t.length > 0
  } else if (a.phase == 'march' || a.phase == 'fight' || a.phase == 'flee') shown = ambColumn(s, a, ix)
  if (a.phase == 'flee' && ambFleeing(s, a)) return false
  ambPut(s, a)
  return shown
}
function ambNear(s, a) {
  let r = a.routes[Math.max(0, a.guess)]
  return fieldNear(s, r, AMB_SEEN).length > 0
}

function ambColumn(s, a, ix) {
  let near = [0, 1, 2].some(i => !a.gone[i] && fieldNear(s, ambCartAt(a, i), AMB_SEEN).length > 0) || (a.phase == 'flee' && ambTeam(s, a).length > 0)
  if (!near) {
    Object.keys(ix.groups).filter(k => k.indexOf('amb-') == 0).forEach(k => fieldDismiss(ix.groups[k]))
    ambCarts(ix).forEach(en => en.discard())
    return false
  }
  ambAllyShow(s, a, ix)
  for (let i = 0; i < 3; i++) {
    if (a.gone[i]) continue
    let cart = ambCartShow(s, a, ix, i)
    ambSection(s, a, ix, i, cart)
  }
  ambDrive(s, a, ix)
  ambWorm(s, a)
  return true
}

function ambTracks(s, a) {
  a.tracks.forEach((t, i) => {
    if (t.read) return
    if (fieldLoaded(s, t.x, t.z)) frontRun(s, `particle minecraft:wax_off ${t.x} ${frontHigh(frontLevel(s), t.x, t.z) + 0.3} ${t.z} 0.6 0.2 0.6 0 12 force`)
    let p = fieldNear(s, t, 4)[0]
    if (!p) return
    let r = ambRead(a, i)
    ambTell(s, a, TR('gue.track', ambWayName(r.way)), 'aqua')
    if (r.load) ambTell(s, a, TR('gue.track.load', TR('gue.cargo.' + r.load)), 'aqua')
    if (r.men) ambTell(s, a, TR('gue.track.men', String(r.men)), 'aqua')
    if (r.n == 2) ambTell(s, a, TR('gue.track.guess'), 'yellow')
    ambTeam(s, a).forEach(q => ambCard(s, q, a))
  })
  let left = a.tracks.filter(t => !t.read)
  if (!left.length) return
  ambTeam(s, a).filter(p => String(p.level.dimension) == AMB_DIM).forEach(p => {
    let t = left.slice().sort((x, y) => frontFar(p, x.x, x.z) - frontFar(p, y.x, y.z))[0]
    fieldBar(s, [p], TJ('gue.bar.track', 'aqua', ambWayJson(ambWay(t.x - p.x, t.z - p.z)), String(Math.round(frontFar(p, t.x, t.z)))))
  })
}

// The column shows: on the road that was guessed, or on another one
function ambStart(s, a) {
  let right = a.guess == a.real
  ambMarch(a)
  if (right) ambTell(s, a, TR('gue.march'), 'red')
  else ambTell(s, a, TR('gue.march.wrong', ambWayName(ambRouteWay(a, a.real))), 'red')
}
function ambBlast(s, a, e) {
  let c = a.charges[e.n], level = frontLevel(s), y = frontHigh(level, c.x, c.z)
  frontRun(s, `particle minecraft:explosion_emitter ${c.x} ${y + 1} ${c.z} 0 0 0 0 1 force`)
  // a tick later: the dead are then counted on the saved state, not lost under the copy this second holds
  s.scheduleInTicks(1, () => frontRun(s, `execute positioned ${c.x} ${y} ${c.z} run damage @e[tag=dune_field_theirs,distance=..5] 16 minecraft:explosion`))
  soundAt(level, c.x, y, c.z, 'minecraft:entity.generic.explode', 'hostile', 2, 0.9)
  a.stun = ambStun(a)
  if (a.stun > 0) frontRun(s, `effect give @e[tag=dune_field_theirs,tag=dfg_amb-${AMB_PARTS[e.cart]}] minecraft:slowness ${a.stun} 4 true`)
  ambTell(s, a, TR('gue.blast', TR('gue.part.' + AMB_PARTS[e.cart])), 'gold')
}
function ambLookoutCall(s, a) {
  ambTell(s, a, TR('gue.lookout.cargo', TR('gue.part.' + AMB_PARTS[a.cargoAt]), TR('gue.cargo.' + a.cargo)), 'aqua')
}
function ambEscaped(s, a, ix, i) {
  let cart = ambCartOf(ix, i)
  if (cart) cart.discard()
  fieldDismiss(fieldGroup(ix, 'amb-' + AMB_PARTS[i]))
  a.men[AMB_PARTS[i]] = 0
  ambTell(s, a, TR('gue.escaped', TR('gue.part.' + AMB_PARTS[i])), 'red')
}

// The carrier walks to the meeting place. true when the hunt is over
function ambFleeing(s, a) {
  let p = playerNamed(s, a.carrier)
  if (!p) return false
  if (a.taken == 'take') s.runCommandSilent(`effect give ${a.carrier} minecraft:slowness 3 0 true`)
  if (String(p.level.dimension) != AMB_DIM) return false
  fieldBar(s, [p], TJ('gue.bar.flee', 'gold', ambWayJson(ambWay(a.exit.x - p.x, a.exit.z - p.z)),
    String(Math.round(frontFar(p, a.exit.x, a.exit.z))), String(Math.max(0, AMB_SPAN.flee - a.t))))
  if (p.isAlive() && ambArrived(a, p.x, p.z)) { ambEnd(s, a, true, ''); return true }
  return false
}

// ---------- the end ----------
function ambDeny(s, a) {
  let r = ambResult(a), c = ambCampaign(s, a)
  if (c) {
    c.gen.supply = Math.max(0, c.gen.supply - r.supply)
    cmpLearn(c.gen, 'ambush', '', true)
    Object.keys(r.depot).forEach(k => cmpStore(c, k, r.depot[k]))
    if (r.force) c.force.ready = Math.min(CMP_MEN, c.force.ready + r.force)
    cmpPut(s, c)
    ambTell(s, a, TR('gue.result.cmp.' + a.cargo, String(c.gen.supply)), 'green')
    return
  }
  let st = warGet(s)
  st.pool[a.foe] = Math.max(0, (st.pool[a.foe] || 0) - r.pool)
  if (r.aim) st.aim[a.foe] = 0
  warPut(s, st)
  ambTell(s, a, TR('gue.result.war.' + a.cargo), 'green')
}
// won: the carrier reached the meeting place. why: gone | slow | cold | fallen | stopped
function ambEnd(s, a, won, why) {
  let mem = ambMem(s), owner = ambOwner(s, a)
  ambRecord(mem, a)
  // the enemy keeps his load when nothing of it was carried away or burnt
  if (!won && a.taken != 'burn' && !a.test) ambGiveBack(mem, a)
  ambMemPut(s, mem)
  if (won) {
    ambResult(a).items.forEach(q => fieldGive(s, frontId(playerNamed(s, a.carrier)), q[0], q[1], 'ambush'))
    if (a.taken == 'take') ambDeny(s, a)
    ambTell(s, a, TR(a.taken == 'take' ? 'gue.won.take' : 'gue.won.burn'), 'green')
  } else ambTell(s, a, TR('gue.lost.' + why), 'red')
  let unused = a.charges.filter(c => !c.used).length
  if (owner && unused) fieldGive(s, frontId(owner), 'dune:front_charge', unused)
  ambClear(s)
  ambPut(s, null)
}

// ---------- commands ----------
function ambHuntCmd(s, p) {
  if (!ambOpenNow(s)) return ambSay(p, TR('gue.closed'), 'red')
  if (ambGet(s)) return ambSay(p, TR('gue.busy'), 'red')
  if (String(p.level.dimension) != AMB_DIM) return ambSay(p, TR('gue.dim'), 'red')
  if (immInBase(p)) return ambSay(p, TR('gue.home'), 'red')
  if (frontMem.bat || frontMem.muster || (typeof battleBusy == 'function' && battleBusy())) return ambSay(p, TR('gue.battle'), 'red')
  let house = getFaction(p) || 'fremen', foe = ambFoeOf(s, house), test = ambTesting(s), mem = ambMem(s), day = ambDay(s)
  if (test) mem.stock[foe] = { loads: AMB_LOADS, day: day }
  let c = ambCampaign(s, { house: house, foe: foe })
  if (c && c.gen.supply <= 0 && !test) return ambSay(p, TR('gue.nostock'), 'red')
  let colonies = frontColonies(s), a = null
  for (let n = 0; n < 6 && !a; n++) {
    let q = ambNew(mem, house, foe, frontPlayerCount(s), Number(s.overworld().time) + n * 7919, { x: p.x, z: p.z }, day)
    if (!q) return ambSay(p, TR('gue.nostock'), 'red')
    if (q.routes.every(r => frontClear(colonies, r.x, r.z))) a = q
  }
  if (!a) return ambSay(p, TR('gue.colony'), 'red')
  a.owner = String(p.username)
  a.allies = ambAllies(a.players)
  a.test = test
  a.stun = 0
  if (!test) ambTakeLoad(mem, a, day)
  ambMemPut(s, mem)
  ambPut(s, a)
  if (test) {
    p.give(Item.of('dune:front_charge', 6))
    p.give(Item.of('dune_worms:thumper', 1))
    ambSay(p, TR('gue.test.route', ambWayName(ambRouteWay(a, a.real))), 'gray')
  }
  ambSay(p, TR('gue.hunt', TR('gue.foe.' + a.foe)), 'gold')
  ambCard(s, p, a)
}

const ambButton = (key, command) => dvButton('gue.btn.' + key, 'yellow', '/dune_guerrilla ' + command)
function ambCard(s, p, a) {
  let parts = [ambInk(TO('gue.title'), 'gold'), ' ']
  let line = o => parts.push(ambInk(o, 'gray'))
  if (!a) {
    if (!ambOpenNow(s)) return ambSay(p, TR('gue.closed'), 'red')
    line(TO('gue.card.idle'))
    parts.push('\n', ambButton('hunt', 'hunt'))
  } else if (a.phase == 'tracks') {
    line(TO('gue.card.tracks', String(ambReadCount(a))))
    if (ambReadCount(a) >= 2) ['a', 'b', 'c'].forEach((w, k) => parts.push('\n', dvButton('gue.btn.route', 'yellow', '/dune_guerrilla route ' + w,
      w.toUpperCase(), ambWayJson(ambRouteWay(a, k)))))
  } else if (a.phase == 'setup') {
    let r = a.routes[a.guess]
    line(TO('gue.card.setup', ambWayJson(ambWay(r.x - p.x, r.z - p.z)), String(Math.round(frontFar(p, r.x, r.z))),
      String(AMB_SPAN.setup - a.t)))
    parts.push('\n')
    line(TO('gue.card.done', String(a.charges.length), String(a.lookouts.length), TO('gue.part.' + a.fuse),
      TO(a.exit ? 'gue.yes' : 'gue.no')))
    parts.push('\n', ambButton('site', 'site'), ' ', ambButton('escape', 'escape'), ' ', ambButton('lookout', 'lookout'))
    parts.push('\n', ambButton('head', 'fuse head'), ' ', ambButton('carts', 'fuse carts'), ' ', ambButton('tail', 'fuse tail'))
    parts.push('\n', ambButton('ready', 'ready'))
  } else if (a.phase == 'march') {
    line(TO('gue.card.march', TO('gue.part.' + a.fuse)))
    parts.push('\n', ambButton('head', 'fuse head'), ' ', ambButton('carts', 'fuse carts'), ' ', ambButton('tail', 'fuse tail'))
  } else if (a.phase == 'fight') {
    line(TO('gue.card.fight'))
    parts.push('\n', ambButton('take', 'take'), ' ', ambButton('burn', 'burn'))
  } else line(TO('gue.card.flee'))
  if (a) parts.push('\n', ambButton('abandon', 'abandon'))
  dvTellraw(s, p, parts)
}

// Every step of a running hunt: the change, a reason when refused, the card again
function ambAct(s, p, fn, done) {
  let a = ambGet(s)
  if (!a) return ambSay(p, TR('gue.none'), 'red')
  if (String(p.level.dimension) != AMB_DIM) return ambSay(p, TR('gue.dim'), 'red')
  let why = fn(a)
  if (why) return ambSay(p, TR('gue.no.' + why), 'red')
  ambPut(s, a)
  if (done) ambTell(s, a, done(a), 'green')
  ambCard(s, p, a)
}
function ambRouteCmd(s, p, k) {
  ambAct(s, p, a => ambGuess(a, k), a => TR('gue.route', ambWayName(ambRouteWay(a, a.guess))))
}
function ambSiteCmd(s, p) {
  ambAct(s, p, a => {
    let r = a.routes[Math.max(0, a.guess)], at = ambPoint(r, ambAlong(r, p.x, p.z).d)
    let rise = p.y - frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
    return ambSite(a, p.x, p.z, ambSandUnder(s, p.x, p.y, p.z), rise)
  }, a => TR('gue.site.' + (a.site.high ? 'high' : 'low') + (a.site.sand ? '.sand' : '.rock')))
}
function ambExitCmd(s, p) {
  ambAct(s, p, a => ambExit(a, p.x, p.z, ambSandUnder(s, p.x, p.y, p.z)), a => TR(a.exit.sand ? 'gue.exit.sand' : 'gue.exit.rock'))
}
const ambLookoutCmd = (s, p) => ambAct(s, p, a => ambLookout(a, p.x, p.z), a => TR('gue.lookout.set', String(a.lookouts.length)))
const ambFuseCmd = (s, p, part) => ambAct(s, p, a => ambFuse(a, part), a => TR('gue.fuse', TR('gue.part.' + a.fuse)))
function ambReadyCmd(s, p) {
  let a = ambGet(s)
  if (!a || a.phase != 'setup') return ambSay(p, TR(a ? 'gue.no.late' : 'gue.none'), 'red')
  // without a chosen meeting place, the hunters fall back the way they came
  if (!a.exit) a.exit = { x: a.o.x, z: a.o.z, sand: false }
  ambStart(s, a)
  ambPut(s, a)
}
// how: take | burn, on the halted cart within reach
function ambOpenCmd(s, p, how) {
  let a = ambGet(s)
  if (!a) return ambSay(p, TR('gue.none'), 'red')
  if (String(p.level.dimension) != AMB_DIM || !p.isAlive()) return ambSay(p, TR('gue.dim'), 'red')
  if (a.phase != 'fight') return ambSay(p, TR('gue.no.late'), 'red')
  let near = [0, 1, 2].filter(i => !a.gone[i] && !a.burnt[i] && frontFar(p, ambCartAt(a, i).x, ambCartAt(a, i).z) <= 5)
  if (!near.length) return ambSay(p, TR('gue.no.reach'), 'red')
  let ix = fieldScan(s), at = ambCartAt(a, near[0]), guards = 0
  AMB_PARTS.forEach(part => {
    fieldGroup(ix, 'amb-' + part).theirs.forEach(en => { if (en.isAlive() && Math.hypot(en.x - at.x, en.z - at.z) <= AMB_GUARD) guards++ })
  })
  if (!a.exit) a.exit = { x: a.o.x, z: a.o.z, sand: false }
  let why = ambOpen(a, near[0], guards, how, String(p.username))
  if (why == 'empty') {
    ambPut(s, a)
    return ambSay(p, TR('gue.empty'), 'yellow')
  }
  if (why) return ambSay(p, TR('gue.no.' + why), 'red')
  if (how == 'burn') {
    let y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
    frontRun(s, `particle minecraft:large_smoke ${at.x} ${y + 1} ${at.z} 0.6 1 0.6 0.02 80 force`)
    frontRun(s, `particle minecraft:flame ${at.x} ${y + 0.5} ${at.z} 0.7 0.5 0.7 0.02 60 force`)
    s.runCommandSilent(`effect give ${p.username} minecraft:speed 90 1 true`)
    ambDeny(s, a)
    ambTell(s, a, TR('gue.burnt'), 'gold')
  } else ambTell(s, a, TR('gue.loaded'), 'gold')
  ambPut(s, a)
}
function ambAbandonCmd(s, p) {
  let a = ambGet(s)
  if (!a) return ambSay(p, TR('gue.none'), 'red')
  if (String(p.username) != a.owner && !p.hasPermissions(2)) return ambSay(p, TR('gue.no.owner'), 'red')
  ambEnd(s, a, false, 'stopped')
}
function ambSwitch(s, open) {
  s.persistentData.putBoolean('dune_guerrilla_on', open)
  let a = ambGet(s)
  if (!open && a) ambEnd(s, a, false, 'stopped')
  s.tell(TR(open ? 'gue.opened' : 'gue.shut').color('gold'))
}
function ambTestSwitch(s, on) {
  s.persistentData.putBoolean('dune_guerrilla_test', on)
  if (on) s.persistentData.putBoolean('dune_guerrilla_on', true)
  s.tell(TR(on ? 'gue.test.on' : 'gue.test.off').color('gray'))
}
function ambReset(s) {
  let a = ambGet(s)
  if (a) ambEnd(s, a, false, 'stopped')
  ambPut(s, null)
  frontKeep(s, 'dune_ambush_mem', {})
  s.tell(TR('gue.reset').color('gray'))
}

// ---------- events ----------
EntityEvents.death(e => {
  let en = e.entity
  if (en.isPlayer()) {
    let a = ambGet(e.server)
    if (a && a.phase == 'flee' && String(en.username) == a.carrier) ambEnd(e.server, a, false, 'fallen')
    return
  }
  let tags = en.getTags()
  if (!tags.contains('dune_field') || !tags.contains(FIELD_SESSION)) return
  let key = ''
  tags.forEach(t => { if (String(t).indexOf('dfg_amb-') == 0) key = String(t).substring(8) })
  if (!key) return
  let a = ambGet(e.server)
  if (!a) return
  if (key == 'ally') a.allies = Math.max(0, a.allies - 1)
  else if (a.men[key] !== undefined) a.men[key] = Math.max(0, a.men[key] - 1)
  ambPut(e.server, a)
})
BlockEvents.rightClicked(e => {
  let p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:front_charge' || String(e.block.level.dimension) != AMB_DIM) return
  let a = ambGet(p.server)
  if (!a) return
  let why = ambCharge(a, e.block.x, e.block.z)
  // away from the road the charge is left to the other systems
  if (why == 'road' || why == 'late') return
  if (why) ambSay(p, TR('gue.no.' + why), 'red')
  else {
    dvTake(p, 'dune:front_charge', 1)
    ambPut(p.server, a)
    ambSay(p, TR('gue.charge', String(a.charges.length), String(AMB_CHARGES)), 'green')
  }
  e.cancel()
})
// The thumper calls the worm by itself (the mod does); here it also draws guards
BlockEvents.placed('dune_worms:thumper', e => {
  let p = e.player
  if (!p || String(e.block.level.dimension) != AMB_DIM) return
  let s = e.server || p.server, a = ambGet(s)
  if (!a) return
  if (ambThumper(a, e.block.x, e.block.z, ambSandUnder(s, e.block.x, e.block.y, e.block.z))) {
    ambPut(s, a)
    ambSay(p, TR('gue.thumper'), 'green')
  }
})
ItemEvents.entityInteracted(e => {
  if (!e.target || !e.server || !e.target.getTags().contains('dune_field_cart')) return
  let tags = e.target.getTags()
  if (![0, 1, 2].some(i => tags.contains('damb' + i))) return
  let s = e.server, name = String(e.player.username)
  if (String(e.hand) == 'MAIN_HAND') s.scheduleInTicks(1, () => {
    let p = playerNamed(s, name), a = ambGet(s)
    if (p && a) ambCard(s, p, a)
  })
  e.cancel()
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const ops = fn => c => {
    const s = c.source.server
    s.scheduleInTicks(1, () => fn(s))
    return 1
  }
  const op = src => src.hasPermission(2)
  e.register(C.literal('dune_guerrilla').executes(later((s, p) => ambCard(s, p, ambGet(s))))
    .then(C.literal('hunt').executes(later(ambHuntCmd)))
    .then(C.literal('route').then(C.literal('a').executes(later((s, p) => ambRouteCmd(s, p, 0))))
      .then(C.literal('b').executes(later((s, p) => ambRouteCmd(s, p, 1))))
      .then(C.literal('c').executes(later((s, p) => ambRouteCmd(s, p, 2)))))
    .then(C.literal('site').executes(later(ambSiteCmd)))
    .then(C.literal('escape').executes(later(ambExitCmd)))
    .then(C.literal('lookout').executes(later(ambLookoutCmd)))
    .then(C.literal('fuse').then(C.literal('head').executes(later((s, p) => ambFuseCmd(s, p, 'head'))))
      .then(C.literal('carts').executes(later((s, p) => ambFuseCmd(s, p, 'carts'))))
      .then(C.literal('tail').executes(later((s, p) => ambFuseCmd(s, p, 'tail')))))
    .then(C.literal('ready').executes(later(ambReadyCmd)))
    .then(C.literal('take').executes(later((s, p) => ambOpenCmd(s, p, 'take'))))
    .then(C.literal('burn').executes(later((s, p) => ambOpenCmd(s, p, 'burn'))))
    .then(C.literal('abandon').executes(later(ambAbandonCmd)))
    .then(C.literal('on').requires(op).executes(ops(s => ambSwitch(s, true))))
    .then(C.literal('off').requires(op).executes(ops(s => ambSwitch(s, false))))
    .then(C.literal('reset').requires(op).executes(ops(ambReset)))
    .then(C.literal('test').requires(op)
      .then(C.literal('on').executes(ops(s => ambTestSwitch(s, true))))
      .then(C.literal('off').executes(ops(s => ambTestSwitch(s, false))))))
})
