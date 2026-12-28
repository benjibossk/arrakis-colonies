// The rules, sites and recipes of the goods of Caladan: node tools/test_freight.js
// With DUNE_MODS set to the server folder, the ids of the other mods are looked up in their jars.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process')
const ROOT = path.join(__dirname, '../server/kubejs')
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const NAMES = ['CLD', 'CLD_SITES', 'CLD_CRATES', 'CLD_ROUTES', 'cldRaw', 'cldWeight', 'cldFare', 'cldSpoil', 'cldSettle', 'cldRecipes', 'cldCrafts', 'cldRice', 'cldWine', 'cldFruit', 'cldFish']

// blocks placed by name on an empty world
const world = () => {
  const b = {}
  return { set: (x, y, z, id) => { b[[x, y, z]] = id }, id: (x, y, z) => b[[x, y, z]] || 'minecraft:air' }
}
const O = { x: 0, y: 60, z: 0 }
function terraces(steps, plots, water) {
  const w = world()
  for (let s = 0; s < steps; s++) {
    for (let i = 0; i < plots; i++) w.set(i < 4 ? i : i + 1, 60 + s, s, 'minecraft:farmland')
    if (water !== false) w.set(4, 60 + s, s, 'minecraft:water')
  }
  return w
}
// 24 bushes, the ground falling toward one side
function vineyard(height, count) {
  const w = world()
  for (let i = 0; i < (count || 24); i++) { const x = i % 6, z = Math.floor(i / 6); w.set(x, height(x, z), z, 'minecraft:sweet_berry_bush') }
  return w
}
function orchard(kinds, n) {
  const w = world()
  for (let i = 0; i < (n || 12); i++) w.set(-6 + 4 * (i % 4), 60, -4 + 4 * Math.floor(i / 4), 'minecraft:' + kinds[i % kinds.length] + '_sapling')
  return w
}
function fishery(barrels, ice, roof) {
  const w = world()
  for (let i = 0; i < barrels; i++) { w.set(i, 60, 0, 'minecraft:barrel'); w.set(i, 60, 1, 'minecraft:water') }
  for (let i = 0; i < ice; i++) { w.set(i, 60, 4, 'minecraft:packed_ice'); if (roof !== false) w.set(i, 62, 4, 'minecraft:stone') }
  return w
}

