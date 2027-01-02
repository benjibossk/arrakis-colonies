// The tribute that grows with the town, the three late payments and the rebel House, in the game. Rules and numbers:
// dune_tribute_engine.js. Open by default (/dune_tribute_debt off closes it, register of the lots): closed, dune_imperium.js goes on
// alone as before. The clock and the debt stay in its two records, so a world already begun keeps its deadline.
// Who owes: the FTB team, as for the tribute itself. What a team lives through: notes of TBT, and docs/GAMEPLAY_DESIGN.md.
// No raid is written here: MineColonies sends its own (dune_raids.js), the officers are those of dune_imperium.js.
const TBT_KEY = 'dune_tbt'            // { uuid: the account without the clock and the debt }
const TBT_ON = 'dune_tbt_on'
const TBT_TOWNS = 'dune_tbt_towns'    // towns under a raid of this lot: read every second by dune_raids.js
const TBT_NEAR = 8                    // blocks from the Bashar or from the counsellor, to pay

const tbtOn = s => s.persistentData.getBoolean(TBT_ON) == true && !(typeof quotaEra == 'function' && quotaIn(quotaEra(s)))

// ---------- the account ----------
function tbtAll(s) {
  let all = null
  try { all = JSON.parse(longLoad(s.persistentData, TBT_KEY) || 'null') } catch (err) { console.error('[dune] tribute not read: ' + err) }
  return all && typeof all == 'object' ? all : {}
}
function tbtLoad(s, ids) {
  const all = tbtAll(s), A = tbtWorst(ids.map(id => all[id]).filter(x => !!x))
  A.clock = tributeRead(s, 'dune_tribute', ids)               // dune_imperium.js
  A.debt = Math.max(0, tributeRead(s, 'dune_tribute_debt', ids))
  return A
}
function tbtKeep(s, ids, A) {
  const all = tbtAll(s), rec = JSON.parse(JSON.stringify(A))
  delete rec.clock
  delete rec.debt
  ids.forEach(id => { all[id] = rec })
  longSave(s.persistentData, TBT_KEY, JSON.stringify(all))
  if (A.clock >= 0) tributeWrite(s, 'dune_tribute', ids, A.clock)
  tributeWrite(s, 'dune_tribute_debt', ids, A.debt)
}
const tbtOnline = (s, ids) => joueurs(s).filter(q => ids.indexOf(String(q.uuid)) >= 0)
const tbtAble = list => list.filter(p => p.isAlive() && !p.isCreative() && !p.isSpectator())
const tbtDue = s => difficulty(s).days * TBT.day              // dune_difficulty.js

// ---------- the town: the largest colony that a member of the team owns ----------
function tbtOurs(c, ids) { return ids.indexOf(String(c.getPermissions().getOwner())) >= 0 }
function tbtTown(s, ids) {
  let best = null
  councilAll().forEach(c => {                                 // dune_council.js
    try {
      if (!tbtOurs(c, ids)) return
      let n = Number(c.getCitizenManager().getCurrentCitizenCount())
      if (!best || n > best.people) best = { c: c, people: n, hall: 0, key: councilKey(c) }
    } catch (err) { console.warn('tribute: a colony was not read: ' + err) }
  })
  if (best) best.hall = Math.max(1, ladHall(best.c))          // dune_ladder.js
  return best
}
const tbtBase = (s, ids) => tributePrice(s, ids) - Math.max(0, tributeRead(s, 'dune_tribute_debt', ids))
const tbtCost = (s, ids, A, T) => tbtPrice(tbtBase(s, ids), T ? T.people : 0, T ? T.hall : 0, A.boon)

