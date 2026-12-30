// priority: 1
// The works: five recipes that open the closed parts of Create, and twelve orders that use them (docs/CREATE_LIFE.md).
// Rules and data only, without a game call: tools/test_createlife.js runs this file alone.
// Game side: dune_createlife.js. Recipes are registered by dune_createlife_recipes.js.

// ---------- the recipes, always open ----------
const clR = (type, ingredients, results, more) => Object.assign({ type: 'create:' + type, ingredients: ingredients, results: results }, more || {})
const clMany = (id, n) => { let out = []; for (let i = 0; i < n; i++) out.push({ item: id }); return out }
const clWater = n => ({ type: 'neoforge:single', amount: n, fluid: 'minecraft:water' })
function clRecipes() {
  return [
    // netherrack, found on no world: blaze cakes, bronze and bioethanol all wait for it
    clR('haunting', [{ item: 'minecraft:magma_block' }], [{ id: 'minecraft:netherrack' }]),
    // fertiliser without coral: pressed plants, bone and the poverty grass that holds the sand
    clR('mixing', [{ item: 'createaddition:biomass' }, { item: 'minecraft:bone_meal' }, { item: 'dune:wkd_grass' }, clWater(250)], [{ id: 'create:tree_fertilizer', count: 2 }]),
    // the wing of the glider, straight: its own first step would ask for an elytra
    clR('compacting', clMany('create:white_sail', 4).concat(clMany('minecraft:phantom_membrane', 2), clMany('dunemm:plastic_fibers', 2)), [{ id: 'createornithopterglider:wing_mesh' }]),
    // optics: a crystal grown from quartz and spice
    clR('mixing', clMany('minecraft:quartz', 2).concat([{ item: 'dunemm:spice' }]), [{ id: 'minecraft:amethyst_shard' }], { heat_requirement: 'heated' }),
    // the cardboard of parcels, from desert wood
    clR('mixing', clMany('dunemm:mesquite_sapling', 4).concat([clWater(250)]), [{ id: 'create:pulp' }])
  ]
}

// ---------- the orders ----------
// kind: parcel (goods packed by Create, handed over at the port of the world `to`), flight, hold.
// after: the order done before. gift: once, to the one who hands over the last parcel.
const CL_ORDERS = [
  { key: 'fuel', loop: 'farm', kind: 'parcel', after: null, to: 'arrakis', wants: { 'createaddition:biomass_pellet': 16 }, gift: { 'create:blaze_cake': 4 } },
  { key: 'soil', loop: 'farm', kind: 'parcel', after: 'fuel', to: 'caladan', wants: { 'create:tree_fertilizer': 16 }, gift: { 'minecraft:melon_seeds': 4, 'dune:wkd_creosote': 8 } },
  { key: 'rations', loop: 'farm', kind: 'parcel', after: 'soil', to: 'arrakis', wants: { 'minecraft:bread': 64 }, gift: { 'minecraft:phantom_membrane': 4 } },
  { key: 'wing', loop: 'explore', kind: 'parcel', after: 'rations', to: 'giedi', wants: { 'createornithopterglider:wing_mesh': 2 }, gift: { 'minecraft:firework_rocket': 16 } },
  { key: 'survey', loop: 'explore', kind: 'flight', after: 'wing', to: null, wants: {}, gift: { 'minecraft:amethyst_shard': 4 } },
  { key: 'eyes', loop: 'explore', kind: 'parcel', after: 'survey', to: 'kaitain', wants: { 'simulated:optical_sensor': 2, 'create:electron_tube': 8 }, gift: { 'create:precision_mechanism': 1 } },
  { key: 'rails', loop: 'explore', kind: 'parcel', after: 'fuel', to: 'giedi', wants: { 'create:track': 64, 'create:railway_casing': 4 }, gift: { 'create:precision_mechanism': 1 } },
  { key: 'steel', loop: 'fight', kind: 'parcel', after: 'fuel', to: 'giedi', wants: { 'createbigcannons:steel_ingot': 16 }, gift: { 'create:blaze_cake': 4 } },
  { key: 'rounds', loop: 'fight', kind: 'parcel', after: 'steel', to: 'caladan', wants: { 'createbigcannons:machine_gun_round': 64 }, gift: { 'minecraft:gunpowder': 16 } },
  { key: 'shells', loop: 'fight', kind: 'parcel', after: 'steel', to: 'kaitain', wants: { 'createbigcannons:he_shell': 4, 'createbigcannons:timed_fuze': 4 }, gift: { 'create:precision_mechanism': 1 } },
  { key: 'armour', loop: 'fight', kind: 'parcel', after: 'rounds', to: 'arrakis', wants: { 'create:sturdy_sheet': 8 }, gift: { 'create:blaze_cake': 8 } },
  { key: 'hold', loop: 'fight', kind: 'hold', after: 'rounds', to: null, wants: {}, gift: { 'minecraft:gunpowder': 16 } }
]
const CL_LOOPS = ['farm', 'explore', 'fight']
const CL = {
  share: 16,                                        // blocks: a friend this near is credited with the same parcel
  marks: 4, leg: 160, bend: 60, ring: 24, high: 12, beacon: 5, // the flight: marks, blocks between them, their sway, their reach, height that counts as flying, size of the beacon
  crate: 'create:packager', reach: 8, near: 48,     // the defence: its machine, how close it is, how far one may go
  ready: 20, waves: [3, 4], more: 2, ring2: 20, away: 30, limit: 600  // seconds, raiders, raiders per extra player, blocks, seconds, seconds
}
const clOrder = key => CL_ORDERS.filter(o => o.key == key)[0] || null

