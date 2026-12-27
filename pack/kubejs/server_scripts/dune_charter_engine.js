// The Guild charter, rules only (game side: dune_charter.js, test: tools/test_charter.js, design: docs/LIVING_STORY.md 5.9).
// A merchant voyage between Caladan and Giedi Prime: a load, an incident, the customs, a road on foot, one person to face.
// Saved: { seq, trips: [trip], people: { uuid: person }, site: { port: { x, z } } }. The load is written in the trip, never in a bag:
// nothing to copy, nothing to lose with a disconnection. Money moves at two moments only: the departure and the end.
const CHR = { hold: 8, fee: 20, credit: 160, trips: 2, crew: 3, idle: 72000, far: 160, near: 12,
  lost: 40, duty: 0.1, dutyMin: 5, bribe: 0.12, backs: 2, box: 40, water: 'dune:literjon', errand: 4, errandPay: 15, errandMin: 20, name: 3 }
// Both ways: the wire waits in the warehouses of CHOAM, the furs are hoarded on Giedi Prime. The price per crate falls and
// comes back in the book of the trade counter (dune_trade_engine.js): the two never add up.
const CHR_CARGO = {
  rice: { cost: 40, pay: 68, from: ['caladan'] },
  fur: { cost: 40, pay: 72, from: ['caladan', 'giedi'] },
  shigawire: { cost: 60, pay: 102, from: ['caladan', 'giedi'] }
}
const CHR_KEYS = ['rice', 'fur', 'shigawire']
const CHR_PORTS = { caladan: { to: 'giedi', house: 'atreides' }, giedi: { to: 'caladan', house: 'harkonnen' } }
// What the person at each port asks for, chapter after chapter. carry: what leaves from that port with the next voyage.
const CHR_STORY = {
  giedi: [{ k: 'rice', n: 2 }, { k: 'fur', n: 1 }, { k: 'shigawire', n: 3 }, { carry: 'nephew' }],
  caladan: [{ k: 'shigawire', n: 2 }, { k: 'fur', n: 2 }, { carry: 'letter' }, { k: 'shigawire', n: 2 }]
}
const CHR_END = 4
const CHR_INCIDENTS = { guest: ['hide', 'pay', 'hand'], cold: ['fur', 'rice', 'water'], box: ['take', 'refuse'], weight: ['keep', 'tell', 'report'] }

const chrNew = () => ({ seq: 0, trips: [], people: {}, site: {} })
function chrPerson(d, id) {
  if (!d.people[id]) d.people[id] = { step: { giedi: 0, caladan: 0 }, mark: { giedi: 0, caladan: 0 }, seen: [], debt: 0, clean: 0, shade: 0, owed: 0, tip: false, done: 0 }
  return d.people[id]
}
const chrOf = (d, id) => d.trips.filter(t => t.owner == id || t.crew.indexOf(id) >= 0)[0] || null
const chrCrates = t => CHR_KEYS.reduce((n, k) => n + (t.load[k] || 0), 0)
const chrHas = (t, what) => t.secrets.indexOf(what) >= 0
// the wire cuts what stands beside it: one place is lost to a partition as soon as it is not alone
const chrWall = t => t.load.shigawire > 0 && chrCrates(t) > t.load.shigawire ? 1 : 0
const chrUsed = t => chrCrates(t) + chrWall(t) + t.secrets.filter(x => x != 'letter').length
const chrCost = load => CHR_KEYS.reduce((n, k) => n + (load[k] || 0) * CHR_CARGO[k].cost, 0)

