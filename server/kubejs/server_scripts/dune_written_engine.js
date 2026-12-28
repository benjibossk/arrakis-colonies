// The written missions: six puzzles that are the heart of one operation each. Rules only, without a single game call
// (tested by tools/test_written.js); the game side is in dune_written_acts.js, the operations in dune_written_data.js.
// A puzzle is a plain state kept in the run (saved with it). Every station is a barrel in the world:
//   init(rnd) -> state          count -> number of stations
//   view(st, i) -> { lines: [text], buttons: [[key, color, verb, arg, ...text args]] }
//   act(st, i, verb, arg) -> [text]; it sets st.done (with st.flag, the choice) or st.lost
// A text is [key, ...args], an argument being a string, a number or another text. Keys start with `wr.`.

const wrInt = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1))
function wrShuffle(rnd, list) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(rnd() * (i + 1)), t = a[i]
    a[i] = a[j]
    a[j] = t
  }
  return a
}
const wrRange = n => { const a = []; for (let i = 0; i < n; i++) a.push(i); return a }
const wrSum = a => a.reduce((s, x) => s + x, 0)
const wrIndex = (arg, n) => { const i = Number(arg); return String(arg) !== '' && i === Math.floor(i) && i >= 0 && i < n ? i : -1 }
function wrPerms(list) {
  if (list.length < 2) return [list]
  let out = []
  list.forEach((x, i) => wrPerms(list.slice(0, i).concat(list.slice(i + 1))).forEach(rest => { out.push([x].concat(rest)) }))
  return out
}
// the last move of a solved puzzle: two ends, written in the run as a flag
function wrChoice(st, flags) {
  return flags.map(f => ['wr.choice.' + f, f == flags[0] ? 'green' : 'gold', 'choose', f])
}
function wrChoose(st, arg, flags) {
  if (!st.solved || st.done || flags.indexOf(String(arg)) < 0) return []
  st.done = true
  st.flag = String(arg)
  return [['wr.chosen.' + st.flag]]
}

// ---------- 1. the three valves of a nursery station ----------
// Four beds, three valves. A valve feeds two beds at once, and which two is only learnt by opening it.
// Station 3 is the gauge: it alone shows the levels, what each bed needs, and drains (the water drained is lost).
const WR_PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]]
// the least water still needed: how often each valve is opened, then what has to be drained
function wrValveCost(st) {
  let best = 1e9
  for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) for (let c = 0; c < 7; c++) {
    let level = st.level.slice(), n = [a, b, c]
    n.forEach((times, v) => st.pipes[v].forEach(bed => { level[bed] += times }))
    if (level.some((l, k) => l < st.want[k])) continue
    let cost = 2 * (a + b + c) + wrSum(level.map((l, k) => l - st.want[k]))
    if (cost < best) best = cost
  }
  return best
}
const wrValves = {
  count: 4,
  init: rnd => {
    let pipes = []
    do pipes = wrShuffle(rnd, WR_PAIRS).slice(0, 3)
    while (wrRange(4).some(bed => !pipes.some(p => p.indexOf(bed) >= 0)))
    const times = [wrInt(rnd, 1, 2), wrInt(rnd, 1, 3), wrInt(rnd, 1, 2)], want = [0, 0, 0, 0]
    times.forEach((n, v) => pipes[v].forEach(bed => { want[bed] += n }))
    return { pipes: pipes, want: want, level: [0, 0, 0, 0], water: 2 * wrSum(times) + 6, known: [false, false, false] }
  },
  view: (st, i) => {
    if (i < 3) return {
      lines: [['wr.valves.valve', i + 1, st.known[i] ? ['wr.valves.feeds', st.pipes[i][0] + 1, st.pipes[i][1] + 1] : ['wr.valves.unknown']], ['wr.valves.tank', st.water]],
      buttons: st.solved ? [] : [['wr.button.open', 'aqua', 'open', String(i)]]
    }
    const lines = [['wr.valves.tank', st.water]].concat(wrRange(4).map(k => ['wr.valves.bed', k + 1, st.level[k], st.want[k]]))
    if (st.solved) return { lines: lines.concat([['wr.valves.ripe']]), buttons: wrChoice(st, ['tribe', 'duke']) }
    return { lines: lines, buttons: wrRange(4).filter(k => st.level[k] > 0).map(k => ['wr.button.drain', 'gold', 'drain', String(k), k + 1]) }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 3 ? wrChoose(st, arg, ['tribe', 'duke']) : []
    if (st.solved) return []
    let say = []
    if (verb == 'open' && i < 3 && Number(arg) === i) {
      if (st.water < 2) return [['wr.valves.dry']]
      st.water -= 2
      st.known[i] = true
      st.pipes[i].forEach(bed => { st.level[bed]++ })
      say = [['wr.valves.flows', st.pipes[i][0] + 1, st.pipes[i][1] + 1]]
    } else if (verb == 'drain' && i == 3) {
      let k = wrIndex(arg, 4)
      if (k < 0 || st.level[k] < 1) return []
      if (st.water < 1) return [['wr.valves.dry']]
      st.water--
      st.level[k]--
      say = [['wr.valves.drained', k + 1]]
    } else return []
    if (st.level.every((l, k) => l == st.want[k])) {
      st.solved = true
      say.push(['wr.valves.solved'])
    } else if (wrValveCost(st) > st.water) {
      st.lost = true
      say.push(['wr.valves.lost'])
    }
    return say
  }
}

