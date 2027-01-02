// Trials of flying machines in the game: the card, the craft and its load, the measure, the trial.
// Rules in dune_trials_engine.js. Saved in persistentData 'dune_trials' { teams, used, history, num }.
// The craft is only read (Sable, Aeronautics): never moved, never pushed, no block of it is changed.
// Nothing runs while no trial is taken; the craft is looked at every few ticks only while it is judged.

const FLY_SESSION = 'fly' + Math.floor(Math.random() * 1e9)
// open: trials taken, null until the save was read. runs: the craft being judged, lost by a restart. sable: the reader
const flyMem = { open: null, runs: {}, last: 0, sable: null }

function flyLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_trials')) || 'null') } catch (err) { console.error('[dune] the trials could not be read: ' + err) }
  return Object.assign({ teams: [], used: [], history: [], num: 0 }, st || {})
}
function flySave(s, st) {
  s.persistentData.putString('dune_trials', JSON.stringify(st))
  flyMem.open = st.teams.filter(x => !!x.t).length
}
function flyTeam(st, p) {
  rosterPrune(st)   // dune_roster.js
  let ids = planTeam(p)   // dune_plans.js
  let team = st.teams.find(x => x.m.indexOf(ids[0]) >= 0) || st.teams.find(x => x.m.some(id => ids.indexOf(id) >= 0))
  if (!team) {
    team = { m: [], done: rosterDone(st, ids[0]), t: null, run: null }
    st.teams.push(team)
  }
  ids.forEach(id => { if (!st.teams.some(x => x.m.indexOf(id) >= 0)) team.m.push(id) })
  return team
}
const flyHere = (s, m) => joueurs(s).filter(q => m.indexOf(String(q.uuid)) >= 0)
const flyEra = s => typeof eraLoad == 'function' ? eraLoad(s).era : 1   // dune_eras.js
const flyVoice = text => TR('cms.inspector').color('gold').append(Text.of(': ').color('gold')).append(text.color('gray'))
const flySay = (s, team, key, a, b) => flyHere(s, team.m).forEach(q => q.tell(flyVoice(TR(key, a, b))))

