// Non-lethal hand weapons: the rules, and each guard proved by putting its defect back.
// node tools/test_handarms.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const SRC = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_handarms_engine.js'), 'utf8').replace(/\r/g, '')

function load(src) {
  const ctx = vm.createContext({})
  vm.runInContext(src + '\nthis.api = { HNA, hnaTarget, hnaDaze, hnaDazed, hnaWake, hnaBlow, hnaYields, hnaResidual, hnaResidualStep, hnaActive, hnaCounterDose }', ctx)
  return ctx.api
}
const npc = (extra, tags) => Object.assign({ living: true, has: t => (tags || []).includes(t) }, extra || {})
const open = { on: true, pvp: false, serverPvp: true, duel: false }

const CASES = {
  'closed by default does nothing': A => assert.strictEqual(A.hnaTarget(npc(), { on: false }), 'closed'),
  'no effect in a duel': A => assert.strictEqual(A.hnaTarget(npc(), Object.assign({}, open, { duel: true })), 'duel'),
  'player against player needs both switches': A => {
    const t = npc({ player: true })
    assert.strictEqual(A.hnaTarget(t, open), 'pvp')
    assert.strictEqual(A.hnaTarget(t, { on: true, pvp: true, serverPvp: false }), 'pvp')
    assert.strictEqual(A.hnaTarget(t, { on: true, pvp: true, serverPvp: true }), 'ok')
  },
  'no AI before means never touched': A => assert.strictEqual(A.hnaTarget(npc({ noAI: true }), open), 'kept'),
  'invulnerable, villager, merchant, ally, mission people refused': A => {
    ;['invulnerable', 'villager', 'merchant', 'ally'].forEach(k => assert.strictEqual(A.hnaTarget(npc({ [k]: true }), open), 'kept', k))
    assert.strictEqual(A.hnaTarget(npc({}, ['dune_act']), open), 'kept')
  },
  'champions and bosses resist': A => ['dune_champion', 'dune_boss'].forEach(t => assert.strictEqual(A.hnaTarget(npc({}, [t]), open), 'resist')),
  'never more than three seconds': A => Object.keys(A.HNA.daze).forEach(k => assert(A.hnaDaze({}, 'a', k, 0) <= 60, k)),
  'immunity after a daze, whatever the weapon': A => {
    const book = {}
    assert.strictEqual(A.hnaDaze(book, 'a', 'snare', 0), 60)
    assert.strictEqual(A.hnaDaze(book, 'a', 'needle', 59), 0)
    assert.strictEqual(A.hnaDaze(book, 'a', 'baton', 459), 0)
    assert(A.hnaDaze(book, 'a', 'baton', 460) > 0)
  },
  'AI given back once, at the end or when closed': A => {
    const book = {}
    A.hnaDaze(book, 'a', 'needle', 0); book.a.ai = true
    assert.deepStrictEqual([...A.hnaWake(book, 39, false)], [])
    assert.deepStrictEqual([...A.hnaWake(book, 40, false)], ['a'])
    assert.deepStrictEqual([...A.hnaWake(book, 41, false)], [])
    const other = {}
    A.hnaDaze(other, 'b', 'needle', 0); other.b.ai = true
    assert.deepStrictEqual([...A.hnaWake(other, 1, true)], ['b'])
    assert.strictEqual(Object.keys(other).length, 0)
  },
  'never lethal': A => {
    assert.strictEqual(A.hnaBlow('whip', 1), 0)
    assert.strictEqual(A.hnaBlow('whip', 3), 2)
    assert.strictEqual(A.hnaBlow('whip', 20), 4)
  },
  'a dazed captain yields sooner': A => { assert(A.hnaYields(7, 20, true)); assert(!A.hnaYields(7, 20, false)) },
  'residual poison is held off, wears off and is removed when closed': A => {
    let r = A.hnaResidual()
    assert(A.hnaActive(r))
    r = A.hnaCounterDose(r)
    assert(!A.hnaActive(r))
    assert(A.hnaActive(A.hnaResidualStep(r, 24000, true)))
    assert.strictEqual(A.hnaResidualStep(r, 72000, true), null)
    assert.strictEqual(A.hnaResidualStep(r, 1, false), null)
  }
}
// defect put back -> the case that must fail
const FAULTS = {
  'closed by default does nothing': ["if (!opts.on) return 'closed'", ''],
  'no effect in a duel': ["if (opts.duel) return 'duel'", ''],
  'player against player needs both switches': ['opts.pvp && opts.serverPvp', 'opts.pvp'],
  'no AI before means never touched': ['t.noAI || ', ''],
  'invulnerable, villager, merchant, ally, mission people refused': ["if (HNA_KEEP.some(tag => t.has(tag) == true)) return 'kept'", ''],
  'champions and bosses resist': ["return 'resist'", "return 'ok'"],
  'never more than three seconds': ['snare: 60 }', 'snare: 90 }', 'maxDaze: 60', 'maxDaze: 900'],
  'immunity after a daze, whatever the weapon': [' || (was && now < was.free)', ''],
  'AI given back once, at the end or when closed': ['out.push(id); e.ai = false', 'out.push(id)'],
  'never lethal': ['health - 1', 'health'],
  'a dazed captain yields sooner': ['dazed ? HNA.yieldAt : 0.25', '0.25'],
  'residual poison is held off, wears off and is removed when closed': ['!r || !on', '!r']
}

let failed = 0
const real = load(SRC)
Object.keys(CASES).forEach(name => {
  try {
    CASES[name](real)
    const f = FAULTS[name]
    let bad = SRC
    for (let i = 0; i < f.length; i += 2) { assert(bad.includes(f[i]), 'fault text not found: ' + f[i]); bad = bad.replace(f[i], f[i + 1]) }
    assert.throws(() => CASES[name](load(bad)), 'the defect is not caught')
    console.log('ok   ' + name)
  } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message) }
})
console.log(failed + ' problem(s)')
process.exit(failed ? 1 : 0)
