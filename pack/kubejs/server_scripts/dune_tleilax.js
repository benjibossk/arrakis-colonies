// The Bene Tleilax (#247).
// Face dancer: at a spaceport, a sworn player now and then meets the same person twice. One is the person, one a dancer
// wearing that face: two questions may be asked before naming one, and the dancer answers one subject falsely. Named
// rightly it draws its knife (an ordinary duel, dune_duel.js); named wrongly the player pays for the insult.
// Ghola: after the player has executed a captain (dune_officers.js) or beaten Jamis (dune_acts.js), a Tleilaxu master
// offers to bring that man back, grown in an axlotl tank, for Solari and spice. A day later the ghola waits at a port:
// wake him with blades (a duel he stops before its end), or give him water and let him go.
// What has been paid for is kept in persistentData; the figures and a running encounter are not, so a disconnection
// or a restart removes them and nothing is lost. These two duels never kill (mercy): a lethal blow only ends them.
const TL_SESSION = 'tl_s' + Math.floor(Math.random() * 1e9) // a figure without it was left by a restart
const TL = { reach: 48, chance: 0.05, days: 3, limit: 3600, asks: 2, solari: 40, loss: 20,
  price: 80, spice: 8, grow: 24000, water: 2 }
// faces the dancer borrows: people who have no business at a port
const TL_FACES = [
  { npc: 'gurney', look: 'pnj/gurney' }, { npc: 'water_seller', look: 'pnj/waterseller' },
  { npc: 'planetologist', look: 'pnj/planetologist' }, { npc: 'fenring', look: 'pnj/fenring' }
]
const TL_ASKS = ['world', 'house', 'fare']
const TL_HOUSES = ['fremen', 'atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit']

const tlDancers = {}  // player uuid -> encounter
const tlGholas = {}   // player uuid -> id of the waiting figure
let tlComing = false  // true while a figure is being summoned
const tlRetry = {}    // player uuid -> tick before which the ghola does not come back

const tlDay = server => Math.floor(Number(server.overworld().time) / 24000) + 1
const tlNow = server => Number(server.overworld().time)
const tlPick = list => list[Math.floor(Math.random() * list.length)]
// the planet whose spaceport the player stands near, or null
const tlAtPort = p => dvAtTerminal(p.server, p, TL.reach)

// ---------- figures ----------
// A person of the pack who only stands there. A villager's body: a raider of MineColonies strikes even with NoAI
function tlSummon(server, p, name, look, spot, mark) {
  const yaw = Math.atan2(spot.x - p.x, p.z - spot.z) * 180 / Math.PI   // facing the player
  tlComing = true
  server.runCommandSilent(`execute in ${p.level.dimension} run summon minecraft:villager ${spot.x} ${spot.y} ${spot.z} ` +
    `{CustomName:'{"translate":"${name}","color":"yellow","insertion":"dune:${look}"}',CustomNameVisible:1b,` +
    `Tags:["dune_tl","${TL_SESSION}","${mark}"],Rotation:[${yaw.toFixed(1)}f,0f],PersistenceRequired:1b,NoAI:1b,Invulnerable:1b,Silent:1b,` +
    `DeathLootTable:"minecraft:empty"}`)
  tlComing = false
  return p.level.getEntities().find(en => en.tags.contains(mark)) || null
}
function tlRemove(server, tag) {
  server.getAllLevels().forEach(level => {
    const gone = []
    level.getAllEntities().forEach(en => { if (en.tags.contains(tag)) gone.push(en) })
    gone.forEach(en => en.discard())
  })
}

// ---------- the face dancer ----------
function tlEndDancer(server, id) {
  if (!tlDancers[id]) return
  delete tlDancers[id]
  tlRemove(server, 'tl_dancer_' + id)
}

