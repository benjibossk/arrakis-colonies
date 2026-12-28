// The War of Assassins, what lies behind a drawn case: secrets, a Face Dancer, the play of each move, our own turn.
// Rules only, without a game call (tools/test_assassins.js runs this file with dune_case_engine.js). Game side:
// dune_assassins.js. It is drawn from its own stream of numbers: a case opened before this file existed keeps its truth.
// This file loads before dune_case_engine.js: nothing here may read CASE_* while loading. The habits are ours.

const ASN = { pressCost: 1, unmaskCost: 2, errand: 2, amends: 20, ours: 30, setback: 4, still: 8, carry: 24, servers: 2 }
const ASN_SECRETS = ['shame', 'alibi', 'forger', 'errand', 'rumour']   // what a secret is worth once it is told
const ASN_LEVERS = ['coin', 'shelter', 'silence']                     // one for each of CASE_MOTIVES, same order
const ASN_OURS = ['report', 'bribe', 'delivery']                      // knowing the move, the motive, the place
const ASN_CARD_OF = { metal: 'detector', table: 'taster', hand: 'guard' }
const ASN_WORKS = ['wire', 'room', 'detector']
// which form of play answers each move, and which work of the town takes one wrong answer away
const ASN_PLAY = { cargo: 'weigh', gift: 'weigh', poison: 'order', blade: 'order', seeker: 'sift', hostage: 'sift' }
const ASN_HELPED_BY = { seeker: 'detector', gift: 'detector', hostage: 'room', blade: 'room' }
const ASN_LIGHT = ['lit', 'dark'], ASN_SOUND = ['water', 'wind', 'silent']
const ASN_HEALTH = [300, 450, 600, 750, 790, 825, 860, 900]           // the captain, for 1 to 8 players present
const asnHealth = n => ASN_HEALTH[Math.max(1, Math.min(8, n)) - 1]

const asnStream = (seed, k, salt) => caseRandom(seed * 7919 + k * 613 + salt)

// case k of the campaign n: secrets, how each person shows their weak point, and the Face Dancer
function asnPlot(seed, n, k) {
  let d = caseDraw(seed, k), rnd = asnStream(seed, k, 1)
  let cleared = d.clues.filter(c => c.clear !== undefined).map(c => c.clear)
  let others = caseShuffle(rnd, [0, 1, 2, 3, 4, 5].filter(i => i != d.culprit))
  // the traitor's secret leads nowhere, and two more are only a shame: silence proves nothing
  let kinds = [0, 1, 2, 3, 4, 5].map(() => 'shame')
  let useful = caseShuffle(rnd, ASN_SECRETS.slice(1))
  others.slice(2).forEach((i, at) => { kinds[i] = useful[at] })
  let secrets = kinds.map((kind, i) => {
    let s = { kind: kind }
    if (kind == 'alibi') {
      // somebody else who is not the traitor; rather one whom no witness has cleared yet
      let fresh = others.filter(x => x != i && cleared.indexOf(x) < 0)
      s.clear = casePick(rnd, fresh.length ? fresh : others.filter(x => x != i))
    }
    if (kind == 'forger') s.trace = casePick(rnd, d.planted)
    // the other move of the declared class: the one which is not planned
    if (kind == 'rumour') s.not = caseMovesOf(seed).filter(m => m != d.move && caseClassOf(m) == caseClassOf(d.move))[0]
    return s
  })
  let dance = asnStream(seed, 0, 2)
  return {
    secrets: secrets,
    hints: [0, 1, 2, 3, 4, 5].map(() => rnd() < 0.5 ? 0 : 1),
    // from the second campaign, one case of the three: the traitor wears a face
    dancer: n >= 2 && k == Math.floor(dance() * 3)
  }
}

// run: the run.case of an open case. Adds what this file needs; a case opened before has none of it and stays as it was
function asnOpen(run) {
  run.v = 2
  run.pressed = {}
  run.tested = []
  return run
}
// draw out a secret with coin, shelter or silence: one try, the wrong one closes the person
function asnPress(run, d, i, lever) {
  if (!run.pressed) return 'none'
  if (run.pressed[i] !== undefined) return 'pressed'
  if (run.cold === i) return 'cold'
  if (i == run.silent) return 'silent'
  if (run.asked.indexOf(i) < 0) return 'first'
  if (run.hours < ASN.pressCost) return 'hours'
  run.hours -= ASN.pressCost
  run.pressed[i] = ASN_LEVERS[CASE_MOTIVES.indexOf(d.people[i].motive)] == lever
  return ''
}
// what a told secret changes, once
function asnTold(run, plot, i) {
  if (plot.secrets[i].kind == 'errand') run.hours += ASN.errand
}
// make amends with the servant who came back with a grudge: they tell without a lever
function asnAmend(run, i) {
  if (run.cold !== i) return 'none'
  delete run.cold
  run.pressed[i] = true
  if (run.asked.indexOf(i) < 0) run.asked.push(i)
  return ''
}
// ask what only the true person knows: two hours, and it settles the face
function asnUnmask(run, d, plot, i) {
  if (!run.tested) return 'none'
  if (run.tested.indexOf(i) >= 0) return 'tested'
  if (run.hours < ASN.unmaskCost) return 'hours'
  run.hours -= ASN.unmaskCost
  run.tested.push(i)
  return ''
}
const asnFace = (d, plot, i) => plot.dancer && i == d.culprit
// an accused Face Dancer whom nobody has unmasked slips away
function asnSlips(run, d, plot, how, i) { return how == 'accuse' && asnFace(d, plot, i) && !!run.tested && run.tested.indexOf(i) < 0 }

