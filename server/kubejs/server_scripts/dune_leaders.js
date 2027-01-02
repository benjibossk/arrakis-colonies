// The leaders of the Houses in the game: what they announce, the answers of the players, the commands.
// The rules are in dune_leaders_engine.js (tested by tools/test_leaders.js): docs/LIVING_STORY.md, section 5.
// Their state is st.lead inside the war state. They never touch a base, a colony or anything a player owns.

const LEAD_REACH = 24 // blocks from the wreck of an expedition

const leadName = h => TR('lead.name.' + h).color(WAR_TONES[h])
const leadThing = item => Text.translate(String(Item.of(item).getDescriptionId()))
const leadPriced = (s, h) => !!h && leadEmbargo(warGet(s), h) // caravan prices, dune_houses.js

// What the rules need to know of the game, before a war day (beside frontInputs)
function leadInputs(s, st) {
  st.leadSites = deepSites(s).filter(e => e.s == 'live').map(e => ({ n: e.n, x: e.x + Math.floor(DEEP_KINDS[e.k].w / 2), z: e.z + Math.floor(DEEP_KINDS[e.k].l / 2) }))
  // no offensive is aimed at the House a teammate of the attackers serves
  const friends = {}, api = FactionTeams.api(), oaths = s.persistentData.getCompound('dune_oaths')
  if (api.isManagerLoaded()) joueurs(s).forEach(p => {
    let mine = getFaction(p), team = api.getManager().getTeamForPlayerID(p.uuid)
    if (!mine || !team.isPresent()) return
    team.get().getMembers().forEach(id => {
      let other = String(oaths.getString(String(id)))
      if (other == '' || other == mine) return
      if (!friends[mine]) friends[mine] = []
      if (friends[mine].indexOf(other) < 0) friends[mine].push(other)
    })
  })
  st.leadFriends = friends
  if (typeof eraLoad == 'function') { let era = eraLoad(s); st.leadEra = era.cycle * 100 + era.era } // one marriage an era
}

// The plain facts of a line of the chronicle: [day, what, House, target, extra]
function leadFact(st, n) {
  const what = n[1], h = n[2], target = n[3], extra = n[4]
  const house = k => warHouse(k)
  if (what == 'plan.offensive') return TR('lead.plan.offensive', house(h), TR('war.land.' + extra), house(target))
  if (what == 'plan.factory' || what == 'begins.factory') {
    // no st: a line read again in the chronicle of the ages
    let e = !st || !st.lead ? null : st.lead.plans.concat(st.lead.effects).filter(x => x.kind == 'factory' && x.h == h)[0]
    return e ? TR('lead.' + what, house(h), e.need, leadThing(e.item), Math.floor(e.need * e.unit)) : TR('lead.plan.over', house(h))
  }
  if (what == 'plan.assassination') return TR('lead.plan.assassination.' + extra, house(target)) // a rumour too
  if (what == 'plan.truce' || what == 'begins.truce' || what == 'plan.marriage' || what == 'begins.marriage' || what == 'stopped.marriage') return extra ? TR('lead.' + what, house(target), house(extra)) : TR('lead.' + what, house(h), house(target))
  if (what == 'plan.expedition') return TR('lead.plan.expedition', house(h), extra.split(' ')[0], extra.split(' ')[1])
  if (what == 'plan.betrayal') return TR('lead.plan.betrayal', house(target)) // a rumour: it does not say who
  if (what.indexOf('front.') == 0 && what.split('.').length == 3) { // the other aims of a front, dune_sixfronts.js
    let way = what.split('.')
    return TR('sf_log_' + way[2], house(h), TR('sf_aim_' + way[1]), TR('war.land.' + extra))
  }
  if (what == 'front.won' || what == 'front.lost') return TR('lead.' + what, house(h), TR('war.land.' + extra), house(target))
  if (what == 'end.truce' || what == 'end.marriage') return TR('lead.' + what, house(h), house(target))
  return TR('lead.' + what, house(h), target ? house(target) : '')
}

