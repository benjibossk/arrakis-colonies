// The boss bars of a fight cut by a restart go on the first tick, the others stay.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const dir = path.join(__dirname, '../server/kubejs/server_scripts')
const src = fs.readFileSync(path.join(dir, 'dune_bars.js'), 'utf8')
function run(code) {
  const ticks = []
  const bars = ['dune:act_1', 'dune:act_flight_2', 'dune:betrayal', 'dune:raid', 'dune:duel_3', 'dune:mission', 'other:raid']
  const s = {
    customBossEvents: { ids: { toArray: () => bars.slice() } },
    runCommandSilent: c => { const m = /^bossbar remove (\S+)$/.exec(c); assert(m, c); bars.splice(bars.indexOf(m[1]), 1) }
  }
  vm.runInNewContext(code, { ServerEvents: { tick: f => ticks.push(f) }, console: { info() {} } })
  ticks.forEach(f => f({ server: s }))
  assert.strictEqual(bars.join(), 'dune:mission,other:raid', 'a dead bar stays, or a living one goes')
  bars.push('dune:act_9') // a siege of this session
  ticks.forEach(f => f({ server: s }))
  assert(bars.includes('dune:act_9'), 'the bar of a living siege is removed')
}
run(src)
// every bar of a fight kept in memory only is in the list
const acts = fs.readFileSync(path.join(dir, 'dune_acts.js'), 'utf8')
assert(acts.includes("const actBar = id => 'dune:act_' + id"), 'the name of the siege bars changed')
assert.throws(() => run(src.replace("'dune:act_', ", '')), 'the defect is not seen: no siege bar')
assert.throws(() => run(src.replace('barsSwept = true', '')), 'the defect is not seen: swept for ever')
console.log('boss bars: OK')
