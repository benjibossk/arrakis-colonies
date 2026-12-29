// The drawn cases in the game, on a false server: node tools/test_case_game.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, kill, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_war_engine.js', 'dune_assassins_engine.js', 'dune_case_engine.js', 'dune_case.js', 'dune_assassins.js', 'dune_whisper_engine.js', 'dune_whisper.js', 'dune_forms_engine.js', 'dune_forms.js']
const NAMES = ['cseLoad', 'cseSave', 'cseGo', 'cseWork', 'cseJudge', 'csePlace', 'csePost', 'cseStrike', 'cseSwitch', 'cseDrop', 'cseCard', 'cseReveal', 'caseDraw', 'caseGuards', 'caseHabit', 'casePlaceOf',
  'CASE', 'CASE_MOVES', 'CSE_TRACES', 'CSE_PEOPLE', 'CSE_POSTS',
  'asnPlot', 'asnPuzzleOf', 'asnPressDo', 'asnUnmaskDo', 'asnAmendDo', 'asnAnswer', 'asnAway', 'asnStill', 'asnOursDo', 'asnWorkDo', 'asnWorks', 'asnWarning', 'asnTimes', 'cseHolds', 'warGet',
  'ASN', 'ASN_LEVERS', 'CASE_MOTIVES', 'CASE_PLACES', 'CASE_ROLES', 'caseClassOf', 'asnHealth',
  'cseHuntCard', 'cseId', 'frmDeclare', 'frmWitness', 'caseMovesOf', 'CSE_VARIANTS', 'asnWarning']

function more(w) {
  return {
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : w.rock ? null : GROUND,
    crsFree: () => !w.claimed, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsHandsOff: (p, key) => p.told.push(key), yawTo() {}, eraLoad: () => ({ era: w.era === undefined ? 4 : w.era }),
    DUEL_TYPE: 'minecolonies:camppirate', attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    warHouse: h => ({ component: true, color() { return this } }), eraDeed: (s, id) => (w.deeds = w.deeds || []).push(id)
  }
}

