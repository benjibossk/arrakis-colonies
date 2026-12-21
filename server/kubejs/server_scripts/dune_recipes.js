ServerEvents.recipes(e => {
  const I = id => ({ item: id })
  e.custom({ type: 'create:crushing', ingredients: [I('dunemm:spice_sand')], processing_time: 150,
    results: [{ id: 'dunemm:spice', count: 2 }, { id: 'minecraft:sand', chance: 0.5 }] })
  e.custom({ type: 'create:pressing', ingredients: [I('dunemm:plasteel_ingot')], results: [{ id: 'dune:plasteel_sheet' }] })
  e.custom({ type: 'create:mixing', heat_requirement: 'heated',
    ingredients: [I('dunemm:spice'), I('dunemm:spice'), I('dunemm:spice'), I('minecraft:coal')],
    results: [{ id: 'dunemm:spice_fuel' }] })
  e.custom({ type: 'create:mechanical_crafting', accept_mirrored: false,
    pattern: [' SSS ', 'SPEPS', 'SEBES', 'SPEPS', ' SSS '],
    key: { S: I('dune:plasteel_sheet'), P: I('create:precision_mechanism'), E: I('dunemm:spice'), B: I('minecraft:diamond_block') },
    result: { id: 'dune:holtzman_shield' } })
  // marteleur : on utilise le bloc fonctionnel sandworm_mod:thumper (recette du mod)
  e.shaped('dune:windtrap', ['PBP', 'PTP', 'PSP'], { P: 'dune:plasteel_sheet', B: 'minecraft:iron_bars', T: 'create:fluid_tank', S: 'create:shaft' })
  e.shaped('dune:maker_hook', ['  P', ' S ', 'S  '], { P: 'dunemm:wormteeth', S: 'minecraft:stick' })
  e.shaped('3x dune:water_ring', [' C ', 'C C', ' C '], { C: 'minecraft:copper_ingot' })
  e.shapeless('dune:literjon', ['minecraft:glass_bottle', 'dunemm:plastic_fibers'])
})

// Armes et drapeaux des Maisons
ServerEvents.recipes(e => {
  const P = 'dune:plasteel_sheet', F = 'minecraft:iron_ingot', B = 'minecraft:stick', C = 'minecraft:leather'
  const O = 'minecraft:gold_ingot', K = 'minecraft:copper_ingot'
  e.shaped('dune:lame_harkonnen', ['PP', 'PP', 'NB'], { P: P, N: 'minecraft:black_dye', B: B })
  e.shaped('dune:lame_sardaukar', [' P ', ' P ', 'OBO'], { P: P, O: O, B: B })
  e.shaped('dune:lame_atreides', [' P ', ' P ', 'VBK'], { P: P, V: 'minecraft:green_dye', K: K, B: B })
  e.shaped('dune:lame_kindjal', ['P', 'C', 'B'], { P: P, C: C, B: B })
  e.shaped('dune:lame_crys', ['D', 'D', 'C'], { D: 'dunemm:wormteeth', C: C })
  e.shaped('dune:lame_contrebande', [' F', 'FF', 'BC'], { F: F, B: B, C: C })
  e.shaped('dune:fusil_maula', ['PPK', 'CRB'], { P: P, K: K, C: C, R: 'minecraft:redstone', B: B })
  e.shaped('dune:fusil_lasgun', ['PPG', 'QRP', 'C  '], { P: P, G: 'minecraft:glass_pane', Q: 'minecraft:diamond', R: 'minecraft:redstone_block', C: C })
  const laines = { harkonnen: ['black', 'red'], atreides: ['green', 'white'], fremen: ['orange', 'brown'], corrino: ['purple', 'yellow'], contrebande: ['gray', 'cyan'] }
  Object.keys(laines).forEach(m => {
    const L = 'minecraft:' + laines[m][0] + '_wool', T = 'minecraft:' + laines[m][1] + '_dye'
    e.shaped('dune:fanion_' + m, ['LT', 'L '], { L: L, T: T })
    e.shaped('dune:etendard_' + m, ['BLL', 'BTL', 'B  '], { B: B, L: L, T: T })
    e.shaped('dune:mat_' + m, ['FLL', 'FTL', 'F  '], { F: F, L: L, T: T })
  })
})
