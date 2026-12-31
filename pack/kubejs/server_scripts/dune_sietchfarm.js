// The sietch farm, in the game: /dune_sietchfarm (rules: dune_sietchfarm_engine.js, design: docs/CREATE_LIFE.md).
// Opened by the register of the lots (dune_lots_engine.js) or by an operator: /dune_sietchfarm on. The player builds the machine; nothing is ever placed or broken here.
// seen: where each machine stood at the last look, kept in memory only
const sfMem = { seen: {}, open: null }
const sfUid = p => String(p.uuid)
const sfNo = (p, why) => p.tell(TR('sf.no.' + why).color('red'))
const sfToday = s => sfDayOf(Number(s.overworld().time))

function sfLoad(s) {
  let st = null
  try { st = JSON.parse(String(longLoad(s.persistentData, 'dune_sietchfarm')) || 'null') } catch (err) { console.warn('[dune] the sietch farm could not be read: ' + err) }
  return sfState(st)
}
function sfSave(s, st) {
  longSave(s.persistentData, 'dune_sietchfarm', JSON.stringify(st))   // dune_long.js
  sfMem.open = st.open
}

// ---------- the machine ----------
// Is a crop, or tilled earth for a plough, within a block of this point?
function sfOnField(level, v) {
  let x = Math.floor(v.x()), y = Math.floor(v.y()), z = Math.floor(v.z())
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    let b = level.getBlock(x + dx, y + dy, z + dz)
    if (String(b.id) == 'minecraft:farmland' || b.hasTag('minecraft:crops') == true) return true
  }
  return false
}
// Does a harvester or a plough carried by a contraption move on a field here? A fixed one, or one out of the field, is nothing.
function sfWorking(level, farm, key) {
  let old = sfMem.seen[key] || {}, now = {}, yes = false, r = SF.box
  level.getEntitiesWithin(AABB.of(farm.x - r, farm.y - r, farm.z - r, farm.x + r, farm.y + r, farm.z + r)).forEach(en => {
    if (!/^create:\w*contraption$/.test(String(en.type))) return
    let n = 0
    en.getContraption().getBlocks().entrySet().forEach(q => {
      if (!SF_TOOL.test(String(q.getValue().state()))) return
      let at = q.getKey(), id = String(en.uuid) + '_' + n++
      let v = en.toGlobalVector(new Vec3d(at.getX() + 0.5, at.getY() + 0.5, at.getZ() + 0.5), 1)
      now[id] = [v.x(), v.y(), v.z()]
      if (yes || !old[id]) return
      if (Math.hypot(now[id][0] - old[id][0], now[id][1] - old[id][1], now[id][2] - old[id][2]) >= SF.moved && sfOnField(level, v)) yes = true
    })
  })
  sfMem.seen[key] = now
  return yes
}

