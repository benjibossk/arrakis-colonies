// The siege, while it lasts: orders to the hired men, breaches closed again under fire, and dispositions kept
// from one siege to the next. The rules of the fight itself stay in dune_siege*.js; this is called from there.
const SGH_YARD = 128, SGH_MEND = 8, SGH_REACH = 3, SGH_PRESSED = 2.5   // blocks held, seconds for one block
const SGH_WALK = 0.28                                                  // a brigand rifleman (Troop.java)
const SGH_ORDERS = ['here', 'posts', 'repair', 'sortie'], SGH_SLOTS = 3, SGH_HOP = 20 // 3: the literals of the command

// what one assault remembers: nothing of it outlives the assault
const sghLive = live => live.sgf || (live.sgf = { orders: {}, spot: {}, goal: {}, walking: {}, prog: {}, told: {}, jam: null, runner: null, treason: false, lock: 0, mended: 0 })
// dy: the holder gives orders during the assault from wherever he fights; the rest is done on the plot
const sghHolder = (s, p) => { let st = sgeLoad(s); return sgeMine(st, p) ? st : (sgeNo(p, 'none'), null) }
const sghBuilding = (s, p) => {
  let st = sghHolder(s, p)
  if (!st) return null
  return st.phase == 'build' && !sgeMem.arm ? st : (sgeNo(p, 'phase'), null)
}
const sghNo = (p, key, a) => { p.tell(TR('sgf.no.' + key, a === undefined ? '' : a).color('red')); return false }
const sghNearPost = (st, p) => {
  let best = -1, far = 3
  st.posts.forEach((q, i) => { let d = Math.hypot(q[0] + 0.5 - p.x + st.x, q[2] + 0.5 - p.z + st.z); if (d < far && Math.abs(q[1] - p.y) < 3) { far = d; best = i } })
  return best
}

// ---------- the hired men are somebody ----------
// A number that stays: a man sent home is the next one to be hired again
function sghHired(st, at) {
  at[3] = 'wall'
  at[4] = st.bench && st.bench.length ? st.bench.shift() : (st.hired = (st.hired || 0) + 1)
}
function sghFired(st, q) {
  if (!q || !q[4]) return
  st.bench = (st.bench || []).concat([q[4]]).sort((a, b) => a - b)
}
function sghDuty(s, p, duty) {
  let st = sghBuilding(s, p)
  if (!st) return false
  let i = sghNearPost(st, p)
  if (i < 0) return sgeNo(p, 'nopost')
  st.posts[i][3] = duty
  sgePut(s)
  p.tell(TR('sgf.duty.' + duty, st.posts[i][4]).color('green'))
  return true
}

// ---------- the materials ----------
const sghHeld = st => Object.keys(st.yard || {}).reduce((n, id) => n + st.yard[id], 0)
// What the player holds, if it is a block the strongpoint is built of: all of it goes into the store
function sghStock(s, p) {
  let st = sghBuilding(s, p)
  if (!st) return false
  if (frontFar(p, sgeMid(st).x, sgeMid(st).z) > SGE_AT_HAND) return sgeNo(p, 'far')
  let id = String(p.mainHandItem.id)
  if (st.ids.indexOf(id) < 0) return sghNo(p, 'block')
  let n = Math.min(dvCount(p, id), SGH_YARD - sghHeld(st))
  if (n < 1) return sghNo(p, 'full', SGH_YARD)
  dvTake(p, id, n, 'siege_hold')
  st.yard = st.yard || {}
  st.yard[id] = (st.yard[id] || 0) + n
  sgePut(s)
  p.tell(TR('sgf.stock', n, sghHeld(st), SGH_YARD).color('green'))
  return true
}
// the plot is given back: what was never used is owed like the blocks of the walls
function sghReturn(st) {
  Object.keys(st.yard || {}).forEach(id => { st.count[id] = (st.count[id] || 0) + st.yard[id] })
  st.yard = {}
}
// the walls stay for good: the store comes back whole
function sghSettle(s, st) {
  Object.keys(st.yard || {}).forEach(id => fieldGive(s, st.owner, id, st.yard[id], 'back.siege_hold'))
  st.yard = {}
}
// an assault called off has cost nothing
function sghCalledOff(st) {
  let spent = st.spent || {}
  Object.keys(spent).forEach(id => { st.yard = st.yard || {}; st.yard[id] = (st.yard[id] || 0) + spent[id] })
  st.spent = {}
}

