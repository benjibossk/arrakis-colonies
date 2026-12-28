// The second war of the War of Assassins: six more moves, each met by its own play in the yard. Rules only, without a
// game call (tools/test_whisper.js runs this file with dune_case_engine.js). Game side: dune_whisper.js.
// The moves and their rules are ours. Every play is built so that exactly one answer holds.

const WSP = { first: 5, last: 7, need: 'win1', bell: 15, post: 1.4, stone: 3.5, clock: 150, more: 30, flows: 3 }
const WSP_DAYS = [1, 2, 3, 4, 5, 6]

const wspStream = (seed, k, salt) => caseRandom(seed * 7919 + k * 613 + 41 + salt)
function wspList(n) { let out = []; for (let i = 0; i < n; i++) out.push(i); return out }

// the sign left in the yard: two ways of telling each move
const wspSign = (seed, k) => wspStream(seed, k, 1)() < 0.5 ? 0 : 1

// the moves of one campaign: the habit, then the odd one of the three cases
function wspMovesOf(seed) {
  let out = [caseHabit(seed).move]
  for (let k = 0; k < CASE.cases; k++) { let m = caseDraw(seed, k).move; if (out.indexOf(m) < 0) out.push(m) }
  return out
}
// a campaign whose two moves the player has met least
function wspSeed(met, rnd) {
  let best = CASE_SECOND + 1, score = -1
  for (let t = 0; t < 200 && score < 2; t++) {
    let seed = CASE_SECOND + 1 + Math.floor(rnd() * 1e6)
    let n = wspMovesOf(seed).filter(m => met.indexOf(m) < 0).length
    if (n > score) { score = n; best = seed }
  }
  return best
}
// the next campaign of the second war for one who has won those in done
function wspNumber(done) {
  let n = WSP.first
  while (n < WSP.last && done['win' + n]) n++
  return n
}

// ---------- forged letter: three rules of the house, four letters, one breaks them ----------
function wspLetterFault(p, x) {
  return p.couriers[x.courier].indexOf(x.day) < 0 || x.wax != x.day % 2
}
// numbers rise with the days
const wspInOrder = list => list.every(a => list.every(b => a.day >= b.day || a.num < b.num))
const wspLetterAlone = (p, i) => {
  let rest = p.letters.filter((x, j) => j != i)
  return rest.every(x => !wspLetterFault(p, x)) && wspInOrder(rest) && (wspLetterFault(p, p.letters[i]) || !wspInOrder(p.letters))
}
function wspForgery(rnd) {
  for (let t = 0; t < 500; t++) {
    let shuffled = caseShuffle(rnd, WSP_DAYS)
    let p = { couriers: [0, 1, 2].map(i => shuffled.slice(2 * i, 2 * i + 2).sort()) }
    let days = caseShuffle(rnd, WSP_DAYS).slice(0, 4), num = 10 + Math.floor(rnd() * 30), nums = {}
    days.slice().sort().forEach(day => { num += 1 + Math.floor(rnd() * 5); nums[day] = num })
    p.letters = days.map(day => ({ day: day, courier: [0, 1, 2].filter(c => p.couriers[c].indexOf(day) >= 0)[0], wax: day % 2, num: nums[day] }))
    p.answer = Math.floor(rnd() * 4)
    let bad = p.letters[p.answer], how = casePick(rnd, ['courier', 'wax', 'num'])
    if (how == 'courier') bad.courier = (bad.courier + 1 + Math.floor(rnd() * 2)) % 3
    else if (how == 'wax') bad.wax = 1 - bad.wax
    else bad.num = 5 + Math.floor(rnd() * 60)
    if (p.letters.some((x, i) => p.letters.some((y, j) => i != j && x.num == y.num))) continue
    if (wspList(4).filter(i => wspLetterAlone(p, i)).join() == String(p.answer)) return p
  }
  return null
}

