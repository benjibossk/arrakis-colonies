// What lies behind a drawn case (secrets, Face Dancer, plays, our turn): node tools/test_assassins.js
const assert = require('assert'), fs = require('fs'), path = require('path')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')
const src = read('dune_assassins_engine.js'), base = read('dune_case_engine.js')
const NAMES = 'ASN, ASN_SECRETS, ASN_LEVERS, ASN_PLAY, ASN_CARD_OF, asnHealth, asnPlot, asnOpen, asnPress, asnTold, asnAmend, asnUnmask, ' +
  'asnFace, asnSlips, asnPuzzle, asnSpare, asnOur, asnCards, asnSeed, asnPosts, CASE_MOVES, CASE_MOTIVES, caseDraw, caseFits, ' +
  'caseClassOf, casePlaceOf, caseHabit, caseCampaign, caseOpen, caseGuards'
const load = code => new Function(code + '\n' + base + '\nreturn {' + NAMES + '}')()

// secrets and the Face Dancer: nothing told ever points away from the traitor, or names as false what is true
function checkPlots(g, seeds) {
  let count = 0
  for (let seed = 1; seed <= seeds; seed++) for (let n = 1; n <= 4; n += 1 + 2 * (seed % 2)) {
    let dancers = 0
    for (let k = 0; k < 3; k++) {
      const d = g.caseDraw(seed, k), p = g.asnPlot(seed, n, k), at = 'seed ' + seed + ' campaign ' + n + ' case ' + k
      count++
      assert.strictEqual(p.secrets.length, 6)
      assert.strictEqual(p.hints.length, 6)
      p.hints.forEach(h => assert(h === 0 || h === 1))
      assert.strictEqual(p.secrets[d.culprit].kind, 'shame', 'the secret of the traitor leads somewhere, ' + at)
      let kinds = p.secrets.map(s => s.kind).filter(x => x != 'shame')
      assert.strictEqual(kinds.length, 3, at)
      assert.strictEqual(new Set(kinds).size, 3, at)
      p.secrets.forEach((s, i) => {
        if (s.kind == 'alibi') { assert(s.clear !== d.culprit, 'an alibi clears the traitor, ' + at); assert(s.clear !== i && s.clear >= 0 && s.clear < 6) }
        if (s.kind == 'forger') assert(d.planted.indexOf(s.trace) >= 0, 'a true trace is called planted, ' + at)
        if (s.kind == 'rumour') { assert(s.not !== d.move, 'a rumour denies the true move, ' + at); assert.strictEqual(g.caseClassOf(s.not), g.caseClassOf(d.move)) }
      })
      if (p.dancer) dancers++
    }
    assert.strictEqual(dancers, n >= 2 ? 1 : 0, 'Face Dancers in campaign ' + n + ' of seed ' + seed)
  }
  return count
}
// the plays: exactly one answer can be right from what the player sees, and help never takes it away
const excluded = (c, o) => c[0] == 'light' ? o[0] == c[1] : c[0] == 'sound' ? o[1] == c[1] : o[0] == c[1] && o[1] == c[2]
function solutions(p) {
  const all = p.options.map((o, i) => i)
  if (p.form == 'weigh') {
    const diff = p.options.map(o => o.found - o.said)
    return all.filter(i => diff.filter(x => x == diff[i]).length == 1)
  }
  if (p.form == 'order') return all.filter(i => p.clues.every(c => c[0] == 'not' ? i != c[1] : c[0] == 'after' ? i > c[1] : i < c[1]))
  return all.filter(i => p.clues.every(c => !excluded(c, p.options[i])))
}
function checkPuzzles(g, seeds) {
  const answers = {}
  let count = 0
  for (let seed = 1; seed <= seeds; seed++) for (let k = 0; k < 3; k++) g.CASE_MOVES.forEach(move => {
    const spare = (seed + k) % 3, p = g.asnPuzzle(seed, k, move, spare), at = move + ' seed ' + seed + ' case ' + k
    count++
    assert.strictEqual(p.form, g.ASN_PLAY[move])
    assert.strictEqual(solutions(p).join(), String(p.answer), 'not one answer: ' + at)
    assert.strictEqual(p.clean.length, spare)
    assert(p.clean.indexOf(p.answer) < 0, 'help takes the right answer away, ' + at)
    assert.strictEqual(new Set(p.clean).size, spare)
    ;(answers[p.form] = answers[p.form] || new Set()).add(p.answer)
  })
  assert.strictEqual(answers.weigh.size, 6)
  assert.strictEqual(answers.order.size, 5)
  assert.strictEqual(answers.sift.size, 6)
  return count
}
function checkRules(g) {
  const d = g.caseDraw(5, 0), i = (d.culprit + 1) % 6, lever = g.ASN_LEVERS[g.CASE_MOTIVES.indexOf(d.people[i].motive)]
  const bad = g.ASN_LEVERS.filter(x => x != lever)[0]
  let run = g.asnOpen({ hours: 9, asked: [] })
  assert.strictEqual(g.asnPress({ hours: 9, asked: [i] }, d, i, lever), 'none', 'a case opened before has no secrets')
  assert.strictEqual(g.asnPress(run, d, i, lever), 'first')
  run.asked.push(i)
  assert.strictEqual(g.asnPress(run, d, i, lever), '')
  assert.strictEqual(run.pressed[i], true)
  assert.strictEqual(run.hours, 9 - g.ASN.pressCost)
  assert.strictEqual(g.asnPress(run, d, i, lever), 'pressed')
  run = g.asnOpen({ hours: 9, asked: [i] })
  assert.strictEqual(g.asnPress(run, d, i, bad), '')
  assert.strictEqual(run.pressed[i], false, 'the wrong lever draws the secret out')
  run = g.asnOpen({ hours: 0, asked: [i] })
  assert.strictEqual(g.asnPress(run, d, i, lever), 'hours')
  run = g.asnOpen({ hours: 9, asked: [], cold: i })
  assert.strictEqual(g.asnPress(run, d, i, lever), 'cold')
  assert.strictEqual(g.asnAmend(run, i), '')
  assert(run.pressed[i] === true && run.cold === undefined && run.asked.indexOf(i) >= 0)
  assert.strictEqual(g.asnAmend(run, i), 'none')
  // the Face Dancer slips from an accusation until unmasked
  const plot = { dancer: true }
  run = g.asnOpen({ hours: 9, asked: [] })
  assert(g.asnSlips(run, d, plot, 'accuse', d.culprit))
  assert(!g.asnSlips(run, d, plot, 'turn', d.culprit))
  assert(!g.asnSlips(run, d, plot, 'accuse', i))
  assert(!g.asnSlips(run, d, { dancer: false }, 'accuse', d.culprit))
  assert(!g.asnSlips({ hours: 9, asked: [] }, d, plot, 'accuse', d.culprit), 'a case opened before has no Face Dancer')
  assert.strictEqual(g.asnUnmask(run, d, plot, d.culprit), '')
  assert.strictEqual(run.hours, 9 - g.ASN.unmaskCost)
  assert(!g.asnSlips(run, d, plot, 'accuse', d.culprit))
  assert.strictEqual(g.asnUnmask(run, d, plot, d.culprit), 'tested')
  // help: at most two wrong answers
  assert.strictEqual(g.asnSpare('seeker', 'accuse', true, ['detector'], ['detector']), 2)
  assert.strictEqual(g.asnSpare('seeker', 'turn', true, [], []), 0)
  assert.strictEqual(g.asnSpare('poison', 'accuse', false, [], ['taster']), 1)
  // our turn: each kind once in a campaign, not before the first case, and only knowledge wins
  const habit = g.caseHabit(5), right = { report: habit.move, bribe: habit.motive, delivery: g.casePlaceOf(habit.move) }
  for (const kind of ['report', 'bribe', 'delivery']) {
    let camp = g.caseCampaign(1, 5)
    assert.strictEqual(g.asnOur(camp, kind, right[kind]), 'early')
    camp.k = 1
    assert.strictEqual(g.asnOur(camp, kind, 'nothing'), 'wrong')
    assert(!camp.bonus && !camp.named && !camp.soft)
    assert.strictEqual(g.asnOur(camp, kind, right[kind]), 'done', 'a second try')
    camp = g.caseCampaign(1, 5); camp.k = 1
    assert.strictEqual(g.asnOur(camp, kind, right[kind]), '')
    assert(kind == 'report' ? camp.bonus == 1 : kind == 'bribe' ? camp.named : camp.soft)
  }
  assert.strictEqual(g.asnOur({ k: 1, seed: 5 }, 'war', ''), 'none')
  assert.strictEqual(g.asnCards({ seed: 5 }).length, 0)
  assert.strictEqual(g.asnCards({ seed: 5, move: true, motive: true }).join(), g.ASN_CARD_OF[g.caseClassOf(habit.move)] + ',ledger')
  let x = 0
  const rnd = () => (x = (x + 0.137) % 1)
  for (const last of g.CASE_MOVES) for (let t = 0; t < 50; t++) assert(g.caseHabit(g.asnSeed(last, rnd)).move != last, 'the same means twice')
  assert(g.asnPosts({ seed: 5 }, []) <= 2 && g.asnPosts({ seed: 5, move: true }, ['guard']) <= 2)
  assert.strictEqual([0, 1, 2, 4, 8, 12].map(g.asnHealth).join(), '300,300,450,750,900,900')
}

