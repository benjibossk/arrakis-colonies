// A line of buttons must begin with one of our texts, or the window of dune_ui leaves it in the chat.
// Usage: node tools/test_window_buttons.js [dune_voyages.js]
const fs = require('fs'), vm = require('vm'), path = require('path')
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '../server/kubejs/server_scripts/dune_voyages.js'), 'utf8')
const body = /function dvTellraw\(server, p, parts\) \{[\s\S]*?\n\}/.exec(src)
let bad = 0
const check = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++ }
const c = {}
vm.createContext(c)
vm.runInContext(body[0], c)
const sent = parts => {
  let out = null
  c.dvTellraw({ runCommandSilent: k => { out = JSON.parse(k.slice('tellraw A '.length)) } }, { username: 'A' }, parts)
  return out
}
const button = { translate: 'dune.arb.option.lane', clickEvent: { action: 'run_command', value: '/x' } }
// what Entry.key does: an empty text hands over to its first sibling, any other plain text is not ours
check('after a dash', sent(['- ', button])[1].translate == button.translate)
check('after spaces', sent(['  ', button, ' ', button])[1].translate == button.translate)
check('nothing is lost after the first text', sent(['  ', button, ' (', button, ')']).length == 5)
check('a line that begins with a button is left as it is', sent([button, '  ', button]).length == 4)
check('a line of plain text is left as it is', JSON.stringify(sent(['- '])) == '["","- "]')
console.log(bad ? bad + ' failure(s)' : 'all good')
process.exit(bad ? 1 : 0)
