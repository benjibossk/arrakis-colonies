// Reading the deep sand in the game: the card, the field, the rods, what is said of the mass, what is done with it.
// Rules in dune_presage_engine.js. Saved in persistentData 'dune_presage' { runs, done, owed, trash, num }.
// Blocks (stakes, ridge, track, rods) go in the air only, are noted, and are taken back; a block which is no longer ours is
// left alone, and nothing of a player is ever touched. Nothing is given or taken from a pack. With no field and nothing to
// take back, the second ends at once.

const PSG_FAR = 200                 // blocks beyond which a player has left the field
const PSG_AWAY = 7 * 86400000       // a field nobody has come back to for a week is given up
const PSG_WIDE = 27                 // blocks across: 9 squares of 3 by 3 (PSG is loaded after this file)
const PSG_ROD = 'minecraft:end_rod'
const PSG_RIDGE = 'minecraft:red_sandstone_wall', PSG_TRACK = 'minecraft:dark_oak_fence'
const PSG_APART = 40                // blocks between two fields
// keys: our blocks, by place. failed: a field in error is logged once
const psgMem = { keys: null, failed: {} }

function psgLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_presage')) || 'null') } catch (err) { console.error('[dune] the fields of presage could not be read: ' + err) }
  return Object.assign({ runs: [], done: {}, owed: {}, trash: [], num: 0 }, st || {})
}
function psgSave(s, st) { s.persistentData.putString('dune_presage', JSON.stringify(st)) }
const psgId = p => String(p.uuid)
const psgKey = (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z
function psgKeys(s) {
  if (psgMem.keys) return psgMem.keys
  let st = psgLoad(s)
  psgMem.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { psgMem.keys[psgKey(m[0], m[1], m[2], m[3])] = run.num }))
  st.trash.forEach(m => { psgMem.keys[psgKey(m[0], m[1], m[2], m[3])] = -1 })
  return psgMem.keys
}
const psgRunOf = (st, p) => st.runs.find(run => run.m.indexOf(psgId(p)) >= 0) || null
const psgMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(psgId(q)) >= 0)
const psgNear = (run, q, far) => String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x0 - PSG_WIDE / 2, q.z - run.z0 - PSG_WIDE / 2) <= far
const psgHere = (s, run) => psgMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && psgNear(run, q, PSG_FAR))
const psgSay = (s, run, text) => psgMembers(s, run).forEach(q => q.tell(text))
// the square under a player: [x, y] or null
function psgSquare(run, p) {
  if (String(p.level.dimension) != run.dim) return null
  let x = Math.floor((p.x - run.x0) / 3), y = Math.floor((p.z - run.z0) / 3)
  return x >= 0 && y >= 0 && x < PSG.n && y < PSG.n ? [x, y] : null
}
const psgBlockAt = (run, x, y) => [run.x0 + 3 * x + 1, run.ys[y * PSG.n + x], run.z0 + 3 * y + 1]
const psgName = kind => TR('psg.k.' + kind)

// ---------- blocks ----------
function psgPut(s, run, x, y, z, id) {
  if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return false   // dune_crossing.js, dune_ops.js
  opsCmd(s, run.dim, `setblock ${x} ${y} ${z} ${id} keep`)
  run.marks.push([run.dim, x, y, z, id])
  psgKeys(s)[psgKey(run.dim, x, y, z)] = run.num
  return true
}
// taken back now if the chunk is there, else left to the next second. false: left
function psgTake(s, m) {
  if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false
  delete psgKeys(s)[psgKey(m[0], m[1], m[2], m[3])]
  if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
  return true
}
function psgClean(s, st) {
  let left = st.trash.length
  if (!left) return false
  st.trash = st.trash.filter(m => !psgTake(s, m))
  return st.trash.length < left
}
function psgStop(s, st, run) {
  psgKeys(s)
  st.runs = st.runs.filter(x => x !== run)
  run.marks.slice().reverse().forEach(m => { if (!psgTake(s, m)) { st.trash.push(m); psgMem.keys[psgKey(m[0], m[1], m[2], m[3])] = -1 } })
  run.marks = []
}

