// Shared operations in the game ("missions"): the card, the places, the checks, the times, the commands.
// The rules and the data are in dune_ops_engine.js (tested by tools/test_ops.js).
// Saved in persistentData 'dune_ops' { run, num, done, owed, trash, dims }, finished runs in 'dune_ops_history'. Soldiers only live in the world:
// after a restart those of the former session are discarded and the step puts back what is still to beat.

const OPS_SESSION = 'dops' + Math.floor(Math.random() * 1e9)
const OPS_GIEDI = 'dune:giedi_prime', OPS_ARRAKIS = 'dune:arrakis'
const OPS_BAR = 'dune:mission'
const OPS_AT_HAND = 16, OPS_BUILD = 12, OPS_WAKE = 64, OPS_HISTORY = 12
const opsMem = { ready: {}, last: 0, seen: {}, confirm: {}, empty: 0, clock: 0 }

// ---------- saved data ----------
function opsLoad(s) {
  let raw = String(s.persistentData.getString('dune_ops') || '')
  if (raw == '') return { run: null, num: 0, done: {}, owed: {} }
  let data = JSON.parse(raw), at = data.run ? data.run.places : null
  if (at && at.cave && !at.halt_a) Object.assign(at, opsRoute(at.post, at.cave, 1)) // a mission begun before the halts
  return data
}
const opsSave = (s, data) => s.persistentData.putString('dune_ops', JSON.stringify(data))
const opsHistory = s => JSON.parse(String(s.persistentData.getString('dune_ops_history') || '') || '[]')
const opsLive = data => !!data.run && data.run.state == 'run'
const opsRunTag = run => 'dopr' + run.num
const opsCmd = (s, dim, cmd) => s.runCommandSilent(`execute in ${dim} run ${cmd}`)
const opsFar = (p, at) => String(p.level.dimension) == at.dim ? Math.hypot(p.x - at.x, p.z - at.z) : 1e9
const opsAlive = s => joueurs(s).filter(p => p.isAlive())
// a block of the script is struck: said once in three seconds, however often the player strikes
const OPS_HANDS = {}
function opsHandsOff(p, key) {
  if (!p) return
  // a refused block: the client believes it is gone from the hand
  if (p.inventoryMenu) p.server.scheduleInTicks(1, () => p.inventoryMenu.sendAllDataToRemote())
  let who = String(p.uuid), now = Date.now()
  if (OPS_HANDS[who] !== undefined && now - OPS_HANDS[who] < 3000) return
  OPS_HANDS[who] = now
  p.tell(TR(key).color('red'))
}
const opsLoaded = (s, at) => s.getLevel(at.dim).isLoaded(new FrontPos(at.x, 64, at.z))
const opsHigh = (s, at, x, z) => Number(s.getLevel(at.dim).getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
// the point of a structure is one of its corners: give it room
const opsWide = place => place == 'sietch' || place.indexOf('station') == 0 || !!(OPS_PLACES[place] && OPS_PLACES[place].find)
// run: a place read from the real blocks has its own reach (dune_storyplaces.js)
const opsReach = (step, run) => step.radius || (run && run.places[step.place] && run.places[step.place].reach) || (opsWide(step.place) ? 40 : OPS_AT_HAND)
const opsHunt = run => !!OPS[run.id].hunt
const opsPlanet = dim => Object.keys(DV_PLANETS).filter(k => DV_PLANETS[k].dim == dim)[0]
const opsName = run => TR('op.' + run.id + '.name')
const opsStepName = (run, step) => TR('op.' + run.id + '.step.' + step)

// ---------- the places ----------
// cells of the structure grid searched around a point (270 to 610 blocks each): farther is too far to walk, and every
// cell looked at costs the server a chunk
const OPS_SEARCH = 8
// The game looks cell by cell and gives the first cell that has one, not the nearest: with within, a place found
// farther than that is looked for again from eight points around, until one is within reach.
function opsFind(s, name, x, z, dim, within) {
  let at = opsFindFirst(s, name, x, z, dim), far = p => Math.hypot(p.x - x, p.z - z)
  if (!within || !at || far(at) <= within) return at
  let half = Math.floor(within / 2)
  for (let i = 0; i < 9 && far(at) > within; i++) {
    let next = i == 4 ? null : opsFindFirst(s, name, x + (i % 3 - 1) * half, z + (Math.floor(i / 3) - 1) * half, dim)
    if (next && far(next) < far(at)) at = next
  }
  return at
}
function opsFindFirst(s, name, x, z, dim) {
  try {
    let at = s.getLevel(dim || OPS_ARRAKIS).findNearestMapStructure(ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:' + name)), new ArkPos(x, 80, z), OPS_SEARCH, false) // dune_arrakeen.js
    if (at) return { dim: dim || OPS_ARRAKIS, x: Number(at.getX()), z: Number(at.getZ()) }
  } catch (err) { console.warn('mission: ' + name + ' not found: ' + err) }
  return null
}
// a point "near" to "far" blocks away; rock asks the noise biome (true: not the sand; a name: that biome), no chunk is loaded for it
function opsAround(s, dim, x, z, near, far, rock) {
  let level = s.getLevel(dim), at = null, named = typeof rock == 'string', last = named ? 119 : 39
  for (let i = 0; i <= last && !at; i++) {
    let a = Math.random() * Math.PI * 2, d = near + Math.random() * (far - near)
    let px = Math.floor(x + Math.cos(a) * d), pz = Math.floor(z + Math.sin(a) * d)
    if (!rock || i == last || (String(level.getUncachedNoiseBiome(px >> 2, 20, pz >> 2).getRegisteredName()) == (named ? rock : 'dune:erg')) == named) at = { dim: dim, x: px, z: pz }
  }
  return at
}
// Every place of the chosen way, found once when the mission starts
function opsPlaces(s, p, run) {
  let places = { post: { dim: OPS_ARRAKIS, x: Math.floor(p.x), y: Math.floor(p.y), z: Math.floor(p.z) } }
  let post = places.post, wants = opsSteps(run).map(step => step.place)
  opsSteps(run).forEach(step => { if (step.from) wants.push(step.from) })
  if (wants.indexOf('store') >= 0) {
    places.store = opsAround(s, OPS_GIEDI, DV_PLANETS.giedi.x, DV_PLANETS.giedi.z, 220, 300, false)
    let d = Math.max(1, Math.hypot(places.store.x, places.store.z))
    places.watch = { dim: OPS_GIEDI, x: Math.floor(places.store.x - places.store.x / d * 56), z: Math.floor(places.store.z - places.store.z / d * 56) }
  }
  if (wants.indexOf('cave') >= 0) places.cave = opsAround(s, OPS_ARRAKIS, post.x, post.z, 300, 420, true)
  if (places.cave) {
    // the side with more rock: worms
    let level = s.getLevel(OPS_ARRAKIS), rock = at => String(level.getUncachedNoiseBiome(at.x >> 2, 20, at.z >> 2).getRegisteredName()) != 'dune:erg' ? 1 : 0
    let sides = [1, -1].map(side => opsRoute(post, places.cave, side)), dry = sides.map(r => rock(r.halt_a) + rock(r.halt_b))
    Object.assign(places, sides[dry[1] > dry[0] ? 1 : 0])
  }
  if (wants.indexOf('sietch') >= 0) places.sietch = opsFind(s, 'sietch', post.x, post.z) || opsAround(s, OPS_ARRAKIS, post.x, post.z, 500, 700, true)
  // an operation may use the second station only (c1_officer)
  if (wants.indexOf('station_a') >= 0 || wants.indexOf('station_b') >= 0) {
    let a = opsFind(s, 'ecological_station', post.x, post.z) || opsAround(s, OPS_ARRAKIS, post.x, post.z, 600, 800, false)
    let b = null
    Array.from([[1500, 0], [0, 1500], [-1500, 0], [0, -1500]]).forEach(o => {
      if (b) return
      let found = opsFind(s, 'ecological_station', a.x + o[0], a.z + o[1])
      if (found && Math.hypot(found.x - a.x, found.z - a.z) > 300) b = found
    })
    places.station_a = a
    places.station_b = b || opsAround(s, OPS_ARRAKIS, a.x, a.z, 600, 800, false)
  }
  // the places that are data (OPS_PLACES), each measured from another one
  const road = 120 // the shortest road of an escort or a load, in blocks
  const reach = 500 // and the longest one, where the place can be drawn again
  const set = name => {
    if (places[name] || !OPS_PLACES[name]) return
    let def = OPS_PLACES[name], port = DV_PLANETS[def.planet]
    if (def.from) set(def.from)
    let from = places[def.from] || (def.planet == 'arrakis' ? post : port)
    if (typeof rbrPlace == 'function' && rbrPlace(s, places, name, from, run, port.dim)) return // dune_rbr.js
    if (typeof wplPlace == 'function' && wplPlace(s, places, name, from, run, port.dim)) return // dune_wikiplaces.js
    if (typeof chkPlace == 'function' && chkPlace(s, places, name, from, run, port.dim)) return // dune_chk.js
    if (typeof sboPlace == 'function' && sboPlace(s, places, name, from, run, port.dim)) return // dune_sbo.js
    if (typeof empPlace == 'function' && empPlace(s, places, name, from, run, port.dim)) return // dune_emperor.js

    if (typeof oscPlace == 'function' && oscPlace(s, places, name, from, run, port.dim)) return // dune_oldschools.js
    if (def.find) places[name] = opsFind(s, def.find, from.x, from.z, port.dim, def.within)
    // without a stand-in, a building too far for the roads of its missions gives way to a point drawn near
    if (def.within && !def.or && places[name] && Math.hypot(places[name].x - from.x, places[name].z - from.z) > def.within) places[name] = null
    // a rare place that is missing (an older world) or too far to walk gives way to a common one
    if (def.or && !(places[name] && Math.hypot(places[name].x - from.x, places[name].z - from.z) <= def.within)) places[name] = opsFind(s, def.or, from.x, from.z, port.dim, def.within)
    if (typeof stpPlace == 'function') stpPlace(s, places, name, def) // dune_storyplaces.js
    if (places[name]) return
    // an escort or a load may not start where it ends: the other end of the road, when this place is not measured from it, stays away
    let ends = []
    opsSteps(run).forEach(step => {
      let other = !step.from ? '' : step.place == name ? step.from : step.from == name ? step.place : ''
      if (other && other != def.from && places[other] && places[other].dim == port.dim) ends.push(places[other])
    })
    // the same for a step against the clock, which runs from the place of the step before
    let near = ends.slice()
    opsSteps(run).forEach((step, n, all) => {
      if (!step.limit || !n) return
      let other = step.place == name ? all[n - 1].place : all[n - 1].place == name ? step.place : ''
      if (other && other != name && places[other] && places[other].dim == port.dim) near.push(places[other])
    })
    let best = -1e9
    for (let i = 0; i < 12 && best < road; i++) {
      let at = opsAround(s, port.dim, from.x, from.z, def.near || 200, def.far || 300, def.rock)
      let gap = ends.reduce((least, end) => Math.min(least, Math.hypot(at.x - end.x, at.z - end.z)), road)
      gap -= near.reduce((most, end) => Math.max(most, Math.hypot(at.x - end.x, at.z - end.z) - reach), 0)
      if (gap > best) { best = gap; places[name] = at }
    }
  }
  // the buildings of the world first: they cannot be moved
  wants.filter(name => OPS_PLACES[name] && OPS_PLACES[name].find).forEach(set)
  wants.forEach(set)
  return places
}

// ---------- what the mission puts in the world ----------
// Each block is written down in run.marks; at the end it goes to data.trash, emptied as its chunks are loaded.
const opsBlockId = (s, dim, x, y, z) => String(s.getLevel(dim).getBlock(x, y, z).id)
// The barrels of a mission are empty: one that holds something is a player's, set where ours was blown up, whatever run.marks says
const opsFull = (s, dim, x, y, z) => opsFilled(s.getLevel(dim).getBlock(x, y, z))
function opsFilled(block) {
  let inv = block.entity ? block.getInventory() : null
  for (let i = 0; inv && i < inv.getSlots(); i++) if (!inv.getStackInSlot(i).isEmpty()) return true
  return false
}
function opsPut(s, run, dim, x, y, z, id, more) {
  if (['minecraft:air', 'minecraft:cave_air'].indexOf(opsBlockId(s, dim, x, y, z)) < 0) return
  opsCmd(s, dim, `setblock ${x} ${y} ${z} ${id}${more || ''} keep`)
  // one line per spot, with the block that stands there now: the clearing compares it
  opsUnmark(run, dim, x, y, z)
  run.marks.push([dim, x, y, z, id])
}
// taken by a player: the spot is free again
function opsUnmark(run, dim, x, y, z) {
  run.marks = (run.marks || []).filter(m => !(m[0] == dim && m[1] == x && m[2] == y && m[3] == z))
}
// a barrel of a player may stand where a cache was: only what the mission has set is its own
function opsOurs(run, dim, x, y, z) {
  return (run.marks || []).some(m => m[0] == dim && m[1] == x && m[2] == y && m[3] == z)
}
// The mission is over, by any door: its blocks wait for their chunks
function opsForget(data) {
  if (data.run && data.run.marks) data.trash = (data.trash || []).concat(data.run.marks.slice().reverse())
  data.run = null
}
function opsTrash(s, data) {
  if (!data.trash || !data.trash.length) return
  let left = data.trash.filter(m => {
    if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return true
    if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4] && !opsFull(s, m[0], m[1], m[2], m[3])) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
    return false
  })
  if (left.length == data.trash.length) return
  data.trash = left
  opsSave(s, data)
}
// the lowest of a few spots: a street rather than a roof. Never one of `taken`, nor ground that is not loaded (its height is unknown)
function opsSpot(s, at, spread, taken, pick) {
  let rocky = typeof stpSpot == 'function' && stpSpot(s, at, spread, taken, pick) // dune_storyplaces.js: never in the sea
  if (rocky) return rocky
  let best = null, dry = []
  // nor the foot of the lantern (opsLantern)
  const free = (x, z) => !(x == at.x + 2 && z == at.z + 2) && !(taken || []).some(c => c[0] == x && c[2] == z)
  for (let i = 0; i < 8; i++) {
    let x = Math.floor(at.x + (Math.random() * 2 - 1) * spread), z = Math.floor(at.z + (Math.random() * 2 - 1) * spread)
    if (!free(x, z) || !opsLoaded(s, { dim: at.dim, x: x, z: z })) continue
    let y = opsHigh(s, at, x, z)
    if (String(s.getLevel(at.dim).getBlock(x, y - 1, z).id) == 'minecraft:water') continue
    dry.push([x, y, z])
    if (!best || y < best[1]) best = [x, y, z]
  }
  if (best && pick) return pick(dry)
  if (best) return best
  // water all around: side by side from the middle, on both sides, never on ground that is not loaded
  let x = at.x
  for (let i = 1; i < 64 && !(free(x, at.z) && opsLoaded(s, { dim: at.dim, x: x, z: at.z })); i++) x = at.x + (i % 2 ? i + 1 : -i)
  return [x, opsHigh(s, at, x, at.z), at.z]
}

