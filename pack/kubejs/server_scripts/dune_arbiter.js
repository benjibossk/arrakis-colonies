// The arbiter of the change, in the game: the field, the people, the register, the ruling and what follows from it.
// Rules in dune_arbiter_engine.js. Saved in persistentData 'dune_arbiter' { runs, done, owed, roll, trash, num }.
// Blocks go in the air only, are noted, and are taken back; a block which is no longer ours is left alone.
// The people are relief villagers, taken away with the affair (or as soon as their chunk is loaded again).

const ARB_FAR = 80                  // blocks from the middle within which a ruling may be given and is paid
const ARB_AWAY = 7 * 86400000       // an affair nobody has come back to for a week is given up
const ARB_APART = 48                // blocks between two affairs
// keys: our blocks, by place
const arbGame = { keys: null }

function arbLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_arbiter')) || 'null') } catch (err) { console.error('[dune] the arbitrations could not be read: ' + err) }
  return Object.assign({ runs: [], done: {}, owed: {}, roll: [], trash: [], num: 0 }, st || {})
}
function arbSave(s, st) { s.persistentData.putString('dune_arbiter', JSON.stringify(st)) }
const arbId = p => String(p.uuid)
const arbKey = (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z
function arbKeys(s) {
  if (arbGame.keys) return arbGame.keys
  let st = arbLoad(s)
  arbGame.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { arbGame.keys[arbKey(m[0], m[1], m[2], m[3])] = run.num }))
  st.trash.forEach(m => { arbGame.keys[arbKey(m[0], m[1], m[2], m[3])] = -1 })
  return arbGame.keys
}
const arbRunOf = (st, p) => st.runs.find(run => run.m.indexOf(arbId(p)) >= 0) || null
const arbMembers = (s, run) => joueurs(s).filter(q => run.m.indexOf(arbId(q)) >= 0)
const arbNear = (run, q, far) => String(q.level.dimension) == run.dim && Math.hypot(q.x - run.x0 - ARB.wide / 2, q.z - run.z0 - ARB.deep / 2) <= far
const arbHere = (s, run, far) => arbMembers(s, run).filter(q => q.isAlive() && !q.isSpectator() && arbNear(run, q, far))
const arbSay = (s, run, text) => arbMembers(s, run).forEach(q => q.tell(text))
const arbNo = (p, why) => p.tell(TR('arb.no.' + why).color('red'))
const arbDrawOf = run => arbDraw(run.kind, run.n)
const arbButtons = (s, p, list) => dvTellraw(s, p, list.reduce((out, b, i) => out.concat(i ? ['  '] : []).concat([b]), []))

// a party (0, 1: the Houses of the affair, 2: brigands); T is TR in a message, TO inside a button
const arbParty = (T, d, i) => i < 2 ? T('arb.house.' + d.pair[i]) : T('arb.brigands')
function arbRuling(T, d, ruled) {
  if (d.kind == 'bounds') return T('arb.option.lane', String(ruled + 1))
  if (d.kind == 'water') return T('arb.option.debt', String(ruled))
  return T('arb.option.blame', arbParty(T, d, ruled))
}
function arbLine(d, line) {
  return TR.apply(null, [line[0]].concat(line.slice(1).map(a => typeof a == 'object' ? arbParty(TR, d, a.party) : String(a))))
}

