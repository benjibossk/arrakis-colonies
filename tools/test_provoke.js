// The assault called with a stake of spice: node tools/test_provoke.js [SHOW=1 lists what caught each defect]
// The rules alone, then the game on the false server of tools/test_siege.js, then defects put in on purpose.
// It proves the bookkeeping (stake, piles, pay, restarts). Nothing here was played: neither the fight nor its balance.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), Module = require('module')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), plain = fs.readFileSync
const text = f => plain(path.join(DIR, f), 'utf8').replace(/\r/g, '')
const ENGINE = 'dune_siege_stake_engine.js', GAME = 'dune_siege_stake.js', SIEGE = 'dune_siege.js', WILES = 'dune_siege_wiles.js'

// the helpers of the siege test, with our two files added to the ones it loads
const T = (() => {
  let src = plain(path.join(__dirname, 'test_siege.js'), 'utf8').replace(/\r/g, '')
  const end = src.search(/^const CASES\b/m), swap = (a, b) => { assert(src.includes(a), 'test_siege.js changed: ' + a); src = src.replace(a, () => b) }
  assert(end > 0, 'test_siege.js changed')
  src = src.slice(0, end)
  swap('const only = process.argv[2]', "const only = 'helpers'")
  swap("'dune_siege_wiles.js',", "'dune_siege_wiles.js', 'dune_siege_stake_engine.js', 'dune_siege_stake.js',")
  swap("'sgeMem',", "'sgeMem', 'prvMem', 'prvDo', 'sgeCall', 'prvCard', 'prvOpen', 'sgeStart', 'sgeOff', 'sgeSettle', 'sgwOn', 'PRV',")
  swap('const extra = w => ({', `const extra = w => ({
    Java: { loadClass: n => n.indexOf('AABB') >= 0 ? function (a, b, c, d, e, f) { this.has = q => q.x >= a && q.x <= d && q.y >= b && q.y <= e && q.z >= c && q.z <= f }
      : /BlockPos|Vec3/.test(n) ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : /IColonyManager/.test(n) ? { getInstance: () => ({ getColonies: () => [] }) } : {} },
    resWake: (s, where, type, tags, name) => w.entities.filter(q => q.tags.contains('prv_here')).forEach(q => {
      const en = new Entity(w, type, q.x, q.y, q.z, tags.split(',').map(t => t.replace(/"/g, ''))); en.look = name; w.entities.push(en); q.discard()
    }),`)
  swap('  lvl.getBlock = ', '  lvl.getEntitiesWithin = box => w.entities.filter(q => box.has(q))\n  lvl.getBlock = ')
  const m = new Module(path.join(__dirname, 'test_siege.js'), module)
  m.filename = path.join(__dirname, 'test_siege.js')
  m.paths = module.paths
  m._compile(src + '\nmodule.exports = { start, call, foes, clean, person, seconds, up, told, world, raise, X, Z, CX, CZ, GROUND, kill }', m.filename)
  return m.exports
})()
const { start, call, foes, clean, person, seconds, up, told, world, X, Z, CX, CZ, GROUND, kill } = T
const same = (a, b, t) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, t)
// a player alone at the ordinary difficulty: 40 % of the men of an ordinary siege
const SMALL = 7
const SPICE = 'dunemm:spice', SOLARI = 'dune:solari'

