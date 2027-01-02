// The suspensor scarab (dune_vehicles, dune_scarab.js): node tools/test_scarab.js, with JAVA_HOME set for the rules of
// the mod. The offer and the command are run, the model is measured, the entity is read in its source. No Minecraft.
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
vm.runInContext(script('dune_scarab.js') + '\n;this.offers = scarabOffers', G)
const server = { persistentData: { getBoolean: k => !!data[k], putBoolean: (k, v) => { data[k] = v } } }
const offers = (f, rank) => { const list = []; G.offers(f, rank, server, (a, b, id, uses) => ({ a, b, id, uses }), list); return list }
const run = word => commands.dune_scarab.kids.find(k => k.name === word).run({ source: { server, player: {}, sendSystemMessage: m => said.push(m.key) } })

test('closed by default', () => assert.strictEqual(offers('smugglers', 100).length, 0))
test('operators only', () => assert.ok(commands.dune_scarab.need({ hasPermission: n => n === 2 }) && !commands.dune_scarab.need({ hasPermission: () => false })))
test('opened, sold by smugglers of rank 35 for 128 solari, each pile one a trade slot can hold', () => {
  run('on')
  const [o] = offers('smugglers', 35)
  assert.strictEqual(o.id, 'dune:schematic_suspscarab')
  assert.strictEqual(o.a[1] + o.b[1], 128)
  assert.ok(o.a[1] <= 64 && o.b[1] <= 64)
  assert.strictEqual(offers('smugglers', 34).length, 0)
  assert.strictEqual(offers('atreides', 100).length, 0)
})
test('closed again', () => { run('off'); assert.strictEqual(offers('smugglers', 100).length, 0); assert.deepStrictEqual(said, ['scarab.on', 'scarab.off']) })
test('the caravan calls it', () => assert.ok(script('dune_factions.js').includes('scarabOffers(f, r, p.server, deal, list)')))

// ---------- plan, recipe, names ----------
const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
test('eleven languages', () => {
  for (const l of langs) {
    const v = json(path.join(res, 'lang', l + '.json')), k = json(path.join(kube, 'assets/dune/lang', l + '.json'))
    assert.ok(v['item.dune_vehicles.suspensor_scarab'] && v['entity.dune_vehicles.suspensor_scarab'], l)
    for (const key of ['item.dune.schematic_suspscarab', 'dune.scarab.on', 'dune.scarab.off']) assert.ok(k[key], l + ' ' + key)
  }
})
test('recipe keeps its plan', () => {
  const s = script('dune_recipes.js'), at = s.indexOf("'dune_vehicles:suspensor_scarab', 'suspscarab'")
  assert.ok(at > 0)
  const body = s.slice(at, s.indexOf('})', at)), pattern = body.match(/\['(...)', '(...)', '(...)'\]/).slice(1).join('')
  for (const c of new Set(pattern)) if (c !== 'Z') assert.ok(body.includes(c + ': '), 'no item for ' + c)
  assert.ok(pattern.includes('Z'))
  assert.ok(read(path.join(kube, 'startup_scripts/dune_schematics.js')).includes("'dune:schematic_suspscarab'"))
  assert.ok(json(path.join(kube, 'assets/dune/models/item/schematic_suspscarab.json')).elements.length > 8)
})
test('battle blasts spare it, the wheel tracks ignore it', () => {
  assert.ok(script('dune_battle.js').includes('type=!dune_vehicles:suspensor_scarab'))
  assert.ok(!/ERG_WHEELS = \[[^\]]*suspensor/.test(script('dune_lands_land_ergs.js')))
})

// ---------- the model, in pixels (16 to a block): r right, u up, f forward ----------
const bones = json(path.join(res, 'vehicle_models/suspensor_scarab.json')).bones
const cubes = bones.reduce((all, b) => all.concat(b.cubes), [])
const kind = java('VehicleKind.java'), at = kind.indexOf('SUSPENSOR_SCARAB("suspensor_scarab"')
const block = kind.slice(at, kind.indexOf('/**', at))
const seats = [...block.matchAll(/new Vec3\(([-\d.]+), ([-\d.]+), ([-\d.]+)\)/g)].map(m => m.slice(1).map(n => n * 16))
const meets = (c, lo, hi) => [0, 1, 2].every(i => c.min[i] < hi[i] - 1e-6 && c.min[i] + c.size[i] > lo[i] + 1e-6)
const solid = cubes.filter(c => c.mat !== 'smoke')
test('textures, lit texels, 300 boxes at most, no wheel', () => {
  for (const f of ['entity/suspensor_scarab.png', 'entity/suspensor_scarab_glow.png', 'item/suspensor_scarab.png']) assert.ok(fs.existsSync(path.join(res, 'textures', f)), f)
  assert.ok(cubes.some(c => c.mat === 'glow') && cubes.some(c => c.mat === 'smoke'))
  assert.ok(cubes.length <= 300, cubes.length + ' boxes')
  assert.ok(!bones.some(b => b.name.startsWith('wheel')))
  // the box UV floors each size: under one pixel, a face has no texture at all
  assert.deepStrictEqual(cubes.filter(c => c.size.some(s => s < 1)), [])
})
test('4.6 to 5 blocks long, 2.4 to 2.6 high, floating about 0.4 block', () => {
  const lo = i => Math.min(...cubes.map(c => c.min[i])) / 16, hi = i => Math.max(...cubes.map(c => c.min[i] + c.size[i])) / 16
  const length = hi(2) - lo(2)
  assert.ok(length >= 4.6 && length <= 5, 'length ' + length)
  assert.ok(hi(1) >= 2.4 && hi(1) <= 2.6, 'height ' + hi(1))
  assert.ok(lo(1) >= 0.35 && lo(1) <= 0.45, 'clearance ' + lo(1))
})
test('two rows of two, each on its cushion, the head in free air under the roof', () => {
  assert.strictEqual(seats.length, 4)
  assert.strictEqual(new Set(seats.map(s => s[2])).size, 2)
  for (const [r, u, f] of seats) {
    assert.ok(cubes.some(c => c.mat === 'leather' && c.min[1] + c.size[1] === u && meets(c, [r - 1, u - 1, f - 1], [r + 1, u, f + 1])), 'no cushion at ' + [r, u, f])
    assert.ok(!cubes.some(c => meets(c, [r - 4, u + 12, f - 4], [r + 4, u + 21, f + 4])), 'something in the head at ' + [r, u, f])
  }
})
test('the driver looks out through glass, nothing solid before the eyes', () => {
  const [r, u, f] = seats[0], eye = u + 16.3
  assert.ok(f === Math.max(...seats.map(s => s[2])), 'the driver sits in front')
  const view = [[r - 3, eye - 2, f + 4], [r + 3, eye + 2, 48]]
  assert.deepStrictEqual(solid.filter(c => meets(c, ...view)), [])
  assert.ok(cubes.some(c => c.mat === 'smoke' && meets(c, ...view)), 'no windscreen')
})

