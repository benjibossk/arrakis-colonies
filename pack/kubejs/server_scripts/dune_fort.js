// Forts drawn by players: the game side. The rules (cells, squads, search, reasons) are in dune_fort_engine.js.
// A flat piece of ground far from every town and claim is measured, a floor is laid above it, never into it: all our blocks stand
// where there was air, so taking them away gives the ground back as it was. What stands where is worked out from the drawing
// (frtBlockAt), nothing else is remembered: a restart in the middle finds the same blocks.
// The squads are played on the cells by the engine; the soldiers are led to the cell where the engine says they are.
// Phases of a fort: lay (it is built), draw, cross (its builder walks it), ready, raid (a squad), siege (players), then again.

const FRT_SESSION = 'frt' + Math.floor(Math.random() * 1e9)
const FRT_AIR = ['minecraft:air', 'minecraft:cave_air']
const FRT_NATURAL = /(sand|sandstone|stone|terracotta|gravel|dirt|rock|salt|clay|calcite|packed_mud|dripstone_block)$/, FRT_BUILT = /(smooth|cut|chiseled|polished|cobble)/
const FRT_FALL = 3              // a stair this high above the ground beside it gets a rail
const FRT_PANS = 'minecraft:smooth_quartz'   // the salt pans; also the hull of a frigate, which is hollow under its skin
// salt pans with four solid blocks under them: ground, though smooth
const frtPanned = (s, dim, x, y, z) => [2, 3, 4, 5].every(d => FRT_AIR.indexOf(opsBlockId(s, dim, x, y - d, z)) < 0)
// what the square is made of. The ridges of dried salt that cover the pans are slabs lying on calcite, sometimes one
// ridge over another (salt_crust, tools/gen_scenery.py): they count as calcite, a slab over anything else stays a slab
const FRT_CRUST = 'minecraft:smooth_quartz_slab', FRT_CRUSTS = 6 // blocks looked through
const frtSoil = (s, dim, x, y, z) => {
  let top = opsBlockId(s, dim, x, y - 1, z), bed = top, down = 1
  if (top != FRT_CRUST) return top
  while (down < FRT_CRUSTS && (bed == FRT_CRUST || bed == FRT_PANS)) bed = opsBlockId(s, dim, x, y - ++down, z)
  return bed == 'minecraft:calcite' ? bed : top
}
const FRT_PLANTS = /(dead_bush|short_grass|tall_grass|fern|sapling)$/   // may stay under a floor: a fort only fills air
const FRT_LOOSE = /(sand|gravel)$/   // what caves in when it lies on a void
const FRT_SLICE = 120           // blocks put or taken back in a second
const FRT_CLEAR = 110           // blocks between a fort and the heart of a colony
const FRT_GROUNDS = 4           // forts standing at the same time on the server
const FRT_NEAR = 48             // a player this near the middle is at the fort
const FRT_GONE = 100            // its owner farther than this is away
const FRT_AWAY = 600            // seconds away before the ground is given back; the drawing is kept
const FRT_MUSTER = 10           // seconds for others to join an attack
const FRT_DEEP = 14             // blocks between the lowest and the highest square of a ground: Arrakis is never flat (8 to 14 is what a walk finds)
const FRT_STEPS = 18            // steps down to the ground at most
const FRT_BLOCKS = {
  floor: ['minecraft:cut_sandstone', 'minecraft:smooth_sandstone'], rail: 'minecraft:sandstone_wall', base: 'minecraft:sandstone', rim: 'minecraft:smooth_sandstone', bars: 'minecraft:iron_bars',
  wall: 'minecraft:mud_bricks', rampart: 'minecraft:polished_blackstone_bricks', plate: 'minecraft:light_weighted_pressure_plate', sand: 'minecraft:brown_carpet',
  eye: 'minecraft:chiseled_sandstone', lamp: 'minecraft:ochre_froglight', gate: 'minecraft:gray_carpet', rock: 'minecraft:terracotta', water: 'minecraft:light_blue_carpet', door: 'minecraft:orange_carpet'
}
// walks: { fort: { player: walker } }. raids: { fort: squad }. shut: { fort: { cell: [shut until, free again] } }. lay: blocks still to put. study: tries still to work out
const frtMem = { st: null, last: 0, clicks: {}, walks: {}, raids: {}, sieges: {}, shut: {}, lay: {}, study: {}, marks: {}, failed: {}, summoning: false }

function frtLoad(s) {
  if (frtMem.st) return frtMem.st
  let st = null, raw = s.persistentData.getString('dune_fort')
  try { st = raw ? JSON.parse(raw) : null } catch (err) { console.error('[dune] forts not read: ' + err) }
  frtMem.st = Object.assign({ runs: [], done: {}, owed: {}, trash: [], history: [], forts: [], drafts: {}, num: 0 }, st || {})
  return frtMem.st
}
function frtSave(s, st) { s.persistentData.putString('dune_fort', JSON.stringify(st)) }
const frtId = p => String(p.uuid)
const frtRunOf = (st, p) => st.runs.find(run => run.owner == frtId(p)) || null
const frtSize = run => FRT_PLANS[run.plan].n * 2 + 2
const frtMid = run => ({ dim: run.dim, x: run.x + FRT_PLANS[run.plan].n + 1, z: run.z + FRT_PLANS[run.plan].n + 1 })
const frtGap = (p, run) => Math.hypot(p.x - frtMid(run).x, p.z - frtMid(run).z)
const frtAt = (p, run, far) => p.isAlive() && !p.isSpectator() && String(p.level.dimension) == run.dim && frtGap(p, run) <= far
const frtHere = (s, run) => joueurs(s).filter(q => frtAt(q, run, FRT_NEAR))
const frtOwner = (s, run) => joueurs(s).find(q => frtId(q) == run.owner) || null
const frtSay = (s, run, text) => {
  let own = frtOwner(s, run), list = frtHere(s, run)
  if (own && !list.some(q => frtId(q) == run.owner)) list.push(own)
  list.forEach(q => q.tell(text))
}
const frtPlan = id => TR('frt.p.' + id)
const frtMethod = id => TR('frt.m.' + id)
const frtShort = (p, text) => p.setStatusMessage(text)

