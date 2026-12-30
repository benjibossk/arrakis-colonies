// The three places of the Residency batch: the conservatory and the roof terrace of Arrakeen (tools/place_rsd.py), the
// Navigator's tank (tools/place_rsd_tank.py) and Dar-es-Balat (tools/gen_rsd.py), with the chamber step of p5_balat
// (dune_rsd.js). Everything is read from the files that ship.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const structure = require('./structure_blocks.js')
const ROOT = path.join(__dirname, '..'), KUBE = path.join(ROOT, 'server', 'kubejs'), DATA = path.join(KUBE, 'data', 'dune')
const text = p => fs.readFileSync(p, 'utf8').replace(/\r/g, '')
const json = p => JSON.parse(text(path.join(DATA, p)))

// ----- walking: feet in a cell, steps of one block, falls of three, ladders -----
const SOFT = /air$|:light$|carpet|torch|_door|button|pressure_plate|sign|banner|rail$|grass$|fern|flower|azalea$|bush|sapling|vine|ladder|structure_void|lever|water|candle$|chain$/
const LOW = /slab|stairs|snow$|bed$|chest|campfire|lectern|trapdoor|cauldron|composter/
function walker(s, ground) {
  const [X, , Z] = s.size
  const open = (x, y, z) => { const b = s.at(x, y, z); return !b || SOFT.test(b) }
  const is = (x, y, z, re) => re.test(s.at(x, y, z) || '')
  const stand = (x, y, z) => {
    const low = is(x, y, z, LOW) && !is(x, y, z, SOFT)
    if (!(open(x, y, z) || low) || !open(x, y + 1, z)) return false
    return low || is(x, y, z, /ladder|water/) || !open(x, y - 1, z) || y == ground && !s.at(x, ground - 1, z)
  }
  const seen = new Set(), q = []
  const add = (x, y, z) => { const k = [x, y, z].join(); if (!seen.has(k)) { seen.add(k); q.push([x, y, z]) } }
  for (let x = 0; x < X; x++) for (let z = 0; z < Z; z++) if (x == 0 || x == X - 1 || z == 0 || z == Z - 1)
    for (let y = ground; y <= ground + 2; y++) if (stand(x, y, z)) add(x, y, z)
  while (q.length) {
    const [x, y, z] = q.pop()
    const steps = [[x, y - 1, z]]
    for (const [i, k] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const j of [0, 1, -1, -2, -3]) steps.push([x + i, y + j, z + k])
    if (is(x, y, z, /ladder|water/)) steps.push([x, y + 1, z])
    for (const [a, b, c] of steps) {
      if (a < 0 || a >= X || c < 0 || c >= Z || b < 0 || !stand(a, b, c)) continue
      if (b > y && !open(x, y + 2, z)) continue
      if (b < y && (a != x || c != z)) { let clear = true; for (let h = b + 1; h <= y + 1; h++) clear = clear && open(a, h, c); if (!clear) continue }
      add(a, b, c)
    }
  }
  return { reached: (x, y, z) => seen.has([x, y, z].join()), open, stand }
}
const marker = (s, tag) => s.entities.filter(e => e.nbt.Tags.includes(tag)).map(e => e.blockPos)
const where = (s, re) => { const out = []; for (let x = 0; x < s.size[0]; x++) for (let y = 0; y < s.size[1]; y++) for (let z = 0; z < s.size[2]; z++) if (re.test(s.at(x, y, z) || '')) out.push([x, y, z]); return out }
const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]

