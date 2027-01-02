// Paid flights on Arrakis (lot "pilots", closed until /dune_hop on). A pilot stands at the spaceport, in the cities and
// in the villages; a right click opens the window of the halts the player has already been to. The flight is a clean
// transition (take-off, a short time in the dark, landing beside the pilot of the other halt): no ship is moved, so the
// server loads nothing along the way. Rules: dune_hop_engine.js, docs/PILOTS.md.

const HOP_DIM = 'dune:arrakis', HOP_TAG = 'dune_npc_pilot', HOP_KEY = 'hop_halts'
const HOP_PRESET = 'dune_peuples:easy_npc/preset/humanoid/pilot.npc.snbt'
const HOP_CITY_NAME = { arrakeen: 'arrakeen', carthag: 'carthag', ecological_station: 'station' }
const hopBoarding = {}        // leader id -> { from, to, sec, members: { id: true } }
const hopSpawned = {}         // halt id -> server tick of the last pilot sent there

const hopOn = s => s.persistentData.getBoolean('hop_on')
const hopLoad = s => hopRead(s.persistentData.getString(HOP_KEY))
const hopSave = (s, st) => s.persistentData.putString(HOP_KEY, JSON.stringify(st))
const hopNow = s => Number(s.overworld().time)
const hopFlying = p => String(p.persistentData.getString('hop_flight')) != ''
const hopPilotSays = (p, text) => p.tell(Text.translate('entity.dune.npc_pilot').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))

// the name of a halt: a language key for ours, the name of the village for a village
const hopName = (id, h) => id.indexOf('v:') == 0 ? { text: h.name } : TO('hop.halt.' + (id.indexOf('p:') == 0 ? 'post' : h.name))
const hopSay = (id, h) => id.indexOf('v:') == 0 ? h.name : TR('hop.halt.' + (id.indexOf('p:') == 0 ? 'post' : h.name))

// A halt that will not take this player: the city of an enemy, a village that bars them
function hopClosedTo(server, p, id) {
  const city = id.indexOf('c:') == 0 ? DUNE_CITIES[id.substring(2)] : null
  if (city) {
    let mine = String(getFaction(p))
    return city.refuse.indexOf(mine) >= 0 || mine != '' && DUNE_SIDES[mine] != null && DUNE_SIDES[mine].enemies.indexOf(city.side) >= 0
  }
  if (id.indexOf('v:') == 0) {
    let v = vilGet(vilLoad(server), id.substring(2))
    return !v || !vilGuest(p, v)
  }
  return false
}

// ---------- what stands against a flight ----------
function hopNear(server, p, at, dim) {
  const data = opsLoad(server)
  if (!opsLive(data)) return false
  const places = data.run.places
  return Object.keys(places).some(k => places[k] && String(places[k].dim || HOP_DIM) == dim && Math.hypot(at.x - places[k].x, at.z - places[k].z) < HOP.hot)
}
function hopBeasts(p) {
  let beast = false, sled = false
  p.level.getEntities().forEach(en => {
    const type = String(en.type)
    if (type == 'dune_vehicles:suspensor_sled') {
      if (en.distanceToEntity(p) < HOP.sled && en.nbt.getList('Trunk', 10).size() > 0) sled = true
    } else if (en.tags.contains('dune_wkp_kulon') && en.tags.contains('wkp_' + String(p.uuid)) && en.distanceToEntity(p) < HOP.beasts) {
      // its own literjon is not freight
      let items = en.nbt.getList('Items', 10)
      for (let i = 0; i < items.size(); i++) if (String(items.getCompound(i).getString('id')).indexOf('literjon') < 0) beast = true
    }
  })
  return { beast: beast, sled: sled }
}
function hopFacts(server, p, dest) {
  const id = String(p.uuid), d = server.persistentData, dim = String(p.level.dimension), load = hopBeasts(p)
  return {
    combat: dvInCombat(server, p),
    duel: !!duelOf(p),
    busy: !!dvBusy(dvId(p)) || String(p.persistentData.getString('dune_hold')) != '' || hlWaiting(p) || p.persistentData.getBoolean('dune_agony'),
    op: hopNear(server, p, p, dim) || !!dest && hopNear(server, p, dest, HOP_DIM),
    siege: !!sgeMem.live && (!!sgeMem.live.here[id] || sgeMem.live.tagged.indexOf(id) >= 0),
    battle: !!battleMem.run && battleMem.run.ids.indexOf(id) >= 0,
    convoy: convoyList(server).some(c => convoyMate(c, id)),
    prisoner: !!officerOf(p, 64),
    riding: p.isPassenger(),
    spice: dvCount(p, 'dunemm:spice') + 9 * dvCount(p, 'dunemm:spice_block'),
    contract: !!ctCarrying(p),
    beast: load.beast,
    sled: load.sled,
    storm: d.getInt('storm_left') > 0 || d.getInt('storm_warn') > 0,
    rest: hopNow(server) < p.persistentData.getDouble('hop_rest')
  }
}
function hopNo(p, why) {
  const say = why == 'rest' ? TR('hop.no.rest', String(Math.max(1, Math.ceil((p.persistentData.getDouble('hop_rest') - hopNow(p.server)) / 1200))))
    : why == 'spice' ? TR('hop.no.spice', String(HOP.spice)) : TR('hop.no.' + why)
  hopPilotSays(p, say)
}

