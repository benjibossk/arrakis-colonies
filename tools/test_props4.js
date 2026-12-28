// Fourth lot: the pain box, the Suk medical kit, the wall water-measure, the Sardaukar gun and the Suk
// doctor. Models, lang keys and the rules of dune_props4.js run in node with small stand-ins.
// Usage: node tools/test_props4.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const K = path.join(__dirname, '..', 'server', 'kubejs')
const MOD = path.join(__dirname, '..', 'mods-src', 'dune-pillards', 'src', 'main')
const read = f => fs.readFileSync(path.join(K, f), 'utf8').replace(/^\uFEFF/, '')
const code = read('server_scripts/dune_props4.js')

for (const m of ['item/pain_box', 'item/suk_medical_kit', 'block/water_measure_wall']) {
  const j = JSON.parse(read(`assets/dune/models/${m}.json`))
  assert(j.elements.length >= 20 && j.elements.length < 80, m + ': boxes')
  for (const t of Object.values(j.textures)) {
    const [space, file] = t.split(':')
    assert(fs.existsSync(path.join(K, 'assets', space, 'textures', file + '.png')), m + ': ' + t)
  }
}
for (const f of ['relief/arme_fusil_sardaukar', 'relief/pn_sukdoctor', 'relief/tenue_suk_doctor'])
  assert(fs.existsSync(path.join(MOD, 'resources/assets/dune_pillards', f + '.json')), f)

// every key the script asks for, the new items and the doctor's coat, in the eleven languages
const keys = [...code.matchAll(/TR\('(props4\.[a-z0-9_.]+)'(?!\s*\+)/g)].map(m => 'dune.' + m[1])
  .concat([0, 1, 2, 3].map(i => 'dune.props4.box.pain' + i),
    ['item.dune.pain_box', 'item.dune.suk_medical_kit', 'item.dune.fusil_sardaukar', 'block.dune.water_measure_wall'])
assert(keys.length > 20, 'keys found')
for (const l of ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']) {
  const lang = JSON.parse(read(`assets/dune/lang/${l}.json`)), peoples = JSON.parse(read(`assets/dune_peuples/lang/${l}.json`))
  for (const k of keys) assert(lang[k], l + ': ' + k)
  for (const q of ['helmet', 'chestplate', 'leggings', 'boots']) assert(peoples[`item.dune.suk_doctor_${q}`], l + ': coat ' + q)
}

// ---------- the Sardaukar gun: never better than the pack's other ranged weapons ----------
const tirs = read('server_scripts/dune_tirs.js')
const stat = id => {
  const m = tirs.match(new RegExp(`'${id}':\\s*\\{\\s*degats:\\s*([\\d.]+),\\s*recharge:\\s*(\\d+)`))
  assert(m, 'gun stats: ' + id)
  return { d: +m[1], r: +m[2] }
}
const sard = stat('dune:fusil_sardaukar'), hark = stat('dune:fusil_harkonnen')
assert(sard.d <= hark.d && sard.d / sard.r <= hark.d / hark.r + 1e-9, 'no stronger than the Harkonnen rifle')
assert(read('startup_scripts/dune_items.js').includes("'dune:fusil_sardaukar'"), 'gun registered')

// ---------- the hooks in the shared scripts ----------
assert(read('server_scripts/dune_acts.js').includes('p4Mohiam(p)'), 'Mohiam lends the box')
const suk = read('server_scripts/dune_wikipeople_suk.js')
assert(suk.includes('p4KitGive(p)') && suk.includes('if (mine && p4SukKit(p)) return'), 'the doctor gives and refills')

// ---------- the rules ----------
const on = {}, told = [], cmds = []
let day = 0, time = 1000, lines = [], tickFn
const server = { overworld: () => ({ dayTime: () => day, time }), players: [], runCommandSilent: c => cmds.push(c) }
const player = () => {
  const d = {}, inv = [], sick = new Set()
  const p = { username: 'a', uuid: 'u1', server, hp: 20, sneaking: false, hand: 'minecraft:air', given: [], sick,
    persistentData: { getInt: k => d[k] || 0, putInt: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v },
      getDouble: k => d[k] || 0, putDouble: (k, v) => { d[k] = v } },
    getHealth: () => p.hp, getMaxHealth: () => 20, setHealth: v => { p.hp = v }, isAlive: () => true, isCrouching: () => p.sneaking,
    getMainHandItem: () => ({ id: p.hand }), give: i => { p.given.push(i); inv.push(i) }, count: id => inv.filter(i => i === id).length,
    potionEffects: { isActive: id => sick.has(id) }, tell: m => told.push(m.key) }
  return p
}
const text = key => ({ key, color: () => ({ key }) })
const ctx = { TR: text, Item: { of: id => id }, soundAt: () => {}, dvCount: (p, id) => p.count(id),
  wtlLines: () => lines, wtlMem: {},
  ItemEvents: { rightClicked: (id, fn) => { on[id] = fn } }, BlockEvents: { rightClicked: (id, fn) => { on[id] = fn } },
  ServerEvents: { recipes: () => {}, tick: fn => { tickFn = fn } } }
