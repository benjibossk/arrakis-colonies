// The six aims of a front, without a single game call (tested by tools/test_sixfronts.js).
// docs/LIVING_STORY.md, section 9.12. attack stays the battle of dune_front_engine.js; the five others are here.
// f.aim is saved with the operation; an operation without it (an older save) is an attack.
// A battle is one object (sixBegin) fed with what the game sees, once a second (sixStep). It only lives in memory.

const SIX_AIMS = ['attack', 'hold', 'harvest', 'sabotage', 'ambush', 'evacuate']
const SIX_OWN = ['hold', 'harvest', 'evacuate']  // fought on a land of the House, not on one of the enemy
const SIX_NEEDS = {                              // share of the usual stock
  hold: { bread: 1, water: 1, powder: 1, sheet: 1 },
  harvest: { bread: 0.75, water: 1.5, powder: 1, sheet: 0.5 },
  sabotage: { bread: 0.25, water: 0.25, powder: 1, sheet: 0 },
  ambush: { bread: 0.25, water: 0.5, powder: 1, sheet: 0 },
  evacuate: { bread: 1.5, water: 1.5, powder: 0.5, sheet: 0.25 }
}
const SIX_WORTH = { hold: 1, harvest: 1, sabotage: 0.6, ambush: 0.7, evacuate: 1 } // share of the usual solari
const SIX_LONGEST = 900, SIX_SEEN = 60
const SIX_HOLD = { first: 30, every: 80, times: 6, warn: 25, long: 500, men: [3, 3, 4, 4, 4, 5] }
const SIX_LOAD = { least: 60, first: 40, every: 65, men: 3, worm: 300, sign: 75, decoy: 120, lift: 20 }
const SIX_SAB = { targets: 3, enough: 2, plant: 8, sentries: 5, alarm: 60, guard: 6, away: 40, sight: 24 }
const SIX_AMB = { carts: 3, enough: 2, gap: 14, road: 112, speed: 1.5, fast: 2.2, escort: 4, bar: 25, jam: 20, take: 8, long: 420 }
const SIX_EVA = { group: 4, first: 25, every: 45, men: 3, way: 64, seats: 2, back: 75, long: 480 } // the carryall: groups a flight, seconds between two

const sixOn = f => !!f && !!f.aim && f.aim != 'attack'
const sixAim = f => (f && f.aim) || 'attack'
// a number that is always the same for the same operation: a forecast and a reload must agree
function sixDice(f, k) {
  let n = (f.id * 7919 + k * 104729 + f.land.length * 31) % 99991
  return (n * 48271 + 11) % 65537
}
const sixMen = (base, b, diff) => Math.max(1, Math.round(base * frontScale(b).waves * FRONT_DIFFICULTY[diff]))