// ---------- a minute played (dune_imperium.js calls it in place of its own) ----------
function tbtTurn(s, ids, online) {
  const A = tbtLoad(s, ids), T = tbtTown(s, ids), R = A.raid, here = tbtAble(online)
  if (A.crown && !tbtThroned(s, ids)) { tbtUncrown(A); tbtSay(online, 'tbt.uncrown', 'gold', []) }
  const out = tbtMinute(A, { due: tbtDue(s), price: tbtCost(s, ids, A, T), here: here.length > 0, raid: R && !R.soon ? tbtRaidNow(R, ids, ladDay(s)) : '' })
  out.forEach(what => { if (what != 'land') tbtHappens(s, ids, A, T, R, online, what) })
  if (out.indexOf('land') >= 0) tbtLand(s, ids, A, T, online, here)
  if (A.sack) tbtSack(s, A, online)
  if ((A.rebel || A.boon > 0) && T && A.age % TBT.day == 0) cwFeel(cwTown(T.c), TBT.pride, 2)   // dune_colonywar.js
  tbtKeep(s, ids, A)
}
function tbtSay(list, key, color, args) {
  list.forEach(p => p.tell(TR.apply(null, [key].concat(args)).color(color)))
}
const tbtTime = t => (t > TBT.day ? TR('tbt.days', String(Math.ceil(t / TBT.day))) : TR('tbt.minutes', String(Math.max(1, Math.ceil(t / 1200)))))
const tbtBy = R => TR(R.by == 'corrino' ? 'tbt.sardaukar' : 'house.' + R.by)
const tbtNext = A => TR('tbt.next.' + (A.late > 2 ? 'late3' : 'late' + A.late))   // what the next late payment brings

function tbtHappens(s, ids, A, T, R, online, what) {
  const name = T ? T.c.getName() : TR('tbt.no_town')
  playNote(s, 'tribute|' + what)                              // dune_playlog.js
  if (what == 'warn') tbtSay(online, 'tbt.warn', 'gold', [String(tbtOwed(A, tbtCost(s, ids, A, T))), tbtNext(A)])
  if (what == 'late1') tbtSay(online, 'tbt.late1', 'gold', [String(A.debt)])
  if (what == 'late2') tbtSay(online, 'tbt.late2', 'gold', [String(A.debt)])
  if (what == 'late3') tbtFall(s, ids, A, online)
  if (what == 'soon') {
    if (A.raid && A.raid.by != 'corrino') A.raid.by = tbtHired(tbtHouses(s, ids).concat(T ? [raidMaison(T.c)] : []), Math.random)
    tbtSay(online, A.rebel ? 'tbt.soon_rebel' : 'tbt.soon', 'gold', [tbtBy(A.raid), name])
  }
  if (what == 'beaten' || what == 'gone' || what == 'lost') tbtOver(s, R)
  if (what == 'beaten') tbtSay(online, A.rebel ? 'tbt.beaten_rebel' : 'tbt.beaten', 'green', A.rebel ? [name] : [name, String(A.won), String(TBT.wins)])
  if (what == 'gone') tbtSay(online, 'tbt.gone', 'gray', [])
  if (what == 'rebel') {
    online.forEach(p => { addRep(p, TBT.revolt, 'revolt', 'corrino'); addRep(p, TBT.hero, 'revolt', 'fremen'); musicMoment(p, 'victory') })
    tbtSay(online, 'tbt.rebel', 'gold', [])
    s.tell(TR('tbt.news_rebel', online.length ? online[0].username : '').color('gold'))
  }
  if (what == 'lost') tbtLost(s, ids, A, R, online, name)
  if (what == 'boon_end') tbtSay(online, 'tbt.boon_end', 'gray', [])
}
// the Houses sworn by the team
function tbtHouses(s, ids) {
  const oaths = s.persistentData.getCompound('dune_oaths'), out = []
  ids.forEach(id => { let h = String(oaths.getString(id)); if (h && out.indexOf(h) < 0) out.push(h) })
  return out
}

