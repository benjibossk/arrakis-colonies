// The second war of the War of Assassins (dune_whisper_engine.js, dune_whisper.js): node tools/test_whisper.js
// Rules first, then the six plays on a false server. Each check is also run against a defect put in the code, to see it fail.
const assert = require('assert'), vm = require('vm'), crypto = require('crypto')
const { makeWorld, boot, player, seconds, restart, tagged, read, GROUND } = require('./fake_game.js')

// ---------- rules ----------
const NAMES = 'CASE, CASE_MOVES, CASE_MOVES2, CASE_SECOND, CASE_TRAITS, WSP, WSP_PURSES, caseDraw, caseHabit, caseClassOf, casePlaceOf, caseJudge, caseOpen, caseCampaign, ' +
  'wspPuzzle, wspOpen, wspFlow, wspMovesOf, wspSeed, wspNumber, wspSpare'
const BASE = read('dune_case_engine.js') + '\n' + read('dune_whisper_engine.js')
const load = code => new Function(code + '\nreturn {' + NAMES + '}')()
const same = (a, b) => a.length == b.length && a.every((x, i) => x === b[i])
const all = n => Array.from({ length: n }, (x, i) => i)
const SEEDS = all(400).map(i => 1000000001 + i * 2477)

// the draws of a game already begun: taken from the code as it stood before the second war
const OLD = '6b0181bd65a0c435'
function older(E) {
  const out = all(600).map(s => [E.caseHabit(s + 1), all(3).map(k => E.caseDraw(s + 1, k)), E.casePlaceOf(E.caseHabit(s + 1).move), E.caseClassOf(E.caseHabit(s + 1).move)])
  assert.strictEqual(crypto.createHash('sha1').update(JSON.stringify(out)).digest('hex').slice(0, 16), OLD, 'an older draw has changed')
}

