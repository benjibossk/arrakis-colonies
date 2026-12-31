// Seal rings in game (rules: dune_signet_engine.js). Opened by the lots (dune_lots_engine.js), or /dune_signet on|off (operators).
// The seal is given by the story of one's House. /dune_signet seal <office> writes a sealed order for a
// comrade of the same House; the office is spent when sealed. The siege order only hands over the orders
// given to the hired men during the assault: never the building, never the stock.
const $SgnData = Java.loadClass('net.minecraft.core.component.DataComponents')
const $SgnCustom = Java.loadClass('net.minecraft.world.item.component.CustomData')
const $SgnNbt = Java.loadClass('net.minecraft.nbt.CompoundTag')
const $SgnCurios = Java.loadClass('top.theillusivec4.curios.api.CuriosApi')

const sgnOn = s => String(s.persistentData.getString('sgn_on')) == '1'
const sgnLoad = s => sgnState(longLoad(s.persistentData, 'dune_signet'))
const sgnPut = (s, reg) => longSave(s.persistentData, 'dune_signet', JSON.stringify(reg))
const sgnNow = s => Number(s.overworld().time)
const sgnUser = p => ({ id: String(p.uuid), h: getFaction(p) })
// the oaths are kept by uuid (dune_factions.js): readable while the issuer is away
const sgnHouseOf = s => id => String(s.persistentData.getCompound('dune_oaths').getString(id))
const sgnNo = (p, key, a) => { p.tell(TR('sgn.no.' + key, a === undefined ? '' : a).color('red')); return false }

// ---------- the things ----------
const sgnTag = stack => { const d = stack.get($SgnData.CUSTOM_DATA); return d ? d.copyTag() : null }
function sgnStamp(stack, tag) { stack.set($SgnData.CUSTOM_DATA, $SgnCustom.of(tag)); return stack }
function sgnMake(house, id, serial) {
  const t = new $SgnNbt()
  t.putString('sgn_o', id)
  t.putInt('sgn_n', serial)
  return sgnStamp(Item.of('dune:signet_' + house), t)
}
function sgnRing(stack) {
  if (!stack || stack.isEmpty() || String(stack.id).indexOf('dune:signet_') != 0) return null
  const t = sgnTag(stack)
  return t ? { h: String(stack.id).substring('dune:signet_'.length), o: String(t.getString('sgn_o')), n: t.getInt('sgn_n') } : null
}
// every place a ring can sit: the ring slots, then the inventory (armor and off hand included)
function sgnPlaces(p) {
  const out = []
  const curios = $SgnCurios.getCuriosInventory(p).orElse(null)
  const rings = curios ? curios.getStacksHandler('ring').orElse(null) : null
  if (rings) {
    let stacks = rings.getStacks()
    for (let i = 0; i < stacks.getSlots(); i++) out.push({ worn: true, stack: stacks.getStackInSlot(i), clear: (n => () => stacks.setStackInSlot(n, Item.of('minecraft:air')))(i) })
  }
  const inv = p.getInventory()
  for (let i = 0; i < inv.getContainerSize(); i++) out.push({ worn: false, stack: inv.getItem(i), clear: (n => () => inv.setItem(n, Item.of('minecraft:air')))(i) })
  return out
}
const sgnMine = (reg, p) => sgnPlaces(p).filter(at => !!sgnRingOk(reg, sgnRing(at.stack), sgnUser(p)))
// to seal, the ring is on the finger or in a hand
function sgnAtHand(reg, p) {
  const user = sgnUser(p)
  return sgnPlaces(p).some(at => !!(at.worn && sgnRingOk(reg, sgnRing(at.stack), user))) ||
    !!sgnRingOk(reg, sgnRing(p.getMainHandItem()), user) || !!sgnRingOk(reg, sgnRing(p.getOffhandItem()), user)
}

