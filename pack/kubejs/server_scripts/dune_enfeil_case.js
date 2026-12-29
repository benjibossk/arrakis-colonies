// The stone burner case of Enfeil, and the two Fremen who can carry it for the players (docs/ENFEIL.md).
// The carriers do not use the game's pathfinder: they have no AI, and are stepped along a way worked out once, when the case
// is handed to them. So their pace is exact, the case always stays between them, and nothing else can send them off.
const ENF_HAUL = { fast: 0.183, slow: 0.1, gap: 1.6, near: 16, contact: 3, arm: 160, back: 200, look: 9000 }
// fast: a walking player under Slowness I (4.317 x 0.85 = 3.67 blocks a second); slow: one carrier left, dragging the case

// ---------- the case ----------
function enfCaseItem(lit) {
  return `{item:{id:"dune:stone_burner",count:1${lit ? ',components:{"minecraft:custom_model_data":1}' : ''}},item_display:"none",teleport_duration:2}`
}
function enfShown(level, at, lit, tag) {
  const d = level.createEntity('minecraft:item_display')
  d.mergeNbt(enfCaseItem(lit))
  d.setPosition(at[0], at[1], at[2])
  d.addTag('dune_enfeil_prop')
  d.addTag(tag)
  d.spawn()
  return d
}
// Rhino has no Array.from for the game's own lists: it throws. So the list is walked, into an array of ours.
function enfTagged(s, tag) {
  const found = []
  s.getLevel(ENF_DIM).getEntities().forEach(en => { if (en.getTags().contains(tag) == true) found.push(en) })
  return found
}
// The closed case on the ground, what a hand can reach, and its name above it
function enfPlaceCase(s, run, cell) {
  enfCaseGone(s, run)
  const level = s.getLevel(ENF_DIM), x = cell[0] + 0.5, y = cell[1], z = cell[2] + 0.5
  run.data.box = [cell[0], cell[1], cell[2]]
  enfShown(level, [x, y + 0.25, z], false, 'dune_enfeil_box')
  const hit = level.createEntity('minecraft:interaction')
  hit.mergeNbt('{width:1.3f,height:0.7f,response:1b}')
  hit.setPosition(x, y, z)
  hit.addTag('dune_enfeil_prop')
  hit.addTag('dune_enfeil_box')
  hit.spawn()
  enfDo(s, `summon text_display ${x} ${y + 1.6} ${z} {Tags:["dune_enfeil_prop","dune_enfeil_box"],billboard:"center",alignment:"center",text:'{"translate":"item.dune.stone_burner","color":"gold"}'}`)
}
function enfCaseGone(s, run) {
  if (!run.data.box) return
  enfTagged(s, 'dune_enfeil_box').forEach(en => en.discard())
  run.data.box = null
}
// Under the tower: the case with its seam lit, until the light takes it
function enfArmed(s, run) {
  const a = enfAt(run.f, 36, 4, 36)
  enfShown(s.getLevel(ENF_DIM), [a[0], a[1] + 0.25, a[2]], true, 'dune_enfeil_armed')
}
// The case in the hands of whoever arms it shows its seam while the count runs
function enfLight(s, run, p, lit) {
  if (!!run.data.lit == lit || !enfHas(p)) return
  run.data.lit = lit
  s.runCommandSilent(`clear ${p.username} dune:stone_burner`)
  s.runCommandSilent(`give ${p.username} dune:stone_burner${lit ? '[minecraft:custom_model_data=1]' : ''} 1`)
}

