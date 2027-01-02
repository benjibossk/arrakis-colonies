// The siege of a strongpoint, in the game: the plot, the blocks set down, the assault, the ground given back.
// The rules are in dune_siege_engine.js, read AFTER this file: its names are only used inside functions.
// docs/LIVING_STORY.md, section 6.14. Closed until an operator writes /dune_siege on.
//
// What the script may change in the world: air put in place of a block of the list (dune_siege_blocks), a block of the list
// put back where it stood, and the bricks of the trial of an operator. Nothing else, ever.

const SGE_SESSION = 'sges' + Math.floor(Math.random() * 1e9) // a soldier without it was left by a restart
const SGE_AT_HAND = 64, SGE_AROUND = 96   // blocks from the middle: a player who fights, a player who is there
const SGE_KEPT = 48 * 3600 * 1000         // a plot its holder has not come back to for two real days is given back
const SGE_OPS = 2
// live: the assault under way, never written down: after a restart there is none, and none begins by itself
const sgeMem = { read: false, st: null, bad: false, blocks: {}, ground: null, dirty: false, live: null, clock: 0, summoning: false, confirm: {}, shown: {}, looked: {}, wait: 0, told: '', slow: 0 }

// ---------- saved data ----------
// dune_siege: the state; dune_siege_blocks: { "x,y,z": [kind, 2 for a double slab, gone] } on the square, gone: the state it had when
// the army broke it. A text over 65535 bytes is not saved by the game: the kinds are numbers, the heights one figure each
function sgeLoad(s) {
  if (sgeMem.read) return sgeMem.st
  sgeMem.read = true
  try {
    sgeMem.st = frontJson(s, 'dune_siege', null)
    sgeMem.blocks = frontJson(s, 'dune_siege_blocks', {})
    let g = frontJson(s, 'dune_siege_ground', null)
    sgeMem.ground = g ? { low: g.low.split('').map(c => g.base + Number(c)), plants: g.plants, tall: g.tall || [] } : null
  } catch (err) {
    // never written over: somebody has to look at it
    sgeMem.bad = true
    sgeMem.st = null
    console.error('[dune] siege not read, it stays closed: ' + err)
  }
  return sgeMem.st
}
// dune_siege_log: only for the play log, no rule reads it. The siege has no field the log knows, and its state is gone once
// the ground is given back. Written when it changes; the trials of an operator are left out
function sgeLog(s, end, lost) {
  try {
    let st = sgeMem.st, old = s.persistentData.getString('dune_siege_log'), log = old ? JSON.parse(old) : {}
    // 'run' and 'fight' are the two states the log watches for a siege that does not move any more
    log.run = st && !st.robot ? { id: st.doctrine || 'none', state: st.phase == 'raise' ? 'run' : st.phase == 'assault' ? 'fight' : st.phase, step: st.bait ? 'spice ' + st.bait.n : 'no spice' } : null
    if (end && log.run) {
      let kind = lost ? 'lost' : 'done'
      if (!log[kind]) log[kind] = {}
      log[kind][end] = Date.now()
    }
    let now = JSON.stringify(log)
    if (now != old && (old || log.run)) s.persistentData.putString('dune_siege_log', now)
  } catch (err) { console.warn('[dune] siege not told to the play log: ' + err) }
}
function sgePut(s) {
  if (sgeMem.bad) return
  sgeMem.dirty = false
  sgeLog(s)
  if (!sgeMem.st) {
    Array.from(['dune_siege', 'dune_siege_blocks', 'dune_siege_ground']).forEach(k => s.persistentData.putString(k, ''))
    return
  }
  frontKeep(s, 'dune_siege', sgeMem.st)
  frontKeep(s, 'dune_siege_blocks', sgeMem.blocks)
}
function sgePutGround(s, g) {
  sgeMem.ground = { low: g.low, plants: g.plants, tall: g.tall }
  frontKeep(s, 'dune_siege_ground', { base: g.base, low: g.low.map(y => String(y - g.base)).join(''), plants: g.plants, tall: g.tall })
}
const sgePast = s => frontJson(s, 'dune_siege_past', {})
// the men who would come if the holder called the assault now, alone
const sgeExpected = (s, st) => sgeMen(sgeCount(frontScale(1).waves, FRONT_DIFFICULTY[difficultyName(s)]), sgePast(s)[st.owner], st.posts.length)
const sgeOpen = s => s.persistentData.getBoolean('dune_siege_on') == true
const sgeMid = st => ({ dim: FRONT_DIM, x: st.x + SGE_HEART, z: st.z + SGE_HEART })
const sgeNo = (p, key, a, b) => { p.tell(TR('sge.no.' + key, a === undefined ? '' : a, b === undefined ? '' : b).color('red')); return false }
const sgeMine = (st, p) => !!st && !st.robot && st.owner == frontId(p)
const sgeClose = (s, st, far) => joueurs(s).filter(p => p.isAlive() == true && frontFar(p, sgeMid(st).x, sgeMid(st).z) <= far)
const sgeDir = k => TR('op.dir.' + SGE_SIDE_NAMES[k])

