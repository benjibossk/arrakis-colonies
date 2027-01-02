// The quiet raids in the game: the fort, the guards who look and listen, the alarm, the times, the commands.
// The rules and the data are in dune_raid_engine.js and dune_raid_more.js (tested by tools/test_raid.js), what each aim
// asks of the players in dune_raid_aims.js, the step clock in dune_ops_engine.js.
// Saved in persistentData 'dune_raid' { num, com, run, site, old, owed }, finished raids in 'dune_raid_history'.
// The guards are calm by themselves: the soldiers of the "theirs" side only go for front fighters, so this script alone
// decides when they see. After a restart those of the former session are discarded and the living ones put back.

const DRD_SESSION = 'drds' + Math.floor(Math.random() * 1e9)
const DRD_DIM = 'dune:arrakis'
const DRD_BAR = 'dune:raid'
const DRD_SOLDIERS = ['dune_front', 'dune_battle', 'dop', 'dune_field', 'drd', 'dco'] // what counts in the limit of soldiers
const drdMem = { eyes: {}, round: {}, told: {}, look: {}, confirm: {}, loaded: 0, last: 0, away: 0, seen: false, bar: '', full: false }
let drdRun = null   // the live raid, read once from the save then kept here

const $DrdLook = Java.loadClass('net.minecraft.world.entity.ai.goal.LookAtPlayerGoal')
const $DrdGlance = Java.loadClass('net.minecraft.world.entity.ai.goal.RandomLookAroundGoal')

