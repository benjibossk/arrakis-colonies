// The late war, rules only (game side: dune_latewar.js, test: tools/test_latewar.js, docs/LIVING_STORY.md 6.16).
// The tanks and the price of spice, the soostones and the two states of the split, the size of their patrols.
// Our own inventions on the ground of the last two books; nothing here is taken from them.

// ---------- the tanks ----------
// Spice grown in tanks is worth less to a caravan. It never gets cheaper to buy than the best price any caravan
// pays without the tanks (11), so no spice bought in one state is ever sold back at a gain in another.
const LTW_TANKS = { off: 2, floor: 11 }
const ltwTankEra = era => era == 5 || era == 6
// saved: what left on the ships (dune_exodus.js), done: the missions won
const ltwTanked = (era, saved, done) => ltwTankEra(era) && ((!!saved && saved.indexOf('tanks') >= 0) || (era == 6 && !!(done || {}).e6_scytale))
const ltwSpice = (pr, tanked) => tanked ? { sell: pr.sell - LTW_TANKS.off, buy: Math.max(LTW_TANKS.floor, pr.buy - LTW_TANKS.off) } : pr

// ---------- the two states ----------
// Each state pays stones for some goods and asks stones for others: { item: [count of a lot, stones] }.
// The test proves that the best price a state pays for one piece stays under the cheapest price a state asks for it.
const LTW_STATES = {
  sisters: {
    planet: 'wallach', troops: ['atreides_trooper@benegesserit/noble', 'atreides_trooper'],
    pays: { 'minecraft:bread': [8, 2], 'minecraft:iron_ingot': [4, 3], 'minecraft:leather': [4, 3] },
    asks: { 'dunemm:plastic_fibers': [4, 8], 'dune:literjon': [1, 10] }
  },
  border: {
    planet: 'kaitain', troops: ['harkonnen_trooper@matretrooper', 'harkonnen_overseer@matre'],
    pays: { 'minecraft:bread': [8, 3], 'dunemm:plastic_fibers': [4, 3], 'minecraft:iron_ingot': [4, 2] },
    asks: { 'minecraft:iron_ingot': [4, 8], 'minecraft:bread': [8, 9], 'dunemm:plasteel_ingot': [2, 14] }
  }
}
const LTW_DAY = 30            // stones one player can earn in a day of the world
const ltwStateOf = planet => Object.keys(LTW_STATES).filter(k => LTW_STATES[k].planet == planet)[0] || null
// The money exists while the sixth era lasts and the two orders have split
const ltwSplit = (era, splits) => era == 6 && splits > 0
function ltwBook(raw, cycle) {
  let b = null
  try { b = raw ? JSON.parse(raw) : null } catch (err) { b = null }
  return b && b.cycle == cycle ? b : { cycle: cycle, purse: {}, day: {} }
}
const ltwPurse = (b, id) => b.purse[id] || 0
const ltwEarned = (b, id, day) => b.day[id] && b.day[id][0] == day ? b.day[id][1] : 0
// lots: how many the player holds. Returns the lots taken (0: none, the day is full or nothing held)
function ltwSell(b, id, state, item, lots, day) {
  const deal = LTW_STATES[state] && LTW_STATES[state].pays[item]
  if (!deal) return 0
  const n = Math.max(0, Math.min(Math.floor(lots), Math.floor((LTW_DAY - ltwEarned(b, id, day)) / deal[1])))
  if (!n) return 0
  b.purse[id] = ltwPurse(b, id) + n * deal[1]
  b.day[id] = [day, ltwEarned(b, id, day) + n * deal[1]]
  return n
}
function ltwBuy(b, id, state, item) {
  const deal = LTW_STATES[state] && LTW_STATES[state].asks[item]
  if (!deal || ltwPurse(b, id) < deal[1]) return false
  b.purse[id] = ltwPurse(b, id) - deal[1]
  return true
}

// ---------- patrols and settlers ----------
const LTW_CAP = 6             // of one patrol, or of the settlers
const LTW_RING = 36           // blocks from the port: outside its pad of 55 x 55
const LTW_NEAR = 96           // a player this close to the middle calls them
const LTW_WALK = 20           // seconds at one point of the round
const ltwCount = players => players > 0 ? Math.min(LTW_CAP, 2 + players) : 0
// the point of the round that soldier i walks to, at this second
function ltwPost(middle, i, count, second, ring) {
  const a = (Math.floor(second / LTW_WALK) / 8 + i / Math.max(1, count) / 6) * Math.PI * 2
  return { x: Math.floor(middle.x + Math.cos(a) * ring), z: Math.floor(middle.z + Math.sin(a) * ring) }
}

// Who walks where: the Sisterhood's men at their port, the other state's at its own, the families at their new home
const LTW_PATROLS = {
  sisters: [{ kind: 'atreides_trooper', job: 'tegveteran' }],
  border: [{ kind: 'harkonnen_overseer', job: 'matretrooper' }, { kind: 'harkonnen_trooper', job: 'matretrooper' }]
}
const LTW_SETTLERS = ['nursery', 'weigher', 'skywatcher'].map(job => ({ kind: 'smuggler_trooper', job: job }))
