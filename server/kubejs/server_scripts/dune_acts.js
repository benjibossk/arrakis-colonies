// The scenes of the stories, told after the books (docs/VISION.md, "One last act per House"): the people of the
// story, the night Arrakeen falls, the Amtal, and one last act per House. The date is 10191, just after the fall.
// A last act opens when the House trusts the player (quest war_trusted) and its gauge in the war reaches ACT_GAUGE.
// It also needs the three acts of the path of the House (dune_paths.js).
// Winning it is the triumph of the House in the war (dune_war.js). Everything here is kept in memory only: a
// restart, a disconnection or a death ends the scene, and it can always be asked again.
const ACT_GAUGE = 60
const ACT_SESSION = 'act_s' + Math.floor(Math.random() * 1e9) // a fighter without it was left by a restart
const ACT_HOLD = 32            // blocks from the place to defend
const ACT_NEAR = 48            // blocks: players of the same House who share a victory
const ACT_AWAY = 10            // seconds allowed outside
const ACT_PAUSE = 6            // seconds between two waves
const ACT_LONG = 100           // seconds before a wave that hides stops holding the next one back

// ---------- the people of the story ----------
// Each one stands beside somebody who is already in the world, so that existing worlds get them too
const ACT_PEOPLE = {
  gurney: { by: 'smuggler_boss', dim: 'dune:arrakis' },
  rabban: { by: 'harkonnen_officer', dim: 'dune:arrakis' },
  baron: { by: 'harkonnen_officer', dim: 'dune:giedi_prime' },
  feyd: { by: 'harkonnen_officer', dim: 'dune:giedi_prime' },
  fenring: { by: 'sardaukar_bashar', dim: 'dune:kaitain' },
  jamis: { by: 'fremen_naib', dim: 'dune:arrakis' },
  mentat_master: { by: 'choam_factor', dim: 'dune:arrakis' } // the Mentat school (dune_schools.js)
}
function actPeople(s) {
  const era = memEra(s)   // dune_memory.js: who is dead in this era, and for whom he stays
  s.players.forEach(p => {
    const dim = String(p.level.dimension), here = Object.keys(ACT_PEOPLE).filter(w => ACT_PEOPLE[w].dim == dim)
    const crowd = memPass(s, p.level.getEntities().filter(en => String(en.type) == 'easy_npc:humanoid' && en.distanceToSqr(p) < 64 * 64), era)
    memSeats(s, p, era)
    here.forEach(w => {
      const by = crowd.find(en => en.tags.contains('dune_npc_' + ACT_PEOPLE[w].by) && en.distanceToSqr(p) < 24 * 24)
      if (!by || crowd.some(en => en.tags.contains('dune_npc_' + w) && en.distanceToSqr(by) < 32 * 32)) return
      const state = memState(era, w, memNear(s.players, by))
      if (state == 'gone') return
      const at = actBeside(p.level, by, crowd)
      if (!at) return
      const run = c => s.runCommandSilent(`execute in ${dim} positioned ${at.x} ${at.y} ${at.z} run ${c}`)
      run(`easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/${w}.npc.snbt ~ ~ ~`)
      run(`tp @e[type=easy_npc:humanoid,tag=dune_npc_${w},distance=..3,limit=1,sort=nearest] ~ ~ ~ ${yawOf(by).toFixed(1)} 0`)
      const made = p.level.getEntities().find(en => en.tags.contains('dune_npc_' + w) && en.distanceToSqr(by) < 100)
      if (!made) return
      memDress(s, made, w, era, state)
      crowd.push(made)
    })
  })
}
// A free place two or three blocks from somebody, on the same floor, with nobody on it: his sides first, then behind him
function actBeside(level, by, crowd) {
  const yaw = yawOf(by) * Math.PI / 180
  const turns = [90, -90, 120, -120, 150, -150, 60, -60]
  for (let r = 2; r <= 4; r++) {
    for (let i = 0; i < turns.length; i++) {
      let a = yaw + turns[i] * Math.PI / 180
      let x = Math.floor(by.x - Math.sin(a) * r) + 0.5, z = Math.floor(by.z + Math.cos(a) * r) + 0.5, y = Math.floor(by.y + 0.01)
      if (duelFree(level, x, y, z) && !crowd.some(en => Math.hypot(en.x - x, en.z - z) < 1.2 && Math.abs(en.y - y) < 2)) return { x: x, y: y, z: z }
    }
  }
  return null
}

// ---------- the last acts ----------
const actWon = p => storyWon(p, 'last')
const actOpen = p => {
  const h = getFaction(p)
  return !!h && !actWon(p) && storyWon(p, 'war_trusted') &&
    (typeof pathReady != 'function' || pathReady(p)) && // dune_paths.js: a town, a force and machines first
    (warGet(p.server).aim[h] >= ACT_GAUGE || p.server.persistentData.getInt('dune_war_won_' + h) > 0)
}
// Players of the same House around the one who carried the scene
const actMates = (s, p, range) => {
  const h = getFaction(p)
  return s.players.filter(q => String(q.uuid) == String(p.uuid) || (getFaction(q) == h && q.isAlive() && !q.isSpectator() &&
    String(q.level.dimension) == String(p.level.dimension) && q.distanceToSqr(p) < range * range))
}
function actTriumph(s, p) {
  const h = getFaction(p), won = s.persistentData.getInt('dune_war_won_' + h) > 0
  actMates(s, p, ACT_NEAR).forEach(q => storyStep(s, q, 'last'))
  if (typeof eraDeed == 'function') eraDeed(s, 'last_act') // dune_eras.js
  if (won) return // the House already rules, this player only ends the story
  if (typeof battleActHeld == 'function' && battleActHeld(s, p, h)) return // the great battle first (dune_battle.js)
  const st = warGet(s)
  const crowned = warTriumph(st, h)
  warPut(s, st)
  warCrown(s, st, crowned, h)
}
// Once, when the last act opens: where to go
function actCall(s, p) {
  const h = getFaction(p), flag = 'act_called_' + h
  if (p.persistentData.getBoolean(flag) || !actOpen(p)) return
  p.persistentData.putBoolean(flag, true)
  p.tell(TR('act.open').color('gold'))
  p.tell(TR('act.call.' + h).color('yellow'))
}