// ---------- blocks and people ----------
// m: [dim, x, y, z, id, state]
function arbSet(s, m) { opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} ${m[4]}${m[5]} keep`) }
function arbPut(s, run, x, y, z, id, state) {
  if (CRS_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0) return false   // dune_crossing.js, dune_ops.js
  let m = [run.dim, x, y, z, id, state || '']
  arbSet(s, m)
  run.marks.push(m)
  arbKeys(s)[arbKey(run.dim, x, y, z)] = run.num
  return true
}
// taken back now if the chunk is there, else left to the next second. false: left
function arbTake(s, m) {
  if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return false
  delete arbKeys(s)[arbKey(m[0], m[1], m[2], m[3])]
  let id = opsBlockId(s, m[0], m[1], m[2], m[3])
  if (id == m[4] || m[4] == 'minecraft:water_cauldron' && id == 'minecraft:cauldron') opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
  return true
}
function arbSummon(s, run, a) {
  opsCmd(s, run.dim, `summon villager ${a.x + 0.5} ${a.y} ${a.z + 0.5} {NoAI:1b,Invulnerable:1b,Silent:1b,PersistenceRequired:1b,Offers:{Recipes:[]},CustomNameVisible:1b,CustomName:'{"translate":"dune.arb.npc.${a.role}","insertion":"dune:${a.look}"}',Tags:["arb_npc","arb${run.num}","arb_${a.role}"]}`)
}
// the people of affairs which are over, wherever they are loaded
function arbSweep(s, st) {
  let gone = []
  s.getLevel(OPS_ARRAKIS).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('arb_npc') == true && !st.runs.some(run => tags.contains('arb' + run.num) == true)) gone.push(en)
  })
  gone.forEach(en => en.discard())
}
// a clue must stay to be found: what a blast, a bucket or anything else has taken is put back
function arbRestore(s, run) {
  run.marks.forEach(m => {
    if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) return
    let id = opsBlockId(s, m[0], m[1], m[2], m[3])
    if (id == m[4]) return
    if (id == 'minecraft:cauldron') opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} minecraft:air`)
    if (id == 'minecraft:cauldron' || CRS_AIR.indexOf(id) >= 0) arbSet(s, m)
  })
  let there = []
  s.getLevel(run.dim).getEntities().forEach(en => {
    let tags = en.getTags()
    if (tags.contains('arb' + run.num) == true) run.npcs.forEach(a => { if (tags.contains('arb_' + a.role) == true) there.push(a.role) })
  })
  run.npcs.forEach(a => { if (there.indexOf(a.role) < 0 && opsLoaded(s, { dim: run.dim, x: a.x, z: a.z })) arbSummon(s, run, a) })
}
function arbStop(s, st, run) {
  arbKeys(s)
  st.runs = st.runs.filter(x => x !== run)
  run.marks.slice().reverse().forEach(m => { if (!arbTake(s, m)) { st.trash.push(m); arbGame.keys[arbKey(m[0], m[1], m[2], m[3])] = -1 } })
  run.marks = []
  arbSweep(s, st)
}

// ---------- the ground ----------
// Open sand under everything which will stand, level enough, nobody's ground, no other affair. { x0, z0, ys } or the reason
const ARB_SITES = (() => {
  let out = []
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) out.push([8 * i, 8 * j])
  return out.sort((a, c) => a[0] * a[0] + a[1] * a[1] - c[0] * c[0] - c[1] * c[1])
})()
function arbSite(s, st, p, layout) {
  let dim = String(p.level.dimension), px = Math.floor(p.x) - 10, pz = Math.floor(p.z) - 9, towns = null, why = 'sand'
  for (let n = 0; n < ARB_SITES.length; n++) {
    let x0 = px + ARB_SITES[n][0], z0 = pz + ARB_SITES[n][1], ys = [], low = 999, high = -999, ok = true
    for (let i = 0; i < layout.length && ok; i++) {
      let h = wormSand(p.level, x0 + layout[i].dx, z0 + layout[i].dz)   // dune_survival.js: a number on loaded open sand only
      ok = typeof h == 'number'
      if (ok) { ys.push(Number(h)); low = Math.min(low, Number(h)); high = Math.max(high, Number(h)) }
    }
    if (!ok) continue
    if (high - low > 2) { why = 'steep'; continue }
    if (st.runs.some(r => r.dim == dim && Math.hypot(r.x0 - x0, r.z0 - z0) < ARB_APART)) { why = 'taken'; continue }
    if (towns === null) towns = crsTowns(s, dim)
    let free = true
    for (let i = 0; i < 9 && free; i++) free = crsFree(s, dim, x0 + 10 * (i % 3), z0 + 9 * Math.floor(i / 3), towns)
    if (free) return { x0: x0, z0: z0, ys: ys }
    why = 'town'
  }
  return why
}
function arbDress(s, run, layout, ys) {
  let banners = { atreides: 'minecraft:green_banner', harkonnen: 'minecraft:red_banner', corrino: 'minecraft:yellow_banner' }
  let d = arbDrawOf(run), ok = true
  layout.forEach((a, i) => {
    let x = run.x0 + a.dx, z = run.z0 + a.dz
    if (a.role) { run.npcs.push({ role: a.role, look: a.look, x: x, y: ys[i], z: z }); return }
    let id = a.id == 'banner0' ? banners[d.pair[0]] : a.id == 'banner1' ? banners[d.pair[1]] : a.id
    if (!arbPut(s, run, x, ys[i], z, id, a.state)) ok = false
  })
  if (ok) run.npcs.forEach(a => arbSummon(s, run, a))
  return ok
}

