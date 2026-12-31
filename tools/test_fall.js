// The great battles of Arrakeen on a false server (dune_fall.js): node tools/test_fall.js
// The blocks are kept in a box of bytes, so that "nothing is left" is counted, not supposed.
// Each defect listed at the end is put back in the script, and the scenarios must then fail.
const fs = require('fs'), path = require('path'), assert = require('assert')
const real = fs.readFileSync.bind(fs)
let defect = null
fs.readFileSync = function (file, enc) {
  const out = real(file, enc)
  if (!defect || path.basename(String(file)) != 'dune_fall.js') return out
  const src = String(out).replace(/\r/g, '')
  assert.strictEqual(src.split(defect[1]).length, 2, 'the defect "' + defect[0] + '" no longer fits the script')
  return src.replace(defect[1], () => defect[2])
}
const G = require('./fake_game.js')

const DIM = 'dune:arrakeen_war', HOME = 'dune:arrakis'
const FILES = ['dune_battle_engine.js', 'dune_fall_engine.js', 'dune_fall.js']
const NAMES = ['fallStart', 'fallJoin', 'fallLeave', 'fallLoad', 'fallSave', 'fallSupply', 'fallCard', 'fallCommand', 'fallThumper', 'fallStop', 'fallOutcome',
  'fallReset', 'fallSkip', 'fallBusy', 'fallLive', 'fallMay', 'fallMem', 'FALL_SIZE', 'FALL_REAL', 'FALL_DEPOT', 'fallAt']
const dimOf = name => ({ toString: () => name })