const CASES = {
  rules() {
    const g = vm.runInNewContext(fs.readFileSync(path.join(DIR, ENGINE), 'utf8') + '\n;({ PRV, prvMen, prvDay, prvSettle })')
    same([g.prvMen('small', 10), g.prvMen('mid', 10), g.prvMen('big', 24), g.prvMen('small', 5), g.prvMen('small', 3)], [4, 7, 24, 4, 3])
    const day = () => g.prvDay(null, 0), go = (size, gone, end, dead, here, mine) => JSON.parse(JSON.stringify(g.prvSettle({ size, n: g.PRV.sizes[size].spice }, gone, end, dead, here, 100, mine || day())))
    same(go('small', 0, 'held', 4, { a: 100 }), { kept: 2, back: 8, shares: [['a', 16]], fine: '' })
    same(go('mid', 1, 'time', 7, { a: 100, b: 50, c: 49 }), { kept: 1, back: 12, shares: [['a', 10], ['b', 10]], fine: '' })
    same(go('big', 0, 'taken', 20, { a: 100 }), { kept: 0, back: 0, shares: [], fine: '' })
    same(go('big', 2, 'held', 20, { a: 100 }), { kept: 0, back: 0, shares: [], fine: '' })
    same(go('big', 0, 'held', 24, {}), { kept: 2, back: 64, shares: [], fine: '' }, 'nobody there: no pay')
    // the fine piece: once a day, in turn, only when all is kept and the army beaten
    const mine = day()
    assert.strictEqual(go('big', 1, 'held', 24, { a: 100 }, mine).fine + go('big', 0, 'time', 24, { a: 100 }, mine).fine + go('mid', 0, 'held', 24, { a: 100 }, mine).fine, '')
    mine.n = 0
    assert.strictEqual(go('big', 0, 'held', 24, { a: 100 }, mine).fine, 'dune:holtzman_shield')
    assert.strictEqual(go('big', 0, 'held', 24, { a: 100 }, mine).fine, '')
    const next = g.prvDay(mine, g.PRV.day)
    same(next, { day: 1, n: 0, fine: false, turn: 1 })
    assert.strictEqual(go('big', 0, 'held', 24, { a: 100 }, next).fine, 'dune:lame_kindjal')
    // the fourth win of a day pays half
    const long = day(), pays = [1, 2, 3, 4].map(() => go('small', 0, 'held', 4, { a: 100 }, long).shares[0][1])
    same(pays, [16, 16, 16, 8])
    same(g.prvDay({ day: 0, n: 2, fine: true, turn: 1 }, 5), { day: 0, n: 2, fine: true, turn: 1 })
  },
  // closed, then every refusal, then the stake set out and taken back
  stake() {
    const game = start(3), { w, p } = game, before = world(w)
    p.items[SPICE] = 100
    assert(game.g.sgeRent(game.s, p))
    game.g.prvDo(game.s, p, 'small')
    assert(told(p, 'prv.closed') && !game.g.sgeMem.st.bait && p.items[SPICE] == 100, 'closed by default')
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    const other = person(w, 'Other', X, Z); other.server = game.s; other.items[SPICE] = 100
    game.g.prvDo(game.s, other, 'small'); game.g.prvCard(game.s, other)
    assert(told(other, 'prv.whose') && other.items[SPICE] == 100 && !game.g.sgeMem.st.bait)
    p.x = X + 90; game.g.prvDo(game.s, p, 'small'); p.x = X
    assert(told(p, 'sge.no.far') && !game.g.sgeMem.st.bait)
    p.items[SPICE] = 63; game.g.prvDo(game.s, p, 'big')
    assert(told(p, 'prv.poor') && p.items[SPICE] == 63 && !game.g.sgeMem.st.bait)
    p.items[SPICE] = 100
    game.g.prvDo(game.s, p, 'mid'); game.g.prvDo(game.s, p, 'mid'); game.g.prvDo(game.s, p, 'big')
    const st = game.g.sgeMem.st
    assert(p.items[SPICE] == 76 && st.bait.n == 24 && st.doctrine == 'blockade+sappers' && st.was == 'mass')
    assert(JSON.parse(w.data.dune_siege).bait.n == 24, 'not saved')
    // what the play log reads
    const log = () => JSON.parse(w.data.dune_siege_log)
    assert.strictEqual(JSON.stringify(log().run), '{"id":"blockade+sappers","state":"build","step":"spice 24"}')
    assert(!game.g.sgwOn(st), 'a column or a traitor for a stake')
    // the piles and the master, one of each, and he does not come twice
    seconds(w, game.api, 14)
    const tagged = t => w.entities.filter(e => e.tags.contains(t))
    assert(tagged('prv_master').length == 1 && tagged('prv_pile0').length == 1 && tagged('prv_pile1').length == 1, 'piles or master missing')
    assert(/parcel_crate_/.test(tagged('prv_pile0')[0].summoned) && /pnj\/armsmaster/.test(tagged('prv_master')[0].look))
    // a pile moved: the old one goes
    p.x = CX + 18.5; p.z = CZ + 36.5; p.told.length = 0
    game.g.prvDo(game.s, p, 'pile0')
    assert(told(p, 'prv.moved') && !told(p, 'sge.store.set'))
    seconds(w, game.api, 8)
    assert(tagged('prv_pile0').length == 1 && Math.floor(tagged('prv_pile0')[0].x) == CX + 18, 'the old pile stays')
    p.x = X; p.z = Z
    // the card shows the stake; the ordinary call is not offered
    p.told.length = 0; w.rows = []
    game.g.sgeCard(game.s, p); game.g.prvCard(game.s, p)
    assert(told(p, 'prv.out') && !told(p, 'sge.doctrine.blockade') && !JSON.stringify(w.rows).includes('sge.button.assault'))
    // twice back: once given
    game.g.prvDo(game.s, p, 'back'); game.g.prvDo(game.s, p, 'back')
    assert(p.items[SPICE] == 100 && !st.bait && st.doctrine == 'mass')
    seconds(w, game.api, 6)
    assert(!tagged('prv_pile0').length && !tagged('prv_pile1').length, 'piles left on the ground')
    // a click on the master opens his card, once
    p.told.length = 0
    for (const hand of ['MAIN_HAND', 'OFF_HAND']) game.api.fire('ItemEvents.entityInteracted', { server: game.s, player: p, target: tagged('prv_master')[0], hand, cancel: () => {} })
    seconds(w, game.api, 1)
    assert.strictEqual(p.told.filter(k => k == 'prv.title').length, 1)
    // the plot given back with a stake out: the spice too, once, and nothing stays standing
    game.g.prvDo(game.s, p, 'small'); assert(p.items[SPICE] == 92)
    game.g.sgeLeave(game.s, p); game.g.sgeLeave(game.s, p)
    for (let i = 0; i < 200 && game.g.sgeMem.st; i++) seconds(w, game.api, 1)
    seconds(w, game.api, 14)
    assert(p.items[SPICE] == 100 && !tagged('prv_thing').length, 'something left')
    assert.strictEqual(world(w), before)
    assert(log().run === null && Object.keys(log().done).join() == 'left' && !log().lost, 'a siege given back is closed, with no winner')
    clean(game)
  },
  // rung, held: the stake and the pay, once, and the plot is still ours
  held() {
    const game = start(5), { w, p } = game
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    p.items[SPICE] = 100
    game.g.sgeRent(game.s, p)
    const st = game.g.sgeMem.st, num = st.num
    game.s.getWorldData = () => ({  getDifficulty: () => ({ getId: () => w.peace ? 0 : 2 }) })
    game.g.prvDo(game.s, p, 'small')
    w.peace = true; game.g.prvDo(game.s, p, 'ring'); w.peace = false
    assert(told(p, 'prv.peace') && !game.g.sgeMem.arm)
    game.g.prvDo(game.s, p, 'ring')
    assert(told(p, 'prv.rung') && game.g.sgeMem.arm)
    game.g.prvDo(game.s, p, 'back')
    assert(p.items[SPICE] == 92 && st.bait, 'taken back once the bell has rung')
    for (let i = 0; i < 2000 && game.g.sgeMem.arm; i++) { w.tick++; game.api.fire('ServerEvents.tick', { server: game.s }) }
    const live = game.g.sgeMem.live
    const few = live.men.length + live.reserve.length
    assert.strictEqual(few, SMALL, 'the men of a small stake')
    for (let i = 0; i < 200 && game.g.sgeMem.live; i++) { foes(game).forEach(en => kill(w, game.api, en)); seconds(w, game.api, 1) }
    assert.strictEqual(Object.keys(JSON.parse(w.data.dune_siege_log).done).join(), 'spice|kept', 'the play log knows how it ended')
    assert(told(p, 'prv.end.2') && !told(p, 'sge.back.all') && !told(p, 'sge.back.half'))
    assert.strictEqual(p.items[SPICE], 100)
    assert.strictEqual(p.items[SOLARI], 940 + SMALL * 4)
    const past = JSON.parse(w.data.dune_siege_past)[String(p.uuid)]
    assert(!past.held_blockade && !past.last && past.prv.n == 1, 'a siege was counted: ' + JSON.stringify(past))
    seconds(w, game.api, 10)
    assert(game.g.sgeMem.st === st && st.phase == 'build' && st.doctrine == 'mass' && !st.bait && st.num != num && st.known === false)
    // the rest between two bells
    p.told.length = 0
    game.g.prvDo(game.s, p, 'small'); game.g.prvDo(game.s, p, 'ring')
    assert(told(p, 'prv.calm') && !game.g.sgeMem.arm && !game.g.sgeMem.live)
    p.told.length = 0
    assert(game.g.sgeCall(game.s, p) === false && told(p, 'prv.calm') && !game.g.sgeMem.arm, 'the command goes round the wait')
    w.clock = (w.clock || 0) + 600000
    game.g.prvDo(game.s, p, 'ring')
    assert(game.g.sgeMem.arm, 'never again')
    clean(game)
  },
  // nobody fights: both piles go, the walls and the plot stay
  stolen() {
    const game = start(35), { w, p } = game
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    p.items[SPICE] = 100
    game.g.sgeRent(game.s, p)
    const st = game.g.sgeMem.st
    game.g.prvDo(game.s, p, 'small')
    seconds(w, game.api, 14)
    p.x = X + 60
    assert(call(game))
    let one = false
    for (let i = 0; i < 400 && game.g.sgeMem.live; i++) {
      seconds(w, game.api, 1)
      if (game.g.sgeMem.live && game.g.sgeMem.live.run.burnt.filter(x => x).length == 1 && ++one > 4) assert.strictEqual(w.entities.filter(e => /prv_pile/.test([...e.tags.set].join())).length, 1, 'a stolen pile still stands')
    }
    assert(told(p, 'prv.stolen') && told(p, 'prv.end.0') && !told(p, 'sge.store.lost') && !told(p, 'sge.back.half'))
    assert(p.items[SPICE] == 92 && p.items[SOLARI] == 940)
    for (let i = 0; i < 60 && st.phase != 'build'; i++) seconds(w, game.api, 1)
    assert(game.g.sgeMem.st === st && st.phase == 'build' && !st.bait, 'the plot was lost with the stake')
    clean(game)
  },
  // one pile stolen, then everybody leaves the server: that pile stays stolen, the other is still set out
  left() {
    const game = start(35), { w, p } = game
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    p.items[SPICE] = 100
    game.g.sgeRent(game.s, p)
    game.g.prvDo(game.s, p, 'mid')
    p.x = X + 60
    assert(call(game))
    game.g.sgeMem.live.run.burnt[1] = true
    seconds(w, game.api, 1)
    assert(game.g.sgeMem.live && game.g.sgeMem.live.stolen == 1)
    game.g.sgeMem.live.run.burnt[0] = true
    w.players = []
    game.g.sgeOff(game.s, game.g.sgeMem.st, 'alone')
    const st = game.g.sgeMem.st
    assert(st.bait.n == 12 && st.robbed == 12 && st.phase == 'mend', JSON.stringify(st.bait))
    w.players = [p]
    seconds(w, game.api, 4)
    assert(told(p, 'prv.robbed') && !st.robbed)
    game.g.prvDo(game.s, p, 'back')
    for (let i = 0; i < 60 && st.phase != 'build'; i++) seconds(w, game.api, 1)
    game.g.prvDo(game.s, p, 'back')
    assert.strictEqual(p.items[SPICE], 100 - 12)
  },
  // the server falls in the middle of it: the stake is neither lost nor doubled
  restart() {
    const game = start(7), { w, p } = game
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    p.items[SPICE] = 100
    game.g.sgeRent(game.s, p)
    game.g.prvDo(game.s, p, 'mid')
    assert(call(game))
    seconds(w, game.api, 5)
    up(game, true)
    for (let i = 0; i < 60 && (game.g.sgeLoad(game.s) || {}).phase != 'build'; i++) seconds(w, game.api, 1)
    const st = game.g.sgeMem.st
    assert(st.phase == 'build' && st.bait.n == 24 && st.doctrine == 'blockade+sappers' && p.items[SPICE] == 76)
    seconds(w, game.api, 14)
    assert(w.entities.filter(e => e.tags.contains('prv_master')).length == 1)
    assert.strictEqual(Object.keys(JSON.parse(w.data.dune_siege_log).done).join(), 'assault|called_off|restart')
    game.g.prvDo(game.s, p, 'back')
    assert.strictEqual(p.items[SPICE], 100)
  },
  // whoever has held every siege may come back for the stakes, and only for them
  veteran() {
    const game = start(9), { w, p } = game
    p.items[SPICE] = 100
    w.data.dune_siege_past = JSON.stringify({ [String(p.uuid)]: { done: 1 } })
    if (game.g.sgeRent(game.s, p)) assert.fail('rented while the bell is closed')
    game.s.persistentData.putBoolean('dune_provoke_on', true)
    assert(game.g.sgeRent(game.s, p) && game.g.sgeMem.st.only === true)
    assert(!game.g.sgeCall(game.s, p) && told(p, 'sge.no.done'), 'an ordinary siege for nothing')
    game.g.prvDo(game.s, p, 'small')
    assert(call(game))
  },
  texts() {
    const code = text(GAME) + text(SIEGE) + text('dune_siege_field.js'), keys = new Set((code.match(/'prv\.[a-z0-9_.]+'/g) || []).map(k => k.slice(1, -1)).filter(k => !/\.$/.test(k)))
    ;['small', 'mid', 'big'].forEach(k => { keys.add('prv.size.' + k); keys.add('prv.button.' + k) })
    ;['ring', 'back', 'pile0', 'pile1', 'works'].forEach(k => keys.add('prv.button.' + k))
    ;['end.1', 'end.2', 'on', 'off', 'master'].forEach(k => keys.add('prv.' + k))
    const dir = path.join(DIR, '../assets/dune/lang'), all = fs.readdirSync(dir).filter(f => /\.json$/.test(f))
    assert.strictEqual(all.length, 11)
    all.forEach(f => {
      const words = JSON.parse(plain(path.join(dir, f), 'utf8'))
      keys.forEach(k => assert(words['dune.' + k], f + ': ' + k))
      Object.keys(words).filter(k => k.startsWith('dune.prv.')).forEach(k => assert(keys.has(k.slice(5)), f + ': never shown: ' + k))
    })
    const items = plain(path.join(DIR, '../startup_scripts/dune_items.js'), 'utf8')
    vm.runInNewContext(text(ENGINE) + '\n;PRV').fine.forEach(id => assert(new RegExp('\\b' + id.slice(5) + '\\b').test(items), id + ' is not an item'))
  }
}
const only = process.argv[2]
Object.keys(CASES).filter(k => !only || k == only).forEach(k => { CASES[k](); console.log(k + ': ok') })

