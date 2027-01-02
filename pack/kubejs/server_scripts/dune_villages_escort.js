// Living villages: the caravan. A village known well sends its goods to the next one by the road, and asks a player to walk with them.
// It leaves from the card of the village, once a day. It moves only while a player is near, stops when a band falls on it, and pays
// for what is left of the load. A caravan lost costs nothing to anybody. Design: docs/LIVING_VILLAGES.md, part 5.
// The band is the same for one player or for eight. The soldiers are those of the raids (dune_villages_raids.js), with their tags.
// Cost: nothing without a caravan; then one look a second, and its beasts moved each tick.
// What lives is kept in memory only: a stop of the server ends the walk, and nobody has lost.
const VES = {
  ends: 60, gate: 100,            // blocks from a village to the end of its road; the caravan stays out of the streets
  least: 120, long: 600,          // blocks of road: too short to be worth a walk; from there on, two bands instead of one
  near: 40, keep: 64, speed: 2.8, // blocks: who leads it on, who still takes part; blocks a second
  wait: 300, alone: 90,           // seconds without anybody: before it leaves, and on the way
  beasts: 3, gap: 5,              // the beasts, and the blocks between them
  foes: [4, 5], mates: 2, lost: 24, rings: [28, 22, 34], tries: 20,   // lost: blocks from where a guard held by the ground is brought back
  fight: 120, reach: 5, steal: 2, // seconds of a fight; blocks from a beast to take of its load; how much of a hundred in a second at most
  pay: 20, go: 8, there: 6, seen: 30 // solaris for a whole load, points here and there, and the seconds one must have walked with it
}
const vesMem = { run: null, summoning: false, num: 0 }

// ---------- the way, without the game (tools/test_village_escort.js) ----------
// Where the caravan is: between the corners i - 1 and i + 1, k steps of 32 along that bend. The corners not laid yet may still move,
// so that the place is never kept as a length
function vesAt(path, at) {
  const line = vroBend(path, at.i), n = Math.min(31, Math.floor(at.k)), t = at.k - n
  return [line[n][0] + (line[n + 1][0] - line[n][0]) * t, line[n][1] + (line[n + 1][1] - line[n][1]) * t]
}
// so many blocks forward; false at the end of the road
function vesMove(path, at, blocks) {
  let left = blocks
  while (left > 0) {
    let line = vroBend(path, at.i), n = Math.min(31, Math.floor(at.k))
    let step = Math.hypot(line[n + 1][0] - line[n][0], line[n + 1][1] - line[n][1]), rest = step * (n + 1 - at.k)
    if (rest > left) { at.k += left / step; return true }
    left -= rest
    at.k = n + 1
    if (at.k < 32) continue
    if (at.i >= path.length - 1) return false
    at.i++
    at.k = 0
  }
  return true
}
const vesFar = (path, at, end) => { const p = vesAt(path, at), c = path[end ? path.length - 1 : 0]; return Math.hypot(p[0] - c[0], p[1] - c[1]) }
// the walk of a road: where it starts and its length, out of the streets at both ends. null when too little is left
function vesWalk(path) {
  const at = { i: 0, k: 0 }
  let n = 0
  while (vesFar(path, at, false) < VES.gate) if (!vesMove(path, at, 4)) return null
  const from = { i: at.i, k: at.k }
  while (vesFar(path, at, true) > VES.gate) { if (!vesMove(path, at, 4)) break; n += 4 }
  return n < VES.least ? null : { at: from, long: n }
}
const vesBands = long => long < VES.long ? [0.5] : [0.33, 0.7]
const vesPay = load => Math.max(1, Math.round(VES.pay * load / 100))