// defect: script put over the loaded one, to see that the checks notice it
function play(defect) {
  const w = makeWorld(7)
  const MORE = more(w)
  let api = boot(w, FILES, NAMES, MORE), g = api.g, s = api.s
  const load = () => { if (defect) vm.runInContext(defect, api.ctx) }
  load()
  const p = player(w, 'p0', 1000, 1000)
  p.server = s
  p.potionEffects = { add() { p.hurt = (p.hurt || 0) + 1 } }
  const st = () => g.cseLoad(s), run = () => st().runs[0], camp = () => st().camps['id-p0']
  const told = k => p.told.indexOf(k) >= 0, solari = () => p.items['dune:solari'] || 0
  const clean = why => {
    assert.strictEqual(Object.keys(w.blocks).length, 0, why + ': blocks left')
    assert.strictEqual(w.entities.length, 0, why + ': people left')
    assert.strictEqual(st().runs.length + st().trash.length, 0, why + ': yards left')
  }
  const stand = at => { p.x = run().x0 + at[0] + 0.5; p.z = run().z0 + at[1] + 0.5 }
  const truth = () => g.caseDraw(camp().seed, camp().k)
  const middle = () => stand([9, 6])

  // what was judged may still have to be played: the answer (or a wrong one), standing still first, the walk with a transmitter
  const solve = wrong => {
    if (!run() || !run().act) return false
    const puz = g.asnPuzzleOf(st(), run())
    middle()
    if (puz.move == 'seeker') { p.told = []; g.asnAnswer(s, p, puz.answer + 1); assert(told('case.no.still'), 'no answer before standing still'); g.asnStill(s, p); seconds(w, api, g.ASN.still + 1) }
    g.asnAnswer(s, p, (wrong ? (puz.answer + 1) % puz.options.length : puz.answer) + 1)
    if (!wrong && puz.move == 'gift') {
      p.told = []; g.asnAway(s, p); assert(told('case.no.near') && run(), 'the transmitter is still here')
      p.x += 40; g.asnAway(s, p)
    }
    return true
  }

  // closed until an operator opens it
  g.cseGo(s, p, null)
  assert(told('case.no.closed') && !st().runs.length)
  g.cseSwitch(s, p, true)
  w.era = 0; g.cseGo(s, p, null); assert(told('case.no.era')); w.era = 4
  w.rock = true; g.cseGo(s, p, null); assert(told('case.no.ground')); w.rock = false
  w.claimed = true; p.told = []; g.cseGo(s, p, null); assert(told('case.no.ground')); w.claimed = false
  clean('refused')

  // a yard: six traces, six people, nothing twice
  g.cseGo(s, p, null)
  assert.strictEqual(Object.keys(w.blocks).length, 6)
  assert.strictEqual(tagged(w, 'cse_npc').length, 6)
  g.cseGo(s, p, null)
  assert.strictEqual(st().runs.length, 1)
  p.told = []; g.cseWork(s, p, 'read', 0); assert(told('case.no.far'), 'a trace is read on the spot')
  const hours = run().case.hours
  stand(g.CSE_TRACES[0]); g.cseWork(s, p, 'read', 0)
  stand(g.CSE_PEOPLE[1]); g.cseWork(s, p, 'ask', 1)
  g.cseWork(s, p, 'guard', g.CASE_MOVES.filter(m => m == truth().move)[0])
  assert(run().case.hours == hours - 4 && run().case.read[0] === 0 && run().case.asked[0] === 1 && told('case.trace') && told('case.told'))

  // clicks: ours are not broken, a person shows hand and cloth
  let stopped = 0
  const block = { x: run().x0 + g.CSE_TRACES[0][0], y: GROUND, z: run().z0 + g.CSE_TRACES[0][1] }
  api.fire('BlockEvents.broken', { player: p, server: s, level: p.level, block, cancel: () => stopped++ })
  api.fire('BlockEvents.rightClicked', { player: p, server: s, level: p.level, block, hand: 'MAIN_HAND', cancel: () => stopped++ })
  p.told = []
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: tagged(w, 'cse_2')[0], hand: 'MAIN_HAND', cancel: () => stopped++ })
  assert(stopped == 3 && told('case.look'))

  // the server stops and starts: the same yard, the people once each, a person lost comes back
  api = restart(w, FILES, NAMES, MORE); g = api.g; s = api.s; p.server = s; load()
  middle(); seconds(w, api, 11)
  assert.strictEqual(tagged(w, 'cse_npc').length, 6)
  tagged(w, 'cse_3')[0].discard(); delete w.blocks[Object.keys(w.blocks)[0]]
  seconds(w, api, 11)
  assert(tagged(w, 'cse_3').length == 1 && Object.keys(w.blocks).length == 6)

  // three cases judged on the truth
  for (let k = 0; k < 3; k++) {
    if (k) g.cseGo(s, p, null)
    middle()
    const d = truth(), before = solari()
    p.told = []
    g.cseJudge(s, p, 'accuse', d.culprit, false)
    assert(run() && told('case.confirm.accuse'), 'asked to confirm')
    g.cseJudge(s, p, 'accuse', d.culprit, true)
    solve()
    assert(told('case.result.right') && solari() == before + g.CASE.pay, 'paid ' + (solari() - before))
    clean('case ' + k)
  }
  assert(camp().motive && g.caseGuards(camp()) >= 1)
  const right = g.casePlaceOf(g.caseHabit(camp().seed).move)
  // this hunt is that of a war begun before the forms (tools/test_forms.js plays the new ones): paid as it was
  const early = st(); delete early.camps['id-p0'].forms; g.cseSave(s, early)

  // the wrong place: the captain is gone, and the campaign with him
  const kept = st()
  g.csePlace(s, p, ['terrace', 'cistern', 'stable'].filter(x => x != right)[0])
  assert(told('case.hunt.wrong') && !camp())
  g.cseSave(s, kept)
  clean('wrong place')

  // the hunt: an open yard loses him, and he is found again
  p.x = 1000; p.z = 1000
  g.csePlace(s, p, right)
  assert.strictEqual(Object.keys(w.blocks).length, 3)
  g.csePost(s, p, 1); g.csePost(s, p, 2); g.csePost(s, p, 3)
  assert.strictEqual(run().hunt.posts.length, g.caseGuards(camp()))
  g.cseStrike(s, p)
  assert.strictEqual(tagged(w, 'cse_cap').length, 1)
  // his chunk is unloaded: to be struck again, and the one who slept does not come back beside the new one
  const asleep = tagged(w, 'cse_cap')[0]
  w.entities = w.entities.filter(e => e !== asleep); asleep.alive = false
  seconds(w, api, 1)
  assert(!run().fight && told('case.hunt.again'), 'a fight without a captain')
  g.cseStrike(s, p)
  api.join(asleep)
  assert.strictEqual(tagged(w, 'cse_cap').length, 1, 'two captains after an unloaded chunk')
  p.x += 30
  seconds(w, api, 25)
  assert(told('case.hunt.flee') && camp(), 'two ways open: gone, the campaign kept')
  clean('flight')

  // the ways closed, then dead: paid once, a card
  p.x = 1000; p.z = 1000
  g.csePlace(s, p, right)
  g.csePost(s, p, 1)
  if (g.caseGuards(camp()) > 1) g.csePost(s, p, 2)
  g.cseStrike(s, p)
  const open = [1, 2, 3].filter(i => run().hunt.posts.indexOf(i) < 0)
  stand(g.CSE_POSTS[open[0] - 1])
  seconds(w, api, 30)
  assert(run() && run().fight && tagged(w, 'cse_cap').length == 1, 'one way open: he stays')
  const before = solari()
  kill(w, api, tagged(w, 'cse_cap')[0])
  seconds(w, api, 2)
  assert(solari() == before + g.CASE.hunt && !camp() && st().cards['id-p0'] == 1)
  clean('hunt')

  // begun again, the first campaign is over: the second one, with one more hour
  p.x = 1000; p.z = 1000
  g.cseGo(s, p, null)
  assert(camp().n == 2 && run().case.hours == g.CASE.hours + 1)
  // a case already paid pays nothing
  const s2 = st(); s2.done['id-p0']['2.0'] = 1; g.cseSave(s, s2)
  const held = solari()
  middle(); g.cseJudge(s, p, 'accuse', truth().culprit, true); solve()
  assert.strictEqual(solari(), held, 'paid twice')

  // a block which is no longer ours is left alone
  g.cseGo(s, p, null)
  const spot = Object.keys(w.blocks)[0]
  w.blocks[spot] = { id: 'minecraft:gold_block' }
  g.cseDrop(s, p, true)
  assert(w.blocks[spot] && w.blocks[spot].id == 'minecraft:gold_block', 'a block of a player was taken')
  delete w.blocks[spot]
  clean('dropped')

  // switched off from far away: taken back when the ground is there again
  p.x = 1000; p.z = 1000
  g.cseGo(s, p, null)
  p.x = 9000
  g.cseSwitch(s, p, false)
  assert(st().trash.length == 6 && !st().runs.length)
  p.x = 1000; seconds(w, api, 2)
  assert(!st().trash.length && !Object.keys(w.blocks).length)
  // the people stayed in their chunk: gone with the next yard's round
  g.cseGo(s, p, 5)
  assert(run().test, 'a test works while closed')
  middle(); seconds(w, api, 11)
  assert.strictEqual(tagged(w, 'cse_npc').length, 6)

  // a test pays nothing
  const rich = solari()
  g.cseReveal(s, p)
  middle(); g.cseJudge(s, p, 'accuse', truth().culprit, true); solve()
  assert(solari() == rich && camp().test && camp().k == 1)
  g.cseSwitch(s, p, true); p.x = 1000; p.z = 1000
  g.cseGo(s, p, null)
  assert(!camp().test, 'the test campaign goes once the cases are open')
  g.cseSwitch(s, p, false)
  clean('end')
  assert.deepStrictEqual(w.bad, [])
  return api
}

