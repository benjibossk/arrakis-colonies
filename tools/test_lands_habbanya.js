// Habbanya after the first blow, and the player left alone in the Basin (dune_lands_habbanya.js, dune_lands_retake.js):
// node tools/test_lands_habbanya.js
// First the rules alone, then the game side on the false server (fake_game.js), which cannot tell how a soldier walks.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), vm = require('vm'), fs = require('fs')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')

// ---------- the rules ----------
function rules() {
  const E = vm.createContext({ console })
  ;['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js', 'dune_lands_habbanya.js'].forEach(f => vm.runInContext(read(f), E, { filename: f }))
  return vm.runInContext('({ warNew, landsNew, landsOpen, landsChoose, landsAttack, landsBrawl, landsSpeak, landsMute, landsProud, landsNext, landsReturn, landsRetake, landsFlight, landsColumn,' +
    ' LANDS_BRIBE, LANDS_PARLEY, LANDS_OFFER, LANDS_TIRED, LANDS_GUARD, LANDS_COMING, LANDS_NEXT, LANDS_GRIP, LANDS_RUN, LANDS_AWAY })', E)
}
const make = (R, fact, n) => {
  let x = 7
  const op = R.landsOpen(R.landsNew(), R.warNew(), 'atreides', 'habbanya', 'harkonnen', n || 1, 1, () => (x = (x * 16807) % 2147483647) / 2147483647)
  op.fact = fact
  R.landsChoose(op, 'fight', ['a', 'a', 'a', 'a', 'a', 'a'])
  op.men = ['a', 'a', 'a', 'a', 'a', 'a']
  return op
}
const what = out => out.map(e => e.what)
// one attack, until the captain has spoken or refused
function weaken(R, fact) {
  const op = make(R, fact)
  assert(R.landsAttack(op, 0))
  op.signs = {}
  const top = op.foes
  let out = what(R.landsBrawl(op, { near: 1, at: [0], hear: ['p'] }))
  assert(out.indexOf('offer') < 0 && R.landsMute(op) == 'offer', 'he gives in before a blow')
  op.foes = Math.floor(top / 2)
  out = what(R.landsBrawl(op, { near: 1, at: [0], hear: ['p'] }))
  return { op, out }
}
function testParley() {
  const R = rules()
  let { op, out } = weaken(R, 'purse')
  assert(out.indexOf('offer') >= 0 && R.landsMute(op) == '', 'no offer once half his men are down')
  R.landsSpeak(op, 'p')
  assert.strictEqual(R.landsMute(op), 'talking')
  // away from him, the talk waits; near him, it ends in the seconds announced
  for (let i = 0; i < 10; i++) R.landsBrawl(op, { near: 1, at: [], hear: [] })
  assert(op.talk && op.talk.s == R.LANDS_PARLEY, 'he speaks with nobody in front of him')
  for (let i = 0; i < R.LANDS_PARLEY; i++) out = what(R.landsBrawl(op, { near: 1, at: [0], hear: ['p'] }))
  assert(out.indexOf('rallied') >= 0, out.join())
  assert.deepStrictEqual([op.posts[0].state, op.posts[0].guard, op.state, op.owed], ['turned', R.LANDS_GUARD, 'work', undefined], 'rallied, yet not with us')
  // nobody comes back to him: he takes up the fight again, and the price is owed to the one who paid it
  ;({ op } = weaken(R, 'purse'))
  op.foes = 9; R.landsSpeak(op, 'p')
  for (let i = 0; i < R.LANDS_TIRED; i++) R.landsBrawl(op, { near: 1, at: [], hear: [] })
  assert(!op.talk && op.posts[0].state == 'held', 'a talk without anybody never ends')
  assert.strictEqual(JSON.stringify(op.owed), JSON.stringify([{ who: 'p', cost: R.LANDS_BRIBE }]), 'the price is lost')
  // his last man is down: he still waits for an answer, and not for ever
  ;({ op } = weaken(R, 'purse'))
  op.foes = 0
  let t = 0
  while (op.state == 'fight' && t < 60) { op.signs = {}; R.landsBrawl(op, { near: 1, at: [0], hear: ['p'] }); t++ }
  assert(t > 10 && t <= R.LANDS_OFFER + 1, 'the captain waits ' + t + ' s')
  assert.strictEqual(op.posts[0].state, 'beaten')
}
// two captains who hate each other: the second will not speak, whichever comes first
function testProud() {
  const R = rules()
  const op = make(R, 'feud')
  op.posts[0].state = 'turned'
  const k = R.landsNext(0), other = R.landsNext(k)
  assert(R.landsProud(op, k) && !R.landsProud(op, other), 'the feud does not count')
  op.fact = 'purse'
  assert(!R.landsProud(op, k), 'a feud where there is none')
  op.fact = 'feud'
  R.landsAttack(op, k); op.signs = {}
  R.landsBrawl(op, { near: 1, at: [k], hear: ['p'] })
  op.foes = 1
  const out = what(R.landsBrawl(op, { near: 1, at: [k], hear: ['p'] }))
  assert(out.indexOf('proud') >= 0 && R.landsMute(op) == 'offer', out.join())
}
const after = (R, states, n) => { const op = make(R, 'purse', n); op.posts.forEach((o, i) => { o.state = states[i] }); R.landsReturn(op); return op }
function column(R, op) {
  let s = 0, out = []
  while (op.state != 'fight' && s < 200) { out = R.landsRetake(op, { near: 1, hold: true }); s++ }
  return { s, out: what(out) }
}
function testColumns() {
  const R = rules()
  let op = after(R, ['turned', 'beaten', 'turned'])
  assert.strictEqual(op.queue[0], 1, 'the empty post is not wanted first')
  assert.deepStrictEqual(Array.from(op.posts.map(o => o.guard)), [4, 0, 4], 'a captain won over brings his men')
  // nobody there: nothing moves
  for (let i = 0; i < 200; i++) R.landsRetake(op, { near: 0, hold: false })
  assert(op.state == 'work' && op.wait == R.LANDS_COMING, 'the column comes without anybody')
  const first = column(R, op)
  assert(first.s == R.LANDS_COMING && first.out[0] == 'column' && op.foes == R.landsColumn(op, 0), JSON.stringify(first))
  // each column is bigger, and bigger with more players
  assert(R.landsColumn(op, 2) > R.landsColumn(op, 0))
  assert(R.landsColumn(after(R, ['turned', 'turned', 'turned'], 8), 0) > R.landsColumn(op, 0), 'the columns do not follow the number of players')
  // held by a player on his feet, a post never falls; left with fewer men than they are, it does
  op.foes = 30
  for (let i = 0; i < 100; i++) { op.men.length = 6; op.foes = 30 - i % 2; R.landsRetake(op, { near: 1, hold: true }) }
  assert.strictEqual(op.posts[1].state, 'beaten', 'lost with a player in it')
  let out = []
  for (let i = 0; i < R.LANDS_GRIP && !out.length; i++) { op.foes = 30 - i % 2; out = what(R.landsRetake(op, { near: 1, hold: false })) }
  assert.strictEqual(out[0], 'fell', 'a post left empty never falls')
  assert(op.posts[1].state == 'lost' && op.state == 'work' && op.wait == R.LANDS_NEXT)
  // the men of our side hold it alone when they are more
  column(R, op); op.men = ['a', 'a', 'a', 'a', 'a', 'a']
  for (let i = 0; i < 60; i++) { op.foes = 5 + i % 2; R.landsRetake(op, { near: 1, hold: false }) }
  assert.strictEqual(op.state, 'fight', 'lost although the soldiers hold it')
  // everybody gone: the column waits, then draws back; the post is still ours
  for (let i = 0; i < R.LANDS_AWAY; i++) out = what(R.landsRetake(op, { near: 0, hold: false }))
  assert(out[0] == 'back' && op.queue.length == 2 && op.state == 'work', out.join())
  // the second post lost: over
  column(R, op); op.men = ['a']; op.posts[op.at].guard = 0; out = []
  for (let i = 0; i < R.LANDS_GRIP && !out.length; i++) { op.foes = 20 + i % 2; out = what(R.landsRetake(op, { near: 1, hold: false })) }
  assert.strictEqual(out[out.length - 1], 'lost', 'two posts lost and still going')
  // three columns beaten: the officer runs
  op = after(R, ['turned', 'turned', 'turned'])
  for (let k = 0; k < 3; k++) { column(R, op); op.foes = 0; out = what(R.landsRetake(op, { near: 1, hold: true })); assert(out[0] == 'kept', out.join()) }
  assert(out.indexOf('flight') > 0 && op.phase == 3, out.join())
  // he gets away at the end of the time or of the road; caught, he is caught
  assert.strictEqual(R.landsFlight(op, 100), '')
  assert.strictEqual(R.landsFlight(op, 5), 'away')
  op.run.caught = true
  assert.strictEqual(R.landsFlight(op, 100), 'caught')
}

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsStart', 'landsPlan', 'landsGo', 'landsStorm', 'landsStop', 'landsRally', 'landsFallBack', 'landsReinforce', 'landsCard', 'landsPosts', 'landsPoint', 'landsCovers', 'landsPut']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const SOLARI = 'dune:solari', PURSE = { [SOLARI]: 500, 'dune:muster_atreides': 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }
let suited = false, most = 0
const EXTRA = {
  deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h, isStillsuit: () => suited,
  sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id))
}
const heard = (p, k) => p.told.indexOf('lnd.' + k) >= 0
const squad = (t, side) => tagged(t.w, 'dune_field_' + side).filter(en => en.tags.contains('dfg_land-atreides-m'))
const officer = t => t.w.entities.filter(en => en.tags.contains('dfg_land-atreides-r'))
const guards = (t, i) => t.w.entities.filter(en => en.tags.contains('dfg_land-atreides-' + i))
function open(land, plan, n, s) {
  const w = makeWorld(s), t = { w }
  t.api = boot(w, FILES, NAMES, EXTRA)
  for (let i = 0; i < (n || 1); i++) { const p = player(w, 'p' + i, 1000 + i, 1000); p.server = t.api.s; Object.assign(p.items, PURSE) }
  t.p = w.players[0]
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  t.run = (sec, every) => seconds(w, t.api, sec, i => {
    const all = tagged(w, 'dune_field').length
    most = Math.max(most, all)
    assert(all <= 40, 'too many soldiers: ' + all)
    return every ? every(i) : true
  })
  t.to = at => w.players.forEach((p, i) => { p.x = at.x + i % 3; p.z = at.z + Math.floor(i / 3); p.y = w.ground(p.x, p.z) })
  t.near = i => { const at = t.api.g.landsPosts(t.op())[i]; t.to({ x: at.x + 1, z: at.z + 1 }) }
  t.again = () => { t.api = restart(w, FILES, NAMES, EXTRA); w.players.forEach(p => { p.server = t.api.s }) }
  t.to(t.op().site); t.run(3)
  if (plan) t.api.g.landsPlan(t.api.s, t.p, plan)
  t.run(3)
  return t
}
const strike = (t, k) => squad(t, 'theirs').slice(0, k).forEach(en => kill(t.w, t.api, en))
const fall = (t, p) => { t.api.fire('EntityEvents.death', { entity: p, server: t.api.s, source: { actual: { isPlayer: () => false, getTags: () => ['dfg_land-atreides-m'] }, getType: () => 'mob' }, cancel() {} }, 'minecraft:player'); t.run(21) } // until he is on his feet
// attacks a post and strikes until its captain offers to speak
function press(t, i, fact) {
  t.op().fact = fact || 'purse'
  t.near(i); t.run(2)
  if (t.op().state != 'fight') t.api.g.landsStorm(t.api.s, t.p)
  assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
  t.p.told = []
  t.run(200, () => { if (!heard(t.p, 'fight.offer')) strike(t, 1); return !heard(t.p, 'fight.offer') })
  assert(heard(t.p, 'fight.offer'), 'no captain ever gives in')
}
// the three captains won over, by one player
function rallied(n, seed) {
  const t = open('habbanya', 'fight', n, seed)
  ;[0, 1, 2].forEach(i => {
    press(t, i)
    t.api.g.landsRally(t.api.s, t.p)
    assert(heard(t.p, 'fight.talk'), t.p.told.slice(-3).join())
    t.run(60, () => { if (!t.op().talk) strike(t, 2); return !!t.op() && t.op().state == 'fight' })
    assert.strictEqual(t.op().posts[i].state, 'turned', 'post ' + i + ' is not with us')
  })
  t.run(3, () => !t.op().phase)
  return t
}
function testRally() {
  const t = open('habbanya', 'fight', 1, 301), g = () => t.api.g
  press(t, 0)
  const had = t.p.items[SOLARI]
  // too far to be heard, or without a coin: nothing is taken
  t.to({ x: t.p.x + 30, z: t.p.z }); g().landsRally(t.api.s, t.p)
  assert(heard(t.p, 'no.ear') && t.p.items[SOLARI] == had, 'heard from anywhere')
  t.near(0); g().landsRally(t.api.s, t.p)
  assert.strictEqual(t.p.items[SOLARI], had - 24)
  g().landsRally(t.api.s, t.p)
  assert(heard(t.p, 'no.talking') && t.p.items[SOLARI] == had - 24, 'paid twice')
  // the operation is given up in the middle of a talk: the price comes back, once
  g().landsStop(t.api.s, t.p); g().landsStop(t.api.s, t.p); t.run(3)
  assert.strictEqual(t.op(), undefined)
  assert.strictEqual(t.p.items[SOLARI], had, 'the price of a talk cut short is lost or given twice')
  // he walks away from the captain: the fight goes on, the price comes back once
  const v = open('habbanya', 'fight', 1, 303)
  press(v, 0)
  const paid = v.p.items[SOLARI]
  v.api.g.landsRally(v.api.s, v.p); v.to({ x: v.p.x + 30, z: v.p.z }); v.op().foes = 9
  v.run(40)
  assert.strictEqual(v.p.items[SOLARI], paid, 'the price of a talk dropped is lost or given twice')
  // a restart in the middle of a talk: the same talk goes on, paid once
  const u = open('habbanya', 'fight', 1, 302)
  press(u, 0)
  const coins = u.p.items[SOLARI]
  u.api.g.landsRally(u.api.s, u.p); u.run(3); u.again()
  assert(u.op().talk, 'the talk is forgotten')
  u.run(20, () => u.op().posts[0].state != 'turned')
  assert.strictEqual(u.op().posts[0].state, 'turned')
  assert.strictEqual(u.p.items[SOLARI], coins - 24)
}
// the way to the victory for one player alone: three captains, three columns, the officer
function testWay() {
  const t = rallied(1, 310)
  assert(t.op().phase == 2 && heard(t.p, 'fight.return') && heard(t.p, 'do.brace'), 'the enemy House comes back without a word')
  assert(t.w.said.indexOf('lnd.won') < 0, 'won by the captains alone')
  // at all times the card says what to do
  t.p.told = []; t.api.g.landsCard(t.api.s, t.p); assert(heard(t.p, 'do.brace'), 'the card says nothing of the column')
  for (let k = 0; k < 3; k++) {
    t.near(t.op().queue[0]); t.p.told = []
    t.run(70, () => t.op().state != 'fight')
    assert(t.op().state == 'fight' && heard(t.p, 'fight.column') && heard(t.p, 'do.hold'), 'no column ' + k)
    t.run(8)
    assert(guards(t, t.op().at).length > 1, 'the captain is alone in front of the column')
    t.run(200, () => { strike(t, 1); return t.op().state == 'fight' && t.op().phase == 2 })
    assert(heard(t.p, 'fight.kept'), 'the post is not kept')
  }
  assert(t.op().phase == 3 && heard(t.p, 'fight.flight') && heard(t.p, 'do.run'), 'nobody says that the officer runs')
  t.run(3)
  assert.strictEqual(officer(t).length, 1)
  const had = t.p.items[SOLARI], day = t.w.said.length
  kill(t.w, t.api, officer(t)[0]); t.run(3)
  assert(t.w.said.slice(day).indexOf('lnd.won') >= 0 && heard(t.p, 'fight.caught'))
  assert.strictEqual(t.p.items[SOLARI] - had, 100, 'the purse of the officer')
  t.run(12)
  assert.strictEqual(tagged(t.w, 'dune_field').length, 0, 'soldiers left')
  // he gets away: the land is won all the same, with a smaller purse
  const u = rallied(1, 311)
  Object.assign(u.op(), { queue: [2], wait: 1 }); u.near(2); u.run(3)
  u.run(200, () => { strike(u, 2); return u.op().phase == 2 })
  const coins = u.p.items[SOLARI]
  u.run(130, () => !!u.op())
  assert(!u.op() && heard(u.p, 'fight.away') && u.w.said.indexOf('lnd.won') >= 0, 'the officer runs for ever')
  assert.strictEqual(u.p.items[SOLARI] - coins, 80)
  assert.deepStrictEqual(t.w.bad.concat(u.w.bad), [])
}
// two posts left to the enemy: lost, and said
function testLost() {
  const t = rallied(1, 320)
  t.run(500, () => {
    const op = t.op()
    if (!op) return false
    if (op.men.length) op.men = []
    op.reserve = 0
    op.posts.forEach(o => { o.guard = 0 })
    const at = t.api.g.landsPosts(op)[op.state == 'fight' ? op.at : op.queue[0]]
    t.to({ x: at.x + 40, z: at.z })
    if (op.state == 'fight') op.empty = 0
    return true
  })
  assert(heard(t.p, 'fight.fell') && heard(t.p, 'fight.last'), 'a post falls without a word')
  assert(t.w.said.indexOf('lnd.lost') >= 0 && !t.op(), 'two posts lost and nothing ends')
}
// a restart in the middle of a column, then of the flight: nobody doubled, nobody lost
function testRestarts() {
  const t = rallied(2, 330)
  t.near(t.op().queue[0]); t.run(75, () => t.op().state != 'fight'); t.run(12); strike(t, 2); t.run(5)
  const count = () => { const op = t.op(); return JSON.stringify([op.phase, op.state, op.at, op.queue, op.foes, op.men.length + op.reserve, op.posts.map(o => o.guard), op.lostPosts]) }
  const was = count(), seen = [squad(t, 'theirs').length, squad(t, 'ours').length]
  t.again()
  assert.strictEqual(count(), was, 'the column is not the same after a restart')
  assert.strictEqual(tagged(t.w, 'dune_field').length, 0, 'soldiers of before the stop')
  t.run(25)
  assert(squad(t, 'theirs').length <= t.op().foes && squad(t, 'ours').length <= t.op().men.length, 'soldiers doubled')
  assert(squad(t, 'theirs').length >= Math.min(seen[0], t.op().foes) && squad(t, 'ours').length > 0, 'nobody comes back')
  assert(guards(t, t.op().at).length <= t.op().posts[t.op().at].guard, 'guards doubled')
  Object.assign(t.op(), { queue: [t.op().at] })
  t.run(200, () => { strike(t, 3); return t.op().phase == 2 })
  assert.strictEqual(t.op().phase, 3)
  t.run(11)
  const at = Object.assign({}, t.op().run.at), left = t.op().run.t
  t.again()
  assert(Math.abs(t.op().run.t - left) <= 5 && Math.hypot(t.op().run.at.x - at.x, t.op().run.at.z - at.z) < 40, 'the flight starts again')
  t.run(5)
  assert.strictEqual(officer(t).length, 1, officer(t).length + ' officers after a restart')
}
// eight players and full posts: under the cap (run counts every second)
function testCrowd() {
  const t = rallied(8, 340)
  for (let i = 0; i < 4; i++) t.api.g.landsReinforce(t.api.s, t.p)
  t.near(t.op().queue[0]); t.run(75, () => t.op().state != 'fight')
  t.op().foes = 60; t.run(40)
  assert(tagged(t.w, 'dune_field').length > 20, 'the crowd is not there')
  assert.deepStrictEqual(t.w.bad, [])
}
// the Basin: the six men dead, the player is told, may fall back, and keeps the walls
function testAlone() {
  const go = seed => {
    const t = open('imperial_basin', 'wall', 1, seed), g = t.api.g
    t.op().fact = 'x'
    g.landsCovers(t.op()).forEach(c => { for (let side = 0; side < 7; side++) for (let y = 64; y < 66; y++) {
      const q = { x: Math.floor(c.x - t.op().site.dx * 2 - t.op().site.dz * (side - 3)), z: Math.floor(c.z - t.op().site.dz * 2 + t.op().site.dx * (side - 3)) }
      t.w.blocks[q.x + ',' + y + ',' + q.z] = { id: 'minecraft:oak_planks', mine: true }
    } })
    t.run(4); t.to(g.landsPoint(t.op(), 60, 0)); g.landsGo(t.api.s, t.p)
    assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
    t.run(3)
    t.op().falls = 1 // brought down once with the squad
    assert(!t.api.g.landsFallBack(t.api.s, t.p), 'the squad is there and the attack can be dropped for nothing')
    t.w.rows = []; t.p.told = []
    squad(t, 'ours').forEach(en => kill(t.w, t.api, en)); t.run(3)
    return t
  }
  const t = go(350)
  assert(heard(t.p, 'fight.alone'), 'the squad dies without a word')
  assert(t.w.rows.some(q => q.translate == 'dune.lnd.button.retreat'), 'no way out is shown')
  t.p.told = []; t.run(20); assert(!heard(t.p, 'fight.alone'), 'said again and again')
  const walls = Object.keys(t.w.blocks).filter(k => t.w.blocks[k].mine).length
  assert(t.api.g.landsFallBack(t.api.s, t.p))
  assert(t.op().state == 'plan' && t.op().plan == '', JSON.stringify(t.op().state))
  t.run(12)
  assert.strictEqual(squad(t, 'theirs').length + squad(t, 'ours').length, 0, 'soldiers stay after the retreat')
  assert.strictEqual(Object.keys(t.w.blocks).filter(k => t.w.blocks[k].mine).length, walls, 'the walls are gone')
  t.api.g.landsPlan(t.api.s, t.p, 'wall'); t.run(4)
  assert.deepStrictEqual(Array.from(t.op().cover), [1, 1, 1], 'the walls count no more')
  // he goes on alone: the fall of before does not count, the second one ends it
  const u = go(351)
  fall(u, u.p); assert(u.op(), 'one fall ends it')
  fall(u, u.p); u.run(2); assert(!u.op() && u.w.said.indexOf('lnd.lost') >= 0, 'alone, falls cost nothing')
}
// what is hidden stays hidden: only the investigation says that one captain sells twice
function testPurse() {
  const t = open('habbanya', 'pay', 1, 360)
  t.op().fact = 'purse'; t.op().known = false
  t.p.told = []; t.api.g.landsCard(t.api.s, t.p)
  assert(heard(t.p, 'purse.plain') && !heard(t.p, 'purse'), 'the price gives the hidden fact away')
  t.op().known = true; t.p.told = []; t.api.g.landsCard(t.api.s, t.p)
  assert(heard(t.p, 'purse'))
}
// said before leaving, on the card, and in red to whoever has no stillsuit
function testDesert() {
  const t = open('habbanya', 'fight', 1, 370)
  t.p.told = []; suited = false; t.api.g.landsCard(t.api.s, t.p)
  assert(heard(t.p, 'sand') && heard(t.p, 'heat.bare'), 'nothing is said of the worm and the heat')
  t.p.told = []; suited = true; t.api.g.landsCard(t.api.s, t.p)
  assert(heard(t.p, 'sand') && heard(t.p, 'heat') && !heard(t.p, 'heat.bare'))
}

