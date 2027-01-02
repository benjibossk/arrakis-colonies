// What the enemy does besides marching: a supply column that can be caught before the assault, a jammer that
// cuts the orders short, and one hired man who is not what he says. Not at the first siege, never in a trial.
const SGW_HEAR = 12, SGW_JAM_AT = 46                   // blocks a voice carries; the jammer from the middle
const SGW_FROM = 120, SGW_TO = 50, SGW_NEAR = 48, SGW_LOST = 96, SGW_STEP = 16
const SGW_TREASON = 45, SGW_LOCK = 90, SGW_REACH = 10  // seconds into the assault, seconds the store stays shut
const SGW_CHARGES = 2, SGW_SHELLS = 12
const sgwMem = { col: null, summoning: false }

const sgwOn = st => !!st && !st.robot && !st.bait && // no column and no traitor for a stake (dune_siege_stake.js)
  (st.doctrine != 'mass' || !!st.wiles)

// ---------- the column ----------
// one carrier for each thing the assault can be robbed of
const sgwLoads = st => (sgeHas(st.doctrine, 'sappers') ? ['charges'] : []).concat(sgeHas(st.doctrine, 'guns') ? ['shells'] : [], ['men'])
// a point d blocks from the middle towards the army, across blocks to its side
function sgwPoint(st, d, across) {
  let m = sgeMid(st), v = SGE_SIDES[st.side]
  return { dim: FRONT_DIM, x: Math.floor(m.x + v[0] * d - v[1] * across), z: Math.floor(m.z + v[1] * d + v[0] * across) }
}
const sgwOut = (st, x, z) => { let m = sgeMid(st), v = SGE_SIDES[st.side]; return (x - m.x) * v[0] + (z - m.z) * v[1] }
const sgwUnits = s => opsSoldiers(s, FRONT_DIM, 'sgm' + SGE_SESSION)
const sgwTag = (en, start) => { let out = ''; en.getTags().forEach(t => { if (String(t).indexOf(start) == 0) out = String(t).slice(start.length) }); return out }
// the column leaves the world; the players who fought it are nobody's target again
function sgwDrop(s) {
  if (!sgwMem.col) return
  sgwUnits(s).forEach(en => en.discard())
  if (!sgeMem.live && !landsBusy(s)) joueurs(s).filter(p => sgwMem.col.tagged.indexOf(frontId(p)) >= 0).forEach(p => p.removeTag('dune_front_fighter'))
  sgwMem.col = null
}
function sgwColumnTell(s, st, key, color) {
  let p = frontOnline(s, st.owner)
  if (p) p.tell(TR(key).color(color))
}
function sgwSpawn(s, st, players) {
  let loads = sgwLoads(st), type = sgeArmy(sgeFoeHouse(st.house), 1, 'mass')[0].type
  let host = sgeHost(sgeCount(frontScale(Math.max(1, players)).waves, FRONT_DIFFICULTY[difficultyName(s)]))
  let units = []
  loads.forEach((k, i) => units.push({ k: k, across: (i - (loads.length - 1) / 2) * 6, d: SGW_FROM }))
  for (let i = 0; i < Math.min(8, loads.length + Math.floor(host / 12)); i++) units.push({ k: 'escort', across: (i % 2 ? 1 : -1) * (3 + 3 * Math.floor(i / 2)), d: SGW_FROM + 4 })
  let spots = units.map(u => sgwPoint(st, u.d, u.across))
  if (!spots.every(q => opsLoaded(s, q))) return
  sgwMem.col = { num: st.num, goal: {}, tagged: [] }
  sgwMem.summoning = true
  try {
    units.forEach((u, i) => {
      let q = spots[i], y = opsHigh(s, q, q.x, q.z)
      let name = u.k == 'escort' ? '' : `CustomName:'${TJ('sgf.carrier.' + u.k, 'red')}',CustomNameVisible:1b,`
      frontRun(s, `summon dune_creatures:${type} ${q.x + 0.5} ${y} ${q.z + 0.5} {Tags:["sgm","sgm${SGE_SESSION}","sgwk_${u.k}","sgwi_${i}"],DuneSide:"theirs",DuneGroup:"sge_theirs",DuneOrder:"hold",DunePost:[I;${q.x},${y},${q.z}],` +
        `PersistenceRequired:1b,${name}HandDropChances:[0.0f,0.0f],DeathLootTable:"minecraft:empty",attributes:[{id:"minecraft:generic.movement_speed",base:0.12d}]}`)
    })
  } finally { sgwMem.summoning = false }
}
// each second while the plot is being built
function sgwColumn(s, st) {
  if (st.phase == 'assault' && sgwOn(st) && !st.raid) { st.raid = 'gone'; sgePut(s) }
  if (!sgwOn(st) || st.phase != 'build' || sgeMem.arm || st.raid) { sgwDrop(s); return }
  if (sgwMem.col && sgwMem.col.num != st.num) sgwDrop(s)
  let players = joueurs(s).filter(p => p.isAlive() == true && String(p.level.dimension) == FRONT_DIM)
  let units = sgwMem.col ? sgwUnits(s) : []
  if (!sgwMem.col) {
    let start = sgwPoint(st, SGW_FROM, 0), here = players.filter(p => frontFar(p, start.x, start.z) <= SGW_NEAR)
    if (here.length) sgwSpawn(s, st, here.length)
    return
  }
  // nobody follows it any more: it can be looked for again
  if (!units.some(en => players.some(p => frontFar(p, Number(en.x), Number(en.z)) <= SGW_LOST))) { sgwDrop(s); return }
  let arrived = false
  units.forEach(en => {
    let i = sgwTag(en, 'sgwi_'), kind = sgwTag(en, 'sgwk_'), x = Number(en.x), z = Number(en.z), goal = sgwMem.col.goal[i]
    let out = sgwOut(st, x, z)
    if (kind != 'escort' && out <= SGW_TO + 4) arrived = true
    if (goal && Math.hypot(x - goal.x - 0.5, z - goal.z - 0.5) > 4) return
    let m = sgeMid(st), v = SGE_SIDES[st.side], across = -(x - m.x) * v[1] + (z - m.z) * v[0]
    let q = sgwPoint(st, Math.max(SGW_TO, out - SGW_STEP), Math.round(across))
    if (!opsLoaded(s, q) || (goal && goal.x == q.x && goal.z == q.z)) return
    sgwMem.col.goal[i] = q
    en.frontOrder('hold', q.x + 0.5, opsHigh(s, q, q.x, q.z), q.z + 0.5, '')
  })
  if (arrived) {
    st.raid = 'gone'
    sgePut(s)
    sgwDrop(s)
    sgwColumnTell(s, st, 'sgf.column.gone', 'yellow')
    return
  }
  players.filter(p => units.some(en => frontFar(p, Number(en.x), Number(en.z)) <= 64)).forEach(p => {
    p.addTag('dune_front_fighter')
    if (sgwMem.col.tagged.indexOf(frontId(p)) < 0) sgwMem.col.tagged.push(frontId(p))
  })
}
// the first carrier to fall decides what the assault goes without; the others scatter
EntityEvents.death(e => {
  let en = e.entity
  if (!sgwMem.col || en.getTags().contains('sgm' + SGE_SESSION) != true) return
  let s = e.server, st = sgeLoad(s), kind = sgwTag(en, 'sgwk_')
  if (!st || st.phase != 'build' || st.raid || kind == 'escort') return
  // caught by somebody, not lost to the desert with nobody there
  if (!joueurs(s).some(p => p.isAlive() == true && frontFar(p, Number(en.x), Number(en.z)) <= 64)) return
  st.raid = kind
  sgePut(s)
  s.scheduleInTicks(1, () => sgwUnits(s).filter(q => sgwTag(q, 'sgwk_') != 'escort').forEach(q => q.discard()))
  sgeClose(s, st, 200).forEach(p => p.tell(TR('sgf.column.taken.' + kind).color('green')))
})
// a man of the column only comes in by our own hand: those of an unloaded chunk or of before a restart are gone
Array.from(['harkonnen_trooper', 'atreides_trooper']).forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!sgwMem.summoning && e.entity.getTags().contains('sgm') == true) e.cancel() })
})
ServerEvents.tick(e => {
  if (e.server.tickCount % 20 != 9) return
  try {
    let st = sgeLoad(e.server)
    if (st) sgwColumn(e.server, st)
    else sgwDrop(e.server)
  } catch (err) {
    if (sgwMem.told != String(err)) { sgwMem.told = String(err); console.error('[dune] siege column: ' + err) }
  }
})
// from sgeMuster4: what the column did not bring
function sgwApply(st, arm) {
  let run = arm.live.run
  if (st.raid == 'charges') run.charges = Math.max(0, run.charges - SGW_CHARGES)
  else if (st.raid == 'shells') run.shells = Math.max(0, run.shells - SGW_SHELLS)
  else if (st.raid == 'men') {
    let kept = arm.live.reserve.filter(a => a.air || a.wave != 1)
    arm.total -= arm.live.reserve.length - kept.length
    arm.live.reserve = kept
    run.left = kept.length
  }
}