// secrets, faces, the play of a move, our turn, the works and cards of the town
function play2(defect) {
  const w = makeWorld(11)
  const MORE = {
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : w.rock ? null : GROUND,
    crsFree: () => true, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z), opsHandsOff: (p, key) => p.told.push(key), yawTo() {}, eraLoad: () => ({ era: 4 }),
    DUEL_TYPE: 'minecolonies:camppirate', attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    warHouse: h => ({ component: true, color() { return this } }), eraDeed: (s, id) => (w.deeds = w.deeds || []).push(id)
  }
  const api = boot(w, FILES, NAMES, MORE), g = api.g, s = api.s
  if (defect) vm.runInContext(defect, api.ctx)
  const p = player(w, 'p0', 1000, 1000)
  p.server = s
  p.potionEffects = { add() {} }
  const st = () => g.cseLoad(s), run = () => st().runs[0], camp = () => st().camps['id-p0'], solari = () => p.items['dune:solari'] || 0
  const told = k => p.told.indexOf(k) >= 0
  const stand = at => { p.x = run().x0 + at[0] + 0.5; p.z = run().z0 + at[1] + 0.5 }
  const middle = () => stand([9, 6])
  const truth = () => g.caseDraw(camp().seed, camp().k)
  const plot = () => g.asnPlot(camp().seed, camp().n, camp().k)
  const set = x => { const c = st(); x(c); g.cseSave(s, c) }
  const go = () => { p.x = 1000; p.z = 1000; p.told = []; g.cseGo(s, p, null); assert(run(), 'no yard') }
  const solve = wrong => {
    const puz = g.asnPuzzleOf(st(), run())
    middle()
    if (puz.move == 'seeker') { g.asnStill(s, p); seconds(w, api, g.ASN.still + 1) }
    g.asnAnswer(s, p, (wrong ? (puz.answer + 1) % puz.options.length : puz.answer) + 1)
    if (run() && run().act && run().act.carry) { p.x += 40; g.asnAway(s, p) }
  }
  g.cseSwitch(s, p, true)
  go()
  // a lever: not before the person was asked, one try
  const d = truth()
  let who = [0, 1, 2, 3, 4, 5].filter(i => i != run().case.silent && plot().secrets[i].kind != 'errand')
  const lever = i => g.ASN_LEVERS[g.CASE_MOTIVES.indexOf(d.people[i].motive)]
  stand(g.CSE_PEOPLE[who[0]])
  g.asnPressDo(s, p, who[0], lever(who[0])); assert(told('case.no.first'))
  g.cseWork(s, p, 'ask', who[0])
  const h = run().case.hours
  g.asnPressDo(s, p, who[0], lever(who[0]))
  assert(run().case.pressed[who[0]] === true && run().case.hours == h - 1)
  p.told = []; g.asnPressDo(s, p, who[0], lever(who[0])); assert(told('case.no.pressed'))
  stand(g.CSE_PEOPLE[who[1]]); g.cseWork(s, p, 'ask', who[1])
  g.asnPressDo(s, p, who[1], g.ASN_LEVERS.filter(l => l != lever(who[1]))[0])
  assert(run().case.pressed[who[1]] === false && told('case.press.closed'))
  // the person shows what they are
  stand(g.CSE_PEOPLE[who[2]]); p.told = []
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, target: tagged(w, 'cse_' + who[2])[0], hand: 'MAIN_HAND', cancel() {} })
  assert(p.told.some(k => String(k).indexOf('case.hint.') == 0))

  // a move no guard stops is played; a wrong answer lets it through, on a right accusation too
  middle()
  let before = solari(); p.told = []
  g.cseJudge(s, p, 'accuse', truth().culprit, true)
  assert(run() && run().act && !told('case.result.right'), 'judged before the move was met')
  p.told = []; g.cseJudge(s, p, 'follow', truth().culprit, true); assert(told('case.no.none'), 'judged twice')
  solve(true)
  assert(!run() && told('case.result.landed') && solari() == before + g.CASE.pay - g.CASE.hurt, 'a move which landed: ' + (solari() - before))
  assert(w.deeds.indexOf('case') >= 0)
  assert(st().times.length == 1)

  // our turn: not before a case, only what is known, once of each kind
  set(c => { c.camps['id-p0'].k = 1 })
  p.items['dune:solari'] = 0; p.told = []; g.asnOursDo(s, p, 'report', g.caseHabit(camp().seed).move); assert(told('case.no.poor'))
  p.items['dune:solari'] = 100
  const gauge = () => g.warGet(s).aim.harkonnen
  const aim = gauge()
  g.asnOursDo(s, p, 'report', g.caseHabit(camp().seed).move)
  assert(solari() == 100 - g.ASN.ours && camp().bonus == 1 && gauge() == Math.max(0, aim - g.ASN.setback), 'gauge ' + aim + ' ' + gauge())
  p.told = []; g.asnOursDo(s, p, 'report', 'blade'); assert(told('case.no.done') && solari() == 100 - g.ASN.ours)
  const wrongPlace = g.CASE_PLACES.filter(x => x != g.casePlaceOf(g.caseHabit(camp().seed).move))[0]
  g.asnOursDo(s, p, 'delivery', wrongPlace)
  assert(told('case.ours.failed') && !camp().soft && gauge() == Math.max(0, aim - g.ASN.setback))
  g.asnOursDo(s, p, 'bribe', g.caseHabit(camp().seed).motive); assert(camp().named)

  // a wrong accusation: the servant remembers, and may come back closed until amends are made
  go()
  const w0 = [0, 1, 2, 3, 4, 5].filter(i => i != truth().culprit)[0]
  middle(); g.cseJudge(s, p, 'accuse', w0, true)
  if (run()) solve()
  assert.strictEqual(String(st().grudges['id-p0']), g.CASE_ROLES[w0])
  set(c => { c.camps['id-p0'].n = 2; c.camps['id-p0'].k = 0; c.grudges['id-p0'] = [] })
  go()
  const t = truth()
  let cold = [0, 1, 2, 3, 4, 5].filter(i => i != t.culprit && i != run().case.silent)[0]
  set(c => { c.runs[0].case.cold = cold })
  stand(g.CSE_PEOPLE[cold]); g.cseWork(s, p, 'ask', cold)
  p.told = []; g.asnPressDo(s, p, cold, 'coin'); assert(told('case.no.cold'))
  p.items['dune:solari'] = 5; g.asnAmendDo(s, p, cold); assert(told('case.no.poor') && run().case.cold === cold)
  p.items['dune:solari'] = 50; g.asnAmendDo(s, p, cold)
  assert(run().case.cold === undefined && run().case.pressed[cold] === true && solari() == 50 - g.ASN.amends)

  // the face: two hours, and a turned dancer is nobody's
  const dk = [0, 1, 2].filter(k => g.asnPlot(camp().seed, 2, k).dancer)[0]
  g.cseDrop(s, p, true)
  set(c => { c.camps['id-p0'].k = dk; c.done = {} })
  go()
  assert(told('case.dancer.sign'))
  const face = truth().culprit
  stand(g.CSE_PEOPLE[face])
  before = solari(); middle(); g.cseJudge(s, p, 'accuse', face, true)
  if (run()) solve()
  assert(told('case.dancer.slips') && solari() == before + g.CASE.half, 'an unmasked face slips: ' + (solari() - before))
  set(c => { c.camps['id-p0'].k = dk; c.done = {} })
  go()
  stand(g.CSE_PEOPLE[face])
  const h2 = run().case.hours
  g.asnUnmaskDo(s, p, face)
  assert(run().case.hours == h2 - g.ASN.unmaskCost && told('case.dancer.found'))
  p.told = []; middle(); g.cseJudge(s, p, 'turn', face, true); assert(told('case.no.dancer') && run())
  g.cseDrop(s, p, true)

  // a turned agent warns of what the enemy does next
  set(c => { c.camps['id-p0'].k = 0; c.done = {} })
  p.told = []; g.asnWarning(s, p); assert(told('case.no.eyes'))
  go(); middle(); g.cseJudge(s, p, 'turn', truth().culprit, true)
  if (run()) solve()
  p.told = []; g.asnWarning(s, p); assert(told('case.ours.warning') || told('case.ours.quiet'))

  // the works of the town: looked at around the player, once
  p.x = 2000.5; p.z = 2000.5
  const put = (x, y, z, id) => { w.blocks[x + ',' + y + ',' + z] = { id: id } }
  // the alarm wire from one's own reels: never asked for, four of them when chosen
  const offered = () => { w.rows = []; g.asnWorks(s, p); return w.rows.some(x => x && x.clickEvent && x.clickEvent.value == '/dune_case work wire reel') }
  const wired = () => (st().works['id-p0'] || []).indexOf('wire') >= 0
  p.items['dune:ind_reel'] = 3
  assert(!offered(), 'the reels are offered to someone with three')
  p.told = []; g.asnWorkDo(s, p, 'wire', true); assert(told('lse.case.noreel') && !wired() && p.items['dune:ind_reel'] == 3, 'wired with three reels')
  p.items['dune:ind_reel'] = 6
  assert(offered(), 'the reels are not offered')
  p.told = []; g.asnWorkDo(s, p, 'wire'); assert(told('case.work.need.wire') && !wired() && p.items['dune:ind_reel'] == 6, 'the ordinary way takes reels')
  g.asnWorkDo(s, p, 'wire', true); assert(wired() && p.items['dune:ind_reel'] == 2, 'the reels are not paid')
  g.asnWorkDo(s, p, 'wire', true); assert(p.items['dune:ind_reel'] == 2, 'paid twice')
  set(c => { c.works['id-p0'] = [] })
  p.items['dune:ind_reel'] = 0
  p.told = []; g.asnWorkDo(s, p, 'wire'); assert(told('case.work.need.wire'))
  for (let i = 0; i < 16; i++) put(1995 + i % 8, GROUND, 2002 + Math.floor(i / 8), 'minecraft:tripwire')
  for (let i = 0; i < 4; i++) put(1996 + i, GROUND, 2005, 'minecraft:tripwire_hook')
  g.asnWorkDo(s, p, 'wire'); assert(st().works['id-p0'].indexOf('wire') >= 0)
  g.asnWorkDo(s, p, 'detector'); assert(st().works['id-p0'].indexOf('detector') < 0)
  put(2001, GROUND, 2000, 'minecraft:lightning_rod')
  for (let i = 0; i < 4; i++) { put(1999, GROUND + i % 2, 1999 + i % 3, 'minecraft:observer'); put(1998, GROUND, 1998 + i, 'minecraft:copper_block') }
  g.asnWorkDo(s, p, 'detector'); assert(st().works['id-p0'].indexOf('detector') >= 0)
  w.blocks = {}
  // a room of 5 by 4 by 3, a door and a chest
  for (let x = 1997; x <= 2003; x++) for (let z = 1997; z <= 2002; z++) for (let y = GROUND - 1; y <= GROUND + 3; y++)
    if (x == 1997 || x == 2003 || z == 1997 || z == 2002 || y == GROUND - 1 || y == GROUND + 3) put(x, y, z, 'minecraft:stone')
  p.told = []; g.asnWorkDo(s, p, 'room'); assert(told('case.work.need.room'), 'no door, no chest')
  put(1997, GROUND, 2000, 'minecraft:oak_door'); put(2002, GROUND, 2000, 'minecraft:chest')
  delete w.blocks['2000,' + (GROUND + 3) + ',2000']
  g.asnWorkDo(s, p, 'room'); assert(st().works['id-p0'].indexOf('room') < 0, 'a room with a hole')
  put(2000, GROUND + 3, 2000, 'minecraft:stone')
  g.asnWorkDo(s, p, 'room'); assert(st().works['id-p0'].indexOf('room') >= 0)
  g.asnWorks(s, p); g.asnTimes(s, p)
  w.blocks = {}
  // the wire gives one hour more
  set(c => { c.cards = {}; c.camps = {} })
  go(); assert.strictEqual(run().case.hours, g.CASE.hours + 1)
  g.cseDrop(s, p, true)

  // a campaign won: cards of the town, the captain as strong as the company, never more than two cases on a server
  set(c => { c.camps['id-p0'] = Object.assign(camp() || {}, { n: 1, seed: 5, k: 3, motive: true, move: true, seen: [], test: false, forms: undefined }) })
  p.x = 1000; p.z = 1000
  const place = g.casePlaceOf(g.caseHabit(5).move)
  g.csePlace(s, p, place)
  g.csePost(s, p, 1); g.csePost(s, p, 2)
  g.cseStrike(s, p)
  assert(tagged(w, 'cse_cap')[0].hp === undefined || tagged(w, 'cse_cap')[0].hp == g.asnHealth(1), 'captain ' + tagged(w, 'cse_cap')[0].hp)
  kill(w, api, tagged(w, 'cse_cap')[0])
  seconds(w, api, 2)
  assert(!camp() && st().last['id-p0'] == g.caseHabit(5).move)
  assert(st().defs['id-p0'].indexOf('ledger') >= 0 && st().defs['id-p0'].length == 2)
  st().defs['id-p0'].forEach(c => assert(g.cseHolds(p, c), 'card ' + c))
  assert(!g.cseHolds(p, 'nothing'))
  set(c => { c.runs = [{ owner: 'x', m: ['x'], marks: [], npcs: [], x0: 0, z0: 0, dim: 'dune:arrakis', at: Date.now(), ys: [], case: {} }, { owner: 'y', m: ['y'], marks: [], npcs: [], x0: 0, z0: 0, dim: 'dune:arrakis', at: Date.now(), ys: [], case: {} }] })
  p.x = 1000; p.z = 1000; p.told = []; g.cseGo(s, p, null); assert(told('case.no.busy'))
  set(c => { c.runs = []; c.camps = {} })
  g.cseGo(s, p, 5, 3); assert(Object.values(g.cseLoad(s).camps).some(c => c.n == 3 && c.test), 'a trial of the third campaign')
  assert.deepStrictEqual(w.bad, [])
}

