StartupEvents.registry('item', e => {
  e.create('dune:plasteel_sheet').displayName('Plasteel Sheet')
  e.create('dune:solari').displayName('Solari').maxStackSize(64)
  e.create('dune:holtzman_shield').displayName('Holtzman Shield').maxStackSize(1).rarity('rare')
  e.create('dune:water_ring').displayName('Water Ring')
  e.create('dune:literjon').displayName('Literjon').maxStackSize(16)
    .food(f => f.nutrition(1).saturation(0.5).alwaysEdible())
  e.create('dune:maker_hook').displayName('Maker Hook').maxStackSize(1)
  e.create('dune:thumper').displayName('Thumper').maxStackSize(16)
})

// Piège à vent : bloc du camp, condense l'eau (logique dans server_scripts/dune_survival.js)
StartupEvents.registry('block', e => {
  e.create('dune:windtrap').displayName('Windtrap')
    .soundType('metal').hardness(3).resistance(6).requiresTool(true)
    .tagBlock('minecraft:mineable/pickaxe')
  // Sable tambour : résonne sous les pas et appelle le ver. Sable mou : on s'y enfonce.
  e.create('dune:drum_sand').displayName('Drum Sand')
    .soundType('sand').hardness(0.6).tagBlock('minecraft:mineable/shovel')
  e.create('dune:soft_sand').displayName('Soft Sand')
    .soundType('sand').hardness(0.4).tagBlock('minecraft:mineable/shovel')
})
