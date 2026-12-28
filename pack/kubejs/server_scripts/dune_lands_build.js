// priority: -1
// What some lands stand in the sand: the quarter of Arrakeen, the fort and the pad of Carthag, the basin of Sietch Tabr,
// the ice house of the Polar Cap. A land says what it builds with its `build(op)` hook, a list of pieces; this file sets them down, a few
// blocks each tick. A piece: { id, x, z, foot: [[dx, dz]], cells: [[dx, dy, dz, block]], on, when(op), until(op) }.
// Its floor (dy 0) is the highest ground under its foot: nothing is dug, the gap below is filled. Only free places are
// used, every block set goes into op.blocks (so it leaves with the operation), and a piece that would stand on a base,
// a claim or something made by hand is not built. Saved in op.site.lay, so that a restart goes on where it stopped.
const LNDB_PER_TICK = 120, LNDB_DEEP = 14
const LNDB_BLOCKS = ['minecraft:sandstone', 'minecraft:cut_sandstone', 'minecraft:smooth_sandstone', 'minecraft:smooth_sandstone_slab',
  'minecraft:dark_oak_door', 'minecraft:polished_blackstone_bricks', 'minecraft:cracked_polished_blackstone_bricks', 'minecraft:polished_deepslate',
  'minecraft:lightning_rod', 'minecraft:terracotta', 'minecraft:brown_terracotta', 'minecraft:yellow_terracotta', 'minecraft:water_cauldron', 'minecraft:cauldron']
OUTPOST_BLOCKS.push.apply(OUTPOST_BLOCKS, LNDB_BLOCKS.filter(b => OUTPOST_BLOCKS.indexOf(b) < 0))
// What no desert makes by itself
const LNDB_MADE = /planks|bricks|wool|glass|door|fence|slab|stairs|concrete|torch|chest|barrel|crafting|furnace|banner|carpet|cobble|polished|cut_|smooth_(?!basalt)|chiseled|_wall$|minecolonies|domum|structurize|create:/
const lndbMem = { busy: false }

const lndbSquare = half => {
  const out = []
  for (let a = -half; a <= half; a++) for (let b = -half; b <= half; b++) out.push([a, b])
  return out
}
// A piece from its foot: the fill under the floor first, then what the land adds, from the ground up
function lndbPiece(id, x, z, foot, cells, more) {
  const all = []
  foot.forEach(q => { for (let k = 1; k <= LNDB_DEEP; k++) all.push([q[0], -k, q[1], 'minecraft:sandstone']) })
  cells.slice().sort((a, b) => a[1] - b[1]).forEach(c => all.push(c))
  return Object.assign({ id: id, x: Math.floor(x), z: Math.floor(z), foot: foot, cells: all }, more || {})
}
// Steps of one block going out and down from an edge; from: the last column of the floor on that side
function lndbSteps(cells, from, out, block) {
  for (let k = 1; k <= LNDB_DEEP; k++) {
    let x = from[0] + out[0] * k, z = from[1] + out[1] * k
    cells.push([x, -k, z, block])
    cells.push([x, -k - 1, z, 'minecraft:sandstone'])
  }
}

// ---------- the ground ----------
function lndbHeld(s, x, z) {
  if (typeof sgeHolds == 'function' && sgeHolds(s, x, z, 8)) return true
  if (typeof IMM_SAFE_RADIUS != 'undefined') {
    let o = duneOrigin(s)
    if (Math.abs(x - o.x) < IMM_SAFE_RADIUS && Math.abs(z - o.z) < IMM_SAFE_RADIUS) return true
  }
  if (typeof landNear == 'function' && landNear(s, x, z, LAND_CALM)) return true
  let level = frontLevel(s)
  if (typeof ImmColonies != 'undefined' && ImmColonies.getInstance().getColonyByPosFromWorld(level, new FrontPos(x, 64, z)) != null) return true
  if (typeof ImmClaims != 'undefined') {
    let claims = ImmClaims.api()
    if (claims.isManagerLoaded() && claims.getManager().getChunk(new ImmChunkPos(level, new FrontPos(x, 64, z))) != null) return true
  }
  return false
}
// The floor of a piece and whether it may stand here. null: not all of it is loaded yet
function lndbGround(s, piece) {
  let level = frontLevel(s)
  let low = 999, high = -999, made = false
  const xs = piece.foot.map(q => piece.x + q[0]), zs = piece.foot.map(q => piece.z + q[1])
  const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), z0 = Math.min.apply(null, zs), z1 = Math.max.apply(null, zs)
  if (!fieldLoaded(s, x0 - 12, z0 - 12) || !fieldLoaded(s, x1 + 12, z1 + 12) || !fieldLoaded(s, x0 - 12, z1 + 12) || !fieldLoaded(s, x1 + 12, z0 - 12)) return null
  piece.foot.forEach(q => {
    let x = piece.x + q[0], z = piece.z + q[1], y = frontHigh(level, x, z)
    if (y < low) low = y
    if (y > high) high = y
    if (LNDB_MADE.test(String(level.getBlock(x, y - 1, z).id))) made = true
  })
  const held = [[x0, z0], [x1, z1], [x0, z1], [x1, z0], [piece.x, piece.z]].some(q => lndbHeld(s, q[0], q[1]))
  return { f: high, no: made || held || high - low > LNDB_DEEP }
}