// ---------- the entity, read in its source ----------
const entity = java('VehicleEntity.java')
test('a ground vehicle: it neither flies nor floats, and is lit', () => {
  assert.ok(/return this == ORNITHOPTER;|return this == ORNITHOPTER\b/.test(kind.slice(kind.indexOf('boolean flies()'))))
  assert.ok(!/boolean floats\(\)[^}]*SCARAB/.test(kind))
  assert.ok(/boolean lit\(\)[^}]*glides\(\)/.test(kind) && /boolean glides\(\)[^}]*SUSPENSOR_SCARAB/.test(kind))
  assert.ok(java('client/VehicleRenderer.java').includes('entityTranslucent'), 'smoked glass needs a translucent layer')
})
test('trunk, fuel and deep water', () => {
  assert.ok(entity.includes('KitRules.trunkSlots(kind.id, kitMask()) / 9'))   // the rows: KitRulesTest
  assert.ok(entity.includes('ScarabRules.burn(tickCount)'))
  assert.ok(/DriftRules\.stopsAt\(deepWaterAhead\(Math\.signum\(target\)\), here\)\) \{\s*target = ScarabRules\.throttle\(target, true\);\s*speed = 0;/.test(entity))
  assert.ok(entity.includes('boolean here = kind != VehicleKind.SUSPENSOR_SCARAB && '), 'the rule of the scarab is the old one')
})
test('no pane hides the passengers: drawn apart, without its depth', () => {
  const layer = java('client/GlassLayer.java'), render = java('client/VehicleRenderer.java'), model = java('client/VehicleModel.java')
  assert.ok(/setWriteMaskState\(COLOR_WRITE\)/.test(layer))
  assert.ok(render.indexOf('model.glass.render') > render.indexOf('model.root.render'))
  assert.ok(model.includes('if (pane(cube) != panes)'))
  // the panes are not animated: none may sit on a bone that moves, nor under one
  const dir = path.join(main, 'resources/assets/dune_vehicles/vehicle_models')
  fs.readdirSync(dir).filter(f => f.endsWith('.json')).forEach(f => {
    const bones = JSON.parse(read(path.join(dir, f))).bones
    bones.filter(b => b.cubes.some(c => c.mat === 'glass' || c.mat === 'smoke')).forEach(b => {
      for (let up = b; up; up = bones.find(o => o.name === up.parent)) assert.ok(!/^(wheel|wing|turbine|spin|leg|foot)/.test(up.name), f + ' ' + b.name)
    })
  })
})
test('version 1.6.0 in both places', () => {
  assert.ok(read(path.join(mod, 'build.gradle')).includes("version = '1.6.0'"))
  assert.ok(read(path.join(main, 'resources/META-INF/neoforge.mods.toml')).includes('version = "1.6.0"'))
})

test('the page of the guide says the numbers of the game', () => {
  run('on')
  const plan = offers('smugglers', 35)[0], kind = java('VehicleKind.java').split('SUSPENSOR_SCARAB("')[1].split(';')[0].split('/**')[0]
  assert.strictEqual(offers('smugglers', 34).length, 0)
  const want = [35, plan.a[1] + plan.b[1], (kind.match(/new Vec3/g) || []).length, Number(/case "suspensor_scarab" -> (\d+);/.exec(java('KitRules.java'))[1])]
  fs.readdirSync(path.join(kube, 'assets/dune/lang')).filter(f => f.endsWith('.json')).forEach(f => {
    const page = json(path.join(kube, 'assets/dune/patchouli_books/guide', f.slice(0, -5), 'entries/sables.json')).pages.find(p => p.anchor === 'scarab')
    assert.ok(page, f + ' has no page of the scarab')
    assert.deepStrictEqual((page.text.match(/\$\(l\)\d+/g) || []).map(n => Number(n.slice(4))), want, f)
  })
})
test('the rules of the mod, compiled alone', () => {
  const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
  try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { count--; console.log('SKIPPED: the rules of the mod need a JDK, set JAVA_HOME'); return }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'scarab-'))
  try {
    execFileSync(bin + 'javac', ['-d', out, path.join(main, 'java/fr/dune/vehicles/ScarabRules.java'), path.join(root, 'tools/java/ScarabRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'ScarabRulesTest'])).includes('rules ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
})
console.log('suspensor scarab: ' + count + ' tests passed')
