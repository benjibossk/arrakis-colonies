// The desert campaign (dune_campaign_engine.js, dune_campaign_general.js, dune_campaign.js): node tools/test_campaign.js
// First the rules alone, over many seeds; then the game side on the false server (fake_game.js), with the real front,
// Lands and command tree. The stand-in players and their chances of winning a battle are guesses: they show which ends
// can be reached and which choices weigh, they do not measure the game.
// At the end, the same checks on scripts broken on purpose: each defect must be seen.
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path')
const { makeWorld, boot, player, seconds, restart, read } = require('./fake_game.js')

// ---------- the rules ----------
const ENGINES = ['dune_front_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_sixfronts_engine.js', 'dune_campaign_general.js', 'dune_campaign_engine.js']
function engine() {
  const E = vm.createContext({ Math, Object, JSON })
  vm.runInContext(ENGINES.map(read).join('\n;\n') + '\n;this.api = { WAR_LANDS, FRONT_SQUAD, CMP_LAST, CMP_SOON, CMP_MEN, CMP_STOCK, CMP_GENERALS, CMP_METHODS, CMP_HURT, CMP_PAY, CMP_FRONT, warNew, warLandsOf, ' +
    'cmpNew, cmpChoices, cmpOrder, cmpSettle, cmpScout, cmpKnows, cmpAnswer, cmpGeneralNew, cmpLearn, cmpHabit, cmpSupply, cmpSecure, cmpStore, cmpRefund, cmpPay, cmpActed, cmpArrives, cmpRnd }', E)
  return E.api
}
const dice = seed => { let x = seed >>> 0 || 1; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296 } }
const OPEN = { lands: {} }

// One war played by a stand-in. skill: 'careful' looks at what the general will do; 'blunt' always does the same
function war(R, seed, n, skill, chance, memory) {
  const rnd = dice(seed * 7919 + 13), st = R.warNew()
  const c = R.cmpNew(st, 'atreides', seed, n, memory)
  const start = JSON.stringify([c.stock, c.ground, c.roads.map(r => r.cut), c.depots, c.gen.supply])
  const out = { c, st, turns: [], first: c.gen.next.kind, start }
  while (c.state != 'over') {
    assert(c.turn <= R.CMP_LAST, 'a war that does not end')
    const list = R.cmpChoices(c, st, OPEN), ok = op => list.filter(q => q.op == op && !q.no)
    let pick = null, seen = null
    if (skill == 'careful') {
      const own = R.warLandsOf(st, c.house)[0]
      seen = R.cmpScout(c, st, own, 'intent', false).value
      // a hold on the land he means to strike
      if (seen.kind == 'strike') pick = R.cmpChoices(c, st, OPEN).filter(q => q.op == 'hold' && q.land == seen.land && !q.no)[0]
      if (!pick && (c.force.ready < 9 || c.force.hurt >= 12)) pick = ok('rest')[0]
      if (!pick && ok('truce').length && c.gen.supply > 0 && c.turn >= 8) pick = ok('truce')[0]
      if (!pick && c.turn >= R.CMP_SOON) pick = list.filter(q => q.op == 'attack' && !q.no && c.wins >= 2)[0]
      if (!pick) {
        const guard = seen.kind == 'guard' ? seen.method : ''
        const kinds = ['raid', 'sabotage', 'lands', 'ambush', 'siege'].filter(op => ok(op).length && !(guard && { sabotage: 'harass', ambush: 'harass', raid: 'raid', lands: 'assault' }[op] == guard))
        const op = kinds[c.turn % kinds.length]
        if (op) pick = ok(op)[0]
      }
    } else pick = ok('sabotage')[0] || ok('attack')[0]
    pick = pick || ok('rest')[0]
    const why = R.cmpOrder(c, st, pick, OPEN, 'a', n)
    if (why) { assert.strictEqual(why, 'men'); assert.strictEqual(R.cmpOrder(c, st, { op: 'rest' }, OPEN, 'a', n), '') }
    const o = c.order, fights = o.men > 0
    const p = chance * (0.6 + 0.4 * o.share) * (seen && seen.kind == 'guard' && o.op != 'rest' ? 1 : 0.95)
    const how = o.op == 'rest' || o.op == 'truce' ? 'won' : rnd() < p ? 'won' : 'lost'
    const before = JSON.stringify([st.own, st.men])
    R.cmpSettle(c, st, { how: how, seen: true, fought: fights }, n)
    assert.strictEqual(JSON.stringify([st.own, st.men]), before, 'the campaign writes the war map')
    // the map is changed by the system that fought (frontClose, landsSettle), here by hand
    if (how == 'won' && (o.op == 'attack' || o.op == 'lands')) st.own[o.land] = c.house
    st.day += 3
    out.turns.push({ op: o.op, how, kind: c.state == 'over' ? '' : c.gen.next.kind, turn: c.turn, stock: Object.assign({}, c.stock), ready: c.force.ready, hurt: c.force.hurt })
    assert(c.force.ready >= 0 && c.force.ready <= R.CMP_MEN && c.force.hurt >= 0, 'men out of bounds')
    Object.keys(c.stock).forEach(k => assert(c.stock[k] >= 0 && c.stock[k] <= R.CMP_STOCK[k][1], 'stock out of bounds: ' + k))
    assert(c.gen.supply >= 0 && c.gen.supply <= c.gen.supply0, 'his supplies out of bounds')
  }
  out.end = c.end
  return out
}
function many(R, N, n, skill, chance) {
  const ends = { capital: 0, starved: 0, truce: 0, defeat: 0 }, all = []
  for (let seed = 1; seed <= N; seed++) { const w = war(R, seed * 101, n, skill, chance); ends[w.end]++; all.push(w) }
  return { ends, all, won: (N - ends.defeat) / N, turns: all.reduce((s, w) => s + w.turns.length, 0) / N }
}

