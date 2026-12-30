// A refused click gives the client its true inventory back, whoever refused it.
// node tools/test_hands.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_hands.js'), 'utf8')

function play(code) {
  const heard = {}, box = { NativeEvents: { onEvent: (when, type, f) => { assert.strictEqual(when, 'highest'); heard[type.split('$')[1]] = f } } }
  vm.runInNewContext(code, box)
  assert.deepStrictEqual(Object.keys(heard).sort(), ['RightClickBlock', 'RightClickItem'])
  // [stack is empty, refused after us, on the client] -> inventories sent
  const click = (type, empty, refused, client) => {
    let sent = 0, later = [], off = false
    const server = { scheduleInTicks: (n, f) => { assert(n >= 1); later.push(f) } }
    const player = { server: client ? null : server, inventoryMenu: { sendAllDataToRemote: () => sent++ } }
    heard[type]({ getEntity: () => player, getItemStack: () => ({ isEmpty: () => empty }), isCanceled: () => off })
    assert.strictEqual(sent, 0, 'sent before the others were heard')
    off = refused
    later.forEach(f => f())
    return sent
  }
  Object.keys(heard).forEach(type => {
    assert.strictEqual(click(type, false, true, false), 1, type + ': a refused click sends the inventory')
    assert.strictEqual(click(type, false, false, false), 0, type + ': an accepted click sends nothing')
    assert.strictEqual(click(type, true, true, false), 0, type + ': an empty hand sends nothing')
    assert.strictEqual(click(type, false, true, true), 0, type + ': nothing on the client side')
  })
}
play(src)
const faults = [['if (e.isCanceled()) ', ''], ["'highest'", "'lowest'"], [", 'RightClickItem'", ''], [' || e.getItemStack().isEmpty()', ''], ['!s || ', '']]
faults.forEach(([a, b]) => { assert(src.includes(a), a); assert.throws(() => play(src.replace(a, b)), undefined, 'not seen: ' + a) })
console.log(`hands ok, ${faults.length} defects put back and all seen`)
