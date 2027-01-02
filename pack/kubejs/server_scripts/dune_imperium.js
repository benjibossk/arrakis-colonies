// The Emperor's tribute. A team is under his decree from its first delivery (quest "decree", dune_decree below).
// Its clock counts the time played by the team, not the uptime of the server, and is the same for all its members,
// so leaving or joining a team does not clear it. Deadline: dune_difficulty.js. Price: dune_houses.js, the cheapest
// House of the team decides. Unpaid, the Sardaukar land; the Emperor only fines his own House.
// Server data: dune_tribute { uuid: ticks }, dune_tribute_debt { uuid: spice }
const TributeTag = Java.loadClass('net.minecraft.nbt.CompoundTag')
const TRIBUTE_DAY = 24000
const TRIBUTE_BOOK = 64      // what the quest book takes, see tools/build_quests.py
const TRIBUTE_FINE = 32
const TRIBUTE_DEBT_MAX = 96
const TRIBUTE_ON_TIME = 2    // reputation of a servant of the throne who pays on time

ServerEvents.loaded(e => {
  // older worlds: the tribute was a scoreboard counting server days
  e.server.runCommandSilent('scoreboard objectives remove dune_tax')
})

// Everybody in the team of a player, online or not, as text ids
function tributeTeam(p) {
  const ids = []
  const api = FactionTeams.api()
  const team = api.isManagerLoaded() ? api.getManager().getTeamForPlayerID(p.uuid) : null
  if (team && team.isPresent()) team.get().getMembers().forEach(id => ids.push(String(id)))
  if (ids.indexOf(String(p.uuid)) < 0) ids.push(String(p.uuid))
  return ids
}
// Highest value written for a member of the team, -1 when there is none
function tributeRead(s, name, ids) {
  const d = s.persistentData.getCompound(name)
  let v = -1
  ids.forEach(id => { if (d.contains(id)) v = Math.max(v, d.getInt(id)) })
  return v
}
function tributeWrite(s, name, ids, v) {
  const d = s.persistentData.contains(name) ? s.persistentData.getCompound(name) : new TributeTag()
  ids.forEach(id => d.putInt(id, v))
  s.persistentData.put(name, d)
}
function tributePrice(s, ids) {
  const oaths = s.persistentData.getCompound('dune_oaths')
  let price = 0
  ids.forEach(id => {
    let t = HOUSE_TRAITS[String(oaths.getString(id))]
    if (t && (price == 0 || t.tribute < price)) price = t.tribute
  })
  return (price || HOUSE_NEUTRAL.tribute) + Math.max(0, tributeRead(s, 'dune_tribute_debt', ids))
}
// Whole days since the last tribute, -1 for somebody under no decree
function tributeDays(s, p) {
  const t = tributeRead(s, 'dune_tribute', tributeTeam(p))
  return t < 0 ? -1 : Math.floor(t / TRIBUTE_DAY)
}
const tributeLeft = (s, p) => Math.max(1, difficulty(s).days - Math.max(0, tributeDays(s, p)))

function tributeSettle(s, p, ids, debt) {
  const before = tributeRead(s, 'dune_tribute', ids)
  tributeWrite(s, 'dune_tribute', ids, 0)
  tributeWrite(s, 'dune_tribute_debt', ids, debt)
  if (getFaction(p) == 'corrino' && debt == 0 && before >= TRIBUTE_DAY) addRep(p, TRIBUTE_ON_TIME, 'tribute', 'corrino')
  musicMoment(p, 'council')
}
// The quest book has just taken TRIBUTE_BOOK. Each member of the team claims the reward of the quest: only the
// first one settles the account, the others find a clock that has just started again.
function tributeBook(s, p) {
  if (typeof tbtOn == 'function' && tbtOn(s) && tbtFromBook(s, p)) return   // dune_tribute.js
  const ids = tributeTeam(p), clock = tributeRead(s, 'dune_tribute', ids)
  if (clock >= 0 && clock < TRIBUTE_DAY) return
  const more = tributePrice(s, ids) - TRIBUTE_BOOK
  if (more < 0) {
    p.give(Item.of('dunemm:spice', -more))
    p.tell(TR('imperium.refund', -more).color('gold'))
  }
  const paid = more > 0 ? Math.min(more, dvCount(p, 'dunemm:spice')) : 0
  if (paid > 0) dvTake(p, 'dunemm:spice', paid)
  const debt = Math.max(0, more - paid)
  if (paid > 0) p.tell(TR('imperium.extra', paid).color('gold'))
  if (debt > 0) p.tell(TR('imperium.debt', debt).color('red'))
  tributeSettle(s, p, ids, debt)
}

