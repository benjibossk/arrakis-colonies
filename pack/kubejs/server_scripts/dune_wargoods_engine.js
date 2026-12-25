// War goods: what a factory can bring to the front besides bread, water, gunpowder and iron. Tested by tools/test_wargoods.js.
// Every operation asks for three of them, of three families. They are a bonus: the front opens, fights and wins without them.
// Everything to tune is in WAR_GOODS. The game side is in dune_wargoods.js.

const WG_PER_FRONT = 3
// family: an operation never asks twice for the same one
// base: pieces for one player at standard difficulty; it grows like the other supplies. value: as in FRONT_NEEDS (pay)
// fx: what the full delivery does in the battle; a part of the delivery does that part of it
const WAR_GOODS = {
  belt: { item: 'dune:wg_belt', family: 'strike', base: 24, value: 1, fx: { strength: 60 } },                        // seconds of each wave
  fuel: { item: 'dunemm:spice_fuel', family: 'strike', base: 12, value: 2, fx: { strafe: 10, foes: 4, at: 20 } },    // damage, foes hit, second of the wave
  mortar: { item: 'dune:wg_mortar', family: 'strike', base: 2, value: 13, fx: { shell: 7, radius: 4, every: 25 } },  // damage, blocks, seconds
  wire: { item: 'createaddition:barbed_wire', family: 'hold', base: 24, value: 1, fx: { slow: 9 } },                 // blocks around a post
  sandbag: { item: 'dune:wg_sandbag', family: 'hold', base: 24, value: 1, fx: { cover: 60 } },                       // seconds of each wave
  caltrop: { item: 'dune:wg_caltrop', family: 'hold', base: 24, value: 1, fx: { spike: 5, radius: 14 } },            // damage, once per foe
  dressing: { item: 'dune:wg_dressing', family: 'men', base: 12, value: 2, fx: { revive: 2 } },                      // soldiers back at each wave
  filter: { item: 'dune:wg_filter', family: 'men', base: 12, value: 2, fx: { breath: 24 } },                         // blocks around a post, for players
  lens: { item: 'create:polished_rose_quartz', family: 'eyes', base: 8, value: 3, fx: { chief: 0.25 } },             // part of the captain's health
  flare: { item: 'dune:wg_flare', family: 'eyes', base: 12, value: 2, fx: { light: 60 } },                           // seconds of each wave
  smoke: { item: 'dune:wg_smoke', family: 'eyes', base: 12, value: 2, fx: { blind: 30, haze: 0.5 } },                // seconds of each wave; part of what hidden eyes miss
  cell: { item: 'dune:wg_cell', family: 'gun', base: 6, value: 4, fx: { shield: 6 } },                               // shots stopped
  sights: { item: 'create:precision_mechanism', family: 'gun', base: 2, value: 13, fx: { counter: 2 } }              // wave at which the gun is silenced
}

// The goods that change something in each aim of dune_sixfronts_engine.js; an attack takes them all.
// The word is the text that tells the effect there: wg_fx_<word>.<good>, or the usual wg_fx.<good> when it is empty.
// No gun and no captain outside an attack: never lens, cell or sights. A sabotage has no assault and no post: two families only.
const WG_HOLD = { belt: 'wave', fuel: 'wave', mortar: '', wire: '', caltrop: '', sandbag: 'wave', dressing: 'wave', filter: '', flare: 'wave', smoke: 'wave' }
const WG_AIMS = {
  hold: WG_HOLD,
  harvest: WG_HOLD, // the same as hold: a harvest without a machine becomes a defence (sixTurn)
  evacuate: Object.assign({}, WG_HOLD, { wire: 'evac', caltrop: 'evac', filter: 'evac' }),
  ambush: { fuel: 'ambush', mortar: '', wire: 'ambush', caltrop: 'ambush', filter: 'ambush', flare: 'ambush', smoke: 'ambush' },
  sabotage: { filter: 'sabotage', flare: 'sabotage', smoke: 'ambush' }
}

