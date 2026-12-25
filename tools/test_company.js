// Companies of the colonies: rules, then the game on a false server: node tools/test_company.js
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')

// ---------- rules ----------
const c = vm.createContext({})
vm.runInContext(read('dune_company_engine.js') + ';this.R = { companyNew, companyRate, companyLeft, companyRaise, companyTurn, companyLeads, companyFell, companyFit, COMPANY_HURT }', c)
const R = c.R
assert.deepStrictEqual([0, 1, 2, 3, 4, 5].map(R.companyRate), [0, 1, 1, 2, 2, 3])
let d = R.companyNew()
assert(R.companyRaise(d, 'c1', 3, 7) && R.companyRaise(d, 'c1', 3, 7) && !R.companyRaise(d, 'c1', 3, 7), 'two a day at level 3')
assert(R.companyRaise(d, 'c2', 1, 7), 'each colony has its own recruits')
assert.strictEqual(R.companyLeft(d, 'c1', 3, 8), 2, 'a new day')
R.companyTurn(d, 'me', 'atreides')
assert.strictEqual(R.companyLeads(d, 'me', 4, 'harkonnen', 1, 8), '', 'only for the House he swore to')
assert.strictEqual(R.companyLeads(d, 'me', 4, 'atreides', 1, 8), 'new')
assert.strictEqual(R.companyLeads(d, 'me', 4, 'atreides', 2, 8), '', 'one squad only')
assert.strictEqual(R.companyLeads(d, 'me', 4, 'atreides', 1, 8), 'yes')
assert(!R.companyFell(d, 'me', 4, 2, 8) && R.companyFell(d, 'me', 4, 1, 8) && !R.companyFell(d, 'me', 4, 1, 8), 'hurt once')
assert.strictEqual(R.companyLeads(d, 'me', 5, 'atreides', 1, 9), '', 'he rests')
assert.strictEqual(R.companyLeads(d, 'me', 5, 'atreides', 1, 8 + R.COMPANY_HURT), 'new')

// ---------- game ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_company_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js', 'dune_company.js']
const NAMES = ['companyLevy', 'companyCard', 'companyOfficer', 'companyGet', 'frontForceOpen', 'frontHandIn', 'frontCard', 'warGet']
const BREAD = 'minecraft:bread', WATER = 'legendarysurvivaloverhaul:purified_water_bottle', ORDER = 'dune:muster_atreides'
const w = makeWorld(5)
let api = boot(w, FILES, NAMES), g = api.g, s = api.s
const p = player(w, 'p0', 1000, 1000)
p.server = s
const said = k => p.told.indexOf('company.' + k) >= 0
g.companyLevy(s, p)
assert(said('no_barracks'))
w.colonies.push({ id: 1, x: 1010, z: 1000, owner: p.uuid, buildings: [['townhall', 5], ['barrackstower', 5], ['barracks', 3]] })
w.colonies.push(null) // one that cannot be read
w.colonies.push({ id: 2, x: 1010, z: 1000, owner: 'someone', buildings: [['barracks', 5]] })
g.companyLevy(s, p)
assert(said('price') && !p.items[ORDER], 'food first')
Object.assign(p.items, { [BREAD]: 100, [WATER]: 40 })
for (let i = 0; i < 4; i++) g.companyLevy(s, p)
assert.deepStrictEqual([p.items[ORDER], p.items[BREAD], p.items[WATER]], [2, 52, 24], 'two squads, paid twice')
assert(said('tomorrow'))
assert(w.bad.length && w.bad.every(m => /a colony was not read/.test(m)))
w.colonies = w.colonies.filter(c => c)
w.bad.length = 0
api = restart(w, FILES, NAMES); g = api.g; s = api.s; p.server = s
g.companyLevy(s, p)
assert.strictEqual(p.items[ORDER], 2, 'a restart gives no recruit')
p.x = 3000; g.companyLevy(s, p); assert(said('far')); p.x = 1000
g.companyCard(s, p)

// the officer: first squad at the front, wounded when it is lost
g.companyOfficer(s, p, 'atreides')
g.frontForceOpen(s, p, 'atreides', 'imperial_basin')
seconds(w, api, 3)
const f = () => g.warGet(s).front
assert(f(), 'an operation')
const site = JSON.parse(w.data.dune_front_site)
p.x = site.x; p.z = site.z
seconds(w, api, 3)
const run = s.runCommandSilent, sent = []
s.runCommandSilent = t => { sent.push(t); run(t) }
p.items[ORDER] = 2
for (let i = 0; i < 2; i++) g.frontHandIn(s, p, { id: ORDER, get count() { return p.items[ORDER] }, set count(n) { p.items[ORDER] = n } })
seconds(w, api, 1)
const q = f().squads
assert.strictEqual(q.length, 2, p.told.slice(-5).join())
assert.strictEqual(sent.filter(t => /dune:officer 0.25/.test(t)).length, 1, 'one squad only')
assert(said('officer.leads'))
const squad = tagged(w, 'dfq' + q[0].id)
assert(squad.length == q[0].men.length, 'they stand')
squad.forEach(en => kill(w, api, en))
assert(said('officer.fell') && g.companyGet(s).officers[p.uuid].hurt > 0)
g.companyCard(s, p)
seconds(w, api, 5)
assert.deepStrictEqual(w.bad, [])
console.log('companies: ok')