// ---------- the breaches ----------
// the columns where the army has taken blocks: { "x,z": lowest key }
function sghBroken() {
  let out = {}
  Object.keys(sgeMem.blocks).forEach(k => {
    if (!sgeMem.blocks[k][2]) return
    let c = sgeCell(k), col = c[0] + ',' + c[2]
    if (!out[col] || sgeCell(out[col])[1] > c[1]) out[col] = k
  })
  return out
}
// workers: [{ x, z, y }] in the plot. One second of work: a man of ours closes one column at a time
function sghMend(s, st, live, workers, bodies, near) {
  const F = sghLive(live), run = live.run, broken = sghBroken(), busy = {}
  if (run.t < F.lock) return
  Object.keys(broken).forEach(col => {
    let key = broken[col], c = sgeCell(key), b = sgeMem.blocks[key], id = st.ids[b[0]]
    let who = -1
    workers.forEach((w, i) => { if (who < 0 && !busy[i] && Math.hypot(w.x - c[0] - 0.5, w.z - c[2] - 0.5) <= SGH_REACH && Math.abs(w.y - c[1]) <= 3) who = i })
    if (who < 0) return
    busy[who] = true
    if (live.men.some(a => Math.hypot(a.x - c[0] - 0.5, a.z - c[2] - 0.5) <= SGH_PRESSED && Math.abs(a.y - c[1]) < 3)) return
    if (!((st.yard || {})[id] >= b[1])) {
      if (!F.told[id]) { F.told[id] = true; near.forEach(p => p.tell(TR('sgf.mend.empty').color('red'))) }
      return
    }
    F.prog[key] = (F.prog[key] || 0) + 1
    if (F.prog[key] < SGH_MEND) return
    // never closed on somebody
    let inside = e => Math.floor(e.x) == c[0] && Math.floor(e.z) == c[2] && Math.floor(e.y + 0.01) <= c[1] && c[1] <= Math.floor(e.y + 0.01) + 1
    if (near.some(p => inside({ x: p.x - st.x, y: p.y, z: p.z - st.z }))) return
    if (Object.keys(bodies).some(k => inside({ x: Number(bodies[k].x) - st.x, y: Number(bodies[k].y), z: Number(bodies[k].z) - st.z }))) return
    if (FRT_AIR.indexOf(String(sgeBlockAt(s, st, c).id)) < 0) return
    frontRun(s, `setblock ${st.x + c[0]} ${c[1]} ${st.z + c[2]} ${id}${st.states[b[2] - 1] || ''} keep`)
    delete F.prog[key]
    b[2] = 0
    st.yard[id] -= b[1]
    if (!st.yard[id]) delete st.yard[id]
    st.spent = st.spent || {}
    st.spent[id] = (st.spent[id] || 0) + b[1]
    F.mended++
    sgePut(s)
    let i = sgeAt(c[0], c[2])
    if (!live.m.mine[i]) live.m.mine[i] = {}
    live.m.mine[i][c[1]] = sgeTallKind(id)
    if (!sghBroken()[col]) {
      run.breaches = run.breaches.filter(q => q[0] != c[0] || q[2] != c[2])
      near.forEach(p => p.tell(TR('sgf.mend.done').color('green')))
    }
    run.gen++
    live.job = sgePlanner(run, live.m)
  })
}

