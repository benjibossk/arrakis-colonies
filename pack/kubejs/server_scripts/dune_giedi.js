// Giedi Prime made again in the game (docs/MORE_CONTENT.md, addition 7): /dune_giedi. Rules in dune_giedi_engine.js
// (which loads after this file: nothing of it is read while this one loads). Saved in persistentData 'dune_giedi'.
// Nothing is ever replaced: every block goes in the air above the ground, is noted, and is taken back by reset.
// Only the district under way and the finished ones near a player are looked at, once a second.
// Opened by the register of the lots (dune_lots_engine.js): era 2, once the player can travel.

const GDI_SESSION = 'gdi' + Math.floor(Math.random() * 1e9)
const GDI_DIM = 'dune:giedi_prime'
const GDI_FREE = ['minecraft:air', 'minecraft:cave_air', 'minecraft:short_grass', 'minecraft:dead_bush', 'minecraft:fern']
// the plains of Giedi Prime are grey and black concrete powder (tools/gen_planets.py)
const GDI_NATURAL = /(sand|stone|dirt|grass_block|gravel|netherrack|basalt|blackstone|deepslate|terracotta|tuff|andesite|diorite|granite|calcite|mud|clay|ash|regolith|rock|soil|snow|ice|concrete_powder)$/
// what the plains are strewn with (dead trees, slag, pipes, pylons: SCENERY of tools/gen_planets.py): a few are no building
const GDI_STREWN = /:(acacia_log|coal_block|black_concrete|deepslate_bricks|polished_blackstone(_bricks|_slab|_wall)?|polished_deepslate|magma_block|redstone_block|hay_block|chain|campfire)$/
// ground that was there before: not counted as the walls of a shelter
const GDI_EARTH = /(:|_)(sand|stone|dirt|grass_block|gravel|deepslate)$/
const GDI_SOIL = ['minecraft:dirt', 'minecraft:grass_block', 'minecraft:coarse_dirt', 'minecraft:rooted_dirt']
const gdiMem = { keys: null, live: null, warned: 0 }

// ---------- the save ----------
function gdiLoad(s) {
  let raw = longLoad(s.persistentData, 'dune_giedi')
  let st = raw ? JSON.parse(raw) : { open: false, active: '', d: {}, paid: {}, trash: [], num: 0 }
  return st
}
function gdiSave(s, st) {
  longSave(s.persistentData, 'dune_giedi', JSON.stringify(st))
  gdiMem.keys = null
  gdiMem.live = null
}
const gdiKey = (x, y, z) => x + ',' + y + ',' + z
// which of our blocks stands where: key -> { d: district, what, i }
function gdiKeys(s) {
  if (gdiMem.keys) return gdiMem.keys
  let st = gdiLoad(s), keys = {}
  Object.keys(st.d).forEach(id => st.d[id].marks.forEach(m => { keys[gdiKey(m[0], m[1], m[2])] = { d: id, what: m[4], i: m[5] } }))
  gdiMem.keys = keys
  return keys
}
const gdiDay = s => Math.floor(Number(s.overworld().dayTime()) / 24000)
const gdiEra = s => eraLoad(s).era
const gdiName = key => TR('gdi.d.' + key)
const gdiColor = i => TR('gdi.color.' + i)
const gdiNo = (p, key) => { p.tell(TR('gdi.no.' + key).color('red')); return false }

