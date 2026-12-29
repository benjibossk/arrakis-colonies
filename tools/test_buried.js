// The places with layers under the ground. The game takes the first layer of a template for its floor (ground_level_delta 1): with a
// terrain adaptation it then digs the earth away round every layer above that one, and a buried place stands in a pit up to 12 blocks
// wide (Beardifier, JigsawPlacement). Such a place must use the mod's dune_creatures:sunk_pool_element, which says its first layer over
// the ground, and start at 0. One layer of foundation (start -1) shows nothing.
const fs = require('fs'), path = require('path'), assert = require('assert')
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune')
const read = p => JSON.parse(fs.readFileSync(path.join(DATA, p), 'utf8'))
const SUNK = 'dune_creatures:sunk_pool_element'
// Seen in game as they are, before this rule: they are not to be moved without looking at them again.
const KNOWN = ['bks_citadel', 'bks_goygoa', 'bks_shuloch', 'guild_house', 'kaitain_banquet', 'sietch_jacurutu', 'sietch_tabr', 'terraformer', 'veterans_district']
function faults(structure, pool) {
  const out = [], start = (structure.start_height || {}).absolute
  if (start === undefined || !structure.project_start_to_heightmap) return out
  const beard = (structure.terrain_adaptation || 'none') != 'none'
  for (const { element } of pool.elements) {
    if (element.element_type == SUNK) {
      if (!beard) out.push('a sunk element without a terrain adaptation does nothing')
      if (start !== 0) out.push('a sunk element starts at 0, not ' + start)
      if (!(element.ground_level_delta > 1)) out.push('no layer is sunk')
    } else if (beard && start < -1) out.push('buried ' + -start + ' layers deep, the game digs a pit round it')
  }
  return out
}
let seen = 0, sunk = 0
const known = new Set()
for (const f of fs.readdirSync(path.join(DATA, 'worldgen', 'structure'))) {
  const name = f.slice(0, -5), structure = read('worldgen/structure/' + f)
  if (!structure.start_pool || !structure.start_pool.startsWith('dune:')) continue
  const pool = read('worldgen/template_pool/' + structure.start_pool.split(':')[1] + '.json'), bad = faults(structure, pool)
  seen++
  if (pool.elements.some(e => e.element.element_type == SUNK)) sunk++
  if (KNOWN.includes(name)) { assert(bad.length, name + ' is no longer at fault: take it off the list'); known.add(name); continue }
  assert.deepStrictEqual(bad, [], name)
}
assert.strictEqual(known.size, KNOWN.length, 'a known place is gone')
assert(seen > 40 && sunk >= 5, seen + ' places, ' + sunk + ' sunk')
// the defects put back
const ship = read('worldgen/structure/no_ship.json'), pool = read('worldgen/template_pool/no_ship/start.json')
const plain = { elements: [{ element: { element_type: 'minecraft:single_pool_element' } }] }
assert(faults(Object.assign({}, ship, { start_height: { absolute: -4 } }), plain).length, 'the pit of the no-ship is not caught')
assert(faults(Object.assign({}, ship, { start_height: { absolute: -4 } }), pool).length, 'sunk twice is not caught')
assert(faults(Object.assign({}, ship, { terrain_adaptation: 'none' }), pool).length, 'a sunk element with no beard is not caught')
console.log('ok   ' + seen + ' places, ' + sunk + ' sunk, ' + KNOWN.length + ' older ones left as they are')