// ---------- the ground, and what stands on it ----------
// where a cell is: its middle, on the floor
const frtSpot = (run, i) => ({ x: run.x + 2 + 2 * (i % FRT_PLANS[run.plan].n), y: run.y + 1, z: run.z + 2 + 2 * Math.floor(i / FRT_PLANS[run.plan].n) })
// the cell of a block, or -1 on the rim and outside
function frtCellAt(run, x, z) {
  let n = FRT_PLANS[run.plan].n, c = Math.floor((Math.floor(x) - run.x - 1) / 2), r = Math.floor((Math.floor(z) - run.z - 1) / 2)
  return c < 0 || r < 0 || c >= n || r >= n ? -1 : r * n + c
}
// the ways in: the cell, and the side of the rim it opens (all are on the north or the south row)
const frtDoors = run => frtFind(run.grid, 'E').map(i => ({ i: i, c: i % FRT_PLANS[run.plan].n, dz: i < FRT_PLANS[run.plan].n ? -1 : 1 }))
// what we have put at this place, or null. The gates: either way
function frtBlockAt(run, x, y, z) {
  let size = frtSize(run), dx = x - run.x, dz = z - run.z
  if (dx < 0 || dz < 0 || dx >= size || dz >= size) {
    let step = run.steps.find(a => a[0] == x && a[1] == z)
    return step && y >= step[2] && y <= step[3] ? (y == step[3] ? (step[4] ? FRT_BLOCKS.rail : FRT_BLOCKS.rim) : FRT_BLOCKS.base) : null
  }
  let up = y - run.y
  if (up < 0) {
    // the foot: a layer under the floor, and walls down to the ground all around. Nothing inside: on a slope it would be thousands of blocks
    if (y < run.low[dz * size + dx]) return null
    return up == -1 || dx == 0 || dz == 0 || dx == size - 1 || dz == size - 1 ? FRT_BLOCKS.base : null
  }
  let i = frtCellAt(run, x, z)
  if (i < 0) {
    if (up == 0) return FRT_BLOCKS.rim
    if (up > 3 || frtDoors(run).some(d => (d.dz < 0 ? dz == 0 : dz == size - 1) && (dx == 1 + 2 * d.c || dx == 2 + 2 * d.c))) return null
    return up == 1 ? FRT_BLOCKS.rim : FRT_BLOCKS.bars
  }
  if (up == 0) return FRT_BLOCKS.floor[(i % FRT_PLANS[run.plan].n + Math.floor(i / FRT_PLANS[run.plan].n)) % 2]
  return frtCellBlock(run.grid.charAt(i), up)
}
function frtCellBlock(ch, up) {
  if (ch == 'W') return up <= 3 ? FRT_BLOCKS.wall : null
  if (ch == 'R') return up <= 4 ? FRT_BLOCKS.rampart : null
  if (ch == '#') return up <= 3 ? FRT_BLOCKS.rock : null
  if (ch == 'e') return up <= 2 ? FRT_BLOCKS.eye : up == 3 ? FRT_BLOCKS.lamp : null
  if (ch == 'g' && (up == 2 || up == 3)) return FRT_BLOCKS.bars
  if (up != 1) return null
  return { p: FRT_BLOCKS.plate, s: FRT_BLOCKS.sand, g: FRT_BLOCKS.gate, H: FRT_BLOCKS.water, E: FRT_BLOCKS.door }[ch] || null
}
// every place of a fort, from the ground up; the gates open
function frtAll(run) {
  let size = frtSize(run), out = [], top = run.y + 4
  run.steps.forEach(a => { for (let y = a[2]; y <= a[3]; y++) out.push([a[0], y, a[1]]) })
  for (let y = run.y - FRT_DEEP; y <= top; y++) for (let dz = 0; dz < size; dz++) for (let dx = 0; dx < size; dx++) {
    if (frtBlockAt(run, run.x + dx, y, run.z + dz)) out.push([run.x + dx, y, run.z + dz])
  }
  return out
}
function frtReady(s, run) {
  let size = frtSize(run) - 1 + FRT_STEPS
  return [[-FRT_STEPS, -FRT_STEPS], [size, -FRT_STEPS], [-FRT_STEPS, size], [size, size], [frtSize(run) / 2, frtSize(run) / 2]].every(o => opsLoaded(s, { dim: run.dim, x: run.x + o[0], z: run.z + o[1] }))
}
function frtSet(s, run, x, y, z) {
  let id = frtBlockAt(run, x, y, z)
  if (id && FRT_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) >= 0) opsCmd(s, run.dim, `setblock ${x} ${y} ${z} ${id} keep`)
}
// only what is ours goes: something else in its place is not touched
function frtUnset(s, run, x, y, z) {
  let id = frtBlockAt(run, x, y, z)
  if (id && opsBlockId(s, run.dim, x, y, z) == id) opsCmd(s, run.dim, `setblock ${x} ${y} ${z} minecraft:air`)
}
function frtCellPlaces(run, i) {
  let at = frtSpot(run, i), out = []
  for (let up = 1; up <= 4; up++) [[-1, -1], [0, -1], [-1, 0], [0, 0]].forEach(o => out.push([at.x + o[0], run.y + up, at.z + o[1]]))
  return out
}
// the drawing changes: the cells which differ are taken away, then put again
function frtRedraw(s, run, grid) {
  let cells = []
  for (let i = 0; i < grid.length; i++) if (grid.charAt(i) != run.grid.charAt(i)) cells.push(i)
  cells.forEach(i => frtCellPlaces(run, i).reverse().forEach(a => frtUnset(s, run, a[0], a[1], a[2])))
  run.grid = grid
  cells.forEach(i => { if (grid.charAt(i) == 'g') frtGateBars(s, run, i, false); frtCellPlaces(run, i).forEach(a => { if (grid.charAt(i) != 'g' || a[1] == run.y + 1) frtSet(s, run, a[0], a[1], a[2]) }) })
}
function frtGateBars(s, run, i, shut) {
  frtCellPlaces(run, i).forEach(a => {
    if (a[1] != run.y + 2 && a[1] != run.y + 3) return
    if (shut) frtSet(s, run, a[0], a[1], a[2])
    else frtUnset(s, run, a[0], a[1], a[2])
  })
}
const frtOpenGates = (s, run) => {
  // nobody is near any more: they open with the ground (frtSecond)
  if (!frtReady(s, run)) { run.bars = 1; frtMem.shut[run.num] = {}; return }
  frtFind(run.grid, 'g').forEach(i => frtGateBars(s, run, i, false))
  frtMem.shut[run.num] = {}
}
const frtBody = (s, run, i) => {
  let at = frtSpot(run, i)
  const in2 = q => Math.abs(q.x - at.x) < 1.4 && Math.abs(q.z - at.z) < 1.4 && q.y > run.y - 1 && q.y < run.y + 5
  return joueurs(s).some(q => String(q.level.dimension) == run.dim && in2(q)) || opsSoldiers(s, run.dim, 'frtr' + run.num).some(in2)
}
// a ground: flat, natural, nothing on it, no town, no claim, no other fort
function frtTowns(s, dim) {
  let towns = []
  ImmColonies.getInstance().getColonies(s.getLevel(dim)).forEach(c => { towns.push([c.getCenter().getX(), c.getCenter().getZ()]) })   // dune_immersion.js
  return towns
}
function frtFree(s, st, dim, x, z, towns) {
  if (dim == 'dune:arrakis' && typeof sgeHolds == 'function' && sgeHolds(s, x, z, 100)) return false
  if (towns.some(c => Math.hypot(c[0] - x, c[1] - z) < FRT_CLEAR)) return false
  if (st.runs.concat(st.trash).some(run => run.dim == dim && Math.hypot(frtMid(run).x - x, frtMid(run).z - z) < 70)) return false
  let claims = ImmClaims.api()   // dune_immersion.js
  return !claims.isManagerLoaded() || claims.getManager().getChunk(new ImmChunkPos(s.getLevel(dim), new FrontPos(x, 64, z))) == null
}
// loose ground over a void: it can give way under whoever walks there. y: the first free block
function frtHollow(s, dim, x, y, z) {
  for (let d = 1; d <= 6; d++) {
    let id = opsBlockId(s, dim, x, y - d, z)
    if (FRT_AIR.indexOf(id) >= 0) return d > 1
    if (!FRT_LOOSE.test(id)) return false
  }
  return false
}
// low walls along the two sides of the stairs, wherever a fall would hurt: written with the steps, so they leave with them
function frtRails(s, run, plain) {
  let taken = {}, rails = []
  run.steps.forEach(a => { taken[a[0] + ',' + a[1]] = true })
  run.steps.forEach(a => {
    ;[a[0] - 1, a[0] + 1].forEach(x => {
      let key = x + ',' + a[1]
      if (taken[key]) return
      let y = opsHigh(s, run, x, a[1])
      if (a[3] + 1 - y < FRT_FALL || !plain(x, a[1], y) || frtHollow(s, run.dim, x, y, a[1])) return
      taken[key] = true
      rails.push([x, a[1], y, a[3] + 1, 1])
    })
  })
  run.steps = run.steps.concat(rails)
}
// from each way in, on foot and one block at a time, there and back: away from the fort, not into a hole or against a wall of rock
function frtPaths(s, run) {
  let size = frtSize(run), last = FRT_STEPS - 1, feet = {}
  // a rail is not a way
  run.steps.forEach(a => { feet[a[0] + ',' + a[1]] = a[4] ? 9999 : a[3] + 1 })
  const tall = (x, z) => {
    let key = x + ',' + z
    if (feet[key] === undefined) {
      let y = opsHigh(s, run, x, z)
      feet[key] = frtHollow(s, run.dim, x, y, z) ? 9999 : y
    }
    return feet[key]
  }
  return frtDoors(run).every(d => {
    let x0 = run.x + 1 + 2 * d.c, z0 = d.dz < 0 ? run.z : run.z + size - 1, todo = [[x0, z0, run.y + 1], [x0 + 1, z0, run.y + 1]], seen = {}
    while (todo.length) {
      let at = todo.pop(), dx = at[0] - run.x, dz = at[1] - run.z
      if (Math.max(-dx, -dz, dx - size + 1, dz - size + 1) >= last) return true
      // the way straight out is tried first: it is the last one put on the list
      ;[[0, -d.dz], [1, 0], [-1, 0], [0, d.dz]].forEach(o => {
        let x = at[0] + o[0], z = at[1] + o[1], key = x + ',' + z
        if (seen[key] || (x >= run.x && z >= run.z && x < run.x + size && z < run.z + size)) return
        let y = tall(x, z)
        if (Math.abs(y - at[2]) > 1) return
        seen[key] = true
        todo.push([x, z, y])
      })
    }
    return false
  })
}
function frtMeasure(s, st, dim, plan, x0, z0, towns, sand) {
  let run = { plan: plan, grid: frtBlank(plan), dim: dim, x: x0, z: z0, y: 0, low: [], steps: [] }, size = frtSize(run), max = -999, min = 999
  if (!frtReady(s, run)) return null
  for (let dx = -8; dx <= size + 8; dx += 8) for (let dz = -8; dz <= size + 8; dz += 8) if (!frtFree(s, st, dim, x0 + dx, z0 + dz, towns)) return null
  const high = (x, z) => {
    let y = opsHigh(s, run, x, z)
    max = Math.max(max, y)
    min = Math.min(min, y)
    return y
  }
  const clear = (x, y, z) => FRT_AIR.indexOf(opsBlockId(s, dim, x, y, z)) >= 0
  const ground = (x, z, y) => {
    let id = frtSoil(s, dim, x, y, z)
    if (id == FRT_PANS) return frtPanned(s, dim, x, y, z)
    return FRT_NATURAL.test(id) && !FRT_BUILT.test(id) && (sand || !/sand$/.test(id))
  }
  const plain = (x, z, y) => ground(x, z, y) && [y, y + 1, y + 2].every(up => clear(x, up, z))
  // a plant one block high which the floor or the stair will hide
  const hidden = (x, z, y, top) => y < top && ground(x, z, y) && FRT_PLANTS.test(opsBlockId(s, dim, x, y, z)) && clear(x, y + 1, z) && clear(x, y + 2, z)
  let plants = []
  for (let dz = 0; dz < size; dz++) for (let dx = 0; dx < size; dx++) {
    let y = high(x0 + dx, z0 + dz)
    if (max - min > FRT_DEEP) return null
    if (!plain(x0 + dx, z0 + dz, y)) {
      if (!hidden(x0 + dx, z0 + dz, y, 999)) return null
      plants.push(y)
    }
    run.low.push(y)
  }
  if (plants.some(y => y >= max)) return null
  run.y = max
  // steps down from each way in, as many as it takes
  let ok = frtDoors(run).every(d => {
    let edge = d.dz < 0 ? z0 : z0 + size - 1
    for (let k = 1; k <= FRT_STEPS + 1; k++) {
      let done = 0
      for (let c = 0; c < 2; c++) {
        let x = x0 + 1 + 2 * d.c + c, z = edge + d.dz * k, y = opsHigh(s, run, x, z)
        if (y > run.y - k + 1) { if (y > run.y + 1) return false; done++; continue }
        if (k > FRT_STEPS || !(plain(x, z, y) || hidden(x, z, y, run.y - k))) return false
        run.steps.push([x, z, y, run.y - k])
      }
      if (done == 2) return true
    }
    return false
  })
  if (!ok) return null
  frtRails(s, run, plain)
  return frtPaths(s, run) ? run : null
}
// a ground, or the reason why there is none
function frtSite(s, st, p, plan) {
  let dim = String(p.level.dimension), towns = frtTowns(s, dim), wide = 2 * FRT_PLANS[plan].n + 2, from = Math.floor(Math.random() * 16), sites = [], free = false
  for (let k = 0; k < 48; k++) {
    let a = (from + k % 16) * Math.PI / 8, far = [60, 80, 105][Math.floor(k / 16)], low = 999, high = -999
    let x0 = Math.floor(p.x + Math.cos(a) * far) - wide / 2, z0 = Math.floor(p.z + Math.sin(a) * far) - wide / 2
    if (!frtReady(s, { plan: plan, dim: dim, x: x0, z: z0 })) continue
    if (!frtFree(s, st, dim, x0 + wide / 2, z0 + wide / 2, towns)) continue
    free = true
    for (let i = 0; i < 25; i++) {
      let y = opsHigh(s, { dim: dim }, x0 + Math.floor((i % 5) * (wide - 1) / 4), z0 + Math.floor(Math.floor(i / 5) * (wide - 1) / 4))
      low = Math.min(low, y)
      high = Math.max(high, y)
    }
    if (high - low <= FRT_DEEP) sites.push({ x: x0, z: z0, rise: high - low })
  }
  sites.sort((a, c) => a.rise - c.rise)
  // rock first: the worm does not come there. The flattest first, and not all of them: each one is read square by square
  for (let k = 0; k < 2; k++) for (let i = 0; i < sites.length && i < 24; i++) {
    let run = frtMeasure(s, st, dim, plan, sites[i].x, sites[i].z, towns, k == 1)
    if (run) return run
  }
  return free ? 'steep' : 'site'
}

