// priority: 1
// The banner carried into the field: numbers and rules, without the game (dune_standard.js). Tests: node tools/test_standard.js
// The bounty lives on the banner, not in the bag: only the bounty can be lost, never an item nor the standing earned.
//  steps  deeds that call the enemy of each grade; the grade comes when that enemy is beaten
//  more   percent added to the bounty by each grade     coin  solari for one deed point
//  deed   most points of one deed                       same  most points of one kind of deed in one outing
//  near   blocks where a companion takes part           hand  blocks around the standard-bearer
//  first, most: soldiers of the first ambush, of the largest    life  seconds they stay    calm  seconds before the next
//  away   blocks between the carrier and the ambush     high  blocks above the ground out of their reach
const BNR = { steps: [6, 15, 28, 45, 66], more: [33, 60, 90, 120, 150], coin: 3, deed: 5, same: 15, most: 90, near: 64, hand: 16,
  first: 3, crowd: 10, life: 300, calm: 90, away: 28, high: 12, mast: 12 }
// The name of a House on its flags
const bnrCloth = h => h == 'smugglers' ? 'contrebande' : h
// runs: team -> { by: uuid of the carrier, house, pts, grade, why: { deed: points }, with: uuids who took part, next: second }
function bnrBook() { return { runs: {} } }
function bnrRaise(book, id, by, house, now) {
  if (book.runs[id]) return false
  book.runs[id] = { by: by, house: house, pts: 0, grade: 0, why: {}, with: [by], next: now }
  return true
}
// Points really gained
function bnrCount(run, who, n, why) {
  let got = run.why[why] || 0, add = Math.max(0, Math.min(n, BNR.deed, BNR.same - got, BNR.most - run.pts))
  if (!add) return 0
  run.why[why] = got + add
  run.pts += add
  if (run.with.indexOf(who) < 0) run.with.push(who)
  return add
}
const bnrCalls = (run, now) => run.grade < BNR.steps.length && run.pts >= BNR.steps[run.grade] && now >= run.next
const bnrFoes = (grade, near) => Math.min(BNR.crowd, BNR.first + grade + Math.max(0, near - 1))
function bnrWon(run, now) {
  if (run.grade < BNR.steps.length) run.grade++
  run.next = now + BNR.calm
}
// Nothing before the first grade: a banner nobody has seen is worth nothing
function bnrBounty(run) { return run.grade ? Math.floor(run.pts * BNR.coin * (100 + BNR.more[run.grade - 1]) / 100) : 0 }
// The carrier is down, or gone. to: the companion who takes the banner up, one grade lower; null: the bounty is lost
function bnrFall(book, id, to, now) {
  let run = book.runs[id]
  if (!run) return null
  if (!to) { delete book.runs[id]; return null }
  if (run.grade) { run.grade--; run.pts = Math.min(run.pts, BNR.steps[run.grade] - 1) }
  run.by = to
  if (run.with.indexOf(to) < 0) run.with.push(to)
  run.next = now + BNR.calm
  return run
}
// The bounty of those who took part and came home, in equal parts; what is left of the division goes to the carrier
function bnrCash(book, id, here) {
  let run = book.runs[id]
  if (!run) return null
  let sum = bnrBounty(run), who = run.with.filter(u => here.indexOf(u) >= 0), each = who.length ? Math.floor(sum / who.length) : 0
  delete book.runs[id]
  return { sum: sum, grade: run.grade, shares: who.map(u => [u, u == run.by ? sum - each * (who.length - 1) : each]) }
}
// Raised alone, then a party: the party's own banner first, otherwise the one he carries
function bnrMerge(book, own, id) {
  if (own == id || !book.runs[own]) return false
  if (!book.runs[id]) book.runs[id] = book.runs[own]
  delete book.runs[own]
  return true
}
