// The siege of a strongpoint, the rest of the game side (dune_siege.js, rules in dune_siege_engine.js and _more.js):
// the call of an assault over several ticks, the waves, the guns, the knives, the landing, the stores, the explorer's
// fact, and the place that stays after the seventh siege.

// ---------- the call ----------
// One piece in each tick: the road on foot, the road through the walls, then the men, a few at a time. Until the last one
// has come the plot is still being built as far as the written state knows: after a restart nothing has begun
function sgeArm(s) {
  const arm = sgeMem.arm, st = arm.st, from = Date.now()
  if (sgeMem.st !== st || (st.phase != 'build' && st.phase != 'raise')) { sgeDisarm(s); return }
  if (!sgeReady(s, st)) { sgeRefused(s, st, 'far'); return }
  const slice = job => sgeSearchOn(job, () => Date.now() - from < SGE_THINK)
  if (arm.stage == 'walk') {
    if (slice(arm.job)) {
      arm.walk = arm.job.field
      if (!sgeMuster(arm.walk, st.side)) { sgeRefused(s, st, 'shut'); return }
      arm.stage = sgeHas(st.doctrine, 'sappers') ? 'dig' : 'ready'
      arm.job = arm.stage == 'dig' ? sgeSearch(arm.m, sgeHeartOf(arm.m.low), true) : null
    }
  } else if (arm.stage == 'dig') {
    if (slice(arm.job)) { arm.dig = arm.job.field; arm.stage = 'ready' }
  } else if (arm.stage == 'ready') {
    sgeMuster4(s, st, arm)
    arm.stage = 'summon'
  } else {
    sgeEnter(s, st, arm.live, arm.queue.splice(0, SGE_BURST))
    if (!arm.queue.length) sgeBegun(s, st, arm)
  }
  arm.ticks++
  arm.worst = Math.max(arm.worst, Date.now() - from)
}
function sgeDisarm(s) {
  if (!sgeMem.arm) return
  sgeMem.arm = null
  sgeTroop(s).forEach(en => en.discard())
}
function sgeRefused(s, st, why) {
  sgeDisarm(s)
  console.info(`SIEGE assault ${st.num} refused: ${why}`)
  if (st.robot) { st.phase = 'clear'; st.end = 'off'; sgePut(s); return }
  sgeForce(s, st, false)
  sgePut(s)
  let owner = frontOnline(s, st.owner)
  if (owner) sgeNo(owner, why, SGE_KEEP_OFF)
}
// the army as it will come, and who stands where
function sgeMuster4(s, st, arm) {
  const walk = arm.walk, side = st.side, secret = st.secret
  let muster = sgeMuster(arm.dig || walk, side)
  if (sgeNode(walk, muster.x + 0.5, muster.y, muster.z + 0.5) < 0) muster = sgeMuster(walk, side)
  let n = arm.n, run = sgeBegin(st.doctrine, side, muster, { stores: st.stores, first: secret.first, charges: st.robot ? 0 : secret.charges })
  let army = sgeArmy(sgeFoeHouse(st.house), n, st.doctrine), ranks = sgeRanks(walk, muster, n)
  run.steps = muster.steps
  let other = army.some(a => a.knife) ? sgeMuster(walk, secret.knife) || muster : null
  let hidden = other ? sgeRanks(walk, other, SGE_KNIVES) : []
  army.forEach((a, i) => {
    let c = a.crew ? sgeGunPost(walk, muster, side, secret.lane, i % SGE_CREW) : a.knife && hidden.length ? hidden[i % hidden.length] : ranks[i % ranks.length]
    a.id = 'i' + i
    a.x = c.x + 0.5
    a.y = c.y
    a.z = c.z + 0.5
  })
  let now = army.filter(a => !a.air && a.wave == 0), reserve = army.filter(a => a.air || a.wave > 0)
  run.left = reserve.length
  // the plan is made over the next ticks, from what is already worked out here; the men wait at their ranks
  arm.live = { run: run, m: arm.m, plan: null, job: sgePlanner(run, arm.m, { walk: walk, dig: arm.dig }), gaps: sgeGaps(arm.m, walk, muster),
    men: [], reserve: reserve, guards: [], walls: arm.walls, here: {}, ms: 0, tagged: [] }
  arm.queue = now.map(a => ({ man: a })).concat(st.posts.map((q, i) => ({ post: q, i: i })))
  arm.total = n
  if (typeof sgwApply == 'function') sgwApply(st, arm) // dune_siege_wiles.js
}
function sgeEnter(s, st, live, list) {
  sgeMem.summoning = true
  try {
    list.forEach(q => {
      if (q.man) {
        sgeSummon(s, st, q.man.type, { x: Math.floor(q.man.x), y: q.man.y, z: Math.floor(q.man.z) }, 'theirs', q.man.id, '')
        live.men.push(q.man)
      } else {
        sgeSummon(s, st, 'brigand_rifleman', { x: q.post[0], y: q.post[1], z: q.post[2] }, 'ours', 'g' + q.i, `,CustomName:'${TJ('sge.guard', 'gold')}',Health:${SGE_GUARD.health}.0f,attributes:[{id:"minecraft:generic.movement_speed",base:0.0d},{id:"minecraft:generic.max_health",base:${SGE_GUARD.health}.0d},{id:"minecraft:generic.armor",base:${SGE_GUARD.armor}.0d}]`)
        live.guards.push({ k: 'g' + q.i, i: q.i })
      }
    })
  } finally { sgeMem.summoning = false }
}
function sgeBegun(s, st, arm) {
  sgeMem.arm = null
  st.phase = 'assault'
  st.fought = true
  sgeMem.live = arm.live
  if (typeof sghBegun == 'function') sghBegun(s, st, arm.live, arm.total)
  sgePut(s)
  sgeClose(s, st, SGE_AT_HAND).forEach(p => p.tell(TR('sge.begins', arm.total, TR('sge.army.' + sgeName(st.doctrine)), sgeDir(st.side)).color('red')))
  console.info(`SIEGE assault ${st.num} ${st.doctrine} from ${SGE_SIDE_NAMES[st.side]}: ${arm.total} men, ${st.posts.length} posts, ${arm.walls.length} blocks, ${arm.live.run.steps} steps; ` +
    `call: checks ${arm.checks} ms, then ${arm.ticks + 1} ticks, worst ${arm.worst} ms`)
}