// ---------- the jammer ----------
// from sgeBegun
function sgwBegin(s, st, live, total) {
  if (!sgwOn(st) || !live.men.length) return
  let spot = sgwPoint(st, SGW_JAM_AT, st.num % 2 ? 8 : -8)
  if (!opsLoaded(s, spot)) return
  let type = live.men[0].type, y = opsHigh(s, spot, spot.x, spot.z), c = { x: spot.x - st.x, y: y, z: spot.z - st.z }
  sgeMem.summoning = true
  try {
    sgeSummon(s, st, type, c, 'theirs', 'j0', `,CustomName:'${TJ('sgf.jam.name', 'red')}',CustomNameVisible:1b,attributes:[{id:"minecraft:generic.movement_speed",base:0.0d}]`)
    // more hands against the walls, more around him
    for (let i = 1; i <= Math.min(4, 1 + Math.floor(total / 24)); i++) sgeSummon(s, st, type, { x: c.x + (i % 2 ? 2 : -2), y: y, z: c.z + (i > 2 ? 2 : -2) }, 'theirs', 'j' + i, '')
  } finally { sgeMem.summoning = false }
  live.sgf.jam = spot
  live.sgf.jammed = true
  sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR('sgf.jam.on', Math.round(frontFar(p, spot.x, spot.z)), sgeDir(st.side)).color('red')))
}

