// Checks the fuels of the vehicles and ships: one data file, who burns what, and no hard-coded worth left.
// Usage: node tools/test_fuels.js
const fs = require('fs')
const path = require('path')
const assert = require('assert')

const root = path.join(__dirname, '..')
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
const vehicles = 'mods-src/dune-vehicles/src/main/'
const ships = 'mods-src/dune-ships/src/main/'
const table = 'resources/data/dune_fuel/dune_fuels/default.json'

assert.strictEqual(read(vehicles + table), read(ships + table), 'the two mods must ship the same fuel table')
const fuels = {}
for (const f of JSON.parse(read(vehicles + table)).fuels) fuels[f.item || '#' + f.tag] = f
assert.strictEqual(fuels['#dune_fuel:refined_spice'].units, 6000)
assert.strictEqual(fuels['dunemm:spice'].units, 2400)
assert.ok(fuels['minecraft:coal'].units <= 300 && fuels['minecraft:charcoal'].units <= 300, 'coal is a last resort')
assert.deepStrictEqual(Object.keys(fuels).filter(i => fuels[i].classes.includes('ship')), ['#dune_fuel:refined_spice'],
  'ships only take the refined fuel')
assert.deepStrictEqual(Object.keys(fuels).filter(i => fuels[i].classes.includes('shuttle')),
  ['#dune_fuel:refined_spice', '#dune_fuel:vegetable_fuel'], 'the shuttle flies before Arrakis, on seed oil')
const can = fuels['#dune_fuel:vegetable_fuel']
assert.deepStrictEqual(can.classes, ['light', 'shuttle'], 'seed oil is for the ground engines and the shuttle')
const shipDir = ships + 'resources/data/dune_ships/dune_ships/ship/'
assert.deepStrictEqual(fs.readdirSync(path.join(root, shipDir)).filter(f => JSON.parse(read(shipDir + f)).fuel), ['shuttle.json'],
  'only the shuttle burns something else than the refined fuel')
assert.ok(read(vehicles + 'java/fr/dune/vehicles/DuneVehicles.java').includes('craftRemainder(FUEL_CAN.get())'))
// more fuels come in through the tags, without code
const tag = (mod, n) => JSON.parse(read(mod + 'resources/data/dune_fuel/tags/' + n + '.json')).values
assert.strictEqual(tag(vehicles, 'item/vegetable_fuel')[0], 'dune_vehicles:seed_oil_can')
assert.strictEqual(tag(vehicles, 'item/refined_spice')[0].id, 'dunemm:spice_fuel')
assert.deepStrictEqual(tag(ships, 'item/refined_spice'), tag(vehicles, 'item/refined_spice'))
assert.strictEqual(tag(vehicles, 'fluid/vegetable_fuel')[0].id, '#c:plantoil')

// the tanks keep their size, so a full vehicle or ship loses nothing
const entity = read(vehicles + 'java/fr/dune/vehicles/VehicleEntity.java')
assert.ok(/MAX_FUEL = KitRules\.TANK;/.test(entity) && read(vehicles + 'java/fr/dune/vehicles/KitRules.java').includes('int TANK = 24000;'))
assert.ok(!/fuelValue|4800|1600/.test(entity), 'no hard-coded worth in the vehicles')
assert.ok(entity.includes('source.accepts(kind.fuelClass())'))
const helm = read(ships + 'java/fr/dune/ships/HelmBlockEntity.java')
assert.ok(!/worth\(|4800|1600/.test(helm), 'no hard-coded worth in the ships')
assert.ok(helm.includes('source.accepts(def.fuel())'))
const reader = p => read(p).replace(/^package .*$/m, '')
assert.strictEqual(reader(vehicles + 'java/fr/dune/vehicles/Fuels.java'), reader(ships + 'java/fr/dune/ships/Fuels.java'))
assert.ok(!fs.existsSync(path.join(root, vehicles, 'resources/data/dune_vehicles/tags/item/fuel.json')))

// the plant fuel needs nothing from Arrakis: seeds pressed with Create, a can of iron sheets, a spout
const recipe = n => JSON.parse(read(vehicles + 'resources/data/dune_vehicles/recipe/' + n + '.json'))
const fill = recipe('seed_oil_can')
assert.strictEqual(fill.type, 'create:filling')
assert.ok(fill.ingredients.some(i => i.tag === 'dune_fuel:vegetable_fuel' && i.amount === 500))
const empty = recipe('fuel_can')
assert.deepStrictEqual(Object.values(empty.key).map(k => k.item).sort(), ['create:iron_sheet', 'minecraft:iron_nugget'])
assert.ok(!read('tools/build_quests.py').includes("('minecraft:coal', 16), ('dunemm:spiced_ration'"))
console.log('fuels ok')
