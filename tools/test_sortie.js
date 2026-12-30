// The crew chief's outings: the rules (dune_sortie_engine.js), then the game script played against a fake
// server. Last, faults put in on purpose: each must be caught, or the test proves nothing.
// Run: node tools/test_sortie.js
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const assert = require('assert')

const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const ENGINE = read('dune_sortie_engine.js')
const GAME = read('dune_sortie.js')

function engine(source) {
  const box = vm.createContext({})
  vm.runInContext(source, box)
  return vm.runInContext('({ srtOffers, srtPay, srtRun, srtStep, srtShare, srtNeed, srtFraction, srtCountdown, srtTookPart })', box)
}
const who = (id, extra) => Object.assign({ id: id, near: true, goal: false, pickup: false, alive: true }, extra)
const spice = { danger: 1, kind: 'spice', conds: ['sand'] }
function play(E, run, seen, n, kills) {
  let all = []
  for (let i = 0; i < n; i++) all = all.concat(E.srtStep(run, typeof seen == 'function' ? seen(i) : seen, kills || 0))
  return all
}

// ---------------- rules ----------------
const RULES = {
  offers: E => {
    let kinds = new Set(), doubles = 0
    for (let n = 0; n < 200; n++) {
      let o = E.srtOffers('uuid-a', n)
      assert.deepStrictEqual(o.map(x => x.danger).join(), '1,2,3')
      assert.strictEqual(new Set(o.map(x => x.kind)).size, 3)
      o.forEach(x => {
        kinds.add(x.kind)
        assert(x.conds.length >= 1 && x.conds.length <= 2)
        assert.strictEqual(new Set(x.conds).size, x.conds.length)
        if (x.conds.includes('double')) { doubles++; assert.strictEqual(x.kind, 'spice') }
      })
      assert.strictEqual(o[0].conds.length, 1)
      assert.strictEqual(o[2].conds.length, 2)
      assert.strictEqual(JSON.stringify(o), JSON.stringify(E.srtOffers('uuid-a', n)), 'same draw until an outing is gone on')
    }
    assert(kinds.size == 3 && doubles > 0)
    assert.notStrictEqual(JSON.stringify([0, 1, 2, 3].map(n => E.srtOffers('uuid-a', n))), JSON.stringify([0, 1, 2, 3].map(() => E.srtOffers('uuid-a', 0))))
  },
  danger_pays_more: E => {
    let pay = d => E.srtPay({ danger: d, conds: ['sand'] })
    assert(pay(1) < pay(2) && pay(2) < pay(3))
  },
  nobody_there_nothing_moves: E => {
    let run = E.srtRun(1, spice, ['a'], 100)
    play(E, run, [who('a', { goal: true })], 40)
    let before = JSON.stringify(run)
    play(E, run, [], 10000)
    play(E, run, [who('stranger', { goal: true })], 100)
    assert.strictEqual(JSON.stringify(run), before)
  },
  spice_scaled: E => {
    let one = E.srtRun(1, spice, ['a'], 100), two = E.srtRun(2, spice, ['a', 'b'], 100)
    assert.strictEqual(E.srtNeed(two, 2), 2 * E.srtNeed(one, 1))
    let at = run => { let t = 0; while (run.phase == 'work') { E.srtStep(run, run.members.map(m => who(m.id, { goal: true })), 0); t++; assert(t < 2000) } return t }
    assert.strictEqual(at(one), at(two), 'two on the patch take as long as one')
  },
  progress_never_drops: E => {
    let run = E.srtRun(1, spice, ['a', 'b'], 100)
    play(E, run, [who('a', { goal: true })], 60)
    let had = E.srtFraction(run)
    play(E, run, [who('a'), who('b'), who('c')], 30)
    assert(had > 0 && E.srtFraction(run) >= had)
  },
  beacons: E => {
    let run = E.srtRun(1, { danger: 2, kind: 'beacons', conds: ['fog'] }, ['a'], 100)
    assert.strictEqual(run.points, 3)
    assert(!play(E, run, [who('a', { goal: 0 })], 7).includes('point'))
    assert(play(E, run, [who('a', { goal: 0 })], 1).includes('point'))
    play(E, run, [who('a', { goal: 0 })], 20)
    assert.strictEqual(run.done.length, 1, 'a beacon counts once')
    play(E, run, [who('a', { goal: 1, alive: false })], 20)
    assert.strictEqual(run.done.length, 1, 'the dead set nothing')
    play(E, run, [who('a', { goal: 1 })], 8)
    assert(play(E, run, [who('a', { goal: 2 })], 8).includes('work_done'))
  },
  salvage: E => {
    let run = E.srtRun(1, { danger: 3, kind: 'salvage', conds: ['worm', 'sand'] }, ['a'], 100)
    play(E, run, [who('a', { goal: true })], 30)
    assert.strictEqual(run.phase, 'work', 'the cache is nothing while the raiders stand')
    let events = play(E, run, [who('a')], 1, 4).concat(play(E, run, [who('a')], 5))
    assert.strictEqual(events.filter(x => x == 'killed').length, 1)
    assert(play(E, run, [who('a', { goal: true })], 10).includes('work_done'))
  },
  carryall: E => {
    let finish = () => { let r = E.srtRun(1, spice, ['a', 'b'], 140); play(E, r, [who('a', { goal: true }), who('b', { goal: true })], 150); assert.strictEqual(r.phase, 'leave'); return r }
    let run = finish()
    assert.strictEqual(run.left, E.srtCountdown(140))
    let events = play(E, run, [who('a', { pickup: true }), who('b')], run.left)
    assert(events.includes('depart'))
    assert.strictEqual(run.aboard.join(), 'a')
    assert(E.srtShare(run, 'a', true, 0) == 30 && E.srtShare(run, 'b', false, 0) == 7, 'left behind: a quarter')
    let early = finish()
    events = play(E, early, [who('a', { pickup: true }), who('b', { pickup: true })], 5)
    assert(events.includes('depart'), 'all aboard: no empty wait')
    assert.deepStrictEqual(play(E, early, [who('a', { pickup: true })], 10).join(), '', 'an outing ends once')
  },
  pay: E => {
    let run = E.srtRun(1, spice, ['a', 'idle'], 140)
    assert.strictEqual(E.srtShare(run, 'a', false, 0), 0, 'nothing done, nothing paid')
    play(E, run, [who('a', { goal: true }), who('idle', { near: false })], 150)
    assert.strictEqual(E.srtShare(run, 'idle', true, 0), 0, 'who did nothing is paid nothing')
    assert.strictEqual(E.srtShare(run, 'stranger', true, 0), 0)
    let half = E.srtRun(2, spice, ['a'], 140)
    play(E, half, [who('a', { goal: true })], 75)
    assert.strictEqual(E.srtShare(half, 'a', false, 0), 3)
    let done = E.srtRun(3, spice, ['a'], 140)
    play(E, done, [who('a', { goal: true })], 150)
    assert.deepStrictEqual([0, 1, 2, 9].map(p => E.srtShare(done, 'a', true, p)).join(), '30,15,7,7')
  },
  late: E => {
    let run = E.srtRun(1, spice, ['a'], 140)
    play(E, run, [who('a', { goal: true })], 75)
    let events = play(E, run, [who('a', { near: false })], 1600)
    assert(events.filter(x => x == 'late').length == 1)
    assert.strictEqual(E.srtShare(run, 'a', false, 0), 3, 'a quarter of what was done, not of the whole')
  },
}

