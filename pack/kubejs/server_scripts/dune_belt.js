// The planted belt in the world (rules: dune_belt_engine.js). A player stakes a plot at their feet, running
// downwind, then plants it, walls it and digs its channel with the blocks of the pack and of the game. The game
// only reads: it places and breaks nothing. The plot is read one lane at a time, and only when a player asks.
// Kept in server.persistentData 'dune_belt': {open, next, sites: [...], won: {uuid: [kinds]}}
const BLT_DIM = 'dune:arrakis'
const BLT_SITES = 16, BLT_CLOSE = 48, BLT_SIETCH = 200, BLT_STEP = 2
// the plot runs this way: the wind of a place never changes
const BLT_DIRS = [[1, 0, 'east'], [0, 1, 'south'], [-1, 0, 'west'], [0, -1, 'north']]
// what grows or lies on the ground: looked through to find the ground itself
const BLT_THROUGH = /:(air|cave_air|moss_carpet|short_grass|dead_bush|snow)$|leaves|wkd_date_cluster/
const BLT_ROCK = /rock|stone|andesite|basalt|granite|diorite|tuff|deepslate|terracotta/

const bltMem = { jobs: {}, raw: null, st: null }
function bltLoad(s) {
  let raw = String(s.persistentData.getString('dune_belt'))
  if (raw !== bltMem.raw || !bltMem.st) {
    bltMem.raw = raw
    bltMem.st = raw ? JSON.parse(raw) : { open: false, next: 1, sites: [], won: {} }
  }
  return bltMem.st
}
function bltSave(s, st) {
  bltMem.st = st
  bltMem.raw = JSON.stringify(st)
  s.persistentData.putString('dune_belt', bltMem.raw)
}

// x, z of column u of lane v; lanes -4 to 3 either side of the stake
function bltAt(site, u, v) {
  let d = BLT_DIRS[site.d], side = v - (BLT.lanes >> 1)
  return [site.x + d[0] * u - d[1] * side, site.z + d[1] * u + d[0] * side]
}
const bltWind = (x, z) => ((Math.floor(x / 256) * 7 + Math.floor(z / 256) * 13) % 4 + 4) % 4
const bltDist = (site, p) => { let c = bltAt(site, BLT.len >> 1, BLT.lanes >> 1); return Math.hypot(p.x - c[0], p.z - c[1]) }
function bltLoaded(level, site) {
  return [[0, -2], [BLT.len - 1, -2], [0, BLT.lanes + 1], [BLT.len - 1, BLT.lanes + 1]].every(q => {
    let at = bltAt(site, q[0], q[1])
    return level.isLoaded(new FrontPos(at[0], 64, at[1]))
  })
}

// One column, from just above its top down to the ground
function bltColumn(level, x, z) {
  let c = { h: 0, p: '', c: '', t: false, rock: false }
  let top = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
  for (let y = top + 1; y > top - 14; y--) {
    let block = level.getBlock(x, y, z), id = String(block.id)
    // only what stands on the ground counts: a branch over a shrub is not its tree
    if (BLT_THROUGH.test(id)) { c.p = ''; continue }
    if (id == 'dune:windtrap') { c.t = true; continue }
    if (id == 'dune:wkd_grass') { c.p = 'grass'; continue }
    if (id == 'dune:wkd_creosote') { c.p = 'bush'; continue }
    if (id == 'dune:wkd_shoot' || id == 'minecraft:jungle_log' || id.indexOf('mesquite') >= 0) { c.p = 'tree'; continue }
    c.h = y + 1
    if (id == 'minecraft:water' || id == 'minecraft:water_cauldron') c.c = 'open'
    else if (bltWet(block)) c.c = 'covered'
    else {
      let under = level.getBlock(x, y - 1, z), u = String(under.id)
      if (u == 'minecraft:water' || u == 'minecraft:water_cauldron' || bltWet(under)) c.c = 'covered'
      c.rock = BLT_ROCK.test(id)
    }
    return c
  }
  c.h = top
  return c
}
const bltWet = block => !!block.properties && String(block.properties.waterlogged) == 'true'

// ---------- reading a plot, lane by lane ----------
// done(grid) once every lane is read; a restart or a plot gone out of sight drops the reading
function bltRead(s, key, site, p, done) {
  let name = String(p.username), job = { grid: [] }
  bltMem.jobs[key] = job
  const step = () => {
    if (bltMem.jobs[key] !== job) return
    let level = s.getLevel(BLT_DIM)
    if (!bltLoaded(level, site)) {
      delete bltMem.jobs[key]
      let q = playerNamed(s, name)
      if (q) q.tell(TR('blt.far').color('gray'))
      return
    }
    let v = job.grid.length, lane = []
    for (let u = 0; u < BLT.len; u++) { let at = bltAt(site, u, v); lane.push(bltColumn(level, at[0], at[1])) }
    job.grid.push(lane)
    if (job.grid.length < BLT.lanes) { s.scheduleInTicks(BLT_STEP, step); return }
    delete bltMem.jobs[key]
    let q = playerNamed(s, name)
    if (q) done(job.grid, q)
  }
  s.scheduleInTicks(BLT_STEP, step)
}