// ---------- soldiers ----------
// CustomName of somebody who has a name of his own and the dress of a job (troop@job); without a job, that of the troop
function opsDressed(key, job) {
  const name = Object.assign(TO(key), { color: 'yellow' })
  if (job) name.insertion = 'dune:' + (job.indexOf('/') < 0 ? 'errants/' : '') + job
  return JSON.stringify(name)
}
// Jobs that are not those of a wanderer: "<folder>/<job>", with the name each one goes by. The others are called dune.errant.<job>
const OPS_GUISE = {
  'pnj/waterseller': 'entity.dune.npc_water_seller', 'pnj/choamfactor': 'entity.dune.npc_choam_factor',
  'benegesserit/noble': 'dune.npc.sister'
}
// Name and dress of a soldier who only has a job, as a piece of the summon command
function opsLook(job) {
  if (!job) return ''
  const own = job.indexOf('/') >= 0
  return `,CustomName:'${JSON.stringify({ translate: own ? OPS_GUISE[job] : 'dune.errant.' + job, insertion: 'dune:' + (own ? '' : 'errants/') + job })}'`
}
// A trader or an envoy carries no weapon, nor (calm) does a sister who is escorted or who talks: without this, that of the troop is put in hand
const opsHands = (job, calm) => job && (job.indexOf('pnj/') == 0 || (calm && job.indexOf('/') > 0)) ? ',HandItems:[{},{}]' : ''
// height of the soldiers who are not of the common size
const OPS_SIZE = { facedancer: .92, tleilaxu: .84 }
// to: where the order leads, its own place without it. troop "<entity>@<job>": the same soldier in the dress of a wanderer (tools/errants_dune.py)
// who: the key of a name of his own, above the head
function opsSummon(s, run, troop, side, at, order, tags, to, who) {
  let x = Math.floor(at.x + Math.random() * 9 - 4), z = Math.floor(at.z + Math.random() * 9 - 4)
  let y = opsHigh(s, at, x, z)
  if (typeof stpBeside == 'function') {
    let side_ = stpBeside(at, x, z)
    if (side_) {
      x = side_[0]
      z = side_[1]
      y = opsHigh(s, at, x, z)
    }
  }
  if (opsHunt(run) || (typeof stpOnRock == 'function' && stpOnRock(at))) {
    let spot = opsSpot(s, at, 6)
    x = spot[0]
    y = spot[1]
    z = spot[2]
  }
  let px = to ? Math.floor(to.x) : x, pz = to ? Math.floor(to.z) : z, py = to ? opsHigh(s, at, px, pz) : y
  let kind = troop.split('@'), look = (who ? `,CustomNameVisible:1b,CustomName:'${opsDressed(who, kind[1])}'` : opsLook(kind[1])) + opsHands(kind[1], tags.indexOf('dop_hurt') >= 0)
  if (OPS_SIZE[kind[1]]) look += `,attributes:[{id:"minecraft:generic.scale",base:${OPS_SIZE[kind[1]]}d}]`
  let all = ['dop', OPS_SESSION, opsRunTag(run)].concat(tags)
  opsCmd(s, at.dim, `summon dune_creatures:${kind[0]} ${x} ${y} ${z} {Tags:[${all.map(t => '"' + t + '"').join(',')}],DuneSide:"${side}",DuneOrder:"${order}",DunePost:[I;${px},${py},${pz}],PersistenceRequired:1b${look}}`)
}
// Those of before a restart never come back in: the step calls its own again, and the sweep came up to five seconds after them.
// Every kind that a mission may call (tools/test_story.js compares).
const OPS_KINDS = ['harkonnen_trooper', 'harkonnen_rifleman', 'harkonnen_overseer', 'sardaukar', 'brigand', 'brigand_rifleman', 'fremen_warrior',
  'fremen_rifleman', 'atreides_trooper', 'corrino_trooper', 'smuggler_trooper', 'laza_tiger',
  'd_wolf', 'war_hound', 'imperial_lion', 'sandtrout']