// ---------- a fort begins and ends ----------
function frtBegin(s, p, kind, plan, more) {
  let st = frtLoad(s)
  if (frtRunOf(st, p)) { frtShow(s, p); return null }
  if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('frt.no.arrakis').color('red')); return null }
  if (st.runs.length >= FRT_GROUNDS) { p.tell(TR('frt.no.room').color('red')); return null }
  let run = frtSite(s, st, p, plan)
  if (typeof run == 'string') { p.tell(TR('frt.no.' + run).color('red')); return null }
  st.num++
  Object.assign(run, { num: st.num, kind: kind, owner: frtId(p), name: String(p.username), phase: 'lay', tool: 'wall', held: {}, way: [], fails: 0, tries: 0, sec: 0, away: 0, spent: {}, miss: {}, players: {} }, more)
  st.runs.push(run)
  frtSave(s, st)
  p.tell(TR('frt.laid', opsWhere(p, frtMid(run), 'crs.where')).color('yellow'))
  return run
}
function frtGo(s, p, plan, forced) {
  let st = frtLoad(s), done = st.done[frtId(p)] || {}, before = frtIds()[frtIds().indexOf(plan) - 1]
  if (!forced && before && !done[before]) { p.tell(TR('frt.no.before', frtPlan(before)).color('red')); return }
  let draft = (st.drafts[frtId(p)] || {})[plan]
  if (draft && !frtFits(plan, draft.grid)) draft = null
  let run = frtBegin(s, p, 'build', plan, draft ? { grid: draft.grid, held: draft.held, fails: draft.fails } : {})
  if (run) p.tell(TR('frt.how.' + plan).color('gray'))
}
// what: a plan (the fort of the garrison) or the number of a fort drawn by a player
function frtTake(s, p, what) {
  let st = frtLoad(s), fort = FRT_ANSWERS[what] ? { num: 0, plan: what, grid: FRT_ANSWERS[what].join('') } : st.forts.find(f => String(f.num) == String(what))
  if (!fort || !frtFits(fort.plan, fort.grid)) { p.tell(TR('frt.no.fort').color('red')); return }
  if (fort.num ? fort.by == frtId(p) : !(st.done[frtId(p)] || {})[fort.plan]) { p.tell(TR(fort.num ? 'frt.no.own' : 'frt.no.yet').color('red')); return }
  let run = frtBegin(s, p, 'attack', fort.plan, { grid: fort.grid, fort: fort.num, by: fort.name || '' })
  if (run) p.tell(TR('frt.how.attack', String(FRT.walk), String(FRT.lives)).color('gray'))
}
function frtDraft(st, run) {
  if (run.kind != 'build') return
  let mine = st.drafts[run.owner] || {}
  // a fort which has held is kept with the others: the next one of this plan starts from bare ground
  if (run.proved) delete mine[run.plan]
  else mine[run.plan] = { grid: run.was || run.grid, held: run.held, fails: run.fails }
  st.drafts[run.owner] = mine
}
function frtClose(s, st, run, key) {
  frtSweep(s, run)
  frtOpenGates(s, run)
  frtDraft(st, run)
  if (key) { let own = frtOwner(s, run); if (own) own.tell(TR(key).color('gray')) }
  st.history = [{ kind: run.kind, plan: run.plan, num: run.num, won: !!(run.proved || run.won), sec: Math.round(run.sec), spent: run.spent, players: run.players }].concat(st.history).slice(0, 12)
  st.runs = st.runs.filter(r => r !== run)
  st.trash.push({ plan: run.plan, grid: run.grid, dim: run.dim, x: run.x, y: run.y, z: run.z, low: run.low, steps: run.steps, num: run.num })
  ;['walks', 'raids', 'sieges', 'shut', 'lay', 'study', 'marks'].forEach(k => { delete frtMem[k][run.num] })
  frtSave(s, st)
}
// the ground is given back from the top, nobody on it
function frtClean(s, st) {
  let left = FRT_SLICE, was = st.trash.length
  st.trash = st.trash.filter(run => {
    if (left <= 0 || !frtReady(s, run) || joueurs(s).some(q => String(q.level.dimension) == run.dim && frtGap(q, run) < frtSize(run) / 2 + 12)) return true
    let list = frtMem.lay['t' + run.num]
    if (!list) list = frtMem.lay['t' + run.num] = frtAll(run)
    while (list.length && left > 0) {
      let a = list.pop()
      left--
      frtUnset(s, run, a[0], a[1], a[2])
    }
    if (list.length) return true
    delete frtMem.lay['t' + run.num]
    return false
  })
  if (st.trash.length != was) frtSave(s, st)
}
// paid once: written down first, given after (frtSettle)
function frtOwe(st, id, type, n) {
  let done = st.done[id] || {}
  if (done[type]) return false
  done[type] = 1
  st.done[id] = done
  st.owed[id] = (st.owed[id] || 0) + n
  return true
}
function frtSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[frtId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[frtId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  frtSave(s, st)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'fort')   // dune_plans.js
    x[0].tell(TR('frt.paid', String(x[1])).color('gold'))
  })
}