// ---------- the choice ----------
function sixFoeOf(st, house) {
  const friends = (st.leadFriends || {})[house] || []
  return warFoes(st, house).filter(h => FRONT_FOES[h] && h != house && friends.indexOf(h) < 0)
    .sort((a, b) => st.pool[b] - st.pool[a])[0] || ''
}
// What the war asks for, for each aim: { score, land, foe, why }. No dice: the same war gives the same answer.
function sixScores(st, house, land) {
  const out = {}, own = warLandsOf(st, house), foe = sixFoeOf(st, house), men = st.men[land], them = st.own[land]
  const cut = (v, n) => Math.max(-n, Math.min(n, v))
  if (land) {
    let weak = men < 10
    out.attack = { score: 8 + cut((12 - men) * 0.4, 4) + cut((st.pool[house] - st.pool[them]) * 0.15, 3), land: land, foe: them, why: weak ? 'attack_weak' : 'attack_rich' }
    out.sabotage = { score: 4.5 + WAR_LANDS[land].wall * 2 + cut((men - 12) * 0.3, 4), land: land, foe: them, why: 'sabotage' }
    out.ambush = { score: 7.5 + cut((st.pool[them] - st.pool[house]) * 0.25, 4), land: land, foe: them, why: 'ambush' }
  }
  if (!foe || own.length < 2) return out
  const by = (list, note) => list.slice().sort((a, b) => note(b) - note(a))[0]
  const worst = by(own, l => WAR_LANDS[l].spice - st.men[l] * 0.4)
  out.hold = { score: 7 + cut((st.pool[foe] - st.men[worst]) * 0.2, 4), land: worst, foe: foe, why: 'hold' }
  const field = by(own, l => WAR_LANDS[l].spice)
  if (WAR_LANDS[field].spice >= 4) out.harvest = { score: 6 + WAR_LANDS[field].spice * 0.4 + cut((40 - st.aim[house]) * 0.05, 2), land: field, foe: foe, why: 'harvest' }
  const lost = by(own, l => -st.men[l] - WAR_LANDS[l].wall)
  if (own.length >= 3) out.evacuate = { score: 7.5 + cut((12 - st.men[lost]) * 0.5, 4), land: lost, foe: foe, why: 'evacuate' }
  return out
}
// Why the war gives this House no such aim: [text key, figures...], or null when it can be given
function sixWhyNot(st, house, land, aim) {
  if (sixScores(st, house, land)[aim]) return null
  if (SIX_OWN.indexOf(aim) < 0) return ['sf_op_no']
  const held = warLandsOf(st, house).length, need = aim == 'evacuate' ? 3 : 2
  if (held < need) return ['sf_op_no_lands', need, held]
  if (!sixFoeOf(st, house)) return ['sf_op_no_foe']
  return ['sf_op_no_spice']
}
// The aims of the last operations weigh on the choice: never the same twice running, the forgotten ones come back
function sixChoose(st, house, land) {
  const all = sixScores(st, house, land), past = st.frontAims || []
  let best = null
  SIX_AIMS.filter(a => all[a]).forEach(a => {
    let ago = past.length - past.lastIndexOf(a) // 1: the last one
    if (past.indexOf(a) < 0) ago = 6
    if (ago == 1) return
    let note = all[a].score + Math.min(6, ago) * 1.5
    if (!best || note > best.note) best = { aim: a, note: note, land: all[a].land, foe: all[a].foe, why: all[a].why }
  })
  return best
}
// Turns the operation frontStart just made into the one that was chosen
function sixApply(st, pick) {
  const f = st.front, a = pick.aim
  f.aim = a
  f.why = pick.why
  f.foe = pick.foe
  f.land = pick.land
  st.frontAims = (st.frontAims || []).concat([a]).slice(-6)
  if (a != 'attack') sixNeeds(f, a)
  if (typeof wgDraw == 'function') wgDraw(st) // the war goods that serve this aim: dune_wargoods_engine.js
  return f
}
function sixNeeds(f, a) {
  f.worth = SIX_WORTH[a]
  f.posts = a == 'sabotage' || a == 'ambush' ? 0 : a == 'evacuate' ? 2 : f.posts
  f.over = {}
  Object.keys(f.need).filter(k => SIX_NEEDS[a][k] !== undefined).forEach(k => {
    f.need[k] = Math.round(f.need[k] * SIX_NEEDS[a][k])
    // what the last front left and this one has no use for waits for the next one
    let more = f.have[k] - Math.floor(f.need[k] / 2)
    if (more > 0) { f.over[k] = more; f.have[k] -= more }
  })
}
// A harvest that found no ground for its machine becomes a defence of the same land, before the battle
function sixTurn(st) {
  const f = st.front
  f.aim = 'hold'
  f.why = 'hold'
  st.frontAims = (st.frontAims || []).slice(0, -1).concat(['hold'])
  return f
}
// frontStart with an aim; without one it is chosen
function sixStart(st, house, land, n, diff) {
  const pick = sixChoose(st, house, land)
  if (!pick) return null
  frontStart(st, house, pick.land, n, diff, true)
  return sixApply(st, pick)
}

