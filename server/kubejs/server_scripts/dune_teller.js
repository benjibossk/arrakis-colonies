// The storyteller in the game (rules and numbers: dune_teller_engine.js). A lot of dune_lots_engine.js.
// They sit in the tavern of every colony and beside the naib of a sietch (kept there by dune_counsel.js, like the counsellor).
// The tale changes two things only: the chance of a camp (dune_camps.js) and the raids planned by MineColonies (dune_raids.js).
//   /dune_teller on, off, state, next, loss   op: the last two turn the page, or act as after a heavy loss
const TLR_TAG = 'dune_tlr'
const TLR_WHO = 'entity.dune.npc_teller'
const TLR_LOOK = ['sand_watcher', 'dune:pnj/sandwatcher']
const TLR_ROUND = 20       // seconds between two rounds
const tlrMem = { raw: null, st: null, siege: {} }

function tlrLoad(s) {
  const raw = String(s.persistentData.getString('dune_teller'))
  if (raw !== tlrMem.raw) { tlrMem.raw = raw; tlrMem.st = tlrRead(raw) }
  return tlrMem.st
}
function tlrSave(s, st) {
  tlrMem.raw = JSON.stringify(st)
  tlrMem.st = st
  s.persistentData.putString('dune_teller', tlrMem.raw)
}
const tlrOn = s => tlrLoad(s).open
const tlrTeam = id => planParty(id) || String(id)   // dune_plans.js
const tlrName = tale => TR('tlr.tale.' + tale).color(TLR_TALES[tale].color)
const tlrMine = (s, team) => joueurs(s).filter(p => tlrTeam(p.uuid) == team)
const tlrTell = (s, team, text) => tlrMine(s, team).forEach(p => p.tell(text))
function tlrBeatTold(s, team, t) {
  playNote(s, 'teller|' + t.tale + '|' + (t.breath ? 'heavy_loss' : t.beat))
  if (t.breath || TLR_TALES[t.tale].told) tlrTell(s, team, TR(t.breath ? 'tlr.loss' : 'tlr.beat.' + t.beat).color(t.beat == 'peak' ? 'red' : 'aqua'))
}

// ---------- asked by the other parts ----------
const tlrMost = s => (tlrOn(s) ? TLR_MOST : 1)
const tlrCamp = (s, p) => (tlrOn(s) ? tlrFactor(tlrOf(tlrLoad(s), tlrTeam(p.uuid))) : 1)
// Every second, for each colony: its planned raid follows the tale of the team of its owner, when somebody of it is there
function tlrColony(s, colony, raids) {
  if (!tlrOn(s)) return
  const st = tlrLoad(s), team = tlrTeam(colony.getPermissions().getOwner()), t = tlrOf(st, team)
  if (!t || !tlrMine(s, team).length) return
  const id = String(colony.getDimension().location()) + colony.getID(), siege = raids.isRaided()
  if (tlrMem.siege[id] && !siege && raids.getLostCitizen() >= TLR.lost) tlrHurt(s, team)
  tlrMem.siege[id] = siege
  const act = tlrRaid(t, raids.willRaidTonight(), raids.getNightsSinceLastRaid())
  if (act == 'hold') raids.setRaidNextNight(null)
  if (act != 'send' || !raidGuards(colony)) return // dune_raids.js: the raid of the tale waits for a first guard
  t.raid = false
  tlrSave(s, st)
  playNote(s, 'teller|' + t.tale + '|raid_' + (raids.canRaid() ? 'sent' : 'refused'))
  if (raids.canRaid()) raids.setRaidNextNight(new RaidReglages(false, RAID_BARBARES, false, null, null))   // dune_raids.js then names the House
}
function tlrHurt(s, team) {
  const st = tlrLoad(s), t = tlrOf(st, team)
  if (!t) return
  if (tlrLoss(t)) tlrBeatTold(s, team, t)
  tlrSave(s, st)
}
// a battle of the front is lost (dune_front.js): once for each team that fought
function tlrLostFight(s, ids) {
  if (!tlrOn(s)) return
  const teams = []
  ids.forEach(id => { let team = tlrTeam(id); if (teams.indexOf(team) < 0) teams.push(team) })
  teams.forEach(team => tlrHurt(s, team))
}
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = p.server
  if (!s || !tlrOn(s)) return
  const st = tlrLoad(s), team = tlrTeam(p.uuid), t = tlrOf(st, team)
  if (!t) return
  const heavy = tlrDeath(t, tlrMine(s, team).length)
  tlrSave(s, st)
  if (heavy) tlrHurt(s, team)
})
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % (TLR_ROUND * 20) != 113 || !tlrOn(s)) return
  const st = tlrLoad(s), there = {}
  joueurs(s).forEach(p => { if (!p.isSpectator()) there[tlrTeam(p.uuid)] = true })
  let any = false
  Object.keys(there).forEach(team => {
    let t = tlrOf(st, team)
    if (!t) return
    any = true
    if (tlrPlay(t, TLR_ROUND, Math.random)) tlrBeatTold(s, team, t)
  })
  if (any) tlrSave(s, st)
})

