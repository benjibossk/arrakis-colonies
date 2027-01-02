ServerEvents.recipes(e => {
  const I = id => ({ item: id })
  e.custom({ type: 'create:crushing', ingredients: [I('dunemm:spice_sand')], processing_time: 150,
    results: [{ id: 'dunemm:spice', count: 2 }, { id: 'minecraft:sand', chance: 0.5 }] })
  e.custom({ type: 'create:pressing', ingredients: [I('dunemm:plasteel_ingot')], results: [{ id: 'dune:plasteel_sheet' }] })
  e.custom({ type: 'create:mixing', heat_requirement: 'heated',
    ingredients: [I('dunemm:spice'), I('dunemm:spice'), I('dunemm:spice'), I('minecraft:coal')],
    results: [{ id: 'dunemm:spice_fuel', count: 4 }] })
  // the furnace recipes would make this one useless
  e.remove({ id: 'dunemm:spice_fuel_from_smelting_spice' })
  e.remove({ id: 'dunemm:spice_fuel_from_blasting_spice' })
  e.custom({ type: 'create:mechanical_crafting', accept_mirrored: false,
    pattern: [' SSS ', 'SPE S', 'SEBES', 'S EPS', ' SSS '],
    key: { S: I('dune:plasteel_sheet'), P: I('create:precision_mechanism'), E: I('dunemm:spice'), B: I('minecraft:diamond') },
    result: { id: 'dune:holtzman_shield' } })
  // the best weapon of the game leaves the crafting table; the second path is the shop at reputation 50
  e.custom({ type: 'create:mechanical_crafting', accept_mirrored: false,
    pattern: ['PPPPG', 'QDRDQ', 'CPP  '],
    key: { P: I('dune:plasteel_sheet'), Q: I('create:precision_mechanism'), D: I('minecraft:diamond'), R: I('minecraft:redstone_block'),
      G: I('minecraft:glass_pane'), C: I('minecraft:leather') },
    result: { id: 'dune:fusil_lasgun' } })
  // one gate for all flight: the schematic stays in the grid
  e.remove({ id: 'dune_vehicles:ornithopter' })
  // the small craft gave way to the block-built scout: same price, and the old item still swaps for it and still counts in the other kits
  const scoutKit = Item.of('dune_ships:ship_kit[dune_ships:ship="dune_ships:scout"]')
  const anyThopter = { type: 'neoforge:compound', children: [{ item: 'dune_vehicles:ornithopter' },
    { type: 'neoforge:components', items: 'dune_ships:ship_kit', components: { 'dune_ships:ship': 'dune_ships:scout' }, strict: false }] }
  e.shaped(Platform.isLoaded('dune_ships') ? scoutKit : 'dune_vehicles:ornithopter', ['MPM', 'SES', 'PIP'], { M: 'minecraft:phantom_membrane', P: 'dune:plasteel_sheet', S: 'create:brass_ingot',
    E: 'create:precision_mechanism', I: 'dune:schematic_ornithopter' }).keepIngredient('dune:schematic_ornithopter').id('dune:ship_kit_scout')
  // side machines and gun parts asked for by no quest: a rare plan stays in the grid (dune_plans.js)
  const planned = (id, item, plan, pattern, keys) => {
    e.remove({ id: id })
    e.shaped(item, pattern, Object.assign({ Z: 'dune:schematic_' + plan }, keys)).keepIngredient('dune:schematic_' + plan).id(id)
  }
  planned('createaddition:crafting/modular_accumulator', 'createaddition:modular_accumulator', 'accumulator', [' R ', 'CBC', 'ZW '],
    { R: '#c:rods/copper', C: 'createaddition:capacitor', B: 'create:brass_casing', W: '#c:wires/electrum' })
  planned('createaddition:crafting/portable_energy_interface', 'createaddition:portable_energy_interface', 'interface', ['BC', 'SZ'],
    { B: 'create:brass_casing', C: 'create:chute', S: 'createaddition:copper_spool' })
  planned('createbigcannons:quickfiring_mechanism', 'createbigcannons:quickfiring_mechanism', 'quickfiring', ['ZL', 'cC'],
    { L: 'minecraft:lever', c: 'create:cogwheel', C: 'create:large_cogwheel' })
  planned('createbigcannons:cannon_loader', 'createbigcannons:cannon_loader', 'loader', ['G ', 'CZ', 'P '],
    { G: '#createbigcannons:gunpowder', C: 'create:andesite_casing', P: 'create:piston_extension_pole' })
  planned('createbigcannons:proximity_fuze', '4x createbigcannons:proximity_fuze', 'fuze', [' A ', 'RCR', ' IZ'],
    { A: 'minecraft:iron_bars', R: '#createbigcannons:dusts_redstone', C: '#createbigcannons:gems_quartz', I: '#c:ingots/iron' })
  // the suspensor van, whose id is still groundcar: its plan, sold once the operator opens it (dune_groundcars.js), stays in the grid
  if (Platform.isLoaded('dune_vehicles')) {
    planned('dune:groundcar_vehicle', 'dune_vehicles:groundcar', 'groundcar', ['PGP', 'CZE', 'WPW'],
      { P: 'dune:plasteel_sheet', G: 'minecraft:glass', C: 'minecraft:chest', E: 'create:precision_mechanism', W: 'dune:glowglobe' })
    // the suspensor sled, held up by a Holtzman field: its plan (dune_sled.js) stays in the grid
    planned('dune:suspensor_sled_vehicle', 'dune_vehicles:suspensor_sled', 'suspsled', ['PGP', 'HZH', 'CEC'],
      { P: 'dune:plasteel_sheet', G: 'dune:glowglobe', H: 'dune:holtzman_shield', E: 'create:precision_mechanism', C: 'create:cogwheel' })
    // the suspensor scarab, the noble House's closed car: its plan (dune_scarab.js) stays in the grid
    planned('dune:suspensor_scarab_vehicle', 'dune_vehicles:suspensor_scarab', 'suspscarab', ['PGP', 'AHA', 'LZE'],
      { P: 'dune:plasteel_sheet', G: 'minecraft:glass', A: 'minecraft:gold_ingot', H: 'dune:holtzman_shield', L: 'dune:glowglobe', E: 'create:precision_mechanism' })
    // the shuttle of eight and the one-seat spotter: their plans (dune_floaters.js) stay in the grid
    planned('dune:suspensor_shuttle_vehicle', 'dune_vehicles:suspensor_shuttle', 'suspshuttle', ['PGP', 'CZE', 'HLH'],
      { P: 'dune:plasteel_sheet', G: 'minecraft:glass', C: 'minecraft:chest', E: 'create:precision_mechanism', H: 'dune:holtzman_shield', L: 'dune:glowglobe' })
    planned('dune:suspensor_spotter_vehicle', 'dune_vehicles:suspensor_spotter', 'suspspotter', ['PGP', 'RZE', 'LHL'],
      { P: 'dune:plasteel_sheet', G: 'minecraft:glass', R: 'create:propeller', E: 'create:precision_mechanism', L: 'dune:glowglobe', H: 'dune:holtzman_shield' })
  }
  // block-built ships (mods-src/dune-ships): a kit unfolds into the ship; the shield is its Holtzman lift
  if (Platform.isLoaded('dune_ships')) {
    // KubeJS's own recipes refuse the raw JSON ingredient; it only suits e.custom, so they take the two items as a list
    let shipParts = { P: 'dune:plasteel_sheet', H: 'dune:holtzman_shield', O: ['dune_vehicles:ornithopter', scoutKit], U: 'dune_vehicles:buggy',
      E: 'create:precision_mechanism', B: 'minecraft:iron_block' }
    let shipKit = (ship, plan, pattern) => {
      let keys = { I: plan }
      for (let part in shipParts) if (pattern.join('').indexOf(part) >= 0) keys[part] = shipParts[part]
      e.shaped(Item.of('dune_ships:ship_kit[dune_ships:ship="dune_ships:' + ship + '"]'), pattern, keys).keepIngredient(plan).id('dune:ship_kit_' + ship)
    }
    shipKit('crawler', 'dune:schematic_harvester', ['PPP', 'UHE', 'BIB'])
    e.shapeless(scoutKit, ['dune_vehicles:ornithopter']).id('dune:ship_kit_scout_swap')
    shipKit('assault', 'dune:schematic_ornithopter', ['PHP', 'EOE', 'BIB'])
    shipKit('transport', 'dune:schematic_ornithopter', ['PHP', 'OEO', 'BIB'])
    shipKit('carryall', 'dune:schematic_carryall', ['HPH', 'OEO', 'BIB'])
    shipKit('harvester', 'dune:schematic_harvester', ['HBH', 'UEU', 'BIB'])
    // an engine from a buried harvester (dune_buriedrig.js) saves the shields and the buggies; the plan is still needed
    let oldKit = (ship, pattern) => e.shaped(Item.of('dune_ships:ship_kit[dune_ships:ship="dune_ships:' + ship + '"]'), pattern,
      { M: 'dune:harvester_engine', P: 'dune:plasteel_sheet', B: 'minecraft:iron_block', I: 'dune:schematic_harvester' }).keepIngredient('dune:schematic_harvester').id('dune:ship_kit_' + ship + '_old')
    oldKit('harvester', ['PPP', 'BMB', 'BIB'])
    oldKit('crawler', ['PMP', 'BIB'])
    // the early shuttle: its own plan (dune_shuttle.js), and no ornithopter. The Guild's plan, sold before it, still builds one
    shipKit('shuttle', 'dune:schematic_shuttle', ['PHP', 'E E', 'PIP'])
    let shuttleKit = 'dune_ships:ship_kit[dune_ships:ship="dune_ships:shuttle"]'
    e.shaped(Item.of(shuttleKit), ['PHP', 'E E', 'PIP'], { P: shipParts.P, H: shipParts.H, E: shipParts.E, I: 'dune:schematic_guild' })
      .keepIngredient('dune:schematic_guild').id('dune:ship_kit_shuttle_guild')
    // a shuttle still in its kit gives its plan back: paper beside the kit, which stays
    e.shapeless('dune:schematic_shuttle', [shuttleKit, 'minecraft:paper']).keepIngredient(shuttleKit).id('dune:schematic_shuttle_copy')
    shipParts.Q = 'dunemm:plasteel_block'
    shipKit('escape_pod', 'dune:schematic_guild', ['P P', 'PEP', 'HIP'])
    shipKit('manta', 'dune:schematic_manta', ['QHQ', 'OEO', 'BIB'])
    shipKit('worm_tractor', 'dune:schematic_worm_tractor', ['QHQ', 'UEU', 'BIB'])
    shipKit('troop_transport', 'dune:schematic_troop_transport', ['QHQ', 'OEO', 'BIB'])
    // ships of a House: the mod gives a result only to those sworn to it, and keeps the plan in the grid
    let houseKit = (ship, flag, plan, pattern) => {
      let keys = { I: { item: plan }, F: { item: 'dune:etendard_' + flag } }
      for (let part in shipParts) if (pattern.join('').indexOf(part) >= 0) keys[part] = part == 'O' ? anyThopter : { item: shipParts[part] }
      e.custom({ type: 'dune_ships:house_kit', pattern: pattern, key: keys, keep: { item: plan },
        result: { id: 'dune_ships:ship_kit', count: 1, components: { 'dune_ships:ship': 'dune_ships:' + ship } } }).id('dune:ship_kit_' + ship)
    }
    houseKit('frigate_atreides', 'atreides', 'dune:schematic_guild', ['HFH', 'OQO', 'QIQ'])
    houseKit('frigate_harkonnen', 'harkonnen', 'dune:schematic_guild', ['HFH', 'OQO', 'QIQ'])
    // the frigate's workshop and Guild plan, a third shield in place of a plasteel block
    houseKit('gunship_harkonnen', 'harkonnen', 'dune:schematic_guild', ['HFH', 'OHO', 'QIQ'])
    houseKit('frigate_corrino', 'corrino', 'dune:schematic_guild', ['HFH', 'OQO', 'QIQ'])
    houseKit('frigate_smugglers', 'contrebande', 'dune:schematic_guild', ['HFH', 'OPO', 'QIQ'])
    houseKit('fremen_transport', 'fremen', 'dune:schematic_ornithopter', ['QFQ', 'OHO', 'BIB'])
    houseKit('harkonnen_transport', 'harkonnen', 'dune:schematic_ornithopter', ['QFQ', 'OHO', 'BIB'])
    houseKit('assault_atreides', 'atreides', 'dune:schematic_ornithopter', ['PFP', 'HOE', 'BIB'])
    houseKit('assault_harkonnen', 'harkonnen', 'dune:schematic_ornithopter', ['PFP', 'HOE', 'BIB'])
    houseKit('irulan_ship', 'corrino', 'dune:schematic_guild', ['PFP', 'OHO', 'QIQ'])
    houseKit('sisterhood_ship', 'bene_gesserit', 'dune:schematic_guild', ['PFP', 'OHO', 'QIQ'])
  }
  // thumper: we use the functional block dune_worms:thumper (the mod's recipe)
  e.shaped('dune:windtrap', ['PBP', 'PTP', 'PSP'], { P: 'minecraft:copper_ingot', B: 'minecraft:iron_ingot', T: 'minecraft:bucket', S: 'minecraft:iron_ingot' })
  e.shaped('dune:maker_hook', ['  P', ' S ', 'S  '], { P: 'dunemm:wormteeth', S: 'minecraft:stick' })
  e.shaped('3x dune:water_ring', [' C ', 'C C', ' C '], { C: 'minecraft:copper_ingot' })
  e.shapeless('dune:literjon', ['minecraft:glass_bottle', 'dunemm:plastic_fibers'])
  e.shapeless('dune:sapho', ['minecraft:glass_bottle', 'minecraft:beetroot', 'dunemm:spice']) // juice of a root
  e.shaped('dune:stilltent', ['FLF', 'LRL', 'FLF'], { F: 'dunemm:plastic_fibers', L: 'minecraft:leather', R: 'dune:water_ring' })
  e.shapeless('dune:fremkit', ['dune:stilltent', 'dune:literjon', 'dune:literjon', 'dune_worms:thumper', 'minecraft:compass', 'minecraft:leather'])
  // against the gun of an enemy camp (dune_front.js)
  e.shapeless('dune:front_charge', ['minecraft:gunpowder', 'minecraft:gunpowder', 'minecraft:gunpowder', 'minecraft:gunpowder', 'create:iron_sheet'])
})