// The buttons that answer a line, for a player of House `mine`
function leadAnswer(st, mine) {
  const row = []
  if (leadOrder(st, mine)) row.push(dvButton('lead.button.give', 'green', '/dune_leaders give'), ' ')
  if (leadEmbargoBy(st, mine)) row.push(dvButton('lead.button.gift', 'gold', '/dune_leaders gift'), ' ')
  if (leadMessage(st, mine)) row.push(dvButton('lead.button.carry', 'aqua', '/dune_leaders carry'), ' ')
  if (leadThreat(st, mine)) row.push(dvButton('lead.button.watch', 'red', '/dune_leaders watch'), ' ')
  if (leadToEscort(st, mine)) row.push(dvButton('lead.button.escort', 'green', '/dune_leaders escort'), ' ')
  if (leadToSpoil(st, mine)) row.push(dvButton('lead.button.sabotage', 'red', '/dune_leaders sabotage'), ' ')
  const prey = leadPrey(st, mine)
  if (prey) row.push(dvButton('lead.button.guard', 'green', '/dune_leaders guard'), ' ')
  if (prey && prey.way == 'poison') row.push(dvButton('lead.button.snooper', 'aqua', '/dune_leaders snooper'), ' ')
  return row
}

const leadSecret = what => what == 'plan.betrayal' || what == 'plan.assassination'

// After the news of the war day: what the leaders announced or did
function leadDawn(s, st) {
  if (!leadOn(st) || !st.lead.news.length) return
  st.lead.news.forEach(n => {
    let what = n[1], h = n[2]
    if (what.indexOf('front.') == 0) return // the front says it itself
    // the word of the leader; never before a betrayal or a murder, it would give the author away
    let word = what.indexOf('plan.') == 0 && !leadSecret(what) ? what.slice(5) : what == 'done.betrayal' || what == 'done.assassination' ? what.slice(5) : ''
    if (word) s.tell(TR('lead.quote', leadName(h), TR('lead.say.' + h + '.' + word)))
    s.tell(leadFact(st, n).color('gray'))
    if (word && what.indexOf('plan.') == 0) joueurs(s).forEach(p => {
      let mine = getFaction(p), voice = mine ? leadVoice(st, h, mine) : ''
      if (voice) p.tell(TR('lead.quote', leadName(h), TR('lead.say.' + h + '.' + voice)))
    })
  })
  joueurs(s).forEach(p => {
    let mine = getFaction(p), row = mine ? leadAnswer(st, mine) : []
    if (row.length) dvTellraw(s, p, row)
  })
}

// The lines of everything announced or running. author: a Mentat also reads who prepares a betrayal or a murder
function leadAhead(p, st, author) {
  const L = st.lead
  L.plans.forEach(x => {
    let line = [st.day, 'plan.' + x.kind, x.h, x.target || '', '']
    if (x.kind == 'offensive') { line[3] = st.own[x.land]; line[4] = x.land }
    if (x.kind == 'assassination') line[4] = x.way
    if (leadPact(x)) { line[3] = x.a == x.h ? x.b : x.a; line[4] = x.h == x.a || x.h == x.b ? '' : x.b }
    if (x.kind == 'expedition') line[4] = x.x + ' ' + x.z
    p.tell(leadFact(st, line).color('gray'))
    if (author && leadSecret('plan.' + x.kind)) p.tell(TR('lead.mentat.author', warHouse(x.h)).color('dark_red'))
  })
  L.effects.forEach(x => {
    let left = x.until - st.day
    if (x.kind == 'factory') p.tell(TR('lead.now.factory', warHouse(x.h), x.got, x.need, leadThing(x.item), left).color('gray'))
    if (x.kind == 'embargo') p.tell(TR('lead.now.embargo', warHouse(x.h), warHouse(x.target), left).color('gray'))
    if (x.kind == 'hurt') p.tell(TR('lead.now.hurt', leadName(x.h), left).color('gray'))
    if (leadPact(x)) p.tell(TR('lead.now.' + x.kind, warHouse(x.a), warHouse(x.b), left).color('gray'))
  })
  return L.plans.length + L.effects.length
}
function leadMentat(p, st) {
  if (!leadOn(st) || (!st.lead.plans.length && !st.lead.effects.length)) return
  p.tell(TR('lead.mentat.title').color('dark_red'))
  leadAhead(p, st, true)
}

