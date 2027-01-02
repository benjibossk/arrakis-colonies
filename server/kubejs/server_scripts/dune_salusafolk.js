// The shigawire workshop of Salusa Secundus and those who live there: a convict, a spinner, a guard, and later a gardener
// of the exiled court. Rules in dune_salusafolk_engine.js, place in tools/place_salusa_workshop.py.
// Saved in persistentData 'dune_slh' { open, at, p }: every player has his own letter and his own prices, so nobody
// spends the choice of another; nothing of it is an item, so a death or a restart loses nothing.
// Opened by the lot registry (dune_lots_engine.js); an operator can write /dune_salusafolk on or off.

const SLH_DIM = 'dune:salusa_secundus'
const SLH_NEAR = 6        // blocks from the person one speaks to
const SLH_WAKE = 48       // blocks from which the people are there
const SLH_PORT = 60       // blocks from the port where one hears of the workshop
const SLH_LOOK = { convict: 'salusa/convict', spinner: 'salusa/spinner', gardener: 'salusa/gardener', guard: 'corrino/salusaguard' }
const SLH_WATER = 'legendarysurvivaloverhaul:purified_water_bottle'
const SLH_BUSH = 'minecraft:azalea'   // stays a bush unless someone feeds it bone meal: no tree through the roof
const slhMem = { failed: false, sought: false }

function slhLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_slh')) || 'null') } catch (err) { console.error('[dune] the workshop of Salusa could not be read: ' + err) }
  return Object.assign({ open: false, at: null, p: {} }, st || {})
}
function slhSave(s, st) { s.persistentData.putString('dune_slh', JSON.stringify(st)) }
function slhBook(st, p) {
  let id = String(p.uuid)
  st.p[id] = Object.assign(slhNew(), st.p[id] || {})
  return st.p[id]
}
const slhDay = s => Math.floor(Number(s.overworld().time) / 24000)
const slhOn = p => String(p.level.dimension) == SLH_DIM
const slhNo = (p, why, n, m) => { p.tell(TR('slh.no.' + why, String(n || ''), String(m || '')).color('red')) }
const slhSays = (p, job, text) => { p.tell(TR('slh.says', TR('slh.npc.' + job).color('gold'), text.color('white')).color('gray')) }
const slhButtons = (s, p, list) => { if (list.length) dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), [])) }
const slhPay = (s, p, id, n) => { dvGive(s, p, id, n, 'salusafolk') }
function slhClose(p, tag) {
  let found = false
  p.level.getEntitiesWithin(p.boundingBox.inflate(SLH_NEAR)).forEach(en => { if (en.tags.contains(tag) == true && en.isAlive()) found = true })
  return found
}
// whether this player may do business with one of them now
function slhMay(p, st, tag) {
  if (!st.open) { slhNo(p, 'closed'); return false }
  if (!slhOn(p) || !slhClose(p, tag)) { slhNo(p, 'far'); return false }
  return true
}
function slhPlants(p, take) {
  let inv = p.getInventory(), n = 0
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let it = inv.getItem(i)
    if (it.isEmpty() || it.hasTag('minecraft:saplings') != true) continue
    let k = Number(it.getCount())
    if (take) { let some = Math.min(k, take - n); if (some > 0) { it.shrink(some); n += some } } else n += k
  }
  if (take) inv.setChanged()
  return n
}

// ---------- the place ----------
// used by dune_salusa.js: no leg of the trial is built over the workshop. No chunk is loaded for it
function slhNear(s, dim, x, z) {
  if (dim != SLH_DIM) return false
  let state = s.getLevel(dim).getChunkSource().getGeneratorState(), near = false
  state.possibleStructureSets().forEach(h => {
    if (String(h.getRegisteredName()) == 'dune:salusa_workshop' && state.hasStructureChunkInRange(h, Math.floor(x) >> 4, Math.floor(z) >> 4, 3) == true) near = true
  })
  return near
}
// looked for once, near the port; not found: not looked for again before the next start
function slhPlace(s, st) {
  if (st.at || slhMem.sought) return st.at
  slhMem.sought = true
  let port = dvStored(s, 'salusa'), at = opsFind(s, 'salusa_workshop', port ? port.x : 0, port ? port.z : 0, SLH_DIM)   // dune_voyages.js, dune_ops.js
  if (at) st.at = { x: at.x, z: at.z }
  return st.at
}
const slhWhere = (p, at) => opsWhere(p, { dim: SLH_DIM, x: at.x, z: at.z }, 'crs.where')