// ---------- the ring ----------
function sgnGive(s, p, reg) {
  const h = getFaction(p), id = String(p.uuid)
  const serial = sgnIssue(reg, id, h)
  sgnPut(s, reg)
  p.give(sgnMake(h, id, serial))
  p.tell(TR('sgn.earned').color('gold'))
}
// called by storyStep (dune_story.js): the seal comes once with its story step
function sgnStory(s, p, key) {
  if (!sgnOn(s)) return
  const h = getFaction(p)
  if (SGN_STORY[h] !== key) return
  const reg = sgnLoad(s), held = reg.rings[String(p.uuid)]
  if (held && held.h === h) return
  sgnGive(s, p, reg)
}
// a player's own ring does not fall with the body: taken at death, given back once
function sgnDeath(s, p) {
  if (!sgnOn(s)) return
  const mine = sgnMine(sgnLoad(s), p)
  if (!mine.length) return
  mine.forEach(at => at.clear())
  p.persistentData.putString('sgn_owed', getFaction(p))
}
function sgnReturn(s, p) {
  const h = String(p.persistentData.getString('sgn_owed'))
  if (!h || !sgnOn(s)) return
  p.persistentData.putString('sgn_owed', '')
  const id = String(p.uuid), held = sgnLoad(s).rings[id]
  if (!held || held.h !== h) return
  p.give(sgnMake(h, id, held.serial))
  p.tell(TR('sgn.returned').color('gray'))
}
function sgnLater(s, p, ticks) {
  const name = String(p.username)
  s.scheduleInTicks(ticks, () => joueurs(s).forEach(q => { if (String(q.username) == name && q.isAlive()) sgnReturn(s, q) }))
}
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = p.server
  sgnDeath(s, p)
  // should the death be called off, the player is still standing and gets it back
  if (sgnOn(s)) s.scheduleInTicks(40, () => { if (p.isAlive()) sgnReturn(s, p) })
})
PlayerEvents.respawned(e => sgnLater(e.server, e.player, 20))
PlayerEvents.loggedIn(e => sgnLater(e.server, e.player, 60))

// ---------- sealing ----------
function sgnSeal(s, p, kind) {
  if (!sgnOn(s)) return sgnNo(p, 'off')
  const reg = sgnPurge(sgnLoad(s), sgnNow(s))
  if (!sgnAtHand(reg, p)) return sgnNo(p, 'noring')
  const inv = p.getInventory()
  let paper = null
  for (let i = 0; i < inv.getContainerSize() && !paper; i++) if (String(inv.getItem(i).id) == 'minecraft:paper') paper = inv.getItem(i)
  if (!paper) return sgnNo(p, 'nopaper')
  let lv = 0
  if (kind == 'siege') {
    if (!sgeMine(sgeLoad(s), p)) return sgnNo(p, 'nosiege')
  } else {
    // the same office as /dune_rank: refused for the same reasons, and spent now, whether the order is used or not
    let st = rnkRead(p)
    if (rnkOn(s) && RNK[st.h]) rnkPromote(p, st)
    let day = rnkDay(s), no = rnkRefuse(rnkOn(s), st, rnkRep(p, st.h), kind, day)
    if (no) { rnkKeep(p, st); p.tell(TR('rnk.no.' + no).color('red')); return false }
    rnkSpend(st, kind, day)
    rnkKeep(p, st)
    lv = st.lv
  }
  noteOath(p)
  const num = sgnAdd(reg, { by: String(p.uuid), name: String(p.username), h: getFaction(p), kind: kind, lv: lv, until: sgnNow(s) + SGN_LIFE, to: '' })
  sgnPut(s, reg)
  paper.count--
  const t = new $SgnNbt()
  t.putInt('sgn_num', num)
  p.give(sgnStamp(Item.of('dune:sealed_order'), t))
  p.tell(TR('sgn.sealed', TR('sgn.kind.' + kind)).color('gold'))
  return true
}

