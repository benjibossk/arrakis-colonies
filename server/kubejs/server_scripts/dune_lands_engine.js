// The lands of the war map, each with its own rule of war (docs/LIVING_STORY.md, 5.8).
//
// HOW TO ADD A LAND. One new file dune_lands_land_<name>.js, first line "// priority: -1" (it loads after this one),
// and one call: landsLand('<war land id>', { ... }). Nothing else in the shared files.
//   Required: prefix ('lnd.xxx', lang keys <prefix>.rule, .unknown, .plan.<p>, .gain.<p>, .risk.<p>, .fact.<f>,
//   .todo.<p>, .go.<p>), plans (3 names, unique among all lands), facts (3, same order: fact i goes against plan i),
//   price { plan: {solari|order|powder|sheet|...} }, held { plan: men }, spots(c) and ways(spots) (the ground).
//   Optional, defaults in LANDS_BASE below: cover, line, more, neighbour, opened, foes, retreat, standing, alive,
//   homes, flags, start, camp, anchor, from, out, aimAt, kinds, source, second (one second of its rule, or nothing
//   happens), stand, state, heard, guide, buttons, after, coin, bounty, dropped, keep, commands, talk, barrel, fell,
//   reach, view, guards, leash, quiet, test. Hooks that read the game are only called by the game files.
// A test of one land loads this file then the land's (tools/test_lands.js shows how); 32 entities at most.
//
// Pure rules: nothing here reads the game, so that tools/test_lands.js can play them. dune_lands.js is the game side.
// Neither land has a page of its own in the wiki export: the names come from the books, these rules are ours.
//
// The Imperial Basin: an open pan under a battery. Nobody crosses it without cover built before the day.
// Habbanya: runners' country. Three posts, three captains: bought, turned, or fought.
// One fact is hidden in every operation. It goes against one of the three plans, at the same place in the list, and
// favours another: tools/test_lands.js plays them all, so that no plan is the right one every time.
const LANDS_RULES = {
  imperial_basin: { plans: ['wall', 'guns', 'feint'], facts: ['shells', 'reserve', 'spotter'] },
  habbanya: { plans: ['pay', 'turn', 'fight'], facts: ['purse', 'feud', 'armed'] }
}
// What is handed over when the plan is chosen. order: an order of levy, three men
const LANDS_PRICE = { wall: { order: 2 }, guns: { order: 2, powder: 8 }, feint: { sheet: 8 }, pay: { solari: 36 }, turn: {}, fight: { order: 2 } }
// Blocks from the battery towards the start, then to the side: where the cover must stand
const LANDS_COVER = { wall: [[45, 0], [30, 0], [15, 0]], guns: [[35, 25]], feint: [[40, 25], [40, -25]] }
const LANDS_START = 60, LANDS_RANGE = 52, LANDS_WIDE = 7   // built columns, two blocks high, that make a full wall
const LANDS_SALVO = 14, LANDS_WARN = 4, LANDS_BOUND = 6    // seconds
const LANDS_LIMIT = 1500, LANDS_AWAY = 60, LANDS_ALIVE = 12 // seconds, seconds, enemies at the same time
const LANDS_BURIED = 6                                     // blocks under the surface: a soldier this deep is lost
const LANDS_STILL = 90                                     // seconds of a fight in which nobody falls: the two sides cannot reach each other
const LANDS_ROUGH = 16, LANDS_LANE = 6                     // blocks: the relief of a place, the half width of a way
const LANDS_CALL = [35, 55], LANDS_CUT = 3, LANDS_RUSH = 45 // seconds: when the help arrives, to cut a signal, before the last post attacks
const LANDS_REST = 8, LANDS_IDLE = 6, LANDS_REPLY = 2      // war days
const LANDS_COIN = 12, LANDS_HIRE = 24, LANDS_LOOK = 12, LANDS_SHARE = 60 // solari
const LANDS_WANTS = { bread: 24, water: 12, sheet: 12 }
// Men left to hold the land: what each plan spares or breaks
const LANDS_HELD = { wall: 10, guns: 8, feint: 12, pay: 10, turn: 10, fight: 9 }

