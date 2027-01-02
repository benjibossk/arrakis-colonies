// The four great schools as a choice (#18): one school at a time, a teacher, a fee, one ability.
// Enrolment is no skill tree: everybody shares the common one (dune_common_skills.js). This is what a teacher adds.
//   Bene Gesserit -> prana-bindu: once a day the body turns a poison aside, by itself or on demand.
//   Swordmaster   -> a blade passes a Holtzman shield without sneaking (dune_shield.js).
//   Mentat        -> once a day, tomorrow's battles and spice price (dune_war.js), without sapho.
//   Planetologist -> on Arrakis, reads the storms, the uncovered wrecks and the harvest patrol.
const SCHOOL_FEE = { solari: 64, spice: 16 }
const SCHOOLS = { bene_gesserit: 'reverend_mother', swordmaster: 'gurney', mentat: 'mentat_master', planetologist: 'planetologist' }
const SCHOOL_POISONS = ['minecraft:poison', 'minecraft:wither', 'minecraft:nausea', 'minecraft:hunger']

const schoolOf = p => {
  const id = String(p.persistentData.getString('school') || '')
  return SCHOOLS[id] ? id : ''
}
const schoolName = id => TR('school.name.' + id).color('light_purple')
// Kept as day + 1, so that a player who never used it is not taken for one who did on day 0
const schoolToday = s => Math.floor(campNow(s) / 24000) + 1
const schoolSpent = (s, p) => p.persistentData.getDouble('school_day') == schoolToday(s)
const schoolSpend = (s, p) => p.persistentData.putDouble('school_day', schoolToday(s))
const schoolUseButton = () => dvButton('school.button.use', 'light_purple', '/dune_school use')

function schoolBlade(shooter) {
  return shooter.isPlayer() && schoolOf(shooter) == 'swordmaster' && boutBlade(shooter.mainHandItem)
}

// Called by dune_poison.js before a poison takes hold: true when the school turns it aside
function schoolPurge(p) {
  if (schoolOf(p) != 'bene_gesserit' || schoolSpent(p.server, p)) return false
  schoolSpend(p.server, p)
  p.tell(TR('school.purged').color('light_purple'))
  return true
}

function schoolOffer(s, p, id) {
  const who = SCHOOLS[id], mine = schoolOf(p)
  sietchSays(p, who, TR('school.offer.' + id))
  p.tell(TR('school.ability.' + id).color('light_purple'))
  if (mine == id) {
    p.tell(TR('school.already', schoolName(id)).color('gray'))
    if (id != 'swordmaster') dvTellraw(s, p, [schoolUseButton()])
    if (id == 'bene_gesserit') voixOffer(s, p)   // dune_voix_school.js
    return
  }
  if (id == 'bene_gesserit') voixOffer(s, p)
  p.tell(TR('school.fee', String(SCHOOL_FEE.solari), String(SCHOOL_FEE.spice)).color('gold'))
  if (mine != '') p.tell(TR('school.leave', schoolName(mine)).color('yellow')) // not red: dune-ui would keep a red line out of the teacher's window
  dvTellraw(s, p, [dvButton('school.button.join', 'gold', `/dune_school join ${id}`)])
}

function schoolJoin(s, p, id) {
  if (!SCHOOLS[id] || schoolOf(p) == id) return
  if (!smugNear(p, SCHOOLS[id])) return p.tell(TR('school.far').color('red'))
  if (dvCount(p, 'dune:solari') < SCHOOL_FEE.solari || dvCount(p, 'dunemm:spice') < SCHOOL_FEE.spice) {
    return p.tell(TR('school.poor', String(SCHOOL_FEE.solari), String(SCHOOL_FEE.spice)).color('red'))
  }
  dvTake(p, 'dune:solari', SCHOOL_FEE.solari, 'schools')
  dvTake(p, 'dunemm:spice', SCHOOL_FEE.spice)
  // the day's use is not given back by changing school
  p.persistentData.putString('school', id)
  p.tell(TR('school.joined', schoolName(id)).color('green'))
  if (id != 'swordmaster') dvTellraw(s, p, [schoolUseButton()])
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 'player', 0.8, 0.9)
}

function schoolStatus(s, p) {
  const id = schoolOf(p)
  if (id == '') p.tell(TR('school.none').color('gray'))
  else {
    p.tell(TR('school.status', schoolName(id)).color('gold'))
    p.tell(TR('school.ability.' + id).color('gray'))
    if (id != 'swordmaster') dvTellraw(s, p, [schoolUseButton()])
  }
  p.tell(TR('school.where').color('dark_gray'))
}

function schoolCalm(s, p) {
  if (!SCHOOL_POISONS.some(e => p.potionEffects.isActive(e))) return p.tell(TR('school.purge_none').color('gray'))
  if (schoolSpent(s, p)) return p.tell(TR('school.used').color('red'))
  schoolSpend(s, p)
  SCHOOL_POISONS.forEach(e => s.runCommandSilent(`effect clear ${p.username} ${e}`))
  p.tell(TR('school.purged').color('light_purple'))
}