// ---------- the ground ----------
// Is this point within d blocks of the square? Used by what moves the ground elsewhere: worms, camps, moss, digs, pistons
function sgeHolds(s, x, z, d) {
  let st = sgeLoad(s)
  return !!st && x >= st.x - d && z >= st.z - d && x < st.x + SGE_WIDE + d && z < st.z + SGE_WIDE + d
}
const sgePoints = s => { let st = sgeLoad(s); return st ? [{ x: st.x + SGE_HEART, z: st.z + SGE_HEART, owner: '', post: true }] : [] }
// Every chunk of the square is loaded
function sgeReady(s, st) {
  for (let x = 0; x < SGE_WIDE + 15; x += 8) for (let z = 0; z < SGE_WIDE + 15; z += 8) {
    if (!opsLoaded(s, { dim: FRONT_DIM, x: st.x + Math.min(x, SGE_WIDE - 1), z: st.z + Math.min(z, SGE_WIDE - 1) })) return false
  }
  return true
}
function sgeForce(s, st, on) {
  if (!!st.forced == on) return
  frontRun(s, `forceload ${on ? 'add' : 'remove'} ${st.x} ${st.z} ${st.x + SGE_WIDE - 1} ${st.z + SGE_WIDE - 1}`)
  st.forced = on
  sgeMem.dirty = true
}
// Does a road between villages cross a plot with this corner, now or later? It is laid bend by bend, when somebody comes near:
// a plot bare a moment ago would be refused, or cut in two. Answers for every plot within `far` of this one
function sgeRoads(s, x, z, far) {
  if (typeof vroNearby != 'function') return () => false
  const near = vroNearby(s, FRONT_DIM, x + SGE_HEART, z + SGE_HEART, far * 1.5 + SGE_WIDE + 20)
  return (px, pz) => near.some(q => q[0] >= px - q[2] && q[1] >= pz - q[2] && q[0] < px + SGE_WIDE + q[2] && q[1] < pz + SGE_WIDE + q[2])
}
// Why no plot may be here: '' when it may. What cannot be read counts as a refusal. x, z: the corner of the square
function sgeKeepOff(s, x, z) {
  const level = frontLevel(s), last = SGE_WIDE - 1, points = []
  const off = q => Math.hypot(Math.max(0, x - q.x, q.x - x - last), Math.max(0, z - q.z, q.z - z - last))
  try {
    FrontColonies.getInstance().getColonies(level).forEach(c => { points.push({ x: Number(c.getCenter().getX()), z: Number(c.getCenter().getZ()) }) })
    outpostPoints(s).forEach(q => points.push(q))
    points.push(duneOrigin(s))
    if (points.some(q => !(off(q) >= SGE_KEEP_OFF))) return 'home'
    if (landNear(s, x + SGE_HEART, z + SGE_HEART, SGE_KEEP_OFF + SGE_HEART)) return 'home'
    let claims = ImmClaims.api()
    if (claims.isManagerLoaded() != true) return 'home'
    let all = claims.getManager()
    for (let cx = (x - SGE_KEEP_OFF) >> 4; cx <= (x + last + SGE_KEEP_OFF) >> 4; cx++) for (let cz = (z - SGE_KEEP_OFF) >> 4; cz <= (z + last + SGE_KEEP_OFF) >> 4; cz++) {
      if (all.getChunk(new ImmChunkPos(level, new FrontPos(cx * 16 + 8, 64, cz * 16 + 8))) != null) return 'home'
    }
  } catch (err) {
    console.warn('[dune] siege: homes not read, refused: ' + err)
    return 'home'
  }
  let fights = [], front = frontSite(s), field = battleSite(s)
  if (front) fights.push(front)
  if (field) battlePoints(field).forEach(q => fights.push(q))
  landsOps(s).filter(q => !!q.site).forEach(q => fights.push(q.site))
  if (fights.some(q => off(q) < SGE_KEEP_OFF)) return 'war'
  if (frtHolds(s, FRONT_DIM, x + SGE_HEART, z + SGE_HEART)) return 'war'
  if (frtLoad(s).runs.concat(frtLoad(s).trash).some(run => run.dim == FRONT_DIM && off(run) < 100)) return 'war'
  if (landsHomes(level)({ x: x + SGE_HEART, z: z + SGE_HEART })) return 'place'
  if (sgeRoads(s, x, z, 0)(x, z)) return 'road'
  return ''
}
// The bare ground as it is, column by column. { no } when it does not suit
// Ore that shows at the surface is ground like the rest. A cactus is not: the surveyor takes it away and plants it again
const SGE_ORE = /_ore$/, SGE_CACTUS = 'minecraft:cactus', SGE_CACTUS_HIGH = 6
function sgeSurvey(s, x, z) {
  let low = [], plants = {}, tall = [], base = 1e9, top = -1e9
  for (let dz = 0; dz < SGE_WIDE; dz++) for (let dx = 0; dx < SGE_WIDE; dx++) {
    let y = opsHigh(s, { dim: FRONT_DIM }, x + dx, z + dz), cactus = 0
    while (cactus < SGE_CACTUS_HIGH && opsBlockId(s, FRONT_DIM, x + dx, y - 1, z + dz) == SGE_CACTUS) { y--; cactus++ }
    if (cactus) tall.push([sgeAt(dx, dz), y, cactus])
    low.push(y)
    base = Math.min(base, y)
    top = Math.max(top, y)
    if (top - base > SGE_SLOPE) return { no: 'steep' }
    // the salt pans and their ridges are smooth and natural all the same, by the rule of the forts (dune_fort.js)
    let under = frtSoil(s, FRONT_DIM, x + dx, y, z + dz)
    if (under == FRT_PANS ? !frtPanned(s, FRONT_DIM, x + dx, y, z + dz) : !(FRT_NATURAL.test(under) || SGE_ORE.test(under)) || FRT_BUILT.test(under)) return { no: 'built', of: under }
    for (let up = cactus; up < 2; up++) {
      let id = opsBlockId(s, FRONT_DIM, x + dx, y + up, z + dz)
      if (FRT_AIR.indexOf(id) >= 0) continue
      // a plant one block high stays where it is
      if (up > 0 || !FRT_PLANTS.test(id) || /tall/.test(id)) return { no: 'built', of: id }
      plants[sgeAt(dx, dz)] = id
    }
  }
  return { low: low, base: base, plants: plants, tall: tall }
}
// The cactuses of the plot, taken away from the top down (nothing drops) or planted again from the ground up
function sgeCactus(s, st, back) {
  sgeMem.ground.tall.forEach(q => {
    let x = st.x + q[0] % SGE_WIDE, z = st.z + Math.floor(q[0] / SGE_WIDE)
    for (let n = 0; n < q[2]; n++) {
      if (back) frontRun(s, `setblock ${x} ${q[1] + n} ${z} ${SGE_CACTUS} keep`)
      else frontRun(s, `setblock ${x} ${q[1] + q[2] - 1 - n} ${z} minecraft:air`)
    }
  })
}
// The sides from which a man reaches the middle of the bare ground
function sgeSidesOf(low) {
  let f = sgeField(sgeMap(low, []), sgeHeartOf(low), false)
  return [0, 1, 2, 3].filter(k => sgeMuster(f, k) != null)
}
// The nearest plot that would do around this one, among the loaded chunks: heights every few blocks first, then the whole
// survey for the few that look level. Returns the middle { x, z, far }, or null
const SGE_LOOK = 128, SGE_LOOK_STEP = 8, SGE_LOOK_TRIES = 6, SGE_LOOK_MS = 300   // no longer than this: the server waits meanwhile
function sgeFlat(s, x, z, why) {
  const highs = {}, lived = landsHomes(frontLevel(s)), road = sgeRoads(s, x, z, SGE_LOOK)
  const high = (a, b) => {
    let k = a + ',' + b
    if (highs[k] === undefined) highs[k] = opsLoaded(s, { dim: FRONT_DIM, x: a, z: b }) ? opsHigh(s, { dim: FRONT_DIM }, a, b) : null
    return highs[k]
  }
  const level = q => {
    let base = 1e9, top = -1e9
    for (let dz = 0; dz < SGE_WIDE; dz += SGE_LOOK_STEP) for (let dx = 0; dx < SGE_WIDE; dx += SGE_LOOK_STEP) {
      let y = high(q.x + dx, q.z + dz)
      if (y === null) return false
      base = Math.min(base, y)
      top = Math.max(top, y)
      if (top - base > SGE_SLOPE) return false
    }
    return true
  }
  let spots = [], tries = 0, from = Date.now()
  for (let dx = -SGE_LOOK; dx <= SGE_LOOK; dx += SGE_LOOK_STEP) for (let dz = -SGE_LOOK; dz <= SGE_LOOK; dz += SGE_LOOK_STEP) {
    if (dx || dz) spots.push({ x: x + dx, z: z + dz, far: Math.hypot(dx, dz) })
  }
  spots.sort((a, b) => a.far - b.far)
  for (let i = 0; i < spots.length && tries < SGE_LOOK_TRIES && Date.now() - from < SGE_LOOK_MS; i++) {
    let q = spots[i]
    if (road(q.x, q.z) || !level(q) || !sgeReady(s, q) || lived({ x: q.x + SGE_HEART, z: q.z + SGE_HEART })) continue
    tries++
    let g = sgeSurvey(s, q.x, q.z), no = g.no || (sgeSidesOf(g.low).length ? sgeKeepOff(s, q.x, q.z) : 'sides')
    if (!no) return { x: q.x + SGE_HEART, z: q.z + SGE_HEART, far: Math.round(q.far) }
    if (why) why.push(no + (g.of ? ' ' + g.of : ''))
  }
  return null
}
// The plot named is good to the block: whoever walks there and stops a few blocks away means that one
const SGE_SHOWN = 8
// a refusal for the ground says where to go instead
function sgeNoGround(s, p, key, x, z) {
  sgeNo(p, key, key == 'steep' ? SGE_SLOPE : '')
  const id = frontId(p)
  // the search reads many blocks: not at every press of the button
  if (sgeMem.looked[id] !== undefined && sgeMem.clock - sgeMem.looked[id] < 5) return false
  sgeMem.looked[id] = sgeMem.clock
  const q = sgeFlat(s, x, z)
  if (q) sgeMem.shown[id] = q
  p.tell((q ? TR('sge.flat', q.x, q.z, q.far) : TR('sge.flat.none')).color('yellow'))
  return false
}
// what goes with a plot once its side is known: the secrets, the stores, the place of the fact
function sgeSeal(st, low) {
  const at = sgeScoutAt(st.side, st.num)
  st.secret = sgeSecret(st.num, st.side)
  st.stores = sgeStoresOn(low)
  st.scout = [st.x + SGE_HEART + at.x, st.z + SGE_HEART + at.z]
}
const sgeNew = (x, z, g, side, doctrine) => ({ x: x, z: z, side: side, doctrine: doctrine, posts: [], ids: [], states: [], count: {}, forced: false, num: Math.floor(Math.random() * 1e6) })

