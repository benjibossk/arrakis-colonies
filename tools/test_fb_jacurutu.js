// The quest e3_jacurutu leads to the sietch of the world, and to the old ruins where there is none within reach.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm')
const kjs = path.join(__dirname, '..', 'server', 'kubejs')
const read = f => fs.readFileSync(path.join(kjs, f), 'utf8').replace(/\r/g, '')
const ops = read('server_scripts/dune_ops.js')
const places = ops.slice(ops.indexOf('function opsFind('), ops.indexOf('// ---------- what the mission puts'))
const story = read('server_scripts/dune_story_c5.js')
const data = story.slice(story.indexOf('Object.assign(OPS_PLACES'), story.indexOf('Object.assign(OPS, {'))

// world: what /locate would answer, by structure name; null when the world holds none
function fondak(source, world) {
  const ctx = vm.createContext({ Math, Object, Array, Number, console, OPS_PLACES: {}, OPS_SEARCH: 8, OPS_ARRAKIS: 'dune:arrakis',
    DV_PLANETS: { arrakis: { dim: 'dune:arrakis', x: 0, z: 0 } }, ArkRegistries: { STRUCTURE: 0 }, ArkRL: { parse: x => x },
    ArkTagKey: { create: (r, name) => name }, ArkPos: function (x, y, z) { this.x = x; this.z = z },
    opsSteps: () => [{ place: 'e3_fondak' }, { place: 'e3_basin' }] })
  vm.runInContext(data + source + ';opsAround = (s, dim, x, z, near) => ({ dim: dim, x: x + near, z: z, drawn: true })', ctx)
  const level = { findNearestMapStructure: name => {
    const at = world[name.replace('dune:', '')]
    return at ? { getX: () => at[0], getZ: () => at[1] } : null
  } }
  return ctx.opsPlaces({ getLevel: () => level }, { x: 100, y: 70, z: 100 }, {}).e3_fondak
}

function cases(source) {
  const ruins = [400, 300]
  let at = fondak(source, { sietch_jacurutu: [900, -700], fremen_ruins: ruins })
  assert.deepStrictEqual([at.x, at.z], [900, -700], 'the quest does not lead to Jacurutu')
  at = fondak(source, { sietch_jacurutu: null, fremen_ruins: ruins })
  assert.deepStrictEqual([at.x, at.z], ruins, 'a world without Jacurutu does not get the ruins')
  at = fondak(source, { sietch_jacurutu: [6000, 100], fremen_ruins: ruins })
  assert.deepStrictEqual([at.x, at.z], ruins, 'Jacurutu too far to walk is not replaced by the ruins')
  at = fondak(source, {})
  assert(at && at.drawn, 'with neither place the mission is blocked')
}

cases(places)
// the defects put back: the test has to catch each of them
const line = places.split('\n').filter(l => l.indexOf('if (def.or') >= 0)[0]
assert(line, 'no fallback line in dune_ops.js')
assert.throws(() => cases(places.replace(line, '')), /does not get the ruins/)
assert.throws(() => cases(places.replace('<= def.within', '<= 1e9')), /too far to walk/)

// the world makes it: a set of its own, on the two rock-bearing biomes, found by its tag
const json = f => JSON.parse(read('data/dune/' + f + '.json'))
assert.deepStrictEqual(json('worldgen/structure_set/sietch_jacurutu').structures.map(s => s.structure), ['dune:sietch_jacurutu'])
assert(json('worldgen/structure_set/sietch_jacurutu').placement.spacing >= 36, 'not rare')
assert.deepStrictEqual(json('tags/worldgen/structure/sietch_jacurutu').values, ['dune:sietch_jacurutu'])
assert.strictEqual(json('worldgen/structure/sietch_jacurutu').start_height.absolute, -6)
assert(fs.existsSync(path.join(kjs, 'data/dune/structure/sietch_jacurutu.nbt')))
const langs = fs.readdirSync(path.join(kjs, 'assets/dune/lang'))
assert.strictEqual(langs.length, 11)
langs.forEach(f => assert(JSON.parse(read('assets/dune/lang/' + f))['dune.fb.jacurutu.seen'], f))
console.log('test_fb_jacurutu: OK')
