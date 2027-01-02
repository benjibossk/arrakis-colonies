// The network of Kynes in the game: the yards of the stations, the instruments, the trial, the keepers, the
// smugglers and the common map. Rules in dune_network_engine.js. Saved in persistentData 'dune_network'.
// Opened by the lots (dune_lots_engine.js). Our blocks go in the air only, are noted, and are taken back by
// off and reset; the pieces the players bring are theirs.

const NET_SESSION = 'net' + Math.floor(Math.random() * 1e9)
const NET_NEAR = 64          // a yard is set out when somebody comes this close
const NET_REACH = 6          // blocks within which one may deal with a smuggler
const NET_ROLES = { keeper: ['fremen/teacher', 'fremen/healer', 'fremen/student'], smuggler: ['contrebande/smelter', 'contrebande/courier', 'contrebande/miner'] }
const NET_SMUGGLERS = [[-4, 4], [0, 5], [4, 4]]
const netMem = { keys: null, last: {}, raw: null, state: null, turn: {} }

function netLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_network')) || 'null') } catch (err) { console.error('[dune] the network could not be read: ' + err) }
  return Object.assign({ open: false, seed: 1, anchor: null, places: null, stations: {}, done: {}, trash: [], choice: null, cell: null, blows: [], warred: false, paid: {} }, st || {})
}
function netSave(s, st) { s.persistentData.putString('dune_network', JSON.stringify(st)) }
// for the calls made very often (dune_green.js): parsed only when it has changed
function netPeek(s) {
  let raw = String(s.persistentData.getString('dune_network'))
  if (raw !== netMem.raw) { netMem.raw = raw; netMem.state = netLoad(s) }
  return netMem.state
}

const netNo = (p, why) => { p.tell(TR('net.no.' + why).color('red')); return false }
const netArg = a => String(a).charAt(0) == '@' ? TR(String(a).substring(1)) : String(a)
function netSay(p, lines, color) {
  lines.forEach(l => p.tell(TR.apply(null, [l[0]].concat(l.slice(1).map(netArg))).color(color)))
}
const netInArrakis = p => String(p.level.dimension) == 'dune:arrakis'
const netFar = (p, x, z) => Math.hypot(p.x - x - 0.5, p.z - z - 0.5)

// ---------- blocks and people ----------
// m: [x, y, z, id, station, what]
const netKey = (x, y, z) => x + ' ' + y + ' ' + z
function netKeys(s) {
  if (netMem.keys) return netMem.keys
  let st = netLoad(s), keys = {}
  Object.keys(st.stations).forEach(id => { (st.stations[id].marks || []).forEach(m => { keys[netKey(m[0], m[1], m[2])] = [m[4], m[5]] }) })
  netMem.keys = keys
  return keys
}
const netAir = (s, x, y, z) => CRS_AIR.indexOf(opsBlockId(s, 'dune:arrakis', x, y, z)) >= 0   // dune_crossing.js, dune_ops.js
function netSet(s, m) { opsCmd(s, 'dune:arrakis', `setblock ${m[0]} ${m[1]} ${m[2]} ${m[3]} keep`) }
// false: the chunk is away, left for later
function netTake(s, m) {
  if (!opsLoaded(s, { dim: 'dune:arrakis', x: m[0], z: m[2] })) return false
  delete netKeys(s)[netKey(m[0], m[1], m[2])]
  // a shrub put on a bed of ours turns it into coarse dirt: still ours
  let now = opsBlockId(s, 'dune:arrakis', m[0], m[1], m[2])
  if (now == m[3] || (m[3] == 'dunemm:rocksand' && now == 'minecraft:coarse_dirt')) opsCmd(s, 'dune:arrakis', `setblock ${m[0]} ${m[1]} ${m[2]} minecraft:air`)
  return true
}
function netSummon(s, st, id, a) {
  let look = NET_ROLES[a.role][a.n % 3]
  opsCmd(s, 'dune:arrakis', `summon villager ${a.x + 0.5} ${a.y} ${a.z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.net.role.${a.role}","insertion":"dune:${look}"}',Tags:["net_npc","net_s${id}","net_a${a.n}","${NET_SESSION}"]}`)
}
// every one of ours: kept by his tags, of the run going on, and one only for each place
function netSweep(s, st) {
  let seen = {}, gone = []
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('net_foe') == true) { if (tags.contains(NET_SESSION) != true || !st.stations[7] || !st.stations[7].fight) gone.push(en); return }
    if (tags.contains('net_npc') != true) return
    let keep = null
    Object.keys(st.stations).forEach(id => { (st.stations[id].npcs || []).forEach(a => {
      if (tags.contains('net_s' + id) == true && tags.contains('net_a' + a.n) == true) keep = id + '/' + a.n
    }) })
    if (keep === null || seen[keep]) gone.push(en)
    else seen[keep] = true
  })
  gone.forEach(en => en.discard())
  return seen
}