// ---------- saved data ----------
function drdLoad(s) {
  if (drdRun) return drdRun
  const raw = String(s.persistentData.getString('dune_raid') || '')
  drdRun = raw == '' ? { num: 0, com: null, run: null, site: null, old: [], owed: {} } : JSON.parse(raw)
  return drdRun
}
const drdSave = s => s.persistentData.putString('dune_raid', JSON.stringify(drdRun))
ServerEvents.loaded(e => { drdRun = null })
const drdHistory = s => JSON.parse(String(s.persistentData.getString('dune_raid_history') || '') || '[]')
const drdLive = data => !!data.run && data.run.state == 'run'
const drdCmd = (s, cmd) => s.runCommandSilent(`execute in ${DRD_DIM} run ${cmd}`)
const drdCenter = site => ({ dim: DRD_DIM, x: site.x + drdPlaceOf(site).center[0], z: site.z + drdPlaceOf(site).center[1] })
const drdDist = (p, site) => { const c = drdCenter(site); return String(p.level.dimension) == DRD_DIM ? Math.hypot(p.x - c.x, p.z - c.z) : 1e9 }
const drdRel = (site, o) => ({ x: o.x - site.x, y: o.y - site.y, z: o.z - site.z })
const drdRaiders = s => joueurs(s).filter(p => p.isAlive() && !p.isSpectator() && String(p.level.dimension) == DRD_DIM)
const drdLoaded = (s, x, z) => s.getLevel(DRD_DIM).isLoaded(new FrontPos(x, 64, z))
const drdFortLoaded = (s, site) => [-5, drdPlaceOf(site).size[0] + 4].every(dx => [-5, drdPlaceOf(site).size[2] + 4].every(dz => drdLoaded(s, site.x + dx, site.z + dz)))
const drdGround = (s, x, z) => Number(s.getLevel(DRD_DIM).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
const drdTag = data => 'drr' + data.run.num

// ---------- the place ----------
// Open flat ground, natural, without anybody's goods, outside every colony and claim: looked at every 18 blocks at most, 8 blocks around too
const drdSteps = len => { let n = Math.ceil((len + 15) / 18), list = []; for (let i = 0; i <= n; i++) list.push(Math.round(-8 + (len + 15) * i / n)); return list }
const drdFree = (s, site) => drdSteps(drdPlaceOf(site).size[0]).every(dx => drdSteps(drdPlaceOf(site).size[2])
  .every(dz => greenFree(s.getLevel(DRD_DIM), site.x + dx, site.z + dz)))   // dune_green.js
  && !dffHeld(s.getLevel(DRD_DIM), site.x - 1, site.y - drdUnder(site), site.z - 1, drdPlaceOf(site).size[0] + 2, // dune_dig_fields.js
    drdPlaceOf(site).size[1] + drdUnder(site) + 1, drdPlaceOf(site).size[2] + 2)
function drdFits(s, id, x, z) {
  const lvl = s.getLevel(DRD_DIM), at = { place: id, x: x, y: 0, z: z }, place = DRD_PLACES[id]
  if (!drdFortLoaded(s, at) || drdOverHeld(s, at)) return null
  let heights = []
  for (let dx = -4; dx <= place.size[0] + 3; dx += 4) for (let dz = -4; dz <= place.size[2] + 4; dz += 4) {
    let y = drdGround(s, x + dx, z + dz) - 1
    if (!deepNatural(String(lvl.getBlock(x + dx, y, z + dz).id))) return null   // dune_storms.js
    heights.push(y)
  }
  heights.sort((a, b) => a - b)
  if (heights[heights.length - 1] - heights[0] > (place.tol || 3)) return null
  at.y = heights[Math.floor(heights.length / 2)]
  if (!drdFree(s, at)) return null
  return { place: id, x: x, y: at.y, z: z }
}
// A large fort is looked for a little nearer, so that all of it is loaded, and never over the one who asks
function drdFind(s, p, id) {
  const place = DRD_PLACES[id], half = Math.max(place.size[0], place.size[2]) / 2
  for (let i = 0; i < 80; i++) {
    let a = Math.random() * Math.PI * 2, d = half > 20 ? 75 + Math.random() * 40 : i < 50 ? 96 + Math.random() * 48 : 64 + Math.random() * 32
    let found = drdFits(s, id, Math.floor(p.x + Math.cos(a) * d) - place.center[0], Math.floor(p.z + Math.sin(a) * d) - place.center[1])
    if (found) return found
  }
  return null
}
// blocks saved under the floor, with what is filled there
const drdUnder = site => drdPlaceOf(site).under || 4
// The ground is saved once, then the fort is put back whole before every raid, with the commander's last idea
function drdBuild(s, data) {
  const site = data.site, run = data.run, place = drdPlaceOf(site), under = drdUnder(site)
  const lvl = s.getLevel(DRD_DIM), x = site.x, y = site.y, z = site.z
  if (!site.saved) {
    let manager = s.getStructureManager(), id = 'dune:raid_' + site.n
    manager.getOrCreate(id).fillFromWorld(lvl, new FrontPos(x - 1, y - under, z - 1), new FrontPos(place.size[0] + 2, place.size[1] + under + 1, place.size[2] + 2), false, null)
    if (!manager.save(id)) { console.error('[raid] the ground could not be saved, no fort'); return false }
    site.saved = true
  }
  drdCmd(s, `place template ${place.template} ${x} ${y} ${z}`)
  // the ground may be a few blocks lower on one side: the fort never hangs in the air
  drdCmd(s, `fill ${x} ${y - under + 1} ${z} ${x + place.size[0] - 1} ${y - 1} ${z + place.size[2] - 1} minecraft:sandstone replace minecraft:air`)
  // the garrison of the template would add its own people (dune_camps.js)
  drdCmd(s, `kill @e[type=minecraft:marker,tag=dune_spawn,x=${x},y=${y},z=${z},dx=${place.size[0]},dy=${place.size[1]},dz=${place.size[2]}]`)
  place.caches.forEach(c => emptyChest(s.getLevel('dune:arrakis'), x + c.at[0], y + c.at[1], z + c.at[2]))   // dune_dig_fields.js
  place.drain.forEach(c => drdCmd(s, `setblock ${x + c[0]} ${y + c[1]} ${z + c[2]} minecraft:air`))
  const answer = run.answer ? place.answers[run.answer] : null
  if (answer && answer.bars) answer.bars.forEach(c => drdCmd(s, `setblock ${x + c[0]} ${y + c[1]} ${z + c[2]} minecraft:iron_bars[east=true,west=true]`))
  if (answer && answer.lamps) answer.lamps.forEach(c => drdCmd(s, `setblock ${x + c[0]} ${y + c[1]} ${z + c[2]} minecraft:sea_lantern`))
  drdPrepare(s, data)   // dune_raid_aims.js
  return true
}
// Fallen commanders' forts: the ground is given back when someone is near enough for it to be loaded
function drdRestore(s, data) {
  // not on somebody's head, and never over the base of a player who settled there since
  const ready = site => drdFortLoaded(s, site) && !joueurs(s).some(p => drdDist(p, site) <= 40)
  const left = data.old.filter(site => !ready(site))
  if (left.length == data.old.length) return
  data.old.filter(site => ready(site) && drdFree(s, site))
    .forEach(site => drdCmd(s, `place template dune:raid_${site.n} ${site.x - 1} ${site.y - drdUnder(site)} ${site.z - 1}`))
  data.old = left
  drdSave(s)
}

// ---------- the guards ----------
function drdSoldiers(s, tag) {
  let found = []
  s.getLevel(DRD_DIM).getEntities().forEach(en => { if (en.getTags().contains(tag) && en.isAlive()) found.push(en) })
  return found
}
const drdIdOf = en => { let id = ''; en.getTags().forEach(t => { if (String(t).indexOf('drg_') == 0) id = String(t).substring(4) }); return id }
const drdFiches = run => drdGarrison(run)   // dune_raid_more.js
const drdPost = (s, site, fiche, i) => {
  const c = fiche.posts[i % fiche.posts.length], x = site.x + c[0], z = site.z + c[2]
  return { x: x, y: fiche.out ? drdGround(s, x, z) : site.y + c[1], z: z }
}
function drdRoom(s, wanted) {
  const limit = s.persistentData.getInt('dune_front_soldiers') || 120
  let n = 0
  s.getLevel(DRD_DIM).getEntities().forEach(en => { const tags = en.getTags(); if (DRD_SOLDIERS.some(t => tags.contains(t))) n++ })
  return Math.max(0, Math.min(wanted, limit - n))
}
function drdSummon(s, data, id, troop, at, name) {
  const named = name ? `,CustomName:'{"translate":"dune.raid.name.${name}","color":"red"}'` : ''
  drdCmd(s, `summon dune_creatures:${troop} ${at.x + 0.5} ${at.y} ${at.z + 0.5} {Tags:["drd","${DRD_SESSION}","${drdTag(data)}","drg_${id}","drd_new"],` +
    `DuneSide:"theirs",DuneOrder:"hold",DunePost:[I;${at.x},${at.y},${at.z}],PersistenceRequired:1b${named}}`)
}
// A calm man walks slowly and does not turn to stare at whoever comes near
function drdFresh(s) {
  drdSoldiers(s, 'drd_new').forEach(en => {
    en.removeTag('drd_new')
    try {
      en.goalSelector.removeAllGoals(g => g instanceof $DrdLook || g instanceof $DrdGlance)
    } catch (err) { console.warn('[raid] a guard keeps his idle glances: ' + err) }
    drdPace(s, en, true)
  })
}
function drdPace(s, en, calm) {
  const who = `${String(en.uuid)} minecraft:generic.movement_speed modifier`
  drdCmd(s, `attribute ${who} remove dune:drd_calm`)
  if (calm) drdCmd(s, `attribute ${who} add dune:drd_calm -0.4 add_multiplied_base`)
}
function drdFace(en, yaw) {
  yawTo(en, yaw)   // dune_facing.js
  en.setYHeadRot(yaw)
  en.setBodyYaw(yaw)
}
const drdToward = (en, at) => Math.atan2(-(at.x - en.x), at.z - en.z) * 180 / Math.PI
// Orders are only given when they change: each one starts the walk again
function drdGo(en, at, key) {
  const mem = drdMem.round[String(en.uuid)] || (drdMem.round[String(en.uuid)] = { i: 0, wait: 0, key: '' })
  if (mem.key == key) return
  mem.key = key
  en.frontOrder('hold', at.x, at.y, at.z, '')
}
function drdRound(s, site, en, fiche) {
  const mem = drdMem.round[String(en.uuid)] || (drdMem.round[String(en.uuid)] = { i: 0, wait: 0, key: '' })
  const at = drdPost(s, site, fiche, mem.i)
  drdGo(en, at, 'round' + mem.i)
  if (Math.hypot(en.x - at.x - 0.5, en.z - at.z - 0.5) > 3) return
  if (fiche.posts.length == 1) { drdFace(en, fiche.face || 0); return }
  if (++mem.wait >= 6) { mem.wait = 0; mem.i = (mem.i + 1) % fiche.posts.length }
}

// ---------- alarm ----------
function drdShout(s, data, en, at) {
  const run = data.run
  soundAt(s.getLevel(DRD_DIM), Math.floor(en.x), Math.floor(en.y), Math.floor(en.z), 'minecraft:block.bell.use', 'hostile', 4, 1.2)
  if (!drdAlarm(run, at)) return
  drdRaiders(s).filter(p => drdDist(p, data.site) <= 96).forEach(p => p.tell(TR('raid.alarm').color('red')))
  drdSoldiers(s, drdTag(data)).forEach(g => drdPace(s, g, false))
  drdSave(s)
}
function drdHelpers(s, data) {
  const run = data.run, c = drdCenter(data.site), a = Math.random() * Math.PI * 2
  const x = Math.floor(c.x + Math.cos(a) * 40), z = Math.floor(c.z + Math.sin(a) * 40)
  if (!drdLoaded(s, x, z)) return
  const n = drdRoom(s, drdRelief(run))
  for (let i = 0; i < n; i++) drdSummon(s, data, 'help' + i, 'harkonnen_trooper', { x: x + i % 3, y: drdGround(s, x + i % 3, z + Math.floor(i / 3)), z: z + Math.floor(i / 3) })
  s.scheduleInTicks(1, () => drdSoldiers(s, 'drd_new').forEach(en => { en.removeTag('drd_new') }))
  drdRaiders(s).filter(p => drdDist(p, data.site) <= 96).forEach(p => p.tell(TR('raid.help').color('red')))
}

// ---------- one look ----------
function drdLook(s, data) {
  const run = data.run, site = data.site
  const all = drdSoldiers(s, drdTag(data)), men = all.filter(en => drdIdOf(en) != 'escort' && drdIdOf(en) != 'decoy')
  if (!men.length) { drdMem.seen = false; return }
  const guide = all.filter(en => drdIdOf(en) == 'escort')[0], lampZ = drdPlaceOf(run).lampZ
  const near = drdRaiders(s).filter(p => drdDist(p, site) <= 64)
  const day = Number(s.overworld().dayTime()) % 24000, night = day >= 13000 && day < 23000
  const fiches = {}, factor = drdFactor(run.diff), state = {}
  drdFiches(run).forEach(f => { fiches[f.id] = f })
  drdMem.seen = false
  // in a search, the two nearest go and look
  let searchers = {}
  if (run.alert == 'search' && run.last) men.slice().sort((a, b) => Math.hypot(a.x - run.last.x, a.z - run.last.z) - Math.hypot(b.x - run.last.x, b.z - run.last.z))
    .slice(0, 2).forEach(en => { searchers[String(en.uuid)] = true })
  const lured = drdLured(run, men)   // dune_raid_six.js
  men.forEach(en => {
    const id = String(en.uuid), g = drdMem.eyes[id] || (drdMem.eyes[id] = drdEye())
    const eye = { x: en.x, y: en.y, z: en.z, yaw: Number(en.getYHeadRot()) }
    let best = 0, prey = null, spot = null
    const fiche = fiches[drdIdOf(en)]
    near.forEach(p => {
      if (Math.abs(p.x - en.x) > 30 || Math.abs(p.z - en.z) > 30) return
      if (drdPasses(run, p, en)) return   // the false seal, dune_raid_six.js
      const env = { night: night, lamps: run.answer == 'lamps' && p.z - site.z > lampZ, los: en.hasLineOfSight(p), factor: factor * drdShade(run, String(p.username)) }
      let gain = drdSense(eye, { x: p.x, y: p.y, z: p.z, crouch: p.isCrouching(), sprint: p.isSprinting() }, env)
      if (fiche && fiche.nose) gain = Math.max(gain, drdNose({ crouch: p.isCrouching() }, Math.hypot(p.x - en.x, p.y - en.y, p.z - en.z), factor))
      // the man he leads out does not crouch, but he keeps in the shadow
      if (guide && String(p.username) == run.holder) {
        let more = drdSense(eye, { x: guide.x, y: guide.y, z: guide.z }, Object.assign({}, env, { los: en.hasLineOfSight(guide), factor: factor / 2 }))
        if (more > gain) { gain = more; if (gain > best) spot = guide }
      }
      if (gain > best) { best = gain; prey = p }
    })
    if (prey) { drdMem.seen = true; g.who = String(prey.username) }
    if (!spot) spot = prey
    const out = drdWatch(g, best, prey ? { x: Math.floor(spot.x), y: Math.floor(spot.y), z: Math.floor(spot.z) } : null)
    if (out == 'doubt') soundAt(s.getLevel(DRD_DIM), Math.floor(en.x), Math.floor(en.y), Math.floor(en.z), 'minecraft:item.armor.equip_leather', 'hostile', 1, 0.8)
    if (out == 'shout') drdShout(s, data, en, g.at)
    if (out == 'lost' && g.who) state[g.who] = 'lost'
    if (g.who && g.full) state[g.who] = 'seen'
    else if (g.who && g.m > 0 && state[g.who] != 'seen') state[g.who] = 'doubt:' + Math.floor(g.m)
    if (run.alert == 'alarm') {
      if (prey) { en.setTarget(prey); run.last = g.at } else if (!en.getTarget() && run.last) drdGo(en, run.last, 'alarm' + run.last.x + ',' + run.last.z)
    } else if (g.doubt || g.full) {
      drdGo(en, { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) }, 'doubt')
      if (g.at) drdFace(en, drdToward(en, g.at))
    } else if (searchers[id]) drdGo(en, run.last, 'search' + run.last.x + ',' + run.last.z)
    else if (lured[id]) drdGo(en, run.lure, 'lure' + run.lure.x + ',' + run.lure.z)
    else if (fiche) drdRound(s, site, en, fiche)
  })
  // what each raider knows of himself
  near.forEach(p => {
    const name = String(p.username)
    let mine = state[name] || (run.alert == 'alarm' ? 'hunted' : run.alert == 'search' ? 'searched' : 'unseen')
    const line = mine.indexOf('doubt:') == 0 ? TR('raid.hud.doubt', mine.substring(6)).color('yellow')
      : TR('raid.hud.' + mine).color(mine == 'unseen' || mine == 'lost' ? 'green' : 'red')
    p.displayClientMessage(line, true)
  })
}
// Scouting: crouch and keep a man in the middle of the eye
function drdScout(s, data) {
  const run = data.run, place = drdPlaceOf(run), notes = run.notes || (run.notes = {})
  const fiches = {}
  drdFiches(run).forEach(f => { fiches[f.id] = f })
  const men = drdSoldiers(s, drdTag(data))
  drdRaiders(s).filter(p => p.isCrouching() && drdDist(p, data.site) <= 80).forEach(p => {
    const look = p.getLookAngle(), name = String(p.username)
    men.forEach(en => {
      const id = drdIdOf(en), fiche = fiches[id]
      if (!fiche || notes[id]) return
      const dx = en.x - p.x, dy = en.y + 1.2 - p.getEyeY(), dz = en.z - p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d > 48 || (dx * look.x() + dy * look.y() + dz * look.z()) / d < 0.995 || !p.hasLineOfSight(en)) return
      const key = name + ':' + id
      drdMem.look[key] = (drdMem.look[key] || 0) + 1
      if (drdMem.look[key] < 3) return
      notes[id] = true
      drdPart(run, name)
      p.tell(TR(drdNoteText(run, fiche)).color('aqua'))
      if (run.id == 'steal' && place.talk.indexOf(id) >= 0) p.tell(TR('tr_raid.talks').color('yellow'))
      if (run.id == 'free' && place.key == id) p.tell(TR('tr_raid.has_key').color('yellow'))
      // his other ideas show to those who go on looking
      const seen = Object.keys(notes).length
      if (seen == 2 && run.habit) p.tell(TR('tr_raid.habit.' + run.habit).color('light_purple'))
      if (seen == 3 && run.sealed) p.tell(TR('tr_raid.sealed.' + run.sealed).color('light_purple'))
      const wrong = drdClue(run, fiche)
      if (wrong >= 0) p.tell(TR('raid.clue.' + place.caches[wrong].name).color('yellow'))
      const a = run.answer ? place.answers[run.answer] : null
      if (a && !drdMem.told.answer && (a.move && a.move[id] || a.add && a.add.some(g => g.id == id))) {
        drdMem.told.answer = true
        p.tell(TR('raid.answer.' + run.answer).color('light_purple'))
      }
      drdSave(s)
    })
  })
}

