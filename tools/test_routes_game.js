// The side roads played on a false server (tools/routes_world.js): plans, champions, trade, orders.
const fs = require('fs'), path = require('path'), assert = require('assert')
const { makeWorld, boot } = require('./routes_world.js')
const words = JSON.parse(fs.readFileSync(path.join(__dirname, '../server/kubejs/assets/dune/lang/en_us.json'), 'utf8'))
const spoken = new Set()
let failed = 0
function test(name, fn) {
  const w = makeWorld()
  try {
    fn(w)
    assert.deepStrictEqual(w.bad, [])
  } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.stack.split('\n').slice(0, 3).join(' ')) }
  ;(w.keys || []).forEach(k => spoken.add(k))
}
const again = (w, files, names) => { w.later = []; w.tick = 100; return boot(w, files, names) }   // a restart

// ---------- plans ----------
const PF = ['dune_plans_engine.js', 'dune_plans.js'], PN = ['PLANS', 'plansLoad', 'planCount', 'planTeam', 'planGift']
const held = (api, p) => Object.keys(api.g.PLANS).reduce((n, k) => n + api.g.planCount(api.g.plansLoad(api.s), api.g.planTeam(p), k), 0)
test('a search gives one fragment to the team, once', w => {
  w.teams.t = ['id-Ann', 'id-Bob']
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0), b = api.enter('Bob', 'dune:arrakis', 900, 0)
  api.run(a, 'dune_plans search')
  assert.ok(a.told.includes('plan.no.place'))
  w.place = { tag: 'dune:harkonnen_fort', cx: 3, cz: 4 }
  api.run(a, 'dune_plans search'); api.run(a, 'dune_plans search')
  api.ticks(200)
  assert.strictEqual(held(api, a), 1); assert.strictEqual(held(api, b), 1)
  assert.ok(b.told.includes('plan.found'))
  api.run(b, 'dune_plans search'); assert.ok(b.told.includes('plan.no.searched'))
  w.place.cx = 9; api.run(b, 'dune_plans search'); assert.ok(b.told.includes('plan.no.today'))
  w.time += 24000
  const api2 = again(w, PF, PN)
  api2.run(b, 'dune_plans search'); api2.ticks(200)
  assert.strictEqual(held(api2, a), 2)
})
test('two friends searching together get one fragment', w => {
  w.teams.t = ['id-Ann', 'id-Bob']
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0), b = api.enter('Bob', 'dune:arrakis', 0, 0)
  w.wrecks = [{ s: 'live', k: 'harvester_smugglers', x: -5, y: 60, z: -5 }]
  api.run(a, 'dune_plans search'); api.run(b, 'dune_plans search'); api.ticks(200)
  assert.strictEqual(held(api, a), 1)
})
test('leaving, being hurt, dying or disconnecting stops a search and spends nothing', w => {
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0)
  w.place = { tag: 'dune:sietch', cx: 0, cz: 0 }
  w.place.tag = 'dune:ecological_station'
  const tries = [() => { a.x = 40 }, () => { a.hp = 12 }, () => { a.alive = false }, () => api.leave(a)]
  tries.forEach(t => { Object.assign(a, { x: 0, hp: 20, alive: true }); api.run(a, 'dune_plans search'); t(); api.ticks(200); assert.strictEqual(held(api, a), 0) })
  api.enter('Ann'); Object.assign(a, { x: 0, hp: 20, alive: true })
  api.run(a, 'dune_plans search'); api.ticks(200)
  assert.strictEqual(held(api, a), 1)
})
test('the leader sells, the third fragment gives the plan, copies cost paper', w => {
  const api = boot(w, PF, PN), a = api.enter('Ann', 'dune:arrakis', 0, 0)
  a.items['dune:solari'] = 370
  a.rep = 10; api.run(a, 'dune_plans buy manta'); assert.ok(a.told.includes('plan.no.rep')); a.rep = 30
  w.embargo = true; api.run(a, 'dune_plans buy manta'); assert.ok(a.told.includes('plan.no.embargo')); w.embargo = false
  api.run(a, 'dune_plans copy manta'); assert.ok(a.told.includes('plan.no.whole'))
  for (let i = 0; i < 3; i++) { api.run(a, 'dune_plans buy manta'); api.run(a, 'dune_plans buy manta'); w.time += 72000 }
  assert.strictEqual(a.items['dune:solari'], 10); assert.strictEqual(a.items['dune:schematic_manta'], 1)
  api.run(a, 'dune_plans copy manta'); assert.ok(a.told.includes('plan.no.paper'))
  a.items['minecraft:paper'] = 4; api.run(a, 'dune_plans copy manta')
  assert.strictEqual(a.items['dune:schematic_manta'], 2)
  api.run(a, 'dune_plans')
  assert.strictEqual(api.run(a, 'dune_plans give manta'), false)
})
test('no work between two commands', w => {
  const api = boot(w, PF, PN); api.enter('Ann', 'dune:arrakis', 0, 0); api.ticks(1200)
  assert.strictEqual(w.sent.length + w.walks, 0)
})

// ---------- every text said exists ----------
test('texts', w => {
  const lost = Array.from(spoken).filter(k => !/voyage\.dest/.test(k) && !words[k])
  assert.deepStrictEqual(lost, [])
})
console.log(failed ? failed + ' failure(s)' : 'side roads: all good')
process.exit(failed ? 1 : 0)