// ---------- the man who is not what he says ----------
const sgwRoll = (num, a, b) => Math.floor(Math.abs(Math.sin(num * 12.9898 + a * 78.233 + b * 37.719) * 43758.5453)) % 4
const sgwTraitor = st => 1 + sgwRoll(st.num, 7, 1)
// what can be known of a man: his watch, where he was hired, what he carries. Only one man matches all three
function sgwMan(st, id) {
  let t = sgwTraitor(st), of = n => ({ watch: sgwRoll(st.num, n, 2), from: sgwRoll(st.num, n, 3), kit: sgwRoll(st.num, n, 4) })
  let man = of(id), bad = of(t)
  if (id != t && man.watch == bad.watch && man.from == bad.from && man.kit == bad.kit) man.kit = (man.kit + 1) % 4
  return man
}
function sgwTreason(s, st, live, bodies, near) {
  const F = live.sgf, run = live.run
  if (F.treason || st.caught || !sgwOn(st) || run.t < SGW_TREASON) return
  let g = live.guards.filter(q => st.posts[q.i] && st.posts[q.i][4] == sgwTraitor(st))[0]
  if (!g || !bodies[g.k]) return
  F.treason = true
  let post = st.posts[g.i], best = null, far = SGW_REACH
  // he breaks the wall nearest his post from inside, or shuts the store
  if (sgwRoll(st.num, 11, 5) < 2) Object.keys(sgeMem.blocks).forEach(k => {
    if (sgeMem.blocks[k][2]) return
    let c = sgeCell(k), d = Math.hypot(c[0] - post[0], c[2] - post[2])
    if (d < far) { far = d; best = c }
  })
  let opened = false
  if (best) {
    let cells = Object.keys(sgeMem.blocks).filter(k => !sgeMem.blocks[k][2]).map(sgeCell).filter(c => c[0] == best[0] && c[2] == best[2]).sort((a, b) => a[1] - b[1]).slice(0, 2)
    let before = cells.filter(c => sgeStands(s, st, c.join(','))).length
    if (before) {
      sgeOpenWall(s, st, live, cells)
      run.breaches.push(cells[0].slice())
      run.gen++
      live.job = sgePlanner(run, live.m)
      opened = true
    }
  }
  if (!opened) F.lock = run.t + SGW_LOCK
  bodies[g.k].discard()
  delete bodies[g.k]
  sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR(opened ? 'sgf.treason.wall' : 'sgf.treason.yard', post[4]).color('red')))
}
// from sghSecond
function sgwSecond(s, st, live, bodies, near) {
  const F = live.sgf
  if (F.jam && !bodies.j0 && opsLoaded(s, F.jam)) {
    F.jam = null
    sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR('sgf.jam.off').color('green')))
  }
  sgwTreason(s, st, live, bodies, near)
}

