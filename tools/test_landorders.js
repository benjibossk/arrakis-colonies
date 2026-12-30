// Field orders: node tools/test_landorders.js
// The rules on every legal order, then each order played to the end by both ways out on the false world of test_story.js.
const assert = require('assert'), fs = require('fs'), path = require('path')
let story = fs.readFileSync(path.join(__dirname, 'test_story.js'), 'utf8').replace(/\r/g, '')
story = story.slice(0, story.indexOf('const X = boot(newWorld(false)).X'))
// the files of the field orders and what they use, added to the false world
const inject = (from, to) => { assert(story.indexOf(from) >= 0, 'test_story.js changed: ' + from); story = story.replace(from, to) }
inject("'dune_ops_acts7.js'])", "'dune_ops_acts7.js', 'dune_war_engine.js', 'dune_lands_engine.js', 'dune_landorders_engine.js', 'dune_landorders.js'])")
inject('this.X = {', 'this.X = { lorPlan, LANDS_HOOKS, lorAll, LOR_CARDS, LOR_ACTS, LOR_TAKES, lorStep, lorSteps, lorFee, lorCost, lorNew, lorOffer, lorPick, lorShut, lorSee, lorSeen, lorOperation, lorHelpFor, lorWrite, opsLose, opsClose, opsTimes, lorLoad, lorSave, lorCard, lorStart, lorChoose, lorSecond, lorLandLine, LANDS_RULES, LANDS_PRICE, warNew,')
// the whole war state, kept in the saved data, and the Lands as their own file gives them
inject('warGet: () => ({ aim: { atreides: 25, harkonnen: 25, corrino: 25, fremen: 25 }, pool: { atreides: 9, harkonnen: 9, corrino: 9, fremen: 9 } }), warPut() {},',
  `warGet: () => w.saved.war ? JSON.parse(w.saved.war) : box.X.warNew(), warPut: (_, st) => { w.saved.war = JSON.stringify(st) },
    getFaction: p => p.house === undefined ? 'atreides' : p.house, landsGet: () => ({ ops: w.ops || {}, done: {} }), landsLive: () => !w.closed, eraLoad: () => ({ era: w.era || 1 }),
    FRONT_SQUADS: { atreides: [], harkonnen: [], corrino: [], fremen: [] },
    landsItem: k => k, landsTell: () => {}, fieldGive: (_, id, item, n) => { (w.given = w.given || []).push([id, item, n]) },`)
const H = new Function('require', '__dirname', story + '\nreturn { newWorld, boot, player, play, clean, goTo, lang }')(require, __dirname)

const X = H.boot(H.newWorld(false)).X
const ORDERS = X.lorAll(), CIDS = Object.keys(X.LOR_CARDS)

// ---------- every legal order ----------
assert.strictEqual(CIDS.length, 12, 'twelve complications')
assert.strictEqual(ORDERS.length, 36)
const lists = {}
ORDERS.forEach(o => {
  const card = X.LOR_CARDS[o.cid], name = o.cid + '/' + o.open
  assert(X.LOR_ACTS[o.open], name + ': no opening act')
  const kinds = [o.open]
  Array.from(['a', 'b']).forEach(way => {
    const exit = card[way]
    assert(exit && X.LOR_ACTS[exit.act], name + ': no way ' + way)
    assert(['clear', 'give', 'build'].indexOf(exit.act) < 0, name + ': plain work as the main act')
    assert(exit.act != o.open, name + ': the same act twice')
    assert(['troops', 'garrison', 'claim', 'enemy'].indexOf(exit.effect[0]) >= 0 && exit.effect[1] > 0, name + ': nothing written')
    ;[0, 1, 4, 10].forEach(n => {
      const fee = X.lorFee(n), cost = X.lorCost(o.cid, way, n)
      assert(cost > 0 && cost < fee, name + ' ' + way + ' with ' + n + ' players: cost ' + cost + ', fee ' + fee)
    })
    kinds.push(exit.act)
    const min = X.lorSteps({ lor: { cid: o.cid, open: o.open, foe: 'harkonnen', exit: way } }).reduce((t, s) => t + s.min, 0)
    assert(min >= 10 && min <= 14, name + ': ' + min + ' minutes')
  })
  assert(card.a.act != card.b.act, name + ': one way out only')
  const list = kinds.join(' > ')
  assert(!lists[list], 'the same list of steps twice: ' + lists[list] + ' and ' + name)
  lists[list] = name
})

