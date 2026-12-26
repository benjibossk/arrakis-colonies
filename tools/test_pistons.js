// A piston moves nothing of a hunt or of a fort, and pushes nothing into a fort.
// node tools/test_pistons.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')

const pos = (x, y, z) => ({ getX: () => x, getY: () => y, getZ: () => z, relative: d => pos(x + d[0], y + d[1], z + d[2]), offset: (a, b, c) => pos(x + a, y + b, z + c) })
const list = a => ({ size: () => a.length, get: i => a[i] })
const EAST = [1, 0, 0], WEST = [-1, 0, 0]
EAST.getOpposite = () => WEST

let handler = null, where = '', piston = 'minecraft:piston', world = {}, errors = []
// one marked block of a hunt at 0 64 0, one fort over x 100..108
const ctx = {
  NativeEvents: { onEvent: (name, f) => { assert.ok(/PistonEvent\$Pre$/.test(name)); handler = f } },
  hntMem: { keys: { 'd 0 64 0': 1 } },
  hntLoad: () => ({}),
  hntKeys: () => ctx.hntMem.keys,
  hntKey: (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z,
  frtLoad: () => ({}),
  frtOwnIn: (st, dim, x, y, z) => dim == 'd' && x >= 100 && x < 109 ? {} : null,
  opsBlockId: (s, dim, x, y, z) => x + ' ' + y + ' ' + z == where ? piston : world[x + ' ' + y + ' ' + z] || 'minecraft:air',
  console: { error: m => errors.push(m) }
}
vm.createContext(ctx)
vm.runInContext(read('dune_pistons.js'), ctx)

const stops = (at, out, push, gone) => {
  let dir = EAST, way = out ? dir : WEST, stopped = false
  where = at.getX() + ' ' + at.getY() + ' ' + at.getZ()
  handler({
    getLevel: () => ({ dimension: 'd', getServer: () => ({}) }),
    getPos: () => at, getDirection: () => dir, getPistonMoveType: () => out ? 'EXTEND' : 'RETRACT',
    getStructureHelper: () => ({ resolve: () => out, getToPush: () => list(push || []), getToDestroy: () => list(gone || []), getPushDirection: () => way }),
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
// air cannot be drawn: the air of a fort, in front of the piston or beside its slime, never keeps it out
assert.ok(!stops(pos(98, 64, 0), false), 'the air of a fort keeps a sticky piston out')
for (const goo of ['slime_block', 'honey_block']) {
  world = { '99 64 0': 'minecraft:' + goo }
  assert.ok(!stops(pos(97, 64, 0), false), goo + ' beside the air of a fort keeps the piston out')
  world['100 64 0'] = 'minecraft:sandstone'
  assert.ok(stops(pos(97, 64, 0), false), goo + ' draws a block out of a fort')
}
// and nothing is drawn into a fort: by the head, or far along a chain of slime
world = { '109 64 0': 'minecraft:stone' }
assert.ok(stops(pos(107, 64, 0), false), 'a block is drawn into a fort')
world = { '111 64 0': 'minecraft:slime_block', '111 65 0': 'minecraft:slime_block', '110 65 0': 'minecraft:slime_block' }
assert.ok(!stops(pos(109, 64, 0), false), 'a chain of slime which stays out of the fort')
world['109 65 0'] = 'minecraft:stone'
assert.ok(stops(pos(109, 64, 0), false), 'a chain of slime draws a block into a fort')
world = { '100 64 0': 'minecraft:sandstone' }
assert.ok(stops(pos(98, 64, 0), false), 'a sticky piston draws from a fort')
assert.ok(!stops(pos(10, 64, 0), false), 'nothing to draw, far from all')
// a chain of slime, and a block of the hunt at its far end
Object.assign(world, { '-3 63 0': 'minecraft:slime_block', '-2 63 0': 'minecraft:slime_block', '-1 63 0': 'minecraft:stone' })
assert.ok(!stops(pos(-5, 63, 0), false), 'slime which holds nothing of ours')
// the block of the hunt stands on the last of the slime
Object.assign(world, { '-1 63 0': 'minecraft:slime_block', '0 63 0': 'minecraft:slime_block', '0 64 0': 'minecraft:stone' })
assert.ok(stops(pos(-5, 63, 0), false), 'slime far down the chain holds a block of a hunt')
world = {}
for (let x = 20; x < 60; x++) for (let y = 50; y < 90; y++) world[x + ' ' + y + ' 0'] = 'minecraft:slime_block'
assert.ok(!stops(pos(30, 64, 0), false), 'a wall of slime does not run for ever')
piston = 'minecraft:piston'
assert.ok(!stops(pos(98, 64, 0), false, [pos(100, 64, 0)]), 'a plain piston draws nothing and may retract')
// an error never reaches the server, and is told once
assert.strictEqual(errors.length, 0)
ctx.frtLoad = () => { throw new Error('broken') }
assert.ok(!stops(pos(10, 64, 0), true) && !stops(pos(10, 64, 0), true))
assert.strictEqual(errors.length, 1)
console.log('pistons: ok')
