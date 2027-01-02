// Crossings with one pack in the game: the card, the weighing, the way, the five problems, the pay.
// Rules in dune_crossing_engine.js. Saved in persistentData 'dune_crossing' { runs, done, ways, owed, trash, history, num }.
// Nothing is ever put aside for a player: the pack is weighed where it is, and an item is taken only by the click which uses it.
// Blocks go in the air only, are noted, and are taken back once nobody stands near; people of a crossing never come back with
// their chunk. With no crossing under way and nothing to take back, the second ends at once.

const CRS_SESSION = 'crs' + Math.floor(Math.random() * 1e9)
const CRS_FAR = 200        // blocks from the leg beyond which a player has left the crossing for a while
const CRS_STAND = 7        // nobody this near while the rock rises
const CRS_AWAY = 7 * 86400000   // a crossing nobody has come back to for a week is given up, its blocks taken back
const CRS_SLICE = 80       // blocks put or taken back in a second
const CRS_FEW = 2          // thirst never falls under this by a crossing
const CRS_CLEAR = 110      // blocks between the way and the heart of a colony
const CRS_AIR = ['minecraft:air', 'minecraft:cave_air']
const CRS_WOOL = { white: 'minecraft:white_wool', red: 'minecraft:red_wool', black: 'minecraft:black_wool', yellow: 'minecraft:yellow_wool' }
const CRS_FOLK = { wounded: true, patrol: true, watchers: true }
// keys: the blocks of the crossings, by place. steps: how each player walks. clicks, said: what waits for the next second
const crsMem = { keys: null, last: 0, steps: {}, clicks: {}, said: {}, dead: {}, failed: {}, summoning: false }

function crsLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_crossing')) || 'null') } catch (err) { console.error('[dune] the crossings could not be read: ' + err) }
  return Object.assign({ runs: [], done: {}, ways: {}, owed: {}, trash: [], history: [], num: 0 }, st || {})
}
function crsSave(s, st) { s.persistentData.putString('dune_crossing', JSON.stringify(st)) }
const crsId = p => String(p.uuid)
const crsKey = (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z
function crsKeys(st) {
  if (crsMem.keys) return crsMem.keys
  crsMem.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { crsMem.keys[crsKey(m[0], m[1], m[2], m[3])] = run.num }))
  st.trash.forEach(pile => pile.forEach(m => { crsMem.keys[crsKey(m[0], m[1], m[2], m[3])] = -1 }))
  return crsMem.keys
}
const crsRunOf = (st, p) => st.runs.find(run => run.m.indexOf(crsId(p)) >= 0) || null
const crsEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1   // dune_eras.js
const crsAll = (s, run) => joueurs(s).filter(q => run.m.indexOf(crsId(q)) >= 0)
// the ends of the present leg
const crsA = run => run.pts[run.i]
const crsB = run => run.pts[run.i + 1]
const crsNear = (p, at, far) => Math.hypot(p.x - at[0] - 0.5, p.z - at[1] - 0.5) <= far
const crsHere = (s, run) => crsAll(s, run).filter(q => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == run.dim && (crsNear(q, crsA(run), CRS_FAR) || crsNear(q, crsB(run), CRS_FAR)))
const crsSay = (s, run, text) => crsAll(s, run).forEach(q => q.tell(text))
const crsItem = key => Text.translate(CRS_ITEMS[key].name)
const crsItemO = key => ({ translate: CRS_ITEMS[key].name })

// ---------- the pack ----------
const $CrsData = Java.loadClass('net.minecraft.core.component.DataComponents')
function crsSlot(it) {
  let slot = { id: String(it.id), n: Number(it.getCount()) }
  if (slot.id != CRS_KIT.id) return slot
  let data = it.get($CrsData.CUSTOM_DATA)
  if (data != null) {
    let tag = data.copyTag()
    if (tag.getBoolean('dune_packed')) slot.holds = String(tag.getString('dune_holds'))
  }
  return slot
}
function crsSlots(p) {
  let inv = p.getInventory(), out = []
  // the four pieces worn (36 to 39) are not in the pack; what the other hand holds is
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let it = inv.getItem(i)
    if ((i < 36 || i > 39) && !it.isEmpty()) out.push(crsSlot(it))
  }
  return out
}
function crsWeighShow(s, p, id) {
  let all = crsWeigh(crsSlots(p)), cap = crsCap(id, crsGroup(s, p, crsLoad(s)).length)
  p.tell(TR('crs.weight', String(all.weight), String(cap)).color(all.weight > cap ? 'red' : 'green'))
  let have = Object.keys(all.have)
  have.forEach(k => p.tell(Text.of('- ').color('gray').append(crsItem(k).color('white')).append(Text.of(' x' + all.have[k]).color('gray'))))
  if (all.others > CRS.free) p.tell(TR('crs.others', String(all.others - CRS.free)).color('gray'))
}
function crsThirst(p, n) {
  if (p.isCreative()) return
  if (n < 0) { hydrate(p, -n); return }   // dune_survival.js
  try {
    let t = AttachmentUtil.getThirstAttachment(p), now = t.getHydrationLevel()
    if (now <= CRS_FEW) return
    t.setHydrationLevel(Math.max(CRS_FEW, now - n))
    t.setDirty()
  } catch (err) { console.warn('[dune] crossing, thirst: ' + err) }
}

// ---------- the way ----------
// nobody's ground: no claim, no colony near. Asks nothing of the chunks
function crsFree(s, dim, x, z, towns) {
  if (towns.some(c => Math.hypot(c[0] - x, c[1] - z) < CRS_CLEAR)) return false
  let claims = ImmClaims.api()   // dune_immersion.js
  return !claims.isManagerLoaded() || claims.getManager().getChunk(new ImmChunkPos(s.getLevel(dim), new FrontPos(x, 64, z))) == null
}
function crsTowns(s, dim) {
  let out = []
  ImmColonies.getInstance().getColonies(s.getLevel(dim)).forEach(c => { out.push([c.getCenter().getX(), c.getCenter().getZ()]) })
  return out
}
function crsPath(s, dim, x, z, side) {
  let towns = crsTowns(s, dim), level = s.getLevel(dim), best = null, most = -1, from = Math.random() * Math.PI
  for (let t = 0; t < 12; t++) {
    let pts = crsLoop(x, z, side, from + t * Math.PI / 6, t % 2 ? 1 : -1), score = 0, ok = true
    for (let i = 0; i < CRS.legs && ok; i++) {
      // the places beside the way count too
      let spots = [pts[i + 1], crsSpot(pts[i], pts[i + 1], 0.5, 0), crsSpot(pts[i], pts[i + 1], 0.3, 40), crsSpot(pts[i], pts[i + 1], 0.3, -40)]
      ok = spots.every(q => crsFree(s, dim, q[0], q[1], towns))
      let land = String(level.getUncachedNoiseBiome(pts[i + 1][0] >> 2, 20, pts[i + 1][1] >> 2).getRegisteredName())
      score += land == 'dune:erg' ? 2 : land == 'dune:deep_desert' ? 0 : 1
    }
    if (ok && score > most) { most = score; best = pts }
  }
  return best
}

