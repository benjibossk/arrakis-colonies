// Green Arrakis, the dream of Liet: mesquite planted on the rocksand and water stored at its foot turn a region of
// 96 blocks green. Moss spreads over the sand around the trees, and the spice grows rarer there: fewer spice blows
// (dune_survival.js) and no harvest patrol (dune_storms.js). The sun drinks the water every day, so a region left
// alone turns back into desert. Three stages, at most GREEN_CELLS regions, a few blocks placed every five seconds.
// Kept in server.persistentData 'dune_green': {day, cells: {"x,z": {p: trees, w: water, m: best stage, c: moss}}}.

const GREEN_SIZE = 96
const GREEN_STAGES = [[0, 0], [3, 3], [6, 10], [10, 20]]    // trees and water of each stage
const GREEN_MOSS = [0, 24, 56, 96]                           // carpets of moss around the trees, by stage
const GREEN_TREES = 16, GREEN_WATER = 40, GREEN_CELLS = 64
const GREEN_GROUND = ['minecraft:sand', 'dunemm:rocksand']
const GREEN_NEAR = 128                                       // the moss moves while somebody is this close

let greenRaw = null, greenMem = null
function greenData(server) {
  let raw = String(server.persistentData.getString('dune_green'))
  if (raw !== greenRaw) {
    greenRaw = raw
    greenMem = raw ? JSON.parse(raw) : { day: 0, cells: {} }
  }
  return greenMem
}
function greenSave(server) {
  greenRaw = JSON.stringify(greenMem)
  server.persistentData.putString('dune_green', greenRaw)
}
const greenKey = (x, z) => Math.floor(x / GREEN_SIZE) + ',' + Math.floor(z / GREEN_SIZE)
function greenOf(cell) {
  if (!cell) return 0
  let stage = 0
  for (let i = 1; i < GREEN_STAGES.length; i++) if (cell.p.length >= GREEN_STAGES[i][0] && cell.w >= GREEN_STAGES[i][1]) stage = i
  return stage
}
// Stage of the region at x, z of Arrakis, 0 = desert
function greenStage(server, x, z) {
  // the region the group chose with the network of Kynes is one stage greener (dune_network.js)
  return Math.min(3, greenOf(greenData(server).cells[greenKey(x, z)]) + (typeof netGreen == 'function' ? netGreen(server, x, z) : 0) + (typeof rlyGreen == 'function' ? rlyGreen(server, x, z) : 0))
}

function greenCell(server, x, z) {
  const data = greenData(server), key = greenKey(x, z)
  if (!data.cells[key] && Object.keys(data.cells).length < GREEN_CELLS) data.cells[key] = { p: [], w: 0, m: 0, c: [] }
  return data.cells[key]
}

function greenTell(p, cell) {
  const stage = greenOf(cell), next = GREEN_STAGES[Math.min(3, stage + 1)]
  p.tell(TR('green.status', String(stage), String(cell.p.length), String(next[0]), String(cell.w), String(next[1])).color(stage > 0 ? 'green' : 'gray'))
}

// After a tree or a literjon: news of a new stage, and the thanks of the Fremen for the first time it is reached
function greenGrown(server, p, cell, before) {
  const stage = greenOf(cell)
  if (stage > before) {
    server.players.forEach(q => {
      if (String(q.level.dimension) == 'dune:arrakis' && Math.hypot(q.x - p.x, q.z - p.z) < 256) q.tell(TR('green.up.' + stage).color('green'))
    })
    if (stage > cell.m) { cell.m = stage; addRep(p, 4, 'green', 'fremen') }
    soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.moss.place', 'block', 1, 0.8)
  }
  greenSave(server)
  greenTell(p, cell)
}

// Water poured into the ground of the region; also the reward of the first green land (dune_acts.js)
function greenWater(server, p, x, z, litres) {
  const cell = greenCell(server, x, z)
  if (!cell) { p.tell(TR('green.too_many').color('red')); return false }
  if (cell.w >= GREEN_WATER) { p.tell(TR('green.full').color('gray')); return false }
  const before = greenOf(cell)
  cell.w = Math.min(GREEN_WATER, cell.w + litres)
  greenGrown(server, p, cell, before)
  return true
}

// the sapling of dunemm only holds on rocksand, under the sky it grows
BlockEvents.placed('dunemm:mesquite_sapling', e => {
  const p = e.player, b = e.block
  if (p == null || String(p.level.dimension) != 'dune:arrakis' || !b.canSeeSky) return
  const cell = greenCell(p.server, b.x, b.z)
  if (!cell) return
  if (cell.p.length >= GREEN_TREES || cell.p.some(t => t[0] == b.x && t[1] == b.y && t[2] == b.z)) return
  const before = greenOf(cell)
  cell.p.push([b.x, b.y, b.z])
  greenGrown(p.server, p, cell, before)
})