const api = play(null)
play2(null)

// The House of the enemy: a whole campaign for each House, an old save, a House changed on the way
const FOES = { atreides: 'harkonnen', harkonnen: 'atreides', fremen: 'harkonnen', corrino: 'atreides' }

// every key said to the player, whether in a text component or on a button
function keysOf(x, out) {
  if (Array.isArray(x)) x.forEach(y => keysOf(y, out))
  else if (x && typeof x == 'object') {
    if (x.key) out.keys.push(x.key)
    if (x.translate) out.keys.push(String(x.translate).replace(/^dune\./, ''))
    ;['args', 'with', 'hoverEvent', 'contents', 'value', 'extra'].forEach(k => { if (x[k]) keysOf(x[k], out) })
  }
  return out
}

// an old save keeps no House for its agent: the one of the day, as before
const asnFoe = house => FOES[house]
let turned = 0
function campaign(house, opt, defect) {
  const w = makeWorld(opt.world || 7), MORE = more(w), api = boot(w, FILES, NAMES, MORE), g = api.g, s = api.s
  if (defect) vm.runInContext(defect, api.ctx)
  const p = player(w, 'p0', 1000, 1000, house), log = []
  api.ctx.who = p
  const tell = p.tell
  p.tell = t => { log.push(t); tell.call(p, t) }
  p.server = s
  p.potionEffects = { add() {} }
  const st = () => g.cseLoad(s), run = () => st().runs[0], camp = () => st().camps['id-p0']
  const stand = at => { p.x = run().x0 + at[0] + 0.5; p.z = run().z0 + at[1] + 0.5 }
  const middle = () => stand([9, 6])
  const truth = () => g.caseDraw(camp().seed, camp().k)
  const solve = () => {
    if (!run() || !run().act) return
    const puz = g.asnPuzzleOf(st(), run())
    middle()
    if (puz.move == 'seeker') { g.asnStill(s, p); seconds(w, api, g.ASN.still + 1) }
    g.asnAnswer(s, p, puz.answer + 1)
    if (puz.move == 'gift') { p.x += 40; g.asnAway(s, p) }
  }
  g.cseSwitch(s, p, true)
  g.cseGo(s, p, null)
  const foe = opt.old ? 'harkonnen' : FOES[house], home = opt.old ? 'atreides' : house
  if (opt.old) {
    assert.strictEqual(camp().foe, FOES[house])
    const before = st(); delete before.camps['id-p0'].foe; delete before.camps['id-p0'].house; g.cseSave(s, before)
    // the yard of an old save was already filled: begun again from the saved campaign
    g.cseDrop(s, p, true); log.length = 0; w.rows = []; g.cseGo(s, p, null)
    assert.strictEqual(camp().foe, undefined)
  } else {
    assert.strictEqual(camp().foe, foe, 'the enemy of ' + house)
    assert.strictEqual(camp().house, house)
  }
  if (opt.change) p.house = opt.change
  const looks = () => run().npcs.forEach(a => { if (a.role != 'judge') assert.strictEqual(a.look.split('/')[0], home, 'the household of ' + house + ': ' + a.look) })

  for (let k = 0; k < g.CASE.cases; k++) {
    if (k) g.cseGo(s, p, null)
    looks()
    middle()
    // the first culprit is turned: the agent goes on watching the same House, whatever the player joins next
    g.cseJudge(s, p, k ? 'accuse' : 'turn', truth().culprit, true)
    solve()
    assert(!run(), house + ': case ' + k + ' not closed')
    if (!k && st().eyes['id-p0'] !== undefined) {
      const watched = [], was = p.house
      api.ctx.warHouse = h => { watched.push(h); return { component: true, color() { return this } } }
      p.house = opt.change || was
      g.asnWarning(s, p)
      p.house = was
      assert(watched.length && watched.every(h => h == (opt.old ? asnFoe(opt.change || house) : foe)), house + ': the agent watches ' + watched)
      turned++
    }
  }
  g.cseHuntCard(s, p, camp())
  g.frmDeclare(s, p, g.caseMovesOf(camp().seed)[0])
  g.frmWitness(s, p, 0); g.frmWitness(s, p, 1)
  assert(log.some(t => t.key == 'frm.declared' && t.args[0].key == 'house.' + foe), house + ': declared to the wrong House')
  p.x = 1000; p.z = 1000
  g.csePlace(s, p, g.casePlaceOf(g.caseHabit(camp().seed).move))
  g.csePost(s, p, 1); g.csePost(s, p, 2)
  looks()
  g.cseStrike(s, p)
  const cap = tagged(w, 'cse_cap')[0]
  assert(cap.summoned.indexOf(`"insertion":"dune:${foe}/knight"`) >= 0 && cap.summoned.indexOf(`id:"dune:lame_${foe}"`) >= 0, house + ': the captain of the wrong House')
  p.x = 1000; p.z = 1000
  kill(w, api, cap)
  seconds(w, api, 2)
  assert(!camp() || run().judge, house + ': hunt not won')

  assert.deepStrictEqual(w.bad, [], house + ': ' + w.bad.join(' / '))
  const keys = keysOf(log.concat(w.rows || []), { keys: [] }).keys
  const variants = g.CSE_VARIANTS.atreides
  keys.forEach(k => {
    if (foe == 'atreides') assert(variants.indexOf(k) < 0, house + ': a Harkonnen text against the Atreides: ' + k)
    else assert(!/\.atreides$/.test(k) || k == 'house.atreides', house + ': ' + k)
  })
  assert(keys.indexOf(foe == 'atreides' ? 'case.master.piter.atreides' : 'case.master.piter') >= 0, house + ': the master of the wrong House')
  return keys
}

