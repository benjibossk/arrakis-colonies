// Living villages in game (rules: dune_villages_engine.js, design: docs/LIVING_VILLAGES.md).
// Closed by default: /dune_villages on|off (operators). First slice: the sietches, through their naib (dune_sietch.js).
// No tick here: everything happens on a word to the naib, a command or a death.
const VIL_KEY = 'dune_villages'
const VIL_FOE = { naib: 1, naib_yield: 1, sietch_champ: 1 }   // the duels of dune_duel.js which take a sietch
const vilFights = {}                         // uuid of the claimant -> key of the village; true only while their duel lives
const VIL_OWN = 'vil_rules'                  // what an operator changed (/dune_villages rule)
let vilRuled = false                         // the changed numbers are read once, also after a reload of the scripts
function vilOn(s) {
  if (!vilRuled) { vilRuled = true; vilRules(s.persistentData.getString(VIL_OWN)) }
  return String(s.persistentData.getString('vil_on')) == '1'
}
const vilLoad = s => vilRead(longLoad(s.persistentData, VIL_KEY))
const vilSave = (s, st) => longSave(s.persistentData, VIL_KEY, JSON.stringify(st))
const vilDay = s => Math.floor(Number(s.overworld().time) / 24000) + 1
const vilEra = s => (typeof eraLoad == 'function' ? eraLoad(s).era : 1)   // dune_eras.js
const vilThing = id => Text.translate(String(Item.of(id).getDescriptionId()))
const vilNo = (p, why, a, b) => { p.tell(TR('vil.' + why, a, b).color('gray')); return false }
const vilFighting = k => Object.keys(vilFights).some(id => vilFights[id] == k && !!duels[id] && !!VIL_FOE[duels[id].key])
const vilSuit = p => ['head', 'chest', 'legs', 'feet'].some(slot => isStillsuit(p, slot))   // dune_survival.js

