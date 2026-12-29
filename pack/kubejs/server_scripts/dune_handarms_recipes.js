// Recipes of the hand weapons and lingering poisons (dune_handarms.js). The items are inert while the lot is closed.
ServerEvents.recipes(e => {
  e.shaped('dune:stunner', ['PCR', ' PI'], { P: 'dune:plasteel_sheet', C: 'minecraft:copper_ingot', R: 'minecraft:redstone', I: 'minecraft:iron_ingot' })
  e.shaped('4x dune:stunner_needle', ['G', 'I'], { G: 'minecraft:glass_pane', I: 'minecraft:iron_nugget' })
  e.shaped('dune:stun_baton', ['R', 'I', 'L'], { R: 'minecraft:redstone', I: 'minecraft:iron_ingot', L: 'minecraft:leather' })
  e.shaped('2x dune:stun_grenade', [' I ', 'GPG', ' I '], { I: 'minecraft:iron_nugget', G: 'minecraft:glass_pane', P: 'minecraft:gunpowder' })
  e.shapeless('dune:inkvine_whip', ['minecraft:vine', 'minecraft:vine', 'minecraft:leather', 'minecraft:purple_dye'])
  e.shapeless('4x dune:shigawire_snare', ['dune:cargo_shigawire', 'minecraft:leather', 'minecraft:leather'])
  e.shapeless('dune:chaumas', ['dune:poison_vial', 'minecraft:bone_meal'])
  e.shapeless('dune:residual_poison', ['dune:poison_vial', 'minecraft:fermented_spider_eye'])
  e.shapeless('dune:counter_dose', ['minecraft:glass_bottle', 'minecraft:sugar', 'minecraft:fermented_spider_eye'])
  e.shapeless('dune:full_antidote', ['dune:antidote', 'dune:counter_dose', 'dunemm:spice'])
  e.shaped('dune:cibus_hood', ['LCL', 'W W'], { L: 'minecraft:leather', C: 'minecraft:copper_ingot', W: '#minecraft:wool' })
})
