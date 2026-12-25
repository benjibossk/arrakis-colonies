// The town behind the front: rules, then the game on a false server: node tools/test_colonywar.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, Entity, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')
const eq = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)

// ---------- rules ----------
const c = vm.createContext({})
vm.runInContext(read('dune_colonywar_engine.js') + ';this.R = { CW_AIDS, CW_ORDER_MEN, CW_CARE, CW_WAIT, cwNew, cwTurn, cwOrder, cwSlots, cwHas, cwSpare, cwWhy, cwSend, cwKind, cwShip, cwFall, cwWounded, cwAfter, cwHurt, cwBeds, cwHeal, cwHome, cwRise, cwRecall }', c)
const R = c.R, op = { id: 1, day: 3 }, ALL = { blacksmith: 5, guardtower: 5, combatacademy: 5, cook: 5, hospital: 5, builder: 5 }
let d = R.cwTurn(R.cwNew(), op)
const why = (aid, stock, levels, col) => R.cwWhy(d, col || 'c1', aid, 'me', levels || ALL, stock === undefined ? 999 : stock, 10)
assert.strictEqual(why('heavy'), 'order', 'no aid without an order')
assert(R.cwOrder(d, 'c1', 'town') && !R.cwOrder(d, 'c1', 'front') && !R.cwOrder(d, 'c9', 'other'), 'one order, for good')
assert.strictEqual(why('heavy', 999, { blacksmith: 2 }), 'building')
assert.strictEqual(why('fierce', 999, { barracks: 3 }), '', 'one of the two buildings is enough')
assert.strictEqual(why('heavy', 31), 'goods')
assert.strictEqual(why('kitchen', 43), 'goods', 'the town keeps two bread for each citizen')
assert.strictEqual(why('kitchen', 44), '')
R.cwSend(d, 'c1', 'kitchen', 'me')
assert.strictEqual(why('heavy'), 'slots', 'the town order sends one aid')
R.cwOrder(d, 'c2', 'front')
assert.strictEqual(why('kitchen', 999, ALL, 'c2'), 'sent', 'a support counts once for a front')
R.cwSend(d, 'c2', 'heavy', 'me'); assert.strictEqual(why('heavy', 999, ALL, 'c2'), 'sent')
R.cwSend(d, 'c2', 'swift', 'me'); assert.strictEqual(R.cwSlots(d, 'c2'), 0)
R.cwOrder(d, 'c3', 'front'); assert.strictEqual(why('fierce', 999, ALL, 'c3'), 'queue')
eq([1, 2, 1, 3, 4].map(q => R.cwKind(d, q, 'me')), ['heavy', 'swift', 'heavy', '', ''], 'a squad keeps its kind when it stands again')
assert.strictEqual(R.cwKind(d, 5, 'other'), '')
R.cwSend(d, 'c3', 'fierce', 'me')
R.cwTurn(d, { id: 1, day: 9 })
eq([d.by, d.squads, d.next], [{}, {}, { me: ['fierce'] }], 'a paid squad waits for the next operation')
R.cwOrder(d, 'c1', 'town')
eq(R.cwShip(d, 'c1', { bread: 32, water: 8, sheet: 48 }, { bread: 4, water: 8, sheet: 0 }, { bread: 10 }, { bread: 30, water: 50, sheet: 20 }, 10), { bread: 10, sheet: 20 }, 'only what is missing, above the reserve')
eq(R.cwShip(d, 'c1', { bread: 32 }, { bread: 4 }, { bread: 28 }, { bread: 999 }, 0), {}, 'not twice')
// the wounded
eq([0, 2, 3, 12, 99].map(n => R.cwWounded(n, false)), [0, 0, 1, 4, 6])
eq([0, 1, 3, 12].map(n => R.cwWounded(n, true)), [0, 0, 2, 6])
for (let i = 0; i < 12; i++) R.cwFall(d, 'me')
eq(R.cwAfter(d, { x: 1, z: 2 }, 5), { me: 4 }); eq(R.cwAfter(d, { x: 1, z: 2 }, 5), {}, 'once')
assert(R.cwHurt(d, 'me', 5 + R.CW_WAIT) && !R.cwHurt(d, 'me', 6 + R.CW_WAIT), 'they do not wait for ever')
const rich = { bread: 999, water: 999 }
assert.strictEqual(R.cwHeal(d, 'me', 'c1', 4, 5, rich, 5), 0, 'they walk first')
d.hurt.me.walking = true
assert.strictEqual(R.cwHeal(d, 'me', 'c1', 4, 5, { bread: 3, water: 9 }, 5), 0, 'care is paid')
assert.strictEqual(R.cwHeal(d, 'me', 'c1', 4, 1, rich, 5), 2, 'two beds for each level')
assert.strictEqual(R.cwHeal(d, 'me', 'c1', 4, 1, rich, 5), 0, 'full')
assert.strictEqual(R.cwHeal(d, 'me', 'c1', 1, 5, rich, 5), 1, 'only those who are near')
assert.strictEqual(R.cwHome(d, 'me', 4, 5), 1); assert.strictEqual(R.cwHome(d, 'me', 4, 5), 0)
eq([R.cwRecall(d, 'c1', 5), R.cwRecall(d, 'c1', 6), R.cwRecall(d, 'c1', 6)], [0, 1, 0], 'three healed make one order, once')
// No endless soldiers: orders spent, all fallen, best care, again and again
{
  let e = R.cwNew(), orders = 100, spent = 0
  for (let k = 1; k <= 400 && orders > 0; k++) {
    R.cwTurn(e, { id: k, day: k * 4 }); R.cwOrder(e, 'c1', 'front'); R.cwSend(e, 'c1', 'surgeons', 'me')
    let use = Math.min(3, orders)
    orders -= use; spent += use
    for (let i = 0; i < use * 3; i++) R.cwFall(e, 'me')
    R.cwAfter(e, { x: 0, z: 0 }, k * 4)
    if (e.hurt.me) { e.hurt.me.walking = true; R.cwHeal(e, 'me', 'c1', 9, 5, rich, k * 4) }
    orders += R.cwRecall(e, 'c1', k * 4 + 3)
  }
  assert(orders == 0 && spent <= 300, 'the army runs out: ' + spent + ' squads from 100 orders')
}

