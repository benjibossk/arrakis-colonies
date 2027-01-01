// Wearable armour sets of the Houses and factions: dune:<faction>_{helmet,chestplate,leggings,boots}.
// Worn look: the outfit of an NPC of the faction, in volume (tools/tenues_joueur.py, TenueJoueur.java in dune-pillards).
// Icons and the flat fallback layers come from tools/armures_dune.py, recipes are in server_scripts/dune_recettes_armures.js.

const DUNE_ARMURES = {
  // defense: helmet, chestplate, leggings, boots; dur: durability factor (iron = 15, diamond = 33)
  atreides: { nom: 'Atreides', defense: [3, 7, 6, 2], dur: 28, ench: 12, tough: 1.5, kb: 0, repair: 'dune:plasteel_sheet' },
  harkonnen: { nom: 'Harkonnen', defense: [3, 7, 6, 2], dur: 28, ench: 9, tough: 1, kb: 0.05, repair: 'dune:plasteel_sheet' },
  corrino: { nom: 'Sardaukar', defense: [3, 8, 6, 3], dur: 30, ench: 10, tough: 1.5, kb: 0, repair: 'dune:plasteel_sheet' },
  fremen: { nom: 'Fremen', defense: [2, 6, 5, 2], dur: 24, ench: 15, tough: 1, kb: 0, repair: 'dunemm:plastic_fibers' },
  // worn off Arrakis: no recipe, no loot, no quest yet (docs/FREMEN_WAR.md); counts as a stillsuit, see isStillsuit in dune_survival.js
  fremen_war: { nom: 'Fremen War', defense: [3, 7, 6, 2], dur: 28, ench: 12, tough: 1, kb: 0, repair: 'dune:plasteel_sheet' },
  smugglers: { nom: 'Smuggler', defense: [2, 6, 5, 2], dur: 22, ench: 14, tough: 0, kb: 0, repair: 'minecraft:leather' },
  bene_gesserit: { nom: 'Bene Gesserit', defense: [2, 5, 5, 2], dur: 20, ench: 25, tough: 1, kb: 0, repair: 'dunemm:plastic_fibers' },
  // costumes of the late eras: level of leather, no recipe, sold by the caravans once their mission is won (ERA_OUTFITS in dune_factions.js)
  fishspeaker: { nom: 'Fish Speaker', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  fishcommander: { nom: 'Fish Speaker Commander', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  facedancer: { nom: 'Face Dancer', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'dunemm:plastic_fibers' },
  tleilaxu: { nom: 'Tleilaxu', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'dunemm:plastic_fibers' },
  matre: { nom: 'Honored Matre', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'dunemm:plastic_fibers' },
  matretrooper: { nom: 'Matre Soldier', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  rakispriest: { nom: 'Rakis Priest', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'dunemm:plastic_fibers' },
  tegveteran: { nom: 'Teg Veteran', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  nursery: { nom: 'Seedling Keeper', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  signaller: { nom: 'Flag Signaller', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  skywatcher: { nom: 'Sky Watcher', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  weigher: { nom: 'Load Weigher', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' },
  // the dress of the armsmaster: given to a pupil after five lessons (dune_props3.js), no recipe
  swordmaster: { nom: 'Swordmaster', defense: [1, 3, 2, 1], dur: 15, ench: 12, tough: 0, kb: 0, repair: 'minecraft:leather' },
  swordmaster_hk: { nom: 'Harkonnen Swordmaster', defense: [1, 3, 2, 1], dur: 15, ench: 12, tough: 0, kb: 0, repair: 'minecraft:leather' }
}
// the coat of the Suk School: cloth and leather, no better than leather armour (recipe in server_scripts/dune_props4.js)
DUNE_ARMURES.suk_doctor = { nom: 'Suk Doctor', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' }
DUNE_ARMURES.chz_luthier = { nom: 'Chusuk Luthier', defense: [1, 2, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' }
DUNE_ARMURES.chz_envoy = { nom: 'Ecaz Envoy', defense: [1, 2, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' }
// the court coat cut like the Emperor's: granted once at his camp (dune_emperor.js), no recipe
DUNE_ARMURES.emperor = { nom: 'Imperial Court', defense: [1, 3, 2, 1], dur: 12, ench: 12, tough: 0, kb: 0, repair: 'minecraft:leather' }
// Sardaukar court dress and Salusa sealed suit (tools/sardaukar_tenues.py): costumes, level of leather, no recipe yet
DUNE_ARMURES.kaitain = { nom: 'Kaitain Court', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' }
DUNE_ARMURES.salusa = { nom: 'Salusa Sealed', defense: [1, 3, 2, 1], dur: 10, ench: 9, tough: 0, kb: 0, repair: 'minecraft:leather' }
// The ladder of a House, as leather, chain, iron, diamond and netherite: dune:<house>_<tier>_<piece>. The set dune:<house>_<piece>
// above is the third step. Recipes: server_scripts/dune_recettes_armures.js. The first step is given by the oath (dune_houses.js).
// MineColonies ranks armour by its protection, so that the guards of a colony take every step.
const DUNE_TIER_HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit']
const DUNE_TIERS = {
  recruit: { nom: 'Recruit', defense: [1, 3, 2, 1], dur: 10, tough: 0, kb: 0, repair: 'minecraft:leather' },
  trooper: { nom: 'Trooper', defense: [2, 5, 4, 1], dur: 18, tough: 0, kb: 0, repair: 'minecraft:iron_ingot' },
  elite: { nom: 'Elite', defense: [3, 8, 6, 3], dur: 33, tough: 2, kb: 0, repair: 'dune:plasteel_sheet' },
  champion: { nom: 'Champion', defense: [3, 8, 6, 3], dur: 40, tough: 3, kb: 0.1, repair: 'dune:plasteel_sheet' }
}
DUNE_TIER_HOUSES.forEach(h => Object.keys(DUNE_TIERS).forEach(t => {
  DUNE_ARMURES[h + '_' + t] = Object.assign({}, DUNE_TIERS[t], { nom: DUNE_ARMURES[h].nom + ' ' + DUNE_TIERS[t].nom, ench: DUNE_ARMURES[h].ench })
}))
// piece: [English label, durability unit (vanilla values)]
const DUNE_PIECES = { helmet: ['Helmet', 11], chestplate: ['Chestplate', 16], leggings: ['Leggings', 15], boots: ['Boots', 13] }

StartupEvents.registry('armor_material', e => {
  Object.keys(DUNE_ARMURES).forEach(f => {
    const a = DUNE_ARMURES[f]
    e.create('dune:' + f)
      .defense({ helmet: a.defense[0], chestplate: a.defense[1], leggings: a.defense[2], boots: a.defense[3], body: a.defense[1] })
      .enchantmentValue(a.ench)
      .toughness(a.tough)
      .knockbackResistance(a.kb)
      .repairIngredient(() => Ingredient.of(a.repair))
  })
})

StartupEvents.registry('item', e => {
  Object.keys(DUNE_ARMURES).forEach(f => {
    Object.keys(DUNE_PIECES).forEach(p => {
      e.create('dune:' + f + '_' + p, p)
        .material('dune:' + f)
        .maxDamage(DUNE_PIECES[p][1] * DUNE_ARMURES[f].dur)
        .displayName(DUNE_ARMURES[f].nom + ' ' + DUNE_PIECES[p][0])
    })
  })
})