// ---------- the halts and their pilots ----------
// a clear place to stand some steps from somebody (or something), where nobody stands yet
function hopSpot(level, at, taken) {
  const x = Math.floor(at.x), y = Math.floor(at.y), z = Math.floor(at.z)
  var r, dx, dz, dy
  for (r = 3; r <= 8; r++) {
    for (dx = -r; dx <= r; dx++) {
      for (dz = -r; dz <= r; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue
        for (dy = 0; dy <= 2; dy++) {
          if (dvSafe(level, x + dx, y + dy, z + dz) && !taken(x + dx, y + dy, z + dz)) return { x: x + dx, y: y + dy, z: z + dz }
        }
      }
    }
  }
  return null
}
// the halts near this player: [{ id, name, anchor }], anchor the person or the pad the pilot waits beside
function hopAnchors(server, p, all) {
  const out = [], d = server.persistentData
  const port = dvStored(server, 'arrakis')
  if (port && Math.hypot(p.x - port.x, p.z - port.z) < 48) out.push({ id: 'port', name: 'port', anchor: { x: port.x, y: port.y + 1, z: port.z } })
  Object.keys(DUNE_CITIES).forEach(city => {
    const c = DUNE_CITIES[city]
    if (!d.contains(c.k + '_x') || Math.hypot(p.x - d.getInt(c.k + '_x'), p.z - d.getInt(c.k + '_z')) > 160) return
    const officer = all.filter(en => en.tags.contains('dune_npc_' + c.officer) && Math.hypot(en.x - p.x, en.z - p.z) < 48)[0]
    if (officer) out.push({ id: 'c:' + city, name: HOP_CITY_NAME[city], anchor: officer })
  })
  vilLoad(server).list.forEach(v => {
    if (v.dim != HOP_DIM || Math.hypot(p.x - v.x, p.z - v.z) > 48) return
    const chief = all.filter(en => vilNpcHouse(en) != '' && Math.hypot(en.x - v.x, en.z - v.z) < 24)[0]
    if (chief) out.push({ id: 'v:' + v.k, name: vilSietch(v), anchor: chief })
  })
  return out
}
// every five seconds: a pilot where a halt is near somebody, and the halt made known to who walks up to the pilot
function hopWatch(server, p, all) {
  const st = hopLoad(server), pilots = all.filter(en => en.tags.contains(HOP_TAG))
  let changed = false
  hopAnchors(server, p, all).forEach(a => {
    let h = st.list[a.id]
    if (h && pilots.some(en => Math.hypot(en.x - h.x, en.z - h.z) < 12)) return
    // the entities of a place load after its ground: never two pilots for one halt within five minutes
    if (hopSpawned[a.id] !== undefined && server.getTickCount() - hopSpawned[a.id] < 6000) return
    const spot = h && dvSafe(p.level, h.x, h.y, h.z) ? h : hopSpot(p.level, a.anchor, (x, y, z) => pilots.some(en => Math.hypot(en.x - x, en.z - z) < 2))
    if (!spot) return
    hopPut(st, a.id, spot.x, spot.y, spot.z, a.name)
    changed = true
    hopSpawned[a.id] = server.getTickCount()
    server.runCommandSilent(`execute in ${HOP_DIM} run easy_npc preset import data ${HOP_PRESET} ${spot.x + 0.5} ${spot.y} ${spot.z + 0.5}`)
  })
  if (changed) hopSave(server, st)
  Object.keys(st.list).forEach(id => {
    const h = st.list[id]
    if (Math.hypot(p.x - h.x, p.z - h.z) > HOP.seen || Math.abs(p.y - h.y) > 16) return
    const was = String(p.persistentData.getString('hop_seen'))
    if (hopSeenList(was).indexOf(id) >= 0 || hopClosedTo(server, p, id)) return
    p.persistentData.putString('hop_seen', hopSeenAdd(was, id))
    p.tell(TR('hop.found', hopSay(id, h)).color('aqua'))
  })
}
// the halt of the pilot the player stands beside, or null
function hopHere(server, p, reach) {
  const st = hopLoad(server)
  let best = null, far = reach
  Object.keys(st.list).forEach(id => {
    const h = st.list[id], d = Math.hypot(p.x - h.x, p.z - h.z)
    if (d < far && Math.abs(p.y - h.y) < 8) { best = id; far = d }
  })
  return best
}