// ---------- waves: hold a place against soldiers ----------
// waves: one list per wave of [House, number]; tree: the enemies trample it when they reach it
const ACT_SIEGES = {
  betrayal: { waves: [[['harkonnen', 2]], [['harkonnen', 2]], [['harkonnen', 3]]], far: 20 },
  garden: { waves: [[['harkonnen', 3]], [['harkonnen', 4]], [['corrino', 3]], [['harkonnen', 3], ['corrino', 2]], [['corrino', 4]]], far: 24, tree: 100, chief: 'harkonnen' },
  // the Jihad (dune_jihad.js): a garrison to break, or a commando to hold off
  jihad_harkonnen: { waves: [[['harkonnen', 3]], [['harkonnen', 4]], [['harkonnen', 3]]], far: 24, chief: 'harkonnen' },
  jihad_corrino: { waves: [[['corrino', 2]], [['corrino', 3]], [['corrino', 3]]], far: 24, chief: 'corrino' },
  jihad_synoche: { waves: [[['synoche', 3]], [['synoche', 4]], [['synoche', 3]]], far: 24, chief: 'synoche' },
  jihad_hold: { waves: [[['fremen', 2]], [['fremen', 3]], [['fremen', 3]]], far: 24, chief: 'fremen' }
}
const actSieges = {}           // uuid of the player -> the siege

