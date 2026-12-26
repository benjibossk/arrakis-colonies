// The New Desert of the sixth era in the game (rules: dune_dry_engine.js, docs/LIVING_STORY.md 6.8). Command: /dune_dry.
// State of the group: persistentData 'dune_dry', kept across a restart.
// The ground: one circle of Wallach IX chosen by the group, never on a claim, a colony or a building. Only the natural top
// block of a column turns into sand, a few columns at a time, only in loaded chunks. Each one is written down first
// (persistentData 'dune_dry_log_<circle>_<n>') and given back when the group leaves the circle or when a new cycle begins,
// but only where our sand still lies under the open air: what the players built or dug since stays theirs.
// The worms are figures: the ones that are seen are the harmless still worms of our worm mod, never saved with the world.
const DRY_DIM = 'dune:wallach_ix', DRY_SHOW = 80, DRY_HIDE = 112, DRY_NEAR_WORM = 64
const dryMem = { shown: 0, looked: {}, back: 0 }
const dryAir = Java.loadClass('net.minecraft.world.level.block.Blocks').AIR.defaultBlockState()

const dryRead = s => dryState(String(s.persistentData.getString('dune_dry') || ''))
const dryWrite = (s, x) => s.persistentData.putString('dune_dry', JSON.stringify(x))
const dryEra = s => eraLoad(s).era
const dryToday = s => Math.floor(Number(s.overworld().time) / 24000) + 1
const dryDist = (x, p) => !x.site || String(p.level.dimension) != DRY_DIM ? 1e9 : Math.hypot(p.x - x.site.x, p.z - x.site.z)
const dryInside = (x, p) => dryDist(x, p) <= dryTotals(x).radius
const dryLogKey = (id, k) => `dune_dry_log_${id}_${k}`

// ---------- the missions (dune_ops.js) ----------
function dryStart(s, run) {
  const era = dryEra(s)
  if (!dryIn(era) || OPS[run.id].era != DRY_ERA) return
  const st = eraLoad(s), past = {}
  Object.keys(DRY_PAST).forEach(h => { past[h] = eraChoice(st, h) })
  run.flags = dryFlags(dryRead(s), era, past, exodusRead(s), junctionRead(s).last)
  const seen = []
  dryTurns6(run.id, run.way, run.flags).forEach(t => { if (seen.indexOf(t.when) < 0) seen.push(t.when) })
  seen.forEach(flag => s.tell(TR('e6_flag.' + flag.replace('.', '_')).color('aqua')))
}
// a mission won for the first time: the ones after it remember how
function dryWon(s, run) {
  if (!dryIn(dryEra(s)) || OPS[run.id].era != DRY_ERA) return
  const x = dryRead(s)
  x.ways[run.id] = run.way
  dryWrite(s, x)
}
// dune_eras.js, a new cycle: everything starts again, and the ground goes back to grass as soon as someone is near it
function dryReset(s) {
  const x = dryRead(s), next = dryState('')
  next.back = x.back
  next.sites = x.sites
  next.spare = dryKeep(x)
  if (x.site) next.back.push({ id: x.site.id, x: x.site.x, z: x.site.z, logs: Math.ceil(x.site.n / DRY.log) })
  dryHide(s)
  dryWrite(s, next)
}

