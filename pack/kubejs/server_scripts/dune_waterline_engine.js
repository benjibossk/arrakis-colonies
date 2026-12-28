// The water barrier, pure rules: no game object here (tools/test_waterline.js plays it).
// Water is death to the sandworm: a canal kept full all around a worksite turns it at the edge.
// The game is in dune_waterline.js, the steering of the worm in the mod (fr.dune.worms.water).
//
// The rule told to the player: from the gauge, walking over dry ground only, you must not be able to leave.
// "Dry" is a column whose highest block is not water: a bridge or a roof over the canal is a gap.

const WTL_HALF = 32          // the loop must hold in a square of 63 blocks around the gauge
const WTL_MIN = 25           // dry columns inside: less is a puddle with a hole, not a worksite
const WTL_SPAN = 4           // a gap wider than this on both sides is not pointed at
const WTL_PUMP_NEAR = 3, WTL_PUMP_DY = 4
const WTL_SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const WTL_ACROSS = [[1, 0], [0, 1], [1, 1], [1, -1]]

// wet(x, z): true water on top, false dry, null the chunk is not loaded (nothing is known).
// state: 'closed', 'open', 'nowater', 'small', 'onwater', 'unknown'
function wtlScan(cx, cz, wet) {
  const half = WTL_HALF - 1, side = half * 2 + 1, minX = cx - half, minZ = cz - half
  const seen = {}, known = {}
  const at = (x, z) => (z - minZ) * side + (x - minX)
  const ask = (x, z) => { const k = x + ',' + z; if (known[k] === undefined) known[k] = wet(x, z); return known[k] }
  const start = ask(cx, cz)
  if (start === null) return { state: 'unknown' }
  if (start === true) return { state: 'onwater' }
  const queue = [[cx, cz, -1]], wall = []
  seen[at(cx, cz)] = 1
  let out = -1, blind = 0
  for (let head = 0; head < queue.length; head++) {
    let c = queue[head]
    for (let s = 0; s < 4; s++) {
      let x = c[0] + WTL_SIDES[s][0], z = c[1] + WTL_SIDES[s][1]
      if (x < minX || x >= minX + side || z < minZ || z >= minZ + side) { if (out < 0) out = head; continue }
      let k = at(x, z)
      if (seen[k]) continue
      let w = ask(x, z)
      if (w === null) { blind++; continue }
      seen[k] = w ? 2 : 1
      if (w) wall.push([x, z])
      else queue.push([x, z, head])
    }
  }
  if (out >= 0) {
    if (!wall.length) return { state: 'nowater' }
    return { state: 'open', gap: wtlGap(queue, out, ask) }
  }
  // no way out over what was seen, but part of it was not seen: say so, never "closed"
  if (blind) return { state: 'unknown' }
  if (queue.length < WTL_MIN) return { state: 'small', inside: queue.length }
  // the protected ground: the inside and the canal itself
  const cells = queue.map(c => [c[0], c[1]]).concat(wall)
  const xs = cells.map(c => c[0]), zs = cells.map(c => c[1])
  const bx = Math.min.apply(null, xs), bz = Math.min.apply(null, zs)
  const w = Math.max.apply(null, xs) - bx + 1, l = Math.max.apply(null, zs) - bz + 1
  const mask = []
  for (let i = 0; i < w * l; i++) mask.push('0')
  cells.forEach(c => { mask[(c[1] - bz) * w + (c[0] - bx)] = '1' })
  return { state: 'closed', inside: queue.length, wall: wall, minX: bx, minZ: bz, w: w, l: l, mask: mask.join('') }
}

// Where the way out goes through the canal: the dry column of that way with water closest on two opposite sides
function wtlGap(queue, out, ask) {
  let best = null, span = 99
  // from the far end back to the gauge: at equal width the outermost one is kept
  for (let i = out; i >= 0; i = queue[i][2]) {
    let x = queue[i][0], z = queue[i][1]
    for (let a = 0; a < 4; a++) {
      let dx = WTL_ACROSS[a][0], dz = WTL_ACROSS[a][1], sum = 0, sides = 0
      for (let s = -1; s <= 1; s += 2) {
        for (let k = 1; k <= WTL_SPAN; k++) if (ask(x + dx * s * k, z + dz * s * k) === true) { sum += k; sides++; break }
      }
      if (sides == 2 && sum < span) { span = sum; best = { x: x, z: z } }
    }
  }
  return best
}

function wtlInside(res, x, z) {
  if (!res || res.state != 'closed') return false
  const i = Math.floor(x) - res.minX, j = Math.floor(z) - res.minZ
  return i >= 0 && j >= 0 && i < res.w && j < res.l && res.mask.charAt(j * res.w + i) == '1'
}

// Is the canal kept alive? pumps: {x, y, z, turning, piped} (piped: water or a pipe at both ends)
// 'ok' a turning pump on the canal, 'stopped' a pump is there but does not turn, 'nopump' none
// wall: [x, z, height of the water]
function wtlFed(wall, pumps) {
  let found = 'nopump'
  for (let i = 0; i < pumps.length; i++) {
    let p = pumps[i]
    if (!p.piped) continue
    if (!wall.some(c => Math.abs(c[0] - p.x) <= WTL_PUMP_NEAR && Math.abs(c[1] - p.z) <= WTL_PUMP_NEAR && Math.abs(c[2] - p.y) <= WTL_PUMP_DY)) continue
    if (p.turning) return 'ok'
    found = 'stopped'
  }
  return found
}
