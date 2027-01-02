// The trial of Salusa Secundus (addition 9), in the game: the gate, the roads, the legs and the three guardians.
// Rules in dune_salusa_engine.js, pieces in dune_salusa_pieces.js (tools/place_salusa_trial.py).
// Saved in persistentData 'dune_salusa' { open, runs, p, trash, num }. Opened by the register of the lots (dune_lots_engine.js).
// One piece stands at a time, put in the air only, noted and taken back. Nothing is ever taken from a walker's bag.

const SLS_SESSION = 'sls' + Math.floor(Math.random() * 1e9)
const SLS_DIM = 'dune:salusa_secundus'
const SLS_AWAY = 86400000          // a run nobody has come back to for a day is given up
const SLS_HOLD = 600000           // ten minutes without anybody on the road: it gives way to whoever asks at the gate
// name (language key), body, look
const SLS_FOES = {
  hunter: { look: 'corrino/forester', hp: 24, hit: 4 },
  prisoner: { look: 'corrino/miner', hp: 20, hit: 3 },
  sardaukar: { look: 'corrino/salusaguard', hp: 0, hit: 5 },
  operator: { look: 'corrino/salusaguard', hp: 40, hit: 3 },
  head: { look: 'corrino/blacksmith', hp: 0, hit: 6 }
}
const slsMem = { foes: {}, keys: null, said: {}, coming: false }

function slsLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_salusa')) || 'null') } catch (err) { console.error('[dune] the trial could not be read: ' + err) }
  return Object.assign({ open: false, runs: [], p: {}, trash: [], num: 0 }, st || {})
}
function slsSave(s, st) { s.persistentData.putString('dune_salusa', JSON.stringify(st)) }
const slsId = p => String(p.uuid)
function slsBook(st, id) {
  if (!st.p[id]) st.p[id] = { marks: {}, runs: 0, seen: [], next: null, pact: '' }
  return st.p[id]
}
const slsRunOf = (st, p) => st.runs.find(run => run.m.indexOf(slsId(p)) >= 0) || null
const slsMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(slsId(q)) >= 0)
const slsHere = (s, run) => slsMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == run.dim)
const slsSay = (s, run, text) => slsMembers(s, run).forEach(q => q.tell(text))
const slsNo = (p, why) => p.tell(TR('salusa.no.' + why).color('red'))
const slsHurt = (s, p, n) => s.runCommandSilent(`damage ${p.username} ${n} minecraft:generic`)
const slsButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))
// said to a walker at most once in four seconds
function slsOnce(s, p, key) {
  let k = slsId(p) + key, now = s.tickCount
  if (slsMem.said[k] !== undefined && now - slsMem.said[k] < 80) return
  slsMem.said[k] = now
  p.tell(TR(key).color('gray'))
}

// ---------- what a walker carries ----------
function slsItems(p) {
  let inv = p.inventory, out = []
  for (let i = 0; i < inv.getSlots(); i++) {
    let it = inv.getStackInSlot(i)
    if (!it.isEmpty()) out.push({ id: String(it.id), count: Number(it.count), food: it.hasTag('c:foods') == true })
  }
  return out
}
const slsHolds = (p, what) => what.test(String(p.mainHandItem.id)) || what.test(String(p.offHandItem.id))
const slsGateShut = (p, law) => BOUCLIER.isOn(p) ? 'shield' : slsBag(slsItems(p), law)

// the gate is the Corrino prison
function slsAtGate(p) {
  if (String(p.level.dimension) != SLS_DIM) return false
  try {
    let at = new ArkPos(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z))
    let found = p.level.structureManager()['getStructureWithPieceAt(net.minecraft.core.BlockPos,net.minecraft.tags.TagKey)'](at, ArkTagKey.create(ArkRegistries.STRUCTURE, ArkRL.parse('dune:salusa_prison')))
    return !!found && found.isValid() == true
  } catch (err) { console.error('[dune] the gate of the trial was not read: ' + err); return false }
}

