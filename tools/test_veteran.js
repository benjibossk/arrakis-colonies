// The company of named soldiers: rules, 1,000 battles, then the game on a false server: node tools/test_veteran.js
// For each important rule the defect is put back at the end: the checks must then fail.
const assert = require('assert'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, restart, read } = require('./fake_game.js')
const ENGINE = read('dune_veteran_engine.js')
const RULES = ['VET_MEN', 'VET_MAX', 'VET_WITH', 'VET_STORIES', 'VET_ENDS', 'VET_HURT', 'vetLog', 'vetWatch', 'vetDid', 'vetScar', 'vetBad', 'vetNew', 'vetOf', 'vetEach', 'vetFind', 'vetFit',
  'vetWhere', 'vetBest', 'vetName', 'vetFall', 'vetGo', 'vetTakes', 'vetWalk', 'vetAsks', 'vetPick', 'vetTask', 'vetDone', 'vetMay', 'vetEndNo', 'vetEnd', 'vetGifts', 'vetBody']
const rulesOf = text => { const c = vm.createContext({}); vm.runInContext(text + `;this.R = { ${RULES.join(', ')} }`, c); return c.R }
const same = (a, b, m) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b, m)

// ---------- a man alone ----------
function rules(R) {
  // the second lock: even with a story left on him, a dead man asks nothing
  assert(R.vetAsks({ end: '', story: 'debt', step: 0 }) && !R.vetAsks({ end: 'fallen', story: 'debt', step: 0 }), 'a dead man asks nothing')
  const foe = [{ x: 0, z: 0 }], at = (id, q, x, hp) => ({ id, q, troop: 't', x, z: 0, hp })
  const log = R.vetLog()
  for (let i = 0; i < 5; i++) R.vetWatch(log, [at('a', 1, 20, 1), at('b', 1, 21, 1)], foe, null)
  for (let i = 0; i < 20; i++) R.vetWatch(log, [at('a', 1, 3, i ? 0.3 : 1)], foe, null)
  same(R.vetDid(log.men.a), [{ trait: 'steady', n: 20 }, { trait: 'stubborn', n: 19 }])
  same([R.vetScar(log.men.a), R.vetBad(log.men.a), R.vetScar(log.men.b)], ['blade', true, ''])
  // thirst far from the enemy is no wound; a man who was always alone did not outlive a squad
  const dry = R.vetLog()
  for (let i = 0; i < 40; i++) R.vetWatch(dry, [at('a', 1, 200, 1 - i / 60)], foe, null)
  same([R.vetScar(dry.men.a), R.vetDid(dry.men.a)], ['', []])
  // the same meeting counts once; one after a quiet moment is another
  const one = R.vetLog()
  const go = (n, x) => { for (let i = 0; i < n; i++) R.vetWatch(one, [at('a', 1, x, 1), at('b', 1, x + 4, 1)], foe, null) }
  go(30, 10); assert.strictEqual(one.men.a.first, 1)
  go(5, 90); go(3, 10); assert.strictEqual(one.men.a.first, 2)
  assert.strictEqual(one.men.b.first, 0)
  // the gun
  const gun = R.vetLog()
  R.vetWatch(gun, [at('a', 1, 50, 1)], foe, { x: 50, z: 0 }); R.vetWatch(gun, [at('a', 1, 50, 0.4)], foe, { x: 50, z: 0 })
  assert.strictEqual(R.vetScar(gun.men.a), 'blast')
  // bodies: no two alike, for all the men a server can have
  const ids = new Set()
  for (let id = 1; id <= 500; id++) for (const view of [true, false]) ids.add(R.vetBody({ id, key: 'teyo' }, view).join())
  assert.strictEqual(ids.size, 1000)
}