// ---------- the person ----------
// the places of the storyteller, put with those of the counsellor (dune_counsel.js)
function tlrPlaces(s) {
  if (!tlrOn(s)) return []
  const out = [], seen = {}
  const add = (id, dim, x, y, z) => {
    if (seen[id] || !joueurs(s).some(p => String(p.level.dimension) == dim && Math.hypot(p.x - x, p.z - z) < CSL_NEAR)) return
    seen[id] = true
    out.push({ id: 'tlr_' + id, dim: dim, x: x, y: y, z: z, tag: TLR_TAG, look: TLR_LOOK, who: TLR_WHO })
  }
  councilAll().forEach(c => {
    let mid = c.getCenter(), dim = String(c.getDimension().location())
    if (!joueurs(s).some(p => String(p.level.dimension) == dim && Math.hypot(p.x - mid.getX(), p.z - mid.getZ()) < 250)) return
    let inn = councilFacts(c).buildings.filter(b => b.type == 'tavern' && b.level > 0)[0]
    if (inn) add('c' + c.getID() + dim.replace(/[^a-z0-9]/g, '_'), dim, inn.x, inn.y, inn.z)
  })
  joueurs(s).forEach(p => {
    errAround(p.level, p.x, p.y, p.z, CSL_NEAR).forEach(en => {
      if (!en.tags.contains('dune_npc_fremen_naib')) return
      let x = Math.floor(en.x), z = Math.floor(en.z)
      add('s' + x + '_' + z, String(p.level.dimension), x, Math.floor(en.y), z)
    })
  })
  return out
}
const tlrNear = p => {
  let found = false
  errAround(p.level, p.x, p.y, p.z, TLR.near).forEach(en => { if (en.tags.contains(TLR_TAG)) found = true })
  return found
}
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !e.target.tags.contains(TLR_TAG)) return
  const name = String(p.username)
  s.scheduleInTicks(1, () => { let q = playerNamed(s, name); if (q) tlrCard(s, q) })
  e.cancel()
})

// ---------- the window ----------
const tlrNo = (p, why, a) => { p.tell(TR('tlr.no.' + why, a).color('yellow')); return false }
function tlrCard(s, p) {
  const st = tlrLoad(s)
  if (!st.open) { tlrNo(p, 'closed'); return }
  const team = tlrTeam(p.uuid), t = tlrOf(st, team), near = tlrNear(p)
  p.tell(TR('tlr.title').color('gold'))
  p.tell(TR('tlr.how').color('gray'))
  p.tell(t ? TR('tlr.now', tlrName(t.tale)) : TR('tlr.none'))
  if (t && t.breath) p.tell(TR('tlr.loss').color('aqua'))
  else if (t && TLR_TALES[t.tale].told) p.tell(TR('tlr.beat.' + t.beat).color('aqua'))
  Object.keys(TLR_TALES).forEach(k => {
    p.tell(TR('tlr.line', tlrName(k), TR('tlr.about.' + k)).color('white'))
    if (near && tlrRefuse(st, team, k) == '') dvTellraw(s, p, ['  ', dvButton('tlr.b.ask', TLR_TALES[k].color, '/dune_teller ask ' + k)])
  })
  if (!near) tlrNo(p, 'far')
  else if (t && t.played < TLR.wait * 60) tlrNo(p, 'wait', tlrWait(t))
  else if (t) dvTellraw(s, p, ['  ', dvButton('tlr.b.none', 'gray', '/dune_teller ask none')])
}
function tlrChoose(s, p, tale) {
  const st = tlrLoad(s), team = tlrTeam(p.uuid), why = tlrRefuse(st, team, tale)
  if (why == 'closed') return tlrNo(p, 'closed')
  if (!tlrNear(p)) return tlrNo(p, 'far')
  if (why == 'wait') return tlrNo(p, 'wait', tlrWait(tlrOf(st, team)))
  if (why) return tlrNo(p, 'same')
  const t = tlrAsk(st, team, tale, Math.random)
  tlrSave(s, st)
  playNote(s, 'teller|asked|' + tale)
  tlrTell(s, team, (t ? TR('tlr.asked', p.username, tlrName(tale)) : TR('tlr.ended', p.username)).color('gold'))
  if (t) tlrBeatTold(s, team, t)
  return true
}

// ---------- the commands, run by the buttons ----------
function tlrSwitch(s, p, open) {
  const st = tlrLoad(s)
  st.open = open
  tlrSave(s, st)
  if (!open) Object.keys(cslMem.folk).forEach(id => {
    if (id.indexOf('tlr_') != 0) return
    if (cslMem.folk[id]) cslMem.folk[id].discard()
    delete cslMem.folk[id]
  })
  p.tell(TR(open ? 'tlr.on' : 'tlr.off'))
}
ServerEvents.commandRegistry(e => {
  const C = e.commands, op = src => src.hasPermission(2)
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => { fn(p.server, p) })
    return 1
  }
  const gate = open => c => {
    tlrSwitch(c.source.server, { tell: t => c.source.sendSystemMessage(t) }, open)
    return 1
  }
  const ask = C.literal('ask')
  Object.keys(TLR_TALES).concat(['none']).forEach(k => { ask.then(C.literal(k).executes(later((s, p) => tlrChoose(s, p, k)))) })
  e.register(C.literal('dune_teller').executes(later(tlrCard)).then(ask)
    .then(C.literal('on').requires(op).executes(gate(true))).then(C.literal('off').requires(op).executes(gate(false)))
    .then(C.literal('state').requires(op).executes(c => {
      c.source.sendSystemMessage(Text.of(JSON.stringify(tlrLoad(c.source.server))))
      return 1
    }))
    .then(C.literal('next').requires(op).executes(later((s, p) => {
      let st = tlrLoad(s), team = tlrTeam(p.uuid), t = tlrOf(st, team)
      if (!t) return
      tlrPlay(t, t.left, Math.random)
      tlrSave(s, st)
      tlrBeatTold(s, team, t)
    })))
    .then(C.literal('loss').requires(op).executes(later((s, p) => tlrHurt(s, tlrTeam(p.uuid))))))
})