// ---------- the yard ----------
// Everything the yard of station id holds, at cx cz: [x, z, dy, block, what]
function netPlan(id, scn, cx, cz, working) {
  let out = []
  netFixed(id, scn).forEach(f => out.push([cx + f[0], cz + f[2], f[1], f[3], 'fixed']))
  if (netRaised(id)) netSlots(id, scn).forEach((q, i) => out.push([cx + q[0], cz + q[1], 0, netBed(id), 'slot' + i]))
  NET_TOOLS[id].forEach((t, i) => out.push([cx + NET_TOOL_AT[i][0], cz + NET_TOOL_AT[i][1], 0, t[1], 'tool_' + t[0]]))
  out.push([cx + NET_LOG_AT[0], cz + NET_LOG_AT[1], 0, 'minecraft:lectern', 'log'])
  if (!working) out.push([cx + NET_BENCH_AT[0], cz + NET_BENCH_AT[1], 0, 'minecraft:smithing_table', 'bench'])
  return out
}
// The heights of the yard at cx cz, or null where it cannot stand: unloaded, not sand, a town, or something in the way
function netGround(s, plan, extra, cx, cz) {
  let level = s.getLevel('dune:arrakis'), towns = crsTowns(s, 'dune:arrakis'), heights = {}
  let mid = wormSand(level, cx, cz)   // dune_survival.js
  if (mid === undefined || mid === null || !crsFree(s, 'dune:arrakis', cx, cz, towns)) return null
  let spots = plan.map(q => [q[0], q[1], q[2]]).concat(extra.map(q => [q[0], q[1], 0]))
  for (let i = 0; i < spots.length; i++) {
    let x = spots[i][0], z = spots[i][1], k = x + ',' + z
    if (heights[k] === undefined) {
      let y = wormSand(level, x, z)
      if (y === undefined || y === null || Math.abs(y - mid) > 6 || !crsFree(s, 'dune:arrakis', x, z, towns)) return null
      heights[k] = y
    }
    if (!netAir(s, x, heights[k] + spots[i][2], z)) return null
  }
  return { mid: mid, at: (x, z) => heights[x + ',' + z] }
}
const NET_SHIFT = [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24], [32, 32], [-32, -32], [48, 0], [0, 48], [-48, 0], [0, -48]]
// The place may be all rock or a town: rings farther and farther out, a dozen spots a second, over and over
const NET_WIDE = []
;[72, 96, 120, 144, 168].forEach(far => { for (let t = 0; t < 12; t++) NET_WIDE.push([Math.round(Math.sin(t * Math.PI / 6) * far), Math.round(-Math.cos(t * Math.PI / 6) * far)]) })
function netShifts(id) {
  let turn = netMem.turn[id] || 0
  netMem.turn[id] = (turn + 1) % (1 + NET_WIDE.length / 12)
  return turn == 0 ? NET_SHIFT : NET_WIDE.slice((turn - 1) * 12, turn * 12)
}
function netBuild(s, st, id) {
  let rec = st.stations[id], working = !!st.done[id], scn = netDraw(id, rec.seed), place = st.places[id], shifts = netShifts(id)
  for (let n = 0; n < shifts.length; n++) {
    let cx = place[0] + shifts[n][0], cz = place[1] + shifts[n][1]
    let plan = netPlan(id, scn, cx, cz, working)
    // the spots left bare: the people
    let extra = netRaised(id) ? [] : NET_SMUGGLERS.map(q => [cx + q[0], cz + q[1]])
    extra.push([cx + NET_KEEPER_AT[0], cz + NET_KEEPER_AT[1]])
    let ground = netGround(s, plan, extra, cx, cz)
    if (!ground) continue
    netKeys(s)
    rec.yard = [cx, ground.mid, cz]
    rec.marks = plan.map(q => [q[0], ground.at(q[0], q[1]) + q[2], q[1], q[3], id, q[4]])
    rec.marks.forEach(m => { netSet(s, m); netKeys(s)[netKey(m[0], m[1], m[2])] = [id, m[5]] })
    rec.slots = netSlots(id, scn).map(q => [cx + q[0], ground.at(cx + q[0], cz + q[1]), cz + q[1]])
    let person = (role, n, at) => ({ role: role, n: n, x: cx + at[0], y: ground.at(cx + at[0], cz + at[1]), z: cz + at[1] })
    rec.npcs = working ? [person('keeper', 3 + id % 3, NET_KEEPER_AT)] : id == 7 ? NET_SMUGGLERS.map((q, i) => person('smuggler', i, q)) : []
    rec.npcs.forEach(a => netSummon(s, st, id, a))
    netMem.turn[id] = 0
    // the card, the needle and the clues speak of where it really stands
    st.places[id] = [cx, cz]
    if (Math.hypot(shifts[n][0], shifts[n][1]) > 48 && id != 8) s.players.forEach(p => { if (netInArrakis(p) && netFar(p, place[0], place[1]) <= NET_NEAR) p.tell(netWay(p, id, st.places[id])) })
    return true
  }
  return false
}
// The blocks and the people go back; what cannot be reached now waits in the trash
function netStrike(s, st, id) {
  let rec = st.stations[id]
  if (!rec) return
  netKeys(s)
  ;(rec.marks || []).slice().reverse().forEach(m => { if (!netTake(s, m)) st.trash.push(m) })
  rec.marks = []
  rec.npcs = []
  rec.slots = []
  rec.yard = null
  delete rec.fight
  netSweep(s, st)
}

