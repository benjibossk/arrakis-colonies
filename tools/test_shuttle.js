// The early shuttle: its price, its payments, its plan, its recipes and its texts. node tools/test_shuttle.js
// Every rule is then broken on purpose, one at a time, and the checks must see it.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const kube = path.join(__dirname, '..', 'server/kubejs')
const read = f => fs.readFileSync(path.join(kube, f), 'utf8').replace(/\r/g, '')
const SRC = { engine: read('server_scripts/dune_shuttle_engine.js'), game: read('server_scripts/dune_shuttle.js'), recipes: read('server_scripts/dune_recipes.js'), factions: read('server_scripts/dune_factions.js') }
const LANGS = fs.readdirSync(path.join(kube, 'assets/dune/lang')).map(f => f.slice(0, -5))

// A small world around the real script: purses, teams, the chief, the save, the ledger
function world(src) {
  const w = { full: {}, purse: {}, plans: {}, rep: {}, party: {}, near: true, told: [], buttons: [], book: {}, doors: {}, save: {}, soon: [], click: null }
  const members = id => { const t = w.party[id] || id; const l = Object.keys(w.purse).filter(k => (w.party[k] || k) === t); return l.length ? l : [id] }
  const s = { persistentData: { getString: k => w.save[k] || '', putString: (k, v) => { w.save[k] = String(v) } }, scheduleInTicks: (n, f) => w.soon.push(f) }
  const player = id => ({ uuid: id, username: id, server: s, inventory: { getFreeSlot: () => w.full[id] ? -1 : 0 }, tell: t => w.told.push([id, t.key].concat(t.args)), give: i => { assert.strictEqual(i, 'dune:schematic_shuttle'); w.plans[id] = (w.plans[id] || 0) + 1 } })
  const text = (key, ...args) => { const t = { key, args }; t.color = () => t; return t }
  const node = name => ({ name, kids: [], then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } })
  const ctx = {
    console, JSON, Math, Object, String, Number, TR: text, Item: { of: i => i }, DV_MONEY: { solari: 'dune:solari' },
    planParty: id => w.party[id] || id, potMembers: p => members(p.uuid), getRep: (p, f) => { assert.strictEqual(f, 'smugglers'); return w.rep[p.uuid] || 0 },
    planTell: (sv, team, make) => team.forEach(id => make(player(id))), smugNear: (p, who) => who == 'smuggler_boss' && w.near,
    sietchSays: (p, who, t) => w.told.push([p.uuid, t.key].concat(t.args)),
    dvCount: p => w.purse[p.uuid], dvButton: (key, color, command, ...args) => ({ key, command, args }), dvTellraw: (sv, p, l) => l.forEach(b => w.buttons.push(b)),
    dvTake: (p, id, n, from) => { assert(w.purse[p.uuid] >= n, 'takes more than the purse'); w.purse[p.uuid] -= n; w.book[from] = (w.book[from] || 0) - n },
    dvGive: (sv, p, id, n, from) => { w.purse[p.uuid] += n; w.book[from] = (w.book[from] || 0) + n },
    ItemEvents: { entityInteracted: f => { w.click = f } },
    ServerEvents: { commandRegistry: f => f({ commands: { literal: node, argument: node }, arguments: { INTEGER: { create: () => 0, getResult: (c, k) => c.int[k] } }, register: n => { w.root = n } }) }
  }
  vm.createContext(ctx)
  vm.runInContext(src.engine + '\n' + src.game + '\nthis.SHT = SHT; this.price = shtPrice', ctx)
  w.ctx = ctx
  // a click on a button, all the way through the registered command
  w.type = (id, command) => {
    const words = command.split(' '); let n = w.root; const int = {}
    assert.strictEqual(words[0], '/dune_shuttle')
    words.slice(1).forEach(x => { const k = n.kids.find(y => y.name == x) || n.kids.find(y => /^-?\d+$/.test(x) && !n.kids.some(z => z.name == x)); assert(k, 'no command ' + command); if (k.name != x) int[k.name] = Number(x); n = k })
    w.buttons = []; w.told = []
    n.run({ source: { player: player(id) }, int })
    while (w.soon.length) w.soon.shift()()
  }
  w.board = id => { w.type(id, '/dune_shuttle board'); return w.buttons.filter(b => b.key == 'shuttle.pay') }
  w.press = (id, sum) => { const b = w.board(id).find(x => x.args[0] == String(sum)); assert(b, id + ': no button of ' + sum); w.type(id, b.command); return b.command }
  w.state = () => JSON.parse(w.save.dune_shuttle || '{"n":0,"open":{},"made":{}}')
  w.held = () => Object.values(w.state().open).reduce((a, d) => a + d.got, 0)
  w.says = key => w.told.find(t => t[1] == key)
  w.setup = (who, rep) => Object.keys(who).forEach(k => { w.purse[k] = who[k]; w.rep[k] = rep === undefined ? 25 : rep })
  return w
}

