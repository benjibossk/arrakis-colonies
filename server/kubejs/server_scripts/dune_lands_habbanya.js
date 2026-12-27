// Habbanya after the first blow: a captain who gives in during a fight, the enemy House that comes back in three columns,
// the officer who runs with the purse (docs/LIVING_STORY.md, 5.8). Pure rules, as in dune_lands_engine.js: nothing here reads
// the game, and tools/test_lands_habbanya.js plays them. dune_lands_retake.js is the game side.
// Everything is in the saved operation: op.phase (none: the three posts; 2: the columns; 3: the officer), op.queue, op.wait,
// op.foes, op.posts[i].guard. Soldiers are only a view of it, so a restart neither adds nor loses anybody.
const LANDS_BRIBE = 24, LANDS_PARLEY = 8, LANDS_HEAR = 12    // solari, seconds to speak, blocks from the captain
const LANDS_OFFER = 15, LANDS_TIRED = 30                     // seconds he waits after his last man fell, seconds of a talk without anybody
const LANDS_GUARD = 4                                        // men a captain brings: he is one of them
const LANDS_COLUMN = [7, 8, 10], LANDS_GROW = 0.25          // men of each column for one player, more for each further player
const LANDS_COMING = 60, LANDS_NEXT = 35                     // seconds before the first column, before each other one
const LANDS_HOLD = 20, LANDS_GRIP = 45                       // blocks around a post, seconds it stands without a player and with fewer men than the enemy
const LANDS_RUN = 120, LANDS_FLEE = 160                      // seconds and blocks of the officer's flight
const LANDS_PURSE = { caught: 40, away: 20 }                 // solari for each player, on top of the share

const landsRetaking = op => op.phase == 2
const landsRunning = op => op.phase == 3
const landsGuards = op => landsRetaking(op) && op.at >= 0 ? op.posts[op.at].guard || 0 : 0

// ---------- a captain who gives in ----------
// The captains hate each other: the one who follows a captain already won over will not speak
const landsProud = (op, i) => op.fact == 'feud' && op.posts.some((o, k) => o.state == 'turned' && landsNext(k) == i)
// Called each second of an attack on a post, before the end of it is judged. here: the players within LANDS_HEAR of the captain.
// Gives: offer, proud, rallied (post), broken (who, cost), and op.open while the post must not be closed yet
function landsParley(op, here) {
  const out = [], o = op.posts[op.at]
  op.top = Math.max(op.top || 0, op.foes)
  op.open = false
  if (!op.offered && op.foes * 2 <= op.top) {
    op.offered = landsProud(op, op.at) ? 'no' : 'yes'
    op.hears = LANDS_OFFER
    out.push({ what: op.offered == 'yes' ? 'offer' : 'proud', post: op.at })
  }
  if (op.talk) {
    if (here.indexOf(op.talk.who) >= 0) { op.talk.s--; op.talk.idle = 0 } else op.talk.idle++
    if (op.talk.s <= 0) {
      o.state = 'turned'
      o.guard = LANDS_GUARD
      op.foes = 0
      op.signs = {}
      out.push({ what: 'rallied', post: op.at })
      delete op.talk
    } else if (op.talk.idle >= LANDS_TIRED) {
      out.push({ what: 'broken', post: op.at })
      landsUnpaid(op)
      op.offered = 'no'
    } else op.open = true
  } else if (op.offered == 'yes' && op.foes <= 0 && op.hears > 0) { op.hears--; op.open = op.hears > 0 }
  return out
}
// '' or why nobody can speak to him now
const landsMute = op => op.state != 'fight' || op.phase || op.plan != 'fight' || op.at < 0 || op.offered != 'yes' ? 'offer' : op.talk ? 'talking' : ''
const landsSpeak = (op, who) => { op.talk = { who: who, s: LANDS_PARLEY, idle: 0, cost: LANDS_BRIBE } }
// A talk cut short, whatever cut it, gives its price back: op.owed is paid by the game side (landsOwed)
function landsUnpaid(op) {
  if (!op.talk) return
  op.owed = (op.owed || []).concat([{ who: op.talk.who, cost: op.talk.cost }])
  delete op.talk
}
// The end of an attack, and what each new one starts from
function landsHush(op) {
  landsUnpaid(op)
  delete op.offered
  delete op.top
  delete op.hears
  delete op.open
}