// ---------- the card ----------
function dryButton(key, command, color, hover) {
  const out = Object.assign(TO(key), { color: color, clickEvent: { action: 'run_command', value: '/dune_dry ' + command } })
  if (hover) out.hoverEvent = { action: 'show_text', contents: TO(hover) }
  return out
}
const dryInk = (key, color) => Object.assign(TO(key), { color: color })
function dryCard(s, p) {
  if (!dryIn(dryEra(s))) { p.tell(TR('e6_dry.none').color('gray')); return }
  const x = dryRead(s), t = dryTotals(x)
  p.tell(TR('e6_dry.title').color('gold'))
  p.tell(TR('e6_dry.totals', String(t.radius), String(t.care), String(x.worms.length), String(t.room)).color('white'))
  Object.keys(DRY_WORKS).forEach(work => {
    const w = x.works[work], line = [dryInk('e6_dry.work.' + work, 'yellow'), ' ']
    if (w) line.push(dryInk('e6_dry.plan.' + w.plan, 'green'), ` ${w.stage}/${DRY_WORKS[work][w.plan].length} `)
    if (!w || !w.stage) dryPlans(work).forEach(plan => { if (!w || w.plan != plan) line.push(dryButton('e6_dry.pick.' + plan, work + ' ' + plan, 'aqua', 'e6_dry.about.' + plan), ' ') })
    dvTellraw(s, p, line)
    const stage = dryStage(x, work)
    if (stage) dvTellraw(s, p, ['  ', dryInk('e6_dry.stage.' + w.plan + '.' + stage.id, 'gray'), ' ', dryButton('e5_ex.do.' + stage.kind, work + ' do', 'green')])
    if (stage && stage.kind == 'feed') p.tell(TR('e5_ex.beat', String(w.got.beat || 0), String(DRY.beat)).color('gray'))
  })
  if (Object.keys(x.spare).length) p.tell(TR('e6_dry.spare').color('gray'))
  if (!x.site) dvTellraw(s, p, [dryInk('e6_dry.no_site', 'yellow'), ' ', dryButton('e6_dry.do.site', 'site', 'aqua', 'e6_dry.about.site')])
  else {
    p.tell(TR('e6_dry.at', String(x.site.x), String(x.site.z), String(Math.floor(100 * x.site.n / dryWant(t.radius)))).color('gray'))
    dvTellraw(s, p, [dryButton(x.halt ? 'e6_dry.do.go_on' : 'e6_dry.do.halt', 'halt', 'gray'), ' ', dryButton('e6_dry.do.leave', 'leave', 'gray', 'e6_dry.about.leave'), ' ',
      dryButton('e6_dry.do.catch', 'catch', 'aqua', 'e6_dry.about.catch'), ' ', dryButton('e6_dry.do.settle', 'settle', 'aqua', 'e6_dry.about.settle')])
    if (x.worms.length) dvTellraw(s, p, [dryButton('e6_dry.do.tend', 'tend', 'green', 'e6_dry.about.tend'), ' ', dryButton('e6_dry.do.spice', 'spice', 'green', 'e6_dry.about.spice')])
  }
  x.worms.forEach(w => p.tell(TR('e6_dry.worm', String(w.id), String(w.hp), String(DRY.hp)).color(w.hp >= DRY.fresh ? 'green' : 'red')))
  if (x.tanks.length) dvTellraw(s, p, [dryInk('e6_dry.on_way', 'yellow'), ` ${x.tanks.length} `, dryButton('e6_dry.do.take', 'take', 'aqua', 'e6_dry.about.take')])
  if (x.event) dryAsk(s, p, x)
  dvTellraw(s, p, [Object.assign(TO('e6_jn.open'), { color: 'gold', clickEvent: { action: 'run_command', value: '/dune_junction' } })])
}
function dryAsk(s, p, x) {
  const id = x.event.id, line = []
  p.tell(TR('e6_event.' + id).color('gold'))
  dryAnswers(id).forEach(a => line.push(dryButton('e6_event.' + id + '.' + a, 'answer ' + a, 'aqua', 'e6_event.' + id + '.' + a + '.why'), ' '))
  dvTellraw(s, p, line)
}

