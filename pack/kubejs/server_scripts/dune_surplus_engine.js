// priority: 1
// The surplus counter: what the Create workshops of a team make too much of is weighed by lots and pays for decorations
// only, never for solaris. Rules alone, no game here (game: dune_surplus.js, test: tools/test_surplus.js).
// A record: { p: points in hundredths toward the next token, got, used, lots, w: { id: weariness }, sc: [[dim, x, y, z]], given }
const SUR = { lot: 64, first: 20, more: 3, last: 40, turn: 6, tired: 3, tires: 38, floor: 25, scales: 3, price: 40, every: 100, near: 48, reach: 8 }
// Made in a workshop, and cannot be turned back into what made it. Points for a lot of 64
const SUR_GOODS = {
  'create:andesite_alloy': 1, 'create:iron_sheet': 1, 'create:copper_sheet': 1, 'create:golden_sheet': 2, 'create:brass_ingot': 2, 'create:brass_sheet': 3,
  'create:andesite_casing': 3, 'create:copper_casing': 3, 'create:brass_casing': 5, 'create:electron_tube': 4, 'create:belt_connector': 2, 'create:propeller': 3,
  'create:whisk': 3, 'create:polished_rose_quartz': 2, 'create:cardboard': 1, 'create:sturdy_sheet': 12, 'create:precision_mechanism': 30
}
const SUR_SHOP = [
  { key: 'claustra', id: 'dune:sur_claustra', n: 8, cost: 1 }, { key: 'runner', id: 'dune:sur_runner', n: 8, cost: 1 }, { key: 'lamp', id: 'dune:sur_lamp', n: 2, cost: 1 },
  { key: 'bull', id: 'dune:sur_bull', n: 1, cost: 3 }, { key: 'fish', id: 'dune:sur_fish', n: 1, cost: 4 }, { key: 'worm', id: 'dune:sur_worm', n: 1, cost: 4 },
  { key: 'colossus', id: 'dune:sur_colossus', n: 1, cost: 10 }
]
function surNew() { return { p: 0, got: 0, used: 0, lots: 0, w: {}, sc: [], given: false } }
// What a token costs now, in points: each one earned makes the next dearer, up to a limit
function surPrice(r) { return SUR.first + SUR.more * Math.min(r.got, SUR.last) }
// Percent paid for a good: the counter has seen too much of it
function surWorth(r, id) { return Math.max(SUR.floor, 100 - 2 * (r.w[id] || 0)) }
function surGain(r, id) { return SUR_GOODS[id] * surWorth(r, id) }
function surPurse(r) { return r.got - r.used }
function surPercent(r) { return Math.min(99, Math.floor(r.p / surPrice(r))) }
// One lot is weighed. Gives the number of tokens it earned
function surWeigh(r, id) {
  r.p += surGain(r, id)
  r.lots++
  Object.keys(r.w).forEach(k => { if (k != id && --r.w[k] <= 0) delete r.w[k] })
  r.w[id] = Math.min(SUR.tires, (r.w[id] || 0) + SUR.tired)
  let won = 0
  while (r.p >= surPrice(r) * 100) { r.p -= surPrice(r) * 100; r.got++; won++ }
  return won
}
// What the counter takes in one turn from { id: count }: the least tired good first. Gives { take: { id: count }, won }
function surTurn(r, stock) {
  let left = {}, out = { take: {}, won: 0 }
  Object.keys(stock).forEach(id => { if (SUR_GOODS[id]) left[id] = stock[id] })
  for (let i = 0; i < SUR.turn; i++) {
    let ids = Object.keys(left).filter(id => left[id] >= SUR.lot)
    if (!ids.length) break
    ids.sort((a, b) => surWorth(r, b) - surWorth(r, a) || SUR_GOODS[b] - SUR_GOODS[a] || (a < b ? -1 : 1))
    left[ids[0]] -= SUR.lot
    out.take[ids[0]] = (out.take[ids[0]] || 0) + SUR.lot
    out.won += surWeigh(r, ids[0])
  }
  return out
}
// k: place in the shop. Gives the row bought, or null. The caller saves, then gives
function surBuy(r, k) {
  let row = SUR_SHOP[k]
  if (!row || surPurse(r) < row.cost) return null
  r.used += row.cost
  return row
}
// Somebody who worked alone joins a team: the record goes into the team's, and is no more
function surMerge(book, from, to) {
  let a = book.teams[from]
  if (!a || from == to) return false
  let b = book.teams[to]
  delete book.teams[from]
  if (!b) { book.teams[to] = a; return true }
  b.p += a.p; b.got += a.got; b.used += a.used; b.lots += a.lots; b.given = b.given || a.given
  b.p = Math.min(b.p, surPrice(b) * 100 - 1)
  Object.keys(a.w).forEach(id => { b.w[id] = Math.max(b.w[id] || 0, a.w[id]) })
  a.sc.forEach(q => { if (b.sc.length < SUR.scales) b.sc.push(q) })
  return true
}
const surSame = (a, b) => a[0] == b[0] && a[1] == b[1] && a[2] == b[2] && a[3] == b[3]
function surOwner(book, at) { return Object.keys(book.teams).filter(id => book.teams[id].sc.some(q => surSame(q, at)))[0] || '' }
// '': the desk is now this team's
function surPlace(book, id, at) {
  let who = surOwner(book, at)
  if (who) return who == id ? '' : 'other'
  let r = book.teams[id] = book.teams[id] || surNew()
  if (r.sc.length >= SUR.scales) return 'many'
  r.sc.push(at)
  return ''
}
function surRemove(book, at) {
  let who = surOwner(book, at)
  if (who) book.teams[who].sc = book.teams[who].sc.filter(q => !surSame(q, at))
  return who != ''
}
