// The stand of the trophy hall (server_scripts/dune_trophyhall.js). Model: tools/gen_props_trophyhall_relief.py
StartupEvents.registry('block', e => {
  e.create('dune:trophy_stand', 'cardinal').displayName('Trophy Hall Stand').soundType('stone').hardness(1.5).resistance(6).notSolid()
    .box(0, 0, 0, 16, 16, 16).lightLevel(0.7).item(i => i.tooltip(Text.translate('dune.thr.tip').gray()))
})