// ---------- reading a craft ----------
// Only the helper of Sable is used: its container of crafts names client classes, which a dedicated server cannot load.
function flySable() {
  if (!flyMem.sable) flyMem.sable = Java.loadClass('dev.ryanhcode.sable.Sable').HELPER
  return flyMem.sable
}
const flyUuid = body => String(body.getUniqueId())
// what is kept of a body: its name, its world and one square of its plot, where Sable finds it again
function flyKeep(p, body) {
  let b = body.getPlot().getBoundingBox()
  return { id: flyUuid(body), dim: String(p.level.dimension), at: [Number(b.minX()), Number(b.minY()), Number(b.minZ())] }
}
function flyBody(s, kept) {
  let level = s.getLevel(kept.dim), body = level ? flySable().getContaining(level, new FrontPos(kept.at[0], kept.at[1], kept.at[2])) : null
  return body && !body.isRemoved() && flyUuid(body) == kept.id ? body : null
}
// every body held together by ropes, springs or connectors
function flyChain(body) {
  let out = [], seen = {}
  const put = b => { let id = flyUuid(b); if (!seen[id]) { seen[id] = true; out.push(b) } }
  put(body)
  Java.loadClass('dev.ryanhcode.sable.api.SubLevelHelper').getConnectedChain(body).forEach(b => { put(b) })
  return out
}
const flyMass = body => Number(body.getMassTracker().getMass())
function flyPose(level, body) {
  let pose = body.logicalPose(), c = pose.position(), o = pose.orientation(), b = body.boundingBox()
  let q = [Number(o.x()), Number(o.y()), Number(o.z()), Number(o.w())], x = Number(c.x()), y = Number(c.y()), z = Number(c.z())
  let xs = [Number(b.minX()), Number(b.maxX())], zs = [Number(b.minZ()), Number(b.maxZ())], ground = -999
  // a little inside the box, a wall that is only brushed is not under the craft; close enough that no pillar hides between
  const across = u => { let n = Math.max(1, Math.min(12, Math.ceil(u[1] - u[0]))), out = []; for (let i = 0; i <= n; i++) out.push(Math.floor(u[0] + 0.3 + (u[1] - u[0] - 0.6) * i / n)); return out }
  across(xs).forEach(u => across(zs).forEach(v => { ground = Math.max(ground, frontHigh(level, u, v)) }))   // dune_front.js
  return { x: x, y: y, z: z, low: Number(b.minY()), ground: ground, q: q, tilt: flyTilt(q), head: flyHead(q) }
}
// the engines of the craft; push: the part of the thrust that carries, in kpg
function flyEngines(bodies) {
  let out = []
  bodies.forEach(body => {
    let o = body.logicalPose().orientation(), q = [Number(o.x()), Number(o.y()), Number(o.z()), Number(o.w())]
    body.getPlot().getBlockEntityActors().forEach(a => {
      if (typeof a.getScaledThrust !== 'function') return
      let n = a.getBlockDirection().getNormal(), at = a.getBlockPos()
      let up = flyTurnBy(q, [Number(n.getX()), Number(n.getY()), Number(n.getZ())])[1]
      out.push({ id: at.getX() + ' ' + at.getY() + ' ' + at.getZ(), on: !!a.isActive(), push: Math.abs(Number(a.getScaledThrust()) * up) / 11, at: [at.getX() + 0.5, at.getY() + 0.5, at.getZ() + 0.5], body: body })
    })
  })
  return out
}
// a place of the craft as the world sees it
function flyWorld(body, at) {
  let pose = body.logicalPose(), c = pose.position(), r = pose.rotationPoint(), o = pose.orientation()
  let v = flyTurnBy([Number(o.x()), Number(o.y()), Number(o.z()), Number(o.w())], [at[0] - Number(r.x()), at[1] - Number(r.y()), at[2] - Number(r.z())])
  return [v[0] + Number(c.x()), v[1] + Number(c.y()), v[2] + Number(c.z())]
}
const FLY_REMOTE = /^(create:linked_controller|simulated:linked_typewriter)$/
// who flies it: nobody may stand on it, nor hold a remote
function flyCrew(s, team, bodies) {
  let ids = bodies.map(flyUuid)
  if (joueurs(s).some(q => { let b = q.isSpectator() ? null : flySable().getTrackingOrVehicleSubLevel(q); return !!b && ids.indexOf(flyUuid(b)) >= 0 })) return 'aboard'
  return flyHere(s, team.m).some(q => FLY_REMOTE.test(String(q.mainHandItem.id)) || FLY_REMOTE.test(String(q.offHandItem.id))) ? 'hands' : null
}
// the parts of a craft that are not engines: gas, a helm of the ship kits
function flyParts(level, bodies) {
  let gas = 0, helm = false
  bodies.forEach(body => body.getPlot().getLoadedChunks().forEach(h => {
    h.getChunk().getBlockEntities().values().forEach(be => {
      if (typeof be.getGasOutput === 'function') gas++
      let at = be.getBlockPos()
      if (String(level.getBlock(at.getX(), at.getY(), at.getZ()).id).indexOf('dune_ships:') == 0) helm = true
    })
  }))
  return { gas: gas, helm: helm }
}
// blocks that lift by themselves. Sable also calls every balloon envelope a floating block (drag, no lift):
// its own flag only says that there is something to look at, then the blocks are counted
const FLY_LIFT = /\{(aeronautics:\w*levitite|minecraft:end_stone\w*)\}/
function flyFloats(body) {
  if (!body.getFloatingBlockController().needsTicking()) return false
  let found = false
  body.getPlot().getLoadedChunks().forEach(h => {
    let sections = h.getChunk().getSections()
    for (let i = 0; i < sections.length && !found; i++) {
      if (sections[i].hasOnlyAir()) continue
      sections[i].getStates().count((state, n) => { if (n > 0 && FLY_LIFT.test(String(state))) found = true })
    }
  })
  return found
}
// a load is dead weight: nothing on it may fly or blow
function flyCargo(level, body) {
  let b = body.getPlot().getBoundingBox(), lo = [Number(b.minX()), Number(b.minY()), Number(b.minZ())], hi = [Number(b.maxX()), Number(b.maxY()), Number(b.maxZ())]
  if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > FLY.loadCells) return 'big'
  for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
    if (/^(aeronautics|dune_ships):/.test(String(level.getBlock(x, y, z).id))) return 'engine'
  }
  return null
}
// everything read before the start; null when the craft or its load is not there
function flyMeasureOf(s, st, team) {
  let t = team.t, card = FLY_CARDS[t.id], body = flyBody(s, t.craft), load = t.load ? flyBody(s, t.load) : null
  if (!body || (card.load && !load)) return null
  let level = s.getLevel(t.craft.dim), all = flyChain(body), loadId = load ? flyUuid(load) : '', craft = all.filter(b => flyUuid(b) != loadId || loadId == flyUuid(body))
  let pose = flyPose(level, body), parts = flyParts(level, craft), b = body.getPlot().getBoundingBox(), ids = craft.map(flyUuid)
  let m = {
    helm: parts.helm, gas: parts.gas, props: flyEngines(craft).length, float: craft.some(flyFloats),
    mass: craft.reduce((sum, x) => sum + flyMass(x), 0), span: Math.max(Number(b.maxX()) - Number(b.minX()), Number(b.maxZ()) - Number(b.minZ())) + 1,
    other: st.used.some(u => ids.indexOf(u[0]) >= 0 && team.m.indexOf(u[1]) < 0) || st.teams.some(x => x !== team && x.t && x.t.craft && ids.indexOf(x.t.craft.id) >= 0),
    narrow: 0, load: null
  }
  if (card.rules.some(r => r[0] == 'narrow')) {
    let drop = card.rules.find(r => r[0] == 'narrow')[2], heights = []
    for (let dx = -5; dx <= 5; dx++) for (let dz = -5; dz <= 5; dz++) heights.push(frontHigh(level, Math.floor(pose.x) + dx, Math.floor(pose.z) + dz))
    m.narrow = flyNarrow(pose.low, pose.ground, heights, drop)
  }
  if (card.load) {
    let same = loadId == flyUuid(body), at = flyPose(level, load), why = same ? null : flyCargo(level, load)
    m.load = { same: same, big: why == 'big', engine: why == 'engine', mass: flyMass(load), linked: !same && all.some(x => flyUuid(x) == loadId), arm: flyFar(at, pose) }
  }
  return m
}
// one look during the trial; null when the craft or its load is gone
function flySee(s, team, live, now) {
  let t = team.t, body = flyBody(s, t.craft), load = t.load ? flyBody(s, t.load) : null, card = FLY_CARDS[t.id]
  if (!body || (card.load && !load)) return null
  let level = s.getLevel(t.craft.dim), all = flyChain(body), loadId = load ? flyUuid(load) : ''
  let craft = all.filter(b => flyUuid(b) != loadId), look = flyPose(level, body)
  look.t = now / 20
  look.crew = live.crewless ? flyCrew(s, team, craft) : null
  look.engines = live.engines ? flyEngines(craft) : []
  look.load = null
  if (card.load) {
    look.load = flyPose(level, load)
    look.load.linked = all.length != craft.length
    look.load.mass = flyMass(load)
  }
  return look
}

