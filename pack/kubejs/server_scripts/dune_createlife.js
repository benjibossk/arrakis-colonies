// The works, in the game: /dune_works (rules and data: dune_createlife_engine.js, design: docs/CREATE_LIFE.md).
// Closed until an operator types /dune_works on. The five recipes are open whatever this says.
const ClPackage = Java.loadClass('com.simibubi.create.content.logistics.box.PackageItem')
const clMem = { fly: null, hold: [], num: 0, beacons: {} }   // beacons: uuid -> the one that stands at the mark of this flight
const clUid = p => String(p.uuid)
const clNo = (p, why) => p.tell(TR('cl.no.' + why).color('red'))

function clLoad(s) {
  let st = null
  try { st = JSON.parse(String(longLoad(s.persistentData, 'dune_works')) || 'null') } catch (err) { console.warn('[dune] the works could not be read: ' + err) }
  return Object.assign({ open: false, who: {} }, st || {})
}
function clSave(s, st) { longSave(s.persistentData, 'dune_works', JSON.stringify(st)) }   // dune_long.js
const clOf = (st, p) => (st.who[clUid(p)] = clBook(st.who[clUid(p)]))
// who is flying a survey, kept in memory: the clock does not read the book of everybody
function clFlying(s) {
  if (clMem.fly === null) {
    let st = clLoad(s), fly = {}
    Object.keys(st.who).forEach(u => { if (st.who[u].fly) fly[u] = true })
    clMem.fly = fly
  }
  return clMem.fly
}

// ---------- parcels: also for any other script that takes goods in (villages) ----------
// what a Create package holds: { address, goods: { id: count } }, or null when the stack is not one or is empty
function clParcel(stack) {
  if (!stack || stack.isEmpty() || ClPackage.isPackage(stack) != true) return null
  let box = ClPackage.getContents(stack), goods = {}
  for (let i = 0; i < box.getSlots(); i++) {
    let it = box.getStackInSlot(i)
    if (it.isEmpty()) continue
    let id = String(it.id)
    goods[id] = (goods[id] || 0) + Number(it.getCount())
  }
  return Object.keys(goods).length ? { address: clAddress(ClPackage.getAddress(stack)), goods: goods } : null
}
// Takes the parcel in the hand when it bears this address and holds only what `wants` still asks: gives its goods, or null.
function clParcelTake(p, address, wants) {
  let parcel = clParcel(p.mainHandItem)
  if (!parcel || parcel.address != clAddress(address) || !clAdd({ wants: wants }, {}, parcel.goods)) return null
  p.mainHandItem.shrink(1)
  return parcel.goods
}

// ---------- the list ----------
function clGoods(list) {
  let out = []
  list.forEach((q, i) => { if (i) out.push(', '); out.push(q[1] + ' '); out.push(ctItem(q[0])) })   // dune_contracts.js
  return out
}
function clCard(s, p) {
  let st = clLoad(s)
  if (!st.open) return clNo(p, 'closed')
  let book = clOf(st, p)
  p.tell(TR('cl.title', String(book.done.length), String(CL_ORDERS.length)).color('gold'))
  CL_LOOPS.forEach(loop => {
    p.tell(TR('cl.loop.' + loop).color('aqua'))
    CL_ORDERS.filter(o => o.loop == loop).forEach(o => {
      if (clDone(book, o.key)) return p.tell(TR('cl.done', TR('cl.order.' + o.key)).color('dark_green'))
      if (!clOpen(book, o)) return p.tell(TR('cl.later', TR('cl.order.' + o.key), TR('cl.order.' + o.after)).color('dark_gray'))
      p.tell(TR('cl.order.' + o.key).color('yellow'))
      p.tell(TR('cl.do.' + o.key).color('gray'))
      if (o.kind == 'parcel') dvTellraw(s, p, [Object.assign(TO('cl.send', TO('voyage.dest.' + o.to), o.to), { color: 'white' }), ' '].concat(clGoods(clMissing(o, book.part[o.key]))))
      else dvTellraw(s, p, [dvButton('cl.button.' + o.kind, 'green', '/dune_works ' + o.kind)])
    })
  })
  p.tell(TR('cl.yard').color('gray'))   // dune_repairyard.js
  dvTellraw(s, p, [dvButton('cl.button.give', 'green', '/dune_works give')])
}
// the button at the port's terminal (dune_voyages.js)
function clMenuRow(s, p) {
  if (clLoad(s).open) dvTellraw(s, p, [dvButton('cl.button.list', 'gold', '/dune_works'), ' ', dvButton('cl.button.give', 'green', '/dune_works give')])
}

