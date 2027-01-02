// The ladder of power in the game (rules and numbers: dune_ladder_engine.js). Always on: it only reads the other systems.
// Opened by the counsellor, page "yourself" (dune_counsel.js). Every command below stands behind a button.
const LadUuid = Java.loadClass('java.util.UUID')
const LAD_KEY = 'dune_ladder'
const ladMem = { turn: 0, err: '' }

// The large battle for the title of a House plugs in here: see ladChallenge. null: nobody can challenge yet, no button is shown
const ladBattle = { start: null, open: null, word: null }
const ladCanFight = s => !!ladBattle.start && (!ladBattle.open || ladBattle.open(s))

const ladId = p => String(p.uuid)
const ladDay = s => Math.floor(Number(s.overworld().time) / 24000)
const ladEra = s => (typeof eraLoad == 'function' ? eraLoad(s).era : 1)   // dune_eras.js
const ladWho = p => ({ id: ladId(p), name: String(p.username) })
const ladState = p => ladRead(p.persistentData.getString('lad'), getFaction(p))
const ladKeep = (p, st) => p.persistentData.putString('lad', JSON.stringify(st))
const ladName = (s, h, n) => TR('lad.title.' + ladTitle(h, n, ladEra(s)))
const ladSworn = s => id => {
  const q = joueurs(s).filter(x => ladId(x) == id)[0]
  return q ? String(getFaction(q) || '') : String(s.persistentData.getCompound('dune_oaths').getString(id))   // dune_factions.js
}
function ladAll(s) {
  let all = null
  try { all = JSON.parse(longLoad(s.persistentData, LAD_KEY) || 'null') } catch (err) { console.error('[dune] ladder not read: ' + err) }
  return all && typeof all == 'object' ? all : {}
}
const ladSave = (s, all) => longSave(s.persistentData, LAD_KEY, JSON.stringify(all))
// the House as it stands now: who swore elsewhere is struck first
function ladOpen(s, h) {
  const all = ladAll(s), H = ladHouse(all, h)
  if (ladPurge(H, h, ladSworn(s))) ladSave(s, all)
  return { all: all, H: H }
}

// The absence of the heads of the Houses, on the real clock. The moment it last ran is kept beside the ladder
const ladNow = () => Number(Date.now())
function ladBeat(s) {
  const now = ladNow(), all = ladAll(s), on = joueurs(s).map(ladId), d = s.persistentData
  if (ladClock(all, now, Number(d.getString(LAD_KEY + '_beat')) || 0, id => on.indexOf(id) >= 0)) ladSave(s, all)
  d.putString(LAD_KEY + '_beat', String(now))
}

// ---------- read by the other systems ----------
// is this player the head of their House? (dune_atomics.js)
function ladHead(p) {
  const h = getFaction(p)
  return !!h && ladIsHead(ladOpen(p.server, h).H, ladId(p))
}
// villages a region master may lead above the limit (dune_villages.js)
const ladMore = p => (ladState(p).lv >= 5 ? LAD.more : 0)