// ---------- blocks ----------
// ids: a column from the ground up. role: what a click on it means
const crsColumn = (at, ids, role) => ({ x: at[0], z: at[1], ids: ids, role: role || '' })
const crsStake = (at, role) => crsColumn(at, ['minecraft:dark_oak_fence', 'minecraft:dark_oak_fence', 'minecraft:lantern'], role)
function crsPut(s, run, x, y, z, id, more) {
  if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return false
  opsCmd(s, run.dim, `setblock ${x} ${y} ${z} ${id}${more || ''} keep`)
  run.marks.push([run.dim, x, y, z, id])
  crsMem.keys[crsKey(run.dim, x, y, z)] = run.num
  return true
}
const crsRow = run => run.leg.row || crsSpot(crsA(run), crsB(run), 0.95, 0)
// The rock rises fast: it waits while somebody stands where it goes, or they would be walled in
const crsUnder = (s, run) => run.leg.kind == 'cliff' && run.leg.rock && run.leg.todo.length ?
  crsAll(s, run).concat(joueurs(s)).filter(q => String(q.level.dimension) == run.dim && !q.isSpectator() && crsNear(q, [run.leg.rock.x, run.leg.rock.z], CRS_STAND)) : []
function crsBuild(s, run) {
  let leg = run.leg, left = CRS_SLICE, wait = []
  let under = crsUnder(s, run)
  if (under.length) { under.forEach(q => q.setStatusMessage(TR('crs.hud.rises').color('red'))); return }
  leg.todo.forEach(c => {
    if (left <= 0 || !opsLoaded(s, { dim: run.dim, x: c.x, z: c.z })) { wait.push(c); return }
    if (c.y !== undefined) { left--; crsPut(s, run, c.x, c.y, c.z, c.id, c.more); return }
    let y = opsHigh(s, run, c.x, c.z)
    // a dry bush does not stop a stake
    for (let i = 0; i < 2 && CRS_AIR.indexOf(opsBlockId(s, run.dim, c.x, y, c.z)) < 0; i++) y++
    c.ids.forEach((id, i) => {
      left--
      if (crsPut(s, run, c.x, y + i, c.z, id) && c.role) leg.spots[c.x + ' ' + (y + i) + ' ' + c.z] = c.role
    })
    if (c.role) leg.tops[c.role] = [c.x, y + c.ids.length - 1, c.z]
  })
  leg.todo = wait
}
// The blocks of a leg that is over: one pile, the last put first taken, so that nothing falls off its support
function crsPile(st, run) {
  if (run.marks.length) st.trash.push(run.marks.slice().reverse())
  run.marks.forEach(m => { if (crsMem.keys) crsMem.keys[crsKey(m[0], m[1], m[2], m[3])] = -1 })
  run.marks = []
}
// true when something was taken off the list
function crsClean(s, st) {
  let left = CRS_SLICE, all = joueurs(s)
  st.trash.forEach(pile => {
    while (pile.length && left > 0) {
      let m = pile[0]
      if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return
      if (all.some(q => String(q.level.dimension) == m[0] && Math.hypot(q.x - m[1], q.z - m[3]) < 16)) return
      left--
      pile.shift()
      delete crsMem.keys[crsKey(m[0], m[1], m[2], m[3])]
      if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
    }
  })
  st.trash = st.trash.filter(pile => pile.length > 0)
  return left < CRS_SLICE
}
// Bare ground for the rock, level enough, near the start of the leg: { x, z, y (over its highest ground), low } or null
function crsRockSite(s, run, here) {
  let towns = crsTowns(s, run.dim), sides = [14, -14, 20, -20, 26, -26, 32, -32], along = [0.18, 0.28]
  for (let i = 0; i < sides.length * along.length; i++) {
    let at = crsSpot(crsA(run), crsB(run), along[Math.floor(i / sides.length)], sides[i % sides.length]), min = 999, max = -999, ok = crsFree(s, run.dim, at[0], at[1], towns) && !here.some(q => crsNear(q, at, 7))
    for (let dx = -3; dx <= 3 && ok; dx++) for (let dz = -3; dz <= 3 && ok; dz++) {
      let x = at[0] + dx, z = at[1] + dz
      if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) { ok = false; break }
      let y = opsHigh(s, run, x, z), id = opsBlockId(s, run.dim, x, y - 1, z)
      min = Math.min(min, y)
      max = Math.max(max, y)
      if (max - min > 3 || !/(sand|sandstone|stone|terracotta|gravel|dirt|rock|salt|clay)$/.test(id) || /(smooth|cut|chiseled|polished|cobble)/.test(id)) ok = false
    }
    if (ok) return { x: at[0], z: at[1], y: max, low: min - max }
  }
  return null
}
const crsRockTodo = (site, list, id, more) => list.map(b => ({ x: site.x + b[0], y: site.y + b[1], z: site.z + b[2], id: typeof id == 'function' ? id(b) : id, more: more || '' }))
// worn by the wind: beds of several stones, each at one height all around, and a pale cap
const CRS_BEDS = ['sandstone', 'sandstone', 'smooth_sandstone', 'terracotta', 'sandstone', 'cut_sandstone', 'red_sandstone', 'sandstone', 'orange_terracotta']
const crsBed = high => b => 'minecraft:' + (b[1] == high - 1 ? 'sandstone' : CRS_BEDS[((b[1] % 9) + 9) % 9])

