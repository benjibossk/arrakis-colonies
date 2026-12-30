// The drawn cases of the War of Assassins, in the game: the yard, the household, the traces, the judgement and the hunt.
// Rules in dune_case_engine.js. Saved in persistentData 'dune_case' { open, runs, camps, done, cards, trash, num } and
// what dune_assassins.js adds: the secrets, the plays of the moves, our turn, the works and cards of the town.
// Closed until an operator writes /dune_case on. Blocks go in the air only, are noted, and are taken back;
// a block which is no longer ours is left alone. The household are relief villagers, taken away with the case.

const CSE_SESSION = 'cse' + Math.floor(Math.random() * 1e9)
const CSE_AWAY = 7 * 86400000       // a case nobody has come back to for a week is given up
const CSE_APART = 40                // blocks between two yards
const CSE_REACH = 6                 // blocks from a trace or a person within which one may work on it
const CSE_FLEE = 20                 // seconds two ways must stay open for the captain to leave
// the household wears the clothes of the player's House, the captain those of the enemy
const CSE_TRADES = ['cook', 'noble', 'healer', 'knight', 'cowfarmer', 'student']
const CSE_HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen']
// whom a campaign is fought against and by whom: fixed when it begins (dune_assassins.js: asnEnemy), whatever the player
// joins later. A campaign saved before this was written is against the Harkonnen, its household Atreides.
function cseFoe(camp) { return (camp && camp.foe) || 'harkonnen' }
function cseHouse(camp) { return (camp && camp.house) || 'atreides' }
function cseCamp(p, camp) {
  camp.foe = asnEnemy(p)
  camp.house = CSE_HOUSES.indexOf(String(getFaction(p))) >= 0 ? String(getFaction(p)) : 'atreides'
  return camp
}
// the texts which only fit the Harkonnen (hunter-seeker, hostage, blackmail, Face Dancer...) have their own for the Atreides
const CSE_VARIANTS = { atreides: ['case.master.piter', 'case.master.twisted', 'case.notice', 'case.notice.hidden', 'case.move.seeker', 'case.move.gift', 'case.move.poison', 'case.move.hostage',
  'case.motive.blackmail', 'case.act.seeker', 'case.act.poison', 'case.act.hostage', 'case.dancer.sign', 'case.dancer.found', 'case.dancer.slips', 'case.no.dancer'] }
function cseText(camp, key) { return (CSE_VARIANTS[cseFoe(camp)] || []).indexOf(key) >= 0 ? key + '.' + cseFoe(camp) : key }
const CSE_TRACE_BLOCKS = ['minecraft:lectern', 'minecraft:barrel', 'minecraft:composter', 'minecraft:grindstone', 'minecraft:flower_pot', 'minecraft:smoker']
// the yard, from its corner: six people in a row, six traces in front of them, three ways out behind
const CSE_PEOPLE = [0, 1, 2, 3, 4, 5].map(i => [2 + 3 * i, 2])
const CSE_TRACES = [0, 1, 2, 3, 4, 5].map(i => [2 + 3 * i, 9])
const CSE_POSTS = [[1, 14], [9, 14], [17, 14]]
const cseMem = { keys: null, defs: null, coming: false }

function cseLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_case')) || 'null') } catch (err) { console.error('[dune] the cases could not be read: ' + err) }
  return Object.assign({ open: false, runs: [], camps: {}, done: {}, cards: {}, trash: [], num: 0, grudges: {}, defs: {}, works: {}, eyes: {}, last: {}, times: [] }, st || {})
}
function cseSave(s, st) { cseMem.defs = st.defs; s.persistentData.putString('dune_case', JSON.stringify(st)) }
const cseId = p => String(p.uuid)
const cseKey = m => m[0] + ' ' + m[1] + ' ' + m[2] + ' ' + m[3]
function cseKeys(s) {
  if (cseMem.keys) return cseMem.keys
  let st = cseLoad(s)
  cseMem.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { cseMem.keys[cseKey(m)] = run.num }))
  st.trash.forEach(m => { cseMem.keys[cseKey(m)] = -1 })
  return cseMem.keys
}
const cseRunOf = (st, p) => st.runs.find(run => run.m.indexOf(cseId(p)) >= 0) || null
const cseMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(cseId(q)) >= 0)
const cseNear = (run, q, far) => String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x0 - 9, q.z - run.z0 - 7) <= far
const cseHere = (s, run) => cseMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && cseNear(run, q, 64))
const cseSay = (s, run, text) => cseMembers(s, run).forEach(q => q.tell(text))
const cseNo = (p, why) => p.tell(TR('case.no.' + why).color('red'))
function cseBy(p, x, z) { return Math.hypot(p.x - x - 0.5, p.z - z - 0.5) <= CSE_REACH }
const cseButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))

