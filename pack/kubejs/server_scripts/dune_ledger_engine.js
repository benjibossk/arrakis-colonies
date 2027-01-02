// The ledger of the solari (dune_ledger.js): what is earned and spent, by whom, where and why, and what looks wrong.
// Pure: a plain object in, a plain object out, no game call. tools/test_ledger.js runs it under node. docs/ECONOMY.md.
// It only watches: no fine, no money taken back, no price moved.
const LED = {
  lines: 300,        // last movements kept, one line for a run of the same kind
  days: 14,          // game days of totals kept, per player and for the world
  alerts: 60,        // alerts kept, one per player, kind and source
  bucket: 300,       // seconds of active play in one bucket
  ring: 12,          // buckets: the rate is what came in over the last active hour
  rate: 1500,        // solari per active hour, every source together (the model tops out near 900: docs/BALANCE.md)
  sourceRate: 1000,  // solari per active hour from one source
  loose: 256,        // solari in a player's hands that no movement, chest or pickup explains
  found: 2000,       // solari out of chests and off the ground beyond what the world ever put there
  loopQty: 16,       // items sold before a buy and sell loop is judged
  loopSum: 200       // solari got back by selling before it is judged
}

const ledNew = () => ({ v: 1, players: {}, gain: {}, spend: {}, back: {}, xfer: {}, days: {}, lines: [], alerts: [], world: 0, worldBy: {}, seq: 0 })

// What a movement is: 'back' is a deposit or an order returned, 'xfer' passes from a player to another: neither is new money
function ledKind(source, amount) {
  const s = String(source)
  if (s.indexOf('back.') === 0) return 'back'
  if (s.indexOf('xfer.') === 0) return 'xfer'
  return amount < 0 ? 'spend' : 'gain'
}

function ledPlayer(st, id, name, house) {
  let p = st.players[id]
  if (!p) p = st.players[id] = { name: id, house: '', gain: {}, spend: {}, back: {}, xfer: {}, days: {}, active: 0, ring: [], base: null, pend: 0, loose: 0, box: 0, floor: 0, first: {}, trade: {} }
  if (name) p.name = name
  if (house !== undefined && house !== null) p.house = house
  return p
}

const ledBump = (o, k, n) => { o[k] = (o[k] || 0) + n }

function ledTrim(days, keep) {
  const keys = Object.keys(days).sort((a, b) => Number(a) - Number(b))
  while (keys.length > keep) delete days[keys.shift()]
}

function ledBucket(p) {
  const i = Math.floor(p.active / LED.bucket)
  let last = p.ring[p.ring.length - 1]
  if (!last || last.i !== i) { last = { i: i, g: 0, s: {} }; p.ring.push(last) }
  while (p.ring.length && p.ring[0].i <= i - LED.ring) p.ring.shift()
  return last
}

// One movement of money. who: { id, name, house, dim, day }. amount is signed: positive is received
function ledAdd(st, who, source, amount) {
  const n = Math.round(Number(amount))
  if (!n) return null
  const p = ledPlayer(st, who.id, who.name, who.house), kind = ledKind(source, n), day = String(who.day || 0)
  const v = kind === 'spend' ? -n : n
  ledBump(p[kind], source, v)
  ledBump(st[kind], source, v)
  if (kind === 'gain' || kind === 'spend') {
    let mine = p.days[day] || (p.days[day] = { gain: 0, spend: 0 })
    let all = st.days[day] || (st.days[day] = { gain: 0, spend: 0 })
    mine[kind] += v
    all[kind] += v
    ledTrim(p.days, LED.days)
    ledTrim(st.days, LED.days)
  }
  p.pend += n
  const dim = String(who.dim || ''), last = st.lines[st.lines.length - 1]
  if (last && last.id === who.id && last.source === source && last.dim === dim && last.day === day && (last.amount < 0) === (n < 0)) {
    last.amount += n
    last.times++
  } else {
    st.lines.push({ day: day, id: who.id, name: p.name, house: p.house, dim: dim, source: source, amount: n, times: 1 })
    while (st.lines.length > LED.lines) st.lines.shift()
  }
  if (kind !== 'gain') return null
  const b = ledBucket(p)
  b.g += n
  ledBump(b.s, source, n)
  return ledRate(st, who.id)
}

// Money owed to one who is away is booked when it reaches their pockets, under the source that owed it
function ledOwe(st, id, source, amount) {
  const n = Math.round(Number(amount))
  if (n <= 0) return
  const p = ledPlayer(st, id), owed = p.owed || (p.owed = [])
  const same = owed.filter(x => x[0] === source)[0]
  if (same) same[1] += n
  else owed.push([source, n])
}