const wgI = id => ({ item: id }), wgT = tag => ({ tag: tag }), wgF = (id, n) => ({ type: 'neoforge:single', amount: n, fluid: id })
const wgStep = (type, inputs, results, more) => Object.assign({ type: type, ingredients: inputs, results: results }, more || {})
const wgInline = (type, extra) => wgStep(type, [wgI('dune:wg_belt_open')].concat(extra), [{ id: 'dune:wg_belt_open' }])
const wgOil = { id: 'createaddition:compacting/seed_oil', r: wgStep('create:compacting', [wgT('c:seeds')], [{ id: 'createaddition:seed_oil', amount: 100 }]) }
// The line of each good, first step first. ours: a recipe of the pack; the others come with the mods (id: where) and are here to be read
const WG_LINES = {
  belt: [
    { id: 'create:pressing/copper_ingot', r: wgStep('create:pressing', [wgT('c:ingots/copper')], [{ id: 'create:copper_sheet' }]) },
    { ours: 'belt', r: { type: 'create:sequenced_assembly', ingredient: wgI('create:copper_sheet'), transitional_item: { id: 'dune:wg_belt_open' }, loops: 2,
      sequence: [wgInline('create:cutting', []), wgInline('create:deploying', [wgI('createbigcannons:gunpowder_pinch')]),
        wgInline('create:deploying', [wgT('c:nuggets/iron')]), wgInline('create:pressing', [])],
      results: [{ id: 'dune:wg_belt' }] } }],
  fuel: [
    { id: '', r: wgStep('create:mixing', [wgI('dunemm:spice'), wgI('dunemm:spice'), wgI('dunemm:spice'), wgI('minecraft:coal')],
      [{ id: 'dunemm:spice_fuel', count: 4 }], { heat_requirement: 'heated' }) }], // dune_recipes.js
  mortar: [
    { id: 'create:pressing/iron_ingot', r: wgStep('create:pressing', [wgT('c:ingots/iron')], [{ id: 'create:iron_sheet' }]) },
    { ours: 'mortar', r: { type: 'create:mechanical_crafting', accept_mirrored: true, category: 'misc', show_notification: false,
      pattern: ['  S', ' SG', 'SPS', 'I I', 'III'],
      key: { S: wgI('create:iron_sheet'), G: wgT('minecraft:planks'), P: wgI('minecraft:gunpowder'), I: wgT('c:ingots/iron') }, result: { id: 'dune:wg_mortar', count: 1 } } }],
  wire: [
    { id: 'create:pressing/iron_ingot', r: wgStep('create:pressing', [wgT('c:ingots/iron')], [{ id: 'create:iron_sheet' }]) },
    { id: 'createaddition:rolling/iron_plate', r: wgStep('createaddition:rolling', [wgT('c:plates/iron')], [{ id: 'createaddition:iron_wire', count: 2 }]) },
    { id: 'createaddition:crafting/barbed_wire', r: wgStep('minecraft:crafting_shaped', [wgT('c:wires/iron')], [{ id: 'createaddition:barbed_wire', count: 2 }]) }],
  sandbag: [
    { ours: 'ballast', r: wgStep('create:crushing', [wgI('dunemm:rocksand')], [{ id: 'dune:wg_ballast', count: 2 }, { id: 'dune:wg_ballast', chance: 0.25 }], { processing_time: 200 }) },
    { ours: 'sandbag', r: wgStep('create:deploying', [wgI('minecraft:paper'), wgI('dune:wg_ballast')], [{ id: 'dune:wg_sandbag' }]) }],
  caltrop: [
    { ours: 'caltrop_raw', r: wgStep('create:cutting', [wgI('minecraft:iron_ingot')], [{ id: 'dune:wg_caltrop_raw', count: 3 }], { processing_time: 80 }) },
    { ours: 'caltrop', r: { type: 'minecraft:smoking', category: 'misc', ingredient: wgI('dune:wg_caltrop_raw'), result: { id: 'dune:wg_caltrop' }, experience: 0, cookingtime: 100 } }],
  dressing: [wgOil,
    { ours: 'dressing', r: wgStep('create:filling', [wgT('minecraft:wool'), wgF('createaddition:seed_oil', 100)], [{ id: 'dune:wg_dressing', count: 2 }]) }],
  filter: [
    { ours: 'felt', r: wgStep('create:mixing', [wgI('minecraft:string'), wgI('minecraft:paper'), wgF('minecraft:water', 100)], [{ id: 'dune:wg_felt' }]) },
    { ours: 'filter', r: wgStep('create:splashing', [wgI('dune:wg_felt')], [{ id: 'dune:wg_filter' }]) }],
  lens: [
    { id: 'create:sandpaper_polishing/rose_quartz', r: wgStep('create:sandpaper_polishing', [wgI('create:rose_quartz')], [{ id: 'create:polished_rose_quartz' }]) }],
  flare: [
    { ours: 'flash', r: wgStep('create:milling', [wgI('create:zinc_ingot')], [{ id: 'dune:wg_flash', count: 2 }], { processing_time: 100 }) },
    { ours: 'flare', r: wgStep('create:compacting', [wgI('dune:wg_flash'), wgI('minecraft:paper'), wgI('createbigcannons:gunpowder_pinch')], [{ id: 'dune:wg_flare' }]) }],
  smoke: [wgOil,
    { ours: 'smoke', r: wgStep('create:mixing', [wgT('minecraft:coals'), wgI('minecraft:paper'), wgF('createaddition:seed_oil', 100)], [{ id: 'dune:wg_smoke' }]) }],
  cell: [
    { id: 'createaddition:pressing/zinc_ingot', r: wgStep('create:pressing', [wgT('c:ingots/zinc')], [{ id: 'createaddition:zinc_sheet' }]) },
    { id: 'createaddition:crafting/capacitor_1', r: wgStep('minecraft:crafting_shaped', [wgT('c:plates/zinc')], [{ id: 'createaddition:capacitor' }]) },
    { ours: 'cell', r: wgStep('createaddition:charging', [wgI('createaddition:capacitor')], [{ id: 'dune:wg_cell' }], { energy: 24000, max_charge_rate: 400 }) }],
  sights: [
    { id: 'create:pressing/gold_ingot', r: wgStep('create:pressing', [wgT('c:ingots/gold')], [{ id: 'create:golden_sheet' }]) },
    { id: 'create:sequenced_assembly/precision_mechanism', r: { type: 'create:sequenced_assembly', ingredient: wgT('c:plates/gold'), loops: 5,
      sequence: [wgStep('create:deploying', [wgI('create:cogwheel')], []), wgStep('create:deploying', [wgI('create:large_cogwheel')], []), wgStep('create:deploying', [wgT('c:nuggets/iron')], [])],
      results: [{ id: 'create:precision_mechanism', chance: 120 }, { id: 'create:golden_sheet', chance: 8 }, { id: 'create:andesite_alloy', chance: 8 }] } }]
}