// ---------- people ----------
// they come by our own summons only: one that comes back with its ground was left behind
Array.from(['brigand', 'brigand_rifleman', 'fremen_warrior', 'fremen_rifleman']).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!crsMem.summoning && e.entity.getTags().contains('crs') == true) e.cancel() })
})
function crsSummon(s, run, kind, role, side, order, at, spread) {
  let x = Math.floor(at[0] + (Math.random() * 2 - 1) * spread), z = Math.floor(at[1] + (Math.random() * 2 - 1) * spread)
  if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) return false
  let y = opsHigh(s, run, x, z)
  crsMem.summoning = true
  try {
    opsCmd(s, run.dim, `summon dune_creatures:${kind} ${x + 0.5} ${y} ${z + 0.5} {Tags:["crs","crs_${role}","${CRS_SESSION}","crsr${run.num}"],DuneSide:"${side}",DuneGroup:"c${run.num}",` +
      `DuneOrder:"${order}",DunePost:[I;${x},${y},${z}],PersistenceRequired:1b,HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty"}`)
  } finally { crsMem.summoning = false }
  return true
}
const crsFolk = (s, run) => opsSoldiers(s, run.dim, 'crsr' + run.num)
const crsRole = (list, role) => list.filter(en => en.getTags().contains('crs_' + role) == true)
function crsSweep(s, run) { crsFolk(s, run).forEach(en => en.discard()) }
['brigand', 'brigand_rifleman', 'fremen_warrior', 'fremen_rifleman'].forEach(type => {
  EntityEvents.death('dune_creatures:' + type, e => {
    let tags = e.entity.getTags()
    if (tags.contains('crs') != true) return
    tags.forEach(t => {
      let num = /^crsr(\d+)$/.exec(String(t))
      if (!num) return
      let dead = crsMem.dead[num[1]] || (crsMem.dead[num[1]] = { foe: 0, mate: 0, watcher: 0 })
      Object.keys(dead).forEach(role => { if (tags.contains('crs_' + role) == true) dead[role]++ })
    })
  })
})

// ---------- a leg ----------
function crsBegin(s, st, run) {
  let kind = run.list[run.i]
  run.leg = Object.assign(crsLeg(kind, run.seed + 977 * (run.i + 1)), { ready: false, session: CRS_SESSION, todo: [], spots: {}, tops: {}, dead: { foe: 0, mate: 0, watcher: 0 }, side: Math.random() < 0.5 ? 1 : -1 })
  delete crsMem.dead[run.num]
  crsCard(s, run)
}
// the ground is read once, when the first player is there; what stands on it is kept in the save
function crsReady(s, run, here) {
  let leg = run.leg, a = crsA(run), b = crsB(run), mid = crsSpot(a, b, 0.5, 0)
  if (!here.some(q => crsNear(q, a, 60)) || !opsLoaded(s, { dim: run.dim, x: a[0], z: a[1] }) || !opsLoaded(s, { dim: run.dim, x: mid[0], z: mid[1] })) return
  leg.ready = true
  if (leg.kind == 'cliff') {
    leg.rock = crsRockSite(s, run, here)
    if (!leg.rock) {
      // the ground refuses the rock: another problem takes its place
      run.list = crsSwap(run.list, run.i)
      crsBegin(s, null, run)
      run.leg.ready = true
      run.leg.todo = [crsStake(b)]
      return
    }
    leg.rock.high = crsRockHigh(CRS_ROUTES[run.id].tier)
    leg.todo = crsRockTodo(leg.rock, crsRock(leg.rock.high, leg.rock.low), crsBed(leg.rock.high))
  } else if (leg.kind == 'cache') {
    let heaps = crsHeaps(leg.seed), mid2 = crsSpot(a, b, 0.25, 0)
    leg.hide = { heaps: heaps.heaps, right: heaps.right, clues: heaps.clues, at: mid2 }
    leg.todo = heaps.heaps.map((h, i) => crsColumn([mid2[0] + h[0], mid2[1] + h[1]], ['minecraft:red_sandstone_slab'], 'pick ' + i))
      .concat(CRS_STONES.map((h, i) => crsColumn([mid2[0] + h[0], mid2[1] + h[1]], ['minecraft:cobblestone_wall', 'minecraft:cobblestone_wall'], 'tell ' + i)))
    leg.todo.push(crsStake(b))
  } else if (leg.kind == 'bearing') {
    leg.hide = crsStakes(leg.seed)
    let row = [0, 1, 2, 3].map(i => crsSpot(a, b, 0.95, (i - 1.5) * 10))
    // the middle of the row, kept: once the end of the leg is the true stake, a place counted from it would give the answer
    leg.row = crsSpot(a, b, 0.95, 0)
    leg.todo = row.map((at, i) => crsColumn(at, ['minecraft:dark_oak_fence', 'minecraft:dark_oak_fence', CRS_WOOL[leg.hide.cloths[i]]].concat(leg.hide.lit[i] ? ['minecraft:lantern'] : []), 'pick ' + i))
    // the true stake is the end of this leg and the start of the next, unless the loop closes here
    if (run.i < CRS.legs - 1) run.pts[run.i + 1] = row[leg.hide.right]
  } else if (leg.kind == 'leak') {
    leg.wreck = crsSpot(a, b, 0.4, 40 * leg.side)
    leg.todo = [crsColumn(leg.wreck, ['minecraft:cut_copper', 'minecraft:copper_grate', 'minecraft:lightning_rod'], 'pick 0'), crsStake(b)]
    leg.hide = { right: 0 }
  } else leg.todo = [crsStake(b)]
}
// People who should be there and are not: those who died are not called again
function crsPeople(s, run, here) {
  let leg = run.leg, folk = crsFolk(s, run), dead = crsMem.dead[run.num]
  if (dead) { Object.keys(dead).forEach(k => { leg.dead[k] += dead[k] }); delete crsMem.dead[run.num] }
  if (leg.solved || !here.length) return folk
  if (leg.kind == 'patrol') {
    if (leg.foes === undefined) leg.foes = Math.max(1, opsRoom(s, run.dim, Math.min(8, 1 + run.n + CRS_ROUTES[run.id].tier)))
    let want = leg.foes - leg.dead.foe - crsRole(folk, 'foe').length, at = crsSpot(crsA(run), crsB(run), 0.5, 0)
    for (let i = 0; i < want; i++) crsSummon(s, run, i % 3 == 2 ? 'brigand_rifleman' : 'brigand', 'foe', 'theirs', 'hold', at, 6)
    if (want > 0) folk = crsFolk(s, run)
  } else if (leg.kind == 'watchers') {
    let want = 2 - leg.dead.watcher - crsRole(folk, 'watcher').length, at = crsSpot(crsA(run), crsB(run), 0.16, 0)
    for (let i = 0; i < want; i++) crsSummon(s, run, i ? 'fremen_rifleman' : 'fremen_warrior', 'watcher', 'ours', 'hold', at, 3)
  } else if (leg.kind == 'wounded') {
    let act = crsNow(leg), lead = here[0], start = crsA(run)
    if (!leg.dead.mate && !crsRole(folk, 'mate').length) {
      crsSummon(s, run, 'fremen_warrior', 'mate', 'ours', 'hold', leg.last || crsSpot(start, crsB(run), 0.08, 5), 1)
      folk = crsFolk(s, run)
    }
    // where he is: he comes back there, and the players are told when he no longer follows
    crsRole(folk, 'mate').slice(0, 1).forEach(en => { leg.last = [Math.floor(en.x), Math.floor(en.z)] })
    if (act && act.do == 'escort') {
      if (act.slow && leg.foes === undefined && crsBest(run, here) > 0.35) {
        leg.foes = opsRoom(s, run.dim, Math.min(6, run.n + CRS_ROUTES[run.id].tier))
        for (let i = 0; i < leg.foes; i++) crsSummon(s, run, 'brigand', 'foe', 'theirs', 'attack', crsSpot(start, crsB(run), 0.75, 12 * leg.side), 4)
        crsSay(s, run, TR('crs.ambush').color('red'))
        folk = crsFolk(s, run)
      }
      let mates = crsRole(folk, 'mate')
      if (act.slow) mates.forEach(en => { s.runCommandSilent(`effect give ${en.uuid} minecraft:slowness 5 1 true`) })
      followHelp(s, lead, mates, crsRole(folk, 'foe'))   // dune_follow.js
    }
  }
  return folk
}
const crsBest = (run, here) => Math.max.apply(null, here.map(q => crsAlong(crsA(run), crsB(run), q.x, q.z)))
// How loud a player walks this second, by the rules of the sand (sandRhythm, dune_survival.js)
function crsLoud(p) {
  let k = crsId(p), was = crsMem.steps[k], dx = was ? p.x - was.x : 0, dz = was ? p.z - was.z : 0, dist = Math.hypot(dx, dz), out = 0, ang = null
  if (dist < 0.5) out = -2
  else {
    ang = Math.atan2(dz, dx)
    let turn = !was || was.ang === null ? 0 : Math.abs(ang - was.ang)
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    out = p.isCrouching() ? -1 : (turn < 0.26 ? 1 : turn > 0.5 ? -1 : 0) + (p.isSprinting() ? 2 : 0) + (p.onGround() ? 0 : 2)
  }
  crsMem.steps[k] = { x: p.x, z: p.z, ang: ang, still: dist < 0.5 }
  return out
}
function crsTentNear(p) {
  let x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z)
  for (let dy = 0; dy <= 1; dy++) for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    if (String(p.level.getBlock(x + dx, y + dy, z + dz).id) == 'dune:stilltent') return true
  }
  return false
}
const crsPoint = (run, act) => crsSpot(crsA(run), crsB(run), act.f, act.side * run.leg.side)
const crsAtHeap = run => { let h = run.leg.hide.heaps[run.leg.hide.right], at = run.leg.hide.at; return [at[0] + h[0], at[1] + h[1]] }
function crsFacts(s, run, here, folk) {
  let leg = run.leg, a = crsA(run), b = crsB(run), act = crsNow(leg), loud = here.map(crsLoud), foes = crsRole(folk, 'foe')
  let click = crsMem.clicks[run.num], said = crsMem.said[run.num], mates = crsRole(folk, 'mate'), wide = CRS_ROUTES[run.id].tier == 3 ? 10 : 8
  delete crsMem.clicks[run.num]
  delete crsMem.said[run.num]
  let hunted = foes.some(en => { let t = en.getTarget(); return (t != null && t.isPlayer() === true) || here.some(q => Math.hypot(q.x - en.x, q.z - en.z) < wide) })
  // seen once: everybody steps back before the next try counts
  if (leg.back && !hunted && crsBest(run, here) < 0.25) leg.back = false
  return {
    goal: here.some(q => crsNear(q, b, 6)),
    top: !!leg.rock && here.some(q => Math.abs(q.x - leg.rock.x - 0.5) < 2.8 && Math.abs(q.z - leg.rock.z - 0.5) < 2.8 && q.y > leg.rock.y + leg.rock.high - 0.2),
    near: x => here.some(q => crsNear(q, crsPoint(run, x), 7)),
    past: f => !leg.back && crsBest(run, here) > f,
    len: Math.min.apply(null, here.map(q => Math.hypot(q.x - b[0], q.z - b[1]))),
    covered: how => here.every(q => !q.level.canSeeSky(q.block.pos) || (how == 'tent' && crsTentNear(q))),
    loud: Math.max.apply(null, loud),
    band: here.some(q => { let f = crsAlong(a, b, q.x, q.z); return f > 0.2 && f < 0.65 }),
    foes: leg.foes === undefined || leg.todo.length ? null : leg.foes - leg.dead.foe,
    spotted: !leg.back && hunted,
    mate: leg.dead.mate ? 'gone' : mates.some(en => Math.hypot(en.x - b[0], en.z - b[1]) < 14) ? 'goal' : 'here',
    picked: click === undefined || !act || act.do != 'pick' ? null : click == leg.hide.right ? 'right' : 'wrong',
    aimed: leg.kind == 'bearing' && here.some(q => crsAims(q, leg)),
    hot: leg.kind == 'cache' && here.some(q => crsNear(q, crsAtHeap(run), 2.5)),
    still: here.some(q => crsMem.steps[crsId(q)].still),
    said: said === undefined ? null : said
  }
}
// the spyglass at the eye, on the true stake
function crsAims(p, leg) {
  let top = leg.tops['pick ' + leg.hide.right]
  if (!top || !p.isUsingItem() || String(p.getUseItem().id) != CRS_ITEMS.glass.id) return false
  return followAhead(p, { x: top[0] + 0.5, y: top[1], z: top[2] + 0.5 }) > 0.999
}

