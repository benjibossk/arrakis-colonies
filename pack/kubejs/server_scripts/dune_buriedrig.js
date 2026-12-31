// The buried harvester, in the game: /dune_buriedrig (rules: dune_buriedrig_engine.js, design: docs/CREATE_LIFE.md).
// Closed until an operator types /dune_buriedrig on. The dune is saved before the wreck is placed and put back after it
// (dune_storms.js does both). A drill is heard by the worm: it hides nothing, breaks nothing and is outrun on the hull.
const brgMem = { st: null, wake: null, error: '' }

function brgLoad(s) {
  if (brgMem.st) return brgMem.st
  DEEP_KINDS[BRG.kind] = { w: BRG.w, h: BRG.h, l: BRG.l, name: BRG.kind, event: true }   // dune_storms.js loads after this file
  let st = null
  try { st = JSON.parse(String(longLoad(s.persistentData, 'dune_buriedrig')) || 'null') } catch (err) { console.warn('[dune] the buried harvester could not be read: ' + err) }
  brgMem.st = brgState(st)
  return brgMem.st
}
function brgSave(s) { longSave(s.persistentData, 'dune_buriedrig', JSON.stringify(brgMem.st)) }   // dune_long.js
// for the search of a place for the other sites (dune_storms.js)
function brgSite(s) { return brgLoad(s).site }

function brgNear(s, site, dist) { return harvHeard(s, site, dist) }   // dune_harvest.js
function brgTell(s, site, dist, text, colour) { brgNear(s, site, dist).forEach(p => p.tell(text.color(colour))) }
function brgPos(site, r) { return [site.x + DEEP_MARGIN + r[0], site.g + r[1], site.z + DEEP_MARGIN + r[2]] }
function brgId(lvl, site, r) {
  let q = brgPos(site, r)
  return String(lvl.getBlock(q[0], q[1], q[2]).id)
}
function brgWhere(site, p) {
  let b = deepBox(site), h = harvDist(site, p)
  p.tell(TR('brg.where', String(Math.round(site.x + b.w / 2)), String(Math.round(site.z + b.l / 2)), String(h.d), direction(h.dx, h.dz)).color('gold'))
}

// ---------- the worm ----------
// Only a number here: after a restart the wake starts again, as close as the time left says
function brgWake(s, lvl, site, left) {
  if (duneWakes == null || left <= 0 || (brgMem.wake != null && duneWakes.running(brgMem.wake))) return
  let b = deepBox(site), x = site.x + b.w / 2, z = site.z + b.l / 2
  brgMem.wake = wakeStart(lvl, 'drill', x, site.g, z, left / 20, site.way)   // dune_wormsign.js
  if (site.way != null) return
  site.way = Math.atan2(duneWakes.z(brgMem.wake) - z, duneWakes.x(brgMem.wake) - x)
  brgSave(s)
}
function brgWakeStop() { wakeDrop(brgMem.wake); brgMem.wake = null }

// The passage shakes the dune: sand slides back on the plug and fuses, never on a player nor on a block
function brgFuse(s, lvl, site, count) {
  let all = brgNear(s, site, 64), done = 0
  brgCells().forEach(r => {
    let q = brgPos(site, r)
    if (done >= count || brgId(lvl, site, r) != 'minecraft:air') return
    if (all.some(p => Math.abs(p.x - q[0] - 0.5) < 2 && Math.abs(p.y - q[1]) < 3 && Math.abs(p.z - q[2] - 0.5) < 2)) return
    deepRun(s, `setblock ${q[0]} ${q[1]} ${q[2]} ${BRG.sand} keep`)
    done++
  })
  site.left += done
  return done
}
function brgWorm(s, lvl, site, now) {
  let id = brgMem.wake, heal = brgPassed(site, now)
  brgMem.wake = null
  if (heal && brgHere(s, lvl, site)) heal = brgFuse(s, lvl, site, heal)
  brgSave(s)
  brgTell(s, site, BRG.watch, TR(heal ? 'brg.fused' : 'brg.passed', String(BRG.calm / 1200)), heal ? 'red' : 'green')
  harvStrike(s, site, id)
}

