// Living villages in game (rules: dune_villages_engine.js, design: docs/LIVING_VILLAGES.md).
// Open: an operator may close them (/dune_villages off). The sietches go through their naib (dune_sietch.js), the other
// Houses through the people of dune_villages_people.js; what changes between Houses is in dune_villages_houses.js.
// No tick here: everything happens on a word to the naib, a command or a death.
const VIL_KEY = 'dune_villages'
const VIL_FOE = { naib: 1, naib_yield: 1, sietch_champ: 1, overseer: 1, overseer_yield: 1, overseer_champ: 1, patent_trial: 1 }   // the duels of dune_duel.js which take a village
const vilFights = {}                         // uuid of the claimant -> key of the village; true only while their duel lives
const VIL_OWN = 'vil_rules'                  // what an operator changed (/dune_villages rule)
let vilRuled = false                         // the changed numbers are read once, also after a reload of the scripts
function vilOn(s) {
  if (!vilRuled) { vilRuled = true; vilRules(s.persistentData.getString(VIL_OWN)) }
  return String(s.persistentData.getString('vil_on')) != '0'
}
const vilLoad = s => vilRead(longLoad(s.persistentData, VIL_KEY))
function vilSave(s, st) {
  longSave(s.persistentData, VIL_KEY, JSON.stringify(st))
  vilRanks(s, st)
}
// who leads a real town is an officer of its colony. A colony that fails must not stop a village
function vilRanks(s, st) {
  try { townRank(s, st) } catch (err) { console.error('[dune] the rank in a town was not given: ' + err) }   // dune_villages_town.js
  try { vcoRanks(s, st) } catch (err) { console.error('[dune] the rank in a village was not given: ' + err) }   // dune_villages_colonies.js
}
const vilDay = s => Math.floor(Number(s.overworld().time) / 24000) + 1
const vilEra = s => (typeof eraLoad == 'function' ? eraLoad(s).era : 1)   // dune_eras.js
const vilThing = id => Text.translate(String(Item.of(id).getDescriptionId()))
const vilSay = (v, key, a, b, c, d) => TR('vil.' + vilWord(v, key), a, b, c, d)
const vilNo = (p, why, a, b) => { p.tell(TR('vil.' + why, a, b).color('gray')); return false }
const vilFighting = k => Object.keys(vilFights).some(id => vilFights[id] == k && !!duels[id] && !!VIL_FOE[duels[id].key])
const vilSuit = p => ['head', 'chest', 'legs', 'feet'].some(slot => isStillsuit(p, slot))   // dune_survival.js

const vilNaibNpc = p => p.level.getEntities().find(en => en.tags.contains('dune_npc_fremen_naib') && en.distanceToSqr(p) < 64) || null
const vilNpcHouse = en => Object.keys(VIL_HOUSES).find(h => en.tags.contains(VIL_HOUSES[h].npc) == true) || ''
// the closest person who speaks for a village
function vilNpc(p) {
  let best = null, far = 64
  p.level.getEntities().forEach(en => {
    const d = en.distanceToSqr(p)
    if (d < far && vilNpcHouse(en) != '') { best = en; far = d }
  })
  return best
}
const vilGuest = (p, v) => (vilLaw(v).foes ? vilLaw(v).foes.indexOf(getFaction(p)) < 0 : sietchGuest(p))
// the village of this naib, written down at the first word. A naib placed by hand has a place of their own
function vilOf(st, p, npc) {
  const dim = String(p.level.dimension), house = vilNpcHouse(npc) || 'fremen', known = vilNear(st, dim, npc.x, npc.z, VIL.near, house)
  if (known) return known
  let at = null
  try { at = house == 'fremen' ? mprPlaceAt(p.level, npc.x, npc.y, npc.z) : vilPlaceAt(p.level, npc.x, npc.y, npc.z, house) } catch (err) { console.warn('[dune] the place of a village was not read: ' + err) }   // dune_missionaria.js
  return vilAdd(st, at ? at.k : VIL_HOUSES[house].hand + ':' + dim.split(':')[1] + ',' + Math.floor(npc.x) + ',' + Math.floor(npc.z), dim, npc.x, npc.y, npc.z)
}
// { st, v, npc } of the village the player stands in, or null with the reason told
function vilHere(p) {
  if (!vilOn(p.server)) return vilNo(p, 'off') || null
  const npc = vilNpc(p)
  if (!npc) return vilNo(p, 'far') || null
  const st = vilLoad(p.server), v = vilOf(st, p, npc)
  return v ? { st: st, v: v, npc: npc } : vilNo(p, 'full') || null
}
// the villages of the team, and those one of them is fighting for right now
function vilLedBy(s, st, team, k) {
  const now = Object.keys(vilFights).filter(id => team.indexOf(id) >= 0 && vilFights[id] != k && vilFighting(vilFights[id]))
  return vilLed(st, team, k, vilEra(s)) + now.length
}
function vilWho(s, p, st, v) {
  const team = planTeam(p)
  return { id: String(p.uuid), team: team, era: vilEra(s), guest: vilGuest(p, v), day: vilDay(s), busy: vilFighting(v.k), suit: vilHouse(v) == 'fremen' && vilSuit(p),
    // a region master may lead one more (dune_ladder.js)
    led: vilLedBy(s, st, team, v.k) - ladMore(p) }
}