// ---------- 2. nine sacks of the quota, one of them false ----------
// Three weighings on a beam with two pans. Sand poured in makes a sack heavy, spice skimmed makes it light.
// Stations: 0 the sacks (off the beam, left pan, right pan), 1 the beam, 2 the steward, who hears one accusation.
const wrScales = {
  count: 3,
  init: rnd => ({ bad: wrInt(rnd, 0, 8), heavy: rnd() < .5, pan: [0, 0, 0, 0, 0, 0, 0, 0, 0], left: 3, log: [], pick: -1 }),
  view: (st, i) => {
    const side = p => wrRange(9).filter(k => st.pan[k] == p).map(k => k + 1).join(' ')
    const beam = [['wr.scales.pans', side(1) || '-', side(2) || '-']]
    if (i == 0) return {
      lines: beam.concat([['wr.scales.sacks']]),
      buttons: st.solved ? [] : wrRange(9).map(k => ['wr.scales.sack' + st.pan[k], st.pan[k] == 1 ? 'aqua' : st.pan[k] == 2 ? 'gold' : 'gray', 'move', String(k), k + 1])
    }
    if (i == 1) return {
      lines: beam.concat([['wr.scales.left', st.left]], st.log.map(w => ['wr.scales.was.' + w[2], w[0], w[1]])),
      buttons: st.solved ? [] : [['wr.button.weigh', 'green', 'weigh', ''], ['wr.button.clear', 'gray', 'clear', '']]
    }
    if (st.solved) return { lines: [['wr.scales.caught', st.bad + 1]], buttons: wrChoice(st, ['denounce', 'cover']) }
    if (st.pick < 0) return { lines: [['wr.scales.accuse']], buttons: wrRange(9).map(k => ['wr.scales.sack0', 'yellow', 'pick', String(k), k + 1]) }
    return { lines: [['wr.scales.how', st.pick + 1]], buttons: [['wr.button.sand', 'yellow', 'accuse', 'heavy'], ['wr.button.skim', 'yellow', 'accuse', 'light'], ['wr.button.back', 'gray', 'pick', '-1']] }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 2 ? wrChoose(st, arg, ['denounce', 'cover']) : []
    if (st.solved) return []
    if (verb == 'move' && i == 0) {
      let k = wrIndex(arg, 9)
      if (k >= 0) st.pan[k] = (st.pan[k] + 1) % 3
      return []
    }
    if (verb == 'clear' && i == 1) { st.pan = st.pan.map(() => 0); return [] }
    if (verb == 'weigh' && i == 1) {
      if (!st.left) return [['wr.scales.no_more']]
      let l = wrRange(9).filter(k => st.pan[k] == 1), r = wrRange(9).filter(k => st.pan[k] == 2)
      if (!l.length || l.length != r.length) return [['wr.scales.uneven']]
      let tilt = l.indexOf(st.bad) >= 0 ? (st.heavy ? 'l' : 'r') : r.indexOf(st.bad) >= 0 ? (st.heavy ? 'r' : 'l') : 'e'
      st.left--
      st.log.push([l.map(k => k + 1).join(' '), r.map(k => k + 1).join(' '), tilt])
      return [['wr.scales.was.' + tilt, l.map(k => k + 1).join(' '), r.map(k => k + 1).join(' ')]]
    }
    if (verb == 'pick' && i == 2) {
      st.pick = wrIndex(arg, 9)
      return []
    }
    if (verb == 'accuse' && i == 2 && st.pick >= 0 && (arg == 'heavy' || arg == 'light')) {
      if (st.pick == st.bad && (arg == 'heavy') == st.heavy) {
        st.solved = true
        return [['wr.scales.right']]
      }
      st.lost = true
      return [['wr.scales.wrong', st.bad + 1]]
    }
    return []
  }
}