// ---------- the facts ----------
function ladTry(what, fallback, fn) {
  try { return fn() } catch (err) {
    if (ladMem.err != what + err) console.error(`[dune] ladder, ${what}: ${err}`)
    ladMem.err = what + err
    return fallback
  }
}
// Owner, or officer: the chief of a village is an officer who is not a "colony manager" (townOfficer, dune_villages_town.js)
function ladHolds(c, id) {
  const perm = c.getPermissions(), rank = perm.getRank(LadUuid.fromString(id))
  return rank != null && (rank.isColonyManager() || rank.getId() == perm.getRankOwner().getId() || rank.getId() == perm.getRankOfficer().getId())
}
function ladHall(c) {
  let lv = 0
  councilFacts(c).buildings.forEach(b => { if (b.type == 'townhall') lv = Math.max(lv, b.level) })   // dune_council.js
  return lv
}
// The player, the FTB team, and the owners of the colonies allied with one of theirs (MineColonies), all of the same House
function ladAllies(s, p, all) {
  const h = getFaction(p), sworn = ladSworn(s), ids = [ladId(p)]
  const add = id => { if (ids.indexOf(id) < 0 && sworn(id) == h) ids.push(id) }
  planTeam(p).forEach(add)   // dune_plans.js
  const mine = all.filter(c => ladHolds(c, ladId(p)))
  all.forEach(c => {
    if (mine.indexOf(c) < 0 && mine.some(m => String(m.getDimension().location()) == String(c.getDimension().location()) &&
      String(m.getConnectionManager().getColonyDiplomacyStatus(c.getID())) == 'ALLIES')) add(String(c.getPermissions().getOwner()))
  })
  return ids
}
function ladFacts(s, p, st, H) {
  const d = p.persistentData, h = st.h, me = ladId(p), titles = ttlGet(p)   // dune_titles.js
  const all = h ? ladTry('colonies', [], () => councilAll()) : []
  const mine = all.filter(c => ladTry('rank', false, () => ladHolds(c, me)))
  const f = { oath: h ? 1 : 0, citizens: 0, guards: 0, colonies: 0, army: 0 }
  // the best of their colonies, for the people and for the guard
  mine.forEach(c => {
    f.citizens = Math.max(f.citizens, Number(c.getCitizenManager().getCurrentCitizenCount()))
    f.guards = Math.max(f.guards, raidGuards(c))   // dune_raids.js
  })
  // worlds older than the count of missions: the orders of the House (dune_story.js) are missions done
  f.missions = Math.max(ladNum(titles.n.mission), storyWon(p, 'war_trusted') ? 2 : storyWon(p, 'war_first') ? 1 : 0)
  f.sieges = ladNum(titles.n.siege)
  f.victories = Math.max(ladNum(rnkRead(p).deeds), f.sieges)   // dune_ranks.js
  f.villages = ladTry('villages', 0, () => vilLed(vilLoad(s), planTeam(p), '', vilEra(s)))   // dune_villages.js
  f.aim = h && storyWon(p, 'war_aim') ? 1 : 0
  f.last = h && storyWon(p, 'last') ? 1 : 0
  f.named = ladNamed(st, H, me, ladNow()) ? 1 : 0
  f.day = ladDay(s)
  if (st.lv < LAD_OWN - 1) return f   // the rest is only asked at the top
  const ids = ladTry('allies', [me], () => ladAllies(s, p, all))
  const held = ladCount(all.map(c => ({ hall: ladTry('hall', 0, () => ladHall(c)), c: c, holds: id => ladTry('rank', false, () => ladHolds(c, id)) })), ids)
  f.colonies = held.length
  held.forEach(x => { f.army += raidGuards(x.c) })
  f.city = typeof gbOn == 'function' && gbOn(s)   // dune_greatbattle.js
  if (f.city) {
    f.capital = ladTry('capital', 0, () => gbHolds(s, me))
    f.towns = ladTry('towns', 0, () => spcCount(s, p, all, ids))   // dune_townspec.js
  }
  f.foe = empEnemy(p) || (typeof tbtRebel == 'function' && tbtRebel(p))   // dune_emperor.js, dune_tribute.js
  f.audience = !!opsLoad(s).done.emp_audience
  f.guild = d.getInt('navigator_count')   // dune_guild.js
  f.spice = dvCount(p, 'dunemm:spice')
  f.allies = Object.keys(REP).filter(k => k != h && getRep(p, k) >= LAD.friend).length
  return f
}