// ---------- the way ----------
// From a free cell to the bottom of the pit: a list of points, or null. A step up of one block, a drop of three at most.
function enfHaulPath(level, f, from) {
  const goal = enfAt(f, 36, 4, 36), gx = Math.floor(goal[0]), gy = Math.floor(goal[1]), gz = Math.floor(goal[2])
  const seen = {}, open = [], cells = {}
  const free = (x, y, z) => {
    const k = x + ',' + y + ',' + z
    if (cells[k] === undefined) cells[k] = enfZone(f, x, z, 0) && duelFree(level, x + 0.5, y, z + 0.5) === true
    return cells[k]
  }
  const push = n => {                       // a heap, the cheapest first
    let i = open.length
    open.push(n)
    while (i > 0) {
      let up = (i - 1) >> 1
      if (open[up].f <= n.f) break
      open[i] = open[up]
      i = up
    }
    open[i] = n
  }
  const pop = () => {
    const top = open[0], n = open.pop()
    if (!open.length) return top
    let i = 0
    while (2 * i + 1 < open.length) {
      let c = 2 * i + 1
      if (c + 1 < open.length && open[c + 1].f < open[c].f) c++
      if (open[c].f >= n.f) break
      open[i] = open[c]
      i = c
    }
    open[i] = n
    return top
  }
  const far = (x, z) => Math.hypot(x - gx, z - gz)
  push({ x: from[0], y: from[1], z: from[2], g: 0, f: far(from[0], from[2]), was: null })
  seen[from[0] + ',' + from[1] + ',' + from[2]] = 0
  for (let done = 0; open.length && done < ENF_HAUL.look; done++) {
    let n = pop()
    if (Math.abs(n.x - gx) <= 1 && Math.abs(n.z - gz) <= 1 && n.y <= gy) {
      let way = []
      for (let q = n; q; q = q.was) way.unshift([q.x + 0.5, q.y, q.z + 0.5])
      return way
    }
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      if (!dx && !dz) continue
      let x = n.x + dx, z = n.z + dz, y = null
      if (dx && dz) { if (free(x, n.y, z) && free(x, n.y, n.z) && free(n.x, n.y, z)) y = n.y }   // no cutting of corners
      else {
        let steps = [0, 1, -1, -2, -3]
        for (let i = 0; i < steps.length && y === null; i++) if (free(x, n.y + steps[i], z)) y = n.y + steps[i]
      }
      if (y === null) continue
      let k = x + ',' + y + ',' + z, g = n.g + (dx && dz ? 1.414 : 1) + Math.abs(y - n.y) * 0.5
      if (seen[k] !== undefined && seen[k] <= g) continue
      seen[k] = g
      push({ x: x, y: y, z: z, g: g, f: g + far(x, z), was: n })
    }
  }
  return null
}
// The free cell where somebody stands, or null
function enfHaulCell(level, x, y, z) {
  const cx = Math.floor(x), cz = Math.floor(z), tries = [0, 1, -1]
  for (let i = 0; i < 3; i++) {
    let cy = Math.floor(y + 0.2) + tries[i]
    if (duelFree(level, cx + 0.5, cy, cz + 0.5) === true) return [cx, cy, cz]
  }
  return null
}
// The point d blocks along the way, and the direction walked there
function enfHaulAt(haul, d) {
  const way = haul.path
  let i = 1
  while (i < way.length - 1 && haul.run[i] < d) i++
  const a = way[i - 1], b = way[i], len = haul.run[i] - haul.run[i - 1]
  const k = len > 0 ? Math.max(0, Math.min(1, (d - haul.run[i - 1]) / len)) : 0
  return { x: a[0] + (b[0] - a[0]) * k, y: k < 0.5 ? a[1] : b[1], z: a[2] + (b[2] - a[2]) * k, turn: Math.atan2(a[0] - b[0], b[2] - a[2]) * 180 / Math.PI }
}

