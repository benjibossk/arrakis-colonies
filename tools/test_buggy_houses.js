// The buggy of each House (dune_vehicles): node tools/test_buggy_houses.js
// Models, textures, icons, names and the recipe are read as the game loads them; the choice of the House is read in the
// source of the mod, since it needs a player. No Minecraft here.
const fs = require('fs'), path = require('path'), assert = require('assert')
const root = path.join(__dirname, '..'), main = path.join(root, 'mods-src', 'dune-vehicles', 'src', 'main')
const res = path.join(main, 'resources'), assets = path.join(res, 'assets', 'dune_vehicles')
const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const json = f => JSON.parse(read(f))
const java = name => read(path.join(main, 'java/fr/dune/vehicles', name))
const png = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)] }

// one list, in the mod and in the generator: a number saved in a world must keep its House
const houses = java('Houses.java').match(/BUGGIES =\s*\{([^}]*)\}/)[1].match(/\w+/g)
assert.deepStrictEqual(houses, ['atreides', 'harkonnen', 'corrino', 'fremen', 'bene_gesserit', 'smugglers', 'choam'])
assert.deepStrictEqual(read(path.join(root, 'tools/vehicles_mod_buggies.py')).match(/^HOUSES = \[([^\]]*)\]/m)[1].match(/\w+/g), houses)
// every House a player can join has its buggy, under the word the scripts keep in "faction"
const oath = read(path.join(root, 'server/kubejs/server_scripts/dune_factions.js'))
houses.filter(h => h !== 'choam').forEach(h => assert.ok(new RegExp('\\b' + h + '\\b').test(oath), h))

// the files of each look; the first is the plain buggy, the one of every buggy already in a world
const overrides = json(path.join(assets, 'models/item/buggy.json')).overrides
assert.strictEqual(overrides.length, houses.length - 1)
const seen = new Set()
houses.forEach((h, i) => {
  const name = i ? 'buggy_' + h : 'buggy', model = json(path.join(assets, 'vehicle_models', name + '.json'))
  const skin = path.join(assets, 'textures/entity', name + '.png')
  assert.deepStrictEqual(png(skin), model.texture, name + ' texture size')
  assert.deepStrictEqual(png(path.join(assets, 'textures/item', name + '.png')), [32, 32], name + ' icon')
  seen.add(fs.readFileSync(skin).toString('base64'))
  const names = new Set(model.bones.map(b => b.name))
  model.bones.forEach(b => {
    assert.ok(!b.parent || names.has(b.parent), name + ' ' + b.name)
    b.cubes.forEach(c => assert.ok(c.size.every(v => v >= 1), name + ' ' + b.name + ' thinner than a pixel'))
  })
  ;['kit_armor', 'kit_bag', 'kit_tank'].forEach(k => assert.ok(names.has(k), name + ' ' + k))
  // the same box for all: none longer than 5.5 blocks or wider than 4.1, kits on
  const flat = model.bones.filter(b => !b.rot.some(a => a)).flatMap(b => b.cubes)
  const span = axis => (Math.max(...flat.map(c => c.min[axis] + c.size[axis])) - Math.min(...flat.map(c => c.min[axis]))) / 16
  assert.ok(span(0) <= 4.1 && span(2) <= 5.5, name + ' ' + span(0) + ' x ' + span(2))
  if (!i) return
  assert.deepStrictEqual(overrides[i - 1], { predicate: { custom_model_data: i }, model: 'dune_vehicles:item/' + name })
  assert.strictEqual(json(path.join(assets, 'models/item', name + '.json')).textures.layer0, 'dune_vehicles:item/' + name)
})
assert.strictEqual(seen.size, houses.length, 'two Houses share a texture')
fs.readdirSync(path.join(assets, 'lang')).forEach(f => {
  const v = json(path.join(assets, 'lang', f))
  houses.forEach(h => assert.ok(v['variant.dune_vehicles.' + h], f + ' ' + h))
  assert.ok(v['tooltip.dune_vehicles.your_house'], f)
})
assert.strictEqual(fs.readdirSync(path.join(assets, 'lang')).length, 11)

// made: the recipe marks the buggy, and no other recipe of the mod or of the pack gives one without the mark
assert.deepStrictEqual(json(path.join(res, 'data/dune_vehicles/recipe/buggy.json')).result,
  { id: 'dune_vehicles:buggy', count: 1, components: { 'minecraft:custom_data': { NewBuggy: true } } })
fs.readdirSync(path.join(res, 'data/dune_vehicles/recipe')).filter(f => f !== 'buggy.json')
  .forEach(f => assert.ok(!JSON.stringify(json(path.join(res, 'data/dune_vehicles/recipe', f)).result || '').includes('dune_vehicles:buggy'), f))
const scripts = path.join(root, 'server/kubejs/server_scripts')
fs.readdirSync(scripts).filter(f => f.endsWith('.js')).forEach(f => read(path.join(scripts, f)).split('\n').forEach(line =>
  assert.ok(!/(give|shaped|shapeless|mechanical_crafting|Item\.of)\(?\s*[^;]{0,12}['"`]dune_vehicles:buggy/.test(line), f + ': ' + line.trim().slice(0, 120))))

// settled once, by a real player, on the server; the mark goes even without a House
const code = java('Houses.java'), item = java('VehicleItem.java'), entity = java('VehicleEntity.java')
assert.ok(code.includes('!(player instanceof ServerPlayer) || player instanceof FakePlayer || !unsettled(stack)'))
assert.ok(code.indexOf('tag.remove(MARK)') < code.indexOf('if (variant > 0)'))
assert.strictEqual((item.match(/Houses\.settle\(stack, player\)/g) || []).length, 3, 'taken, carried, used')
assert.ok(item.indexOf('Houses.settle') < item.indexOf('vehicle.loadFromItem'))
// kept: saved with the entity, given back with the item, read again when placed; a look only
assert.ok(entity.includes('tag.putInt("Variant", variant())') && entity.includes('tag.getInt("Variant")'))
assert.ok(entity.includes('entityData.set(VARIANT, variantOf(kind, stack));'))
assert.strictEqual((entity.match(/new CustomModelData\(variant\(\)\)/g) || []).length, 2, 'dropped and picked')
assert.ok(!/variant|Houses/i.test(java('KitRules.java') + java('VehicleKind.java')), 'a House changes no number')
console.log('buggy houses: ' + houses.length + ' versions checked')
