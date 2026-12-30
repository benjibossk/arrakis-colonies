// The ages of the story in the game: the card, the council, the chronicle, the legacies, a new cycle, and the
// voices of the chapters. The rules and the data are in dune_eras_engine.js (tested by tools/test_eras.js):
// docs/LIVING_STORY.md, section 6. Saved in persistentData 'dune_eras' of the server; a world without it starts
// at the first era and keeps what was already done. Nothing here touches a base or a colony.

const eraMem = { told: {}, waits: false }
// deeds that change what follows: the group is told at once what they open and what they cost
const ERA_TOLD = ['desert_green', 'desert_kept', 'alia_falls', 'alia_saved']
const ERA_TOLD4 = ['emperor_falls', 'emperor_stands', 'reserve_sealed', 'reserve_shared']
const ERA_TOLD5 = ['matres_refused', 'matres_treaty', 'rakis_lost', 'rakis_saved']
const ERA_TOLD6 = ['orders_joined', 'orders_split', 'worms_home', 'worms_scattered']

const eraLoad = s => erasState(String(s.persistentData.getString('dune_eras') || ''))
const eraSave = (s, st) => s.persistentData.putString('dune_eras', JSON.stringify(st))
const eraWon = (s, h) => s.persistentData.getInt('dune_war_won_' + h) > 0

// what the milestones look at
function eraNow(s, st) {
  const facts = eraFacts(opsLoad(s).done, st.tally)
  facts.crown_muaddib = eraWon(s, 'atreides') || eraWon(s, 'fremen') ? 1 : 0
  facts.crown_other = eraWon(s, 'harkonnen') || eraWon(s, 'corrino') ? 1 : 0
  return facts
}

// A deed of the group, told by the script that saw it: 'warden', 'last_act', 'enfeil_won',
// 'battle_arrakeen', 'battle_enfeil' (the great battle calls it when it is won)
function eraDeed(s, id) {
  const st = eraLoad(s)
  st.tally[id] = (st.tally[id] || 0) + 1
  eraSave(s, st)
  if (ERA_TOLD.indexOf(id) >= 0) s.tell(TR('e3_told.' + id).color('gold'))
  if (ERA_TOLD4.indexOf(id) >= 0) s.tell(TR('e4_told.' + id).color('gold'))
  if (ERA_TOLD5.indexOf(id) >= 0) s.tell(TR('e5_told.' + id).color('gold'))
  if (ERA_TOLD6.indexOf(id) >= 0) s.tell(TR('e6_told.' + id).color('gold'))
}

// ---------- what other scripts ask ----------
const eraLegacy = (s, id) => eraHas(eraLoad(s), id)
const eraShows = (s, id) => eraGate(eraLoad(s), id, opsLoad(s).done) && !(typeof d5xShut == 'function' && d5xShut(s, id)) && !(typeof sboShut == 'function' && sboShut(s, id)) && !(typeof empShut == 'function' && empShut(s, id)) // dune_d5x.js, dune_sbo.js, dune_emperor.js
// veterans: the first company of a front operation has a quarter more health
function eraVeterans(s, op, squad) {
  if (squad != 1 || !(eraLegacy(s, 'veterans') || (typeof gdiVeterans == 'function' && gdiVeterans(s)))) return
  s.scheduleInTicks(2, () => {
    const who = `execute in ${FRONT_DIM} as @e[tag=dfo${op},tag=dfq${squad}] run`
    s.runCommandSilent(`${who} attribute @s minecraft:generic.max_health modifier add dune:veterans 0.25 add_multiplied_base`)
    s.runCommandSilent(`${who} effect give @s minecraft:instant_health 1 3`)
  })
}

// ---------- the card ----------
const eraName = era => TR('era.name.' + era.id)
const eraOption = (q, o) => TR('era.option.' + q + '.' + o)

const eraActive = s => Object.keys(frontActive(s)) // dune_front.js
function eraOpenLine(s, st) {
  const active = eraActive(s), voters = Object.keys(st.vote.votes)
  const all = voters.concat(active.filter(id => voters.indexOf(id) < 0))
  return TR('era.vote.open', String(Math.max(1, Math.ceil(eraLeft(st.vote, Date.now()) / 3600000))),
    String(voters.filter(id => eraAnswered(st.vote, id)).length), String(all.length)).color('aqua')
}