// ---------- the false field ----------
const X0 = -100, Y0 = 60, Z0 = -160, W = 200, H = 130, D = 320
function field() {
  const f = { cells: new Uint8Array(W * H * D), forced: new Set(), placed: [], outside: 0, gifts: [], sent: [], most: 0 }
  f.set = (a, b, c, d, e, g, v) => {
    if (a < X0 || d >= X0 + W || b < Y0 || e >= Y0 + H || c < Z0 || g >= Z0 + D || a > d || b > e || c > g) { f.outside++; return }
    for (let x = a; x <= d; x++) for (let y = b; y <= e; y++) f.cells.fill(v, ((x - X0) * H + y - Y0) * D + c - Z0, ((x - X0) * H + y - Y0) * D + g - Z0 + 1)
  }
  f.left = () => f.cells.reduce((n, v) => n + v, 0)
  f.at = (x, y, z) => f.cells[((x - X0) * H + y - Y0) * D + z - Z0]
  return f
}
function extras(w, f) {
  return {
    Java: { loadClass: n => /BlockPos$/.test(n) ? function (x, y, z) { this.x = x; this.y = y; this.z = z } : /ResourceLocation$/.test(n) ? { parse: s => s }
      : /StructurePlaceSettings$/.test(n) ? function () {} : {} },
    frontId: p => String(p.uuid), yawOf: p => p.yaw || 0, frontMem: w.frontMem, graceful() {}, storyWon: (p, k) => !!(p.won && p.won[k]),
    frontGive: (s, p, n) => f.gifts.push([p.username, n]),
    dvSend: (s, p, where) => { f.sent.push([p.username, where]); p.level = { dimension: dimOf(HOME) }; p.x = 0; p.z = 0 },
    battleTagged: (en, prefix) => { let n = -1; en.getTags().forEach(t => { if (String(t).indexOf(prefix) == 0) n = Number(String(t).slice(prefix.length)) }); return n },
    battleTickTime: () => 20, lotsSay() {},
    JN_GOODS: () => ({ water: 'water', bread: 'minecraft:bread', powder: 'minecraft:gunpowder', sheet: 'create:iron_sheet' })
  }
}
// the server: forced chunks, the blocks, the players who are moved
function wire(w, f, api) {
  const own = api.s.runCommandSilent
  api.s.runCommandSilent = text => {
    const m = /^execute in (\S+) run (.*)$/.exec(text), dim = m ? m[1] : null, cmd = m ? m[2] : text
    let q
    if ((q = /^forceload (add|remove) (-?\d+) (-?\d+)$/.exec(cmd))) { f.forced[q[1] == 'add' ? 'add' : 'delete']((q[2] >> 4) + ',' + (q[3] >> 4)); return }
    if ((q = /^tp (\S+) (\S+) (\S+) (\S+)/.exec(cmd))) {
      const p = w.players.find(o => o.username == q[1])
      if (p) Object.assign(p, { level: { dimension: dimOf(dim || HOME) }, x: +q[2], y: +q[3], z: +q[4] })
      return
    }
    if ((q = /^fill (\S+) (\S+) (\S+) (\S+) (\S+) (\S+) (\S+)$/.exec(cmd))) {
      const n = q.slice(1, 7).map(Number), air = q[7] == 'minecraft:air'
      if (dim != DIM) w.bad.push('blocks outside the battle world: ' + text)
      if ((n[3] - n[0] + 1) * (n[4] - n[1] + 1) * (n[5] - n[2] + 1) > 32768) w.bad.push('fill too large: ' + cmd)
      if (!w.loaded(n[0], n[2]) || !w.loaded(n[3], n[5])) w.bad.push('unloaded: ' + cmd)
      f.set(n[0], n[1], n[2], n[3], n[4], n[5], air ? 0 : 1)
      return
    }
    if ((q = /^setblock (\S+) (\S+) (\S+) (\S+)/.exec(cmd))) {
      const n = q.slice(1, 4).map(Number)
      if (dim != DIM) w.bad.push('blocks outside the battle world: ' + text)
      if (!w.loaded(n[0], n[2])) w.bad.push('unloaded: ' + cmd)
      f.set(n[0], n[1], n[2], n[0], n[1], n[2], q[4] == 'minecraft:air' ? 0 : 1)
      return
    }
    own(text)
  }
  const level = api.s.getLevel()
  level.random = {}
  level.getStructureManager = () => ({ get: id => ({ isPresent: () => true, get: () => ({ placeInWorld: (l, at) => {
    const name = String(id).replace('dune:', ''), size = api.g.FALL_SIZE[name]
    if (!size || !fs.existsSync(path.join(__dirname, '../server/kubejs/data/dune/structure', name + '.nbt'))) { w.bad.push('no structure ' + name); return false }
    f.placed.push(name + '@' + at.x + ',' + at.z)
    f.set(at.x, at.y, at.z, at.x + size[0] - 1, at.y + size[1] - 1, at.z + size[2] - 1, 1)
    return true
  } }) }) })
}
function world(names) {
  const w = G.makeWorld(7), f = field()
  w.frontMem = { bat: null, muster: null }
  w.view = 100
  w.loaded = (x, z) => f.forced.has((Math.floor(x) >> 4) + ',' + (Math.floor(z) >> 4))
  const people = names.map((n, i) => G.player(w, n, 1000 + 3 * i, 2000, 'atreides'))
  const t = { w, f, people }
  t.boot = () => { t.api = G.boot(w, FILES, NAMES, extras(w, f)); wire(w, f, t.api); return t }
  // the server stops: its soldiers come back with their chunks
  t.restart = () => {
    const saved = w.entities
    w.entities = []
    w.later = []
    t.boot()
    saved.forEach(e => t.api.join(e))
    return t
  }
  t.state = () => t.api.g.fallLoad(t.api.s)
  t.run = (n, every) => G.seconds(w, t.api, n, i => {
    const soldiers = G.tagged(w, 'dfl').length
    f.most = Math.max(f.most, soldiers)
    return every ? every(i) : true
  })
  t.open = () => { const x = t.state(); x.on = true; t.api.g.fallSave(t.api.s, x) }
  t.treason = () => { w.data.dune_betrayal = JSON.stringify({ atreides: { stage: 'done' } }) }
  // the battle and the clearing, to the last block
  t.end = () => { t.run(2200, () => !!t.state().run); t.run(120, () => t.state().clean.length > 0) }
  return t.boot()
}
const inBattle = p => String(p.level.dimension) == DIM
function clean(t, label) {
  const x = t.state()
  assert.strictEqual(x.run, null, label + ': no battle left')
  assert.strictEqual(x.clean.length, 0, label + ': nothing left to clear')
  assert.strictEqual(t.f.left(), 0, label + ': no block left')
  assert.strictEqual(t.f.forced.size, 0, label + ': no chunk held')
  assert.strictEqual(G.tagged(t.w, 'dfl').length, 0, label + ': no soldier left')
  assert.strictEqual(t.api.g.fallLive(), 0, label)
  assert.strictEqual(t.api.g.fallBusy(), false, label)
  t.people.forEach(p => assert.ok(!inBattle(p), label + ': ' + p.username + ' is still there'))
  assert.strictEqual(t.f.outside, 0, label + ': a block outside the field')
  assert.deepStrictEqual(t.w.bad, [], label)
}

