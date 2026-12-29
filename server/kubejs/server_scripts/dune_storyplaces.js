// The places of the story in real blocks: the rock of Buzzell (tools/place_buzzell.py, dune_storyplaces_data.js), the citadel of
// Junction (bks_junction) and the landed no-ship of Wallach IX (no_ship). The missions find them as they find any building; here the
// point is moved from the corner of the chunk to the real spot, read from the box and the turn of the structure, once, when the
// mission starts (the run keeps it in the save). In a world without the place, the old point stays.

const STP_CHUNK = Java.loadClass('net.minecraft.world.level.chunk.status.ChunkStatus')

// what a step of a mission needs, kept up to date from the running mission (dune_ops.js calls stpTick before anything)
const STP_LIVE = { rock: null, ship: null }
const STP_MARGIN = 64       // how far around the rock a point still means the rock (waves come from 26 to 34 blocks away)
const STP_SHIP_SPOT = [20, 35], STP_JUNCTION_SPOT = [24, 30]

// The box of the first piece of a structure and its quarter turns (0 to 3, clockwise), or null. Only the start of the chunk is
// read: for ground not made yet, that is as far as the world generator goes.
function stpStart(s, name, at) {
  try {
    let level = s.getLevel(at.dim), keys = level.registryAccess().registryOrThrow(ArkRegistries.STRUCTURE)
    let starts = level.getChunk(at.x >> 4, at.z >> 4, STP_CHUNK.STRUCTURE_STARTS).getAllStarts(), found = null
    starts.entrySet().forEach(entry => {
      if (found || String(keys.getKey(entry.getKey())) != 'dune:' + name || !entry.getValue().isValid()) return
      let piece = entry.getValue().getPieces().get(0), b = piece.getBoundingBox()
      let turn = String(piece.getRotation()).toLowerCase()
      let rot = turn.indexOf('counter') >= 0 ? 3 : turn.indexOf('180') >= 0 ? 2 : turn.indexOf('90') >= 0 ? 1 : 0
      found = { box: [Number(b.minX()), Number(b.minY()), Number(b.minZ()), Number(b.maxX()), Number(b.maxY()), Number(b.maxZ())], rot: rot }
    })
    return found
  } catch (err) { console.warn('story place ' + name + ' not read: ' + err) }
  return null
}

// a point of the template (x east, z south, as saved) in the world
function stpAt(start, lx, lz) {
  let b = start.box
  if (start.rot == 1) return [b[3] - lz, b[2] + lx]
  if (start.rot == 2) return [b[3] - lx, b[5] - lz]
  if (start.rot == 3) return [b[0] + lz, b[5] - lx]
  return [b[0] + lx, b[2] + lz]
}

function stpMove(at, start, local) {
  let w = stpAt(start, local[0], local[1])
  at.x = w[0]
  at.z = w[1]
}

// Called by opsPlaces (dune_ops.js) for every place, after the search for its building
function stpPlace(s, places, name, def) {
  if (!def.stp) return
  let at = places[name], start = null
  if (def.stp == 'strand') {
    let keep = places[def.from]
    if (!keep || !keep.rock) return                     // no rock: drawn from the old keep, as before
    places[name] = { dim: keep.dim, x: 0, z: 0, reach: def.reach, rock: keep.rock }
    stpMove(places[name], keep.rock, STP_ROCK.strand)
    return
  }
  if (!at) return
  start = stpStart(s, def.find, at)
  if (!start) return                                    // the stand-in of the place (def.or), or an older world
  if (def.stp == 'rock') {
    at.rock = start
    at.reach = def.reach
    stpMove(at, start, STP_ROCK.post)
  } else if (def.stp == 'junction') stpMove(at, start, STP_JUNCTION_SPOT)
  else if (def.stp == 'ship') {
    at.ship = start
    stpMove(at, start, STP_SHIP_SPOT)
    at.scene = 'e5_ship'                                // the ship is there: no ship of plain blocks beside it (opsScene)
  }
}

function stpTick(run) {
  let places = Object.keys(run.places).map(k => run.places[k])
  let rock = places.filter(p => p && p.rock)[0], ship = places.filter(p => p && p.ship)[0]
  STP_LIVE.rock = rock ? { dim: rock.dim, start: rock.rock } : null
  STP_LIVE.ship = ship ? { dim: ship.dim, start: ship.ship } : null
}