// ---------- 3. the sealed lots of a night market ----------
// Seven lots, one after the other, four of them sound. Three sound ones are needed. A buyer who knows the goods bids
// against you: the higher he goes the better the lot, but for one lot, his bait. Two lots may be opened before bidding.
// Stations: 0 the auctioneer (bid or pass), 1 the other buyer (what he does), 2 the assayer (opens the lot).
const WR_BIDS = [3, 5, 7]
const wrAuctionLot = st => st.lots[st.at]
function wrAuctionNext(st, say) {
  st.at++
  if (st.won >= 3) { st.solved = true; say.push(['wr.auction.enough']) }
  else if (st.won + st.lots.slice(st.at).filter(l => l.good).length < 3 || st.purse < WR_BIDS[0]) {
    st.lost = true
    say.push(['wr.auction.lost'])
  }
  return say
}
const wrAuction = {
  count: 3,
  init: rnd => {
    const goods = wrShuffle(rnd, [true, true, true, true, false, false, false])
    const bait = wrShuffle(rnd, wrRange(7).filter(k => !goods[k]))[0]
    // limit: the most the other buyer pays. His first call shows it, one counter below
    const lots = goods.map((good, k) => ({ good: good, limit: good || k == bait ? wrInt(rnd, 4, 6) : wrInt(rnd, 1, 2) }))
    return { lots: lots, at: 0, purse: 21, won: 0, opens: 2, open: false }
  },
  view: (st, i) => {
    if (st.solved) return { lines: [['wr.auction.bought', st.won, st.purse]], buttons: i == 0 ? wrChoice(st, ['healers', 'sell']) : [] }
    const head = ['wr.auction.lot', st.at + 1, st.lots.length]
    if (i == 1) return { lines: [head, ['wr.auction.calls', wrAuctionLot(st).limit - 1], ['wr.auction.habit']], buttons: [] }
    if (i == 2) return {
      lines: [head, ['wr.auction.opens', st.opens], st.open ? ['wr.auction.' + (wrAuctionLot(st).good ? 'sound' : 'sand')] : ['wr.auction.sealed']],
      buttons: st.open || !st.opens ? [] : [['wr.button.open_lot', 'aqua', 'open', '']]
    }
    return {
      lines: [head, ['wr.auction.purse', st.purse, st.won]],
      buttons: WR_BIDS.filter(b => b <= st.purse).map(b => ['wr.button.bid', 'green', 'bid', String(b), b]).concat([['wr.button.pass', 'gray', 'pass', '']])
    }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 0 ? wrChoose(st, arg, ['healers', 'sell']) : []
    if (st.solved || st.lost) return []
    if (verb == 'open' && i == 2 && !st.open && st.opens > 0) {
      st.opens--
      st.open = true
      return [['wr.auction.' + (wrAuctionLot(st).good ? 'sound' : 'sand')]]
    }
    if (verb == 'pass' && i == 0) {
      st.open = false
      return wrAuctionNext(st, [['wr.auction.passed']])
    }
    if (verb == 'bid' && i == 0) {
      let bid = Number(arg), lot = wrAuctionLot(st)
      if (WR_BIDS.indexOf(bid) < 0 || bid > st.purse) return []
      st.open = false
      // a tie goes to him: he is a regular
      if (bid <= lot.limit) return wrAuctionNext(st, [['wr.auction.outbid', lot.limit]])
      st.purse -= bid
      if (lot.good) st.won++
      return wrAuctionNext(st, [['wr.auction.took.' + (lot.good ? 'sound' : 'sand'), bid]])
    }
    return []
  }
}

