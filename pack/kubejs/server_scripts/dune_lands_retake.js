// Habbanya after the first blow, in the world (rules: dune_lands_habbanya.js; docs/LIVING_STORY.md, 5.8): the captain who
// speaks during a fight, the three columns, the officer who runs. Called by dune_lands.js and dune_lands_fight.js.
// This file is read before the engine is used: no rule may be used outside a function.
const LANDS_AHEAD = [28, 20, 12]    // blocks: how far in front of him the officer is sent, the furthest ground that is loaded
const LANDS_ASIDE = 8               // blocks
const LANDS_BEHIND = 28             // blocks: where a column comes from, behind the post it wants
const landsBarred = {}              // player id -> tick of the last blow a soldier gave

// The officer runs far from the posts: whoever follows is still in the operation
const landsReach = op => landsHook(op).reach(op)
const landsView = op => landsHook(op).view(op)
// The post of the moment once the enemy House is back, or -1
const landsPostNow = op => op.phase == 3 || (op.phase == 2 && op.state == 'fight') ? op.at : op.phase == 2 ? op.queue[0] : -1
const landsMid = op => op.pit || landsPosts(op)[op.at]
// Who can hear the captain of the post attacked, on their feet
const landsHearers = (op, near) => op.at < 0 ? [] : near.filter(p => !landsIsDown(op, p) && landsOff(p, landsMid(op)) <= LANDS_HEAR).map(p => frontId(p))
// Where the men stand, as landsAnchor
// While the officer runs, the men stay on the near side of the post: from there they do not strike him down in place of the players
const landsFront = op => op.phase == 3 ? [landsToward(op.pit || landsPosts(op)[op.at], op.site, LANDS_ASIDE), 'hold'] : [op.pit || landsPosts(op)[landsPostNow(op)], op.state == 'fight' ? 'attack' : 'hold']
const landsBehind = op => op.phase == 3 ? op.run.at || landsStartOf(op) : landsToward(landsPosts(op)[op.at], op.site, -LANDS_BEHIND)
const landsStartOf = op => landsToward(landsPosts(op)[op.at], op.site, -LANDS_BEHIND)

// ---------- what the player reads ----------
// Always one line: what to do, and where
function landsGuide(op) {
  if (op.phase == 3) return TR('lnd.do.run')
  const post = landsPostName(landsPostNow(op))
  return op.state == 'fight' ? TR('lnd.do.hold', LANDS_HOLD, post) : TR('lnd.do.brace', post, op.wait)
}
// The desert is part of the operation: said before leaving, never a surprise
function landsDesert(p) {
  p.tell(TR('lnd.sand').color('yellow'))
  const suit = typeof isStillsuit != 'function' || Array.from(['head', 'chest', 'legs', 'feet']).every(k => isStillsuit(p, k) == true)
  p.tell(TR(suit ? 'lnd.heat' : 'lnd.heat.bare').color(suit ? 'yellow' : 'gold')) // never red: a red line is shown apart, and hides the orders sent with it
}
// Said once, when the last soldier is gone
function landsWarnEmpty(op, near) {
  if (op.state == 'fight' && op.empty == 1) near.forEach(p => p.tell(TR('lnd.fight.empty', LANDS_EMPTY).color('red')))
}
function landsWarnAlone(s, near) {
  near.forEach(p => dvTellraw(s, p, [dvButton('lnd.button.retreat', 'gold', '/dune_lands retreat'), ' ', dvButton('lnd.button.stop', 'red', '/dune_lands stop')]))
}