const stpIn = (start, x, z, margin) => x >= start.box[0] - margin && x <= start.box[3] + margin && z >= start.box[2] - margin && z <= start.box[5] + margin
const stpOnRock = at => !!(STP_LIVE.rock && at.dim == STP_LIVE.rock.dim && stpIn(STP_LIVE.rock.start, at.x, at.z, STP_MARGIN))

// opsSpot (dune_ops.js) asks here first: around the rock, people, loads and soldiers only ever stand on its dry open ground
function stpSpot(s, at, spread, taken, pick) {
  if (!stpOnRock(at)) return null
  let start = STP_LIVE.rock.start
  let free = c => !(c[0] == at.x + 2 && c[1] == at.z + 2) && !(taken || []).some(t => t[0] == c[0] && t[2] == c[1])
  let all = STP_ROCK.dry.map(d => stpAt(start, d[0], d[1])).filter(free)
  let near = all.filter(c => Math.abs(c[0] - at.x) <= spread && Math.abs(c[1] - at.z) <= spread)
  if (!near.length) near = all.sort((a, b) => Math.hypot(a[0] - at.x, a[1] - at.z) - Math.hypot(b[0] - at.x, b[1] - at.z)).slice(0, 8)
  let spots = near.map(c => {
    let y = opsLoaded(s, { dim: at.dim, x: c[0], z: c[1] }) ? opsHigh(s, at, c[0], c[1]) : start.box[1] + STP_ROCK.ground
    return [c[0], y, c[1]]
  })
  return pick ? pick(spots) : spots[Math.floor(Math.random() * spots.length)]
}

// a soldier called under the hull of the ship would stand on its roof: beside it instead
function stpBeside(at, x, z) {
  let ship = STP_LIVE.ship
  if (!ship || at.dim != ship.dim || !stpIn(ship.start, x, z, 1)) return null
  let b = ship.start.box
  let edges = [[b[0] - 3, z], [b[3] + 3, z], [x, b[2] - 3], [x, b[5] + 3]]
  return edges.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0]
}

// Once for each step on the rock: there is no road to it
function stpNotice(s, run, at, players) {
  if (!at.rock || run.stpTold == run.step) return
  run.stpTold = run.step
  if (players.some(p => String(p.level.dimension) == at.dim && stpIn(at.rock, p.x, p.z, 0))) return
  s.tell(TR('stp.boat').color('yellow'))
}

// ---------- the sea around the rock ----------
// The rock is looked for once in the life of the world (a search is slow) and kept; no dive of dune_sea.js is drawn against it
const STP_SEA_ROOM = 160
let stpRockPlace = null
function stpRock(s) {
  if (stpRockPlace) return stpRockPlace
  let saved = String(s.persistentData.getString('dune_stp_rock') || '')
  if (!saved) {
    let port = DV_PLANETS.caladan
    saved = JSON.stringify(opsFind(s, 'buzzell_rock', port.x, port.z, port.dim) || {})
    s.persistentData.putString('dune_stp_rock', saved)
  }
  stpRockPlace = JSON.parse(saved)
  return stpRockPlace
}
const stpSeaRoom = (s, x, z) => {
  let rock = stpRock(s)
  return rock.x === undefined || Math.hypot(rock.x - x, rock.z - z) > STP_SEA_ROOM
}

// ---------- those who live there ----------
const STP_SOMEBODY = (job, name, skin) => `summon dune_creatures:atreides_trooper ~ ~ ~ {Tags:["${job}_npc"],PersistenceRequired:1b,` +
  `CustomName:'{"translate":"${name}"${skin ? `,"insertion":"${skin}"` : ''}}'}`
const STP_FOLK = {
  stp_folk: STP_SOMEBODY('stp_folk', 'dune.stp.sister', ''),
  stp_weigher: STP_SOMEBODY('stp_weigher', 'dune.errant.weigher', 'dune:errants/weigher')
}
function stpWake(s, p) {
  Object.keys(STP_FOLK).forEach(tag => {
    let at = `execute at ${p.username} as @e[type=marker,distance=..48,tag=${tag}] at @s run `
    s.runCommandSilent(at + STP_FOLK[tag])
    s.runCommandSilent(at + 'kill @s')
  })
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 40 != 23) return
  joueurs(e.server).forEach(p => {
    let dim = String(p.level.dimension)
    if (dim == DV_PLANETS.caladan.dim || dim == DV_PLANETS.wallach.dim) stpWake(e.server, p)
  })
})
