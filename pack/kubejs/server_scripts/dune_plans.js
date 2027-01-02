// Rare plans in the game: the window, the search of a place, the purchase, the copies. Rules in dune_plans_engine.js.
// Nothing runs between two commands: a search is one delayed look at the player.
const PLAN_DIG = { ticks: 160, reach: 5 }   // eight seconds without leaving the place nor being hurt
const planDigs = {}                          // uuid -> { x, y, z, hp, dim }: a search under way, lost by a restart

function plansLoad(s) {
  try { return plansRepair(JSON.parse(String(s.persistentData.getString('dune_plans')) || '{}')) } catch (err) {
    console.error('[dune] the archive of plans could not be read: ' + err)
    return plansNew()
  }
}
function plansSave(s, st) { s.persistentData.putString('dune_plans', JSON.stringify(st)) }
const routesDay = s => Math.floor(Number(s.overworld().time) / 24000) + 1
// Trade, orders and champions open with the voyages: their buttons are hidden before, their commands say no
function routesOpen(p) {
  if (dvTravelOpen(p)) return true   // dune_voyages.js
  p.tell(TR('voyage.locked', DV_VOUCH).color('red'))
  return false
}
// By stacks: with a full bag the rest falls on the ground, and a pile of more than 99 is lost when the chunk is saved
// On the death screen the bag is about to be thrown away: the pay is written down and given with the new body
function routesPay(p, n, src) {
  if (!p.isAlive()) {
    let due = routesDue(p.server)
    due[String(p.uuid)] = (due[String(p.uuid)] || 0) + n
    p.server.persistentData.putString('dune_pay_due', JSON.stringify(due))
    if (src !== null) ledAway(p.server, String(p.uuid), src, n)
    return
  }
  for (let left = n; left > 0; left -= 64) p.give(Item.of('dune:solari', Math.min(64, left)))
  if (src !== null) ledNote(p, src, n)
}
function routesDue(s) {
  try { return JSON.parse(String(s.persistentData.getString('dune_pay_due')) || '{}') } catch (err) { console.error('[dune] the pay due could not be read: ' + err); return {} }
}
PlayerEvents.respawned(e => {
  let due = routesDue(e.server), id = String(e.player.uuid), n = due[id]
  if (!n) return
  delete due[id]
  e.server.persistentData.putString('dune_pay_due', JSON.stringify(due))
  routesPay(e.player, n, null)
  if (e.player.isAlive()) ledPaid(e.player, n, 'pay.due')
})
const planItem = plan => 'dune:schematic_' + plan
const planName = plan => Text.translate('item.dune.schematic_' + plan)

// uuids of the team of a player, always with the player
function planTeam(p) {
  const list = [String(p.uuid)]
  try {
    if (FactionTeams.api().isManagerLoaded()) {   // dune_factions.js
      let team = FactionTeams.api().getManager().getTeamForPlayerID(p.uuid)
      if (team.isPresent()) team.get().getMembers().forEach(id => { if (list.indexOf(String(id)) < 0) list.push(String(id)) })
    }
  } catch (err) { console.warn('[dune] team of ' + p.username + ' not read: ' + err) }
  return list
}
// The FTB team of a uuid, online or not: a party, or the player alone. null when nobody can say
function planParty(id) {
  try {
    if (!FactionTeams.api().isManagerLoaded()) return null
    let team = FactionTeams.api().getManager().getTeamForPlayerID(TeamUUID.fromString(String(id)))   // dune_team.js
    return team.isPresent() ? String(team.get().getId()) : null
  } catch (err) { console.warn('[dune] team of ' + id + ' not read: ' + err) }
  return null
}
function planTell(s, team, make) { joueurs(s).forEach(q => { if (team.indexOf(String(q.uuid)) >= 0) make(q) }) }

// Said to the team after a fragment: how many are held, and the plan itself when it is whole
function planNews(s, p, team, plan, now) {
  planTell(s, team, q => {
    q.tell(TR('plan.found', planName(plan), String(now), String(PLAN_NEED)).color('aqua'))
    if (now >= PLAN_NEED) {
      q.tell(TR('plan.whole', planName(plan)).color('gold'))
      musicMoment(q, 'victory')
    }
  })
  if (now >= PLAN_NEED) p.give(planItem(plan))
  soundAt(p.level, p.x, p.y, p.z, now >= PLAN_NEED ? 'minecraft:ui.toast.challenge_complete' : 'minecraft:item.book.page_turn', 'player', 1, 1)
}
// One fragment from somewhere else (a champion). wanted: plans it may be. False when the team knows them all.
function planGift(s, p, wanted) {
  const st = plansLoad(s), team = planTeam(p), plan = planPick(st, team, wanted, Math.random())
  if (!plan) return false
  const now = planAdd(st, team, plan, 1)
  plansSave(s, st)
  planNews(s, p, team, plan, now)
  return true
}

// { kind, key } of the place where the player stands, or null. Asked by a command only.
function planPlace(s, p) {
  const dim = String(p.level.dimension), x = Math.floor(p.x), y = Math.floor(p.y), z = Math.floor(p.z)
  if (dim == 'dune:arrakis') {
    let wreck = deepSites(s).find(w => {   // dune_storms.js
      if (w.s != 'live' || w.x == null) return false
      let b = deepBox(w)   // x and z: its corner
      return x >= w.x && x < w.x + b.w && z >= w.z && z < w.z + b.l
    })
    if (wreck) return { kind: String(wreck.k).indexOf('harvester') == 0 ? 'harvester' : 'flyer', key: 'deep:' + wreck.x + ':' + wreck.z }
  }
  const kinds = Object.keys(PLAN_PLACES)
  for (let i = 0; i < kinds.length; i++) {
    try {
      let at = p.level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](new ArkPos(x, y, z), ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + PLAN_PLACES[kinds[i]])))
      if (at && at.isValid()) return { kind: kinds[i], key: dim + ':' + at.getChunkPos().x + ':' + at.getChunkPos().z }
    } catch (err) { console.error('[dune] place of the plans not read: ' + err); return null }
  }
  return null
}

