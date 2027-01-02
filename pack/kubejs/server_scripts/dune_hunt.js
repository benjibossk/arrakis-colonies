// Beasts to trap in the game: the card, the trail and its signs, the trap, the seven acts, the pay. Four on Salusa, one each on Giedi Prime, Kaitain and Arrakis.
// Rules in dune_hunt_engine.js. Saved in persistentData 'dune_hunt' { runs, done, owed, trash, history, num }.
// Blocks go in the air only, are noted, and are taken back once nobody stands near. A beast of a hunt is led by this file alone
// (its own goals are taken away) and never comes back with its chunk. With no hunt under way the second ends at once.

const HNT_SESSION = 'hnt' + Math.floor(Math.random() * 1e9)
const HNT_FAR = 150             // blocks from the heart of the ground beyond which a hunter has left for a while
const HNT_AWAY = 7 * 86400000   // a hunt nobody has come back to for a week is given up
const HNT_SLICE = 60            // blocks put or taken back in a second
const HNT_CLEAR = 130           // blocks between the ground and the heart of a colony
const HNT_REST = 20             // seconds before a beast shows itself again
const HNT_RAGE = 8              // seconds it strikes back
const HNT_CAGE = 6              // seconds it lies in the net before the porters take it
const HNT_AIR = ['minecraft:air', 'minecraft:cave_air']
// small plants give way to a trap or a sign, and are put back when it goes (one block high, no state to lose)
const HNT_PLANTS = ['short_grass', 'fern', 'dead_bush', 'dandelion', 'poppy', 'blue_orchid', 'allium', 'azure_bluet', 'red_tulip', 'orange_tulip', 'white_tulip', 'pink_tulip', 'oxeye_daisy', 'cornflower', 'lily_of_the_valley'].map(k => 'minecraft:' + k)
// the block of a sign tells what it speaks of, never what it says
const HNT_BLOCKS = { meat: 'minecraft:bone_block', width: 'minecraft:stripped_dark_oak_wood', height: 'minecraft:smooth_sandstone_slab', fear: 'minecraft:mud_brick_slab', nerve: 'minecraft:packed_mud',
  beat: 'minecraft:packed_mud', pace: 'minecraft:smooth_sandstone_slab', run: 'minecraft:packed_mud', hook: 'minecraft:stripped_dark_oak_wood',
  rag: 'minecraft:bone_block', nose: 'minecraft:packed_mud', calm: 'minecraft:mud_brick_slab', eye: 'minecraft:stripped_dark_oak_wood', reach: 'minecraft:smooth_sandstone_slab', drop: 'minecraft:packed_mud' }
const HNT_STONE = 'minecraft:cobbled_deepslate_wall'
// keys: the blocks of the hunts, by place. pos: where each stood a second ago. charge: the bulls that run now
const hntMem = { keys: null, last: 0, pos: {}, clicks: {}, knocks: {}, hits: {}, gored: {}, charge: {}, prints: {}, dead: {}, failed: {}, summoning: false }

function hntLoad(s) {
  let st = null
  try { st = JSON.parse(String(s.persistentData.getString('dune_hunt')) || 'null') } catch (err) { console.error('[dune] the hunts could not be read: ' + err) }
  return Object.assign({ runs: [], done: {}, owed: {}, trash: [], history: [], num: 0 }, st || {})
}
function hntSave(s, st) { s.persistentData.putString('dune_hunt', JSON.stringify(st)) }
const hntId = p => String(p.uuid)
const hntKey = (dim, x, y, z) => dim + ' ' + x + ' ' + y + ' ' + z
function hntKeys(st) {
  if (hntMem.keys) return hntMem.keys
  hntMem.keys = {}
  st.runs.forEach(run => run.marks.forEach(m => { hntMem.keys[hntKey(m[0], m[1], m[2], m[3])] = run.num }))
  st.trash.forEach(pile => pile.forEach(m => { hntMem.keys[hntKey(m[0], m[1], m[2], m[3])] = -1 }))
  return hntMem.keys
}
const hntRunOf = (st, p) => st.runs.find(run => run.m.indexOf(hntId(p)) >= 0) || null
const hntAll = (s, run) => joueurs(s).filter(q => run.m.indexOf(hntId(q)) >= 0)
const hntGap = (p, x, z) => Math.hypot(p.x - x, p.z - z)
const hntHere = (s, run) => hntAll(s, run).filter(q => q.isAlive() && !q.isSpectator() && String(q.level.dimension) == run.dim && hntGap(q, run.x, run.z) < HNT_FAR)
const hntSay = (s, run, text) => hntAll(s, run).forEach(q => q.tell(text))
const hntHard = s => opsFactor(difficultyName(s))   // dune_ops_engine.js
const hntName = id => TR('hnt.n.' + id)
const hntWindText = run => TR('op.dir.' + HNT_WINDS[run.wind])
const hntItem = what => ({ translate: (/(wool|torch|chain|bars|cauldron|cactus)$/.test(what) ? 'block.' : 'item.') + what.replace(':', '.') })