// ---------- the orders ----------
const sghSpeed = (s, i, v) => frontRun(s, `attribute @e[tag=sgek_g${i},tag=${SGE_SESSION},limit=1] minecraft:generic.movement_speed base set ${v}`)
const sghAt = (st, en) => ({ x: Number(en.x) - st.x, y: Number(en.y), z: Number(en.z) - st.z })
const sghPost = (st, i) => [st.posts[i][0], st.posts[i][1], st.posts[i][2]]
// where a man with this order is wanted now, as [x, y, z] of the plot
function sghWanted(st, live, bodies, i, at) {
  const F = sghLive(live), order = F.orders[i] || (st.posts[i][3] == 'mason' ? 'repair' : 'posts')
  if (order == 'here' && F.spot[i]) return F.spot[i]
  if (order == 'repair') {
    let broken = sghBroken(), best = null, far = 1e9
    Object.keys(broken).forEach(col => { let c = sgeCell(broken[col]), d = Math.hypot(c[0] + 0.5 - at.x, c[2] + 0.5 - at.z); if (d < far) { far = d; best = c } })
    if (best) return best
  }
  if (order == 'sortie') {
    // the jammer first, then the guns, then whoever is nearest
    if (F.jam && bodies.j0) { let q = sghAt(st, bodies.j0); return [Math.floor(q.x), Math.floor(q.y), Math.floor(q.z)] }
    let foes = live.men.filter(a => a.crew)
    if (!foes.length) foes = live.men
    let best = null, far = 1e9
    foes.forEach(a => { let d = Math.hypot(a.x - at.x, a.z - at.z); if (d < far) { far = d; best = a } })
    if (best) return [Math.floor(best.x), Math.floor(best.y), Math.floor(best.z)]
  }
  return sghPost(st, i)
}
// An order is given once, when the place wanted has changed: never every second (Soldier.java forgets his target with it)
function sghWalk(s, st, live, bodies) {
  const F = sghLive(live)
  live.guards.forEach(g => {
    let en = bodies[g.k]
    if (!en) return
    let at = sghAt(st, en), run = F.runner, to = null
    if (run && run.i == g.i) {
      let q = bodies['g' + run.queue[0]]
      if (q) { let w = sghAt(st, q); to = [Math.floor(w.x), Math.floor(w.y), Math.floor(w.z)] }
    }
    if (!to) to = sghWanted(st, live, bodies, g.i, at)
    let was = F.goal[g.i] || sghPost(st, g.i), post = sghPost(st, g.i), home = to[0] == post[0] && to[2] == post[2]
    if (Math.hypot(to[0] - was[0], to[2] - was[2]) > 2 || (home && (was[0] != post[0] || was[2] != post[2]))) {
      F.goal[g.i] = to
      if (!F.walking[g.i]) { F.walking[g.i] = true; sghSpeed(s, g.i, SGH_WALK) }
      en.frontOrder('hold', st.x + to[0] + 0.5, to[1], st.z + to[2] + 0.5, '')
    } else if (F.walking[g.i] && home && Math.hypot(at.x - post[0] - 0.5, at.z - post[2] - 0.5) < 3) {
      // back at his post: he stands fast again
      F.walking[g.i] = false
      sghSpeed(s, g.i, 0)
    }
  })
}
// Those who can be reached by voice: all of them, or those close by while the radios are jammed
const sghHears = (st, p, en, F) => !F.jam || Math.hypot(Number(en.x) - p.x, Number(en.z) - p.z) <= SGW_HEAR
function sghFighting(s, p, order) {
  // the bearer of a sealed siege order gives the orders, and nothing else (dune_signet.js)
  let st = typeof sgnSiege == 'function' && sgnSiege(s, p) || sghHolder(s, p)
  if (!st) return null
  if (st.phase != 'assault' || !sgeMem.live) return (sghNo(p, 'quiet'), null)
  if (SGH_ORDERS.indexOf(order) < 0) return null
  return st
}
function sghGive(F, st, p, i, order) {
  F.orders[i] = order
  if (order == 'here') F.spot[i] = [Math.floor(p.x) - st.x, Math.floor(p.y + 0.51), Math.floor(p.z) - st.z]
}
function sghOrder(s, p, order) {
  let st = sghFighting(s, p, order)
  if (!st) return false
  if (order == 'here' && !(p.x >= st.x && p.z >= st.z && p.x < st.x + SGE_WIDE && p.z < st.z + SGE_WIDE)) return sgeNo(p, 'outside')
  const live = sgeMem.live, F = sghLive(live), bodies = sgeAlive(s)
  let all = live.guards.filter(g => bodies[g.k]), heard = all.filter(g => sghHears(st, p, bodies[g.k], F))
  if (!all.length) return sghNo(p, 'guards')
  heard.forEach(g => sghGive(F, st, p, g.i, order))
  p.tell(TR('sgf.order.' + order, heard.length, all.length).color(heard.length < all.length ? 'yellow' : 'green'))
  if (heard.length < all.length) {
    p.tell(TR('sgf.order.jammed').color('yellow'))
    dvPick(s, p, [['csl.do.messenger', '/dune_siege messenger ' + order]])
  }
  return true
}
// One of those within earshot runs from man to man with the word
function sghMessenger(s, p, order) {
  let st = sghFighting(s, p, order)
  if (!st) return false
  const live = sgeMem.live, F = sghLive(live), bodies = sgeAlive(s)
  if (!F.jam) return sghOrder(s, p, order)
  if (F.runner) return sghNo(p, 'running')
  let all = live.guards.filter(g => bodies[g.k]), here = all.filter(g => sghHears(st, p, bodies[g.k], F))
  if (!here.length) return sghNo(p, 'runner')
  let far = g => Math.hypot(Number(bodies[g.k].x) - p.x, Number(bodies[g.k].z) - p.z)
  let man = here.slice().sort((a, b) => far(a) - far(b))[0]
  here.forEach(g => { if (g.i != man.i) sghGive(F, st, p, g.i, order) })
  let queue = all.filter(g => !sghHears(st, p, bodies[g.k], F)).map(g => g.i)
  if (!queue.length) { sghGive(F, st, p, man.i, order); p.tell(TR('sgf.runner.done').color('green')); return true }
  sghGive(F, st, p, man.i, order)
  // the word keeps the place where it was given
  F.runner = { i: man.i, order: order, spot: F.spot[man.i], queue: queue, t: 0 }
  p.tell(TR('sgf.runner.go', st.posts[man.i][4], queue.length).color('green'))
  return true
}
function sghRun(s, st, live, bodies, near) {
  const F = sghLive(live), r = F.runner
  if (!r) return
  let tell = (key, color) => near.forEach(p => p.tell(TR(key).color(color)))
  let man = bodies['g' + r.i]
  if (!man) { F.runner = null; tell('sgf.runner.lost', 'red'); return }
  r.t++
  let next = bodies['g' + r.queue[0]]
  let there = next && Math.hypot(Number(next.x) - Number(man.x), Number(next.z) - Number(man.z)) <= 3
  if (there) { F.orders[r.queue[0]] = r.order; if (r.spot) F.spot[r.queue[0]] = r.spot }
  if (there || !next || r.t >= SGH_HOP) { r.queue.shift(); r.t = 0 }
  if (!r.queue.length) { F.runner = null; tell('sgf.runner.done', 'green') }
}

