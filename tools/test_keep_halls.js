// The halls upstairs of the Keep of Muad'Dib (tools/place_keep_halls.py): a player walks from the court to the throne and
// on to the council without a jump or a ladder, two blocks of head room, no floor of the way is in the dark, and the sun is in sight.
// node tools/test_keep_halls.js
const assert = require('assert'), structure = require('./structure_blocks')
const t = structure('dune:imperial_keep')
const marker = t.entities.find(e => JSON.stringify(e).includes('"imperial_keep"'))
assert(marker, 'no imperial_keep marker')
const O = [0, 6, -11].map((v, i) => Math.floor(marker.pos[i]) - v)          // template = keep coordinates + O
const DIRS = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }
const OPP = { north: 'south', south: 'north', east: 'west', west: 'east' }

function walk(plug) {
  const at = (x, y, z) => plug && plug(x, y, z) ? { Name: 'minecraft:stone' } : t.state(x + O[0], y + O[1], z + O[2])
  const pass = s => s && /^minecraft:(air|light|.*carpet|.*banner|.*button)$/.test(s.Name)
  const thin = n => /(_wall|_fence|_bars|_pane|lantern|chain|candle|pot|rod|campfire)$/.test(n)
  // does the block of the cell y take any of the heights (lo, hi)?
  const hits = (x, y, z, lo, hi) => {
    const s = at(x, y, z)
    if (pass(s)) return false
    let a = y, b = y + 1
    if (s && /_slab$/.test(s.Name)) { if (s.Properties.type == 'bottom') b = y + .5; else if (s.Properties.type == 'top') a = y + .5 }
    return a < hi && b > lo
  }
  // the block a man stands on, and its height at the side `d`
  const floor = (x, y, z) => { const s = at(x, y, z); return s && !pass(s) && !thin(s.Name) ? s : null }
  const height = (s, y, d) => /_slab$/.test(s.Name) && s.Properties.type == 'bottom' ? y + .5
    : /_stairs?$/.test(s.Name) && s.Properties.half != 'top' && d == OPP[s.Properties.facing] ? y + .5 : y + 1
  const room = (x, y, z, h) => { for (let c = Math.floor(h); c < h + 1.8; c++) if (c != y && hits(x, c, z, h, h + 1.8)) return false; return true }
  const seen = new Map(), todo = []
  const add = (x, y, z) => { const k = [x, y, z].join(); if (!seen.has(k)) { seen.set(k, [x, y, z]); todo.push([x, y, z]) } }
  add(0, 0, 12)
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
  return { cells: [...seen.values()], at }
}

const has = (w, f) => w.cells.some(([x, y, z]) => f(x, y, z))
const throne = (x, y, z) => y == 27 && Math.abs(x) <= 4 && z >= -29 && z <= -27
const council = (x, y, z) => x >= 23 && x <= 33 && z >= -17 && z <= -7 && (y == 18 || y == 19)
const all = walk()
assert(has(all, throne), 'the throne is not reached on foot')
assert(has(all, council), 'the council is not reached on foot')
// the proof that the check bites: a plugged corridor cuts both halls off, a plugged council door only the council
const noCorridor = walk((x, y, z) => z == -25 && x >= -22 && x <= -20 && y >= 23 && y <= 29)
assert(!has(noCorridor, throne) && !has(noCorridor, council), 'a plugged corridor goes unnoticed')
const noDoor = walk((x, y, z) => x == 17 && z >= -13 && z <= -11 && y >= 23 && y <= 28)
assert(has(noDoor, throne) && !has(noDoor, council), 'a plugged council door goes unnoticed')

// the halls are closed: from the air of the nave, no way leads to a cell the template leaves to the world, nor under
// open sky. Flood through everything a draught passes, within the boxes of the halls.
const boxes = [[-18, 23, -38, 18, 37, -7], [-23, 21, -46, -18, 31, -9], [-18, 21, -14, -15, 27, -10], [18, 18, -21, 37, 28, -3]]
const thinAir = s => !s || /(^minecraft:(air|light)$|_wall$|_bars$|_pane$|carpet|lantern|chain|pot|candle|fence|rod)/.test(s.Name)   // slabs and stairs close
function leak(hole) {
  const at = (x, y, z) => hole && hole(x, y, z) ? undefined : t.state(x + O[0], y + O[1], z + O[2])
  const roofed = (x, y, z) => { for (let c = y + 1; c + O[1] < t.size[1]; c++) if (!thinAir(at(x, c, z))) return true; return false }
  const seen = new Set(['0,30,-12']), todo = [[0, 30, -12]]
  while (todo.length) {
    const [x, y, z] = todo.pop()
    if (!at(x, y, z) || !roofed(x, y, z)) return [x, y, z]
    for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
      const n = [x + a, y + b, z + c], k = n.join()
      if (seen.has(k) || !thinAir(at(...n))) continue
      if (!boxes.some(q => n.every((v, i) => v >= q[i] && v <= q[i + 3]))) { if (!at(...n)) return n; continue }
      seen.add(k); todo.push(n)
    }
  }
  return null
}
assert.strictEqual(leak(), null, `the halls are open to the outside or the void at ${leak()}`)
// and the check bites: a shaft left to the world through the roof of the nave is seen
assert(leak((x, y, z) => x == 0 && z == -20 && y >= 37), 'a hole in the roof goes unnoticed')