// ---------- the card and the bar ----------
const drdStepName = step => TR(drdText('step', step))   // dune_raid_aims.js
function drdCard(s, p) {
  const data = drdLoad(s), run = data.run
  p.tell(TR('raid.title').color('gold'))
  if (!drdLive(data)) {
    p.tell(TR('tr_raid.about').color('gray'))
    if (data.com && data.com.last) p.tell(TR('raid.commander', TR('raid.name.' + DRD_NAMES[data.com.name]), TR('raid.temper.' + DRD_TEMPERS[data.com.temper])).color('red'))
    drdSixCard(s, p, data)   // dune_raid_six.js
    dvTellraw(s, p, [dvButton('raid.button.start', 'aqua', '/dune_raid start')])
    return
  }
  const step = drdNow(run).id
  p.tell(TR('raid.commander', TR('raid.name.' + DRD_NAMES[data.com.name]), TR('raid.temper.' + DRD_TEMPERS[data.com.temper])).color('red'))
  p.tell(TR('tr_raid.place.' + drdPlaceId(run)).color('gray'))
  p.tell(TR(drdAimName(run.id)).color('gray'))
  p.tell(TR('raid.now', String(run.step + 1), String(DRD_RAIDS[run.id].steps.length), drdStepName(step)).color('white'))
  p.tell(TR(drdText('how', step)).color('gray'))
  p.tell(opsWhere(p, drdCenter(data.site)))   // dune_ops.js
  Object.keys(run.clues).forEach(id => p.tell(TR('raid.clue.' + drdPlaceOf(run).caches[run.clues[id]].name).color('yellow')))
  if (run.id == 'steal') drdHeard(run).forEach(k => p.tell(TR('tr_raid.lock.known', String(k + 1), TR('tr_raid.word.' + DRD_WORDS[drdWords(run)[k]])).color('aqua')))
  drdSixCard(s, p, data)
  dvTellraw(s, p, [dvButton('raid.button.stop', 'red', '/dune_raid stop')])
}
function drdBarOff(s) {
  s.runCommandSilent(`bossbar remove ${DRD_BAR}`)
  drdMem.bar = ''
}
function drdBar(s, data) {
  const run = data.run, near = drdRaiders(s).filter(p => drdDist(p, data.site) <= 200).map(p => String(p.username))
  const key = [run.step, run.alert, near.join()].join('|')
  if (drdMem.bar == key) return
  if (!drdMem.bar) {
    s.runCommandSilent(`bossbar add ${DRD_BAR} ""`)
    s.runCommandSilent(`bossbar set ${DRD_BAR} max ${DRD_RAIDS[run.id].steps.length}`)
  }
  drdMem.bar = key
  const color = run.alert == 'alarm' ? 'red' : run.alert == 'search' ? 'yellow' : 'green'
  s.runCommandSilent(`bossbar set ${DRD_BAR} name ${JSON.stringify(['', TO('raid.bar.' + run.alert), ' - ', TO(drdText('step', drdNow(run).id))])}`)
  s.runCommandSilent(`bossbar set ${DRD_BAR} color ${color}`)
  s.runCommandSilent(`bossbar set ${DRD_BAR} value ${run.step + 1}`)
  s.runCommandSilent('tag @a remove drd_bar')
  near.forEach(name => s.runCommandSilent(`tag ${name} add drd_bar`))
  s.runCommandSilent(`bossbar set ${DRD_BAR} players @a[tag=drd_bar]`)
}

