// The siege, what was added to it: node tools/test_siege_more.js
// Repairs under fire, the supply column, the traitor, jammed radios, saved plans, on the false server of test_siege.js
// (same helpers, taken from it). It proves the bookkeeping. Nothing here was played.
const fs = require('fs'), path = require('path'), assert = require('assert')
const HARNESS = (() => {
  const src = fs.readFileSync(path.join(__dirname, 'test_siege.js'), 'utf8').replace(/\r/g, '')
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b); assert(i >= 0 && j > i, a); return src.slice(i, j) }
  const code = cut('const assert = ', '// ---------- the texts ----------') + cut('// ---------- the game ----------', 'const CASES = {')
  return new Function('require', '__dirname', code + '\nreturn { E, NAMES, start, up, person, call, place, raise, seconds, rest, kill, tagged, foes, CX, CZ, X, Z, B, GROUND, DIM, LANGS }')(require, __dirname)
})()
const { E, NAMES, start, up, person, call, raise, seconds, rest, kill, tagged, CX, CZ, B, GROUND, DIM, LANGS } = HARNESS
NAMES.push('sgeOpenWall', 'sgeAlive', 'sghStock', 'sghDuty', 'sghOrder', 'sghMessenger', 'sghSave', 'sghUse', 'sghList', 'sghTurn', 'sgwRoster', 'sgwSearch', 'sgwAccuse',
  'sgwTraitor', 'sgwMan', 'sgwPoint', 'sgwMem', 'sgwOn', 'sgwSecond', 'sgwLoads', 'sgeMid', 'sgeCell')
const told = (p, key) => p.told.includes(key)
const healthy = game => { assert.deepStrictEqual(game.w.bad, []); assert.deepStrictEqual(game.w.errors, []) }
const POSTS = [[20, 20], [36, 20], [20, 36], [36, 36], [28, 36]]
const stand = (p, x, z, y) => { p.x = CX + x + 0.5; p.z = CZ + z + 0.5; p.y = y === undefined ? GROUND : y }

// a leased plot of the given assault, with walls and hired men
function ready(doctrine, men, seed) {
  const game = start(seed || 3), p = game.p
  assert(game.g.sgeRent(game.s, p))
  game.g.sgeMem.st.doctrine = doctrine
  raise(game, 'winding')
  POSTS.slice(0, men === undefined ? 3 : men).forEach(c => { stand(p, c[0], c[1]); assert(game.g.sgePost(game.s, p), 'post ' + c) })
  stand(p, 28, 26)
  return game
}
const st = game => game.g.sgeMem.st
const live = game => game.g.sgeMem.live
const guard = (game, i) => game.g.sgeAlive(game.s)['g' + i]
// takes two blocks of one column out of the wall, as a charge does
function breach(game, x, z) {
  const all = Object.keys(game.g.sgeMem.blocks).map(k => k.split(',').map(Number)), c = all.filter(q => q[1] == GROUND).sort((a, b) => Math.hypot(a[0] - x, a[2] - z) - Math.hypot(b[0] - x, b[2] - z))[0]
  const cells = all.filter(q => q[0] == c[0] && q[2] == c[2]).sort((a, b) => a[1] - b[1]).slice(0, 2)
  game.g.sgeOpenWall(game.s, st(game), live(game), cells)
  assert(cells.every(q => game.g.sgeMem.blocks[q.join(',')][2]), 'not opened')
  live(game).run.breaches.push(cells[0].slice())
  return cells
}
const standing = (game, cells) => cells.filter(q => (game.w.blocks[[CX + q[0], q[1], CZ + q[2]].join(',')] || {}).id == B).length
const held = game => Object.values(st(game).yard || {}).reduce((a, b) => a + b, 0)
// the enemy is kept out of the way: what is measured here is our own work
const away = game => game.w.entities.filter(e => e.tags.contains('sge') && e.tags.contains('dune_creatures') == false).length
const freeze = game => game.w.entities.filter(e => e.tags.contains('sge') && ![...e.tags.set].some(t => /^sgek_g/.test(t))).forEach(e => { e.goal = null; e.to = null })
const quiet = (game, n, every) => seconds(game.w, game.api, n, i => { freeze(game); if (every) every(i) })

