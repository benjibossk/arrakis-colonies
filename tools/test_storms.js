// The storms that bury the deep desert wrecks (dune_storms.js) and the machines of the harvest patrols (dune_harvest.js):
// what a player put away there is never buried. node tools/test_storms.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
const src = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r/g, '')
// the reading of a chest, as it is written in dune_ops.js
const FILLED = /^function opsFilled\(block\) \{[\s\S]*?^\}/m.exec(src('dune_ops.js'))[0]

let count = 0
const test = (name, fn) => { try { fn() } catch (err) { err.message = name + ': ' + err.message; throw err } count++ }
const KEEP = 8

function game(saved) {
  const g = { cmds: [], tells: [], chests: {}, read: [], placed: [], saved: saved || {}, tick: 0, players: [] }
  const events = { tick: () => {}, placed: fn => g.placed.push(fn), commandRegistry: () => {} }
  const any = new Proxy({}, { get: () => () => {} })
  const classes = {
    'net.minecraft.server.level.TicketType': { create: () => 'ticket' },
    'net.minecraft.world.level.ChunkPos': function (x, z) { this.x = x; this.z = z }
  }
  const text = k => ({ color: () => k })
  const ctx = vm.createContext({ Math, JSON, Object, String, Number, console,
    Java: { loadClass: n => classes[n] || function () {} },
    ServerEvents: new Proxy(events, { get: (o, k) => o[k] || (() => {}) }), BlockEvents: new Proxy(events, { get: (o, k) => o[k] || (() => {}) }),
    EntityEvents: any, PlayerEvents: any, ItemEvents: any, LevelEvents: any,
    TR: text, WORMSIGN: { harvester: { s: 90 } }, campNow: () => 0,
    $Pos: function (x, y, z) { this.x = x; this.y = y; this.z = z },
    ImmChunkPos: function () {}, ImmColonies: { getInstance: () => ({ getColonyByPosFromWorld: () => null }) }, ImmClaims: { api: () => ({ isManagerLoaded: () => false }) } })
  vm.runInContext(FILLED + '\n' + src('dune_storms.js') + '\n' + src('dune_harvest.js') + '\n;Object.assign(this, { deepBury, deepSites, deepTick, harvSite, harvSave, DEEP_KEEP })', ctx)
  const level = {
    dimension: 'dune:arrakis',
    getChunkSource: () => ({ getChunkNow: () => ({}), addRegionTicket: () => {}, removeRegionTicket: () => {} }),
    getBlock: (x, y, z) => {
      g.read.push([x, y, z].join())
      const items = g.chests[[x, y, z].join()]
      return { id: items ? 'minecraft:chest' : 'minecraft:air', entity: items ? {} : null,
        getInventory: () => ({ getSlots: () => items.length, getStackInSlot: i => ({ isEmpty: () => !items[i] }) }) }
    }
  }
  const data = { getString: k => g.saved[k] || '', putString: (k, v) => { g.saved[k] = v }, getBoolean: () => false, putBoolean: () => {}, getDouble: () => 0, putDouble: () => {}, getInt: () => 0, putInt: () => {} }
  g.server = { persistentData: data, tickCount: 100, players: g.players, getLevel: () => level, overworld: () => ({ dayTime: () => 0 }), runCommandSilent: c => g.cmds.push(c) }
  g.level = level
  g.api = ctx
  g.put = (x, y, z, items) => {
    g.chests[[x, y, z].join()] = items
    const p = { level: level, tell: t => g.tells.push(t) }
    g.placed.forEach(fn => fn({ player: p, level: level, server: g.server, block: { x: x, y: y, z: z } }))
  }
  g.buried = () => g.cmds.some(c => c.indexOf('place template dune:deep_') >= 0)
  return g
}
const SITE = { n: 1, k: 'carryall_wreck', x: 0, y: 60, z: 0, g: 65, s: 'live', b: 0 }
const wreck = () => ({ deep_sites: JSON.stringify([SITE]) })
// the great storm: the site is to be buried, after a restart of the server
function storm(g) {
  const list = JSON.parse(g.saved.deep_sites)
  list.forEach(s => { s.s = 'bury' })
  const next = game({ deep_sites: JSON.stringify(list) })
  next.chests = g.chests
  next.api.deepSites(next.server)
  next.api.deepTick(next.server)
  return next
}
const open = () => { const g = game(wreck()); g.api.deepSites(g.server); return g }

test('an untouched wreck is buried, without a look into its own chests', () => {
  const g = open()
  g.chests['20,66,20'] = ['loot']
  const s = storm(g)
  assert.ok(s.buried())
  assert.strictEqual(s.read.length, 0, 'the chests of the wreck were read')
})
test('a chest that holds something is never buried', () => {
  const g = open()
  g.put(20, 66, 20, [null, 'dune:melange'])
  const s = storm(g)
  assert.ok(!s.buried(), 'a filled chest was buried')
  assert.strictEqual(s.api.deepSites(s.server).length, 0, 'the site is given to the player')
  s.api.deepTick(s.server)
  assert.ok(!s.buried())
})
test('an empty chest, or one taken back, does not hold the storm', () => {
  const g = open()
  g.put(20, 66, 20, [null, null])
  g.put(21, 66, 20, ['dune:melange'])
  delete g.chests['21,66,20']
  assert.ok(storm(g).buried())
})
test('enough blocks still make the site theirs', () => {
  const g = open()
  for (let i = 0; i < KEEP; i++) g.put(20 + i, 66, 20, null)
  assert.strictEqual(g.api.DEEP_KEEP, KEEP)
  assert.strictEqual(g.api.deepSites(g.server).length, 0)
  assert.deepStrictEqual(g.tells, ['storm.kept'])
})
test('the machine of a harvest patrol: the same', () => {
  [['dune:melange'], [null]].forEach(items => {
    const g = game({ harvest_site: JSON.stringify(Object.assign({}, SITE, { k: 'harvester_smugglers', phase: 'dead' })) })
    g.put(20, 66, 20, items)
    const site = JSON.parse(g.saved.harvest_site)
    assert.strictEqual(site.b, 1)
    site.s = 'bury'
    g.api.deepBury(g.server, g.level, site)
    assert.strictEqual(g.buried(), !items[0], items[0] ? 'a filled chest was buried' : 'an empty chest holds the storm')
  })
})
console.log('test_storms: ' + count + ' tests passed')