// ---------- the pieces ----------
const slsKey = m => m[0] + ' ' + m[1] + ' ' + m[2] + ' ' + m[3]
// every block of ours, standing or waiting to be taken back
function slsKeys(s) {
  if (slsMem.keys) return slsMem.keys
  let st = slsLoad(s)
  slsMem.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { slsMem.keys[slsKey(m)] = run.num }))
  st.trash.forEach(m => { slsMem.keys[slsKey(m)] = -1 })
  return slsMem.keys
}
// false: the chunk is away, left for later
function slsTake(s, m) {
  if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false
  delete slsKeys(s)[slsKey(m)]
  if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
  return true
}
function slsClear(s, st, run) {
  slsKeys(s)
  run.marks.slice().reverse().forEach(m => { if (!slsTake(s, m)) { st.trash.push(m); slsMem.keys[slsKey(m)] = -1 } })
  run.marks = []
  slsDismiss(run.num)
}
// a flat free rectangle ahead of the walker. { x0, z0, ys } (a height for each column) or null
function slsSite(s, st, p, run) {
  let dim = run.dim, px = Math.floor(p.x) - 6, pz = Math.floor(p.z) + 3, towns = null, level = s.getLevel(dim)
  let ring = [0, 1, -1, 2, -2, 3, -3]
  for (let n = 0; n < 49; n++) {
    let x0 = px + 8 * ring[Math.floor(n / 7)], z0 = pz + 8 * ring[n % 7]
    if (st.runs.some(r => r.num != run.num && r.leg && r.dim == dim && Math.hypot(r.leg.x0 - x0, r.leg.z0 - z0) < 32)) continue
    if (![[0, 0], [12, 0], [0, 16], [12, 16]].every(c => level.isLoaded(new FrontPos(x0 + c[0], 64, z0 + c[1])) == true)) continue
    let ys = [], low = 9999, high = -9999
    for (let z = 0; z < 17; z++) for (let x = 0; x < 13; x++) {
      let h = opsHigh(s, { dim: dim }, x0 + x, z0 + z)
      ys.push(h); low = Math.min(low, h); high = Math.max(high, h)
    }
    if (high - low > 2) continue
    if (typeof slhNear == 'function' && slhNear(s, dim, x0 + 6, z0 + 8)) continue   // dune_salusafolk.js
    if (towns === null) towns = crsTowns(s, dim)
    let free = true
    for (let i = 0; i < 9 && free; i++) free = crsFree(s, dim, x0 + 6 * (i % 3), z0 + 8 * Math.floor(i / 3), towns)
    if (free) return { x0: x0, z0: z0, ys: ys }
  }
  return null
}
const slsY = (leg, x, z) => leg.ys[z * 13 + x]
// a named place of the standing piece, in the world
function slsSpot(leg, name) {
  let at = SLS_PIECES[leg.piece].spots[name]
  return { x: leg.x0 + at[0] + 0.5, z: leg.z0 + at[1] + 0.5, y: slsY(leg, at[0], at[1]) + (name == 'top' ? 3 : 0) }
}
const slsNear = (p, at, far) => Math.hypot(p.x - at.x, p.z - at.z) <= far
const slsInside = (leg, p) => p.x >= leg.x0 - 1 && p.x <= leg.x0 + 14 && p.z >= leg.z0 - 1 && p.z <= leg.z0 + 18
function slsBuild(s, st, run, p, id) {
  let site = slsSite(s, st, p, run)
  if (!site) { slsNo(p, 'ground'); return false }
  let piece = id == 'last' ? 'last' : id
  let leg = { piece: piece, x0: site.x0, z0: site.z0, ys: site.ys.slice(), t: 0, called: {}, still: {}, at: {}, came: [], rules: id == 'last' ? null : slsLeg(id, run.seed + run.walked.length, '') }
  let put = (x, y, z, block) => {
    if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return     // whatever is there already stays
    opsCmd(s, run.dim, `setblock ${x} ${y} ${z} ${block} keep`)
    let m = [run.dim, x, y, z, block.split('[')[0]]
    run.marks.push(m)
    slsKeys(s)[slsKey(m)] = run.num
  }
  if (piece == 'wall') slsLevelWall(leg, put)
  SLS_PIECES[piece].blocks.forEach(b => put(leg.x0 + b[0], slsY(leg, b[0], b[2]) + b[1], leg.z0 + b[2], b[3]))
  run.leg = leg
  return true
}

function slsLevelWall(leg, put) {
  let high = -9999
  for (let z = 8; z <= 10; z++) for (let x = 0; x < 13; x++) high = Math.max(high, slsY(leg, x, z))
  // the stone first: a ladder needs something to hang on
  for (let x = 0; x < 13; x++) for (let y = slsY(leg, x, 9); y < high; y++) put(leg.x0 + x, y, leg.z0 + 9, 'minecraft:cobbled_deepslate')
  ;[[8, 'north'], [10, 'south']].forEach(side => {
    for (let y = slsY(leg, 6, side[0]); y < high; y++) put(leg.x0 + 6, y, leg.z0 + side[0], `minecraft:ladder[facing=${side[1]}]`)
  })
  for (let z = 8; z <= 10; z++) for (let x = 0; x < 13; x++) leg.ys[z * 13 + x] = high
}

// ---------- the foes ----------
const slsFoesOf = num => slsMem.foes[num] || (slsMem.foes[num] = [])
function slsDismiss(num) {
  slsFoesOf(num).forEach(f => { if (f.en.isAlive()) f.en.discard() })
  delete slsMem.foes[num]
}
const slsStanding = (num, kind) => slsFoesOf(num).filter(f => f.en.isAlive() && (!kind || f.kind == kind))
// false when the run has its sixteen already, or the game did not make him
function slsSummon(s, run, kind, x, y, z, hp) {
  if (slsStanding(run.num).length >= SLS.cap) return false
  let tags = `["slsfoe","sls${run.num}","${SLS_SESSION}"]`
  slsMem.coming = true
  slsMem.came = null
  if (kind == 'tiger') {
    opsCmd(s, run.dim, `summon dune_creatures:laza_tiger ${x} ${y} ${z} {Tags:${tags},DuneSide:"brigand",PersistenceRequired:1b,Health:${hp}f,attributes:[${attribut('minecraft:generic.max_health', hp)}]}`)
  } else {
    let k = SLS_FOES[kind], life = hp || k.hp
    opsCmd(s, run.dim, `summon minecolonies:camppirate ${x} ${y} ${z} {CustomName:'{"translate":"dune.salusa.foe.${kind}","insertion":"dune:${k.look}"}',CustomNameVisible:1b,` +
      `Tags:${tags},PersistenceRequired:1b,DeathLootTable:"minecraft:empty",HandItems:[{id:"${k.look == 'corrino/salusaguard' || kind == 'head' ? 'dune:lame_sardaukar' : 'dune:lame_contrebande'}",count:1},{}],HandDropChances:[0f,0f],Health:${life}f,` +
      `attributes:[${attribut('minecraft:generic.max_health', life)},${attribut('minecolonies:mc_mob_damage', k.hit)}]}`)
  }
  slsMem.coming = false
  // taken at the door: just after a restart the level does not list it yet
  let en = slsMem.came
  if (!en) { console.error(`[dune] a ${kind} of the trial did not appear at ${x} ${y} ${z}`); return false }
  slsFoesOf(run.num).push({ en: en, kind: kind })
  return true
}
// n foes of a kind on the places of the piece, in turn
function slsCall(s, run, kind, n, hp, from) {
  let spots = SLS_PIECES[run.leg.piece].foes
  for (let i = 0; i < n; i++) {
    let at = spots.length ? spots[((from || 0) + i) % spots.length] : [2 + 2 * (i % 5), 1 + Math.floor(i / 5)]
    slsSummon(s, run, kind, run.leg.x0 + at[0] + 0.5, slsY(run.leg, at[0], at[1]), run.leg.z0 + at[1] + 0.5, hp)
  }
}
// once in a leg: a hunting party, for a law broken or a pact betrayed
function slsPatrol(s, run, why) {
  if (run.leg.called[why]) return
  run.leg.called[why] = true
  slsSay(s, run, TR('salusa.patrol.' + why).color('red'))
  slsCall(s, run, 'hunter', slsCount(2, run.n))
}