// ---------- the scenarios ----------
const scenarios = {
  'closed until an operator opens it': () => {
    const t = world(['ana'])
    t.treason()
    assert.strictEqual(t.api.g.fallStart(t.api.s, t.people[0], 'a'), false)
    t.run(10)
    assert.strictEqual(t.state().run, null)
    assert.strictEqual(t.f.forced.size, 0)
    assert.deepStrictEqual(t.w.bad, [])
  },
  'the chapters open one after the other': () => {
    const t = world(['ana'])
    const p = t.people[0], g = () => t.api.g
    t.open()
    assert.strictEqual(g().fallStart(t.api.s, p, 'a'), false, 'no treason, no fall')
    t.treason()
    assert.strictEqual(g().fallStart(t.api.s, p, 'c'), false)
    assert.strictEqual(g().fallStart(t.api.s, p, 'b'), false)
    assert.strictEqual(g().fallStart(t.api.s, p, 'a'), true)
    assert.strictEqual(g().fallStart(t.api.s, p, 'a'), false, 'one at a time')
  },
  'the fall, the bombing and the retaking, solo': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    for (const ch of ['a', 'c', 'b']) {
      p.items = { 'minecraft:bread': 9, 'dune:crysknife': 1 }
      assert.strictEqual(t.api.g.fallStart(t.api.s, p, ch), true, ch)
      t.run(2)
      t.api.g.fallJoin(t.api.s, p)
      assert.ok(inBattle(p), 'joined')
      t.run(200)
      assert.ok(G.tagged(t.w, 'dfl_ours').length > 0 && G.tagged(t.w, 'dfl_theirs').length > 0, ch + ': soldiers of both sides')
      assert.ok(t.f.left() > 0, 'the field is there')
      t.end()
      clean(t, ch)
      assert.strictEqual(p.x, 1000, ch + ': back where they were')
      assert.strictEqual(p.items['dune:crysknife'], 1, 'the bag is untouched')
      assert.ok(t.state()[ch == 'b' ? 'c' : ch] !== null, ch + ' is recorded')
    }
    assert.ok(t.f.most > 0 && t.f.most <= t.api.g.fallAt(t.api.g.FALL_REAL, 1), 'soldiers: ' + t.f.most)
    const names = t.f.placed.map(n => n.split('@')[0])
    for (const n of ['spaceport', 'crusher', 'sietch_tabr', 'imperial_flagship']) assert.strictEqual(names.filter(o => o == n).length, 1, n)
  },
  'a restart in the middle': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    t.api.g.fallStart(t.api.s, p, 'a')
    t.run(2)
    t.api.g.fallJoin(t.api.s, p)
    t.run(780)
    const before = t.state().run.b.t, placed = t.f.placed.length
    const old = G.tagged(t.w, 'dfl')
    assert.ok(old.length > 0)
    t.restart()
    t.api.fire('PlayerEvents.loggedIn', { player: p, server: t.api.s })
    t.run(30)
    assert.ok(t.state().run.b.t >= before + 20, 'the battle goes on from where it was')
    assert.strictEqual(t.f.placed.length, placed, 'nothing placed twice')
    assert.ok(G.tagged(t.w, 'dfl').length <= t.api.g.fallAt(t.api.g.FALL_REAL, 1), 'the soldiers of before the restart are gone')
    assert.strictEqual(old.filter(e => t.w.entities.includes(e)).length, 0, 'none of the old ones stays')
    t.end()
    clean(t, 'restart')
  },
  'a restart in the middle of the clearing': () => {
    const t = world(['ana'])
    t.open()
    t.api.g.fallStart(t.api.s, t.people[0], 'a', true)
    t.run(10)
    t.api.g.fallStop(t.api.s)
    assert.ok(t.state().clean.length > 3)
    t.run(1)
    t.restart()
    t.run(120, () => t.state().clean.length > 0)
    clean(t, 'clearing')
  },
  'gone, left alone, given up': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    t.api.g.fallStart(t.api.s, p, 'a')
    t.run(2)
    t.api.g.fallJoin(t.api.s, p)
    t.run(40)
    t.w.players.length = 0
    t.run(30)
    const b = t.state().run.b, time = b.t
    t.run(30)
    assert.strictEqual(t.state().run.b.t, time, 'the figures wait for someone')
    assert.strictEqual(G.tagged(t.w, 'dfl').length, 0)
    t.run(700, () => !!t.state().run)
    t.run(120, () => t.state().clean.length > 0)
    assert.strictEqual(t.f.left(), 0)
    assert.ok(!t.state().done && !t.state().lost, 'given up: neither won nor lost')
    t.w.players.push(p)
    t.api.fire('PlayerEvents.loggedIn', { player: p, server: t.api.s })
    t.run(5)
    assert.ok(!inBattle(p) && p.x == 1000, 'sent back at their next coming')
    clean(t, 'given up')
  },
  'a player who logs in there with no battle': () => {
    const t = world(['ana'])
    const p = t.people[0]
    p.level = { dimension: dimOf(DIM) }
    t.api.fire('PlayerEvents.loggedIn', { player: p, server: t.api.s })
    t.run(5)
    assert.deepStrictEqual(t.f.sent, [['ana', 'arrakis']])
  },
  'two players, orders, death and leaving': () => {
    const t = world(['ana', 'bo'])
    const [p, q] = t.people
    t.open()
    t.treason()
    t.api.g.fallStart(t.api.s, p, 'a')
    t.run(2)
    t.api.g.fallJoin(t.api.s, p)
    t.api.g.fallJoin(t.api.s, q)
    t.run(20)
    t.api.g.fallCard(t.api.s, p)
    const id = t.state().run.b.companies.find(c => c.n > 0).id
    t.api.g.fallCommand(t.api.s, p, id, 'follow', 1)
    assert.strictEqual(t.state().run.b.companies.find(c => c.id == id).owner, 'id-ana')
    t.run(10)
    assert.ok(G.tagged(t.w, 'dfl_follow').length > 0, 'the company walks with its player')
    t.api.g.fallCommand(t.api.s, p, id, 'hold', 0)
    t.run(3)
    assert.strictEqual(G.tagged(t.w, 'dfl_follow').length, 0, 'told to hold, nobody still follows')
    t.api.g.fallCommand(t.api.s, p, id, 'follow', 1)
    t.run(10)
    assert.ok(G.tagged(t.w, 'dfl_follow').length > 0, 'and again')
    p.items = { 'dune:crysknife': 1 }
    p.x = 40
    p.hp = 0
    let refused = false
    t.api.fire('EntityEvents.death', { entity: p, server: t.api.s, source: { player: null }, cancel: () => { refused = true } })
    assert.ok(refused && p.hp == 20 && p.x == 0.5 && inBattle(p), 'wakes at the depot')
    assert.deepStrictEqual(p.items, { 'dune:crysknife': 1 })
    t.api.g.fallLeave(t.api.s, p)
    assert.ok(!inBattle(p) && p.x == 1000)
    assert.strictEqual(t.state().run.b.companies.find(c => c.id == id).order, 'hold', 'its orders are dropped')
    t.run(30)
    assert.strictEqual(G.tagged(t.w, 'dfl_follow').length, 0, 'nobody follows who left')
    assert.ok(!inBattle(p) && inBattle(q))
    t.end()
    clean(t, 'two')
    assert.deepStrictEqual(t.f.gifts.map(g => g[0]), ['bo'], 'only who stayed is paid')
  },
  'paid once by chapter': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    for (let round = 0; round < 2; round++) {
      assert.strictEqual(t.api.g.fallStart(t.api.s, p, 'a', round == 1), true)
      t.run(2)
      t.api.g.fallJoin(t.api.s, p)
      t.end()
    }
    assert.strictEqual(t.f.gifts.length, 1)
    // what the play log reads
    const x = t.state(), keys = Object.keys(x.done)
    assert.ok(!x.lost && keys.every(k => /^arrakeen\|(poor|fair|good)_end$/.test(k)), 'the end is noted: ' + keys)
    assert.strictEqual(Math.max.apply(null, keys.map(k => x.done[k])), 2, 'each end is a new one')
    const y = {}
    t.api.g.fallOutcome(y, 'b', 2, true)
    t.api.g.fallOutcome(y, 'b', 0, false)
    assert.strictEqual(JSON.stringify(y), '{"ends":2,"done":{"retaking":1},"lost":{"retaking":2}}')
  },
  'supplies and crates': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    p.items = { water: 30, 'minecraft:bread': 300, 'dune:muster_mercenary': 2 }
    t.api.g.fallSupply(t.api.s, p)
    assert.strictEqual(p.items.water, 0)
    assert.strictEqual(p.items['minecraft:bread'], 100, 'the stores hold 200')
    assert.strictEqual(t.state().raised, 6)
    t.api.g.fallStart(t.api.s, p, 'a')
    assert.strictEqual(t.state().run.b.depot.bread, 320)
    assert.strictEqual(t.state().raised, 0)
    assert.strictEqual(t.state().run.b.raised, 6, 'the men raised are counted, never NaN')
    t.run(2)
    t.api.g.fallJoin(t.api.s, p)
    Object.assign(p, { x: 0, z: -60 })
    t.run(2)
    assert.ok(t.api.g.fallMem.carry['id-ana'], 'a crate is picked up')
    const stock = () => t.state().run.b.sectors.reduce((n, c) => n + c.stock.water + c.stock.bread + c.stock.powder + c.stock.sheet, 0), had = stock()
    Object.assign(p, { x: 0, z: -34 })
    t.run(1)
    assert.ok(stock() > had, 'and set down at a post')
    assert.ok(!t.api.g.fallMem.carry['id-ana'])
  },
  'a battle saved by 0.1.0 with men raised is read again': () => {
    const t = world(['ana'])
    const p = t.people[0]
    t.open()
    t.treason()
    p.items = { 'dune:muster_mercenary': 2 }
    t.api.g.fallSupply(t.api.s, p)
    t.api.g.fallStart(t.api.s, p, 'a')
    const raw = JSON.stringify(t.state()), broken = raw.replace('"raised":6', '"raised":NaN')
    assert.notStrictEqual(broken, raw)
    t.api.s.persistentData.putString('dune_fall', broken)
    assert.strictEqual(t.state().run.b.raised, 0)
    assert.strictEqual(JSON.stringify(t.state()), raw.replace('"raised":6', '"raised":0'), 'nothing else is lost')
    t.run(2)
  },
  'the field is not to be dug or built': () => {
    const t = world(['ana'])
    const p = t.people[0]
    const stopped = (name, e) => { let no = false; t.api.fire(name, Object.assign(e, { cancel: () => { no = true } })); return no }
    const here = { dimension: dimOf(DIM) }, home = { dimension: dimOf(HOME) }
    assert.ok(stopped('BlockEvents.broken', { level: here, player: p }))
    assert.ok(!stopped('BlockEvents.broken', { level: home, player: p }), 'the base is never touched')
    assert.ok(stopped('BlockEvents.placed', { level: here, entity: p }))
    assert.ok(!stopped('BlockEvents.placed', { level: home, entity: p }))
    assert.ok(stopped('BlockEvents.rightClicked', { level: here, player: p, block: { id: 'minecraft:barrel' } }))
    assert.ok(stopped('LevelEvents.beforeExplosion', { level: here }))
    assert.ok(!stopped('LevelEvents.beforeExplosion', { level: home }))
  },
  'the commands, and who may use them': () => {
    const t = world(['ana'])
    const node = name => ({ name, kids: [], op: false, then(c) { this.kids.push(c); return this }, executes(fn) { this.act = fn; return this }, requires(fn) { this.op = fn; return this } })
    let root = null
    t.api.fire('ServerEvents.commandRegistry', { commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => null, getResult: () => 1 } }, register: c => { root = c } })
    const open = { hasPermission: () => false }, need = root.kids.filter(k => k.op && !k.op(open)).map(k => k.name).sort()
    assert.deepStrictEqual(need, ['clean', 'off', 'on', 'test'])
    const run = (...words) => {
      const n = words.reduce((at, word) => at.kids.find(k => k.name == word) || at.kids.find(k => k.name == 'company'), root)
      n.act({ source: { player: t.people[0] } })
      t.run(1)
    }
    run('on')
    assert.strictEqual(t.state().on, true)
    run('test', 'b')
    assert.strictEqual(t.state().run.ch, 'b')
    run('join')
    t.run(10)
    assert.strictEqual(t.f.at(0, 66, -79), 1, 'the Wall is whole at the start')
    for (let i = 0; i < 8; i++) run('test', 'skip')
    assert.strictEqual(t.f.at(0, 66, -79), 0, 'skipping past the breach opens the Wall')
    run('order', 'company', 'hold', '0')
    run('thumper')
    run('clean')
    t.run(120, () => t.state().clean.length > 0)
    run('test', 'reset')
    run('off')
    clean(t, 'commands')
  }
}