const CASES = {
  texts() {
    const code = ['dune_siege_hold.js', 'dune_siege_wiles.js'].map(f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')).join('')
    const keys = new Set((code.match(/'sgf\.[a-z_.]+'/g) || []).map(k => k.slice(1, -1)).filter(k => !/\.$/.test(k) && k != 'sgf.jam'))
    for (const m of code.matchAll(/sghNo\(p, '(\w+)'/g)) keys.add('sgf.no.' + m[1])
    for (const m of code.matchAll(/sghButton\(parts, '(\w+)'/g)) keys.add('sgf.button.' + m[1])
    Array.from(['here', 'posts', 'repair', 'sortie']).forEach(o => { keys.add('sgf.order.' + o); keys.add('sgf.button.' + o) })
    Array.from(['charges', 'shells', 'men']).forEach(o => ['carrier', 'column.taken', 'report.raid'].forEach(k => keys.add(`sgf.${k}.${o}`)))
    for (let i = 0; i < 4; i++) ['watch', 'from', 'kit'].forEach(k => keys.add(`sgf.${k}.${i}`))
    Array.from(['sgf.duty.wall', 'sgf.duty.mason', 'sgf.report.jam.held', 'sgf.report.jam.broken', 'sgf.report.traitor.caught', 'sgf.report.traitor.acted']).forEach(k => keys.add(k))
    const all = fs.readdirSync(LANGS).filter(f => /\.json$/.test(f))
    const en = JSON.parse(fs.readFileSync(path.join(LANGS, 'en_us.json'), 'utf8'))
    const holes = t => JSON.stringify((t.match(/%\d\$s/g) || []).sort())
    all.forEach(f => {
      const words = JSON.parse(fs.readFileSync(path.join(LANGS, f), 'utf8'))
      keys.forEach(k => assert(words['dune.' + k], f + ': ' + k))
      Object.keys(en).filter(k => k.indexOf('dune.sgf.') == 0).forEach(k => assert(words[k] && holes(words[k]) == holes(en[k]), f + ': ' + k))
    })
  },

  // every new word of the command is there, and each save and use has its own number
  commands() {
    const game = start(), ran = []
    const node = name => ({ name, kids: [], run: null, then(n) { this.kids.push(n); return this }, executes(fn) { this.run = fn; return this }, requires() { return this } })
    const roots = []
    game.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: n => node('<' + n + '>') }, arguments: { INTEGER: { create: () => 0, getResult: () => 2 }, PLAYER: { create: () => 0 }, STRING: { create: () => 0 }, WORD: { create: () => 0 } }, register: n => roots.push(n) })
    const paths = []
    const walk = (n, at) => { const here = at.concat([n.name]); if (n.run) paths.push(here.join(' ')); n.kids.forEach(k => walk(k, here)) }
    roots.forEach(n => walk(n, []))
    const want = ['stock', 'messenger here', 'order sortie', 'duty mason', 'plan list', 'plan save 3', 'plan use 1', 'guards', 'search', 'accuse <n>', 'wiles']
    want.forEach(w => assert(paths.includes('dune_siege ' + w), w + ' missing of ' + paths.filter(q => q.indexOf('dune_siege ') == 0)))
  },

  // a breach is closed block by block from the store, by a crouching player or a mason, and nothing is made from nothing
  repair() {
    const game = ready('sappers'), p = game.p, w = game.w
    p.mainHandItem = { id: 'minecraft:stone' }
    assert(!game.g.sghStock(game.s, p) && told(p, 'sgf.no.block'))
    p.mainHandItem = { id: B }
    const had = p.items[B]
    assert(game.g.sghStock(game.s, p))
    assert.strictEqual(held(game), 128)
    assert.strictEqual(p.items[B], had - 128)
    assert(!game.g.sghStock(game.s, p) && told(p, 'sgf.no.full'))
    st(game).caught = true // the traitor has his own case
    assert(call(game))
    const cells = breach(game), c = cells[0]
    stand(p, c[0] + 1, c[2])
    quiet(game, 12)
    assert.strictEqual(standing(game, cells), 0, 'closed by a player who stands upright')
    p.isCrouching = () => true
    let seconds8 = 0
    for (; seconds8 < 30 && standing(game, cells) < 2; seconds8++) quiet(game, 1)
    assert.strictEqual(standing(game, cells), 2)
    assert(seconds8 >= 14 && seconds8 <= 20, 'two blocks take ' + seconds8 + ' s: slower than a charge')
    assert.strictEqual(held(game), 126)
    assert(!live(game).run.breaches.some(q => q[0] == c[0] && q[2] == c[2]), 'the breach is still counted')
    assert(told(p, 'sgf.mend.done'))
    // an enemy at the wall stops the work
    const again = breach(game), foe = game.g.sgeMem.live.men[0], body = game.g.sgeAlive(game.s)[foe.id]
    for (let i = 0; i < 12; i++) { body.x = CX + again[0][0] + 0.5; body.z = CZ + again[0][2] - 0.5; body.y = GROUND; quiet(game, 1) }
    assert.strictEqual(standing(game, again), 0, 'closed in the face of the enemy')
    healthy(game)
  },
  mason() {
    const game = ready('sappers', 1), p = game.p
    game.g.sghStock(game.s, p)
    stand(p, 20, 20)
    assert(game.g.sghDuty(game.s, p, 'mason'))
    st(game).caught = true
    assert(call(game))
    stand(p, 28, 28)
    const cells = breach(game, 20, 20)
    quiet(game, 60)
    assert.strictEqual(standing(game, cells), 2, 'the mason never came: ' + JSON.stringify([guard(game, 0) && guard(game, 0).goal, cells]))
    healthy(game)
  },
  // restart, unloaded plot and a holder gone in the middle of the assault: the store loses nothing, nothing is doubled
  interrupted() {
    for (const how of ['restart', 'unloaded', 'gone', 'dead']) {
      const game = ready('sappers'), w = game.w, p = game.p
      game.g.sghStock(game.s, p)
      st(game).caught = true
      assert(call(game))
      const cells = breach(game)
      stand(p, cells[0][0] + 1, cells[0][2])
      p.isCrouching = () => true
      quiet(game, 20)
      assert.strictEqual(held(game), 126, how)
      p.isCrouching = () => false
      if (how == 'restart') up(game, true)
      else if (how == 'unloaded') { w.view = 0; w.loaded = () => false; seconds(w, game.api, 3); w.view = 160; w.loaded = () => true }
      else if (how == 'gone') w.players = []
      else p.alive = false
      // the army is held far off, or it takes the middle before the minute is out and there is a winner
      const far = () => w.entities.filter(e => e.tags.contains('sge') && ![...e.tags.set].some(t => /^sgek_[gj]/.test(t))).forEach(e => { e.x = CX - 3.5; e.z = CZ - 3.5; e.goal = null; e.to = null })
      if (how == 'gone' || how == 'dead') { far(); seconds(w, game.api, 70, far) }
      else seconds(w, game.api, 3)
      // a restart, an unloaded plot or a holder gone from the server calls the assault off: what was spent is owed
      // again. A holder who is there but dead, and nobody else for a minute, has lost: the blocks used are used
      const off = how != 'dead'
      assert(!live(game), how)
      assert.strictEqual(held(game), off ? 128 : 126, how + ': ' + held(game))
      if (how == 'gone') w.players = [p]
      p.alive = true
      stand(p, 28, 26)
      for (let i = 0; i < 60 && st(game) && st(game).phase == 'mend'; i++) seconds(w, game.api, 1)
      if (st(game) && st(game).phase == 'build') { game.g.sgeLeave(game.s, p); game.g.sgeLeave(game.s, p) }
      rest(game)
      seconds(w, game.api, 5)
      if (off) assert.strictEqual(p.items[B], 3000, how + ': bricks ' + p.items[B])
      else assert(p.items[B] > 1400 && p.items[B] < 3000, how + ': bricks ' + p.items[B])
      healthy(game)
    }
  },

  // a holder gone from the server with nobody there: no winner. Unless the army already held the middle
  abandoned() {
    const storm = game => () => game.w.entities.filter(e => e.tags.contains('sge') && ![...e.tags.set].some(t => /^sgek_[gj]/.test(t))).forEach(e => { e.x = CX + 28.5; e.z = CZ + 28.5; e.y = GROUND; e.goal = null; e.to = null })
    const begin = () => {
      const game = ready('sappers', 0)
      st(game).caught = true
      assert(call(game))
      stand(game.p, 14, 14)
      return game
    }
    // gone before the army is there
    let game = begin(), w = game.w
    w.players = []
    storm(game)()
    seconds(w, game.api, 55, storm(game))
    assert(live(game), 'taken with nobody there: ' + st(game).end)
    assert.strictEqual(live(game).run.hold, 0)
    seconds(w, game.api, 10, storm(game))
    assert(!live(game) && st(game).phase == 'build' && !st(game).end, st(game).phase + ' ' + st(game).end)
    healthy(game)
    // both stores burnt takes nothing either
    game = begin()
    game.w.players = []
    live(game).run.burnt = [true, true]
    seconds(game.w, game.api, 20)
    assert(live(game), 'lost by the stores with nobody there')
    // gone once the army holds the middle: lost all the same
    game = begin()
    seconds(game.w, game.api, 4, storm(game))
    assert(live(game).run.hold > 0 && live(game).run.hold < 15, 'hold ' + live(game).run.hold)
    game.w.players = []
    seconds(game.w, game.api, 20, storm(game))
    assert(!live(game) && st(game).end == 'taken', 'saved by leaving: ' + st(game).phase + ' ' + st(game).end)
    healthy(game)
    // somebody else is there to defend: as before
    game = begin()
    const q = person(game.w, 'Zoe', CX + 14, CZ + 14)
    q.server = game.s
    q.y = GROUND
    game.w.players = [q]
    seconds(game.w, game.api, 30, storm(game))
    assert(!live(game) && st(game).end == 'taken', 'a defender there changes nothing: ' + st(game).phase + ' ' + st(game).end)
    healthy(game)
  },

  // the column: one carrier for each thing, the first to fall is what the assault goes without
  column() {
    const run = kind => {
      const game = ready('sappers+guns', 0, 5), w = game.w, p = game.p, g = game.g
      const from = g.sgwPoint(st(game), 120, 0)
      p.x = from.x + 0.5; p.z = from.z + 0.5
      seconds(w, game.api, 3)
      assert.strictEqual(tagged(w, 'sgm').length >= 4, true, 'no column: ' + tagged(w, 'sgm').length)
      assert.strictEqual(tagged(w, 'sgwk_charges').length + tagged(w, 'sgwk_shells').length + tagged(w, 'sgwk_men').length, 3)
      assert(p.tags.has('dune_front_fighter'), 'the escort does not see the player')
      if (kind) {
        kill(w, game.api, tagged(w, 'sgwk_' + kind)[0])
        seconds(w, game.api, 2)
        assert.strictEqual(st(game).raid, kind)
        assert(told(p, 'sgf.column.taken.' + kind))
        assert.strictEqual(tagged(w, 'sgwk_charges').length + tagged(w, 'sgwk_shells').length + tagged(w, 'sgwk_men').length, 0)
        // a second one changes nothing
      }
      stand(p, 28, 26)
      seconds(w, game.api, 2)
      assert(!p.tags.has('dune_front_fighter'))
      assert.strictEqual(tagged(w, 'sgm').length, 0, 'left in the world with nobody there')
      assert(call(game), String(p.told.slice(-2)))
      seconds(w, game.api, 1)
      const l = live(game)
      healthy(game)
      return { charges: l.run.charges, shells: l.run.shells, waves: l.reserve.filter(a => !a.air && a.wave == 1).length, left: l.run.left, reserve: l.reserve.length, raid: st(game).raid }
    }
    const plain = run('')
    assert.strictEqual(plain.raid, 'gone')
    assert(plain.charges > 0 && plain.shells > 0 && plain.waves > 0, JSON.stringify(plain))
    const c = run('charges'), s = run('shells'), m = run('men')
    assert.strictEqual(c.charges, Math.max(0, plain.charges - 2)); assert.strictEqual(c.shells, plain.shells); assert.strictEqual(c.waves, plain.waves)
    assert.strictEqual(s.shells, Math.max(0, plain.shells - 12)); assert.strictEqual(s.charges, plain.charges)
    assert.strictEqual(m.waves, 0); assert.strictEqual(m.left, m.reserve); assert.strictEqual(m.reserve, plain.reserve - plain.waves); assert.strictEqual(m.charges, plain.charges)
  },
  columnLost() {
    const game = ready('sappers', 0, 5), w = game.w, p = game.p, g = game.g, from = g.sgwPoint(st(game), 120, 0)
    const at = () => { p.x = from.x + 0.5; p.z = from.z + 0.5 }
    // not loaded: nothing is called into the void
    at()
    const seen = w.loaded
    w.loaded = (x, z) => Math.hypot(x - from.x, z - from.z) > 4 && seen(x, z)
    seconds(w, game.api, 3)
    assert.strictEqual(tagged(w, 'sgm').length, 0)
    w.loaded = seen
    seconds(w, game.api, 3)
    const n = tagged(w, 'sgm').length
    assert(n)
    // restart: the men of before are not let back in, and the column is there once
    up(game, true)
    assert.strictEqual(tagged(w, 'sgm').length, 0)
    seconds(w, game.api, 3)
    assert.strictEqual(tagged(w, 'sgm').length, n)
    // a death with nobody there is not a raid
    const man = tagged(w, 'sgwk_men')[0]
    p.alive = false
    kill(w, game.api, man)
    assert(!st(game).raid)
    p.alive = true
    // followed to the end, it reaches the army
    for (let i = 0; i < 120 && !st(game).raid; i++) {
      seconds(w, game.api, 1)
      const q = tagged(w, 'sgm')[0]
      if (q) { p.x = q.x; p.z = q.z + 20 }
    }
    assert.strictEqual(st(game).raid, 'gone')
    assert(told(p, 'sgf.column.gone'))
    assert.strictEqual(tagged(w, 'sgm').length, 0)
    healthy(game)
    // the first siege has none of this, unless the operator asks
    const first = ready('mass', 0)
    assert(!first.g.sgwOn(st(first)))
    st(first).wiles = true
    assert(first.g.sgwOn(st(first)))
  },

  // one man only answers to all three clues; accusing wrongly costs a man, rightly gives his hire back
  clues() {
    const game = ready('sappers', 0), g = game.g
    for (let num = 1; num <= 400; num++) {
      const s = { num }, t = g.sgwTraitor(s), bad = JSON.stringify(g.sgwMan(s, t))
      for (let id = 1; id <= 12; id++) if (id != t) assert.notStrictEqual(JSON.stringify(g.sgwMan(s, id)), bad, num + ' ' + id)
      assert(t >= 1 && t <= 4)
    }
  },
  accuse() {
    const game = ready('sappers', 5), p = game.p, g = game.g, t = g.sgwTraitor(st(game))
    const money = () => p.items['dune:solari']
    assert(g.sgwRoster(game.s, p) && told(p, 'sgf.clue.watch') && told(p, 'sgf.clue.kit.unknown'))
    stand(p, 20, 20)
    assert(g.sgwSearch(game.s, p) && st(game).searched)
    const wrong = t == 1 ? 2 : 1, had = money()
    assert(g.sgwAccuse(game.s, p, wrong) && told(p, 'sgf.accuse.wrong'))
    assert.strictEqual(money(), had)
    assert.strictEqual(st(game).posts.length, 4)
    assert(!st(game).caught)
    assert(!g.sgwAccuse(game.s, p, wrong) && told(p, 'sgf.no.man'))
    assert(g.sgwAccuse(game.s, p, t) && told(p, 'sgf.accuse.right'))
    assert.strictEqual(money(), had + 8)
    assert(call(game))
    live(game).run.t = 60
    quiet(game, 3)
    assert(!told(p, 'sgf.treason.wall') && !told(p, 'sgf.treason.yard'), 'a traitor after the traitor')
    healthy(game)
  },
  treason() {
    const seen = {}
    for (let seed = 3; seed < 15 && !(seen.wall && seen.yard); seed++) {
      const game = ready('sappers', 5, seed), p = game.p, g = game.g
      st(game).num = seed * 13
      const t = g.sgwTraitor(st(game)), i = st(game).posts.findIndex(q => q[4] == t)
      g.sghStock(game.s, p)
      const bag = JSON.stringify(p.items)
      assert(call(game))
      live(game).run.t = 30
      quiet(game, 3)
      assert(guard(game, i), 'too soon')
      live(game).run.t = 46
      const had = tagged(game.w, 'sgek_g' + i).length
      quiet(game, 2)
      assert(had == 1 && !guard(game, i), 'the traitor stayed')
      const wall = told(p, 'sgf.treason.wall'), yard = told(p, 'sgf.treason.yard')
      assert(wall != yard)
      if (wall) {
        seen.wall = true
        assert(Object.keys(g.sgeMem.blocks).some(k => g.sgeMem.blocks[k][2]) && live(game).run.breaches.length)
      } else {
        seen.yard = true
        const cells = breach(game)
        stand(p, cells[0][0] + 1, cells[0][2])
        p.isCrouching = () => true
        quiet(game, 30)
        assert.strictEqual(standing(game, cells), 0, 'the store was not shut')
        live(game).run.t = live(game).sgf.lock
        quiet(game, 20)
        assert.strictEqual(standing(game, cells), 2, 'shut for ever')
      }
      assert.strictEqual(JSON.stringify(p.items), bag, 'something was taken from the player')
      healthy(game)
    }
    assert(seen.wall && seen.yard, JSON.stringify(seen))
  },

  // while the jammer stands an order only reaches those close by; a sortie or a messenger gets around it
  jam() {
    const game = ready('sappers', 3), p = game.p, g = game.g, w = game.w
    st(game).caught = true
    assert(!g.sghOrder(game.s, p, 'here') && told(p, 'sgf.no.quiet'))
    assert(call(game))
    assert(live(game).sgf.jam && tagged(w, 'sgek_j0').length == 1, 'no jammer')
    assert(told(p, 'sgf.jam.on'))
    // beside guard 0 only
    stand(p, 20, 21)
    quiet(game, 1)
    assert(g.sghOrder(game.s, p, 'here') && told(p, 'sgf.order.jammed'))
    assert(live(game).sgf.orders[0] == 'here' && !live(game).sgf.orders[1] && !live(game).sgf.orders[2], JSON.stringify(live(game).sgf.orders))
    // the messenger carries it to the others
    assert(g.sghMessenger(game.s, p, 'here'))
    assert(!g.sghMessenger(game.s, p, 'posts') && told(p, 'sgf.no.running'))
    quiet(game, 24)
    assert(told(p, 'sgf.runner.done'))
    assert.strictEqual([0, 1, 2].map(i => live(game).sgf.orders[i]).join(), 'here,here,here')
    // an order is given when the place changes, not each second
    const count = () => Object.values(w.sent || {}).reduce((a, q) => a + q.filter(k => /^g/.test(k)).length, 0)
    const before = count()
    quiet(game, 8)
    assert.strictEqual(count(), before, 'ordered again and again')
    // unloaded: not being seen is not being dead
    const spot = live(game).sgf.jam, seen = w.loaded
    w.loaded = (x, z) => Math.hypot(x - spot.x, z - spot.z) > 4 && seen(x, z)
    g.sgwSecond(game.s, st(game), live(game), {}, [p])
    assert(live(game).sgf.jam, 'silenced because not loaded')
    w.loaded = seen
    kill(w, game.api, tagged(w, 'sgek_j0')[0])
    quiet(game, 2)
    assert(!live(game).sgf.jam && told(p, 'sgf.jam.off'))
    stand(p, 40, 12)
    p.told.length = 0
    assert(g.sghOrder(game.s, p, 'posts') && !told(p, 'sgf.order.jammed'))
    assert.strictEqual([0, 1, 2].map(i => live(game).sgf.orders[i]).join(), 'posts,posts,posts')
    healthy(game)
  },
  sortie() {
    const game = ready('sappers', 2), p = game.p, g = game.g, w = game.w
    st(game).caught = true
    assert(call(game))
    const j = tagged(w, 'sgek_j0')[0]
    stand(p, 28, 36)
    live(game).sgf.jam = null // near or far is another case
    assert(g.sghOrder(game.s, p, 'sortie'))
    live(game).sgf.jam = { x: Math.floor(j.x), z: Math.floor(j.z) }
    quiet(game, 2)
    const goal = guard(game, 0).goal
    assert(Math.hypot(goal.x + CX - j.x, goal.z + CZ - j.z) < 3, 'not towards the jammer ' + JSON.stringify(goal))
    healthy(game)
  },

  // a disposition is kept from one lease to the next, turned with the side the army comes from
  plans() {
    const game = ready('sappers', 3), p = game.p, g = game.g, w = game.w
    const spots = () => st(game).posts.map(q => [q[0], q[2]].join()).sort().join(' ')
    const money = () => p.items['dune:solari']
    stand(p, 36, 20)
    g.sghDuty(game.s, p, 'mason')
    const was = spots(), had = money()
    assert(!g.sghUse(game.s, p, 2) && told(p, 'sgf.no.noplan'))
    assert(g.sghSave(game.s, p, 1))
    assert(g.sghUse(game.s, p, 1))
    assert.strictEqual(spots(), was)
    assert.strictEqual(money(), had)
    assert.strictEqual(st(game).posts.filter(q => q[3] == 'mason').length, 1)
    assert.strictEqual(st(game).posts.map(q => q[4]).sort().join(), '1,2,3')
    // after a restart, turned a quarter
    up(game, true)
    const side = st(game) ? st(game).side : game.g.sgeLoad(game.s).side
    st(game).side = (side + 1) % 4
    assert(game.g.sghUse(game.s, p, 1))
    assert.strictEqual(spots(), was.split(' ').map(q => q.split(',').map(Number)).map(q => game.g.sghTurn(q[0], q[1], 1).join()).sort().join(' '))
    assert.strictEqual(money(), had)
    // no money, no men: and nothing paid twice
    p.items['dune:solari'] = 0
    st(game).fought = true
    assert(game.g.sghUse(game.s, p, 1))
    assert.strictEqual(st(game).posts.length, 0)
    assert.strictEqual(money(), 0)
    // somebody else's plot
    const q = person(w, 'Zoe', HARNESS.X, HARNESS.Z)
    q.server = game.s
    assert(!game.g.sghSave(game.s, q, 1))
    healthy(game)
  },

  // what the players read after the assault
  report() {
    const game = ready('sappers', 3), p = game.p, g = game.g
    g.sghStock(game.s, p)
    st(game).raid = 'charges'
    assert(call(game))
    const cells = breach(game)
    stand(p, cells[0][0] + 1, cells[0][2])
    p.isCrouching = () => true
    quiet(game, 20)
    stand(p, 28, 28)
    live(game).run.t = 700
    quiet(game, 3)
    assert(!live(game), 'not over')
    assert(told(p, 'sgf.report.mended') && told(p, 'sgf.report.raid.charges') && told(p, 'sgf.report.jam.held'), String(p.told.slice(-8)))
    healthy(game)
  }
}
const only = process.argv[2]
let failed = 0
for (const name of Object.keys(CASES)) {
  if (only && only != name) continue
  try { CASES[name](); console.log('ok ' + name) } catch (err) { failed++; console.log('FAIL ' + name + ': ' + String(err && err.stack || err).split('\n').slice(0, 6).join('\n  ')) }
}
process.exit(failed ? 1 : 0)
