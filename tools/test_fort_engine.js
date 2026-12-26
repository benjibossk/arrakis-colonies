// The forts drawn by players, the rules alone (dune_fort_engine.js): the plans, the answers of the garrison, the squads, the reasons
// they give, the search, and the walk of a player.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const LANG = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const plain = x => JSON.parse(JSON.stringify(x))
const NAMES = 'FRT FRT_PIECES FRT_METHODS FRT_PLANS FRT_ANSWERS FRT_ATTACK_MIN frtIds frtMinutes frtPay frtAttackPay frtBlank frtCell frtFind frtCost frtFits frtDraw frtSwap frtEyes frtRoute frtWayIn frtSquad frtStep frtTry frtWeak frtWhy frtWalker frtWalk frtStraight frtFace'
const E = vm.createContext({})
vm.runInContext(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_fort_engine.js'), 'utf8') + `\n;this.g = { ${NAMES.split(' ').join(', ')} }`, E)
const R = E.g, IDS = plain(R.frtIds()), METHODS = Object.keys(R.FRT_METHODS)
assert.deepStrictEqual(IDS, ['well', 'store', 'doors', 'heart'])
assert.strictEqual(METHODS.length, 6)

// ---------- the plans ----------
const lang = key => assert(LANG['dune.frt.' + key], 'no text for ' + key)
METHODS.forEach(m => { lang('m.' + m); lang('about.' + m); lang('idea.' + m) })
Object.keys(R.FRT_PIECES).forEach(t => { lang('t.' + t); lang('about.' + t) })
const used = new Set()
IDS.forEach(id => {
  const plan = R.FRT_PLANS[id], blank = R.frtBlank(id)
  lang('p.' + id); lang('how.' + id)
  assert.strictEqual(blank.length, plan.n * plan.n)
  assert.strictEqual(R.frtFind(blank, 'H').length, 1)
  // the steps stand on the north and the south side only
  R.frtFind(blank, 'E').forEach(i => assert(i < plan.n || i >= plan.n * (plan.n - 1), id + ': a way in on the side'))
  plan.methods.forEach(m => { assert(R.FRT_METHODS[m]); used.add(m) })
  // bare ground stops nobody but, at best, the clock: there is something to draw
  const way = plain(R.frtRoute(blank, plan.n, {}, 0)).map(x => x[0])
  plan.methods.forEach(m => assert(R.frtWeak(id, blank, m, way), `${id}: bare ground stops ${m}`))
  assert(R.frtPay(id, 0) > 0 && R.frtPay(id, 99) >= Math.floor(R.frtPay(id, 0) / 2) - 1)
  assert(R.frtPay(id, 0) / R.frtMinutes(id) * 60 <= 400)
})
assert.strictEqual(used.size, 6, 'the six methods are all met')

// ---------- a walk through a fort, like a player who knows the plates and does not mind the eyes ----------
function walk(id, grid) {
  const n = R.FRT_PLANS[id].n
  let best = null
  // the way of the wary, then of the hurried
  for (const m of [{ fear: 8, wait: true }, { fear: 40, wait: true }, {}]) {
    const w = R.frtWalker(), route = plain(R.frtRoute(grid, n, m, 0))
    route.forEach(x => { for (let k = 0; k < (grid.charAt(x[0]) == 's' ? 8 : 4) && !w.over; k++) R.frtWalk(grid, n, w, x[0], true, 0.25, {}) })
    if (w.over == 'in' && (!best || w.lives > best.lives)) best = w
  }
  return best
}
IDS.forEach(id => {
  const grid = R.FRT_ANSWERS[id].join(''), plan = R.FRT_PLANS[id], n = plan.n
  assert(R.frtFits(id, grid), id + ': the answer is a fort of its plan')
  const w = walk(id, grid)
  assert(w, id + ': the answer can be crossed')
  const way = plain(R.frtStraight(w.way))
  way.forEach((i, k) => { if (k) assert.strictEqual(Math.abs(i % n - way[k - 1] % n) + Math.abs(Math.floor(i / n) - Math.floor(way[k - 1] / n)), 1, 'cell after cell') })
  plan.methods.forEach(m => assert.strictEqual(R.frtWeak(id, grid, m, way), null, `${id}: ${m} comes in`))
  console.log(`fort ${id}: ${R.frtCost(grid)} of ${plan.points} points, crossed with ${w.lives} lives in ${Math.round(w.t)} s, ${plan.methods.length} squads held`)
})

// ---------- drawing ----------
{
  const blank = R.frtBlank('well'), n = 9, draw = (g, i, t) => plain(R.frtDraw('well', g, i, t))
  assert.strictEqual(draw(blank, R.frtFind(blank, 'H')[0], 'wall').no, 'fixed')
  assert.strictEqual(draw(blank, 0, 'eye').no, 'piece')
  const one = draw(blank, 0, 'wall').grid
  assert.strictEqual(R.frtCost(one), 1)
  assert.deepStrictEqual(draw(one, 0, 'plate'), { grid: blank, lift: 'wall' })
  let g = blank, k = 0
  while (true) { const got = draw(g, k, 'plate'); if (got.no == 'points') break; if (got.grid) g = got.grid; k++ }
  assert.strictEqual(R.frtCost(g), 28)
  let h = R.frtBlank('heart')
  for (const i of [0, 1, 2, 3]) h = R.frtDraw('heart', h, i, 'eye').grid
  assert.strictEqual(R.frtDraw('heart', h, 4, 'eye').no, 'most')
  assert(!R.frtFits('well', g + '.') && !R.frtFits('well', null) && !R.frtFits('nothing', g) && !R.frtFits('well', R.frtSwap(blank, 0, 'e')) && !R.frtFits('well', R.frtSwap(blank, 13, 'W')))
  assert.strictEqual(R.frtCell(n, 0), 'A1')
  assert.strictEqual(R.frtCell(11, 11 * 10 + 10), 'K11')
  let wall = blank
  for (let c = 0; c < 9; c++) wall = R.frtSwap(wall, 3 * 9 + c, 'W')
  assert(!R.frtWayIn(wall, n) && R.frtWayIn(blank, n))
}

// ---------- the reasons: each names what the builder can change ----------
{
  const seen = new Set(), rnd = (s => () => (s = (s * 48271) % 2147483647) / 2147483647)(77)
  let looked = 0, slow = 0
  for (let k = 0; k < 240; k++) {
    const id = IDS[k % 4], plan = R.FRT_PLANS[id]
    let g = R.frtBlank(id)
    for (let j = 0; j < 60; j++) { const got = R.frtDraw(id, g, Math.floor(rnd() * g.length), plan.pieces[Math.floor(rnd() * plan.pieces.length)]); if (got.grid && !got.lift) g = got.grid }
    if (!R.frtWayIn(g, plan.n)) continue
    const way = plain(R.frtRoute(g, plan.n, { fear: 8 }, 0)).map(x => x[0])
    plan.methods.forEach(m => {
      const from = process.hrtime.bigint()
      const sq = R.frtTry(id, g, m, way, k % 4)
      slow = Math.max(slow, Number(process.hrtime.bigint() - from) / 1e6)
      looked++
      assert(sq, `${id} ${m}: a way exists, the search finds one`)
      const why = plain(R.frtWhy(sq)), text = LANG['dune.frt.' + why.key]
      assert(text, why.key)
      assert.strictEqual(new Set(text.match(/%\d\$s/g)).size, why.args.length, why.key + ': as many holes as words')
      why.args.forEach(a => assert(typeof a == 'string' && a && !/undefined|NaN/.test(a), why.key + ' ' + a))
      why.cells.forEach(i => assert(i >= 0 && i < g.length))
      assert(sq.t <= R.FRT.time)
      assert.strictEqual(why.key.split('.')[0], sq.over == 'in' ? 'lost' : 'held')
      seen.add(why.key)
    })
  }
  ;['held.caught', 'lost.rifles', 'lost.ladders', 'lost.shadow', 'lost.scouts', 'lost.scouts_few', 'lost.rush'].forEach(key => assert(seen.has(key), key + ' is never said'))
  // a long way round: the sappers go straight on
  const long = '........./..H....../WWWWW.WWW/......##./.WWWWW##W/........./W##WWWWW./........./......E..'.split('/').join(''), sq = R.frtTry('store', long, 'sappers', [], 0), why = plain(R.frtWhy(sq))
  assert.strictEqual(why.key, 'lost.sappers')
  assert(sq.broken.length >= 1 && sq.broken.length <= 2 && sq.broken.every(i => long.charAt(i) == 'W' && sq.grid.charAt(i) == '.'))
  lang('lost.sappers')
  lang('held.late')
  console.log(`${looked} tries on forts drawn by chance, ${seen.size} reasons, the slowest ${slow.toFixed(0)} ms`)
}

// ---------- a gate: shut in time it stops a squad, and the clock beats it ----------
{
  let g = R.frtBlank('doors')
  // the water behind gates: walls all round it but one cell
  const n = 11, water = R.frtFind(g, 'H')[0]
  ;[water - n, water - 1, water + 1].forEach(i => { g = R.frtSwap(g, i, 'R') })
  g = R.frtSwap(g, water + n, 'g')
  const shut = {}; shut[water + n] = true
  const free = R.frtSquad('doors', g, 'rush', [], 0), held = R.frtSquad('doors', g, 'rush', [], 0)
  while (!free.over) R.frtStep(free, null)
  while (!held.over) R.frtStep(held, shut)
  assert.strictEqual(free.over, 'in')
  assert.strictEqual(held.over, 'late')
  assert(held.stops > 0)
  // and a rifle does not see through it
  const aim = R.frtSquad('doors', g, 'rifles', [], 0)
  while (!aim.over) R.frtStep(aim, shut)
  assert.strictEqual(aim.over, 'late')
}

// ---------- a player on the cells ----------
{
  const n = 9, blank = R.frtBlank('well'), start = R.frtFind(blank, 'E')[0], water = R.frtFind(blank, 'H')[0], none = {}
  let w = R.frtWalker()
  assert.strictEqual(R.frtWalk(blank, n, w, -1, true, 0.25, none), null)
  assert.strictEqual(w.t, 0, 'the clock waits for the first step')
  assert.strictEqual(R.frtWalk(blank, n, w, water, true, 0.25, none), 'back', 'one begins at a way in')
  w = R.frtWalker()
  R.frtWalk(blank, n, w, start, true, 0.25, none)
  assert.strictEqual(R.frtWalk(blank, n, w, water, true, 0.25, none), 'back', 'no leap over the fort')
  let g = R.frtSwap(blank, start - n, 'W')
  assert.strictEqual(R.frtWalk(g, n, w, start - n, true, 0.25, none), 'back', 'not through a wall')
  const shut = {}; shut[start - n] = true
  g = [-1, 1].reduce((a, k) => R.frtSwap(a, start - n + k, 'W'), blank)
  assert.strictEqual(R.frtWalk(g, n, w, start - 2 * n, true, 0.25, shut), 'back', 'nor through a shut gate')
  // three plates: the third is the last life
  g = [1, 2, 3].reduce((a, k) => R.frtSwap(a, start - k * n, 'p'), blank)
  w = R.frtWalker()
  R.frtWalk(g, n, w, start, true, 0.25, none)
  assert.strictEqual(R.frtWalk(g, n, w, start - n, true, 0.25, none), 'plate')
  for (let k = 0; k < 14; k++) R.frtWalk(g, n, w, start - n, false, 0.25, none)
  assert.strictEqual(w.lives, 2, 'nothing more while they catch their breath')
  assert.strictEqual(R.frtWalk(g, n, w, start - 2 * n, true, 0.25, none), 'plate')
  for (let k = 0; k < 14; k++) R.frtWalk(g, n, w, start - 2 * n, false, 0.25, none)
  assert.strictEqual(R.frtWalk(g, n, w, start - 3 * n, true, 0.25, none), 'out')
  assert.strictEqual(w.over, 'caught')
  // a leap keeps off a plate: feet up, nothing
  w = R.frtWalker()
  R.frtWalk(g, n, w, start, true, 0.25, none)
  assert.strictEqual(R.frtWalk(g, n, w, start - n, false, 0.25, none), null)
  // the clock
  w = R.frtWalker()
  R.frtWalk(blank, n, w, start, true, 0.25, none)
  let last = null
  for (let k = 0; k < 400 && !w.over; k++) last = R.frtWalk(blank, n, w, start, true, 0.25, none)
  assert.strictEqual(last, 'late')
  // the shadow does not turn in circles
  assert.deepStrictEqual(plain(R.frtStraight([5, 6, 7, 6, 5, 4])), [5, 4])
}
console.log('forts, the rules: ' + IDS.map(id => id + ' ' + R.frtMinutes(id) + ' min').join(', '))