// ---------- the captain ----------
function landsOffer(s, near) {
  near.forEach(p => dvTellraw(s, p, [dvButton('lnd.button.rally', 'gold', '/dune_lands rally', LANDS_BRIBE)]))
}
function landsRally(s, p) {
  const op = landsMine(s, p)
  if (!op || op.land != 'habbanya') return landsNo(p, 'none')
  const no = landsMute(op)
  if (no) return landsNo(p, no == 'talking' ? 'talking' : 'rally')
  if (landsHearers(op, [p]).length == 0) return landsNo(p, 'ear', LANDS_HEAR)
  if (!landsTakes(s, p, { solari: LANDS_BRIBE })) return false
  landsSpeak(op, frontId(p))
  op.hands[frontId(p)] = 1
  landsPut(s)
  landsNear(s, op).forEach(q => q.tell(TR('lnd.fight.talk', String(p.username), LANDS_PARLEY).color('gold')))
  return true
}
// The price of the talks cut short
function landsOwed(s, op) {
  if (!op.owed || !op.owed.length) return
  const due = op.owed
  op.owed = []
  landsPut(s) // struck before it is given: never twice
  due.forEach(q => {
    fieldGive(s, q.who, 'dune:solari', q.cost, 'back.lands_retake')
    let p = frontOnline(s, q.who)
    if (p) p.tell(TR('lnd.owed', q.cost).color('green'))
  })
}

// ---------- the columns ----------
// Read before the first attack, on the page of each plan and on the card: the three posts are only the first half
function landsColumns(p, op) {
  if (op.land != 'habbanya' || op.phase) return
  p.tell(TR('lnd.columns', landsHouse(op.foe), landsColumn(op, 0), landsColumn(op, 1), landsColumn(op, 2)).color('yellow'))
}
function landsComeBack(s, op) {
  const ev = landsReturn(op)
  landsPut(s)
  joueurs(s).filter(p => getFaction(p) == op.house).forEach(p => {
    p.tell(TR('lnd.fight.return', landsHouse(op.foe)).color('red'))
    p.tell(TR('lnd.do.brace', landsPostName(ev.post), ev.s).color('gold'))
    if (landsBrought(op) < LANDS_ORDERS && op.payer == frontId(p)) dvTellraw(s, p, [dvButton('lnd.button.reinforce', 'aqua', '/dune_lands reinforce', LANDS_WORTH)])
  })
}
function landsRetold(s, op, ev, near) {
  const say = (color, key, a, b) => near.forEach(p => p.tell(TR('lnd.' + key, a === undefined ? '' : a, b === undefined ? '' : b).color(color)))
  if (ev.what == 'column') {
    landsBegun(s, op, 'lnd.fight.column', landsPostName(ev.post))
    say('gold', 'do.hold', LANDS_HOLD, landsPostName(ev.post))
  } else if (ev.what == 'next') {
    if (op.lostPosts) say('red', 'fight.last')
    say('gold', 'do.brace', landsPostName(ev.post), ev.s)
  } else if (ev.what == 'flight') {
    say('gold', 'fight.flight')
    say('gold', 'do.run')
  } else if (ev.what == 'kept' || ev.what == 'fell') say(ev.what == 'kept' ? 'green' : 'red', 'fight.' + ev.what, landsPostName(ev.post))
  else {
    if (ev.what == 'stuck') landsPull(op, near)
    say('yellow', 'fight.' + ev.what)
  }
}
// One second of phases 2 and 3, in place of landsErg
function landsAfter(s, op, near) {
  if (op.phase == 3) { landsChase(s, op, near); return }
  const at = landsPosts(op)[landsPostNow(op)], mid = op.pit || at
  // another fight of the server is on: this column waits its turn
  const ready = op.state == 'fight' || op.wait > 1 || !landsHeld(s, op)
  const out = landsRetake(op, { near: ready ? near.length : 0, hold: near.some(p => !landsIsDown(op, p) && landsOff(p, mid) <= LANDS_HOLD) })
  if (out.some(ev => ev.what == 'lost')) {
    out.filter(ev => ev.what == 'fell').forEach(ev => landsRetold(s, op, ev, near))
    landsLost(s, op)
    return
  }
  out.forEach(ev => landsRetold(s, op, ev, near))
  if (out.length) landsPut(s)
  if (op.phase == 3) return
  const i = landsPostNow(op), here = landsPosts(op)[i], name = TO('lnd.post.' + i)
  near.forEach(p => {
    let far = String(Math.round(landsOff(p, op.pit || here)))
    landsMark(s, p, here)
    if (landsIsDown(op, p)) return
    fieldBar(s, [p], op.state != 'fight' ? TJ('lnd.bar.brace', 'gold', name, String(op.wait), far) :
      op.grip > 0 && Number(far) > LANDS_HOLD ? TJ('lnd.bar.slip', 'red', name, String(LANDS_GRIP - op.grip), far) : TJ('lnd.bar.hold', 'red', name, far, String(op.foes), String(landsLeftMen(op) + landsGuards(op))))
  })
}

