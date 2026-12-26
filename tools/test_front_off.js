// An operation that the operators close or replace is called off: it did not run out with nobody there.
// node tools/test_front_off.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const root = path.join(__dirname, '..', 'server', 'kubejs')
const src = fs.readFileSync(path.join(root, 'server_scripts', 'dune_sixfronts.js'), 'utf8')
const from = src.indexOf('function sixTold(')
const ctx = { sixName: () => 'aim', TR: key => ({ key: key, color: function () { return this } }) }
vm.createContext(ctx)
vm.runInContext(src.slice(from, src.indexOf('\n}', from) + 2), ctx)
const told = result => { let out; ctx.sixTold({ tell: t => { out = t.key } }, { aim: 'hold', land: 'x' }, result); return out }

assert.strictEqual(told('off'), 'sf_off')
assert.strictEqual(told('late'), 'sf_late')
assert.strictEqual(told('won'), 'sf_end_hold_won')
assert.strictEqual(told('lost'), 'sf_end_hold_lost')
fs.readdirSync(path.join(root, 'assets', 'dune', 'lang')).forEach(f => {
  const lang = JSON.parse(fs.readFileSync(path.join(root, 'assets', 'dune', 'lang', f), 'utf8'))
  assert.ok(/%1\$s.*%2\$s/.test(lang['dune.sf_off']), f + ' has no dune.sf_off')
})
console.log('ok   a replaced or closed operation is said to be called off')