// ---------- the same checks on broken scripts: each defect must be seen ----------
const RULES = 'dune_lands_habbanya.js', GAME = 'dune_lands_retake.js', MAIN = 'dune_lands.js', ENGINE = 'dune_lands_engine.js'
const DEFECTS = [
  ['he speaks at once', testParley, RULES, 'op.foes * 2 <= op.top', 'true'],
  ['he speaks to nobody', testParley, RULES, 'here.indexOf(op.talk.who) >= 0', 'true'],
  ['a talk never ends', testParley, RULES, 'op.talk.idle >= LANDS_TIRED', 'false'],
  ['the price is kept', testParley, RULES, "op.owed = (op.owed || []).concat([{ who: op.talk.who, cost: op.talk.cost }])", ''],
  ['he does not wait for the answer', testParley, RULES, 'op.hears--; op.open = op.hears > 0', ''],
  ['the feud is forgotten', testProud, RULES, "op.fact == 'feud' && ", 'false && '],
  ['the columns come without anybody', testColumns, RULES, 'if (!x.near || --op.wait > 0)', 'if (--op.wait > 0)'],
  ['a post with a player in it falls', testColumns, RULES, 'weak = !x.hold && ', 'weak = '],
  ['a post never falls', testColumns, RULES, "op.grip >= LANDS_GRIP ? 'fell'", "false ? 'fell'"],
  ['the soldiers hold nothing', testColumns, RULES, 'op.men.length + (o.guard || 0) < op.foes', 'true'],
  ['two posts lost is nothing', testColumns, RULES, 'if (op.lostPosts >= 2)', 'if (false)'],
  ['the same columns for eight players', testColumns, RULES, 'LANDS_GROW = 0.25', 'LANDS_GROW = 0'],
  ['heard from anywhere', testRally, GAME, 'if (landsHearers(op, [p]).length == 0)', 'if (false)'],
  ['the price is given twice', testRally, GAME, '  op.owed = []\n', ''],
  ['the price is never given back', testRally, GAME, "fieldGive(s, q.who, 'dune:solari', q.cost, 'back.lands_retake')", ''],
  ['won without a fight', testWay, MAIN, '{ landsComeBack(s, op); return }', '{ landsWon(s, op); return }'],
  ['the captain fights alone', testWay, GAME, '? LANDS_GUARD : 1) : 1', '? 1 : 1) : 1'],
  ['the officer brings nothing', testWay, RULES, 'caught: 40', 'caught: 0'],
  ['he runs for ever', testWay, RULES, "return op.run.t <= 0 || off < 8 ? 'away' : ''", "return ''"],
  ['a post falls without a word', testLost, GAME, "say(ev.what == 'kept' ? 'green' : 'red', 'fight.' + ev.what, landsPostName(ev.post))", "say('green', 'fight.kept', landsPostName(ev.post))"],
  ['two officers', testRestarts, GAME, 'all.forEach((en, i) => { if (i > 0) en.discard() })\n  const post = landsPosts(op)[op.at], him = all[0]', 'const post = landsPosts(op)[op.at], him = null'],
  ['the flight starts again', testRestarts, GAME, 'if (op.run.t % 5 == 0) landsPut(s)', 'op.run.at = null; return'],
  ['the squad dies in silence', testAlone, ENGINE, "op.alone = true; op.falls = 0; out.push({ what: 'alone' })", ''],
  ['the falls of before count', testAlone, ENGINE, 'op.alone = true; op.falls = 0;', 'op.alone = true;'],
  ['no way out', testAlone, MAIN, "if (ev.what == 'alone') { landsWarnAlone(s, near); landsPut(s) }", ''],
  ['the walls and the plan are kept as launched', testAlone, ENGINE, "  op.state = 'plan'\n  op.plan = ''\n  op.paid = {}", "  op.state = 'fight'"],
  ['the hidden fact in the price', testPurse, MAIN, "op.known ? TR('lnd.purse', ", "true ? TR('lnd.purse', "],
  ['nothing said of the heat', testDesert, GAME, "suit ? 'lnd.heat' : 'lnd.heat.bare'", "'lnd.heat'"]
]
const TESTS = [testParley, testProud, testColumns, testRally, testWay, testLost, testRestarts, testCrowd, testAlone, testPurse, testDesert]
TESTS.forEach(f => f())
console.log(`lands habbanya: captains, columns, officer, restarts, the lone player and the warnings hold; at most ${most} soldiers`)
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const src = read(file).replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file) ? src.split(from).join(to) : real(path, ...a)
  let caught = ''
  try { test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] || 'failed' } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`lands habbanya ok, ${DEFECTS.length} defects put back and all seen`)
