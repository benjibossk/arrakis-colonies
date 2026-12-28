// The War of Assassins, drawn cases: a household, six traces and witnesses, one traitor; three cases, then the hunt.
// Rules only, without a game call (tools/test_case.js runs this file alone). Game side: dune_case.js.
// The one rule told to the players: witnesses never lie, at most two traces are planted, and the traitor is the one
// person no witness clears whom at least two traces describe. caseDraw keeps only draws where that names one person.
// The opponent and his habits are ours.

const CASE = { hours: 9, guardCost: 2, guards: 2, cases: 3, campaigns: 4, pay: 60, half: 40, saved: 15, hurt: 30, hunt: 100, exits: 3 }
const CASE_ROLES = ['cook', 'steward', 'healer', 'sentry', 'groom', 'clerk']
const CASE_TRAITS = { hand: ['left', 'right'], cloth: ['red', 'blue', 'grey'], shift: ['dawn', 'noon', 'night'], key: ['cellar', 'armoury', 'study'] }
const CASE_SEEN = ['hand', 'cloth']     // told by looking; the two others cost an hour of questions
const CASE_MOTIVES = ['greed', 'fear', 'blackmail']
// what is declared, and the two moves it may hide
const CASE_MOVES = ['seeker', 'gift', 'poison', 'cargo', 'hostage', 'blade']
const CASE_CLASSES = ['metal', 'table', 'hand']
const CASE_PLACES = ['terrace', 'cistern', 'stable']   // one for each class: where his last move will be made
// the second war (dune_whisper_engine.js): six moves more, told apart by the seed, so that every older draw stays the same
const CASE_SECOND = 1000000000
const CASE_MOVES2 = ['forgery', 'gossip', 'relief', 'water', 'contract', 'double']
const CASE_CLASSES2 = ['word', 'service', 'face']
const CASE_PLACES2 = ['archive', 'gatehouse', 'market']
const caseSecond = seed => seed >= CASE_SECOND
const caseMovesOf = seed => caseSecond(seed) ? CASE_MOVES2 : CASE_MOVES
const casePlacesOf = seed => caseSecond(seed) ? CASE_PLACES2 : CASE_PLACES
const caseClassOf = move => CASE_MOVES2.indexOf(move) >= 0 ? CASE_CLASSES2[Math.floor(CASE_MOVES2.indexOf(move) / 2)] : CASE_CLASSES[Math.floor(CASE_MOVES.indexOf(move) / 2)]
const casePlaceOf = move => CASE_MOVES2.indexOf(move) >= 0 ? CASE_PLACES2[CASE_CLASSES2.indexOf(caseClassOf(move))] : CASE_PLACES[CASE_CLASSES.indexOf(caseClassOf(move))]
// the third and fourth campaigns, and the last of the second war, declare no means
const caseHidden = camp => camp.n == 3 || camp.n == 4 || camp.n >= 7

// Park and Miller: exact in doubles, the same in Rhino and in Node
function caseRandom(seed) {
  let r = Math.floor(Math.abs(seed)) % 2147483646 + 1
  const next = () => { r = (r * 48271) % 2147483647; return (r - 1) / 2147483646 }
  next(); next(); next()
  return next
}
const casePick = (rnd, list) => list[Math.floor(rnd() * list.length)]
function caseShuffle(rnd, list) {
  let out = list.slice()
  for (let i = out.length - 1; i > 0; i--) { let j = Math.floor(rnd() * (i + 1)), t = out[i]; out[i] = out[j]; out[j] = t }
  return out
}

// the habit of one campaign: what he buys his traitor with, and the move he likes
function caseHabit(seed) {
  let rnd = caseRandom(seed * 31 + 7)
  return { motive: casePick(rnd, CASE_MOTIVES), move: casePick(rnd, caseMovesOf(seed)) }
}

const caseFits = (person, clue) => person[clue.trait] == clue.val
// who the clues given leave standing: cleared by no witness, described by two traces at least
function caseSuspects(people, clues) {
  let cleared = clues.filter(c => c.clear !== undefined).map(c => c.clear)
  let traces = clues.filter(c => c.clear === undefined)
  return people.map((p, i) => i).filter(i => cleared.indexOf(i) < 0 && traces.filter(c => caseFits(people[i], c)).length >= 2)
}