// ---------- the window ----------
function hopMenu(server, p, pilot) {
  if (!hopOn(server)) { hopPilotSays(p, TR('hop.closed')); return }
  if (String(p.level.dimension) != HOP_DIM) return
  const st = hopLoad(server)
  let from = Object.keys(st.list).filter(id => Math.hypot(pilot.x - st.list[id].x, pilot.z - st.list[id].z) < 12)[0]
  if (!from) {
    // a pilot placed by hand is a halt of their own
    from = 'p:' + Math.floor(pilot.x) + ',' + Math.floor(pilot.z)
    hopPut(st, from, pilot.x, pilot.y, pilot.z, 'post')
    hopSave(server, st)
  }
  p.persistentData.putString('hop_seen', hopSeenAdd(p.persistentData.getString('hop_seen'), from))
  if (hopClosedTo(server, p, from)) { hopPilotSays(p, TR('hop.hostile')); return }
  p.tell(Text.translate('entity.dune.npc_pilot').color('gold').append(Text.of(': ').color('gold')).append(TR('hop.title').color('gold')))
  const list = hopChoices(st, p.persistentData.getString('hop_seen'), from, id => hopClosedTo(server, p, id))
  if (!list.length) { hopPilotSays(p, TR('hop.none')); return }
  list.forEach(c => {
    const h = st.list[c.id]
    dvTellraw(server, p, [Object.assign(hopName(c.id, h), { color: 'yellow' }), ': ',
      Object.assign(TO('hop.line', String(c.d), String(c.secs)), { color: 'gray' }), '  ',
      dvButton('hop.button', 'green', '/dune_hop go ' + c.n, String(c.price))])
  })
}

// ---------- boarding and take-off ----------
// the flight of p from halt "from" to halt "to", or null with the reason said
function hopCan(server, p, from, to) {
  if (!hopOn(server)) { hopPilotSays(p, TR('hop.closed')); return null }
  if (hopFlying(p)) return null
  const st = hopLoad(server), a = st.list[from], b = st.list[to]
  if (!a || !b) return null
  if (String(p.level.dimension) != HOP_DIM || Math.hypot(p.x - a.x, p.z - a.z) > HOP.party) { hopPilotSays(p, TR('hop.far')); return null }
  if (hopSeenList(p.persistentData.getString('hop_seen')).indexOf(to) < 0) { hopPilotSays(p, TR('hop.unknown')); return null }
  if (hopClosedTo(server, p, from) || hopClosedTo(server, p, to)) { hopPilotSays(p, TR('hop.hostile')); return null }
  const d = hopDist(a, b)
  if (from == to || d < HOP.near) { hopPilotSays(p, TR('hop.near')); return null }
  const why = hopRefuse(hopFacts(server, p, b))
  if (why) { hopNo(p, why); return null }
  const price = hopPrice(d)
  if (dvCount(p, 'dune:solari') < price) { hopPilotSays(p, TR('hop.poor', String(price))); return null }
  return { to: b, price: price, secs: hopSecs(d) }
}
function hopStart(server, p, n) {
  const from = hopHere(server, p, HOP.party), to = hopById(hopLoad(server), n)
  if (!from) { hopPilotSays(p, TR('hop.far')); return }
  const id = String(p.uuid)
  if (!to || hopBoarding[id] || Object.keys(hopBoarding).some(l => hopBoarding[l].members[id])) return
  const go = hopCan(server, p, from, to)
  if (!go) return
  const friends = joueurs(server).filter(q => q.username != p.username && q.level.dimension == p.level.dimension && q.distanceToEntity(p) < HOP.party && !hopFlying(q) &&
    hopSeenList(q.persistentData.getString('hop_seen')).indexOf(to) >= 0 && !hopClosedTo(server, q, to))
  const sec = friends.length ? HOP.board : 3
  hopBoarding[id] = { from: from, to: to, sec: sec, members: {} }
  hopBoarding[id].members[id] = true
  hopPilotSays(p, TR('hop.board', hopSay(to, go.to), String(sec)))
  friends.forEach(q => dvTellraw(server, q, [Object.assign(TO('hop.invite', p.username, hopName(to, go.to)), { color: 'gold' }), '  ',
    dvButton('hop.join', 'green', '/dune_hop join ' + p.username, String(go.price))]))
}
function hopJoin(server, p, leader) {
  const b = leader ? hopBoarding[String(leader.uuid)] : null
  if (!b || !hopCan(server, p, b.from, b.to)) return
  b.members[String(p.uuid)] = true
  Object.keys(b.members).forEach(m => { const q = frontOnline(server, m); if (q) q.tell(TR('hop.joined', p.username).color('gray')) })
}
// The fare and the flight are written in the same tick: paid once, whatever happens next
function hopTakeOff(server, p, from, to) {
  const go = hopCan(server, p, from, to)
  if (!go) return
  dvTake(p, 'dune:solari', go.price, 'hop')
  p.persistentData.putString('hop_flight', hopFlight(to, go.to, go.price, go.secs))
  p.persistentData.putString('hop_label', JSON.stringify(hopName(to, go.to)))
  const n = p.username
  server.runCommandSilent(`title ${n} title ${TJ('hop.takeoff', 'gold')}`)
  server.runCommandSilent(`title ${n} subtitle ${JSON.stringify(Object.assign(TO('hop.toward', hopName(to, go.to)), { color: 'yellow' }))}`)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.elytra.flying', 'player', 1, 0.7)
  musicMoment(p, 'voyage')
  hopVeil(server, p, go.secs)
}
// in the air: nothing to see, nowhere to run
function hopVeil(server, p, secs) {
  server.runCommandSilent(`effect give ${p.username} minecraft:darkness ${secs + 2} 0 true`)
  server.runCommandSilent(`effect give ${p.username} minecraft:blindness ${secs + 2} 0 true`)
  server.runCommandSilent(`effect give ${p.username} minecraft:slowness ${secs + 1} 6 true`)
}