// ---------- what a line is made of ----------
const WG_MACHINES = { 'create:pressing': 'press', 'createaddition:rolling': 'roll', 'create:mixing': 'mix', 'create:compacting': 'compact', 'create:deploying': 'deploy',
  'create:cutting': 'saw', 'create:filling': 'spout', 'create:splashing': 'wash', 'create:crushing': 'crush', 'create:milling': 'mill', 'minecraft:smoking': 'bake',
  'create:mechanical_crafting': 'crafters', 'createaddition:charging': 'coil', 'create:sandpaper_polishing': 'polish', 'create:sequenced_assembly': 'series' }
// Machines and constraints a recipe asks for, read in the recipe itself: the list cannot say more than the line does
function wgStepsOf(r) {
  let out = []
  const add = k => { if (k && out.indexOf(k) < 0) out.push(k) }
  add(WG_MACHINES[r.type])
  if (r.heat_requirement) add('heat')
  if ((r.ingredients || []).some(i => i.fluid)) add('fluid')
  if (r.type == 'create:sequenced_assembly') {
    r.sequence.forEach(x => wgStepsOf(x).forEach(add))
    if (r.results.length > 1) add('sort') // failed pieces come out on the same belt
  }
  return out
}
function wgSteps(id) {
  let out = []
  WG_LINES[id].forEach(x => wgStepsOf(x.r).forEach(k => { if (out.indexOf(k) < 0) out.push(k) }))
  return out
}

// ---------- the front ----------
// base 0: never part of what the front needs to be ready. This file loads after dune_front_engine.js
const WG = 'wg_'
Object.keys(WAR_GOODS).forEach(id => { FRONT_NEEDS[WG + id] = { item: WAR_GOODS[id].item, base: 0, value: WAR_GOODS[id].value, wave: 0 } })
const wgAsked = f => Object.keys(f.need).filter(k => k.indexOf(WG) == 0).map(k => k.slice(WG.length))
const wgShare = (f, id) => f.need[WG + id] ? Math.min(1, f.have[WG + id] / f.need[WG + id]) : 0

