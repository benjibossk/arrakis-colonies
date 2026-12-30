// Written battle plans in the game (rules: dune_plan_orders_engine.js). /dune_tactics: write three groups of steps,
// then launch them on an exercise, a great battle, a front, or soldiers of the lands. Read once a second.
// An exercise pays nothing. Closed until /dune_tactics on.
const pordMem = {}                          // player id -> the plan being played
const PORD_LETTERS = ['A', 'B', 'C']
const PORD_TROOPS = { atreides: 'atreides_trooper', harkonnen: 'harkonnen_trooper', corrino: 'corrino_trooper', fremen: 'fremen_warrior', smugglers: 'smuggler_trooper' }
const PORD_MEN = 4                          // soldiers of each group of an exercise
const PORD_HUNT = 12           // a soldier who holds chases no further than this (Soldier.java, CHASE)
const PORD_THERE = 5           // a man this near his goal has arrived: four men do not stand on one block
const PORD_AWAY = 96                        // a leader further than this gives up the exercise
const pordOpen = s => s.persistentData.getBoolean('dune_tactics_on')
const pordTesting = s => s.persistentData.getBoolean('dune_tactics_test')

function pordLoad(p) {
  let raw = null
  try { raw = JSON.parse(String(p.persistentData.getString('pord_plan') || 'null')) } catch (x) { raw = null }
  return pordRead(raw)
}
const pordSave = (p, plan) => p.persistentData.putString('pord_plan', JSON.stringify(plan))
const pordStepText = x => x.order == 'follow' ? TR('pord.line.follow', TR('pord.when.' + x.when))
  : TR('pord.line', TR('pord.when.' + x.when), TR('pord.order.' + x.order), TR('pord.where.' + x.where))

// ---------- windows ----------
function pordCard(s, p) {
  const plan = pordLoad(p), buttons = [TO('pord.pick')]
  p.tell(TR('pord.title').color('gold'))
  p.tell(TR('pord.intro').color('gray'))
  for (let g = 0; g < PORD_GROUPS; g++) {
    p.tell(TR('pord.group', PORD_LETTERS[g]).color('aqua'))
    if (!plan.groups[g].length) p.tell(TR('pord.nothing').color('gray'))
    plan.groups[g].forEach((x, i) => p.tell(Text.of(' ' + (i + 1) + '. ').color('gray').append(pordStepText(x).color('white'))))
    if (plan.groups[g].length < PORD_STEPS) buttons.push(' ', dvButton('pord.button.add', 'green', '/dune_tactics add ' + g, PORD_LETTERS[g]))
    if (plan.groups[g].length) buttons.push(' ', dvButton('pord.button.drop', 'gray', '/dune_tactics drop ' + g, PORD_LETTERS[g]))
  }
  buttons.push(' ', dvButton('pord.button.go', 'gold', '/dune_tactics go'), ' ', dvButton('pord.button.signal', 'yellow', '/dune_tactics signal'),
    ' ', dvButton('pord.button.stop', 'red', '/dune_tactics stop'), ' ', dvButton('pord.button.drills', 'aqua', '/dune_tactics drill'))
  dvTellraw(s, p, buttons)
  // a copy goes to a friend who stands near
  if (!pordEmpty(plan)) dvPick(s, p, joueurs(s).filter(q => q != p && String(q.level.dimension) == String(p.level.dimension) && Math.hypot(q.x - p.x, q.z - p.z) < 48).slice(0, 7)
    .map(q => [TO('csl.do.pord_give', String(q.username)), '/dune_tactics give ' + q.username]))
}
// The three questions of a step, one window each, all the answers in one message
function pordAsk(s, p, g, when, order) {
  if (g < 0 || g >= PORD_GROUPS) return
  const base = '/dune_tactics add ' + g
  let list = !when ? PORD_WHEN : !order ? PORD_ORDERS : PORD_WHERE
  let kind = !when ? 'when' : !order ? 'order' : 'where'
  const parts = [TO('pord.ask.' + kind, PORD_LETTERS[g])]
  list.forEach(k => parts.push(' ', dvButton('pord.' + kind + '.' + k, 'aqua', base + (when ? ' ' + when : '') + (order ? ' ' + order : '') + ' ' + k)))
  dvTellraw(s, p, parts)
}
function pordWrite(s, p, g, when, order, where) {
  const plan = pordLoad(p), why = pordAdd(plan, g, when, order, where)
  if (why) { p.tell(TR('pord.' + why).color('red')); return }
  pordSave(p, plan)
  pordCard(s, p)
}
function pordErase(s, p, g) {
  const plan = pordLoad(p)
  pordDrop(plan, g)
  pordSave(p, plan)
  pordCard(s, p)
}
function pordGiveTo(s, p, name) {
  const other = playerNamed(s, name), plan = pordLoad(p)
  if (!other || other == p) { p.tell(TR('pord.give.who').color('red')); return }
  if (pordEmpty(plan)) { p.tell(TR('pord.empty').color('red')); return }
  pordSave(other, plan)
  other.tell(TR('pord.given', String(p.username)).color('green'))
  p.tell(TR('pord.gave', String(other.username)).color('green'))
}