// ---------- the end ----------
// The raid is closed and written down first, each share as owed: an error further down can neither pay it twice nor lose it
function drdEnd(s, data) {
  const run = data.run, names = drdPaid(run)   // only those who acted, dune_raid_more.js
  const past = drdHistory(s), won = run.state == 'won', tag = drdTag(data), before = data.com, site = data.site
  past.unshift({ id: run.id, n: run.n, won: won, log: run.log })
  if (won) {
    let pay = drdPay(run, before.won == 0)
    names.forEach(name => { data.owed[name] = (data.owed[name] || 0) + pay })
    data.com = drdLearn(before, run, Math.floor(Math.random() * 1e6))
    if (data.com.won == 0) {
      // a new commander has his own fort: the ground of this one is given back
      if (site.saved) drdTaken(s, data, site, names)   // held a while for an outpost, dune_raid_six.js
      data.site = null
    }
  }
  data.run = null
  s.persistentData.putString('dune_raid_history', JSON.stringify(past.slice(0, 12)))
  drdSave(s)
  if (typeof cmpRaid == 'function') cmpRaid(s, run, won, names) // dune_campaign.js
  drdBarOff(s)
  drdSoldiers(s, tag).forEach(en => en.discard())
  if (!won) { s.tell(TR(drdText('lost', run.why)).color('red')); return }
  names.forEach(name => {
    const p = playerNamed(s, name)
    if (p) drdCollect(s, p)
  })
  s.tell(TR(drdClean(run) ? 'raid.won_clean' : drdAimText(run, 'won', 'won')).color('green'))
  if (data.com.won == 0) s.tell(TR('raid.commander_gone', TR('raid.name.' + DRD_NAMES[before.name])).color('gold'))
  if (typeof eraDeed == 'function') eraDeed(s, 'raid')   // dune_eras.js
  drdPrize(s, data, run, names)   // dune_raid_aims.js
}
// What is owed to a player: struck off first, then handed over
function drdCollect(s, p) {
  const data = drdLoad(s), name = String(p.username), n = data.owed[name] || 0
  if (!(n > 0)) return
  delete data.owed[name]
  drdSave(s)
  frontGive(s, p, n, 'raid')   // dune_front.js
}
// Closes the step in hand
function drdAdvance(s, data, skipped) {
  const run = data.run
  if (drdNext(run, skipped) == 'won') { drdEnd(s, data); return }
  drdRaiders(s).filter(p => drdDist(p, data.site) <= 200).forEach(p => {
    p.tell(TR('raid.next', drdStepName(drdNow(run).id)).color('gold'))
    p.tell(TR(drdText('how', drdNow(run).id)).color('gray'))
  })
  drdSave(s)
}

