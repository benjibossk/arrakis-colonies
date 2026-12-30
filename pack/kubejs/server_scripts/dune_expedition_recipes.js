// Recipes of the things of the expeditions (startup_scripts/dune_expedition_blocks.js). The dye makes the House.
ServerEvents.recipes(e => {
  let dye = { atreides: 'green', harkonnen: 'red', corrino: 'purple', fremen: 'orange', bene_gesserit: 'black', contrebande: 'brown', guild: 'yellow', synoche: 'white' }
  Object.keys(dye).forEach(h => e.shaped('dune:parcel_crate_' + h, ['LSL', 'DB ', 'LSL'],
    { L: 'minecraft:leather', S: 'create:iron_sheet', B: 'minecraft:barrel', D: 'minecraft:' + dye[h] + '_dye' }))
  e.shaped('dune:survey_beacon', [' G ', 'CRC', ' S '], { G: 'minecraft:glowstone_dust', C: 'create:copper_sheet', R: 'minecraft:redstone', S: 'create:shaft' })
  e.shaped('dune:seed_box', ['SSS', 'LGL', 'LLL'], { S: '#c:seeds', L: 'minecraft:leather', G: 'minecraft:glass_bottle' })
})