// ---------- blocks and people ----------
// m: [dim, x, y, z, id]
function cseSet(s, m) { opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} ${m[4]} keep`) }
function csePut(s, run, x, y, z, id) {
  if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return false   // dune_crossing.js, dune_ops.js
  let m = [run.dim, x, y, z, id]
  cseSet(s, m)
  run.marks.push(m)
  cseKeys(s)[cseKey(m)] = run.num
  return true
}
// false: the chunk is away, left for later
function cseTake(s, m) {
  if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false
  delete cseKeys(s)[cseKey(m)]
  if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
  return true
}
function cseSummon(s, run, a) {
  opsCmd(s, run.dim, `summon villager ${a.x + 0.5} ${a.y} ${a.z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"${a.name || 'dune.case.role.' + a.role}","insertion":"dune:${a.look}"}',Tags:["cse_npc","cse${run.num}","cse_${a.i}"]}`)
}
// the people and captains of yards which are over, or of a former run of the server
function cseSweep(s, st, dim) {
  let gone = []
  s.getLevel(dim).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('cse_npc') == true && !st.runs.some(run => tags.contains('cse' + run.num) == true)) gone.push(en)
    if (tags.contains('cse_cap') == true && !st.runs.some(run => run.fight && tags.contains('cse' + run.num) == true && tags.contains(CSE_SESSION) == true)) gone.push(en)
  })
  gone.forEach(en => en.discard())
}
function cseStop(s, st, run) {
  cseKeys(s)
  st.runs = st.runs.filter(x => x !== run)
  run.marks.slice().reverse().forEach(m => { if (!cseTake(s, m)) { st.trash.push(m); cseMem.keys[cseKey(m)] = -1 } })
  run.marks = []
  cseSweep(s, st, run.dim)
}

// ---------- the ground ----------
// open sand under all that will stand, level enough, nobody's ground, no other yard. { x0, z0, ys } or the reason
function cseSite(s, st, p, spots) {
  let dim = String(p.level.dimension), px = Math.floor(p.x) - 9, pz = Math.floor(p.z) - 5, towns = null, why = 'ground'
  for (let n = 0; n < 81; n++) {
    let ring = [0, 1, -1, 2, -2, 3, -3, 4, -4]
    let x0 = px + 8 * ring[Math.floor(n / 9)], z0 = pz + 8 * ring[n % 9], ys = [], low = 999, high = -999, ok = true
    for (let i = 0; i < spots.length && ok; i++) {
      let h = wormSand(p.level, x0 + spots[i][0], z0 + spots[i][1])   // dune_survival.js: a number on loaded open sand only
      ok = typeof h == 'number'
      if (ok) { ys.push(Number(h)); low = Math.min(low, Number(h)); high = Math.max(high, Number(h)) }
    }
    if (!ok || high - low > 2 || st.runs.some(r => r.dim == dim && Math.hypot(r.x0 - x0, r.z0 - z0) < CSE_APART)) continue
    if (towns === null) towns = crsTowns(s, dim)
    let free = true
    for (let i = 0; i < 9 && free; i++) free = crsFree(s, dim, x0 + 9 * (i % 3), z0 + 7 * Math.floor(i / 3), towns)
    if (free) return { x0: x0, z0: z0, ys: ys }
  }
  return why
}