// ---------- the desk ----------
function arbCounter(s, p) { dvTellraw(s, p, [dvButton('arb.button.open', 'gold', '/dune_arbiter')]) }
function arbCard(s, p, run) {
  let d = arbDrawOf(run), judge = run.judge == arbId(p)
  p.tell(TR('arb.case.' + run.kind).color('gold'))
  p.tell(TR('arb.brief.' + run.kind, arbParty(TR, d, 0), arbParty(TR, d, 1)).color('white'))
  p.tell(TR('arb.where', String(run.x0), String(run.z0), arbParty(TR, d, 0), arbParty(TR, d, 1)).color('gray'))
  p.tell(TR('arb.offer', arbParty(TR, d, arbBriber(d)), arbRuling(TR, d, arbOptions(d.kind, d.z)[d.ask]), String(ARB.bribe)).color('light_purple'))
  if (run.kind == 'kanly' && !run.asked) arbButtons(s, p, [0, 1, 2].map(i => dvButton('arb.button.truth', 'aqua', '/dune_arbiter truth ' + i, TO('arb.npc.w' + i))))
  if (judge) {
    p.tell(TR('arb.ask').color('gold'))
    arbOptions(d.kind, d.z).forEach((v, i) => dvTellraw(s, p, ['- ', Object.assign(arbRuling(TO, d, v), { color: 'green', clickEvent: { action: 'run_command', value: '/dune_arbiter verdict ' + i } })]))
  } else p.tell(TR('arb.helper').color('gray'))
  arbButtons(s, p, [dvButton('arb.button.drop', 'red', '/dune_arbiter drop')])
}
function arbList(s, p, st) {
  let done = st.done[arbId(p)] || {}
  p.tell(TR('arb.intro').color('gold'))
  ARB_KINDS.forEach(k => p.tell(TR(done[k] ? 'arb.listed.done' : 'arb.listed.open', TR('arb.case.' + k)).color('gray')))
  arbButtons(s, p, [dvButton('arb.button.go', 'green', '/dune_arbiter go'), dvButton('arb.button.roll', 'gray', '/dune_arbiter roll')])
}
function arbShow(s, p) {
  let st = arbLoad(s), run = arbRunOf(st, p)
  // cases judged before the quest existed
  if (st.done[arbId(p)] && typeof duneQuestMark == 'function') duneQuestMark(s, p, 'arbiter')
  if (run) arbCard(s, p, run)
  else arbList(s, p, st)
}
// kind, n: the draw asked for by an operator, or null
function arbGo(s, p, kind, n) {
  let st = arbLoad(s)
  if (arbRunOf(st, p)) { arbShow(s, p); return }
  let team = planTeam(p)
  let joined = st.runs.find(r => arbNear(r, p, 40) && r.m.some(id => team.indexOf(id) >= 0))
  if (joined && !kind) {
    joined.m.push(arbId(p))
    arbSave(s, st)
    arbSay(s, joined, TR('arb.joined', String(p.username)).color('aqua'))
    arbCard(s, p, joined)
    return
  }
  if (String(p.level.dimension) != OPS_ARRAKIS || !onSand(p) || immInBase(p)) { arbNo(p, 'sand'); return }
  let done = st.done[arbId(p)] || {}
  let k = kind || ARB_KINDS.find(x => !done[x]) || ARB_KINDS[Math.floor(Math.random() * ARB_KINDS.length)]
  let d = arbDraw(k, kind ? n % arbSeeds(k) : Math.floor(Math.random() * arbSeeds(k)))
  let layout = arbLayout(k, d.z), site = arbSite(s, st, p, layout)
  if (typeof site == 'string') { arbNo(p, site); return }
  let group = joueurs(s).filter(q => arbId(q) == arbId(p) || team.indexOf(arbId(q)) >= 0 && q.isAlive() && !q.isSpectator() &&
    String(q.level.dimension) == OPS_ARRAKIS && Math.hypot(q.x - p.x, q.z - p.z) < 40 && !arbRunOf(st, q))
  st.num++
  let run = { num: st.num, kind: k, n: d.n, dim: OPS_ARRAKIS, x0: site.x0, z0: site.z0, judge: arbId(p), m: group.map(arbId), marks: [], npcs: [], asked: 0, t: Date.now() }
  st.runs.push(run)
  if (!arbDress(s, run, layout, site.ys)) {
    arbStop(s, st, run)
    arbSave(s, st)
    arbNo(p, 'sand')
    return
  }
  arbSave(s, st)
  if (typeof arbBadge == 'function') arbBadge(p)   // dune_props3.js
  arbSay(s, run, TR('arb.named', String(p.username), arbParty(TR, d, 0), arbParty(TR, d, 1)).color('gold'))
  arbMembers(s, run).forEach(q => arbCard(s, q, run))
}
function arbDrop(s, p, sure) {
  let st = arbLoad(s), run = arbRunOf(st, p)
  if (!run) { arbNo(p, 'none'); return }
  if (!sure) {
    p.tell(TR('arb.confirm.drop').color('yellow'))
    arbButtons(s, p, [dvButton('arb.button.sure', 'red', '/dune_arbiter drop sure')])
    return
  }
  // one who only helps leaves alone; the arbiter closes the affair
  if (run.judge != arbId(p)) run.m = run.m.filter(id => id != arbId(p))
  else { arbSay(s, run, TR('arb.dropped').color('gray')); arbStop(s, st, run) }
  arbSave(s, st)
}
// the Truthsayer listens to one witness: once for an affair
function arbTruth(s, p, i) {
  let st = arbLoad(s), run = arbRunOf(st, p)
  if (!run || run.kind != 'kanly') { arbNo(p, 'none'); return }
  if (run.asked) { arbNo(p, 'asked'); return }
  let free = getFaction(p) == 'bene_gesserit'
  if (!free && dvCount(p, DV_MONEY.solari) < ARB.fee) { p.tell(TR('arb.no.fee', String(ARB.fee)).color('red')); return }
  run.asked = 1
  arbSave(s, st)
  if (!free) dvTake(p, DV_MONEY.solari, ARB.fee, 'arbiter')
  soundAt(p.level, p.x, p.y, p.z, 'minecraft:block.amethyst_block.chime', 'player', 1, 0.7)
  arbSay(s, run, TR(arbDrawOf(run).z.l == i ? 'arb.truth.false' : 'arb.truth.true', TR('arb.npc.w' + i)).color('light_purple'))
}