// ---------- the play of a move which no guard stops ----------
// unique answer by construction. spare: the number of wrong answers already taken away (0 to 2)
function asnPuzzle(seed, k, move, spare) {
  let rnd = asnStream(seed, k, 3 + CASE_MOVES.indexOf(move)), form = ASN_PLAY[move], p = { move: move, form: form, clues: [] }
  if (form == 'weigh') {
    // the scales add the same weight to every honest load: one differs by something else
    p.off = 1 + Math.floor(rnd() * 9)
    p.answer = Math.floor(rnd() * 6)
    let bad = p.off + (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 3))
    p.options = [0, 1, 2, 3, 4, 5].map(i => {
      let said = 20 + Math.floor(rnd() * 60)
      return { said: said, found: said + (i == p.answer ? bad : p.off) }
    })
  } else if (form == 'order') {
    p.options = [0, 1, 2, 3, 4]
    p.answer = Math.floor(rnd() * 5)
    let left = p.options.slice()
    for (let t = 0; t < 40 && left.length > 1; t++) {
      let kind = casePick(rnd, ['not', 'after', 'before']), at = Math.floor(rnd() * 5)
      let holds = kind == 'not' ? at != p.answer : kind == 'after' ? p.answer > at : p.answer < at
      if (!holds) continue
      let kept = left.filter(x => kind == 'not' ? x != at : kind == 'after' ? x > at : x < at)
      if (kept.length == left.length) continue
      left = kept
      p.clues.push([kind, at])
    }
    left.filter(x => x != p.answer).forEach(x => p.clues.push(['not', x]))
  } else {
    p.options = caseShuffle(rnd, ASN_LIGHT.reduce((all, a) => all.concat(ASN_SOUND.map(b => [a, b])), []))
    p.answer = Math.floor(rnd() * 6)
    let truth = p.options[p.answer]
    let all = ASN_LIGHT.map(a => ['light', a]).concat(ASN_SOUND.map(b => ['sound', b]))
      .concat(ASN_LIGHT.reduce((out, a) => out.concat(ASN_SOUND.map(b => ['both', a, b])), []))
      .filter(c => !asnExcludes(c, truth))
    let left = p.options.slice()
    caseShuffle(rnd, all).forEach(c => {
      if (left.length == 1) return
      let kept = left.filter(o => !asnExcludes(c, o))
      if (kept.length < left.length) { left = kept; p.clues.push(c) }
    })
  }
  // what an ally takes away: wrong answers, never the right one
  p.clean = caseShuffle(rnd, p.options.map((o, i) => i).filter(i => i != p.answer)).slice(0, spare)
  return p
}
// a sift clue says what the place is not
const asnExcludes = (c, o) => c[0] == 'light' ? o[0] == c[1] : c[0] == 'sound' ? o[1] == c[1] : o[0] == c[1] && o[1] == c[2]
// spare answers: the traitor taken talks, and a work or a card of the town helps
function asnSpare(move, how, right, works, cards) {
  let n = right && how == 'accuse' ? 1 : 0
  if (works.indexOf(ASN_HELPED_BY[move]) >= 0 || cards.indexOf(ASN_CARD_OF[caseClassOf(move)]) >= 0) n++
  return n
}

// ---------- our turn, inside the rules: once of each kind in a campaign, and only knowledge wins ----------
// said: the move for a false report, the motive for a bribe, the place for a changed delivery
function asnOur(camp, kind, said) {
  if (ASN_OURS.indexOf(kind) < 0) return 'none'
  if (camp.k < 1) return 'early'
  if (!camp.ours) camp.ours = []
  if (camp.ours.indexOf(kind) >= 0) return 'done'
  camp.ours.push(kind)
  let habit = caseHabit(camp.seed)
  let right = kind == 'report' ? said == habit.move : kind == 'bribe' ? said == habit.motive : said == casePlaceOf(habit.move)
  if (!right) return 'wrong'
  if (kind == 'report') camp.bonus = (camp.bonus || 0) + 1
  if (kind == 'bribe') camp.named = true
  if (kind == 'delivery') camp.soft = true
  return ''
}

// ---------- what a campaign leaves behind ----------
// one card of the town for each habit foiled: by the class of his means, and the ledger for his way of buying
function asnCards(camp) {
  let habit = caseHabit(camp.seed), out = []
  if (camp.move && !caseSecond(camp.seed)) out.push(ASN_CARD_OF[caseClassOf(habit.move)])
  if (camp.motive) out.push('ledger')
  return out
}
// the next campaign: never the same means twice in a row
function asnSeed(last, rnd) {
  for (let t = 0; t < 50; t++) {
    let seed = 1 + Math.floor(rnd() * 1e6)
    if (caseHabit(seed).move != last) return seed
  }
  return 1
}
// his captain's ways: a turn of the guards, and one post more with the card of the double guard
const asnPosts = (camp, cards) => Math.min(2, caseGuards(camp) + (cards.indexOf('guard') >= 0 ? 1 : 0))