// ---------- the wreck ----------
// Somebody is there and the plug is loaded: nothing is read otherwise
function brgHere(s, lvl, site) {
  let q = brgPos(site, BRG.engine)
  return brgNear(s, site, BRG.watch).length > 0 && lvl.getChunkSource().getChunkNow(q[0] >> 4, q[2] >> 4) != null
}
function brgFree(s, site) {
  let q = brgPos(site, BRG.engine).join(' ')
  deepRun(s, `execute if block ${q} ${BRG.stuck} run setblock ${q} ${BRG.free}[facing=east]`)
}
function brgLook(s, lvl, site, now) {
  if (site.phase == 'taken' || !brgHere(s, lvl, site)) return
  let left = brgCells().filter(r => brgId(lvl, site, r) == BRG.sand).length
  if (brgDrilled(site, left, now)) {
    if (brgHeard(site, now) != null) {
      brgWake(s, lvl, site, BRG.sign)
      brgTell(s, site, BRG.watch, TR('brg.heard', String(BRG.sign / 1200)), 'red')
      let q = brgPos(site, BRG.engine)
      soundAt(lvl, q[0], q[1], q[2], 'minecraft:entity.warden.nearby_closest', 'hostile', 4, 0.5)   // main.js
    } else brgNear(s, site, 32).forEach(p => p.setStatusMessage(TR('brg.left', String(Math.max(0, BRG.need - site.lost))).color('yellow')))
    brgSave(s)
  }
  if (brgLoose(site)) {
    site.phase = 'open'
    brgFree(s, site)
    brgSave(s)
    brgTell(s, site, BRG.watch, TR('brg.open'), 'aqua')
  } else if (site.phase == 'open') {
    let id = brgId(lvl, site, BRG.engine)
    if (id == BRG.free) return
    if (id == BRG.stuck) { brgFree(s, site); return }
    site.phase = 'taken'
    site.end = now
    brgSave(s)
    brgTell(s, site, BRG.watch, TR('brg.taken', String(BRG.stay / 1200)), 'green')
  }
}
// Its time is over: the dune takes it back once everybody has left, unless a machine or a camp still stands on it
function brgLeave(s, lvl, site) {
  if (deepNear(s, site, 64) || !deepLoaded(s, lvl, site)) return
  let mine = site.many === true || brgTheirs((site.p || []).map(b => String(lvl.getBlock(b[0], b[1], b[2]).id)))
  if (!mine) { site.s = 'bury'; brgSave(s); return }
  if (site.phase != 'taken') brgFree(s, site)      // no script will look at it again
  deepForce(s, site, false)
  brgGone(s, BRG.rest)
}
function brgGone(s, wait) {
  let st = brgLoad(s)
  st.site = null
  st.next = campNow(s) + wait
  brgWakeStop()
  brgSave(s)
}

function brgTick(s) {
  let st = brgLoad(s), site = st.site
  if (!st.open && site == null) return
  let lvl = stormLevel(s), now = campNow(s)
  if (lvl == null) return
  if (site == null) {
    if (!st.next) { st.next = now + BRG.first; brgSave(s); return }
    if (now < st.next || !stormPlayers(s).some(p => !p.isCreative() && !p.isSpectator())) return
    st.site = brgStart(false)
    brgSave(s)
    return
  }
  if (DEEP_STEPS[site.s] != null) {
    if (brgMem.wake != null) brgWakeStop()
    if (!DEEP_STEPS[site.s](s, lvl, site)) return
    if (site.s != 'gone') { brgSave(s); return }
    if (site.phase == null && site.asked) stormPlayers(s).forEach(p => p.tell(TR('brg.nowhere').color('gray')))
    brgGone(s, site.phase == null ? BRG.retry : BRG.rest)
    return
  }
  if (site.phase == null) {
    brgSettle(site, now)
    brgSave(s)
    stormPlayers(s).forEach(p => { p.tell(TR('brg.new').color('gold')); brgWhere(site, p) })
    return
  }
  if (s.tickCount % (BRG.look * 20) == 15) brgLook(s, lvl, site, now)
  if (site.due != null) {
    if (now < site.due) brgWake(s, lvl, site, site.due - now)
    else brgWorm(s, lvl, site, now)
  }
  if (brgOver(site, now)) brgLeave(s, lvl, site)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 15) return
  try { brgTick(e.server) } catch (err) {
    if (String(err) !== brgMem.error) console.error('[dune] buried harvester: ' + err)
    brgMem.error = String(err)
  }
})