// ---------- the ruling ----------
function arbVerdict(s, p, i, sure) {
  let st = arbLoad(s), run = arbRunOf(st, p)
  if (!run) { arbNo(p, 'none'); return }
  if (run.judge != arbId(p)) { arbNo(p, 'judge'); return }
  if (!arbNear(run, p, ARB_FAR)) { arbNo(p, 'far'); return }
  let d = arbDrawOf(run), ruled = arbOptions(d.kind, d.z)[i]
  if (ruled === undefined) return
  if (!sure) {
    p.tell(TR('arb.confirm', arbRuling(TR, d, ruled)).color('yellow'))
    arbButtons(s, p, [dvButton('arb.button.sure', 'red', '/dune_arbiter verdict ' + i + ' sure'), dvButton('arb.button.card', 'gray', '/dune_arbiter')])
    return
  }
  let res = arbPayout(d, ruled), paid = []
  arbHere(s, run, ARB_FAR).forEach(q => {
    let id = arbId(q), done = st.done[id] || (st.done[id] = {})
    if (done[run.kind]) { q.tell(TR('arb.unpaid').color('gray')); return }
    done[run.kind] = 1
    let owed = st.owed[id] || (st.owed[id] = { solari: 0, reps: {} })
    owed.solari += res.solari - (res.bribed && id != run.judge ? ARB.bribe : 0)
    Object.keys(res.reps).forEach(h => { owed.reps[h] = (owed.reps[h] || 0) + res.reps[h] })
    paid.push(q)
  })
  if (typeof duneQuestMark == 'function') paid.forEach(q => duneQuestMark(s, q, 'arbiter')) // dune_quest_marks.js
  if (paid.length) {
    st.roll.push({ day: Math.floor(Number(s.overworld().time) / 24000) + 1, by: String(p.username), kind: run.kind, n: run.n, ruled: ruled })
    st.roll = st.roll.slice(-8)
    tellArrakis(s, TR('arb.ruled', String(p.username), arbParty(TR, d, 0), arbParty(TR, d, 1), arbRuling(TR, d, ruled)).color('gold'))
  }
  arbSay(s, run, TR(res.right ? 'arb.verdict.right' : 'arb.verdict.wrong', arbRuling(TR, d, arbAnswer(d.kind, d.z))).color(res.right ? 'green' : 'red'))
  if (res.right && typeof arbHonour == 'function') arbHonour(p)   // dune_props3.js
  if (res.bribed) p.tell(TR('arb.verdict.bribe', arbParty(TR, d, arbBriber(d))).color('light_purple'))
  arbStop(s, st, run)
  // saved as owed before anything is given: paid once, whatever happens next
  arbSave(s, st)
  arbSettle(s, st)
}
function arbSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let o = st.owed[arbId(q)]
    if (!o || !q.isAlive()) return
    delete st.owed[arbId(q)]
    pay.push([q, o])
  })
  if (!pay.length) return
  arbSave(s, st)
  pay.forEach(x => {
    routesPay(x[0], x[1].solari, 'arbiter')   // dune_plans.js
    x[0].tell(TR('arb.paid', String(x[1].solari)).color('green'))
    Object.keys(x[1].reps).forEach(h => addRep(x[0], x[1].reps[h], 'arbiter', h))
  })
}
function arbRoll(s, p) {
  let roll = arbLoad(s).roll
  p.tell(TR(roll.length ? 'arb.roll.title' : 'arb.roll.empty').color('gold'))
  roll.forEach(r => {
    let d = arbDraw(r.kind, r.n)
    p.tell(TR('arb.roll.line', String(r.day), String(r.by), arbParty(TR, d, 0), arbParty(TR, d, 1), arbRuling(TR, d, r.ruled)).color('gray'))
  })
}