// House weapons and flags
ServerEvents.recipes(e => {
  const P = 'dune:plasteel_sheet', F = 'minecraft:iron_ingot', B = 'minecraft:stick', C = 'minecraft:leather'
  const K = 'minecraft:copper_ingot'
  e.shaped('dune:lame_harkonnen', ['PP', 'P ', 'NB'], { P: P, N: 'minecraft:black_dye', B: B })
  // no recipe for dune:lame_sardaukar: taken from a Sardaukar, or bought from House Corrino
  e.shaped('dune:lame_atreides', [' P ', ' P ', 'VBK'], { P: P, V: 'minecraft:green_dye', K: K, B: B })
  e.shaped('dune:lame_kindjal', ['P', 'C', 'B'], { P: P, C: C, B: B })
  e.shaped('dune:lame_crys', ['D', 'D', 'C'], { D: 'dunemm:wormteeth', C: C })
  e.shaped('dune:lame_contrebande', [' F', 'FF', 'BC'], { F: F, B: B, C: C })
  e.shaped('dune:lame_gom_jabbar', ['P', 'S', 'N'], { P: P, S: 'minecraft:spider_eye', N: 'minecraft:black_dye' })
  e.shaped('dune:lame_rapiere', ['  P', ' P ', 'KB '], { P: P, K: K, B: B })
  e.shaped('dune:lame_slip_tip', ['P', 'S', 'C'], { P: P, S: 'minecraft:fermented_spider_eye', C: C })
  e.shaped('dune:glowglobe', [' G ', 'GTG', ' C '], { G: 'minecraft:glass_pane', T: 'minecraft:torch', C: 'minecraft:copper_ingot' })
  e.shaped('dune:fusil_maula', ['PPK', 'CRB'], { P: P, K: K, C: C, R: 'minecraft:redstone', B: B })
  e.shaped('dune:fusil_harkonnen', ['PPP', 'NRP', 'BM '], { P: P, N: 'minecraft:black_dye', R: 'minecraft:redstone', B: B, M: 'create:precision_mechanism' })
  e.shaped('dune:fusil_pistolet_harkonnen', ['PPN', 'BR '], { P: P, N: 'minecraft:black_dye', R: 'minecraft:redstone', B: B })
  e.shaped('2x dune:hunter_seeker', [' P ', 'SRG', ' P '], { P: P, S: 'minecraft:spider_eye', R: 'minecraft:redstone', G: 'minecraft:glass_pane' })
  const laines = { harkonnen: ['black', 'red'], atreides: ['green', 'white'], fremen: ['orange', 'brown'], corrino: ['purple', 'yellow'], contrebande: ['gray', 'cyan'], bene_gesserit: ['black', 'white'], guild: ['light_gray', 'yellow'] }
  Object.keys(laines).forEach(m => {
    const L = 'minecraft:' + laines[m][0] + '_wool', T = 'minecraft:' + laines[m][1] + '_dye'
    e.shaped('dune:fanion_' + m, ['LT', 'L '], { L: L, T: T })
    e.shaped('dune:etendard_' + m, ['BLL', 'BTL', 'B  '], { B: B, L: L, T: T })
    e.shaped('dune:mat_' + m, ['FLL', 'FTL', 'F  '], { F: F, L: L, T: T })
  })
  e.shaped('dune:jubba', ['LSL', 'LLL', 'L L'], { L: 'minecraft:orange_wool', S: 'minecraft:string' })
  e.shaped('dune:jubba_linen', ['LSL', 'LLL', 'L L'], { L: 'minecraft:white_wool', S: 'minecraft:string' })
})