// ---------- where a plan is played ----------
// Companies of the great battle for this leader: theirs first, then free ones, the reserve last
function pordCompanies(s, p) {
  const run = battleMem.run, me = frontId(p)
  return run.b.companies.filter(c => c.n > 0 && (!c.owner || c.owner == me || !frontOnline(s, c.owner)))
    .sort((a, b) => (a.owner == me ? 0 : 1) - (b.owner == me ? 0 : 1) || (a.sector >= 3 ? 1 : 0) - (b.sector >= 3 ? 1 : 0) || a.id - b.id)
    .slice(0, PORD_GROUPS).map(c => c.id)
}
function pordSquads(s, p) {
  const f = warGet(s).front, me = frontId(p)
  return f.squads.filter(q => q.men.length && (!q.owner || q.owner == me || !frontOnline(s, q.owner)) && frontSoldiers(s, 'dfq' + q.id).length)
    .slice(0, PORD_GROUPS).map(q => q.id)
}
const pordFrontHeld = f => {
  let n = 0
  for (let i = 0; i < f.posts; i++) if (f.squads.some(q => q.post == i && q.men.length > 0)) n++
  return n
}
// Soldiers of the lands of my House within reach, shared into three groups
function pordLandsMen(s, p) {
  const ix = fieldScan(s), mine = 'land-' + getFaction(p) + '-', out = [[], [], []]
  let n = 0
  Object.keys(ix.groups).filter(k => k.indexOf(mine) == 0).forEach(k => ix.groups[k].ours.forEach(en => {
    if (frontFar(p, en.x, en.z) <= FIELD_SEE) out[n++ % PORD_GROUPS].push(String(en.uuid))
  }))
  return n ? out : null
}
function pordTarget(s, p) {
  const id = frontId(p)
  if (battleMem.run && battleMem.run.ids.indexOf(id) >= 0) {
    let map = pordCompanies(s, p)
    if (map.length) return { kind: 'battle', key: battleMem.run, map: map, base: { guns: battleMem.run.b.foeGuns, lines: battleMem.run.b.sectors.map(c => c.line) } }
  }
  const st = warGet(s)
  if (frontLive(st) && String(p.level.dimension) == FRONT_DIM) {
    let map = pordSquads(s, p)
    if (map.length) return { kind: 'front', key: st.front.id, map: map, base: { gun: !!(frontMem.bat && frontMem.bat.gun), held: pordFrontHeld(st.front) } }
  }
  if (String(p.level.dimension) == FRONT_DIM) {
    let men = pordLandsMen(s, p)
    if (men) return { kind: 'lands', map: men, from: { x: p.x, z: p.z }, face: yawOf(p), base: {} }
  }
  return null
}

