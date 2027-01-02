// CHOAM tenders in the game: the card, the plot, the inspector, the proof run and its fault, the patent.
// Rules in dune_tender_engine.js. Saved in persistentData 'dune_tender' { teams, restore, history, num }.
// The inspector reads Create itself: each kinetic block gives its speed and its network with the sources of it,
// and the goods are counted in the item handlers of the plot (crate, stores, belts, depots, basins).
// Nothing runs while no tender is open: one look a second, and the scan of a plot only when the inspector is called.

const TENDER_SESSION = 'dtn' + Math.floor(Math.random() * 1e9)
const TENDER_PER_TICK = 2000
// sealed: the plots under inspection, nothing is touched there. scans: the walks under way, lost by a restart
const tenderMem = { sealed: null, scans: {}, last: 0 }

function tenderLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_tender')) || 'null') } catch (err) { console.error('[dune] the tenders could not be read: ' + err) }
  return Object.assign({ teams: [], restore: [], history: [], num: 0 }, st || {})
}
function tenderSave(s, st) {
  s.persistentData.putString('dune_tender', JSON.stringify(st))
  tenderMem.sealed = st.teams.filter(x => !!x.run).map(x => x.run.box)
}
function tenderTeam(st, p) {
  rosterPrune(st)   // dune_roster.js
  let ids = planTeam(p)   // dune_plans.js
  let team = st.teams.find(x => x.m.indexOf(ids[0]) >= 0) || st.teams.find(x => x.m.some(id => ids.indexOf(id) >= 0))
  if (!team) {
    team = { m: [], done: rosterDone(st, ids[0]), patents: [], offer: null, t: null, run: null, avoid: '' }
    st.teams.push(team)
  }
  ids.forEach(id => { if (!st.teams.some(x => x.m.indexOf(id) >= 0)) team.m.push(id) })
  return team
}
const tenderHere = (s, team) => joueurs(s).filter(q => team.m.indexOf(String(q.uuid)) >= 0)
const tenderEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1   // dune_eras.js
const tenderGoods = product => Text.translate('item.' + TENDER_PRODUCTS[product].item.replace(':', '.'))
const tenderTell = (s, team, make) => tenderHere(s, team).forEach(q => make(q))
const tenderVoice = text => TR('tender.inspector').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray'))
const tenderSay = (s, team, key, a, b) => tenderTell(s, team, q => q.tell(tenderVoice(TR(key, a, b))))
const tenderLoaded = (s, box) => [[box.x1, box.z1], [box.x2, box.z2], [box.x1, box.z2], [box.x2, box.z1]]
  .every(c => s.getLevel(box.dim).isLoaded(new FrontPos(c[0], 64, c[1])))