// ---------- the player ----------
function sfFarm(s, p) {
  let st = sfLoad(s), dim = String(p.level.dimension)
  if (!st.open) return sfNo(p, 'closed')
  if (!sietchGuest(p)) return sfNo(p, 'guest')   // dune_sietch.js
  if (dim != SROOM_DIM) return sfNo(p, 'world')
  let at = clCrate(p)   // dune_createlife.js
  if (!at) return sfNo(p, 'crate')
  if (Number(p.level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, at[0], at[2])) <= at[1] + 1) return sfNo(p, 'sun')
  let got = sfRecord(st, sfUid(p), dim, at)
  if (got.why) return sfNo(p, got.why)
  sfSave(s, st)
  p.tell(TR('sf.farm', String(SF.box), String(SF.day)).color('green'))
}
function sfGive(s, p) {
  let st = sfLoad(s)
  if (!st.open) return sfNo(p, 'closed')
  if (!sietchGuest(p)) return sfNo(p, 'guest')
  if (!sroomNaib(p)) return sfNo(p, 'naib')   // dune_sietchrooms.js
  let farm = sfFarmOf(st, sfUid(p)), parcel = clParcel(p.mainHandItem)
  if (!farm) return sfNo(p, 'farm')
  if (!parcel) return sfNo(p, 'parcel')
  let water = sroomLoad(s), day = sfToday(s)
  let got = sfJudge(st, farm, parcel.address, parcel.goods, sroomBuckets(water), day)
  if (got.why) return sfNo(p, got.why)
  p.mainHandItem.shrink(1)
  sfTake(st, farm, sfUid(p), got, day)
  if (got.buckets) {
    water.level -= got.buckets * SROOM.bucket
    sroomSave(s, water)
  }
  sfSave(s, st)
  p.tell(TR('sf.taken', String(got.rations), String(got.buckets), String(st.food), String(SF.store)).color('green'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.composter.fill_success', 'player', 1, 0.9)   // main.js
}
function sfTable(s, p) {
  let st = sfLoad(s), uid = sfUid(p)
  if (!st.open) return sfNo(p, 'closed')
  if (!sietchGuest(p)) return sfNo(p, 'guest')
  if (!sroomNaib(p)) return sfNo(p, 'naib')
  let due = sfDue(st, uid), why = sfShare(st, uid, sfToday(s))
  sfSave(s, st)
  due.forEach(step => {
    p.tell(TR('sf.step', String(step.days)).color('gold'))
    Object.keys(step.gift).forEach(id => { s.runCommandSilent(`give ${p.username} ${id} ${step.gift[id]}`) })
    addRep(p, step.rep, 'sietch_farm', 'fremen')   // dune_factions.js
  })
  if (why) { if (!due.length) sfNo(p, why); return }
  s.runCommandSilent(`effect give ${p.username} minecraft:saturation 2 0 true`)
  s.runCommandSilent(`effect give ${p.username} minecraft:regeneration 30 0 true`)
  p.tell(TR('sf.meal').color('aqua'))
}
function sfCard(s, p) {
  let st = sfLoad(s)
  if (!st.open) return sfNo(p, 'closed')
  let uid = sfUid(p), farm = sfFarmOf(st, uid), hand = sfHand(st, uid), next = SF_STEPS[hand.steps]
  p.tell(TR('sf.title').color('gold'))
  p.tell(TR('sf.how', SF.address).color('gray'))
  p.tell(TR('sf.store', String(st.food), String(SF.store), String(SF.eats), String(st.fed)).color('white'))
  if (farm) p.tell(TR('sf.mine', String(farm.x), String(farm.y), String(farm.z), String(farm.work), String(farm.soil), String(sfSent(farm, sfToday(s))), String(SF.day)).color('yellow'))
  if (next) p.tell(TR('sf.next', String(st.fed), String(next.days), String(hand.given), String(next.given)).color('aqua'))
  dvTellraw(s, p, [dvButton('sf.button.farm', 'gold', '/dune_sietchfarm farm'), ' ', dvButton('sf.button.give', 'green', '/dune_sietchfarm give'), ' ', dvButton('sf.button.table', 'aqua', '/dune_sietchfarm table')])
}
// what the naib adds to the talk (dune_sietchrooms.js)
function sfRow(s, p) {
  if (sfLoad(s).open) dvTellraw(s, p, [dvButton('sf.button.list', 'gold', '/dune_sietchfarm'), ' ', dvButton('sf.button.give', 'green', '/dune_sietchfarm give')])
}

// ---------- the clock ----------
ServerEvents.tick(e => {
  let s = e.server
  if (sfMem.open === false || s.tickCount % (SF.look * 20) != 31) return
  let st = sfLoad(s), all = joueurs(s), change = false
  sfMem.open = st.open
  if (!st.open || !all.length) return
  st.farms.forEach(farm => {
    let key = farm.dim + ' ' + farm.x + ' ' + farm.y + ' ' + farm.z
    // a hand of the farm is in the game, the farm has not worked its day yet, and its place is loaded
    if (farm.work >= SF.day || !all.some(p => farm.hands.indexOf(sfUid(p)) >= 0) || !opsLoaded(s, farm)) { delete sfMem.seen[key]; return }
    if (opsBlockId(s, farm.dim, farm.x, farm.y, farm.z) != CL.crate) return
    if (sfWorking(s.getLevel(farm.dim), farm, key) && sfWork(farm)) change = true
  })
  let day = sfToday(s), was = st.day, fed = sfEat(st, day)
  if (change || st.day != was) sfSave(s, st)
  if (fed === null) return
  all.filter(p => st.who[sfUid(p)]).forEach(p => p.tell(TR(fed ? 'sf.fed' : 'sf.hungry', String(st.food)).color(fed ? 'green' : 'yellow')))
})

// ---------- the operator ----------
function sfSwitch(s, p, open) {
  let st = sfLoad(s)
  st.open = open
  sfSave(s, st)
  p.tell(TR(open ? 'sf.on' : 'sf.off').color('gray'))
}
function sfReset(s, p) {
  let open = sfLoad(s).open, st = sfState(null)
  st.open = open
  sfSave(s, st)
  sfMem.seen = {}
  p.tell(TR('sf.reset').color('gray'))
}
// for the tests: a day of work and of soil for the farm of the player
function sfReady(s, p) {
  let st = sfLoad(s), farm = sfFarmOf(st, sfUid(p))
  if (!farm) return sfNo(p, 'farm')
  farm.work = SF.day
  farm.soil = SF.day
  sfSave(s, st)
  sfCard(s, p)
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
  e.register(C.literal('dune_sietchfarm').executes(later(sfCard))
    .then(C.literal('farm').executes(later(sfFarm)))
    .then(C.literal('give').executes(later(sfGive)))
    .then(C.literal('table').executes(later(sfTable)))
    .then(C.literal('on').requires(op).executes(later((s, p) => sfSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => sfSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(later(sfReset)))
    .then(C.literal('ready').requires(op).executes(later(sfReady))))
})