// ---------- a case ----------
function cseNewRun(s, st, p, site, test) {
  st.num += 1
  let team = joueurs(s).filter(q => cseId(q) != cseId(p) && !cseRunOf(st, q) && String(q.level.dimension) == String(p.level.dimension) && Math.hypot(q.x - p.x, q.z - p.z) <= 16)
  return { num: st.num, owner: cseId(p), m: [cseId(p)].concat(team.map(cseId)), dim: String(p.level.dimension), x0: site.x0, z0: site.z0, ys: site.ys, marks: [], npcs: [], test: test, at: Date.now(), born: Date.now() }
}
// an operator's trial: that seed, that campaign (the Face Dancer from the second, no declared weapon from the third)
function cseTest(c, seed, n) {
  let p = c.source.player
  if (!p) return 0
  p.server.scheduleInTicks(1, () => { let st = cseLoad(p.server); delete st.camps[cseId(p)]; cseSave(p.server, st); cseGo(p.server, p, n >= WSP.first ? CASE_SECOND + Math.abs(seed) % 1000000 : seed, n) })
  return 1
}
function cseGo(s, p, seed, num) {
  let st = cseLoad(s), id = cseId(p), test = seed !== null
  if (cseRunOf(st, p) || (st.hearings || {})[id]) { cseCard(s, p); return }
  // a campaign begun by an operator's test pays nothing, and goes as soon as the cases are open for good
  let camp = st.camps[id]
  if (test) camp = Object.assign(cseCamp(p, frmCamp(caseCampaign(Math.max(1, Math.min(WSP.last, num || 1)), seed))), { test: true })
  else if (!st.open && !(camp && camp.test)) { cseNo(p, 'closed'); return }
  else if (camp && camp.test && st.open) camp = null
  if (camp && camp.test) test = true
  if (!camp) {
    let n = 1
    while (n < CASE.campaigns && (st.done[id] || {})['win' + n]) n++
    if (n > eraLoad(s).era) { cseNo(p, 'era'); return }
    camp = cseCamp(p, frmCamp(caseCampaign(n, asnSeed((st.last || {})[id], Math.random))))
    // a war fought in the forms: the Judge opens the records, one hour more for the first case
    if ((st.favor || {})[id]) { camp.bonus = 1; delete st.favor[id] }
  }
  if (camp.k >= CASE.cases) { cseHuntCard(s, p, camp); return }
  if (st.runs.length >= ASN.servers) { cseNo(p, 'busy'); return }
  let second = caseSecond(camp.seed)
  let site = cseSite(s, st, p, CSE_PEOPLE.concat(CSE_TRACES, second ? WSP_SPOTS : []))
  if (typeof site == 'string') { cseNo(p, site); return }
  let run = cseNewRun(s, st, p, site, test), d = caseDraw(camp.seed, camp.k)
  run.case = caseOpen(camp, (test ? 0 : st.cards[id] || 0) + ((st.works[id] || []).indexOf('wire') >= 0 ? 1 : 0))
  asnBegin(st, run, camp, d)
  let ok = true
  CSE_TRACES.forEach((at, i) => { if (!csePut(s, run, run.x0 + at[0], run.ys[6 + i], run.z0 + at[1], CSE_TRACE_BLOCKS[i])) ok = false })
  if (ok && second) ok = wspLay(s, run)
  if (!ok) { cseStop(s, st, run); cseSave(s, st); cseNo(p, 'ground'); return }
  CSE_PEOPLE.forEach((at, i) => run.npcs.push({ i: i, role: CASE_ROLES[i], look: cseHouse(camp) + '/' + CSE_TRADES[i], x: run.x0 + at[0], y: run.ys[i], z: run.z0 + at[1] }))
  run.npcs.forEach(a => cseSummon(s, run, a))
  st.camps[id] = camp
  st.runs.push(run)
  cseSave(s, st)
  asnNotice(s, run, camp, d)
  cseSay(s, run, TR('case.rules').color('gray'))
  cseCard(s, p)
}
function cseClue(d, clue) {
  if (clue.clear !== undefined) return TR('case.clue.witness', TR('case.role.' + CASE_ROLES[clue.clear]))
  return TR('case.clue.' + clue.trait, TR('case.' + clue.trait + '.' + clue.val))
}
// all that is known: hours, the traces read, the people questioned, the guards
function cseCard(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  p.tell(TR('case.title').color('gold'))
  if ((run && run.judge) || (!run && (st.hearings || {})[cseId(p)])) { frmHearing(s, p, st); return }
  if (!run) {
    if (!st.open) { cseNo(p, 'closed'); return }
    let camp = st.camps[cseId(p)]
    if (camp && camp.k >= CASE.cases) { cseHuntCard(s, p, camp); return }
    p.tell(TR('case.offer').color('white'))
    asnOurCard(s, p, camp)
    let more = [['csl.do.case_works', '/dune_case work']]
    if (st.eyes[cseId(p)] === eraLoad(s).era) more.push(['csl.do.case_warning', '/dune_case warning'])
    dvPick(s, p, more)
    let open = [dvButton('case.button.open', 'gold', '/dune_case go')]
    if (wspMayStart(st, p)) { p.tell(TR('wsp.offer').color('white')); open.push(dvButton('wsp.button.whisper', 'light_purple', '/dune_case whisper')) }
    cseButtons(s, p, open)
    return
  }
  let camp = st.camps[run.owner]
  if (run.hunt) { cseHuntCard(s, p, camp); return }
  if (run.act) { asnShow(s, p, st, run); return }
  dvPick(s, p, [['csl.do.case_drop', '/dune_case drop']], 'gray')
  let d = caseDraw(camp.seed, camp.k), c = run.case
  p.tell(TR('case.hours', String(c.hours), String(camp.k + 1), String(CASE.cases)).color('aqua'))
  c.read.slice().sort().forEach(i => {
    let line = TR('case.trace', String(i + 1), cseClue(d, d.clues[i])).color('white')
    p.tell(i == c.named ? line.append(' ').append(TR('case.named').color('red')) : line)
  })
  c.asked.slice().sort().forEach(i => cseTold(p, camp, d, i))
  if (c.v) Object.keys(c.pressed).filter(i => c.pressed[i]).forEach(i => p.tell(asnSecret(camp, d, asnPlotOf(camp), Number(i)).color('yellow')))
  if (c.guards.length) c.guards.forEach(m => p.tell(TR('case.guarded', TR(cseText(camp, 'case.move.' + m))).color('green')))
  if (caseSecond(camp.seed)) p.tell(c.sign ? wspSignLine(camp).color('yellow') : TR('wsp.card.sign').color('gray'))
  cseProofs(p, camp)
  if (camp.forms && camp.forms.tried.indexOf(camp.k) < 0) p.tell(TR('frm.card.charge', TR('house.' + cseFoe(camp))).color('gray'))
  if (camp.forms && camp.forms.proof) p.tell(TR('frm.proof', String(camp.forms.proof)).color('light_purple'))
  if (typeof slsCollarButton == 'function') slsCollarButton(s, p, run) // dune_salusa_marks.js
  // from the third campaign he declares no weapon: any guard may be tried
  let free = caseMovesOf(camp.seed).filter(m => c.guards.indexOf(m) < 0 && (caseHidden(camp) || caseClassOf(m) == caseClassOf(d.move)))
  if (c.guards.length < CASE.guards && c.hours >= CASE.guardCost) cseButtons(s, p, free.map(m => dvButton('case.button.guard', 'green', '/dune_case guard ' + m, TO(cseText(camp, 'case.move.' + m)))))
}
function cseProofs(p, camp) {
  let habit = caseHabit(camp.seed)
  if (camp.motive) p.tell(TR('case.proven.motive', TR(cseText(camp, 'case.motive.' + habit.motive))).color('light_purple'))
  if (camp.move) p.tell(TR('case.proven.move', TR(cseText(camp, 'case.move.' + habit.move))).color('light_purple'))
}
function cseTold(p, camp, d, i) {
  let w = d.people[i]
  p.tell(TR('case.told', TR('case.role.' + w.role), TR('case.shift.' + w.shift), TR('case.key.' + w.key)).color('white'))
  // once his way of buying people is known, a question also finds each one's weak point
  if (camp.motive) p.tell(TR('case.weak', TR(cseText(camp, 'case.motive.' + w.motive))).color('gray'))
}
// read a trace, question a person, set a guard
function cseWork(s, p, what, i) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || run.hunt || run.act) { cseNo(p, 'none'); return }
  if (what == 'guard' && caseMovesOf(st.camps[run.owner].seed).indexOf(i) < 0) { cseNo(p, 'guard'); return }
  if (what == 'read' && !cseBy(p, run.x0 + CSE_TRACES[i][0], run.z0 + CSE_TRACES[i][1])) { cseNo(p, 'far'); return }
  if (what == 'ask' && !cseBy(p, run.x0 + CSE_PEOPLE[i][0], run.z0 + CSE_PEOPLE[i][1])) { cseNo(p, 'far'); return }
  let why = caseSpend(run.case, what, i)
  if (why) { cseNo(p, why); return }
  run.at = Date.now()
  cseSave(s, st)
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k)
  cseMembers(s, run).forEach(q => {
    if (what == 'read') {
      let line = TR('case.trace', String(i + 1), cseClue(d, d.clues[i])).color('white')
      q.tell(i == run.case.named ? line.append(' ').append(TR('case.named').color('red')) : line)
    } else if (what == 'ask') cseTold(q, camp, d, i)
    else {
      q.tell(TR('case.guarded', TR(cseText(camp, 'case.move.' + i))).color('green'))
      if (caseSecond(camp.seed)) q.tell(TR('wsp.guard').color('gray'))
    }
    q.tell(TR('case.left', String(run.case.hours)).color('aqua'))
  })
}
function cseJudge(s, p, how, i, sure) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || run.hunt || run.act) { cseNo(p, 'none'); return }
  if (run.owner != cseId(p)) { cseNo(p, 'yours'); return }
  if (!cseNear(run, p, 24)) { cseNo(p, 'far'); return }
  let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k), plot = run.case.v ? asnPlotOf(camp) : null
  // nobody turns a Face Dancer: they serve their masters
  if (how == 'turn' && plot && asnFace(d, plot, i) && run.case.tested.indexOf(i) >= 0) { p.tell(TR(cseText(camp, 'case.no.dancer')).color('red')); return }
  if (!sure) {
    p.tell(TR('case.confirm.' + how, TR('case.role.' + CASE_ROLES[i])).color('yellow'))
    cseButtons(s, p, [dvButton('case.button.sure', 'red', `/dune_case ${how} ${i} sure`)])
    return
  }
  let slipped = !!plot && asnSlips(run.case, d, plot, how, i)
  if (slipped) cseSay(s, run, TR(cseText(camp, 'case.dancer.slips')).color('light_purple'))
  if (!asnStart(s, st, run, how, i, slipped)) cseSettle(s, st, run, how, i, undefined, slipped)
}
// the verdict, and what follows
function cseSettle(s, st, run, how, i, met, slipped) {
  let camp = st.camps[run.owner], k = camp.n + '.' + camp.k, o = caseJudge(camp, run.case, how, i, met, slipped)
  let p = cseMembers(s, run).find(q => cseId(q) == run.owner)
  let there = cseHere(s, run)
  cseSay(s, run, TR(o.right ? 'case.result.right' : 'case.result.wrong', TR('case.role.' + CASE_ROLES[o.culprit])).color(o.right ? 'green' : 'red'))
  if (o.stopped) cseSay(s, run, TR('case.result.stopped', TR(cseText(camp, 'case.move.' + o.move))).color('green'))
  if (o.landed) {
    cseSay(s, run, TR('case.result.landed', TR(cseText(camp, 'case.move.' + o.move))).color('dark_red'))
    there.forEach(q => { q.potionEffects.add('minecraft:slowness', 400, 1, false, true); q.potionEffects.add('minecraft:weakness', 400, 1, false, true) })
  }
  if (o.grudge) cseSay(s, run, TR('case.grudge', TR('case.role.' + o.grudge)).color('gray'))
  if (o.right && how == 'turn') cseSay(s, run, TR('case.turned').color('aqua'))
  asnAfter(s, st, run, camp, there, o)
  asnTime(st, run, camp.n + '.' + camp.k)
  cseStop(s, st, run)
  if (!run.test) { if (cseReward(s, st, there, k, o.pay) && o.right && typeof eraDeed == 'function') eraDeed(s, 'case') }
  else cseSay(s, run, TR('case.pay', String(o.pay)).color('gray'))
  there.forEach(q => cseProofs(q, camp))
  if (camp.k >= CASE.cases) {
    there.forEach(q => q.tell(TR('case.hunt.intro').color('gold')))
  }
  cseSave(s, st)
  if (camp.k >= CASE.cases && p) cseHuntCard(s, p, camp)
}
// each case pays once for each player; a campaign begun again pays nothing
function cseReward(s, st, players, key, solari) {
  let paid = false
  players.forEach(q => {
    let done = st.done[cseId(q)] || (st.done[cseId(q)] = {})
    if (done[key]) { q.tell(TR('case.unpaid').color('gray')); return }
    done[key] = 1
    paid = true
    if (solari > 0) s.runCommandSilent(`give ${q.username} dune:solari ${solari}`)
    q.tell(TR('case.pay', String(solari)).color('gold'))
  })
  return paid
}

