// priority: 1
// The tribute that grows, the three late payments and the rebel House: rules without a single game call, tested by
// tools/test_tribute.js. The game: dune_tribute.js. The clock and the payment before this lot: dune_imperium.js. Texts: dune.tbt.

// Every number of the lot is here, and nowhere else. Ticks are ticks played by the team.
const TBT = {
  step: 1200,         // the account is looked at once a minute played
  day: 24000,
  // the price: that of the House, times 1 + citizens / people + hall * (level of the town hall - 1)
  // 25 citizens and a hall of level 2 pay 80 where a House asks 64: with more, digging takes over a quarter of the time of a
  // player alone (rule 1 of docs/BALANCE.md, tools/balance_model.py)
  people: 200,
  hall: 0.1,
  most: 2,            // never more than twice the price of the House
  round: 8,
  debts: 3,           // the debt never grows past three tributes
  // the first late payment
  sell: 0.6,          // what the Empire pays for spice while the team is late
  // the second: the raid
  notice: 24000,      // told one game day before
  fight: 20000,       // what the town has to beat it; past that, the Sardaukar take their share
  nights: 3,          // nights after which MineColonies calls its raiders back
  tries: 10,          // minutes during which a place to land is looked for
  loot: 0.25,         // share of each good of the warehouses
  lost: -10,          // standing with the throne, a raid lost
  wins: 3,            // raids beaten that make a rebel House
  // the third
  fall: -10,          // standing with the throne, the title taken back
  // the rebel House
  rest: 48000,        // after a raid, before the next one is told: with the notice, one raid every three days played
  paid: ['harkonnen', 'atreides', 'smugglers'],   // who takes the money of the Emperor
  black: 2,           // solari more for the spice sold to smugglers
  revolt: -20,        // standing with the throne on the day of the revolt: that of an enemy
  hero: 5,            // ...and with the Fremen
  pride: 1.3,         // mood of the citizens, above 1 pleases
  // the peace
  friends: 2,         // Houses that speak for the team, at the standing LAD.friend
  boon: 240000,       // ten days...
  cut: 0.75,          // ...of a lighter tribute
  amends: 10          // standing with the throne
}

// ---------- the account: one record a player, the same for the team; the clock and the debt stay where they were ----------
// { clock, debt, paid: advance on the next tribute, age: ticks played under the lot, book: age of the last delivery of the
//   book, late, won: raids beaten in this quarrel, raid: { soon, left, by, town, ev, tries, since }, rebel, crown, next, turn: raids
//   sent to the rebels, bar: uuid of the one who lost the title, mission: done since, boon, sack: town to plunder }
function tbtFresh() {
  return { clock: -1, debt: 0, paid: 0, age: 0, book: -1, late: 0, won: 0, raid: null, rebel: false, crown: false, next: 0, turn: 0, bar: '', mission: false, boon: 0, sack: '' }
}
function tbtRead(raw) {
  const A = tbtFresh()
  if (raw && typeof raw == 'object') Object.keys(A).forEach(k => { if (raw[k] !== undefined && raw[k] !== null) A[k] = raw[k] })
  return A
}
// players who join hands bring the worst of their accounts: nobody is cleared by changing team
const tbtWeight = A => (A.rebel ? 1000 : 0) + (A.raid ? 100 : 0) + A.late * 10 + A.won + (A.bar ? 5 : 0) + (A.sack ? 5 : 0)
function tbtWorst(list) {
  let best = null
  list.forEach(raw => { const A = tbtRead(raw); if (!best || tbtWeight(A) > tbtWeight(best)) best = A })
  return best || tbtFresh()
}

// ---------- the price ----------
// base: of the House. hall 0: no town yet, the price of before
function tbtPrice(base, people, hall, boon) {
  const grown = hall > 0 ? Math.min(TBT.most, 1 + people / TBT.people + TBT.hall * (hall - 1)) : 1
  return Math.max(TBT.round, Math.round(base * grown * (boon > 0 ? TBT.cut : 1) / TBT.round) * TBT.round)
}
// is the tribute of this period open to payment? Not on the first day after the last one
const tbtOpen = A => !A.rebel && !A.crown && A.clock >= TBT.day
const tbtOwed = (A, price) => A.debt + (tbtOpen(A) ? Math.max(0, price - A.paid) : 0)
const tbtFrozenNow = A => A.late > 0 && !A.rebel && !A.crown
const tbtState = A => (A.crown ? 'crown' : A.rebel ? 'rebel' : A.raid ? (A.raid.soon ? 'soon' : 'raid') : A.late > 2 ? 'late3' : A.late > 0 ? 'late' + A.late : 'clear')