// ---------- the guardian ----------
function slsGuardian(s, run) {
  let leg = run.leg, n = run.n
  if (leg.called.guard) return
  leg.called.guard = true
  if (run.guardian == 'sardaukar') slsCall(s, run, 'sardaukar', 3, Math.round(slsCaptain(n) / 3))
  if (run.guardian == 'tigers') slsCall(s, run, 'tiger', slsCount(2, n), Math.round(slsCaptain(n) / slsCount(2, n)))
  if (run.guardian == 'head') slsCall(s, run, 'head', 1, slsCaptain(n))
  slsSay(s, run, TR('salusa.guardian.' + run.guardian).color('gold'))
}
const slsScreen = run => 1 + (run.seed % 3)
function slsGuardianWon(run) {
  let foes = slsFoesOf(run.num), dead = f => !f.en.isAlive() && f.en.getHealth() <= 0
  let all = kind => foes.some(f => f.kind == kind) && foes.filter(f => f.kind == kind).every(dead)
  if (run.guardian == 'sardaukar') return all('sardaukar')
  if (run.guardian == 'head') return all('head')
  return all('tiger') || all('operator')
}
// every second in the last place: the operator, the signal, the followers
function slsLastTick(s, run, here) {
  let leg = run.leg
  if (run.guardian == 'tigers') {
    for (let i = 1; i <= 3; i++) {
      if (leg.called.operator || !here.some(q => slsNear(q, slsSpot(leg, 'screen' + i), SLS.reach))) continue
      if (i != slsScreen(run)) { here.forEach(q => slsOnce(s, q, 'salusa.screen.empty')); continue }
      let at = slsSpot(leg, 'screen' + i)
      leg.called.operator = slsSummon(s, run, 'operator', at.x, at.y, at.z + 0.4, 0)
      if (leg.called.operator) slsSay(s, run, TR('salusa.screen.found').color('gold'))
    }
    let tigers = slsStanding(run.num, 'tiger').map(f => f.en)
    if (!leg.called.cut && !slsSignal(tigers, slsSpot(leg, 'post'), false)) {
      leg.called.cut = true
      slsSay(s, run, TR('salusa.signal.cut').color('gold'))
    }
  }
  if (run.guardian == 'head') {
    let head = slsStanding(run.num, 'head')[0]
    if (head && !leg.called.followers && head.en.getHealth() <= slsCaptain(run.n) / 2) {
      leg.called.followers = true
      slsSay(s, run, TR(run.shared ? 'salusa.head.half' : 'salusa.head.all').color(run.shared ? 'green' : 'red'))
      slsCall(s, run, 'prisoner', slsFollowers(run.n, run.shared), 0, 1)
    }
  }
}