// ---------- the commands ----------
function leadList(s, p) {
  const st = warGet(s), mine = getFaction(p)
  if (st.leadOff) { p.tell(TR('lead.off').color('gray')); return }
  if (!st.lead) { p.tell(TR('lead.wait').color('gray')); return }
  p.tell(TR('lead.title').color('gold'))
  WAR_KEYS.forEach(h => {
    let t = st.lead.temper[h]
    p.tell(TR('lead.line', leadName(h), warHouse(h), Math.round(t.bold * 10), Math.round(t.greedy * 10), Math.round(t.loyal * 10), Math.round(t.patient * 10)).color('gray'))
    if (mine && mine != h) {
      let v = st.lead.favour[h][mine] || 0
      if (v != 0) p.tell(TR(v > 0 ? 'lead.favour.good' : 'lead.favour.bad', Math.abs(v)).color(v > 0 ? 'green' : 'red'))
    }
  })
  p.tell(TR('lead.ahead').color('gold'))
  if (!leadAhead(p, st, false)) p.tell(TR('lead.nothing').color('gray'))
  dvTellraw(s, p, (mine ? leadAnswer(st, mine) : []).concat([dvButton('lead.button.chronicle', 'yellow', '/dune_leaders chronicle')]))
}

function leadHistory(s, p) {
  const st = warGet(s)
  if (!st.lead || !st.lead.chronicle.length) { p.tell(TR('lead.nothing').color('gray')); return }
  p.tell(TR('lead.chronicle').color('gold'))
  st.lead.chronicle.slice(-12).forEach(n => {
    // an order or an embargo of the past: no figure left to show
    if (n[1] == 'plan.factory' || n[1] == 'begins.factory') p.tell(TR('lead.past', n[0], TR('lead.plan.over', warHouse(n[2]))).color('gray'))
    else p.tell(TR('lead.past', n[0], leadFact(st, n)).color('gray'))
  })
}

function leadHandIn(s, p) {
  const mine = getFaction(p), st = warGet(s), e = mine ? leadOrder(st, mine) : null
  if (!e) { p.tell(TR('lead.no_order').color('gray')); return }
  const item = e.item, have = dvCount(p, item)
  if (have <= 0) { p.tell(TR('lead.short', e.need - e.got, leadThing(item)).color('red')); return }
  const r = leadGive(st, mine, have)
  warPut(s, st)
  dvTake(p, item, r.take, 'leaders')
  if (r.pay > 0) { p.give(Item.of('dune:solari', r.pay)); ledNote(p, 'leaders', r.pay) }
  p.tell(TR('lead.given', r.take, leadThing(item), r.pay, e.got, e.need).color('green'))
  if (r.full) addRep(p, 3, 'lead_order', mine)
}

function leadOffer(s, p) {
  const mine = getFaction(p), st = warGet(s), e = mine ? leadEmbargoBy(st, mine) : null
  if (!e) { p.tell(TR('lead.no_embargo').color('gray')); return }
  if (dvCount(p, 'dunemm:spice') < LEAD_GIFT) { p.tell(TR('lead.gift.short', LEAD_GIFT).color('red')); return }
  const from = leadGift(st, mine)
  warPut(s, st)
  dvTake(p, 'dunemm:spice', LEAD_GIFT)
  addRep(p, 2, 'lead_gift', from)
  s.tell(TR('lead.gift.done', String(p.username), warHouse(from), warHouse(mine)).color('gold'))
}

