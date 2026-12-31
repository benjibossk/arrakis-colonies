// priority: 1
// The player's own spice harvest: the rules, without the game (tested by tools/test_spicerun.js). The game is in dune_spr.js.
// One harvester, leased with its crew of six soldiers. Time is counted in seconds of work. The delays of the worm are
// those of the harvest patrols: they are handed to sprNew by the game, never written twice.
//
// What the leader decides: the field, where each man stands, the answer to each call of the harvester, whether the
// carryall waits overhead, and when to call it up.

const SPR = {
  men: 6,
  posts: ['machine', 'watch', 'north', 'east', 'south', 'west', 'follow'],
  flight: { base: 150, circle: 40 },  // seconds for the carryall to come
  hook: 20,                           // and to hook the machine
  blind: 90,                          // without a lookout the crew only hears the worm this long before it
  callFirst: 45, callEvery: 75, callAnswer: 40,
  holdMax: 144,
  fee: 40,                            // solari, paid to lease the harvester
  scout: 10,                          // solari to buy off the raiders
  absent: 600,                        // seconds with nobody near before the machine is sent home
  gone: 120,                          // seconds with no one of the crew in the game, once the worm is heard
  towed: 0.5,                         // what is paid when the machine is towed home without the carryall
  fuel: 0.05,                         // spice a second, a quarter of the poorest field, while the carryall waits overhead
  early: 20,                          // a lookout sees raiders this long before they come
  raidMost: 9,
  rest: 36000                         // ticks between two harvests of a server: 30 minutes
}
// spice: a minute of work; sign: seconds of work before the worm hears; waves: seconds at which raiders come;
// raid: raiders of one wave for one player; flight: seconds more for the carryall
const SPR_FIELDS = {
  calm: { spice: 12, sign: 540, waves: [300], raid: 2, flight: 0 },
  rich: { spice: 20, sign: 360, waves: [150, 290], raid: 3, flight: 0 },
  contested: { spice: 18, sign: 480, waves: [120, 270, 420], raid: 3, flight: 0 },
  open: { spice: 17, sign: 300, waves: [180], raid: 2, flight: 0 },
  storm: { spice: 17, sign: 450, waves: [240], raid: 2, flight: 40 }
}
const SPR_CALLS = ['push', 'scout', 'filter', 'vein', 'rumble']
const SPR_SIDES = ['north', 'east', 'south', 'west']

function sprRand(o) {
  o.seed = (o.seed * 48271) % 2147483647
  return o.seed / 2147483647
}
const sprSeed = n => (Math.floor(Math.abs(n)) % 2147483646) + 1

// Three different fields, each with a bearing (radians) and a distance in blocks: the choice of the site
function sprOffer(seed) {
  const o = { seed: sprSeed(seed) }, kinds = Object.keys(SPR_FIELDS), out = []
  for (let i = 0; i < 4; i++) sprRand(o)
  while (out.length < 3) {
    let k = kinds.splice(Math.floor(sprRand(o) * kinds.length), 1)[0]
    out.push({ kind: k, way: sprRand(o) * Math.PI * 2, far: 250 + Math.round(sprRand(o) * 5) * 50 })
  }
  return out
}

// o: { id, owner, kind, house, wait, spot, lure, seed, depot, test }
// wait: seconds from worm sign to the worm; spot: how much sooner an airborne spotter sees it; lure: seconds a thumper gives
function sprNew(o) {
  const f = SPR_FIELDS[o.kind]
  if (!f) return null
  const run = {
    id: o.id, owner: o.owner, crew: [o.owner], kind: o.kind, house: o.house, test: !!o.test,
    wait: o.wait, spot: o.spot, lure: o.lure, depot: o.depot || {},
    phase: 'new', t: 0, age: 0, absent: 0, spice: 0,
    posts: {}, raiders: 0, waves: f.waves.slice(), waveSide: null, warnedWave: false, waveMore: 0, waveOff: false,
    sign: f.sign, signed: false, worm: null, warned: false, spotted: false, lured: false,
    carry: 'base', eta: null, extra: f.flight, stop: 0, boost: 1, boostFor: 0,
    call: null, deck: [], next: SPR.callFirst, seed: sprSeed(o.seed || 1)
  }
  SPR.posts.forEach(p => { run.posts[p] = 0 })
  run.posts.machine = SPR.men
  return run
}

