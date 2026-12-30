// Caravan mods of the pack: only the recipes that would lead a player nowhere are removed.
// Delete this file to give them back.
ServerEvents.recipes(e => {
  // Chronicle Caravans only runs in the overworld, which is closed in this pack
  e.remove({ mod: 'chroniclecaravans' })
  // Trade Post: the only cross-dimension link is overworld to nether, both closed
  e.remove({ id: 'mctradepost:dimensional_linkage' })
})
