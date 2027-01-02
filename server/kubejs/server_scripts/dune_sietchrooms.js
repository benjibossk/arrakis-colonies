// Game side of the common cistern and the rooms under the sietch (rules: dune_sietchrooms_engine.js).
// The naib opens the way: a hatch in the floor of the sietch, a ladder, the hall of the cistern under it. Water comes
// by Create pipes into the intake tank, by a bucket on that tank, or from the death-stills. Nothing is dug where the
// ground is not sound rock or sand all the way through, so nothing a player built is ever replaced, in old worlds too.
// State, shared by everyone: server.persistentData 'dune_cistern'.
const SroomPos = Java.loadClass('net.minecraft.core.BlockPos')
const SroomCaps = Java.loadClass('net.neoforged.neoforge.capabilities.Capabilities$FluidHandler')
const SroomAction = Java.loadClass('net.neoforged.neoforge.fluids.capability.IFluidHandler$FluidAction')
const SroomFluids = Java.loadClass('net.minecraft.world.level.material.Fluids')
const SroomColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const SROOM_DIM = 'dune:arrakis'
const SROOM_READS = 3000   // blocks read per tick while looking for rock
const sroomJobs = {}       // searches under way, by player name
const sroomWarned = {}     // rooms already told as blocked, since the server started

function sroomLoad(server) {
  const text = String(server.persistentData.getString('dune_cistern'))
  return text ? Object.assign(sroomNew(), JSON.parse(text)) : sroomNew()
}
const sroomSave = (server, st) => server.persistentData.putString('dune_cistern', JSON.stringify(st))
const sroomNow = server => Number(server.overworld().time)
function sroomAll(server, text) { server.players.forEach(p => { if (String(p.level.dimension) == SROOM_DIM) p.tell(text) }) }
const sroomRoomName = name => TR('str.room.' + name)
// after anything that raises the level
function sroomAfter(server, st) {
  sroomTiers(st).forEach(name => sroomAll(server, TR('str.opened', sroomRoomName(name)).color('aqua')))
  sroomSave(server, st)
}
function sroomSiteAt(st, x, z) { return st.sites.find(q => Math.max(Math.abs(q.naib[0] - x), Math.abs(q.naib[1] - z)) < 48) }

// ---------- the ground ----------
// every block of the box is loaded, natural and outside any colony; else the first one that is not: [x, y, z]
function sroomBad(level, box, count) {
  const manager = SroomColonies.getInstance()
  for (let i = 0; i < 4; i++) {
    let x = box[i & 1 ? 3 : 0], z = box[i & 2 ? 5 : 2]
    if (!level.isLoaded(new SroomPos(x, box[1], z)) || manager.getColonyByPosFromWorld(level, new SroomPos(x, box[1], z)) != null) return [x, box[1], z]
  }
  for (let y = box[1]; y <= box[4]; y++)
    for (let x = box[0]; x <= box[3]; x++)
      for (let z = box[2]; z <= box[5]; z++) {
        if (count) count.reads++
        if (!sroomNatural(String(level.getBlock(x, y, z).id))) return [x, y, z]
      }
  return null
}
const sroomClear = (level, site, name, count) => sroomBoxes(name, site.drop).every(b => sroomBad(level, sroomWorldBox(site, b), count) === null)
function sroomHatchFits(level, x, y, z) {
  return SROOM_SIETCH_FLOOR.indexOf(String(level.getBlock(x, y, z).id)) >= 0
    && String(level.getBlock(x, y + 1, z).id) == 'minecraft:air' && String(level.getBlock(x, y + 2, z).id) == 'minecraft:air'
}
function sroomRun(server, site, plan, mode) {
  plan.forEach(o => {
    const b = sroomWorldBox(site, o)
    server.runCommandSilent(`execute in ${site.dim} run fill ${b[0]} ${b[1]} ${b[2]} ${b[3]} ${b[4]} ${b[5]} ${sroomState(site, o[6])}${mode || ''}`)
  })
}

