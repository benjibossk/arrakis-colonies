// The two Create trains of the film places: the hanging tram of Giedi Prime and the ore train of Ix (data:
// dune_trains_data.js, written by tools/gen_trains.py). Closed until /dune_trains on: the places are generated with
// their cars as plain blocks. Open, the line of a place a player stands near is laid again (a rail placed by a
// structure has no track graph), a station is set, the cars are glued and Create assembles them.
const TrnCreate = Java.loadClass('com.simibubi.create.Create')
const TrnUUID = Java.loadClass('java.util.UUID')
const TrnChunkPos = Java.loadClass('net.minecraft.world.level.ChunkPos')
const TRN_FACINGS = ['north', 'east', 'south', 'west']
const trnBusy = {}

const trnOpen = s => s.persistentData.getInt('trn_open') == 1
const trnLoad = s => { let t = String(s.persistentData.getString('trn_lines')); return t ? JSON.parse(t) : {} }
const trnSave = (s, all) => s.persistentData.putString('trn_lines', JSON.stringify(all))
const trnLine = name => TRN_LINES.find(l => l.name == name)

// a vector of the template, turned as the structure was (rot: quarter turns clockwise, as stpAt)
function trnVec(rot, v) {
  if (rot == 1) return [-v[2], v[1], v[0]]
  if (rot == 2) return [-v[0], v[1], -v[2]]
  if (rot == 3) return [v[2], v[1], -v[0]]
  return [v[0], v[1], v[2]]
}

function trnState(rot, state) {
  if (!rot) return state
  let out = state.replace(/facing=(north|east|south|west)/, (m, f) => 'facing=' + TRN_FACINGS[(TRN_FACINGS.indexOf(f) + rot) % 4])
  if (rot % 2 == 0) return out
  return out.replace(/axis=([xz])/, (m, a) => 'axis=' + (a == 'x' ? 'z' : 'x')).replace(/shape=([xz])o/, (m, a) => 'shape=' + (a == 'x' ? 'z' : 'x') + 'o')
}

function trnAt(start, p) {
  let w = stpAt(start, p[0], p[2])
  return [w[0], start.box[1] + p[1], w[1]]
}

