// priority: 1
// The ladder of power: one list of eight steps, from newcomer to Emperor, that reads what the other systems already
// record (missions, colonies, villages, victories, war goals, the story of the House). Nothing here is earned twice.
// Rules without a single game call, tested by tools/test_ladder.js. The game: dune_ladder.js. Texts: dune.lad.

// Every number of the ladder is here, and nowhere else.
const LAD = {
  colonies: 5,        // colonies that make the head of a House, each with a town hall of level `hall`...
  hall: 3,            // ...counted over the player and the allies of the same House (ladCount)
  more: 1,            // villages a region master may lead above the limit of dune_villages_engine.js. A player owns one colony
                      // at most (MineColonies): alone, it takes 1 + 3 + 1 to reach the five colonies
  away: 14,           // real days without the head of the House after which the title goes to the heir
  closed: 1,          // real days: a server closed for longer than this was closed to everybody, and that time does not count
  rival: 7,           // game days after asking to be the heir from which a rival may challenge a head who is present
  envoy: 6,           // missions that are worth the victories of an officer: the way of those who do not fight
  friend: 30,         // standing at which another House is an ally of the throne
  walls: 3,           // sieges won that are worth the audience, for those the Emperor will not receive
  pay: { 2: 50, 3: 100, 4: 200, 5: 400, 6: 600, 7: 1000, 8: 2000 },   // solari, once for each step and player
  need: {
    1: {},
    2: { oath: 1, missions: 2, citizens: 8, guards: 2 },
    3: { village: 1 },
    4: { citizens: 16, guards: 5, victories: 2 },
    5: { villages: 3, citizens: 24, guards: 9 },
    6: { aim: 1, named: 1 },
    7: { last: 1, colonies: 5 },   // colonies: written again below from LAD.colonies
    8: { audience: 1, guild: 3, spice: 256, allies: 2, army: 25 }
  }
}
LAD.need[7].colonies = LAD.colonies
// The seventh step once the great battle is open (f.city, dune_greatbattle.js): a capital taken by war and three towns of
// different specialities, in place of the colonies. Who already holds the title is never asked again
LAD.city = { last: 1, capital: 1, towns: 3 }
const LAD_OWN = 6     // the last step a player climbs alone: 7 is the title of the House, 8 is the recognised claim to the throne
// posts of a House, one holder each, given by its head. The first free one goes to the loser of a challenge
const LAD_POSTS = ['warmaster', 'mentat', 'spicemaster', 'swordmaster', 'heir', 'counsellor']
// posts of the older saves, no longer given: who holds one keeps it until they receive another
const LAD_OLD = ['assassin', 'governor']
const LAD_HELD = LAD_POSTS.concat(LAD_OLD)
// borne at the end of the name (dune_titles_engine.js reads them as story flags)
const LAD_FLAGS = { 3: 'lad_chief', 5: 'lad_region', 6: 'lad_heir', 7: 'lad_head' }

// the title of each step, House by House: dune.lad.title.<id>
const LAD_TITLES = {
  atreides: ['recruit', 'guard', 'provost', 'assassins', 'siridar', 'na_duke', 'duke', 'emperor'],
  harkonnen: ['recruit', 'guard', 'steward', 'assassins', 'siridar', 'na_baron', 'baron', 'emperor'],
  corrino: ['recruit', 'levenbrech', 'bator', 'bashar', 'burseg', 'caid', 'count', 'emperor'],
  fremen: ['wali', 'warrior', 'deputy', 'fedaykin', 'naib', 'successor', 'tribes', 'emperor'],
  smugglers: ['ferryman', 'raider', 'factor', 'henchman', 'captain', 'right_hand', 'network', 'emperor'],
  bene_gesserit: ['acolyte', 'sister', 'resident', 'truthsayer', 'reverend', 'rectress', 'superior', 'kingmaker']
}
function ladTitle(h, n, era) {
  if (!LAD_TITLES[h]) return 'newcomer'
  const id = LAD_TITLES[h][Math.max(1, Math.min(8, n)) - 1]
  return id == 'fedaykin' && era < 2 ? 'champion' : id   // no Fedaykin before Muad'Dib (dune_ranks_engine.js)
}