// ---------- why a world is short of something: the war and its leaders, never a die ----------
// news: { embargo: [houses], works: [houses that arm], market: 'dear' | 'normal' | 'cheap', rich: house }
function chrNews(st, choamHouse) {
  const L = leadOn(st) ? st.lead : { effects: [], plans: [] }, m = warMarket(st)   // dune_leaders_engine.js, dune_war_engine.js
  const out = { embargo: L.effects.filter(e => e.kind == 'embargo').map(e => e.target), works: L.plans.filter(e => e.kind == 'factory').map(e => e.h), market: m.state, rich: m.house }
  if (choamHouse) out.embargo.push(choamHouse)
  return out
}
function chrDemand(news, k, port) {
  const h = CHR_PORTS[port].house, is = (why, x) => ({ why: why, x: x })
  if (news.embargo.indexOf(h) >= 0) return is('embargo', 1.5)
  if (k != 'fur' && news.works.indexOf(h) >= 0) return is('works', 1.3)
  if (k == 'fur' && news.market == 'dear') return news.rich == h ? is('rich', 1.3) : is('poor', 0.8)
  return is('calm', 1)
}

// ---------- the load ----------
function chrSign(d, id, name, from, now) {
  if (!CHR_PORTS[from]) return 'port'
  if (chrOf(d, id)) return 'one'
  if (d.trips.length >= CHR.trips) return 'full'
  d.trips.push({ id: ++d.seq, owner: id, name: name, crew: [], from: from, to: CHR_PORTS[from].to, state: 'load', load: { rice: 0, fur: 0, shigawire: 0 }, cost: 0,
    errand: false, gauge: { rice: 0, fur: 0, shigawire: 0 }, hands: {}, incident: '', answer: '', secrets: [], opened: false, short: '', habit: '', demand: {}, banned: false, backs: 0, credit: false, told: false, last: now })
  return ''
}
function chrPack(t, k, n) {
  if (t.state != 'load' || t.errand) return 'late'
  if (CHR_CARGO[k].from.indexOf(t.from) < 0) return 'goods'
  t.load[k] += n
  if (t.load[k] < 0 || chrUsed(t) > CHR.hold) { t.load[k] -= n; return n > 0 ? 'hold' : 'crate' }
  return ''
}
// A load of the Guild for those who owe: nothing to pay, nothing to earn but the debt
function chrErrand(d, t) {
  if (t.state != 'load') return 'late'
  if (!(chrPerson(d, t.owner).debt > 0)) return 'free'
  t.errand = true
  t.load = { rice: 0, fur: 0, shigawire: 0 }
  t.load[t.from == 'caladan' ? 'rice' : 'shigawire'] = CHR.errand
  return ''
}
const CHR_HABIT = Array.from(['rice', 'fur', 'shigawire'])
const chrHabit = (port, day) => CHR_HABIT[(day * 2 + (port == 'giedi' ? 1 : 0)) % 3]
// what one may be told before the load is closed: a friend at the other end, or a guest who paid with a word
const chrKnows = (o, port) => o.tip || (o.step[port] >= CHR_END && o.mark[port] > 0)
// The next incident is the one met the longest ago, among those that this load can meet
function chrIncident(o, t) {
  const fit = Object.keys(CHR_INCIDENTS).filter(x => x == 'cold' ? t.load.rice + t.load.fur > 0 : x == 'weight' ? !t.errand : true)
  fit.sort((a, b) => o.seen.indexOf(a) - o.seen.indexOf(b))
  return fit[0]
}
const chrBill = t => t.errand ? 0 : chrCost(t.load) + CHR.fee * (1 + t.crew.length)
// what goes wrong with a departure, '' when nothing: the caller takes the money only then
function chrGoCheck(d, t, credit, purse) {
  if (t.state != 'load') return 'late'
  if (!chrCrates(t)) return 'empty'
  const bill = chrBill(t)
  if (credit && !t.errand) return chrPerson(d, t.owner).debt > 0 ? 'debt' : bill > CHR.credit ? 'credit' : ''
  return purse < bill ? 'money' : ''
}
function chrGo(d, t, credit, news, day, now) {
  const o = chrPerson(d, t.owner)
  t.cost = chrBill(t)
  t.credit = credit && !t.errand
  if (t.credit) o.debt += t.cost
  CHR_KEYS.forEach(k => { t.demand[k] = chrDemand(news, k, t.to).x })
  t.banned = !t.errand && news.embargo.indexOf(CHR_PORTS[t.to].house) >= 0
  t.habit = chrHabit(t.to, day)
  const chapter = CHR_STORY[t.from][o.step[t.from]]
  // nobody is forced to take the nephew: he comes when a place was left for him
  if (chapter && chapter.carry && !t.errand && (chapter.carry == 'letter' || chrUsed(t) < CHR.hold)) t.secrets.push(chapter.carry)
  t.incident = chrIncident(o, t)
  o.seen = o.seen.filter(x => x != t.incident).concat([t.incident])
  o.tip = false
  t.state = 'fly'
  t.last = now
}