// ---------- every second ----------
function drdSecondTick(s) {
  const data = drdLoad(s)
  if (data.old.length) drdRestore(s, data)
  drdHeldSecond(s, data)   // dune_raid_six.js
  // the men of a former session, or of a finished raid, leave
  // (without a raid, one look every ten seconds is enough)
  // and one man is there once: he who slept in an unloaded chunk while another took his place leaves too
  const once = {}
  if (drdLive(data) || s.getTickCount() % 200 == 13) drdSoldiers(s, 'drd').forEach(en => {
    const id = drdIdOf(en), twice = once[id] && id.indexOf('help') != 0
    once[id] = true
    if (twice || !en.getTags().contains(DRD_SESSION) || !drdLive(data) || !en.getTags().contains(drdTag(data))) en.discard()
  })
  const now = Date.now(), sec = drdMem.last ? Math.min(5, (now - drdMem.last) / 1000) : 1
  drdMem.last = now
  if (!drdLive(data)) return
  const run = data.run, site = data.site, raiders = drdRaiders(s)
  const near = raiders.filter(p => drdDist(p, site) <= (drdNow(run).id == 'approach' ? 200 : 96))
  opsClock(run, sec, near.map(p => String(p.username)))   // dune_ops_engine.js
  if (!raiders.length || !drdFortLoaded(s, site)) { drdMem.loaded = 0; drdSave(s); return }
  drdMem.loaded++
  if (!run.built) {
    // somebody settled there since the last raid: the place is theirs
    if (!drdFree(s, site)) {
      raiders.forEach(p => p.tell(TR('raid.no_place').color('red')))
      drdBarOff(s)
      data.run = null
      data.site = null
      drdSave(s)
      return
    }
    if (!drdBuild(s, data)) { drdBarOff(s); data.run = null; drdSave(s); return }
    run.built = true
    drdMem.loaded = 0
    drdSave(s)
    return
  }
  // the garrison, once the chunks have had time to bring back their own
  if (drdMem.loaded >= 3 && raiders.some(p => drdDist(p, site) <= 112)) {
    let there = {}
    drdSoldiers(s, drdTag(data)).forEach(en => { there[drdIdOf(en)] = true })
    let missing = drdFiches(run).filter(f => !there[f.id] && !run.dead[f.id] && !(run.taken && f.id == 'officer'))
    let room = missing.length ? drdRoom(s, missing.length) : 0
    missing.slice(0, room).forEach(f => drdSummon(s, data, f.id, f.troop, drdPost(s, site, f, 0), f.id == 'officer' ? DRD_NAMES[data.com.name] : null))
    if (room < missing.length && !drdMem.full) { drdMem.full = true; raiders.forEach(p => p.tell(TR('raid.full').color('red'))) }
    if (room) s.scheduleInTicks(1, () => drdFresh(s))
  }
  drdBar(s, data)
  const events = drdSecond(run, drdMem.seen)
  events.forEach(ev => {
    if (ev == 'help') drdHelpers(s, data)
    else if (ev != 'burnt') near.forEach(p => p.tell(TR('raid.event.' + ev).color(ev == 'calm' ? 'green' : 'yellow')))
    if (ev == 'search' || ev == 'calm') drdSoldiers(s, drdTag(data)).forEach(en => { en.setTarget(null); drdPace(s, en, true) })
  })
  if (run.state == 'lost') { drdEnd(s, data); return }
  drdSixSecond(s, data, raiders, near)   // dune_raid_six.js
  if (run.state != 'run') { drdEnd(s, data); return }
  const out = drdAimSecond(s, data, raiders, near), step = drdNow(run).id
  // the way in: the first zone of the fort a raider sets foot in
  near.forEach(p => {
    const zone = drdZone(drdPlaceId(run), drdRel(site, p))
    if (zone) drdPart(run, p.username)
    if (!zone || run.way) return
    run.way = zone
    drdSixWay(s, data)   // the way planned, dune_raid_six.js
    const t = Number(s.overworld().dayTime()) % 24000
    run.night = t >= 13000 && t < 23000
  })
  if (step == 'approach' && raiders.some(p => drdDist(p, site) <= 8 + drdOutNeed(run))) { drdAdvance(s, data, false); return }
  if (step == 'scout' && run.way) { drdAdvance(s, data, false); return }
  if (drdStepDone(run, step) || step == 'exit' && out == 'out') { drdAdvance(s, data, false); return }
  drdSave(s)
}
ServerEvents.tick(e => {
  const s = e.server, t = s.getTickCount()
  if (t % DRD_EVERY != 3) return
  if (t % 20 == 13) drdSecondTick(s)
  else {
    let data = drdLoad(s)
    if (drdLive(data) && data.run.built) drdScout(s, data)
  }
})
// the guards look twice a second, apart from the rest
ServerEvents.tick(e => {
  const s = e.server
  if (s.getTickCount() % DRD_EVERY != 8) return
  const data = drdLoad(s)
  if (drdLive(data) && data.run.built) drdLook(s, data)
})