// ---------- the soldiers: they show what the engine plays ----------
Object.keys(FRT_SOLDIERS_OF()).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!frtMem.summoning && e.entity.getTags().contains('frt') == true) e.cancel() })
})
// the kinds of FRT_METHODS, written here too: this file is read before the engine
function FRT_SOLDIERS_OF() { return { harkonnen_trooper: 1, brigand: 1, sardaukar: 1, corrino_trooper: 1, harkonnen_overseer: 1, harkonnen_rifleman: 1 } }
function frtSweep(s, run) {
  if (s.getLevel(run.dim)) opsSoldiers(s, run.dim, 'frtr' + run.num).forEach(en => en.discard())
}
function frtSummon(s, run, type, k, i) {
  let at = frtSpot(run, i)
  frtMem.summoning = true
  try {
    opsCmd(s, run.dim, `summon dune_creatures:${type} ${at.x} ${at.y} ${at.z} {Tags:["frt","${FRT_SESSION}","frtr${run.num}","frtk${k}"],DuneSide:"theirs",DuneOrder:"hold",DunePost:[I;${at.x},${at.y},${at.z}],` +
      'Invulnerable:1b,PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"}')
  } finally { frtMem.summoning = false }
}
function frtLead(s, run, sq) {
  let men = opsSoldiers(s, run.dim, 'frtr' + run.num), kind = FRT_METHODS[sq.m]
  sq.men.forEach((man, k) => {
    let en = men.find(x => x.getTags().contains('frtk' + k) == true)
    if (man.lives <= 0) {
      if (!en) return
      opsCmd(s, run.dim, `particle minecraft:poof ${en.x.toFixed(2)} ${(en.y + 1).toFixed(2)} ${en.z.toFixed(2)} 0.3 0.6 0.3 0.02 20`)
      en.discard()
      return
    }
    if (man.at < 0) return
    let step = sq.path[man.at], at = frtSpot(run, step.i)
    if (!en) { frtSummon(s, run, kind.type, k, step.i); return }
    if (!en.getTags().contains('frtled')) {
      en.goalSelector.removeAllGoals(g => true)
      en.targetSelector.removeAllGoals(g => true)
      en.addTag('frtled')
    }
    en.setTarget(null)
    let y = step.how == 'climb' ? at.y + 3 : at.y, far = Math.hypot(en.x - at.x, en.z - at.z)
    // a soldier stuck in a corner, or on a wall, is put where the squad really is
    if (far > 3.6 || Math.abs(en.y - y) > 1.3) en.teleportTo(at.x, y, at.z)
    else if (far > 0.6) en.getNavigation().moveTo(at.x, y, at.z, 1.1)
    if (step.how == 'aim' || step.how == 'break') {
      let to = frtSpot(run, step.how == 'aim' ? frtFind(sq.grid, 'H')[0] : step.wall)
      en.getLookControl().setLookAt(to.x, to.y + 1, to.z)
      if (step.how == 'break') opsCmd(s, run.dim, `particle minecraft:block{block_state:"minecraft:mud_bricks"} ${to.x} ${to.y + 1} ${to.z} 0.9 0.8 0.9 0 12`)
    }
  })
}
const frtNoise = (s, run, i, id, pitch) => { let at = frtSpot(run, i); soundAt(s.getLevel(run.dim), at.x, at.y, at.z, id, 'blocks', 1, pitch) }   // main.js
function frtShowHit(s, run, i, what) {
  let at = frtSpot(run, i)
  opsCmd(s, run.dim, `particle minecraft:crit ${at.x} ${at.y + 1} ${at.z} 0.5 0.7 0.5 0.1 16`)
  frtNoise(s, run, i, what == 'eye' ? 'minecraft:block.bell.use' : 'minecraft:item.crossbow.shoot', what == 'eye' ? 1.6 : 0.8)
}
// where the eyes look now, the water, and the cells a report speaks of
function frtShowGround(s, run) {
  if (!frtHere(s, run).length) return
  let n = FRT_PLANS[run.plan].n, look = frtEyes(run.grid, n)[Math.floor(frtClock(s, run)) % (FRT.turn * 4)]
  const dust = (i, color, up, size) => { let at = frtSpot(run, i); opsCmd(s, run.dim, `particle minecraft:dust{color:[${color}],scale:${size}} ${at.x} ${at.y + up} ${at.z} 0.5 0.05 0.5 0 12`) }
  Object.keys(look).forEach(k => dust(Number(k), '1.0,0.3,0.0', run.grid.charAt(Number(k)) == 'W' ? 3.2 : 0.3, 2))
  dust(frtFind(run.grid, 'H')[0], '0.3,0.6,1.0', 1, 1.4)
  let mark = frtMem.marks[run.num]
  if (mark && Date.now() < mark.till) mark.cells.forEach(i => [1, 2.5, 4, 5.5].forEach(up => dust(i, '1.0,0.1,0.1', up, 2)))
}
// the seconds the eyes turn by: those of the squad, of the walkers, or of the clock
function frtClock(s, run) {
  let sq = frtMem.raids[run.num], walks = frtMem.walks[run.num]
  if (sq) return sq.t
  if (walks) return walks.t
  return Math.floor(s.getTickCount() / 20)
}

// ---------- the seconds of a fort ----------
const frtShutNow = run => {
  let out = {}, all = frtMem.shut[run.num] || {}
  Object.keys(all).forEach(i => { if (all[i][0] > Date.now()) out[i] = true })
  return out
}
function frtShut(s, run, i, sec, rest) {
  if (!frtMem.shut[run.num]) frtMem.shut[run.num] = {}
  let now = Date.now()
  frtMem.shut[run.num][i] = [now + sec * 1000, now + (sec + rest) * 1000]
  frtGateBars(s, run, i, true)
  frtNoise(s, run, i, 'minecraft:block.iron_door.close', 0.7)
}
function frtGates(s, run) {
  let all = frtMem.shut[run.num] || {}, now = Date.now()
  Object.keys(all).forEach(i => {
    if (all[i][0] && all[i][0] <= now) { all[i][0] = 0; frtGateBars(s, run, Number(i), false) }
    if (all[i][1] <= now) delete all[i]
  })
  // nobody keeps the gates of a fort under attack here: they shut by themselves
  if (run.kind == 'attack' && frtMem.walks[run.num] && Math.floor(frtMem.walks[run.num].t) % FRT.beat[0] == FRT.beat[0] - FRT.beat[1]) {
    frtFind(run.grid, 'g').forEach(i => { if (!all[i] && !frtBody(s, run, i)) frtShut(s, run, i, FRT.beat[1], 0) })
  }
}
function frtRunSecond(s, st, run, dt) {
  let own = frtOwner(s, run), near = own && frtAt(own, run, FRT_GONE)
  if (!near) {
    // someone who dies comes back; someone who leaves loses nothing but the place
    run.away += dt
    if (run.phase == 'raid') frtStop(s, st, run, 'frt.raid.stopped')
    if (run.away > FRT_AWAY) { frtClose(s, st, run, 'frt.closed'); return }
  } else {
    run.away = 0
    run.sec += dt
    let step = run.phase == 'ready' || run.phase == 'lay' ? 'draw' : run.phase
    run.spent[step] = (run.spent[step] || 0) + dt
  }
  if (run.phase == 'siege' || near) frtHere(s, run).forEach(q => { run.players[q.username] = Math.round((run.players[q.username] || 0) + dt) })
  if (run.phase == 'lay') { frtLay(s, st, run); return }
  frtGates(s, run)
  frtShowGround(s, run)
  frtStudy(s, st, run)
  if (run.phase == 'raid') frtRaid(s, st, run)
  if (run.phase == 'siege') frtSiege(s, st, run)
}
function frtLay(s, st, run) {
  if (!frtReady(s, run)) return
  let list = frtMem.lay[run.num]
  if (!list) list = frtMem.lay[run.num] = frtAll(run).filter(a => !(frtCellAt(run, a[0], a[2]) >= 0 && run.grid.charAt(frtCellAt(run, a[0], a[2])) == 'g' && a[1] > run.y + 1)).reverse()
  for (let k = 0; k < FRT_SLICE && list.length; k++) {
    let a = list.pop()
    frtSet(s, run, a[0], a[1], a[2])
  }
  if (list.length) return
  delete frtMem.lay[run.num]
  run.phase = run.kind == 'attack' ? 'ready' : 'draw'
  frtSave(s, st)
  let own = frtOwner(s, run)
  if (!own) return
  own.tell(TR('frt.standing', opsWhere(own, frtMid(run), 'crs.where')).color('green'))
  if (run.kind == 'build') { own.tell(TR('frt.how.draw').color('gray')); own.tell(TR('frt.how.pieces').color('gray')) }
  frtCard(s, own, run)
}

