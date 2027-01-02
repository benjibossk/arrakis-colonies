// Trade contracts in the game. Rules in dune_contracts_engine.js, offered beside the trade counter.
// The record of a player is in his own saved data: a restart or a disconnection loses nothing.
// Nothing runs between commands; a blow, a kill, a death and a login only look at one flag first.

function ctRead(p) {
  try { return ctRepair(JSON.parse(String(p.persistentData.getString('dune_ct')) || '{}')) } catch (err) {
    console.error('[dune] the contract of ' + p.username + ' could not be read: ' + err)
    return ctNew()
  }
}
function ctWrite(p, o) {
  p.persistentData.putString('dune_ct', JSON.stringify(o))
  p.persistentData.putBoolean('dune_ct_on', !!o.job && o.job.stage == 'loaded')
}
const ctCarrying = p => p.persistentData.getBoolean('dune_ct_on')
const ctNow = s => Math.floor(Number(s.overworld().time) / 24000)
const ctWarDay = s => warGet(s).day   // dune_war.js
const ctNo = (p, key) => p.tell(TR('ct_no.' + key).color('red'))
// { translate } of the name of an item, for a line with buttons
const ctItem = id => ({ translate: String(Item.of(id).item.getDescriptionId()), color: 'yellow' })

// What comes back to the player, by stacks
function ctGive(p, o) {
  const back = Object.keys(o.owed)
  if (!back.length || !p.isAlive()) return
  back.forEach(id => {
    let top = Math.max(1, Number(Item.of(id).maxStackSize))
    for (let left = o.owed[id]; left > 0; left -= top) p.give(Item.of(id, Math.min(top, left)))
    ledItem(p, id, o.owed[id], 'back.contracts')
  })
  o.owed = {}
  p.tell(TR('ct_back').color('gray'))
}

function ctHave(p, ids) { const out = {}; ids.forEach(id => { out[id] = dvCount(p, id) }); return out }   // dune_voyages.js
function ctCrafted(p, ids) { const out = {}; ids.forEach(id => { out[id] = Number(p.stats.getItemsCrafted(Item.of(id).item)) }); return out }

// Worn armour (the stillsuit is clothing) or a weapon anywhere in the bag
const CT_WEAPON = /:(fusil_|lame_)|crysknife|_sword$|_axe$|^minecraft:(bow|crossbow|trident|mace|shield)$|holtzman_shield|hunter_seeker|stone_burner|family_atomics/
function ctStacks(p) {
  const inv = p.getInventory(), out = []
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let st = inv.getItem(i)
    if (!st.isEmpty()) out.push({ slot: i, id: String(st.id) })
  }
  return out
}
const ctArmed = p => ctStacks(p).some(x => CT_WEAPON.test(x.id) || (x.slot >= 36 && x.slot <= 39 && x.id.indexOf('stillsuit') < 0))
// The colours of his House: its armour worn, or its standard or pennant carried
function ctColours(p, house) {
  if (!house) return false
  return ctStacks(p).some(x => (x.slot >= 36 && x.slot <= 39 && x.id.indexOf('dune:' + house + '_') == 0) || x.id == 'dune:etendard_' + house || x.id == 'dune:fanion_' + house)
}

// Keys of CT_TO where the player stands
function ctHere(s, p) {
  const port = dvAtTerminal(s, p, TRADE_REACH), dim = String(p.level.dimension), at = new ArkPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
  return Object.keys(CT_TO).filter(k => {
    let t = CT_TO[k]
    if (t.port) return t.world == port
    if (dim != String(DV_PLANETS[t.world].dim)) return false
    try {
      let found = p.level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + t.tag)))
      return !!found && found.isValid() == true
    } catch (err) { console.error('[dune] place of a contract not read: ' + err); return false }
  })
}

function ctContext(s, p) {
  const house = String(getFaction(p)), war = warGet(s), plans = plansLoad(s), team = planTeam(p)
  return { house: house, foes: WAR_HOUSES[house] ? warFoes(war, house) : [],
    plans: Object.keys(PLANS).filter(k => planOpen(plans, team, k)), missing: planMissing(plans, team).length > 0 }
}
const ctOffers = (s, p, o) => ctBoard(o, String(p.uuid), ctNow(s), ctContext(s, p))

// A deadline that has passed, and what is owed: looked at whenever the player asks or comes back
function ctSettle(s, p) {
  const o = ctRead(p)
  ctDay(o, ctNow(s))
  if (ctLate(o, ctWarDay(s))) p.tell(TR('ct_fail.late').color('red'))
  ctGive(p, o)
  ctWrite(p, o)
  return o
}