// ---------- the works ----------
function dryOpens(s, x, work) {
  const stage = dryStage(x, work)
  if (!stage || stage.kind != 'deed') return
  // a worm that lives there already counts: a small desert may have no room for a second one
  const now = exodusDeeds(stage, eraLoad(s).tally)
  exodusSince(x.works[work], stage.id == 'catch' && x.worms.length ? now - 1 : now)
}
function dryChoose(s, p, work, plan) {
  const x = dryRead(s)
  if (!dryIn(dryEra(s))) { dryCard(s, p); return }
  if (!dryPick(x, work, plan)) { p.tell(TR('e5_ex.no_change').color('gray')); return }
  dryOpens(s, x, work)
  dryWrite(s, x)
  s.tell(TR('e5_ex.chosen', p.username, TR('e6_dry.plan.' + plan)).color('gold'))
  dryCard(s, p)
}
function dryEnd(s, x, work) {
  const plan = x.works[work].plan, how = dryNext(x, work), t = dryTotals(x)
  dryOpens(s, x, work)
  dryWrite(s, x)
  s.tell(TR('e6_dry.stage_done', TR('e6_dry.plan.' + plan), String(t.radius), String(t.care)).color('green'))
  const here = joueurs(s)
  if (how == 'plan') {
    s.tell(TR('e6_dry.plan_done.' + plan).color('gold'))
    dryPay(s, Math.floor(DRY.pay * opsRow(here.length)[3]))
  }
  here.forEach(q => soundAt(q.level, q.x, q.y, q.z, 'minecraft:ui.toast.challenge_complete', 'master', 0.6, 1))
  here.forEach(q => dryCard(s, q))
}
function dryPay(s, total) {
  const here = joueurs(s), share = Math.floor(total / Math.max(1, here.length))
  if (share > 0) here.forEach(q => frontGive(s, q, share)) // dune_front.js
}
const DRY_DO = {
  site: (s, p, x, w, stage) => {
    if (String(p.level.dimension) != DRY_DIM) { p.tell(TR('e6_dry.on_wallach').color('red')); return false }
    const now = s.getTickCount(), id = String(p.uuid)
    if (now - (dryMem.looked[id] || -100) < 40) return false
    dryMem.looked[id] = now
    const seen = exodusLook(p), lacks = exodusLacks(stage, seen.found, seen.open)
    if (!lacks.length) return true
    p.tell(TR('e5_ex.lacks').color('red'))
    lacks.forEach(i => p.tell(TR('e5_ex.need.' + i[0], String(i[1])).color('gray')))
    return false
  },
  // a line may run on Arrakis, where the factories of the group are, or on Wallach IX
  feed: (s, p, x, w) => {
    const world = String(p.level.dimension), at = exodusBarrel(p)
    if (world != DRY_DIM && world != OPS_ARRAKIS) { p.tell(TR('e6_dry.on_wallach').color('red')); return false }
    if (!at) { p.tell(TR('e5_ex.no_barrel').color('red')); return false }
    // the same barrel shown again: the goods it held (got.left) are not counted twice
    if (String(w.got.at) != String(at) || w.got.world != world) w.got = { beat: w.got.beat || 0, at: at, world: world }
    dryWrite(s, x)
    p.tell(TR('e5_ex.barrel', String(at[0]), String(at[1]), String(at[2])).color('green'))
    return false
  }
}
function dryDo(s, p, work) {
  const x = dryRead(s), stage = dryStage(x, work)
  if (!dryIn(dryEra(s)) || !stage) { dryCard(s, p); return }
  if (stage.kind == 'bring' && drySpend(x, x.works[work], exodusOwed(stage, x.works[work], frontPlayerCount(s)))) {
    dryWrite(s, x)
    p.tell(TR('e6_dry.spare_used').color('green'))
  }
  // goods, deeds, colonies, ports and signs are the same as in the Exodus (dune_exodus.js); x.key keeps the states apart
  if ((DRY_DO[stage.kind] || EXODUS_DO[stage.kind])(s, p, x, x.works[work], stage)) dryEnd(s, x, work)
}