// ---------- the field ----------
// Open sand on all 81 squares, level enough, nobody's ground, no other field. Returns { x0, z0, ys } or the reason.
// The nearest one around the player: flat ground first, then rolling ground
const PSG_SITES = (() => {
  let out = []
  for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) out.push([9 * i, 9 * j])
  return out.sort((a, c) => a[0] * a[0] + a[1] * a[1] - c[0] * c[0] - c[1] * c[1])
})()
const PSG_FLAT = [8, 14]             // blocks between the lowest square and the highest
function psgSite(s, st, p) {
  let dim = String(p.level.dimension), px = Math.floor(p.x) - 13, pz = Math.floor(p.z) - 13, known = {}, sites = [], why = 'sand'
  const height = (x, z) => {
    let k = x + ' ' + z
    if (known[k] === undefined) {
      let h = wormSand(p.level, x, z)   // dune_survival.js: a number on loaded open sand only
      known[k] = typeof h == 'number' ? Number(h) : null
    }
    return known[k]
  }
  PSG_SITES.forEach(d => {
    let x0 = px + d[0], z0 = pz + d[1], ys = [], low = 999, high = -999
    for (let i = 0; i < PSG.n * PSG.n; i++) {
      let h = height(x0 + 3 * (i % PSG.n) + 1, z0 + 3 * Math.floor(i / PSG.n) + 1)
      if (h === null) return
      ys.push(h)
      low = Math.min(low, h)
      high = Math.max(high, h)
    }
    if (high - low > PSG_FLAT[1]) { why = 'steep'; return }
    sites.push({ x0: x0, z0: z0, ys: ys, rolling: high - low > PSG_FLAT[0] })
  })
  sites = sites.filter(a => !a.rolling).concat(sites.filter(a => a.rolling))
  let towns = sites.length ? crsTowns(s, dim) : []
  for (let n = 0; n < sites.length; n++) {
    let a = sites[n], free = true
    if (st.runs.some(r => r.dim == dim && Math.hypot(r.x0 - a.x0, r.z0 - a.z0) < PSG_APART)) { why = 'taken'; continue }
    for (let i = 0; i < 9 && free; i++) free = crsFree(s, dim, a.x0 + 13 * (i % 3), a.z0 + 13 * Math.floor(i / 3), towns)
    if (free) return { x0: a.x0, z0: a.z0, ys: a.ys }
    why = 'town'
  }
  return why
}
// stakes at the corners, then what can be seen of the field
function psgDress(s, run) {
  let a = run.x0 - 1, b = run.x0 + PSG_WIDE, c = run.z0 - 1, d = run.z0 + PSG_WIDE
  ;[[a, c], [b, c], [a, d], [b, d]].forEach(at => {
    if (!opsLoaded(s, { dim: run.dim, x: at[0], z: at[1] })) return
    let y = opsHigh(s, run, at[0], at[1])
    psgPut(s, run, at[0], y, at[1], 'minecraft:dark_oak_fence')
    psgPut(s, run, at[0], y + 1, at[1], 'minecraft:lantern')
  })
  if (run.f.row < 0) return
  if (run.f.kind == 'rock') {
    for (let x = 0; x < PSG.n; x++) {
      let at = psgBlockAt(run, x, run.f.row)
      psgPut(s, run, at[0], at[1], at[2], PSG_RIDGE)
    }
    return
  }
  // the worm's row: a post at each end, outside the field, so that a rod may stand on any square of it
  let z = run.z0 + 3 * run.f.row + 1
  ;[run.x0 - 2, run.x0 + PSG_WIDE + 1].forEach(x => {
    if (opsLoaded(s, { dim: run.dim, x: x, z: z })) psgPut(s, run, x, opsHigh(s, run, x, z), z, PSG_TRACK)
  })
}

