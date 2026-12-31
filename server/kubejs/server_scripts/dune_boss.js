// The Warden of the Deep Desert: the commander of a Harkonnen fortress, called by dune_camps.js.
// He wears a Holtzman shield, and "the slow blade penetrates the shield": strike while sneaking.
// Five slow hits (or one lasgun beam, at a price) bring the shield down for ten seconds.
const WARDEN = { hp: 300, hpPerFoe: 150, maxFoes: 5, hits: 5, hitEvery: 15, down: 200, guards: 3, idle: 600, range: 48 }
const WARDEN_REWARD = [['dune:holtzman_shield', 1], ['dune:solari', 120], ['dunemm:spice', 48]]
const WARDEN_TASK = '5C0E9A7714D2B863'   // chapter c10, "The Warden of the Deep Desert"
const WARDEN_BARS = 'warden_bars'
let wardens = {}                         // uuid -> entity, for the loaded wardens
let wardenSwept = false

const wardenSummon = pos => `summon minecolonies:${DUNE_CAMPS.harkonnen.chief} ${pos} ` +
  `{CustomName:'{"translate":"dune.npc.harkonnen_warden","color":"dark_red","bold":true}',` +
  `Tags:[${campTags('harkonnen', ',"dune_capitaine","harkonnen_capitaine","dune_boss"')}],PersistenceRequired:1b,` +
  `HandItems:[{id:"dune:lame_kindjal",count:1},{}],HandDropChances:[0f,0f],Health:${WARDEN.hp}f,` +
  `attributes:[${attribut('minecraft:generic.max_health', WARDEN.hp)},${attribut('minecraft:generic.armor', 14)},` +
  `${attribut('minecraft:generic.knockback_resistance', 0.8)},${attribut('minecraft:generic.scale', 1.3)},${attribut('minecolonies:mc_mob_damage', 5)}]}`

const wardenBar = ent => 'dune:warden_' + String(ent.uuid).slice(0, 8)
const wardenAt = ent => `execute in ${ent.level.dimension} positioned ${ent.x.toFixed(2)} ${ent.y.toFixed(2)} ${ent.z.toFixed(2)} run `
const wardenShielded = ent => ent.persistentData.getLong('boss_down') == 0
const wardenFoe = p => !duneIsFriend(getFaction(p), 'harkonnen')
const wardenWho = ent => String(ent.persistentData.getString('boss_who')).split(',').filter(u => u != '')
const wardenNear = (ent, r) => ent.server.players.filter(p => String(p.level.dimension) == String(ent.level.dimension)
  && p.isAlive() && !p.isSpectator() && wardenFoe(p) && p.distanceToEntity(ent) < r)

function wardenBarList(s, f) {
  const l = f(String(s.persistentData.getString(WARDEN_BARS)).split(',').filter(b => b != ''))
  s.persistentData.putString(WARDEN_BARS, l.join(','))
}
function wardenTrack(ent) {
  const u = String(ent.uuid)
  if (wardens[u]) { wardens[u] = ent; return }
  wardens[u] = ent
  const s = ent.server, b = wardenBar(ent)
  s.runCommandSilent(`bossbar add ${b} ${TJ('npc.harkonnen_warden', 'red')}`)
  wardenBarList(s, l => l.indexOf(b) < 0 ? l.concat([b]) : l)
}
function wardenForget(s, u, ent) {
  delete wardens[u]
  const b = wardenBar(ent)
  s.runCommandSilent(`bossbar remove ${b}`)
  wardenBarList(s, l => l.filter(x => x != b))
}
function wardenSetMax(ent, foes) {
  const max = WARDEN.hp + WARDEN.hpPerFoe * (Math.min(WARDEN.maxFoes, Math.max(1, foes)) - 1)
  const gain = max - ent.maxHealth
  if (gain == 0) return
  ent.server.runCommandSilent(`attribute ${ent.uuid} minecraft:generic.max_health base set ${max}`)
  if (gain > 0) ent.setHealth(ent.health + gain)
}
function wardenJoin(ent, p) {
  if (!wardenFoe(p)) return
  const l = wardenWho(ent), u = String(p.uuid)
  if (l.indexOf(u) >= 0) return
  l.push(u)
  ent.persistentData.putString('boss_who', l.join(','))
  wardenSetMax(ent, l.length)
}
function wardenBreak(ent) {
  if (!wardenShielded(ent)) return
  ent.persistentData.putLong('boss_down', ent.level.time + WARDEN.down)
  ent.removeTag('dune_shield')
  soundAt(ent.level, ent.x, ent.y, ent.z, 'minecraft:block.glass.break', 'hostile', 1.5, 0.6)
  ent.server.runCommandSilent(wardenAt(ent) + 'particle minecraft:electric_spark ~ ~1.3 ~ 0.6 1 0.6 0.4 80')
  wardenNear(ent, WARDEN.range).forEach(p => p.tell(TR('boss.shield_down').color('gold')))
}
function wardenRaise(ent) {
  ent.persistentData.putLong('boss_down', 0)
  ent.persistentData.putInt('boss_hits', 0)
  ent.addTag('dune_shield')
}

