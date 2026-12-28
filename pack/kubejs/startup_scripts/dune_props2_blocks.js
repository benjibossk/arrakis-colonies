// Filmbook and dew collector (models: tools/gen_props2_relief.py; use: server_scripts/dune_props2.js).
// The collector is two blocks: white by day, clear by night; a random tick turns one into the other.
global.dewHooks = { tick: null }   // filled by dune_props2.js
StartupEvents.registry('item', e => {
  e.create('dune:filmbook').displayName('Filmbook').maxStackSize(1)
})
StartupEvents.registry('block', e => {
  const dew = (id, name) => e.create(id).displayName(name).soundType('glass').hardness(0.3).resistance(1)
    .notSolid().box(3, 0, 3, 13, 8, 13).randomTick(t => { if (global.dewHooks.tick) global.dewHooks.tick(t) })
  dew('dune:dew_collector', 'Dew Collector')
  dew('dune:dew_collector_night', 'Dew Collector (night)').renderType('translucent').noDrops().noItem()
})