// ---------- the card ----------
function psgRules(p, run) {
  p.tell(TR('psg.rule.base').color('white'))
  let args = { rock: [String(run.f.row + 1), String(PSG.rock)], worm: [String(run.f.row + 1), String(PSG.worm)], twins: [String(PSG.twin)], trout: [String(PSG.reach)] }[run.f.kind] || []
  p.tell(TR.apply(null, ['psg.rule.' + run.f.kind].concat(args)).color('yellow'))
}
const psgButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
function psgSteps(s, p, run) {
  psgButtons(s, p, [dvButton('psg.button.plant', 'green', '/dune_presage plant'), dvButton('psg.button.lift', 'aqua', '/dune_presage lift'),
    dvButton('psg.button.here', 'gold', '/dune_presage here'), dvButton('psg.button.card', 'gray', '/dune_presage')])
}
function psgDecide(s, p, run) {
  if (!run.here) return
  p.tell(TR('psg.said', psgLabel(run.here[0], run.here[1])).color('gold'))
  psgButtons(s, p, PSG.swell.map(w => psgHour(w)).sort().map(h => dvButton('psg.button.hour', run.hour == h ? 'green' : 'aqua', '/dune_presage hour ' + h, h)))
  if (!run.hour) return
  p.tell(TR('psg.ask', String(run.hour)).color('gold'))
  let ways = ['harvest', 'warn', 'keep']
  ways.forEach(way => dvTellraw(s, p, ['- ', dvButton('psg.button.' + way, 'green', '/dune_presage send ' + way), ' ',
    Object.assign(TO('psg.way.' + way, psgPay(run.f.kind, way, run.plants, run.m.length)), { color: 'gray' })]))
}
function psgCard(s, p, run) {
  p.tell(TR('psg.title', psgName(run.f.kind)).color('gold'))
  psgRules(p, run)
  p.tell(TR('psg.where', String(run.x0), String(run.z0), String(run.x0 + PSG_WIDE - 1), String(run.z0 + PSG_WIDE - 1)).color('gray'))
  p.tell(TR('psg.count', String(run.rods.length), String(PSG.rods), String(run.plants), String(psgFree(run.m.length))).color('gray'))
  run.log.forEach(r => p.tell(TR('psg.line', psgLabel(r[0], r[1]), String(r[2])).color('aqua')))
  psgSteps(s, p, run)
  psgDecide(s, p, run)
  dvTellraw(s, p, [dvButton('psg.button.drop', 'red', '/dune_presage drop')])
}
function psgList(s, p, st) {
  let done = st.done[psgId(p)] || {}
  p.tell(TR('psg.intro').color('gold'))
  Object.keys(PSG_KINDS).forEach(k => p.tell(TR('psg.paid_count', psgName(k), String(done[k] || 0), String(PSG.paid)).color('gray')))
  dvTellraw(s, p, [dvButton('psg.button.go', 'green', '/dune_presage go')])
}
// a field of a team mate under one's feet may be joined
function psgJoin(s, st, p) {
  let team = planTeam(p)
  let run = st.runs.find(r => psgNear(r, p, 40) && r.m.some(id => team.indexOf(id) >= 0))
  if (!run) return null
  run.m.push(psgId(p))
  psgSave(s, st)
  psgSay(s, run, TR('psg.joined', String(p.username)).color('aqua'))
  return run
}
function psgShow(s, p) {
  let st = psgLoad(s), run = psgRunOf(st, p) || psgJoin(s, st, p)
  if (run) psgCard(s, p, run)
  else psgList(s, p, st)
}
// the counter of the CHOAM factor (dune_choam.js)
function psgCounter(s, p) { dvTellraw(s, p, [dvButton('psg.button.list', 'gold', '/dune_presage')]) }

// ---------- leaving for a field ----------
// kind: asked for by an operator, or null
function psgGo(s, p, kind) {
  let st = psgLoad(s)
  if (psgRunOf(st, p) || psgJoin(s, st, p)) { psgShow(s, p); return }
  if (String(p.level.dimension) != OPS_ARRAKIS || !onSand(p) || immInBase(p)) { p.tell(TR('psg.no.sand').color('red')); return }
  let site = psgSite(s, st, p)
  if (typeof site == 'string') { p.tell(TR('psg.no.' + site).color('red')); return }
  let team = planTeam(p)
  let group = joueurs(s).filter(q => psgId(q) == psgId(p) || team.indexOf(psgId(q)) >= 0 && q.isAlive() && !q.isSpectator() &&
    String(q.level.dimension) == OPS_ARRAKIS && Math.hypot(q.x - p.x, q.z - p.z) < 40 && !psgRunOf(st, q))
  let f = psgDraw(kind || psgNext(st.done[psgId(p)] || {}, Math.random), () => Math.random())
  if (!f) { console.error('[dune] presage: no field drawn'); return }
  let run = { num: ++st.num, m: group.map(psgId), dim: OPS_ARRAKIS, x0: site.x0, z0: site.z0, ys: site.ys, f: f, rods: [], log: [], plants: 0, here: null, hour: null, marks: [], seen: Date.now() }
  st.runs.push(run)
  psgKeys(s)
  psgDress(s, run)
  psgSave(s, st)
  psgMembers(s, run).forEach(q => {
    psgCard(s, q, run)
    // the field is not always under one's feet
    if (!psgSquare(run, q)) q.tell(TR('psg.no.off', opsWhere(q, { dim: run.dim, x: run.x0 + 13, z: run.z0 + 13 }, 'crs.where')).color('yellow'))
  })
}

