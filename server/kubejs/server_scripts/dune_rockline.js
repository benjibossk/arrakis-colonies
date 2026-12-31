// The rock line, in the game: /dune_rockline (rules: dune_rockline_engine.js, design: docs/CREATE_LIFE.md).
// Opens by itself with a colony and three missions (dune_lots_engine.js). The player builds the line and the train; nothing is ever placed or
// broken here. Only the goods of the order leave the train, at the arrival.
const rlMem = { open: null, raids: [] }   // raids: in memory only. After a restart the cargo that was held is simply counted
const rlUid = p => String(p.uuid)
const rlNo = (p, why) => p.tell(TR('rl.no.' + why).color('red'))
const rlToday = s => rlDayOf(Number(s.overworld().time))
const rlNow = s => Math.floor(Number(s.tickCount) / 20)

function rlLoadAll(s) {
  let st = null
  try { st = JSON.parse(String(longLoad(s.persistentData, 'dune_rockline')) || 'null') } catch (err) { console.warn('[dune] the rock line could not be read: ' + err) }
  return rlState(st)
}
function rlSave(s, st) {
  longSave(s.persistentData, 'dune_rockline', JSON.stringify(st))   // dune_long.js
  rlMem.open = st.open
}
const rlHands = (s, line) => joueurs(s).filter(q => line.hands.indexOf(rlUid(q)) >= 0)

// ---------- the stations ----------
// the station next to the player: { at } or { why }
function rlStation(p) {
  let level = p.level, bx = Math.floor(p.x), by = Math.floor(p.y), bz = Math.floor(p.z)
  for (let dy = -4; dy <= 4; dy++) for (let dx = -RL.reach; dx <= RL.reach; dx++) for (let dz = -RL.reach; dz <= RL.reach; dz++) {
    let b = level.getBlock(bx + dx, by + dy, bz + dz)
    if (String(b.id) != RL.station) continue
    let station = b.entity ? b.entity.getStation() : null
    if (!station) return { why: 'track' }
    return { why: '', at: { id: String(station.getId()), dim: String(level.dimension), x: bx + dx, y: by + dy, z: bz + dz } }
  }
  return { why: 'station' }
}
// read from the noise: nothing is generated or loaded on the way
const rlSandAt = level => (x, z) => ORIGIN_SAND.indexOf(String(level.getUncachedNoiseBiome(Math.floor(x) >> 2, 20, Math.floor(z) >> 2).getRegisteredName())) >= 0   // main.js

function rlPlace(s, p, end) {
  let st = rlLoadAll(s)
  if (!st.open) return rlNo(p, 'closed')
  if (String(p.level.dimension) != SROOM_DIM) return rlNo(p, 'world')   // dune_sietchrooms.js
  let got = rlStation(p)
  if (got.why) return rlNo(p, got.why)
  let sand = rlSandAt(p.level)
  if (!end && sand(got.at.x, got.at.z)) return rlNo(p, 'rock')
  let why = end ? rlEnd(st, rlUid(p), got.at, sand) : rlStart(st, rlUid(p), got.at)
  if (why) return rlNo(p, why)
  rlSave(s, st)
  p.tell(TR(end ? 'rl.end' : 'rl.start').color('green'))
}

// ---------- the trains ----------
function rlSlots(train, fn) {
  train.carriages.forEach(c => {
    let inv = c.storage ? c.storage.getAllItems() : null
    if (inv) for (let i = 0; i < inv.getSlots(); i++) fn(inv, i)
  })
}
function rlCargo(train, id) {
  let n = 0
  rlSlots(train, (inv, i) => { let it = inv.getStackInSlot(i); if (!it.isEmpty() && String(it.id) == id) n += Number(it.getCount()) })
  return n
}
// takes at most n, and says how many really left the train
function rlUnload(train, id, n) {
  let left = n
  rlSlots(train, (inv, i) => {
    let it = left > 0 ? inv.getStackInSlot(i) : null
    if (it && !it.isEmpty() && String(it.id) == id) left -= Number(inv.extractItem(i, left, false).getCount())
  })
  return n - left
}
function rlLook(s) {
  let st = rlLoadAll(s), day = rlToday(s), change = false
  rlMem.open = st.open
  if (!st.open) return
  let lines = st.lines.filter(l => l.to && rlHands(s, l).length)
  if (!lines.length) return
  // the cargo a raid was holding before a restart
  lines.forEach(l => { if (l.held && !rlMem.raids.some(r => r.num == l.num)) { rlPay(s, st, l, l.held); change = true } })
  let trains = TrnCreate.RAILWAYS.trains, here = {}   // dune_trains.js
  trains.keySet().forEach(k => {
    let id = String(k), train = trains.get(k), at = train.currentStation ? String(train.currentStation) : ''
    here[id] = true
    if (!at) return
    lines.forEach(l => {
      let want = rlWant(l, day)
      if (!want || l.held) return
      if (at == l.from.id) { if (rlLoad(l, id, want.id, rlCargo(train, want.id))) change = true; return }
      if (at != l.to.id || !l.loads[id]) return
      let n = rlTake(l, id, want, rlCargo(train, want.id))
      if (n) n = rlUnload(train, want.id, n)
      if (!n) return
      rlTaken(l, id, n)
      change = true
      if (!rlRaid(s, l, n, day)) rlPay(s, st, l, n)
    })
  })
  // a train taken apart is forgotten
  lines.forEach(l => Object.keys(l.loads).forEach(id => { if (!here[id]) { delete l.loads[id]; change = true } }))
  if (change) rlSave(s, st)
}
function rlPay(s, st, line, n) {
  line.held = 0
  let full = rlCount(st, line, n, rlToday(s))
  rlHands(s, line).forEach(q => {
    q.tell(TR('rl.sent', String(n), String(full ? RL.quota : line.sent), String(RL.quota)).color('green'))
    if (full) q.tell(TR('rl.full', String(line.done)).color('gold'))
  })
}

