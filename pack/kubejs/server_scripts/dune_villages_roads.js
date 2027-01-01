// Roads between villages generated with the world (dune_villages_colonies.js). The next village is known from the placement of
// its set, before anyone saw it: a road can so lead a traveller to a village nobody has found yet.
// The way is searched on the heights of the generator, a little each tick, without loading a chunk; it goes round water and
// cliffs. It is then laid bend by bend where the land is loaded: only the top block of natural ground is replaced, never a
// building, a tree, a claimed colony of players or land where players have stayed. Where the ground breaks, the road is cut into it or
// banked up over it, by a few blocks, so that an animal can walk it from one village to the other. vroList says which roads are whole.
const VRO_KEY = 'dune_village_roads'
const VRO = {
  far: 44, chance: 70,          // chunks between two villages; of a hundred pairs that near, how many have a road
  scan: 100, near: 220,         // ticks between two looks; blocks from a player to the line between the villages
  cell: 16, rise: 9, wide: 1.5, // the grid of the search; blocks climbed over one cell; at most so many times the straight line
  ms: 2, every: 4, sight: 176,  // time of the search in one tick; ticks between two bends laid; blocks from a player
  slope: 0.6, dig: 6,           // blocks climbed by a laid road for one block forward; the deepest cut or the highest bank
  lived: 12000, inside: 100,    // ticks spent by players in a chunk which is then theirs; blocks round the ends where the streets take over
  most: 300
}
// by people: the set of the villages; the road (blocks, share of its edges covered; the middle always is), what holds it up, the posts and
// the ground it may replace. The blocks of the roads are not those of the ground: the tag dune:village_roads holds them all
// corners: villages are rare there, so that the squares which only touch by a corner are joined too
const VRO_WAYS = [[1, 0], [0, 1], [1, 1], [1, -1]]
const VRO_WORLDS = {
  fremen: { set: 'dune:fremen_village', way: ['minecraft:packed_mud', 'minecraft:packed_mud', 'minecraft:smooth_sandstone'], full: 0.4, fill: 'minecraft:sandstone',
    post: ['dunemm:mesquite_fence', 'dunemm:mesquite_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:sand', 'minecraft:sandstone', 'minecraft:terracotta', 'minecraft:brown_terracotta', 'minecraft:light_gray_terracotta', 'minecraft:white_concrete_powder', 'minecraft:calcite', 'dunemm:rocksand'] },
  atreides: { set: 'dune:caladan_village', corners: true, way: ['minecraft:cobblestone', 'minecraft:stone_bricks', 'minecraft:polished_andesite'], full: 0.4, fill: 'minecraft:cobblestone',
    post: ['minecraft:spruce_fence', 'minecraft:spruce_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:andesite', 'minecraft:coarse_dirt', 'minecraft:dirt', 'minecraft:grass_block', 'minecraft:gravel', 'minecraft:moss_block', 'minecraft:podzol', 'minecraft:sand', 'minecraft:stone', 'minecraft:tuff'] },
  harkonnen: { set: 'dune:giedi_village', way: ['minecraft:polished_deepslate', 'minecraft:deepslate_tiles', 'minecraft:deepslate_bricks'], full: 0.4, fill: 'minecraft:cobbled_deepslate',
    post: ['minecraft:nether_brick_fence', 'minecraft:nether_brick_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:basalt', 'minecraft:black_concrete_powder', 'minecraft:blackstone', 'minecraft:gravel', 'minecraft:gray_concrete_powder', 'minecraft:smooth_basalt', 'minecraft:tuff'] },
  corrino: { set: 'dune:kaitain_village', corners: true, way: ['minecraft:smooth_stone', 'minecraft:stone_bricks', 'minecraft:polished_andesite'], full: 0.4, fill: 'minecraft:stone',
    post: ['minecraft:birch_fence', 'minecraft:birch_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:calcite', 'minecraft:diorite', 'minecraft:dirt', 'minecraft:grass_block', 'minecraft:sand', 'minecraft:white_terracotta'] },
  salusa: { set: 'dune:salusa_village', way: ['minecraft:cobblestone', 'minecraft:deepslate_bricks', 'minecraft:polished_deepslate'], full: 0.4, fill: 'minecraft:cobbled_deepslate',
    post: ['minecraft:dark_oak_fence', 'minecraft:dark_oak_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:coarse_dirt', 'minecraft:cobbled_deepslate', 'minecraft:gravel', 'minecraft:mud', 'minecraft:packed_mud', 'minecraft:smooth_basalt', 'minecraft:tuff'] },
  bene_gesserit: { set: 'dune:wallach_village', corners: true, way: ['minecraft:stone_bricks', 'minecraft:cobblestone', 'minecraft:smooth_stone'], full: 0.4, fill: 'minecraft:cobblestone',
    post: ['minecraft:spruce_fence', 'minecraft:spruce_fence', 'minecraft:lantern'], posts: 2,
    ground: ['minecraft:andesite', 'minecraft:clay', 'minecraft:coarse_dirt', 'minecraft:dirt', 'minecraft:grass_block', 'minecraft:gravel', 'minecraft:moss_block', 'minecraft:mud', 'minecraft:packed_mud', 'minecraft:stone', 'minecraft:tuff'] }
}