// ---------- the circle ----------
function drySite(s, p) {
  const x = dryRead(s), lvl = p.level
  if (!dryIn(dryEra(s)) || x.site) { dryCard(s, p); return }
  if (String(lvl.dimension) != DRY_DIM) { p.tell(TR('e6_dry.on_wallach').color('red')); return }
  const cx = Math.floor(p.x), cz = Math.floor(p.z), port = dvStored(s, 'wallach') || { x: 0, z: 0 }, samples = []
  // ground of the last cycle that is still to be given back: one after the other
  if (x.back.some(b => Math.hypot(b.x - cx, b.z - cz) < 2 * DRY.wide + 16)) { p.tell(TR('e6_dry.refused.back').color('red')); return }
  // 16 blocks more than the widest circle, so that no one's land begins at its edge
  for (let dx = -DRY.wide - 16; dx <= DRY.wide + 16; dx += 8) for (let dz = -DRY.wide - 16; dz <= DRY.wide + 16; dz += 8) {
    let bx = cx + dx, bz = cz + dz
    if (!lvl.hasChunk(bx >> 4, bz >> 4)) { p.tell(TR('e6_dry.refused.far').color('red')); return }
    let top = lvl.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, bx, bz) - 1
    samples.push({ water: String(lvl.getBlock(bx, top, bz).id) == 'minecraft:water', home: !greenFree(lvl, bx, bz) || dryHall(lvl, bx, bz) })
  }
  const no = dryRefuses(samples, Math.hypot(cx - port.x, cz - port.z))
  if (no) { p.tell(TR('e6_dry.refused.' + no).color('red')); return }
  x.sites++
  x.site = { id: x.sites, x: cx, z: cz, n: 0 }
  x.halt = false
  dryWrite(s, x)
  s.tell(TR('e6_dry.chosen', p.username, String(cx), String(cz)).color('gold'))
  dryCard(s, p)
}
// the group gives the circle up: the grass comes back and another place can be chosen. Not while worms live there
function dryLeave(s, p) {
  const x = dryRead(s)
  if (!x.site) { dryCard(s, p); return }
  if (x.worms.length || x.tanks.length) { p.tell(TR('e6_dry.leave_worms').color('red')); return }
  x.back.push({ id: x.site.id, x: x.site.x, z: x.site.z, logs: Math.ceil(x.site.n / DRY.log) })
  x.site = null
  dryWrite(s, x)
  s.tell(TR('e6_dry.left', p.username).color('yellow'))
}
// a school or a town of the Sisterhood
const dryHall = (lvl, x, z) => lvl.getChunk(x >> 4, z >> 4).hasAnyStructureReferences() == true
// a chest, a furnace, a bed: somebody lives in this piece of land, even without a claim
const dryHeld = (lvl, x, z) => !greenFree(lvl, x, z) || dryHall(lvl, x, z) || lvl.getChunk(x >> 4, z >> 4).getBlockEntitiesPos().size() > 0
const dryTop = (lvl, x, z) => lvl.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, x, z) - 1
const dryId = (lvl, x, y, z) => String(lvl.getBlock(x, y, z).id)
const dryPut = (lvl, x, y, z, state) => lvl.setBlock(new $Pos(x, y, z), state, 18)
const dryLog = (s, id, k) => {
  const raw = String(s.persistentData.getString(dryLogKey(id, k)) || '')
  return raw ? JSON.parse(raw) : { p: [], c: [] }
}
const dryPal = (log, id) => { if (log.p.indexOf(id) < 0) log.p.push(id); return log.p.indexOf(id) }

// A few columns turn into sand. The work stops at the first one that is not loaded and goes on from there another time
function dryDig(s, x) {
  const lvl = s.getLevel(DRY_DIM), site = x.site, want = dryWant(dryTotals(x).radius), free = {}, from = site.n, turn = []
  if (x.halt || site.n >= want || !lvl.hasChunk(site.x >> 4, site.z >> 4)) return
  let k = Math.floor(site.n / DRY.log), log = dryLog(s, site.id, k)
  for (let i = 0; i < DRY.batch && site.n < want; i++) {
    let c = DRY_COLUMNS[site.n], bx = site.x + c[0], bz = site.z + c[1]
    let around = DRY_AROUND.concat([[0, 0]]).map(d => [bx + d[0], bz + d[1]])
    if (around.some(a => lvl.hasChunk(a[0] >> 4, a[1] >> 4) != true)) break
    if (Math.floor(site.n / DRY.log) != k) break // the next page of the log, at the next turn
    let key = (bx >> 4) + ',' + (bz >> 4)
    if (free[key] === undefined) free[key] = !dryHeld(lvl, bx, bz) // a claim or a house may have come since
    let y = dryTop(lvl, bx, bz), ground = dryId(lvl, bx, y, bz), above = dryId(lvl, bx, y + 1, bz)
    let how = free[key] ? dryTurns(ground, above, dryId(lvl, bx, y - 1, bz), around.slice(0, -1).map(a => dryId(lvl, a[0], dryTop(lvl, a[0], a[1]), a[1]))) : ''
    if (how) {
      log.c.push(how == 'both' ? [site.n, y, dryPal(log, ground), dryPal(log, above)] : [site.n, y, dryPal(log, ground)])
      turn.push([bx, y, bz, how])
    }
    site.n++
  }
  if (site.n == from) return
  // written down first, then turned: a fault on the way never leaves sand that nobody knows of. KubeJS saves these data
  // with the overworld only, so a crash of the server can still lose the columns turned since the last save of the world
  s.persistentData.putString(dryLogKey(site.id, k), JSON.stringify(log))
  dryWrite(s, x)
  turn.forEach(c => {
    if (c[3] == 'both') dryPut(lvl, c[0], c[1] + 1, c[2], dryAir)
    dryPut(lvl, c[0], c[1], c[2], digState(DRY_SAND))
  })
  if (site.n >= want) s.tell(TR('e6_dry.wide', String(dryTotals(x).radius)).color('gold'))
}
// The grass comes back, page after page, where someone is near. A page that is done is thrown away
function dryBack(s, x) {
  const lvl = s.getLevel(DRY_DIM), b = x.back[0]
  if (!lvl.hasChunk(b.x >> 4, b.z >> 4)) { if (x.back.length > 1) { x.back.push(x.back.shift()); dryWrite(s, x) } return }
  const k = dryMem.back++ % Math.max(1, b.logs), log = dryLog(s, b.id, k), rest = [], free = {}
  let left = 4 * DRY.batch
  log.c.forEach(c => {
    const col = DRY_COLUMNS[c[0]], bx = b.x + col[0], bz = b.z + col[1]
    if (left <= 0 || lvl.hasChunk(bx >> 4, bz >> 4) != true) { rest.push(c); return }
    left--
    let key = (bx >> 4) + ',' + (bz >> 4)
    if (free[key] === undefined) free[key] = greenFree(lvl, bx, bz)
    if (!free[key]) return // someone lives here now: the ground stays as they found it
    if (dryId(lvl, bx, c[1], bz) != DRY_SAND || dryId(lvl, bx, c[1] + 1, bz) != 'minecraft:air') return
    dryPut(lvl, bx, c[1], bz, digState(log.p[c[2]]))
    if (c[3] !== undefined) dryPut(lvl, bx, c[1] + 1, bz, digState(log.p[c[3]]))
  })
  if (rest.length != log.c.length || !rest.length) {
    log.c = rest
    if (rest.length) s.persistentData.putString(dryLogKey(b.id, k), JSON.stringify(log))
    else s.persistentData.remove(dryLogKey(b.id, k))
  }
  for (let i = 0; i < b.logs; i++) if (s.persistentData.contains(dryLogKey(b.id, i))) return
  x.back.shift()
  dryWrite(s, x)
}

