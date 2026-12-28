// priority: 1
// The smuggling line: the rules alone, no game object (tools/test_line.js).
// A line is up to six caches; the stretch between two caches is open once its owner has walked it. A shipment is
// not simulated: it is paid for in spice, waits at the last cache for its owner, and its fate is drawn there.
// Nothing is earned without its owner standing there, and one shipment leaves per war day.
const LNE = {
  caches: 6, legMin: 60, legMax: 400, testLeg: 5,
  cargo: 32, rep: 10, cap: 320,
  heat: 2, heatMax: 10, waitMax: 600, testWait: 5,
  riskMax: 0.75, far: 300,
  war: { powder: 8, sheet: 16 }
}
const LNE_COURIERS = { runner: 0.12, guide: 0.04, veteran: 0.04 }
const LNE_COVERS = ['water', 'salvage', 'pilgrims']
const LNE_BUYERS = { town: { price: 5, talk: 0.05 }, guild: { price: 7, talk: 0.15 }, choam: { price: 9, talk: 0.3 } }
const LNE_CUTS = { 10: 0, 20: 0.07, 30: 0.14 }
const LNE_USES = ['purse', 'war']

const lneNew = () => ({ caches: [], heat: [], heatDay: 0, sent: -1, ship: null, done: 0 })
function lneRead(raw) {
  const l = lneNew()
  if (!raw || !raw.caches) return l
  for (let k in l) if (raw[k] !== undefined && raw[k] !== null) l[k] = raw[k]
  return l
}
const lneDist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2])
const lneLegs = l => Math.max(0, l.caches.length - 1)
// caches: [x, y, z, cover 0..3, walked from the one before]
function lneReady(l) {
  return l.caches.length >= 2 && l.caches.slice(1).every(c => c[4])
}
function lneLength(l) {
  let sum = 0
  for (let i = 1; i < l.caches.length; i++) sum += lneDist(l.caches[i - 1], l.caches[i])
  return sum
}

// patrols forget one mark a war day on every stretch
function lneCool(l, day) {
  const gone = day - l.heatDay
  if (gone > 0) l.heat = l.heat.map(h => Math.max(0, h - gone))
  l.heatDay = day
}
const lneHeatAll = (l, n) => { l.heat = l.heat.map(h => Math.max(0, Math.min(LNE.heatMax, h + n))) }

// What a patrol can see of a place: roof: something over it; high: how many of the eight ground heights around
// stand two blocks or more above it
const lneCover = (roof, high) => Math.min(3, (roof ? 1 : 0) + (high >= 5 ? 2 : high >= 3 ? 1 : 0))

function lneAdd(l, x, y, z, cover, test) {
  if (l.ship) return 'shipping'
  if (l.caches.length >= LNE.caches) return 'full'
  const at = [x, y, z, cover, false], min = test ? LNE.testLeg : LNE.legMin
  if (l.caches.length) {
    let d = lneDist(l.caches[l.caches.length - 1], at)
    if (d > LNE.legMax) return 'far'
    if (d < min) return 'near'
    if (l.caches.some(c => lneDist(c, at) < min)) return 'near'
    l.heat.push(0)
  }
  l.caches.push(at)
  return ''
}
function lneDrop(l) {
  if (l.ship) return 'shipping'
  if (!l.caches.length) return 'none'
  l.caches.pop()
  if (l.heat.length > lneLegs(l)) l.heat.pop()
  return ''
}
// the first stretch still to walk: the number of the cache where it ends, or 0
function lneToWalk(l) {
  for (let i = 1; i < l.caches.length; i++) if (!l.caches[i][4]) return i
  return 0
}

// the cover the patrols look into that day
const lneWatched = day => LNE_COVERS[Math.abs(day * 7 + 3) % LNE_COVERS.length]