const actBar = id => 'dune:act_' + id
function actSpot(level, x, y, z, far) {
  for (let i = 0; i < 24; i++) {
    let a = Math.random() * 2 * Math.PI, r = far - Math.random() * 5
    let px = Math.floor(x + Math.cos(a) * r) + 0.5, pz = Math.floor(z + Math.sin(a) * r) + 0.5
    let dy = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].find(d => duelFree(level, px, y + d, pz))
    if (dy !== undefined) return { x: px, y: Math.floor(y) + dy, z: pz }
  }
  return duelSpot(level, x, y, z, Math.min(far, 14), 6)
}
// Soldiers around a point; returns those who really appeared
function actSoldiers(s, level, x, y, z, far, list, chief) {
  const dim = String(level.dimension), mark = 'act_' + Math.floor(Math.random() * 1e9), tags = `,"dune_act","${ACT_SESSION}","${mark}"`
  const put = make => {
    const at = actSpot(level, x, y, z, far)
    if (at) s.runCommandSilent(`execute in ${dim} positioned ${at.x} ${at.y} ${at.z} run ${make}`)
  }
  // 'synoche' is no camp House: the warriors of Enfeil are built by dune_jihad.js
  list.forEach(l => { for (let i = 0; i < l[1]; i++) put(l[0] == 'synoche' ? jihadSynoche(i % 3 == 2 ? 'archer' : 'sword', tags) : garde(l[0], '~ ~ ~', tags, i % 3 == 2)) })
  if (chief) put(chief == 'synoche' ? jihadSynoche('officer', tags) : capitaine(chief, '~ ~ ~', tags))
  // a list of the script: concat() refuses the Java list the level gives
  const came = []
  level.getEntities().forEach(en => { if (en.getTags().contains(mark)) came.push(en) })
  return came
}
function actSiegeOf(level, x, z) {
  return Object.keys(actSieges).find(id => actSieges[id].dim == String(level.dimension) && Math.hypot(actSieges[id].x - x, actSieges[id].z - z) < 96)
}
// won(server, player) runs once, on victory; lost(server, player), when given, once on defeat.
// Same rule as duelStart: never directly inside a command.
function actSiege(s, p, key, x, y, z, won, lost) {
  const id = String(p.uuid), k = ACT_SIEGES[key]
  if (actSieges[id] || actSiegeOf(p.level, x, z)) { p.tell(TR('act.busy').color('red')); return false }
  actSieges[id] = { key: key, h: getFaction(p), dim: String(p.level.dimension), x: x, y: y, z: z, wave: 0, foes: [], rest: ACT_PAUSE, time: 0,
    life: k.tree || 0, away: 0, won: won, lost: lost }
  s.runCommandSilent(`bossbar add ${actBar(id)} ${TJ('act.bar.' + key, 'red', 1, k.waves.length)}`)
  s.runCommandSilent(`bossbar set ${actBar(id)} color ${k.tree ? 'green' : 'red'}`)
  s.runCommandSilent(`bossbar set ${actBar(id)} max ${k.tree || k.waves.length}`)
  p.tell(TR('act.hold.' + key, ACT_HOLD).color('gold'))
  return true
}
function actSiegeEnd(s, id, why) {
  const g = actSieges[id]
  if (!g) return
  delete actSieges[id]
  s.runCommandSilent('bossbar remove ' + actBar(id))
  g.foes.forEach(en => { if (en.isAlive()) en.discard() })
  const p = s.players.find(q => String(q.uuid) == id)
  if (!p) return
  if (why != 'won') {
    if (g.lost && getFaction(p) == g.h) g.lost(s, p)
    else p.tell(TR('act.lost.' + why).color('red'))
    return
  }
  musicMoment(p, 'victory')
  g.won(s, p)
}
// The one who began has left the game or the House: an ally on the spot goes on with the same fight
function actSiegeHand(s, id, heir, near) {
  const g = actSieges[id], next = String(heir.uuid), k = ACT_SIEGES[g.key]
  delete actSieges[id]
  actSieges[next] = g
  s.runCommandSilent('bossbar remove ' + actBar(id))
  s.runCommandSilent(`bossbar add ${actBar(next)} ${TJ('act.bar.' + g.key, 'red', Math.max(1, g.wave), k.waves.length)}`)
  s.runCommandSilent(`bossbar set ${actBar(next)} color ${k.tree ? 'green' : 'red'}`)
  s.runCommandSilent(`bossbar set ${actBar(next)} max ${k.tree || k.waves.length}`)
  if (g.key == 'crus' && typeof cruHand == 'function') cruHand(s, id, next) // dune_crusade.js
  near.forEach(q => q.tell(TR('act.heir').color('gold')))
  actSiegeTick(s, next)
}
function actSiegeTick(s, id) {
  const g = actSieges[id], k = ACT_SIEGES[g.key], p = s.players.find(q => String(q.uuid) == id)
  // the place is held while one player of the House is there, also when the one who began has fallen
  const level = s.getLevel(g.dim)
  const near = s.players.filter(q => getFaction(q) == g.h && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == g.dim &&
    Math.hypot(q.x - g.x, q.z - g.z) < ACT_HOLD)
  if (!p || getFaction(p) != g.h) {
    let heir = near.find(q => !actSieges[String(q.uuid)])
    return heir ? actSiegeHand(s, id, heir, near) : actSiegeEnd(s, id, 'away')
  }
  g.away = near.length > 0 ? 0 : g.away + 1
  if (g.away > ACT_AWAY) return actSiegeEnd(s, id, 'away')
  if (near.length == 0) return
  if (k.tree) {
    if (String(level.getBlock(g.x, g.y, g.z).id) == 'minecraft:air') return actSiegeEnd(s, id, 'tree')
    let feet = g.foes.filter(en => en.isAlive() && Math.hypot(en.x - g.x, en.z - g.z) < 3 && Math.abs(en.y - g.y) < 3).length
    g.life -= 2 * feet
    if (feet > 0) s.runCommandSilent(`execute in ${g.dim} run particle minecraft:block{block_state:"minecraft:oak_leaves"} ${g.x + 0.5} ${g.y + 0.6} ${g.z + 0.5} 0.4 0.4 0.4 0 12`)
    if (g.life <= 0) {
      s.runCommandSilent(`execute in ${g.dim} run setblock ${g.x} ${g.y} ${g.z} minecraft:dead_bush`)
      return actSiegeEnd(s, id, 'tree')
    }
  }
  // asleep in an unloaded chunk is not killed: the list takes back the one who returned, for 5 s at most
  if (g.foes.some(en => !en.isAlive() && en.getHealth() > 0)) {
    g.gone = (g.gone || 0) + 1
    level.getEntities().forEach(en => {
      let i = en.getTags().contains(ACT_SESSION) == true ? g.foes.findIndex(old => !old.isAlive() && String(old.uuid) == String(en.uuid)) : -1
      if (i >= 0) g.foes[i] = en
    })
  } else g.gone = 0
  g.foes = g.foes.filter(en => en.isAlive() || (en.getHealth() > 0 && g.gone < 5))
  g.time++
  const last = g.wave >= k.waves.length
  if (g.foes.length == 0 || (!last && g.time > ACT_LONG && g.rest <= 0)) {
    if (g.foes.length == 0 && last) return actSiegeEnd(s, id, 'won')
    if (g.rest <= 0) g.rest = ACT_PAUSE
    g.rest--
    if (g.rest <= 0) {
      g.b = g.b || Math.min(4, near.length) // counted once: who comes or leaves later changes nothing
      let list = k.waves[g.wave], more = 1 + 0.5 * (g.b - 1)
      g.wave++
      g.time = 0
      g.foes = g.foes.concat(actSoldiers(s, level, g.x, g.y, g.z, k.far, list.map(l => [l[0], Math.round(l[1] * more)]),
        k.chief && g.wave == k.waves.length ? k.chief : ''))
      s.runCommandSilent(`bossbar set ${actBar(id)} name ${TJ('act.bar.' + g.key, 'red', g.wave, k.waves.length)}`)
      near.forEach(q => soundAt(q.level, q.x, q.y, q.z, 'minecraft:event.raid.horn', 'hostile', 24, 0.8))
    }
  }
  g.foes.forEach((en, i) => {
    if (!en.isAlive()) return
    let to = near[0]
    near.forEach(q => { if (en.distanceToSqr(q) < en.distanceToSqr(to)) to = q })
    if (k.tree && i % 2 == 0 && en.distanceToSqr(to) > 36) {
      foeAim(en, null)
      en.getNavigation().moveTo(g.x + 0.5, g.y, g.z + 0.5, 1)
    } else foeAim(en, to)
    if (g.time > 45) en.setGlowing(true) // nobody has to look for the last one
  })
  s.runCommandSilent(`bossbar set ${actBar(id)} value ${k.tree ? Math.max(0, g.life) : k.waves.length - g.wave + 1}`)
  actBarFor(s, id, near)
}
// "bossbar set players" takes one selector: a tag names the group
function actBarFor(s, id, list) {
  list.forEach(q => q.addTag('act_bar'))
  s.runCommandSilent(`bossbar set ${actBar(id)} players @a[tag=act_bar]`)
  list.forEach(q => q.removeTag('act_bar'))
}

