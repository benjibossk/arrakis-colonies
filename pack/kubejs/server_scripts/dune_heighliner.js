// Aboard the Heighliner (#245): a paid passage can be made in the ship's hold instead of jumping straight to port.
// The player turns it on from the Guild's menu (dune_voyages.js). The crossing lasts HL_SECONDS: a porthole where the
// destination grows, the Navigator in the tank, envoys of the Houses under the Guild's truce, then the usual arrival.
// The hold is a void dimension of its own (data/dune/dimension/heighliner.json), so it can never meet a player's build;
// one bay per destination, placed once from data/dune/structure/block_heighliner.nbt.
// A player's crossing is kept in persistentData (dune_hold, dune_hold_left): a disconnection or a restart resumes it,
// and anything unexpected (death, a player in the hold with no crossing) ends at a spaceport.
// One more bay, 'oath', is where a new player waits and chooses a House before seeing any world (hlOath). Its passengers
// carry dune_hold_oath instead of dune_hold, and only leave with their House's ship (landMove, homeArrive).
const HL_DIM = 'dune:heighliner'
const HL_SECONDS = 90
const HL_Y = 96            // structure origin height; the hall floor is 8 above it
const HL_SPACING = 400     // blocks between two bays
const HL_VERSION = 2       // raise to rebuild every bay
const HL_FINE = 20         // Solari for striking anyone under the truce
const HL_SPICE = 8         // the Navigator's price
const HL_TRADE = 30        // Solari for secrets
// what each world is seen as: its ground, its patches (dunes, seas, clouds), its night side
const HL_PLANET_BLOCK = {
  arrakis: ['orange_terracotta', 'yellow_terracotta', 'brown_terracotta'], caladan: ['light_blue_concrete', 'white_concrete', 'blue_concrete'],
  giedi: ['gray_concrete', 'light_gray_concrete', 'black_concrete'], kaitain: ['yellow_concrete', 'white_concrete', 'orange_terracotta'],
  salusa: ['brown_concrete', 'red_terracotta', 'brown_terracotta'], wallach: ['light_gray_concrete', 'white_concrete', 'gray_concrete'],
  enfeil: ['lime_terracotta', 'light_blue_concrete', 'green_terracotta'] }
HL_PLANET_BLOCK.oath = HL_PLANET_BLOCK.arrakis
const HL_OATH_RADIUS = 10  // Arrakis, already close, for those who choose their House
const HL_SKY = -60         // z of the stars, far behind the planet
// envoys: preset, House, x and z inside the bay, yaw
const HL_ENVOYS = [
  { npc: 'atreides_officer', house: 'atreides', x: 19.5, z: 42.5, yaw: -90 },
  { npc: 'harkonnen_officer', house: 'harkonnen', x: 33.5, z: 42.5, yaw: 90 },
  { npc: 'sardaukar_bashar', house: 'corrino', x: 26.5, z: 50.5, yaw: 180 },
  { npc: 'smuggler_contact', house: 'smugglers', x: 20.5, z: 48.5, yaw: -135 },
  { npc: 'sister_b', house: 'bene_gesserit', x: 32.5, z: 48.5, yaw: 135 }
]

const hlSeen = {}    // uuid -> seconds aboard since this session started (entities need a moment to load)
const hlRadius = {}  // bay -> planet radius last drawn

// the bay of the oath is not a destination: indexOf gives -1, one bay before the first
const hlBayX = key => Object.keys(DV_PLANETS).indexOf(key) * HL_SPACING
const hlAboard = p => String(p.persistentData.getString('dune_hold'))
const hlWaiting = p => p.persistentData.getBoolean('dune_hold_oath') // chooses a House, or waits for its ship
const hlInHold = ent => String(ent.level.dimension) === HL_DIM
const hlDay = server => Math.floor(Number(server.overworld().time) / 24000) + 1
// 0 to 1, always the same for the same numbers
const hlHash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
const hlRun = (server, command) => server.runCommandSilent(`execute in ${HL_DIM} run ${command}`)

