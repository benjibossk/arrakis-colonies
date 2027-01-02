// The five other aims of a front in the game: hold, harvest, sabotage, ambush, evacuate.
// The rules are in dune_sixfronts_engine.js (tools/test_sixfronts.js): docs/LIVING_STORY.md, section 10.
// dune_front.js keeps the depot, the squads, the muster and the pay; it hands the battle over to sixSecond.
// Nothing is forceloaded: the ground is kept by tickets that end by themselves. The battle only lives in memory;
// what stands on the ground (the blocks of a sabotage, the machine of a harvest) is saved, and given back later.

const SIX_TARGETS = ['create:brass_casing', 'create:andesite_casing', 'create:railway_casing']
const SIX_LOOKS = { atreides: 'atreides', harkonnen: 'harkonnen', fremen: 'fremen', corrino: 'corrino', smugglers: 'contrebande' }
const SIX_RIG = 'block_harvester'
const SIX_RIG_SPOTS = [[0, 0], [0, 30], [0, -30], [-20, 0], [20, 0], [-20, 30], [20, -30], [-20, -30], [20, 30]]
// Hilly ground around the planned place: flat sand is then looked for farther from the depot, nearest first
const SIX_RIG_RINGS = [130, 150, 170, 190, 210]
const SIX_RIG_TURNS = 16                             // directions tried on each ring, the planned one first
const SIX_RIG_FAR = 4                                // flat places tried before the operation becomes a defence
const SIX_RIG_WAIT = 900                             // seconds before a harvest without ground becomes a defence
const SIX_THUMP = [80, 400]
const SIX_WALLS = 24                                 // built columns around a post that make full walls
const SIX_FEINT = 90                                 // seconds a squad in sight of the camp holds the eyes of the sentries
// slot: the machine on the ground; blocks: those of a sabotage; undefined until read from the save
const sixMem = { slot: undefined, blocks: undefined, wake: null, late: 0, clock: 0 }

// ---------- what is saved ----------
function sixSlot(s) {
  if (sixMem.slot === undefined) sixMem.slot = frontJson(s, 'dune_six_rig', null)
  return sixMem.slot
}
function sixSlotKeep(s, slot) {
  sixMem.slot = slot
  s.persistentData.putString('dune_six_rig', slot ? JSON.stringify(slot) : '')
}
function sixBlocks(s) {
  if (sixMem.blocks === undefined) sixMem.blocks = frontJson(s, 'dune_six_blocks', [])
  return sixMem.blocks
}
function sixBlocksKeep(s, list) {
  sixMem.blocks = list
  s.persistentData.putString('dune_six_blocks', list.length ? JSON.stringify(list) : '')
}

// ---------- the ground ----------
const sixRigMid = rig => ({ x: rig.x + 25, z: rig.z + 39 })
const sixRigUp = f => !!sixMem.slot && sixMem.slot.op == f.id && sixMem.slot.site.s == 'live'
// The plan, with the machine where it really stands
function sixGround(f, site) {
  const at = { x: site.x, z: site.z, dx: site.dx, dz: site.dz }
  if (f.aim == 'harvest' && sixRigUp(f)) at.rig = sixRigMid(sixMem.slot.site)
  return sixPlan(f.aim, at, f.posts)
}
const sixPostAt = (site, f, i) => {
  const p = sixGround(f, site)
  return p.posts[i] || p.wait
}
// Keeps the ground of a battle loaded for a minute; true when it is all there
function sixTickets(s, box, only) {
  const src = frontLevel(s).getChunkSource()
  let all = true
  for (let cx = box[0] >> 4; cx <= box[2] >> 4; cx++) for (let cz = box[1] >> 4; cz <= box[3] >> 4; cz++) {
    let at = new $DeepChunk(cx, cz)
    if (!only) src.addRegionTicket(DEEP_TICKET, at, 2, at)
    if (src.getChunkNow(cx, cz) == null) all = false
  }
  return all
}
// Is the top of this column something a player built?
function sixBuilt(level, x, z) {
  const id = String(level.getBlock(x, frontHigh(level, x, z) - 1, z).id)
  return !deepNatural(id) && !deepRock(id) && !id.endsWith('_casing')
}
function sixWalls(s, at, r) {
  const level = frontLevel(s), mx = Math.floor(at.x), mz = Math.floor(at.z)
  let n = 0
  for (let x = mx - r; x <= mx + r; x++) for (let z = mz - r; z <= mz + r; z++) if (sixBuilt(level, x, z)) n++
  return Math.min(1, n / SIX_WALLS)
}
// Something built across the road, three to five blocks ahead of a cart
function sixBarred(s, plan, d) {
  const level = frontLevel(s), a = plan.road[0], b = plan.road[1]
  const sx = Math.abs(b.x - a.x) > 1 ? 0 : 1, sz = 1 - sx
  for (let k = 3; k <= 5; k++) {
    let at = sixRoadAt(plan, d + k), n = 0
    for (let i = -2; i <= 2; i++) if (sixBuilt(level, Math.floor(at.x) + i * sx, Math.floor(at.z) + i * sz)) n++
    if (n >= 3) return true
  }
  return false
}