function plansSearch(s, p) {
  const id = String(p.uuid), no = key => p.tell(TR('plan.no.' + key).color('red'))
  if (planDigs[id]) return
  const at = planPlace(s, p)
  if (!at) return no('place')
  const why = planSearchNo(plansLoad(s), planTeam(p), at.key, routesDay(s))
  if (why) return no(why)
  const dig = planDigs[id] = { x: p.x, y: p.y, z: p.z, hp: p.getHealth(), dim: String(p.level.dimension) }
  p.tell(TR('plan.search', String(PLAN_DIG.ticks / 20)).color('gray'))
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:item.brush.brushing.gravel', 'player', 1, 0.8)
  s.scheduleInTicks(PLAN_DIG.ticks, () => {
    delete planDigs[id]
    let q = null
    s.players.forEach(o => { if (String(o.uuid) == id) q = o })
    if (!q) return
    if (!q.isAlive() || String(q.level.dimension) != dig.dim || Math.hypot(q.x - dig.x, q.z - dig.z) > PLAN_DIG.reach || q.getHealth() < dig.hp - 0.5) {
      q.tell(TR('plan.no.stopped').color('red'))
      return
    }
    // read again: a friend may have searched the same place meanwhile
    let st = plansLoad(s), team = planTeam(q), day = routesDay(s), late = planSearchNo(st, team, at.key, day)
    if (late) { q.tell(TR('plan.no.' + late).color('red')); return }
    let got = planSearch(st, team, at.kind, at.key, day, Math.random(), typeof eraLegacy == 'function' && eraLegacy(s, 'fragment'))
    plansSave(s, st)
    planNews(s, q, team, got.plan, got.now)
  })
}

function plansBuy(s, p, plan) {
  const st = plansLoad(s), team = planTeam(p), day = routesDay(s), house = PLANS[plan].sells
  let why = planBuyNo(st, team, plan, getRep(p, house), dvCount(p, 'dune:solari'), day)
  if (!why && typeof leadEmbargo == 'function' && leadEmbargo(warGet(s), house)) why = 'embargo'
  if (why) {
    p.tell(TR('plan.no.' + why, TR('lead.name.' + house), String(why == 'rep' ? PLAN_PRICE.rep : why == 'money' ? PLAN_PRICE.solari : PLAN_PRICE.days)).color('red'))
    return
  }
  dvTake(p, 'dune:solari', PLAN_PRICE.solari, 'plans')
  const now = planBuy(st, team, plan, day)
  plansSave(s, st)
  planNews(s, p, team, plan, now)
}

function plansCopy(s, p, plan) {
  if (!planOpen(plansLoad(s), planTeam(p), plan)) { p.tell(TR('plan.no.whole').color('red')); return }
  if (dvCount(p, 'minecraft:paper') < PLAN_COPY) { p.tell(TR('plan.no.paper', String(PLAN_COPY)).color('red')); return }
  dvTake(p, 'minecraft:paper', PLAN_COPY)
  p.give(planItem(plan))
}

function plansShow(s, p) {
  const st = plansLoad(s), team = planTeam(p)
  p.tell(TR('plan.title').color('gold'))
  p.tell(TR('plan.how').color('gray'))
  Object.keys(PLANS).forEach(k => {
    let n = planCount(st, team, k), row = [{ translate: 'item.dune.schematic_' + k, color: n >= PLAN_NEED ? 'green' : 'white' }, { text: ' ' + n + '/' + PLAN_NEED + '  ', color: 'gray' }]
    if (n >= PLAN_NEED) row.push(dvButton('plan.button.copy', 'aqua', '/dune_plans copy ' + k, String(PLAN_COPY)))
    else {
      row.push(Object.assign(TO('plan.at.' + PLANS[k].at[0]), { color: 'dark_aqua' }), ' / ', Object.assign(TO('plan.at.' + PLANS[k].at[1]), { color: 'dark_aqua' }), '  ')
      row.push(dvButton('plan.button.buy', 'gold', '/dune_plans buy ' + k, TO('lead.name.' + PLANS[k].sells), String(PLAN_PRICE.solari)))
    }
    dvTellraw(s, p, row)
  })
  dvTellraw(s, p, [dvButton('plan.button.search', 'green', '/dune_plans search')])
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = run => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => run(p.server, p))
    return 1
  }
  let buy = C.literal('buy'), copy = C.literal('copy'), give = C.literal('give').requires(src => src.hasPermission(2))
  Object.keys(PLANS).forEach(k => {
    buy = buy.then(C.literal(k).executes(later((s, p) => plansBuy(s, p, k))))
    copy = copy.then(C.literal(k).executes(later((s, p) => plansCopy(s, p, k))))
    give = give.then(C.literal(k).executes(later((s, p) => planGift(s, p, [k]))))
  })
  e.register(C.literal('dune_plans').executes(later(plansShow))
    .then(C.literal('search').executes(later(plansSearch))).then(buy).then(copy).then(give)
    // forgets the days and the places, not the fragments: the test of a second search
    .then(C.literal('again').requires(src => src.hasPermission(2)).executes(later((s, p) => {
      let st = plansLoad(s)
      planWrite(st, planTeam(p), o => { o.s = []; o.d = 0; o.b = 0 })
      plansSave(s, st)
      plansShow(s, p)
    }))))
})
