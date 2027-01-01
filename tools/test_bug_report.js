// /bug only says where to report: node tools/test_bug_report.js
const fs = require('fs')
const path = require('path')
const vm = require('vm')
const assert = require('assert')

const root = path.join(__dirname, '..')
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8')
const source = read('server', 'kubejs', 'server_scripts', 'dune_bug.js')
assert.strictEqual(read('pack', 'kubejs', 'server_scripts', 'dune_bug.js'), source, 'pack copy of dune_bug.js differs from server/kubejs')

const line = key => ({ key, color() { return this }, underlined() { return this }, hover() { return this }, clickOpenUrl(u) { this.url = u; return this } })
const node = name => ({ name, kids: [], run: null, executes(f) { this.run = f; return this }, then(k) { this.kids.push(k); return this } })
let command = null
const event = {
  commands: { literal: node, argument: node },
  arguments: { GREEDY_STRING: { create: () => ({}) } },
  register: c => { command = c }
}
vm.runInContext(source, vm.createContext({ TR: line, ServerEvents: { commandRegistry: f => f(event) } }))

assert.strictEqual(command.name, 'bug')
assert.strictEqual(command.kids.length, 1)
for (const run of [command.run, command.kids[0].run]) {
  const said = []
  assert.strictEqual(run({ source: { sendSystemMessage: t => said.push(t) } }), 1)
  assert.deepStrictEqual(said.map(t => t.key), ['bug.public', 'bug.link', 'bug.discord'])
  assert.strictEqual(said[1].url, 'https://github.com/benjibossk/arrakis-colonies/issues/new?template=bug.yml')
  assert(said[2].url.startsWith('https://discord.gg/'))
}
// with a play log being written, /bug also says where it is
const context = vm.createContext({ TR: line, playLogOn: () => true, ServerEvents: { commandRegistry: f => f(event) } })
vm.runInContext(source, context)
const withLog = []
command.run({ source: { sendSystemMessage: t => withLog.push(t) } })
assert.deepStrictEqual(withLog.map(t => t.key), ['bug.public', 'bug.link', 'bug.log', 'bug.discord'])
assert(fs.existsSync(path.join(root, '.github', 'ISSUE_TEMPLATE', 'bug.yml')), 'the form the link opens')

const dir = ['server', 'kubejs', 'assets', 'dune', 'lang']
for (const f of fs.readdirSync(path.join(root, ...dir))) {
  const text = JSON.parse(read(...dir, f))
  for (const k of ['public', 'link', 'discord', 'hover', 'log']) assert(text['dune.bug.' + k], f + ' dune.bug.' + k)
}
console.log('ok')