// ---------- drawing ----------
function frtClick(s, p, run, b) {
  let i = frtCellAt(run, b.x, b.z), id = frtId(p), now = s.getTickCount()
  // both hands click, and a finger that stays down clicks on
  if (i < 0 || (frtMem.clicks[id] !== undefined && now - frtMem.clicks[id] < 4)) return
  frtMem.clicks[id] = now
  if (run.owner != id) return
  if (run.phase == 'raid' || run.phase == 'siege') { if (run.kind == 'build') frtKeep(s, p, run, i); return }
  if (run.kind != 'build') return
  if (run.phase == 'lay' || run.phase == 'cross' || run.proved) { frtShort(p, TR(run.proved ? 'frt.no.proved' : 'frt.no.now').color('red')); return }
  let st = frtLoad(s), got = frtDraw(run.plan, run.grid, i, run.tool)
  if (!got.no && !got.lift && !frtOpen(got.grid.charAt(i)) && frtBody(s, run, i)) got = { no: 'body' }
  if (got.no) { frtShort(p, TR('frt.no.' + got.no).color('red')); return }
  frtRedraw(s, run, got.grid)
  run.phase = 'draw'
  run.was = null
  delete frtMem.study[run.num]
  delete frtMem.marks[run.num]
  frtSave(s, st)
  frtNoise(s, run, i, got.lift ? 'minecraft:block.stone.break' : 'minecraft:block.stone.place', 0.9)
  frtShort(p, TR('frt.hud.draw', TR('frt.t.' + (got.lift || run.tool)), frtCell(FRT_PLANS[run.plan].n, i), String(FRT_PLANS[run.plan].points - frtCost(run.grid))).color(got.lift ? 'gray' : 'green'))
}
function frtKeep(s, p, run, i) {
  if (run.grid.charAt(i) != 'g') return
  let was = (frtMem.shut[run.num] || {})[i]
  if (was) { frtShort(p, TR('frt.gate.rest', String(Math.max(1, Math.ceil((was[1] - Date.now()) / 1000)))).color('red')); return }
  if (frtBody(s, run, i)) { frtShort(p, TR('frt.no.body').color('red')); return }
  frtShut(s, run, i, FRT.shut, FRT.rest)
}
function frtTool(s, p, tool) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  if (!run || run.kind != 'build') { p.tell(TR('frt.no.run').color('red')); return }
  if (FRT_PLANS[run.plan].pieces.indexOf(tool) < 0) { p.tell(TR('frt.no.piece').color('red')); return }
  run.tool = tool
  frtSave(s, st)
  p.tell(TR('frt.tool', TR('frt.t.' + tool), String(FRT_PIECES[tool].cost)).color('yellow'))
  p.tell(TR('frt.about.' + tool).color('gray'))
}