// ---------- what the players do ----------
function drdForget() {
  Object.assign(drdMem, { eyes: {}, round: {}, told: {}, look: {}, loaded: 0, away: 0, seen: false, bar: '', full: false })
}
function drdStartCmd(s, p) {
  const data = drdLoad(s)
  if (drdLive(data)) { p.tell(TR('raid.busy').color('red')); return }
  if (String(p.level.dimension) != DRD_DIM) { p.tell(TR('raid.from_arrakis').color('red')); return }
  if (data.site && drdDist(p, data.site) > 600) {
    if (data.site.saved) data.old.push(data.site)
    data.site = null
  }
  if (data.site && !drdFree(s, data.site)) data.site = null // a player settled there
  if (!data.com) data.com = drdCommander(Math.floor(Math.random() * 1e6))
  if (!data.site) {
    // his fort where there is room for it; else he settles for another kind
    let mine = drdPlaceId(data.com)
    let found = null
    ;[mine].concat(DRD_ROUND.filter(id => id != mine)).forEach(id => { if (!found) found = drdFind(s, p, id) })
    if (!found) { p.tell(TR('raid.no_place').color('red')); return }
    data.site = found
    data.site.n = data.num + 1
  }
  data.com.place = drdPlaceId(data.site)
  data.num++
  data.run = drdStart(drdAim(data.com), data.num, frontPlayerCount(s), difficultyName(s), Math.floor(Math.random() * 1e6), drdAnswer(data.com), drdPlan(data))
  drdSixStart(s, data, p)   // dune_raid_six.js
  drdForget()
  drdMem.last = Date.now()
  drdSave(s)
  s.tell(TR('raid.started', p.username).color('gold'))
  if (data.run.answer || data.run.habit) s.tell(TR('raid.changed', TR('raid.name.' + DRD_NAMES[data.com.name])).color('red'))
  drdCard(s, p)
}
function drdStopCmd(s, p) {
  const data = drdLoad(s), id = String(p.uuid), now = Date.now()
  if (!drdLive(data)) { p.tell(TR('raid.none').color('gray')); return }
  if (!drdMem.confirm[id] || now - drdMem.confirm[id] > 10000) {
    drdMem.confirm[id] = now
    p.tell(TR('raid.confirm_stop').color('yellow'))
    return
  }
  delete drdMem.confirm[id]
  drdLose(data.run, 'given_up')
  drdEnd(s, data)
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server) return
  const s = e.server, data = drdLoad(s)
  if (String(e.hand) != 'MAIN_HAND' || !drdLive(data) || String(e.block.level.dimension) != DRD_DIM) return
  const run = data.run, site = data.site, b = e.block
  if (drdSixTouch(s, data, p, b)) { e.cancel(); return }   // dune_raid_six.js
  if (drdTouch(s, data, p, b)) { e.cancel(); return }   // dune_raid_aims.js
  if (run.id != 'orders') return
  const caches = drdPlaceOf(run).caches
  let cache = -1
  caches.forEach((c, i) => { if (b.x == site.x + c.at[0] && b.y == site.y + c.at[1] && b.z == site.z + c.at[2]) cache = i })
  if (cache < 0) return
  drdUncover(run, p)
  if (String(e.hand) == 'MAIN_HAND') {
    let out = drdUse(run, cache, String(p.mainHandItem.id), p.isCrouching())
    if (out == 'ok') {
      soundAt(b.level, b.x, b.y, b.z, 'minecraft:item.book.page_turn', 'block', 1, 1)
      drdGot(s, data, p)
    } else p.tell(TR('raid.cache.' + out).color(out == 'empty' ? 'red' : 'yellow'))
    if (out == 'ok' || out == 'empty') drdPart(run, p.username)
    if (out == 'empty' && run.habit == 'wary') drdDisturb(s, data, b)
    drdSave(s)
  }
  e.cancel()
})
// Breaking a block near a guard is heard
BlockEvents.broken(e => {
  if (!e.server || !e.player) return
  const s = e.server, data = drdLoad(s)
  if (!drdLive(data) || !data.run.built || String(e.block.level.dimension) != DRD_DIM) return
  const b = e.block, site = data.site
  if (drdKept(data, b)) { e.cancel(); return }   // dune_raid_aims.js
  if (drdDist(e.player, site) > 20 + drdPlaceOf(site).size[0] / 2) return
  drdSoldiers(s, drdTag(data)).filter(en => Math.hypot(en.x - b.x, en.y - b.y, en.z - b.z) <= 12 && drdIdOf(en) != 'escort' && drdIdOf(en) != 'decoy').forEach(en => {
    const g = drdMem.eyes[String(en.uuid)] || (drdMem.eyes[String(en.uuid)] = drdEye())
    g.who = String(e.player.username)
    drdWatch(g, DRD_SIGHT.doubt + 5, { x: b.x, y: b.y, z: b.z })
  })
})
// A blow in the back kills without a cry; any other wound that does not kill raises the alarm
EntityEvents.beforeHurt(e => {
  const en = e.entity
  if (!en.getTags().contains('drd') || !en.getTags().contains(DRD_SESSION)) return
  const p = e.source.actual, s = en.server
  if (!p || !p.isPlayer()) return
  const data = drdLoad(s)
  if (!drdLive(data) || !en.getTags().contains(drdTag(data))) return
  if (drdIdOf(en) == 'escort' || drdIdOf(en) == 'decoy') { e.cancel(); return }
  drdPart(data.run, p.username)
  drdUncover(data.run, p)
  const g = drdMem.eyes[String(en.uuid)] || (drdMem.eyes[String(en.uuid)] = drdEye())
  const at = { x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) }
  const direct = e.source.immediate && e.source.immediate.isPlayer()
  if (direct && drdSilent(data.run, g, { x: en.x, z: en.z, yaw: Number(en.getYHeadRot()) }, { x: p.x, z: p.z, crouch: p.isCrouching() })) {
    // the game does not say who gave such a death: the man carries it
    en.addTag('drd_blow')
    s.scheduleInTicks(1, () => en.kill())
    e.cancel()
    return
  }
  s.scheduleInTicks(2, () => { if (en.isAlive() && drdLive(data)) drdShout(s, data, en, at) })
})
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (!tags.contains('drd') || !tags.contains(DRD_SESSION)) return
  const s = en.server, data = drdLoad(s)
  if (!drdLive(data) || !tags.contains(drdTag(data))) return
  const by = e.source ? e.source.actual : null, id = drdIdOf(en), byPlayer = tags.contains('drd_blow') || (!!by && by.isPlayer())
  // a man lost to the desert comes back; only the raiders empty the fort
  if (id == 'escort' || id == 'decoy') return
  if (byPlayer || data.run.id != 'capture' || id != 'officer') drdKill(data.run, id, { x: Math.floor(en.x), y: Math.floor(en.y), z: Math.floor(en.z) })
  if (drdFallen(s, data, id, byPlayer)) { drdEnd(s, data); return }
  drdSave(s)
})
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = e.server, data = drdLoad(s)
  if (!drdLive(data) || drdDist(p, data.site) > 96) return
  const run = data.run
  if (drdDeath(run)) { drdEnd(s, data); return }
  // what was won falls with the one who carried it
  if (run.copied && DRD_RAIDS[run.id].load && run.holder == String(p.username)) {
    drdDropped(s, data)
    p.tell(TR(drdAimText(run, 'gone', 'copy_lost')).color('red'))
  }
  drdSave(s)
})
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(230, () => {
    const q = playerNamed(s, name)
    if (!q) return
    drdCollect(s, q)
    if (drdLive(drdLoad(s))) q.tell(TR('raid.resume').color('gold'))
  })
})

