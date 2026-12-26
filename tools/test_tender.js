// CHOAM tenders off the game: the rules, then a whole tender played on a small fake world.
// node tools/test_tender.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(root, 'server_scripts', f), 'utf8')
const EN = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', 'en_us.json'), 'utf8'))

let failed = 0
function test(name, fn) {
  try { fn(); console.log('ok   ' + name) } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.stack.split('\n').slice(0, 4).join('\n     ')) }
}

// ---------- a small world ----------
const DIM = 'minecraft:overworld'
const stack = (id, n) => ({ id: id, n: n, isEmpty() { return this.n <= 0 }, getCount() { return this.n } })
function store(items) {
  const slots = Array.from({ length: 9 }, () => stack('minecraft:air', 0))
  Object.keys(items || {}).forEach((id, i) => { slots[i] = stack(id, items[id]) })
  return {
    getSlots: () => slots.length,
    getStackInSlot: i => slots[i],
    extractItem(i, n) { let got = Math.min(n, slots[i].n), id = slots[i].id; slots[i] = stack(id, slots[i].n - got); return stack(id, got) },
    insertItem(a, b) {
      let st = b && typeof b == 'object' ? b : a
      let i = typeof a == 'number' ? a : slots.findIndex(x => x.isEmpty() || x.id == st.id)
      if (i < 0 || (!slots[i].isEmpty() && slots[i].id != st.id)) return st
      slots[i] = stack(st.id, (slots[i].isEmpty() ? 0 : slots[i].n) + st.n)
      return stack(st.id, 0)
    },
    count: id => slots.reduce((s, x) => s + (x.id == id ? x.n : 0), 0),
    add(id, n) { this.insertItem(stack(id, n)) }
  }
}
function kinetic(speed, net, sources) {
  return {
    network: net,
    getTheoreticalSpeed: () => speed, getSpeed: () => speed, hasNetwork: () => true,
    getOrCreateNetwork: () => ({ sources: { keySet: () => sources.map(a => ({ getBlockPos: () => ({ getX: () => a[0], getY: () => a[1], getZ: () => a[2] }) })) } })
  }
}

function game() {
  const G = { now: 1000000, queue: [], commands: [], told: [], deeds: [], paid: 0, solari: 0, data: {}, world: {}, events: {}, players: [] }
  const text = key => ({ key: key, color() { return this }, append() { return this } })
  const air = { id: 'minecraft:air', blockState: 'Block{minecraft:air}', entity: null, getInventory: () => null }
  G.put = (x, y, z, id, more) => {
    const b = Object.assign({ id: id, state: `Block{${id}}` }, more || {})
    const be = b.inv || b.turn ? Object.assign({}, b.turn || {}) : null
    G.world[`${x},${y},${z}`] = { id: id, x: x, y: y, z: z, level: { dimension: DIM }, blockState: b.state, entity: be, getInventory: () => b.inv || null }
    return b.inv
  }
  const level = {
    dimension: DIM, isLoaded: () => G.unloaded !== true,
    getBlock: (x, y, z) => G.world[`${x},${y},${z}`] || air,
    getEntities: () => []
  }
  G.server = {
    persistentData: { getString: k => G.data[k] || '', putString: (k, v) => { G.data[k] = v } },
    getLevel: () => level,
    scheduleInTicks: (n, fn) => G.queue.push(fn),
    runCommandSilent: c => G.commands.push(c),
    getTickCount: () => 13
  }
  const ctx = {
    console: { info: () => {}, warn: () => {}, error: m => { throw new Error(m) } },
    Date: { now: () => G.now },
    Java: { loadClass: () => null },
    Text: { translate: key => text(key), of: () => text('') },
    Item: { of: (id, n) => stack(id, n) },
    FrontPos: function () {},
    TR: function (key) {
      assert.ok(EN['dune.' + key] !== undefined, 'missing text dune.' + key)
      if (key.indexOf('tender.no.') == 0) G.refusals.push('dune.' + key)
      return Object.assign(text('dune.' + key), { args: Array.prototype.slice.call(arguments, 1).filter(a => a !== undefined) })
    },
    ServerEvents: { tick: fn => { G.events.tick = fn }, commandRegistry: fn => { G.events.commands = fn } },
    BlockEvents: { rightClicked: fn => { G.events.click = fn }, placed: () => {}, broken: () => {} },
    ItemEvents: { entityInteracted: () => {} },
    joueurs: () => G.players,
    planTeam: p => G.players.map(q => q.uuid), planParty: () => null,
    eraLoad: () => ({ era: 1 }),
    eraDeed: (s, id) => G.deeds.push(id),
    routesPay: (p, n) => { G.paid += n },
    dvCount: () => G.solari,
    dvTake: (p, id, n) => { G.solari -= n },
    dvButton: (key, color, command) => { assert.ok(EN['dune.' + key], 'missing text dune.' + key); return { key: key, command: command } },
    dvTellraw: () => {},
    soundAt: () => {},
    smugNear: () => true,
    opsTime: sec => Math.floor(sec / 60) + ':' + ('0' + Math.floor(sec % 60)).slice(-2)
  }
  vm.createContext(ctx)
  vm.runInContext(read('dune_tender_engine.js'), ctx)
  vm.runInContext(read('dune_roster.js'), ctx)
  vm.runInContext(read('dune_tender.js') + `
;this.api = { TENDER_PRODUCTS: TENDER_PRODUCTS, TENDER_CARDS: TENDER_CARDS, TENDER_RUN: TENDER_RUN, pairs: tenderPairs, draw: tenderDraw,
  target: tenderTarget, plot: tenderPlot, pay: tenderPay, start: tenderStart, stage: tenderStage, clock: tenderClock }`, ctx)
  G.f = ctx
  G.api = ctx.api
  G.player = name => {
    const p = { uuid: 'id-' + name, username: name, x: 0, y: 64, z: 0, level: { dimension: DIM }, server: G.server, ray: null,
      isCreative: () => false, isSpectator: () => false, rayTrace: () => ({ block: p.ray }),
      tell: t => G.told.push(t) }
    G.players.push(p)
    return p
  }
  G.state = () => JSON.parse(G.data.dune_tender)
  G.drain = () => { while (G.queue.length) G.queue.shift()() }
  G.said = key => G.told.some(t => JSON.stringify(t).indexOf('dune.' + key) >= 0 || t.key == 'dune.' + key)
  G.refusals = []
  return G
}
const refused = (G, why) => assert.ok(G.refusals.indexOf('dune.tender.no.' + why) >= 0, 'expected refusal ' + why + ', said ' + G.refusals.join(','))