// ---------- bought relief: four posts, three sentries who go round, one has stopped keeping the round once ----------
// seen[s][t]: the post of sentry s at watch t. Each (step, sentry) which explains the report names a post for watch 4
function wspReliefReadings(seen) {
  let out = []
  ;[1, 3].forEach(step => [0, 1, 2].forEach(bought => {
    let holds = seen.every((row, s) => {
      let off = [1, 2].filter(t => row[t] != (row[0] + step * t) % 4).length
      return s == bought ? off == 1 : off == 0
    })
    if (holds) out.push({ step: step, bought: bought, post: (seen[bought][0] + step * 3) % 4 })
  }))
  return out
}
function wspRelief(rnd) {
  for (let t = 0; t < 500; t++) {
    let step = casePick(rnd, [1, 3]), base = caseShuffle(rnd, [0, 1, 2, 3]), bought = Math.floor(rnd() * 3), slip = casePick(rnd, [1, 2])
    let seen = [0, 1, 2].map(s => [0, 1, 2].map(w => (base[s] + step * w) % 4))
    seen[bought][slip] = (seen[bought][slip] + 1 + Math.floor(rnd() * 3)) % 4
    let read = wspReliefReadings(seen)
    if (read.length == 1 && read[0].bought == bought) return { seen: seen, bought: bought, answer: read[0].post }
  }
  return null
}

// ---------- diverted water: four sluices, three channels, each turn raises the channels a sluice feeds by one, 3 is 0 ----------
const wspFlow = (start, sluices, counts) => start.map((v, c) => (v + counts.reduce((n, x, i) => n + x * (sluices[i].indexOf(c) >= 0 ? 1 : 0), 0)) % WSP.flows)
// the fewest turns which bring the channels to the marks, or -1
function wspFewest(start, sluices, mark) {
  let best = -1
  for (let n = 0; n < 81; n++) {
    let counts = [0, 1, 2, 3].map(i => Math.floor(n / Math.pow(3, i)) % 3), turns = counts.reduce((a, b) => a + b, 0)
    if (wspFlow(start, sluices, counts).join() == mark.join() && (best < 0 || turns < best)) best = turns
  }
  return best
}
function wspWater(rnd) {
  const all = [[0], [1], [2], [0, 1], [0, 2], [1, 2], [0, 1, 2]]
  for (let t = 0; t < 500; t++) {
    let sluices = caseShuffle(rnd, all).slice(0, 4), counts = [0, 1, 2, 3].map(() => Math.floor(rnd() * 3))
    let mark = [2, 1, 0], start = [0, 1, 2].map(c => Math.floor(rnd() * 3)), fewest = wspFewest(start, sluices, mark)
    if (fewest >= 4) return { sluices: sluices, start: start, mark: mark, turns: fewest + 1 }
  }
  return null
}

// ---------- double contract: the knife turns for one sum, exactly, made of the purses of the house ----------
const WSP_PURSES = [25, 50, 100, 200]
const wspSum = put => WSP_PURSES.reduce((n, v, i) => n + (put.indexOf(i) >= 0 ? v : 0), 0)
function wspContract(rnd) {
  for (let t = 0; t < 500; t++) {
    let order = caseShuffle(rnd, [0, 1, 2, 3]), purses = order.map(i => WSP_PURSES[i])
    let mask = 1 + Math.floor(rnd() * 15), inside = [0, 1, 2, 3].filter(i => mask >> i & 1)
    let target = inside.reduce((n, i) => n + purses[i], 0)
    let part = casePick(rnd, [3, 4, 5]), advance = 5 * (1 + Math.floor(rnd() * 15)), more = target - advance * (part - 1)
    if (inside.length < 2 || more < 5) continue
    return { purses: purses, answer: inside, target: target, part: part, advance: advance, more: more }
  }
  return null
}

