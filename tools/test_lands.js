// The lands of the war map (dune_lands_engine.js, dune_lands.js): node tools/test_lands.js
// First the rules alone, with a fixed seed and stand-in players; then the game side on the false server (fake_game.js).
// The stand-in players are guesses: they rank the plans, they do not measure the game.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')
let seed = 1
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

// ---------- the rules ----------
function rules() {
  const E = vm.createContext({ console })
  ;['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js', 'dune_lands_habbanya.js'].forEach(f => vm.runInContext(read(f), E, { filename: f }))
  return vm.runInContext('({ LANDS_RULES, LANDS_PRICE, LANDS_COVER, LANDS_HELD, LANDS_IDLE, LANDS_REPLY, LANDS_REST, LANDS_COIN, LANDS_SHARE, WAR_HOUSES, warNew, warFoes, landsNew, landsPrize, landsFoe, landsClosed, landsOpen, landsChoose,' +
  'landsRefund, landsFeed, landsForce, landsLeftMen, landsLaunch, landsCross, landsBrawl, landsAttack, landsHunt, landsBuy, landsTurn, landsWants, landsWord, landsLeft, landsMurder, landsSettle, landsTurnDay, landsTold, landsAccept, landsIdle, landsCoin, landsNext, landsReady, landsRush, landsPass, landsWalk, landsSpots, landsWays, landsStill, LANDS_STILL, LANDS_ROUGH, LANDS_RUSH, LANDS_CALL, LANDS_SALVO, LANDS_BOUND })', E)
}
let R = rules()
const HOUSES = Object.keys(R.WAR_HOUSES)
const TROOP = ['a', 'a', 'a', 'a', 'a', 'a']
const fresh = (land, plan, fact) => {
  const d = R.landsNew(), st = R.warNew(), op = R.landsOpen(d, st, 'atreides', land, 'harkonnen', 1, 1, rnd)
  op.fact = fact
  if (plan) R.landsChoose(op, plan, R.LANDS_PRICE[plan].order ? TROOP : [])
  return { d, st, op }
}
// One currency for the two tables: solari. An order of three men is sold 24, so a man is worth 8, in a troop as in a garrison;
// a minute of work is paid 5 elsewhere in the pack, 16 goods are a minute and fetching them a trip of 2.5 (the rules of the hours).
const MAN = 8, MINUTE = 5
// Arms: a player strikes down one enemy in 5 s, a soldier one in 16 s; an enemy fells a soldier in 60 s, and a player who has taken 60 s of blows falls
function clash(op, w) {
  const alive = Math.min(op.foes, 12), men = op.men.length
  op.foes = Math.max(0, op.foes - (rnd() < (w.off ? 0 : 1 / 5) + men / 16 ? 1 : 0))
  if (men && rnd() < alive * (men / (men + 2)) / 60) { op.men.pop(); op.lost = (op.lost || 0) + 1 }
  R.landsFeed(op) // the dead are replaced from the camp
  if (!w.off || !men) w.hurt += alive * (men ? 2 / (men + 2) : 1) // w.off: the player is away at a signal
  if (w.hurt > 60) { w.hurt = 0; op.falls++ }
}
// What a crossing of the Basin leaves: the prize and the garrison when it is won, less the men who fell
function basin(plan, fact, wall) {
  const { op } = fresh('imperial_basin', plan, fact), w = { hurt: 0 }, n = op.men.length + (op.reserve || 0)
  const end = won => ({ won, gain: (won ? R.LANDS_SHARE + MAN * R.LANDS_HELD[plan] : 0) - MAN * Math.min(6, n - R.landsLeftMen(op)) })
  op.cover = [wall, wall, wall]
  R.landsLaunch(op)
  for (let t = 0; t < 1000; t++) {
    // the player waits behind each wall for a salvo to pass, then runs
    const ev = R.landsCross(op, { near: true, leg: Math.min(3, 1 + Math.floor(t / 20)), close: t > 75 }, rnd)
    if (ev.some(e => e.what == 'won')) return end(true)
    if (ev.some(e => e.what == 'lost')) return end(false)
    ev.forEach(e => { if (e.what == 'salvo' && e.aimed && plan == 'feint') w.hurt += 25 })
    if (op.assault) clash(op, w)
  }
  return end(false)
}
const mean = fn => { let a = 0; for (let i = 0; i < 1000; i++) a += fn(); return Math.round(a) / 1000 }
// each plan is the right one for one fact, and none for two
function ranks(table, land) {
  const best = {}
  R.LANDS_RULES[land].facts.forEach(fact => { best[fact] = Object.keys(table[fact]).sort((a, b) => table[fact][b] - table[fact][a])[0] })
  if (process.argv[2] == 'x') console.log(land, table, best)
  assert.strictEqual(new Set(Object.values(best)).size, 3, land + ': a plan is never the right one ' + JSON.stringify({ table, best }))
  // and the fact at the same place in the list is the one that goes against it
  R.LANDS_RULES[land].plans.forEach((plan, i) => {
    const facts = R.LANDS_RULES[land].facts
    assert(facts.every(f => f == facts[i] || table[f][plan] > table[facts[i]][plan]), `${land}: ${facts[i]} does not hurt ${plan} ` + JSON.stringify(table))
  })
}
// A player who runs ahead at the worst moment does not take the squad under the shells: behind full walls nobody falls in the open
function testSalvo() {
  for (let when = 0; when < R.LANDS_SALVO; when++) {
    const { op } = fresh('imperial_basin', 'wall', R.LANDS_RULES.imperial_basin.facts[1]), seen = []
    op.cover = [1, 1, 1]
    R.landsLaunch(op)
    for (let t = 0; t < 80; t++) R.landsCross(op, { near: true, leg: t < when ? 0 : 3, close: false }, rnd).forEach(e => {
      seen.push(e.what)
      if (e.what == 'salvo' && op.leg > 0) assert(op.t - op.moved >= R.LANDS_BOUND, 'the squad is in the open when the shells fall, start ' + when)
    })
    assert.strictEqual(seen.filter(k => k == 'bound').length, 3, 'the squad never arrives, start ' + when)
    assert(seen.filter(k => k == 'wait').length <= 3, 'the same words every second')
  }
}
function testBasinRules() {
  const table = {}, L = R.LANDS_RULES.imperial_basin
  L.facts.forEach(fact => { table[fact] = {}; L.plans.forEach(plan => { table[fact][plan] = mean(() => basin(plan, fact, 1).gain) }) })
  ranks(table, 'imperial_basin')
  // the cover decides: the same plan on bare ground is far worse, and nobody crosses the open in line
  L.plans.forEach((plan, i) => {
    const kind = L.facts[(i + 1) % 3], bare = mean(() => basin(plan, kind, 0).won ? 1 : 0), built = mean(() => basin(plan, kind, 1).won ? 1 : 0)
    if (process.argv[2] == 'x') console.log(plan, 'bare', bare, 'hired', mean(() => basin(plan, kind, 0.5).won ? 1 : 0), 'built', built)
    assert(built > 0.6 && built > bare + 0.15, `cover must matter for ${plan}: ${bare} ${built}`)
  })
}
// Habbanya: the price of each way, less the garrison it leaves
function testErgRules() {
  const left = plan => MAN * R.LANDS_HELD[plan]
  const pay = fact => { // a player who reads the three sentences pays the two honest captains first
    const { op } = fresh('habbanya', 'pay', fact)
    let spent = R.LANDS_PRICE.pay.solari
    const crook = op.posts.findIndex(o => o.crook)
    ;[0, 1, 2].filter(i => i != crook).concat([crook]).forEach(i => { while (R.landsBuy(op, i) == 'short') { op.paid.solari = (op.paid.solari || 0) + R.LANDS_COIN; spent += R.LANDS_COIN } })
    assert.strictEqual(R.landsLeft(op), 0)
    assert.strictEqual(op.alarm, 0)
    return left('pay') - spent + (op.paid.solari || 0)
  }
  const turn = fact => {
    const { op } = fresh('habbanya', 'turn', fact)
    let goods = 0
    for (let k = 0; k < 3; k++) {
      const i = [0, 1, 2].filter(j => op.posts[j].state == 'held' && (op.posts[j].after < 0 || op.posts[op.posts[j].after].state != 'held'))[0]
      goods += R.landsWants(op, i)
      assert.strictEqual(R.landsTurn(op, i, 999), 'turned')
    }
    assert.strictEqual(op.alarm, 0)
    return left('turn') - MINUTE * (goods / 16 + 2.5)
  }
  // runs: how many signals the player goes to cut, 70 blocks from post to post; meanwhile the men fight without a leader.
  // wait: he lets the last post come to him; if not he strikes it first
  const HIKE = 16
  const storm = (fact, runs, wait) => {
    const { op } = fresh('habbanya', 'fight', fact), w = { hurt: 0 }
    let t = 0, cuts = 0, helped = 0
    for (let i = 0; i < 3; i++) {
      if (i < 2 || !wait) assert(R.landsAttack(op, i))
      else for (let k = 0; k < R.LANDS_RUSH; k++, t++) assert.strictEqual(R.landsRush(op), k == R.LANDS_RUSH - 1, 'the last post does not come on time')
      let at = i, to = i, left = 0, went = 0
      for (; t < 2000 && op.state == 'fight'; t++) {
        const lit = Object.keys(op.signs).map(Number)
        if (left > 0) { if (--left == 0) at = to } else if (at == i || lit.indexOf(at) < 0) {
          to = went < runs && lit.length ? lit[0] : i
          if (to != at) { left = HIKE; went += to != i ? 1 : 0 }
        }
        w.off = left > 0 || at != i
        const ev = R.landsBrawl(op, { near: true, at: left > 0 ? [] : [at] })
        ev.forEach(e => { if (e.what == 'cut') cuts++; if (e.what == 'help') helped++ })
        if (ev.some(e => e.what == 'lost')) return { won: false, cuts, helped, gain: -MINUTE * t / 60 - MAN * 6 }
        if (op.state == 'fight') clash(op, w)
      }
    }
    return { won: true, cuts, helped, gain: left('fight') - MINUTE * t / 60 - MAN * Math.min(6, op.lost || 0) }
  }
  const table = {}, L = R.LANDS_RULES.habbanya
  if (process.argv[2] == 'x') L.facts.forEach(fact => [0, 1, 2].forEach(runs => [false, true].forEach(wait => console.log(fact, 'runs', runs, 'wait', wait, ...['gain', 'won', 'cuts', 'helped'].map(k => k + ' ' + mean(() => Number(storm(fact, runs, wait)[k])))))))
  L.facts.forEach(fact => { table[fact] = { pay: mean(() => pay(fact)), turn: mean(() => turn(fact)), fight: mean(() => storm(fact, 2).gain) } })
  ranks(table, 'habbanya')
  const win = L.facts.map(fact => mean(() => storm(fact, 2).won ? 1 : 0))
  if (process.argv[2] == 'x') console.log('storm won', win)
  assert(win[0] > 0.6 && win[1] > 0.6, 'the fight must be possible ' + win)
  // the player has something to do in this fight: to run and cut the signals is worth more than to stay in the crowd
  const stay = mean(() => storm('purse', 0).gain)
  assert(table.purse.fight > stay + 2, `the signals change nothing: ${stay} ${table.purse.fight}`)
}
// The riddle of the captains, for every arrangement: the two honest ones tell the truth, and only one pair of neighbours
// agrees on what one of them lacks. The third is the one who sells twice
const agree = words => [0, 1, 2].filter(k => words[(k + 1) % 3].next == words[(k + 2) % 3].self)
function testRiddle() {
  const all = ['bread', 'water', 'sheet'], orders = []
  all.forEach(a => all.forEach(b => all.forEach(c => { if (new Set([a, b, c]).size == 3) orders.push([a, b, c]) })))
  for (let c = 0; c < 3; c++) [1, 2].forEach(lie => orders.forEach(wants => {
    const { op } = fresh('habbanya', '', 'purse')
    op.lie = lie
    op.posts.forEach((o, i) => { o.crook = i == c; o.want = wants[i] })
    const words = [0, 1, 2].map(i => R.landsWord(op, i))
    words.forEach((w, i) => { if (i != c) assert.deepStrictEqual([w.self, w.next], [wants[i], wants[(i + 1) % 3]], 'an honest captain lies') })
    assert.deepStrictEqual(agree(words), [c], 'the riddle has not one answer: ' + JSON.stringify({ c, wants, words }))
  }))
  // every opening gives one of these arrangements
  for (let i = 0; i < 200; i++) {
    const { op } = fresh('habbanya', '', 'purse')
    assert.deepStrictEqual(agree([0, 1, 2].map(k => R.landsWord(op, k))), [op.posts.findIndex(o => o.crook)])
  }
}
function testWarRules() {
// no closed door: every House finds an enemy in both lands, whoever holds them and with every truce signed
HOUSES.forEach(house => Object.keys(R.LANDS_RULES).forEach(land => HOUSES.concat([house]).forEach(owner => {
  [true, false].forEach(peace => {
    const st = R.warNew(), d = R.landsNew()
    st.own[land] = owner
    const foes = peace ? [] : R.warFoes(st, house), foe = R.landsFoe(st, house, land, foes)
    assert(foe && foe != house, house + ' ' + land)
    assert.strictEqual(R.landsClosed(d, st, house, land), '')
    const op = R.landsOpen(d, st, house, land, foe, 1, 1, rnd), prize = R.landsPrize(st, house, land, foes)
    R.landsChoose(op, R.LANDS_RULES[land].plans[0], [])
    const before = JSON.stringify(st.own)
    R.landsSettle(d, st, op, true, prize, false)
    if (prize == 'pass') assert.strictEqual(JSON.stringify(st.own), before)
    if (prize == 'take') assert.strictEqual(st.own[land], house)
    assert(st.men[land] >= 0 && st.men[land] <= 24)
    assert.strictEqual(R.landsClosed(d, st, house, land), 'done')
    st.day += R.LANDS_REST
    assert.strictEqual(R.landsClosed(d, st, house, land), '')
  })
})))
// refunds: a plan that is changed gives its stores back; what was used on the day does not come back
{
  const { op } = fresh('imperial_basin', 'guns', 'shells')
  assert.deepStrictEqual({ ...R.landsRefund(op) }, { powder: 8, order: 2 })
  R.landsLaunch(op)
  assert.deepStrictEqual({ ...R.landsRefund(op) }, { order: 2 })
  op.men = ['a', 'a']
  assert.deepStrictEqual({ ...R.landsRefund(op) }, {})
}
// a plan paid without muster orders never gives any back, whoever fights in the end
{
  const { op } = fresh('habbanya', 'pay', 'purse')
  op.posts.forEach(o => { o.state = 'bought' })
  op.alarm = 2
  R.landsHunt(op, 'smuggler_trooper')
  assert.strictEqual(op.men.length, 3)
  assert.strictEqual(R.landsRefund(op).order, undefined, 'no muster order was paid')
}
// the three answers of a leader, acted on or left alone, and nothing hangs for ever
;['strike', 'offer', 'dig'].forEach(kind => [true, false].forEach(act => {
  const { d, st, op } = fresh('habbanya', 'turn', 'purse')
  const temper = () => ({ bold: kind == 'strike' ? 9 : 1, greedy: kind == 'offer' ? 9 : 1, patient: kind == 'dig' ? 9 : 1 })
  R.landsSettle(d, st, op, true, 'take', false)
  assert.strictEqual(st.men.habbanya, 10)
  assert.strictEqual(R.landsTurnDay(d, st, temper).length, 0, 'the answer waits for the next war day')
  st.day++
  const told = R.landsTurnDay(d, st, temper)
  assert.strictEqual(told.length, 1)
  assert.strictEqual(told[0].answer.kind, kind)
  if (act) {
    assert.strictEqual(R.landsAccept(d, st, R.landsTold(d, 'atreides')[0]), kind == 'offer' ? 40 : 0)
    assert.strictEqual(st.men.habbanya, { strike: 13, offer: 6, dig: 10 }[kind])
  } else {
    for (let i = 0; i < R.LANDS_REPLY; i++) { st.day++; R.landsTurnDay(d, st, temper) }
    assert.strictEqual(st.men.habbanya, { strike: 6, offer: 10, dig: 10 }[kind])
  }
  assert.strictEqual(Object.keys(d.answers).length, 0)
  const next = R.landsOpen(d, st, 'atreides', 'imperial_basin', 'harkonnen', 1, 1, rnd)
  assert.strictEqual(next.dug || 0, kind == 'dig' && !act ? 3 : 0)
}))
}

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsMem', 'landsStart', 'landsPlan', 'landsGo', 'landsDig', 'landsScout', 'landsFill', 'landsStop', 'landsTalk', 'landsDeal', 'landsStorm', 'landsAnswer', 'landsCard', 'landsTable',
  'landsPlans', 'landsLook', 'landsTest', 'landsPoint', 'landsPosts', 'landsCovers', 'landsDawn', 'landsPick', 'landsHolds', 'landsMine', 'frontForceOpen', 'frontSite', 'frontMem', 'outpostGet', 'warGet', 'warPut']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const EXTRA = {
  deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h,
  sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id))
}
const SOLARI = 'dune:solari', ORDER = 'dune:muster_atreides', PURSE = { [SOLARI]: 500, [ORDER]: 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }
const field = w => tagged(w, 'dune_field').length
const heard = (p, k) => p.told.indexOf('lnd.' + k) >= 0
let most = 0
// a captain who is not won over never stands within sight (28 blocks) of the men of the players: they would strike him down
const calm = t => tagged(t.w, 'dune_field_theirs').filter(en => !en.tags.contains('dfg_land-atreides-m')).forEach(c =>
  tagged(t.w, 'dune_field_ours').forEach(m => assert(Math.hypot(c.x - m.x, c.z - m.z) > 28, 'the men of the players strike a captain down')))
