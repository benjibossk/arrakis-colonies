// Imperial tax: the "The imperial order" / "Export" quest resets dune_tax to 0.
// Each game day, +1 for players already under decree. 2 = warning, 3+ = Sardaukar raid.
ServerEvents.loaded(e => {
  e.server.runCommandSilent('scoreboard objectives add dune_tax dummy ' + TJ('imperium.tax_objective'))
})

const invoquerSardaukar = (n) => `summon minecraft:husk ~${n} ~ ~${-n} {CustomName:'{"text":"Sardaukar","color":"dark_red","bold":true}',` +
  `Tags:["sardaukar"],PersistenceRequired:1b,CanBreakDoors:1b,attributes:[{id:"minecraft:generic.max_health",base:40d},{id:"minecraft:generic.movement_speed",base:0.3d},{id:"minecraft:generic.attack_damage",base:7d},{id:"minecraft:generic.armor",base:20d},{id:"minecraft:generic.armor_toughness",base:12d}],Health:40f,` +
  `HandItems:[{id:"dune:lame_sardaukar",count:1},{}],HandDropChances:[0.05f,0f],` +
  `DeathLootTable:"dune:entities/sardaukar"}`

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 24000 != 0) return
  s.runCommandSilent('scoreboard players add @a[scores={dune_tax=0..}] dune_tax 1')
  s.runCommandSilent('title @a[scores={dune_tax=2}] actionbar ' + TJ('imperium.tribute_warning', 'gold'))
  s.players.forEach(p => {
    const raid = s.runCommandSilent(`execute if entity ${p.username}[scores={dune_tax=3..}]`)
    if (!raid) return
    s.runCommandSilent(`title ${p.username} title ${TJ('imperium.sardaukar_title', 'dark_red')}`)
    s.runCommandSilent(`title ${p.username} subtitle ${TJ('imperium.sardaukar_sub', 'gray')}`)
    for (const n of [6, -6, 8]) s.runCommandSilent(`execute at ${p.username} positioned over motion_blocking run ${invoquerSardaukar(n)}`)
    s.runCommandSilent(`scoreboard players set ${p.username} dune_tax 1`)
  })
})