// ---------- times, for the operators (also shown by /dune_mission times) ----------
function drdTimesOf(s, p, id, n, log, state) {
  p.tell(TR('raid.time.head', String(n), TR('raid.state.' + state)).color('gold'))
  let total = 0, plan = 0
  log.forEach(line => {
    total += line.sec
    plan += line.min
    const who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
    const key = line.skipped ? 'raid.time.skipped' : line.failed ? 'raid.time.failed' : 'raid.time.line'
    p.tell(TR(key, drdStepName(line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    console.info(`[mission] raid/${id} ${line.step} players=${n} seconds=${line.sec} plan=${line.min}min ${who}`)
  })
  p.tell(TR('raid.time.total', opsTime(total), String(plan), String(drdEstimate(id))).color('white'))
}
// true when there was something to show
function drdTimes(s, p) {
  const data = drdLoad(s), past = drdHistory(s), live = drdLive(data)
  if (live) {
    let run = data.run, step = drdNow(run)
    drdTimesOf(s, p, run.id, run.n, run.log.concat([{ step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players }]), 'run')
  }
  past.slice(0, 3).forEach(h => drdTimesOf(s, p, h.id, h.n, h.log, h.won ? 'won' : 'lost'))
  return live || past.length > 0
}
function drdOperator(s, p, what) {
  const data = drdLoad(s)
  if (what == 'reset') {
    drdBarOff(s)
    drdSoldiers(s, 'drd').forEach(en => en.discard())
    if (data.site && data.site.saved) data.old.push(data.site)
    drdSixReset(data)   // dune_raid_six.js
    Object.assign(data, { com: null, run: null, site: null, boon: null })
    drdForget()
    drdSave(s)
    p.tell(TR('raid.reset').color('gray'))
    return
  }
  if (!drdLive(data)) { p.tell(TR('raid.none').color('gray')); return }
  if (what == 'skip') {
    if (drdNow(data.run).id == 'scout' && !data.run.way) data.run.way = 'gate'
    if (drdNow(data.run).id == 'key') data.run.key = true
    if (drdNow(data.run).id == DRD_RAIDS[data.run.id].back) {
      drdGot(s, data, p)
      data.run.taken = data.run.id == 'capture'
      if (data.run.taken) drdSoldiers(s, 'drg_officer').forEach(en => en.discard())
    }
    drdAdvance(s, data, true)
  }
  if (what == 'fail') { drdLose(data.run, 'given_up'); drdEnd(s, data) }
}

// Operators: the next raid is this aim in this fort, against a commander who knows nothing yet
function drdSetAim(s, p, place, aim) {
  const data = drdLoad(s)
  if (drdLive(data)) { p.tell(TR('raid.busy').color('red')); return }
  if (data.site && data.site.saved) data.old.push(data.site)
  data.site = null
  data.com = drdCommander(Math.floor(Math.random() * 1e6), place, DRD_PLACES[place].aims.indexOf(aim))
  drdSave(s)
  p.tell(TR(drdAimName(aim)).color('gray'))
}

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  const say = C.literal('say'), aim = C.literal('aim').requires(op)
  DRD_WORDS.forEach((w, i) => say.then(C.literal(String(i)).executes(later((s, p) => drdSayCmd(s, p, i)))))   // dune_raid_aims.js
  Object.keys(DRD_PLACES).forEach(id => {
    const one = C.literal(id)
    DRD_PLACES[id].aims.forEach(a => one.then(C.literal(a).executes(later((s, p) => drdSetAim(s, p, id, a)))))
    aim.then(one)
  })
  e.register(drdSixCommands(C.literal('dune_raid'), C, later, op).executes(later(drdCard))   // dune_raid_six.js
    .then(say)
    .then(aim)
    .then(C.literal('start').executes(later(drdStartCmd)))
    .then(C.literal('stop').executes(later(drdStopCmd)))
    .then(C.literal('times').requires(op).executes(later((s, p) => { if (!drdTimes(s, p)) p.tell(TR('raid.time.none').color('gray')) })))
    .then(C.literal('skip').requires(op).executes(later((s, p) => drdOperator(s, p, 'skip'))))
    .then(C.literal('fail').requires(op).executes(later((s, p) => drdOperator(s, p, 'fail'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => drdOperator(s, p, 'reset')))))
})