// The person who stands there keeps the services of the sietch: the tag never changes, the name and the clothes do.
// Every sietch is placed with the same naib, Stilgar, who belongs to Tabr: elsewhere the naib has a name of their own.
// While the naib fights, and after their death, the keeper of the sietch answers. Repaired at each word.
const VIL_LOOK = { keeper: 'dune:pnj/sandwatcher', naib: 'dune:fremen/knight', usual: 'dune:pnj/fremennaib' }
function vilFace(v) {
  if (!v || VIL.held[vilKind(v)]) return 'usual'
  return vilFighting(v.k) || (v.chief && !v.lives) ? 'keeper' : 'naib'
}
const vilFaceName = (v, face) => (face == 'keeper' ? TO('vil.' + vilWord(v, 'keeper')) : face == 'naib' ? TO('vil.' + vilWord(v, 'naib_of'), vilNaib(v)) : { translate: 'entity.dune.npc_fremen_naib' })
function vilDress(s, npc, v) {
  const face = vilFace(v), name = JSON.stringify(Object.assign(vilFaceName(v, face), { insertion: ((v && vilLaw(v).look) || VIL_LOOK)[face] }))
  s.runCommandSilent(`data merge entity ${npc.uuid} {CustomName:'${name}'}`)
}
const vilAt = (p, npc) => vilNear(vilLoad(p.server), String(p.level.dimension), npc.x, npc.z, VIL.near, 'fremen')
// dune_sietch.js, dune_lisan.js: the name before the words of the naib, or null for the usual one. near: this naib, when known
function vilSpeaker(p, who, near) {
  if (who != 'fremen_naib' || !vilOn(p.server)) return null
  const npc = near || vilNaibNpc(p), v = npc ? vilAt(p, npc) : null, face = vilFace(v)
  return face == 'usual' ? null : face == 'keeper' ? TR('vil.keeper') : TR('vil.naib_of', vilNaib(v))
}
// dune_sietch.js: before the first word of the naib, so that the village has its name, and at the end of the talk
function vilGreet(p) {
  const npc = vilNaibNpc(p)
  if (!npc) return
  if (!vilOn(p.server)) {   // closed again: the usual naib is back
    let now = npc.customName ? String(npc.customName.style.insertion) : ''
    if (now == VIL_LOOK.keeper || now == VIL_LOOK.naib) vilDress(p.server, npc, null)
    return
  }
  const st = vilLoad(p.server), had = st.list.length, v = vilOf(st, p, npc)
  if (st.list.length != had) vilSave(p.server, st)
  vilDress(p.server, npc, v)
}
function vilTalk(p) {
  if (vilOn(p.server) && sietchGuest(p)) dvTellraw(p.server, p, [dvButton('vil.button', 'gold', '/dune_village')])
}