OPS_KINDS.forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => {
    const tags = e.entity.getTags()
    if (tags.contains('dop') == true && tags.contains(OPS_SESSION) != true) e.cancel()
  })
})
function opsSoldiers(s, dim, tag) {
  let out = []
  s.getLevel(dim).getEntities().forEach(en => { if (en.getTags().contains(tag) && en.isAlive()) out.push(en) })
  return out
}
// How many of the soldiers wanted may come: the limit of the planet (120) is shared with the front, the battles, the convoys
// and the outposts. Four at least, like the front (frontFoeLimit): a full battle elsewhere may not block a mission.
const OPS_SHARE = ['dop', 'dune_front', 'dune_battle', 'dune_field', 'drd', 'dco', 'djn', 'crs', 'hnt', 'frt', 'sge', 'slsfoe', 'gdi', 'bnr_foe', 'vrd']
function opsRoom(s, dim, want) {
  let live = 0, set = s.persistentData.getInt('dune_front_soldiers')
  s.getLevel(dim).getEntities().forEach(en => {
    let tags = en.getTags()
    if (OPS_SHARE.some(t => tags.contains(t) == true) && en.isAlive()) live++
  })
  return Math.min(want, Math.max(4, (set > 0 ? set : 120) - live))
}
// The worlds where missions have had soldiers
const opsDims = data => [OPS_ARRAKIS, OPS_GIEDI].concat((data.dims || []).filter(d => d != OPS_ARRAKIS && d != OPS_GIEDI))
// Strays: of a former session, of a finished mission, or of every mission when none runs
function opsSweep(s, data) {
  let tag = opsLive(data) ? opsRunTag(data.run) : ''
  opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, 'dop').filter(en => !en.getTags().contains(OPS_SESSION) || !en.getTags().contains(tag)).forEach(en => en.discard())
  })
  if (typeof m3Sweep == 'function') m3Sweep(s, data) // dune_ops_acts.js
}

// ---------- preparing a step, once its ground is loaded ----------
function opsLantern(s, run, at) {
  if (at.lit) return
  at.lit = true
  let x = at.x + 2, z = at.z + 2, y = opsHigh(s, at, x, z)
  for (let i = 0; i < 3; i++) opsPut(s, run, at.dim, x, y + i, z, 'minecraft:dark_oak_fence')
  opsPut(s, run, at.dim, x, y + 3, z, 'minecraft:lantern')
}
// Something built for one step (OPS_SCENES, dune_story_c6.js): only in the air, and taken away with the mission
function opsScene(s, run, at, name) {
  if (at.scene == name) return
  at.scene = name
  const x = at.cart ? at.cart[0] : at.x - 6, z = at.cart ? at.cart[1] : at.z - 2
  let y = -999
  for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j += 2) y = Math.max(y, opsHigh(s, at, x + i, z + j))
  OPS_SCENES[name].forEach(b => opsPut(s, run, at.dim, x + b[0], y + b[1], z + b[2], b[3].split('[')[0], b[3].indexOf('[') < 0 ? '' : b[3].slice(b[3].indexOf('['))))
}
// The step whose marks (caches, loads, traces) stand now: the present one, or the next one in the same place
function opsMarkStep(run) {
  let steps = opsSteps(run), now = steps[run.step]
  const marks = step => step.kind == 'use' || step.kind == 'carry' || step.kind == 'search'
  if (marks(now)) return now
  let next = steps.slice(run.step + 1).filter(marks)[0]
  return next && next.kind != 'search' && (next.from || next.place) == now.place ? next : null
}
// The false traces nobody opened go away with their step
function opsClearMarks(s, run) {
  let c = run.caches
  if (c) c.at.forEach(m => {
    if (!opsLoaded(s, { dim: c.dim, x: m[0], z: m[2] })) return
    if (opsBlockId(s, c.dim, m[0], m[1], m[2]) == 'minecraft:barrel' && opsOurs(run, c.dim, m[0], m[1], m[2]) && !opsFull(s, c.dim, m[0], m[1], m[2])) opsCmd(s, c.dim, `setblock ${m[0]} ${m[1]} ${m[2]} minecraft:air`)
    opsUnmark(run, c.dim, m[0], m[1], m[2])
  })
  run.caches = null
}
const opsMarkCount = (run, step) => step.kind == 'carry' ? Math.ceil(step.loads * opsRow(run.n)[1]) : step.caches
// The height map does not see a torch, a rail, a carpet nor a crop: only wild grass is taken away, the mark goes above the rest,
// a lantern of the mission included (four blocks, opsLantern)
function opsClear(s, dim, spot) {
  const level = s.getLevel(dim), free = () => level.getBlock(spot[0], spot[1], spot[2]).blockState.canBeReplaced() == true
  for (let i = 0; i < 4 && !free(); i++) spot[1]++
  if (free()) opsCmd(s, dim, `setblock ${spot[0]} ${spot[1]} ${spot[2]} minecraft:air`)
}
function opsCaches(s, run, step, at) {
  let label = step.kind == 'carry' ? 'op.load' : step.kind == 'search' ? 'op.trace' : step.label ? 'op.mark' : 'op.cache'
  let more = `[facing=up]{CustomName:'${TJ(label, 'gold')}'}`
  if (run.caches && run.caches.step == step.id) {
    // a cache blown up, or a load put back, is there again
    if (opsNow(run) == step && opsMem.clock % 5 == 0) run.caches.at.forEach((c, i) => {
      if (run.used.indexOf(i) >= 0 || !opsLoaded(s, { dim: at.dim, x: c[0], z: c[2] })) return
      // something else stands there now (sand, a block of a player): one block higher
      let id = opsBlockId(s, at.dim, c[0], c[1], c[2])
      if (id == 'minecraft:barrel' ? !opsOurs(run, at.dim, c[0], c[1], c[2]) || opsFull(s, at.dim, c[0], c[1], c[2]) : ['minecraft:air', 'minecraft:cave_air'].indexOf(id) < 0) {
        opsUnmark(run, at.dim, c[0], c[1], c[2])
        c[1]++
      }
      opsPut(s, run, at.dim, c[0], c[1], c[2], 'minecraft:barrel', more)
    })
    return
  }
  opsClearMarks(s, run)
  run.caches = { step: step.id, dim: at.dim, at: [] }
  for (let i = 0; i < opsMarkCount(run, step); i++) {
    let spot = typeof wplSpot == 'function' ? wplSpot(at, run.caches.at) : null // dune_wikiplaces.js
    if (!spot && step.spread) {
      spot = opsSpot(s, at, step.spread, run.caches.at)
    } else if (!spot) {
      let o = step.kind == 'carry' ? [(i % 4) * 2, Math.floor(i / 4) * -2] : [[0, 0], [5, 2], [-3, 5]][i % 3]
      spot = [at.x + o[0], opsHigh(s, at, at.x + o[0], at.z + o[1]), at.z + o[1]]
    }
    opsClear(s, at.dim, spot)
    opsPut(s, run, at.dim, spot[0], spot[1], spot[2], 'minecraft:barrel', more)
    run.caches.at.push(spot)
  }
  if (step.kind != 'search') opsLantern(s, run, at)
}
// where the people of an escort wait
const opsOrigin = step => step.from || 'cave'
function opsWounded(s, run, step) {
  let at = run.places.hurt || run.places[opsOrigin(step)]
  if (!opsLoaded(s, at)) return
  // step.lead: the first of them has a name. The step is lost with that one, so the lead is always among those called again
  for (let i = run.lost; i < step.wounded; i++) {
    let lead = i == run.lost && step.lead ? step.lead : null
    opsSummon(s, run, step.people || 'atreides_trooper', 'ours', at, 'hold', lead ? ['dop_hurt', 'dop_lead'] : ['dop_hurt'], null, lead)
  }
  if (!opsSoldiers(s, at.dim, 'dop_friend').length) for (let i = 0; i < (step.friends || 0); i++) opsSummon(s, run, 'fremen_warrior', 'ours', at, 'hold', ['dop_friend'])
  s.runCommandSilent(`effect give @e[tag=dop_hurt] minecraft:slowness infinite 0 true`)
  opsMem.ready.hurt = true
}
const opsEscortStep = run => opsSteps(run).filter(step => step.kind == 'escort')[0]