function check(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(read('server_scripts/dune_freight_engine.js') + '\n' + read('server_scripts/dune_freight_sites.js'), ctx)
  if (defect) vm.runInContext(defect, ctx)
  const g = vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)

  // ----- the sites -----
  assert(g.cldRice(terraces(3, 8).id, O).ok, 'three terraces refused')
  assert(!g.cldRice(terraces(2, 8).id, O).ok, 'two steps pass')
  assert(!g.cldRice(terraces(3, 7).id, O).ok, 'seven plots pass')
  assert(!g.cldRice(terraces(3, 8, false).id, O).ok, 'no water passes')
  const dry = terraces(3, 8)
  dry.set(-6, 60, 0, 'minecraft:farmland')
  assert(!g.cldRice(dry.id, O).ok, 'a dry plot passes')

  const south = g.cldWine(vineyard((x, z) => 63 - z).id, O)
  assert(south.ok && south.blend == 'sun', 'south slope: ' + JSON.stringify(south))
  assert.strictEqual(g.cldWine(vineyard((x, z) => 63 - Math.min(3, x)).id, O).blend, 'dawn')
  assert.strictEqual(g.cldWine(vineyard((x, z) => 60 + z).id, O).blend, 'dusk')
  assert(!g.cldWine(vineyard(() => 60).id, O).ok, 'a flat vineyard passes')
  assert(!g.cldWine(vineyard((x, z) => 63 - z, 23).id, O).ok, '23 bushes pass')
  const roofed = vineyard((x, z) => 63 - z)
  roofed.set(0, 66, 0, 'minecraft:glass')
  assert(!g.cldWine(roofed.id, O).ok, 'vines under a roof count')

  const mixed = ['oak', 'birch', 'spruce']
  assert(g.cldFruit(orchard(mixed).id, O).ok, 'mixed orchard refused')
  assert(!g.cldFruit(orchard(['oak', 'birch']).id, O).ok, 'two kinds pass')
  assert(!g.cldFruit(orchard(mixed, 11).id, O).ok, 'eleven trees pass')
  const crowded = orchard(mixed)
  crowded.set(-5, 60, -4, 'minecraft:oak_sapling')
  assert(!g.cldFruit(crowded.id, O).ok, 'two oaks side by side pass')
  const logs = orchard(mixed)
  logs.set(-6, 60, -4, 'minecraft:oak_log')
  assert(!g.cldFruit(logs.id, O).ok, 'a log without soil counts')
  logs.set(-6, 59, -4, 'minecraft:grass_block')
  assert(g.cldFruit(logs.id, O).ok, 'a grown tree does not count')

  assert(g.cldFish(fishery(6, 8).id, O).ok, 'fishery refused')
  assert(!g.cldFish(fishery(5, 8).id, O).ok, 'five barrels pass')
  assert(!g.cldFish(fishery(6, 7).id, O).ok, 'seven ice pass')
  assert(!g.cldFish(fishery(6, 8, false).id, O).ok, 'ice under the sky passes')

  // ----- the road -----
  const q = () => ({ rice: 100, sun: 100, dawn: 100, dusk: 100, fruit: 100, fish: 100 })
  const calm = { wet: false, sky: false, day: true, desert: false, fast: false, tick: 1, iced: null }
  assert.deepStrictEqual(Object.assign({}, g.cldSpoil(q(), calm)), q(), 'goods spoil at rest')
  const after = at => Object.assign({}, g.cldSpoil(q(), Object.assign({}, calm, at)))
  assert.deepStrictEqual(after({ wet: true }), Object.assign(q(), { rice: 96 }), 'wet')
  assert.deepStrictEqual(after({ fast: true }), Object.assign(q(), { sun: 97, dawn: 97, dusk: 97 }), 'shaken wine')
  assert.deepStrictEqual(after({ desert: true, sky: true }), Object.assign(q(), { sun: 99, dawn: 99, dusk: 99 }), 'sun on the wine')
  assert.strictEqual(after({ tick: g.CLD.fresh }).fruit, 99)
  assert.strictEqual(after({ iced: false }).fish, 75)
  assert.strictEqual(after({ iced: true }).fish, 100)

  const sell = (route, load, o, fresh) => g.cldSettle(route, load, Object.assign(q(), fresh), Object.assign({ day: 0, treaty: false, brand: false, left: g.CLD.dayCap }, o))
  assert.strictEqual(sell('arrakeen', { rice: 1 }).pay, 30)
  assert.strictEqual(sell('arrakeen', { rice: 1 }, {}, { rice: 50 }).pay, 15, 'freshness does not count')
  assert.deepStrictEqual(Object.assign({}, sell('arrakeen', { rice: 2 }, {}, { rice: 29 }).lost), { rice: 2 }, 'spoiled goods sold')
  assert.strictEqual(sell('carthag', { rice: 1 }).pay, 22, 'tax')
  assert.strictEqual(sell('giedi', { rice: 1 }, { day: 0 }).pay, 15, 'the rival undercuts rice')
  assert.strictEqual(sell('giedi', { rice: 1 }, { day: 1 }).pay, 30, 'the rival changes each day')
  assert.strictEqual(sell('wallach', { dawn: 1 }).pay, 38, 'liked blend')
  assert.strictEqual(sell('arrakeen', { rice: 1 }, { treaty: true }).pay, 34)
  assert.strictEqual(sell('arrakeen', { rice: 1 }, { brand: true }).pay, 33)
  assert.strictEqual(sell('kaitain', { rice: 1, sun: 1, fruit: 1 }), null, 'the buyer takes three goods')
  assert.strictEqual(sell('kaitain', { rice: 1, sun: 1, fruit: 1, fish: 1 }, {}, { fish: 10 }), null, 'the buyer takes spoiled fish')
  const all = sell('kaitain', { rice: 1, sun: 1, fruit: 1, fish: 1 })
  assert(all.pay > 0 && all.pay <= g.CLD.dayCap, 'the buyer: ' + all.pay)
  assert(sell('kaitain', { fish: 1 }, { accepted: true }).pay > 0, 'the rest of an accepted lot is refused')
  // the cap: whole crates only, the rest stays
  const capped = sell('arrakeen', { rice: 4 }, { left: 70 })
  assert(capped.pay == 60 && capped.take.rice == 2, 'cap: ' + JSON.stringify(capped))

  // every crate can be paid on a fresh day, whatever the route; no route pays less than the fare of the second era
  Object.keys(g.CLD_CRATES).forEach(k => Object.keys(g.CLD_ROUTES).forEach(r => {
    const one = g.CLD_CRATES[k].pay * 1.2 * 1.5 * g.CLD.treaty * g.CLD.brand
    assert(one <= g.CLD.dayCap, 'a crate worth more than the day: ' + k)
  }))
  Object.keys(g.CLD_CRATES).forEach(k => {
    assert(g.cldFare(k, 2) > g.cldFare(k, 1), 'closed ports do not weigh')
    assert(g.CLD_CRATES[k].pay > g.cldFare(k, 2) * 2, 'freight does not pay: ' + k)
    assert(g.cldWeight({ [k]: 1 }) <= g.CLD.hold)
  })
  assert(g.cldWeight({ rice: 1, sun: 1, fruit: 1, fish: 1 }) <= g.CLD.hold, 'the four goods do not fit together')

  // ----- the chains: every crate is reachable from a harvest -----
  const have = new Set(['minecraft:ice', 'minecraft:glass_bottle', 'minecraft:barrel'])
  Object.keys(g.CLD_SITES).forEach(s => (s == 'wine' ? ['sun', 'dawn', 'dusk'] : ['']).forEach(b => have.add(g.cldRaw(s, b))))
  const recipes = g.cldRecipes(), signs = new Set()
  const lines = recipes.map(r => ({ type: r.type, in: (r.ingredient ? [r.ingredient] : r.ingredients).map(i => i.item), out: (r.result ? [r.result] : r.results).map(o => o.id) }))
    .concat(g.cldCrafts().map(c => ({ type: 'shapeless', in: Array.from(c.in), out: [c.out] })))
  for (let n = 0; n < 8; n++) lines.forEach(l => { if (l.in.every(i => have.has(i))) l.out.forEach(o => have.add(o)) })
  Object.keys(g.CLD_CRATES).forEach(k => assert(have.has('dune:cld_crate_' + k), 'never made: crate of ' + k))
  lines.forEach(l => { const s = l.type + ' ' + l.in.slice().sort().join('+'); assert(!signs.has(s), 'twice the same entry: ' + s); signs.add(s) })
  g.cldCrafts().forEach(c => assert(c.in.length == 9, 'a crate is eight goods and a barrel'))
  // a harvest fills whole crates
  Object.keys(g.CLD_SITES).forEach(s => assert(g.CLD_SITES[s].n >= (s == 'wine' ? 16 : 8), 'a day does not fill a crate: ' + s))

  // every item is registered, drawn and named in the eleven languages
  const reg = read('startup_scripts/dune_freight_items.js')
  const items = Array.from(reg.matchAll(/\bitem\('(\w+)'/g), m => m[1]).filter(i => !i.endsWith('_'))
  if (/'grapes_' \+/.test(reg)) ['sun', 'dawn', 'dusk'].forEach(b => ['grapes_', 'must_', 'wine_'].forEach(f => items.push(f + b)))
  Object.keys(g.CLD_CRATES).forEach(k => items.push('crate_' + k))
  const ids = new Set(items.map(i => 'dune:cld_' + i))
  Array.from(have).filter(i => i.startsWith('dune:')).forEach(i => assert(ids.has(i), 'not registered: ' + i))
  const langs = fs.readdirSync(path.join(ROOT, 'assets/dune/lang')).map(f => JSON.parse(read('assets/dune/lang/' + f)))
  assert.strictEqual(langs.length, 11)
  Array.from(new Set(items)).forEach(i => {
    assert(fs.existsSync(path.join(ROOT, 'assets/dune/textures/item/cld_' + i + '.png')), 'no texture: ' + i)
    langs.forEach(l => assert(l['item.dune.cld_' + i], 'no name: ' + i))
  })
  return { items: new Set(items).size, recipes: recipes.length }
}