const g = load(src)
const plots = checkPlots(g, 2000), puzzles = checkPuzzles(g, 600)
assert(plots >= 10000 && puzzles >= 10000)
checkRules(g)

// defects put back: the checks above must see them
function fails(from, to, check) {
  assert(src.indexOf(from) >= 0, 'the defect no longer finds its line: ' + from)
  const bad = load(src.replace(from, to))
  try { check(bad) } catch (err) { if (err instanceof assert.AssertionError) return true; throw err }
  return false
}
const plotsOf = h => checkPlots(h, 100), puzzlesOf = h => checkPuzzles(h, 100)
const DEFECTS = [
  ['s.clear = casePick(', 's.clear = d.culprit || casePick(', plotsOf, 'an alibi for the traitor'],
  ['s.trace = casePick(rnd, d.planted)', 's.trace = casePick(rnd, [0, 1, 2, 3, 4])', plotsOf, 'a true trace called planted'],
  ["caseMovesOf(seed).filter(m => m != d.move && caseClassOf", 'caseMovesOf(seed).filter(m => caseClassOf', plotsOf, 'a rumour against the true move'],
  ['dancer: n >= 2 && k == Math.floor(dance() * 3)', 'dancer: n >= 2', plotsOf, 'three Face Dancers'],
  ['said + (i == p.answer ? bad : p.off)', 'said + p.off', puzzlesOf, 'scales which tell nothing'],
  ["left.filter(x => x != p.answer).forEach(x => p.clues.push(['not', x]))", '', puzzlesOf, 'an order with several answers'],
  ['.filter(c => !asnExcludes(c, truth))', '', puzzlesOf, 'a clue which denies the place'],
  ['.filter(i => i != p.answer)).slice(0, spare)', ').slice(0, spare)', puzzlesOf, 'help which takes the answer'],
  ['run.tested.indexOf(i) < 0 }', 'false }', checkRules, 'a Face Dancer taken without a question'],
  ['== lever\n', "!= lever\n", checkRules, 'the wrong lever'],
  ["if (!right) return 'wrong'", '', checkRules, 'our turn won by guessing']
]
DEFECTS.forEach(([from, to, check, what]) => {
  const crlf = src.indexOf('\r\n') >= 0
  assert(fails(crlf ? from.replace(/\n/g, '\r\n') : from, crlf ? to.replace(/\n/g, '\r\n') : to, check), what + ' is not seen')
})
console.log('test_assassins: ok (' + plots + ' cases, ' + puzzles + ' plays, ' + DEFECTS.length + ' defects seen)')