vm.createContext(ctx)
vm.runInContext(code, ctx, { filename: 'dune_props4.js' })
const run = ticks => { for (let i = 0; i < ticks; i++) tickFn({ server }) }
const use = (id, p) => { told.length = 0; on[id]({ player: p, server, hand: 'MAIN_HAND', cancel: () => {} }) }
const fresh = () => { const p = player(); p.uuid = 'u' + Math.random(); server.players = [p]; return p }

// the box is lent once
let a = fresh()
ctx.p4Mohiam(a); ctx.p4Mohiam(a)
assert.deepStrictEqual(a.given, ['dune:pain_box'])

// never sneaking: nothing happens, the day is not spent
use('dune:pain_box', a); run(80)
assert.strictEqual(told.at(-1), 'props4.box.withdrawn'); assert.strictEqual(a.hp, 20)
// holding ten seconds passes
use('dune:pain_box', a); assert.strictEqual(told[0], 'props4.box.start')
a.sneaking = true; run(210)
assert.strictEqual(told.at(-1), 'props4.box.passed'); assert.strictEqual(a.hp, 20)
assert(cmds.at(-1).includes('minecraft:resistance'))
use('dune:pain_box', a); assert.strictEqual(told[0], 'props4.box.today')
day = 24000
// drawing back wounds, never kills, never heals
for (const [hp, after] of [[20, 14], [5, 2], [1, 1]]) {
  a = fresh(); a.hp = hp
  use('dune:pain_box', a); a.sneaking = true; run(40); a.sneaking = false; run(2)
  assert.strictEqual(told.at(-1), 'props4.box.needle'); assert.strictEqual(a.hp, after, 'needle from ' + hp)
}

// the kit: no dose lost when there is nothing to treat, three doses, a rest between them
a = fresh()
use('dune:suk_medical_kit', a); assert.strictEqual(told[0], 'props4.kit.well')
a.hp = 2
use('dune:suk_medical_kit', a); assert.strictEqual(told[0], 'props4.kit.used'); assert.strictEqual(a.hp, 10)
use('dune:suk_medical_kit', a); assert.strictEqual(told[0], 'props4.kit.rest'); assert.strictEqual(a.hp, 10)
time += 600; a.hp = 2; use('dune:suk_medical_kit', a)
time += 600; a.hp = 2; use('dune:suk_medical_kit', a)
time += 600; a.hp = 2; use('dune:suk_medical_kit', a)
assert.strictEqual(told[0], 'props4.kit.empty'); assert.strictEqual(a.hp, 2)
// the doctor: refills a held kit, gives one only to who has none
a.hand = 'dune:suk_medical_kit'
assert.strictEqual(ctx.p4SukKit(a), true)
time += 600; use('dune:suk_medical_kit', a); assert.strictEqual(told[0], 'props4.kit.used')
a.hand = 'minecraft:air'
assert.strictEqual(ctx.p4SukKit(a), false); assert.strictEqual(ctx.p4SukKit(a), false)
assert.deepStrictEqual(a.given, ['dune:suk_medical_kit'])

// the wall panel: only the player's canals; sneaking leaves the click to the game
a = fresh()
lines = [{ id: 1, owner: 'a', x: 1, z: 2 }, { id: 2, owner: 'b', x: 3, z: 4 }, { id: 3, owner: 'a', x: 5, z: 6 }]
ctx.wtlMem[1] = { status: 'held', inside: 12 }; ctx.wtlMem[3] = { status: 'down' }
use('dune:water_measure_wall', a)
assert.deepStrictEqual(told, ['props4.wall.title', 'props4.wall.held', 'props4.wall.down', 'props4.wall.jons'])
lines = []; use('dune:water_measure_wall', a); assert.strictEqual(told[1], 'props4.wall.none')
a.sneaking = true; use('dune:water_measure_wall', a); assert.strictEqual(told.length, 0)

console.log('test_props4 OK')