// ---------- the blocks of the players ----------
// No pick cuts fused sand, nor takes the engine it holds: a drill does
const brgHeld = e => {
  if (e.player == null || e.player.isCreative()) return
  e.player.setStatusMessage(TR('brg.hand').color('red'))
  e.cancel()
}
BlockEvents.broken(BRG.sand, brgHeld)
BlockEvents.broken(BRG.stuck, brgHeld)
BlockEvents.placed(e => {
  if (e.player == null || String(e.level.dimension) != 'dune:arrakis') return
  let site = brgSite(e.server)
  if (site == null || (site.s != 'live' && site.s != 'bury')) return
  let b = deepBox(site), x = Number(e.block.x), y = Number(e.block.y), z = Number(e.block.z)
  if (x < site.x || x >= site.x + b.w || z < site.z || z >= site.z + b.l || y < site.y || y >= site.y + b.h) return
  if ((site.p || []).length >= BRG.marks) site.many = true
  else deepMine(site, x, y, z)
  site.s = 'live'                                   // back before the burial: it is judged again when they leave
  brgSave(e.server)
})

// ---------- commands ----------
const brgNo = (p, why) => p.tell(TR('brg.no.' + why).color('red'))
function brgCard(s, p) {
  let st = brgLoad(s), site = st.site
  if (!st.open) return brgNo(p, 'closed')
  if (site == null || site.phase == null || site.s != 'live') return brgNo(p, 'none')
  p.tell(TR('brg.title').color('gold'))
  brgWhere(site, p)
  p.tell(TR('brg.how').color('gray'))
  if (site.phase == 'sealed') p.tell(TR('brg.left', String(Math.max(0, BRG.need - site.lost))).color('yellow'))
  else p.tell(TR(site.phase == 'open' ? 'brg.open' : 'brg.empty').color('aqua'))
}
function brgSwitch(s, p, open) {
  let st = brgLoad(s)
  st.open = open
  if (!open && st.site) {                           // not on the ground yet: given up; there: the dune takes it back
    if (st.site.s == 'seek') st.site = null
    else if (st.site.phase != null) st.site.t0 = -BRG.life
  }
  brgSave(s)
  p.tell(TR(open ? 'brg.on' : 'brg.off').color('gray'))
}
function brgNew(s, p) {
  let st = brgLoad(s)
  if (!st.open) return brgNo(p, 'closed')
  if (st.site != null) return brgNo(p, 'busy')
  st.site = brgStart(true)
  brgSave(s)
  p.tell(TR('brg.search').color('gray'))
}
// for the tests: the plug counts as cut, or the time of the wreck is over
function brgSkip(s, p, end) {
  let site = brgSite(s)
  if (site == null || site.s != 'live' || site.phase == null) return brgNo(p, 'none')
  if (end) { site.t0 = campNow(s) - BRG.life; site.end = campNow(s) - BRG.stay } else site.lost = BRG.need
  brgSave(s)
  p.tell(TR('brg.skip').color('gray'))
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
  e.register(C.literal('dune_buriedrig').executes(later(brgCard))
    .then(C.literal('on').requires(op).executes(later((s, p) => brgSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => brgSwitch(s, p, false))))
    .then(C.literal('new').requires(op).executes(later(brgNew)))
    .then(C.literal('free').requires(op).executes(later((s, p) => brgSkip(s, p, false))))
    .then(C.literal('end').requires(op).executes(later((s, p) => brgSkip(s, p, true)))))
})