// a new cycle: the war starts again at day 0, what waits keeps the time it had left
{
  const e = R.cwNew()
  e.hurt.me = { op: 'x', n: 3, until: 42, walking: true }; e.beds.c1 = [{ n: 3, ready: 43 }]; e.marks.c1 = { until: 41 }
  c.cwRestart(e, 40)
  eq([e.hurt.me.until, e.beds.c1[0].ready, e.marks.c1.until], [2, 3, 1])
  assert.strictEqual(c.cwRecall(e, 'c1', 2), 0); assert.strictEqual(c.cwRecall(e, 'c1', 3), 1)
}

// ---------- game ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_company_engine.js', 'dune_colonywar_engine.js', 'dune_war_engine.js', 'dune_colonywar.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js', 'dune_company.js']
const NAMES = ['cwCard', 'cwDecide', 'cwAid', 'cwSendGoods', 'cwFetch', 'cwCall', 'cwArrive', 'cwBack', 'cwRevived', 'cwFell', 'cwGet', 'cwPut', 'cwTest', 'cwRacks', 'cwMine', 'CW_TROOPS', 'FRONT_SQUADS', 'FRONT_NEEDS',
  'frontForceOpen', 'frontHandIn', 'frontCard', 'frontNextWave', 'frontEnd', 'frontReopen', 'frontMem', 'warGet', 'warPut']
const w = makeWorld(5), BREAD = 'minecraft:bread', WATER = 'legendarysurvivaloverhaul:purified_water_bottle', IRON = 'minecraft:iron_ingot', ORDER = 'dune:muster_atreides'
const slots = [] // what the racks hold: [id, count]
const inv = { getSlots: () => slots.length, getStackInSlot: i => ({ id: slots[i][0], isEmpty: () => slots[i][1] <= 0, getCount: () => slots[i][1] }),
  extractItem(i, n, sim) { const k = Math.min(n, 64, slots[i][1]); if (!sim) slots[i][1] -= k; return { getCount: () => k } } }
