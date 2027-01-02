// The roof turret (dune_defenses): node tools/test_defenses.js, with JAVA_HOME set for the rules of the mod.
const fs = require('fs'), path = require('path'), os = require('os'), assert = require('assert')
const { execFileSync } = require('child_process')
const root = path.join(__dirname, '..'), main = path.join(root, 'mods-src', 'dune-defenses', 'src', 'main')
const res = path.join(main, 'resources'), assets = path.join(res, 'assets', 'dune_defenses')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const java = name => read(path.join(main, 'java/fr/dune/defenses', name))
const houses = ['atreides', 'harkonnen']

// both plans: the size that was agreed, one control block, the head kept in its well
for (const house of houses) {
  const cells = json(path.join(res, 'dune_defenses/plans', house + '.json')).cells
  assert.strictEqual(cells.length, 197, house)
  const count = role => cells.filter(c => c[4] === role).length
  assert.deepStrictEqual([count('head'), count('door'), count('base')], [93, 25, 79], house)
  assert.strictEqual(new Set(cells.map(c => c.slice(0, 3).join())).size, 197, house + ' one block a place')
  assert.strictEqual(cells.filter(c => c[3].startsWith('dune_defenses:')).length, 1, house + ' one new block')
  for (const axis of [0, 2]) {
    const at = cells.map(c => c[axis])
    assert.ok(Math.max(...at) - Math.min(...at) <= 6, house + ' width')
  }
}

// every text the code shows, in every language, short enough, with the same numbers in it
const source = fs.readdirSync(path.join(main, 'java/fr/dune/defenses')).filter(f => f.endsWith('.java')).map(java).join('\n')
const keys = Object.keys(json(path.join(assets, 'lang/en_us.json')))
for (const [, key] of source.matchAll(/translatable\("([a-z_.]+[a-z])"/g)) assert.ok(keys.includes(key), key)
for (const end of ['missing', 'turned', 'wrong']) assert.ok(keys.includes('message.dune_defenses.' + end), end)
for (const end of ['on_ship', 'slow', 'blocked', 'empty', 'firing', 'ready']) {
  assert.ok(source.includes('"' + end + '"') && keys.includes('status.dune_defenses.' + end), end)
}
const holes = text => (text.match(/%(\d\$)?s/g) || []).sort().join()
const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
const english = json(path.join(assets, 'lang/en_us.json'))
for (const l of langs) {
  const v = json(path.join(assets, 'lang', l + '.json'))
  assert.deepStrictEqual(Object.keys(v), keys, l)
  for (const k of keys) {
    assert.ok(v[k] && v[k].length <= 210, l + ' ' + k)
    assert.strictEqual(holes(v[k]), holes(english[k]), l + ' ' + k)
  }
  const guide = json(path.join(root, 'server/kubejs/assets/dune/patchouli_books/guide', l, 'entries/tourelle.json'))
  assert.strictEqual(guide.flag, 'mod:dune_defenses', l + ' the page hides without the mod')
  assert.strictEqual(guide.pages.length, 3, l)
  assert.ok(guide.pages[0].text.includes('16'), l + ' guide speed')
  assert.ok(/redstone|редстоун|レッドストーン|레드스톤|红石/i.test(guide.pages[2].text) && guide.pages[2].text.length > 80, l + ' guide: keep it raised')
  for (const p of guide.pages) assert.ok(p.text.length <= 400 && !/(^|\s)\/[a-z]/.test(p.text), l + ' guide page')
}
assert.ok(java('DefenseConfig.java').includes('16'), 'the speed of the guide is the one of the config')

// files the game asks for
for (const f of ['blockstates/turret_control.json', 'blockstates/turret_part.json', 'models/block/turret_part.json',
  'models/item/turret_control.json', 'models/item/turret_missile.json', 'textures/item/turret_missile.png']) {
  assert.ok(fs.existsSync(path.join(assets, f)), f)
}
for (const id of ['turret_control', 'turret_missile']) {
  assert.strictEqual(json(path.join(res, 'data/dune_defenses/recipe', id + '.json')).result.id, 'dune_defenses:' + id)
}

// nothing in the mod can break a building, or search the world for a target
assert.ok(!/\.explode\(|destroyBlock\(/.test(source), 'no explosion, no broken block')
assert.ok(!/getEntitiesOfClass|getAllEntities|getEntities\(/.test(source), 'no search for targets')
assert.ok(java('TurretCommand.java').includes('hasPermission(2)'), 'the trial command is for operators')

// the enemy needle is a target, that of a player is not
const armes = read(path.join(root, 'server/kubejs/server_scripts/dune_armes.js'))
const launch = armes.slice(armes.indexOf('function launchSeeker'), armes.indexOf('function dropSeeker'))
assert.ok(/if \(!owner\) drone\.addTag\('dune_air_foe'\)[^\n]*\n\s+drone\.spawn\(\)/.test(launch), 'marked before it joins the world')

const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
let jdk = true
try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { jdk = false }
if (!jdk) console.log('SKIPPED: the rules of the mod need a JDK, set JAVA_HOME')
else {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'turret-'))
  try {
    execFileSync(bin + 'javac', ['-d', out, path.join(main, 'java/fr/dune/defenses/TurretRules.java'),
      path.join(root, 'tools/java/TurretRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'TurretRulesTest'])).includes('turret rules ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
}
// the config ships with the default of the mod, the same on the server and in the pack
const shipped = ['server', 'pack'].map(d => read(path.join(root, d, 'config/dune_defenses-common.toml')))
assert.strictEqual(shipped[0], shipped[1], 'same config in the pack')
const options = [...java('DefenseConfig.java').matchAll(/defineInRange\("(\w+)", ([\d.]+)/g)]
assert.strictEqual(options.length, 7)
for (const [, name, value] of options) assert.ok(shipped[0].includes(`\n${name} = ${value}\n`), 'config ' + name)
console.log('defenses ok')