// ---------------- the game script against a fake server ----------------
function world(source) {
  const paid = [], said = [], store = {}, handlers = { tick: [], commands: [] }
  const data = () => ({ getBoolean: k => store[k] === true, putBoolean: (k, v) => { store[k] = v }, getString: k => store[k] || '', putString: (k, v) => { store[k] = v } })
  const level = { getEntities: () => [], getChunkSource: () => ({ getChunkNow: () => ({}) }), isPositionEntityTicking: () => true }
  const server = { tickCount: 7, persistentData: data(), runCommandSilent: c => said.push(c), scheduleInTicks: (n, f) => f(), time: 0 }
  const player = (uuid, x) => ({ uuid: uuid, username: uuid, x: x, y: 70, z: 0, rep: 0, isAlive: () => true, level: { dimension: 'dune:arrakis' }, tell: t => said.push(t) })
  const players = [player('p1', 1000)]
  const noop = () => {}
  const comp = () => ({ color: comp })
  const box = vm.createContext({
    Math: Math, console: console,
    frontJson: (s, k, e) => store[k] ? JSON.parse(store[k]) : e, frontKeep: (s, k, v) => { store[k] = JSON.stringify(v) },
    frontId: p => p.uuid, frontOnline: (s, id) => players.filter(p => p.uuid == id)[0], frontHigh: () => 70,
    stormLevel: () => level, smugNear: () => true, getRep: p => p.rep, addRep: (p, n) => { p.rep += n }, sietchSays: noop,
    dvTellraw: noop, dvButton: () => ({}), TO: () => ({}), TR: comp, TJ: () => '{}', Text: { of: x => x },
    soundAt: noop, deepRun: (s, c) => said.push(c), fieldBar: noop, overSand: () => true, callWorm: noop,
    directionKey: () => 'dir.0', duneOrigin: () => ({ x: 0, z: 0 }), campNow: s => s.time,
    fieldGive: (s, id, item, n) => paid.push([id, item, n, JSON.parse(store.dune_sortie)]), DV_MONEY: { solari: 'dune:solari' },
    ImmColonies: { getInstance: () => ({ getColonies: () => [] }) }, ImmClaims: { api: () => ({ isManagerLoaded: () => false }) },
    ImmChunkPos: function () {}, $Pos: function () {},
    ServerEvents: { tick: f => handlers.tick.push(f), loaded: noop, commandRegistry: noop },
    EntityEvents: { spawned: noop, death: noop }, ItemEvents: { entityInteracted: noop },
  })
  vm.runInContext(ENGINE, box)
  vm.runInContext(source, box)
  const call = code => vm.runInContext(code, box)
  box.server = server
  box.players = players
  return { server, players, paid, said, store, call, player, tick: n => { for (let i = 0; i < n; i++) handlers.tick.forEach(f => f({ server })) },
    state: () => call('srtState(server)') }
}