// ---------- the end of an order ----------
function clEnd(s, st, p, o, gift) {
  if (!clFinish(clOf(st, p), o.key)) return
  p.tell(TR('cl.finished', TR('cl.order.' + o.key)).color('green'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 'player', 0.7, 1.2)   // main.js
  if (gift) Object.keys(o.gift).forEach(id => { s.runCommandSilent(`give ${p.username} ${id} ${o.gift[id]}`) })
}

function clGive(s, p) {
  let st = clLoad(s)
  if (!st.open) return clNo(p, 'closed')
  let parcel = clParcel(p.mainHandItem)
  if (!parcel) return clNo(p, 'parcel')
  let world = dvAtTerminal(s, p, TRADE_REACH)   // dune_voyages.js, dune_trade.js
  let book = clOf(st, p), got = clJudge(book, world, parcel.address, parcel.goods)
  if (got.why == 'address') return p.tell(TR('cl.no.address', world).color('red'))
  if (got.why) return clNo(p, got.why)
  let o = got.order
  p.mainHandItem.shrink(1)
  book.part[o.key] = got.part
  // the friends standing by have carried it too
  joueurs(s).forEach(q => {
    if (clUid(q) == clUid(p) || String(q.level.dimension) != String(p.level.dimension) || Math.hypot(q.x - p.x, q.z - p.z) > CL.share) return
    let his = clOf(st, q)
    if (!clOpen(his, o)) return
    his.part[o.key] = clShare(o, his.part[o.key], parcel.goods)
    if (clFull(o, his.part[o.key])) clEnd(s, st, q, o, false)
    else q.tell(TR('cl.shared', TR('cl.order.' + o.key)).color('gray'))
  })
  if (got.full) clEnd(s, st, p, o, true)
  else dvTellraw(s, p, [Object.assign(TO('cl.missing'), { color: 'yellow' }), ' '].concat(clGoods(clMissing(o, got.part))))
  clSave(s, st)
}

// ---------- the flight ----------
function clFlight(s, p) {
  let st = clLoad(s), o = clOrder('survey')
  if (!st.open) return clNo(p, 'closed')
  let book = clOf(st, p)
  if (!clOpen(book, o)) return clNo(p, 'none')
  book.fly = { dim: String(p.level.dimension), marks: clMarks(p.x, p.z, Math.random() * Math.PI * 2), at: 0 }
  clSave(s, st)
  clFlying(s)[clUid(p)] = true
  p.tell(TR('cl.fly.start', String(CL.marks), String(CL.high)).color('gold'))
}
// a beacon stands at the mark ahead once its ground is loaded. One left in a chunk that unloads is refused when it comes back.
function clBeacon(s, uid, f) {
  let old = clMem.beacons[uid], mark = f ? f.marks[f.at] : null
  if (old && mark && old.at === f.at && old.x === Math.floor(mark[0]) && old.z === Math.floor(mark[1])) return
  if (old) {
    delete clMem.beacons[uid]
    if (opsLoaded(s, old)) opsCmd(s, old.dim, `kill @e[type=minecraft:item_display,tag=clb${old.num}]`)
  }
  if (!mark) return
  let at = { dim: f.dim, x: Math.floor(mark[0]), z: Math.floor(mark[1]), at: f.at, num: ++clMem.num }
  if (!opsLoaded(s, at)) return
  clMem.beacons[uid] = at
  let y = Number(s.getLevel(f.dim).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, at.x, at.z))
  opsCmd(s, f.dim, `summon minecraft:item_display ${at.x + 0.5} ${y + CL.beacon / 2} ${at.z + 0.5} {Tags:["cl_beacon","clb${at.num}"],item:{id:"dune:survey_beacon",count:1},item_display:"none",Glowing:1b,view_range:4f,brightness:{sky:15,block:15},` +
    `transformation:{left_rotation:[0f,0f,0f,1f],right_rotation:[0f,0f,0f,1f],translation:[0f,0f,0f],scale:[${CL.beacon}f,${CL.beacon}f,${CL.beacon}f]}}`)
}
EntityEvents.spawned('minecraft:item_display', e => {
  let tags = e.entity.getTags()
  if (tags.contains('cl_beacon') == true && !Object.keys(clMem.beacons).some(u => tags.contains('clb' + clMem.beacons[u].num) == true)) e.cancel()
})
function clFlyTick(s) {
  let fly = clFlying(s), here = {}
  if (Object.keys(clMem.beacons).length) {
    joueurs(s).forEach(p => { here[clUid(p)] = true })
    Object.keys(clMem.beacons).forEach(u => { if (fly[u] !== true || !here[u]) clBeacon(s, u, null) })
  }
  if (!Object.keys(fly).length) return
  let st = null
  joueurs(s).filter(p => fly[clUid(p)] === true).forEach(p => {
    if (st === null) st = clLoad(s)
    let book = clOf(st, p), f = book.fly
    if (!st.open || !f || String(p.level.dimension) != f.dim) return clBeacon(s, clUid(p), null)
    clBeacon(s, clUid(p), f)
    let mark = f.marks[f.at], x = Math.floor(p.x), z = Math.floor(p.z)
    if (clPassed(mark, p.x, p.z)) {
      if (!clAloft(p.isFallFlying() == true, p.y, Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z)))) return p.setStatusMessage(TR('cl.fly.low'))
      f.at++
      if (f.at < f.marks.length) p.tell(TR('cl.fly.mark', String(f.at), String(f.marks.length)).color('aqua'))
      else {
        book.fly = null
        delete fly[clUid(p)]
        clEnd(s, st, p, clOrder('survey'), true)
      }
      clSave(s, st)
      return
    }
    p.setStatusMessage(TR('cl.fly.way', String(Math.round(Math.hypot(mark[0] - p.x, mark[1] - p.z))), TR('ind.way.' + indWay(p, mark[0], mark[1]))))   // dune_industry.js
  })
}

