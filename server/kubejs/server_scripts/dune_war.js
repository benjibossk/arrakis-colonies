// The war of the Houses in the game: one turn per game day, its news, the order of the day.
// The rules are in dune_war_engine.js (tested by tools/test_war.js), explained in docs/HOUSE_WAR_DESIGN.md.
const WAR_DAY = 1200          // seconds of play between two turns; the war waits when nobody is online
const WAR_TONES = { atreides: 'green', harkonnen: 'red', corrino: 'yellow', fremen: 'gold', smugglers: 'dark_aqua', bene_gesserit: 'light_purple' }

function warGet(s) {
  const raw = String(s.persistentData.getString('dune_war') || '')
  const st = raw == '' ? warNew() : JSON.parse(raw)
  if (!st.orders) { warOrders(st); warPut(s, st) }
  if (!st.seed) { st.seed = warNewSeed(); warPut(s, st) }
  return st
}
const warPut = (s, st) => s.persistentData.putString('dune_war', JSON.stringify(st))
function warOrders(st) {
  st.orders = {}
  WAR_KEYS.forEach(h => { st.orders[h] = warOrder(st, h, Math.random) })
}
const warHouse = h => TR('house.' + h).color(WAR_TONES[h])
const warHouseO = h => Object.assign(TO('house.' + h), { color: WAR_TONES[h] })
const warSworn = (s, h) => joueurs(s).filter(p => getFaction(p) == h).length

// ---------- the day ----------
function warNews(s, st) {
  s.tell(TR('war.day', st.day).color('gold'))
  if (st.news.length == 0) s.tell(TR('war.news.quiet').color('gray'))
  st.news.slice(0, 4).forEach(n => {
    const what = n[0]
    if (what == 'taken' || what == 'held') s.tell(TR('war.news.' + what, warHouse(n[1]), TR('war.land.' + n[2]), warHouse(n[3])).color('gray'))
    else s.tell(TR('war.news.' + what, warHouse(n[1])).color('gray'))
  })
}
function warDawn(s) {
  const st = warGet(s), was = warMarket(st).state
  frontInputs(s, st) // dune_front.js
  leadInputs(s, st) // dune_leaders.js
  const front = st.front ? st.front.id : ''
  const winner = warTurn(st, warSeeded(st.seed))
  st.seed = warNewSeed()
  warOrders(st)
  const crowned = winner ? warTriumph(st, winner) : ''
  warPut(s, st)
  warNews(s, st)
  leadDawn(s, st)
  if (warMarket(st).state != was) warMarketLines(st).forEach(line => s.tell(line))
  if (winner) warCrown(s, st, crowned, winner)
  frontDawn(s, st, front)
  if (typeof outpostDawn == 'function') outpostDawn(s, st) // dune_outpost.js
  if (typeof landsDawn == 'function') landsDawn(s, st) // dune_lands.js
  s.players.forEach(p => {
    warShowOrder(s, p, st)
    if (getFaction(p)) p.tell(TR('csl.reach').color('dark_gray')) // dune_counsel.js
  })
}
// h rules; reached = the House whose goal was reached, another one when the sisters held it
function warCrown(s, st, h, reached) {
  jihadStart(s, st.day, h) // dune_jihad.js
  s.persistentData.putInt('dune_war_won_' + h, Math.max(1, st.day)) // 0 means not won
  s.runCommandSilent(`title @a title ${TJ('house.' + h, WAR_TONES[h])}`)
  s.runCommandSilent(`title @a subtitle ${TJ('war.crown.sub', 'white')}`)
  if (reached && reached != h) s.tell(TR('war.crown.sisters', warHouse(reached)).color(WAR_TONES[h]))
  s.tell(TR('war.crown.' + h).color(WAR_TONES[h]))
  s.tell(TR('war.crown.after', WAR_ANGER).color('gray'))
  s.players.forEach(p => warHonour(s, p))
}
// Players who served the House that won, once per triumph, also when they were away that day
function warHonour(s, p) {
  const h = getFaction(p)
  if (!h) return
  const won = s.persistentData.getInt('dune_war_won_' + h), d = p.persistentData
  if (won == 0 || d.getInt('war_honoured_' + h) >= won || d.getInt('war_first_' + h) == 0 || d.getInt('war_first_' + h) > won) return
  d.putInt('war_honoured_' + h, won)
  if (typeof pathHonour == 'function') pathHonour(s, p) // dune_paths.js: the ending of the House
  else storyStep(s, p, 'war_aim')
  p.give(Item.of('dune:solari', 64))
  ledNote(p, 'war', 64)
  p.give(Item.of('dunemm:spice', 64))
  p.tell(TR('war.honour', warHouse(h)).color('gold'))
  musicMoment(p, 'credits')
}
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 20 != 0 || s.players.size() == 0) return
  const t = s.persistentData.getInt('dune_war_clock') + 1
  s.persistentData.putInt('dune_war_clock', t >= WAR_DAY ? 0 : t)
  if (t >= WAR_DAY) dvQuietly(() => warDawn(s)) // dune_voyages.js
})

