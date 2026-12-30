// The buried harvester (server_scripts/dune_buriedrig.js): the sand fused around its engine, and the engine.
// The stuck engine is the one in the wreck: nothing breaks it before the plug is drilled. Models: tools/gen_props5_relief.py.
StartupEvents.registry('block', e => {
  e.create('dune:fused_sand').displayName('Fused Sand').soundType('sandstone')
    .hardness(12).resistance(1200).requiresTool(true).noDrops().noItem()
    .tagBlock('minecraft:mineable/pickaxe')
  let engine = (id, name) => e.create(id, 'cardinal').displayName(name).soundType('metal').notSolid().box(0, 0, 0, 16, 16, 16)
  engine('dune:harvester_engine_stuck', 'Stuck Harvester Engine').hardness(-1).resistance(3600000).noDrops().noItem()
  engine('dune:harvester_engine', 'Old Harvester Engine').hardness(4).resistance(1200).requiresTool(true)
    .tagBlock('minecraft:mineable/pickaxe')
})
