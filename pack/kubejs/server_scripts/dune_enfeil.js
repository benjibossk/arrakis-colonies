// The battle for Enfeil (docs/ENFEIL.md). Once the Fremen have won their war, a sworn Fremen calls a war party:
// a transport lands them under the guns of House Synoche, they take the trenches, bring the shield down,
// carry a stone burner under the Okimora and fight hand to hand in what is left of it.
// Everything is written in the axes of the structure files (tower z 0-71, trenches 72-127, landing 128-175;
// the attack goes towards -z). enfAt() turns that into the world, whatever the rotation of the field.

const ENF_DIM = 'dune:enfeil'
const ENF_DONE_AT = 7
const ENF_LIMIT = 36000          // ticks of battle before the attack is called off
const ENF_COOLDOWN = 600000      // ms between two attempts
const ENF_KEEP = 14400000        // ms during which the steps already taken stay taken
const ENF_DOWN = 200             // ticks out of the fight after a death
const ENF_TRUST = 20             // Fremen reputation asked of a friend from another House
const ENF_RANGE = 96
const ENF_SHARE = 60          // seconds fought which give a share of the victory to somebody gone before it
const ENF_PIERCERS = [[20, 63], [36, 67], [52, 63]]
const ENF_BEACH = [[11, 43], [27, 45], [45, 45], [61, 43]]          // markers of the beach turrets (trenches file)
const ENF_GUARDS = [[8, 37], [20, 33], [36, 37], [52, 33], [64, 37], [27, 11], [36, 18], [13, 37], [40, 37], [32, 37], [59, 37], [45, 18], [18, 18], [54, 18]]
// guns of the tower: x, y, z, face (0 north, 1 south, 2 east, 3 west)
const ENF_GUNS = [[32, 22, 40, 1], [40, 22, 40, 1], [32, 22, 32, 0], [40, 22, 32, 0], [29, 28, 40, 1], [36, 28, 42, 1], [43, 28, 40, 1], [29, 28, 32, 0], [36, 28, 30, 0], [43, 28, 32, 0], [47, 28, 36, 2], [25, 28, 36, 3],
  [29, 34, 41, 1], [36, 34, 42, 1], [43, 34, 41, 1], [29, 34, 31, 0], [36, 34, 30, 0], [43, 34, 31, 0], [47, 34, 36, 2], [25, 34, 36, 3], [29, 40, 41, 1], [36, 40, 42, 1], [43, 40, 41, 1], [29, 40, 31, 0], [36, 40, 30, 0], [43, 40, 31, 0],
  [47, 40, 36, 2], [25, 40, 36, 3], [29, 46, 39, 1], [36, 46, 41, 1], [43, 46, 39, 1], [29, 46, 33, 0], [36, 46, 31, 0], [43, 46, 33, 0], [45, 46, 36, 2], [27, 46, 36, 3], [32, 52, 37, 1], [40, 52, 37, 1], [32, 52, 35, 0], [40, 52, 35, 0]]
const ENF_FACE = [[0, -1], [0, 1], [1, 0], [-1, 0]]
const EnfVec = Java.loadClass('net.minecraft.world.phys.Vec3')
const EnfClip = Java.loadClass('net.minecraft.world.level.ClipContext')
const EnfClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block')
const EnfClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid')
const EnfDust = Java.loadClass('net.minecraft.core.particles.DustParticleOptions')
const EnfVec3f = Java.loadClass('org.joml.Vector3f')
const ENF_RED = new EnfDust(new EnfVec3f(1, 0.08, 0.05), 1)
const ENF_SKY = new EnfDust(new EnfVec3f(0.45, 0.75, 1), 1.6)
const ENF_FIRE = new EnfDust(new EnfVec3f(1, 0.75, 0.35), 1.3)

let enfRun = null    // the battle in progress; lost by a restart, the steps taken are not

// ---------- the field ----------
function enfLoad(s) {
  const raw = String(s.persistentData.getString('enfeil') || '')
  return raw ? JSON.parse(raw) : {}
}
function enfSave(s, change) { s.persistentData.putString('enfeil', JSON.stringify(Object.assign(enfLoad(s), change))) }
function enfTurn(r, x, z) { return r == 0 ? [x, z] : r == 1 ? [-z, x] : r == 2 ? [-x, -z] : [z, -x] }
// file position -> centre of the block in the world (y is the foot of the block)
function enfAt(f, x, y, z) {
  const t = enfTurn(f.r, x, z)
  return [f.x + t[0] + 0.5, f.y + y, f.z + t[1] + 0.5]
}
// world position -> file position (block)
function enfIn(f, x, y, z) {
  const dx = Math.floor(x) - f.x, dz = Math.floor(z) - f.z
  const t = enfTurn((4 - f.r) % 4, dx, dz)
  return [t[0], Math.floor(y) - f.y, t[1]]
}
function enfZone(f, x, z, margin) {
  const l = enfIn(f, x, 0, z)
  return l[0] >= -margin && l[0] <= 71 + margin && l[2] >= -margin && l[2] <= 175 + margin
}
function enfDo(s, cmd) { return s.runCommandSilent(`execute in ${ENF_DIM} run ${cmd}`) }
function enfSet(s, f, x, y, z, block) {
  const a = enfAt(f, x, y, z)
  enfDo(s, `setblock ${Math.floor(a[0])} ${a[1]} ${Math.floor(a[2])} ${block}`)
}
function enfFill(s, f, x1, y1, z1, x2, y2, z2, rest) {
  const a = enfAt(f, x1, y1, z1), b = enfAt(f, x2, y2, z2)
  enfDo(s, `fill ${Math.floor(a[0])} ${a[1]} ${Math.floor(a[2])} ${Math.floor(b[0])} ${b[1]} ${Math.floor(b[2])} ${rest}`)
}
// Not /place template: its loading check forgets the rotation, so a turned field is refused as "not loaded"
const EnfPlace = Java.loadClass('net.minecraft.world.level.levelgen.structure.templatesystem.StructurePlaceSettings')
const EnfTurn = Java.loadClass('net.minecraft.world.level.block.Rotation')
const EnfPos = Java.loadClass('net.minecraft.core.BlockPos')
const EnfId = Java.loadClass('net.minecraft.resources.ResourceLocation')
function enfPiece(s, f, piece, x, y, z) {
  const a = enfAt(f, x, y, z), level = s.getLevel(ENF_DIM), t0 = Date.now()
  let ok = false
  try {
    let at = new EnfPos(Math.floor(a[0]), a[1], Math.floor(a[2])), found = level.getStructureManager().get(EnfId.parse('dune:' + piece))
    if (found.isPresent()) ok = found.get().placeInWorld(level, at, at, new EnfPlace().setRotation(EnfTurn.values()[f.r]), level.random, 2)
  } catch (err) { console.error(`Enfeil: ${piece}: ${err}`) }
  if (ok) console.info(`Enfeil: ${piece} placed in ${Date.now() - t0} ms`)
  else console.error(`Enfeil: ${piece} could not be placed`)
}
// Every chunk of the field, one command each: generating them all in one tick would freeze the server
function enfChunks(f, margin) {
  const a = enfAt(f, -margin, 0, -margin), b = enfAt(f, 71 + margin, 0, 175 + margin), out = []
  for (let cx = Math.min(a[0], b[0]) >> 4; cx <= Math.max(a[0], b[0]) >> 4; cx++) {
    for (let cz = Math.min(a[2], b[2]) >> 4; cz <= Math.max(a[2], b[2]) >> 4; cz++) out.push([cx, cz])
  }
  return out
}
function enfForce(s, chunks, add) {
  chunks.forEach(c => enfDo(s, `forceload ${add ? 'add' : 'remove'} ${c[0] * 16} ${c[1] * 16}`))
}