// ---------- the hunt ----------
function cseHuntCard(s, p, camp) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  cseProofs(p, camp)
  if (camp.forms && !(run && run.fight)) frmCard(s, p, camp)
  if (!run) {
    p.tell(TR('case.hunt.where').color('white'))
    cseButtons(s, p, casePlacesOf(camp.seed).map(x => dvButton('case.button.place.' + x, 'gold', '/dune_case place ' + x)))
    return
  }
  if (run.fight) return
  let max = asnPosts(camp, st.defs[run.owner] || [])
  p.tell(TR('case.hunt.posts', String(run.hunt.posts.length), String(max)).color('white'))
  if (run.hunt.posts.length < max) cseButtons(s, p, [1, 2, 3].filter(i => run.hunt.posts.indexOf(i) < 0 && run.hunt.judge != i).map(i => dvButton('case.button.post', 'green', '/dune_case post ' + i, String(i))))
  if (camp.forms) p.tell(TR('frm.means').color('gray'))
  cseButtons(s, p, [dvButton('case.button.strike', 'red', '/dune_case strike')].concat(camp.forms ? [dvButton('frm.button.smoke', 'dark_purple', '/dune_case strike smoke')] : []))
}
function csePlace(s, p, place) {
  let st = cseLoad(s), camp = st.camps[cseId(p)]
  if (!camp || camp.k < CASE.cases || cseRunOf(st, p)) { cseNo(p, 'none'); return }
  if (st.runs.length >= ASN.servers) { cseNo(p, 'busy'); return }
  if (place != casePlaceOf(caseHabit(camp.seed).move)) {
    delete st.camps[cseId(p)]
    cseSave(s, st)
    p.tell(TR('case.hunt.wrong').color('red'))
    return
  }
  let site = cseSite(s, st, p, CSE_POSTS.concat([[9, 4]]))
  if (typeof site == 'string') { cseNo(p, site); return }
  let run = cseNewRun(s, st, p, site, !!camp.test)
  run.hunt = { posts: [], open: 0 }
  let ok = true
  CSE_POSTS.forEach((at, i) => { if (!csePut(s, run, run.x0 + at[0], run.ys[i], run.z0 + at[1], 'minecraft:soul_lantern')) ok = false })
  if (!ok) { cseStop(s, st, run); cseSave(s, st); cseNo(p, 'ground'); return }
  st.runs.push(run)
  cseSave(s, st)
  cseSay(s, run, TR('case.hunt.found').color('gold'))
  frmExit(s, run, camp)
  cseSave(s, st)
  cseHuntCard(s, p, camp)
}
function csePost(s, p, i) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.hunt || run.fight || run.judge) { cseNo(p, 'none'); return }
  let camp = st.camps[run.owner]
  if (run.hunt.judge == i || run.hunt.posts.indexOf(i) >= 0 || run.hunt.posts.length >= asnPosts(camp, st.defs[run.owner] || [])) { cseNo(p, 'guard'); return }
  run.hunt.posts.push(i)
  let at = CSE_POSTS[i - 1], a = { i: 'g' + i, role: 'sentry', look: cseHouse(camp) + '/knight', x: run.x0 + at[0], y: run.ys[i - 1], z: run.z0 + at[1] - 1 }
  run.npcs.push(a)
  cseSummon(s, run, a)
  cseSave(s, st)
  cseHuntCard(s, p, camp)
}
function cseStrike(s, p, smoke) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run || !run.hunt || run.fight || run.judge) { cseNo(p, 'none'); return }
  if (smoke && !st.camps[run.owner].forms) { cseNo(p, 'none'); return }
  if (!cseNear(run, p, 24)) { cseNo(p, 'far'); return }
  if (s.getWorldData().getDifficulty().getId() == 0) { cseNo(p, 'peaceful'); return }   // the game removes him at once
  run.fight = true
  run.hunt.open = 0
  // a delivery changed in our turn leaves him the weaker, and so does a blow nobody declared
  let camp = st.camps[run.owner]
  run.hunt.smoke = !!smoke
  let hp = Math.round(asnHealth(cseHere(s, run).length) * (camp.soft ? 0.75 : 1) * (camp.forms ? frmStrike(camp, !!smoke) : 1))
  cseMem.coming = true
  opsCmd(s, run.dim, `summon ${DUEL_TYPE} ${run.x0 + 9.5} ${run.ys[3]} ${run.z0 + 4.5} ` +
    `{CustomName:'{"translate":"dune.case.captain","color":"dark_red","insertion":"dune:${cseFoe(camp)}/knight"}',CustomNameVisible:1b,Tags:["cse_cap","cse${run.num}","${CSE_SESSION}"],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"dune:lame_${cseFoe(camp)}",count:1},{}],HandDropChances:[0f,0f],Health:${hp}f,attributes:[${attribut('minecraft:generic.max_health', hp)},${attribut('minecraft:generic.armor', 8)},${attribut('minecolonies:mc_mob_damage', 6)}]}`)
  cseMem.coming = false
  cseSave(s, st)
  if (smoke) {
    opsCmd(s, run.dim, `particle minecraft:campfire_signal_smoke ${run.x0 + 9.5} ${run.ys[3] + 1} ${run.z0 + 4.5} 6 1.5 4 0.01 160 force`)
    cseSay(s, run, TR('frm.smoke.begin').color('dark_purple'))
  } else cseSay(s, run, TR('case.hunt.begin', String(CSE_FLEE)).color('red'))
}
const cseCaptain = (s, run) => s.getLevel(run.dim).getEntities().find(en => en.getTags().contains('cse_cap') == true && en.getTags().contains('cse' + run.num) == true && en.getTags().contains(CSE_SESSION) == true && en.isAlive())
// a captain who left with his chunk has lost his fight: he does not come back beside the one struck again
// (the type is written out: dune_duel.js, which names it, loads after this script)
EntityEvents.spawned('minecolonies:camppirate', e => {
  if (e.entity.getTags().contains('cse_cap') == true && !cseMem.coming) e.cancel()
})
// one second of a fight: the ways out, the poison he does not feel, his death
function cseFight(s, st, run) {
  let here = cseHere(s, run), captain = cseCaptain(s, run)
  if (!here.length || !captain) {   // nobody there, or he did not come back with his chunk: to be struck again
    run.fight = false
    if (captain) captain.discard()
    cseSay(s, run, TR('case.hunt.again').color('gray'))
    return true
  }
  // poison and wither do nothing to him: a fight is won by closing his ways, not by one dart
  opsCmd(s, run.dim, `effect clear @e[tag=cse_cap,tag=cse${run.num}] minecraft:poison`)
  opsCmd(s, run.dim, `effect clear @e[tag=cse_cap,tag=cse${run.num}] minecraft:wither`)
  let stands = [1, 2, 3].filter(i => here.some(q => Math.hypot(q.x - run.x0 - CSE_POSTS[i - 1][0] - 0.5, q.z - run.z0 - CSE_POSTS[i - 1][1] - 0.5) <= 2.5))
  // the Judge is one post more; nobody walks out of the smoke
  run.hunt.open = !run.hunt.smoke && caseOpenExits(run.hunt.posts.concat(run.hunt.judge ? [run.hunt.judge] : []), stands) >= 2 ? run.hunt.open + 1 : 0
  if (run.hunt.open > 0) here.forEach(q => q.setStatusMessage(TR('case.hunt.open', String(CSE_FLEE - run.hunt.open)).color('red')))
  if (run.hunt.open < CSE_FLEE) return false
  cseSay(s, run, TR('case.hunt.flee').color('red'))
  run.fight = false
  captain.discard()
  cseStop(s, st, run)   // he may be found again: /dune_case place
  return true
}
function cseWin(s, num) {
  let st = cseLoad(s), run = st.runs.find(r => r.num == num && r.fight)
  if (!run) return
  let camp = st.camps[run.owner], there = cseHere(s, run)
  cseSay(s, run, TR('case.hunt.win').color('gold'))
  asnTime(st, run, camp.n + '.hunt')
  let held = !!camp.forms && frmWin(s, st, run, camp, there)
  if (!held) cseStop(s, st, run)
  delete st.camps[run.owner]
  if (run.test) { cseSave(s, st); return }
  if (!camp.forms) cseReward(s, st, there, 'win' + camp.n, CASE.hunt)
  asnWin(st, run, camp, there)
  there.forEach(q => { st.cards[cseId(q)] = Math.min(CASE.campaigns, (st.cards[cseId(q)] || 0) + 1); q.tell(TR('case.card').color('green')) })
  cseSave(s, st)
}
// (the type is written out: dune_duel.js, which names it DUEL_TYPE, loads after this script)
EntityEvents.death('minecolonies:camppirate', e => {
  let tags = e.entity.getTags()
  if (tags.contains('cse_cap') != true) return
  let s = e.server, st = cseLoad(s), run = st.runs.find(r => tags.contains('cse' + r.num) == true)
  if (run) s.scheduleInTicks(1, () => cseWin(s, run.num))
})

ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 20 != 7) return
  let st = cseLoad(s), changed = false
  if (!st.runs.length && !st.trash.length) return
  let left = st.trash.filter(m => !cseTake(s, m))
  if (left.length != st.trash.length) {
    let back = st.trash.filter(m => left.indexOf(m) < 0).map(m => m[0])
    st.trash = left
    changed = true
    back.filter((d, i) => back.indexOf(d) == i).forEach(d => cseSweep(s, st, d))
  }
  st.runs.slice().forEach(run => {
    if (Date.now() - run.at > CSE_AWAY) { cseStop(s, st, run); changed = true; return }
    if (run.fight) { if (cseFight(s, st, run)) changed = true; else changed = changed || run.hunt.open > 0; return }
    // a play with a clock may close the case: nothing more is done with that yard
    if (run.act && run.act.w) { if (wspSecond(s, st, run)) changed = true; if (st.runs.indexOf(run) < 0) return }
    else if (run.act && asnSecond(s, st, run)) changed = true
    if (!cseHere(s, run).length || s.tickCount % 200 != 7) return
    // what a blast or anything else has taken is put back
    run.marks.forEach(m => { if (opsLoaded(s, { dim: m[0], x: m[1], z: m[3] }) && CRS_AIR.indexOf(opsBlockId(s, m[0], m[1], m[2], m[3])) >= 0) cseSet(s, m) })
    let there = []
    s.getLevel(run.dim).getEntities().forEach(en => { if (en.getTags().contains('cse' + run.num) == true) run.npcs.forEach(a => { if (en.getTags().contains('cse_' + a.i) == true) there.push(a.i) }) })
    run.npcs.forEach(a => { if (there.indexOf(a.i) < 0 && opsLoaded(s, { dim: run.dim, x: a.x, z: a.z })) cseSummon(s, run, a) })
    cseSweep(s, st, run.dim)
    run.at = Date.now()
    changed = true
  })
  if (changed) cseSave(s, st)
})