// loose rock: a road goes round it when it can, and through a small one when it must
const VRO_ROCK = ['dripstone_block', 'pointed_dripstone', 'sandstone', 'granite', 'stone', 'andesite', 'cobblestone', 'mossy_cobblestone', 'tuff', 'basalt', 'smooth_basalt',
  'blackstone', 'deepslate', 'cobbled_deepslate', 'calcite', 'diorite', 'terracotta', 'brown_terracotta', 'light_gray_terracotta',
  'packed_mud', 'smooth_quartz', 'smooth_quartz_slab', 'packed_ice', 'blue_ice', 'snow_block', 'coal_block', 'magma_block', 'moss_block', 'moss_carpet', 'cactus'].map(b => 'minecraft:' + b)

// ---------- rules, without the game (tools/test_village_roads.js) ----------
// the same number for the same place, always: 0 to 99
function vroDice(x, z, salt) {
  let n = (Math.imul(x | 0, 73428767) ^ Math.imul(z | 0, 912931) ^ Math.imul(salt | 0, 42317861)) | 0
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) % 100
}
// distance from a point to the line between two others
function vroOff(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz)
}
// The search, resumable: call it again until it says true. height(x, z): the top of the ground, or null for water.
// at the end j.path = [[x, z]] in blocks, or null when there is no way
function vroSearch(a, b) {
  const c = v => Math.round(v / VRO.cell)
  const j = { a: [c(a[0]), c(a[1])], b: [c(b[0]), c(b[1])], open: [], seen: {}, high: {}, path: null, ask: [] }
  j.long = Math.hypot(j.b[0] - j.a[0], j.b[1] - j.a[1])
  j.seen[j.a] = { x: j.a[0], z: j.a[1], cost: 0, from: null }
  j.open.push(j.seen[j.a])
  return j
}
function vroStep(j, height) {
  const read = (x, z) => { const k = x + ',' + z; if (j.high[k] === undefined) j.high[k] = height(x * VRO.cell, z * VRO.cell); return j.high[k] }
  let best = -1, low = 0
  j.open.forEach((n, i) => { let f = n.cost + Math.hypot(n.x - j.b[0], n.z - j.b[1]); if (best < 0 || f < low) { best = i; low = f } })
  if (best < 0) return true
  const n = j.open.splice(best, 1)[0]
  if (n.x == j.b[0] && n.z == j.b[1]) {
    j.path = []
    for (let o = n; o; o = o.from) j.path.unshift([o.x * VRO.cell, o.z * VRO.cell])
    return true
  }
  n.shut = true
  const h = read(n.x, n.z)
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    if (!dx && !dz) continue
    let x = n.x + dx, z = n.z + dz, k = x + ',' + z, old = j.seen[k]
    if (old && old.shut) continue
    if (Math.hypot(x - j.a[0], z - j.a[1]) + Math.hypot(x - j.b[0], z - j.b[1]) > j.long * VRO.wide + 2) continue
    let up = read(x, z), end = x == j.b[0] && z == j.b[1]
    if (up === null && !end) continue
    let far = Math.hypot(dx, dz), climb = up === null || h === null ? 0 : Math.abs(up - h) / far
    if (climb > VRO.rise) continue
    let cost = n.cost + far * (1 + climb * climb / 12 + vroDice(x, z, 3) / 250)   // the last part: a way of men is never a ruler
    if (!old) j.open.push(j.seen[k] = { x: x, z: z, cost: cost, from: n })
    else if (cost < old.cost) { old.cost = cost; old.from = n }
  }
  return false
}
// The bend i of a road: from the middle of the way before it to the middle of the way after it, round its corner
function vroBend(path, i) {
  const c = path[i], p = path[i - 1] || c, q = path[i + 1] || c, out = []
  const a = [(p[0] + c[0]) / 2, (p[1] + c[1]) / 2], b = [(q[0] + c[0]) / 2, (q[1] + c[1]) / 2]
  for (let k = 0; k <= 32; k++) {
    let t = k / 32, u = 1 - t
    out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]])
  }
  return out
}
// its columns: { 'x,z': [distance to the middle, the point of the line it belongs to] }
function vroColumns(line) {
  const out = {}
  line.forEach((p, n) => {
    for (let x = Math.floor(p[0] - 2); x <= p[0] + 2; x++) for (let z = Math.floor(p[1] - 2); z <= p[1] + 2; z++) {
      let d = Math.hypot(x + 0.5 - p[0], z + 0.5 - p[1]), k = x + ',' + z
      if (d <= 2 && (out[k] === undefined || d < out[k][0])) out[k] = [d, n]
    }
  })
  return out
}
// What the generator did not know: a boulder, a tree, a ruin on a corner. The corner moves aside, as little as it needs.
// bad(x, z): not a ground to walk on. Seen from the corner before to this one and on to the next
const VRO_ASIDE = [0, 10, -10, 20, -20, 30, -30, 45, -45]   // the bend itself moves by half of it
function vroAside(path, i, bad) {
  const c = path[i], p = path[i - 1], q = path[i + 1]
  if (!p || !q) return c
  const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1
  let best = c, least = -1
  VRO_ASIDE.forEach(o => {
    if (least >= 0 && least <= Math.abs(o) / 10) return
    let n = [Math.round(c[0] - dz / l * o), Math.round(c[1] + dx / l * o)], count = Math.abs(o) / 10
    vroBend([p, n, q], 1).forEach((at, k) => { if (k % 4 == 0 && bad(Math.floor(at[0]), Math.floor(at[1]))) count++ })
    if (least < 0 || count < least) { best = n; least = count }
  })
  return best
}
const vroPack = path => path.map(p => p.join(',')).join(';')
const vroOpen = text => String(text).split(';').map(p => p.split(',').map(Number))
// Where roads run or will run, within r blocks: [[x, z, room]], a point every 4 blocks. room: how far from there the road may still be
// laid, more while its corner can move. roads: [[path, what is done of it]]
function vroNear(roads, x, z, r) {
  const out = []
  roads.forEach(o => {
    const path = o[0], room = n => o[1].charAt(n) == '0' ? 20 : 8
    path.forEach((c, n) => {
      const q = path[n + 1] || c, parts = Math.max(1, Math.ceil(Math.hypot(q[0] - c[0], q[1] - c[1]) / 4))
      for (let k = 0; k < parts; k++) {
        let px = c[0] + (q[0] - c[0]) * k / parts, pz = c[1] + (q[1] - c[1]) * k / parts
        if (Math.hypot(px - x, pz - z) <= r) out.push([px, pz, Math.max(room(n), room(Math.min(n + 1, path.length - 1)))])
      }
    })
  })
  return out
}
const vroCovered = (x, z, d, law) => d < 1.1 || vroDice(x, z, 7) < 100 * law.full
// The heights of a road along its line: never steeper than VRO.slope, as near to the ground as that allows.
// far: the way walked at each point; ground: the height of the ground there, or null; ends: the heights already laid, or null
function vroProfile(far, ground, ends) {
  const last = far.length - 1
  return far.map((d, i) => {
    let high = null, low = null
    ground.forEach((g, k) => {
      if (g === null) return
      let way = Math.abs(far[k] - d) * VRO.slope
      if (high === null || g - way > high) high = g - way
      if (low === null || g + way < low) low = g + way
    })
    if (high === null) return null
    let y = (high + low) / 2
    ;[[0, ends[0]], [last, ends[1]]].forEach(o => {
      if (o[1] === null) return
      let way = Math.abs(far[o[0]] - d) * VRO.slope
      y = Math.max(o[1] - way, Math.min(o[1] + way, y))
    })
    return Math.round(y)
  })
}

