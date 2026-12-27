// The ground of a fort: a rail along the high stairs, and no way out across sand that lies on a void.
// node tools/test_fort_ground.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')
const src = read('dune_fort.js')

// flat rock at 60 (first free block 61), the fort floor ten blocks higher: ten steps on the north side
let blocks = {}
const id = (x, y, z) => blocks[x + ',' + y + ',' + z] || (y <= 60 ? 'minecraft:stone' : 'minecraft:air')
const ctx = {
  opsHigh: (s, at, x, z) => { let y = 80; while (id(x, y - 1, z) == 'minecraft:air') y--; return y },
  opsBlockId: (s, dim, x, y, z) => id(x, y, z),
  FRT_PLANS: { a: { n: 9 } },
  frtFind: (grid, ch) => grid.split('').map((c, i) => c == ch ? i : -1).filter(i => i >= 0)
}
vm.createContext(ctx)
const grab = head => { const a = src.indexOf(head); assert.ok(a >= 0, head + ' is missing'); return src.slice(a, src.indexOf('\n}', a) + 2) }
const line = head => { const a = src.indexOf(head); assert.ok(a >= 0, head + ' is missing'); return src.slice(a, src.indexOf('\n', a)) }
vm.runInContext(['const FRT_AIR =', 'const FRT_FALL =', 'const FRT_LOOSE =', 'const FRT_STEPS =', 'const frtSize =', 'const frtDoors =', 'const FRT_BLOCKS = {'].map(h => h == 'const FRT_BLOCKS = {' ? grab(h) : line(h)).join('\n') + '\n' +
  ['function frtBlockAt(', 'function frtHollow(', 'function frtRails(', 'function frtPaths('].map(grab).join('\n') +
  '\n;this.rail = FRT_BLOCKS.rail', ctx)

const grid = '.'.repeat(4) + 'E' + '.'.repeat(76)
const fort = () => {
  let run = { plan: 'a', grid: grid, dim: 'd', x: 0, z: 0, y: 70, low: [], steps: [] }
  for (let k = 1; 70 - k >= 61; k++) [9, 10].forEach(x => run.steps.push([x, -k, 61, 70 - k]))
  return run
}
const free = () => true
const run = fort(), steps = run.steps.length
ctx.frtRails(null, run, free)
const rails = run.steps.slice(steps)
assert.ok(rails.length, 'no rail beside a stair ten blocks high')
rails.forEach(r => {
  assert.ok(r[0] == 8 || r[0] == 11, 'a rail stands on the stair at ' + r[0])
  assert.strictEqual(ctx.frtBlockAt(run, r[0], r[3], r[1]), ctx.rail)
  assert.strictEqual(r[3], 70 + r[1] + 1, 'one block above its step')
})
// not beside the low end: one can step off there
assert.ok(!rails.some(r => r[1] <= -8), 'a rail beside a step one block high')
assert.ok(ctx.frtPaths(null, run), 'the stair still leads out')

// a rail is no way, even one low enough to be taken for a step
const across = flag => ({ plan: 'a', grid: grid, dim: 'd', x: 0, z: 0, y: 60, low: [], steps: [9, 10].map(x => [x, -1, 61, 61, flag]) })
assert.ok(ctx.frtPaths(null, across(0)))
assert.ok(!ctx.frtPaths(null, across(1)), 'a way out over a rail')

// thin sand on a void all around the fort: no way; the same sand on rock is one
const ring = (under) => {
  blocks = {}
  for (let x = -16; x <= 35; x++) for (let z = -16; z <= 35; z++) {
    let far = Math.max(-x, -z, x - 19, z - 19)
    if (far < 12 || far > 14) continue
    blocks[x + ',60,' + z] = 'minecraft:sand'
    blocks[x + ',59,' + z] = under
  }
}
ring('minecraft:cave_air')
assert.ok(!ctx.frtPaths(null, fort()), 'the only way out crosses a thin crust')
ring('minecraft:sandstone')
assert.ok(ctx.frtPaths(null, fort()), 'sand on rock holds')
// a way around the crust is taken
ring('minecraft:cave_air')
blocks['-5,59,-12'] = blocks['-5,59,-13'] = blocks['-5,59,-14'] = 'minecraft:stone'   // one causeway
assert.ok(ctx.frtPaths(null, fort()), 'the way around the crust')

// a whole ground on the ridges of dried salt, one over another; the same slabs over a laid floor are a building
Object.assign(ctx, { frtBlank: () => grid, frtReady: () => true, frtFree: () => true, grid: grid })
vm.runInContext(['const FRT_NATURAL =', 'const FRT_PANS =', 'const frtPanned =', 'const FRT_CRUST =', 'const FRT_PLANTS =', 'const FRT_DEEP ='].map(line).join('\n') + '\n' + grab('const frtSoil =') + '\n' + grab('function frtMeasure('), ctx)
const SLAB = 'minecraft:smooth_quartz_slab'
const salt = (...column) => {
  blocks = {}
  for (let x = -40; x <= 60; x++) for (let z = -40; z <= 60; z++) column.forEach((b, i) => { blocks[[x, 60 - i, z].join(',')] = b })
  return ctx.frtMeasure(null, {}, 'd', 'a', 0, 0, [], false)
}
assert.ok(salt('minecraft:calcite'), 'calcite refused')
assert.ok(salt(SLAB, 'minecraft:calcite'), 'a ridge of salt refused')
assert.ok(salt(SLAB, SLAB, 'minecraft:smooth_quartz', 'minecraft:calcite'), 'one ridge over another refused')
assert.ok(!salt(SLAB, 'minecraft:sandstone'), 'a laid floor accepted')
assert.ok(!salt(SLAB, SLAB, 'minecraft:air', 'minecraft:calcite'), 'slabs over a hollow accepted')
console.log('ok   ridges of salt are ground for a fort, laid slabs are not')
console.log('ok   rails on the high stairs, no way out over hollow sand')