const DEFECTS = [
  [ENGINE, 'Math.max(PRV.least, ', 'Math.max(0, ', 'rules'], [ENGINE, "end == 'taken' ? 0 : 2 - gone", '2 - gone', 'rules'], [ENGINE, 'here[id] * 2 >= t', 'true', 'rules'],
  [ENGINE, '!kept || !who.length', '!kept', 'rules'], [ENGINE, 'if (mine.n >= PRV.full) pot = Math.floor(pot / 2)', '', 'rules'], [ENGINE, ' && !mine.fine', '', 'rules'],
  [ENGINE, 'mine.turn++', '', 'rules'], [ENGINE, " && end == 'held' && kept == 2", '', 'rules'], [ENGINE, 'if (pot > 0) mine.n++', '', 'rules'],
  [GAME, "if (!prvOpen(s) || !sgeOpen(s)) return p.tell(TR('prv.closed').color('gray'))\n  if (!sgeMine(st, p)) return sgeNo", 'if (!sgeMine(st, p)) return sgeNo', 'stake'],
  [GAME, "if (!sgeMine(st, p)) return sgeNo(p, 'none')", '', 'stake'], [GAME, "> SGE_AT_HAND) return sgeNo(p, 'far')", "> 999) return sgeNo(p, 'far')", 'stake'],
  [GAME, 'if (st.bait) return prvCard(s, p)\n    if (dv', 'if (dv', 'stake'], [GAME, "dvCount(p, 'dunemm:spice') < size.spice", 'false', 'stake'],
  [GAME, "dvTake(p, 'dunemm:spice', size.spice)", '', 'stake'], [GAME, 'st.doctrine = size.how\n    sgePut(s)', 'st.doctrine = size.how', 'stake'],
  [GAME, 'st.bait = null\n', '\n', 'stake'], [GAME, 'st.doctrine = st.was', '', 'stake'], [GAME, 'if (!good) en.discard()', '', 'stake'],
  [GAME, "if (String(e.hand) == 'MAIN_HAND') ", '', 'stake'], [GAME, 'if (!st || !sgeHolds(s, en.x, en.z, 0)) en.discard()', '', 'stake'], [GAME, 'prvMem.none = 0\n  let at', 'let at', 'none'],
  [SIEGE, "if (st.bait) fieldGive(s, st.owner, 'dunemm:spice', st.bait.n)", '', 'stake'], [WILES, ' && !st.bait', '', 'stake'],
  [SIEGE, 'if (!st.bait && !st.only) add(', 'add(', 'stake'],
  [GAME, "if (st.phase != 'build' || sgeMem.arm) return sgeNo(p, 'phase')", '', 'held'], [GAME, 'if (s.getWorldData().getDifficulty().getId() == 0)', 'if (false)', 'held'],
  [SIEGE, 'if (st.calm && Date.now() < st.calm)', 'if (false)', 'held'], [GAME, 'st.num = Math.floor(Math.random() * 1e6)', '', 'held'], [GAME, "  st.phase = 'mend'\n", '\n', 'held'],
  [SIEGE, 'if (st.bait) n = prvMen(st.bait.size, sgeHost(all))', '', 'held'], [SIEGE, 'if (!st.robot && !bait) {', 'if (!st.robot) {', 'held'], [SIEGE, '&& !report.kept && !bait)', '&& !report.kept)', 'held'],
  [SIEGE, "  sgeLog(s, 'left')\n  p.tell(TR('sge.leaving')", "  p.tell(TR('sge.leaving')", 'stake'],
  [SIEGE, 'if (bait) prvPay(s, st, bait)\n  else if', 'if', 'held'],
  [GAME, " && !gone[i] && Math", ' && Math', 'stolen'], [SIEGE, "st.bait ? 'prv.stolen' : 'sge.store.lost'", "'sge.store.lost'", 'stolen'],
  [SIEGE, 'if (st.bait) prvOff(st, sgeMem.live)', '', 'left'], [SIEGE, 'if (st.bait && around.length) live.stolen', 'live.stolenx', 'left'], [GAME, 'st.bait.n = left', '', 'left'],
  [GAME, 'st.robbed = 0', '', 'left'], [SIEGE, "if (st.only && !st.bait) return sgeNo(p, 'done')", '', 'veteran'], [SIEGE, "prvOpen(s) ? 'mass' : null", "true ? 'mass' : null", 'veteran']
].filter(d => d[3] != 'none')
if (!only) {
  let seen = 0
  DEFECTS.forEach(([file, from, to, where]) => {
    const good = text(file)
    assert(good.includes(from), 'the defect no longer fits the code: ' + from)
    const wrong = good.replace(from, () => to)
    fs.readFileSync = function (f) { return path.basename(String(f)) == file ? wrong : plain.apply(fs, arguments) }
    let caught = ''
    try { CASES[where]() } catch (err) { caught = String(err.message).split('\n')[0] || 'yes' } finally { fs.readFileSync = plain }
    if (!caught) { console.log('NOT SEEN: ' + from); process.exitCode = 1; return }
    if (process.env.SHOW) console.log(from.slice(0, 50).replace(/\n/g, ' ') + ' -> ' + caught.slice(0, 120))
    seen++
  })
  console.log('provoked assault: ' + seen + ' of ' + DEFECTS.length + ' injected defects seen')
}
// the two pages of the guide say the numbers of the rules, in every language (tools/strongpoint_guide.py)
{
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide'), langs = fs.readdirSync(dir).filter(l => fs.existsSync(dir + '/' + l + '/entries/front.json'))
  const siege = text('dune_siege_engine.js'), stake = text(ENGINE), n = (src, re) => Number(src.match(re)[1])
  const want = {
    strongpoint: [n(siege, /SGE_KEEP_OFF = (\d+)/), n(siege, /SGE_LEASE = (\d+)/), n(siege, /SGE_TIME = (\d+)/) / 60],
    bell: ['small', 'mid', 'big'].map(k => n(stake, new RegExp(k + ': \\{ spice: (\\d+)'))).concat(n(stake, /calm: (\d+)/) / 60000)
  }
  assert.strictEqual(langs.length, 11)
  langs.forEach(l => Object.keys(want).forEach(k => {
    const page = JSON.parse(plain(dir + '/' + l + '/entries/front.json', 'utf8')).pages.filter(p => p.anchor == k)[0]
    assert.deepStrictEqual(page.text.replace(/\$\([^)]*\)/g, ' ').match(/\d+/g).map(Number), want[k], l + ' ' + k)
  }))
  console.log('guide: strongpoint ' + want.strongpoint + ', bell ' + want.bell)
}
