// priority: 1
// The sietch farm, rules only: a real Create machine at work, soil and water counted, a store the tribe eats from.
// Nothing here reads the world (dune_sietchfarm.js does), so tools/test_sietchfarm.js runs it alone.
const SF = {
  address: 'sietch',
  food: { 'minecraft:bread': 1, 'minecraft:baked_potato': 1 },   // rations in one
  soil: 'create:tree_fertilizer',
  perSoil: 8,        // rations one fertiliser pays for
  soilMax: 64,       // rations of soil a farm keeps ahead
  perWater: 8,       // rations one bucket of the common cistern pays for
  day: 32,           // rations a farm can send in one game day; its work ahead is never more
  store: 128,        // rations the sietch keeps
  eats: 16,          // rations eaten in one game day
  look: 5,           // seconds between two looks at the machines: a look that sees one move on a crop = one ration of work
  box: 24,           // blocks around the packager
  apart: 64,         // blocks between two farms: one machine never works for two
  moved: 0.4,        // blocks between two looks under which a machine stands still
  reach: 8,          // blocks to the packager
  hands: 4           // players of one farm
}
const SF_TOOL = /^Block\{create:mechanical_(harvester|plough)\}/
// given once each to those who fed the tribe: days fed, rations of your own, the gift
const SF_STEPS = [
  { days: 3, given: 16, gift: { 'create:brass_casing': 2 }, rep: 2 },
  { days: 7, given: 48, gift: { 'create:electron_tube': 4 }, rep: 3 },
  { days: 14, given: 96, gift: { 'create:precision_mechanism': 1 }, rep: 4 }
]

const sfState = raw => Object.assign({ open: false, farms: [], food: 0, day: -1, fed: 0, last: false, who: {} }, raw || {})
const sfHand = (st, uid) => (st.who[uid] = Object.assign({ given: 0, steps: 0, ate: -1 }, st.who[uid] || {}))
const sfFarmOf = (st, uid) => st.farms.find(f => f.hands.indexOf(uid) >= 0) || null
const sfDayOf = time => Math.floor(time / 24000)

// The farm of this packager for this player: { farm, why }. A second player joins; a farm too near another is refused.
function sfRecord(st, uid, dim, at) {
  let same = st.farms.find(f => f.dim == dim && f.x == at[0] && f.y == at[1] && f.z == at[2])
  if (same && same.hands.indexOf(uid) >= 0) return { farm: same, why: '' }
  if (same && same.hands.length >= SF.hands) return { farm: null, why: 'full' }
  let old = sfFarmOf(st, uid)
  let near = f => f !== same && f.dim == dim && Math.hypot(f.x - at[0], f.z - at[2]) < SF.apart
  if (!same && st.farms.some(f => near(f) && !(f === old && old.hands.length == 1))) return { farm: null, why: 'near' }
  if (!same && old && old.hands.length == 1) {   // the packager is moved: what was sent today stays counted
    old.dim = dim; old.x = at[0]; old.y = at[1]; old.z = at[2]
    return { farm: old, why: '' }
  }
  if (old) old.hands = old.hands.filter(u => u != uid)
  if (!same) {
    same = { dim: dim, x: at[0], y: at[1], z: at[2], hands: [], work: 0, soil: 0, day: old ? old.day : -1, sent: old ? old.sent : 0 }
    st.farms.push(same)
  } else if (old && old.day == same.day) same.sent = Math.max(same.sent, old.sent)
  same.hands.push(uid)
  st.farms = st.farms.filter(f => f.hands.length)
  return { farm: same, why: '' }
}
// one look that saw a machine at work
function sfWork(farm) {
  if (farm.work >= SF.day) return false
  farm.work++
  return true
}
const sfSent = (farm, day) => farm.day == day ? farm.sent : 0

// What a parcel is worth: { why } when it is refused (it stays in the hand), else { rations, soil, buckets }.
// Everything is counted before anything is taken.
function sfJudge(st, farm, address, goods, buckets, day) {
  let rations = 0, soil = 0
  if (address != SF.address) return { why: 'address' }
  if (Object.keys(goods).some(id => !SF.food[id] && id != SF.soil)) return { why: 'goods' }
  Object.keys(goods).forEach(id => { if (id == SF.soil) soil += goods[id] * SF.perSoil; else rations += goods[id] * SF.food[id] })
  if (farm.soil + soil - rations > SF.soilMax) return { why: 'rich' }
  if (rations > farm.work) return { why: 'work' }
  if (sfSent(farm, day) + rations > SF.day) return { why: 'day' }
  if (rations > farm.soil + soil) return { why: 'soil' }
  if (st.food + rations > SF.store) return { why: 'store' }
  let need = Math.ceil(rations / SF.perWater)
  if (need > buckets) return { why: 'water' }
  return { why: '', rations: rations, soil: soil, buckets: need }
}
function sfTake(st, farm, uid, got, day) {
  farm.sent = sfSent(farm, day) + got.rations
  farm.day = day
  farm.work -= got.rations
  farm.soil += got.soil - got.rations
  st.food += got.rations
  sfHand(st, uid).given += got.rations
}
// A new game day: one meal, however many days went by. null when the day is not over.
function sfEat(st, day) {
  if (day <= st.day) return null
  let first = st.day < 0
  st.day = day
  if (first) return null
  st.last = st.food >= SF.eats
  if (st.last) { st.food -= SF.eats; st.fed++ }
  return st.last
}
// the steps this player may take now, each once
function sfDue(st, uid) {
  let hand = sfHand(st, uid), out = []
  while (hand.steps < SF_STEPS.length && st.fed >= SF_STEPS[hand.steps].days && hand.given >= SF_STEPS[hand.steps].given) out.push(SF_STEPS[hand.steps++])
  return out
}
// the meal of the tribe: once in a game day, while the tribe is fed, for those who have fed it
function sfShare(st, uid, day) {
  let hand = sfHand(st, uid)
  if (!hand.given || !st.last) return 'hungry'
  if (hand.ate == day) return 'ate'
  hand.ate = day
  return ''
}