// ---------- the road of the day ----------
// path: from the village to the other end, as the road is now
function vesPath(s, run) {
  const e = vroLoad(s)[run.road]
  if (!e || !e.p) return null
  const path = vroOpen(e.p)
  return run.back ? path.reverse() : path
}
function vesRoad(s, v) {
  const list = []
  vroList(s).forEach(r => {
    if (r.dim != v.dim || r.path.length < 2 || (r.laid && !r.whole)) return
    const a = r.path[0], b = r.path[r.path.length - 1], back = Math.hypot(b[0] - v.x, b[1] - v.z) <= VES.ends
    if (!back && Math.hypot(a[0] - v.x, a[1] - v.z) > VES.ends) return
    const way = vesWalk(back ? r.path.slice().reverse() : r.path), end = back ? a : b
    if (way) list.push({ road: r.key, back: back, at: way.at, long: way.long, end: { x: end[0], z: end[1] } })
  })
  return list.length ? list[(vilHash(v.k + 'way') + vilDay(s)) % list.length] : null
}
const vesName = (st, dim, end) => { const o = vilNear(st, dim, end.x, end.z, VES.ends); return o ? vilSietch(o) : TR('vil.escort.unknown') }
// the walk a village offers this player today, or null
function vesOffer(s, p, v) {
  if (vesMem.run || v.es === vilDay(s) || Number(s.getWorldData().getDifficulty().getId()) == 0) return null
  if (!vilGuest(p, v) || !vilAwake(v, vilEra(s)) || vilRaided(v, vrdTime(s)) || vilFighting(v.k)) return null
  const id = String(p.uuid)
  return vilOwn(v, id) >= VIL.tiers[1] || v.chief == id ? vesRoad(s, v) : null
}
function vesCard(s, p, v, st) {
  if (vesMem.run && vesMem.run.k == v.k) return p.tell(TR('vil.escort.out').color('gray'))
  const o = vesOffer(s, p, v)
  if (!o) return
  p.tell(TR('vil.escort.card', vesName(st, v.dim, o.end), VES.pay).color('aqua'))
  dvTellraw(s, p, ['  ', dvButton('vil.escort_button', 'green', '/dune_village escort')])
}
function vesAsk(s, p) {
  const h = vilHere(p)
  if (!h) return
  if (!vilGuest(p, h.v)) return vilNo(p, vilWord(h.v, 'side'))
  if (vrdBusy(s)) return vilNo(p, 'escort.busy')
  const v = h.v, o = vesOffer(s, p, v), day = vilDay(s)
  if (!o) return vilOwn(v, String(p.uuid)) < VIL.tiers[1] && v.chief != String(p.uuid) ? vilNo(p, 'escort.trust') : vilNo(p, 'escort.none')
  if (!vrdEdit(s, v.k, q => { q.es = day })) return
  const path = vesPath(s, o), c = vesAt(path, o.at)
  const run = { k: v.k, v: v, dim: v.dim, tag: 'ves' + Date.now().toString(36) + (++vesMem.num), road: o.road, back: o.back, at: o.at, long: o.long, done: 0, end: o.end, name: vesName(h.st, v.dim, o.end),
    x: c[0], z: c[1], trail: [], beasts: [], load: 100, bands: vesBands(o.long), band: 0, miss: 0, mates: VES.mates, going: false, fight: false, t: 0, alone: 0, n: 0, dead: 0, gone: 0,
    men: {}, fell: {}, tagged: [], foe: vrdFoe(v, day, vilEra(s), [getFaction(p)]) }
  vesTrail(path, run)
  vesMem.run = run
  p.tell(TR('vil.escort.go', run.name).color('green'))
  p.tell(opsWhere(p, { dim: run.dim, x: run.x, z: run.z }))
  playNote(s, 'escort|go|' + vilHouse(v))   // dune_playlog.js
}

