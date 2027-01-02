// The Jihad as a campaign in the game: /dune_crusade. Rules in dune_crusade_engine.js. It adds to the ten days of
// dune_jihad.js a war with a sequel: berths on the Guild ship, a world read on the spot, then talk or a siege of
// dune_acts.js. One theatre at a time, nothing is force loaded. Closed until an operator opens it (/dune_crusade on).
// Kept in server.persistentData: 'dune_crus' (the campaign), 'dune_crus_worlds' (worlds already paid for).

const CRU_NEAR = 8            // blocks around a spot, or around the meeting
const CRU_LOOK = 5            // seconds on a spot to read it
const CRU_BLIND = 30          // seconds of blindness from the stone burner

const cruOpen = s => s.persistentData.getBoolean('dune_crus_on') == true
const cruTesting = s => s.persistentData.getBoolean('dune_crus_test') == true
function cruGet(s) {
  let c = frontJson(s, 'dune_crus', {})
  return c.v ? c : null
}
const cruPut = (s, c) => frontKeep(s, 'dune_crus', c)
const cruMember = p => CRU_SIDE.indexOf(getFaction(p)) >= 0
const cruMen = s => Math.max(1, s.players.filter(q => cruMember(q)).length)
// TR takes no argument left undefined
const cruNo = (p, why, a, b) => {
  let text = a === undefined ? TR('crus.no.' + why) : b === undefined ? TR('crus.no.' + why, a) : TR('crus.no.' + why, a, b)
  p.tell(text.color('gray'))
  return false
}
// A desert campaign won by this House sends its veterans along; without one, nothing changes
function cruLinked(s, house) {
  if (typeof cmpGet != 'function') return false
  let c = cmpGet(s)
  return !!c && c.state == 'over' && c.house == house && !!c.end && c.end != 'defeat'
}
const cruTriumph = (s, house) => cruTesting(s) || !!jihadGet(s) || s.persistentData.getInt('dune_war_won_' + house) > 0
// Read by dune_jihad.js: the legion in its theatre is not also hunted, nor offered the daily siege
function cruHolds(s, p) {
  if (!cruOpen(s)) return false
  let c = cruGet(s)
  return !!c && ['read', 'talk', 'fight', 'choose'].indexOf(c.state) >= 0 && cruMember(p) && dvKeyOfDim(p.level.dimension) == c.world
}