// ---------- each second of the fight, from sgeFight ----------
function sghSecond(s, st, live, bodies, near) {
  const F = sghLive(live)
  if (typeof sgwSecond == 'function') sgwSecond(s, st, live, bodies, near) // jammer and traitor
  sghRun(s, st, live, bodies, near)
  sghWalk(s, st, live, bodies)
  let workers = near.filter(p => p.isCrouching() == true).map(p => ({ x: p.x - st.x, y: p.y, z: p.z - st.z }))
  live.guards.forEach(g => {
    let order = F.orders[g.i] || (st.posts[g.i][3] == 'mason' ? 'repair' : 'posts')
    if (order == 'repair' && bodies[g.k]) workers.push(sghAt(st, bodies[g.k]))
  })
  sghMend(s, st, live, workers, bodies, near)
}
// from sgeBegun
function sghBegun(s, st, live, total) {
  st.spent = {}
  sghLive(live)
  if (typeof sgwBegin == 'function') sgwBegin(s, st, live, total)
}
function sghReport(st, report, live) {
  const F = sghLive(live)
  report.sgf = { mended: F.mended, raid: st.raid && st.raid != 'gone' ? st.raid : '', jam: F.jammed ? (F.jam ? 'held' : 'broken') : '',
    traitor: st.caught ? 'caught' : F.treason ? 'acted' : '' }
  st.spent = {}
}
function sghTell(p, r) {
  let q = r.sgf
  if (!q) return
  if (q.raid) p.tell(TR('sgf.report.raid.' + q.raid).color('gray'))
  if (q.jam) p.tell(TR('sgf.report.jam.' + q.jam).color('gray'))
  if (q.traitor) p.tell(TR('sgf.report.traitor.' + q.traitor).color('gray'))
  if (q.mended) p.tell(TR('sgf.report.mended', q.mended).color('gray'))
}

