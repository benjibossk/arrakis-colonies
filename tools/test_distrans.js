// Messages of the bats (dune_distrans_engine.js, dune_distrans.js): each message drawn can be read in one way only, and every
// fact of the file is needed; then, on the false server of tools/fake_game.js, the bat, the hums, the reading, the false
// answer, the pay, and everything that can cut a message short.
const assert = require('assert'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, read, GROUND } = require('./fake_game')
const FILES = ['dune_distrans_engine.js', 'dune_distrans.js']
const RULES = ['DST', 'DST_HABITS', 'DST_HANDS', 'DST_MESSAGES', 'dstHums', 'dstMinutes', 'dstReplyMinutes', 'dstEncode', 'dstDecode', 'dstKeys', 'dstReadings', 'dstDraw', 'dstRight', 'dstFools', 'dstOpen', 'dstPay', 'dstBonus', 'dstSame']
const E = new Function(read(FILES[0]) + ';return { ' + RULES.join(', ') + ' }')()
const IDS = Object.keys(E.DST_MESSAGES)

let done = 0
const test = (name, fn) => { try { fn(); done++ } catch (err) { console.error('FAIL ' + name); throw err } }
const random = seed => { let r = seed; return () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 } }

// ---------- the rules ----------
test('what a hand has changed is changed back, for every habit', () => {
  IDS.forEach(id => E.dstKeys(E.DST_MESSAGES[id].habits).forEach(key => {
    const clear = [0, 4, 2, 5, 1, 3].slice(0, E.DST_MESSAGES[id].words + 2)
    const heard = E.dstEncode(clear, key, 5)
    assert.equal(heard.length, E.dstHums(id))
    assert(heard.every(h => h >= 0 && h < 6))
    assert.deepEqual(E.dstDecode(heard, key), clear, JSON.stringify(key))
  }))
})
test('300 messages of each kind: one reading only, and no fact too many', () => {
  IDS.forEach((id, n) => {
    const rnd = random(n * 7919 + 1), row = E.DST_MESSAGES[id], seen = new Set()
    let facts = 0, blind = 0
    for (let i = 0; i < 300; i++) {
      const m = E.dstDraw(id, rnd)
      assert(m, id)
      const all = E.dstReadings(id, m.heard, m.seal, m.facts)
      assert.equal(all.length, 1, id)
      assert(E.dstRight(m, all[0].words) && JSON.stringify(all[0].key) == JSON.stringify(m.key))
      m.facts.forEach(f => assert(E.dstReadings(id, m.heard, m.seal, m.facts.filter(x => x !== f)).length > 1, id + ' fact not needed ' + f))
      assert(m.facts.length >= row.clues[0] && m.facts.length <= row.clues[1])
      // the false answer is another message, and only the hand of the sender makes it believed
      assert(!E.dstSame(m.lie, m.words) && m.lie.every(w => w >= 0 && w < 6))
      assert(E.dstFools(m, E.dstEncode(m.lie.concat(m.seal), m.key, i % 6)))
      assert(!E.dstFools(m, m.heard))
      if (E.dstSame(m.heard, m.words.concat(m.seal))) blind++
      facts += m.facts.length
      seen.add(m.heard.join(''))
    }
    assert.equal(blind, 0, id + ': said in clear')
    assert(seen.size > 100, id + ' ' + seen.size)
    if (process.argv.includes('-v')) console.log(id, 'hums', E.dstHums(id), 'keys', E.dstKeys(row.habits).length, 'facts', (facts / 300).toFixed(2), 'min', E.dstMinutes(id), '+', E.dstReplyMinutes(id))
  })
})
test('sixteen messages in sixteen different hands of cards, opened in turn', () => {
  assert.equal(IDS.length, 16)
  assert.equal(new Set(IDS.map(id => E.DST_MESSAGES[id].habits.join() + E.DST_MESSAGES[id].words)).size, 16)
  const got = {}
  for (let left = 16; left; left--) {
    const next = IDS.find(id => !got[id] && E.dstOpen(got, id))
    assert(next, 'nothing open')
    got[next] = 1
  }
  assert(E.dstOpen({}, 'seller1') && !E.dstOpen({}, 'seller2') && !E.dstOpen({ seller1: 1 }, 'pilot1') && E.dstOpen({ seller2: 1 }, 'pilot1'))
})
test('the pay follows the plan, a wrong reading costs, and none pays more than the usual rate', () => {
  IDS.forEach(id => {
    assert.equal(E.dstPay(id, 0), E.dstMinutes(id) * 4)
    assert(E.dstPay(id, 1) < E.dstPay(id, 0) && E.dstPay(id, 9) > 0)
  })
  const sum = IDS.reduce((n, id) => n + E.dstMinutes(id), 0), more = IDS.reduce((n, id) => n + E.dstReplyMinutes(id), 0)
  if (process.argv.includes('-v')) console.log('minutes', sum, 'false answers', more)
})

