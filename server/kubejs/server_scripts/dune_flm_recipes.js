// Recipes of the Cinder Rake and its sled (dune_flm.js). The items are inert while the lot is closed.
ServerEvents.recipes(e => {
  e.shaped('dune:flm_rake', ['PIF', ' L '], { P: 'dune:plasteel_sheet', I: 'minecraft:iron_ingot', F: 'minecraft:flint_and_steel', L: 'minecraft:leather' })
  e.shaped('dune:flm_sled', ['BPB', 'III'], { B: 'minecraft:bucket', P: 'dune:plasteel_sheet', I: 'minecraft:iron_ingot' })
})