// ---------- reading the world ----------
function tenderItems(block) {
  let inv = block.entity ? block.getInventory() : null, items = {}
  if (!inv) return null
  for (let i = 0; i < inv.getSlots(); i++) {
    let stack = inv.getStackInSlot(i)
    if (!stack.isEmpty()) items[String(stack.id)] = (items[String(stack.id)] || 0) + stack.getCount()
  }
  return items
}
// a block that turns, or could: { speed, net, sources: [is it in the plot] }
function tenderKinetic(be, box) {
  if (!be || typeof be.getTheoreticalSpeed != 'function' || !be.hasNetwork()) return null
  let sources = []
  be.getOrCreateNetwork().sources.keySet().forEach(k => {
    let at = k.getBlockPos()
    sources.push(tenderInside(box, box.dim, at.getX(), at.getY(), at.getZ()))
  })
  return { speed: Number(be.getSpeed()), net: String(be.network), sources: sources }
}
// One block of the plot or of the sealed ring around it
function tenderLook(level, box, x, y, z, scan, crate) {
  let block = level.getBlock(x, y, z), id = String(block.id)
  if (id == 'minecraft:air' || id == 'minecraft:sand') return
  let inside = tenderInside(box, box.dim, x, y, z), be = block.entity, state = String(block.blockState)
  if (!inside) {
    if (TENDER_MOVERS.test(id) || tenderItems(block)) scan.found.stores.push({ x: x, y: y, z: z, id: id, items: {}, shell: true })
    return
  }
  let water = state.indexOf('waterlogged=true') >= 0 || id == 'minecraft:water'
  if (water || Object.keys(TENDER_CARDS).some(c => (TENDER_CARDS[c].forbid || []).indexOf(id) >= 0))
    scan.found.hits.push({ x: x, y: y, z: z, id: id, water: water })
  if (!be) return
  let turn = tenderKinetic(be, box)
  if (turn) scan.found.turning.push(Object.assign({ x: x, y: y, z: z, id: id }, turn))
  let isCrate = !!crate && crate.x == x && crate.y == y && crate.z == z
  // two blocks that show one and the same store: a double chest, a vault
  if (!isCrate && state.indexOf('type=right') >= 0 && id.indexOf('chest') >= 0) return
  if (id == 'create:item_vault') {
    let key = String(be.getController())
    if (scan.vaults[key]) return
    scan.vaults[key] = true
  }
  let items = tenderItems(block)
  if (!items) return
  let store = { x: x, y: y, z: z, id: id, items: items, shell: false }
  scan.found.stores.push(store)
  if (isCrate) scan.found.crate = store
}
function tenderLoose(s, box) {
  let loose = {}
  s.getLevel(box.dim).getEntities().forEach(en => {
    if (String(en.type) != 'minecraft:item' || !tenderInside(box, box.dim, Math.floor(en.x), Math.floor(en.y), Math.floor(en.z))) return
    let stack = en.item, id = String(stack.id)
    loose[id] = (loose[id] || 0) + stack.getCount()
  })
  return loose
}
// the goods of the stores kept from the scan, as they are now
function tenderCount(s, team) {
  let run = team.run, level = s.getLevel(run.box.dim), t = team.t, P = TENDER_PRODUCTS[t.product]
  let out = { made: 0, raw: tenderRaw(t.product, tenderLoose(s, run.box)), stores: [] }
  run.stores.forEach(at => {
    let block = level.getBlock(at[0], at[1], at[2])
    let items = tenderItems(block) || {}
    if (at[0] == t.crate.x && at[1] == t.crate.y && at[2] == t.crate.z) out.made = items[P.item] || 0
    let raw = tenderRaw(t.product, items)
    out.raw += raw
    out.stores.push({ at: at, raw: raw, id: at[3] })
  })
  return out
}

// ---------- the fault: the inspector seals a store, and gives it back ----------
function tenderCut(s, st, team) {
  let run = team.run, t = team.t, raw = TENDER_PRODUCTS[t.product].raw
  let best = tenderCount(s, team).stores
    .filter(x => !(x.at[0] == t.crate.x && x.at[1] == t.crate.y && x.at[2] == t.crate.z) && x.raw > 0)
    .sort((a, b) => (a.id == 'create:belt' ? 1 : 0) - (b.id == 'create:belt' ? 1 : 0) || b.raw - a.raw)[0]
  if (!best) return null
  let at = best.at, inv = s.getLevel(run.box.dim).getBlock(at[0], at[1], at[2]).getInventory(), taken = []
  for (let i = 0; i < inv.getSlots(); i++) {
    let stack = inv.getStackInSlot(i)
    if (stack.isEmpty() || !raw[String(stack.id)]) continue
    let id = String(stack.id), got = inv.extractItem(i, stack.getCount(), false)
    if (!got.isEmpty()) taken.push([i, id, got.getCount()])
  }
  if (!taken.length) return null
  let held = {}
  taken.forEach(x => { held[x[1]] = (held[x[1]] || 0) + x[2] })
  run.cut = tenderRaw(t.product, held)
  // written down at once: a stop of the server must never lose what was taken
  st.restore.push({ num: run.num, dim: run.box.dim, x: at[0], y: at[1], z: at[2], items: taken, due: false })
  tenderSave(s, st)
  return at
}
function tenderDue(st, num) { st.restore.forEach(r => { if (r.num == num) r.due = true }) }
function tenderGiveBack(s, st) {
  let kept = st.restore.filter(r => {
    let level = s.getLevel(r.dim)
    if (!r.due || !level.isLoaded(new FrontPos(r.x, r.y, r.z))) return true
    let block = level.getBlock(r.x, r.y, r.z), inv = block.entity ? block.getInventory() : null
    r.items.forEach(x => {
      let stack = Item.of(x[1], x[2])
      if (inv) {
        stack = inv.insertItem(x[0], stack, false)
        if (!stack.isEmpty()) stack = inv.insertItem(stack, false)
      }
      // the store is gone or full: what is left lies on the spot
      if (!stack.isEmpty()) s.runCommandSilent(`execute in ${r.dim} run summon item ${r.x + 0.5} ${r.y + 1} ${r.z + 0.5} {Item:{id:"${x[1]}",count:${stack.getCount()}}}`)
    })
    return false
  })
  let changed = kept.length != st.restore.length
  st.restore = kept
  return changed
}

