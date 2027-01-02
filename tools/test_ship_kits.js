// Ship kits: the scout's kit stands in for the old small ornithopter in every recipe that asks for one,
// and KubeJS's own recipes get it as a list: a raw {type: ...} ingredient makes them vanish (seen on a server).
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_recipes.js'), 'utf8')
const OLD = 'dune_vehicles:ornithopter', SCOUT = 'dune_ships:ship_kit[dune_ships:ship="dune_ships:scout"]'

function run(code) {
  const made = {}
  const recipe = (kind, body) => { const r = new Proxy({ kind, body }, { get: (t, k) => k in t ? t[k] : k == 'id' ? id => { made[id] = { kind, body }; return r } : () => r }); return r }
  const e = new Proxy({}, { get: (t, k) => (...a) => recipe(k, a) })
  const any = new Proxy(function () {}, { get: (t, k) => k == Symbol.toPrimitive ? () => '' : any, apply: () => any })
  const known = { ServerEvents: { recipes: f => f(e) }, Platform: { isLoaded: () => true }, Item: { of: s => s }, console, Object, JSON, Math, String, Array }
  vm.runInNewContext(code, new Proxy(known, { has: (t, k) => typeof k == 'string', get: (t, k) => k in t ? t[k] : k == Symbol.unscopables ? undefined : any }))
  return made
}
function check(made) {
  let both = 0
  for (const id in made) {
    const { kind, body } = made[id]
    if (!id.startsWith('dune:ship_kit_')) continue
    if (kind == 'shaped') {
      for (const k in body[2]) {
        const v = body[2][k]
        assert(typeof v == 'string' || Array.isArray(v), id + ': raw ingredient for ' + k)
        if (Array.isArray(v)) { assert.strictEqual(JSON.stringify(v), JSON.stringify([OLD, SCOUT]), id); both++ }
        else assert(v != OLD, id + ': the old ornithopter only')
      }
    } else if (kind == 'custom' && body[0].key.O) {
      assert.strictEqual(body[0].key.O.children.map(c => c.item || c.components['dune_ships:ship']).join(), OLD + ',dune_ships:scout', id); both++
    }
  }
  for (const s of ['scout', 'scout_swap', 'assault', 'transport', 'carryall', 'shuttle', 'manta', 'troop_transport', 'frigate_atreides']) assert(made['dune:ship_kit_' + s], s + ': no recipe')
  assert(both >= 12, 'only ' + both + ' kits take both ornithopters')
  return both
}
const n = check(run(src))
const broken = src.replace(/O: \['dune_vehicles:ornithopter', scoutKit\]/, 'O: anyThopter')
assert(broken != src)
assert.throws(() => check(run(broken)), /raw ingredient/)
console.log('ok: ship kits, ' + n + ' take the old ornithopter or the scout')