function leadTake(s, p) {
  const mine = getFaction(p), st = warGet(s)
  if (!mine || !leadMessage(st, mine)) { p.tell(TR('lead.no_message').color('gray')); return }
  if (dvCount(p, 'minecraft:paper') < LEAD_PAPER) { p.tell(TR('lead.carry.paper').color('red')); return }
  const other = leadCarry(st, mine)
  warPut(s, st)
  dvTake(p, 'minecraft:paper', LEAD_PAPER)
  addRep(p, 2, 'lead_carry', other)
  s.tell(TR('lead.carry.done', String(p.username), warHouse(other), LEAD_TRUCE_DAYS + LEAD_CARRY_DAYS).color('aqua'))
}

function leadInform(s, p) {
  const mine = getFaction(p), st = warGet(s)
  if (!mine || !leadThreat(st, mine)) { p.tell(TR('lead.no_threat').color('gray')); return }
  if (dvCount(p, 'dune:solari') < LEAD_INFORMER) { p.tell(TR('lead.watch.poor', LEAD_INFORMER).color('red')); return }
  const author = leadWatch(st, mine)
  warPut(s, st)
  dvTake(p, 'dune:solari', LEAD_INFORMER, 'leaders')
  s.tell(TR('lead.stopped.betrayal', warHouse(author), warHouse(mine)).color('gold'))
}

// ---------- marriage and murder ----------
// A muster order of the House or of mercenaries: the squad leaves with it. false: the player has none
function leadSquad(p, mine) {
  const kind = outpostKind(p, mine) // dune_outpost.js
  if (!kind) { p.tell(TR('lead.need_squad').color('red')); return false }
  dvTake(p, 'dune:muster_' + kind, 1)
  return true
}
function leadConvey(s, p) {
  const mine = getFaction(p), st = warGet(s)
  if (!mine || !leadToEscort(st, mine)) { p.tell(TR('lead.no_marriage').color('gray')); return }
  if (!leadSquad(p, mine)) return
  const other = leadEscort(st, mine)
  warPut(s, st)
  addRep(p, 2, 'lead_escort', other)
  s.tell(TR('lead.escort.done', String(p.username), LEAD_WED_DAYS + LEAD_ESCORT_DAYS).color('aqua'))
}
function leadRuin(s, p) {
  const mine = getFaction(p), st = warGet(s)
  if (!mine || !leadToSpoil(st, mine)) { p.tell(TR('lead.no_marriage').color('gray')); return }
  if (dvCount(p, 'dune:solari') < LEAD_SABOTAGE) { p.tell(TR('lead.watch.poor', LEAD_SABOTAGE).color('red')); return }
  const both = leadSpoil(st, mine)
  warPut(s, st)
  dvTake(p, 'dune:solari', LEAD_SABOTAGE, 'leaders')
  both.forEach(h => { addRep(p, -3, 'lead_sabotage', h) })
  s.tell(TR('lead.stopped.marriage', warHouse(both[0]), warHouse(both[1])).color('gold'))
  p.tell(TR('lead.sabotage.known').color('red'))
}
// dune_banquet.js: a player of one of the two Houses paid for a banquet
function leadBanquet(s, p) {
  const mine = getFaction(p), st = warGet(s)
  if (!mine || !leadToFeast(st, mine)) return
  const other = leadFeast(st, mine)
  warPut(s, st)
  s.tell(TR('lead.feast.done', String(p.username), warHouse(mine), warHouse(other)).color('gold'))
}
function leadProtect(s, p, how) {
  const mine = getFaction(p), st = warGet(s), prey = mine ? leadPrey(st, mine) : null
  if (!prey || (how == 'snooper' && prey.way != 'poison')) { p.tell(TR('lead.no_assassin').color('gray')); return }
  if (how == 'guard' && !leadSquad(p, mine)) return
  if (how == 'snooper') {
    if (!dvCount(p, 'dune:snooper')) { p.tell(TR('lead.need_snooper').color('red')); return }
    dvTake(p, 'dune:snooper', 1)
  }
  const author = leadShield(st, mine, how)
  warPut(s, st)
  addRep(p, 3, 'lead_guard', mine)
  s.tell((how == 'guard' ? TR('lead.stopped.guard', warHouse(mine)) : TR('lead.stopped.assassination', warHouse(author), warHouse(mine))).color('gold'))
}