// the sun behind the throne reads as a half sun from the door of the hall and from the foot of the stair: rays from eye
// height, through the real shapes, find its pale ring on both sides of the throne, curving in as it rises
function inside(s, u, v, w) {                         // is the point (u, v, w) of a cell in the stone of its block?
  if (!s || /(^minecraft:(air|light)$|_wall$|_bars$|_pane$|carpet|lantern|chain|candle)/.test(s.Name)) return false
  const p = s.Properties || {}
  if (/_slab$/.test(s.Name)) return p.type == 'double' || (p.type == 'top') == (v >= .5)
  if (!/_stairs$/.test(s.Name)) return true
  const [dx, dz] = DIRS[p.facing]
  return (p.half == 'top') == (v >= .5) || (dx ? (u - .5) * dx : (w - .5) * dz) >= 0
}
function sun(eye, plug) {
  const at = (x, y, z) => plug && plug(x, y, z) ? { Name: 'minecraft:stone' } : t.state(x + O[0], y + O[1], z + O[2])
  const ring = [], gold = []
  for (let tx = -15; tx <= 16; tx += .125) for (let ty = 28; ty < 37; ty += .125) {
    const d = [tx - eye[0], ty - eye[1], -34 - eye[2]], len = Math.hypot(...d)
    for (let l = 1; l < len + 3; l += .04) {
      const q = d.map((v, i) => eye[i] + v * l / len), c = q.map(Math.floor), s = at(...c)
      if (!inside(s, ...q.map((v, i) => v - c[i]))) continue
      if (/smooth_quartz/.test(s.Name)) ring.push(q)
      else if (s.Name == 'minecraft:yellow_concrete') gold.push(q)
      break
    }
  }
  const faults = []
  for (const [side, keep] of [['left', q => q[0] < .5], ['right', q => q[0] >= .5]]) {
    const r = ring.filter(keep), ys = r.map(q => q[1]), low = Math.min(...ys), high = Math.max(...ys)
    const out = a => a.reduce((n, q) => n + Math.abs(q[0] - .5), 0) / a.length
    if (!(high - low >= 4)) faults.push(`${side}: ring seen over ${(high - low).toFixed(1)} rows only`)
    else if (!(out(r.filter(q => q[1] < low + 1.5)) - out(r.filter(q => q[1] > high - 1.5)) >= 3)) faults.push(`${side}: ring does not curve in`)
    if (gold.filter(keep).length < 500) faults.push(`${side}: gold hidden (${gold.filter(keep).length} rays)`)
  }
  return faults
}
for (const eye of [[.5, 24.62, -7.3], [.5, 24.62, -15.5]]) {
  assert.deepStrictEqual(sun(eye), [], `the sun does not read from ${eye}`)
  // and the check bites: a beam hiding its crown, or a taller dais hiding its foot, is seen
  assert(sun(eye, (x, y, z) => y >= 32 && z == -30 && Math.abs(x) <= 14).length, 'a hidden crown goes unnoticed')
  assert(sun(eye, (x, y, z) => y <= 31 && z == -30 && Math.abs(x) <= 14).length, 'a hidden foot goes unnoticed')
}

// block light: full blocks stop it, everything else lets it through (slabs and stairs too, a little generous)
const light = new Map(), queue = Array.from({ length: 16 }, () => [])
const lets = s => s && /(^minecraft:(air|light)$|_slab$|_stairs?$|_wall$|_bars$|_pane$|glass|carpet|lantern|chain|pot|candle|fence|rod|froglight)/.test(s.Name)
const [W, H, D] = t.size
for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) {
  const s = t.state(x, y, z)
  if (!s) continue
  const n = /froglight|:lantern$/.test(s.Name) ? 15 : s.Name == 'minecraft:light' ? +s.Properties.level : 0
  if (n) { light.set([x, y, z].join(), n); queue[n].push([x, y, z]) }
}
for (let n = 15; n > 1; n--) for (const [x, y, z] of queue[n]) {
  if (light.get([x, y, z].join()) != n) continue
  for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const k = [x + a, y + b, z + c].join()
    if (lets(t.state(x + a, y + b, z + c)) && (light.get(k) || 0) < n - 1) { light.set(k, n - 1); queue[n - 1].push([x + a, y + b, z + c]) }
  }
}
const upstairs = all.cells.filter(([x, y, z]) => y >= 18 && z > -47 && x >= -22)
const lit = upstairs.map(([x, y, z]) => light.get([x + O[0], y + 1 + O[1], z + O[2]].join()) || 0)
const dark = upstairs.filter((c, i) => !lit[i])
assert.strictEqual(dark.length, 0, `dark floors: ${dark.slice(0, 8).join(' ; ')} (${dark.length})`)
console.log(`OK: halls closed, throne and council reached on foot, sun in sight, ${upstairs.length} floors upstairs, block light ${Math.min(...lit)} at least`)