// ---------- the raid ----------
// read by dune_raids.js, every second: the Sardaukar of this raid are not called back from a town of Corrino or Harkonnen
const tbtPunished = (s, c) => s.persistentData.getCompound(TBT_TOWNS).getBoolean(councilKey(c)) == true
function tbtMark(s, key, on) {
  const d = s.persistentData.contains(TBT_TOWNS) ? s.persistentData.getCompound(TBT_TOWNS) : new TributeTag()
  if (on) d.putBoolean(key, true)
  else d.remove(key)
  s.persistentData.put(TBT_TOWNS, d)
}
function tbtEvent(c, id) {
  let found = null
  c.getEventManager().getEvents().values().forEach(ev => { if (Number(ev.getID()) == id) found = ev })
  return found
}
// MineColonies calls a raid off by itself once half of what the town can house is dead, whoever killed them. Its men are still
// there, so that is no victory: the raid is written down as lost. Seen at the death, since the event is struck off soon after.
function tbtOverrun(s) {
  const all = tbtAll(s)
  let change = false
  Object.keys(all).forEach(id => {
    const R = all[id].raid
    if (!R || R.soon || R.fell) return
    const c = councilByKey(R.town), ev = c ? tbtEvent(c, R.ev) : null
    if (!ev || String(ev.getStatus()) != 'DONE') return
    let left = 0
    ev.getEntities().forEach(en => { if (en.isAlive()) left++ })
    if (left == 0) return
    R.fell = true
    change = true
    if (RaidMuet) RaidMuet.rappeler(ev)      // no cry of victory (dune_raids.js)
  })
  if (change) longSave(s.persistentData, TBT_KEY, JSON.stringify(all))
}
EntityEvents.death('minecolonies:citizen', e => {
  const s = e.server
  if (!s || !tbtOn(s)) return
  tbtOverrun(s)
  s.scheduleInTicks(1, () => tbtOverrun(s))  // the town may count its dead after this event
})
// An event that ended is struck from the list of the colony: the raiders are all dead. Ours ends by itself only after three
// nights, later than TBT.fight.
function tbtRaidNow(R, ids, today) {
  const c = councilByKey(R.town)
  if (!c || !tbtOurs(c, ids)) return 'gone'
  if (R.fell) return 'lost'
  const ev = tbtEvent(c, R.ev), st = ev ? String(ev.getStatus()) : 'DONE'
  return st == 'DONE' ? tbtEnded(R, today) : st == 'CANCELED' ? 'gone' : 'going'
}
function tbtLand(s, ids, A, T, online, here) {
  const R = A.raid, sardaukar = R.by == 'corrino'
  if (!T || !raidGuards(T.c)) return tbtSquad(s, A, R.by, online, here)   // dune_raids.js: a town without a guard is spared
  const raids = T.c.getRaiderManager()
  if (raids.isRaided()) { tbtMissed(A, true); return }              // one at a time
  let last = 0
  T.c.getEventManager().getEvents().values().forEach(ev => { last = Math.max(last, Number(ev.getID())) })
  tbtMark(s, T.key, true)
  s.persistentData.putString(raidKey(T.c), R.by)
  const got = String(raids.raiderEvent(new RaidReglages(true, sardaukar ? RAID_SARDAUKAR : RAID_BARBARES, false, null, null)))
  let ev = null
  T.c.getEventManager().getEvents().values().forEach(x => { if (Number(x.getID()) > last) ev = x })
  console.info('dune_tribute: raid on colony ' + T.c.getID() + ' by ' + R.by + ': ' + got)
  if (got != 'SUCCESS' || !ev) {
    tbtMark(s, T.key, false)
    if (got == 'TOO_SMALL' || !tbtMissed(A, false)) tbtSquad(s, A, R.by, online, here)
    return
  }
  tbtLanded(A, T.key, Number(ev.getID()), ladDay(s))
  tbtSay(online, 'tbt.landed', 'gold', [tbtBy(R), T.c.getName(), String(TBT.fight / 1200)])
  // the officers of the throne lead it, near a player who stands in the town
  const at = T.c.getCenter(), near = here.filter(p => String(p.level.dimension) == String(T.c.getDimension().location()) && Math.hypot(p.x - at.getX(), p.z - at.getZ()) < 160)
  if (sardaukar && near.length) sendSardaukar(s, fairPick(near, 'sardaukar'))
}
// no town that can be attacked: the men of before go for a player. It counts for nobody
function tbtSquad(s, A, by, online, here) {
  A.raid = null
  A.next = TBT.rest
  if (!here.length || by != 'corrino') return
  tbtSay(online, 'tbt.squad', 'gold', [])
  sendSardaukar(s, fairPick(here, 'sardaukar'))
}
function tbtOver(s, R) {
  if (!R) return
  tbtMark(s, R.town, false)
  const c = councilByKey(R.town), ev = c ? tbtEvent(c, R.ev) : null
  if (!ev || String(ev.getStatus()) == 'DONE' || String(ev.getStatus()) == 'CANCELED') return
  if (RaidMuet) RaidMuet.rappeler(ev)        // no cry of victory (dune_raids.js)
  ev.setStatus(RaidStatut.DONE)              // MineColonies takes the raiders and their fires away
}
// A lost raid costs goods or a land, never a life: the blow that would kill a citizen leaves them down for a minute, slowed and
// unable to strike back, so a guard who cannot die does not win the fight alone. Only against the men of the tribute: those sent
// in person (sendSardaukar) and the raiders of a town marked by this lot. Any other death stays as it is.
const TBT_DOWN = 1200                 // ticks
const tbtDown = {}                    // { uuid of a citizen: tick when they stand up }
function tbtMan(s, foe) {
  if (foe.tags.contains('dune_decree')) return true
  const type = String(foe.type)
  if (RAID_SARDAUKAR_TYPES.indexOf(type) < 0 && RAID_BARBARES_TYPES.indexOf(type) < 0) return false
  const c = foe.getColony()
  return !!c && tbtPunished(s, c)
}
EntityEvents.beforeHurt('minecolonies:citizen', e => {
  const v = e.entity, s = v.server, foe = e.source.actual
  if (!s || !foe || e.damage < v.health || !tbtOn(s) || !tbtMan(s, foe)) return
  tbtDown[String(v.uuid)] = s.tickCount + TBT_DOWN
  v.potionEffects.add('minecraft:slowness', TBT_DOWN, 2, false, false)
  e.cancel()
})
EntityEvents.beforeHurt(e => {
  const who = e.source.actual
  if (!who || String(who.type) != 'minecolonies:citizen' || !who.server) return
  const until = tbtDown[String(who.uuid)]
  if (until === undefined) return
  if (who.server.tickCount >= until) { delete tbtDown[String(who.uuid)]; return }
  if (tbtOn(who.server) && tbtMan(who.server, e.entity)) e.cancel()
})
// Lost: goods or a land of the map of the war, never the town nor a building
function tbtLost(s, ids, A, R, online, name) {
  online.forEach(p => addRep(p, TBT.lost, 'tribute_late', 'corrino'))
  if (R.by == 'corrino') { tbtSay(online, 'tbt.lost', 'gold', [name]); return }
  const st = warGet(s), house = tbtHouses(s, ids).filter(h => WAR_HOUSES[h])[0]
  const busy = frontLive(st) ? st.front.land : '', lands = house ? warLandsOf(st, house).filter(l => l != busy) : []
  // the last land of a House is left to it
  if (!house || warLandsOf(st, house).length < 2 || !lands.length) { tbtSay(online, 'tbt.lost_none', 'gold', [name]); return }
  const land = warPick(lands, Math.random)   // dune_war_engine.js
  warTake(st, land, R.by)
  st.news.push(['taken', R.by, land, house])
  warPut(s, st)
  tbtSay(online, 'tbt.lost_land', 'gold', [name, tbtBy(R), TR('war.land.' + land)])
}
// The share of the Sardaukar, once the warehouses are on loaded ground: being far away saves nothing
function tbtSack(s, A, online) {
  const c = councilByKey(A.sack)
  if (!c || String(c.getDimension().location()) != FRONT_DIM) { A.sack = ''; return }
  const t = cwTown(c), level = frontLevel(s)
  if (t.stores.some(b => b.getContainers().some(at => !level.isLoaded(at)))) return
  const racks = cwRacks(s, t), held = {}
  let total = 0
  racks.forEach(inv => { for (let i = 0; i < inv.getSlots(); i++) { let x = inv.getStackInSlot(i); if (!x.isEmpty()) held[String(x.id)] = (held[String(x.id)] || 0) + x.getCount() } })
  Object.keys(held).forEach(id => { let n = tbtShare(held[id]); if (n > 0) total += cwTake(racks, id, n) })
  A.sack = ''
  tbtSay(online, 'tbt.sack', 'gold', [String(total), c.getName()])
  console.info('dune_tribute: ' + total + ' goods taken from colony ' + c.getID())
}