// ---------- preparation: a list of small jobs, one at a time ----------
// A job returns true when it is finished, or a number of ticks to wait before the next one.
function enfPrepare(s, run) {
  const jobs = [], level = s.getLevel(ENF_DIM), done = enfLoad(s)
  const load = list => list.forEach(c => jobs.push(() => { enfForce(s, [c], true); run.forced.push(c); return true }))
  const rest = f => {
    run.f = f
    load(enfChunks(f, 16))
    jobs.push(() => 40)
    jobs.push(() => { enfClean(s, f); return 20 })
    jobs.push(() => { enfPiece(s, f, 'enfeil_landing', 0, 0, 128); return 20 })
    jobs.push(() => { enfPiece(s, f, 'enfeil_trenches', 0, 0, 72); return 20 })
    jobs.push(() => { enfPiece(s, f, 'enfeil_okimora', 0, 0, 0); return 20 })
    jobs.push(() => {
      const d = enfLoad(s)
      // the two chests of the tower fill up again only after a victory
      if (d.chests) [[33, 46, 33], [36, 52, 35]].forEach(c => enfSet(s, f, c[0], c[1], c[2], 'air'))
      enfSave(s, { chests: true, fallen: false })
      enfPiece(s, f, 'block_fremen_transport', 23, 8, 133)
      enfFill(s, f, 28, 10, 138, 40, 12, 138, 'minecraft:polished_deepslate keep')   // the ramp is shut
      run.ready = true
      return true
    })
  }
  run.jobs = jobs
  if (done.f) { rest(done.f); return }
  const at = dvPlace(s, 'enfeil')
  if (!at) { jobs.push(() => { const f = enfMake(s, level); if (f) { enfSave(s, { f: f }); rest(f) } else run.failed = true; return true }); return }
  const cx = at.x >> 4, cz = at.z >> 4, near = []
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) near.push([cx + i, cz + j])
  load(near)
  let tries = 0
  const look = () => {
    const f = enfFind(level)
    if (f) { enfSave(s, { f: f }); rest(f); return true }
    if (++tries < 20) { jobs.unshift(look); return 20 }
    run.failed = true
    return true
  }
  jobs.push(look)
}
// The three piercer marks stand south of the burner in the file: that gives the rotation
function enfFind(level) {
  const spots = { burner: [], piercer: [] }
  level.getEntities().forEach(en => {
    if (String(en.type) != 'minecraft:marker' || !en.getTags().contains('dune_enfeil')) return
    Object.keys(spots).forEach(k => { if (en.getTags().contains(k)) spots[k].push([Math.floor(en.x), Math.floor(en.y), Math.floor(en.z)]) })
  })
  if (!spots.burner.length || spots.piercer.length < 3) return null
  const b = spots.burner[0]
  let dx = 0, dz = 0
  spots.piercer.forEach(p => { dx += p[0] - b[0]; dz += p[2] - b[2] })
  const r = Math.abs(dz) > Math.abs(dx) ? (dz > 0 ? 0 : 2) : (dx < 0 ? 1 : 3)
  const t = enfTurn(r, 36, 36)
  return { x: b[0] - t[0], y: b[1] - 4, z: b[2] - t[1], r: r }
}
// About one world in twelve has no battlefield: take the flattest ground around the spaceport
function enfMake(s, level) {
  const port = dvStored(s, 'enfeil') || { x: 0, z: 0 }
  let best = null
  for (let k = 0; k < 8; k++) {
    let x = port.x + Math.round(Math.cos(k * Math.PI / 4) * 240), z = port.z + Math.round(Math.sin(k * Math.PI / 4) * 240), hs = []
    for (let i = 0; i <= 2; i++) for (let j = 0; j <= 4; j++) {
      let px = x + i * 35, pz = z + j * 43
      level.getChunk(px >> 4, pz >> 4)
      hs.push(level.getHeight(DvHeightmap.WORLD_SURFACE, px, pz))
    }
    hs.sort((a, b) => a - b)
    let rise = hs[14] - hs[0]
    if (hs[0] > level.getSeaLevel() - 1 && (!best || rise < best.rise)) best = { rise: rise, f: { x: x, y: hs[7] - 8, z: z, r: 0 } }
  }
  return best && best.rise <= 14 ? best.f : null
}
function enfClean(s, f) {
  s.getLevel(ENF_DIM).getEntities().forEach(en => {
    if (en.isPlayer() || !enfZone(f, en.x, en.z, 40)) return
    const type = String(en.type), tags = en.getTags()
    if (type == 'minecraft:item' || type == 'minecraft:experience_orb' || type == 'minecraft:arrow' ||
      tags.contains('dune_enfeil') || tags.contains('dune_enfeil_troop') || tags.contains('dune_enfeil_prop')) en.discard()
  })
}

// ---------- people ----------
function enfMembers(s, run) { return s.players.filter(q => !!run.members[dvId(q)]) }
function enfHere(s, run) { return enfMembers(s, run).filter(q => String(q.level.dimension) == ENF_DIM && q.isAlive()) }
function enfFighters(s, run) { return enfHere(s, run).filter(q => !q.isSpectator() && enfZone(run.f, q.x, q.z, 40)) }
function enfSay(s, run, text) { enfMembers(s, run).forEach(q => q.tell(text)) }
function enfTitle(s, run, key, color, sub) {
  enfHere(s, run).forEach(q => {
    s.runCommandSilent(`title ${q.username} times 10 60 20`)
    s.runCommandSilent(`title ${q.username} subtitle ${sub ? TJ(sub, 'gray') : '""'}`)
    s.runCommandSilent(`title ${q.username} title ${TJ(key, color)}`)
  })
}
function enfMove(s, q, a, yaw) { enfDo(s, `tp ${q.username} ${a[0]} ${a[1]} ${a[2]} ${yaw} 0`) }
const enfYaw = f => [180, -90, 0, 90][f.r]      // looking at the tower
function enfReturn(run) {
  const p = run.step <= 1 ? [35, 10, 146] : run.step == 2 ? [16, 8, 153] : run.step == 7 ? [36, 8, 56] : [36, 5, 90]
  return enfAt(run.f, p[0], p[1], p[2])
}
function enfHold(s, q, run) {
  graceful(s, q)
  q.persistentData.putBoolean('enf_in', true)
  const i = run.seat++ % 7
  enfMove(s, q, enfAt(run.f, 32 + i, 10, 145), enfYaw(run.f))
}
function enfFriend(p) { return getFaction(p) == 'fremen' || getRep(p, 'fremen') >= ENF_TRUST }
// ---------- the departure point (#286) ----------
// The esplanade of the Keep of Muad'Dib, marker `keep_pad`. Its place is kept once a player has seen it, so worlds where
// the Keep was never generated keep the old departure points: a naib or a spaceport.
function enfPad(s) {
  const d = s.persistentData
  return d.getBoolean('enf_pad') ? { x: d.getInt('enf_pad_x'), y: d.getInt('enf_pad_y'), z: d.getInt('enf_pad_z') } : null
}
function enfPadSet(s, at) {
  const d = s.persistentData
  d.putBoolean('enf_pad', true)
  d.putInt('enf_pad_x', Math.floor(at.x)); d.putInt('enf_pad_y', Math.floor(at.y)); d.putInt('enf_pad_z', Math.floor(at.z))
}
function enfOnPad(p, pad, far) {
  return String(p.level.dimension) == 'dune:arrakis' && Math.abs(p.y - pad.y) < 16 && Math.hypot(p.x - pad.x, p.z - pad.z) < far
}
const enfPadGreeted = {}       // uuid -> the button already shown during this visit: 'call' or 'join'
ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 40 != 0) return
  const pad = enfPad(s)
  s.players.forEach(p => {
    if (String(p.level.dimension) != 'dune:arrakis') return
    if (!pad) {
      if (s.tickCount % 200 != 0 || enfPad(s)) return
      let mark = p.level.getEntities().find(en => String(en.type) == 'minecraft:marker' && en.getTags().contains('keep_pad'))
      if (mark) enfPadSet(s, mark)
      return
    }
    const id = dvId(p)
    if (!enfOnPad(p, pad, 8)) { if (!enfOnPad(p, pad, 32)) delete enfPadGreeted[id]; return }
    if (enfRun) {   // a war party is forming or fighting: whoever steps onto the esplanade may still join it
      if (enfPadGreeted[id] == 'join' || enfRun.members[id] || enfRun.step > 3 || !enfFriend(p)) return
      enfPadGreeted[id] = 'join'
      dvTellraw(s, p, [dvButton('enfeil.join.button', 'green', '/dune_enfeil join')])
      return
    }
    if (enfPadGreeted[id] == 'call' || getFaction(p) != 'fremen' || !(s.persistentData.getInt('dune_war_won_fremen') > 0)) return
    enfPadGreeted[id] = 'call'
    p.tell(TR('enfeil.pad.here').color('gold'))
    enfOffer(s, p)
  })
})

