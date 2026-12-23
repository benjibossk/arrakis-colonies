// Imperial tax: the "The imperial order" / "Export" quest resets dune_tax to 0.
// Each game day, +1 for players already under decree. 2 = warning, 3+ = Sardaukar raid.
ServerEvents.loaded(e => {
  e.server.runCommandSilent('scoreboard objectives add dune_tax dummy ' + TJ('imperium.tax_objective'))
})

// The three men sent for an unpaid tribute, by rank: a Levenbrech, a Bator and the Bashar who leads them.
const SARDAUKAR_SQUAD = [
  { rank: 'levenbrech', type: 'campshieldmaiden', at: -6, hp: 36 },
  { rank: 'bator', type: 'campnorsemenchief', at: 6, hp: 40 },
  { rank: 'bashar', type: 'campnorsemenchief', at: 8, hp: 48 }
]
const summonSardaukar = m => `summon minecolonies:${m.type} ~${m.at} ~ ~${-m.at} {CustomName:'{"translate":"entity.dune.sardaukar_${m.rank}","color":"dark_red","bold":true}',CustomNameVisible:1b,` +
  `Tags:["sardaukar"],PersistenceRequired:1b,attributes:[{id:"minecraft:generic.max_health",base:${m.hp}d},{id:"minecraft:generic.movement_speed",base:0.3d},{id:"minecraft:generic.attack_damage",base:7d},{id:"minecraft:generic.armor",base:20d},{id:"minecraft:generic.armor_toughness",base:12d}],Health:${m.hp}f,` +
  `HandItems:[{id:"dune:lame_sardaukar",count:1},{}],HandDropChances:[0.05f,0f],` +
  `DeathLootTable:"dune:entities/sardaukar"}`

function sendSardaukar(s, p) {
  s.runCommandSilent(`title ${p.username} title ${TJ('imperium.sardaukar_title', 'dark_red')}`)
  s.runCommandSilent(`title ${p.username} subtitle ${TJ('imperium.sardaukar_sub', 'gray')}`)
  SARDAUKAR_SQUAD.forEach(m => s.runCommandSilent(`execute at ${p.username} positioned over motion_blocking run ${summonSardaukar(m)}`))
  s.runCommandSilent(`scoreboard players set ${p.username} dune_tax 1`)
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 24000 != 0) return
  s.runCommandSilent('scoreboard players add @a[scores={dune_tax=0..}] dune_tax 1')
  s.runCommandSilent('title @a[scores={dune_tax=2}] actionbar ' + TJ('imperium.tribute_warning', 'gold'))
  s.players.forEach(p => {
    // the Emperor does not tax his own House
    if (getFaction(p) === 'corrino') { s.runCommandSilent(`execute if score ${p.username} dune_tax matches 1.. run scoreboard players set ${p.username} dune_tax 0`); return }
    const raid = resultat(s, `execute if entity @a[name=${p.username},scores={dune_tax=3..}]`)
    if (!raid) return
    sendSardaukar(s, p)
  })
})

// ---------- the Bashar of the Kaitain spaceport: where one stands, and paying on the spot ----------
const TRIBUTE_SPICE = 64
// Days counted since the last tribute, -1 for somebody under no decree. Not from inside a command (delayed there).
function tributeDays(s, p) {
  if (!resultat(s, `execute if score ${p.username} dune_tax matches 0..`)) return -1
  return resultat(s, `scoreboard players get ${p.username} dune_tax`)
}
function basharSays(p, text) {
  p.tell(Text.translate('entity.dune.npc_sardaukar_bashar').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray')))
}
function basharNear(p) {
  return p.level.getEntities().find(en => en.tags.contains('dune_npc_sardaukar_bashar') && en.distanceToSqr(p) < 64)
}
function payTribute(s, p) {
  if (!p.isAlive()) return
  if (!basharNear(p)) { p.tell(TR('imperium.bashar_far').color('red')); return }
  const days = tributeDays(s, p)
  if (days < 0) { basharSays(p, TR('imperium.bashar_free')); return }
  if (days == 0) { basharSays(p, TR('imperium.bashar_paid', 3)); return }
  const has = dvCount(p, 'dunemm:spice')
  if (has < TRIBUTE_SPICE) { basharSays(p, TR('imperium.bashar_short', TRIBUTE_SPICE, has)); return }
  dvTake(p, 'dunemm:spice', TRIBUTE_SPICE)
  s.runCommandSilent(`scoreboard players set ${p.username} dune_tax 0`)
  basharSays(p, TR('imperium.bashar_done', 3))
}

ItemEvents.entityInteracted(e => {
  const p = e.player
  if (!p || !e.server || String(e.target.type) !== 'easy_npc:humanoid' || !e.target.tags.contains('dune_npc_sardaukar_bashar')) return
  if (String(e.hand) !== 'MAIN_HAND') return
  if (homePlanet(p) !== '' && getFaction(p) === 'corrino') return // he gives the mission first (dune_homeworld.js)
  const days = tributeDays(e.server, p)
  if (days < 0) { basharSays(p, TR('imperium.bashar_free')); return }
  if (days == 0) { basharSays(p, TR('imperium.bashar_paid', 3)); return }
  basharSays(p, TR('imperium.bashar_due', Math.max(1, 3 - days)))
  dvTellraw(e.server, p, [dvButton('imperium.bashar_button', 'gold', '/dune_tribute', TRIBUTE_SPICE)])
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
    // operators: the raid at once, to test it
    .then(C.literal('raid').requires(s => s.hasPermission(2)).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const p = A.PLAYER.getResult(c, 'player')
      p.server.scheduleInTicks(1, () => sendSardaukar(p.server, p))
      return 1
    }))))
})
