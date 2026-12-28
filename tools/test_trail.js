// Trails and caches made by players: the rules alone, then the game side on a false server: node tools/test_trail.js
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, restart, read, GROUND, DIM } = require('./fake_game.js')
const LANGS = path.join(__dirname, '../server/kubejs/assets/dune/lang')
const FILES = ['dune_trail_engine.js', 'dune_trail.js']
const NAMES = ['TRL', 'TRL_WORDS', 'TRL_WINDS', 'TRL_DAY', 'trlNew', 'trlStart', 'trlSign', 'trlCache', 'trlProve', 'trlAuthorAt', 'trlFollow', 'trlFollowerAt',
  'trlPay', 'trlClose', 'trlSweep', 'trlFremen', 'trlFremenPay', 'trlWind', 'trlOwn', 'trlTrail', 'trlMem', 'trlShow', 'trlNewTrail', 'trlPutSign', 'trlAskCache',
  'trlWalkOwn', 'trlDrop', 'trlTake', 'trlAskFremen', 'trlStop', 'trlOps', 'trlFuneral', 'trlFuneralRow']
const same = (a, b, what) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, what)

// ---------- the texts: each one in the code exists, in 11 languages ----------
{
  const code = read(FILES[0]) + read(FILES[1]), all = fs.readdirSync(LANGS).filter(f => /\.json$/.test(f))
  assert.strictEqual(all.length, 11)
  const g = {}
  vm.runInNewContext(read(FILES[0]) + ';this.w = TRL_WORDS; this.v = TRL_WINDS', g)
  const keys = new Set((code.match(/'trl\.[a-z_.]+'/g) || []).map(k => k.slice(1, -1)).filter(k => !/\.$/.test(k)))
  ;(code.match(/trlTell\([a-z\[\]0-9]+, '[a-z]+', '[a-z_.]+'/g) || []).forEach(m => { const k = m.split("'")[3]; if (!/\.$/.test(k)) keys.add('trl.' + k) })
  g.w.forEach(w => keys.add('trl.word.' + w))
  g.v.forEach(w => keys.add('trl.wind.' + w))
  ;['on', 'off', 'test', 'reset'].forEach(w => keys.add('trl.op.' + w))
  ;['busy', 'full', 'nodraft', 'closed', 'word', 'most', 'near', 'far', 'signs', 'short', 'nocache', 'empty', 'own', 'shut', 'already', 'dim', 'colony', 'claim', 'work', 'place', 'double', 'fremen', 'mourned', 'still']
    .forEach(w => keys.add('trl.no.' + w))
  ;['again', 'pair', 'day'].forEach(w => keys.add('trl.nopay.' + w))
  ;['mine.walk', 'mine.draft', 'own', 'start', 'fremen.start', 'fremen.end', 'fremen.again', 'funeral.words', 'funeral.rings'].forEach(k => keys.add('trl.' + k))   // named with a choice or given to trlDirect
  all.forEach(f => {
    const words = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
    keys.forEach(k => assert(words['dune.' + k], f + ': ' + k))
    assert(!Object.keys(words).some(k => /^dune\.trl\./.test(k) && !keys.has(k.slice(5))), f + ': a text nobody shows')
  })
}

// ---------- the rules ----------
{
  const c = {}
  vm.runInNewContext(read(FILES[0]) + ';this.g = {' + NAMES.filter(n => !/trlMem|trlShow|trlNewTrail|trlPutSign|trlAskCache|trlWalkOwn|trlDrop|trlTake|trlAskFremen|trlStop|trlOps|trlFuneral/.test(n)) + '}', c)
  const g = c.g, day = g.TRL_DAY, st = g.trlNew()
  assert.strictEqual(st.on, false, 'shut by default')
  assert.strictEqual(g.trlWind(0, -5), 'n'); assert.strictEqual(g.trlWind(5, 0), 'e'); assert.strictEqual(g.trlWind(-5, 5), 'sw')
  assert.strictEqual(g.trlSign(st, 'a', 0, 64, 0, 'rock'), 'nodraft')
  assert.strictEqual(g.trlStart(st, 'a', 'A', 0), ''); assert.strictEqual(g.trlStart(st, 'a', 'A', 0), 'busy')
  assert.strictEqual(g.trlSign(st, 'a', 0, 64, 0, 'nope'), 'word')
  assert.strictEqual(g.trlSign(st, 'a', 0, 64, 0, 'rock'), '')
  assert.strictEqual(g.trlSign(st, 'a', 10, 64, 0, 'sand'), 'near')
  assert.strictEqual(g.trlSign(st, 'a', 200, 64, 0, 'sand'), 'far')
  assert.strictEqual(g.trlCache(st, 'a', 130, 64, 0), 'signs')
  assert.strictEqual(g.trlSign(st, 'a', 30, 64, 0, 'sand'), '')
  assert.strictEqual(g.trlSign(st, 'a', 3, 64, 0, 'sand'), 'near', 'not folded onto an earlier sign')
  assert.strictEqual(g.trlSign(st, 'a', 60, 64, 0, 'high'), '')
  assert.strictEqual(g.trlCache(st, 'a', 70, 64, 0), 'short')
  assert.strictEqual(g.trlCache(st, 'a', 300, 64, 0), 'far')
  assert.strictEqual(g.trlProve(st, 'a'), 'nocache')
  assert.strictEqual(g.trlFollow(st, 'b', 1), 'shut', 'a draft is not followed')
  assert.strictEqual(g.trlCache(st, 'a', 125, 64, 0), '')
  assert.strictEqual(g.trlSign(st, 'a', 160, 64, 0, 'high'), 'closed')
  assert.strictEqual(g.trlProve(st, 'a'), '')
  assert.strictEqual(g.trlFollow(st, 'b', 1), 'shut', 'not open before its author walked it')
  const t = g.trlOwn(st, 'a')
  assert.strictEqual(g.trlAuthorAt(st, t, 60, 64, 0), '', 'in order')
  assert.strictEqual(g.trlAuthorAt(st, t, 0, 90, 0), '', 'not from the air')
  ;[0, 30, 60].forEach(x => assert.strictEqual(g.trlAuthorAt(st, t, x, 64, 0), 'sign'))
  assert.strictEqual(g.trlAuthorAt(st, t, 125, 64, 0), 'open')
  assert.strictEqual(g.trlFollow(st, 'a', 1), 'own')
  assert.strictEqual(g.trlFollow(st, 'b', 1), ''); assert.strictEqual(g.trlFollow(st, 'b', 1), 'already')
  same(g.trlPay(st, t, 'b', 0), { follower: 30, author: 15, why: '' })
  same(g.trlPay(st, t, 'b', 0), { follower: 0, author: 0, why: 'again' })
  same(st.owed, { b: 30, a: 15 })
  // two friends: twice in seven days, either way round, whatever the trails
  const other = (by, num) => ({ num: num, by: by, wins: 0, at: 0 })
  assert.strictEqual(g.trlPay(st, other('b', 50), 'a', day).why, '')
  assert.strictEqual(g.trlPay(st, other('a', 51), 'b', 2 * day).why, 'pair')
  assert.strictEqual(g.trlPay(st, other('b', 52), 'a', 3 * day).why, 'pair')
  assert.strictEqual(g.trlPay(st, other('a', 53), 'b', 8 * day).why, '', 'a week later')
  // three paid trails a day as follower, three as author
  const d = g.trlNew()
  ;['p', 'q', 'r'].forEach((by, i) => assert.strictEqual(g.trlPay(d, other(by, i + 1), 'f', 0).why, ''))
  assert.strictEqual(g.trlPay(d, other('s', 4), 'f', 0).why, 'day')
  assert.strictEqual(g.trlPay(d, other('s', 5), 'f', day).why, '')
  ;['u', 'v', 'w'].forEach((f, i) => assert.strictEqual(g.trlPay(d, other('z', 10 + i), f, 0).author, 15))
  same(g.trlPay(d, other('z', 13), 'x', 0), { follower: 30, author: 0, why: '' })
  // left alone
  const o = g.trlNew()
  g.trlStart(o, 'a', 'A', 0)
  assert.strictEqual(g.trlSweep(o, 6 * day), 0); assert.strictEqual(g.trlSweep(o, 8 * day), 1); assert.strictEqual(o.trails.length, 0)
  for (let i = 0; i < 30; i++) assert.strictEqual(g.trlStart(o, 'p' + i, 'P', 0), '')
  assert.strictEqual(g.trlStart(o, 'x', 'X', 0), 'full')
  // a Fremen trail: four signs and an end, once a day
  let r = 0.1
  const w = g.trlFremen(o, () => (r = (r * 9301 + 0.4929) % 1), 0, 64, 0)
  assert.strictEqual(w.signs.length, 4); assert.strictEqual(w.cache.length, 3)
  assert.strictEqual(g.trlFremenPay(o, 'a', 0), 12); assert.strictEqual(g.trlFremenPay(o, 'a', 5), 0); assert.strictEqual(g.trlFremenPay(o, 'a', day), 12)
}

// ---------- the game ----------
const extra = w => ({
  Date: { now: () => w.day * 86400000 + w.tick * 50 }, console: { warn: t => w.errors.push(String(t)), error: t => w.errors.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z }, ImmChunkPos: function (l, at) { this.at = at },
  ImmClaims: { api: () => ({ isManagerLoaded: () => true, getManager: () => ({ getChunk: c => w.claim(c.at.x, c.at.z) ? {} : null }) }) },
  ImmColonies: { getInstance: () => ({ getColonies: () => w.towns.map(t => ({ getCenter: () => ({ getX: () => t[0], getZ: () => t[1] }) })) }) },
  joueurs: s => { w.asked++; const l = []; s.players.forEach(p => l.push(p)); return l },
  routesPay: (p, n) => { p.paid = (p.paid || 0) + n }
})
const VOYAGES = read('dune_voyages.js')
const WINDOW = ['dvButton', 'dvTellraw'].map(n => new RegExp('^function ' + n + '\\([\\s\\S]*?^\\}', 'm').exec(VOYAGES)[0]).join('\n')
function up(game, again) {
  const { w } = game
  game.api = again ? restart(w, FILES, NAMES, extra(w)) : boot(w, FILES, NAMES, extra(w))
  vm.runInContext(WINDOW, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  const level = game.s.getLevel(DIM)
  level.structureManager = () => ({ hasAnyStructureAt: at => w.structure(at.x, at.z) })
  game.P.forEach(p => { p.server = game.s; p.level = level })
}
function person(w, name, x, z) {
  const p = player(w, name, x, z), flat = x => x && x.key ? [x.key].concat(...(x.args || []).map(flat)) : []
  p.tell = x => { p.told.push(...flat(x)) }
  return p
}
function start(names) {
  const w = makeWorld(7)
  Object.assign(w, { errors: [], claim: () => false, structure: () => false, towns: [], day: 100, asked: 0, view: 10000 })
  const game = { w, P: names.map(n => person(w, n, 0, 0)) }
  up(game)
  return game
}
const data = game => JSON.parse(game.w.data.dune_trail || '{"trails":[],"walk":{},"owed":{},"news":{},"done":{},"log":[]}')
const told = (p, key) => p.told.indexOf('trl.' + key) >= 0
const forget = game => game.P.forEach(p => { p.told = [] })
const at = (p, x, z, y) => { p.x = x; p.z = z; p.y = y === undefined ? GROUND : y }
const go = (game, n) => seconds(game.w, game.api, n || 1)
const clean = game => { assert.deepStrictEqual(game.w.bad, []); assert.deepStrictEqual(game.w.errors, []) }
const box = slots => ({ slots, getContainerSize: () => 27, getItem: i => ({ isEmpty: () => !slots[i] }) })
function setDown(game, p, x, z, id, items) {
  const k = [x, GROUND, z].join(',')
  game.w.blocks[k] = { id: id || 'minecraft:barrel', box: box(items === undefined ? [{ id: 'minecraft:diamond', n: 5 }] : items) }
  game.api.fire('BlockEvents.placed', { player: p, server: game.s, block: game.api.blockAt(x, GROUND, z), cancel: () => assert.fail('a block is never refused') })
  return k
}
// signs along x from x0, the cache at x0 + 125
function draw(game, p, x0, z) {
  game.g.trlNewTrail(game.s, p)
  ;[0, 40, 80].forEach((dx, i) => { at(p, x0 + dx, z); game.g.trlPutSign(game.s, p, ['rock', 'sand', 'high'][i]) })
  game.g.trlAskCache(game.s, p)
  return setDown(game, p, x0 + 125, z)
}
function prove(game, p, x0, z) {
  game.g.trlWalkOwn(game.s, p)
  ;[0, 40, 80, 124].forEach(dx => { at(p, x0 + dx, z); go(game) })
}
function follow(game, list, x0, z) { [0, 40, 80, 124].forEach(dx => { list.forEach(p => at(p, x0 + dx, z)); go(game) }) }
const numOf = (game, p) => data(game).trails.find(t => t.by === p.uuid).num
function opened(names, x0) {
  const game = start(names)
  game.g.trlOps(game.s, game.P[0], 'on')
  const key = draw(game, game.P[0], x0 || 0, 0)
  prove(game, game.P[0], x0 || 0, 0)
  assert.strictEqual(data(game).trails[0].phase, 'open', game.P[0].told.join(' '))
  forget(game)
  at(game.P[0], 0, 500)
  return Object.assign(game, { key })
}
const holds = (game, key) => JSON.stringify(game.w.blocks[key].box.slots)

// shut until an operator says on: nothing is kept, a barrel set down is only a barrel
{
  const game = start(['Alia']), [a] = game.P
  ;[() => game.g.trlShow(game.s, a), () => game.g.trlNewTrail(game.s, a), () => game.g.trlPutSign(game.s, a, 'rock'), () => game.g.trlAskFremen(game.s, a), () => game.g.trlTake(game.s, a, 1)].forEach(f => f())
  setDown(game, a, 5, 5)
  go(game, 3)
  assert(told(a, 'off')); assert.strictEqual(game.w.data.dune_trail, undefined); assert.strictEqual(game.w.asked, 0)
  clean(game)
}
// the whole way: drawn, walked by its author, followed, paid once; nothing built, nothing moved
{
  const game = start(['Alia', 'Bijaz']), [a, b] = game.P
  game.g.trlOps(game.s, a, 'on')
  game.g.trlShow(game.s, a)
  go(game, 5)
  assert.strictEqual(game.w.asked, 0, 'with nothing going on the second looks at nobody')
  const key = draw(game, a, 0, 0), world = JSON.stringify(game.w.blocks), stock = holds(game, key)
  assert(told(a, 'cached'), a.told.join(' '))
  go(game, 3)
  assert.strictEqual(game.w.asked, 0, 'a draft costs nothing')
  at(b, 0, 0); game.g.trlTake(game.s, b, 1)
  assert(told(b, 'no.shut'))
  prove(game, a, 0, 0)
  assert(told(a, 'open'), a.told.join(' '))
  at(a, 0, 500); forget(game)
  game.g.trlTake(game.s, a, 1); assert(told(a, 'no.own'))
  game.g.trlTake(game.s, b, 1); assert(told(b, 'start'))
  at(b, 80, 0); go(game); assert(!told(b, 'sign'), 'in order')
  follow(game, [b], 0, 0)
  assert.strictEqual(b.paid, 30, b.told.join(' ')); assert.strictEqual(a.paid, 15)
  assert(told(b, 'found') && told(a, 'followed'))
  go(game, 5)
  assert.strictEqual(b.paid, 30); assert.strictEqual(a.paid, 15)
  // again: followed, not paid
  forget(game); at(b, 0, 0); game.g.trlTake(game.s, b, 1); assert(told(b, 'walked'))
  follow(game, [b], 0, 0)
  assert(told(b, 'nopay.again')); assert.strictEqual(b.paid, 30); assert.strictEqual(a.paid, 15)
  assert.strictEqual(holds(game, key), stock, 'the cache is not touched')
  assert.strictEqual(JSON.stringify(game.w.blocks), world, 'no block is set, broken or replaced')
  same(a.items, {}); same(b.items, {})
  clean(game)
}
// two arrive in the same second: both paid, each once
{
  const game = opened(['Alia', 'Bijaz', 'Chani']), [a, b, c] = game.P
  game.g.trlTake(game.s, b, 1); game.g.trlTake(game.s, c, 1)
  follow(game, [b, c], 0, 0); go(game, 3)
  same([a.paid, b.paid, c.paid], [30, 30, 30])
  assert.strictEqual(data(game).trails[0].wins, 2)
  clean(game)
}
// leaving and restarting on the way lose nothing; a restart pays nothing twice
{
  const game = opened(['Alia', 'Bijaz']), [a, b] = game.P
  game.g.trlTake(game.s, b, 1)
  at(b, 0, 0); go(game)
  game.w.players.splice(game.w.players.indexOf(b), 1)
  go(game, 5)
  game.w.players.push(b)
  up(game, true)
  forget(game)
  follow(game, [b], 0, 0)
  assert.strictEqual(b.paid, 30, b.told.join(' ')); assert.strictEqual(a.paid, 15)
  up(game, true); go(game, 5)
  assert.strictEqual(b.paid, 30); assert.strictEqual(a.paid, 15)
  clean(game)
}
// dead at the end, author away: the pay waits in the save, the news too
{
  const game = opened(['Alia', 'Bijaz']), [a, b] = game.P
  game.w.players.splice(game.w.players.indexOf(a), 1)
  game.g.trlTake(game.s, b, 1)
  let settle = b.isAlive
  follow(game, [b], -2, 0)
  assert.strictEqual(b.paid, 30)
  assert.strictEqual(a.paid, undefined); assert.strictEqual(data(game).owed[a.uuid], 15); assert.strictEqual(data(game).news[a.uuid], 1)
  up(game, true)
  game.w.players.push(a); a.alive = false; go(game, 3)
  assert.strictEqual(a.paid, undefined, 'not to the dead')
  a.alive = true; go(game, 3)
  assert.strictEqual(a.paid, 15)
  forget(game); game.g.trlShow(game.s, a)
  assert(told(a, 'news')); assert.strictEqual(data(game).news[a.uuid], undefined)
  clean(game)
}
// the cache broken, emptied or changed: nobody is paid, the trail closes, nothing is given back twice
;['broken', 'emptied', 'stone'].forEach(how => {
  const game = opened(['Alia', 'Bijaz']), [a, b] = game.P
  if (how === 'broken') delete game.w.blocks[game.key]
  else if (how === 'emptied') game.w.blocks[game.key].box.slots.length = 0
  else game.w.blocks[game.key] = { id: 'minecraft:stone', box: null }
  const world = JSON.stringify(game.w.blocks)
  game.g.trlTake(game.s, b, 1)
  follow(game, [b], 0, 0)
  assert(told(b, 'gone.cache') && told(a, 'gone.mine'), how + ' ' + b.told)
  assert.strictEqual(data(game).trails.length, 0); same(data(game).walk, {}); same(data(game).owed, {})
  assert.strictEqual(b.paid, undefined); assert.strictEqual(a.paid, undefined)
  assert.strictEqual(JSON.stringify(game.w.blocks), world)
  clean(game)
})
// the author finds the cache empty at the end of their walk: not opened
{
  const game = start(['Alia']), [a] = game.P
  game.g.trlOps(game.s, a, 'on')
  const key = draw(game, a, 0, 0)
  game.w.blocks[key].box.slots.length = 0
  prove(game, a, 0, 0)
  assert(told(a, 'no.empty') && !told(a, 'open'))
  same([data(game).trails[0].phase, data(game).trails[0].cache], ['draft', null])
  clean(game)
}
// given up: the cache stays as it is, a follower is told
{
  const game = opened(['Alia', 'Bijaz']), [a, b] = game.P, stock = holds(game, game.key)
  game.g.trlTake(game.s, b, 1)
  game.g.trlDrop(game.s, a)
  go(game)
  assert(told(b, 'gone.trail')); same(data(game).walk, {}); assert.strictEqual(holds(game, game.key), stock)
  clean(game)
}
// nobody's ground only: colony, claim, structure, our people, another world, a joined chest
{
  const game = start(['Alia']), [a] = game.P
  game.g.trlOps(game.s, a, 'on')
  game.g.trlNewTrail(game.s, a)
  const tries = (key, set, unset) => {
    set(); forget(game); at(a, 0, 0); game.g.trlPutSign(game.s, a, 'rock')
    assert(told(a, 'no.' + key), key + ' ' + a.told); assert.strictEqual(data(game).trails[0].signs.length, 0)
    unset()
  }
  tries('colony', () => { game.w.towns = [[60, 0]] }, () => { game.w.towns = [] })
  tries('claim', () => { game.w.claim = () => true }, () => { game.w.claim = () => false })
  tries('place', () => { game.w.structure = () => true }, () => { game.w.structure = () => false })
  tries('place', () => { game.w.entities.push({ type: 'easy_npc:humanoid', x: 10, z: 10, tags: { contains: () => false } }) }, () => { game.w.entities = [] })
  const level = a.level
  tries('dim', () => { a.level = { dimension: 'minecraft:overworld' } }, () => { a.level = level })
  ;[0, 40, 80].forEach(x => { at(a, x, 0); game.g.trlPutSign(game.s, a, 'rock') })
  game.g.trlAskCache(game.s, a)
  forget(game); game.w.claim = x => x === 125
  setDown(game, a, 125, 0); assert(told(a, 'no.claim')); game.w.claim = () => false
  game.w.towns = [[130, 50]]; setDown(game, a, 125, 0); assert(told(a, 'no.colony')); game.w.towns = []
  game.w.structure = x => x === 125; setDown(game, a, 125, 0); assert(told(a, 'no.place')); game.w.structure = () => false
  game.w.blocks['126,' + GROUND + ',0'] = { id: 'minecraft:chest', box: box([]) }
  setDown(game, a, 125, 0, 'minecraft:chest'); assert(told(a, 'no.double'))
  assert.strictEqual(data(game).trails[0].cache, null)
  delete game.w.blocks['126,' + GROUND + ',0']
  setDown(game, a, 125, 0, 'minecraft:furnace'); assert.strictEqual(data(game).trails[0].cache, null, 'a barrel or a chest only')
  setDown(game, a, 125, 0, 'minecraft:chest'); same(data(game).trails[0].cache, [125, GROUND, 0])
  clean(game)
}
// only the author's own barrel, and only once asked
{
  const game = start(['Alia', 'Bijaz']), [a, b] = game.P
  game.g.trlOps(game.s, a, 'on')
  game.g.trlNewTrail(game.s, a)
  ;[0, 40, 80].forEach(x => { at(a, x, 0); game.g.trlPutSign(game.s, a, 'rock') })
  setDown(game, a, 125, 0); assert.strictEqual(data(game).trails[0].cache, null, 'not before asking')
  game.g.trlAskCache(game.s, a)
  setDown(game, b, 125, 0); assert.strictEqual(data(game).trails[0].cache, null, 'not the barrel of another')
  clean(game)
}
// shut in the middle: nothing moves, nothing is forgotten
{
  const game = opened(['Alia', 'Bijaz']), [a, b] = game.P
  game.g.trlTake(game.s, b, 1)
  game.g.trlOps(game.s, a, 'off')
  follow(game, [b], 0, 0)
  assert.strictEqual(b.paid, undefined)
  game.g.trlOps(game.s, a, 'on')
  follow(game, [b], 0, 0)
  assert.strictEqual(b.paid, 30)
  game.g.trlOps(game.s, a, 'reset')
  assert.strictEqual(data(game).on, false); assert.strictEqual(data(game).trails.length, 0)
  clean(game)
}
// shut after the cache was asked for: the next barrel is only a barrel
{
  const game = start(['Alia']), [a] = game.P
  game.g.trlOps(game.s, a, 'on')
  game.g.trlNewTrail(game.s, a)
  ;[0, 40, 80].forEach(x => { at(a, x, 0); game.g.trlPutSign(game.s, a, 'rock') })
  game.g.trlAskCache(game.s, a)
  game.g.trlOps(game.s, a, 'off')
  setDown(game, a, 125, 0)
  assert.strictEqual(data(game).trails[0].cache, null)
  clean(game)
}
// the Fremen trail, alone: a purse once a real day, never toward a colony
{
  const game = start(['Alia']), [a] = game.P
  game.g.trlOps(game.s, a, 'on')
  const run = () => {
    at(a, 0, 0); game.g.trlAskFremen(game.s, a)
    const w = data(game).walk[a.uuid]
    w.signs.concat([w.cache]).forEach(q => { at(a, q[0], q[2], 90); go(game) })
    same(data(game).walk, {})
  }
  run(); assert(told(a, 'fremen.end'), a.told.join(' ')); assert.strictEqual(a.paid, 12)
  forget(game); run(); assert(told(a, 'fremen.again')); assert.strictEqual(a.paid, 12)
  game.w.day++; run(); assert.strictEqual(a.paid, 24)
  game.w.towns = [[0, 0]]; game.w.claim = () => true
  forget(game); at(a, 0, 0); game.g.trlAskFremen(game.s, a)
  assert(told(a, 'no.fremen')); same(data(game).walk, {})
  clean(game)
}
// test mode: short trails, one may follow one's own
{
  const game = start(['Alia']), [a] = game.P
  game.g.trlOps(game.s, a, 'test')
  game.g.trlNewTrail(game.s, a)
  ;[0, 6, 12].forEach(x => { at(a, x, 0); game.g.trlPutSign(game.s, a, 'open') })
  game.g.trlAskCache(game.s, a); setDown(game, a, 16, 0)
  game.g.trlWalkOwn(game.s, a)
  ;[0, 6, 12, 16].forEach(x => { at(a, x, 0); go(game) })
  assert(told(a, 'open'), a.told.join(' '))
  forget(game); game.g.trlTake(game.s, a, 1)
  ;[0, 6, 12, 16].forEach(x => { at(a, x, 0); go(game) })
  assert(told(a, 'found'), a.told.join(' ')); assert.strictEqual(a.paid, 45)
  game.g.trlOps(game.s, a, 'test'); assert.strictEqual(data(game).test, false)
  clean(game)
}
// the commands: everyone plays, only an operator opens
{
  const game = start(['Alia'])
  const node = name => ({ name, kids: [], needs: null, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this }, requires(f) { this.needs = f; return this } })
  let root
  game.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => null, getResult: () => 1 } }, register: n => { root = n } })
  assert.strictEqual(root.name, 'dune_trail')
  root.kids.forEach(k => {
    if (['on', 'off', 'test', 'reset'].indexOf(k.name) < 0) { assert(!k.needs, k.name); return }
    assert(k.needs && !k.needs({ hasPermission: () => false }) && k.needs({ hasPermission: n => n === 2 }), k.name)
  })
  same(root.kids.map(k => k.name), ['new', 'cache', 'walk', 'drop', 'fremen', 'stop', 'funeral', 'sign', 'follow', 'on', 'off', 'test', 'reset'])
}
// the rites of a fallen companion: by a death-still, once a man, the rings once
{
  const game = start(['Alia']), [a] = game.P
  const men = [{ id: 1, key: 'odrec', end: 'fallen' }, { id: 2, key: 'teyo' }, { id: 3, key: 'halvar', end: 'fallen' }]
  let faction = 'atreides'
  const vet = () => Object.assign(game.api.ctx, { vetGet: () => ({ by: { [a.uuid]: { men } } }), vetOf: (d, who) => d.by[who] ? d.by[who].men : [],
    vetCalled: m => game.api.ctx.TR('vet.name.' + m.key), STILL: { refuse: ['harkonnen', 'corrino'] }, getFaction: () => faction, Item: { of: (id, n) => ({ id, n }) } })
  vet()
  at(a, 0, 0)
  const rites = () => { forget(game); game.g.trlFuneral(game.s, a) }
  const rings = () => a.items['dune:water_ring'] || 0
  const row = []; game.g.trlFuneralRow(game.s, a, row); assert.strictEqual(row.length, 0, 'shut')
  rites(); assert(told(a, 'off') && !rings())
  game.g.trlOps(game.s, a, 'on')
  game.g.trlFuneralRow(game.s, a, row); assert.strictEqual(row.length, 2)
  rites(); assert(told(a, 'no.still') && !rings())
  game.w.blocks['4,' + GROUND + ',0'] = { id: 'dune:death_still', box: null }
  faction = 'harkonnen'; rites(); assert(a.told.indexOf('still.refused') >= 0 && !rings()); faction = 'atreides'
  a.alive = false; rites(); assert(!rings()); a.alive = true
  rites(); assert(told(a, 'funeral.words'), a.told.join(' ')); assert.strictEqual(rings(), 3)
  rites(); assert.strictEqual(rings(), 6, 'the second man')
  up(game, true); vet()
  rites(); assert(told(a, 'no.mourned')); assert.strictEqual(rings(), 6)
  same(data(game).mourned[a.uuid], [1, 3])
  const after = []; game.g.trlFuneralRow(game.s, a, after); assert.strictEqual(after.length, 0)
  game.g.trlOps(game.s, a, 'test'); rites(); assert.strictEqual(rings(), 9, 'a stand-in for the testers')
  clean(game)
}
console.log('trails: ok')
