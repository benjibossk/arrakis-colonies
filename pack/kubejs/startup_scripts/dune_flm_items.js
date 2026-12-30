// The Cinder Rake (server_scripts/dune_flm.js). Closed by default in game. Models: tools/gen_flame_relief.py.
StartupEvents.registry('item', e => {
  e.create('dune:flm_rake').displayName('Cinder Rake').maxStackSize(1)
  e.create('dune:flm_sled').displayName('Cinder Sled').maxStackSize(1).tooltip(Text.translate('dune.flm.sled_tip').gray())
  e.create('dune:flm_hose').displayName('Cinder Hose').maxStackSize(1)   // only drawn, never given
})
