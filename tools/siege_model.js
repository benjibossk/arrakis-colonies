// A rough model of an assault, for tools/test_siege.js: the men follow the very orders of dune_siege_engine.js, on the very
// ground, and shoot when nothing stands between them. It sorts the defences from one another; it does not say how a real
// fight ends. Its figures come from Troop.java and Soldier.java. The share of shots that hit (HIT: a guard, HIT_MEN: an
// enemy) and the blows were set on 16 assaults played on a server, 11 and 18 men: seconds with the enemy ahead in the heart,
// guards lost and length of the fight. The walking speed was not measured.
const SPEED = 3, REACH = 18, SHOT = 1.9, HIT = 0.4, HIT_MEN = 0.3, PATH = 28, BLADE = 2
const ARROW = armor => 3.9 * (1 - armor * 0.04)
const KIND = { harkonnen_trooper: [24, 4], harkonnen_rifleman: [20, 2], atreides_trooper: [24, 4] }

function random(seed) { return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 } }

// E: the names of the engine. low: the ground. opts: { doctrine, side, n, seed, design, house }
function play(E, low, opts) {
  const rnd = random(opts.seed || 1), side = opts.side || 0
  const d = typeof opts.design == 'string' ? E.sgeDesign(opts.design, side) : opts.design
  const blocks = []
  d.cells.forEach(c => { for (let h = 0; h < c[2]; h++) blocks.push([c[0], low[E.sgeAt(c[0], c[1])] + h, c[1], 1]) })
  const guards = d.posts.slice(0, opts.posts === undefined ? 12 : opts.posts).map((p, i) => ({ i: i, x: p[0] + 0.5, z: p[1] + 0.5, y: low[E.sgeAt(p[0], p[1])] + p[2], hp: E.SGE_GUARD.health, armor: E.SGE_GUARD.armor, wait: rnd() * SHOT }))
  let m = E.sgeMap(low, blocks), heart = E.sgeHeartOf(low)
  const walk0 = E.sgeField(m, heart, false), shut = !E.sgeMuster(walk0, side)
  const muster = shut ? null : E.sgeMuster(E.sgeHas(opts.doctrine, 'sappers') ? E.sgeField(m, heart, true) : walk0, side)
  if (!muster) return { end: 'shut', blocks: blocks }
  const secret = E.sgeSecret(opts.num || (opts.seed || 1) * 7919, side)
  const stores = E.SGE_STORE_AT.map(q => [q[0], low[E.sgeAt(q[0], q[1])], q[1]])
  const run = E.sgeBegin(opts.doctrine, side, muster, { stores: stores, first: secret.first })
  const army = E.sgeArmy(opts.house || 'harkonnen', opts.n || 12, opts.doctrine)
  run.steps = muster.steps
  const ranks = E.sgeRanks(walk0, muster, army.length)
  const put = (a, i) => {
    let c = a.crew ? E.sgeGunPost(walk0, muster, side, secret.lane, i % E.SGE_CREW) : ranks[i]
    if (a.knife) { let other = E.sgeMuster(walk0, secret.knife); if (other) c = E.sgeRanks(walk0, other, E.SGE_KNIVES)[i % E.SGE_KNIVES] || other }
    return Object.assign({ id: i, x: c.x + 0.5, y: c.y, z: c.z + 0.5, hp: KIND[a.type][0], armor: KIND[a.type][1], wait: rnd() * SHOT }, a)
  }
  let all = army.map(put), men = all.filter(a => !a.air && a.wave == 0), reserve = all.filter(a => a.air || a.wave > 0)
  run.left = reserve.length
  let plan = E.sgePlan(run, m), gaps = E.sgeGaps(m, walk0, muster), cache = {}, removed = [], orders = [], sapped = men.some(a => a.sap)
  const clear = (a, b) => {
    let ax = a.x, ay = a.y + 1.6, az = a.z, dx = b.x - ax, dy = b.y + 1.2 - ay, dz = b.z - az, n = Math.ceil(Math.hypot(dx, dy, dz) * 3)
    for (let i = 1; i < n; i++) {
      let x = Math.floor(ax + dx * i / n), y = Math.floor(ay + dy * i / n), z = Math.floor(az + dz * i / n)
      if (x < 0 || z < 0 || x >= E.SGE_WIDE || z >= E.SGE_WIDE) continue
      if (E.sgeFull(m, E.sgeAt(x, z), y)) return false
    }
    return true
  }
  const shoot = (who, at, dt) => {
    who.wait -= dt
    if (who.wait > 0) return
    let best = null, far = REACH
    at.forEach(b => { if (b.hp <= 0) return; let o = Math.hypot(b.x - who.x, b.z - who.z); if (o < far && clear(who, b)) { far = o; best = b } })
    if (!best) return
    who.wait = SHOT
    if (who.i !== undefined) run.used[who.i] = true
    if (rnd() < (who.i === undefined ? HIT_MEN : HIT)) best.hp -= ARROW(best.armor)
  }
  const pathOf = a => {
    let key = run.gen + ':' + a.to.join(',')
    if (!cache[key]) cache[key] = E.sgeField(m, { x: a.to[0], y: a.to[1], z: a.to[2] }, false, PATH)
    let k = E.sgeNode(cache[key], a.x, a.y, a.z)
    return k < 0 ? [] : E.sgeRoad(cache[key], k).slice(0, PATH + 1)
  }
  for (;;) {
    let now = E.sgeOrders(run, plan, men)
    orders.push(now)
    now.forEach(o => { let a = men.find(b => b.id == o.id); a.path = null })
    for (let part = 0; part < 4; part++) {
      men.forEach(a => {
        if (!a.to) return
        if (!a.path || !a.path.length) a.path = pathOf(a).slice(1)
        for (let go = SPEED / 4; go > 0 && a.path.length;) {
          let c = E.sgeOf(m, a.path[0]), o = Math.hypot(c.x + 0.5 - a.x, c.z + 0.5 - a.z)
          let f = Math.min(1, go / Math.max(o, 0.01))
          a.x += (c.x + 0.5 - a.x) * f; a.z += (c.z + 0.5 - a.z) * f
          go -= o
          if (f >= 1) { a.y = c.y; a.path.shift() }
        }
      })
      guards.filter(g => g.hp > 0).forEach(g => shoot(g, men, 0.25))
      men.filter(a => a.gun && a.hp > 0).forEach(a => shoot(a, guards, 0.25))
    }
    // the troopers strike whoever stands on their level, close by
    men.filter(a => !a.gun && a.hp > 0).forEach(a => {
      let g = guards.find(q => q.hp > 0 && Math.abs(q.y - a.y) < 1.5 && Math.hypot(q.x - a.x, q.z - a.z) < (a.in ? 8 : 2.5))
      if (g) g.hp -= BLADE * (1 - g.armor * 0.04)
    })
    run.dead += men.filter(a => a.hp <= 0).length
    men = men.filter(a => a.hp > 0)
    guards.forEach(g => { if (g.hp <= 0 && run.lost.indexOf(g.i) < 0) run.lost.push(g.i) })
    const living = () => guards.filter(g => g.hp > 0)
    let come = E.sgeComing(run, reserve, men.length)
    if (come.length) {
      let drop = come.filter(a => a.air), spots = drop.length ? E.sgeLanding(m, living(), secret.quad, drop.length) : []
      drop.forEach((a, i) => { if (spots[i]) Object.assign(a, { x: spots[i].x + 0.5, y: spots[i].y, z: spots[i].z + 0.5, via: 'air:' + E.sgeSide(spots[i].x, spots[i].z) }) })
      men = men.concat(come)
      run.gen++
    }
    E.sgeClimb(run, m, plan.dig, men, living()).forEach(q => { let a = men.find(b => b.id == q.id); Object.assign(a, { x: q.to.x + 0.5, y: q.to.y, z: q.to.z + 0.5, path: null }) })
    let shell = E.sgeShell(run, m, men)
    if (shell) {
      removed.push(shell.cells)
      shell.cells.forEach(b => { delete m.mine[E.sgeAt(b[0], b[2])][b[1]] })
      living().forEach(g => { if (Math.hypot(g.x - shell.at[0] - 0.5, g.z - shell.at[2] - 0.5) <= E.SGE_SPLASH) g.hp -= E.SGE_SHELL_HURT })
      plan = E.sgePlan(run, m); cache = {}
    }
    let gens = run.gen
    let gone = E.sgeSap(run, m, men)
    if (gone) {
      removed.push(gone)
      gone.forEach(b => { delete m.mine[E.sgeAt(b[0], b[2])][b[1]] })
      plan = E.sgePlan(run, m); cache = {}
    }
    if (sapped && run.charges > 0 && !men.some(a => a.sap)) { run.charges = 0; run.gen++; plan = E.sgePlan(run, m) }
    let burnt = run.burnt.filter(x => x).length, end = E.sgeSecond(run, men, living(), gaps)
    if (!end && run.burnt.filter(x => x).length != burnt) { plan = E.sgePlan(run, m); cache = {} }
    if (end) return { end: end, run: run, blocks: blocks, removed: removed, orders: orders, left: men.length + reserve.length, guards: guards, muster: muster,
      report: E.sgeReport(run, end, blocks, guards.length, men.length + reserve.length) }
  }
}
module.exports = { play: play }