// ---------- the ground ----------
// nobody's ground: no claim, no colony near. Asks nothing of the chunks
function hntFree(s, dim, x, z, towns) {
  if (towns.some(c => Math.hypot(c[0] - x, c[1] - z) < HNT_CLEAR)) return false
  let claims = ImmClaims.api()   // dune_immersion.js
  return !claims.isManagerLoaded() || claims.getManager().getChunk(new ImmChunkPos(s.getLevel(dim), new FrontPos(x, 64, z))) == null
}
const hntRound = far => [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.round(hntWind(k)[0] * far), Math.round(hntWind(k)[1] * far)])
function hntSite(s, dim, px, pz) {
  let towns = [], rnd = hntRandom(Math.random() * 2e9)
  ImmColonies.getInstance().getColonies(s.getLevel(dim)).forEach(c => { towns.push([c.getCenter().getX(), c.getCenter().getZ()]) })
  let ways = hntShuffle(rnd, hntRound(90).concat(hntRound(120)))
  return ways.map(w => [Math.floor(px) + w[0], Math.floor(pz) + w[1]]).find(c =>
    hntFree(s, dim, c[0], c[1], towns) && hntRound(60).every(o => hntFree(s, dim, c[0] + o[0], c[1] + o[1], towns)) && hntRound(30).every(o => hntFree(s, dim, c[0] + o[0], c[1] + o[1], towns))) || null
}
const hntWet = id => /(water|lava)$/.test(id)
// how rough and how wet the ground around a place is; null when it is not all there yet
function hntRough(s, run, x, z) {
  let list = [[0, 0]].concat(hntRound(22)).concat(hntRound(10)), min = 9999, max = -9999, wet = 0
  if (list.some(o => !opsLoaded(s, { dim: run.dim, x: x + o[0], z: z + o[1] }))) return null
  list.forEach(o => {
    let y = opsHigh(s, run, x + o[0], z + o[1])
    min = Math.min(min, y)
    max = Math.max(max, y)
    if (hntWet(opsBlockId(s, run.dim, x + o[0], y - 1, z + o[1]))) wet++
  })
  return max - min + wet * 6
}
// read once, when the first hunter comes near: the heart goes where the ground is flattest, then the gaps and the trail are laid
function hntReady(s, run, here) {
  if (!here.some(q => hntGap(q, run.x, run.z) < 85)) return
  let best = null, low = 9999
  ;[[0, 0]].concat(hntRound(18)).forEach(o => {
    let n = hntRough(s, run, run.x + o[0], run.z + o[1])
    if (n !== null && n < low) { low = n; best = [run.x + o[0], run.z + o[1]] }
  })
  if (!best) return
  run.ready = true
  run.x = best[0]
  run.z = best[1]
  let gaps = run.id == 'tiger' ? hntGaps(run.seed) : [], trail = hntTrail(run.seed, run.signs.length, gaps)
  run.gaps = gaps.map(g => Object.assign({}, g, { x: run.x + g.x, z: run.z + g.z, stones: g.stones.map(a => [run.x + a[0], run.z + a[1]]) }))
  run.signs.forEach((sign, i) => { sign.x = run.x + trail[i][0]; sign.z = run.z + trail[i][1]; run.todo.push({ sign: i }) })
  run.gaps.forEach(g => g.stones.forEach(a => { run.todo.push({ x: a[0], z: a[1], high: g.tall }) }))
  hntSay(s, run, TR('hnt.found').color('gold'))
}