function pordGo(s, p) {
  const id = frontId(p), plan = pordLoad(p)
  if (pordEmpty(plan)) { p.tell(TR('pord.empty').color('red')); return }
  let now = pordMem[id]
  if (now && now.kind == 'drill') {
    if (now.run) { p.tell(TR('pord.already').color('gray')); return }
    now.plan = plan
    now.run = pordRun()
  } else {
    now = pordTarget(s, p)
    if (!now) { p.tell(TR('pord.nowhere').color('red')); return }
    now.plan = plan
    now.run = pordRun()
    pordMem[id] = now
  }
  p.tell(TR('pord.go', TR('pord.kind.' + now.kind)).color('gold'))
  pordPlay(s, p, now, {})
}
function pordSignalCmd(s, p) {
  const now = pordMem[frontId(p)]
  if (!now || !now.run) { p.tell(TR('pord.idle').color('gray')); return }
  p.tell(TR(pordSignal(now.plan, now.run) ? 'pord.signal' : 'pord.signal.none').color('yellow'))
}
function pordStopCmd(s, p) {
  const id = frontId(p), now = pordMem[id]
  if (!now) { p.tell(TR('pord.idle').color('gray')); return }
  pordEnd(s, id)
  p.tell(TR('pord.stopped').color('gray'))
}
// The command baton gets a signal button while a plan is played (dune_baton.js)
const pordBaton = p => pordMem[frontId(p)] && pordMem[frontId(p)].run ? [' ', dvButton('pord.button.signal', 'yellow', '/dune_tactics signal')] : []

// ---------- orders ----------
function pordApply(s, p, now, g, step) {
  if (now.kind == 'battle') {
    let co = now.map[g]
    if (co === undefined) return false
    let sector = PORD_WHERE.indexOf(step.where) // left 0, centre 1, right 2, rear: the reserve
    battleCommand(s, p, co, step.order, step.order == 'follow' ? undefined : sector)
    // refused (no powder, the company is gone): battleCommand has said why
    return battleMem.run.b.companies.some(c => c.id == co && c.order == step.order && (step.order == 'follow' || c.sector == sector))
  }
  if (now.kind == 'front') {
    let gid = now.map[g], f = warGet(s).front
    if (gid === undefined) return false
    let site = frontSite(s), at = step.where == 'rear' ? frontCampAt(site)
      : frontPostAt(site, f, step.where == 'left' ? 0 : step.where == 'right' ? f.posts - 1 : Math.floor(f.posts / 2))
    frontCommandGroup(s, p, gid, step.order, { x: at.x, z: at.z })
    return true
  }
  const at = pordPlace(now.from, now.face, step.where, now.kind == 'drill'), men = pordMen(s, now, g)
  if (!men.length) return false
  const y = frontHigh(frontLevel(s), at.x, at.z)
  men.forEach(en => en.frontOrder(step.order, at.x, y, at.z, step.order == 'follow' ? String(p.uuid) : ''))
  return true
}
function pordMen(s, now, g) {
  const ix = fieldScan(s)
  if (now.kind == 'drill') return fieldGroup(ix, 'drill-' + PORD_LETTERS[g]).ours
  const out = []
  Object.keys(ix.groups).forEach(k => ix.groups[k].ours.forEach(en => { if (now.map[g].indexOf(String(en.uuid)) >= 0) out.push(en) }))
  return out
}
// What happened on the ground since the launch
function pordFacts(s, now) {
  if (now.kind == 'battle') {
    let b = battleMem.run.b
    return { gun: b.foeGuns < now.base.guns, post: b.sectors.some((c, i) => c.line > now.base.lines[i]) }
  }
  if (now.kind == 'front') {
    let f = warGet(s).front
    return { gun: now.base.gun && !!frontMem.bat && !frontMem.bat.gun, post: pordFrontHeld(f) > now.base.held }
  }
  if (now.kind == 'drill') return { gun: now.spots.some(x => x.kind == 'gun' && x.left == 0), post: now.spots.some(x => x.kind == 'post' && x.taken) }
  return {}
}
function pordPlay(s, p, now, facts) {
  pordStep(now.plan, now.run, facts).forEach(f => {
    const done = pordApply(s, p, now, f[0], f[1])
    p.tell(TR(done ? 'pord.fired' : 'pord.lost', PORD_LETTERS[f[0]], pordStepText(f[1])).color(done ? 'aqua' : 'red'))
    if (pordTesting(s)) p.tell(Text.of('[test] ' + f[0] + ' ' + f[1].when + ' ' + f[1].order + ' ' + f[1].where).color('dark_gray'))
  })
}