// ---------- words ----------
const flyRuleText = (k, need) => TR.apply(null, ['fly.r.' + k].concat(need.map(String)))
function flyResult(r) {
  let line = Text.of(r.ok ? '+ ' : '- ').color(r.ok ? 'green' : 'red').append(flyRuleText(r.k, r.need).color(r.ok ? 'gray' : 'white'))
  if (r.got !== null) line = line.append(Text.of(' ')).append(TR('cms.got', String(r.got)).color(r.ok ? 'green' : 'yellow'))
  if (r.why) line = line.append(Text.of(' ')).append(TR('fly.w.' + r.why).color('red'))
  return line
}

// ---------- the trial ----------
function flyStop(s, st, team) {
  delete flyMem.runs[team.t.num]
  team.run = null
}
// Refused: every condition that fails and its measure. Nothing is paid, nothing is lost.
function flyRefuse(s, st, team, bad) {
  let t = team.t, live = flyMem.runs[t.num], phase = live && live.run.now ? live.run.now.k : null
  t.tries++
  flyStop(s, st, team)
  flySave(s, st)
  flySay(s, team, 'fly.refused')
  flyHere(s, team.m).forEach(q => {
    if (phase) q.tell(TR('fly.p.' + phase).color('gold'))
    bad.forEach(r => q.tell(flyResult(r)))
  })
  console.info(`[mission] trial/${t.id} refused=${bad.map(r => r.k).join('+')} tries=${t.tries}`)
}
// Interrupted: nothing is counted against the team
function flyAbort(s, st, team, why) {
  flyStop(s, st, team)
  flySave(s, st)
  flySay(s, team, why == 'lost' ? 'fly.lost' : 'cms.abort.' + why)
}
function flyHistory(st, t, won) {
  st.history = [{ n: t.n, won: won, id: t.id, tries: t.tries, log: t.log }].concat(st.history).slice(0, FLY.history)
  t.log.forEach(line => console.info(`[mission] trial/${t.id} ${line.step} players=${t.n} seconds=${line.sec} plan=${line.min}min`))
}
function flyAccepted(s, st, team) {
  let t = team.t, here = flyHere(s, team.m), share = Math.floor(flyPay(t.id) / Math.max(1, here.length))
  flyStop(s, st, team)
  flyStage(t, 'done')
  flyHistory(st, t, true)
  team.done[t.id] = 1
  st.used = [[t.craft.id, team.m[0]]].concat(st.used.filter(u => u[0] != t.craft.id)).slice(0, FLY.used)
  team.t = null
  flySave(s, st)
  here.forEach(q => {
    routesPay(q, share, 'trials')   // dune_plans.js
    q.tell(flyVoice(TR('fly.won', TR('fly.n.' + t.id))))
    q.tell(TR('cms.paid', String(share)).color('green'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:ui.toast.challenge_complete', 'player', 1, 1)
  })
}
// the phase, what fails first, the time held
function flyBar(s, team, run) {
  let now = run.now, line = TR('fly.bar', TR('fly.p.' + now.k), String(now.left)).color('gold').append(Text.of(' | ').color('dark_gray'))
  let r = now.lack[0]
  if (r) {
    line = line.append(flyRuleText(r.k, r.need).color('yellow'))
    if (r.got !== null) line = line.append(Text.of(' ')).append(TR('cms.got', String(r.got)).color('white'))
    else if (r.why) line = line.append(Text.of(' ')).append(TR('fly.w.' + r.why).color('white'))
  } else if (!now.secret) line = line.append(TR('fly.held', String(now.held), String(now.hold)).color('green'))
  flyHere(s, team.m).forEach(q => q.setStatusMessage(line))
}
// the engine to cut, shown by a light and by its place
function flyShow(s, team, look) {
  let e = look.engines.find(x => x.id == flyMem.runs[team.t.num].run.drawn)
  if (!e) return null
  let at = flyWorld(e.body, e.at)
  s.runCommandSilent(`execute in ${team.t.craft.dim} run particle minecraft:end_rod ${at[0].toFixed(2)} ${at[1].toFixed(2)} ${at[2].toFixed(2)} 0.4 0.4 0.4 0.01 12 force`)
  return at.map(v => Math.floor(v)).join(' ')
}
function flyRunStep(s, num, now) {
  let live = flyMem.runs[num], st = null
  const team = () => { st = st || flyLoad(s); return st.teams.find(x => x.t && x.t.num == num && x.run) }
  let look = null
  try { look = flySee(s, live.team, live, now) } catch (err) {
    console.error('[dune] trial of a craft: ' + err)
    if (team()) flyAbort(s, st, team(), 'lost'); else delete flyMem.runs[num]
    return
  }
  if (!look) { if (team()) flyAbort(s, st, team(), 'lost'); else delete flyMem.runs[num]; return }
  // the load must stay the one that was weighed
  if (look.load && look.load.mass < live.weight) {
    let r = flyRules(live.team.t.id, live.team.t.n).find(x => x[0] == 'load')
    if (team()) flyRefuse(s, st, team(), [flyRule(r, { load: look.load })])
    return
  }
  let before = live.run.i, res = flyLook(live.run, look)
  if (res && team()) {
    if (res.won) flyAccepted(s, st, team())
    else flyRefuse(s, st, team(), res.bad)
    return
  }
  if (res) { delete flyMem.runs[num]; return }
  if (live.run.i != before) {
    let k = flyPhase(live.run).k
    flySay(s, live.team, 'fly.phase', TR('fly.p.' + k))
    if (k == 'cut') { let at = flyShow(s, live.team, look); flySay(s, live.team, 'fly.engine', at || '?') }
    flyHere(s, live.team.m).forEach(q => soundAt(q.level, q.x, q.y, q.z, k == 'alarm' ? 'minecraft:block.bell.use' : 'minecraft:block.note_block.pling', 'player', 1, 1))
  }
  if (now % 20 < FLY.step) {
    flyBar(s, live.team, live.run)
    if (live.run.drawn && before == live.run.i) flyShow(s, live.team, look)
  }
}

// ---------- once a second, while a trial is taken ----------
function flySecond(s) {
  if (flyMem.open === 0) { flyMem.last = 0; return }
  let st = flyLoad(s), now = Date.now(), open = st.teams.filter(x => !!x.t), dt = flyMem.last ? Math.min(5, (now - flyMem.last) / 1000) : 0
  flyMem.last = now
  flyMem.open = open.length
  if (!open.length) return
  rosterPrune(st)
  open.forEach(team => {
    let names = flyHere(s, team.m).map(q => String(q.username)), t = team.t
    if (names.length) t.sec += dt
    names.forEach(name => { t.players[name] = (t.players[name] || 0) + dt })
    if (!team.run) return
    if (team.run.session != FLY_SESSION || !flyMem.runs[t.num]) flyAbort(s, st, team, 'restart')
    else if (!names.length) flyAbort(s, st, team, 'left')
  })
  flySave(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 13) flySecond(e.server)
  if (now % FLY.step == 1) Object.keys(flyMem.runs).forEach(num => flyRunStep(e.server, num, now))
})

// ---------- the card and the desk ----------
function flyCard(s, p, id, n) {
  let card = FLY_CARDS[id]
  p.tell(TR('fly.n.' + id).color('gold').append(Text.of(' - ').color('gray')).append(TR(card.client).color('yellow')))
  p.tell(TR('fly.d.' + id).color('white'))
  p.tell(TR('fly.h.' + id).color('dark_aqua'))
  p.tell(TR('fly.before', String(n)).color('gold'))
  flyRules(id, n).forEach(r => p.tell(Text.of('- ').color('gray').append(flyRuleText(r[0], r.slice(1)).color('gray'))))
  p.tell(TR('fly.during').color('gold'))
  card.phases.forEach(f => {
    p.tell(TR('fly.p.' + f.k).color('aqua').append(Text.of(' ')).append((Number(f.hold) > 0 ? TR('fly.time', String(f.hold), String(f.limit)) : TR('fly.limit', String(f.limit))).color('dark_aqua')))
    flyScale(id, n, f.need.concat(f.never || [])).forEach(r => p.tell(Text.of('  - ').color('gray').append(flyRuleText(r[0], r.slice(1)).color('gray'))))
  })
  p.tell(TR('fly.pay', String(flyPay(id))).color('green'))
}
function flyList(s, p, team) {
  let open = flyOpen(flyEra(s), team.done)
  p.tell(TR('fly.title', String(Object.keys(team.done).length), String(Object.keys(FLY_CARDS).length)).color('gold'))
  if (!open.length) { p.tell(TR('cms.none_left').color('gray')); return }
  open.forEach(id => dvTellraw(s, p, [dvButton('fly.n.' + id, 'aqua', '/dune_trials read ' + id)]))
}
function flyDesk(s, p) {
  let st = flyLoad(s), team = flyTeam(st, p), t = team.t
  flySave(s, st)
  if (!t) { flyList(s, p, team); return }
  flyCard(s, p, t.id, t.n)
  if (team.run) { dvTellraw(s, p, [dvButton('cms.button.stop', 'red', '/dune_trials stop')]); return }
  let row = [dvButton('fly.button.craft', t.craft ? 'gray' : 'aqua', '/dune_trials craft')]
  if (FLY_CARDS[t.id].load) row.push(' ', dvButton('fly.button.load', t.load ? 'gray' : 'aqua', '/dune_trials load'))
  if (t.craft && (t.load || !FLY_CARDS[t.id].load)) row.push(' ', dvButton('cms.button.measure', 'yellow', '/dune_trials measure'), ' ', dvButton('cms.button.trial', 'green', '/dune_trials trial'))
  row.push(' ', dvButton('cms.button.drop', 'red', '/dune_trials drop'))
  dvTellraw(s, p, row)
}
// the counter of the CHOAM factor (dune_choam.js)
function flyCounter(s, p) { dvTellraw(s, p, [dvButton('fly.button.list', 'gold', '/dune_trials')]) }

function flyRead(s, p, id) {
  let st = flyLoad(s), team = flyTeam(st, p)
  if (team.t || flyOpen(flyEra(s), team.done).indexOf(id) < 0) { flyDesk(s, p); return }
  flyCard(s, p, id, Math.max(1, flyHere(s, team.m).length))
  dvTellraw(s, p, [dvButton('cms.button.take', 'green', '/dune_trials take ' + id), ' ', dvButton('fly.button.list', 'gray', '/dune_trials')])
}
function flyTake(s, p, id, forced) {
  let st = flyLoad(s), team = flyTeam(st, p)
  if (forced && team.run) flyStop(s, st, team)
  if (!forced && (team.t || flyOpen(flyEra(s), team.done).indexOf(id) < 0)) { flyDesk(s, p); return }
  team.t = flyStart(id, Math.max(1, flyHere(s, team.m).length))
  team.t.num = ++st.num
  flySave(s, st)
  flySay(s, team, 'fly.taken')
  flyDesk(s, p)
}
// the open trial of the player, when its craft is not being judged
function flyMine(s, p) {
  let st = flyLoad(s), team = flyTeam(st, p)
  if (!team.t) { p.tell(TR('fly.none').color('red')); return null }
  if (team.run) { p.tell(TR('cms.busy').color('red')); return null }
  return { st: st, team: team, t: team.t }
}
// the body under the feet of the player becomes the craft, or its load
function flyMark(s, p, what) {
  let m = flyMine(s, p)
  if (!m || (what == 'load' && !FLY_CARDS[m.t.id].load)) return
  let body = flySable().getTrackingOrVehicleSubLevel(p)
  if (!body) { p.tell(TR('fly.no.' + what).color('red')); return }
  m.t[what] = flyKeep(p, body)
  if (what == 'craft') flyStage(m.t, 'build')
  flySave(s, m.st)
  flySay(s, m.team, 'fly.marked.' + what, String(flyRound(flyMass(body))))
  flyDesk(s, p)
}
// everything the inspector needs before he looks, and what he reads
function flyAsked(s, p) {
  let m = flyMine(s, p)
  if (!m) return null
  if (!m.t.craft) { p.tell(TR('fly.no.craft').color('red')); return null }
  if (FLY_CARDS[m.t.id].load && !m.t.load) { p.tell(TR('fly.no.load').color('red')); return null }
  m.m = flyMeasureOf(s, m.st, m.team)
  if (!m.m) { p.tell(TR('fly.no.body').color('red')); return null }
  m.res = flyProof(m.t.id, m.t.n, m.m)
  return m
}
function flyMeasure(s, p) {
  let m = flyAsked(s, p)
  if (!m) return
  flyHere(s, m.team.m).forEach(q => {
    q.tell(flyVoice(TR('fly.read', String(flyRound(m.m.mass)), String(m.m.props), String(m.m.gas))))
    m.res.forEach(r => q.tell(flyResult(r)))
  })
}
function flyTry(s, p) {
  let m = flyAsked(s, p)
  if (!m) return
  let bad = m.res.filter(r => !r.ok), t = m.t, card = FLY_CARDS[t.id]
  if (bad.length) {
    flySay(s, m.team, 'fly.not_ready')
    flyHere(s, m.team.m).forEach(q => bad.forEach(r => q.tell(flyResult(r))))
    return
  }
  flyStage(t, 'proof')
  m.team.run = { session: FLY_SESSION }
  let all = card.phases.reduce((list, f) => list.concat(f.need, f.never || []), []).map(r => r[0]), rule = flyRules(t.id, t.n).find(r => r[0] == 'load')
  flyMem.runs[t.num] = {
    run: flyBegin(t.id, t.n, Math.random()), team: JSON.parse(JSON.stringify(m.team)), weight: rule ? rule[1] : 0,
    crewless: all.indexOf('crewless') >= 0, engines: all.indexOf('engines') >= 0
  }
  flySave(s, m.st)
  flySay(s, m.team, 'fly.trying', TR('fly.p.' + card.phases[0].k))
}
function flyStopCmd(s, p) {
  let st = flyLoad(s), team = flyTeam(st, p)
  if (team.run) flyAbort(s, st, team, 'stopped')
}
function flyDrop(s, p, sure) {
  let m = flyMine(s, p)
  if (!m) return
  if (m.t.craft && !sure) {
    p.tell(TR('fly.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('cms.button.drop', 'red', '/dune_trials drop sure')])
    return
  }
  flyStage(m.t, 'done')
  flyHistory(m.st, m.t, false)
  m.team.t = null
  flySave(s, m.st)
  p.tell(TR('fly.dropped').color('gray'))
}

// ---------- times, for the operators (called by /dune_mission times, dune_ops.js) ----------
function flyTimes(s, p) {
  let st = flyLoad(s), open = st.teams.filter(x => !!x.t)
  const tell = (id, n, log, state) => {
    p.tell(TR('tender.time.head', TR('fly.n.' + id), String(n), TR('op.state.' + state)).color('gold'))
    log.forEach(line => {
      let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
      p.tell(TR('tender.time.line', TR('tender.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    })
    p.tell(TR('tender.time.total', opsTime(log.reduce((sum, x) => sum + x.sec, 0)), String(log.reduce((sum, x) => sum + x.min, 0))).color('white'))
  }
  open.forEach(team => {
    let t = team.t
    tell(t.id, t.n, t.log.concat([{ step: t.stage, sec: Math.round(t.sec), min: FLY_CARDS[t.id].min[FLY_STEPS.indexOf(t.stage)], players: t.players }]), 'run')
  })
  st.history.slice(0, 3).forEach(h => tell(h.id, h.n, h.log, h.won ? 'won' : 'lost'))
  return open.length > 0 || st.history.length > 0
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let read = C.literal('read'), take = C.literal('take'), test = C.literal('test').requires(op)
  Object.keys(FLY_CARDS).forEach(id => {
    read = read.then(C.literal(id).executes(later((s, p) => flyRead(s, p, id))))
    take = take.then(C.literal(id).executes(later((s, p) => flyTake(s, p, id, false))))
    // for the tests: any trial, taken at once
    test = test.then(C.literal(id).executes(later((s, p) => flyTake(s, p, id, true))))
  })
  e.register(C.literal('dune_trials').executes(later((s, p) => flyDesk(s, p)))
    .then(read).then(take).then(test)
    .then(C.literal('craft').executes(later((s, p) => flyMark(s, p, 'craft'))))
    .then(C.literal('load').executes(later((s, p) => flyMark(s, p, 'load'))))
    .then(C.literal('measure').executes(later(flyMeasure)))
    .then(C.literal('trial').executes(later(flyTry)))
    .then(C.literal('stop').executes(later(flyStopCmd)))
    .then(C.literal('drop').executes(later((s, p) => flyDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => flyDrop(s, p, true)))))
    // for the tests: everything is forgotten
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      flyMem.runs = {}
      flySave(s, { teams: [], used: [], history: [], num: flyLoad(s).num })
      p.tell(TR('fly.reset').color('gray'))
    }))))
})