// ---------- dispositions kept ----------
// Kept as seen from the army: a plan drawn against the north serves against the east, turned a quarter
const SGH_MID = (SGE_WIDE - 1) / 2
function sghTurn(x, z, quarters) {
  let dx = x - SGH_MID, dz = z - SGH_MID
  for (let i = 0; i < (quarters % 4 + 4) % 4; i++) { let t = dx; dx = -dz; dz = t }
  return [Math.round(dx + SGH_MID), Math.round(dz + SGH_MID)]
}
const sghPlans = s => frontJson(s, 'dune_siege_plans', {})
function sghSave(s, p, n) {
  let st = sghBuilding(s, p)
  if (!st) return false
  if (!st.posts.length) return sghNo(p, 'empty')
  const low = sgeMem.ground.low
  const keep = q => { let c = sghTurn(q[0], q[2], -st.side); return [c[0], q[1] - low[sgeAt(q[0], q[2])], c[1]] }
  let all = sghPlans(s), mine = all[frontId(p)] || (all[frontId(p)] = {})
  mine[n] = { posts: st.posts.map(q => keep(q).concat([q[3] || 'wall'])), stores: (st.stores || []).map(q => q ? keep(q) : null) }
  frontKeep(s, 'dune_siege_plans', all)
  p.tell(TR('sgf.plan.saved', n, st.posts.length).color('green'))
  return true
}
function sghUse(s, p, n) {
  let st = sghBuilding(s, p)
  if (!st) return false
  if (String(p.level.dimension) != FRONT_DIM || frontFar(p, sgeMid(st).x, sgeMid(st).z) > SGE_AT_HAND) return sgeNo(p, 'far')
  let plan = (sghPlans(s)[frontId(p)] || {})[n]
  if (!plan) return sghNo(p, 'noplan', n)
  const low = sgeMem.ground.low, m = sgeMap(low, sgeWalls(st))
  // those posted now go home first, as with unpost
  if (st.posts.length) {
    if (!st.fought) fieldGive(s, st.owner, 'dune:solari', st.posts.length * SGE_HIRE, 'back.siege_hold')
    st.posts.forEach(q => sghFired(st, q))
    st.posts = []
  }
  let placed = 0
  plan.posts.forEach(q => {
    let c = sghTurn(q[0], q[2], st.side), x = c[0], z = c[1]
    if (!sgeInPlot(x, z) || st.posts.length >= SGE_POSTS || st.posts.some(o => o[0] == x && o[2] == z)) return
    let y = low[sgeAt(x, z)] + q[1]
    if (!sgeStand(m, sgeAt(x, z), y) || dvCount(p, 'dune:solari') < SGE_HIRE) return
    dvTake(p, 'dune:solari', SGE_HIRE, 'siege_hold')
    let at = [x, y, z]
    sghHired(st, at)
    at[3] = q[3]
    st.posts.push(at)
    placed++
  })
  plan.stores.forEach((q, k) => {
    if (!q) return
    let c = sghTurn(q[0], q[2], st.side)
    if (sgeInPlot(c[0], c[1]) && !sgeInHeart(c[0], c[1]) && sgeStand(m, sgeAt(c[0], c[1]), low[sgeAt(c[0], c[1])] + q[1])) st.stores[k] = [c[0], low[sgeAt(c[0], c[1])] + q[1], c[1]]
  })
  sgePut(s)
  p.tell(TR('sgf.plan.used', n, placed, plan.posts.length).color(placed < plan.posts.length ? 'yellow' : 'green'))
  return true
}
function sghList(s, p) {
  let mine = sghPlans(s)[frontId(p)] || {}
  for (let n = 1; n <= SGH_SLOTS; n++) {
    p.tell(mine[n] ? TR('sgf.plan.slot', n, mine[n].posts.length).color('aqua') : TR('sgf.plan.free', n).color('gray'))
    let row = [[TO('csl.do.plan_save', n), '/dune_siege plan save ' + n]]
    if (mine[n]) row.unshift([TO('csl.do.plan_use', n), '/dune_siege plan use ' + n])
    dvPick(s, p, row)
  }
}