// Each marker of the template has its person, one, on its very spot: the same chunk holds both, so none is ever doubled
function slhWake(s, st, p) {
  let marks = [], folk = [], era = eraLoad(s).era   // dune_eras.js
  p.level.getEntitiesWithin(p.boundingBox.inflate(SLH_WAKE)).forEach(en => {
    if (en.tags.contains('slh_npc') == true) folk.push(en)
    else if (String(en.type) == 'minecraft:marker') SLH_JOBS.forEach(j => { if (en.tags.contains('slh_at_' + j) == true) marks.push([j, en]) })
  })
  marks.forEach(m => {
    let job = m[0], at = m[1], mine = folk.filter(en => en.isAlive() && en.tags.contains('slh_' + job) == true && Math.hypot(en.x - at.x, en.z - at.z) < 2)
    if (!slhHere(job, st.open, era)) { mine.forEach(en => { en.discard() }); return }
    mine.slice(1).forEach(en => { en.discard() })
    if (mine.length) return
    let yaw = Math.round(Math.atan2(at.x - p.x, p.z - at.z) * 180 / Math.PI)
    let name = { translate: 'dune.slh.npc.' + job }
    name.insertion = 'dune:' + SLH_LOOK[job]
    opsCmd(s, SLH_DIM, `summon minecraft:villager ${at.x} ${at.y} ${at.z} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},Rotation:[${yaw}f,0f],` +
      `CustomName:'${JSON.stringify(name)}',Tags:["slh_npc","slh_${job}"]}`)
  })
}
function slhTick(s) {
  let here = joueurs(s).filter(slhOn)
  if (!here.length) return
  let st = slhLoad(s), port = dvStored(s, 'salusa')
  here.forEach(p => {
    slhWake(s, st, p)
    if (!st.open || !port || Math.hypot(p.x - port.x, p.z - port.z) > SLH_PORT) return
    let id = String(p.uuid)
    if (st.p[id] && st.p[id].k) return
    let at = slhPlace(s, st)
    if (!at) return
    slhBook(st, p).k = 1
    slhSave(s, st)
    p.tell(TR('slh.near', slhWhere(p, at)).color('gold'))
  })
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 40 != 31) return
  try { slhTick(e.server) } catch (err) {
    if (!slhMem.failed) console.error('[dune] the workshop of Salusa: ' + err)
    slhMem.failed = true
  }
})