// ---------- the order of the day ----------
// state of a player for today: '' (pending), 'done' or 'sold'
function warToday(p, st) {
  const d = p.persistentData
  if (d.getInt('war_day') != st.day) { d.putInt('war_day', st.day); d.putInt('war_kills', 0); d.putString('war_state', '') }
  return String(d.getString('war_state'))
}
function warOrderText(o) {
  if (o.kind == 'burn') return TO('war.order.burn', String(o.n), warHouseO(o.foe))
  if (o.kind == 'strike') return TO('war.order.strike', String(o.n), warHouseO(o.foe))
  if (o.kind == 'sister') return TO('war.order.sister', String(o.n), warHouseO(o.foe))
  return TO('war.order.' + o.kind, String(o.n), { translate: String(Item.of(o.item).getDescriptionId()) })
}
function warShowOrder(s, p, st) {
  const h = getFaction(p)
  if (!h || !st.orders[h]) return
  const o = st.orders[h], state = warToday(p, st)
  // the order first: a card only shows the first lines
  dvTellraw(s, p, [Object.assign(TO('war.order.title', warHouseO(h)), { color: 'gold' }), ' ', Object.assign(warOrderText(o), { color: 'white' })])
  // wrapped: the window drops the colour of a whole message, not one inside it
  if (h != 'bene_gesserit' && st.agents[h] >= WAR_SISTERS_WARN)
    p.tell(Text.of('').append(TR(warHeld(st, h) ? 'war.sisters.held' : 'war.sisters.warn').color('light_purple')))
  if (state != '') { p.tell(TR('war.state.' + state).color('gray')); return }
  const row = o.kind == 'burn' ? [burnHint(p)] // dune_war_burn.js
    : o.kind == 'strike'
    ? [Object.assign(TO('war.order.count', String(p.persistentData.getInt('war_kills')), String(o.n)), { color: 'gray' })]
    : [dvButton('war.button.obey', 'green', '/dune_war obey')]
  dvTellraw(s, p, row.concat(['  ', dvButton('war.button.betray', 'dark_red', '/dune_war betray')]))
}
function warDone(s, p, st, h) {
  const d = p.persistentData, share = warShare(warSworn(s, h))
  d.putString('war_state', 'done')
  if (d.getInt('war_first_' + h) == 0) d.putInt('war_first_' + h, Math.max(1, st.day))
  warObey(st, h, st.orders[h], warSworn(s, h))
  if (st.orders[h].kind == 'strike' || st.orders[h].kind == 'burn') leadNote(st, 'strike', st.orders[h].foe, h)
  warPut(s, st)
  p.give(Item.of('dune:solari', WAR_PAY))
  ledNote(p, 'war', WAR_PAY)
  if (st.orders[h].kind == 'burn') { p.give(Item.of('dune:solari', WAR_BURN_PAY - WAR_PAY)); ledNote(p, 'war', WAR_BURN_PAY - WAR_PAY) } // the fares
  addRep(p, 2, 'war_order', h)
  storyOrder(s, p, h)
  if (st.orders[h].kind == 'sister' && typeof pathNote == 'function') pathNote(s, p.uuid, 'sisters', 1) // dune_paths.js
  p.tell(TR('war.done', warHouse(h), share).color('green'))
  if (st.orders[h].kind == 'unveil') p.tell(Text.of('').append(TR('war.sisters.sent', st.agents[h]).color('light_purple')))
}
function warDeliver(s, p) {
  const h = getFaction(p), st = warGet(s)
  if (!h) { p.tell(TR('war.houseless').color('gray')); return }
  const o = st.orders[h]
  if (warToday(p, st) != '' || o.kind == 'strike' || o.kind == 'burn') { warShowOrder(s, p, st); return }
  // nobody sends a sister to a court that already has three: another court is named, nothing is paid
  if (o.kind == 'sister' && warHeld(st, o.foe)) {
    let courts = warCourts(st)
    p.tell(TR('war.sisters.full', warHouse(o.foe)).color('red'))
    if (courts.length == 0) return
    o.foe = warPick(courts, Math.random)
    warPut(s, st)
    warShowOrder(s, p, st)
    return
  }
  if (dvCount(p, o.item) < o.n) { p.tell(TR('war.short', dvCount(p, o.item), o.n).color('red')); return }
  dvTake(p, o.item, o.n, 'war')
  warDone(s, p, st, h)
}
// House a soldier fights for, '' for anybody else
function warSoldierOf(ent) {
  const id = String(ent.type), raider = HARKONNEN.includes(id) ? pillardMaison(ent) : null
  if (raider) return raider
  if (duneCampOf(ent)) return duneCampOf(ent)
  return HARKONNEN.includes(id) ? 'harkonnen' : SARDAUKAR.includes(id) ? 'corrino' : FREMEN_PATROL.includes(id) ? 'fremen' : ''
}
EntityEvents.death(e => {
  const p = e.source.player
  if (!p) return
  const h = getFaction(p), foe = warSoldierOf(e.entity)
  if (!h || !foe) return
  const st = warGet(p.server), o = st.orders[h]
  if (o.kind != 'strike' || o.foe != foe || warToday(p, st) != '') return
  const n = p.persistentData.getInt('war_kills') + 1
  p.persistentData.putInt('war_kills', n)
  if (n >= o.n) warDone(p.server, p, st, h)
  else p.server.runCommandSilent(`title ${p.username} actionbar ${TJ('war.order.count', 'gold', n, o.n)}`)
})