function lneRisk(l, o, day) {
  const heat = l.heat.length ? l.heat.reduce((a, h) => a + h, 0) / l.heat.length : 0
  const seen = l.caches.reduce((a, c) => a + 3 - c[3], 0) / l.caches.length
  let r = 0.05 + 0.05 * heat + 0.05 * seen + LNE_COURIERS[o.courier] - LNE_CUTS[o.cut]
  if (o.cover == lneWatched(day)) r += 0.2
  // a long line tires everyone but a guide with a paracompass
  if (o.courier != 'guide' && lneLength(l) > LNE.far) r += 0.1
  return Math.round(Math.max(0, Math.min(LNE.riskMax, r)) * 100) / 100
}
// what the buyer counts out, and what is left once the courier has had their part
function lneGross(l, buyer) {
  return Math.min(LNE.cap, Math.round(LNE.cargo * LNE_BUYERS[buyer].price * (1 + Math.min(0.5, lneLength(l) / 2000))))
}
const lneNet = (l, o) => Math.round(lneGross(l, o.buyer) * (100 - o.cut) / 100)
const lneBribe = (l, o) => Math.round(lneGross(l, o.buyer) * (o.courier == 'veteran' ? 0.15 : 0.3))
const lneWait = (l, test) => test ? LNE.testWait : Math.min(LNE.waitMax, Math.round(lneLength(l) / 4))

// o: { courier, cover, buyer, cut, use }. '' or the reason
function lneSend(l, o, day, now, test) {
  if (l.ship) return 'shipping'
  if (!lneReady(l)) return 'closed_way'
  if (l.sent >= day) return 'today'
  if (LNE_COURIERS[o.courier] === undefined || LNE_COVERS.indexOf(o.cover) < 0 || !LNE_BUYERS[o.buyer] || LNE_CUTS[o.cut] === undefined || LNE_USES.indexOf(o.use) < 0) return 'bad'
  lneCool(l, day)
  l.ship = { courier: o.courier, cover: o.cover, buyer: o.buyer, cut: o.cut, use: o.use, risk: lneRisk(l, o, day), due: now + lneWait(l, test) * 20, stop: null }
  l.sent = day
  lneHeatAll(l, LNE.heat)
  return ''
}
// The owner stands at the last cache. Returns { state: 'none'|'early'|'stopped'|'through', ... }
function lneArrive(l, now, rnd) {
  const s = l.ship
  if (!s) return { state: 'none' }
  if (s.stop !== null) return { state: 'stopped', leg: s.stop }
  if (now < s.due) return { state: 'early', wait: Math.ceil((s.due - now) / 20) }
  if (rnd() < s.risk) {
    // where the patrols know the way best, or anywhere when they know it nowhere better
    let worst = 0
    l.heat.forEach((h, i) => { if (h > l.heat[worst]) worst = i })
    s.stop = worst
    return { state: 'stopped', leg: worst }
  }
  return lneLand(l, 1, rnd)
}
// share: 1 the whole cargo, 0.5 by a longer way
function lneLand(l, share, rnd) {
  const s = l.ship, pay = s.use == 'purse' ? Math.round(lneNet(l, s) * share) : 0, goods = {}
  if (s.use == 'war') Object.keys(LNE.war).forEach(k => { goods[k] = Math.round(LNE.war[k] * share) })
  const talked = rnd() < LNE_BUYERS[s.buyer].talk
  if (talked) lneHeatAll(l, LNE.heat)
  l.ship = null
  l.done++
  return { state: 'through', use: s.use, pay: pay, goods: goods, talked: talked, buyer: s.buyer }
}
// The one real choice of an incident: pay | divert | sacrifice
function lneChoose(l, what, money, rnd) {
  const s = l.ship
  if (!s || s.stop === null) return { state: 'none' }
  if (what == 'pay') {
    let bribe = lneBribe(l, s)
    if (money < bribe) return { state: 'poor', cost: bribe }
    let out = lneLand(l, 1, rnd)
    out.cost = bribe
    return out
  }
  if (what == 'divert') {
    l.heat[s.stop] = Math.max(0, l.heat[s.stop] - 3)
    return lneLand(l, 0.5, rnd)
  }
  // the cache beyond the stretch is given up with the cargo: the patrols think they have it all
  l.ship = null
  l.caches.splice(s.stop + 1, 1)
  if (s.stop + 1 < l.caches.length) l.caches[s.stop + 1][4] = false
  l.heat.splice(s.stop, 1)
  lneHeatAll(l, -LNE.heatMax)
  return { state: 'sacrificed', cache: s.stop + 2 }
}