// ---------- the title of the House (dune_ladder.js) ----------
function tbtFall(s, ids, A, online) {
  let name = '', fought = false
  const all = ladAll(s)
  Object.keys(all).forEach(h => {
    const H = ladHouse(all, h)
    if (!H.head || ids.indexOf(H.head.id) < 0) return
    A.bar = H.head.id
    A.mission = false
    name = H.head.name
    H.lapse = { id: H.head.id, day: ladDay(s) }
    delete H.head
    delete H.throne
    fought = fought || !!H.fight
    delete H.fight
    const heir = H.posts.heir ? joueurs(s).filter(q => String(q.uuid) == H.posts.heir.id)[0] : null
    if (heir) heir.tell(TR('tbt.heir').color('gold'))
    s.tell(TR('tbt.news_fall', name, TR('house.' + h)).color('gold'))
  })
  if (name) ladSave(s, all)
  // the great battle for this title ends here, with no winner: left to its own clock, it could still give the title away
  if (fought && typeof gbMinute == 'function') gbMinute(s)
  online.forEach(p => { addRep(p, TBT.fall, 'tribute_late', 'corrino'); if (name && getFaction(p)) ladUnwear(s, p, getFaction(p), ladOpen(s, getFaction(p)).H) })
  tbtSay(online, name ? 'tbt.late3_title' : 'tbt.late3', 'gold', name ? [name, String(A.debt)] : [String(A.debt)])
}
const tbtMine = p => tbtLoad(p.server, tributeTeam(p))
// read by dune_ladder.js
const tbtFrozen = p => tbtOn(p.server) && tbtFrozenNow(tbtMine(p))
const tbtRebel = p => tbtOn(p.server) && tbtMine(p).rebel
const tbtPressing = (s, p) => { if (!tbtOn(s)) return false; const A = tbtMine(p); return A.clock >= 0 && (tbtFrozenNow(A) || !!A.raid) }   // dune_counsel.js
const tbtBarred = p => tbtOn(p.server) && tbtMine(p).bar == String(p.uuid)
const tbtThroned = (s, ids) => { const all = ladAll(s); return Object.keys(all).some(h => all[h].throne && ids.indexOf(all[h].throne.id) >= 0) }
function tbtThrone(s, p) {
  if (!tbtRebel(p)) return
  const ids = tributeTeam(p), A = tbtLoad(s, ids), R = A.raid
  tbtCrown(A)
  if (R && !R.soon) tbtOver(s, R)
  tbtKeep(s, ids, A)
  tbtSay(tbtOnline(s, ids), 'tbt.crowned', 'gold', [])
}
// a mission won (dune_ops.js): it makes amends for the one who lost the title
function tbtMission(s, names) {
  if (!tbtOn(s)) return
  names.forEach(n => {
    const p = playerNamed(s, n)
    if (!p || !tbtBarred(p)) return
    const ids = tributeTeam(p), A = tbtLoad(s, ids)
    A.mission = true
    p.tell(TR('tbt.mission').color('green'))
    tbtForgive(s, ids, A)
    tbtKeep(s, ids, A)
  })
}
function tbtForgive(s, ids, A) { if (tbtPardon(A)) tbtSay(tbtOnline(s, ids), 'tbt.pardon', 'green', []) }