// ---------- climbing ----------
// what everybody sees: words on the screen, the music, solari once, a name to bear
function ladHonour(s, p, st, n) {
  const title = ladTitle(st.h, n, ladEra(s)), pay = ladOwed(st, n)
  s.runCommandSilent(`title ${p.username} subtitle ${TJ('lad.step', 'yellow', String(n))}`)
  s.runCommandSilent(`title ${p.username} title ${TJ('lad.title.' + title, 'gold')}`)
  p.tell(TR('lad.up', String(n), TR('lad.title.' + title)).color('gold'))
  if (pay) { dvGive(s, p, 'dune:solari', pay, 'ladder'); p.tell(TR('lad.pay', String(pay)).color('yellow')) }
  musicMoment(p, 'victory')
  if (LAD_FLAGS[n]) ladTry('title', null, () => ladWear(s, p, st.h, LAD_FLAGS[n]))
  if (n >= 5) s.tell(TR('lad.news', p.username, TR('lad.title.' + title), TR('house.' + st.h)).color('gold'))
  playNote(s, `${p.username} ladder ${n} ${st.h}`)
}
function ladWear(s, p, h, flag) {
  p.persistentData.putBoolean('story_' + h + '_' + flag, true)
  ttlLook(p)
  const t = ttlGet(p), id = TTL.filter(x => x.flag == flag)[0].id
  if (t.bear && !TTL.some(x => x.id == t.bear && String(x.flag).indexOf('lad_') == 0)) return   // a name they chose stays
  t.bear = id
  ttlPut(p, t)
  ttlShow(s, p)
}
// the title of the House went to somebody else, or they swore elsewhere: it leaves the name too
function ladUnwear(s, p, h, H) {
  const key = 'story_' + h + '_' + LAD_FLAGS[7]
  if (h && !ladIsHead(H, ladId(p)) && p.persistentData.getBoolean(key)) p.persistentData.putBoolean(key, false)
  const t = ttlGet(p), worn = ttlFind(t.bear)   // dune_titles_engine.js
  if (!worn || !worn.flag || worn.flag.indexOf('lad_') != 0 || ttlFlag(p)(worn.flag)) return
  t.bear = ''
  ttlPut(p, t)
  ttlShow(s, p)
}
// the head has not been seen for LAD.away real days: this player takes the title, if they are the heir
function ladInherit(s, p, st, o) {
  const r = ladSucceed(st, o.H, ladWho(p), ladDay(s), ladNow())
  if (!r) return
  ladSave(s, o.all)
  s.tell(TR('lad.passed', r.lost.name, String(LAD.away), p.username, TR('house.' + st.h)).color('gold'))
  if (st.paid < 7) ladHonour(s, p, st, 7)
  else ladTry('title', null, () => ladWear(s, p, st.h, LAD_FLAGS[7]))
  ladKeep(p, st)
}
// the old head comes back: who leads now, and the post that is theirs. Said once
function ladReturn(s, p) {
  const h = getFaction(p)
  ladBeat(s)
  if (!h) return
  const o = ladOpen(s, h), was = o.H.past && o.H.past[ladId(p)]
  if (!was) return
  delete o.H.past[ladId(p)]
  ladSave(s, o.all)
  ladUnwear(s, p, h, o.H)
  const post = ladPostOf(o.H, ladId(p))
  if (ladIsHead(o.H, ladId(p))) return
  p.tell(TR('lad.lost', String(LAD.away), was.by).color('gold'))
  if (post) p.tell(TR('lad.lost_post', TR('lad.post.' + post)).color('yellow'))
}
PlayerEvents.loggedIn(e => {
  const s = e.server, p = e.player
  ladTry('clock', null, () => ladBeat(s))                                    // at once: a head who is back keeps the title
  s.scheduleInTicks(120, () => ladTry('return', null, () => ladReturn(s, p)))   // after the other words of the connection
})
// -> what the cards need, after the steps that can be climbed now
function ladLook(s, p) {
  ladBeat(s)
  const st = ladState(p), o = st.h ? ladOpen(s, st.h) : { all: {}, H: { posts: {} } }
  if (st.h) ladInherit(s, p, st, o)
  ladUnwear(s, p, st.h, o.H)
  let f = ladFacts(s, p, st, o.H)
  const up = typeof tbtFrozen == 'function' && tbtFrozen(p) ? [] : ladRise(st, f)   // dune_tribute.js: late with the tribute
  if (up.length) {
    up.forEach(n => ladHonour(s, p, st, n))
    ladKeep(p, st)
    f = ladFacts(s, p, st, o.H)
  }
  return { st: st, all: o.all, H: o.H, f: f, n: ladStep(st, o.H, ladId(p)) }
}
// one player a minute, in turn: a step is told where the player is, without the card
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 1200 != 677) return
  ladTry('clock', null, () => ladBeat(s))
  const list = joueurs(s)
  if (!list.length) return
  ladMem.turn = (ladMem.turn + 1) % list.length
  const p = list[ladMem.turn]
  if (getFaction(p)) ladTry('turn', null, () => ladLook(s, p))
})