// The men sent for an unpaid tribute: a Levenbrech, a Bator and the Bashar who leads them, then more of the same.
const SARDAUKAR_SQUAD = [
  { rank: 'levenbrech', type: 'campshieldmaiden', hp: 36 },
  { rank: 'bator', type: 'campnorsemenchief', hp: 40 },
  { rank: 'bashar', type: 'campnorsemenchief', hp: 48 }
]
const summonSardaukar = (m, x, z) => `summon minecolonies:${m.type} ~${x} ~ ~${z} {CustomName:'{"translate":"entity.dune.sardaukar_${m.rank}","color":"dark_red","bold":true}',CustomNameVisible:1b,` +
  `Tags:["sardaukar"],PersistenceRequired:1b,attributes:[{id:"minecraft:generic.max_health",base:${m.hp}d},{id:"minecraft:generic.movement_speed",base:0.3d},{id:"minecraft:generic.attack_damage",base:7d},{id:"minecraft:generic.armor",base:20d},{id:"minecraft:generic.armor_toughness",base:12d}],Health:${m.hp}f,` +
  `HandItems:[{id:"dune:lame_sardaukar",count:1},{}],HandDropChances:[0.05f,0f],` +
  `DeathLootTable:"dune:entities/sardaukar"}`


// One more than the players around, from 2 to 5
function squadSize(s, p) {
  const D = difficulty(s)
  if (D.squad) return D.squad
  const near = s.players.filter(q => !q.isSpectator() && String(q.level.dimension) == String(p.level.dimension) && Math.hypot(q.x - p.x, q.z - p.z) < 48).length
  return Math.max(2, Math.min(5, 1 + near)) + D.squadMore
}
function sendSardaukar(s, p) {
  s.runCommandSilent(`title ${p.username} title ${TJ('imperium.sardaukar_title', 'dark_red')}`)
  s.runCommandSilent(`title ${p.username} subtitle ${TJ('imperium.sardaukar_sub', 'gray')}`)
  const n = squadSize(s, p)
  for (let i = 0; i < n; i++) {
    let m = SARDAUKAR_SQUAD[i % 3], a = Math.PI * 2 * i / n + 0.8
    s.runCommandSilent(`execute at ${p.username} positioned over motion_blocking run ${summonSardaukar(m, Math.round(Math.cos(a) * 9), Math.round(Math.sin(a) * 9)).replace('Tags:["sardaukar"]', 'Tags:["sardaukar","dune_decree"]')}`)
  }
}

// They came to punish: once their prey is dead and nobody else is there to fight, they leave. Without this they
// would wait at the respawn point and kill the same player again and again. Removed, not killed: no loot.
const DECREE_REACH = 64, DECREE_STAY = 12000 // blocks, ticks
function decreeLeave(level, gone) {
  const list = []
  level.getEntities().forEach(en => { if (en.tags.contains('dune_decree') && en.isAlive() && gone(en)) list.push(en) })
  list.forEach(en => en.discard())
  return list.length
}
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = e.server, level = p.level, x = p.x, z = p.z, id = String(p.uuid)
  s.scheduleInTicks(60, () => {
    const dim = String(level.dimension)
    const others = s.players.filter(q => String(q.uuid) != id && q.isAlive() && !q.isCreative() && !q.isSpectator() && String(q.level.dimension) == dim)
    const left = decreeLeave(level, en => Math.hypot(en.x - x, en.z - z) < DECREE_REACH && !others.some(q => q.distanceToSqr(en) < 48 * 48))
    const now = s.players.find(q => String(q.uuid) == id) // the player may have respawned: another object
    if (left > 0 && now) now.tell(TR('imperium.sardaukar_leave').color('gray'))
  })
})
// Nor do they stay for ever when the fight was avoided
ServerEvents.tick(e => {
  if (e.server.tickCount % 600 != 450) return
  const seen = []
  e.server.players.forEach(p => {
    const dim = String(p.level.dimension)
    if (seen.indexOf(dim) >= 0) return
    seen.push(dim)
    decreeLeave(p.level, en => en.tickCount > DECREE_STAY)
  })
})

