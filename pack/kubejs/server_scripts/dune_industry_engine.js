// priority: 1
// Three industries, rules and data only, without a game call (tools/test_industry.js runs this file alone).
// Game side: dune_industry.js; recipes are registered from IND_RECIPES by dune_industry_recipes.js.
// Grown plasteel (stravidium fibres, wiki), spice fibre (Fremen paper and cloth, wiki), shigawire (Salusa vine, wiki).
// The stravidium outcrop, the creosote stand, the three baths and the four ends are ours.

// raw: what one block of a site gives. cost: solari for 16 of the same, ordered once the place is known.
const IND_SOURCES = {
  stravidium: { dim: 'dune:arrakis', block: 'dune:ind_stravidium_rock', raw: 'dune:ind_stravidium_ore', cost: 30, shears: false },
  creosote: { dim: 'dune:arrakis', block: 'dune:ind_creosote', raw: 'dune:ind_plant_fibre', cost: 12, shears: false },
  vine: { dim: 'dune:salusa_secundus', block: 'dune:ind_vine', raw: 'dune:ind_vine_cut', cost: 30, shears: true }
}
const IND = { sources: 6, give: 4, lot: 16, guards: 3, pay: 20, near: 48, from: 400, to: 700, rework: 16, proofPay: 30 }
const IND_HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers', 'bene_gesserit']
// a town workshop takes one step of a chain: the building asked, what goes in, what comes out, and the tool spent for each
const IND_WORKSHOPS = {
  plasteel: { hut: 'blacksmith', from: 'dune:ind_brittle', to: 'dunemm:plasteel_ingot', tool: null },
  weave: { hut: 'dyer', from: 'dune:ind_pulp', to: 'dune:ind_cloth_{house}', tool: null },
  wire: { hut: 'fletcher', from: 'dune:ind_thread', to: 'dune:ind_reel', tool: 'dune:ind_spool' }
}
// one proof for each chain: the best goods of it, shown once. All four ends for the fibre.
const IND_PROOFS = {
  plasteel: [['dune:ind_plate_a', 4]],
  weave: [['dune:ind_spice_paper', 4], ['dune:ind_rope', 4], ['dune:ind_spice_cloth', 4], ['dune:ind_board', 2]],
  wire: [['dune:ind_reel', 8]]
}
// the two buyers, once a day each: a Fremen for rope and paper, the town for cloth of any House
const IND_BUYERS = {
  fremen: { pay: 30, asks: [['dune:ind_rope', 8], ['dune:ind_spice_paper', 8]] },
  town: { pay: 24, asks: [['dune:ind_cloth_{house}', 8]] }
}

// ---------- the recipes, in the words of Create ----------
const indI = id => ({ item: id.indexOf(':') < 0 ? 'dune:ind_' + id : id })
const indF = (fluid, amount) => ({ type: 'neoforge:single', amount: amount, fluid: fluid })
const indO = (id, count, chance) => {
  const o = { id: id.indexOf(':') < 0 ? 'dune:ind_' + id : id }
  if (count > 1) o.count = count
  if (chance !== undefined) o.chance = chance
  return o
}
const indR = (type, ingredients, results, more) => Object.assign({ type: 'create:' + type, ingredients: ingredients, results: results }, more || {})
// deploying: held is the second ingredient; keep: it stays in the hand
const indSeqDeploy = (wip, held, keep) => Object.assign(indR('deploying', [indI(wip), indI(held)], [indO(wip)]), keep ? { keep_held_item: true } : {})
const indSeqPress = wip => indR('pressing', [indI(wip)], [indO(wip)])
const indSeq = (input, wip, sequence, results) => ({ type: 'create:sequenced_assembly', ingredient: indI(input), transitional_item: indO(wip), sequence: sequence, loops: 1, results: results })

