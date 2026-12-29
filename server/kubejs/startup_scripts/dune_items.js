StartupEvents.registry('item', e => {
  e.create('dune:plasteel_sheet').displayName('Plasteel Sheet')
  e.create('dune:solari').displayName('Solari').maxStackSize(64)
  e.create('dune:holtzman_shield').displayName('Holtzman Shield').maxStackSize(1).maxDamage(600).rarity('rare')
  e.create('dune:water_ring').displayName('Water Ring')
  e.create('dune:literjon').displayName('Literjon').maxStackSize(16)
  // The body of a fallen fighter, carried to the death-still of a sietch (server_scripts/dune_deathstill.js)
  e.create('dune:fallen_body').displayName('Fallen Body').maxStackSize(4)
  e.create('dune:sapho').displayName('Sapho Juice').maxStackSize(16)
    .food(f => f.nutrition(1).saturation(0.5).alwaysEdible())
  e.create('dune:imperial_disc').displayName('Sardaukar Disc').maxStackSize(16).rarity('uncommon')
  e.create('dune:poison_vial').displayName('Chaumurky').maxStackSize(16)
  e.create('dune:antidote').displayName('Antidote').maxStackSize(16)
  e.create('dune:snooper').displayName('Poison Snooper').maxStackSize(1)
  e.create('dune:maker_hook').displayName('Maker Hook').maxStackSize(1)
  e.create('dune:fremkit').displayName('Fremkit').maxStackSize(1)
  e.create('dune:contraband_crate').displayName('Sealed Crate').maxStackSize(1)
  e.create('dune:thumper').displayName('Thumper').maxStackSize(16)
  e.create('dune:family_atomics').displayName('Family Atomics').maxStackSize(1).rarity('epic')
  e.create('dune:little_maker').displayName('Young Maker').maxStackSize(1).rarity('rare')
  e.create('dune:water_of_life').displayName('Water of Life').maxStackSize(1).rarity('epic').tooltip(Text.translate('dune.wkr.tip').gray())

  // The front (server_scripts/dune_front.js): muster orders, one per House and one for mercenaries
  const levees = { atreides: 'Atreides', harkonnen: 'Harkonnen', corrino: 'Corrino', fremen: 'Fremen', smugglers: 'Smugglers', mercenary: 'Mercenaries' }
  Object.keys(levees).forEach(m => e.create('dune:muster_' + m).displayName('Muster Order: ' + levees[m]).maxStackSize(16))
  e.create('dune:command_baton').displayName('Command Baton').maxStackSize(1)
  e.create('dune:front_charge').displayName('Sapper Charge').maxStackSize(16)

  // House flags: great mast, carried standard, pennant (3D rendering by the dune_pillards mod)
  const maisons = { harkonnen: 'Harkonnen', atreides: 'Atreides', fremen: 'Fremen', corrino: 'Corrino', contrebande: 'Smuggler', bene_gesserit: 'Bene Gesserit' }
  Object.keys(maisons).forEach(m => {
    e.create('dune:mat_' + m).displayName(maisons[m] + ' Flagpole').maxStackSize(16)
    e.create('dune:etendard_' + m).displayName(maisons[m] + ' War Standard').maxStackSize(1)
    e.create('dune:fanion_' + m).displayName(maisons[m] + ' Pennant').maxStackSize(16)
  })
  // The Spacing Guild is not a House: same flags, its own lines
  e.create('dune:mat_guild').displayName('Spacing Guild Flagpole').maxStackSize(16)
  e.create('dune:etendard_guild').displayName('Spacing Guild War Standard').maxStackSize(1)
  e.create('dune:fanion_guild').displayName('Spacing Guild Pennant').maxStackSize(16)

  // Fremen cloak over the stillsuit (dune_pillards mod, server_scripts/dune_jubba.js)
  e.create('dune:jubba').displayName('Jubba').maxStackSize(1)
  e.create('dune:jubba_linen').displayName('Linen Jubba').maxStackSize(1)

  // Blades: [name, tier, damage, speed, durability]
  const lames = {
    lame_harkonnen: ['Harkonnen Dirk', 'iron', 3, -2.1, 700],
    lame_sardaukar: ['Sardaukar Blade', 'diamond', 4, -2.4, 1200],
    lame_atreides: ['Atreides Saber', 'iron', 4, -2.3, 800],
    lame_synoche: ['Synoche Saber', 'iron', 4, -2.3, 800],
    lame_kindjal: ['Kindjal', 'iron', 2, -1.8, 500],
    lame_crys: ['Crysknife', 'diamond', 3, -1.7, 1500],
    lame_contrebande: ['Smuggler Cutlass', 'iron', 3, -2.4, 450],
    lame_gom_jabbar: ['Gom Jabbar', 'iron', 0, -1.4, 250],  // weak needle, its poison does the work (server_scripts/dune_armes.js)
    lame_rapiere: ['Swordmaster Rapier', 'iron', 3, -1.9, 900],   // riposte: server_scripts/dune_fence.js
    lame_slip_tip: ['Slip-tip', 'iron', 1, -1.5, 350]             // the left-hand blade, same file
  }
  Object.keys(lames).forEach(n => {
    const l = lames[n]
    e.create('dune:' + n, 'sword').displayName(l[0]).tier(l[1]).attackDamageBaseline(l[2]).speedBaseline(l[3]).maxDamage(l[4])
  })
  e.create('dune:fusil_maula').displayName('Maula Pistol').maxStackSize(1)
  e.create('dune:fusil_lasgun').displayName('Lasgun').maxStackSize(1)
  e.create('dune:fusil_synoche').displayName('Synoche Rifle').maxStackSize(1)
  e.create('dune:stone_burner').displayName('Stone Burner').maxStackSize(1)
  e.create('dune:fusil_harkonnen').displayName('Harkonnen Dart Rifle').maxStackSize(1)
  e.create('dune:fusil_pistolet_harkonnen').displayName('Harkonnen Dart Pistol').maxStackSize(1)
  e.create('dune:fusil_sardaukar').displayName('Sardaukar Gun').maxStackSize(1)
  e.create('dune:hunter_seeker').displayName('Hunter-Seeker').maxStackSize(16)
})

