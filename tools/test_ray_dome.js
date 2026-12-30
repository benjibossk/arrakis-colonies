// The ray dome under the ecological station (tools/place_ray_dome.py): the station is kept block for block at the same place
// from the template corner, the hall is reached on foot from the laboratory, its oculus is glazed, no floor of the way or of
// the hall is left without block light, and the worldgen files seat the deeper template without digging a pit round it.
// Every check is first shown to fail on the fault it looks for. node tools/test_ray_dome.js
const assert = require('assert'), fs = require('fs'), path = require('path'), structure = require('./structure_blocks')
const DATA = path.join(__dirname, '..', 'server', 'kubejs', 'data', 'dune')
const read = p => JSON.parse(fs.readFileSync(path.join(DATA, p), 'utf8'))
const old = structure('dune:ecological_station'), t = structure('dune:ecological_station_deep')

// place coordinates of tools/gen_places.py = template + LOW; the minimum corner in x and z is the old one
const OLD = [-13, -3, -19], LOW = [-13, -17, -19]
const CX = 37, CZ = 3, R = 20, OC = 9, FEET = -15, GY = -2
const get = (x, y, z, f = t, low = LOW) => f.state(x - low[0], y - low[1], z - low[2])
const key = s => s ? s.Name + JSON.stringify(s.Properties || {}) : '-'
const air = s => !s || /^minecraft:(air|light)$/.test(s.Name)

// ---- the station is the old one, but for the doorway cut in the north wall of the laboratory
const door = (x, y, z) => (x == -5 || x == -4) && z == -14 && y >= 0 && y <= 2
function changed(plug) {
  const out = []
  for (let x = -13; x <= 13; x++) for (let y = -3; y <= 11; y++) for (let z = -14; z <= 15; z++) {
    const was = get(x, y, z, old, OLD), now = plug && plug(x, y, z) || get(x, y, z)
    if (key(was) != key(now) && !door(x, y, z)) out.push([x, y, z])
  }
  return out
}
assert(changed((x, y, z) => x == 0 && y == 0 && z == -10 ? { Name: 'minecraft:stone' } : null).length == 1, 'the comparison sees nothing')
assert.deepStrictEqual(changed(), [], 'the station was changed')
const places = f => f.entities.map(e => [e.pos[0], e.pos[1], e.pos[2], JSON.stringify(e.nbt.Tags)])
assert.deepStrictEqual(places(t), places(old).map(([x, y, z, tags]) => [x + OLD[0] - LOW[0], y + OLD[1] - LOW[1], z + OLD[2] - LOW[2], tags]), 'the marker moved')
assert(JSON.stringify(t.entities).includes('eco_station'), 'no eco_station marker')
for (const z of [-7, -4]) assert.strictEqual(key(get(6, 0, z)), key(get(6, 0, z, old, OLD)), 'a chest of the laboratory moved')

// ---- on foot from the laboratory to the hall
const DIRS = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }
const OPP = { north: 'south', south: 'north', east: 'west', west: 'east' }
function walk(plug) {
  const at = (x, y, z) => plug && plug(x, y, z) || get(x, y, z)
  const thin = n => /(_wall|_fence|_bars|_pane|lantern|chain|fluid_tank|chest)$/.test(n)
  const hits = (x, y, z, lo, hi) => {
    const s = at(x, y, z)
    if (air(s)) return false
    let a = y, b = y + 1
    if (/_slab$/.test(s.Name)) { if (s.Properties.type == 'bottom') b = y + .5; else if (s.Properties.type == 'top') a = y + .5 }
    return a < hi && b > lo
  }
  const floor = (x, y, z) => { const s = at(x, y, z); return !air(s) && !thin(s.Name) ? s : null }
  const height = (s, y, d) => /_slab$/.test(s.Name) && s.Properties.type == 'bottom' ? y + .5
    : /_stairs?$/.test(s.Name) && s.Properties.half != 'top' && d == OPP[s.Properties.facing] ? y + .5 : y + 1
  const room = (x, y, z, h) => { for (let c = Math.floor(h); c < h + 1.8; c++) if (c != y && hits(x, c, z, h, h + 1.8)) return false; return true }
  const seen = new Map(), todo = []
  const add = (x, y, z) => { const k = [x, y, z].join(); if (!seen.has(k)) { seen.set(k, [x, y, z]); todo.push([x, y, z]) } }
  add(0, -1, -7)                                             // the middle of the laboratory
  while (todo.length) {
    const [x, y, z] = todo.pop(), s = floor(x, y, z)
    for (const [d, [dx, dz]] of Object.entries(DIRS)) {
      const h = height(s, y, d)
      for (let ny = y - 1; ny <= y + 1; ny++) {
        const n = floor(x + dx, ny, z + dz)
        if (!n) continue
        const g = height(n, ny, OPP[d]), top = Math.max(h, g)
        if (Math.abs(g - h) <= .5 && room(x, y, z, top) && room(x + dx, ny, z + dz, top)) add(x + dx, ny, z + dz)
      }
    }
  }
  return [...seen.values()]
}
const hall = cells => cells.filter(([x, y, z]) => y == FEET - 1 && Math.hypot(x - CX, z - CZ) < R)
const way = walk()
assert(hall(walk((x, y, z) => door(x, y, z) ? { Name: 'minecraft:stone' } : null)).length == 0, 'the hall is reached with the doorway walled up')
assert(hall(way).length > 800, `only ${hall(way).length} cells of the hall floor are reached on foot`)
// no raw earth beside the way down: every cell round a walker is written in the template
const raw = plug => way.filter(([x, y, z]) => y < -3 && [1, 2].some(h => Object.values(DIRS).some(([dx, dz]) => { const p = [x + dx, y + h, z + dz]; return plug && plug(...p) || !get(...p) })))
assert(raw((x, y, z) => x == 3 && z == -14 && y == -6).length, 'a hole in the wall of the stair is not seen')
assert.deepStrictEqual(raw(), [], 'the way down runs along raw earth')
// the far side of the pillar, and beside the chest of the hall
const chests = []
for (let x = CX - R; x <= CX + R; x++) for (let z = CZ - R; z <= CZ + R; z++) { const s = get(x, FEET, z); if (s && s.Name == 'minecraft:chest') chests.push([x, z]) }
assert.strictEqual(chests.length, 1, 'the hall has one chest')
assert(way.some(([x, y, z]) => y == FEET - 1 && Math.abs(x - chests[0][0]) + Math.abs(z - chests[0][1]) == 1), 'the chest is out of reach')
assert(way.some(([x, y, z]) => x > CX + 10 && y == FEET - 1), 'no way round the pillar')

