// Plays the four effects of the House skills without Minecraft: price, water, noise on the sand, camps (issue #36).
// node tools/test_skills.js
// The real KubeJS scripts are loaded with the game stubbed; it does not replace a try in game.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const kjs = path.join(__dirname, '../server/kubejs')

// stands for any Java class or KubeJS event: every property and every call answers itself
const any = new Proxy(function () {}, {
  get: (t, k) => k === Symbol.toPrimitive ? () => 0 : any,
  apply: () => any, construct: () => any
})
const ticks = []
let faction = '', roll = 0, drunk = [], camps = 0
const math = Object.create(Math)
math.random = () => roll
const base = {
  Math: math, console, Java: { loadClass: () => any, tryLoadClass: () => any },
  ServerEvents: new Proxy({}, { get: (t, k) => k === 'tick' ? f => ticks.push(f) : any }),
  getFaction: () => faction, getRep: () => 0, choamEmbargoed: () => false, leadPriced: () => false,
  difficulty: () => ({ noise: 1, camp: 1 }), TR: () => any
}
for (const k of ['PlayerEvents', 'EntityEvents', 'BlockEvents', 'ItemEvents', 'LevelEvents', 'NetworkEvents', 'Item', 'Text']) base[k] = any
const ctx = vm.createContext(base)
for (const f of ['dune_house_skills.js', 'dune_houses.js', 'dune_survival.js', 'dune_camps.js'])
  vm.runInContext(fs.readFileSync(path.join(kjs, 'server_scripts', f), 'utf8').replace('const lancerCamp =', 'var lancerCamp ='), ctx, { filename: f })

const tags = new Set()
const player = {
  uuid: 'u', x: 0, z: 0, tags: { contains: t => tags.has(t) }, level: { dimension: 'dune:arrakis' }, server: {},
  isCreative: () => false, isSpectator: () => false, isCrouching: () => false, isSprinting: () => false,
  onGround: () => true, tell: () => {}
}
const withSkill = (names, f) => { tags.clear(); names.forEach(n => tags.add('dune_sk_' + n)); const r = f(); tags.clear(); return r }

// Price: 10 % off what a caravan asks, never on money
const price = (item, spice) => vm.runInContext('housePrice', ctx)(player, 'fremen', item, spice)
faction = 'atreides'
assert.strictEqual(price('minecraft:bread', 20), 20)
assert.strictEqual(withSkill(['price'], () => price('minecraft:bread', 20)), 18)
assert.strictEqual(withSkill(['price'], () => price('dune:solari', 20)), 20)
console.log('price: 20 spice -> 18, solari unchanged')

// Water: one more thirst point every 10 minutes on Arrakis
ctx.hydrate = (p, n) => drunk.push(n)
const water = ticks.find(f => String(f).includes("houseSkill(p, 'water')"))
const drink = () => { drunk = []; water({ server: { tickCount: 6000, players: [player] } }); return drunk[0] || 0 }
for (const [house, plain] of [['atreides', 0], ['fremen', 1], ['harkonnen', -1]]) {
  faction = house
  assert.strictEqual(drink(), plain, house)
  assert.strictEqual(withSkill(['water'], drink), plain + 1, house + ' with the skill')
}
console.log('water: +1 point every 10 min (Harkonnen -1 -> 0)')

// Noise: seconds of straight walking before the worm comes
faction = 'atreides'
let called = false
ctx.wormPending = {}
ctx.onSand = () => true; ctx.awaitingOath = () => false; ctx.wormSpares = p => p.spared === true; ctx.wormHear = () => {}; ctx.callWorm = () => { called = true }; ctx.immInBase = p => p.home === true
let run = 0
const seconds = () => {
  called = false; player.uuid = 'run' + run++; player.x = 0
  for (let s = 0; s < 200; s++) { vm.runInContext('sandRhythm', ctx)(player, s); if (called) return s; player.x += 4 }
  return Infinity
}
const plain = seconds(), one = withSkill(['noise'], seconds), two = withSkill(['noise', 'noise2'], seconds)
assert(plain < one && one < two, 'noise skills must delay the worm')
player.spared = true
assert.strictEqual(seconds(), Infinity, 'steps call the worm while it spares the player')
player.spared = false
// at home no worm comes: nothing is announced either
const told = player.tell, heard = []
player.tell = m => heard.push(m); player.home = true
assert.strictEqual(seconds(), Infinity, 'steps call the worm into a base'); assert.strictEqual(heard.length, 0, 'a false alarm at home')
player.home = false; seconds(); assert(heard.length > 0, 'no warning in the open desert'); player.tell = told
console.log('noise: worm after ' + plain + ' s, one skill ' + one + ' s, two ' + two + ' s')

// Camps: 40 % of the spontaneous camps settle nowhere
faction = 'corrino'
ctx.fairPick = l => l[0]; ctx.lancerCamp = () => camps++
const camp = ticks.find(f => String(f).includes('lancerCamp(p, false, null)'))
const settle = () => {
  camps = 0
  for (let i = 0; i < 100; i++) {
    let n = 0
    math.random = () => n++ === 0 ? 0 : i / 100 // first draw: a camp is due; second: the skill
    camp({ server: { tickCount: 0, players: [player] } })
  }
  return camps
}
assert.strictEqual(settle(), 100)
assert.strictEqual(withSkill(['camp'], settle), 60)
console.log('camps: 60 of 100 settle with the skill')

// Every tag the trees give is read by the scripts, and every tag the scripts know is given by a tree
const given = new Set()
const trees = path.join(kjs, 'data/dune/puffish_skills/categories')
for (const d of fs.readdirSync(trees).filter(d => d.startsWith('house_')))
  for (const m of fs.readFileSync(path.join(trees, d, 'definitions.json'), 'utf8').matchAll(/"tag":\s*"dune_sk_(\w+)"/g)) given.add(m[1])
assert.deepStrictEqual([...given].sort(), [...vm.runInContext('HSK_TAGS', ctx)].sort())
console.log('ok')
