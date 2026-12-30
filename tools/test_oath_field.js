// The Oath Field (tools/place_oathfield.py): the file, its empty space, its people, its placement and its words.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), assert = require('assert')
const ROOT = path.join(__dirname, '..', 'server', 'kubejs')
const DATA = path.join(ROOT, 'data', 'dune')
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8').replace(/^﻿/, ''))

function nbt(file) {
  const d = zlib.gunzipSync(fs.readFileSync(file)); let i = 0
  const num = (n, f) => { const v = d[f](i); i += n; return v }
  const str = () => { const n = num(2, 'readUInt16BE'); i += n; return d.toString('utf8', i - n, i) }
  const val = t => {
    if (t === 1) return num(1, 'readInt8')
    if (t === 2) return num(2, 'readInt16BE')
    if (t === 3) return num(4, 'readInt32BE')
    if (t === 4) return num(8, 'readBigInt64BE')
    if (t === 5) return num(4, 'readFloatBE')
    if (t === 6) return num(8, 'readDoubleBE')
    if (t === 8) return str()
    if (t === 9) { const u = num(1, 'readInt8'), n = num(4, 'readInt32BE'); return Array.from({ length: n }, () => val(u)) }
    if (t === 10) { const o = {}; for (let u; (u = num(1, 'readInt8'));) { const k = str(); o[k] = val(u) } return o }
    if (t === 7 || t === 11 || t === 12) { const n = num(4, 'readInt32BE'); return Array.from({ length: n }, () => val({ 7: 1, 11: 3, 12: 4 }[t])) }
    throw new Error('NBT tag ' + t)
  }
  num(1, 'readInt8'); str(); return val(10)
}

const s = nbt(path.join(DATA, 'structure', 'oath_field.nbt'))
const [X, Y, Z] = s.size
assert(X <= 96 && Z <= 96 && Y <= 60, 'too large: ' + s.size)
assert(Y >= 55, 'the colossus lost its height')
// no free water on Arrakis, and the cup is still in the statue's hands (a cup nothing touches is dropped by the generator)
const blocks = s.blocks.map(b => s.palette[b.state].Name)
assert(!blocks.some(n => n === 'minecraft:water' || n === 'minecraft:lava'), 'free water or lava on the parade ground')
assert(blocks.filter(n => n === 'minecraft:brown_terracotta').length > 200, 'the cup is gone')
const at = new Map(s.blocks.map(b => [b.pos.join(), s.palette[b.state].Name]))
// the whole ground and the air people walk in are written down: a missing cell would leave the dune there
for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) for (let y = 0; y <= 23; y++)
  assert(at.has(x + ',' + y + ',' + z), `cell left to the terrain at ${x} ${y} ${z}`)

const tags = s.entities.map(e => e.nbt.Tags)
const count = t => tags.filter(l => l.includes(t)).length
assert.strictEqual(count('oath_field'), 1)
assert.strictEqual(count('veteran') + count('atreides_patrol'), 8)
assert(tags.every(l => l.includes('dune_spawn')))
for (const e of s.entities) {
  const [x, y, z] = e.blockPos
  assert(at.get([x, y - 1, z].join()) !== 'minecraft:air' && at.get([x, y - 1, z].join()) !== 'minecraft:water', 'no floor under a marker at ' + e.blockPos)
  assert(at.get([x, y, z].join()) === 'minecraft:air' && at.get([x, y + 1, z].join()) === 'minecraft:air', 'no headroom at ' + e.blockPos)
}
assert(s.blocks.some(b => b.nbt && b.nbt.LootTable), 'the chest is gone')

// one site per world, clear of the seats and the veterans, none of them looking back
const quiet = read('data/dune/worldgen/structure/oath_field.json').spawn_overrides.monster
assert(quiet && quiet.bounding_box === 'full' && quiet.spawns.length === 0, 'monsters are born behind the dais at night')
const set = read('data/dune/worldgen/structure_set/oath_field.json').placement
assert.strictEqual(set.type, 'dune_creatures:one_site')
for (const other of ['arrakeen', 'carthag', 'alia_temple', 'imperial_keep', 'veterans_district']) {
  assert(set.clear_of.some(z => z.set === 'dune:' + other && z.chunks >= 12), 'not clear of ' + other)
  const theirs = read(`data/dune/worldgen/structure_set/${other}.json`).placement.clear_of || []
  assert(!theirs.some(z => z.set === 'dune:oath_field'), other + ' looks back at the Oath Field')
}
assert.strictEqual(set.ground.footprint.width, X)
assert.strictEqual(set.ground.footprint.depth, Z)
assert(read('data/dune/worldgen/structure_set/fremen_ruins.json').placement.clear_of.some(z => z.set === 'dune:oath_field'), 'random places may fall on it')

const script = n => fs.readFileSync(path.join(ROOT, 'server_scripts', n), 'utf8')
assert(/LANDS_HOMES = \[[^\]]*'oath_field'/.test(script('dune_lands.js')), 'war can be brought there')
assert(/ORIGIN_CLEAR = \[[^\]]*'oath_field'/.test(script('main.js')), 'it can fall on the arrival site')
assert(script('dune_camps.js').includes("['oath_field', 'oath_field', 'gold']"))

const langs = fs.readdirSync(path.join(ROOT, 'assets', 'dune', 'lang'))
assert.strictEqual(langs.length, 11)
for (const l of langs) assert(read('assets/dune/lang/' + l)['dune.camp.oath_field'], 'no words in ' + l)
console.log('oath field ok: ' + s.size.join('x') + ', ' + s.blocks.length + ' cells, ' + s.entities.length + ' markers')