// ---------- the worms ----------
// A young worm follows a great one. The thumper, or luck, brings the great one; the group has built a tank with water by the sand
function dryHunt(s, p) {
  const x = dryRead(s), id = String(p.uuid)
  if (!dryIn(dryEra(s)) || !x.site) { dryCard(s, p); return }
  if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('e5_ex.on_arrakis').color('red')); return }
  if (dryRoom(x) <= 0) { p.tell(TR('e6_dry.no_room').color('red')); return }
  if (x.tanks.some(t => t.who == id)) { p.tell(TR('e6_dry.one_tank').color('red')); return }
  const lacks = exodusLacks({ needs: { water: 4, casing: 4, crane: 1 }, sky: 'open' }, exodusLook(p).found, true)
  if (lacks.length) {
    p.tell(TR('e5_ex.lacks').color('red'))
    lacks.forEach(i => p.tell(TR('e5_ex.need.' + i[0], String(i[1])).color('gray')))
    return
  }
  let near = false
  p.level.getEntities().forEach(en => {
    if (String(en.type) == 'dune_worms:worm_chain' && en.isAlive() && Math.hypot(en.x - p.x, en.z - p.z) <= DRY_NEAR_WORM) near = true
  })
  if (!near) { p.tell(TR('e6_dry.no_worm').color('red')); return }
  if (dvCount(p, 'dunemm:spice') < DRY.tend) { p.tell(TR('e6_dry.need_spice', String(DRY.tend)).color('red')); return }
  dvTake(p, 'dunemm:spice', DRY.tend)
  dryCatch(x, id)
  dryWrite(s, x)
  s.tell(TR('e6_dry.caught', p.username).color('gold'))
}
function dryLand(s, p) {
  const x = dryRead(s)
  if (!dryIn(dryEra(s)) || !x.site) { dryCard(s, p); return }
  if (!dryInside(x, p) || dryId(p.level, Math.floor(p.x), dryTop(p.level, Math.floor(p.x), Math.floor(p.z)), Math.floor(p.z)) != DRY_SAND) { p.tell(TR('e6_dry.in_desert').color('red')); return }
  const worm = drySettle(x, String(p.uuid))
  if (!worm) { p.tell(TR('e6_dry.no_tank').color('red')); return }
  dryWrite(s, x)
  dryHide(s)
  s.tell(TR('e6_dry.settled', p.username, String(worm.id)).color('gold'))
  eraDeed(s, 'worm_carried')
}
function dryFetch(s, p) {
  const x = dryRead(s), port = dvStored(s, 'arrakis')
  if (!port || String(p.level.dimension) != OPS_ARRAKIS || Math.hypot(p.x - port.x, p.z - port.z) > 64) { p.tell(TR('e6_dry.at_port').color('red')); return }
  if (!dryTake(x, String(p.uuid), joueurs(s).map(q => String(q.uuid)))) { p.tell(TR('e6_dry.no_tank').color('red')); return }
  dryWrite(s, x)
  s.tell(TR('e6_dry.taken', p.username).color('gold'))
}
EntityEvents.death('minecraft:player', e => {
  const s = e.server, p = e.entity
  if (!s || !String(s.persistentData.getString('dune_dry') || '')) return
  const x = dryRead(s)
  if (!dryDrop(x, String(p.uuid))) return
  dryWrite(s, x)
  s.tell(TR('e6_dry.dropped', p.username).color('yellow'))
})
function dryGather(s, p, tend) {
  const x = dryRead(s)
  if (!dryIn(dryEra(s)) || !x.worms.length) { dryCard(s, p); return }
  if (!dryInside(x, p)) { p.tell(TR('e6_dry.in_desert').color('red')); return }
  if (!tend) {
    let n = dryHarvest(x, dryToday(s))
    if (!n) { p.tell(TR('e6_dry.tomorrow').color('gray')); return }
    dryWrite(s, x)
    p.give(Item.of('dunemm:spice', n))
    p.tell(TR('e6_dry.spice', String(n)).color('green'))
    return
  }
  if (dvCount(p, 'dunemm:spice') < DRY.tend) { p.tell(TR('e6_dry.need_spice', String(DRY.tend)).color('red')); return }
  if (!dryTend(x, dryToday(s))) { p.tell(TR('e6_dry.tomorrow').color('gray')); return }
  dvTake(p, 'dunemm:spice', DRY.tend)
  dryWrite(s, x)
  p.tell(TR('e6_dry.tended').color('green'))
}
function dryReply(s, p, answer) {
  const x = dryRead(s)
  if (!dryIn(dryEra(s)) || !x.event || dryAnswers(x.event.id).indexOf(answer) < 0) { p.tell(TR('e6_dry.too_late').color('gray')); return }
  const id = x.event.id, cost = dryCost(x, id, answer)
  if (dryAnswer(id, answer).here && !dryInside(x, p)) { p.tell(TR('e6_dry.in_desert').color('red')); return }
  if (cost.some(c => dvCount(p, c[0]) < c[1])) {
    p.tell(TR('e5_ex.owed').color('red'))
    cost.forEach(c => dvTellraw(s, p, [{ text: '  ' + c[1] + ' ', color: 'gray' }, Object.assign(exodusItem(c[0]), { color: 'gray' })]))
    return
  }
  cost.forEach(c => dvTake(p, c[0], c[1]))
  const out = dryApply(x, id, answer)
  dryWrite(s, x)
  dryHide(s)
  s.tell(TR('e6_event.' + id + '.' + answer + '.done', p.username).color('green'))
  if (out.dead) s.tell(TR('e6_dry.dead', String(out.dead)).color('red'))
  if (out.solari) dryPay(s, out.solari)
}