function wardenSlowBlade(source, foe) {   // or the needle of a hunter-seeker
  return String(source.getType()) == 'sting' || (foe.isPlayer() && foe.isCrouching())
}

// Asked by dune_shield.js while his shield is up: true when it stops the hit completely
function wardenStops(ent, source) {
  const direct = source.immediate, foe = source.actual
  if (!foe || !wardenShielded(ent)) return false
  const shot = direct && direct.id != foe.id
  if (!shot && wardenSlowBlade(source, foe)) return false
  wardenTrack(ent)
  if (foe.isPlayer()) wardenJoin(ent, foe)
  BOUCLIER.stop(ent, shot ? direct : foe)
  if (shot && direct.getTags().contains('dune_lasgun')) {
    direct.removeTag('dune_lasgun')
    ent.server.scheduleInTicks(1, () => { lasgunBlast(ent.level, ent, foe); wardenBreak(ent) })
  }
  if (foe.isPlayer()) foe.setStatusMessage(TR('boss.hint').color('aqua'))
  return true
}

EntityEvents.beforeHurt(e => {
  const ent = e.entity
  if (!ent.tags.contains('dune_boss')) return
  // he is taller than a doorway: a low ceiling must not wear him down
  if (String(e.source.getType()) == 'inWall') return e.cancel()
  wardenTrack(ent)
  const foe = e.source.actual
  if (!foe) return
  if (foe.isPlayer()) wardenJoin(ent, foe)
  if (!wardenShielded(ent) || !wardenSlowBlade(e.source, foe)) return
  // a slow blade goes through and strains the shield
  BOUCLIER.pierce(ent, e.source.immediate)
  let d = ent.persistentData, t = ent.level.time
  if (t - d.getLong('boss_last') < WARDEN.hitEvery) return
  d.putLong('boss_last', t)
  d.putInt('boss_hits', d.getInt('boss_hits') + (typeof brkWardenWeight == 'function' ? brkWardenWeight(foe) : 1))
  if (d.getInt('boss_hits') >= WARDEN.hits) wardenBreak(ent)
})

EntityEvents.spawned('minecolonies:campchiefbarbarian', e => {
  if (e.entity.tags.contains('dune_boss')) wardenTrack(e.entity)
})

// Reinforcements at two thirds and one third of his health, one more guard for each extra attacker
function wardenCallGuards(ent) {
  const s = ent.server, n = WARDEN.guards + Math.max(0, Math.min(WARDEN.maxFoes, wardenWho(ent).length) - 1)
  for (let i = 0; i < n; i++) {
    let pos = `${ent.x.toFixed(2)} ${ent.y.toFixed(2)} ${ent.z.toFixed(2)}`
    for (let k = 0; k < 6; k++) {
      let a = Math.random() * 6.28, r = 2 + Math.random() * 3
      let q = `${(ent.x + Math.cos(a) * r).toFixed(2)} ${ent.y.toFixed(2)} ${(ent.z + Math.sin(a) * r).toFixed(2)}`
      if (resultat(s, `execute in ${ent.level.dimension} positioned ${q} if block ~ ~ ~ air if block ~ ~1 ~ air unless block ~ ~-1 ~ air run time query daytime`) > 0) { pos = q; break }
    }
    s.runCommandSilent(`execute in ${ent.level.dimension} run ${garde('harkonnen', pos, ',"warden_guard"', i % 3 == 2)}`)
  }
  s.runCommandSilent(wardenAt(ent) + 'playsound minecraft:event.raid.horn hostile @a[distance=..64] ~ ~ ~ 2 0.7')
  wardenNear(ent, WARDEN.range).forEach(p => p.tell(TR('boss.guards').color('red')))
}

