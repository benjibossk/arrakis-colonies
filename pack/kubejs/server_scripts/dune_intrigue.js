// Posts and intrigue cards in the game (rules and numbers: dune_intrigue_engine.js). A lot of dune_lots_engine.js.
// Before a battle of the front (dune_front.js) the counsel, or the plan of the depot, shows the four posts. In the battle
// the cards are played from the command baton (dune_baton.js) or the same window. They touch soldiers only, never a block.
//   /dune_intrigue on, off, state, reset, give <post>   op: the last one ends the task of a post, with a strong card
const ITG_DEPOT = { supply: true, talks: true }
const ITG_COLOR = { supply: 'aqua', scouts: 'yellow', sabotage: 'red', talks: 'light_purple' }
const itgMem = { raw: null, st: null, lay: {}, blind: 0, wasBlind: false }

function itgLoad(s) {
  const raw = String(s.persistentData.getString('dune_intrigue'))
  if (raw !== itgMem.raw) { itgMem.raw = raw; itgMem.st = itgRead(raw) }
  return itgMem.st
}
function itgSave(s, st) {
  itgMem.raw = JSON.stringify(st)
  itgMem.st = st
  s.persistentData.putString('dune_intrigue', itgMem.raw)
}
const itgOn = s => itgLoad(s).open
const itgNo = (p, why, a, b) => { p.tell(TR('itg.no.' + why, a, b).color('yellow')); return false }
const itgNamed = card => TR('itg.card.' + card.k).color(ITG_CARDS[card.k].color)
const itgAtDepot = (s, p) => { const site = frontSite(s); return !!site && site.y !== null && frontFar(p, site.x, site.z) <= FRONT_AT_DEPOT }
function itgAtCamp(s, p) {
  const site = frontSite(s)
  if (!site || !p.isAlive() || p.isPassenger() == true) return false
  const c = frontCampAt(site)
  return frontFar(p, c.x, c.z) <= ITG.near
}
// the state for the operation of now, or null with the reason told
function itgNow(s, p, battle) {
  if (!itgOn(s)) { if (p) itgNo(p, 'closed'); return null }
  const war = warGet(s)
  if (!frontLive(war)) { if (p) itgNo(p, 'op'); return null }
  const st = itgLoad(s)
  if (itgTurn(st, String(war.front.id))) itgSave(s, st)
  if (battle && !frontMem.bat) { if (p) itgNo(p, 'before'); return null }
  if (battle === false && (frontMem.bat || war.front.state != 'open')) { if (p) itgNo(p, 'battle'); return null }
  return st
}
const itgHands = (st, id) => (st.hands[id] || []).concat(st.shared)

// ---------- the window ----------
function itgCard(s, p) {
  const st = itgNow(s, p)
  if (!st) return
  const id = frontId(p), fight = !!frontMem.bat, n = joueurs(s).length
  p.tell(TR('itg.title').color('gold'))
  if (!fight) {
    p.tell(TR('itg.how', itgMost(n)).color('gray'))
    Object.keys(ITG_POSTS).forEach(post => {
      let who = st.seats.filter(q => q.post == post), mine = itgSeat(st, id, post)
      let names = who.map(q => { let o = frontOnline(s, q.id); return o ? String(o.username) : '...' }).join(', ')
      p.tell(TR(who.length ? 'itg.line' : 'itg.empty', TR('itg.post.' + post).color(ITG_COLOR[post]), names).color('white'))
      if (mine && mine.done) { p.tell(TR('itg.done').color('green')); return }
      if (mine || itgRefuse(st, id, post, n) == '') p.tell(itgTask(post).color('gray'))
      if (!mine) { if (itgRefuse(st, id, post, n) == '') dvTellraw(s, p, ['  ', dvButton('itg.b.take', ITG_COLOR[post], '/dune_intrigue take ' + post, TO('itg.post.' + post))]); return }
      let row = []
      if (post == 'supply') row.push('  ', dvButton('itg.b.supply', 'aqua', '/dune_intrigue supply'))
      if (post == 'sabotage') row.push('  ', dvButton('itg.b.lay', 'red', '/dune_intrigue lay'))
      if (post == 'talks') {
        p.tell(TR('itg.envoy.' + mine.envoy).color('white').italic(true))
        ITG_WORDS.forEach(w => row.push('  ', dvButton('itg.word.' + w, 'light_purple', '/dune_intrigue say ' + w, w == 'gold' ? ITG.gift : '')))
      }
      row.push('  ', dvButton('itg.b.leave', 'gray', '/dune_intrigue leave ' + post))
      dvTellraw(s, p, row)
    })
  }
  const hand = itgHands(st, id)
  if (!hand.length) return
  p.tell(TR('itg.hand').color('gold'))
  hand.forEach(c => p.tell(TR(c.w ? 'itg.strong' : 'itg.weak', itgNamed(c), TR('itg.does.' + c.k)).color('gray')))
  if (fight) dvTellraw(s, p, itgButtons(s, p))
}
function itgTask(post) {
  if (post == 'supply') return TR('itg.task.supply', ITG.supply[0][1], ITG.supply[1][1])
  if (post == 'scouts') return TR('itg.task.scouts', ITG.watch, ITG.near)
  if (post == 'sabotage') return TR('itg.task.sabotage', ITG.near, ITG.plant)
  return TR('itg.task.talks')
}
function itgButtons(s, p) {
  const out = [], seen = {}
  itgHands(itgLoad(s), frontId(p)).forEach(c => {
    if (seen[c.k]) return
    seen[c.k] = true
    out.push(' ', dvButton('itg.b.play', ITG_CARDS[c.k].color, '/dune_intrigue play ' + c.k, TO('itg.card.' + c.k)))
  })
  return out
}
// the window of the baton (dune_baton.js)
const itgBaton = (s, p) => (itgOn(s) && frontMem.bat && frontMem.bat.ids.indexOf(frontId(p)) >= 0 && itgLoad(s).op == String(warGet(s).front.id) ? itgButtons(s, p) : [])