// ---------- the cards ----------
const ladBack = ['csl.back', 'gray', '/dune_counsel self']
function ladButtons(s, p, rows) {
  const parts = []
  rows.forEach(r => { if (parts.length) parts.push('  '); parts.push(dvButton(r[0], r[1], r[2])) })
  dvTellraw(s, p, parts)
}
// late with the tribute: no step can be climbed. Barred: lost the title and has not made amends (dune_tribute.js)
const ladLate = p => typeof tbtFrozen == 'function' && tbtFrozen(p)
const ladBarred = p => typeof tbtBarred == 'function' && tbtBarred(p)
// the heir named before the Emperor took the title back claims it without the conditions of step 7
const ladHeirNow = (p, H) => ladLapse(H, ladId(p)) && !ladBarred(p)
function ladCard(s, p) {
  const o = ladLook(s, p), st = o.st, H = o.H, f = o.f, n = o.n, rows = []
  p.tell(TR('lad.card', String(n), ladName(s, st.h, n)).color('gold'))
  if (n == 8) p.tell(TR('lad.pretender').color('yellow'))
  else {
    let list = ladNeeds(n + 1, f), miss = list.filter(x => !x.ok)
    p.tell(TR('lad.next', ladName(s, st.h, n + 1), String(list.length - miss.length), String(list.length)).color('yellow'))
    if (n == 6 && H.head) miss = miss.filter(x => x.id != 'capital')   // the head holds it: it is won with the title
    miss.forEach(x => p.tell(TR.apply(null, ['lad.need.' + x.id].concat(x.a.map(String))).color('gray')))
    if (n == 5 && f.aim && !f.named) {
      if (st.ask) p.tell(TR('lad.asked', String(ladLeft(H, ladNow()))).color('gray'))
      else rows.push(['lad.go.ask', 'gold', '/dune_ladder ask'])
    }
    if (ladLate(p)) p.tell(TR('tbt.frozen').color('gold'))
    if (H.head && H.posts.heir && H.posts.heir.id == ladId(p)) p.tell(TR('lad.heir', H.head.name, String(ladLeft(H, ladNow()))).color('yellow'))
    let rival = n == 5 && H.head && ladContender(st, f)
    if (rival) ladRival(f).forEach(x => p.tell(TR.apply(null, ['lad.need.' + x.id].concat(x.a.map(String))).color('gray')))
    if (n < 7 && ladHeirNow(p, H)) rows.push(['lad.go.claim', 'gold', '/dune_ladder claim'])
    else if ((n == 6 && !miss.length || rival && !ladRival(f).length) && !ladLate(p) && !ladBarred(p)) {
      if (!H.head) rows.push(['lad.go.claim', 'gold', '/dune_ladder claim'])
      else {
        p.tell(TR('lad.held', H.head.name).color('yellow'))
        if (ladCanFight(s) && !ladNoFight(H, ladId(p), st, f)) {
          let wait = ladBattle.word ? ladBattle.word(s, st.h, [ladId(p), H.head.id]) : null
          if (wait) p.tell(wait.color('gray'))
          else {
            p.tell(TR('gb.stakes').color('yellow'))
            rows.push(['lad.go.challenge', 'red', '/dune_ladder challenge'])
          }
        }
      }
    }
    if (n == 7 && !miss.length) {
      if (f.foe) rows.push(['lad.go.throne', 'gold', '/dune_ladder throne'])
      else p.tell(TR('lad.court').color('yellow'))
    }
  }
  rows.push(['lad.go.steps', 'aqua', '/dune_ladder steps'])
  if (st.h) rows.push(['lad.go.house', 'aqua', '/dune_ladder house'])
  rows.push(ladBack)
  ladButtons(s, p, rows)
}
// the eight steps, and what each one asks
function ladSteps(s, p) {
  const o = ladLook(s, p)
  ;[1, 2, 3, 4, 5, 6, 7, 8].forEach(n => {
    const w = LAD.need[n], a = Object.keys(w).filter(k => k != 'oath' && k != 'village' && k != 'aim' && k != 'named' && k != 'last' && k != 'audience').map(k => String(w[k]))
    if (n == 7) a.push(String(LAD.hall))
    const city = n == 7 && o.f.city ? ['lad.ask.7b', String(LAD.city.towns)] : null
    p.tell(TR('lad.line', String(n), ladName(s, o.st.h, n), TR.apply(null, city || ['lad.ask.' + n].concat(a))).color(n < o.n ? 'green' : n == o.n ? 'gold' : 'gray'))
  })
  ladButtons(s, p, [['lad.go.card', 'aqua', '/dune_ladder'], ladBack])
}
// who holds what in the House. Its head gives the posts from here
function ladHousePage(s, p) {
  const o = ladLook(s, p), h = o.st.h, H = o.H
  if (!h) return ladCard(s, p)
  p.tell(TR('lad.house', TR('house.' + h), H.head ? H.head.name : TR('lad.nobody')).color('gold'))
  LAD_HELD.forEach(k => { if (H.posts[k]) p.tell(TR('lad.post', TR('lad.post.' + k), H.posts[k].name).color('yellow')) })
  if (LAD_OLD.some(k => H.posts[k])) p.tell(TR('lad.old').color('gray'))
  if (ladIsHead(H, ladId(p))) {
    p.tell(TR('lad.give').color('gray'))
    dvPick(s, p, LAD_POSTS.map(k => ['lad.post.' + k, '/dune_ladder post ' + k]), 'gold')
  }
  ladButtons(s, p, [['lad.go.card', 'aqua', '/dune_ladder'], ladBack])
}
function ladPostPage(s, p, post) {
  const h = getFaction(p)
  if (!ladHead(p) || LAD_POSTS.indexOf(post) < 0) return
  const list = joueurs(s).filter(q => getFaction(q) == h && ladId(q) != ladId(p))
  p.tell(TR(list.length ? 'lad.give_to' : 'lad.give_none', TR('lad.post.' + post)).color('yellow'))
  dvPick(s, p, list.map(q => [{ text: String(q.username) }, `/dune_ladder name ${post} ${q.username}`]), 'gold')
  ladButtons(s, p, [['lad.go.house', 'aqua', '/dune_ladder house'], ladBack])
}