function vilCard(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (!vilGuest(p, h.v)) return vilNo(p, vilWord(h.v, 'side'))
  const v = h.v, id = String(p.uuid), team = planTeam(p), day = vilDay(s), era = vilEra(s), total = vilTeam(v, team), tier = vilTier(total)
  vilSave(s, h.st)
  p.tell(vilSay(v, 'card', vilSietch(v), v.chief && !v.lives ? v.name : vilNaib(v)).color('gold'))
  const who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight'), mine = !!v.chief && team.indexOf(v.chief) >= 0
  const calm = vilHouse(v) == 'atreides' || (vilHouse(v) == 'harkonnen' && !v.chief) || !!vilLaw(v).shares   // an affair to settle first, or a price to pay
  const ready = !mine && !vilCase(v, id) && total >= VIL.team && vilOwn(v, id) >= VIL.own && ['place', 'era', 'many', 'safe', 'week', 'rest'].indexOf(why) < 0
  // what is at stake comes first, where the window never scrolls it away. Never in red: a red line is a warning for
  // dune_ui, which takes it out of the window and leaves it to the journal
  if (ready) {
    p.tell(vilSay(v, calm ? 'rules' : v.chief ? 'rules_champ' : era >= 2 && vilHouse(v) == 'fremen' ? 'rules_yield' : 'rules').color('yellow'))
    p.tell((vilLaw(v).shares ? vilSay(v, 'price', smgPrice(v)) : calm ? vilSay(v, 'price', VIL.lose, VIL.rest) : TR('vil.price', VIL.lose, VIL.rest)).color('gray'))
  }
  if (vilSize(v)) p.tell(TR('vil.size.' + vilSize(v)).color('gray'))
  if (v.chief && v.lives) p.tell(vilSay(v, 'sworn_to', v.name).color('yellow'))
  p.tell(TR('vil.stand', vilOwn(v, id), total, TR('vil.tier.' + tier)).color('white'))
  if (tier > 0) p.tell(vruWord(s, p, h.st, v, day).color('gray'))   // dune_villages_rumours.js
  if (v.rw && day >= v.rw.d && day - v.rw.d <= VRD.words) p.tell(TR('vil.raid.word', v.rw.by).color('green'))   // dune_villages_raids.js
  const need = vilNeed(v, day), shut = vilRaided(v, vrdTime(s))
  if (shut) p.tell(TR('vil.raid.shut').color('yellow'))
  else if (vilGave(v, id, day)) p.tell(TR('vil.gave').color('gray'))
  else {
    p.tell(vilSay(v, 'need', need[1], vilThing(need[0])).color('aqua'))
    p.tell(TR('vil.parcel', need[1] * VIL.bulk, vilSietch(v), VIL.crate, VIL.give).color('gray'))
    dvTellraw(s, p, ['  ', dvButton('vil.give_button', 'green', '/dune_village give')])
  }
  vfrCard(s, p, v)   // dune_villages_friends.js
  vesCard(s, p, v, h.st)   // dune_villages_escort.js
  if (typeof lvbVillage == 'function') lvbVillage(s, p, h)   // dune_banners.js
  if (typeof rlyVillage == 'function') rlyVillage(s, p, h)   // dune_rally.js
  if (mine) {
    p.tell(vilSay(v, 'duty').color('gray'))
    if (v.chief == id && (townHouse(v) || vcoIs(s, v))) p.tell(TR('vil.town.officer').color('aqua'))
    if (!vilAwake(v, era)) p.tell(TR('vil.no.era').color('gray'))
    else if (v.s != day && !shut) dvTellraw(s, p, ['  ', dvButton('vil.share_button', 'gold', '/dune_village share')])
    if (typeof spcVillage == 'function') spcVillage(s, p, v)   // dune_townspec.js
    if (v.chief == id) dvTellraw(s, p, ['  ', dvButton('vil.' + vilWord(v, 'leave_button'), 'dark_gray', '/dune_village leave')])
    return
  }
  if (vilLaw(v).never) p.tell(vilSay(v, 'never').color('gray'))
  else if (why == 'era' && vilLaw(v).sleeps) p.tell(TR('vil.no.era').color('gray'))
  if (['place', 'era'].indexOf(why) >= 0) return
  const q = vilCase(v, id)
  if (q) return vilCaseCard(s, p, h, q)   // dune_villages_people.js
  if (total < VIL.team || vilOwn(v, id) < VIL.own) { p.tell(TR('vil.goal', VIL.own, VIL.team).color('gray')); return }
  if (['many', 'safe', 'week', 'rest'].indexOf(why) >= 0) return vilSayNo(p, v, why, who)
  dvTellraw(s, p, ['  ', dvButton('vil.' + vilWord(v, v.chief && !calm ? 'retake_button' : 'claim_button'), calm ? 'gold' : 'red', '/dune_village claim')])
  if (era >= 2 && !v.chief && vilHouse(v) == 'fremen') dvTellraw(s, p, ['  ', dvButton('vil.oath_button', 'gold', '/dune_village oath', VIL.oath)])
}
function vilDeliver(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (!vilGuest(p, h.v)) return vilNo(p, vilWord(h.v, 'side'))
  if (vilRaided(h.v, vrdTime(s))) return vilNo(p, 'raid.shut')
  const id = String(p.uuid), day = vilDay(s), need = vilNeed(h.v, day)
  if (vilGave(h.v, id, day)) return vilNo(p, 'gave')
  if (clParcel(p.mainHandItem)) return vilParcel(s, p, h, need)
  const have = dvCount(p, need[0])
  if (have < need[1]) return vilNo(p, 'short', have, need[1])
  dvTake(p, need[0], need[1], 'villages')
  vilGive(h.v, id, day)
  vilSave(s, h.st)
  p.tell(vilSay(h.v, 'thanks', vilOwn(h.v, id), vilTeam(h.v, planTeam(p))).color('green'))
  sisLesson(p, h.v)
}
// the need of the day in the hand as a Create parcel (dune_createlife.js), twice the goods, more points. It is the gift
// of the day like the other: one or the other. A parcel which is refused stays in the hand
function vilParcel(s, p, h, need) {
  const v = h.v, id = String(p.uuid), n = need[1] * VIL.bulk, box = clParcel(p.mainHandItem), wants = {}
  wants[need[0]] = n
  if (box.address != clAddress(vilSietch(v))) return vilSayTo(p, 'cl.no.address', vilSietch(v))
  if (Object.keys(box.goods).length == 1 && box.goods[need[0]] < n) return vilNo(p, 'short', box.goods[need[0]], n)
  if (!clParcelTake(p, vilSietch(v), wants)) return vilSayTo(p, 'cl.no.goods')
  vilGive(v, id, vilDay(s), VIL.crate)
  vilSave(s, h.st)
  p.tell(vilSay(v, 'thanks', vilOwn(v, id), vilTeam(v, planTeam(p))).color('green'))
  sisLesson(p, v)
}
const vilSayTo = (p, key, a) => { p.tell(TR(key, a).color('gray')); return false }
function vilSayNo(p, v, why, who) {
  const left = vilLeft(v, who, why)
  if (left) return vilNo(p, vilWord(v, 'no.' + why), left)   // a wrong name is not a lost challenge
  if (why == 'many') return vilNo(p, 'no.many', VIL.led + ladMore(p))
  if (why == 'own') return vilNo(p, 'no.own', VIL.own, vilOwn(v, String(p.uuid)))
  if (why == 'team') return vilNo(p, 'no.team', vilTeam(v, planTeam(p)))
  if (why == 'held') return vilNo(p, vilWord(v, 'no.held'), v.name)
  return vilNo(p, why == 'side' ? vilWord(v, 'side') : 'no.' + why)
}
// over: the chief who is challenged, if any
function vilCrown(s, p, k, lives, how, over) {
  const st = vilLoad(s), v = vilGet(st, k)
  if (!v || (v.chief && v.chief != over)) return
  const old = v.chief ? v.name : vilNaib(v), gone = v.chief, there = joueurs(s).find(q => String(q.uuid) == gone)
  const due = vilWin(v, String(p.uuid), String(p.username), lives, vilDay(s), over)
  if (gone && !there) vilTell(st, gone, String(p.username), k)
  vilSave(s, st)   // first, so that a crash never pays twice
  playNote(s, 'village|chief|' + vilHouse(v))   // dune_playlog.js
  if (there) vilWarn(there, String(p.username), v)
  p.tell(vilSay(v, 'won.' + how, old, vilSietch(v)).color('gold'))
  p.tell(vilSay(v, 'duty').color('gray'))
  if (due) {
    let gift = vilLaw(v).prize || ['dune:literjon', VIL.prize.water]
    p.give(Item.of(gift[0], gift[1]))
    ledItem(p, gift[0], gift[1], 'villages')
    addRep(p, VIL.prize.rep, 'village', vilLaw(v).rep)
  }
  joueurs(s).forEach(q => q.tell(vilSay(v, 'news', String(p.username), vilSietch(v)).color('gold')))
}
// the chief who lost the sietch: they keep their name and what they were given
const vilWarn = (p, by, v) => p.tell(vilSay(v, 'taken', by, vilSietch(v), VIL.safe).color('yellow'))
PlayerEvents.loggedIn(e => {
  const s = e.server, p = e.player
  if (!vilOn(s)) return
  const st = vilLoad(s), told = vilTold(st, String(p.uuid))
  if (!told.length) return
  vilSave(s, st)
  told.forEach(m => { let v = vilGet(st, m.k); if (v) vilWarn(p, m.by, v) })
})
// npc is asked again: a duel lasts, and the sietch may have been unloaded
function vilRedress(s, p, k) {
  const npc = vilNpc(p)
  if (npc) vilDress(s, npc, vilGet(vilLoad(s), k))
}
function vilBeaten(s, p, k) {
  const st = vilLoad(s), v = vilGet(st, k)
  if (!v) return
  const cost = vilLose(v, String(p.uuid))
  vilSave(s, st)
  playNote(s, 'village|duel_lost|' + vilHouse(v))
  p.tell(TR('vil.lost', cost, VIL.rest).color('gray'))
}
// the clear floor of a seat, where its people can watch. Elsewhere, no ring: the duel begins where the claimant stands
function vilRing(p, v) {
  const mark = vilSeat(v) ? p.level.getEntities().find(en => en.tags.contains('seat_duel') == true && Math.hypot(en.x - v.x, en.z - v.z) < VIL.near && Math.abs(en.y - v.y) < 12) : null
  return mark ? { x: mark.x, y: mark.y, z: mark.z } : undefined
}
function vilClaim(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (vilHouse(h.v) == 'atreides') return atrClaim(s, p, h)   // dune_villages_people.js
  if (vilHouse(h.v) == 'harkonnen' && !h.v.chief) return hakClaim(s, p, h)   // dune_villages_harkonnen.js
  if (vilLaw(h.v).shares) return smgClaim(s, p, h)   // dune_villages_others.js
  if (vilLaw(h.v).words == 'corrino' || vilHouse(h.v) == 'corrino') return patClaim(s, p, h)
  const key = vilDuel(h.v, vilEra(s))
  vilFight(s, p, h, key, h.v.chief ? 'champ' : key == 'naib_yield' ? 'yield' : 'death')
}
// key: the duel of dune_duel.js; how: the end which the village will tell
function vilFight(s, p, h, key, how) {
  const v = h.v, id = String(p.uuid), k = v.k, who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight')
  if (why) return vilSayNo(p, v, why, who)
  const old = vilNaib(v), name = vilSietch(v), over = v.chief, ring = vilRing(p, v)
  if (!duelStart(s, p, key, (server, winner) => vilCrown(server, winner, k, how != 'death', how, over), ring)) return
  if (ring) duels[id].last = [ring.x, ring.y, ring.z]   // the duel brings the claimant there at its first look
  vilTry(v, id, vilDay(s))
  vilSave(s, h.st)
  vilFights[id] = k
  duels[id].told = true   // the village says itself what a defeat costs
  duels[id].end = (q, end) => {
    delete vilFights[id]
    if (end != 'won') vilBeaten(s, q, k)
    s.scheduleInTicks(1, () => vilRedress(s, q, k))   // after the crown
  }
  vilDress(s, h.npc, v)
  const dim = String(p.level.dimension)
  joueurs(s).forEach(q => {
    if (String(q.level.dimension) == dim && Math.hypot(q.x - v.x, q.z - v.z) < VIL.near) q.tell((over ? vilSay(v, 'witness_champ', String(p.username), name) : vilSay(v, 'witness', String(p.username), old, name)).color('gold'))
  })
}
function vilOath(s, p) {
  const h = vilHere(p)
  if (!h) return
  const who = vilWho(s, p, h.st, h.v), why = vilRefuse(h.v, who, 'oath')
  if (why) return vilSayNo(p, h.v, why, who)
  vilSave(s, h.st)
  vilCrown(s, p, h.v.k, true, 'oath')
  musicMoment(p, 'victory')
}
function vilTakeShare(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (vilRaided(h.v, vrdTime(s))) return vilNo(p, 'raid.shut')
  const why = vilShare(h.v, planTeam(p), vilDay(s))
  if (why) return vilNo(p, vilWord(h.v, why))
  if (!vilAwake(h.v, vilEra(s))) return vilNo(p, 'no.era')
  vilSave(s, h.st)
  const goods = vilLaw(h.v).share
  if (goods) {
    let big = Math.max(1, vilSize(h.v))   // a town gives twice the share of a village, a capital three times
    goods.forEach(g => { p.give(Item.of(g[0], g[1] * big)); ledItem(p, g[0], g[1] * big, 'villages') })
    p.tell(vilSay(h.v, 'share', goods[0][1] * big, vilThing(goods[0][0]), goods[1][1] * big, vilThing(goods[1][0])).color('green'))
    return
  }
  p.give(Item.of('dunemm:spice', VIL.share.spice))
  p.give(Item.of('dune:literjon', VIL.share.water))
  p.tell(TR('vil.share', VIL.share.spice, VIL.share.water).color('green'))
}
function vilStepDown(s, p, sure) {
  const h = vilHere(p)
  if (!h) return
  if (h.v.chief != String(p.uuid)) return vilNo(p, vilWord(h.v, 'not_chief'))
  if (!sure) {
    p.tell(vilSay(h.v, 'leave_ask').color('yellow'))
    dvTellraw(s, p, ['  ', dvButton('vil.' + vilWord(h.v, 'leave_button'), 'red', '/dune_village leave yes')])
    return
  }
  vilLeave(h.v)
  vilSave(s, h.st)
  playNote(s, 'village|stepped_down|' + vilHouse(h.v))
  vilDress(s, h.npc, h.v)
  p.tell(vilSay(h.v, 'left', vilNaib(h.v)).color('gold'))
}

