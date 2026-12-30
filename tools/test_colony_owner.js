// Only the owner of a colony, or an operator, can give it away: an officer cannot take it with a command.
// node tools/test_colony_owner.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
let handler = null, errors = [], broken = false
const ctx = {
  NativeEvents: { onEvent: (name, f) => { assert.ok(/event\.CommandEvent$/.test(name)); handler = f } },
  ServerEvents: { tick: () => {} },
  Java: { loadClass: n => /ColonyIdArgument$/.test(n) ? { tryGetColony: (c, key) => {
    assert.strictEqual(key, 'colonyID')
    if (broken) throw 'no colony'
    return c.id == 1 ? { getPermissions: () => ({ getOwner: () => 'paul' }) } : null
  } } : {} },
  TR: k => ({ color: () => k }),
  console: { error: m => errors.push(m) }
}
vm.createContext(ctx)
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'server/kubejs/server_scripts/dune_team.js'), 'utf8'), ctx)

function type(line, who, op) {
  const told = [], id = Number((line.match(/\d+/) || [0])[0])
  const p = who && { uuid: who, tell: t => told.push(t) }
  let stopped = false
  const last = { build: () => ({ id: id }) }
  handler({
    getParseResults: () => ({ getReader: () => ({ getString: () => line }), getContext: () => ({ getSource: () => ({ getEntity: () => p, hasPermission: () => !!op }), getLastChild: () => last }) }),
    setCanceled: v => { stopped = v }
  })
  assert.strictEqual(told.length, stopped ? 1 : 0)
  return stopped
}
for (const root of ['minecolonies', '/minecolonies', 'mc']) for (const word of ['setowner', 'setAbandoned']) {
  const line = `${root} colony ${word} 1 duncan`
  assert.ok(type(line, 'duncan'), 'an officer is refused: ' + line)
  assert.ok(!type(line, 'paul'), 'the owner may')
  assert.ok(!type(line, 'duncan', true), 'an operator may')
  assert.ok(!type(line, null), 'the console may')
}
assert.ok(type('mc colony setowner 9 duncan', 'duncan'), 'an unknown colony is refused')
broken = true
assert.ok(type('mc colony setowner 1 duncan', 'paul'), 'a colony which cannot be read is refused')
broken = false
for (const line of ['mc colony info 1', 'msg paul mc colony setowner 1', 'dune_era', '']) assert.ok(!type(line, 'duncan'), 'left alone: ' + line)
handler({ getParseResults: () => { throw 'broken' } })
assert.strictEqual(errors.length, 1)
console.log('colony owner: ok')