function opsPrepare(s, run, players) {
  let step = opsNow(run), at = run.places[step.place]
  const awake = where => players.some(p => opsFar(p, where) <= OPS_WAKE) && opsLoaded(s, where)
  let marks = opsMarkStep(run)
  if (marks) {
    let where = run.places[marks.from || marks.place]
    if (awake(where)) opsCaches(s, run, marks, where)
  }
  // the ground of a mission that dresses it (dune_x6_decor.js)
  if (typeof x6Decor == 'function') x6Decor(s, run, players)
  if (awake(at)) {
    if (step.place == 'cave' || step.place == 'watch' || step.place.indexOf('halt') == 0 || (OPS_PLACES[step.place] && !OPS_PLACES[step.place].find)) opsLantern(s, run, at)
    if (step.scene) opsScene(s, run, at, step.scene)
    if (step.kind == 'clear' && !opsMem.ready.guards) {
      opsMem.ready.guards = true
      if (!run.spawned) run.spawned = opsGuards(step, run.n, run.diff)
      run.spawned = run.dead + opsWave(s, run, step, at, run.spawned - run.dead, 'hold')
    }
    if (step.kind == 'calm' && !opsMem.ready.guards) {
      opsMem.ready.guards = true
      if (!run.spawned) run.spawned = opsGuards(step, run.n, 'standard')
      run.spawned = run.dead + run.calm + opsRoom(s, at.dim, run.spawned - run.dead - run.calm)
      for (let i = run.dead + run.calm; i < run.spawned; i++) opsSummon(s, run, step.troops[i % step.troops.length], 'ours', at, 'hold', ['dop_angry'])
    }
  }
  // the people of the escort wait at the step before it, when that step feeds them
  let escort = opsEscortStep(run)
  // not before the besiegers are beaten
  if (escort && !opsMem.ready.hurt && (step.kind == 'escort' || (step.place == opsOrigin(escort) && step.kind == 'give' && opsSteps(run)[run.step + 1] == escort))) {
    let where = run.places.hurt || run.places[opsOrigin(escort)]
    if (players.some(p => opsFar(p, where) <= OPS_WAKE)) opsWounded(s, run, escort)
  }
}
// Side "theirs", like the enemies of the front and of the raids: they do not fight each other when they meet.
// Returns how many came
function opsWave(s, run, step, at, want, order) {
  let count = opsRoom(s, at.dim, want)
  for (let i = 0; i < count; i++) opsSummon(s, run, step.troops[i % step.troops.length], 'theirs', at, order, ['dop_foe', 'dop_foe' + run.step])
  return count
}
// Soldiers sent from a distance who walk to a place: the post of the order is not where they appear
function opsAssault(s, run, step, at, count) {
  let from = opsAround(s, at.dim, at.x, at.z, 26, 34, false)
  if (!opsLoaded(s, from)) from = at
  let came = opsWave(s, run, step, from, count, 'attack')
  s.scheduleInTicks(5, () => opsSoldiers(s, at.dim, 'dop_foe' + run.step).forEach(en => en.frontOrder('attack', at.x, opsHigh(s, at, at.x, at.z), at.z, '')))
  return came
}
// Soldiers of a side only look for soldiers: those of the operations with `hunt` also see the players, late if they sneak
function opsSeek(s, dim, players) {
  opsSoldiers(s, dim, 'dop_foe').forEach(en => {
    if (en.getTarget() || m3Breaks(s, en)) return // half the attackers of a work go for the work
    let prey = players.filter(p => String(p.level.dimension) == dim && !p.isCreative() && !p.isSpectator() && en.distanceToEntity(p) < (p.isCrouching() ? 7 : 22))[0]
    if (prey) en.setTarget(prey)
  })
}

// The wounded follow whoever is close; half-way to each halt, a patrol falls on them
function opsEscort(s, run, players) {
  let step = opsNow(run), goal = run.places[step.place], dim = goal.dim, arrived = 0
  let hurt = opsSoldiers(s, dim, 'dop_hurt'), column = hurt.concat(opsSoldiers(s, dim, 'dop_friend'))
  column.forEach(en => {
    let leader = players.filter(p => String(p.level.dimension) == dim && Math.hypot(p.x - en.x, p.z - en.z) < 24)[0]
    if (leader && String(en.frontOrderName()) != 'follow') en.frontOrder('follow', en.x, en.y, en.z, String(leader.uuid))
  })
  // those the ground stops: dune_follow.js
  let foes = []
  s.getLevel(dim).getEntities().forEach(en => { if (followIsFoe(en.getTags()) && en.isAlive()) foes.push(en) })
  players.filter(p => String(p.level.dimension) == dim).forEach(p => {
    followHelp(s, p, column.filter(en => followGap(p, en) <= 40 && !players.some(q => q != p && opsFar(q, { dim: dim, x: en.x, z: en.z }) < opsFar(p, { dim: dim, x: en.x, z: en.z }))), foes)
  })
  const inside = en => Math.hypot(en.x - goal.x, en.z - goal.z) <= step.radius
  hurt.forEach(en => { if (inside(en)) arrived++ })
  // the others do not arrive in the place of the lead
  if (step.lead && hurt.length) {
    let leads = hurt.filter(en => en.getTags().contains('dop_lead') == true)
    if (!leads.some(inside)) arrived = 0
    leads.slice(1).forEach(en => en.discard())
    // left behind on ground that is not loaded: called again beside the others after half a minute, never waited for in vain
    opsMem.leadGone = leads.length ? 0 : (opsMem.leadGone || 0) + 1
    if (opsMem.leadGone >= 30) {
      opsMem.leadGone = 0
      opsSummon(s, run, step.people, 'ours', { dim: dim, x: Math.floor(hurt[0].x), z: Math.floor(hurt[0].z) }, 'hold', ['dop_hurt', 'dop_lead'], null, step.lead)
    }
  }
  if (!hurt.length) return arrived
  let first = hurt[0]
  run.places.hurt = { dim: dim, x: Math.floor(first.x), z: Math.floor(first.z) }
  if (opsAmbushDue(run, Math.hypot(first.x - goal.x, first.z - goal.z))) opsAmbush(s, run, step, run.places.hurt, players)
  return arrived
}
// Once per step: a patrol falls on the column, or on the bearers
function opsAmbush(s, run, step, at, players) {
  let from = opsAround(s, at.dim, at.x, at.z, 24, 32, false), troops = step.troops || ['harkonnen_trooper', 'harkonnen_rifleman']
  if (!opsLoaded(s, from)) return // the next second, elsewhere
  run.ambushed = true
  let n = opsRoom(s, at.dim, opsGuards({ guards: step.ambush }, run.n, run.diff))
  for (let i = 0; i < n; i++) opsSummon(s, run, troops[i % troops.length], 'theirs', from, 'attack', ['dop_ambush', 'dop_foe'], at)
  players.forEach(p => p.tell(TR(step.troops ? 'op.ambush.any' : 'op.ambush').color('red')))
}