const trnPos = p => new ArkPos(p[0], p[1], p[2])
const trnIdAt = (level, p) => String(level.getBlock(p[0], p[1], p[2]).id)
const trnIdOf = state => state.split('[')[0]
const trnRun = (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`)
const trnSet = (s, dim, p, state) => trnRun(s, dim, `setblock ${p[0]} ${p[1]} ${p[2]} ${state}`)

function trnLoaded(level, box) {
  for (let x = box[0]; x < box[3] + 16; x += 16) for (let z = box[2]; z < box[5] + 16; z += 16)
    if (!level.isPositionEntityTicking(new ArkPos(Math.min(x, box[3]), box[1], Math.min(z, box[5])))) return false
  return true
}

function trnTrain(rec) {
  return rec.train ? TrnCreate.RAILWAYS.trains.get(TrnUUID.fromString(rec.train)) : null
}

function trnSay(s, key, name, extra) {
  console.info('[trains] ' + key + ' ' + name + (extra ? ' ' + extra : ''))
  s.players.forEach(p => { if (p.hasPermissions(2)) p.tell(TR('trn.' + key, name, extra).color(key == 'built' || key == 'removed' ? 'gray' : 'gold')) })
}

// the box of one glue entity: centred on the summon point in x and z, above it in y
function trnGlue(s, dim, a, b) {
  let lo = [0, 1, 2].map(i => Math.min(a[i], b[i])), size = [0, 1, 2].map(i => Math.abs(a[i] - b[i]) + 1)
  trnRun(s, dim, `kill @e[type=create:super_glue,x=${lo[0]},y=${lo[1]},z=${lo[2]},dx=${size[0] - 1},dy=${size[1] - 1},dz=${size[2] - 1}]`)
  if (a.length) trnRun(s, dim, `summon create:super_glue ${lo[0] + size[0] / 2} ${lo[1]} ${lo[2] + size[2] / 2} {From:[0.0d,0.0d,0.0d],To:[${size[0]}.0d,${size[1]}.0d,${size[2]}.0d]}`)
}

function trnBuild(s, key) {
  let all = trnLoad(s), rec = all[key]
  if (!rec || trnBusy[key] || trnTrain(rec)) return
  let line = trnLine(rec.name), level = s.getLevel(rec.dim), start = { box: rec.box, rot: rec.rot }
  if (!trnLoaded(level, rec.box)) return
  let rails = line.track.map(c => ({ p: trnAt(start, c), st: trnState(rec.rot, c[3]) }))
  // a place generated before the train (or whose rail was taken away) is left as it is
  if (rails.filter(c => trnIdAt(level, c.p) == trnIdOf(c.st)).length * 2 < rails.length) {
    if (!rec.old) { rec.old = 1; trnSave(s, all); trnSay(s, 'old', rec.name) }
    return
  }
  trnBusy[key] = 1
  rails.forEach(c => trnSet(s, rec.dim, c.p, 'minecraft:air'))
  rails.forEach(c => trnSet(s, rec.dim, c.p, c.st))
  line.cars.forEach(car => car.blocks.forEach(c => {
    // only the missing blocks: a chest keeps what it holds, and what a player put there stays
    let p = trnAt(start, c)
    // the desks are laid again in any case: a tram generated before 30/12 has a single one, turned the wrong way
    if (trnIdAt(level, p) == 'minecraft:air' || c[3].indexOf('create:controls') == 0) trnSet(s, rec.dim, p, trnState(rec.rot, c[3]))
  }))
  let station = trnAt(start, line.station.at), aim = trnVec(rec.rot, line.station.target), way = trnVec(rec.rot, line.station.way)
  trnSet(s, rec.dim, station, 'minecraft:air')
  trnSet(s, rec.dim, station, `create:track_station{TargetTrack:[I;${aim[0]},${aim[1]},${aim[2]}],TargetDirection:${way[0] + way[2] > 0 ? 1 : 0}b}`)
  s.scheduleInTicks(20, () => {
    line.cars.forEach(car => trnGlue(s, rec.dim, trnAt(start, car.box.slice(0, 3)), trnAt(start, car.box.slice(3, 6))))
    s.scheduleInTicks(5, () => {
      delete trnBusy[key]
      let now = trnLoad(s), here = now[key]
      if (!here) return
      let why = 'no station'
      try {
        let be = level.getBlockEntity(trnPos(station)), before = []
        TrnCreate.RAILWAYS.trains.keySet().forEach(k => before.push(String(k)))
        be.refreshAssemblyInfo()
        be.assemble(TrnUUID.randomUUID())
        TrnCreate.RAILWAYS.trains.keySet().forEach(k => { if (before.indexOf(String(k)) < 0) here.train = String(k) })
        why = String(be.saveWithoutMetadata(level.registryAccess()).getString('LastException'))
      } catch (err) { why = String(err) }
      trnSave(s, now)
      if (here.train) trnSay(s, 'built', rec.name)
      else trnSay(s, 'failed', rec.name, why)
    })
  })
}

// Takes the train of one line back into blocks. Only at its station: elsewhere it may carry a player's goods far
// from here, so it is left alone and reported. True when nothing runs on that line any more.
function trnUnbuild(s, rec) {
  let line = trnLine(rec.name), level = s.getLevel(rec.dim), start = { box: rec.box, rot: rec.rot }
  let station = trnAt(start, line.station.at), train = trnTrain(rec)
  if (train) {
    let done = false
    try {
      let be = level.getBlockEntity(trnPos(station))
      if (be && trnLoaded(level, rec.box) && train.getCurrentStation() != null && String(train.getCurrentStation().id) == String(be.getStation().id))
        done = train.disassemble(be.getAssemblyDirection(), trnPos(trnAt(start, [0, 1, 2].map(i => line.station.at[i] + line.station.target[i]))).above())
    } catch (err) { console.warn('[trains] ' + rec.name + ': ' + err) }
    if (!done) return false
    trnSay(s, 'removed', rec.name)
  }
  if (level.getBlockEntity(trnPos(station)) && trnIdAt(level, station) == 'create:track_station') trnSet(s, rec.dim, station, 'minecraft:air')
  return true
}

// every train place around a player, from the structure references of the chunks next to them
function trnSeen(s, level, x, z) {
  let dim = String(level.dimension), all = trnLoad(s), keys = level.registryAccess().registryOrThrow(ArkRegistries.STRUCTURE)
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    let refs = level.getChunk((x >> 4) + dx, (z >> 4) + dz, STP_CHUNK.STRUCTURE_REFERENCES).getAllReferences()
    refs.entrySet().forEach(entry => {
      let id = String(keys.getKey(entry.getKey())), name = id.indexOf('dune:') == 0 ? id.substring(5) : ''
      if (!trnLine(name)) return
      entry.getValue().toLongArray().forEach(chunk => {
        let at = { dim: dim, x: TrnChunkPos.getX(chunk) * 16, z: TrnChunkPos.getZ(chunk) * 16 }
        let key = name + '@' + dim + ':' + at.x + ',' + at.z
        if (all[key]) return
        let start = stpStart(s, name, at)
        if (!start) return
        all[key] = { name: name, dim: dim, box: start.box, rot: start.rot, train: '' }
        trnSave(s, all)
      })
    })
  }
}

function trnWake(s, here) {
  // where the command was given, for a console or a command block beside a line
  if (here) trnSeen(s, here.level, here.x, here.z)
  s.players.forEach(p => trnSeen(s, p.level, Math.floor(p.x), Math.floor(p.z)))
  let all = trnLoad(s)
  Object.keys(all).forEach(key => {
    // a line is assembled once: a train taken apart or destroyed comes back with /dune_trains reset
    if (!all[key].tried && trnLoaded(s.getLevel(all[key].dim), all[key].box)) {
      all[key].tried = 1
      trnSave(s, all)
      trnBuild(s, key)
      all = trnLoad(s)
    }
  })
}

ServerEvents.tick(e => {
  const s = e.server
  if (s.tickCount % 100 != 57 || !trnOpen(s)) return
  trnWake(s)
})

function trnSwitch(s, mode, here) {
  let all = trnLoad(s), back = 0
  if (mode != 'on') {
    s.persistentData.putInt('trn_open', 0)
    Object.keys(all).forEach(key => {
      if (trnUnbuild(s, all[key])) { all[key].train = ''; delete all[key].tried; delete all[key].old }
      else { back++; trnSay(s, 'away', all[key].name) }
    })
  } else Object.keys(all).forEach(key => { if (!trnTrain(all[key])) { all[key].train = ''; delete all[key].tried; delete all[key].old } })
  trnSave(s, all)
  if (mode == 'off') return
  s.scheduleInTicks(mode == 'reset' ? 40 : 1, () => {
    s.persistentData.putInt('trn_open', 1)
    trnWake(s, here)
  })
}

ServerEvents.commandRegistry(e => {
  const { commands: Commands } = e
  const set = (ctx, mode) => {
    const s = ctx.source.server, src = ctx.source
    const here = { level: src.level, x: Math.floor(src.position.x()), z: Math.floor(src.position.z()) }
    // next tick: a command run from inside a command is not executed
    s.scheduleInTicks(1, () => trnSwitch(s, mode, here))
    ctx.source.sendSystemMessage(TR(mode == 'off' ? 'trn.closed' : 'trn.open').color(mode == 'off' ? 'gray' : 'green'))
    return 1
  }
  e.register(Commands.literal('dune_trains').requires(src => src.hasPermission(2))
    .then(Commands.literal('on').executes(ctx => set(ctx, 'on')))
    .then(Commands.literal('off').executes(ctx => set(ctx, 'off')))
    .then(Commands.literal('reset').executes(ctx => set(ctx, 'reset'))))
})
