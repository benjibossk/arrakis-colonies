// A carryall takes a load level and in one piece. Run: node tools/test_carryall_lift.js (JAVA_HOME for the compiled part)
const fs = require('fs')
const os = require('os')
const path = require('path')
const assert = require('assert')
const { execFileSync } = require('child_process')

const root = path.join(__dirname, '..')
const mod = path.join(root, 'mods-src/dune-ships')
const main = path.join(mod, 'src/main')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n')
const java = f => read(path.join(main, 'java/fr/dune/ships', f))
let count = 0
const test = (name, run) => { try { run(); count++ } catch (e) { console.error('FAILED: ' + name); throw e } }
const body = (source, from) => {
  const start = source.indexOf(from)
  assert.ok(start >= 0, from)
  return source.slice(start, source.indexOf('\n    }\n', start))
}

test('a load taken where it stands is tied level, whatever the lean of the carrier', () => {
  const hook = body(java('HelmBlockEntity.java'), 'void hook(ServerSubLevel craft')
  assert.ok(hook.includes('Cargo.level(craft, load'), 'hook freezes the lean of the carrier')
  const level = body(java('Cargo.java'), 'static Cargo level(')
  assert.ok(level.includes('rotateY(-heading(over.orientation()))'))
  assert.ok(level.includes('cargo.waiting = cargo.winching'))
  assert.ok(!level.includes('transformPositionInverse'), 'the place is measured from the leaning carrier')
})
test('the load keeps still while the carrier rights itself', () => {
  const carry = body(java('Cargo.java'), 'void carry(')
  assert.ok(carry.indexOf('if (waiting)') < carry.indexOf('hoist(carrier, load, hoist'))
  assert.ok(/getLinearVelocity\(new Vector3d\(\)\)\.add\(weight\)\.negate\(\)/.test(carry))
})
test('only one piece is lifted', () => {
  const lift = body(java('Cargo.java'), 'static ServerSubLevel lift(')
  assert.ok(/for \(int\[\] block : CargoRules\.largest\(found\)\)/.test(lift), 'loose blocks become wrecks without a name')
})
test('same version in both places', () => {
  const version = read(path.join(mod, 'build.gradle')).match(/^version = '([\d.]+)'/m)[1]
  assert.ok(read(path.join(main, 'resources/META-INF/neoforge.mods.toml')).includes('version = "' + version + '"'))
})
test('the rules, compiled alone', () => {
  const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
  try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { count--; console.log('SKIPPED: the rules need a JDK, set JAVA_HOME'); return }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'lift-'))
  try {
    execFileSync(bin + 'javac', ['-d', out, path.join(main, 'java/fr/dune/ships/CargoRules.java'), path.join(root, 'tools/java/CargoRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'CargoRulesTest'])).includes('rules ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})
console.log('carryall lift: ' + count + ' tests passed')
