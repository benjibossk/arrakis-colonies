// Excavations: the rules (dune_dig_engine.js), then a whole dig played against a fake world (dune_dig.js).
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const plain = x => JSON.parse(JSON.stringify(x))
const engine = read('server_scripts/dune_dig_engine.js')
const api = `;this.api = { DIGS, DIG_STEPS, digNew, digLayout, digUnique, digEven, digProbe, digStroke, digPickPiece, digComplete,
  digGoods, digJoin, digDecide, digReward, digOver, digClock, digReach, digMarks, digSolve, digLabel, digParseSquare }`
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(engine + api, ctx)
const A = ctx.api

let seed = 1
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const sheet = A.DIGS.zensunni_camp
assert.strictEqual(sheet.side * sheet.cell, 24, '24 x 24')
assert.strictEqual(sheet.layers * 3, 9, '9 deep')

// ---------- layouts ----------
const seen = new Set()
for (let i = 0; i < 500; i++) {
  const l = plain(A.digLayout(sheet, rnd))
  assert.strictEqual(l.pieces.length, 9)
  assert.strictEqual(new Set(l.pieces.map(p => p.col + ',' + p.row)).size, 9, 'one square per find')
  sheet.objects.forEach(o => {
    const t = l.pieces.filter(p => p.obj == o)
    assert(t.length == 3 && new Set(t.map(p => p.layer)).size == 1 && A.digEven(t[0], t[1], t[2]), o)
  })
  assert.strictEqual(new Set(l.pieces.map(p => p.layer)).size, 2, 'two objects share a layer')
  assert(A.digUnique(l.pieces), 'a single way to read the lines')
  assert.strictEqual(l.budget, l.pieces.reduce((s, p) => s + p.layer, 0) + sheet.slack)
  assert.deepStrictEqual(l.pieces.map(p => p.n), [1, 2, 3, 4, 5, 6, 7, 8, 9])
  seen.add(JSON.stringify(l.pieces))
}
assert.strictEqual(seen.size, 500, 'never the same twice')

// ---------- the brush ----------
const run = A.digNew('zensunni_camp', 4, rnd)
run.phase = 'dig'
run.graves = [{ col: 0, row: 0 }]
let budget = run.budget
assert.strictEqual(A.digStroke(sheet, run, 0, 0, false).result, 'prop')
assert.strictEqual(A.digStroke(sheet, run, 0, 0, true).result, 'open')
assert.strictEqual(A.digStroke(sheet, run, 0, 0, true).result, 'air', 'no neighbour open yet')
assert.strictEqual(A.digStroke(sheet, run, 1, 0, true).result, 'open')
assert.strictEqual(A.digStroke(sheet, run, 0, 0, true).result, 'open')
assert.strictEqual(A.digStroke(sheet, run, 0, 0, true).result, 'bones')
assert.strictEqual(run.budget, budget - 3, 'refusals and warnings cost nothing')
const grave = A.digStroke(sheet, run, 0, 0, true)
assert(grave.result == 'open' && grave.grave)
assert.strictEqual(A.digStroke(sheet, run, 0, 0, true).result, 'bottom')
const probe = A.digProbe(run, 3, 3)
assert(probe.result == 'ok' && probe.near.length == 3 && run.probes == sheet.probes - 1)
run.probes = 0
assert.strictEqual(A.digProbe(run, 3, 3).result, 'none')
run.budget = 0
assert.strictEqual(A.digStroke(sheet, run, 4, 4, true).result, 'spent')
assert(A.digOver(run))

// every piece can be reached within the budget, whatever the layout: open the neighbour, then go down
for (let i = 0; i < 100; i++) {
  const r = A.digNew('zensunni_camp', 1, rnd)
  r.phase = 'dig'
  r.graves = []
  r.pieces.forEach(p => {
    for (let l = 1; l <= p.layer; l++) {
      if ((r.open[A.digLabel(p.col, p.row)] || 0) >= l) continue
      let s = A.digStroke(sheet, r, p.col, p.row, true)
      if (s.result == 'air') {
        assert.strictEqual(A.digStroke(sheet, r, p.col ? p.col - 1 : 1, p.row, true).result, 'open')
        s = A.digStroke(sheet, r, p.col, p.row, true)
      }
      assert.strictEqual(s.result, 'open', i + ': ' + JSON.stringify(p))
    }
  })
  assert.strictEqual(plain(r.pieces).filter(p => p.found).length, 9)
}

