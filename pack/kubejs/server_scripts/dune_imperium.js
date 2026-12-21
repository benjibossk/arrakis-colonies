// Taxe impériale : la quête "L'ordre impérial" / "Export" remet dune_tax à 0.
// Chaque jour de jeu, +1 pour les joueurs déjà sous décret. 2 = avertissement, 3+ = raid Sardaukar.
ServerEvents.loaded(e => {
  e.server.runCommandSilent('scoreboard objectives add dune_tax dummy "Taxe impériale (jours)"')
})

const SARDAUKAR = (n) => `summon minecraft:husk ~${n} ~ ~${-n} {CustomName:'{"text":"Sardaukar","color":"dark_red","bold":true}',` +
  `PersistenceRequired:1b,CanBreakDoors:1b,attributes:[{id:"minecraft:generic.max_health",base:40d},{id:"minecraft:generic.movement_speed",base:0.3d},{id:"minecraft:generic.attack_damage",base:7d}],Health:40f,` +
  `ArmorItems:[{id:"minecraft:netherite_boots",count:1},{id:"minecraft:netherite_leggings",count:1},{id:"minecraft:netherite_chestplate",count:1},{id:"minecraft:netherite_helmet",count:1}],` +
  `HandItems:[{id:"minecraft:netherite_sword",count:1},{}],ArmorDropChances:[0f,0f,0f,0f],HandDropChances:[0.05f,0f],` +
  `DeathLootTable:"dune:entities/sardaukar"}`

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 24000 != 0) return
  s.runCommandSilent('scoreboard players add @a[scores={dune_tax=0..}] dune_tax 1')
  s.runCommandSilent('title @a[scores={dune_tax=2}] actionbar {"text":"L\'Empereur attend son épice. Payez le tribut avant demain.","color":"gold"}')
  s.players.forEach(p => {
    const raid = s.runCommandSilent(`execute if entity ${p.username}[scores={dune_tax=3..}]`)
    if (!raid) return
    s.runCommandSilent(`title ${p.username} title {"text":"Les Sardaukar !","color":"dark_red"}`)
    s.runCommandSilent(`title ${p.username} subtitle {"text":"Le tribut n'a pas été payé","color":"gray"}`)
    for (const n of [6, -6, 8]) s.runCommandSilent(`execute at ${p.username} positioned over motion_blocking run ${SARDAUKAR(n)}`)
    s.runCommandSilent(`scoreboard players set ${p.username} dune_tax 1`)
  })
})