function cruTell(s, c, msg) { s.players.forEach(q => { if (cruMember(q)) q.tell(msg) }) }
function cruCard(s, p) {
  let c = cruGet(s)
  if (!c) {
    p.tell(TR('crus.none').color('gray'))
    dvPick(s, p, [['csl.do.crusade', '/dune_crusade start']], 'gold')
    return
  }
  // an argument left undefined would be sent as null, which the client refuses
  let btn = (key, color, cmd, a) => a === undefined ? dvButton(key, color, '/dune_crusade ' + cmd) : dvButton(key, color, '/dune_crusade ' + cmd, a)
  if (c.state == 'over') {
    cruReportTo(p, c)
    dvPick(s, p, [['csl.do.crusade', '/dune_crusade start']], 'gold')
    return
  }
  p.tell(TR('crus.status', String(c.done + 1), String(CRU_CAMPAIGNS), String(c.pool)).color('gold'))
  Object.keys(c.worlds).forEach(k => p.tell(TR('crus.world.' + c.worlds[k].state, dvName(k)).color('gray')))
  if (c.state == 'berth') {
    let n = cruMen(s), l = c.load
    p.tell(TR('crus.load', String(cruLoaded(c)), String(cruBerths(c, n)), String(l.troops), String(l.supplies), String(l.envoys), String(l.healers)).color('yellow'))
    let parts = [btn('crus.berth.troops', 'gold', 'berth troops'), ' ', btn('crus.berth.supplies', 'gold', 'berth supplies'), ' ',
      btn('crus.berth.envoys', 'gold', 'berth envoys'), ' ', btn('crus.berth.healers', 'gold', 'berth healers'), ' ', btn('crus.clear', 'gray', 'clear')]
    cruOpenWorlds(c).forEach(k => parts.push(' ', btn('crus.sail', 'green', 'sail ' + k, TO('voyage.dest.' + k))))
    dvTellraw(s, p, parts)
  } else if (c.state == 'sailing') {
    p.tell(TR('crus.sailing', dvName(c.world)).color('yellow'))
    dvTellraw(s, p, [btn('crus.land', 'green', 'land'), ' ', btn('crus.withdraw', 'gray', 'withdraw')])
  } else if (c.state == 'read') {
    CRU_SPOTS.forEach((what, i) => {
      let at = cruSpot(c, i)
      if (!c.read[what]) p.tell(TR('crus.spot.' + what, String(at.x), String(at.z)).color('aqua'))
      else p.tell(TR('crus.read.' + cruSeen(c, what)).color('white'))
    })
    let parts = [btn('crus.fight', 'red', 'fight'), ' ']
    if (c.worlds[c.world].state != 'revolt' && c.load.envoys > 0) parts.push(btn('crus.negotiate', 'green', 'negotiate'), ' ')
    parts.push(btn('crus.withdraw', 'gray', 'withdraw'))
    dvTellraw(s, p, parts)
  } else if (c.state == 'talk') {
    p.tell(TR('crus.talk.start', String(CRU_TALK), String(c.at.x), String(c.at.z)).color('yellow'))
  } else if (c.state == 'fight') {
    p.tell(TR('crus.fighting', dvName(c.world)).color('red'))
  } else if (c.state == 'choose') {
    p.tell(TR('crus.choose', dvName(c.world)).color('yellow'))
    let parts = []
    cruChoices(c, cruMen(s)).forEach(k => parts.push(btn('crus.' + k, k == 'subdue' ? 'red' : k == 'spare' ? 'green' : 'gold', k), ' '))
    dvTellraw(s, p, parts)
  }
}
const cruSeen = (c, what) => {
  let w = c.worlds[c.world]
  return what == 'temper' ? w.temper : what == 'walls' ? w.walls : w.burner ? 'burner' : 'arms'
}
function cruReportTo(p, c) {
  let r = cruReport(c)
  p.tell(TR('crus.over').color('gold'))
  p.tell(TR('crus.price', String(r.dead), String(r.blinded), String(r.theirs)).color('red'))
  p.tell(TR('crus.ledger', String(r.subdued), String(r.held), String(r.spared), String(r.revolt)).color('gray'))
  p.tell(TR('crus.end.' + r.end).color('yellow'))
}