// ---------- the double: one of the household is not who they say; the book, and two who have changed hours ----------
function wspDouble(rnd, d) {
  let who = caseShuffle(rnd, [0, 1, 2, 3, 4, 5]), fake = who[0]
  // two of different hours have changed them this morning; half of the time the double is one of them
  let pool = rnd() < 0.5 ? [fake].concat(who.slice(1)) : who.slice(1)
  let a = pool[0], b = pool.filter(x => x != a && d.people[x].shift != d.people[a].shift)[0]
  if (b === undefined) { a = null; b = null }
  let says = d.people.map((w, i) => ({ shift: i === a ? d.people[b].shift : i === b ? d.people[a].shift : w.shift, key: w.key }))
  // the double has learnt the old book by heart, or has one thing wrong
  if (fake === a || fake === b) says[fake].shift = d.people[fake].shift
  else {
    let trait = casePick(rnd, ['shift', 'key'])
    says[fake][trait] = casePick(rnd, CASE_TRAITS[trait].filter(v => v != says[fake][trait]))
  }
  return { swap: a === null ? null : [a, b].sort(), says: says, answer: fake }
}
// what the book and the change of hours say of person i
function wspBook(puz, d, i) {
  let s = puz.swap, j = s && s[0] == i ? s[1] : s && s[1] == i ? s[0] : i
  return { shift: d.people[j].shift, key: d.people[i].key }
}

// ---------- the rumour: everyone had it from somebody at an hour; the one who began it names a source who had it later ----------
function wspGossip(rnd) {
  let order = caseShuffle(rnd, [0, 1, 2, 3, 4, 5]), source = order[0], says = [], hour = []
  hour[source] = 0
  let claim = 3 + Math.floor(rnd() * 2)
  for (let n = 1; n < 6; n++) {
    let i = order[n], from = order[n == 1 ? 0 : Math.floor(rnd() * n)]
    hour[i] = Math.max(claim, hour[from]) + 1 + Math.floor(rnd() * 2)
    says[i] = { from: from, hour: hour[i] }
  }
  says[source] = { from: casePick(rnd, order.slice(2)), hour: claim }
  return { says: says, answer: source }
}
// whose statement cannot be: the one named had it at that hour or later, by their own word
const wspImpossible = says => wspList(says.length).filter(i => says[says[i].from].hour >= says[i].hour)

// ---------- one play ----------
// spare: what a guard or a traitor taken gives (0 to 2)
function wspPuzzle(seed, k, spare) {
  let d = caseDraw(seed, k), move = d.move, rnd = wspStream(seed, k, 3 + CASE_MOVES2.indexOf(move)), p
  if (move == 'forgery') p = wspForgery(rnd)
  else if (move == 'relief') p = wspRelief(rnd)
  else if (move == 'water') p = wspWater(rnd)
  else if (move == 'contract') p = wspContract(rnd)
  else if (move == 'double') p = wspDouble(rnd, d)
  else p = wspGossip(rnd)
  p.move = move
  p.spare = spare
  // wrong answers taken away, never the right one
  let wrong = move == 'forgery' ? wspList(4).filter(i => i != p.answer) : move == 'relief' ? wspList(4).filter(i => i != p.answer)
    : move == 'double' ? wspList(6).filter(i => i != p.answer) : move == 'contract' ? wspList(4) : []
  p.clean = caseShuffle(rnd, wrong).slice(0, move == 'relief' ? Math.min(1, spare) : spare)
  return p
}
function wspSpare(move, right, how, guards) { return (right && how == 'accuse' ? 1 : 0) + (guards.indexOf(move) >= 0 ? 1 : 0) }
// the state of a play just begun
function wspOpen(puz) {
  if (puz.move == 'water') return { levels: puz.start.slice(), left: puz.turns + puz.spare }
  if (puz.move == 'contract') return { put: [] }
  if (puz.move == 'forgery') return { took: -1 }
  if (puz.move == 'relief') return { left: -1 }
  if (puz.move == 'gossip') return { left: WSP.clock + WSP.more * puz.spare, heard: [] }
  return { heard: [] }
}
