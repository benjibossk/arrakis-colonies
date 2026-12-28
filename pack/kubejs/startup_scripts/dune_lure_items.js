// The shield lure (server_scripts/dune_lure.js)
StartupEvents.registry('block', e => {
  e.create('dune:shield_decoy').displayName('Shield Lure').soundType('metal').hardness(1.0)
    .tagBlock('minecraft:mineable/pickaxe')
})