const has = id => slots.filter(x => x[0] == id).reduce((n, x) => n + x[1], 0)
const pos = (x, y, z) => ({ getX: () => x, getY: () => y, getZ: () => z })
const people = [1, 2, 3, 4].map(() => ({ sat: 20, moods: {}, getSaturation() { return this.sat }, setSaturation(v) { this.sat = v }, getCitizenHappinessHandler() { return { addModifier: m => { this.moods[m.id] = m } } } }))
Object.defineProperty(Entity.prototype, 'level', { get() { return { server: this.w.server } } })
const towns = [] // { id, x, z, owner, buildings: [[type, level]] }
const colony = t => ({
  getID: () => t.id, getCenter: () => pos(t.x, 70, t.z), getPermissions: () => ({ getOwner: () => t.owner, getRank: id => ({ isColonyManager: () => t.owner == id }) }),
  getServerBuildingManager: () => ({ getBuildings: () => ({ values: () => t.buildings.map(b => ({ getBuildingLevel: () => b[1], getPosition: () => pos(t.x, 70, t.z),
    getBuildingType: () => ({ getRegistryName: () => ({ getPath: () => b[0] }) }), getContainers: () => [pos(t.x + 5, 70, t.z), pos(t.x + 5, 70, t.z), pos(t.x + 6, 70, t.z)] })) }) }),
  getCitizenManager: () => ({ getCurrentCitizenCount: () => people.length, getCitizens: () => people })
})
const extra = { Java: { loadClass: n => /BlockPos/.test(n) ? function (x, y, z) { this.x = x; this.y = y; this.z = z }
  : /IColonyManager/.test(n) ? { getInstance: () => ({ getColonies: () => towns.map(colony) }) }
  : /ExpirationBased/.test(n) ? function (id, weight, value, days) { this.id = id; this.value = value.v; this.days = days; this.on = false; this.reset = () => { this.on = true } }
  : /StaticHappiness/.test(n) ? function (v) { this.v = v } : {} } }
let api, g, s
const p = player(w, 'p0', 1000, 1000)
const spy = [] // every command, also after a restart
const hook = a => { api = a; g = a.g; s = a.s; p.server = s; const run = s.runCommandSilent; s.runCommandSilent = t => { spy.push(t); run(t) } }
hook(boot(w, FILES, NAMES, extra))
const said = k => { const yes = p.told.indexOf('cw_' + k) >= 0; p.told.length = 0; return yes }
eq(g.CW_TROOPS.slice().sort(), Object.keys(g.FRONT_SQUADS).map(h => g.FRONT_SQUADS[h][0]).filter((t, i, l) => l.indexOf(t) == i).sort(), 'the troops of the wounded')
const f = () => g.warGet(s).front
const deliver = id => g.frontHandIn(s, p, { id: id, get count() { return p.items[id] || 0 }, set count(n) { p.items[id] = n } })
function open() {
  g.frontForceOpen(s, p, 'atreides', 'imperial_basin'); seconds(w, api, 3)
  const site = JSON.parse(w.data.dune_front_site)
  p.x = site.x; p.z = site.z; seconds(w, api, 6)
  return site
}
const battle = () => { g.frontMem.bat = { wave: 0, gunT: 0, mark: 1, b: { n: 1, mult: 1 }, ids: [p.uuid] } }

// without a colony: told so, and the front goes on as before
g.cwCard(s, p); assert(said('none'))
g.cwDecide(s, p, 'town'); assert(said('no.town'))
let site = open()
p.items[ORDER] = 1; deliver(ORDER); seconds(w, api, 1)
assert.strictEqual(f().squads.length, 1)
{
  battle()
  const st = g.warGet(s); Object.keys(st.front.have).forEach(k => { st.front.have[k] = 99 })
  tagged(w, 'dfq' + st.front.squads[0].id).forEach(en => kill(w, api, en))
  g.frontEnd(s, st, 'lost'); seconds(w, api, 1)
  assert(!g.cwGet(s).hurt[p.uuid] && !said('wounded'), 'no wounded to carry for one who has no town')
}