// A line in a plot: ingots in a chest, a press on one shaft, an empty barrel as sealed crate, the player outside
function factory(G, cards) {
  const p = G.player('ana'), s = G.server
  const pair = G.api.pairs().find(t => t.product == 'iron_plate' && t.cards.slice().sort().join() == (cards || ['no_fire', 'small_plot']).slice().sort().join())
  G.input = G.put(2, 64, 2, 'minecraft:chest', { inv: store({ 'minecraft:iron_ingot': 400 }), state: 'Block{minecraft:chest}[type=single,waterlogged=false]' })
  G.crate = G.put(6, 64, 2, 'minecraft:barrel', { inv: store() })
  G.put(3, 64, 2, 'create:mechanical_press', { turn: kinetic(32, 'n1', [[4, 64, 2]]) })
  G.put(4, 64, 2, 'create:water_wheel', { turn: kinetic(32, 'n1', [[4, 64, 2]]) })
  assert.ok(pair, 'no such pair')
  const st = G.f.tenderLoad(s), team = G.f.tenderTeam(st, p)
  team.offer = pair
  G.f.tenderSave(s, st)
  G.f.tenderAccept(s, p)
  p.x = 0; p.z = 0
  G.f.tenderCorner(s, p)
  p.x = 8; p.z = 8
  G.f.tenderCorner(s, p)
  p.ray = G.world['6,64,2']
  G.f.tenderCrate(s, p)
  p.x = 40
  return p
}
const inspect = (G, p) => { G.f.tenderInspect(G.server, p); G.drain() }
// the line makes one plate a second from its chest; how() can change that
function run(G, seconds, how) {
  G.f.tenderSecond(G.server)
  for (let i = 1; i <= seconds; i++) {
    const team = G.state().teams[0]
    if (!team.run) return
    G.now += 1000
    const make = () => {
      const slot = [0, 1, 2, 3].find(j => G.input.getStackInSlot(j).id == 'minecraft:iron_ingot' && !G.input.getStackInSlot(j).isEmpty())
      if (slot === undefined) return
      G.input.extractItem(slot, 1)
      G.crate.add('create:iron_sheet', 1)
    }
    if (how) how(i, make)
    else make()
    G.f.tenderSecond(G.server)
  }
}