// What a land does when its entry says nothing
const LANDS_BASE = {
  prefix: '', neighbour: '', retreat: false, commands: {}, camp: { angles: [0, 15, -15, 30, -30, 45, -45], base: op => 0 },
  opened: (op, rnd) => { }, foes: op => 0, ways: s => [],
  standing: op => Math.min(18, 14 + 2 * op.n), alive: op => Math.min(16, LANDS_ALIVE - 1 + op.n), // with the guards of a post, never more than LANDS_CROWD
  homes: (spots, site) => spots, flags: op => [{ x: op.site.x, z: op.site.z }], start: op => op.site,
  anchor: op => landsHeldAt(op) || [op.site, op.state == 'fight' ? 'attack' : 'hold'],
  from: (s, op, at) => op.state == 'fight' && op.pit ? landsRear(s, op, at) : at,
  out: op => true, aimAt: op => false, kinds: op => FRONT_FOES[op.foe], source: (s, op, at, from) => landsBeside(s, at, op.pit ? 10 : 24),
  second: (s, op, near) => { }, stand: (s, ix, op) => { }, state: (p, op) => { }, heard: (p, op) => { }, guide: op => null,
  buttons: (op, add) => { }, after: (op, add) => { }, coin: (p, op) => { }, bounty: op => 0, dropped: (s, op) => false, keep: op => true,
  talk: null, build: null, barrel: op => null, fell: (op, part, theirs) => { }, reach: op => 90, view: op => LANDS_FOUND,
  guards: (ix, op) => [], leash: op => LANDS_SHOUT, quiet: op => false, test: (s, op, what) => { },
  died: (op, en, theirs) => { }, begin: null
}
const LANDS_HOOKS = {}
function landsLand(id, hooks) {
  const h = Object.assign({}, LANDS_BASE, hooks)
  LANDS_HOOKS[id] = h
  if (h.plans) LANDS_RULES[id] = { plans: h.plans, facts: h.facts }
  Object.keys(h.price || {}).forEach(k => { LANDS_PRICE[k] = h.price[k] })
  Object.keys(h.held || {}).forEach(k => { LANDS_HELD[k] = h.held[k] })
  Object.keys(h.cover || {}).forEach(k => { LANDS_COVER[k] = h.cover[k] })
  if (h.line) { LANDS_LINE[id] = h.line; LANDS_MORE[id] = h.more || 0 }
}
const landsHook = op => LANDS_HOOKS[op.land] || LANDS_BASE
// The lang key of a land's text: 'rule', 'unknown', or 'plan', 'gain', 'risk', 'fact', 'todo', 'go' with a name
const landsTx = (land, kind, name) => {
  const h = LANDS_HOOKS[land]
  if (h && h.prefix) return h.prefix + '.' + kind + (name ? '.' + name : '')
  return 'lnd.' + kind + '.' + (name || land)
}

const landsNew = () => ({ n: 0, ops: {}, done: {}, answers: {}, dug: {} })
const landsKey = (house, land) => house + '|' + land
const landsTotal = o => Object.keys(o).reduce((a, k) => a + o[k], 0)

// ---------- who holds, who is fought, what is won ----------
// take: the land changes hands; hold: it was ours; pass: its holder is no enemy, or the House holds no land
function landsPrize(st, house, land, foes) {
  const owner = st.own[land]
  if (owner == house) return 'hold'
  return foes.indexOf(owner) >= 0 && WAR_HOUSES[house].levy > 0 ? 'take' : 'pass'
}
// The enemy on the ground: the owner when he can be fought, or else an enemy House with a foothold there.
// foes: warFoes. Truces may empty it: somebody is always found, so that no land is a closed door
function landsFoe(st, house, land, foes) {
  if (st.own[land] != house && foes.indexOf(st.own[land]) >= 0) return st.own[land]
  const all = foes.concat(WAR_HOUSES[house].foes, ['harkonnen', 'corrino']).filter(h => h != house && WAR_HOUSES[h].levy > 0)
  return all[0]
}
// '' or the reason of a refusal
function landsClosed(d, st, house, land) {
  if (!LANDS_RULES[land]) return 'land'
  if (d.ops[house]) return 'one'
  const done = d.done[landsKey(house, land)]
  if (done && st.day >= done.day && st.day < done.day + LANDS_REST) return 'done'
  return ''
}
// n: the players of the House; hard: the difficulty
function landsOpen(d, st, house, land, foe, n, hard, rnd) {
  const rule = LANDS_RULES[land], other = landsHook({ land: land }).neighbour
  const op = { id: ++d.n, house: house, land: land, foe: foe, state: 'plan', plan: '', day: st.day, n: Math.max(1, Math.min(8, n)), hard: hard,
    fact: rule.facts[Math.floor(rnd() * 3)], known: st.own[other] == house, looked: 0, site: null, blocks: [], cover: [0, 0, 0], hired: false,
    paid: {}, men: [], hands: {}, foes: 0, leg: 0, moved: 0, salvo: LANDS_SALVO, t: 0, away: 0, falls: 0, assault: false, alarm: 0, at: -1, sent: false }
  if (d.dug[house] == foe) { op.dug = 3; delete d.dug[house] }
  landsHook(op).opened(op, rnd)
  d.ops[house] = op
  return op
}
const landsSize = (op, base) => Math.max(1, Math.round((base + (op.dug || 0)) * (1 + 0.4 * (op.n - 1)) * op.hard))
function landsGarrison(op) {
  const base = { wall: 8, guns: 12, feint: 5 }[op.plan] || 8
  const more = op.fact == 'reserve' ? { wall: 2, guns: 10, feint: 7 }[op.plan] || 2 : op.fact == 'spotter' && op.plan == 'feint' ? 8 : 0
  return Math.min(48, landsSize(op, base + more))
}

