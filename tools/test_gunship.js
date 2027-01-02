// The Harkonnen gunship (block_harkonnen_gunship) and its place in the bombing of sietch Tabr: node tools/test_gunship.js
// Each defect listed at the end is put back in the files, and the checks must then fail.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert'), vm = require('vm')
const root = path.join(__dirname, '..')
const read = f => fs.readFileSync(path.join(root, f))
const FALL = 'server/kubejs/server_scripts/dune_fall.js'
const SHIP = 'mods-src/dune-ships/src/main/resources/data/dune_ships/dune_ships/ship/gunship_harkonnen.json'
const LANG = 'mods-src/dune-ships/src/main/resources/assets/dune_ships/lang'

// enough of NBT to read a structure
function nbt(buf) {
  let p = 0
  const num = (n, fn) => { const v = buf[fn](p); p += n; return v }
  const str = () => { const n = num(2, 'readUInt16BE'); p += n; return buf.toString('utf8', p - n, p) }
  const read = t => {
    if (t == 1) return num(1, 'readInt8')
    if (t == 2) return num(2, 'readInt16BE')
    if (t == 3) return num(4, 'readInt32BE')
    if (t == 4) return Number(num(8, 'readBigInt64BE'))
    if (t == 5) return num(4, 'readFloatBE')
    if (t == 6) return num(8, 'readDoubleBE')
    if (t == 8) return str()
    if (t == 9) { const s = num(1, 'readInt8'); return Array.from({ length: num(4, 'readInt32BE') }, () => read(s)) }
    if (t == 10) { const o = {}; for (let s; (s = num(1, 'readInt8'));) { const k = str(); o[k] = read(s) } return o }
    const size = t == 7 ? 1 : t == 11 ? 3 : 4
    return Array.from({ length: num(4, 'readInt32BE') }, () => read(size))
  }
  num(1, 'readInt8'); str()
  return read(10)
}

function check(src) {
  const fall = src.fall, table = name => vm.runInNewContext('(' + new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\n?\\})').exec(fall)[1] + ')')
  const build = table('FALL_BUILD'), size = table('FALL_SIZE'), high = table('FALL_HIGH')
  const job = build.c.find(j => j[1] == 'block_harkonnen_gunship')
  assert(job, 'the bombing has no gunship')
  assert(!build.c.some(j => /frigate/.test(j[1])), 'the frigate is still in the bombing')
  assert(high[job[1]] >= 20, 'the gunship does not hang in the air')

  const s = nbt(zlib.gunzipSync(read('server/kubejs/data/dune/structure/' + job[1] + '.nbt')))
  assert.strictEqual(String(size[job[1]]), String(s.size), 'FALL_SIZE differs from the structure')
  const blocks = new Map(s.blocks.map(b => [b.pos.join(), s.palette[b.state].Name]).filter(b => b[1] != 'minecraft:air'))
  assert(blocks.size < 3500, 'too many blocks')

  // the place: in sight of the sietch, beside the lanes, in the loaded ground
  const [, , x, z] = job, x1 = x + s.size[0] - 1, z1 = z + s.size[2] - 1
  const tabr = build.c.find(j => j[1] == 'sietch_tabr'), ts = size.sietch_tabr
  const far = Math.hypot(Math.max(0, x - (tabr[2] + ts[0] - 1), tabr[2] - x1), Math.max(0, z - (tabr[3] + ts[2] - 1), tabr[3] - z1))
  assert(far >= 70 && far <= 100, 'the gunship is ' + Math.round(far) + ' blocks from the sietch')
  assert(x > 48 + 7 || x1 < -48 - 7, 'the gunship hangs over a lane')
  assert(x >= -80 && x1 <= 78 && z >= -140 && z1 <= 134, 'the gunship is outside the loaded ground')

  // the fire: from open air right before the firing face, on the side of the sietch
  const commands = [], box = { FALL_Y: 64, FALL_BUILD: build, FALL_HIGH: high, fallDo: (server, c) => commands.push(c), Math }
  const start = fall.indexOf('const FALL_GUN = '), end = fall.indexOf('function fallBlast(')
  assert(start > 0 && end > start, 'no fire from the gunship')
  vm.runInNewContext(fall.slice(start, end) + 'fallGuns(null, { x: 0, z: -20, wait: 0 })', box)
  const o = /^particle minecraft:flame (\S+) (\S+) (\S+) /.exec(commands[0]).slice(1).map(Number)
  const at = [o[0] - x, o[1] - 64 - high[job[1]], o[2] - z]
  assert(at[0] >= 0 && at[0] < s.size[0] && at[1] >= 0 && at[1] < s.size[1], 'the fire does not leave the gunship')
  assert(!blocks.has(at.join()), 'the fire starts inside the hull')
  assert([1, 2, 3, 4, 5].some(k => blocks.has([at[0], at[1], at[2] + k].join())), 'the fire starts away from the face')
  assert(commands.filter(c => /flame/.test(c)).length > 20, 'no streak down to the mark')
  assert(/if \(x\.run\.ch == 'c'\) fallGuns\(s, m\)/.test(fall), 'the gunship is never made to fire')

  // the ship of dune_ships: its wheel and seat are where the definition says, its recipe and names exist
  const ship = JSON.parse(src.ship)
  assert.strictEqual(ship.structure, 'dune:' + job[1])
  assert(!blocks.has(ship.helm.join()) && /brass/.test(blocks.get([ship.helm[0], ship.helm[1] - 1, ship.helm[2]].join()) || ''), 'no free block over brass at the helm of the definition')
  assert(/seat/.test(blocks.get(ship.pilot_seat.join()) || ''), 'no seat at the pilot seat of the definition')
  assert(/houseKit\('gunship_harkonnen', 'harkonnen', 'dune:schematic_guild'/.test(src.recipes), 'no recipe')
  const langs = fs.readdirSync(path.join(root, LANG)).filter(f => f.endsWith('.json'))
  assert.strictEqual(langs.length, 11)
  langs.forEach(f => assert(JSON.parse(read(LANG + '/' + f))['ship.dune_ships.gunship_harkonnen'], 'no name in ' + f))
}