function cruStart(s, p) {
  if (!cruOpen(s)) return cruNo(p, 'closed')
  let old = cruGet(s), house = getFaction(p)
  if (old && old.state != 'over') return cruNo(p, 'running')
  if (!cruMember(p)) return cruNo(p, 'house')
  if (!cruTriumph(s, house)) return cruNo(p, 'triumph')
  let c = cruNew(house, Math.floor(Math.random() * 2147483000) + 1, cruLinked(s, house), frontJson(s, 'dune_crus_worlds', {}))
  cruPut(s, c)
  cruTell(s, c, TR('crus.started').color('gold'))
  cruTell(s, c, TR('crus.memoirs').color('gray'))
  if (c.linked) cruTell(s, c, TR('crus.linked').color('green'))
  cruCard(s, p)
  return true
}
// Every order of a member: the rules say yes or why not, then the card
function cruAct(s, p, act) {
  if (!cruOpen(s)) return cruNo(p, 'closed')
  if (!cruMember(p)) return cruNo(p, 'house')
  let c = cruGet(s)
  if (!c || c.state == 'over') return cruNo(p, 'none')
  let why = act(c)
  if (why === false) return false
  if (why) return cruNo(p, why, c.world ? dvName(c.world) : '')
  cruPut(s, c)
  cruCard(s, p)
  return true
}
const cruBerthCmd = (s, p, kind) => cruAct(s, p, c => cruBerth(c, kind, cruMen(s)))
const cruClearCmd = (s, p) => cruAct(s, p, c => cruClear(c))
const cruSailCmd = (s, p, world) => cruAct(s, p, c => cruSail(c, world))
function cruLandCmd(s, p) {
  return cruAct(s, p, c => {
    if (c.state != 'sailing') return 'now'
    if (dvKeyOfDim(p.level.dimension) != c.world) return 'planet'
    if (jihadTruce(s, p)) return 'port'
    cruLand(c, p.x, p.y, p.z)
    cruTell(s, c, TR('crus.landed', String(p.username), dvName(c.world)).color('gold'))
    return ''
  })
}
// At the meeting or at the gate: in the theatre, near the landing
const cruThere = (c, p, near) => !!c.at && dvKeyOfDim(p.level.dimension) == c.world && Math.hypot(p.x - c.at.x, p.z - c.at.z) < near
function cruTalkCmd(s, p) {
  return cruAct(s, p, c => {
    if (c.state != 'read') return 'now'
    if (!cruThere(c, p, 48)) { cruNo(p, 'far', String(c.at.x), String(c.at.z)); return false }
    return cruNegotiate(c)
  })
}
// Never directly inside a command (actSiege)
function cruFightCmd(s, p) {
  if (!cruOpen(s)) return cruNo(p, 'closed')
  if (!cruMember(p)) return cruNo(p, 'house')
  let c = cruGet(s)
  if (!c || c.state != 'read') return cruNo(p, c ? 'now' : 'none')
  if (!cruThere(c, p, 16)) return cruNo(p, 'far', String(c.at.x), String(c.at.z))
  if (actSieges[String(p.uuid)] || actSiegeOf(p.level, c.at.x, c.at.z)) return cruNo(p, 'busy')
  let blind = 0
  if (c.worlds[c.world].burner && !c.read.arsenal) blind = cruBurn(c)
  let plan = cruFightPlan(c, cruMen(s))
  c.foes = plan.men
  cruFight(c, String(p.uuid))
  ACT_SIEGES.crus = { waves: plan.waves, far: 24, chief: CRU_WORLDS[c.world] }
  cruPut(s, c)
  if (!actSiege(s, p, 'crus', c.at.x, Math.floor(p.y), c.at.z, cruWon, cruLost)) return false
  if (blind) {
    cruTell(s, c, TR('crus.burner', String(blind)).color('red'))
    actMates(s, p, ACT_NEAR).forEach(q => s.runCommandSilent(`effect give ${q.username} minecraft:blindness ${CRU_BLIND} 0`))
  }
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 4, 0.6)
  return true
}
function cruWon(s, p) { cruEndFight(s, p, true) }
function cruLost(s, p) { cruEndFight(s, p, false) }
// The siege passed to an ally (actSiegeHand): the campaign follows it
function cruHand(s, from, to) {
  let c = cruGet(s)
  if (!c || c.by != from) return
  c.by = to
  cruPut(s, c)
}
function cruEndFight(s, p, won) {
  let c = cruGet(s)
  if (!c || c.state != 'fight') return
  let fallen = cruFought(c, won, { men: c.foes || 0 })
  cruPut(s, c)
  cruTell(s, c, TR(won ? 'crus.won' : 'crus.lost').color(won ? 'yellow' : 'red'))
  cruTell(s, c, TR('crus.fallen', String(fallen)).color('red'))
  if (cruMember(p)) cruCard(s, p)
}
function cruChooseCmd(s, p, how) {
  let c = cruGet(s)
  if (!cruOpen(s)) return cruNo(p, 'closed')
  if (!cruMember(p)) return cruNo(p, 'house')
  if (!c || c.state != 'choose') return cruNo(p, c ? 'now' : 'none')
  if (!cruThere(c, p, 48)) return cruNo(p, 'far', String(c.at.x), String(c.at.z))
  let world = c.world, mates = actMates(s, p, ACT_NEAR), out = cruChoose(c, how, cruMen(s))
  if (!out) return cruNo(p, 'now')
  cruPut(s, c)
  let memory = frontJson(s, 'dune_crus_worlds', {})
  memory[world] = 1
  frontKeep(s, 'dune_crus_worlds', memory)
  cruTell(s, c, TR('crus.done.' + how, dvName(world)).color('gold'))
  mates.forEach(q => {
    if (!cruMember(q)) return
    if (!out.pay) { q.tell(TR('crus.unpaid').color('gray')); return }
    q.give(Item.of('dune:solari', out.pay))
    ledNote(q, 'crusade', out.pay)
    q.tell(TR('crus.paid', String(out.pay)).color('green'))
  })
  out.events.forEach(e => cruTell(s, c, TR('crus.' + e[0], dvName(e[1])).color('red')))
  cruCard(s, p)
  return true
}
const cruWithdrawCmd = (s, p) => cruAct(s, p, c => {
  let g = actSieges[c.by]
  // the state first: the siege ending must not be counted as a defeat on top
  if (c.state == 'fight' && g && g.key == 'crus') { c.state = 'read'; cruPut(s, c); actSiegeEnd(s, c.by, 'away') }
  return cruWithdraw(c)
})