// an enemy killed near a village that knows somebody
EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const id = String(e.entity.type)
  if (!HARKONNEN.includes(id) && !SARDAUKAR.includes(id) && !BRIGANDS.includes(id)) return
  const s = p.server
  if (!vilOn(s)) return
  const st = vilLoad(s), v = vilNear(st, String(p.level.dimension), e.entity.x, e.entity.z, VIL.guard)
  if (!v || !vilGuest(p, v) || (vilLaw(v).prey == 'brigands' && !BRIGANDS.includes(id)) || !vilKill(v, String(p.uuid), vilDay(s))) return
  vilSave(s, st)
  p.setStatusMessage(vilSay(v, 'defended', vilSietch(v), vilOwn(v, String(p.uuid))).color('green'))
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  e.register(C.literal('dune_village').executes(later(vilCard))
    .then(C.literal('give').executes(later(vilDeliver)))
    .then(C.literal('claim').executes(later(vilClaim)))
    .then(C.literal('bed').executes(later(vfrBed)))   // dune_villages_friends.js
    .then(C.literal('guide').executes(later(vfrAsk)))
    .then(C.literal('escort').executes(later(vesAsk)))   // dune_villages_escort.js
    .then(C.literal('sell').executes(later(hakSell)))   // dune_villages_harkonnen.js
    .then(C.literal('oath').executes(later(vilOath)))
    .then(C.literal('name').then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      const n = Number(A.INTEGER.getResult(c, 'n'))
      return later((s, p) => vilAnswer(s, p, n))(c)   // dune_villages_people.js
    })))
    .then(C.literal('share').executes(later(vilTakeShare)))
    .then(C.literal('leave').executes(later((s, p) => vilStepDown(s, p, false)))
      .then(C.literal('yes').executes(later((s, p) => vilStepDown(s, p, true))))))
  const gate = value => c => {
    const s = c.source.server
    s.persistentData.putString('vil_on', value)
    vilRanks(s, vilLoad(s))
    s.tell(TR(value == '1' ? 'vil.on' : 'vil.off').color('gold'))
    return 1
  }
  // for a test: the standing of the operator in this village, and a village without chief nor failed trial
  const mend = fn => later((s, p) => {
    const h = vilHere(p)
    if (!h) return
    fn(h.v, String(p.uuid))
    vilSave(s, h.st)
    vilDress(s, h.npc, h.v)
    vilCard(s, p)
  })
  // rule: the numbers; rule <name> <n>: another value, kept in the save
  const rule = C.literal('rule').executes(c => {
    vilOn(c.source.server)
    c.source.server.tell(Text.of(Object.keys(VIL_RULES).map(k => k + ' ' + VIL[k]).join(', ')).color('gray'))
    return 1
  })
  Object.keys(VIL_RULES).forEach(name => rule.then(C.literal(name).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
    const s = c.source.server, now = vilRules(s.persistentData.getString(VIL_OWN))
    now[name] = Number(A.INTEGER.getResult(c, 'n'))
    s.persistentData.putString(VIL_OWN, JSON.stringify(vilRules(JSON.stringify(now))))
    s.tell(Text.of(name + ' ' + VIL[name]).color('gold'))
    return 1
  }))))
  e.register(C.literal('dune_villages').requires(src => src.hasPermission(2))
    .then(C.literal('on').executes(gate('1'))).then(C.literal('off').executes(gate('0'))).then(rule)
    .then(C.literal('town').executes(later(townFound)))   // dune_villages_town.js
    .then(C.literal('raid').executes(later(vrdNow)))   // dune_villages_raids.js
    .then(C.literal('state').executes(later((s, p) => {
      const list = vilLoad(s).list
      p.tell(TR('vil.state', list.length, list.filter(v => v.chief).length).color('gold'))
      list.slice(0, 20).forEach(v => p.tell(Text.of(`${vilSietch(v)} ${v.k} ${v.x} ${v.y} ${v.z} ${v.name || '-'}`).color('gray')))
    })))
    .then(C.literal('free').executes(mend(v => {
      if (v.chief) vilLeave(v)
      delete v.took
      delete v.tried
      Object.keys(v.folk).forEach(id => { delete v.folk[id].t; delete v.folk[id].q })
    })))
    .then(C.literal('set').then(C.argument('points', A.INTEGER.create(e)).executes(c => {
      const n = A.INTEGER.getResult(c, 'points')
      return mend((v, id) => { vilMan(v, id).p = Math.max(0, Math.min(100, n)) })(c)
    }))))
})