const sprMen = run => SPR.posts.reduce((n, p) => n + run.posts[p], 0)

// n men to a post: taken from the machine first, then from the others. Returns how many stand there
function sprAssign(run, post, n) {
  if (SPR.posts.indexOf(post) < 0) return -1
  n = Math.max(0, Math.min(sprMen(run), Math.floor(n)))
  let need = n - run.posts[post]
  if (need < 0) {
    // those taken off a post go back to the machine
    run.posts[post] = n
    if (post != 'machine') run.posts.machine -= need
    else run.posts.follow -= need
    return n
  }
  SPR.posts.forEach(p => {
    if (p == post || need <= 0) return
    let k = Math.min(need, run.posts[p])
    run.posts[p] -= k
    run.posts[post] += k
    need -= k
  })
  return run.posts[post]
}

// A soldier of this post died
function sprFall(run, post) {
  if (run.posts[post] > 0) { run.posts[post]--; return true }
  return false
}

// Raiders of one wave: two more for each player after the first, one more on harsh, one less on story
function sprRaidSize(base, players, diff) {
  const more = diff == 'harsh' ? 1 : diff == 'story' ? -1 : 0
  return Math.max(1, Math.min(SPR.raidMost, base + 2 * (Math.max(1, players) - 1) + more))
}

const sprFlight = run => SPR.flight[run.carry] + run.extra + SPR.hook

// The carryall is called: it cannot be sent back. Returns the second at which the machine is in the air
function sprLift(run) {
  if (run.phase != 'work' || run.eta !== null) return null
  run.eta = run.t + sprFlight(run)
  run.call = null
  return run.eta
}

function sprCircle(run, on) {
  if (run.eta !== null) return false
  run.carry = on ? 'circle' : 'base'
  return true
}

// The answer to the call of the harvester. No answer is a "no"
function sprAnswer(run, yes) {
  if (!run.call) return null
  const id = run.call.id
  run.call = null
  run.next = run.t + SPR.callEvery
  if (id == 'push' && yes) {            // harder engines: more spice, the worm hears sooner
    run.boost = 1.3
    run.boostFor = 150
    run.sign = Math.max(run.t + 1, run.sign - 45)
  }
  if (id == 'scout') {                  // pay the scout off, or the next raiders come in greater number
    if (yes) run.waveOff = true
    else run.waveMore++
  }
  if (id == 'filter') {                 // clean the filters and lose time, or run clogged
    if (yes) { run.stop = 40; run.sign += 30 }
    else { run.boost = 0.7; run.boostFor = 120 }
  }
  if (id == 'vein' && yes) {            // drive onto the vein: spice now, a rough spot to hook
    run.spice = Math.min(SPR.holdMax, run.spice + 16)
    run.extra += 30
  }
  if (id == 'rumble' && yes) {          // engines off until the sand is quiet
    run.stop = 30
    run.sign += 60
  }
  return id
}

function sprDraw(run) {
  // no scout once the last wave is gone, no vein once the hold is full
  if (!run.deck.length) run.deck = SPR_CALLS.slice()
  let list = run.deck.filter(id => (id != 'scout' || run.waves.length > 0) && (id != 'vein' || run.spice < SPR.holdMax - 16))
  if (!list.length) list = ['rumble']
  const id = list[Math.floor(sprRand(run) * list.length)]
  run.deck.splice(run.deck.indexOf(id), 1)
  return id
}