// ---------- the words ----------
const SLH_TALK = {
  convict(s, p, b) {
    if (b.l == 'guard') { slhSays(p, 'convict', TR('slh.convict.gone')); return }
    let offers = slhOffers(b)
    slhSays(p, 'convict', TR(b.l == 'smuggler' ? 'slh.convict.friend' : offers.indexOf('letter') >= 0 ? 'slh.convict.letter' : b.l == 'held' ? 'slh.convict.wait' : 'slh.convict.hello'))
    slhButtons(s, p, offers.map(o => o == 'rumour' ? dvButton('slh.b.rumour', 'yellow', '/dune_salusafolk rumour', String(SLH.rumour)) : dvButton('slh.b.letter', 'aqua', '/dune_salusafolk letter')))
  },
  spinner(s, p, b) {
    slhSays(p, 'spinner', TR(b.l == 'smuggler' ? 'slh.spinner.friend' : b.l == 'guard' ? 'slh.spinner.foe' : 'slh.spinner.hello'))
    slhButtons(s, p, [dvButton('slh.b.sell', 'green', '/dune_salusafolk sell', String(SLH.vine.n), String(SLH.vine.pay)),
      dvButton('slh.b.buy', 'gold', '/dune_salusafolk buy', String(SLH.thread.n), String(slhPrice(b)))])
  },
  gardener(s, p, b) {
    slhSays(p, 'gardener', TR('slh.gardener.tale.' + (b.t % 3 + 1)))
    b.t = (b.t + 1) % 3
    if (b.g) { slhSays(p, 'gardener', TR('slh.gardener.thanks')); return }
    slhSays(p, 'gardener', TR('slh.gardener.ask', String(SLH.garden.water), String(SLH.garden.plants)))
    slhButtons(s, p, [dvButton('slh.b.garden', 'green', '/dune_salusafolk garden')])
  },
  guard(s, p, b) {
    if (b.l == 'held') {
      slhSays(p, 'guard', TR('slh.guard.ask', String(SLH.letter.guard)))
      slhButtons(s, p, [dvButton('slh.b.guard', 'red', '/dune_salusafolk guard', String(SLH.letter.guard))])
    } else slhSays(p, 'guard', TR(b.l == 'guard' ? 'slh.guard.after' : 'slh.guard.hello'))
  }
}
ItemEvents.entityInteracted(e => {
  let p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || e.target.tags.contains('slh_npc') != true) return
  let name = String(p.username), job = SLH_JOBS.filter(j => e.target.tags.contains('slh_' + j) == true)[0]
  if (job) s.scheduleInTicks(1, () => {
    let q = playerNamed(s, name), st = slhLoad(s)
    if (!q || !slhMay(q, st, 'slh_' + job)) return
    SLH_TALK[job](s, q, slhBook(st, q))
    slhSave(s, st)
  })
  e.cancel()
})
// dune_smugglers.js, before the smuggler of a port speaks of his own business
function slhContact(s, p) {
  if (!slhOn(p)) return
  let st = slhLoad(s)
  if (!st.open || slhBook(st, p).l != 'held') return
  sietchSays(p, 'smuggler_contact', TR('slh.contact.letter'))   // dune_sietch.js
  slhButtons(s, p, [dvButton('slh.b.smuggler', 'aqua', '/dune_salusafolk smuggler')])
}

// ---------- the buttons ----------
// what is owed is written down before anything is given: a second click finds nothing to do
function slhRumour(s, p) {
  let st = slhLoad(s)
  if (!slhMay(p, st, 'slh_convict')) return
  let b = slhBook(st, p)
  if (slhOffers(b).indexOf('rumour') < 0) { slhNo(p, b.l == 'guard' ? 'silent' : 'rumour'); return }
  if (dvCount(p, DV_MONEY.solari) < SLH.rumour) { slhNo(p, 'money', SLH.rumour); return }
  let what = SLH.rumours[b.r], at = what == 'prison' ? opsFind(s, 'salusa_prison', Math.floor(p.x), Math.floor(p.z), SLH_DIM) : null
  b.r++
  slhSave(s, st)
  dvTake(p, DV_MONEY.solari, SLH.rumour, 'salusafolk')
  slhSays(p, 'convict', at ? TR('slh.rumour.prison', slhWhere(p, at)) : TR('slh.rumour.' + (what == 'prison' ? 'nowhere' : what)))
  SLH_TALK.convict(s, p, b)
}
function slhLetter(s, p) {
  let st = slhLoad(s)
  if (!slhMay(p, st, 'slh_convict')) return
  let b = slhBook(st, p)
  if (slhOffers(b).indexOf('letter') < 0) { slhNo(p, 'silent'); return }
  b.l = 'held'
  slhSave(s, st)
  p.tell(TR('slh.letter').color('aqua'))
}
function slhHand(s, p, to) {
  let st = slhLoad(s)
  if (!slhMay(p, st, to == 'guard' ? 'slh_guard' : 'dune_npc_smuggler_contact')) return
  if (!slhGive(slhBook(st, p), to)) { slhNo(p, 'letter'); return }
  slhSave(s, st)
  if (to == 'guard') {
    slhPay(s, p, DV_MONEY.solari, SLH.letter.guard)
    slhSays(p, 'guard', TR('slh.guard.done'))
  } else {
    sietchSays(p, 'smuggler_contact', TR('slh.contact.sent'))
    addRep(p, SLH.letter.rep, 'slh_letter', 'smugglers')
  }
}
function slhSell(s, p) {
  let st = slhLoad(s)
  if (!slhMay(p, st, 'slh_spinner')) return
  let b = slhBook(st, p), day = slhDay(s)
  if (slhLots(b, day) < 1) { slhNo(p, 'day'); return }
  if (dvCount(p, SLH.vine.id) < SLH.vine.n) { slhNo(p, 'vine', SLH.vine.n); return }
  slhSold(b, day)
  slhSave(s, st)
  dvTake(p, SLH.vine.id, SLH.vine.n, 'salusafolk')
  slhPay(s, p, DV_MONEY.solari, SLH.vine.pay)
  p.tell(TR('slh.sold', String(SLH.vine.pay)).color('green'))
}
function slhBuy(s, p) {
  let st = slhLoad(s)
  if (!slhMay(p, st, 'slh_spinner')) return
  let price = slhPrice(slhBook(st, p))
  if (dvCount(p, DV_MONEY.solari) < price) { slhNo(p, 'money', price); return }
  dvTake(p, DV_MONEY.solari, price, 'salusafolk')
  slhPay(s, p, SLH.thread.id, SLH.thread.n)
  p.tell(TR('slh.bought', String(SLH.thread.n)).color('green'))
}
// one more bush on the plot, on a place still free; nothing a player put there is touched
function slhPlant(s, p) {
  let done = false
  p.level.getEntitiesWithin(p.boundingBox.inflate(16)).forEach(en => {
    if (done || String(en.type) != 'minecraft:marker' || en.tags.contains('slh_bed') != true) return
    let x = Math.floor(en.x), y = Math.floor(en.y), z = Math.floor(en.z)
    if (opsBlockId(s, SLH_DIM, x, y, z) != 'minecraft:air' || opsBlockId(s, SLH_DIM, x, y - 1, z) != 'minecraft:coarse_dirt') return
    done = true
    opsCmd(s, SLH_DIM, `setblock ${x} ${y} ${z} ${SLH_BUSH} keep`)
    en.discard()
  })
}
function slhGarden(s, p) {
  let st = slhLoad(s)
  if (!slhMay(p, st, 'slh_gardener')) return
  let b = slhBook(st, p), G = SLH.garden
  if (b.g) { slhSays(p, 'gardener', TR('slh.gardener.thanks')); return }
  if (dvCount(p, SLH_WATER) < G.water || slhPlants(p, 0) < G.plants) { slhNo(p, 'garden', G.water, G.plants); return }
  b.g = 1
  slhSave(s, st)
  dvTake(p, SLH_WATER, G.water, 'salusafolk')
  slhPlants(p, G.plants)
  slhPlant(s, p)
  slhPay(s, p, DV_MONEY.solari, G.pay)
  slhSays(p, 'gardener', TR('slh.gardener.done'))
}