// ---------- every second ----------
function arbSecond(s) {
  let st = arbLoad(s), changed = false
  if (st.trash.length) {
    let left = st.trash.length
    st.trash = st.trash.filter(m => !arbTake(s, m))
    changed = st.trash.length < left
  }
  st.runs.slice().forEach(run => {
    let here = arbHere(s, run, 32)
    here.forEach(q => {
      let x = q.x - run.x0, z = q.z - run.z0, lane = ARB.lanes.findIndex(k => Math.abs(x - k - 0.5) <= 2)
      if (run.kind == 'bounds' && lane >= 0 && z >= 0 && z <= ARB.deep) q.setStatusMessage(TR('arb.lane', String(lane + 1)))
    })
    if (here.length) {
      arbRestore(s, run)
      if (Date.now() - run.t > 60000) { run.t = Date.now(); changed = true }
    } else if (Date.now() - run.t > ARB_AWAY) { arbStop(s, st, run); changed = true }
  })
  if (changed) arbSave(s, st)
  if (Object.keys(st.owed).length) arbSettle(s, st)
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 11) arbSecond(e.server)
  if (now % 200 == 91) arbSweep(e.server, arbLoad(e.server))
})

// ---------- hands on the field and the people ----------
function arbTouch(e) {
  if (!e.server) return null
  let b = e.block, num = arbKeys(e.server)[arbKey(String(b.level.dimension), b.x, b.y, b.z)]
  return num === undefined ? null : num
}
BlockEvents.broken(e => { if (arbTouch(e) !== null) { opsHandsOff(e.player, 'arb.no.touch'); e.cancel() } })
// a blast has opened the place and a player builds there: it is theirs now
BlockEvents.placed(e => {
  if (arbTouch(e) === null) return
  let st = arbLoad(e.server), b = e.block, dim = String(b.level.dimension)
  const other = m => !(m[0] == dim && m[1] == b.x && m[2] == b.y && m[3] == b.z)
  st.runs.forEach(run => { run.marks = run.marks.filter(other) })
  st.trash = st.trash.filter(other)
  delete arbGame.keys[arbKey(dim, b.x, b.y, b.z)]
  arbSave(e.server, st)
})
// what a member of the affair sees when looking closely
function arbLook(s, p, run, b) {
  let id = String(b.id), d = arbDrawOf(run)
  if (id == 'minecraft:lectern') {
    p.tell(TR('arb.read').color('gold'))
    arbTexts(run.kind, d.z).lectern.forEach(line => p.tell(arbLine(d, line).color('white')))
    return
  }
  let seen = { 'minecraft:blackstone_wall': 'dark', 'minecraft:sandstone_wall': 'pale', 'minecraft:chiseled_sandstone': 'stone',
    'minecraft:dark_oak_fence': 'stake', 'minecraft:end_rod': 'lance', 'minecraft:lantern': 'lantern', 'minecraft:flower_pot': 'pot' }
  if (id == 'minecraft:water_cauldron') p.tell(TR(String(b.properties.level) == '3' ? 'arb.look.full' : 'arb.look.short').color('aqua'))
  else if (seen[id]) p.tell(TR('arb.look.' + seen[id]).color('aqua'))
  else if (id.indexOf('_banner') > 0) p.tell(TR('arb.look.banner', arbParty(TR, d, b.x - run.x0 < ARB.wide / 2 ? 0 : 1)).color('aqua'))
}
BlockEvents.rightClicked(e => {
  let num = arbTouch(e)
  if (num === null) return
  let p = e.player, run = p && arbRunOf(arbLoad(e.server), p)
  if (run && run.num == num && String(e.hand) == 'MAIN_HAND') arbLook(e.server, p, run, e.block)
  e.cancel()
})
ItemEvents.entityInteracted(e => {
  const p = e.player, s = e.server
  if (!p || !s || e.target.getTags().contains('arb_npc') != true) return
  if (String(e.hand) == 'MAIN_HAND') {
    let st = arbLoad(s), tags = e.target.getTags(), run = st.runs.find(r => tags.contains('arb' + r.num) == true)
    if (run && run.m.indexOf(arbId(p)) < 0) arbNo(p, 'yours')
    else if (run) {
      let d = arbDrawOf(run), texts = arbTexts(run.kind, d.z), npc = run.npcs.find(a => tags.contains('arb_' + a.role) == true)
      let yaw = Math.atan2(npc.x + 0.5 - p.x, p.z - npc.z - 0.5) * 180 / Math.PI   // towards the one who asks
      yawTo(e.target, yaw)   // dune_facing.js
      if (typeof e.target.setYHeadRot == 'function') e.target.setYHeadRot(yaw)
      if (typeof e.target.setBodyYaw == 'function') e.target.setBodyYaw(yaw)
      p.tell(TR('arb.npc.' + npc.role).color('gold'))
      texts[npc.role].forEach(line => p.tell(arbLine(d, line).color('white')))
    }
  }
  e.cancel()
})