// ---------- restoring and deciding ----------
assert.deepStrictEqual(plain(A.digGoods(sheet, { n: 1 })).map(g => g[1]), [4, 2, 2])
assert.deepStrictEqual(plain(A.digGoods(sheet, { n: 8 })).map(g => g[1]), [21, 11, 11])
const marks = plain(A.digMarks(-420, 1310, rnd))
assert.deepStrictEqual(plain(A.digSolve(marks)), { x: -420, z: 1310 }, 'the two marks give one place')
assert(marks.east.x < -420 && marks.east.z == 1310 && marks.northWest.x - -420 == marks.northWest.z - 1310)

const clock = A.digNew('zensunni_camp', 1, rnd)
A.digClock(clock, 5, [])
A.digClock(clock, 60, ['a'])
assert.strictEqual(clock.cur.sec, 60, 'nobody at work, no time')
assert.deepStrictEqual(plain(A.digReach(clock, 'dig')).map(e => [e.step, e.sec]), [['find', 60], ['probe', 0]])
A.digReach(clock, 'end')
assert.strictEqual(clock.log.length, 5)
assert.strictEqual(A.DIG_STEPS.reduce((s, x) => s + x[1], 0), 80, 'explorer 60 and builder 20')

// ---------- a whole dig against a fake world ----------
function world() {
  const blocks = new Map(), store = {}, said = [], commands = [], handlers = {}, templates = []
  let natural = 'minecraft:sand'
  const key = (x, y, z) => x + ',' + y + ',' + z
  const idAt = (x, y, z) => blocks.get(key(x, y, z)) || (y <= 70 ? natural : 'minecraft:air')
  const lvl = {
    dimension: 'dune:arrakis',
    getChunkSource: () => ({ getChunkNow: () => 1, randomState: () => 0, getGenerator: () => ({ getBaseHeight: () => 71 }) }),
    getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getHeight: (t, x, z) => 71,
    getBlock: (x, y, z) => ({ id: idAt(x, y, z) }),
    setBlock: (pos, state) => blocks.set(key(pos.x, pos.y, pos.z), state.id)
  }
  const server = {
    tickCount: 0, players: [],
    persistentData: {
      getString: k => store[k] || '', putString: (k, v) => { store[k] = v }, getInt: k => store[k] || 0
    },
    getLevel: () => lvl,
    getStructureManager: () => ({ getOrCreate: id => ({ fillFromWorld: () => templates.push(id) }), save: () => {} }),
    runCommandSilent: c => commands.push(c), scheduleInTicks: (n, f) => f()
  }
  const sandbox = {
    Math, Object, JSON, console: { info: () => {} },
    ServerEvents: { tick: f => { handlers.tick = f }, recipes: () => {}, commandRegistry: () => {} },
    BlockEvents: { rightClicked: f => { handlers.click = f } },
    PlayerEvents: { loggedIn: f => { handlers.login = f } },
    TR: k => ({ key: k, color: () => ({ key: k }) }),
    Text: { of: t => ({ append: () => ({ color: () => ({ key: t }) }) }), translate: k => k },
    Item: { of: (id, n) => ({ id: id, n: n || 1, getItem: () => ({ getDescriptionId: () => id }) }) },
    Block: { getBlock: id => ({ defaultBlockState: () => ({ id: id }) }) },
    $Pos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    $Hauteur: { WORLD_SURFACE_WG: 0, MOTION_BLOCKING_NO_LEAVES: 1 },
    greenStage: () => 0, greenFree: () => true, deepSites: () => [],
    deepNatural: id => id == 'minecraft:sand' || id == 'minecraft:air',
    frontPlayerCount: () => 2, stormWarn: () => { store.storms = (store.storms || 0) + 1 }, STORM_WARN: 1200,
    soundAt: (l, x, y, z, id, source) => assert(['block', 'player', 'neutral', 'ambient', 'hostile', 'weather', 'master', 'music', 'record', 'voice'].includes(source), 'no such sound source: ' + source), dvTellraw: () => {}, dvButton: () => ({}),
    dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { p.items[id] -= n },
    addRep: (p, n, why, f) => { p.rep[f] = (p.rep[f] || 0) + n },
    routesPay: (p, n) => { p.items['dune:solari'] = (p.items['dune:solari'] || 0) + n },
    planGift: p => { sandbox.plans++; return true }, eraDeed: (s, id) => sandbox.deeds.push(id), plans: 0, deeds: [],
    playerNamed: (s, name) => s.players.find(p => p.username == name) || null
  }
  const c = vm.createContext(sandbox)
  const load = () => vm.runInContext((engine + read('server_scripts/dune_dig.js'))
    .replace(/^(const|let) /gm, 'var '), c)
  load()
  const player = name => {
    const p = {
      username: name, level: lvl, x: 0, y: 72, z: 0, items: {}, rep: {}, crouch: false, server: server,
      give: i => { p.items[i.id] = (p.items[i.id] || 0) + i.n }, tell: t => said.push(t.key), isCrouching: () => p.crouch,
      getCooldowns: () => ({ isOnCooldown: () => false }), addItemCooldown: () => {}
    }
    return p
  }
  const tick = n => { for (let i = 0; i < (n || 1); i++) { server.tickCount++; handlers.tick({ server: server }) } }
  const click = (p, held, block) => handlers.click({
    player: p, server: server, hand: 'MAIN_HAND', item: { id: held, item: held }, block: block, cancel: () => {}
  })
  const state = () => JSON.parse(store.dune_dig)
  return { c, lvl, server, blocks, store, said, templates, player, tick, click, state, idAt, load, key, natural: v => { natural = v } }
}