// ---------- the posts ----------
function itgTakePost(s, p, post) {
  const st = itgNow(s, p, false), id = frontId(p), n = joueurs(s).length
  if (!st) return
  itgAway(st, joueurs(s).map(frontId))
  const why = itgRefuse(st, id, post, n)
  if (why) { itgSave(s, st); return itgNo(p, why, itgMost(n)) }
  itgSit(st, id, post, Math.random())
  itgSave(s, st)
  playNote(s, 'intrigue|post_taken|' + post)
  s.tell(TR('itg.taken', String(p.username), TR('itg.post.' + post).color(ITG_COLOR[post])).color('gray'))
  itgCard(s, p)
}
function itgLeavePost(s, p, post) {
  const st = itgNow(s, p, false)
  if (!st) return
  if (itgLeave(st, frontId(p), post)) itgSave(s, st)
  delete itgMem.lay[frontId(p)]
  itgCard(s, p)
}
// the undone post of this player, or null with the reason told
function itgMine(s, st, p, post) {
  const q = itgSeat(st, frontId(p), post)
  if (!q || q.done) return itgNo(p, 'post') || null
  if (ITG_DEPOT[post] && !itgAtDepot(s, p)) return itgNo(p, 'depot', FRONT_AT_DEPOT) || null
  return q
}
function itgReward(s, st, p, q, strong) {
  const card = itgEarn(st, q, strong, Math.random())
  itgSave(s, st)
  playNote(s, 'intrigue|card_won|' + card.k)
  // the others learn that the post is held, never which card it gave
  joueurs(s).filter(o => o != p).forEach(o => o.tell(TR('itg.held', String(p.username), TR('itg.post.' + q.post)).color('gray')))
  p.tell(TR('itg.earned', itgNamed(card), TR('itg.does.' + card.k)).color('gold'))
  s.runCommandSilent(`execute as ${p.username} at @s run playsound minecraft:item.book.page_turn player @s ~ ~ ~ 1 0.8`)
}
function itgSupply(s, p) {
  const st = itgNow(s, p, false), q = st ? itgMine(s, st, p, 'supply') : null
  if (!q) return
  if (ITG.supply.some(g => dvCount(p, g[0]) < g[1])) return itgNo(p, 'goods', ITG.supply[0][1], ITG.supply[1][1])
  ITG.supply.forEach(g => dvTake(p, g[0], g[1], 'intrigue'))
  itgReward(s, st, p, q, true)
}
function itgSay(s, p, word) {
  const st = itgNow(s, p, false), q = st ? itgMine(s, st, p, 'talks') : null
  if (!q || ITG_WORDS.indexOf(word) < 0) return
  if (word == 'gold') {
    if (dvCount(p, 'dune:solari') < ITG.gift) return itgNo(p, 'gold', ITG.gift)
    dvTake(p, 'dune:solari', ITG.gift, 'intrigue')
  }
  const right = ITG_ENVOYS[q.envoy] == word
  p.tell(TR(right ? 'itg.right' : 'itg.wrong').color(right ? 'green' : 'yellow'))
  itgReward(s, st, p, q, right)
}
function itgLay(s, p) {
  const st = itgNow(s, p, false), q = st ? itgMine(s, st, p, 'sabotage') : null
  if (!q) return
  if (!itgAtCamp(s, p)) return itgNo(p, 'camp', ITG.near)
  if (!dvCount(p, 'dune:front_charge')) return itgNo(p, 'charge')
  itgMem.lay[frontId(p)] = { t: 0, x: p.x, z: p.z }
}