// ----- Dar-es-Balat -----
const G = 13
function dar() {
  const s = structure('rsd_dar_es_balat'), w = walker(s, G)
  const jig = where(s, /jigsaw/)
  assert.strictEqual(jig.length, 1, 'one start jigsaw')
  const [cx, cy, cz] = jig[0]
  assert.strictEqual(cy, 0, 'the jigsaw is in the floor')
  const rel = (x, y, z) => s.at(cx + x, y, cz + z)
  // the shaft: a ladder from the room to the sand, its back full all the way, masonry round it over the ceiling
  for (let y = 1; y <= G; y++) {
    assert.strictEqual(rel(0, y, 6), 'minecraft:ladder', 'no ladder at height ' + y)
    assert.strictEqual(s.props(cx, y, cz + 6).facing, 'north', 'the ladder hangs on the wrong side at ' + y)
    assert(!w.open(cx, y, cz + 7) && (y == G || !/slab|stairs|wall|rod/.test(rel(0, y, 7))), 'the ladder has no full back at ' + y)
  }
  // no sand can flow in: under the sand, no open cell touches a cell the file leaves to the world
  for (let x = 0; x < s.size[0]; x++) for (let y = 1; y < G; y++) for (let z = 0; z < s.size[2]; z++) {
    if (!/minecraft:(air|ladder|light|soul_lantern)$/.test(s.at(x, y, z) || '')) continue
    for (const [i, j, k] of SIDES) assert(s.at(x + i, y + j, z + k), 'sand can flow in at ' + [x - cx, y, z - cz])
  }
  // lit everywhere: block light spreads from the lamps, and no cell to stand in is left under 8
  const LAMP = { 'minecraft:light': 12, 'minecraft:soul_lantern': 10, 'minecraft:pearlescent_froglight': 15 }
  const light = new Map(), q = []
  for (const p of where(s, /:light$|lantern|froglight/)) { light.set(p.join(), LAMP[s.at(...p)]); q.push(p) }
  for (let i = 0; i < q.length; i++) {
    const [x, y, z] = q[i], v = light.get(q[i].join()) - 1
    for (const [a, b, c] of SIDES) {
      const p = [x + a, y + b, z + c], n = s.at(...p)
      if (n && /air$|ladder|light$|glass|slab|stairs|button|wall|lectern|chest|lantern/.test(n) && !(light.get(p.join()) >= v)) { light.set(p.join(), v); q.push(p) }
    }
  }
  let cells = 0
  for (let x = 0; x < s.size[0]; x++) for (let y = 1; y < 6; y++) for (let z = 0; z < s.size[2]; z++) {
    if (!w.stand(x, y, z) || !s.at(x, y, z)) continue
    cells++
    assert(light.get([x, y, z].join()) >= 8, 'a dark corner at ' + [x - cx, y, z - cz])
  }
  assert(cells > 70, 'the room is too small: ' + cells)
  // walked from the sand: the room, the lectern and the chest, which opens
  const [leto] = marker(s, 'rsd_leto')
  assert(w.reached(...leto), 'the room cannot be walked to from the sand')
  const chests = where(s, /:chest$/)
  assert.strictEqual(chests.length, 1, 'one chest')
  const [hx, hy, hz] = chests[0]
  assert(w.open(hx, hy + 1, hz), 'the chest does not open')
  assert([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, k]) => w.reached(hx + i, hy, hz + k)), 'the chest is out of reach')
  assert(fs.existsSync(path.join(DATA, 'loot_table/chests/wpl_chamber.json')))
  assert.strictEqual(where(s, /lectern/).length, 1)
  assert(where(s, /sandstone_stairs|cut_sandstone_slab|button/).length >= 14, 'the wall of writings is bare')
  // the worldgen: the floor sunk under the sand, the point of the set on the room, the whole template checked for ground
  const st = json('worldgen/structure/rsd_dar_es_balat.json'), el = json('worldgen/template_pool/rsd_dar_es_balat/start.json').elements[0].element
  assert.strictEqual(el.ground_level_delta, G)
  assert.strictEqual(st.start_jigsaw_name, 'dune:rsd_heart')
  assert.deepStrictEqual(json('tags/worldgen/structure/rsd_dar_es_balat.json').values, ['dune:rsd_dar_es_balat'])
  assert(/^SOUGHT = .*'rsd_dar_es_balat'/m.test(text(path.join(__dirname, 'gen_structures.py'))), 'not in SOUGHT')
  const foot = json('worldgen/structure_set/rsd_dar_es_balat.json').placement.ground.footprint
  assert(foot.x1 <= -cx && foot.z1 <= -cz && foot.x2 >= s.size[0] - 1 - cx && foot.z2 >= s.size[2] - 1 - cz, 'the ground is not checked under the whole place')
}

