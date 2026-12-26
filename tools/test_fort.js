// The game side of the forts drawn by players, on a false server: node tools/test_fort.js
// The ground measured and given back, the touches, the crossing, the squads, one pay, repairs, an attack, roles, a restart, the operators.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, Entity, boot, player, seconds, tagged, read, GROUND, DIM } = require('./fake_game.js')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')

// ---------- the texts: each one in the code exists, in 11 languages ----------
{
  const code = read('dune_fort.js') + read('dune_fort_engine.js'), all = fs.readdirSync(LANGS).filter(f => /\.json$/.test(f))
  assert.strictEqual(all.length, 11)
  const keys = new Set((code.match(/'frt\.[a-z_.]+'/g) || []).map(k => k.slice(1, -1)).filter(k => !/\.$/.test(k)))
  assert(keys.size > 50)
  all.forEach(f => { const words = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8')); keys.forEach(k => assert(words['dune.' + k], f + ': ' + k)) })
}

// ---------- the game ----------
Object.assign(Entity.prototype, {
  getNavigation() { return { moveTo: (x, y, z, speed) => { assert([x, y, z, speed].every(isFinite)); this.nav = [x, z, speed] }, stop: () => { this.nav = null } } },
  getLookControl: () => ({ setLookAt(x, y, z) { assert([x, y, z].every(isFinite)) } })
})
;['goalSelector', 'targetSelector'].forEach(k => Object.defineProperty(Entity.prototype, k, { get() { return { removeAllGoals: () => { this.tame = true } } } }))
const FILES = ['dune_fort.js', 'dune_fort_engine.js']   // in the order of the game
const NAMES = ['FRT', 'FRT_PLANS', 'FRT_ANSWERS', 'FRT_BLOCKS', 'FRT_METHODS', 'frtMem', 'frtGo', 'frtTake', 'frtTool', 'frtCross', 'frtCall', 'frtMend', 'frtAttack', 'frtChange', 'frtLeave', 'frtOps', 'frtShow', 'frtList', 'frtTimes',
  'frtCounter', 'frtSpot', 'frtSize', 'frtAll', 'frtBlockAt', 'frtRoute', 'frtFind', 'frtPay', 'frtAttackPay', 'frtBlank', 'frtDoors', 'frtMeasure', 'frtLoad', 'frtSet', 'frtUnset']
const OPS = (() => {
  const code = read('dune_ops.js').replace(/\r/g, '')
  const line = n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] }
  const fn = n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] }
  return ['opsCmd', 'opsLoaded', 'opsHigh', 'OPS_SHARE', 'opsTime', 'opsFar', 'OPS_HANDS'].map(line).concat(['opsSoldiers', 'opsRoom', 'opsWhere', 'opsHandsOff'].map(fn),
    "const OPS_ARRAKIS = 'dune:arrakis'",
    "const opsBlockId = (s, dim, x, y, z) => y < 64 ? 'minecraft:stone' : String(s.getLevel(dim).getBlock(x, y, z).id)").join('\n')
})()
const extra = w => ({
  Date: { now: () => w.tick * 50 }, console: { warn: t => w.bad.push(String(t)), error: t => w.errors.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => w.towns.map(t => ({ getCenter: () => ({ getX: () => t[0], getZ: () => t[1] }) })) }) },
  Text: { of: k => { const t = { component: true, key: k, args: [], color: () => t, append: x => { t.args.push(x); return t } }; return t } },
  soundAt: (l, x, y, z, id) => { assert([x, y, z].every(isFinite) && /^minecraft:/.test(id)) },
  routesPay: (p, n) => { p.paid = (p.paid || 0) + n; p.pays = (p.pays || 0) + 1 }
})
function step(it, to, speed) {
  const dx = to[0] - it.x, dz = to[1] - it.z, far = Math.hypot(dx, dz)
  if (far > 0.05) { it.x += dx / far * Math.min(speed, far); it.z += dz / far * Math.min(speed, far) }
  return far
}
function up(game) {
  const { w } = game
  game.api = boot(w, FILES, NAMES, extra(w))
  vm.runInContext(OPS, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  w.players.forEach(p => { p.server = game.s })
  game.api.on['ServerEvents.tick'].unshift([() => {
    w.entities.forEach(en => { if (en.nav) step(en, en.nav, 0.2 * en.nav[2]) })
    if (game.bot) game.bot(game)
  }])
}
function person(w, name, x, z) {
  const p = player(w, name, x, z), flat = x => x && x.key ? [x.key].concat(...(x.args || []).map(flat)) : []
  p.tell = x => { p.told.push(...flat(x)) }
  p.setStatusMessage = x => { p.told.push(...flat(x)) }
  p.onGround = () => true
  p.isPassenger = () => false
  p.teleportTo = (a, b, c) => { assert([a, b, c].every(isFinite)); p.x = a; p.y = b; p.z = c }
  Object.defineProperty(p, 'block', { get: () => ({ pos: { x: p.x, y: p.y, z: p.z } }) })
  return p
}
function start(seed, names, hills) {
  const w = makeWorld(seed)
  Object.assign(w, { errors: [], claim: () => false, towns: [] })
  // a ground which rolls a little: one block here and there
  if (hills) for (let x = -150; x <= 150; x++) for (let z = -150; z <= 150; z++) if (Math.sin(x / 9) + Math.cos(z / 7) > 1.2) w.blocks[`${x},${GROUND},${z}`] = { id: 'minecraft:sandstone', box: null }
  const game = { w, P: names.map((n, i) => person(w, n, i * 2, 0)) }
  up(game)
  game.before = JSON.stringify(w.blocks)
  return game
}
const data = game => JSON.parse(game.w.data.dune_fort || '{"runs":[],"trash":[],"done":{},"owed":{},"forts":[],"drafts":{}}')
const runOf = (game, k) => data(game).runs[k || 0]
const told = (p, key) => p.told.indexOf('frt.' + key) >= 0
const go = (game, n) => seconds(game.w, game.api, n)
const until = (game, n, ok, what) => { for (let k = 0; k < n; k++) { if (ok()) return; go(game, 1) } assert(ok(), what + ': ' + game.P[0].told.slice(-6) + ' ' + game.w.errors) }
const clean = game => { assert.deepStrictEqual(game.w.bad, []); assert.deepStrictEqual(game.w.errors, []) }
const event = (game, name, p, x, y, z) => {
  let stopped = false
  game.api.fire(name, { server: game.s, player: p, block: { x, y, z, level: { dimension: DIM } }, cancel: () => { stopped = true } })
  return stopped
}
function touch(game, p, i) {
  const at = game.g.frtSpot(runOf(game), i)
  game.w.tick += 5
  assert(event(game, 'BlockEvents.rightClicked', p, at.x, at.y - 1, at.z), 'the click stays in the fort')
}
// stand beside the fort
function near(game, p, k) { const run = runOf(game, k); p.x = run.x - 4; p.z = run.z - 4; p.y = GROUND }
// what stands in the world is what the drawing says, nothing more
function same(game, k) {
  const run = runOf(game, k), { g, w } = game, was = JSON.parse(game.before), want = {}
  g.frtAll(run).forEach(a => { const y = a[1] - run.y, i = Math.floor((a[0] - run.x - 1) / 2) + Math.floor((a[2] - run.z - 1) / 2) * g.FRT_PLANS[run.plan].n
    const inside = a[0] > run.x && a[2] > run.z && a[0] < run.x + g.frtSize(run) - 1 && a[2] < run.z + g.frtSize(run) - 1
    if (!(inside && run.grid.charAt(i) == 'g' && y > 1)) want[a.join(',')] = g.frtBlockAt(run, a[0], a[1], a[2]) })
  const now = {}
  Object.keys(w.blocks).filter(x => !was[x]).forEach(x => { now[x] = w.blocks[x].id })
  Object.keys(was).forEach(x => assert(w.blocks[x] && w.blocks[x].id == was[x].id, 'the ground itself is not touched'))
  assert.deepStrictEqual(now, want)
}
function open(game, plan, p, forced) {
  p = p || game.P[0]
  game.g.frtGo(game.s, p, plan, forced)
  assert(runOf(game), 'a ground: ' + p.told.slice(-3))
  until(game, 60, () => runOf(game).phase != 'lay', 'laid')
  game.P.forEach(q => near(game, q))
}
function draw(game, p, grid) {
  const { g } = game, run = runOf(game), CH = {}
  Object.keys(g.PIECES || {}).forEach(k => { CH[g.PIECES[k]] = k })
  const names = vm.runInContext('Object.keys(FRT_PIECES).map(k => [k, FRT_PIECES[k].ch])', game.api.ctx)
  for (let i = 0; i < grid.length; i++) {
    const want = grid.charAt(i), have = run.grid.charAt(i), it = names.find(x => x[1] == want)
    if (want == have) continue
    if (names.some(x => x[1] == have)) touch(game, p, i)
    if (it) { g.frtTool(game.s, p, it[0]); touch(game, p, i) }
  }
  assert.strictEqual(runOf(game).grid, grid, p.told.slice(-4) + '')
}
// a player who walks the wary way, cell by cell. Those of `who` walk; the others stand
function walkers(game, who, k) {
  const run = runOf(game, k), n = game.g.FRT_PLANS[run.plan].n
  const route = JSON.parse(JSON.stringify(game.g.frtRoute(run.grid, n, { fear: 8, wait: true }, 0))).map(x => x[0]), at = {}
  game.bot = () => {
    const now = runOf(game, k), walks = game.g.frtMem.walks[run.num]
    who.forEach(p => {
      const w = walks && walks.of[p.uuid]
      if (!w || w.over || walks.wait) return
      p.y = run.y + 1
      const i = at[p.uuid] || 0
      if (i >= route.length) return
      const to = game.g.frtSpot(run, route[i])
      if (step(p, [to.x, to.z], 0.21) < 0.3) at[p.uuid] = i + 1
    })
  }
}
function cross(game, p) {
  game.g.frtCross(game.s, p)
  assert.strictEqual(runOf(game).phase, 'cross', p.told.slice(-3) + '')
  walkers(game, [p])
  until(game, 100, () => runOf(game).phase != 'cross', 'crossed')
  game.bot = null
}
// called once those it has held have looked at the new drawing
function call(game, p) {
  until(game, 20, () => !game.g.frtMem.study[runOf(game).num], 'studied')
  game.g.frtCall(game.s, p)
  until(game, 20, () => runOf(game).phase == 'raid', 'the squad comes')
}
function squad(game, p) {
  p.told.length = 0
  call(game, p)
  let most = 0
  until(game, 100, () => { most = Math.max(most, tagged(game.w, 'frt').length); return runOf(game).phase != 'raid' }, 'the squad is done')
  assert(most > 0 && most <= 6, 'a few soldiers: ' + most)
  assert.strictEqual(tagged(game.w, 'frt').length, 0, 'they leave')
  return told(p, 'held')
}
const answer = (game, plan) => game.g.FRT_ANSWERS[plan].join('')
const given = game => assert.strictEqual(JSON.stringify(game.w.blocks), game.before, 'the ground is given back')
function leave(game, p) {
  game.g.frtLeave(game.s, p || game.P[0])
  // nothing goes while somebody stands there
  go(game, 5)
  game.P.forEach(q => { q.x = 0; q.z = 0; q.y = GROUND })
  go(game, 40)
  given(game)
}

// ---------- each plan, alone: draw, cross, hold all squads, be paid once ----------
const spent = []
;['well', 'store', 'doors', 'heart'].forEach((plan, k) => {
  const game = start(11 + k, ['Aya'], k % 2 == 1), p = game.P[0], { g, s, w } = game
  if (k) { g.frtGo(s, p, plan, false); assert(told(p, 'no.before')); assert(!runOf(game)) }
  open(game, plan, p, k > 0)
  same(game)
  draw(game, p, answer(game, plan))
  same(game)
  g.frtCall(s, p)
  assert(told(p, 'no.cross'), 'a fort nobody has crossed is not tried')
  cross(game, p)
  assert.strictEqual(runOf(game).phase, 'ready', p.told.slice(-6) + '')
  const count = g.FRT_PLANS[plan].methods.length
  for (let m = 0; m < count; m++) {
    near(game, p)
    assert(squad(game, p), plan + ' holds: ' + p.told.slice(-6))
    if (runOf(game).was) { g.frtMend(s, p); assert.strictEqual(runOf(game).phase, 'ready') }
    same(game)
  }
  assert(runOf(game).proved)
  assert.strictEqual(p.paid, g.frtPay(plan, 0))
  assert.strictEqual(p.pays, 1)
  assert(g.frtTimes(s, p))
  g.frtShow(s, p)
  spent.push(plan + ' ' + Math.round(runOf(game).sec) + ' s')
  leave(game)
  g.frtList(s, p)
  // again: no second pay
  g.frtGo(s, p, plan, false)
  if (k == 0) {
    until(game, 60, () => runOf(game).phase != 'lay', 'laid again')
    assert.strictEqual(runOf(game).grid, g.frtBlank(plan), 'from bare ground')
    near(game, p)
    g.frtOps(s, p, 'answer')
    g.frtOps(s, p, 'skip')
    for (let m = 0; m < count; m++) { call(game, p); g.frtOps(s, p, 'skip'); if (runOf(game).was) g.frtMend(s, p) }
    assert(runOf(game).proved)
    go(game, 30)
    assert.strictEqual(p.pays, 1, 'paid once')
    assert.strictEqual(data(game).forts.length, 1, 'one fort of each plan')
    leave(game)
  }
  clean(game)
})

// ---------- a fort which falls: a reason, an idea, marks; the drawing is kept; hands off ----------
{
  const game = start(31, ['Aya', 'Bek']), [p, q] = game.P, { g, s, w } = game
  open(game, 'well', p)
  cross(game, p)
  assert(!squad(game, p), 'bare ground does not hold')
  assert(told(p, 'lost') && p.told.some(k => /^frt\.idea\./.test(k)) && p.told.some(k => /^frt\.lost\./.test(k)))
  assert(!p.paid)
  const run = runOf(game), n = g.FRT_PLANS.well.n, free = run.grid.indexOf('.')
  // another hand draws nothing, takes nothing, puts nothing
  touch(game, q, free)
  assert.strictEqual(runOf(game).grid, run.grid)
  const at = g.frtSpot(run, 0)
  assert(event(game, 'BlockEvents.broken', q, at.x, run.y, at.z) && event(game, 'BlockEvents.placed', p, at.x, run.y + 3, at.z))
  assert(!event(game, 'BlockEvents.broken', q, run.x - 12, GROUND - 1, run.z - 12), 'the rest of the world is free')
  // a body in the cell keeps a wall away
  g.frtTool(s, p, 'wall')
  const spot = g.frtSpot(run, free)
  q.x = spot.x; q.y = spot.y; q.z = spot.z
  touch(game, p, free)
  assert(told(p, 'no.body'))
  near(game, q)
  touch(game, p, free)
  assert.strictEqual(runOf(game).grid.charAt(free), 'W')
  assert.strictEqual(runOf(game).phase, 'draw', 'to cross again')
  same(game)
  const kept = runOf(game).grid
  // a stranger's block in our place stays
  const odd = `${spot.x},${run.y + 2},${spot.z}`
  w.blocks[odd] = { id: 'minecraft:diamond_block', box: null }
  g.frtLeave(s, p)
  q.x = q.z = p.x = p.z = 0
  go(game, 40)
  assert.strictEqual(w.blocks[odd].id, 'minecraft:diamond_block')
  delete w.blocks[odd]
  given(game)
  open(game, 'well', p)
  assert.strictEqual(runOf(game).grid, kept, 'the drawing waits')
  assert.strictEqual(runOf(game).fails, 1, 'the failures too')
  leave(game)
  clean(game)
}

// ---------- the sappers: walls down, mended, the crossing still counts ----------
{
  const game = start(37, ['Aya']), p = game.P[0], { g, s } = game
  const plan = Object.keys(g.FRT_PLANS).find(id => g.FRT_PLANS[id].methods.indexOf('sappers') >= 0)
  open(game, plan, p, true)
  g.frtOps(s, p, 'answer')
  // a long way round: the straight way is through the walls
  const LONG = '........./..H....../WWWWW.WWW/......##./.WWWWW##W/........./W##WWWWW./........./......E..'.split('/').join('')
  assert.strictEqual(plan, 'store')
  const grid = LONG
  draw(game, p, grid)
  cross(game, p)
  let broken = false
  for (let k = 0; k < 6 && !broken; k++) {
    call(game, p)
    if (g.frtMem.raids[runOf(game).num].m != 'sappers') { g.frtOps(s, p, 'skip'); continue }
    until(game, 100, () => runOf(game).phase != 'raid', 'sappers')
    broken = !!runOf(game).was
    if (!broken) break
  }
  assert(broken, 'the sappers brought a wall down')
  same(game)
  assert.strictEqual(runOf(game).phase, 'draw')
  g.frtMend(s, p)
  assert.strictEqual(runOf(game).grid, grid)
  assert.strictEqual(runOf(game).phase, 'ready')
  same(game)
  leave(game)
  clean(game)
}

// ---------- three players: an attack, gates kept by the builder, the pay, the roles change ----------
{
  const game = start(41, ['Aya', 'Bek', 'Cid']), [a, b, c] = game.P, { g, s, w } = game
  open(game, 'doors', a, true)
  g.frtOps(s, a, 'answer')
  g.frtOps(s, a, 'skip')
  assert.strictEqual(runOf(game).phase, 'ready')
  // the gate: shut for a while, then it rests; never on somebody
  const gate = runOf(game).grid.indexOf('g'), bars = () => { const at = g.frtSpot(runOf(game), gate); return w.blocks[`${at.x},${at.y + 1},${at.z}`] }
  g.frtAttack(s, a)
  assert(told(a, 'no.own'), 'not against oneself')
  g.frtAttack(s, b)
  g.frtAttack(s, c)
  assert(told(a, 'siege.joined'))
  assert(!bars())
  touch(game, a, gate)
  assert(bars() && bars().id == g.FRT_BLOCKS.bars, 'shut')
  touch(game, b, gate)
  go(game, g.FRT.shut + 1)
  assert(!bars(), 'open again')
  touch(game, a, gate)
  assert(told(a, 'gate.rest') && !bars())
  walkers(game, [b])
  until(game, 220, () => runOf(game).phase == 'ready', 'the attack ends')
  game.bot = null
  assert(!b.paid && !c.paid, 'a fort which is not proved pays nothing')
  near(game, b)
  // proved: it pays the attackers, once, never its builder
  const count = g.FRT_PLANS.doors.methods.length
  for (let m = 0; m < count; m++) { call(game, a); g.frtOps(s, a, 'skip'); if (runOf(game).was) g.frtMend(s, a) }
  assert(runOf(game).proved)
  const pay = a.paid
  for (let k = 0; k < 2; k++) {
    game.P.forEach(q => near(game, q))
    g.frtAttack(s, b)
    walkers(game, [b])
    until(game, 220, () => runOf(game).phase == 'ready', 'the attack ends')
    game.bot = null
    assert(told(b, 'siege.taken'), b.told.slice(-8) + '')
  }
  assert(b.paid > 0 && b.pays == 1, 'once')
  assert.strictEqual(a.paid, pay)
  assert.deepStrictEqual([data(game).forts[0].tries, data(game).forts[0].taken], [2, 2])
  // the roles change
  game.P.forEach(q => near(game, q))
  g.frtChange(s, a)
  assert.strictEqual(runOf(game).owner, b.uuid)
  assert.strictEqual(runOf(game).grid, g.frtBlank('doors'))
  same(game)
  // the fort of Aya is on the list: Cid takes it far from there
  c.x = -20; c.z = -20; c.y = GROUND
  g.frtTake(s, a, data(game).forts[0].num)
  assert(told(a, 'no.own'))
  g.frtTake(s, c, data(game).forts[0].num)
  until(game, 60, () => runOf(game, 1) && runOf(game, 1).phase == 'ready', 'the fort of Aya stands')
  near(game, c, 1)
  g.frtShow(s, c)
  g.frtAttack(s, c)
  walkers(game, [c], 1)
  until(game, 220, () => runOf(game, 1).phase == 'ready', 'the attack ends')
  game.bot = null
  assert(told(c, 'siege.taken') || told(c, 'siege.held'))
  g.frtLeave(s, c)
  leave(game, b)
  clean(game)
}

// ---------- a restart in the middle of a raid; its owner leaves, dies, comes back ----------
{
  const game = start(53, ['Aya']), p = game.P[0], { w } = game
  open(game, 'well', p)
  draw(game, p, answer(game, 'well'))
  cross(game, p)
  game.g.frtCall(game.s, p)
  until(game, 20, () => tagged(w, 'frt').length > 0, 'soldiers')
  up(game)
  go(game, 3)
  assert.strictEqual(tagged(w, 'frt').length, 0, 'no soldier without a leader')
  assert.strictEqual(runOf(game).phase, 'ready')
  same(game)
  // gone in the middle of a raid
  call(game, p)
  go(game, 2)
  w.players.length = 0
  go(game, 5)
  assert.strictEqual(runOf(game).phase, 'ready')
  assert(!runOf(game).held.rush || runOf(game).held.rush == 1)
  go(game, 620)
  assert(!runOf(game), 'the ground is not kept for ever')
  assert(data(game).drafts[p.uuid].well.grid == answer(game, 'well'), 'the drawing is')
  w.players.push(p)
  p.x = p.z = 0
  go(game, 60)
  given(game)
  // dead while crossing
  open(game, 'well', p)
  game.g.frtCross(game.s, p)
  p.alive = false
  go(game, 3)
  assert.strictEqual(runOf(game).phase, 'draw')
  p.alive = true
  near(game, p)
  // the operators begin again
  game.g.frtOps(game.s, p, 'reset')
  assert.strictEqual(data(game).runs.length, 0)
  p.x = p.z = 0
  go(game, 60)
  given(game)
  clean(game)
}

// ---------- the real relief of Arrakis: a slope of ten blocks under the fort, a foot, stairs, and the slope given back as it was ----------
{
  const game = start(67, ['Aya']), p = game.P[0], { g, s, w } = game
  // one block up every `every` blocks to the south; only what the fort puts is really in the list
  const slope = every => {
    const rock = { id: 'minecraft:sandstone', box: null }
    w.blocks = new Proxy({}, { get: (own, k) => {
      if (own[k] || typeof k != 'string') return own[k]
      const at = k.split(',').map(Number)
      return at.length == 3 && at[1] >= GROUND && at[1] < GROUND + Math.floor((at[2] + 150) / every) ? rock : undefined
    } })
    p.y = GROUND + Math.floor(150 / every)
    return JSON.stringify(w.blocks)
  }
  slope(1)
  g.frtGo(s, p, 'well', false)
  assert(told(p, 'no.steep') && !runOf(game), 'a cliff is refused, and the towns are not blamed')
  const before = slope(2)
  g.frtGo(s, p, 'well', false)
  const run = runOf(game)
  assert(run, 'a slope takes a fort: ' + p.told.slice(-3))
  assert(run.y - Math.min(...run.low) >= 8, 'it is a real slope')
  until(game, 120, () => runOf(game).phase != 'lay', 'the fort is laid')
  g.frtAll(runOf(game)).forEach(a => assert(a[1] <= run.y || w.blocks[a.join()], 'nothing missing'))
  g.frtDoors(run).forEach(d => {
    const mine = run.steps.filter(a => (a[1] < run.z) == (d.dz < 0) && Math.abs(a[0] - run.x - 1.5 - 2 * d.c) < 1)
    const far = mine.map(a => a[3]).sort((a, b) => b - a)
    far.forEach((y, i) => assert(y == run.y - 1 - Math.floor(i / 2), 'one block down at each step'))
  })
  g.frtLeave ? g.frtLeave(s, p) : g.frtClose(s, g.frtLoad(s), g.frtLoad(s).runs[0], 'frt.closed')
  p.x = run.x - 40
  until(game, 200, () => !data(game).trash.length, 'the slope is given back')
  assert.strictEqual(JSON.stringify(w.blocks), before, 'exactly as it was')
  clean(game)
}
// ---------- a way in which leads nowhere: a wall of rock across the foot of the stairs, then the same wall with a gap ----------
{
  const game = start(71, ['Aya']), { g, s, w } = game, rock = { id: 'minecraft:sandstone', box: null }
  let gap = false
  // flat, and four blocks high all around at 6 blocks from the rim
  const x0 = 20, z0 = 20, size = g.frtSize({ plan: 'well' })
  const wall = (x, z) => Math.max(x0 - x, z0 - z, x - x0 - size + 1, z - z0 - size + 1) == 6 && !(gap && x == x0 - 6 && z == z0 + 3)
  w.blocks = new Proxy({}, { get: (own, k) => {
    if (own[k] || typeof k != 'string') return own[k]
    const at = k.split(',').map(Number)
    return at.length == 3 && at[1] >= GROUND && at[1] < GROUND + 4 && wall(at[0], at[2]) ? rock : undefined
  } })
  const measure = () => g.frtMeasure(s, g.frtLoad(s), String(game.P[0].level.dimension), 'well', x0, z0, [], true)
  assert.strictEqual(measure(), null, 'shut in on every side: refused')
  gap = true
  assert(measure(), 'one gap is enough, wherever it is')
}
// ---------- a dead bush under the floor stays where it is; one at the height of the floor, or a cactus, refuses the ground ----------
{
  const game = start(73, ['Aya']), { g, s, w } = game, x0 = 20, z0 = 20, dim = String(game.P[0].level.dimension), at = (x, y, z) => [x, y, z].join()
  const measure = () => g.frtMeasure(s, g.frtLoad(s), dim, 'well', x0, z0, [], true)
  const bush = { id: 'minecraft:dead_bush', box: null, soft: true }, stone = { id: 'minecraft:sandstone', box: null }
  assert(measure(), 'flat and bare')
  w.blocks[at(x0 + 5, GROUND, z0 + 5)] = bush
  assert.strictEqual(measure(), null, 'the bush would stand in the floor')
  w.blocks[at(x0 + 9, GROUND, z0 + 9)] = stone
  const run = measure()
  assert(run && run.y == GROUND + 1, 'one block lower than the floor: hidden')
  g.frtAll(run).forEach(a => g.frtSet(s, run, a[0], a[1], a[2]))
  assert.strictEqual(w.blocks[at(x0 + 5, GROUND, z0 + 5)], bush, 'the plant is not replaced')
  assert(w.blocks[at(x0 + 5, GROUND + 1, z0 + 5)], 'and there is a floor above it')
  g.frtAll(run).forEach(a => g.frtUnset(s, run, a[0], a[1], a[2]))
  assert.strictEqual(w.blocks[at(x0 + 5, GROUND, z0 + 5)], bush, 'still there afterwards')
  w.blocks[at(x0 + 5, GROUND, z0 + 5)] = { id: 'minecraft:cactus', box: null }
  assert.strictEqual(measure(), null, 'a cactus would break')
}
// ---------- no ground: towns, claims, a house; and nothing done when no fort is open ----------
{
  const game = start(61, ['Aya']), p = game.P[0], { g, s, w } = game
  go(game, 3)
  const before = w.commands
  go(game, 60)
  assert.strictEqual(w.commands, before, 'no fort, no work')
  w.towns = [[0, 0]]
  g.frtGo(s, p, 'well', false)
  assert(told(p, 'no.site') && !runOf(game))
  w.towns = []
  w.claim = () => true
  g.frtGo(s, p, 'well', false)
  assert(!runOf(game))
  w.claim = () => false
  for (let x = -150; x <= 150; x += 6) for (let z = -150; z <= 150; z += 6) w.blocks[`${x},${GROUND},${z}`] = { id: 'minecraft:oak_planks', box: null }
  g.frtGo(s, p, 'well', false)
  assert(!runOf(game), 'never over what is built')
  g.frtCounter(s, p)
  clean(game)
}
console.log('forts on a false server: ' + spent.join(', ') + ' (without the thinking)')
