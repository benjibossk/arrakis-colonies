// The kit of the oath: the stillsuit is worn, nothing is lost, nothing comes twice.
// node tools/test_housekit.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_houses.js'), 'utf8')

const EMPTY = { id: 'minecraft:air', isEmpty: () => true }
const item = (id, n) => ({ id: id, count: n || 1, isEmpty: () => false })
function player(house, worn) {
  const data = {}, p = { house: house, worn: Object.assign({}, worn), bag: [], tell: () => {} }
  const put = (k, v) => { data[k] = v }
  p.persistentData = { getBoolean: k => !!data[k], putBoolean: put, getString: k => data[k] || '', putString: put, remove: k => { delete data[k] } }
  p.room = 99
  p.inventory = { getFreeSlot: () => p.bag.length < p.room ? p.bag.length : -1 }
  p.getItemBySlot = s => { assert(['head', 'chest', 'legs', 'feet'].includes(s), s); return p.worn[s] || EMPTY }
  p.setItemSlot = (s, i) => { p.worn[s] = i }
  p.give = i => p.bag.push(i)
  return p
}
const on = () => {}
const ctx = {
  getFaction: p => p.house, Item: { of: item }, TR: () => ({ color: () => '' }),
  PlayerEvents: { loggedIn: on, respawned: on }, ServerEvents: { tick: on }
}
vm.createContext(Object.assign(ctx, require('./fake_ledger.js')))
vm.runInContext(src + '\n;globalThis.houseKit = houseKit; globalThis.houseOwed = houseOwed; globalThis.KITS = HOUSE_KITS', ctx)

const LADDER = ['atreides', 'harkonnen', 'corrino', 'smugglers', 'bene_gesserit']
const all = p => p.bag.concat(Object.values(p.worn)).map(i => i.id).sort()
const kit = house => Array.from(ctx.KITS[house]).map(k => k[0]).sort()

const bare = player('fremen')
ctx.houseKit(bare)
assert.deepStrictEqual(Object.keys(bare.worn).sort(), ['chest', 'feet', 'head', 'legs'])
assert.strictEqual(bare.worn.feet.id, 'dunemm:stillsuit_boots')
assert.deepStrictEqual(bare.bag.map(i => i.id), ['dune_worms:thumper'])
ctx.houseKit(bare)
assert.strictEqual(all(bare).length, 5, 'the kit came twice')

const dressed = player('fremen', { chest: item('minecraft:iron_chestplate') })
ctx.houseKit(dressed)
assert.strictEqual(dressed.worn.chest.id, 'minecraft:iron_chestplate', 'the worn piece was replaced')
assert(dressed.bag.some(i => i.id == 'dunemm:stillsuit_chestplate'), 'a piece was lost')

Object.keys(ctx.KITS).filter(h => h != 'fremen').forEach(h => {
  const p = player(h)
  ctx.houseKit(p)
  // the dress of the House, worn at once; never its real armour
  assert.deepStrictEqual(Object.keys(p.worn), LADDER.includes(h) ? ['head', 'chest', 'legs', 'feet'] : ['head'], h)
  assert.strictEqual(p.worn.head.id, 'dune:' + h + (LADDER.includes(h) ? '_recruit' : '') + '_helmet')
  assert.deepStrictEqual(all(p), kit(h))
  // the oath gives the first step of the ladder and nothing better (dune_armures.js); a House without a ladder yet gives its helmet
  if (LADDER.includes(h)) kit(h).filter(id => /_(helmet|chestplate|leggings|boots)$/.test(id)).forEach(id => assert(id.startsWith(`dune:${h}_recruit_`), id + ': too good for a recruit'))
  else assert(!kit(h).some(id => /_(chestplate|leggings|boots)$/.test(id)), h + ': an armour')
  const hat = player(h, { head: item('minecraft:iron_helmet') })
  ctx.houseKit(hat)
  assert.strictEqual(hat.worn.head.id, 'minecraft:iron_helmet', 'the worn piece was replaced')
  assert(hat.bag.some(i => i.id == 'dune:' + h + (LADDER.includes(h) ? '_recruit' : '') + '_helmet'), 'the helmet was lost')
})

// a full bag: the rest is kept, and comes once, as room is made
const full = player('smugglers')
full.room = 1
ctx.houseKit(full)
assert.deepStrictEqual(full.bag.map(i => i.id), ['dune:solari'])
ctx.houseOwed(full)
assert.strictEqual(full.bag.length, 1, 'given without room')
full.room = 2
ctx.houseOwed(full)
assert.strictEqual(full.bag.length, 2)
full.room = 9
for (let i = 0; i < 3; i++) { ctx.houseOwed(full); ctx.houseKit(full) }
assert.deepStrictEqual(all(full), kit('smugglers'))
assert.strictEqual(full.bag.find(i => i.id == 'dunemm:spice').count, 8, 'the number was lost')
console.log('house kit: ok')