// ---------- each second of the fight ----------
// guards: the living defenders, soldiers and players, on the square. Returns true when the road is to be looked for again
function sgeArts(s, st, live, bodies, guards, near) {
  const run = live.run, m = live.m, tell = (key, color) => sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR(key).color(color)))
  let again = false, wave = run.wave
  let come = sgeComing(run, live.reserve, live.men.length)
  if (come.length) {
    let drop = come.filter(a => a.air), spots = drop.length ? sgeLanding(m, guards, st.secret.quad, drop.length) : []
    drop.forEach((a, i) => {
      if (!spots[i]) return
      a.x = spots[i].x + 0.5
      a.y = spots[i].y
      a.z = spots[i].z + 0.5
      a.via = 'air:' + sgeSide(a.x, a.z)
    })
    sgeEnter(s, st, live, come.map(a => ({ man: a })))
    bodies = sgeAlive(s)
    if (spots.length) {
      frontRun(s, `particle minecraft:cloud ${st.x + spots[0].x + 0.5} ${spots[0].y + 2} ${st.z + spots[0].z + 0.5} 2 2 2 0.05 80 force`)
      soundAt(frontLevel(s), st.x + spots[0].x, spots[0].y, st.z + spots[0].z, 'minecraft:item.elytra.flying', 'hostile', 2, 0.6)
      tell('sge.landed', 'red')
    }
    if (run.wave != wave) sgeClose(s, st, SGE_AROUND).forEach(p => p.tell(TR('sge.wave', run.wave + 1).color('yellow')))
    run.gen++
  }
  if (live.plan) sgeClimb(run, m, live.plan.dig, live.men, guards).forEach(q => {
    let a = live.men.filter(b => b.id == q.id)[0], en = bodies[q.id]
    if (!en) return
    a.x = q.to.x + 0.5
    a.y = q.to.y
    a.z = q.to.z + 0.5
    frontRun(s, `particle minecraft:smoke ${st.x + a.x} ${a.y + 1} ${st.z + a.z} 0.3 0.6 0.3 0.01 20`)
    en.teleportTo(st.x + a.x, a.y, st.z + a.z)
  })
  // the crews are heard and seen
  if (run.shells > 0) live.men.filter(a => a.crew).forEach(a => frontRun(s, `particle minecraft:campfire_cosy_smoke ${st.x + a.x} ${a.y + 2} ${st.z + a.z} 0.2 0.5 0.2 0.01 4 force`))
  let had = run.shells > 0, shell = sgeShell(run, m, live.men)
  if (shell && typeof hshBombard == 'function' && hshBombard(s, FRONT_DIM, st.x + shell.at[0] + 0.5, shell.at[1], st.z + shell.at[2] + 0.5)) {
    run.broke -= shell.cells.length // the dome takes it: the wall stands
    run.breaches.pop()
    return true
  }
  if (shell) {
    sgeOpenWall(s, st, live, shell.cells)
    let at = shell.at
    live.guards.forEach(g => {
      let en = bodies[g.k]
      if (en && Math.hypot(Number(en.x) - st.x - at[0] - 0.5, Number(en.z) - st.z - at[2] - 0.5) <= SGE_SPLASH) frontRun(s, `damage @e[tag=sgek_${g.k},tag=${SGE_SESSION},limit=1] ${SGE_SHELL_HURT} minecraft:explosion`)
    })
    near.forEach(p => { if (Math.hypot(p.x - st.x - at[0] - 0.5, p.z - st.z - at[2] - 0.5) <= SGE_SPLASH) frontRun(s, `damage ${p.username} ${SGE_SHELL_HURT} minecraft:explosion`) })
    again = true
  } else if (had && run.crews) { tell('sge.silenced', 'green'); again = true }
  return again
}

