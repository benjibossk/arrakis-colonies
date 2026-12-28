// priority: 1
// The guerrilla: one column of the enemy, tracked, ambushed and robbed. Pure rules (tools/test_ambush.js); the
// world is dune_ambush.js. Times are seconds, places are blocks, a state is plain data.
const AMB_CART_SPEED = 1.2, AMB_GAP = 8, AMB_HALF = 70, AMB_ROUTE = 110, AMB_ROAD = 3
const AMB_TRACKS = 3, AMB_CHARGES = 3, AMB_LOOKOUTS = 2
const AMB_SPAN = { tracks: 420, setup: 540, march: 150, fight: 240, flee: 300 }
const AMB_PARTS = ['head', 'carts', 'tail']
// A cargo: what the players carry away, what it costs the enemy (denied, whether taken or burnt)
const AMB_CARGO = {
  rations: { items: [['minecraft:bread', 32], ['legendarysurvivaloverhaul:purified_water_bottle', 8]], depot: { bread: 32, water: 8 },
    supply: 1, pool: 3, aim: false, force: 0 },
  arms: { items: [['minecraft:gunpowder', 16], ['create:iron_sheet', 24]], depot: { powder: 16, sheet: 24 },
    supply: 1, pool: 5, aim: false, force: 2 },
  spice: { items: [['dune:solari', 40]], depot: {}, supply: 2, pool: 0, aim: true, force: 0 },
}
const AMB_KINDS = Object.keys(AMB_CARGO)
// Loads the enemy can put on the road: three at most, one back every two war days, never more
const AMB_LOADS = 3, AMB_LOAD_DAYS = 2

// A small draw that a save can carry
function ambRnd(a) {
  a.seed = (a.seed * 48271) % 2147483647
  return (a.seed - 1) / 2147483646
}

const ambMemory = () => ({ v: 1, routes: [], parts: [], done: 0, stock: {} })

function ambLoads(mem, foe, day) {
  let st = mem.stock[foe]
  if (!st) st = mem.stock[foe] = { loads: AMB_LOADS, day: day }
  if (day < st.day) st.day = day // the war was begun again
  let back = Math.floor((day - st.day) / AMB_LOAD_DAYS)
  if (back > 0) {
    st.loads = Math.min(AMB_LOADS, st.loads + back)
    st.day += back * AMB_LOAD_DAYS
  }
  return st.loads
}

// 16 alone, two more for each player, 24 at most
const ambSize = players => Math.max(16, Math.min(24, 14 + 2 * Math.max(1, players)))
const ambAllies = players => players <= 1 ? 2 : 0

// The part struck twice among the last three: the column learns
function ambHabit(list) {
  let best = '', n = 1
  list.forEach(v => {
    let seen = list.filter(w => w === v).length
    if (seen > n) { best = v; n = seen }
  })
  return best
}

// Men of each section; the one that was struck most gets four of the others' men
function ambSections(total, habit) {
  let third = Math.floor(total / 3)
  let men = { head: third, carts: total - 2 * third, tail: third }
  if (!habit) return men
  AMB_PARTS.filter(p => p != habit).forEach(p => { men[p] -= 2 })
  men[habit] += 4
  return men
}

// The road of route k: it crosses the point the players are heading for, at right angles to their walk
function ambRoad(o, bearing) {
  let cx = o.x + Math.cos(bearing) * AMB_ROUTE, cz = o.z + Math.sin(bearing) * AMB_ROUTE
  let tx = -Math.sin(bearing), tz = Math.cos(bearing)
  return { x: Math.round(cx), z: Math.round(cz), ax: Math.round(cx - tx * AMB_HALF), az: Math.round(cz - tz * AMB_HALF),
    bx: Math.round(cx + tx * AMB_HALF), bz: Math.round(cz + tz * AMB_HALF) }
}