const RULES = {
  prices(src) {
    const c = world(src).ctx
    assert.deepStrictEqual([1, 2, 3, 4, 5, 12].map(n => c.price(n)), [700, 1033, 1367, 1700, 1700, 1700])
  },
  fullBag(src) {
    const w = world(src); w.setup({ a: 1000 }); w.full.a = true
    w.press('a', 200); assert.strictEqual(w.purse.a, 800, 'a payment before the last needs no room')
    w.press('a', 500)
    assert.strictEqual(w.purse.a, 800, 'a full bag: the last coins are not taken'); assert(!w.plans.a && w.says('shuttle.full'))
    w.full.a = false; w.press('a', 500)
    assert.strictEqual(w.purse.a, 300); assert.strictEqual(w.plans.a, 1)
  },
  alone(src) {
    const w = world(src); w.setup({ a: 1000 })
    assert.deepStrictEqual(w.board('a').map(b => b.args[0]), ['50', '200', '700'])
    w.press('a', 200); w.press('a', 50)
    assert(w.says('shuttle.open') && w.says('shuttle.open').slice(2).join() == '250,700,450', 'the chief tells what is left')
    assert(!w.plans.a, 'no plan before the end')
    w.press('a', 450)
    assert.deepStrictEqual([w.plans.a, w.purse.a, w.held(), w.book['smugglers.shuttle']], [1, 300, 0, -700])
    w.board('a'); assert(w.says('shuttle.again'), 'the next one is called a copy')
  },
  reputation(src) {
    const w = world(src); w.setup({ a: 1000 }, 24)
    assert.strictEqual(w.board('a').length, 0); assert(w.says('shuttle.refuse'))
    w.type('a', '/dune_shuttle pay 1 0 700'); assert.strictEqual(w.purse.a, 1000, 'a typed command is no way round')
    w.rep.a = 25; w.press('a', 200); w.rep.a = -5
    w.press('a', 500); assert.strictEqual(w.plans.a, 1, 'a purchase begun can be finished with a fallen name')
  },
  doubleClick(src) {
    const w = world(src); w.setup({ a: 5000 })
    const first = w.press('a', 200); w.type('a', first)
    assert.strictEqual(w.purse.a, 4800, 'the same button twice takes once'); assert(w.says('shuttle.old'))
    const last = w.press('a', 500); w.type('a', last)
    assert.deepStrictEqual([w.purse.a, w.plans.a], [4300, 1], 'the last button twice does not begin another plan')
    const whole = w.press('a', 700); w.type('a', whole)
    assert.deepStrictEqual([w.purse.a, w.plans.a], [3600, 2], 'the whole price twice buys one plan')
  },
  fixedPrice(src) {
    const w = world(src); w.setup({ a: 3000, b: 3000, c: 3000, d: 3000 })
    w.press('a', 200)
    'abcd'.split('').forEach(k => { w.party[k] = 'T' })
    w.board('b'); assert.strictEqual(w.says('shuttle.open')[3], '700', 'three friends join: still 700, and it is their purchase too')
    w.press('b', 500); assert.strictEqual(w.plans.b, 1)
    w.press('c', 200); assert.strictEqual(w.state().open[2].price, 1700, 'the next one is at the price of four')
    w.party.a = null; w.party.b = null
    w.board('d'); assert.strictEqual(w.says('shuttle.open')[3], '1700', 'two leave: still 1700')
  },
  neverLost(src) {
    const w = world(src); w.setup({ a: 600, b: 600, c: 600 }); w.party = { a: 'T', b: 'T', c: 'T' }
    const all = () => Object.values(w.purse).reduce((x, y) => x + y, 0) + w.held()
    w.press('a', 200); w.press('b', 200); w.press('b', 50)
    w.party.b = null
    w.board('b'); let back = w.buttons.find(x => x.key == 'shuttle.back')
    assert(back && back.args[0] == '250', 'who leaves is offered what they put in')
    w.type('b', back.command); assert.deepStrictEqual([w.purse.b, w.held(), all()], [600, 200, 1800])
    w.type('b', back.command); assert.strictEqual(w.purse.b, 600, 'taken back once')
    assert.strictEqual(w.book['back.smugglers.shuttle'], 250, 'a refund is no income')
    w.party = {}                                   // the team is no more
    w.board('a'); back = w.buttons.find(x => x.key == 'shuttle.back'); w.type('a', back.command)
    assert.deepStrictEqual([w.purse.a, w.held(), all(), Object.keys(w.state().open).length], [600, 0, 1800, 0])
    assert.strictEqual(w.board('a').pop().args[0], '600', 'and a new purchase starts at the price of one'); assert.strictEqual(w.says('shuttle.offer')[2], '700')
  },
  poorAndFar(src) {
    const w = world(src); w.setup({ a: 49 })
    assert.strictEqual(w.board('a').length, 0); assert(w.says('shuttle.poor'))
    w.type('a', '/dune_shuttle pay 1 0 49'); assert.strictEqual(w.held(), 0, 'no price is fixed for a coin')
    w.type('a', '/dune_shuttle pay 1 0 -500'); assert.strictEqual(w.purse.a, 49)
    w.purse.a = 900; w.near = false; w.type('a', '/dune_shuttle pay 1 0 700'); assert.strictEqual(w.purse.a, 900, 'only beside the chief')
    w.near = true; w.press('a', 200); w.type('a', '/dune_shuttle pay 1 200 -100'); assert.deepStrictEqual([w.purse.a, w.held()], [700, 200], 'a negative sum gives nothing')
  },
  person(src) {
    const w = world(src); w.setup({ a: 100 }); let asked = 0
    const s = { scheduleInTicks: (n, f) => f() }
    const click = tags => { w.buttons = []; w.click({ hand: 'MAIN_HAND', server: s, player: { uuid: 'a' }, target: { type: 'easy_npc:humanoid', tags: { contains: t => tags.includes(t) } } }); return w.buttons.filter(b => b.key == 'shuttle.ask').length }
    assert.deepStrictEqual([click(['dune_npc_smuggler_boss']), click(['dune_npc_smuggler_boss', 'dune_smb_chief']), click(['dune_npc_other'])], [1, 0, 0])
  },
  recipes(src) {
    const made = {}
    const recipe = (kind, body) => { const r = new Proxy({ kind, body, keep: [] }, { get: (t, k) => k == 'id' ? id => { made[id] = t; return r } : k == 'keepIngredient' ? i => { t.keep.push(i); return r } : k in t ? t[k] : () => r }); return r }
    const any = new Proxy(function () {}, { get: (t, k) => k == Symbol.toPrimitive ? () => '' : any, apply: () => any })
    const known = { ServerEvents: { recipes: f => f(new Proxy({}, { get: (t, k) => (...a) => recipe(k, a) })) }, Platform: { isLoaded: () => true }, Item: { of: x => x }, console, Object, JSON, Math, String, Array }
    vm.runInNewContext(src.recipes, new Proxy(known, { has: (t, k) => typeof k == 'string', get: (t, k) => k in t ? t[k] : k == Symbol.unscopables ? undefined : any }))
    const kit = 'dune_ships:ship_kit[dune_ships:ship="dune_ships:shuttle"]'
    ;[['dune:ship_kit_shuttle', 'dune:schematic_shuttle'], ['dune:ship_kit_shuttle_guild', 'dune:schematic_guild']].forEach(([id, plan]) => {
      const m = made[id]; assert(m, id)
      assert.strictEqual(m.body[0], kit); assert.deepStrictEqual(m.keep, [plan], id + ': the plan stays')
      const use = {}; m.body[1].join('').replace(/ /g, '').split('').forEach(c => { use[m.body[2][c]] = (use[m.body[2][c]] || 0) + 1 })
      assert.deepStrictEqual(use, { 'dune:plasteel_sheet': 4, 'dune:holtzman_shield': 1, 'create:precision_mechanism': 2, [plan]: 1 }, id + ': no ornithopter, the rest unchanged')
    })
    const copy = made['dune:schematic_shuttle_copy']
    assert(copy && copy.body[0] == 'dune:schematic_shuttle' && copy.body[1].includes(kit) && copy.keep[0] == kit, 'a kit gives its plan back')
    const by = plan => Object.keys(made).filter(k => /^dune:ship_kit_/.test(k) && JSON.stringify(made[k].body).includes(plan))
    assert.deepStrictEqual(by('dune:schematic_shuttle'), ['dune:ship_kit_shuttle'], 'the new plan opens the shuttle only')
    assert(by('dune:schematic_guild').length >= 5, 'the plan of the Guild keeps its other ships')
  },
  guildOffer(src) { assert(src.factions.includes("if (r >= 50) list.push(deal(['dune:solari', 64], ['dunemm:spice_block', 11], 'dune:schematic_guild', 1)"), 'the offer of the Guild plan is untouched') }
}

