// The drawn cases of the War of Assassins: node tools/test_case.js
const assert = require('assert'), fs = require('fs'), path = require('path')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_case_engine.js'), 'utf8')
const NAMES = 'CASE, CASE_ROLES, CASE_TRAITS, CASE_MOVES, CASE_MOTIVES, caseDraw, caseHabit, caseSuspects, caseFits, caseCampaign, caseOpen, caseSpend, caseJudge, caseGuards, caseOpenExits, casePlaceOf, CASE_PLACES'
const load = code => new Function(code + '\nreturn {' + NAMES + '}')()

// The rule of the players, checked from outside: for every person, could he be the traitor? Witnesses hold, at most two
// traces are false about him, and two at least are true.
function couldBe(d, i) {
  if (d.clues.some(c => c.clear === i)) return false
  const traces = d.clues.filter(c => c.clear === undefined)
  const good = traces.filter(c => d.people[i][c.trait] == c.val).length
  return good >= 2 && traces.length - good <= 2
}
function checkDraws(g, seeds) {
  let moves = {}, culprits = {}, spots = {}
  for (let seed = 1; seed <= seeds; seed++) for (let k = 0; k < 3; k++) {
    const d = g.caseDraw(seed, k), habit = g.caseHabit(seed)
    assert(d, 'no case for ' + seed + ' ' + k)
    const who = d.people.map((p, i) => i).filter(i => couldBe(d, i))
    assert.deepStrictEqual(who.join(), String(d.culprit), 'seed ' + seed + ' case ' + k + ': ' + who.join())
    assert.strictEqual(d.people[d.culprit].motive, habit.motive)
    assert.notStrictEqual(d.people[d.frame].motive, habit.motive)
    assert.strictEqual(d.planted.length, 2)
    d.planted.forEach(at => assert(!g.caseFits(d.people[d.culprit], d.clues[at]), 'a planted trace fits the traitor'))
    // without the witness of the framed one the traces alone do not decide
    assert(g.caseSuspects(d.people, d.clues.filter(c => c.clear !== d.frame)).length > 1, 'the witness is not needed')
    moves[d.move] = 1; culprits[d.culprit] = 1; d.planted.forEach(at => { spots[at] = 1 })
  }
  assert.strictEqual(Object.keys(moves).length, 6)
  assert.strictEqual(Object.keys(culprits).length, 6)
  assert.strictEqual(Object.keys(spots).length, 6)
}
const g = load(src)
checkDraws(g, 3400)                       // 10,200 cases
assert.strictEqual(JSON.stringify(g.caseDraw(77, 1)), JSON.stringify(g.caseDraw(77, 1)))
// the habit of the move holds in two cases of three
for (let seed = 1; seed < 300; seed++)
  assert.strictEqual([0, 1, 2].filter(k => g.caseDraw(seed, k).move == g.caseHabit(seed).move).length, 2)

// hours: traces, questions and guards are paid from the same day
let camp = g.caseCampaign(1, 5), run = g.caseOpen(camp, 0)
assert.strictEqual(run.hours, 9)
assert.strictEqual(g.caseSpend(run, 'read', 0), '')
assert.strictEqual(g.caseSpend(run, 'read', 0), '')
assert.strictEqual(run.hours, 8, 'reading again is free')
assert.strictEqual(g.caseSpend(run, 'guard', 'poison'), '')
assert.strictEqual(g.caseSpend(run, 'guard', 'poison'), 'guard')
assert.strictEqual(g.caseSpend(run, 'guard', 'blade'), '')
assert.strictEqual(g.caseSpend(run, 'guard', 'gift'), 'guard', 'two guards at most')
assert.strictEqual(run.hours, 4)
for (let i = 1; i <= 4; i++) assert.strictEqual(g.caseSpend(run, 'read', i), '')
assert.strictEqual(g.caseSpend(run, 'ask', 0), 'hours')
assert.strictEqual(run.hours, 0)
// nobody can have all and both guards: the choice is real
assert(g.CASE.hours < 6 + 6, 'the day holds everything: nothing to choose')

// judgements
const play = (how, right, guard) => {
  let c = g.caseCampaign(1, 5), r = g.caseOpen(c, 0), d = g.caseDraw(5, 0)
  if (guard) g.caseSpend(r, 'guard', d.move)
  return { c: c, d: d, o: g.caseJudge(c, r, how, right ? d.culprit : (d.culprit + 1) % 6) }
}
let x = play('accuse', true, false)
assert(x.o.right && !x.o.landed && x.o.pay == 60 && x.c.motive && !x.c.move && x.c.k == 1 && !x.c.seen.length)
x = play('turn', true, false)
assert(x.o.landed && x.o.pay == 10 && x.c.bonus == 2 && x.c.named)
assert.strictEqual(g.caseOpen(x.c, 0).hours, 11)
assert.strictEqual(g.caseOpen(x.c, 0).named, g.caseDraw(5, 1).planted[0])
x = play('turn', true, true)
assert(x.o.stopped && !x.o.landed && x.o.pay == 40)
x = play('follow', true, true)
assert(x.c.motive && x.c.move && x.o.habitMove && g.caseGuards(x.c) == 2)
x = play('accuse', false, false)
assert(!x.o.right && x.o.landed && x.o.pay == 0 && x.c.grudge && !x.c.motive)
let next = g.caseOpen(x.c, 1), culprit = g.caseDraw(5, 1).culprit
assert.strictEqual(next.hours, 10, 'a card gives an hour')
if (next.silent >= 0) { assert.notStrictEqual(next.silent, culprit); assert.strictEqual(g.caseSpend(next, 'ask', next.silent), 'silent') }
// the move is learnt after two sightings of the habit, whatever the judgement
for (let seed = 1; seed < 100; seed++) {
  let c = g.caseCampaign(1, seed)
  for (let k = 0; k < 3; k++) g.caseJudge(c, g.caseOpen(c, 0), 'turn', g.caseDraw(seed, k).culprit)
  assert(c.move && c.motive, 'three cases seen at work prove both habits, seed ' + seed)
}
assert.strictEqual(g.caseOpenExits([1, 2], []), 1)
assert.strictEqual(g.caseOpenExits([1], []), 2)
assert.strictEqual(g.caseOpenExits([1], [1]), 2, 'standing with a guard closes nothing more')
assert.strictEqual(g.caseOpenExits([1], [3]), 1)
g.CASE_MOVES.forEach(m => assert(g.CASE_PLACES.indexOf(g.casePlaceOf(m)) >= 0))

// defects put back: the checks above must see them
function fails(from, to) {
  assert(src.indexOf(from) >= 0, 'the defect no longer finds its line: ' + from)
  let bad = load(src.replace(from, to))
  try { checkDraws(bad, 400) } catch (err) { return true }
  return false
}
assert(fails('if (left.length != 1 || left[0] != culprit) continue', ''), 'two traitors are not seen')
assert(fails('let clues = real.concat(planted, [{ clear: frame }, { clear: third }])', 'let clues = real.concat(planted, [{ clear: third }, { clear: third }])'), 'no witness for the framed one is not seen')
assert(fails('if (!pairs || planted.some(c => caseFits(people[culprit], c))) continue', 'if (!pairs) continue'), 'a planted trace that fits is not seen')
console.log('test_case: ok')
