// Immersion: hide items that lead nowhere in this pack (JEI).

// one ship kit per ship in the recipe viewer, not a single entry for all of them
RecipeViewerEvents.registerSubtypes('item', e => {
  if (Platform.isLoaded('dune_ships')) e.useComponents('dune_ships:ship_kit')
})

RecipeViewerEvents.removeEntries('item', e => {
  // Cataclysm: only the pieces of the ancient desert quest stay visible
  e.remove(/^cataclysm:(?!(necklace_of_the_desert|desert_eye|sandstorm_in_a_bottle|remnant_skull|ancient_metal_(ingot|block|nugget))$).*/)
  // Ad Astra: rockets travel between Dune worlds only, the Solar System planets are closed
  e.remove(/^ad_astra:.*(moon|mars|venus|mercury|glacio|aeronos|strophar|permafrost|cheese).*/)
  // Spawn eggs of mobs that never appear
  e.remove(/^minecraft:(zombie|zombie_villager|husk|drowned|skeleton|stray|bogged|wither_skeleton|creeper|spider|cave_spider|enderman|endermite|witch|slime|magma_cube|phantom|silverfish|warden|breeze|blaze|ghast|zombified_piglin|piglin|piglin_brute|hoglin|shulker|vex|guardian|elder_guardian)_spawn_egg$/)
})
