// The recipes and rules of the three industries: node tools/test_industry.js
// With DUNE_MODS set to the server folder, the ids of the other mods are looked up in their jars.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process')
const ROOT = path.join(__dirname, '../server/kubejs')
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const NAMES = ['IND', 'IND_SOURCES', 'IND_HOUSES', 'IND_WORKSHOPS', 'IND_PROOFS', 'IND_BUYERS', 'IND_BATHS', 'IND_BILLETS', 'indRecipes', 'indCrafts', 'indShort', 'indGuards']

// what the other mods and the pack give: each is looked up below when the jars are there
const OUTSIDE = ['dunemm:spice', 'dunemm:plasteel_ingot', 'dune:plasteel_sheet', 'dune:solari', 'dune:wkd_creosote_leaf', 'create:andesite_alloy', 'create:brass_ingot', 'create:sail_frame', 'create:white_sail', 'create:honey',
  'minecraft:iron_ingot', 'minecraft:copper_ingot', 'minecraft:iron_nugget', 'minecraft:gravel', 'minecraft:string', 'minecraft:stick', 'minecraft:water', 'minecraft:lava', 'minecraft:paper', 'minecraft:lead', 'minecraft:oak_planks', 'minecraft:chain', 'minecraft:shears']
const IND_HOUSE_STANDARDS = ['atreides', 'harkonnen', 'corrino', 'fremen', 'contrebande', 'bene_gesserit'].map(m => 'dune:etendard_' + m)