const out = check()
// each fault put back must be seen
const DEFECTS = [
  "cldRice = id => ({ ok: true })",
  "CLD.box = 2",
  "{ const f = cldWine; cldWine = (id, o) => Object.assign(f(id, o), { blend: 'sun' }) }",
  "{ const f = cldFruit; cldFruit = (id, o) => { const r = f(id, o); return { ok: r.have[0] >= 12 && r.have[1] >= 3 } } }",
  "{ const f = cldFish; cldFish = (id, o) => { const r = f((x, y, z) => y == 62 ? 'minecraft:stone' : id(x, y, z), o); return r } }",
  "{ const f = cldSpoil; cldSpoil = (q, at) => f(q, Object.assign({}, at, { wet: false })) }",
  "{ const f = cldSettle; cldSettle = (r, l, q, o) => f(r, l, q, Object.assign({}, o, { accepted: true })) }",
  "{ const f = cldSettle; cldSettle = (r, l, q, o) => f(r, l, q, Object.assign({}, o, { left: 9999 })) }",
  "CLD_CRATES.fish.weight = 9",
  "{ const f = cldRecipes; cldRecipes = () => f().filter(r => r.type != 'create:compacting') }",
  "CLD.shut = 1"
]
DEFECTS.forEach(d => {
  let seen = false
  try { check(d) } catch (err) { if (err.name != 'AssertionError') throw err; seen = true }
  assert(seen, 'not noticed: ' + d)
})

