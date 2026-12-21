// Technologies verrouillees par les schemas de la Guilde (achetes en epice, quetes "Le tribut de l'Empereur").
// Le deployeur Create applique le schema sur la piece de base ; le schema est garde (keep_held_item).
ServerEvents.recipes(e => {
  const T = [
    ['ornithopter', 'create:propeller', 'aeronautics:smart_propeller'],
    ['ornithopter', 'create:precision_mechanism', 'simulated:physics_assembler'],
    ['harvester', 'create:mechanical_drill', 'offroad:rockcutting_wheel'],
    ['harvester', 'create:mechanical_bearing', 'offroad:borehead_bearing'],
    ['carryall', 'create:blaze_burner', 'aeronautics:adjustable_burner'],
    ['carryall', 'create:rope_pulley', 'simulated:rope_winch'],
    ['guild', 'ad_astra:engine_frame', 'ad_astra:steel_engine'],
  ]
  T.forEach(([s, base, out]) => {
    e.remove({ output: out })
    e.custom({ type: 'create:deploying', keep_held_item: true,
      ingredients: [{ item: base }, { item: 'dune:schematic_' + s }], results: [{ id: out }] })
  })
})