// ---- the oculus is glazed over its whole round (the rays pass under the glass), so nothing falls in
function holes(plug) {
  let n = 0
  for (let x = CX - OC; x <= CX + OC; x++) for (let z = CZ - OC; z <= CZ + OC; z++) if (Math.hypot(x - CX, z - CZ) <= OC) {
    const s = plug && plug(x, z) || get(x, GY, z)
    if (!s || s.Name != 'create:framed_glass') n++
  }
  return n
}
assert.strictEqual(holes((x, z) => x == CX && z == CZ ? { Name: 'minecraft:air' } : null), 1, 'a hole in the glass is not seen')
assert.strictEqual(holes(), 0, 'the oculus is open')
for (let k = 0; k < 8; k++) {
  const x = CX + Math.round(6 * Math.cos(k * Math.PI / 4)), z = CZ + Math.round(6 * Math.sin(k * Math.PI / 4))
  assert(!air(get(x, GY - 1, z)) || !air(get(x, GY - 2, z)), `ray ${k} is missing`)
}
// no loose sand or gravel over a void
for (let x = -13; x <= 59; x++) for (let y = -16; y <= 11; y++) for (let z = -19; z <= 25; z++) {
  const s = get(x, y, z)
  if (s && /:(red_)?sand$|:gravel$/.test(s.Name) && x > 13) assert(!air(get(x, y - 1, z)), `loose sand at ${[x, y, z]}`)
}

// ---- block light (no sky counted): every floor walked in the hall and the gallery has some
function dark(off) {
  const solid = s => !air(s) && !/(glass|_wall|_slab|_stairs?|lantern|bars|chain|_pane|fluid_tank|chest|_door|trapdoor|carpet)/.test(s.Name)
  const level = new Map(), queue = []
  const set = (x, y, z, l) => { const k = [x, y, z].join(); if ((level.get(k) || 0) < l) { level.set(k, l); queue.push([x, y, z, l]) } }
  for (let x = -13; x <= 59; x++) for (let y = -17; y <= 11; y++) for (let z = -19; z <= 25; z++) {
    const s = get(x, y, z)
    if (!s || off && off(s)) continue
    if (s.Name == 'minecraft:light') set(x, y, z, Number(s.Properties.level))
    else if (/lantern|shroomlight/.test(s.Name)) set(x, y, z, 15)
  }
  queue.sort((a, b) => b[3] - a[3])
  for (let i = 0; i < queue.length; i++) {
    const [x, y, z, l] = queue[i]
    for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]])
      if (l > 1 && !solid(get(x + dx, y + dy, z + dz))) set(x + dx, y + dy, z + dz, l - 1)
  }
  return way.filter(([x, y, z]) => (x > 13 || y < -1) && !level.get([x, y + 1, z].join()))
}
assert(dark(s => s.Name == 'minecraft:light').length > 200, 'the hall without its lamps is not found dark')
assert.deepStrictEqual(dark(), [], 'dark floor')

// ---- worldgen: the deeper template, sunk without a pit, on checked ground
const structureJson = read('worldgen/structure/ecological_station.json'), pool = read('worldgen/template_pool/ecological_station/start.json')
const { element } = pool.elements[0]
const layers = GY + 1 - LOW[1]          // the layers under the first one over the top ground block, as in the old template (y -2)
assert.strictEqual(element.location, 'dune:ecological_station_deep')
assert.strictEqual(element.element_type, 'dune_creatures:sunk_pool_element')
assert.strictEqual(element.ground_level_delta, layers, 'the station does not stand at the height of the ground')
assert.strictEqual(structureJson.start_height.absolute, 0)
assert.strictEqual(structureJson.terrain_adaptation, 'beard_box')
const foot = read('worldgen/structure_set/arrakis_sites.json').placement.ground.footprint
function hanging(f) {
  const out = []
  for (const s of read('worldgen/structure_set/arrakis_sites.json').structures) {
    const name = s.structure.split(':')[1]
    for (const { element } of read(`worldgen/template_pool/${name}/start.json`).elements) {
      const [w, , d] = structure(element.location).size
      if (f.x1 > 0 || f.z1 > 0 || f.x2 < w - 1 || f.z2 < d - 1 || f.width < w || f.depth < d) out.push(`${element.location} ${w} x ${d}`)
    }
  }
  return out
}
assert(foot, 'arrakis_sites has no footprint')
assert(hanging({ ...foot, x2: 60 }).length, 'a footprint too small is not seen')
assert.deepStrictEqual(hanging(foot), [], 'places hang past the ground checked')
assert(foot && read('worldgen/structure_set/arrakis_sites.json').placement.ground.max_rise < element.ground_level_delta, 'the ground may rise past the roof of the hall')
console.log(`ok   ray dome: ${hall(way).length} floor cells of the hall walked from the laboratory`)
