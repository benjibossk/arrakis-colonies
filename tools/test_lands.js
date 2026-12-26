// The lands of the war map (dune_lands_engine.js, dune_lands.js): node tools/test_lands.js
// First the rules alone, with a fixed seed and stand-in players; then the game side on the false server (fake_game.js).
// The stand-in players are guesses: they rank the plans, they do not measure the game.
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')
let seed = 1
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }

// ---------- the rules ----------
const E = vm.createContext({ console })
;['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_lands_engine.js'].forEach(f => vm.runInContext(read(f), E, { filename: f }))
const R = vm.runInContext('({ LANDS_RULES, LANDS_PRICE, LANDS_COVER, LANDS_HELD, LANDS_IDLE, LANDS_REPLY, LANDS_REST, LANDS_COIN, LANDS_SHARE, WAR_HOUSES, warNew, warFoes, landsNew, landsPrize, landsFoe, landsClosed, landsOpen, landsChoose,' +
  'landsRefund, landsLaunch, landsCross, landsBrawl, landsAttack, landsHunt, landsBuy, landsTurn, landsWants, landsWord, landsLeft, landsMurder, landsSettle, landsTurnDay, landsTold, landsAccept, landsIdle, landsCoin, landsNext, landsReady })', E)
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
  op.foes = Math.max(0, op.foes - (rnd() < 1 / 5 + men / 16 ? 1 : 0))
  if (men && rnd() < alive * (men / (men + 2)) / 60) op.men.pop()
  w.hurt += alive * (men ? 2 / (men + 2) : 1)
  if (w.hurt > 60) { w.hurt = 0; op.falls++ }
}
// What a crossing of the Basin leaves: the prize and the garrison when it is won, less the men who fell
function basin(plan, fact, wall) {
  const { op } = fresh('imperial_basin', plan, fact), w = { hurt: 0 }, n = op.men.length
  const end = won => ({ won, gain: (won ? R.LANDS_SHARE + MAN * R.LANDS_HELD[plan] : 0) - MAN * (n - op.men.length) })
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
  if (process.argv[2]) console.log(land, table, best)
  assert.strictEqual(new Set(Object.values(best)).size, 3, land + ': a plan is never the right one ' + JSON.stringify({ table, best }))
  // and the fact at the same place in the list is the one that goes against it
  R.LANDS_RULES[land].plans.forEach((plan, i) => {
    const facts = R.LANDS_RULES[land].facts
    assert(facts.every(f => f == facts[i] || table[f][plan] > table[facts[i]][plan]), `${land}: ${facts[i]} does not hurt ${plan} ` + JSON.stringify(table))
  })
}
{
  const table = {}, L = R.LANDS_RULES.imperial_basin
  L.facts.forEach(fact => { table[fact] = {}; L.plans.forEach(plan => { table[fact][plan] = mean(() => basin(plan, fact, 1).gain) }) })
  ranks(table, 'imperial_basin')
  // the cover decides: the same plan on bare ground is far worse, and nobody crosses the open in line
  L.plans.forEach((plan, i) => {
    const kind = L.facts[(i + 1) % 3], bare = mean(() => basin(plan, kind, 0).won ? 1 : 0), built = mean(() => basin(plan, kind, 1).won ? 1 : 0)
    if (process.argv[2]) console.log(plan, 'bare', bare, 'hired', mean(() => basin(plan, kind, 0.5).won ? 1 : 0), 'built', built)
    assert(built > 0.6 && built > bare + 0.15, `cover must matter for ${plan}: ${bare} ${built}`)
  })
}
// Habbanya: the price of each way, less the garrison it leaves
{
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
  const storm = fact => {
    const { op } = fresh('habbanya', 'fight', fact), w = { hurt: 0 }
    let t = 0
    for (let i = 0; i < 3; i++) {
      assert(R.landsAttack(op, i))
      for (; t < 2000 && op.state == 'fight'; t++) {
        if (R.landsBrawl(op, { near: true }).some(e => e.what == 'lost')) return { won: false, gain: -MINUTE * t / 60 - MAN * 6 }
        if (op.state == 'fight') clash(op, w)
      }
    }
    return { won: true, gain: left('fight') - MINUTE * t / 60 - MAN * (6 - op.men.length) }
  }
  const table = {}, L = R.LANDS_RULES.habbanya
  L.facts.forEach(fact => { table[fact] = { pay: mean(() => pay(fact)), turn: mean(() => turn(fact)), fight: mean(() => storm(fact).gain) } })
  ranks(table, 'habbanya')
  const win = L.facts.map(fact => mean(() => storm(fact).won ? 1 : 0))
  if (process.argv[2]) console.log('storm won', win)
  assert(win[0] > 0.6 && win[1] > 0.6, 'the fight must be possible ' + win)
}
// the riddle of the captains has one answer only: what the three say names the one who sells twice
{
  const seen = {}
  for (let c = 0; c < 3; c++) {
    const { op } = fresh('habbanya', '', 'purse')
    op.posts.forEach((o, i) => { o.crook = i == c })
    const words = [0, 1, 2].map(i => R.landsWord(op, i))
    // for each supposed crook, would the honest two have said this?
    const fits = [0, 1, 2].filter(k => [0, 1, 2].every(i => k == i || words[i] == (R.landsNext(i) == k)))
    seen[words.join()] = 1
    assert(fits.indexOf(c) >= 0)
    assert.strictEqual(fits.length, 1, 'the riddle has ' + fits.length + ' answers')
  }
}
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

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsMem', 'landsStart', 'landsPlan', 'landsGo', 'landsDig', 'landsScout', 'landsFill', 'landsStop', 'landsTalk', 'landsDeal', 'landsStorm', 'landsAnswer', 'landsCard', 'landsTable',
  'landsPlans', 'landsTest', 'landsPoint', 'landsPosts', 'landsCovers', 'landsDawn', 'landsPick', 'landsMine', 'frontForceOpen', 'frontSite', 'frontMem', 'outpostGet', 'warGet', 'warPut']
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
function open(land, plan, n, s) {
  const w = makeWorld(s), t = { w }
  t.api = boot(w, FILES, NAMES, EXTRA)
  for (let i = 0; i < (n || 1); i++) { const p = player(w, 'p' + i, 1000 + i, 1000); p.server = t.api.s; Object.assign(p.items, PURSE) }
  t.p = w.players[0]
  seconds(w, t.api, 2)
  t.api.g.landsStart(t.api.s, t.p, land)
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  assert(t.op(), t.p.told.join())
  if (plan) { t.api.g.landsPlan(t.api.s, t.p, plan); assert.strictEqual(t.op().plan, plan, t.p.told.join()) }
  t.run = (sec, every) => seconds(w, t.api, sec, i => { most = Math.max(most, field(w)); assert(field(w) <= 32, 'too many soldiers: ' + field(w)); calm(t); return every ? every(i) : true })
  t.to = at => w.players.forEach((p, i) => { p.x = at.x + i; p.z = at.z })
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
// the Basin, with each plan, from the opening to the victory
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
  const orders = t.p.items['dune:muster_mercenary'] || 0
  t.api.g.landsStop(t.api.s, t.p); assert(t.op()); t.api.g.landsStop(t.api.s, t.p)
  assert.strictEqual((t.p.items['dune:muster_mercenary'] || 0) - orders, 2)
  empty(t, Object.keys(t.w.blocks).filter(k => t.w.blocks[k].mine).length, 'given up')
}
const near = (t, i) => { const at = t.api.g.landsPosts(t.op())[i]; t.to({ x: at.x + 1, z: at.z + 1 }) }
const captain = (t, i) => t.w.entities.filter(e => e.tags.contains('dfg_land-atreides-' + i))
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
  assert(t.w.said.indexOf('lnd.won') >= 0, 'not won by the purse')
  empty(t, 0, 'habbanya pay')
}
// an honest captain tells the truth about the next one: the words the player reads, not only the figures
{
  const t = open('habbanya', '', 1, 40), g = () => t.api.g, s = () => t.api.s
  t.go()
  ;[0, 1, 2].forEach(i => {
    near(t, i); t.run(2)
    const posts = t.op().posts, next = (i + 1) % 3, told = [], tell = t.p.tell
    t.p.tell = m => { told.push(m); t.p.told.push(m.key) }
    g().landsTalk(s(), t.p); t.p.tell = tell
    const said = told.filter(m => m.key == 'lnd.says').map(m => m.args[1].key).filter(k => k == 'lnd.talk.straight' || k == 'lnd.talk.crook')
    assert.deepStrictEqual(said, ['lnd.talk.' + (posts[next].crook != posts[i].crook ? 'crook' : 'straight')], 'post ' + i + ' says the opposite')
  })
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
  assert(t.w.said.indexOf('lnd.won') >= 0, 'not won by gifts')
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
  assert(t.w.said.indexOf('lnd.won') >= 0, 'not won by force')
  empty(t, 0, 'habbanya fight')
}
// a lost operation: nothing left, and it can be opened again at once
{
  const t = open('imperial_basin', 'feint', 1, 43)
  t.go(); t.to(t.api.g.landsPoint(t.op(), 60, 0)); t.api.g.landsGo(t.api.s, t.p); t.run(5)
  for (let i = 0; i < 3; i++) t.api.fire('EntityEvents.death', { entity: t.p, server: t.api.s }, 'minecraft:player')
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
  fight: t => { STAGES.work(t); if (t.op().land == 'habbanya') t.api.g.landsStorm(t.api.s, t.p); else { t.to(t.api.g.landsPoint(t.op(), 60, 0)); t.api.g.landsGo(t.api.s, t.p) } assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-2).join()); t.run(6) },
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
  g.landsGo(s, t.p); assert.strictEqual(t.op().state, 'fight')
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
  t.run(3)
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
  assert.strictEqual(t.p.told.filter(k => k == 'lnd.cost' || k == 'lnd.risk' || k == 'lnd.gain').length, 9)
  assert.deepStrictEqual(t.w.bad, [])
}
// the trial commands: full walls that the next look at the ground does not undo
{
  const t = open('imperial_basin', 'wall', 1, 92)
  t.go(); t.api.g.landsTest(t.api.s, t.p, 'cover'); t.run(9)
  assert.deepStrictEqual(Array.from(t.op().cover), [1, 1, 1])
  t.api.g.landsTest(t.api.s, t.p, 'win'); empty(t, 0, 'trial victory')
}
console.log(`lands: rules, both lands, restarts and refusals hold; at most ${most} soldiers`)