function sgeRent(s, p) {
  if (!sgeOpen(s)) { p.tell(TR('front.closed').color('red')); return false }
  let st = sgeLoad(s)
  if (sgeMem.bad) return sgeNo(p, 'broken')
  if (st) return sgeMine(st, p) ? sgeNo(p, 'have') : sgeNo(p, 'taken')
  if (String(p.level.dimension) != FRONT_DIM) return sgeNo(p, 'planet')
  const id = frontId(p), past = sgePast(s)[id]
  // the holder of seven comes back for the stakes only (dune_siege_stake.js)
  const left = sgeNextDoctrine(past), next = left || (typeof prvOpen == 'function' && prvOpen(s) ? 'mass' : null)
  if (!next) return sgeNo(p, 'done')
  if (dvCount(p, 'dune:solari') < SGE_LEASE) return sgeNo(p, 'solari', SGE_LEASE)
  const shown = sgeMem.shown[id], there = shown && Math.hypot(shown.x + 0.5 - p.x, shown.z + 0.5 - p.z) <= SGE_SHOWN
  const x = (there ? shown.x : Math.floor(p.x)) - SGE_HEART, z = (there ? shown.z : Math.floor(p.z)) - SGE_HEART
  if (!sgeReady(s, { x: x, z: z })) return sgeNo(p, 'far')
  const off = sgeKeepOff(s, x, z)
  if (off == 'place' || off == 'road') return sgeNoGround(s, p, off, x, z)
  if (off) return sgeNo(p, off, SGE_KEEP_OFF)
  const g = sgeSurvey(s, x, z)
  if (g.no) {
    console.info(`SIEGE plot refused at ${x} ${z}: ${g.no} ${g.of || ''}`)
    return sgeNoGround(s, p, g.no, x, z)
  }
  const sides = sgeSidesOf(g.low)
  if (!sides.length) return sgeNoGround(s, p, 'steep', x, z)
  dvTake(p, 'dune:solari', SGE_LEASE, 'siege')
  st = sgeNew(x, z, g, sides[Math.floor(Math.random() * sides.length)], next)
  sgeSeal(st, g.low)
  st.phase = 'build'
  st.only = !left
  st.owner = id
  st.name = String(p.username)
  st.house = String(getFaction(p) || '')
  st.seen = Date.now()
  sgeMem.st = st
  sgeMem.blocks = {}
  sgePutGround(s, g)
  sgePut(s)
  sgeCactus(s, st, false)
  console.info(`SIEGE rent ${st.num} at ${x} ${z}`)
  p.tell(TR('sge.rented').color('gold'))
  sgeCard(s, p)
  return true
}

// ---------- the blocks set down and taken up ----------
// { st, x, y, z, i } on the square, or null
function sgeTouch(s, block) {
  let st = sgeLoad(s)
  if (!st || String(block.level.dimension) != FRONT_DIM) return null
  let x = Number(block.x) - st.x, z = Number(block.z) - st.z
  return x < 0 || z < 0 || x >= SGE_WIDE || z >= SGE_WIDE ? null : { st: st, x: x, y: Number(block.y), z: z, i: sgeAt(x, z) }
}
function sgeId(st, id) {
  let k = st.ids.indexOf(id)
  return k >= 0 ? k : st.ids.push(id) - 1
}
const sgeInHand = (p, id) => [p.mainHandItem, p.offHandItem].some(it => !!it && String(it.id) == id)
// Why this block may not be set down, or ''
function sgeWrong(at, block, p) {
  let id = String(block.id), key = at.x + ',' + at.y + ',' + at.z
  if (!p || !sgeMem.ground || sgeMem.arm) return 'phase'
  let no = sgeRefuse(at.st.phase, at, sgeMem.ground.low[at.i], Object.keys(sgeMem.blocks).length)
  if (no) return no
  if (sgeMem.ground.plants[at.i] && at.y == sgeMem.ground.low[at.i]) return 'plant'
  // what it costs is what is given back: the block must be the item in the hand, one for one
  if (!sgeAllowed(id, block.blockState.blocksMotion() == true, block.entity != null) || !sgeInHand(p, id)) return 'kind'
  // the other half of a slab
  if (sgeMem.blocks[key] && at.st.ids[sgeMem.blocks[key][0]] != id) return 'kind'
  return ''
}
BlockEvents.placed(e => {
  let at = e.server ? sgeTouch(e.server, e.block) : null
  if (!at) return
  let no = sgeWrong(at, e.block, e.player)
  if (no) { opsHandsOff(e.player, 'sge.block.' + no); e.cancel(); return }
  let key = at.x + ',' + at.y + ',' + at.z
  sgeMem.blocks[key] = [sgeId(at.st, String(e.block.id)), sgeMem.blocks[key] ? 2 : 1, 0]
  sgeMem.dirty = true
})
BlockEvents.broken(e => {
  let at = e.server ? sgeTouch(e.server, e.block) : null
  if (!at) return
  let key = at.x + ',' + at.y + ',' + at.z
  if (at.st.phase != 'build' || sgeMem.arm || !e.player || !sgeMem.blocks[key]) { opsHandsOff(e.player, at.st.phase == 'build' ? 'sge.block.ground' : 'sge.block.phase'); e.cancel(); return }
  delete sgeMem.blocks[key]
  sgeMem.dirty = true
})
// what changes the ground with a click: a path, a field, a flame, a stripped log
BlockEvents.rightClicked(e => {
  if (!e.server || !e.player || !sgeTouch(e.server, e.block)) return
  if ([e.player.mainHandItem, e.player.offHandItem].some(it => !!it && /(hoe|shovel|axe|bone_meal|flint_and_steel|fire_charge|honeycomb|shears|brush|bucket)$/.test(String(it.id)))) e.cancel()
})
Array.from(['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket']).forEach(id => ItemEvents.rightClicked(id, e => {
  if (e.server && String(e.level.dimension) == FRONT_DIM && sgeHolds(e.server, e.player.x, e.player.z, 8)) e.cancel()
}))
LevelEvents.beforeExplosion(e => {
  let s = e.level.getServer()
  if (s && String(e.level.dimension) == FRONT_DIM && sgeHolds(s, e.x, e.z, 8)) e.cancel()
})

// ---------- the hired men ----------
function sgePost(s, p) {
  let st = sgeLoad(s)
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (st.phase != 'build' || sgeMem.arm) return sgeNo(p, 'phase')
  let at = [Math.floor(p.x) - st.x, Math.floor(p.y + 0.51), Math.floor(p.z) - st.z] // on a slab the feet are half a block lower
  if (String(p.level.dimension) != FRONT_DIM || !sgeInPlot(at[0], at[2])) return sgeNo(p, 'outside')
  if (st.posts.length >= SGE_POSTS) return sgeNo(p, 'posts', SGE_POSTS)
  if (st.posts.some(q => q[0] == at[0] && q[2] == at[2])) return sgeNo(p, 'same')
  if (!sgeStand(sgeMap(sgeMem.ground.low, sgeWalls(st)), sgeAt(at[0], at[2]), at[1])) return sgeNo(p, 'stand')
  if (dvCount(p, 'dune:solari') < SGE_HIRE) return sgeNo(p, 'solari', SGE_HIRE)
  dvTake(p, 'dune:solari', SGE_HIRE, 'siege')
  if (typeof sghHired == 'function') sghHired(st, at) // dune_siege_hold.js
  st.posts.push(at)
  sgePut(s)
  p.tell(TR('sge.post', st.posts.length, SGE_POSTS).color('green'))
  if (!st.bait) p.tell(TR('sge.match', sgeExpected(s, st)).color('gray'))
  return true
}
function sgeUnpost(s, p) {
  let st = sgeLoad(s)
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (st.phase != 'build' || sgeMem.arm) return sgeNo(p, 'phase')
  let best = -1, far = 3
  st.posts.forEach((q, i) => { let d = Math.hypot(q[0] + 0.5 - p.x + st.x, q[2] + 0.5 - p.z + st.z); if (d < far && Math.abs(q[1] - p.y) < 3) { far = d; best = i } })
  if (best < 0) return sgeNo(p, 'nopost')
  if (typeof sghFired == 'function') sghFired(st, st.posts[best])
  st.posts.splice(best, 1)
  sgePut(s)
  if (!st.fought) fieldGive(s, st.owner, 'dune:solari', SGE_HIRE, 'back.siege')
  p.tell(TR('sge.unpost', st.posts.length, SGE_POSTS).color('green'))
  return true
}