// ---------- the beasts ----------
const VES_BEASTS = { 'dune:arrakis': 'dune_creatures:kulon' }   // elsewhere a mule
;['dune_creatures:kulon', 'minecraft:mule'].forEach(type => {
  // one which comes back with its chunk belongs to a walk which is over, or has been replaced
  EntityEvents.spawned(type, e => { if (!vesMem.summoning && e.entity.getTags().contains('ves') == true) e.cancel() })
})
// the line behind the first beast, before it has walked at all
function vesTrail(path, run) {
  const q = vesAt(path, { i: run.at.i, k: Math.min(32, run.at.k + 1) }), far = Math.hypot(q[0] - run.x, q[1] - run.z) || 1
  const long = VES.gap * VES.beasts
  run.trail = [[run.x - (q[0] - run.x) / far * long, run.z - (q[1] - run.z) / far * long], [run.x, run.z]]
}
// the place so many blocks behind the end of a trail, and the way it looks
function vesBehind(trail, blocks) {
  let left = blocks
  for (let i = trail.length - 1; i > 0; i--) {
    let a = trail[i], b = trail[i - 1], d = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (d && (left <= d || i == 1)) {
      let t = Math.min(1, left / d)
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(b[0] - a[0], a[1] - b[1]) * 180 / Math.PI]
    }
    left -= d
  }
  const c = trail[trail.length - 1]
  return [c[0], c[1], 0]
}
// back: blocks the first beast has still to walk before the end of the trail
function vesDraw(s, run, back) {
  run.beasts.forEach((en, n) => {
    const c = vesBehind(run.trail, back + n * VES.gap), x = Math.floor(c[0]), z = Math.floor(c[1])
    if (en.isAlive() && opsLoaded(s, { dim: run.dim, x: x, z: z })) en.setPositionAndRotation(c[0], opsHigh(s, run, x, z), c[1], c[2], 0)
  })
}
function vesBeasts(s, run) {
  const mark = run.tag + 'b'
  run.beasts.forEach(en => en.discard())
  vesMem.summoning = true
  try {
    for (let n = 0; n < VES.beasts; n++) {
      let c = vesBehind(run.trail, n * VES.gap), x = Math.floor(c[0]), z = Math.floor(c[1])
      opsCmd(s, run.dim, `summon ${VES_BEASTS[run.dim] || 'minecraft:mule'} ${c[0].toFixed(2)} ${opsHigh(s, run, x, z)} ${c[1].toFixed(2)} {Tags:["ves","${mark}"],Tame:1b,ChestedHorse:1b,NoAI:1b,Invulnerable:1b,Silent:0b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty"}`)
    }
  } finally { vesMem.summoning = false }
  run.beasts = opsSoldiers(s, run.dim, mark)
  // their guards come with them: a guard looks for the beast he was given
  opsSoldiers(s, run.dim, run.tag).filter(en => en.getTags().contains('vrd_mate') == true).forEach(en => en.discard())
  const mate = VRD_SIDES[vilHouse(run.v)][1]
  if (mate && run.beasts.length) for (let i = 0; i < run.mates; i++) vrdSummon(s, run, mate, 'mate', vesSpot(s, run), 'escort', null, fieldUuid(run.beasts[0]))   // dune_field.js
  return run.beasts.length > 0
}
// a guard held by a rock or a ditch takes his place again behind the last beast: he walked, the caravan did not wait
function vesGather(s, run) {
  const c = vesBehind(run.trail, VES.beasts * VES.gap), x = Math.floor(c[0]), z = Math.floor(c[1])
  if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) return
  opsSoldiers(s, run.dim, run.tag).forEach(en => {
    if (en.getTags().contains('vrd_mate') == true && Math.hypot(en.x - run.x, en.z - run.z) > VES.lost) en.setPositionAndRotation(x + 0.5, opsHigh(s, run, x, z), z + 0.5, c[2], 0)
  })
}
const vesSpot = (s, run) => { const x = Math.floor(run.x), z = Math.floor(run.z); return { dim: run.dim, x: x, y: opsHigh(s, run, x, z), z: z } }
// nobody rides them nor opens their load
ItemEvents.entityInteracted(e => {
  if (!e.target || e.target.getTags().contains('ves') != true) return
  const run = vesMem.run
  if (run) e.player.setStatusMessage(TR('vil.escort.bar', run.name, Math.max(0, Math.round(run.long - run.done)), Math.round(run.load)).color('gold'))
  e.cancel()
})

