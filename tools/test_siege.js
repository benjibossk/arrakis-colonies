// The strongpoint: node tools/test_siege.js
// The rules and the two armies against five reference defences (a rough model, tools/siege_model.js), then the game side on a
// false server: refusals, pace, money, the ground given back, restarts at any second, and faults put back in on purpose.
// It proves the bookkeeping. It does not prove that a real soldier walks, climbs or shoots as said: nothing here was played.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, Entity, boot, player, seconds: plainSeconds, kill, tagged, restart, read, GROUND, DIM } = require('./fake_game.js')
const { play } = require('./siege_model.js')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
const same = (a, b, t) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, t)

const engine = () => {
  const src = read('dune_siege_engine.js') + '\n' + read('dune_siege_more.js'), names = [...src.matchAll(/^function (\w+)/gm)].map(m => m[1])
  for (const m of src.matchAll(/^const (.*)$/gm)) for (const n of m[1].matchAll(/(?:^|, )((?:SGE|sge)\w+) = /g)) names.push(n[1])
  return vm.runInNewContext(src + `\n;({ ${names.join(', ')} })`)
}
const E = engine(), flat = new Array(56 * 56).fill(GROUND)

// ---------- the texts ----------
const KEYS = (() => {
  const code = read('dune_siege.js') + read('dune_siege_field.js'), list = new Set((code.match(/'sge\.[a-z_.]+'/g) || []).map(k => k.slice(1, -1)).filter(k => !/\.$/.test(k)))
  for (const m of code.matchAll(/sgeNo\(p, '(\w+)'/g)) list.add('sge.no.' + m[1])
  for (const m of code.matchAll(/return '(\w+)'/g)) if (['home', 'war', 'place', 'road', 'shut', 'badpost', 'room', 'far', 'phase'].includes(m[1])) list.add('sge.no.' + m[1])
  for (const m of code.matchAll(/\{ no: '(\w+)'/g)) list.add('sge.no.' + m[1])
  for (const m of code.matchAll(/sgeRefuse|no\('(\w+)'\)/g)) if (m[1]) list.add('sge.no.' + m[1])
  ;['phase', 'outside', 'heart', 'under', 'high', 'many', 'plant', 'kind'].forEach(k => list.add('sge.block.' + k))
  ;['held', 'time', 'taken'].forEach(k => list.add('sge.end.' + k))
  ;['hole', 'gap', 'open'].forEach(k => list.add('sge.came.' + k))
  ;['build', 'assault', 'mend', 'clear', 'raise'].forEach(k => list.add('sge.phase.' + k))
  ;['rent', 'post', 'unpost', 'assault', 'leave', 'report', 'store_water', 'store_food'].forEach(k => list.add('sge.button.' + k))
  ;['ne', 'se', 'sw', 'nw'].forEach(k => list.add('sge.corner.' + k))
  ;['water', 'food'].forEach(k => list.add('sge.store.' + k))
  ;['over', 'air'].forEach(k => list.add('sge.came.' + k))
  list.add('sge.army.mixed')
  E.SGE_DOCTRINES.forEach(k => list.add('sge.fact.' + k))
  E.SGE_DOCTRINES.forEach(k => { list.add('sge.army.' + k); list.add('sge.doctrine.' + k) })
  ;['on', 'off'].forEach(k => list.add('sge.switch.' + k))
  return list
})()
{
  const all = fs.readdirSync(LANGS).filter(f => /\.json$/.test(f))
  assert.strictEqual(all.length, 11)
  all.forEach(f => {
    const words = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
    KEYS.forEach(k => assert(words['dune.' + k], f + ': ' + k))
    assert(words['dune.sge.button.rent'].includes(E.SGE_LEASE) && words['dune.sge.button.post'].includes(E.SGE_HIRE), f + ': a price')
    Object.keys(words).filter(k => k.startsWith('dune.sge.')).forEach(k => assert(KEYS.has(k.slice(5)), f + ': never shown: ' + k))
  })
}

// ---------- the rules ----------
{
  assert.strictEqual(E.sgeCount(1, 1), 10)
  // the first assault is lighter, the fifth and the last ones come in full; never above the ceiling
  assert.deepStrictEqual(Array.from([0, 1, 4, 6].map(k => E.sgeMen(15, Object.fromEntries(Array.from(E.SGE_DOCTRINES).slice(0, k).map(d => ['held_' + d, 1]))))), [14, 17, 24, 24])
  assert.strictEqual(E.sgeMen(4, undefined), 6)
  // the enemy counts the guards, up to the ceiling; few guards never make an assault lighter
  assert.deepStrictEqual([0, 4, 8, 10, 12].map(g => E.sgeMen(10, undefined, g)), [11, 11, 14, 18, 22])
  assert.strictEqual(E.sgeMen(10, undefined, 40), E.SGE_FOES)
  for (const w of [1, 1.5, 2, 4, 9]) for (const d of [0.75, 1, 1.25]) assert(E.sgeCount(w, d) <= 24)
  const at = (x, y, z) => ({ x, y, z })
  same([E.sgeRefuse('build', at(20, 64, 20), 64, 0), E.sgeRefuse('assault', at(20, 64, 20), 64, 0), E.sgeRefuse('build', at(5, 64, 20), 64, 0), E.sgeRefuse('build', at(28, 64, 28), 64, 0),
    E.sgeRefuse('build', at(20, 63, 20), 64, 0), E.sgeRefuse('build', at(20, 80, 20), 64, 0), E.sgeRefuse('build', at(20, 64, 20), 64, 1200)], ['', 'phase', 'outside', 'heart', 'under', 'high', 'many'])
  for (const id of ['minecraft:chest', 'minecraft:sand', 'minecraft:red_sand', 'minecraft:oak_door', 'minecraft:oak_fence_gate', 'minecraft:tnt', 'minecraft:white_concrete_powder', 'minecraft:barrel', 'create:deployer']) assert(!E.sgeAllowed(id, true, false), id)
  for (const id of ['minecraft:bricks', 'minecraft:sandstone', 'minecraft:cut_sandstone_slab', 'minecraft:oak_planks', 'minecraft:cobblestone_wall', 'minecraft:stone_stairs']) assert(E.sgeAllowed(id, true, false), id)
  assert(!E.sgeAllowed('minecraft:bricks', true, true) && !E.sgeAllowed('minecraft:bricks', false, false))
  same(E.sgeOwed({ a: 5, b: 1, c: 0 }, false), { a: 5, b: 1 })
  same(E.sgeOwed({ a: 5, b: 8 }, true), { a: 3, b: 4 })
}

const only = process.argv[2]
// ---------- five defences, two armies ----------
if (!only) {
  const SEEDS = 7, won = {}
  E.SGE_DESIGNS.forEach(design => E.SGE_DOCTRINES.forEach(doctrine => {
    let n = 0
    for (let seed = 1; seed <= SEEDS; seed++) {
      const r = play(E, flat, { doctrine, side: seed % 4, design, n: E.sgeHost(10), seed })
      if (r.end == 'taken') n++
      assert(r.end != 'shut', design)
      const mine = new Set(r.blocks.map(b => b.slice(0, 3).join(',')))
      r.removed.flat().forEach(b => assert(mine.has(b.join(',')), 'a block that is not a player\'s'))
      if (doctrine == 'mass') assert.strictEqual(r.removed.length, 0, 'men on foot break nothing')
    }
    won[design + ' ' + doctrine] = n
  }))
  E.SGE_DOCTRINES.forEach(d => {
    assert(E.SGE_DESIGNS.some(k => won[k + ' ' + d] > SEEDS / 2), d + ' beats nothing: ' + JSON.stringify(won))
    assert(E.SGE_DESIGNS.some(k => won[k + ' ' + d] < SEEDS / 2), d + ' beats everything: ' + JSON.stringify(won))
  })
  // the answer to one is not the answer to the other
  assert(won['winding mass'] < SEEDS / 2 && won['winding sappers'] > SEEDS / 2, JSON.stringify(won))
  console.log('taken out of ' + SEEDS + ' (model, 10 men):', JSON.stringify(won))
  // guards on bare ground do not hold the first assault by themselves, whatever their number.
  // The model is harsher than the game: twelve guards on bare ground lose to 19 men here, while on a real server twelve guards, with or without walls, held six times of six.
  // SGE_MATCH comes from the server, so what walls are worth is read at 19 men, where the model still tells the two apart.
  const WALLS_AT = 19
  const bare = (design, side) => ({ cells: [], posts: E.sgeDesign(design, side).posts.map(p => [p[0], p[1], 0]) }), alone = {}
  const fell = (walls, n, posts) => Array.from({ length: 12 }, (_, i) => play(E, flat, { doctrine: 'mass', side: i % 4, n: n, seed: i + 1, posts: posts, design: walls ? 'winding' : bare('winding', i % 4) })).filter(r => r.end == 'taken').length
  for (const posts of [8, 10, 12]) {
    alone[posts] = [fell(false, E.sgeMen(10, undefined, posts), posts)]
    assert(alone[posts][0] >= 8, posts + ' guards hold without a wall: ' + alone[posts][0])
  }
  const walls = [fell(false, WALLS_AT, 12), fell(true, WALLS_AT, 12)]
  assert(walls[1] <= 5 && walls[0] >= walls[1] + 4, 'walls are of no use: ' + walls)
  console.log('first assault, nobody helps, taken out of 12 on bare ground:', JSON.stringify(alone), 'twelve guards against ' + WALLS_AT + ' [bare, winding]:', JSON.stringify(walls))
}

// ---------- the game ----------
const FILES = ['dune_field.js', 'dune_front.js', 'dune_front_engine.js', 'dune_siege.js', 'dune_siege_engine.js', 'dune_siege_field.js', 'dune_siege_more.js', 'dune_siege_hold.js', 'dune_siege_wiles.js', 'dune_fort.js', 'dune_fort_engine.js']
const NAMES = ['sgeMem', 'sgeLoad', 'sgeRent', 'sgeFlat', 'sgePost', 'sgeUnpost', 'sgeCall', 'sgeLeave', 'sgeRead', 'sgeCard', 'sgeRobot', 'sgeStop', 'sgeCheck', 'sgeStore', 'sgeHolds', 'frontColonies', 'fieldPay']
const OPS = (() => {
  const code = read('dune_ops.js').replace(/\r/g, '')
  const line = n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] }
  const fn = n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] }
  return ['opsCmd', 'opsLoaded', 'opsHigh', 'OPS_SHARE', 'opsTime', 'opsFar', 'OPS_HANDS', 'opsBlockId'].map(line).concat(['opsSoldiers', 'opsRoom', 'opsWhere', 'opsHandsOff'].map(fn), "const OPS_ARRAKIS = 'dune:arrakis'").join('\n')
})()
const X = 3000, Z = 3000, CX = X - 28, CZ = Z - 28, B = 'minecraft:bricks'
const extra = w => ({
  Date: { now: () => (w.clock || 0) + w.tick * 50 }, console: { warn: t => w.bad.push(String(t)), error: t => w.errors.push(String(t)), info: t => w.log.push(String(t)), log() {} },
  ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => w.claims !== false, getManager: () => ({ getChunk: c => w.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => [] }) },
  Text: { of: k => { const t = { component: true, key: 'plain', args: [k], color: () => t, append: () => t }; return t } },
  landNear: (s, x, z, r) => (w.lands || []).some(q => Math.hypot(q[0] - x, q[1] - z) <= r), landsOps: () => [], landsBusy: () => !!w.busy, landsHomes: () => () => !!w.home,
  vroNearby: (s, dim, x, z, r) => dim == 'dune:arrakis' ? (w.roads || []).filter(q => Math.hypot(q[0] - x, q[1] - z) <= r) : [],
  convoyRoll: () => {}, convoyCarts: () => [], convoyShown: () => null, outpostShown: () => null, WAR_KEYS: [], warGet: () => ({ day: 1 }), outpostPoints: () => (w.outposts || []).map(q => ({ x: q[0], z: q[1] })), battlePoints: () => [], soundAt: (l, x, y, z) => assert([x, y, z].every(isFinite))
})
// The false soldier of the other tests walks straight through anything. Ours looks for a way as the real one does: along what he
// can stand on, one block up, three down, and he stops when there is none. How far a real one searches was never measured
Entity.prototype.frontOrder = (plain => function (o, x, y, z, who) {
  if (!this.tags.contains('sge')) return plain.call(this, o, x, y, z, who)
  if ([x, y, z].some(v => !isFinite(v))) this.w.bad.push('order without a place')
  const now = Math.floor(this.w.tick / 20), all = this.w.sent = this.w.sent || {}
  ;(all[now] = all[now] || []).push([...this.tags.set].find(k => /^sgek_/.test(k)).slice(6))
  this.goal = { x: Math.floor(x) - CX, y: Math.round(y), z: Math.floor(z) - CZ }
  this.order = o
})(Entity.prototype.frontOrder)
function march(w) {
  const men = w.entities.filter(e => e.goal)
  if (!men.length) return
  const inside = Object.keys(w.blocks).map(k => k.split(',').map(Number).concat([1])).filter(c => c[0] >= CX && c[0] < CX + 56 && c[2] >= CZ && c[2] < CZ + 56 && !w.blocks[c.slice(0, 3).join(',')].soft)
  const m = E.sgeMap(flat, inside.map(c => [c[0] - CX, c[1], c[2] - CZ, 1])), ways = {}
  men.forEach(e => {
    e.to = null // the straight walk of the shared fake
    const key = [e.goal.x, e.goal.y, e.goal.z].join(), f = ways[key] = ways[key] || E.sgeField(m, e.goal, false, 40), k = E.sgeNode(f, e.x - CX, e.y, e.z - CZ)
    if (k < 0) return
    const road = E.sgeRoad(f, k), to = E.sgeOf(m, road[Math.min(3, road.length - 1)])
    e.x = CX + to.x + 0.5; e.y = to.y; e.z = CZ + to.z + 0.5
  })
}
const seconds = (w, api, n, every) => { for (let i = 0; i < n; i++) { plainSeconds(w, api, 1); march(w); if (every) every(i) } }
function up(game, again) {
  const w = game.w
  game.api = again ? restart(w, FILES, NAMES, extra(w)) : boot(w, FILES, NAMES, extra(w))
  vm.runInContext(OPS, game.api.ctx)
  game.g = game.api.g
  const s = game.s = game.api.s, plain = s.runCommandSilent, lvl = s.getLevel(), get = lvl.getBlock
  lvl.getBlock = (x, y, z) => { const b = get(x, y, z), k = [x, y, z].join(','), own = w.blocks[k]; b.blockState.toString = () => `Block{${b.id}}${own && own.state || ''}`; return b }
  s.runCommandSilent = text => {
    let m = /forceload (add|remove) (-?\d+) (-?\d+)/.exec(text)
    if (m) { w.forced = m[1] == 'add'; return }
    m = /setblock (\S+) (\S+) (\S+) ([^\s[]+)(\[\S*\])?/.exec(text)
    if (m) {
      const k = [m[1], m[2], m[3]].join(','), was = w.blocks[k]
      w.set.push({ t: Math.floor(w.tick / 20), x: +m[1], y: +m[2], z: +m[3], id: m[4], was: was && was.id, mine: was && was.mine })
      plain(text)
      if (w.blocks[k] && m[4] != 'minecraft:air') { w.blocks[k].state = m[5] || ''; w.blocks[k].mine = true }
      return
    }
    plain(text)
  }
  w.players.forEach(p => { p.server = s })
}
function person(w, name, x, z) {
  const p = player(w, name, x, z)
  p.items = { 'dune:solari': 1000, [B]: 3000 }
  p.mainHandItem = { id: B }
  p.offHandItem = { id: 'minecraft:air' }
  return p
}
function start(seed) {
  const w = makeWorld(seed || 1)
  Object.assign(w, { errors: [], log: [], set: [], claim: () => false, soil: () => 'minecraft:sand' })
  const seen = w.loaded
  w.loaded = (x, z) => seen(x, z) || !!w.forced && Math.abs(x - X) < 60 && Math.abs(z - Z) < 60
  const game = { w }, p = game.p = person(w, 'Ben', X, Z)
  up(game)
  game.s.persistentData.putBoolean('dune_siege_on', true)
  return game
}
const told = (p, key) => p.told.includes(key)
// the call, then the ticks it takes for the army to stand there. True when the assault has begun
function call(game) {
  if (!game.g.sgeCall(game.s, game.p)) return false
  for (let i = 0; i < 2000 && game.g.sgeMem.arm; i++) { game.w.tick++; game.api.fire('ServerEvents.tick', { server: game.s }) }
  assert(!game.g.sgeMem.arm, 'the army never came')
  return !!game.g.sgeMem.live
}
function place(game, x, y, z, id, p, more) {
  p = p || game.p
  id = id || B
  const w = game.w, k = [CX + x, y, CZ + z].join(','), was = w.blocks[k]
  w.blocks[k] = Object.assign({ id, box: null, mine: true, state: '' }, more)
  let stop = false
  game.api.fire('BlockEvents.placed', { server: game.s, player: p, block: game.api.blockAt(CX + x, y, CZ + z), level: game.s.getLevel(), cancel: () => { stop = true } })
  if (stop) { if (was) w.blocks[k] = was; else delete w.blocks[k] } else if (p) p.items[id] = (p.items[id] || 0) - 1
  return !stop
}
function dig(game, x, y, z, p) {
  p = p || game.p
  const w = game.w, k = [CX + x, y, CZ + z].join(','), was = w.blocks[k]
  let stop = false
  game.api.fire('BlockEvents.broken', { server: game.s, player: p, block: game.api.blockAt(CX + x, y, CZ + z), cancel: () => { stop = true } })
  if (!stop && was) { delete w.blocks[k]; p.items[was.id] = (p.items[was.id] || 0) + 1 }
  return !stop
}
function raise(game, design) {
  const d = E.sgeDesign(design, game.g.sgeMem.st.side)
  d.cells.forEach(c => { for (let h = 0; h < c[2]; h++) assert(place(game, c[0], GROUND + h, c[1]), 'refused ' + c) })
  return d
}
const foes = game => game.w.entities.filter(e => e.tags.contains('sge') && !e.tags.set.has('sgek_g0') && !/brigand/.test(e.type))
const world = w => JSON.stringify(Object.keys(w.blocks).sort().map(k => [k, w.blocks[k].id, w.blocks[k].state || '']))
const rest = game => { seconds(game.w, game.api, 1); for (let i = 0; i < 900 && game.g.sgeMem.st; i++) seconds(game.w, game.api, 1); assert(!game.g.sgeMem.st, 'never given back') }
// what must be true whatever happened: at most 4 changes a second, inside the plot, and only blocks of the players
function clean(game) {
  const w = game.w, by = {}
  assert.deepStrictEqual(w.bad, [])
  assert.deepStrictEqual(w.errors, [])
  w.set.forEach(q => {
    by[q.t] = (by[q.t] || 0) + 1
    assert(q.x >= CX + 12 && q.x < CX + 44 && q.z >= CZ + 12 && q.z < CZ + 44, 'outside the plot')
    if (q.id == 'minecraft:air') assert(q.mine, 'a block that is not ours was taken: ' + JSON.stringify(q))
  })
  Object.values(w.sent || {}).forEach(men => { const squads = men.map(k => Math.floor(k / E.SGE_SQUAD)); assert(new Set(squads).size == squads.length, 'two men of one squad sent in the same second') })
  assert(Math.max(0, ...Object.values(by)) <= 4, 'more than four changes in one second')
  if (!game.g.sgeMem.st) { assert(!w.forced, 'chunks still held'); assert.strictEqual(tagged(w, 'sge').length, 0); assert(!w.log.some(t => /SIEGE ground/.test(t) && !/: 0 columns differ/.test(t)), w.log.join('\n')) }
}

const CASES = {
  refusals() {
    const no = (key, change) => {
      const game = start()
      change(game.w, game)
      game.g.sgeRent(game.s, game.p)
      assert(told(game.p, key), key + ' expected, told ' + game.p.told)
      assert(!game.g.sgeMem.st && game.p.items['dune:solari'] >= 0 && !game.p.items.paid)
      return game
    }
    no('front.closed', (w, game) => game.s.persistentData.putBoolean('dune_siege_on', false))
    no('sge.no.home', w => w.colonies.push({ x: CX + 55 + 249, z: Z, owner: 'x' }))
    no('sge.no.home', w => { w.outposts = [[X, CZ - 249]] })
    no('sge.no.home', w => { w.claim = (x, z) => x == ((CX - 240) >> 4) * 16 + 8 && z == (Z >> 4) * 16 + 8 })
    no('sge.no.home', w => { w.claims = false })
    no('sge.no.home', w => { w.lands = [[X + 270, Z]] })
    no('sge.no.war', w => { w.data.dune_front_site = JSON.stringify({ x: X + 100, z: Z }) })
    no('sge.no.place', w => { w.home = true })
    no('sge.no.road', w => { w.roads = [[CX - 7, CZ + 20, 8]] })
    no('sge.no.road', w => { w.roads = [[CX + 75, CZ + 75, 20]] })
    // a road is to be laid there: the plot is not taken, and another one is named beside it
    {
      const game = start(), w = game.w, p = game.p
      w.view = 1000
      w.roads = Array.from({ length: 200 }, (o, i) => [X + 20, Z - 400 + i * 4, 8])
      assert(!game.g.sgeRent(game.s, p) && told(p, 'sge.no.road') && told(p, 'sge.flat'), 'no way shown: ' + p.told)
      const q = game.g.sgeFlat(game.s, CX, CZ)
      assert(q && (q.x + 27 + 8 < X + 20 || q.x - 28 - 8 > X + 20) && q.far <= 40, 'a plot on the road: ' + JSON.stringify(q))
      p.x = q.x + 0.5
      p.z = q.z + 0.5
      assert(game.g.sgeRent(game.s, p), 'the plot named is refused: ' + p.told)
    }
    no('sge.no.steep', w => { w.hill = x => (x - CX) / 3 })
    no('sge.no.built', w => { w.soil = x => x == X ? 'minecraft:oak_planks' : 'minecraft:sand' })
    no('sge.no.built', w => { w.blocks[[X, GROUND, Z].join(',')] = { id: 'minecraft:tall_grass', soft: true } })
    no('sge.no.solari', (w, game) => { game.p.items['dune:solari'] = 59 })
    no('sge.no.far', w => { w.view = 20 })
    no('sge.no.broken', w => { w.data.dune_siege = '{"half' })
    // bad ground: the nearest level plot is named, and it is truly accepted there; the search is not made at every press
    {
      const game = start(), w = game.w, p = game.p
      w.view = 1000
      w.hill = x => x < X + 20 ? (X + 20 - x) / 2 : 0
      assert(!game.g.sgeRent(game.s, p) && told(p, 'sge.no.steep') && told(p, 'sge.flat'), 'no way shown: ' + p.told)
      const q = game.g.sgeFlat(game.s, X - E.SGE_HEART, Z - E.SGE_HEART)
      assert(q && q.x > X && q.far <= 48, JSON.stringify(q))
      p.told.length = 0
      assert(!game.g.sgeRent(game.s, p) && !told(p, 'sge.flat'), 'searched at every press')
      // on foot nobody stops on the very block: a tall plant would spoil the plot four blocks further, not the one named
      w.blocks[[q.x + 30, GROUND, q.z].join(',')] = { id: 'minecraft:tall_grass', soft: true }
      p.x = q.x + 12.5
      p.z = q.z + 0.5
      assert(!game.g.sgeRent(game.s, p), 'the plot named is given from too far')
      p.x = q.x + 4.5
      assert(game.g.sgeRent(game.s, p), 'the plot named is refused: ' + p.told)
      const got = game.g.sgeLoad(game.s)
      assert(got.x == q.x - E.SGE_HEART && got.z == q.z - E.SGE_HEART, 'another plot than the one named')
    }
    // ore at the surface and cactuses are no obstacle: these go while the plot is held, through a restart, and come back
    {
      const game = start(), w = game.w, p = game.p, high = [[CX, CZ, 1], [X + 4, Z - 6, 3], [CX + 55, CZ + 55, 2]]
      w.soil = x => x == X + 9 ? 'minecraft:coal_ore' : 'minecraft:sand'
      high.forEach(([x, z, n]) => { for (let i = 0; i < n; i++) w.blocks[[x, GROUND + i, z].join(',')] = { id: 'minecraft:cactus' } })
      const before = world(w), left = () => high.filter(([x, z]) => w.blocks[[x, GROUND, z].join(',')]).length
      assert(before.includes('cactus'))
      assert(game.g.sgeRent(game.s, p), 'refused for a cactus: ' + p.told)
      assert.strictEqual(left(), 0, 'cactuses left on the plot')
      assert.strictEqual(game.g.sgeMem.ground.low[E.sgeAt(X + 4 - CX, Z - 6 - CZ)], GROUND, 'the top of a cactus taken for the ground')
      up(game, true)
      assert(!game.g.sgeLeave(game.s, p) && game.g.sgeLeave(game.s, p))
      rest(game)
      assert.strictEqual(world(w), before, 'the cactuses are not back')
      w.set = w.set.filter(q => !high.some(([x, z]) => q.x == x && q.z == z)) // theirs may lie on the edge, outside the plot
      clean(game)
    }
    no('sge.flat.none', w => { w.view = 1000; w.hill = x => (x - CX) / 3 })
    // a colony that cannot be read is a refusal, not a green light
    const blind = start()
    blind.w.colonies.push(null)
    blind.g.sgeRent(blind.s, blind.p)
    assert(told(blind.p, 'sge.no.home') && !blind.g.sgeMem.st)
    // unread data is never written over
    const broken = start()
    broken.w.data.dune_siege = '{"half'
    seconds(broken.w, broken.api, 3)
    assert.strictEqual(broken.w.data.dune_siege, '{"half')
    // far enough: accepted, and only one plot
    const game = start(), w = game.w
    w.colonies.push({ x: CX + 55 + 251, z: Z, owner: 'x' })
    assert(game.g.sgeRent(game.s, game.p) && game.p.items['dune:solari'] == 940)
    assert(!game.g.sgeRent(game.s, game.p) && told(game.p, 'sge.no.have'))
    const q = person(w, 'Zoe', X, Z)
    q.server = game.s
    assert(!game.g.sgeRent(game.s, q) && told(q, 'sge.no.taken') && !game.g.sgeLeave(game.s, q) && !game.g.sgeCall(game.s, q))
    assert(!game.g.sgePost(game.s, q))
    // a colony founded beside it later: no army comes
    raise(game, 'gate')
    w.colonies.push({ x: X + 100, z: Z, owner: 'y' })
    assert(!call(game) && told(game.p, 'sge.no.home'))
    clean(game)
  },
  hands() {
    const game = start(), w = game.w, p = game.p
    w.blocks[[CX + 15, GROUND, CZ + 15].join(',')] = { id: 'minecraft:dead_bush', soft: true }
    const before = world(w)
    game.g.sgeRent(game.s, p)
    assert(!place(game, 5, GROUND, 20) && !place(game, 28, GROUND, 28) && !place(game, 20, GROUND + 16, 20) && !place(game, 20, GROUND, 20, 'minecraft:sand'))
    p.mainHandItem = { id: 'minecraft:chest' }
    assert(!place(game, 20, GROUND, 20, 'minecraft:chest', p, { box: { slots: [] } }), 'a chest')
    assert(!place(game, 20, GROUND, 20), 'not the block in the hand')
    p.mainHandItem = { id: B }
    assert(!place(game, 15, GROUND, 15), 'on a plant')
    assert(place(game, 20, GROUND, 20) && place(game, 20, GROUND, 20), 'a slab, then its other half')
    assert.strictEqual(game.g.sgeMem.blocks['20,64,20'][1], 2)
    assert(!dig(game, 15, GROUND, 15) && !dig(game, 20, GROUND - 1, 20), 'the ground')
    assert(place(game, 21, GROUND, 20) && dig(game, 21, GROUND, 20) && !game.g.sgeMem.blocks['21,64,20'])
    for (const [x, stop] of [[X, true], [CX - 5, true], [CX - 9, false]]) {
      let hit = false
      game.api.fire('LevelEvents.beforeExplosion', { level: { dimension: { toString: () => DIM }, getServer: () => game.s }, x, y: 64, z: Z, cancel: () => { hit = true } })
      assert.strictEqual(hit, stop, 'a blast at ' + x)
    }
    assert(game.g.sgeHolds(game.s, X, Z, 0) && !game.g.sgeHolds(game.s, CX - 9, Z, 8) && game.g.frontColonies(game.s).some(q => q.x == X))
    // given back before any fight: everything, the lease and the guards too
    p.x = CX + 24.5; p.z = CZ + 24.5
    assert(game.g.sgePost(game.s, p) && !game.g.sgePost(game.s, p))
    assert.strictEqual(p.items['dune:solari'], 932)
    assert(!game.g.sgeLeave(game.s, p) && game.g.sgeLeave(game.s, p))
    rest(game)
    assert.strictEqual(p.items['dune:solari'], 1000)
    assert.strictEqual(p.items[B], 3000)
    assert.strictEqual(world(w), before)
    clean(game)
  },
  // ten players at the harshest: never more than 24, and never a closed box
  numbers() {
    const game = start(), w = game.w
    for (let i = 0; i < 9; i++) person(w, 'P' + i, X, Z).server = game.s
    w.diff = 'harsh'
    game.g.sgeRent(game.s, game.p)
    for (let i = 24; i <= 32; i++) for (let h = 0; h < 3; h++) { Array.from([[i, 24], [i, 32], [24, i], [32, i]]).forEach(c => { if (!game.g.sgeMem.blocks[c[0] + ',' + (GROUND + h) + ',' + c[1]]) place(game, c[0], GROUND + h, c[1]) }) }
    assert(!call(game) && told(game.p, 'sge.no.shut'), 'a closed box')
    const side = game.g.sgeMem.st.side
    dig(game, 28, GROUND, 24); dig(game, 28, GROUND + 1, 24)
    w.busy = true
    assert(!call(game) && told(game.p, 'lnd.no.busy'))
    w.busy = false
    assert(call(game), String(game.p.told.slice(-2)) + side)
    const all = foes(game).length + game.g.sgeMem.live.reserve.length
    assert(all > 10 && all <= 24, 'men: ' + all)
    assert(!call(game), 'one assault at a time')
    seconds(w, game.api, 5)
    clean(game)
  },
  // the sappers open the wall: only our bricks, half of them lost, the rest of the world untouched
  taken() {
    const game = start(3), w = game.w, p = game.p, before = world(w)
    game.g.sgeRent(game.s, p)
    game.g.sgeMem.st.doctrine = 'sappers'
    raise(game, 'winding')
    const n = 3000 - p.items[B]
    // a block of a machine, unknown to the list: it stays where it is
    const odd = [CX + 13, GROUND, CZ + 13].join(',')
    w.blocks[odd] = { id: 'create:deployer', box: { slots: [] } }
    p.x = X + 60
    assert(call(game))
    for (let i = 0; i < 300 && game.g.sgeMem.live; i++) {
      seconds(w, game.api, 1)
      assert(w.players[0].tags.has('dune_front_fighter') || !game.g.sgeMem.live)
    }
    assert(!w.players[0].tags.has('dune_front_fighter'))
    assert.strictEqual(game.g.sgeMem.st.end, 'taken')
    assert(w.set.length > 0 && told(p, 'sge.breach'), 'no wall was opened')
    const report = JSON.parse(w.data.dune_siege_report)
    assert(report.broken > 0 && report.breaches.some(k => k > 0) && Object.keys(report.came).length, JSON.stringify(report))
    assert(told(p, 'sge.end.taken') && told(p, 'sge.back.half'))
    assert.strictEqual(w.blocks[odd].id, 'create:deployer')
    delete w.blocks[odd]
    rest(game)
    assert.strictEqual(p.items[B], 3000 - n + Math.ceil(n / 2))
    assert.strictEqual(p.items['dune:solari'], 940)
    assert.strictEqual(world(w), before)
    game.g.sgeRead(game.s, p)
    clean(game)
  },
  // it holds: the lease comes back, 100 the first time, 20 after, once each
  held() {
    const game = start(5), w = game.w, p = game.p, before = world(w)
    for (const [turn, due] of [[0, 100], [1, 100], [2, 20]]) {
      // the third time, the holder has forgotten mass but is remembered as having held it: paid as again
      if (turn == 2) { const past = JSON.parse(w.data.dune_siege_past); Object.values(past).forEach(q => { delete q.held_mass }); w.data.dune_siege_past = JSON.stringify(past) }
      const had = p.items['dune:solari']
      p.x = X; p.z = Z
      assert(game.g.sgeRent(game.s, p))
      assert.strictEqual(game.g.sgeMem.st.doctrine, ['mass', 'sappers', 'mass'][turn])
      raise(game, 'winding')
      const late = person(w, 'Late' + turn, X + 5000, Z)
      late.server = game.s
      assert(call(game))
      for (let i = 0; i < 100 && game.g.sgeMem.live.reserve.length; i++) { foes(game).forEach(en => kill(w, game.api, en)); seconds(w, game.api, 1) }
      late.x = X
      foes(game).forEach(en => kill(w, game.api, en))
      seconds(w, game.api, 2)
      assert.strictEqual(game.g.sgeMem.st.end, 'held')
      assert.strictEqual(late.items['dune:solari'], 1000, 'came for the pay')
      rest(game)
      assert.strictEqual(p.items['dune:solari'], had + due)
      assert.strictEqual(p.items[B], 3000)
      w.players = w.players.filter(q => q === p)
      p.told.length = 0
    }
    assert.strictEqual(world(w), before)
    clean(game)
  },
  // the server stops at any moment: nothing lost, nothing twice, and no assault by itself
  restarts() {
    for (const [stop, clear] of [[3, 0], [14, 0], [99, 0], [0, 1], [0, 9], [0, 30], [0, 47]]) {
      const game = start(7), w = game.w, p = game.p, before = world(w)
      game.g.sgeRent(game.s, p)
      game.g.sgeMem.st.doctrine = 'sappers'
      raise(game, 'winding')
      for (const k of Object.keys(w.blocks)) w.blocks[k].state = '[axis=x]'
      const built = world(w)
      p.x = X + 60
      if (stop) {
        assert(call(game))
        for (let i = 0; i < stop && !w.set.length; i++) seconds(w, game.api, 1)
        if (stop == 99) assert(w.set.length && game.g.sgeMem.live, 'this one must stop after a breach')
        // the server is back before its holder: the word waits, and is said once
        w.players.splice(w.players.indexOf(p), 1)
        p.told.length = 0
        up(game, true)
        assert.strictEqual(tagged(w, 'sge').length, 0, 'soldiers of before')
        seconds(w, game.api, 5)
        w.players.push(p)
        seconds(w, game.api, 30)
        assert.strictEqual(game.g.sgeMem.st.phase, 'build')
        assert(!game.g.sgeMem.live)
        assert.strictEqual(p.told.filter(k => k == 'sge.off').length, 1, 'told once that it was called off')
        assert.strictEqual(world(w), built, 'the walls as they were')
        assert.strictEqual(p.items['dune:solari'], 940)
      }
      p.x = X
      game.g.sgeLeave(game.s, p); game.g.sgeLeave(game.s, p)
      for (let i = 0; i < clear; i++) { seconds(w, game.api, 1); if (i % 7 == 0) up(game, true) }
      rest(game)
      up(game, true)
      seconds(w, game.api, 5)
      assert.strictEqual(p.items[B], 3000, 'bricks after a stop at ' + stop + '/' + clear)
      assert.strictEqual(p.items['dune:solari'], stop ? 940 : 1000)
      assert.strictEqual(world(w), before)
      clean(game)
    }
  },
  // the holder is in the game but nobody defends: the strongpoint is lost, and only half comes back
  fled() {
    const game = start(9), w = game.w, p = game.p, before = world(w)
    game.g.sgeRent(game.s, p)
    raise(game, 'winding')
    assert(call(game))
    p.x = X + 2000
    seconds(w, game.api, 59, () => { w.entities.forEach(e => { e.goal = null }) })
    assert(game.g.sgeMem.live)
    seconds(w, game.api, 2)
    assert(!game.g.sgeMem.live && game.g.sgeMem.st.end == 'taken')
    assert.strictEqual(tagged(w, 'sge').length, 0)
    rest(game)
    game.g.fieldPay(game.s)
    assert.strictEqual(world(w), before)
    assert(p.items[B] < 3000, 'walking away costs nothing')
    assert.strictEqual(p.items['dune:solari'], 940)
    clean(game)
  },
  // the holder leaves the server: no winner, the walls come back
  alone() {
    const game = start(9), w = game.w, p = game.p
    game.g.sgeRent(game.s, p)
    raise(game, 'winding')
    const built = world(w)
    assert(call(game))
    w.players = []
    seconds(w, game.api, 59, () => { w.entities.forEach(e => { e.goal = null }) })
    assert(game.g.sgeMem.live)
    seconds(w, game.api, 5)
    assert(!game.g.sgeMem.live && game.g.sgeMem.st.phase == 'build')
    assert.strictEqual(world(w), built)
    assert.strictEqual(tagged(w, 'sge').length, 0)
    // two real days without the holder: all is given back, as a debt while away
    w.players = []
    w.clock = 49 * 3600 * 1000
    rest(game)
    w.players = [p]
    game.g.fieldPay(game.s)
    assert.strictEqual(p.items[B], 3000)
    clean(game)
  },
  // the trial of an operator, nobody online but far away
  robot() {
    for (const doctrine of E.SGE_DOCTRINES.concat(['sappers+guns', 'blockade+air'])) for (const design of ['gate', 'winding']) {
      const game = start(11), w = game.w, before = world(w)
      game.p.x = X + 4000
      assert(game.g.sgeRobot(game.s, X, Z, design, doctrine, () => {}))
      for (let i = 0; i < 1200 && game.g.sgeMem.st; i++) seconds(w, game.api, 1)
      assert(w.log.some(t => /SIEGE report/.test(t)), w.log.join('\n'))
      rest(game)
      assert.strictEqual(world(w), before)
      assert.strictEqual(game.p.items[B], 3000)
      clean(game)
    }
    // stopped while the walls go up: taken away, not taken up again
    const game = start(12), w = game.w, before = world(w)
    game.g.sgeRobot(game.s, X, Z, 'keep', 'mass', () => {})
    seconds(w, game.api, 20)
    up(game, true)
    rest(game)
    assert.strictEqual(world(w), before)
    assert(!w.log.some(t => /SIEGE assault/.test(t)))
    clean(game)
    // too near a colony: an operator is refused as well
    const near = start(13)
    near.w.colonies.push({ x: X + 200, z: Z, owner: 'x' })
    assert(!near.g.sgeRobot(near.s, X, Z, 'gate', 'mass', () => {}) && !near.g.sgeMem.st)
  },
  // one after another, never the one held before; then two at once, then nothing
  doctrines() {
    const held = list => Object.fromEntries(list.map(d => ['held_' + d, 1]))
    const order = []
    for (let i = 0; i < E.SGE_DOCTRINES.length; i++) order.push(E.sgeNextDoctrine(held(order)))
    same(order, ['mass', 'sappers', 'guns', 'knives', 'blockade', 'air'])
    assert.strictEqual(E.sgeNextDoctrine(Object.assign(held(['mass']), { lost_sappers: 3 })), 'sappers')
    const mix = E.sgeNextDoctrine(Object.assign(held(order), { lost_guns: 2, lost_knives: 1 }))
    same(mix.split('+'), ['guns', 'knives'])
    assert(E.sgeNextDoctrine(held(order)).split('+').length == 2 && !E.sgeNextDoctrine(held(order)).includes('mass'))
    assert(!E.sgeNextDoctrine({ done: 1 }))
    // the army: three waves, never more than 24, whatever comes
    for (const d of order.concat(['sappers+guns', 'blockade+air'])) {
      const army = E.sgeArmy('harkonnen', E.sgeHost(40), d)
      assert(army.length == 24 && new Set(army.map(a => a.wave)).size == 3, d)
    }
  },
  // the call is spread over ticks; nothing may be changed meanwhile, and a stop in the middle leaves nothing behind
  arming() {
    const game = start(31), w = game.w, p = game.p, before = world(w)
    game.g.sgeRent(game.s, p)
    raise(game, 'gate')
    const built = world(w)
    // four guards, so that there are more to call than one tick takes
    for (const [x, z] of [[13.5, 13.5], [42.5, 13.5], [15.5, 13.5], [40.5, 13.5]]) { p.x = CX + x; p.z = CZ + z; assert(game.g.sgePost(game.s, p), String(p.told)) }
    p.z = Z
    p.x = X + 60
    const tick = () => { w.tick++; game.api.fire('ServerEvents.tick', { server: game.s }) }
    const part = () => {
      assert(game.g.sgeCall(game.s, p) && game.g.sgeMem.arm && game.g.sgeMem.st.phase == 'build')
      assert.strictEqual(tagged(w, 'sge').length, 0, 'called in the tick of the command')
      assert(!game.g.sgeCall(game.s, p), 'twice')
      assert(!place(game, 14, GROUND, 14), 'a block set down while the army is called')
      let had = 0, ticks = 0
      while (game.g.sgeMem.arm && had < 6) {
        tick()
        const now = tagged(w, 'sge').length
        assert(now - had <= E.SGE_BURST, 'called at once: ' + (now - had))
        had = now
        assert(++ticks < 2000)
      }
      assert(game.g.sgeMem.arm && had > 0, 'the whole army in one go')
    }
    part()
    up(game, true)
    seconds(w, game.api, 5)
    assert(!game.g.sgeMem.live && !game.g.sgeMem.arm && game.g.sgeMem.st.phase == 'build')
    assert.strictEqual(tagged(w, 'sge').length, 0, 'soldiers of before')
    assert.strictEqual(world(w), built)
    part()
    p.x = X
    assert(!game.g.sgeLeave(game.s, p) && game.g.sgeLeave(game.s, p) && !game.g.sgeMem.arm)
    rest(game)
    assert.strictEqual(world(w), before)
    assert.strictEqual(p.items[B], 3000)
    clean(game)
  },
  // shells break our blocks, knives pass an unwatched wall, aircraft set men down inside
  // each art, on a design where it shows: the guns break a closed thick wall, the knives climb over one,
  // the thopters set men down inside (those on the ground are killed so that the drop has its say)
  arts() {
    for (const [doctrine, design, seen] of [['guns', 'keep', r => r.fired > 0 && r.broke > 0 && r.broken > 0], ['guns', 'gate', r => r.fired > 0 && r.broke > 0], ['knives', 'winding', r => Object.keys(r.came).some(k => /^over:/.test(k))], ['air', 'keep', r => Object.keys(r.came).some(k => /^air:/.test(k))]]) {
      const game = start(33), w = game.w, p = game.p, before = world(w)
      game.g.sgeRent(game.s, p)
      game.g.sgeMem.st.doctrine = doctrine
      raise(game, design)
      p.x = X + 60
      assert(call(game))
      for (let i = 0; i < 400 && game.g.sgeMem.live; i++) {
        if (doctrine == 'air') {
          const sky = game.g.sgeMem.live.men.filter(a => /^air:/.test(a.via)).map(a => 'sgek_' + a.id)
          foes(game).filter(en => !sky.some(tag => en.tags.contains(tag))).forEach(en => kill(w, game.api, en))
        }
        seconds(w, game.api, 1)
      }
      const report = JSON.parse(w.data.dune_siege_report)
      assert(seen(report), doctrine + ': ' + JSON.stringify(report))
      if (doctrine == 'air') assert(told(p, 'sge.landed'))
      p.x = X
      if (game.g.sgeMem.st.phase == 'build') { game.g.sgeLeave(game.s, p); game.g.sgeLeave(game.s, p) }
      rest(game)
      assert.strictEqual(world(w), before, doctrine)
      clean(game)
    }
  },
  // the blockade: the two stores are set where wanted, and burning both is enough
  stores() {
    const game = start(35), w = game.w, p = game.p, before = world(w)
    game.g.sgeRent(game.s, p)
    game.g.sgeMem.st.doctrine = 'blockade'
    for (const [x, z] of [[X + 40, Z], [X, Z]]) { p.x = x; p.z = z; p.told.length = 0; assert(!game.g.sgeStore(game.s, p, 0), 'a store at ' + x) }
    assert(told(p, 'sge.no.store'))
    p.x = CX + 18.5; p.z = CZ + 36.5
    assert(game.g.sgeStore(game.s, p, 1) && told(p, 'sge.store.set'))
    same(game.g.sgeMem.st.stores[1], [18, GROUND, 36])
    p.x = X + 60; p.z = Z
    assert(call(game))
    for (let i = 0; i < 400 && game.g.sgeMem.live; i++) seconds(w, game.api, 1)
    assert.strictEqual(game.g.sgeMem.st.end, 'taken')
    assert(told(p, 'sge.store.lost') && JSON.parse(w.data.dune_siege_report).burnt == 2 && told(p, 'sge.stores'))
    rest(game)
    assert.strictEqual(world(w), before)
    clean(game)
  },
  // one fact is missing: it is learnt by going there, not before
  facts() {
    for (const doctrine of E.SGE_DOCTRINES) {
      const game = start(37), p = game.p, w = game.w
      game.g.sgeRent(game.s, p)
      const st = game.g.sgeMem.st
      st.doctrine = doctrine
      seconds(w, game.api, 3)
      p.told.length = 0
      game.g.sgeCard(game.s, p)
      assert(told(p, 'sge.scout.where') && !told(p, 'sge.fact.' + doctrine) && !st.known, doctrine)
      // within sight of the smoke, not yet at the place: nothing
      p.x = st.scout[0] + 30; p.z = st.scout[1]
      seconds(w, game.api, 3)
      assert(!told(p, 'sge.fact.' + doctrine) && !st.known, doctrine + ' from afar')
      p.x = st.scout[0]; p.z = st.scout[1]
      seconds(w, game.api, 3)
      assert.strictEqual(p.told.filter(k => k == 'sge.fact.' + doctrine).length, 1, doctrine)
      p.told.length = 0
      p.x = X; p.z = Z
      game.g.sgeCard(game.s, p)
      assert(told(p, 'sge.fact.' + doctrine))
    }
  },
  // after the last one: the walls stay, a banner, and nothing calls any more
  final() {
    const game = start(39), w = game.w, p = game.p
    w.data.dune_siege_past = JSON.stringify({ [String(p.uuid)]: Object.fromEntries(['mass', 'sappers', 'guns', 'knives', 'blockade', 'air'].map(d => ['held_' + d, 1])) })
    game.g.sgeRent(game.s, p)
    assert(game.g.sgeMem.st.doctrine.includes('+'))
    raise(game, 'winding')
    const built = JSON.parse(world(w)), bricks = p.items[B]
    assert(call(game))
    for (let i = 0; i < 200 && game.g.sgeMem.live; i++) { foes(game).forEach(en => kill(w, game.api, en)); seconds(w, game.api, 1) }
    for (let i = 0; i < 200 && game.g.sgeMem.st; i++) seconds(w, game.api, 1)
    assert(!game.g.sgeMem.st && !w.forced && told(p, 'sge.kept'), 'not settled')
    const banner = [X, GROUND, Z].join(',')
    assert(/banner$/.test(w.blocks[banner].id), 'no banner')
    delete w.blocks[banner]
    same(JSON.parse(world(w)), built)
    assert.strictEqual(p.items[B], bricks)
    assert.strictEqual(p.items['dune:solari'], 1100)
    p.told.length = 0
    seconds(w, game.api, 120)
    assert.strictEqual(p.told.length, 0, 'it calls again: ' + p.told)
    game.g.sgeCard(game.s, p)
    assert(told(p, 'sge.done') && !told(p, 'sge.intro'))
    assert(!game.g.sgeRent(game.s, p) && told(p, 'sge.no.done'))
    clean(game)
  },
  // a text of 65535 bytes or more is lost by the game
  saved() {
    const game = start(15), w = game.w
    w.hill = (x, z) => (x + z) % 2
    game.g.sgeRent(game.s, game.p)
    game.p.mainHandItem = { id: 'minecraft:chiseled_red_sandstone' }
    let n = 0
    for (let h = 1; h < 15; h++) for (let x = 12; x < 44; x++) for (let z = 12; z < 24; z++) if (place(game, x, GROUND + h, z, 'minecraft:chiseled_red_sandstone')) n++
    assert.strictEqual(n, 1200)
    seconds(w, game.api, 2)
    Object.keys(w.data).filter(k => /siege/.test(k)).forEach(k => assert(String(w.data[k]).length < 60000, k + ': ' + String(w.data[k]).length))
    up(game, true)
    game.g.sgeLoad(game.s)
    assert.strictEqual(Object.keys(game.g.sgeMem.blocks).length, 1200)
    assert.deepStrictEqual(w.errors, [])
  },
  // a man who walks to and fro under a wall moves all the time and gets nowhere: he is sent to a place close by
  stalls() {
    const e = engine(), m = e.sgeMap(flat, []), run = e.sgeBegin('mass', 0, { x: 28, y: GROUND, z: 4 }), plan = e.sgePlan(run, m)
    const man = { id: 'a', squad: 0, x: 28.5, y: GROUND, z: 4.5 }, to = []
    for (let t = 0; t < 24; t++) {
      run.t = t
      man.z = t % 2 ? 6 : 4.5
      e.sgeOrders(run, plan, [man]).forEach(o => to.push([t, Math.hypot(o.to[0] + 0.5 - man.x, o.to[2] + 0.5 - man.z)]))
    }
    assert(to[0][1] > 12, 'first order far ahead: ' + JSON.stringify(to))
    assert(to.some(a => a[0] <= 12 && a[1] <= e.SGE_WAYPOINT + 1), 'no nearer place: ' + JSON.stringify(to))
    assert(to.length <= 4, 'a nearer place is not renewed at once: ' + JSON.stringify(to))
    // one who goes ahead is left alone
    const walker = { id: 'b', squad: 0, x: 28.5, y: GROUND, z: 4.5 }
    for (let t = 0; t < 14; t++) { run.t = t; walker.z = 4.5 + t; e.sgeOrders(run, plan, [walker]); assert(!walker.short, 'walker at ' + t) }
  },
  // on the way the men march: a guard behind a wall does not turn them aside (Soldier.java). Riflemen who stop to shoot hold
  marching() {
    const soldier = fs.readFileSync(path.join(__dirname, '../mods-src/dune-creatures/src/main/java/fr/dune/creatures/Soldier.java'), 'utf8')
    assert(/order\.equals\("march"\)[^}]*hasLineOfSight\(getTarget\(\)\)[^}]*return !atHand/.test(soldier), 'Soldier.java does not march')
    const game = start(5), w = game.w, seen = {}
    game.g.sgeRent(game.s, game.p)
    raise(game, 'winding')
    assert(call(game))
    seconds(w, game.api, 12, () => foes(game).forEach(en => { if (en.goal) seen[en.order] = 1 }))
    same(Object.keys(seen).sort(), ['hold', 'march'])
  },
  // a rifleman who marches stands as long as he sees a guard (Soldier.java: his place 12 blocks away or less): here he always
  // sees one. In the game two of them stood 180 seconds outside the first wall of the keep
  bounds() {
    const soldier = fs.readFileSync(path.join(__dirname, '../mods-src/dune-creatures/src/main/java/fr/dune/creatures/Soldier.java'), 'utf8')
    assert(/order\.equals\("push"\)\) \{\s*return far > 2\.5 \? place : null;/.test(soldier), 'Soldier.java does not push')
    assert(/frontOrder\(o\.order, /.test(fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_siege.js'), 'utf8')), 'the order is not passed on')
    const e = engine(), d = e.sgeDesign('keep', 2), blocks = []
    d.cells.forEach(c => { for (let h = 0; h < c[2]; h++) blocks.push([c[0], GROUND + h, c[1], 1]) })
    const m = e.sgeMap(flat, blocks), field = e.sgeField(m, e.sgeHeartOf(flat), false), at = e.sgeMuster(field, 2), run = e.sgeBegin('mass', 2, at), plan = e.sgePlan(run, m)
    const man = { id: 'a', squad: 0, gun: true, x: at.x + 0.5, y: GROUND, z: at.z + 0.5 }
    let order = '', stood = 0, longest = 0, there = 0
    for (run.t = 0; run.t < e.SGE_TIME && !there; run.t++) {
      e.sgeOrders(run, plan, [man]).forEach(o => { order = o.order })
      let far = Math.hypot(man.to[0] + 0.5 - man.x, man.to[2] + 0.5 - man.z)
      if (order != 'hold' && far > 2.5 && (order == 'push' || far > 12)) {
        let road = e.sgeRoad(plan.field, e.sgeNode(plan.field, man.x, man.y, man.z)), p = e.sgeOf(m, road[Math.min(3, road.length - 1)])
        man.x = p.x + 0.5; man.z = p.z + 0.5
        stood = 0
      } else if (run.t > e.SGE_COVER) longest = Math.max(longest, ++stood)
      if (e.sgeSteps(man.x, man.z) < e.SGE_NEAR) there = run.t
    }
    assert(there, 'the rifleman never gets to the heart')
    assert(longest <= e.SGE_STALL + 3, 'he stood ' + longest + ' seconds')
  },
  // a road looked for again is worked out over several ticks, and is the same as in one go
  slices() {
    const e = engine(), d = e.sgeDesign('keep', 0), blocks = []
    d.cells.forEach(c => { for (let h = 0; h < c[2]; h++) blocks.push([c[0], GROUND + h, c[1], 1]) })
    const m = e.sgeMap(flat, blocks), muster = { x: 28, y: GROUND, z: 4 }, whole = e.sgePlan(e.sgeBegin('sappers', 0, muster), m)
    const run = e.sgeBegin('sappers', 0, muster), job = e.sgePlanner(run, m)
    let plan = null, pieces = 0
    while (!plan) { let left = 4; plan = e.sgePlanOn(job, run, () => --left > 0); assert(++pieces < 1000) }
    assert(pieces > 10, 'pieces: ' + pieces)
    same(plan.field.cost, JSON.parse(JSON.stringify(whole.field.cost)))
    // in the game: a clock that runs 3 ms at each look, so a tick holds a handful of looks
    const game = start(5), w = game.w
    let clock = 0
    Object.defineProperty(w, 'clock', { get: () => clock += 3 })
    game.g.sgeRent(game.s, game.p)
    game.g.sgeMem.st.doctrine = 'sappers'
    raise(game, 'winding')
    assert(call(game))
    const live = game.g.sgeMem.live
    assert(live.job && !live.plan, 'planned at once')
    let ticks = 0
    while (live.job) { game.api.fire('ServerEvents.tick', { server: game.s }); w.tick++; assert(++ticks < 2000) }
    assert(live.plan && !live.plan.toHeart && ticks > 3, 'ticks: ' + ticks)
    assert.deepStrictEqual(w.errors, [])
  },
  // the salt pans are smooth quartz and are ground; a smooth thing hollow underneath, or of another stone, is built
  pans() {
    const rent = change => { const game = start(); change(game.w); game.g.sgeRent(game.s, game.p); return game }
    assert(rent(w => { w.soil = () => 'minecraft:smooth_quartz' }).g.sgeMem.st, 'salt pans refused')
    const hull = rent(w => { w.soil = () => 'minecraft:smooth_quartz'; w.blocks[[X, GROUND - 3, Z].join(',')] = { id: 'minecraft:air', box: null } })
    assert(!hull.g.sgeMem.st && told(hull.p, 'sge.no.built'), 'a hull accepted')
    // the ridges of dried salt: a slab on calcite is ground, on anything else it is a floor somebody laid
    const crust = (...below) => rent(w => {
      w.soil = () => 'minecraft:calcite'
      const column = ['minecraft:smooth_quartz_slab'].concat(below)
      column.forEach((id, i) => { w.blocks[[X, GROUND - 1 - i, Z].join(',')] = { id: id, box: null } })
    })
    const ridge = crust('minecraft:calcite')
    assert(ridge.g.sgeMem.st, 'a ridge of salt refused')
    // one ridge over another, as the world really makes them
    const slab = 'minecraft:smooth_quartz_slab'
    assert(crust(slab, 'minecraft:calcite').g.sgeMem.st, 'two ridges of salt refused')
    assert(crust(slab, 'minecraft:smooth_quartz', slab, 'minecraft:calcite').g.sgeMem.st, 'a pile of salt refused')
    assert(!crust(slab, 'minecraft:sandstone').g.sgeMem.st, 'two slabs on a laid floor accepted')
    assert(!crust(slab, 'minecraft:air').g.sgeMem.st, 'slabs over a hollow accepted')
    const paved = crust('minecraft:sandstone')
    assert(!paved.g.sgeMem.st && told(paved.p, 'sge.no.built'), 'a laid floor accepted')
    // a guard is posted by a player who stands on such a slab, his feet half a block lower
    ridge.p.y = GROUND - 0.5
    assert(ridge.g.sgePost(ridge.s, ridge.p), 'no guard on a ridge of salt: ' + ridge.p.told.slice(-1))
    assert.strictEqual(ridge.g.sgeMem.st.posts[0][1], GROUND)
    const house = rent(w => { w.soil = x => x == X ? 'minecraft:smooth_sandstone' : 'minecraft:sand' })
    assert(!house.g.sgeMem.st && told(house.p, 'sge.no.built'))
  },
  // a charge opens one block deep: three pass a wall 3 thick, not 4 (docs/LIVING_STORY.md 6.14)
  thickness() {
    for (const [thick, through] of [[3, true], [4, false]]) {
      const e = engine(), blocks = []
      for (let x = 0; x < 56; x++) for (let z = 0; z < 56; z++) {
        const r = Math.max(Math.abs(x - 28), Math.abs(z - 28))
        if (r >= 6 && r < 6 + thick) for (let h = 0; h < 3; h++) blocks.push([x, GROUND + h, z, 1])
      }
      const m = e.sgeMap(flat, blocks), run = e.sgeBegin('sappers', 0, { x: 28, y: GROUND, z: 4 })
      let plan = e.sgePlan(run, m)
      for (let i = 0; i < 100 && run.charges > 0; i++) {
        const f = run.front
        assert(f, 'no wall to open')
        const gone = e.sgeSap(run, m, [{ sap: true, x: f.x + 0.5, y: f.y, z: f.z + 0.5 }])
        if (gone) { gone.forEach(b => { delete m.mine[e.sgeAt(b[0], b[2])][b[1]] }); plan = e.sgePlan(run, m) }
      }
      assert.strictEqual(run.charges, 0)
      assert.strictEqual(plan.walk.cost[e.sgeNode(plan.walk, 28.5, GROUND, 4.5)] !== undefined, through, 'a wall ' + thick + ' thick')
    }
  },
  // the words an operator and a player can write
  commands() {
    const game = start(17), paths = {}
    const node = name => {
      const n = { name, kids: [], requires(f) { n.guard = f; return n }, executes(f) { n.run = f; return n }, then(k) { n.kids.push(k); return n } }
      return n
    }
    let root = null
    const e = { commands: { literal: node, argument: (k, t) => node('<' + k + '>') }, arguments: { INTEGER: { create: () => 0, getResult: (c, k) => c.args[k] } }, register: r => { if (r.name == 'dune_siege') root = r } }
    game.api.fire('ServerEvents.commandRegistry', e)
    const walk = (n, at, guard) => { const here = at + ' ' + n.name; paths[here.trim()] = { run: n.run, guard: guard || n.guard }; n.kids.forEach(k => walk(k, here, guard || n.guard)) }
    walk(root, '')
    const said = [], src = { player: game.p, server: game.s, sendSystemMessage: t => said.push(t), sendSuccess: () => {}, getPosition: () => ({ x: () => X, z: () => Z }) }
    const say = (what, args) => { assert(paths[what] && paths[what].run, what); paths[what].run({ source: src, args }); seconds(game.w, game.api, 1) }
    for (const k of ['on', 'off', 'check', 'stop', 'doctrine mass', 'robot gate sappers', 'robot keep mass <x> <z>']) assert(paths['dune_siege ' + k].guard && !paths['dune_siege ' + k].guard({ hasPermission: () => false }), k)
    E.SGE_DESIGNS.forEach(d => E.SGE_DOCTRINES.forEach(k => assert(paths[`dune_siege robot ${d} ${k}`])))
    say('dune_siege'); say('dune_siege rent')
    assert(game.g.sgeMem.st)
    say('dune_siege'); say('dune_siege doctrine sappers'); say('dune_siege check'); say('dune_siege post')
    // over RCON an answer must be there when the command ends, before any tick
    const now = (what, args) => { const had = said.length; paths[what].run({ source: src, args }); assert(said.length > had, 'no answer at once: ' + what); return said[said.length - 1] }
    now('dune_siege check'); now('dune_siege doctrine sappers')
    assert.strictEqual(game.g.sgeMem.st.doctrine, 'sappers')
    say('dune_siege off'); say('dune_siege assault')
    assert(told(game.p, 'front.closed') && !game.g.sgeMem.live)
    say('dune_siege on'); say('dune_siege assault')
    assert(game.g.sgeMem.live)
    say('dune_siege')
    assert.strictEqual(now('dune_siege stop').key, 'sge.leaving')
    seconds(game.w, game.api, 1)
    rest(game)
    game.w.colonies.push({ x: X + 200, z: Z, owner: 'x' })
    assert.strictEqual(now('dune_siege robot keep mass <x> <z>', { x: X, z: Z }).key, 'sge.no.home')
    assert(game.w.log.some(t => /SIEGE trial refused: home, keep mass at/.test(t)), game.w.log.join('\n'))
    game.w.colonies.length = 0
    assert.strictEqual(now('dune_siege robot keep mass <x> <z>', { x: X, z: Z }).key, 'sge.robot')
    now('dune_siege stop')
    seconds(game.w, game.api, 1)
    rest(game)
    say('dune_siege robot keep mass <x> <z>', { x: X, z: Z })
    assert(game.g.sgeMem.st.robot && said.length > 3)
    clean(game)
  }
}
Object.keys(CASES).filter(k => !only || k == only).forEach(k => { const t = Date.now(); CASES[k](); console.log(`${k}: ok (${Date.now() - t} ms)`) })

// ---------- the others keep off ----------
{
  const hook = (f, n) => assert.strictEqual((read(f).match(/typeof sge(Holds|Points|Load) == 'function'/g) || []).length, n, f)
  hook('dune_camps.js', 1); hook('dune_storms.js', 1); hook('dune_green.js', 1); hook('dune_immersion.js', 2); hook('dune_front.js', 1); hook('dune_fort.js', 1); hook('dune_pistons.js', 1)
  assert(/OPS_SHARE = .*'sge'/.test(read('dune_ops.js')))
}

// ---------- faults put back in: each one must be caught ----------
if (!only) {
  const plain = fs.readFileSync, G = 'dune_siege.js', R = 'dune_siege_engine.js', F = 'dune_siege_field.js'
  const FAULTS = [
    ['no distance to colonies', G, "if (points.some(q => !(off(q) >= SGE_KEEP_OFF))) return 'home'", '', 'refusals'],
    ['claims not looked at', G, 'if (all.getChunk(', 'if (false && all.getChunk(', 'refusals'],
    ['cactuses not planted again', G, 'sgeCactus(s, st, true)', '', 'refusals'],
    ['cactuses left on the plot', G, 'sgePut(s)\n  sgeCactus(s, st, false)', 'sgePut(s)', 'refusals'],
    ['cactuses forgotten at a restart', G, 'tall: g.tall || []', 'tall: []', 'refusals'],
    ['ore taken for a building', G, ' || SGE_ORE.test(under)', '', 'refusals'],
    ['unread data written over', G, 'sgeMem.bad = true', 'sgeMem.bad = false', 'refusals'],
    ['blocks not in the hand', G, '|| !sgeInHand(p, id)', '', 'hands'],
    ['blocks that hold things', R, 'solid && !holds &&', 'solid &&', 'rules'],
    ['closed box accepted', F, 'if (!sgeMuster(arm.walk, st.side)) {', 'if (false) {', 'numbers'],
    ['the army called in one tick', F, 'splice(0, SGE_BURST)', 'splice(0, 99)', 'arming'],
    ['walls changed while the army is called', G, "!sgeMem.ground || sgeMem.arm) return 'phase'", "!sgeMem.ground) return 'phase'", 'arming'],
    ['the last siege forgotten', G, 'mine.done = 1; ', '', 'final'],
    ['the last walls taken down', G, "if (st.end == 'kept') { sgeSettle(s, st); return }", '', 'final'],
    ['one wave only', F, 'let come = sgeComing(run, live.reserve, live.men.length)', 'let come = []', 'held'],
    ['shells break nothing', F, 'sgeOpenWall(s, st, live, shell.cells)', '0', 'arts'],
    ['nobody climbs', F, 'sgeClimb(run, m, live.plan.dig, live.men, guards)', '[]', 'arts'],
    ['the fact told from anywhere', F, 'frontFar(p, at.x, at.z) <= SGE_FOUND', 'true', 'facts'],
    ['more than 24 men', R, /Math\.min\(SGE_FOES, /, 'Math.min(99, ', 'rules'],
    ['six blocks a second', G, 'left = SGE_PACE, gone', 'left = 99, gone', ''],
    ['the ground cleared at once', G, "sort((a, b) => b[1] - a[1]), left = SGE_PACE", "sort((a, b) => b[1] - a[1]), left = 40", 'held'],
    ['walls not looked at before they go', G, "return String(block.id) == st.ids[b[0]] && block.entity == null", 'return true', 'stranger'],
    ['nothing lost by a defeat', G, "sgeOwed(st.count, st.end == 'taken')", 'sgeOwed(st.count, false)', 'taken'],
    ['what the army broke is not counted', G, 'if (b[2]) st.count[id]', 'if (b[2]) st.nil', 'taken'],
    ['paid each time as the first', G, 'q[st.doctrine] = 1', 'q[st.doctrine] = 0', 'held'],
    ['whoever comes at the end is paid', G, 'live.here[id] * 2 >= run.t', 'true', 'held'],
    ['given before it is struck', G, 'sgeMem.st = null\n  sgeMem.blocks = {}\n  sgeMem.ground = null\n  sgePut(s) // struck', 'sgeMem.blocks = {}\n  sgePut(s) // struck', 'hands'],
    ['the assault goes on after a restart', G, "else sgeOff(s, st, 'restart')", "else { st.phase = 'build'; sgeStart(s, st) }", 'restarts'],
    ['the hole is not mended', G, "if (sgeMem.live) sgeFight(s, st)\n    else sgeOff(s, st, 'restart')", "if (sgeMem.live) sgeFight(s, st)\n    else st.phase = 'build'", 'restarts'],
    ['nobody is told after a restart', G, 'if (st.word) sgeWord(s, st)', '', 'restarts'],
    ['told again every second', G, 'st.word = false', '', 'restarts'],
    ['a block comes back without its state', G, "${st.states[b[2] - 1] || ''} keep", ' keep', 'restarts'],
    ['old soldiers come back', G, "if (!sgeMem.summoning && e.entity", 'if (false && e.entity', 'restarts'],
    ['walking away costs nothing', G, 'if (!owner) { sgeOff', 'if (true) { sgeOff', 'fled'],
    ['an empty plot fights on', G, 'if (run.alone >= SGE_ALONE)', 'if (false)', 'alone'],
    ['chunks held for ever', G, "sgeForce(s, st, false)\n  sgeMem.st = null\n  sgeMem.blocks = {}\n  sgeMem.ground = null\n  sgePut(s) // struck", 'sgeMem.st = null\n  sgeMem.blocks = {}\n  sgeMem.ground = null\n  sgePut(s) // struck', 'hands'],
    ['the fighter stays a target', G, "p.removeTag('dune_front_fighter')", '0', 'taken'],
    ['a trial taken up again', G, 'if (st.session != SGE_SESSION) {', 'if (false) {', 'robot'],
    ['closed, yet it attacks', G, "function sgeCall(s, p) {\n  let st = sgeLoad(s)\n  if (!sgeOpen(s))", 'function sgeCall(s, p) {\n  let st = sgeLoad(s)\n  if (false)', 'commands'],
    ['to and fro under a wall for ever', R, 'else if (stalled) rank = 2.5', '', 'stalls'],
    ['sent every second to a place behind the wall', R, 'if (squads[q].stalled) { a.best', '{ a.best', 'bounds'],
    ['turned aside by a guard behind a wall', R, "'push' : 'march'", "'push' : 'hold'", 'marching'],
    ['a rifleman stands and shoots for ever', R, "a.short && a.gun ? 'push' : 'march'", "'march'", 'bounds'],
    ['the whole road in one tick', G, '() => Date.now() - from < SGE_THINK', 'null', 'slices'],
    ['ridges of salt taken for a building', 'dune_fort.js', 'if (top != FRT_CRUST) return top', 'return top', 'pans'],
    ['a ridge over another taken for a building', 'dune_fort.js', '(bed == FRT_CRUST || bed == FRT_PANS)) bed', '(bed == top && down < 2)) bed', 'pans'],
    ['any slab taken for salt', 'dune_fort.js', "return bed == 'minecraft:calcite' ? bed : top", "return 'minecraft:calcite'", 'pans'],
    ['no guard on a slab', G, 'Math.floor(p.y + 0.51)', 'Math.floor(p.y + 0.01)', 'pans'],
    ['salt pans taken for a building', G, "under == FRT_PANS ? !frtPanned(s, FRONT_DIM, x + dx, y, z + dz) : ", '', 'pans'],
    ['a charge too few for three blocks', R, 'SGE_CHARGES = 3', 'SGE_CHARGES = 2', 'thickness'],
    ['the answer comes a tick late', G, 'fn(src.server, t => src.sendSystemMessage(t), src)', 'src.server.scheduleInTicks(1, () => fn(src.server, t => src.sendSystemMessage(t), src))', 'commands'],
    ['a trial refused without a trace', G, 'console.info(`SIEGE trial refused:', 'String(`SIEGE trial refused:', 'commands']
  ]
  CASES.rules = () => { const e = engine(); assert(e.sgeCount(9, 1.25) <= 24 && !e.sgeAllowed('minecraft:bricks', true, true)) }
  // a block of the list replaced by a stranger's: it stays
  CASES.stranger = () => {
    const game = start(21), w = game.w
    game.g.sgeRent(game.s, game.p)
    place(game, 20, GROUND, 20); place(game, 22, GROUND, 20)
    const k = [CX + 20, GROUND, CZ + 20].join(',')
    w.blocks[k] = { id: 'minecraft:chest', box: { slots: [] } }
    game.g.sgeLeave(game.s, game.p); game.g.sgeLeave(game.s, game.p)
    rest(game)
    assert(w.blocks[k] && game.p.items[B] == 2999)
  }
  // seven blocks to put back: two seconds, not one
  CASES.pace = () => {
    const game = start(23), w = game.w
    game.g.sgeRent(game.s, game.p)
    for (let x = 14; x < 23; x++) place(game, x, GROUND, 20)
    const st = game.g.sgeMem.st
    st.states = ['']
    Object.keys(game.g.sgeMem.blocks).forEach(k => { game.g.sgeMem.blocks[k][2] = 1; const c = k.split(',').map(Number); delete w.blocks[[CX + c[0], c[1], CZ + c[2]].join(',')] })
    st.phase = 'mend'
    seconds(w, game.api, 6)
    assert(st.phase == 'build' && Object.keys(w.blocks).length == 9)
    clean(game)
  }
  FAULTS[7] = ['nine blocks put back at once', G, 'gone.slice(0, SGE_PACE).forEach', 'gone.forEach', 'pace']
  FAULTS.push(['the plot named is good on its very block only', G, '<= SGE_SHOWN', '< 0', 'refusals'], ['the plot named is given from anywhere', G, '<= SGE_SHOWN', '< 1e6', 'refusals'])
  FAULTS.push(['a plot where a road is to be laid', G, "if (sgeRoads(s, x, z, 0)(x, z)) return 'road'", '', 'refusals'], ['the search stops at the road', G, 'road(q.x, q.z) || ', '', 'refusals'])
  CASES.rules(); CASES.stranger(); CASES.pace()
  let missed = []
  FAULTS.forEach(([what, file, from, to, where]) => {
    const text = plain(path.join(__dirname, '../server/kubejs/server_scripts', file), 'utf8').replace(/\r/g, ''), wrong = text.replace(from, () => to)
    assert(wrong != text, 'the fault no longer fits the code: ' + what)
    fs.readFileSync = function (f) { return String(f).endsWith(file) ? wrong : plain.apply(fs, arguments) }
    let caught = false
    try { CASES[where]() } catch (err) { caught = true } finally { fs.readFileSync = plain }
    if (!caught) missed.push(what)
  })
  assert.deepStrictEqual(missed, [], 'faults not caught')
  console.log(FAULTS.length + ' faults put back in, all caught')
}
console.log('siege ok')
