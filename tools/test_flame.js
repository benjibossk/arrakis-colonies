// The Cinder Rake: the rules, and each guard proved by putting its defect back.
// node tools/test_flame.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const DIR = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r/g, '')
const SRC = read('dune_flm_engine.js'), HNA = read('dune_handarms_engine.js'), GAME = read('dune_flm.js')

function load(src) {
  const ctx = vm.createContext({})
  vm.runInContext(HNA + '\n' + src + '\nthis.api = { FLM, hnaTarget, flmClear, flmReach, flmInCone, flmDamage, flmBurns, flmBites, flmFeed, flmLoad, flmGiveBack, flmHoseOk, flmHose, flmAngles, flmAdmit, flmCanArm, flmBurst }', ctx)
  return ctx.api
}
const east = { x: 1, y: 0, z: 0 }, zero = { x: 0, y: 0, z: 0 }
const at = (x, y, z) => ({ x, y: y || 0, z: z || 0, width: 0.6 })
const wall = p => p.x >= 3 && p.x < 4

const CASES = {
  'the cone is narrow and short': A => {
    assert(A.flmInCone(zero, east, at(3)))
    assert(A.flmInCone(zero, east, at(6.9, 0, 1.5)))
    assert(!A.flmInCone(zero, east, at(3, 0, 2)), 'beside')
    assert(!A.flmInCone(zero, east, at(8)), 'too far')
    assert(!A.flmInCone(zero, east, at(-1)), 'behind')
  },
  'a wall stops the flame': A => {
    assert.strictEqual(A.flmClear(wall, zero, at(5)), false)
    assert.strictEqual(A.flmClear(wall, zero, at(2)), true)
    assert(A.flmReach(wall, zero, east) < 3)
    assert.strictEqual(A.flmReach(() => false, zero, east), 7)
  },
  'a body shield halves it': A => { assert.strictEqual(A.flmDamage(false), 2); assert.strictEqual(A.flmDamage(true), 1) },
  'a bite every ten ticks': A => assert.strictEqual([0, 1, 2, 3].filter(n => A.flmBites(n)).length * 10, 20),
  'player against player needs both switches, allies and duels are left alone': A => {
    const t = { player: true, living: true, has: () => false }
    const why = o => A.hnaTarget(t, Object.assign({ on: true, pvp: true, serverPvp: true }, o))
    assert(A.flmBurns(why({})))
    assert(!A.flmBurns(why({ pvp: false })) && !A.flmBurns(why({ serverPvp: false })) && !A.flmBurns(why({ duel: true })) && !A.flmBurns(why({ on: false })))
    t.ally = true
    assert(!A.flmBurns(why({})))
  },
  'villagers and mission people are never burned': A => {
    const open = { on: true }
    assert(!A.flmBurns(A.hnaTarget({ living: true, villager: true, has: () => false }, open)))
    assert(!A.flmBurns(A.hnaTarget({ living: true, has: t => t == 'dune_prisoner' }, open)))
    assert(A.flmBurns(A.hnaTarget({ living: true, has: t => t == 'dune_boss' }, open)), 'a boss burns')
  },
  'a flask is six seconds, eight at most, the open one is not given back': A => {
    const sled = { fuel: 1, ticks: 0 }
    let n = 0
    while (A.flmFeed(sled, 5)) n++
    assert.strictEqual(n * 5, 120)
    for (let i = 0; i < 8; i++) assert(A.flmLoad(sled))
    assert(!A.flmLoad(sled))
    A.flmFeed(sled, 5)
    assert.strictEqual(A.flmGiveBack(sled), 7)
  },
  'twelve blocks of hose': A => {
    assert(A.flmHoseOk(zero, at(12)) && !A.flmHoseOk(zero, at(12.5)))
    const pts = A.flmHose(zero, at(6, 1), 6)
    assert.strictEqual(pts.length, 7)
    assert(Math.abs(pts[0].x) < 1e-9 && Math.abs(pts[6].x - 6) < 1e-9 && Math.abs(pts[6].y - 1) < 1e-9)
    // the feet of the sled are 0.35 under the outlet, those of the bearer 0.9 under the hand
    const ground = [[at(3, 0), at(0, 0.55)], [at(0, 0.35), at(3, 0.9)], [at(0, 0.35), at(8, 3.9)], [at(0, 3.35), at(8, 0.9)]]
    ground.forEach(([a, b]) => A.flmHose(a, b, 6).forEach((p, i) => {
      const foot = a.y - 0.35 + (b.y - 0.9 - a.y + 0.35) * i / 6
      assert(p.y > foot, 'never under the ground')
    }))
    assert(Math.abs(A.flmAngles(zero, at(1)).across + 90) < 1e-9)
  },
  'six jets at once': A => {
    const jets = {}
    for (let i = 0; i < 6; i++) { assert(A.flmAdmit(jets, 'j' + i)); jets['j' + i] = {} }
    assert(!A.flmAdmit(jets, 'new') && A.flmAdmit(jets, 'j0'))
  },
  'one bearer a fight, two on the server, none while closed': A => {
    assert(A.flmCanArm(true, {}, 0))
    assert(!A.flmCanArm(false, {}, 0), 'closed')
    assert(!A.flmCanArm(true, { flm: 1 }, 0), 'one a fight')
    assert(!A.flmCanArm(true, {}, 2), 'two on the server')
  },
  'the bearer burns two seconds and rests five': A => {
    const b = { until: 0, next: 0 }, seen = []
    for (let now = 0; now < 300; now += 5) seen.push(A.flmBurst(b, now, true))
    assert.strictEqual(seen.filter(x => x != 'idle').length * 5, 100)   // two bursts of 40 and half of a third
    assert.strictEqual(seen.indexOf('start', 1) * 5, 140)
    assert.strictEqual(A.flmBurst({ until: 0, next: 0 }, 0, false), 'idle')
  }
}