// ---------- the machine of a harvest ----------
// It is put down like a wreck of the deep desert (dune_storms.js): never on a claim, never in sight of a player,
// the ground saved before and put back once the operation is over and nobody is around.
function sixRigSite(mid, i) {
  const off = SIX_RIG_SPOTS[i]
  return { k: SIX_RIG, n: 'six', x: Math.floor(mid.x + off[0]) - 25, z: Math.floor(mid.z + off[1]) - 39, y: 0, g: 0, h: 0, c: 0, s: 'new', b: 0, t: 0 }
}
// No ground for it: the House defends the land instead, and says so
function sixGiveUp(s, st) {
  sixTurn(st)
  warPut(s, st)
  s.tell(TR('sf_turned', TR('war.land.' + st.front.land)).color('gold'))
}
// Candidate j of the wider search: the middle of the machine, or null once all have been seen
function sixRigPlace(site, j) {
  const ring = Math.floor(j / SIX_RIG_TURNS), k = j % SIX_RIG_TURNS
  if (ring >= SIX_RIG_RINGS.length) return null
  const a = Math.atan2(site.dz, site.dx) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2 / SIX_RIG_TURNS
  return { x: Math.floor(site.x + Math.cos(a) * SIX_RIG_RINGS[ring]), z: Math.floor(site.z + Math.sin(a) * SIX_RIG_RINGS[ring]) }
}
// Read from the world generator, without loading a chunk: fifteen heights over the field of the machine
function sixRigLevel(level, x, z) {
  const src = level.getChunkSource()
  let lo = 9999, hi = -9999
  for (let u = 0; u < 3; u++) for (let v = 0; v < 5; v++) {
    let y = Number(src.getGenerator().getBaseHeight(x - 25 + u * 25, z - 39 + Math.floor(v * 77 / 4), $Hauteur.WORLD_SURFACE_WG, level, src.randomState()))
    lo = Math.min(lo, y); hi = Math.max(hi, y)
  }
  return hi - lo <= DEEP_ROUGH && hi <= DEEP_TOP
}
// A few looks at the relief a second; false once nothing is left to try
function sixRigHunt(s, slot, site) {
  const level = frontLevel(s), colonies = frontColonies(s)
  let looks = 0
  while (looks < 5) {
    if (slot.far >= SIX_RIG_FAR) return false
    let mid = sixRigPlace(site, slot.j)
    if (!mid) return false
    slot.j++
    if (!frontClear(colonies, mid.x, mid.z) || !(frontErg(level, mid.x, mid.z) || deepBiome(level, mid.x, mid.z))) continue
    looks++
    if (!sixRigLevel(level, mid.x, mid.z)) continue
    slot.far++
    slot.site = sixRigSite(mid, 0)
    slot.site.near = 60
    return true
  }
  return true
}
// The machine stands away from where it was planned: the House is told where to go
function sixRigTell(s, slot, site) {
  if (slot.j === undefined) return
  let at = sixRigMid(slot.site)
  s.tell(TR('sf_rig_far', Math.round(Math.hypot(at.x - site.x, at.z - site.z)), direction(at.x - site.x, at.z - site.z)).color('gold'))
}
function sixRigSecond(s) {
  const slot = sixSlot(s)
  if (!slot && sixMem.clock % 5) return
  const st = warGet(s), f = st.front, site = frontSite(s), want = frontLive(st) && f.aim == 'harvest' && !!site
  if (!slot) {
    if (!want || f.state != 'open') return
    let mid = sixPlan('harvest', site, f.posts).rig
    sixMem.late = 0
    sixSlotKeep(s, { op: f.id, i: 0, mid: mid, site: sixRigSite(mid, 0) })
    return
  }
  DEEP_KINDS[SIX_RIG] = DEEP_KINDS[SIX_RIG] || { w: 27, h: 18, l: 54, name: 'harvester', event: true }
  const rig = slot.site
  let mine = want && slot.op == f.id
  if (want && !mine) {
    let mid = sixPlan('harvest', site, f.posts).rig
    // the machine of the last harvest still stands there: it serves again
    if ((rig.s == 'live' || rig.s == 'bury') && Math.hypot(mid.x - slot.mid.x, mid.z - slot.mid.z) <= 40) {
      rig.s = 'live'
      slot.op = f.id
      sixRigTell(s, slot, site)
      sixSlotKeep(s, slot)
      return
    }
  }
  // A player on its field holds the machine back: that time is not counted, and they are told every minute.
  // A far place only asks for 60 blocks, so that nobody at the depot is ever in the way.
  const near = rig.near || 100, held = mine && rig.s == 'new' && deepNear(s, rig, near)
  if (held && sixMem.clock % 60 == 0) {
    let at = sixRigMid(rig)
    stormPlayers(s).filter(p => Math.abs(p.x - at.x) < near + 14 && Math.abs(p.z - at.z) < near + 28).forEach(p => p.tell(TR('sf_rig_wait').color('yellow')))
  }
  if (want && f.state == 'open' && !held && !(mine && rig.s == 'live') && ++sixMem.late > SIX_RIG_WAIT) { sixMem.late = 0; sixGiveUp(s, st); return }
  if (!mine && (rig.s == 'new' || rig.s == 'hunt')) { sixSlotKeep(s, null); return } // nothing was touched yet
  if (!mine && rig.s == 'live') { rig.s = 'bury'; sixSlotKeep(s, slot) }
  if (rig.s == 'hunt') {
    if (!sixRigHunt(s, slot, site)) { sixSlotKeep(s, null); sixGiveUp(s, st); return }
    sixSlotKeep(s, slot)
    return
  }
  const step = DEEP_STEPS[rig.s]
  if (!step || held) return
  if (!step(s, frontLevel(s), rig)) return
  if (rig.s == 'gone') { sixSlotKeep(s, null); return }
  if (rig.s == 'seek') { // this ground was refused
    slot.i++
    if (slot.i < SIX_RIG_SPOTS.length) slot.site = sixRigSite(slot.mid, slot.i)
    else {
      if (slot.j === undefined) { slot.j = 0; slot.far = 0 }
      slot.site.s = 'hunt'
    }
  }
  if (rig.s == 'live') sixRigTell(s, slot, site)
  sixSlotKeep(s, slot)
}
// Called by frontAttack
function sixReady(s, p, f) {
  if (f.aim != 'harvest') return true
  sixSlot(s)
  if (sixRigUp(f)) return true
  p.tell(TR('sf_rig_wait').color('red'))
  return false
}