// ---------- the carriers ----------
function enfCarrier(s, at) {
  const mark = 'enf_' + Math.random().toString(36).slice(2, 10)
  enfDo(s, `summon dune_creatures:fremen_warrior ${at.x} ${at.y} ${at.z} {Tags:["dune_enfeil_prop","dune_enfeil_carrier","${mark}"],DuneSide:"ours",DuneGroup:"enfeil",` +
    'PersistenceRequired:1b,NoAI:1b,HandDropChances:[0.0f,0.0f],ArmorDropChances:[0.0f,0.0f,0.0f,0.0f],DeathLootTable:"minecraft:empty"}')
  return enfTagged(s, mark)[0] || null
}
function enfHaulUp(en) { return !!en && en.isAlive() === true && en.isRemoved() !== true }
function enfCarriers(run) { return run.haul ? [run.haul.a, run.haul.b].filter(en => enfHaulUp(en)) : [] }
function enfHaulStand(en, at, yaw) {
  en.teleportTo(at.x, at.y, at.z)
  yawTo(en, yaw)
  en.setYHeadRot(yaw)
  en.setBodyYaw(yaw)
}
// Where the three of them are, `d` being the middle of the case along the way
function enfHaulPose(haul, turned) {
  const half = ENF_HAUL.gap / 2, mid = enfHaulAt(haul, haul.d), yaw = turned ? mid.turn + 180 : mid.turn
  if (enfHaulUp(haul.a)) enfHaulStand(haul.a, enfHaulAt(haul, haul.d + half), yaw)
  if (enfHaulUp(haul.b)) enfHaulStand(haul.b, enfHaulAt(haul, haul.d - half), yaw)
  if (!haul.case) return
  // between two, at the hips; one alone drags it by one end
  const both = enfHaulUp(haul.a) && enfHaulUp(haul.b)
  haul.case.teleportTo(mid.x, mid.y + (both ? 0.85 : 0.5), mid.z)
  yawTo(haul.case, mid.turn + 90)          // the long side of the model lies along its x axis
}
function enfHaulGone(s, run) {
  run.offer = null
  if (!run.haul) return
  run.haul = null
  enfTagged(s, 'dune_enfeil_haul').forEach(en => en.discard())
  enfTagged(s, 'dune_enfeil_carrier').forEach(en => en.discard())
}
// Hands the case over, from its place on the ground or from a player's hands. False: it stays where it is.
function enfHaulStart(s, run, p) {
  if (run.step != 5 || run.haul) return false
  const level = s.getLevel(ENF_DIM)
  const from = run.data.box || (enfHas(p) ? enfHaulCell(level, p.x, p.y, p.z) : null)
  const path = from && enfHaulPath(level, run.f, from)
  if (!path || path.length < 2) { p.tell(TR('enfeil.haul.nopath').color('red')); return false }
  const lengths = [0]
  for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][2] - path[i - 1][2]))
  const long = lengths[lengths.length - 1]
  const haul = { path: path, run: lengths, long: long, d: Math.min(long, ENF_HAUL.gap / 2), phase: 'go', arm: 0, why: '', t: 0 }
  haul.a = enfCarrier(s, enfHaulAt(haul, haul.d + ENF_HAUL.gap / 2))
  haul.b = enfCarrier(s, enfHaulAt(haul, haul.d - ENF_HAUL.gap / 2))
  if (!haul.a || !haul.b) {
    enfTagged(s, 'dune_enfeil_carrier').forEach(en => en.discard())
    console.warn('Enfeil: no carrier at ' + from.join(' '))
    return false
  }
  run.haul = haul
  run.offer = null
  run.data.lost = 0
  enfCaseGone(s, run)
  enfFighters(s, run).forEach(q => enfDrop(s, run, q))
  haul.case = enfShown(level, [path[0][0], path[0][1] + 0.85, path[0][2]], false, 'dune_enfeil_haul')
  enfHaulPose(haul, false)
  enfSay(s, run, TR('enfeil.haul.go', p.username).color('gold'))
  return true
}
function enfHaulSay(s, run, text, color) { enfFighters(s, run).forEach(q => q.setStatusMessage(text.color(color))) }
// One tick of the carriers: called while the battle goes on, whatever the step
function enfHaulTick(s, run) {
  const haul = run.haul
  if (!haul) return
  const up = enfCarriers(run)
  if (haul.phase == 'back') {               // the case is left under the tower, they go back the way they came
    if (++haul.t > ENF_HAUL.back || !up.length || haul.d <= ENF_HAUL.gap / 2) { enfHaulGone(s, run); return }
    haul.d = Math.max(ENF_HAUL.gap / 2, haul.d - ENF_HAUL.fast)
    enfHaulPose(haul, true)
    return
  }
  const mid = enfHaulAt(haul, haul.d)
  if (!up.length) {
    let cell = enfHaulCell(s.getLevel(ENF_DIM), mid.x, mid.y, mid.z) || [Math.floor(mid.x), Math.floor(mid.y), Math.floor(mid.z)]
    enfHaulGone(s, run)
    enfPlaceCase(s, run, cell)
    enfSay(s, run, TR('enfeil.haul.dropped').color('red'))
    return
  }
  if (up.length == 1 && !haul.one) { haul.one = true; enfSay(s, run, TR('enfeil.haul.one').color('red')); enfHaulPose(haul, false) }
  if (run.t % 5 == 0 || !haul.seen) {
    haul.seen = true
    let near = enfFighters(s, run).some(q => Math.hypot(q.x - mid.x, q.y - mid.y, q.z - mid.z) <= ENF_HAUL.near)
    let foe = Object.keys(run.troops).some(id => {
      let en = run.troops[id].ent
      return !(run.blind && run.blind[id]) && en.isAlive() === true && up.some(c => Math.hypot(en.x - c.x, en.y - c.y, en.z - c.z) <= ENF_HAUL.contact)
    })
    haul.why = !near ? 'alone' : foe ? 'contact' : ''
  }
  if (haul.why) {
    if (run.t % 40 == 0) enfHaulSay(s, run, TR('enfeil.haul.' + haul.why), 'yellow')
    return
  }
  if (haul.phase == 'go') {
    let end = Math.max(0, haul.long - ENF_HAUL.gap / 2)
    haul.d = Math.min(end, haul.d + (up.length == 2 ? ENF_HAUL.fast : ENF_HAUL.slow))
    enfHaulPose(haul, false)
    if (haul.d >= end) { haul.phase = 'arm'; haul.case.mergeNbt(enfCaseItem(true)) }
    return
  }
  haul.arm++
  if (haul.arm % 20 == 0) {
    enfHaulSay(s, run, TR('enfeil.arm', Math.max(0, (ENF_HAUL.arm - haul.arm) / 20)), 'red')
    soundAt(s.getLevel(ENF_DIM), mid.x, mid.y, mid.z, 'minecraft:block.beacon.power_select', 'block', 3, 0.6 + haul.arm / 200)
  }
  if (haul.arm < ENF_HAUL.arm) return
  enfSet(s, run.f, 36, 4, 36, 'minecraft:sea_lantern')
  enfTagged(s, 'dune_enfeil_haul').forEach(en => en.discard())
  haul.case = null
  haul.phase = 'back'
  haul.t = 0
  enfStep(s, run, 6)
  enfArmed(s, run)
}