// ---------- the ground ----------
// The places a soldier or a player has to reach, whatever the plan, and the ways between them. site: { x, z, dx, dz }
const landsAt = (c, far, side) => ({ x: c.x + c.dx * far - c.dz * side, z: c.z + c.dz * far + c.dx * side })
const LANDS_POSTS = [[0, -40], [35, 20], [-35, 20]]
const landsSpots = (land, c) => landsHook({ land: land }).spots(c)
// [from, to, both ways]
const landsWays = (land, c) => landsHook({ land: land }).ways(landsSpots(land, c))
// rows: the heights across the way, one row for each block of it. A soldier climbs one block and drops three at most:
// can one who starts in the middle of the first row stand in the middle of the last one?
function landsPass(rows) {
  const wide = rows[0].length, mid = (wide - 1) / 2, step = (a, b) => b - a <= 1 && a - b <= 3
  let ok = rows[0].map((h, i) => Math.abs(i - mid) <= 2)
  for (let k = 0; k < rows.length; k++) {
    let row = rows[k]
    if (k) {
      let old = rows[k - 1], was = ok
      ok = row.map((h, i) => [i - 1, i, i + 1].some(j => was[j] === true && step(old[j], h)))
    }
    for (let i = 1; i < wide; i++) if (ok[i - 1] && step(row[i - 1], row[i])) ok[i] = true
    for (let i = wide - 2; i >= 0; i--) if (ok[i + 1] && step(row[i + 1], row[i])) ok[i] = true
    if (!ok.some(x => x)) return false
  }
  return ok.some((x, i) => x && Math.abs(i - mid) <= 2)
}
// high: (x, z) => height
function landsWalk(high, way) {
  const a = way[0], b = way[1], n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z))), ux = (b.x - a.x) / n, uz = (b.z - a.z) / n, rows = []
  for (let k = 0; k <= n; k++) {
    let row = []
    for (let i = -LANDS_LANE; i <= LANDS_LANE; i++) row.push(high(Math.floor(a.x + ux * k - uz * i), Math.floor(a.z + uz * k + ux * i)))
    rows.push(row)
  }
  return landsPass(rows) && (!way[2] || landsPass(rows.reverse()))
}
// One second of a fight at close quarters. '' | stuck: brought together again | drawn: it changed nothing, the fight stops
function landsStill(op) {
  const mark = op.foes + '/' + op.men.length + '/' + op.falls
  if (op.mark != mark) { op.mark = mark; op.still = 0; op.pulled = false; return '' }
  op.still++
  if (op.still < LANDS_STILL) return ''
  op.still = 0
  if (op.pulled) return 'drawn'
  op.pulled = true
  return 'stuck'
}

