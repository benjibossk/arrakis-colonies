// The swordmaster's rapier and the slip-tip: rules (dune_fence_engine.js) and the blow itself (dune_fence.js).
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path')
const root = path.join(__dirname, '../server/kubejs')
const read = f => fs.readFileSync(path.join(root, f), 'utf8')
const hurt = [], bouting = {}
const ctx = vm.createContext({ String, Number, soundAt() {}, boutOf: p => bouting[p.uuid] || null, EntityEvents: { beforeHurt: f => hurt.push(f) } })
// in the order KubeJS reads them
vm.runInContext(read('server_scripts/dune_fence.js'), ctx)
vm.runInContext(read('server_scripts/dune_fence_engine.js'), ctx)

const level = { time: 1000 }
let n = 0
const being = (player, main, off) => {
  const e = { uuid: 'e' + ++n, id: n, level: level, x: 0, y: 0, z: 0, venom: 0, isLiving: () => true, isPlayer: () => player,
    mainHandItem: { id: main || 'minecraft:air' }, offHandItem: { id: off || 'minecraft:air' } }
  e.potionEffects = { add: () => e.venom++ }
  return e
}
const blow = (a, v, dmg, direct) => {
  const e = { entity: v, damage: dmg === undefined ? 10 : dmg, source: { actual: a, immediate: direct === false ? { id: -1 } : a } }
  hurt.forEach(f => f(e))
  return e.damage
}
const RAPIER = 'dune:lame_rapiere', SLIP = 'dune:lame_slip_tip'

// riposte: one answer, against the one who struck, soon enough
const me = being(true, RAPIER), foe = being(false), other = being(false)
assert.strictEqual(blow(me, foe), 10, 'no riposte unprovoked')
blow(foe, me)
assert.strictEqual(blow(me, other), 10, 'only against the striker')
assert.strictEqual(blow(me, foe), 15)
assert.strictEqual(blow(me, foe), 10, 'one answer per blow')
blow(foe, me); level.time += 41
assert.strictEqual(blow(me, foe), 10, 'too late')
blow(foe, me)
assert.strictEqual(blow(me, foe, 10, false), 10, 'a shot is not a thrust')
me.mainHandItem.id = 'dune:lame_atreides'
assert.strictEqual(blow(me, foe), 10, 'the riposte is the rapier\'s')

// slip-tip: left hand, another blade, every eight seconds, never in a formal duel
level.time = 5000
const two = being(true, 'dune:lame_atreides', SLIP), v = being(false)
assert.strictEqual(blow(two, v), 12); assert.strictEqual(v.venom, 1)
level.time += 100
assert.strictEqual(blow(two, v), 10, 'the left hand waits')
level.time += 60
two.mainHandItem.id = SLIP; two.offHandItem.id = 'minecraft:iron_sword'
assert.strictEqual(blow(two, v), 12, 'hands swapped by the left-hand blow')
assert.strictEqual(blow(being(true, SLIP), v), 10, 'alone it is a plain dagger')
assert.strictEqual(blow(being(true, SLIP, SLIP), v), 10, 'two tips are not a blade and a tip')
assert.strictEqual(blow(being(true, 'minecraft:bread', SLIP), v), 10)
const duellist = being(true, RAPIER, SLIP)
bouting[duellist.uuid] = {}
assert.strictEqual(blow(duellist, v), 10, 'no venom in a formal duel')
delete bouting[duellist.uuid]
const rival = being(true)
bouting[rival.uuid] = {}
assert.strictEqual(blow(duellist, rival), 10, 'nor against one who is duelling')

// the blades exist: item, recipe, model, moves
const items = read('startup_scripts/dune_items.js'), recipes = read('server_scripts/dune_recipes.js')
;['lame_rapiere', 'lame_slip_tip'].forEach(b => {
  assert(items.indexOf(b + ': [') > 0, b); assert(recipes.indexOf("'dune:" + b + "'") > 0, b)
  assert(JSON.parse(read('assets/dune/models/item/' + b + '.json')).parent)
  assert(JSON.parse(read('data/dune/weapon_attributes/' + b + '.json')).parent)
  assert(fs.existsSync(path.join(__dirname, '../mods-src/dune-pillards/src/main/resources/assets/dune_pillards/relief/arme_' + b + '.json')), b)
})
console.log('test_fence: ok')