// ---------- rods ----------
// the run of a player who stands on one of its squares, or says why not
function psgOn(s, p) {
  let st = psgLoad(s), run = psgRunOf(st, p)
  if (!run) { p.tell(TR('psg.none').color('red')); return null }
  let at = p.isAlive() && !p.isSpectator() ? psgSquare(run, p) : null
  if (!at) { p.tell(TR('psg.no.off', opsWhere(p, { dim: run.dim, x: run.x0 + 13, z: run.z0 + 13 }, 'crs.where')).color('red')); return null }
  return { st: st, run: run, at: at }
}
const psgRodAt = (run, at) => run.rods.findIndex(r => r[0] == at[0] && r[1] == at[1])
function psgPlant(s, p) {
  let on = psgOn(s, p)
  if (!on) return
  let st = on.st, run = on.run, at = on.at
  const no = key => p.tell(TR.apply(null, ['psg.no.' + key]).color('red'))
  if (!psgOpen(run.f, at[0], at[1])) return no('ridge')
  if (psgRodAt(run, at) >= 0) return no('rod_here')
  if (run.rods.length >= PSG.rods) return no('rods')
  if (run.plants >= PSG.most) return no('spent')
  let b = psgBlockAt(run, at[0], at[1])
  if (SAND.indexOf(opsBlockId(s, run.dim, b[0], b[1] - 1, b[2])) < 0 || !psgPut(s, run, b[0], b[1], b[2], PSG_ROD)) return no('ground')
  let v = psgAnswer(run.f, at[0], at[1])
  run.plants++
  run.rods.push(at)
  run.log.push([at[0], at[1], v])
  psgSave(s, st)
  soundAt(p.level, b[0], b[1], b[2], 'minecraft:block.note_block.basedrum', 'player', 1, 0.5)
  psgSay(s, run, TR('psg.line', psgLabel(at[0], at[1]), String(v)).color('aqua'))
  if (run.plants > psgFree(run.m.length)) psgSay(s, run, TR('psg.extra', String(Math.round(PSG.cut * 100))).color('yellow'))
  if (run.plants >= PSG.wormAt) { callWorm(p, 'walk', null, false, true); p.tell(TR('psg.heard').color('red')) }   // dune_wormsign.js
}
function psgLift(s, p) {
  let on = psgOn(s, p)
  if (!on) return
  let st = on.st, run = on.run, i = psgRodAt(run, on.at)
  if (i < 0) return p.tell(TR('psg.no.no_rod').color('red'))
  let b = psgBlockAt(run, on.at[0], on.at[1]), m = run.marks.findIndex(x => x[1] == b[0] && x[2] == b[1] && x[3] == b[2])
  if (m >= 0) {
    if (!psgTake(s, run.marks[m])) return
    run.marks.splice(m, 1)
  }
  run.rods.splice(i, 1)
  psgSave(s, st)
  p.tell(TR('psg.lifted', psgLabel(on.at[0], on.at[1])).color('gray'))
}