// ---------- the plan and its stores ----------
// ---------- the reserve ----------
// What the House sends on its own, what each order brought adds, and how much each further player raises the whole
// The Basin has none yet: with one, its plans no longer differ (the tables of tools/test_lands.js); it comes with its new course
const LANDS_LINE = { habbanya: 12 }, LANDS_MORE = { habbanya: 0.08 }
const LANDS_WORTH = 3, LANDS_ORDERS = 6                      // men for one order, orders at most
const LANDS_FEED = 3, LANDS_FALL = 2, LANDS_EMPTY = 30       // seconds for one man of the reserve, men lost with a fallen player, seconds with nobody
// Only the plans that are paid in men have soldiers of the House, until its enemy comes back (dune_lands_habbanya.js)
const landsFed = op => !!(LANDS_LINE[op.land] && LANDS_PRICE[op.plan] && (LANDS_PRICE[op.plan].order || op.phase))
const landsBrought = op => ((op.paid && op.paid.order) || 0) + (op.extra || 0)
const landsForce = op => landsFed(op) ? Math.round((LANDS_LINE[op.land] + LANDS_WORTH * landsBrought(op)) * (1 + LANDS_MORE[op.land] * (op.n - 1))) : 0
const landsStanding = op => landsHook(op).standing(op)
const landsAlive = op => landsHook(op).alive(op)
const landsSquad = op => FRONT_SQUADS[op.house] || FRONT_SQUADS.mercenary
const landsLeftMen = op => op.men.length + (op.reserve || 0)
// The roster of a plan: what the orders bring first, the House's own after them, as many standing as the field takes.
// The dead of this operation stay dead, whatever the plan
function landsMuster(op, brought) {
  const squad = landsSquad(op), all = Math.max(0, landsForce(op) - (op.lost || 0)), roster = []
  for (let i = 0; i < all; i++) roster.push(i < brought.length ? brought[i] : squad[i % squad.length])
  op.men = roster.slice(0, landsStanding(op))
  op.reserve = all - op.men.length
}
// One more order during the preparation: its men join the reserve
function landsReinforced(op) {
  if (!landsFed(op) || op.state != 'work' || landsBrought(op) >= LANDS_ORDERS) return false
  const was = landsForce(op)
  op.extra = (op.extra || 0) + 1
  op.reserve = (op.reserve || 0) + landsForce(op) - was
  return true
}
// Called once a second: one man of the reserve takes a free place every LANDS_FEED seconds
function landsFeed(op) {
  if (!(op.reserve > 0) || op.men.length >= landsStanding(op)) { op.feed = 0; return false }
  op.feed = (op.feed || 0) + 1
  if (op.feed < LANDS_FEED) return false
  const squad = landsSquad(op)
  op.feed = 0
  op.fed = (op.fed || 0) + 1
  op.reserve--
  op.men.push(squad[(op.fed - 1) % squad.length])
  return true
}
// A player brought down: two men are lost with them, of the reserve first, then of those who stand
function landsFallen(op) {
  const n = Math.min(LANDS_FALL, landsLeftMen(op)), kept = Math.min(n, op.reserve || 0)
  op.falls++
  op.reserve = (op.reserve || 0) - kept
  op.men.length = op.men.length - (n - kept)
  op.lost = (op.lost || 0) + n
  return n
}
const landsCount = op => { op.empty = landsFed(op) && !landsLeftMen(op) && !landsGuards(op) ? (op.empty || 0) + 1 : 0 }

// What comes back when a plan is changed or given up: stores as they are, and the orders in the share of the men still there
function landsRefund(op) {
  const out = {}
  Object.keys(op.paid).forEach(k => { if (k != 'order' && op.paid[k] > 0) out[k] = op.paid[k] })
  const orders = landsFed(op) ? Math.min(landsBrought(op), Math.floor(landsBrought(op) * landsLeftMen(op) / Math.max(1, landsForce(op)))) : Math.min(landsBrought(op), Math.floor(op.men.length / LANDS_WORTH))
  if (orders) out.order = orders
  return out
}
// men: the troops the orders bring. Before the operation only
function landsChoose(op, plan, men) {
  if (LANDS_RULES[op.land].plans.indexOf(plan) < 0 || op.state == 'fight') return false
  op.plan = plan
  op.state = 'work'
  op.paid = Object.assign({}, LANDS_PRICE[plan])
  op.extra = 0
  op.empty = 0
  if (landsFed(op)) landsMuster(op, men)
  else { op.men = men.slice(); op.reserve = 0 }
  op.cover = [0, 0, 0]
  op.hired = false
  op.leg = 0
  op.woken = false
  op.alone = false
  delete op.staged
  op.foes = landsHook(op).foes(op)
  return true
}
// The best that is seen of a cover: what the player built, or the shallow holes of hired diggers
const landsShelter = (op, i) => Math.max(op.cover[i] || 0, op.hired ? 0.5 : 0)
function landsReady(op) {
  const list = LANDS_COVER[op.plan] || []
  return list.length ? list.reduce((a, c, i) => a + landsShelter(op, i), 0) / list.length : 0
}