function rules(say) {
  const R = engine(), st = R.warNew()
  assert.strictEqual(R.cmpNew(st, 'bene_gesserit', 1, 1), null)
  // the same seed gives the same war
  assert.strictEqual(JSON.stringify(R.cmpNew(st, 'atreides', 42, 2)), JSON.stringify(R.cmpNew(R.warNew(), 'atreides', 42, 2)))

  // ---------- four ends, winnable and losable alone ----------
  const good = many(R, 1500, 1, 'careful', 0.7), poor = many(R, 500, 1, 'careful', 0.3), blunt = many(R, 500, 1, 'blunt', 0.55), sharp = many(R, 500, 1, 'careful', 0.55)
  Object.keys(good.ends).concat().forEach(k => assert(good.ends[k] + poor.ends[k] > 0, 'an end never reached: ' + k))
  ;['capital', 'starved', 'truce', 'defeat'].forEach(k => assert(good.ends[k] + poor.ends[k] + sharp.ends[k] > 0, 'end never reached: ' + k))
  assert(good.won > 0.5, 'a good solo player should mostly win: ' + good.won)
  assert(poor.won < 0.4, 'a player who loses his battles should mostly lose: ' + poor.won)
  assert(sharp.won > blunt.won + 0.1, `choosing where to fight should weigh: ${sharp.won} against ${blunt.won}`)
  good.all.concat(poor.all).forEach(w => assert(w.turns.length >= 2 && w.turns.length <= R.CMP_LAST))
  good.all.forEach(w => { if (w.end != 'defeat') assert(w.turns.length >= R.CMP_SOON || !R.warLandsOf(w.st, w.c.foe).length, 'a victory too soon') })

  // ---------- the last turns are not the first ----------
  const long = good.all.concat(sharp.all).filter(w => w.turns.length >= 7)
  assert(long.length > 100, 'few long wars: ' + long.length)
  const share = (list, kind) => list.filter(k => k == kind).length / list.length
  const opening = good.all.map(w => w.first), late = [].concat(...long.map(w => w.turns.slice(5).map(t => t.kind).filter(k => !!k)))
  assert.strictEqual(share(opening, 'guard') + share(opening, 'gather'), 0, 'he knows nothing at the first turn')
  assert(share(late, 'guard') > 0.08 && share(late, 'gather') > 0.05, `late turns like the first: guard ${share(late, 'guard')}, gather ${share(late, 'gather')}`)
  long.forEach(w => assert.notStrictEqual(JSON.stringify([w.c.stock, w.c.ground, w.c.roads.map(r => r.cut), w.c.depots, w.c.gen.supply]), w.start, 'nothing changed in seven turns'))

  // ---------- the number of players ----------
  const one = R.cmpNew(R.warNew(), 'atreides', 7, 1), eight = R.cmpNew(R.warNew(), 'atreides', 7, 8), forty = R.cmpNew(R.warNew(), 'atreides', 7, 40)
  assert(eight.gen.supply0 > one.gen.supply0, 'his supplies do not follow the players')
  assert.strictEqual(forty.gen.supply0, eight.gen.supply0, 'no limit to his supplies')
  const strikes = n => { let k = 0; for (let s = 1; s <= 3000; s++) { const c = R.cmpNew(R.warNew(), 'atreides', s * 7, n); if (c.gen.next.kind == 'strike') k++ } return k }
  assert(strikes(8) > strikes(1), 'he does not strike more often against many')
  const load = n => { const c = R.cmpNew(R.warNew(), 'atreides', 7, n), s = R.warNew(); c.stock = { bread: 999, water: 999, powder: 999, sheet: 999 }; R.cmpOrder(c, s, { op: 'raid' }, OPEN, 'a', n); return Object.keys(c.order.load).reduce((t, k) => t + c.order.load[k], 0) }
  assert(load(8) > load(1), 'a column for eight does not carry more')
  const alone = many(R, 600, 1, 'careful', 0.55), crowd = many(R, 600, 8, 'careful', 0.55)
  assert(crowd.ends.starved <= alone.ends.starved, 'eight starve him as fast as one')

  // ---------- the general knows only what he saw ----------
  for (let s = 1; s <= 300; s++) {
    const a = R.cmpNew(R.warNew(), 'atreides', s * 13, 2), map = R.warNew()
    a.gen.saw = { assault: s % 4, harass: s % 3, raid: s % 5 % 3, convoy: s % 2 }
    a.gen.supply -= s % 6
    const b = JSON.parse(JSON.stringify(a))
    b.stock = { bread: 0, water: 0, powder: 0, sheet: 0 }; b.force = { ready: 3, hurt: 20 }; b.order = { op: 'raid', land: '', men: 9, load: {} }
    b.intel = { x: 1 }; b.depots = { carthag: 2 }; b.wins = 9; b.pick = { squads: 3, route: 'safe' }
    assert.strictEqual(JSON.stringify(R.cmpAnswer(a, map, 2, dice(s))), JSON.stringify(R.cmpAnswer(b, map, 2, dice(s))), 'his move follows what he cannot see')
  }
  {
    const s = R.warNew(), c = R.cmpNew(s, 'atreides', 5, 1)
    const play = (op, seen) => { c.force.ready = 30; c.force.hurt = 0; c.ground = 5; assert.strictEqual(R.cmpOrder(c, s, { op }, OPEN, 'a', 1), ''); R.cmpSettle(c, s, { how: 'won', seen, fought: true }, 1) }
    play('raid', false)
    assert.strictEqual(c.gen.saw.raid, 0, 'he saw a raid nobody of his saw')
    play('raid', true)
    assert.strictEqual(c.gen.saw.raid, 1)
    play('raid', true)
    assert.strictEqual(R.cmpHabit(c.gen), 'raid')
  }
  // he guards against a habit, and the guard costs
  {
    const run = guard => {
      const s = R.warNew(), c = R.cmpNew(s, 'atreides', 5, 1)
      c.gen.guard = guard; c.gen.next = { kind: 'gather', land: '', road: -1, method: '' }
      R.cmpOrder(c, s, { op: 'raid' }, OPEN, 'a', 1)
      R.cmpSettle(c, s, { how: 'won', alive: 4, seen: true, fought: true }, 1)
      return { supply: c.gen.supply0 - c.gen.supply, back: c.force.ready }
    }
    assert(run('raid').supply < run('').supply && run('raid').back < run('').back, 'a guarded method costs nothing')
  }
  // a new war: half of what he saw
  assert.strictEqual(R.cmpGeneralNew('vask', 16, { raid: 7 }).saw.raid, 3)

  // ---------- intelligence ----------
  {
    const s = R.warNew(), c = R.cmpNew(s, 'atreides', 9, 1), land = R.warLandsOf(s, c.foe)[0]
    s.men[land] = 20
    assert.strictEqual(R.cmpScout(c, s, land, 'force', false).value, 20)
    assert.notStrictEqual(R.cmpScout(c, s, land, 'force', true).value, 20, 'a spotted scout tells the truth')
    for (let i = 0; i < 40; i++) assert.notStrictEqual(R.cmpScout(c, s, land, 'intent', true).value.kind, c.gen.next.kind)
    assert(R.cmpKnows(c, land, 'force'))
    c.turn++
    assert(!R.cmpKnows(c, land, 'force'), 'old news still counts')
  }

  // ---------- roads and stocks ----------
  {
    const s = R.warNew(), c = R.cmpNew(s, 'atreides', 3, 1), land = R.warLandsOf(s, c.foe)[0]
    const way = R.cmpSupply(c, s, land, 'short')
    assert(way.share > 0 && way.share <= 1 && way.path.length > 1)
    Object.keys(R.WAR_LANDS).forEach(l => assert(R.cmpSupply(c, s, l, 'safe').share >= R.cmpSupply(c, s, l, 'short').share - 0.001, 'the safe road brings less: ' + l))
    c.depots[land] = 1
    assert(R.cmpSupply(c, s, land, 'short').share > way.share, 'a depot brings nothing')
    delete c.depots[land]
    c.roads.forEach(r => { if (r.a == land || r.b == land) r.cut = 3 })
    assert.strictEqual(R.cmpSupply(c, s, land, 'short').share, 0.2)
    c.stock.sheet = 15
    assert.strictEqual(R.cmpSecure(c, land), 'stock')
    c.stock.sheet = 40
    assert.strictEqual(R.cmpSecure(c, land), '')
    assert.strictEqual(c.stock.sheet, 24)
    assert(R.cmpSupply(c, s, land, 'short').share > way.share - 0.001, 'a secured road is worse than before')
  }
  // called off from outside: men and goods back, the turn not spent; asked twice, given once
  {
    const s = R.warNew(), c = R.cmpNew(s, 'atreides', 3, 1), before = JSON.stringify([c.stock, c.force, c.turn])
    R.cmpOrder(c, s, { op: 'raid' }, OPEN, 'a', 1)
    assert.strictEqual(R.cmpOrder(c, s, { op: 'raid' }, OPEN, 'a', 1), 'order', 'a second order in the same turn')
    assert(R.cmpRefund(c))
    assert.strictEqual(JSON.stringify([c.stock, c.force, c.turn]), before)
    assert(!R.cmpRefund(c))
    assert.strictEqual(R.cmpSettle(c, s, { how: 'won' }, 1), null, 'a result without an order')
  }
  // refusals
  {
    const s = R.warNew(), c = R.cmpNew(s, 'atreides', 3, 1)
    const no = (op, shut) => R.cmpChoices(c, s, shut).filter(q => q.op == op)[0].no
    assert.strictEqual(no('truce', OPEN), 'early')
    assert.strictEqual(no('raid', { raid: 'raid' }), 'raid')
    assert.strictEqual(no('siege', { busy: 'busy' }), 'busy')
    assert.strictEqual(no('attack', {}) !== '' || no('lands', {}) === 'closed', true)
    assert.strictEqual(no('lands', {}), 'closed')
    c.force.ready = 2
    assert.strictEqual(R.cmpOrder(c, s, { op: 'raid' }, OPEN, 'a', 1), 'men')
    c.force.hurt = 0
  }
  // pay: once each, half for one who came once
  {
    const c = { state: 'over', end: 'capital', acted: {}, paid: {} }
    R.cmpActed(c, ['a', 'b', 'a']); R.cmpActed(c, ['a'])
    assert.strictEqual(JSON.stringify(R.cmpPay(c)), JSON.stringify({ a: R.CMP_PAY.capital, b: R.CMP_PAY.capital / 2 }))
    assert.strictEqual(JSON.stringify(R.cmpPay(c)), '{}', 'paid twice')
    assert.strictEqual(JSON.stringify(R.cmpPay({ state: 'over', end: 'defeat', acted: { a: 3 }, paid: {} })), '{}')
  }
  if (say) console.log(`  stand-ins, 1 player: careful 0.7 wins ${(good.won * 100).toFixed(0)}% (${JSON.stringify(good.ends)}, ${good.turns.toFixed(1)} turns); careful 0.3 ${(poor.won * 100).toFixed(0)}%; at 0.55 careful ${(sharp.won * 100).toFixed(0)}% against blunt ${(blunt.won * 100).toFixed(0)}%; 8 players at 0.55 ${(crowd.won * 100).toFixed(0)}% against ${(alone.won * 100).toFixed(0)}%`)
}

