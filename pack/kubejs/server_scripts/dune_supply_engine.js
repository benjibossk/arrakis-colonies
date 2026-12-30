// priority: 1
// Supply under fire: the rules, without a single game call (tested by tools/test_supply.js). Design: docs/CREATE_LIFE.md.
// An operation of the front may get two waves of relief guards. Each one marches when its goods have come in Create
// parcels; without them the wave is lost and the battle goes on as it always did.
// What came is kept in the operation itself (st.front.sup), so it ends with it.
const SUP = {
  address: 'front',
  first: 2,                       // the wave of the battle that calls the first relief; the second comes with the next
  drop: 12,                       // blocks around the depot where a parcel dropped from the air is picked up
  thanks: 64,                     // the player this close to the depot is thanked for a parcel nobody handed over
  sight: 170, close: 60, ahead: 30,   // a carrier this far from the depot meets the enemy, this many blocks ahead
  high: 12,                       // blocks above the ground: whoever flies passes over the ambush
  foes: 3, most: 6, life: 240     // men of the ambush, at most, and seconds before they give up
}
const SUP_LOADS = [
  { key: 'rations', wants: { 'minecraft:bread': 12, 'legendarysurvivaloverhaul:purified_water_bottle': 3 } },
  { key: 'arms', wants: { 'minecraft:gunpowder': 6, 'create:iron_sheet': 12 } }
]

// A sabotage and an ambush hold no post: nobody waits for a relief there
const supFits = f => !!f && f.posts > 0
function supLoad(f, k) {
  let out = {}, scale = frontScale(f.n).stock * FRONT_DIFFICULTY[f.diff]   // dune_front_engine.js
  Object.keys(SUP_LOADS[k].wants).forEach(id => { out[id] = Math.ceil(SUP_LOADS[k].wants[id] * scale) })
  return out
}
function supWants(f) {
  let out = {}
  SUP_LOADS.forEach((l, k) => Object.assign(out, supLoad(f, k)))
  return out
}
const supGot = f => (f.sup || {}).got || {}
function supDone(f, k) {
  let wants = supLoad(f, k), got = supGot(f)
  return Object.keys(wants).every(id => (got[id] || 0) >= wants[id])
}
// What is still missing: { id: count }, load after load
function supMissing(f, k) {
  let wants = supLoad(f, k), got = supGot(f), out = {}
  Object.keys(wants).forEach(id => { if (wants[id] > (got[id] || 0)) out[id] = wants[id] - (got[id] || 0) })
  return out
}
// A parcel { address, goods } brought to the front. Taken whole or not at all.
// { why: 'address' | 'goods' } or { why: '', full: [keys of the loads it completes] }
function supTake(f, parcel) {
  if (!parcel || parcel.address != SUP.address) return { why: 'address', full: [] }
  let before = SUP_LOADS.map((l, k) => supDone(f, k))
  let got = clAdd({ wants: supWants(f) }, supGot(f), parcel.goods)   // dune_createlife_engine.js
  if (!got) return { why: 'goods', full: [] }
  f.sup = Object.assign({ met: 0 }, f.sup || {}, { got: got })
  return { why: '', full: SUP_LOADS.filter((l, k) => !before[k] && supDone(f, k)).map(l => l.key) }
}
// The relief called by this wave: its number, or -1
const supCalled = wave => wave >= SUP.first && wave < SUP.first + SUP_LOADS.length ? wave - SUP.first : -1

// Where three guards go: first the empty places, { q, troop } each; then one squad more ('squad'); in a full army they
// bring dressings ('care').
function supMen(f) {
  let list = []
  f.squads.forEach(q => {
    let left = q.men.slice()
    FRONT_SQUADS[q.kind].forEach(troop => {
      let i = left.indexOf(troop)
      if (i >= 0) left.splice(i, 1)
      else if (list.length < FRONT_SQUAD) list.push({ q: q, troop: troop })
    })
  })
  return { list: list, how: list.length ? 'fill' : frontMen(f) + FRONT_SQUAD <= FRONT_ARMY ? 'squad' : 'care' }
}
// One ambush for each load that is not there yet, two in an operation
const supMeets = f => ((f.sup || {}).met || 0) < SUP_LOADS.length - SUP_LOADS.filter((l, k) => supDone(f, k)).length
const supFoes = near => Math.max(SUP.foes, Math.min(SUP.most, SUP.foes + near - 1))
// The ambush stands on the way to the depot, never in it
function supSpot(p, site) {
  let far = Math.hypot(site.x - p.x, site.z - p.z)
  if (far < SUP.close || far > SUP.sight) return null
  return { x: Math.floor(p.x + (site.x - p.x) * SUP.ahead / far), z: Math.floor(p.z + (site.z - p.z) * SUP.ahead / far) }
}
