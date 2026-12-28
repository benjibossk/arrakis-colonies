// Two places of a mission joined by a load or by a clock stay within reach, whatever the draw (dune_ops.js, opsPlaces).
// tools/test_story.js draws each mission once or twice and sees a rare draw only by luck: here, thousands of them.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const dir = path.join(__dirname, '../server/kubejs/server_scripts')
const src = fs.readFileSync(path.join(dir, 'dune_ops.js'), 'utf8').replace(/\r/g, '')
const cut = name => { const at = src.indexOf('function ' + name + '('); assert(at >= 0, name); return src.slice(at, src.indexOf('\n}\n', at) + 3) }
const c8 = fs.readFileSync(path.join(dir, 'dune_story_c8.js'), 'utf8').replace(/\r/g, '')
const at = c8.indexOf('Object.assign(OPS_PLACES'), data = c8.slice(at, c8.indexOf('\n})\n', at) + 4)
const box = { Math, console, OPS_PLACES: {}, OPS_ARRAKIS: 'a', OPS_GIEDI: 'g', DV_PLANETS: {}, opsFind: () => null, steps: [] }
;['wallach', 'caladan', 'kaitain'].forEach(k => { box.DV_PLANETS[k] = { dim: k, x: 0, z: 0 } })
vm.createContext(box)
vm.runInContext(data + 'function opsSteps() { return steps }\n' + cut('opsAround') + cut('opsPlaces'), box)

const level = { getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }) }
const draw = steps => { box.steps = steps; return box.opsPlaces({ getLevel: () => level }, { x: 0, y: 0, z: 0 }, {}) }
const gap = (p, a, b) => Math.hypot(p[a].x - p[b].x, p[a].z - p[b].z)
const cases = {
  'a load': [{ place: 'e6_grove' }, { place: 'e6_edge' }, { place: 'e6_hill', from: 'e6_edge' }],
  'a load, the far end first': [{ place: 'e6_hill' }, { place: 'e6_edge', from: 'e6_hill' }],
  'a clock': [{ place: 'e6_edge' }, { place: 'e6_hill', limit: 60 }],
}
Object.keys(cases).forEach(name => {
  let most = 0, least = 1e9
  for (let i = 0; i < 20000; i++) { const d = gap(draw(cases[name]), 'e6_edge', 'e6_hill'); most = Math.max(most, d); least = Math.min(least, d) }
  assert(most <= 600, name + ': ' + Math.round(most) + ' blocks to go')
  if (name != 'a clock') assert(least >= 100, name + ': starts where it ends, ' + Math.round(least) + ' blocks')
  console.log('ok   ' + name + ': ' + Math.round(least) + ' to ' + Math.round(most) + ' blocks')
})
