// The rules of the convoys, without the game: node tools/test_convoy.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), ctx = vm.createContext({ console })
const names = ['convoyNew', 'convoyRoad', 'convoyAt', 'convoyCount', 'convoyTotal', 'convoyMen', 'convoyLoad', 'convoyEscort', 'convoyRaiders', 'convoyGo', 'convoyStep', 'convoyFall',
  'convoyShare', 'CONVOY_HOLD_MAX', 'CONVOY_FIGHT', 'FRONT_NEEDS']
;['dune_war_engine.js', 'dune_front_engine.js', 'dune_convoy_engine.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }))
vm.runInContext(`;this.g = { ${names.join(', ')} }`, ctx)
const g = ctx.g, plain = o => JSON.parse(JSON.stringify(o))
const make = () => g.convoyNew(1, 'front', 'atreides', 'harkonnen', { x: 0, z: 0 }, { x: 300, z: 400 }, 'a', 3)
const room = { bread: 64, water: 16, powder: 16, sheet: 96 }

// the road
assert.strictEqual(g.convoyRoad({ x: 0, z: 0 }, { x: 50, z: 0 }), 'near')
assert.strictEqual(g.convoyRoad({ x: 0, z: 0 }, { x: 5000, z: 0 }), 'far')
assert.strictEqual(g.convoyRoad({ x: 0, z: 0 }, { x: 300, z: 0 }), '')
assert.deepStrictEqual(plain(g.convoyAt(make(), 250)), { x: 150, z: 200 })
assert.deepStrictEqual(plain(g.convoyAt(make(), 9999)), { x: 300, z: 400 })

// loading: never more than what is needed, from everybody together
{
  const c = make()
  assert.strictEqual(g.convoyLoad(c, room, 'a', 'bread', 40), 40)
  assert.strictEqual(g.convoyLoad(c, room, 'b', 'bread', 40), 24)
  assert.strictEqual(g.convoyLoad(c, room, 'b', 'bread', 40), 0)
  assert.strictEqual(g.convoyLoad(c, room, 'a', 'unknown', 40), 0)
  assert.strictEqual(g.convoyLoad(c, { sheet: 5000 }, 'a', 'sheet', 5000), g.CONVOY_HOLD_MAX - 64)
  assert(g.convoyEscort(c, 'a', 'atreides') && g.convoyEscort(c, 'a', 'mercenary') && !g.convoyEscort(c, 'a', 'atreides'))
  assert.strictEqual(g.convoyMen(c), 6)
}
// raiders grow with the players and the load, and shrink with the escort
{
  const of = (n, load, squads, diff) => { const c = make(); g.convoyLoad(c, { sheet: 999 }, 'a', 'sheet', load); for (let i = 0; i < squads; i++) g.convoyEscort(c, 'a', 'atreides'); return g.convoyRaiders(c, n, diff || 'standard') }
  assert(of(1, 160, 0) < of(2, 160, 0) && of(2, 160, 0) < of(4, 160, 0) && of(4, 160, 0) < of(8, 160, 0))
  assert(of(4, 10, 0) < of(4, 160, 0) && of(4, 160, 2) < of(4, 160, 0))
  assert(of(4, 160, 0, 'story') < of(4, 160, 0, 'harsh'))
  assert(of(1, 160, 1) <= 5 && of(8, 160, 0, 'harsh') <= 24, 'one player can win; the limit of enemies is enough')
}
// the ambush keeps away from colonies; without a clear place there is none
{
  const c = make()
  g.convoyGo(c, () => 0, (x, z) => Math.hypot(x, z) > 260)
  assert(c.ambush > 260 && c.ambush < 470)
  g.convoyGo(c, () => 0.5, () => false)
  assert.strictEqual(c.ambush, -1)
}
// alone the cart does not move; it arrives once
{
  const c = make()
  g.convoyGo(c, () => 0, () => false)
  assert.strictEqual(g.convoyStep(c, { near: 0, on: 0 }, 1, 'standard'), '')
  assert.strictEqual(c.d, 0)
  let t = 0
  while (g.convoyStep(c, { near: 1, on: 0 }, 1, 'standard') != 'arrived') assert(++t < 1000)
  assert(t > 150 && t < 260, String(t))
}
// the ambush: beaten when the raiders fall, lost when they plunder, given up when nobody dies, paused when nobody is there
{
  const at = () => { const c = make(); g.convoyLoad(c, room, 'a', 'bread', 64); g.convoyGo(c, () => 0, () => true); while (g.convoyStep(c, { near: 1, on: 0 }, 2, 'standard') != 'ambush'); return c }
  let c = at()
  assert(c.raiders > 0)
  c.raiders = 0
  assert.strictEqual(g.convoyStep(c, { near: 1, on: 0 }, 2, 'standard'), 'beaten')
  assert.strictEqual(c.state, 'road')
  c = at()
  let t = 0
  while (g.convoyStep(c, { near: 1, on: 9 }, 2, 'standard') != 'lost') t++
  assert(t >= 20 && t < 30, 'time to react: ' + t)
  c = at()
  for (let i = 0; i < 1000; i++) assert.strictEqual(g.convoyStep(c, { near: 0, on: 9 }, 2, 'standard'), '')
  for (t = 1; g.convoyStep(c, { near: 1, on: 0 }, 2, 'standard') != 'beaten';) t++
  assert.strictEqual(t, g.CONVOY_FIGHT)
}
// the fallen leave the figures once each
{
  const c = make()
  g.convoyEscort(c, 'a', 'harkonnen')
  assert(g.convoyFall(c, 'harkonnen_rifleman') && !g.convoyFall(c, 'harkonnen_rifleman') && g.convoyMen(c) == 2)
}
// the goods: nothing appears, nothing disappears but the lost half
{
  const c = make()
  g.convoyLoad(c, room, 'a', 'bread', 40); g.convoyLoad(c, room, 'b', 'bread', 24); g.convoyLoad(c, room, 'b', 'sheet', 10)
  const all = plain(g.convoyShare(c, room, 1))
  assert.deepStrictEqual(all, { have: { bread: 64, sheet: 10 }, value: { a: 60, b: 66 }, back: {} })
  const half = plain(g.convoyShare(c, { bread: 50, sheet: 0 }, 1))
  assert.deepStrictEqual(half.have, { bread: 50 })
  assert.deepStrictEqual(half.back, { b: { bread: 14, sheet: 10 } })
  assert.deepStrictEqual(plain(g.convoyShare(c, null, 0.5)), { have: {}, value: {}, back: { a: { bread: 20 }, b: { bread: 12, sheet: 5 } } })
}
console.log('convoys: ok')