// ---------- the second ----------
function crsBlowOn(s, run, here) {
  here.forEach(q => {
    let at = q.x.toFixed(1) + ' ' + (q.y + 2).toFixed(1) + ' ' + q.z.toFixed(1), who = ' force ' + q.username
    opsCmd(s, run.dim, 'particle dust{color:[0.85,0.65,0.4],scale:4} ' + at + ' 9 3 9 0 50' + who)
    opsCmd(s, run.dim, 'particle falling_dust{block_state:"minecraft:sand"} ' + at + ' 7 4 7 0.2 30' + who)
    if (run.leg.blow % 6 == 0) opsCmd(s, run.dim, 'playsound minecraft:item.elytra.flying weather ' + q.username + ' ' + at + ' 0.5 0.6')
  })
}
function crsHud(s, run, here) {
  let leg = run.leg, act = crsNow(leg), tier = CRS_ROUTES[run.id].tier
  here.forEach(p => {
    let at = to => opsWhere(p, { dim: run.dim, x: to[0], z: to[1] }, 'crs.where'), say = null
    if (leg.solved) say = TR('crs.hud.goal', at(crsB(run)))
    else if (!leg.ready) say = TR('crs.hud.start', at(crsA(run)))
    else if (!act) say = TR('crs.hud.choose', TR('crs.k.' + leg.kind))
    else if (act.do == 'top') say = TR('crs.hud.top', at([leg.rock.x, leg.rock.z]))
    else if (act.do == 'go') say = TR('crs.hud.go', at(crsPoint(run, act)))
    else if (act.do == 'gust') say = leg.blow === null ? TR('crs.hud.' + act.cover, String(leg.left === null ? 0 : leg.left)) : TR('crs.hud.blow', String(leg.blow))
    else if (act.do == 'race') say = TR('crs.hud.race', String(leg.left === null ? 0 : leg.left), at(crsB(run)))
    else if (act.do == 'dash') say = TR('crs.hud.dash', String(leg.left === null ? 0 : leg.left), at(crsSpot(crsA(run), crsB(run), act.f, 0)))
    else if (act.do == 'quiet') say = TR('crs.hud.quiet', String(Math.floor(leg.noise)), String(act.max[tier - 1]))
    else if (act.do == 'find') {
      let far = Math.hypot(p.x - crsAtHeap(run)[0] - 0.5, p.z - crsAtHeap(run)[1] - 0.5)
      say = TR('crs.hud.' + (far < 2.5 ? 'here' : far < 7 ? 'hot' : far < 15 ? 'warm' : 'cold'))
    } else if (act.do == 'stay') say = TR('crs.hud.stay', String(leg.left === null ? act.sec : leg.left))
    else if (act.do == 'pick') {
      say = act.of == 'heap' ? TR('crs.hud.heap', at(leg.hide.at)) : act.of == 'wreck' ? TR('crs.hud.wreck', at(leg.wreck)) :
        act.clues ? TR('crs.hud.stake', at(crsRow(run))) : TR('crs.hud.cloth', TR('crs.cloth.' + leg.hide.cloths[leg.hide.right]))
    } else if (act.do == 'escort') say = leg.last && !crsNear(p, leg.last, 28) ? TR('crs.hud.mate', at(leg.last)) : TR('crs.hud.escort', at(crsB(run)))
    else if (act.do == 'kill') say = TR('crs.hud.kill', String(leg.foes === undefined ? 0 : leg.foes - leg.dead.foe), at(crsSpot(crsA(run), crsB(run), 0.5, 0)))
    else if (act.do == 'unseen') say = leg.back ? TR('crs.hud.back', at(crsA(run))) : TR('crs.hud.unseen', at(crsB(run)))
    else if (act.do == 'aim') say = TR('crs.hud.aim', at(crsRow(run)))
    else if (act.do == 'quiz') say = TR('crs.hud.quiz')
    if (say) p.setStatusMessage(say.color(leg.solved ? 'green' : 'yellow'))
  })
}
// what a problem that ends or goes wrong leaves behind
function crsTurn(s, run, here, what) {
  let leg = run.leg, way = crsWay(leg)
  if (what == 'fail' || what == 'half' || (what == 'through' && !leg.lost)) {
    here.forEach(q => crsThirst(q, 2))
    if (leg.kind == 'drum') here.slice(0, 1).forEach(q => callWorm(q, 'walk', null, false, true))   // dune_wormsign.js
    leg.back = leg.kind == 'patrol'
  }
  crsSay(s, run, TR('crs.turn.' + (leg.lost ? 'lost' : what)).color(what == 'solved' ? 'green' : what == 'step' ? 'aqua' : 'red'))
  if (what == 'step' && leg.kind == 'drum' && leg.way == 'thumper') here.forEach(q => soundAt(q.level, q.x.toFixed(1), q.y.toFixed(1), q.z.toFixed(1), 'minecraft:block.note_block.basedrum', 'player', 1, 0.5))
  if (leg.solved) {
    if (what == 'solved' && way.drink) here.forEach(q => crsThirst(q, -way.drink))
    // the rock hid the next stake
    if (leg.kind == 'cliff') leg.todo.push(crsStake(crsB(run)))
  }
  else if (crsNow(leg) && crsNow(leg).do == 'quiz') crsAsk(s, run)
}
function crsRunSecond(s, st, run, dt) {
  let leg = run.leg, here = crsHere(s, run)
  // nobody is there: told once to the save, then nothing
  if (!here.length) {
    let first = !leg.gone
    leg.gone = true
    if (!run.seen) { run.seen = Date.now(); return true }
    if (Date.now() - run.seen < CRS_AWAY) return first
    crsStop(s, st, run)
    return true
  }
  run.seen = Date.now()
  if (leg.session != CRS_SESSION) { leg.session = CRS_SESSION; leg.gone = true }
  if (leg.gone) {
    // everybody was away: what runs against the clock begins again
    leg.gone = false
    if (crsNow(leg) && ['gust', 'race', 'quiet', 'unseen'].indexOf(crsNow(leg).do) >= 0) crsAgain(leg)
    // a thumper once set beats for the group from the first step again
    if (crsNow(leg) && crsNow(leg).do == 'dash') crsAgain(leg)
  }
  leg.sec += dt
  here.forEach(q => { leg.players[String(q.username)] = (leg.players[String(q.username)] || 0) + dt })
  if (!leg.ready) { crsReady(s, run, here); leg = run.leg }
  if (leg.todo.length) crsBuild(s, run)
  let folk = leg.ready && CRS_FOLK[leg.kind] ? crsPeople(s, run, here) : [], facts = crsFacts(s, run, here, folk)
  if (leg.ready && leg.kind == 'leak' && !leg.solved && Math.floor(leg.sec / 15) > (leg.drops || 0)) {
    leg.drops = Math.floor(leg.sec / 15)
    here.forEach(q => crsThirst(q, 1))
  }
  // the rock and the stakes are all there before anything counts
  let what = leg.ready && !(leg.kind == 'cliff' && leg.todo.length) ? crsTick(run, facts) : null
  if (leg.blow !== null && !leg.solved) crsBlowOn(s, run, here)
  if (what) crsTurn(s, run, here, what)
  else if (facts.said) crsAsk(s, run)
  if (leg.solved && facts.goal) { crsArrive(s, st, run, here); return true }
  if (!crsUnder(s, run).length) crsHud(s, run, here)
  return true
}
function crsArrive(s, st, run, here) {
  let leg = run.leg, pay = crsLegPay(leg)
  run.done.push({ kind: leg.kind, way: leg.way, pay: pay })
  let line = { step: leg.kind, way: leg.way, sec: Math.round(leg.sec), min: CRS_PROBLEMS[leg.kind].ways[leg.way].min + CRS.walk, players: leg.players }
  run.log.push(line)
  console.info('[mission] crossing/' + run.id + ' ' + leg.kind + '.' + leg.way + ' players=' + JSON.stringify(leg.players) + ' seconds=' + line.sec + ' plan=' + line.min)
  here.forEach(q => { run.here[crsId(q)] = (run.here[crsId(q)] || 0) + 1 })
  crsSweep(s, run)
  crsPile(st, run)
  if (run.i + 1 < CRS.legs) {
    crsSay(s, run, TR('crs.arrived', String(run.i + 1), String(CRS.legs), String(pay)).color('gold'))
    run.i++
    crsBegin(s, st, run)
    return
  }
  crsFinish(s, st, run)
}
const crsHistory = (st, run, won) => { st.history = [{ id: run.id, n: run.n, won: won, log: run.log }].concat(st.history).slice(0, 10) }
function crsFinish(s, st, run) {
  st.runs = st.runs.filter(x => x !== run)
  crsHistory(st, run, true)
  let due = []
  run.m.forEach(id => {
    if ((run.here[id] || 0) < CRS.present || (st.done[id] || {})[run.id]) return
    let pay = crsPay(run, st.ways[id])
    st.done[id] = st.done[id] || {}
    st.done[id][run.id] = 1
    st.ways[id] = st.ways[id] || {}
    run.done.forEach(x => { if (x.pay > 0) st.ways[id][x.kind + '.' + x.way] = 1 })
    due.push([id, pay])
  })
  // noted as owed, saved, and only then given: a stop in between pays once
  due.forEach(d => { st.owed[d[0]] = (st.owed[d[0]] || 0) + d[1].all })
  crsAll(s, run).forEach(q => {
    let mine = due.find(d => d[0] == crsId(q))
    q.tell(TR('crs.done', TR('crs.n.' + run.id)).color('gold'))
    if (mine) q.tell(TR('crs.done_pay', String(mine[1].legs), String(mine[1].finish), String(mine[1].fresh)).color('green'))
    else q.tell(TR('crs.done_none').color('gray'))
  })
  crsSettle(s, st)
}
function crsSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[crsId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[crsId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  crsSave(s, st)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'crossing')   // dune_plans.js
    x[0].tell(TR('crs.paid', String(x[1])).color('gold'))
  })
}
function crsSecond(s) {
  let st = crsLoad(s), now = Date.now(), dt = crsMem.last ? Math.min(5, (now - crsMem.last) / 1000) : 0
  // people of before a reload of the scripts: nobody leads them any more
  if (!crsMem.last) opsSoldiers(s, OPS_ARRAKIS, 'crs').forEach(en => { if (en.getTags().contains(CRS_SESSION) != true) en.discard() })
  crsMem.last = now
  crsKeys(st)
  if (!st.runs.length && !st.trash.length) return
  // an error in one crossing stops neither the others nor the save of the blocks it has put
  let live = st.runs.slice().filter(run => {
    try { return crsRunSecond(s, st, run, dt) } catch (err) {
      if (!crsMem.failed[run.num]) console.error('[dune] crossing ' + run.id + ' ' + run.num + ': ' + err)
      crsMem.failed[run.num] = 1
      return true
    }
  }).length
  if (crsClean(s, st) || live) crsSave(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 13) crsSecond(e.server)
  if (now % 400 == 113) {
    let st = crsLoad(e.server)
    if (Object.keys(st.owed).length) crsSettle(e.server, st)
  }
})