// every play has one answer, told by what the player is shown; checked here by going through all the answers
const CHECKS = {
  forgery(p) {
    const fault = x => !p.couriers[x.courier].includes(x.day) || x.wax != x.day % 2
    const order = l => l.every(a => l.every(b => a.day >= b.day || a.num < b.num))
    const could = all(4).filter(i => { const rest = p.letters.filter((x, j) => j != i); return rest.every(x => !fault(x)) && order(rest) && (fault(p.letters[i]) || !order(p.letters)) })
    assert(same(could, [p.answer]), 'forgery: ' + could)
  },
  relief(p) {
    const found = new Set()
    for (const step of [1, 3]) for (let who = 0; who < 3; who++) for (const slip of [1, 2]) {
      const fits = p.seen.every((row, s) => row.every((v, t) => (v == (row[0] + step * t) % 4) != (s == who && t == slip)))
      if (fits) found.add((p.seen[who][0] + step * 3) % 4)
    }
    assert(found.size == 1 && found.has(p.answer), 'relief: ' + [...found])
  },
  water(p, E) {
    let layer = [p.start], turns = 0
    while (!layer.some(l => same(l, p.mark)) && turns <= 12) { layer = [].concat(...layer.map(l => all(4).map(i => E.wspFlow(l, p.sluices, all(4).map(j => j == i ? 1 : 0))))).filter((l, i, a) => a.findIndex(m => same(m, l)) == i); turns++ }
    assert(turns >= 4 && turns < p.turns, `water: ${turns} turns for ${p.turns} allowed`)
  },
  contract(p) {
    const fit = all(16).filter(m => all(4).reduce((n, i) => n + (m >> i & 1 ? p.purses[i] : 0), 0) == p.advance * p.part - p.advance + p.more)
    assert(fit.length == 1 && same(all(4).filter(i => fit[0] >> i & 1), p.answer), 'contract: ' + fit.length + ' sums')
  },
  double(p, E, d) {
    const book = i => ({ shift: d.people[p.swap && p.swap[0] == i ? p.swap[1] : p.swap && p.swap[1] == i ? p.swap[0] : i].shift, key: d.people[i].key })
    const wrong = all(6).filter(i => p.says[i].shift != book(i).shift || p.says[i].key != book(i).key)
    assert(same(wrong, [p.answer]), 'double: ' + wrong)
  },
  gossip(p) {
    const wrong = all(6).filter(i => p.says[p.says[i].from].hour >= p.says[i].hour)
    assert(same(wrong, [p.answer]), 'gossip: ' + wrong)
  }
}
function puzzles(E) {
  const met = {}
  SEEDS.forEach(seed => {
    const habit = E.caseHabit(seed).move
    assert(E.CASE_MOVES2.includes(habit) && E.wspMovesOf(seed).length == 2, 'moves of ' + seed)
    all(3).forEach(k => all(3).forEach(spare => {
      const d = E.caseDraw(seed, k), p = E.wspPuzzle(seed, k, spare)
      assert.strictEqual(p.move, d.move)
      CHECKS[p.move](p, E, d)
      assert(!p.clean.includes(p.answer) || p.move == 'contract', p.move + ': the right answer taken away')
      assert.strictEqual(JSON.stringify(p), JSON.stringify(E.wspPuzzle(seed, k, spare)), 'not the same twice')
      met[p.move] = (met[p.move] || 0) + 1
    }))
  })
  assert.strictEqual(Object.keys(met).length, 6, 'moves met: ' + Object.keys(met))
  // a campaign brings the moves the player does not know yet
  let known = [], rnd = 0.1
  all(3).forEach(() => { const seed = E.wspSeed(known, () => (rnd = (rnd * 997.3 + 0.13) % 1)); known = known.concat(E.wspMovesOf(seed).filter(m => !known.includes(m))) })
  assert.strictEqual(known.length, 6, 'three campaigns: ' + known)
  assert.strictEqual(E.wspNumber({ win1: true }), 5)
  assert.strictEqual(E.wspNumber({ win5: true, win6: true, win7: true }), 7)
}
// a guard helps and does not stop; an older campaign goes on as before
function judged(E) {
  const seed = SEEDS[0], d = E.caseDraw(seed, 0), camp = E.caseCampaign(5, seed), run = E.caseOpen(camp, 0)
  run.guards.push(d.move)
  assert.strictEqual(E.caseJudge(camp, run, 'accuse', d.culprit, false).landed, true, 'a guard stopped a move of the second war')
  assert.strictEqual(E.wspSpare(d.move, true, 'accuse', run.guards), 2)
  const old = E.caseCampaign(1, 7), orun = E.caseOpen(old, 0)
  orun.guards.push(E.caseDraw(7, 0).move)
  assert.strictEqual(E.caseJudge(old, orun, 'accuse', 0).stopped, true, 'an older guard no longer stops')
}

const E = load(BASE)
older(E); puzzles(E); judged(E)

const seen = (part, from, to, check, why) => {
  assert(BASE.includes(from), 'the defect no longer finds its line: ' + from)
  assert.throws(() => check(load(BASE.replace(from, to))), undefined, 'not noticed: ' + why)
}
let defects = 0
;[['pick', "casePick(rnd, caseMovesOf(seed)) }", "casePick(rnd, caseMovesOf(seed).slice().reverse()) }", older, 'older draws'],
  ['forgery', "join() == String(p.answer)) return p", "length >= 0) return p", puzzles, 'two letters could be the forgery'],
  ['relief', 'answer: read[0].post }', 'answer: seen[bought][2] }', puzzles, 'a post which the reports do not tell'],
  ['water', 'if (fewest >= 4)', 'if (fewest >= -1)', puzzles, 'sluices which cannot be set'],
  ['contract', 'WSP_PURSES = [25, 50, 100, 200]', 'WSP_PURSES = [25, 50, 75, 100]', puzzles, 'two sums of purses'],
  ['double', 'says[fake].shift = d.people[fake].shift', 'says[fake].shift = says[fake].shift', puzzles, 'a double who cannot be told'],
  ['gossip', 'hour[i] = Math.max(claim, hour[from]) + 1 + Math.floor(rnd() * 2)', 'hour[i] = Math.max(claim, hour[from])', puzzles, 'two sources of the rumour'],
  ['guard', '(!caseSecond(camp.seed) && run.guards.indexOf(d.move) >= 0) || met', 'run.guards.indexOf(d.move) >= 0 || met', judged, 'a guard which stops'],
  ['seed', 'for (let t = 0; t < 200 && score < 2; t++)', 'for (let t = 0; t < 1; t++)', puzzles, 'campaigns which repeat their moves']
].forEach(x => { seen(x[0], x[1], x[2], x[3], x[4]); defects++ })