// ---------- the Imperial Basin ----------
// What a wall is worth under these guns
const landsShells = op => op.fact == 'shells' ? 0.4 : op.fact == 'spotter' ? 0.8 : 1
// Do the guns fire on the men who cross?
function landsAimed(op, rnd) {
  if (op.assault) return false
  if (op.plan == 'guns') return landsShelter(op, 0) < 0.5
  if (op.plan == 'feint') return rnd() < (op.fact == 'spotter' ? 0.9 : 1 - 0.85 * landsReady(op))
  return true
}
function landsLaunch(op) {
  op.state = 'fight'
  // nobody looks at false positions that are not there: they all wait at the battery. Once only, or each new start would add to them
  if (op.plan == 'feint' && !op.woken) {
    op.woken = true
    op.foes += Math.round(10 * (1 - landsReady(op)) * (1 + 0.4 * (op.n - 1)) * op.hard)
  }
  delete op.paid.powder // used on the day: only a purse still comes back
  delete op.paid.sheet
  op.leg = 0
  op.moved = op.t
  op.salvo = LANDS_SALVO
  op.waits = false
  op.away = 0
  op.assault = false
  op.mark = ''
  op.empty = 0
  op.fought = true
  delete op.pit
}
// The operation is broken off: the dead stay dead on both sides
function landsBack(op) {
  landsHush(op)
  op.state = 'work'
  op.leg = 0
  op.away = 0
  op.assault = false
  op.at = -1
  op.signs = {}
  op.side = -1
  delete op.rush
  delete op.pit
}
// One second. x: { near, leg (0 to 3, the furthest cover where a player stands), close (a player at the battery) }
// Gives what happened: warn, salvo (aimed, lost), bound, wait (the squad lets the shells fall first), assault, stuck, drawn, back, won, lost
function landsCross(op, x, rnd) {
  const out = []
  if (!x.near) {
    if (++op.away >= LANDS_AWAY) { landsBack(op); out.push({ what: 'back' }) }
    return out
  }
  op.away = 0
  op.t++
  landsCount(op)
  if (op.assault) {
    if (op.foes <= 0) out.push({ what: 'won' })
    else {
      let still = landsStill(op)
      if (still) out.push({ what: still })
      if (still == 'drawn') { landsBack(op); return out }
    }
  } else {
    if (x.leg > op.leg && op.t - op.moved >= LANDS_BOUND) {
      // behind walls, nobody leaves when the shells would fall before the next wall: said once, then they go after the shells
      if (op.plan != 'wall' || op.salvo > LANDS_BOUND) { op.leg++; op.moved = op.t; op.waits = false; out.push({ what: 'bound', leg: op.leg }) }
      else if (!op.waits) { op.waits = true; out.push({ what: 'wait' }) }
    }
    op.salvo--
    if (op.salvo == LANDS_WARN) out.push({ what: 'warn' })
    if (op.salvo <= 0) {
      op.salvo = LANDS_SALVO
      let aimed = landsAimed(op, rnd), lost = 0
      if (aimed && op.leg > 0) {
        let safe = op.t - op.moved < LANDS_BOUND || op.plan != 'wall' ? 0 : landsShelter(op, op.leg - 1) * landsShells(op)
        op.men = op.men.filter(m => { let hit = rnd() < 0.6 * (1 - safe); if (hit) lost++; return !hit })
        op.lost = (op.lost || 0) + lost
      }
      out.push({ what: 'salvo', aimed: aimed, lost: lost })
    }
    if (x.close && (op.leg >= 3 || !op.men.length || op.plan == 'feint')) { op.assault = true; out.push({ what: 'assault' }) }
  }
  // the squad is dead: said once, and from then on two falls of the players, not those of before
  if (!op.men.length && !op.alone && op.foes > 0 && LANDS_PRICE[op.plan].order) { op.alone = true; op.falls = 0; out.push({ what: 'alone' }) }
  if (!out.some(e => e.what == 'won') && landsBroken(op)) out.push({ what: 'lost' })
  return out
}
// The Basin, the squad dead: the players fall back. The walls stay in the world, the plan is chosen and paid again
function landsRetreat(op) {
  if (!landsHook(op).retreat || op.state != 'fight' || !op.alone) return false
  landsBack(op)
  op.state = 'plan'
  op.plan = ''
  op.paid = {}
  op.foes = 0
  op.falls = 0
  op.t = 0
  op.alone = false
  return true
}
// Nobody is left to go on: nobody standing nor in reserve for half a minute, or the day is over. A plan without soldiers of
// the House ends as before, when the players fell too often
const landsBroken = op => op.t >= LANDS_LIMIT || (landsFed(op) ? (op.empty || 0) >= LANDS_EMPTY : !op.men.length && op.falls >= (op.plan == 'feint' ? 3 : 2))