// the roster: what is known of each man hired, and what is known of the leak
function sgwBuilding(s, p) {
  let st = sghBuilding(s, p)
  if (!st) return null
  return sgwOn(st) ? st : (sghNo(p, 'calm'), null)
}
function sgwRosterTell(st, p) {
  if (!st.posts.length) return sghNo(p, 'guards')
  let bad = sgwMan(st, sgwTraitor(st))
  p.tell(TR('sgf.roster.head').color('gold'))
  // somebody talked: the watch is known from the start, the rest is to be found
  p.tell(TR('sgf.clue.watch', TR('sgf.watch.' + bad.watch)).color('yellow'))
  if (st.known) p.tell(TR('sgf.clue.from', TR('sgf.from.' + bad.from)).color('yellow'))
  else p.tell(TR('sgf.clue.from.unknown').color('gray'))
  if (st.searched) p.tell(TR('sgf.clue.kit', TR('sgf.kit.' + bad.kit)).color('yellow'))
  else p.tell(TR('sgf.clue.kit.unknown').color('gray'))
  dvPick(p.server, p, [['csl.do.guard_search', '/dune_siege search']])
  st.posts.forEach(q => {
    let man = sgwMan(st, q[4]), seen = (st.seenKit || []).indexOf(q[4]) >= 0
    p.tell(TR('sgf.roster.man', q[4], TR('sgf.watch.' + man.watch), TR('sgf.from.' + man.from), seen ? TR('sgf.kit.' + man.kit) : '?').color('gray'))
    dvPick(p.server, p, [[TO('csl.do.guard_accuse', q[4]), '/dune_siege accuse ' + q[4]]], 'red')
  })
  return true
}
function sgwRoster(s, p) {
  let st = sgwBuilding(s, p)
  return st ? sgwRosterTell(st, p) : false
}
function sgwSearch(s, p) {
  let st = sgwBuilding(s, p)
  if (!st) return false
  let i = sghNearPost(st, p)
  if (i < 0) return sgeNo(p, 'nopost')
  let id = st.posts[i][4], man = sgwMan(st, id)
  if ((st.seenKit || []).indexOf(id) < 0) st.seenKit = (st.seenKit || []).concat([id])
  if (!st.searched) p.tell(TR('sgf.clue.kit', TR('sgf.kit.' + sgwMan(st, sgwTraitor(st)).kit)).color('yellow'))
  st.searched = true
  sgePut(s)
  p.tell(TR('sgf.search', id, TR('sgf.kit.' + man.kit)).color('aqua'))
  return true
}
function sgwAccuse(s, p, n) {
  let st = sgwBuilding(s, p)
  if (!st) return false
  let i = st.posts.map(q => q[4]).indexOf(n)
  if (i < 0) return sghNo(p, 'man', n)
  // whoever is accused leaves, for good: the right one is handed over and his hire comes back
  st.posts.splice(i, 1)
  let right = n == sgwTraitor(st) && !st.caught
  if (right) st.caught = true
  sgePut(s)
  if (right && !st.fought) fieldGive(s, st.owner, 'dune:solari', SGE_HIRE, 'back.siege_wiles')
  p.tell(TR(right ? 'sgf.accuse.right' : 'sgf.accuse.wrong', n).color(right ? 'green' : 'red'))
  return true
}

// ---------- the card and the commands ----------
function sgwCard(s, p, st, parts) {
  if (!sgwOn(st)) return
  if (!st.raid) {
    let q = sgwPoint(st, SGW_FROM, 0)
    p.tell(TR('sgf.column.where', Math.round(frontFar(p, q.x, q.z)), sgeDir(st.side), sgwLoads(st).length).color('aqua'))
  } else if (st.raid != 'gone') p.tell(TR('sgf.column.taken.' + st.raid).color('green'))
  if (st.posts.length) sghButton(parts, 'guards', 'gold', 'guards')
}
function sgwCommands(root, C, I, e, later) {
  root = root.then(C.literal('guards').executes(later(sgwRoster)))
  root = root.then(C.literal('search').executes(later(sgwSearch)))
  root = root.then(C.literal('accuse').then(C.argument('n', I.create(e)).executes(c => {
    const n = Number(I.getResult(c, 'n'))
    return later((s, p) => sgwAccuse(s, p, n))(c)
  })))
  // for the operator who tries it at a first siege
  return root.then(C.literal('wiles').requires(x => x.hasPermission(SGE_OPS)).executes(c => {
    const src = c.source
    let st = sgeLoad(src.server)
    if (!st || st.phase != 'build') { src.sendSystemMessage(TR('sge.no.phase').color('red')); return 1 }
    st.wiles = true
    sgePut(src.server)
    src.sendSystemMessage(TR('sgf.wiles').color('yellow'))
    return 1
  }))
}