// ---------- trade (dune_factions.js) ----------
function tbtSpice(p, seller, price) {
  if (!tbtOn(p.server)) return price
  const A = tbtMine(p)
  return A.clock < 0 ? price : tbtSell(A, seller, price)
}
const tbtShunned = (p, seller) => tbtOn(p.server) && tbtNoTrade(tbtMine(p), seller)

// ---------- the card: what is owed, by when, what comes next ----------
const tbtNear = p => !!basharNear(p) || !!p.level.getEntities().find(en => en.tags.contains('dune_csl') && en.distanceToSqr(p) < TBT_NEAR * TBT_NEAR)
function tbtCard(s, p) {
  if (!tbtOn(s)) return
  const ids = tributeTeam(p), A = tbtLoad(s, ids), T = tbtTown(s, ids), line = (key, color, args) => p.tell(TR.apply(null, [key].concat(args || [])).color(color))
  if (A.clock < 0) { line('imperium.bashar_free', 'gray'); return }
  const price = tbtCost(s, ids, A, T), owed = tbtOwed(A, price), state = tbtState(A), rows = []
  line('tbt.card', 'gold', [TR('tbt.state.' + state)])
  if (!A.rebel && !A.crown) {
    line('tbt.price', 'white', [String(price), String(T ? T.people : 0), String(T ? T.hall : 0)])
    if (A.paid > 0) line('tbt.paid', 'white', [String(A.paid)])
    line('tbt.time', 'yellow', [tbtTime(tbtDue(s) - A.clock), tbtNext(A)])
  }
  if (A.debt > 0) line('tbt.debt', 'yellow', [String(A.debt)])
  if (tbtFrozenNow(A)) line('tbt.effect.late', 'yellow')
  if (A.raid && A.raid.soon) line('tbt.raid_in', 'yellow', [tbtBy(A.raid), tbtTime(A.raid.left)])
  else if (A.raid) line('tbt.raid_now', 'yellow', [tbtBy(A.raid), tbtTime(A.raid.left)])
  if (!A.rebel && A.won > 0) line('tbt.won', 'white', [String(A.won), String(TBT.wins)])
  if (A.rebel && !A.crown) {
    ;['trade', 'town', 'rep', 'raids'].forEach(k => line('tbt.effect.' + k, 'white'))
    line('tbt.way_war', 'aqua', [String(LAD.walls)])
    line('tbt.way_peace', 'aqua', [String(A.debt), String(TBT.friends), String(LAD.friend)])
  }
  if (A.crown) line('tbt.effect.crown', 'white')
  if (A.boon > 0) line('tbt.effect.boon', 'green', [tbtTime(A.boon)])
  if (tbtAmends(A)) line('tbt.bar.' + tbtAmends(A), 'yellow')
  const has = dvCount(p, 'dunemm:spice'), near = tbtNear(p)
  if (A.rebel && !A.crown) {
    rows.push(['csl.go.ladder', 'gold', '/dune_ladder'])
    if (near) rows.push(['tbt.go.peace', 'green', '/dune_tribute peace'])
  } else if (owed > 0 || A.late > 0) {
    if (!near) line('tbt.where', 'gray')
    else if (has >= owed) rows.push(['tbt.go.pay', 'gold', '/dune_tribute', String(owed)])
    else { line('tbt.short', 'gray', [String(owed), String(has)]); if (has > 0) rows.push(['tbt.go.part', 'gold', '/dune_tribute part', String(has)]) }
  }
  rows.push(['csl.back', 'gray', '/dune_counsel'])
  const parts = []
  rows.forEach(r => { if (parts.length) parts.push('  '); parts.push(r.length > 3 ? dvButton(r[0], r[1], r[2], r[3]) : dvButton(r[0], r[1], r[2])) })
  dvTellraw(s, p, parts)
}
// the Bashar: one sentence, then the card (dune_imperium.js)
function tbtBashar(s, p) {
  const state = tbtState(tbtMine(p))
  basharSays(p, TR('tbt.bashar.' + (state == 'rebel' || state == 'crown' ? 'rebel' : state == 'clear' ? 'clear' : 'late')))
  tbtCard(s, p)
}