// An expedition: the first player to stand on the wreck settles it
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 20 || s.players.size() == 0) return
  if (String(s.persistentData.getString('dune_war')).indexOf('"kind":"expedition"') < 0) return
  const st = warGet(s)
  if (!leadOn(st)) return
  st.lead.plans.filter(x => x.kind == 'expedition').forEach(x => {
    let found = null
    joueurs(s).forEach(p => {
      if (!found && !p.isSpectator() && getFaction(p) && String(p.level.dimension) == 'dune:arrakis' && Math.hypot(p.x - x.x, p.z - x.z) <= LEAD_REACH) found = p
    })
    if (!found) return
    let mine = getFaction(found), how = leadReach(st, x.id, mine)
    if (!how) return
    warPut(s, st)
    found.give(Item.of('dune:solari', LEAD_FIND))
    ledNote(found, 'leaders', LEAD_FIND)
    addRep(found, 3, 'lead_expedition', mine)
    s.tell(TR('lead.found.' + how, String(found.username), warHouse(mine), warHouse(x.h)).color('gold'))
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  // operators: switch the leaders off or on, ask one for a plan, draw new ones
  const op = (name, run) => C.literal(name).requires(src => src.hasPermission(2)).executes(c => {
    const s = c.source.server, st = warGet(s)
    run(s, st)
    warPut(s, st)
    s.scheduleInTicks(1, () => s.players.forEach(p => p.tell(TR('lead.' + name).color('gray'))))
    return 1
  })
  let plan = C.literal('plan').requires(src => src.hasPermission(2))
  WAR_KEYS.forEach(h => {
    let house = C.literal(h)
    Object.keys(LEAD_PLANS).forEach(kind => {
      house = house.then(C.literal(kind).executes(c => {
        const s = c.source.server
        s.scheduleInTicks(1, () => {
          const st = warGet(s)
          leadInputs(s, st)
          frontInputs(s, st)
          if (!leadForce(st, h, kind, warSeeded(warNewSeed()))) { s.tell(TR('lead.refused').color('red')); return }
          warPut(s, st)
          leadDawn(s, Object.assign({}, st, { lead: Object.assign({}, st.lead, { news: st.lead.news.slice(-1) }) }))
        })
        return 1
      }))
    })
    plan = plan.then(house)
  })
  e.register(C.literal('dune_leaders').executes(later(leadList))
    .then(C.literal('chronicle').executes(later(leadHistory)))
    .then(C.literal('give').executes(later(leadHandIn)))
    .then(C.literal('gift').executes(later(leadOffer)))
    .then(C.literal('carry').executes(later(leadTake)))
    .then(C.literal('watch').executes(later(leadInform)))
    .then(C.literal('escort').executes(later(leadConvey)))
    .then(C.literal('sabotage').executes(later(leadRuin)))
    .then(C.literal('guard').executes(later((s, p) => leadProtect(s, p, 'guard'))))
    .then(C.literal('snooper').executes(later((s, p) => leadProtect(s, p, 'snooper'))))
    .then(op('on', (s, st) => leadSwitch(st, true)))
    .then(op('off', (s, st) => leadSwitch(st, false)))
    .then(op('reset', (s, st) => { delete st.lead }))
    .then(plan))
})