// ---------- operators ----------
function slhSwitch(s, p, open) {
  let st = slhLoad(s)
  st.open = open
  slhSave(s, st)
  p.tell(TR(open ? 'slh.on' : 'slh.off').color('gray'))
}
function slhReset(s, p) {
  let st = slhLoad(s)
  slhMem.sought = false
  slhSave(s, { open: st.open, at: null, p: {} })
  p.tell(TR('slh.reset').color('gray'))
}
function slhStatus(s, p) {
  let st = slhLoad(s)
  p.tell(TR(st.open ? 'slh.on' : 'slh.off').color('gray'))
  let at = slhPlace(s, st)
  slhSave(s, st)
  // from another world the place says it all: « on this planet » would be false
  if (at && String(p.level.dimension) != SLH_DIM) p.tell(slhWhere(p, at))
  else if (at) p.tell(TR('slh.near', slhWhere(p, at)).color('gold'))
  else p.tell(TR('slh.no.place').color('red'))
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
  e.register(C.literal('dune_salusafolk')
    .then(C.literal('rumour').executes(later(slhRumour)))
    .then(C.literal('letter').executes(later(slhLetter)))
    .then(C.literal('guard').executes(later((s, p) => slhHand(s, p, 'guard'))))
    .then(C.literal('smuggler').executes(later((s, p) => slhHand(s, p, 'smuggler'))))
    .then(C.literal('sell').executes(later(slhSell)))
    .then(C.literal('buy').executes(later(slhBuy)))
    .then(C.literal('garden').executes(later(slhGarden)))
    .then(C.literal('on').requires(op).executes(later((s, p) => slhSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => slhSwitch(s, p, false))))
    .then(C.literal('status').requires(op).executes(later(slhStatus)))
    .then(C.literal('reset').requires(op).executes(later(slhReset))))
})