// ---------- the search ----------
function sroomNaib(p) {
  return p.level.getEntities().find(en => en.tags.contains('dune_npc_fremen_naib') && en.distanceToSqr(p) < 64) || null
}
function sroomDig(server, p) {
  if (!sietchGuest(p)) return
  const naib = String(p.level.dimension) == SROOM_DIM ? sroomNaib(p) : null
  if (!naib) { p.tell(TR('str.far').color('gray')); return }
  const site = sroomSiteAt(sroomLoad(server), naib.x, naib.z)
  if (site) { p.tell(TR('str.already', site.x, site.y, site.z).color('aqua')); return }
  if (sroomJobs[p.username]) return
  p.tell(TR('str.searching').color('gray'))
  sroomJobs[p.username] = { level: p.level, x: Math.floor(naib.x), y: Math.floor(naib.y) - 1, z: Math.floor(naib.z), ring: sroomRing(), pass: 0, drop: 0, i: 0 }
}
// Tries candidates until the budget of the tick is spent. First every room must fit, then the hall alone will do.
// Returns a site, null while there is more to try, false when there is nowhere.
function sroomSearch(job) {
  const count = { reads: 0 }
  while (count.reads < SROOM_READS) {
    if (job.i >= job.ring.length * 4) { job.i = 0; job.drop++ }
    if (job.drop >= SROOM.drops.length) { job.drop = 0; job.pass++ }
    if (job.pass > 1) return false
    let cell = job.ring[Math.floor(job.i / 4)], d = job.i % 4
    job.i++
    let site = { x: job.x + cell[0], y: job.y, z: job.z + cell[1], d: d, drop: SROOM.drops[job.drop], dim: SROOM_DIM, naib: [job.x, job.z], built: [], shown: -1 }
    let next = sroomAt(site, 1, 0, site.drop)
    count.reads += 2
    if (!sroomHatchFits(job.level, site.x, site.y, site.z) || !sroomHatchFits(job.level, next.x, next.y, next.z)) continue
    let names = job.pass ? ['hall'] : ['hall'].concat(SROOM_TIERS.map(t => t.room))
    if (names.every(name => sroomClear(job.level, site, name, count))) return site
  }
  return null
}
function sroomWork(server) {
  Object.keys(sroomJobs).forEach(who => {
    const job = sroomJobs[who], found = sroomSearch(job)
    if (found === null) return
    delete sroomJobs[who]
    const p = playerNamed(server, who), st = sroomLoad(server)
    if (found === false) { if (p) p.tell(TR('str.no_rock').color('gold')); return }
    let site = sroomSiteAt(st, job.x, job.z)
    if (!site) {
      site = found
      sroomRun(server, site, sroomPlan('hall', site.drop))
      site.built.push('hall')
      st.sites.push(site)
      sroomSave(server, st)
      soundAt(job.level, site.x, site.y, site.z, 'minecraft:block.stone.break', 'block', 1, 0.6)
    }
    if (p) p.tell(TR('str.dug', site.x, site.y, site.z).color('aqua'))
  })
}