// ---------- the game ----------
// helpers of dune_ops.js, taken from it
const pick = (file, names, consts) => {
  const code = read(file).replace(/\r/g, '')
  return consts.map(n => { const m = new RegExp('^const ' + n + ' = .*$', 'm').exec(code); assert(m, n); return m[0] })
    .concat(names.map(n => { const m = new RegExp('^function ' + n + '\\([\\s\\S]*?\\n}\\n', 'm').exec(code); assert(m, n); return m[0] })).join('\n')
}
const HELPERS = pick('dune_ops.js', ['opsWhere', 'opsSoldiers'], ['opsCmd', 'opsLoaded', 'opsHigh', 'opsFar', 'opsTime'])
  + "\nconst OPS_ARRAKIS = 'dune:arrakis'\nconst opsBlockId = (s, dim, x, y, z) => { const id = String(s.getLevel(dim).getBlock(x, y, z).id); return id == 'minecraft:air' && y < 64 ? DST_TEST.ground : id }"
const NAMES = RULES.concat(['dstShow', 'dstTimes', 'dstCounter', 'dstMem'])
const BAT = 'dune_creatures:cielago_messenger'
Entity.prototype.messengerFly = function (x, y, z) { this.orders = (this.orders || 0) + 1; if ([x, y, z].some(v => !isFinite(v))) this.w.bad.push('flight without a place'); if (this.w.test.flies) { this.x = x; this.y = y; this.z = z } }
const extra = w => ({
  Date: { now: () => w.tick * 50 + w.test.skip }, DST_TEST: w.test,
  console: { warn: t => w.bad.push(String(t)), error: t => w.bad.push(String(t)), info() {}, log() {} },
  FrontPos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
  soundAt: (l, x, y, z, sound, src, v, pitch) => w.heard.push(pitch),
  planTeam: p => p.team || [p.uuid], routesPay: (p, n) => { p.paid = (p.paid || 0) + n; p.pays = (p.pays || 0) + 1 }
})
function commands(game) {
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(fn) { this.run = fn; return this }, requires(r) { this.need = r; return this } })
  let root = null
  game.api.fire('ServerEvents.commandRegistry', { commands: { literal: node }, register: n => { root = n } })
  return root
}
// true when the command exists and may be used by this player
function say(game, p, text) {
  let at = game.root
  for (const word of text ? text.split(' ') : []) {
    at = at.kids.find(k => k.name == word)
    if (!at || at.need && !at.need({ hasPermission: () => !!p.op })) return false
  }
  if (!at.run) return false
  p.told.length = 0
  at.run({ source: { player: p } })
  seconds(game.w, game.api, 1)
  return true
}
function up(game) {
  game.api = boot(game.w, FILES, NAMES, extra(game.w))
  vm.runInContext(HELPERS, game.api.ctx)
  game.g = game.api.g
  game.s = game.api.s
  const s = game.s
  s.overworld = () => ({ time: game.w.tick, dayTime: () => game.w.test.hour })
  game.w.players.forEach(p => { p.server = s; p.level.canSeeSky = () => game.w.test.sky })
  game.root = commands(game)
}
function start(seed, names) {
  const w = makeWorld(seed)
  w.test = { ground: 'minecraft:sand', hour: 15000, sky: true, skip: 0, flies: true }
  w.heard = []
  const game = { w, P: names.map((n, i) => player(w, n, 100.5 + i * 2, 200.5)) }
  game.P.forEach(p => {
    p.server = null
    p.crouch = true
    p.isCrouching = () => p.crouch
    p.distanceToEntity = en => Math.hypot(p.x - en.x, p.z - en.z)
    Object.defineProperty(p, 'block', { get: () => ({ pos: {} }) })
    if (names.length > 1) p.team = names.map(n => 'id-' + n)
  })
  up(game)
  return game
}
const data = game => JSON.parse(game.w.data.dune_distrans || '{"runs":[],"done":{},"owed":{}}')
const runOf = game => data(game).runs[0]
const bats = game => game.w.entities.filter(e => e.type == BAT && e.alive)
// the false server takes every creature of the mod for a soldier; the bat has no side
const clean = (game, what) => assert.deepEqual(game.w.bad.filter(b => b != 'soldier without a side'), [], what)
const has = (p, key) => assert(p.told.indexOf(key) >= 0, key + ' not in ' + p.told.join(' '))
const click = (game, p, target) => { p.told.length = 0; game.api.fire('ItemEvents.entityInteracted', { player: p, server: game.s, hand: 'MAIN_HAND', target }); seconds(game.w, game.api, 1) }
const open = (seed, names, id) => {
  const game = start(seed, names)
  game.P[0].op = true
  assert(say(game, game.P[0], 'test ' + id), id)
  assert(runOf(game), id)
  return game
}
// crouched beside the place where it sits
function grab(game, p) {
  seconds(game.w, game.api, 2)
  const bat = bats(game)[0]
  assert(bat)
  p.x = bat.x + 1; p.z = bat.z; p.y = bat.y
  click(game, p, bat)
  assert.equal(runOf(game).phase, 'read')
}
const write = (game, p, hums, verb) => hums.forEach(h => assert(say(game, p, (verb || 'hum') + ' ' + (h + 1))))
const words = (game, p, list) => list.forEach((v, i) => assert(say(game, p, 'say ' + E.DST.fields[i] + ' ' + (v + 1))))
function dial(game, p, key) {
  E.DST_MESSAGES[runOf(game).id].habits.forEach(h => { for (let i = 0; i < 5 && runOf(game).dials[h] != key[h]; i++) assert(say(game, p, 'turn ' + h)) })
}

