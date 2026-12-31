// Chronicle Caravans: smuggler caravans walk between the cairns that players place on Arrakis.
// The mod runs there through our patch in dune-pillards; its wares are in config/dune-caravans.json.
ServerEvents.recipes(e => {
  // the author's recipes ask for emeralds, leads and overworld goods
  e.remove({ mod: 'chroniclecaravans' })
  let caravan = (name, ingredients) => e.shapeless('chroniclecaravans:' + name, ingredients).id('dune:commerce/' + name)
  caravan('caravan_atlas', ['dune:filmbook', 'dune:solari'])
  caravan('hitching_post', ['#minecraft:wooden_fences', 'minecraft:iron_ingot', 'dune:plasteel_sheet'])
  caravan('inn_sign', ['dune:glowglobe', 'dune:literjon', 'dune:solari'])
  caravan('loading_dock', ['minecraft:barrel', 'minecraft:hopper', 'dune:plasteel_sheet'])
  caravan('relay_charter', ['minecraft:paper', '2x dune:solari', 'dune:plasteel_sheet'])
  caravan('trading_post', ['minecraft:chest', 'minecraft:comparator', 'dune:plasteel_sheet', 'dune:solari'])
  e.shaped('chroniclecaravans:milestone', [' L ', ' E ', 'SSS'], {
    L: 'dune:glowglobe',
    E: 'dune:solari',
    S: 'minecraft:smooth_sandstone'
  }).id('dune:commerce/milestone')
})
