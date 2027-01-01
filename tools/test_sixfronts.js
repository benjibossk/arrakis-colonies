// Checks the six aims of a front without Minecraft. node tools/test_sixfronts.js [-v]
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const read = f => fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts', f), 'utf8')
const verbose = process.argv.includes('-v'), say = (...a) => { if (verbose) console.log(...a) }
const ctx = vm.createContext({ Math, Object, JSON })
vm.runInContext(['dune_war_engine.js', 'dune_front_engine.js', 'dune_sixfronts_engine.js'].map(read).join(';\n') + `
;this.api = { warNew, warTurn, warForecast, warSeeded, warLandsOf, warTake, WAR_KEYS, WAR_LANDS, WAR_CAP, frontStart, frontClose, frontRewind,
  frontPay, frontAddSquad, frontEmptyPosts, frontMissing, frontLive, frontSpend, frontMen, frontMenOfFoe, FRONT_DAYS, FRONT_FOES_ALIVE,
  SIX_AIMS, SIX_OWN, SIX_LOAD, SIX_SAB, SIX_AMB, SIX_EVA, SIX_HOLD, SIX_SEEN, sixOn, sixAim, sixScores, sixWhyNot, sixChoose, sixApply, sixPlan, sixBox,
  sixNotice, sixBegin, sixStep, sixSet, sixCharges, sixSaved, sixAsked, sixRoom, sixRoadAt, sixWalkAt, sixLanes, sixMen, sixGroups }`, ctx)
const S = ctx.api
const plain = x => JSON.parse(JSON.stringify(x))
const HOUSES = ['atreides', 'harkonnen', 'corrino', 'fremen', 'smugglers']

// ---------- the room on the planet: the soldiers of a council fight are counted like the others ----------
{
  const src = read('dune_sixfronts.js'), from = src.indexOf('function sixLook(s)'), body = src.slice(from, src.indexOf('\n}', from) + 2)
  const men = [['dune_front', 'now', 'dune_front_theirs'], ['dune_battle'], ['dop'], ['dune_field'], ['drd'], ['dco'], ['dco'], ['someone']]
  const list = men.map(t => ({ isAlive: () => true, getTags: () => ({ isEmpty: () => !t.length, contains: k => t.includes(k) }) }))
  const world = vm.createContext({ FRONT_SESSION: 'now', frontLevel: () => ({ getEntities: () => list }) })
  const all = vm.runInContext(body + ';sixLook(null)', world)
  assert.strictEqual(all.live, 7, 'every fighter of the war takes room, those of a council too')
  assert.strictEqual(all.theirs.length, 1)
}
// ---------- a forced aim that the war does not give says why ----------
{
  const st = S.warNew(), lands = Object.keys(S.WAR_LANDS), house = 'harkonnen'
  lands.forEach(l => { st.own[l] = 'corrino' })
  st.own[lands[0]] = st.own[lands[1]] = house
  assert.deepStrictEqual(plain(S.sixWhyNot(st, house, lands[2], 'evacuate')), ['sf_op_no_lands', 3, 2])
  st.own[lands[2]] = house
  const no = S.sixWhyNot(st, house, lands[3], 'evacuate'), given = S.sixScores(st, house, lands[3]).evacuate
  assert.strictEqual(no === null, !!given)
  if (no) assert.strictEqual(no[0], 'sf_op_no_foe')
}
// ---------- the choice comes from the war ----------
// An operation of one aim, on a war that has just begun
function open(aim, n, diff, day) {
  const st = S.warNew()
  if (day) st.day = day
  for (const k of HOUSES) st.aim[k] = 20
  const house = 'harkonnen', all = S.sixScores(st, house, 'arrakeen')
  assert(all[aim], aim)
  S.frontStart(st, house, all[aim].land, n || 1, diff || 'standard')
  S.sixApply(st, Object.assign({ aim }, all[aim]))
  return st
}
{
  const seen = {}, runs = {}
  let total = 0, twice = 0, spells = 0
  for (let seed = 1; seed <= 60; seed++) for (const h of HOUSES) {
    const st = S.warNew(), rnd = S.warSeeded(seed * 7717 + 13), play = S.warSeeded(seed * 311 + 5)
    st.seed = seed
    st.frontHouses = [h]
    st.frontN = 1 + seed % 8
    let last = ''
    for (let d = 0; d < 120; d++) {
      S.warTurn(st, rnd)
      for (const l in S.WAR_LANDS) assert(st.men[l] >= 0 && st.men[l] <= S.WAR_CAP)
      if (!S.frontLive(st)) continue
      const f = st.front
      if (f.day == st.day) {
        total++
        seen[f.aim] = (seen[f.aim] || 0) + 1
        runs[h] = runs[h] || {}
        runs[h][f.aim] = (runs[h][f.aim] || 0) + 1
        if (f.aim == last) twice++
        last = f.aim
        assert(f.why, 'the reason is told')
        assert(f.foe && f.foe != h && f.foe != 'bene_gesserit')
        assert.strictEqual(st.own[f.land] == h, S.SIX_OWN.includes(f.aim), f.aim + ' is fought on the right side')
      }
      const held = HOUSES.map(k => S.warLandsOf(st, k).length)
      if (play() < 0.4) S.frontClose(st, play() < 0.65 ? 'won' : 'lost')
      HOUSES.forEach((k, i) => assert(f.aim == 'attack' || !held[i] || S.warLandsOf(st, k).length, 'a House never loses its last land to a front'))
      if (S.WAR_KEYS.some(k => st.aim[k] >= 100)) { spells++; break }
    }
  }
  say('choice over', total, 'operations', seen, 'ended', spells)
  for (const h of HOUSES) say(' ', h, runs[h])
  assert.strictEqual(twice, 0, 'never the same aim twice running')
  for (const a of S.SIX_AIMS) assert(seen[a] / total > 0.07 && seen[a] / total < 0.3, a + ' ' + seen[a] / total)
}
{ // the war decides: the same war gives the same aim, another one gives another
  const st = S.warNew()
  assert.deepStrictEqual(plain(S.sixChoose(st, 'harkonnen', 'arrakeen')), plain(S.sixChoose(st, 'harkonnen', 'arrakeen')))
  const top = st2 => S.sixChoose(st2, 'harkonnen', 'arrakeen').aim
  const weak = S.warNew(); weak.men.arrakeen = 2; weak.pool.harkonnen = 30
  assert.strictEqual(top(weak), 'attack')
  const wall = S.warNew(); wall.men.arrakeen = 30; wall.pool.harkonnen = 0; wall.pool.atreides = 5
  assert.strictEqual(top(wall), 'sabotage')
  const column = S.warNew(); column.pool.atreides = 40; column.pool.harkonnen = 2; column.pool.corrino = column.pool.fremen = column.pool.smugglers = 0; column.men.arrakeen = 12
  for (const l of S.warLandsOf(column, 'harkonnen')) column.men[l] = 40
  assert.strictEqual(top(column), 'ambush')
  const threat = S.warNew(); for (const k of HOUSES) threat.pool[k] = k == 'harkonnen' ? 10 : 38
  threat.pool.atreides = 10; for (const l of S.warLandsOf(threat, 'harkonnen')) threat.men[l] = 14
  assert.strictEqual(top(threat), 'hold')
  const fall = S.warNew(); fall.men.carthag = 1; fall.pool.harkonnen = 2; fall.pool.atreides = 5; fall.men.imperial_basin = fall.men.funeral_plain = 25; fall.men.arrakeen = 20
  assert.strictEqual(top(fall), 'evacuate')
  assert(['sabotage', 'ambush', 'attack'].includes(S.sixChoose(S.warNew(), 'corrino', 'arrakeen').aim), 'one land left: never put at stake')
  // the forecast of the Mentat is the day that comes
  const real = S.warNew(); real.seed = 4242; real.frontHouses = ['harkonnen']
  const copy = plain(real)
  S.warForecast(real)
  assert.deepStrictEqual(plain(real), copy, 'the forecast changes nothing')
}

