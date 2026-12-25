// Items of the side roads (docs/LIVING_STORY.md, sections 7 and 8). Plans: dune_plans.js; crates: dune_trade.js; trophies: dune_champions.js.
StartupEvents.registry('item', e => {
  ;['accumulator', 'interface', 'quickfiring', 'loader', 'fuze', 'manta', 'worm_tractor', 'troop_transport'].forEach(k => {
    e.create('dune:schematic_' + k).displayName('Schematic: ' + k.replace('_', ' ')).maxStackSize(1).rarity('rare')
  })
  ;['atreides', 'harkonnen', 'fremen', 'bene_gesserit', 'smugglers', 'corrino'].forEach(k => {
    e.create('dune:trophy_' + k).displayName('Trophy: ' + k.replace('_', ' ')).maxStackSize(1).rarity('epic')
  })
  ;['rice', 'fur', 'spice', 'shigawire'].forEach(k => {
    e.create('dune:cargo_' + k).displayName('Trade crate: ' + k).maxStackSize(4)
  })
})