BlockEvents.rightClicked(e => {
  const p = e.player
  if (String(e.hand) != 'MAIN_HAND' || String(e.item.id) != 'dune:literjon' || !greenTreeId(String(e.block.id))) return
  if (String(p.level.dimension) != 'dune:arrakis') return
  if (greenWater(p.server, p, e.block.x, e.block.z, 1) && !p.isCreative()) e.item.count--
  e.cancel()
})

// ---------- the days ----------
// The desert of the third era (dune_eras_engine.js): 'green' once the qanats are mended, 'kept' once they are broken, else ''
const greenDesert = server => eraChoice(eraLoad(server), 'desert')
// Water a region loses a day: the qanats spare the wide ones, the open desert takes one more everywhere
const greenThirst = (stage, desert) => desert == 'green' ? 1 : (stage >= 2 ? 2 : 1) + (desert == 'kept' ? 1 : 0)
// The stage that keeps the spice away: with the desert kept, the worms come back one stage closer
const greenBlow = (server, x, z) => Math.max(0, greenStage(server, x, z) - (greenDesert(server) == 'kept' ? 1 : 0) + (typeof quotaEra == 'function' ? quotaGreen(quotaEra(server)) : 0))
// What still stands as a tree of a region: mesquite, or the trunk of a date palm (dune_wikidesert_plants.js)
const greenTreeId = id => id.indexOf('mesquite') >= 0 || id == 'minecraft:jungle_log'
// The sun takes one literjon a day, two from a region that is already green enough to sweat; dead trees are struck off
function greenDay(server) {
  const data = greenData(server), lvl = server.getLevel('dune:arrakis'), desert = greenDesert(server)
  Object.keys(data.cells).forEach(key => {
    let cell = data.cells[key], before = greenOf(cell)
    cell.p = cell.p.filter(t => !lvl.hasChunk(t[0] >> 4, t[2] >> 4) || greenTreeId(String(lvl.getBlock(t[0], t[1], t[2]).id)))
    cell.w = Math.max(0, cell.w - greenThirst(before, desert))
    if (greenOf(cell) < before) {
      let at = key.split(',')
      server.players.forEach(q => {
        if (String(q.level.dimension) == 'dune:arrakis' && Math.hypot(q.x - (Number(at[0]) + 0.5) * GREEN_SIZE, q.z - (Number(at[1]) + 0.5) * GREEN_SIZE) < 256) q.tell(TR('green.down').color('yellow'))
      })
    }
    // a region with nothing left is forgotten once its moss is gone
    if (cell.p.length == 0 && cell.w == 0 && cell.c.length == 0) delete data.cells[key]
  })
  greenSave(server)
}

// ---------- the moss ----------
// Only on bare sand under the sky, outside colonies and claims; only our own carpets are ever taken back
function greenFree(lvl, x, z) {
  if (typeof sgeHolds == 'function' && sgeHolds(lvl.getServer(), x, z, 8)) return false // dune_siege.js
  const claims = ImmClaims.api().isManagerLoaded() ? ImmClaims.api().getManager() : null
  const pos = new $Pos(x, 64, z)
  return ImmColonies.getInstance().getColonyByPosFromWorld(lvl, pos) == null && (claims == null || claims.getChunk(new ImmChunkPos(lvl, pos)) == null)
}
function greenMossTick(server, lvl, cell) {
  const want = GREEN_MOSS[greenOf(cell)]
  if (cell.c.length > want) {
    let gone = 0
    for (let i = cell.c.length - 1; i >= 0 && gone < 8 && cell.c.length > want; i--) {
      let m = cell.c[i]
      if (!lvl.hasChunk(m[0] >> 4, m[2] >> 4)) continue
      deepRun(server, `execute if block ${m[0]} ${m[1]} ${m[2]} minecraft:moss_carpet run setblock ${m[0]} ${m[1]} ${m[2]} minecraft:air`)
      cell.c.splice(i, 1)
      gone++
    }
    return gone > 0
  }
  if (cell.c.length >= want || cell.p.length == 0) return false
  let placed = 0
  for (let i = 0; i < 40 && placed < 4 && cell.c.length < want; i++) {
    let t = cell.p[Math.floor(Math.random() * cell.p.length)]
    // one time in eight a new tuft near a tree, otherwise the moss creeps from a tree or from a carpet: patches, not confetti
    let far = Math.random() < 0.125, from = far || cell.c.length == 0 || Math.random() < 0.3 ? t : cell.c[Math.floor(Math.random() * cell.c.length)]
    let r = far ? 5 : 1
    let x = from[0] + Math.floor(Math.random() * (2 * r + 1)) - r, z = from[2] + Math.floor(Math.random() * (2 * r + 1)) - r
    if (!cell.p.some(q => Math.abs(q[0] - x) <= 8 && Math.abs(q[2] - z) <= 8)) continue
    if (greenKey(x, z) != greenKey(t[0], t[2]) || !lvl.hasChunk(x >> 4, z >> 4)) continue
    let y = lvl.getHeight(HM.MOTION_BLOCKING_NO_LEAVES, x, z)
    if (String(lvl.getBlock(x, y, z).id) != 'minecraft:air' || GREEN_GROUND.indexOf(String(lvl.getBlock(x, y - 1, z).id)) < 0 || !greenFree(lvl, x, z)) continue
    deepRun(server, `setblock ${x} ${y} ${z} minecraft:moss_carpet keep`)
    cell.c.push([x, y, z])
    placed++
  }
  return placed > 0
}