// ---------- Atreides: the night Arrakeen falls ----------
// Yueh left a fremkit in the ornithopter, with the ducal signet and a letter. Opening it is the choice of the player.
const actWreck = (s, p) => {
  const o = duneOrigin(s)
  return storyOnArrakis(p) && Math.hypot(p.x - o.x, p.z - o.z) < 32
}
const actKitOpen = p => getFaction(p) == 'atreides' && storyWon(p, 'signal') && !storyWon(p, 'betrayal')
function actKitOffer(s, p) {
  if (!actKitOpen(p) || actSieges[String(p.uuid)] || !actWreck(s, p)) return
  p.tell(TR('act.kit').color('gray'))
  dvTellraw(s, p, [dvButton('act.kit.open', 'gold', '/dune_act fremkit')])
}
function actKit(s, p) {
  if (!actKitOpen(p) || !actWreck(s, p) || !p.isAlive()) return
  if (!storyNight(p)) { p.tell(TR('act.kit.day').color('gray')); return }
  actBetrayal(s, p)
}
// The traitor lowers the shields, the attack comes, then whoever is left runs into the deep desert.
// Arrakeen falls whatever the player does: beaten or not, they flee, like Paul and Jessica.
function actBetrayal(s, p) {
  const night = end => (sv, q) => {
    actMates(sv, q, ACT_NEAR).forEach(m => {
      storyStep(sv, m, 'betrayal')
      m.tell(TR('act.betrayal.' + end).color('gold'))
      actFlightStart(m)
    })
  }
  if (!actSiege(s, p, 'betrayal', Math.floor(p.x), Math.floor(p.y), Math.floor(p.z), night('won'), night('fled'))) return
  p.tell(TR('act.kit.letter').color('aqua'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.book.page_turn', 'player', 1, 0.8)
  actShieldFalls(s, p.level, p.x, p.y, p.z, actMates(s, p, ACT_NEAR))
}
// Effects only: a dome of sparks that sinks ring by ring, then dies
function actShieldFalls(s, level, x, y, z, seen) {
  seen.forEach(q => {
    s.runCommandSilent(`title ${q.username} subtitle ${TJ('act.shield.sub', 'gray')}`)
    s.runCommandSilent(`title ${q.username} title ${TJ('act.shield.title', 'red')}`)
  })
  soundAt(level, x, y, z, 'minecraft:block.beacon.deactivate', 'hostile', 4, 0.6)
  for (let ring = 0; ring < 8; ring++) {
    let h = 16 - ring * 2, r = Math.sqrt(18 * 18 - h * h)
    s.scheduleInTicks(10 + ring * 8, () => {
      for (let a = 0; a < 36; a++) level.spawnParticles('minecraft:electric_spark', true, x + Math.cos(a * Math.PI / 18) * r, y + h, z + Math.sin(a * Math.PI / 18) * r, 0.4, 0.4, 0.4, 4, 0.05)
      soundAt(level, x, y + h, z, 'minecraft:block.glass.break', 'hostile', 2, 0.5)
    })
  }
  s.scheduleInTicks(80, () => soundAt(level, x + 30, y, z + 30, 'minecraft:entity.generic.explode', 'hostile', 6, 0.5))
}

// ---------- the flight into the desert ----------
// 250 blocks from the place of the attack, Harkonnen patrols behind. persistentData keeps it over a restart.
const ACT_FLIGHT = { blocks: 250, time: 600, hunt: 45, far: 24 }
const actFlights = {}          // uuid of the player -> { foes, hunt }
function actFlightStart(p) {
  const d = p.persistentData
  d.putInt('dune_flight', ACT_FLIGHT.time)
  d.putDouble('dune_flight_x', p.x)
  d.putDouble('dune_flight_z', p.z)
  p.tell(TR('act.flight.go', String(ACT_FLIGHT.blocks)).color('red'))
}
function actFlightEnd(s, p, why) {
  const id = String(p.uuid), f = actFlights[id]
  if (f) f.foes.forEach(en => { if (en.isAlive()) en.discard() })
  delete actFlights[id]
  s.runCommandSilent('bossbar remove ' + actBar('flight_' + id))
  p.persistentData.putInt('dune_flight', 0)
  if (why == 'away') return
  if (why != 'safe') { p.tell(TR('act.flight.lost').color('gray')); return }
  p.tell(TR('act.flight.safe').color('gold'))
  p.give(Item.of('dune:stilltent'))
  p.give(Item.of('dune:literjon', 3))
  addRep(p, 10, 'flight', 'fremen')
  musicMoment(p, 'victory')
}
// once a second
function actFlightTick(s, p) {
  const d = p.persistentData, id = String(p.uuid)
  let left = d.getInt('dune_flight')
  if (left <= 0 || !p.isAlive() || String(p.level.dimension) != 'dune:arrakis') return   // paused off Arrakis
  let f = actFlights[id]
  if (!f) {
    f = actFlights[id] = { foes: [], hunt: 15 }
    s.runCommandSilent(`bossbar add ${actBar('flight_' + id)} ${TJ('act.bar.flight', 'yellow', 0, ACT_FLIGHT.blocks)}`)
    s.runCommandSilent(`bossbar set ${actBar('flight_' + id)} color yellow`)
    s.runCommandSilent(`bossbar set ${actBar('flight_' + id)} max ${ACT_FLIGHT.blocks}`)
  }
  const gone = Math.floor(Math.hypot(p.x - d.getDouble('dune_flight_x'), p.z - d.getDouble('dune_flight_z')))
  if (gone >= ACT_FLIGHT.blocks) return actFlightEnd(s, p, 'safe')
  d.putInt('dune_flight', --left)
  if (left <= 0) return actFlightEnd(s, p, 'time')
  const bar = actBar('flight_' + id)
  s.runCommandSilent(`bossbar set ${bar} name ${TJ('act.bar.flight', 'yellow', gone, ACT_FLIGHT.blocks)}`)
  s.runCommandSilent(`bossbar set ${bar} value ${gone}`)
  s.runCommandSilent(`bossbar set ${bar} players ${p.username}`)
  f.foes = f.foes.filter(en => en.isAlive() && en.distanceToSqr(p) < 4096 ? true : (en.discard(), false))
  f.foes.forEach(en => foeAim(en, p))
  if (--f.hunt > 0) return
  f.hunt = ACT_FLIGHT.hunt
  if (f.foes.length > 0 || p.isPassenger()) return
  f.foes = actSoldiers(s, p.level, p.x, p.y, p.z, ACT_FLIGHT.far, [['harkonnen', 3]], '')
  if (f.foes.length > 0) p.tell(TR('act.flight.patrol').color('red'))
}
EntityEvents.death('minecraft:player', e => {
  if (e.entity.persistentData.getInt('dune_flight') > 0) actFlightEnd(e.server, e.entity, 'death')
})
PlayerEvents.loggedOut(e => {
  const f = actFlights[String(e.player.uuid)]
  if (!f) return
  f.foes.forEach(en => { if (en.isAlive()) en.discard() })
  e.server.runCommandSilent('bossbar remove ' + actBar('flight_' + String(e.player.uuid)))
  delete actFlights[String(e.player.uuid)]
})

// ---------- Fremen: the first green land ----------
// The sapling of dunemm grows on rocksand alone and says nothing elsewhere
BlockEvents.rightClicked(e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dunemm:mesquite_sapling' || String(e.block.id) == 'dunemm:rocksand') return
  if (getFaction(p) == 'fremen' && storyOnArrakis(p) && actOpen(p)) p.tell(TR('act.garden.soil').color('yellow'))
})
BlockEvents.placed('dunemm:mesquite_sapling', e => {
  const p = e.player
  if (p == null || getFaction(p) != 'fremen' || !storyOnArrakis(p) || !actOpen(p)) return
  const b = e.block
  if (!b.canSeeSky) { p.tell(TR('act.garden.sky').color('red')); return }
  actSiege(e.server, p, 'garden', b.x, b.y, b.z, (s, q) => {
    q.tell(TR('act.garden.won').color('green'))
    greenWater(s, q, b.x, b.z, 20)      // the tribe waters the first green land (dune_green.js)
    actTriumph(s, q)
  })
})

// ---------- Corrino: the votes of the Landsraad ----------
// Shaddam must be cleared of the fall of the Atreides: five Houses, each one dearer than the last. Shared by the House.
const ACT_VOTES = ['ecaz', 'ginaz', 'taligari', 'richese', 'moritani']
const ACT_PRICE = { spice: [64, 96, 128, 160, 192], solari: [96, 144, 192, 240, 288] }
const actVotes = s => s.persistentData.getInt('dune_act_votes')
function actVoteMenu(s, p) {
  const n = actVotes(s)
  if (n >= ACT_VOTES.length) return
  sietchSays(p, 'fenring', TR('act.vote.' + ACT_VOTES[n], n, ACT_VOTES.length))
  dvTellraw(s, p, [dvButton('act.vote.spice', 'gold', '/dune_act vote spice', String(ACT_PRICE.spice[n])), '   ',
    dvButton('act.vote.solari', 'yellow', '/dune_act vote solari', String(ACT_PRICE.solari[n]))])
}
function actVote(s, p, money) {
  if (getFaction(p) != 'corrino' || !actOpen(p) || !smugNear(p, 'fenring')) return
  const n = Math.min(actVotes(s), ACT_VOTES.length - 1), cost = ACT_PRICE[money][n], item = money == 'spice' ? 'dunemm:spice' : 'dune:solari'
  if (dvCount(p, item) < cost) { p.tell(TR('act.vote.short', dvCount(p, item), cost).color('red')); return }
  dvTake(p, item, cost, 'acts')
  s.persistentData.putInt('dune_act_votes', n + 1)
  s.players.filter(q => getFaction(q) == 'corrino').forEach(q => q.tell(TR('act.vote.bought', p.username, TR('act.house.' + ACT_VOTES[n]), n + 1, ACT_VOTES.length).color('gold')))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.bell.use', 'player', 1, 0.7)
  if (n + 1 < ACT_VOTES.length) { actVoteMenu(s, p); return }
  sietchSays(p, 'fenring', TR('act.vote.won'))
  s.persistentData.putInt('dune_act_votes', 0)
  actTriumph(s, p)
}

// ---------- Smugglers: the spice of a Navigator ----------
const ACT_CARGO_FAR = 450      // blocks between Staban and the hidden cargo
const ACT_CARGO_TIME = 1200    // seconds to bring it to the Guild
const ACT_CARGO_HUNT = 90      // seconds between two patrols
const actCargos = {}           // uuid of the player -> { x, z, taken, left, hunt, foes }
function actCargoStart(s, p) {
  const id = String(p.uuid)
  if (getFaction(p) != 'smugglers' || !actOpen(p) || !smugNear(p, 'smuggler_boss')) return
  if (actCargos[id]) { sietchSays(p, 'smuggler_boss', TR('act.cargo.again', Math.floor(actCargos[id].x), Math.floor(actCargos[id].z))); return }
  const a = Math.random() * 2 * Math.PI
  const c = { x: Math.floor(p.x + Math.cos(a) * ACT_CARGO_FAR), z: Math.floor(p.z + Math.sin(a) * ACT_CARGO_FAR), taken: false,
    left: ACT_CARGO_TIME, hunt: 30, foes: [] }
  actCargos[id] = c
  s.runCommandSilent(`bossbar add ${actBar(id)} ${TJ('act.bar.cargo_far', 'yellow', ACT_CARGO_FAR, c.x, c.z)}`)
  s.runCommandSilent(`bossbar set ${actBar(id)} color yellow`)
  s.runCommandSilent(`bossbar set ${actBar(id)} max ${ACT_CARGO_TIME}`)
  sietchSays(p, 'smuggler_boss', TR('act.cargo.go', c.x, c.z, Math.round(ACT_CARGO_TIME / 60)))
}
function actCargoEnd(s, id, why) {
  const c = actCargos[id]
  if (!c) return
  delete actCargos[id]
  s.runCommandSilent('bossbar remove ' + actBar(id))
  c.foes.forEach(en => { if (en.isAlive()) en.discard() })
  const p = s.players.find(q => String(q.uuid) == id)
  if (p && why) p.tell(TR('act.cargo.' + why).color('red'))
}
function actCargoTick(s, id) {
  const c = actCargos[id], p = s.players.find(q => String(q.uuid) == id)
  if (!p || getFaction(p) != 'smugglers') return actCargoEnd(s, id, '')
  if (!p.isAlive()) return actCargoEnd(s, id, 'dead')
  c.left--
  if (c.left <= 0) return actCargoEnd(s, id, 'late')
  const bar = (key, n) => s.runCommandSilent(`bossbar set ${actBar(id)} name ${TJ(key, 'yellow', n, c.x, c.z)}`)
  s.runCommandSilent(`bossbar set ${actBar(id)} players ${p.username}`)
  s.runCommandSilent(`bossbar set ${actBar(id)} value ${c.left}`)
  const here = storyOnArrakis(p), far = here ? Math.floor(Math.hypot(p.x - c.x, p.z - c.z)) : -1
  if (!c.taken) {
    bar('act.bar.cargo_far', far)
    if (far >= 0 && far < 80) s.runCommandSilent(`execute in dune:arrakis run particle minecraft:campfire_signal_smoke ${c.x} ${Math.floor(p.y)} ${c.z} 0.3 4 0.3 0.01 12 force`)
    if (far < 0 || far > 6) return
    c.taken = true
    p.tell(TR('act.cargo.taken').color('gold'))
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.armor.equip_leather', 'player', 1, 0.6)
    return
  }
  bar('act.bar.cargo', Math.ceil(c.left / 60))
  c.foes = c.foes.filter(en => en.isAlive())
  if (!here || --c.hunt > 0) return
  c.hunt = ACT_CARGO_HUNT
  if (c.foes.length > 3 || p.isPassenger()) return // nobody drops on a ship in flight; the next patrol comes later
  c.foes = c.foes.concat(actSoldiers(s, p.level, p.x, p.y, p.z, 22, [['harkonnen', 3]], ''))
  c.foes.forEach(en => foeAim(en, p))
  if (c.foes.length > 0) p.tell(TR('act.cargo.hunt').color('red'))
}
function actCargoPay(s, p) {
  const c = actCargos[String(p.uuid)]
  if (!c || !c.taken) return
  actCargoEnd(s, String(p.uuid), '')
  sietchSays(p, 'guild_agent', TR('act.cargo.won'))
  musicMoment(p, 'victory')
  actTriumph(s, p)
}

// ---------- Bene Gesserit: the Water of Life ----------
// Five moments of the agony, three ways to answer each, one that saves. A wrong or late answer kills.
const ACT_AGONY = 5, ACT_AGONY_TIME = 18
const actAgonies = {}          // uuid of the player -> { step, left, right }
function actAgonyStart(s, p) {
  const id = String(p.uuid)
  if (getFaction(p) != 'bene_gesserit' || !actOpen(p) || !smugNear(p, 'reverend_mother') || actAgonies[id]) return
  sietchSays(p, 'reverend_mother', TR('act.agony.drink', ACT_AGONY_TIME))
  actAgonyBegin(s, p, false)
}
// rite: drunk from the Water of Life (dune_agony.js), otherwise the Bene Gesserit last act
function actAgonyBegin(s, p, rite) {
  actAgonies[String(p.uuid)] = { step: 0, left: 5, right: -1, rite: rite }
  s.runCommandSilent(`effect give ${p.username} minecraft:nausea 120 0 true`)
  s.runCommandSilent(`effect give ${p.username} minecraft:slowness 120 6 true`)
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.generic.drink', 'player', 1, 0.6)
}
function actAgonyNext(s, p, a) {
  a.step++
  a.left = ACT_AGONY_TIME
  a.right = Math.floor(Math.random() * 3)
  // the answer 0 of each step saves; it is shown at a random place, and the command only tells the place
  let order = Math.random() < 0.5 ? [1, 2] : [2, 1]
  order.splice(a.right, 0, 0)
  p.tell(TR('act.agony.' + a.step).color('light_purple'))
  order.forEach((n, place) => dvTellraw(s, p, ['  ', dvButton(`act.agony.${a.step}.${n}`, 'white', `/dune_act agony ${a.step * 10 + place}`)]))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.warden.heartbeat', 'player', 2, 0.7)
}
function actAgonyClear(s, p) {
  delete actAgonies[String(p.uuid)]
  s.runCommandSilent(`effect clear ${p.username} minecraft:nausea`)
  s.runCommandSilent(`effect clear ${p.username} minecraft:slowness`)
}
function actAgonyDie(s, p) {
  actAgonyClear(s, p)
  p.tell(TR('act.agony.lost').color('red'))
  s.runCommandSilent(`damage ${p.username} 1000 minecraft:magic`)
}
function actAgonyAnswer(s, p, n) {
  const a = actAgonies[String(p.uuid)]
  if (!a || a.step == 0 || Math.floor(n / 10) != a.step) return
  if (n % 10 != a.right) return actAgonyDie(s, p)
  if (a.step < ACT_AGONY) return actAgonyNext(s, p, a)
  actAgonyClear(s, p)
  if (a.rite) return agonyWon(s, p)
  sietchSays(p, 'reverend_mother', TR('act.agony.won'))
  musicMoment(p, 'victory')
  actTriumph(s, p)
}
function actAgonyTick(s, id) {
  const a = actAgonies[id], p = s.players.find(q => String(q.uuid) == id)
  if (!p || !p.isAlive()) { delete actAgonies[id]; return }
  a.left--
  if (a.left > 0) return
  if (a.step == 0) actAgonyNext(s, p, a)
  else actAgonyDie(s, p)
}

// ---------- duels ----------
function actAmtal(s, p) {
  if (getFaction(p) != 'fremen' || storyWon(p, 'amtal') || !smugNear(p, 'jamis')) return
  duelStart(s, p, 'jamis', (sv, q) => {
    actMates(sv, q, 24).forEach(m => storyStep(sv, m, 'amtal'))
    q.give(Item.of('dune:water_ring', 2))
    q.tell(TR('act.amtal.won').color('gold'))
  })
}
function actFeyd(s, p) {
  if (getFaction(p) != 'atreides' || !actOpen(p) || !storyOnArrakis(p) || !smugNear(p, 'atreides_officer')) return
  duelStart(s, p, 'feyd', (sv, q) => { q.tell(TR('act.feyd.won').color('gold')); actTriumph(sv, q) })
}
function actArena(s, p) {
  if (getFaction(p) != 'harkonnen' || !actOpen(p) || !smugNear(p, 'baron')) return
  duelStart(s, p, 'slave', (sv, q) => { q.tell(TR('act.arena.won').color('gold')); actTriumph(sv, q) })
}

// ---------- talking ----------
// Said by the people of the story, and added to what the older ones already say (their own scripts answer first)
const ACT_TALK = {
  jamis: (s, p, h) => {
    if (h != 'fremen') return sietchSays(p, 'jamis', TR('act.jamis.stranger'))
    if (storyWon(p, 'amtal')) return sietchSays(p, 'jamis', TR('act.jamis.known'))
    sietchSays(p, 'jamis', TR('act.jamis.call'))
    dvTellraw(s, p, [dvButton('act.jamis.accept', 'red', '/dune_act amtal')])
  },
  // Farok, veteran of the Jihad, in the veterans' quarter: he went to war to see a sea. One gift per player.
  farok: (s, p, h) => {
    if (h != 'fremen' && getRep(p, 'fremen') < 10) return sietchSays(p, 'farok', TR('farok.stranger'))
    if (p.persistentData.getBoolean('farok_gift')) return sietchSays(p, 'farok', TR('farok.known'))
    p.persistentData.putBoolean('farok_gift', true)
    sietchSays(p, 'farok', TR('farok.sea'))
    p.give('dune:literjon')
  },
  gurney: (s, p, h) => {
    if (h != 'atreides') return sietchSays(p, 'gurney', TR('act.gurney.stranger'))
    if (!storyWon(p, 'halleck')) { storyStep(s, p, 'halleck'); return sietchSays(p, 'gurney', TR('act.gurney.found')) }
    sietchSays(p, 'gurney', TR(actOpen(p) ? 'act.gurney.last' : actWon(p) ? 'act.gurney.won' : 'act.gurney.known'))
  },
  rabban: (s, p, h) => sietchSays(p, 'rabban', TR(h == 'harkonnen' ? 'act.rabban.own' : 'act.rabban.stranger')),
  baron: (s, p, h) => {
    if (h != 'harkonnen') return sietchSays(p, 'baron', TR('act.baron.stranger'))
    if (homePlanet(p) != '') return sietchSays(p, 'baron', TR('act.baron.early'))
    if (!storyWon(p, 'baron')) { storyStep(s, p, 'baron'); return sietchSays(p, 'baron', TR('act.baron.plan')) }
    if (!actOpen(p)) return sietchSays(p, 'baron', TR(actWon(p) ? 'act.baron.won' : 'act.baron.known'))
    sietchSays(p, 'baron', TR('act.baron.last'))
    dvTellraw(s, p, [dvButton('act.arena.enter', 'red', '/dune_act arena')])
  },
  feyd: (s, p, h) => sietchSays(p, 'feyd', TR(h == 'harkonnen' ? 'act.feyd.own' : 'act.feyd.stranger')),
  fenring: (s, p, h) => {
    if (h != 'corrino') return sietchSays(p, 'fenring', TR('act.fenring.stranger'))
    if (homePlanet(p) != '') return sietchSays(p, 'fenring', TR('act.fenring.early'))
    if (!storyWon(p, 'fenring')) { storyStep(s, p, 'fenring'); return sietchSays(p, 'fenring', TR('act.fenring.plan')) }
    if (actOpen(p)) return actVoteMenu(s, p)
    sietchSays(p, 'fenring', TR(actWon(p) ? 'act.fenring.won' : 'act.fenring.known'))
  },
  smuggler_boss: (s, p, h) => {
    if (h != 'smugglers') return
    if (!storyWon(p, 'staban')) { storyStep(s, p, 'staban'); return sietchSays(p, 'smuggler_boss', TR('act.staban.met')) }
    if (!actOpen(p)) return
    sietchSays(p, 'smuggler_boss', TR('act.staban.last'))
    dvTellraw(s, p, [dvButton('act.cargo.accept', 'gold', '/dune_act cargo')])
  },
  reverend_mother: (s, p, h) => {
    if (h != 'bene_gesserit' || homePlanet(p) != '' || actAgonies[String(p.uuid)]) return
    p4Mohiam(p)   // dune_props4.js: the pain box
    if (!storyWon(p, 'mohiam')) { storyStep(s, p, 'mohiam'); return sietchSays(p, 'reverend_mother', TR('act.mohiam.met')) }
    agonyOffer(p)   // dune_agony.js
    if (!actOpen(p)) return
    sietchSays(p, 'reverend_mother', TR('act.mohiam.last'))
    dvTellraw(s, p, [dvButton('act.agony.accept', 'light_purple', '/dune_act drink')])
  },
  atreides_officer: (s, p, h) => {
    if (h != 'atreides' || !storyOnArrakis(p) || !actOpen(p)) return
    memFirst(p, 'feyd', 'atreides_officer')
    sietchSays(p, 'atreides_officer', TR('act.feyd.challenge'))
    dvTellraw(s, p, [dvButton('act.feyd.accept', 'red', '/dune_act feyd')])
  },
  fremen_naib: (s, p, h) => {
    enfOffer(s, p)   // dune_enfeil.js
    if (h == 'fremen' && actOpen(p)) sietchSays(p, 'fremen_naib', TR('act.naib.last'))
  },
  guild_agent: (s, p, h) => actCargoPay(s, p)
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || String(e.target.type) != 'easy_npc:humanoid' || duelOf(p)) return
  if (p.isCrouching() || String(p.mainHandItem.id) == 'dune:poison_vial') return // challenge, kanly or poisoned cup
  const who = Object.keys(ACT_TALK).find(w => e.target.tags.contains('dune_npc_' + w))
  if (who) s.scheduleInTicks(2, () => { memFirst(p, who); ACT_TALK[who](s, p, getFaction(p)) })
})

