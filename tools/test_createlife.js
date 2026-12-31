// The works (Create orders): node tools/test_createlife.js
// 1. every good asked can be made in survival, and the five recipes open no loop that gains goods
// 2. the rules of the orders  3. the game side, on the false server  4. injected defects: each must be seen
// createlife_recipes.json holds the part of the recipes of the mods this needs: no jar is read here.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, restart, GROUND } = require('./fake_game.js')
const ROOT = path.join(__dirname, '../server/kubejs'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const DATA = JSON.parse(read('../../tools/createlife_recipes.json'))
const LOCALES = ['de_de', 'en_us', 'es_es', 'fr_fr', 'it_it', 'ja_jp', 'ko_kr', 'pl_pl', 'pt_br', 'ru_ru', 'zh_cn']
const LANGS = LOCALES.map(l => [l, JSON.parse(read(`assets/dune/lang/${l}.json`))])
const GAME = read('server_scripts/dune_createlife.js')
const NAMES = ['clRecipes', 'CL_ORDERS', 'CL_LOOPS', 'CL', 'clOrder', 'clBook', 'clDone', 'clOpen', 'clAdd', 'clShare', 'clFull', 'clMissing', 'clJudge', 'clFinish', 'clMarks', 'clAloft', 'clPassed', 'clRaiders', 'clStep']
const plain = x => JSON.parse(JSON.stringify(x))
// gifts a player cannot make: nothing may ask for them
const GIFT_ONLY = ['minecraft:melon_seeds', 'dune:wkd_creosote']

// ---------- the recipes ----------
const name = i => i.item || 'fluid:' + i.fluid
const own = g => plain(g.clRecipes()).map((r, i) => {
  const sum = {}
  r.ingredients.forEach(x => { sum[name(x)] = (sum[name(x)] || 0) + (x.item ? 1 : x.amount / 1000) })
  const out = {}
  r.results.forEach(x => { out[x.id] = (x.count || 1) * (x.chance === undefined ? 1 : x.chance) })
  return ['ours ' + i, Object.keys(sum).map(k => [[k], sum[k]]), out]
})
// what a player can reach from raw goods
function reach(ours) {
  const have = new Set(DATA.raw), list = DATA.chains.concat(ours.map(r => [r[0], r[1].map(q => q[0][0]), Object.keys(r[2])]))
  for (let more = true; more;) {
    more = false
    list.forEach(r => { if (r[1].every(x => have.has(x))) r[2].forEach(x => { if (!have.has(x)) { have.add(x); more = true } }) })
  }
  return have
}
// the least raw goods each item costs. A loop that gains makes a price fall without end.
function prices(recipes) {
  const cost = Object.assign({}, DATA.prices)
  let rounds = 0
  for (let more = true; more && rounds < 60; rounds++) {
    more = false
    recipes.forEach(r => {
      let sum = 0
      for (const [options, n] of r[1]) sum += n * Math.min(...options.map(x => cost[x] === undefined ? Infinity : cost[x]))
      if (!isFinite(sum)) return
      Object.keys(r[2]).forEach(x => { const v = sum / r[2][x]; if (r[2][x] > 0 && !(cost[x] <= v * (1 + 1e-9))) { cost[x] = v; more = true } })
    })
  }
  return cost
}
const BEFORE = prices(DATA.cycle)
// what our own pulp makes cheaper: paper goods only
const PAPER = /^create:(pulp|cardboard\w*|bound_cardboard_block|packager|repackager|package\w*)$|^minecraft:(name_tag|paper|book|map)$/

function rules(g) {
  const ours = own(g), have = reach(ours), orders = plain(g.CL_ORDERS)
  ours.forEach(r => r[1].forEach(q => assert(have.has(q[0][0]), r[0] + ': no way to get ' + q[0][0])))
  orders.forEach(o => {
    Object.keys(o.wants).forEach(id => { assert(have.has(id), o.key + ': no way to get ' + id); assert(o.wants[id] > 0 && !GIFT_ONLY.includes(id)) })
    Object.keys(o.gift).forEach(id => assert(have.has(id) || GIFT_ONLY.includes(id), o.key + ': unknown gift ' + id))
  })
  assert(have.has(g.CL.crate), 'the crate of the defence cannot be made')
  assert(have.has('createornithopterglider:ornithopterglider'), 'the survey asks for a glider nobody can make')
  const after = prices(DATA.cycle.concat(ours))
  Object.keys(after).forEach(x => { if (BEFORE[x] !== undefined && after[x] < BEFORE[x] * 0.999) assert(PAPER.test(x), `${x} costs less with our recipes: ${BEFORE[x]} -> ${after[x]}`) })
  // the orders: one tree, one loop each, no dead end
  const keys = orders.map(o => o.key), worlds = ['arrakis', 'caladan', 'giedi', 'kaitain']
  assert.strictEqual(new Set(keys).size, 12)
  g.CL_LOOPS.forEach(l => assert(orders.filter(o => o.loop == l).length >= 3, l))
  orders.forEach(o => assert(o.kind == 'parcel' ? worlds.includes(o.to) && Object.keys(o.wants).length : ['flight', 'hold'].includes(o.kind), o.key))
  const book = g.clBook(null)
  for (let n = 0; n < 12; n++) {
    const next = g.CL_ORDERS.filter(o => g.clOpen(book, o))
    assert(next.length, 'nothing left to do after ' + book.done)
    assert(next.every(o => !o.after || book.done.indexOf(o.after) >= 0))
    assert.strictEqual(g.clFinish(book, next[next.length - 1].key), true)
    assert.strictEqual(g.clFinish(book, next[next.length - 1].key), false, 'an order is paid twice')
  }
  assert.strictEqual(book.done.length, 12)

  // a parcel: foreign or excess goods are refused, halves add up
  const PELLET = 'createaddition:biomass_pellet', b = g.clBook(null)
  assert.strictEqual(g.clJudge(b, null, 'arrakis', { [PELLET]: 1 }).why, 'port')
  assert.strictEqual(g.clJudge(b, 'arrakis', 'caladan', { [PELLET]: 1 }).why, 'address')
  assert.strictEqual(g.clJudge(b, 'caladan', 'caladan', { [PELLET]: 1 }).why, 'none')
  assert.strictEqual(g.clJudge(b, 'arrakis', 'arrakis', { [PELLET]: 1, 'minecraft:dirt': 1 }).why, 'goods')
  assert.strictEqual(g.clJudge(b, 'arrakis', 'arrakis', { [PELLET]: 17 }).why, 'goods', 'too many goods are swallowed')
  let got = g.clJudge(b, 'arrakis', ' Arrakis ', { [PELLET]: 10 })
  assert(got.order.key == 'fuel' && got.full === false)
  b.part.fuel = got.part
  assert.strictEqual(g.clJudge(b, 'arrakis', 'arrakis', { [PELLET]: 7 }).why, 'goods')
  assert.strictEqual(g.clJudge(b, 'arrakis', 'arrakis', { [PELLET]: 6 }).full, true)
  assert.deepStrictEqual(plain(g.clShare(g.clOrder('fuel'), { [PELLET]: 12 }, { [PELLET]: 10 })), { [PELLET]: 16 })
  assert.deepStrictEqual(plain(g.clMissing(g.clOrder('fuel'), { [PELLET]: 12 })), [[PELLET, 4]])

  // the flight: four different marks, each a real stretch away
  const marks = plain(g.clMarks(100, -40, 0.7))
  assert.strictEqual(marks.length, 4)
  marks.reduce((a, m) => { const far = Math.hypot(m[0] - a[0], m[1] - a[1]); assert(far > 120 && far < 260, 'marks ' + far + ' blocks apart'); return m }, [100, -40])
  assert(!g.clAloft(false, 70, 64) && g.clAloft(true, 65, 64) && g.clAloft(false, 90, 64), 'walking counts as flying')

  // the defence
  assert.deepStrictEqual([g.clRaiders(0, 1), g.clRaiders(1, 1), g.clRaiders(0, 3)], [3, 4, 7])
  const run = more => Object.assign({ wave: 0, next: 20, from: 0, gone: 0 }, more)
  assert.strictEqual(g.clStep(run(), 5, 0, 1, true), 'wait')
  assert.strictEqual(g.clStep(run(), 20, 0, 1, true), 'wave')
  assert.strictEqual(g.clStep(run({ wave: 1 }), 30, 2, 1, true), 'wait')
  assert.strictEqual(g.clStep(run({ wave: 2 }), 60, 0, 1, true), 'won')
  assert.strictEqual(g.clStep(run({ wave: 2 }), 60, 1, 1, true), 'wait', 'won with raiders left')
  assert.strictEqual(g.clStep(run({ wave: 2 }), 60, 0, 0, true), 'wait', 'won by leaving')
  assert.strictEqual(g.clStep(run({ gone: 30 }), 60, 0, 0, true), 'lost')
  assert.strictEqual(g.clStep(run(), 60, 0, 1, false), 'lost')
  assert.strictEqual(g.clStep(run(), 601, 1, 1, true), 'lost')
}

function texts(g) {
  const used = new Set(Array.from(GAME.matchAll(/T[RO]\('(cl\.[\w.]+[a-z])'/g), m => m[1]).concat(Array.from(GAME.matchAll(/(?:dvButton\(|\? |: )'(cl\.[\w.]*[a-z])'/g), m => m[1])))
  Array.from(GAME.matchAll(/clNo\(p, '(\w+)'\)/g), m => used.add('cl.no.' + m[1]))
  ;['port', 'none', 'goods', 'address'].forEach(k => used.add('cl.no.' + k))
  g.CL_LOOPS.forEach(l => used.add('cl.loop.' + l))
  g.CL_ORDERS.forEach(o => { used.add('cl.order.' + o.key); used.add('cl.do.' + o.key); if (o.kind != 'parcel') used.add('cl.button.' + o.kind) })
  const holes = t => (t.match(/%(\d)\$s/g) || []).sort().join()
  LANGS.forEach(([l, d]) => {
    used.forEach(k => assert(d['dune.' + k], l + ' has no text ' + k))
    Object.keys(d).filter(k => k.startsWith('dune.cl.')).forEach(k => {
      assert(used.has(k.slice(5)), 'text nobody shows: ' + k)
      assert.strictEqual(holes(d[k]), holes(LANGS[1][1][k]), l + ' ' + k)
      if (l != 'en_us' && d[k].length > 14) assert.notStrictEqual(d[k], LANGS[1][1][k], l + ' ' + k + ' is still in English')
    })
  })
}

// ---------- the game ----------
const AIR = { id: 'minecraft:air', isEmpty: () => true, getCount: () => 0 }
const pack = (address, goods) => {
  const st = { id: 'create:cardboard_package_12x12', n: 1, address, isEmpty: () => st.n <= 0, getCount: () => st.n, shrink: k => { st.n -= k } }
  st.box = Object.keys(goods).map(id => ({ id, isEmpty: () => false, getCount: () => goods[id] })).concat([AIR])
  return st
}
function play(defect) {
  const w = makeWorld(5)
  let port = 'arrakis', towns = []
  const MORE = () => ({
    TRADE_REACH: 8, dvAtTerminal: () => port, crsTowns: () => towns, CRS_CLEAR: 110, CampHeightmap: {},
    dvTellraw: (s, p, parts) => { JSON.stringify(parts); assert(parts.every(x => x !== undefined && !(x && x.component))) }, dvButton: (k, c, cmd) => ({ translate: k, clickEvent: cmd }), ctItem: id => ({ translate: id }),
    indWay: () => 'north', attribut: (id, v) => `{id:"${id}",base:${v}d}`,
    opsCmd: (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`), opsLoaded: (s, at) => w.loaded(at.x, at.z),
    opsBlockId: (s, dim, x, y, z) => s.getLevel(dim).getBlock(x, y, z).id,
    Java: { loadClass: () => ({ isPackage: st => !!st.box, getAddress: st => st.address, getContents: st => ({ getSlots: () => st.box.length, getStackInSlot: i => st.box[i] }) }) }
  })
  const FILES = ['dune_createlife_engine.js', 'dune_createlife.js'], CALLS = ['clCard', 'clGive', 'clFlight', 'clHold', 'clSwitch', 'clLoad', 'clSkip', 'clAgain', 'clParcel', 'clParcelTake', 'clMenuRow', 'clMem']
  let api, g, s
  const load = a => { api = a; g = a.g; s = a.s; if (defect) vm.runInContext(defect, a.ctx) }
  load(boot(w, FILES, CALLS, MORE()))
  const person = (n, x, z) => { const p = player(w, n, x, z); p.server = s; p.mainHandItem = AIR; p.level = Object.assign(s.getLevel('dune:arrakis')); p.isFallFlying = () => !!p.wing; return p }
  const p = person('p0', 0, 0), q = person('p1', 5, 0)
  const told = (who, k) => { const yes = who.told.includes('cl.' + k); who.told.length = 0; return yes }
  const book = who => g.clLoad(s).who['id-' + who.username]
  const give = (who, address, goods) => { who.mainHandItem = pack(address, goods); g.clGive(s, who); return who.mainHandItem.n == 0 }
  const PELLET = 'createaddition:biomass_pellet'

  // closed by default: nothing is taken
  g.clMenuRow(s, p)
  assert(!give(p, 'arrakis', { [PELLET]: 16 }) && told(p, 'no.closed'), 'open before /dune_works on')
  g.clFlight(s, p); assert(told(p, 'no.closed'))
  g.clHold(s, p); assert(told(p, 'no.closed'))
  g.clSwitch(s, p, true)
  g.clCard(s, p); g.clMenuRow(s, p)

  // parcels
  p.mainHandItem = AIR; g.clGive(s, p); assert(told(p, 'no.parcel'))
  assert(!give(p, 'caladan', { [PELLET]: 16 }) && told(p, 'no.address'))
  port = null
  assert(!give(p, 'arrakis', { [PELLET]: 16 }) && told(p, 'no.port'))
  port = 'arrakis'
  assert(!give(p, 'arrakis', { 'minecraft:dirt': 1 }) && told(p, 'no.goods'), 'a refused parcel is lost')
  assert(give(p, 'arrakis', { [PELLET]: 10 }))
  assert.strictEqual(book(p).part.fuel[PELLET], 10)
  assert.strictEqual(book(q).part.fuel[PELLET], 10, 'the friend nearby gets nothing')
  assert(give(p, 'Arrakis', { [PELLET]: 6 }) && told(p, 'finished'))
  assert(p.items['create:blaze_cake'] == 4 && !q.items['create:blaze_cake'] && told(q, 'finished'), 'the gift goes to the deliverer only')
  assert(!give(p, 'arrakis', { [PELLET]: 16 }) && p.items['create:blaze_cake'] == 4, 'an order is paid twice')
  g.clCard(s, p)
  // for the villages
  p.mainHandItem = pack('Tabr', { 'minecraft:bread': 8 })
  assert.deepStrictEqual(plain(g.clParcel(p.mainHandItem)), { address: 'tabr', goods: { 'minecraft:bread': 8 } })
  assert(g.clParcelTake(p, 'tabr', { 'minecraft:bread': 4 }) === null && p.mainHandItem.n == 1)
  assert(g.clParcelTake(p, 'tabr', { 'minecraft:bread': 8 })['minecraft:bread'] == 8 && p.mainHandItem.n == 0)
  assert.strictEqual(g.clParcel(AIR), null)

  // the flight
  p.told.length = 0; g.clFlight(s, p); assert(told(p, 'no.none'), 'a locked order starts')
  ;['soil', 'rations', 'wing'].forEach(k => g.clSkip(s, p, k))
  p.told.length = 0; g.clFlight(s, p)
  assert(told(p, 'fly.start'))
  const marks = plain(book(p).fly.marks), stands = m => tagged(w, 'cl_beacon').filter(b => b.alive && Math.hypot(b.x - m[0], b.z - m[1]) < 2).length
  seconds(w, api, 2); assert.strictEqual(tagged(w, 'cl_beacon').length, 0, 'a beacon on ground that is not loaded')
  p.x = marks[0][0] - 40; p.z = marks[0][1]; seconds(w, api, 2)
  assert(tagged(w, 'cl_beacon').length === 1 && stands(marks[0]) === 1 && /dune:survey_beacon/.test(tagged(w, 'cl_beacon')[0].summoned), 'one beacon at the mark ahead')
  p.x = marks[0][0]; p.z = marks[0][1]; seconds(w, api, 2)
  assert.strictEqual(book(p).fly.at, 0, 'a walker takes a mark')
  p.wing = true; seconds(w, api, 1); p.wing = false
  assert.strictEqual(book(p).fly.at, 1)
  seconds(w, api, 1); assert(!stands(marks[0]), 'the beacon stays at a mark that is passed')
  p.x = marks[1][0] - 40; p.z = marks[1][1]; seconds(w, api, 1)
  assert(tagged(w, 'cl_beacon').length === 1 && stands(marks[1]) === 1, 'the beacon does not move to the next mark')
  load(restart(w, FILES, CALLS, MORE()))
  w.players.forEach(x => { x.server = s })
  marks.slice(1).forEach(m => { p.x = m[0]; p.z = m[1]; p.y = GROUND + 30; seconds(w, api, 2) })
  p.y = GROUND
  seconds(w, api, 1)
  assert.strictEqual(tagged(w, 'cl_beacon').length, 0, 'a beacon is left behind')
  assert(told(p, 'finished') && p.items['minecraft:amethyst_shard'] == 4 && !book(p).fly, 'the flight is lost at a restart')

  // the defence
  p.x = 0; p.z = 0
  g.clHold(s, p); assert(told(p, 'no.none'))
  ;['steel', 'rounds'].forEach(k => { g.clSkip(s, p, k); g.clSkip(s, q, k) })
  g.clHold(s, p); assert(told(p, 'no.crate'))
  w.blocks[`3,${GROUND},3`] = { id: 'create:packager' }
  w.peaceful = true; g.clHold(s, p); assert(told(p, 'no.peaceful'), 'won without a raider'); w.peaceful = false
  towns = [[50, 0]]; g.clHold(s, p); assert(told(p, 'no.town'), 'a fight inside a colony'); towns = []
  g.clHold(s, p); assert(told(p, 'hold.start'))
  g.clHold(s, p); assert(told(p, 'no.busy'))
  const armed = () => tagged(w, 'cl_raider').filter(e => /breaching_tool/.test(e.summoned)).length
  const raiders = () => tagged(w, 'cl_raider')
  seconds(w, api, 15); assert.strictEqual(raiders().length, 0)
  seconds(w, api, 8); assert.strictEqual(raiders().length, 5, 'two players, first wave')
  assert.strictEqual(armed(), 1, 'one raider of the wave holds the breaching tool')
  raiders().forEach(en => kill(w, api, en)); seconds(w, api, 3)
  assert.strictEqual(raiders().length, 6)
  // a raider saved with the world does not come back after a restart
  const ghost = raiders()[0]
  raiders().forEach(en => kill(w, api, en)); seconds(w, api, 3)
  assert(told(p, 'finished') && book(p).done.includes('hold') && book(q).done.includes('hold'), 'the defence is not won')
  assert(p.items['minecraft:gunpowder'] == 16 && w.blocks[`3,${GROUND},3`])
  api.join(ghost); assert.strictEqual(raiders().length, 0, 'an old raider comes back')
  // lost when everybody leaves; the raiders go too
  const r = person('p2', 0, 0)
  ;['fuel', 'steel', 'rounds'].forEach(k => g.clSkip(s, r, k))
  g.clHold(s, r); seconds(w, api, 23)
  assert(raiders().length > 0)
  ;[p, q, r].forEach(x => { x.x = 90 })
  seconds(w, api, 32)
  assert(told(r, 'hold.lost') && raiders().length == 0 && !book(r).done.includes('hold'), 'a defence nobody holds')
  assert(w.blocks[`3,${GROUND},3`], 'a machine was destroyed')
  // nothing runs when nothing is due
  const walks = w.walks; seconds(w, api, 30); assert.strictEqual(w.walks, walks, 'entities are searched for nothing')
  g.clSwitch(s, p, false); g.clAgain(s, p)
  assert(!give(p, 'arrakis', { [PELLET]: 1 }))
  // the names of the worlds are in the files of dune_voyages and dune_enfeil
  assert.deepStrictEqual(w.bad.filter(x => !/^no text: voyage\.dest\.(arrakis|caladan|giedi|kaitain)$/.test(x)), [])
}

function engine(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(read('server_scripts/dune_createlife_engine.js'), ctx)
  if (defect) vm.runInContext(defect, ctx)
  return vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)
}
// the page of the guide says the numbers of the rules, in every language (tools/works_guide.py)
function guide(g) {
  LOCALES.forEach(l => {
    const page = JSON.parse(read(`assets/dune/patchouli_books/guide/${l}/entries/ressources.json`)).pages.find(p => p.anchor == 'works')
    assert(page, l + ': no page of the works')
    assert.deepStrictEqual((page.text.match(/\$\(l\)\d+/g) || []).map(t => Number(t.slice(4))), [g.CL_ORDERS.length, g.CL.marks, g.CL.waves.length], l)
  })
}
rules(engine()); texts(engine()); guide(engine()); play()

const over = body => `{ const old = clRecipes; clRecipes = function () { const l = old(); ${body}; return l } }`
const RULE_DEFECTS = {
  'netherrack gives two magma blocks back': over(`l.push(clR('crushing', [{ item: 'minecraft:netherrack' }], [{ id: 'minecraft:magma_block', count: 2 }]))`),
  'amethyst gives four quartz back': over(`l.push(clR('crushing', [{ item: 'minecraft:amethyst_shard' }], [{ id: 'minecraft:quartz', count: 4 }]))`),
  'the fertiliser asks for coral': over(`l[1].ingredients.push({ item: 'minecraft:tube_coral' })`),
  'the wing recipe is gone': over('l.splice(2, 1)'),
  'the netherrack recipe is gone': over('l.splice(0, 1)'),
  'an order asks for a gift': `CL_ORDERS[2].wants['minecraft:melon_seeds'] = 1`,
  'an order waits for itself': `CL_ORDERS[4].after = 'survey'`,
  'excess goods are swallowed': `clAdd = function (o, part, goods) { return clShare(o, part, goods) }`.replace('clAdd =', 'CL_ORDERS[0].wants["createaddition:biomass_pellet"] = 32; var x ='),
  'the marks are on the spot': 'CL.leg = 1; CL.bend = 0',
  'walking counts as flying': 'CL.high = 0'
}
const GAME_DEFECTS = {
  'no beacon': 'clBeacon = () => {}',
  'beacons are never removed': 'clBeacon = (old => (s, u, f) => { if (f) old(s, u, f) })(clBeacon)',
  'open from the start': `clLoad = (old => s => Object.assign(old(s), { open: true }))(clLoad)`,
  'the friend gets nothing': 'CL.share = -1',
  'raiders are not counted': 'clRaidersOf = () => []',
  'old raiders come back': 'clHoldStop = (old => (s, run) => { old(s, run); clMem.hold.some = () => true })(clHoldStop)',
  'the gift is paid twice': 'clEnd = (old => (s, st, p, o, gift) => { old(s, st, p, o, gift); st.who[clUid(p)].done = [] })(clEnd)',
  'a colony is no matter': 'crsTowns = () => []'
}
const seen = (what, fn) => { let ok = false; try { fn() } catch (err) { ok = true } assert(ok, 'defect not seen: ' + what) }
seen('a guide with an old number', () => guide(engine('CL.marks = 5')))
Object.keys(RULE_DEFECTS).forEach(k => seen(k, () => rules(engine(RULE_DEFECTS[k]))))
Object.keys(GAME_DEFECTS).forEach(k => seen(k, () => play(GAME_DEFECTS[k])))
console.log(`createlife: 5 recipes, ${engine().CL_ORDERS.length} orders, 11 languages, ${Object.keys(RULE_DEFECTS).length + Object.keys(GAME_DEFECTS).length + 1} defects seen`)
