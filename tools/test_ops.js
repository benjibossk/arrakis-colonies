// Rules of the shared operations (server/kubejs/server_scripts/dune_ops_engine.js).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(fs.readFileSync(path.join(root, 'dune_ops_engine.js'), 'utf8') + `
this.api = { OPS, OPS_ROLES, opsStart, opsNow, opsNext, opsFail, opsClock, opsMissing, opsGive, opsUse, opsBuild, opsUnbuild,
  opsFresh, opsFound, opsLoads, opsPick, opsDrop, opsBring, opsHold, opsGrip, opsWaveDue, opsCalm, opsCalmLost, opsLeft, opsStep,
  opsDone, opsDeath, opsEscortLost, opsLeads, opsWoundedNeed, opsGuards, opsItems, opsPay, opsEstimate, opsConsequence, opsRoute, opsAmbushDue }`, ctx)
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
// the people led are the group's as long as a stretch is under way or to come, and no longer once they are home
Object.keys(A.OPS).forEach(id => Object.keys(A.OPS[id].ways).forEach(way => {
  const steps = A.OPS[id].ways[way], last = steps.map(x => x.kind).lastIndexOf('escort'), led = { id: id, way: way }
  steps.forEach((x, i) => { led.step = i; assert.strictEqual(A.opsLeads(led), i <= last, id + '/' + way + ' step ' + i) })
}))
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

// ---------- the kinds the chapters added (their whole runs are in test_story.js) ----------
const one = (step, n) => {
  A.OPS.trial = { era: 1, solari: 10, rep: 1, ways: { only: [step] }, win: { aim: {}, pool: {} }, lose: { aim: {}, pool: {} } }
  return A.opsStart('trial', 'only', n || 1, 'standard', 9)
}
// search: only the true marks count, an empty one is told apart
run = one(A.opsStep('s', 'search', 'x', [], 5, { caches: 5, need: 2 }))
assert.deepStrictEqual([4, 1, 1, 0].map(i => A.opsUse(run, i, 'minecraft:air', false)), ['empty', 'ok', 'done', 'ok'])
assert(A.opsDone(run, {}))
// carry: one load each, back in its place when the bearer falls
run = one(A.opsStep('c', 'carry', 'x', [], 5, { from: 'y', loads: 2 }))
assert.deepStrictEqual([[0, 'a'], [1, 'a'], [0, 'b'], [1, 'b'], [2, 'c']].map(l => A.opsPick(run, l[0], l[1])), ['ok', 'full', 'done', 'ok', 'no'])
assert(A.opsDrop(run, 'b') && !A.opsDrop(run, 'b'))
assert(A.opsBring(run, 'a') && !A.opsBring(run, 'a'))
assert.strictEqual(A.opsPick(run, 1, 'a'), 'ok')
assert(!A.opsDone(run, {}))
A.opsBring(run, 'a')
assert(A.opsDone(run, {}))
assert(A.opsLoads(one(A.opsStep('c', 'carry', 'x', [], 5, { loads: 4 }), 8)) == 8)
// hold: the clock waits while soldiers are inside, an empty place is lost after a while, never before it was taken
run = one(A.opsStep('h', 'hold', 'x', [], 5, { sec: 90, waves: 3, grip: 60 }))
assert(A.opsHold(run, 500, false, false) && run.grip == 0)
assert(A.opsWaveDue(run))
run.wave = 1
assert(A.opsHold(run, 29, true, false) && !A.opsWaveDue(run))
A.opsHold(run, 50, true, true)
assert.strictEqual(run.held, 29)
A.opsHold(run, 1, true, false)
assert(A.opsWaveDue(run))
assert(A.opsHold(run, 59, false, false) && !A.opsHold(run, 1, false, false))
run.grip = 50
A.opsHold(run, 60, true, false)
assert(run.grip == 0 && A.opsDone(run, {}))
// calm: with the item only, and lost when more than a third are killed
run = one(A.opsStep('m', 'calm', 'x', [], 5, { item: 'minecraft:bread' }))
run.spawned = 6
assert.deepStrictEqual(['minecraft:dirt', 'minecraft:bread'].map(i => A.opsCalm(run, i)), ['item', 'ok'])
run.dead = 2
assert(!A.opsCalmLost(run))
run.calm = 4
assert(A.opsDone(run, {}) && A.opsCalm(run, 'minecraft:bread') == 'no')
run.dead = 3
assert(A.opsCalmLost(run) && !A.opsDone(run, {}))
// limit: seconds of play, none by default
run = one(A.opsStep('g', 'go', 'x', [], 5, { limit: 2 }))
A.opsClock(run, 90, ['a'])
assert.strictEqual(A.opsLeft(run), 30)
assert.strictEqual(A.opsLeft(one(A.opsStep('g', 'go', 'x', [], 5))), -1)
delete A.OPS.trial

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
// a mark never takes the place of a block of a player: only wild grass gives way
{
  const from = game.indexOf('function opsClear('), box = vm.createContext({ sent: [], opsCmd: (s, dim, cmd) => box.sent.push(cmd) })
  vm.runInContext(game.slice(from, game.indexOf('\n}', from) + 2), box)
  const run = blocks => {
    const spot = [5, 70, 5]
    box.sent.length = 0
    box.opsClear({ getLevel: () => ({ getBlock: (x, y, z) => ({ blockState: { canBeReplaced: () => ['air', 'grass'].indexOf(blocks[y - 70] || 'air') >= 0 } }) }) }, 'd', spot)
    return [spot[1], box.sent.length]
  }
  assert.deepStrictEqual(run([]), [70, 1])
  assert.deepStrictEqual(run(['grass']), [70, 1])
  assert.deepStrictEqual(run(['torch']), [71, 1])
  assert.deepStrictEqual(run(['a', 'b', 'c', 'd']), [74, 1], 'above a lantern of four blocks')
  assert.deepStrictEqual(run(['a', 'b', 'c', 'd', 'e']), [74, 0], 'nothing free: nothing removed')
  const at = game.indexOf('function opsCaches(')
  assert(!/setblock/.test(game.slice(at, game.indexOf('\n}', at))), 'the marks are cleared by opsClear only')
}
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
// the four plays of lot 7 (dune_story_r0.js): the rules alone, without a world
{
  const R = vm.createContext({ Math, Object, JSON, String, Number })
  vm.runInContext(fs.readFileSync(path.join(root, 'dune_ops_engine.js'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'dune_story_r0.js'), 'utf8') + `
