// The people of the sietch: naib, worm master and water seller.
// The worm master gives the trial of the sandrider: one long ride on Shai-Hulud, without letting go.
// State of the trial, kept on the player (dune_trial): 0 none, 1 accepted, 2 ridden, 3 rewarded.
const TRIAL_BLOCKS = 300
const TRIAL_REP = 10
const TRIAL_QUEST_TASK = '3AC52B1D6173F90E'   // chapter cf_fremen, "Ride Shai-Hulud"

// ---------- placement ----------
// Called when a player comes near markers left by a sietch: the naib stands at the chief's marker, the worm
// master and the water seller take the first two guard markers, villagers take the others. The sietch is
// generated in any orientation, so only the markers tell where to stand. While the chief's marker is still out
// of reach, nothing is placed: the guards alone would use up the places. Returns true once people are placed.
function sietchStaff(server, p) {
  const dim = String(p.level.dimension)
  let chief = null, guards = []
  p.level.getEntities().forEach(en => {
    if (String(en.type) !== 'minecraft:marker') return
    if (en.tags.contains('fremen_chef')) { if (en.distanceToEntity(p) < 48) chief = en }
    else if (en.tags.contains('fremen_g')) guards.push(en)
  })
  if (!chief) return false
  guards = guards.filter(m => m.distanceToEntity(chief) < 64).sort((a, b) => a.distanceToEntity(chief) - b.distanceToEntity(chief))
  const put = (name, m) => {
    server.runCommandSilent(`execute in ${dim} run easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${name}.npc.snbt ${m.x} ${m.y} ${m.z}`)
    if (!p.level.getEntities().find(en => en.tags.contains(`dune_npc_${name}`) && en.distanceToEntity(m) < 3))
      console.error(`[dune] ${name} of the sietch could not be placed`)
  }
  put('fremen_naib', chief)
  guards.forEach((m, i) => {
    if (i < 3) put(['worm_master', 'water_seller', 'sand_watcher'][i], m)
    else server.runCommandSilent(`execute in ${dim} positioned ${m.x} ${m.y} ${m.z} run ${FREM('leatherworker')}`)
    m.discard()
  })
  chief.discard()
  return true
}