// [[source, amount], ...] for a sum now handed over, the oldest debt first
function ledDue(st, id, amount, fallback) {
  const p = ledPlayer(st, id), owed = p.owed || [], out = []
  let left = Math.round(Number(amount))
  while (left > 0 && owed.length) {
    let k = Math.min(left, owed[0][1])
    out.push([owed[0][0], k])
    owed[0][1] -= k
    left -= k
    if (!owed[0][1]) owed.shift()
  }
  if (left > 0) out.push([fallback, left])
  return out
}

// Money the world puts down without a hand to receive it (coins of a kill, a drop): counted once, here
function ledWorld(st, source, amount) {
  const n = Math.round(Number(amount))
  if (n <= 0) return
  st.world += n
  ledBump(st.worldBy, source, n)
}

function ledActive(st, id, seconds) {
  const p = ledPlayer(st, id)
  p.active += seconds
  ledBucket(p)
}

const ledHours = p => p.active / 3600

// What came in over the last active hour, by source
function ledRecent(p) {
  const out = { all: 0, by: {} }
  p.ring.forEach(b => {
    out.all += b.g
    Object.keys(b.s).forEach(k => ledBump(out.by, k, b.s[k]))
  })
  return out
}

// One alert per player, kind and source: it grows, it is not repeated. Returns it only when it is new or has doubled
function ledAlert(st, id, kind, source, amount) {
  const key = id + '|' + kind + '|' + source
  let a = st.alerts.filter(x => x.key === key)[0]
  if (a) {
    if (amount <= a.amount) return null
    a.amount = amount
    if (amount < a.told * 2) return null
    a.told = amount
    return a
  }
  const p = id ? st.players[id] : null
  a = { key: key, id: id, name: p ? p.name : '', kind: kind, source: source, amount: amount, told: amount, n: ++st.seq }
  st.alerts.push(a)
  while (st.alerts.length > LED.alerts) st.alerts.shift()
  return a
}

function ledRate(st, id) {
  const p = st.players[id], r = ledRecent(p)
  const worst = Object.keys(r.by).sort((a, b) => r.by[b] - r.by[a])[0]
  if (worst && r.by[worst] > LED.sourceRate) return ledAlert(st, id, 'rate', worst, r.by[worst])
  if (r.all > LED.rate) return ledAlert(st, id, 'rate', '*', r.all)
  return null
}

// What the player holds, against what the ledger explains. how: 'loose' (nothing touched it), 'box' (a container was
// open), 'floor' (picked up, dropped, or lost on death). The first look is only a baseline.
function ledSample(st, id, held, how) {
  const p = ledPlayer(st, id)
  if (p.base === null) { p.base = held; p.pend = 0; return null }
  const left = held - p.base - p.pend
  p.base = held
  p.pend = 0
  if (!left) return null
  if (how === 'box' || how === 'floor') {
    p[how] += left
    return left > 0 ? ledFound(st) : null
  }
  p.loose = Math.max(0, p.loose + left)
  return p.loose > LED.loose ? ledAlert(st, id, 'unexplained', '', p.loose) : null
}

// Chests and the ground: one player's loss is another's find, so only the sum of the world can tell a copy
function ledFound(st) {
  const ids = Object.keys(st.players), net = id => st.players[id].box + st.players[id].floor
  const total = ids.reduce((a, id) => a + net(id), 0) - st.world
  if (total <= LED.found) return null
  const top = ids.sort((a, b) => net(b) - net(a))[0]
  return ledAlert(st, top, 'found', '', total)
}

// A deal with a merchant. side 'buy': the item bought for solari; 'sell': the item given for solari
function ledTrade(st, id, side, item, qty, solari) {
  const p = ledPlayer(st, id)
  if (qty <= 0 || solari <= 0) return null
  const t = p.trade[item] || (p.trade[item] = { bq: 0, bs: 0, sq: 0, ss: 0 })
  if (side === 'buy') { t.bq += qty; t.bs += solari } else { t.sq += qty; t.ss += solari }
  if (t.bq <= 0 || t.sq < LED.loopQty || t.ss < LED.loopSum || t.ss / t.sq <= t.bs / t.bq) return null
  return ledAlert(st, id, 'loop', item, Math.round(Math.min(t.sq, t.bq) * (t.ss / t.sq - t.bs / t.bq)))
}

// The first time a player pays for something: hours of active play then. It replaces the estimates of the balance
function ledFirst(st, id, key, day) {
  const p = ledPlayer(st, id)
  if (!p.first[key]) p.first[key] = { hours: Math.round(ledHours(p) * 10) / 10, day: day || 0 }
}

// [source, amount], the largest first
const ledTop = (o, n) => Object.keys(o).map(k => [k, o[k]]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, n)
const ledSum = o => Object.keys(o).reduce((a, k) => a + o[k], 0)
const ledPerHour = p => ledHours(p) < 0.25 ? 0 : Math.round(ledSum(p.gain) / ledHours(p))