// ---------- the ground ----------
for (const aim of S.SIX_AIMS.slice(1)) for (const turn of [0, 0.7, 1.57, 3, 4.4]) for (const n of [1, 4, 8]) {
  const f = open(aim, n).front, site = { x: 1000, z: -2000, dx: Math.cos(turn), dz: Math.sin(turn) }, p = S.sixPlan(aim, site, f.posts)
  assert.strictEqual(p.posts.length, f.posts, aim)
  const far = q => Math.hypot(q.x - site.x, q.z - site.z)
  const all = p.posts.concat(p.from, p.targets || [], p.sentries || [], p.road || [], p.rig || [], p.safe || [], p.wait)
  for (const q of all) assert(far(q) <= 160, aim + ' ' + far(q)) // colonies are 250 away
  const box = S.sixBox(p, site)
  for (const q of all) assert(q.x > box[0] && q.x < box[2] && q.z > box[1] && q.z < box[3])
  if (aim == 'hold' || aim == 'harvest') p.from.forEach((q, i) => {
    const d = p.posts.map(o => Math.hypot(o.x - q.x, o.z - q.z))
    assert.strictEqual(d.indexOf(Math.min(...d)), i, 'the foe reaches its own post first')
  })
  if (p.rig) assert(Math.hypot(p.rig.x - site.x, p.rig.z - site.z) - 34 > 40, 'the machine is off the depot')
}
for (const f of [open('hold', 4).front, open('hold', 1).front]) for (let i = 1; i < 40; i++) {
  const l = S.sixLanes({ id: i, land: f.land }, 6, f.posts)
  for (let k = 1; k < 6; k++) assert(l[k] != l[k - 1])
}
assert.strictEqual(S.sixNotice(30, false, true), 0)
assert.strictEqual(S.sixNotice(5, true, false), 0, 'a wall hides')
assert(S.sixNotice(10, true, true) < S.sixNotice(10, false, true) / 3)
assert(S.sixNotice(3, true, true) > S.sixNotice(10, true, true))
// never more than the limit set for the planet
for (let cap = 0; cap <= 120; cap += 10) for (let live = 0; live <= 130; live += 7) for (let foes = 0; foes <= 24; foes += 6) {
  const r = S.sixRoom(cap, live, foes)
  assert(r >= 0 && (r == 0 || (live + r <= cap && foes + r <= S.FRONT_FOES_ALIVE)))
}