// ---------- 4. a dinner where nobody may be offended ----------
// Five guests at a long table, places 1 to 5. Each says only their own demand, to whoever asks them.
// Stations: 0 the head of the table (who sits where, and serves), 1 to 5 the guests. The third bad dinner ends it.
const WR_DEMANDS = {
  next: (seat, a, b) => Math.abs(seat[a] - seat[b]) == 1,
  apart: (seat, a, b) => Math.abs(seat[a] - seat[b]) > 1,
  before: (seat, a, b) => seat[a] < seat[b],
  end: (seat, a) => seat[a] == 0 || seat[a] == 4,
  middle: (seat, a) => seat[a] > 0 && seat[a] < 4
}
const wrHolds = (seat, d) => WR_DEMANDS[d[0]](seat, d[1], d[2])
// seat[guest] = place; all the true demands of a seating, then as few as leave only one, one at least for each guest
function wrDemands(rnd) {
  const all = wrPerms(wrRange(5))
  for (let tries = 0; tries < 60; tries++) {
    let seat = wrShuffle(rnd, wrRange(5)), pool = []
    for (let a = 0; a < 5; a++) {
      ['end', 'middle'].forEach(k => { if (WR_DEMANDS[k](seat, a)) pool.push([k, a]) })
      for (let b = 0; b < 5; b++) if (a != b) ['next', 'apart', 'before'].forEach(k => { if (WR_DEMANDS[k](seat, a, b)) pool.push([k, a, b]) })
    }
    pool = wrShuffle(rnd, pool)
    let left = all, mine = []
    pool.forEach(d => {
      if (left.length < 2 && mine.filter(x => x[1] == d[1]).length) return
      if (mine.filter(x => x[1] == d[1]).length >= 2) return
      let rest = left.filter(s => wrHolds(s, d))
      if (rest.length == left.length && mine.filter(x => x[1] == d[1]).length) return
      mine.push(d)
      left = rest
    })
    if (left.length == 1 && wrRange(5).every(a => mine.some(d => d[1] == a))) return { seat: seat, demands: mine }
  }
  return { seat: [0, 1, 2, 3, 4], demands: [['end', 0], ['next', 1, 0], ['next', 2, 1], ['before', 2, 3], ['end', 4], ['before', 3, 4]] }
}
const wrGuest = k => ['wr.table.guest' + k]
const wrTable = {
  count: 6,
  init: rnd => {
    const d = wrDemands(rnd)
    let at = d.seat.slice()
    while (d.demands.every(x => wrHolds(at, x))) at = wrShuffle(rnd, wrRange(5))
    return { demands: d.demands, seat: at, dinners: 0 }
  },
  view: (st, i) => {
    const row = wrRange(5).map(p => ['wr.table.place', p + 1, wrGuest(st.seat.indexOf(p))])
    if (i == 0) return st.solved ? { lines: [['wr.table.note']], buttons: wrChoice(st, ['heir', 'guard']) }
      : { lines: row.concat([['wr.table.dinners', 3 - st.dinners]]), buttons: [['wr.button.serve', 'green', 'serve', '']] }
    const who = i - 1
    return {
      lines: st.demands.filter(d => d[1] == who).map(d => ['wr.table.wants.' + d[0], wrGuest(who), d.length > 2 ? wrGuest(d[2]) : '']).concat([['wr.table.sits', st.seat[who] + 1]]),
      buttons: st.solved ? [] : wrRange(5).filter(p => p != st.seat[who]).map(p => ['wr.button.seat', 'aqua', 'seat', String(p), p + 1])
    }
  },
  act: (st, i, verb, arg) => {
    if (verb == 'choose') return i == 0 ? wrChoose(st, arg, ['heir', 'guard']) : []
    if (st.solved || st.lost) return []
    if (verb == 'seat' && i > 0 && i < 6) {
      let p = wrIndex(arg, 5), who = i - 1
      if (p < 0 || p == st.seat[who]) return []
      let other = st.seat.indexOf(p)
      st.seat[other] = st.seat[who]
      st.seat[who] = p
      return [['wr.table.moved', wrGuest(who), p + 1]]
    }
    if (verb == 'serve' && i == 0) {
      let bad = st.demands.filter(d => !wrHolds(st.seat, d))
      if (!bad.length) {
        st.solved = true
        return [['wr.table.served']]
      }
      st.dinners++
      if (st.dinners >= 3) { st.lost = true; return [['wr.table.lost']] }
      return [['wr.table.offended', wrGuest(bad[0][1]), 3 - st.dinners]]
    }
    return []
  }
}