function ctRewardParts(deal) {
  const out = []
  if (deal.frag) out.push(TO('ct_reward.frag'))
  else if (deal.pay) out.push(TO('ct_reward.solari', String(deal.pay)))
  if (deal.rep) out.push(deal.frag || deal.pay ? ' + ' : '', TO('ct_reward.rep'))
  return out.map(x => typeof x == 'string' ? { text: x } : Object.assign(x, { color: 'green' }))
}
// One line for each place: goods, who waits, where, and what it brings
function ctLines(s, p, j, lots) {
  const all = ctLots(j)
  lots.forEach(i => {
    let l = all[i], deal = j.rule == 'rivals' ? j.buyers[i] : j, row = ['  ']
    l.goods.forEach(g => { row.push({ text: g[1] + ' × ', color: 'gray' }, ctItem(g[0]), ' ') })
    row.push({ text: '> ', color: 'gray' }, Object.assign(TO('ct_client.' + deal.client), { color: 'aqua' }), ', ', Object.assign(TO('ct_to.' + l.to), { color: 'dark_aqua' }))
    if (j.rule != 'split') row = row.concat([' - '], ctRewardParts(deal))
    dvTellraw(s, p, row)
  })
}
function ctHead(s, p, j, extra) {
  const row = [Object.assign(TO('ct_rule.' + j.rule), { color: 'gold' })]
  if (j.rule == 'split') row.push.apply(row, [' - '].concat(ctRewardParts(j)))
  dvTellraw(s, p, row.concat(extra || []))
  p.tell(TR('ct_how.' + j.rule).color('gray'))
}

function ctShow(s, p) {
  if (!routesOpen(p)) return   // dune_plans.js
  const o = ctSettle(s, p)
  p.tell(TR('ct_title').color('gold'))
  if (!o.job) {
    let offers = ctOffers(s, p, o)
    if (!offers.length) p.tell(TR('ct_none').color('gray'))
    offers.forEach(id => {
      let j = ctJob(id)
      ctHead(s, p, j, ['  ', dvButton('ct_take', 'green', '/dune_contracts take ' + id)])
      ctLines(s, p, j, ctLots(j).map((l, i) => i))
    })
    p.tell(TR('ct_purse', String(Math.max(0, CT.cap - o.paid))).color('gray'))
    return
  }
  let j = ctJob(o.job.id), loaded = o.job.stage == 'loaded'
  ctHead(s, p, j)
  ctLines(s, p, j, loaded ? o.job.lots : ctLots(j).map((l, i) => i))
  if (j.rule == 'fragile' && loaded) p.tell(TR('ct_cracks', String(o.job.cracks), String(CT.cracks)).color('yellow'))
  if (j.rule == 'deadline' && loaded) p.tell(TR('ct_due', String(o.job.due), String(ctWarDay(s))).color('yellow'))
  if (j.rule == 'launder' && !o.job.washed) p.tell(TR('ct_broker', String(CT.fee['minecraft:paper']), String(CT.fee['minecraft:ink_sac'])).color('yellow'))
  let row = []
  if (!loaded) row.push(dvButton('ct_load', 'aqua', '/dune_contracts load'), ' ')
  else {
    row.push(dvButton('ct_deliver', 'green', '/dune_contracts deliver'), ' ')
    if (j.rule == 'customs') row.push(dvButton('ct_bribe', 'gold', '/dune_contracts bribe'), ' ')
    if (j.rule == 'launder' && !o.job.washed) row.push(dvButton('ct_launder', 'gold', '/dune_contracts launder'), ' ')
  }
  row.push(dvButton('ct_drop', 'red', '/dune_contracts drop'))
  dvTellraw(s, p, row)
}

function ctTake(s, p, id, forced) {
  if (!routesOpen(p) || !ctJob(id)) return
  const o = ctSettle(s, p), day = ctNow(s), why = ctAcceptNo(o, id, day, forced ? [id] : ctOffers(s, p, o))
  if (why) return ctNo(p, why)
  const j = ctJob(id)
  ctAccept(o, id, day, j.rule == 'handmade' ? ctCrafted(p, Object.keys(ctGoods(j))) : {})
  ctWrite(p, o)
  p.tell(TR('ct_taken').color('green'))
  ctShow(s, p)
}
function ctLoadIn(s, p) {
  if (!routesOpen(p)) return
  const o = ctSettle(s, p)
  if (!o.job) return ctNo(p, 'none')
  const j = ctJob(o.job.id), ids = Object.keys(ctGoods(j))
  const ctx = { world: dvAtTerminal(s, p, TRADE_REACH), have: ctHave(p, ids), crafted: j.rule == 'handmade' ? ctCrafted(p, ids) : {}, armed: j.rule == 'customs' && ctArmed(p), warDay: ctWarDay(s) }
  const why = ctLoadNo(o, ctx)
  if (why) return ctNo(p, why)
  const goods = ctLoad(o, ctx)
  Object.keys(goods).forEach(id => dvTake(p, id, goods[id], 'contracts'))
  ctWrite(p, o)
  p.tell(TR('ct_loaded').color('green'))
  ctShow(s, p)
}
function ctLaunderIn(s, p) {
  if (!routesOpen(p)) return
  const o = ctSettle(s, p), why = ctLaunderNo(o, { here: ctHere(s, p), have: ctHave(p, Object.keys(CT.fee)) })
  if (why) return ctNo(p, why)
  const fee = ctLaunder(o)
  Object.keys(fee).forEach(id => dvTake(p, id, fee[id], 'contracts'))
  ctWrite(p, o)
  p.tell(TR('ct_washed').color('green'))
}
function ctDeliverIn(s, p, bribe) {
  if (!routesOpen(p)) return
  const o = ctSettle(s, p)
  if (!o.job) return ctNo(p, 'none')
  const ctx = { here: ctHere(s, p), warDay: ctWarDay(s), armed: ctArmed(p), colours: ctColours(p, String(getFaction(p))), bribe: bribe }
  const why = ctDeliverNo(o, ctx)
  if (why) return ctNo(p, why)
  const day = ctNow(s), out = ctDeliver(o, ctx, day, ctContext(s, p).missing, String(getFaction(p)))
  ctWrite(p, o)
  if (!out.done) {
    p.tell(TR('ct_lot', String(o.job.lots.length)).color('green'))
    return
  }
  // planGift writes the archive of the team and tells the news itself (dune_plans.js)
  if (out.frag) planGift(s, p, Object.keys(PLANS))
  if (typeof commonPay == 'function') { out.pay = commonPay(p, 'deal', out.pay, 0.2); commonXp(p, 'deal') } // dune_common_skills.js
  if (out.pay) routesPay(p, out.pay, 'contracts')
  Object.keys(out.rep).forEach(h => addRep(p, out.rep[h], 'ct_deal', h))
  p.tell(TR('ct_done').color('gold'))
  if (out.pay) p.tell(TR('ct_paid', String(out.pay)).color('green'))
  musicMoment(p, 'victory')
}
function ctDrop(s, p) {
  const o = ctSettle(s, p)
  if (!ctAbandon(o)) return ctNo(p, 'none')
  ctGive(p, o)
  ctWrite(p, o)
  p.tell(TR('ct_dropped').color('yellow'))
}