// ---------- the cards ----------
function itgPlayCard(s, p, k) {
  const st = itgNow(s, p, true)
  if (!st || !ITG_CARDS[k]) return
  if (frontMem.bat.ids.indexOf(frontId(p)) < 0) return itgNo(p, 'join')
  const now = frontNow(s), foes = frontSoldiers(s, 'dune_front_theirs'), ours = frontSoldiers(s, 'dune_front_ours')
  // a card is never lost on an empty field
  if (k == 'rest' || k == 'courage' ? !ours.length : !foes.length) return itgNo(p, 'nobody')
  if (k == 'bought' && !foes.some(itgCommon)) return itgNo(p, 'nobody')
  const card = itgPlay(st, frontId(p), k, now)
  if (card == 'none') return itgNo(p, 'none')
  if (card == 'wait') return itgNo(p, 'wait', itgWait(st, now))
  itgSave(s, st)
  playNote(s, 'intrigue|card_played|' + k)
  joueurs(s).filter(o => frontMem.bat.ids.indexOf(frontId(o)) >= 0).forEach(o => {
    o.tell(TR('itg.played', String(p.username), itgNamed(card), TR('itg.does.' + k)).color('gold'))
    s.runCommandSilent(`execute as ${o.username} at @s run playsound minecraft:block.bell.resonate player @s ~ ~ ~ 1 1.3`)
  })
  itgEffect(s, card, ours, foes)
}
// a captain is not for sale
const itgCommon = en => Number(en.getMaxHealth()) <= 100
const itgGive = (s, who, effect, sec, power) => frontRun(s, `effect give ${who} minecraft:${effect} ${sec} ${power} true`)
function itgEffect(s, card, ours, foes) {
  const mine = '@e[tag=dune_front_ours]', theirs = '@e[tag=dune_front_theirs]', k = card.k
  if (k == 'rest') ours.forEach(en => en.setHealth(Math.min(en.getMaxHealth(), en.getHealth() + en.getMaxHealth() * itgPower(card, 'heal'))))
  else if (k == 'courage') {
    itgGive(s, mine, 'resistance', itgPower(card, 'last'), 1)
    itgGive(s, '@a[tag=dune_front_fighter]', 'resistance', itgPower(card, 'last'), 0)
  } else if (k == 'seen') {
    itgGive(s, theirs, 'glowing', itgPower(card, 'last'), 0)
    itgGive(s, mine, 'strength', itgPower(card, 'last'), 0)
  } else if (k == 'lost') itgGive(s, theirs, 'slowness', itgPower(card, 'last'), 3)
  else if (k == 'powder') itgMem.blind = frontNow(s) + itgPower(card, 'last')
  else if (k == 'doubt') itgGive(s, theirs, 'weakness', itgPower(card, 'last'), 0)
  else if (k == 'mines') foes.slice(0, itgPower(card, 'men')).forEach(en => {
    let id = String(en.uuid)
    frontRun(s, `particle minecraft:explosion ${en.x} ${en.y + 0.5} ${en.z} 0.5 0.2 0.5 0 6 force`)
    soundAt(frontLevel(s), en.x, en.y, en.z, 'minecraft:entity.generic.explode', 'hostile', 3, 1.1)
    // one tick later: the deaths must be written after the state of this second
    s.scheduleInTicks(1, () => frontRun(s, `damage ${id} ${ITG_CARDS.mines.hurt} minecraft:explosion`))
  })
  else if (k == 'bought') foes.filter(itgCommon).slice(0, itgPower(card, 'men')).forEach(en => {
    frontRun(s, `particle minecraft:poof ${en.x} ${en.y + 1} ${en.z} 0.3 0.6 0.3 0.02 20 force`)
    en.discard()
  })
}
// Asked by the war goods (dune_wargoods.js), which let the enemies shoot again each second
const itgBlinds = s => itgMem.blind > frontNow(s)

