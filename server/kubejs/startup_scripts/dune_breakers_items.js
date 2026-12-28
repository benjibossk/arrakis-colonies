// The shield breaker (server_scripts/dune_breakers.js). Models: tools/gen_breakers_assets.py.
StartupEvents.registry('item', e => {
  e.create('dune:slow_launcher').displayName('Fremen Rocket Launcher').maxStackSize(1).maxDamage(64).rarity('rare')
    .tooltip(Text.translate('dune.brk.tip.launcher').gray())
  e.create('dune:slow_charge').displayName('Slow Rocket').maxStackSize(16)
    .tooltip(Text.translate('dune.brk.tip.charge').gray())
})