// ---------- the rules ----------
test('twelve different pairs, never the same one twice', () => {
  const G = game(), all = G.api.pairs()
  assert.strictEqual(all.length, 12)
  assert.strictEqual(new Set(all.map(t => t.key)).size, 12)
  const done = []
  for (let i = 0; i < 12; i++) done.push(G.api.draw(done, '', (i * 7 % 12) / 12).key)
  assert.strictEqual(new Set(done).size, 12)
  assert.strictEqual(G.api.draw(done, '', 0.5), null)
  assert.notStrictEqual(G.api.draw([], all[0].key, 0).key, all[0].key)
})
test('goods follow the number of players, alone to eight', () => {
  const G = game()
  assert.deepStrictEqual([1, 2, 4, 8, 20].map(n => G.api.target('iron_plate', n)), [48, 77, 134, 250, 250])
})
test('a small plot is refused past 12 by 12', () => {
  const G = game(), at = (x, z) => ({ dim: DIM, x: x, y: 64, z: z })
  assert.ok(G.api.plot(at(0, 0), at(11, 11), ['small_plot']).box)
  assert.strictEqual(G.api.plot(at(0, 0), at(12, 11), ['small_plot']).why, 'size')
  assert.ok(G.api.plot(at(0, 0), at(31, 31), ['no_fire']).box)
  assert.strictEqual(G.api.plot(at(0, 0), at(32, 31), ['no_fire']).why, 'size')
})
test('the clock records each step with its planned time', () => {
  const G = game(), t = G.api.start(G.api.pairs()[0], 2)
  G.api.stage(t, 'design'); G.api.clock(t, 70, ['ana'])
  G.api.stage(t, 'build'); G.api.clock(t, 30, []); G.api.clock(t, 5, ['ana'])
  G.api.stage(t, 'design')
  G.api.stage(t, 'proof'); G.api.stage(t, 'done')
  assert.strictEqual(t.log.map(l => [l.step, l.sec, l.min].join(':')).join(' '), 'design:70:20 build:5:25 proof:0:10')
})

