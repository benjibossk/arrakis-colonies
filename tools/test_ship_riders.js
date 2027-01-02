// Somebody standing aboard keeps their place while the ship leans. Run: node tools/test_ship_riders.js
const fs = require('fs')
const path = require('path')
const assert = require('assert')

const main = path.join(__dirname, '..', 'mods-src/dune-ships/src/main')
const read = f => fs.readFileSync(path.join(main, f), 'utf8').replace(/\r\n/g, '\n')
let count = 0
const test = (name, run) => { try { run(); count++ } catch (e) { console.error('FAILED: ' + name); throw e } }

// room left, straight up, for an upright box of this width between a floor and a ceiling that lean together
const room = (height, width, degrees) => {
  const lean = degrees * Math.PI / 180
  return height / Math.cos(lean) - width * Math.tan(lean)
}

test('a player of 1.8 blocks never touches both floor and ceiling of a cabin two blocks high', () => {
  for (let lean = 0; lean <= 60; lean++) assert.ok(room(2, 0.6, lean) > 1.8, 'caught at ' + lean)
})
test('a villager does, in a dive: this is the case the mod has to hold', () => {
  assert.ok(room(2, 0.6, 14) < 1.95)
  assert.ok(room(3, 0.6, 14) > 1.95)
})
test('the correction is loaded, and leaves players and walkers alone', () => {
  assert.ok(JSON.parse(read('resources/dune_ships.mixins.json')).mixins.includes('LowCeilingMixin'))
  const mixin = read('java/fr/dune/ships/mixin/LowCeilingMixin.java')
  assert.ok(mixin.includes('entity instanceof Player'))
  assert.ok(mixin.includes('asked.horizontalDistanceSqr() > WALKING * WALKING'))
  assert.ok(mixin.includes('info.motion.y'), 'the height is still the one of Sable')
})
test('a carrier resting on its load can hook it again', () => {
  assert.ok(read('java/fr/dune/ships/Lifts.java').includes('above >= -TOUCH'))
})
console.log(count + ' tests passed')
