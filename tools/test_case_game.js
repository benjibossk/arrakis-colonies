// The drawn cases in the game, on a false server: node tools/test_case_game.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, restart, kill, tagged, GROUND } = require('./fake_game.js')
const FILES = ['dune_case_engine.js', 'dune_case.js']
const NAMES = ['cseLoad', 'cseSave', 'cseGo', 'cseWork', 'cseJudge', 'csePlace', 'csePost', 'cseStrike', 'cseSwitch', 'cseDrop', 'cseCard', 'cseReveal', 'caseDraw', 'caseGuards', 'caseHabit', 'casePlaceOf',
  'CASE', 'CASE_MOVES', 'CSE_TRACES', 'CSE_PEOPLE', 'CSE_POSTS']

// defect: script put over the loaded one, to see that the checks notice it
function play(defect) {
  const w = makeWorld(7)
  const MORE = {
    wormSand: (level, x, z) => !w.loaded(x, z) ? undefined : w.rock ? null : GROUND,
    crsFree: () => !w.claimed, crsTowns: () => [], CRS_AIR: ['minecraft:air', 'minecraft:cave_air'],
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsHandsOff: (p, key) => p.told.push(key), yawTo() {}, eraLoad: () => ({ era: w.era === undefined ? 4 : w.era }),
    DUEL_TYPE: 'minecolonies:camppirate', attribut: (id, v) => `{id:"${id}",base:${v}d}`
  }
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
    assert(told('case.result.right') && solari() == before + g.CASE.pay)
    clean('case ' + k)
  }
  assert(camp().motive && g.caseGuards(camp()) >= 1)
  const right = g.casePlaceOf(g.caseHabit(camp().seed).move)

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
  middle(); g.cseJudge(s, p, 'accuse', truth().culprit, true)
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
  middle(); g.cseJudge(s, p, 'accuse', truth().culprit, true)
  assert(solari() == rich && camp().test && camp().k == 1)
  g.cseSwitch(s, p, true); p.x = 1000; p.z = 1000
  g.cseGo(s, p, null)
  assert(!camp().test, 'the test campaign goes once the cases are open')
  g.cseSwitch(s, p, false)
  clean('end')
  assert.deepStrictEqual(w.bad, [])
  return api
}

const api = play(null)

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
  'dune_case place stable', 'dune_case post 3', 'dune_case strike', 'dune_case drop sure'].forEach(x => assert(way(x) && !way(x)[1], x))
;['dune_case on', 'dune_case off', 'dune_case test seed', 'dune_case reveal', 'dune_case reset'].forEach(x => assert(way(x) && way(x)[1], 'operators only: ' + x))

// defects put back: the checks must see them
;[['paid twice', 'cseReward = (s, st, players, key, solari) => players.forEach(q => s.runCommandSilent(`give ${q.username} dune:solari ${solari || 0}`))'],
  ['any block taken back', "cseTake = (s, m) => { if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false; opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`); return true }"],
  ['people left behind', 'cseSweep = () => {}'],
  ['a trace read from afar', 'cseBy = () => true']
].forEach(d => assert.throws(() => play(d[1]), assert.AssertionError, 'not noticed: ' + d[0]))
console.log('test_case_game: ok')