// ----- Arrakeen: the city's own coordinates of place_rsd.py, the file is 45 further on x and z -----
function residency() {
  const s = structure('arrakeen'), w = walker(s, 1), at = (x, y, z) => s.at(x + 45, y, z + 45), reached = (x, y, z) => w.reached(x + 45, y, z + 45)
  assert(reached(15, 8, -10), 'the heir\'s chamber is out of reach')
  assert(reached(18, 14, -16), 'the stair is broken')
  assert(reached(16, 20, -12) && reached(15, 20, -5), 'the roof terrace cannot be walked to')
  const [g] = marker(s, 'rsd_gardener')
  assert(w.reached(...g), 'the gardener is walled in')
  // a parapet all round (the west side of the terrace is the keep)
  for (let z = -23; z <= -3; z++) assert(!w.open(64, 20, z + 45), 'no parapet at z ' + z)
  for (let x = 13; x <= 19; x++) for (const z of [-23, -3]) assert(!w.open(x + 45, 20, z + 45), 'no parapet at ' + [x, z])
  for (const z of [-16, -8]) {
    assert(at(14, 27, z + 1), 'a wind tower has no cap')
    assert(/trapdoor/.test(at(14, 23, z) || ''), 'a wind tower has no louvre')
  }
  // under the glazing never a bare stone: a lamp, or the open shaft up to a pane and the sky
  for (let x = 10; x <= 19; x++) for (let z = -25; z <= -19; z++) {
    assert(/glass|grate/.test(at(x, 13, z) || ''), 'the glazing is open at ' + [x, z])
    let y = 14
    while (y < 19 && /air$/.test(at(x, y, z) || '')) y++
    assert(/froglight/.test(at(x, y, z) || '') || y == 19 && /glass/.test(at(x, y, z)) && /air$/.test(at(x, 20, z) || ''), 'stone over the glazing at ' + [x, y, z])
  }
  // every plant stands on what it accepts, the leaves do not decay
  let plants = 0
  for (let x = 10; x <= 19; x++) for (let z = -25; z <= -19; z++) {
    const p = at(x, 8, z) || '', under = at(x, 7, z) || ''
    if (/dripleaf$|azalea$|moss_carpet/.test(p)) { plants++; assert(/moss_block$/.test(under), 'a plant on ' + under + ' at ' + [x, z]) }
    if (/_log$/.test(p)) { plants++; assert.strictEqual(under, 'dunemm:farmsand', 'a palm on ' + under) }
    for (let y = 8; y <= 12; y++) if (/leaves/.test(at(x, y, z) || '')) assert.strictEqual(s.props(x + 45, y, z + 45).persistent, 'true', 'leaves that decay')
  }
  assert(plants >= 20, 'only ' + plants + ' plants')
  assert(where(s, /:water$/).length >= 4)
}