// plays up to the choice, with a restart, a covered square and a crater on the way
function play(choose) {
  const w = world(), p = w.player('ana'), c = w.c
  w.server.players.push(p)
  c.digStart(w.server, p)
  w.tick(20)
  let d = w.state()
  assert.strictEqual(d.run.phase, 'clue')
  const site = d.site
  assert(Math.hypot(site.x, site.z) >= 199 && Math.hypot(site.x, site.z) <= 351, 'clue distance')
  assert.strictEqual(w.blocks.size, 0, 'nothing written before somebody arrives')
  p.x = site.x
  p.z = site.z
  w.tick(20 + 40)
  d = w.state()
  assert.strictEqual(d.run.phase, 'dig')
  assert.strictEqual(w.templates.length, 1, 'the ground is saved first')
  assert.strictEqual(p.items['minecraft:brush'], 1)
  const base = d.site.base
  const at = (col, row, y) => ({ id: w.idAt(site.x - 12 + col * 3 + 1, y === undefined ? base : y, site.z - 12 + row * 3 + 1),
    x: site.x - 12 + col * 3 + 1, y: y === undefined ? base : y, z: site.z - 12 + row * 3 + 1 })
  const fence = (col, row) => w.blocks.set(w.key(site.x - 12 + col * 3, base + 1, site.z - 12 + row * 3), 'minecraft:oak_fence')
  assert.strictEqual(at(0, 0).id, 'minecraft:sandstone')
  // no graves here: where they fall is random, and the engine tests above cover them
  d.run.graves = []
  vm.runInContext('digData.run.graves = []', c)
  const budget = d.run.budget
  w.click(p, 'minecraft:brush', at(0, 0))
  assert.strictEqual(w.state().run.budget, budget, 'no prop, no opening')

  // a piece under a block a player laid, and a crater above another one: both are still found
  // lost goods come back, but the command is no mine of wood
  for (let i = 0; i < 10; i++) { p.items['minecraft:brush'] = 0; c.digRecover(w.server, p) }
  assert.strictEqual(p.items['minecraft:brush'], 1, 'always a brush')
  assert.strictEqual(p.items['minecraft:scaffolding'], 32 * 4, 'the first set and three more')
  const pieces = d.run.pieces
  const covered = pieces[0]
  w.blocks.set(w.key(site.x - 12 + covered.col * 3 + 1, base + 1, site.z - 12 + covered.row * 3 + 1), 'minecraft:obsidian')
  const crater = pieces[1]
  for (let y = base; y > base - 4; y--) w.blocks.set(w.key(site.x - 12 + crater.col * 3 + 1, y, site.z - 12 + crater.row * 3 + 1), 'minecraft:air')

  pieces.forEach((q, i) => {
    if (w.state().run.phase != 'dig') return
    fence(q.col, q.row)
    for (let l = 1; l <= q.layer; l++) {
      if ((w.state().run.open[c.digLabel(q.col, q.row)] || 0) >= l) continue
      const brush = () => {
        const y = i == 0 ? base + 1 : i == 1 ? base - 4 : base - 3 * (l - 1)
        w.click(p, 'minecraft:brush', at(q.col, q.row, y))
      }
      brush()
      if ((w.state().run.open[c.digLabel(q.col, q.row)] || 0) < l) {
        const side = q.col ? q.col - 1 : 1
        if (l == 2) { fence(side, q.row); w.click(p, 'minecraft:brush', at(side, q.row)) }
        brush()                                                  // after the draught, or the second touch of a grave
        if ((w.state().run.open[c.digLabel(q.col, q.row)] || 0) < l) brush()
      }
      assert.strictEqual(w.state().run.open[c.digLabel(q.col, q.row)], l, 'opened ' + i + ' ' + l)
    }
    // restart in the middle of the dig
    if (i == 3) w.load()
  })
  d = w.state()
  assert.strictEqual(d.run.pieces.filter(q => q.found).length, 9)
  assert.strictEqual(d.run.phase, 'room')
  assert.strictEqual(w.store.storms, 1, 'the storm is announced')
  assert.strictEqual(w.idAt(site.x - 12 + covered.col * 3 + 1, base + 1, site.z - 12 + covered.row * 3 + 1), 'minecraft:obsidian', 'player blocks stay')
  assert.strictEqual(p.items['dune:relic'], 9)

  c.digRoom(w.server, p, 'stores')
  assert.strictEqual(w.state().run.phase, 'restore')
  const cauldron = { id: 'minecraft:water_cauldron', properties: { level: '3' }, set: () => {} }
  for (let i = 0; i < 9; i++) w.click(p, 'dune:relic', cauldron)
  d = w.state()
  assert(d.run.pieces.every(q => q.clean))
  // the bench
  c.digPick(w.server, p, 1)
  assert.strictEqual(w.state().run.pick.length, 0, 'not at a table')
  w.blocks.set(w.key(Math.floor(p.x) + 1, 72, Math.floor(p.z)), 'minecraft:smithing_table')
  const of = obj => d.run.pieces.filter(q => q.obj == obj).map(q => q.n)
  const lamp = of('lamp'), still = of('still')
  ;[lamp[0], lamp[1], still[0]].forEach(n => c.digPick(w.server, p, n))
  assert.deepStrictEqual(w.state().run.objects, {}, 'a wrong join loses nothing')
  ;['minecraft:paper', 'create:iron_sheet', 'minecraft:glass'].forEach(id => { delete p.items[id] })
  lamp.forEach(n => c.digPick(w.server, p, n))
  assert.deepStrictEqual(w.state().run.objects, {}, 'no materials, no join')
  Object.assign(p.items, { 'minecraft:paper': 64, 'create:iron_sheet': 64, 'minecraft:glass': 64 })
  lamp.forEach(n => c.digPick(w.server, p, n))
  d = w.state()
  assert.deepStrictEqual(Object.keys(d.run.objects), ['lamp'])
  assert.strictEqual(p.items['minecraft:paper'], 64 - 7, 'two players: 4 x 1.6 rounded up')
  assert.strictEqual(p.items['dune:display_case'], 1)
  choose(w, p, d)
  d = w.state()
  assert.strictEqual(d.run.phase, 'done')
  assert.deepStrictEqual(Array.from(c.deeds), ['dig'])
  const history = JSON.parse(w.store.dune_dig_history)
  assert.deepStrictEqual(history[0].log.map(e => e.step), ['find', 'probe', 'dig', 'restore', 'choose'])
  assert.strictEqual(c.digTimes(w.server, p), true)
  // paid once
  const rep = JSON.stringify(p.rep)
  c.digChoose(w.server, p, 'give'); c.digChoose(w.server, p, 'sell')
  assert.strictEqual(JSON.stringify(p.rep), rep)
  c.digStart(w.server, p)
  assert.strictEqual(w.state().run.phase, 'done', 'a worked camp stays worked')
  return { w, p }
}