// ---------- what the buttons do: everything is checked again ----------
function tbtPayAt(s, p, part) {
  if (!p.isAlive()) return
  const ids = tributeTeam(p), A = tbtLoad(s, ids)
  if (A.clock < 0) { p.tell(TR('imperium.bashar_free').color('gray')); return }
  if (!tbtNear(p)) { p.tell(TR('tbt.where').color('gold')); return }
  const price = tbtCost(s, ids, A, tbtTown(s, ids)), owed = tbtOwed(A, price), has = dvCount(p, 'dunemm:spice')
  const onTime = tbtOpen(A) && !A.late && !A.debt
  if (!part && !A.rebel && has < owed) return tbtCard(s, p)
  const r = tbtPay(A, price, has)
  if (r.took > 0) dvTake(p, 'dunemm:spice', r.took)
  if (r.why && r.why != 'part') { p.tell(TR('tbt.no.' + r.why).color('gold')); return }
  tbtPaid(s, p, ids, A, r, onTime)
  tbtKeep(s, ids, A)
  tbtCard(s, p)
}
function tbtPaid(s, p, ids, A, r, onTime) {
  if (r.why == 'part') { p.tell(TR('tbt.part', String(r.took)).color('green')); return }
  if (onTime && getFaction(p) == 'corrino') addRep(p, TRIBUTE_ON_TIME, 'tribute', 'corrino')
  tbtSay(tbtOnline(s, ids), 'tbt.settled', 'green', [String(r.took), tbtTime(tbtDue(s) - A.clock)])
  tbtForgive(s, ids, A)
  musicMoment(p, 'council')
}
// the quest book took its 64 (dune_imperium.js). false: a first delivery, counted as before
function tbtFromBook(s, p) {
  const ids = tributeTeam(p), A = tbtLoad(s, ids)
  if (A.clock < 0) return false
  const onTime = tbtOpen(A) && !A.late && !A.debt, r = tbtBook(A, tbtCost(s, ids, A, tbtTown(s, ids)), TRIBUTE_BOOK)
  if (r.why == 'again') return true
  if (r.back > 0) { p.give(Item.of('dunemm:spice', r.back)); p.tell(TR('tbt.back', String(r.back)).color('gold')) }
  if (r.why == 'part') p.tell(TR('tbt.part_book', String(TRIBUTE_BOOK), String(r.left)).color('gold'))
  if (!r.why) tbtPaid(s, p, ids, A, { took: TRIBUTE_BOOK - r.back, why: '' }, onTime)
  tbtKeep(s, ids, A)
  return true
}
const tbtFriends = (s, p) => Object.keys(REP).filter(k => k != 'corrino' && k != getFaction(p) && getRep(p, k) >= LAD.friend).length
function tbtPeaceAt(s, p) {
  if (!tbtOn(s) || !p.isAlive()) return
  const ids = tributeTeam(p), A = tbtLoad(s, ids), friends = tbtFriends(s, p), why = tbtNoPeace(A, friends, dvCount(p, 'dunemm:spice'))
  if (why == 'rebel') return
  if (!tbtNear(p)) { p.tell(TR('tbt.where').color('gold')); return }
  if (why) { p.tell(TR('tbt.peace_no.' + why, why == 'friends' ? String(friends) : String(A.debt), String(TBT.friends), String(LAD.friend)).color('gold')); return }
  const took = tbtPeace(A)
  if (took > 0) dvTake(p, 'dunemm:spice', took)
  tbtForgive(s, ids, A)
  tbtKeep(s, ids, A)
  tbtOnline(s, ids).forEach(q => { addRep(q, TBT.amends, 'peace', 'corrino'); musicMoment(q, 'council') })
  s.tell(TR('tbt.news_peace', p.username).color('gold'))
  tbtCard(s, p)
}