// ---------- the player ----------
const bltNo = (p, why) => { p.tell(TR('blt.no.' + why).color('red')); return false }
const bltMine = (st, p) => st.sites.filter(o => o.by == String(p.uuid))[0] || null
// the belt underfoot or nearest, anyone's: a belt may be shared
function bltNear(st, p) {
  let best = null
  st.sites.forEach(o => { if (bltDist(o, p) <= BLT_CLOSE && (!best || bltDist(o, p) < bltDist(best, p))) best = o })
  return best
}
function bltHere(s, p) {
  let st = bltLoad(s)
  if (!st.open) return bltNo(p, 'closed') && null
  if (String(p.level.dimension) != BLT_DIM) return bltNo(p, 'planet') && null
  return st
}

function bltStart(s, p, kind) {
  let st = bltHere(s, p)
  if (!st) return false
  if (bltMine(st, p)) return bltNo(p, 'one')
  if (st.sites.length >= BLT_SITES) return bltNo(p, 'full')
  let x = Math.floor(p.x), z = Math.floor(p.z)
  let site = { id: st.next, by: String(p.uuid), name: String(p.username), kind: kind, x: x, z: z, d: bltWind(x, z), held: false }
  if (st.sites.some(o => bltDist(o, { x: bltAt(site, 8, 4)[0], z: bltAt(site, 8, 4)[1] }) < 24)) return bltNo(p, 'overlap')
  if (!bltLoaded(s.getLevel(BLT_DIM), site)) { p.tell(TR('blt.far').color('gray')); return false }
  let sietch = null
  if (kind == 'sietch') {
    sietch = opsFind(s, 'sietch', x, z) // dune_ops.js
    if (sietch && Math.hypot(sietch.x - x, sietch.z - z) > BLT_SIETCH) sietch = null
  }
  p.tell(TR('blt.reading').color('gray'))
  bltRead(s, 'new:' + site.by, site, p, (grid, q) => {
    let level = s.getLevel(BLT_DIM), now = bltLoad(s)
    let sides = [-3, BLT.lanes + 2].map(v => { let out = []; for (let u = 0; u < BLT.len; u += 2) { let at = bltAt(site, u, v); out.push(bltColumn(level, at[0], at[1]).h) } return out })
    let rock = 0
    grid.forEach(l => l.forEach(c => { if (c.rock) rock++ }))
    if (!bltGround(kind, grid.map(l => l.map(c => c.h)), sides, rock, sietch)) { q.tell(TR('blt.ground.' + kind).color('red')); return }
    if (!now.open || bltMine(now, q)) return
    site.id = now.next++
    now.sites.push(site)
    bltSave(s, now)
    q.tell(TR('blt.staked', TR('blt.kind.' + kind), TR('blt.dir.' + BLT_DIRS[site.d][2])).color('gold'))
    q.tell(TR('blt.rule.' + kind).color('yellow'))
    q.tell(TR('blt.how').color('gray'))
    bltStakes(s, q, site, grid)
  })
  return true
}

// smoke at the four corners of the plot, for whoever asked
function bltPuff(s, p, site, u, v, y, what, n) {
  let at = bltAt(site, u, v)
  s.runCommandSilent(`execute in ${BLT_DIM} run particle minecraft:${what} ${at[0]} ${y} ${at[1]} 0.2 0.5 0.2 0 ${n} force ${p.username}`)
}
function bltStakes(s, p, site, grid) {
  ;[[0, 0], [BLT.len - 1, 0], [0, BLT.lanes - 1], [BLT.len - 1, BLT.lanes - 1]].forEach(q => bltPuff(s, p, site, q[0], q[1], grid[q[1]][q[0]].h + 1, 'happy_villager', 30))
}

function bltMeasure(s, p) {
  let st = bltHere(s, p)
  if (!st) return false
  let site = bltNear(st, p)
  if (!site) return bltNo(p, 'none')
  if (bltMem.jobs[site.id]) return bltNo(p, 'busy')
  p.tell(TR('blt.reading').color('gray'))
  bltRead(s, site.id, site, p, (grid, q) => bltReport(s, q, site.id, grid))
  return true
}

