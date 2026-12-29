// The arbiter of the change (dune_arbiter_engine.js, dune_arbiter.js): every draw of the three affairs has one answer
// which what stands on the ground and what is read and heard point to, and on the false server of tools/fake_game.js:
// the field, the clues as a player gets them, the ruling, what follows from it, and everything that can cut it short.
const assert = require('assert'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, restart, read, GROUND } = require('./fake_game')
const FILES = ['dune_facing.js', 'dune_arbiter_engine.js', 'dune_arbiter.js']
const NAMES = ['ARB', 'ARB_KINDS', 'arbGame', 'arbSeeds', 'arbDraw', 'arbOptions', 'arbAnswer', 'arbLayout', 'arbTexts', 'arbSolve', 'arbPayout', 'arbCounter']
const PURE = ['ARB', 'ARB_KINDS', 'ARB_PAIRS', 'ARB_THINGS', 'arbAll', 'arbSeeds', 'arbDraw', 'arbOptions', 'arbAnswer', 'arbLayout', 'arbTexts', 'arbSolve', 'arbPayout', 'arbBriber']
const E = new Function(read(FILES[1]) + ';return { ' + PURE.join(', ') + ' }')()

let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }

// ---------- the rules ----------
const solve = (kind, z) => E.arbSolve(kind, E.arbLayout(kind, z), E.arbTexts(kind, z))
test('every draw of every affair: the clues point to one ruling, the true one, and it is offered', () => {
  E.ARB_KINDS.forEach(kind => {
    E.arbAll(kind).forEach(z => {
      const options = E.arbOptions(kind, z)
      assert.deepEqual(solve(kind, z), [E.arbAnswer(kind, z)], kind + ' ' + JSON.stringify(z))
      assert(options.indexOf(E.arbAnswer(kind, z)) >= 0 && new Set(options).size == options.length)
      assert.equal(options.length, kind == 'kanly' ? 3 : 5)
    })
    // a draw is any puzzle, between any two Houses, with any offer
    for (let n = 0; n < E.arbSeeds(kind); n += 7) {
      const d = E.arbDraw(kind, n)
      assert(d.z && d.pair.length == 2 && E.arbOptions(kind, d.z)[d.ask] !== undefined, kind + ' ' + n)
    }
  })
})
test('the answer changes from one game to the next, and no habit finds it', () => {
  E.ARB_KINDS.forEach(kind => {
    const all = E.arbAll(kind), share = {}
    all.forEach(z => { const a = E.arbAnswer(kind, z); share[a] = (share[a] || 0) + 1 })
    assert(Object.keys(share).length >= 3, kind)
    Object.values(share).forEach(n => assert(n / all.length < 0.45, kind + ' ' + JSON.stringify(share)))
  })
  const right = (kind, guess) => E.arbAll(kind).filter(z => guess(z) == E.arbAnswer(kind, z)).length / E.arbAll(kind).length
  assert(right('bounds', z => z.s) < 0.3)          // trusting the dressed stones
  assert(right('bounds', z => z.o) == 0 && right('bounds', z => z.f) == 0)
  assert(right('water', z => z.L - z.c[0] - z.c[1] - z.c[2] + z.h / 2) == 0)   // trusting the register
  assert(right('water', z => z.L - (z.c[0] + z.c[1] + z.c[2] - z.c[z.b])) < 0.4)   // counting the half jars as full
  // one witness alone never decides: whomever they clear, any of the three may be guilty (the liar clears the guilty)
  for (let i = 0; i < 3; i++) for (let x = 0; x < 3; x++) {
    const guilty = E.arbAll('kanly').filter(z => E.arbTexts('kanly', z)['w' + i][0][1].party == x).map(z => z.c)
    assert.equal(new Set(guilty).size, 3)
  }
})
test('the field: nothing on top of anything, all inside it, every person dressed', () => {
  E.ARB_KINDS.forEach(kind => E.arbAll(kind).forEach(z => {
    const layout = E.arbLayout(kind, z)
    assert.equal(new Set(layout.map(a => a.dx + ',' + a.dz)).size, layout.length, kind)
    layout.forEach(a => {
      assert(a.dx >= 0 && a.dx < E.ARB.wide && a.dz >= 0 && a.dz <= E.ARB.deep)
      if (a.role) assert(/^(fremen|contrebande)\/(citizen|builder|courier)$/.test(a.look))
    })
  }))
})
test('pay and standing', () => {
  const d = E.arbDraw('bounds', 0), truth = E.arbAnswer('bounds', d.z), options = E.arbOptions('bounds', d.z)
  const offer = options[d.ask], other = options.find(v => v != truth && v != offer)
  const good = E.arbPayout(d, truth), bad = E.arbPayout(d, other)
  assert(good.right && good.solari == 60 + (good.bribed ? 80 : 0) && good.reps[d.pair[0]] == 3 && good.reps[d.pair[1]] == 3)
  assert(!bad.right && bad.solari == 20 && bad.reps[bad.favoured] == 4 && bad.reps[bad.wronged] == -6)
  assert.equal(bad.favoured, d.pair[other > truth ? 0 : 1])
  if (offer != truth) {
    const sold = E.arbPayout(d, offer)
    assert(sold.bribed && sold.solari == 100 && sold.reps[sold.wronged] == -9 && sold.favoured == d.pair[E.arbBriber(d)])
  }
})