// ---------- the targets of a sabotage ----------
function sixBuildTargets(s, run) {
  const level = frontLevel(s), list = []
  run.targets = run.plan.targets.map((t, i) => {
    for (let k = 0; k < 6; k++) {
      let x = Math.floor(t.x) + k, z = Math.floor(t.z), y = frontHigh(level, x, z)
      if (String(level.getBlock(x, y, z).id) != 'minecraft:air' || String(level.getBlock(x, y + 1, z).id) != 'minecraft:air') continue
      list.push([x, y, z, SIX_TARGETS[i]], [x, y + 1, z, SIX_TARGETS[i]])
      return { x: x, y: y, z: z }
    }
    return null
  })
  sixBlocksKeep(s, list) // written before the first block stands
  list.forEach(b => frontRun(s, `setblock ${b[0]} ${b[1]} ${b[2]} ${b[3]} keep`))
}
// Once no battle needs them; a block that is no longer ours is left alone
function sixClear(s) {
  const level = frontLevel(s), left = []
  sixBlocks(s).forEach(b => {
    if (!sixTickets(s, [b[0], b[2], b[0], b[2]])) { left.push(b); return }
    if (String(level.getBlock(b[0], b[1], b[2]).id) == b[3]) frontRun(s, `setblock ${b[0]} ${b[1]} ${b[2]} minecraft:air`)
  })
  sixBlocksKeep(s, left)
}
const sixIsTarget = (s, block) => sixBlocks(s).length > 0 && String(block.level.dimension) == FRONT_DIM &&
  sixBlocks(s).some(b => b[0] == block.x && b[1] == block.y && b[2] == block.z)
BlockEvents.broken(e => { if (e.server && sixIsTarget(e.server, e.block)) e.cancel() })
BlockEvents.rightClicked(e => {
  const p = e.player, bat = frontMem.bat, run = bat ? bat.six : null
  if (!p || !run || String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:front_charge' || String(e.block.level.dimension) != FRONT_DIM) return
  if (run.x.aim == 'sabotage') {
    let i = run.targets.findIndex(t => !!t && t.x == e.block.x && t.z == e.block.z && (t.y == e.block.y || t.y + 1 == e.block.y))
    if (i < 0 || run.x.set[i]) return
    if (!run.jobs.some(j => j.id == frontId(p))) run.jobs.push({ id: frontId(p), i: i, t: 0 })
    e.cancel()
  } else if (run.x.aim == 'ambush') {
    // along the road, two blocks at most from its middle
    let a = run.plan.road[0], b = run.plan.road[1], ux = (b.x - a.x) / SIX_AMB.road, uz = (b.z - a.z) / SIX_AMB.road
    let d = (e.block.x - a.x) * ux + (e.block.z - a.z) * uz, off = Math.abs((e.block.z - a.z) * ux - (e.block.x - a.x) * uz)
    if (off > 2.5 || d < 4 || d > SIX_AMB.road - 4) { p.tell(TR('sf_mine_road').color('red')); return }
    dvTake(p, 'dune:front_charge', 1)
    run.x.mines.push(d)
    p.tell(TR('sf_mine_set').color('green'))
    e.cancel()
  }
})
function sixPlanting(s, run) {
  run.jobs = run.jobs.filter(job => {
    let p = frontOnline(s, job.id), t = run.targets[job.i]
    if (run.x.set[job.i]) return false
    if (!p || !p.isAlive() || frontFar(p, t.x, t.z) > 4 || !dvCount(p, 'dune:front_charge')) {
      if (p) p.tell(TR('front.plant.stopped').color('red'))
      return false
    }
    job.t++
    s.runCommandSilent(`title ${p.username} title {"text":""}`)
    s.runCommandSilent(`title ${p.username} subtitle ${TJ('front.plant', 'gold', String(SIX_SAB.plant - job.t))}`)
    if (job.t < SIX_SAB.plant) return true
    dvTake(p, 'dune:front_charge', 1)
    sixSet(run.x, job.i)
    soundAt(frontLevel(s), t.x, t.y, t.z, 'minecraft:entity.tnt.primed', 'block', 1, 1)
    return false
  })
}

// ---------- the start ----------
// Called by frontBegin, before the operation is saved. The powder of the depot is given as charges: it does not come back.
function sixMuster(s, f, here) {
  frontMem.bat.gun = false // their gun is only there against an attack
  if (f.aim == 'sabotage' || f.aim == 'ambush') {
    let n = sixCharges(f), p = frontOnline(s, here[0])
    if (f.snap) f.snap.have.powder = 0
    if (n > 0 && p) { p.give(Item.of('dune:front_charge', n)); p.tell(TR('sf_charges', n).color('green')) }
  }
  here.forEach(id => { let p = frontOnline(s, id); if (p) { p.tell(TR('sf_how_' + f.aim).color('aqua')); sixButtons(s, p, f) } })
}
function sixButtons(s, p, f) {
  if (f.aim == 'harvest') dvTellraw(s, p, [dvButton('sf_button_lift', 'green', '/dune_six lift')])
  if (f.aim == 'evacuate') dvTellraw(s, p, [dvButton('sf_button_send', 'green', '/dune_six send')])
}
// The ground first: the battle counts from the second all of it is loaded
function sixRaise(s, st, plan, site) {
  const bat = frontMem.bat, f = st.front
  bat.sixWait = (bat.sixWait || 0) + 1
  if (!sixTickets(s, sixBox(plan, site))) {
    if (bat.sixWait > 90) { frontMem.bat = null; frontReopen(s, st) }
    return false
  }
  bat.six = { x: sixBegin(f, bat.b), plan: plan, site: site, clock: 0, queue: [], jobs: [], targets: [], works: [], send: 0, lift: false, feint: 0, awake: 0,
    sentries: -1, moves: [], tick: 0, slow: false, told: false }
  if (f.aim == 'sabotage') sixBuildTargets(s, bat.six)
  return true
}

// ---------- one look at the world a second ----------
function sixLook(s) {
  const all = { ours: [], theirs: [], sentries: [], carts: {}, folk: {}, live: 0 }
  frontLevel(s).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.isEmpty() || !en.isAlive()) return
    let front = tags.contains('dune_front')
    if (!front && !tags.contains('dune_battle') && !tags.contains('dop') && !tags.contains('dune_field') && !tags.contains('drd') && !tags.contains('dco')) return
    all.live++
    if (!front || !tags.contains(FRONT_SESSION)) return
    if (tags.contains('dune_front_ours')) all.ours.push(en)
    else if (tags.contains('dune_front_theirs')) {
      all.theirs.push(en)
      if (tags.contains('dune_six_sentry')) all.sentries.push(en)
    } else if (tags.contains('dune_six')) {
      for (let i = 0; i < 8; i++) {
        if (tags.contains('dsc' + i)) all.carts[i] = en
        if (tags.contains('dsf' + i)) (all.folk[i] = all.folk[i] || []).push(en)
      }
    }
  })
  return all
}
const sixOff = (en, at) => Math.hypot(en.x - at.x, en.z - at.z)
const sixAt = (list, at, r) => list.filter(en => sixOff(en, at) <= r).length
// how many stand at each place, everyone counted at the nearest one only
function sixSort(list, places, r) {
  const out = places.map(() => 0)
  list.forEach(en => {
    let best = -1, far = r
    places.forEach((at, i) => { let d = sixOff(en, at); if (d <= far) { far = d; best = i } })
    if (best >= 0) out[best]++
  })
  return out
}
// What the eyes of the enemy catch. A sentry looks one way at a time; a soldier of ours is never discreet.
function sixNoticed(eyes, men, ours, turning) {
  let sum = 0
  eyes.forEach(en => {
    let a = yawOf(en) * Math.PI / 180, lx = -Math.sin(a), lz = Math.cos(a)
    let faces = (q, d) => !turning || d < 4 || ((q.x - en.x) * lx + (q.z - en.z) * lz) / d > 0.3
    men.forEach(p => {
      let d = Math.max(0.1, sixOff(p, en))
      if (d <= SIX_SAB.sight && faces(p, d) && en.hasLineOfSight(p) == true) sum += sixNotice(d, p.isCrouching() == true, true)
    })
    ours.filter(q => sixOff(q, en) <= SIX_SAB.sight).slice(0, 3).forEach(q => { sum += sixNotice(Math.max(0.1, sixOff(q, en)), false, true) })
  })
  return sum
}
const SIX_NEAR = { hold: 64, harvest: 64, sabotage: 130, ambush: 130, evacuate: 110 }
const sixCentre = (plan, site, aim) => aim == 'harvest' ? plan.rig : aim == 'sabotage' || aim == 'ambush' ? plan.camp : site