function bltReport(s, p, id, grid) {
  let st = bltLoad(s), site = st.sites.filter(o => o.id == id)[0]
  if (!st.open || !site) return
  let r = bltJudge(site.kind, grid), w = r.water
  p.tell(TR('blt.head', TR('blt.kind.' + site.kind), TR('blt.dir.' + BLT_DIRS[site.d][2])).color('gold'))
  p.tell(TR('blt.water', w.traps, w.supply, w.lost, r.used).color('aqua'))
  if (w.open > 0) p.tell(TR(r.leak ? 'blt.leak' : 'blt.open', w.open).color(r.leak ? 'red' : 'yellow'))
  let good = r.lanes.filter(l => l.holds).length, told = 0
  p.tell(TR('blt.lanes', good, BLT.lanes).color(good == BLT.lanes ? 'green' : 'yellow'))
  r.lanes.forEach((l, v) => {
    if (l.front > 0) bltPuff(s, p, site, l.front - 1, v, grid[v][l.front - 1].h + 1, 'poof', 8)
    l.dead.forEach(d => bltPuff(s, p, site, d.u, v, grid[v][d.u].h + 1, 'smoke', 12))
    // four lanes are told at a time, the first ones to mend
    if (l.holds || told >= 4) return
    told++
    let line = TR('blt.lane', v + 1, l.front).color('yellow')
    l.miss.forEach(k => { line = line.append(Text.of(' ')).append(TR('blt.miss.' + k).color('gray')) })
    l.dead.slice(0, 3).forEach(d => { line = line.append(Text.of(' ')).append(TR('blt.dead', TR('blt.plant.' + d.p), d.u + 1, TR('blt.why.' + d.why)).color('red')) })
    p.tell(line)
  })
  bltStakes(s, p, site, grid)
  if (r.holds) bltHold(s, p, st, site, r)
}

// The belt holds: counted once a ground for each player standing there; the spare water goes to the green region
function bltHold(s, p, st, site, r) {
  let first = !site.held, mid = bltAt(site, BLT.len >> 1, BLT.lanes >> 1)
  site.held = true
  let here = joueurs(s).filter(q => String(q.level.dimension) == BLT_DIM && bltDist(site, q) <= BLT_CLOSE)
  here.forEach(q => {
    let u = String(q.uuid), won = st.won[u] || (st.won[u] = [])
    if (won.indexOf(site.kind) >= 0) { q.tell(TR('blt.holds').color('green')); return }
    won.push(site.kind)
    q.tell(TR('blt.won', TR('blt.kind.' + site.kind), won.length, Object.keys(BLT_KINDS).length).color('green'))
    addRep(q, 3, 'belt', 'fremen')
  })
  bltSave(s, st)
  if (first && r.left > 0) greenWater(s, p, mid[0], mid[1], Math.min(6, r.left)) // dune_green.js
}

function bltStatus(s, p) {
  let st = bltLoad(s)
  if (!st.open) return bltNo(p, 'closed')
  let won = st.won[String(p.uuid)] || [], mine = bltMine(st, p)
  p.tell(TR('blt.title', won.length, Object.keys(BLT_KINDS).length).color('gold'))
  if (mine) p.tell(TR('blt.mine', TR('blt.kind.' + mine.kind), mine.x, mine.z).color('yellow'))
  Object.keys(BLT_KINDS).forEach(k => p.tell(TR('blt.kind.' + k).color(won.indexOf(k) >= 0 ? 'green' : 'white').append(Text.of(': ').color('gray')).append(TR('blt.rule.' + k).color('gray'))))
  p.tell(TR('blt.how').color('gray'))
  if (mine) dvPick(s, p, [['csl.do.belt_measure', '/dune_belt measure'], ['csl.do.belt_drop', '/dune_belt drop']])
  else dvPick(s, p, Object.keys(BLT_KINDS).map(k => ['blt.kind.' + k, '/dune_belt start ' + k]))
  return true
}

// only the stake is forgotten: every block stays where it is
function bltDrop(s, p) {
  let st = bltLoad(s), mine = bltMine(st, p)
  if (!st.open) return bltNo(p, 'closed')
  if (!mine) return bltNo(p, 'none')
  delete bltMem.jobs[mine.id]
  st.sites = st.sites.filter(o => o !== mine)
  bltSave(s, st)
  p.tell(TR('blt.dropped').color('gray'))
  return true
}

function bltSwitch(s, p, open) {
  let st = bltLoad(s)
  st.open = open
  if (!open) bltMem.jobs = {}
  bltSave(s, st)
  p.tell(TR(open ? 'blt.on' : 'blt.off').color('yellow'))
}
function bltReset(s, p) {
  bltMem.jobs = {}
  bltSave(s, { open: bltLoad(s).open, next: 1, sites: [], won: {} })
  p.tell(TR('blt.reset').color('yellow'))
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
  let start = C.literal('start')
  Object.keys(BLT_KINDS).forEach(k => { start = start.then(C.literal(k).executes(later((s, p) => bltStart(s, p, k)))) })
  e.register(C.literal('dune_belt').executes(later(bltStatus))
    .then(start)
    .then(C.literal('measure').executes(later(bltMeasure)))
    .then(C.literal('drop').executes(later(bltDrop)))
    .then(C.literal('on').requires(op).executes(later((s, p) => bltSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => bltSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(later(bltReset))))
})
