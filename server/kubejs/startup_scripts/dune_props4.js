// The gom jabbar box, the Suk medical kit and the wall water-measure (models: tools/gen_props4_relief.py;
// use: server_scripts/dune_props4.js). The Sardaukar gun is registered with the other guns (dune_items.js).
StartupEvents.registry('item', e => {
  e.create('dune:pain_box').displayName('Pain Box').maxStackSize(1).rarity('rare')
  e.create('dune:suk_medical_kit').displayName('Suk Medical Kit').maxStackSize(1)
})

StartupEvents.registry('block', e => {
  e.create('dune:water_measure_wall', 'cardinal').displayName('Water Measure Panel')
    .soundType('metal').hardness(2).resistance(6).requiresTool(true)
    .notSolid().box(0, 0, 12, 16, 24, 16)
    .tagBlock('minecraft:mineable/pickaxe')
})