// ---------- on the way ----------
const chrFull = t => CHR_KEYS.slice().sort((a, b) => t.load[b] - t.load[a])[0]
function chrDropOne(t, k) { if (t.load[k] > 0) t.load[k]--; if (!t.load[k]) t.gauge[k] = 0 }
// room for one more: a free place, or a crate left on the quay
function chrRoom(t) {
  if (chrUsed(t) < CHR.hold) return true
  if (chrCrates(t) < 2) return false
  chrDropOne(t, chrFull(t))
  return true
}
// purse: solari and water in hand. { why } refused, else { solari, water } to take
function chrAnswer(d, t, a, purse, water) {
  if (t.state != 'fly' || t.answer) return { why: 'late' }
  if (CHR_INCIDENTS[t.incident].indexOf(a) < 0) return { why: 'late' }
  const o = chrPerson(d, t.owner), out = { why: '', solari: 0, water: 0 }
  if (t.incident == 'guest') {
    if (a == 'pay') { if (purse < CHR.fee) return { why: 'money' }; out.solari = CHR.fee; o.tip = true }
    if (a == 'hide') { if (!chrRoom(t)) return { why: 'hold' }; t.secrets.push('guest') }
    if (a == 'hand') { o.clean++; o.mark[t.to]-- }
  }
  if (t.incident == 'cold') {
    if (a == 'water') { if (water < 1) return { why: 'water' }; out.water = 1 }
    if (a == 'fur' && t.load.rice) t.gauge.rice = 80
    if (a == 'rice' && t.load.fur) t.gauge.fur = 80
    // alone in the hold, the goods do not get everything for nothing
    if (a != 'water' && !(t.load.rice && t.load.fur)) t.gauge[t.load.fur ? 'fur' : 'rice'] = 60
  }
  if (t.incident == 'box' && a == 'take') { if (!chrRoom(t)) return { why: 'hold' }; t.secrets.push('box') }
  if (t.incident == 'weight') {
    if (a == 'report') { out.solari = -CHR_CARGO[chrFull(t)].cost; chrDropOne(t, chrFull(t)); o.mark[t.from]-- } else t.short = a
  }
  t.answer = a
  return out
}
function chrOpen(t) {
  if (!chrHas(t, 'box') || t.opened) return 'late'
  t.opened = true
  return ''
}