function eraCard(s, p) {
  const st = eraLoad(s), era = eraOf(st), facts = eraNow(s, st)
  p.tell(TR('era.title', String(era.n), eraName(era), String(st.cycle)).color('gold'))
  if (era.year && st.cycle == 1) p.tell(TR('era.year', era.year).color('gray'))
  eraProgress(st, facts).forEach(m => {
    let have = m.ways.map(w => w[1] / w[2]).reduce((a, b) => Math.max(a, b), 0)
    p.tell(TR(m.done ? 'era.done' : 'era.todo', TR('era.goal.' + era.id + '.' + m.id), String(Math.floor(have * 100))).color(m.done ? 'green' : 'white'))
  })
  // a question of the open vote is asked below, with its answers
  era.hinges.filter(h => !(st.vote && st.vote.questions.some(q => q.id == h.id))).forEach(h => {
    let last = eraLast(st, h.id)
    p.tell(TR('era.hinge.' + h.id).color('yellow'))
    if (last) p.tell(TR('era.last', eraOption(h.id, last)).color('dark_gray'))
  })
  st.legacy.forEach(l => p.tell(TR('era.held', eraOption('legacy', l)).color('dark_aqua')))
  const row = []
  if (st.vote) {
    p.tell(eraOpenLine(s, st))
    st.vote.questions.forEach(q => {
      let mine = (st.vote.votes[String(p.uuid)] || {})[q.id]
      let mark = eraLast(st, q.id)
      p.tell(TR('era.hinge.' + q.id).color('white'))
      if (mark && q.id != 'go') p.tell(TR('era.last', eraOption(q.id, mark)).color('dark_gray'))
      let buttons = []
      // the answer already given is told in words, not by its colour alone
      q.options.forEach(o => buttons.push(dvButton(mine == o ? 'era.choice.mine' : 'era.choice', mine == o ? 'green' : 'white',
        `/dune_era vote ${q.id} ${o}`, TO('era.option.' + q.id + '.' + o)), ' '))
      dvTellraw(s, p, buttons)
    })
  } else if (eraReady(st, facts)) {
    p.tell(TR('era.ready').color('green'))
    row.push(dvButton('era.button.council', 'gold', '/dune_era council'), ' ')
  }
  row.push(dvButton('era.button.chronicle', 'aqua', '/dune_era chronicle'))
  dvTellraw(s, p, row)
}

function eraHistory(s, p) {
  const st = eraLoad(s)
  p.tell(TR('era.chronicle').color('gold'))
  if (!st.past.length) p.tell(TR('era.chronicle.none').color('gray'))
  st.past.forEach(page => {
    let era = ERAS.filter(e => e.n == page.era)[0]
    p.tell(TR('era.title', String(page.era), eraName(era), String(page.cycle)).color('yellow'))
    if (page.ruler) p.tell(TR('era.ruler', warHouse(page.ruler)).color('gray'))
    era.hinges.forEach(h => p.tell(TR('era.line', TR('era.hinge.' + h.id), eraOption(h.id, page.hinges[h.id])).color('white')))
    if (page.legacy) p.tell(TR('era.held', eraOption('legacy', page.legacy)).color('dark_aqua'))
    Array.from(page.lines || []).forEach(n => p.tell(leadFact(null, n).color('dark_gray'))) // dune_leaders.js
    if (page.names && page.names.length) p.tell(TR('era.names', page.names.join(', ')).color('dark_gray'))
  })
  dvTellraw(s, p, [dvButton('era.button.card', 'aqua', '/dune_era'), ' ', dvButton('era.button.leaders', 'gray', '/dune_leaders chronicle')])
}

