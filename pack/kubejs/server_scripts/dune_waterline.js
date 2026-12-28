// priority: 5
// The water barrier in the game: the water gauge, the worksites and their watch (rules: dune_waterline_engine.js).
// A worksite whose canal is closed and fed is handed to the worm mod (fr.dune.worms.water): the worm turns at
// its edge. Noise is not touched: wormsign comes as before. The ground inside gives no spice.
// Priority: the handler of broken spice sand must run before the ones that count spice.

const WTL_DIM = 'dune:arrakis'
const WTL_PER_PLAYER = 3, WTL_TOTAL = 32
const WTL_WATCH = 100          // ticks between two looks at the canals
const WTL_RETRY = 6            // an unprotected worksite is measured again every 6 looks (30 s)
const WTL_SEEN = 128           // a canal is watched while a player is this close
const WtlHM = Java.loadClass('net.minecraft.world.level.levelgen.Heightmap$Types')

let WtlGrid = null
try {
  WtlGrid = Java.loadClass('fr.dune.worms.water.WaterGrid')
  WtlGrid.clear()                    // a reload forgets the worksites until they are measured again
} catch (err) {
  console.warn('Water barrier: the worm mod is too old, the worm will cross the canals. ' + err)
}

const wtlMem = {}              // line id -> what was last measured (not saved: measured again after a restart)
let wtlTicks = 0

const wtlLines = server => { const s = String(server.persistentData.getString('wtl_lines') || ''); return s ? JSON.parse(s) : [] }
const wtlSave = (server, l) => server.persistentData.putString('wtl_lines', JSON.stringify(l))
const wtlLevel = server => server.getLevel(WTL_DIM)
const wtlBlockX = x => Math.floor(x)

// true water on top of the column, false dry, null not loaded; heights keeps where the water stands
function wtlWet(level, heights) {
  return (x, z) => {
    if (!level.hasChunk(x >> 4, z >> 4)) return null
    const y = level.getHeight(WtlHM.MOTION_BLOCKING_NO_LEAVES, x, z) - 1
    if (String(level.getBlock(x, y, z).id) != 'minecraft:water') return false
    heights[x + ',' + z] = y
    return true
  }
}

const WTL_FACING = { north: [0, 0, -1], south: [0, 0, 1], east: [1, 0, 0], west: [-1, 0, 0], up: [0, 1, 0], down: [0, -1, 0] }
const WTL_PIPES = ['create:fluid_pipe', 'create:encased_fluid_pipe', 'create:glass_fluid_pipe', 'create:smart_fluid_pipe',
  'create:fluid_valve', 'create:fluid_tank', 'create:hose_pulley', 'create:portable_fluid_interface', 'create:item_drain']

// The mechanical pumps standing by a canal (block entities of its chunks: nothing is read block by block)
function wtlPumps(level, res) {
  const out = []
  for (let cx = (res.minX - WTL_PUMP_NEAR) >> 4; cx <= (res.minX + res.w + WTL_PUMP_NEAR) >> 4; cx++) {
    for (let cz = (res.minZ - WTL_PUMP_NEAR) >> 4; cz <= (res.minZ + res.l + WTL_PUMP_NEAR) >> 4; cz++) {
      if (!level.hasChunk(cx, cz)) continue
      level.getChunk(cx, cz).getBlockEntitiesPos().forEach(pos => {
        const x = pos.getX(), y = pos.getY(), z = pos.getZ()
        const b = level.getBlock(x, y, z)
        if (String(b.id) != 'create:mechanical_pump') return
        const d = WTL_FACING[String(b.properties.get('facing'))]
        const fits = s => { const id = String(level.getBlock(x + d[0] * s, y + d[1] * s, z + d[2] * s).id); return id == 'minecraft:water' || WTL_PIPES.indexOf(id) >= 0 }
        out.push({ x: x, y: y, z: z, turning: !!b.entity && Number(b.entity.getSpeed()) != 0, piped: !!d && fits(1) && fits(-1) })
      })
    }
  }
  return out
}