// ---------- the store: 'people:x,z,way' -> 0 (no road) or { p: path, d: '0110' } (0: to do, 2: the corner has its place, 1: laid, 3: laid with a hole) ----------
let vroAll = null, vroDirty = false
const vroLoad = s => vroAll || (vroAll = vcoRead(longLoad(s.persistentData, VRO_KEY)))
function vroSave(s) {
  if (!vroDirty) return
  longSave(s.persistentData, VRO_KEY, JSON.stringify(vroAll))
  vroDirty = false
}

// ---------- the villages of the world ----------
const vroSites = {}, vroSets = {}
function vroSet(level, h) {
  if (!vroSets[h]) vroSets[h] = level.registryAccess().registryOrThrow(ArkRegistries.STRUCTURE_SET).get(ArkRL.parse(VRO_WORLDS[h].set))
  return vroSets[h]
}
// the village of this square of the grid of its set: [x, z] in blocks, or null
function vroSite(level, h, rx, rz) {
  const id = h + rx + ',' + rz
  if (vroSites[id] !== undefined) return vroSites[id]
  const set = vroSet(level, h), place = set.placement(), state = level.getChunkSource().getGeneratorState(), n = Number(place.spacing())
  const at = place.getPotentialStructureChunk(state.getLevelSeed(), rx * n, rz * n), x = Number(at.x), z = Number(at.z)
  let there = false
  if (place.isStructureChunk(state, x, z)) set.structures().forEach(o => {
    if (!there && String(level.structureManager().checkStructurePresence(at, o.structure().value(), place, false)) != 'START_NOT_PRESENT') there = true
  })
  return vroSites[id] = there ? [x * 16 + 8, z * 16 + 8] : null
}