// ---------- the bay ----------
function hlLoad(lvl, x0, z0, x1, z1) {
  for (let cx = x0 >> 4; cx <= x1 >> 4; cx++) {
    for (let cz = z0 >> 4; cz <= z1 >> 4; cz++) lvl.getChunk(cx, cz)
  }
}

// Places the ship once; false when it could not be done (the passenger then goes straight to port)
function hlBuild(server, key) {
  const lvl = server.getLevel(HL_DIM)
  if (!lvl) { console.error('[dune] no hold dimension'); return false }
  const ox = hlBayX(key), flag = 'dune_hold_built_' + key
  const check = () => String(lvl.getBlock(ox + 26, HL_Y + 8, 30).id) === 'minecraft:polished_deepslate'
  const area = `${ox} -35 ${ox + 52} 91`
  hlRun(server, `forceload add ${area}`)
  server.scheduleInTicks(200, () => hlRun(server, `forceload remove ${area}`))
  hlLoad(lvl, ox, -35, ox + 52, 91)
  if (server.persistentData.getInt(flag) === HL_VERSION && check()) return true
  // the creature of the tank and its marker go before the bay is laid again (those not yet loaded: dune_tank_creature.js keeps one of each)
  let bay = `x=${ox},y=${HL_Y},z=-35,dx=52,dy=45,dz=126`
  hlRun(server, `kill @e[type=item_display,tag=nav_part,${bay}]`)
  hlRun(server, `kill @e[type=marker,tag=nav_tank,${bay}]`)
  hlRun(server, `place template dune:block_heighliner ${ox} ${HL_Y} 0`)
  if (!check()) { console.error(`[dune] the hold of ${key} could not be placed`); return false }
  // the mouth of the hall is the porthole: a pane nobody can cross
  hlRun(server, `fill ${ox} ${HL_Y + 9} 9 ${ox + 52} ${HL_Y + 35} 9 barrier replace air`)
  hlLoad(lvl, ox - 40, HL_SKY, ox + 92, HL_SKY)
  for (let i = 0; i < 110; i++) {
    lvl.getBlock(ox - 40 + Math.floor(hlHash(i, 1) * 132), HL_Y - 14 + Math.floor(hlHash(i, 2) * 90), HL_SKY).set('minecraft:sea_lantern')
  }
  delete hlRadius[key]
  server.persistentData.putInt(flag, HL_VERSION)
  return true
}

// The destination seen through the porthole: a disc that grows as the closest passenger nears it
function hlPlanet(server, key, radius) {
  if (hlRadius[key] === radius) return
  const lvl = server.getLevel(HL_DIM), x = hlBayX(key) + 26, y = HL_Y + 21
  hlLoad(lvl, x - 12, -20, x + 12, -20)
  hlRun(server, `fill ${x - 12} ${y - 12} -20 ${x + 12} ${y + 12} -20 air`)
  for (let dy = -radius; dy <= radius; dy++) {
    var w = Math.floor(Math.sqrt(radius * radius + radius - dy * dy))
    for (let dx = -w; dx <= w; dx++) {
      // the lit side is up and to the left; the patches are long and follow the turn of the world
      var night = dx - dy > radius * 0.75
      var patch = hlHash(Math.floor((dx + dy * 0.4) / 4), Math.floor(dy / 2)) > 0.7
      lvl.getBlock(x + dx, y + dy, -20).set('minecraft:' + HL_PLANET_BLOCK[key][night ? 2 : patch ? 1 : 0])
    }
  }
  hlRadius[key] = radius
}

function hlSpawnPoint(server, p, key) {
  hlRun(server, `tp ${p.username} ${hlBayX(key) + 26.5} ${HL_Y + 9} 30.5 180 0`)
}