// ---------- the inspector ----------
function tenderInspectorIn(s, box) {
  tenderInspectorOut(s, box)
  let at = `${box.x1 - 1.5} ${box.y1 + 1} ${box.z1 - 1.5}`, run = c => s.runCommandSilent(`execute in ${box.dim} positioned ${at} run ${c}`)
  run('easy_npc preset import data dune_peuples:easy_npc/preset/humanoid/choam_factor.npc.snbt ' + at)
  run('tag @e[type=easy_npc:humanoid,tag=dune_npc_choam_factor,distance=..1,limit=1,sort=nearest] add dune_inspector')
  run('tag @e[type=easy_npc:humanoid,tag=dune_inspector,distance=..1] remove dune_npc_choam_factor')
}
function tenderInspectorOut(s, box) {
  s.getLevel(box.dim).getEntities().forEach(en => { if (en.tags.contains('dune_inspector')) en.discard() })
}

// ---------- the run ----------
function tenderStop(s, st, team) {
  let run = team.run
  delete tenderMem.scans[run.num]
  tenderDue(st, run.num)
  team.run = null
  if (!st.teams.some(x => !!x.run)) tenderInspectorOut(s, run.box)
}
// Refused: the exact reason. The first refusal is free, the next calls of the inspector cost a fee.
function tenderRefuse(s, st, team, why, args) {
  let t = team.t
  t.tries++
  tenderStop(s, st, team)
  tenderSave(s, st)
  tenderTell(s, team, q => q.tell(tenderVoice(TR.apply(null, ['tender.no.' + why].concat(args)))))
  let fee = tenderFee(t.tries)
  tenderSay(s, team, fee ? 'tender.again_fee' : 'tender.again_free', fee || undefined)
  console.info(`[mission] tender/${t.product} refused=${why} tries=${t.tries}`)
}
// Interrupted by a restart, a departure or an unloaded plot: nothing is counted against the team
function tenderAbort(s, st, team, why) {
  tenderStop(s, st, team)
  tenderSave(s, st)
  tenderSay(s, team, 'tender.abort.' + why)
}
function tenderHistory(st, team, t, won) {
  st.history = [{ n: t.n, won: won, product: t.product, cards: t.cards, log: t.log }].concat(st.history).slice(0, TENDER_HISTORY)
  t.log.forEach(line => console.info(`[mission] tender/${t.product} ${line.step} players=${t.n} seconds=${line.sec} plan=${line.min}min`))
}
function tenderAccepted(s, st, team) {
  let t = team.t, here = tenderHere(s, team), era = String(tenderEra(s))
  tenderStop(s, st, team)
  tenderStage(t, 'done')
  tenderHistory(st, team, t, true)
  team.done[era] = (team.done[era] || []).concat([t.key])
  team.patents.push({ key: t.key, product: t.product, cards: t.cards, by: here.map(q => String(q.username)) })
  team.t = null
  team.offer = null
  tenderSave(s, st)
  let pay = tenderPay(t.target), share = Math.floor(pay / Math.max(1, here.length))
  here.forEach(q => {
    routesPay(q, share, 'tender')   // dune_plans.js
    q.tell(tenderVoice(TR('tender.won', tenderGoods(t.product), here.map(x => String(x.username)).join(', '))))
    q.tell(TR('tender.paid', String(share)).color('green'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:ui.toast.challenge_complete', 'player', 1, 1)
  })
  if (typeof eraDeed == 'function') eraDeed(s, 'tender') // dune_eras.js
}
// The walk through the plot, a slice a tick
function tenderScanStep(s, num) {
  let scan = tenderMem.scans[num]
  if (!scan) return
  let st = tenderLoad(s), team = st.teams.find(x => x.run && x.run.num == num)
  if (!team || !tenderLoaded(s, team.run.box)) { delete tenderMem.scans[num]; return }
  let box = team.run.box, level = s.getLevel(box.dim), wx = box.x2 - box.x1 + 3, wz = box.z2 - box.z1 + 3, h = box.y2 - box.y1 + 3
  let end = Math.min(wx * wz * h, scan.i + TENDER_PER_TICK)
  try {
    for (; scan.i < end; scan.i++) {
      tenderLook(level, box, box.x1 - 1 + scan.i % wx, box.y1 - 1 + Math.floor(scan.i / (wx * wz)), box.z1 - 1 + Math.floor(scan.i / wx) % wz, scan, team.t.crate)
    }
  } catch (err) {
    console.warn('[mission] tender: the walk stopped: ' + err)
    delete tenderMem.scans[num]
    return
  }
  if (scan.i < wx * wz * h) { s.scheduleInTicks(1, () => tenderScanStep(s, num)); return }
  delete tenderMem.scans[num]
  scan.found.loose = tenderLoose(s, box)
  let bad = tenderSeal(team.t, scan.found)
  if (bad) { tenderRefuse(s, st, team, bad.why, bad.args); return }
  let run = team.run
  run.phase = 'run'
  run.t = 0
  run.faultAt = tenderFaultAt(Math.random())
  run.stores = scan.found.stores.map(x => [x.x, x.y, x.z, x.id])
  run.turning = scan.found.turning.map(x => [x.x, x.y, x.z])
  run.raw0 = scan.found.stores.reduce((sum, x) => sum + tenderRaw(team.t.product, x.items), tenderRaw(team.t.product, scan.found.loose))
  run.back = 0
  tenderSave(s, st)
  tenderSay(s, team, 'tender.run', String(TENDER_RUN.seconds), String(team.t.target))
}
function tenderRunSecond(s, st, team) {
  let run = team.run, t = team.t, box = run.box
  if (run.session != TENDER_SESSION) { tenderAbort(s, st, team, 'restart'); return }
  if (!tenderHere(s, team).length) { tenderAbort(s, st, team, 'left'); return }
  if (!tenderLoaded(s, box)) { tenderAbort(s, st, team, 'unloaded'); return }
  // the walk stopped on its way (a chunk out, an error): the inspection never stays open
  if (run.phase == 'scan' && !tenderMem.scans[run.num]) { tenderAbort(s, st, team, 'unloaded'); return }
  if (run.phase != 'run') return
  let inside = joueurs(s).find(q => !q.isSpectator() && tenderInside(box, String(q.level.dimension), Math.floor(q.x), Math.floor(q.y), Math.floor(q.z)))
  if (inside) { tenderRefuse(s, st, team, 'hands', [String(inside.username)]); return }
  run.t++
  if (run.t == run.faultAt) {
    let at = tenderCut(s, st, team)
    if (at) tenderSay(s, team, 'tender.fault.input_stop', tenderAt({ x: at[0], y: at[1], z: at[2] }), String(TENDER_FAULTS.input_stop.seconds))
  }
  if (run.t == run.faultAt + TENDER_FAULTS.input_stop.seconds) {
    run.back = tenderCount(s, team).made
    tenderDue(st, run.num)
    tenderSay(s, team, 'tender.fault.over', String(run.back))
  }
  if (run.t < TENDER_RUN.seconds) return
  // the sealed store is back before the raw goods are counted
  tenderDue(st, run.num)
  tenderGiveBack(s, st)
  let now = tenderCount(s, team), level = s.getLevel(box.dim)
  let turning = run.turning.map(a => {
    let turn = tenderKinetic(level.getBlock(a[0], a[1], a[2]).entity, box)
    return turn ? Object.assign({ x: a[0], y: a[1], z: a[2] }, turn) : null
  }).filter(x => !!x)
  let bad = tenderShaft(t.cards, turning) || tenderVerdict(t, now.made, run.raw0 - now.raw, run.back, run.cut || 0)
  if (bad) tenderRefuse(s, st, team, bad.why, bad.args)
  else tenderAccepted(s, st, team)
}
function tenderSecond(s) {
  let st = tenderLoad(s), now = Date.now()
  let dt = tenderMem.last ? Math.min(5, (now - tenderMem.last) / 1000) : 0
  tenderMem.last = now
  let open = st.teams.filter(x => !!x.t)
  if (!open.length && !st.restore.length) { tenderMem.sealed = []; return }
  // a run lost with a restart gives its goods back
  st.restore.forEach(r => { if (!st.teams.some(x => x.run && x.run.num == r.num)) r.due = true })
  tenderGiveBack(s, st)
  rosterPrune(st)
  open.forEach(team => {
    tenderClock(team.t, dt, tenderHere(s, team).map(q => String(q.username)))
    if (team.run) tenderRunSecond(s, st, team)
  })
  tenderSave(s, st)
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 == 13) tenderSecond(e.server)
})