// ---------- what the end changes in the war ----------
// true when the aim is not an attack: frontClose then leaves the land alone
function sixClose(st, f, result) {
  Object.keys(f.over || {}).forEach(k => { st.frontStock[k] = (st.frontStock[k] || 0) + f.over[k] })
  if (!sixOn(f)) return false
  const h = f.house, foe = f.foe, l = f.land
  const pool = (k, n) => { st.pool[k] = Math.max(0, Math.min(WAR_CAP, st.pool[k] + n)) }
  const men = n => { st.men[l] = Math.max(0, Math.min(WAR_CAP, Math.round(n))) }
  // never the last land of a House, nor a land that changed hands meanwhile
  const falls = () => { if (st.own[l] == h && warLandsOf(st, h).length >= 2) { warTake(st, l, foe); men(8) } }
  const won = result == 'won'
  if (result == 'off') return true
  if (f.aim == 'hold') {
    if (won) { men(st.men[l] + 6); pool(foe, -4); warAim(st, h, 2); warAim(st, foe, -1) }
    else if (result == 'lost') { falls(); warAim(st, foe, 1) }
    else men(st.men[l] / 2)
  } else if (f.aim == 'harvest') {
    if (won) { pool(h, Math.round((f.gain || SIX_LOAD.least) / 25)); warAim(st, h, 3) }
    else warAim(st, h, result == 'lost' ? -2 : -1)
  } else if (f.aim == 'sabotage') {
    if (won) { if (st.own[l] == foe) men(st.men[l] / 2); pool(foe, -3); warAim(st, foe, -1) }
    else if (result == 'lost') pool(h, -1)
  } else if (f.aim == 'ambush') {
    if (won) { pool(foe, -5); pool(h, 2); warAim(st, h, 1) }
    else if (result == 'lost') pool(h, -1)
  } else {
    // the land is given up either way: what counts is who walks out of it
    if (won) { if (st.own[l] == h) men(4); pool(h, 4); warAim(st, h, 2) }
    else if (result == 'lost') { falls(); pool(h, -4) }
    else men(st.men[l] / 2)
  }
  return true
}

// ---------- the ground ----------
// site: { x, z, dx, dz }, the depot and the side of the enemy. Everything stays within 150 blocks of the depot,
// and the site is 250 blocks away from every colony.
function sixPlan(aim, site, posts) {
  const at = (ahead, side) => ({ x: site.x + site.dx * ahead - site.dz * side, z: site.z + site.dz * ahead + site.dx * side })
  const p = { posts: [], from: [], camp: at(80, 0), wait: at(-4, 0) }
  if (aim == 'hold') {
    let sides = posts == 2 ? [[12, 24], [12, -24]] : [[24, 0], [0, 26], [0, -26], [-24, 0]].slice(0, posts)
    sides.forEach(q => { p.posts.push(at(q[0], q[1])); p.from.push(at(q[0] * 2.4, q[1] * 2.4)) })
  } else if (aim == 'harvest') {
    // the machine lies along z whatever the site (27 x 54): its sides are those of the world
    let c = site.rig || at(-84, 0)
    p.rig = c
    p.posts = [[21, 0], [-21, 0], [0, 35], [0, -35]].slice(0, posts).map(q => ({ x: c.x + q[0], z: c.z + q[1] }))
    p.from = [[56, 0], [-56, 0], [0, 62], [0, -62]].slice(0, posts).map(q => ({ x: c.x + q[0], z: c.z + q[1] }))
  } else if (aim == 'sabotage') {
    p.targets = [at(94, 0), at(76, 18), at(76, -18)]
    p.sentries = [at(88, 6), at(70, 14), at(70, -14), at(84, -10), at(98, 10), at(64, 0), at(80, 26), at(80, -26)]
    p.from = [at(112, 0)]
  } else if (aim == 'ambush') {
    p.road = [at(80, -SIX_AMB.road / 2), at(80, SIX_AMB.road / 2)]
  } else if (aim == 'evacuate') {
    p.posts = [at(18, 14), at(18, -14)]
    p.from = [at(70, 24), at(70, -24), at(-34, 56)] // the third one cuts the way out
    p.wait = at(-6, 0)
    p.safe = at(-6 - SIX_EVA.way, 0)
  }
  return p
}
// The box of ground the battle needs: [x1, z1, x2, z2]
function sixBox(p, site) {
  let pts = [{ x: site.x, z: site.z }, p.wait].concat(p.posts, p.from, p.targets || [], p.sentries || [], p.road || [])
  if (p.rig) pts = pts.concat([{ x: p.rig.x - 26, z: p.rig.z - 39 }, { x: p.rig.x + 26, z: p.rig.z + 39 }])
  if (p.safe) pts.push(p.safe)
  const xs = pts.map(q => q.x), zs = pts.map(q => q.z), m = 12
  return [Math.min.apply(null, xs) - m, Math.min.apply(null, zs) - m, Math.max.apply(null, xs) + m, Math.max.apply(null, zs) + m].map(Math.floor)
}
const sixRoadAt = (p, d) => {
  const t = Math.max(0, Math.min(1, d / SIX_AMB.road)), a = p.road[0], b = p.road[1]
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }
}
const sixWalkAt = (p, d) => {
  const t = Math.max(0, Math.min(1, d / SIX_EVA.way))
  return { x: p.wait.x + (p.safe.x - p.wait.x) * t, z: p.wait.z + (p.safe.z - p.wait.z) * t }
}
// How much one sentry notices of someone in a second. d: blocks; sees: nothing solid between the two
function sixNotice(d, sneaking, sees) {
  if (!sees || d > SIX_SAB.sight) return 0
  return (d < 4 ? 30 : 14 * (1 - d / (SIX_SAB.sight + 4))) * (sneaking ? 0.25 : 1)
}