// ---------- what a step asks ----------
const ladNum = n => Number(n) || 0
// The facts, read by ladFacts (dune_ladder.js) -> the conditions of a step: { id, ok, a: what the text says }
function ladNeeds(n, f) {
  const need = n == 7 && f.city ? LAD.city : LAD.need[n] || {}
  return Object.keys(need).map(id => {
    const want = need[id]
    if (id == 'victories') return { id: id, ok: ladNum(f.victories) >= want || ladNum(f.missions) >= LAD.envoy, a: [ladNum(f.victories), want, ladNum(f.missions), LAD.envoy] }
    if (id == 'audience') return f.foe ? { id: 'walls', ok: ladNum(f.sieges) >= LAD.walls, a: [ladNum(f.sieges), LAD.walls] } : { id: id, ok: !!f.audience, a: [] }
    const have = id == 'village' ? ladNum(f.villages) : ladNum(f[id])
    return { id: id, ok: have >= want, a: id == 'colonies' ? [have, want, LAD.hall] : id == 'allies' ? [have, want, LAD.friend] : [have, want] }
  })
}
const ladMissing = (n, f) => ladNeeds(n, f).filter(x => !x.ok)
const ladReady = (n, f) => ladMissing(n, f).length == 0

// ---------- the player: { h: House, lv: step climbed, ask: day they asked to be the heir, paid: last step paid } ----------
function ladRead(raw, h) {
  let st = null
  try { st = JSON.parse(String(raw || '') || 'null') } catch (err) { st = null }
  if (!st || typeof st != 'object') st = {}
  const same = !!h && st.h == h     // another House: the climb starts over, what was paid stays paid
  return { h: h || '', lv: same ? Math.max(1, Math.min(LAD_OWN, ladNum(st.lv))) : 1, ask: same ? ladNum(st.ask) : 0, paid: ladNum(st.paid) }
}
// A step climbed is kept for good: a colony lost or a new cycle of the war takes nothing back. -> the steps climbed now
function ladRise(st, f) {
  const up = []
  while (st.h && st.lv < LAD_OWN && ladReady(st.lv + 1, f)) { st.lv++; up.push(st.lv) }
  return up
}
function ladOwed(st, n) {
  if (n <= st.paid) return 0
  st.paid = n
  return ladNum(LAD.pay[n])
}

// ---------- the Houses: { House: { head: {id, name, day, seen}, posts: {post: {id, name}}, fight: {from, to, day}, throne: {id, name, day}, past: {id: {by, post}} } } ----------
function ladHouse(all, h) {
  const H = all[h] || (all[h] = {})
  if (!H.posts) H.posts = {}
  return H
}
// Who left the House holds nothing there any more. sworn(id): their House, '' when nobody knows
function ladPurge(H, h, sworn) {
  const gone = x => { const now = x ? sworn(x.id) : ''; return !!now && now != h }
  let n = 0
  ;['head', 'throne'].forEach(k => { if (gone(H[k])) { delete H[k]; n++ } })
  Object.keys(H.posts).forEach(k => { if (gone(H.posts[k])) { delete H.posts[k]; n++ } })
  if (H.fight && (!H.head || H.head.id != H.fight.to.id || gone(H.fight.from))) { delete H.fight; n++ }
  return n > 0
}
const ladIsHead = (H, id) => !!H.head && H.head.id == id
const ladPostOf = (H, id) => LAD_HELD.filter(k => H.posts[k] && H.posts[k].id == id)[0] || ''
function ladLeavePosts(H, id) { LAD_HELD.forEach(k => { if (H.posts[k] && H.posts[k].id == id) delete H.posts[k] }) }
// the step shown: the title of the House and the claim to the throne are held, not climbed
const ladStep = (st, H, id) => (!ladIsHead(H, id) ? st.lv : H.throne && H.throne.id == id ? 8 : 7)

// ---------- the absence of the head, on the real clock: head.seen is the last time they were connected, in ms ----------
const LAD_DAY = 86400000
// beat: the last time this ran, 0 the first time. on(id): is this player connected? -> something to save
// A head without `seen` (a save older than this rule) counts from now: nobody loses a title on the day of the update
function ladClock(all, now, beat, on) {
  const shut = beat > 0 && now - beat > LAD.closed * LAD_DAY ? now - beat : 0
  let n = 0
  Object.keys(all).forEach(h => {
    const k = all[h].head
    if (!k) return
    const was = ladNum(k.seen), seen = !was || on(k.id) ? now : Math.min(now, was + shut)
    if (seen == was || (shut == 0 && seen > was && was > 0 && seen - was < 600000)) return   // written every ten minutes at most
    k.seen = seen
    n++
  })
  return n > 0
}
// real days before the heir takes the title, 0 when the time has come
const ladLeft = (H, now) => (!H.head || !H.head.seen ? LAD.away : Math.max(0, Math.ceil((H.head.seen + LAD.away * LAD_DAY - now) / LAD_DAY)))
const ladSilent = (H, now) => !!H.head && ladLeft(H, now) == 0