// ---------- the customs ----------
const chrName = o => o.clean - o.shade >= CHR.name ? 'clean' : o.shade - o.clean >= CHR.name ? 'shade' : ''
const chrWorth = t => CHR_KEYS.reduce((n, k) => n + t.load[k] * CHR_CARGO[k].pay * (t.demand[k] || 1), 0)
function chrDuty(o, t) {
  if (t.errand) return 0
  const n = chrName(o)
  return Math.max(CHR.dutyMin, Math.round(chrWorth(t) * CHR.duty * (n == 'clean' ? 0.5 : n == 'shade' ? 1.5 : 1)))
}
// forbidden goods cost him more than a look away: he asks double
const chrBribe = (o, t) => Math.max(15, Math.round(chrWorth(t) * CHR.bribe * (t.banned ? 2 : 1) * (chrName(o) == 'shade' ? 0.75 : 1)))
// what he opens: his habit of the day, and the largest pile too when the name is known for the wrong reasons
const chrFinds = (o, t, k) => k == t.habit || (chrName(o) == 'shade' && k == chrFull(t))
function chrSeize(d, t) {
  const o = chrPerson(d, t.owner), took = t.secrets.slice()
  if (chrHas(t, 'nephew')) { o.step.giedi = CHR_END; o.mark.giedi = -9; o.mark.caladan-- }
  if (chrHas(t, 'letter')) o.mark.caladan--
  if (chrHas(t, 'guest')) o.mark[t.to]--
  t.secrets = []
  return took
}
// how: declare, bribe, or hide in one of the goods. { why } or { solari, took, end, lost }
function chrCustoms(d, t, how, under, purse) {
  if (t.state != 'customs') return { why: 'late' }
  const o = chrPerson(d, t.owner), out = { why: '', solari: 0, took: [], end: false, lost: 0, caught: false }
  if (how == 'declare') {
    out.took = chrSeize(d, t)
    // under an embargo the honest merchant is turned back, his goods bought at three quarters
    if (t.banned) { out.end = true; o.clean++; return out }
    // no purse: the duty is written down, nobody is held at a gate for five solari
    out.solari = Math.min(purse, chrDuty(o, t))
    out.owed = chrDuty(o, t) - out.solari
    o.debt += out.owed
    o.clean++
  } else if (how == 'bribe') {
    if (purse < chrBribe(o, t)) return { why: 'money' }
    out.solari = chrBribe(o, t)
    o.shade++
  } else {
    if (!(t.load[under] > 0)) return { why: 'crate' }
    let seen = chrFinds(o, t, under)
    o.shade++
    if (seen) {
      out.caught = true
      out.took = chrSeize(d, t)
      out.lost = Math.ceil(chrCrates(t) / (t.banned ? 2 : 4))
      for (let i = 0; i < out.lost; i++) chrDropOne(t, chrFull(t))
    }
  }
  t.state = 'road'
  if (!chrCrates(t)) out.end = true
  return out
}

// ---------- the road: one second with a load ----------
// at: { sky, night, wet, moved (blocks in the second), crouch }. fur fears the sun, rice sweats on the move and dries
// under the open sky, wire cuts its crate when one runs and is tightened crouching.
function chrStrain(k, at) {
  const jolt = at.moved > 7.5 ? Math.min(60, at.moved * 3) : 0
  if (k == 'fur') return jolt + (at.sky && !at.night && !at.wet ? 5 : -8)
  if (k == 'rice') return jolt + (at.wet ? 10 : at.moved > 0.5 ? 5 : at.sky ? -10 : 0)
  return jolt + (at.moved > 5 ? 8 : at.moved > 0.5 ? 1 : at.crouch ? -12 : -2)
}
// true when a crate is lost
function chrSecond(t, k, at) {
  if (!(t.load[k] > 0)) return false
  t.gauge[k] = Math.max(0, t.gauge[k] + chrStrain(k, at))
  if (t.gauge[k] < 100) return false
  t.gauge[k] = CHR.lost
  chrDropOne(t, k)
  return true
}
const chrHand = (t, k) => t.hands[k] || t.owner
function chrFell(t, id) {
  const k = CHR_KEYS.filter(x => t.load[x] > 0 && chrHand(t, x) == id).sort((a, b) => t.load[b] - t.load[a])[0]
  if (t.state != 'road' || !k) return ''
  chrDropOne(t, k)
  return k
}