// Two of the same person appear beside the player; false when there is no room
function tlStartDancer(server, p) {
  const id = String(p.uuid)
  if (tlDancers[id] || duelOf(p) || boutOf(p)) return false
  const face = tlPick(TL_FACES), mine = getFaction(p)
  const spots = [], turn = Math.random() * 2 * Math.PI
  for (let i = 0; i < 2; i++) {
    var spot = duelSpot(p.level, p.x + Math.cos(turn + i * 2) * 4, p.y, p.z + Math.sin(turn + i * 2) * 4, 3, 0)
    if (!spot) return false
    spots.push(spot)
  }
  const dancer = Math.floor(Math.random() * 2)
  for (let i = 0; i < 2; i++) {
    var en = tlSummon(server, p, 'entity.dune.npc_' + face.npc, face.look, spots[i], `tl_fig${i}_${id}`)
    if (!en) { tlRemove(server, `tl_fig0_${id}`); return false }
    en.addTag('tl_dancer_' + id)
  }
  tlDancers[id] = { dim: String(p.level.dimension), x: p.x, z: p.z, face: face, dancer: dancer, lie: tlPick(TL_ASKS),
    falseHouse: tlPick(TL_HOUSES.filter(h => h !== mine)), falseWorld: tlPick(Object.keys(DV_PLANETS).filter(k => k !== 'enfeil' && k !== dvKeyOfDim(p.level.dimension))),
    asked: 0, caught: false, ends: server.getTickCount() + TL.limit }
  p.persistentData.putInt('dune_tl_next', tlDay(server) + TL.days)
  p.tell(TR('tleilax.twice', Text.translate('entity.dune.npc_' + face.npc)).color('dark_purple'))
  p.tell(TR('tleilax.how', String(TL.asks)).color('gray'))
  // the training of the Sisters (or the Water of Life) hears where the false note is
  if (mine === 'bene_gesserit' || agonyDone(p)) p.tell(TR('tleilax.sense', TR('tleilax.topic.' + tlDancers[id].lie)).color('light_purple'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.illusioner.mirror_move', 'ambient', 1, 0.8)
  return true
}

function tlMenu(server, p, i) {
  dvTellraw(server, p, [dvButton('tleilax.ask.world', 'aqua', `/dune_tleilax ask ${i} world`), '  ',
    dvButton('tleilax.ask.house', 'aqua', `/dune_tleilax ask ${i} house`), '  ',
    dvButton('tleilax.ask.fare', 'aqua', `/dune_tleilax ask ${i} fare`), '  ',
    dvButton('tleilax.accuse', 'red', `/dune_tleilax accuse ${i}`)])
}

function tlAsk(server, p, i, topic) {
  const d = tlDancers[String(p.uuid)]
  if (!d || d.caught) { p.tell(TR('tleilax.gone').color('gray')); return }
  if (d.asked >= TL.asks) { p.tell(TR('tleilax.no_more').color('gray')); tlMenu(server, p, i); return }
  d.asked++
  const lies = i === d.dancer && topic === d.lie
  let answer
  if (topic === 'world') answer = TR('tleilax.say.world', TR('voyage.dest.' + (lies ? d.falseWorld : dvKeyOfDim(p.level.dimension) || 'arrakis')))
  else if (topic === 'house') answer = TR('tleilax.say.house', TR('faction.' + (lies ? d.falseHouse : getFaction(p) || 'fremen')))
  else answer = TR(lies ? 'tleilax.say.fare_false' : 'tleilax.say.fare')
  p.tell(TR('tleilax.line', TR(i === 0 ? 'tleilax.first' : 'tleilax.second'), answer).color('white'))
}

function tlAccuse(server, p, i) {
  const id = String(p.uuid), d = tlDancers[id]
  if (!d) { p.tell(TR('tleilax.gone').color('gray')); return }
  if (i !== d.dancer && !d.caught) {
    let mine = getFaction(p), paid = Math.min(TL.loss, dvCount(p, DV_MONEY.solari))
    if (paid > 0) dvTake(p, DV_MONEY.solari, paid, 'tleilax')
    p.tell(TR('tleilax.wrong', String(paid)).color('red'))
    if (mine) addRep(p, -5, 'wrong_face', mine)
    tlEndDancer(server, id)
    return
  }
  d.caught = true
  DUELS['dancer_' + d.face.npc] = { name: 'dune.tleilax.dancer', color: 'red', look: d.face.look, blade: 'dune:lame_kindjal',
    hp: 40, hit: 4, armor: 4, mercy: true }
  // refused (shield, no room): the dancer stays unmasked and can be accused again
  if (!duelStart(server, p, 'dancer_' + d.face.npc, (s, q) => {
    const mine = getFaction(q), n = killAllowed(q, 'solari', TL.solari, KILL_CAP.solari)
    if (n > 0) { q.give(Item.of('dune:solari', n)); ledNote(q, 'tleilax', n) }
    if (mine) addRep(q, 5, 'face_dancer', mine)
    q.tell(TR('tleilax.unmasked', String(n)).color('gold'))
  })) return
  p.tell(TR('tleilax.right').color('dark_purple'))
  tlEndDancer(server, id)
}

// ---------- the ghola ----------
const tlOfficer = key => String(key).indexOf('officer_') === 0 ? String(key).substring(8) : ''
const tlDone = (p, key) => p.persistentData.getBoolean('tl_done_' + key)

// Who can be brought back for this player: an executed captain first, else Jamis; '' for nobody
function tlDead(p) {
  const officer = String(p.persistentData.getString('tl_dead'))
  if (officer !== '' && !tlDone(p, officer)) return officer
  if (getFaction(p) === 'fremen' && storyWon(p, 'amtal') && !tlDone(p, 'jamis')) return 'jamis'
  return ''
}

// called by dune_officers.js when a captain is executed
function tlRemember(p, f) {
  if (f && !tlDone(p, 'officer_' + f)) p.persistentData.putString('tl_dead', 'officer_' + f)
}

// the pack's own people stand in for the dead man's face (Harkonnen and Sardaukar captains have no camp marker)
const tlLook = f => !f ? 'pnj/jamis' : CAMP_LOOK[f] ? `${CAMP_LOOK[f][0]}/${CAMP_LOOK[f][2]}`
  : f === 'harkonnen' ? 'pnj/harkonnenofficer' : f === 'corrino' ? 'pnj/sardaukarbashar' : 'pnj/smugglercontact'
const tlName = key => tlOfficer(key) ? TR('tleilax.name.officer', TR('faction.' + tlOfficer(key))) : Text.translate('entity.dune.npc_jamis')

function tlOffer(server, p) {
  const key = tlDead(p)
  if (key === '' || String(p.persistentData.getString('tl_ghola')) !== '') return false
  p.persistentData.putInt('tl_offered', tlDay(server))
  p.tell(TR('tleilax.offer', tlName(key), String(TL.price), String(TL.spice)).color('dark_purple'))
  dvTellraw(server, p, [dvButton('tleilax.buy', 'light_purple', '/dune_tleilax buy')])
  return true
}

function tlBuy(server, p) {
  const d = p.persistentData, key = tlDead(p)
  if (key === '' || String(d.getString('tl_ghola')) !== '') { p.tell(TR('tleilax.nothing').color('gray')); return }
  if (!tlAtPort(p) && !p.hasPermissions(2)) { p.tell(TR('voyage.need_terminal').color('red')); return }
  if (dvCount(p, DV_MONEY.solari) < TL.price || dvCount(p, DV_MONEY.spice) < TL.spice) {
    p.tell(TR('tleilax.poor', String(TL.price), String(TL.spice)).color('red'))
    return
  }
  dvTake(p, DV_MONEY.solari, TL.price, 'tleilax')
  dvTake(p, DV_MONEY.spice, TL.spice, 'tleilax')
  d.putString('tl_ghola', key)
  d.putDouble('tl_ready', tlNow(server) + TL.grow)
  p.tell(TR('tleilax.bought').color('light_purple'))
}

function tlEndGhola(server, id) {
  if (!tlGholas[id]) return
  delete tlGholas[id]
  tlRemove(server, 'tl_ghola_' + id)
}

function tlShowGhola(server, p) {
  const id = String(p.uuid), key = String(p.persistentData.getString('tl_ghola'))
  if (key === '' || tlGholas[id] || duelOf(p) || boutOf(p)) return false
  const spot = duelSpot(p.level, p.x, p.y, p.z, 5, 2)
  if (!spot || frtHolds(server, String(p.level.dimension), spot.x, spot.z)) return false   // dune_fort.js
  const f = tlOfficer(key)
  const en = tlSummon(server, p, f ? 'dune.tleilax.ghola_officer' : 'dune.tleilax.ghola_jamis', tlLook(f), spot, 'tl_ghola_' + id)
  if (!en) return false
  tlGholas[id] = { uuid: String(en.uuid), dim: String(p.level.dimension), x: spot.x, z: spot.z }
  p.tell(TR('tleilax.waits', tlName(key)).color('dark_purple'))
  tlGholaMenu(server, p)
  return true
}

function tlGholaMenu(server, p) {
  dvTellraw(server, p, [dvButton('tleilax.wake', 'red', '/dune_tleilax wake'), '  ',
    dvButton('tleilax.water', 'aqua', '/dune_tleilax water', String(TL.water)), '  ',
    dvButton('tleilax.later', 'gray', '/dune_tleilax later')])
}

// the end of the story of one dead man, whichever way
function tlSettle(p, key) {
  const d = p.persistentData
  d.putBoolean('tl_done_' + key, true)
  d.remove('tl_ghola')
  d.remove('tl_ready')
  if (String(d.getString('tl_dead')) === key) d.remove('tl_dead')
}

function tlChoose(server, p, choice) {
  const id = String(p.uuid), key = String(p.persistentData.getString('tl_ghola'))
  if (key === '' || !tlGholas[id]) { p.tell(TR('tleilax.gone').color('gray')); return }
  const f = tlOfficer(key), house = f || 'fremen'
  if (choice === 'later') {
    tlRetry[id] = server.getTickCount() + 6000
    p.tell(TR('tleilax.will_wait').color('gray'))
    tlEndGhola(server, id)
  } else if (choice === 'water') {
    if (dvCount(p, 'dune:literjon') < TL.water) { p.tell(TR('tleilax.no_water', String(TL.water)).color('red')); return }
    dvTake(p, 'dune:literjon', TL.water)
    tlSettle(p, key)
    tlEndGhola(server, id)
    p.tell(TR('tleilax.shared').color('aqua'))
    addRep(p, 15, 'ghola_water', house)
  } else {
    let blade = !f ? 'dune:lame_crys' : DUNE_CAMPS[f].chiefBlade
    DUELS['ghola_' + key] = { name: f ? 'dune.tleilax.ghola_officer' : 'dune.tleilax.ghola_jamis', color: 'red',
      look: tlLook(f),
      blade: blade, hp: 50, hit: 5, armor: 6, bare: !f, mercy: true, yields: 0.35 }
    if (!duelStart(server, p, 'ghola_' + key, (s, q) => {
      tlSettle(q, key)
      q.give(Item.of(blade))
      q.tell(TR('tleilax.remembers').color('aqua'))
      addRep(q, 10, 'ghola_woken', house)
    })) return
    tlRetry[id] = server.getTickCount() + 600   // lost: he is back half a minute later
    tlEndGhola(server, id)
  }
}

// ---------- events ----------
ServerEvents.tick(e => {
  const server = e.server, t = server.tickCount
  if (t % 200 === 57) tlSweep(server)
  if (t % 100 !== 37) return
  Object.keys(tlDancers).forEach(id => {
    const d = tlDancers[id], p = server.players.find(q => String(q.uuid) === id)
    if (p && p.isAlive() && String(p.level.dimension) === d.dim && Math.hypot(p.x - d.x, p.z - d.z) < 64 && t < d.ends) return
    if (p) p.tell(TR('tleilax.slips').color('gray'))
    tlEndDancer(server, id)
  })
  Object.keys(tlGholas).forEach(id => {
    const g = tlGholas[id], p = server.players.find(q => String(q.uuid) === id)
    if (p && p.isAlive() && String(p.level.dimension) === g.dim && Math.hypot(p.x - g.x, p.z - g.z) < 64) return
    tlEndGhola(server, id)
  })
  server.players.forEach(p => {
    if (!p.isAlive() || p.isSpectator() || p.isCreative() || duelOf(p) || boutOf(p)) return
    const id = String(p.uuid), d = p.persistentData
    if (tlDancers[id] || tlGholas[id] || dvBusy(dvId(p)) || !tlAtPort(p)) return
    if (String(d.getString('tl_ghola')) !== '') {
      if (tlNow(server) >= d.getDouble('tl_ready') && t >= (tlRetry[id] || 0)) tlShowGhola(server, p)
      return
    }
    if (d.getInt('tl_offered') !== tlDay(server) && tlOffer(server, p)) return
    if (getFaction(p) && dvTravelOpen(p) && tlDay(server) >= d.getInt('dune_tl_next') && Math.random() < TL.chance) tlStartDancer(server, p)
  })
})

// figures left by a restart, a reload of the scripts, or an unloaded port
function tlLive(en) {
  let live = false
  if (en.tags.contains(TL_SESSION)) {
    Object.keys(tlDancers).forEach(id => { if (en.tags.contains('tl_dancer_' + id)) live = true })
    Object.keys(tlGholas).forEach(id => { if (en.tags.contains('tl_ghola_' + id) && tlGholas[id].uuid === String(en.uuid)) live = true })
  }
  return live
}
// a figure whose scene ended while its chunk was asleep does not come back beside the next one
EntityEvents.spawned('minecraft:villager', e => {
  if (e.entity.tags.contains('dune_tl') && !tlComing && !tlLive(e.entity)) e.cancel()
})
function tlSweep(server) {
  server.getAllLevels().forEach(level => {
    const old = []
    level.getAllEntities().forEach(en => { if (en.tags.contains('dune_tl') && !tlLive(en)) old.push(en) })
    old.forEach(en => en.discard())
  })
}

PlayerEvents.loggedOut(e => {
  const id = String(e.player.uuid)
  tlEndDancer(e.server, id)
  tlEndGhola(e.server, id)
})

// a face dancer or a ghola never takes a life: the blow that would kill ends the duel instead
EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (!v.isPlayer()) return
  const d = duelOf(v)
  if (!d || !DUELS[d.key].mercy || e.damage < v.health) return
  const server = v.server, id = String(v.uuid)
  server.scheduleInTicks(1, () => duelEnd(server, id, 'off'))
  e.cancel()
})