// ---------- the ride ----------
// Called by dune_survival.js every 2 ticks for each rider.
function trialRide(p, st) {
  if (st.lastX !== undefined) {
    let d = Math.sqrt((p.x - st.lastX) * (p.x - st.lastX) + (p.z - st.lastZ) * (p.z - st.lastZ))
    if (d < 10) st.dist = (st.dist || 0) + d   // more than that in 2 ticks is a teleport
  }
  st.lastX = p.x
  st.lastZ = p.z
  const waiting = p.persistentData.getInt('dune_trial') === 1
  if (!st.passed && st.dist >= TRIAL_BLOCKS) {
    st.passed = true
    p.server.runCommandSilent(`ftbquests change_progress ${p.username} complete ${TRIAL_QUEST_TASK}`)
    if (waiting) {
      p.persistentData.putInt('dune_trial', 2)
      p.tell(TR('sietch.passed').color('gold'))
      musicMoment(p, 'victory')
      p.server.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:ui.toast.challenge_complete player @s ~ ~ ~ 0.8 1`)
    }
  } else if (waiting && st.t % 10 == 0) {
    p.setStatusMessage(TR('sietch.progress', String(Math.floor(st.dist || 0)), String(TRIAL_BLOCKS)).color('gold'))
  }
}
function trialRideEnd(p, st) {
  if (st.passed || p.persistentData.getInt('dune_trial') !== 1) return
  p.tell(TR('sietch.failed', String(Math.floor(st.dist || 0)), String(TRIAL_BLOCKS)).color('gray'))
}

// ---------- talk ----------
function sietchSays(p, who, text) {
  const other = typeof vilSpeaker == 'function' ? vilSpeaker(p, who) : null   // dune_villages.js: the naib is not always the naib
  const name = typeof memKey == 'function' ? memKey(memEra(p.server), who) : 'entity.dune.npc_' + who   // dune_memory.js: the dead
  p.tell((other || Text.translate(name)).color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
  npcVoice(p, who, text)
}
function naibTalk(p) {
  if (typeof vilGreet == 'function') vilGreet(p)   // dune_villages.js: each sietch has its own naib
  const key = p.persistentData.getInt('dune_trial') === 3 ? 'naib_rider' : getRep(p, 'fremen') >= TRIAL_REP ? 'naib_known' : 'naib_stranger'
  sietchSays(p, 'fremen_naib', TR('sietch.' + key))
  if (key != 'naib_stranger') templeTold(p)   // dune_temple.js
  agonyOffer(p)   // dune_agony.js
  if (sietchGuest(p) && getRep(p, 'fremen') >= SIETCH_ROOMS.workshop) dvTellraw(p.server, p, [dvButton('sietch.rooms_button', 'gold', '/dune_sietch rooms')])
  sroomTalk(p)   // dune_sietchrooms.js: the common cistern
  if (typeof vilTalk == 'function') vilTalk(p)   // dune_villages.js
  if (typeof hlmTalk == 'function') hlmTalk(p, 'fremen_naib')   // dune_hlm.js: a krys, or a blade in hand
}
function masterTalk(server, p) {
  const state = p.persistentData.getInt('dune_trial'), rep = getRep(p, 'fremen')
  if (state === 3) { sietchSays(p, 'worm_master', TR('sietch.master_done')); return }
  if (state === 2) {
    p.persistentData.putInt('dune_trial', 3)   // first, so that two quick clicks give one reward
    p.give(Item.of('dunemm:crysknife'))
    sietchSays(p, 'worm_master', TR('sietch.master_reward'))
    server.runCommandSilent(`title ${p.username} title ${TJ('sietch.title', 'gold')}`)
    addRep(p, 10, 'trial', 'fremen')
    return
  }
  if (state === 1) { sietchSays(p, 'worm_master', TR('sietch.master_wait', String(TRIAL_BLOCKS))); return }
  if (rep < TRIAL_REP) { sietchSays(p, 'worm_master', TR('sietch.master_refuse', String(TRIAL_REP), String(rep))); return }
  sietchSays(p, 'worm_master', TR('sietch.master_offer', String(TRIAL_BLOCKS)))
  dvTellraw(server, p, [dvButton('sietch.master_button', 'gold', '/dune_trial')])
}
function acceptTrial(server, p) {
  const master = p.level.getEntities().find(en => en.tags.contains('dune_npc_worm_master') && en.distanceToSqr(p) < 64)
  if (!master) { p.tell(TR('sietch.too_far').color('gray')); return }
  if (p.persistentData.getInt('dune_trial') !== 0 || getRep(p, 'fremen') < TRIAL_REP) { masterTalk(server, p); return }
  p.persistentData.putInt('dune_trial', 1)
  p.give(Item.of('dune:maker_hook'))
  p.give(Item.of('dune_worms:thumper'))
  sietchSays(p, 'worm_master', TR('sietch.master_accept'))
}

// ---------- the rooms of the sietch ----------
// Opened by Fremen reputation, asked from the naib: the workshop mends, the water store, the garden and the quarters
// give once per game day.
const SIETCH_ROOMS = { workshop: 10, water: 25, garden: 35, quarters: 50 }
const SIETCH_MEND = 8   // spice for one repair
const sietchGuest = p => getFaction(p) != 'harkonnen' && getFaction(p) != 'corrino'
function sietchRooms(s, p) {
  if (!sietchGuest(p)) return
  if (!smugNear(p, 'fremen_naib')) { p.tell(TR('sietch.too_far').color('gray')); return }
  const rep = getRep(p, 'fremen')
  p.tell(TR('sietch.rooms').color('gold'))
  Object.keys(SIETCH_ROOMS).forEach(room => {
    if (rep >= SIETCH_ROOMS[room]) dvTellraw(s, p, ['  ', dvButton('sietch.room.' + room, 'yellow', '/dune_sietch ' + room, String(sroomPerks(s).mend))])
    else p.tell(Text.of('  ').append(TR('sietch.room_locked', TR('sietch.room.' + room, String(sroomPerks(s).mend)), String(SIETCH_ROOMS[room]), String(rep)).color('dark_gray')))
  })
  if (typeof wkdFitButton == 'function') wkdFitButton(s, p)   // the stillsuit fitting (dune_wikidesert.js)
}
function sietchRoom(s, p, room) {
  if (!sietchGuest(p)) return
  if (!smugNear(p, 'fremen_naib')) { p.tell(TR('sietch.too_far').color('gray')); return }
  if (getRep(p, 'fremen') < SIETCH_ROOMS[room]) return sietchRooms(s, p)
  if (room == 'workshop') {
    let held = p.mainHandItem
    let cost = sroomPerks(s).mend   // cheaper once the cistern has opened the workshop
    if (held.isEmpty() || !held.isDamaged()) { p.tell(TR('sietch.mend_nothing', String(cost)).color('gray')); return }
    if (dvCount(p, 'dunemm:spice') < cost) { p.tell(TR('sietch.mend_poor', String(cost)).color('gray')); return }
    dvTake(p, 'dunemm:spice', cost)
    held.setDamageValue(0)
    p.tell(TR('sietch.mended').color('green'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.anvil.use', 'player', 0.6, 1.3)
    return
  }
  const day = Math.floor(Number(s.overworld().time) / 24000) + 1, key = 'sietch_day_' + room
  // the bed is kept at every visit, the gifts only once a day
  if (room == 'quarters') s.runCommandSilent(`execute in ${p.level.dimension} run spawnpoint ${p.username} ${Math.floor(p.x)} ${Math.floor(p.y)} ${Math.floor(p.z)}`)
  if (p.persistentData.getInt(key) === day) { p.tell(TR('sietch.tomorrow').color('gray')); return }
  p.persistentData.putInt(key, day)
  const perks = sroomPerks(s)   // what the tribe keeps and plants in its cistern (dune_sietchrooms.js)
  if (room == 'water') p.give(Item.of('dune:literjon', perks.water))
  if (room == 'garden') { p.give(Item.of('dunemm:mesquite_sapling', perks.saplings)); p.give(Item.of('minecraft:apple', perks.apples)); p.give(Item.of('dune:wkd_grass', 4)); p.give(Item.of('dune:wkd_shoot')) }
  if (room == 'quarters') { p.heal(p.getMaxHealth()); p.potionEffects.add('minecraft:regeneration', 600, 0, false, false) }
  p.tell(TR('sietch.got.' + room, String(perks.water)).color('green'))
}

// ---------- the war dress ----------
// The dress of the fighters who went off world is a proof of service: no recipe, no loot. The naib gives it once
// to a sworn Fremen honoured after a won war (warHonour, dune_war.js), then sells back the pieces that were lost.
const DRESS_PIECES = ['helmet', 'chestplate', 'leggings', 'boots']
const DRESS_SHEETS = 4, DRESS_SPICE = 16
// a new cycle clears the honour, not the dress already given
const dressOwed = p => getFaction(p) == 'fremen' && (p.persistentData.getInt('war_honoured_fremen') > 0 || p.persistentData.getInt('war_dress') > 0)
const dressId = piece => 'dune:fremen_war_' + piece
function dressTalk(p) {
  if (!dressOwed(p)) return false
  if (p.persistentData.getInt('war_dress') == 0) {
    p.persistentData.putInt('war_dress', 1)   // first, so that two quick clicks give one dress
    sietchSays(p, 'fremen_naib', TR('sietch.dress_gift'))
    DRESS_PIECES.forEach(piece => p.give(Item.of(dressId(piece))))
    return true
  }
  const lost = DRESS_PIECES.filter(piece => p.inventory.countItem(dressId(piece)) == 0)
  if (!lost.length) return false
  sietchSays(p, 'fremen_naib', TR('sietch.dress_lost', String(DRESS_SHEETS), String(DRESS_SPICE)))
  lost.forEach(piece => dvTellraw(p.server, p, [dvButton('sietch.dress_button', 'gold', '/dune_dress ' + piece,
    { translate: String(Item.of(dressId(piece)).getDescriptionId()) })]))
  return false   // a lost piece must not silence the rest of what the naib has to say
}
function dressBuy(p, piece) {
  if (!dressOwed(p) || p.persistentData.getInt('war_dress') == 0) return
  if (!p.level.getEntities().find(en => en.tags.contains('dune_npc_fremen_naib') && en.distanceToSqr(p) < 64)) { p.tell(TR('sietch.dress_far').color('gray')); return }
  if (p.inventory.countItem(dressId(piece)) > 0) return   // an old button clicked twice
  if (p.inventory.countItem('dune:plasteel_sheet') < DRESS_SHEETS || p.inventory.countItem('dunemm:spice') < DRESS_SPICE) {
    p.tell(TR('sietch.dress_poor', String(DRESS_SHEETS), String(DRESS_SPICE)).color('red'))
    return
  }
  p.server.runCommandSilent(`clear ${p.username} dune:plasteel_sheet ${DRESS_SHEETS}`)
  p.server.runCommandSilent(`clear ${p.username} dunemm:spice ${DRESS_SPICE}`)
  p.give(Item.of(dressId(piece)))
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || String(e.hand) !== 'MAIN_HAND') return
  if (e.target.tags.contains('dune_npc_fremen_naib')) { if (!dressTalk(p)) naibTalk(p) }
  else if (e.target.tags.contains('dune_npc_worm_master')) masterTalk(e.server, p)
})

// /dune_dress <piece>: buy back a lost piece of the war dress, next to the naib
// /dune_trial: accept the trial, next to the worm master. Operators: /dune_trial reset <player>
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  let dress = C.literal('dune_dress')
  DRESS_PIECES.forEach(piece => {
    dress = dress.then(C.literal(piece).executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.server.scheduleInTicks(1, () => dressBuy(p, piece))
      return 1
    }))
  })
  e.register(dress)
  let rooms = C.literal('dune_sietch').then(C.literal('rooms').executes(c => {
    const p = c.source.player, s = c.source.server
    s.scheduleInTicks(1, () => sietchRooms(s, p))
    return 1
  }))
  Object.keys(SIETCH_ROOMS).forEach(room => {
    rooms = rooms.then(C.literal(room).executes(c => {
      const p = c.source.player, s = c.source.server
      s.scheduleInTicks(1, () => sietchRoom(s, p, room))
      return 1
    }))
  })
  e.register(rooms)
  e.register(C.literal('dune_trial')
    .executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.server.scheduleInTicks(1, () => acceptTrial(p.server, p))
      return 1
    })
    .then(C.literal('reset').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      A.PLAYER.getResult(c, 'player').persistentData.putInt('dune_trial', 0)
      return 1
    }))))
})