// ---------- a whole tender ----------
test('from the announcement to the patent, the line recovering after the fault', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  assert.strictEqual(G.state().teams[0].run.phase, 'run', 'refused: ' + G.refusals.join(','))
  let sealed = 0
  run(G, G.api.TENDER_RUN.seconds, (i, make) => { if (G.input.count('minecraft:iron_ingot') == 0) sealed++; make() })
  assert.ok(sealed >= 38 && sealed <= 42, 'store sealed for ' + sealed + ' s')
  const team = G.state().teams[0]
  assert.strictEqual(team.patents.length, 1, G.refusals.join(','))
  assert.deepStrictEqual(team.patents[0].by, ['ana'])
  assert.strictEqual(G.paid, G.api.pay(48))
  assert.deepStrictEqual(G.deeds, ['tender'])
  assert.strictEqual(G.crate.count('create:iron_sheet') + G.input.count('minecraft:iron_ingot'), 400, 'nothing lost')
  assert.strictEqual(G.state().restore.length, 0)
  assert.strictEqual(G.f.tenderTimes(G.server, p), true)
  // the same pair never comes back in the era
  G.f.tenderShow(G.server, p, true)
  assert.notStrictEqual(G.state().teams[0].offer.key, team.patents[0].key)
})
test('goods made in advance are found before the run', () => {
  const G = game(), p = factory(G)
  G.put(5, 64, 5, 'minecraft:barrel', { inv: store({ 'create:iron_sheet': 500 }) })
  inspect(G, p)
  refused(G, 'stock')
})
test('goods from a source the inspector cannot see are refused after the run', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  run(G, 200, (i, make) => { make(); G.crate.add('create:iron_sheet', 1) })
  refused(G, 'source')
  assert.strictEqual(G.paid, 0)
})
test('a line that does not start again is refused, and keeps its raw goods', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  let jammed = false
  run(G, 200, (i, make) => { if (G.input.count('minecraft:iron_ingot') == 0) jammed = true; if (!jammed) make() })
  refused(G, 'recover')
  assert.strictEqual(G.crate.count('create:iron_sheet') + G.input.count('minecraft:iron_ingot'), 400)
})
test('a line that has nearly finished before the fault is not asked to start again', () => {
  const G = game(), p = factory(G)
  G.input.extractItem(0, 999); G.input.add('minecraft:iron_ingot', 50)
  inspect(G, p)
  let sealed = false
  run(G, 200, (i, make) => {
    if (!sealed && G.state().restore.length) sealed = true
    // the first 48 at once, the two last ones when the store is back
    if (!sealed && i <= 10) for (let k = 0; k < 5 && G.input.count('minecraft:iron_ingot') > 2; k++) make()
    if (sealed) make()
  })
  assert.ok(sealed, 'the store was sealed')
  assert.strictEqual(G.state().teams[0].patents.length, 1, G.refusals.join(','))
})
test('a walk that stops on an error closes the inspection', () => {
  const G = game(), p = factory(G)
  G.f.tenderLook = () => { throw new Error('block') }
  inspect(G, p)
  G.f.tenderSecond(G.server)
  assert.strictEqual(G.state().teams[0].run, null)
  assert.deepStrictEqual(G.refusals, [], 'nothing counted against the team')
})
test('a player in the plot fails the run; first call free, then 40 solari', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  run(G, 20, (i, make) => { if (i == 5) p.x = 4; make() })
  refused(G, 'hands')
  p.x = 40
  G.crate.extractItem(0, 999)
  G.solari = 100
  inspect(G, p)
  assert.strictEqual(G.solari, 100, 'first refusal is free')
  run(G, 20, (i, make) => { if (i == 5) p.x = 4; make() })
  p.x = 40
  G.crate.extractItem(0, 999)
  inspect(G, p)
  assert.strictEqual(G.solari, 60)
})
test('a restart during the sealed store: the run is called off and the goods come back', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  run(G, 95)
  assert.strictEqual(G.input.count('minecraft:iron_ingot'), 0, 'sealed')
  const st = G.state()
  st.teams[0].run.session = 'before'
  G.data.dune_tender = JSON.stringify(st)
  G.f.tenderSecond(G.server)
  G.f.tenderSecond(G.server)
  assert.strictEqual(G.state().teams[0].run, null)
  assert.strictEqual(G.state().teams[0].t.tries, 0)
  assert.strictEqual(G.crate.count('create:iron_sheet') + G.input.count('minecraft:iron_ingot'), 400)
})
test('an unloaded plot keeps the goods taken until it is loaded again', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  run(G, 95)
  G.unloaded = true
  G.f.tenderSecond(G.server)
  assert.strictEqual(G.state().teams[0].run, null)
  assert.strictEqual(G.state().restore.length, 1)
  G.unloaded = false
  G.f.tenderSecond(G.server)
  assert.strictEqual(G.crate.count('create:iron_sheet') + G.input.count('minecraft:iron_ingot'), 400)
})
test('each cheat or broken card gets its reason', () => {
  const cases = [
    ['seal', G => G.put(-1, 64, 3, 'minecraft:chest', { inv: store() })],
    ['seal', G => G.put(3, 64, -1, 'create:chute')],
    ['card_no_fire', G => G.put(5, 64, 5, 'minecraft:furnace', { inv: store() })],
    ['card_no_water', G => G.put(5, 63, 5, 'minecraft:water'), ['no_water', 'small_plot']],
    ['card_no_water', G => G.put(5, 64, 5, 'minecraft:oak_slab', { state: 'Block{minecraft:oak_slab}[waterlogged=true]' }), ['no_water', 'small_plot']],
    ['shaft', G => G.put(5, 64, 5, 'create:water_wheel', { turn: kinetic(32, 'n2', [[5, 64, 5]]) }), ['no_fire', 'one_shaft']],
    ['outside_power', G => G.put(5, 64, 5, 'create:shaft', { turn: kinetic(32, 'n2', [[20, 64, 5]]) })],
    ['crate_raw', G => G.crate.add('minecraft:iron_ingot', 1)],
    ['raw', G => G.input.extractItem(0, 360)],
    ['machine', G => G.put(3, 64, 2, 'create:mechanical_press', { turn: kinetic(0, 'n1', [[4, 64, 2]]) })]
  ]
  cases.forEach(c => {
    const G = game(), p = factory(G, c[2])
    c[1](G)
    inspect(G, p)
    refused(G, c[0])
    assert.strictEqual(G.state().teams[0].run, null)
  })
})
test('a plot under inspection is sealed', () => {
  const G = game(), p = factory(G)
  inspect(G, p)
  let stopped = 0
  const click = x => G.events.click({ server: G.server, player: p, block: { level: { dimension: DIM }, x: x, y: 64, z: 2 }, cancel: () => stopped++ })
  click(2); click(30)
  assert.strictEqual(stopped, 1)
})
test('the commands are declared, one test entry for each pair', () => {
  const G = game(), names = []
  const node = name => { names.push(name); const n = { then: () => n, executes: () => n, requires: () => n }; return n }
  G.events.commands({ commands: { literal: node }, register: () => {} })
  ;['dune_tender', 'accept', 'corner', 'crate', 'inspect', 'stop', 'drop', 'test', 'reset'].forEach(x => assert.ok(names.indexOf(x) >= 0, x))
  assert.strictEqual(names.filter(n => n.indexOf('_plate.') >= 0).length, 12)
})
test('the texts exist in the eleven languages, with the same places to fill', () => {
  const dir = path.join(root, 'assets', 'dune', 'lang'), keys = Object.keys(EN).filter(k => k.indexOf('dune.tender.') == 0)
  const holes = s => (s.match(/%\d\$s/g) || []).sort().join()
  assert.strictEqual(fs.readdirSync(dir).length, 11)
  fs.readdirSync(dir).forEach(f => {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    keys.forEach(k => { assert.ok(d[k], f + ' ' + k); assert.strictEqual(holes(d[k]), holes(EN[k]), f + ' ' + k) })
  })
})

console.log(failed ? failed + ' failed' : 'all tender tests passed')
process.exit(failed ? 1 : 0)