// ---------- the card and the commands ----------
const sghButton = (parts, key, color, cmd) => { if (parts.length) parts.push(' '); parts.push(dvButton('sgf.button.' + key, color, '/dune_siege ' + cmd)) }
function sghCard(s, p, st, parts) {
  if (!sgeMine(st, p)) return
  if (st.phase == 'build') {
    if (sghHeld(st)) p.tell(TR('sgf.yard', sghHeld(st), SGH_YARD).color('gray'))
    if (typeof sgwCard == 'function') sgwCard(s, p, st, parts)
    sghButton(parts, 'stock', 'aqua', 'stock')
    sghButton(parts, 'plans', 'gray', 'plan list')
  } else if (st.phase == 'assault') SGH_ORDERS.forEach(o => sghButton(parts, o, 'aqua', 'order ' + o))
}
function sghCommands(root, C, e, later) {
  const I = e.arguments.INTEGER
  root = root.then(C.literal('stock').executes(later(sghStock)))
  let order = C.literal('order'), run = C.literal('messenger'), duty = C.literal('duty'), plan = C.literal('plan').then(C.literal('list').executes(later(sghList)))
  SGH_ORDERS.forEach(o => {
    order = order.then(C.literal(o).executes(later((s, p) => sghOrder(s, p, o))))
    run = run.then(C.literal(o).executes(later((s, p) => sghMessenger(s, p, o))))
  })
  Array.from(['wall', 'mason']).forEach(d => { duty = duty.then(C.literal(d).executes(later((s, p) => sghDuty(s, p, d)))) })
  Array.from([['save', sghSave], ['use', sghUse]]).forEach(q => {
    let one = C.literal(q[0])
    // an array, not a counting loop: Rhino gives every closure of a loop the same variable
    Array.from(['1', '2', '3']).forEach(n => { one = one.then(C.literal(n).executes(later((s, p) => q[1](s, p, Number(n))))) })
    plan = plan.then(one)
  })
  root = root.then(order).then(run).then(duty).then(plan)
  if (typeof sgwCommands == 'function') root = sgwCommands(root, C, I, e, later)
  return root
}