const IND_BATHS = ['create:honey', 'minecraft:water', 'minecraft:lava']
// the billet after 0, 1 and 2 good baths
const IND_BILLETS = ['billet', 'billet_q1', 'billet_q2', 'billet_q3']
function indRecipes() {
  const out = []
  // A. grown plasteel
  out.push(indR('crushing', [indI('stravidium_ore')], [indO('grit', 2), indO('minecraft:iron_nugget', 1, 0.5)], { processing_time: 200 }))
  out.push(indR('splashing', [indI('grit')], [indO('fibre_raw'), indO('minecraft:gravel', 1, 0.25)]))
  out.push(indSeq('fibre_raw', 'fibre_wip', [indSeqPress('fibre_wip'), indSeqDeploy('fibre_wip', 'minecraft:string')], [indO('fibre')]))
  out.push(indR('mixing', [indI('fibre'), indI('dunemm:plasteel_ingot')], [indO('billet')], { heat_requirement: 'superheated' }))
  // the cooling line: the right bath makes the billet better, any other makes it brittle
  for (let n = 0; n < 3; n++) IND_BATHS.forEach((bath, k) => {
    out.push(indR('filling', [indI(IND_BILLETS[n]), indF(bath, 250)], [indO(k == n ? IND_BILLETS[n + 1] : 'brittle')]))
  })
  out.push(indR('pressing', [indI('billet_q1')], [indO('dune:plasteel_sheet')]))
  out.push(indR('pressing', [indI('billet_q2')], [indO('plate_b')]))
  out.push(indR('pressing', [indI('billet_q3')], [indO('plate_a')]))
  out.push(indR('cutting', [indI('plate_b')], [indO('dune:plasteel_sheet', 2)], { processing_time: 100 }))
  out.push(indR('cutting', [indI('plate_a')], [indO('dune:plasteel_sheet', 3)], { processing_time: 100 }))
  // scrap goes back to the start, less than it was
  out.push(indR('crushing', [indI('brittle')], [indO('minecraft:iron_nugget', 3), indO('grit', 1, 0.25)], { processing_time: 200 }))

  // B. spice fibre
  out.push(indR('milling', [indI('dunemm:spice')], [indO('residue', 2), indO('dunemm:spice', 1, 0.1)], { processing_time: 100 }))
  out.push(indR('mixing', [indI('residue'), indI('residue'), indI('plant_fibre'), indF('minecraft:water', 1000)], [indO('wet_pulp', 2)]))
  // the press gives the water back: the basin fills and stops unless it is piped out, back to the mixer
  out.push(indR('compacting', [indI('wet_pulp')], [indO('pulp'), { id: 'minecraft:water', amount: 375 }]))
  // four ends for one pulp
  out.push(indR('pressing', [indI('pulp')], [indO('spice_paper', 2)]))
  out.push(indR('cutting', [indI('pulp')], [indO('rope')], { processing_time: 100 }))
  out.push(indR('deploying', [indI('pulp'), indI('minecraft:string')], [indO('spice_cloth')]))
  out.push(indR('compacting', [indI('pulp'), indI('pulp'), indI('pulp'), indI('pulp')], [indO('board')], { heat_requirement: 'heated' }))
  out.push(indR('deploying', [indI('create:sail_frame'), indI('spice_cloth')], [indO('create:white_sail')]))

  // C. shigawire
  out.push(indR('filling', [indI('vine_cut'), indF('minecraft:water', 500)], [indO('vine_soaked')]))
  out.push(indR('cutting', [indI('vine_soaked')], [indO('vine_stripped'), indO('minecraft:string', 1, 0.25)], { processing_time: 100 }))
  out.push(indSeq('vine_stripped', 'thread_wip', ['die_coarse', 'die_fine', 'die_finest'].map(d => indSeqDeploy('thread_wip', d, true)), [indO('thread')]))
  // one reel in seven breaks as it is wound: the thread is lost, the spool is not
  out.push(indSeq('thread', 'reel_wip', [indSeqDeploy('reel_wip', 'spool'), indSeqPress('reel_wip')],
    [{ id: 'dune:ind_reel', chance: 85 }, { id: 'dune:ind_reel_broken', chance: 15 }]))
  out.push(indR('cutting', [indI('reel_broken')], [indO('spool')], { processing_time: 100 }))
  return out
}

// the hand table: what needs no machine. { out: [id, count], in: ingredients }
function indCrafts() {
  const d = x => 'dune:ind_' + x
  const list = [
    { out: [d('die_coarse'), 1], in: ['create:andesite_alloy', 'create:andesite_alloy', 'minecraft:iron_ingot', 'minecraft:iron_ingot'] },
    { out: [d('die_fine'), 1], in: [d('die_coarse'), 'minecraft:copper_ingot', 'minecraft:copper_ingot'] },
    { out: [d('die_finest'), 1], in: [d('die_fine'), 'create:brass_ingot', 'create:brass_ingot'] },
    { out: [d('spool'), 4], in: ['minecraft:stick', 'minecraft:stick', 'minecraft:iron_nugget'] },
    { out: ['minecraft:paper', 2], in: [d('spice_paper')] },
    { out: ['minecraft:lead', 2], in: [d('rope'), d('rope')] },
    { out: ['minecraft:oak_planks', 4], in: [d('board')] },
    { out: ['minecraft:chain', 4], in: [d('reel')] },
    // the leaves of a creosote one has planted (dune_wikidesert_plants.js) also give the fibre
    { out: [d('plant_fibre'), 1], in: ['dune:wkd_creosote_leaf', 'dune:wkd_creosote_leaf'] }
  ]
  // the colours of the House: three lengths and a pole make its war standard
  IND_HOUSES.forEach(h => list.push({ out: ['dune:etendard_' + (h == 'smugglers' ? 'contrebande' : h), 1], in: [d('cloth_' + h), d('cloth_' + h), d('cloth_' + h), 'minecraft:stick'] }))
  return list
}

// what is in hand of a list of asks, with the House written in: null when all is there, else the first that is short
function indShort(asks, house, count) {
  for (let i = 0; i < asks.length; i++) {
    let id = asks[i][0].replace('{house}', house)
    if (count(id) < asks[i][1]) return [id, asks[i][1]]
  }
  return null
}
// guards for n players, never more than a task may keep alive
const indGuards = n => Math.min(24, Math.round(IND.guards * (n >= 8 ? 3.5 : n >= 4 ? 2.5 : n >= 2 ? 1.5 : 1)))