// a town: far, no order, no building
towns.push({ id: 1, x: 1010, z: 1000, owner: p.uuid, buildings: [['townhall', 3], ['warehouse', 2], ['blacksmith', 3], ['cook', 3], ['hospital', 2]] })
w.blocks['1015,70,1000'] = { id: 'minecolonies:blockminecoloniesrack', box: { getInventory: () => inv } }
w.blocks['1016,70,1000'] = { id: 'minecraft:chest', box: null }
slots.push([IRON, 64], [IRON, 6], [BREAD, 64], [BREAD, 40], [WATER, 40])
w.data.war = undefined; w.data.dune_colonywar = ''
site = open()
g.cwDecide(s, p, 'front'); assert(said('no.far'))
p.x = 1000; p.z = 1000
g.cwAid(s, p, 'heavy'); assert(said('no.order'))
assert.strictEqual(g.cwRacks(s, g.cwMine(s, p)).length, 1, 'each rack once, a chest is not a rack')
{ const near = w.loaded; w.loaded = () => false; assert.strictEqual(g.cwRacks(s, g.cwMine(s, p)).length, 0, 'nothing is read on unloaded ground'); w.loaded = near }
g.cwDecide(s, p, 'front'); assert(said('ordered.front'))
assert(people.every(x => x.sat == 14 && x.moods.dune_war.value == 0.7 && x.moods.dune_war.on), 'the citizens eat less')
g.cwDecide(s, p, 'town'); assert(said('no.ordered'))
seconds(w, api, 1); g.cwCard(s, p); g.frontCard(s, p)
g.cwAid(s, p, 'works'); assert(said('no.building'))
g.cwAid(s, p, 'heavy'); assert(said('sent.squad')); assert.strictEqual(has(IRON), 38)
g.cwAid(s, p, 'heavy'); assert(said('no.sent')); assert.strictEqual(has(IRON), 38, 'not paid twice')
g.cwAid(s, p, 'kitchen'); assert(said('sent')); assert.strictEqual(has(BREAD), 80)
g.cwAid(s, p, 'surgeons'); assert(said('no.slots'))
// goods for the front: nothing is made, and asking again gives nothing
const all = id => has(id) + (p.items[id] || 0)
const before = [all(BREAD), all(WATER)]
g.cwSendGoods(s, p); assert(said('shipped'))
eq([all(BREAD), all(WATER)], before)
const held = p.items[BREAD]
assert(held > 0 && held == f().need.bread)
g.cwSendGoods(s, p); assert(said('no.spare')); assert.strictEqual(p.items[BREAD], held)
hook(restart(w, FILES, NAMES, extra))
g.cwAid(s, p, 'heavy'); assert(said('no.sent'), 'a restart changes nothing')

// the squad, the kitchen, the fallen
p.x = site.x; p.z = site.z; seconds(w, api, 6)
p.items[ORDER] = 2; spy.length = 0; deliver(ORDER); deliver(ORDER); seconds(w, api, 1)
const q = f().squads
assert.strictEqual(q.length, 2)
const mods = () => spy.filter(t => /modifier add dune:town_/.test(t))
assert(mods().length == 2 && mods().every(t => t.indexOf('dfq' + q[0].id) > 0), 'one squad wears the armour: ' + mods().join())
battle()
let st = g.warGet(s); Object.keys(st.front.have).forEach(k => { st.front.have[k] = 9 })
g.frontNextWave(s, st, [])
eq([f().have.bread, f().have.water], [9, 9], 'the kitchen feeds them')
assert(f().have.powder < 9)
q.forEach(x => tagged(w, 'dfq' + x.id).forEach(en => kill(w, api, en)))
assert.strictEqual(g.cwGet(s).fell[p.uuid], 6)
// a soldier brought back by a dressing (dune_wargoods.js) is no longer one of the fallen
st = g.warGet(s)
const changed = mods().length
g.cwRevived(s, st.front, q[0]); assert.strictEqual(g.cwGet(s).fell[p.uuid], 5)
g.cwFell(s, st.front, q[0]); assert.strictEqual(g.cwGet(s).fell[p.uuid], 6)
st = g.warGet(s); st.front.state = 'battle'; g.frontEnd(s, st, 'lost'); seconds(w, api, 1)
assert(mods().length > changed, 'a soldier back in the line is of the kind of his squad')
assert(said('wounded'))
eq([g.cwGet(s).hurt[p.uuid].n, g.cwGet(s).marks.c1.result], [2, 'lost'])
assert(people.every(x => x.moods.dune_war.value == 0.6))

