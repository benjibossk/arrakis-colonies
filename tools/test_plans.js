// Rules of the rare plans (dune_plans_engine.js), and what they close: never something a quest asks for.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs'), dir = path.join(root, 'server_scripts')
const ctx = vm.createContext({})
vm.runInContext(fs.readFileSync(path.join(dir, 'dune_plans_engine.js'), 'utf8') +
  ';this.api={PLANS,PLAN_NEED,PLAN_PRICE,PLAN_PLACES,plansNew,plansRepair,planCount,planOpen,planMissing,planAdd,planPick,plansAt,planSearchNo,planSearch,planBuyNo,planBuy}', ctx)
const E = ctx.api
let failed = 0
const test = (name, fn) => { try { fn() } catch (err) { failed++; console.log('FAIL ' + name + ': ' + err.message) } }
const all = Object.keys(E.PLANS)

test('every plan has two paths, every place gives something', () => {
  all.forEach(k => {
    assert.ok(E.PLANS[k].at.length >= 2 && E.PLANS[k].sells, k)
    E.PLANS[k].at.forEach(at => assert.ok(at == 'flyer' || E.PLAN_PLACES[at], at))
  })
  Object.keys(E.PLAN_PLACES).forEach(at => {
    assert.ok(E.plansAt(at).length > 0, at)
    assert.ok(fs.existsSync(path.join(root, 'data/dune/tags/worldgen/structure', E.PLAN_PLACES[at] + '.json')), 'tag ' + at)
  })
})
test('searching alone opens all, one place a day, never twice the same', () => {
  const st = E.plansNew(), team = ['a']
  let day = 0
  while (E.planMissing(st, team).length) {
    day++
    const before = all.reduce((n, k) => n + E.planCount(st, team, k), 0)
    const got = E.planSearch(st, team, 'fort', 'p' + day, day, 0.5)
    assert.ok(got)
    assert.strictEqual(all.reduce((n, k) => n + E.planCount(st, team, k), 0), before + 1)
    assert.strictEqual(E.planSearch(st, team, 'fort', 'q' + day, day, 0.5), null)
    assert.ok(day < 100)
  }
  assert.strictEqual(day, all.length * E.PLAN_NEED)
  assert.strictEqual(E.planSearchNo(st, team, 'new', day + 1), 'known')
  const two = E.plansNew()
  E.planSearch(two, team, 'fort', 'x', 1, 0)
  assert.strictEqual(E.planSearchNo(two, team, 'x', 2), 'searched')
})
test('a place first gives its own plans, and finishes the one begun', () => {
  const st = E.plansNew()
  const a = E.planSearch(st, ['a'], 'station', '1', 1, 0.9), b = E.planSearch(st, ['a'], 'station', '2', 2, 0), c = E.planSearch(st, ['a'], 'station', '3', 3, 0)
  assert.ok(E.plansAt('station').indexOf(a.plan) >= 0)
  assert.ok(a.plan == b.plan && b.plan == c.plan && c.now == 3)
})
test('the legacy gives one more', () => assert.strictEqual(E.planSearch(E.plansNew(), ['a'], 'fort', 'x', 1, 0, true).now, 2))
test('the team shares, the one who leaves keeps, the newcomer learns', () => {
  const st = E.plansNew()
  E.planAdd(st, ['a', 'b'], 'manta', 3)
  assert.ok(E.planOpen(st, ['b'], 'manta'))
  assert.ok(!E.planOpen(st, ['c'], 'manta'))
  assert.ok(E.planOpen(st, ['c', 'a'], 'manta'))
})
test('the leader: reputation, money, days', () => {
  const st = E.plansNew(), t = ['a']
  assert.strictEqual(E.planBuyNo(st, t, 'manta', 24, 999, 1), 'rep')
  assert.strictEqual(E.planBuyNo(st, t, 'manta', 25, 119, 1), 'money')
  assert.strictEqual(E.planBuyNo(st, t, 'manta', 25, 120, 1), null)
  E.planBuy(st, t, 'manta', 1)
  assert.strictEqual(E.planBuyNo(st, ['a', 'b'], 'loader', 99, 999, 3), 'wait')
  assert.strictEqual(E.planBuyNo(st, t, 'loader', 99, 999, 4), null)
  E.planAdd(st, t, 'manta', 2)
  assert.strictEqual(E.planBuyNo(st, t, 'manta', 99, 999, 9), 'known')
})
test('a clock set back does not close the shop', () => {
  const st = E.plansNew(); E.planBuy(st, ['a'], 'manta', 50)
  assert.strictEqual(E.planBuyNo(st, ['a'], 'manta', 100, 999, 51), 'wait')
  assert.strictEqual(E.planBuyNo(st, ['a'], 'manta', 100, 999, 3), null)
})
test('a broken archive is mended', () => {
  const st = E.plansRepair({ of: { a: { f: { manta: 99, nothing: 2, loader: 'x' }, s: 'no' }, b: null } })
  assert.strictEqual(E.planCount(st, ['a'], 'manta'), 3)
  assert.strictEqual(Object.keys(st.of.a.f).length, 1)
  assert.strictEqual(E.planSearchNo(st, ['a', 'b'], 'x', 1), null)
  assert.strictEqual(JSON.stringify(E.plansRepair(null)), '{"of":{}}')
})
test('no quest asks for what a plan closes', () => {
  const book = []
  const walk = d => fs.readdirSync(d).forEach(f => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/chapters/.test(p)) book.push(fs.readFileSync(p, 'utf8')) })
  walk(path.join(__dirname, '../server/config/ftbquests/quests'))
  assert.ok(book.length > 3, 'chapters found')
  ;['createaddition:modular_accumulator', 'createaddition:portable_energy_interface', 'createbigcannons:quickfiring_mechanism', 'createbigcannons:cannon_loader',
    'createbigcannons:proximity_fuze', 'dune_ships:manta', 'dune_ships:worm_tractor', 'dune_ships:troop_transport'].forEach(id => assert.ok(!book.some(b => b.indexOf(id) >= 0), id))
})
test('each plan has its item, its model and its recipe', () => {
  const items = fs.readFileSync(path.join(root, 'startup_scripts/dune_routes.js'), 'utf8'), recipes = fs.readFileSync(path.join(dir, 'dune_recipes.js'), 'utf8')
  all.forEach(k => {
    assert.ok(items.indexOf(`'${k}'`) >= 0, 'item ' + k)
    assert.ok(fs.existsSync(path.join(root, 'assets/dune/models/item/schematic_' + k + '.json')), 'model ' + k)
    assert.ok(recipes.indexOf(`'dune:schematic_${k}'`) >= 0 || new RegExp(`planned\\([^[]*'${k}'`).test(recipes), 'recipe ' + k)
  })
})
test('pay earned on the death screen is given once, with the new body', () => {
  const code = fs.readFileSync(path.join(dir, 'dune_plans.js'), 'utf8').replace(/\r/g, ''), at = code.indexOf('function routesPay'), end = code.indexOf('const planItem')
  assert.ok(at >= 0 && end > at)
  let back = null, data = {}
  const s = { persistentData: { getString: k => data[k] || '', putString: (k, v) => { data[k] = v } } }
  const pay = new Function('Item', 'PlayerEvents', 'console', 'ledAway', 'ledPaid', code.slice(at, end) + ';return routesPay')({ of: (id, n) => n }, { respawned: f => { back = f } }, console, () => {}, () => {})
  const body = alive => ({ uuid: 'u', server: s, got: 0, isAlive: () => alive, give(n) { this.got += n } })
  const dead = body(false), now = body(true), more = body(true)
  pay(dead, 100)
  pay(dead, 30)
  assert.equal(dead.got, 0)
  back({ server: s, player: now })
  assert.equal(now.got, 130)
  back({ server: s, player: more })
  assert.equal(more.got, 0)
})
console.log(failed ? failed + ' failure(s)' : 'plans: all good')
process.exit(failed ? 1 : 0)