ServerEvents.tick(e => {
  const server = e.server
  if (server.tickCount % 100 != 37 || server.players.size() == 0) return
  const data = greenData(server)
  const day = Math.floor(Number(server.overworld().time) / 24000) + 1
  if (day != data.day) {
    // days slept through or skipped count, five at most
    for (let n = data.day == 0 ? 0 : Math.max(0, Math.min(5, day - data.day)); n > 0; n--) greenDay(server)
    data.day = day
    greenSave(server)
  }
  const here = stormPlayers(server)
  if (here.length == 0) return
  const lvl = server.getLevel('dune:arrakis')
  let moved = false
  Object.keys(data.cells).forEach(key => {
    let at = key.split(','), x = (Number(at[0]) + 0.5) * GREEN_SIZE, z = (Number(at[1]) + 0.5) * GREEN_SIZE
    if (here.some(p => Math.abs(p.x - x) < GREEN_NEAR && Math.abs(p.z - z) < GREEN_NEAR)) moved = greenMossTick(server, lvl, data.cells[key]) || moved
  })
  if (moved) greenSave(server)
})

// /dune_green: the region underfoot. Operators: set it to a stage, pass a day, forget everything
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const op = s => s.hasPermission(2)
  const later = fn => c => {
    const s = c.source.server, p = c.source.player
    if (!p) return 0
    s.scheduleInTicks(1, () => fn(s, p))
    return 1
  }
  e.register(C.literal('dune_green').executes(later((s, p) => {
    const cell = greenData(s).cells[greenKey(p.x, p.z)]
    if (String(p.level.dimension) != 'dune:arrakis' || !cell) p.tell(TR('green.none').color('gray'))
    else greenTell(p, cell)
  }))
    .then(C.literal('stage').requires(op).then(C.argument('stage', A.INTEGER.create(e)).executes(c => {
      const s = c.source.server, p = c.source.player, want = Math.max(0, Math.min(3, A.INTEGER.getResult(c, 'stage')))
      if (!p) return 0
      s.scheduleInTicks(1, () => {
        const cell = greenCell(s, p.x, p.z)
        if (!cell) return
        // missing trees are counted on the spot where the operator stands, the next day strikes them off
        while (cell.p.length < GREEN_STAGES[want][0]) cell.p.push([Math.floor(p.x) + cell.p.length % 5 - 2, Math.floor(p.y), Math.floor(p.z) + Math.floor(cell.p.length / 5) - 1])
        cell.p.length = GREEN_STAGES[want][0]
        cell.w = GREEN_STAGES[want][1]
        greenSave(s)
        greenTell(p, cell)
      })
      return 1
    })))
    .then(C.literal('day').requires(op).executes(later((s, p) => { greenDay(s); p.tell(TR('green.day').color('gray')) })))
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      const lvl = s.getLevel('dune:arrakis'), cells = greenData(s).cells
      // moss in chunks that are not loaded stays listed, and goes when somebody comes back
      Object.keys(cells).forEach(key => {
        let cell = cells[key]
        cell.p = []
        cell.w = 0
        cell.m = 0
        while (cell.c.length > 0 && greenMossTick(s, lvl, cell)) {}
        if (cell.c.length == 0) delete cells[key]
      })
      greenSave(s)
      p.tell(TR('green.reset').color('gray'))
    }))))
})