// ---------- the chain ----------
function netAnchor(s, st, p) {
  if (st.anchor) return
  let found = opsFind(s, 'ecological_station', Math.floor(p.x), Math.floor(p.z), 'dune:arrakis')   // dune_ops.js
  st.anchor = found ? [found.x, found.z] : [Math.floor(p.x), Math.floor(p.z)]
  st.places = netPlaces(st.seed, st.anchor[0], st.anchor[1])
}
function netStation(st, id) {
  if (!st.stations[id]) st.stations[id] = { seed: st.seed, marks: [], npcs: [], slots: [], yard: null }
  return st.stations[id]
}
const netWanted = st => NET_IDS.filter(id => st.done[id] || id == netNext(st.done))

// ---------- reading ----------
function netBlocks(s, id, rec) {
  return rec.slots.map(q => {
    let list = []
    // one more than the highest relay ever needed (station 6), so that a mast too tall is seen as such
    for (let y = 0; y < 6; y++) list.push(opsBlockId(s, 'dune:arrakis', q[0], q[1] + 1 + y, q[2]))
    return netStack(list)
  })
}
function netWork(s, p, id, what) {
  let st = netLoad(s), rec = st.stations[id]
  if (!st.open) return netNo(p, 'closed')
  if (!rec || !rec.yard) return
  if (what == 'bench') return netTrial(s, p, st, id)
  let scn = netDraw(id, rec.seed)
  if (what == 'log') {
    netSay(p, netLog(id, scn, typeof eraLoad == 'function' ? eraLoad(s).era : 0), 'gold')   // dune_eras.js
    if (st.done[id]) netSay(p, [netClue(id, st.seed, st.places)], 'aqua')
    if (typeof netRecord == 'function') netRecord(p, st, id, typeof eraLoad == 'function' ? eraLoad(s).era : 0)
  } else if (what.indexOf('tool_') == 0) netSay(p, netRead(id, scn, what.substring(5), netBlocks(s, id, rec)), 'yellow')
}
function netTrial(s, p, st, id) {
  let rec = st.stations[id], who = String(p.uuid), now = Date.now()
  if (st.done[id]) return netNo(p, 'works')
  if (netMem.last[who] !== undefined && now - netMem.last[who] < 2000) return
  netMem.last[who] = now
  if (typeof netHeld == 'function' && netHeld(s, p, st, id)) return   // dune_network_after.js
  let miss = NET_KIT.filter(k => dvCount(p, k[0]) < k[1])   // dune_voyages.js
  if (miss.length) return netNo(p, 'kit')
  NET_KIT.forEach(k => s.runCommandSilent(`clear ${p.username} ${k[0]} ${k[1]}`))
  let said = netJudge(id, netDraw(id, rec.seed), netBlocks(s, id, rec), rec.cutter)
  ;(said.wither || []).forEach(i => {
    let q = rec.slots[i]
    opsCmd(s, 'dune:arrakis', `setblock ${q[0]} ${q[1] + 1} ${q[2]} minecraft:air destroy`)
  })
  soundAt(p.level, p.x, p.y, p.z, said.ok ? 'minecraft:block.beacon.activate' : 'minecraft:block.anvil.land', 'block', 0.6, 1.2)
  p.tell(TR('net.why.' + said.why).color(said.ok ? 'green' : 'gray'))
  if (said.ok) netRepaired(s, st, id, p)
  netSave(s, st)
}
function netRepaired(s, st, id, p) {
  let rec = st.stations[id]
  st.done[id] = String(p.username)
  delete rec.fight
  // the bench goes, the keeper comes
  netKeys(s)
  rec.marks.filter(m => m[5] == 'bench').forEach(m => { if (!netTake(s, m)) st.trash.push(m) })
  rec.marks = rec.marks.filter(m => m[5] != 'bench')
  let at = [rec.yard[0] + NET_KEEPER_AT[0], rec.yard[2] + NET_KEEPER_AT[1]]
  let y = wormSand(s.getLevel('dune:arrakis'), at[0], at[1])
  // n from 3 up: the smugglers of the seventh hold 0 to 2
  rec.npcs = [{ role: 'keeper', n: 3 + id % 3, x: at[0], y: y === undefined || y === null ? rec.yard[1] : y, z: at[1] }]
  netSweep(s, st)
  netSummon(s, st, id, rec.npcs[0])
  s.players.forEach(q => {
    if (!netInArrakis(q) || netFar(q, rec.yard[0], rec.yard[2]) > 32) return
    let k = id + '/' + q.uuid
    if (!st.paid[k]) { st.paid[k] = true; dvGive(s, q, 'dune:solari', NET_PAY, 'network') }
  })
  s.tell(TR('net.repaired', String(p.username), String(id), String(netCountDone(st.done)), String(NET_IDS.length)).color('gold'))
  if (netLayers(st.done).length > 0 && netCountDone(st.done) <= NET_LAYERS.length) s.tell(TR('net.layer.' + NET_LAYERS[netCountDone(st.done) - 1]).color('aqua'))
  if (netCountDone(st.done) == NET_CHOICE_AT && !st.choice) s.tell(TR('net.choice.ready').color('light_purple'))
  if (typeof eraDeed == 'function') eraDeed(s, 'station')
}

