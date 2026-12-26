// Reading the deep sand (dune_presage_engine.js, dune_presage.js): every field the rules allow can be read with three rods,
// no one habit reads them all, and on the false server of tools/fake_game.js: the field, the rods, the word, the pay,
// what is put in the world and taken back, and everything that can cut a reading short.
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, read, GROUND } = require('./fake_game')
const FILES = ['dune_presage_engine.js', 'dune_presage.js']
const NAMES = ['PSG', 'PSG_KINDS', 'psgSolve', 'psgCandidates', 'psgAnswer', 'psgFits', 'psgRead', 'psgOpen', 'psgDraw', 'psgRight', 'psgPay', 'psgFree', 'psgNext', 'psgHour', 'psgLabel', 'psgMem', 'psgCounter']
const E = new Function(read(FILES[0]) + ';return { ' + NAMES.filter(n => n != 'psgMem' && n != 'psgCounter').join(', ') + ' }')()

let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }
const rows = kind => kind == 'rock' ? [2, 3, 4, 5, 6] : kind == 'worm' ? [1, 2, 3, 4, 5, 6, 7] : [-1]
const allFields = kind => rows(kind).reduce((out, row) => out.concat(E.psgCandidates({ kind, row }).map(c => ({ kind, row, x: c[0], y: c[1], swell: c[2] }))), [])
const logOf = (f, spots) => spots.map(at => [at[0], at[1], E.psgAnswer(f, at[0], at[1])])

// ---------- the rules ----------
test('every field of every kind is read by three squares, and by nothing else', () => {
  Object.keys(E.PSG_KINDS).forEach(kind => allFields(kind).forEach(f => {
    const spots = E.psgSolve(f)
    assert(spots, JSON.stringify(f))
    spots.forEach(at => assert(E.psgOpen(f, at[0], at[1])))
    assert.deepEqual(E.psgFits(f, logOf(f, spots)), [[f.x, f.y, f.swell]], JSON.stringify(f))
  }))
})
test('five kinds which are not one: reading them as open sand goes wrong', () => {
  assert(Object.keys(E.PSG_KINDS).length >= 4)
  Object.keys(E.PSG_KINDS).filter(k => k != 'clear').forEach(kind => {
    let fooled = 0
    const all = allFields(kind)
    all.forEach(f => {
      const fits = E.psgFits({ kind: 'clear', row: -1 }, logOf(f, E.psgSolve(f)))
      if (!(fits.length == 1 && fits[0][0] == f.x && fits[0][1] == f.y && fits[0][2] == f.swell)) fooled++
    })
    assert(fooled > all.length / 4, kind + ' ' + fooled + '/' + all.length)
  })
})
test('one rod or two never settle it', () => {
  const f = { kind: 'clear', row: -1, x: 4, y: 4, swell: 9 }
  for (let a = 0; a < 81; a += 4) for (let b = 1; b < 81; b += 7) assert(E.psgFits(f, logOf(f, [[a % 9, Math.floor(a / 9)]])).length > 1 && E.psgFits(f, logOf(f, [[b % 9, Math.floor(b / 9)]])).length > 1)
})
test('drawn fields are fields', () => {
  let r = 7
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 }
  Object.keys(E.PSG_KINDS).forEach(kind => {
    const seen = new Set()
    for (let i = 0; i < 200; i++) {
      const f = E.psgDraw(kind, rnd)
      assert(f && f.kind == kind && E.psgOpen(f, f.x, f.y) && E.PSG.swell.indexOf(f.swell) >= 0 && rows(kind).indexOf(f.row) >= 0)
      seen.add(f.x + ' ' + f.y + ' ' + f.swell)
    }
    assert(seen.size > 100, 'drawn anew each time: ' + seen.size)
  })
  assert(E.psgDraw('worm', () => 0.999999))
})
test('the word and the pay', () => {
  // kept to oneself must be worth the worm, or nobody would choose it
  assert(E.psgPay('clear', 'keep', 0, 1) > E.psgPay('clear', 'harvest', 0, 1))
  const f = { kind: 'clear', row: -1, x: 2, y: 3, swell: 9 }, say = (x, y, hour) => ({ x, y, hour })
  assert(E.psgRight(f, 'harvest', say(2, 3, 5)) && !E.psgRight(f, 'harvest', say(2, 3, 4)))
  assert(E.psgRight(f, 'warn', say(2, 3, 4)) && !E.psgRight(f, 'warn', say(2, 3, 3)))
  assert(E.psgRight(f, 'keep', say(2, 3, null)) && !E.psgRight(f, 'keep', say(3, 3, null)))
  assert.equal(E.psgPay('clear', 'harvest', 3, 1), 40)
  assert.equal(E.psgPay('clear', 'harvest', 4, 2), 40)
  assert.equal(E.psgPay('clear', 'harvest', 4, 1), 36)
  assert.equal(E.psgPay('clear', 'harvest', 9, 1), 20)
  Object.keys(E.PSG_KINDS).forEach(k => assert(E.psgPay(k, 'harvest', 3, 1) * E.PSG.share.keep * 60 / E.PSG_KINDS[k].min <= 400))
  assert.equal(E.psgNext({ clear: 2, rock: 2, worm: 2, twins: 2 }, () => 0.3), 'trout')
  assert(E.psgNext({ clear: 2, rock: 2, worm: 2, twins: 2, trout: 2 }, () => 0))
})

