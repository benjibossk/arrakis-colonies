// The suspensor sled (dune_vehicles, dune_sled.js): node tools/test_sled.js, with JAVA_HOME set for the rules of the mod.
// The offer and the command are run; what the entity does aboard is read in its source. No Minecraft: see the test sheet.
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert')
const { execFileSync } = require('child_process')
const root = path.join(__dirname, '..'), mod = path.join(root, 'mods-src', 'dune-vehicles'), main = path.join(mod, 'src', 'main')
const kube = path.join(root, 'server', 'kubejs'), res = path.join(main, 'resources', 'assets', 'dune_vehicles')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const script = name => read(path.join(kube, 'server_scripts', name))
const java = name => read(path.join(main, 'java/fr/dune/vehicles', name))
let count = 0
const test = (name, fn) => { try { fn() } catch (e) { console.error('FAILED: ' + name); throw e } count++ }

// ---------- the command and the offer ----------
const data = {}, commands = {}, said = []
const node = name => ({ name, kids: [], requires(f) { this.need = f; return this }, then(k) { this.kids.push(k); return this }, executes(f) { this.run = f; return this } })
const G = vm.createContext({ ServerEvents: { commandRegistry: f => f({ commands: { literal: node }, register: c => { commands[c.name] = c } }) },
  TR: k => ({ key: k, color() { return this } }), Text: { of: t => t } })
vm.runInContext(script('dune_sled.js') + '\n;this.offers = sledOffers', G)
const server = { persistentData: { getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v } } }
const offers = (f, rank) => { const list = []; G.offers(f, rank, server, (a, b, id, uses) => ({ a, b, id, uses }), list); return list }
const run = word => commands.dune_sled.kids.find(k => k.name === word).run({ source: { server, player: {}, sendSystemMessage: m => said.push(m.key) } })

test('closed by default', () => assert.strictEqual(offers('smugglers', 100).length, 0))
test('operators only', () => assert.ok(commands.dune_sled.need({ hasPermission: n => n === 2 }) && !commands.dune_sled.need({ hasPermission: () => false })))
test('opened, sold by smugglers of rank 30 for 96 solari', () => {
  run('on')
  const [o] = offers('smugglers', 30)
  assert.strictEqual(o.id, 'dune:schematic_suspsled')
  assert.strictEqual(o.a[1] + o.b[1], 96)
  assert.strictEqual(offers('smugglers', 29).length, 0)
  assert.strictEqual(offers('atreides', 100).length, 0)
})
test('closed again', () => { run('off'); assert.strictEqual(offers('smugglers', 100).length, 0); assert.deepStrictEqual(said, ['sled.on', 'sled.off']) })
test('the caravan calls it', () => assert.ok(script('dune_factions.js').includes('sledOffers(f, r, p.server, deal, list)')))
test('the script looks at no entity', () => assert.ok(!/getEntities|ServerEvents\.tick|@e/.test(script('dune_sled.js'))))

// ---------- plan, recipe, names ----------
const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
test('eleven languages', () => {
  for (const l of langs) {
    const v = json(path.join(res, 'lang', l + '.json')), k = json(path.join(kube, 'assets/dune/lang', l + '.json'))
    assert.ok(v['item.dune_vehicles.suspensor_sled'] && v['entity.dune_vehicles.suspensor_sled'], l)
    for (const key of ['item.dune.schematic_suspsled', 'dune.sled.on', 'dune.sled.off']) assert.ok(k[key], l + ' ' + key)
  }
})
test('recipe keeps its plan', () => {
  const s = script('dune_recipes.js'), at = s.indexOf("'dune_vehicles:suspensor_sled', 'suspsled'")
  assert.ok(at > 0)
  const body = s.slice(at, s.indexOf('})', at)), pattern = body.match(/\['(...)', '(...)', '(...)'\]/).slice(1).join('')
  for (const c of new Set(pattern)) if (c !== 'Z') assert.ok(body.includes(c + ': '), 'no item for ' + c)
  assert.ok(pattern.includes('Z'))
  assert.ok(read(path.join(kube, 'startup_scripts/dune_schematics.js')).includes("'dune:schematic_suspsled'"))
  assert.ok(json(path.join(kube, 'assets/dune/models/item/schematic_suspsled.json')).elements.length > 8)
})
test('battle blasts spare it, the wheel tracks ignore it', () => {
  assert.ok(script('dune_battle.js').includes('type=!dune_vehicles:suspensor_sled'))
  assert.ok(!/ERG_WHEELS = \[[^\]]*suspensor/.test(script('dune_lands_land_ergs.js')))
})