function wardenTick(s, ent) {
  const d = ent.persistentData, t = ent.level.time
  if (d.getLong('boss_down') != 0 && t >= d.getLong('boss_down')) {
    wardenRaise(ent)
    soundAt(ent.level, ent.x, ent.y, ent.z, 'minecraft:block.beacon.activate', 'hostile', 1.5, 1.4)
  }
  const near = wardenNear(ent, WARDEN.range)
  if (near.length || !d.contains('boss_seen')) d.putLong('boss_seen', t)
  else if (t - d.getLong('boss_seen') > WARDEN.idle && (ent.health < ent.maxHealth || wardenWho(ent).length)) {
    // left alone for thirty seconds: he recovers; guards already called do not come again
    d.putString('boss_who', '')
    wardenSetMax(ent, 1)
    ent.setHealth(ent.maxHealth)
    wardenRaise(ent)
  }
  const part = ent.health / ent.maxHealth, stage = d.getInt('boss_stage')
  if ((stage == 0 && part <= 0.66) || (stage == 1 && part <= 0.33)) {
    d.putInt('boss_stage', stage + 1)
    wardenCallGuards(ent)
  }
  const up = wardenShielded(ent), b = wardenBar(ent)
  if (up && !ent.tags.contains('dune_shield')) ent.addTag('dune_shield')   // wardens placed before the shield was drawn
  if (up && near.length) s.runCommandSilent(wardenAt(ent) + 'particle minecraft:dust{color:[0.3,0.6,1.0],scale:0.8} ~ ~1.3 ~ 0.5 0.8 0.5 0 14')
  s.runCommandSilent(`bossbar set ${b} max ${Math.ceil(ent.maxHealth)}`)
  s.runCommandSilent(`bossbar set ${b} value ${Math.ceil(ent.health)}`)
  s.runCommandSilent(`bossbar set ${b} color ${up ? 'blue' : 'red'}`)
  near.forEach(p => p.addTag('warden_bar'))
  s.runCommandSilent(`bossbar set ${b} players @a[tag=warden_bar]`)
  near.forEach(p => p.removeTag('warden_bar'))
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 7) return
  if (!wardenSwept) {
    // after a start or a reload: drop the bars of the last session, find the wardens already loaded
    wardenSwept = true
    wardenBarList(s, l => { l.forEach(b => s.runCommandSilent(`bossbar remove ${b}`)); return [] })
    wardens = {}
    s.getAllLevels().forEach(n => n.getAllEntities().forEach(x => { if (x.tags.contains('dune_boss')) wardenTrack(x) }))
  }
  Object.keys(wardens).forEach(u => {
    const ent = wardens[u]
    if (ent.isRemoved() || !ent.isAlive()) wardenForget(s, u, ent)
    else wardenTick(s, ent)
  })
})

// He falls: everyone who fought him is paid, wherever they are
EntityEvents.death(e => {
  const ent = e.entity
  if (!ent.tags.contains('dune_boss')) return
  const s = ent.server, who = wardenWho(ent)
  wardenForget(s, String(ent.uuid), ent)
  s.players.filter(p => who.indexOf(String(p.uuid)) >= 0 && wardenFoe(p)).forEach(p => {
    WARDEN_REWARD.forEach(o => s.runCommandSilent(`give ${p.username} ${o[0]} ${o[1]}`))
    s.runCommandSilent(`xp add ${p.username} 15 levels`)
    if (typeof brkReward == 'function') brkReward(s, p)
    const mine = getFaction(p)
    if (mine != '' && DUNE_SIDES.harkonnen.enemies.indexOf(mine) >= 0) { let m = {}; m[mine] = 10; addReps(p, m, 'warden') }
    s.runCommandSilent(`ftbquests change_progress ${p.username} complete ${WARDEN_TASK}`)
    p.tell(TR('boss.fallen').color('gold'))
    if (typeof hlmWin == 'function') hlmWin(p, 'chief', 'warden', 'dune.npc.harkonnen_warden') // dune_hlm.js
    musicMoment(p, 'victory')
  })
})