// state of a worksite: 'held' closed and fed, else the state of the scan, or 'stopped' / 'nopump'
function wtlMeasure(server, line) {
  const level = wtlLevel(server), heights = {}
  const res = wtlScan(line.x, line.z, wtlWet(level, heights))
  if (res.state == 'closed') {
    res.wall = res.wall.map(c => [c[0], c[1], heights[c[0] + ',' + c[1]]])
    let fed = wtlFed(res.wall, wtlPumps(level, res))
    res.status = fed == 'ok' ? 'held' : fed
  } else res.status = res.state
  return res
}

function wtlKeep(server, line, res) {
  wtlMem[line.id] = res
  if (!WtlGrid) return
  if (res.status == 'held') WtlGrid.set(WTL_DIM, line.id, res.minX, res.minZ, res.w, res.l, res.mask)
  else WtlGrid.remove(WTL_DIM, line.id)
}

// Is this column inside a worksite that holds? Read by the eruptions, the harvest, the spice sand and the ride.
function wtlAt(x, z) {
  return !!WtlGrid && Object.keys(wtlMem).some(id => wtlMem[id].status == 'held' && wtlInside(wtlMem[id], x, z))
}

// Still closed and fed? Only the canal cells and the pumps are read: the loop cannot open anywhere else.
// null: part of it is not loaded, the last answer stands
function wtlStill(server, res) {
  const level = wtlLevel(server), heights = {}, wet = wtlWet(level, heights)
  for (let i = 0; i < res.wall.length; i++) {
    let c = res.wall[i], w = wet(c[0], c[1])
    if (w === null) return null
    if (!w || heights[c[0] + ',' + c[1]] != c[2]) return false
  }
  return wtlFed(res.wall, wtlPumps(level, res)) == 'ok'
}

const wtlNear = (server, line, reach) => {
  const out = []
  server.players.forEach(p => { if (String(p.level.dimension) == WTL_DIM && Math.hypot(p.x - line.x, p.z - line.z) <= reach) out.push(p) })
  return out
}

