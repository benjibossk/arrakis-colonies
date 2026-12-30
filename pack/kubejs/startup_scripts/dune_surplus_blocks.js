// The weighing desk of the surplus counter and the decorations its tokens pay for (server_scripts/dune_surplus.js).
// Models and textures: tools/gen_props_surplus_relief.py. Texts: tools/surplus_text.py
StartupEvents.registry('block', e => {
  const deco = (id, name, sound) => e.create('dune:' + id, 'cardinal').displayName(name).soundType(sound).hardness(1).resistance(3).notSolid()
    .item(i => i.tooltip(Text.translate('dune.sur.tip.' + id.substring(4)).gray()))
  deco('sur_scale', 'Surplus Weighing Desk', 'metal').box(0, 0, 1, 16, 12, 15)
  deco('sur_claustra', 'Arrakeen Claustra', 'metal').box(0, 0, 7, 16, 16, 9)
  deco('sur_lamp', 'Drum Lamp', 'metal').box(3, 0, 3, 13, 16, 13).lightLevel(0.9)
  deco('sur_runner', 'Runner of the Great Stair', 'wool').box(0, 0, 0, 16, 1, 16)
  deco('sur_bull', "Bull's Head Trophy", 'wood').box(4, 0, 4, 12, 16, 16)
  deco('sur_worm', 'Wall Relief of the Worm', 'stone').box(0, 0, 13, 16, 16, 16)
  deco('sur_fish', 'Bronze Relief of the Fish', 'metal').box(0, 0, 13, 16, 16, 16)
  deco('sur_colossus', 'Crouching Colossus', 'stone').box(0, 0, 0, 16, 16, 16)
})