// ---------- exercises ----------
function pordDrillList(s, p) {
  const parts = [TO('pord.drill.pick')]
  for (let i = 0; i < PORD_DRILLS.length; i++) {
    let won = p.persistentData.getInt('pord_won_' + i) > 0
    parts.push(' ', dvButton('pord.drill.button', won ? 'green' : 'aqua', '/dune_tactics drill ' + (i + 1), String(i + 1)))
  }
  dvTellraw(s, p, parts)
}
function pordDrillStart(s, p, n) {
  const d = PORD_DRILLS[n - 1], id = frontId(p)
  if (!d) { p.tell(TR('pord.bad').color('red')); return }
  if (String(p.level.dimension) != FRONT_DIM) { p.tell(TR('pord.drill.planet').color('red')); return }
  if (frontMem.bat || frontMem.muster || (typeof battleBusy == 'function' && battleBusy())) { p.tell(TR('pord.drill.war').color('red')); return }
  if (Object.keys(pordMem).some(k => k != id && pordMem[k].kind == 'drill')) { p.tell(TR('pord.drill.taken').color('red')); return }
  pordEnd(s, id)
  const ix = fieldScan(s), now = { kind: 'drill', n: n, from: { x: Math.floor(p.x), z: Math.floor(p.z) }, face: yawOf(p), t: 0, run: null, waves: d.waves.slice(0), sent: [], goals: {}, spots: [] }
  const troop = PORD_TROOPS[getFaction(p)] || 'atreides_trooper'
  const want = d.spots.reduce((a, x) => a + x[2], 0) + d.waves.reduce((a, x) => a + x[2], 0) + PORD_MEN * PORD_GROUPS
  let short = fieldRoom(s, ix) < want
  for (let g = 0; g < PORD_GROUPS && !short; g++) {
    let at = pordAt(now.from, now.face, 3, (g - 1) * 6)
    for (let i = 0; i < PORD_MEN; i++) if (!fieldSummon(s, ix, 'drill-' + PORD_LETTERS[g], troop, 'ours', at, at, 'hold', '')) short = true
  }
  d.spots.forEach((x, k) => {
    let at = pordPlace(now.from, now.face, x[0], true)
    now.spots.push({ where: x[0], kind: x[1], at: at, left: x[2], taken: false })
    for (let i = 0; i < x[2] && !short; i++) if (!fieldSummon(s, ix, 'drill-e' + k, i % 2 ? 'brigand_rifleman' : 'brigand', 'theirs', at, at, 'hold', '')) short = true
  })
  if (short) {
    pordDismiss(s)
    p.tell(TR('pord.drill.room').color('red'))
    return
  }
  pordMem[id] = now
  p.tell(TR('pord.drill.ready', String(n)).color('gold'))
  now.spots.forEach(x => p.tell(TR('pord.drill.spot.' + x.kind, TR('pord.where.' + x.where), String(x.left)).color('gray')))
  if (d.waves.length) p.tell(TR('pord.drill.waves', String(d.waves.length)).color('gray'))
}
function pordDismiss(s) {
  const ix = fieldScan(s)
  Object.keys(ix.groups).forEach(k => { if (k.indexOf('drill-') == 0) fieldDismiss(ix.groups[k]) })
}
function pordEnd(s, id) {
  const now = pordMem[id]
  if (!now) return
  delete pordMem[id]
  if (now.kind == 'drill') pordDismiss(s)
}
// A man of a wave who has reached his place and sees nobody walks on to the nearest of the player's men. The order stays
// 'march' at its end (Soldier.java), so his goal is kept here: he is told once a walk, never every second.
function pordHunt(s, en, men, now, rear) {
  if (en.getTarget()) return
  const id = String(en.uuid), goal = now.goals[id] || rear
  if (String(en.frontOrderName()) == 'march' && Math.hypot(goal.x - en.x, goal.z - en.z) > PORD_THERE) return
  let near = null, far = 0
  men.forEach(m => {
    let d = Math.hypot(m.x - en.x, m.z - en.z)
    if (!near || d < far) { near = m; far = d }
  })
  if (!near || far <= PORD_HUNT) return
  now.goals[id] = { x: near.x, z: near.z }
  en.frontOrder('march', near.x, frontHigh(frontLevel(s), near.x, near.z), near.z, '')
}
// One second of an exercise: waves, what is left, marks on the ground
function pordDrillSecond(s, p, now) {
  const ix = fieldScan(s), id = frontId(p)
  let ours = 0, men = []
  for (let g = 0; g < PORD_GROUPS; g++) men = men.concat(fieldGroup(ix, 'drill-' + PORD_LETTERS[g]).ours)
  ours = men.length
  if (now.run) now.t++
  const rear = pordPlace(now.from, now.face, 'rear', true)
  // The men of the waves already sent; those of this very second are not in ix yet
  let coming = 0
  now.sent.forEach(key => {
    let wave = fieldGroup(ix, key).theirs
    coming += wave.length
    wave.forEach(en => pordHunt(s, en, men, now, rear))
  })
  now.waves = now.waves.filter((w, k) => {
    if (!now.run || now.t < w[0]) return true
    let from = pordPlace(now.from, now.face, w[1], true)
    for (let i = 0; i < w[2]; i++) if (fieldSummon(s, ix, 'drill-w' + w[0], 'brigand', 'theirs', from, rear, 'march', '')) coming++
    if (now.sent.indexOf('drill-w' + w[0]) < 0) now.sent.push('drill-w' + w[0])
    p.tell(TR('pord.drill.wave', TR('pord.where.' + w[1])).color('red'))
    return false
  })
  now.spots.forEach((x, k) => {
    x.left = fieldGroup(ix, 'drill-e' + k).theirs.length
    if (x.kind == 'post' && x.left == 0 && !x.taken) {
      let near = false
      for (let g = 0; g < PORD_GROUPS; g++) near = near || fieldGroup(ix, 'drill-' + PORD_LETTERS[g]).ours.some(en => Math.hypot(en.x - x.at.x, en.z - x.at.z) <= 8)
      x.taken = near
    }
    if (x.kind == 'gun' ? x.left > 0 : !x.taken)
      frontRun(s, `particle minecraft:${x.kind == 'gun' ? 'flame' : 'happy_villager'} ${x.at.x} ${frontHigh(frontLevel(s), x.at.x, x.at.z) + 3} ${x.at.z} 0.3 1 0.3 0 12 force`)
  })
  if (!now.run) return
  pordPlay(s, p, now, pordFacts(s, now))
  const end = pordDrillEnd(now.spots, ours, now.t, now.waves.length + coming)
  s.runCommandSilent(`title ${p.username} actionbar ${TJ('pord.drill.bar', 'gold', String(now.t), String(ours))}`)
  if (!end) return
  if (end == 'won') p.persistentData.putInt('pord_won_' + (now.n - 1), 1)
  p.tell(TR('pord.drill.' + end, String(now.n), String(now.t)).color(end == 'won' ? 'green' : 'red'))
  if (end == 'lost') now.spots.filter(x => x.kind == 'gun' ? x.left > 0 : !x.taken)
    .forEach(x => p.tell(TR('pord.drill.held.' + x.kind, TR('pord.where.' + x.where)).color('gray')))
  if (end == 'lost' && coming) p.tell(TR('pord.drill.held.wave', String(coming)).color('gray'))
  pordEnd(s, id)
}