// ---------- treason ----------
function warTraitorMenu(s, p) {
  const h = getFaction(p), st = warGet(s)
  if (!h) { p.tell(TR('war.houseless').color('gray')); return }
  if (warToday(p, st) != '') { warShowOrder(s, p, st); return }
  p.tell(TR('war.betray.ask', Math.round(WAR_LEAK_RISK * 100)).color('dark_red'))
  const row = []
  WAR_KEYS.filter(k => k != h).forEach(k => {
    const b = warHouseO(k)
    b.clickEvent = { action: 'run_command', value: '/dune_war betray ' + k }
    b.underlined = true
    row.push(b, '   ')
  })
  dvTellraw(s, p, row)
}
function warSell(s, p, to) {
  const h = getFaction(p), st = warGet(s)
  if (!h || to == h || WAR_KEYS.indexOf(to) < 0 || warToday(p, st) != '') { warTraitorMenu(s, p); return }
  const d = p.persistentData
  d.putString('war_state', 'sold')
  d.putInt('war_leaks_' + to, d.getInt('war_leaks_' + to) + 1)
  warLeak(st, h, to, warSworn(s, h))
  leadNote(st, 'leak', to, h)
  warPut(s, st)
  p.give(Item.of('dune:solari', WAR_PAY))
  ledNote(p, 'war', WAR_PAY)
  addRep(p, 5, 'war_leak', to)
  p.tell(TR('war.betray.sold', warHouse(to)).color('dark_red'))
  defectOffers(s, p) // dune_defection.js
  if (Math.random() >= WAR_LEAK_RISK) return
  addRep(p, -12, 'war_traitor', h)
  s.tell(TR('war.traitor.' + h, p.username).color('dark_red'))
}

// ---------- the House Mentat ----------
// A dose of sapho and the Mentat computes the next day's battles
ItemEvents.rightClicked('dune:sapho', e => {
  const p = e.player, s = p.server
  if (!getFaction(p)) { p.tell(TR('war.houseless').color('gray')); return }
  if (!p.isCreative()) { e.item.count--; p.give(Item.of('minecraft:glass_bottle')) }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.generic.drink', 'players', 1, 0.9)
  const st = warGet(s), battles = warForecast(st)
  saphoPrice(p) // dune_props2.js
  p.tell(TR('war.mentat.title').color('dark_red'))
  if (battles.length == 0) p.tell(TR('war.mentat.none').color('gray'))
  battles.forEach(n => p.tell(TR('war.mentat.attack', warHouse(n[1]), TR('war.land.' + n[2]), warHouse(n[3])).color('gray')))
  leadMentat(p, st) // what the leaders prepare
  p.tell(TR('war.mentat.caveat').color('dark_gray'))
})

// ---------- the state of the war ----------
// The price of spice and its reason
function warMarketLines(st) {
  const m = warMarket(st), pr = typeof ltwPrice == 'function' ? ltwPrice(m.state) : WAR_PRICES[m.state] // dune_latewar.js
  return [TR('war.market.' + m.state, warHouse(m.house), m.share, m.total).color(m.state == 'dear' ? 'gold' : m.state == 'cheap' ? 'aqua' : 'yellow'),
    TR('war.market.rate', pr.sell, pr.buy).color('gray')].concat(pr.sell != WAR_PRICES[m.state].sell ? [TR('ltw.tanks.market').color('gray')] : [])
}
const warBoardButton = () => dvButton('war.button.worlds', 'aqua', '/dune_war worlds')