// ---------- a new player ----------
// True when the player now waits in the bay of the oath
function hlOath(server, p) {
  if (!hlBuild(server, 'oath')) return false
  playNote(server, 'oath|waits_in_the_hold') // dune_playlog.js
  p.persistentData.putBoolean('dune_hold_oath', true)
  hlSeen[String(p.uuid)] = 0
  hlSpawnPoint(server, p, 'oath')
  hlRun(server, `spawnpoint ${p.username} ${hlBayX('oath') + 26} ${HL_Y + 9} 30`)
  return true
}
function hlOutside(p, key) {
  const x = p.x - hlBayX(key)
  return p.y < HL_Y + 2 || p.y > HL_Y + 45 || x < -2 || x > 55 || p.z < 9 || p.z > 92
}

// ---------- boarding and arriving ----------
// Called by dvDepart once the fare is paid. True when the passenger is now in the hold.
function hlBoard(server, p, key) {
  if (!p.persistentData.getBoolean('dune_hold_on') || !hlBuild(server, key)) {
    if (p.persistentData.getBoolean('dune_hold_on')) p.tell(TR('heighliner.failed').color('yellow'))
    return false
  }
  const d = p.persistentData, n = p.username
  d.putString('dune_hold', key)
  d.putInt('dune_hold_left', HL_SECONDS)
  d.putBoolean('dune_hold_fined', false)
  d.putBoolean('dune_hold_vision', false)
  hlSeen[String(p.uuid)] = 0
  if (p.isPassenger()) server.runCommandSilent(`ride ${n} dismount`)
  hlSpawnPoint(server, p, key)
  server.runCommandSilent(`title ${n} title ${TJ('heighliner.title', 'gold')}`)
  server.runCommandSilent(`title ${n} subtitle ${TJ('heighliner.subtitle', 'yellow', TO('voyage.dest.' + key))}`)
  p.tell(TR('heighliner.welcome').color('gray'))
  dvTellraw(server, p, [dvButton('heighliner.leave_button', 'aqua', '/dune_heighliner leave')])
  return true
}

// Ends the crossing at the destination (or Arrakis). If neither port can be reached, it is tried again shortly.
function hlArrive(server, p) {
  const d = p.persistentData
  let key = hlAboard(p)
  if (!DV_PLANETS[key]) key = 'arrakis'
  if (!dvSend(server, p, key) && !(key !== 'arrakis' && dvSend(server, p, 'arrakis'))) {
    d.putString('dune_hold', key)
    d.putInt('dune_hold_left', 10)
    return
  }
  d.remove('dune_hold')
  d.remove('dune_hold_left')
  if (d.getBoolean('dune_hold_vision')) {
    d.putBoolean('dune_hold_vision', false)
    var n = p.username
    server.scheduleInTicks(20, () => ['resistance', 'speed', 'night_vision'].forEach(fx =>
      server.runCommandSilent(`effect give ${n} minecraft:${fx} 600 0 true`)))
  }
}

// ---------- every second ----------
function hlEnvoys(server, key) {
  const lvl = server.getLevel(HL_DIM), ox = hlBayX(key)
  const here = lvl.getEntities().filter(en => en.tags.contains('dune_envoy') && en.x >= ox && en.x < ox + 60)
  HL_ENVOYS.forEach(w => {
    const tag = 'dune_env_' + w.house
    const found = []
    here.forEach(en => { if (en.tags.contains(tag)) found.push(en) })
    if (found.length > 0) { found.slice(1).forEach(en => en.discard()); return }
    const run = c => server.runCommandSilent(`execute in ${HL_DIM} positioned ${ox + w.x} ${HL_Y + 9} ${w.z} run ${c}`)
    const sel = `@e[type=easy_npc:humanoid,tag=dune_npc_${w.npc},distance=..3,limit=1,sort=nearest]`
    run(`easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${w.npc}.npc.snbt ~ ~ ~`)
    run(`tp ${sel} ~ ~ ~ ${w.yaw} 0`)
    // without its story tag it opens no story dialog
    run(`tag ${sel} add dune_envoy`)
    run(`tag ${sel} add ${tag}`)
    run(`tag @e[type=easy_npc:humanoid,tag=${tag},distance=..3] remove dune_npc_${w.npc}`)
    // Open to blows, so that one reaches the truce (which cancels it): EasyNPC lets no player strike its people
    // unless told to, and the import would overwrite this within the same tick.
    server.scheduleInTicks(10, () =>
      run(`data merge entity @e[type=easy_npc:humanoid,tag=${tag},distance=..4,limit=1] {Invulnerable:0b,EntityAttribute:{IsAttackableByPlayers:1b}}`))
  })
}