// ---------- the game side ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_sixfronts_engine.js', 'dune_sixfronts.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js',
  'dune_campaign_general.js', 'dune_campaign_engine.js', 'dune_campaign.js']
const NAMES = ['warGet', 'warPut', 'frontMem', 'frontEnd', 'frontLive', 'frontForceOpen', 'frontInputs', 'frontOpen', 'landsGet', 'landsStart', 'landsStop', 'cmpGet', 'cmpPut', 'cmpMem', 'cmpHouseNow', 'cmpRaid', 'cmpSiege', 'cmpConvoy', 'cmpCard', 'cmpFront', 'WAR_LANDS', 'CMP_FRONT', 'CMP_PAY', 'FRONT_SQUAD', 'fieldPay']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const SOLARI = 'dune:solari'
const PURSE = { [SOLARI]: 0, 'minecraft:bread': 500, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 500, 'minecraft:gunpowder': 100, 'dune:muster_atreides': 12 }

function game(seed, names) {
  const w = makeWorld(seed || 1), t = { w, raid: { run: null }, raids: 0 }
  const extra = {
    deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h,
    sixBuilt: (level, x, z) => !NATURAL(String(level.getBlock(x, Number(level.getHeight(null, x, z)) - 1, z).id)),
    // the raid of dune_raid.js as far as the campaign sees it (test_raid.js plays the real one)
    drdLoad: () => t.raid, drdLive: d => d.run, drdStartCmd: () => { t.raid.run = { id: 'r' + ++t.raids } }
  }
  t.api = boot(w, FILES, NAMES, extra)
  const join = (name, house) => { const p = player(w, name, 1000 + w.players.length, 1000, house); p.server = t.api.s; Object.assign(p.items, PURSE); p.isSprinting = () => !!p.sprint; p.isCrouching = () => !!p.crouch; return p }
  t.p = join(names ? names[0] : 'ann', 'atreides')
  t.join = join
  t.g = () => t.api.g
  t.s = () => t.api.s
  t.tree = () => {
    const node = name => ({ name, kids: [], then(n) { this.kids.push(n); return this }, executes(fn) { this.run = fn; return this }, requires(fn) { this.need = fn; return this } })
    let root = null
    // its own registration only: the last file loaded
    const own = t.api.on['ServerEvents.commandRegistry']
    own[own.length - 1][0]({ commands: { literal: node }, register: n => { if (n.name == 'dune_campaign') root = n } })
    return root
  }
  t.cmd = (p, line, op) => {
    let n = t.tree()
    const words = line.split(' ').filter(x => !!x)
    assert.strictEqual(words.shift(), '/dune_campaign', line)
    const source = { player: p, server: t.api.s, hasPermission: () => op !== false }
    words.forEach(word => {
      n = n.kids.filter(k => k.name == word)[0]
      assert(n, 'no such command: ' + line)
      assert(!n.need || n.need(source), 'forbidden: ' + line)
    })
    assert(n.run, 'a command that does nothing: ' + line)
    p.told = []
    n.run({ source })
    seconds(w, t.api, 1)
  }
  t.c = () => t.api.g.cmpGet(t.api.s)
  // as drdEnd: the run is gone before anyone is told
  t.raidEnd = (won, names, alarmed) => { const run = { id: t.raid.run.id, alarmed }; t.raid.run = null; t.api.g.cmpRaid(t.api.s, run, won, names) }
  t.st = () => t.api.g.warGet(t.api.s)
  t.heard = (p, key) => p.told.indexOf('cmp.' + key) >= 0
  t.again = () => { t.api = restart(w, FILES, NAMES, extra); w.players.forEach(p => { p.server = t.api.s }) }
  t.open = () => { t.cmd(t.p, '/dune_campaign on'); t.cmd(t.p, '/dune_campaign start'); assert(t.c(), 'no campaign: ' + t.p.told.join()); t.cmd(t.p, '/dune_campaign test on') }
  // a strike would change the figures of a test that does not look at it
  t.calm = () => { const c = t.c(); c.gen.next = { kind: 'gather', land: '', road: -1, method: '' }; c.gen.guard = ''; t.g().cmpPut(t.s(), c) }
  t.over = () => !t.c() || t.c().state == 'over'
  seconds(w, t.api, 2)
  return t
}
const solari = p => p.items[SOLARI] || 0
const goods = p => ['minecraft:bread', 'create:iron_sheet'].map(k => p.items[k])