// ---------- 1,000 battles ----------
// A second, naive count of what each soldier did is kept beside the rules; the named man must be the one it points at
function battles(R) {
  let r = 7
  const rnd = () => { r = (r * 1664525 + 1013904223) >>> 0; return r / 4294967296 }
  let named = 0, fallen = 0, over = 0, ends = {}, d = R.vetNew(), day = 0, full = 0
  const finish = (who, m) => { // every living man must reach an ending
    if (m.walk) m.walk = false
    if (R.vetAsks(m)) { const k = Object.keys(R.VET_STORIES[m.story].picks); assert(R.vetPick(m, k[Math.floor(rnd() * k.length)], { x: 1, z: 1 })) }
    if (R.vetTask(m)) {
      if (m.left) { if (rnd() < 0.3 && m.kin) m.kin = 'dead'; assert(!R.vetDone(m), 'enemies still stand'); m.left = 0 }
      assert(R.vetDone(m), 'the story closes'); assert(!R.vetDone(m), 'once')
    }
    const facts = { house: rnd() < 0.5 ? 'atreides' : '', at: rnd() < 0.5 ? 'c1' : '' }
    assert(R.vetMay(m), 'an ending is open'); assert.strictEqual(R.vetEndNo(d, who, m, 'civilian', facts), '', 'one ending is always possible')
    const open = R.VET_ENDS.filter(k => !R.vetEndNo(d, who, m, k, facts)), k = open[Math.floor(rnd() * open.length)]
    assert(R.vetEnd(d, who, m, k, facts)); ends[k] = (ends[k] || 0) + 1; over++
  }
  for (let b = 1; b <= 1000; b++) {
    day++
    // a full company makes room for a new player: nothing is ever deleted
    const who = 'p' + Math.floor(b / 25) + (b % 2 ? 'a' : 'b'), log = R.vetLog(), book = {}, dead = []
    const mine = [], foes = []
    const go = R.vetOf(d, who).filter(m => !m.end && !m.sq && !m.walk && m.hurt <= day)[0]
    if (go && rnd() < 0.7) assert(R.vetGo(go, day, true))
    const squads = [1, 2].map(id => ({ id, owner: who, men: ['t', 't', 't', 'u'] })), man = {}
    squads.forEach(q => {
      const m = R.vetTakes(d, q, 'front', b)
      if (m) { m.sq = { op: b, q: q.id, at: 'front' }; m.go = false; assert.strictEqual(R.vetWhere(m), 'front'); assert(!m.walk) }
      q.men.forEach((troop, i) => {
        const id = b + '-' + q.id + '-' + i
        if (m && i == 0) man[id] = m
        mine.push({ id, q: q.id, troop, x: q.id * 60, z: i * 2, hp: 1 })
        book[id] = { alone: 0, low: 0, first: 0, bite: false }
      })
    })
    const calm = { 1: 5, 2: 5 }
    for (let t = 0; t < 90; t++) {
      if (rnd() < 0.08 && foes.length < 6) foes.push({ x: rnd() * 180, z: rnd() * 40 })
      if (rnd() < 0.05) foes.shift()
      foes.forEach(f => { f.x += rnd() * 8 - 4; f.z += rnd() * 8 - 4 })
      const live = mine.filter(m => m.hp > 0), gap = m => Math.min(1e9, ...foes.map(f => Math.hypot(f.x - m.x, f.z - m.z)))
      live.forEach(m => { m.x += rnd() * 4 - 2; m.z += rnd() * 4 - 2 })
      live.forEach(m => { if (t && gap(m) <= 24 && rnd() < 0.12) { m.hp = Math.max(0, m.hp - rnd() * 0.5); if (m.hp > 0) book[m.id].bite = true; else dead.push(m.id) } })
      const now = live.filter(m => m.hp > 0)
      now.forEach(m => { if (book[m.id].bite && m.hp <= 0.35 && gap(m) <= 8) book[m.id].low++ })
      ;[1, 2].forEach(q => {
        const men = now.filter(m => m.q == q)
        if (!men.length) return
        const one = men.slice().sort((a, b) => gap(a) - gap(b))[0]
        if (men.length == 1 && gap(one) <= 16) book[one.id].alone++
        if (gap(one) <= 24) { if (calm[q] >= 5) book[one.id].first++; calm[q] = 0 } else calm[q]++
      })
      R.vetWatch(log, now, foes, null)
    }
    // the log says what the second count says, for every soldier
    Object.keys(book).filter(id => log.men[id]).forEach(id => same([log.men[id].alone, log.men[id].low, log.men[id].first], [book[id].alone, book[id].low, book[id].first], 'the deeds of ' + id))
    const alive = mine.filter(m => m.hp > 0).map(m => m.id)
    Object.keys(man).forEach(id => {
      const m = man[id]
      m.sq = null
      if (dead.indexOf(id) >= 0) { R.vetFall(d, m.id); fallen++; assert.strictEqual(m.end, 'fallen') } else if (R.vetBad(log.men[id])) m.hurt = day + R.VET_HURT
    })
    const best = R.vetBest(d, who, log, alive.filter(id => !man[id]))
    if (best) {
      assert(alive.indexOf(best.r.id) >= 0, 'a dead man gets no name')
      const w = book[best.r.id], real = { steady: w.alone >= 20 && w.alone, stubborn: w.low >= 8 && w.low, scout: w.first >= 2 && w.first }
      assert.strictEqual(real[best.trait], best.n, 'the deed is his')
      assert(R.vetName(d, who, who, best, { house: 'atreides', foe: 'harkonnen' }, day)); named++
    } else if (R.vetOf(d, who).length == 3) full++
    const all = R.vetOf(d, who)
    assert(all.length <= R.VET_MAX && new Set(all.map(m => m.key)).size == all.length, 'each name once')
    // a story belongs to one man, and never to a man who died before he told it
    const told = all.filter(m => m.story).map(m => m.story)
    assert.strictEqual(new Set(told).size, told.length)
    all.filter(m => m.end == 'fallen').forEach(m => assert(m.step > 0 || !m.story, 'the story of a dead man is free again'))
    if (all.some(m => !m.end && !m.story)) assert.strictEqual(told.length, Object.keys(R.VET_STORIES).length, 'no free story while a man has none')
    all.filter(m => m.end == 'fallen').forEach(m => { assert(!R.vetAsks(m) && !R.vetTask(m) && !R.vetMay(m) && !R.vetPick(m, 'pay', {}) && !R.vetGo(m, day, true) && R.vetWalk(d, who, m, day) == 'none') })
    all.filter(m => !m.end && !m.sq && rnd() < 0.05).forEach(m => finish(who, m))
  }
  R.vetEach(d, (m, who) => { if (!m.end) finish(who, m) })
  R.vetEach(d, m => assert(m.end, 'nobody without an ending'))
  assert(named > 60 && fallen > 5 && ends.officer && ends.teacher && ends.civilian, `too little happened: ${named} ${fallen} ${JSON.stringify(ends)}`)
  return `1,000 battles: ${named} named, ${fallen} fallen, ${over} endings ${JSON.stringify(ends)}`
}
// twelve men need rows, not other rules
function twelve(R) {
  while (R.VET_MEN.length < 14) R.VET_MEN.push({ key: 'x' + R.VET_MEN.length, trait: ['steady', 'stubborn', 'scout'][R.VET_MEN.length % 3] })
  const d = R.vetNew()
  for (let i = 0; i < 30; i++) R.vetName(d, 'p', 'p', { trait: ['steady', 'stubborn', 'scout'][i % 3], n: 1, r: { troop: 't', min: 1, by: '' } }, { house: 'atreides', foe: '' }, 1)
  assert.strictEqual(R.vetOf(d, 'p').length, 12)
  const w = R.vetOf(d, 'p').map(m => R.vetWalk(d, 'p', m, 1))
  same([w.filter(x => !x).length, w.filter(x => x == 'two').length], [2, 10])
}