// ---------- the name of a plan ----------
// a town keeps the names of its plans under its own prefix: the players saw "dune.lnd.plan.pour"
{
  const dir = path.join(__dirname, '../server/kubejs/server_scripts'), seen = [], w = H.newWorld(false), Y = H.boot(w).X
  fs.readdirSync(dir).filter(f => /^dune_lands_land_/.test(f)).forEach(f => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8'), re = /landsLand\('(\w+)'[^]*?prefix: '([\w.]+)', plans: \[([^\]]+)\]/g
    for (let m; (m = re.exec(src));) {
      const kept = Y.LANDS_HOOKS[m[1]]
      Y.LANDS_HOOKS[m[1]] = { prefix: m[2] }
      m[3].replace(/[' ]/g, '').split(',').forEach(plan => {
        Y.lorPlan(m[1], plan)
        assert.deepStrictEqual(w.missing, {}, m[1] + '/' + plan + ': no name for this plan')
        seen.push(plan)
      })
      if (kept) Y.LANDS_HOOKS[m[1]] = kept; else delete Y.LANDS_HOOKS[m[1]]
    }
  })
  assert.strictEqual(seen.length, 18, 'plans of the lands with a prefix: ' + seen)
  assert(!/'lnd\.plan\.'/.test(fs.readFileSync(path.join(dir, 'dune_landorders.js'), 'utf8')), 'a plan is named without its land')
}

// ---------- the offer and its limits ----------
{
  const d = X.lorNew(), rules = X.LANDS_RULES, lands = Object.keys(rules)
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 400; i++) {
    const offer = X.lorOffer(X.lorNew(), 'atreides', 1, lands, rules, rnd)
    assert.strictEqual(offer.list.length, 3)
    assert.strictEqual(new Set(offer.list.map(o => o.cid)).size, 3, 'two orders with one complication')
    assert.strictEqual(new Set(offer.list.map(o => o.open)).size, 3, 'two orders with one opening')
    assert.deepStrictEqual(offer.list.map(o => o.plan), rules[offer.land].plans, 'one order for each plan of the Land')
    offer.list.forEach(o => assert(X.LOR_CARDS[o.cid].open.indexOf(o.open) >= 0, 'forbidden pair ' + o.cid + ' ' + o.open))
  }
  const first = JSON.stringify(X.lorOffer(d, 'atreides', 1, lands, rules, rnd))
  assert.strictEqual(JSON.stringify(X.lorOffer(d, 'atreides', 1, lands, rules, rnd)), first, 'asking again draws again')
  assert(X.lorPick(d, 'atreides', 1))
  assert.strictEqual(d.offer.atreides, undefined, 'the two others are not lost')
  assert.strictEqual(X.lorPick(d, 'atreides', 0), null)
  for (let i = 0; i < 2; i++) { X.lorOffer(d, 'atreides', 1, lands, rules, rnd); X.lorPick(d, 'atreides', 0) }
  assert.strictEqual(X.lorShut(d, 'atreides', 1), 'three')
  assert.strictEqual(X.lorShut(d, 'harkonnen', 1), '', 'the count is by House')
  assert.strictEqual(X.lorOperation(d, 'atreides', { id: 1, state: 'plan' }), false)
  assert.strictEqual(X.lorShut(d, 'atreides', 1), 'three', 'a plan only looked at')
  assert.strictEqual(X.lorOperation(d, 'atreides', { id: 1, state: 'work' }), true)
  assert.strictEqual(X.lorShut(d, 'atreides', 1), '')
  d.used.atreides = 3
  assert.strictEqual(X.lorOperation(d, 'atreides', { id: 1, state: 'fight' }), false, 'one operation counted twice')
  d.used.atreides = 0
  CIDS.slice(0, 10).forEach(c => X.lorSee(d, 'atreides', 1, c))
  d.offer = {}
  assert.strictEqual(X.lorOffer(d, 'atreides', 1, lands, rules, rnd).list.length, 2, 'two complications left')
  CIDS.forEach(c => X.lorSee(d, 'atreides', 1, c))
  assert.strictEqual(X.lorShut(d, 'atreides', 1), 'seen')
  assert.strictEqual(X.lorShut(d, 'atreides', 2), '', 'a new era')
}