// A plot under inspection is sealed: nothing is opened, turned, placed or broken in it
function tenderSealed(e) {
  if (!e.server) return
  if (tenderMem.sealed === null) tenderMem.sealed = tenderLoad(e.server).teams.filter(x => !!x.run).map(x => x.run.box)
  let b = e.block
  if (!tenderMem.sealed.some(box => tenderInside(box, String(b.level.dimension), b.x, b.y, b.z))) return
  if (e.player) e.player.tell(TR('tender.sealed').color('red'))
  e.cancel()
}
BlockEvents.rightClicked(tenderSealed)
BlockEvents.placed(tenderSealed)
BlockEvents.broken(tenderSealed)
// the inspector sells nothing; one left behind in a plot that was unloaded goes when somebody speaks to it
ItemEvents.entityInteracted(e => {
  if (!e.target.tags.contains('dune_inspector')) return
  if (!tenderLoad(e.server).teams.some(x => !!x.run)) e.target.discard()
  e.cancel()
})

// ---------- the card and the desk ----------
function tenderOffer(s, team) {
  if (team.offer && (team.done[String(tenderEra(s))] || []).indexOf(team.offer.key) < 0) return team.offer
  team.offer = tenderDraw(team.done[String(tenderEra(s))] || [], team.avoid, Math.random())
  return team.offer
}
function tenderCardLines(p, pair, target) {
  p.tell(TR('tender.product', String(target), tenderGoods(pair.product)).color('white'))
  pair.cards.forEach(c => p.tell(TR('tender.card.' + c).color('yellow').append(Text.of(' - ').color('gray')).append(TR('tender.card.' + c + '.rule').color('gray'))))
}
function tenderShow(s, p, atDesk) {
  let st = tenderLoad(s), team = tenderTeam(st, p), t = team.t
  if (!t) {
    if (!atDesk && !team.offer) { tenderSave(s, st); p.tell(TR('tender.none').color('gray')); return }
    let offer = tenderOffer(s, team)
    tenderSave(s, st)
    if (!offer) { p.tell(TR('tender.used_up').color('gray')); return }
    p.tell(TR('tender.offer').color('gold'))
    tenderCardLines(p, offer, tenderTarget(offer.product, tenderHere(s, team).length))
    p.tell(TR('tender.not_order').color('gray'))
    dvTellraw(s, p, [dvButton('tender.button.accept', 'green', '/dune_tender accept')])
    return
  }
  tenderSave(s, st)
  p.tell(TR('tender.title', String(team.patents.length)).color('gold'))
  tenderCardLines(p, t, t.target)
  p.tell(TR('tender.how.' + t.stage).color('aqua'))
  p.tell(TR('tender.rules', String(TENDER_RUN.seconds)).color('gray'))
  if (team.run) { dvTellraw(s, p, [dvButton('tender.button.stop', 'red', '/dune_tender stop')]); return }
  let row = [dvButton('tender.button.corner', 'aqua', '/dune_tender corner')]
  if (t.stage != 'design') row.push(' ', dvButton('tender.button.crate', 'aqua', '/dune_tender crate'), ' ',
    dvButton('tender.button.inspect', 'green', '/dune_tender inspect'))
  row.push(' ', dvButton('tender.button.drop', 'red', '/dune_tender drop'))
  dvTellraw(s, p, row)
}
// the counter of the CHOAM factor (dune_choam.js)
function tenderCounter(s, p) { tenderShow(s, p, true) }