// One second of the harvest. see: { present, online, over, lookouts, air, lured, players, diff }
// over: raiders on the machine beyond those who hold them off. Returns what happened, in order.
function sprStep(run, see) {
  const out = []
  if (run.phase != 'work') return out
  // Nobody left in the game once the worm is heard: the clock waits, then the machine is towed home
  if (!see.online && (run.signed || run.eta !== null)) {
    if (++run.absent >= SPR.gone) return sprClose(run, 'recalled', out)
    return out
  }
  // Before worm sign the harvest waits for its people; after it, the worm does not
  if (!see.present && !run.signed && run.eta === null) {
    if (++run.absent >= SPR.absent) return sprClose(run, 'recalled', out)
    return out
  }
  run.absent = 0
  run.t++
  const f = SPR_FIELDS[run.kind]
  if (run.stop > 0) run.stop--
  else run.spice = Math.min(SPR.holdMax, run.spice + f.spice / 60 * run.boost)
  if (run.boostFor > 0 && --run.boostFor == 0) run.boost = 1
  if (see.over > 0) run.spice = Math.max(0, run.spice - Math.min(3, see.over) * (run.depot.repair ? 0.5 : 1))
  if (run.carry == 'circle' && run.eta === null && !run.depot.fuel) run.spice = Math.max(0, run.spice - SPR.fuel)

  if (run.call && run.t >= run.call.until) out.push({ what: 'lapsed', id: sprAnswer(run, false) })
  if (!run.signed && run.eta === null && !run.call && run.t >= run.next) {
    run.call = { id: sprDraw(run), until: run.t + SPR.callAnswer }
    out.push({ what: 'call', id: run.call.id })
  }

  if (run.waves.length) {
    let at = run.waves[0]
    if (run.waveSide === null) run.waveSide = SPR_SIDES[Math.floor(sprRand(run) * 4)]
    if (!run.warnedWave && !run.waveOff && see.lookouts > 0 && run.t >= at - SPR.early && run.t < at) {
      run.warnedWave = true
      out.push({ what: 'scouted', side: run.waveSide, left: at - run.t })
    }
    if (run.t >= at) {
      run.waves.shift()
      if (run.waveOff) out.push({ what: 'bought' })
      else {
        let n = sprRaidSize(f.raid + run.waveMore, see.players, see.diff)
        run.raiders += n
        out.push({ what: 'wave', side: run.waveSide, n: n })
      }
      run.waveOff = false
      run.waveMore = 0
      run.waveSide = null
      run.warnedWave = false
    }
  }

  if (see.air && !run.spotted && !run.signed && run.t >= run.sign - run.spot) {
    run.spotted = true
    out.push({ what: 'spotted', left: run.sign - run.t })
  }
  if (!run.signed && run.t >= run.sign) {
    run.signed = true
    run.call = null
    run.worm = run.t + run.wait
    out.push({ what: 'sign' })
  }
  // a thumper beating far away draws the worm aside once
  if (see.lured && !run.lured && run.signed) {
    run.lured = true
    run.worm += run.lure
    out.push({ what: 'lured', by: see.lured })
  }
  if (run.signed && !run.warned && (see.lookouts > 0 || run.worm - run.t <= SPR.blind)) {
    run.warned = true
    out.push({ what: 'warn', left: run.worm - run.t, seen: see.lookouts > 0 })
  }
  // the carryall first: a machine hooked at the last second is saved
  if (run.eta !== null && run.t >= run.eta && (!run.signed || run.eta <= run.worm)) return sprClose(run, 'saved', out)
  if (run.signed && run.t >= run.worm) return sprClose(run, 'taken', out)
  return out
}

// The end, once: what = 'saved' | 'recalled' | 'taken'
function sprClose(run, what, out) {
  run.phase = 'done'
  run.result = what
  run.call = null
  out.push({ what: what })
  return out
}

// What each of the crew gets: whole spice, the leader takes what does not divide. Sorting at the depot: 15% more.
// Towed home without the carryall: half, or stopping just before the sign would beat every other choice
function sprShares(run) {
  if (run.result == 'taken') return {}
  const all = Math.floor(run.spice * (run.depot.sort ? 1.15 : 1) * (run.result == 'recalled' ? SPR.towed : 1)), out = {}
  const each = Math.floor(all / run.crew.length)
  run.crew.forEach(id => { out[id] = each })
  out[run.owner] = (out[run.owner] || 0) + all - each * run.crew.length
  return out
}

// What the blocks by the depot give. ids: those found around it
// How hard the hired carryall flies forward (north, -z) to come to stand over a point: eased near it, both ways
const sprDrive = (shipZ, z) => Math.max(-1, Math.min(1, (shipZ - z) / 40))

function sprDepot(ids) {
  return {
    repair: ids.some(id => id.indexOf('anvil') >= 0),
    fuel: ids.indexOf('minecraft:barrel') >= 0,
    sort: ids.indexOf('minecraft:hopper') >= 0
  }
}