// texts: every key in every language, and the numbers of the page
const keys = [...new Set((SRC.game.match(/'shuttle\.\w+'/g) || []).map(k => 'dune.' + k.slice(1, -1)))].concat('item.dune.schematic_shuttle')
assert(keys.length >= 14)
const nums = [1, 2, 3, 4].map(n => world(SRC).ctx.price(n))
LANGS.forEach(l => {
  const t = JSON.parse(read('assets/dune/lang/' + l + '.json'))
  keys.forEach(k => { assert(t[k], l + ': ' + k); assert(t[k].length <= 210, l + ': too long: ' + k) })
  const page = JSON.parse(read(`assets/dune/patchouli_books/guide/${l}/entries/sables.json`)).pages.filter(p => p.anchor == 'shuttle')
  assert.strictEqual(page.length, 1, l + ': one page')
  assert.deepStrictEqual(page[0].text.match(/\$\(l\)\d+\$\(\)/g).map(x => Number(x.slice(4, -3))), [world(SRC).ctx.SHT.rep].concat(nums), l + ': the numbers of the page')
})
assert(read('startup_scripts/dune_schematics.js').includes("'dune:schematic_shuttle'"))
;['models/item/schematic_shuttle.json', 'textures/item/obj/schematic_shuttle.png'].forEach(f => assert(fs.existsSync(path.join(kube, 'assets/dune', f)), f))