// ---------- commands ----------
// for the operators: the draw and its truth
function arbReveal(s, p) {
  let run = arbRunOf(arbLoad(s), p)
  if (!run) { arbNo(p, 'none'); return }
  let d = arbDrawOf(run)
  p.tell(TR('arb.reveal', String(run.n), arbRuling(TR, d, arbAnswer(d.kind, d.z))).color('light_purple'))
}
ServerEvents.commandRegistry(e => {
  const { commands: C, arguments: A } = e
  const later = fn => c => {
    let p = c.source.player
    if (!p) return 0
    p.server.scheduleInTicks(1, () => fn(p.server, p))
    return 1
  }
  const op = x => x.hasPermission(2)
  let verdict = C.literal('verdict'), truth = C.literal('truth'), test = C.literal('test').requires(op)
  ;[0, 1, 2, 3, 4].forEach(i => {
    verdict = verdict.then(C.literal(String(i)).executes(later((s, p) => arbVerdict(s, p, i, false)))
      .then(C.literal('sure').executes(later((s, p) => arbVerdict(s, p, i, true)))))
  })
  ;[0, 1, 2].forEach(i => { truth = truth.then(C.literal(String(i)).executes(later((s, p) => arbTruth(s, p, i)))) })
  ARB_KINDS.forEach(k => {
    test = test.then(C.literal(k).then(C.argument('n', A.INTEGER.create(e)).executes(c => {
      let n = Number(A.INTEGER.getResult(c, 'n'))
      return later((s, p) => arbGo(s, p, k, Math.max(0, n)))(c)
    })))
  })
  e.register(C.literal('dune_arbiter').executes(later(arbShow))
    .then(C.literal('go').executes(later((s, p) => arbGo(s, p, null, 0))))
    .then(verdict).then(truth).then(test)
    .then(C.literal('drop').executes(later((s, p) => arbDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => arbDrop(s, p, true)))))
    .then(C.literal('roll').executes(later(arbRoll)))
    .then(C.literal('reveal').requires(op).executes(later(arbReveal)))
    // for the tests: every affair stops and all may be paid again
    .then(C.literal('reset').requires(op).executes(later((s, p) => {
      let st = arbLoad(s)
      st.runs.slice().forEach(run => arbStop(s, st, run))
      st.done = {}
      arbSave(s, st)
      p.tell(TR('arb.reset').color('gray'))
    }))))
})