// ----- the tank of the Navigator -----
function tank() {
  const s = structure('guild_house'), w = walker(s, 2)
  const glow = where(s, /ochre_froglight/).filter(p => p[1] === 2)       // the lit foot, three wide
  assert.strictEqual(glow.length, 3, 'the foot of the tank is not lit')
  // a cell the template leaves out keeps the ground of the site: a dune stood inside the lower hall
  let left = 0
  for (let x = -21; x <= 21; x++) for (let hz = -19; hz <= 22; hz++) for (let y = 1; y <= 11; y++) if (at0(s, x + 38, y + 1, hz + 23) == null) left++
  assert.strictEqual(left, 0, left + ' cells of the lower hall keep the ground of the site')
  const cx = glow.reduce((a, p) => a + p[0], 0) / 3, z = glow[0][2]
  assert(glow.every(p => p[2] === z && Math.abs(p[0] - cx) <= 1), 'the light is not under the tank')
  for (let y = 3; y <= 8; y++) {
    for (let i = -2; i <= 2; i++) {
      for (let k = -1; k <= 1; k++) assert(/air$|light$|structure_void$|^(undefined|null)$/.test(String(at0(s, cx + i, y, z + k))), 'something stands in the gas at ' + [i, y, k])
      assert(/framed_glass$/.test(at0(s, cx + i, y, z + 2)), 'no glass to the hall at ' + [i, y])
      assert(/blackstone$|_log$/.test(at0(s, cx + i, y, z - 2)), 'no dark back at ' + [i, y])
      for (let k = 3; k <= 5; k++) assert(/air$|light$|^(undefined|null)$/.test(String(at0(s, cx + i, y, z + k))), 'the window is hidden at ' + [i, y, k])
    }
    for (const i of [-3, 3]) for (let k = -1; k <= 1; k++) assert(/framed_glass$/.test(at0(s, cx + i, y, z + k)), 'no glass on the side at ' + [i, y, k])
  }
  assert.strictEqual(where(s, /orange_candle/).filter(p => Math.abs(p[0] - cx) === 3 && p[2] === z + 3).length, 2, 'no flames before the tank')
  for (const [i, k] of [[5, 0], [-5, 0], [0, 4], [0, -4]]) assert(w.reached(cx + i, 2, z + k), 'no way round the tank at ' + [i, k])
}
function at0(s, x, y, z) { const n = s.at(x, y, z); return n ? String(n).replace(/\[.*/, '') : n }

// ----- the chamber step -----
function chamber() {
  const n0 = text(path.join(KUBE, 'server_scripts', 'dune_story_n0.js'))
  const take = re => { const m = re.exec(n0); assert(m, 'gone from dune_story_n0.js: ' + re); return m[0] }
  const X = vm.createContext({ Math, Object, ItemEvents: { entityInteracted: () => 0 }, BlockEvents: { rightClicked: () => 0 }, TR: k => ({ color: () => k }) })
  let found = null, step = { place: 'p5_balat' }
  X.opsNow = () => step
  X.opsFind = (s, name) => name == 'rsd_dar_es_balat' ? found : null
  X.opsHigh = () => 76
  vm.runInContext([take(/^const M7_RODS.*$/m), take(/^const m7State.*$/m), take(/^function m7New[\s\S]*?^}/m), take(/^function m7Rod[\s\S]*?^}/m),
    text(path.join(KUBE, 'server_scripts', 'dune_rsd.js'))].join('\n'), X)
  const said = [], server = { tell: m => said.push(m) }, at = { x: 1600, z: -320, dim: 'minecraft:overworld' }, run = { step: 2 }
  assert.strictEqual(X.rsdBury(server, run, at), null, 'a world without the structure keeps the drawn point')
  found = { x: 1900, z: -320 }
  assert.strictEqual(X.rsdBury(server, run, at), null, 'a place drawn elsewhere is not the chamber')
  found = { x: 1600, z: -320 }
  const st = X.rsdBury(server, run, at)
  assert(st && st.deep && String(st.hid) == '1600,-320' && said.length == 1)
  // the sand lies at 76: the floor of the room is 13 under it
  assert.strictEqual(X.rsdRod(server, run, st, { x: 1600, y: 76, z: -320 }), 'under', 'a rod on the curb is taken')
  assert.strictEqual(st.left, 6, 'a rod over the room is counted')
  assert(!st.found)
  assert.strictEqual(X.rsdRod(server, run, st, { x: 1650, y: 76, z: -320 }), 'heard')
  assert.strictEqual(X.rsdRod(server, run, st, { x: 1604, y: 64, z: -321 }), 'found', 'a rod in the room is not taken')
  step = { place: 'elsewhere' }
  assert.strictEqual(X.rsdBury(server, run, at), null)
  const acts = text(path.join(KUBE, 'server_scripts', 'dune_ops_acts4.js'))
  assert(acts.includes('rsdBury(s, run, at) || m7Bury(') && acts.includes('rsdRod(s, run, st, b)'), 'the hooks are gone')
  assert(/p5_balat: \{[^}]*find: 'rsd_dar_es_balat'/.test(text(path.join(KUBE, 'server_scripts', 'dune_story_p2.js'))), 'p5_balat does not look for the chamber')
  assert(text(path.join(KUBE, 'server_scripts', 'dune_camps.js')).includes('rsdStaff(s, at)'), 'nobody calls the gardener')
}

const failed = []
for (const part of [dar, residency, tank, chamber]) {
  try { part() } catch (e) { failed.push(part.name + ': ' + e.message.split('\n')[0]) }
}
failed.forEach(f => console.log('FAIL', f))
console.log(failed.length ? failed.length + ' part(s) failed' : 'ok   Dar-es-Balat, the Residency, the tank and the chamber step')
process.exit(failed.length ? 1 : 0)