// ---------- 5. the last lighter off the world ----------
// Eight things, two holds. Weight and balance limit what flies; the wounded pilot must; enough of worth must go with him.
// The cask of sandtrout and the chest of memory crystals are both worth most, and never fit together.
// Stations: 0 to 2 the cargo (not aboard, left hold, right hold), 3 the cockpit, three tries at taking off.
const WR_CARGO = [['pilot', 0], ['cask', 7], ['crystals', 7], ['healer', 4], ['seeds', 3], ['records', 3], ['weapons', 2], ['water', 2]]
const WR_LIMIT = 19, WR_WORTH = 17
const wrCargoStation = k => k < 3 ? 0 : k < 6 ? 1 : 2
function wrLoad(weight, hold) {
  const side = h => wrSum(weight.filter((w, k) => hold[k] == h))
  return { left: side(1), right: side(2), worth: wrSum(WR_CARGO.filter((c, k) => hold[k]).map(c => c[1])) }
}
function wrFlight(st) {
  const l = wrLoad(st.weight, st.hold)
  if (!st.hold[0]) return 'pilot'
  if (l.left + l.right > WR_LIMIT) return 'heavy'
  if (Math.abs(l.left - l.right) > 1) return 'list'
  return l.worth < WR_WORTH ? 'worth' : ''
}
// every way of loading that flies (3^8), by what it carries of the two treasures
function wrFlights(weight) {
  const found = { cask: false, crystals: false, both: false }
  for (let n = 0; n < 6561; n++) {
    let hold = [], m = n
    for (let k = 0; k < 8; k++) { hold.push(m % 3); m = Math.floor(m / 3) }
    if (wrFlight({ weight: weight, hold: hold })) continue
    if (hold[1] && hold[2]) found.both = true
    else if (hold[1]) found.cask = true
    else if (hold[2]) found.crystals = true
  }
  return found
}
const wrLighter = {
  count: 4,
  init: rnd => {
    let weight = null
    for (let i = 0; i < 40 && !weight; i++) {
      let w = [3, wrInt(rnd, 7, 9), wrInt(rnd, 7, 9), wrInt(rnd, 3, 4), wrInt(rnd, 2, 4), wrInt(rnd, 2, 4), wrInt(rnd, 1, 3), wrInt(rnd, 2, 3)]
      let f = wrFlights(w)
      if (f.cask && f.crystals && !f.both) weight = w
    }
    return { weight: weight || [3, 8, 8, 3, 3, 3, 2, 2], hold: [0, 0, 0, 0, 0, 0, 0, 0], tries: 3 }
  },
  view: (st, i) => {
    const l = wrLoad(st.weight, st.hold), load = ['wr.lighter.load', l.left, l.right, WR_LIMIT]
    if (i == 3) return {
      lines: [load, ['wr.lighter.worth', l.worth, WR_WORTH], ['wr.lighter.rule'], ['wr.lighter.tries', st.tries]],
      buttons: st.done ? [] : [['wr.button.takeoff', 'green', 'takeoff', '']]
    }
    const here = wrRange(8).filter(k => wrCargoStation(k) == i)
    return {
      lines: here.map(k => ['wr.lighter.item', ['wr.lighter.' + WR_CARGO[k][0]], st.weight[k], WR_CARGO[k][1], ['wr.lighter.hold' + st.hold[k]]]).concat([load]),
      buttons: here.map(k => ['wr.button.stow', 'aqua', 'stow', String(k), ['wr.lighter.' + WR_CARGO[k][0]]])
    }
  },
  act: (st, i, verb, arg) => {
    if (st.done || st.lost) return []
    if (verb == 'stow') {
      let k = wrIndex(arg, 8)
      if (k < 0 || wrCargoStation(k) != i) return []
      st.hold[k] = (st.hold[k] + 1) % 3
      return [['wr.lighter.moved', ['wr.lighter.' + WR_CARGO[k][0]], ['wr.lighter.hold' + st.hold[k]]]]
    }
    if (verb != 'takeoff' || i != 3) return []
    let why = wrFlight(st)
    if (!why) {
      st.done = true
      // what left is the choice: the life that will make spice again, or the memory of those before
      st.flag = st.hold[1] ? 'cask' : 'crystals' // without a treasure the worth is never reached
      return [['wr.chosen.' + st.flag]]
    }
    st.tries--
    if (st.tries < 1) { st.lost = true; return [['wr.lighter.lost']] }
    return [['wr.lighter.no.' + why, st.tries]]
  }
}