// ---------- in the false world ----------
const told = p => p.told.map(t => t.key)
const boot = w => { const g = H.boot(w); w.players.forEach(p => { p.server = g.s }); return g }
function world(n, find) {
  const g = boot(H.newWorld(find))
  for (let i = 0; i < Math.max(1, n); i++) { const p = H.player(g.w, 'P' + i); p.server = g.s; if (i) p.x = 9000 }
  return [g, g.w.players[0]]
}
const sec = (g, n) => { for (let i = 0; i < n; i++) { g.second(1); g.X.lorSecond(g.s) } }
// takes the order `o` by the same command as a player, its offer written first
function take(g, p, o) {
  const d = g.X.lorLoad(g.s)
  d.used.atreides = 0
  d.offer.atreides = { era: 1, land: 'habbanya', list: [{ cid: o.cid, open: o.open, plan: 'turn' }] }
  g.X.lorSave(g.s, d)
  p.told.length = 0
  g.X.lorStart(g.s, p, 0)
}
function choose(g, p, way) {
  const run = g.run()
  H.goTo(p, run.places.lor_spot)
  p.told.length = 0
  sec(g, 1)
  assert(told(p).indexOf('lor.c.' + run.lor.cid) >= 0 || g.again, 'the complication is not told')
  g.X.lorChoose(g.s, p, way)
}
const war = g => g.w.saved.war ? JSON.parse(g.w.saved.war) : g.X.warNew()

// plays the order to its end; cut: restarts the server in the middle of every step
function finish(g, p, o, way, cut) {
  let turns = 0
  while (g.run() && turns++ < 6) {
    const run = g.run(), at = run.step, kind = g.X.opsNow(run).kind
    g.X.lorSteps(Object.assign({}, run, { lor: Object.assign({}, run.lor, { exit: way }) })).forEach(step => {
      assert(run.places[step.place] && run.places[step.place].dim, o.cid + ': no place ' + step.place)
      if (step.from) assert(run.places[step.from], o.cid + ': no place ' + step.from)
    })
    if (cut) {
      if (kind != 'fork') H.play(g, p, run, true)
      const before = g.w.saved.dune_ops
      g = boot(g.w)
      sec(g, 3)
      assert(g.run(), o.cid + ': lost at the restart')
      assert.strictEqual(g.run().step, at, o.cid + ': the step moved at the restart')
      assert(before)
    }
    if (kind == 'fork') { g.again = cut; choose(g, p, way) }
    else H.play(g, p, g.run())
    assert(!g.run() || g.run().step > at, o.cid + '/' + o.open + ' ' + way + ': stuck at ' + kind + ' ' + (g.run() && g.X.opsNow(g.run()).id))
  }
  assert.strictEqual(g.run(), null, o.cid + ': not finished')
  return g
}

