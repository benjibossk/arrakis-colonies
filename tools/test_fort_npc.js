// The pack's own people do not appear inside a fort: the caravan merchant goes elsewhere.
// node tools/test_fort_npc.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', f), 'utf8')
const fn = (file, head) => { const s = read(file), a = s.indexOf(head); assert.ok(a >= 0, head + ' is missing'); return s.slice(a, s.indexOf('\n}', a) + 2) }

const state = { runs: [], trash: [] }, said = [], commands = []
const ctx = {
  frtLoad: () => state, frtSize: () => 18, TO: () => ({}), TR: k => ({ k: k, color: function () { return this } }),
  REP: { smugglers: { couleur: 'gray' } }, CARAVAN_LOOK: {}, offers: () => '', warGet: () => ({}), warMarketLines: () => []
}
vm.createContext(ctx)
vm.runInContext([fn('dune_fort.js', 'function frtHolds('), fn('dune_fort.js', 'function frtClear('), fn('dune_factions.js', 'function sendCaravan(')].join('\n'), ctx)
const p = { x: 9, y: 70, z: 9, level: { dimension: 'dune:arrakis' }, username: 'u', tell: t => said.push(t), server: { runCommandSilent: c => commands.push(c) } }
const spot = () => { const m = commands[commands.length - 1].match(/positioned (-?\d+) \d+ (-?\d+) /); return [Number(m[1]), Number(m[2])] }
const inside = (run, at) => at[0] >= run.x && at[1] >= run.z && at[0] < run.x + 18 && at[1] < run.z + 18

// forts all around the player, one standing and one being given back
const fort = { dim: 'dune:arrakis', x: 14, z: 0 }, gone = { dim: 'dune:arrakis', x: -18, z: 0 }
state.runs.push(fort)
state.trash.push(gone)
for (let i = 0; i < 50; i++) {
  ctx.sendCaravan(p, 'smugglers')
  assert.ok(!inside(fort, spot()) && !inside(gone, spot()), 'a merchant appears in a fort at ' + spot())
}
// everything is fort: no merchant and no announcement
state.runs.push({ dim: 'dune:arrakis', x: 0, z: 0 })
ctx.frtSize = () => 400
state.runs.push({ dim: 'dune:arrakis', x: -200, z: -200 })
const before = commands.length, told = said.length
ctx.sendCaravan(p, 'smugglers')
assert.strictEqual(commands.length, before)
assert.strictEqual(said.length, told)
assert.ok(/frtHolds\(server/.test(read('dune_tleilax.js')), 'the ghola does not ask the forts')
console.log('ok   nobody of the pack is brought inside a fort')