ServerEvents.tick(e => {
  const s = e.server, t = s.tickCount
  if (t % 20 == 7) {
    Object.keys(actSieges).forEach(id => actSiegeTick(s, id))
    Object.keys(actCargos).forEach(id => actCargoTick(s, id))
    Object.keys(actAgonies).forEach(id => actAgonyTick(s, id))
    s.players.forEach(p => actFlightTick(s, p))
  }
  if (t % 100 == 31) actPeople(s)
  if (t % 200 == 71) s.players.forEach(p => actCall(s, p))
  if (t % 900 == 171) s.players.forEach(p => actKitOffer(s, p))
})
const actHeld = en => [actSieges, actFlights, actCargos].some(all => Object.keys(all).some(id => all[id].foes.some(f => String(f.uuid) == String(en.uuid))))
// Soldiers of a scene that a restart or a reload of the scripts cut short, or who slept in an unloaded chunk when theirs
// ended or gave them up (swept by dune_duel.js)
const actStray = en => en.getTags().contains('dune_act') && (!en.getTags().contains(ACT_SESSION) || !actHeld(en))

// /dune_act: the answers of the chat buttons; each one checks again that the player may give it
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_act')
    .then(C.literal('fremkit').executes(later(actKit)))
    .then(C.literal('betrayal').requires(src => src.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const q = A.PLAYER.getResult(c, 'player'), s = c.source.server
      s.scheduleInTicks(1, () => actBetrayal(s, q))
      return 1
    })))
    .then(C.literal('amtal').executes(later(actAmtal)))
    .then(C.literal('feyd').executes(later(actFeyd)))
    .then(C.literal('arena').executes(later(actArena)))
    .then(C.literal('cargo').executes(later(actCargoStart)))
    .then(C.literal('drink').executes(later(actAgonyStart)))
    .then(C.literal('agony').then(C.argument('answer', A.INTEGER.create(e)).executes(c => {
      const n = A.INTEGER.getResult(c, 'answer')
      return later((s, p) => actAgonyAnswer(s, p, n))(c)
    })))
    .then(C.literal('vote')
      .then(C.literal('spice').executes(later((s, p) => actVote(s, p, 'spice'))))
      .then(C.literal('solari').executes(later((s, p) => actVote(s, p, 'solari'))))))
})
