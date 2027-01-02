// The great battle and the speciality of a town: rules only (dune_greatbattle_engine.js, dune_townspec_engine.js).
// Notice, respite, both leaders there, what the beaten loses, nothing lost while away, no soldier made twice, who may
// strike whom. Each rule is also broken on purpose: the test must see it. usage: node tools/test_greatbattle.js
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(DIR, f), 'utf8')
const SRC = read('dune_greatbattle_engine.js') + '\n' + read('dune_townspec_engine.js')
const NAMES = [...SRC.matchAll(/^(?:const|function) (\w+)/gm)].map(m => m[1]).join(',')
const load = src => vm.runInNewContext(src + '\n;({' + NAMES + '})', {})
const plain = x => JSON.parse(JSON.stringify(x))
const A = { id: 'ua', name: 'Ann', house: 'atreides' }, B = { id: 'ub', name: 'Ben', house: 'atreides' }, N = { id: '', name: '', house: 'harkonnen' }
const calm = { on: { a: true, b: true }, away: { a: false, b: false }, ring: { a: { own: 0, foe: 0 }, b: { own: 0, foe: 0 } } }
const f = o => Object.assign({}, plain(calm), o)

const RULES = {
  'a challenge waits one game day after it was read'(g) {
    const st = g.gbRead(''), b = g.gbDeclare(st, { kind: 'title', key: 'title:atreides', h: 'atreides', a: A, b: B }, 10)
    assert.equal(g.gbDay(b, 12), ''); assert.equal(b.state, 'notice')   // never read: the day does not count
    assert.ok(!g.gbSeen(b, 'ua', 12)); assert.ok(g.gbSeen(b, 'ub', 12)); assert.ok(!g.gbSeen(b, 'ub', 14))
    assert.equal(g.gbDay(b, 12), ''); assert.ok(!g.gbReady(b, 'a'))
    assert.equal(g.gbDay(b, 13), 'call'); assert.ok(g.gbReady(b, 'a'))
    assert.equal(g.gbDay(b, 19), ''); assert.equal(g.gbDay(b, 20), 'expired')
  },
  'a clock set back never blocks a battle or a rest'(g) {
    const st = g.gbRead(''), b = g.gbDeclare(st, { kind: 'title', key: 'title:atreides', h: 'atreides', a: A, b: B }, 100)
    g.gbSeen(b, 'ub', 100); st.rest.x = 107; st.short.atreides = 100
    assert.equal(g.gbClock(st, 100), 0)
    assert.equal(g.gbClock(st, 3), 4)
    assert.equal(b.day, 3); assert.equal(g.gbDay(b, 4), 'call'); assert.equal(st.rest.x, 10); assert.equal(st.short.atreides, 3)
    const c = g.gbDeclare(st, { kind: 'title', key: 'title:corrino', h: 'corrino', a: { id: 'uc' }, b: { id: 'ud' } }, 3)
    g.gbClock(st, 3); assert.ok(g.gbUnread(c))
  },
  'a challenge read on the first day of a world is read'(g) {
    const st = g.gbRead(''), b = g.gbDeclare(st, { kind: 'title', key: 'title:atreides', h: 'atreides', a: A, b: B }, 0)
    assert.ok(g.gbUnread(g.gbRead(JSON.stringify(st)).list[0]))
    assert.ok(g.gbSeen(b, 'ub', 0)); b.seen = -1; b.day = -1
    assert.ok(!g.gbUnread(b)); assert.equal(g.gbDay(b, 0), 'call')
  },
  'both leaders accept and both are there'(g) {
    const b = called(g)
    g.gbReady(b, 'a')
    assert.equal(g.gbCall(b, { a: true, b: true }), '')
    g.gbReady(b, 'b')
    assert.equal(g.gbCall(b, { a: true, b: false }), ''); assert.equal(g.gbCall(b, { a: false, b: true }), '')
    assert.equal(g.gbCall(b, { a: true, b: true }), 'start')
  },
  'a leader who is connected and never comes loses the title alone'(g) {
    const b = called(g)
    g.gbReady(b, 'a')
    for (let i = 0; i < 9000; i++) assert.equal(g.gbCall(b, { a: true, b: false }), '')   // offline: nothing runs
    let r = '', n = 0
    while (!r && n < 5000) { r = g.gbCall(b, { a: true, b: true }); n++ }
    assert.equal(r, 'b'); assert.equal(n, 1200)
    g.gbEnlist(b, 'b', 'fremen', 2)
    b.side.b.purse = 50
    const out = plain(g.gbResult(b, 'b', 'forfeit'))
    assert.deepEqual([out.winner, out.gear, out.pay, out.back.b], ['a', false, 0, { fremen: 2 }])
  },
  'beaten: gear, soldiers and a quarter. Giving up: the gear stays'(g) {
    const b = fighting(g)
    for (const why of ['fallen', 'banner']) {
      const o = plain(g.gbResult(b, 'b', why))
      assert.deepEqual([o.winner, o.loser, o.gear, o.pay, o.back.b], ['a', 'b', true, 100, {}], why)
    }
    const y = plain(g.gbResult(b, 'a', 'yield'))
    assert.deepEqual([y.winner, y.gear, y.pay, y.back.a, y.back.b], ['b', false, 25, {}, { fremen: 2 }])
  },
  'nobody won: nothing is lost'(g) {
    const o = plain(g.gbResult(fighting(g), '', 'void'))
    assert.deepEqual([o.winner, o.loser, o.gear, o.pay, o.back], ['', '', false, 0, { a: { atreides: 4 }, b: { fremen: 2 } }])
    assert.equal(g.gbResult(fighting(g), 'a', 'void').pay, 0)
  },
  'for a capital no gear and no money'(g) {
    const b = fighting(g); b.kind = 'capital'
    const o = g.gbResult(b, 'b', 'fallen')
    assert.ok(!o.gear && !o.pay && o.winner == 'a')
  },
  'a battle ends once, then seven days of rest'(g) {
    const st = g.gbRead(''), q = { kind: 'title', key: 'title:atreides', h: 'atreides', a: A, b: B }, b = g.gbDeclare(st, q, 10)
    assert.equal(g.gbDeclare(st, q, 10), null)
    assert.ok(g.gbClose(st, b.id, 'b', 'fallen', 12)); assert.equal(g.gbClose(st, b.id, 'b', 'fallen', 12), null)
    assert.equal(g.gbWhy(st, q.key, 18, []), 'rest'); assert.equal(g.gbDeclare(st, q, 18), null)
    assert.equal(g.gbWhy(st, q.key, 19, []), '')
    const c = g.gbDeclare(st, q, 19); g.gbClose(st, c.id, '', 'void', 20)
    assert.equal(g.gbWhy(st, q.key, 20, []), '')     // nobody won: no rest
    const w = g.gbDeclare(st, q, 20), o = g.gbClose(st, w.id, '', 'withdraw', 20)
    assert.ok(!o.winner && !o.pay); assert.equal(g.gbWhy(st, q.key, 20, []), 'rest'); assert.equal(g.gbWhy(st, q.key, 21, []), '')
  },
  'a leader who leaves the game stops the clock'(g) {
    const b = fighting(g)
    b.side.a.flag = 15
    for (let i = 0; i < 500; i++) assert.equal(g.gbSecond(b, f({ on: { a: true, b: false }, away: { a: true, b: true }, ring: { a: { own: 0, foe: 9 }, b: { own: 0, foe: 9 } } })), null)
    assert.equal(b.side.a.flag, 15); assert.equal(b.side.b.out, 0); assert.equal(b.sec, 0)
  },
  'a banner held is taken, a banner defended is not'(g) {
    const b = fighting(g), hold = f({ ring: { a: { own: 0, foe: 0 }, b: { own: 1, foe: 2 } } })
    let end = null, n = 0
    while (!end && n < 99) { end = g.gbSecond(b, hold); n++ }
    assert.deepEqual(plain(end), { side: 'b', why: 'banner' }); assert.equal(n, 20)
    const c = fighting(g)
    for (let i = 0; i < 99; i++) assert.equal(g.gbSecond(c, f({ ring: { a: { own: 2, foe: 2 }, b: { own: 0, foe: 0 } } })), null)
  },
  'a leader who walks away gives up after a minute'(g) {
    const b = fighting(g), out = f({ away: { a: true, b: false } })
    for (let i = 0; i < 59; i++) assert.equal(g.gbSecond(b, out), null)
    assert.equal(g.gbSecond(b, calm), null)
    for (let i = 0; i < 59; i++) assert.equal(g.gbSecond(b, out), null)
    assert.deepEqual(plain(g.gbSecond(b, out)), { side: 'a', why: 'yield' })
  },
  'a fight broken off waits with its figures, and who does not come back gives it up'(g) {
    const b = fighting(g)
    for (let i = 0; i < 9; i++) g.gbSecond(b, f({ ring: { a: { own: 0, foe: 1 }, b: { own: 0, foe: 0 } } }))
    assert.equal(g.gbLate(called(g)), 'forfeit')
    g.gbHalt(b, 30)
    assert.equal(g.gbLate(b), 'yield'); assert.equal(g.gbCall(b, { a: true, b: true }), ''); assert.equal(g.gbEnlist(b, 'a', 'atreides', 1), 0)
    assert.equal(g.gbDay(b, 36), ''); assert.equal(g.gbDay(b, 37), 'expired')
    g.gbReady(b, 'a'); g.gbReady(b, 'b'); assert.equal(g.gbCall(b, { a: true, b: true }), 'start'); g.gbStart(b, { a: 9999, b: 9999 })
    assert.deepEqual([b.sec, b.side.a.flag, b.side.a.purse, b.side.a.men.atreides], [9, 9, 25, 12])
  },
  'nobody wins in half an hour: nobody loses'(g) {
    const b = fighting(g)
    let end = null, n = 0
    while (!end && n < 5000) { end = g.gbSecond(b, calm); n++ }
    assert.deepEqual([n, end.side, end.why], [1800, '', 'void'])
  },
  'no soldier is made twice'(g) {
    const b = called(g)
    assert.equal(g.gbEnlist(b, 'a', 'atreides', 10), 10)
    assert.equal(g.gbCount(b.side.a), 30)
    assert.equal(g.gbNext(b, 'a', {}), 'atreides'); assert.equal(g.gbNext(b, 'a', { atreides: 24 }), '')
    for (let i = 0; i < 28; i++) assert.ok(g.gbFell(b, 'a', 'atreides'))
    assert.equal(g.gbNext(b, 'a', { atreides: 2 }), '')        // two alive, two in the world
    assert.deepEqual(plain(g.gbOrdersBack(b.side.a)), { atreides: 1 })
    g.gbFell(b, 'a', 'atreides'); g.gbFell(b, 'a', 'atreides')
    assert.ok(!g.gbFell(b, 'a', 'atreides')); assert.deepEqual(plain(g.gbOrdersBack(b.side.a)), {})
    b.state = 'fight'; assert.equal(g.gbEnlist(b, 'a', 'atreides', 5), 0)
  },
  'only the two leaders strike each other'(g) {
    const b = fighting(g); b.help = { h1: { side: 'a', out: 0 }, h2: { side: 'b', out: 0 }, h3: { side: 'b', out: 1 } }
    const p = id => ({ player: id }), s = x => ({ soldier: x }), m = (x, y) => g.gbMayHurt(b, x, y)
    assert.equal(m(p('ua'), p('ub')), true)
    ;[[p('ua'), p('h2')], [p('h1'), p('h2')], [p('h1'), p('ub')], [p('zz'), p('ua')], [p('ua'), p('zz')], [p('zz'), s('a')], [s('a'), p('zz')],
      [s('a'), s('a')], [p('ua'), s('a')], [s('b'), p('h2')], [s('a'), p('h3')], [s('a'), {}]].forEach(([x, y]) => assert.equal(m(x, y), false, JSON.stringify([x, y])))
    ;[[s('a'), s('b')], [p('h1'), s('b')], [s('a'), p('h2')], [s('b'), p('ua')]].forEach(([x, y]) => assert.equal(m(x, y), true, JSON.stringify([x, y])))
    assert.equal(m(p('zz'), p('yy')), null); assert.equal(m({}, p('ua')), null)
    b.paused = 1; assert.equal(m(p('ua'), p('ub')), false)
    b.state = 'call'; assert.equal(m(p('ua'), p('ub')), null)
  },
  'a capital: never your own House or a friend, and who takes it holds it'(g) {
    const st = g.gbRead(''), who = { id: 'ua', house: 'atreides' }
    assert.equal(g.gbNoWar(st, 'arrakeen', who, ['ua'], 1), 'own'); assert.equal(g.gbNoWar(st, 'sietch_tabr', who, ['ua'], 1), 'house')
    assert.equal(g.gbNoWar(st, 'carthag', who, ['ua'], 1), '')
    const b = g.gbDeclare(st, { kind: 'capital', key: 'cap:carthag', cap: 'carthag', a: A, b: N }, 1)
    assert.equal(b.seen, 1); assert.equal(g.gbDay(b, 1), ''); assert.equal(g.gbDay(b, 2), 'call')
    g.gbClose(st, b.id, 'b', 'fallen', 3)
    assert.deepEqual(plain(g.gbCapsOf(st, 'ua')), ['carthag']); assert.equal(g.gbCapHouse(st, 'carthag'), 'atreides')
    assert.equal(g.gbNoWar(st, 'carthag', { id: 'uh', house: 'harkonnen' }, ['uh'], 20), '')
    // the title goes with the capital
    const t = g.gbDeclare(st, { kind: 'title', key: 'title:atreides', h: 'atreides', a: B, b: A }, 20)
    g.gbClose(st, t.id, 'b', 'yield', 21)
    assert.deepEqual(plain(g.gbCapsOf(st, 'ub')), ['carthag'])
    assert.equal(g.gbPurge(st, () => ''), 0); assert.equal(g.gbPurge(st, () => 'corrino'), 1); assert.equal(g.gbCapsOf(st, 'ub').length, 0)
  },
  'an attacker beaten takes nothing'(g) {
    const st = g.gbRead(''), b = g.gbDeclare(st, { kind: 'capital', key: 'cap:carthag', cap: 'carthag', a: A, b: N }, 1)
    g.gbClose(st, b.id, 'a', 'fallen', 3)
    assert.equal(g.gbCapsOf(st, 'ua').length, 0)
  },
  'a garrison alone is beatable and grows with the friends'(g) {
    const b = called(g)
    assert.equal(g.gbGarrison(b, 'harkonnen', 0), 24); assert.equal(g.gbGarrison(b, 'harkonnen', 2), 40); assert.equal(g.gbGarrison(b, 'harkonnen', 9), 48)
  },
  'a speciality: a hall of three, or a village led; seven days before a change'(g) {
    const st = g.spcRead('broken'), c = { key: 'c:1', hall: 2 }, v = { key: 'v:1', led: true, hall: 0 }
    assert.equal(g.spcWhy(st, c, 'army', 5), 'hall'); assert.equal(g.spcWhy(st, v, 'gold', 5), 'what')
    assert.ok(g.spcSet(st, v, 'army', 5)); assert.equal(g.spcWhy(st, v, 'army', 20), 'same')
    assert.equal(g.spcWhy(st, v, 'trade', 11), 'soon'); assert.ok(g.spcSet(st, v, 'trade', 12))
    c.hall = 3; assert.ok(g.spcSet(st, c, 'trade', 12))
    assert.deepEqual(plain(g.spcKinds(st, [v, c])), ['trade'])       // twice the same counts once
    c.hall = 2; assert.deepEqual(plain(g.spcKinds(st, [c])), [])
  },
  'a town lost: seven days, then the laws stop, never the title'(g) {
    const sh = {}
    assert.equal(g.spcShort(sh, 'atreides', 2, 10), 7); assert.ok(g.spcLawful(sh, 'atreides', 16)); assert.ok(!g.spcLawful(sh, 'atreides', 17))
    assert.equal(g.spcShort(sh, 'atreides', 2, 15), 2); assert.equal(g.spcShort(sh, 'atreides', 3, 18), -1); assert.ok(g.spcLawful(sh, 'atreides', 18))
  }
}
function called(g) {
  const b = g.gbDeclare(g.gbRead(''), { kind: 'title', key: 'title:atreides', h: 'atreides', a: A, b: B }, 10)
  g.gbSeen(b, 'ub', 10); g.gbDay(b, 11)
  return b
}
function fighting(g) {
  const b = called(g)
  g.gbEnlist(b, 'a', 'atreides', 4); g.gbEnlist(b, 'b', 'fremen', 2)
  g.gbReady(b, 'a'); g.gbReady(b, 'b')
  g.gbStart(b, { a: 103, b: 400 })
  return b
}
const good = load(SRC)
Object.keys(RULES).forEach(k => RULES[k](good))