// ---------- the defence ----------
const clNow = s => s.tickCount / 20
function clCrate(p) {
  let level = p.level, bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z)
  for (let dy = -3; dy <= 3; dy++) for (let dx = -CL.reach; dx <= CL.reach; dx++) for (let dz = -CL.reach; dz <= CL.reach; dz++) {
    if (String(level.getBlock(bx + dx, by + dy, bz + dz).id) == CL.crate) return [bx + dx, by + dy, bz + dz]
  }
  return null
}
const clNear = (s, run) => joueurs(s).filter(q => q.isAlive() && String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x, q.z - run.z) <= CL.near)
function clRaidersOf(s, run) {
  let out = []
  s.getLevel(run.dim).getEntities().forEach(en => { if (en.getTags().contains('cl' + run.num) == true && en.isAlive()) out.push(en) })
  return out
}
function clHold(s, p) {
  let st = clLoad(s), o = clOrder('hold')
  if (!st.open) return clNo(p, 'closed')
  if (!clOpen(clOf(st, p), o)) return clNo(p, 'none')
  let dim = String(p.level.dimension)
  if (clMem.hold.some(r => r.dim == dim && Math.hypot(r.x - p.x, r.z - p.z) <= CL.near * 2)) return clNo(p, 'busy')
  if (s.getWorldData().getDifficulty().getId() == 0) return clNo(p, 'peaceful')
  let at = clCrate(p)
  if (!at) return clNo(p, 'crate')
  if (Math.abs(Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, at[0] + CL.reach, at[2] + CL.reach)) - at[1]) > CL.reach) return clNo(p, 'deep')
  if (crsTowns(s, dim).some(c => Math.hypot(c[0] - at[0], c[1] - at[2]) < CRS_CLEAR)) return clNo(p, 'town')   // dune_crossing.js
  clMem.num++
  let run = { num: Date.now() + '_' + clMem.num, dim: dim, x: at[0], y: at[1], z: at[2], wave: 0, from: clNow(s), next: clNow(s) + CL.ready, gone: 0 }
  clMem.hold.push(run)
  clNear(s, run).forEach(q => q.tell(TR('cl.hold.start', String(CL.ready), String(CL.near)).color('gold')))
}
function clWave(s, run, near) {
  let n = clRaiders(run.wave, near.length), level = s.getLevel(run.dim)
  for (let i = 0; i < n; i++) {
    let a = i * Math.PI * 2 / n + run.wave, x = Math.floor(run.x + CL.ring2 * Math.cos(a)), z = Math.floor(run.z + CL.ring2 * Math.sin(a))
    if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) continue
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
    opsCmd(s, run.dim, `summon minecolonies:camppirate ${x + 0.5} ${y} ${z + 0.5} ` +
      `{CustomName:'{"translate":"dune.ind.guard","color":"dark_red","insertion":"dune:harkonnen/knight"}',CustomNameVisible:1b,Tags:["cl_raider","cl${run.num}"],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
      `HandItems:[{id:"dune:lame_harkonnen",count:1},${i ? '{}' : '{id:"dune:breaching_tool",count:1}'}],HandDropChances:[0f,0f],Health:30f,attributes:[${attribut('minecraft:generic.max_health', 30)},${attribut('minecraft:generic.armor', 8)},${attribut('minecolonies:mc_mob_damage', 6)}]}`)
  }
  run.wave++
  let come = clRaidersOf(s, run).length
  if (!come) { run.gone = CL.away; return }   // none could come: the defence is off, not won
  near.forEach(q => { q.tell(TR('cl.hold.wave', String(run.wave), String(CL.waves.length), String(come)).color('red')); soundAt(q.level, q.x, q.y, q.z, 'minecraft:event.raid.horn', 'hostile', 1, 1) })
}
function clHoldStop(s, run) {
  clMem.hold = clMem.hold.filter(r => r !== run)
  clRaidersOf(s, run).forEach(en => en.discard())
}
function clHoldTick(s) {
  clMem.hold.slice().forEach(run => {
    let near = clNear(s, run), loaded = opsLoaded(s, { dim: run.dim, x: run.x, z: run.z })
    run.gone = near.length ? 0 : run.gone + 1
    let crate = !loaded || opsBlockId(s, run.dim, run.x, run.y, run.z) == CL.crate
    let what = clStep(run, clNow(s), near.length ? clRaidersOf(s, run).length : 1, near.length, crate)
    if (what == 'wave') clWave(s, run, near)
    if (what != 'won' && what != 'lost') return
    clHoldStop(s, run)
    if (what == 'lost') return joueurs(s).filter(q => String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x, q.z - run.z) <= CL.near * 3).forEach(q => q.tell(TR('cl.hold.lost').color('red')))
    let st = clLoad(s), o = clOrder('hold')
    near.forEach(q => { if (clOpen(clOf(st, q), o)) clEnd(s, st, q, o, true) })
    clSave(s, st)
  })
}
// a raider whose fight is over, loaded again later, does not come back
EntityEvents.spawned('minecolonies:camppirate', e => {
  let tags = e.entity.getTags()
  if (tags.contains('cl_raider') == true && !clMem.hold.some(r => tags.contains('cl' + r.num) == true)) e.cancel()
})
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 7) return
  clFlyTick(e.server)
  if (clMem.hold.length) clHoldTick(e.server)
})

// ---------- the operator ----------
function clSwitch(s, p, open) {
  let st = clLoad(s)
  st.open = open
  clSave(s, st)
  if (!open) clMem.hold.slice().forEach(run => clHoldStop(s, run))
  p.tell(TR(open ? 'cl.on' : 'cl.off').color('gray'))
}
function clAgain(s, p) {
  let st = clLoad(s)
  delete st.who[clUid(p)]
  clSave(s, st)
  clMem.fly = null
  p.tell(TR('cl.again').color('gray'))
}
// for the tests: an order counted as done, without its gift
function clSkip(s, p, key) {
  let st = clLoad(s)
  clEnd(s, st, p, clOrder(key), false)
  clSave(s, st)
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
  let skip = C.literal('skip').requires(op)
  CL_ORDERS.forEach(o => { skip = skip.then(C.literal(o.key).executes(later((s, p) => clSkip(s, p, o.key)))) })
  e.register(C.literal('dune_works').executes(later(clCard))
    .then(C.literal('give').executes(later(clGive)))
    .then(C.literal('flight').executes(later(clFlight)))
    .then(C.literal('hold').executes(later(clHold)))
    .then(C.literal('on').requires(op).executes(later((s, p) => clSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => clSwitch(s, p, false))))
    .then(C.literal('again').requires(op).executes(later(clAgain)))
    .then(skip))
})
