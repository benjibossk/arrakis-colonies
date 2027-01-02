// priority: 1
// The speciality of a town: one word chosen by who leads it. Three different ones and a capital make the head of a House
// (dune_ladder_engine.js). Rules without a single game call, tested by tools/test_greatbattle.js. The game: dune_townspec.js.
const SPC = {
  list: ['spice', 'army', 'trade', 'workshops', 'knowledge'],
  hall: 3,       // level of the town hall, for a colony founded by a player. A village that is led already has its people
  change: 7,     // game days before a town may change
  towns: 3,      // different specialities a head of House needs
  grace: 7       // game days to take back or replace a lost town, before the laws of the House stop
}
// the save: { town: {k: speciality, day} }. town: 'v:<village>' or 'c:<world>:<colony>'
function spcRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  return st && typeof st == 'object' && !Array.isArray(st) ? st : {}
}
// '' when this town may take this speciality, or the reason
function spcWhy(st, t, k, day) {
  if (SPC.list.indexOf(k) < 0) return 'what'
  if (!t.led && t.hall < SPC.hall) return 'hall'
  const now = st[t.key]
  if (!now) return ''
  return now.k == k ? 'same' : day - now.day < SPC.change ? 'soon' : ''
}
function spcSet(st, t, k, day) {
  if (spcWhy(st, t, k, day)) return false
  st[t.key] = { k: k, day: day }
  return true
}
// towns: what the player and their allies lead now. -> the different specialities among them
function spcKinds(st, towns) {
  const out = []
  towns.forEach(t => {
    const now = st[t.key]
    if (now && (t.led || t.hall >= SPC.hall) && out.indexOf(now.k) < 0) out.push(now.k)
  })
  return out
}
// The head of a House who misses a town: short = { house: day it was first seen }. -> days left, -1 when nothing is missing
function spcShort(short, h, have, day) {
  if (have >= SPC.towns) { delete short[h]; return -1 }
  if (short[h] === undefined) short[h] = day
  return Math.max(0, short[h] + SPC.grace - day)
}
const spcLawful = (short, h, day) => short[h] === undefined || day < short[h] + SPC.grace