// ---------- face to face ----------
const chrNeed = (o, port) => CHR_STORY[port][o.step[port]] || null
const chrMet = (need, t) => !!need && !!need.k && !t.errand && t.load[need.k] >= need.n
function chrPrice(o, t, k, how, share, demand) {
  const old = o.step[t.to] >= CHR_END && o.mark[t.to] <= 0 && o.mark[t.to] > -9
  return Math.floor(CHR_CARGO[k].pay * share * (demand || t.demand[k] || 1) * (how == 'fair' ? 0.9 : 1) * (old ? 1.1 : 1))
}
// While loading: what one more crate would bring, behind those already aboard
const chrNext = (o, t, k, book, now, demand) => chrPrice(o, t, k, 'full', Math.max(TRADE_RULE.low, tradeShare(book, t.owner, k, now) - t.load[k] * TRADE_RULE.fall), demand)
// Sells crate by crate, each one a little cheaper, and writes it in the book: { all, by: { cargo: solari } }
function chrSell(o, t, how, book, now) {
  const need = chrNeed(o, t.to), out = { all: 0, by: {} }
  let half = t.short == 'tell'
  CHR_KEYS.forEach(k => {
    const n = t.load[k] - (how == 'gift' && need.k == k ? need.n : 0)
    out.by[k] = 0
    for (let i = 0; i < n; i++) {
      let share = tradeShare(book, t.owner, k, now), one = chrPrice(o, t, k, how, share)
      if (half && k == chrFull(t)) { one = Math.floor(one / 2); half = false }
      out.by[k] += one
      tradeWrite(book, t.owner, k, share - TRADE_RULE.fall, now, tradeOld(book, t.owner, k, 2), tradeOld(book, t.owner, k, 3))
    }
    out.all += out.by[k]
  })
  if (chrHas(t, 'box') && !t.opened) out.all += CHR.box
  return out
}
// What the screen announces: the same sale, on a copy of the book
const chrQuote = (o, t, how, book, now) => chrSell(o, t, how, JSON.parse(JSON.stringify(book)), now)
// how: full, fair, gift. Takes the trip out of the list. { why } or { income, step, trust, cleared }
function chrSettle(d, t, how, book, now) {
  if (t.state != 'road') return { why: 'late' }
  const o = chrPerson(d, t.owner), need = chrNeed(o, t.to), met = chrMet(need, t), out = { why: '', income: 0, step: false, trust: 0, cleared: 0, sold: chrCrates(t), box: false }
  if (how == 'gift' && !met) return { why: 'gift' }
  if (t.errand) {
    out.cleared = Math.min(o.debt, Math.max(CHR.errandMin, out.sold * CHR.errandPay))
    o.debt -= out.cleared
    chrEnd(d, t)
    return out
  }
  out.income = chrSell(o, t, how, book, now).all
  out.trust = (how == 'full' ? -1 : how == 'fair' ? 1 : 2) + (t.short == 'keep' ? -1 : t.short == 'tell' ? 1 : 0) + (chrHas(t, 'guest') ? 1 : 0)
  if (chrHas(t, 'guest')) o.tip = true
  if (chrHas(t, 'box')) { if (t.opened) out.trust++; else out.box = true }
  o.mark[t.to] = Math.max(-9, o.mark[t.to] + out.trust)
  if (chrHas(t, 'nephew')) o.step.giedi = CHR_END
  if (chrHas(t, 'letter')) o.step.caladan = 3
  if (met) { o.step[t.to]++; out.step = true }
  chrEnd(d, t)
  return out
}
// The debt is served first, but a merchant who paid his own load keeps half of what it brings: { kept, cleared }
function chrRepay(o, income, onCredit) {
  const cleared = Math.min(o.debt, onCredit ? income : Math.floor(income / 2))
  o.debt -= cleared
  return { kept: income - cleared, cleared: cleared }
}
function chrEnd(d, t) {
  chrPerson(d, t.owner).done++
  d.trips = d.trips.filter(x => x !== t)
}
// Given up, turned back or forgotten: the Guild buys what is left. Before the departure nothing was paid.
function chrBack(d, t, part) {
  const worth = t.state == 'load' || t.errand ? 0 : Math.floor(chrCost(t.load) * part)
  d.trips = d.trips.filter(x => x !== t)
  return worth
}
const chrOld = (t, now) => now - t.last > CHR.idle || now < t.last - CHR.idle
// A saved record from another version, or damaged: what cannot be read is left out, a debt or a chapter never
function chrClean(d) {
  const n = chrNew()
  if (!d || typeof d != 'object') return n
  Object.keys(n).forEach(k => { if (d[k] !== undefined && d[k] !== null) n[k] = d[k] })
  n.trips = n.trips.filter(t => t && CHR_PORTS[t.to] && t.load && t.gauge)
  return n
}