// ---------- one player's book: { done: [key], part: { key: { id: n } }, fly: null | { dim, marks, at } } ----------
function clBook(raw) {
  let b = raw && typeof raw == 'object' ? raw : {}
  return { done: Array.isArray(b.done) ? b.done : [], part: b.part && typeof b.part == 'object' ? b.part : {}, fly: b.fly || null }
}
const clDone = (book, key) => book.done.indexOf(key) >= 0
const clOpen = (book, o) => !clDone(book, o.key) && (!o.after || clDone(book, o.after))
const clAddress = text => String(text === null || text === undefined ? '' : text).trim().toLowerCase()

// Goods { id: n } laid against an order: null when one of them is not asked, or is more than what is still missing.
function clAdd(o, part, goods) {
  let sum = Object.assign({}, part || {}), ids = Object.keys(goods)
  if (!ids.length) return null
  if (ids.some(id => !(goods[id] > 0) || !(o.wants[id] > 0) || (sum[id] || 0) + goods[id] > o.wants[id])) return null
  ids.forEach(id => { sum[id] = (sum[id] || 0) + goods[id] })
  return sum
}
// a friend standing by: the same goods, never more than what they still miss
function clShare(o, part, goods) {
  let sum = Object.assign({}, part || {})
  Object.keys(goods).forEach(id => { if (o.wants[id] > 0) sum[id] = Math.min(o.wants[id], (sum[id] || 0) + goods[id]) })
  return sum
}
const clFull = (o, part) => Object.keys(o.wants).every(id => ((part || {})[id] || 0) >= o.wants[id])
const clMissing = (o, part) => Object.keys(o.wants).map(id => [id, o.wants[id] - ((part || {})[id] || 0)]).filter(q => q[1] > 0)
// What a parcel does for a player: { why } when refused, else { order, part, full }. Nothing is taken on a refusal.
function clJudge(book, world, address, goods) {
  if (!world) return { why: 'port' }
  if (clAddress(address) != world) return { why: 'address' }
  let open = CL_ORDERS.filter(o => o.kind == 'parcel' && o.to == world && clOpen(book, o))
  if (!open.length) return { why: 'none' }
  let good = open.map(o => ({ order: o, part: clAdd(o, book.part[o.key], goods) })).filter(q => q.part)[0]
  if (!good) return { why: 'goods' }
  good.full = clFull(good.order, good.part)
  return good
}
function clFinish(book, key) {
  if (clDone(book, key)) return false
  book.done.push(key)
  delete book.part[key]
  if (key == 'survey') book.fly = null
  return true
}

// ---------- the flight ----------
// four marks from (x, z), swaying left and right of the line `angle`
function clMarks(x, z, angle) {
  let out = []
  for (let i = 1; i <= CL.marks; i++) {
    let side = (i % 2 ? 1 : -1) * CL.bend
    out.push([Math.round(x + Math.cos(angle) * CL.leg * i - Math.sin(angle) * side), Math.round(z + Math.sin(angle) * CL.leg * i + Math.cos(angle) * side)])
  }
  return out
}
// a mark counts in the air only: under a wing, or this high above the ground
const clAloft = (gliding, y, ground) => gliding === true || y - ground >= CL.high
const clPassed = (mark, x, z) => Math.hypot(mark[0] - x, mark[1] - z) <= CL.ring

// ---------- the defence ----------
const clRaiders = (wave, players) => CL.waves[wave] + CL.more * (Math.max(1, players) - 1)
// what happens now: 'wait', 'wave', 'won', 'lost'. run: { wave, next, gone, from }, times in seconds
function clStep(run, now, left, present, crate) {
  if (!crate || run.gone >= CL.away || now - run.from > CL.limit) return 'lost'
  if (left > 0 || present == 0) return 'wait'
  if (run.wave >= CL.waves.length) return 'won'
  return now >= run.next ? 'wave' : 'wait'
}