const gave = play((w, p) => w.c.digChoose(w.server, p, 'give'))
assert.strictEqual(gave.p.rep.fremen, 9, 'trust of the Fremen: one object restored')
assert(gave.w.said.includes('dig.zensunni_camp.lead'), 'giving back leads to another site')
assert.strictEqual(gave.w.c.plans, 0)

const shown = play((w, p, d) => {
  w.click(p, 'dune:relic', { id: 'dune:display_case' })
  w.c.digAnswer(w.server, p, d.run.objects.lamp)
})
assert.strictEqual(shown.w.c.plans, 1, 'a right answer brings a plan fragment')
assert(shown.p.rep.bene_gesserit > 0)

const sold = play((w, p) => w.c.digChoose(w.server, p, 'sell'))
assert(sold.p.rep.fremen < 0 && sold.p.rep.smugglers > 0)
assert(sold.p.items['dune:solari'] >= Math.round(160 * 1.6))
const smugglers = sold.p.rep.smugglers
sold.w.c.digStorm(sold.w.server)
assert.strictEqual(sold.p.rep.smugglers, smugglers - 5, 'the fake surfaces with the next great storm')
sold.w.c.digStorm(sold.w.server)
assert.strictEqual(sold.p.rep.smugglers, smugglers - 5, 'once')