// ---------- the assault ----------
const sgeCell = key => key.split(',').map(Number)
// the player's blocks as the engine wants them: [x, y, z, kind]
const sgeWalls = st => Object.keys(sgeMem.blocks).filter(k => !sgeMem.blocks[k][2]).map(k => sgeCell(k).concat([sgeTallKind(st.ids[sgeMem.blocks[k][0]])]))
const sgeBlockAt = (s, st, c) => frontLevel(s).getBlock(st.x + c[0], c[1], st.z + c[2])
// The block of the list is still there, and it is that one
function sgeStands(s, st, key) {
  let b = sgeMem.blocks[key]
  if (!b || b[2]) return false
  let block = sgeBlockAt(s, st, sgeCell(key))
  return String(block.id) == st.ids[b[0]] && block.entity == null
}
const sgeAir = (s, st, c) => frontRun(s, `setblock ${st.x + c[0]} ${c[1]} ${st.z + c[2]} minecraft:air`)
const sgeTroop = s => opsSoldiers(s, FRONT_DIM, 'sge')
// Returns '' when the army has been called (dune_siege_field.js brings it over the next ticks), or why not
function sgeStart(s, st) {
  if ((st.phase != 'build' && st.phase != 'raise') || sgeMem.arm) return 'phase'
  if (!sgeReady(s, st)) return 'far'
  if (landsBusy(s) || landsOps(s).some(q => q.state == 'fight')) return 'busy'
  const from = Date.now()
  let off = sgeKeepOff(s, st.x, st.z)
  if (off) return off
  // what a machine or a blast has taken since is no longer the player's
  Object.keys(sgeMem.blocks).forEach(k => { if (!sgeStands(s, st, k)) delete sgeMem.blocks[k] })
  let walls = sgeWalls(st), low = sgeMem.ground.low, m = sgeMap(low, walls)
  if (!sgeStand(m, sgeAt(SGE_HEART, SGE_HEART), sgeHeartOf(low).y)) return 'shut'
  if (st.posts.some(q => !sgeStand(m, sgeAt(q[0], q[2]), q[1]))) return 'badpost'
  if (sgeHas(st.doctrine, 'blockade') && st.stores.some(q => !sgeStand(m, sgeAt(q[0], q[2]), q[1]))) return 'store'
  let near = sgeClose(s, st, SGE_AT_HAND), all = sgeCount(frontScale(Math.max(1, near.length)).waves, FRONT_DIFFICULTY[difficultyName(s)]), n = sgeMen(all, sgePast(s)[st.owner], st.posts.length)
  if (st.bait) n = prvMen(st.bait.size, sgeHost(all)) // dune_siege_stake_engine.js: the stake sets the number, not the first sieges
  if (opsRoom(s, FRONT_DIM, n + st.posts.length) < n + st.posts.length) return 'room'
  sgeForce(s, st, true)
  sgeMem.arm = { st: st, stage: 'walk', job: sgeSearch(m, sgeHeartOf(low), false), m: m, walls: walls, n: n, walk: null, dig: null, live: null, queue: [], total: 0, ticks: 0, worst: 0, checks: Date.now() - from }
  return ''
}
function sgeSummon(s, st, type, c, side, k, more) {
  let x = st.x + c.x, z = st.z + c.z
  frontRun(s, `summon dune_creatures:${type} ${x + 0.5} ${c.y} ${z + 0.5} {Tags:["sge","${SGE_SESSION}","sgek_${k}"],DuneSide:"${side}",DuneGroup:"sge_${side}",DuneOrder:"hold",DunePost:[I;${x},${c.y},${z}],` +
    `PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"${more}}`)
}
// A soldier of the siege only comes in by our own hand: those of an unloaded chunk or of before a restart are gone
Array.from(['harkonnen_trooper', 'harkonnen_rifleman', 'atreides_trooper', 'brigand_rifleman']).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!sgeMem.summoning && e.entity.getTags().contains('sge') == true) e.cancel() })
})
// the living of this assault: { k: entity }
function sgeAlive(s) {
  let out = {}
  opsSoldiers(s, FRONT_DIM, SGE_SESSION).forEach(en => { en.getTags().forEach(t => { if (String(t).indexOf('sgek_') == 0) out[String(t).slice(5)] = en }) })
  return out
}
// The hole of a charge: only blocks of the list, still those, and never one that holds something
function sgeOpenWall(s, st, live, cells) {
  let taken = 0
  cells.slice(0, SGE_PACE).forEach(c => {
    let key = c.join(',')
    if (!sgeStands(s, st, key)) return
    let state = (/\}(\[.*\])$/.exec(String(sgeBlockAt(s, st, c).blockState)) || ['', ''])[1], k = st.states.indexOf(state)
    if (k < 0) k = st.states.push(state) - 1
    sgeMem.blocks[key][2] = k + 1
    sgeAir(s, st, c)
    delete live.m.mine[sgeAt(c[0], c[2])][c[1]]
    taken++
  })
  if (!taken) return
  let c = cells[0]
  frontRun(s, `particle minecraft:explosion ${st.x + c[0] + 0.5} ${c[1] + 1} ${st.z + c[2] + 0.5} 0.4 0.6 0.4 0 6`)
  soundAt(frontLevel(s), st.x + c[0], c[1], st.z + c[2], 'minecraft:entity.generic.explode', 'hostile', 2, 1)
  sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR('sge.breach', sgeDir(sgeSide(c[0] + 0.5, c[2] + 0.5))).color('red')))
  sgeMem.dirty = true
}
function sgeFight(s, st) {
  const live = sgeMem.live, run = live.run, from = Date.now()
  if (!sgeReady(s, st)) { sgeOff(s, st, 'far'); return }
  let around = sgeClose(s, st, SGE_AROUND), near = sgeClose(s, st, SGE_AT_HAND)
  if (!st.robot) {
    run.alone = around.length ? 0 : run.alone + 1
    if (run.alone >= SGE_ALONE) {
      // the holder is in the game and nobody defends: given up, thus lost. Holder gone from the server: no winner
      let owner = frontOnline(s, st.owner)
      if (!owner) { sgeOff(s, st, 'alone'); return }
      sgeOver(s, st, 'taken')
      owner.tell(TR('sge.fled').color('red'))
      return
    }
  }
  near.forEach(p => {
    let id = frontId(p)
    p.addTag('dune_front_fighter') // every second: the end of a front takes the tag from everybody
    live.here[id] = (live.here[id] || 0) + 1
    if (live.tagged.indexOf(id) < 0) live.tagged.push(id)
  })
  let bodies = sgeAlive(s), before = live.men.length
  live.men = live.men.filter(a => bodies[a.id])
  run.dead += before - live.men.length
  live.men.forEach(a => { let en = bodies[a.id]; a.x = Number(en.x) - st.x; a.y = Number(en.y); a.z = Number(en.z) - st.z })
  live.guards.forEach(g => {
    let en = bodies[g.k]
    if (!en) { if (run.lost.indexOf(g.i) < 0) run.lost.push(g.i); return }
    if (en.getTarget() != null) run.used[g.i] = true
  })
  let there = live.guards.filter(g => bodies[g.k]).map(g => ({ x: Number(bodies[g.k].x) - st.x, z: Number(bodies[g.k].z) - st.z }))
  near.forEach(p => there.push({ x: p.x - st.x, z: p.z - st.z }))
  if (sgeArts(s, st, live, bodies, there, near)) live.job = sgePlanner(run, live.m)
  bodies = sgeAlive(s)
  let hole = sgeSap(run, live.m, live.men)
  if (hole) { sgeOpenWall(s, st, live, hole); live.job = sgePlanner(run, live.m) }
  // the last sapper has fallen: the others look for the way on foot
  if (run.charges > 0 && !live.men.some(a => a.sap)) {
    run.charges = 0
    run.gen++
    // nothing has changed on the ground since the last plan: its way on foot still holds
    live.job = sgePlanner(run, live.m, live.job || !live.plan ? null : { walk: live.plan.walk })
  }
  if (typeof sghSecond == 'function') sghSecond(s, st, live, bodies, near) // dune_siege_hold.js
  // 'march': to his place whatever he sees behind a wall (Soldier.java). 'hold': the riflemen who stop to shoot.
  // 'push': a rifleman who has shot long enough runs on, whatever he sees
  if (live.plan) sgeOrders(run, live.plan, live.men).forEach(o => { bodies[o.id].frontOrder(o.order, st.x + o.to[0] + 0.5, o.to[1], st.z + o.to[2] + 0.5, '') })
  let guards = live.guards.filter(g => bodies[g.k]).map(g => ({ x: Number(bodies[g.k].x) - st.x, z: Number(bodies[g.k].z) - st.z }))
  near.forEach(p => guards.push({ x: p.x - st.x, z: p.z - st.z }))
  let burnt = run.burnt.filter(x => x).length, end = sgeSecond(run, live.men, guards, live.gaps)
  // Holder gone from the server and nobody there: the army takes nothing while the minute runs, so that it is called
  // off with no winner. Unless it already held the middle when the last of them left: leaving does not save the place
  if (!st.robot) {
    if (around.length || frontOnline(s, st.owner)) live.seized = run.hold > 0
    else {
      live.seized = live.seized && run.hold > 0
      if (!live.seized) { run.hold = 0; if (end == 'taken') end = '' }
    }
  }
  if (!end && run.burnt.filter(x => x).length != burnt) {
    around.forEach(p => p.tell(TR(st.bait ? 'prv.stolen' : 'sge.store.lost').color('red')))
    live.job = sgePlanner(run, live.m)
  }
  if (st.bait && around.length) live.stolen = prvPiles(live) // dune_siege_stake.js
  live.ms = Math.max(live.ms, Date.now() - from)
  if (end) { sgeOver(s, st, end); return }
  if (run.t % 2 == 0) around.forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${TJ('sge.bar', 'gold', live.men.length + live.reserve.length, run.hold, SGE_TAKE, SGE_TIME - run.t)}`))
}
// A piece of the plan of the moment, at most SGE_THINK milliseconds. Until it is done the men keep to the old one
function sgeThink() {
  const live = sgeMem.live, from = Date.now()
  let plan = sgePlanOn(live.job, live.run, () => Date.now() - from < SGE_THINK)
  live.ms = Math.max(live.ms, Date.now() - from)
  if (!plan) return
  live.plan = plan
  live.job = null
  live.run.gen++ // everybody is sent on again, a man of each squad in a second
}
// nobody of ours is left in the world, and nobody is a target any more
function sgeHome(s) {
  sgeTroop(s).forEach(en => en.discard())
  if (sgeMem.live && !landsBusy(s)) joueurs(s).filter(p => sgeMem.live.tagged.indexOf(frontId(p)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
  sgeMem.slow = sgeMem.live ? sgeMem.live.ms : sgeMem.slow
  sgeMem.live = null
}
// Called off: no winner. The walls come back as they were, and the next assault waits for a word
function sgeOff(s, st, why) {
  if (st.bait) prvOff(st, sgeMem.live) // dune_siege_stake.js
  sgeHome(s)
  st.phase = st.robot ? 'clear' : 'mend'
  st.end = st.robot ? 'off' : undefined
  if (typeof sghCalledOff == 'function') sghCalledOff(st)
  st.word = !st.robot
  sgePut(s)
  sgeLog(s, 'assault|called_off|' + why)
  console.info(`SIEGE off ${st.num} ${why}`)
  sgeWord(s, st)
}
// The word that it was called off waits for its holder: after a restart nobody is in the game yet
function sgeWord(s, st) {
  let owner = st.word ? frontOnline(s, st.owner) : null
  if (!owner) return
  st.word = false
  sgeMem.dirty = true
  owner.tell(TR('sge.off').color('yellow'))
}
function sgeOver(s, st, end) {
  const live = sgeMem.live, run = live.run, taken = end == 'taken'
  let report = sgeReport(run, end, live.walls, live.guards.length, live.men.length), pay = []
  report.broken = Object.keys(sgeMem.blocks).filter(k => sgeMem.blocks[k][2]).length
  report.robot = !!st.robot
  if (typeof sghReport == 'function') sghReport(st, report, live)
  st.end = end
  st.phase = 'clear'
  // the stake of spice has its own bill (dune_siege_stake.js): no siege is won or lost by it
  const bait = st.bait ? prvOver(s, st, end, live) : null
  if (bait) report.burnt = -1
  sgeLog(s, bait ? (bait.kept ? 'spice|kept' : 'spice|gone') : end, bait ? !bait.kept : taken)
  if (!st.robot && !bait) {
    let past = sgePast(s), mine = past[st.owner] || (past[st.owner] = {})
    mine.last = st.doctrine
    if (taken) mine['lost_' + st.doctrine] = (mine['lost_' + st.doctrine] || 0) + 1
    else mine['held_' + st.doctrine] = 1
    // the last one held: the walls are mended, then stay where they are
    if (!taken && st.doctrine.indexOf('+') >= 0) { mine.done = 1; st.end = 'kept'; st.phase = 'mend' }
    // whoever stood there for half of it, not who came for the pay
    if (!taken) Object.keys(live.here).filter(id => live.here[id] * 2 >= run.t).forEach(id => {
      let q = past[id] || (past[id] = {})
      pay.push([id, sgeReward(!!q[st.doctrine])])
      q[st.doctrine] = 1
    })
    if (!taken) pay.push([st.owner, SGE_LEASE])
    frontKeep(s, 'dune_siege_past', past)
  }
  report.kept = st.end == 'kept'
  frontKeep(s, 'dune_siege_report', report)
  sgeHome(s)
  sgePut(s) // written before it is paid: never twice
  pay.forEach(q => fieldGive(s, q[0], 'dune:solari', q[1], 'siege'))
  // dune_hlm.js: those who held it, and are there to hear it
  if (!taken && !st.robot && typeof hlmWin == 'function') joueurs(s).filter(p => pay.some(q => q[0] == String(p.uuid))).forEach(p => hlmWin(p, 'siege', st.doctrine, 'dune.sge.army.' + sgeName(st.doctrine)))
  // the holder is paid twice, for the defence and for the lease: one siege all the same
  pay.map(q => String(q[0])).filter((id, i, all) => all.indexOf(id) == i).forEach(id => {
    const d = frontOnline(s, id)
    if (d && typeof ttlDeed == 'function') ttlDeed(d, 'siege') // dune_titles.js
    if (d && typeof rnkDeed == 'function') rnkDeed(d) // dune_ranks.js
  })
  if (bait) prvPay(s, st, bait)
  else if (typeof cmpSiege == 'function') cmpSiege(s, st, end, pay) // dune_campaign.js
  console.info('SIEGE report ' + st.num + ' ' + sgeMem.slow + ' ms ' + JSON.stringify(report))
  sgeClose(s, st, SGE_AROUND).forEach(p => {
    sgeTell(p, report)
    pay.filter(q => q[0] == frontId(p)).forEach(q => p.tell(TR('sge.paid', q[1]).color('green')))
    if (!st.robot && !report.kept && !bait) p.tell(TR(taken ? 'sge.back.half' : 'sge.back.all').color('gray'))
  })
}
// What a player reads after an assault: where they came in, what never served, what held
function sgeTell(p, r) {
  p.tell(TR('sge.end.' + r.end, TR('sge.army.' + sgeName(r.doctrine)), r.t).color(r.end == 'taken' ? 'red' : 'gold'))
  let ways = Object.keys(r.came)
  if (!ways.length) p.tell(TR('sge.came.none').color('gray'))
  ways.forEach(w => { let q = w.split(':'); p.tell(TR('sge.came.' + q[0], r.came[w], sgeDir(Number(q[1]))).color('gray')) })
  p.tell(TR('sge.fallen', r.dead, r.left).color('gray'))
  let all = r.walls.reduce((n, k) => n + k, 0)
  if (all) p.tell(TR('sge.stood', all - r.broken, all).color('gray'))
  if (r.fired) p.tell(TR('sge.shells', r.fired, r.broke).color('gray'))
  if (r.crews) p.tell(TR('sge.silenced').color('gray'))
  if (r.burnt >= 0) p.tell(TR('sge.stores', 2 - r.burnt).color('gray'))
  r.idle.forEach(q => p.tell(TR('sge.idle', q[1], sgeDir(q[0])).color('gray')))
  if (r.posts) p.tell(TR('sge.guards', r.posts - r.lost, r.posts, r.unused.length).color('gray'))
  if (typeof sghTell == 'function') sghTell(p, r)
}

// ---------- the ground given back ----------
// a few of the blocks each second. Interrupted: what the army broke comes back, with the state it had
function sgeMend(s, st) {
  sgeForce(s, st, true)
  if (!sgeReady(s, st)) return
  let left = SGE_PACE, gone = Object.keys(sgeMem.blocks).filter(k => sgeMem.blocks[k][2])
  gone.slice(0, SGE_PACE).forEach(key => {
    let b = sgeMem.blocks[key], c = sgeCell(key), now = String(sgeBlockAt(s, st, c).id)
    if (FRT_AIR.indexOf(now) >= 0) {
      frontRun(s, `setblock ${st.x + c[0]} ${c[1]} ${st.z + c[2]} ${st.ids[b[0]]}${st.states[b[2] - 1] || ''} keep`)
      left--
    }
    b[2] = 0
    sgeMem.dirty = true
  })
  if (gone.length > SGE_PACE) return
  if (st.end == 'kept') { sgeSettle(s, st); return }
  st.phase = 'build'
  sgeForce(s, st, false)
  sgePut(s)
}
function sgeClear(s, st) {
  sgeForce(s, st, true)
  if (!sgeReady(s, st)) return
  let keys = Object.keys(sgeMem.blocks)
  if (!keys.length) { sgeGiveBack(s, st); return }
  // from the top, so that nothing hangs in the air
  let high = keys.map(k => [k, sgeCell(k)[1]]).sort((a, b) => b[1] - a[1]), left = SGE_PACE
  for (let i = 0; i < high.length && left > 0; i++) {
    let key = high[i][0], b = sgeMem.blocks[key], id = st.ids[b[0]]
    if (b[2]) st.count[id] = (st.count[id] || 0) + b[1]   // broken by the army: it counts
    else if (sgeStands(s, st, key)) {
      sgeAir(s, st, sgeCell(key))
      st.count[id] = (st.count[id] || 0) + b[1]
      left--
    } else st.odd = (st.odd || 0) + 1                      // taken away by something else: it is not ours to give back
    delete sgeMem.blocks[key]
  }
  sgeMem.dirty = true
}
// How many columns are not as they were before the lease
function sgeCompare(s, st) {
  let g = sgeMem.ground, out = 0
  for (let i = 0; i < g.low.length; i++) {
    let x = st.x + i % SGE_WIDE, z = st.z + Math.floor(i / SGE_WIDE), at = opsBlockId(s, FRONT_DIM, x, g.low[i], z)
    if (opsHigh(s, { dim: FRONT_DIM }, x, z) != g.low[i] || (g.plants[i] ? at != g.plants[i] : FRT_AIR.indexOf(at) < 0)) out++
  }
  return out
}
function sgeGiveBack(s, st) {
  if (typeof sghReturn == 'function') sghReturn(st)
  let owed = st.robot ? {} : sgeOwed(st.count, st.end == 'taken'), coins = 0
  let differ = sgeCompare(s, st)
  sgeCactus(s, st, true)
  console.info(`SIEGE ground ${st.num}: ${differ} columns differ, ${st.odd || 0} blocks not found, ${st.robot ? 'trial' : JSON.stringify(owed)}`)
  // given up before any fight: the lease and the hired men too
  if (!st.robot && st.end == 'left' && !st.fought) coins = SGE_LEASE + st.posts.length * SGE_HIRE
  sgeForce(s, st, false)
  sgeMem.st = null
  sgeMem.blocks = {}
  sgeMem.ground = null
  sgePut(s) // struck before it is given
  Object.keys(owed).forEach(id => fieldGive(s, st.owner, id, owed[id], 'back.siege'))
  if (coins) fieldGive(s, st.owner, 'dune:solari', coins, 'back.siege')
  if (st.bait) fieldGive(s, st.owner, 'dunemm:spice', st.bait.n) // dune_siege_stake.js
  let p = st.robot ? null : frontOnline(s, st.owner)
  if (p) p.tell(TR('sge.given').color('green'))
}
function sgeLeave(s, p) {
  let st = sgeLoad(s)
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (st.phase != 'build') return sgeNo(p, 'phase')
  let id = frontId(p)
  if (sgeMem.confirm[id] === undefined || sgeMem.clock - sgeMem.confirm[id] > 30) {
    sgeMem.confirm[id] = sgeMem.clock
    p.tell(TR('sge.sure').color('yellow'))
    dvPick(s, p, [['csl.do.plot_back', '/dune_siege leave']], 'red')
    return false
  }
  delete sgeMem.confirm[id]
  sgeDisarm(s)
  st.end = 'left'
  st.phase = 'clear'
  sgePut(s)
  sgeLog(s, 'left')
  p.tell(TR('sge.leaving').color('yellow'))
  return true
}

// ---------- the trial of an operator: a defence built, attacked and taken away without a player ----------
function sgeRobot(s, x, z, design, doctrine, tell) {
  const no = key => {
    console.info(`SIEGE trial refused: ${key}, ${design} ${doctrine} at ${x} ${z}`)
    tell(TR('sge.no.' + key, key == 'steep' ? SGE_SLOPE : SGE_KEEP_OFF, '').color('red'))
    return false
  }
  if (sgeLoad(s)) return no('taken')
  if (sgeMem.bad) return no('broken')
  x -= SGE_HEART
  z -= SGE_HEART
  let off = sgeKeepOff(s, x, z)
  if (off) return no(off)
  // no command is run here, so that the answer goes out at once: sgeRaise holds the chunks
  let st = sgeNew(x, z, null, 0, doctrine)
  Object.assign(st, { phase: 'raise', robot: true, design: design, owner: '', name: '', house: '', session: SGE_SESSION })
  sgeMem.st = st
  sgeMem.blocks = {}
  sgeMem.ground = null
  sgeMem.wait = 0
  sgePut(s)
  tell(TR('sge.robot', design, doctrine).color('gold'))
  return true
}
function sgeRaise(s, st) {
  if (sgeMem.arm) return
  // after a restart a trial is not taken up again
  if (st.session != SGE_SESSION) {
    if (!sgeMem.ground) { sgeNothing(s, st, 'restart'); return }
    st.phase = 'clear'
    st.end = 'off'
    sgeMem.dirty = true
    return
  }
  sgeForce(s, st, true)
  if (!sgeReady(s, st)) { if (++sgeMem.wait > 60) sgeNothing(s, st, 'not loaded'); return }
  if (!sgeMem.ground) {
    let g = sgeSurvey(s, st.x, st.z), sides = g.no ? [] : sgeSidesOf(g.low)
    if (!sides.length) { sgeNothing(s, st, g.no || 'steep'); return }
    st.side = sides[Math.floor(Math.random() * sides.length)]
    sgePutGround(s, g)
    sgeCactus(s, st, false)
    sgeSeal(st, g.low)
    let d = sgeDesign(st.design, st.side)
    st.posts = d.posts.map(q => [q[0], g.low[sgeAt(q[0], q[1])] + q[2], q[1]])
    sgeMem.dirty = true
  }
  let left = SGE_PACE, low = sgeMem.ground.low, id = 'minecraft:bricks', cells = sgeDesign(st.design, st.side).cells
  for (let h = 0; h < 4 && left > 0; h++) for (let i = 0; i < cells.length && left > 0; i++) {
    let c = cells[i], at = sgeAt(c[0], c[1]), key = c[0] + ',' + (low[at] + h) + ',' + c[1]
    if (h >= c[2] || sgeMem.blocks[key]) continue
    // a plant is left where it is, and its column stays bare
    if (sgeMem.ground.plants[at] || FRT_AIR.indexOf(String(sgeBlockAt(s, st, sgeCell(key)).id)) < 0) continue
    frontRun(s, `setblock ${st.x + c[0]} ${low[at] + h} ${st.z + c[1]} ${id} keep`)
    sgeMem.blocks[key] = [sgeId(st, id), 1, 0]
    left--
    sgeMem.dirty = true
  }
  if (left > 0) {
    // a post over a bare column would hang in the air
    let m = sgeMap(low, sgeWalls(st))
    st.posts = st.posts.filter(q => sgeStand(m, sgeAt(q[0], q[2]), q[1]))
    let no = sgeStart(s, st)
    if (no) { console.info(`SIEGE trial ${st.num} refused: ${no}`); st.phase = 'clear'; st.end = 'off'; sgePut(s) }
  }
}
// a trial that has put nothing down
function sgeNothing(s, st, why) {
  console.info(`SIEGE trial ${st.num} given up: ${why}`)
  sgeForce(s, st, false)
  sgeMem.st = null
  sgeMem.blocks = {}
  sgeMem.ground = null
  sgePut(s)
}

// ---------- the clock ----------
// The edge of the plot, red where the army comes from, and the middle
function sgeMarks(s, st) {
  if (!sgeMem.ground || !sgeClose(s, st, SGE_AROUND).length || !sgeReady(s, st)) return
  let low = sgeMem.ground.low, a = SGE_EDGE, b = SGE_EDGE + SGE_PLOT
  const dust = (x, z, color) => {
    let y = low[sgeAt(Math.min(b - 1, Math.floor(x)), Math.min(b - 1, Math.floor(z)))]
    frontRun(s, `particle minecraft:dust{color:[${color}],scale:1.6} ${st.x + x} ${y + 0.7} ${st.z + z} 0 0.3 0 0 3 force`)
  }
  for (let t = a; t <= b; t += 4) Array.from([[t, a, 0], [b, t, 1], [t, b, 2], [a, t, 3]]).forEach(q => dust(q[0], q[1], q[2] == st.side ? '1.0,0.15,0.1' : '1.0,0.8,0.2'))
  dust(SGE_HEART + 0.5, SGE_HEART + 0.5, '0.2,0.9,0.3')
  // the stores: water blue, food violet
  if (st.stores && sgeHas(st.doctrine, 'blockade')) st.stores.forEach((q, i) => dust(q[0] + 0.5, q[2] + 0.5, ['0.2,0.4,1.0', '0.7,0.3,0.9'][i]))
}
function sgeTick(s) {
  sgeMem.clock++
  let st = sgeLoad(s)
  if (!st) return
  if (st.word) sgeWord(s, st)
  if (st.phase == 'assault') {
    if (sgeMem.live) sgeFight(s, st)
    else sgeOff(s, st, 'restart')
  } else if (st.phase == 'mend') sgeMend(s, st)
  else if (st.phase == 'clear') sgeClear(s, st)
  else if (st.phase == 'raise') sgeRaise(s, st)
  else {
    let owner = frontOnline(s, st.owner)
    if (owner && frontFar(owner, sgeMid(st).x, sgeMid(st).z) <= SGE_AROUND) { if (Date.now() - st.seen > 600000) { st.seen = Date.now(); sgeMem.dirty = true } }
    else if (Date.now() - st.seen > SGE_KEPT) { st.end = 'left'; st.phase = 'clear'; sgeMem.dirty = true }
    if (st.phase == 'build') sgeScouting(s, st)
  }
  if (sgeMem.st && sgeMem.clock % 2 == 0 && st.phase != 'clear') sgeMarks(s, st)
  if (sgeMem.dirty) sgePut(s)
}
ServerEvents.tick(e => {
  const second = e.server.tickCount % 20 == 7
  if (!second && !sgeMem.arm && !(sgeMem.live && sgeMem.live.job)) return
  try {
    if (second) sgeTick(e.server)
    else if (sgeMem.arm) sgeArm(e.server)
    else sgeThink()
  } catch (err) {
    if (sgeMem.told != String(err)) { sgeMem.told = String(err); console.error('[dune] siege: ' + err) }
    // an assault that fails is called off; the ground is never left half done
    if (sgeMem.arm) sgeDisarm(e.server)
    if (sgeMem.live && sgeMem.st) sgeOff(e.server, sgeMem.st, 'error')
  }
})
ServerEvents.unloaded(e => { if (e.server && sgeMem.dirty) sgePut(e.server) })

// ---------- what the players read ----------
function sgeCard(s, p) {
  let st = sgeLoad(s), parts = []
  const add = (key, color, cmd) => { if (parts.length) parts.push(' '); parts.push(dvButton('sge.button.' + key, color, '/dune_siege ' + cmd)) }
  p.tell(TR('sge.title').color('gold'))
  if (!st) {
    if (!sgeOpen(s)) { p.tell(TR('front.closed').color('red')); return }
    if (!sgeNextDoctrine(sgePast(s)[frontId(p)]) && !(typeof prvOpen == 'function' && prvOpen(s))) p.tell(TR('sge.done').color('gray'))
    else {
    p.tell(TR('sge.intro', SGE_PLOT, SGE_KEEP_OFF).color('gray'))
    p.tell(TR('sge.stake').color('gray'))
    add('rent', 'green', 'rent')
    }
  } else {
    p.tell(opsWhere(p, sgeMid(st), 'op.where'))
    p.tell(TR('sge.phase.' + st.phase).color('yellow'))
    if (st.phase == 'build') {
      p.tell(TR('sge.foe', TR('house.' + sgeFoeHouse(st.house)), sgeDir(st.side)).color('red'))
      if (st.bait) p.tell(TR('prv.out', String(st.bait.n), sgeDir(st.side)).color('red')) // dune_siege_stake.js
      else if (!st.only) sgeKinds(st.doctrine).forEach(d => p.tell(TR('sge.doctrine.' + d).color('red')))
      if (!st.bait && sgeKinds(st.doctrine).length > 1) p.tell(TR('sge.last').color('gold'))
      if (st.known) sgeFacts(st, p)
      else if (st.scout) p.tell(TR('sge.scout.where', Math.round(frontFar(p, st.scout[0], st.scout[1])), sgeDir(st.side)).color('aqua'))
      p.tell(TR('sge.heart', SGE_TAKE).color('gray'))
      p.tell(TR('sge.state', Object.keys(sgeMem.blocks).length, SGE_BLOCKS, st.posts.length, SGE_POSTS).color('gray'))
      if (sgeMine(st, p)) {
        add('post', 'aqua', 'post')
        add('unpost', 'gray', 'unpost')
        if (st.posts.length) dvPick(s, p, [['csl.do.duty_wall', '/dune_siege duty wall'], ['csl.do.duty_mason', '/dune_siege duty mason']])
        if (!st.bait && sgeHas(st.doctrine, 'blockade')) SGE_STORES.forEach((k, i) => add('store_' + k, 'aqua', 'store ' + k))
        if (typeof prvOpen == 'function' && prvOpen(s)) { parts.push(' '); parts.push(dvButton('prv.button.master', 'gold', '/dune_provoke')) }
        if (!st.bait && !st.only) add('assault', 'red', 'assault')
        add('leave', 'gray', 'leave')
      } else p.tell(TR('sge.whose', st.name).color('gray'))
    }
  }
  if (st && typeof sghCard == 'function') sghCard(s, p, st, parts)
  if (frontJson(s, 'dune_siege_report', null)) add('report', 'aqua', 'report')
  if (parts.length) dvTellraw(s, p, parts)
}
function sgeCall(s, p) {
  let st = sgeLoad(s)
  if (!sgeOpen(s)) { p.tell(TR('front.closed').color('red')); return false }
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (frontFar(p, sgeMid(st).x, sgeMid(st).z) > SGE_AT_HAND) return sgeNo(p, 'far')
  if (st.only && !st.bait) return sgeNo(p, 'done')
  if (st.calm && Date.now() < st.calm) { p.tell(TR('prv.calm', String(Math.ceil((st.calm - Date.now()) / 60000))).color('yellow')); return false }
  let no = sgeStart(s, st)
  if (!no) return true
  return no == 'busy' ? (p.tell(TR('lnd.no.busy').color('red')), false) : sgeNo(p, no, SGE_KEEP_OFF)
}
function sgeRead(s, p) {
  let r = frontJson(s, 'dune_siege_report', null)
  if (r) sgeTell(p, r)
  else sgeNo(p, 'report')
}
// for the operator who measures
function sgeCheck(s, tell) {
  let st = sgeLoad(s), live = sgeMem.live
  if (!st) { tell(Text.of(`siege: none; slowest second of the last assault: ${sgeMem.slow} ms`)); return }
  let differ = st.phase == 'build' && sgeMem.ground && sgeReady(s, st) && !Object.keys(sgeMem.blocks).length ? ', columns changed: ' + sgeCompare(s, st) : ''
  tell(Text.of(`siege ${st.num} ${st.phase} ${st.doctrine} from ${SGE_SIDE_NAMES[st.side]} at ${st.x} ${st.z}, blocks ${Object.keys(sgeMem.blocks).length}, posts ${st.posts.length}${differ}`))
  if (live) tell(Text.of(`second ${live.run.t}, enemies ${live.men.length}, in the heart ${live.run.hold}, holes ${live.run.breaches.length}, slowest second ${live.ms} ms`))
}
// The way out of an operator, from any phase but one that already gives the ground back
function sgeStop(s, tell) {
  let st = sgeLoad(s)
  if (!st || st.phase == 'clear') { tell(TR('sge.no.none').color('red')); return }
  // answered first, done at the next tick: it runs commands
  tell(TR('sge.leaving').color('yellow'))
  s.scheduleInTicks(1, () => {
    if (sgeMem.st !== st || st.phase == 'clear') return
    if (sgeMem.live) sgeHome(s)
    sgeDisarm(s)
    if (st.phase == 'raise' && !sgeMem.ground) sgeNothing(s, st, 'stopped')
    else { st.phase = 'clear'; st.end = st.robot ? 'off' : 'left'; sgePut(s); sgeLog(s, 'left') }
  })
}

ServerEvents.commandRegistry(e => {
  const C = e.commands, I = e.arguments.INTEGER
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  // these also answer the console. At once: an answer sent a tick later is lost over RCON. So none of them runs a command itself
  const op = fn => c => {
    const src = c.source
    fn(src.server, t => src.sendSystemMessage(t), src)
    return 1
  }
  let root = C.literal('dune_siege').executes(later(sgeCard))
  Array.from([['rent', sgeRent], ['post', sgePost], ['unpost', sgeUnpost], ['assault', sgeCall], ['leave', sgeLeave], ['report', sgeRead]]).forEach(q => { root = root.then(C.literal(q[0]).executes(later(q[1]))) })
  Array.from(['on', 'off']).forEach(what => {
    root = root.then(C.literal(what).requires(x => x.hasPermission(SGE_OPS)).executes(c => {
      c.source.server.persistentData.putBoolean('dune_siege_on', what == 'on')
      c.source.sendSuccess(TR('sge.switch.' + what), true)
      return 1
    }))
  })
  root = root.then(C.literal('store')
    .then(C.literal('water').executes(later((s, p) => sgeStore(s, p, 0))))
    .then(C.literal('food').executes(later((s, p) => sgeStore(s, p, 1)))))
  root = root.then(C.literal('check').requires(x => x.hasPermission(SGE_OPS)).executes(op(sgeCheck)))
  root = root.then(C.literal('stop').requires(x => x.hasPermission(SGE_OPS)).executes(op(sgeStop)))
  root = root.then(C.literal('flat').requires(x => x.hasPermission(SGE_OPS)).executes(op((s, tell, src) => {
    let at = src.position, from = Date.now(), why = [], q = sgeFlat(s, Math.floor(at.x()) - SGE_HEART, Math.floor(at.z()) - SGE_HEART, why)
    console.info(`SIEGE flat near ${Math.floor(at.x())} ${Math.floor(at.z())}: ${q ? q.x + ' ' + q.z + ', ' + q.far : 'none'}, ${Date.now() - from} ms; refused: ${why.join(', ')}`)
    tell((q ? TR('sge.flat', q.x, q.z, q.far) : TR('sge.flat.none')).color('yellow'))
  })))
  // the names of SGE_DOCTRINES and SGE_DESIGNS, written here too: this file is read before the engine
  let turn = C.literal('doctrine').requires(x => x.hasPermission(SGE_OPS)), robot = C.literal('robot').requires(x => x.hasPermission(SGE_OPS))
  // 'mix': a last siege, for the trial
  const all = { mass: 'mass', sappers: 'sappers', guns: 'guns', knives: 'knives', blockade: 'blockade', air: 'air', mix: 'sappers+guns' }
  Object.keys(all).forEach(d => {
    turn = turn.then(C.literal(d).executes(op((s, tell) => {
      let st = sgeLoad(s)
      if (!st || st.phase != 'build') { tell(TR('sge.no.phase').color('red')); return }
      st.doctrine = all[d]
      sgePut(s)
      sgeKinds(st.doctrine).forEach(k => tell(TR('sge.doctrine.' + k).color('red')))
    })))
  })
  Array.from(['open', 'gate', 'winding', 'thick', 'keep']).forEach(k => {
    let one = C.literal(k)
    Object.keys(all).forEach(d => {
      one = one.then(C.literal(d).executes(op((s, tell, src) => { let at = src.getPosition(); sgeRobot(s, Math.floor(at.x()), Math.floor(at.z()), k, all[d], tell) }))
        .then(C.argument('x', I.create(e)).then(C.argument('z', I.create(e)).executes(c => {
          const x = Number(I.getResult(c, 'x')), z = Number(I.getResult(c, 'z'))
          return op((s, tell) => sgeRobot(s, x, z, k, all[d], tell))(c)
        }))))
    })
    robot = robot.then(one)
  })
  if (typeof sghCommands == 'function') root = sghCommands(root, C, e, later)
  e.register(root.then(turn).then(robot))
})
