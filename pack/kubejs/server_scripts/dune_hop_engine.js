// priority: 1
// Paid flights on Arrakis: price, duration, refusals and the flight kept in the player's data. Rules only, no game
// call (tools/test_hop.js). The game: dune_hop.js.
// A halt is a place where a pilot stands. A player may only fly to a halt they have been near themselves.
const HOP = {
  base: 20, per: 40,      // solari: base + 1 for every "per" blocks
  cap: 150,               // never dearer than this
  near: 300,              // under this the pilot will not start the engines: walk
  secsBase: 8, secsPer: 150, secsMin: 10, secsMax: 30,
  rest: 12000,            // game ticks between two flights of one player (10 minutes)
  board: 10,              // seconds for friends to step aboard
  party: 12,              // blocks around the leader who is invited
  seen: 32,               // blocks from a pilot that make their halt known
  spice: 32,              // spice items a passenger may carry (a block counts 9)
  hot: 300,               // blocks around a live operation: no landing, no leaving
  beasts: 32, sled: 16    // a loaded beast or sled this near is cargo
}
const hopPrice = d => Math.min(HOP.cap, HOP.base + Math.floor(d / HOP.per))
const hopSecs = d => Math.max(HOP.secsMin, Math.min(HOP.secsMax, HOP.secsBase + Math.floor(d / HOP.secsPer)))
const hopDist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// What stands against a flight. f holds the facts, gathered by the game; the first reason in this order is told.
// f: { combat, duel, busy, op, siege, battle, convoy, prisoner, riding, spice, contract, beast, sled, storm, rest }
const HOP_WHY = ['combat', 'duel', 'busy', 'op', 'siege', 'battle', 'convoy', 'prisoner', 'riding', 'spice', 'contract', 'beast', 'sled', 'storm', 'rest']
function hopRefuse(f) {
  var i, k
  for (i = 0; i < HOP_WHY.length; i++) {
    k = HOP_WHY[i]
    if (k == 'spice' ? f.spice > HOP.spice : !!f[k]) return k
  }
  return null
}
// At landing the fare is already paid and the player is in the air: rest and storm do not send them back
const HOP_LATE = ['rest', 'storm', 'riding']
function hopRefuseLate(f) {
  const g = {}
  Object.keys(f).forEach(k => { if (HOP_LATE.indexOf(k) < 0) g[k] = f[k] })
  return hopRefuse(g)
}

// ---------- halts ----------
// st: { next: number, list: { id: { n, x, y, z, name } } }
function hopRead(raw) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  return { next: Number(st.next) || 1, list: st.list || {} }
}
// keeps the number of a halt for good: the buttons of an old window still point at the same place
function hopPut(st, id, x, y, z, name) {
  const old = st.list[id]
  st.list[id] = { n: old ? old.n : st.next++, x: Math.floor(x), y: Math.floor(y), z: Math.floor(z), name: String(name || '') }
  return st.list[id]
}
const hopById = (st, n) => Object.keys(st.list).filter(id => st.list[id].n == n)[0] || null
const hopSeenList = raw => String(raw || '').split('|').filter(s => s)
function hopSeenAdd(raw, id) {
  const l = hopSeenList(raw)
  if (l.indexOf(id) < 0) l.push(id)
  return l.join('|')
}
// The halts a passenger may be flown to from "from": known, far enough, not closed to them
function hopChoices(st, seen, from, closed) {
  const known = hopSeenList(seen)
  return Object.keys(st.list).filter(id => id != from && known.indexOf(id) >= 0 && !closed(id)).map(id => {
    const d = hopDist(st.list[from], st.list[id])
    return { id: id, n: st.list[id].n, d: Math.round(d), price: hopPrice(d), secs: hopSecs(d), near: d < HOP.near }
  }).filter(c => !c.near).sort((a, b) => a.d - b.d)
}

// ---------- the flight ----------
// Kept as text in the player's data, written in the same tick as the fare is taken: a logout, a crash or a closed lot
// leaves a flight that is paid once and finished once.
// { to: halt id, x, y, z: where they land, paid: solari, left: seconds }
function hopFlight(to, halt, paid, secs) { return JSON.stringify({ to: to, x: halt.x, y: halt.y, z: halt.z, paid: paid, left: secs }) }
function hopFlightRead(raw) {
  if (!raw) return null
  try {
    let f = JSON.parse(String(raw))
    return f && typeof f == 'object' && f.to ? f : null
  } catch (err) { return null }
}
// one second of flight: { flight: what to keep ('' when over), land: the flight to finish now, or null }
function hopStep(raw) {
  const f = hopFlightRead(raw)
  if (!f) return { flight: '', land: null }
  f.left = Number(f.left) - 1
  if (f.left > 0) return { flight: JSON.stringify(f), land: null }
  return { flight: '', land: f }
}