// ---------- the battle ----------
// The side each assault comes from; never the same twice running
function sixLanes(f, times, lanes) {
  const out = []
  for (let k = 0; k < times; k++) {
    let l = sixDice(f, k) % lanes
    if (k && l == out[k - 1]) l = (l + 1) % lanes
    out.push(l)
  }
  return out
}
const sixGroups = b => b >= 7 ? 8 : b >= 3 ? 6 : 5
function sixBegin(f, b) {
  const x = { aim: f.aim, b: b, t: 0, seen: 0, end: '', k: 0 }
  if (f.aim == 'hold') { x.breach = 0; x.lanes = sixLanes(f, SIX_HOLD.times, f.posts) }
  if (f.aim == 'harvest') { x.load = 0; x.hull = 100; x.worm = SIX_LOAD.worm + sixDice(f, 1) % 50; x.decoy = 0; x.lift = -1; x.lanes = sixLanes(f, 12, f.posts) }
  if (f.aim == 'sabotage') { x.alert = 0; x.set = [false, false, false]; x.wary = false; x.alarm = -1 }
  if (f.aim == 'ambush') {
    x.go = 75 + sixDice(f, 2) % 60
    x.notice = 0
    x.spotted = false
    x.mines = []
    x.carts = [0, 1, 2].map(i => ({ d: -SIX_AMB.gap * i, state: 'wait', stop: 0, take: 0, bar: false, jam: 0 }))
  }
  if (f.aim == 'evacuate') {
    x.cols = []
    for (let i = 0; i < sixGroups(b); i++) x.cols.push({ n: SIX_EVA.group, d: 0, state: 'wait', hurt: 0 })
    x.lost = 0
    x.seats = SIX_EVA.seats
    x.back = 0
    x.lanes = sixLanes(f, 10, 3)
  }
  return x
}
const sixGuards = o => o.guard.reduce((s, n) => s + n, 0)