// Named heir by the head of the House, or by the House itself when it has no head, or when the head is gone
function ladNamed(st, H, id, now) {
  if (H.posts.heir && H.posts.heir.id == id) return true
  return st.ask > 0 && (!H.head || ladSilent(H, now))
}
// The head is gone: the heir takes the title, and without an heir the first connected player who asked to be one.
// The old head takes the first free post and hears of it when they come back (H.past). -> { lost, post }, or null
function ladSucceed(st, H, who, day, now) {
  const heir = H.posts.heir
  if (!ladSilent(H, now) || H.fight || ladIsHead(H, who.id) || (heir ? heir.id != who.id : !(st.ask > 0))) return null
  const lost = { id: H.head.id, name: H.head.name }
  delete H.head
  delete H.throne
  ladTake(H, who, day)
  H.head.seen = now
  const post = LAD_POSTS.filter(k => !H.posts[k])[0] || ''
  if (post) ladGive(H, post, lost)
  if (!H.past) H.past = {}
  H.past[lost.id] = { by: who.name, post: post }
  return { lost: lost, post: post }
}
// the first who meets the conditions takes the title; nobody else can, as long as it is held
function ladTake(H, who, day) {
  if (H.head) return false
  H.head = { id: who.id, name: who.name, day: day }
  delete H.lapse
  ladLeavePosts(H, who.id)
  return true
}
// H.lapse = { id, day }: the Emperor took the title back from id (dune_tribute.js). May this one, the heir, take it as it is?
const ladLapse = (H, id) => !H.head && !!H.lapse && !!H.posts.heir && H.posts.heir.id == id
function ladGive(H, post, who) {
  if (LAD_POSTS.indexOf(post) < 0 || ladIsHead(H, who.id)) return false
  ladLeavePosts(H, who.id)      // one post each
  H.posts[post] = { id: who.id, name: who.name }
  return true
}

// ---------- the challenge ----------
// what a rival still misses: everything but the capital, since the head holds it and the battle is fought for it
const ladRival = f => ladMissing(7, f).filter(x => x.id != 'capital')
// Why `from` cannot challenge the head of their House, '' when they can
// A rival is the heir, or a region master who asked LAD.rival game days ago: a head who is present names nobody, and is challenged
const ladContender = (st, f) => st.lv >= LAD_OWN || (st.lv == LAD_OWN - 1 && !!f.aim && st.ask > 0 && ladNum(f.day) + 1 - st.ask >= LAD.rival)
const ladNoFight = (H, id, st, f) => (!H.head ? 'free' : H.head.id == id ? 'self' : H.fight ? 'busy' : !ladContender(st, f) || ladRival(f).length ? 'step' : '')
function ladOpenFight(H, from, day) {
  H.fight = { from: { id: from.id, name: from.name }, to: { id: H.head.id, name: H.head.name }, day: day }
  return H.fight
}
// The result: the winner has the title, the loser keeps their colonies and takes a post. winner '' : nobody won, nothing changes
function ladCloseFight(H, winner, day) {
  const g = H.fight
  if (!g || (winner && winner != g.from.id && winner != g.to.id)) return null
  delete H.fight
  if (!winner) return { won: null, lost: null, post: '' }
  const won = winner == g.from.id ? g.from : g.to, lost = winner == g.from.id ? g.to : g.from
  if (!ladIsHead(H, won.id)) {
    H.head = { id: won.id, name: won.name, day: day }
    delete H.throne
    ladLeavePosts(H, won.id)
  }
  const post = ladPostOf(H, lost.id) || LAD_POSTS.filter(k => !H.posts[k])[0] || LAD_POSTS[0]
  ladGive(H, post, lost)
  return { won: won, lost: lost, post: post }
}

// ---------- the colonies ----------
// Players may share one colony or each have their own. Counted once each: the colonies that the player or an ally of the
// same House owns or helps to run. list: [{ hall: level of the town hall, guards, holds: id => bool }], ids: player and allies
const ladCount = (list, ids) => list.filter(c => c.hall >= LAD.hall && ids.some(id => c.holds(id)))