function tenderAccept(s, p) {
  if (!p.isCreative() && !smugNear(p, 'choam_factor')) { p.tell(TR('choam.far').color('red')); return }
  let st = tenderLoad(s), team = tenderTeam(st, p)
  if (team.t) { tenderSave(s, st); tenderShow(s, p); return }
  let offer = tenderOffer(s, team)
  if (!offer) { tenderSave(s, st); p.tell(TR('tender.used_up').color('gray')); return }
  team.t = tenderStart(offer, tenderHere(s, team).length)
  tenderStage(team.t, 'design')
  tenderSave(s, st)
  tenderSay(s, team, 'tender.accepted')
  tenderShow(s, p)
}
// the open tender of the player, when no run is under way
function tenderMine(s, p) {
  let st = tenderLoad(s), team = tenderTeam(st, p)
  if (!team.t) { p.tell(TR('tender.none').color('red')); return null }
  if (team.run) { p.tell(TR('tender.busy').color('red')); return null }
  return { st: st, team: team, t: team.t }
}
function tenderCorner(s, p) {
  let m = tenderMine(s, p)
  if (!m) return
  let t = m.t, here = { dim: String(p.level.dimension), x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) }
  if (!t.a || t.b) {
    t.a = here
    t.b = null
    t.crate = null
    p.tell(TR('tender.corner_a', tenderAt(here)).color('aqua'))
  } else {
    let plot = tenderPlot(t.a, here, t.cards)
    if (!plot.box) p.tell(TR.apply(null, ['tender.no.' + plot.why].concat(plot.args)).color('red'))
    else {
      t.b = here
      t.crate = null
      tenderStage(t, 'build')
      p.tell(TR('tender.corner_b', tenderAt(here), String(plot.box.x2 - plot.box.x1 + 1), String(plot.box.z2 - plot.box.z1 + 1)).color('green'))
    }
  }
  tenderSave(s, m.st)
}
function tenderCrate(s, p) {
  let m = tenderMine(s, p)
  if (!m) return
  let t = m.t, hit = p.rayTrace(6), block = hit ? hit.block : null
  if (!t.b) { p.tell(TR('tender.no.plot').color('red')); return }
  let box = tenderPlot(t.a, t.b, t.cards).box
  if (!block || !tenderItems(block) || String(block.blockState).match(/type=(left|right)/) || !tenderInside(box, String(p.level.dimension), block.x, block.y, block.z)) {
    p.tell(TR('tender.no.crate').color('red'))
    return
  }
  t.crate = { x: block.x, y: block.y, z: block.z }
  tenderSave(s, m.st)
  p.tell(TR('tender.crate_set', tenderAt(t.crate)).color('green'))
}
function tenderInspect(s, p) {
  let m = tenderMine(s, p)
  if (!m) return
  let t = m.t
  if (!t.b) { p.tell(TR('tender.no.plot').color('red')); return }
  if (!t.crate) { p.tell(TR('tender.no.crate').color('red')); return }
  let box = tenderPlot(t.a, t.b, t.cards).box
  if (String(p.level.dimension) != box.dim || !tenderLoaded(s, box)) { p.tell(TR('tender.no.far').color('red')); return }
  if (m.st.teams.some(x => !!x.run)) { p.tell(TR('tender.busy').color('red')); return }
  let fee = tenderFee(t.tries)
  if (fee) {
    if (dvCount(p, 'dune:solari') < fee) { p.tell(TR('choam.poor', String(fee)).color('red')); return }
    dvTake(p, 'dune:solari', fee, 'tender')
  }
  tenderStage(t, 'proof')
  m.st.num++
  m.team.run = { num: m.st.num, session: TENDER_SESSION, phase: 'scan', box: box }
  tenderMem.scans[m.st.num] = { i: 0, vaults: {}, found: { stores: [], turning: [], hits: [], crate: null, loose: {} } }
  tenderSave(s, m.st)
  tenderInspectorIn(s, box)
  tenderSay(s, m.team, 'tender.inspecting')
  s.scheduleInTicks(1, () => tenderScanStep(s, m.team.run.num))
}
function tenderStopCmd(s, p) {
  let st = tenderLoad(s), team = tenderTeam(st, p)
  if (!team.run) return
  // once the fault has been played, giving up is a refusal
  if (team.run.phase == 'run' && team.run.t >= team.run.faultAt) { tenderRefuse(s, st, team, 'stopped', []); return }
  tenderAbort(s, st, team, 'stopped')
}
function tenderDrop(s, p) {
  let m = tenderMine(s, p)
  if (!m) return
  tenderStage(m.t, 'done')
  tenderHistory(m.st, m.team, m.t, false)
  m.team.avoid = m.t.key
  m.team.t = null
  m.team.offer = null
  tenderSave(s, m.st)
  p.tell(TR('tender.dropped').color('gray'))
}