// ---------- what is seen: still worms, only while someone is near ----------
function dryHide(s) {
  if (dryMem.shown) s.runCommandSilent(`execute in ${DRY_DIM} run dune_worms unpose`)
  dryMem.shown = 0
}
function dryShow(s, x) {
  const lvl = s.getLevel(DRY_DIM), far = joueurs(s).reduce((d, p) => Math.min(d, dryDist(x, p)), 1e9)
  if (far > DRY_HIDE || !x.worms.length) { dryHide(s); return }
  if (far > DRY_SHOW || dryMem.shown == x.worms.length) return
  s.runCommandSilent(`execute in ${DRY_DIM} run dune_worms unpose`)
  x.worms.forEach((w, i) => {
    const a = i * Math.PI / 2 + 0.6, r = dryTotals(x).radius * 0.5
    const bx = Math.floor(x.site.x + Math.cos(a) * r), bz = Math.floor(x.site.z + Math.sin(a) * r)
    if (lvl.hasChunk(bx >> 4, bz >> 4) != true) return
    s.runCommandSilent(`execute in ${DRY_DIM} rotated ${i * 90} 0 run dune_worms pose small ${bx} ${dryTop(lvl, bx, bz) + 1} ${bz}`)
  })
  dryMem.shown = x.worms.length
}