const files = { fall: FALL, ship: SHIP, recipes: 'server/kubejs/server_scripts/dune_recipes.js' }
const src = {}
Object.keys(files).forEach(k => { src[k] = String(read(files[k])).replace(/\r/g, '') })
check(src)

const DEFECTS = [
  ['the frigate again', 'fall', "'block_harkonnen_gunship', 56, 6", "'block_frigate_harkonnen', -21, 70"],
  ['over the right lane', 'fall', "'block_harkonnen_gunship', 56, 6", "'block_harkonnen_gunship', 40, 6"],
  ['too far', 'fall', "'block_harkonnen_gunship', 56, 6", "'block_harkonnen_gunship', 56, 70"],
  ['on the ground', 'fall', 'block_harkonnen_gunship: 30 }', 'block_harkonnen_gunship: 0 }'],
  ['wrong size', 'fall', 'block_harkonnen_gunship: [23, 31, 19]', 'block_harkonnen_gunship: [21, 31, 19]'],
  ['fire inside the hull', 'fall', 'z: FALL_GUN[3] }', 'z: FALL_GUN[3] + 9 }'],
  ['silent guns', 'fall', "if (x.run.ch == 'c') fallGuns(s, m)", ''],
  ['wheel elsewhere', 'ship', '\n  "helm"', '\n  "helm": [0, 0, 0], "was"'],
  ['no recipe', 'recipes', "houseKit('gunship_harkonnen'", "houseKit('gunship_none'"]
]
DEFECTS.forEach(d => {
  assert.strictEqual(src[d[1]].split(d[2]).length, 2, 'the defect "' + d[0] + '" no longer fits')
  const bad = Object.assign({}, src, { [d[1]]: src[d[1]].replace(d[2], () => d[3]) })
  assert.throws(() => check(bad), assert.AssertionError, 'the defect "' + d[0] + '" is not caught')
})
console.log('ok: Harkonnen gunship, ' + DEFECTS.length + '/' + DEFECTS.length + ' defects caught')
