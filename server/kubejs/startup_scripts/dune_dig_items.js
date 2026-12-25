// Excavations (server_scripts/dune_dig.js): the relic, one item for every find, and the display case.
StartupEvents.registry('item', e => {
  e.create('dune:relic').displayName('Relic').maxStackSize(16)
})
StartupEvents.registry('block', e => {
  e.create('dune:display_case').displayName('Display Case')
    .soundType('glass').hardness(1).resistance(2)
    .notSolid().box(1, 0, 1, 15, 15, 15)
})