// ---------- what the buttons do: everything is checked again ----------
function ladAsk(s, p) {
  const o = ladLook(s, p)
  if (o.n != 5 || !o.f.aim || o.f.named || o.st.ask) return ladCard(s, p)
  o.st.ask = ladDay(s) + 1
  ladKeep(p, o.st)
  const head = o.H.head ? joueurs(s).filter(q => ladId(q) == o.H.head.id)[0] : null
  if (head) head.tell(TR('lad.asks', p.username).color('gold'))
  ladCard(s, p)     // a House without a head answers at once
}
function ladClaim(s, p) {
  const o = ladLook(s, p)
  const open = o.n == 6 && ladReady(7, o.f) && !ladLate(p) && !ladBarred(p)
  if (!(open || o.n < 7 && ladHeirNow(p, o.H)) || !ladTake(o.H, ladWho(p), ladDay(s))) return ladCard(s, p)
  ladSave(s, o.all)
  ladHonour(s, p, o.st, 7)
  ladKeep(p, o.st)
  ladCard(s, p)
}
function ladPostGive(s, p, post, name) {
  const h = getFaction(p), q = playerNamed(s, name)
  if (!h || !q || getFaction(q) != h) return
  const o = ladOpen(s, h)
  if (!ladIsHead(o.H, ladId(p)) || !ladGive(o.H, post, ladWho(q))) return
  ladSave(s, o.all)
  joueurs(s).filter(x => getFaction(x) == h).forEach(x => x.tell(TR('lad.given', q.username, TR('lad.post.' + post)).color('gold')))
  ladHousePage(s, p)
  if (post == 'heir') ladLook(s, q)
}
// The claim to the throne. Before Shaddam (dune_emperor.js calls ladCourt), or from the card for those he will not receive.
// What comes after, the battle of Arrakeen or the vote of the Landsraad, is not written: the claim is kept in H.throne for it
const ladThroneOk = (p, o) => o.n == 7 && ladReady(8, o.f) &&
  (o.f.foe || !!p.level.getEntities().find(en => en.tags.contains('emp_who_shaddam') && en.distanceToSqr(p) < 100))
function ladCourt(s, p) {
  const o = ladLook(s, p)
  if (o.n == 7 && ladReady(8, o.f)) ladButtons(s, p, [['lad.go.throne', 'gold', '/dune_ladder throne']])
}
function ladThrone(s, p) {
  const o = ladLook(s, p)
  if (!ladThroneOk(p, o)) return
  dvTake(p, 'dunemm:spice', LAD.need[8].spice)
  o.H.throne = Object.assign(ladWho(p), { day: ladDay(s) })
  ladSave(s, o.all)
  if (typeof tbtThrone == 'function') tbtThrone(s, p)   // dune_tribute.js: the rebel becomes the one who is owed
  ladHonour(s, p, o.st, 8)
  ladKeep(p, o.st)
  ladCard(s, p)
}