// The smoke of the war goods hides those who come near a camp or a road
const sixHaze = f => typeof wgFx == 'function' ? 1 - wgFx(f, 'smoke', 'haze') : 1
// The figures sixStep asks for
const SIX_SEES = {
  hold: (s, f, run, all, men) => ({ guard: sixSort(all.ours.concat(men), run.plan.posts, 14), foes: sixSort(all.theirs, run.plan.posts, 14), works: run.works }),
  harvest: (s, f, run, all, men) => {
    let thump = false
    try { thump = HarvThumper.runningBetween(frontLevel(s), run.plan.rig.x, run.plan.rig.z, SIX_THUMP[0], SIX_THUMP[1]) == true } catch (err) { thump = false }
    const lift = run.lift
    run.lift = false
    return { guard: sixSort(all.ours.concat(men), run.plan.posts, 18), foes: sixSort(all.theirs, run.plan.posts, 18), thump: thump, lift: lift }
  },
  sabotage: (s, f, run, all, men) => {
    const camp = run.plan.camp, was = run.sentries
    run.sentries = all.sentries.length
    // hit but not killed: it fights and calls
    const awake = all.sentries.filter(en => en.getHealth() < en.getMaxHealth())
    awake.filter(en => en.isNoAi() == true).forEach(en => en.setNoAi(false))
    all.sentries.forEach((en, i) => {
      if (en.isNoAi() != true) return
      let yaw = Math.floor((run.clock + i * 3) / 6) % 4 * 90
      en.setPositionAndRotation(en.x, en.y, en.z, yaw, 0)
      en.setYHeadRot(yaw)
      en.setBodyYaw(yaw)
    })
    const show = all.ours.filter(en => { let d = sixOff(en, camp); return d >= 30 && d <= 60 }).length >= 4 && run.feint < SIX_FEINT
    if (show && ++run.feint == 1) sixTell(s, run, 'sf_feint', 'green')
    return { notice: sixNoticed(all.sentries, men, all.ours, true) * sixHaze(f) + awake.length * 8, killed: Math.max(0, was - run.sentries),
      away: men.length > 0 && men.every(p => sixOff(p, camp) >= SIX_SAB.away), feint: show }
  },
  ambush: (s, f, run, all, men) => {
    const at = run.x.carts.map(c => sixRoadAt(run.plan, c.d))
    const waits = i => run.queue.filter(q => q.lane == i).reduce((n, q) => n + q.n, 0)
    const ready = run.x.t >= run.x.go
    return { notice: ready ? sixNoticed(all.theirs, men, all.ours, false) * sixHaze(f) : 0, bar: run.x.carts.map(c => ready && c.state == 'roll' && c.d >= 0 && sixBarred(s, run.plan, c.d)),
      guard: at.map((q, i) => all.theirs.filter(en => en.getTags().contains('dse' + i) && sixOff(en, q) <= 24).length + waits(i)),
      grab: at.map(q => sixAt(all.ours.concat(men), q, 4) > 0) }
  },
  evacuate: (s, f, run, all, men) => {
    const at = run.x.cols.map(c => sixWalkAt(run.plan, c.d)), ours = all.ours.concat(men), send = run.send
    run.send = 0
    return { guard: sixAt(ours, run.plan.wait, 16), home: sixAt(all.theirs, run.plan.wait, 16), works: run.works[0] || 0, esc: at.map(q => sixAt(ours, q, 12)),
      foes: at.map(q => sixAt(all.theirs, q, 12)), slow: run.slow, send: send }
  }
}