// ---------- times, for the operators (called by /dune_mission times, dune_ops.js) ----------
function tenderTimesOf(p, goods, n, log, state) {
  p.tell(TR('tender.time.head', tenderGoods(goods), String(n), TR('op.state.' + state)).color('gold'))
  let total = 0, plan = 0
  log.forEach(line => {
    total += line.sec
    plan += line.min
    let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
    p.tell(TR('tender.time.line', TR('tender.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
  })
  p.tell(TR('tender.time.total', opsTime(total), String(plan)).color('white'))
}
function tenderTimes(s, p) {
  let st = tenderLoad(s), open = st.teams.filter(x => !!x.t)
  open.forEach(team => {
    let t = team.t, step = TENDER_STEPS.find(x => x[0] == t.stage)
    let now = step ? [{ step: t.stage, sec: Math.round(t.sec), min: step[1], players: t.players }] : []
    tenderTimesOf(p, t.product, t.n, t.log.concat(now), 'run')
  })
  st.history.slice(0, 3).forEach(h => tenderTimesOf(p, h.product, h.n, h.log, h.won ? 'won' : 'lost'))
  return open.length > 0 || st.history.length > 0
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
  // for the tests: any tender of the cards, taken at once; or everything forgotten
  let test = C.literal('test').requires(op)
  tenderPairs().forEach(pair => {
    test = test.then(C.literal(pair.key.replace(/\+/g, '.')).executes(later((s, p) => {
      let st = tenderLoad(s), team = tenderTeam(st, p)
      if (team.run) tenderStop(s, st, team)
      team.offer = pair
      team.t = tenderStart(pair, tenderHere(s, team).length)
      tenderStage(team.t, 'design')
      tenderSave(s, st)
      tenderShow(s, p)
    })))
  })
  e.register(C.literal('dune_tender').executes(later((s, p) => tenderShow(s, p)))
    .then(C.literal('accept').executes(later(tenderAccept)))
    .then(C.literal('corner').executes(later(tenderCorner)))
    .then(C.literal('crate').executes(later(tenderCrate)))
    .then(C.literal('inspect').executes(later(tenderInspect)))
    .then(C.literal('stop').executes(later(tenderStopCmd)))
    .then(C.literal('drop').executes(later(tenderDrop)))
    .then(test)
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = tenderLoad(s)
      st.teams.forEach(team => { if (team.run) tenderStop(s, st, team) })
      tenderGiveBack(s, st)
      st.teams = []
      st.history = []
      tenderSave(s, st)
      p.tell(TR('tender.reset').color('gray'))
    }))))
})