const passes = () => Object.keys(scenarios).filter(name => {
  try { scenarios[name](); return false } catch (err) {
    if (!defect) console.error(name + ': ' + (err.stack || err.message).split('\n').slice(0, 6).join('\n'))
    return true
  }
})
const failed = passes()
assert.strictEqual(failed.length, 0, failed.length + ' scenario(s) failed')

const DEFECTS = [
  ['open by default', "return Object.assign({ on: false,", "return Object.assign({ on: true,"],
  ['no order between chapters', "  if (ch == 'c') return x.a !== null\n", "  if (ch == 'c') return true\n"],
  ['the clearing forgets the chunks', "  fallSweep(s)\n  fallForce(s, false)\n}", "  fallSweep(s)\n}"],
  ['a box is not noted', "  fallNote(s, x, [px, y, pz, px + size[0] - 1, y + size[1] - 1, pz + size[2] - 1])\n", ""],
  ['the Wall is not noted', "  fallNote(s, x, [-80, FALL_Y, FALL_WALL.z, 79, FALL_Y + FALL_WALL.high, FALL_WALL.z + FALL_WALL.deep])\n", ""],
  ['structures placed again after a restart', "run.built.indexOf(j[1] + j[2]) < 0)[0]", "!fallMem.posts['built' + j[1] + j[2]])[0]\n  if (next) fallMem.posts['built' + next[1] + next[2]] = 1"],
  ['soldiers of before the restart kept', "if (tags.contains(FALL_SESSION) != true) { en.discard(); return }", ""],
  ['no limit of soldiers', "share = total > limit - taken ? (limit - taken) / total : 1", "share = 1"],
  ['the followers are not seen', "followers.forEach(w => w.need = Math.min(w.n, mine))", "followers.forEach(w => w.need = 0)"],
  ['former followers left in no group', "all = fallRejoin(b, fallScan(s))", "all = fallScan(s)"],
  ['a skip that shows nothing', "fallEvents(s, x, fallSecond(x.run.b))", "fallSecond(x.run.b)"],
  ['the battle runs with nobody', "  if (!here.length) {\n    fallLeft(b)", "  if (false) {\n    fallLeft(b)"],
  ['nobody sent back after a restart or an end', "      else fallBack(s, p, x)\n    } else", "    } else"],
  ['death not refused', "    fallDepot(e.server, en)\n", "    return\n"],
  ['the end is not noted', "  fallOutcome(x, ch, tier, b.result == 'won')\n", ""],
  ['paid again', "if (x.paid[key] || (ch == 'b' && b.result != 'won')) return", "if (ch == 'b' && b.result != 'won') return"],
  ['orders kept after leaving', "    fallLeft(x.run.b, frontId(p))\n", ""],
  ['the base can be dug', "BlockEvents.broken(e => { if (String(e.level.dimension) == FALL_DIM && ", "BlockEvents.broken(e => { if ("],
  ['op command open to all', "root.then(C.literal('clean').requires(op)", "root.then(C.literal('clean')"],
  ['a broken save is not mended', ".replace(/:NaN\\b/g, ':0')", ''],
  ['crates not taken from the stores', "  x.stock = {}\n  x.raised = 0\n", "  x.raised = 0\n  x.stock = {}\n  b.depot.bread = 120\n"],
  ['TO given to TR', "const fallSide = i => TR('battle.sector.'", "const fallSide = i => TO('battle.sector.'"]
]
// a defect that no longer fits the script would make every scenario fail, and count as caught
const script = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_fall.js'), 'utf8').replace(/\r/g, '')
assert.deepStrictEqual(DEFECTS.filter(d => script.split(d[1]).length != 2).map(d => d[0]), [], 'defects that no longer fit the script')
const missed = DEFECTS.filter(d => {
  defect = d
  const out = passes().length == 0
  defect = null
  return out
}).map(d => d[0])
assert.deepStrictEqual(missed, [], 'defects not caught')
console.log(`ok: ${Object.keys(scenarios).length} scenarios of the great battles, ${DEFECTS.length}/${DEFECTS.length} defects caught`)