// ---------- the game ----------
// helpers of other scripts, taken from them
const pick = (file, names, consts) => {
  const code = read(file).replace(/\r/g, '')
  return consts.map(n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] })
    .concat(names.map(n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] })).join('\n')
}
const HELPERS = [pick('dune_ops.js', ['opsWhere', 'opsHandsOff'], ['opsCmd', 'opsLoaded', 'opsHigh', 'opsFar', 'OPS_HANDS']), pick('dune_crossing.js', ['crsFree', 'crsTowns'], ['CRS_AIR', 'CRS_CLEAR']),
  pick('dune_survival.js', ['tellArrakis'], ['SAND']),
  "const OPS_ARRAKIS = 'dune:arrakis', OPS_GIEDI = 'dune:giedi_prime'",
  'const opsBlockId = (s, dim, x, y, z) => { const id = String(s.getLevel(dim).getBlock(x, y, z).id); return id == "minecraft:air" && y < 64 ? String(PSG_TEST.ground) : id }'].join('\n')

const extra = w => ({
  Date: { now: () => w.tick * 50 + w.test.skip }, PSG_TEST: w.test, console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.test.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => [] }) },
  wormSand: (l, x, z) => w.test.ground != 'minecraft:sand' ? null : w.test.relief ? w.test.relief(x, z) : GROUND, onSand: () => w.test.ground == 'minecraft:sand',
  callWorm: (p, kind) => { w.worms.push(p.username) }, planTeam: p => p.team || [p.uuid], routesPay: (p, n) => { p.paid = (p.paid || 0) + n; p.pays = (p.pays || 0) + 1 }
})
function commands(game) {
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(fn) { this.run = fn; return this }, requires(r) { this.need = r; return this } })
  let root = null
  game.api.fire('ServerEvents.commandRegistry', { commands: { literal: node }, register: n => { root = n } })
  return root
}
// true when the command exists and may be used by this player
function say(game, p, text) {
  let at = game.root
  for (const word of text ? text.split(' ') : []) {
    at = at.kids.find(k => k.name == word)
    if (!at || at.need && !at.need({ hasPermission: () => !!p.op })) return false
  }
  if (!at.run) return false
  at.run({ source: { player: p } })
  seconds(game.w, game.api, 1)
  return true
}
function up(game) {
  game.api = boot(game.w, FILES, NAMES, extra(game.w))
  vm.runInContext(HELPERS, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  game.P.forEach(p => { p.server = game.s })
  game.root = commands(game)
}
function start(seed, names) {
  const w = makeWorld(seed)
  w.test = { ground: 'minecraft:sand', claim: () => false, skip: 0 }
  w.worms = []
  const game = { w, P: names.map((n, i) => player(w, n, 100.5 + i * 2, 200.5)) }
  game.P.forEach(p => {
    p.server = null
    Object.defineProperty(p, 'block', { get: () => ({ pos: {} }) })
    if (names.length > 1) p.team = names.map(n => 'id-' + n)
  })
  up(game)
  return game
}
const data = game => JSON.parse(game.w.data.dune_presage || '{"runs":[],"done":{},"owed":{},"trash":[]}')
const runOf = game => data(game).runs[0]
const clean = (game, what) => assert.deepEqual(game.w.bad, [], what)
const blocks = game => Object.keys(game.w.blocks).filter(k => game.w.blocks[k].id != 'minecraft:chest')
const stand = (run, p, at) => { p.x = run.x0 + 3 * at[0] + 1.5; p.z = run.z0 + 3 * at[1] + 1.5 }
const plant = (game, p, at) => { stand(runOf(game), p, at); say(game, p, 'plant') }
// three rods where they tell the most
function probe(game, p) {
  const spots = game.g.psgSolve(runOf(game).f)
  spots.forEach(at => plant(game, p, at))
  return spots
}
function word(game, p, way, f, hour) {
  const run = runOf(game)
  stand(run, p, [f.x, f.y])
  assert(say(game, p, 'here'))
  if (way != 'keep') assert(say(game, p, 'hour ' + (hour === undefined ? 14 - f.swell : hour)))
  assert(say(game, p, 'send ' + way))
}
const open = (seed, names, kind) => {
  const game = start(seed, names)
  game.P[0].op = true
  assert(say(game, game.P[0], 'test ' + kind), kind)
  assert(runOf(game), kind)
  return game
}

test('each kind, read and announced: the right card, the right pay, the ground given back', () => {
  Object.keys(E.PSG_KINDS).forEach((kind, i) => {
    const game = open(11 + i, ['ann'], kind), p = game.P[0], run = runOf(game), f = run.f
    assert.equal(run.f.kind, kind)
    assert(p.told.indexOf('psg.rule.' + kind) >= 0)
    const dressed = blocks(game).length
    assert.equal(dressed, 8 + (kind == 'rock' ? 9 : kind == 'worm' ? 2 : 0), kind)
    const spots = probe(game, p)
    assert.equal(blocks(game).length, dressed + 3)
    assert.deepEqual(runOf(game).log, logOf(f, spots))
    assert.deepEqual(game.g.psgFits(f, runOf(game).log), [[f.x, f.y, f.swell]])
    word(game, p, 'harvest', f)
    assert.equal(data(game).runs.length, 0)
    assert.equal(p.paid, E.PSG_KINDS[kind].min * E.PSG.rate, kind)
    assert.equal(p.pays, 1)
    assert.equal(blocks(game).length, 0, kind)
    seconds(game.w, game.api, 40)
    say(game, p, 'send harvest')
    assert.equal(p.pays, 1, 'paid once')
    clean(game, kind)
  })
})
test('rods: nine squares, three standing, nine plantings, the worm from the sixth, readings kept', () => {
  const game = open(3, ['ann'], 'clear'), p = game.P[0]
  plant(game, p, [0, 0]); plant(game, p, [1, 0]); plant(game, p, [2, 0]); plant(game, p, [3, 0])
  assert.equal(runOf(game).rods.length, 3)
  assert(p.told.indexOf('psg.no.rods') >= 0)
  plant(game, p, [0, 0])
  assert(p.told.indexOf('psg.no.rod_here') >= 0)
  for (let n = 3; n < 12; n++) {
    stand(runOf(game), p, runOf(game).rods[0])
    say(game, p, 'lift')
    plant(game, p, [n % 9, 1 + Math.floor(n / 9)])
  }
  const run = runOf(game)
  assert.equal(run.plants, 9)
  assert.equal(run.log.length, 9)
  assert.equal(game.w.worms.length, 4)
  assert(p.told.indexOf('psg.no.spent') >= 0 && p.told.indexOf('psg.extra') >= 0)
  assert.equal(blocks(game).length, 8 + run.rods.length)
  p.x = run.x0 - 5
  say(game, p, 'plant')
  assert(p.told.indexOf('psg.no.off') >= 0)
  word(game, p, 'harvest', run.f)
  assert.equal(p.paid, E.psgPay('clear', 'harvest', 9, 1))
  clean(game)
})
test('the ridge holds no rod', () => {
  const game = open(5, ['ann'], 'rock'), p = game.P[0]
  plant(game, p, [0, runOf(game).f.row])
  assert.equal(runOf(game).plants, 0)
  assert(p.told.indexOf('psg.no.ridge') >= 0)
  clean(game)
})
test('a wrong word: no pay, the field lost, the worm, nothing left', () => {
  ['harvest', 'warn', 'keep'].forEach(way => {
    const game = open(17, ['ann'], 'twins'), p = game.P[0], f = runOf(game).f
    probe(game, p)
    word(game, p, way, { x: 8 - f.x, y: 8 - f.y, swell: f.swell })
    assert(!p.paid && data(game).runs.length == 0 && !data(game).done['id-ann'])
    assert.deepEqual(game.w.worms, ['ann'])
    assert(p.told.indexOf('psg.blow.wrong') >= 0)
    assert.equal(blocks(game).length, 0)
    clean(game, way)
  })
})
test('the hour: exact for a harvest, within one for a warning', () => {
  const wrong = open(19, ['ann'], 'clear'), f = runOf(wrong).f, near = 14 - f.swell + (f.swell > 8 ? 1 : -1)
  word(wrong, wrong.P[0], 'harvest', f, near)
  assert(!wrong.P[0].paid)
  const game = open(19, ['ann'], 'clear'), p = game.P[0], g = runOf(game).f
  word(game, p, 'warn', g, 14 - g.swell + (g.swell > 8 ? 1 : -1))
  assert.equal(p.paid, E.psgPay('clear', 'warn', 0, 1))
  assert.equal(p.rep, E.PSG.rep)
  assert(game.w.said.length == 0)
  clean(game)
})
test('together: one field, shared rods, each paid; kept to oneself, only the one who says it', () => {
  const game = open(23, ['ann', 'bob'], 'worm'), [a, b] = game.P
  assert.equal(data(game).runs.length, 1)
  assert.equal(runOf(game).m.length, 2)
  const spots = game.g.psgSolve(runOf(game).f)
  plant(game, a, spots[0]); plant(game, b, spots[1]); plant(game, b, spots[2])
  assert(a.told.filter(k => k == 'psg.line').length >= 3 && b.told.filter(k => k == 'psg.line').length >= 3)
  word(game, a, 'harvest', runOf(game).f)
  assert.equal(a.paid, 60)
  assert.equal(b.paid, 60)
  clean(game)
  const kept = open(29, ['ann', 'bob'], 'trout')
  word(kept, kept.P[0], 'keep', runOf(kept).f)
  assert.equal(kept.P[0].paid, E.psgPay('trout', 'keep', 0, 2))
  assert(!kept.P[1].paid)
  assert.deepEqual(kept.w.worms, ['ann'])
  clean(kept)
})
test('two fields of one kind pay, no more', () => {
  const game = start(31, ['ann']), p = game.P[0]
  p.op = true
  for (let n = 0; n < 4; n++) {
    p.x = 100.5; p.z = 200.5
    say(game, p, 'test clear')
    word(game, p, 'harvest', runOf(game).f)
  }
  assert.equal(p.pays, 2)
  assert.equal(data(game).done['id-ann'].clear, 2)
  clean(game)
})
test('a restart in the middle: same mass, same readings, same end', () => {
  const game = open(37, ['ann'], 'rock'), p = game.P[0], f = runOf(game).f, spots = game.g.psgSolve(f)
  plant(game, p, spots[0])
  up(game)
  plant(game, p, spots[1]); plant(game, p, spots[2])
  assert.deepEqual(runOf(game).f, f)
  assert.deepEqual(runOf(game).log, logOf(f, spots))
  up(game)
  word(game, p, 'harvest', f)
  assert.equal(p.paid, 60)
  assert.equal(blocks(game).length, 0)
  clean(game)
})
test('gone from the game, gone far, dead: the field waits, and pays the living only once', () => {
  const game = open(41, ['ann', 'bob'], 'clear'), [a, b] = game.P
  game.w.players = [a]
  seconds(game.w, game.api, 30)
  game.w.players = [a, b]
  assert.equal(data(game).runs.length, 1)
  b.alive = false
  word(game, a, 'harvest', runOf(game).f)
  assert.equal(a.paid, 40)
  assert(!b.paid, 'the dead were not there')
  clean(game)
  const late = open(43, ['ann'], 'clear'), p = late.P[0], f = runOf(late).f
  stand(runOf(late), p, [f.x, f.y])
  say(late, p, 'here'); say(late, p, 'hour ' + (14 - f.swell))
  p.alive = false
  say(late, p, 'send harvest')
  assert.equal(data(late).runs.length, 1, 'the dead say nothing')
  p.alive = true
  p.x += 1000
  say(late, p, 'send harvest')
  assert.equal(data(late).runs.length, 1, 'nor do those far away')
  clean(late)
})
test('what is owed waits for the living', () => {
  const game = start(47, ['ann']), p = game.P[0]
  game.w.data.dune_presage = JSON.stringify({ runs: [], done: {}, owed: { 'id-ann': 30 }, trash: [], num: 0 })
  p.alive = false
  seconds(game.w, game.api, 30)
  assert(!p.paid)
  p.alive = true
  seconds(game.w, game.api, 30)
  assert.equal(p.paid, 30)
  seconds(game.w, game.api, 30)
  assert.equal(p.pays, 1)
  clean(game)
})
test('nothing of a player is built over or taken away', () => {
  const game = start(53, ['ann']), p = game.P[0]
  p.op = true
  const corner = (100 - 13 - 1) + ',' + GROUND + ',' + (200 - 13 - 1)
  game.w.blocks[corner] = { id: 'minecraft:chest' }
  say(game, p, 'test clear')
  assert.equal(game.w.blocks[corner].id, 'minecraft:chest')
  const run = runOf(game), at = [run.x0 + 1, GROUND, run.z0 + 1]
  game.w.blocks[at.join(',')] = { id: 'minecraft:chest' }
  plant(game, p, [0, 0])
  assert.equal(runOf(game).plants, 0)
  assert.equal(game.w.blocks[at.join(',')].id, 'minecraft:chest')
  plant(game, p, [1, 1])
  const rod = [run.x0 + 4, GROUND, run.z0 + 4]
  let held = false
  game.api.fire('BlockEvents.broken', { server: game.s, player: p, block: { x: rod[0], y: rod[1], z: rod[2], level: p.level }, cancel: () => { held = true } })
  assert(held, 'our rod is not broken by hand')
  held = false
  game.api.fire('BlockEvents.broken', { server: game.s, player: p, block: { x: at[0], y: at[1], z: at[2], level: p.level }, cancel: () => { held = true } })
  assert(!held, 'a block of a player is theirs')
  // the rod is blown away and something of a player stands there now
  game.w.blocks[rod.join(',')] = { id: 'minecraft:chest' }
  word(game, p, 'harvest', runOf(game).f)
  assert.equal(game.w.blocks[rod.join(',')].id, 'minecraft:chest')
  assert.equal(game.w.blocks[corner].id, 'minecraft:chest')
  assert.equal(blocks(game).length, 0)
  clean(game)
})
test('ground far away is cleaned later, even after a restart', () => {
  const game = open(59, ['ann'], 'worm'), p = game.P[0]
  p.x += 3000
  say(game, p, 'drop sure')
  assert.equal(data(game).runs.length, 0)
  assert(blocks(game).length > 0 && data(game).trash.length > 0)
  up(game)
  seconds(game.w, game.api, 3)
  p.x -= 3000
  seconds(game.w, game.api, 3)
  assert.equal(blocks(game).length, 0)
  assert.equal(data(game).trash.length, 0)
  clean(game)
})
test('given up only when sure; a field nobody comes back to for a week ends', () => {
  const game = open(61, ['ann'], 'clear'), p = game.P[0]
  say(game, p, 'drop')
  assert.equal(data(game).runs.length, 1)
  p.x += 3000
  seconds(game.w, game.api, 5)
  assert.equal(data(game).runs.length, 1)
  game.w.test.skip = 8 * 86400000
  seconds(game.w, game.api, 3)
  assert.equal(data(game).runs.length, 0)
  p.x -= 3000
  seconds(game.w, game.api, 3)
  assert.equal(blocks(game).length, 0)
  clean(game)
})
test('one broken field does not stop the others', () => {
  const game = start(67, ['ann', 'bob']), [a, b] = game.P
  delete a.team; delete b.team
  a.op = b.op = true
  say(game, a, 'test clear')
  b.x = 400.5
  say(game, b, 'test worm')
  assert.equal(data(game).runs.length, 2)
  const st = data(game)
  st.runs[0].m = null
  game.w.data.dune_presage = JSON.stringify(st)
  seconds(game.w, game.api, 5)
  assert(game.w.bad.length == 1, 'logged once: ' + game.w.bad)
  assert(game.w.commands > 0)
})
test('the field is the nearest good sand: flat before rolling, never broken, and the player is told where', () => {
  const at = relief => {
    const game = start(72, ['ann']), a = game.P[0]
    game.w.test.relief = (x, z) => relief(x - Math.floor(a.x), z - Math.floor(a.z))
    say(game, a, 'go')
    const f = data(game).runs[0]
    return { a, d: f ? [f.x0 + 13 - Math.floor(a.x), f.z0 + 13 - Math.floor(a.z)] : null }
  }
  const under = at(() => GROUND)
  assert.deepEqual(under.d, [0, 0])
  assert(under.a.told.indexOf('psg.no.off') < 0)
  // a cliff to the west: the field moves off it
  const beside = at(x => x < -4 ? null : GROUND)
  assert.deepEqual(beside.d, [9, 0])
  const far = at(x => x < 10 ? null : GROUND)
  assert.deepEqual(far.d, [27, 0])
  assert(far.a.told.indexOf('psg.no.off') >= 0, 'told where it is')
  // rolling ground underfoot, flat ground to the east
  assert.deepEqual(at(x => x < 10 ? GROUND + (x & 1) * 12 : GROUND).d, [27, 0])
  assert.deepEqual(at(x => GROUND + (x & 1) * 12).d, [0, 0], 'rolling ground will do when there is no other')
  const broken = at(x => GROUND + (x & 1) * 15)
  assert(!broken.d && broken.a.told.indexOf('psg.no.steep') >= 0)
})
test('no field on rock, on claimed ground or over another; the test words are for operators', () => {
  const game = start(71, ['ann', 'bob']), [a, b] = game.P
  delete a.team; delete b.team
  assert(!say(game, a, 'test clear') && !say(game, a, 'reveal') && !say(game, a, 'reset'))
  game.w.test.ground = 'minecraft:stone'
  say(game, a, 'go')
  assert(a.told.indexOf('psg.no.sand') >= 0)
  game.w.test.ground = 'minecraft:sand'
  game.w.test.claim = () => true
  say(game, a, 'go')
  assert(a.told.indexOf('psg.no.town') >= 0)
  game.w.test.claim = () => false
  say(game, a, 'go')
  const f = data(game).runs[0]
  game.w.test.relief = (x, z) => Math.abs(x - f.x0 - 13) < 20 && Math.abs(z - f.z0 - 13) < 20 ? GROUND : null
  say(game, b, 'go')
  assert(b.told.indexOf('psg.no.taken') >= 0)
  delete game.w.test.relief
  assert.equal(data(game).runs.length, 1)
  say(game, a, '')
  say(game, b, '')
  game.g.psgCounter(game.s, b)
  a.op = true
  say(game, a, 'reveal')
  say(game, a, 'reset')
  assert.equal(data(game).runs.length, 0)
  assert.equal(blocks(game).length, 0)
  clean(game)
})
test('the card never says where the mass is', () => {
  const game = open(73, ['ann'], 'twins'), p = game.P[0]
  probe(game, p)
  p.told = []
  say(game, p, '')
  assert(p.told.indexOf('psg.reveal') < 0)
})

console.log('presage: ' + done + ' tests passed')