// ---------- the officer ----------
// The soldier follows op.run: where he is, saved every five seconds
function landsChase(s, op, near) {
  const post = landsPosts(op)[op.at], start = landsStartOf(op)
  if (!op.run.at) op.run.at = { x: Math.floor(start.x), z: Math.floor(start.z) }
  const end = landsFlight(op, LANDS_FLEE - landsOff(op.run.at, post))
  if (end) {
    op.run.caught = end == 'caught'
    near.forEach(p => p.tell(TR('lnd.fight.' + end).color(end == 'caught' ? 'green' : 'yellow')))
    landsWon(s, op)
    return
  }
  near.forEach(p => {
    landsMark(s, p, op.run.at)
    if (!landsIsDown(op, p)) fieldBar(s, [p], TJ('lnd.bar.run', 'gold', String(Math.round(landsOff(p, op.run.at))), String(op.run.t)))
  })
}
function landsOfficer(s, ix, op) {
  const key = landsGroup(op, 'r'), all = fieldGroup(ix, key).theirs
  if (op.phase != 3 || !op.run || !op.run.at || op.run.caught) { all.forEach(en => en.discard()); return }
  all.forEach((en, i) => { if (i > 0) en.discard() })
  const post = landsPosts(op)[op.at], him = all[0]
  if (him) {
    op.run.at = { x: Math.floor(him.x), z: Math.floor(him.z) }
    if (op.run.t % 5 == 0) landsPut(s)
  }
  const ahead = LANDS_AHEAD.map(far => { let n = landsOff(op.run.at, post); return landsToward(post, op.run.at, n + far) }).filter(q => fieldLoaded(s, q.x, q.z))[0]
  if (!ahead) return
  if (him) him.frontOrder('hold', ahead.x, frontHigh(frontLevel(s), Math.floor(ahead.x), Math.floor(ahead.z)), ahead.z, '')
  // the men who went looking for the last enemy come back first (dune_lands_seek.js): they would strike him down before the players
  else if (op.run.t > LANDS_RUN - 8 && fieldGroup(ix, landsGroup(op, 'm')).ours.some(en => landsOff(en, op.run.at) <= LANDS_BEHIND)) return
  else if (landsRoom(ix) > 0 && fieldSummon(s, ix, key, FRONT_CHIEFS[op.foe], 'theirs', op.run.at, ahead, 'hold', '', ',Glowing:1b')) ix.born = (ix.born || 0) + 1
}
// A death in a group that is not the squad: guards of a post, the officer
function landsFellAt(op, part, theirs) {
  if (part == 'r') { if (theirs && op.run) op.run.caught = true; return }
  const o = op.posts[Number(part)]
  if (theirs) landsMurder(op, Number(part))
  else if (op.phase && o && o.guard > 0) o.guard--
}
// How many soldiers show the captain of a post who is with us: himself, and his men where the column comes
const landsShowing = (op, i) => op.phase ? Math.min(op.posts[i].guard || 0, op.phase == 2 && i == landsPostNow(op) ? LANDS_GUARD : 1) : 1

// ---------- the Basin: the squad is dead ----------
function landsFallBack(s, p) {
  const op = landsMine(s, p)
  if (!op || !landsRetreat(op)) return landsNo(p, 'none')
  landsPut(s)
  landsTell(s, op.house, TR('lnd.retreated', String(p.username)).color('yellow'))
  landsCard(s, p)
  return true
}
// Three soldiers around a player strike one after the other, not together: true when this blow does not count
function landsParried(s, p) {
  const id = frontId(p), now = Number(s.tickCount), was = landsBarred[id]
  if (was !== undefined && now >= was && now - was < LANDS_TEMPO) return true
  landsBarred[id] = now
  return false
}