const wtlHeading = (dx, dz) => TR('dir.' + ((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8))

// Particles for one player: the canal when it holds, the gap when it does not
function wtlShow(server, p, res) {
  const spots = []
  if (res.status == 'held' || res.status == 'stopped' || res.status == 'nopump') {
    let step = Math.max(1, Math.ceil(res.wall.length / 60))
    for (let i = 0; i < res.wall.length; i += step) {
      spots.push([res.status == 'held' ? 'minecraft:happy_villager' : 'minecraft:smoke', res.wall[i][0] + 0.5, res.wall[i][2] + 1.3, res.wall[i][1] + 0.5, 0.2, 3])
    }
  } else if (res.gap) {
    let y = wtlLevel(server).getHeight(WtlHM.MOTION_BLOCKING_NO_LEAVES, res.gap.x, res.gap.z)
    spots.push(['minecraft:flame', res.gap.x + 0.5, y + 2, res.gap.z + 0.5, 1.5, 60])
  }
  for (let t = 0; t < 5; t++) {
    server.scheduleInTicks(1 + t * 20, () => spots.forEach(q => server.runCommandSilent(
      `execute in ${WTL_DIM} run particle ${q[0]} ${q[1]} ${q[2]} ${q[3]} 0.1 ${q[4]} 0.1 0 ${q[5]} force ${p.username}`)))
  }
}

function wtlTell(server, p, line, res) {
  if (!WtlGrid) p.tell(TR('wtl.old_mod').color('red'))
  if (res.status == 'held') p.tell(TR('wtl.held', String(res.inside)).color('aqua'))
  else if (res.status == 'open' && res.gap) {
    let dx = res.gap.x - p.x, dz = res.gap.z - p.z
    p.tell(TR('wtl.open_at', String(Math.round(Math.hypot(dx, dz))), wtlHeading(dx, dz), String(res.gap.x), String(res.gap.z)).color('red'))
  } else p.tell(TR('wtl.state.' + res.status).color(res.status == 'unknown' ? 'gray' : 'red'))
  wtlShow(server, p, res)
}

// The gauge: a click puts it down on a new worksite or reads the one it stands in; sneaking takes it up
function wtlUse(server, p, x, z) {
  if (String(p.level.dimension) != WTL_DIM) { p.tell(TR('wtl.not_here').color('gray')); return }
  const lines = wtlLines(server)
  let line = lines.find(q => wtlInside(wtlMem[q.id], x, z) || Math.max(Math.abs(q.x - x), Math.abs(q.z - z)) <= 4) || null
  const mine = q => q.owner == String(p.username) || p.hasPermissions(2)
  if (p.isCrouching()) {
    if (!line || !mine(line)) { p.tell(TR(line ? 'wtl.not_yours' : 'wtl.none').color('gray')); return }
    wtlSave(server, lines.filter(q => q.id != line.id))
    delete wtlMem[line.id]
    if (WtlGrid) WtlGrid.remove(WTL_DIM, line.id)
    p.tell(TR('wtl.removed').color('gray'))
    return
  }
  if (!line) {
    if (lines.filter(q => q.owner == String(p.username)).length >= WTL_PER_PLAYER || lines.length >= WTL_TOTAL) {
      p.tell(TR('wtl.too_many', String(WTL_PER_PLAYER)).color('red'))
      return
    }
    line = { id: lines.reduce((a, q) => Math.max(a, q.id), 0) + 1, x: x, z: z, owner: String(p.username) }
    let first = wtlMeasure(server, line)
    if (first.status == 'onwater') { p.tell(TR('wtl.state.onwater').color('red')); return }
    lines.push(line)
    wtlSave(server, lines)
    wtlKeep(server, line, first)
    wtlTell(server, p, line, first)
    return
  }
  const res = wtlMeasure(server, line)
  wtlKeep(server, line, res)
  wtlTell(server, p, line, res)
}

function wtlWatch(server, look) {
  wtlLines(server).forEach(line => {
    const near = wtlNear(server, line, WTL_SEEN)
    if (!near.length) return
    const old = wtlMem[line.id]
    if (old && old.status == 'held') {
      if (wtlStill(server, old) !== false) return
    } else if (old && old.status != 'unknown' && look % WTL_RETRY) return
    const res = wtlMeasure(server, line)
    // part of a holding canal cannot be measured: keep what was known, do not call it open
    if (old && old.status == 'held' && res.status == 'unknown') return
    wtlKeep(server, line, res)
    const was = !!old && old.status == 'held', is = res.status == 'held'
    if (was && !is) near.forEach(p => { p.tell(TR('wtl.breach').color('red')); wtlTell(server, p, line, res) })
    else if (!was && is) near.forEach(p => p.tell(TR('wtl.closed_again').color('aqua')))
  })
}

ServerEvents.tick(e => {
  if (++wtlTicks % WTL_WATCH) return
  wtlWatch(e.server, wtlTicks / WTL_WATCH)
})

BlockEvents.rightClicked(e => {
  if (String(e.item.id) != 'dune:water_gauge' || String(e.hand) != 'MAIN_HAND') return
  wtlUse(e.server, e.player, wtlBlockX(e.block.x), wtlBlockX(e.block.z))
  e.cancel()
})

// Spice sand of a protected worksite is only sand: it breaks into sand, and counts for nobody
BlockEvents.broken('dunemm:spice_sand', e => {
  const b = e.block
  if (String(b.level.dimension) != WTL_DIM || !wtlAt(b.x, b.z)) return
  const creative = e.player && e.player.isCreative()
  b.set('minecraft:air')
  if (!creative) b.popItem('minecraft:sand')
  if (e.player) e.player.tell(TR('wtl.no_spice').color('gray'))
  e.cancel()
})

ServerEvents.recipes(e => {
  e.shapeless('dune:water_gauge', ['minecraft:stick', 'minecraft:copper_ingot', 'minecraft:clay_ball'])
})