const wgSix = f => typeof sixOn == 'function' && sixOn(f)
// Is this good worth bringing to this operation?
function wgUseful(f, id) {
  const word = wgSix(f) ? WG_AIMS[f.aim][id] : ''
  if (word === undefined) return false
  // smoke that stops shots is for an enemy that shoots
  return id != 'smoke' || (word != 'wave' && word != '') || FRONT_FOES[f.foe].some(t => t.indexOf('rifleman') > 0)
}
// The text of what a good does in this operation
const wgText = (f, id) => { let word = f && wgSix(f) ? WG_AIMS[f.aim][id] : ''; return 'wg_fx' + (word ? '_' + word : '') + '.' + id }
// An operation that asks for less bread, water, powder and iron asks for fewer war goods too: their pay stays a bonus
function wgSize(f) {
  const size = frontScale(f.n).stock * FRONT_DIFFICULTY[f.diff]
  if (!wgSix(f)) return size
  const usual = frontNeed(f.n, f.diff), sum = need => Object.keys(usual).reduce((n, k) => n + FRONT_NEEDS[k].value * need[k], 0)
  return size * sum(f.need) / sum(usual)
}
// Up to three goods for a new operation: the ones not asked for the longest, never two of a family. No chance: the forecast must hold
function wgDraw(st) {
  const f = st.front, used = st.wgUsed || {}, ids = Object.keys(WAR_GOODS), size = wgSize(f)
  const mix = id => (f.id * 7919 + (ids.indexOf(id) + 1) * (104729 + f.id * 31)) % 1009
  wgAsked(f).forEach(id => wgDrop(f, id))
  const order = ids.filter(id => wgUseful(f, id)).sort((a, b) => (used[a] || 0) - (used[b] || 0) || mix(a) - mix(b))
  let families = []
  order.forEach(id => {
    if (families.length >= WG_PER_FRONT || families.indexOf(WAR_GOODS[id].family) >= 0) return
    families.push(WAR_GOODS[id].family)
    wgAsk(f, id, size)
    used[id] = f.id
  })
  st.wgUsed = used
}
// An open operation of an older save: goods without a number, or without a use there, are drawn again. True when it changed
function wgMend(st) {
  const f = st.front
  if (!f || f.state != 'open' || !wgSix(f) || !wgAsked(f).some(id => !(f.need[WG + id] > 0) || !wgUseful(f, id))) return false
  wgDraw(st)
  return true
}
function wgDrop(f, id) { delete f.need[WG + id]; delete f.have[WG + id] }
function wgAsk(f, id, size) {
  f.need[WG + id] = Math.max(1, Math.round(WAR_GOODS[id].base * size))
  f.have[WG + id] = 0
}
// Value of the war goods in the depot: frontPay adds their pay to the pool, so nobody else is paid less for them
const wgWorth = f => wgAsked(f).reduce((n, id) => n + WAR_GOODS[id].value * f.have[WG + id], 0)
// What a delivery does: the number of the table, cut to the part that was delivered
const wgFx = (f, id, key) => WAR_GOODS[id].fx[key] * wgShare(f, id)
// Soldiers who can come back: the men each squad had when the battle began, less the ones it has now
function wgFallen(f) {
  let out = []
  ;((f.snap || {}).squads || []).forEach(old => {
    let q = f.squads.filter(x => x.id == old.id)[0]
    if (!q) return
    let left = q.men.slice()
    old.men.forEach(troop => { let i = left.indexOf(troop); if (i < 0) out.push({ q: q, troop: troop }); else left.splice(i, 1) })
  })
  return out
}
const wgRevive = f => Math.round(wgFx(f, 'dressing', 'revive') * frontScale(f.n).stock)
// The wave at which their gun is silenced: the second with every sight, the third with half of them, 0 never
const wgCounter = f => { let part = wgShare(f, 'sights'); return part >= 1 ? WAR_GOODS.sights.fx.counter : part >= 0.5 ? WAR_GOODS.sights.fx.counter + 1 : 0 }
// The foe with the most others around it: { x, z } list, index or -1
function wgCluster(list, radius) {
  let best = -1, most = 0
  list.forEach((a, i) => {
    let n = list.filter(b => Math.hypot(a.x - b.x, a.z - b.z) <= radius).length
    if (n > most) { most = n; best = i }
  })
  return best
}