// ---------- giving the order ----------
function enfHaulOrder(s, p) {             // the button shown to whoever took the case, once
  const run = enfRun
  if (!run || run.step != 5 || !run.members[dvId(p)] || p.isSpectator() || run.offer != dvId(p) || !enfHas(p)) return
  enfHaulStart(s, run, p)
}
// The hand on the case: standing, take it; crouching, give it to the Fremen
function enfCaseClick(s, run, p) {
  if (!run.data.box) return
  if (p.isCrouching()) { enfHaulStart(s, run, p); return }
  enfCaseGone(s, run)
  p.give('dune:stone_burner')
  run.offer = dvId(p)
  enfSay(s, run, TR('enfeil.case.take', p.username).color('gold'))
  dvTellraw(s, p, [dvButton('enfeil.case.give', 'green', '/dune_enfeil carry')])
}
ItemEvents.entityInteracted(e => {
  const run = enfRun, p = e.player, s = e.server
  if (!run || !p || !s || e.target.getTags().contains('dune_enfeil_box') != true || String(e.level.dimension) != ENF_DIM) return
  if (run.members[dvId(p)] && !p.isSpectator() && String(e.hand) == 'MAIN_HAND') enfCaseClick(s, run, p)
  e.cancel()
})

// Saved with their chunk by a server that stopped in the middle of a battle: what comes back with no battle is not let in
EntityEvents.spawned(e => {
  if (!enfRun && e.entity.getTags().contains('dune_enfeil_prop') == true) e.cancel()
})