// o.near: fighters alive around. Each aim reads its own figures, listed above its function. Returns what the game must do:
// { e: 'warn' | 'foes' | 'spend' | ..., lane, n }. x.end is 'won' or 'lost' when it is over.
function sixStep(f, x, o) {
  const out = []
  x.t++
  x.seen = o.near > 0 ? 0 : x.seen + 1
  if (x.seen >= SIX_SEEN || x.t >= SIX_LONGEST) { x.end = 'lost'; return out }
  if (x.aim == 'hold') sixHoldStep(f, x, o, out)
  else if (x.aim == 'harvest') sixHarvestStep(f, x, o, out)
  else if (x.aim == 'sabotage') sixSabotageStep(f, x, o, out)
  else if (x.aim == 'ambush') sixAmbushStep(f, x, o, out)
  else sixEvacuateStep(f, x, o, out)
  return out
}
// guard, foes, works: at each post, our soldiers, their soldiers, and the walls players built there (0 to 1)
function sixHoldStep(f, x, o, out) {
  const H = SIX_HOLD, at = H.first + H.every * x.k
  if (x.k < H.times) {
    if (x.t == at - H.warn) out.push({ e: 'warn', lane: x.lanes[x.k] })
    if (x.t == at) {
      out.push({ e: 'foes', lane: x.lanes[x.k], n: sixMen(H.men[x.k], x.b, f.diff) })
      if (x.k % 2 == 0) out.push({ e: 'spend' })
      x.k++
    }
  }
  let rise = 0
  if (sixGuards(o) == 0) rise = 1 // nobody holds the line
  o.foes.forEach((n, i) => { if (n > 0 && !(o.guard[i] > 0)) rise += 2 * (1 - 0.5 * o.works[i]) })
  x.breach = Math.max(0, x.breach + (rise || (o.foes.some(n => n > 0) ? 0 : -0.5)))
  if (x.breach >= 100) x.end = 'lost'
  else if (x.t >= H.long && sixGuards(o) > 0) x.end = 'won'
}
// guard, foes: at each side of the machine; thump: a thumper beats far enough; lift: a player asked for the carryall
function sixHarvestStep(f, x, o, out) {
  const L = SIX_LOAD, guards = sixGuards(o), foes = o.foes.reduce((s, n) => s + n, 0)
  if (x.t == L.first + L.every * x.k && x.k < x.lanes.length) {
    out.push({ e: 'foes', lane: x.lanes[x.k], n: sixMen(L.men, x.b, f.diff) })
    if (x.k == 0 || x.k == 2 || x.k == 4) out.push({ e: 'spend' })
    x.k++
  }
  if (o.thump && x.decoy < L.decoy && x.worm - x.t > L.sign) { x.decoy++; x.worm++ }
  if (x.worm - x.t == L.sign) out.push({ e: 'sign', n: L.sign })
  if (x.lift < 0) x.load = Math.min(100, x.load + (guards >= 5 ? 0.34 : guards >= 2 ? 0.23 : 0) * (foes ? 0.5 : 1))
  let hurt = 0
  o.foes.forEach((n, i) => { hurt += n * (o.guard[i] > 0 ? 0.12 : 0.5) })
  x.hull -= Math.min(2.5, hurt)
  if (x.hull <= 0) { x.end = 'lost'; x.how = 'hull'; return }
  if (x.lift < 0 && (x.load >= 100 || (o.lift && x.load >= L.least))) { x.lift = L.lift; out.push({ e: 'lift' }) }
  else if (x.lift > 0 && !(foes > 0 && guards == 0)) x.lift--
  if (x.lift == 0) { x.end = 'won'; x.gain = Math.floor(x.load); return }
  if (x.t >= x.worm) { x.end = 'lost'; x.how = 'worm'; out.push({ e: 'worm' }) }
}
// notice: sum of sixNotice; killed: sentries lost this second; away: every fighter is far from the camp; feint: our
// soldiers fight in sight of the camp but not in it
function sixSabotageStep(f, x, o, out) {
  const S = SIX_SAB
  if (x.t == 1) out.push({ e: 'sentries', n: Math.min(8, sixMen(S.sentries, x.b, f.diff)) })
  if (x.alarm < 0) {
    let up = Math.min(14, o.notice) * (o.feint ? 0.4 : 1) + o.killed * 8
    x.alert = Math.max(0, Math.min(100, x.alert + (up || -1.5)))
    if (x.alert >= 50 && !x.wary) { x.wary = true; out.push({ e: 'wary' }) }
    if (x.alert < 20) x.wary = false
    if (x.alert >= 100) { x.alarm = S.alarm; out.push({ e: 'alarm' }, { e: 'foes', lane: 0, n: sixMen(S.guard, x.b, f.diff) }) }
  } else x.alarm--
  const set = x.set.filter(v => v).length
  if (set >= S.enough && o.near > 0 && o.away) { x.end = 'won'; out.push({ e: 'boom' }) }
  else if (x.alarm == 0) x.end = 'lost'
}
// The charges the powder of the depot gives when the group leaves: three with all of it. It is used up.
function sixCharges(f) {
  if (f.aim != 'sabotage' && f.aim != 'ambush') return 0
  const n = f.need.powder ? Math.floor(3 * f.have.powder / f.need.powder + 1e-9) : 3
  f.have.powder = 0
  return n
}
// A charge is in place: it is heard
function sixSet(x, i) {
  if (x.set[i]) return false
  x.set[i] = true
  if (x.alarm < 0) x.alert = Math.min(99, x.alert + 10)
  return true
}
// notice: as above; bar: something built stands before the cart; guard: its escort; grab: one of ours is at the cart
function sixAmbushStep(f, x, o, out) {
  const A = SIX_AMB
  if (x.t < x.go) return
  if (x.t == x.go) {
    x.carts.forEach(c => { c.state = 'roll' })
    let n = sixMen(A.escort, x.b, f.diff)
    out.push({ e: 'convoy', n: n })
    return
  }
  const early = !x.carts.some(c => c.state == 'halt' || c.state == 'taken')
  x.notice = early ? Math.max(0, x.notice + (Math.min(20, o.notice) || -2)) : 0
  if (!x.spotted && x.notice >= 100) { x.spotted = true; out.push({ e: 'spotted', n: sixMen(A.escort, x.b, f.diff) }) }
  x.carts.forEach((c, i) => {
    if (c.state == 'taken' || c.state == 'gone') return
    if (x.t > x.go + 5 && o.guard[i] == 0 && c.state == 'roll' && c.d > 0) { c.state = 'halt'; out.push({ e: 'halt', cart: i }) } // nobody left to drive on
    if (c.state == 'roll') {
      let ahead = x.carts.filter((q, j) => j < i && q.state != 'gone' && q.state != 'roll' && q.d - c.d > 0 && q.d - c.d < 9)[0]
      if (o.bar[i] && c.stop < A.bar) { c.stop++; return }
      if (ahead && c.jam < A.jam) { c.jam++; return } // then it drives around
      let was = c.d
      c.d += x.spotted ? A.fast : A.speed
      let mine = x.mines.filter(m => m > was && m <= c.d)[0]
      if (mine !== undefined) {
        x.mines = x.mines.filter(m => m != mine)
        c.state = 'halt'
        out.push({ e: 'mine', cart: i }, { e: 'halt', cart: i })
      } else if (c.d >= A.road) { c.state = 'gone'; out.push({ e: 'gone', cart: i }) }
    }
    if ((c.state == 'halt' || c.stop || c.jam) && o.grab[i] && o.guard[i] == 0) {
      if (++c.take >= A.take) { c.state = 'taken'; out.push({ e: 'taken', cart: i }) }
    } else c.take = 0
  })
  const taken = x.carts.filter(c => c.state == 'taken').length, gone = x.carts.filter(c => c.state == 'gone').length
  if (gone > A.carts - A.enough) x.end = 'lost'
  else if (taken + gone == A.carts) x.end = 'won'
  else if (x.t >= x.go + A.long) x.end = taken >= A.enough ? 'won' : 'lost'
}
// guard, home, works: soldiers, foes and walls around those who wait; esc, foes: around each group; slow: bread or water
// is missing; send: how many groups are asked to start now
const sixSaved = x => x.cols.filter(c => c.state == 'safe').reduce((s, c) => s + c.n, 0)
const sixAsked = x => Math.ceil(x.cols.length * SIX_EVA.group * 2 / 3)
function sixEvacuateStep(f, x, o, out) {
  const E = SIX_EVA
  if (x.k < x.lanes.length && x.t == E.first + E.every * x.k) {
    out.push({ e: 'foes', lane: x.lanes[x.k], n: sixMen(E.men, x.b, f.diff) })
    if (x.k == 0 || x.k == 2 || x.k == 4) out.push({ e: 'spend' })
    x.k++
  }
  if (x.back > 0 && --x.back == 0) { x.seats = E.seats; if (x.cols.some(c => c.state == 'wait')) out.push({ e: 'flight' }) }
  for (let i = 0; i < (o.send || 0) && x.seats > 0; i++) {
    let next = x.cols.filter(c => c.state == 'wait')[0]
    if (next) { next.state = 'walk'; x.seats--; x.back = x.back || E.back; out.push({ e: 'walk', col: x.cols.indexOf(next) }) }
  }
  const fall = (c, n) => {
    c.hurt += n
    while (c.hurt >= 1 && c.n > 0) { c.hurt--; c.n--; x.lost++; out.push({ e: 'fell', col: x.cols.indexOf(c) }) }
    if (c.n == 0) c.state = 'gone'
  }
  const waits = x.cols.filter(c => c.state == 'wait')
  if (waits.length && o.home > 0 && !(o.guard > 0)) fall(waits[waits.length - 1], 0.2 * (1 - 0.5 * o.works))
  x.cols.forEach((c, i) => {
    if (c.state != 'walk') return
    if (o.foes[i] > 0) fall(c, Math.min(3, o.foes[i]) * (o.esc[i] >= 2 ? 0.02 : 0.1))
    if (c.state == 'walk' && o.esc[i] >= 2) c.d += o.slow ? 1 : 1.5
    if (c.state == 'walk' && c.d >= E.way) { c.state = 'safe'; out.push({ e: 'safe', col: i }) }
  })
  const all = x.cols.length * E.group, over = !x.cols.some(c => c.state == 'wait' || c.state == 'walk')
  if (x.lost > all - sixAsked(x)) x.end = 'lost'
  else if (over || x.t >= E.long) x.end = sixSaved(x) >= sixAsked(x) ? 'won' : 'lost'
}

// ---------- the soldiers of the planet ----------
// cap: the limit set for all; live: every soldier, cart and civilian there now; foes: how many of them are the enemy of
// this front. Never more than the limit, so no floor: a battle that lacks room waits.
const sixRoom = (cap, live, foes) => Math.max(0, Math.min(cap - live, FRONT_FOES_ALIVE - foes))