this.api = { M10_BREATH, M10_EXPOSED, M10_MEN, M10_LINES, M10_DOME, M10_QUICK, M10_LULL, M10_WARN, M10_GUST, M10_WORK, M10_WRONG, M10_CELL, m10Cells,
  m10State, m10Ground, m10Point, M10_WAIT, M10_RAID, M10_AGAIN, M10_RETURN, M10_FLAT, m10Press, m10Order, m10Pressing, m10Pinned, m10Fell, m10Dome, m10Need, m10Shields, m10Refused, m10Doming,
  m10Gale, m10Blowing, m10Caught, m10Working, m10Shelter, m10Misses, m10Upwind, m10Map, m10Side, m10Fits, m10Survey, m10Stake }`, R)
  const X = R.api, of = n => ({ id: 'x', way: 'a', step: 0, n: n || 1, diff: 'standard', flags: [] }), both = [true, true]
  // press: covering costs breath and hurts nobody; a squad that goes round uncovered loses a man, covered it does not
  let run = of(), st = X.m10Press(run, 0, 3)
  assert.strictEqual(X.m10Order(run, 0, 'dance'), 'no')
  assert.strictEqual(X.m10Order(run, 0, 'cover'), 'cover')
  assert.strictEqual(X.m10Order(run, 1, 'flank'), 'flank')
  assert(!X.m10Pinned(st, [false, true]), 'who has not arrived covers nobody')
  for (let i = 1; i < X.M10_BREATH; i++) assert.strictEqual(X.m10Pressing(run, 1, both).shot.length, 0, 'covered')
  assert.deepStrictEqual(plain(X.m10Pressing(run, 1, both)), { spent: [0], shot: [], back: [], raided: [], warn: false, lost: false })
  assert.strictEqual(X.m10Order(run, 0, 'cover'), 'breath')
  for (let i = 1; i < X.M10_EXPOSED; i++) assert.strictEqual(X.m10Pressing(run, 1, both).shot.length, 0)
  assert.deepStrictEqual(plain(X.m10Pressing(run, 1, both).shot), [1], 'in the open')
  assert.strictEqual(X.m10Order(run, 0, 'cover'), 'cover', 'rest gives the breath back')
  let out = '', guard = 0
  X.m10Order(run, 0, 'rest')
  while (!X.m10Pressing(run, 1, both).lost && guard++ < 100) if (!st.squads[1].men) X.m10Order(run, 0, 'flank')
  assert(guard < 100 && st.lost == 2 * X.M10_MEN, 'two squads sent without cover are lost')
  assert.strictEqual(X.m10Order(run, 0, 'cover'), 'gone')
  run = of()
  st = X.m10Press(run, 0, 3)
  st.lost = 1
  st.squads[1].men = 2
  for (let i = 1; i <= X.M10_LINES * 3; i++) assert.strictEqual(X.m10Fell(run), i == X.M10_LINES * 3 ? 'over' : i % 3 ? '' : 'line')
  assert(st.squads[1].men == X.M10_MEN && run.flags.join() == 'press.clean')
  assert.strictEqual(X.m10Fell(run), '', 'a line falls once')
  // press: squads that are given nothing to do are found by the guards, and the mission is lost; an order starts the wait anew
  run = of()
  st = X.m10Press(run, 0, 3)
  let seconds = 0, warned = 0, raided = 0, does = { lost: false }
  for (; !does.lost && seconds < 1000; seconds++) {
    does = X.m10Pressing(run, 1, both)
    if (does.warn) warned = seconds + 1
    raided += does.raided.length
  }
  assert(warned == X.M10_WAIT && raided == 2 * X.M10_MEN && seconds == X.M10_RAID + (2 * X.M10_MEN - 1) * X.M10_AGAIN, `no order: ${warned} ${raided} ${seconds}`)
  run = of()
  st = X.m10Press(run, 0, 3)
  for (let i = 0; i < 1000; i++) {
    if (i % 80 == 0) X.m10Order(run, 0, 'cover')
    if (i % 80 == 20) X.m10Order(run, 0, 'rest')
    assert.strictEqual(X.m10Pressing(run, 1, both).raided.length, 0, 'somebody who gives orders is not raided')
  }
  // a fallen squad is made up again while the other one holds, never when both are gone
  st.squads[0].men = 0
  X.m10Order(run, 1, 'cover')
  for (let i = 1; i < X.M10_RETURN; i++) assert.strictEqual(X.m10Pressing(run, 1, both).back.length, 0)
  assert.deepStrictEqual(plain(X.m10Pressing(run, 1, both).back), [0])
  assert(st.squads[0].men == 1 && X.m10Order(run, 0, 'flank') == 'flank')
  // the ground of the lines: a cliff and water are walked around, ground that is not loaded is never taken
  const flats = { dim: 'd', x: 0, z: 0 }
  const whole = road => { let out = []; for (let a = -40; a <= 16; a += 4) for (let b = -6; b <= 6; b += 6) out.push(X.m10Point(road, flats, a, b)); return out }
  const cliff = (x, z) => ({ y: x > -20 ? 99 : 87, wet: false })
  let road = X.m10Ground(flats, cliff)
  assert(road && new Set(whole(road).map(c => cliff(c.x, c.z).y)).size == 1, 'a road across the cliff: ' + JSON.stringify(road))
  const pool = (x, z) => ({ y: 65, wet: Math.abs(x) < 24 && Math.abs(z) < 24 })
  road = X.m10Ground(flats, pool)
  assert(road && whole(road).every(c => !pool(c.x, c.z).wet), 'a road through water: ' + JSON.stringify(road))
  assert.strictEqual(X.m10Ground(flats, () => null), null)
  road = X.m10Ground(flats, (x, z) => x > 30 ? null : { y: 65, wet: false })
  assert(whole(road).every(c => c.x <= 30))
  // dome: slow gets in, fast does not, nobody is locked in; no blow goes through; the projector asks for more seconds of a larger group
  run = of()
  st = X.m10Dome(run, [0, 65, 0], 2)
  assert(X.m10Refused(st, { x: 12, z: 0 }, 8, 0) && !X.m10Refused(st, { x: 10, z: 0 }, 8.5, 0))
  assert(!X.m10Refused(st, { x: 8, z: 0 }, 20, 0) && !X.m10Refused(st, null, 1, 0))
  assert(X.m10Shields(st, { x: 20, z: 0 }, { x: 1, z: 0 }) && X.m10Shields(st, { x: 1, z: 0 }, { x: 20, z: 0 }))
  assert(!X.m10Shields(st, { x: 1, z: 0 }, { x: 3, z: 0 }) && !X.m10Shields(st, { x: 20, z: 0 }, { x: 22, z: 0 }))
  for (let i = 0; i < 500; i++) assert.strictEqual(X.m10Doming(run, 1, false), '')
  const turns = []
  while (st.up) { let o = X.m10Doming(run, 1, true); if (o) turns.push(o) }
  assert.deepStrictEqual(turns, ['half', 'fall'])
  assert(!run.flags.length && !X.m10Shields(st, { x: 20, z: 0 }, { x: 1, z: 0 }), 'late, and down')
  assert([1, 2, 4, 8].map(n => X.m10Need(of(n))).every((v, i, a) => !i || v > a[i - 1]))
  // gale: the gust is always announced; a wall upwind shelters, a low one only who crouches, a wall downwind nobody
  run = of()
  st = X.m10Gale(run, [[0, 0], [20, 0]])
  const said = []
  for (let i = 0; i < X.M10_LULL + X.M10_WARN + X.M10_GUST; i++) { let o = X.m10Blowing(run, 1, () => 0.3); if (o) said.push(o + (i + 1)) }
  assert.deepStrictEqual(said, ['warn' + X.M10_LULL, 'gust' + (X.M10_LULL + X.M10_WARN), 'lull' + (X.M10_LULL + X.M10_WARN + X.M10_GUST)])
  for (let w = 0; w < 4; w++) {
    const c = X.m10Upwind(w, 2), wall = top => (x, y, z) => x == c[0] && z == c[1] && y <= top, back = (x, y, z) => x == -c[0] && z == -c[1]
    assert(X.m10Shelter(w, false, wall(1)) && X.m10Shelter(w, true, wall(0)))
    assert(!X.m10Shelter(w, false, wall(0)) && !X.m10Shelter(w, true, back) && !X.m10Shelter(w, true, () => false))
  }
  st.phase = 'gust'
  assert.strictEqual(X.m10Working(run, 99, [{ x: 0, z: 0 }]), '', 'nobody works in a gust')
  st.phase = 'lull'
  assert.strictEqual(X.m10Working(run, X.M10_WORK, [{ x: 9, z: 0 }]), '', 'too far')
  assert.strictEqual(X.m10Working(run, X.M10_WORK, [{ x: 0, z: 0 }]), 'spot')
  assert.strictEqual(X.m10Working(run, X.M10_WORK, [{ x: 20, z: 0 }]), 'over')
  assert.deepStrictEqual(plain(run.flags), ['gale.clean'])
  run = of(4)
  X.m10Gale(run, [[0, 0]])
  for (let i = 1; i <= X.m10Misses(run); i++) assert.strictEqual(X.m10Caught(run, 1), i < X.m10Misses(run) ? '' : 'lost')
  // survey: on any relief every stake asked for has a place, and a dead flat land has no hill to look for
  const at = { x: 40, z: -80 }
  for (let k = 0; k < 60; k++) {
    const n = [1, 2, 4, 8][k % 4], a = 4 + Math.random() * 25, b = Math.random() * 6, h = (x, z) => Math.round(70 + Math.sin(x / a + b) * (k % 12) + Math.cos(z / (a + 3)) * (k % 7))
    run = of(n)
    const map = X.m10Map(at, h)
    st = X.m10Survey(run, map, Math.random)
    assert(st && st.wants.length > 0, 'relief ' + k)
    st.wants.forEach((want, i) => {
      let c = null
      for (let u = 0; u < map.length && !c; u++) for (let v = 0; v < map.length && !c; v++) {
        const x = (u - X.m10Cells) * X.M10_CELL, z = (v - X.m10Cells) * X.M10_CELL
        if (X.m10Side(x, z) == want[1] && X.m10Fits(map, st, want[0], u, v)) c = [at.x + x, at.z + z]
      }
      assert(c, want.join())
      assert.strictEqual(X.m10Stake(run, map, at, c[0], h(c[0], c[1]) + 9, c[1]), 'ground', 'a tower is not a hill')
      out = X.m10Stake(run, map, at, c[0], h(c[0], c[1]), c[1])
      assert.strictEqual(out, i == st.wants.length - 1 ? 'over' : 'good')
    })
    assert.deepStrictEqual(plain(run.flags), ['survey.clean'])
  }
  run = of()
  const plainMap = X.m10Map(at, () => 70)
  st = X.m10Survey(run, plainMap, Math.random)
  assert(st.wants.every(w => w[0] == 'flat'))
  for (let i = 1; i <= X.M10_WRONG; i++) assert.strictEqual(X.m10Stake(run, plainMap, at, at.x, 70, at.z), i < X.M10_WRONG ? 'side' : 'lost')
  assert.strictEqual(X.m10Survey(of(), X.m10Map(at, () => null), Math.random), null, 'unknown ground: the act refuses')
}
console.log('operation rules: ok')