// ---------- clicks ----------
function cseTouch(e) {
  if (!e.player || !e.server) return null
  let b = e.block
  return cseKeys(e.server)[cseKey([String(e.level.dimension), b.x, b.y, b.z])] === undefined ? null : b
}
BlockEvents.broken(e => { if (cseTouch(e) !== null) { opsHandsOff(e.player, 'case.no.touch'); e.cancel() } })
BlockEvents.rightClicked(e => {
  let b = cseTouch(e)
  if (b === null) return
  let p = e.player, s = e.server, st = cseLoad(s), run = cseRunOf(st, p)
  if (String(e.hand) == 'MAIN_HAND' && run && wspBlock(s, p, st, run, b)) { e.cancel(); return }   // dune_whisper.js
  if (String(e.hand) == 'MAIN_HAND' && run && !run.hunt && !run.act) {
    let i = CSE_TRACES.findIndex(at => run.x0 + at[0] == b.x && run.z0 + at[1] == b.z)
    if (i >= 0 && run.case.read.indexOf(i) >= 0) p.tell(cseClue(caseDraw(st.camps[run.owner].seed, st.camps[run.owner].k), caseDraw(st.camps[run.owner].seed, st.camps[run.owner].k).clues[i]).color('white'))
    else if (i >= 0) cseButtons(s, p, [dvButton('case.button.read', 'gold', '/dune_case read ' + i, String(i + 1))])
  }
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || e.target.getTags().contains('cse_npc') != true) return
  if (String(e.hand) == 'MAIN_HAND') {
    let st = cseLoad(s), tags = e.target.getTags(), run = st.runs.find(r => tags.contains('cse' + r.num) == true)
    if (!run) e.target.discard()   // left of a yard which is over
    else if (run.m.indexOf(cseId(p)) < 0) cseNo(p, 'yours')
    else if (tags.contains('cse_judge') == true) { if (run.judge) frmHearing(s, p, st); else cseHuntCard(s, p, st.camps[run.owner]) }
    else if (run.act && run.act.w) wspPerson(s, p, st, run, run.npcs.find(n => tags.contains('cse_' + n.i) == true).i)
    else if (run.act) asnShow(s, p, st, run)
    else if (!run.hunt) {
      let camp = st.camps[run.owner], d = caseDraw(camp.seed, camp.k), a = run.npcs.find(n => tags.contains('cse_' + n.i) == true)
      yawTo(e.target, Math.atan2(a.x + 0.5 - p.x, p.z - a.z - 0.5) * 180 / Math.PI)   // dune_facing.js
      let w = d.people[a.i]
      p.tell(TR('case.look', TR('case.role.' + w.role), TR('case.hand.' + w.hand), TR('case.cloth.' + w.cloth)).color('gold'))
      let row = []
      if (run.case.asked.indexOf(a.i) >= 0) cseTold(p, camp, d, a.i)
      else if (a.i != run.case.silent) row.push(dvButton('case.button.ask', 'aqua', '/dune_case ask ' + a.i))
      else p.tell(TR('case.no.silent').color('red'))
      row.push(dvButton('case.button.accuse', 'red', '/dune_case accuse ' + a.i), dvButton('case.button.turn', 'light_purple', '/dune_case turn ' + a.i), dvButton('case.button.follow', 'yellow', '/dune_case follow ' + a.i))
      if (camp.forms && camp.forms.tried.indexOf(camp.k) < 0) row.push(dvButton('frm.button.charge', 'green', '/dune_case charge ' + a.i))
      cseButtons(s, p, row)
      let more = asnLook(p, st, run, camp, d, a.i)
      if (more.length) cseButtons(s, p, more)
    }
  }
  e.cancel()
})