// ---------- blocks ----------
const gdiAt = (D, x, z) => ({ dim: D.dim, x: D.x + x, z: D.z + z })
function gdiBase(s, D, x, z) {
  let key = x + ',' + z
  if (D.base[key] === undefined) D.base[key] = opsHigh(s, gdiAt(D, x, z), D.x + x, D.z + z)
  return D.base[key]
}
// what a player must reach: never on top of a dead tree or of a pylon
const GDI_REACHED = ['post', 'papers', 'workers', 'control', 'scrap']
// the column where such a block goes: its own, or the nearest one on natural ground when scenery stands there
function gdiSpot(s, D, x, z) {
  let key = x + ',' + z, under = (a, b) => opsBlockId(s, D.dim, D.x + a, gdiBase(s, D, a, b) - 1, D.z + b)
  if (!D.moved) D.moved = {}
  if (D.moved[key]) return D.moved[key]
  if (!GDI_STREWN.test(under(x, z))) return [x, z]
  // not where another of them stands or will stand
  let L = gdiLayout(D.key), taken = L.posts.concat(L.controls, L.scrap, [L.papers, L.workers]).map(a => a[0] + ',' + a[1])
  Object.keys(D.moved).forEach(k => taken.push(D.moved[k][0] + ',' + D.moved[k][1]))
  for (let r = 1; r <= 4; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
    if (Math.max(Math.abs(i), Math.abs(j)) != r || taken.indexOf((x + i) + ',' + (z + j)) >= 0 || !opsLoaded(s, { dim: D.dim, x: D.x + x + i, z: D.z + z + j })) continue
    if (GDI_NATURAL.test(under(x + i, z + j)) && Math.abs(gdiBase(s, D, x + i, z + j) - gdiBase(s, D, x, z)) <= 12) return D.moved[key] = [x + i, z + j]
  }
  return [x, z]
}
const gdiAtSpot = (D, a) => (D.moved && D.moved[a[0] + ',' + a[1]]) || a
// queues one block at dy above the ground of its column
const gdiPlan = (D, what, i, x, dy, z, block, slow) => (slow ? D.slow : D.todo).push([x, dy, z, block, what, i])
// puts up to "most" queued blocks; those whose ground is not loaded wait
function gdiBuild(s, D, list, most) {
  let left = most, wait = []
  while (list.length && left > 0) {
    let t = list.shift()
    let ax = D.x + t[0], az = D.z + t[2]
    if (!opsLoaded(s, { dim: D.dim, x: ax, z: az })) { wait.push(t); continue }
    let at = GDI_REACHED.indexOf(t[4]) < 0 ? [t[0], t[2]] : gdiSpot(s, D, t[0], t[2])
    let y = gdiBase(s, D, at[0], at[1]) + t[1]
    ax = D.x + at[0]
    az = D.z + at[1]
    left--
    if (GDI_FREE.indexOf(opsBlockId(s, D.dim, ax, y, az)) < 0) continue
    opsCmd(s, D.dim, `setblock ${ax} ${y} ${az} ${t[3]}`)
    let id = t[3].split('[')[0]
    if (opsBlockId(s, D.dim, ax, y, az) == id) D.marks.push([ax, y, az, id, t[4], t[5]])
  }
  wait.forEach(t => list.push(t))
  return left < most
}
// takes the marks that match off the list; their blocks are removed bit by bit if still ours
function gdiRemove(st, D, test) {
  let keep = []
  D.marks.forEach(m => { if (test(m)) st.trash.push([D.dim, m[0], m[1], m[2], m[3]]); else keep.push(m) })
  D.marks = keep
  D.todo = D.todo.filter(t => !test([0, 0, 0, '', t[4], t[5]]))
}
function gdiClean(s, st) {
  let left = GDI.build, wait = [], near = {}
  st.trash.sort((a, b) => b[2] - a[2])
  while (st.trash.length && left > 0) {
    let m = st.trash.shift()
    // blocks far from everybody wait, however many: they must not hold back the ones a player can see
    let chunk = m[0] + ' ' + (m[1] >> 4) + ' ' + (m[3] >> 4)
    if (near[chunk] === undefined) near[chunk] = !!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })
    if (!near[chunk]) { wait.push(m); continue }
    left--
    // "destroy" drops what a barrel holds: nothing a player put in it is lost
    if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air${m[4] == 'minecraft:barrel' ? ' destroy' : ''}`)
  }
  st.trash = st.trash.concat(wait)
  return GDI.build - left
}

// ---------- what is built at each step ----------
function gdiPlanSurvey(D) {
  let L = gdiLayout(D.key)
  L.posts.forEach((a, i) => {
    gdiPlan(D, 'post', i, a[0], 0, a[1], 'minecraft:polished_blackstone_wall')
    gdiPlan(D, 'post', i, a[0], 1, a[1], 'minecraft:polished_blackstone_wall')
    if (i & 4) gdiPlan(D, 'post', i, a[0], 2, a[1], 'minecraft:lantern')
  })
  gdiPlan(D, 'papers', 0, L.papers[0], 0, L.papers[1], 'minecraft:lectern')
  gdiPlan(D, 'workers', 0, L.workers[0], 0, L.workers[1], 'minecraft:campfire')
}
function gdiPlanMachine(D) {
  let L = gdiLayout(D.key)
  L.controls.forEach((a, k) => gdiPlan(D, 'control', k, a[0], 0, a[1], 'minecraft:' + GDI_COLORS[k] + '_concrete'))
  L.scrap.forEach((a, i) => gdiPlan(D, 'scrap', i, a[0], 0, a[1], 'minecraft:exposed_cut_copper'))
}
function gdiPlanPlant(D) {
  let L = gdiLayout(D.key)
  L.cells.forEach((a, i) => gdiPlan(D, 'oil', i, a[0], 0, a[1], 'minecraft:black_concrete'))
  L.patches.slice(0, gdiTreesAsked(D)).forEach((a, i) => {
    gdiPlan(D, 'bed', i, a.x, 0, a.z, 'minecraft:dirt')
    gdiPlan(D, 'ground', a.g, a.x - 1, 0, a.z, GDI_GROUND_BLOCK[GDI_GROUNDS[a.g]])
  })
  L.basins.forEach((a, i) => {
    ;[[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(d => gdiPlan(D, 'basin', i, a[0] + d[0], 0, a[1] + d[1], 'minecraft:stone_bricks'))
  })
}
const gdiTreesAsked = D => D.choice == 'heart' ? Math.ceil(GDI_DISTRICTS[D.key].trees / 2) : GDI_DISTRICTS[D.key].trees
function gdiPlanSettle(D) {
  let L = gdiLayout(D.key)
  D.groups.forEach((g, i) => gdiPlan(D, 'barrel', i, L.plots[i][0], 0, L.plots[i][1], 'minecraft:barrel'))
}
function gdiPlanDone(D) {
  let L = gdiLayout(D.key)
  L.rail.forEach((a, i) => gdiPlan(D, 'rail', i, a[0], 0, a[1], 'minecraft:rail[shape=east_west]'))
}
// stage 1: grass and saplings of the forest, 2: young trees, 3: the grown forest. The kept heart stops at the grass
function gdiPlanGrowth(D) {
  gdiForest(D.key, D.seed).forEach((t, i) => {
    if (D.cut && gdiCut(D.key, i)) return
    let x = t[0], z = t[1], h = D.stage == 2 ? 2 : t[2]
    if (D.stage == 1) { gdiPlan(D, 'grass', i, x, 0, z, 'minecraft:moss_carpet', true); return }
    gdiPlan(D, 'tree', i, x, 0, z, 'minecraft:oak_log', true)
    for (let y = 1; y < h; y++) gdiPlan(D, 'tree', i, x, y, z, 'minecraft:oak_log', true)
    let r = D.stage == 2 ? 1 : 2
    for (let dy = -1; dy <= 1; dy++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      if (Math.abs(a) + Math.abs(b) + Math.abs(dy) > r + 1 || (a == 0 && b == 0 && dy < 1)) continue
      gdiPlan(D, 'tree', i, x + a, h + dy, z + b, 'minecraft:oak_leaves[persistent=true]', true)
    }
  })
}

// ---------- marking a district ----------
// natural ground, fairly level, outside claims and colonies, far from the other districts; null: fine
function gdiRefuse(s, st, key, dim, x, z) {
  if (Object.keys(st.d).some(k => k != key && st.d[k].dim == dim && Math.hypot(st.d[k].x - x, st.d[k].z - z) < GDI.apart)) return 'close'
  let towns = crsTowns(s, dim), ground = [], strewn = 0, level = s.getLevel(dim)
  for (let i = -28; i <= 28; i += 14) for (let j = -28; j <= 28; j += 14) {
    let ax = x + i, az = z + j
    if (!opsLoaded(s, { dim: dim, x: ax, z: az })) return 'unloaded'
    if (!crsFree(s, dim, ax, az, towns)) return 'claimed'
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, ax, az))
    let id = opsBlockId(s, dim, ax, y - 1, az)
    if (GDI_NATURAL.test(id)) ground.push(y)
    else if (!GDI_STREWN.test(id) || ++strewn > 3) return 'built'
  }
  // every block follows the ground of its own column: two hollows and two rocks out of the 25 points do not matter
  ground.sort((a, b) => a - b)
  return ground[ground.length - 3] - ground[2] > 7 ? 'uneven' : null
}
function gdiSurveyNew(s, D) {
  D.seed = D.seed + 7
  D.survey = gdiSurvey(GDI_DISTRICTS[D.key].rule, D.seed)
  D.found = [-1, -1, -1]
}
function gdiMark(s, p, key, test) {
  if (!GDI_DISTRICTS[key]) return false
  let st = gdiLoad(s)
  if (!st.open && !test) return gdiNo(p, 'closed')
  if (st.d[key]) {
    st.active = key
    gdiSave(s, st)
    gdiCard(s, p)
    return true
  }
  if (!test && gdiEra(s) < 2) return gdiNo(p, 'era')
  let dim = String(p.level.dimension)
  if (!test && dim != GDI_DIM) return gdiNo(p, 'world')
  let x = Math.floor(p.x), z = Math.floor(p.z), why = gdiRefuse(s, st, key, dim, x, z)
  if (why) return gdiNo(p, why)
  st.num++
  let D = { key: key, dim: dim, x: x, z: z, step: 'survey', marks: [], todo: [], slow: [], base: {}, seed: Math.floor(Math.random() * 1e6), test: !!test,
    variant: eraWon(s, 'harkonnen'), side: '', choice: '', groups: [], name: '', stage: 0, day: 0, cut: false, players: [] }
  gdiSurveyNew(s, D)
  gdiPlanSurvey(D)
  // the height of the two plots is read now, before anybody roofs them over
  gdiLayout(key).plots.forEach(c => gdiBase(s, D, c[0] + 4, c[1] + 4))
  st.d[key] = D
  st.active = key
  gdiSave(s, st)
  s.tell(TR('gdi.marked', gdiName(key)).color('gold'))
  gdiCard(s, p)
  return true
}

// ---------- the steps ----------
function gdiJoin(D, p) {
  let id = String(p.uuid)
  if (D.players.indexOf(id) < 0 && D.players.length < 16) D.players.push(id)
}
const gdiPresent = (s, D) => joueurs(s).filter(q => String(q.level.dimension) == D.dim && Math.hypot(q.x - D.x, q.z - D.z) <= GDI.near)
function gdiStep(s, st, D, step) {
  D.step = step
  if (step == 'hold') D.hold = { cut: [false, false, false], spawned: {}, right: null, n: 0, session: GDI_SESSION }
  else if (step == 'apart') {
    D.machine = gdiMachine(GDI_DISTRICTS[D.key].machine, D.seed + 101)
    D.scrap = GDI_DISTRICTS[D.key].scrap
    gdiPlanMachine(D)
  } else if (step == 'plant') {
    D.planting = gdiPlanting(D.seed + 211)
    gdiPlanPlant(D)
  } else if (step == 'settle') gdiPlanSettle(D)
  else if (step == 'done') gdiFinish(s, st, D)
}
function gdiFinish(s, st, D) {
  D.stage = 1
  D.day = gdiDay(s)
  gdiPlanDone(D)
  if (D.choice == 'apart') gdiPlanGrowth(D)
  s.tell(TR('gdi.done', gdiName(D.key)).color('gold'))
  if (D.test) return
  eraDeed(s, 'giedi')
  joueurs(s).filter(q => D.players.indexOf(String(q.uuid)) >= 0).forEach(q => {
    let key = String(q.uuid) + ' ' + D.key
    if (st.paid[key]) return
    st.paid[key] = 1
    routesPay(q, GDI.pay, 'giedi')
    q.tell(TR('gdi.paid', String(GDI.pay)).color('gold'))
  })
}

// step 1: the player stands by a post and says what it is
function gdiNearPost(D, p) {
  let L = gdiLayout(D.key), best = -1
  L.posts.forEach((c, i) => { let a = gdiAtSpot(D, c); if (Math.hypot(p.x - (D.x + a[0] + 0.5), p.z - (D.z + a[1] + 0.5)) < 3.5) best = i })
  return best
}
function gdiPostText(i) {
  return TR('gdi.post', TR(i & 1 ? 'gdi.north' : 'gdi.south'), TR(i & 2 ? 'gdi.east' : 'gdi.west'), TR(i & 4 ? 'gdi.lit' : 'gdi.dark'))
}
function gdiAnswer(s, p, target) {
  let st = gdiLoad(s), D = st.d[st.active], t = GDI_TARGETS.indexOf(target)
  if (!D || D.step != 'survey' || t < 0 || String(p.level.dimension) != D.dim) return gdiNo(p, 'now')
  let post = gdiNearPost(D, p)
  if (post < 0) return gdiNo(p, 'post')
  gdiJoin(D, p)
  if (D.survey.answer[t] != post) {
    // a wrong name: the sources are questioned again, so that trying the eight posts teaches nothing
    gdiSurveyNew(s, D)
    p.tell(TR('gdi.wrong').color('red'))
    gdiSave(s, st)
    return false
  }
  D.found[t] = post
  p.tell(TR('gdi.found', TR('gdi.t.' + target)).color('green'))
  if (D.found.every(v => v >= 0)) {
    gdiStep(s, st, D, 'hold')
    p.tell(TR('gdi.hint.' + D.key).color('yellow'))
    if (D.variant) { p.tell(TR('gdi.var.hold').color('yellow')); gdiButtons(s, p, st, D) }
  }
  gdiSave(s, st)
  return true
}

// step 2
function gdiSide(s, p, side) {
  let st = gdiLoad(s), D = st.d[st.active]
  if (!D || D.step != 'hold' || !D.variant || D.side || (side != 'owners' && side != 'slaves')) return gdiNo(p, 'now')
  D.side = side
  gdiSave(s, st)
  s.tell(TR('gdi.side.' + side).color('gold'))
  return true
}
const gdiTroop = (D, kind) => D.variant && D.side == 'owners' ? (kind == 'harkonnen_rifleman' ? 'brigand_rifleman' : 'brigand') : kind
function gdiGuardsAlive(s, D, t) { return opsSoldiers(s, D.dim, 'gdi_t' + D.key + t).filter(en => en.getTags().contains(GDI_SESSION)) }
function gdiSummon(s, D, t, kind, x, z, hp) {
  let y = opsHigh(s, { dim: D.dim, x: x, z: z }, x, z)
  let tags = ['gdi', GDI_SESSION, 'gdi_t' + D.key + t].map(v => '"' + v + '"').join(',')
  let more = hp ? `,Health:${hp}f,attributes:[${attribut('minecraft:generic.max_health', hp)}]` : ''
  opsCmd(s, D.dim, `summon dune_creatures:${kind} ${x} ${y} ${z} {Tags:[${tags}],DuneSide:"foe",DuneOrder:"hold",DunePost:[I;${x},${y},${z}],PersistenceRequired:1b${more}}`)
}
function gdiHold(s, st, D, here) {
  let h = D.hold, L = gdiLayout(D.key), changed = false
  if (h.session != GDI_SESSION) {
    opsSoldiers(s, D.dim, 'gdi').filter(en => !en.getTags().contains(GDI_SESSION)).forEach(en => en.discard())
    h.spawned = {}; h.session = GDI_SESSION; changed = true
  }
  if (D.variant && !D.side) return changed
  if (!h.n) { h.n = Math.max(1, here.length); changed = true }
  GDI_TARGETS.forEach((name, t) => {
    if (h.cut[t] || h.spawned[t]) return
    let post = gdiAtSpot(D, L.posts[D.survey.answer[t]]), x = D.x + post[0], z = D.z + post[1]
    if (!here.some(q => Math.hypot(q.x - x, q.z - z) < 24 && !q.isSpectator()) || !opsLoaded(s, { dim: D.dim, x: x, z: z })) return
    let troops = gdiGuards(D.key, h.n, h.right).map(k => gdiTroop(D, k))
    let captain = GDI_DISTRICTS[D.key].captain && h.right === false
    let room = opsRoom(s, D.dim, troops.length + (captain ? 1 : 0))
    if (room < 2) return
    troops = troops.slice(0, captain ? room - 1 : room)
    troops.forEach((kind, i) => gdiSummon(s, D, t, kind, x + (i % 5) - 2, z + 2 + Math.floor(i / 5), 0))
    if (captain) gdiSummon(s, D, t, D.side == 'owners' ? 'brigand' : 'harkonnen_overseer', x, z - 2, gdiCaptain(h.n))
    h.spawned[t] = true
    changed = true
  })
  return changed
}
function gdiCutPost(s, st, D, p, t) {
  let h = D.hold
  if (D.variant && !D.side) return gdiNo(p, 'side')
  if (h.cut[t]) return false
  if (!h.spawned[t] || h.session != GDI_SESSION || gdiGuardsAlive(s, D, t).length) return gdiNo(p, 'guarded')
  gdiJoin(D, p)
  h.cut[t] = true
  s.tell(TR('gdi.cut', TR('gdi.t.' + GDI_TARGETS[t])).color('green'))
  if (h.right === null) {
    h.right = GDI_TARGETS[t] == GDI_DISTRICTS[D.key].first
    p.tell(TR(h.right ? 'gdi.right' : 'gdi.notright').color(h.right ? 'green' : 'red'))
    // those not yet called come as the first cut decides
    GDI_TARGETS.forEach((name, i) => { if (!h.cut[i] && h.spawned[i] && h.right) gdiGuardsAlive(s, D, i).filter((en, k) => k % 2).forEach(en => en.discard()) })
  }
  if (h.cut.every(c => c)) gdiStep(s, st, D, 'apart')
  return true
}

// step 3
function gdiState(s, D, p) {
  let m = D.machine
  if (m.kind == 'boiler') p.tell(TR('gdi.m.boiler', String(m.s[0]), String(m.s[1]), String(m.s[2])).color('aqua'))
  else if (m.kind == 'locks') [0, 1, 2].forEach(r => p.tell(TR('gdi.m.locks', m.s.slice(r * 3, r * 3 + 3).map(v => v ? '[X]' : '[ ]').join(' ')).color('aqua')))
  else if (m.kind == 'tanks') p.tell(TR('gdi.m.tanks', m.s.map((v, i) => v + '/' + m.cap[i]).join('  '), m.goal.join(' / ')).color('aqua'))
  else if (m.kind == 'shunt') p.tell(TR('gdi.m.shunt', m.s.line.join(' ') || '-', m.s.a.join(' ') || '-', m.s.b.join(' ') || '-', String(m.s.out)).color('aqua'))
  else p.tell(TR('gdi.m.order', String(m.s), String(m.order.length)).color('aqua'))
}
// what a control does, told when it is read
function gdiControlText(D, k) {
  let kind = D.machine.kind
  if (kind == 'boiler') return TR('gdi.c.boiler', gdiColor(k), GDI_VALVES[k].map(v => (v > 0 ? '+' : '') + v).join(' / '))
  if (kind == 'locks') return TR('gdi.c.locks', gdiColor(k), String(Math.floor(k / 3) + 1), String(k % 3 + 1))
  if (kind == 'tanks') return TR('gdi.c.tanks', gdiColor(k), String(GDI_POURS[k][0] + 1), String(GDI_POURS[k][1] + 1))
  if (kind == 'shunt') return TR('gdi.c.shunt', gdiColor(k), TR('gdi.track.' + GDI_MOVES[k][0]), TR('gdi.track.' + GDI_MOVES[k][1]))
  return TR('gdi.c.order', gdiColor(k))
}
function gdiPull(s, st, D, p, k) {
  if (D.step != 'apart') return false
  if (D.machine.done) return gdiNo(p, 'still')
  gdiJoin(D, p)
  let t = gdiTurn(D.machine, k)
  p.tell(gdiControlText(D, k).color('gray'))
  if (t.none) return false
  if (t.fault) {
    // the wrong valve floods or burns: a patch of the ground near the machine, and the machine starts again
    let burn = D.machine.kind == 'boiler' || D.machine.kind == 'order', n = D.marks.filter(m => m[4] == 'harm').length
    for (let i = 0; i < 3 && n + i < 12; i++) gdiPlan(D, 'harm', n + i, -4 + (n + i) % 6 * 2, 0, -12 - Math.floor((n + i) / 6) * 2, burn ? 'minecraft:magma_block' : 'minecraft:mud')
    D.seed += 13
    D.machine = gdiMachine(D.machine.kind, D.seed + 101)
    s.tell(TR(burn ? 'gdi.burns' : 'gdi.floods', gdiName(D.key)).color('red'))
  } else {
    D.machine = t.m
    if (t.done) {
      D.machine.done = true
      s.tell(TR('gdi.stopped', String(D.scrap)).color('green'))
    }
  }
  gdiState(s, D, p)
  return true
}
function gdiScrapGone(s, st, D, i) {
  if (D.step != 'apart' || !D.machine.done) return false
  D.marks = D.marks.filter(m => !(m[4] == 'scrap' && m[5] == i))
  D.scrap--
  if (D.scrap <= 0) s.tell(TR('gdi.choose').color('yellow'))
  return true
}
function gdiChoose(s, p, choice) {
  let st = gdiLoad(s), D = st.d[st.active]
  if (!D || D.step != 'apart' || !D.machine.done || D.scrap > 0 || (choice != 'apart' && choice != 'heart')) return gdiNo(p, 'now')
  gdiJoin(D, p)
  D.choice = choice
  gdiRemove(st, D, m => m[4] == 'control')
  if (choice == 'heart') { let L = gdiLayout(D.key); gdiPlan(D, 'heart', 0, L.heart[0], 0, L.heart[1], 'minecraft:blast_furnace') }
  gdiStep(s, st, D, 'plant')
  s.tell(TR('gdi.chose.' + choice, gdiName(D.key)).color('gold'))
  gdiSave(s, st)
  return true
}
function gdiHeart(s, p, D) {
  if (D.step != 'done' && D.step != 'plant' && D.step != 'settle') return false
  if (D.heartDay === gdiDay(s)) return gdiNo(p, 'heart')
  D.heartDay = gdiDay(s)
  if (!D.test) p.give(Item.of('minecraft:iron_ingot', GDI.heartIron))
  p.tell(TR('gdi.heart', String(GDI.heartIron)).color('gray'))
  return true
}

// step 4: what is left to do, read from the blocks themselves
function gdiPlantLeft(s, D) {
  let left = { oil: 0, trees: 0, water: 0, loaded: true, at: [] }
  let L = gdiLayout(D.key)
  let look = (x, dy, z) => {
    let ax = D.x + x, az = D.z + z
    if (!opsLoaded(s, { dim: D.dim, x: ax, z: az })) { left.loaded = false; return '' }
    return opsBlockId(s, D.dim, ax, gdiBase(s, D, x, z) + dy, az)
  }
  L.cells.forEach(a => { if (GDI_SOIL.indexOf(look(a[0], 0, a[1])) < 0) { left.oil++; left.at.push([a[0], 0, a[1]]) } })
  L.patches.slice(0, gdiTreesAsked(D)).forEach(a => {
    let kind = GDI_SAPLINGS[D.planting.map[a.g]], up = look(a.x, 1, a.z)
    if (up != 'minecraft:' + kind + '_sapling' && up != 'minecraft:' + kind + '_log') { left.trees++; left.at.push([a.x, 1, a.z]) }
  })
  // the height of a basin is read on its rim: the water itself would count as ground. The hole can be lower or higher
  L.basins.forEach(a => {
    let ax = D.x + a[0], az = D.z + a[1], rim = [0, 1, -1, 2, -2, 3, -3]
    if (!opsLoaded(s, { dim: D.dim, x: ax, z: az })) { left.loaded = false; left.water++; return }
    // any of its four sides: a dead tree on one of them reads far too high
    let wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(q => {
      if (!opsLoaded(s, { dim: D.dim, x: ax + q[0], z: az + q[1] })) return false
      let y = gdiBase(s, D, a[0] + q[0], a[1] + q[1])
      return rim.some(h => opsBlockId(s, D.dim, ax, y + h, az) == 'minecraft:water')
    })
    if (!wet) { left.water++; left.at.push([a[0], 1, a[1]]) }
  })
  return left
}
// a few sparks over what is left to do: a hole left without soil looks like the plain around it
function gdiShow(s, D, list) {
  list.slice(0, 16).forEach(a => {
    let ax = D.x + a[0], az = D.z + a[2]
    if (opsLoaded(s, { dim: D.dim, x: ax, z: az })) opsCmd(s, D.dim, `particle minecraft:end_rod ${ax + 0.5} ${gdiBase(s, D, a[0], a[2]) + a[1] + 0.6} ${az + 0.5} 0.1 0.3 0.1 0.01 4`)
  })
}
// the corners and the sides of the plots, until the houses stand
function gdiPlotEdge(D) {
  let L = gdiLayout(D.key), out = []
  D.groups.forEach((g, i) => [[0, 0], [4, 0], [8, 0], [0, 4], [8, 4], [0, 8], [4, 8], [8, 8]].forEach(c => out.push([L.plots[i][0] + c[0], 0, L.plots[i][1] + c[1]])))
  return out
}
// an explosion can take what no player may break: what the step needs is put back
const GDI_KEPT = ['post', 'papers', 'workers', 'control', 'scrap', 'barrel']
function gdiMend(s, D) {
  if (D.step == 'done') return
  D.marks.forEach(m => {
    if (GDI_KEPT.indexOf(m[4]) < 0 || !opsLoaded(s, { dim: D.dim, x: m[0], z: m[2] })) return
    if (GDI_FREE.indexOf(opsBlockId(s, D.dim, m[0], m[1], m[2])) >= 0) opsCmd(s, D.dim, `setblock ${m[0]} ${m[1]} ${m[2]} ${m[3]}`)
  })
}

// step 5
const gdiBox = block => block.entity && block.entity.getContainerSize ? block.entity : null
function gdiGoods(s, D, i, n, take) {
  let m = D.marks.filter(q => q[4] == 'barrel' && q[5] == i)[0]
  if (!m) return false
  let box = gdiBox(s.getLevel(D.dim).getBlock(m[0], m[1], m[2]))
  if (!box) return false
  let needs = gdiNeeds(D.groups[i], n, D.choice)
  let ok = needs.every(need => {
    let have = 0
    for (let k = 0; k < box.getContainerSize(); k++) { let it = box.getItem(k); if (String(it.id) == need[0]) have += it.getCount() }
    return have >= need[1]
  })
  if (ok && take) needs.forEach(need => {
    let want = need[1]
    for (let k = 0; k < box.getContainerSize() && want > 0; k++) {
      if (String(box.getItem(k).id) == need[0]) want -= box.removeItem(k, want).getCount()
    }
    box.setChanged()
  })
  return ok
}
// beds under a roof, a door and walls on the plot of 9 x 9
function gdiShelter(s, D, i) {
  let L = gdiLayout(D.key), corner = L.plots[i], beds = 0, doors = 0, walls = 0
  let cells = {}
  let y0 = gdiBase(s, D, corner[0] + 4, corner[1] + 4) - 1
  for (let a = 0; a < 9; a++) for (let b = 0; b < 9; b++) {
    let ax = D.x + corner[0] + a, az = D.z + corner[1] + b
    if (!opsLoaded(s, { dim: D.dim, x: ax, z: az })) return null
    // a floor dug a little into the ground still counts; walls only above it
    for (let h = -2; h < 8; h++) {
      let id = opsBlockId(s, D.dim, ax, y0 + h, az)
      if (GDI_FREE.indexOf(id) >= 0 || id == 'minecraft:barrel') continue
      cells[a + ',' + h + ',' + b] = id
    }
  }
  Object.keys(cells).forEach(k => {
    let id = cells[k], c = k.split(',').map(Number)
    if (/_bed$/.test(id)) { if ([1, 2, 3, 4].some(u => cells[c[0] + ',' + (c[1] + u) + ',' + c[2]])) beds++ }
    else if (/_door$/.test(id)) doors++
    else if (c[1] > 0 && !GDI_EARTH.test(id)) walls++
  })
  return { beds: Math.floor(beds / 2), doors: Math.floor(doors / 2), walls: walls, ok: Math.floor(beds / 2) >= GDI_GROUPS[D.groups[i]].beds && doors >= 2 && walls >= 40 }
}
function gdiSettle(s, p, groups) {
  let st = gdiLoad(s), D = st.d[st.active]
  if (!D || D.step != 'settle' || D.groups.length) return gdiNo(p, 'now')
  let list = groups.filter((g, i) => GDI_GROUPS[g] && groups.indexOf(g) == i).slice(0, 2)
  if (!list.length) return gdiNo(p, 'group')
  gdiJoin(D, p)
  D.groups = list
  D.n = Math.max(1, gdiPresent(s, D).length)
  gdiPlanSettle(D)
  gdiSave(s, st)
  gdiAsk(p, D)
  return true
}
function gdiAsk(p, D) {
  D.groups.forEach((g, i) => {
    let needs = gdiNeeds(g, D.n || 1, D.choice)
    p.tell(TR('gdi.group.' + g, String(GDI_GROUPS[g].beds)).color('yellow'))
    needs.forEach(n => p.tell(TR('gdi.need', String(n[1]), Text.translate((/wool|lantern/.test(n[0]) ? 'block' : 'item') + '.minecraft.' + n[0].split(':')[1])).color('gray')))
  })
}
function gdiCall(s, p, name) {
  let st = gdiLoad(s), D = st.d[st.active]
  if (!D || D.step != 'done' || D.name || GDI_NAMES.indexOf(name) < 0) return gdiNo(p, 'now')
  if (Object.keys(st.d).some(k => st.d[k].name == name)) return gdiNo(p, 'taken')
  D.name = name
  gdiSave(s, st)
  s.tell(TR('gdi.called', gdiName(D.key), TR('gdi.name.' + name)).color('gold'))
  return true
}

// ---------- reading ----------
function gdiClueText(c) {
  let what = TR('gdi.prop.' + c.p)
  if (c.u !== undefined) return TR(c.v ? 'gdi.clue.same' : 'gdi.clue.diff', TR('gdi.t.' + GDI_TARGETS[c.t]), TR('gdi.t.' + GDI_TARGETS[c.u]), what)
  let value = c.p == 0 ? (c.v ? 'gdi.north' : 'gdi.south') : c.p == 1 ? (c.v ? 'gdi.east' : 'gdi.west') : (c.v ? 'gdi.lit' : 'gdi.dark')
  return TR('gdi.clue.is', TR('gdi.t.' + GDI_TARGETS[c.t]), TR(value))
}
// the lectern holds the papers, the fire the former slaves; during the machine they tell how it works
function gdiRead(s, p, D, who) {
  if (D.step == 'survey') {
    p.tell(TR('gdi.src.' + who).color('yellow'))
    D.survey.clues.filter(c => c.src == who).forEach((c, i) => p.tell(TR('gdi.num', String(i + 1), gdiClueText(c)).color('white')))
    D.survey.clues.filter(c => c.src == 'sure').forEach(c => p.tell(TR('gdi.sure', gdiClueText(c)).color('green')))
    p.tell(TR('gdi.rule.' + D.survey.rule).color('gray'))
  } else if (D.step == 'hold') p.tell(TR('gdi.hint.' + D.key).color('yellow'))
  else if (D.step == 'apart') {
    let m = D.machine
    p.tell(TR('gdi.about.' + m.kind).color('yellow'))
    if (m.kind == 'order') m.clues.forEach(c => p.tell(TR('gdi.ins.' + c.kind, gdiColor(c.a), c.kind == 'notat' ? String(c.b + 1) : gdiColor(c.b)).color('white')))
    gdiState(s, D, p)
  } else if (D.step == 'plant') {
    p.tell(TR('gdi.about.plant').color('yellow'))
    D.planting.clues.forEach(c => p.tell(TR('gdi.never', TR('block.minecraft.' + GDI_SAPLINGS[c.s] + '_sapling'), TR('gdi.ground.' + GDI_GROUNDS[c.g])).color('white')))
  }
}
// what the player can answer now, as buttons
function gdiButtons(s, p, st, D) {
  let go = (word, list, label) => dvPick(s, p, list.map(k => [label(k), '/dune_giedi ' + word + ' ' + k]))
  let site = k => 'gdi.d.' + k, who = g => TO('csl.do.gdi_' + g), left = GDI_ORDER.filter(k => !st.d[k])
  if (!D) return go('survey', left, site)
  if (D.step == 'survey') return go('name', GDI_TARGETS, t => 'gdi.t.' + t)
  if (D.step == 'hold' && D.variant && !D.side) return go('side', ['owners', 'slaves'], v => 'csl.do.gdi_' + v)
  if (D.step == 'apart' && D.machine.done && D.scrap <= 0) return go('choose', ['apart', 'heart'], v => 'csl.do.gdi_' + v)
  if (D.step == 'settle' && !D.groups.length) {
    let all = Object.keys(GDI_GROUPS), two = []
    all.forEach((a, i) => all.slice(i + 1).forEach(b => two.push([a, b])))
    go('settle', all, who)
    return dvPick(s, p, two.map(t => [TO('csl.two', who(t[0]), who(t[1])), '/dune_giedi settle ' + t.join(' ')]))
  }
  if (D.step != 'done') return
  if (!D.name) go('call', GDI_NAMES, v => 'gdi.name.' + v)
  go('survey', left, site)
}
// a used block of a district makes it the one the answers are about; the buttons come with the reading
function gdiHere(st, D) { if (D.step != 'done') st.active = D.key }
function gdiAnswers(s, p, st, D) {
  let ready = D.step == 'settle' || D.step == 'done' || (D.step == 'hold' && D.variant && !D.side) || (D.step == 'apart' && D.machine.done)
  if (ready && st.active == D.key) gdiCard(s, p)
}
// TR prefixes "dune.": names of the game itself go through Text
function gdiCard(s, p) {
  let st = gdiLoad(s)
  p.tell(TR('gdi.title').color('gold'))
  if (!st.open && !st.active) return gdiNo(p, 'closed')
  GDI_ORDER.forEach(key => {
    let D = st.d[key]
    let line = TR('gdi.line', gdiName(key), D ? TR('gdi.step.' + D.step) : TR('gdi.step.none'))
    p.tell(line.color(key == st.active ? 'yellow' : D && D.step == 'done' ? 'green' : 'gray'))
  })
  let D = st.d[st.active]
  if (!D) { p.tell(TR('gdi.how.none').color('white')); gdiButtons(s, p, st, D); return true }
  p.tell(TR('gdi.where', String(D.x), String(D.z)).color('dark_gray'))
  p.tell(TR('gdi.how.' + D.step).color('white'))
  if (gdiEra(s) >= 5) p.tell(TR('gdi.gammu', String(gdiForests(st.d).length)).color('dark_green'))
  if (D.step == 'hold' && D.variant && !D.side) p.tell(TR('gdi.var.hold').color('yellow'))
  if (D.step == 'apart' && D.machine.done) p.tell((D.scrap > 0 ? TR('gdi.scrap', String(D.scrap)) : TR('gdi.choose')).color('yellow'))
  if (D.step == 'plant') {
    let left = gdiPlantLeft(s, D)
    p.tell(TR('gdi.left', String(left.oil), String(left.trees), String(left.water)).color('aqua'))
  }
  if (D.step == 'settle' && D.groups.length) gdiAsk(p, D)
  if (D.step == 'done' && !D.name) p.tell(TR('gdi.how.name').color('yellow'))
  gdiButtons(s, p, st, D)
  return true
}

// ---------- operator ----------
function gdiSwitch(s, p, open) {
  let st = gdiLoad(s)
  st.open = open
  gdiSave(s, st)
  p.tell(TR(open ? 'gdi.on' : 'gdi.off').color('gold'))
}
function gdiSkip(s, p) {
  let st = gdiLoad(s), D = st.d[st.active]
  if (!D || D.step == 'done') return gdiNo(p, 'now')
  gdiJoin(D, p)
  if (D.step == 'apart') { D.machine.done = true; D.scrap = 0; if (!D.choice) D.choice = 'apart'; gdiRemove(st, D, m => m[4] == 'control' || m[4] == 'scrap') }
  if (D.step == 'hold') opsSoldiers(s, D.dim, 'gdi').forEach(en => en.discard())
  if (D.step == 'settle' && !D.groups.length) { D.groups = ['freed']; gdiPlanSettle(D) }
  gdiStep(s, st, D, GDI_STEPS[GDI_STEPS.indexOf(D.step) + 1])
  gdiSave(s, st)
  gdiCard(s, p)
  return true
}
function gdiReset(s, p) {
  let st = gdiLoad(s)
  Object.keys(st.d).forEach(key => {
    let D = st.d[key]
    opsSoldiers(s, D.dim, 'gdi').forEach(en => en.discard())
    gdiRemove(st, D, () => true)
  })
  st.d = {}
  st.active = ''
  st.paid = st.paid || {}
  gdiSave(s, st)
  p.tell(TR('gdi.reset').color('gold'))
}
// in era 5 a world with two forests or more sends veterans (dune_eras.js)
function gdiVeterans(s) { return gdiEra(s) >= 5 && gdiForests(gdiLoad(s).d).length >= 2 }

// ---------- the clock ----------
function gdiSecond(s) {
  if (!String(s.persistentData.getString('dune_giedi') || '')) return
  // the state can pass 300 KB: the clock keeps the one it read until somebody saves another
  let st = gdiMem.live || gdiLoad(s), moved = false, tick = s.tickCount, cleaned = 0
  if (st.trash.length) { cleaned = gdiClean(s, st); moved = true }
  let five = Math.floor(tick / 20) % 5 == 0
  Object.keys(st.d).forEach(key => {
    let D = st.d[key], done = D.step == 'done'
    if ((!done && key != st.active) || (!st.open && !D.test)) return
    let here = gdiPresent(s, D)
    if (!here.length) return
    if (D.todo.length && gdiBuild(s, D, D.todo, GDI.build)) moved = true
    if (D.step == 'hold' && gdiHold(s, st, D, here)) moved = true
    if (!five) return
    if (!D.todo.length) gdiMend(s, D)
    // the old stage is taken down before the new one is put up
    if (D.slow.length && !cleaned && gdiBuild(s, D, D.slow, GDI.grow)) moved = true
    if (D.step == 'plant' && !D.todo.length) {
      let left = gdiPlantLeft(s, D)
      if (left.loaded && !left.oil && !left.trees && !left.water) { gdiStep(s, st, D, 'settle'); here.forEach(q => q.tell(TR('gdi.planted', gdiName(key)).color('green'))); moved = true }
      else if (left.loaded) gdiShow(s, D, left.at)
    } else if (D.step == 'settle' && D.groups.length && !D.todo.length) {
      let ready = D.groups.every((g, i) => { let h = gdiShelter(s, D, i); return !!h && h.ok && gdiGoods(s, D, i, D.n, false) })
      if (ready) {
        D.groups.forEach((g, i) => gdiGoods(s, D, i, D.n, true))
        gdiStep(s, st, D, 'done')
        moved = true
      } else gdiShow(s, D, gdiPlotEdge(D))
    } else if (done) {
      if (D.choice == 'apart' && gdiEra(s) >= 5 && !D.cut) {
        // the Famine Times: one tree in three is felled, the reserve is spared
        D.cut = true
        gdiRemove(st, D, m => m[4] == 'tree' && gdiCut(key, m[5]))
        D.slow = D.slow.filter(t => !(t[4] == 'tree' && gdiCut(key, t[5])))
        moved = true
      }
      if (D.choice == 'apart' && D.stage < 3 && !D.slow.length && gdiDay(s) > D.day) {
        D.day = gdiDay(s)
        D.stage++
        gdiRemove(st, D, m => m[4] == 'tree' || m[4] == 'grass')
        gdiPlanGrowth(D)
        moved = true
      }
      if (D.choice == 'heart') {
        let L = gdiLayout(key)
        opsCmd(s, D.dim, `particle minecraft:large_smoke ${D.x + L.heart[0]} ${gdiBase(s, D, L.heart[0], L.heart[1]) + 2} ${D.z + L.heart[1]} 6 3 6 0.01 40`)
      }
    }
  })
  if (moved) gdiSave(s, st)
  gdiMem.live = st
}

ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 11) return
  try { gdiSecond(e.server) } catch (err) {
    gdiMem.live = null
    if (gdiMem.warned++ < 3) console.error('[dune] giedi: ' + err)
  }
})

// guards of an earlier session do not come back with their chunk
;['harkonnen_trooper', 'harkonnen_rifleman', 'harkonnen_overseer', 'sardaukar', 'brigand', 'brigand_rifleman'].forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => {
    let tags = e.entity.getTags()
    if (tags.contains('gdi') == true && tags.contains(GDI_SESSION) != true) e.cancel()
  })
})

BlockEvents.rightClicked(e => {
  if (!e.player || !e.server || String(e.hand || 'MAIN_HAND') != 'MAIN_HAND') return
  let b = e.block, mark = gdiKeys(e.server)[gdiKey(b.x, b.y, b.z)]
  if (!mark) return
  let s = e.server, p = e.player, st = gdiLoad(s), D = st.d[mark.d]
  if (!D || String(e.level.dimension) != D.dim) return
  if (mark.what != 'heart') gdiHere(st, D)
  if (mark.what == 'post') {
    let t = D.step == 'hold' ? D.survey.answer.indexOf(mark.i) : -1
    if (t >= 0) gdiCutPost(s, st, D, p, t)
    else {
      p.tell(gdiPostText(mark.i).color('white'))
      if (D.step == 'survey') gdiButtons(s, p, st, D)
    }
  } else if (mark.what == 'papers' || mark.what == 'workers') {
    gdiSave(s, st)
    gdiRead(s, p, D, mark.what)
    gdiAnswers(s, p, st, D)
  } else if (mark.what == 'control') {
    if (p.isCrouching()) p.tell(gdiControlText(D, mark.i).color('gray'))
    else gdiPull(s, st, D, p, mark.i)
  } else if (mark.what == 'heart') gdiHeart(s, p, D)
  else return
  gdiSave(s, st)
  e.cancel()
})

BlockEvents.broken(e => {
  if (!e.player || !e.server) return
  let b = e.block, mark = gdiKeys(e.server)[gdiKey(b.x, b.y, b.z)]
  if (!mark) return
  let s = e.server, st = gdiLoad(s), D = st.d[mark.d]
  if (!D || String(e.level.dimension) != D.dim) return
  if (mark.what == 'scrap') {
    if (gdiScrapGone(s, st, D, mark.i)) { gdiHere(st, D); gdiSave(s, st); if (D.scrap <= 0) gdiButtons(s, e.player, st, D) }
    else { gdiNo(e.player, 'still'); e.cancel() }
    return
  }
  // oil comes out once the plant step is on; harm, grass and trees are free to clear; the rest holds
  if (mark.what == 'oil' || mark.what == 'harm' || mark.what == 'grass' || mark.what == 'tree' || (mark.what == 'barrel' && D.step == 'done')) {
    D.marks = D.marks.filter(m => !(m[0] == b.x && m[1] == b.y && m[2] == b.z))
    gdiJoin(D, e.player)
    gdiSave(s, st)
    return
  }
  e.cancel()
})

ServerEvents.commandRegistry(e => {
  const { commands: C } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let all = C.literal('dune_giedi').executes(later((s, p) => gdiCard(s, p)))
  let survey = C.literal('survey'), test = C.literal('test').requires(op), name = C.literal('name'), side = C.literal('side'), choose = C.literal('choose'), call = C.literal('call'), settle = C.literal('settle')
  GDI_ORDER.forEach(key => {
    survey = survey.then(C.literal(key).executes(later((s, p) => gdiMark(s, p, key, false))))
    test = test.then(C.literal(key).executes(later((s, p) => gdiMark(s, p, key, true))))
  })
  GDI_TARGETS.forEach(t => { name = name.then(C.literal(t).executes(later((s, p) => gdiAnswer(s, p, t)))) })
  ;['owners', 'slaves'].forEach(v => { side = side.then(C.literal(v).executes(later((s, p) => gdiSide(s, p, v)))) })
  ;['apart', 'heart'].forEach(v => { choose = choose.then(C.literal(v).executes(later((s, p) => gdiChoose(s, p, v)))) })
  GDI_NAMES.forEach(v => { call = call.then(C.literal(v).executes(later((s, p) => gdiCall(s, p, v)))) })
  Object.keys(GDI_GROUPS).forEach(a => {
    let first = C.literal(a).executes(later((s, p) => gdiSettle(s, p, [a])))
    Object.keys(GDI_GROUPS).forEach(b => { if (a != b) first = first.then(C.literal(b).executes(later((s, p) => gdiSettle(s, p, [a, b])))) })
    settle = settle.then(first)
  })
  all = all.then(survey).then(name).then(side).then(choose).then(settle).then(call).then(test)
  all = all.then(C.literal('on').requires(op).executes(later((s, p) => gdiSwitch(s, p, true))))
  all = all.then(C.literal('off').requires(op).executes(later((s, p) => gdiSwitch(s, p, false))))
  all = all.then(C.literal('skip').requires(op).executes(later((s, p) => gdiSkip(s, p))))
  all = all.then(C.literal('reset').requires(op).executes(later((s, p) => gdiReset(s, p))))
  e.register(all)
})