// ---------- the columns ----------
const landsColumn = (op, k) => Math.max(3, Math.round(LANDS_COLUMN[k] * (1 + LANDS_GROW * (op.n - 1)) * op.hard))
// The three posts serve the enemy no more: his House comes back for them, the empty ones first
function landsReturn(op) {
  const rank = o => o.state == 'beaten' ? 0 : 1
  if (op.state == 'fight') landsBack(op)
  op.phase = 2
  op.alarm = 0
  op.t = 0 // a new day of fighting: LANDS_LIMIT counts from here
  op.foes = 0
  op.lostPosts = 0
  op.queue = [0, 1, 2].sort((a, b) => rank(op.posts[a]) - rank(op.posts[b]) || a - b)
  op.posts.forEach(o => { o.guard = o.state == 'beaten' ? 0 : LANDS_GUARD })
  op.wait = LANDS_COMING
  op.grip = 0
  if (op.plan != 'fight') landsMuster(op, []) // the House sends its own men to hold what was won without them
  return { what: 'return', post: op.queue[0], s: op.wait }
}
// One second. x: { near: players around, hold: a player on his feet within LANDS_HOLD of the post }
// Gives: column (post, n), kept (post), taken from us: fell (post), next (post, s), flight (post), stuck, back, lost
function landsRetake(op, x) {
  const out = []
  if (op.state != 'fight') {
    if (!x.near || --op.wait > 0) return out
    let k = 3 - op.queue.length
    landsLaunch(op)
    op.at = op.queue[0]
    if (!(op.foes > 0)) op.foes = landsColumn(op, k)
    op.grip = 0
    return [{ what: 'column', post: op.at, n: op.foes }]
  }
  if (!x.near) {
    // the column waits where it stands, and comes again when somebody is back
    if (++op.away >= LANDS_AWAY) { landsBack(op); op.wait = LANDS_NEXT; out.push({ what: 'back' }) }
    return out
  }
  op.away = 0
  op.t++
  landsCount(op)
  const at = op.at, o = op.posts[at], weak = !x.hold && op.men.length + (o.guard || 0) < op.foes
  op.grip = weak ? op.grip + 1 : Math.max(0, op.grip - 1)
  let over = op.foes <= 0 ? 'kept' : op.grip >= LANDS_GRIP ? 'fell' : ''
  if (!over && landsBroken(op)) return [{ what: 'lost' }]
  if (!over) {
    let still = landsStill(op)
    if (still == 'drawn') over = 'kept' // they cannot reach the post: they go home
    else if (still) out.push({ what: still })
  }
  if (!over) return out
  if (over == 'fell') { o.state = 'lost'; o.guard = 0; op.lostPosts++ }
  op.foes = 0
  op.queue.shift()
  landsBack(op)
  out.push({ what: over, post: at })
  if (op.lostPosts >= 2) return out.concat([{ what: 'lost' }])
  if (op.queue.length) { op.wait = LANDS_NEXT; return out.concat([{ what: 'next', post: op.queue[0], s: op.wait }]) }
  landsLaunch(op)
  op.phase = 3
  op.at = at
  op.foes = LANDS_GUARD
  op.run = { t: LANDS_RUN }
  return out.concat([{ what: 'flight', post: at }])
}
// ---------- the officer ----------
// The land is won: only his purse is still to be taken. off: blocks he still has to run. Gives '' | caught | away
function landsFlight(op, off) {
  if (op.run.caught) return 'caught'
  op.run.t--
  return op.run.t <= 0 || off < 8 ? 'away' : ''
}