// ---------- in the game ----------
const FILES = ['dune_war_engine.js', 'dune_assassins_engine.js', 'dune_case_engine.js', 'dune_case.js', 'dune_assassins.js', 'dune_whisper_engine.js', 'dune_whisper.js', 'dune_forms_engine.js', 'dune_forms.js']
const CALLS = ['cseLoad', 'cseSave', 'cseGo', 'cseWork', 'cseJudge', 'csePlace', 'csePost', 'cseStrike', 'cseSwitch', 'cseCard', 'cseReveal', 'cseDrop', 'caseDraw', 'caseHabit', 'casePlaceOf',
  'wspStart', 'wspLook', 'wspTake', 'wspBurn', 'wspRing', 'wspTurn', 'wspPurse', 'wspSeal', 'wspPoint', 'wspBookRead', 'wspRehearse', 'wspPuzzleOf', 'wspCommands', 'asnAnswer', 'asnStill',
  'CASE', 'CASE_MOVES2', 'CSE_TRACES', 'CSE_PEOPLE', 'CSE_POSTS', 'WSP', 'WSP_SPOTS', 'CASE_SECOND']

function game(defect) {
  const w = makeWorld(7)
  const MORE = {
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : GROUND, crsFree: () => true, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`), opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z), opsHandsOff: (p, key) => p.told.push(key), yawTo() {}, eraLoad: () => ({ era: 4 }),
    DUEL_TYPE: 'minecolonies:camppirate', attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    warHouse: h => ({ component: true, color() { return this } }), eraDeed() {}
  }
  let api = boot(w, FILES, CALLS, MORE), g = api.g, s = api.s
  if (defect) vm.runInContext(defect, api.ctx)
  const p = player(w, 'p0', 1000, 1000), q = player(w, 'p1', 1001, 1000)
  ;[p, q].forEach(x => { x.server = s; x.potionEffects = { add() {} } })
  const st = () => g.cseLoad(s), run = () => st().runs[0], camp = () => st().camps['id-p0']
  const told = (k, who) => (who || p).told.includes(k), solari = x => (x || p).items['dune:solari'] || 0
  const hush = () => { p.told = []; q.told = [] }
  const at = (spot, who) => { const x = who || p; x.x = run().x0 + spot[0] + 0.5; x.z = run().z0 + spot[1] + 0.5 }
  // the yard is laid with the player at [9, 5] (cseSite)
  assert(!g.WSP_SPOTS.concat(g.CSE_TRACES, g.CSE_PEOPLE, g.CSE_POSTS).some(q => q[0] == 9 && q[1] == 5), 'a block is laid on the player')
  const stone = (i, who) => at(g.WSP_SPOTS[i], who)
  const puz = () => g.wspPuzzleOf(st(), run())
  const yardGone = why => { assert.strictEqual(Object.keys(w.blocks).length, 0, why + ': blocks left'); assert.strictEqual(w.entities.length, 0, why + ': people left') }

  // one play, right or wrong. who: the one whose hands do it
  const play = (right, who) => {
    const z = puz(), x = who || p
    const other = n => (z.answer + 1) % n
    if (z.move == 'forgery') {
      const n = right ? z.answer : other(4)
      stone(n, x); g.wspTake(s, x, n); stone(4, x); g.wspBurn(s, x)
    } else if (z.move == 'relief') {
      stone(0, x); g.wspRing(s, x)
      stone(right ? z.answer : other(4), p)
      seconds(w, api, g.WSP.bell + 1)
    } else if (z.move == 'water') {
      // the shortest way, or the same sluice turned until none is left
      const flow = (l, i) => l.map((v, c) => (v + (z.sluices[i].includes(c) ? 1 : 0)) % 3)
      let ways = [{ l: run().act.w.levels, done: [] }]
      while (right && !ways.some(a => same(a.l, z.mark))) ways = [].concat(...ways.map(a => all(4).map(i => ({ l: flow(a.l, i), done: a.done.concat(i) })))).filter((a, i, list) => list.findIndex(b => same(b.l, a.l)) == i)
      const turns = right ? ways.find(a => same(a.l, z.mark)).done : null
      for (let n = 0; run() && run().act && n < 20; n++) {
        const i = right ? turns[n] : 0
        stone(i, x); g.wspTurn(s, x, i)
        if (!right && run() && run().act && same(run().act.w.levels, z.mark)) assert.fail('set by chance')
      }
    } else if (z.move == 'contract') {
      const put = right ? z.answer : [all(4).find(i => !z.answer.includes(i) || z.answer.length == 4)]
      put.forEach(i => { stone(i, x); g.wspPurse(s, x, i) })
      stone(4, x); g.wspSeal(s, x)
    } else {
      const n = right ? z.answer : other(6)
      at([g.CSE_PEOPLE[n][0], g.CSE_PEOPLE[n][1] + 1], x); g.wspPoint(s, x, z.move, n)
    }
  }

  // closed, then open; the second war asks for a first campaign won
  g.wspStart(s, p); assert(told('case.no.closed'))
  g.cseSwitch(s, p, true)
  hush(); g.wspStart(s, p); assert(told('wsp.no.early') && !st().runs.length, 'offered too early')
  hush(); g.cseCard(s, p); assert(!told('wsp.offer'))
  let c = st(); c.done['id-p0'] = { win1: true }; g.cseSave(s, c)
  hush(); g.cseCard(s, p); assert(told('wsp.offer'), 'not offered')
  p.x = 1000; p.z = 1000; q.x = 1001; q.z = 1000
  g.wspStart(s, p)
  assert(run() && camp().n == 5 && camp().seed >= g.CASE_SECOND, 'no campaign of the second war')
  assert.strictEqual(Object.keys(w.blocks).length, 12, 'traces, stones and sign')
  assert.strictEqual(w.entities.length, 6)
  assert(told('wsp.notice') && told('wsp.card.sign', p))
  hush(); g.wspStart(s, p); assert(told('case.title') && st().runs.length == 1, 'a second yard')

  // the sign: near it, once, for one hour
  const d0 = g.caseDraw(camp().seed, 0)
  p.x += 30; hush(); g.wspLook(s, p); assert(told('case.no.far'), 'the sign read from afar')
  stone(5); hush(); g.wspLook(s, p)
  assert(run().case.sign && run().case.hours == g.CASE.hours - 1 && p.told.some(k => k.indexOf('wsp.sign.' + d0.move + '.') == 0))
  g.wspLook(s, p); assert.strictEqual(run().case.hours, g.CASE.hours - 1, 'paid twice for one sign')
  // a guard of the older war cannot be set here
  hush(); g.cseWork(s, p, 'guard', 'blade'); assert(told('case.no.guard') && !run().case.guards.length)

  // three cases, each played by hand; the second player helps and is paid once too
  for (let k = 0; k < 3; k++) {
    if (!run()) { p.x = 1000; p.z = 1000; q.x = 1001; q.z = 1000; g.cseGo(s, p, null) }
    const d = g.caseDraw(camp().seed, k)
    at([9, 6]); at([9, 7], q)
    const before = solari(), mate = solari(q)
    hush(); g.cseWork(s, p, 'guard', d.move); assert(told('case.guarded') && told('wsp.guard'))
    g.cseJudge(s, p, 'accuse', d.culprit, true)
    assert(run() && run().act && run().act.w && !told('case.result.right'), 'judged before the play, guard or not')
    hush(); g.asnAnswer(s, p, 1); assert(told('case.no.none'), 'an older answer taken for a play of the second war')
    hush(); g.asnStill(s, p); assert(told('case.no.none'))
    hush(); g.cseReveal(s, p); assert(told('case.reveal.answer'))
    // (a Face Dancer who slips away when accused is worth half, as in the first war)
    const due = run().act.slipped ? g.CASE.half : g.CASE.pay
    hush(); play(true, k == 1 ? q : p)
    assert(!run() && told('case.result.right') && told('case.result.stopped'), d.move + ': the right play fails')
    assert(solari() == before + due && solari(q) == mate + due, d.move + ' pay ' + (solari() - before) + ' ' + (solari(q) - mate))
    yardGone('case ' + k)
    // the same case judged again pays nothing
    c = st(); c.camps['id-p0'].k = k; g.cseSave(s, c)
    p.x = 1000; p.z = 1000; g.cseGo(s, p, null); at([9, 6])
    const paid = solari()
    g.cseJudge(s, p, 'accuse', d.culprit, true); play(true)
    assert.strictEqual(solari(), paid, 'paid twice')
  }
  // our turn and the hunt of this war speak of its own places
  assert.strictEqual(camp().k, 3)
  const place = g.casePlaceOf(g.caseHabit(camp().seed).move)
  assert(['archive', 'gatehouse', 'market'].includes(place))
  p.x = 1000; p.z = 1000; hush(); w.rows = []
  g.cseCard(s, p)
  assert(['archive', 'gatehouse', 'market'].every(x => w.rows.some(b => b.translate == 'dune.case.button.place.' + x)), 'the hunt offers other places')
  g.csePlace(s, p, place)
  assert(run() && run().hunt, 'no hunt')
  g.cseDrop(s, p, true)

  // the six plays, rehearsed by an operator: won, and lost
  g.CASE_MOVES2.forEach(move => {
    ;[true, false].forEach(right => {
      p.x = 1000; p.z = 1000; q.x = 1001; q.z = 1000; hush()
      g.wspRehearse(s, p, move)
      assert(run() && run().act && run().act.w && puz().move == move && camp().test, 'no rehearsal of ' + move)
      const money = solari()
      hush(); play(right)
      assert(!run(), move + ' not closed')
      assert.strictEqual(told('case.result.stopped'), right, move + (right ? ' right play lost' : ' wrong play won'))
      assert.strictEqual(told('wsp.fail.' + move), !right, move)
      assert.strictEqual(told('case.result.landed'), !right, move)
      assert.strictEqual(solari(), money, 'a rehearsal pays')
      yardGone(move)
    })
  })

  // hands must be there; the second of two clicks finds nothing
  p.x = 1000; p.z = 1000; q.x = 1001; q.z = 1000
  g.wspRehearse(s, p, 'forgery')
  p.x += 40; hush(); g.wspTake(s, p, 0); assert(told('case.no.far'), 'a letter taken from afar')
  stone(4); hush(); g.wspBurn(s, p); assert(told('wsp.no.hands') && run().act, 'nothing burned')
  // the stone by a click, and a person of the household
  stone(1); hush()
  const click = spot => api.fire('BlockEvents.rightClicked', { player: p, server: s, level: s.getLevel(run().dim), hand: 'MAIN_HAND', block: api.blockAt(run().x0 + spot[0], run().ys[12 + g.WSP_SPOTS.indexOf(spot)], run().z0 + spot[1]), cancel() {} })
  click(g.WSP_SPOTS[1]); assert(told('wsp.letter'), 'the stone says nothing')
  g.wspTake(s, p, 1); assert.strictEqual(run().act.w.took, 1)
  // gone and back, and the server restarted: the letter is still in hand
  w.players.splice(w.players.indexOf(p), 1); seconds(w, api, 30); w.players.unshift(p)
  api = restart(w, FILES, CALLS, MORE); g = api.g; s = api.s; if (defect) vm.runInContext(defect, api.ctx)
  p.server = s; q.server = s
  assert(run() && run().act && run().act.w.took == 1, 'the play is forgotten')
  const good = puz().answer
  stone(good); g.wspTake(s, p, good); stone(4); g.wspBurn(s, p)
  hush(); g.wspBurn(s, q); assert(told('case.no.none', q), 'two commits')

  // the commands behind the buttons: each number its own
  const node = name => ({ name: name, kids: {}, then(c) { this.kids[c.name] = c; return this }, executes(f) { this.run = f; return this }, requires() { return this } })
  const tree = g.wspCommands(node('dune_case'), { literal: node }, fn => fn, () => true).kids
  g.wspRehearse(s, p, 'forgery')
  ;[0, 2, 3].forEach(n => { stone(n); tree.w.kids.take.kids[n].run(s, p); assert.strictEqual(run().act.w.took, n, 'take ' + n) })
  assert.strictEqual(Object.keys(tree.rehearse.kids).length, 6)
  stone(4); tree.w.kids.burn.run(s, p)
  assert(!run(), 'burned by the command')

  // the relief: nobody presses for you, the friend cannot hold the post, the clock waits for the owner
  g.wspRehearse(s, p, 'relief')
  at([9, 6]); at([9, 7], q)
  g.wspRing(s, p)
  seconds(w, api, 3)
  const left = run().act.w.left
  assert(left < g.WSP.bell, 'the bell does not count')
  hush(); g.wspRing(s, p); assert(told('case.no.none'), 'rung twice')
  p.x = 3000; seconds(w, api, 30)
  assert(run() && run().act.w.left == left, 'the clock runs without the owner')
  stone(puz().answer, q); at([9, 6])
  hush(); seconds(w, api, g.WSP.bell + 1)
  assert(!run() && told('case.result.landed'), 'the post held by another')

  // the rumour: a clock which waits for the members, then runs out
  p.x = 1000; p.z = 1000; q.x = 1001; q.z = 1000
  g.wspRehearse(s, p, 'gossip')
  const clock = run().act.w.left
  assert(clock >= g.WSP.clock)
  const px = p.x, qx = q.x
  p.x = 3000; q.x = 3000; seconds(w, api, 20); p.x = px; q.x = qx
  assert.strictEqual(run().act.w.left, clock, 'the clock runs with nobody there')
  hush()
  const somebody = tagged(w, 'cse_2')[0]
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: somebody, hand: 'MAIN_HAND', cancel() {} })
  assert(told('wsp.gossip.says'), 'nobody answers')
  seconds(w, api, clock + 2)
  assert(!run() && told('wsp.fail.gossip'), 'the bell never rings')
  yardGone('clock')

  // the older war goes on as before for one who has not won it
  c = st(); c.camps = {}; c.done = {}; g.cseSave(s, c)
  p.x = 1000; p.z = 1000; g.cseGo(s, p, null)
  assert(run() && camp().n == 1 && camp().seed < g.CASE_SECOND && Object.keys(w.blocks).length == 6, 'the first war changed')
  g.cseDrop(s, p, true)
  assert.deepStrictEqual(w.bad, [])
}
game()

// defects in the game side, each to be noticed
;[['wspAt = (p, run, i, far) => true', 'hands from afar'],
  ['wspIsRun = () => false', 'a sign which cannot be read'],
  ['wspSecond = () => false', 'clocks which never run'],
  ['wspBlock = () => false', 'stones which do nothing'],
  ['wspMayStart = () => true', 'offered too early'],
  ["wspPlay = ((old) => (s, p, move) => old(s, p, move))(wspPlay); wspWon = () => {}; wspLay = () => true", 'no stones'],
  ['wspSpare = () => 0; wspEnd = (s, st, run, met) => asnEnd(s, st, run, true)', 'a wrong play which wins'],
  ['wspShow = () => {}; wspBegin = () => {}', 'no play at all']
].forEach(x => { assert.throws(() => game(x[0]), undefined, 'not noticed: ' + x[1]); defects++ })

console.log(`test_whisper: ok (${SEEDS.length * 9} puzzles, ${defects} defects seen)`)