const registered = kind => {
  const text = read('startup_scripts/dune_industry_items.js')
  return Array.from(text.matchAll(kind == 'item' ? /\bitem\('(\w+)'/g : /\bmade\('(\w+)'/g), m => 'dune:' + (kind == 'item' ? 'ind_' : '') + m[1])
}

function check(defect) {
  const ctx = vm.createContext({})
  vm.runInContext(read('server_scripts/dune_industry_engine.js'), ctx)
  if (defect) vm.runInContext(defect, ctx)
  const g = vm.runInContext(`;({ ${NAMES.join(', ')} })`, ctx)
  const items = registered('item'), blocks = registered('block')
  const ingredient = i => i.item || i.fluid

  // every step as { in: {id: count}, out: {id: expected count}, held: [ids that stay in the hand] }
  const steps = []
  const add = (ins, outs, held, what) => {
    const s = { in: {}, out: {}, held: held || [], what: what }
    ins.forEach(i => { s.in[i] = (s.in[i] || 0) + 1 })
    outs.forEach(o => { s.out[o[0]] = (s.out[o[0]] || 0) + o[1] })
    steps.push(s)
  }
  const recipes = g.indRecipes(), seen = {}, wips = []
  recipes.forEach(r => {
    const where = JSON.stringify(r).slice(0, 120)
    assert(/^create:(crushing|splashing|milling|mixing|compacting|pressing|cutting|deploying|filling|sequenced_assembly)$/.test(r.type), 'unknown kind: ' + where)
    let ins, outs, held = []
    if (r.type == 'create:sequenced_assembly') {
      const wip = r.transitional_item.id
      wips.push(wip)
      assert(wip && r.sequence.length, 'empty sequence: ' + where)
      ins = [ingredient(r.ingredient)]
      r.sequence.forEach(q => {
        assert.strictEqual(q.ingredients[0].item, wip, 'a step does not take the piece in the making: ' + where)
        assert.strictEqual(q.results[0].id, wip)
        if (q.ingredients[1]) (q.keep_held_item ? held : ins).push(q.ingredients[1].item)
      })
      const total = r.results.reduce((a, o) => a + (o.chance === undefined ? 1 : o.chance), 0)
      outs = r.results.map(o => [o.id, (o.chance === undefined ? 1 : o.chance) / total])
    } else {
      ins = r.ingredients.map(ingredient)
      outs = r.results.map(o => [o.id, o.amount !== undefined ? o.amount / 1000 : (o.count || 1) * (o.chance === undefined ? 1 : o.chance)])
      r.ingredients.filter(i => i.fluid).forEach(i => assert(i.type == 'neoforge:single' && i.amount > 0, 'bad fluid: ' + where))
    }
    // two recipes of one machine on the same things: the game would pick one
    const sign = r.type + ' ' + (r.ingredient ? [ingredient(r.ingredient)] : r.ingredients.map(ingredient)).sort().join('+')
    assert(!seen[sign], 'twice the same entry: ' + sign)
    seen[sign] = 1
    // the fluids count by the bucket, so that water given back is weighed against water used
    add(ins, outs, held, sign)
    if (r.type != 'create:sequenced_assembly') r.ingredients.filter(i => i.fluid).forEach(i => { steps[steps.length - 1].in[i.fluid] = i.amount / 1000 })
  })
  g.indCrafts().forEach(c => add(c.in, [[c.out[0], c.out[1]]], [], 'hand ' + c.out[0]))
  Object.keys(g.IND_WORKSHOPS).forEach(k => {
    const w = g.IND_WORKSHOPS[k]
    ;(w.to.indexOf('{house}') < 0 ? [''] : g.IND_HOUSES).forEach(h => add(w.tool ? [w.from, w.tool] : [w.from], [[w.to.replace('{house}', h), 1]], [], 'town ' + k))
  })

  // every id is ours and registered, or one of the pack's or the other mods'
  const all = new Set()
  steps.forEach(s => Object.keys(s.in).concat(Object.keys(s.out), s.held).forEach(id => all.add(id)))
  all.forEach(id => assert(id.indexOf('dune:ind_') == 0 ? items.indexOf(id) >= 0 : OUTSIDE.concat(IND_HOUSE_STANDARDS).indexOf(id) >= 0, 'unknown id: ' + id))
  Object.values(g.IND_SOURCES).forEach(src => {
    assert(blocks.indexOf(src.block) >= 0, 'no block ' + src.block)
    assert(items.indexOf(src.raw) >= 0, 'no item ' + src.raw)
  })

  // from the three places, the spice and what a base has, every good can be made
  const have = new Set(OUTSIDE.concat(Object.values(g.IND_SOURCES).map(x => x.raw)))
  for (let again = true; again;) {
    again = false
    steps.forEach(s => {
      if (!Object.keys(s.in).concat(s.held).every(id => have.has(id))) return
      Object.keys(s.out).forEach(id => { if (!have.has(id)) { have.add(id); again = true } })
    })
  }
  items.forEach(id => assert(have.has(id) || wips.indexOf(id) >= 0, 'cannot be made: ' + id))
  IND_HOUSE_STANDARDS.forEach(id => assert(have.has(id), 'cannot be made: ' + id))
  // and every item is of some use: eaten by a step, a proof or a buyer, or an end of its own
  const used = new Set()
  steps.forEach(s => Object.keys(s.in).concat(s.held).forEach(id => used.add(id)))
  items.forEach(id => assert(used.has(id) || wips.indexOf(id) >= 0, 'made for nothing: ' + id))

  // no round gives back more than it took, whatever else it costs
  Array.from(all).forEach(start => {
    const best = { [start]: 1 }
    let back = 0
    for (let round = 0; round < 24; round++) steps.forEach(s => Object.keys(s.in).forEach(i => {
      if (best[i] === undefined) return
      Object.keys(s.out).forEach(o => {
        const got = best[i] * s.out[o] / s.in[i]
        if (o == start) back = Math.max(back, got)
        else if (got > (best[o] || 0)) best[o] = got
      })
    }))
    assert(back <= 1 + 1e-9, `a round gives ${back.toFixed(2)} of ${start} for one`)
  })

  // the cooling line: the right bath at each step, and only it
  g.IND_BATHS.forEach((bath, k) => {
    for (let n = 0; n < 3; n++) {
      const r = recipes.find(q => q.type == 'create:filling' && q.ingredients[0].item == 'dune:ind_' + g.IND_BILLETS[n] && q.ingredients[1].fluid == bath)
      assert(r, 'no recipe for bath ' + bath + ' at step ' + n)
      assert.strictEqual(r.results[0].id, 'dune:ind_' + (k == n ? g.IND_BILLETS[n + 1] : 'brittle'), `bath ${bath} at step ${n}`)
    }
  })
  // each bath is worth it: one, two or three sheets of plasteel for one ingot
  const sheets = id => {
    const r = recipes.find(q => q.type != 'create:filling' && q.ingredients && q.ingredients.length == 1 && q.ingredients[0].item == id)
    assert(r, 'nothing takes ' + id)
    const o = r.results[0]
    return o.id == 'dune:plasteel_sheet' ? o.count || 1 : sheets(o.id)
  }
  assert.deepStrictEqual([1, 2, 3].map(n => sheets('dune:ind_billet_q' + n)), [1, 2, 3], 'sheets of the three grades')

  // proofs and buyers ask only for what can be made
  Object.values(g.IND_PROOFS).concat(Object.values(g.IND_BUYERS).map(b => b.asks)).forEach(asks => asks.forEach(a =>
    g.IND_HOUSES.forEach(h => { assert(have.has(a[0].replace('{house}', h)), 'asked and never made: ' + a[0]); assert(a[1] > 0 && a[1] <= 64) })))
  Object.keys(g.IND_PROOFS).forEach(k => assert(g.IND_WORKSHOPS[k], 'no workshop for ' + k))
  // all four ends of the fibre in its proof
  assert.strictEqual(g.IND_PROOFS.weave.length, 4)

  const short = g.indShort([['a', 2], ['b_{house}', 1]], 'x', id => ({ a: 2, b_x: 0 })[id] || 0)
  assert.deepStrictEqual(Array.from(short), ['b_x', 1])
  assert.strictEqual(g.indShort([['a', 2]], 'x', () => 2), null)
  assert(g.indGuards(1) == 3 && g.indGuards(2) > 3 && g.indGuards(40) <= 24)

  // the game is given each of them once, under a name of its own
  const given = [], named = []
  const holder = o => ({ id: n => { named.push(n); given.push(o) } })
  const rctx = vm.createContext({ Item: { of: (id, n) => ({ id, n }) }, ServerEvents: { recipes: fn => fn({ custom: holder, shapeless: (o, i) => holder([o, i]) }) } })
  vm.runInContext(read('server_scripts/dune_industry_engine.js') + '\n' + read('server_scripts/dune_industry_recipes.js'), rctx)
  if (!defect) assert.strictEqual(given.length, recipes.length + g.indCrafts().length)
  assert.strictEqual(new Set(named).size, named.length, 'two recipes under one name')
  return { recipes, items, all }
}

// the page of the guide says the numbers of the game
{
  const g = vm.createContext({})
  vm.runInContext(read('server_scripts/dune_industry_engine.js') + '\nthis.want = [IND.sources, IND.lot, IND.proofPay].map(String).sort()', g)
  const book = path.join(__dirname, '../server/kubejs/assets/dune/patchouli_books/guide')
  const langs = fs.readdirSync(book).filter(l => fs.existsSync(path.join(book, l, 'entries/ressources.json')))
  assert.strictEqual(langs.length, 11, 'eleven languages')
  langs.forEach(l => {
    const page = JSON.parse(fs.readFileSync(path.join(book, l, 'entries/ressources.json'), 'utf8')).pages.find(p => p.anchor === 'industry')
    assert(page, l + ': no page')
    const said = page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).sort()
    assert.strictEqual(said.join(), Array.from(g.want).join(), l + ': other numbers than the game')
  })
}

const out = check()
// each fault put back must be seen
const DEFECTS = [
  "IND_WORKSHOPS.plasteel.to = 'dune:ind_grit'; IND_WORKSHOPS.plasteel.from = 'dune:ind_fibre_raw'; { const f = indRecipes; indRecipes = () => f().concat([indR('crushing', [indI('grit')], [indO('fibre_raw', 2)])]) }",
  "{ const f = indRecipes; indRecipes = () => f().filter(r => !(r.type == 'create:cutting' && r.ingredients[0].item == 'dune:ind_reel_broken')).concat([indR('cutting', [indI('reel_broken')], [indO('spool', 8)])]) }",
  "IND_BATHS[2] = 'minecraft:water'",
  "{ const f = indRecipes; indRecipes = () => f().filter(r => !(r.ingredients && r.ingredients[0].item == 'dune:ind_vine_cut')) }",
  "{ const f = indCrafts; indCrafts = () => f().filter(c => c.out[0] != 'dune:ind_die_fine') }",
  "{ const f = indRecipes; indRecipes = () => f().concat([indR('pressing', [indI('pulp')], [indO('dunemm:spyce')])]) }",
  "IND_PROOFS.weave.pop()",
  "{ const f = indRecipes; indRecipes = () => f().map(r => r.ingredients && r.ingredients[0].item == 'dune:ind_plate_a' ? indR('cutting', [indI('plate_a')], [indO('dune:plasteel_sheet', 2)]) : r) }"
]
DEFECTS.forEach(d => {
  let seen = false
  try { check(d) } catch (err) { if (!(err instanceof assert.AssertionError) && err.name != 'AssertionError') throw err; seen = true }
  assert(seen, 'not noticed: ' + d)
})

// the ids of the other mods, in their jars
if (process.env.DUNE_MODS) {
  const script = `
import sys, zipfile, glob, os
mods = os.path.join(sys.argv[1], 'mods')
names = set()
for jar in glob.glob(os.path.join(mods, '*.jar')):
    if os.path.basename(jar).startswith(('create-1', 'dunemm')): names |= set(zipfile.ZipFile(jar).namelist())
for i in sys.argv[2:]:
    ns, p = i.split(':')
    ok = any(n in names for n in ('assets/%s/models/item/%s.json' % (ns, p), 'assets/%s/blockstates/%s.json' % (ns, p), 'assets/%s/models/fluid/%s.json' % (ns, p))) or any(n.startswith('assets/%s/textures/fluid/%s' % (ns, p)) for n in names)
    if not ok: print(i)
`
  const asked = OUTSIDE.filter(i => /^(create|dunemm):/.test(i))
  const missing = cp.execFileSync('python', ['-c', script, process.env.DUNE_MODS].concat(asked), { encoding: 'utf8' }).trim()
  assert.strictEqual(missing, '', 'not in the jars: ' + missing)
  console.log('jars: ' + asked.length + ' ids of other mods found')
}
console.log(`industry recipes: ${out.recipes.length} Create recipes, ${out.items.length} items all reachable, no gain round, ${DEFECTS.length} faults seen`)