function play3(defect) {
  Object.keys(FOES).forEach(house => campaign(house, {}, defect))
  // other seeds, so that other moves come up
  for (let n = 8; n < 24; n++) campaign(n % 2 ? 'harkonnen' : 'corrino', { world: n }, defect)
  campaign('harkonnen', { old: true }, defect)
  campaign('harkonnen', { change: 'atreides' }, defect)
  campaign('atreides', { change: 'corrino' }, defect)
}
play3(null)
assert(turned > 3, 'no agent turned: ' + turned)

;[['always the Harkonnen', 'cseFoe = () => "harkonnen"'],
  ['the enemy follows the House of the day', 'cseFoe = () => asnEnemy(who)'],
  ['the household always Atreides', 'cseHouse = () => "atreides"'],
  ['Harkonnen words for the Atreides', 'cseText = (camp, key) => key']
].forEach(d => assert.throws(() => play3(d[1]), assert.AssertionError, 'not noticed: ' + d[0]))

// every text of its own exists in every language
const LANGS = require('path').join(__dirname, '../server/kubejs/assets/dune/lang')
require('fs').readdirSync(LANGS).filter(f => f.endsWith('.json')).forEach(f => {
  const l = JSON.parse(require('fs').readFileSync(require('path').join(LANGS, f), 'utf8'))
  const vm2 = vm.createContext({})
  vm.runInContext(/const CSE_VARIANTS = [\s\S]*?\] }/.exec(require('fs').readFileSync(require('path').join(__dirname, '../server/kubejs/server_scripts/dune_case.js'), 'utf8'))[0] + ';this.v = CSE_VARIANTS', vm2)
  Object.keys(vm2.v).forEach(h => vm2.v[h].forEach(k => assert(l['dune.' + k + '.' + h] && l['dune.' + k], f + ': ' + k + '.' + h)))
})