// ---------- what the rules ask for ----------
const sixFighters = s => frontMem.bat.ids.map(id => frontOnline(s, id)).filter(p => !!p && p.isAlive() == true && String(p.level.dimension) == FRONT_DIM)
function sixTell(s, run, key, color, a, b) { sixFighters(s).forEach(p => p.tell(TR(key, a, b).color(color))) }
const sixSide = (run, from, at) => direction(from.x - at.x, from.z - at.z)
function sixSpend(s, st, run, ours) {
  const f = st.front, bat = frontMem.bat, short = typeof cwSpend == 'function' ? cwSpend(s, f, bat) : frontSpend(f)
  run.slow = !!(short.bread || short.water)
  ours.forEach(en => {
    if (short.water) en.setHealth(Math.min(en.getHealth(), en.getMaxHealth() / 2))
    else if (!short.bread) en.setHealth(en.getMaxHealth())
    en.frontNoShot(!!short.powder)
  })
  sixWave(s, st, ours)
}
// The war goods count from here (dune_wargoods.js): assaults 1, 3 and 5, or the only moment of a sabotage and of an ambush
function sixWave(s, st, ours) {
  frontMem.bat.wave++
  frontMem.bat.since = 0
  if (typeof wgWave == 'function') wgWave(s, st, ours)
  if (typeof supWave == 'function') supWave(s, st, ours) // dune_supply.js
}
const sixBlast = (s, at) => {
  const y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
  frontRun(s, `particle minecraft:explosion_emitter ${at.x} ${y + 1} ${at.z} 1 0.5 1 0 4 force`)
  soundAt(frontLevel(s), at.x, y, at.z, 'minecraft:entity.generic.explode', 'block', 4, 0.7)
}
const SIX_DOES = {
  warn: (s, st, run, all, e) => sixTell(s, run, 'sf_warn', 'yellow', sixSide(run, run.plan.from[e.lane], run.site)),
  foes: (s, st, run, all, e) => {
    run.queue.push({ lane: e.lane, n: e.n })
    if (run.x.aim == 'hold') return
    const at = run.plan.from[e.lane], mid = sixCentre(run.plan, run.site, run.x.aim)
    if (run.x.aim != 'sabotage') sixTell(s, run, 'sf_warn', 'yellow', sixSide(run, at, mid))
  },
  spend: (s, st, run, all) => sixSpend(s, st, run, all.ours),
  sign: (s, st, run, all, e) => {
    const rig = run.plan.rig
    sixMem.wake = wakeStart(frontLevel(s), 'harvester', rig.x, frontHigh(frontLevel(s), Math.floor(rig.x), Math.floor(rig.z)), rig.z, e.n, null)
    sixTell(s, run, 'sf_worm', 'red', e.n)
    sixFighters(s).forEach(p => sixButtons(s, p, st.front))
  },
  lift: (s, st, run) => sixTell(s, run, 'sf_lift', 'green', SIX_LOAD.lift),
  worm: (s, st, run) => sixWormTakes(s, run),
  sentries: (s, st, run, all, e) => {
    for (let i = 0; i < e.n; i++) run.queue.push({ lane: 0, n: 1, sentry: run.plan.sentries[i] })
    run.sentries = 0
    sixWave(s, st, all.ours)
  },
  wary: (s, st, run) => sixTell(s, run, 'sf_wary', 'yellow'),
  alarm: (s, st, run, all) => {
    all.sentries.forEach(en => { if (en.isNoAi() == true) en.setNoAi(false) })
    soundAt(frontLevel(s), run.plan.camp.x, run.site.y, run.plan.camp.z, 'minecraft:event.raid.horn', 'hostile', 4, 1)
    sixTell(s, run, 'sf_alarm', 'red', SIX_SAB.alarm)
  },
  boom: (s, st, run) => run.targets.forEach((t, i) => { if (t && run.x.set[i]) sixBlast(s, t) }),
  convoy: (s, st, run, all, e) => {
    sixWave(s, st, all.ours)
    for (let i = 0; i < e.n; i++) run.queue.push({ lane: i % 3, n: 1 })
    sixTell(s, run, 'sf_convoy', 'yellow', sixSide(run, run.plan.road[0], run.plan.camp))
  },
  spotted: (s, st, run, all, e) => {
    for (let i = 0; i < e.n; i++) run.queue.push({ lane: i % 3, n: 1 })
    sixTell(s, run, 'sf_spotted', 'red')
  },
  halt: (s, st, run) => sixTell(s, run, 'sf_halt', 'green'),
  mine: (s, st, run, all, e) => sixBlast(s, sixRoadAt(run.plan, run.x.carts[e.cart].d)),
  gone: (s, st, run) => sixTell(s, run, 'sf_gone', 'red'),
  taken: (s, st, run) => sixTell(s, run, 'sf_taken', 'green'),
  safe: (s, st, run) => {
    soundAt(frontLevel(s), run.plan.safe.x, run.site.y, run.plan.safe.z, 'minecraft:entity.ender_dragon.flap', 'neutral', 3, 0.6)
    sixTell(s, run, 'sf_safe', 'green', sixSaved(run.x), sixAsked(run.x))
  },
  flight: (s, st, run) => { sixTell(s, run, 'sf_flight', 'aqua'); sixFighters(s).forEach(p => sixButtons(s, p, st.front)) }
}
// The worm takes the machine; whoever is still beside it on the sand is hunted, like at a harvest patrol (dune_harvest.js)
function sixWormTakes(s, run) {
  const id = sixMem.wake, rig = run.plan.rig
  let prey = null
  sixMem.wake = null
  sixTell(s, run, 'sf_worm_took', 'red')
  if (id == null) return
  sixFighters(s).filter(p => sixOff(p, rig) <= 48 && noisePrey(p) && !immInBase(p) && !pranaStill(p) && (overSand(p) || noiseReach(p)))
    .forEach(p => { if (!prey || sixOff(p, rig) < sixOff(prey, rig)) prey = p })
  if (!prey) { wakeDrop(id); return }
  const k = String(prey.uuid)
  if (wormRuns[k]) wormLost(s, k, null, null)
  if (!duneWakes.surface(id, prey)) return
  wormPending[k] = true
  wormRest(s, k)
}
// The soldiers that are due, three a second, as long as the planet has room for them
function sixPour(s, f, run, all) {
  const kinds = FRONT_FOES[f.foe], plan = run.plan
  let n = Math.min(3, sixRoom(s.persistentData.getInt('dune_front_soldiers') || 120, all.live, all.theirs.length))
  while (n > 0 && run.queue.length) {
    let q = run.queue[0], from = q.sentry, to = q.sentry, order = 'hold', tags = '', extra = ''
    if (q.sentry) { tags = ',"dune_six_sentry"'; extra = ',NoAI:1b' }
    else if (f.aim == 'ambush') { from = sixRoadAt(plan, run.x.carts[q.lane].d); to = from; tags = `,"dse${q.lane}"` }
    else {
      from = plan.from[q.lane]
      to = f.aim == 'sabotage' ? plan.camp : f.aim == 'evacuate' ? (q.lane ? sixWalkAt(plan, SIX_EVA.way / 2) : plan.wait) : plan.posts[q.lane]
      order = 'attack'
    }
    if (!fieldLoaded(s, from.x, from.z) || !fieldLoaded(s, to.x, to.z)) return
    frontSummon(s, f.id, kinds[(run.clock + n + run.queue.length) % kinds.length], 'theirs', 0, from, to, order, extra, tags)
    all.live++
    n--
    if (--q.n <= 0) run.queue.shift()
  }
}

