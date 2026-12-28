// Pre-spice mass, stages 1 to 3 (models: tools/gen_props_relief.py).
// Placed and removed by preSpice() of server_scripts/dune_survival.js before a spice blow.
StartupEvents.registry('block', e => {
  e.create('dune:pre_spice_1').displayName('Pre-Spice Mass (budding)')
    .soundType('sand').hardness(0.4).resistance(1).tagBlock('minecraft:mineable/shovel')
    .notSolid().noCollision().noDrops().box(1, 0, 1, 15, 3, 15)
  e.create('dune:pre_spice_2').displayName('Pre-Spice Mass (swelling)')
    .soundType('sand').hardness(0.5).resistance(1).tagBlock('minecraft:mineable/shovel')
    .notSolid().noDrops().box(0, 0, 0, 16, 8, 16)
  e.create('dune:pre_spice_3').displayName('Pre-Spice Mass (bursting)')
    .soundType('sand').hardness(0.6).resistance(1).tagBlock('minecraft:mineable/shovel')
    .notSolid().noDrops().box(0, 0, 0, 16, 14, 16)
})