ServerEvents.tick(e => {
  const server = e.server
  if (server.tickCount % 20 !== 11) return
  const nearest = {}, envoys = {}
  server.players.forEach(p => {
    if (!p.isAlive()) return
    const key = hlAboard(p), inside = hlInHold(p), id = String(p.uuid)
    if (hlWaiting(p)) {
      if (!inside) { // taken elsewhere by an operator; from the overworld, dune_immersion.js brings them back
        if (String(p.level.dimension) !== 'minecraft:overworld') p.persistentData.remove('dune_hold_oath')
        return
      }
      hlSeen[id] = (hlSeen[id] || 0) + 1
      if (hlOutside(p, 'oath')) hlSpawnPoint(server, p, 'oath')
      if (getFaction(p) !== '') server.runCommandSilent(`title ${p.username} actionbar ${TJ('landing.wait', 'gray')}`)
      nearest.oath = 0
      if (hlSeen[id] >= 5) envoys.oath = true
      return
    }
    if (key === '') {
      if (inside && !p.isCreative() && !p.isSpectator()) hlArrive(server, p)
      return
    }
    // taken out of the hold by something else (an operator, a respawn): the crossing is over
    if (!inside) { p.persistentData.remove('dune_hold'); p.persistentData.remove('dune_hold_left'); return }
    const left = p.persistentData.getInt('dune_hold_left') - 1
    if (!DV_PLANETS[key] || left <= 0) return hlArrive(server, p)
    p.persistentData.putInt('dune_hold_left', left)
    hlSeen[id] = (hlSeen[id] || 0) + 1
    if (hlOutside(p, key)) hlSpawnPoint(server, p, key)
    server.runCommandSilent(`title ${p.username} actionbar ${TJ('heighliner.countdown', 'gray', TO('voyage.dest.' + key), left)}`)
    nearest[key] = Math.min(nearest[key] === undefined ? HL_SECONDS : nearest[key], left)
    if (hlSeen[id] >= 5) envoys[key] = true
  })
  Object.keys(nearest).forEach(key => hlPlanet(server, key, key === 'oath' ? HL_OATH_RADIUS : 3 + Math.floor(9 * (HL_SECONDS - nearest[key]) / HL_SECONDS)))
  Object.keys(envoys).forEach(key => hlEnvoys(server, key))
})

PlayerEvents.loggedIn(e => { hlSeen[String(e.player.uuid)] = 0 })

// ---------- the truce ----------
function hlFine(server, p) {
  if (p.persistentData.getBoolean('dune_hold_fined')) return
  p.persistentData.putBoolean('dune_hold_fined', true)
  const paid = Math.min(HL_FINE, dvCount(p, DV_MONEY.solari))
  if (paid > 0) { dvTake(p, DV_MONEY.solari, paid, 'heighliner'); p.tell(TR('heighliner.fine', paid).color('red')) }
  else p.tell(TR('heighliner.fine_broke').color('red'))
}

EntityEvents.beforeHurt(e => {
  const v = e.entity
  if (!hlInHold(v)) return
  if (!v.isPlayer() && !v.tags.contains('dune_envoy')) return
  const by = e.source.actual
  if (by && by.isPlayer() && String(by.uuid) !== String(v.uuid) && !hlWaiting(by)) hlFine(v.server, by)
  e.cancel()
})

