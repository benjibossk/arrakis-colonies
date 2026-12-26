// The crossings (dune_crossing.js) on the false server of tools/fake_game.js: every problem and every way to its end,
// what is put in the world and taken back, the pack, and everything that can cut a crossing short.
const assert = require('assert'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, kill, tagged, read, GROUND, DIM } = require('./fake_game')
const FILES = ['dune_crossing_engine.js', 'dune_follow.js', 'dune_crossing.js']
const NAMES = ['CRS', 'CRS_ITEMS', 'CRS_KIT', 'CRS_ROUTES', 'CRS_PROBLEMS', 'crsLoad', 'crsSave', 'crsGo', 'crsTake', 'crsAnswer', 'crsDrop', 'crsProblem', 'crsShow', 'crsRead', 'crsCounter', 'crsTimes', 'crsWeighShow',
  'crsNow', 'crsSpot', 'crsPoint', 'crsQuestion', 'crsRope', 'crsRock', 'crsAlong', 'crsCap', 'crsWeigh', 'crsMem', 'crsSettle']
// the real helpers of the missions, without the missions
const OPS = (() => {
  const code = read('dune_ops.js').replace(/\r/g, '')
  const line = n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] }
  const fn = n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] }
  return ['opsCmd', 'opsLoaded', 'opsHigh', 'OPS_SHARE', 'opsTime', 'opsFar', 'OPS_HANDS'].map(line).concat(['opsSoldiers', 'opsRoom', 'opsWhere', 'opsHandsOff'].map(fn),
    "const OPS_ARRAKIS = 'dune:arrakis', OPS_GIEDI = 'dune:giedi_prime'",
    // the false ground is empty: here it is sand, or what the test wants
    'const opsBlockId = (s, dim, x, y, z) => y < 64 ? String(CRS_TEST.ground) : String(s.getLevel(dim).getBlock(x, y, z).id)').join('\n')
})()

