// The projector of a colony's house shield (server_scripts/dune_houseshield.js). Its model: tools/gen_house_shield.py.
StartupEvents.registry('block', e => {
  e.create('dune:house_shield').displayName('House Shield Projector')
    .soundType('metal').hardness(4).resistance(1200).requiresTool(true)
    .notSolid().lightLevel(0.5)
    .tagBlock('minecraft:mineable/pickaxe')
})