// ---------- the carts and the people ----------
const sixLive = '"dune_front","dune_six"'
function sixCarts(s, f, run, all) {
  run.x.carts.forEach((c, i) => {
    let cart = all.carts[i], shown = run.x.t > run.x.go && c.d >= 0 && c.state != 'gone' && c.state != 'taken'
    if (!shown) { if (cart) cart.discard(); return }
    let at = sixRoadAt(run.plan, c.d)
    if (!cart) {
      if (fieldLoaded(s, at.x, at.z)) frontRun(s, `summon dune_vehicles:buggy ${at.x} ${frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))} ${at.z} ` +
        `{Invulnerable:1b,Tags:[${sixLive},"${FRONT_SESSION}","dfo${f.id}","dsc${i}"]}`)
      return
    }
    sixMove(run, cart, at)
    let y = frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))
    all.theirs.filter(en => en.getTags().contains('dse' + i) && String(en.frontOrderName()) != 'escort').forEach(en => en.frontOrder('escort', at.x, y, at.z, String(cart.uuid)))
  })
}
// A group that waits shows one person, the others sit in the shelter of the depot; a group on its way is shown whole
function sixFolk(s, f, run, all) {
  const look = SIX_LOOKS[f.house] || 'atreides'
  run.x.cols.forEach((c, i) => {
    let here = all.folk[i] || [], n = c.state == 'walk' ? c.n : c.state == 'wait' ? 1 : 0
    let mid = sixWalkAt(run.plan, c.d), px = run.site.dz, pz = run.site.dx
    let spot = j => c.state == 'wait' ? { x: mid.x + px * (i - 3) * 1.5, z: mid.z + pz * (i - 3) * 1.5 }
      : { x: mid.x + px * ((i % 2) * 5 - 2.5) + (j % 2) * 1.3, z: mid.z + pz * ((i % 2) * 5 - 2.5) + Math.floor(j / 2) * 1.3 }
    here.slice(n).forEach(en => en.discard())
    for (let j = 0; j < n; j++) {
      let at = spot(j)
      if (here[j]) { sixMove(run, here[j], at); continue }
      if (fieldLoaded(s, at.x, at.z)) frontRun(s, `summon minecraft:villager ${at.x} ${frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z))} ${at.z} ` +
        `{NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomName:'{"translate":"dune.sf_civilian","insertion":"dune:${look}/citizen"}',` +
        `Tags:[${sixLive},"${FRONT_SESSION}","dfo${f.id}","dsf${i}"]}`)
    }
  })
}
function sixMove(run, en, at) {
  if (sixOff(en, at) < 0.2) return
  run.moves.push({ en: en, a: { x: en.x, z: en.z }, b: at, yaw: Math.atan2(en.x - at.x, at.z - en.z) * 180 / Math.PI })
}
function sixDraw(s, run) {
  const k = Math.min(1, (s.tickCount - run.tick) / 20), level = frontLevel(s)
  run.moves.forEach(m => {
    let x = m.a.x + (m.b.x - m.a.x) * k, z = m.a.z + (m.b.z - m.a.z) * k
    if (m.en.isAlive() && fieldLoaded(s, x, z)) m.en.setPositionAndRotation(x, frontHigh(level, Math.floor(x), Math.floor(z)), z, m.yaw, 0)
  })
}
// The group on its way that is closest to these soldiers: they can be told to escort it (dune_front.js, dune_baton.js)
const sixWalks = () => !!frontMem.bat && !!frontMem.bat.six && frontMem.bat.six.x.aim == 'evacuate' && frontMem.bat.six.x.cols.some(c => c.state == 'walk')
function sixGuide(s, men) {
  if (!sixWalks()) return null
  const all = sixLook(s), run = frontMem.bat.six
  let best = null, far = 48
  run.x.cols.forEach((c, i) => {
    if (c.state != 'walk' || !all.folk[i]) return
    let d = Math.min.apply(null, men.map(en => sixOff(en, all.folk[i][0])))
    if (d <= far) { far = d; best = all.folk[i][0] }
  })
  return best
}
ItemEvents.entityInteracted(e => { if (e.server && e.target.getTags().contains('dune_six')) e.cancel() })