// ---------- on foot: the builder's own crossing, and the players who attack ----------
function frtCross(s, p) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  // called again on the way: they give up, and draw on
  if (run && run.phase == 'cross') { frtCrossed(s, st, run, null); return }
  if (!run || run.kind != 'build' || (run.phase != 'draw' && run.phase != 'ready')) { p.tell(TR(run ? 'frt.no.now' : 'frt.no.run').color('red')); return }
  if (!frtAt(p, run, FRT_NEAR)) { p.tell(TR('frt.no.far', opsWhere(p, frtMid(run), 'crs.where')).color('red')); return }
  if (!frtWayIn(run.grid, FRT_PLANS[run.plan].n)) { p.tell(TR('frt.no.way').color('red')); return }
  frtOpenGates(s, run)
  run.phase = 'cross'
  frtMem.walks[run.num] = { t: 0, of: {} }
  frtMem.walks[run.num].of[frtId(p)] = frtWalker()
  frtSave(s, st)
  p.tell(TR('frt.cross.go', String(FRT.walk), String(FRT.lives)).color('yellow'))
  frtPutOut(s, run, p)
}
// in front of the first way in
function frtPutOut(s, run, p) {
  let d = frtDoors(run)[0], at = frtSpot(run, d.i)
  p.teleportTo(at.x, run.y + 1, at.z + d.dz * 1.6)
  opsCmd(s, run.dim, `tp ${p.username} ${at.x} ${run.y + 1} ${at.z + d.dz * 1.6} ${d.dz < 0 ? 0 : 180} 0`)   // facing the fort
}
// four times a second for who walks: a plate or an eye does not wait for the next second
function frtSteps(s) {
  let nums = Object.keys(frtMem.walks)
  if (!nums.length) return
  let st = frtLoad(s)
  nums.forEach(num => {
    let run = st.runs.find(r => String(r.num) == num), all = frtMem.walks[num]
    if (!run || (run.phase != 'cross' && run.phase != 'siege') || all.wait) { if (!run) delete frtMem.walks[num]; return }
    let going = false, n = FRT_PLANS[run.plan].n, shut = frtShutNow(run)
    Object.keys(all.of).forEach(id => {
      let w = all.of[id], q = w.over ? null : joueurs(s).find(x => frtId(x) == id)
      if (w.over) return
      if (!q || !frtAt(q, run, FRT_GONE)) { w.over = 'left'; return }
      let i = frtCellAt(run, q.x, q.z), floor = run.y + 1, t = w.t
      // the walkers and the eyes keep the same time
      if (w.at >= 0 || i >= 0) going = true
      w.t = w.at >= 0 || i >= 0 ? all.t : 0
      let what = i >= 0 && (q.y > floor + 1.9 || q.isPassenger()) ? 'back' : frtWalk(run.grid, n, w, i, q.y < floor + 0.3 && q.onGround(), 0.2, shut)
      if (what == 'back') {
        if (q.isPassenger()) q.stopRiding()
        if (w.at < 0) frtPutOut(s, run, q)
        else { let at = frtSpot(run, w.at); q.teleportTo(at.x, at.y, at.z) }
        frtShort(q, TR('frt.walk.back').color('red'))
        return
      }
      if (w.at >= 0 && run.grid.charAt(w.at) == 's' && Math.floor(t) != Math.floor(w.t)) opsCmd(s, run.dim, `effect give ${q.username} minecraft:slowness 1 2 true`)
      if (what == 'plate' || what == 'eye') {
        frtShowHit(s, run, w.at, what)
        q.tell(TR('frt.walk.' + what, frtCell(n, w.at), String(w.lives)).color('red'))
      } else if (what) {
        if (what == 'out') frtShowHit(s, run, w.at, 'plate')
        q.tell(TR('frt.walk.' + what, String(Math.round(w.t))).color(what == 'in' ? 'green' : 'red'))
        if (what != 'in') frtPutOut(s, run, q)
      } else if (Math.floor(t) != Math.floor(w.t)) frtShort(q, TR('frt.hud.walk', String(Math.ceil(FRT.walk - w.t)), String(w.lives)).color('gray'))
    })
    if (going) all.t += 0.2
    if (run.phase == 'cross' && Object.keys(all.of).every(id => all.of[id].over)) frtCrossed(s, st, run, all.of[run.owner])
  })
}
function frtCrossed(s, st, run, w) {
  delete frtMem.walks[run.num]
  let own = frtOwner(s, run)
  run.phase = 'draw'
  if (w && w.over == 'in') {
    run.phase = 'ready'
    run.way = frtStraight(w.way)
    // crossed with its holes: this is the fort now, the old walls do not come back over the new way
    run.was = null
    // the squads it has held already look at the new drawing, without a fight
    frtMem.study[run.num] = { list: frtStudies(Object.keys(run.held)), go: null }
  }
  frtSave(s, st)
  if (own && run.phase == 'ready') own.tell(TR('frt.cross.done').color('green'))
  if (own) frtCard(s, own, run)
}
function frtAttack(s, p) {
  let st = frtLoad(s), id = frtId(p), run = st.runs.slice().sort((a, b) => frtGap(p, a) - frtGap(p, b)).find(r => frtAt(p, r, FRT_NEAR))
  if (!run) { p.tell(TR('frt.no.near').color('red')); return }
  if (run.kind == 'build' && run.owner == id) { p.tell(TR('frt.no.own').color('red')); return }
  let siege = frtMem.sieges[run.num]
  if (run.phase == 'siege' && siege && siege.muster > 0 && !frtMem.walks[run.num].of[id]) {
    frtMem.walks[run.num].of[id] = frtWalker()
    frtSay(s, run, TR('frt.siege.joined', String(p.username)).color('yellow'))
    frtPutOut(s, run, p)
    return
  }
  if (run.phase != 'ready') { p.tell(TR('frt.no.now').color('red')); return }
  frtOpenGates(s, run)
  delete frtMem.study[run.num]
  run.phase = 'siege'
  run.tries++
  frtMem.sieges[run.num] = { muster: FRT_MUSTER }
  frtMem.walks[run.num] = { t: 0, of: {}, wait: true }
  frtMem.walks[run.num].of[id] = frtWalker()
  frtSave(s, st)
  frtSay(s, run, TR('frt.siege.call', String(p.username), String(FRT_MUSTER)).color('gold'))
  joueurs(s).filter(q => frtId(q) != id && !(run.kind == 'build' && frtId(q) == run.owner) && frtAt(q, run, FRT_NEAR)).forEach(q => dvTellraw(s, q, [dvButton('frt.button.attack', 'red', '/dune_fort attack')]))
  frtPutOut(s, run, p)
}
function frtSiege(s, st, run) {
  let siege = frtMem.sieges[run.num], walks = frtMem.walks[run.num]
  if (!siege || !walks) { run.phase = 'ready'; frtSave(s, st); return }
  if (siege.muster > 0) {
    if (--siege.muster == 0) { walks.wait = false; frtSay(s, run, TR('frt.siege.go', String(FRT.walk)).color('gold')) }
    return
  }
  let ids = Object.keys(walks.of)
  // nobody walks: an attack does not wait for ever for who stays outside
  siege.idle = walks.t > (siege.t || 0) ? 0 : (siege.idle || 0) + 1
  siege.t = walks.t
  if (siege.idle <= FRT.shoot * 6 && !ids.every(id => walks.of[id].over)) return
  let won = ids.filter(id => walks.of[id].over == 'in'), fort = run.fort ? st.forts.find(f => f.num == run.fort) : null, held = run.kind == 'build' && run.proved ? st.forts.find(f => f.num == run.proved) : null
  delete frtMem.walks[run.num]
  delete frtMem.sieges[run.num]
  frtOpenGates(s, run)
  run.phase = 'ready'
  ;[fort, held].forEach(f => { if (f) { f.tries++; if (won.length) f.taken++ } })
  ids.forEach(id => { if (walks.of[id].over != 'in') run.miss[id] = (run.miss[id] || 0) + 1 })
  // a fort nobody has proved could be left open for a friend: it pays nothing
  let type = run.kind == 'attack' ? (run.fort ? 'p.' : 'a.') + run.plan : held ? 'p.' + run.plan : null
  won.forEach(id => { if (type && id != (fort || held || {}).by) frtOwe(st, id, type, frtAttackPay(run.miss[id] || 0)) })
  if (won.length && run.kind == 'attack') run.won = 1
  if (run.kind == 'build') run.foe = ids.find(id => id != run.owner) || null
  frtSave(s, st)
  frtSay(s, run, TR(won.length ? 'frt.siege.taken' : 'frt.siege.held', String(won.length), String(ids.length)).color(won.length ? 'gold' : 'aqua'))
  frtSettle(s, st)
  let own = frtOwner(s, run)
  if (own) frtCard(s, own, run)
}
// the roles change: the one who attacked draws on the same ground
function frtChange(s, p) {
  let st = frtLoad(s), run = frtRunOf(st, p), foe = run && run.foe ? joueurs(s).find(q => frtId(q) == run.foe) : null
  if (!run || run.kind != 'build' || run.phase == 'raid' || run.phase == 'siege' || run.phase == 'cross') { p.tell(TR(run ? 'frt.no.now' : 'frt.no.run').color('red')); return }
  if (!foe || !frtAt(foe, run, FRT_NEAR) || frtRunOf(st, foe)) { p.tell(TR('frt.no.foe').color('red')); return }
  frtDraft(st, run)
  frtRedraw(s, run, frtBlank(run.plan))
  Object.assign(run, { owner: frtId(foe), name: String(foe.username), phase: 'draw', held: {}, way: [], fails: 0, was: null, proved: 0, foe: frtId(p), away: 0 })
  delete frtMem.study[run.num]
  delete frtMem.marks[run.num]
  frtSave(s, st)
  frtSay(s, run, TR('frt.changed', String(foe.username)).color('gold'))
  foe.tell(TR('frt.how.' + run.plan).color('gray'))
  foe.tell(TR('frt.how.draw').color('gray'))
  frtCard(s, foe, run)
}