// The tribute was not paid. false when nobody of the team can answer for it now: tried again a minute later.
function tributeUnpaid(s, ids, online) {
  const here = online.filter(p => p.isAlive() && !p.isCreative() && !p.isSpectator())
  if (here.length == 0) return false
  const prey = here.filter(p => getFaction(p) != 'corrino')
  if (prey.length > 0) { sendSardaukar(s, fairPick(prey, 'sardaukar')); return true }
  // the Emperor does not send his soldiers against his own House
  const debt = Math.max(0, tributeRead(s, 'dune_tribute_debt', ids))
  tributeWrite(s, 'dune_tribute_debt', ids, Math.min(TRIBUTE_DEBT_MAX, debt + TRIBUTE_FINE))
  here.forEach(p => p.tell(TR('imperium.fine', TRIBUTE_FINE, tributePrice(s, ids)).color('red')))
  return true
}
function tributeMinute(s, p, seen) {
  // under the God Emperor the quota takes its place (dune_quota.js): the clock of the tribute stands still
  if (typeof quotaEra == 'function' && quotaIn(quotaEra(s))) return
  if (seen.indexOf(String(p.uuid)) >= 0) return
  const ids = tributeTeam(p)
  ids.forEach(id => seen.push(id))
  const before = tributeRead(s, 'dune_tribute', ids)
  if (before < 0) return
  const online = s.players.filter(q => ids.indexOf(String(q.uuid)) >= 0)
  if (typeof tbtOn == 'function' && tbtOn(s)) { tbtTurn(s, ids, online); return }   // dune_tribute.js
  const due = difficulty(s).days * TRIBUTE_DAY, now = before + 1200
  if (now >= due && tributeUnpaid(s, ids, online)) { tributeWrite(s, 'dune_tribute', ids, Math.max(0, due - 2 * TRIBUTE_DAY)); return }
  if (before < due - TRIBUTE_DAY && now >= due - TRIBUTE_DAY) online.forEach(q => q.tell(TR('imperium.tribute_warning').color('gold')))
  tributeWrite(s, 'dune_tribute', ids, Math.min(now, due))
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 1200 != 300) return
  const seen = []
  e.server.players.forEach(p => tributeMinute(e.server, p, seen))
})

// ---------- the Bashar of the Kaitain spaceport: where one stands, and paying on the spot ----------
function basharSays(p, text) {
  p.tell(Text.translate('entity.dune.npc_sardaukar_bashar').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
  npcVoice(p, 'sardaukar_bashar', text)
}
function basharNear(p) {
  return p.level.getEntities().find(en => en.tags.contains('dune_npc_sardaukar_bashar') && en.distanceToSqr(p) < 64)
}
function payTribute(s, p) {
  if (typeof tbtOn == 'function' && tbtOn(s)) { tbtPayAt(s, p, false); return }   // dune_tribute.js
  if (!p.isAlive()) return
  if (!basharNear(p)) { p.tell(TR('imperium.bashar_far').color('red')); return }
  const days = tributeDays(s, p)
  if (days < 0) { basharSays(p, TR('imperium.bashar_free')); return }
  if (days == 0) { basharSays(p, TR('imperium.bashar_paid', tributeLeft(s, p))); return }
  const ids = tributeTeam(p), price = tributePrice(s, ids), has = dvCount(p, 'dunemm:spice')
  if (has < price) { basharSays(p, TR('imperium.bashar_short', price, has)); return }
  dvTake(p, 'dunemm:spice', price)
  tributeSettle(s, p, ids, 0)
  basharSays(p, TR('imperium.bashar_done', tributeLeft(s, p)))
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_sardaukar_bashar')) return
  if (String(e.hand) !== 'MAIN_HAND' || p.isCrouching()) return
  if (homePlanet(p) !== '' && getFaction(p) === 'corrino') return // he gives the mission first (dune_homeworld.js)
  if (typeof tbtOn == 'function' && tbtOn(e.server)) { tbtBashar(e.server, p); return }   // dune_tribute.js
  const days = tributeDays(e.server, p)
  if (days < 0) { basharSays(p, TR('imperium.bashar_free')); return }
  if (days == 0) { basharSays(p, TR('imperium.bashar_paid', tributeLeft(e.server, p))); return }
  basharSays(p, TR('imperium.bashar_due', tributeLeft(e.server, p)))
  dvTellraw(e.server, p, [dvButton('imperium.bashar_button', 'gold', '/dune_tribute', tributePrice(e.server, tributeTeam(p)))])
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_tribute')
    .executes(later(payTribute))
    // the buttons of the lot tribute_debt (dune_tribute.js)
    .then(C.literal('card').executes(later((s, p) => tbtCard(s, p))))
    .then(C.literal('part').executes(later((s, p) => { if (tbtOn(s)) tbtPayAt(s, p, true) })))
    .then(C.literal('peace').executes(later((s, p) => tbtPeaceAt(s, p))))
    // operators: the raid at once, to test it
    .then(C.literal('raid').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const p = A.PLAYER.getResult(c, 'player')
      p.server.scheduleInTicks(1, () => sendSardaukar(p.server, p))
      return 1
    })))
    // operators: sets the clock of a team, in minutes played since its last tribute
    .then(C.literal('clock').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).then(C.argument('minutes', A.INTEGER.create(e)).executes(c => {
      const p = A.PLAYER.getResult(c, 'player'), n = A.INTEGER.getResult(c, 'minutes')
      p.server.scheduleInTicks(1, () => tributeWrite(p.server, 'dune_tribute', tributeTeam(p), Math.max(0, n) * 1200))
      return 1
    })))))
  // Rewards of the quest book: the tribute of the decree, or another delivery that the Emperor counts as one
  const decree = fn => c => {
    const p = A.PLAYER.getResult(c, 'player')
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_decree').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e))
    .executes(decree(tributeBook))
    .then(C.literal('export').executes(decree((s, p) => tributeWrite(s, 'dune_tribute', tributeTeam(p), 0))))))
})