// ---------- the battle, once a second ----------
const sixClockText = n => Math.floor(n / 60) + ':' + (n % 60 < 10 ? '0' : '') + n % 60
function sixStatus(f, run) {
  const x = run.x, t = n => String(Math.max(0, Math.round(n)))
  if (x.aim == 'hold') return TJ('sf_st_hold', 'gold', sixClockText(Math.max(0, SIX_HOLD.long - x.t)), t(x.breach))
  if (x.aim == 'harvest') return TJ('sf_st_harvest', 'gold', t(x.load), t(x.hull), f.scouted || x.worm - x.t <= SIX_LOAD.sign ? sixClockText(Math.max(0, x.worm - x.t)) : '?')
  if (x.aim == 'sabotage') return x.alarm >= 0 ? TJ('sf_st_alarm', 'red', t(x.alarm)) : TJ('sf_st_sabotage', 'gold', t(x.set.filter(v => v).length), String(SIX_SAB.enough), t(x.alert))
  if (x.aim == 'ambush') {
    if (x.t < x.go) return TJ('sf_st_wait', 'gold', f.scouted ? sixClockText(x.go - x.t) : '?')
    return TJ('sf_st_ambush', 'gold', t(x.carts.filter(c => c.state == 'taken').length), String(SIX_AMB.enough), t(x.carts.filter(c => c.state == 'gone').length))
  }
  return TJ('sf_st_evacuate', 'gold', t(sixSaved(x)), t(sixAsked(x)), t(x.lost), t(x.cols.filter(c => c.state == 'wait').length))
}
function sixSecond(s, st) {
  const f = st.front, bat = frontMem.bat, site = frontSite(s)
  sixSlot(s)
  if (!bat.six && !sixRaise(s, st, sixGround(f, site), site)) return
  const run = bat.six, x = run.x, plan = run.plan
  run.clock++
  bat.since++
  if (run.clock % 20 == 0) sixTickets(s, sixBox(plan, site))
  if (run.clock % 10 == 1) run.works = x.aim == 'evacuate' ? [sixWalls(s, plan.wait, 8)] : x.aim == 'hold' ? plan.posts.map(q => sixWalls(s, q, 6)) : []
  const all = sixLook(s), centre = sixCentre(plan, site, x.aim), men = sixFighters(s).filter(p => sixOff(p, centre) <= SIX_NEAR[x.aim])
  const o = SIX_SEES[x.aim](s, f, run, all, men)
  o.near = men.length
  sixStep(f, x, o).forEach(e => { if (SIX_DOES[e.e]) SIX_DOES[e.e](s, st, run, all, e) })
  if (x.end) {
    if (x.gain) f.gain = x.gain
    run.moves = []
    frontEnd(s, st, x.end)
    return
  }
  if (typeof wgSecond == 'function') wgSecond(s, st, all.ours, all.theirs) // dune_wargoods.js
  if (typeof vetBattle == 'function') vetBattle(s, 'second', f, { mine: all.ours, foes: all.theirs, mark: frontMem.bat && frontMem.bat.mark, wave: 0 }) // dune_veteran.js
  sixPour(s, f, run, all)
  sixPlanting(s, run)
  run.moves = []
  run.tick = s.tickCount
  if (x.aim == 'ambush') {
    sixCarts(s, f, run, all)
    if (run.clock % 2) x.mines.forEach(d => { let at = sixRoadAt(plan, d); frontRun(s, `particle minecraft:smoke ${at.x} ${frontHigh(frontLevel(s), Math.floor(at.x), Math.floor(at.z)) + 0.3} ${at.z} 0.3 0.1 0.3 0 4 force`) })
  }
  if (x.aim == 'evacuate') sixFolk(s, f, run, all)
  if (x.aim == 'harvest' && !run.told && x.load >= SIX_LOAD.least) {
    run.told = true
    sixTell(s, run, 'sf_enough', 'green')
    men.forEach(p => sixButtons(s, p, f))
  }
  const line = sixStatus(f, run)
  men.forEach(p => s.runCommandSilent(`title ${p.username} actionbar ${line}`))
}
ServerEvents.tick(e => {
  const s = e.server, run = frontMem.bat ? frontMem.bat.six : null
  if (run && s.tickCount % 2 == 0) sixDraw(s, run)
  if (s.tickCount % 20 != 7 || s.players.size() == 0) return
  sixMem.clock++
  if (sixMem.wake != null && !run) { wakeDrop(sixMem.wake); sixMem.wake = null }
  if (!run && sixMem.clock % 5 == 0 && sixBlocks(s).length) sixClear(s)
  sixRigSecond(s)
})