// One second of the theatre: reading, the meeting, and a fight that a restart broke off
function cruSecond(s) {
  if (!cruOpen(s)) return
  let c = cruGet(s)
  if (!c) return
  if (c.state == 'fight') {
    let g = actSieges[c.by]
    if (!g || g.key != 'crus') { c.state = 'read'; cruPut(s, c); cruTell(s, c, TR('crus.retry').color('gray')) }
    return
  }
  if (c.state != 'read' && c.state != 'talk') return
  let here = s.players.filter(q => cruMember(q) && q.isAlive() && !q.isSpectator() && dvKeyOfDim(q.level.dimension) == c.world)
  if (c.state == 'talk') {
    let was = c.talk, out = cruTalk(c, here.filter(q => cruThere(c, q, CRU_NEAR)).length > 0)
    cruPut(s, c)
    if (out == 'yield') cruTell(s, c, TR('crus.yield', dvName(c.world)).color('green'))
    else if (out) cruTell(s, c, TR('crus.refuse.' + out).color('red'))
    else if (c.talk && c.talk % 15 == 0) cruTell(s, c, TR('crus.talk.left', String(CRU_TALK - c.talk)).color('gray'))
    else if (was && !c.talk) cruTell(s, c, TR('crus.talk.broken').color('red'))
    if (out) here.forEach(q => cruCard(s, q))
    return
  }
  here.forEach(p => {
    let found = -1, d = p.persistentData
    CRU_SPOTS.forEach((what, i) => {
      let at = cruSpot(c, i)
      if (!c.read[what] && Math.hypot(p.x - at.x, p.z - at.z) < CRU_NEAR) found = i
    })
    if (found < 0) { d.putInt('crus_look', 0); return }
    let n = d.getInt('crus_look') + 1
    d.putInt('crus_look', n)
    if (n < CRU_LOOK) return
    d.putInt('crus_look', 0)
    let seen = cruRead(c, CRU_SPOTS[found])
    cruPut(s, c)
    cruTell(s, c, TR('crus.read.' + seen).color('white'))
  })
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 7 && e.server.players.size() > 0) cruSecond(e.server)
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const op = s => s.hasPermission(2)
  const run = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  const set = (name, key, value, msg) => C.literal(name).requires(op).executes(run((s, p) => {
    s.persistentData.putBoolean(key, value)
    p.tell(TR('crus.' + msg).color('gray'))
  }))
  const berth = C.literal('berth'), sail = C.literal('sail')
  CRU_KINDS.forEach(k => berth.then(C.literal(k).executes(run((s, p) => cruBerthCmd(s, p, k)))))
  Object.keys(CRU_WORLDS).forEach(k => sail.then(C.literal(k).executes(run((s, p) => cruSailCmd(s, p, k)))))
  let root = C.literal('dune_crusade').executes(run((s, p) => cruOpen(s) ? cruCard(s, p) : cruNo(p, 'closed')))
    .then(set('on', 'dune_crus_on', true, 'on')).then(set('off', 'dune_crus_on', false, 'off')).then(set('test', 'dune_crus_test', true, 'test'))
    .then(C.literal('reset').requires(op).executes(run((s, p) => {
      let c = cruGet(s)
      if (c && actSieges[c.by] && actSieges[c.by].key == 'crus') { frontKeep(s, 'dune_crus', {}); actSiegeEnd(s, c.by, 'away') }
      frontKeep(s, 'dune_crus', {})
      p.tell(TR('crus.reset').color('gray'))
    })))
    .then(C.literal('start').executes(run(cruStart))).then(berth).then(C.literal('clear').executes(run(cruClearCmd))).then(sail)
    .then(C.literal('land').executes(run(cruLandCmd))).then(C.literal('negotiate').executes(run(cruTalkCmd)))
    .then(C.literal('fight').executes(run(cruFightCmd))).then(C.literal('withdraw').executes(run(cruWithdrawCmd)))
  ;['subdue', 'spare', 'garrison'].forEach(how => root.then(C.literal(how).executes(run((s, p) => cruChooseCmd(s, p, how)))))
  e.register(root)
})
