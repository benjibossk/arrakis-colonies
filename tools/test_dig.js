// Excavations: the rules (dune_dig_engine.js, dune_dig_more.js), then whole digs played against a fake world
// (dune_dig.js, dune_dig_fields.js) that holds the real structures.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
// Rhino gives [null, null, ...] for Array.from({ length }, fn) where Node gives the values: forbidden in the pack's scripts
for (const d of ['server_scripts', 'startup_scripts', 'client_scripts']) for (const f of fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)) : [])
  if (f.endsWith('.js')) assert(!/Array\.from\(\s*\{/.test(read(d + '/' + f)), d + '/' + f + ': Array.from({ length }) does not work under Rhino')
// vanilla keeps a chest's loot table after "data remove ... LootTable": emptyChest (dune_dig_fields.js) is used instead
for (const f of fs.readdirSync(path.join(root, 'server_scripts')))
  if (f.endsWith('.js')) assert(!/`data remove block .*LootTable`/.test(read('server_scripts/' + f)), f + ': data remove does not remove a loot table')
const plain = x => JSON.parse(JSON.stringify(x))
const structure = require('./structure_blocks.js')
const engine = read('server_scripts/dune_dig_engine.js') + '\n' + read('server_scripts/dune_dig_more.js')
const api = `;this.api = { DIGS, DIG_STEPS, digNew, digLayout, digUnique, digEven, digProbe, digStroke, digPickPiece, digComplete,
  digGoods, digJoin, digDecide, digReward, digOver, digClock, digReach, digMarks, digSolve, digLabel, digParseSquare,
  DIG_FIELDS, DFM_PUZZLES, DFM_SITES, DFM_BEDS, DFM_COLUMNS, DFM_TURNS, DFM_UNDER, dfmScore, dfmRead, dfmNext, dfmAgain, dfmNew }`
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
  const blocks = new Map(), store = {}, said = [], commands = [], handlers = {}, templates = [], saved = {}, things = new Set(), full = new Set()
  const on = name => f => { (handlers[name] = handlers[name] || []).push(f) }
  let claimed = () => false, loaded = () => true, relief = () => 0
  let natural = 'minecraft:sand'
  const key = (x, y, z) => x + ',' + y + ',' + z
  const idAt = (x, y, z) => blocks.get(key(x, y, z)) || (y <= 70 + relief(x, z) ? natural : 'minecraft:air')
  const lvl = {
    dimension: 'dune:arrakis',
    getChunkSource: () => ({ getChunkNow: (cx, cz) => loaded(cx, cz) ? { getBlockEntities: () => ({ forEach: f => things.forEach(k => {
      const [x, y, z] = k.split(',').map(Number)
      if (x >> 4 == cx && z >> 4 == cz) f({ getX: () => x, getY: () => y, getZ: () => z }, { isEmpty: () => !full.has(k) })
    }) }) } : null, randomState: () => 0, getGenerator: () => ({ getBaseHeight: () => 71 }) }),
    getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getHeight: (t, x, z) => 71 + relief(x, z),
    getBlock: (x, y, z) => ({ id: idAt(x, y, z) }),
    getBlockEntity: () => null,
    setBlock: (pos, state) => blocks.set(key(pos.x, pos.y, pos.z), state.id)
  }
  const server = {
    tickCount: 0, players: [],
    persistentData: {
      getString: k => store[k] || '', putString: (k, v) => { store[k] = v }, getInt: k => store[k] || 0
    },
    getLevel: () => lvl,
    getStructureManager: () => ({ getOrCreate: id => ({ fillFromWorld: (l, from, size) => {
      templates.push(id)
      saved[id] = { size: size, at: [] }
      for (let x = 0; x < size.x; x++) for (let y = 0; y < size.y; y++) for (let z = 0; z < size.z; z++) saved[id].at.push(idAt(from.x + x, from.y + y, from.z + z))
    } }), save: () => true }),
    runCommandSilent: c => {
      commands.push(c)
      let m = /place template (\S+) (-?\d+) (-?\d+) (-?\d+)/.exec(c)
      if (m) {
        const x0 = +m[2], y0 = +m[3], z0 = +m[4], t = saved[m[1]], st = t ? null : structure(m[1]), size = t ? [t.size.x, t.size.y, t.size.z] : st.size
        let i = 0
        for (let x = 0; x < size[0]; x++) for (let y = 0; y < size[1]; y++) for (let z = 0; z < size[2]; z++) {
          const b = t ? t.at[i++] : st.at(x, y, z)
          if (b) blocks.set(key(x0 + x, y0 + y, z0 + z), b)
        }
      }
      m = /run fill (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (-?\d+) (\S+)( replace minecraft:air)?/.exec(c)
      if (m) for (let x = +m[1]; x <= +m[4]; x++) for (let y = +m[2]; y <= +m[5]; y++) for (let z = +m[3]; z <= +m[6]; z++)
        if (!m[8] || idAt(x, y, z) == 'minecraft:air') blocks.set(key(x, y, z), m[7])
      m = /run tp (\S+) (\S+) (\S+) (\S+)/.exec(c)
      if (m) { const p = server.players.find(q => q.username == m[1]); p.x = +m[2]; p.y = +m[3]; p.z = +m[4] }
    }, scheduleInTicks: (n, f) => f()
  }
  const sandbox = {
    Math, Object, JSON, Array, console: { info: () => {}, error: () => {} },
    ServerEvents: { tick: on('tick'), recipes: () => {}, commandRegistry: () => {} },
    BlockEvents: { rightClicked: on('click'), broken: on('broken') },
    PlayerEvents: { loggedIn: on('login') },
    TR: k => ({ key: k, color: () => ({ key: k }) }),
    Text: { of: t => ({ append: () => ({ color: () => ({ key: t }) }) }), translate: k => k },
    Item: { of: (id, n) => ({ id: id, n: n || 1, getItem: () => ({ getDescriptionId: () => id }) }) },
    Block: { getBlock: id => ({ defaultBlockState: () => ({ id: id }) }) },
    $Pos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    $Hauteur: { WORLD_SURFACE_WG: 0, MOTION_BLOCKING_NO_LEAVES: 1 },
    greenStage: () => 0, greenFree: (l, x, z) => !claimed(x, z), deepSites: () => [],
    deepNatural: id => id == 'minecraft:sand' || id == 'minecraft:air',
    frontPlayerCount: () => 2, stormWarn: () => { store.storms = (store.storms || 0) + 1 }, STORM_WARN: 1200,
    soundAt: (l, x, y, z, id, source) => assert(['block', 'player', 'neutral', 'ambient', 'hostile', 'weather', 'master', 'music', 'record', 'voice'].includes(source), 'no such sound source: ' + source), dvTellraw: () => {}, dvButton: () => ({}),
    dvCount: (p, id) => p.items[id] || 0, dvTake: (p, id, n) => { p.items[id] -= n },
    addRep: (p, n, why, f) => { p.rep[f] = (p.rep[f] || 0) + n },
    routesPay: (p, n) => { p.items['dune:solari'] = (p.items['dune:solari'] || 0) + n },
    planGift: p => { sandbox.plans++; return true }, eraDeed: (s, id) => sandbox.deeds.push(id), plans: 0, deeds: [],
    playerNamed: (s, name) => s.players.find(p => p.username == name) || null
  }
  const c = vm.createContext(Object.assign(sandbox, require('./fake_ledger.js')))
  const load = () => vm.runInContext((engine + read('server_scripts/dune_dig.js') + '\n' + read('server_scripts/dune_dig_fields.js'))
    .replace(/^(const|let) /gm, 'var '), c)
  const start = () => { Object.keys(handlers).forEach(k => delete handlers[k]); load() }
  start()
  const player = name => {
    const p = {
      username: name, level: lvl, x: 0, y: 72, z: 0, items: {}, rep: {}, crouch: false, server: server,
      give: i => { p.items[i.id] = (p.items[i.id] || 0) + i.n }, tell: t => said.push(t.key), isCrouching: () => p.crouch,
      getCooldowns: () => ({ isOnCooldown: () => false }), addItemCooldown: () => {}
    }
    return p
  }
  const tick = n => { for (let i = 0; i < (n || 1); i++) { server.tickCount++; handlers.tick.forEach(f => f({ server: server })) } }
  const click = (p, held, block) => {
    let cancelled = false
    handlers.click.forEach(f => { if (!cancelled) f({
      player: p, server: server, hand: 'MAIN_HAND', item: { id: held, item: held }, block: block, cancel: () => { cancelled = true }
    }) })
    return cancelled
  }
  const state = () => JSON.parse(store.dune_dig)
  const hit = (p, block) => { let kept = false; handlers.broken.forEach(f => f({ player: p, server: server, block: block, cancel: () => { kept = true } })); return kept }
  return { c, lvl, server, blocks, store, said, commands, templates, things, full, player, tick, click, hit, state, idAt, load: start, key, natural: v => { natural = v },
    claim: f => { claimed = f }, load_: f => { loaded = f }, relief: f => { relief = f } }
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
  // somebody outside the team, at a table of their own far from the dig, neither joins nor touches the file
  const zed = w.player('zed')
  zed.x = p.x + 500; zed.z = p.z
  w.server.players.push(zed)
  w.blocks.set(w.key(Math.floor(zed.x) + 1, 72, Math.floor(zed.z)), 'minecraft:smithing_table')
  const file = JSON.stringify(w.state().run)
  ;[() => c.digPick(w.server, zed, 1), () => c.digClean(w.server, zed, cauldron), () => c.digBench(w.server, zed)].forEach((f, i) => {
    w.said.length = 0
    f()
    assert.deepStrictEqual(w.said, ['tr_dig.not_yours'], 'told so, door ' + i)
    assert.strictEqual(JSON.stringify(w.state().run), file, 'the file of others, door ' + i)
  })
  const kept = w.state().run.phase, live = c.digLoad(w.server), whole = live.run.objects
  live.run.objects = { lamp: 1 }
  w.said.length = 0
  c.digShow(w.server, zed)
  assert(w.said.join() == 'tr_dig.not_yours' && !live.asked, 'nor shows the piece')
  live.run.objects = whole
  live.run.phase = 'dig'; live.run.pieces[0].found = true
  c.digClose(w.server, zed)
  assert.strictEqual(c.digLoad(w.server).run.phase, 'dig', 'nor closes the dig')
  live.run.phase = kept
  w.server.players.splice(w.server.players.indexOf(zed), 1)
  // the team itself may work at a table far from the dig
  const home = p.x
  p.x += 500
  c.digPick(w.server, p, 1); c.digPick(w.server, p, 1)
  assert.deepStrictEqual(w.state().run.who.indexOf('zed'), -1)
  p.x = home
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
  // the ground of the camp comes back once everybody has left, and the next file names another site
  assert.strictEqual(w.state().old.length, 1)
  w.tick(200)
  assert.strictEqual(w.state().old.length, 1, 'not under the feet of a player')
  p.x += 200
  w.tick(200)
  assert.strictEqual(w.state().old.length, 0)
  for (let x = -13; x < 13; x++) for (let z = -13; z < 13; z++) for (let y = base - 9; y < base + 9; y++)
    assert.strictEqual(w.idAt(site.x + x, y, site.z + z), y <= 70 ? 'minecraft:sand' : 'minecraft:air', 'ground given back')
  c.digStart(w.server, p)
  assert.strictEqual(w.state().run.phase, 'seek')
  assert(A.DIG_FIELDS[w.state().run.site], 'a worked camp stays worked, another site opens')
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
const lookAround = w => { for (let i = 0; i < 30 && w.state().run.phase == 'clue'; i++) w.tick(20) }
lookAround(built)
assert.strictEqual(built.blocks.size, 0)
assert(built.said.includes('dig.moved'))

// a wall or a chest at the very place: the camp goes beside it at once, and the player does not walk for nothing
for (const spoil of ['wall', 'chest']) {
  const w = world(), p = w.player('eve')
  w.server.players.push(p)
  w.c.digStart(w.server, p)
  w.tick(20)
  const asked = w.state().site
  p.x = asked.x
  p.z = asked.z
  // one column, between the places that used to be looked at
  if (spoil == 'wall') w.blocks.set(w.key(asked.x + 1, 70, asked.z + 2), 'minecraft:oak_planks')
  else { w.things.add([asked.x, 70, asked.z].join()); w.full.add([asked.x, 70, asked.z].join()) }
  lookAround(w)
  const d = w.state()
  assert.strictEqual(d.run.phase, 'build', spoil + ': another place close by')
  assert(!w.said.includes('dig.moved') && w.said.includes('dig.near'), spoil)
  assert(Math.hypot(d.site.x - asked.x, d.site.z - asked.z) <= 64, spoil + ': close by')
  const kept = spoil == 'wall' ? [1, 2] : [0, 0]
  assert(Math.abs(asked.x + kept[0] - d.site.x) > 12 || Math.abs(asked.z + kept[1] - d.site.z) > 12, spoil + ': left alone')
}
// beside the place even an empty chest is somebody's
{
  const w = world(), p = w.player('eve')
  w.server.players.push(p)
  w.c.digStart(w.server, p)
  w.tick(20)
  const asked = w.state().site
  p.x = asked.x
  p.z = asked.z
  w.blocks.set(w.key(asked.x, 70, asked.z), 'minecraft:oak_planks')
  for (let i = -96; i <= 96; i += 4) for (let j = -96; j <= 96; j += 4) if (i || j) w.things.add([asked.x + i, 70, asked.z + j].join())
  lookAround(w)
  assert(w.blocks.size == 1 && w.said.includes('dig.moved'), 'no camp on an empty chest beside the place')
}
// salt and quartz cannot be told from a building: no file sends anybody to the salt flats
assert(!/DIG_BIOMES = \[[^\]]*salt/.test(read('server_scripts/dune_dig.js')))

// ---------- the field sites: rules ----------
const P = A.DFM_PUZZLES, FIELDS = Object.keys(A.DIG_FIELDS)
const combos = plain(A.DFM_BEDS)
for (let i = 0; i < 400; i++) {
  // station: the five old beds leave one single answer, and none of them gives it away
  let f = P.experiment.make(rnd)
  const fit = combos.filter(b => f.shows.every(s => A.dfmScore(s, b) == A.dfmScore(s, f.best)))
  assert(fit.length == 1 && fit[0].join() == f.best.join(), 'one answer')
  assert(f.shows.every(s => A.dfmScore(s, f.best) < 3))
  f.pick = fit[0]
  assert(P.experiment.brush(f, [8, 1, 4]).win)

  // cliff: whichever column has fallen, the three of them allow one order only
  f = P.strata.make(rnd)
  const cols = [0, 1, 2].map(n => P.strata.cells(f).filter(k => k[2] == 0 && k[0] == 2 + n * 4).sort((a, b) => a[1] - b[1]).map(k => k[3]))
  const orders = new Set()
  for (let over = 0; over < 3; over++) {
    const read = cols.map((c, n) => n == over ? c.slice().reverse() : c), after = {}
    read.forEach(c => c.forEach((b, y) => { after[b] = (after[b] || new Set()); for (let j = 0; j < y; j++) after[b].add(c[j]) }))
    const out = []
    let one = true, open = 0
    while (out.length < 7) {
      const free = Object.keys(after).filter(b => out.indexOf(b) < 0 && [...after[b]].every(x => out.indexOf(x) >= 0))
      if (!free.length) { one = false; break }
      open += free.length - 1
      out.push(free[0])
    }
    if (!one) continue
    assert.strictEqual(open, 0, 'no choice left open')
    orders.add(out.join())
  }
  assert.strictEqual(orders.size, 1, 'only one column can be the fallen one')
  const loose = P.strata.cells(f).filter(k => k[2] == 5)
  let last = null
  ;[...orders][0].split(',').forEach(b => { last = P.strata.brush(f, loose.find(k => k[3] == b)) })
  assert(last.win, 'the order read on the rock is the right one')

  // shrine: every symmetry the floor still allows says the same thing
  f = P.mosaic.make(rnd)
  assert.strictEqual(f.gaps.length, 10)
  const allowed = [0, 1, 2, 3].map(t => A.dfmRead(f.tiles, f.gaps, t)).filter(x => x)
  assert(allowed.some(x => f.gaps.every(g => x[g] == f.tiles[g])))
  allowed.forEach(x => f.gaps.forEach(g => assert(x[g] < 0 || x[g] == f.tiles[g])))
  assert.strictEqual(P.mosaic.brush(f, [4, 0, 4]).say, 'shrine.gaps')
  assert.strictEqual(f.tries, 3, 'an unfinished floor costs nothing')
  f.gaps.forEach(g => { for (let k = 0; k <= f.tiles[g]; k++) P.mosaic.touch(f, [g % 9, 0, Math.floor(g / 9)]) })
  assert(P.mosaic.brush(f, [4, 0, 4]).win)
}
// yard: a strategy of three weighings finds the crate in all 18 cases, whatever the answers
const plans = []
for (let c = 0; c < 9; c++) for (const d of [1, -1]) plans.push([c, d])
const groups = (function all(i, l, r) {
  if (i == 9) return l.length && l.length == r.length && (l[0] < r[0]) ? [[l, r]] : []
  return all(i + 1, l, r).concat(all(i + 1, l.concat(i), r), all(i + 1, l, r.concat(i)))
})(0, [], [])
const tipOf = (w, c) => w[0].includes(c[0]) ? c[1] : w[1].includes(c[0]) ? -c[1] : 0
function plan(left, n) {
  if (new Set(left.map(c => c[0])).size == 1) return []
  if (!n || left.length > 2 * Math.pow(3, n)) return null
  for (const w of n == 3 ? [[[0, 1, 2], [3, 4, 5]]] : groups) {
    const parts = [-1, 0, 1].map(t => left.filter(c => tipOf(w, c) == t))
    if (parts.some(x => x.length == left.length)) continue
    const next = parts.map(x => x.length ? plan(x, n - 1) : [])
    if (next.every(x => x)) return [w, next]
  }
  return null
}
const tree = plan(plans, 3)
assert(tree, 'three weighings are enough')
function solveYard(f, brush, touch) {
  let left = plans, node = tree
  while (node.length) {
    const w = node[0]
    for (let i = 0; i < 9; i++) { const want = w[0].includes(i) ? 0 : w[1].includes(i) ? 2 : 1; while (f().row[i] != want) touch([i * 2, 0, f().row[i] * 2]) }
    brush([18, 0, 2])
    const tip = f().log[f().log.length - 1].tip
    left = left.filter(c => tipOf(w, c) == tip)
    node = node[1][tip + 1]
  }
  const i = left[0][0]
  return brush([i * 2, 0, f().row[i] * 2])
}
for (const [odd, diff] of plans) {
  const f = P.balance.make(rnd)
  f.odd = odd
  f.diff = diff
  assert.strictEqual(P.balance.brush(f, [18, 0, 2]).say, 'yard.uneven')
  assert(solveYard(() => f, c => P.balance.brush(f, c), c => P.balance.touch(f, c)).win, 'crate ' + odd)
}
// no site comes back while another has been worked less often
const doneOf = {}, order = []
for (let i = 0; i < 15; i++) { const id = A.dfmNext(doneOf, rnd); doneOf[id] = (doneOf[id] || 0) + 1; order.push(id) }
assert.strictEqual(order[0], 'zensunni_camp')
for (let i = 0; i < 15; i += 5) assert.strictEqual(new Set(order.slice(i, i + 5)).size, 5)
const second = A.dfmAgain({ rep: { fremen: 10, smugglers: -4 }, solari: 100, plan: true }, 100, 1, 1)
assert(second.rep.fremen === undefined && second.rep.smugglers == -4 && second.solari == 50 && !second.plan)

// ---------- the field sites: positions against the real structures ----------
FIELDS.forEach(id => {
  const sheet = A.DIG_FIELDS[id], st = structure(sheet.template), size = st.size
  const at = (x, y, z) => x < size[0] && y < size[1] && z < size[2] ? st.at(x, y, z) || 'minecraft:air' : 'minecraft:air'
  assert(size[0] <= sheet.box[0] && size[1] <= sheet.box[1] && size[2] <= sheet.box[2], id + ' fits its box')
  const cells = P[sheet.puzzle].cells(P[sheet.puzzle].make(rnd))
  assert.strictEqual(new Set(cells.map(k => k.slice(0, 3).join())).size, cells.length, id + ': one block a cell')
  cells.forEach(k => {
    const x = sheet.at[0] + k[0], y = sheet.at[1] + k[1], z = sheet.at[2] + k[2]
    assert(x >= 0 && y >= 0 && z >= 0 && x < sheet.box[0] && y < sheet.box[1] && z < sheet.box[2], id + ' cell in the box')
    if (sheet.pad) assert(x >= sheet.pad[0] && x <= sheet.pad[2] && z >= sheet.pad[1] && z <= sheet.pad[3] && z >= size[2], id + ' cell on the pad, clear of the building')
    else assert(!structure.open(at(x, y, z)) && structure.open(at(x, y + 1, z)) && structure.open(at(x, y + 2, z)), id + ' tile in an open floor')
  })
  const s = sheet.stand
  assert(structure.open(at(s[0], s[1], s[2])) && structure.open(at(s[0], s[1] + 1, s[2])), id + ' stand')
  assert(!cells.some(k => k[3] != 'minecraft:air' && sheet.at[0] + k[0] == s[0] && sheet.at[1] + k[1] == s[1] && sheet.at[2] + k[2] == s[2]), id + ' stand is free')
  sheet.caches.forEach(k => assert(/chest|barrel/.test(at(k[0], k[1], k[2])), id + ' cache ' + k))
})

// ---------- the field sites: whole digs ----------
function field(id, opts) {
  opts = opts || {}
  const w = world(), p = w.player('ana'), q = w.player('bob'), c = w.c
  if (opts.relief) w.relief(opts.relief)
  w.server.players.push(p, q)
  if (opts.done) { c.digLoad(w.server); vm.runInContext('digData.done = ' + JSON.stringify(opts.done), c) }
  c.dffTry(w.server, p, id)
  w.tick(20)
  assert.strictEqual(w.state().run.phase, 'clue')
  assert.strictEqual(w.blocks.size, 0)
  p.x = w.state().site.x
  p.z = w.state().site.z
  q.x = q.z = 90000
  if (opts.goods) for (let i = -96; i <= 96; i += 4) for (let j = -96; j <= 96; j += 4) { const k = [p.x + i, 70, p.z + j].join(); w.things.add(k); if (opts.goods == 'full') w.full.add(k) }
  w.tick(20)
  for (let i = 0; i < 30 && w.state().run.phase == 'clue'; i++) w.tick(20)
  const d = w.state(), sheet = A.DIG_FIELDS[id]
  if (d.run.phase != 'field') return { w, p, q, c }
  const corner = c.dffCorner(id, d.site), o = { x: corner.x + sheet.at[0], y: d.site.base + sheet.at[1], z: corner.z + sheet.at[2] }
  const block = k => ({ x: o.x + k[0], y: o.y + k[1], z: o.z + k[2], id: w.idAt(o.x + k[0], o.y + k[1], o.z + k[2]) })
  const use = held => (k, who) => { w.server.tickCount += 6; return w.click(who || p, held, block(k)) }
  const box = { x: corner.x, z: corner.z, w: sheet.box[0], d: sheet.box[2], y: d.site.base - A.DFM_UNDER, top: d.site.base + sheet.box[1] }
  return { w, p, q, c, id, sheet, d, box, block, brush: use('minecraft:brush'), touch: use('minecraft:air'), f: () => w.state().run.f }
}
const solve = {
  station: g => { g.f().best.forEach((v, k) => { while (g.f().pick[k] != v) g.touch([[8, 0, 4], [9, 0, 4], [9, 1, 4]][k]) }); g.brush([8, 1, 4]) },
  cliff: g => g.f().order.forEach(rock => g.brush([g.f().row.indexOf(rock) * 2, 0, 5])),
  shrine: g => { g.f().gaps.forEach((at, i) => { while (g.f().laid[i] != g.f().tiles[at]) g.touch([at % 9, 0, Math.floor(at / 9)]) }); g.brush([4, 0, 4]) },
  yard: g => solveYard(g.f, g.brush, g.touch)
}
const spoil = {
  station: g => { while (g.f().pick.some((v, k) => v == g.f().best[k])) [0, 1, 2].forEach(k => { if (g.f().pick[k] == g.f().best[k]) g.touch([[8, 0, 4], [9, 0, 4], [9, 1, 4]][k]) }); g.brush([8, 1, 4]) },
  cliff: g => g.f().order.slice().reverse().forEach(rock => g.brush([g.f().row.indexOf(rock) * 2, 0, 5])),
  shrine: g => { g.f().gaps.forEach((at, i) => { while (g.f().laid[i] < 0 || g.f().laid[i] == g.f().tiles[at]) g.touch([at % 9, 0, Math.floor(at / 9)]) }); g.brush([4, 0, 4]) },
  yard: g => { const i = (g.f().odd + 1) % 9; g.brush([i * 2, 0, g.f().row[i] * 2]) }
}
function givenBack(g, why) {
  g.p.x = g.p.z = 90000
  g.w.tick(200)
  assert.strictEqual(g.w.state().old.length, 0, why)
  const high = g.high || (() => 70)
  for (let x = g.box.x - 1; x <= g.box.x + g.box.w; x++) for (let z = g.box.z - 1; z <= g.box.z + g.box.d; z++) for (let y = g.box.y - 2; y < g.box.top + 2; y++)
    if (g.w.idAt(x, y, z) != (y <= high(x, z) ? 'minecraft:sand' : 'minecraft:air')) assert.fail(why + ': ground not given back at ' + [x, y, z] + ' ' + g.w.idAt(x, y, z))
}
FIELDS.forEach(id => {
  // solved, on uneven ground, with a restart and a blown-up puzzle in the middle, and a team mate far away
  const relief = (x, z) => Math.floor(((x % 9) + 9) % 9 / 2) - Math.floor(((z % 7) + 7) % 7 / 3)
  let g = field(id, { relief: relief })
  g.high = (x, z) => 70 + relief(x, z)
  assert.strictEqual(g.w.state().run.phase, 'field')
  assert.strictEqual(g.w.templates[0], 'dune:dig_0', 'the ground is saved first')
  for (let x = g.box.x; x < g.box.x + g.box.w; x++) for (let z = g.box.z; z < g.box.z + g.box.d; z++)
    assert(g.w.idAt(x, g.d.site.base - 1, z) != 'minecraft:air', id + ' hangs in the air')
  assert(g.p.x >= g.box.x && g.w.idAt(Math.floor(g.p.x), g.p.y, Math.floor(g.p.z)) == 'minecraft:air', 'nobody is walled in')
  assert.strictEqual(g.p.items['minecraft:brush'], 1)
  const cells = plain(P[g.sheet.puzzle].cells(g.f()))
  cells.forEach(k => assert.strictEqual(g.block(k).id, k[3]))
  assert(g.w.hit(g.p, g.block(cells[0])), 'the puzzle cannot be picked up')
  assert(!g.w.hit(g.p, { x: g.box.x - 3, y: 70, z: g.box.z }), 'the rest can')
  g.c.digJoinTeam(vm.runInContext('digData.run', g.c), g.q)
  g.c.digSave(g.w.server)
  g.w.load()
  cells.forEach(k => { const b = g.block(k); g.w.blocks.set(g.w.key(b.x, b.y, b.z), 'minecraft:air') })
  g.c.digRecover(g.w.server, g.p)
  cells.forEach(k => assert.strictEqual(g.block(k).id, k[3], 'drawn again'))
  g.w.server.players.splice(1, 1)               // the team mate disconnects
  solve[id](g)
  assert.strictEqual(g.w.state().run.phase, 'choose', id)
  g.w.load()
  g.c.digChoose(g.w.server, g.p, 'give')
  assert.strictEqual(g.w.state().run.phase, 'done')
  Object.keys(g.sheet.give).forEach(h => assert.strictEqual(g.p.rep[h], g.sheet.give[h]))
  g.c.digChoose(g.w.server, g.p, 'sell')
  Object.keys(g.sheet.give).forEach(h => assert.strictEqual(g.p.rep[h], g.sheet.give[h], 'paid once'))
  g.c.digCollect(g.w.server, g.q)
  Object.keys(g.sheet.give).forEach(h => assert.strictEqual(g.q.rep[h], g.sheet.give[h], 'paid on return'))
  assert.deepStrictEqual(Array.from(g.c.deeds), ['dig'])
  assert.strictEqual(JSON.parse(g.w.store.dune_dig_history)[0].log.map(e => e.step).join(), 'search,puzzle,decide')
  assert(g.c.digTimes(g.w.server, g.p))
  // the ground waits for the chunks, then comes back block for block
  g.p.x = g.p.z = 90000
  g.w.load_(() => false)
  g.w.tick(200)
  assert.strictEqual(g.w.state().old.length, 1, 'never on chunks that are not loaded')
  g.w.load()
  g.w.load_(() => true)
  givenBack(g, id)
  g.c.digStart(g.w.server, g.p)
  assert(g.w.state().run.site != id && g.w.state().run.phase == 'seek', 'the next file names another site')

  // spoiled: always ends, pays nothing, and the same file can be read again
  g = field(id)
  for (let i = 0; i < 3 && g.w.state().run.phase == 'field'; i++) spoil[id](g)
  assert.strictEqual(g.w.state().run.outcome, 'buried', id)
  assert.deepStrictEqual(g.p.rep, {})
  givenBack(g, id + ' spoiled')
  g.c.digStart(g.w.server, g.p)
  assert(g.w.state().run.site == id && g.w.state().run.phase == 'seek')

  // worked before: half the price, no trust; and the other two choices
  g = field(id, { done: { [id]: 1 } })
  solve[id](g)
  // somebody far away and outside the team does not decide for it by /dune_dig show
  const team = g.w.state().run.who.join(), spot = g.q.x
  assert(team.indexOf(String(g.q.username)) < 0 && g.w.server.players.indexOf(g.q) >= 0)
  g.q.x = g.d.site.x + 500
  g.c.dffChoose(g.w.server, g.q, 'show')
  assert(g.w.state().run.phase == 'choose' && g.w.state().run.who.join() == team, id + ': a stranger decided for the team')
  g.q.x = spot
  g.c.dffChoose(g.w.server, g.p, 'show')
  assert(Object.keys(g.p.rep).every(h => g.p.rep[h] < 0) && g.p.items['dune:solari'] > 0 && g.w.c.plans == 0)
  g = field(id)
  solve[id](g)
  g.c.digChoose(g.w.server, g.p, 'sell')
  assert.strictEqual(g.p.items['dune:solari'], 160)
  // somebody claimed the place, or left a chest: it is theirs
  const before = g.w.commands.length
  g.w.things.add([g.box.x + 2, g.d.site.base + 1, g.box.z + 2].join())
  g.p.x = g.p.z = 90000
  g.w.tick(200)
  assert.strictEqual(g.w.state().old.length, 0)
  assert(!g.w.commands.slice(before).some(t => /place template/.test(t)), 'never over a new home')
  // or put goods in a chest of the place itself: as many chests as before, but not empty any more
  g = field(id)
  solve[id](g)
  g.c.digChoose(g.w.server, g.p, 'sell')
  const kept = g.w.commands.length, own = [g.box.x + 2, g.d.site.base + 1, g.box.z + 2].join()
  g.w.things.add(own); g.w.full.add(own)
  vm.runInContext('digData.old.forEach(o => { o.things = 9 })', g.w.c)
  g.p.x = g.p.z = 90000
  g.w.tick(200)
  assert.strictEqual(g.w.state().old.length, 0)
  assert(!g.w.commands.slice(kept).some(t => /place template/.test(t)), 'never over goods')
  g = field(id)
  g.c.dffLeave(g.w.server, g.q)
  assert.strictEqual(g.w.state().run.phase, 'field', 'a stranger cannot close it')
  g.w.claim(() => true)
  g.c.dffLeave(g.w.server, g.p)
  assert.strictEqual(g.w.state().run.outcome, 'left')
  g.p.x = g.p.z = 90000
  g.w.tick(200)
  assert(g.w.state().old.length == 0 && g.w.commands.filter(t => /place template/.test(t)).length == 1, 'never over a claim')
})
// built or claimed ground is refused, and a slightly wrong place moves instead of failing
let far = field('yard', { relief: (x, z) => 30 * (((x % 6) + 6) % 6) })
assert(far.w.blocks.size == 0 && far.w.said.includes('dig.moved') && far.w.state().run.phase == 'seek')
// somebody's goods under the sand or in a hut too small to be noticed: another place
far = field('yard', { goods: 'full' })
assert(far.w.blocks.size == 0 && far.w.said.includes('dig.moved') && far.w.state().run.phase == 'seek', 'goods are never covered')
assert(field('yard', { goods: 'empty' }).box, 'empty chests are given back with the ground')
// a new site keeps away from the ground of a finished dig that is still to be given back
{
  const w = world(), p = w.player('ana'), c = w.c
  w.server.players.push(p)
  w.load_(() => false)
  let met = 0
  for (let i = 0; i < 40; i++) {
    c.dffTry(w.server, p, 'yard')
    vm.runInContext('digData.old = []; for (let x = -12; x <= 12; x++) for (let z = -12; z <= 12; z++) if ((x + z) % 2) digData.old.push({ id: "yard", x: x * 200, z: z * 200, base: 70, n: 5, things: 0 })', c)
    w.tick(20)
    const st = w.state()
    if (st.run.phase == 'clue') { met++; assert(!st.old.some(o => Math.hypot(o.x - st.site.x, o.z - st.site.z) < 120), 'over ground still to be given back') }
  }
  assert(met > 5, 'places are still found')
}
// the team is gone for good: anybody closes the file
far = field('cliff')
far.w.server.players.splice(0, 1)
far.c.dffLeave(far.w.server, far.q)
assert.strictEqual(far.w.state().run.phase, 'done')
// a save from before the field sites: its worked camp counts and is not touched
const old = world(), zed = old.player('zed')
old.server.players.push(zed)
old.store.dune_dig = JSON.stringify({ run: { site: 'zensunni_camp', phase: 'done', outcome: 'give', who: [] }, site: { x: 500, z: 500, base: 70 }, owed: {} })
old.tick(200)
assert.strictEqual(old.commands.length, 0)
old.c.digStart(old.server, zed)
assert(A.DIG_FIELDS[old.state().run.site] && old.state().done.zensunni_camp == 1)

// ---------- texts ----------
const en = JSON.parse(read('assets/dune/lang/en_us.json'))
const source = read('server_scripts/dune_dig.js') + read('server_scripts/dune_dig_fields.js') + read('server_scripts/dune_dig_more.js')
const keys = new Set()
;(source.match(/'dig\.[a-z_.]+[a-z]'/g) || []).forEach(k => keys.add(k.slice(1, -1)))
;['name', 'intro', 'clue', 'open', 'lead'].concat(sheet.objects).forEach(k => keys.add('dig.zensunni_camp.' + k))
sheet.rooms.forEach(r => keys.add('dig.room.' + r).add('dig.room.done.' + r))
;['give', 'show', 'sell'].forEach(x => keys.add('dig.done.' + x))
A.DIG_STEPS.forEach(s => keys.add('dig.step.' + s[0]))
;['run', 'done'].forEach(x => keys.add('dig.time.' + x))
keys.delete('dig.done')
keys.forEach(k => assert(en['dune.' + k], 'missing text ' + k))

;(source.match(/'tr_dig\.[a-z_.]+[a-z]'/g) || []).forEach(k => keys.add(k.slice(1, -1)))
;(source.match(/'(station|cliff|shrine|yard)\.[a-z]+'/g) || []).forEach(k => keys.add('tr_dig.' + k.slice(1, -1)))
Object.keys(A.DIG_FIELDS).forEach(id => ['name', 'intro', 'found', 'how', 'won', 'give', 'show', 'sell'].forEach(k => keys.add('tr_dig.' + id + '.' + k)))
;['search', 'puzzle', 'decide'].forEach(k => keys.add('tr_dig.step.' + k))
keys.forEach(k => assert(en['dune.' + k], 'missing text ' + k))
Object.keys(en).filter(k => k.startsWith('dune.tr_dig.')).forEach(k => assert(keys.has(k.slice(5)), 'text nobody reads: ' + k))

console.log('test_dig: ok')