// ---------- a minute played ----------
// f: { due: ticks between two tributes, price, here: somebody can answer for it now, raid: '' | 'going' | 'beaten' | 'gone' }
// -> what happened, in order: warn late1 late2 late3 soon land beaten lost gone rebel boon_end
function tbtMinute(A, f) {
  const out = []
  A.age += TBT.step
  if (A.boon > 0) { A.boon = Math.max(0, A.boon - TBT.step); if (!A.boon) out.push('boon_end') }
  if (A.crown) return out
  if (A.raid) tbtRaidMinute(A, f, out)
  if (A.rebel) {
    if (!A.raid && f.here) {
      A.next -= TBT.step
      if (A.next <= 0) tbtAnnounce(A, out)
    }
    return out
  }
  const was = A.clock, now = was + TBT.step
  A.clock = Math.min(now, f.due)
  if (now >= f.due) {
    // the third payment waits for the end of the raid, and nobody is judged while away
    if (A.raid || !f.here) return out
    A.debt = Math.min(f.price * TBT.debts, A.debt + Math.max(0, f.price - A.paid))
    A.paid = 0
    A.clock = 0
    A.late++
    out.push('late' + Math.min(3, A.late))
    if (A.late == 2 || A.late > 3) tbtAnnounce(A, out)
  } else if (was < f.due - TBT.day && now >= f.due - TBT.day) out.push('warn')
  return out
}
function tbtAnnounce(A, out) {
  const by = A.rebel && A.turn % 2 == 1 ? 'paid' : 'corrino'
  if (A.rebel) A.turn++
  A.raid = { soon: true, left: TBT.notice, by: by, town: '', ev: 0, tries: 0 }
  out.push('soon')
}
function tbtRaidMinute(A, f, out) {
  const R = A.raid
  if (R.soon) {
    if (R.left > 0) R.left -= TBT.step
    if (R.left <= 0 && f.here) out.push('land')    // the game calls tbtLanded or tbtMissed
    return
  }
  R.left -= TBT.step
  if (f.raid == 'gone') { A.raid = null; A.next = TBT.rest; out.push('gone'); return }
  if (f.raid == 'beaten') {
    A.raid = null
    A.won++
    A.next = TBT.rest
    out.push('beaten')
    if (A.rebel) return
    if (A.won >= TBT.wins) { tbtRevolt(A); out.push('rebel') } else tbtAnnounce(A, out)
    return
  }
  if (R.left > 0 && f.raid != 'lost') return
  A.raid = null
  A.next = TBT.rest
  if (R.by == 'corrino') A.sack = R.town
  out.push('lost')
}
// since: day of the world. After TBT.nights the raiders leave by themselves, and that is no victory
function tbtLanded(A, town, ev, since) { Object.assign(A.raid, { soon: false, town: town, ev: ev, left: TBT.fight, since: since }) }
const tbtEnded = (R, today) => (today - R.since >= TBT.nights ? 'gone' : 'beaten')
// no place to land, or a town already under attack: tried again. false: given up, the squad goes for a player
function tbtMissed(A, wait) {
  if (!wait) A.raid.tries++
  if (A.raid.tries < TBT.tries) return true
  A.raid = null
  A.next = TBT.rest
  return false
}
function tbtRevolt(A) {
  A.rebel = true
  A.late = 0
  A.paid = 0
  A.turn = 0
  A.next = TBT.rest
  A.raid = null
}

// ---------- paying ----------
// -> { took, why: '' settled | part | raid | none | rebel | empty }
function tbtPay(A, price, has) {
  const owed = tbtOwed(A, price), open = tbtOpen(A)
  if (A.rebel) return { took: 0, why: 'rebel' }
  if (A.raid && !A.raid.soon) return { took: 0, why: 'raid' }
  if (owed <= 0 && !A.late && !open) return { took: 0, why: 'none' }
  if (has < owed) return has > 0 ? { took: tbtPart(A, has), why: 'part' } : { took: 0, why: 'empty' }
  A.debt = 0
  A.late = 0
  A.won = 0
  A.raid = null
  if (open) { A.clock = 0; A.paid = 0 }
  return { took: owed, why: '' }
}
// the debt first, then an advance on the tribute to come
function tbtPart(A, has) {
  const old = Math.min(A.debt, has)
  A.debt -= old
  A.paid += has - old
  return has
}
// The quest book has just taken n. Each member claims the reward: only the first counts, within a day. -> { back, why }
function tbtBook(A, price, n) {
  if (A.book >= 0 && A.age - A.book < TBT.day) return { back: 0, why: 'again' }
  const was = tbtOwed(A, price), r = tbtPay(A, price, n)
  A.book = A.age
  return { back: n - r.took, why: r.why, left: Math.max(0, was - r.took) }
}

// ---------- the two ways out of the revolt ----------
// -> '' or what is missing: raid, friends, spice
const tbtNoPeace = (A, friends, has) => (!A.rebel ? 'rebel' : A.raid && !A.raid.soon ? 'raid' : friends < TBT.friends ? 'friends' : has < A.debt ? 'spice' : '')
function tbtPeace(A) {
  const took = A.debt
  Object.assign(A, { rebel: false, crown: false, debt: 0, paid: 0, late: 0, won: 0, raid: null, sack: '', clock: 0, boon: TBT.boon })
  return took
}
// the throne claimed by war: nobody left to pay
function tbtCrown(A) { Object.assign(A, { crown: true, debt: 0, paid: 0, late: 0, won: 0, raid: null, sack: '', clock: 0 }) }
// the claim to the throne is gone (another head, another House): an ordinary House again
function tbtUncrown(A) { Object.assign(A, { crown: false, rebel: false, clock: 0 }) }

// ---------- the title ----------
// What the one who lost the title still has to do: pay, mission, or ''
const tbtAmends = A => (!A.bar ? '' : A.debt > 0 || A.late > 0 ? 'pay' : !A.mission ? 'mission' : '')
function tbtPardon(A) {
  if (!A.bar || tbtAmends(A)) return false
  A.bar = ''
  A.mission = false
  return true
}

// ---------- trade ----------
// What a caravan pays for the spice of this team
function tbtSell(A, seller, price) {
  const empire = seller == 'corrino' || seller == 'harkonnen'
  if (A.rebel || A.crown) return seller == 'smugglers' ? price + TBT.black : price
  return empire && A.late > 0 ? Math.max(1, Math.round(price * TBT.sell)) : price
}
const tbtNoTrade = (A, seller) => seller == 'corrino' && A.rebel && !A.crown
const tbtShare = n => Math.floor(n * TBT.loot)
// The House that takes the money of the Emperor, never one of the town
function tbtHired(not, rnd) {
  const list = TBT.paid.filter(h => not.indexOf(h) < 0)
  return list[Math.floor(rnd() * list.length)]
}