Object.keys(RULES).forEach(r => { try { RULES[r](SRC) } catch (err) { err.message = r + ': ' + err.message; throw err } })

// faults put back on purpose: [rule that must see it, file, what, by what]
const FAULTS = [
  ['fullBag', 'engine', "if (v.got + n >= v.price && !who.room) return { why: 'full' }", ''],
  ['prices', 'engine', 'solo: 700', 'solo: 800'],
  ['prices', 'engine', 'Math.min(SHT.team, Number(size) || 1)', 'Number(size) || 1'],
  ['reputation', 'engine', "if (!v.trusted) return { why: 'refuse' }", ''],
  ['reputation', 'engine', 'trusted: !!d || who.rep', 'trusted: who.rep'],
  ['doubleClick', 'engine', ' || v.got !== Number(got)', ''],
  ['doubleClick', 'engine', 'v.id !== Number(id) || ', ''],
  ['fixedPrice', 'engine', 'd ? d.price : shtPrice', 'shtPrice'],
  ['fixedPrice', 'engine', 'who.team.forEach(id => { if (!found) found = at(id) })', ''],
  ['neverLost', 'engine', 'delete d.paid[id]', ''],
  ['neverLost', 'engine', 'd.got -= mine', ''],
  ['neverLost', 'game', "'back.smugglers.shuttle'", "'smugglers.shuttle'"],
  ['alone', 'engine', 'delete st.open[v.id]', ''],
  ['alone', 'game', 'if (!r.done) {', 'if (false) {'],
  ['alone', 'game', "r.take, 'smugglers.shuttle'", "r.take, 'smugglers'"],
  ['poorAndFar', 'engine', '(!v.open && n < Math.min(SHT.first, v.left))', 'false'],
  ['poorAndFar', 'engine', '!(n > 0)', 'n == 0'],
  ['poorAndFar', 'game', "function shtGivePay(s, p, id, got, amount) {\n  if (!smugNear(p, 'smuggler_boss'))", 'function shtGivePay(s, p, id, got, amount) {\n  if (false)'],
  ['person', 'game', " || e.target.tags.contains('dune_smb_chief')", ''],
  ['recipes', 'recipes', "'dune:schematic_shuttle', ['PHP', 'E E', 'PIP']", "'dune:schematic_shuttle', ['PHP', 'EOE', 'PIP']"],
  ['recipes', 'recipes', ".id('dune:ship_kit_shuttle_guild')", ".id('dune:other')"],
  ['recipes', 'recipes', "shipKit('escape_pod', 'dune:schematic_guild'", "shipKit('escape_pod', 'dune:schematic_shuttle'"]
]
FAULTS.forEach(([rule, file, a, b], i) => {
  assert(SRC[file].includes(a), 'fault ' + i + ' has nothing to break: ' + a)
  let seen = false
  try { RULES[rule](Object.assign({}, SRC, { [file]: SRC[file].replace(a, () => b) })) } catch (err) { seen = true }
  assert(seen, rule + ' does not see the fault: ' + a + ' -> ' + b)
})
console.log('ok: early shuttle, ' + Object.keys(RULES).length + ' rules, ' + FAULTS.length + ' faults seen, ' + LANGS.length + ' languages')