const GAME_TESTS = {
  closed_by_default: w => {
    w.call('srtTake(server, players[0], 0, 0)')
    assert.strictEqual(Object.keys(w.state().runs).length, 0)
  },
  a_whole_outing: w => {
    w.store.srt_on = true
    w.call('srtTake(server, players[0], 0, 0)')
    let run = w.state().runs[1]
    assert(run, 'taken')
    w.call('srtTake(server, players[0], 0, 0)')
    assert.strictEqual(Object.keys(w.state().runs).length, 1, 'one outing each')
    let p = w.players[0], go = at => { p.x = at[0]; p.z = at[1] }
    for (let i = 0; i < 1400 && run.phase == 'work'; i++) {
      go(run.kind == 'beacons' ? run.spots.filter((x, k) => !run.done.includes(k))[0] : run.site)
      if (run.kind == 'salvage') run.kills = 4
      w.tick(1)
    }
    assert.strictEqual(run.phase, 'leave')
    go(run.pickup)
    w.tick(8)
    assert.strictEqual(Object.keys(w.state().runs).length, 0)
    assert.strictEqual(w.paid.length, 1)
    assert(w.paid[0][2] >= 30)
    assert.strictEqual(Object.keys(w.paid[0][3].runs).length == 0 || w.paid[0][3].runs[1].members.length == 0, true, 'struck before it is paid')
    assert.strictEqual(w.state().n.p1, 1, 'the draw changes after an outing')
    assert(w.said.some(c => typeof c == 'string' && c.startsWith('tp p1 1000 70 0')), 'brought back to the chief')
    w.tick(20)
    assert.strictEqual(w.paid.length, 1, 'never twice')
  },
  two_crews_at_once: w => {
    w.store.srt_on = true
    w.players.push(w.player('p2', 1000))
    w.call('srtTake(server, players[0], 0, 0); srtTake(server, players[1], 0, 1)')
    assert.strictEqual(Object.keys(w.state().runs).length, 2)
  },
  give_up_keeps_the_draw: w => {
    w.store.srt_on = true
    w.call('srtTake(server, players[0], 0, 2); srtDrop(server, players[0])')
    assert.strictEqual(Object.keys(w.state().runs).length, 0)
    assert.strictEqual(w.paid.length, 0)
    assert.strictEqual(w.state().n.p1, undefined)
  },
  join_and_switch_off: w => {
    w.store.srt_on = true
    w.players.push(w.player('p2', 1000))
    w.call('srtTake(server, players[0], 0, 0); srtJoin(server, players[1], 1)')
    assert.strictEqual(w.state().runs[1].members.length, 2)
    w.call('server.persistentData.putBoolean("srt_on", false); srtStopAll(server)')
    assert.strictEqual(Object.keys(w.state().runs).length, 0)
  },
}