const extra = w => ({
  Date: { now: () => w.tick * 50 }, CRS_TEST: w.test, console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.test.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => w.test.towns.map(t => ({ getCenter: () => ({ getX: () => t[0], getZ: () => t[1] }) })) }) },
  AttachmentUtil: { getThirstAttachment: p => ({ getHydrationLevel: () => p.water, setHydrationLevel: n => { p.water = n }, setDirty() {} }) },
  hydrate: (p, n) => { p.water = Math.min(20, p.water + n) }, callWorm: (p, kind) => { w.worms.push(kind) }, planTeam: p => p.team || [p.uuid],
  routesPay: (p, n) => { p.paid = (p.paid || 0) + n }
})
function start(seed, names, x, z) {
  const w = makeWorld(seed)
  w.test = { ground: 'minecraft:sand', claim: () => false, towns: [] }
  w.worms = []
  const game = { w, P: names.map((n, i) => person(w, n, (x || 0) + i * 2, z || 0)) }
  if (names.length > 1) game.P.forEach(p => { p.team = game.P.map(q => q.uuid) })
  up(game)
  return game
}
function up(game) {
  game.api = boot(game.w, FILES, NAMES, extra(game.w))
  vm.runInContext(OPS, game.api.ctx)
  game.g = game.api.g
  game.w.at = game.api.blockAt
  game.s = game.api.s
  game.P.forEach(p => { p.server = game.s })
}
// the server stops and comes back: soldiers are kept in their chunks
function again(game) {
  const saved = game.w.entities
  game.w.entities = []
  game.w.later = []
  up(game)
  saved.forEach(en => game.api.join(en))
}
function person(w, name, x, z) {
  const p = player(w, name, x, z)
  Object.assign(p, { water: 20, sky: true, crouch: false, using: '', stand: true })
  p.getInventory = () => {
    const slots = []
    Object.keys(p.items).forEach(id => { for (let n = p.items[id]; n > 0; n -= 64) slots.push({ id, n: Math.min(64, n) }) })
    return { getContainerSize: () => 41, getItem: i => { const k = i < 36 ? i : i == 40 ? 36 : -1, it = slots[k]; return { id: it ? it.id : 'minecraft:air', isEmpty: () => !it, getCount: () => it ? it.n : 0 } } }
  }
  p.isSprinting = () => false
  p.isCrouching = () => p.crouch
  p.isUsingItem = () => !!p.using
  p.getUseItem = () => ({ id: p.using })
  Object.defineProperty(p, 'block', { get: () => ({ pos: { x: p.x, y: p.y, z: p.z } }) })
  p.level.canSeeSky = () => p.sky
  p.level.getBlock = (bx, y, bz) => p.tent ? { id: 'dune:stilltent' } : w.at(bx, y, bz)
  return p
}
const data = game => JSON.parse(game.w.data.dune_crossing || '{"runs":[],"trash":[],"done":{},"owed":{},"ways":{}}')
const runOf = game => data(game).runs[0]
const ALL = () => ({ 'dune:literjon': 9, 'minecraft:lead': 5, 'minecraft:spyglass': 1, 'minecraft:compass': 1, 'dune:stilltent': 1, 'dune_worms:thumper': 5, 'legendarysurvivaloverhaul:bandage': 5, 'minecraft:leather': 10, 'dunemm:spice': 20, 'dune:solari': 200 })
const walkTo = (p, at, speed) => {
  const dx = at[0] + 0.5 - p.x, dz = at[1] + 0.5 - p.z, far = Math.hypot(dx, dz)
  if (far < 0.01) return
  p.x += dx / far * Math.min(speed, far)
  p.z += dz / far * Math.min(speed, far)
}
function click(game, p, at) {
  const [x, y, z] = at.split(' ').map(Number)
  let stopped = false
  game.api.fire('BlockEvents.rightClicked', { server: game.s, player: p, block: { x, y, z, level: { dimension: DIM } }, cancel: () => { stopped = true } })
  assert(stopped, 'a click on a block of the crossing is ours')
}
const spotOf = (leg, role) => Object.keys(leg.spots).find(k => leg.spots[k] == role)
// one second of players who know what they do. how: { way, wrong } wrong: fail on purpose
function act(game, how) {
  const { w, P, g, s } = game, run = runOf(game)
  if (!run) return false
  const leg = run.leg, a = run.pts[run.i], b = run.pts[run.i + 1], now = g.crsNow(leg), lead = P[0]
  P.forEach(p => { p.y = GROUND; p.sky = true; p.tent = false; p.crouch = false; p.using = '' })
  const all = (at, speed) => P.forEach((p, i) => walkTo(p, [at[0] + (i % 2), at[1]], speed))
  w.entities.forEach(en => { if (en.order == 'follow' && en.distanceToEntity(lead) < 32) en.to = { x: lead.x, z: lead.z } })
  if (leg.solved) { all(b, 5); return true }
  if (!leg.way) {
    if (leg.ready) { const at = lead.told.length; g.crsTake(s, lead, how.way(leg.kind)); if (!runOf(game).leg.way) assert.fail('refused: ' + leg.kind + ' ' + lead.told.slice(at)) }
    else all(a, 5)
    return true
  }
  if (!now) return true
  const at = f => g.crsSpot(a, b, f, 0)
  if (how.wrong) {
    if (now.do == 'gust') return true
    if (now.do == 'race' || now.do == 'dash') return true
    if (now.do == 'quiet') { const f = g.crsAlong(a, b, lead.x, lead.z); all(leg.fails && f > 0.6 ? a : b, 5); return true }
    if (now.do == 'pick') { const k = Object.keys(leg.spots).find(x => /^pick/.test(leg.spots[x]) && leg.spots[x] != 'pick ' + leg.hide.right); if (k) { click(game, lead, k); return true } }
    if (now.do == 'unseen') { all(leg.back ? a : b, 5); return true }
    if (now.do == 'quiz') { const q = g.crsQuestion(leg.seed, leg.asked); g.crsAnswer(s, lead, leg.asked, (q.right + 1) % 3); return true }
    if (now.do == 'escort') { const mate = tagged(w, 'crs_mate')[0]; if (mate) kill(w, game.api, mate); return true }
  }
  if (now.do == 'top') {
    if (leg.todo.length) return true
    const r = leg.rock, block = (x, y, z) => (w.blocks[x + ',' + y + ',' + z] || {}).id
    if (leg.way == 'rope') g.crsRope(r.high, r.low).forEach(c => { if (r.y + c[1] >= GROUND) assert.equal(block(r.x + c[0], r.y + c[1], r.z + c[2]), 'minecraft:ladder') })
    assert.equal(block(r.x, r.y + r.high - 1, r.z), 'minecraft:sandstone')
    P[0].x = r.x + 0.5; P[0].z = r.z + 0.5; P[0].y = r.y + r.high
  } else if (now.do == 'go') all(g.crsPoint(run, now), 5)
  else if (now.do == 'gust') P.forEach(p => { p.sky = false; p.tent = now.cover == 'tent' })
  else if (now.do == 'race' || now.do == 'dash') all(b, 5.6)
  else if (now.do == 'quiet') { P.forEach(p => { p.crouch = true }); all(b, 2) }
  else if (now.do == 'find') { const h = leg.hide.heaps[leg.hide.right]; all([leg.hide.at[0] + h[0], leg.hide.at[1] + h[1]], 5) }
  else if (now.do == 'pick') { const k = spotOf(leg, 'pick ' + leg.hide.right); if (k) { const at = k.split(' ').map(Number); if (Math.hypot(lead.x - at[0], lead.z - at[2]) > 4) all([at[0], at[2]], 5); else click(game, lead, k) } else all(at(0.9), 5) }
  else if (now.do == 'escort') all(leg.last && Math.hypot(lead.x - leg.last[0], lead.z - leg.last[1]) > 25 ? leg.last : b, 4)
  else if (now.do == 'kill') { all(at(0.4), 5); const foe = tagged(w, 'crs_foe')[0]; if (foe) kill(w, game.api, foe) }
  else if (now.do == 'unseen') { const f = g.crsAlong(a, b, lead.x, lead.z); all(leg.back ? a : g.crsSpot(a, b, Math.min(1, f + 0.1), f > 0.8 ? 0 : 32), 5) }
  else if (now.do == 'aim') {
    const top = leg.tops['pick ' + leg.hide.right]
    if (!top) all(at(0.7), 5)
    else { const d = [top[0] + 0.5 - lead.x, top[1] - lead.y - 1.6, top[2] + 0.5 - lead.z], n = Math.hypot(...d); lead.look = d.map(v => v / n); lead.using = 'minecraft:spyglass' }
  } else if (now.do == 'quiz') g.crsAnswer(s, lead, leg.asked, g.crsQuestion(leg.seed, leg.asked).right)
  return true
}
const clean = (game, what) => assert.deepEqual(game.w.bad, [], what)
// walks past every place of the crossing, then away: nothing of ours may be left
function leave(game, what) {
  const { w, P, api } = game
  for (let n = 0; n < 40 && data(game).trash.length; n++) {
    const m = data(game).trash[0][0]
    P.forEach(p => { p.x = m[1] + 40; p.z = m[3] })
    seconds(w, api, 5)
  }
  assert.deepEqual(data(game).trash, [], what + ': taken back')
  assert.deepEqual(Object.keys(w.blocks).filter(k => !w.blocks[k].mine), [], what + ': nothing left in the world')
  assert.deepEqual(tagged(w, 'crs').length, 0, what + ': nobody left')
}
const KINDS = Object.keys(start(1, ['a']).g.CRS_PROBLEMS)
const tests = []
const test = (name, fn) => tests.push([name, fn])
const go = (game, id) => { game.g.crsGo(game.s, game.P[0], id, true); assert(runOf(game), 'left: ' + game.P[0].told) }
const force = (game, kind) => { game.g.crsProblem(game.s, game.P[0], kind); assert.equal(runOf(game).leg.kind, kind) }
// plays until the leg is over
function leg(game, how, limit) {
  assert(runOf(game), 'no crossing')
  const i = runOf(game).i
  let n = 0
  seconds(game.w, game.api, limit || 400, () => { n++; act(game, how); const run = runOf(game); return !!run && run.i == i })
  const run = runOf(game)
  assert(!run || run.i != i, 'leg not over: ' + JSON.stringify(run ? Object.assign({}, run.leg, { spots: 0, todo: run.leg.todo.length }) : 0).slice(0, 500))
  return n
}