// ---------- a run ----------
function slsStop(s, st, run) {
  slsClear(s, st, run)
  st.runs = st.runs.filter(x => x !== run)
}
function slsNext(st, id) {
  let book = slsBook(st, id)
  if (!book.next) {
    let seed = 1 + Math.floor(Math.random() * 1e6)
    book.next = Object.assign({ seed: seed }, slsDraw(seed, book.marks, book.seen))
  }
  return book.next
}
function slsGo(s, p) {
  let st = slsLoad(s), id = slsId(p)
  if (slsRunOf(st, p)) { slsCard(s, p); return }
  if (!st.open) { slsNo(p, 'closed'); return }
  if (!slsAtGate(p)) { slsNo(p, 'gate'); return }
  st.runs.filter(run => Date.now() - run.at > SLS_HOLD && !slsHere(s, run).length).forEach(run => slsStop(s, st, run))
  if (st.runs.length) { slsSave(s, st); slsNo(p, 'busy'); return }
  let next = slsNext(st, id), shut = slsGateShut(p, next.law)
  slsSave(s, st)
  if (shut) { slsNo(p, shut); return }
  let team = [p].concat(joueurs(s).filter(q => slsId(q) != id && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == SLS_DIM && Math.hypot(q.x - p.x, q.z - p.z) <= SLS.team).filter(q => {
    let why = slsGateShut(q, next.law)
    if (why) slsNo(q, why)
    return !why
  })).slice(0, 8)
  if (next.law == 'oneweapon' && team.reduce((n, q) => n + slsWeapons(slsItems(q)), 0) > 1) { slsNo(p, 'weapons'); return }
  slsBegin(s, st, p, team, next, false)
}
function slsBegin(s, st, p, team, next, test) {
  st.num += 1
  let run = { num: st.num, sess: SLS_SESSION, lead: slsId(p), m: team.map(slsId), n: team.length, dim: String(p.level.dimension), gate: [p.x, p.y, p.z],
    law: next.law, guardian: next.guardian, seed: next.seed, walked: [], leg: null, marks: [], shared: false, pact: '', test: test, at: Date.now() }
  st.runs.push(run)
  slsSave(s, st)
  slsSay(s, run, TR('salusa.begin', TR('salusa.law.' + run.law)).color('gold'))
  if (eraLoad(s).era >= 3) slsSay(s, run, TR('salusa.court').color('gray'))
  slsRoadCard(s, p, run)
  return run
}
function slsRoadCard(s, p, run) {
  if (run.walked.length >= SLS.legs) {
    p.tell(TR('salusa.road.last').color('white'))
    slsButtons(s, p, [dvButton('salusa.button.last', 'gold', '/dune_salusa road 1')])
    return
  }
  let roads = slsRoads(run.seed, run.walked)
  p.tell(TR('salusa.road.choose', String(run.walked.length + 1), String(SLS.legs)).color('white'))
  roads.forEach((leg, i) => p.tell(TR('salusa.sign', String(i + 1), TR('salusa.sign.' + leg)).color('gray')))
  slsButtons(s, p, roads.map((leg, i) => dvButton('salusa.button.way', 'gold', '/dune_salusa road ' + (i + 1), String(i + 1))))
}
function slsRoad(s, p, k) {
  let st = slsLoad(s), run = slsRunOf(st, p)
  if (!run) { slsNo(p, 'none'); return }
  if (run.leg) { slsNo(p, 'walking'); return }
  let id = run.walked.length >= SLS.legs ? 'last' : slsRoads(run.seed, run.walked)[k - 1]
  slsEnter(s, st, run, p, id)
}
function slsEnter(s, st, run, p, id) {
  if (!slsBuild(s, st, run, p, id)) return
  run.at = Date.now()
  slsSave(s, st)
  if (id == 'last') { slsSay(s, run, TR('salusa.last').color('gold')); return }
  slsSay(s, run, TR('salusa.leg.' + id).color('gold'))
  slsSay(s, run, TR('salusa.how.' + id).color('gray'))
  let work = slsWorkOf(id)
  if (work) slsSay(s, run, TR('salusa.work.' + work, String(SLS_WORKS[work].need)).color('aqua'))
  // the prisoners remember who kept his word to them
  if (id == 'cells' && slsBook(st, run.lead).pact == 'kept') slsSay(s, run, TR('salusa.memory.cell', String(run.leg.rules.order[0])).color('green'))
  if (id == 'rival' && slsBook(st, run.lead).pact == 'betrayed') slsSay(s, run, TR('salusa.memory.betrayed').color('red'))
}
function slsLegDone(s, st, run) {
  let id = run.leg.piece
  run.walked.push(id)
  slsClear(s, st, run)
  run.leg = null
  run.at = Date.now()
  slsSave(s, st)
  slsSay(s, run, TR('salusa.leg.done').color('green'))
  let lead = slsHere(s, run).find(q => slsId(q) == run.lead) || slsHere(s, run)[0]
  if (lead) slsRoadCard(s, lead, run)
}
// the sealed uniform of the garrison (dune:salusa_*): a part for each guardian beaten for the first time, whichever the order
const SLS_SUIT = [['boots', 'leggings'], ['chestplate'], ['helmet']]
// the guardian is down: the marks, the pay, what is remembered
function slsWin(s, st, run) {
  let paid = false
  slsHere(s, run).forEach(q => {
    let book = slsBook(st, slsId(q)), first = !book.marks[run.guardian], pay = 0
    let suit = first && !run.test ? SLS_SUIT[Object.keys(book.marks).length] || [] : []
    if (!run.test) {
      book.runs += 1
      if (book.runs <= SLS.counted) pay = SLS.pay + (first ? SLS.mark : 0)
      book.marks[run.guardian] = true
      book.seen.push(run.law + ' ' + run.guardian)
      if (book.seen.length >= SLS_LAWS.length * SLS_GUARDIANS.length) book.seen = []
      book.next = null
      if (run.pact) book.pact = run.pact
    }
    q.tell(TR('salusa.won', TR('salusa.mark.' + run.guardian), String(pay)).color('gold'))
    if (pay) { routesPay(q, pay, 'salusa'); paid = true }
    suit.forEach(piece => q.give(Item.of('dune:salusa_' + piece)))
    if (suit.length) q.tell(TR('salusa.suit.' + suit[suit.length - 1]).color('gold'))
  })
  slsStop(s, st, run)
  slsSave(s, st)
  if (paid) eraDeed(s, 'trial')
}
// a blow that would kill: he wakes at the gate, with all he carried
function slsFall(s, st, run, p) {
  p.setHealth(p.getMaxHealth())
  p.teleportTo(run.gate[0], run.gate[1], run.gate[2])
  p.tell(TR('salusa.fell').color('red'))
  run.m = run.m.filter(id => id != slsId(p))
  if (!run.m.length) slsStop(s, st, run)
  else if (run.lead == slsId(p)) run.lead = run.m[0]
  slsSave(s, st)
}