// ---------- the clock: once a second, and only while a plan is out ----------
function pordSecond(s) {
  Object.keys(pordMem).forEach(id => {
    const now = pordMem[id], p = frontOnline(s, id)
    if (!p || !p.isAlive()) { pordEnd(s, id); return }
    if (now.kind == 'drill') {
      if (frontFar(p, now.from.x, now.from.z) > PORD_AWAY) { p.tell(TR('pord.drill.left').color('gray')); pordEnd(s, id); return }
      pordDrillSecond(s, p, now)
      return
    }
    if (now.kind == 'battle' && battleMem.run !== now.key) { pordEnd(s, id); return }
    if (now.kind == 'front') {
      let st = warGet(s)
      if (!frontLive(st) || st.front.id != now.key) { pordEnd(s, id); return }
    }
    pordPlay(s, p, now, pordFacts(s, now))
    if (pordDone(now.plan, now.run)) { p.tell(TR('pord.done').color('gold')); pordEnd(s, id) }
  })
}
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 == 11 && Object.keys(pordMem).length) pordSecond(e.server)
})

// ---------- switches ----------
function pordSwitch(s, open) {
  s.persistentData.putBoolean('dune_tactics_on', open)
  if (!open) Object.keys(pordMem).forEach(id => pordEnd(s, id))
  s.tell(TR(open ? 'pord.opened' : 'pord.shut').color('gold'))
}
function pordTestSwitch(s, on) {
  s.persistentData.putBoolean('dune_tactics_test', on)
  if (on) s.persistentData.putBoolean('dune_tactics_on', true)
  s.tell(TR(on ? 'pord.test.on' : 'pord.test.off').color('gray'))
}
// Operators: the plan of the one who types it, the exercises won, and whatever is being played
function pordReset(s, p) {
  pordEnd(s, frontId(p))
  p.persistentData.putString('pord_plan', '')
  for (let i = 0; i < PORD_DRILLS.length; i++) p.persistentData.putInt('pord_won_' + i, 0)
  p.tell(TR('pord.reset').color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = src => src.hasPermission(2)
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => {
      if (!pordOpen(s)) { p.tell(TR('pord.closed').color('gray')); return }
      fn(s, p, c)
    })
    return 1
  }
  const ops = fn => c => {
    const s = c.source.server, p = c.source.player
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  const int = (c, name) => A.INTEGER.getResult(c, name)
  // add <group> [when [order [where]]]: the words are literals, so that only known ones exist
  const group = C.argument('group', A.INTEGER.create(e)).executes(later((s, p, c) => pordAsk(s, p, int(c, 'group'))))
  PORD_WHEN.forEach(when => {
    let w = C.literal(when).executes(later((s, p, c) => pordAsk(s, p, int(c, 'group'), when)))
    PORD_ORDERS.forEach(order => {
      // follow has no place to choose
      let o = C.literal(order).executes(later((s, p, c) => order == 'follow'
        ? pordWrite(s, p, int(c, 'group'), when, order, 'rear') : pordAsk(s, p, int(c, 'group'), when, order)))
      PORD_WHERE.forEach(where => o.then(C.literal(where).executes(later((s, p, c) => pordWrite(s, p, int(c, 'group'), when, order, where)))))
      w.then(o)
    })
    group.then(w)
  })
  e.register(C.literal('dune_tactics').executes(later(pordCard))
    .then(C.literal('add').then(group))
    .then(C.literal('drop').then(C.argument('group', A.INTEGER.create(e)).executes(later((s, p, c) => pordErase(s, p, int(c, 'group'))))))
    .then(C.literal('go').executes(later(pordGo)))
    .then(C.literal('signal').executes(later(pordSignalCmd)))
    .then(C.literal('stop').executes(later(pordStopCmd)))
    .then(C.literal('drill').executes(later(pordDrillList))
      .then(C.argument('n', A.INTEGER.create(e)).executes(later((s, p, c) => pordDrillStart(s, p, int(c, 'n'))))))
    .then(C.literal('give').then(C.argument('name', A.STRING.create(e)).executes(later((s, p, c) => pordGiveTo(s, p, String(A.STRING.getResult(c, 'name')))))))
    .then(C.literal('on').requires(op).executes(ops(s => pordSwitch(s, true))))
    .then(C.literal('off').requires(op).executes(ops(s => pordSwitch(s, false))))
    .then(C.literal('reset').requires(op).executes(ops(pordReset)))
    .then(C.literal('test').requires(op)
      .then(C.literal('on').executes(ops(s => pordTestSwitch(s, true))))
      .then(C.literal('off').executes(ops(s => pordTestSwitch(s, false))))))
})