// ---------- the battles, played by numbers ----------
// how: men (soldiers who came), stock (0 to 1), works (0 to 1), skill, scout, sneak, plan (aim of the players)
// The hits are those of a soldier against a soldier; bread and powder missing cost as in dune_front.js.
function fight(aim, b, how, seed, opt) {
  opt = opt || {}
  const st = open(aim, opt.n || b, opt.diff), f = st.front, x = S.sixBegin(f, b), rnd = S.warSeeded(seed * 7907 + 17)
  const site = { x: 0, z: 0, dx: 1, dz: 0 }, plan = S.sixPlan(aim, site, f.posts)
  Object.keys(f.need).forEach(k => { f.have[k] = Math.round(f.need[k] * how.stock) })
  const charges = S.sixCharges(f)
  for (let left = how.men; left > 0; left -= 3) S.frontAddSquad(f, 'p', 'harkonnen')
  let squads = f.squads.map(q => ({ n: q.men.length, hp: 1, post: q.post, home: q.post })), foes = []
  let short = {}, players = b, down = [], most = 0
  const log = []
  const total = () => squads.reduce((s, q) => s + q.n, 0)
  const lanes = Math.max(1, plan.posts.length)
  let armed = { sentries: 0, escort: [0, 0, 0] }
  for (let t = 0; t < 1000 && !x.end; t++) {
    if (opt.leave && t >= opt.leave) players = 0
    const skill = how.skill * players, power = 1 + (short.powder ? -0.25 : 0), frail = short.bread || short.water ? 1.35 : 1
    foes.forEach(g => { if (g.walk > 0) g.walk-- })
    const there = i => foes.filter(g => g.walk <= 0 && g.lane == i).reduce((s, g) => s + g.n, 0)
    const at = i => squads.filter(q => q.post == i).reduce((s, q) => s + q.n, 0)
    // both sides hit each other at one place; ours: men; help: players there
    const clash = (i, men, help, cover) => {
      const n = there(i)
      if (!n) return
      let kill = (men * 0.032 * power + help * 0.055)
      foes.filter(g => g.walk <= 0 && g.lane == i).slice(0, 1).forEach(g => { if (rnd() < kill) { g.n-- } })
      foes = foes.filter(g => g.n > 0)
      if (men > 0 && rnd() < n * 0.021 * frail * (cover || 1)) { const q = squads.filter(s => (i < 0 || s.post == i) && s.n > 0)[0]; if (q) q.n-- }
      else if (!men && help && rnd() < n * 0.0045 * (cover || 1)) { players = Math.max(0, players - 1); down.push(t + 40) } // comes back
    }
    down = down.filter(d => { if (d > t) return true; if (!opt.leave || t < opt.leave) players++; return false })
    let o = { near: players }
    if (aim == 'hold' || aim == 'harvest') {
      const rows = [...Array(lanes).keys()]
      const hot = rows.slice().sort((a, c) => there(c) - there(a))[0]
      // a scouted front tells the side of the next assault: a group is moved there in time
      if (squads.length > lanes || how.scout) {
        const next = x.k < x.lanes.length ? x.lanes[x.k] : 0
        squads.forEach((q, i) => { q.post = i >= lanes && how.lead ? (there(hot) ? hot : next) : q.home })
      }
      rows.forEach(i => clash(i, at(i), i == hot && there(hot) ? skill : 0, 1 - 0.35 * how.works))
      squads = squads.filter(q => q.n > 0)
      o.guard = rows.map(at); o.foes = rows.map(there); o.works = rows.map(() => how.works)
      o.thump = how.thump; o.lift = x.load >= (how.greed || 60)
    } else if (aim == 'sabotage') {
      // the way in, the charges, the way out. A discreet player is seen for a moment only
      const near = t > 60 && !x.gone
      let seen = 0
      if (near) for (let i = 0; i < armed.sentries; i++) if (rnd() < (how.sneak ? 0.3 : 0.75)) seen += S.sixNotice(8 + rnd() * 16, how.sneak, rnd() > how.works * 0.5)
      if (!how.sneak && near) seen += total() * 0.8
      o.notice = seen
      o.feint = how.feint && total() > 0 && t > 50 && t < 140
      o.killed = 0
      if (t > 70 && t % 50 == 0 && players > 0) { const i = x.set.indexOf(false); if (i >= 0 && i < charges && (i < 2 || how.greed)) S.sixSet(x, i) }
      if (x.alarm >= 0) { clash(0, total(), skill, 1); squads = squads.filter(q => q.n > 0) }
      const done = x.set.filter(v => v).length >= 2
      o.away = done && ++x.out > 12
      if (!x.out) x.out = 0
      if (x.alarm >= 0 && there(0) > 6 && total() == 0 && rnd() < 0.05 * there(0) / Math.max(1, b)) o.away = false
    } else if (aim == 'ambush') {
      if (t == 1) x.mines = how.mines.slice(0, charges)
      const rows = [0, 1, 2]
      o.notice = x.t > x.go ? (how.sneak ? 2 : 22) : 0
      const target = rows.filter(i => x.carts[i].state == 'halt' || (how.bar && x.carts[i].stop))[0]
      if (target !== undefined && armed.escort.some(n => n > 0)) {
        // a group that waits hidden strikes first
        const kill = (total() * 0.032 + skill * 0.06) * (how.sneak ? 1.6 : 1)
        const i = armed.escort.findIndex((n, k) => n > 0 && k >= target) ; const j = i < 0 ? armed.escort.findIndex(n => n > 0) : i
        if (rnd() < kill) armed.escort[j]--
        const n = armed.escort.reduce((s, v) => s + v, 0)
        if (total() && rnd() < n * 0.021) { squads[0].n--; squads = squads.filter(q => q.n > 0) }
        else if (!total() && rnd() < n * 0.006) { players = Math.max(0, players - 1); down.push(t + 40) }
      }
      o.guard = armed.escort.slice()
      o.bar = rows.map(i => !!how.bar && x.carts[i].d > 50 && x.carts[i].d < 60)
      o.grab = rows.map(i => i === rows.filter(k => o.guard[k] == 0 && x.carts[k].state != 'taken' && x.carts[k].state != 'gone' && (x.carts[k].state == 'halt' || x.carts[k].stop))[0] && players > 0)
    } else if (aim == 'evacuate') {
      const walking = x.cols.map((c, i) => c.state == 'walk' ? i : -1).filter(i => i >= 0)
      const cap = Math.floor(total() / 2), out = Math.max(0, total() - (how.keep || 0))
      // an even share of the escort, then the raid falls on a group on the road or on the depot
      const esc = x.cols.map((c, i) => walking.includes(i) ? Math.floor(out / walking.length) : 0)
      const home = total() - (walking.length ? out : 0)
      const road = there(1) + there(2)
      clash(0, home, walking.length ? 0 : skill, 1 - 0.35 * how.works)
      clash(1, walking.length ? out : home, skill, 1)
      clash(2, walking.length ? out : home, skill, 1)
      squads = squads.filter(q => q.n > 0)
      o.guard = home; o.home = there(0) + (walking.length ? 0 : road); o.works = how.works
      o.esc = esc; o.foes = x.cols.map((c, i) => i == walking[0] ? road : 0)
      o.slow = !!(short.bread || short.water)
      const calm = !foes.some(g => g.walk < 12)
      o.send = !walking.length && x.seats && cap >= 1 && (calm || !how.lead) ? Math.max(1, Math.min(how.lead ? 3 : 9, Math.floor(out / 3))) : 0
    }
    if (opt.saw) opt.saw(x, o, t)
    for (const e of S.sixStep(f, x, o)) {
      log.push([x.t, e.e, e.n || e.lane || 0])
      if (e.e == 'foes') { const live = foes.reduce((s, g) => s + g.n, 0), n = Math.min(e.n, S.sixRoom(120, live + total(), live)); if (n) foes.push({ lane: aim == 'evacuate' ? e.lane : (e.lane || 0), n, walk: aim == 'sabotage' ? 8 : 14 }) }
      if (e.e == 'spend') short = S.frontSpend(f)
      if (e.e == 'sentries') armed.sentries = e.n
      if (e.e == 'convoy' || e.e == 'spotted') for (let i = 0; i < e.n; i++) armed.escort[i % 3]++
    }
    most = Math.max(most, total() + foes.reduce((s, g) => s + g.n, 0) + armed.sentries + armed.escort.reduce((s, n) => s + n, 0))
  }
  assert(x.end, aim + ' always ends')
  if (x.gain) f.gain = x.gain
  return { end: x.end, t: x.t, x, f, st, log, most, left: total() }
}
const ready = { men: 9, stock: 1, works: 1, skill: 1, scout: true, lead: true, sneak: true, thump: true, mines: [40, 41, 42], keep: 0 }
const bare = { men: 0, stock: 0, works: 0, skill: 1, mines: [] }
const PREP = {
  hold: { good: ready, none: { ...bare, men: 3 }, alone: { ...ready, men: 0 } },
  harvest: { good: ready, none: { ...bare, men: 3 }, alone: { ...ready, men: 0 } },
  sabotage: { good: { ...ready, men: 3, feint: true }, none: bare, alone: { ...ready, men: 0 } },
  ambush: { good: { ...ready, men: 3 }, none: bare, alone: { ...ready, men: 0 } },
  evacuate: { good: ready, none: { ...bare, men: 3 }, alone: { ...ready, men: 0 } }
}
const men = (n, b, a) => ({ ...a, men: a.men == 9 && b > 2 ? 12 : a.men })
const rate = (aim, b, how, diff) => {
  let won = 0, time = 0, most = 0
  for (let s = 1; s <= 200; s++) { const r = fight(aim, b, men(0, b, how), s, { diff }); won += r.end == 'won'; time += r.t; most = Math.max(most, r.most) }
  return { won: won / 200, t: Math.round(time / 200), most }
}
for (const aim of S.SIX_AIMS.slice(1)) for (const b of [1, 2, 4, 8]) {
  const good = rate(aim, b, PREP[aim].good), none = rate(aim, b, PREP[aim].none), alone = rate(aim, b, PREP[aim].alone)
  say(aim.padEnd(9), 'players', b, 'prepared', good.won, good.t + 's', '| no preparation', none.won, '| no soldiers', alone.won, '| most', Math.max(good.most, none.most))
  PREP[aim][b] = { good, none, alone }
}
for (const aim of S.SIX_AIMS.slice(1)) for (const b of [1, 2, 4, 8]) {
  const p = PREP[aim][b], small = aim == 'sabotage' || aim == 'ambush'
  assert(p.good.won >= 0.7, aim + ' is won with a normal preparation')
  assert(p.none.won <= 0.1, aim + ' is lost without')
  assert(small ? p.alone.won >= 0.7 : p.alone.won == 0, aim + (small ? ' suits a discreet group' : ' needs soldiers'))
  assert(p.good.most <= 60, 'far under the 120 soldiers of the planet')
}
for (const aim of ['sabotage', 'ambush']) { // the small groups win by being discreet, not by strength
  const plain4 = { ...ready, men: 0, sneak: false, mines: [] }
  assert(rate(aim, 1, plain4).won <= 0.1, aim + ' loud and without a plan')
}
for (const [aim, less] of [['hold', { works: 0 }], ['hold', { men: 3 }], ['harvest', { men: 3 }], ['evacuate', { men: 3 }], ['sabotage', { stock: 0 }], ['ambush', { stock: 0 }]])
  assert(rate(aim, 4, { ...PREP[aim].good, ...less }).won < PREP[aim][4].good.won - 0.2, aim + ' feels ' + Object.keys(less))

