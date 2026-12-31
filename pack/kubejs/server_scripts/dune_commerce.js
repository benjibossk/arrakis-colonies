// Caravan mods of the pack (Chronicle Caravans, Trade Post).
// Chronicle Caravans runs on Arrakis through our patch in dune-pillards. It stays closed until
// its looks have been checked in game: then set DUNE_CARAVANS_OPEN to true and, in
// config/chroniclecaravans-common.toml, villageStops if village bells should be stops.
const DUNE_CARAVANS_OPEN = false

ServerEvents.recipes(e => {
  // the author's recipes ask for emeralds, leads and overworld goods
  e.remove({ mod: 'chroniclecaravans' })
  if (DUNE_CARAVANS_OPEN) {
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
  }

  // Trade Post: the only cross-dimension link is overworld to nether, both closed
  e.remove({ id: 'mctradepost:dimensional_linkage' })
  // Trade Post: no pet shop on Arrakis, and no wishing well animals (their rituals are closed
  // too, see data/mctradepost/rituals)
  e.remove({ id: 'mctradepost:blockhutpetshop' })
  ;['chicken', 'cow', 'horse', 'pig', 'sheep'].forEach(animal => e.remove({ id: 'mctradepost:wish_gathering_' + animal }))
})