// o: where the hunt begins. null: the enemy has nothing left to send
function ambNew(mem, house, foe, players, seed, o, day) {
  if (ambLoads(mem, foe, day) < 1) return null
  let a = { v: 1, house: house, foe: foe, players: Math.max(1, players), seed: seed % 2147483646 + 1, o: { x: Math.round(o.x), z: Math.round(o.z) },
    phase: 'tracks', t: 0, guess: -1, site: null, exit: null, charges: [], lookouts: [], thumper: null, fuse: 'carts', d: 0,
    halted: [false, false, false], struck: false, gone: [false, false, false], burnt: [false, false, false], cargo: '', taken: '',
    carrier: '', seen: false, routes: [], tracks: [] }
  ambRnd(a)
  let turn = ambRnd(a) * Math.PI * 2
  for (let i = 0; i < 3; i++) a.routes.push(ambRoad(a.o, turn + i * Math.PI * 2 / 3))
  // the column avoids the road where it was struck last
  let last = mem.routes.length ? mem.routes[mem.routes.length - 1] : -1
  let pool = [0, 1, 2].filter(i => i != last)
  if (last >= 0 && ambRnd(a) < 0.15) pool = [0, 1, 2]
  a.real = pool[Math.floor(ambRnd(a) * pool.length)]
  a.cargo = AMB_KINDS[Math.floor(ambRnd(a) * AMB_KINDS.length)]
  let habit = ambHabit(mem.parts.slice(-3))
  a.men = ambSections(ambSize(a.players), habit)
  // the cargo rides away from the part it was robbed from
  let carts = [0, 1, 2].filter(i => AMB_PARTS[i] != habit)
  a.cargoAt = carts[Math.floor(ambRnd(a) * carts.length)]
  // after two ambushes it leaves a false trail
  a.decoy = mem.done >= 2
  let bad = a.decoy ? Math.floor(ambRnd(a) * AMB_TRACKS) : -1
  let wrong = (a.real + 1 + Math.floor(ambRnd(a) * 2)) % 3
  let spin = ambRnd(a) * Math.PI * 2
  for (let i = 0; i < AMB_TRACKS; i++) {
    let w = spin + i * Math.PI * 2 / AMB_TRACKS, r = 30 + ambRnd(a) * 25
    a.tracks.push({ x: Math.round(a.o.x + Math.cos(w) * r), z: Math.round(a.o.z + Math.sin(w) * r), route: i == bad ? wrong : a.real, read: false })
  }
  return a
}

// The column is put on the road: its load leaves the enemy's stock
function ambTakeLoad(mem, a, day) {
  if (ambLoads(mem, a.foe, day) < 1) return false
  mem.stock[a.foe].loads--
  return true
}
const ambGiveBack = (mem, a) => { let st = mem.stock[a.foe]; if (st) st.loads = Math.min(AMB_LOADS, st.loads + 1) }

// The compass word of a heading: n ne e se s sw w nw (north is -z)
function ambWay(dx, dz) {
  let k = Math.round(Math.atan2(dx, -dz) / (Math.PI / 4))
  return ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'][(k + 8) % 8]
}
const ambRouteWay = (a, k) => ambWay(a.routes[k].x - a.o.x, a.routes[k].z - a.o.z)

function ambRead(a, i) {
  let t = a.tracks[i]
  if (!t || t.read) return null
  t.read = true
  let n = a.tracks.filter(q => q.read).length
  // what a track says: where the column goes; how heavy its carts are; how many walk
  return { way: ambRouteWay(a, t.route), n: n, load: n == 2 ? a.cargo : '', men: n == 3 ? a.men.head + a.men.carts + a.men.tail : 0 }
}
const ambReadCount = a => a.tracks.filter(q => q.read).length

function ambGuess(a, k) {
  if (a.phase != 'tracks') return 'late'
  if (ambReadCount(a) < 2) return 'unread'
  if (!(k >= 0 && k < 3)) return 'unknown'
  a.guess = k
  ambPhase(a, 'setup')
  return ''
}