// ---------- the squads ----------
const frtLeft = run => FRT_PLANS[run.plan].methods.filter(m => !run.held[m])
function frtStudies(methods) {
  let out = []
  methods.forEach(m => { for (let turn = 0; turn < (m == 'shadow' ? 1 : 4); turn++) out.push([m, turn]) })
  return out
}
// A squad looks at the fort from each side before it comes, and takes the side which works: luck does not make a fort hold.
// One search of the scouts a second, or four of the short ones: the server does not feel it.
function frtStudy(s, st, run) {
  let job = frtMem.study[run.num]
  if (!job || run.phase != 'ready') return
  for (let work = 0; job.list.length && work < 4;) {
    let x = job.list.shift()
    work += FRT_METHODS[x[0]].fear ? 4 : 1
    let sq = frtTry(run.plan, run.grid, x[0], run.way, x[1])
    if (!sq || sq.over != 'in') continue
    job.list = job.list.filter(y => y[0] != x[0])
    if (job.go) { job.turn = x[1]; continue }
    delete run.held[x[0]]
    let why = frtWhy(sq), own = frtOwner(s, run)
    if (own) {
      own.tell(TR('frt.again', frtMethod(x[0])).color('yellow'))
      own.tell(frtText(why).color('gray'))
    }
    frtSave(s, st)
  }
  if (job.list.length) return
  delete frtMem.study[run.num]
  if (job.go) frtRaidStart(s, st, run, job.go, job.turn || 0)
}
const frtText = why => TR.apply(null, ['frt.' + why.key].concat(why.args))
function frtCall(s, p) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  if (!run || run.kind != 'build' || run.phase != 'ready') { p.tell(TR(!run ? 'frt.no.run' : run.phase == 'draw' ? 'frt.no.cross' : 'frt.no.now').color('red')); return }
  if (!frtAt(p, run, FRT_NEAR)) { p.tell(TR('frt.no.far', opsWhere(p, frtMid(run), 'crs.where')).color('red')); return }
  let left = frtLeft(run), job = frtMem.study[run.num]
  if (job) { p.tell(TR('frt.studying').color('gray')); return }
  if (!left.length) return
  frtMem.study[run.num] = { list: frtStudies([left[0]]), go: left[0], turn: 0 }
  p.tell(TR('frt.raid.soon', frtMethod(left[0])).color('gold'))
  p.tell(TR('frt.about.' + left[0]).color('gray'))
}
function frtRaidStart(s, st, run, method, turn) {
  let sq = frtSquad(run.plan, run.grid, method, run.way, turn), kind = FRT_METHODS[method]
  if (!sq) return
  if (opsRoom(s, run.dim, kind.men) < kind.men) { frtSay(s, run, TR('frt.no.men').color('red')); return }
  frtOpenGates(s, run)
  run.phase = 'raid'
  run.tries++
  frtMem.raids[run.num] = sq
  frtSave(s, st)
  frtDoors(run).forEach(d => frtNoise(s, run, d.i, 'minecraft:event.raid.horn', 1))
}
function frtRaid(s, st, run) {
  let sq = frtMem.raids[run.num]
  // the scripts were loaded again in the middle: nobody has won
  if (!sq) { frtStop(s, st, run, 'frt.raid.stopped'); return }
  frtStep(sq, frtShutNow(run)).forEach(x => {
    if (x.k == 'plate' || x.k == 'eye') frtShowHit(s, run, x.i, x.k)
    if (x.k == 'break') {
      if (!run.was) run.was = run.grid
      frtRedraw(s, run, frtSwap(run.grid, x.i, '.'))
      frtNoise(s, run, x.i, 'minecraft:entity.generic.explode', 1.2)
      frtSave(s, st)
    }
  })
  frtLead(s, run, sq)
  frtHere(s, run).forEach(q => frtShort(q, TR('frt.hud.raid', frtMethod(sq.m), String(sq.men.filter(m => m.lives > 0).length), String(FRT.time - sq.t)).color('gold')))
  if (sq.over) frtRaidOver(s, st, run, sq)
}
function frtRaidOver(s, st, run, sq) {
  let own = frtOwner(s, run), why = frtWhy(sq), won = sq.over != 'in'
  delete frtMem.raids[run.num]
  frtSweep(s, run)
  frtOpenGates(s, run)
  if (won) run.held[sq.m] = 1
  else run.fails++
  run.phase = run.was ? 'draw' : 'ready'
  if (why.cells.length) frtMem.marks[run.num] = { cells: why.cells, till: Date.now() + 60000 }
  if (won && !frtLeft(run).length) frtProve(s, st, run)
  frtSave(s, st)
  frtSay(s, run, TR(won ? 'frt.held' : 'frt.lost', frtText(why)).color(won ? 'green' : 'red'))
  if (sq.stops) frtSay(s, run, TR('frt.gate.count', String(sq.stops)).color('gray'))
  if (!won) frtSay(s, run, TR('frt.idea.' + sq.m).color('aqua'))
  if (run.proved && won) frtSay(s, run, TR('frt.proved', frtPlan(run.plan)).color('gold'))
  frtSettle(s, st)
  if (own) frtCard(s, own, run)
}
function frtProve(s, st, run) {
  if (run.was) { frtRedraw(s, run, run.was); run.was = null }
  st.num++
  run.proved = st.num
  run.phase = 'ready'
  // one of each plan and player: the last one
  st.forts = st.forts.filter(f => !(f.by == run.owner && f.plan == run.plan))
  st.forts.push({ num: st.num, by: run.owner, name: run.name, plan: run.plan, grid: run.grid, tries: 0, taken: 0 })
  st.forts = st.forts.slice(-FRT.keep)
  frtOwe(st, run.owner, run.plan, frtPay(run.plan, run.fails))
}
function frtStop(s, st, run, key) {
  delete frtMem.raids[run.num]
  frtSweep(s, run)
  frtOpenGates(s, run)
  run.phase = run.was ? 'draw' : 'ready'
  frtSave(s, st)
  let own = frtOwner(s, run)
  if (own) own.tell(TR(key).color('gray'))
}
// the walls the sappers brought down stand again, as they were: the crossing still counts
function frtMend(s, p) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  if (!run || !run.was || run.phase != 'draw') { p.tell(TR(run ? 'frt.no.mend' : 'frt.no.run').color('red')); return }
  if (frtFind(run.was, 'W').some(i => run.grid.charAt(i) != 'W' && frtBody(s, run, i))) { p.tell(TR('frt.no.body').color('red')); return }
  frtRedraw(s, run, run.was)
  run.was = null
  run.phase = 'ready'
  frtSave(s, st)
  frtCard(s, p, run)
}

// ---------- the clock ----------
function frtSecond(s) {
  let first = !frtMem.last, now = Date.now(), dt = first ? 0 : Math.min(5, (now - frtMem.last) / 1000), st = frtLoad(s)
  frtMem.last = now
  if (first) {
    // before a restart or a reload: the soldiers have no leader any more, nobody walks, the gates open
    let dims = [OPS_ARRAKIS]
    st.runs.forEach(run => { if (dims.indexOf(run.dim) < 0) dims.push(run.dim) })
    dims.forEach(dim => { if (s.getLevel(dim)) opsSoldiers(s, dim, 'frt').forEach(en => { if (en.getTags().contains(FRT_SESSION) != true) en.discard() }) })
    st.runs.forEach(run => {
      if (run.phase == 'cross') run.phase = 'draw'
      if (run.phase == 'raid' || run.phase == 'siege') run.phase = run.was ? 'draw' : 'ready'
      run.bars = 1
    })
    if (st.runs.length) frtSave(s, st)
  }
  if (!st.runs.length && !st.trash.length) return
  st.runs.slice().forEach(run => {
    try {
      if (run.bars && frtReady(s, run)) { delete run.bars; frtOpenGates(s, run) }
      frtRunSecond(s, st, run, dt)
    } catch (err) {
      if (!frtMem.failed[run.num]) console.error('[dune] fort ' + run.plan + ' ' + run.num + ': ' + err)
      frtMem.failed[run.num] = 1
    }
  })
  frtClean(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 17) frtSecond(e.server)
  if (now % 4 == 3) frtSteps(e.server)
  if (now % 400 == 317) {
    let st = frtLoad(e.server)
    if (Object.keys(st.owed).length) frtSettle(e.server, st)
    // the minutes spent, for the tests
    if (st.runs.length) frtSave(e.server, st)
  }
})

// ---------- hands on the ground ----------
// the fort, standing or on its way out, which holds this place: its whole box, from our lowest block to the reach of an arm above
function frtOwn(s, dim, x, y, z, wide) { return frtOwnIn(frtLoad(s), dim, x, y, z, wide) }
// the same against a state already read (dune_pistons.js asks block after block)
function frtOwnIn(st, dim, x, y, z, wide) {
  return st.runs.concat(st.trash).find(run => {
    if (run.dim != dim) return false
    let size = frtSize(run), dx = x - run.x, dz = z - run.z, more = wide || 0
    if (dx < -more || dz < -more || dx >= size + more || dz >= size + more) return run.steps.some(a => a[0] == x && a[1] == z && y >= a[2] && y <= a[3] + 2)
    return more ? y > run.y - FRT_DEEP - 4 && y < run.y + 12 : y >= run.low[dz * size + dx] && y <= run.y + 8
  }) || null
}
// the pack's own people do not appear in a fort: whoever brings one near a player asks here (dune_factions.js, dune_tleilax.js)
function frtHolds(s, dim, x, z) {
  let st = frtLoad(s)
  return st.runs.concat(st.trash).some(run => run.dim == dim && x >= run.x - 1 && z >= run.z - 1 && x < run.x + frtSize(run) + 1 && z < run.z + frtSize(run) + 1)
}
// a place about r blocks from there, at the angle wished when it is free, farther out when every side is a fort
function frtClear(s, dim, px, pz, r, angle) {
  for (let i = 0; i < 40; i++) {
    let a = angle + (i % 8) * Math.PI / 4, far = r + 10 * Math.floor(i / 8)
    let x = Math.floor(px + Math.cos(a) * far), z = Math.floor(pz + Math.sin(a) * far)
    if (!frtHolds(s, dim, x, z)) return [x, z]
  }
  return null
}
const frtTouch = e => e.server ? frtOwn(e.server, String(e.block.level.dimension), e.block.x, e.block.y, e.block.z, 0) : null
BlockEvents.broken(e => { if (frtTouch(e)) { opsHandsOff(e.player, 'frt.no.touch'); e.cancel() } })
BlockEvents.placed(e => { if (frtTouch(e)) { opsHandsOff(e.player, 'frt.no.place'); e.cancel() } })
BlockEvents.rightClicked(e => {
  let run = frtTouch(e)
  if (!run) return
  if (run.phase && e.player) frtClick(e.server, e.player, run, e.block)
  e.cancel()
})
;['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket'].forEach(id => ItemEvents.rightClicked(id, e => {
  if (e.server && frtOwn(e.server, String(e.level.dimension), Math.floor(e.player.x), Math.floor(e.player.y), Math.floor(e.player.z), 6)) e.cancel()
}))
LevelEvents.beforeExplosion(e => { if (e.level.getServer() && frtOwn(e.level.getServer(), String(e.level.dimension), Math.floor(e.x), Math.floor(e.y), Math.floor(e.z), 6)) e.cancel() })