// bring them home
w.entities = w.entities.filter(e => !/dune_creatures/.test(e.type))
p.x += 500; g.cwFetch(s, p); assert(said('wounded')); p.x -= 500
g.cwFetch(s, p); assert(said('risen')); seconds(w, api, 1)
const men = () => tagged(w, 'dune_wounded')
assert.strictEqual(men().length, 2)
g.cwFetch(s, p); assert(said('called')); assert.strictEqual(men().length, 2, 'they rise once')
g.cwArrive(s, p, 'beds'); assert(said('no.far'))
hook(restart(w, FILES, NAMES, extra)); assert.strictEqual(men().length, 2, 'they stay after a restart')
p.x = 1000; p.z = 1000
g.cwArrive(s, p, 'beds'); assert(said('called'), 'they were left behind'); assert.strictEqual(has(BREAD), 80 - held)
men().forEach(en => { en.x = 1001; en.z = 1001 })
g.cwArrive(s, p, 'beds'); assert(said('healing'))
eq([men().length, has(BREAD), has(WATER)], [0, 80 - held - 8, 40 - f().need.water - 4])
g.cwArrive(s, p, 'home'); assert(said('no.wounded'))
g.cwBack(s, p); assert(said('no.healed'))
g.cwTest(s, p, 'ready'); said('')
g.cwBack(s, p); assert(said('no.healed'), 'two are not three')
g.cwTest(s, p, 'wounded'); g.cwFetch(s, p); seconds(w, api, 1); said('')
g.cwArrive(s, p, 'beds'); assert(said('healing')); g.cwTest(s, p, 'ready')
const had = p.items[ORDER] || 0
g.cwBack(s, p); assert(said('recalled')); assert.strictEqual(p.items[ORDER], had + 1)
g.cwBack(s, p); assert.strictEqual(p.items[ORDER], had + 1)
g.cwTest(s, p, 'wounded'); g.cwFetch(s, p); seconds(w, api, 1); said('')
g.cwArrive(s, p, 'home'); assert(said('home')); assert(people.every(x => x.moods.dune_war.value == 1.4))
// home: those who lagged behind leave with the others
g.cwTest(s, p, 'wounded'); g.cwFetch(s, p); seconds(w, api, 1); said('')
men()[0].x += 200
g.cwArrive(s, p, 'home'); assert(said('home')); assert.strictEqual(men().length, 0, 'nobody is left without a town')
// those of a record that is gone do not come back
api.join(new Entity(w, 'dune_creatures:atreides_trooper', p.x, 70, p.z, ['dune_wounded', 'dcwold_x']))
assert.strictEqual(men().length, 0)

// the word above the town hall: shown once, taken away, and then the clock rests
seconds(w, api, 11)
const words = () => spy.filter(t => /summon minecraft:text_display/.test(t) && /cw_mark/.test(t)).length
assert.strictEqual(words(), 1)
seconds(w, api, 11); assert.strictEqual(words(), 1)
g.cwTest(s, p, 'won'); seconds(w, api, 11); assert.strictEqual(words(), 2)
assert(spy.some(t => /summon minecraft:firework_rocket/.test(t)))
st = g.warGet(s); st.day += 5; g.warPut(s, st); seconds(w, api, 11)
eq(g.cwGet(s).marks, {})
assert(!spy.some(t => /setblock|fill |destroy/.test(t) && /10[01]\d 70 10/.test(t)), 'no block of the town is touched')
// a battle taken back (restart in the middle of it): nobody fell
site = open(); p.items[ORDER] = 1; deliver(ORDER); seconds(w, api, 1); battle()
tagged(w, 'dfq' + f().squads[0].id).forEach(en => kill(w, api, en))
assert.strictEqual(g.cwGet(s).fell[p.uuid], 3)
st = g.warGet(s); st.front.snap = JSON.parse(JSON.stringify({ squads: st.front.squads, have: st.front.have })); st.front.state = 'battle'; g.frontMem.bat = null
g.frontReopen(s, st); eq(g.cwGet(s).fell, {})
g.cwCard(s, p)
eq(w.bad, [])
console.log('colony war: ok')