function ambPhase(a, name) { a.phase = name; a.t = 0 }
const ambRouteOf = a => a.routes[a.phase == 'setup' || a.phase == 'tracks' ? Math.max(0, a.guess) : a.real]

// How far a point is from the road, and how far along it
function ambAlong(route, x, z) {
  let dx = route.bx - route.ax, dz = route.bz - route.az, len = Math.sqrt(dx * dx + dz * dz)
  let k = Math.max(0, Math.min(1, ((x - route.ax) * dx + (z - route.az) * dz) / (len * len)))
  let px = route.ax + dx * k, pz = route.az + dz * k
  return { off: Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)), d: k * len, len: len }
}
function ambPoint(route, d) {
  let dx = route.bx - route.ax, dz = route.bz - route.az, len = Math.sqrt(dx * dx + dz * dz)
  let k = Math.max(0, Math.min(1, d / len))
  return { x: route.ax + dx * k, z: route.az + dz * k }
}
// Cart i: the head leads, the others follow at AMB_GAP
const ambCartDist = (a, i) => a.halted[i] ? a.stop[i] : Math.max(0, a.d - i * AMB_GAP)
const ambCartAt = (a, i) => ambPoint(a.routes[a.real], ambCartDist(a, i))

// The kill position: sand or rock under it, how far above the road
function ambSite(a, x, z, sand, rise) {
  if (a.phase != 'setup') return 'late'
  if (ambAlong(a.routes[a.guess], x, z).off > 40) return 'far'
  a.site = { x: Math.floor(x), z: Math.floor(z), sand: !!sand, high: rise >= 3 }
  return ''
}
function ambExit(a, x, z, sand) {
  if (a.phase != 'setup') return 'late'
  if (ambAlong(a.routes[a.guess], x, z).off < 60) return 'near'
  a.exit = { x: Math.floor(x), z: Math.floor(z), sand: !!sand }
  return ''
}
// A charge is laid on the road: of the guessed route before the column shows, of the real one after
function ambCharge(a, x, z) {
  if (a.phase != 'setup' && a.phase != 'march') return 'late'
  let route = ambRouteOf(a), at = ambAlong(route, x, z)
  if (at.off > AMB_ROAD) return 'road'
  if (a.charges.length >= AMB_CHARGES) return 'full'
  if (a.charges.some(c => Math.abs(c.x - x) < 2 && Math.abs(c.z - z) < 2)) return 'there'
  a.charges.push({ x: Math.floor(x), z: Math.floor(z), used: false })
  return ''
}
function ambLookout(a, x, z) {
  if (a.phase != 'setup') return 'late'
  if (a.lookouts.length >= AMB_LOOKOUTS) return 'full'
  if (ambAlong(a.routes[a.guess], x, z).off > 80) return 'far'
  a.lookouts.push({ x: Math.floor(x), z: Math.floor(z) })
  return ''
}
// A thumper on the sand, not on the road: part of the escort goes to silence it
function ambThumper(a, x, z, sand) {
  if (a.phase != 'setup' && a.phase != 'march' && a.phase != 'fight') return false
  let off = ambAlong(ambRouteOf(a), x, z).off
  if (!sand || off < 15 || off > 100) return false
  a.thumper = { x: Math.floor(x), z: Math.floor(z) }
  return true
}
function ambFuse(a, part) {
  if (a.phase != 'setup' && a.phase != 'march') return 'late'
  if (AMB_PARTS.indexOf(part) < 0) return 'unknown'
  a.fuse = part
  return ''
}

// The column is on the road
function ambMarch(a) {
  a.d = 0
  a.stop = [0, 0, 0]
  ambPhase(a, 'march')
}
// The time the guards stay stunned by a blast: longer from high ground, none when the column was not there to be
// ambushed
const ambStun = a => a.guess != a.real ? 0 : a.site && a.site.high ? 8 : 4

