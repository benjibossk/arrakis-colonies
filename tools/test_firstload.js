// A new solo world loads the scripts twice: the commands stay with the first load, the ticks with the second.
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_firstload.js'), 'utf8')

const load = () => {
  const on = {}
  vm.runInNewContext(src, { console: { info() {} }, ServerEvents: {
    commandRegistry: f => { on.commands = f }, tick: f => { on.tick = f } } })
  return on
}
const server = tick => ({ tickCount: tick, asked: [], scheduleInTicks(n, f) { f() }, runCommandSilent(c) { this.asked.push(c) } })
const run = (on, s, n) => { for (let i = 0; i < n; i++) { on.tick({ server: s }); s.tickCount++ } }

let a = load(), s = server(1)
a.commands({})
run(a, s, 50)
assert.deepStrictEqual(s.asked, [], 'one load: nothing to do')

a = load(); s = server(1)
a.commands({})
const b = load()                       // the second load never sees the commands
run(b, s, 50)
assert.deepStrictEqual(s.asked, ['reload'], 'two loads: one reload')
const c = load()
c.commands({})
run(c, s, 50)
assert.deepStrictEqual(s.asked, ['reload'], 'after the reload: no other')

s = server(5000)
run(load(), s, 50)
assert.deepStrictEqual(s.asked, [], 'never in the middle of a game')
console.log('first load OK')