let dryTicks = 0
ServerEvents.tick(e => {
  dryTicks++
  if (dryTicks % 10 != 3) return
  const s = e.server
  if (!String(s.persistentData.getString('dune_dry') || '')) return
  let x = dryRead(s)
  if (x.back.length) { dryBack(s, x); x = dryRead(s) } // also after the era: the ground is always given back
  if (!dryIn(dryEra(s))) return
  if (x.site) dryDig(s, x)
  if (dryTicks % 200 != 3 || !joueurs(s).length) return // a kept chunk still runs: the last beat would pay nobody
  Object.keys(DRY_WORKS).forEach(work => {
    x = dryRead(s)
    const stage = dryStage(x, work)
    if (stage && stage.kind == 'feed') exodusFeed(s, x, work, stage, dryEnd)
  })
  x = dryRead(s)
  if (!x.site) return
  if (dryToday(s) != x.day) {
    let day = dryDay(x, dryToday(s))
    dryWrite(s, x)
    if (day.late) s.tell(TR('e6_event.' + day.late + '.late').color('yellow'))
    if (day.dead) { s.tell(TR('e6_dry.dead', String(day.dead)).color('red')); dryHide(s) }
    if (x.worms.length > dryTotals(x).care) s.tell(TR('e6_dry.hungry').color('red'))
    if (day.event) joueurs(s).forEach(p => dryAsk(s, p, x))
  }
  dryShow(s, x)
})

// ---------- the Honored Matres are swift ----------
// as in the fifth era (dune_exodus.js): only the soldiers a mission of this era has called
EntityEvents.spawned('dune_creatures:harkonnen_overseer', e => {
  const en = e.entity
  if (en.getTags().contains('dop') != true || en.getTags().contains('dop_hurt') == true) return
  const s = en.level.server, run = opsLoad(s).run
  if (!run || OPS[run.id].era != DRY_ERA || !dryIn(dryEra(s))) return
  en.potionEffects.add('minecraft:speed', 72000, 1, false, false)
  if ((run.flags || []).indexOf('old.see') >= 0) en.potionEffects.add('minecraft:glowing', 72000, 0, false, false)
})

ServerEvents.commandRegistry(e => {
  const C = e.commands
  // a command that writes to the chat from a command waits one tick
  const later = act => ctx => {
    const p = ctx.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => act(p.server, p))
    return 1
  }
  const root = C.literal('dune_dry').executes(later((s, p) => dryCard(s, p)))
  const test = C.literal('test').requires(src => src.hasPermission(2)), next = C.literal('next'), answer = C.literal('answer'), ask = C.literal('ask')
  Object.keys(DRY_WORKS).forEach(work => {
    let node = C.literal(work).then(C.literal('do').executes(later((s, p) => dryDo(s, p, work))))
    dryPlans(work).forEach(plan => { node = node.then(C.literal(plan).executes(later((s, p) => dryChoose(s, p, work, plan)))) })
    root.then(node)
    next.then(C.literal(work).executes(later((s, p) => { const x = dryRead(s); if (dryStage(x, work)) dryEnd(s, x, work) })))
  })
  Object.keys(DRY_EVENTS).forEach(id => {
    dryAnswers(id).forEach(a => answer.then(C.literal(a).executes(later((s, p) => dryReply(s, p, a)))))
    ask.then(C.literal(id).executes(later((s, p) => { const x = dryRead(s); x.event = { id: id, day: x.day }; dryWrite(s, x); dryAsk(s, p, x) })))
  })
  const plain = { site: drySite, leave: dryLeave, catch: dryHunt, take: dryFetch, settle: dryLand, tend: (s, p) => dryGather(s, p, true), spice: (s, p) => dryGather(s, p, false),
    halt: (s, p) => { const x = dryRead(s); x.halt = !x.halt; dryWrite(s, x); dryCard(s, p) } }
  Object.keys(plain).forEach(k => root.then(C.literal(k).executes(later(plain[k]))))
  // for a test: ends a stage, asks a question, puts a tank in the hands of the player, plays a day, gives the ground back
  test.then(next).then(ask)
    .then(C.literal('tank').executes(later((s, p) => { const x = dryRead(s); if (dryCatch(x, String(p.uuid))) dryWrite(s, x); dryCard(s, p) })))
    .then(C.literal('day').executes(later((s, p) => { const x = dryRead(s); x.day = dryToday(s) - 1; dryWrite(s, x) })))
    .then(C.literal('clear').executes(later((s, p) => { dryReset(s); dryCard(s, p) })))
  e.register(root.then(answer).then(test))
})