test('every way of every problem ends, alone and four together, and costs what is written', () => {
  KINDS.forEach((kind, k) => {
    Object.keys(start(1, ['a']).g.CRS_PROBLEMS[kind].ways).forEach((way, j) => [1, 4].forEach(size => {
      const game = start(17 + k * 31 + j * 7 + size, ['a', 'b', 'c', 'd'].slice(0, size)), rule = game.g.CRS_PROBLEMS[kind].ways[way], what = kind + '.' + way + ' x' + size
      game.P[0].items = ALL()
      go(game, 'pan')
      force(game, kind)
      const before = Object.assign({}, game.P[0].items)
      try { leg(game, { way: () => way }) } catch (err) { err.message = what + ': ' + err.message; throw err }
      const done = runOf(game).done[0]
      assert.deepEqual([done.kind, done.way, done.pay], [kind, way, rule.pay], what)
      const used = {}
      Object.keys(before).forEach(id => { if (before[id] != game.P[0].items[id]) used[id] = before[id] - game.P[0].items[id] })
      const want = rule.need && rule.need[2] == 'use' ? { [game.g.CRS_ITEMS[rule.need[0]].id]: rule.need[1] } : {}
      assert.deepEqual(used, want, what + ': the pack')
      game.g.crsDrop(game.s, game.P[0], true)
      game.P.slice(1).forEach(p => game.g.crsDrop(game.s, p, true))
      assert.equal(data(game).runs.length, 0)
      leave(game, what)
      clean(game, what)
    }))
  })
})
test('players who do everything wrong still reach the end, for less', () => {
  let failed = 0
  KINDS.forEach((kind, k) => Object.keys(start(1, ['a']).g.CRS_PROBLEMS[kind].ways).forEach((way, j) => {
    const game = start(900 + k * 13 + j, ['a']), rule = game.g.CRS_PROBLEMS[kind].ways[way]
    game.P[0].items = ALL()
    go(game, 'pan')
    force(game, kind)
    leg(game, { way: () => way, wrong: true }, 900)
    const pay = runOf(game).done[0].pay
    if (pay < rule.pay) failed++
    assert(game.P[0].water >= 2, 'never dies of thirst by a crossing')
    clean(game, kind + '.' + way)
  }))
  assert(failed >= 11, 'ways that can go wrong did: ' + failed)
})
test('nine whole crossings with the smallest pack: paid once each, never again', () => {
  const game = start(5, ['a']), p = game.P[0], free = kind => Object.keys(game.g.CRS_PROBLEMS[kind].ways).find(n => !game.g.CRS_PROBLEMS[kind].ways[n].need)
  let had = 0
  Object.keys(game.g.CRS_ROUTES).forEach(id => {
    p.water = 20
    go(game, id)
    let turns = 0
    while (runOf(game) && turns++ < 5) { leg(game, { way: free }); p.water = 20 }
    assert(!runOf(game), id)
    assert(p.paid > had, id + ' is paid')
    had = p.paid
    leave(game, id)
  })
  go(game, 'pan')
  for (let i = 0; i < 5; i++) { p.water = 20; leg(game, { way: free }) }
  assert.equal(p.paid, had, 'the second time gives nothing')
  assert.equal(Object.keys(p.items).length, 0)
  clean(game)
})
test('a pack too heavy does not leave, and nothing is touched', () => {
  const game = start(3, ['a', 'b']), [a, b] = game.P
  a.items = { 'dune:literjon': 2 }
  b.items = { 'dune:literjon': 30 }
  game.g.crsGo(game.s, a, 'pan', false)
  assert(!runOf(game) && a.told.indexOf('crs.no.weight') >= 0 && b.told.indexOf('crs.no.weight') >= 0)
  assert.deepEqual([a.items, b.items], [{ 'dune:literjon': 2 }, { 'dune:literjon': 30 }])
  game.g.crsWeighShow(game.s, b, 'pan')
  b.items = {}
  game.g.crsGo(game.s, a, 'pan', false)
  assert.equal(runOf(game).m.length, 2)
  game.g.crsShow(game.s, a)
  clean(game)
})
test('an item found on the way or taken from another does not open a way; one lost closes it', () => {
  const game = start(8, ['a']), p = game.P[0]
  go(game, 'pan')
  force(game, 'cliff')
  seconds(game.w, game.api, 3)
  p.items = ALL()
  game.g.crsTake(game.s, p, 'rope')
  assert(!runOf(game).leg.way && p.told.indexOf('crs.no.item') >= 0)
  const b = start(8, ['a']), q = b.P[0]
  q.items = ALL()
  go(b, 'pan')
  force(b, 'cliff')
  seconds(b.w, b.api, 3)
  q.items = {}
  b.g.crsTake(b.s, q, 'rope')
  assert(!runOf(b).leg.way && Object.keys(q.items).length == 0)
})
test('a restart in the middle of any problem: it goes on, items once, no crowd', () => {
  KINDS.forEach((kind, k) => Object.keys(start(1, ['a']).g.CRS_PROBLEMS[kind].ways).forEach((way, j) => {
    const game = start(300 + k * 11 + j, ['a']), rule = game.g.CRS_PROBLEMS[kind].ways[way], p = game.P[0]
    p.items = ALL()
    go(game, 'gate')
    force(game, kind)
    const id = rule.need ? game.g.CRS_ITEMS[rule.need[0]].id : '', had = id ? p.items[id] : 0
    let n = 0
    seconds(game.w, game.api, 60, () => { act(game, { way: () => way }); return !(runOf(game).leg.way && n++ > 3) && runOf(game).i == 0 })
    const folk = tagged(game.w, 'crs').length
    again(game)
    assert.equal(tagged(game.w, 'crs').length, 0, 'those of before do not come back with their ground')
    seconds(game.w, game.api, 2)
    assert(tagged(game.w, 'crs').length <= Math.max(folk, 10), kind)
    if (runOf(game).i == 0) leg(game, { way: () => way })
    if (id) assert.equal(p.items[id], had - (rule.need[2] == 'use' ? rule.need[1] : 0), kind + '.' + way + ' is paid once')
    game.g.crsDrop(game.s, p, true)
    leave(game, kind + '.' + way)
    clean(game, kind + '.' + way)
  }))
})
test('death, another world, nobody there: the crossing waits and costs nothing', () => {
  KINDS.forEach((kind, k) => {
    const game = start(70 + k, ['a']), p = game.P[0], way = Object.keys(game.g.CRS_PROBLEMS[kind].ways).find(n => !game.g.CRS_PROBLEMS[kind].ways[n].need)
    go(game, 'pan')
    force(game, kind)
    seconds(game.w, game.api, 6, () => { act(game, { way: () => way }) })
    const home = [p.x, p.z]
    ;[() => { p.alive = false }, () => { p.alive = true; p.level.dimension = { toString: () => 'minecraft:overworld' } }, () => { p.level.dimension = { toString: () => DIM }; p.x += 3000 }, () => { game.w.players = [] }].forEach(away => {
      away()
      const water = p.water, fails = runOf(game).leg.fails
      seconds(game.w, game.api, 90)
      assert.equal(p.water, water, kind + ': no thirst while away')
      assert(runOf(game).leg.fails == fails, kind + ': no failure while away')
    })
    game.w.players = [p]
    p.x = home[0]
    p.z = home[1]
    leg(game, { way: () => way })
    clean(game, kind)
  })
})
test('an idle crossing is not written again every second', () => {
  const game = start(4, ['a'])
  go(game, 'pan')
  seconds(game.w, game.api, 3)
  game.P[0].x += 5000
  seconds(game.w, game.api, 3)
  let puts = 0
  const put = game.s.persistentData.putString
  game.s.persistentData.putString = (k, v) => { puts++; put(k, v) }
  seconds(game.w, game.api, 60)
  assert.equal(puts, 0)
})
test('a block of a player in the same place is never touched', () => {
  const game = start(12, ['a']), p = game.P[0], w = game.w
  go(game, 'pan')
  force(game, 'cache')
  // his chest stands where the stake of the end would go
  const b = runOf(game).pts[1]
  w.blocks[b[0] + ',64,' + b[1]] = { id: 'minecraft:chest', mine: true }
  seconds(w, game.api, 3)
  assert.equal(w.blocks[b[0] + ',64,' + b[1]].id, 'minecraft:chest')
  // another player block takes the place of one of ours, after a blast
  const m = runOf(game).marks[0], k = m.slice(1, 4).join(',')
  w.blocks[k] = { id: m[4], mine: true }
  game.api.fire('BlockEvents.placed', { server: game.s, player: p, block: { x: m[1], y: m[2], z: m[3], level: { dimension: DIM } } })
  // and one we were never told of
  const o = runOf(game).marks[1], ko = o.slice(1, 4).join(',')
  w.blocks[ko] = { id: 'minecraft:barrel', mine: true }
  game.g.crsDrop(game.s, p, true)
  leave(game, 'blocks')
  assert(w.blocks[k] && w.blocks[ko] && w.blocks[b[0] + ',64,' + b[1]])
  clean(game)
})
test('blocks of a crossing do not break under a hand, others do', () => {
  const game = start(13, ['a'])
  go(game, 'pan')
  force(game, 'cache')
  seconds(game.w, game.api, 3)
  const m = runOf(game).marks[0], hit = (x, y, z) => { let no = false; game.api.fire('BlockEvents.broken', { server: game.s, player: game.P[0], block: { x, y, z, level: { dimension: DIM } }, cancel: () => { no = true } }); return no }
  assert(hit(m[1], m[2], m[3]) && !hit(m[1], m[2] + 9, m[3]))
})
test('ground far away is cleaned later, even after a restart', () => {
  const game = start(14, ['a']), p = game.P[0], w = game.w
  go(game, 'pan')
  force(game, 'cache')
  seconds(w, game.api, 3)
  const left = runOf(game).marks.length
  assert(left > 10)
  p.x += 9000
  game.g.crsDrop(game.s, p, true)
  seconds(w, game.api, 5)
  assert.equal(data(game).trash.reduce((n, pile) => n + pile.length, 0), left, 'nothing done to unloaded ground')
  again(game)
  leave(game, 'later')
  clean(game)
})
test('a stop between the note and the gift pays once', () => {
  const game = start(21, ['a']), p = game.P[0], free = kind => Object.keys(game.g.CRS_PROBLEMS[kind].ways).find(n => !game.g.CRS_PROBLEMS[kind].ways[n].need)
  go(game, 'pan')
  for (let i = 0; i < 4; i++) { p.water = 20; leg(game, { way: free }) }
  p.water = 20
  // away at the moment of the gift: what is owed waits
  const st = data(game)
  st.owed[p.uuid] = 33
  game.w.data.dune_crossing = JSON.stringify(st)
  p.alive = false
  seconds(game.w, game.api, 25)
  assert(!p.paid && data(game).owed[p.uuid] == 33)
  p.alive = true
  again(game)
  seconds(game.w, game.api, 25)
  assert.equal(p.paid, 33)
  seconds(game.w, game.api, 45)
  assert.equal(p.paid, 33)
  leg(game, { way: free })
  const all = p.paid
  again(game)
  seconds(game.w, game.api, 45)
  assert.equal(p.paid, all)
})
test('the place shown before the four stakes does not lean towards the true one', () => {
  let nearest = 0, seen = 0
  for (let n = 0; n < 12; n++) {
    const game = start(300 + n, ['a']), p = game.P[0], told = []
    go(game, 'pan')
    force(game, 'bearing')
    seconds(game.w, game.api, 2)
    const run = runOf(game), stakes = [0, 1, 2, 3].map(i => run.leg.tops['pick ' + i])
    const mid = [0, 2].map(k => (stakes[0][k] + stakes[3][k]) / 2)
    assert(Math.hypot(run.leg.row[0] - mid[0], run.leg.row[1] - mid[1]) < 2, 'the middle of the row')
    const far = stakes.map(s => Math.hypot(s[0] - run.leg.row[0], s[2] - run.leg.row[1]))
    seen++
    if (far.indexOf(Math.min.apply(null, far)) == run.leg.hide.right) nearest++
  }
  assert(nearest < seen, 'the nearest stake is not always the good one')
})
test('the rock waits while somebody stands in its place', () => {
  const game = start(51, ['a']), p = game.P[0]
  go(game, 'pan')
  force(game, 'cliff')
  let run = runOf(game)
  for (let n = 0; n < 5 && !(run.leg.rock && run.leg.todo.length); n++) { seconds(game.w, game.api, 1); run = runOf(game) }
  assert(run.leg.rock && run.leg.todo.length, 'the rock is rising')
  const left = run.leg.todo.length, was = [p.x, p.z]
  p.x = run.leg.rock.x
  p.z = run.leg.rock.z
  seconds(game.w, game.api, 5)
  assert.equal(runOf(game).leg.todo.length, left, 'it waits')
  p.x = was[0]
  p.z = was[1]
  seconds(game.w, game.api, 40)
  assert.equal(runOf(game).leg.todo.length, 0, 'then it stands')
  clean(game)
})
test('an error in one crossing leaves the others and the save alone', () => {
  const game = start(61, ['a', 'b']), [a, b] = game.P
  a.team = [a.uuid]
  b.team = [b.uuid]
  go(game, 'pan')
  game.g.crsGo(game.s, b, 'pan', true)
  assert.equal(data(game).runs.length, 2)
  const st = data(game)
  st.runs[0].leg = null
  game.w.data.dune_crossing = JSON.stringify(st)
  const before = data(game).runs[1].leg.sec
  seconds(game.w, game.api, 10)
  assert(data(game).runs[1].leg.sec > before, 'the other goes on')
  assert.equal(game.w.bad.length, 1, 'said once')
})
test('a crossing nobody comes back to is given up after a week', () => {
  const game = start(71, ['a']), p = game.P[0]
  go(game, 'pan')
  seconds(game.w, game.api, 5)
  p.x += 5000
  seconds(game.w, game.api, 5)
  assert(runOf(game), 'it waits first')
  const st = data(game)
  st.runs[0].seen -= 8 * 86400000
  game.w.data.dune_crossing = JSON.stringify(st)
  seconds(game.w, game.api, 3)
  assert(!runOf(game))
  leave(game, 'week')
  clean(game)
})
test('two players: one gives up, the other ends; the one who left has no pay', () => {
  const game = start(31, ['a', 'b']), [a, b] = game.P, free = kind => Object.keys(game.g.CRS_PROBLEMS[kind].ways).find(n => !game.g.CRS_PROBLEMS[kind].ways[n].need)
  go(game, 'teeth')
  assert.equal(runOf(game).m.length, 2)
  leg(game, { way: free })
  game.g.crsDrop(game.s, b, false)
  assert.equal(runOf(game).m.length, 2, 'asked first')
  game.g.crsDrop(game.s, b, true)
  for (let i = 0; i < 4; i++) { a.water = 20; leg(game, { way: free }) }
  assert(a.paid > 0 && !b.paid)
  game.g.crsTimes(game.s, a)
  clean(game)
})
test('ground that refuses the rock gives another problem; colonies and claims are left alone', () => {
  const game = start(41, ['a'])
  go(game, 'pan')
  game.w.test.ground = 'minecraft:oak_planks'
  force(game, 'cliff')
  seconds(game.w, game.api, 2)
  assert(['storm', 'drum'].indexOf(runOf(game).leg.kind) >= 0)
  leg(game, { way: kind => kind == 'storm' ? 'dig' : 'step' })
  clean(game)
  const near = start(42, ['a'])
  near.w.test.claim = () => true
  near.g.crsGo(near.s, near.P[0], 'pan', true)
  assert(!runOf(near) && near.P[0].told.indexOf('crs.no.place') >= 0)
  const town = start(43, ['a'])
  town.w.test.towns = [[-150, 0]]
  go(town, 'pan')
  runOf(town).pts.forEach(q => assert(Math.hypot(q[0] + 150, q[1]) >= 110))
})
test('the desk, the cards and the reset say something and break nothing', () => {
  const game = start(51, ['a']), p = game.P[0]
  game.g.crsCounter(game.s, p)
  game.g.crsShow(game.s, p)
  Object.keys(game.g.CRS_ROUTES).forEach(id => game.g.crsRead(game.s, p, id))
  assert.equal(game.g.crsTimes(game.s, p), false)
  game.g.crsTake(game.s, p, 'rope')
  game.g.crsDrop(game.s, p, true)
  clean(game)
})
let bad = 0
tests.forEach(([name, fn]) => { try { fn(); console.log('ok   ' + name) } catch (err) { bad++; console.log('FAIL ' + name + '\n     ' + String(err.stack).split('\n').slice(0, 6).join('\n     ').slice(0, 1200)) } })
console.log(bad ? bad + ' failed' : 'crossings in the game: all ok')
process.exit(bad ? 1 : 0)
