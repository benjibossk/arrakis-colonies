// Rules of the shared operations (server/kubejs/server_scripts/dune_ops_engine.js).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(fs.readFileSync(path.join(root, 'dune_ops_engine.js'), 'utf8') + `
this.api = { OPS, OPS_ROLES, opsStart, opsNow, opsNext, opsFail, opsClock, opsMissing, opsGive, opsUse, opsBuild, opsUnbuild,
  opsDone, opsDeath, opsEscortLost, opsWoundedNeed, opsGuards, opsItems, opsPay, opsEstimate, opsConsequence, opsRoute, opsAmbushDue }`, ctx)
const A = ctx.api
const plain = x => JSON.parse(JSON.stringify(x))
const KINDS = ['give', 'go', 'clear', 'use', 'build', 'escort']

assert.strictEqual(Object.keys(A.OPS).length, 3)
Object.keys(A.OPS).forEach(id => {
  const op = A.OPS[id], ways = Object.keys(op.ways)
  assert.strictEqual(op.era, 1)
  assert.strictEqual(ways.length, 2, `${id}: two approaches`)
  assert.notDeepStrictEqual(plain(op.ways[ways[0]].map(s => s.kind)), [], id)
  ways.forEach(way => {
    const steps = op.ways[way]
    assert.strictEqual(new Set(steps.map(s => s.id)).size, steps.length, `${id}/${way}: step ids`)
    steps.forEach(s => {
      assert(KINDS.indexOf(s.kind) >= 0 && s.min > 0 && s.place, `${id}/${way}/${s.id}`)
      s.roles.forEach(r => assert(A.OPS_ROLES.indexOf(r) >= 0, r))
    })
    // every profile has something to do
    A.OPS_ROLES.forEach(r => assert(steps.some(s => s.roles.indexOf(r) >= 0), `${id}/${way}: no ${r}`))
  })
})

// the whole run of every way, by real facts only
Object.keys(A.OPS).forEach(id => Object.keys(A.OPS[id].ways).forEach(way => {
  let run = A.opsStart(id, way, 4, 'standard', 1), turns = 0, out = ''
  while (run.state == 'run' && turns++ < 20) {
    const step = A.opsNow(run)
    assert(!A.opsDone(run, {}), `${id}/${way}/${step.id} done without doing anything`)
    A.opsClock(run, 60, ['a', 'b'])
    if (step.kind == 'give') A.opsMissing(run).forEach(i => A.opsGive(run, i[0], 999))
    if (step.kind == 'clear') { run.spawned = A.opsGuards(step, run.n, run.diff); run.dead = run.spawned }
    if (step.kind == 'use') for (let c = 0; c < step.caches; c++) assert.strictEqual(A.opsUse(run, c, step.item, true), 'ok')
    if (step.kind == 'build') for (let c = 0; c < step.count; c++) assert(A.opsBuild(run, 'minecraft:red' + step.block, 'p' + c))
    assert(A.opsDone(run, { there: true, arrived: 4 }), `${id}/${way}/${step.id} not done`)
    out = A.opsNext(run)
  }
  assert.strictEqual(out, 'won')
  assert.strictEqual(run.log.length, A.OPS[id].ways[way].length)
  assert.strictEqual(run.log[0].sec, 60)
  assert.strictEqual(run.log[0].players.b, 60)
  // it survives a save and a restart
  assert.deepStrictEqual(plain(run), plain(JSON.parse(JSON.stringify(run))))
}))

assert.strictEqual(A.opsStart('hoard', 'nope', 1, 'standard', 1), null)
// goods handed in: never more than asked, never another item
let run = A.opsStart('hoard', 'assault', 1, 'standard', 2)
assert.strictEqual(A.opsGive(run, 'minecraft:dirt', 5), 0)
assert.strictEqual(A.opsGive(run, 'minecraft:bread', 10), 10)
assert.strictEqual(A.opsGive(run, 'minecraft:bread', 99), 6)
assert.strictEqual(A.opsGive(run, 'minecraft:bread', 99), 0)
// caches: the right item, sneaking when the way asks it, each cache once
run = A.opsStart('hoard', 'guile', 1, 'standard', 3)
run.step = 3
assert.strictEqual(A.opsUse(run, 0, 'minecraft:stick', true), 'item')
assert.strictEqual(A.opsUse(run, 0, 'dune:front_charge', false), 'sneak')
assert.strictEqual(A.opsUse(run, 0, 'dune:front_charge', true), 'ok')
assert.strictEqual(A.opsUse(run, 0, 'dune:front_charge', true), 'done')
assert.strictEqual(A.opsUse(run, 7, 'dune:front_charge', true), 'no')
// blocks placed: one per spot, and a block taken back no longer counts
run = A.opsStart('wounded', 'force', 1, 'standard', 4)
assert(!A.opsBuild(run, 'minecraft:stone', 'a'))
assert(A.opsBuild(run, 'minecraft:red_bed', 'a'))
assert(!A.opsBuild(run, 'minecraft:red_bed', 'a'))
A.opsUnbuild(run, 'a')
assert.strictEqual(run.built.length, 0)
// escort: half of the wounded must arrive
run.step = 4
assert.strictEqual(A.opsWoundedNeed(A.opsNow(run)), 2)
run.lost = 2
assert(!A.opsEscortLost(run))
assert(A.opsDone(run, { there: true, arrived: 2 }))
assert(!A.opsDone(run, { there: true, arrived: 1 }))
run.lost = 3
assert(A.opsEscortLost(run))
// the way home: two halts well aside, longer than the straight line, never absurdly
;[[300, 0], [0, 420], [-250, 260], [210, -230]].forEach(c => [1, -1].forEach(side => {
  const post = { dim: 'd', x: 100, z: -50 }, cave = { dim: 'd', x: 100 + c[0], z: -50 + c[1] }, r = A.opsRoute(post, cave, side)
  const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), straight = far(cave, post)
  const walk = far(cave, r.halt_a) + far(r.halt_a, r.halt_b) + far(r.halt_b, post)
  assert(walk > straight * 1.4 && walk < straight * 1.6, 'walk ' + walk / straight)
  assert(Math.abs(far(r.pass, r.halt_a) - far(r.pass, r.halt_b)) < 3 && far(r.pass, r.halt_a) > 60)
  assert.strictEqual(r.halt_a.dim, 'd')
}))
// every place of the escort exists, and one ambush falls on each stretch
Object.keys(A.OPS.wounded.ways).forEach(way => {
  const legs = A.OPS.wounded.ways[way].filter(x => x.kind == 'escort')
  assert.deepStrictEqual(plain(legs.map(x => x.place)), ['halt_a', 'halt_b', 'post'])
  legs.forEach(x => assert(x.wounded == 4 && x.ambush > 0))
})
{
  const r = A.opsStart('wounded', 'force', 1, 'standard', 6)
  r.step = 4
  for (let leg = 0; leg < 2; leg++) {
    assert(!A.opsAmbushDue(r, 180) && !A.opsAmbushDue(r, 95) && A.opsAmbushDue(r, 85))
    assert(A.opsAmbushDue(r, 80), 'still due while it could not be set')
    r.ambushed = true
    assert(!A.opsAmbushDue(r, 60))
    A.opsNext(r)
  }
}
// failing keeps the record and stops the clock
A.opsFail(run)
assert.strictEqual(run.state, 'lost')
A.opsClock(run, 60, ['a'])
assert.strictEqual(run.cur.sec, 0)
assert(run.log[0].failed)

// scaling: more players, more guards and goods, never more money asked
const yard = A.OPS.hoard.ways.assault[2]
assert.strictEqual(A.opsGuards(yard, 1, 'standard'), 5)
assert.strictEqual(A.opsGuards(yard, 4, 'standard'), 10)
assert(A.opsGuards(yard, 4, 'harsh') > A.opsGuards(yard, 4, 'story'))
assert.strictEqual(A.opsItems(A.OPS.hoard.ways.assault[0], 8)[0][1], 32)
assert.strictEqual(A.opsItems(A.OPS.hoard.ways.guile[0], 8)[0][1], 24)
assert(A.opsPay('hoard', 8) > A.opsPay('hoard', 1))
run = A.opsStart('hoard', 'assault', 1, 'standard', 5)
let fell = 0
while (!A.opsDeath(run)) fell++
assert.strictEqual(fell, 5)

// war: inside the limits
const st = { aim: { atreides: 99, harkonnen: 1, corrino: 0, fremen: 0 }, pool: { harkonnen: 1, atreides: 0, fremen: 0 } }
A.opsConsequence(st, 'hoard', true)
assert.strictEqual(st.aim.atreides, 100)
assert.strictEqual(st.aim.harkonnen, 0)
assert.strictEqual(st.pool.harkonnen, 0)

Object.keys(A.OPS).forEach(id => Object.keys(A.OPS[id].ways).forEach(w => console.log(`  ${id}/${w}: ${A.opsEstimate(id, w)} min estimated (4 players)`)))
// every text the game side asks for exists
const lang = JSON.parse(fs.readFileSync(path.join(root, '..', 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))
const game = fs.readFileSync(path.join(root, 'dune_ops.js'), 'utf8')
const want = (game.match(/(TR|TO|TJ|dvButton)\('op\.[a-z_.0-9]*[a-z0-9]'[,)]/g) || []).map(m => m.split("'")[1])
;['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'].forEach(d => want.push('op.dir.' + d))
A.OPS_ROLES.forEach(r => want.push('op.role.' + r))
;['run', 'won', 'lost'].forEach(x => want.push('op.state.' + x))
;['line', 'skipped', 'failed'].forEach(x => want.push('op.time.' + x))
want.push('why.mission')
Object.keys(A.OPS).forEach(id => {
  ;['name', 'about', 'won'].forEach(x => want.push(`op.${id}.${x}`))
  Object.keys(A.OPS[id].ways).forEach(way => {
    want.push(`op.${id}.way.${way}`)
    A.OPS[id].ways[way].forEach(s => want.push(`op.${id}.step.${s.id}`))
  })
})
assert.deepStrictEqual(want.filter(k => !lang['dune.' + k]), [])
console.log('operation rules: ok')
