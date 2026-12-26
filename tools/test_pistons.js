// A piston moves nothing of a hunt or of a fort, and pushes nothing into a fort.
// node tools/test_pistons.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')

const pos = (x, y, z) => ({ getX: () => x, getY: () => y, getZ: () => z, relative: d => pos(x + d[0], y + d[1], z + d[2]) })
const list = a => ({ size: () => a.length, get: i => a[i] })
const EAST = [1, 0, 0], WEST = [-1, 0, 0]

let handler = null, piston = 'minecraft:piston'
// one marked block of a hunt at 0 64 0, one fort over x 100..108
const ctx = {
  NativeEvents: { onEvent: (name, f) => { assert.ok(/PistonEvent\$Pre$/.test(name)); handler = f } },
  hntMem: { keys: { 'd 0 64 0': 1 } },
  hntLoad: () => ({}),
  hntKeys: () => ctx.hntMem.keys,
  hntKey: (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z,
  frtLoad: () => ({}),
  frtOwnIn: (st, dim, x, y, z) => dim == 'd' && x >= 100 && x < 109 ? {} : null,
  opsBlockId: () => piston
}
vm.createContext(ctx)
vm.runInContext(read('dune_pistons.js'), ctx)

const stops = (at, out, push, gone) => {
  let dir = EAST, way = out ? dir : WEST, stopped = false
  handler({
    getLevel: () => ({ dimension: 'd', getServer: () => ({}) }),
    getPos: () => at, getDirection: () => dir, getPistonMoveType: () => out ? 'EXTEND' : 'RETRACT',
    getStructureHelper: () => ({ resolve: () => true, getToPush: () => list(push || []), getToDestroy: () => list(gone || []), getPushDirection: () => way }),
    setCanceled: v => { stopped = v }
  })
  return stopped
}

assert.ok(!stops(pos(10, 64, 0), true, [pos(11, 64, 0)]), 'a piston far from all is left alone')
assert.ok(stops(pos(-1, 64, 0), true, [pos(0, 64, 0)]), 'a block of a hunt is pushed')
assert.ok(stops(pos(-1, 64, 0), true, [], [pos(0, 64, 0)]), 'a torch of a hunt is broken off')
assert.ok(stops(pos(101, 64, 0), true, [pos(102, 64, 0)]), 'a block of a fort is pushed')
assert.ok(stops(pos(98, 64, 0), true, [pos(99, 64, 0)]), 'a block is pushed into a fort')
assert.ok(stops(pos(99, 64, 0), true), 'the head goes into a fort')
piston = 'minecraft:sticky_piston'
assert.ok(stops(pos(98, 64, 0), false, [pos(100, 64, 0)]), 'a sticky piston draws from a fort')
piston = 'minecraft:piston'
assert.ok(!stops(pos(98, 64, 0), false, [pos(100, 64, 0)]), 'a plain piston draws nothing and may retract')
console.log('pistons: ok')