// The pieces a land cannot do without (main: true) can all stand on this ground. null: not all of it is loaded yet
function lndbFits(s, op, site) {
  let fits = true
  landsHook(op).build(Object.assign({}, op, { site: site })).forEach(piece => {
    if (!piece.main || !fits) return
    let ground = lndbGround(s, piece)
    fits = ground ? !ground.no : null
  })
  return fits
}

// ---------- setting down ----------
const lndbWanted = (piece, op) => (!piece.when || piece.when(op)) && !(piece.until && piece.until(op))
// A piece that has had its day (the gate of the fort): taken down at once, and not set up again
function lndbRaze(s, op, id) {
  let level = frontLevel(s)
  op.blocks = op.blocks.filter(b => {
    if (b[3] != id || !level.isLoaded(new FrontPos(b[0], b[1], b[2]))) return true
    if (OUTPOST_BLOCKS.indexOf(String(level.getBlock(b[0], b[1], b[2]).id)) >= 0) frontRun(s, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air`)
    return false
  })
  op.site.lay[id] = { no: true }
  landsPut(s)
}
// Nobody is walled in alive: a block above a floor, where a player's feet or head are, waits until they have moved
const lndbAt = (s, x, y, z) => joueurs(s).filter(p => String(p.level.dimension) == FRONT_DIM &&
  Math.abs(p.x - x - 0.5) < 0.8 && Math.abs(p.z - z - 0.5) < 0.8 && (y == Math.floor(p.y) || y == Math.floor(p.y) + 1))
// Nor buried: whoever stands where a floor, its fill or a step goes is lifted to the first free place above it
function lndbLift(s, x, y, z) {
  let level = frontLevel(s), free = h => level.getBlock(x, h, z).blockState.canBeReplaced()
  lndbAt(s, x, y, z).forEach(p => {
    let h = y + 1
    while (h < y + LNDB_DEEP + 12 && !(free(h) && free(h + 1))) h++
    p.teleportTo(x + 0.5, h, z + 0.5)
  })
}
// Sets up to `room` cells of a piece; returns how many it went through
function lndbSet(s, op, piece, at, room) {
  let level = frontLevel(s)
  let done = 0
  while (done < room && at.n < piece.cells.length) {
    let c = piece.cells[at.n], x = piece.x + c[0], y = at.f + c[1], z = piece.z + c[2]
    if (!level.isLoaded(new FrontPos(x, y, z))) break
    let was = level.getBlock(x, y, z), id = String(was.id)
    if (was.blockState.canBeReplaced() && id != 'minecraft:water' && id != 'minecraft:lava') {
      if (c[1] > 0 && lndbAt(s, x, y, z).length) break
      if (c[1] <= 0) lndbLift(s, x, y, z)
      frontRun(s, `setblock ${x} ${y} ${z} ${c[3]}`)
      if (String(level.getBlock(x, y, z).id) == c[3].split(/[\[{]/)[0]) op.blocks.push(c[3].indexOf('half=lower') < 0 ? [x, y, z, piece.id] : [x, y, z, piece.id, 1])
    }
    at.n++
    done++
  }
  return done
}
// Once a second while players are near (landsRaise): take down what is over, and see whether something is left to set up
function lndbRaise(s, op) {
  if (!op.site.lay) op.site.lay = {}
  landsHook(op).build(op).forEach(piece => {
    let at = op.site.lay[piece.id]
    if (at && !at.no && piece.until && piece.until(op)) lndbRaze(s, op, piece.id)
    else if (lndbWanted(piece, op) && !(at && (at.no || at.n >= piece.cells.length))) lndbMem.busy = true
  })
}
// One tick of the builder
function lndbTick(s) {
  if (!lndbMem.busy) return
  let room = LNDB_PER_TICK, left = false, changed = false
  landsOps(s).forEach(op => {
    if (!op.site || !op.site.firm || !op.site.lay || !landsHook(op).build) return
    landsHook(op).build(op).forEach(piece => {
      if (room <= 0) { left = true; return }
      if (!lndbWanted(piece, op)) return
      let at = op.site.lay[piece.id]
      if (!at) {
        if (piece.on) {
          let base = op.site.lay[piece.on]
          if (!base) return
          at = base.no ? { no: true } : { f: base.f, n: 0 }
        } else {
          let ground = lndbGround(s, piece)
          if (!ground) return
          at = ground.no ? { no: true } : { f: ground.f, n: 0 }
        }
        op.site.lay[piece.id] = at
        changed = true
        room -= 10
      }
      if (at.no || at.n >= piece.cells.length) return
      let done = lndbSet(s, op, piece, at, room)
      room -= done
      if (done) changed = true
      // waiting for a chunk or for a player to move: the next second asks again (lndbRaise)
      if (at.n < piece.cells.length && room <= 0) left = true
    })
  })
  lndbMem.busy = left
  if (changed) landsPut(s)
}
ServerEvents.tick(e => lndbTick(e.server))
// The water of the basin is not a free spring, and its tubs are not to be emptied
Array.from(['minecraft:water_cauldron', 'minecraft:cauldron']).forEach(id => BlockEvents.rightClicked(id, e => {
  if (e.server && landsBlock(e.server, e.block)) e.cancel()
}))
