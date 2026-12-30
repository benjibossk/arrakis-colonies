// The Water of Life as a poison (dune_water_poison.js, dune_agony.js): node tools/test_water_poison.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const dir = path.join(__dirname, '../server/kubejs/server_scripts')
const read = f => fs.readFileSync(path.join(dir, f), 'utf8')

// the two scripts on a small false game: what is told, taken, run and fought is written down
function world() {
  const w = { day: 3, time: 1000, told: [], run: [], rites: 0, called: 0, rep: [], offered: [], on: {}, near: true }
  const tr = key => ({ key: key, color() { return this } })
  const server = { overworld: () => ({ dayTime: () => w.day * 24000 + 6000 }), runCommandSilent: c => w.run.push(c), players: null, scheduleInTicks: () => 0 }
  const event = name => new Proxy({}, { get: (t, k) => (id, fn) => { if (typeof id == 'function') return; w.on[name + ' ' + k + ' ' + id] = fn } })
  const g = vm.createContext({
    TR: tr, TJ: () => '', ItemEvents: event('item'), BlockEvents: event('block'), ServerEvents: { tick() {}, commandRegistry() {} },
    actAgonies: {}, actAgonyBegin: () => w.rites++, wormRiders: {}, onSand: () => true, wormSand: () => undefined,
    getFaction: p => p.faction, eraLoad: () => ({ era: 1 }), smugNear: () => w.near, dvTellraw: (s, p, parts) => w.offered.push(parts[0]), dvButton: key => key,
    dvCount: (p, id) => p.inv[id] || 0, dvTake: (p, id, n) => { p.inv[id] -= n }, addRep: (p, n) => w.rep.push(n), soundAt() {}, musicMoment() {}
  })
  vm.runInContext(read('dune_water_poison.js') + read('dune_agony.js') + ';this.g = { agonyOffer, agonyFeast, wpOffers, wpMayDraw, wpDrawn, WP }', g)
  const data = {}
  const p = {
    faction: 'smugglers', uuid: 'abcdefgh-1', username: 'P', inv: {}, server: server, x: 0, y: 64, z: 0, cooldown: 0, crouch: true,
    persistentData: {
      getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v }, getInt: k => data[k] || 0, putInt: (k, v) => { data[k] = v },
      getLong: k => data[k] || 0, putLong: (k, v) => { data[k] = v }, remove: k => { delete data[k] }
    },
    tell: t => w.told.push(t.key), addItemCooldown: (id, n) => { p.cooldown = n }, isCrouching: () => p.crouch,
    level: { get time() { return w.time }, dimension: 'dune:arrakis', spawnParticles() {} },
    potionEffects: { add() {} }, distanceToSqr: () => 0
  }
  server.players = { filter: f => [p].filter(f) }
  const item = { count: 1, shrink: n => { item.count -= n } }
  const use = id => { let cancelled = false; w.on['item rightClicked ' + id]({ player: p, item: item, cancel: () => { cancelled = true } }); return cancelled }
  return { w: w, p: p, data: data, item: item, g: g.g, drink: () => use('dune:water_of_life'), hook: () => use('dune:maker_hook') }
}

// ---------- drinking without the rite ----------
let t = world()
t.drink()
assert.deepStrictEqual([t.item.count, t.w.run.length, t.w.rites], [1, 0, 0], 'the first use only warns')
assert.deepStrictEqual(t.w.told, ['wkr.warn'])
for (let i = 0; i < 100; i++) { t.w.time += 4; t.drink() }
assert.deepStrictEqual([t.item.count, t.w.run.length, t.w.told.length, t.p.cooldown], [1, 0, 1, 0], 'a button held for twenty seconds is one use')
t.w.time += t.g.WP.sure + 1
t.drink()
assert.deepStrictEqual([t.item.count, t.w.run.length], [1, 0], 'a warning long past warns again')
t.w.time += 40
t.drink()
assert.strictEqual(t.item.count, 0)
assert.deepStrictEqual(t.w.run, ['damage P 1000 minecraft:magic'], 'the second use kills')
assert.strictEqual(t.w.rites, 0, 'no agony without the rite')

// prepared by the rite: the agony, as before
t = world(); t.data.dune_water = 1
t.drink()
assert.deepStrictEqual([t.item.count, t.w.rites, t.w.run.length], [0, 1, 0])
// who passed it keeps the water
t = world(); t.data.dune_agony = true; t.data.dune_water = 2
t.drink(); t.drink()
assert.deepStrictEqual([t.item.count, t.w.rites, t.w.run.length], [1, 0, 0])

// ---------- a young maker again, once a day ----------
t = world()
assert.ok(!t.hook(), 'a stranger to the rite calls nothing')
t = world(); t.data.dune_agony = true; t.data.dune_water = 2
assert.ok(t.hook(), 'a survivor calls')
assert.ok(t.g.wpMayDraw(t.p))
t.g.wpDrawn(t.p)
assert.ok(!t.g.wpMayDraw(t.p) && !t.hook(), 'once a day: then the hook is a hook again')
t.w.day++
assert.ok(t.g.wpMayDraw(t.p))
assert.ok(/if \(agonyDone\(p\)\) wpDrawn\(p\)/.test(read('dune_agony.js')), 'the day is counted when the maker is taken')
assert.ok(/p\.persistentData\.getInt\('dune_water'\) === 1 \|\| wpMayDraw\(p\)\)\) agonyTaken/.test(read('dune_agony.js')), 'and a survivor can take it')

// ---------- the trade ----------
t = world()
const offers = f => { const l = []; t.g.wpOffers(f, l); return l }
assert.strictEqual(offers('fremen').length, 0)
assert.strictEqual(offers('harkonnen').length, 0)
assert.ok(/buy:\{id:"dune:water_of_life",count:1\},sell:\{id:"dune:solari",count:48\},maxUses:2/.test(offers('smugglers')[0]))
assert.ok(offers('bene_gesserit')[0].includes('count:56'))
assert.ok(Object.values(t.g.WP.sale).every(n => n <= 64), 'one stack')
assert.ok(/wpOffers\(f, list\)/.test(read('dune_factions.js')))

// ---------- the feast again ----------
t = world(); t.data.dune_agony = true; t.p.inv = { 'dunemm:spice': 64 }
t.g.agonyFeast(t.p.server, t.p)
assert.deepStrictEqual([t.p.inv['dunemm:spice'], t.w.rep], [48, [5]], 'the first feast: spice only')
t.g.agonyOffer(t.p)
assert.strictEqual(t.w.offered.length, 0, 'no button without a new water')
t.g.agonyFeast(t.p.server, t.p)
assert.deepStrictEqual([t.p.inv['dunemm:spice'], t.w.told.pop()], [48, 'wkr.feast_water'])
t.p.inv['dune:water_of_life'] = 1
t.g.agonyOffer(t.p)
assert.deepStrictEqual(t.w.offered, ['agony.feast_button'])
t.g.agonyFeast(t.p.server, t.p)
assert.deepStrictEqual([t.p.inv['dunemm:spice'], t.p.inv['dune:water_of_life'], t.w.rep], [32, 0, [5]], 'the water is given, no more standing')
console.log('water poison: ok')