// somebody away is paid when they come back
const away = world(), bob = away.player('bob')
away.c.digPay(away.server, ['bob'], { rep: { fremen: 4 }, solari: 10 }, 'dig_give')
away.server.players.push(bob)
away.c.digCollect(away.server, bob)
assert(bob.rep.fremen == 4 && bob.items['dune:solari'] == 10)

// a camp on built ground is not written: another one is looked for
const built = world(), eve = built.player('eve')
built.server.players.push(eve)
built.c.digStart(built.server, eve)
built.tick(20)
built.natural('minecraft:oak_planks')
eve.x = built.state().site.x
eve.z = built.state().site.z
built.tick(20)
assert.strictEqual(built.blocks.size, 0)
assert(built.said.includes('dig.moved'))

// ---------- texts ----------
const en = JSON.parse(read('assets/dune/lang/en_us.json'))
const source = read('server_scripts/dune_dig.js')
const keys = new Set()
;(source.match(/'dig\.[a-z_.]+[a-z]'/g) || []).forEach(k => keys.add(k.slice(1, -1)))
;['name', 'intro', 'clue', 'open', 'lead'].concat(sheet.objects).forEach(k => keys.add('dig.zensunni_camp.' + k))
sheet.rooms.forEach(r => keys.add('dig.room.' + r).add('dig.room.done.' + r))
;['give', 'show', 'sell'].forEach(x => keys.add('dig.done.' + x))
A.DIG_STEPS.forEach(s => keys.add('dig.step.' + s[0]))
;['run', 'done'].forEach(x => keys.add('dig.time.' + x))
keys.delete('dig.done')
keys.forEach(k => assert(en['dune.' + k], 'missing text ' + k))

console.log('test_dig: ok')