// The home worlds of the board: nobody can take them
const WAR_HOMES = { caladan: 'atreides', giedi: 'harkonnen', kaitain: 'corrino', salusa: 'corrino', wallach: 'bene_gesserit' }
// Who holds what: Arrakis land by land, then the five other worlds
function warWorlds(s, p) {
  const st = warGet(s), here = dvKeyOfDim(p.level.dimension)
  const mark = key => here == key ? TR('war.worlds.here').color('white') : ''
  p.tell(TR('war.worlds.title').color('gold'))
  p.tell(TR('war.worlds.arrakis', TR('voyage.dest.arrakis'), mark('arrakis')).color('yellow'))
  Object.keys(WAR_LANDS).forEach(l => {
    const news = st.news.filter(n => (n[0] == 'taken' || n[0] == 'held') && n[2] == l)[0]
    const note = !news ? '' : news[0] == 'taken' ? TR('war.worlds.taken', warHouse(news[3])) : TR('war.worlds.held', warHouse(news[1]))
    p.tell(TR('war.worlds.land', TR('war.land.' + l), warHouse(st.own[l]), WAR_LANDS[l].spice, note).color('gray'))
  })
  warMarketLines(st).forEach(line => p.tell(line))
  Object.keys(WAR_HOMES).forEach(w => p.tell(TR('war.worlds.home', TR('voyage.dest.' + w), warHouse(WAR_HOMES[w]), mark(w)).color('gray')))
}

function warShow(s, p) {
  const st = warGet(s), mine = getFaction(p)
  p.tell(TR('war.title', st.day).color('gold'))
  Object.keys(WAR_LANDS).forEach(l => p.tell(TR('war.line.land', TR('war.land.' + l), warHouse(st.own[l]), Math.round(st.men[l])).color('gray')))
  WAR_KEYS.slice().sort((a, b) => st.aim[b] - st.aim[a]).forEach(h => {
    const full = Math.floor(st.aim[h] / 10)
    p.tell(TR('war.line.aim', warHouse(h), '|'.repeat(full) + '.'.repeat(10 - full), Math.floor(st.aim[h]), TR('war.aim.' + h)).color('gray'))
  })
  if (mine == 'bene_gesserit') WAR_KEYS.filter(h => st.agents[h] > 0).forEach(h => p.tell(TR('war.line.sisters', warHouse(h), st.agents[h]).color('light_purple')))
  if (st.ruler) p.tell(TR('war.line.ruler', warHouse(st.ruler)).color('gold'))
  if (mine) { warShowOrder(s, p, st); defectOffers(s, p) }
  else p.tell(TR('war.houseless').color('gray'))
  const row = [warBoardButton(), ' ', dvButton('lead.button.list', 'gold', '/dune_leaders')]
  if (typeof landsLive == 'function' && (landsLive(s) || landsMine(s, p))) row.push(' ', dvButton('lnd.button.card', 'green', '/dune_lands')) // dune_lands.js
  dvTellraw(s, p, row)
}

PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server
  s.scheduleInTicks(160, () => {
    if (!playerNamed(s, p.username) || !getFaction(p)) return
    dvQuietly(() => { // dune_voyages.js
      warHonour(s, p)
      warShowOrder(s, p, warGet(s))
    })
    p.tell(TR('csl.reach').color('dark_gray')) // dune_counsel.js
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  let betray = C.literal('betray').executes(later(warTraitorMenu))
  WAR_KEYS.forEach(h => { betray = betray.then(C.literal(h).executes(later((s, p) => warSell(s, p, h)))) })
  let defect = C.literal('defect')
  WAR_KEYS.forEach(h => {
    defect = defect.then(C.literal(h).executes(later((s, p) => defectAsk(s, p, h)))
      .then(C.literal('swear').executes(later((s, p) => defectSwear(s, p, h)))))
  })
  // operators: the next day at once, a gauge moved, an order chosen, to test
  let aim = C.literal('aim').requires(x => x.hasPermission(2))
  WAR_KEYS.forEach(h => {
    aim = aim.then(C.literal(h).then(C.argument('points', A.INTEGER.create(e)).executes(c => {
      const st = warGet(c.source.server)
      warAim(st, h, A.INTEGER.getResult(c, 'points'))
      warPut(c.source.server, st)
      return Math.floor(st.aim[h])
    })))
  })
  e.register(C.literal('dune_war').executes(later(warShow))
    .then(C.literal('obey').executes(later(warDeliver)))
    .then(C.literal('worlds').executes(later(warWorlds)))
    .then(betray).then(defect).then(aim)
    .then(C.literal('turn').requires(x => x.hasPermission(2)).executes(c => {
      const s = c.source.server
      s.scheduleInTicks(1, () => warDawn(s))
      return 1
    })))
})