// ---------- won, lost, left, resumed ----------
for (const aim of S.SIX_AIMS.slice(1)) {
  const why = r => aim + ' ' + r, land = open(aim).front.land, before = open(aim), h = 'harkonnen', foe = before.front.foe
  const end = r => { const st = open(aim); st.front.squads = []; S.frontClose(st, r); return st }
  const won = end('won'), lost = end('lost'), late = end('late'), off = end('off')
  for (const st of [won, lost, late, off]) assert(!S.frontLive(st) && st.frontNext > st.day && st.frontLast == land)
  const worth = st => st.pool[h] - st.pool[foe] + st.aim[h] - st.aim[foe] + (st.own[land] == h ? 10 : 0) + (st.own[land] == h ? 1 : -1) * st.men[land] / 4
  assert(worth(won) > worth(before), why('won helps'))
  if (aim != 'evacuate') assert(worth(lost) < worth(before), why('lost hurts'))
  assert(worth(won) > worth(late) && worth(won) > worth(lost), why('order'))
  assert.deepStrictEqual([plain(off.own), plain(off.men), plain(off.pool), plain(off.aim)], [plain(before.own), plain(before.men), plain(before.pool), plain(before.aim)], why('closed by an operator changes nothing'))
  if (aim == 'hold' || aim == 'evacuate') assert.strictEqual(lost.own[land], foe)
  else assert.strictEqual(won.own[land], before.own[land], why('takes no land'))
  // the last land is never lost
  const poor = open(aim); for (const l in S.WAR_LANDS) if (l != land && poor.own[l] == h) poor.own[l] = 'corrino'
  if (S.SIX_OWN.includes(aim)) { S.frontClose(poor, 'lost'); assert.strictEqual(poor.own[land], h) }
  // everybody leaves: lost a minute later, never stuck
  const gone = fight(aim, 1, PREP[aim].good, 3, { leave: 20 })
  assert.strictEqual(gone.end, 'lost', why('abandoned'))
  assert(gone.t <= 20 + S.SIX_SEEN + 1)
  // a restart: the operation is read from the save as it was before the attack, and played again to the end
  const st = open(aim), f = st.front
  Object.keys(f.need).forEach(k => { f.have[k] = f.need[k] })
  S.frontAddSquad(f, 'p', h); S.frontAddSquad(f, 'p', h)
  f.scouted = true
  f.snap = plain({ have: f.have, squads: f.squads })
  f.state = 'battle'
  S.sixCharges(f); f.squads[0].men.pop(); S.frontSpend(f)
  const back = plain(st)
  S.frontRewind(back.front)
  assert.strictEqual(back.front.state, 'open')
  assert.strictEqual(back.front.aim, aim)
  assert.strictEqual(S.frontMissing(back.front).length, 0, why('the stock is back'))
  assert.strictEqual(S.frontMen(back.front), 6)
  const again = S.sixBegin(back.front, 1)
  assert.deepStrictEqual(plain(again), plain(S.sixBegin(f, 1)), why('the same battle after a restart'))
  // the stock kept back comes back for the next front
  const rich = S.warNew(); rich.frontStock = { bread: 400, water: 100, powder: 100, sheet: 600 }
  const pick = S.sixScores(rich, h, 'arrakeen')[aim]
  S.frontStart(rich, h, pick.land, 1, 'standard')
  S.sixApply(rich, { aim, ...pick })
  Object.keys(rich.front.need).forEach(k => assert(rich.front.have[k] <= rich.front.need[k] && rich.front.have[k] >= 0))
  const sheets = rich.front.have.sheet + rich.front.over.sheet || 0
  S.frontClose(rich, 'won')
  assert(rich.frontStock.sheet >= 24, why('keeps the plates ') + sheets)
  assert(S.frontPay(before.front, { p: 9999 }, ['p'], 'won').p <= 100)
}
{ // an operation from an older save has no aim: it is the attack it always was
  const st = S.warNew()
  S.frontStart(st, 'harkonnen', 'arrakeen', 1, 'standard')
  assert(!S.sixOn(st.front) && S.sixAim(st.front) == 'attack')
  S.frontClose(st, 'won')
  assert.strictEqual(st.own.arrakeen, 'harkonnen')
}
{ // the clock of the worm: a thumper gains time, never without end; the worm takes a machine left too long
  const f = open('harvest').front, quiet = S.sixBegin(f, 1), loud = S.sixBegin(f, 1)
  const o = { near: 1, guard: [1, 0], foes: [0, 0], thump: false }
  while (!quiet.end) S.sixStep(f, quiet, o)
  while (!loud.end) S.sixStep(f, loud, { ...o, thump: true })
  assert(quiet.how == 'worm' && loud.how == 'worm')
  assert.strictEqual(loud.t - quiet.t, S.SIX_LOAD.decoy)
}
{ // four carts of soldiers never come out of nothing: the escort dies, the carts stop, someone must stand there
  const f = open('ambush').front, x = S.sixBegin(f, 1), o = { near: 1, notice: 0, guard: [0, 0, 0], bar: [false, false, false], grab: [false, false, false] }
  while (!x.end) S.sixStep(f, x, x.t < x.go + 30 ? { ...o, guard: [1, 1, 1] } : o)
  assert.strictEqual(x.end, 'lost', 'nobody took them')
}
// ---------- the scripts of the game, with a false server ----------
// Every entity the scripts summon exists here, stands where it is put and dies when it is told to
// more: other scripts to load after them (tools/test_sixgoods.js)
function world(aim, more) {
  const noop = () => {}, chain = new Proxy(function () {}, { get: () => chain, apply: () => chain })
  const events = {}, on = name => new Proxy({}, { get: (_, k) => (...a) => { (events[name + '.' + String(k)] = events[name + '.' + String(k)] || []).push(a[a.length - 1]) } })
  const w = { told: [], blocks: {}, ents: [], items: {}, wakes: [], loaded: true, near: false, refuse: 0, kept: 0, data: {}, hills: () => false }
  const list = a => { a.size = () => a.length; a.isEmpty = () => a.length == 0; a.contains = v => a.includes(v); return a }
  const text = (k, ...a) => ({ k, a, color() { return this }, append(o) { this.a.push(o); return this } })
  const box = { Math, Object, JSON, Array, Number, String, Date, console, isNaN,
    Java: { loadClass: n => n.includes('Thumper') ? { runningBetween: () => !!w.thump } : n.includes('IColonyManager') ? { getInstance: () => ({ getColonies: () => [] }) } : function (x, y, z) { this.at = [x, y, z] } }, HarvThumper: { runningBetween: () => !!w.thump },
    joueurs: s => s.players, Text: { of: text, translate: text }, TR: text, TO: () => ({}), TJ: k => k, soundAt: noop, direction: () => 'east', dvGive: (s, p, id, n) => { w.items[id] = (w.items[id] || 0) + n }, dvButton: () => ({}), dvTellraw: noop, CampHeightmap: {},
    dvCount: (p, id) => w.items[id] || 0, dvTake: (p, id, n) => { w.items[id] -= n }, Item: { of: (id, n) => ({ id, n }) },
    getFaction: () => 'atreides', difficultyName: () => 'standard', warGet: s => JSON.parse(s.war), warPut: (s, st) => { s.war = JSON.stringify(st) }, WAR_TONES: {},
    fieldLoaded: () => w.loaded, deepNatural: id => id == 'minecraft:sand', deepRock: () => false, deepNear: (s, g, d) => typeof w.near == 'function' ? w.near(g, d) : w.near, stormPlayers: () => [w.p], DEEP_TICKET: {}, $DeepChunk: function () {}, DEEP_KINDS: {},
    DEEP_ROUGH: 14, DEEP_TOP: 160, deepBiome: () => false, $Hauteur: {},
    DEEP_STEPS: { new: (s, l, r) => { r.s = w.refuse-- > 0 ? 'seek' : 'shape'; return true }, shape: (s, l, r) => { r.s = 'live'; return true }, bury: (s, l, r) => { r.s = 'clean'; return true }, clean: (s, l, r) => { r.s = 'gone'; return true } },
    wakeStart: () => { w.wakes.push('on'); return 7 }, wakeDrop: () => { w.wakes.push('off') }, addRep: noop, followFront: noop }
  for (const n of ['ServerEvents', 'EntityEvents', 'BlockEvents', 'ItemEvents', 'PlayerEvents']) box[n] = on(n)
  const game = vm.createContext(box)
  vm.runInContext(['dune_facing.js', 'dune_war_engine.js', 'dune_front_engine.js', 'dune_sixfronts_engine.js', 'dune_front.js', 'dune_sixfronts.js'].concat(more || []).map(read).join(';\n') +
    ';this.api = { frontMem, sixMem, frontBegin, frontAddSquad, frontStart, sixApply, sixScores, sixAsk, sixReady, sixCard, sixScout, sixRoadAt, sixGuide, frontPostAt, SIX_LOOKS }', game)
  const A = game.api, st = JSON.parse(JSON.stringify(open(aim)))
  Object.keys(st.front.need).forEach(k => { st.front.have[k] = st.front.need[k] })
  st.front.squads = []
  A.frontAddSquad(st.front, 'a', st.front.house); A.frontAddSquad(st.front, 'a', st.front.house)
  w.data.dune_front_site = JSON.stringify({ x: 0, y: 64, z: 0, dx: 1, dz: 0, gun: [] })
  const key = (x, y, z) => x + ' ' + y + ' ' + z
  const level = { isLoaded: () => true, dimension: 'dune:arrakis', getHeight: (_, x, z) => { let y = 64; while (w.blocks[key(x, y, z)]) y++; return y }, getEntities: () => w.ents.filter(e => e.up),
    getBlock: (x, y, z) => ({ id: w.blocks[key(x, y, z)] || (y < 64 ? 'minecraft:sand' : 'minecraft:air') }), getUncachedNoiseBiome: () => ({ getRegisteredName: () => 'dune:erg' }),
    getChunkSource: () => ({ addRegionTicket: () => { w.kept++ }, getChunkNow: () => w.loaded ? {} : null, randomState: () => null, getGenerator: () => ({ getBaseHeight: (x, z) => w.hills(x, z) ? 64 + (Math.abs(x + z) % 5) * 10 : 64 }) }) }
  const p = { uuid: 'a', username: 'a', x: 0, y: 64, z: 0, level, sneak: true, isAlive: () => true, isCreative: () => false, isSpectator: () => false, isCrouching: () => p.sneak,
    tell: t => w.told.push(t.k), addTag: noop, removeTag: noop, give: i => { w.items[i.id] = (w.items[i.id] || 0) + i.n }, getTags: () => list([]), persistentData: { getString: () => '' } }
  const players = list([p])
  const run = c => {
    let m = /^execute in \S+ run (.*)$/.exec(c)
    if (m) c = m[1]
    if ((m = /^setblock (\S+) (\S+) (\S+) (\S+)/.exec(c))) { if (!m[4].startsWith('create:') && m[4] != 'minecraft:air') return; if (m[4] == 'minecraft:air') delete w.blocks[key(m[1], m[2], m[3])]; else w.blocks[key(m[1], m[2], m[3])] = m[4] }
    if (!(m = /^summon (\S+) (\S+) (\S+) (\S+) (.*)$/.exec(c))) return
    const tags = list(/Tags:\[([^\]]*)\]/.exec(m[5])[1].split(',').map(t => t.slice(1, -1)))
    const e = { id: m[1], x: +m[2], y: +m[3], z: +m[4], yaw: 0, up: true, hp: 20, uuid: 'e' + w.ents.length, noAi: m[5].includes('NoAI:1b'), order: '', getTags: () => tags, isAlive: () => e.up, discard: () => { e.up = false },
      getHealth: () => e.hp, getMaxHealth: () => 20, setHealth: v => { e.hp = v }, isNoAi: () => e.noAi, setNoAi: v => { e.noAi = v }, hasLineOfSight: () => true, setYHeadRot: noop, setBodyYaw: noop,
      frontOrder: (o, x, y, z, who) => { e.order = o; e.who = who; if (o == 'hold') { e.x = x; e.z = z } }, frontOrderName: () => e.order, frontNoShot: noop, setPositionAndRotation: (x, y, z, yaw) => { e.x = x; e.y = y; e.z = z; e.yaw = yaw } }
    w.ents.push(e)
  }
  const s = { war: JSON.stringify(st), players, tickCount: 0, getLevel: () => level, overworld: () => ({ time: 2000 }), tell: t => w.told.push(t.k), scheduleInTicks: noop, runCommandSilent: run,
    getEntities: () => [], persistentData: { getString: k => w.data[k] || '', putString: (k, v) => { w.data[k] = v }, getInt: () => 0, getBoolean: () => false, putBoolean: noop } }
  level.server = s
  Object.assign(w, { A, s, p, level, events, box, front: () => JSON.parse(s.war).front, run: () => A.frontMem.bat && A.frontMem.bat.six,
    ours: () => w.ents.filter(e => e.up && e.getTags().includes('dune_front_ours')), foes: () => w.ents.filter(e => e.up && e.getTags().includes('dune_front_theirs')),
    six: () => w.ents.filter(e => e.up && e.getTags().includes('dune_six')),
    tick: (n, each) => { for (let i = 0; i < n * 20; i++) { s.tickCount++; events['ServerEvents.tick'].forEach(f => f({ server: s })); if (each && s.tickCount % 20 == 0) each() } },
    click: (x, y, z) => { let stop = false; events['BlockEvents.rightClicked'].forEach(f => f({ player: p, server: s, hand: 'MAIN_HAND', item: { id: 'dune:front_charge' }, block: { x, y, z, level, id: 'x' }, cancel: () => { stop = true } })); return stop },
    begin: () => { A.frontMem.muster = { left: 0, ids: ['a'] }; const now = JSON.parse(s.war); A.frontBegin(s, now); assert.strictEqual(w.front().state, 'battle', aim + ' begins') } })
  // our squads stand at the depot, as the clock of dune_front.js would have put them
  for (let i = 0; i < 6; i++) run(`summon dune_creatures:x ${i} 64 0 {Tags:["dune_front","dune_front_ours","${''}"]}`)
  w.join = () => { w.ents = w.ents.filter(e => e.getTags().some(t => t.startsWith('dfo'))); for (let q = 0; q < 2; q++) for (let i = 0; i < 6; i++) run(`summon dune_creatures:x ${i} 64 0 {Tags:["dune_front","dune_front_ours",${JSON.stringify(vm.runInContext('FRONT_SESSION', game))},"dfo${st.front.id}","dfq${q + 1}"]}`) }
  w.join()
  return w
}
const clean = (w, how) => {
  assert.strictEqual(w.front().state, how)
  assert(!w.A.frontMem.bat)
  w.p.x = -300
  w.tick(90)
  assert.strictEqual(w.six().length + w.foes().length, 0, 'nobody left behind')
  assert.deepStrictEqual(Object.keys(w.blocks), [], 'the ground is given back')
  assert(!w.data.dune_six_blocks && !w.data.dune_six_rig, 'nothing left in the save')
}
const kill = list => list.forEach(e => { e.up = false })
const stand = (w, i, at) => w.ours().filter((e, k) => at.length && k % at.length == i).forEach(e => { e.x = at[i].x; e.z = at[i].z })
{ // hold: soldiers at every post, who kill what comes
  const w = world('hold'), key = S.SIX_HOLD
  w.begin()
  w.tick(key.long + 20, () => { const r = w.run(); if (!r) return; r.plan.posts.forEach((q, i) => stand(w, i, r.plan.posts)); if (w.s.tickCount % 400 == 0) kill(w.foes()) })
  assert(w.told.includes('sf_warn'))
  clean(w, 'won')
}
{ // nobody there: lost, nothing left
  const w = world('hold')
  w.begin(); w.ents = []; w.p.x = 500
  w.tick(70)
  clean(w, 'lost')
}
{ // harvest: refused grounds are tried again, no start without the machine, then the carryall
  const w = world('harvest')
  w.refuse = 2; w.near = true
  w.tick(20)
  assert(!w.A.sixReady(w.s, w.p, w.front()), 'not while the machine is missing')
  w.near = false
  w.tick(20)
  assert(w.A.sixReady(w.s, w.p, w.front()))
  w.begin()
  const rig = () => w.run().plan.rig
  w.tick(2); w.p.x = rig().x; w.p.z = rig().z
  let asked = 0
  w.tick(400, () => { const r = w.run(); if (!r) return; r.plan.posts.forEach((q, i) => stand(w, i, r.plan.posts)); if (w.s.tickCount % 300 == 0) kill(w.foes()); if (r.x.load > 65 && !asked++) w.A.sixAsk(w.s, w.p, 'lift') })
  assert(asked && w.told.includes('sf_lift'))
  clean(w, 'won')
}
{ // hilly around the planned place: the machine goes to flat sand farther off, and the House is told
  const w = world('harvest')
  w.refuse = 9 // the nine places around the plan
  w.hills = (x, z) => Math.hypot(x, z) < 190 && !(z > 40) // flat on one side only
  w.tick(200)
  assert.strictEqual(w.front().aim, 'harvest')
  assert(w.A.sixReady(w.s, w.p, w.front()) && w.told.includes('sf_rig_far'))
  const rig = JSON.parse(w.data.dune_six_rig).site, far = Math.hypot(rig.x + 25, rig.z + 39)
  assert(far >= 108 && far <= 211, 'a walk from the depot, not more: ' + far)
  assert(!w.hills(rig.x + 25, rig.z + 39))
}
{ // someone stays on the field of the machine: they are told, and the harvest does not turn into a defence for it
  const w = world('harvest'), mid = S.sixPlan('harvest', { x: 0, y: 64, z: 0, dx: 1, dz: 0 }, w.front().posts).rig
  w.near = true; w.p.x = mid.x; w.p.z = mid.z
  w.tick(1100)
  assert.strictEqual(w.front().aim, 'harvest')
  assert(w.told.includes('sf_rig_wait'))
  w.near = false
  w.tick(60)
  assert(w.A.sixReady(w.s, w.p, w.front()))
}
{ // a player at the depot never holds back a far place
  const w = world('harvest'), box = (g, d) => Math.hypot(g.x + 25, g.z + 39) > 120 && Math.abs(g.x + 25) < d + 13.5 && Math.abs(g.z + 39) < d + 27
  w.refuse = 9
  w.hills = (x, z) => x < 60 || z < 50 // flat on the diagonal only
  w.near = box
  w.tick(200)
  assert(w.A.sixReady(w.s, w.p, w.front()), 'the machine came')
}
{ // hills everywhere: no chunk is loaded for nothing
  const w = world('harvest')
  w.refuse = 9
  w.hills = () => true
  w.tick(200)
  assert.strictEqual(w.front().aim, 'hold')
  assert(!w.data.dune_six_rig)
}
{ // no ground at all: the operation becomes a defence, and can be begun
  const w = world('harvest'), land = w.front().land
  w.refuse = 99
  w.tick(200)
  assert.strictEqual(w.front().aim, 'hold')
  assert.strictEqual(w.front().land, land)
  assert(w.told.includes('sf_turned') && !w.data.dune_six_rig)
}
{ // the worm takes a machine left too long; its wake is not left running
  const w = world('harvest')
  w.tick(20); w.begin(); w.tick(2)
  const rig = w.run().plan.rig
  w.p.x = rig.x + 200; w.ents = []
  w.box.noisePrey = () => false
  w.tick(380, () => { w.p.x = w.run() ? rig.x + 60 : w.p.x; kill(w.foes()) })
  assert(w.told.includes('sf_worm') && w.told.includes('sf_worm_took'))
  assert(w.wakes.includes('off'))
  clean(w, 'lost')
}
{ // sabotage: charges from the depot, two targets, away
  const w = world('sabotage')
  w.begin()
  assert.strictEqual(w.items['dune:front_charge'], 3)
  assert.strictEqual(w.front().have.powder, 0)
  w.tick(4)
  const spots = w.run().targets
  assert.strictEqual(Object.keys(w.blocks).length, 6)
  assert.strictEqual(w.foes().length, 5)
  assert(w.foes().every(e => e.noAi))
  let stop = false
  w.events['BlockEvents.broken'].forEach(f => f({ server: w.s, block: { x: spots[0].x, y: spots[0].y, z: spots[0].z, level: w.level }, cancel: () => { stop = true }, player: w.p }))
  assert(stop, 'a target cannot be mined')
  kill(w.foes().slice(0, 4)) // too fast: seen, but the alarm only makes it shorter
  for (const t of spots.slice(0, 2)) { w.p.x = t.x + 1; w.p.z = t.z; assert(w.click(t.x, t.y, t.z)); w.tick(9) }
  assert.strictEqual(w.items['dune:front_charge'], 1)
  w.p.x = 0
  w.tick(3)
  clean(w, 'won')
}
{ // everybody leaves in the middle of a sabotage: open again, the blocks go when somebody is back
  const w = world('sabotage')
  w.begin(); w.tick(4)
  w.s.players.length = 0
  w.tick(3)
  assert.strictEqual(w.front().state, 'open')
  assert.strictEqual(w.front().have.powder, 0, 'the charges are out: the powder does not come back')
  w.s.players.push(w.p)
  w.tick(16)
  assert.deepStrictEqual(Object.keys(w.blocks), [])
}
{ // ambush: a charge on the road, a wall across it, the escort killed, two carts taken
  const w = world('ambush')
  w.begin(); w.tick(2)
  const plan = w.run().plan, at = w.A.sixRoadAt(plan, 30)
  assert(!w.click(at.x + 20, 63, at.z), 'not beside the road')
  w.p.x = at.x + 4; w.p.z = at.z
  assert(w.click(Math.floor(at.x), 63, Math.floor(at.z)))
  let most = 0
  w.tick(300, () => { const r = w.run(); if (!r) return; most = Math.max(most, w.six().length); if (!r.x.carts.some(c => c.state == 'halt')) return
    kill(w.foes()); const c = w.six()[0]; if (c) w.ours().forEach(e => { e.x = c.x + 1; e.z = c.z }) })
  assert(most >= 2, 'the carts are drawn')
  assert(w.told.includes('sf_halt') && w.told.filter(k => k == 'sf_taken').length >= 2)
  clean(w, 'won')
}
{ // evacuate: groups sent when there is room, soldiers beside them
  const w = world('evacuate')
  w.begin(); w.tick(2)
  assert(w.six().every(e => e.id == 'minecraft:villager'))
  w.tick(470, () => { const r = w.run(); if (!r) return; kill(w.foes()); w.p.x = r.plan.wait.x; w.p.z = r.plan.wait.z; w.A.sixAsk(w.s, w.p, 'send')
    const i = r.x.cols.findIndex(c => c.state == 'walk'), c = i >= 0 && w.six().find(e => e.getTags().includes('dsf' + i)); if (c) { assert(w.A.sixGuide(w.s, [c])); w.ours().forEach(e => { e.x = c.x; e.z = c.z }) } })
  assert(w.told.includes('sf_safe'))
  clean(w, 'won')
}
{ // ground that never loads: the operation opens again instead of hanging
  const w = world('evacuate')
  w.loaded = false
  w.begin(); w.tick(95)
  assert.strictEqual(w.front().state, 'open')
}
for (const aim of S.SIX_AIMS.filter(a => a != 'attack')) { // the card and the scout before the battle; every House has its people
  const w = world(aim), f = w.front()
  w.A.sixCard(w.s, w.p, JSON.parse(w.s.war)); f.scouted = true
  w.A.sixCard(w.s, w.p, { ...JSON.parse(w.s.war), front: f })
  assert(w.told.includes('sf_how_' + aim) && w.told.includes(aim == 'evacuate' || aim == 'hold' ? 'sf_seen_lanes' : 'sf_seen_' + aim))
  assert(w.A.SIX_LOOKS[f.house])
}
console.log('six fronts: ok')
module.exports = { fight, open, S, PREP, world }
