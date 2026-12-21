StartupEvents.registry('item', e => {
  e.create('dune:plasteel_sheet').displayName('Plasteel Sheet')
  e.create('dune:solari').displayName('Solari').maxStackSize(64)
  e.create('dune:holtzman_shield').displayName('Holtzman Shield').maxStackSize(1).rarity('rare')
  e.create('dune:water_ring').displayName('Water Ring')
  e.create('dune:literjon').displayName('Literjon').maxStackSize(16)
    .food(f => f.nutrition(1).saturation(0.5).alwaysEdible())
  e.create('dune:maker_hook').displayName('Maker Hook').maxStackSize(1)
  e.create('dune:thumper').displayName('Thumper').maxStackSize(16)

  // Drapeaux des Maisons : grand mat, etendard porte, fanion (rendu 3D par le mod dune_pillards)
  const maisons = { harkonnen: 'Harkonnen', atreides: 'Atreides', fremen: 'Fremen', corrino: 'Corrino', contrebande: 'Smuggler' }
  Object.keys(maisons).forEach(m => {
    e.create('dune:mat_' + m).displayName(maisons[m] + ' Flagpole').maxStackSize(16)
    e.create('dune:etendard_' + m).displayName(maisons[m] + ' War Standard').maxStackSize(1)
    e.create('dune:fanion_' + m).displayName(maisons[m] + ' Pennant').maxStackSize(16)
  })

  // Lames : [nom, palier, degats, vitesse, durabilite]
  const lames = {
    lame_harkonnen: ['Harkonnen Cleaver', 'iron', 5, -2.8, 700],
    lame_sardaukar: ['Sardaukar Blade', 'diamond', 4, -2.4, 1200],
    lame_atreides: ['Atreides Saber', 'iron', 4, -2.3, 800],
    lame_kindjal: ['Kindjal', 'iron', 2, -1.8, 500],
    lame_crys: ['Crysknife', 'diamond', 3, -1.7, 1500],
    lame_contrebande: ['Smuggler Cutlass', 'iron', 3, -2.4, 450]
  }
  Object.keys(lames).forEach(n => {
    const l = lames[n]
    e.create('dune:' + n, 'sword').displayName(l[0]).tier(l[1]).attackDamageBaseline(l[2]).speedBaseline(l[3]).maxDamage(l[4])
  })
  e.create('dune:fusil_maula').displayName('Maula Pistol').maxStackSize(1)
  e.create('dune:fusil_lasgun').displayName('Lasgun').maxStackSize(1)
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