function play() {
  // the name is taken by this file only
  const dir = path.join(__dirname, '..', 'server', 'kubejs', 'server_scripts')
  const takers = fs.readdirSync(dir).filter(f => /literal\(['"]dune_campaign['"]\)/.test(read(f)))
  assert.deepStrictEqual(takers, ['dune_campaign.js'])
  // one line in each system it listens to (the front and the Lands are played below)
  const flat = f => read(f).replace(/\r/g, '')
  ;[['dune_front.js', 'cmpFront(s, st, f, result)'], ['dune_front.js', 'st.cmpHouse ='], ['dune_front_engine.js', 'st.cmpHouse == house'], ['dune_lands.js', 'cmpLands(s, op, true)'], ['dune_lands.js', 'cmpLands(s, op, false)'], ['dune_lands.js', 'cmpLands(s, op, null)'],
    ['dune_raid.js', 'cmpRaid(s, run, won, names)'], ['dune_siege.js', 'cmpSiege(s, st, end, pay)'], ['dune_convoy.js', 'cmpConvoy(s, c, how, !!place)']].forEach(q => assert(flat(q[0]).indexOf(q[1]) >= 0, 'not wired: ' + q.join(' ')))

  // ---------- closed ----------
  {
    const t = game()
    assert.strictEqual(t.g().cmpHouseNow(t.s()), '')
    t.cmd(t.p, '/dune_campaign start')
    assert(t.heard(t.p, 'no.closed'), t.p.told.join())
    assert.strictEqual(t.c(), null)
    assert.strictEqual(String(t.s().persistentData.getString('dune_campaign')), '', 'closed, and something written')
  }

  // ---------- two Houses, two mates, restart ----------
  {
    const t = game(2), mate = t.join('bob', 'atreides'), rival = t.join('cy', 'harkonnen')
    t.open()
    assert.strictEqual(t.c().house, 'atreides')
    t.w.rows = []
    t.cmd(t.p, '/dune_campaign')
    t.cmd(t.p, '/dune_campaign land')
    Object.keys(t.g().WAR_LANDS).forEach(l => t.cmd(t.p, '/dune_campaign land ' + l))
    // every button of the window is a command that exists
    const buttons = t.w.rows.filter(q => q && q.clickEvent && q.clickEvent.value.indexOf('/dune_campaign') == 0).map(q => q.clickEvent.value)
    assert(buttons.length > 20, 'few buttons: ' + buttons.length)
    const tree = t.tree()
    buttons.forEach(line => { let n = tree; line.split(' ').slice(1).forEach(word => { n = n.kids.filter(k => k.name == word)[0]; assert(n, 'a button to nowhere: ' + line) }); assert(n.run, 'a button that does nothing: ' + line) })
    // another House neither starts over it nor orders in it
    t.cmd(rival, '/dune_campaign start')
    assert(t.heard(rival, 'no.running'), rival.told.join())
    // nor reads its plans
    rival.told.length = 0
    t.cmd(rival, '/dune_campaign')
    assert(t.heard(rival, 'no.other') && !t.heard(rival, 'card.title'), rival.told.join())
    rival.told.length = 0
    t.cmd(rival, '/dune_campaign order rest')
    assert(t.heard(rival, 'no.other'), rival.told.join())
    assert.strictEqual(t.c().turn, 1)
    // kept over a restart and while its owner is away
    const saved = JSON.stringify(t.c())
    t.w.players.splice(0, 1)
    t.again()
    assert.strictEqual(JSON.stringify(t.c()), saved, 'not kept over a restart')
    t.cmd(mate, '/dune_campaign order rest')
    assert.strictEqual(t.c().turn, 2, mate.told.join())
    assert(!t.c().acted[mate.uuid], 'resting is not taking part')
    // the war day opens no operation of its own for the House of the campaign, the others keep theirs
    const st = t.st()
    t.g().frontInputs(t.s(), st)
    assert.strictEqual(st.cmpHouse, 'atreides')
    st.frontNext = 0
    const turn = st.frontTurn || 0
    for (let i = 0; i < 40 && !st.front; i++) { st.cmpHouse = 'atreides'; st.frontHouses = ['atreides']; t.g().frontOpen(st) }
    assert(!st.front || st.front.house != 'atreides', 'a front of its own for the House at war')
  }

  // ---------- a front operation, from the order to the next turn ----------
  {
    const t = game(3), mate = t.join('bob', 'atreides')
    t.open(); t.calm()
    const stock = Object.assign({}, t.c().stock), foe = t.c().foe
    const lands = Object.keys(t.g().WAR_LANDS).filter(l => t.st().own[l] == foe)
    t.cmd(t.p, '/dune_campaign order sabotage ' + lands[0])
    assert.strictEqual(t.c().state, 'act', t.p.told.join())
    let f = t.st().front
    assert(f && f.state == 'open' && f.id === t.c().order.ref && f.house == 'atreides', 'no front')
    assert.strictEqual(f.squads.filter(q => q.cmp).length, 2)
    assert(t.c().stock.bread < stock.bread, 'the column took nothing')
    Object.keys(f.need).forEach(k => assert(f.have[k] >= (t.c().order.had[k] || 0)))
    t.cmd(mate, '/dune_campaign order rest')
    assert(t.heard(mate, 'no.order'), 'a second order: ' + mate.told.join())
    // the end of another front is not ours
    t.g().cmpFront(t.s(), t.st(), { id: 'another', squads: [] }, 'won')
    assert.strictEqual(t.c().state, 'act', 'the front of someone else ends the turn')
    t.cmd(t.p, '/dune_campaign reserve')
    assert.strictEqual(t.st().front.squads.filter(q => q.cmp).length, 3, t.p.told.join())
    assert.strictEqual(t.c().order.men, 9)
    assert.strictEqual(t.c().force.ready, 21)
    const supply = t.c().gen.supply
    t.again()
    t.cmd(t.p, '/dune_campaign test win')
    assert.strictEqual(t.c().turn, 2, t.p.told.join())
    assert.strictEqual(t.c().state, 'plan')
    assert(t.c().gen.supply < supply, 'a won operation costs him nothing')
    assert(!t.g().frontLive(t.st()), 'the front is still there')
    assert.deepStrictEqual(Object.keys(t.st().frontStock || {}).filter(k => t.st().frontStock[k]), [], 'the depot keeps goods of the campaign')
    // the same result heard again changes nothing
    const saved = JSON.stringify(t.c())
    t.g().cmpFront(t.s(), t.st(), f, 'won')
    t.cmd(t.p, '/dune_campaign test win')
    assert.strictEqual(JSON.stringify(t.c()), saved, 'two turns for one battle')
    // switched off from outside: the turn is given back with the men and the goods
    t.calm()
    const before = JSON.stringify([t.c().force, t.c().stock, t.c().turn])
    const st = t.st(); st.frontNext = 0; t.g().warPut(t.s(), st)
    t.cmd(t.p, '/dune_campaign order sabotage ' + lands[0])
    assert.strictEqual(t.c().state, 'act', t.p.told.join())
    const s2 = t.st()
    t.g().frontEnd(t.s(), s2, 'off')
    assert.strictEqual(t.c().state, 'plan')
    assert.strictEqual(JSON.stringify([t.c().force, t.c().stock, t.c().turn]), before, 'a front switched off costs the campaign')
  }

  // ---------- called off, lost, the cooldown, a system closed or busy ----------
  {
    const t = game(4)
    t.open(); t.calm()
    t.cmd(t.p, '/dune_campaign test off')
    const foe = t.c().foe, land = Object.keys(t.g().WAR_LANDS).filter(l => t.st().own[l] == foe)[0]
    const stock = Object.assign({}, t.c().stock)
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    t.cmd(t.p, '/dune_campaign cancel')
    assert.strictEqual(t.c().turn, 2, t.p.told.join())
    assert.strictEqual(t.c().force.ready, 30)
    assert(!t.g().frontLive(t.st()))
    // no more goods than before the order, but for what a turn brings
    Object.keys(stock).forEach(k => assert(t.c().stock[k] <= Math.min(stock[k] + { bread: 16, water: 4, powder: 4, sheet: 8 }[k], 999), 'goods made out of nothing: ' + k + ' ' + t.c().stock[k]))
    assert.deepStrictEqual(Object.keys(t.st().frontStock || {}).filter(k => t.st().frontStock[k]), [], 'goods both in the column and in the depot')
    // the front waits its days between two operations
    t.calm()
    let st = t.st(); st.frontNext = st.day + 5; t.g().warPut(t.s(), st)
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    assert(t.heard(t.p, 'no.wait'), t.p.told.join())
    st = t.st(); st.frontNext = 0; t.g().warPut(t.s(), st)
    t.s().persistentData.putBoolean('dune_front_off', true)
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    assert(t.heard(t.p, 'no.closed'), t.p.told.join())
    t.s().persistentData.putBoolean('dune_front_off', false)
    t.raid.run = { id: 'other' }
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    assert(t.heard(t.p, 'no.busy'), t.p.told.join())
    t.cmd(t.p, '/dune_campaign order siege')
    assert(t.heard(t.p, 'no.closed') || t.heard(t.p, 'no.busy'), t.p.told.join())
    t.raid.run = null
    assert.strictEqual(t.c().turn, 2)
    assert.strictEqual(t.c().state, 'plan')
    // a lost front
    t.cmd(t.p, '/dune_campaign test on')
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    t.cmd(t.p, '/dune_campaign test lose')
    assert.strictEqual(t.c().losses, 1, t.p.told.join())
    assert.strictEqual(t.c().turn, 3)
  }

  // ---------- the other systems ----------
  {
    const t = game(5)
    t.open(); t.calm()
    const foe = () => t.c().foe
    // raid: only its own run counts
    t.cmd(t.p, '/dune_campaign order raid')
    assert.strictEqual(t.c().state, 'act', t.p.told.join())
    t.g().cmpRaid(t.s(), { id: 'another' }, true, ['ann'])
    assert.strictEqual(t.c().state, 'act', 'the raid of someone else ends the turn')
    t.raidEnd(true, ['ann'])
    assert.strictEqual(t.c().turn, 2)
    assert.strictEqual(t.c().gen.saw.raid, 0, 'seen without an alarm')
    assert.strictEqual(t.c().acted[t.p.uuid], 1)
    // convoy: one sent before the order, or of another House, does not count
    t.calm()
    const home = Object.keys(t.g().WAR_LANDS).filter(l => t.st().own[l] == 'atreides')[0]
    t.cmd(t.p, '/dune_campaign order convoy ' + home)
    assert.strictEqual(t.c().state, 'act', t.p.told.join())
    t.g().cmpConvoy(t.s(), { id: 3, team: 'harkonnen', house: 'harkonnen', load: {}, owner: 'x' }, 'arrived', true)
    assert.strictEqual(t.c().state, 'act')
    t.g().cmpConvoy(t.s(), { id: 4, team: 'atreides', house: 'atreides', load: { [t.p.uuid]: { bread: 4 } }, owner: t.p.uuid }, 'arrived', true)
    assert.strictEqual(t.c().turn, 3, t.p.told.join())
    assert.strictEqual(t.c().depots[home], 1)
    // siege: not the robot's, and only of the House or of who gave the order
    t.calm()
    const c = t.c(); c.order = { op: 'siege', land: '', by: t.p.uuid, turn: 3, route: 'short', men: 6, load: {}, share: 1, ref: '', strike: false, seat: '' }; c.state = 'act'; t.g().cmpPut(t.s(), c)
    t.g().cmpSiege(t.s(), { robot: true, owner: '' }, 'held', [])
    t.g().cmpSiege(t.s(), { owner: 'stranger' }, 'held', [])
    assert.strictEqual(t.c().state, 'act')
    t.g().cmpSiege(t.s(), { owner: t.p.uuid }, 'held', [[t.p.uuid, 10]])
    assert.strictEqual(t.c().turn, 4)
    // lands: the real operation, given up by its own command
    t.calm()
    const open = Object.keys(t.g().WAR_LANDS).filter(l => t.st().own[l] == foe())
    let done = false
    for (let i = 0; i < open.length && !done; i++) {
      t.cmd(t.p, '/dune_campaign order lands ' + open[i])
      done = t.c().state == 'act'
    }
    assert(done, 'no Lands operation can be opened: ' + t.p.told.join())
    assert(t.g().landsGet(t.s()).ops.atreides, 'the order opened nothing')
    t.g().landsStop(t.s(), t.p, 'confirm')
    seconds(t.w, t.api, 2)
    if (t.g().landsGet(t.s()).ops.atreides) t.g().landsStop(t.s(), t.p, true)
    assert(!t.g().landsGet(t.s()).ops.atreides, 'the operation is still there')
    assert.strictEqual(t.c().turn, 5, 'a Lands operation given up leaves the campaign waiting')
  }

  // ---------- a whole war: won, paid once, to one who is away too ----------
  {
    const t = game(6), mate = t.join('bob', 'atreides')
    t.open()
    let k = 0, away = false
    while (!t.over()) {
      assert(k++ < 12, 'a war that does not end')
      const c = t.c()
      c.ground = 5; c.gen.next = { kind: 'gather', land: '', road: -1, method: '' }; t.g().cmpPut(t.s(), c)
      t.cmd(mate, '/dune_campaign order raid')
      assert.strictEqual(t.c().state, 'act', mate.told.join())
      // one who fought once is away when the war ends
      if (!away && t.c().turn >= 3) { away = true; t.w.players.splice(t.w.players.indexOf(t.p), 1); t.again() }
      t.raidEnd(true, away ? ['bob'] : ['ann', 'bob'], true)
      if (k % 3 == 0) t.again()
    }
    assert(t.c().end == 'capital' || t.c().end == 'starved' || t.c().end == 'truce', 'all won and no victory: ' + t.c().end)
    const pay = t.g().CMP_PAY[t.c().end]
    assert.strictEqual(solari(mate), pay, 'the one who fought all of it')
    assert.strictEqual(solari(t.p), 0)
    t.w.players.push(t.p); t.p.server = t.s()
    t.g().fieldPay(t.s())
    seconds(t.w, t.api, 12)
    assert.strictEqual(solari(t.p), t.c().acted[t.p.uuid] >= 2 ? pay : pay / 2, 'the one who was away')
    const got = solari(mate) + solari(t.p)
    t.again()
    t.g().cmpRaid(t.s(), { id: 'r' + t.raids }, true, ['ann', 'bob'])
    t.g().fieldPay(t.s())
    seconds(t.w, t.api, 12)
    assert.strictEqual(solari(mate) + solari(t.p), got, 'paid twice')
    // the next war: the general remembers, if he is the same
    assert(t.s().persistentData.getString('dune_campaign_mem').length > 2, 'nothing remembered')
  }

  // ---------- lost, then given up ----------
  {
    const t = game(7)
    t.open()
    let k = 0
    while (!t.over()) {
      assert(k++ < 12)
      const c = t.c(); c.gen.next = { kind: 'gather', land: '', road: -1, method: '' }; t.g().cmpPut(t.s(), c)
      t.cmd(t.p, c.force.ready >= 3 ? '/dune_campaign order raid' : '/dune_campaign order rest')
      if (t.c().state == 'act') { t.cmd(t.p, '/dune_campaign test lose'); t.raid.run = null }
    }
    assert.strictEqual(t.c().end, 'defeat')
    assert.strictEqual(solari(t.p), 0)
    assert.strictEqual(t.g().cmpHouseNow(t.s()), '', 'a lost war still holds the front')
    // a new one, stopped in the middle of an operation
    t.cmd(t.p, '/dune_campaign start')
    assert.strictEqual(t.c().turn, 1, t.p.told.join())
    const foe = t.c().foe, land = Object.keys(t.g().WAR_LANDS).filter(l => t.st().own[l] == foe)[0]
    t.cmd(t.p, '/dune_campaign order sabotage ' + land)
    t.cmd(t.p, '/dune_campaign stop')
    assert.strictEqual(t.c().state, 'act', 'stopped without being asked twice')
    t.cmd(t.p, '/dune_campaign stop confirm')
    assert.strictEqual(t.c().end, 'abandon', t.p.told.join())
    assert(!t.g().frontLive(t.st()))
    assert.strictEqual(solari(t.p), 0)
  }

  // ---------- the depot and the scouts ----------
  {
    const t = game(8)
    t.open()
    let c = t.c(); c.stock = { bread: 150, water: 40, powder: 0, sheet: 10 }; t.g().cmpPut(t.s(), c)
    t.cmd(t.p, '/dune_campaign store')
    assert.strictEqual(t.c().stock.bread, 160)
    assert.strictEqual(t.p.items['minecraft:bread'], 490, 'more taken than stored')
    assert.strictEqual(t.p.items['legendarysurvivaloverhaul:purified_water_bottle'], 100)
    const home = Object.keys(t.g().WAR_LANDS)[0]
    t.cmd(t.p, `/dune_campaign ask ${home} intent`)
    assert.strictEqual(Object.keys(t.c().intel).length, 1, t.p.told.join())
    t.cmd(t.p, `/dune_campaign scout ${home} force`)
    assert(t.heard(t.p, 'no.scouted'), 'two reports in one turn')
    t.cmd(t.p, '/dune_campaign order rest')
    t.cmd(t.p, `/dune_campaign scout ${home} force`)
    const spot = t.g().cmpMem.scout[t.p.uuid]
    assert(spot, t.p.told.join())
    t.p.x = spot.x; t.p.z = spot.z; t.p.crouch = true
    seconds(t.w, t.api, 8)
    c = t.c()
    const note = c.intel[home + ' force']
    assert(note && note.turn == c.turn, 'no report after crouching on the spot')
    assert.strictEqual(note.value, Math.max(0, Math.round(t.st().men[home] || 0)), 'a careful scout is told a lie')
    assert.strictEqual(Object.keys(t.g().cmpMem.scout).length, 0)
    // closed again: nothing is listened to, nothing moves
    t.cmd(t.p, '/dune_campaign off')
    assert.strictEqual(t.g().cmpHouseNow(t.s()), '')
    const saved = JSON.stringify(t.c())
    t.cmd(t.p, '/dune_campaign order rest')
    assert(t.heard(t.p, 'no.closed'))
    assert.strictEqual(JSON.stringify(t.c()), saved)
    assert.deepStrictEqual(t.w.bad, [])
  }
}

// ---------- the same checks on broken scripts: each defect must be seen ----------
const DEFECTS = [
  ['plans shown to a rival', 'dune_campaign.js', "if (getFaction(p) != c.house) { cmpNo(p, 'other', cmpHouseName(c.house)); return }\n", ''],
  ['he reads the stocks', 'dune_campaign_general.js', 'let mine = warLandsOf(st, c.house), w = {}', 'let mine = warLandsOf(st, c.house), w = {}\n  if (c.stock && c.stock.bread == 0) rnd()'],
  ['he sees every raid', 'dune_campaign_general.js', 'if (!seen) return false', ''],
  ['guard costs nothing', 'dune_campaign_engine.js', 'if (guarded && result.how != \'gaveup\') fallen', 'if (false) fallen'],
  ['supplies ignore the players', 'dune_campaign_engine.js', 'CMP_SUPPLY + Math.min(7, c.n - 1)', 'CMP_SUPPLY'],
  ['he never changes', 'dune_campaign_general.js', 'w.guard = habit ? 4 * gen.saw[habit] / total + (who.temper == \'patient\' ? 2 : 0.5) : 0', 'w.guard = 0'],
  ['victory too soon', 'dune_campaign_engine.js', 'if (c.turn > CMP_SOON) {', 'if (c.turn > 1) {'],
  ['paid twice', 'dune_campaign_engine.js', 'c.paid[id] = 1', ''],
  ['a second order', 'dune_campaign_engine.js', "c.state != 'plan' ? 'order' : why", 'why'],
  ['the map is written', 'dune_campaign_engine.js', 'gen.supply = Math.max(0, gen.supply - hit)', 'gen.supply = Math.max(0, gen.supply - hit)\n    st.men[o.land || \'carthag\'] = 0'],
  ['the refund twice', 'dune_campaign_engine.js', 'if (!o) return false', 'if (!o) return true'],
  ['not wired to the front', 'dune_front.js', "if (typeof cmpFront == 'function') cmpFront(s, st, f, result)", ''],
  ['a front of its own', 'dune_front_engine.js', 'if (st.cmpHouse && st.cmpHouse == house)', 'if (false)'],
  ['not wired to the Lands', 'dune_lands.js', "if (typeof cmpLands == 'function') cmpLands(s, op, null)", ''],
  ['any front counts', 'dune_campaign.js', '|| f.id !== c.order.ref) return', ') return'],
  ['any raid counts', 'dune_campaign.js', '|| run.id !== c.order.ref) return', ') return'],
  ['any House orders', 'dune_campaign.js', "if (getFaction(p) != c.house) { cmpNo(p, 'other', cmpHouseName(c.house)); return null }", ''],
  ['open by default', 'dune_campaign.js', "const cmpOpen = s => s.persistentData.getBoolean('dune_campaign_on') == true", 'const cmpOpen = s => true'],
  ['the depot keeps the goods', 'dune_campaign.js', 'left[k] = kept[k] || 0 })\n  st.frontStock = {}', 'left[k] = kept[k] || 0 })'],
  ['a switched off front costs', 'dune_campaign.js', 'cmpRefund(c, null)', 'cmpRefund(c, {})'],
  ['cancelled goods twice', 'dune_campaign.js', 'if (front) cmpFrontOff(s, st, left)', "if (front) frontEnd(s, st, 'off')"],
  ['store takes too much', 'dune_campaign.js', 'n = Math.min(dvCount(p, item), CMP_STOCK[k][1] - c.stock[k])', 'n = dvCount(p, item)'],
  ['the siege of anyone', 'dune_campaign.js', 'if (st.owner != c.order.by && (!owner || getFaction(owner) != c.house)) return', ''],
  ['the convoy of anyone', 'dune_campaign.js', "|| (convoy.team != c.house && convoy.house != c.house)) return", ') return'],
  ['reports without limit', 'dune_campaign.js', 'return c.scouts[frontId(p)] === c.turn', 'return false'],
  ['the busy systems ignored', 'dune_campaign.js', "let shut = { lands: {}, busy: big ? 'busy' : '' }", "let shut = { lands: {}, busy: '' }"],
  ['nothing remembered', 'dune_campaign.js', "frontKeep(s, 'dune_campaign_mem', mem)", '']
]

const run = say => { rules(say); play() }
run(true)
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(d => {
  const name = d[0], file = d[1], from = d[2], to = d[3]
  const src = read(file).replace(/\r/g, '')
  assert(src.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (p, ...a) => String(p).replace(/\\/g, '/').endsWith('/' + file) ? src.replace(from, () => to) : real(p, ...a)
  let caught = ''
  try { run(false) } catch (e) { caught = String(e.message || e).split('\n')[0].slice(0, 120) }
  fs.readFileSync = real
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
  if (!caught) missed++
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`campaign ok, ${DEFECTS.length} defects put back and all seen`)