// ---------- landing ----------
function hopRefund(p, amount) {
  ledNote(p, 'back.hop', amount)
  let left = amount
  while (left > 0) { p.give(Item.of('dune:solari', Math.min(64, left))); left -= 64 }
}
function hopSpotNear(lvl, f) {
  var r, dx, dz, i, j, steps = [[0, 1, -1], [2, -2, 3]]   // first the floor of the pilot, then the ledges
  for (i = 0; i < 2; i++) {
    for (r = 2; r <= 6; r++) {   // the pilot stands on the halt itself: land beside them, not inside
      for (dx = -r; dx <= r; dx++) {
        for (dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) != r) continue
          for (j = 0; j < 3; j++) if (dvSafe(lvl, f.x + dx, f.y + steps[i][j], f.z + dz)) return { x: f.x + dx, y: f.y + steps[i][j], z: f.z + dz }
        }
      }
    }
  }
  return null
}
// force: the player has nowhere to stay (a death in the air), so no last look at their load
function hopLand(server, p, f, force) {
  p.persistentData.remove('hop_flight')
  if (!force) {
    // gone to another world in the meantime (the Guild): the flight is not flown, the fare comes back
    let why = String(p.level.dimension) != HOP_DIM ? 'busy' : hopRefuseLate(hopFacts(server, p, f))
    if (why) {
      hopRefund(p, f.paid)
      p.tell(TR('hop.refund', String(f.paid)).color('yellow'))
      hopNo(p, why)
      ;['darkness', 'blindness', 'slowness'].forEach(e => server.runCommandSilent(`effect clear ${p.username} minecraft:${e}`))
      return
    }
  }
  p.persistentData.putDouble('hop_rest', hopNow(server) + HOP.rest)
  const lvl = server.getLevel(HOP_DIM), n = p.username
  const area = `${f.x - 8} ${f.z - 8} ${f.x + 8} ${f.z + 8}`
  server.runCommandSilent(`execute in ${HOP_DIM} run forceload add ${area}`)
  lvl.getChunk(f.x >> 4, f.z >> 4)
  const spot = hopSpotNear(lvl, f)
  if (p.isPassenger()) server.runCommandSilent(`ride ${n} dismount`)
  // the halt has been built over: the spaceport, whose arrival circle is always clear
  // the game measures the angle from the feet: aim at the feet of the pilot to see their face
  if (spot) server.runCommandSilent(`execute in ${HOP_DIM} run tp ${n} ${spot.x + 0.5} ${spot.y} ${spot.z + 0.5} facing ${f.x + 0.5} ${f.y} ${f.z + 0.5}`)
  else dvSend(server, p, 'arrakis')
  ;['darkness', 'blindness', 'slowness'].forEach(e => server.runCommandSilent(`effect clear ${n} minecraft:${e}`))
  const label = String(p.persistentData.getString('hop_label'))
  if (label && spot) server.runCommandSilent(`title ${n} title ${label}`)
  server.runCommandSilent(`title ${n} subtitle ${TJ('hop.landed', 'yellow')}`)
  server.scheduleInTicks(200, () => server.runCommandSilent(`execute in ${HOP_DIM} run forceload remove ${area}`))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 7) return
  // flights run whether the lot is open or not: what was paid is flown
  joueurs(s).forEach(p => {
    if (!hopFlying(p) || !p.isAlive()) return
    const step = hopStep(p.persistentData.getString('hop_flight'))
    if (step.land) { hopLand(s, p, step.land, false); return }
    p.persistentData.putString('hop_flight', step.flight)
    const left = JSON.parse(step.flight).left
    p.setStatusMessage(TR('hop.flying', String(left)).color('gold'))
    if (left % 5 == 0) hopVeil(s, p, left)
  })
  Object.keys(hopBoarding).forEach(leader => {
    const b = hopBoarding[leader]
    b.sec--
    if (b.sec > 0) return
    delete hopBoarding[leader]
    Object.keys(b.members).forEach(id => { const q = frontOnline(s, id); if (q && q.isAlive()) hopTakeOff(s, q, b.from, b.to) })
  })
  if (s.tickCount % 100 != 7 || !hopOn(s)) return
  // the planet's entities are listed once a pass, whatever the number of players
  const there = joueurs(s).filter(p => String(p.level.dimension) == HOP_DIM && !p.isSpectator())
  if (!there.length) return
  const all = []
  there[0].level.getEntities().forEach(en => all.push(en))
  there.forEach(p => hopWatch(s, p, all))
})