// ---------- the cistern ----------
function sroomIntake(st, block, level) {
  return st.sites.find(q => {
    const at = sroomAt(q, SROOM_INTAKE[0], SROOM_INTAKE[1], SROOM_INTAKE[2])
    return at.x == block.x && at.y == block.y && at.z == block.z && q.dim == String(level.dimension)
  })
}
// Takes the water of the intake tank, only as much as the cistern holds: the rest waits in the tank and the pipes.
function sroomDrain(level, site, st) {
  const at = sroomAt(site, SROOM_INTAKE[0], SROOM_INTAKE[1], SROOM_INTAKE[2])
  if (!sroomSpace(st)) return 0
  try {
    let tank = level.getCapability(SroomCaps.BLOCK, new SroomPos(at.x, at.y, at.z), null)
    if (tank == null) return 0
    let held = tank.getFluidInTank(0)
    if (held.getAmount() <= 0 || !held.getFluid().isSame(SroomFluids.WATER)) return 0
    let out = tank.drain(held.copyWithAmount(Math.min(held.getAmount(), sroomSpace(st))), SroomAction.EXECUTE)
    return sroomPour(st, out.getAmount())
  } catch (err) {
    if (!sroomWarned.tank) console.error(`[dune] the intake of the cistern cannot be read: ${err}`)
    sroomWarned.tank = true
    return 0
  }
}
// the rooms reached and not yet dug at this sietch, and the water behind the wall
function sroomKeep(server, level, site, st) {
  let changed = false
  SROOM_TIERS.slice(0, st.opened).forEach(t => {
    if (site.built.indexOf(t.room) >= 0) return
    const box = sroomWorldBox(site, sroomBoxes(t.room, site.drop)[0])
    if (!level.isLoaded(new SroomPos(box[0], box[1], box[2])) || !level.isLoaded(new SroomPos(box[3], box[1], box[5]))) return
    const bad = sroomBad(level, box)
    if (bad === null) {
      sroomRun(server, site, sroomPlan(t.room, site.drop))
      if (t.room == 'garden') [40, 120].forEach(n => server.scheduleInTicks(n, () => sroomRun(server, site, sroomCrops(), ' keep')))
      site.built.push(t.room)
      changed = true
      soundAt(level, site.x, site.y - site.drop, site.z, 'minecraft:block.iron_door.open', 'block', 2, 0.6)
      return
    }
    const key = `${site.x},${site.z},${t.room}`
    if (sroomWarned[key]) return
    sroomWarned[key] = true
    sroomAll(server, TR('str.blocked', sroomRoomName(t.room), bad[0], bad[1], bad[2]).color('gold'))
  })
  const layers = sroomLayers(st)
  if (site.shown !== layers) {
    sroomRun(server, site, sroomGauge(layers))
    site.shown = layers
    changed = true
  }
  return changed
}
// the level of a sietch whose hall is loaded with somebody near, else null
function sroomNear(server, site) {
  let level = null
  server.players.forEach(p => { if (String(p.level.dimension) == site.dim && Math.abs(p.x - site.x) < 96 && Math.abs(p.z - site.z) < 96) level = p.level })
  if (!level) return null
  const box = sroomWorldBox(site, sroomBoxes('hall', site.drop)[0])
  return [[0, 2], [0, 5], [3, 2], [3, 5]].every(c => level.isLoaded(new SroomPos(box[c[0]], box[1], box[c[1]]))) ? level : null
}
function sroomTick(server) {
  if (Object.keys(sroomJobs).length) sroomWork(server)
  if (server.tickCount % 20 != 7 || !server.players.size()) return
  const st = sroomLoad(server), before = st.level
  const bodies = sroomBodies(st, server.persistentData.getInt('still_water'))
  if (bodies) sroomAll(server, TR('str.bodies', bodies).color('aqua'))
  const back = sroomReturn(st, sroomNow(server))
  if (back) sroomAll(server, TR('str.returned', back).color('aqua'))
  // only the sietches somebody stands near
  const near = st.sites.map(q => ({ site: q, level: sroomNear(server, q) })).filter(n => n.level !== null)
  near.forEach(n => sroomDrain(n.level, n.site, st))
  if (st.level != before) sroomAfter(server, st)
  let dug = false
  near.forEach(n => { if (sroomKeep(server, n.level, n.site, st)) dug = true })
  if (dug) sroomSave(server, st)
}
ServerEvents.tick(e => sroomTick(e.server))

// ---------- the hand ----------
function sroomStatus(p, st) {
  p.tell(TR('str.status', sroomBuckets(st), SROOM.cap).color('aqua'))
  const next = SROOM_TIERS[st.opened]
  p.tell((next ? TR('str.next', next.at, sroomRoomName(next.room)) : TR('str.full')).color('gray'))
}
function sroomTankUse(server, p, block) {
  const st = sroomLoad(server)
  const site = sroomIntake(st, block, p.level)
  if (!site) return false
  const held = String(p.mainHandItem.id)
  if (held == 'create:wrench') return true
  if (held == 'minecraft:air') { sroomStatus(p, st); return true }
  if (held != 'minecraft:water_bucket') return false
  if (!sietchGuest(p)) { p.tell(TR('str.stranger').color('red')); return true }
  if (sroomSpace(st) < SROOM.bucket) { p.tell(TR('str.cistern_full').color('gold')); return true }
  p.mainHandItem.shrink(1)
  p.give(Item.of('minecraft:bucket'))
  sroomPour(st, SROOM.bucket)
  soundAt(p.level, block.x, block.y, block.z, 'minecraft:item.bucket.empty', 'block', 1, 1)
  p.tell(TR('str.poured', sroomBuckets(st), SROOM.cap).color('aqua'))
  if (typeof duneQuestMark == 'function') duneQuestMark(server, p, 'cistern')   // dune_quest_marks.js
  sroomAfter(server, st)
  return true
}
BlockEvents.rightClicked('create:fluid_tank', e => {
  const p = e.player
  if (!p || String(e.hand) != 'MAIN_HAND') return
  if (sroomTankUse(e.server, p, e.block)) e.cancel()
})
// the intake belongs to the sietch
BlockEvents.broken('create:fluid_tank', e => {
  if (e.player && sroomIntake(sroomLoad(e.server), e.block, e.player.level)) e.cancel()
})