// Where a player may call or join a war party. Somebody already in it may come back by the old places too,
// so that death far from the Keep does not end their night
function enfNear(s, p, member) {
  const pad = enfPad(s)
  if (pad) {
    if (String(p.level.dimension) == ENF_DIM || enfOnPad(p, pad, 32)) return true
    if (!member) return false
  }
  if (String(p.level.dimension) == ENF_DIM || smugNear(p, 'fremen_naib')) return true
  const key = dvKeyOfDim(p.level.dimension), port = key ? dvStored(s, key) : null
  return !!port && dvTerminalDist(p, port) < 48
}

function enfAway(s, p) {
  const pad = enfPad(s)
  p.tell((pad ? TR('enfeil.call.pad', pad.x, pad.y, pad.z) : TR('enfeil.call.where')).color('red'))
}
function enfOffer(s, p) {
  if (getFaction(p) != 'fremen' || !(s.persistentData.getInt('dune_war_won_fremen') > 0)) return
  const pad = enfPad(s)
  if (pad && !enfOnPad(p, pad, 32) && !(enfRun && enfRun.members[dvId(p)])) { p.tell(TR('enfeil.call.pad', pad.x, pad.y, pad.z).color('yellow')); return }
  dvTellraw(s, p, [enfRun ? dvButton('enfeil.join.button', 'gold', '/dune_enfeil join') : dvButton('enfeil.call.button', 'gold', '/dune_enfeil call')])
  if (enfRun && enfRun.members[dvId(p)]) dvPick(s, p, [['csl.do.leave', '/dune_enfeil leave']], 'gray')
}
function enfCall(s, p) {
  const no = key => p.tell(TR(key).color('red'))
  if (enfRun) { enfJoin(s, p); return }
  if (!(s.persistentData.getInt('dune_war_won_fremen') > 0)) { no('enfeil.locked'); return }
  if (getFaction(p) != 'fremen') { no('enfeil.call.only'); return }
  if (!enfNear(s, p)) { enfAway(s, p); return }
  const d = enfLoad(s), wait = Math.ceil(((d.over || 0) - Date.now()) / 60000)
  if (wait > 0) { p.tell(TR('enfeil.call.wait', wait).color('red')); return }
  const kept = d.step && Date.now() - (d.at || 0) < ENF_KEEP ? d.step : 2
  enfRun = { step: 0, first: kept, t: 0, n: 1, members: {}, down: {}, forced: [], jobs: [], wait: 0, ready: false, failed: false, seat: 0,
    guns: [], troops: {}, slow: {}, empty: 0, fight: 0, data: {} }
  enfRun.members[dvId(p)] = String(p.username)
  enfPrepare(s, enfRun)
  s.players.forEach(q => {
    q.tell(TR('enfeil.call.ask', p.username).color('gold'))
    const pad = enfPad(s)
    q.tell((pad ? TR('enfeil.call.pad', pad.x, pad.y, pad.z) : TR('enfeil.call.join')).color('yellow'))
    if (dvId(q) != dvId(p) && enfFriend(q)) dvTellraw(s, q, [dvButton('enfeil.join.button', 'green', '/dune_enfeil join')])
  })
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:event.raid.horn', 'hostile', 24, 0.7)
}
function enfJoin(s, p) {
  const run = enfRun
  if (!run) { p.tell(TR('enfeil.none').color('gray')); return }
  // already there: nothing to do. In the dimension but at its port, a member still has to be taken to the battle
  if (run.members[dvId(p)] && (run.step == 0 || (String(p.level.dimension) == ENF_DIM && enfZone(run.f, p.x, p.z, 40)))) return
  if (!enfFriend(p)) { p.tell(TR('enfeil.call.friend', ENF_TRUST).color('red')); return }
  if (!run.members[dvId(p)] && run.step > 3) { p.tell(TR('enfeil.call.late').color('red')); return }
  if (!enfNear(s, p, !!run.members[dvId(p)])) { enfAway(s, p); return }
  run.members[dvId(p)] = String(p.username)
  enfSay(s, run, TR('enfeil.joined', p.username).color('green'))
  dvPick(s, p, [['csl.do.leave', '/dune_enfeil leave']], 'gray')
  if (run.step == 1) enfHold(s, p, run)
  else if (run.step > 1) { graceful(s, p); p.persistentData.putBoolean('enf_in', true); enfMove(s, p, enfReturn(run), enfYaw(run.f)) }
}
function enfLeave(s, p) {
  const run = enfRun
  if (!run || !run.members[dvId(p)]) return
  enfDrop(s, run, p)
  delete run.members[dvId(p)]
  delete run.down[dvId(p)]
  p.persistentData.putBoolean('enf_in', false)
  enfUp(s, p)
  if (String(p.level.dimension) == ENF_DIM && run.step > 0) dvSend(s, p, 'enfeil')
  p.tell(TR('enfeil.left').color('gray'))
}
// Back on their feet: also cleans up after a restart in the middle of a battle
function enfUp(s, p) {
  if (!p.persistentData.getBoolean('enf_down')) return
  p.persistentData.putBoolean('enf_down', false)
  s.runCommandSilent(`gamemode survival ${p.username}`)
  // the death was cancelled, so the limb wounds of Legendary Survival Overhaul are still there
  s.runCommandSilent(`bodydamage ${p.username} heal ALL 100`)
}

