// Third lot: the court dagger, the bodkin, the arbiter's medallion and the armsmaster. Models, lang keys
// and the rules of dune_props3.js run in node with small stand-ins. Usage: node tools/test_props3.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const K = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(K, f), 'utf8').replace(/^\uFEFF/, '')

// relief models and their textures; the free crysknife of the dunemm mod is replaced by ours
for (const [ns, m] of [['dune', 'emperors_blade'], ['dune', 'bodkin'], ['dune', 'arbiter_medallion'], ['dune', 'water_of_life'], ['dunemm', 'crysknife']]) {
  const j = JSON.parse(read(`assets/${ns}/models/item/${m}.json`))
  assert(j.elements.length >= 15 && j.elements.length < 60, m + ': boxes')
  for (const t of Object.values(j.textures)) {
    const [space, file] = t.split(':')
    assert(fs.existsSync(path.join(K, 'assets', space, 'textures', file + '.png')), m + ': ' + t)
  }
  for (const v of ['gui', 'ground', 'firstperson_righthand', 'thirdperson_righthand']) assert(j.display[v], m + ': ' + v)
}

const code = read('server_scripts/dune_props3.js')
const keys = ['item.dune.emperors_blade', 'item.dune.bodkin', 'item.dune.arbiter_medallion',
  'entity.dune.npc_armsmaster', 'entity.dune.npc_armsmaster_hk']
  .concat(['medal.worn', 'medal.taken', 'medal.held', 'medal.given', 'honour', 'arms.refuse', 'arms.tomorrow', 'arms.tip1', 'arms.tip2',
    'arms.tip3', 'arms.tip4', 'arms.ladder', 'arms.count', 'arms.gift'].map(k => 'dune.props3.' + k))
const dress = ['swordmaster', 'swordmaster_hk'].flatMap(o => ['helmet', 'chestplate', 'leggings', 'boots'].map(q => `item.dune.${o}_${q}`))
for (const l of ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']) {
  const lang = JSON.parse(read(`assets/dune/lang/${l}.json`)), peoples = JSON.parse(read(`assets/dune_peuples/lang/${l}.json`))
  for (const k of keys) assert(lang[k], l + ': ' + k)
  for (const k of dress) assert(peoples[k], l + ': ' + k)
}
const arbiter = read('server_scripts/dune_arbiter.js')
assert(arbiter.includes('arbBadge(p)') && arbiter.includes('arbHonour(p)'), 'the arbiter calls the two hooks')

// ---------- the rules ----------
const on = {}, said = [], told = []
const data = () => { const d = {}; return { getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v } } }
let clock = 6000, rep = 0, faction = 'atreides', ladder = { open: false }, guards = {}
const server = { overworld: () => ({ dayTime: () => clock }) }
const player = () => {
  const slots = {}
  const p = { username: 'a', server, persistentData: data(), effects: [], given: [],
    give: i => p.given.push(i), tell: m => told.push(m.key), potionEffects: { add: (id, t) => p.effects.push([id, t]) },
    getItemBySlot: s => ({ isEmpty: () => !slots[s] }), setItemSlot: (s, i) => { slots[s] = i } }
  return p
}
// the Curios necklace slot: null when the slot does not exist (old jar)
let neck = []
const stack = () => ({ isEmpty: () => !neck[0] })
const curios = { getCuriosInventory: () => ({ orElse: () => neck == null ? null : {
  getStacksHandler: id => ({ orElse: () => id != 'necklace' ? null : {
    getSlots: () => 1, getStacks: () => ({ getStackInSlot: stack, setStackInSlot: (i, v) => { neck[i] = v } }) } }) } }) }
const text = key => ({ key, color: () => ({ key }) })
const ctx = { TR: text, dvPick: () => {}, Java: { loadClass: () => curios }, console, Item: { of: id => id }, getFaction: () => faction, getRep: () => rep, sietchSays: (p, who, m) => said.push(m.key),
  bladeLoad: () => ladder, bladeOf: () => ({ guards }), BLADE_ORDER: ['g1', 'g2', 'g3'],
  ItemEvents: { rightClicked: (id, fn) => { on[id] = fn }, entityInteracted: fn => { on.talk = fn } },
  ServerEvents: { recipes: () => {}, tick: () => {} } }
vm.createContext(ctx)
vm.runInContext(code, ctx, { filename: 'dune_props3.js' })

// medallion: given once, worn in the necklace slot, never on the head; the dagger for the third right ruling, once
const a = player()
ctx.arbBadge(a); ctx.arbBadge(a)
assert.deepStrictEqual(a.given, ['dune:arbiter_medallion'])
const item = { count: 1 }
const wear = () => { told.length = 0; on['dune:arbiter_medallion']({ player: a, item, cancel: () => {} }); return told[0] }
assert.strictEqual(wear(), 'props3.medal.worn')
assert.strictEqual(item.count, 0)
assert.deepStrictEqual(neck, ['dune:arbiter_medallion'])
assert.strictEqual(a.getItemBySlot('head').isEmpty(), true)
item.count = 1
assert.strictEqual(wear(), 'props3.medal.taken')
assert.strictEqual(item.count, 1)
neck = null
assert.strictEqual(wear(), 'props3.medal.held')
assert.strictEqual(item.count, 1)
for (let i = 0; i < 5; i++) ctx.arbHonour(a)
assert.deepStrictEqual(a.given.slice(1), ['dune:emperors_blade'])

// armsmaster: enemies refused, one lesson a day, the outfit once at the fifth
const b = player()
const talk = who => {
  said.length = 0; told.length = 0
  on.talk({ hand: 'MAIN_HAND', entity: b, target: { tags: { contains: t => t == 'dune_npc_' + who } }, cancel: () => {} })
  return said.slice()
}
assert.deepStrictEqual(talk('armsmaster_hk'), ['props3.arms.refuse'])
rep = -1
assert.deepStrictEqual(talk('armsmaster'), ['props3.arms.refuse'])
rep = 0
assert.deepStrictEqual(talk('armsmaster'), ['props3.arms.tip1'])
assert.deepStrictEqual(b.effects, [['minecraft:strength', 1200], ['minecraft:speed', 1200]])
assert.deepStrictEqual(talk('armsmaster'), ['props3.arms.tomorrow'])
clock += 24000
ladder = { open: true }
assert.deepStrictEqual(talk('armsmaster'), ['props3.arms.tip2', 'props3.arms.ladder'])
clock += 24000
guards = { g1: true, g2: true }
b.effects.length = 0
assert.deepStrictEqual(talk('armsmaster'), ['props3.arms.tip3'])
assert.strictEqual(b.effects[0][1], 2000)
for (let i = 0; i < 4; i++) { clock += 24000; talk('armsmaster') }
assert.deepStrictEqual(b.given, ['helmet', 'chestplate', 'leggings', 'boots'].map(q => 'dune:swordmaster_' + q))

console.log('test_props3 OK')