// ---------- the game ----------
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_company_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js', 'dune_company.js', 'dune_veteran_engine.js', 'dune_veteran.js']
const NAMES = ['frontForceOpen', 'frontHandIn', 'frontCommandGroup', 'frontCard', 'warGet', 'warPut', 'frontMem', 'frontEnd', 'frontReopen', 'companyGet', 'companyLeft', 'vetGet', 'vetPut', 'vetAct', 'vetTalk', 'vetCard', 'vetWall', 'vetName', 'vetMem', 'vetBody',
  'vetStand', 'vetFight', 'vetSteady', 'vetOrdered', 'followHelp', 'followFront', 'vetSpot', 'frontLevel']
const TROOP = 'dune_creatures:atreides_trooper'
function game(swap) {
  const files = FILES.map(f => f), w = makeWorld(5), extra = { directionKey: (dx, dz) => 'dir.' + ((Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8) }
  const start = (first) => first ? boot(w, files, NAMES, extra) : restart(w, files, NAMES, extra)
  let api = start(true), g = api.g, s = api.s
  const p = player(w, 'p0', 1000, 1000), o = player(w, 'p1', 1006, 1000)
  const link = () => { g = api.g; s = api.s; [p, o].forEach(q => { q.server = s; q.level = Object.assign(Object.create(g.frontLevel(s)), { dimension: q.level.dimension }) }) }
  link()
  const run = n => seconds(w, api, n), clean = m => assert.deepStrictEqual(w.bad, [], m)
  const man = i => g.vetGet(s).by[p.uuid].men[i - 1]
  const edit = fn => { const d = g.vetGet(s); fn(d); g.vetPut(s, d) }
  const named = (who, trait, row) => edit(d => g.vetName(d, who.uuid, who.username, { trait, n: 9, r: { troop: 'atreides_trooper', by: 'blade', min: 1 } }, { house: 'atreides', foe: 'harkonnen' }, g.warGet(s).day))
  // every man has one body at most, and nobody is lost
  const count = m => { const c = {}; w.entities.forEach(e => { if (e.tags.contains('vet_man') || e.tags.contains('vet_view')) e.tags.forEach(t => { if (/^vetm_/.test(t)) c[t] = (c[t] || 0) + 1 }) }); Object.keys(c).forEach(t => assert.strictEqual(c[t], 1, m + ': two bodies of ' + t)); return Object.keys(c).length }
  w.colonies.push({ id: 1, x: 1000, z: 1000, owner: p.uuid, buildings: [['barracks', 3]] }, { id: 2, x: 1010, z: 1004, owner: o.uuid, buildings: [['townhall', 1]] })
  g.vetCard(s, p); assert(p.told.pop() == 'vet.none')
  run(6)
  // walks over the entities in 20 seconds: none of ours before the first named man, one every five seconds with men in town
  const walks = () => { const n = w.walks; run(20); return w.walks - n }
  const b = makeWorld(5), without = boot(b, files.filter(f => !/veteran/.test(f)), ['warGet'], extra)
  player(b, 'p0', 1000, 1000).server = without.s; b.colonies = w.colonies; seconds(b, without, 6)
  const n = b.walks; seconds(b, without, 20)
  const quiet = walks()
  assert.strictEqual(quiet, b.walks - n, 'nothing is searched while nobody has a named man')

  named(p, 'steady'); named(p, 'stubborn'); named(p, 'scout'); named(o, 'steady')
  run(6)
  assert.strictEqual(count('town'), 4, 'four figures in town')
  assert.strictEqual(walks() - quiet, 4, 'one walk every five seconds')
  tagged(w, 'vet_view').forEach(e => assert(e.type == 'minecraft:villager' && Math.hypot(e.x - 1000, e.z - 1000) < 40))
  g.vetCard(s, p); g.vetWall(s, p); [1, 2, 3].forEach(i => g.vetTalk(s, p, i))
  // restarts: same men, no double
  for (let i = 0; i < 4; i++) { api = start(); link(); assert.strictEqual(count('read back'), 0, 'a body read back is refused at once'); run(7); assert.strictEqual(count('restart ' + i), 4) }

  // another player obtains nothing from him
  p.told.length = o.told.length = 0
  g.vetAct(s, o, 2, 'come'); assert.deepStrictEqual([o.told.pop(), man(2).walk], ['vet.no.none', false])
  const view = tagged(w, 'vetm_1')[0]
  api.fire('ItemEvents.entityInteracted', { player: o, server: s, hand: 'MAIN_HAND', target: view, cancel() {} }); run(1)
  assert.deepStrictEqual(o.told, ['vet.no.other'], 'he says whose he is')
  api.fire('ItemEvents.entityInteracted', { player: p, server: s, hand: 'MAIN_HAND', target: view, cancel() {} }); run(1)
  assert(p.told.includes('vet.ask.debt'))

  // ---- outside: two at most, not in town, home again
  ;[1, 2, 3].forEach(i => g.vetAct(s, p, i, 'come'))
  assert.strictEqual(p.told.pop(), 'vet.no.two')
  run(6); assert.strictEqual(tagged(w, 'vet_walk').length, 0, 'the guards of the town would strike at him')
  p.x = 1130; run(6)
  assert.strictEqual(tagged(w, 'vet_walk').length, 2); assert.strictEqual(count('outside'), 4)
  api = start(); link(); run(6); assert.strictEqual(tagged(w, 'vet_walk').length, 2, 'a restart outside'); count('restart outside')
  // stubborn: an enemy near, he does not follow; steady: his player falls, he holds until it is over
  const steady = () => tagged(w, 'vetm_1').filter(e => e.tags.contains('vet_walk'))[0], stubborn = () => tagged(w, 'vetm_2').filter(e => e.tags.contains('vet_walk'))[0]
  s.runCommandSilent(`summon ${TROOP} 1132 64 1000 {DuneSide:"theirs",Tags:["dop_foe"]}`)
  run(2); assert.strictEqual(stubborn().order, 'hold'); assert.strictEqual(steady().order, 'follow')
  p.alive = false; run(20)
  assert.strictEqual(steady().order, 'hold', 'he does not go while the enemy is there'); assert(!stubborn(), 'the other went home')
  tagged(w, 'dop_foe').forEach(e => e.discard()); run(20)
  assert(!steady() && !man(1).walk); p.alive = true; p.x = 1000; run(7); assert.strictEqual(count('home'), 4)

  // ---- a story: town, then the meeting
  g.vetAct(s, p, 1, 'pick', 'pay'); assert.strictEqual(p.told.pop(), 'vet.no.solari')
  g.vetAct(s, p, 2, 'pick', 'fetch'); assert.strictEqual(man(2).left, 2)
  g.vetAct(s, p, 2, 'end', 'civilian'); assert(!man(2).end, 'first his story')
  g.vetAct(s, p, 1, 'pick', 'fight'); g.vetAct(s, p, 2, 'come'); g.vetAct(s, p, 3, 'come')
  const goTo = m => { const k = Math.hypot(m.meet.x - 1000, m.meet.z - 1000); p.x = 1000 + (m.meet.x - 1000) * (k - 40) / k; p.z = 1000 + (m.meet.z - 1000) * (k - 40) / k }
  goTo(man(2)); run(6)
  assert(p.told.includes('vet.say.ambush'), 'the scout saw them'); assert.strictEqual(tagged(w, 'vet_foe').length, 0)
  assert(tagged(w, 'vet_walk').every(e => e.order == 'hold'), 'he holds them back')
  run(9); assert(tagged(w, 'vet_walk').some(e => e.order == 'follow'))
  p.x = man(2).meet.x; p.z = man(2).meet.z; run(4)
  assert.strictEqual(tagged(w, 'vet_foe').length, 2); assert.strictEqual(tagged(w, 'vet_kin').length, 1); assert(p.tags.has('dune_front_fighter'))
  kill(w, api, tagged(w, 'vet_foe')[0]); assert.strictEqual(man(2).left, 1)
  api = start(); link(); run(6)
  assert.strictEqual(tagged(w, 'vet_foe').length, 1, 'the dead enemy stays dead after a restart'); count('restart in a meeting')
  assert.strictEqual(tagged(w, 'vet_kin').length, 1)
  kill(w, api, tagged(w, 'vet_foe')[0]); run(8)
  assert.deepStrictEqual([man(2).step, man(2).result, p.items['dune:muster_atreides']], [2, 'fetch', 1])
  assert(!p.tags.has('dune_front_fighter') && !tagged(w, 'vet_kin').length)
  // his death is real, and nothing asks for him any more
  g.vetAct(s, p, 1, 'come'); assert.strictEqual(p.told.pop(), 'vet.no.two')
  g.vetAct(s, p, 3, 'home'); g.vetAct(s, p, 1, 'come'); goTo(man(1)); run(3); p.x = man(1).meet.x; p.z = man(1).meet.z; run(4)
  assert.strictEqual(tagged(w, 'vet_foe').length, 3)
  kill(w, api, tagged(w, 'vetm_1').filter(e => e.tags.contains('vet_walk'))[0])
  assert.strictEqual(man(1).end, 'fallen'); run(8)
  assert(!tagged(w, 'vetm_1').some(e => e.tags.contains('vet_man') || e.tags.contains('vet_view')))
  g.vetAct(s, p, 1, 'come'); assert.strictEqual(p.told.pop(), 'vet.no.none'); g.vetTalk(s, p, 1); g.vetWall(s, p)
  g.vetAct(s, p, 2, 'home'); p.x = 1000; p.z = 1000; run(8); assert.strictEqual(tagged(w, 'vet_foe').length, 0, 'nobody stays at the meeting')

  // ---- the front
  g.vetAct(s, p, 2, 'go'); assert(man(2).go)
  g.frontForceOpen(s, p, 'atreides', 'imperial_basin')
  run(3)
  const site = JSON.parse(w.data.dune_front_site), f = () => g.warGet(s).front
  p.x = o.x = site.x; p.z = o.z = site.z; run(3)
  const hand = who => { const it = { id: 'dune:muster_atreides', n: 1, getCount() { return this.n }, setCount(n) { this.n = n }, get count() { return this.n }, set count(n) { this.n = n } }; g.frontHandIn(s, who, it); run(1) }
  hand(p); hand(o); run(4)
  const mine = f().squads.find(q => q.owner == p.uuid), other = f().squads.find(q => q.owner == o.uuid), body = () => tagged(w, 'vetm_2').filter(e => e.tags.contains('dfq' + mine.id))
  assert.strictEqual(body().length, 1, 'he took a place'); assert.strictEqual(tagged(w, 'dfq' + mine.id).length, mine.men.length, 'and the squad is not larger')
  assert.strictEqual(tagged(w, 'vetm_4').filter(e => e.tags.contains('dune_front')).length, 0, 'only those who were sent')
  api = start(); link(); run(8); assert.strictEqual(body().length, 1); count('restart at the front')
  assert.strictEqual(tagged(w, 'dfq' + mine.id).length, mine.men.length)
  // orders: stubborn under an enemy; the man of another
  s.runCommandSilent(`summon ${TROOP} ${body()[0].x + 5} 64 ${body()[0].z} {DuneSide:"theirs",Tags:["dune_front_theirs","dune_front","dfo${f().id}"]}`)
  p.told.length = 0; g.frontCommandGroup(s, p, mine.id, 'follow')
  assert.strictEqual(body()[0].order, 'hold'); assert(p.told.includes('vet.say.stubborn')); assert(tagged(w, 'dfq' + mine.id).filter(e => !e.tags.contains('vet_man')).every(e => e.order == 'follow'))
  tagged(w, 'dune_front_theirs').forEach(e => e.discard())
  g.frontCommandGroup(s, p, mine.id, 'follow'); assert.strictEqual(body()[0].order, 'follow')
  w.players = w.players.filter(q => q != p); o.told.length = 0
  g.frontCommandGroup(s, o, mine.id, 'follow')
  assert(o.told.includes('vet.no.other')); assert.strictEqual(body()[0].order, 'hold', 'he obeys only his player')
  w.players = [p]; g.frontCommandGroup(s, p, mine.id, 'follow'); w.players.push(o)
  assert.strictEqual(body()[0].order, 'follow')

  // a battle: figures through the real entry, death applied at the end only, one name for each player
  const st = g.warGet(s)
  g.frontMem.bat = { wave: 1, pending: 0, rest: 99, since: 0, ids: [p.uuid, o.uuid], mark: 0, gun: false, captain: false }
  const foe = { x: site.x, z: site.z }, squad = tagged(w, 'dfq' + mine.id), theirs = tagged(w, 'dfq' + other.id)
  const vet = squad.find(e => e.tags.contains('vet_man')), hero = theirs[0]
  const second = foes => g.vetFight(s, f(), { tag: 'dfq', at: 'front', mine: w.entities.filter(e => e.tags.contains('dune_front_ours')), foes, mark: null, wave: 1 })
  const near = e => ({ x: e.x + 3, y: e.y, z: e.z })
  second([]); for (let i = 0; i < 3; i++) second([near(hero)])
  theirs.slice(1).forEach(e => kill(w, api, e))
  for (let i = 0; i < 25; i++) second([near(hero)])
  kill(w, api, vet)
  assert(!man(2).end, 'the battle can still begin again')
  p.told.length = o.told.length = 0
  g.frontEnd(s, g.warGet(s), 'won')
  assert.strictEqual(man(2).end, 'fallen'); assert(p.told.includes('vet.fell'))
  assert.deepStrictEqual(g.vetGet(s).by[o.uuid].men.map(m => m.trait).length, 1, 'the only steady name is taken: nobody is replaced')
  run(6); count('after the battle')

  // ---- endings: what is said is what happens
  p.x = 1000; p.z = 1000; o.x = 1006; o.z = 1000; run(8)
  const left = g.companyLeft(g.companyGet(s), 'c1', 3, 99)
  assert.strictEqual(man(3).step, 0)
  edit(d => { d.by[p.uuid].men[2].story = ''; d.by[o.uuid].men[0].story = '' }) // men without a story choose at once
  g.vetAct(s, p, 3, 'end', 'teacher'); assert.strictEqual(man(3).end, 'teacher')
  assert.strictEqual(g.companyLeft(g.companyGet(s), 'c1', 3, 99), left + 1); g.vetAct(s, p, 3, 'end', 'civilian'); assert.strictEqual(man(3).end, 'teacher', 'final')
  g.vetAct(s, o, 1, 'end', 'teacher'); assert.strictEqual(o.told.pop(), 'vet.no.barracks')
  g.vetAct(s, o, 1, 'end', 'civilian')
  api = start(); link(); run(8); assert.strictEqual(count('the end'), 2)
  assert(tagged(w, 'vetj_teacher').length == 1 && tagged(w, 'vetj_citizen').length == 1)
  const own = g.warGet(s).own
  g.frontForceOpen(s, p, 'atreides', Object.keys(own).find(l => own[l] == 'harkonnen')); run(12)
  const have = JSON.stringify(f().have); assert(/8/.test(have) && /4/.test(have), 'the civilian sends his gift: ' + have)
  run(12); assert.strictEqual(JSON.stringify(f().have), have, 'once')
  named(p, 'steady'); assert.strictEqual(g.vetGet(s).by[p.uuid].men.length, 3, 'no second man with the name of a dead one')
  clean('commands')
}

// ---------- the defects put back ----------
const fs = require('fs'), real = fs.readFileSync
function mutate(name, file, from, to, test) {
  const text = read(file)
  assert.strictEqual(text.split(from).length, 2, 'the mutation must hit one place: ' + name)
  fs.readFileSync = function (f) { const t = real.apply(fs, arguments); return String(f).replace(/\\/g, '/').endsWith('/' + file) ? String(t).replace(from, () => to) : t }
  let failed = ''
  try { test() } catch (e) { failed = e.message.split('\n')[0] } finally { fs.readFileSync = real }
  assert(failed, 'not seen: ' + name)
  if (process.argv.includes('-v')) console.log('  seen:', name, '|', failed.slice(0, 90))
}
const engine = () => rulesOf(read('dune_veteran_engine.js')), E = 'dune_veteran_engine.js', V = 'dune_veteran.js'
rules(engine()); const told = battles(engine()); twelve(engine()); game()
let seen = 0
const m = (...a) => { mutate(...a); seen++ }
m('the deed goes to the first of the list', E, 'if (near < sq.near || !sq.one)', 'if (!sq.one)', () => battles(engine()))
m('a dead man gets a name', E, '.filter(id => alive.indexOf(id) >= 0)', '', () => battles(engine()))
m('no ending without a House', E, "if (end == 'teacher' && !facts.at)", "if (end != 'officer' && !facts.at)", () => battles(engine()))
m('a dead man keeps his story', E, "if (m.step == 0) m.story = ''", '', () => battles(engine()))
m('a dead man asks', E, 'const vetAsks = m => !m.end && ', 'const vetAsks = m => ', () => rules(engine()))
m('three men outside', E, '.length >= VET_WITH', '.length > VET_WITH', () => twelve(engine()))
m('thirst is a wound', E, 'cut > was.cut && (near <= VET_TOUCH || (mark && vetGap(m, mark) <= 5))', 'cut > was.cut', () => rules(engine()))
m('bodies read back stay', V, "if (tags.contains('dune_vet') || (tags", 'if ((tags', () => game())
m('he obeys anybody', V, 'const other = hit.who != frontId(b.p)', 'const other = false', () => game())
m('the stubborn one follows', V, "if (!other && (hit.m.trait != 'stubborn' ||", "if (!other && (true ||", () => game())
m('the steady one goes home', V, "if (m.trait == 'steady' && foes.length)", 'if (false)', () => game())
m('the scout says nothing', V, 'if (st.foes && scout && !mm.told', 'if (false', () => game())
m('no limit in the town', V, 'if (inside) {', 'if (false) {', () => game())
m('dead before the end of the battle', V, 'if (vetMem.log) vetMem.fell.push(id)\n  else vetBury(s, id)', 'vetBury(s, id)', () => game())
m('the dead enemy comes back', V, 'hit.m.left = Math.max(0, hit.m.left - 1)', '', () => game())
m('an instructor changes nothing', 'dune_company_engine.js', 'd.teach[colony] ? 1 : 0', 'd.teach[colony] ? 0 : 0', () => game())
m('the gift comes every time', E, 'm.end != \'civilian\' || m.gave == f.id ||', "m.end != 'civilian' ||", () => game())
console.log(`${told}; ${seen} defects seen; the game: town, outside, front, endings, 9 restarts`)