// Wind trap: camp block, condenses water (logic in server_scripts/dune_survival.js)
StartupEvents.registry('block', e => {
  e.create('dune:windtrap').displayName('Windtrap')
    .soundType('metal').hardness(3).resistance(6).requiresTool(true)
    .notSolid() // recessed louvres: light must reach the inner faces
    .tagBlock('minecraft:mineable/pickaxe')
  // Stilltent: ribbed shelter, wider than its block, so nothing to bump into (logic in server_scripts/dune_survival.js)
  e.create('dune:stilltent', 'cardinal').displayName('Stilltent')
    .soundType('wool').hardness(0.5).resistance(1)
    .notSolid().noCollision().box(0, 0, 0, 16, 14, 16)
  // Glowglobe: a lamp on suspensors, placed anywhere or following its owner (server_scripts/dune_glowglobe.js)
  e.create('dune:glowglobe', 'cardinal').displayName('Glowglobe')
    .soundType('glass').hardness(0.2).resistance(1).lightLevel(1.0)
    .notSolid().noCollision().box(5, 5, 5, 11, 11, 11)
  // Death-still of the sietch: placed by server_scripts/dune_deathstill.js, cannot be broken or taken
  e.create('dune:death_still').displayName('Death-Still')
    .soundType('metal').hardness(-1).resistance(3600000)
    .notSolid()
    // Its shape follows the model (tools/gen_props_relief.py): the low vat, the rounded back, the water skin at one end
    .box(-7.5, 0, 2, 19.5, 8.4, 14).box(-5.5, 8.4, 3, 17.5, 13, 13).box(19.5, 0, 5, 24, 9, 11)
  // Drum sand: resonates underfoot and calls the worm. Soft sand: you sink into it.
  e.create('dune:drum_sand').displayName('Drum Sand')
    .soundType('sand').hardness(0.6).tagBlock('minecraft:mineable/shovel')
  e.create('dune:soft_sand').displayName('Soft Sand')
    .soundType('sand').hardness(0.4).tagBlock('minecraft:mineable/shovel')
})