// ---------- the commands of a leg ----------
function slsChooseAt(s, p, choice) {
  let st = slsLoad(s), run = slsRunOf(st, p)
  if (!run || !run.leg || !run.leg.rules) { slsNo(p, 'none'); return }
  let leg = run.leg, spot = SLS_LEGS[leg.piece].spots[0]
  if (SLS_LEGS[leg.piece].goal != 'choice' || !slsNear(p, slsSpot(leg, spot), SLS.reach + 1)) { slsNo(p, 'here'); return }
  if (choice == 'pact' && slsBook(st, run.lead).pact == 'betrayed') { slsNo(p, 'trust'); return }
  if (!slsChoose(leg.rules, choice)) { slsNo(p, 'chosen'); return }
  if (choice == 'give' || choice == 'pact') { run.shared = true }
  if (choice == 'drink') p.setHealth(p.getMaxHealth())
  if (choice == 'pact') run.pact = 'kept'
  if (choice == 'betray') {
    run.pact = ''
    if (!run.test) slsMembers(s, run).forEach(q => { slsBook(st, slsId(q)).pact = 'betrayed' })
  }
  slsSay(s, run, TR('salusa.chose.' + choice).color(choice == 'betray' ? 'red' : 'green'))
  // what the wounded rival gives away, to a friend or to a thief
  if ((choice == 'pact' || choice == 'betray') && run.guardian == 'tigers') slsSay(s, run, TR('salusa.memory.screen', String(slsScreen(run))).color('aqua'))
  else if (choice == 'pact' || choice == 'betray') slsSay(s, run, TR('salusa.memory.' + run.guardian).color('aqua'))
  if (choice == 'betray') slsPatrol(s, run, 'betrayed')
  slsSave(s, st)
}
function slsCarry(s, p) {
  let st = slsLoad(s), run = slsRunOf(st, p)
  if (!run || run.law != 'carry') { slsNo(p, 'none'); return }
  run.m = [slsId(p)].concat(run.m.filter(id => id != slsId(p)))
  slsSave(s, st)
  slsSay(s, run, TR('salusa.bearer', String(p.username)).color('aqua'))
}

// ---------- the emergency works ----------
// what of the work still stands
const slsLaid = (s, run) => (run.leg.work || []).filter(b => CRS_AIR.indexOf(opsBlockId(s, run.dim, b[0], b[1], b[2])) < 0)
BlockEvents.placed(e => {
  let p = e.player
  if (!p) return
  let s = e.server || p.server, st = slsLoad(s), run = slsRunOf(st, p)
  if (!run || !run.leg || !run.leg.rules) return
  let leg = run.leg, b = e.block, work = slsWorkOf(leg.piece)
  if (!work || String(b.level.dimension) != run.dim || !slsInside(leg, b)) return
  leg.work = leg.work || []
  if (leg.work.length >= SLS.laid || leg.work.some(x => x[0] == b.x && x[1] == b.y && x[2] == b.z)) return
  leg.work.push([b.x, b.y, b.z])
  if (leg.work.length == SLS_WORKS[work].need) slsSay(s, run, TR('salusa.work.done').color('green'))
  slsSave(s, st)
})