// ---------- blocks ----------
function hntPut(s, run, x, y, z, id, trap) {
  let was = opsBlockId(s, run.dim, x, y, z), plant = HNT_PLANTS.indexOf(was) >= 0
  if (!plant && HNT_AIR.indexOf(was) < 0) return false
  opsCmd(s, run.dim, `setblock ${x} ${y} ${z} ${id} ${plant ? 'replace' : 'keep'}`)
  let mark = [run.dim, x, y, z, id, trap ? 1 : 0]
  if (plant) mark.push(was)
  run.marks.push(mark)
  hntMem.keys[hntKey(run.dim, x, y, z)] = run.num
  return true
}
function hntBuild(s, run) {
  let left = HNT_SLICE, all = joueurs(s)
  run.todo = run.todo.filter(c => {
    let sign = c.sign === undefined ? null : run.signs[c.sign], x = sign ? sign.x : c.x, z = sign ? sign.z : c.z
    if (left <= 0 || !opsLoaded(s, { dim: run.dim, x: x, z: z })) return true
    // never where somebody stands
    if (all.some(q => String(q.level.dimension) == run.dim && hntGap(q, x + 0.5, z + 0.5) < 1.5)) return true
    let y = opsHigh(s, run, x, z)
    for (let i = 0; i < 2 && HNT_AIR.indexOf(opsBlockId(s, run.dim, x, y, z)) < 0; i++) y++
    if (sign) {
      left--
      if (hntPut(s, run, x, y, z, HNT_BLOCKS[sign.habit])) { sign.y = y; run.spots[x + ' ' + y + ' ' + z] = 'sign ' + c.sign }
      else if ((c.tries = (c.tries || 0) + 1) < 5) { sign.x++; return true }
      // no room for the block: what it tells is given
      else sign.by = '-'
      return false
    }
    for (let i = 0; i < c.high; i++) { left--; hntPut(s, run, x, y + i, z, HNT_STONE) }
    return false
  })
}
// the trap comes off by hand, at once; what cannot be reached waits with the rest
function hntUnset(s, st, run) {
  let mine = run.marks.filter(m => m[5]).reverse(), rest = []
  run.marks = run.marks.filter(m => !m[5])
  mine.forEach(m => {
    let key = hntKey(m[0], m[1], m[2], m[3])
    delete run.spots[m[1] + ' ' + m[2] + ' ' + m[3]]
    if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] })) { rest.push(m); hntMem.keys[key] = -1; return }
    delete hntMem.keys[key]
    if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} ${m[6] || 'minecraft:air'}`)
  })
  if (rest.length) st.trash.push(rest)
  run.trap = null
}
function hntPile(st, run) {
  hntKeys(st)
  if (run.marks.length) st.trash.push(run.marks.slice().reverse())
  run.marks.forEach(m => { hntMem.keys[hntKey(m[0], m[1], m[2], m[3])] = -1 })
  run.marks = []
}
// true when something was taken off the list
function hntClean(s, st) {
  let left = HNT_SLICE, all = joueurs(s)
  st.trash.forEach(pile => {
    // a block somebody stands near does not hold back the rest, but nothing under it goes first: a pile is a list of columns, top first
    let kept = []
    while (pile.length && left > 0) {
      let m = pile.shift()
      if (!opsLoaded(s, { dim: m[0], x: m[1], z: m[3] }) || all.some(q => String(q.level.dimension) == m[0] && hntGap(q, m[1], m[3]) < 12)) { kept.push(m); if (kept.length > 400) break; continue }
      left--
      delete hntMem.keys[hntKey(m[0], m[1], m[2], m[3])]
      if (opsBlockId(s, m[0], m[1], m[2], m[3]) == m[4]) opsCmd(s, m[0], `setblock ${m[1]} ${m[2]} ${m[3]} ${m[6] || 'minecraft:air'}`)
    }
    kept.reverse().forEach(m => pile.unshift(m))
  })
  st.trash = st.trash.filter(pile => pile.length > 0)
  return left < HNT_SLICE
}

// ---------- the beast ----------
const HNT_TYPES = ['laza_tiger', 'd_wolf', 'scorpion', 'caladan_bull', 'war_hound', 'imperial_lion', 'sandtrout']
// it comes by our own summons only: one that comes back with its ground was left behind
HNT_TYPES.forEach(type => {
  EntityEvents.spawned('dune_creatures:' + type, e => { if (!hntMem.summoning && e.entity.getTags().contains('hnt') == true) e.cancel() })
  EntityEvents.death('dune_creatures:' + type, e => {
    let tags = e.entity.getTags()
    if (tags.contains('hnt') != true) return
    tags.forEach(t => {
      let num = /^hntr(\d+)$/.exec(String(t))
      if (num) hntMem.dead[num[1]] = 1
    })
  })
})
const hntBeasts = (s, run) => opsSoldiers(s, run.dim, 'hntr' + run.num)
function hntSweep(s, run) {
  hntBeasts(s, run).forEach(en => en.discard())
  ;['charge', 'gored', 'knocks', 'hits'].forEach(k => { delete hntMem[k][run.num] })
}
function hntSummon(s, run, at) {
  let b = HNT_BEASTS[run.id], row = opsRow(run.n), hard = hntHard(s), n = opsRoom(s, run.dim, hntCount(run.id, row, hard)), hp = hntHealth(run.id, row, hard), done = 0
  for (let i = 0; i < n; i++) {
    let x = Math.floor(at[0] + (n > 1 ? Math.cos(i * 6.28 / n) * (b.apart || 2) : 0)), z = Math.floor(at[1] + (n > 1 ? Math.sin(i * 6.28 / n) * (b.apart || 2) : 0))
    if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) continue
    hntMem.summoning = true
    try {
      opsCmd(s, run.dim, `summon dune_creatures:${b.type} ${x + 0.5} ${opsHigh(s, run, x, z)} ${z + 0.5} {Tags:["hnt","${HNT_SESSION}","hntr${run.num}"],Health:${hp}f,PersistenceRequired:1b,DeathLootTable:"minecraft:empty",` +
        `attributes:[{id:"minecraft:generic.max_health",base:${hp}d},{id:"minecraft:generic.scale",base:${b.size}d}${b.speed ? `,{id:"minecraft:generic.movement_speed",base:${b.speed}d}` : ''}]}`)
    } finally { hntMem.summoning = false }
    done++
  }
  // a beast must not shove a hunter who holds still: the shove would count as a step
  opsCmd(s, run.dim, 'team add dune_hunt')
  opsCmd(s, run.dim, 'team modify dune_hunt collisionRule never')
  opsCmd(s, run.dim, `team join dune_hunt @e[tag=hntr${run.num}]`)
  // led by us alone: it neither strolls nor hunts of itself
  hntBeasts(s, run).forEach(en => {
    try {
      en.goalSelector.removeAllGoals(g => true)
      en.targetSelector.removeAllGoals(g => true)
      en.setTarget(null)
    } catch (err) { console.warn('[dune] hunt, goals: ' + err) }
  })
  return done
}
function hntLead(s, run, list, to, speed) {
  let x = Math.floor(to[0]), z = Math.floor(to[1])
  if (!opsLoaded(s, { dim: run.dim, x: x, z: z })) return
  let y = opsHigh(s, run, x, z)
  list.forEach(en => en.getNavigation().moveTo(to[0], y, to[1], speed))
}
const hntHeart = list => list.length ? [list.reduce((n, en) => n + en.x, 0) / list.length, list.reduce((n, en) => n + en.z, 0) / list.length] : null
function hntHit(s, run, en, q) {
  opsCmd(s, run.dim, `damage ${q.uuid} ${Math.round(HNT_BEASTS[run.id].hit * hntHard(s))} minecraft:mob_attack by ${en.uuid}`)
}
function hntNoise(run, q, id, pitch) { soundAt(q.level, q.x, q.y, q.z, id, 'hostile', 1, pitch) }   // main.js

// ---------- the second of a hunt ----------
function hntFacts(s, run, here, list, dt) {
  let players = here.map(q => {
    let k = hntId(q), old = hntMem.pos[k], moved = old && dt > 0 ? Math.hypot(q.x - old[0], q.z - old[1]) / dt : 0
    hntMem.pos[k] = [q.x, q.z]
    return { id: k, x: q.x, z: q.z, low: q.isCrouching() == true, moved: moved, close: list.reduce((n, en) => Math.min(n, hntGap(q, en.x, en.z)), 999) }
  })
  let f = { dt: dt, slack: 1 / hntHard(s), players: players, beast: hntHeart(list) }
  if (run.id == 'scorpion') {
    let k = hntMem.knocks[run.num] || [], now = s.getTickCount()
    if (run.act.stage != 'wait') { f.hit = !!hntMem.hits[run.num]; delete hntMem.hits[run.num]; delete hntMem.knocks[run.num] }
    else if (k.length && now - k[k.length - 1] > 50) { f.beat = hntBeat(k); delete hntMem.knocks[run.num] }
  }
  if (run.id == 'trout') f.list = list.map(en => ({ id: String(en.uuid), x: en.x, z: en.z }))
  if (run.id == 'bull') { f.gored = hntMem.gored[run.num]; delete hntMem.gored[run.num] }
  return f
}
// a player struck it: there is no winning that way. A soldier who happens to stand by does not spoil the hunt
const hntHurt = list => list.some(en => { const m = en.getLastHurtByMob(); return m != null && m.isPlayer() == true })
function hntActSecond(s, st, run, here, dt) {
  if (run.rest > 0) { run.rest -= dt; return }
  if (!run.act) run.act = HNT_ACTS[HNT_BEASTS[run.id].act].make(run.seed + run.misses * 31 + run.log.length)
  let list = run.out ? hntBeasts(s, run) : [], f = hntFacts(s, run, here, list, dt)
  if (list.length && hntHurt(list)) { hntMiss(s, st, run, here, list, { miss: 'hurt' }); return }
  let out = HNT_ACTS[HNT_BEASTS[run.id].act].tick(run, run.act, f)
  if (!out) return
  if (out.miss) { hntMiss(s, st, run, here, list, out); return }
  if (out.caught) { hntCatch(s, st, run, here, list); return }
  if (out.lost) { hntCalm(s, run, 'hnt.lost_it'); return }
  if (out.come) {
    run.out = true
    if (!hntSummon(s, run, out.come)) { hntCalm(s, run, 'hnt.lost_it'); return }
    hntSay(s, run, TR('hnt.come').color('yellow'))
    return
  }
  if (out.go) {
    hntLead(s, run, list, out.go, out.pace || (out.fast ? 1.7 : 1.1))
    if (run.id == 'bull' && list.length) hntMem.charge[run.num] = { en: list[0], m: run.m, dim: run.dim }
  }
  if (out.stay || out.stopped) list.forEach(en => en.getNavigation().stop())
  if (out.stopped) { delete hntMem.charge[run.num]; hntSay(s, run, TR('hnt.stopped').color('gray')) }
  // a drinking head is low, a watching one high
  if (out.face) list.forEach(en => en.getLookControl().setLookAt(out.face[0], en.y + (run.id != 'lion' ? 1 : out.up ? 2.5 : 0), out.face[1]))
  if (out.say) hntSay(s, run, TR('hnt.' + out.say).color('yellow'))
  if (out.head) {
    list.forEach(en => en.getNavigation().stop())
    here.forEach(q => { hntNoise(run, q, out.head == 'down' ? 'minecraft:entity.generic.drink' : 'minecraft:block.note_block.hat', out.head == 'down' ? 0.6 : 0.5) })
  }
  if (out.take) {
    list.forEach(en => { if (String(en.uuid) == out.take) en.discard() })
    here.forEach(q => hntNoise(run, q, 'minecraft:item.bottle.fill', 0.7))
    hntSay(s, run, TR('hnt.take', String(out.left)).color('green'))
  }
  if (out.each) out.each.forEach(step => list.forEach(en => {
    if (String(en.uuid) != step.id) return
    if (step.to) hntLead(s, run, [en], step.to, out.pace)
    else en.getNavigation().stop()
  }))
  if (out.paw) here.forEach(q => { hntNoise(run, q, 'minecraft:entity.ravager.roar', 0.8); q.tell(hntId(q) == out.paw ? TR('hnt.paw_you').color('red') : TR('hnt.paw', String(here.find(x => hntId(x) == out.paw).username)).color('yellow')) })
  if (out.eats || out.under) here.forEach(q => { hntNoise(run, q, out.eats ? 'minecraft:entity.generic.eat' : 'minecraft:block.gravel.break', 0.6); q.tell(TR(out.eats ? 'hnt.eats' : 'hnt.under').color('yellow')) })
}
// the ground or an absence undid the act: the trap stays, nothing is counted
function hntCalm(s, run, key) {
  hntSweep(s, run)
  run.out = false
  run.act = null
  run.rest = HNT_REST / 2
  if (key) hntSay(s, run, TR(key).color('gray'))
}
const HNT_ANGRY = ['seen', 'smelt', 'close', 'felt', 'early', 'gored', 'hurt', 'caught_you', 'moved', 'loud', 'eye']
function hntMiss(s, st, run, here, list, out) {
  let who = out.who ? here.find(q => hntId(q) == out.who) : null
  run.misses++
  run.log.push({ step: 'miss', why: out.miss, sec: Math.round(run.sec - run.from) })
  // the reason is what happened, not what the beast wanted
  hntSay(s, run, TR('hnt.miss.' + out.miss).color('red'))
  if (who) hntSay(s, run, TR('hnt.miss_who', String(who.username)).color('gray'))
  run.act = null
  delete hntMem.charge[run.num]
  delete hntMem.knocks[run.num]
  run.rage = list.length ? { t: 0, angry: HNT_ANGRY.indexOf(out.miss) >= 0 } : null
  if (HNT_BEASTS[run.id].each || out.miss == 'fear') hntUnset(s, st, run)
  if (run.misses >= HNT.tries) return
  // it has walked again under another wind
  let rnd = hntRandom(run.seed + 7919 * run.misses), last = run.signs[run.signs.length - 1], a = Math.atan2(last.z - run.z, last.x - run.x) + 0.6
  run.wind = hntTurn(run.wind, rnd)
  run.signs.push(Object.assign(hntMore(run.id, run.nature, rnd), { x: Math.round(run.x + Math.cos(a) * 40), z: Math.round(run.z + Math.sin(a) * 40) }))
  run.todo.push({ sign: run.signs.length - 1 })
  run.rest = HNT_REST
  delete hntMem.prints[run.num]
  hntSay(s, run, TR('hnt.again', String(HNT.tries - run.misses), hntWindText(run)).color('yellow'))
}
// it strikes back, or it goes; then it is gone
function hntRageSecond(s, run, here, dt) {
  let list = hntBeasts(s, run), rage = run.rage
  rage.t += dt
  if (!list.length || rage.t > HNT_RAGE) { hntSweep(s, run); run.rage = null; run.out = false; return }
  let turn = Math.floor(rage.t) % 2 == 1
  list.forEach(en => {
    let near = here.slice().sort((a, b) => hntGap(a, en.x, en.z) - hntGap(b, en.x, en.z))[0]
    if (!near) return
    if (!rage.angry) { hntLead(s, run, [en], [en.x + (en.x - near.x), en.z + (en.z - near.z)], 1.6); return }
    hntLead(s, run, [en], [near.x, near.z], 1.5)
    if (turn && hntGap(near, en.x, en.z) < 3 && Math.abs(near.y - en.y) < 3) hntHit(s, run, en, near)
  })
}
// from here on nothing can take the beast back: the net is noted before it is seen
function hntCatch(s, st, run, here, list) {
  delete hntMem.charge[run.num]
  run.caught = 0.01
  run.act = null
  here.forEach(q => { run.at[hntId(q)] = run.sec; hntNoise(run, q, 'minecraft:item.crossbow.shoot', 0.6) })
  list.forEach(en => {
    en.getNavigation().stop()
    en.setNoAi(true)
    hntPut(s, run, Math.floor(en.x), Math.floor(en.y), Math.floor(en.z), 'minecraft:cobweb')
  })
  hntSay(s, run, TR('hnt.caught').color('gold'))
}
// true when the save must be written
function hntRunSecond(s, st, run, dt) {
  let here = hntHere(s, run)
  if (run.caught) {
    run.caught += dt
    if (run.caught > HNT_CAGE || !here.length || run.session != HNT_SESSION) hntFinish(s, st, run)
    return true
  }
  if (!here.length) {
    let first = !run.gone
    run.gone = true
    if (first && (run.act || run.rage || run.out)) { hntCalm(s, run, null); run.rage = null }
    if (!run.seen) { run.seen = Date.now(); return true }
    if (Date.now() - run.seen < HNT_AWAY) return first
    hntStop(s, st, run, 'hnt.lost')
    return true
  }
  run.seen = Date.now()
  if (run.gone || run.session != HNT_SESSION) {
    run.gone = false
    run.session = HNT_SESSION
    if (run.act || run.rage || run.out) { hntCalm(s, run, null); run.rage = null }
  }
  if (hntMem.dead[run.num]) { delete hntMem.dead[run.num]; hntStop(s, st, run, 'hnt.dead'); return true }
  run.sec += dt
  here.forEach(q => { run.at[hntId(q)] = (run.at[hntId(q)] || 0) + dt; run.players[String(q.username)] = (run.players[String(q.username)] || 0) + dt })
  if (!run.ready) hntReady(s, run, here)
  if (run.todo.length) hntBuild(s, run)
  if (run.rage) hntRageSecond(s, run, here, dt)
  else if (run.misses >= HNT.tries) { hntStop(s, st, run, 'hnt.lost'); return true }
  else if (run.trap) hntActSecond(s, st, run, here, dt)
  if (run.ready && !run.caught) hntShowGround(s, run, here)
  return true
}
// the prints between the signs and the way of the wind, seen from near only
function hntShowGround(s, run, here) {
  let all = hntMem.prints[run.num]
  if (!all) {
    all = []
    for (let i = 1; i < run.signs.length; i++) all = all.concat(hntPrints([run.signs[i - 1].x, run.signs[i - 1].z], [run.signs[i].x, run.signs[i].z]))
    hntMem.prints[run.num] = all
  }
  let left = 14, w = hntWind(run.wind), shown = {}
  here.slice(0, 8).forEach(q => {
    q.setStatusMessage((run.trap ? TR('hnt.hud.' + hntStage(run), hntWindText(run)) : TR('hnt.hud.track', String(run.signs.filter(x => x.by).length), String(run.signs.length), hntWindText(run))).color('gray'))
    opsCmd(s, run.dim, `particle minecraft:white_smoke ${(q.x - w[0] * 2).toFixed(2)} ${(q.y + 1.6).toFixed(2)} ${(q.z - w[1] * 2).toFixed(2)} ${w[0].toFixed(2)} 0 ${w[1].toFixed(2)} 0.25 0`)
    if (run.act && run.act.stage != 'wait') return
    all.forEach((a, i) => {
      if (left <= 0 || shown[i] || hntGap(q, a[0], a[1]) > 9) return
      shown[i] = true
      left--
      let x = Math.floor(a[0]), z = Math.floor(a[1])
      opsCmd(s, run.dim, `particle minecraft:dust{color:[0.6,0.16,0.08],scale:1.9} ${a[0].toFixed(2)} ${opsHigh(s, run, x, z) + 0.1} ${a[1].toFixed(2)} 0.06 0 0.06 0 3`)
    })
  })
}
// what the hunters are doing, in one word: rest, or what the act asks now
const hntStage = run => run.rage ? 'rage' : run.rest > 0 || !run.act ? 'rest' : run.act.stage == 'wait' ? 'wait' : run.id == 'lion' && run.act.stage != 'drink' ? 'lion_up' : run.id

// ---------- the end ----------
const hntHistory = (st, run, won) => { st.history = [{ id: run.id, n: run.n, won: won, sec: Math.round(run.sec), players: run.players, log: run.log }].concat(st.history).slice(0, 10) }
function hntOver(s, st, run, won) {
  hntKeys(st)
  hntHistory(st, run, won)
  hntSweep(s, run)
  hntPile(st, run)
  ;['prints', 'dead', 'failed'].forEach(k => { delete hntMem[k][run.num] })
  st.runs = st.runs.filter(x => x !== run)
}
function hntStop(s, st, run, key) {
  hntOver(s, st, run, false)
  if (key) hntSay(s, run, TR(key, hntName(run.id)).color('red'))
}
function hntFinish(s, st, run) {
  hntOver(s, st, run, true)
  console.info('[mission] hunt/' + run.id + ' players=' + JSON.stringify(run.players) + ' seconds=' + Math.round(run.sec) + ' misses=' + run.misses + ' plan=' + hntMinutes(run.id))
  let pay = hntPay(run.id, run.misses), due = run.m.filter(id => !(st.done[id] || {})[run.id] && (run.at[id] || 0) >= run.sec / 3)
  // noted as owed, saved, and only then given: a stop in between pays once
  due.forEach(id => {
    st.done[id] = st.done[id] || {}
    st.done[id][run.id] = 1
    st.owed[id] = (st.owed[id] || 0) + pay
  })
  hntAll(s, run).forEach(q => {
    q.tell(TR('hnt.done', hntName(run.id)).color('gold'))
    if (due.indexOf(hntId(q)) < 0) q.tell(TR('hnt.done_none').color('gray'))
  })
  hntSettle(s, st)
}
function hntSettle(s, st) {
  let pay = []
  joueurs(s).forEach(q => {
    let n = st.owed[hntId(q)]
    if (!n || !q.isAlive()) return
    delete st.owed[hntId(q)]
    pay.push([q, n])
  })
  if (!pay.length) return
  hntSave(s, st)
  pay.forEach(x => {
    routesPay(x[0], x[1], 'hunt')   // dune_plans.js
    x[0].tell(TR('hnt.paid', String(x[1])).color('gold'))
  })
}
function hntSecond(s) {
  let st = hntLoad(s), now = Date.now(), dt = hntMem.last ? Math.min(5, (now - hntMem.last) / 1000) : 0
  // beasts of before a reload of the scripts: nobody leads them any more
  if (!hntMem.last) {
    let dims = [HNT_SALUSA, 'dune:giedi_prime', 'dune:kaitain', 'dune:arrakis']
    st.runs.forEach(run => { if (dims.indexOf(run.dim) < 0) dims.push(run.dim) })
    dims.forEach(dim => { if (s.getLevel(dim)) opsSoldiers(s, dim, 'hnt').forEach(en => { if (en.getTags().contains(HNT_SESSION) != true) en.discard() }) })
  }
  hntMem.last = now
  hntKeys(st)
  if (!st.runs.length && !st.trash.length) return
  // an error in one hunt stops neither the others nor the save of the blocks it has put
  let live = st.runs.slice().filter(run => {
    try { return hntRunSecond(s, st, run, dt) } catch (err) {
      if (!hntMem.failed[run.num]) console.error('[dune] hunt ' + run.id + ' ' + run.num + ': ' + err)
      hntMem.failed[run.num] = 1
      return true
    }
  }).length
  if (hntClean(s, st) || live) hntSave(s, st)
}
// a bull at full run crosses a hunter between two seconds
function hntHorns(s) {
  Object.keys(hntMem.charge).forEach(num => {
    let c = hntMem.charge[num]
    if (hntMem.gored[num] || !c.en.isAlive()) return
    let hit = joueurs(s).find(q => c.m.indexOf(hntId(q)) >= 0 && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == c.dim && hntGap(q, c.en.x, c.en.z) < 2 && Math.abs(q.y - c.en.y) < 3)
    if (!hit) return
    hntMem.gored[num] = hntId(hit)
    hntHit(s, { id: 'bull', dim: c.dim }, c.en, hit)
  })
}
ServerEvents.tick(e => {
  const now = e.server.getTickCount()
  if (now % 20 == 3) hntSecond(e.server)
  if (now % 4 == 1) hntHorns(e.server)
  if (now % 400 == 203) {
    let st = hntLoad(e.server)
    if (Object.keys(st.owed).length) hntSettle(e.server, st)
  }
})

// ---------- hands on the blocks ----------
function hntTouch(e) {
  if (!e.server) return null
  let b = e.block, num = hntKeys(hntMem.keys ? null : hntLoad(e.server))[hntKey(String(b.level.dimension), b.x, b.y, b.z)]
  return num === undefined ? null : num
}
BlockEvents.broken(e => { if (hntTouch(e) !== null) { opsHandsOff(e.player, 'hnt.no.touch'); e.cancel() } })
// a blast has opened the place and a player builds there: it is theirs now
BlockEvents.placed(e => {
  if (hntTouch(e) === null) return
  let st = hntLoad(e.server), b = e.block, dim = String(b.level.dimension)
  const other = m => !(m[0] == dim && m[1] == b.x && m[2] == b.y && m[3] == b.z)
  st.runs.forEach(run => { run.marks = run.marks.filter(other) })
  st.trash = st.trash.map(pile => pile.filter(other))
  delete hntMem.keys[hntKey(dim, b.x, b.y, b.z)]
  hntSave(e.server, st)
})
BlockEvents.rightClicked(e => {
  let num = hntTouch(e)
  if (num === null) return
  if (num > 0 && e.player) hntClick(e.server, e.player, num, e.block)
  e.cancel()
})
// a post is struck with either button. Only the press counts: the game tells of the release too
NativeEvents.onEvent('net.neoforged.neoforge.event.entity.player.PlayerInteractEvent$LeftClickBlock', e => {
  if (String(e.getAction()) != 'START') return
  let p = e.getEntity(), s = p.server, at = e.getPos()
  if (!s) return
  let x = at.getX(), y = at.getY(), z = at.getZ()
  let num = hntKeys(hntMem.keys ? null : hntLoad(s))[hntKey(String(p.level.dimension), x, y, z)]
  if (!(num > 0)) return
  let run = hntLoad(s).runs.find(r => r.num == num)
  if (!run || String(run.spots[x + ' ' + y + ' ' + z] || '').split(' ')[0] != 'post') return
  hntClick(s, p, num, { x: x, y: y, z: z })
  e.setCanceled(true)
})
function hntClick(s, p, num, b) {
  // both hands tell of the same click
  let now = s.getTickCount(), k = hntId(p)
  if (hntMem.clicks[k] > now - 3) return
  hntMem.clicks[k] = now
  let st = hntLoad(s), run = st.runs.find(x => x.num == num)
  if (!run || run.m.indexOf(k) < 0) return
  let role = String(run.spots[b.x + ' ' + b.y + ' ' + b.z] || '').split(' ')
  if (role[0] == 'sign') {
    let sign = run.signs[Number(role[1])], first = !sign.by
    if (first) { sign.by = String(p.username); hntSave(s, st) }
    if (first) hntSay(s, run, TR('hnt.read', String(p.username)).color('gray'))
    ;(first ? hntAll(s, run) : [p]).forEach(q => hntTell(q, run, sign))
    if (first) hntNext(s, run)
  } else if (role[0] == 'post' && !run.rage && !run.caught && !(run.rest > 0)) {
    soundAt(p.level, b.x, b.y, b.z, 'minecraft:block.wood.hit', 'blocks', 1, 0.6)
    if (run.act && run.act.stage != 'wait') hntMem.hits[num] = 1
    else (hntMem.knocks[num] = hntMem.knocks[num] || []).push(now)
  }
}

// ---------- the card and the desk ----------
const hntTold = (run, sign) => sign.form ? TR(hntSignKey(run.id, sign)) : TR(hntSignKey(run.id, sign), String(sign.value))
function hntTell(p, run, sign) {
  p.tell(Text.of('- ').color('gray').append(hntTold(run, sign).color('aqua')).append(Text.of(' ')).append(TR('hnt.a.' + (sign.fresh ? 'fresh' : 'old') + '.' + sign.age).color('white')))
}
// the prints lead from the last sign read to the next
function hntNext(s, run) {
  let next = run.signs.find(x => !x.by), at = next ? { dim: run.dim, x: next.x, z: next.z } : null
  if (at) hntAll(s, run).forEach(q => q.tell(TR('hnt.next', opsWhere(q, at, 'crs.where')).color('gray')))
  else hntSay(s, run, TR('hnt.all_read').color('yellow'))
}
function hntCard(s, p, run) {
  p.tell(TR('hnt.card', hntName(run.id), String(run.misses), String(HNT.tries)).color('gold'))
  if (!run.ready) { p.tell(TR('hnt.go_there', opsWhere(p, { dim: run.dim, x: run.x, z: run.z }, 'crs.where')).color('white')); hntDropButton(s, p); return }
  p.tell(TR('hnt.how.' + run.id).color('white'))
  p.tell(TR('hnt.wind', hntWindText(run)).color('white'))
  let read = run.signs.filter(x => x.by), next = run.signs.find(x => !x.by)
  read.forEach(sign => hntTell(p, run, sign))
  if (next) p.tell(TR('hnt.next', opsWhere(p, { dim: run.dim, x: next.x, z: next.z }, 'crs.where')).color('gray'))
  p.tell(TR('hnt.heart', opsWhere(p, { dim: run.dim, x: run.x, z: run.z }, 'crs.where')).color('gray'))
  let parts = [TO('hnt.set'), ' '], set = HNT_BEASTS[run.id].set
  Object.keys(set).forEach(what => { parts.push(dvButton('hnt.set.' + what, 'green', '/dune_hunt set ' + what), ' (', hntItem(set[what][0]), ' x' + (run.parts[what] ? 0 : set[what][1]) + ') ') })
  dvTellraw(s, p, parts)
  hntDropButton(s, p)
}
function hntDropButton(s, p) { dvTellraw(s, p, [dvButton('hnt.button.drop', 'red', '/dune_hunt drop')]) }
function hntList(s, p, st) {
  let done = st.done[hntId(p)] || {}, all = Object.keys(HNT_BEASTS)
  p.tell(TR('hnt.title', String(all.filter(id => done[id]).length), String(all.length)).color('gold'))
  p.tell(TR('hnt.intro').color('gray'))
  all.forEach(id => dvTellraw(s, p, [dvButton('hnt.n.' + id, done[id] ? 'gray' : 'aqua', '/dune_hunt read ' + id)]))
}
function hntShow(s, p) {
  let st = hntLoad(s), run = hntRunOf(st, p)
  if (run) hntCard(s, p, run)
  else hntList(s, p, st)
}
// the counter of the CHOAM factor (dune_choam.js)
function hntCounter(s, p) { dvTellraw(s, p, [dvButton('hnt.button.list', 'gold', '/dune_hunt')]) }
function hntRead(s, p, id) {
  let st = hntLoad(s), set = HNT_BEASTS[id].set, parts = [TO('hnt.bring'), ' ']
  if (hntRunOf(st, p)) { hntShow(s, p); return }
  p.tell(hntName(id).color('gold'))
  p.tell(TR('hnt.how.' + id).color('gray'))
  Object.keys(set).forEach((what, i) => { if (i) parts.push(', '); parts.push(hntItem(set[what][0]), ' x' + set[what][1]) })
  dvTellraw(s, p, parts)
  if ((st.done[hntId(p)] || {})[id]) p.tell(TR('hnt.no_pay').color('gray'))
  else p.tell(TR('hnt.pay', String(hntPay(id, 0)), String(Math.round(HNT.loss * 100)), String(HNT.tries)).color('yellow'))
  dvTellraw(s, p, [dvButton('hnt.button.go', 'green', '/dune_hunt go ' + id), ' ', dvButton('hnt.button.list', 'gray', '/dune_hunt')])
}
// who hunts with this player: the team, standing near, not on another hunt
function hntGroup(s, p, st) {
  let ids = planTeam(p), dim = String(p.level.dimension)
  return joueurs(s).filter(q => hntId(q) == hntId(p) || (ids.indexOf(hntId(q)) >= 0 && q.isAlive() && !q.isSpectator() && String(q.level.dimension) == dim && hntGap(q, p.x, p.z) < 24 && !hntRunOf(st, q)))
}
// forced: for the tests, in any world
function hntGo(s, p, id, forced) {
  let st = hntLoad(s), dim = String(p.level.dimension)
  if (hntRunOf(st, p)) { hntShow(s, p); return }
  if ((dim != hntWorld(id) && !forced) || !p.level.canSeeSky(p.block.pos)) { p.tell(TR('hnt.no.world', TR(HNT_WORLDS[hntWorld(id)])).color('red')); return }
  let at = hntSite(s, dim, p.x, p.z)
  if (!at) { p.tell(TR('hnt.no.place').color('red')); return }
  let seed = Math.floor(Math.random() * 2e9), draw = hntDraw(id, seed), group = hntGroup(s, p, st)
  hntKeys(st)
  let run = { num: ++st.num, id: id, seed: seed, dim: dim, x: at[0], z: at[1], m: group.map(hntId), n: group.length, nature: draw.nature, signs: draw.signs, wind: draw.wind, gaps: [], ready: false, session: HNT_SESSION,
    marks: [], todo: [], spots: {}, trap: null, parts: {}, act: null, rage: null, out: false, rest: 0, misses: 0, sec: 0, from: 0, at: {}, players: {}, log: [] }
  st.runs.push(run)
  hntSave(s, st)
  hntAll(s, run).forEach(q => {
    q.tell(TR('hnt.left', hntName(id)).color('gold'))
    q.tell(TR('hnt.go_there', opsWhere(q, { dim: dim, x: at[0], z: at[1] }, 'crs.where')).color('white'))
    q.tell(TR('hnt.ages').color('gray'))
  })
}
// the trap goes where this player stands
function hntSet(s, p, what) {
  let st = hntLoad(s), run = hntRunOf(st, p), no = (k, a) => p.tell((a === undefined ? TR('hnt.no.' + k) : TR('hnt.no.' + k, a)).color('red'))
  if (!run) { no('hunt'); return }
  hntKeys(st)
  let set = HNT_BEASTS[run.id].set[what], heart = hntGap(p, run.x, run.z)
  if (!set) { hntCard(s, p, run); return }
  if (!run.ready || hntHere(s, run).indexOf(p) < 0) { no('far'); return }
  if (run.caught || run.rage || (run.act && run.act.stage != 'wait' && run.act.stage != 'graze')) { no('now'); return }
  let gap = run.gaps.filter(g => hntGap(p, g.x + 0.5, g.z + 0.5) <= 5)[0], x = Math.floor(p.x), z = Math.floor(p.z)
  if (run.id == 'tiger' && !gap) { no('gap'); return }
  if ((run.id == 'wolves' || run.id == 'hound') && (heart < 22 || heart > 48)) { no('pen'); return }
  if (['bull', 'scorpion', 'lion', 'trout'].indexOf(run.id) >= 0 && heart > 34) { no('heart'); return }
  let cost = run.parts[what] ? 0 : set[1]
  if (dvCount(p, set[0]) < cost && !p.isCreative()) { dvTellraw(s, p, [Object.assign(TO('hnt.no.item', String(cost)), { color: 'red' }), ' ', hntItem(set[0])]); return }
  hntUnset(s, st, run)
  if (gap) { x = gap.x; z = gap.z }
  if (['scorpion', 'lion', 'trout'].indexOf(run.id) >= 0) x += 2
  let cells = hntTrapCells(run, what, x, z), done = 0, all = joueurs(s)
  cells.forEach(c => {
    if (c[3] && all.some(q => String(q.level.dimension) == run.dim && hntGap(q, c[0] + 0.5, c[1] + 0.5) < 1.3)) return
    let y = opsHigh(s, run, c[0], c[1])
    c[2].forEach((id, i) => { if (hntPut(s, run, c[0], y + i, c[1], id, true)) { done++; if (run.id == 'scorpion') run.spots[c[0] + ' ' + (y + i) + ' ' + c[1]] = 'post' } })
  })
  if (!done) { no('ground'); return }
  run.trap = { at: [x + 0.5, z + 0.5], what: what }
  if (gap) { run.trap.gap = gap.width == run.nature.width && gap.height == run.nature.height; run.trap.meat = what == run.nature.meat }
  if (run.id == 'wolves') run.trap.fear = what == run.nature.fear
  if (run.id == 'hound') run.trap.rag = what == run.nature.rag
  if (run.id == 'trout') run.trap.drop = what == run.nature.drop
  // a bull that grazes goes on; the others have not come yet
  if (!run.act || run.act.stage != 'graze') run.act = null
  if (!HNT_BEASTS[run.id].each) run.parts[what] = 1
  if (!run.from) { run.from = run.sec; run.log.push({ step: 'track', sec: Math.round(run.sec) }) }
  // the save first: the item is taken for a trap that is noted
  hntSave(s, st)
  if (cost && !p.isCreative()) dvTake(p, set[0], cost, 'hunt')   // dune_voyages.js
  hntSay(s, run, TR('hnt.is_set', String(p.username), TR('hnt.set.' + what)).color('green'))
  p.tell(TR('hnt.how.' + run.id).color('gray'))
}
// [x, z, blocks from the ground up, waits for nobody on it]
function hntTrapCells(run, what, x, z) {
  if (run.id == 'tiger') return [[x, z, ['minecraft:red_carpet'], false]]
  // the cage is open on its four sides; the rag lies in the middle
  if (run.id == 'hound') return [[x + 2, z + 2], [x + 2, z - 2], [x - 2, z + 2], [x - 2, z - 2]].map(c => [c[0], c[1], ['minecraft:iron_bars', 'minecraft:iron_bars'], true]).concat([[x, z, ['minecraft:gray_carpet'], false]])
  if (run.id == 'lion') return [[x, z, ['minecraft:cauldron'], true]]
  if (run.id == 'trout') return [[x, z, ['minecraft:decorated_pot'], true]]
  if (run.id == 'bull') return [[x, z], [x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]].map(c => [c[0], c[1], ['minecraft:brown_carpet'], false])
  if (run.id == 'scorpion') return [[x, z, ['minecraft:stripped_dark_oak_log', 'minecraft:stripped_dark_oak_log'], true]]
  // a ring open toward the den; the scare hangs on both sides of the way in
  let to = Math.atan2(run.z - z, run.x - x), out = [], seen = {}
  for (let i = 0; i < 32; i++) {
    let a = i * Math.PI / 16, off = Math.abs(Math.atan2(Math.sin(a - to), Math.cos(a - to))), cx = x + Math.round(Math.cos(a) * 4), cz = z + Math.round(Math.sin(a) * 4)
    if (off < 0.85 || seen[cx + ' ' + cz]) continue
    seen[cx + ' ' + cz] = true
    out.push([cx, cz, off < 1.4 ? ['minecraft:dark_oak_fence', HNT_BEASTS.wolves.set[what][0]] : ['minecraft:dark_oak_fence'], true])
  }
  return out
}
function hntDrop(s, p, sure) {
  let st = hntLoad(s), run = hntRunOf(st, p)
  if (!run) { p.tell(TR('hnt.no.hunt').color('red')); return }
  if (!sure) {
    p.tell(TR('hnt.drop_sure').color('yellow'))
    dvTellraw(s, p, [dvButton('hnt.button.drop', 'red', '/dune_hunt drop sure')])
    return
  }
  // a beast already in the net is paid to those who took it
  if (run.caught) hntFinish(s, st, run)
  else {
    p.tell(TR('hnt.dropped').color('gray'))
    run.m = run.m.filter(id => id != hntId(p))
    if (!run.m.length) hntStop(s, st, run, null)
  }
  hntSave(s, st)
}

// ---------- for the operators: read all the signs, tell the habits, catch at once, begin again ----------
function hntOps(s, p, what) {
  let st = hntLoad(s), run = hntRunOf(st, p)
  if (what == 'reset') {
    st.runs.slice().forEach(r => hntStop(s, st, r, null))
    hntSave(s, Object.assign(st, { done: {}, history: [] }))
    p.tell(TR('hnt.reset').color('gray'))
    return
  }
  if (!run) { p.tell(TR('hnt.no.hunt').color('red')); return }
  hntKeys(st)
  if (what == 'answer') p.tell(Text.of(JSON.stringify(run.nature)).color('gray'))
  if (what == 'signs') { run.signs.forEach(x => { x.by = x.by || String(p.username) }); hntCard(s, p, run) }
  if (what == 'skip' && !run.caught) {
    if (run.rage) { hntSweep(s, run); run.rage = null }
    hntCatch(s, st, run, hntHere(s, run), run.out ? hntBeasts(s, run) : [])
    // the skipped time is nobody's
    run.at[hntId(p)] = Math.max(run.at[hntId(p)] || 0, run.sec)
  }
  hntSave(s, st)
}
// called by /dune_mission times (dune_ops.js)
function hntTimes(s, p) {
  let st = hntLoad(s)
  const tell = (h, state) => {
    let plan = HNT_BEASTS[h.id].min, track = h.log.find(x => x.step == 'track'), first = track ? track.sec : Math.round(h.sec), who = Object.keys(h.players).map(name => name + ' ' + opsTime(h.players[name])).join(', ')
    p.tell(TR('tender.time.head', hntName(h.id), String(h.n), TR('op.state.' + state)).color('gold'))
    p.tell(TR('tender.time.line', TR('hnt.step.track'), opsTime(first), String(plan[0] + plan[1]), who).color('gray'))
    if (track) p.tell(TR('tender.time.line', TR('hnt.step.act', String(h.log.length - 1)), opsTime(Math.max(0, h.sec - first)), String(plan[2]), who).color('gray'))
    p.tell(TR('tender.time.total', opsTime(h.sec), String(hntMinutes(h.id))).color('white'))
  }
  st.runs.forEach(run => tell(run, 'run'))
  st.history.slice(0, 3).forEach(h => tell(h, h.won ? 'won' : 'lost'))
  return st.runs.length > 0 || st.history.length > 0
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
  let read = C.literal('read'), go = C.literal('go'), test = C.literal('test').requires(op), set = C.literal('set'), all = C.literal('dune_hunt').executes(later((s, p) => hntShow(s, p)))
  Object.keys(HNT_BEASTS).forEach(id => {
    read = read.then(C.literal(id).executes(later((s, p) => hntRead(s, p, id))))
    go = go.then(C.literal(id).executes(later((s, p) => hntGo(s, p, id, false))))
    test = test.then(C.literal(id).executes(later((s, p) => hntGo(s, p, id, true))))
    Object.keys(HNT_BEASTS[id].set).forEach(what => { set = set.then(C.literal(what).executes(later((s, p) => hntSet(s, p, what)))) })
  })
  ;['signs', 'answer', 'skip', 'reset'].forEach(what => { all = all.then(C.literal(what).requires(op).executes(later((s, p) => hntOps(s, p, what)))) })
  e.register(all.then(read).then(go).then(test).then(set)
    .then(C.literal('drop').executes(later((s, p) => hntDrop(s, p, false))).then(C.literal('sure').executes(later((s, p) => hntDrop(s, p, true))))))
})