// ---------- what the players read ----------
function frtList(s, p) {
  let st = frtLoad(s), done = st.done[frtId(p)] || {}, all = frtIds()
  p.tell(TR('frt.title', String(all.filter(id => done[id]).length), String(all.length)).color('gold'))
  p.tell(TR('frt.intro').color('gray'))
  all.forEach((id, k) => {
    let open = k == 0 || done[all[k - 1]], parts = [dvButton('frt.p.' + id, done[id] ? 'gray' : open ? 'aqua' : 'dark_gray', '/dune_fort draw ' + id)]
    if (open && !done[id]) parts.push(' ', TO('frt.pay', String(frtPay(id, 0))))
    if (done[id]) parts.push(' ', dvButton('frt.button.garrison', done['a.' + id] ? 'gray' : 'red', '/dune_fort take ' + id))
    dvTellraw(s, p, parts)
  })
  st.forts.filter(f => f.by == frtId(p)).forEach(f => p.tell(TR('frt.mine', frtPlan(f.plan), String(f.tries - f.taken), String(f.tries)).color('gray')))
  let others = st.forts.filter(f => f.by != frtId(p)).slice(-8)
  if (others.length) p.tell(TR('frt.others').color('gold'))
  if (st.runs.some(r => r.phase == 'ready' && !(r.kind == 'build' && r.owner == frtId(p)) && frtAt(p, r, FRT_NEAR))) dvTellraw(s, p, [dvButton('frt.button.attack', 'red', '/dune_fort attack')])
  others.forEach(f => dvTellraw(s, p, [dvButton('frt.button.fort', done['p.' + f.plan] ? 'gray' : 'red', '/dune_fort take ' + f.num, String(f.name), TO('frt.p.' + f.plan)), ' ', TO('frt.record', String(f.tries - f.taken), String(f.tries))]))
}
function frtCard(s, p, run) {
  let plan = FRT_PLANS[run.plan], at = opsWhere(p, frtMid(run), 'crs.where'), parts = []
  const add = (key, color, what) => { if (parts.length) parts.push(' '); parts.push(dvButton('frt.button.' + key, color, '/dune_fort ' + what)) }
  if (run.kind == 'attack') {
    p.tell(TR('frt.card.attack', frtPlan(run.plan), run.by || TR('frt.garrison')).color('gold'))
    p.tell(at)
    if (run.phase == 'ready') add('attack', 'red', 'attack')
  } else {
    p.tell(TR('frt.card', frtPlan(run.plan), String(plan.points - frtCost(run.grid)), String(plan.points)).color('gold'))
    p.tell(at)
    p.tell(TR('frt.card.squads', String(plan.methods.length - frtLeft(run).length), String(plan.methods.length), String(run.fails)).color('gray'))
    if ((run.phase == 'draw' || run.phase == 'ready') && !run.proved) {
      let tools = []
      plan.pieces.forEach(t => { if (tools.length) tools.push(' '); tools.push(dvButton('frt.t.' + t, t == run.tool ? 'yellow' : 'aqua', '/dune_fort tool ' + t), ' ' + FRT_PIECES[t].cost) })
      dvTellraw(s, p, tools)
    }
    if (run.was) add('mend', 'green', 'mend')
    if (run.phase == 'draw') add('cross', 'green', 'cross')
    if (run.phase == 'cross') add('stop', 'yellow', 'cross')
    if (run.phase == 'ready' && !run.proved) add('squad', 'red', 'squad')
    if (run.foe && (run.phase == 'draw' || run.phase == 'ready')) add('change', 'gold', 'change')
    if (run.phase == 'ready') p.tell(TR('frt.card.friends').color('gray'))
  }
  if (run.phase != 'lay') add('leave', 'gray', 'leave')
  if (parts.length) dvTellraw(s, p, parts)
}
function frtShow(s, p) {
  let run = frtRunOf(frtLoad(s), p)
  if (run) frtCard(s, p, run)
  else frtList(s, p)
}
// nothing is lost: the drawing, the squads it has held and the failures wait for the next time
function frtLeave(s, p) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  if (!run) { p.tell(TR('frt.no.run').color('red')); return }
  frtClose(s, st, run, run.kind == 'build' && !run.proved ? 'frt.left' : 'frt.closed')
}
function frtCounter(s, p) { dvTellraw(s, p, [dvButton('frt.button.list', 'gold', '/dune_fort')]) }

// ---------- for the operators: draw the answer, hold or lose at once, begin again ----------
function frtOps(s, p, what) {
  let st = frtLoad(s), run = frtRunOf(st, p)
  if (what == 'reset') {
    st.runs.slice().forEach(r => frtClose(s, st, r, null))
    frtSave(s, Object.assign(st, { done: {}, history: [], forts: [], drafts: {}, owed: {} }))
    p.tell(TR('frt.reset').color('gray'))
    return
  }
  if (!run || run.kind != 'build' || run.phase == 'lay') { p.tell(TR(run ? 'frt.no.now' : 'frt.no.run').color('red')); return }
  if (what == 'answer' && (run.phase == 'draw' || run.phase == 'ready') && !run.proved) {
    frtRedraw(s, run, FRT_ANSWERS[run.plan].join(''))
    run.phase = 'draw'
    run.was = null
    delete frtMem.study[run.num]
  }
  if (what == 'skip' && run.phase == 'raid') {
    // the squad is caught where it stands
    let sq = frtMem.raids[run.num]
    if (sq) { sq.over = 'caught'; frtRaidOver(s, st, run, sq) }
  } else if (what == 'skip' && (run.phase == 'cross' || run.phase == 'draw') && !run.was && frtWayIn(run.grid, FRT_PLANS[run.plan].n)) {
    let route = frtRoute(run.grid, FRT_PLANS[run.plan].n, { fear: 8 }), w = frtWalker()
    w.over = 'in'
    w.way = route.map(x => x[0])
    frtCrossed(s, st, run, w)
  }
  frtSave(s, st)
  frtShow(s, p)
}
// called by /dune_mission times (dune_ops.js)
function frtTimes(s, p) {
  let st = frtLoad(s)
  const tell = (h, state) => {
    let min = FRT_PLANS[h.plan].min, who = Object.keys(h.players).map(name => name + ' ' + opsTime(h.players[name])).join(', ')
    let steps = h.kind == 'attack' ? [['siege', FRT_ATTACK_MIN]] : [['draw', min[0] + min[3]], ['cross', min[1]], ['raid', min[2]]]
    p.tell(TR('tender.time.head', frtPlan(h.plan), String(Object.keys(h.players).length), TR('op.state.' + state)).color('gold'))
    steps.forEach(x => p.tell(TR('tender.time.line', TR('frt.step.' + x[0]), opsTime(h.spent[x[0]] || 0), String(x[1]), who).color('gray')))
    p.tell(TR('tender.time.total', opsTime(h.sec), String(h.kind == 'attack' ? FRT_ATTACK_MIN : frtMinutes(h.plan))).color('white'))
  }
  st.runs.forEach(run => tell(run, 'run'))
  st.history.slice(0, 3).forEach(h => tell(h, h.won ? 'won' : 'lost'))
  return st.runs.length > 0 || st.history.length > 0
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let draw = C.literal('draw'), take = C.literal('take'), tool = C.literal('tool'), test = C.literal('test').requires(op), all = C.literal('dune_fort').executes(later((s, p) => frtShow(s, p)))
  Object.keys(FRT_PLANS).forEach(id => {
    draw = draw.then(C.literal(id).executes(later((s, p) => frtGo(s, p, id, false))))
    test = test.then(C.literal(id).executes(later((s, p) => frtGo(s, p, id, true))))
    take = take.then(C.literal(id).executes(later((s, p) => frtTake(s, p, id))))
  })
  take = take.then(C.argument('fort', A.INTEGER.create(e)).executes(c => {
    let num = A.INTEGER.getResult(c, 'fort')
    return later((s, p) => frtTake(s, p, num))(c)
  }))
  Object.keys(FRT_PIECES).forEach(id => { tool = tool.then(C.literal(id).executes(later((s, p) => frtTool(s, p, id)))) })
  const acts = { list: frtList, cross: frtCross, squad: frtCall, mend: frtMend, attack: frtAttack, change: frtChange, leave: frtLeave }
  Object.keys(acts).forEach(what => { all = all.then(C.literal(what).executes(later((s, p) => acts[what](s, p)))) })
  ;['answer', 'skip', 'reset'].forEach(what => { all = all.then(C.literal(what).requires(op).executes(later((s, p) => frtOps(s, p, what)))) })
  e.register(all.then(draw).then(take).then(tool).then(test))
})