// ---------- the clock of a leg ----------
// every quarter second: the places and the way out. true when the run has changed
function slsSteps(s, st, run, here) {
  let leg = run.leg, rules = leg.rules, changed = false
  if (!rules) return false
  let k = SLS_LEGS[rules.id], laid = slsLaid(s, run), made = slsWorkDone(rules.id, laid)
  here.forEach(q => {
    // only who came in by the way in and never stepped aside may walk out: no going round a leg
    let who = slsId(q), came = leg.came.indexOf(who) >= 0
    if (!slsInside(leg, q)) {
      if (came) { leg.came = leg.came.filter(id => id != who); changed = true }
      return
    }
    if (!came && q.z <= leg.z0 + 3) { leg.came.push(who); changed = true }
    if (k.hazard == 'run' && !made && q.isSprinting() && q.z > leg.z0 + 3 && q.z < leg.z0 + 14) {
      q.teleportTo(leg.x0 + 6.5, slsY(leg, 6, 1), leg.z0 + 1.5)
      slsHurt(s, q, SLS.hurt.run)
      slsOnce(s, q, 'salusa.fallen')
    }
    k.spots.forEach(name => {
      let at = slsSpot(leg, name)
      if (!slsNear(q, at, name == 'gun' || name == 'top' ? SLS.reach : 1.2)) return
      if (name == 'top' && q.y < at.y - 0.5) return
      if (k.goal == 'choice') {
        if (!rules.choice && !leg.at[slsId(q)]) {
          leg.at[slsId(q)] = true
          slsButtons(s, q, k.choices.map(c => dvButton('salusa.button.' + c, 'gold', '/dune_salusa choose ' + c)))
        }
        return
      }
      if (k.hazard == 'thorn' && !made && rules.got.indexOf(name) < 0 && !slsHolds(q, SLS_WEAPON)) {
        if (leg.still['thorn' + slsId(q)] === undefined || s.tickCount - leg.still['thorn' + slsId(q)] >= 60) {
          leg.still['thorn' + slsId(q)] = s.tickCount
          slsHurt(s, q, SLS.hurt.thorn)
          slsOnce(s, q, 'salusa.thorns')
        }
        return
      }
      // standing on a wrong cell must not undo the order again and again
      if (leg.at[slsId(q)] == name) return
      leg.at[slsId(q)] = name
      let got = slsTouch(rules, name)
      if (!got) return
      changed = true
      if (got == 'got') slsSay(s, run, TR('salusa.got', String(rules.got.length), String(k.need)).color('green'))
      if (got == 'wrong') { slsSay(s, run, TR('salusa.wrong').color('red')); slsPatrol(s, run, 'wrong') }
      if (got == 'gun') slsSay(s, run, TR('salusa.gun').color('green'))
      if (got == 'side') {
        slsSay(s, run, TR('salusa.side.' + rules.side).color('gold'))
        leg.called.war = true
        slsCall(s, run, 'prisoner', slsCount(2, run.n), 0, rules.side == 'red' ? 2 : 0)
      }
    })
  })
  let out = slsSpot(leg, 'exit'), at = here.find(q => slsNear(q, out, SLS.reach))
  if (at) {
    if (leg.came.indexOf(slsId(at)) < 0) slsOnce(s, at, 'salusa.shut.way')
    else if (slsOpen(rules, slsStanding(run.num, 'prisoner').length)) { slsLegDone(s, st, run); return false }
    else slsOnce(s, at, 'salusa.shut.' + (k.goal == 'exit' ? 'foes' : k.goal))
  }
  return changed
}
// every second: the hazards, the law, the foes
function slsSecond(s, st, run, here) {
  let leg = run.leg, rules = leg.rules, inside = here.filter(q => slsInside(leg, q))
  leg.t += 1
  if (rules) {
    let k = SLS_LEGS[rules.id], beat = slsBeat(k.hazard, leg.t), laid = slsLaid(s, run)
    let behind = q => slsWorkDone(rules.id, laid) && slsBeside(laid, q)
    if (beat == 'warn' && !rules.quiet) inside.forEach(q => q.tell(TR('salusa.warn.' + k.hazard).color('yellow')))
    if (beat == 'strike') {
      let shelters = k.spots.filter(n => n != 'gun').map(n => slsSpot(leg, n))
      inside.forEach(q => {
        if (slsStruck(rules, shelters.some(at => slsNear(q, at, SLS.reach)) || behind(q), q.isCrouching())) slsHurt(s, q, k.hazard == 'ash' ? SLS.hurt.gust : SLS.hurt[k.hazard])
      })
    }
    if (k.hazard == 'gust' && beat == 'strike') soundAt(s.getLevel(run.dim), leg.x0 + 6, slsY(leg, 6, 8), leg.z0 + 8, 'minecraft:item.elytra.flying', 'hostile', 1, 0.5)
    if (k.hazard == 'cold') inside.forEach(q => {
      let id = slsId(q), was = leg.still['p' + id], here2 = [q.x, q.z]
      let held = was && Math.hypot(was[0] - q.x, was[1] - q.z) < 1 && !k.spots.some(n => slsNear(q, slsSpot(leg, n), SLS.reach)) && !behind(q)
      leg.still['c' + id] = held ? (leg.still['c' + id] || 0) + 1 : 0
      leg.still['p' + id] = here2
      if (leg.still['c' + id] >= SLS.cold) { leg.still['c' + id] = 0; slsHurt(s, q, SLS.hurt.cold); slsOnce(s, q, 'salusa.freeze') }
    })
    if (k.hazard == 'watch') {
      let seen = slsWatched(leg.t)
      if (seen != slsWatched(leg.t - 1)) inside.forEach(q => q.tell(TR(seen ? 'salusa.watch.on' : 'salusa.watch.off').color(seen ? 'red' : 'green')))
      if (seen) inside.filter(q => q.y >= slsY(leg, 6, 8) + 1.5 && q.z > leg.z0 + 7 && q.z < leg.z0 + 11).forEach(q => {
        q.teleportTo(leg.x0 + 6.5, slsY(leg, 6, 5), leg.z0 + 5.5)
        slsOnce(s, q, 'salusa.caught')
      })
    }
    if (k.hazard == 'light' && inside.some(q => slsHolds(q, SLS_LIGHT))) slsPatrol(s, run, 'light')
    if (k.hazard == 'unseen' && !rules.side && !rules.seen && inside.some(q => !q.isCrouching() && q.z > leg.z0 + 5 && q.z < leg.z0 + 12)) {
      rules.seen = true
      leg.called.war = true
      slsSay(s, run, TR('salusa.seen').color('red'))
      slsCall(s, run, 'prisoner', slsCount(SLS_LEGS.war.foes, run.n), 0)
    }
    // foes lost with a restart are called again
    if (rules.id == 'war' && (rules.seen || rules.side) && !leg.called.war) {
      leg.called.war = true
      if (!slsFoesOf(run.num).some(f => f.kind == 'prisoner')) slsCall(s, run, 'prisoner', rules.seen ? slsCount(SLS_LEGS.war.foes, run.n) : slsCount(2, run.n), 0)
    }
    if (k.beast && !leg.called.beast && inside.length) {
      leg.called.beast = true
      slsCall(s, run, 'tiger', slsCount(k.foes, run.n), 30)
    }
  }
  // the law of the run
  if (run.law == 'nofire' && inside.some(q => slsHolds(q, SLS_LIGHT))) slsPatrol(s, run, 'nofire')
  if (run.law == 'oneweapon' && here.reduce((n, q) => n + slsWeapons(slsItems(q)), 0) > 1) slsPatrol(s, run, 'oneweapon')
  if (run.law == 'silence' && inside.some(q => q.isSprinting())) slsPatrol(s, run, 'silence')
  if (run.law == 'hunted' && leg.t >= 20 && rules) slsPatrol(s, run, 'hunted')
  if (run.law == 'carry') {
    let bearer = here.find(q => slsId(q) == run.m[0]) || here[0]
    bearer.potionEffects.add('minecraft:slowness', 60, 0, false, false)
    if (bearer.isSprinting()) { slsHurt(s, bearer, SLS.hurt.burden); slsOnce(s, bearer, 'salusa.burden') }
  }
  if (!rules) {
    slsGuardian(s, run)
    // an entity which left with its ground is not a dead one: the guardian is called again
    if (slsFoesOf(run.num).some(f => !f.en.isAlive() && f.en.getHealth() > 0)) { slsDismiss(run.num); leg.called = {} }
    else {
      slsLastTick(s, run, here)
      if (slsGuardianWon(run)) { slsWin(s, st, run); return false }
    }
  }
  slsStanding(run.num).forEach(f => {
    let near = here.slice().sort((a, b) => Math.hypot(a.x - f.en.x, a.z - f.en.z) - Math.hypot(b.x - f.en.x, b.z - f.en.z))[0]
    if (near && f.kind != 'tiger') foeAim(f.en, near)
  })
  return true
}
// foes of a finished run, or of a former start of the server
function slsSweep(s, st, dim) {
  let gone = []
  s.getLevel(dim).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('slsfoe') == true && (tags.contains(SLS_SESSION) != true || !st.runs.some(run => tags.contains('sls' + run.num) == true))) gone.push(en)
  })
  gone.forEach(en => en.discard())
}

ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 5 != 3) return
  let st = slsLoad(s), changed = false, second = s.tickCount % 20 == 3
  if (!st.runs.length && !st.trash.length) return
  if (second && st.trash.length) {
    let left = st.trash.filter(m => !slsTake(s, m))
    if (left.length != st.trash.length) { st.trash = left; changed = true }
  }
  st.runs.slice().forEach(run => {
    if (run.sess != SLS_SESSION) {
      // after a restart: the piece stands, its foes are called again
      run.sess = SLS_SESSION
      if (run.leg) { run.leg.called = {}; run.leg.at = {} }
      slsSweep(s, st, run.dim)
      changed = true
    }
    let here = slsHere(s, run)
    if (!here.length) {
      if (Date.now() - run.at > SLS_AWAY) { slsStop(s, st, run); changed = true }
      return
    }
    run.at = Date.now()
    if (!run.leg) return
    let before = JSON.stringify(run.leg.rules)
    if (slsSteps(s, st, run, here)) changed = true
    if (second && run.leg && st.runs.indexOf(run) >= 0) { if (slsSecond(s, st, run, here)) changed = true }
    if (run.leg && JSON.stringify(run.leg.rules) != before) changed = true
  })
  if (changed) slsSave(s, st)
})