let played = 0
ORDERS.forEach((o, i) => Array.from(['a', 'b']).forEach((way, j) => {
  const n = [1, 4, 10][(i + j) % 3], name = o.cid + '/' + o.open + ' ' + way
  let [g, p] = world(n, (i + j) % 2 == 1)
  const before = war(g), effect = g.X.LOR_CARDS[o.cid][way].effect
  take(g, p, o)
  assert(g.run(), name + ': does not start ' + told(p))
  assert.strictEqual(g.run().n, n)
  const foe = g.run().lor.foe
  g = finish(g, p, o, way, i % 6 == 0)
  // shared between those who were there, whole solari
  const share = Math.floor((g.X.lorFee(n) - g.X.lorCost(o.cid, way, n)) / n) * n
  assert.strictEqual(g.w.paid, share, name + ': paid ' + g.w.paid + ', expected ' + share)
  const after = war(g)
  const moved = { troops: after.pool.atreides - before.pool.atreides, garrison: before.men.habbanya - after.men.habbanya, claim: after.aim.atreides - before.aim.atreides, enemy: before.pool[foe] - after.pool[foe] }[effect[0]]
  assert.strictEqual(moved, effect[1], name + ': map ' + effect)
  assert.strictEqual(g.X.lorLoad(g.s).help.length, 1)
  assert(g.X.lorSeen(g.X.lorLoad(g.s), 'atreides', 1).indexOf(o.cid) >= 0)
  H.clean(g, name)
  sec(g, 30)
  assert.strictEqual(g.w.paid, share, name + ': paid twice')
  assert.deepStrictEqual(g.w.missing, {}, name + ': keys')
  played++
}))

// ---------- one mission at a time, and the refusals ----------
{
  const [g, p] = world(4, false), o = ORDERS[0]
  const refuse = (why, fn) => { p.told.length = 0; fn(); assert(told(p).indexOf(why) >= 0, why + ' not said: ' + told(p)) }
  g.w.closed = true
  refuse('lor.no.closed', () => take(g, p, o))
  refuse('lor.no.closed', () => g.X.lorCard(g.s, p))
  assert.strictEqual(g.run(), null, 'open while the Lands are closed')
  g.w.closed = false
  g.w.ops = { atreides: { id: 1, land: 'habbanya', plan: '', state: 'plan' } }
  refuse('lor.no.operation', () => take(g, p, o))
  g.w.ops = {}
  p.house = ''
  refuse('lor.no.sworn', () => g.X.lorCard(g.s, p))
  p.house = undefined
  take(g, p, o)
  const num = g.run().num
  refuse('lor.no.busy', () => g.X.lorStart(g.s, p, 0))
  p.told.length = 0
  g.X.opsStartCmd(g.s, p, Object.keys(g.X.OPS)[0], Object.keys(g.X.OPS[Object.keys(g.X.OPS)[0]].ways)[0])
  assert(told(p).indexOf('op.busy') >= 0 && g.run().num == num, 'a mission started over an order')
  refuse('lor.no.fork', () => g.X.lorChoose(g.s, p, 'a'))
  // given up: no pay, nothing on the map, the order is used
  const before = JSON.stringify(war(g))
  g.X.opsStopCmd(g.s, p)
  g.X.opsStopCmd(g.s, p)
  assert.strictEqual(g.run(), null, 'not given up')
  assert.strictEqual(g.w.paid, 0)
  assert.strictEqual(JSON.stringify(war(g)), before)
  assert.strictEqual(g.X.lorLoad(g.s).used.atreides, 1)
  H.clean(g, 'given up')
  // the mission list never offers it
  p.told.length = 0
  g.X.opsCard(g.s, p)
  assert(told(p).indexOf('op.lor.name') < 0, 'listed with the missions')
  g.X.opsStartCmd(g.s, p, 'lor', 'order')
  assert.strictEqual(g.run(), null)
  // failed: the enemy gains two
  take(g, p, o)
  const foe = g.run().lor.foe, pool = war(g).pool[foe]
  g.X.opsLose(g.s, g.X.opsLoad(g.s), true)
  assert.strictEqual(g.run(), null)
  assert.strictEqual(war(g).pool[foe], pool + 2)
}