// ---------- the council ----------
function eraCouncil(s, p) {
  const st = eraLoad(s)
  if (!eraOpen(st, eraNow(s, st), Date.now())) { eraCard(s, p); return }
  eraSave(s, st)
  eraMem.told = {}
  eraMem.waits = false
  s.tell(TR('era.vote.called', String(p.username)).color('gold'))
  joueurs(s).forEach(q => {
    eraMem.told[String(q.username)] = true
    if (String(q.username) == String(p.username)) eraCard(s, q)
    else dvQuietly(() => eraCard(s, q)) // dune_voyages.js: the vote waits with the counsellor
  })
}
function eraChoose(s, p, question, choice) {
  const st = eraLoad(s)
  if (!eraVote(st, String(p.uuid), question, choice)) { p.tell(TR('era.vote.no').color('red')); return }
  st.vote.names = st.vote.names || {}
  st.vote.names[String(p.uuid)] = String(p.username)
  eraSave(s, st)
  p.tell(TR('era.vote.taken', TR('era.hinge.' + question), eraOption(question, choice)).color('gray'))
  if (!eraAnswered(st.vote, String(p.uuid))) { eraCard(s, p); return }
  p.tell(TR('era.vote.complete').color('green'))
  if (!eraDue(st, eraActive(s), Date.now())) p.tell(eraOpenLine(s, st))
}
// a fight or a mission under way: the council ends after it, a new cycle never cuts it short
function eraBusy(s) {
  const front = warGet(s).front, some = map => Object.keys(map).length > 0
  if (opsLive(opsLoad(s)) || frontMem.muster || (!!front && front.state == 'battle')) return true
  if (enfRun || (typeof jnBusy == 'function' && jnBusy())) return true // dune_enfeil.js, dune_junction.js
  return some(actSieges) || some(actFlights) || some(actCargos) || some(actAgonies) || some(duels) // dune_acts.js, dune_duel.js
}
function eraSettle(s) {
  if (eraBusy(s)) { s.tell(TR('era.vote.busy').color('gray')); return }
  const st = eraLoad(s), war = warGet(s), players = joueurs(s)
  const lines = war.lead ? eraKeep(war.lead.chronicle) : []
  // the page names those who are here and those who voted before leaving
  const names = players.map(p => String(p.username)), voted = (st.vote && st.vote.names) || {}
  Object.keys(voted).forEach(id => { if (names.indexOf(voted[id]) < 0) names.push(voted[id]) })
  const out = eraClose(st, eraNow(s, st), { day: war.day, ruler: war.ruler, names: names, lines: lines })
  if (out == 'none') return
  if (out == 'lapsed' || out == 'stay') {
    eraSave(s, st)
    s.tell(TR('era.vote.' + out).color('gray'))
    return
  }
  const page = st.past[st.past.length - 1]
  if (out == 'cycle') eraReset(s)
  else {
    let next = warGet(s)
    eraWar(page).forEach(m => {
      if (m[0] == 'aim') warAim(next, m[1], m[2])
      else next.pool[m[1]] = Math.max(0, next.pool[m[1]] + m[2])
    })
    warPut(s, next)
  }
  eraBegin(st, eraNow(s, st))
  st.said = ''
  eraSave(s, st)
  s.runCommandSilent(`title @a title ${TJ('era.name.' + eraOf(st).id, 'gold')}`)
  s.tell(TR(out == 'cycle' ? 'era.begins.cycle' : 'era.begins.next', eraName(eraOf(st))).color('gold'))
  if (page.legacy) s.tell(TR('era.held', eraOption('legacy', page.legacy)).color('dark_aqua'))
  // the story of the books is over: what the group made of it, then the next cycle
  if (out == 'cycle' && page.era == 6) eraEpilogue(st.past).forEach(k => s.tell(TR(k).color('gold')))
  s.tell(TR('era.safe').color('green'))
  players.forEach(p => { soundAt(p.level, p.x, p.y, p.z, 'minecraft:ui.toast.challenge_complete', 'master', 1, 1) })
}

// ---------- a new cycle: the war, the leaders, the operations and the stories start again ----------
function eraReset(s) {
  const old = warGet(s), d = s.persistentData
  if (frontLive(old)) frontSettle(s, old, 'late') // what was given to an open front is paid
  frontSweep(s) // dune_front.js: its soldiers leave
  depotRest(s) // dune_depots.js: so does the depot of a battle that was prepared
  const war = warNew()
  if (old.leadOff) war.leadOff = old.leadOff
  if (old.frontCount) war.frontCount = old.frontCount // an operation keeps its own number
  war.seed = warNewSeed()
  war.ruler = WAR_KEYS[Math.floor(Math.random() * WAR_KEYS.length)]
  warOrders(war)
  warPut(s, war) // no st.lead: the leaders draw new tempers
  const ops = opsLoad(s)
  opsForget(ops) // dune_ops.js: what the mission built is taken away
  ops.done = {}
  opsSave(s, ops)
  WAR_KEYS.forEach(h => { d.putInt('dune_war_won_' + h, 0); d.putBoolean('dune_atomic_' + h, false) })
  d.putString('dune_jihad', '')
  // these two remember a day of the war, which starts again at 0
  d.putString('dune_front_seen', '')
  d.putString('dune_choam', '')
  cwPut(s, cwRestart(cwGet(s), old.day)) // the wounded and their beds keep the time they had left
  d.putString('dune_quota', quotaKept(d.getString('dune_quota'))) // dune_quota_engine.js: the hidden spice stays
  if (typeof exodusReset == 'function') exodusReset(s) // dune_exodus.js: the works and the ways start again
  if (typeof dryReset == 'function') dryReset(s) // dune_dry.js: the grass of the desert comes back
  if (typeof jnReset == 'function') jnReset(s) // dune_junction.js
}
// What each player loses of it, at once or at the next visit
function eraPlayerReset(p, missed) {
  Object.keys(REP).forEach(f => {
    let r = getRep(p, f), after = eraHalfway(r, missed)
    if (after != r) addRep(p, after - r, 'era', f)
  })
  const d = p.persistentData
  WAR_KEYS.forEach(h => {
    d.putInt('war_honoured_' + h, 0)
    d.putInt('war_first_' + h, 0)
    d.putBoolean('story_' + h + '_last', false)
    d.putBoolean('act_called_' + h, false)
  })
  d.putInt('war_day', -1)
  d.putInt('jihad_day', -1)
}
// end of the reset