// ---------- 6. two lines that draw back ----------
// Five posts each. You call one of yours back; at once they call back the post of theirs closest to it in men (the
// stronger of two as close). After each exchange the men still out may not differ by more than the margin, or
// somebody fires: once is forgiven and everybody takes their place again, twice is the end.
// The last post of yours may stay out in secret. Stations: 0 to 4 your posts, 5 the field telephone.
const wrAnswer = (theirs, men) => theirs.slice().sort((a, b) => Math.abs(a - men) - Math.abs(b - men) || b - a)[0]
// how far an order of calls goes before somebody fires (5 = to the end)
function wrLine(ours, theirs, margin, order) {
  let foe = theirs.slice(), mine = wrSum(ours)
  for (let i = 0; i < order.length; i++) {
    let men = ours[order[i]], back = wrAnswer(foe, men)
    foe.splice(foe.indexOf(back), 1)
    mine -= men
    if (Math.abs(mine - wrSum(foe)) > margin) return i
  }
  return order.length
}
const WR_MARGIN = 4
const wrTruce = {
  count: 6,
  init: rnd => {
    const orders = wrPerms(wrRange(5))
    for (let i = 0; i < 200; i++) {
      let ours = wrRange(5).map(() => wrInt(rnd, 3, 14)), theirs = wrRange(5).map(() => wrInt(rnd, 3, 14))
      if (Math.abs(wrSum(ours) - wrSum(theirs)) > WR_MARGIN) continue
      let good = orders.filter(o => wrLine(ours, theirs, WR_MARGIN, o) == 5).length
      if (good >= 4 && good <= 30) return { ours: ours, theirs: theirs, margin: WR_MARGIN, called: [], strikes: 0 }
    }
    return { ours: [12, 9, 7, 5, 3], theirs: [11, 10, 6, 5, 4], margin: WR_MARGIN, called: [], strikes: 0 }
  },
  view: (st, i) => {
    let foe = st.theirs.slice()
    st.called.forEach(k => { foe.splice(foe.indexOf(wrAnswer(foe, st.ours[k])), 1) })
    const mine = wrSum(st.ours.filter((m, k) => st.called.indexOf(k) < 0))
    const state = ['wr.truce.field', mine, wrSum(foe), st.margin]
    if (i < 5) return {
      lines: [['wr.truce.post', i + 1, st.ours[i]], state],
      buttons: st.done || st.called.indexOf(i) >= 0 || st.called.length >= 4 ? [] : [['wr.button.call', 'aqua', 'call', String(i)]]
    }
    const lines = [state, ['wr.truce.theirs', foe.slice().sort((a, b) => b - a).join(' ')], ['wr.truce.rule', st.margin]]
    if (st.done || st.called.length < 4) return { lines: lines, buttons: [] }
    return { lines: lines.concat([['wr.truce.last']]), buttons: wrChoice(st, ['faith', 'hidden']) }
  },
  act: (st, i, verb, arg) => {
    if (st.done || st.lost) return []
    if (verb == 'choose') {
      st.solved = st.called.length >= 4
      return i == 5 ? wrChoose(st, arg, ['faith', 'hidden']) : []
    }
    if (verb != 'call' || i > 4 || Number(arg) !== i || st.called.indexOf(i) >= 0 || st.called.length >= 4) return []
    const order = st.called.concat([i])
    if (wrLine(st.ours, st.theirs, st.margin, order) < order.length) {
      st.strikes++
      st.called = []
      if (st.strikes >= 2) { st.lost = true; return [['wr.truce.lost']] }
      return [['wr.truce.shot']]
    }
    st.called = order
    return [['wr.truce.back', i + 1, st.ours[i]]].concat(order.length < 4 ? [] : [['wr.truce.one_left']])
  }
}

const WR = { wr_valves: wrValves, wr_scales: wrScales, wr_auction: wrAuction, wr_table: wrTable, wr_lighter: wrLighter, wr_truce: wrTruce }
const wrIs = step => !!step && !!WR[step.kind]