// The day is played from its seed on a copy of the war: what happens if nobody lifts a finger
function schoolForecast(s, p) {
  if (schoolSpent(s, p)) return p.tell(TR('school.used').color('red'))
  schoolSpend(s, p)
  const st = warGet(s), battles = warForecast(st), next = JSON.parse(JSON.stringify(st))
  p.tell(TR('war.mentat.title').color('dark_red'))
  if (battles.length == 0) p.tell(TR('war.mentat.none').color('gray'))
  battles.forEach(n => p.tell(TR('war.mentat.attack', warHouse(n[1]), TR('war.land.' + n[2]), warHouse(n[3])).color('gray')))
  leadMentat(p, st)
  warTurn(next, warSeeded(st.seed))
  p.tell(TR('school.price_tomorrow').color('dark_red'))
  warMarketLines(next).forEach(line => p.tell(line))
  p.tell(TR('war.mentat.caveat').color('dark_gray'))
}

function schoolSurvey(s, p) {
  if (String(p.level.dimension) != 'dune:arrakis') return p.tell(TR('school.not_here').color('red'))
  const d = s.persistentData, next = d.getDouble('deep_next')
  const sky = d.getInt('storm_left') > 0 ? 'blowing' : d.getInt('storm_warn') > 0 ? 'coming' : 'calm'
  p.tell(TR('school.storm.' + sky).color('gold'))
  if (next > 0) p.tell(TR('storm.next_days', String(Math.max(1, Math.ceil((next - stormNow(s)) / STORM_DAY)))).color('gray'))
  let best = null, far = 0
  deepSites(s).forEach(site => {
    if (site.s !== 'live' || DEEP_KINDS[site.k].event) return
    let b = deepBox(site), x = Math.floor(site.x + b.w / 2), z = Math.floor(site.z + b.l / 2)
    let way = Math.sqrt((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z))
    if (best == null || way < far) { best = { k: site.k, x: x, z: z }; far = way }
  })
  if (best == null) p.tell(TR('school.wreck_none').color('gray'))
  else p.tell(TR('school.wreck', TR('storm.k_' + DEEP_KINDS[best.k].name), String(best.x), String(best.z), String(Math.round(far)),
    direction(best.x - p.x, best.z - p.z)).color('yellow'))
  const patrol = harvSite(s)
  if (patrol != null && patrol.s === 'live') harvTell(patrol, p)
}

function schoolUse(s, p) {
  const id = schoolOf(p)
  if (id == 'bene_gesserit') schoolCalm(s, p)
  else if (id == 'mentat') schoolForecast(s, p)
  else if (id == 'planetologist') schoolSurvey(s, p)
  else if (id == 'swordmaster') p.tell(TR('school.ability.swordmaster').color('gray'))
  else schoolStatus(s, p)
}

// Sneak and right-click the teacher with an empty hand (the Mentat Master has nothing else to say)
ItemEvents.entityInteracted(e => {
  const p = e.player, t = e.target
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(t.type) != 'easy_npc:humanoid' || !p.mainHandItem.isEmpty()) return
  const id = Object.keys(SCHOOLS).find(k => t.tags.contains('dune_npc_' + SCHOOLS[k]))
  if (!id) return
  if (p.isCrouching() || id == 'mentat') {
    schoolOffer(e.server, p, id)
    return e.cancel()
  }
  const seen = 'school_hint_' + id
  if (p.persistentData.getBoolean(seen)) return
  p.persistentData.putBoolean(seen, true)
  e.server.scheduleInTicks(20, () => p.tell(TR('school.hint').color('dark_gray')))
})

PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server
  s.scheduleInTicks(200, () => {
    const q = playerNamed(s, p.username)
    if (!q || schoolOf(q) == '' || schoolOf(q) == 'swordmaster') return
    dvTellraw(s, q, [schoolUseButton()])
  })
})

ServerEvents.commandRegistry(e => {
  const C = e.commands, A = e.arguments
  const later = run => c => {
    const p = c.source.player, s = c.source.server
    if (p) s.scheduleInTicks(1, () => run(s, p, c))
    return 1
  }
  const onPlayer = run => c => {
    const s = c.source.server, q = playerNamed(s, A.STRING.getResult(c, 'player'))
    if (!q) return 0
    run(s, q, c)
    return 1
  }
  const op = src => src.hasPermission(2)
  const cmd = C.literal('dune_school').executes(later((s, p) => schoolStatus(s, p)))
  cmd.then(C.literal('join').then(C.argument('id', A.STRING.create(e))
    .executes(later((s, p, c) => schoolJoin(s, p, String(A.STRING.getResult(c, 'id')))))))
  cmd.then(C.literal('use').executes(later((s, p) => schoolUse(s, p))))
  // test tools: give or remove a school without the fee, give back the day's use
  cmd.then(C.literal('set').requires(op).then(C.argument('player', A.STRING.create(e)).then(C.argument('id', A.STRING.create(e))
    .executes(onPlayer((s, q, c) => {
      const id = String(A.STRING.getResult(c, 'id'))
      q.persistentData.putString('school', SCHOOLS[id] ? id : '')
      c.source.sendSuccess(Component.literal(`${q.username}: ${schoolOf(q) || 'none'}`), false)
    })))))
  cmd.then(C.literal('reset').requires(op).then(C.argument('player', A.STRING.create(e))
    .executes(onPlayer((s, q, c) => {
      q.persistentData.putDouble('school_day', 0)
      c.source.sendSuccess(Component.literal(`${q.username}: daily use given back`), false)
    }))))
  e.register(cmd)
})