// ---------- the look: which roads are near the players ----------
const vroWork = []   // roads to search
let vroJob = null, vroSlow = 0, vroHeavy = 0, vroAt = ''
function vroLook(s, men) {
  const all = vroLoad(s)
  Object.keys(VRO_WORLDS).forEach(h => {
    const dim = VCO_PEOPLES[h].dim, here = men.filter(p => String(p.level.dimension) == dim)
    if (!here.length) return
    const level = s.getLevel(dim), n = Number(vroSet(level, h).placement().spacing()) * 16
    here.forEach(p => {
      let cx = Math.floor(p.x / n), cz = Math.floor(p.z / n)
      for (let rx = cx - 1; rx <= cx + 1; rx++) for (let rz = cz - 1; rz <= cz + 1; rz++) for (let way = 0; way < (VRO_WORLDS[h].corners ? 4 : 2); way++) {
        let k = h + ':' + rx + ',' + rz + ',' + way
        if (all[k] !== undefined || vroDice(rx, rz, way) >= VRO.chance || vroWork.some(o => o.k == k) || (vroJob && vroJob.k == k)) continue
        let a = vroSite(level, h, rx, rz), b = a && vroSite(level, h, rx + VRO_WAYS[way][0], rz + VRO_WAYS[way][1])
        if (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) > VRO.far * 16) { all[k] = 0; vroDirty = true; continue }
        if (vroOff([p.x, p.z], a, b) < VRO.near && Object.keys(all).length < VRO.most * 4) vroWork.push({ k: k, h: h, a: a, b: b })
      }
    })
  })
  vroSave(s)
}
function vroThink(s) {
  if (!vroJob) {
    let o = vroWork.shift()
    if (!o) return
    vroJob = o
    vroJob.j = vroSearch(o.a, o.b)
  }
  const level = s.getLevel(VCO_PEOPLES[vroJob.h].dim), src = level.getChunkSource(), gen = src.getGenerator(), rnd = src.randomState(), sea = Number(gen.getSeaLevel())
  const height = (x, z) => { const y = Number(gen.getBaseHeight(x, z, $Hauteur.WORLD_SURFACE_WG, level, rnd)); return y <= sea ? null : y }
  const from = Date.now()
  let done = false
  while (!done && Date.now() - from < VRO.ms) done = vroStep(vroJob.j, height)
  vroSlow = Math.max(vroSlow, Date.now() - from)
  if (!done) return
  const path = vroJob.j.path
  vroLoad(s)[vroJob.k] = path ? { p: vroPack(path), d: path.map(() => '0').join('') } : 0
  vroDirty = true
  vroJob = null
}