// A cart is halted, and those behind cannot pass
function ambHalt(a, i) {
  for (let j = i; j < 3; j++) if (!a.halted[j] && !a.gone[j]) {
    a.stop[j] = ambCartDist(a, j)
    a.halted[j] = true
  }
}

// One second of the column. Returns the events: blast (i = charge, cart), escaped (cart), arrive (the lookouts
// see it), lost (the fight is over and the cargo is away)
function ambStep(a) {
  let ev = []
  a.t++
  if (a.phase == 'march' || a.phase == 'fight') {
    let route = a.routes[a.real], len = ambAlong(route, route.bx, route.bz).len
    a.d += AMB_CART_SPEED
    for (let i = 0; i < 3; i++) {
      if (a.halted[i] || a.gone[i]) continue
      if (ambCartDist(a, i) >= len) { a.gone[i] = true; ev.push({ k: 'escaped', cart: i }) }
    }
    let lead = AMB_PARTS.indexOf(a.fuse), at = ambCartAt(a, lead)
    if (!a.halted[lead] && !a.gone[lead]) a.charges.some((c, n) => {
      if (c.used || (c.x - at.x) * (c.x - at.x) + (c.z - at.z) * (c.z - at.z) > 6.25) return false
      c.used = true
      a.struck = true
      ambHalt(a, lead)
      ev.push({ k: 'blast', n: n, cart: lead })
      if (a.phase == 'march') ambPhase(a, 'fight')
      return true
    })
    if (!a.seen && a.lookouts.length && a.d >= 10) { a.seen = true; ev.push({ k: 'arrive' }) }
    if (a.gone[a.cargoAt]) ev.push({ k: 'lost' })
    else if (a.phase == 'march' && a.t >= AMB_SPAN.march) ev.push({ k: 'lost' })
    else if (a.phase == 'fight' && a.t >= AMB_SPAN.fight) ev.push({ k: 'lost' })
  } else if (a.phase == 'setup') {
    if (a.t >= AMB_SPAN.setup) ev.push({ k: 'march' })
  } else if (a.phase == 'tracks') {
    if (a.t >= AMB_SPAN.tracks) ev.push({ k: 'lost' })
  } else if (a.phase == 'flee') {
    if (a.t >= AMB_SPAN.flee) ev.push({ k: 'lost' })
  }
  return ev
}

// guards: enemy soldiers within reach of the cart. A moving cart cannot be opened
function ambCanOpen(a, i, guards) {
  if (a.phase != 'fight') return a.phase == 'march' ? 'moving' : 'late'
  if (!(i >= 0 && i < 3) || !a.halted[i] || a.burnt[i]) return 'moving'
  if (guards > 2) return 'guarded'
  return ''
}
// how: take | burn. Only the loaded cart gives anything; an empty one is told and left
function ambOpen(a, i, guards, how, who) {
  let why = ambCanOpen(a, i, guards)
  if (why) return why
  if (i != a.cargoAt) { a.burnt[i] = true; return 'empty' }
  a.burnt[i] = true
  a.taken = how
  a.carrier = who
  ambPhase(a, 'flee')
  return ''
}
const ambArrived = (a, x, z) => a.phase == 'flee' && !!a.exit && (x - a.exit.x) * (x - a.exit.x) + (z - a.exit.z) * (z - a.exit.z) <= 36

// What the escape brings: the loot when it was taken, and in both cases what the enemy lost
function ambResult(a) {
  let c = AMB_CARGO[a.cargo], take = a.taken == 'take'
  return { items: take ? c.items : [], depot: take ? c.depot : {}, force: take ? c.force : 0, supply: c.supply, pool: c.pool, aim: c.aim }
}

// What the column remembers of an ambush that struck it
function ambRecord(mem, a) {
  if (!a.struck) return
  mem.routes = mem.routes.concat([a.real]).slice(-3)
  mem.parts = mem.parts.concat([a.fuse]).slice(-3)
  mem.done++
}