// ---------- the word ----------
function psgPoint(s, p) {
  let on = psgOn(s, p)
  if (!on) return
  on.run.here = on.at
  on.run.hour = null
  psgSave(s, on.st)
  psgDecide(s, p, on.run)
}
function psgTime(s, p, h) {
  let st = psgLoad(s), run = psgRunOf(st, p)
  if (!run || !run.here) return psgShow(s, p)
  run.hour = h
  psgSave(s, st)
  psgDecide(s, p, run)
}
function psgBlow(s, run) {
  let b = psgBlockAt(run, run.f.x, run.f.y)
  if (!opsLoaded(s, { dim: run.dim, x: b[0], z: b[2] })) return
  let at = `${b[0]} ${b[1] + 1} ${b[2]}`
  opsCmd(s, run.dim, `particle minecraft:campfire_cosy_smoke ${at} 1.5 3 1.5 0.02 120 force`)
  opsCmd(s, run.dim, `particle dust{color:[0.9,0.45,0.15],scale:2.5} ${at} 2 4 2 0 60 force`)
  opsCmd(s, run.dim, `playsound minecraft:entity.generic.explode block @a[distance=..80] ${at} 2 0.6`)
}
function psgSend(s, p, way) {
  let st = psgLoad(s), run = psgRunOf(st, p)
  if (!run || !run.here || way != 'keep' && !run.hour) return psgShow(s, p)
  if (!p.isAlive() || p.isSpectator() || !psgNear(run, p, PSG_FAR)) return p.tell(TR('psg.no.off', opsWhere(p, { dim: run.dim, x: run.x0 + 13, z: run.z0 + 13 }, 'crs.where')).color('red'))
  let f = run.f, good = psgRight(f, way, { x: run.here[0], y: run.here[1], hour: run.hour })
  let team = run.m.length, paid = []
  // the caller, and for a harvest or a warning all of the field who are there
  let who = way == 'keep' ? [p] : psgHere(s, run)
  if (good) who.forEach(q => {
    let id = psgId(q), done = st.done[id] || (st.done[id] = {})
    if ((done[f.kind] || 0) >= PSG.paid) return
    done[f.kind] = (done[f.kind] || 0) + 1
    let pay = psgPay(f.kind, way, run.plants, team)
    st.owed[id] = (st.owed[id] || 0) + pay
    paid.push(q)
  })
  let true_ = psgLabel(f.x, f.y)
  psgSay(s, run, TR(good ? 'psg.blow.' + way : 'psg.blow.wrong', true_, String(psgHour(f.swell))).color(good ? 'green' : 'red'))
  psgBlow(s, run)
  console.info('[mission] presage/' + f.kind + ' ' + way + ' ' + (good ? 'right' : 'wrong') + ' plants=' + run.plants + ' players=' + run.m.length)
  psgStop(s, st, run)
  // saved as owed and over before anything is given: a stop in between pays once
  psgSave(s, st)
  if (!good) { callWorm(p, 'walk', null, false, true); return }
  if (way == 'keep') callWorm(p, 'walk', null, false, true)
  else if (way == 'warn') {
    tellArrakis(s, TR('psg.warned', String(p.username), String(run.x0 + 3 * f.x + 1), String(run.z0 + 3 * f.y + 1)).color('gold'))
    paid.forEach(q => addRep(q, PSG.rep, 'presage'))
  }
  who.forEach(q => { if (paid.indexOf(q) < 0) q.tell(TR('psg.no_pay').color('gray')) })
  psgSettle(s, st)
}
function psgSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[psgId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[psgId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  psgSave(s, st)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'presage')   // dune_plans.js
    x[0].tell(TR('psg.paid', String(x[1])).color('gold'))
  })
}
function psgDrop(s, p, sure) {
  let st = psgLoad(s), run = psgRunOf(st, p)
  if (!run) { p.tell(TR('psg.none').color('red')); return }
  if (!sure) {
    p.tell(TR('psg.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('psg.button.drop', 'red', '/dune_presage drop sure')])
    return
  }
  p.tell(TR('psg.dropped').color('gray'))
  run.m = run.m.filter(id => id != psgId(p))
  if (!run.m.length) psgStop(s, st, run)
  psgSave(s, st)
}

// ---------- the second ----------
function psgRunSecond(s, st, run, now) {
  let here = psgHere(s, run)
  if (!here.length) {
    if (now - run.seen < PSG_AWAY) return false
    psgStop(s, st, run)
    return true
  }
  // written now and then only: the save is not worth a second
  let stale = now - run.seen > 600000
  run.seen = now
  here.forEach(q => {
    if (!psgNear(run, q, 48)) return
    let at = psgSquare(run, q)
    q.setStatusMessage((at ? TR('psg.hud', psgLabel(at[0], at[1]), String(run.rods.length), String(PSG.rods)) :
      TR('psg.hud.field', opsWhere(q, { dim: run.dim, x: run.x0 + 13, z: run.z0 + 13 }, 'crs.where'))).color('yellow'))
  })
  // the wake of the worm, along its row
  if (run.f.kind == 'worm') {
    let b = psgBlockAt(run, Math.floor(Math.random() * PSG.n), run.f.row)
    opsCmd(s, run.dim, `particle falling_dust{block_state:"minecraft:red_sand"} ${b[0]} ${b[1] + 2} ${b[2]} 1.5 0.5 0.5 0.1 12`)
  }
  return stale
}
function psgSecond(s) {
  let st = psgLoad(s), now = Date.now()
  if (!st.runs.length && !st.trash.length) return
  let dirty = false
  // an error in one field stops neither the others nor the save
  st.runs.slice().forEach(run => {
    try { if (psgRunSecond(s, st, run, now)) dirty = true } catch (err) {
      if (!psgMem.failed[run.num]) console.error('[dune] presage ' + run.num + ': ' + err)
      psgMem.failed[run.num] = 1
    }
  })
  if (psgClean(s, st)) dirty = true
  if (dirty) psgSave(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 7) psgSecond(e.server)
  if (now % 400 == 157) {
    let st = psgLoad(e.server)
    if (Object.keys(st.owed).length) psgSettle(e.server, st)
  }
})

// ---------- hands on the blocks ----------
function psgTouch(e) {
  if (!e.server) return null
  let b = e.block, num = psgKeys(e.server)[psgKey(String(b.level.dimension), b.x, b.y, b.z)]
  return num === undefined ? null : num
}
BlockEvents.broken(e => { if (psgTouch(e) !== null) { opsHandsOff(e.player, 'psg.no.touch'); e.cancel() } })
// a blast has opened the place and a player builds there: it is theirs now
BlockEvents.placed(e => {
  if (psgTouch(e) === null) return
  let st = psgLoad(e.server), b = e.block, dim = String(b.level.dimension)
  const other = m => !(m[0] == dim && m[1] == b.x && m[2] == b.y && m[3] == b.z)
  st.runs.forEach(run => { run.marks = run.marks.filter(other) })
  st.trash = st.trash.filter(other)
  delete psgMem.keys[psgKey(dim, b.x, b.y, b.z)]
  psgSave(e.server, st)
})
BlockEvents.rightClicked(e => { if (psgTouch(e) !== null) e.cancel() })

// ---------- the desk ----------
// for the operators: where the mass is
function psgReveal(s, p) {
  let run = psgRunOf(psgLoad(s), p)
  if (!run) { p.tell(TR('psg.none').color('red')); return }
  p.tell(TR('psg.reveal', psgLabel(run.f.x, run.f.y), String(psgHour(run.f.swell))).color('light_purple'))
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
  let hour = C.literal('hour'), send = C.literal('send'), test = C.literal('test').requires(op)
  PSG.swell.forEach(w => { let h = psgHour(w); hour = hour.then(C.literal(String(h)).executes(later((s, p) => psgTime(s, p, h)))) })
  Object.keys(PSG.share).forEach(way => { send = send.then(C.literal(way).executes(later((s, p) => psgSend(s, p, way)))) })
  Object.keys(PSG_KINDS).forEach(k => { test = test.then(C.literal(k).executes(later((s, p) => psgGo(s, p, k)))) })
  e.register(C.literal('dune_presage').executes(later(psgShow))
    .then(C.literal('go').executes(later((s, p) => psgGo(s, p, null))))
    .then(C.literal('plant').executes(later(psgPlant)))
    .then(C.literal('lift').executes(later(psgLift)))
    .then(C.literal('here').executes(later(psgPoint)))
    .then(hour).then(send).then(test)
    .then(C.literal('drop').executes(later((s, p) => psgDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => psgDrop(s, p, true)))))
    .then(C.literal('reveal').requires(op).executes(later(psgReveal)))
    // for the tests: every field stops and all may be paid again
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = psgLoad(s)
      st.runs.slice().forEach(run => psgStop(s, st, run))
      st.done = {}
      psgSave(s, st)
      p.tell(TR('psg.reset').color('gray'))
    }))))
})