// nothing touches a passenger in the air, and a passenger touches nothing
EntityEvents.beforeHurt(e => {
  const v = e.entity, a = e.source.actual
  if (v.isPlayer() && hopFlying(v) || a && a.isPlayer() && hopFlying(a)) e.cancel()
})
EntityEvents.death(e => {
  const p = e.entity
  if (!p.isPlayer() || !hopFlying(p)) return
  const f = hopFlightRead(p.persistentData.getString('hop_flight'))
  p.health = p.maxHealth
  if (f) hopLand(p.server, p, f, true)
  else p.persistentData.remove('hop_flight')
  e.cancel()   // last: cancel() leaves the handler at once
})

ItemEvents.entityInteracted(e => {
  if (String(e.hand) != 'MAIN_HAND' || !e.target.tags.contains(HOP_TAG) || !e.server) return
  hopMenu(e.server, e.player, e.target)
  e.cancel()   // last: cancel() leaves the handler at once
})

ServerEvents.commandRegistry(e => {
  const { commands: Commands, arguments: A } = e
  const self = fn => c => {
    const p = c.source.player
    if (!p) return 0
    fn(p.server, p, c)
    return 1
  }
  const say = (c, text) => c.source.sendSystemMessage(Text.of(text))
  const turn = on => c => {
    c.source.server.persistentData.putBoolean('hop_on', on)
    // the console and RCON cannot read a language key
    say(c, 'Paid flights on Arrakis: ' + (on ? 'open.' : 'closed.'))
    return 1
  }
  // the buttons of the pilot
  e.register(Commands.literal('dune_hop')
    .then(Commands.literal('go').then(Commands.argument('n', A.INTEGER.create(e)).executes(self((s, p, c) => hopStart(s, p, A.INTEGER.getResult(c, 'n'))))))
    .then(Commands.literal('join').then(Commands.argument('leader', A.PLAYER.create(e)).executes(self((s, p, c) => hopJoin(s, p, A.PLAYER.getResult(c, 'leader'))))))
    .then(Commands.literal('on').requires(src => src.hasPermission(2)).executes(turn(true)))
    .then(Commands.literal('off').requires(src => src.hasPermission(2)).executes(turn(false)))
    .then(Commands.literal('status').requires(src => src.hasPermission(2)).executes(c => {
      const s = c.source.server, st = hopLoad(s)
      say(c, 'Paid flights: ' + (hopOn(s) ? 'open' : 'closed') + ', halts: ' + Object.keys(st.list).length)
      Object.keys(st.list).forEach(id => say(c, `  ${st.list[id].n} ${id} at ${st.list[id].x} ${st.list[id].y} ${st.list[id].z}`))
      joueurs(s).forEach(p => say(c, `  ${p.username}: flight ${p.persistentData.getString('hop_flight') || '-'}, knows ${p.persistentData.getString('hop_seen') || '-'}`))
      return 1
    })))
})
