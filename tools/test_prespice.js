// The pre-spice mass: three stages, then the blow; nothing left behind after a restart. Run: node tools/test_prespice.js
const fs = require('fs'), path = require('path'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_survival.js'), 'utf8').replace(/\r/g, '')
const cut = n => { const a = src.indexOf('function ' + n + '('); assert(a >= 0, n); return src.slice(a, src.indexOf('\n}\n', a) + 3).replace(/^(function preSpiceList.*\n)[\s\S]*$/, '$1') }
const SPOT = 'dune:arrakis 5 64 9'
function world() {
  const w = { block: 'minecraft:air', later: [], cmds: [], said: [], data: {}, worm: 0 }
  w.server = {
    persistentData: { getString: k => w.data[k] || '', putString: (k, v) => { w.data[k] = v } },
    scheduleInTicks: (t, f) => w.later.push([t, f]),
    getLevel: () => ({ getBlock: () => ({ get id() { return w.block }, set: b => { w.block = b } }) }),
    runCommandSilent: c => {
      w.cmds.push(c)
      const m = c.match(/if block 5 64 9 (\S+) run setblock 5 64 9 (\S+)/)
      if (m && m[1] == w.block) w.block = m[2]
    }
  }
  w.to = t => { w.later.filter(l => l[0] <= t).sort((a, b) => a[0] - b[0]).forEach(l => l[1]()); w.later = w.later.filter(l => l[0] > t) }
  w.api = new Function('tellArrakis', 'TR', 'callWorm', src.match(/const PRE_SPICE = .*/)[0] + '\n' +
    ['preSpice', 'preSpiceList', 'preSpiceStage', 'preSpiceClear', 'spiceBlow'].map(cut).join('\n') + '\nreturn { preSpice, preSpiceList, preSpiceClear }')(
    (s, m) => w.said.push(m), k => ({ color: () => k }), () => w.worm++)
  return w
}
const start = w => w.api.preSpice(w.server, { username: 'A' }, 'dune:arrakis', 5, 64, 9)
const blown = w => w.cmds.some(c => c.indexOf('dunemm:spice_sand') >= 0)

let w = world()
start(w)
assert.strictEqual(w.block, 'dune:pre_spice_1')
assert.deepStrictEqual(w.said, ['surv.prespice'])
assert(!blown(w), 'the spice waits')
w.to(200); assert.strictEqual(w.block, 'dune:pre_spice_2')
w.to(400); assert.strictEqual(w.block, 'dune:pre_spice_3')
assert(!blown(w) && w.data.dune_prespice == SPOT)
w.to(600)
assert(blown(w)); assert.strictEqual(w.block, 'minecraft:air'); assert.strictEqual(w.data.dune_prespice, '')
assert.deepStrictEqual(w.said, ['surv.prespice', 'surv.eruption'])

// dug up by a player: the stage does not come back, the blow still comes
w = world(); start(w); w.block = 'minecraft:air'; w.to(600)
assert(blown(w)); assert.strictEqual(w.block, 'minecraft:air')
// something built there stays
w = world(); w.block = 'minecraft:chest'; start(w); w.to(600)
assert.strictEqual(w.block, 'minecraft:chest')
// the server stops in between: the list still knows the spot
w = world(); start(w); w.later = []
w.api.preSpiceList(w.server).forEach(s => w.api.preSpiceClear(w.server, s))
assert.strictEqual(w.block, 'minecraft:air')
console.log('ok')