// ---------- the challenge for the title: the one way in, the one way out ----------
// IN: a rival of the same House who meets the conditions of step 7 challenges its head. The fight is kept in the save
// (H.fight = { from: {id, name}, to: {id, name}, day }), then ladBattle.start(s, h, fight) opens the large battle. To plug it
// in, its script sets ladBattle.start; the button of the card shows by itself. start returns false when it cannot be fought.
function ladChallenge(s, p) {
  const o = ladLook(s, p)
  if (!ladCanFight(s) || ladLate(p) || ladBarred(p) || ladNoFight(o.H, ladId(p), o.st, o.f)) return false
  const fight = ladOpenFight(o.H, ladWho(p), ladDay(s))
  ladSave(s, o.all)
  if (ladBattle.start(s, o.st.h, fight) !== false) return true
  ladChallengeEnd(s, o.st.h, '')
  return false
}
// OUT: the battle calls this once, with the uuid of the leader who won, or '' when nobody did. Both may be offline.
function ladChallengeEnd(s, h, winner) {
  const o = ladOpen(s, h), r = ladCloseFight(o.H, String(winner || ''), ladDay(s))
  if (!r) return false
  ladSave(s, o.all)
  if (!r.won) return true
  s.tell(TR('lad.fought', r.won.name, TR('house.' + h), r.lost.name, TR('lad.post.' + r.post)).color('gold'))
  joueurs(s).filter(q => ladId(q) == r.won.id || ladId(q) == r.lost.id).forEach(q => {
    const st = ladState(q)
    ladUnwear(s, q, h, o.H)
    if (ladId(q) == r.won.id && st.paid < 7) { ladHonour(s, q, st, 7); ladKeep(q, st) }
    else if (ladId(q) == r.won.id) ladTry('title', null, () => ladWear(s, q, h, LAD_FLAGS[7]))
  })
  return true
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const run = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const root = C.literal('dune_ladder').executes(run(ladCard))
    .then(C.literal('steps').executes(run(ladSteps)))
    .then(C.literal('house').executes(run(ladHousePage)))
    .then(C.literal('ask').executes(run(ladAsk)))
    .then(C.literal('claim').executes(run(ladClaim)))
    .then(C.literal('throne').executes(run(ladThrone)))
    .then(C.literal('challenge').executes(run(ladChallenge)))
  LAD_POSTS.forEach(k => {
    root.then(C.literal('post').then(C.literal(k).executes(run((s, p) => ladPostPage(s, p, k)))))
    root.then(C.literal('name').then(C.literal(k).then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const name = String(A.PLAYER.getResult(c, 'player').username)
      return run((s, p) => ladPostGive(s, p, k, name))(c)
    }))))
  })
  // operators, to test or to repair: a step for a player, the title of a House, or a House without a head
  root.then(C.literal('admin').requires(src => src.hasPermission(2))
    .then(C.literal('step').then(C.argument('player', A.PLAYER.create(e)).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      const q = A.PLAYER.getResult(c, 'player'), st = ladState(q)
      st.lv = Math.max(1, Math.min(LAD_OWN, A.INTEGER.getResult(c, 'n')))
      ladKeep(q, st)
      q.server.scheduleInTicks(1, () => ladCard(q.server, q))
      return 1
    }))))
    .then(C.literal('head').then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const q = A.PLAYER.getResult(c, 'player'), h = getFaction(q)
      if (!h) return 0
      const o = ladOpen(q.server, h)
      delete o.H.head
      delete o.H.throne
      ladTake(o.H, ladWho(q), ladDay(q.server))
      ladSave(q.server, o.all)
      q.server.scheduleInTicks(1, () => ladCard(q.server, q))
      return 1
    })))
    .then(C.literal('vacant').then(C.argument('player', A.PLAYER.create(e)).executes(c => {
      const q = A.PLAYER.getResult(c, 'player'), h = getFaction(q)
      if (!h) return 0
      const o = ladOpen(q.server, h)
      delete o.H.head
      delete o.H.throne
      delete o.H.fight
      ladSave(q.server, o.all)
      q.server.scheduleInTicks(1, () => ladCard(q.server, q))
      return 1
    }))))
  e.register(root)
})