// ---------- operators: the switch of the lot, and what a trial needs ----------
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const flip = on => c => {
    c.source.server.persistentData.putBoolean(TBT_ON, on)
    c.source.sendSystemMessage(Text.of('tribute_debt: ' + (on ? 'on' : 'off')))
    return 1
  }
  const on = (name, fn) => C.literal(name).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
    const p = A.PLAYER.getResult(c, 'player'), src = c.source
    p.server.scheduleInTicks(1, () => {
      const ids = tributeTeam(p), said = fn(p.server, p, ids)
      console.info('dune_tribute: ' + name + ' ' + p.username + ' ' + (said || JSON.stringify(tbtLoad(p.server, ids))))
    })
    return 1
  }))
  const change = fn => (s, p, ids) => { const x = tbtLoad(s, ids); fn(x, s); tbtKeep(s, ids, x) }
  e.register(C.literal('dune_tribute_debt').requires(src => src.hasPermission(2))
    .then(C.literal('on').executes(flip(true)))
    .then(C.literal('off').executes(flip(false)))
    .then(on('state', () => ''))
    .then(on('card', tbtCard))
    .then(on('late', change((x, s) => { x.clock = tbtDue(s) - 1200; x.age++ })))          // the deadline falls at the next minute
    .then(on('land', change(x => { if (x.raid && x.raid.soon) x.raid.left = 0 })))        // the raid lands at the next minute
    .then(on('end', change(x => { if (x.raid && !x.raid.soon) x.raid.left = 0 })))        // the time of the raid is over
    .then(on('rebel', change(x => tbtRevolt(x))))
    .then(on('next', change(x => { x.next = 0 })))                                        // the next raid of a rebel is told
    .then(on('minute', (s, p, ids) => tbtTurn(s, ids, tbtOnline(s, ids))))
    .then(on('clear', change(x => { Object.assign(x, tbtFresh(), { clock: 0 }) }))))
})