// ---------- steps ----------
function enfStep(s, run, step) {
  run.step = step
  run.t = 0
  enfCaseGone(s, run)
  if (step != 6) enfHaulGone(s, run)
  run.data = {}
  run.n = Math.max(1, enfHere(s, run).length)
  enfHere(s, run).forEach(q => q.persistentData.putBoolean('enf_in', true))
  if (step >= 2 && step <= 5) enfSave(s, { step: step, at: Date.now() })
  if (step > 1) {
    enfTitle(s, run, 'enfeil.step.' + step, 'gold', 'enfeil.goal.' + step)
    enfSay(s, run, TR('enfeil.goal.' + step).color('yellow'))
  }
  if (step > 2) enfHere(s, run).forEach(q => s.runCommandSilent(`effect give ${q.username} minecraft:regeneration 8 2 true`))   // a breath between two fights
  enfDo(s, 'bossbar add dune:enfeil ""')
  enfDo(s, `bossbar set dune:enfeil name ${TJ('enfeil.step.' + step, 'gold')}`)
  enfDo(s, 'bossbar set dune:enfeil color ' + (step == 4 ? 'blue' : step == 6 ? 'white' : 'red'))
  enfDo(s, 'bossbar set dune:enfeil max 1000')
  if (step == 2) enfTrenchTroops(s, run)
  if (step >= 2 && step < 4) enfGuns(run, true, 34)
  if (step == 4 || step == 5) {
    enfGuns(run, false, 60)
    enfBeachDown(s, run)
  }
  if (step == 4) {
    run.data.done = [0, 0, 0]
    run.data.last = [0, 0, 0]
    ENF_PIERCERS.forEach(p => {
      enfSet(s, run.f, p[0], 8, p[1], 'create:brass_casing')
      enfSet(s, run.f, p[0], 9, p[1], 'create:mechanical_drill[facing=down]')
      // an awning of stone: whoever works on the beach side of the piercer is out of the tower's sight
      ;[[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(o => enfFill(s, run.f, p[0] + o[0], 8, p[1] + o[1], p[0] + o[0], 10, p[1] + o[1], 'minecraft:polished_blackstone_wall'))
      enfFill(s, run.f, p[0] - 3, 11, p[1] - 3, p[0] + 3, 11, p[1] + 3, 'minecraft:polished_blackstone_slab')
    })
  }
  if (step == 5) {
    enfCase(s, run, 36, 90)
    enfSay(s, run, TR('enfeil.haul.hint').color('yellow'))
    ;[[28, 30], [44, 30], [28, 42], [44, 42]].forEach(p => enfTroop(s, run, 'knight', enfAt(run.f, p[0], 4, p[1])))
  }
  if (step == 6) { run.guns = []; run.data.arm = 0 }
  if (step == 7) { run.data.wave = 0; run.data.next = 100 }
}
function enfBar(s, run, part) {
  if (run.t % 20 != 0) return
  const list = enfHere(s, run)
  list.forEach(q => q.addTag('enf_bar'))
  enfDo(s, `bossbar set dune:enfeil value ${Math.max(0, Math.min(1000, Math.round(part * 1000)))}`)
  s.runCommandSilent('bossbar set dune:enfeil players @a[tag=enf_bar]')
  list.forEach(q => q.removeTag('enf_bar'))
}

// ---------- guns ----------
function enfGuns(run, beach, top) {
  run.guns = []
  ENF_GUNS.forEach(g => {
    if (g[1] > top) return
    const d = ENF_FACE[g[3]]
    run.guns.push({ at: enfAt(run.f, g[0] + d[0] * 5, g[1] + 1, g[2] + d[1] * 5), d: enfTurn(run.f.r, d[0], d[1]), state: 0, t: 0 })
  })
  if (beach) ENF_BEACH.forEach(g => run.guns.push({ at: enfAt(run.f, g[0], 9, g[1] + 72 + 9), d: enfTurn(run.f.r, 0, 1), state: 0, t: 0 }))
}
function enfClear(level, a, b, who) {
  const hit = level.clip(new EnfClip(new EnfVec(a[0], a[1], a[2]), new EnfVec(b[0], b[1], b[2]), EnfClipBlock.COLLIDER, EnfClipFluid.NONE, who))
  return String(hit.getType()) == 'MISS'
}
function enfBeam(level, a, b, dust, step) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  for (let i = 1; i < d; i += step) {
    let k = i / d
    level.spawnParticles(dust, true, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, 0, 0, 0, 1, 0)
  }
}
function enfSees(level, g, q) {
  const dx = q.x - g.at[0], dz = q.z - g.at[2], d = Math.hypot(dx, dz)
  if (d < 4 || d > ENF_RANGE || (dx * g.d[0] + dz * g.d[1]) / d < 0.5) return false
  return enfClear(level, [g.at[0], g.at[1] + 0.5, g.at[2]], [q.x, q.y + 1, q.z], q)
}
// The bottom of the pit is straight under the tower: no gun points that far down, only soldiers come
function enfPit(f, q) {
  const l = enfIn(f, q.x, q.y, q.z)
  return l[1] < 7 && Math.hypot(l[0] - 36, l[2] - 36) < 5
}
function enfFire(s, run, level) {
  const now = run.fight
  let busy = 0
  run.guns.forEach(g => {
    if (g.state == 0) return
    const from = [g.at[0], g.at[1] + 0.5, g.at[2]]
    if (g.state == 1) {                        // warning: a red line follows the target
      busy++
      let q = s.players.find(o => dvId(o) == g.who)
      if (!q || q.isSpectator() || String(q.level.dimension) != ENF_DIM || enfPit(run.f, q)) { g.state = 3; g.t = now + 40; return }
      g.aim = [q.x, q.y + 1, q.z]
      if (now % 5 == 0) enfBeam(level, from, g.aim, ENF_RED, 2)
      if (now >= g.t) { g.state = 2; g.t = now + 9; g.shots = 0 }   // time for a runner to be elsewhere
    } else if (g.state == 2) {                 // three shots at the place where the target was
      busy++
      if (now < g.t) return
      g.t = now + 11                           // longer than the half second a player cannot be hurt twice
      soundAt(level, from[0], from[1], from[2], 'minecraft:entity.firework_rocket.large_blast', 'hostile', 5, 0.6)
      enfBeam(level, from, g.aim, ENF_FIRE, 1.2)
      enfFighters(s, run).forEach(q => {
        if (q.isCreative() || Math.hypot(q.x - g.aim[0], q.y + 1 - g.aim[1], q.z - g.aim[2]) > 1.3) return
        if (enfClear(level, from, [q.x, q.y + 1, q.z], q)) s.runCommandSilent(`damage ${q.username} 4 minecraft:mob_projectile`)
      })
      if (++g.shots >= 3) { g.state = 3; g.t = now + 80 }
    } else if (now >= g.t) g.state = 0
  })
  if (now % 10 != 0 || busy >= 1 + run.n) return
  const prey = enfFighters(s, run).filter(q => !q.isCreative() && !enfPit(run.f, q))
  if (!prey.length) return
  const q = prey[Math.floor(Math.random() * prey.length)]
  const ready = run.guns.filter(g => g.state == 0).sort((a, b) => Math.hypot(a.at[0] - q.x, a.at[2] - q.z) - Math.hypot(b.at[0] - q.x, b.at[2] - q.z))
  let looked = 0
  const gun = ready.find(g => looked < 8 && ++looked && enfSees(level, g, q))
  if (!gun) return
  gun.state = 1
  gun.t = now + 30
  gun.who = dvId(q)
  soundAt(level, q.x, q.y, q.z, 'minecraft:block.note_block.bit', 'hostile', 1, 1.8)
}
function enfBeachDown(s, run) {
  ENF_BEACH.forEach(g => {
    enfFill(s, run.f, g[0] - 2, 8, g[1] + 74, g[0] + 2, 10, g[1] + 80, 'air')
    const a = enfAt(run.f, g[0], 8, g[1] + 76)
    soundAt(s.getLevel(ENF_DIM), a[0], a[1], a[2], 'minecraft:block.piston.contract', 'block', 3, 0.5)
  })
}

// ---------- soldiers ----------
function enfTroop(s, run, kind, a) {
  const mark = 'enf_' + Math.random().toString(36).slice(2, 10), n = run.n
  const hp = kind == 'officer' ? 50 + 30 * n : kind == 'archer' ? 20 : 26
  const type = kind == 'officer' ? 'campchiefbarbarian' : kind == 'archer' ? 'camparcherbarbarian' : 'campbarbarian'
  const name = kind == 'officer' ? '{"translate":"entity.dune.synoche_officer","insertion":"dune:synoche/officer"}'
    : `{"translate":"entity.dune.pillard_synoche","insertion":"dune:synoche/${kind}"}`
  enfDo(s, `summon minecolonies:${type} ${a[0]} ${a[1]} ${a[2]} {CustomName:'${name}',Tags:["synoche","dune_enfeil_troop","${mark}"],PersistenceRequired:1b,` +
    `HandItems:[{id:"${kind == 'archer' ? 'minecraft:bow' : 'dune:lame_synoche'}",count:1},{}],HandDropChances:[0f,0f],Health:${hp}f,attributes:[${attribut('minecraft:generic.max_health', hp)},` +
    `${attribut('minecraft:generic.armor', kind == 'officer' ? 14 : 6)},${attribut('minecolonies:mc_mob_damage', kind == 'officer' ? 6 : 4)}${kind == 'officer' ? ',' + attribut('minecraft:generic.scale', 1.15) + ',' + attribut('minecraft:generic.knockback_resistance', 0.6) : ''}]}`)
  const en = s.getLevel(ENF_DIM).getEntities().find(o => o.getTags().contains(mark))
  if (en) run.troops[String(en.uuid)] = { ent: en, x: en.x, z: en.z, still: 0 }
  else console.warn('Enfeil: no soldier at ' + a.join(' '))
}
// A free place to stand near a point of the file, or the point itself
function enfSpot(s, f, x, y, z, spread) {
  const level = s.getLevel(ENF_DIM)
  for (let i = 0; i < 24; i++) {
    let a = enfAt(f, x + Math.round((Math.random() * 2 - 1) * spread), y, z + Math.round((Math.random() * 2 - 1) * spread))
    for (let d = 0; d <= 6; d++) {
      if (duelFree(level, a[0], a[1] + d, a[2])) return [a[0], a[1] + d, a[2]]
      if (duelFree(level, a[0], a[1] - d, a[2])) return [a[0], a[1] - d, a[2]]
    }
  }
  return enfAt(f, x, y, z)
}
function enfTrenchTroops(s, run) {
  const n = Math.min(ENF_GUARDS.length, 4 + 2 * run.n)
  for (let i = 0; i < n; i++) enfTroop(s, run, i % 4 == 3 ? 'archer' : 'knight', enfAt(run.f, ENF_GUARDS[i][0], 5, ENF_GUARDS[i][1] + 72))
  enfTroop(s, run, 'officer', enfAt(run.f, 45, 5, 83))
}
function enfAlive(run) {
  Object.keys(run.troops).forEach(id => { const en = run.troops[id].ent; if (en.isRemoved() || !en.isAlive()) delete run.troops[id] })
  return Object.keys(run.troops).length
}
function enfDrive(s, run, prey) {
  Object.keys(run.troops).forEach(id => {
    const st = run.troops[id], en = st.ent
    if (run.blind && run.blind[id]) return
    let best = null, far = 48
    prey.forEach(q => { const d = Math.sqrt(en.distanceToSqr(q)); if (d < far && !(q.isPlayer() && q.isCreative())) { far = d; best = q } })
    foeAim(en, best)
    if (!best || run.step != 7) return
    if (far > 8) en.getNavigation().moveTo(best.x, best.y, best.z, 1)
    st.still = Math.hypot(en.x - st.x, en.z - st.z) < 1 && far > 6 ? st.still + 1 : 0
    st.x = en.x
    st.z = en.z
    if (st.still < 30) return
    st.still = 0                               // stuck in the wreck for thirty seconds
    const l = enfIn(run.f, best.x, best.y, best.z), a = enfSpot(s, run.f, l[0], l[1], l[2], 9)
    en.teleportTo(a[0], a[1], a[2])
  })
}

// ---------- shield, piercers, burner ----------
function enfShield(s, run, level) {
  const c = enfAt(run.f, 36, 8, 36)
  if (run.t % 10 == 0) [[1, 0], [12, 0.07], [26, 0.03]].forEach(h => {
    for (let i = 0; i < 42; i++) {
      let a = i * Math.PI / 21 + h[1]
      level.spawnParticles(ENF_SKY, true, c[0] + Math.cos(a) * 20, c[1] + h[0], c[2] + Math.sin(a) * 20, 0, 0, 0, 1, 0)
    }
  })
  if (run.t % 2 != 0) return
  enfFighters(s, run).forEach(q => {
    const dx = q.x - c[0], dz = q.z - c[2], d = Math.hypot(dx, dz), id = dvId(q), was = run.slow[id]
    run.slow[id] = d
    if (was === undefined || d > 20.5 || d < 17 || was - d < 0.2 || was - d > 4) return   // the slow blade passes
    q.setDeltaMovement(new EnfVec(dx / d * 0.8, 0.25, dz / d * 0.8))
    q.hurtMarked = true
    q.setStatusMessage(TR('enfeil.shield').color('aqua'))
    soundAt(level, q.x, q.y, q.z, 'minecraft:block.beacon.deactivate', 'players', 1, 1.8)
  })
}
function enfPierce(s, run, p, i) {
  const d = run.data
  if (run.step != 4 || d.done[i] >= 160) return
  const gap = run.t - d.last[i]
  if (gap == 0) return
  if (gap > 14 || d.done[i] == 0) d.done[i] = 1   // let go: from the start again
  else d.done[i] += gap
  d.last[i] = run.t
  d.by = d.by || {}
  d.by[dvId(p)] = i
  p.setStatusMessage(TR('enfeil.pierce', Math.min(100, Math.round(d.done[i] / 1.6))).color('aqua'))
  if (run.t % 8 < 4) soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.grindstone.use', 'block', 1.5, 0.6)
  if (d.done[i] < 160) return
  const q = ENF_PIERCERS[i], a = enfAt(run.f, q[0], 9, q[1])
  enfFill(s, run.f, q[0], 8, q[1], q[0], 9, q[1], 'air')
  soundAt(p.level, a[0], a[1], a[2], 'minecraft:block.beacon.deactivate', 'block', 4, 0.5)
  const done = d.done.filter(v => v >= 160).length
  enfSay(s, run, TR('enfeil.pierced', done).color('aqua'))
  if (done == 3) { enfStep(s, run, 5); return }
  // the garrison comes out for whoever touches its shield
  for (let k = 0; k < 1 + Math.ceil(run.n / 2); k++) enfTroop(s, run, 'knight', enfSpot(s, run.f, q[0], 8, q[1] - 9, 3))
}
function enfCase(s, run, x, z) {
  const a = enfSpot(s, run.f, x, run.step == 5 && z < 100 ? 5 : 8, z, 3)
  enfPlaceCase(s, run, [Math.floor(a[0]), Math.floor(a[1]), Math.floor(a[2])])
}
function enfHas(p) { return dvCount(p, 'dune:stone_burner') > 0 }
function enfDrop(s, run, p) {
  if (!enfHas(p)) return
  s.runCommandSilent(`clear ${p.username} dune:stone_burner`)
}
function enfCarry(s, run, level) {
  const d = run.data
  if (run.haul) { enfBar(s, run, 0.8 * run.haul.d / Math.max(1, run.haul.long) + run.haul.arm / 800); return }
  if (d.box) { enfBar(s, run, 0); return }
  const q = enfFighters(s, run).find(o => enfHas(o))
  if (!q) {
    enfBar(s, run, 0)
    d.lost = (d.lost || 0) + 1
    if (d.lost == 20) enfSay(s, run, TR('enfeil.case.lost').color('red'))
    if (d.lost >= 600) { d.lost = 0; enfCase(s, run, 36, 90); enfSay(s, run, TR('enfeil.case.back').color('yellow')) }
    return
  }
  d.lost = 0
  if (run.t % 20 == 0) {
    let helped = enfFighters(s, run).some(o => dvId(o) != dvId(q) && o.distanceToSqr(q) < 36)
    if (!helped) s.runCommandSilent(`effect give ${q.username} minecraft:slowness 2 0 true`)
  }
  if (q.isSprinting()) q.setSprinting(false)
  const l = enfIn(run.f, q.x, q.y, q.z), far = Math.hypot(l[0] - 36, l[2] - 36)
  if (far > 3 || Math.abs(l[1] - 4) > 2) {
    d.arm = Math.max(0, (d.arm || 0) - 2)   // pushed out: the work is lost little by little
    if (!d.arm) enfLight(s, run, q, false)
    enfBar(s, run, Math.max(0, 1 - far / 60) * 0.8)
    return
  }
  d.arm = (d.arm || 0) + 1
  enfLight(s, run, q, true)
  enfBar(s, run, 0.8 + d.arm / 800)
  if (d.arm % 20 == 0) {
    q.setStatusMessage(TR('enfeil.arm', 8 - Math.floor(d.arm / 20)).color('gold'))
    soundAt(level, q.x, q.y, q.z, 'minecraft:block.beacon.ambient', 'block', 2, 0.6 + d.arm / 160)
  }
  if (d.arm < 160) return
  enfDrop(s, run, q)
  enfSet(s, run.f, 36, 4, 36, 'minecraft:sea_lantern')
  enfStep(s, run, 6)
  enfArmed(s, run)
}

// ---------- the fall ----------
function enfFall(s, run, level) {
  const left = 400 - run.t
  enfBar(s, run, left / 400)
  if (left > 0) {
    if (left % 20 == 0 && (left % 100 == 0 || left <= 100)) enfHere(s, run).forEach(q => q.setStatusMessage(TR('enfeil.count', left / 20).color('red')))
    if (left % 20 == 0) { let a = enfAt(run.f, 36, 8, 36); soundAt(level, a[0], a[1], a[2], 'minecraft:block.beacon.power_select', 'block', 6, 1.6 - left / 400) }
    return
  }
  if (left == 0) {
    let c = enfAt(run.f, 36, 24, 36)
    enfHere(s, run).forEach(q => {
      s.runCommandSilent(`effect give ${q.username} minecraft:resistance 6 4 true`)
      const l = enfIn(run.f, q.x, q.y, q.z), look = q.getLookAngle(), dx = c[0] - q.x, dz = c[2] - q.z, d = Math.max(1, Math.hypot(dx, dz))
      const faces = (look.x() * dx + look.z() * dz) / d > 0.2
      if (!q.isSpectator() && faces && enfClear(level, [q.x, q.y + 1.6, q.z], enfAt(run.f, 36, 60, 36), q)) s.runCommandSilent(`effect give ${q.username} minecraft:blindness 10 0 true`)
      if (l[0] > 4 && l[0] < 68 && l[2] < 68 && l[2] > 4) enfMove(s, q, enfAt(run.f, 30 + run.seat++ % 12, 8, 74), enfYaw(run.f))
      s.runCommandSilent(`playsound minecraft:entity.lightning_bolt.thunder hostile ${q.username} ${q.x} ${q.y} ${q.z} 1 0.5`)
    })
    enfBlindTroops(run, level)
    for (let i = 0; i < 40; i++) level.spawnParticles('minecraft:flash', true, c[0] + (Math.random() - 0.5) * 30, c[1] + (Math.random() - 0.4) * 50, c[2] + (Math.random() - 0.5) * 30, 0, 0, 0, 1, 0)
    return
  }
  if (left == -5) {
    level.getEntities().forEach(en => { if (!en.isPlayer() && enfIn(run.f, en.x, en.y, en.z)[2] < 72 && enfZone(run.f, en.x, en.z, 0)) en.discard() })
    enfPiece(s, run.f, 'enfeil_okimora_fallen', 0, 0, 0)
    enfSave(s, { fallen: true })
    return
  }
  if (left <= -40) enfStep(s, run, 7)
}

// The same light for the soldiers who face it without cover: ten seconds without aiming. Worked out once.
function enfBlindTroops(run, level) {
  const c = enfAt(run.f, 36, 24, 36), sky = enfAt(run.f, 36, 60, 36)
  run.blind = run.blind || {}
  Object.keys(run.troops).forEach(id => {
    const en = run.troops[id].ent
    if (!en.isAlive()) return
    const look = en.getLookAngle(), dx = c[0] - en.x, dz = c[2] - en.z, d = Math.max(1, Math.hypot(dx, dz))
    if ((look.x() * dx + look.z() * dz) / d <= 0.2 || !enfClear(level, [en.x, en.y + 1.6, en.z], sky, en)) return
    foeAim(en, null)
    en.setNoAi(true)
    en.getAI().setTickRate(0)        // the colony mobs think outside the game's AI (dune_arrakeen.js)
    run.blind[id] = run.fight + 200
  })
}
function enfBlindTick(run) {
  Object.keys(run.blind).forEach(id => {
    if (run.fight < run.blind[id]) return
    const st = run.troops[id]
    delete run.blind[id]
    if (!st || !st.ent.isAlive()) return
    st.ent.setNoAi(false)
    st.ent.getAI().setTickRate(1)
  })
}

// ---------- hand to hand ----------
function enfMelee(s, run) {
  const d = run.data, alive = enfAlive(run)
  enfBar(s, run, (d.wave + (alive ? 0 : 1)) / 6)
  if (d.wave == 5) { if (!alive && run.t > d.next) enfWin(s, run); return }
  if (run.t < d.next && !(d.wave > 0 && alive <= 2 && run.t > d.soon)) return
  if (alive > 6) return
  d.wave++
  d.next = run.t + 1800
  d.soon = run.t + 100
  const n = Math.min(10 - alive, Math.round(1.5 * run.n + 1.5)), beach = d.wave == 4
  if (d.wave == 5) {
    d.next = run.t + 40
    enfTroop(s, run, 'officer', enfSpot(s, run.f, 36, 8, 74, 6))
    enfSay(s, run, TR('enfeil.officer').color('red'))
  } else for (let i = 0; i < n; i++) enfTroop(s, run, i % 4 == 3 ? 'archer' : 'knight', enfSpot(s, run.f, beach ? [12, 60][i % 2] : [14, 58, 36][i % 3], 8, beach ? 126 : 70, 6))
  const a = enfAt(run.f, 36, 8, beach ? 126 : 70)
  soundAt(s.getLevel(ENF_DIM), a[0], a[1], a[2], 'minecraft:event.raid.horn', 'hostile', 24, 0.8)
}

// ---------- the end ----------
// the spoils of one victory, won on war day `day`
function enfReward(s, p, day) {
  const d = p.persistentData
  if (!d.getBoolean('enf_won')) {
    d.putBoolean('enf_won', true)
    dvGive(s, p, 'dune:solari', 64, 'enfeil')
    dvGive(s, p, 'dunemm:spice', 32)
    dvGive(s, p, 'dune:lame_synoche', 1)
    dvGive(s, p, 'white_banner[banner_patterns=[{pattern:"dune:maison_synoche_toile",color:"white"}]]', 1, 'enfeil')
    p.tell(TR('enfeil.reward').color('gold'))
  } else if (d.getInt('enf_day') != day) {
    dvGive(s, p, 'dune:solari', 16, 'enfeil')
    s.runCommandSilent(`loot give ${p.username} loot dune:chests/enfeil`)
    p.tell(TR('enfeil.reward.again').color('gold'))
  } else p.tell(TR('enfeil.reward.day').color('gray'))
  d.putInt('enf_day', day)
}
// Somebody who fought but had left the server at the victory is paid at their return, once: the note is kept with
// the field (it outlives a restart) and struck out before anything is given
function enfOwed(s, id) {
  const owed = enfLoad(s).owed || {}, day = owed[id], p = dvPlayer(s, id)
  if (!day || !p) return
  delete owed[id]
  enfSave(s, { owed: owed })
  p.tell(TR('lse.enfeil.owed').color('gold'))
  enfReward(s, p, day)
  if (String(p.level.dimension) == ENF_DIM && day == banquetDay(p)) dvTellraw(s, p, [dvButton('enfeil.home.button', 'aqua', '/dune_enfeil home')])
}
function enfWin(s, run) {
  if (typeof eraDeed == 'function') eraDeed(s, 'enfeil_won') // dune_eras.js
  enfHere(s, run).forEach(p => {
    enfUp(s, p)
    musicMoment(p, 'victory')
    enfReward(s, p, banquetDay(p))
    dvTellraw(s, p, [dvButton('enfeil.home.button', 'aqua', '/dune_enfeil home')])
  })
  const owed = enfLoad(s).owed || {}
  Object.keys(run.members).forEach(id => { if (!dvPlayer(s, id) && ((run.fought || {})[id] || 0) >= ENF_SHARE) owed[id] = banquetDay({ server: s }) })
  enfSave(s, { owed: owed })
  enfTitle(s, run, 'enfeil.won', 'gold', 'enfeil.won.sub')
  s.tell(TR('enfeil.won.all', Object.keys(run.members).map(id => run.members[id]).join(', ')).color('gold'))
  enfSave(s, { step: 0, chests: false })
  enfEnd(s, run)
}
function enfFail(s, run, key) {
  enfSay(s, run, TR(key).color('red'))
  if (run.step > 2) enfSay(s, run, TR('enfeil.failed.keep').color('yellow'))
  enfHere(s, run).forEach(p => { enfUp(s, p); if (run.step > 0) dvSend(s, p, 'enfeil') })
  enfEnd(s, run)
}
function enfEnd(s, run) {
  // those here have been told and offered the way back: whoever is away keeps the note, for their return
  enfMembers(s, run).forEach(q => q.persistentData.putBoolean('enf_in', false))
  enfRun = null
  enfHaulGone(s, run)
  s.players.forEach(p => s.runCommandSilent(`clear ${p.username} dune:stone_burner`))
  s.runCommandSilent('bossbar remove dune:enfeil')
  if (run.f) enfClean(s, run.f)
  enfForce(s, run.forced, false)
  if (run.step > 0) enfSave(s, { over: Date.now() + ENF_COOLDOWN })
}

// ---------- the clock ----------
ServerEvents.tick(e => {
  const run = enfRun
  if (!run) return
  const s = e.server
  try { enfTick(s, run) } catch (err) {
    console.error('Enfeil, step ' + run.step + ': ' + err)
    run.errors = (run.errors || 0) + 1
    if (run.errors >= 5) enfFail(s, run, 'enfeil.failed')
  }
})
// A member back on Arrakis (or at the port of Enfeil) while the battle goes on is offered the way in, once per absence
function enfRecall(s, run) {
  run.asked = run.asked || {}
  enfMembers(s, run).forEach(q => {
    const id = dvId(q), dim = String(q.level.dimension)
    if (dim == ENF_DIM ? enfZone(run.f, q.x, q.z, 40) : dim != 'dune:arrakis') { delete run.asked[id]; return }
    if (run.asked[id] || !q.isAlive() || q.isCreative() || q.isSpectator()) return
    run.asked[id] = true
    q.tell(TR('lse.enfeil.back').color('gold'))
    dvTellraw(s, q, [dvButton('enfeil.join.button', 'green', '/dune_enfeil join')])
    const pad = enfPad(s)
    if (pad) q.tell(TR('enfeil.call.pad', pad.x, pad.y, pad.z).color('yellow'))
  })
}
function enfJob(run) {
  const wait = run.jobs.shift()()
  if (typeof wait == 'number') run.wait = wait
}
function enfTick(s, run) {
  const level = s.getLevel(ENF_DIM)
  run.t++
  if (run.step == 0) {
    if (run.wait > 0) run.wait--
    else if (run.jobs.length) enfJob(run)
    if (run.failed) { enfFail(s, run, 'enfeil.none.field'); return }
    if (run.t % 200 == 0) enfMembers(s, run).forEach(q => q.setStatusMessage(TR('enfeil.gather', Object.keys(run.members).length).color('gold')))
    if (!run.ready || run.t < 600) return
    enfStep(s, run, 1)
    enfMembers(s, run).forEach(q => { if (q.isAlive() && !q.isPassenger()) enfHold(s, q, run) })
    return
  }
  const here = enfHere(s, run), fighters = enfFighters(s, run)
  Object.keys(run.down).forEach(id => {
    const q = here.find(o => dvId(o) == id)
    if (run.down[id] > run.fight || !q) return
    delete run.down[id]
    enfUp(s, q)
    s.runCommandSilent(`effect give ${q.username} minecraft:resistance 5 4 true`)
    enfMove(s, q, enfReturn(run), enfYaw(run.f))
  })
  run.fight++
  // a fallen member holds the battle only while connected: gone or withdrawn, they are not waited for
  run.empty = fighters.length || here.some(q => run.down[dvId(q)] != null) ? 0 : run.empty + 1
  if (run.empty > 1200) { enfFail(s, run, 'enfeil.failed'); return }
  if (run.fight > ENF_LIMIT) { enfFail(s, run, 'enfeil.failed.time'); return }
  if (run.t % 100 == 0) s.players.forEach(q => {   // nobody wanders into somebody else's battle
    if (run.members[dvId(q)] || q.isCreative() || q.isSpectator() || String(q.level.dimension) != ENF_DIM || !enfZone(run.f, q.x, q.z, 24)) return
    dvSend(s, q, 'enfeil')
    q.tell(TR('enfeil.out').color('red'))
  })
  if (run.t % 100 == 0) enfRecall(s, run)

  if (run.step == 1) {
    let long = run.first > 2 ? 400 : 1200
    enfBar(s, run, run.t / long)
    if (run.t % 60 == 0) here.forEach(q => soundAt(level, q.x, q.y, q.z, 'minecraft:block.beacon.ambient', 'ambient', 0.6, 0.5))
    for (let i = 1; i <= 3; i++) if (run.t == Math.round(long * i / 4)) enfSay(s, run, TR('enfeil.brief.' + i).color('yellow'))
    if (run.t < long) return
    enfFill(s, run.f, 28, 10, 138, 40, 12, 138, 'air replace minecraft:polished_deepslate')
    soundAt(level, enfAt(run.f, 35, 10, 138)[0], run.f.y + 10, enfAt(run.f, 35, 10, 138)[2], 'minecraft:block.piston.extend', 'block', 4, 0.5)
    enfStep(s, run, run.first)
    return
  }
  // who takes part, second by second: only a fighter on the field counts
  if (run.step >= 2 && run.t % 20 == 0) {
    run.fought = run.fought || {}
    fighters.forEach(q => { run.fought[dvId(q)] = (run.fought[dvId(q)] || 0) + 1 })
  }
  if (run.fight % 20 == 0) enfDrive(s, run, fighters.concat(enfCarriers(run)))
  if (run.blind) enfBlindTick(run)
  enfHaulTick(s, run)
  if (enfRun !== run) return
  if (run.step <= 5) enfFire(s, run, level)
  if (run.step == 2) {
    let best = 150
    fighters.forEach(q => { const l = enfIn(run.f, q.x, q.y, q.z); best = Math.min(best, l[2]); if (l[2] <= 110 && l[1] <= 6) best = 0 })
    enfBar(s, run, (150 - best) / 150)
    if (best == 0) enfStep(s, run, 3)
  } else if (run.step == 3) {
    let alive = enfAlive(run)
    run.data.top = Math.max(run.data.top || 1, alive)
    enfBar(s, run, 1 - alive / run.data.top)
    if (run.t == 1200) Object.keys(run.troops).forEach(id => run.troops[id].ent.setGlowing(true))
    if (!alive) enfStep(s, run, 4)
  } else if (run.step == 4) {
    enfShield(s, run, level)
    enfBar(s, run, run.data.done.reduce((a, b) => a + Math.min(160, b), 0) / 480)
  } else if (run.step == 5) enfCarry(s, run, level)
  else if (run.step == 6) enfFall(s, run, level)
  else if (run.step == 7) enfMelee(s, run)
}

// ---------- events ----------
EntityEvents.death('minecraft:player', e => {
  const run = enfRun, p = e.entity
  if (!run || run.step < 1 || !run.members[dvId(p)] || String(p.level.dimension) != ENF_DIM) return
  enfDrop(e.server, run, p)
  p.setHealth(p.getMaxHealth())
  p.persistentData.putBoolean('enf_down', true)
  run.down[dvId(p)] = run.fight + ENF_DOWN
  e.server.runCommandSilent(`gamemode spectator ${p.username}`)
  p.tell(TR('enfeil.down', ENF_DOWN / 20).color('red'))
  e.cancel()
})
EntityEvents.beforeHurt(e => {
  const run = enfRun
  if (!run || !run.f || String(e.entity.level.dimension) != ENF_DIM) return
  const by = e.source.actual
  // no blow of a player reaches the two who carry the case
  if (by && by.isPlayer() && !e.entity.isPlayer() && e.entity.getTags().contains('dune_enfeil_carrier') == true) { e.cancel(); return }
  if (e.entity.isPlayer()) {
    if (by && by.isPlayer() && String(by.uuid) != String(e.entity.uuid)) { e.cancel(); return }
    // a blow makes the hand slip off the piercer
    let at = run.step == 4 && run.data.by ? run.data.by[dvId(e.entity)] : undefined
    if (at !== undefined && run.data.done[at] < 160) run.data.done[at] = 0
  } else if (by && by.isPlayer() && run.step == 5 && enfHas(by)) {
    by.setStatusMessage(TR('enfeil.case.hands').color('red'))
    e.cancel()
  }
})
BlockEvents.rightClicked(e => {
  const run = enfRun, p = e.player
  if (!p || !e.server || String(e.level.dimension) != ENF_DIM) return
  if (!run || !run.f || !run.members[dvId(p)] || p.isSpectator()) return
  // whoever holds the stone burner opens nothing: it cannot be put away in a chest
  if (run.step == 5 && enfHas(p)) { e.cancel(); return }
  if (run.step != 4) return
  const l = enfIn(run.f, e.block.x, e.block.y, e.block.z)
  const i = ENF_PIERCERS.findIndex(q => q[0] == l[0] && q[1] == l[2])
  if (i < 0 || l[1] < 8 || l[1] > 9) return
  enfPierce(e.server, run, p, i)
  e.cancel()
})
// The field cannot be dug, built on, flooded or blown up
function enfShut(level, x, z) {
  if (String(level.dimension) != ENF_DIM) return false
  const f = enfLoad(level.getServer()).f
  return !!f && enfZone(f, x, z, 32)
}
function enfKeep(e) {
  const p = e.player
  if (!p || p.isCreative() || !e.server || !enfShut(e.level, e.block.x, e.block.z)) return
  p.setStatusMessage(TR('enfeil.protected').color('red'))
  e.cancel()
}
BlockEvents.broken(enfKeep)
BlockEvents.placed(enfKeep)
;['minecraft:water_bucket', 'minecraft:lava_bucket', 'minecraft:bucket', 'minecraft:powder_snow_bucket'].forEach(id => ItemEvents.rightClicked(id, e => {
  if (!e.player.isCreative() && e.server && enfShut(e.level, e.player.x, e.player.z)) e.cancel()
}))
LevelEvents.beforeExplosion(e => { if (enfShut(e.level, e.x, e.z)) e.cancel() })
ItemEvents.dropped('dune:stone_burner', e => { if (e.itemEntity) e.itemEntity.discard() })

// A restart in the middle of a battle leaves its chunks loaded, its soldiers standing and its bar on the screens
ServerEvents.loaded(e => {
  const s = e.server, f = enfLoad(s).f
  if (!f) return
  s.scheduleInTicks(100, () => {
    if (enfRun) return
    s.runCommandSilent('bossbar remove dune:enfeil')
    enfClean(s, f)
    const at = dvPlace(s, 'enfeil'), list = enfChunks(f, 16)
    if (at) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) list.push([(at.x >> 4) + i, (at.z >> 4) + j])
    enfForce(s, list, false)
  })
})
PlayerEvents.loggedIn(e => {
  const p = e.player, s = e.server
  if (enfRun && enfRun.asked) delete enfRun.asked[dvId(p)]   // the button shown before they left is gone with them
  s.scheduleInTicks(40, () => {
    const id = dvId(p), run = enfRun
    enfOwed(s, id)
    if (run && run.step > 0 && run.members[id] && String(p.level.dimension) == ENF_DIM && !p.isCreative()) {
      // back into a battle that still goes on, without a button that another message could hide.
      // Whoever fell waits for the end of the count: enfTick puts them back on their feet
      // the case was put back, taken up or spent while they were away: the one they left with is no more
      if (run.step != 5 || run.data.box || run.haul || enfFighters(s, run).some(o => dvId(o) != id && enfHas(o))) s.runCommandSilent(`clear ${p.username} dune:stone_burner`)
      if (run.down[id] != null) { if (run.down[id] > run.fight) p.tell(TR('enfeil.down', Math.ceil((run.down[id] - run.fight) / 20)).color('red')); return }
      enfUp(s, p)
      if (run.step == 1) enfHold(s, p, run)
      else { graceful(s, p); enfMove(s, p, enfReturn(run), enfYaw(run.f)) }
      return
    }
    const down = p.persistentData.getBoolean('enf_down'), was = p.persistentData.getBoolean('enf_in')
    p.persistentData.putBoolean('enf_in', false)
    enfUp(s, p)
    if (!enfRun || !enfRun.members[dvId(p)]) s.runCommandSilent(`clear ${p.username} dune:stone_burner`)
    if (String(p.level.dimension) != ENF_DIM || p.isCreative()) return
    const f = enfLoad(s).f
    // was: the battle they were in ended, or the server stopped, while they were away
    if (!f || !(down || (was && enfZone(f, p.x, p.z, 40)) || (enfRun && enfZone(f, p.x, p.z, 24)))) return
    dvSend(s, p, 'enfeil')
    if (enfRun) dvTellraw(s, p, [dvButton('enfeil.join.button', 'green', '/dune_enfeil join')])
  })
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => { const p = c.source.player; if (!p) return 0; p.server.scheduleInTicks(1, () => fn(p.server, p)); return 1 }
  const op = src => src.hasPermission(2)
  e.register(C.literal('dune_enfeil')
    .then(C.literal('call').executes(later(enfCall)))
    .then(C.literal('join').executes(later(enfJoin)))
    .then(C.literal('leave').executes(later(enfLeave)))
    .then(C.literal('carry').executes(later(enfHaulOrder)))
    .then(C.literal('home').executes(later((s, p) => {
      if (enfRun || String(p.level.dimension) != ENF_DIM || p.persistentData.getInt('enf_day') != banquetDay(p)) return
      dvSend(s, p, 'arrakis')
    })))
    // tests: jump to a step, forget the cooldown, print the state
    .then(C.literal('step').requires(op).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      const n = A.INTEGER.getResult(c, 'n')
      if (!enfRun || !enfRun.f || n < 2 || n > ENF_DONE_AT) return 0
      // one tick later: commands run from inside a command wait for its end, and the soldiers are looked up at once
      c.source.server.scheduleInTicks(1, () => {
        if (!enfRun || !enfRun.f) return
        Object.keys(enfRun.troops).forEach(id => enfRun.troops[id].ent.discard())
        enfRun.troops = {}
        enfStep(c.source.server, enfRun, n)
      })
      return 1
    })))
    .then(C.literal('stop').requires(op).executes(c => { if (enfRun) enfFail(c.source.server, enfRun, 'enfeil.failed'); return 1 }))
    .then(C.literal('reset').requires(op).executes(c => { enfSave(c.source.server, { over: 0, step: 0 }); return 1 }))
    .then(C.literal('pad').requires(op)
      .then(C.literal('here').executes(later((s, p) => { enfPadSet(s, p); p.tell(Text.of('keep_pad ' + JSON.stringify(enfPad(s)))) })))
      .then(C.literal('forget').executes(c => { c.source.server.persistentData.putBoolean('enf_pad', false); return 1 }))
      .then(C.literal('state').executes(c => { c.source.sendSystemMessage(Text.of('keep_pad ' + JSON.stringify(enfPad(c.source.server)))); return 1 })))
    .then(C.literal('state').requires(op).executes(c => {
      const r = enfRun
      c.source.sendSystemMessage(Text.of(JSON.stringify(r ? { step: r.step, t: r.t, n: r.n, f: r.f, jobs: r.jobs.length, troops: enfAlive(r), guns: r.guns.map(g => g.state).join(''), data: r.data, down: r.down } : enfLoad(c.source.server))))
      return 1
    })))
})