EntityEvents.beforeHurt(e => {
  let v = e.entity, tags = v.getTags()
  if (tags.contains('slsfoe') == true) {
    let s = e.server || v.server, st = slsLoad(s), run = st.runs.find(r => tags.contains('sls' + r.num) == true)
    if (!run || !run.leg || run.leg.piece != 'last') return
    let foe = slsFoesOf(run.num).find(f => String(f.en.uuid) == String(v.uuid))
    if (!foe) return
    let why = ''
    if (foe.kind == 'sardaukar' && slsCovered(v, slsStanding(run.num, 'sardaukar').filter(f => f !== foe).map(f => f.en))) why = 'salusa.covered'
    if (foe.kind == 'tiger' && !run.leg.called.cut) why = 'salusa.signalled'
    if (!why) return
    if (e.source.actual && e.source.actual.isPlayer()) slsOnce(s, e.source.actual, why)
    e.damage = 0
    return e.cancel()
  }
  if (!v.isPlayer() || e.damage < v.getHealth()) return
  let s = e.server || v.server, st = slsLoad(s), run = slsRunOf(st, v)
  if (!run || String(v.level.dimension) != run.dim) return
  s.scheduleInTicks(1, () => { let now = slsLoad(s), r = slsRunOf(now, v); if (r) slsFall(s, now, r, v) })
  e.damage = 0
  return e.cancel()
})

// a foe which left with its ground never comes back: others were called, or its run is over
;['minecolonies:camppirate', 'dune_creatures:laza_tiger'].forEach(type => {
  EntityEvents.spawned(type, e => {
    if (e.entity.getTags().contains('slsfoe') != true) return
    if (slsMem.coming) slsMem.came = e.entity
    else e.cancel()
  })
})

