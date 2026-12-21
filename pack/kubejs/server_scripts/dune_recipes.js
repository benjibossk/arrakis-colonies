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