// ---------- hands on the blocks ----------
function crsTouch(e) {
  if (!e.server) return null
  let b = e.block, num = crsKeys(crsLoad2(e.server))[crsKey(String(b.level.dimension), b.x, b.y, b.z)]
  return num === undefined ? null : num
}
// the save is read only when the memory is empty
const crsLoad2 = s => crsMem.keys ? null : crsLoad(s)
BlockEvents.broken(e => { if (crsTouch(e) !== null) { opsHandsOff(e.player, 'crs.no.touch'); e.cancel() } })
// a blast has opened the place and a player builds there: it is his now
BlockEvents.placed(e => {
  if (crsTouch(e) === null) return
  let st = crsLoad(e.server), b = e.block, dim = String(b.level.dimension)
  const other = m => !(m[0] == dim && m[1] == b.x && m[2] == b.y && m[3] == b.z)
  st.runs.forEach(run => { run.marks = run.marks.filter(other) })
  st.trash = st.trash.map(pile => pile.filter(other))
  delete crsMem.keys[crsKey(dim, b.x, b.y, b.z)]
  crsSave(e.server, st)
})
BlockEvents.rightClicked(e => {
  let num = crsTouch(e)
  if (num === null) return
  if (num > 0 && e.player) crsClick(e.server, e.player, num, e.block)
  e.cancel()
})
function crsClick(s, p, num, b) {
  // both hands tell of the same click
  let now = s.getTickCount(), k = crsId(p)
  if (crsMem.steps['click' + k] > now - 10) return
  crsMem.steps['click' + k] = now
  let st = crsLoad(s), run = st.runs.find(x => x.num == num)
  if (!run || run.m.indexOf(k) < 0 || run.leg.solved) return
  let role = String(run.leg.spots[b.x + ' ' + b.y + ' ' + b.z] || '').split(' '), act = crsNow(run.leg)
  if (role[0] == 'tell') {
    let c = run.leg.hide.clues[Number(role[1])]
    p.tell(TR.apply(null, ['crs.stone.' + c[0]].concat(c.slice(1).map(String))).color('aqua'))
  } else if (role[0] == 'pick') {
    if (act && act.do == 'pick') crsMem.clicks[num] = Number(role[1])
    else p.tell(TR('crs.no.way').color('gray'))
  }
}