// each defect must make its case fail
const DEFECTS = [
  ['the cone is narrow and short', 'spread: 0.21', 'spread: 1'],
  ['a wall stops the flame', 'if (blocked({ x: a.x', 'if (false && blocked({ x: a.x'],
  ['a body shield halves it', 'shielded: 1,', 'shielded: 2,'],
  ['a bite every ten ticks', 'biteEvery: 2', 'biteEvery: 1'],
  ['player against player needs both switches, allies and duels are left alone', "why == 'ok' || why == 'resist'", 'true'],
  ['a flask is six seconds, eight at most, the open one is not given back', 'sled.fuel >= FLM.tank', 'false'],
  ['twelve blocks of hose', 'hose: 12,', 'hose: 20,'],
  ['six jets at once', 'Object.keys(jets).length < FLM.jets', 'true'],
  ['one bearer a fight, two on the server, none while closed', 'on && !fight.flm', 'on'],
  ['the bearer burns two seconds and rests five', 'b.next = b.until + FLM.pause', 'b.next = b.until']
]

let n = 0
const A = load(SRC)
Object.keys(CASES).forEach(name => { CASES[name](A); n++ })
DEFECTS.forEach(([name, good, bad]) => {
  assert(SRC.includes(good), 'the defect no longer applies: ' + good)
  assert.throws(() => CASES[name](load(SRC.replace(good, bad))), undefined, 'not caught: ' + name)
  n++
})

// the game script: closed by default, no block touched, closing stops the jets and gives the sleds back
const code = GAME.replace(/\/\/.*$/gm, '')
assert(/getBoolean\('dune_flm'\)/.test(code))
assert(!/setblock|\bfill\b|minecraft:fire\b|\.set\(\s*'minecraft:/.test(code), 'no block is ever set alight or changed')
const close = code.slice(code.indexOf('function flmSet('), code.indexOf('function flmShop('))
;['flmStop(id)', 'flmDisarm', 'dune_flm_owed', 'flmKeepSleds(s, [])'].forEach(w => assert(close.includes(w), 'closing: ' + w))
assert(read('dune_ambush.js').includes('flmArm(s, a, g.theirs)') && read('dune_poison.js').includes('flmShop(s, p)'), 'hooks')
const items = fs.readFileSync(path.join(DIR, '..', 'startup_scripts', 'dune_flm_items.js'), 'utf8')
;['flm_rake', 'flm_sled', 'flm_hose'].forEach(id => {
  assert(items.includes('dune:' + id), id)
  assert(fs.existsSync(path.join(DIR, '..', 'assets', 'dune', 'models', 'item', id + '.json')), 'model ' + id)
})
console.log('test_flame: ' + n + ' checks ok (' + DEFECTS.length + ' defects caught)')