test('each message, from the bat to the false answer, paid once', () => {
  IDS.forEach((id, i) => {
    const game = open(31 + i, ['ann'], id), p = game.P[0], m = runOf(game).msg
    has(p, 'dst.rule.catch')
    grab(game, p)
    has(p, 'dst.rule.read')
    seconds(game.w, game.api, 12)
    game.w.heard.length = 0
    assert(say(game, p, 'hear'))
    has(p, 'dst.listen')
    seconds(game.w, game.api, 12)
    // what the ear gets is the message: low, middle or high, once or twice
    const pitch = [0.6, 1, 1.7], want = []
    m.heard.forEach(h => { for (let k = 0; k < (h > 2 ? 2 : 1); k++) want.push(pitch[h % 3]) })
    assert.deepEqual(game.w.heard, want, id)
    write(game, p, m.heard)
    assert(say(game, p, 'bench'))
    has(p, 'dst.bench.seal')
    dial(game, p, m.key)
    assert.deepEqual(E.dstDecode(runOf(game).sheet, runOf(game).dials), m.words.concat(m.seal), id)
    words(game, p, m.words)
    assert(say(game, p, 'read'))
    has(p, 'dst.right')
    assert.equal(p.paid, E.dstPay(id, 0))
    write(game, p, E.dstEncode(m.lie.concat(m.seal), m.key, 5), 'reply')
    assert(say(game, p, 'send'))
    has(p, 'dst.fooled')
    assert.equal(p.paid, E.dstPay(id, 0) + E.dstBonus(id), id)
    assert.equal(p.pays, 2)
    assert.equal(data(game).runs.length + bats(game).length, 0, id)
    // the same one again: read, but not paid
    assert(say(game, p, 'test ' + id))
    grab(game, p)
    assert(say(game, p, 'skip') && say(game, p, 'skip') && say(game, p, 'read'))
    has(p, 'dst.no_pay')
    assert(say(game, p, 'skip') && say(game, p, 'send'))
    has(p, 'dst.fooled')
    seconds(game.w, game.api, 45)
    assert.equal(p.pays, 2, id)
    clean(game, id)
  })
})
test('a message is asked for at night, on Arrakis, under the sky, in the order of the senders', () => {
  const game = start(5, ['ann']), p = game.P[0], w = game.w
  assert(say(game, p, ''))
  has(p, 'dst.list')
  say(game, p, 'go seller2'); has(p, 'dst.no.open')
  say(game, p, 'go pilot1'); has(p, 'dst.no.open')
  w.test.hour = 6000
  say(game, p, 'go seller1'); has(p, 'dst.no.night')
  w.test.hour = 15000 + 24000 * 9
  w.test.sky = false
  say(game, p, 'go seller1'); has(p, 'dst.no.sky')
  w.test.sky = true
  w.test.ground = 'minecraft:water'
  say(game, p, 'go seller1'); has(p, 'dst.no.place')
  w.test.ground = 'minecraft:sand'
  say(game, p, 'go seller1'); has(p, 'dst.title')
  assert.equal(data(game).runs.length, 1)
  say(game, p, 'go seller1')
  assert.equal(data(game).runs.length, 1)
  ;['test seller1', 'skip', 'answer', 'reset'].forEach(c => assert(!say(game, p, c), c))
  clean(game)
})
test('the bat: it hears who stands, goes on after nine seconds, and is taken by a crouched hand only', () => {
  const game = open(8, ['ann'], 'seller1'), p = game.P[0], w = game.w
  p.x += 30
  seconds(w, game.api, 2)
  assert.equal(bats(game).length, 1)
  const first = runOf(game).at.slice(), bat = bats(game)[0], place = () => [bat.x, bat.y, bat.z]
  seconds(w, game.api, E.DST.stay + 2)
  assert.notDeepEqual(place(), first, 'it goes round')
  // standing beside it
  p.crouch = false
  let from = place(); p.x = bat.x + 2; p.z = bat.z
  p.told.length = 0
  seconds(w, game.api, 2)
  assert.notDeepEqual(place(), from)
  has(p, 'dst.startled')
  p.x = bat.x + 1; p.z = bat.z
  click(game, p, bat); has(p, 'dst.no.catch')
  p.crouch = true
  p.x = bat.x + 6
  click(game, p, bat); has(p, 'dst.no.catch')
  // still in the air
  w.test.flies = false
  bat.y += 3; p.x = bat.x + 1
  click(game, p, bat); has(p, 'dst.no.catch')
  w.test.flies = true
  assert(say(game, p, 'hear')); has(p, 'dst.no.caught')
  assert(say(game, p, 'hum 1')); has(p, 'dst.no.caught')
  grab(game, p)
  // it stays there now
  from = runOf(game).at
  p.crouch = false
  seconds(w, game.api, 40)
  assert.deepEqual(place(), from)
  clean(game)
})
test('the bat of somebody else', () => {
  const game = open(9, ['ann'], 'seller1'), p = game.P[0], bob = player(game.w, 'bob', p.x + 3, p.z)
  bob.isCrouching = () => true; bob.distanceToEntity = () => 1; bob.server = game.s
  seconds(game.w, game.api, 2)
  click(game, bob, bats(game)[0]); has(bob, 'dst.no.yours')
  assert.equal(runOf(game).phase, 'catch')
  say(game, bob, 'read'); has(bob, 'dst.no.message')
  clean(game)
})
test('hums: near only, one at a time, the signs shown to who asks for them', () => {
  const game = open(10, ['ann'], 'seller3'), p = game.P[0]
  grab(game, p)
  seconds(game.w, game.api, 12)
  assert(say(game, p, 'eyes')); has(p, 'dst.eyes.on')
  assert(say(game, p, 'ladder')); has(p, 'dst.ladder')
  assert(say(game, p, 'hear')); has(p, 'dst.no.ring')
  seconds(game.w, game.api, 12)
  p.x += 20
  assert(say(game, p, 'hear')); has(p, 'dst.no.near')
  clean(game)
})
test('the sheet and the book: full, short, erased; no reading without every word', () => {
  const game = open(12, ['ann'], 'pilot3'), p = game.P[0]
  grab(game, p)
  const m = runOf(game).msg
  say(game, p, 'bench'); has(p, 'dst.bench.short')
  write(game, p, m.heard.concat([0, 1]))
  assert.deepEqual(runOf(game).sheet, m.heard)
  say(game, p, 'erase')
  assert.equal(runOf(game).sheet.length, m.heard.length - 1)
  say(game, p, 'read'); has(p, 'dst.no.words')
  say(game, p, 'turn step')
  assert.equal(runOf(game).dials.step, 0, 'no habit of this sender')
  say(game, p, 'book when'); has(p, 'dst.book.ask')
  say(game, p, 'reply 1'); has(p, 'dst.no.now')
  clean(game)
  const short = open(13, ['bea'], 'seller1'), q = short.P[0]
  grab(short, q)
  assert(say(short, q, 'say many 3'), 'a field this message has not')
  assert.equal(runOf(short).said.length, 3)
  assert(say(short, q, 'book many'))
  clean(short)
})
test('three wrong readings and it is gone; two wrong ones cost a third of the pay', () => {
  const game = open(14, ['ann'], 'seller2'), p = game.P[0]
  grab(game, p)
  const m = runOf(game).msg, bad = m.words.map(v => (v + 1) % 6)
  words(game, p, bad)
  say(game, p, 'read'); has(p, 'dst.wrong'); has(p, 'dst.wrong.sheet')
  write(game, p, m.heard)
  say(game, p, 'read'); has(p, 'dst.wrong.key')
  const kept = game.w.data.dune_distrans
  say(game, p, 'read'); has(p, 'dst.lost')
  assert.equal(data(game).runs.length + bats(game).length, 0)
  assert(!p.paid)
  clean(game)
  game.w.data.dune_distrans = kept
  up(game)
  seconds(game.w, game.api, 2)
  words(game, p, m.words)
  say(game, p, 'read'); has(p, 'dst.right')
  assert.equal(p.paid, E.dstPay('seller2', 2))
  assert(p.paid < E.dstPay('seller2', 0))
  clean(game)
})
test('two false answers, not more; or none', () => {
  const game = open(15, ['ann'], 'scout2'), p = game.P[0]
  grab(game, p)
  say(game, p, 'skip'); say(game, p, 'skip'); say(game, p, 'read')
  const m = runOf(game).msg, paid = p.paid
  say(game, p, 'send'); has(p, 'dst.no.hums')
  write(game, p, m.heard, 'reply')
  say(game, p, 'undo')
  assert.equal(runOf(game).reply.length, m.heard.length - 1)
  write(game, p, [m.heard[m.heard.length - 1]], 'reply')
  say(game, p, 'send'); has(p, 'dst.unfooled')
  assert.equal(data(game).runs.length, 1)
  say(game, p, 'send'); has(p, 'dst.flown')
  assert.equal(data(game).runs.length + bats(game).length, 0)
  assert.equal(p.paid, paid)
  assert(say(game, p, 'test scout1'))
  grab(game, p)
  say(game, p, 'skip'); say(game, p, 'skip'); say(game, p, 'read'); say(game, p, 'release')
  has(p, 'dst.released')
  assert.equal(data(game).runs.length + bats(game).length, 0)
  clean(game)
})
test('a group: one bat, one sheet, one pay each; the dead and the absent are paid later or not at all', () => {
  const game = open(16, ['ann', 'bob', 'cat', 'dan'], 'pilot1'), [ann, bob, cat, dan] = game.P, w = game.w
  assert.equal(runOf(game).m.length, 4)
  assert.equal(bats(game).length, 1)
  grab(game, bob)
  const m = runOf(game).msg
  write(game, ann, m.heard)
  assert.deepEqual(runOf(game).sheet, m.heard)
  words(game, cat, m.words)
  bob.isAlive = () => false
  dan.x += 500
  say(game, cat, 'read')
  assert.deepEqual([ann.pays, bob.pays, cat.pays, dan.pays], [1, undefined, 1, undefined])
  bob.isAlive = () => true
  seconds(w, game.api, 45)
  assert.equal(bob.pays, 1)
  assert.equal(bob.paid, E.dstPay('pilot1', 0))
  assert(!dan.pays, 'far away: nothing')
  say(game, ann, 'drop'); has(ann, 'dst.drop_sure')
  assert.equal(runOf(game).m.length, 4)
  say(game, ann, 'drop sure')
  assert.equal(runOf(game).m.length, 3)
  ;[bob, cat, dan].forEach(q => say(game, q, 'drop sure'))
  assert.equal(data(game).runs.length + bats(game).length, 0)
  clean(game)
})
test('a restart at every stage: the same message goes on, with one bat', () => {
  const game = open(18, ['ann'], 'quiet4'), p = game.P[0], w = game.w
  const again = () => {
    const before = runOf(game)
    // the bat is not saved: a stop takes it away. A reload of the scripts leaves it: both are tried
    if (w.tick % 40 < 20) w.entities = []
    up(game)
    seconds(w, game.api, 3)
    assert.equal(bats(game).length, 1)
    const run = runOf(game)
    ;['id', 'phase', 'msg', 'sheet', 'dials', 'said', 'reply', 'misses'].forEach(k => assert.deepEqual(run[k], before[k], k))
  }
  again()
  grab(game, p); again()
  const m = runOf(game).msg
  write(game, p, m.heard.slice(0, 3)); again()
  write(game, p, m.heard.slice(3)); dial(game, p, m.key); words(game, p, m.words); again()
  say(game, p, 'read'); again()
  assert.equal(p.pays, 1)
  write(game, p, E.dstEncode(m.lie.concat(m.seal), m.key, 1), 'reply'); again()
  say(game, p, 'send'); has(p, 'dst.fooled')
  assert.equal(p.pays, 2)
  clean(game)
})
test('owed is saved before it is given: a stop in between pays once', () => {
  const game = open(19, ['ann'], 'seller1'), p = game.P[0]
  grab(game, p)
  say(game, p, 'skip'); say(game, p, 'skip')
  p.isAlive = () => false
  say(game, p, 'read')
  assert.equal(data(game).owed['id-ann'], E.dstPay('seller1', 0))
  up(game)
  p.isAlive = () => true
  seconds(game.w, game.api, 45)
  assert.equal(p.pays, 1)
  up(game)
  seconds(game.w, game.api, 45)
  assert.equal(p.pays, 1)
  assert.deepEqual(data(game).owed, {})
  clean(game)
})
test('nobody there: no bat, and the message waits for a week; once read, ten minutes', () => {
  const game = open(20, ['ann'], 'seller1'), p = game.P[0], w = game.w
  seconds(w, game.api, 2)
  p.x += 300
  seconds(w, game.api, 2)
  assert.equal(bats(game).length, 0)
  w.test.skip += 6 * 86400000
  seconds(w, game.api, 2)
  assert.equal(data(game).runs.length, 1)
  p.x -= 300
  seconds(w, game.api, 2)
  assert.equal(bats(game).length, 1)
  p.x += 300
  w.test.skip += 8 * 86400000
  seconds(w, game.api, 2)
  assert.equal(data(game).runs.length, 0)
  p.x -= 300
  say(game, p, 'test seller1'); grab(game, p); say(game, p, 'skip'); say(game, p, 'skip'); say(game, p, 'read')
  p.x += 300
  w.test.skip += 700000
  seconds(w, game.api, 2)
  assert.equal(data(game).runs.length + bats(game).length, 0)
  clean(game)
})
test('with no message on the way: no command, no look at the creatures, nothing written', () => {
  const game = open(21, ['ann'], 'seller1'), p = game.P[0], w = game.w
  say(game, p, 'drop sure')
  const before = [w.commands, w.walks, w.data.dune_distrans]
  seconds(w, game.api, 600)
  assert.deepEqual([w.commands, w.walks, w.data.dune_distrans], before)
  // and with one, the creatures are looked at once, when the bat comes
  say(game, p, 'test seller1')
  seconds(w, game.api, 3)
  const walks = w.walks, sent = w.commands
  seconds(w, game.api, 120)
  assert.deepEqual([w.walks, w.commands], [walks, sent])
  clean(game)
})
test('the operator: skip leads to the end, answer tells it, reset clears all', () => {
  const game = open(22, ['ann'], 'quiet2'), p = game.P[0]
  seconds(game.w, game.api, 2)
  say(game, p, 'answer'); has(p, 'dst.answer.lie')
  say(game, p, 'skip')
  assert.equal(runOf(game).phase, 'read')
  say(game, p, 'skip'); say(game, p, 'skip'); say(game, p, 'read'); has(p, 'dst.right')
  say(game, p, 'skip'); say(game, p, 'send'); has(p, 'dst.fooled')
  assert(game.g.dstTimes(game.s, p))
  say(game, p, 'test seller1')
  seconds(game.w, game.api, 2)
  say(game, p, 'reset')
  assert.deepEqual([data(game).runs, data(game).done], [[], {}])
  assert.equal(bats(game).length, 0)
  game.g.dstCounter(game.s, p)
  clean(game)
})
console.log(`the messages of the bats: ${done} tests, ${IDS.length} messages`)