// every rule broken on purpose: [what is replaced, by what]
const BREAK = [
  ['notice: 1,', 'notice: 0,'], ['rest: 7,', 'rest: 6,'], ['expire: 7,', 'expire: 70,'], ['absent: 1200,', 'absent: 1000,'], ['flee: 60,', 'flee: 50,'],
  ['if (b.day > day)', 'if (false)'], ['!gbUnread(b) && b.seen > day', 'false'], ['b.seen === null || b.seen === undefined', 'b.seen === null || b.seen < 0'], ['if (st.rest[k] > day + GB.rest)', 'if (false)'], ['if (st.short[h] > day)', 'if (false)'],
  ['banner: 20,', 'banner: 30,'], ['share: 4,', 'share: 2,'], ['shown: 24,', 'shown: 99,'], ['if (!gbUnread(b) || b.b.id != id)', 'if (!gbUnread(b))'],
  ['if (b.state != \'call\') return false', ''], ['on.a && (on.b || !b.b.id) ? \'start\'', 'on.a ? \'start\''], ['a != c && on.a && on.b &&', 'a != c &&'],
  ['if (b.paused) return null', ''], ['r.foe > r.own', 'r.foe >= r.own'], ['side.out = f.away[k] ? side.out + 1 : 0', 'side.out += f.away[k] ? 1 : 0'],
  ["out.gear = why != 'yield'", 'out.gear = true'], ["b.kind == 'title' && fought", 'fought'], ["b.kind == 'title' && fought", "b.kind == 'title'"],
  ["!side || why == 'void' ||", '!side ||'], ['if (b.sec > 0) return ', ''], ['if (b.sec > 0 || ', 'if ('], ['long: 1800,', 'long: 18000,'], ["why == 'withdraw') st.rest", 'false) st.rest'],
  ["(b.sec > 0 ? 'yield' : 'forfeit')", "'forfeit'"], ['b.side[k].ready = 0;', ''], ['st.list = st.list.filter(x => x.id != id)', ''], ['if (out.winner) st.rest', 'st.rest'],
  ['if (!(men[kind] > 0)) return false', ''], ["b.state == 'fight' || b.side[side].ready", 'false'], ['gbNum(shown[k]))[0]', '0)[0]'],
  ["|| (p.k == 'l' && q.k == 'l')", '|| true'], ["p.k == 'x' || q.k == 'x' ||", ''], ["p.k == 'o' || q.k == 'o' ||", ''], ['|| p.side == q.side', ''],
  ["out.winner && b.kind == 'capital' && out.winner == 'a'", "out.winner && b.kind == 'capital'"], ["if (out.winner && b.kind == 'title') gbCapsOf", "if (false) gbCapsOf"],
  ['return !!h && h !=', 'return h !='], ["gbCapHouse(st, cap) == who.house ||", ''], ['garrisonMax: 48', 'garrisonMax: 99'],
  ['!t.led && t.hall < SPC.hall', 'false'], ['change: 7,', 'change: 1,'], ['&& out.indexOf(now.k) < 0', ''], ['grace: 7 ', 'grace: 9 ']
]
BREAK.forEach(([a, b]) => {
  assert.ok(SRC.includes(a), 'the code to break is gone: ' + a)
  let seen = false
  try { const g = load(SRC.replace(a, () => b)); Object.keys(RULES).forEach(k => RULES[k](g)) } catch (err) { seen = true }
  assert.ok(seen, 'a broken rule is not seen: ' + a + ' -> ' + b)
})
// ---------- the gear of the beaten: the real functions, on a small copy of the tags and bags of the game ----------
const GAME = read('dune_greatbattle.js')
const GEAR = GAME.slice(GAME.indexOf('function gbSpoilTags'), GAME.indexOf('// ---------- the way in'))
class Tag {
  constructor() { this.m = {} }
  put(k, v) { if (!(v instanceof Tag)) throw new Error('not a tag'); if (Tag.fail && k != 'o') throw new Error('the save failed'); this.m[k] = v }
  getCompound(k) { return this.m[k] || new Tag() }
  remove(k) { delete this.m[k] }
  getAllKeys() { return Object.keys(this.m) }
}
const thing = (id, n) => ({ id: id, n: n, get count() { return this.n }, isEmpty() { return !(this.n > 0) }, save() { const g = new Tag(); g.id = this.id; g.n = this.n; return g } })
function bag(size, list) {
  const slots = Array.from({ length: size }, (_, i) => list[i] || thing('', 0))
  return {
    slots: slots, getContainerSize: () => size, getItem: i => slots[i], clearContent: () => slots.forEach((x, i) => { slots[i] = thing('', 0) }),
    getFreeSlot: () => slots.findIndex(x => x.isEmpty()), add(x) { slots[this.getFreeSlot()] = thing(x.id, x.n); x.n = 0 }, all: () => slots.filter(x => !x.isEmpty()).map(x => x.id + x.n).sort().join()
  }
}
function gearTest(src) {
  Tag.fail = false
  const words = [], book = [], g = vm.runInNewContext(`${src};({ gbStrip, gbCollect, gbSpoils })`, { GbTag: Tag, GB_SPOILS: 'sp', GbStack: { parseOptional: (r, tag) => thing(tag.id, tag.id == 'gone' ? 0 : tag.n) }, TR: k => ({ color: () => k }), ledNote: (p, src, n) => book.push(p.uuid + n), console: console, String: String, Error: Error })
  const s = { persistentData: new Tag(), registryAccess: () => null }, who = (id, b) => ({ uuid: id, closeMenu() {}, getInventory: () => b, inventoryMenu: { broadcastChanges() {} }, tell: x => words.push(x) })
  const lost = bag(41, [thing('sword', 1), thing('bread', 8), thing('gone', 2)]), won = bag(2, [thing('dirt', 1)]), loser = who('l', lost), winner = who('w', won)
  // the save fails: the bag stays as it was
  Tag.fail = true
  assert.throws(() => g.gbStrip(s, loser, 'w'))
  Tag.fail = false
  assert.equal(lost.all(), 'bread8,gone2,sword1')
  assert.equal(g.gbStrip(s, loser, 'w'), 3)
  assert.equal(lost.all(), '')
  assert.equal(g.gbSpoils(s, 'w'), 3)
  assert.equal(g.gbStrip(s, loser, 'w'), 0)
  // one free place: one object, the others wait; a second battle adds to the list
  g.gbCollect(s, winner)
  assert.equal(won.all(), 'dirt1,sword1')
  assert.equal(g.gbSpoils(s, 'w'), 2)
  assert.equal(g.gbStrip(s, who('m', bag(41, [thing('axe', 1)])), 'w'), 1)
  won.clearContent()
  g.gbCollect(s, winner)
  assert.equal(won.all(), 'axe1,bread8')
  won.clearContent()
  g.gbCollect(s, winner)
  assert.equal(won.all(), '')               // nothing twice, and what nobody can read is kept
  assert.equal(g.gbSpoils(s, 'w'), 1)
  // everything taken: the list is closed
  g.gbStrip(s, who('n', bag(41, [thing('bow', 1)])), 'z')
  const last = who('z', bag(5, []))
  g.gbCollect(s, last)
  g.gbCollect(s, last)
  assert.equal(last.getInventory().all(), 'bow1')
  assert.equal(g.gbSpoils(s, 'z'), 0)
  // the coins taken and given are written in the ledger
  g.gbStrip(s, who('o', bag(41, [thing('dune:solari', 40)])), 'z')
  g.gbCollect(s, who('z', bag(5, [])))
  assert.equal(book.join(), 'o-40,z40')
}
gearTest(GEAR)
;[["  gbSpoilKeep(s, to, tags)\n", "  inv.clearContent()\n  gbSpoilKeep(s, to, tags)\n"], ['  inv.clearContent()\n', ''], ['if (item.isEmpty()) { left.push(box); return }', 'if (item.isEmpty()) return'],
  ['  left.push(rest)\n', ''].map(x => x.replace('  left', '    left')), ['else all.remove(id)', ''], ['tags = gbSpoilTags(s, to)', 'tags = []'], ['ledNote(p, \'greatbattle\', -coins)', ''], ['ledNote(p, \'greatbattle\', coins)', ''], ['gbSpoilKeep(s, id, left)', '']].forEach(([a, b]) => {
  assert.ok(GEAR.includes(a), 'the code to break is gone: ' + a)
  assert.throws(() => gearTest(GEAR.replace(a, () => b)), undefined, 'a fault with the gear is not seen: ' + a)
})
// a list tag handed from a script to the game throws on the server; the end of a battle survives a fault with the gear
assert.ok(!/nbt\.ListTag/.test(GAME), 'a list tag again')
assert.ok(GAME.includes("ladTry('spoils', 0, () => gbStrip(") && GAME.includes("ladTry('fallen', null, () => gbEnd("), 'a fault with the gear would stop the end of the battle')
// every text of the two scripts exists in the 11 languages and fits a card
const fsT = require('fs'), dirT = require('path').join(__dirname, '../server/kubejs')
const used = new Set()
;['dune_greatbattle.js', 'dune_townspec.js'].forEach(f => (fsT.readFileSync(`${dirT}/server_scripts/${f}`, 'utf8').match(/'(gb|spc)\.[a-z_.]+[a-z]'/g) || []).forEach(k => used.add(k.slice(1, -1))))
Object.keys(good.GB_CAPS).forEach(c => used.add('gb.cap.' + c))
;['fallen', 'banner', 'yield', 'forfeit', 'void'].forEach(k => used.add('gb.end.' + k))
;['busy', 'own', 'house', 'rest'].forEach(k => used.add('gb.' + k))
;['follow', 'hold', 'attack', 'guard'].forEach(k => { used.add('gb.order.' + k); used.add('gb.order.b.' + k) })
;['arrakis', 'caladan', 'kaitain'].forEach(k => used.add('gb.world.' + k))
;['spice', 'army', 'trade', 'workshops', 'knowledge'].forEach(k => used.add('spc.k.' + k))
const langs = fsT.readdirSync(`${dirT}/assets/dune/lang`).filter(f => f.endsWith('.json'))
assert.equal(langs.length, 11)
langs.forEach(f => {
  const d = JSON.parse(fsT.readFileSync(`${dirT}/assets/dune/lang/${f}`, 'utf8'))
  used.forEach(k => { assert.ok(d['dune.' + k], `${f} ${k}`); assert.ok(d['dune.' + k].length <= 210, `${f} ${k} too long`) })
})
console.log(`great battle: ${Object.keys(RULES).length} rules, ${BREAK.length} faults seen, ${used.size} texts in 11 languages`)