// ---------- hold, carry, search ----------
// Both return false when the operation is lost
function opsHolding(s, run, step, at, players, dt) {
  let there = players.some(p => opsFar(p, at) <= opsReach(step, run))
  if (opsLoaded(s, at)) {
    // after a restart the soldiers still to beat come back
    if (there && !opsMem.ready.guards) {
      opsMem.ready.guards = true
      if (run.spawned > run.dead) run.spawned = run.dead + opsAssault(s, run, step, at, run.spawned - run.dead)
    }
    if (there && opsWaveDue(run)) {
      run.wave++
      run.spawned += opsAssault(s, run, step, at, opsGuards(step, run.n, run.diff))
      s.tell(TR('op.wave', String(run.wave), String(step.waves)).color('red'))
    }
  }
  let foes = there && opsSoldiers(s, at.dim, 'dop_foe' + run.step).some(en => Math.hypot(en.x - at.x, en.z - at.z) <= 9)
  let holds = opsHold(run, dt, there, foes)
  let line = !there && run.held > 0 ? TR('op.hold.empty', String(Math.ceil(opsGrip(step) - run.grip))).color('red')
    : TR(foes ? 'op.hold.foes' : 'op.hold', opsTime(run.held), opsTime(step.sec)).color(foes ? 'red' : 'yellow')
  if (there || run.held > 0) players.forEach(p => p.setStatusMessage(line))
  return holds
}
function opsCarrying(s, run, step, at, players) {
  Object.keys(run.carry).forEach(name => {
    let p = players.filter(q => String(q.username) == name)[0]
    if (!p) { opsDrop(run, name); return } // gone or fallen: opsCaches puts the load back
    if (opsFar(p, at) <= opsReach(step, run)) {
      opsBring(run, name)
      s.tell(TR('op.brought', String(run.brought), String(opsLoads(run))).color('green'))
      return
    }
    // short effect, renewed: nothing to take away afterwards
    s.runCommandSilent(`effect give ${name} minecraft:slowness 3 0 true`)
    p.setStatusMessage(TR('op.carrying', String(Math.round(opsFar(p, at)))).color('yellow'))
    if (step.ambush && !run.ambushed && run.brought * 2 >= opsLoads(run) - 1) opsAmbush(s, run, step, { dim: String(p.level.dimension), x: Math.floor(p.x), z: Math.floor(p.z) }, players)
  })
}
function opsHint(run, step, players) {
  if (!run.caches || run.caches.step != step.id) return
  let left = run.caches.at.filter((c, i) => i < step.need && run.used.indexOf(i) < 0)
  players.forEach(p => {
    if (String(p.level.dimension) != run.caches.dim || !left.length) return
    let d = left.map(c => Math.hypot(c[0] - p.x, c[2] - p.z)).reduce((a, b) => Math.min(a, b), 1e9)
    if (d < 90) p.setStatusMessage(TR('op.hint.' + (d < 7 ? 'hot' : d < 18 ? 'warm' : 'cold')).color(d < 7 ? 'red' : d < 18 ? 'gold' : 'aqua'))
  })
}

// ---------- the card and the bar ----------
// name: a third word for the sentences which have a place for it
function opsWhere(p, at, key, name) {
  if (String(p.level.dimension) != at.dim) {
    if (at.dim == OPS_GIEDI || at.dim == OPS_ARRAKIS) return TR(at.dim == OPS_GIEDI ? 'op.where.giedi' : 'op.where.arrakis').color('yellow')
    return TR('op.where.planet', TR('op.planet.' + opsPlanet(at.dim))).color('yellow')
  }
  let dirs = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw']
  let k = Math.round(Math.atan2(at.x - p.x, p.z - at.z) / (Math.PI / 4))
  let far = String(Math.round(opsFar(p, at))), way = TR('op.dir.' + dirs[(k + 8) % 8])
  return (name ? TR(key, far, way, name) : TR(key || 'op.where', far, way)).color('yellow')
}
function opsDetail(p, run) {
  let step = opsNow(run)
  if (step.kind == 'give') opsMissing(run).forEach(i => p.tell(TR('op.missing', String(i[1]), Item.of(i[0]).getHoverName()).color('gray')))
  if (step.kind == 'clear' && run.spawned) p.tell(TR('op.guards', String(Math.max(0, run.spawned - run.dead))).color('gray'))
  if (step.kind == 'use') {
    p.tell(TR(step.label ? 'op.marks' : 'op.caches', String(run.used.length), String(step.caches), Item.of(step.item).getHoverName()).color('gray'))
    if (step.sneak) p.tell(TR(step.label ? 'op.sneak.any' : 'op.sneak').color('gray'))
  }
  if (step.kind == 'build') p.tell(TR('op.built', String(run.built.length), String(step.count)).color('gray'))
  if (step.kind == 'hold') p.tell(TR('op.hold.rule', opsTime(step.sec), String(opsGrip(step))).color('gray'))
  if (step.kind == 'carry') p.tell(TR('op.carry.rule', String(run.brought), String(opsLoads(run))).color('gray'))
  if (step.kind == 'search') p.tell(TR('op.search.rule', String(opsFound(run)), String(step.need)).color('gray'))
  if (step.kind == 'calm') p.tell(TR('op.calm.rule', Item.of(step.item).getHoverName(), String(run.spawned || !step.guards ? Math.max(0, run.spawned - run.dead - run.calm) : opsGuards(step, run.n, 'standard'))).color('gray'))
  if (step.limit) p.tell(TR('op.limit', opsTime(opsLeft(run))).color('red'))
  if (step.kind == 'escort') p.tell(TR(step.people ? 'op.people' : 'op.wounded', String(opsWoundedAlive(run)), String(opsWoundedNeed(step))).color('gray'))
  if (step.kind == 'escort' && step.lead) p.tell(TR('op.lead', TR(step.lead)).color('yellow'))
  if (typeof m3Detail == 'function') m3Detail(p, run) // dune_ops_acts.js
  if (run.lor) lorDetail(p, run) // dune_landorders.js
}
// brief: after the line that names the next step, what to do and where, not the whole card again
// won: the finished missions, which can be played again
function opsCard(s, p, brief, won) {
  let data = opsLoad(s), run = data.run
  if (!brief) p.tell(TR('op.title').color('gold'))
  if (!opsLive(data)) {
    p.tell(TR('op.none').color('gray'))
    let shown = Object.keys(OPS).filter(id => !OPS[id].hidden).filter(id => typeof eraShows != 'function' || eraShows(s, id) === true)
    let todo = shown.filter(id => !data.done[id])
    if (won) todo = shown.filter(id => data.done[id])
    todo.forEach(id => {
      p.tell(TR('op.' + id + '.name').color(data.done[id] ? 'green' : 'white'))
      p.tell(TR('op.' + id + '.about').color('gray'))
      let row = []
      Object.keys(OPS[id].ways).forEach(way => row.push(dvButton('op.' + id + '.way.' + way, 'aqua', `/dune_mission start ${id} ${way}`), ' '))
      dvTellraw(s, p, row)
    })
    if (!won && todo.length < shown.length) dvTellraw(s, p, [dvButton('op.button.won', 'gray', '/dune_mission won')])
    return
  }
  let step = opsNow(run)
  if (!brief) p.tell(opsName(run).color('white'))
  if (!brief) p.tell(TR('op.step', String(run.step + 1), String(opsSteps(run).length), opsStepName(run, step.id)).color('white'))
  opsDetail(p, run)
  p.tell(opsWhere(p, typeof m3Aim == 'function' ? m3Aim(run, step) : run.places[step.place]))
  if (!brief) p.tell((step.roles.length > 1 ? TR('op.roles2', TR('op.role.' + step.roles[0]), TR('op.role.' + step.roles[1])) : TR('op.roles1', TR('op.role.' + step.roles[0]))).color('dark_aqua'))
  let row = []
  if (step.kind == 'give') row.push(dvButton('op.button.give', 'green', '/dune_mission give'), ' ')
  row.push(dvButton('op.button.card', 'aqua', '/dune_mission'), ' ', dvButton('op.button.stop', 'red', '/dune_mission stop'))
  dvTellraw(s, p, row)
}
function opsBar(s, run) {
  let name = JSON.stringify(TO('op.bar', TO('op.' + run.id + '.name'), TO('op.' + run.id + '.step.' + opsNow(run).id)))
  if (!opsMem.ready.bar) { opsMem.ready.bar = true; s.runCommandSilent(`bossbar add ${OPS_BAR} ${name}`); s.runCommandSilent(`bossbar set ${OPS_BAR} color yellow`) }
  s.runCommandSilent(`bossbar set ${OPS_BAR} name ${name}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} max ${opsSteps(run).length}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} value ${run.step}`)
  s.runCommandSilent(`bossbar set ${OPS_BAR} players @a`)
}
const opsBarOff = s => s.runCommandSilent(`bossbar remove ${OPS_BAR}`)