// ---------- the walk ----------
const vesMen = (s, run, r) => joueurs(s).filter(p => p.isAlive() && !p.isSpectator() && opsFar(p, run) <= r && vilGuest(p, run.v))
function vesEnd(s, run, how) {
  vesMem.run = null
  opsSoldiers(s, run.dim, run.tag).forEach(en => en.discard())
  opsSoldiers(s, run.dim, run.tag + 'b').forEach(en => en.discard())
  vrdFree(s, run)
  if (how == 'off') return
  playNote(s, 'escort|' + how + '|' + vilHouse(run.v))
  const men = joueurs(s).filter(p => run.men[String(p.uuid)])
  if (how == 'lost') return men.forEach(p => { p.tell(TR('vil.escort.lost').color('gray')); musicMoment(p, 'defeat') })
  const won = men.filter(p => opsFar(p, run) <= VES.keep && run.men[String(p.uuid)] >= VES.seen), pay = vesPay(run.load)
  const raise = (k, n) => vrdEdit(s, k, o => won.forEach(p => vilRaise(vilMan(o, String(p.uuid)), n)))
  const far = vilNear(vilLoad(s), run.dim, run.end.x, run.end.z, VES.ends), v = raise(run.k, VES.go)
  if (far) raise(far.k, VES.there)
  won.forEach(p => {
    p.tell(TR('vil.escort.won', run.name, pay).color('green'))
    if (v) p.tell(TR('vil.escort.stand', vilSietch(v), vilOwn(v, String(p.uuid))).color('gray'))
    dvGive(s, p, DV_MONEY.solari, pay, 'villages_escort')   // dune_voyages.js
    musicMoment(p, 'victory')
  })
}
function vesAmbush(s, run, men) {
  const spot = vrdGround(s, vesSpot(s, run), VES.rings, false, 12)
  if (!spot) {   // a ravine, a cliff: a little further on, or not at all
    if (++run.miss >= VES.tries) { run.band++; run.miss = 0 }
    return
  }
  const list = VRD_TROOPS[run.foe], n = opsRoom(s, run.dim, VES.foes[run.band]), at = vesSpot(s, run)
  run.band++
  run.miss = 0
  run.fight = true
  run.t = run.dead = run.gone = 0
  run.n = n
  run.spot = spot
  run.fell = {}
  for (let i = 0; i < n; i++) vrdSummon(s, run, list[i % list.length], 'foe', spot, 'attack', at)
  men.forEach(p => {
    p.tell(TR('vil.escort.band', vrdName(run), n).color('red'))
    p.tell(opsWhere(p, spot))
  })
}
function vesCalm(s, run, men) {
  vrdFoes(s, run).forEach(en => en.discard())
  run.fight = false
  vrdFree(s, run)
  run.tagged = []
  men.forEach(p => p.tell(TR('vil.escort.calm', Math.round(run.load)).color('green')))
}
// who falls is carried back beside the caravan, once in a fight
function vesCarry(s, run) {
  joueurs(s).forEach(p => {
    const id = String(p.uuid)
    if (!p.isAlive() || run.fell[id] === undefined || run.fell[id] >= VRD.up || ++run.fell[id] < VRD.up) return
    if (p.isSpectator() || opsFar(p, run) <= VES.keep) return
    const at = vesSpot(s, run)
    opsCmd(s, run.dim, `tp ${p.username} ${at.x + 0.5} ${at.y} ${at.z + 0.5}`)
    p.potionEffects.add('minecraft:resistance', VRD.guard, 2, false, true)
    p.tell(TR('vil.escort.carried').color('aqua'))
  })
}
function vesFight(s, run, men) {
  vesCarry(s, run)
  run.t++
  men.forEach(p => {
    const id = String(p.uuid)
    p.addTag('dune_front_fighter')   // every time: the end of another fight takes it from everybody
    if (run.tagged.indexOf(id) < 0) run.tagged.push(id)
  })
  const foes = vrdFoes(s, run)
  if (!foes.length) {
    run.gone = opsLoaded(s, run.spot) ? run.gone + 1 : 0
    if (run.dead >= run.n || run.gone >= 5) vesCalm(s, run, men)
    return
  }
  run.gone = 0
  const close = foes.filter(en => run.beasts.some(b => Math.hypot(en.x - b.x, en.z - b.z) <= VES.reach)).length
  run.load = Math.max(0, run.load - Math.min(VES.steal, close))
  if (!run.load) return vesEnd(s, run, 'lost')
  if (run.t == VES.fight / 2) foes.forEach(en => en.potionEffects.add('minecraft:glowing', VES.fight * 20, 0, false, false))
  if (run.t >= VES.fight) return vesCalm(s, run, men)   // they run with what they have
  men.forEach(p => p.setStatusMessage(TR('vil.escort.fight', foes.length, Math.round(run.load)).color('red')))
}
function vesStep(s, run) {
  if (!joueurs(s).length || !vilOn(s)) return vesEnd(s, run, 'off')
  const men = vesMen(s, run, VES.keep), lead = vesMen(s, run, VES.near)
  run.from = null
  run.alone = men.length ? 0 : run.alone + 1
  if (run.alone >= (run.going ? VES.alone : VES.wait)) return vesEnd(s, run, run.going ? 'lost' : 'off')
  men.forEach(p => { const id = String(p.uuid); run.men[id] = (run.men[id] || 0) + 1 })
  if (!run.fight) joueurs(s).filter(p => !men.some(q => q.uuid == p.uuid) && opsFar(p, run) < 400 && (run.men[String(p.uuid)] || !run.going) && vilGuest(p, run.v))
    .forEach(p => p.setStatusMessage(TR('vil.escort.find', TR(directionKey(run.x - p.x, run.z - p.z)), Math.round(opsFar(p, run) / 10) * 10).color('gold')))   // dune_camps.js
  if (!opsLoaded(s, { dim: run.dim, x: Math.floor(run.x), z: Math.floor(run.z) })) return
  if ((!run.beasts.length || run.beasts.some(en => !en.isAlive())) && !vesBeasts(s, run)) return
  if (run.fight) return vesFight(s, run, men)
  if (!lead.length) return
  run.going = true
  const path = vesPath(s, run)
  if (!path || run.at.i >= path.length) return vesEnd(s, run, 'off')   // the road is gone
  const on = vesMove(path, run.at, VES.speed), c = vesAt(path, run.at)
  run.walked = Math.hypot(c[0] - run.x, c[1] - run.z)
  run.done += run.walked
  run.x = c[0]
  run.z = c[1]
  if (run.walked) run.trail.push([run.x, run.z])
  if (run.trail.length > 40) run.trail.shift()
  run.from = run.walked ? s.tickCount : null
  vesGather(s, run)
  if (!on || vesFar(path, run.at, true) <= VES.gate) return vesEnd(s, run, 'won')
  men.forEach(p => p.setStatusMessage(TR('vil.escort.bar', run.name, Math.max(0, Math.round(run.long - run.done)), Math.round(run.load)).color('gold')))
  if (run.band < run.bands.length && run.done >= run.long * run.bands[run.band]) vesAmbush(s, run, men)
}
ServerEvents.tick(e => {
  const run = vesMem.run, s = e.server
  if (!run) return
  try {
    if (s.getTickCount() % 20 == 13) vesStep(s, run)
    if (vesMem.run && run.from != null) vesDraw(s, run, run.walked * (1 - Math.min(1, (s.tickCount - run.from) / 20)))
  } catch (err) {
    console.error('[dune] the caravan of a village stopped: ' + err)
    vesMem.run = null
    opsSoldiers(s, run.dim, run.tag).concat(opsSoldiers(s, run.dim, run.tag + 'b')).forEach(en => en.discard())
    vrdFree(s, run)
  }
})