// ---------- the tribe ----------
// said by the naib (dune_sietch.js) after the rest
function sroomTalk(p) {
  if (!sietchGuest(p)) return
  const server = p.server, st = sroomLoad(server), naib = sroomNaib(p)
  sroomStatus(p, st)
  const site = naib && sroomSiteAt(st, naib.x, naib.z)
  if (site) p.tell(TR('str.already', site.x, site.y, site.z).color('gray'))
  else dvTellraw(server, p, [dvButton('str.dig_button', 'gold', '/dune_cistern dig')])
  if (typeof sfRow == 'function') sfRow(server, p)   // dune_sietchfarm.js
  if (st.decided >= st.opened) return
  p.tell(TR('str.ask').color('gold'))
  const n = st.decided
  dvTellraw(server, p, ['  ', dvButton('str.keep_button', 'yellow', `/dune_cistern decide ${n} keep`)])
  dvTellraw(server, p, ['  ', dvButton('str.plant_button', 'green', `/dune_cistern decide ${n} plant`, SROOM.plant)])
  dvTellraw(server, p, ['  ', dvButton('str.lend_button', 'aqua', `/dune_cistern decide ${n} lend`, SROOM.lend, SROOM.spice)])
}
function sroomChoose(server, p, n, choice) {
  if (!sietchGuest(p)) return
  if (!sroomNaib(p)) { p.tell(TR('str.far').color('gray')); return }
  const st = sroomLoad(server)
  const r = sroomDecide(st, n, choice, sroomNow(server))
  if (!r.ok) { p.tell(TR('str.' + r.why).color('gray')); return }
  sroomSave(server, st)
  if (r.spice) p.give(Item.of('dunemm:spice', r.spice))
  if (choice == 'plant') addRep(p, 5, 'cistern', 'fremen')
  sroomAll(server, TR('str.' + choice + '_done', p.username).color('green'))
}
// what the choices and the rooms change in the menu of the naib (dune_sietch.js)
function sroomPerks(server) {
  const st = sroomLoad(server)
  return { mend: st.opened > 0 ? 10 : 20, water: 2 + st.keep, saplings: 1 + st.plant, apples: 4 + 4 * st.plant }
}

// /dune_cistern: the level; dig and decide: next to the naib. Operators: /dune_cistern set <buckets>
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const run = (c, f) => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => f(p.server, p))
    return 1
  }
  let decide = C.literal('decide')
  SROOM_TIERS.forEach((t, n) => {
    let at = C.literal(String(n))
    SROOM_CHOICES.forEach(choice => { at = at.then(C.literal(choice).executes(c => run(c, (s, p) => sroomChoose(s, p, n, choice)))) })
    decide = decide.then(at)
  })
  e.register(C.literal('dune_cistern')
    .executes(c => run(c, (s, p) => sroomStatus(p, sroomLoad(s))))
    .then(C.literal('dig').executes(c => run(c, sroomDig)))
    .then(decide)
    .then(C.literal('set').requires(s => s.hasPermission(2)).then(C.argument('buckets', A.INTEGER.create(e)).executes(c => {
      const n = A.INTEGER.getResult(c, 'buckets')
      return run(c, (s, p) => {
        const st = sroomLoad(s)
        st.level = Math.max(0, Math.min(SROOM.cap, n)) * SROOM.bucket
        sroomAfter(s, st)
        sroomStatus(p, st)
      })
    }))))
})