// ---------- commands ----------
// for the operators: the draw and its truth
function cseReveal(s, p) {
  let st = cseLoad(s), run = cseRunOf(st, p), camp = st.camps[run ? run.owner : cseId(p)]
  if (!camp) { cseNo(p, 'none'); return }
  let habit = caseHabit(camp.seed)
  p.tell(TR('case.reveal.habit', TR(cseText(camp, 'case.motive.' + habit.motive)), TR(cseText(camp, 'case.move.' + habit.move)), TR('case.button.place.' + casePlaceOf(habit.move))).color('light_purple'))
  if (camp.k >= CASE.cases) return
  let d = caseDraw(camp.seed, camp.k)
  p.tell(TR('case.reveal.case', TR('case.role.' + CASE_ROLES[d.culprit]), TR(cseText(camp, 'case.move.' + d.move)), String(d.planted[0] + 1), String(d.planted[1] + 1)).color('light_purple'))
  if (asnPlotOf(camp).dancer) p.tell(TR(cseText(camp, 'case.dancer.sign')).color('light_purple'))
  if (run && run.act) p.tell(TR('case.reveal.answer', run.act.w ? wspReveal(st, run) : String(asnPuzzleOf(st, run).answer + 1)).color('light_purple'))
}
function cseSwitch(s, p, open) {
  let st = cseLoad(s)
  st.open = open
  if (!open) st.runs.slice().forEach(run => cseStop(s, st, run))
  cseSave(s, st)
  p.tell(TR(open ? 'case.opened' : 'case.off').color('gray'))
}
function cseDrop(s, p, sure) {
  let st = cseLoad(s), run = cseRunOf(st, p)
  if (!run) { cseNo(p, 'none'); return }
  if (run.owner != cseId(p)) { cseNo(p, 'yours'); return }
  if (!sure) { cseButtons(s, p, [dvButton('case.button.drop', 'red', '/dune_case drop sure')]); return }
  cseStop(s, st, run)
  cseSave(s, st)
  p.tell(TR('case.dropped').color('gray'))
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let read = C.literal('read'), ask = C.literal('ask'), guard = C.literal('guard'), place = C.literal('place'), post = C.literal('post')
  let how = { accuse: C.literal('accuse'), turn: C.literal('turn'), follow: C.literal('follow') }
  ;[0, 1, 2, 3, 4, 5].forEach(i => {
    read = read.then(C.literal(String(i)).executes(later((s, p) => cseWork(s, p, 'read', i))))
    ask = ask.then(C.literal(String(i)).executes(later((s, p) => cseWork(s, p, 'ask', i))))
    Object.keys(how).forEach(h => {
      how[h] = how[h].then(C.literal(String(i)).executes(later((s, p) => cseJudge(s, p, h, i, false)))
        .then(C.literal('sure').executes(later((s, p) => cseJudge(s, p, h, i, true)))))
    })
  })
  CASE_MOVES.concat(CASE_MOVES2).forEach(m => { guard = guard.then(C.literal(m).executes(later((s, p) => cseWork(s, p, 'guard', m)))) })
  CASE_PLACES.concat(CASE_PLACES2).forEach(x => { place = place.then(C.literal(x).executes(later((s, p) => csePlace(s, p, x)))) })
  ;[1, 2, 3].forEach(i => { post = post.then(C.literal(String(i)).executes(later((s, p) => csePost(s, p, i)))) })
  e.register(frmCommands(wspCommands(asnCommands(C.literal('dune_case').executes(later(cseCard))
    .then(C.literal('go').executes(later((s, p) => cseGo(s, p, null))))
    .then(read).then(ask).then(guard).then(how.accuse).then(how.turn).then(how.follow).then(place).then(post)
    .then(C.literal('strike').executes(later((s, p) => cseStrike(s, p, false))).then(C.literal('smoke').executes(later((s, p) => cseStrike(s, p, true)))))
    .then(C.literal('collar').executes(later((s, p) => { if (typeof slsCollar == 'function') slsCollar(s, p) })))
    .then(C.literal('drop').executes(later((s, p) => cseDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => cseDrop(s, p, true)))))
    .then(C.literal('on').requires(op).executes(later((s, p) => cseSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => cseSwitch(s, p, false))))
    .then(C.literal('test').requires(op).then(C.argument('seed', A.INTEGER.create(e)).executes(c => cseTest(c, A.INTEGER.getResult(c, 'seed'), 1))
      .then(C.argument('campaign', A.INTEGER.create(e)).executes(c => cseTest(c, A.INTEGER.getResult(c, 'seed'), A.INTEGER.getResult(c, 'campaign'))))))
    .then(C.literal('reveal').requires(op).executes(later(cseReveal)))
    // for the tests: every yard goes and all may be paid again
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = cseLoad(s)
      st.runs.slice().forEach(run => cseStop(s, st, run))
      st.camps = {}; st.done = {}; st.cards = {}
      st.hearings = {}; st.favor = {}; st.grudges = {}; st.defs = {}; st.works = {}; st.eyes = {}; st.eyesFoe = {}; st.last = {}; st.met = {}; st.times = []
      cseSave(s, st)
      p.tell(TR('case.reset').color('gray'))
    }))), C, later, op), C, later, op), C, later))
})
