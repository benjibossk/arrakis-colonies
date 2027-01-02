// The vehicle kits (dune_vehicles): node tools/test_kits.js, with JAVA_HOME set for the rules of the mod.
// The rules are run; what the entity does with them is read in its source. No Minecraft here.
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert')
const { execFileSync } = require('child_process')
const root = path.join(__dirname, '..'), main = path.join(root, 'mods-src', 'dune-vehicles', 'src', 'main')
const res = path.join(main, 'resources'), assets = path.join(res, 'assets', 'dune_vehicles')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const java = name => read(path.join(main, 'java/fr/dune/vehicles', name))
const ids = ['bag', 'tank', 'armor', 'engine']

const langs = ['en_us', 'fr_fr', 'de_de', 'es_es', 'it_it', 'pt_br', 'pl_pl', 'ru_ru', 'ja_jp', 'ko_kr', 'zh_cn']
for (const l of langs) {
  const v = json(path.join(assets, 'lang', l + '.json'))
  for (const id of ids) {
    assert.ok(v['item.dune_vehicles.kit_' + id] && v['tooltip.dune_vehicles.kit_' + id], l + ' ' + id)
    assert.ok(v['tooltip.dune_vehicles.kit_' + id].length <= 210, l + ' ' + id + ' tooltip too long')
  }
  for (const m of ['fitted', 'already', 'no_slot', 'loaned', 'off', 'tank_full']) assert.ok(v['message.dune_vehicles.kit_' + m], l + ' ' + m)
}
// the guide gives the kits and the fuels, with the numbers of the rules
for (const l of langs) {
  const pages = json(path.join(root, 'server/kubejs/assets/dune/patchouli_books/guide', l, 'entries/ressources.json')).pages
  const kits = pages.find(p => p.anchor === 'kits'), fuels = pages.find(p => p.anchor === 'fuels')
  assert.ok(kits && fuels, l + ' guide')
  for (const n of ['$(l)9$()', '$(l)55$()']) assert.ok(kits.text.includes(n), l + ' guide ' + n)
}
for (const id of ids) {
  assert.ok(fs.existsSync(path.join(assets, 'textures/item/kit_' + id + '.png')), id + ' icon')
  assert.ok(fs.existsSync(path.join(assets, 'models/item/kit_' + id + '.json')), id + ' item model')
  assert.strictEqual(json(path.join(res, 'data/dune_vehicles/recipe/kit_' + id + '.json')).result.id, 'dune_vehicles:kit_' + id)
}

// every kit a vehicle can take shows on its model, and only those
const bones = name => json(path.join(assets, 'vehicle_models', name + '.json')).bones.map(b => b.name).filter(n => n.startsWith('kit_')).sort()
assert.deepStrictEqual(bones('sandbike'), ['kit_bag', 'kit_engine', 'kit_tank'])
const versions = fs.readdirSync(path.join(assets, 'vehicle_models')).filter(f => /^buggy/.test(f)).map(f => f.slice(0, -5))
assert.strictEqual(versions.length, 7)
// the guards on the front tracks of the plain buggy are bones of their own, which steer with them
versions.forEach(name => assert.deepStrictEqual(bones(name), name === 'buggy'
  ? ['kit_armor', 'kit_armor_left', 'kit_armor_right', 'kit_bag', 'kit_tank'] : ['kit_armor', 'kit_bag', 'kit_tank'], name))
assert.ok(java('client/VehicleRenderer.java').includes('part.visible = kit.in(entity.kitMask())'))

// one door to the kits, and what they change is read where it counts
const entity = java('VehicleEntity.java')
assert.strictEqual((entity.match(/setKits\(/g) || []).length, 1, 'the entity only defines setKits')
assert.ok(entity.includes('VehicleKits.install(this, kit)') && entity.includes('VehicleKits.remove(this, kits.get(i))'))
assert.ok(/loadKits\(tag\);\s+setFuel/.test(entity.slice(entity.indexOf('readAdditionalSaveData'))), 'kits load before fuel and health')
assert.strictEqual((entity.match(/loadKits\(tag\);/g) || []).length, 2, 'from the world and from the item')
assert.strictEqual((entity.match(/saveKits\(tag\);/g) || []).length, 2, 'to the world and to the item')
for (const call of ['KitRules.damage(', 'KitRules.speed(', 'KitRules.burn(', 'KitRules.wormSign(', 'KitRules.trunkSlots(', 'KitRules.maxFuel(', 'KitRules.maxHealth(']) {
  assert.ok(entity.includes(call), call)
}
assert.ok(!/kind\.maxHealth(?!, kitMask)/.test(entity.replace('entityData.set(HEALTH, kind.maxHealth)', '')), 'no bare maximum health left')
assert.ok(entity.includes('fitTrunk();') && entity.includes('spawnAtLocation(stack'), 'an emptied bag loses nothing')
assert.ok(!/MAX_FUEL/.test(java('client/VehicleHud.java') + java('VehicleItem.java')), 'gauges read the fitted tank')

const bin = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') + path.sep : ''
let jdk = true
try { execFileSync(bin + 'javac', ['-version'], { stdio: 'ignore' }) } catch (e) { jdk = false }
if (!jdk) console.log('SKIPPED: the rules of the mod need a JDK, set JAVA_HOME')
else {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'kits-'))
  try {
    execFileSync(bin + 'javac', ['-d', out, path.join(main, 'java/fr/dune/vehicles/Kit.java'),
      path.join(main, 'java/fr/dune/vehicles/KitRules.java'), path.join(root, 'tools/java/KitRulesTest.java')])
    assert.ok(String(execFileSync(bin + 'java', ['-cp', out, 'KitRulesTest'])).includes('kit rules ok'))
  } finally { fs.rmSync(out, { recursive: true, force: true }) }
}
console.log('kits ok')
