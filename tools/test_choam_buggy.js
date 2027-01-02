// The CHOAM buggy at the counter of the factor (dune_choam.js): node tools/test_choam_buggy.js
const fs = require('fs'), path = require('path'), assert = require('assert'), vm = require('vm')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r/g, '')
const voyages = read('server/kubejs/server_scripts/dune_voyages.js')
const pick = n => voyages.match(new RegExp(`\nfunction ${n}\\([\\s\\S]*?\n}\n`))[0]

let near = true, rows = [], command = null
const events = { entityInteracted() {}, tick() {}, commandRegistry(f) { command = f } }
const text = { color: () => text, append: () => text }
const g = { ItemEvents: events, ServerEvents: events, console, Text: { translate: () => text, of: () => text },
  TR: (key, ...a) => ({ key, a, color() { return this } }), TO: (key, ...a) => ({ translate: key, with: a }),
  Item: { of: (id, n) => ({ id, n }) }, smugNear: () => near, getFaction: () => 'harkonnen', warMarketLines: () => [], warGet: () => ({}),
  warBoardButton: () => ({}), warLandsOf: () => [], WAR_LANDS: {}, dvTellraw: (s, p, row) => rows.push(...row) }
const booked = []
g.ledItem = (p, item, n, source) => booked.push([String(item), n, source].join(' '))
vm.createContext(g)
vm.runInContext(['dvGive', 'dvCount', 'dvTake', 'dvButton'].map(pick).join('') + read('server/kubejs/server_scripts/dune_choam.js') +
  '\nthis.CHOAM = CHOAM; this.BUGGY = CHOAM_BUGGY', g)
// what the factor says is the last key given to choamSays
vm.runInContext('choamSays = (p, t) => { p.said = t.key }', g)

const SLOTS = 36
function player(shares, solari, other) {
  const bag = []
  const add = (id, n) => { for (; n > 0; n -= 64) bag.push({ id, n: Math.min(n, 64) }) }
  add('dune:solari', solari)
  for (let i = 0; i < (other || 0); i++) bag.push({ id: 'minecraft:stone', n: 64 })
  const stack = e => e ? { id: e.id, isEmpty: () => e.n < 1, getCount: () => e.n, shrink(k) { e.n -= k } } : { isEmpty: () => true }
  const inventory = { getContainerSize: () => SLOTS, getItem: i => stack(bag[i]), setItem(i) { bag[i] = undefined }, setChanged() {},
    getFreeSlot: () => { for (let i = 0; i < SLOTS; i++) if (!bag[i] || bag[i].n < 1) return i; return -1 } }
  return { uuid: 'u', inventory, getInventory: () => inventory, isCreative: () => false, tell(t) { this.told = t.key }, got: [],
    persistentData: { getInt: () => shares, putInt() {} }, give(i) { this.got.push(i) },
    solari: () => bag.filter(e => e && e.id === 'dune:solari').reduce((a, e) => a + e.n, 0) }
}
const server = { persistentData: { getString: () => '', putString() {} }, overworld: () => ({ time: 0 }), players: [], scheduleInTicks: (n, f) => f() }

// the button of the counter runs the real command, which wants a factor close by
const C = name => ({ name, kids: [], requires() { return this }, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } })
let tree; command({ commands: { literal: C, argument: C }, arguments: { STRING: { create() {} } }, register(c) { tree = c } })
g.choamMenu(server, player(0, 0))
const button = rows.find(r => r.translate === 'choam.buggy')
assert.deepStrictEqual([...button.with], [String(g.BUGGY.price), String(g.CHOAM.max)])
const [head, leaf] = button.clickEvent.value.slice(1).split(' ')
assert.strictEqual(tree.name, head)
const click = p => { tree.kids.find(k => k.name === leaf).run({ source: { player: p, server } }); return p }
const refused = (p, key) => { const had = p.solari(); click(p); assert.strictEqual(p.said || p.told, key); assert.strictEqual(p.got.length, 0, key); assert.strictEqual(p.solari(), had, key + ': money kept') }

refused(player(g.CHOAM.max - 1, 1000), 'choam.buggy_shares')
refused(player(g.CHOAM.max, g.BUGGY.price - 1), 'choam.poor')
refused(player(g.CHOAM.max, g.BUGGY.price, SLOTS - 3), 'choam.buggy_room')
near = false; refused(player(g.CHOAM.max, 1000), 'choam.far'); near = true
const p = click(player(g.CHOAM.max, 200))
assert(booked.includes('dune:solari ' + g.BUGGY.price + ' choam') || booked.includes('dune:solari -' + g.BUGGY.price + ' choam'), booked.join())
assert.strictEqual(p.said, 'choam.buggy_sold'); assert.strictEqual(p.solari(), 200 - g.BUGGY.price); assert.strictEqual(p.got.length, 1)
click(player(g.CHOAM.max, g.BUGGY.price, SLOTS - 4))   // one slot left is enough

// it is the CHOAM look of the mod, without the mark that would give it the House of its owner
const houses = read('mods-src/dune-vehicles/src/main/java/fr/dune/vehicles/Houses.java').match(/BUGGIES =\s*\{([^}]*)\}/)[1].match(/\w+/g)
assert.strictEqual(p.got[0].id, `dune_vehicles:buggy[minecraft:custom_model_data=${houses.indexOf('choam')}]`)
assert(!/NewBuggy/.test(p.got[0].id)); assert.strictEqual(p.got[0].n, 1)

// the texts, in every language, with the values the script gives
const dir = 'server/kubejs/assets/dune/lang', langs = fs.readdirSync(path.join(root, dir))
assert.strictEqual(langs.length, 11)
const holes = { buggy: 2, buggy_shares: 1, buggy_room: 0, buggy_sold: 0 }
langs.forEach(l => { const t = JSON.parse(read(dir + '/' + l)); Object.keys(holes).forEach(k => assert.strictEqual((t['dune.choam.' + k] || '').split('%s').length - 1, t['dune.choam.' + k] ? holes[k] : 'missing', l + ' ' + k)) })
console.log('CHOAM buggy: button, shares, money, room, distance, look, 11 languages')
