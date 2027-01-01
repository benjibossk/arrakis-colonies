// Recipes of the faction armour sets (items: startup_scripts/dune_armures.js).
// Vanilla armour shapes with one faction ingredient (D) in the middle, so nothing collides.

ServerEvents.recipes(e => {
  const P = 'dune:plasteel_sheet'
  // faction: [body material, faction ingredient]
  const tissus = {
    atreides: [P, 'minecraft:green_dye'],
    harkonnen: [P, 'minecraft:red_dye'],
    corrino: [P, 'minecraft:gold_ingot'],
    fremen: ['minecraft:leather', 'dunemm:plastic_fibers'],
    smugglers: ['minecraft:leather', 'minecraft:iron_ingot'],
    bene_gesserit: ['minecraft:black_wool', 'dunemm:plastic_fibers']
  }
  const formes = { helmet: ['MMM', 'MDM'], chestplate: ['M M', 'MDM', 'MMM'], leggings: ['MMM', 'MDM', 'M M'], boots: ['MDM', 'M M'] }
  Object.keys(tissus).forEach(f => {
    Object.keys(formes).forEach(p => {
      e.shaped('dune:' + f + '_' + p, formes[p], { M: tissus[f][0], D: tissus[f][1] })
    })
  })
  // The ladder (DUNE_TIERS in startup_scripts/dune_armures.js): each step is made from the piece below. The two last ones are forged
  // at the smithing table, which keeps the enchantments: the pennant and a diamond, then the war standard and a tooth of the worm.
  ;['atreides', 'harkonnen'].forEach(f => {
    Object.keys(formes).forEach(p => {
      const at = t => 'dune:' + f + (t ? '_' + t : '') + '_' + p
      e.shaped(at('recruit'), formes[p], { M: 'minecraft:leather', D: tissus[f][1] })
      e.shaped(at('trooper'), [' M ', 'MXM'], { M: 'minecraft:iron_ingot', X: at('recruit') })
      e.shaped(at(''), [' M ', 'MXM'], { M: P, X: at('trooper') }).id('dune:' + f + '_' + p + '_from_trooper')
      e.smithing(at('elite'), 'dune:fanion_' + f, at(''), 'minecraft:diamond')
      e.smithing(at('champion'), 'dune:etendard_' + f, at('elite'), 'dunemm:wormteeth')
    })
  })
})