// ---------- the stores ----------
const sgeStoresOn = low => SGE_STORE_AT.map(q => [q[0], low[sgeAt(q[0], q[1])], q[1]])
function sgeStore(s, p, k) {
  let st = sgeLoad(s)
  if (!sgeMine(st, p)) return sgeNo(p, 'none')
  if (st.phase != 'build' || sgeMem.arm) return sgeNo(p, 'phase')
  let x = Math.floor(p.x) - st.x, z = Math.floor(p.z) - st.z, y = Math.floor(p.y + 0.01)
  if (!sgeInPlot(x, z)) return sgeNo(p, 'outside')
  if (sgeInHeart(x, z) || !sgeStand(sgeMap(sgeMem.ground.low, sgeWalls(st)), sgeAt(x, z), y)) return sgeNo(p, 'store')
  st.stores[k] = [x, y, z]
  sgePut(s)
  p.tell((st.bait ? TR('prv.moved') : TR('sge.store.set', TR('sge.store.' + SGE_STORES[k]))).color('green'))
  return true
}

// ---------- the one missing fact ----------
function sgeFacts(st, p) {
  const secret = st.secret, along = SGE_SIDES[st.side][0] ? [0, 2] : [3, 1]
  sgeKinds(st.doctrine).forEach(d => {
    let arg = ''
    if (d == 'mass') arg = sgeMen(sgeCount(frontScale(1).waves, FRONT_DIFFICULTY[difficultyName(p.server)]), sgePast(p.server)[st.owner])
    else if (d == 'sappers') arg = secret.charges
    else if (d == 'guns') arg = secret.lane ? sgeDir(along[secret.lane < 0 ? 0 : 1]) : TR('sge.middle')
    else if (d == 'knives') arg = sgeDir(secret.knife)
    else if (d == 'blockade') arg = TR('sge.store.' + SGE_STORES[secret.first])
    else arg = TR('sge.corner.' + ['ne', 'se', 'sw', 'nw'][secret.quad])
    p.tell(TR('sge.fact.' + d, arg).color('aqua'))
  })
}
// while the plot is being built: whoever comes to the place learns it for everybody
function sgeScouting(s, st) {
  if (st.robot || st.known || !st.scout) return
  let at = { dim: FRONT_DIM, x: st.scout[0], z: st.scout[1] }
  joueurs(s).filter(p => p.isAlive() == true && frontFar(p, at.x, at.z) <= 48).forEach(p => {
    if (frontFar(p, at.x, at.z) <= SGE_FOUND) {
      if (st.known) return
      st.known = true
      sgeMem.dirty = true
      p.tell(TR('sge.scout.found').color('gold'))
      sgeFacts(st, p)
    } else if (opsLoaded(s, at)) {
      frontRun(s, `particle minecraft:campfire_signal_smoke ${at.x} ${opsHigh(s, at, at.x, at.z) + 1} ${at.z} 0.1 0.1 0.1 0.01 1 force`)
    }
  })
}

// ---------- after the seventh ----------
// The walls stay as they were built, the house's banner in the middle; the plot is struck from the books and nothing more is said
function sgeSettle(s, st) {
  let y = sgeMem.ground.low[sgeAt(SGE_HEART, SGE_HEART)], x = st.x + SGE_HEART, z = st.z + SGE_HEART
  let color = st.house == 'atreides' ? 'green' : st.house == 'harkonnen' ? 'black' : 'white'
  frontRun(s, `setblock ${x} ${y} ${z} minecraft:${color}_banner keep`)
  let places = frontJson(s, 'dune_siege_places', [])
  places.push({ x: x, y: y, z: z, owner: st.owner })
  frontKeep(s, 'dune_siege_places', places)
  if (typeof sghSettle == 'function') sghSettle(s, st)
  sgeForce(s, st, false)
  sgeMem.st = null
  sgeMem.blocks = {}
  sgeMem.ground = null
  sgePut(s)
  console.info(`SIEGE kept ${st.num} at ${x} ${y} ${z}`)
  let p = frontOnline(s, st.owner)
  if (p) p.tell(TR('sge.kept').color('gold'))
}