// ---------- before the battle ----------
// Called every five seconds by dune_front.js while the operation is open. True once someone saw what matters.
function sixScout(s, f, site) {
  const plan = sixGround(f, site), x = sixBegin(f, f.n)
  const at = f.aim == 'sabotage' ? plan.camp : f.aim == 'ambush' ? plan.road[0] : plan.from[x.lanes[0]]
  return joueurs(s).some(p => frontFar(p, at.x, at.z) <= (f.aim == 'sabotage' ? 45 : 28))
}
const sixName = f => TR('sf_aim_' + f.aim)
function sixTold(s, f, result) {
  const land = TR('war.land.' + f.land)
  s.tell(TR(result == 'won' || result == 'lost' ? `sf_end_${f.aim}_${result}` : result == 'off' ? 'sf_off' : 'sf_late', result == 'won' || result == 'lost' ? land : sixName(f), land).color(result == 'won' ? 'gold' : result == 'lost' ? 'red' : 'gray'))
}
// The first line of an operation, for the announcement, the card and the war day
const sixTitle = (st, f) => TR('sf_card', TR('house.' + f.house).color(WAR_TONES[f.house]), sixName(f), TR('war.land.' + f.land), Math.max(0, f.until - st.day))
function sixCard(s, p, st) {
  const f = st.front, site = frontSite(s)
  p.tell(sixTitle(st, f).color('gold'))
  p.tell(TR('sf_why_' + f.why).color('gray'))
  p.tell(TR('sf_how_' + f.aim).color('aqua'))
  if (!f.scouted || !site) p.tell(TR('sf_unseen').color('gray'))
  else {
    let plan = sixGround(f, site), x = sixBegin(f, f.n)
    let side = i => sixSide(null, plan.from[x.lanes[i]], f.aim == 'harvest' ? plan.rig : site)
    if (f.aim == 'hold' || f.aim == 'evacuate') p.tell(TR('sf_seen_lanes', side(0), side(1), side(2)).color('green'))
    if (f.aim == 'harvest') p.tell(TR('sf_seen_harvest', sixClockText(x.worm), side(0)).color('green'))
    if (f.aim == 'sabotage') p.tell(TR('sf_seen_sabotage', Math.min(8, sixMen(SIX_SAB.sentries, f.n, f.diff))).color('green'))
    if (f.aim == 'ambush') p.tell(TR('sf_seen_ambush', sixClockText(x.go), sixSide(null, plan.road[0], site)).color('green'))
  }
  sixSlot(s)
  if (f.aim == 'harvest' && !sixRigUp(f)) p.tell(TR('sf_rig_wait').color('yellow'))
  if (frontMem.bat && frontMem.bat.six) sixButtons(s, p, f)
}

// ---------- commands ----------
function sixAsk(s, p, what) {
  const run = frontMem.bat ? frontMem.bat.six : null
  if (!run || run.x.aim != (what == 'lift' ? 'harvest' : 'evacuate') || frontMem.bat.ids.indexOf(frontId(p)) < 0) { p.tell(TR('front.no_muster').color('red')); return }
  if (what == 'lift') {
    if (run.x.lift >= 0) return
    if (run.x.load < SIX_LOAD.least) p.tell(TR('sf_too_soon', Math.floor(run.x.load), SIX_LOAD.least).color('red'))
    else run.lift = true
  } else if (frontFar(p, run.plan.wait.x, run.plan.wait.z) > 24) p.tell(TR('front.at_depot').color('red'))
  else if (run.x.seats <= 0) p.tell(TR('sf_no_seat', run.x.back).color('red'))
  else if (run.x.cols.some(c => c.state == 'wait')) { run.send = 1; p.tell(TR('sf_sent').color('green')) }
}
// An operation with a given aim, for the operators
function sixForce(s, p, aim, house) {
  const st = warGet(s), land = Object.keys(WAR_LANDS).filter(l => st.own[l] != house && st.own[l] != 'bene_gesserit')[0], pick = sixScores(st, house, land)[aim]
  if (!pick) { let no = sixWhyNot(st, house, land, aim); p.tell(TR(no[0], no[1], no[2]).color('red')); return }
  if (frontLive(st)) frontEnd(s, st, 'off')
  frontInputs(s, st)
  s.persistentData.putBoolean('dune_front_off', false)
  st.frontOff = false
  frontStart(st, house, pick.land, st.frontN, st.frontD, true)
  sixApply(st, { aim: aim, land: pick.land, foe: pick.foe, why: pick.why })
  warPut(s, st)
  if (!frontPlace(s)) p.tell(TR('front.op.no_site').color('red'))
  frontAnnounce(s, st)
}
ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_six').then(C.literal('lift').executes(later((s, p) => sixAsk(s, p, 'lift')))).then(C.literal('send').executes(later((s, p) => sixAsk(s, p, 'send')))))
  let root = C.literal('dune_sixfront').requires(src => src.hasPermission(2))
  SIX_AIMS.forEach(a => {
    let aim = C.literal(a)
    WAR_KEYS.filter(h => h != 'bene_gesserit').forEach(h => { aim.then(C.literal(h).executes(later((s, p) => sixForce(s, p, a, h)))) })
    root.then(aim)
  })
  e.register(root)
})