// case k (0 to 2) of the campaign drawn by seed: the same numbers give the same case
function caseDraw(seed, k) {
  let habit = caseHabit(seed)
  // one case in three breaks the habit of the move
  let odd = Math.floor(caseRandom(seed * 17 + 3)() * CASE.cases)
  let rnd = caseRandom(seed * 1009 + k * 131 + 11)
  let move = k == odd ? casePick(rnd, caseMovesOf(seed).filter(m => m != habit.move)) : habit.move
  for (let t = 0; t < 4000; t++) {
    let people = CASE_ROLES.map(role => {
      let p = { role: role, motive: casePick(rnd, CASE_MOTIVES) }
      Object.keys(CASE_TRAITS).forEach(tr => { p[tr] = casePick(rnd, CASE_TRAITS[tr]) })
      return p
    })
    let who = caseShuffle(rnd, [0, 1, 2, 3, 4, 5]), culprit = who[0], frame = who[1], third = who[2]
    people[culprit].motive = habit.motive
    people[frame].motive = casePick(rnd, CASE_MOTIVES.filter(m => m != habit.motive))
    let trace = (i, tr) => ({ trait: tr, val: people[i][tr] })
    let a = caseShuffle(rnd, Object.keys(CASE_TRAITS)), b = caseShuffle(rnd, Object.keys(CASE_TRAITS))
    let real = [trace(culprit, a[0]), trace(culprit, a[1])], planted = [trace(frame, b[0]), trace(frame, b[1])]
    // each pair names its own person, one trace of it never does
    let pairs = [[real, culprit], [planted, frame]].every(x => {
      let both = people.map((p, i) => i).filter(i => x[0].every(c => caseFits(people[i], c)))
      return both.length == 1 && both[0] == x[1] && x[0].every(c => people.filter(p => caseFits(p, c)).length >= 2)
    })
    if (!pairs || planted.some(c => caseFits(people[culprit], c))) continue
    // the second witness clears somebody a true trace points at
    if (!real.some(c => caseFits(people[third], c))) continue
    let clues = real.concat(planted, [{ clear: frame }, { clear: third }])
    let left = caseSuspects(people, clues)
    if (left.length != 1 || left[0] != culprit) continue
    let order = caseShuffle(rnd, [0, 1, 2, 3, 4, 5])
    return { people: people, clues: order.map(i => clues[i]), planted: order.map((i, at) => [i, at]).filter(x => x[0] == 2 || x[0] == 3).map(x => x[1]),
      culprit: culprit, frame: frame, move: move }
  }
  return null
}

// what a player keeps from one case to the next: n the campaign (1 to 4), k the case
function caseCampaign(n, seed) { return { n: n, seed: seed, k: 0, motive: false, move: false, seen: [], bonus: 0, named: false, grudge: null } }
// an open case. cards: campaigns already won, one hour more each
function caseOpen(camp, cards) {
  let d = caseDraw(camp.seed, camp.k)
  let run = { hours: CASE.hours + camp.bonus + cards, read: [], asked: [], guards: [], silent: camp.grudge ? CASE_ROLES.indexOf(camp.grudge) : -1, named: -1 }
  // a traitor who has no voice would leave no way to tell him from the others: the grudge never falls on him
  if (run.silent == d.culprit) run.silent = -1
  if (camp.named) run.named = d.planted[0]
  return run
}
// read a trace (i), question a person (i), set a guard against a move. Returns '' or why not; changes run
function caseSpend(run, what, i) {
  if (what == 'read') {
    if (run.read.indexOf(i) >= 0) return ''
    if (run.hours < 1) return 'hours'
    run.read.push(i)
  } else if (what == 'ask') {
    if (i == run.silent) return 'silent'
    if (run.asked.indexOf(i) >= 0) return ''
    if (run.hours < 1) return 'hours'
    run.asked.push(i)
  } else {
    if (run.guards.indexOf(i) >= 0 || run.guards.length >= CASE.guards || (CASE_MOVES.indexOf(i) < 0 && CASE_MOVES2.indexOf(i) < 0)) return 'guard'
    if (run.hours < CASE.guardCost) return 'hours'
    run.guards.push(i)
    run.hours -= CASE.guardCost
    return ''
  }
  run.hours -= 1
  return ''
}
// how: 'accuse' | 'turn' | 'follow', i: the person. Changes camp (the next case) and returns what happened.
// Accused rightly, he is taken before his move. Turned or followed, he goes on with it: only a guard stops it.
// met: the move was played out (dune_assassins_engine.js), true met in time, false not; left out, no play.
// slipped: the right one accused, a Face Dancer nobody unmasked.
function caseJudge(camp, run, how, i, met, slipped) {
  let d = caseDraw(camp.seed, camp.k), habit = caseHabit(camp.seed), right = i == d.culprit
  // in the second war a guard only helps the play: the move is stopped by hand or not at all
  let guarded = (!caseSecond(camp.seed) && run.guards.indexOf(d.move) >= 0) || met === true
  let out = { right: right, how: how, move: d.move, culprit: d.culprit, landed: false, stopped: false, pay: 0, motive: false, habitMove: false, grudge: null }
  if (met !== undefined) { out.landed = !guarded; out.stopped = guarded }
  else if (!(right && how == 'accuse')) { out.landed = !guarded; out.stopped = guarded }
  camp.bonus = 0
  camp.named = false
  camp.grudge = null
  if (right) {
    out.pay = how == 'accuse' && !slipped ? CASE.pay : CASE.half
    out.motive = !camp.motive
    camp.motive = true
    if (how == 'turn') { camp.bonus = 2; camp.named = true }
    if (how == 'follow' && !camp.move) { camp.move = true; out.habitMove = true }
  } else {
    out.pay = guarded ? CASE.saved : 0
    camp.grudge = out.grudge = d.people[i].role
  }
  if (out.landed) out.pay = Math.max(0, out.pay - CASE.hurt)
  // a move is learnt when it was seen at work: landed or met by a guard, twice the same
  if (out.landed || out.stopped) {
    camp.seen.push(d.move)
    if (!camp.move && camp.seen.filter(m => m == habit.move).length >= 2) { camp.move = true; out.habitMove = true }
  }
  camp.k += 1
  return out
}
// the hunt: guards of the town, one for each habit proved
const caseGuards = camp => (camp.motive ? 1 : 0) + (camp.move ? 1 : 0)
// posts: the exits a guard holds (1 to 3), stands: the exits a player stands in. He leaves when two ways are open
function caseOpenExits(posts, stands) {
  let n = 0
  for (let i = 1; i <= CASE.exits; i++) if (posts.indexOf(i) < 0 && stands.indexOf(i) < 0) n++
  return n
}