// The trade counter hands over the profit of a sale: what comes off it (dune_trade.js)
function ctLevy(p, profit) {
  const o = ctRead(p), kept = ctDock(o, profit)
  if (!kept) return 0
  ctWrite(p, o)
  p.tell(TR('ct_dock', String(kept), String(o.debt)).color('gray'))
  return kept
}

// A rule broken by an event: one word to the player, and half of the load back a tick later
function ctEvent(p, rule) {
  const o = ctRead(p), s = p.server
  let got = rule(o)
  if (!got) return
  ctWrite(p, o)
  if (got == 'crack') {
    p.tell(TR('ct_crack', String(o.job.cracks), String(CT.cracks)).color('yellow'))
    return
  }
  p.tell(TR('ct_fail.' + got).color('red'))
  s.scheduleInTicks(1, () => {
    let q = playerNamed(s, p.username)
    if (q) ctSettle(s, q)
  })
}
EntityEvents.beforeHurt(e => {
  const p = e.entity
  if (!p.isPlayer() || !ctCarrying(p) || !(e.damage > 0)) return
  const type = String(e.source.getType())
  if (e.source.actual || type == 'fall' || type.indexOf('explosion') >= 0) ctEvent(p, o => ctHurt(o, p.server.tickCount))
})
EntityEvents.death(e => {
  const v = e.entity, killer = e.source.player
  if (v.isPlayer()) {
    if (ctCarrying(v)) ctEvent(v, ctDeath)
  }
  if (killer && killer != v && v.isLiving() && ctCarrying(killer)) ctEvent(killer, ctKill)
})
PlayerEvents.respawned(e => {
  const s = e.server, name = e.player.username
  s.scheduleInTicks(20, () => { let p = playerNamed(s, name); if (p) ctSettle(s, p) })
})
PlayerEvents.loggedIn(e => {
  if (!String(e.player.persistentData.getString('dune_ct'))) return
  const s = e.server, name = e.player.username
  s.scheduleInTicks(100, () => { let p = playerNamed(s, name); if (p) ctSettle(s, p) })
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = run => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => run(p.server, p))
    return 1
  }
  let take = C.literal('take'), force = C.literal('force').requires(src => src.hasPermission(2))
  CT_JOBS.forEach(j => {
    take = take.then(C.literal(j.id).executes(later((s, p) => ctTake(s, p, j.id, false))))
    force = force.then(C.literal(j.id).executes(later((s, p) => ctTake(s, p, j.id, true))))
  })
  e.register(C.literal('dune_contracts').executes(later(ctShow)).then(take).then(force)
    .then(C.literal('load').executes(later(ctLoadIn)))
    .then(C.literal('launder').executes(later(ctLaunderIn)))
    .then(C.literal('deliver').executes(later((s, p) => ctDeliverIn(s, p, false))))
    .then(C.literal('bribe').executes(later((s, p) => ctDeliverIn(s, p, true))))
    .then(C.literal('drop').executes(later(ctDrop)))
    // the test: a new day for the offers, the purse and the fragments
    .then(C.literal('again').requires(src => src.hasPermission(2)).executes(later((s, p) => {
      let o = ctRead(p)
      o.done = []
      o.paid = 0
      o.frag = -1000
      ctWrite(p, o)
      ctShow(s, p)
    }))))
})
