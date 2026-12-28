// Small gaps of the wiki: the recipes, the Ecaz fogwood of the merchants, and the bowl given back after the rice.
// Items and blocks: startup_scripts/dune_wikismall_items.js. The books found in chests: tools/wikismall_assets.py.

// How many pages each written book has; its texts are dune.wks.<book>.p<n>
const WKS_PAGES = { bible: 6, plants: 3, storms: 3 }

// A vanilla written book (it can be read in hand or on a lectern), translated by the reader's own game
function wksBook(book) {
  const pages = []
  for (let i = 1; i <= WKS_PAGES[book]; i++) pages.push('{"translate":"dune.wks.' + book + '.p' + i + '"}')
  const titles = { bible: 'Orange Catholic Bible', plants: 'Filmbook: Plants', storms: 'Filmbook: Storms' }
  return {
    id: 'minecraft:written_book', count: 1,
    components: {
      'minecraft:written_book_content': { title: titles[book], author: book == 'bible' ? 'C.E.T.' : 'Arrakis', pages: pages },
      'minecraft:custom_name': '{"translate":"dune.wks.book.' + book + '","italic":false}'
    }
  }
}

ServerEvents.recipes(e => {
  const write = (book, items) => e.custom({ type: 'minecraft:crafting_shapeless', category: 'misc',
    ingredients: items.map(id => ({ item: id })), result: wksBook(book) }).id('dune:wks_' + book)
  write('bible', ['minecraft:book', 'minecraft:orange_dye', 'dunemm:spice'])
  write('plants', ['minecraft:book', 'minecraft:redstone', 'minecraft:dead_bush'])
  write('storms', ['minecraft:book', 'minecraft:redstone', 'minecraft:sand'])

  // a crate of the trade run (dune_routes.js) can be opened instead of sold; nothing closes it again
  e.shapeless('8x dune:wks_pundi_rice', ['dune:cargo_rice']).id('dune:wks_open_rice')
  e.shapeless('4x dune:wks_whale_fur', ['dune:cargo_fur']).id('dune:wks_open_fur')
  e.shapeless('dune:wks_pundi_bowl', ['minecraft:bowl', 'dune:wks_pundi_rice', 'dune:wks_pundi_rice', 'dunemm:spice']).id('dune:wks_pundi_bowl')
  e.shaped('dune:wks_fur_rug', ['FF', 'FF'], { F: 'dune:wks_whale_fur' }).id('dune:wks_fur_rug')

  e.shaped('dune:wks_dictatel', [' G ', 'PRP', 'KKK'], { G: 'minecraft:glass_pane', P: 'minecraft:paper', R: 'minecraft:redstone', K: 'minecraft:copper_ingot' }).id('dune:wks_dictatel')
  e.shaped('2x dune:wks_silo', ['SSS', 'SBS', 'SSS'], { S: 'create:iron_sheet', B: 'minecraft:barrel' }).id('dune:wks_silo')
  e.shaped('dune:wks_silo_cap', [' C ', 'SSS'], { S: 'create:iron_sheet', C: 'minecraft:copper_ingot' }).id('dune:wks_silo_cap')
  e.shaped('dune:wks_hiereg', [' W ', 'WSW'], { W: 'minecraft:brown_wool', S: 'minecraft:stick' }).id('dune:wks_hiereg')
  e.shaped('dune:wks_imperial_tent', [' G ', 'WRW', 'WSW'], { G: 'minecraft:gold_ingot', W: 'minecraft:white_wool', R: 'minecraft:red_wool', S: 'minecraft:stick' }).id('dune:wks_imperial_tent')
})

// Added to the offers of a caravan (dune_factions.js): Ecaz fogwood is only bought, never made
function wksOffers(f, r, o, list) {
  if (f == 'smugglers' || f == 'corrino') list.push(o(20, 'dune:wks_fogwood', 1, 2))
}

ItemEvents.foodEaten('dune:wks_pundi_bowl', e => {
  if (e.player) e.player.give('minecraft:bowl')
})