// ---------- the end ----------
// Those who have time on any step are the ones who took part
function opsTeam(run) {
  let names = {}
  run.log.forEach(line => Object.keys(line.players).forEach(n => { names[n] = true }))
  return Object.keys(names)
}
function opsClose(s, data, won, counts) {
  if (data.run.lor) { lorClose(s, data, won, counts); return } // a field order pays and writes by itself
  let run = data.run, first = won && !data.done[run.id]
  let past = [{ id: run.id, way: run.way, n: run.n, diff: run.diff, won: won, log: run.log }].concat(opsHistory(s)).slice(0, OPS_HISTORY)
  s.persistentData.putString('dune_ops_history', JSON.stringify(past))
  if (typeof wrClose == 'function') wrClose(s, run, won, counts && !data.done[run.id]) // dune_written_acts.js
  // war and pay only once per operation won: a replay is free and pays nothing
  if (counts && !data.done[run.id]) {
    let st = warGet(s)
    opsConsequence(st, run.id, won)
    warPut(s, st)
  }
  if (first) {
    data.done[run.id] = true
    let team = opsTeam(run), share = Math.floor(opsPay(run.id, run.n) / Math.max(1, team.length))
    team.forEach(name => {
      let p = playerNamed(s, name)
      if (!p) { data.owed[name] = (data.owed[name] || 0) + share; return }
      frontGive(s, p, share, 'ops') // dune_front.js
      addRep(p, OPS[run.id].rep, 'mission', OPS[run.id].house)
      if (typeof ttlDeed == 'function') ttlDeed(p, 'mission') // dune_titles.js
    })
  }
  s.tell(TR(won ? 'op.' + run.id + '.won' : 'op.lost', opsName(run)).color(won ? 'green' : 'red'))
  if (first && OPS[run.id].deeds && OPS[run.id].deeds[run.way]) eraDeed(s, OPS[run.id].deeds[run.way]) // dune_eras.js
  if (first && typeof quotaCount == 'function') quotaCount(s, run) // dune_quota.js
  if (first && typeof exodusLeaves == 'function') exodusLeaves(s, run) // dune_exodus.js
  if (first && typeof dryWon == 'function') dryWon(s, run) // dune_dry.js
  if (typeof d5xClose == 'function') d5xClose(s, run, won, first) // dune_d5x.js
  if (typeof empClose == 'function') empClose(s, run, won, first) // dune_emperor.js
  if (won && typeof tbtMission == 'function') tbtMission(s, opsTeam(run)) // dune_tribute.js
  opsForget(data)
  opsBarOff(s)
  opsMem.ready = {}
  opsSave(s, data)
  opsSweep(s, data)
  opsTrash(s, data)
}
function opsAdvance(s, data, skipped) {
  let run = data.run, before = opsNow(run).id, out = opsNext(run, skipped)
  if (run.caches && run.caches.step == before) opsClearMarks(s, run)
  if (typeof rbrAfter == 'function') rbrAfter(s, run, before) // dune_rbr.js
  // brought where they were going, with no stretch left: they go in, and nothing that happens there is held against the group
  let led = out == 'won' || opsLeads(run)
  if (!led) opsDims(data).forEach(dim => opsSoldiers(s, dim, 'dop_hurt').forEach(en => en.discard()))
  opsMem.ready = { bar: opsMem.ready.bar, hurt: led && opsMem.ready.hurt }
  // between two stretches the column stays where it is
  if (out != 'won' && opsNow(run).kind != 'escort') opsDims(data).forEach(dim => {
    opsSoldiers(s, dim, 'dop_hurt').concat(opsSoldiers(s, dim, 'dop_friend')).forEach(en => en.frontOrder('hold', en.x, en.y, en.z, ''))
  })
  joueurs(s).forEach(p => soundAt(p.level, p.x, p.y, p.z, 'minecraft:entity.player.levelup', 'master', 1, 1))
  if (out == 'won') { opsClose(s, data, true, true); return }
  s.tell(TR('op.next', opsName(run), opsStepName(run, opsNow(run).id)).color('gold'))
  opsSave(s, data)
  opsBar(s, run)
  joueurs(s).forEach(p => opsCard(s, p, true))
}
function opsLose(s, data, counts) {
  opsFail(data.run)
  opsClose(s, data, false, counts)
}

// ---------- every second ----------
function opsSecond(s) {
  opsMem.clock++
  let data = opsLoad(s), now = Date.now()
  let dt = opsMem.last ? Math.min(5, (now - opsMem.last) / 1000) : 0
  opsMem.last = now
  // at rest: one look a minute, only where somebody is
  if (opsMem.clock % (opsLive(data) ? 5 : 60) == 0) opsSweep(s, data)
  if (opsMem.clock % 5 == 0) opsTrash(s, data)
  if (typeof opsCartSecond == 'function') opsCartSecond(s, data) // dune_ops_cart.js
  if (!opsLive(data)) return
  let run = data.run, players = opsAlive(s)
  if (!players.length) return
  opsClock(run, dt, joueurs(s).map(p => String(p.username)))
  if (typeof stpTick == 'function') {
    stpTick(run)
    stpNotice(s, run, run.places[opsNow(run).place], players)
  }
  opsPrepare(s, run, players)
  if (typeof lfcSecond == 'function') lfcSecond(s, run, players) // dune_late_faces.js
  let step = opsNow(run), at = run.places[step.place]
  let facts = { there: players.some(p => opsFar(p, at) <= opsReach(step, run)), arrived: 0 }
  if (step.kind == 'escort') {
    if (opsEscortLost(run)) { opsLose(s, data, true); return }
    facts.arrived = opsEscort(s, run, players)
    // same for the wounded: those still alive are found again where they were last seen
    let last = run.places.hurt || run.places[opsOrigin(step)]
    if (opsMem.ready.hurt && players.some(p => opsFar(p, last) <= 24) && !opsSoldiers(s, at.dim, 'dop_hurt').length) {
      opsMem.gone = (opsMem.gone || 0) + 1
      if (opsMem.gone >= 30) { opsMem.gone = 0; opsMem.ready.hurt = false }
    } else opsMem.gone = 0
  }
  if (opsHunt(run) && opsMem.clock % 2 == 0) {
    let dims = []
    players.forEach(p => { let d = String(p.level.dimension); if (dims.indexOf(d) < 0 && (data.dims || []).indexOf(d) >= 0) dims.push(d) })
    dims.forEach(d => opsSeek(s, d, players))
  }
  if (step.kind == 'hold' && !opsHolding(s, run, step, at, players, dt)) { opsLose(s, data, true); return }
  if (step.kind == 'carry') opsCarrying(s, run, step, at, players)
  if (step.kind == 'search') opsHint(run, step, players)
  if (typeof m3Second == 'function' && !m3Second(s, run, step, at, players, dt)) { opsLose(s, data, true); return } // dune_ops_acts.js
  let left = opsLeft(run)
  if (left == 0 && !opsDone(run, facts)) { s.tell(TR('op.late').color('red')); opsLose(s, data, true); return }
  if (left > 0 && opsMem.clock % 60 == 0) s.tell(TR('op.limit', opsTime(left)).color('yellow'))
  // soldiers that vanished without dying (a worm, a void) do not block the step
  if (step.kind == 'clear' && opsMem.ready.guards && players.some(p => opsFar(p, at) <= 24) && !opsSoldiers(s, at.dim, 'dop_foe' + run.step).length) {
    opsMem.empty++
    if (opsMem.empty >= 30) run.dead = run.spawned
  } else if (step.kind == 'calm' && opsMem.ready.guards && players.some(p => opsFar(p, at) <= 24) && !opsSoldiers(s, at.dim, 'dop_angry').length) {
    opsMem.empty++
    if (opsMem.empty >= 30) run.calm = run.spawned - run.dead
  } else opsMem.empty = 0
  if (opsDone(run, facts)) { opsAdvance(s, data, false); return }
  opsSave(s, data)
  opsBar(s, run)
}
ServerEvents.tick(e => {
  if (e.server.getTickCount() % 20 == 7) opsSecond(e.server)
})