// nobody dies aboard: whoever should have is healed and put ashore, with everything they carry
EntityEvents.death('minecraft:player', e => {
  const p = e.entity
  if (!hlInHold(p)) return
  const server = p.server, n = p.username
  p.setHealth(p.getMaxHealth())
  server.scheduleInTicks(1, () => { const q = playerNamed(server, n); if (q) hlWaiting(q) ? hlSpawnPoint(server, q, 'oath') : hlArrive(server, q) })
  e.cancel()
})

const hlKeep = e => { if (e.player && hlInHold(e.player) && !e.player.isCreative()) e.cancel() }
BlockEvents.broken(hlKeep)
BlockEvents.placed(hlKeep)
;['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket'].forEach(id => ItemEvents.rightClicked(id, hlKeep))

BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !hlInHold(p)) return
  const id = String(e.block.id), key = hlAboard(p)
  if (id === 'minecraft:orange_stained_glass' && String(e.hand) === 'MAIN_HAND' && key !== '' &&
      Math.abs(e.block.x - (hlBayX(key) + 26)) <= 10 && e.block.z >= 70) {
    p.tell(TR('heighliner.nav.menu', HL_SPICE).color('gold'))
    dvTellraw(p.server, p, [dvButton('heighliner.nav.button', 'gold', '/dune_heighliner offer')])
  }
  if (!p.isCreative() && id.indexOf('seat') < 0) e.cancel()
})

ItemEvents.entityInteracted(e => {
  const t = e.target
  if (!t.tags.contains('dune_envoy')) return
  const p = e.player, server = p.server
  if (String(e.hand) === 'MAIN_HAND') {
    var house = ''
    HL_ENVOYS.forEach(w => { if (t.tags.contains('dune_env_' + w.house)) house = w.house })
    if (house !== '' && hlWaiting(p)) {
      if (undecided(p)) { // dune_welcome.js: the choice opens again
        p.tell(TR('welcome.envoy', TR('faction.' + house)).color('yellow'))
        OathScreens.done(p)
        OathScreens.ask(p)
      } else p.tell(TR('landing.wait').color('gray')) // sworn, the ship is getting ready
    } else if (house !== '') {
      if (getFaction(p) === house) p.tell(TR('heighliner.own_house').color('gray'))
      else {
        p.tell(TR('heighliner.envoy', TR('faction.' + house)).color('yellow'))
        dvTellraw(server, p, [dvButton('heighliner.envoy.trade', 'green', `/dune_heighliner trade ${house}`, HL_TRADE), '  ',
          dvButton('heighliner.envoy.toast', 'aqua', `/dune_heighliner toast ${house}`)])
      }
    }
  }
  e.cancel()
})

// ---------- choices ----------
function hlDeal(server, p, house, what) {
  if (hlAboard(p) === '' || !hlInHold(p)) { p.tell(TR('heighliner.not_aboard').color('red')); return }
  const mine = getFaction(p), d = p.persistentData
  if (mine === house) { p.tell(TR('heighliner.own_house').color('gray')); return }
  if (d.getInt('dune_hold_deal') === hlDay(server)) { p.tell(TR('heighliner.deal_used').color('gray')); return }
  if (what === 'trade') {
    p.give(Item.of(DV_MONEY.solari, HL_TRADE))
    ledNote(p, 'heighliner', HL_TRADE)
    p.tell(TR('heighliner.trade_done').color('gold'))
    addRep(p, 10, 'traded_secrets', house)
    if (mine) server.scheduleInTicks(40, () => addRep(p, -5, 'traded_secrets', mine))
  } else {
    if (dvCount(p, 'dune:literjon') < 1) { p.tell(TR('heighliner.no_water').color('red')); return }
    dvTake(p, 'dune:literjon', 1)
    p.tell(TR('heighliner.toast_done').color('aqua'))
    addRep(p, 3, 'truce_toast', house)
  }
  d.putInt('dune_hold_deal', hlDay(server))
}