// the rack draws one Sardaukar out of the three: walk onto it
ServerEvents.tick(e => {
  let s = e.server
  if (s.tickCount % 10 != 4) return
  let st = slsLoad(s)
  st.runs.filter(run => run.leg && run.leg.piece == 'last' && run.guardian == 'sardaukar').forEach(run => {
    let bait = slsSpot(run.leg, 'bait'), who = slsHere(s, run).find(q => slsNear(q, bait, 1.5))
    let rest = run.leg.still.bait
    if (!who || (rest !== undefined && s.tickCount - rest < SLS.baitRest * 20)) return
    let out = slsStanding(run.num, 'sardaukar').map(f => f.en).sort((a, b) => Math.hypot(a.x - bait.x, a.z - bait.z) - Math.hypot(b.x - bait.x, b.z - bait.z))[0]
    if (!out) return
    run.leg.still.bait = s.tickCount
    out.teleportTo(bait.x, bait.y, bait.z - SLS.baitFar)
    slsSay(s, run, TR('salusa.baited').color('gold'))
    slsSave(s, st)
  })
})

PlayerEvents.chat(e => {
  let s = e.server, st = slsLoad(s), run = slsRunOf(st, e.player)
  if (!run || run.law != 'silence' || !run.leg) return
  slsPatrol(s, run, 'silence')
  slsSave(s, st)
})

// ---------- the card and the commands ----------
function slsCard(s, p) {
  let st = slsLoad(s), run = slsRunOf(st, p)
  p.tell(TR('salusa.title').color('gold'))
  if (run) {
    p.tell(TR('salusa.begin', TR('salusa.law.' + run.law)).color('white'))
    if (run.leg) p.tell(TR(run.leg.rules ? 'salusa.how.' + run.leg.piece : 'salusa.guardian.' + run.guardian).color('gray'))
    else slsRoadCard(s, p, run)
    dvPick(s, p, (run.law == 'carry' && run.m[0] != slsId(p) ? [['csl.do.sls_carry', '/dune_salusa carry']] : []).concat([['csl.do.leave', '/dune_salusa leave']]), 'gray')
    return
  }
  if (!st.open) { slsNo(p, 'closed'); return }
  let book = slsBook(st, slsId(p)), next = slsNext(st, slsId(p))
  slsSave(s, st)
  p.tell(TR('salusa.offer').color('white'))
  p.tell(TR('salusa.next', TR('salusa.law.' + next.law)).color('aqua'))
  SLS_GUARDIANS.filter(g => book.marks[g]).forEach(g => p.tell(TR('salusa.have', TR('salusa.mark.' + g)).color('green')))
  slsButtons(s, p, [dvButton('salusa.button.go', 'gold', '/dune_salusa go')])
}
function slsLeave(s, p) {
  let st = slsLoad(s), run = slsRunOf(st, p)
  if (!run) { slsNo(p, 'none'); return }
  run.m = run.m.filter(id => id != slsId(p))
  if (!run.m.length) slsStop(s, st, run)
  else if (run.lead == slsId(p)) run.lead = run.m[0]
  slsSave(s, st)
  p.tell(TR('salusa.left').color('gray'))
}
function slsSwitch(s, p, open) {
  let st = slsLoad(s)
  st.open = open
  if (!open) st.runs.slice().forEach(run => slsStop(s, st, run))
  slsSave(s, st)
  p.tell(TR(open ? 'salusa.on' : 'salusa.off').color('gray'))
}
// operator: one leg (1..12) or one guardian (13..15), here, without gate or pay
function slsTest(s, p, n) {
  let st = slsLoad(s)
  st.runs.slice().forEach(run => slsStop(s, st, run))
  let guardian = n > 12 ? SLS_GUARDIANS[n - 13] : SLS_GUARDIANS[0]
  let run = slsBegin(s, st, p, [p], { law: 'nofire', guardian: guardian, seed: 1 + Math.floor(Math.random() * 1e6) }, true)
  if (n > 12) run.walked = SLS_LEG_IDS.slice(0, SLS.legs)
  slsEnter(s, st, run, p, n > 12 ? 'last' : SLS_LEG_IDS[n - 1])
  slsSave(s, st)
}
function slsReset(s, p) {
  let st = slsLoad(s)
  st.runs.slice().forEach(run => slsStop(s, st, run))
  st.p = {}
  slsSave(s, st)
  p.tell(TR('salusa.reset').color('gray'))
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
  let test = C.literal('test').requires(op)
  for (let i = 1; i <= 15; i++) {
    let k = i
    test = test.then(C.literal(String(k)).executes(later((s, p) => slsTest(s, p, k))))
  }
  let choose = C.literal('choose')
  ;['pact', 'betray', 'leave', 'drink', 'give'].forEach(c => { choose = choose.then(C.literal(c).executes(later((s, p) => slsChooseAt(s, p, c)))) })
  e.register(C.literal('dune_salusa').executes(later(slsCard))
    .then(C.literal('go').executes(later(slsGo)))
    .then(C.literal('road')
      .then(C.literal('1').executes(later((s, p) => slsRoad(s, p, 1))))
      .then(C.literal('2').executes(later((s, p) => slsRoad(s, p, 2)))))
    .then(choose)
    .then(C.literal('carry').executes(later(slsCarry)))
    .then(C.literal('leave').executes(later(slsLeave)))
    .then(C.literal('on').requires(op).executes(later((s, p) => slsSwitch(s, p, true))))
    .then(C.literal('off').requires(op).executes(later((s, p) => slsSwitch(s, p, false))))
    .then(test)
    .then(C.literal('reset').requires(op).executes(later(slsReset))))
})