// ---------- the smugglers of station 7 ----------
function netDealer(s, p, st, i) {
  let rec = st.stations[7]
  if (!st.open) { netNo(p, 'closed'); return null }
  if (!rec || !rec.yard || st.done[7]) return null
  let a = rec.npcs.filter(x => x.n == i)[0]
  if (!a || !netInArrakis(p) || netFar(p, a.x, a.z) > NET_REACH) { netNo(p, 'far'); return null }
  return rec
}
function netOffer(s, p, i) {
  let st = netLoad(s), rec = netDealer(s, p, st, i)
  if (!rec) return
  let m = netDraw(7, rec.seed).marks[i], times = rec.angry ? 2 : 1
  p.tell(TR('net.deal.shows', TR('net.wrap.' + NET_MARKS.wrap[m[0]]), TR('net.stamp.' + NET_MARKS.stamp[m[1]])).color('yellow'))
  dvTellraw(s, p, [dvButton('net.deal.buy', 'green', `/dune_network buy ${i}`, String(NET_CUT.pay * times)), '  ',
    dvButton('net.deal.trade', 'aqua', `/dune_network trade ${i}`, String(NET_CUT.water * times)), '  ',
    dvButton('net.deal.take', 'red', `/dune_network take ${i}`)])
}
// An armed man of the network: the name carries the look, a body without one is a plain pirate
function netMan(s, x, y, z, name, look, blade, tags) {
  opsCmd(s, 'dune:arrakis', `summon ${DUEL_TYPE} ${x} ${y} ${z} ` +
    `{CustomName:'{"translate":"${name}","color":"red","insertion":"dune:${look}"}',CustomNameVisible:1b,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
    `HandItems:[{id:"dune:lame_${blade}",count:1},{}],HandDropChances:[0f,0f],Tags:[${tags.map(t => '"' + t + '"').join(',')}]}`)
}
function netDeal(s, p, how, i) {
  let st = netLoad(s), rec = netDealer(s, p, st, i)
  if (!rec) return
  if (rec.fight) return netNo(p, 'fight')
  if (rec.cutter === i) return netNo(p, 'held')
  let times = rec.angry ? 2 : 1
  if (how == 'take') {
    for (let n = 0; n < 2; n++) {
      // never inside a wall, where he would die and hand over the cutter
      let spot = duelSpot(p.level, p.x + 2 * n - 1, p.y, p.z, 4, 1) || p
      netMan(s, spot.x, spot.y, spot.z, 'dune.net.role.smuggler', 'contrebande/knight', 'contrebande', ['net_foe', NET_SESSION])
    }
    rec.fight = { i: i, session: NET_SESSION, seen: false }
    p.tell(TR('net.deal.fight').color('red'))
  } else {
    let item = how == 'buy' ? 'dune:solari' : 'dune:literjon', n = (how == 'buy' ? NET_CUT.pay : NET_CUT.water) * times
    if (dvCount(p, item) < n) return netNo(p, how == 'buy' ? 'money' : 'water')
    ledTakes(p, item, n, 'network')
    s.runCommandSilent(`clear ${p.username} ${item} ${n}`)
    rec.cutter = i
    p.tell(TR('net.deal.have').color('green'))
  }
  netSave(s, st)
}
// true when a fight over a cutter has moved on. The guards must have been seen standing, then all be down;
// after a restart they are gone and there is nothing to win
function netFight(s, st) {
  let rec = st.stations[7]
  if (!rec || !rec.fight || !rec.yard || !opsLoaded(s, { dim: 'dune:arrakis', x: rec.yard[0], z: rec.yard[2] })) return false
  if (rec.fight.session != NET_SESSION) { delete rec.fight; netSweep(s, st); return true }
  let left = 0
  s.getLevel('dune:arrakis').getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('net_foe') == true && tags.contains(NET_SESSION) == true && en.isAlive()) left++
  })
  if (left > 0) {
    if (rec.fight.seen) return false
    rec.fight.seen = true
    return true
  }
  if (rec.fight.seen) {
    rec.cutter = rec.fight.i
    rec.angry = true
    s.tell(TR('net.deal.taken').color('gold'))
  }
  delete rec.fight
  return true
}

// ---------- the common map and the card ----------
const netDay = s => Math.floor(Number(s.overworld().time) / 24000)
const netWind = (st, day) => netRng(st.seed * 101 + day)(4)
function netMap(s, p) {
  let st = netLoad(s), layers = netLayers(st.done)
  if (!st.open) return netNo(p, 'closed')
  if (!layers.length) { p.tell(TR('net.map.empty').color('gray')); return }
  p.tell(TR('net.map.title', String(layers.length), String(NET_LAYERS.length)).color('gold'))
  layers.forEach(layer => {
    if (layer == 'storm') {
      let d = s.persistentData, next = d.getDouble('deep_next')
      if (d.getInt('storm_left') > 0) p.tell(TR('net.map.storm_now').color('red'))
      else if (next > 0 && typeof stormNow == 'function') p.tell(TR('net.map.storm_in', String(Math.max(1, Math.ceil((next - stormNow(s)) / STORM_DAY)))).color('yellow'))   // dune_storms.js
      else p.tell(TR('net.map.storm_none').color('yellow'))
    } else if (layer == 'water') {
      let cells = typeof greenData == 'function' ? greenData(s).cells : {}   // dune_green.js
      let wet = Object.keys(cells).filter(k => greenOf(cells[k]) > 0).map(k => k.split(',').map(n => Number(n) * GREEN_SIZE + GREEN_SIZE / 2))
      wet.sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z))
      if (!wet.length) p.tell(TR('net.map.water_none').color('blue'))
      wet.slice(0, 3).forEach(c => p.tell(TR('net.map.water_at', String(c[0]), String(c[1])).color('blue')))
    } else if (layer == 'wind') {
      p.tell(TR('net.map.wind', TR(netDirKey(netWind(st, netDay(s))))).color('white'))
      // all seven keepers supplied: tomorrow's wind too
      if (typeof netAllSupplied == 'function' && netAllSupplied(st.supplied)) p.tell(TR('net.map.wind_next', TR(netDirKey(netWind(st, netDay(s) + 1)))).color('white'))
    }
    else if (layer == 'spice') {
      if (!st.blows.length) p.tell(TR('net.map.spice_none').color('gold'))
      st.blows.forEach(b => p.tell(TR('net.map.spice_at', String(b[0]), String(b[1])).color('gold')))
    } else {
      let after = []
      if (typeof wormRuns != 'undefined') s.players.forEach(q => { if (wormRuns[String(q.uuid)]) after.push(String(q.username)) })   // dune_wormsign.js
      if (!after.length) p.tell(TR('net.map.worm_none').color('green'))
      after.forEach(n => p.tell(TR('net.map.worm_at', n).color('red')))
    }
  })
}
const netWay = (p, id, at) => TR('net.card.next', String(id), String(netBearing([p.x, p.z], at)), String(Math.round(Math.hypot(p.x - at[0], p.z - at[1]) / 10) * 10)).color('yellow')
function netCard(s, p) {
  let st = netLoad(s)
  if (!st.open) return netNo(p, 'closed')
  if (!netInArrakis(p)) return netNo(p, 'arrakis')
  netAnchor(s, st, p)
  netSave(s, st)
  p.tell(TR('net.card.title', String(netCountDone(st.done)), String(NET_IDS.length)).color('gold'))
  NET_IDS.filter(id => st.done[id] && st.stations[id]).forEach(id => {
    let at = st.stations[id].yard || st.places[id]
    p.tell(TR('net.card.place', String(id), String(at[0]), String(at[st.stations[id].yard ? 2 : 1])).color('gray'))
    if (id < 8) netSay(p, [netClue(id, st.seed, st.places)], 'aqua')
  })
  let next = netNext(st.done)
  if (next === undefined) p.tell(TR('net.card.complete').color('green'))
  else if (next == 8) p.tell(TR('net.card.hidden').color('yellow'))
  else p.tell(netWay(p, next, st.places[next]))
  if (typeof netAfterCard == 'function') netAfterCard(p, st)
  let buttons = [dvButton('net.card.map', 'aqua', '/dune_network map')]
  if (netCountDone(st.done) >= NET_CHOICE_AT && !st.choice) buttons.push('  ', dvButton('net.choice.green', 'green', '/dune_network green'), '  ', dvButton('net.choice.spice', 'gold', '/dune_network spice'))
  dvTellraw(s, p, buttons)
}
// Once, for everybody: the region of the third station turns greener, or blows more spice
function netChoose(s, p, what) {
  let st = netLoad(s)
  if (!st.open) return netNo(p, 'closed')
  if (netCountDone(st.done) < NET_CHOICE_AT) return netNo(p, 'early')
  if (st.choice) return netNo(p, 'chosen')
  let third = NET_IDS.filter(id => st.done[id])[NET_CHOICE_AT - 1], at = st.places[third]
  st.choice = what
  st.cell = [Math.floor(at[0] / 96), Math.floor(at[1] / 96)]
  if (typeof netAfterStart == 'function') netAfterStart(s, p, st, third)
  netSave(s, st)
  s.tell(TR('net.choice.done.' + what, String(p.username), String(at[0]), String(at[1])).color('light_purple'))
}
function netRegion(s, x, z, what) {
  let st = netPeek(s)
  return st.open && st.choice == what && st.cell && Math.floor(x / 96) == st.cell[0] && Math.floor(z / 96) == st.cell[1] ? 1 : 0
}
const netGreen = (s, x, z) => netRegion(s, x, z, 'green')   // asked by dune_green.js
const netSpice = (s, x, z) => netRegion(s, x, z, 'spice')   // asked by dune_survival.js
// a spice blow, told by dune_survival.js: the last three are on the map
function netBlown(s, x, z) {
  let st = netPeek(s)
  if (!st.open) return
  st = netLoad(s)
  st.blows = [[x, z]].concat(st.blows).slice(0, 3)
  netSave(s, st)
}
// the paracompass (dune_wikidesert.js). true: the needle had something of ours to say, and says only that
function netCompass(p) {
  if (!netInArrakis(p)) return false
  let st = netPeek(p.server)
  if (!st.open || !st.places) return false
  let rec = st.stations[6], next = netNext(st.done)
  if (next == 6 && rec && rec.yard) {
    let q = rec.slots[netDraw(6, rec.seed).wild]
    if (netFar(p, q[0], q[2]) <= 2.5) { p.tell(TR('net.compass.wild').color('light_purple')); return true }
    if (netFar(p, rec.yard[0], rec.yard[2] + 8) <= 12) { p.tell(TR('net.compass.steady').color('gray')); return true }
  }
  if (next == 8) {
    let at = st.places[8], far = Math.hypot(p.x - at[0], p.z - at[1])
    if (far <= 200) { p.tell(TR('net.compass.hidden', String(netBearing([p.x, p.z], at))).color('light_purple')); return true }
  }
  return false
}

// ---------- operator ----------
function netSwitch(s, p, open) {
  let st = netLoad(s)
  st.open = open
  if (!open) Object.keys(st.stations).forEach(id => netStrike(s, st, id))
  if (!open && typeof netAfterClear == 'function') netAfterClear(s)
  netSave(s, st)
  p.tell(TR(open ? 'net.on' : 'net.off').color('green'))
}
function netReset(s, p, seed) {
  let st = netLoad(s)
  Object.keys(st.stations).forEach(id => netStrike(s, st, id))
  let fresh = { open: seed === undefined ? st.open : true, seed: seed === undefined ? Math.floor(Math.random() * 1e6) + 1 : seed, anchor: null, places: null, stations: {}, done: {}, trash: st.trash, choice: null, cell: null, blows: [], warred: false, paid: {} }
  if (typeof netAfterClear == 'function') netAfterClear(s)
  netSave(s, fresh)
  netSweep(s, fresh)
  p.tell(TR('net.reset', String(fresh.seed)).color('green'))
}
function netReveal(s, p) {
  let st = netLoad(s), next = netNext(st.done)
  if (next === undefined || !st.places) return netNo(p, 'works')
  let scn = netDraw(next, netStation(st, next).seed)
  p.tell(Text.of(`${next} @ ${st.places[next][0]} ${st.places[next][1]} ${JSON.stringify(scn)}`))
}
// War around the qanats (era 3) stops one working station, once
function netWar(s, st) {
  if (st.warred || typeof eraLoad != 'function' || eraLoad(s).era != 3) return false
  let works = NET_IDS.filter(id => st.done[id])
  if (!works.length) return false
  let id = works[netRng(st.seed + netDay(s))(works.length)]
  netStrike(s, st, id)
  delete st.done[id]
  st.stations[id].seed += 1000
  delete st.stations[id].cutter
  st.warred = true
  s.tell(TR('net.war', String(id)).color('red'))
  return true
}

// ---------- events ----------
ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 20 != 13) return
  let st = netPeek(s)
  if (!st.open && !st.trash.length) return
  st = netLoad(s)
  let changed = false
  if (st.trash.length) {
    netKeys(s)
    let left = st.trash.filter(m => !netTake(s, m))
    if (left.length != st.trash.length) { st.trash = left; changed = true; netSweep(s, st) }
  }
  if (st.open) {
    let here = []
    s.players.forEach(p => { if (netInArrakis(p) && !p.isSpectator()) here.push(p) })
    if (here.length) {
      if (!st.anchor) { netAnchor(s, st, here[0]); changed = true }
      if (netFight(s, st)) changed = true
      netWanted(st).forEach(id => {
        let rec = netStation(st, id), at = rec.yard ? [rec.yard[0], rec.yard[2]] : st.places[id]
        if (!here.some(p => netFar(p, at[0], at[1]) <= NET_NEAR)) return
        if (!rec.yard) { if (netBuild(s, st, id)) changed = true; return }
        if (s.tickCount % 200 != 13) return
        // what a blast or anything else has taken is put back
        rec.marks.forEach(m => { if (opsLoaded(s, { dim: 'dune:arrakis', x: m[0], z: m[2] }) && netAir(s, m[0], m[1], m[2])) netSet(s, m) })
        let seen = netSweep(s, st)
        rec.npcs.forEach(a => { if (!seen[id + '/' + a.n] && opsLoaded(s, { dim: 'dune:arrakis', x: a.x, z: a.z })) netSummon(s, st, id, a) })
      })
      if (s.tickCount % 1200 == 13 && netWar(s, st)) changed = true
    }
  }
  if (changed) netSave(s, st)
})

const netMark = e => String(e.level.dimension) == 'dune:arrakis' ? netKeys(e.level.server)[netKey(e.block.x, e.block.y, e.block.z)] : undefined
BlockEvents.broken(e => {
  let hit = netMark(e)
  if (!hit) return
  opsHandsOff(e.player, 'net.hands_off')
  e.cancel()
})
BlockEvents.rightClicked(e => {
  if (String(e.hand) != 'MAIN_HAND') return
  let hit = netMark(e)
  // a piece is put down on a pedestal or against a fixed block: only what one reads or works is kept from the hand
  if (!hit || (hit[1] != 'log' && hit[1] != 'bench' && hit[1].indexOf('tool_') != 0)) return
  netWork(e.player.server, e.player, hit[0], hit[1])
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  if (String(e.hand) != 'MAIN_HAND') return
  let tags = e.target.getTags()
  if (tags.contains('net_npc') != true) return
  let p = e.player, s = p.server, st = netLoad(s)
  Object.keys(st.stations).forEach(id => { (st.stations[id].npcs || []).forEach(a => {
    if (tags.contains('net_s' + id) != true || tags.contains('net_a' + a.n) != true) return
    if (a.role == 'smuggler') netOffer(s, p, a.n)
    else {
      netSay(p, [['net.keeper.' + id]], 'gold'); netSay(p, [netClue(Number(id), st.seed, st.places)], 'aqua')
      if (typeof netKeeperMore == 'function') netKeeperMore(s, p, st, Number(id))
    }
  }) })
  e.cancel()
})

ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let how = { buy: C.literal('buy'), trade: C.literal('trade'), take: C.literal('take') }
  ;[0, 1, 2].forEach(i => Object.keys(how).forEach(h => { how[h] = how[h].then(C.literal(String(i)).executes(later((s, p) => netDeal(s, p, h, i)))) }))
  let answer = C.literal('answer'), toll = C.literal('toll'), supply = C.literal('supply')
  if (typeof netAnswer == 'function') {
    ;['pay', 'give', 'refuse'].forEach(h => { answer = answer.then(C.literal(h).executes(later((s, p) => netAnswer(s, p, h)))) })
    NET_HELD.forEach(i => { toll = toll.then(C.literal(String(i)).executes(later((s, p) => netToll(s, p, i)))) })
    NET_IDS.forEach(i => { supply = supply.then(C.literal(String(i)).executes(later((s, p) => netSupply(s, p, i)))) })
  }
  e.register(C.literal('dune_network').executes(later(netCard))
    .then(answer).then(toll).then(supply)
    .then(C.literal('map').executes(later(netMap)))
    .then(C.literal('green').executes(later((s, p) => netChoose(s, p, 'green'))))
    .then(C.literal('spice').executes(later((s, p) => netChoose(s, p, 'spice'))))
    .then(how.buy).then(how.trade).then(how.take)
    .then(C.literal('on').requires(op).executes(later((s, p) => netSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => netSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(later((s, p) => netReset(s, p))))
    .then(C.literal('reveal').requires(op).executes(later(netReveal)))
    .then(C.literal('test').requires(op).then(C.argument('seed', A.INTEGER.create(e)).executes(c => later((s, p) => netReset(s, p, A.INTEGER.getResult(c, 'seed')))(c)))))
})