const vilNpc = p => p.level.getEntities().find(en => en.tags.contains('dune_npc_fremen_naib') && en.distanceToSqr(p) < 64) || null
// the village of this naib, written down at the first word. A naib placed by hand has a place of their own
function vilOf(st, p, npc) {
  const dim = String(p.level.dimension), known = vilNear(st, dim, npc.x, npc.z, VIL.near)
  if (known) return known
  let at = null
  try { at = mprPlaceAt(p.level, npc.x, npc.y, npc.z) } catch (err) { console.warn('[dune] the place of a village was not read: ' + err) }   // dune_missionaria.js
  return vilAdd(st, at ? at.k : 'naib:' + dim.split(':')[1] + ',' + Math.floor(npc.x) + ',' + Math.floor(npc.z), dim, npc.x, npc.y, npc.z)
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
function vilLedBy(st, team, k) {
  const now = Object.keys(vilFights).filter(id => team.indexOf(id) >= 0 && vilFights[id] != k && vilFighting(vilFights[id]))
  return vilLed(st, team, k) + now.length
}
function vilWho(s, p, st, v) {
  const team = planTeam(p)
  return { id: String(p.uuid), team: team, era: vilEra(s), guest: sietchGuest(p), day: vilDay(s), busy: vilFighting(v.k), suit: vilSuit(p), led: vilLedBy(st, team, v.k) }
}

// The person who stands there keeps the services of the sietch: the tag never changes, the name and the clothes do.
// Every sietch is placed with the same naib, Stilgar, who belongs to Tabr: elsewhere the naib has a name of their own.
// While the naib fights, and after their death, the keeper of the sietch answers. Repaired at each word.
const VIL_LOOK = { keeper: 'dune:pnj/sandwatcher', naib: 'dune:fremen/knight', usual: 'dune:pnj/fremennaib' }
function vilFace(v) {
  if (!v || VIL.held[vilKind(v)]) return 'usual'
  return vilFighting(v.k) || (v.chief && !v.lives) ? 'keeper' : 'naib'
}
const vilFaceName = (v, face) => (face == 'keeper' ? TO('vil.keeper') : face == 'naib' ? TO('vil.naib_of', vilNaib(v)) : { translate: 'entity.dune.npc_fremen_naib' })
function vilDress(s, npc, v) {
  const face = vilFace(v), name = JSON.stringify(Object.assign(vilFaceName(v, face), { insertion: VIL_LOOK[face] }))
  s.runCommandSilent(`data merge entity ${npc.uuid} {CustomName:'${name}'}`)
}
const vilAt = (p, npc) => vilNear(vilLoad(p.server), String(p.level.dimension), npc.x, npc.z, VIL.near)
// dune_sietch.js, dune_lisan.js: the name before the words of the naib, or null for the usual one. near: this naib, when known
function vilSpeaker(p, who, near) {
  if (who != 'fremen_naib' || !vilOn(p.server)) return null
  const npc = near || vilNpc(p), v = npc ? vilAt(p, npc) : null, face = vilFace(v)
  return face == 'usual' ? null : face == 'keeper' ? TR('vil.keeper') : TR('vil.naib_of', vilNaib(v))
}
// dune_sietch.js: before the first word of the naib, so that the village has its name, and at the end of the talk
function vilGreet(p) {
  const npc = vilNpc(p)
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
  if (!sietchGuest(p)) return vilNo(p, 'side')
  const v = h.v, id = String(p.uuid), team = planTeam(p), day = vilDay(s), era = vilEra(s), total = vilTeam(v, team), tier = vilTier(total)
  vilSave(s, h.st)
  p.tell(TR('vil.card', vilSietch(v), v.chief && !v.lives ? v.name : vilNaib(v)).color('gold'))
  if (v.chief && v.lives) p.tell(TR('vil.sworn_to', v.name).color('yellow'))
  p.tell(TR('vil.stand', vilOwn(v, id), total, TR('vil.tier.' + tier)).color('white'))
  if (tier > 0) p.tell(TR('vil.rumour.' + vilRumour(v, day)).color('gray'))
  const need = vilNeed(v, day)
  if (vilGave(v, id, day)) p.tell(TR('vil.gave').color('gray'))
  else {
    p.tell(TR('vil.need', need[1], vilThing(need[0])).color('aqua'))
    dvTellraw(s, p, ['  ', dvButton('vil.give_button', 'green', '/dune_village give')])
  }
  const who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight')
  if (v.chief && team.indexOf(v.chief) >= 0) {
    p.tell(TR('vil.duty').color('gray'))
    if (v.s != day) dvTellraw(s, p, ['  ', dvButton('vil.share_button', 'gold', '/dune_village share')])
    if (v.chief == id) dvTellraw(s, p, ['  ', dvButton('vil.leave_button', 'dark_gray', '/dune_village leave')])
    return
  }
  if (['place', 'era'].indexOf(why) >= 0) return
  if (total < VIL.team || vilOwn(v, id) < VIL.own) { p.tell(TR('vil.goal', VIL.own, VIL.team).color('gray')); return }
  if (['many', 'safe', 'week', 'rest'].indexOf(why) >= 0) return vilSayNo(p, v, why, who)
  p.tell(TR(v.chief ? 'vil.rules_champ' : era >= 2 ? 'vil.rules_yield' : 'vil.rules').color('red'))
  p.tell(TR('vil.price', VIL.lose, VIL.rest).color('gray'))
  dvTellraw(s, p, ['  ', dvButton(v.chief ? 'vil.retake_button' : 'vil.claim_button', 'red', '/dune_village claim')])
  if (era >= 2 && !v.chief) dvTellraw(s, p, ['  ', dvButton('vil.oath_button', 'gold', '/dune_village oath', VIL.oath)])
}
function vilDeliver(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (!sietchGuest(p)) return vilNo(p, 'side')
  const id = String(p.uuid), day = vilDay(s), need = vilNeed(h.v, day)
  if (vilGave(h.v, id, day)) return vilNo(p, 'gave')
  const have = dvCount(p, need[0])
  if (have < need[1]) return vilNo(p, 'short', have, need[1])
  dvTake(p, need[0], need[1])
  vilGive(h.v, id, day)
  vilSave(s, h.st)
  p.tell(TR('vil.thanks', vilOwn(h.v, id), vilTeam(h.v, planTeam(p))).color('green'))
}
function vilSayNo(p, v, why, who) {
  const left = vilLeft(v, who, why)
  if (left) return vilNo(p, 'no.' + why, left)
  if (why == 'many') return vilNo(p, 'no.many', VIL.led)
  if (why == 'own') return vilNo(p, 'no.own', VIL.own, vilOwn(v, String(p.uuid)))
  if (why == 'team') return vilNo(p, 'no.team', vilTeam(v, planTeam(p)))
  if (why == 'held') return vilNo(p, 'no.held', v.name)
  return vilNo(p, why == 'side' ? 'side' : 'no.' + why)
}
// over: the chief who is challenged, if any
function vilCrown(s, p, k, lives, how, over) {
  const st = vilLoad(s), v = vilGet(st, k)
  if (!v || (v.chief && v.chief != over)) return
  const old = v.chief ? v.name : vilNaib(v), gone = v.chief, there = joueurs(s).find(q => String(q.uuid) == gone)
  const due = vilWin(v, String(p.uuid), String(p.username), lives, vilDay(s), over)
  if (gone && !there) vilTell(st, gone, String(p.username), k)
  vilSave(s, st)   // first, so that a crash never pays twice
  if (there) vilWarn(there, String(p.username), v)
  p.tell(TR('vil.won.' + how, old, vilSietch(v)).color('gold'))
  p.tell(TR('vil.duty').color('gray'))
  if (due) {
    p.give(Item.of('dune:literjon', VIL.prize.water))
    addRep(p, VIL.prize.rep, 'village', 'fremen')
  }
  joueurs(s).forEach(q => q.tell(TR('vil.news', String(p.username), vilSietch(v)).color('gold')))
}
// the chief who lost the sietch: they keep their name and what they were given
const vilWarn = (p, by, v) => p.tell(TR('vil.taken', by, vilSietch(v), VIL.safe).color('yellow'))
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
  p.tell(TR('vil.lost', cost, VIL.rest).color('gray'))
}
function vilClaim(s, p) {
  const h = vilHere(p)
  if (!h) return
  const v = h.v, id = String(p.uuid), k = v.k, era = vilEra(s), who = vilWho(s, p, h.st, v), why = vilRefuse(v, who, 'fight')
  if (why) return vilSayNo(p, v, why, who)
  const key = vilDuel(v, era), old = vilNaib(v), name = vilSietch(v), over = v.chief
  const how = over ? 'champ' : key == 'naib_yield' ? 'yield' : 'death'
  if (!duelStart(s, p, key, (server, winner) => vilCrown(server, winner, k, how != 'death', how, over))) return
  vilTry(v, id, vilDay(s))
  vilSave(s, h.st)
  vilFights[id] = k
  duels[id].end = (q, end) => {
    delete vilFights[id]
    if (end != 'won') vilBeaten(s, q, k)
    s.scheduleInTicks(1, () => vilRedress(s, q, k))   // after the crown
  }
  vilDress(s, h.npc, v)
  const dim = String(p.level.dimension)
  joueurs(s).forEach(q => {
    if (String(q.level.dimension) == dim && Math.hypot(q.x - v.x, q.z - v.z) < VIL.near) q.tell((over ? TR('vil.witness_champ', String(p.username), name) : TR('vil.witness', String(p.username), old, name)).color('gold'))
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
  const why = vilShare(h.v, planTeam(p), vilDay(s))
  if (why) return vilNo(p, why)
  vilSave(s, h.st)
  p.give(Item.of('dunemm:spice', VIL.share.spice))
  p.give(Item.of('dune:literjon', VIL.share.water))
  p.tell(TR('vil.share', VIL.share.spice, VIL.share.water).color('green'))
}
function vilStepDown(s, p, sure) {
  const h = vilHere(p)
  if (!h) return
  if (h.v.chief != String(p.uuid)) return vilNo(p, 'not_chief')
  if (!sure) {
    p.tell(TR('vil.leave_ask').color('yellow'))
    dvTellraw(s, p, ['  ', dvButton('vil.leave_button', 'red', '/dune_village leave yes')])
    return
  }
  vilLeave(h.v)
  vilSave(s, h.st)
  vilDress(s, h.npc, h.v)
  p.tell(TR('vil.left', vilNaib(h.v)).color('gold'))
}

// an enemy killed near a village that knows somebody
EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const id = String(e.entity.type)
  if (!HARKONNEN.includes(id) && !SARDAUKAR.includes(id) && !BRIGANDS.includes(id)) return
  const s = p.server
  if (!vilOn(s) || !sietchGuest(p)) return
  const st = vilLoad(s), v = vilNear(st, String(p.level.dimension), e.entity.x, e.entity.z, VIL.guard)
  if (!v || !vilKill(v, String(p.uuid), vilDay(s))) return
  vilSave(s, st)
  p.setStatusMessage(TR('vil.defended', vilSietch(v), vilOwn(v, String(p.uuid))).color('green'))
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
    .then(C.literal('oath').executes(later(vilOath)))
    .then(C.literal('share').executes(later(vilTakeShare)))
    .then(C.literal('leave').executes(later((s, p) => vilStepDown(s, p, false)))
      .then(C.literal('yes').executes(later((s, p) => vilStepDown(s, p, true))))))
  const gate = value => c => {
    const s = c.source.server
    s.persistentData.putString('vil_on', value)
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
    .then(C.literal('state').executes(later((s, p) => {
      const list = vilLoad(s).list
      p.tell(TR('vil.state', list.length, list.filter(v => v.chief).length).color('gold'))
      list.slice(0, 20).forEach(v => p.tell(Text.of(`${vilSietch(v)} ${v.k} ${v.x} ${v.y} ${v.z} ${v.name || '-'}`).color('gray')))
    })))
    .then(C.literal('free').executes(mend(v => {
      if (v.chief) vilLeave(v)
      delete v.took
      delete v.tried
      Object.keys(v.folk).forEach(id => { delete v.folk[id].t })
    })))
    .then(C.literal('set').then(C.argument('points', A.INTEGER.create(e)).executes(c => {
      const n = A.INTEGER.getResult(c, 'points')
      return mend((v, id) => { vilMan(v, id).p = Math.max(0, Math.min(100, n)) })(c)
    }))))
})