// ---------- the card and the desk ----------
function crsCost(kind, name) {
  let way = CRS_PROBLEMS[kind].ways[name], out = []
  if (way.need) out.push(Object.assign(TO(way.need[2] == 'use' ? 'crs.cost.use' : 'crs.cost.keep', crsItemO(way.need[0]), String(way.need[1])), { color: 'white' }), ', ')
  if (way.water) out.push(Object.assign(TO('crs.cost.water', String(way.water)), { color: 'blue' }), ', ')
  out.push(Object.assign(TO('crs.cost.pay', String(way.pay)), { color: 'gold' }))
  return out
}
// the present problem, for everybody of the group
function crsCard(s, run) {
  let leg = run.leg
  crsAll(s, run).forEach(p => {
    p.tell(TR('crs.leg', String(run.i + 1), String(CRS.legs), TR('crs.k.' + leg.kind)).color('gold'))
    p.tell(TR('crs.p.' + leg.kind).color('white'))
    if (leg.solved) return
    crsWays(leg.kind).forEach(name => {
      let way = CRS_PROBLEMS[leg.kind].ways[name], why = crsRefuse(run, leg, name, way.need ? dvCount(p, CRS_ITEMS[way.need[0]].id) : 0), key = 'crs.w.' + leg.kind + '.' + name
      let head = why ? Object.assign(TO(key), { color: 'dark_gray' }) : dvButton(key, leg.way == name ? 'green' : 'aqua', '/dune_crossing way ' + name)
      dvTellraw(s, p, ['- ', head, ' (' ].concat(crsCost(leg.kind, name)).concat([')']))
    })
    if (leg.kind == 'bearing' && leg.way == 'reason' && leg.hide) crsClues(p, leg)
  })
}
function crsClues(p, leg) {
  leg.hide.clues.forEach(c => p.tell(Text.of('- ').color('gray').append((c.length > 1 ? TR('crs.clue.' + c[0], TR('crs.cloth.' + c[1])) : TR('crs.clue.' + c[0])).color('aqua'))))
}
function crsAsk(s, run) {
  let q = crsQuestion(run.leg.seed, run.leg.asked)
  crsAll(s, run).forEach(p => {
    p.tell(TR('crs.ask.' + q.ask).color('yellow'))
    dvTellraw(s, p, q.opts.reduce((out, o, i) => out.concat(i ? ['  '] : []).concat([dvButton('crs.say.' + o, 'aqua', '/dune_crossing say ' + run.leg.asked + ' ' + i)]), []))
  })
}
function crsOffer(s, p, id) {
  let road = CRS_ROUTES[id]
  p.tell(TR('crs.n.' + id).color('gold'))
  p.tell(TR('crs.d.' + id).color('white'))
  p.tell(TR('crs.told', TR('crs.k.' + road.sure[0]), TR('crs.k.' + road.sure[1])).color('yellow'))
  if (road.ban) p.tell(TR('crs.ban', crsItem(road.ban)).color('red'))
  p.tell(TR('crs.rules', String(crsCap(id, crsGroup(s, p, crsLoad(s)).length))).color('gray'))
  // what may be packed, and what a load of it weighs
  let parts = []
  Object.keys(CRS_ITEMS).filter(k => k != road.ban).forEach(k => {
    if (parts.length) parts.push(', ')
    parts.push(Object.assign(TO('crs.load', crsItemO(k), String(CRS_ITEMS[k].per), String(CRS_ITEMS[k].w)), { color: 'gray' }))
  })
  parts.push(', ', Object.assign(TO('crs.load', { translate: 'item.dune.fremkit' }, '1', String(CRS_KIT.w)), { color: 'gray' }))
  dvTellraw(s, p, parts)
  p.tell(TR('crs.kit').color('gray'))
}
function crsList(s, p, st) {
  let done = st.done[crsId(p)] || {}, open = crsOpen(crsEra(s), done)
  p.tell(TR('crs.title', String(Object.keys(done).length), String(Object.keys(CRS_ROUTES).length)).color('gold'))
  if (!open.length) { p.tell(TR('crs.none_left').color('gray')); return }
  open.forEach(id => dvTellraw(s, p, [dvButton('crs.n.' + id, 'aqua', '/dune_crossing read ' + id)]))
}
function crsShow(s, p) {
  let st = crsLoad(s), run = crsRunOf(st, p)
  if (!run) { crsList(s, p, st); return }
  crsCardFor(s, p, run)
  dvTellraw(s, p, [dvButton('crs.button.drop', 'red', '/dune_crossing drop')])
}
function crsCardFor(s, p, run) { crsCard(s, Object.assign({}, run, { m: [crsId(p)] })) }
// the counter of the CHOAM factor (dune_choam.js)
function crsCounter(s, p) { dvTellraw(s, p, [dvButton('crs.button.list', 'gold', '/dune_crossing')]) }
function crsRead(s, p, id) {
  let st = crsLoad(s)
  if (crsRunOf(st, p) || crsOpen(crsEra(s), st.done[crsId(p)] || {}).indexOf(id) < 0) { crsShow(s, p); return }
  crsOffer(s, p, id)
  dvTellraw(s, p, [dvButton('crs.button.weigh', 'yellow', '/dune_crossing weigh ' + id), ' ', dvButton('crs.button.go', 'green', '/dune_crossing go ' + id), ' ', dvButton('crs.button.list', 'gray', '/dune_crossing')])
}
// who leaves with this player: the team, standing near, not on another crossing
function crsGroup(s, p, st) {
  let ids = planTeam(p), dim = String(p.level.dimension)
  return joueurs(s).filter(q => crsId(q) == crsId(p) || (ids.indexOf(crsId(q)) >= 0 && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == dim && Math.hypot(q.x - p.x, q.z - p.z) < 24 && !crsRunOf(st, q)))
}
function crsGo(s, p, id, forced) {
  let st = crsLoad(s)
  if (crsRunOf(st, p)) { crsShow(s, p); return }
  if (!forced && crsOpen(crsEra(s), st.done[crsId(p)] || {}).indexOf(id) < 0) { crsShow(s, p); return }
  if (String(p.level.dimension) != OPS_ARRAKIS || !p.level.canSeeSky(p.block.pos)) { p.tell(TR('crs.no.sky').color('red')); return }
  let group = crsGroup(s, p, st), cap = crsCap(id, group.length), kit = {}, heavy = false
  group.forEach(q => {
    let all = crsWeigh(crsSlots(q))
    kit = crsAdd(kit, all.have)
    if (all.weight > cap && !forced) { heavy = true; group.forEach(x => x.tell(TR('crs.no.weight', String(q.username), String(all.weight), String(cap)).color('red'))) }
  })
  if (heavy) return
  let pts = crsPath(s, OPS_ARRAKIS, p.x, p.z, CRS_ROUTES[id].side)
  if (!pts) { p.tell(TR('crs.no.place').color('red')); return }
  let seed = Math.floor(Math.random() * 2e9), num = ++st.num
  let run = { num: num, id: id, seed: seed, dim: OPS_ARRAKIS, m: group.map(crsId), n: group.length, list: crsDraw(id, seed), i: 0, pts: pts, kit: kit, marks: [], here: {}, done: [], log: [] }
  st.runs.push(run)
  crsKeys(st)
  crsSay(s, run, TR('crs.left', TR('crs.n.' + id)).color('gold'))
  crsBegin(s, st, run)
  crsSave(s, st)
}
function crsTake(s, p, name) {
  let st = crsLoad(s), run = crsRunOf(st, p)
  if (!run) { p.tell(TR('crs.none').color('red')); return }
  let leg = run.leg, way = CRS_PROBLEMS[leg.kind].ways[name]
  if (!way || leg.solved || leg.way == name) { crsCardFor(s, p, run); return }
  if (crsHere(s, run).indexOf(p) < 0 || !leg.ready) { p.tell(TR('crs.no.far', opsWhere(p, { dim: run.dim, x: crsA(run)[0], z: crsA(run)[1] }, 'crs.where')).color('red')); return }
  // these begin at the stake, or the way would already be behind
  if (way.acts.length && ['race', 'quiet', 'unseen'].indexOf(way.acts[0].do) >= 0 && crsAlong(crsA(run), crsB(run), p.x, p.z) > 0.2) {
    p.tell(TR('crs.no.far', opsWhere(p, { dim: run.dim, x: crsA(run)[0], z: crsA(run)[1] }, 'crs.where')).color('red'))
    return
  }
  let id = way.need ? CRS_ITEMS[way.need[0]].id : '', why = crsRefuse(run, leg, name, way.need ? dvCount(p, id) : 0)
  if (why) { p.tell(TR('crs.no.' + why, crsItem(way.need[0])).color('red')); return }
  let cost = crsChoose(run, leg, name)
  crsSave(s, st)
  if (cost.use) dvTake(p, id, cost.use, 'crossing')   // dune_voyages.js
  let here = crsHere(s, run)
  if (cost.water) here.forEach(q => crsThirst(q, cost.water))
  crsSay(s, run, TR('crs.chosen', String(p.username), TR('crs.w.' + leg.kind + '.' + name)).color('aqua'))
  if (leg.rock && name == 'rope') leg.todo = leg.todo.concat(crsRockTodo(leg.rock, crsRope(leg.rock.high, leg.rock.low), 'minecraft:ladder', '[facing=north]'))
  if (leg.rock && name == 'ledges') leg.todo = leg.todo.concat(crsRockTodo(leg.rock, crsLedges(leg.rock.high, leg.rock.low), 'minecraft:sandstone'))
  if (leg.kind == 'bearing' && name == 'reason') crsHere(s, run).forEach(q => crsClues(q, leg))
  if (leg.solved) crsTurn(s, run, here, 'solved')
  else if (crsNow(leg).do == 'quiz') crsAsk(s, run)
  if (leg.solved && leg.kind == 'patrol') crsSweep(s, run)
  crsSave(s, st)
}
function crsAnswer(s, p, n, i) {
  let st = crsLoad(s), run = crsRunOf(st, p)
  // an old button, or a question somebody has answered already
  if (!run || !crsNow(run.leg) || crsNow(run.leg).do != 'quiz' || run.leg.asked != n || crsMem.said[run.num] || crsHere(s, run).indexOf(p) < 0) return
  let q = crsQuestion(run.leg.seed, n)
  crsMem.said[run.num] = q.right == i ? 'right' : 'wrong'
  if (q.right == i) p.tell(TR('crs.right').color('green'))
}
function crsDrop(s, p, sure) {
  let st = crsLoad(s), run = crsRunOf(st, p)
  if (!run) { p.tell(TR('crs.none').color('red')); return }
  if (!sure) {
    p.tell(TR('crs.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('crs.button.drop', 'red', '/dune_crossing drop sure')])
    return
  }
  p.tell(TR('crs.dropped').color('gray'))
  run.m = run.m.filter(id => id != crsId(p))
  // the others go on
  if (!run.m.length) crsStop(s, st, run)
  crsSave(s, st)
}
function crsStop(s, st, run) {
  crsKeys(st)
  crsHistory(st, run, false)
  crsSweep(s, run)
  crsPile(st, run)
  st.runs = st.runs.filter(x => x !== run)
}
// for the tests: this problem, here and now
function crsProblem(s, p, kind) {
  let st = crsLoad(s), run = crsRunOf(st, p)
  if (!run) { p.tell(TR('crs.none').color('red')); return }
  crsKeys(st)
  crsSweep(s, run)
  crsPile(st, run)
  run.list[run.i] = kind
  crsBegin(s, st, run)
  crsSave(s, st)
}

// ---------- times, for the operators (called by /dune_mission times, dune_ops.js) ----------
function crsTimes(s, p) {
  let st = crsLoad(s)
  const tell = (id, n, log, state) => {
    p.tell(TR('tender.time.head', TR('crs.n.' + id), String(n), TR('op.state.' + state)).color('gold'))
    log.forEach(line => {
      let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
      p.tell(TR('tender.time.line', TR('crs.k.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    })
    p.tell(TR('tender.time.total', opsTime(log.reduce((sum, x) => sum + x.sec, 0)), String(log.reduce((sum, x) => sum + x.min, 0))).color('white'))
  }
  st.runs.forEach(run => tell(run.id, run.n, run.log, 'run'))
  st.history.slice(0, 3).forEach(h => tell(h.id, h.n, h.log, h.won ? 'won' : 'lost'))
  return st.runs.length > 0 || st.history.length > 0
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let read = C.literal('read'), weigh = C.literal('weigh'), go = C.literal('go'), test = C.literal('test').requires(op), way = C.literal('way'), say = C.literal('say')
  let problem = C.literal('problem').requires(op), names = {}
  Object.keys(CRS_ROUTES).forEach(id => {
    read = read.then(C.literal(id).executes(later((s, p) => crsRead(s, p, id))))
    weigh = weigh.then(C.literal(id).executes(later((s, p) => crsWeighShow(s, p, id))))
    go = go.then(C.literal(id).executes(later((s, p) => crsGo(s, p, id, false))))
    // for the tests: any crossing, whatever is carried
    test = test.then(C.literal(id).executes(later((s, p) => crsGo(s, p, id, true))))
  })
  Object.keys(CRS_PROBLEMS).forEach(kind => {
    problem = problem.then(C.literal(kind).executes(later((s, p) => crsProblem(s, p, kind))))
    crsWays(kind).forEach(k => { names[k] = true })
  })
  Object.keys(names).forEach(k => { way = way.then(C.literal(k).executes(later((s, p) => crsTake(s, p, k)))) })
  ;[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(n => {
    let ask = C.literal(String(n))
    ;[0, 1, 2].forEach(i => { ask = ask.then(C.literal(String(i)).executes(later((s, p) => crsAnswer(s, p, n, i)))) })
    say = say.then(ask)
  })
  e.register(C.literal('dune_crossing').executes(later((s, p) => crsShow(s, p)))
    .then(read).then(weigh).then(go).then(test).then(way).then(say).then(problem)
    .then(C.literal('drop').executes(later((s, p) => crsDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => crsDrop(s, p, true)))))
    // for the tests: every crossing stops and may be made again
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = crsLoad(s)
      st.runs.slice().forEach(run => crsStop(s, st, run))
      crsSave(s, Object.assign(st, { done: {}, ways: {}, history: [] }))
      p.tell(TR('crs.reset').color('gray'))
    }))))
})