ItemEvents.entityInteracted(e => {
  const t = e.target
  if (!t.tags.contains('dune_tl')) return
  const p = e.player, server = p.server, id = String(p.uuid)
  if (String(e.hand) === 'MAIN_HAND') {
    if (tlDancers[id] && t.tags.contains(`tl_fig0_${id}`)) { p.tell(TR('tleilax.first').color('yellow')); tlMenu(server, p, 0) }
    else if (tlDancers[id] && t.tags.contains(`tl_fig1_${id}`)) { p.tell(TR('tleilax.second').color('yellow')); tlMenu(server, p, 1) }
    else if (tlGholas[id] && t.tags.contains('tl_ghola_' + id)) tlGholaMenu(server, p)
    else p.tell(TR('tleilax.not_yours').color('gray'))
  }
  e.cancel()
})

// ---------- commands ----------
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = s => s.hasPermission(2)
  // a tick later, so that summons run at once
  const self = fn => c => {
    const p = c.source.player
    if (!p) return 0
    const server = p.server, n = p.username
    server.scheduleInTicks(1, () => { const q = playerNamed(server, n); if (q) fn(server, q) })
    return 1
  }
  const ask = C.literal('ask'), accuse = C.literal('accuse'), dead = C.literal('dead').requires(op)
  ;[0, 1].forEach(i => {
    const one = C.literal(String(i))
    TL_ASKS.forEach(topic => one.then(C.literal(topic).executes(self((server, p) => tlAsk(server, p, i, topic)))))
    ask.then(one)
    accuse.then(C.literal(String(i)).executes(self((server, p) => tlAccuse(server, p, i))))
  })
  const dies = key => self((server, p) => {
    p.persistentData.remove('tl_done_' + key)
    if (key === 'jamis') p.persistentData.remove('tl_dead')
    else p.persistentData.putString('tl_dead', key)
    p.tell(`dead: ${tlDead(p) || 'nobody (Jamis: Fremen who won the Amtal)'}`)
  })
  dead.then(C.literal('jamis').executes(dies('jamis')))
  ;['harkonnen', 'corrino', 'atreides', 'fremen', 'smugglers'].forEach(f => dead.then(C.literal('officer_' + f).executes(dies('officer_' + f))))

  let root = C.literal('dune_tleilax').then(ask).then(accuse).then(dead)
  root = root.then(C.literal('buy').executes(self((server, p) => tlBuy(server, p))))
  ;['wake', 'water', 'later'].forEach(choice => { root = root.then(C.literal(choice).executes(self((server, p) => tlChoose(server, p, choice)))) })
  root = root.then(C.literal('dancer').requires(op).executes(self((server, p) => {
    if (!tlStartDancer(server, p)) p.tell('no room, or already running')
  })))
  root = root.then(C.literal('offer').requires(op).executes(self((server, p) => {
    if (!tlOffer(server, p)) p.tell('nobody to bring back, or a ghola is already paid for')
  })))
  root = root.then(C.literal('ready').requires(op).executes(self((server, p) => {
    const id = String(p.uuid)
    p.persistentData.putDouble('tl_ready', 0)
    delete tlRetry[id]
    if (!tlShowGhola(server, p)) p.tell('no ghola paid for, or no room, or already here')
  })))
  root = root.then(C.literal('reset').requires(op).executes(self((server, p) => {
    const id = String(p.uuid), d = p.persistentData
    tlEndDancer(server, id)
    tlEndGhola(server, id)
    delete tlRetry[id]
    ;['dune_tl_next', 'tl_dead', 'tl_ghola', 'tl_ready', 'tl_offered', 'tl_done_jamis'].forEach(k => d.remove(k))
    TL_HOUSES.forEach(f => d.remove('tl_done_officer_' + f))
    p.tell('Tleilaxu memory cleared')
  })))
  e.register(root)
})