// ---------- the game ----------
// helpers of other scripts, taken from them
const pick = (file, names, consts) => {
  const code = read(file).replace(/\r/g, '')
  return consts.map(n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] })
    .concat(names.map(n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] })).join('\n')
}
const HELPERS = [pick('dune_ops.js', ['opsWhere', 'opsHandsOff'], ['opsCmd', 'opsLoaded', 'opsHigh', 'opsFar', 'OPS_HANDS']), pick('dune_crossing.js', ['crsFree', 'crsTowns'], ['CRS_AIR', 'CRS_CLEAR']),
  pick('dune_survival.js', ['tellArrakis'], ['SAND']), pick('dune_voyages.js', [], ['DV_MONEY']),
  "const OPS_ARRAKIS = 'dune:arrakis', OPS_GIEDI = 'dune:giedi_prime'",
  'const opsBlockId = (s, dim, x, y, z) => { const id = String(s.getLevel(dim).getBlock(x, y, z).id); return id == "minecraft:air" && y < 64 ? "minecraft:sand" : id }'].join('\n')
Entity.prototype.setYRot = function (y) { this.yaw = y }

const extra = w => ({
  Date: { now: () => w.tick * 50 + w.test.skip }, console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.test.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => [] }) },
  wormSand: (l, x, z) => w.test.ground != 'sand' ? null : GROUND, onSand: () => w.test.ground == 'sand',
  planTeam: p => p.team || [p.uuid], routesPay: (p, n) => { p.paid = (p.paid || 0) + n },
  addRep: (p, n, why, house) => { p.reps[house] = (p.reps[house] || 0) + n }
})
function commands(game) {
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(fn) { this.run = fn; return this }, requires(r) { this.need = r; return this } })
  let root = null
  game.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: name => Object.assign(node(name), { any: true }) },
    arguments: { INTEGER: { create: () => 0, getResult: (c, n) => c.args[n] } }, register: n => { root = n } })
  return root
}
// true when the command exists and may be used by this player
function say(game, p, text) {
  let at = game.root
  const args = {}
  for (const word of text ? text.split(' ') : []) {
    at = at.kids.find(k => !k.any && k.name == word) || at.kids.find(k => k.any)
    if (!at || at.need && !at.need({ hasPermission: () => !!p.op })) return false
    if (at.any) args[at.name] = Number(word)
  }
  if (!at.run) return false
  at.run({ source: { player: p }, args })
  seconds(game.w, game.api, 1)
  return true
}
function wire(game) {
  vm.runInContext(HELPERS, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  game.P.forEach(p => { p.server = game.s })
  // the states of the blocks, which the false server drops
  const run = game.s.runCommandSilent
  game.s.runCommandSilent = text => {
    const m = /setblock (\S+) (\S+) (\S+) [^\s[{]+(\[[^\]]*\])?/.exec(text), k = m && m[1] + ',' + m[2] + ',' + m[3], had = m && game.w.blocks[k]
    run(text)
    if (m && !(had && / keep$/.test(text)) && game.w.blocks[k]) game.w.states[k] = m[4] || ''
  }
  game.root = commands(game)
}
function start(seed, names) {
  const w = makeWorld(seed)
  w.test = { ground: 'sand', claim: () => false, skip: 0 }
  w.states = {}
  const game = { w, P: names.map((n, i) => player(w, n, 100.5 + i * 2, 200.5)) }
  game.P.forEach(p => {
    p.server = null
    p.reps = {}
    p.msgs = []
    p.tell = t => { p.msgs.push(t); p.told.push(t.key) }
    p.items['dune:solari'] = 100
    if (names.length > 1) p.team = names.map(n => 'id-' + n)
  })
  game.api = boot(w, FILES, NAMES, extra(w))
  wire(game)
  return game
}
function reboot(game) {
  game.api = restart(game.w, FILES, NAMES, extra(game.w))
  wire(game)
}
const data = game => Object.assign({ runs: [], done: {}, owed: {}, roll: [], trash: [] }, JSON.parse(game.w.data.dune_arbiter || '{}'))
const runOf = game => data(game).runs[0]
const clean = (game, what) => assert.deepEqual(game.w.bad, [], what)
const field = game => Object.keys(game.w.blocks)
const npcs = game => game.w.entities.filter(e => e.tags.contains('arb_npc'))
const heard = (p, fn) => { const from = p.msgs.length; fn(); return p.msgs.slice(from) }
const block = (game, k) => {
  const [x, y, z] = k.split(',').map(Number), id = game.w.blocks[k].id, state = game.w.states[k] || ''
  return { id, x, y, z, level: { dimension: { toString: () => 'dune:arrakis' } }, properties: { level: (/level=(\d)/.exec(state) || [])[1] } }
}
const click = (game, p, b) => { let cancelled = false; game.api.fire('BlockEvents.rightClicked', { server: game.s, player: p, block: b, hand: 'MAIN_HAND', cancel: () => { cancelled = true } }); return cancelled }
const talk = (game, p, en) => game.api.fire('ItemEvents.entityInteracted', { server: game.s, player: p, target: en, hand: 'MAIN_HAND', cancel() {} })
// what a player learns by walking the field: the blocks standing, the register clicked, each person spoken to.
// Nothing comes from the saved draw: only from the world and from what is said
function inquire(game, p, kind, x0, z0) {
  const layout = [], texts = {}
  const value = a => a && a.component ? { party: a.key == 'arb.brigands' ? 2 : game.parties.indexOf(a.key.slice(10)) } : Number(a)
  const lines = list => list.map(t => [t.key].concat(t.args.map(value)))
  const banners = field(game).filter(k => /_banner$/.test(game.w.blocks[k].id)).sort((a, b) => Number(a.split(',')[0]) - Number(b.split(',')[0]))
  const colour = { green: 'atreides', red: 'harkonnen', yellow: 'corrino' }
  game.parties = banners.map(k => colour[game.w.blocks[k].id.slice(10, -7)])
  field(game).forEach(k => {
    const b = block(game, k)
    layout.push({ dx: b.x - x0, dz: b.z - z0, id: b.id, state: game.w.states[k] || '' })
    if (b.id == 'minecraft:lectern') { const got = heard(p, () => click(game, p, b)); assert.equal(got[0].key, 'arb.read'); texts.lectern = lines(got.slice(1)) }
  })
  npcs(game).forEach(en => {
    const got = heard(p, () => talk(game, p, en))
    texts[got[0].key.slice(8)] = lines(got.slice(1))
  })
  return E.arbSolve(kind, layout, texts)
}
const stand = (run, p) => { p.x = run.x0 + 10.5; p.z = run.z0 + 8.5 }
// opens the affair of a draw and returns what the run is and which button is which
function open(game, p, kind, n) {
  p.op = true
  assert(say(game, p, 'test ' + kind + ' ' + n))
  p.op = false
  const run = runOf(game)
  assert(run, 'no run: ' + p.told.join(' '))
  stand(run, p)
  const d = E.arbDraw(kind, run.n), options = E.arbOptions(kind, d.z), truth = E.arbAnswer(kind, d.z)
  return { run, d, truth: options.indexOf(truth), offer: d.ask, other: options.findIndex((v, i) => v != truth && i != d.ask) }
}

test('the way in: the button of the counter, a command for all, and the operators only for the draws', () => {
  const game = start(1, ['ann'])
  const p = game.P[0]
  game.g.arbCounter(game.s, p)
  assert.equal(game.w.rows.pop().clickEvent.value, '/dune_arbiter')
  assert(say(game, p, ''))
  assert(p.told.indexOf('arb.intro') >= 0)
  assert(!say(game, p, 'test bounds 3') && !say(game, p, 'reveal') && !say(game, p, 'reset'))
  clean(game)
})
E.ARB_KINDS.forEach((kind, at) => {
  test(kind + ': what stands and what is said lead to the truth, over many draws', () => {
    for (let t = 0; t < 40; t++) {
      const game = start(3 + t, ['ann']), p = game.P[0]
      const n = Math.floor(game.w.random() * E.arbSeeds(kind))
      const o = open(game, p, kind, n)
      assert.equal(o.run.n, n)
      assert.equal(npcs(game).length, E.arbLayout(kind, o.d.z).filter(a => a.role).length)
      assert.deepEqual(inquire(game, p, kind, o.run.x0, o.run.z0), [E.arbAnswer(kind, o.d.z)], kind + ' ' + n)
      clean(game, kind + ' ' + n)
    }
  })
  test(kind + ': the true ruling is paid once, standing rises with both Houses, the ground is given back', () => {
    const game = start(20 + at, ['ann']), p = game.P[0]
    const o = open(game, p, kind, 11)
    assert(say(game, p, 'verdict ' + o.truth))
    assert.equal(p.paid, undefined)                 // asked to confirm first
    assert(runOf(game))
    say(game, p, 'verdict ' + o.truth + ' sure')
    const bribe = o.offer == o.truth ? 80 : 0
    assert.equal(p.paid, 60 + bribe)
    assert.deepEqual(o.d.pair.map(h => p.reps[h]), [3, 3])
    assert.deepEqual([field(game), npcs(game), data(game).runs, data(game).trash], [[], [], [], []])
    assert(p.told.indexOf('arb.verdict.right') >= 0)
    // again, after a restart, and by playing the same affair once more: nothing
    say(game, p, 'verdict ' + o.truth + ' sure')
    reboot(game)
    say(game, p, 'verdict ' + o.truth + ' sure')
    const again = open(game, p, kind, 11)
    say(game, p, 'verdict ' + again.truth + ' sure')
    assert.equal(p.paid, 60 + bribe)
    assert.deepEqual(o.d.pair.map(h => p.reps[h]), [3, 3])
    assert.equal(data(game).roll.length, 1)
    assert(p.told.indexOf('arb.unpaid') >= 0)
    say(game, p, 'roll')
    assert(p.told.indexOf('arb.roll.line') >= 0)
    clean(game)
  })
})
test('a wrong ruling and a sold one move standing, and close nothing', () => {
  const game = start(40, ['ann']), p = game.P[0]
  let n = 0
  while (E.arbOptions('water', E.arbDraw('water', n).z)[E.arbDraw('water', n).ask] == E.arbAnswer('water', E.arbDraw('water', n).z)) n++
  const o = open(game, p, 'water', n)
  say(game, p, 'verdict ' + o.offer + ' sure')
  const res = E.arbPayout(o.d, E.arbOptions('water', o.d.z)[o.offer])
  assert.equal(p.paid, 100)
  assert.equal(p.reps[res.favoured], 4)
  assert.equal(p.reps[res.wronged], -9)
  assert(p.told.indexOf('arb.verdict.wrong') >= 0 && p.told.indexOf('arb.verdict.bribe') >= 0)
  // the story goes on: the next affair is offered
  say(game, p, 'go')
  assert.equal(runOf(game).kind, 'bounds')
  clean(game)
})
test('the three affairs follow one another', () => {
  const game = start(41, ['ann']), p = game.P[0], seen = []
  for (let k = 0; k < 3; k++) {
    say(game, p, 'go')
    const run = runOf(game)
    stand(run, p)
    seen.push(run.kind)
    say(game, p, 'verdict 0 sure')
  }
  assert.deepEqual(seen, E.ARB_KINDS)
  say(game, p, 'go')
  assert(runOf(game))
  clean(game)
})
test('two of one team: one rules, both are paid, the offer goes to the arbiter alone', () => {
  const game = start(50, ['ann', 'bob']), [a, b] = game.P
  const o = open(game, a, 'bounds', 7)
  assert.deepEqual(runOf(game).m, ['id-ann', 'id-bob'])
  say(game, b, 'verdict ' + o.offer + ' sure')
  assert(b.told.indexOf('arb.no.judge') >= 0 && runOf(game))
  say(game, a, 'verdict ' + o.offer + ' sure')
  const bribed = o.offer == o.truth ? 60 + 80 : 100
  assert.equal(a.paid, bribed)
  assert.equal(b.paid, bribed - 80)
  assert.deepEqual(a.reps, b.reps)
  clean(game)
})
test('a member who is away or dead is not paid and may still rule later; what is owed waits for the living', () => {
  const game = start(51, ['ann', 'bob']), [a, b] = game.P
  const o = open(game, a, 'kanly', 5)
  b.x += 500
  say(game, a, 'verdict ' + o.truth + ' sure')
  assert.equal(b.paid, undefined)
  assert(!data(game).done['id-bob'])
  // owed to one who died between the ruling and the pay
  const st = data(game)
  st.owed['id-bob'] = { solari: 33, reps: { corrino: 2 } }
  game.w.data.dune_arbiter = JSON.stringify(st)
  b.alive = false
  seconds(game.w, game.api, 3)
  assert.equal(b.paid, undefined)
  reboot(game)
  b.alive = true
  seconds(game.w, game.api, 3)
  assert.deepEqual([b.paid, b.reps.corrino], [33, 2])
  seconds(game.w, game.api, 3)
  assert.equal(b.paid, 33)
  clean(game)
})
test('one comes in later, one leaves, the arbiter gives the affair up', () => {
  const game = start(52, ['ann', 'bob']), [a, b] = game.P
  b.x += 500
  open(game, a, 'water', 9)
  assert.deepEqual(runOf(game).m, ['id-ann'])
  stand(runOf(game), b)
  say(game, b, 'go')
  assert.deepEqual(runOf(game).m, ['id-ann', 'id-bob'])
  say(game, b, 'drop sure')
  assert.deepEqual(runOf(game).m, ['id-ann'])
  say(game, a, 'drop')
  assert(runOf(game))
  say(game, a, 'drop sure')
  assert.deepEqual([data(game).runs, field(game), npcs(game)], [[], [], []])
  clean(game)
})
test('clues cannot be lost: broken is refused, emptied or blown away comes back', () => {
  const game = start(60, ['ann']), p = game.P[0]
  const o = open(game, p, 'water', 4)
  const jar = field(game).find(k => game.w.blocks[k].id == 'minecraft:water_cauldron')
  let cancelled = false
  game.api.fire('BlockEvents.broken', { server: game.s, player: p, block: block(game, jar), cancel: () => { cancelled = true } })
  assert(cancelled)
  game.w.blocks[jar] = { id: 'minecraft:cauldron' }
  const lectern = field(game).find(k => game.w.blocks[k].id == 'minecraft:lectern')
  delete game.w.blocks[lectern]
  npcs(game)[0].discard()
  seconds(game.w, game.api, 2)
  assert.equal(game.w.blocks[jar].id, 'minecraft:water_cauldron')
  assert.deepEqual(inquire(game, p, 'water', o.run.x0, o.run.z0), [E.arbAnswer('water', o.d.z)])
  assert.equal(npcs(game).length, 1)
  reboot(game)
  seconds(game.w, game.api, 12)
  assert.equal(npcs(game).length, 1)
  assert(click(game, p, block(game, lectern)))
  clean(game)
})
test('an affair left for a week is given up, and taken back when its chunk is there', () => {
  const game = start(61, ['ann']), p = game.P[0]
  const o = open(game, p, 'kanly', 2)
  p.x += 900
  game.w.test.skip = 8 * 86400000
  seconds(game.w, game.api, 3)
  assert.equal(data(game).runs.length, 0)
  assert(data(game).trash.length > 0)
  stand(o.run, p)
  seconds(game.w, game.api, 12)
  assert.deepEqual([data(game).trash, field(game), npcs(game)], [[], [], []])
  clean(game)
})
test('the refusal of the ground says how much sand is needed, in the 11 languages', () => {
  const dir = require('path').join(__dirname, '../server/kubejs/assets/dune/lang')
  const files = require('fs').readdirSync(dir).filter(f => /\.json$/.test(f))
  assert.equal(files.length, 11)
  files.forEach(f => assert(/20\D+20/.test(JSON.parse(require('fs').readFileSync(require('path').join(dir, f), 'utf8'))['dune.arb.no.sand']), f))
})
test('the ground: sand only, not claimed, not over another affair', () => {
  const game = start(62, ['ann', 'bob']), [a, b] = game.P
  a.team = b.team = undefined
  game.w.test.ground = 'rock'
  say(game, a, 'go')
  assert(a.told.indexOf('arb.no.sand') >= 0 && !runOf(game))
  game.w.test.ground = 'sand'
  game.w.base = true
  say(game, a, 'go')
  assert(!runOf(game))
  game.w.base = false
  game.w.test.claim = () => true
  say(game, a, 'go')
  assert(a.told.indexOf('arb.no.town') >= 0 && !runOf(game) && !field(game).length)
  game.w.test.claim = () => false
  say(game, a, 'go')
  say(game, b, 'go')
  const runs = data(game).runs
  assert(runs.length == 1 || Math.hypot(runs[0].x0 - runs[1].x0, runs[0].z0 - runs[1].z0) >= 48)
  clean(game)
})
test('the Truthsayer: paid, once, free for a sister, and right about the witness', () => {
  const game = start(63, ['ann']), p = game.P[0]
  let o = open(game, p, 'kanly', 17)
  const liar = o.d.z.l
  const got = heard(p, () => say(game, p, 'truth ' + liar))
  assert.equal(got[0].key, 'arb.truth.false')
  assert.equal(p.items['dune:solari'], 70)
  say(game, p, 'truth ' + (liar + 1) % 3)
  assert(p.told.indexOf('arb.no.asked') >= 0)
  assert.equal(p.items['dune:solari'], 70)
  say(game, p, 'drop sure')
  p.house = 'bene_gesserit'
  p.items['dune:solari'] = 0
  o = open(game, p, 'kanly', 17)
  assert.equal(heard(p, () => say(game, p, 'truth ' + (liar + 1) % 3))[0].key, 'arb.truth.true')
  say(game, p, 'drop sure')
  p.house = 'atreides'
  open(game, p, 'kanly', 17)
  say(game, p, 'truth 0')
  assert(p.told.indexOf('arb.no.fee') >= 0 && !runOf(game).asked)
  clean(game)
})
test('a stranger is not answered, a ruling from far away is not taken', () => {
  const game = start(64, ['ann', 'bob']), [a, b] = game.P
  a.team = b.team = undefined
  b.x += 500
  const o = open(game, a, 'bounds', 100)
  stand(o.run, b)
  const got = heard(b, () => talk(game, b, npcs(game)[0]))
  assert.deepEqual(got.map(t => t.key), ['arb.no.yours'])
  a.x += 300
  say(game, a, 'verdict ' + o.truth + ' sure')
  assert(a.told.indexOf('arb.no.far') >= 0 && runOf(game))
  say(game, a, 'reveal')
  a.op = true
  say(game, a, 'reveal')
  assert(a.told.indexOf('arb.reveal') >= 0)
  say(game, a, 'reset')
  assert(!runOf(game))
  clean(game)
})
console.log('ok ' + done + ' tests (arbiter)')
