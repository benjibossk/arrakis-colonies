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
  // thumper: we use the functional block sandworm_mod:thumper (the mod's recipe)
  e.shaped('dune:windtrap', ['PBP', 'PTP', 'PSP'], { P: 'minecraft:copper_ingot', B: 'minecraft:iron_ingot', T: 'minecraft:bucket', S: 'minecraft:iron_ingot' })
  e.shaped('dune:maker_hook', ['  P', ' S ', 'S  '], { P: 'dunemm:wormteeth', S: 'minecraft:stick' })
  e.shaped('3x dune:water_ring', [' C ', 'C C', ' C '], { C: 'minecraft:copper_ingot' })
  e.shapeless('dune:literjon', ['minecraft:glass_bottle', 'dunemm:plastic_fibers'])
  e.shaped('dune:stilltent', ['FLF', 'LRL', 'FLF'], { F: 'dunemm:plastic_fibers', L: 'minecraft:leather', R: 'dune:water_ring' })
  e.shapeless('dune:fremkit', ['dune:stilltent', 'dune:literjon', 'dune:literjon', 'sandworm_mod:thumper', 'minecraft:compass', 'minecraft:leather'])
})

// House weapons and flags
ServerEvents.recipes(e => {
  const P = 'dune:plasteel_sheet', F = 'minecraft:iron_ingot', B = 'minecraft:stick', C = 'minecraft:leather'
  const O = 'minecraft:gold_ingot', K = 'minecraft:copper_ingot'
  e.shaped('dune:lame_harkonnen', ['PP', 'P ', 'NB'], { P: P, N: 'minecraft:black_dye', B: B })
  e.shaped('dune:lame_sardaukar', [' P ', ' P ', 'OBO'], { P: P, O: O, B: B })
  e.shaped('dune:lame_atreides', [' P ', ' P ', 'VBK'], { P: P, V: 'minecraft:green_dye', K: K, B: B })
  e.shaped('dune:lame_kindjal', ['P', 'C', 'B'], { P: P, C: C, B: B })
  e.shaped('dune:lame_crys', ['D', 'D', 'C'], { D: 'dunemm:wormteeth', C: C })
  e.shaped('dune:lame_contrebande', [' F', 'FF', 'BC'], { F: F, B: B, C: C })
  e.shaped('dune:lame_gom_jabbar', ['P', 'S', 'N'], { P: P, S: 'minecraft:spider_eye', N: 'minecraft:black_dye' })
  e.shaped('dune:fusil_maula', ['PPK', 'CRB'], { P: P, K: K, C: C, R: 'minecraft:redstone', B: B })
  e.shaped('dune:fusil_lasgun', ['PPG', 'QRP', 'C  '], { P: P, G: 'minecraft:glass_pane', Q: 'minecraft:diamond', R: 'minecraft:redstone_block', C: C })
  e.shaped('dune:fusil_harkonnen', ['PPP', 'NRP', 'B  '], { P: P, N: 'minecraft:black_dye', R: 'minecraft:redstone', B: B })
  e.shaped('dune:fusil_pistolet_harkonnen', ['PPN', 'BR '], { P: P, N: 'minecraft:black_dye', R: 'minecraft:redstone', B: B })
  e.shaped('2x dune:hunter_seeker', [' P ', 'SRG', ' P '], { P: P, S: 'minecraft:spider_eye', R: 'minecraft:redstone', G: 'minecraft:glass_pane' })
  const laines = { harkonnen: ['black', 'red'], atreides: ['green', 'white'], fremen: ['orange', 'brown'], corrino: ['purple', 'yellow'], contrebande: ['gray', 'cyan'], bene_gesserit: ['black', 'white'] }
  Object.keys(laines).forEach(m => {
    const L = 'minecraft:' + laines[m][0] + '_wool', T = 'minecraft:' + laines[m][1] + '_dye'
    e.shaped('dune:fanion_' + m, ['LT', 'L '], { L: L, T: T })
    e.shaped('dune:etendard_' + m, ['BLL', 'BTL', 'B  '], { B: B, L: L, T: T })
    e.shaped('dune:mat_' + m, ['FLL', 'FTL', 'F  '], { F: F, L: L, T: T })
  })
})
