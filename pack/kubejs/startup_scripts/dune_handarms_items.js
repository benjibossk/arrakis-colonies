// Non-lethal hand weapons and lingering poisons (server_scripts/dune_handarms.js). Closed by default in game.
// Their models are provisional (assets/dune/models/item/provisional/): game icons standing in for the real ones.
StartupEvents.registry('item', e => {
  e.create('dune:stunner').displayName('Stunner').maxStackSize(1).maxDamage(160)
  e.create('dune:stunner_needle').displayName('Stunner Needle').maxStackSize(64)
  e.create('dune:stun_baton').displayName('Stun Baton').maxStackSize(1).maxDamage(200)
  e.create('dune:stun_grenade').displayName('Stun Grenade').maxStackSize(4)
  e.create('dune:inkvine_whip').displayName('Inkvine Whip').maxStackSize(1).maxDamage(250)
  e.create('dune:shigawire_snare').displayName('Shigawire Snare').maxStackSize(16)
  e.create('dune:chaumas').displayName('Chaumas').maxStackSize(16)
  e.create('dune:residual_poison').displayName('Residual Poison').maxStackSize(16)
  e.create('dune:counter_dose').displayName('Counter-dose').maxStackSize(16)
  e.create('dune:full_antidote').displayName('Full Antidote').maxStackSize(16)
  e.create('dune:cibus_hood', 'helmet').material('minecraft:leather').maxDamage(80).displayName('Cibus Hood')
})