// ---------- Habbanya ----------
// after: the captain who must come over first (-1: he can be the first). One of the three sells twice.
function landsCaptains(op, rnd) {
  const order = [0, 1, 2], wants = Object.keys(LANDS_WANTS), crook = Math.floor(rnd() * 3)
  const mix = list => { for (let i = list.length - 1; i > 0; i--) { let j = Math.floor(rnd() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t } }
  mix(order)
  mix(wants)
  op.posts = order.map((x, i) => ({ state: 'held', want: wants[i], after: -1, crook: i == crook, cheated: false, met: false, foes: 0 }))
  order.forEach((i, k) => { op.posts[i].after = k ? order[k - 1] : -1 })
  op.last = order[2]
  op.lie = 1 + Math.floor(rnd() * 2)
}
const landsNext = i => (i + 1) % 3
// What captain i says he lacks himself, and what he says the next one lacks. The one who sells twice is wrong both times:
// his words clash with those of both others, and the two honest captains agree with each other
function landsWord(op, i) {
  const all = Object.keys(LANDS_WANTS), o = op.posts[i], told = w => o.crook ? all[(all.indexOf(w) + (op.lie || 1)) % 3] : w
  return { self: told(o.want), next: told(op.posts[landsNext(i)].want) }
}
const landsLeft = op => (op.posts || []).filter(o => o.state == 'held').length
function landsMeet(op, i) {
  op.posts[i].met = true
  if (op.posts.filter(o => o.met).length < 2 || op.known) return false
  op.known = true
  return true
}
const landsCoin = op => LANDS_COIN * (op.fact == 'purse' ? 2 : 1)
// bought, follows (the one who sells twice comes for nothing when he is alone), cheated, short, gone
function landsBuy(op, i) {
  const o = op.posts[i], price = landsCoin(op)
  if (o.state != 'held') return 'gone'
  if (o.crook && landsLeft(op) == 1) { o.state = 'bought'; return 'follows' }
  if ((op.paid.solari || 0) < price) return 'short'
  op.paid.solari -= price
  if (o.crook) { o.cheated = true; op.alarm++; return 'cheated' }
  o.state = 'bought'
  return 'bought'
}
// The last of the chain wants three times as much when the captains hate each other; hungry ones take half
const landsWants = (op, i) => LANDS_WANTS[op.posts[i].want] * (op.fact == 'feud' && i == op.last ? 3 : op.fact == 'purse' ? 0.5 : 1)
// have: how many of the thing the player carries. turned, early, short, gone
function landsTurn(op, i, have) {
  const o = op.posts[i]
  if (o.state != 'held') return 'gone'
  if (o.after >= 0 && op.posts[o.after].state == 'held') { op.alarm++; return 'early' }
  if (have < landsWants(op, i)) return 'short'
  o.state = 'turned'
  return 'turned'
}
// A post is attacked. Five seconds later each other post still held lights a signal, unless the captains hate each other;
// its three men arrive later, except if a player reaches the signal first: the post is not taken while help is on its way.
// The last post waits for nobody: it attacks
function landsAttack(op, i) {
  if (op.state != 'work' || op.posts[i].state != 'held') return false
  landsLaunch(op)
  op.at = i
  op.sent = false
  op.rushed = false
  op.signs = {}
  op.side = -1
  op.began = op.t
  op.foes = landsSize(op, op.fact == 'armed' ? 11 : 6)
  landsHush(op)
  return true
}
// One second of peace while the last post alone is held: true when its men come. The player may attack first
function landsRush(op) {
  if (op.plan != 'fight' || op.state != 'work' || op.alarm >= 2 || landsLeft(op) != 1) return false
  op.rush = (op.rush === undefined ? LANDS_RUSH : op.rush) - 1
  if (op.rush > 0) return false
  let last = 0
  op.posts.forEach((o, i) => { if (o.state == 'held') last = i })
  landsAttack(op, last)
  op.rushed = true
  return true
}
// Twice too much noise: men come for the players
// kind: the troop of the captains already won over, who stand beside the players
function landsHunt(op, kind) {
  if (op.alarm < 2 || op.state != 'work') return false
  op.alarm = 0
  landsLaunch(op)
  op.at = -1
  op.began = op.t
  op.foes = landsSize(op, 5)
  if (op.plan != 'fight') op.men = op.posts.filter(o => o.state == 'bought' || o.state == 'turned').map(o => kind)
  return true
}
// One second of a fight in Habbanya. x: { near, at (the posts where a player stands) }
// Gives: sign (posts), cut (post), help (n, post), taken (post), clear, stuck, drawn, back, lost, and those of landsParley.
// With no post left to the enemy, the operation goes on: landsReturn
function landsBrawl(op, x) {
  if (!x.near) {
    if (++op.away < LANDS_AWAY) return []
    landsBack(op)
    if (op.plan != 'fight') op.men = []
    return [{ what: 'back' }]
  }
  op.away = 0
  op.t++
  landsCount(op)
  const out = [], hunt = op.at < 0
  if (!hunt && !op.sent && op.t - op.began >= 5) {
    op.sent = true
    op.signs = op.signs || {} // a fight saved before there were signals
    let from = op.fact == 'feud' ? [] : [0, 1, 2].filter(i => i != op.at && op.posts[i].state == 'held')
    from.forEach((i, k) => { op.signs[i] = { due: op.began + LANDS_CALL[k], cut: 0 } })
    if (from.length) out.push({ what: 'sign', posts: from })
  }
  Object.keys(op.signs || {}).forEach(i => {
    let q = op.signs[i]
    q.cut = (x.at || []).indexOf(Number(i)) >= 0 ? q.cut + 1 : 0
    if (q.cut >= LANDS_CUT) { delete op.signs[i]; out.push({ what: 'cut', post: Number(i) }) }
    else if (op.t >= q.due) { delete op.signs[i]; op.foes += 3; op.side = Number(i); out.push({ what: 'help', n: 3, post: Number(i) }) }
  })
  if (!hunt && op.plan == 'fight') landsParley(op, x.hear || []).forEach(ev => out.push(ev))
  let due = Object.keys(op.signs || {}).length > 0
  if (op.foes <= 0 && !due && !op.open) {
    if (hunt) out.push({ what: 'clear' })
    else if (op.posts[op.at].state == 'held') { op.posts[op.at].state = 'beaten'; out.push({ what: 'taken', post: op.at }) }
    landsBack(op)
    if (op.plan != 'fight') op.men = []
  } else if (landsBroken(op)) out.push({ what: 'lost' })
  else {
    let still = op.foes > 0 ? landsStill(op) : ''
    if (still) out.push({ what: still })
    if (still == 'drawn') { landsBack(op); if (op.plan != 'fight') op.men = [] }
  }
  return out
}
// A captain struck down while nobody was at war: his post scatters, and the whole erg hears it.
// Before any plan, it is the plan: a fight, without the men that nobody paid for
function landsMurder(op, i) {
  if (op.posts[i].state != 'held') return
  if (op.state == 'plan') {
    landsChoose(op, 'fight', [])
    op.paid = {}
    landsMuster(op, [])
  }
  op.posts[i].state = 'beaten'
  op.alarm = 2
}

// ---------- the end, and what the leader answers ----------
// st changes as after a front that is won or lost (frontClose), never in another way. busy: a front stands on this land
function landsSettle(d, st, op, won, prize, busy) {
  delete d.ops[op.house]
  if (!won) { // kept for the play log: a defeat is not the same as an operation given up
    if (!d.lost) d.lost = {}
    d.lost[landsKey(op.house, op.land)] = op.id
    return
  }
  d.done[landsKey(op.house, op.land)] = { day: st.day, plan: op.plan }
  if (prize == 'take' && !busy) { warTake(st, op.land, op.house); st.men[op.land] = LANDS_HELD[op.plan] }
  if (prize == 'hold') st.men[op.land] = Math.min(24, st.men[op.land] + Math.round(LANDS_HELD[op.plan] / 2))
  warAim(st, op.house, 3)
  warAim(st, op.foe, -2)
  d.answers[landsKey(op.house, op.land)] = { house: op.house, land: op.land, foe: op.foe, day: st.day + 1, state: 'wait' }
}
// bold: strikes back; greedy: makes an offer; patient: digs in elsewhere
function landsTemper(t) {
  return t.bold >= t.greedy && t.bold >= t.patient ? 'strike' : t.greedy >= t.patient ? 'offer' : 'dig'
}
const LANDS_ASK = { strike: { order: 1 }, offer: {}, dig: { powder: 8 } }
// One war day. temper: h => his temper. Gives [{ what: told | over, answer }]
function landsTurnDay(d, st, temper) {
  const out = []
  Object.keys(d.answers).forEach(key => {
    let a = d.answers[key]
    if (a.day > st.day + LANDS_REPLY) a.day = st.day // a new war counts its days from the start
    if (a.state == 'wait' && st.day >= a.day) {
      a.state = 'told'
      a.kind = landsTemper(temper(a.foe))
      a.day = st.day + LANDS_REPLY
      out.push({ what: 'told', answer: a })
    } else if (a.state == 'told' && st.day >= a.day) {
      delete d.answers[key]
      if (a.kind == 'strike' && st.own[a.land] == a.house) st.men[a.land] = Math.max(1, st.men[a.land] - 4)
      if (a.kind == 'dig') d.dug[a.house] = a.foe
      out.push({ what: 'over', answer: a })
    }
  })
  return out
}
// The answers a House can act on now
const landsTold = (d, house) => Object.keys(d.answers).map(k => d.answers[k]).filter(a => a.house == house && a.state == 'told')
// The House acts on it. Gives the solari it is paid, or -1
function landsAccept(d, st, a) {
  const key = landsKey(a.house, a.land), ours = st.own[a.land] == a.house
  if (!d.answers[key] || d.answers[key].state != 'told') return -1
  delete d.answers[key]
  if (a.kind == 'strike' && ours) st.men[a.land] = Math.min(24, st.men[a.land] + 3)
  if (a.kind == 'offer' && ours) st.men[a.land] = Math.max(1, st.men[a.land] - 4)
  return a.kind == 'offer' ? 40 : 0
}
// Nobody came for days: struck off, with the stores given back by the game side
const landsIdle = (d, st) => Object.keys(d.ops).map(h => d.ops[h]).filter(op => op.state != 'fight' && (st.day >= op.day + LANDS_IDLE || st.day < op.day))

// ---------- the Imperial Basin, as an entry of the table ----------
landsLand('imperial_basin', {
  neighbour: 'habbanya', retreat: true, foes: op => landsGarrison(op),
  spots: c => [[0, 0], [15, 0], [30, 0], [45, 0], [LANDS_START, 0], [35, 25], [40, 25], [40, -25], [-10, 0]].map(q => landsAt(c, q[0], q[1])),
  ways: s => [[s[4], s[0], false], [s[4], s[6], false], [s[4], s[7], false], [s[8], s[0], false]],
  homes: (spots, site) => [site, spots[4]], start: op => landsPoint(op, LANDS_START, 0),
  camp: { angles: [0, 15, -15, 30, -30, 45, -45], base: op => Math.atan2(op.site.dz, op.site.dx) * 180 / Math.PI },
  anchor: op => {
    const held = landsHeldAt(op)
    if (held) return held
    if (op.assault) return [op.site, 'attack']
    if (op.leg == 0) return [landsPoint(op, LANDS_START, 0), 'hold']
    return [landsPoint(op, op.plan == 'wall' ? LANDS_COVER.wall[op.leg - 1][0] : LANDS_START - 15 * op.leg, 0), 'hold']
  },
  // they come from the start of the pan, or from where the players are: never out of thin air at the battery
  from: (s, op, at) => op.state == 'fight' && op.pit ? landsRear(s, op, at) : op.assault ? landsPoint(op, 15, 0) : at,
  out: op => !!op.assault, aimAt: op => true, source: (s, op, at, from) => op.pit ? landsBeside(s, at, 10) : landsPoint(op, -10, 0),
  second: (s, op, near) => landsBasin(s, op, near),
  state: (p, op) => p.tell(TR('lnd.ready', Math.round(landsReady(op) * 100), landsLeftMen(op), op.foes).color('gray')),
  buttons: (op, add) => { add('launch', 'gold', 'launch'); if (!op.hired) add('hire', 'aqua', 'hire', LANDS_HIRE) }
})