function all(engineSource, gameSource) {
  let E = engine(engineSource)
  Object.keys(RULES).forEach(name => { try { RULES[name](E) } catch (err) { err.message = 'rules ' + name + ': ' + err.message; throw err } })
  Object.keys(GAME_TESTS).forEach(name => {
    try { GAME_TESTS[name](world(gameSource)) } catch (err) { err.message = 'game ' + name + ': ' + err.message; throw err }
  })
}

all(ENGINE, GAME)
console.log('rules: ' + Object.keys(RULES).length + ' checks, game script: ' + Object.keys(GAME_TESTS).length + ' scenes: passed')

// faults put in on purpose
const FAULTS = [
  ['engine', 'if (here.length == 0) return []', ''],
  ['engine', "const SRT_DAY = [1, 0.5, 0.25]", 'const SRT_DAY = [1, 1, 1]'],
  ['engine', 'if (!srtTookPart(run, id)) return 0', ''],
  ['engine', 'full / 4 * srtFraction(run)', 'full / 4'],
  ['engine', 'if (run.done.indexOf(i) >= 0 || ', 'if ('],
  ['engine', "if (run.phase == 'over') return []", ''],
  ['engine', 'run.best = Math.max(run.best || 0, Math.min(1, part))', 'run.best = Math.min(1, part)'],
  ['game', '!srtOpen(s) || !srtBoss(p) || getRep', '!srtBoss(p) || getRep'],
  ['game', '|| srtRunOf(s, id)) return\n  if (n', ') return\n  if (n'],
  ['game', 'run.members = run.members.filter(m => m.id != id)\n  srtSave(s)', ''],
  ['game', 'if (srtTookPart(run, id)) state.n[id]', 'state.n[id]'],
]
let caught = 0
FAULTS.forEach(([where, from, to]) => {
  let source = where == 'engine' ? ENGINE : GAME
  assert(source.includes(from), 'fault not placed: ' + from)
  let bad = source.replace(from, to), fell = false
  try { where == 'engine' ? all(bad, GAME) : all(ENGINE, bad) } catch (err) { fell = true }
  assert(fell, 'not caught: ' + where + ': ' + from)
  caught++
})
console.log('faults put in on purpose: ' + caught + ' of ' + FAULTS.length + ' caught')