// ---------- every second ----------
function eraPlayer(s, st, p) {
  const d = p.persistentData, name = String(p.username), missed = eraMissed(st, d.getInt('era_cycle'))
  if (missed > 0) eraPlayerReset(p, missed)
  if (d.getInt('era_cycle') != st.cycle) d.putInt('era_cycle', st.cycle)
  // a banner for each age lived, at the next visit for those who were away
  const seen = d.getInt('era_banners')
  if (seen != st.pages) {
    d.putInt('era_banners', st.pages)
    eraOwed(st, seen).forEach(page => {
      let era = ERAS.filter(e => e.n == page.era)[0]
      s.runCommandSilent(`give ${name} ${era.banner},custom_name='${TJ('era.name.' + era.id, 'gold')}']`)
    })
  }
  // an ending lived before the eras existed counts for the first one
  if (st.era == 1 && st.cycle == 1 && !st.tally.last_act && getFaction(p) && storyWon(p, 'last')) {
    eraDeed(s, 'last_act')
    st.tally.last_act = 1 // once, not once per player
  }
  // at each visit, until every question is answered
  if (st.vote && !eraMem.told[name]) {
    eraMem.told[name] = true
    if (!eraAnswered(st.vote, String(p.uuid)) && eraLeft(st.vote, Date.now()) > 0) eraCard(s, p)
  }
}
// The voice of a chapter when one of its steps begins
function eraVoices(s, st) {
  const data = opsLoad(s)
  if (!opsLive(data)) return
  const run = data.run, chapter = chapterOf(run.id)
  if (!chapter) return
  const step = opsNow(run).id, key = run.num + ':' + step, who = chapter.voices[run.id][step]
  if (st.said == key) return
  st.said = key
  eraSave(s, st)
  if (who) s.tell(TR('lead.quote', TR('era.who.' + who).color('yellow'), TR('era.line.' + run.id + '.' + step)))
}
function eraSecond(s) {
  const players = joueurs(s), told = {}
  // who left is reminded at the next visit
  players.forEach(p => { if (eraMem.told[String(p.username)]) told[String(p.username)] = true })
  eraMem.told = told
  if (!players.length) return
  let st = eraLoad(s)
  if (st.vote && !st.vote.at) { // a council opened by an older version
    st.vote.at = Date.now()
    eraSave(s, st)
  }
  players.forEach(p => eraPlayer(s, st, p))
  st = eraLoad(s)
  eraVoices(s, st)
  if (!st.vote || !eraDue(st, eraActive(s), Date.now())) return
  if (!eraBusy(s)) { eraSettle(s); return }
  if (eraMem.waits) return
  eraMem.waits = true
  s.tell(TR('era.vote.busy').color('gray'))
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 == 13) eraSecond(e.server)
})

// the Warden of the testing station falls to players
EntityEvents.death(e => {
  const en = e.entity
  if (en.getTags().contains('dune_boss') && wardenWho(en).length) eraDeed(en.server, 'warden') // dune_boss.js
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = src => src.hasPermission(2)
  const server = fn => c => {
    const s = c.source.server
    s.scheduleInTicks(1, () => fn(s))
    return 1
  }
  const vote = C.literal('vote')
  const questions = {}
  ERAS.forEach(era => era.hinges.forEach(h => { questions[h.id] = h.options }))
  questions.legacy = Object.keys(LEGACIES)
  questions.go = ['yes', 'no', 'cycle']
  Object.keys(questions).forEach(q => {
    let node = C.literal(q)
    questions[q].forEach(o => { node = node.then(C.literal(o).executes(later((s, p) => eraChoose(s, p, q, o)))) })
    vote.then(node)
  })
  let deed = C.literal('deed').requires(op)
  ;ERA_DEEDS.forEach(id => {
    deed = deed.then(C.literal(id).executes(server(s => { eraDeed(s, id); s.tell(TR('era.op.deed', id).color('gray')) })))
  })
  e.register(C.literal('dune_era').executes(later((s, p) => eraCard(s, p)))
    .then(C.literal('chronicle').executes(later((s, p) => eraHistory(s, p))))
    .then(C.literal('council').executes(later((s, p) => eraCouncil(s, p))))
    .then(vote)
    .then(deed)
    .then(C.literal('close').requires(op).executes(server(s => eraSettle(s))))
    .then(C.literal('forget').requires(op).executes(server(s => { s.persistentData.putString('dune_eras', ''); s.tell(TR('era.op.forget').color('gray')) })))
  )
})