// ---------- the sealed order in another hand ----------
function sgnUse(s, p, stack) {
  if (!sgnOn(s)) return sgnNo(p, 'off')
  const t = sgnTag(stack), num = t ? String(t.getInt('sgn_num')) : '0'
  const reg = sgnLoad(s), rec = reg.orders[num], houseOf = sgnHouseOf(s)
  const no = sgnRefuseUse(rec, sgnUser(p), rec ? houseOf(rec.by) : '', sgnNow(s))
  if (no) return sgnNo(p, no == 'house' ? 'house_other' : no)
  if (rec.kind == 'siege') {
    let siege = sgeLoad(s)
    if (!siege || siege.robot || siege.owner != rec.by) return sgnNo(p, 'siege')
    rec.to = String(p.uuid)
    sgnPut(s, sgnPurge(reg, sgnNow(s)))
    stack.count--
    p.tell(TR('sgn.siege', rec.name).color('gold'))
    dvPick(s, p, [['csl.do.sge_order', '/dune_siege order']])
    return true
  }
  if (!rnkOn(s)) { p.tell(TR('rnk.no.off').color('red')); return false }
  // struck out before it is carried out: one order, one time
  delete reg.orders[num]
  const st = { h: rec.h, lv: rec.lv, deeds: 0, days: {} }
  const done = rec.kind == 'guard' ? rnkSummon(s, p, st) : rec.kind == 'report' ? rnkReport(s, p, st) : rnkOrder(s, p, st, rec.name)
  // an order that could do nothing stays good
  if (!done) { p.tell(TR('rnk.nothing.' + rec.kind).color('gray')); return false }
  sgnPut(s, sgnPurge(reg, sgnNow(s)))
  stack.count--
  p.tell(TR('sgn.done', rec.name).color('green'))
  if (rec.kind == 'guard') p.tell(TR('rnk.guard', String(done), String(RNK_GUARD.minutes)).color('green'))
  return true
}
ItemEvents.rightClicked('dune:sealed_order', e => {
  sgnUse(e.player.server, e.player, e.item)
  e.cancel()
})
// called by dune_siege_hold.js: the siege, for the bearer of a siege order that still holds; else nothing, without a word
function sgnSiege(s, p) {
  if (!sgnOn(s)) return null
  const siege = sgeLoad(s)
  if (!siege || siege.robot) return null
  return sgnSiegeOrder(sgnLoad(s), sgnUser(p), String(siege.owner), sgnHouseOf(s), sgnNow(s)) ? siege : null
}

// ---------- the card and the commands ----------
function sgnCard(s, p) {
  if (!sgnOn(s)) return sgnNo(p, 'off')
  const h = getFaction(p)
  if (!SGN_STORY[h]) return sgnNo(p, 'house')
  sgnReturn(s, p)
  const reg = sgnPurge(sgnLoad(s), sgnNow(s))
  // lost or left behind: the story that earned it gives another, and the old one goes dead
  if (!sgnMine(reg, p).length) {
    if (!storyWon(p, SGN_STORY[h])) return sgnNo(p, 'notyet')
    sgnGive(s, p, reg)
  }
  const open = Object.keys(reg.orders).filter(k => reg.orders[k].by === String(p.uuid)).length
  p.tell(TR('sgn.card', String(open)).color('gold'))
  p.tell(TR('sgn.how').color('gray'))
  dvPick(s, p, SGN_KINDS.map(k => ['sgn.kind.' + k, '/dune_signet seal ' + k]))
  if (open > 0) dvPick(s, p, [['csl.do.sgn_revoke', '/dune_signet revoke']], 'red')
}
function sgnTakeBack(s, p) {
  if (!sgnOn(s)) return sgnNo(p, 'off')
  const reg = sgnPurge(sgnLoad(s), sgnNow(s))
  const n = sgnRevoke(reg, String(p.uuid))
  sgnPut(s, reg)
  p.tell(TR('sgn.revoked', String(n)).color('gray'))
  return true
}
ServerEvents.commandRegistry(e => {
  const C = e.commands
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const gate = value => c => {
    const s = c.source.server
    s.persistentData.putString('sgn_on', value)
    s.tell(TR(value == '1' ? 'sgn.opened' : 'sgn.closed').color('gold'))
    return 1
  }
  let seal = C.literal('seal')
  SGN_KINDS.forEach(k => { seal = seal.then(C.literal(k).executes(later((s, p) => sgnSeal(s, p, k)))) })
  e.register(C.literal('dune_signet').executes(later(sgnCard)).then(seal)
    .then(C.literal('revoke').executes(later(sgnTakeBack)))
    .then(C.literal('on').requires(src => src.hasPermission(2)).executes(gate('1')))
    .then(C.literal('off').requires(src => src.hasPermission(2)).executes(gate('0'))))
})