// ---------- the raid ----------
const rlNear = (s, to) => joueurs(s).filter(q => q.isAlive() && String(q.level.dimension) == to.dim && Math.hypot(q.x - to.x, q.z - to.z) <= RL.near)
function rlRaidersOf(s, run) {
  let out = []
  s.getLevel(run.to.dim).getEntities().forEach(en => { if (en.getTags().contains('rl' + run.id) == true && en.isAlive()) out.push(en) })
  return out
}
// The cargo is held at the station and raiders come. false: no raid, the cargo is counted at once.
function rlRaid(s, line, n, day) {
  let to = line.to, near = rlNear(s, to), hands = near.filter(q => line.hands.indexOf(rlUid(q)) >= 0)
  if (!rlRaided(line, day, hands.length > 0) || !opsLoaded(s, to) || s.getWorldData().getDifficulty().getId() == 0) return false
  if (crsTowns(s, to.dim).some(c => Math.hypot(c[0] - to.x, c[1] - to.z) < CRS_CLEAR)) return false   // dune_crossing.js
  let run = { num: line.num, id: line.num + '_' + Date.now(), to: to, from: rlNow(s), gone: 0 }, many = rlRaiders(near.length), level = s.getLevel(to.dim)
  rlMem.raids.push(run)   // before the summons: a raider of no raid is refused below
  for (let i = 0; i < many; i++) {
    let a = i * Math.PI * 2 / many + 0.5, x = Math.floor(to.x + RL.ring * Math.cos(a)), z = Math.floor(to.z + RL.ring * Math.sin(a))
    if (!opsLoaded(s, { dim: to.dim, x: x, z: z })) continue
    let y = Number(level.getHeight(CampHeightmap.MOTION_BLOCKING_NO_LEAVES, x, z))
    opsCmd(s, to.dim, `summon minecolonies:camppirate ${x + 0.5} ${y} ${z + 0.5} ` +
      `{CustomName:'{"translate":"dune.ind.guard","color":"dark_red","insertion":"dune:harkonnen/knight"}',CustomNameVisible:1b,Tags:["rl_raider","rl${run.id}"],PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
      `HandItems:[{id:"dune:lame_harkonnen",count:1},{}],HandDropChances:[0f,0f],Health:30f,attributes:[${attribut('minecraft:generic.max_health', 30)},${attribut('minecraft:generic.armor', 8)},${attribut('minecolonies:mc_mob_damage', 6)}]}`)
  }
  let come = rlRaidersOf(s, run).length
  if (!come) { rlMem.raids = rlMem.raids.filter(r => r !== run); return false }
  line.raid = day
  line.held = n
  near.forEach(q => {
    q.tell(TR('rl.raid', String(come), String(n), String(RL.near)).color('red'))
    soundAt(q.level, q.x, q.y, q.z, 'minecraft:event.raid.horn', 'hostile', 1, 1)   // main.js
  })
  return true
}
function rlRaidStop(s, run) {
  rlMem.raids = rlMem.raids.filter(r => r !== run)
  rlRaidersOf(s, run).forEach(en => en.discard())
}
function rlRaidTick(s) {
  rlMem.raids.slice().forEach(run => {
    let near = rlNear(s, run.to)
    run.gone = near.length ? 0 : run.gone + 1
    let what = rlStep(run, rlNow(s), near.length ? rlRaidersOf(s, run).length : 1, near.length)
    if (what == 'wait') return
    rlRaidStop(s, run)
    let st = rlLoadAll(s), line = st.lines.find(l => l.num == run.num)
    if (!line || !line.held) return
    let lost = what == 'lost' ? rlLoss(line.held) : 0
    rlHands(s, line).forEach(q => {
      q.tell((lost ? TR('rl.lost', String(lost)) : TR('rl.won')).color(lost ? 'red' : 'gold'))
      let hand = rlHand(st, rlUid(q))
      if (what != 'won' || hand.stood || !near.some(o => rlUid(o) == rlUid(q))) return
      hand.stood = true
      addRep(q, 2, 'rock_line', 'smugglers')   // dune_factions.js
    })
    rlPay(s, st, line, line.held - lost)
    rlSave(s, st)
  })
}
// a raider whose raid is over, loaded again later, does not come back
EntityEvents.spawned('minecolonies:camppirate', e => {
  let tags = e.entity.getTags()
  if (tags.contains('rl_raider') == true && !rlMem.raids.some(r => tags.contains('rl' + r.id) == true)) e.cancel()
})
ServerEvents.tick(e => {
  let s = e.server
  if (rlMem.raids.length && s.tickCount % 20 == 13) rlRaidTick(s)
  if (rlMem.open !== false && s.tickCount % (RL.look * 20) == 17) rlLook(s)
})

// ---------- the player ----------
function rlCard(s, p) {
  let st = rlLoadAll(s)
  if (!st.open) return rlNo(p, 'closed')
  let line = rlLineOf(st, rlUid(p)), hand = rlHand(st, rlUid(p)), next = RL_STEPS[hand.steps]
  p.tell(TR('rl.title').color('gold'))
  p.tell(TR('rl.how', String(RL.far)).color('gray'))
  if (line) {
    let want = rlWant(line, rlToday(s))
    p.tell(TR('rl.from', String(line.from.x), String(line.from.y), String(line.from.z)).color('white'))
    if (line.to) p.tell(TR('rl.to', String(line.to.x), String(line.to.y), String(line.to.z)).color('white'))
    if (want) dvTellraw(s, p, [TO('rl.order', String(line.sent), String(RL.quota)), ' ', ctItem(want.id)])   // dune_contracts.js
    else p.tell(TR('rl.tomorrow').color('yellow'))
  }
  if (next) p.tell(TR('rl.next', String(hand.orders), String(next.orders)).color('aqua'))
  dvTellraw(s, p, [dvButton('rl.button.start', 'gold', '/dune_rockline start'), ' ', dvButton('rl.button.end', 'gold', '/dune_rockline end'), ' ', dvButton('rl.button.pay', 'green', '/dune_rockline pay')])
}
function rlGifts(s, p) {
  let st = rlLoadAll(s)
  if (!st.open) return rlNo(p, 'closed')
  let due = rlDue(st, rlUid(p))
  if (!due.length) return rlNo(p, 'due')
  rlSave(s, st)
  due.forEach(step => {
    p.tell(TR('rl.step', String(step.orders)).color('gold'))
    Object.keys(step.gift).forEach(id => { s.runCommandSilent(`give ${p.username} ${id} ${step.gift[id]}`) })
    addRep(p, step.rep, 'rock_line', 'smugglers')
  })
}

// ---------- the operator ----------
function rlSwitch(s, p, open) {
  let st = rlLoadAll(s)
  st.open = open
  if (!open) rlMem.raids.slice().forEach(run => rlRaidStop(s, run))
  rlSave(s, st)
  p.tell(TR(open ? 'rl.on' : 'rl.off').color('gray'))
}
function rlReset(s, p) {
  let open = rlLoadAll(s).open, st = rlState(null)
  st.open = open
  rlMem.raids.slice().forEach(run => rlRaidStop(s, run))
  rlSave(s, st)
  p.tell(TR('rl.reset').color('gray'))
}
// for the tests: a new order at once, and a raid on the next delivery
function rlReady(s, p) {
  let st = rlLoadAll(s), line = rlLineOf(st, rlUid(p))
  if (!line) return rlNo(p, 'line')
  line.last = -1
  line.raid = -1
  line.runs = 1
  line.hands.forEach(uid => { rlHand(st, uid).day = -1 })
  rlSave(s, st)
  rlCard(s, p)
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
  e.register(C.literal('dune_rockline').executes(later(rlCard))
    .then(C.literal('start').executes(later((s, p) => rlPlace(s, p, false))))
    .then(C.literal('end').executes(later((s, p) => rlPlace(s, p, true))))
    .then(C.literal('pay').executes(later(rlGifts)))
    .then(C.literal('on').requires(op).executes(later((s, p) => rlSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => rlSwitch(s, p, false))))
    .then(C.literal('reset').requires(op).executes(later(rlReset)))
    .then(C.literal('ready').requires(op).executes(later(rlReady))))
})