// the CHOAM counter calls hooks behind a typeof: a misspelt name would be silent
const lostHooks = text => Array.from(text.matchAll(/typeof (\w+Counter) == 'function'\) \w+\(s, p\) \/\/ (dune_\w+\.js)/g))
  .filter(h => !read('server/kubejs/server_scripts/' + h[2]).includes(`function ${h[1]}(`)).map(h => h[1])
const choam = read('server/kubejs/server_scripts/dune_choam.js')
assert.deepStrictEqual(lostHooks(choam), [], 'a counter hook calls nothing')
assert.deepStrictEqual(lostHooks(choam.replace(/frtCounter/g, 'cldCounter')), ['cldCounter'], 'a renamed hook is not noticed')

if (process.env.DUNE_MODS) {
  const script = `
import sys, zipfile, glob, os, json
kinds = set()
for jar in glob.glob(os.path.join(sys.argv[1], 'mods', 'create-1*.jar')):
    z = zipfile.ZipFile(jar)
    for n in z.namelist():
        if n.startswith('data/') and '/recipe/' in n and n.endswith('.json'): kinds.add(json.loads(z.read(n)).get('type'))
print(' '.join(i for i in sys.argv[2:] if i not in kinds))
`
  const types = ['create:milling', 'create:cutting', 'create:mixing', 'create:compacting']
  const missing = cp.execFileSync('python', ['-c', script, process.env.DUNE_MODS].concat(types), { encoding: 'utf8' }).trim()
  assert.strictEqual(missing, '', 'no such recipe kind in Create: ' + missing)
  console.log('jars: the four Create recipe kinds are there')
}
console.log(`freight rules: four sites, six routes, ${out.recipes} recipes, ${out.items} items drawn and named, ${DEFECTS.length} faults seen`)