function open(land, plan, n, s, before) {
  const w = makeWorld(s), t = { w }
  if (before) before(w)
  t.api = boot(w, FILES, NAMES, EXTRA)
  for (let i = 0; i < (n || 1); i++) { const p = player(w, 'p' + i, 1000 + i, 1000); p.server = t.api.s; Object.assign(p.items, PURSE) }
  t.p = w.players[0]
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  assert(t.op(), t.p.told.join())
  if (plan) { t.api.g.landsPlan(t.api.s, t.p, plan); assert.strictEqual(t.op().plan, plan, t.p.told.join()) }
  t.run = (sec, every) => seconds(w, t.api, sec, i => { most = Math.max(most, field(w)); assert(field(w) <= 40, 'too many soldiers: ' + field(w)); calm(t); return every ? every(i) : true })
  t.to = at => w.players.forEach((p, i) => { p.x = at.x + i; p.z = at.z; p.y = w.ground(p.x, p.z) })
  // from the start of the Basin; without any cover a second click is asked for
  t.launch = () => {
    t.to(t.api.g.landsPoint(t.op(), 60, 0)); t.p.told = []
    t.api.g.landsGo(t.api.s, t.p)
    if (heard(t.p, 'go.bare')) { assert.strictEqual(t.op().state, 'work'); t.api.g.landsGo(t.api.s, t.p) }
    assert.strictEqual(t.op().state, 'fight', t.p.told.join())
  }
  t.go = () => { t.to(t.op().site); t.run(3); assert(t.op().site.firm, 'the ground is never firm') }
  t.again = () => { t.api = restart(w, FILES, NAMES, EXTRA); w.players.forEach(p => { p.server = t.api.s }); t.landed = w.entities.length }
  t.day = k => { for (let i = 0; i < (k || 1); i++) { const st = t.api.g.warGet(t.api.s); st.day++; t.api.g.warPut(t.api.s, st); t.api.g.landsDawn(t.api.s, st) } }
  return t
}
// everything is gone: no soldier, no flag, no operation; what the player built still stands
function empty(t, built, why) {
  assert.strictEqual(t.op(), undefined, why + ': the operation is still there')
  t.run(12)
  assert.strictEqual(field(t.w), 0, why + ': soldiers left')
  const left = Object.keys(t.w.blocks).filter(k => t.w.blocks[k] && !t.w.blocks[k].mine)
  assert.deepStrictEqual(left, [], why + ': blocks left')
  assert.strictEqual(Object.keys(t.w.blocks).length, built, why + ': a block of the player is gone')
  assert.deepStrictEqual(t.w.bad, [], why)
}
// The player builds the covers: 7 columns, two high, towards the battery
function build(t, wide, id, ahead) {
  const op = t.op(), g = t.api.g
  let n = 0
  g.landsCovers(op).forEach(c => { for (let side = 0; side < (wide || 7); side++) for (let y = 64; y < 66; y++) {
    const k = ahead === undefined ? 2 : ahead
    const q = { x: Math.floor(c.x - op.site.dx * k - op.site.dz * (side - 3)), z: Math.floor(c.z - op.site.dz * k + op.site.dx * (side - 3)) }
    t.w.blocks[q.x + ',' + y + ',' + q.z] = { id: id || 'minecraft:oak_planks', mine: true }
    n++
  } })
  return n
}
const strike = (t, k) => tagged(t.w, 'dune_field_theirs').filter(en => en.tags.contains('dfg_land-atreides-m')).slice(0, k || 1).forEach(en => kill(t.w, t.api, en))
// from the start to the battery, waiting at each wall
function cross(t) {
  let i = 0
  return () => {
    const op = t.op()
    if (!op || op.state != 'fight') return false
    const far = op.assault ? 8 : Math.max(8, 60 - Math.floor(i / 20) * 15)
    t.to(t.api.g.landsPoint(op, far, 0))
    if (op.assault) strike(t, 1)
    i++
    return true
  }
}
const near = (t, i) => { const at = t.api.g.landsPosts(t.op())[i]; t.to({ x: at.x + 1, z: at.z + 1 }) }
// Habbanya once the three posts are ours: the columns, struck down one after the other, then the officer
function keep(t, why) {
  t.run(3, () => t.op() && !t.op().phase)
  assert.strictEqual(t.op() && t.op().phase, 2, why + ': the enemy House does not come back')
  assert(t.w.said.indexOf('lnd.won') < 0, why + ': won before the columns')
  t.run(600, () => {
    const op = t.op()
    if (!op) return false
    if (op.phase == 3) { t.w.entities.filter(en => en.tags.contains('dfg_land-atreides-r')).forEach(en => kill(t.w, t.api, en)); return true }
    if (op.queue.length) near(t, op.queue[0])
    strike(t, 2)
    return true
  })
  assert(t.w.said.indexOf('lnd.won') >= 0, why + ': not won')
}
const captain = (t, i) => t.w.entities.filter(e => e.tags.contains('dfg_land-atreides-' + i))
// the Basin, with each plan, from the opening to the victory
function testGame() {
;['wall', 'guns', 'feint'].forEach((plan, k) => {
  const t = open('imperial_basin', plan, 1, 20 + k)
  t.go()
  assert(t.op().blocks.length > 0, 'the battery shows no flag')
  t.op().fact = 'x' // no fact: only the road is under test here
  const built = build(t)
  t.run(4)
  const good = t.op().cover.slice(0, plan == 'wall' ? 3 : plan == 'guns' ? 1 : 2)
  assert(good.every(c => c == 1), plan + ' cover is not seen: ' + good)
  t.api.g.landsGo(t.api.s, t.p)
  assert(heard(t.p, 'no.start'), 'launched from anywhere')
  t.to(t.api.g.landsPoint(t.op(), 60, 0))
  t.api.g.landsGo(t.api.s, t.p)
  assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
  const sol = t.p.items[SOLARI]
  t.run(900, cross(t))
  assert(t.w.said.indexOf('lnd.won') >= 0, plan + ' was not won')
  assert(t.p.items[SOLARI] >= sol + 60, 'no share')
  empty(t, built, 'basin ' + plan)
  // a leader answers at the next dawn, and the House acts on it or not
  t.day()
  assert(t.p.told.some(x => x.indexOf('lnd.ask.') == 0), 'the leader is silent')
  if (k % 2) t.api.g.landsAnswer(t.api.s, t.p, 'imperial_basin'); else t.day(3)
  assert.strictEqual(Object.keys(t.api.g.landsGet(t.api.s).answers).length, 0)
  t.api.g.landsStart(t.api.s, t.p, 'imperial_basin')
  assert(heard(t.p, 'no.done'))
  assert.deepStrictEqual(t.w.bad, [])
})
// natural stone is no wall; a wall one block high is no wall; hired diggers give half
{
  const t = open('imperial_basin', 'wall', 1, 30)
  t.go(); build(t, 7, 'minecraft:sandstone'); t.run(4)
  assert.strictEqual(t.op().cover[0], 0)
  const n = build(t, 4); t.run(4)
  assert(Math.abs(t.op().cover[0] - 4 / 7) < 0.01)
  t.api.g.landsDig(t.api.s, t.p)
  assert(t.op().hired && n > 0)
  // given up by a second click only, with the stores back
  const orders = t.p.items['dune:muster_atreides'] || 0
  t.api.g.landsStop(t.api.s, t.p); assert(t.op()); t.api.g.landsStop(t.api.s, t.p)
  assert.strictEqual((t.p.items['dune:muster_atreides'] || 0) - orders, 2)
  empty(t, Object.keys(t.w.blocks).filter(k => t.w.blocks[k].mine).length, 'given up')
}
// Habbanya bought: the player talks to the captains by hand, pays the honest two, then the last one
{
  const t = open('habbanya', '', 1, 40), g = () => t.api.g, s = () => t.api.s
  t.go()
  ;[0, 1, 2].forEach(i => {
    near(t, i); t.run(2)
    assert.strictEqual(captain(t, i).length, 1, 'no captain at post ' + i)
    t.p.told = []
    t.api.fire('ItemEvents.entityInteracted', { target: captain(t, i)[0], server: s(), player: t.p, hand: 'MAIN_HAND', cancel() {} })
    t.run(1)
    assert(heard(t.p, 'says'), 'the captain does not speak')
  })
  assert(t.op().known, 'two captains tell the fact')
  g().landsDeal(s(), t.p, 'pay'); assert(heard(t.p, 'no.plan'))
  g().landsPlan(s(), t.p, 'pay')
  const crook = t.op().posts.findIndex(o => o.crook), order = [0, 1, 2].filter(i => i != crook).concat([crook])
  g().landsFill(s(), t.p); g().landsFill(s(), t.p)
  order.forEach(i => { near(t, i); t.run(2); g().landsDeal(s(), t.p, 'pay') })
  keep(t, 'purse')
  empty(t, 0, 'habbanya pay')
}
// Habbanya turned, two players; a gift out of order twice brings hunters, who are fought, and the land is still winnable
{
  const t = open('habbanya', 'turn', 2, 41), g = () => t.api.g, s = () => t.api.s
  t.go()
  // the first captain comes over: he stands beside the players in the hunt, at the feet of the one they have offended
  near(t, t.op().posts.findIndex(o => o.after < 0)); t.run(2); g().landsDeal(s(), t.p, 'give')
  assert.strictEqual(t.op().posts.filter(o => o.state == 'turned').length, 1)
  near(t, t.op().last); t.run(2)
  g().landsDeal(s(), t.p, 'give'); g().landsDeal(s(), t.p, 'give')
  assert(heard(t.p, 'deal.early') && heard(t.p, 'alarm'))
  t.run(3); assert.strictEqual(t.op().state, 'fight', 'nobody hunts the players')
  assert.strictEqual(t.op().men.length, 1)
  t.run(60, () => { strike(t, 1); return t.op().state == 'fight' })
  assert.strictEqual(t.op().state, 'work')
  for (let k = 0; k < 2; k++) {
    const i = [0, 1, 2].filter(j => t.op().posts[j].state == 'held' && (t.op().posts[j].after < 0 || t.op().posts[t.op().posts[j].after].state != 'held'))[0]
    near(t, i); t.run(2); g().landsDeal(s(), t.p, 'give')
  }
  keep(t, 'gifts')
  empty(t, 0, 'habbanya turn')
}
// Habbanya by force, eight players: the crowd stays under 32, and the help comes once
{
  const t = open('habbanya', 'fight', 8, 42)
  t.go()
  ;[0, 1, 2].forEach(i => {
    near(t, i); t.run(2)
    t.api.g.landsStorm(t.api.s, t.p)
    assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-2).join())
    let k = 0
    t.run(400, () => { if (++k > 30) strike(t, 2); return t.op() && t.op().state == 'fight' })
  })
  keep(t, 'force')
  empty(t, 0, 'habbanya fight')
}
// a lost operation: nothing left, and it can be opened again at once
{
  const t = open('imperial_basin', 'feint', 1, 43)
  t.go(); t.launch(); t.run(5)
  // struck down by the garrison: brought back twice, and with no soldier the second time ends it
  const foe = { isPlayer: () => false, getTags: () => ['dfg_land-atreides-m'] }
  for (let i = 0; i < 3 && t.op(); i++) { t.api.fire('EntityEvents.death', { entity: t.p, server: t.api.s, source: { actual: foe }, cancel() {} }, 'minecraft:player'); t.run(21) }
  t.run(2)
  assert(t.w.said.indexOf('lnd.lost') >= 0)
  empty(t, 0, 'lost')
  t.api.g.landsStart(t.api.s, t.p, 'imperial_basin')
  assert(t.op(), 'a lost land stays closed')
}
// the server stops at each stage: the same state comes back, no soldier of before stays, and the way goes on
const STAGES = {
  plan: t => {}, ground: t => t.go(),
  work: t => { t.api.g.landsPlan(t.api.s, t.p, t.op().land == 'habbanya' ? 'fight' : 'wall'); t.go(); if (t.op().land == 'habbanya') near(t, 0); t.run(3) },
  fight: t => { STAGES.work(t); if (t.op().land == 'habbanya') t.api.g.landsStorm(t.api.s, t.p); else t.launch(); assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-2).join()); t.run(6) },
  assault: t => { STAGES.fight(t); if (t.op().land == 'habbanya') return; t.op().leg = 3; t.to(t.api.g.landsPoint(t.op(), 8, 0)); t.run(4); assert(t.op().assault) }
}
;['imperial_basin', 'habbanya'].forEach((land, l) => Object.keys(STAGES).forEach((stage, k) => {
  const t = open(land, '', 1, 50 + k + l * 10), why = land + ' ' + stage
  STAGES[stage](t)
  const before = JSON.stringify(t.op()), soldiers = field(t.w)
  t.again()
  assert.strictEqual(field(t.w), 0, why + ': soldiers of before the stop came back')
  const saved = t.op()
  assert(saved, why + ': lost by the stop')
  assert.deepStrictEqual([saved.state, saved.plan, saved.men.length, saved.site.x, saved.blocks.length], (o => [o.state, o.plan, o.men.length, o.site.x, o.blocks.length])(JSON.parse(before)), why)
  assert(saved.foes - JSON.parse(before).foes <= 0, why)
  t.run(5)
  assert(field(t.w) >= Math.min(soldiers, 1), why + ': nobody comes back')
  // everybody leaves: the soldiers go, a fight stops after a minute, then six war days close it, and the stores come back
  t.w.players.forEach(p => { p.x = 9000; p.z = 9000 })
  t.run(70)
  assert.strictEqual(field(t.w), 0, why + ': soldiers without a player')
  assert(t.op().state != 'fight', why + ': a fight without anybody')
  t.day(6)
  assert.strictEqual(t.op(), undefined, why + ': never closed')
  assert(heard(t.p, 'idle'))
  if (t.landed !== undefined && JSON.parse(before).blocks.length) { t.to(JSON.parse(before).site) }
  empty(t, 0, why)
}))
// nobody online: nothing moves and nothing breaks; then the player is back
{
  const t = open('habbanya', 'fight', 1, 70)
  t.go(); near(t, 0); t.run(2); t.api.g.landsStorm(t.api.s, t.p); t.run(5)
  const who = t.w.players.splice(0), held = [t.op().state, t.op().t, t.op().foes, t.op().men.length]
  t.run(70)
  assert.deepStrictEqual([t.op().state, t.op().t, t.op().foes, t.op().men.length], held, 'a fight goes on without anybody')
  t.w.players = who; t.run(3)
  assert(tagged(t.w, 'dfg_land-atreides-m').length <= t.op().foes + t.op().men.length && field(t.w) > 0, 'soldiers are copied')
  // back on the server, but not there: the fight is broken off after a minute
  t.to({ x: 9000, z: 9000 }); t.run(65)
  assert.strictEqual(t.op().state, 'work')
  assert.strictEqual(field(t.w), 0)
  assert.deepStrictEqual(t.w.bad, [])
}
// a front or another fight is running: refused with a reason, and nothing is taken
{
  const t = open('imperial_basin', 'wall', 1, 80), g = t.api.g, s = t.api.s
  t.go(); t.to(g.landsPoint(t.op(), 60, 0)); t.run(2)
  g.frontMem.muster = { fake: true }
  g.landsGo(s, t.p)
  assert(heard(t.p, 'no.busy')); assert.strictEqual(t.op().state, 'work')
  g.frontMem.muster = null
  t.launch()
  // a second operation of the same House, a plan during the fight
  g.landsStart(s, t.p, 'habbanya'); assert(heard(t.p, 'no.one'))
  g.landsPlan(s, t.p, 'feint'); assert(heard(t.p, 'no.fight'))
}
{
  const w = makeWorld(81), api = boot(w, FILES, NAMES, EXTRA), p = player(w, 'p', 1000, 1000), st = api.g.warGet(api.s)
  p.server = api.s
  const land = Object.keys(st.own).filter(l => l == 'imperial_basin' || l == 'habbanya').filter(l => st.own[l] != 'atreides')[0]
  if (api.g.frontForceOpen(api.s, p, 'atreides', land), api.g.frontSite(api.s)) {
    api.g.landsStart(api.s, p, land)
    assert(heard(p, 'no.front'), 'a front and an operation on the same land: ' + p.told.join())
    const other = land == 'habbanya' ? 'imperial_basin' : 'habbanya'
    api.g.landsStart(api.s, p, other)
    const site = api.g.landsGet(api.s).ops.atreides.site, front = api.g.frontSite(api.s)
    assert(Math.hypot(site.x - front.x, site.z - front.z) >= 200, 'on top of the front')
  } else assert.fail('no front to test against')
  // a player of no House
  p.house = ''; p.told = []; api.g.landsStart(api.s, p, 'habbanya'); assert(heard(p, 'no.sworn'))
}
// captains struck down before any plan: a fight without men, hunters, then a victory and no dead end
{
  const t = open('habbanya', '', 1, 90)
  t.go()
  ;[0, 1, 2].forEach(i => { near(t, i); if (!t.op()) return; t.run(2); captain(t, i).forEach(en => kill(t.w, t.api, en)); t.run(80, () => { strike(t, 1); return t.op() && t.op().state == 'fight' }) })
  keep(t, 'captains struck down')
  empty(t, 0, 'captains struck down')
}
// the card asks for a wall at each light: built right on the light, it counts
{
  const t = open('imperial_basin', 'wall', 1, 93)
  t.go(); build(t, 7, undefined, 0); t.run(4)
  assert.deepStrictEqual(Array.from(t.op().cover), [1, 1, 1], 'a wall on the light is not seen')
}
// without a purse nothing is taken, and every plan of the card is explained before it is chosen
{
  const t = open('imperial_basin', '', 1, 91)
  t.p.items = {}; t.p.told = []
  t.api.g.landsPlan(t.api.s, t.p, 'guns')
  assert(heard(t.p, 'no.short')); assert.strictEqual(t.op().plan, '')
  t.p.told = []; t.api.g.landsCard(t.api.s, t.p)
  ;['wall', 'guns', 'feint'].forEach(k => assert(heard(t.p, 'plan.' + k)))
  assert.strictEqual(t.p.told.filter(k => k == 'lnd.gain').length, 3)
  ;['wall', 'guns', 'feint'].forEach(k => {
    t.p.told = []; t.api.g.landsLook(t.api.s, t.p, k)
    assert.deepStrictEqual(t.p.told, ['lnd.plan.' + k, 'lnd.cost', 'lnd.risk', 'lnd.gain'])
  })
  assert.deepStrictEqual(t.w.bad, [])
}
// the trial commands: full walls that the next look at the ground does not undo
{
  const t = open('imperial_basin', 'wall', 1, 92)
  t.go(); t.api.g.landsTest(t.api.s, t.p, 'cover'); t.run(9)
  assert.deepStrictEqual(Array.from(t.op().cover), [1, 1, 1])
  t.api.g.landsTest(t.api.s, t.p, 'win'); empty(t, 0, 'trial victory')
}
}
// The words the player reads, not only the figures: the riddle is solved from the texts, and the card keeps them side by side
function testWords() {
  for (let k = 0; k < 6; k++) {
    const t = open('habbanya', '', 1, 40 + k), g = t.api.g, s = t.api.s, words = []
    t.go()
    ;[0, 1, 2].forEach(i => {
      near(t, i); t.run(2)
      const told = [], tell = t.p.tell
      t.p.tell = m => { told.push(m) }
      g.landsTalk(s, t.p); t.p.tell = tell
      const said = key => told.filter(m => m.key == 'lnd.says').map(m => m.args[1]).filter(m => m.key == key)[0]
      assert(said('lnd.talk.self') && said('lnd.talk.wants'), 'post ' + i + ' does not say what they lack')
      assert.strictEqual(said('lnd.talk.wants').args[0].key, 'lnd.post.' + (i + 1) % 3)
      words.push({ self: said('lnd.talk.self').args[0].key, next: said('lnd.talk.wants').args[1].key })
    })
    assert.deepStrictEqual(agree(words), [t.op().posts.findIndex(o => o.crook)], 'the words name the wrong captain')
    t.p.told = []; g.landsCard(s, t.p)
    assert.strictEqual(t.p.told.filter(x => x == 'lnd.heard').length, 3, 'the card forgets what was said')
  }
}
// ---------- the ground ----------
const LANDS = ['imperial_basin', 'habbanya']
// goes to the site, and to the next one when it is moved, until it is firm or the operation is over
function settle(t) {
  for (let i = 0; i < 12 && t.op() && !t.op().site.firm; i++) { t.to(t.op().site); t.run(5, () => !!t.op() && !t.op().site.firm) }
  return t.op()
}
const spotsOf = t => R.landsSpots(t.op().land, t.op().site)
function testGround() {
  // a pillar of 70 blocks on any one of the places: the operation never stands on it
  LANDS.forEach((land, l) => R.landsSpots(land, { x: 0, z: 0, dx: 1, dz: 0 }).forEach((q, i) => {
    const t = open(land, '', 1, 100 + i + l * 20), at = spotsOf(t)[i]
    t.w.hill = (x, z) => Math.hypot(x - at.x, z - at.z) < 10 ? 70 : 0
    assert(settle(t), 'called off for one pillar')
    assert(t.op().site.firm, 'the ground is never firm')
    spotsOf(t).forEach(p => assert(Math.hypot(p.x - at.x, p.z - at.z) > 10, `${land}: place ${i} on a pillar`))
  }))
  // a ridge of 10 blocks between two places: each place is even enough, but nobody can walk from one to the other
  LANDS.forEach((land, l) => {
    const t = open(land, '', 1, 140 + l), c = Object.assign({}, t.op().site)
    t.w.hill = (x, z) => {
      const far = land == 'habbanya' ? z - c.z + 10 : (x - c.x) * c.dx + (z - c.z) * c.dz - 30
      return Math.abs(far) < 2 && Math.hypot(x - c.x, z - c.z) < 130 ? 10 : 0
    }
    assert(settle(t) && t.op().site.firm)
    assert(heard(t.p, 'moved') && Math.hypot(t.op().site.x - c.x, t.op().site.z - c.z) > 60, land + ': a ridge across the way')
  })
  // the usual dunes of Arrakis are good ground, at the first site
  LANDS.forEach((land, l) => [0, 1, 2, 3].forEach(k => {
    const t = open(land, '', 1, 150 + k + l * 10, w => { w.hill = (x, z) => 8 + 5 * Math.sin(x / 14) + 3 * Math.sin(z / 11) })
    assert(settle(t) && t.op().site.firm && !t.op().moves, land + ': the usual dunes are refused')
  }))
  // bad ground everywhere: called off after a few sites, never accepted, and everything paid comes back
  LANDS.forEach((land, l) => {
    const t = open(land, '', 1, 160 + l), p = t.p, had = Object.assign({}, p.items), orders = () => p.items[ORDER] + (p.items['dune:muster_mercenary'] || 0), men = orders()
    t.w.hill = (x, z) => (Math.floor(x / 3) * 7 + Math.floor(z / 3) * 13) % 5 * 9 + 40
    t.api.g.landsPlan(t.api.s, p, land == 'habbanya' ? 'fight' : 'guns')
    t.api.g.landsScout(t.api.s, p)
    if (land == 'imperial_basin') t.api.g.landsDig(t.api.s, p)
    assert(p.items[SOLARI] < had[SOLARI] && orders() < men)
    t.w.heights = 0
    assert.strictEqual(settle(t), undefined, land + ': a bad site is accepted')
    assert(heard(p, 'no.ground'), 'called off without a word')
    assert.strictEqual(orders(), men, 'orders lost')
    ;[SOLARI, 'minecraft:gunpowder', 'create:iron_sheet'].forEach(k => assert.strictEqual(p.items[k], had[k], 'not given back: ' + k))
    assert(t.w.heights <= 5 * 105, 'too many heights read: ' + t.w.heights)
    empty(t, 0, 'no ground')
    // and it can be opened again at once
    t.w.hill = null; t.api.g.landsStart(t.api.s, p, land); assert(t.op())
  })
  // never beside a place where people live, never in a base
  LANDS.forEach((land, l) => { for (let k = 0; k < 12; k++) {
    const t = open(land, '', 1, 170 + k + l * 20, w => { for (let i = 0; i < 30; i++) w.places.push({ id: i % 2 ? 'arrakis_sites' : 'fremen_village', x: Math.floor(1000 + (w.random() - 0.5) * 1100), z: Math.floor(1000 + (w.random() - 0.5) * 1100) }) })
    const spots = land == 'habbanya' ? spotsOf(t) : [spotsOf(t)[0], spotsOf(t)[4]]
    spots.forEach(q => t.w.places.forEach(o => assert(Math.max(Math.abs(q.x - o.x), Math.abs(q.z - o.z)) > 64, land + ': beside ' + o.id)))
  } })
  {
    const t = open('habbanya', '', 1, 210), x = t.op().site.x
    t.w.base = true; t.to(t.op().site); t.run(1)
    assert(!t.op().site.firm && t.op().site.x != x, 'in a base')
  }
}
// ---------- the soldiers' camps of the world ----------
function testCamps() {
  LANDS.forEach((land, l) => [0, 1, 2].forEach(k => {
    const seed = 300 + k + l * 10, free = open(land, '', 1, seed), at = spotsOf(free)[0]
    const camp = [{ id: 'c', f: 'harkonnen', dim: 'dune:arrakis', x: at.x, z: at.z }]
    const t = open(land, '', 1, seed, w => { w.data.dune_camps = JSON.stringify(camp) })
    spotsOf(t).forEach(p => assert(Math.hypot(p.x - at.x, p.z - at.z) >= 80, land + ': the site is taken in a camp'))
    assert(t.api.g.landsHolds(t.api.s, spotsOf(t)[0].x, spotsOf(t)[0].z, 80) && !t.api.g.landsHolds(t.api.s, 90000, 90000, 80))
  }))
  assert(/landsHolds\(s, x, z/.test(require('fs').readFileSync(require('path').join(__dirname, '../server/kubejs/server_scripts/dune_camps.js'), 'utf8')), 'camps ignore the lands')
}
// ---------- a fight that stands still ----------
function testStill() {
  ;[['imperial_basin', 'wall'], ['habbanya', 'fight']].forEach(([land, plan], l) => {
    const t = open(land, plan, 1, 220 + l), g = t.api.g
    t.go(); t.op().fact = 'feud'
    if (land == 'habbanya') { near(t, 0); t.run(2); g.landsStorm(t.api.s, t.p) } else { build(t); t.run(4); t.launch(); t.op().leg = 3; t.to(g.landsPoint(t.op(), 8, 0)) }
    t.run(4)
    const men = t.op().men.length, foes = t.op().foes
    assert(men && foes)
    // nobody can reach anybody: the two sides are set down again beside the player
    const held = tagged(t.w, 'dfg_land-atreides-m')
    t.run(100, () => !heard(t.p, 'fight.stuck'))
    assert(heard(t.p, 'fight.stuck'), land + ': a fight stands still for ever')
    t.run(3)
    const all = tagged(t.w, 'dfg_land-atreides-m')
    assert(all.length > men && all.every(en => held.indexOf(en) < 0), 'nobody was set down again')
    all.forEach(en => assert(Math.hypot(en.x - t.p.x, en.z - t.p.z) < 25, land + ': still out of reach'))
    assert.deepStrictEqual([t.op().men.length, t.op().foes], [men, foes], 'the net costs men')
    // it changed nothing: an honest end, the men are kept, and what is given up is given back
    t.run(100, () => !!t.op() && t.op().state == 'fight')
    assert(heard(t.p, 'fight.drawn') && t.op().state == 'work', land + ': never closed')
    assert.strictEqual(t.op().men.length, men)
    const orders = t.p.items['dune:muster_atreides'] || 0
    g.landsStop(t.api.s, t.p); g.landsStop(t.api.s, t.p)
    assert.strictEqual((t.p.items['dune:muster_atreides'] || 0) - orders, land == 'habbanya' ? 2 : Math.floor(men / 3)) // a fed plan gives back the orders brought, never more
    assert.strictEqual(t.op(), undefined)
  })
  // a fight where men fall is never stopped by the net
  const t = open('habbanya', 'fight', 1, 225)
  t.go(); t.op().fact = 'feud'; near(t, 0); t.run(2); t.api.g.landsStorm(t.api.s, t.p); t.op().foes = 40
  let k = 0
  t.run(400, () => { if (++k % 60 == 0) strike(t, 1); return true })
  assert(!heard(t.p, 'fight.stuck'), 'a slow fight is taken for a dead one')
}
// ---------- the cover and a restart ----------
function testCover() {
  const t = open('imperial_basin', 'wall', 1, 230)
  t.go(); t.op().fact = 'x'; build(t); t.run(4)
  t.launch()
  assert(!heard(t.p, 'go.bare'), 'warned although the walls stand')
  t.to(t.api.g.landsPoint(t.op(), 45, 0)); t.run(12)
  const men = t.op().men.length
  assert(t.op().leg == 1 && men > 3, 'not in the crossing')
  t.again()
  assert.deepStrictEqual([Array.from(t.op().cover), t.op().leg, t.op().men.length, t.op().state], [[1, 1, 1], 1, men, 'fight'], 'the walls are lost by a restart')
  t.run(60)
  assert.deepStrictEqual(Array.from(t.op().cover), [1, 1, 1])
  assert.strictEqual(t.op().men.length, men, 'men fall behind a full wall')
  // walls destroyed before the launch: measured again at the launch, and said before it is too late
  const u = open('imperial_basin', 'wall', 1, 231)
  u.go(); build(u); u.run(4); assert.deepStrictEqual(Array.from(u.op().cover), [1, 1, 1])
  Object.keys(u.w.blocks).filter(k => u.w.blocks[k].mine).forEach(k => delete u.w.blocks[k])
  u.to(u.api.g.landsPoint(u.op(), 60, 0)); u.p.told = []
  u.api.g.landsGo(u.api.s, u.p)
  assert(heard(u.p, 'go.bare') && u.op().state == 'work', 'launched on bare ground without a word')
  u.api.g.landsGo(u.api.s, u.p); assert.strictEqual(u.op().state, 'fight')
}
// ---------- the signals, and the last post ----------
function testSignals() {
  const begin = (fact, seed) => {
    const t = open('habbanya', 'fight', 1, seed)
    t.go(); t.op().fact = fact; near(t, 0); t.run(2); t.api.g.landsStorm(t.api.s, t.p); t.run(7)
    return t
  }
  const t = begin('purse', 240)
  assert(heard(t.p, 'fight.sign'))
  assert.deepStrictEqual(Object.keys(t.op().signs), ['1', '2'])
  // one is cut by hand; the men of the other arrive, and until then the post is not taken
  near(t, 1); t.run(4)
  assert(heard(t.p, 'fight.cut')); assert.deepStrictEqual(Object.keys(t.op().signs), ['2'])
  near(t, 0); t.run(20, () => { strike(t, 3); return true })
  assert(t.op().foes == 0 && t.op().state == 'fight', 'the post is taken while help is on its way')
  t.run(30, () => !heard(t.p, 'fight.help'))
  assert(heard(t.p, 'fight.help') && t.op().foes == 3, 'the help never comes')
  const fight = u => { let k = 0; u.run(120, () => { strike(u, 3); k++; return u.op() && u.op().state == 'fight' }); return k }
  fight(t); assert.strictEqual(t.op().posts[0].state, 'beaten')
  // the second fight has one signal, and the last post comes by itself
  near(t, 1); t.run(2); t.api.g.landsStorm(t.api.s, t.p); t.run(7)
  assert.deepStrictEqual(Object.keys(t.op().signs), ['2'])
  fight(t); t.p.told = []
  t.run(60, () => t.op().state != 'fight')
  assert(t.op().state == 'fight' && heard(t.p, 'go.rush'), 'the last post waits to be attacked')
  t.run(7); assert.strictEqual(Object.keys(t.op().signs).length, 0)
  t.run(120, () => { strike(t, 3); return !t.op().phase })
  keep(t, 'signals'); empty(t, 0, 'signals')
  // the captains who hate each other call nobody
  const u = begin('feud', 241)
  assert(!heard(u.p, 'fight.sign') && !Object.keys(u.op().signs).length)
  // a restart keeps the signals
  const v = begin('purse', 242), signs = JSON.stringify(v.op().signs)
  v.again(); assert.strictEqual(JSON.stringify(v.op().signs), signs)
}

// the reply window shows every button under all the text: each one names its plan, and the text above stays short
function testButtons() {
  ;['habbanya', 'imperial_basin'].forEach(land => {
    const t = open(land)
    t.w.rows = []
    t.p.told = []
    t.api.g.landsCard(t.api.s, t.p)
    const looks = t.w.rows.filter(q => q.translate == 'dune.lnd.button.look')
    assert.strictEqual(looks.length, 3, land + ': ' + looks.length + ' plan buttons')
    looks.forEach(q => assert.strictEqual(q.with && q.with[0].translate, 'dune.lnd.plan.' + q.clickEvent.value.split(' ').pop(), land + ': a button does not name the plan it shows'))
    assert(t.p.told.length <= 10, land + ': ' + t.p.told.length + ' lines push the buttons out of sight')
    t.w.rows = []
    looks.forEach(q => t.api.g.landsLook(t.api.s, t.p, q.clickEvent.value.split(' ').pop()))
    const picks = t.w.rows.filter(q => q.translate == 'dune.lnd.button.plan')
    assert.strictEqual(picks.length, 3, land + ': ' + picks.length + ' buttons to choose a plan')
    picks.forEach(q => assert.strictEqual(q.with && q.with[0].translate, 'dune.lnd.plan.' + q.clickEvent.value.split(' ').pop(), land + ': a plan button does not name its plan'))
  })
  fs.readdirSync(__dirname + '/../server/kubejs/assets/dune/lang').forEach(f => assert(JSON.parse(fs.readFileSync(__dirname + '/../server/kubejs/assets/dune/lang/' + f, 'utf8'))['dune.lnd.button.plan'].indexOf('%s') >= 0, f + ': the plan button has no room for the name'))
}

// ---------- the same checks on broken scripts: each defect must be seen ----------
const ENGINE = 'dune_lands_engine.js', GAME = 'dune_lands.js'
const DEFECTS = [
  ['the place is not looked at', testGround, GAME, 'if (spots.every(q => campRelief(level, q.x, q.z) <= LANDS_ROUGH))', 'if (true)'],
  ['only the middle is looked at', testGround, GAME, 'spots.every(q => campRelief(level, q.x, q.z)', 'spots.slice(0, 1).every(q => campRelief(level, q.x, q.z)'],
  ['nobody walks the way', testGround, GAME, "if (!landsWays(op.land, c).every(way => landsWalk(high, way))) break", ''],
  ['accepted after a few moves, whatever it is', testGround, GAME, "    landsDrop(s, op, 'lnd.no.ground')", '    op.site.firm = true'],
  ['the work paid is lost with the ground', testGround, GAME, "Object.keys(op.spent || {}).forEach(id => fieldGive(s, id, 'dune:solari', op.spent[id], 'back.lands'))", ''],
  ['too strict for the dunes', testGround, ENGINE, 'LANDS_ROUGH = 16', 'LANDS_ROUGH = 4'],
  ['beside a village', testGround, GAME, '|| landsHook(op).homes(spots, site).some(q => home(q))', ''],
  ['heights without a limit', testGround, GAME, 'if (read >= LANDS_HEIGHTS) break', ''],
  ['in a base', testGround, GAME, 'if (near.some(p => immInBase(p) === true)) { landsMove(s, op, near); return }', ''],
  ['a dead fight never ends', testStill, ENGINE, 'if (op.still < LANDS_STILL)', 'if (true)'],
  ['nobody is set down again', testStill, GAME, 'op.regroup = true', ''],
  ['a slow fight is stopped', testStill, ENGINE, 'if (op.mark != mark)', 'if (op.mark === undefined)'],
  ['the walls are forgotten by the launch', testCover, ENGINE, "  op.leg = 0\n  op.moved = op.t", "  op.leg = 0\n  op.cover = [0, 0, 0]\n  op.moved = op.t"],
  ['a launch on bare ground without a word', testCover, GAME, 'if (landsReady(op) == 0 && ', 'if (false && '],
  ['nothing is written of the fight', testCover, GAME, "if (was != op.state || (op.state == 'fight' && op.t % 5 == 0)) landsPut(s)", ''],
  ['no signal', testSignals, ENGINE, 'if (from.length) out.push', "op.signs = {}\n    if (false) out.push"],
  ['a signal cannot be cut', testSignals, ENGINE, 'if (q.cut >= LANDS_CUT)', 'if (false)'],
  ['the post falls before the help', testSignals, ENGINE, 'if (op.foes <= 0 && !due && !op.open)', 'if (op.foes <= 0)'],
  ['the last post waits', testSignals, ENGINE, 'if (op.rush > 0) return false', 'return false'],
  ['the signals are worth nothing', testSignals, ENGINE, 'op.foes += 3; op.side', 'op.foes += 0; op.side'],
  ['the two who sell honestly do not agree', testRiddle, ENGINE, 'told(op.posts[landsNext(i)].want)', "told(o.want)"],
  ['the liar tells the truth about himself', testRiddle, ENGINE, 'self: told(o.want)', 'self: o.want'],
  ['the words read are turned round', testWords, GAME, "say('lnd.talk.wants', landsPostName(next), landsThing(word.next))", "say('lnd.talk.wants', landsPostName(next), landsThing(word.self))"],
  ['the squad leaves under the shells', testSalvo, 'dune_lands_engine.js', "op.plan != 'wall' || op.salvo > LANDS_BOUND", 'true'],
  ['the squad leaves one second late', testSalvo, 'dune_lands_engine.js', 'op.salvo > LANDS_BOUND', 'op.salvo > LANDS_BOUND - 1'],
  ['the squad says it waits every second', testSalvo, 'dune_lands_engine.js', '(!op.waits)', '(true)'],
  ['the card forgets the words', testWords, GAME, "p.tell(TR('lnd.heard',", "void (TR('lnd.heard',"],
  ['a site in a camp', testCamps, GAME, 'camps.some(c => Math.hypot(c.x - q.x, c.z - q.z) < LANDS_CAMP)', 'false'],
  ['three buttons alike', testButtons, GAME, "'/dune_lands plan ' + plan, TO(landsTx(op.land, 'plan', plan)))", "'/dune_lands plan ' + plan)"],
  ['three plans alike', testButtons, GAME, "'/dune_lands look ' + plan, TO(landsTx(op.land, 'plan', plan)))", "'/dune_lands look ' + plan)"],
  ['an order never paid comes back', testWarRules, ENGINE, 'Math.min(landsBrought(op), Math.floor(op.men.length / LANDS_WORTH))', 'Math.floor(op.men.length / LANDS_WORTH)']
]
const TESTS = [testSalvo, testBasinRules, testErgRules, testRiddle, testWarRules, testGame, testWords, testGround, testStill, testCover, testSignals, testButtons, testCamps]
TESTS.forEach(f => f())
console.log(`lands: rules, both lands, ground, restarts and refusals hold; at most ${most} soldiers`)
const real = fs.readFileSync, flat = f => read(f).replace(/\r/g, '')
let missed = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const src = flat(file)
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : real(path, ...a)
  let caught = ''
  try { R = rules(); test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`lands ok, ${DEFECTS.length} defects put back and all seen`)

// closed until an operator opens them; an operation already begun can be finished
{
  const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_lands.js'), 'utf8')
  const cut = src.slice(src.indexOf('function landsLive'), src.indexOf('// For the operators. go'))
  let on = false, mine = null, ran = 0, told = 0
  const box = vm.createContext({ TR: () => ({ color: () => 0 }), landsMine: () => mine })
  vm.runInContext(cut, box)
  const s = { persistentData: { getBoolean: () => on } }, p = { tell: () => told++ }, go = () => box.landsGate(s, p, () => ran++)
  go(); if (ran != 0 || told != 1) throw new Error('the lands are open without an operator')
  mine = {}; go(); if (ran != 1) throw new Error('an operation already begun cannot be finished')
  mine = null; on = true; go(); if (ran != 2) throw new Error('the lands stay shut after /dune_lands on')
  if (!/scheduleInTicks\(1, \(\) => landsGate\(/.test(src)) throw new Error('a command of the lands goes round the gate')
}

// the card of the lands: one button for each land, each naming its land in every language
{
  const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_lands.js'), 'utf8')
  if (!/'\/dune_lands open ' \+ land, TO\('war\.land\.' \+ land\)/.test(src)) throw new Error('the buttons that prepare a land are all alike')
  const dir = path.join(__dirname, '../server/kubejs/assets/dune/lang')
  fs.readdirSync(dir).forEach(f => { if (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))['dune.lnd.button.open'].indexOf('%s') < 0) throw new Error(f + ': the button that prepares a land has no room for its name') })
}

// the war table keeps the way to an operation already begun, even once the lands are closed
{
  const src = fs.readFileSync(path.join(__dirname, '../server/kubejs/server_scripts/dune_war.js'), 'utf8')
  const from = src.indexOf('  const row = [warBoardButton()'), cut = src.slice(from, src.indexOf('dvTellraw(s, p, row)', from))
  const shown = (on, mine) => vm.runInContext('(() => {' + cut + 'return row.indexOf("lnd.button.card") >= 0})()',
    vm.createContext({ warBoardButton: () => 'board', dvButton: k => k, landsLive: () => on, landsMine: () => mine, s: {}, p: {} }))
  if (shown(false, null)) throw new Error('the war table shows the closed lands')
  if (!shown(true, null)) throw new Error('the war table does not show the open lands')
  if (!shown(false, {})) throw new Error('the war table loses an operation already begun')
}
// the operator is told what /dune_lands on and off did
{
  const source = fs.readFileSync(require('path').join(__dirname, '../server/kubejs/server_scripts/dune_lands.js'), 'utf8')
  assert(/putBoolean\('dune_lands_on', what == 'on'\)\s*c\.source\.sendSuccess\(TR\('lnd\.switch\.' \+ what\), true\)/.test(source), '/dune_lands on|off says nothing')
}
// the pages of the guide say the numbers of the game (tools/lands_guide.py), and the last fight has no button where Rakis lives
{
  const fs = require('fs'), path = require('path'), S = path.join(__dirname, '../server/kubejs/server_scripts'), src = f => fs.readFileSync(path.join(S, f), 'utf8')
  const num = (f, re) => Number(re.exec(src(f))[1])
  const lands = new Set((src('dune_war_engine.js').match(/const WAR_LANDS = [\s\S]*?\n\}/) || [''])[0].match(/^ {2}\w+(?=:)/gm) || [])
  const want = { lands: [lands.size, 3, num('dune_lands_engine.js', /LANDS_IDLE = (\d+)/), num('dune_lands_engine.js', /LANDS_REST = (\d+)/)].join(),
    rakis: [num('dune_fall_engine.js', /FALL_LENGTH = \{.*\br: (\d+)/) / 60, src('dune_rakis_engine.js').match(/RK_PADS = \[(.*?)\]/)[1].split(',').length].join() }
  const guide = path.join(S, '../assets/dune/patchouli_books/guide')
  fs.readdirSync(guide).filter(l => fs.existsSync(path.join(guide, l, 'entries', 'front.json'))).forEach(l => Object.keys(want).forEach(a => {
    const page = JSON.parse(fs.readFileSync(path.join(guide, l, 'entries', 'front.json'), 'utf8')).pages.find(q => q.anchor == a)
    assert(page, l + ': no page ' + a)
    assert.strictEqual(page.text.match(/\$\(l\)\d+\$\(\)/g).map(m => m.replace(/\D/g, '')).join(), want[a], l + ' ' + a + ': other numbers than the game')
  }))
  assert(/\['dune_rakis',[^\n]*x\.ron && rakisMay\(s\)/.test(src('dune_counsel.js')), 'the last fight has a button where Rakis was saved')
}