// ---------- what the players do ----------
function opsStartCmd(s, p, id, way) {
  let data = opsLoad(s)
  if (opsLive(data)) { p.tell(TR('op.busy').color('red')); return }
  if (!OPS[id] || OPS[id].hidden || !OPS[id].ways[way]) { p.tell(TR('op.unknown').color('red')); return }
  if (typeof eraShows == 'function' && !eraShows(s, id)) { p.tell(TR('era.locked').color('red')); return } // dune_eras.js
  if (String(p.level.dimension) != OPS_ARRAKIS) { p.tell(TR('op.from_arrakis').color('red')); return }
  // every other world of this way must be open, before anything begins
  let shut = ''
  OPS[id].ways[way].forEach(step => Array.from([step.place, step.from]).forEach(name => {
    let def = OPS_PLACES[name]
    if (def && def.planet != 'arrakis' && !shut && (!dvTravelOpen(p) || dvShut(s, def.planet))) shut = def.planet
  }))
  if (shut) { p.tell(TR('op.no_travel.planet', TR('op.planet.' + shut)).color('red')); return }
  if (OPS[id].ways[way].some(step => step.place == 'store') && (!dvTravelOpen(p) || dvShut(s, 'giedi'))) { p.tell(TR('op.no_travel').color('red')); return }
  data.num++
  let run = opsStart(id, way, frontPlayerCount(s), difficultyName(s), data.num)
  if (typeof quotaStart == 'function') quotaStart(s, run) // dune_quota.js, before the places: the steps depend on it
  if (typeof exodusStart == 'function') exodusStart(s, run) // dune_exodus.js, the same for the fifth era
  if (typeof dryStart == 'function') dryStart(s, run) // dune_dry.js, and for the sixth
  if (typeof d5xStart == 'function') d5xStart(s, run) // dune_d5x.js, what the earlier memories left
  run.places = opsPlaces(s, p, run)
  if (typeof stpTick == 'function') stpTick(run)
  data.run = run
  data.dims = opsDims(data)
  Object.keys(run.places).forEach(name => { if (data.dims.indexOf(run.places[name].dim) < 0) data.dims.push(run.places[name].dim) })
  opsMem.ready = {}
  opsMem.last = Date.now()
  opsLantern(s, run, run.places.post)
  opsSave(s, data)
  s.tell(TR('op.started', p.username, opsName(run)).color('gold'))
  opsBar(s, run)
  opsCard(s, p)
}
function opsGiveCmd(s, p) {
  let data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'give') { p.tell(TR('op.nothing').color('gray')); return }
  let run = data.run, at = run.places[opsNow(run).place]
  if (opsFar(p, at) > opsReach(opsNow(run), run)) { p.tell(TR('op.too_far').color('red')); p.tell(opsWhere(p, at)); return }
  let gave = 0
  opsMissing(run).forEach(i => {
    let n = opsGive(run, i[0], dvCount(p, i[0]))
    if (n) { dvTake(p, i[0], n, 'ops'); gave += n }
  })
  if (!gave) { p.tell(TR('op.empty_handed').color('gray')); opsDetail(p, run); return }
  p.tell(TR('op.taken', String(gave)).color('green'))
  if (opsDone(run, {})) { opsAdvance(s, data, false); return }
  opsSave(s, data)
  opsDetail(p, run)
}
function opsStopCmd(s, p) {
  let data = opsLoad(s), id = String(p.uuid), now = Date.now()
  if (!opsLive(data)) { p.tell(TR('op.none').color('gray')); return }
  if (!opsMem.confirm[id] || now - opsMem.confirm[id] > 10000) {
    opsMem.confirm[id] = now
    p.tell(TR('op.confirm_stop').color('yellow'))
    return
  }
  delete opsMem.confirm[id]
  opsLose(s, data, false)
}

// ---------- caches, building, deaths ----------
function opsCacheAt(data, block) {
  let caches = data.run ? data.run.caches : null
  if (!caches || String(block.level.dimension) != caches.dim) return -1
  for (let i = 0; i < caches.at.length; i++) {
    let c = caches.at[i]
    if (block.x == c[0] && block.y == c[1] && block.z == c[2] && opsOurs(data.run, caches.dim, c[0], c[1], c[2])) return opsFilled(block) ? -1 : i
  }
  return -1
}
BlockEvents.rightClicked(e => {
  const p = e.player
  if (!p || !e.server || String(e.hand) != 'MAIN_HAND' || String(e.block.id) != 'minecraft:barrel') return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const cache = opsCacheAt(data, e.block)
  if (cache < 0) return
  const step = opsNow(data.run), dim = data.run.caches.dim, held = String(p.mainHandItem.id)
  const out = data.run.caches.step != step.id ? 'no' : step.kind == 'carry' ? opsPick(data.run, cache, String(p.username)) : opsUse(data.run, cache, held, p.isCrouching())
  if (out == 'ok' || out == 'empty') {
    if (step.item) dvTake(p, held, 1, 'ops')
    opsUnmark(data.run, dim, e.block.x, e.block.y, e.block.z)
    opsCmd(s, dim, `setblock ${e.block.x} ${e.block.y} ${e.block.z} minecraft:air`)
    if (step.kind == 'use' && !step.label) {
      opsCmd(s, dim, `particle minecraft:campfire_cosy_smoke ${e.block.x} ${e.block.y + 1} ${e.block.z} 0.5 1 0.5 0.01 60 force`)
      soundAt(e.block.level, e.block.x, e.block.y, e.block.z, 'minecraft:item.firecharge.use', 'block', 2, 1)
      p.tell(TR('op.burnt').color('green'))
    } else {
      soundAt(e.block.level, e.block.x, e.block.y, e.block.z, 'minecraft:block.barrel.open', 'block', 1, 1)
      p.tell(TR(out == 'empty' ? 'op.mark.empty' : step.kind == 'carry' ? 'op.mark.taken' : step.kind == 'search' ? 'op.mark.found' : 'op.mark.done').color(out == 'empty' ? 'gray' : 'green'))
    }
    opsSave(s, data)
  } else if (out == 'item') p.tell(TR('op.need_item', Item.of(step.item).getHoverName()).color('red'))
  else if (out == 'sneak') p.tell(TR(step.label ? 'op.sneak.any' : 'op.sneak').color('red'))
  else if (out == 'full') p.tell(TR('op.mark.full').color('red'))
  else if (out == 'no') p.tell(TR('op.nothing').color('gray'))
  e.cancel()
})
// Angry men listen to who comes with the right thing in hand
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || String(e.hand) != 'MAIN_HAND' || !e.target.getTags().contains('dop_angry')) return
  const data = opsLoad(s), tags = e.target.getTags()
  if (!opsLive(data) || !tags.contains(OPS_SESSION) || !tags.contains(opsRunTag(data.run))) return
  const item = String(p.mainHandItem.id), out = opsCalm(data.run, item)
  if (out == 'ok') {
    let en = e.target
    dvTake(p, item, 1, 'ops')
    opsCmd(s, String(p.level.dimension), `particle minecraft:happy_villager ${en.x} ${en.y + 1.5} ${en.z} 0.4 0.4 0.4 0 12 force`)
    en.discard()
    p.tell(TR('op.calmed', String(data.run.spawned - data.run.dead - data.run.calm)).color('green'))
    opsSave(s, data)
  } else if (out == 'item') p.tell(TR('op.need_item', Item.of(opsNow(data.run).item).getHoverName()).color('red'))
  e.cancel()
})
BlockEvents.placed(e => {
  const p = e.player
  if (!p || !e.server) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data) || opsNow(data.run).kind != 'build') return
  const run = data.run, at = run.places[opsNow(run).place], b = e.block
  if (String(b.level.dimension) != at.dim || Math.hypot(b.x - at.x, b.z - at.z) > Math.max(OPS_BUILD, opsNow(run).place == 'post' ? 0 : 40)) return
  if (opsBuild(run, String(b.id), b.x + ',' + b.y + ',' + b.z)) {
    opsSave(s, data)
    p.tell(TR('op.built', String(run.built.length), String(opsNow(run).count)).color('green'))
  }
})
BlockEvents.broken(e => {
  if (!e.server) return
  const s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const b = e.block
  const cache = opsCacheAt(data, b)
  if (cache >= 0 && data.run.used.indexOf(cache) < 0 && String(b.id) == 'minecraft:barrel') { e.cancel(); return }
  if (opsNow(data.run).kind != 'build' || !data.run.built.length) return
  opsUnbuild(data.run, b.x + ',' + b.y + ',' + b.z)
  opsSave(s, data)
})
// Soldiers and beasts that the world spawned by itself carry no tag: they do not decide the fate of those led by a mission.
// Its own foes, the fronts, the players and the worm still do.
const opsStray = by => !!by && !by.isPlayer() && String(by.type).indexOf('dune_creatures:') == 0 && by.getTags().isEmpty()
EntityEvents.beforeHurt(e => {
  if (e.entity.isPlayer() || !e.entity.getTags().contains('dop_hurt')) return
  if (opsStray(e.source.actual)) e.cancel()
})
EntityEvents.death(e => {
  const en = e.entity, tags = en.getTags()
  if (!tags.contains('dop') || !tags.contains(OPS_SESSION)) return
  const s = en.server, data = opsLoad(s)
  if (!opsLive(data) || !tags.contains(opsRunTag(data.run))) return
  const run = data.run
  if (tags.contains('dop_foe' + run.step)) run.dead++
  else if (tags.contains('dop_angry') && opsNow(run).kind == 'calm') {
    // only those the players kill are held against them
    if (e.source.player) run.dead++
    else run.calm++
    if (opsCalmLost(run)) { opsLose(s, data, true); return }
  }
  else if (tags.contains('dop_hurt') && opsLeads(run)) {
    run.lost++
    let lead = opsNow(run).lead
    if (lead && tags.contains('dop_lead')) {
      s.tell(TR('op.lead_down', TR(lead)).color('red'))
      opsLose(s, data, true)
      return
    }
    s.tell(TR(opsNow(run).people ? 'op.people_down' : 'op.wounded_down').color('red'))
    if (opsEscortLost(run)) { opsLose(s, data, true); return }
  } else return
  opsSave(s, data)
})
// Falling again and again in the fight of the mission loses it: the group starts it again, its base untouched
EntityEvents.death('minecraft:player', e => {
  const p = e.entity, s = e.server, data = opsLoad(s)
  if (!opsLive(data)) return
  const run = data.run, step = opsNow(run)
  if (['clear', 'escort', 'use', 'hold', 'carry', 'trail', 'judge', 'guard', 'drive', 'relay', 'tail', 'sound', 'lure', 'power', 'posts', 'spy', 'cross', 'bout', 'course', 'chase', 'ambush', 'trio', 'press', 'dome', 'gale', 'survey'].indexOf(step.kind) < 0) return
  const bore = opsDrop(run, String(p.username)) // a load falls with its bearer
  const at = step.kind == 'escort' ? (run.places.hurt || run.places[opsOrigin(step)]) : typeof m3Aim == 'function' ? m3Aim(run, step) : run.places[step.place]
  if (!bore && opsFar(p, at) > 96) return
  if (opsDeath(run)) { opsLose(s, data, true); return }
  opsSave(s, data)
})
PlayerEvents.loggedIn(e => {
  const s = e.server, name = String(e.player.username)
  s.scheduleInTicks(220, () => {
    let q = playerNamed(s, name)
    if (!q) return
    let data = opsLoad(s), n = data.owed[name] || 0
    if (n > 0) {
      delete data.owed[name]
      opsSave(s, data)
      frontGive(s, q, n, 'ops')
    }
    if (opsLive(data)) q.tell(TR('op.resume', opsName(data.run)).color('gold'))
  })
})