// ---------- nobody left, and the pay of the absent ----------
{
  let [g, p] = world(0, false)
  const o = ORDERS[0]
  take(g, p, o)
  const run = g.run(), all = g.w.players.splice(0)
  sec(g, 120)
  assert(g.run() && g.run().num == run.num && g.run().step == run.step, 'lost with nobody on the server')
  g = boot(g.w)
  sec(g, 120)
  assert(g.run(), 'lost by a restart with nobody')
  all.forEach(q => { g.w.players.push(q); q.server = g.s })
  // the opening is done, then the player leaves: the share waits for the next login, once
  H.play(g, p, g.run())
  choose(g, p, 'a')
  const data = g.X.opsLoad(g.s)
  g.w.players.splice(0)
  data.run.step = 3
  g.X.opsClose(g.s, data, true, true)
  assert.strictEqual(g.w.paid, 0)
  assert.strictEqual(g.X.opsLoad(g.s).owed.P0, g.X.lorFee(1) - g.X.lorCost(o.cid, 'a', 1))
}

// ---------- what the next operation gets ----------
{
  const [g, p] = world(1, false)
  take(g, p, ORDERS[0])
  finish(g, p, ORDERS[0], 'a')
  g.w.ops = { atreides: { id: 9, land: 'habbanya', plan: 'pay', state: 'plan', payer: 'u-P0' } }
  sec(g, 2)
  assert.strictEqual(g.w.given, undefined, 'given for another plan')
  g.w.ops.atreides.plan = 'turn'
  sec(g, 5)
  assert.deepStrictEqual(g.w.given, [['u-P0', 'solari', 30]], 'the help arrives once')
  Object.keys(g.X.LANDS_PRICE).forEach(plan => g.X.lorHelpFor(g.X.LANDS_PRICE[plan]).forEach(h => assert(h[1] > 0)))
  // the order of a plan that takes men is the House's own
  const d = g.X.lorLoad(g.s)
  d.help.push({ house: 'atreides', land: 'habbanya', plan: 'fight' })
  g.X.lorSave(g.s, d)
  g.w.ops.atreides.plan = 'fight'
  g.w.given = []
  sec(g, 5)
  assert.deepStrictEqual(g.w.given, [['u-P0', 'dune:muster_atreides', 1]])
}

// ---------- the card, as a player reads it ----------
{
  const [g, p] = world(1, false)
  g.X.lorCard(g.s, p)
  assert.strictEqual(told(p).filter(k => k == 'lor.helps').length, 3, 'three orders')
  const offer = g.X.lorLoad(g.s).offer.atreides
  g.X.lorStart(g.s, p, 2)
  assert.strictEqual(g.run().lor.cid, offer.list[2].cid)
  p.told.length = 0
  g.X.lorCard(g.s, p) // while it runs: the card of the mission
  assert(told(p).indexOf('op.lor.name') >= 0)
  finish(g, p, { cid: g.run().lor.cid }, 'b')
  p.told.length = 0
  g.X.lorCard(g.s, p)
  assert(told(p).indexOf('lor.help.waits') >= 0 && told(p).indexOf('lor.helps') >= 0, 'what was written and the next orders')
  g.X.opsTimes(g.s, p)
  g.X.lorLandLine(g.s, p)
  assert.deepStrictEqual(g.w.missing, {})
}

// the tick of the server calls the watch
assert(/getTickCount\(\) % 20 == 11\) lorSecond/.test(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_landorders.js'), 'utf8')))
// the one line of the Lands
assert(/landsTable\(s, p\); if \(typeof lorLandLine == 'function'\) lorLandLine\(s, p\)/.test(fs.readFileSync(path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts', 'dune_lands.js'), 'utf8')))
console.log(`field orders: ${ORDERS.length} orders, ${CIDS.length} complications, ${played} played to the end by both ways out`)