// ---------- the clock ----------
function itgSecond(s) {
  const war = warGet(s)
  if (!itgOn(s) || !frontLive(war)) { itgMem.blind = 0; itgMem.wasBlind = false; return }
  const st = itgNow(s, null)
  if (frontMem.bat) {
    if (!st.snap) {
      let empty = itgBegin(st, Math.random)
      itgSave(s, st)
      itgMem.lay = {}
      itgMem.blind = 0
      if (empty.length) joueurs(s).filter(p => frontMem.bat.ids.indexOf(frontId(p)) >= 0)
        .forEach(p => p.tell(TR('itg.officer', frontList(empty.map(q => TR('itg.post.' + q)))).color('yellow')))
    }
    let on = itgBlinds(s)
    if (on || itgMem.wasBlind) frontSoldiers(s, 'dune_front_theirs').forEach(en => en.frontNoShot(on || typeof apuBlinds == 'function' && apuBlinds(en)))
    itgMem.wasBlind = on
    return
  }
  itgMem.blind = 0
  itgMem.wasBlind = false
  st.seats.filter(q => !q.done && (q.post == 'scouts' || q.post == 'sabotage')).forEach(q => {
    let p = frontOnline(s, q.id)
    if (p) q.post == 'scouts' ? itgWatch(s, st, p, q) : itgLaying(s, st, p, q)
  })
}
function itgWatch(s, st, p, q) {
  if (q.t >= ITG.watch) { if (p.isAlive() && itgAtDepot(s, p)) itgReward(s, st, p, q, true); return }
  if (!itgAtCamp(s, p)) return
  q.t++
  itgSave(s, st)
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('itg.watch', 'yellow', String(ITG.watch - q.t))}`)
  if (q.t >= ITG.watch) p.tell(TR('itg.watched').color('green'))
}
function itgLaying(s, st, p, q) {
  const job = itgMem.lay[q.id]
  if (!job) return
  if (!itgAtCamp(s, p) || Math.hypot(p.x - job.x, p.z - job.z) > 3 || !dvCount(p, 'dune:front_charge')) {
    delete itgMem.lay[q.id]
    p.tell(TR('itg.stopped').color('red'))
    return
  }
  job.t++
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('itg.laying', 'gold', String(ITG.plant - job.t))}`)
  soundAt(frontLevel(s), p.x, p.y, p.z, 'minecraft:block.note_block.hat', 'player', 1, 1.5)
  if (job.t < ITG.plant) return
  delete itgMem.lay[q.id]
  dvTake(p, 'dune:front_charge', 1)
  itgReward(s, st, p, q, true)
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 11 && e.server.players.size() > 0) itgSecond(e.server)
})
// The battle starts again from its beginning (frontReopen of dune_front.js)
function itgForget(s) {
  const st = itgLoad(s)
  itgMem.blind = 0
  if (!itgRewind(st)) return
  itgSave(s, st)
  playNote(s, 'intrigue|cards_given_back')
}

// the operator, and the register of the lots (dune_lots.js) with somebody to answer to
function itgSwitch(s, p, open) {
  const st = itgLoad(s)
  st.open = open
  itgSave(s, st)
  p.tell(TR(open ? 'itg.on' : 'itg.off'))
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
    itgSwitch(c.source.server, { tell: t => c.source.sendSystemMessage(t) }, open)
    return 1
  }
  const each = (name, words, fn) => {
    let node = C.literal(name)
    words.forEach(w => { node.then(C.literal(w).executes(later((s, p) => fn(s, p, w)))) })
    return node
  }
  const posts = Object.keys(ITG_POSTS)
  e.register(C.literal('dune_intrigue').executes(later(itgCard))
    .then(each('take', posts, itgTakePost)).then(each('leave', posts, itgLeavePost))
    .then(each('say', ITG_WORDS, itgSay)).then(each('play', Object.keys(ITG_CARDS), itgPlayCard))
    .then(C.literal('supply').executes(later(itgSupply))).then(C.literal('lay').executes(later(itgLay)))
    .then(each('give', posts, (s, p, post) => {
      const st = itgNow(s, p, false), q = st ? itgSeat(st, frontId(p), post) : null
      if (q && !q.done) itgReward(s, st, p, q, true)
    }).requires(op))
    .then(C.literal('on').requires(op).executes(gate(true)))
    .then(C.literal('off').requires(op).executes(gate(false)))
    .then(C.literal('state').requires(op).executes(c => { c.source.sendSystemMessage(Text.of(JSON.stringify(itgLoad(c.source.server)).slice(0, 3000))); return 1 }))
    .then(C.literal('reset').requires(op).executes(c => { let s = c.source.server, st = itgNew(); st.open = itgOn(s); itgSave(s, st); return 1 })))
})