// ---------- times, for the operators ----------
const opsTime = sec => Math.floor(sec / 60) + ':' + ('0' + Math.floor(sec % 60)).slice(-2)
function opsTimesOf(s, p, id, way, n, log, state) {
  p.tell(TR('op.time.head', TR('op.' + id + '.name'), TR('op.' + id + '.way.' + way), String(n), TR('op.state.' + state)).color('gold'))
  let total = 0, plan = 0
  log.forEach(line => {
    total += line.sec
    plan += line.min
    let who = Object.keys(line.players).map(name => name + ' ' + opsTime(line.players[name])).join(', ')
    let key = line.skipped ? 'op.time.skipped' : line.failed ? 'op.time.failed' : 'op.time.line'
    p.tell(TR(key, TR('op.' + id + '.step.' + line.step), opsTime(line.sec), String(line.min), who).color('gray'))
    console.info(`[mission] ${id}/${way} ${line.step} players=${n} seconds=${line.sec} plan=${line.min}min ${who}`)
  })
  p.tell(TR('op.time.total', opsTime(total), String(plan), String(opsEstimate(id, way))).color('white'))
}
function opsTimes(s, p) {
  let data = opsLoad(s)
  if (opsLive(data)) {
    let run = data.run, step = opsNow(run)
    let now = { step: step.id, sec: Math.round(run.cur.sec), min: step.min, players: run.cur.players }
    opsTimesOf(s, p, run.id, run.way, run.n, run.log.concat([now]), 'run')
  }
  let past = opsHistory(s)
  past.slice(0, 3).forEach(h => opsTimesOf(s, p, h.id, h.way, h.n, h.log, h.won ? 'won' : 'lost'))
  let tenders = typeof tenderTimes == 'function' && tenderTimes(s, p) // dune_tender.js
  const raided = typeof drdTimes == 'function' && drdTimes(s, p) // dune_raid.js
  const dug = typeof digTimes == 'function' && digTimes(s, p)   // dune_dig.js
  let told = typeof councilTimes == 'function' ? councilTimes(s, p) : 0
  const judged = typeof cmsTimes == 'function' && cmsTimes(s, p) // dune_commission.js
  const flown = typeof flyTimes == 'function' && flyTimes(s, p) // dune_trials.js
  const laid = typeof qtrTimes == 'function' && qtrTimes(s, p) // dune_quarters.js
  const crossed = typeof crsTimes == 'function' && crsTimes(s, p) // dune_crossing.js
  const hunted = typeof hntTimes == 'function' && hntTimes(s, p) // dune_hunt.js
  const heard = typeof dstTimes == 'function' && dstTimes(s, p) // dune_distrans.js
  const drawn = typeof frtTimes == 'function' && frtTimes(s, p) // dune_fort.js
  if (!opsLive(data) && !past.length && !tenders && !raided && !dug && !told && !judged && !flown && !laid && !crossed && !hunted && !heard && !drawn) p.tell(TR('op.time.none').color('gray'))
}
function opsOperator(s, p, what) {
  let data = opsLoad(s)
  if (what == 'reset') {
    data.done = {}
    opsForget(data)
    opsBarOff(s)
    opsMem.ready = {}
    opsSave(s, data)
    opsSweep(s, data)
    opsTrash(s, data)
    p.tell(TR('op.reset').color('gray'))
    return
  }
  if (!opsLive(data)) { p.tell(TR('op.none').color('gray')); return }
  if (what == 'skip') opsAdvance(s, data, true)
  if (what == 'fail') opsLose(s, data, true)
}

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    const p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let start = C.literal('start')
  Object.keys(OPS).filter(id => !OPS[id].hidden).forEach(id => {
    let one = C.literal(id)
    Object.keys(OPS[id].ways).forEach(way => { one.then(C.literal(way).executes(later((s, p) => opsStartCmd(s, p, id, way)))) })
    start.then(one)
  })
  e.register(C.literal('dune_mission').executes(later((s, p) => opsCard(s, p, false)))
    .then(C.literal('won').executes(later((s, p) => opsCard(s, p, false, true))))
    .then(start)
    .then(C.literal('give').executes(later(opsGiveCmd)))
    .then(C.literal('stop').executes(later(opsStopCmd)))
    .then(C.literal('times').requires(op).executes(later(opsTimes)))
    .then(C.literal('skip').requires(op).executes(later((s, p) => opsOperator(s, p, 'skip'))))
    .then(C.literal('fail').requires(op).executes(later((s, p) => opsOperator(s, p, 'fail'))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => opsOperator(s, p, 'reset')))))
})