// ---------- laying ----------
const $VroBlocks = Java.loadClass('net.minecraft.core.registries.BuiltInRegistries').BLOCK, vroStates = {}
const vroState = id => vroStates[id] || (vroStates[id] = $VroBlocks.get(ArkRL.parse(id)).defaultBlockState())
const vroId = st => String($VroBlocks.getKey(st.getBlock()))
const vroBends = {}   // the open roads, unpacked
const vroPath = (k, e) => vroBends[k] || (vroBends[k] = vroOpen(e.p))
// for whoever needs bare ground that stays bare (dune_siege.js)
function vroNearby(s, dim, x, z, r) {
  const all = vroLoad(s)
  return vroNear(Object.keys(all).filter(k => all[k] && all[k].p && VCO_PEOPLES[k.split(':')[0]].dim == dim).map(k => [vroPath(k, all[k]), all[k].d]), x, z, r)
}
// the plot of a siege is given back as it was: a road waits until then
const vroHeld = (s, h, c) => VCO_PEOPLES[h].dim == 'dune:arrakis' && typeof sgeHolds == 'function' && sgeHolds(s, c[0], c[1], 24)
// one bend near a player, if there is one. true: something was laid
function vroLay(s, men) {
  const all = vroLoad(s)
  return Object.keys(all).some(k => {
    const e = all[k]
    if (!e || !e.p || !(/[02]/).test(e.d)) return false
    const h = k.split(':')[0], law = VRO_WORLDS[h]
    vroAt = k
    if (!law) return false
    const here = men.filter(p => String(p.level.dimension) == VCO_PEOPLES[h].dim)
    if (!here.length) return false
    const path = vroPath(k, e), level = here[0].level
    const mark = (n, c) => { e.d = e.d.substring(0, n) + c + e.d.substring(n + 1) }
    // a bend is laid once its corner and the two beside it have their place: they do not move any more
    const set = n => n < 0 || n >= path.length || e.d.charAt(n) != '0'
    let i = path.findIndex((c, n) => e.d.charAt(n) == '2' && set(n - 1) && set(n + 1) && vcoLand(level, c[0], c[1], 1) && !vroHeld(s, h, c))
    if (i >= 0) {
      mark(i, vroDraw(level, law, path, i, n => n >= 0 && n < path.length && '13'.indexOf(e.d.charAt(n)) >= 0) ? '1' : '3')
    } else {
      i = path.findIndex((c, n) => e.d.charAt(n) == '0' && here.some(p => Math.hypot(p.x - c[0], p.z - c[1]) < VRO.sight) && vcoLand(level, c[0], c[1], 3) && !vroHeld(s, h, c))
      if (i < 0) return false
      vroPlace(level, law, path, i)
      e.p = vroPack(path)
      mark(i, '2')
    }
    vroDirty = true
    return true
  })
}
// the boxes of everything the world built around here, and the top of each: what lies deep underground does not stop a road
function vroBuilt(level, x, z) {
  const boxes = []
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    let chunk = vcoChunk(level, (x >> 4) + i, (z >> 4) + j)
    if (chunk == null || chunk.getAllReferences().isEmpty()) continue
    level.structureManager()['startsForStructure(net.minecraft.world.level.ChunkPos,java.util.function.Predicate)'](chunk.getPos(), o => true).forEach(start => {
      start.getPieces().forEach(piece => { let b = piece.getBoundingBox(); boxes.push([Number(b.minX()) - 1, Number(b.minZ()) - 1, Number(b.maxX()) + 1, Number(b.maxZ()) + 1, Number(b.maxY())]) })
    })
  }
  return boxes
}
// what may be done with the columns round a corner
function vroLand(level, law, c) {
  const built = vroBuilt(level, c[0], c[1]), lived = {}, tops = {}
  const free = (x, z) => {
    const id = (x >> 4) + ',' + (z >> 4)
    if (lived[id] === undefined) {
      let chunk = vcoChunk(level, x >> 4, z >> 4), col = townMgr().getColonyByPosFromWorld(level, new ArkPos(x, 64, z))
      lived[id] = chunk == null || Number(chunk.getInhabitedTime()) > VRO.lived || (col != null && !vcoOwned(col))
    }
    if (lived[id]) return false
    let near = built.filter(b => x >= b[0] && x <= b[2] && z >= b[1] && z <= b[3])
    return !near.length || !near.some(b => b[4] > Number(level.getHeight('motion_blocking_no_leaves', x, z)) - 6)
  }
  // the top of the ground under plants, or null when it is not natural ground
  const ground = (x, z) => {
    const id = x + ',' + z
    if (tops[id] !== undefined) return tops[id]
    let y = Number(level.getHeight('motion_blocking_no_leaves', x, z)) - 1, at = new ArkPos(x, y, z), what = vroId(level.getBlockState(at))
    for (let n = 0; n < 3 && what == 'minecraft:cactus'; n++) { y--; at = at.below(); what = vroId(level.getBlockState(at)) }
    return tops[id] = (law.ground.indexOf(what) >= 0 || law.way.indexOf(what) >= 0) && level.getFluidState(at.above()).isEmpty() ? y : null
  }
  // the same, over loose rock too
  const top = (x, z) => {
    const y = ground(x, z), high = Number(level.getHeight('motion_blocking_no_leaves', x, z)) - 1
    return y !== null ? y : VRO_ROCK.indexOf(vroId(level.getBlockState(new ArkPos(x, high, z)))) >= 0 ? high : null
  }
  return { free: free, ground: ground, top: top }
}
function vroPlace(level, law, path, i) {
  const land = vroLand(level, law, path[i])
  path[i] = vroAside(path, i, (x, z) => land.ground(x, z) === null || !land.free(x, z))
}
// true: whole, a walker crosses this bend. laid(n): the bend n has its road already
function vroDraw(level, law, path, i, laid) {
  const line = vroBend(path, i), columns = vroColumns(line), land = vroLand(level, law, path[i]), free = land.free, ground = land.ground
  const far = [0], at = line.map(p => [Math.floor(p[0]), Math.floor(p[1])]), last = line.length - 1
  for (let n = 1; n <= last; n++) far.push(far[n - 1] + Math.hypot(line[n][0] - line[n - 1][0], line[n][1] - line[n - 1][1]))
  const raw = at.map(p => ground(p[0], p[1])), tops = vroProfile(far, raw, [laid(i - 1) ? raw[0] : null, laid(i + 1) ? raw[last] : null]), done = {}
  Object.keys(columns).forEach(k => {
    const xz = k.split(',').map(Number), x = xz[0], z = xz[1], y = land.top(x, z)
    if (y === null || !free(x, z)) return
    const top = tops[columns[k][1]]
    if (top === null || Math.abs(top - y) > VRO.dig || (top == y && !vroCovered(x, z, columns[k][0], law))) return
    for (let up = Math.max(top, y) + 3; up > top; up--) {
      let pos = new ArkPos(x, up, z), st = level.getBlockState(pos)
      if (!st.isAir() && (up <= y || st.canBeReplaced() || VRO_ROCK.indexOf(vroId(st)) >= 0)) level.setBlock(pos, vroState('minecraft:air'), 18)
    }
    for (let up = y; up < top; up++) level.setBlock(new ArkPos(x, up, z), vroState(law.fill), 18)
    level.setBlock(new ArkPos(x, top, z), vroState(law.way[vroDice(x, z, 11) % law.way.length]), 18)
    done[k] = true
  })
  const ends = [path[0], path[path.length - 1]]
  const whole = at.every((p, n) => done[p[0] + ',' + p[1]] || (!free(p[0], p[1]) && ends.some(o => Math.hypot(p[0] - o[0], p[1] - o[1]) < VRO.inside)))
  vroPost(level, law, path, i, line, free, ground)
  return whole
}
function vroPost(level, law, path, i, line, free, ground) {
  if (i % law.posts || i == 0 || i == path.length - 1) return
  // a post beside the road, on one side then the other
  const m = line[16], n = line[17], l = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1, side = (i / law.posts) % 2 ? 3 : -3
  const x = Math.floor(m[0] - (n[1] - m[1]) / l * side), z = Math.floor(m[1] + (n[0] - m[0]) / l * side), y = ground(x, z)
  if (y === null || !free(x, z)) return
  if (law.post.some((b, up) => !level.getBlockState(new ArkPos(x, y + 1 + up, z)).canBeReplaced())) return
  law.post.forEach((b, up) => level.setBlock(new ArkPos(x, y + 1 + up, z), vroState(b), 18))
}
// The roads, for whoever travels them (caravans): [{ key, people, dim, path: [[x, z]], from, to, laid, whole }]. laid: every bend is there;
// whole: laid, and nothing stops a walker. from, to: the keys of their villages in vcoLoad, or null while nobody has been there
function vroList(s) {
  const all = vroLoad(s), towns = vcoLoad(s)
  return Object.keys(all).filter(k => all[k] && all[k].p).map(k => {
    const h = k.split(':')[0], path = vroOpen(all[k].p)
    const town = c => Object.keys(towns).find(o => vcoKind(o) && vcoKind(o).h == h && Math.hypot(towns[o].x - c[0], towns[o].z - c[1]) < 40) || null
    return { key: k, people: h, dim: VCO_PEOPLES[h].dim, path: path, from: town(path[0]), to: town(path[path.length - 1]), laid: !(/[02]/).test(all[k].d), whole: (/^1+$/).test(all[k].d) }
  })
}
// a colony of the villages, not of a player
const vcoOwned = col => Object.keys(VCO_PEOPLES).some(h => VCO_PEOPLES[h].owner == String(col.getPermissions().getOwner()))

ServerEvents.tick(e => {
  const s = e.server, t = s.getTickCount()
  const look = t % VRO.scan == 71, lay = t % VRO.every == 1
  if (!look && !lay && !vroJob && !vroWork.length) return
  if (!vilOn(s)) return
  try {
    if (look) vroLook(s, joueurs(s))
    else if (lay && !vcoSteps) {
      let from = Date.now()
      vroLay(s, joueurs(s))
      vroHeavy = Math.max(vroHeavy, Date.now() - from)
    }
    else vroThink(s)
  } catch (err) {
    console.error('[dune] a road was given up: ' + err)
    let k = vroJob ? vroJob.k : vroAt
    if (k) { vroLoad(s)[k] = 0; vroDirty = true }
    vroJob = null
    vroAt = ''
  }
})