// ---------- the model ----------
const bones = json(path.join(res, 'vehicle_models/suspensor_sled.json')).bones
const cubes = bones.reduce((all, b) => all.concat(b.cubes), [])
test('textures, lit texels and light', () => {
  for (const f of ['entity/suspensor_sled.png', 'entity/suspensor_sled_glow.png', 'item/suspensor_sled.png']) assert.ok(fs.existsSync(path.join(res, 'textures', f)), f)
  assert.ok(cubes.some(c => c.mat === 'glow'))
  assert.ok(!bones.some(b => b.name.startsWith('wheel')))
})

// ---------- the entity, read in its source ----------
const kind = java('VehicleKind.java'), entity = java('VehicleEntity.java'), mainClass = java('DuneVehicles.java')
const rules = java('SledRules.java')
test('seven standing places, under the worm limit of the wheeled ones', () => {
  const at = kind.indexOf('SUSPENSOR_SLED("suspensor_sled"'), body = kind.slice(at, kind.indexOf('/**', at))
  assert.strictEqual(body.match(/new Vec3/g).length, 7)
  assert.ok(entity.includes('return !kind.floats();'))
})
test('soldiers get off when the pilot goes, dies, leaves or changes world', () => {
  assert.ok(/pilotLeaves && !level\(\)\.isClientSide\) \{\s*unloadCrew\(\)/.test(entity))
  assert.ok(entity.includes('!driver.isAlive() || driver.level() != level()'))
  assert.ok(/kind\.floats\(\) && isVehicle\(\)\) \{\s*unloadCrew\(\)/.test(entity))
  assert.ok(/PlayerLoggedOutEvent[\s\S]{0,300}getFirstPassenger\(\) == event\.getEntity\(\)\) \{\s*vehicle\.unloadCrew\(\)/.test(mainClass), 'only the pilot takes the crew off')
  assert.ok(entity.includes('ejectPassengers();'))
})
test('the search for followers is short, around the sled, and only after a pilot takes the controls', () => {
  assert.ok(/boarding > 0 && --boarding % SledRules\.BOARDING_EVERY == 0/.test(entity))
  assert.ok(entity.includes('getBoundingBox().inflate(SledRules.REACH)'))
  assert.strictEqual(entity.match(/getEntitiesOfClass\(Mob\.class/g).length, 1)
})
test('climbs a bank straight from the water', () => {
  const step = entity.search(/if \(SledRules\.stepsFromWater\(kind\.floats\(\), inWater\)\) \{[^}]*setOnGround\(true\);\s*\}\s*move\(MoverType\.SELF/)
  assert.ok(step > entity.indexOf('private void simulate()'))
})
test('side, order and leader are only read', () => {
  assert.ok(!/frontOrder\(|putString\("Dune|putUUID\("Dune|load\(tag\)/.test(entity))
})
test('version 1.4.0 in both places', () => {
  assert.ok(read(path.join(mod, 'build.gradle')).includes("version = '1.4.0'"))
  assert.ok(read(path.join(main, 'resources/META-INF/neoforge.mods.toml')).includes('version = "1.4.0"'))
})

test('the rules of the mod, compiled alone', () => {
  const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
  try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { count--; console.log('SKIPPED: the rules of the mod need a JDK, set JAVA_HOME'); return }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'sled-'))
  try {
    execFileSync(bin + 'javac', ['-d', out, path.join(main, 'java/fr/dune/vehicles/SledRules.java'), path.join(root, 'tools/java/SledRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'SledRulesTest'])).includes('rules ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})
console.log('suspensor sled: ' + count + ' tests passed')