function hlOffer(server, p) {
  if (hlAboard(p) === '' || !hlInHold(p)) { p.tell(TR('heighliner.not_aboard').color('red')); return }
  const d = p.persistentData
  if (d.getInt('dune_hold_nav') === hlDay(server)) { p.tell(TR('heighliner.nav.used').color('gray')); return }
  if (dvCount(p, 'dunemm:spice') < HL_SPICE) { p.tell(TR('heighliner.nav.no_spice', HL_SPICE).color('red')); return }
  dvTake(p, 'dunemm:spice', HL_SPICE, 'heighliner')
  d.putInt('dune_hold_nav', hlDay(server))
  d.putBoolean('dune_hold_vision', true)
  p.tell(TR('heighliner.nav.done').color('light_purple'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.beacon.power_select', 'ambient', 1, 0.6)
}

// the line added to the Guild's menu (dune_voyages.js)
function hlMenuLine(server, p) {
  const on = p.persistentData.getBoolean('dune_hold_on')
  dvTellraw(server, p, [dvButton(on ? 'heighliner.toggle_on' : 'heighliner.toggle_off', on ? 'light_purple' : 'gray', '/dune_heighliner toggle')])
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = s => s.hasPermission(2)
  // a tick later, so that teleports and builds run at once and in order
  const self = fn => c => {
    const p = c.source.player
    if (!p) return 0
    const server = p.server, n = p.username
    server.scheduleInTicks(1, () => { const q = playerNamed(server, n); if (q) fn(server, q) })
    return 1
  }
  const trade = C.literal('trade'), toast = C.literal('toast')
  HL_ENVOYS.forEach(w => {
    trade.then(C.literal(w.house).executes(self((server, p) => hlDeal(server, p, w.house, 'trade'))))
    toast.then(C.literal(w.house).executes(self((server, p) => hlDeal(server, p, w.house, 'toast'))))
  })
  const go = C.literal('go').requires(op), build = C.literal('build').requires(op)
  Object.keys(DV_PLANETS).forEach(key => {
    go.then(C.literal(key).executes(self((server, p) => {
      const was = p.persistentData.getBoolean('dune_hold_on')
      p.persistentData.putBoolean('dune_hold_on', true)
      hlBoard(server, p, key)
      p.persistentData.putBoolean('dune_hold_on', was)
    })))
    build.then(C.literal(key).executes(self((server, p) => {
      server.persistentData.remove('dune_hold_built_' + key)
      p.tell(`hold ${key}: ${hlBuild(server, key) ? 'built' : 'failed'} at x=${hlBayX(key)}`)
    })))
  })

  e.register(C.literal('dune_heighliner')
    .then(C.literal('reset').requires(op).executes(self((server, p) => {
      ;['dune_hold_deal', 'dune_hold_nav', 'dune_hold_fined'].forEach(k => p.persistentData.remove(k))
      p.tell('heighliner: a new day')
    })))
    .then(C.literal('toggle').executes(self((server, p) => {
      const on = !p.persistentData.getBoolean('dune_hold_on')
      p.persistentData.putBoolean('dune_hold_on', on)
      p.tell(TR(on ? 'heighliner.hint_on' : 'heighliner.hint_off').color('gray'))
    })))
    .then(C.literal('leave').executes(self((server, p) => {
      if (hlAboard(p) === '') p.tell(TR('heighliner.not_aboard').color('red'))
      else hlArrive(server, p)
    })))
    .then(C.literal('offer').executes(self((server, p) => hlOffer(server, p))))
    .then(trade).then(toast).then(go).then(build)
    // test helper: /dune_heighliner left <seconds> sets the time left in the crossing
    .then(C.literal('left').requires(op).then(C.argument('seconds', A.INTEGER.create(e)).executes(c => {
      const p = c.source.player
      if (!p) return 0
      p.persistentData.putInt('dune_hold_left', A.INTEGER.getResult(c, 'seconds'))
      return 1
    }))))
})