// the commands, as a player would write them
const paths = []
const node = name => ({ name, kids: [], run: null, op: false,
  then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this }, requires() { this.op = true; return this } })
let root = null
api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create() {}, getResult() {} } }, register: n => { root = n } })
const walk = (n, way, op) => { if (n.run) paths.push([way, op || n.op]); n.kids.forEach(k => walk(k, way + ' ' + k.name, op || n.op)) }
walk(root, root.name, false)
const way = x => paths.filter(q => q[0] == x)[0]
;['dune_case', 'dune_case go', 'dune_case read 5', 'dune_case ask 0', 'dune_case guard blade', 'dune_case accuse 3', 'dune_case turn 3 sure', 'dune_case follow 0 sure',
  'dune_case place stable', 'dune_case post 3', 'dune_case strike', 'dune_case drop sure',
  'dune_case press 2 shelter', 'dune_case unmask 5', 'dune_case amends 0', 'dune_case answer 6', 'dune_case still', 'dune_case away', 'dune_case warning',
  'dune_case ours report gift', 'dune_case ours bribe fear', 'dune_case ours delivery cistern', 'dune_case work', 'dune_case work room', 'dune_case work wire reel'].forEach(x => assert(way(x) && !way(x)[1], x))
;['dune_case on', 'dune_case off', 'dune_case test seed', 'dune_case test seed campaign', 'dune_case reveal', 'dune_case reset', 'dune_case times'].forEach(x => assert(way(x) && way(x)[1], 'operators only: ' + x))

