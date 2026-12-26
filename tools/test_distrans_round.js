// The round of a messenger bat: a narrow trough between two dunes is room enough.
// node tools/test_distrans_round.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_distrans.js'), 'utf8')
const from = src.indexOf('// Its round:'), code = src.slice(from, src.indexOf('function dstGone(', from))

// level ground within `half` blocks of the line z = 0.5, dunes ten blocks higher on both sides
let half = 4, turn = 0
const math = Object.create(Math)
math.random = () => turn
const ctx = { Math: math, DST: { spots: 5 }, opsLoaded: () => true, opsBlockId: () => 'minecraft:sand', opsHigh: (s, at, x, z) => Math.abs(z) <= half ? 64 : 74 }
vm.createContext(ctx)
vm.runInContext(code, ctx)

const p = { x: 0.5, y: 64, z: 0.5 }
for (let i = 0; i < 100; i++) {
  turn = i / 100
  let spots = ctx.dstRound(null, p, 'd')
  assert.ok(spots && spots.length >= 3, 'no round in a trough nine blocks wide, turn ' + turn)
  spots.forEach(a => assert.ok(Math.abs(a[1] - p.y) <= 6, 'a place on a dune'))
}
half = -1
assert.strictEqual(ctx.dstRound(null, p, 'd'), null, 'no level ground, no bat')
console.log('messenger bat round: ok')
