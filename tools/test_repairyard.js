// The repair yard: node tools/test_repairyard.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8')
const CODE = read('server/kubejs/server_scripts/dune_repairyard.js'), JAVA = read('mods-src/dune-vehicles/src/main/java/fr/dune/vehicles/VehicleEntity.java')
function play(change) {
  const on = [], code = change ? change(CODE) : CODE
  if (change) assert.notStrictEqual(code, CODE, 'the defect changes nothing')
  vm.runInNewContext(code, { ItemEvents: { entityInteracted: fn => on.push(fn) } })
  const refused = (type, fake, item, health) => {
    let stop = false
    on[0]({ target: { type, health: () => health, kind: () => ({ maxHealth: 40 }) }, player: { isFake: () => fake }, item: { hasTag: t => t == 'dune_vehicles:repair' && item == 'iron' }, cancel: () => { stop = true } })
    return stop
  }
  return [
    refused('dune_vehicles:buggy', true, 'iron', 10) === false,        // mends
    refused('dune_vehicles:buggy', true, 'iron', 40) === true,         // whole: the deployer does not climb in
    refused('dune_vehicles:buggy', true, 'stone', 10) === true,
    refused('dune_vehicles:buggy', false, 'iron', 40) === false,       // a player always drives
    refused('dune_vehicles:buggy', false, 'stone', 10) === false,
    refused('minecraft:cow', true, 'stone', 10) === false              // other machines are left alone
  ]
}
assert(play().every(Boolean), 'the yard: ' + play())
// what the script leans on in the vehicle
;[/public float health\(\)/, /public VehicleKind kind\(\)/, /stack\.is\(DuneVehicles\.REPAIR\) && health\(\) < kind\.maxHealth/].forEach(r => assert(r.test(JAVA), String(r)))
const DEFECTS = {
  'a whole vehicle is boarded': c => c.replace(' && health < max', ''),
  'players are refused': c => c.replace(' || e.player.isFake() != true', ''),
  'every entity is refused': c => c.replace("!String(v.type).startsWith('dune_vehicles:') || ", ''),
  'any item goes': c => c.replace('repairItem === true && ', ''),
  'nothing is refused': c => c.replace('e.cancel()', '0')
}
Object.keys(DEFECTS).forEach(k => assert(!play(DEFECTS[k]).every(Boolean), 'defect not seen: ' + k))
console.log(`repairyard: ${Object.keys(DEFECTS).length} defects seen`)