// defects put back: the checks must see them
;[['paid twice', 'cseReward = (s, st, players, key, solari) => players.forEach(q => s.runCommandSilent(`give ${q.username} dune:solari ${solari || 0}`))'],
  ['any block taken back', "cseTake = (s, m) => { if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false; opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`); return true }"],
  ['people left behind', 'cseSweep = () => {}'],
  ['a captain who slept comes back', "Object.defineProperty(cseMem, 'coming', { get: () => true, set: () => {} })"],
  ['a trace read from afar', 'cseBy = () => true']
].forEach(d => assert.throws(() => play(d[1]), assert.AssertionError, 'not noticed: ' + d[0]))
;[['a move never played', 'asnStart = () => false'],
  ['a lever which always works', 'asnPress = (run, d, i) => { run.pressed[i] = true; return "" }'],
  ['a face which never slips', 'asnSlips = () => false'],
  ['a work nobody built', 'asnBuilt = () => true'],
  ['a wire from no reels', 'dvCount = () => 99'],
  ['reels not taken', 'dvTake = () => {}'],
  ['our turn for free knowledge', 'asnOur = (camp) => { camp.bonus = 1; camp.named = true; return "" }'],
  ['no card', 'asnWin = () => {}']
].forEach(d => assert.throws(() => play2(d[1]), assert.AssertionError, 'not noticed: ' + d[0]))
console.log('test_case_game: ok')
