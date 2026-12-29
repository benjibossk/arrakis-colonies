// Everything at the same time on a false server (tools/fake_game.js): node tools/test_together_game.js
// A convoy, an outpost under a raid, a front with soldiers who follow, a great battle, a mission. Each system is tried alone in its own test:
// here, none may take the soldiers of another, go over the common limit, or leave something behind.
const assert = require('assert')
const fs = require('fs'), path = require('path'), vm = require('vm')
const { makeWorld, boot, player, seconds, kill, tagged, read } = require('./fake_game.js')
const FILES = ['dune_leaders_engine.js', 'dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js',
  'dune_battle_engine.js', 'dune_battle.js', 'dune_convoy.js', 'dune_outpost.js']
const NAMES = ['frontColonies', 'frontForceOpen', 'frontTest', 'frontCommandGroup', 'frontSite', 'frontMem', 'frontFree', 'frontEnd', 'warGet', 'warPut',
  'battlePlace', 'battleSite', 'battleTest', 'battleAttack', 'battleJoin', 'battleMem', 'battlePoints',
  'convoyFill', 'convoyHire', 'convoyLeave', 'convoyGet', 'convoyCarts', 'convoyTest', 'outpostPlace', 'outpostGet', 'outpostGiveFood', 'outpostHire', 'outpostTest', 'fieldMem']
const ORDER = 'dune:muster_atreides'
const GOODS = { 'minecraft:bread': 300, 'legendarysurvivaloverhaul:purified_water_bottle': 200, 'create:iron_sheet': 200, [ORDER]: 6 }
const all = w => w.entities.filter(e => ['dune_field', 'dune_front', 'dune_battle', 'dop'].some(t => e.tags.contains(t))).length

// a colony that cannot be read hides itself, not the others
{
  const w = makeWorld(5)
  w.colonies = [{ x: 900, z: 0, owner: 'id-a', id: 1 }, null, { x: 0, z: 900, owner: 'id-b', id: 2 }]
  const api = boot(w, FILES, NAMES)
  assert.strictEqual(api.g.frontColonies(api.s).map(c => c.owner).join(), 'id-a,id-b')
  assert(w.bad.length == 1 && /a colony was not read/.test(w.bad[0]), w.bad.join())
}

// a payment that fails halfway (error, server stopped): what is already owed is never paid a second time
{
  const w = makeWorld(6)
  w.data.dune_players = '2'
  const api = boot(w, FILES, NAMES), g = api.g, s = api.s
  const p = player(w, 'p0', 4000, 4000)
  p.server = s; p.level = s.getLevel()
  seconds(w, api, 2)
  const own = g.warGet(s).own
  g.frontForceOpen(s, p, 'atreides', Object.keys(own).filter(l => own[l] == 'harkonnen')[0])
  const st = g.warGet(s)
  w.data.dune_front_gave = JSON.stringify({ op: st.front.id, by: { [String(p.uuid)]: 1000000, gone: 1000000 } })
  const run = s.runCommandSilent
  s.runCommandSilent = c => { if (/^give /.test(String(c))) throw new Error('cut'); return run(c) }
  assert.throws(() => g.frontEnd(s, st, 'lost'), /cut/)
  assert.strictEqual(w.data.dune_front_gave, '{}', 'the goods given can be paid again')
  assert.strictEqual(g.warGet(s).front.paid, true, 'the operation can be paid again')
  assert(JSON.parse(w.data.dune_front_pay).gone > 0, 'the absent player is forgotten')
}

function start(seed, files, names, extra, limit) {
  const w = makeWorld(seed)
  w.data.dune_players = '8'
  if (limit) w.data.dune_front_soldiers = limit
  const api = boot(w, files || FILES, names || NAMES, extra && extra(w)), g = api.g, s = api.s
  // p0: the convoy, p1: the outpost, p2: the front, p3 to p5: the battle
  for (let i = 0; i < 6; i++) { const p = player(w, 'p' + i, 4000 + i, 4000); p.server = s; p.level = s.getLevel(); Object.assign(p.items, GOODS) }
  seconds(w, api, 2)
  const P = w.players
  g.outpostPlace(s, P[1])
  assert(g.outpostGet(s).posts[0], P[1].told.join())
  g.outpostGiveFood(s, P[1])
  g.outpostHire(s, P[1])
  const own = g.warGet(s).own
  g.frontForceOpen(s, P[0], 'atreides', Object.keys(own).filter(l => own[l] == 'harkonnen')[0])
  const site = g.frontSite(s)
  const field = g.battlePlace(s)
  assert(site && field)
  // every place of one system is away from those of the others
  const post = g.outpostGet(s).posts[0]
  g.battlePoints(field).forEach(q => {
    assert(Math.hypot(q.x - site.x, q.z - site.z) > 200, 'the battle stands on the front')
    assert(Math.hypot(q.x - post.x, q.z - post.z) > 200, 'the battle stands on the outpost')
  })
  const place = (p, x, z) => { p.x = x; p.z = z }
  place(P[0], site.x - site.dx * 220, site.z - site.dz * 220)
  place(P[2], site.x, site.z)
  ;[3, 4, 5].forEach(i => place(P[i], field.x + i, field.z))
  seconds(w, api, 6)
  return { w, api, g, s, P, site, field, post }
}

for (const seed of [11, 12, 13, 14]) {
  const { w, api, g, s, P, site } = start(seed)
  const over = () => assert(all(w) <= 120, all(w) + ' soldiers')
  // soldiers of the front follow p2
  g.frontTest(s, P[2], 'squads', 2)
  const squad = g.warGet(s).front.squads[0].id
  g.frontCommandGroup(s, P[2], squad, 'follow')
  const men = tagged(w, 'dfq' + squad)
  assert(men.length == 3 && men.every(e => e.order == 'follow'), 'the squad follows')
  // the convoy leaves with its escort
  g.convoyFill(s, P[0], 'front')
  g.convoyHire(s, P[0]); g.convoyHire(s, P[0])
  seconds(w, api, 12)
  assert.strictEqual(tagged(w, 'dune_field_cart').length, 1)
  g.convoyLeave(s, P[0])
  // the battle
  g.battleTest(s, P[3], 'open')
  g.battleTest(s, P[3], 'fill')
  g.battleAttack(s, P[3])
  g.battleJoin(s, P[4]); g.battleJoin(s, P[5])
  assert(g.battleMem.muster, P[3].told.join())
  seconds(w, api, 32, over)
  assert(g.battleMem.run && tagged(w, 'dune_battle').length > 10, 'the battle started')
  // the raid, in the middle of the battle
  const garrison = tagged(w, 'dune_field_ours').filter(e => Math.hypot(e.x - P[1].x, e.z - P[1].z) < 60)
  assert(garrison.length >= 3, 'a garrison of ' + garrison.length)
  g.outpostTest(s, P[1], 'raid')
  const seen = { all: 0, raid: false, ambush: false, both: false }
  const near = (p, tag) => tagged(w, tag).some(e => Math.hypot(e.x - p.x, e.z - p.z) < 90)
  const step = i => {
    over()
    seen.all = Math.max(seen.all, all(w))
    const cart = g.convoyCarts()[0]
    if (cart) { P[0].x = cart.x + 2; P[0].z = cart.z }
    if (near(P[1], 'dune_field_theirs')) { seen.raid = true; if (g.battleMem.run) seen.both = true; assert(P[1].tags.has('dune_front_fighter'), 'the raiders aim at the player') }
    if (near(P[0], 'dune_field_theirs')) { seen.ambush = true; assert(P[0].tags.has('dune_front_fighter'), 'the ambush aims at the player') }
    // the battle ends while the raid goes on: its cleaning may not take the raid nor the player's mark
    if (i == 40) {
      const n = tagged(w, 'dune_field').length
      g.battleTest(s, P[3], 'cancel')
      assert(!g.battleMem.run && !tagged(w, 'dune_battle').length, 'the battle is swept')
      assert.strictEqual(tagged(w, 'dune_field').length, n)
      seconds(w, api, 1)
    }
    const foes = tagged(w, 'dune_field_theirs')
    if (i > 40) foes.slice(0, 3).forEach(en => kill(w, api, en))
    return i < 80 || !!g.convoyGet(s, 'atreides') || !!g.outpostGet(s).raid
  }
  seconds(w, api, 1200, step)
  assert(seen.raid && seen.both, 'the raid came during the battle')
  assert(!g.convoyGet(s, 'atreides') && w.said.indexOf('convoy.arrived') >= 0, 'the convoy arrived')
  assert(g.outpostGet(s).posts.length == 1 && !g.outpostGet(s).raid, 'the outpost holds')
  assert(men.every(e => e.alive && e.order == 'follow'), 'the squad still follows')
  assert(garrison.filter(e => e.alive).every(e => e.order != 'follow'), 'the garrison follows nobody')
  assert.strictEqual(g.warGet(s).front.squads.reduce((a, q) => a + q.men.length, 0), 12, 'the escort joined the two squads of the front')

  // One of them is blocked, out of sight. He is brought back, but not while a raider of another activity is near
  const lost = men[0]
  P.forEach(p => { p.look = [1, 0, 0]; p.hasLineOfSight = () => false })
  P[0].x = P[2].x + 40 // nobody looks at the place where he comes back
  P[0].z = P[2].z
  const hold = () => { lost.x = P[2].x - 26; lost.z = P[2].z; lost.to = null }
  hold()
  api.command(`execute in dune:arrakis run summon dune_creatures:sardaukar ${lost.x - 6} 64 ${lost.z} {Tags:["dune_field_theirs"],DuneSide:"theirs"}`)
  const foe = w.entities[w.entities.length - 1]
  assert(foe.tags.contains('dune_field_theirs'))
  let moved = w.moved
  for (let i = 0; i < 15; i++) { hold(); seconds(w, api, 1) }
  assert.strictEqual(w.moved, moved, 'brought back under the eyes of an enemy')
  foe.discard()
  for (let i = 0; i < 15 && w.moved == moved; i++) { hold(); seconds(w, api, 1) }
  assert.strictEqual(w.moved, moved + 1, 'the blocked soldier is brought back')

  // the front closes: nothing of it stays, the outpost keeps its men
  const n = tagged(w, 'dune_field').length
  const st = g.warGet(s)
  g.frontEnd(s, st, 'off')
  seconds(w, api, 5)
  assert(!tagged(w, 'dune_front').length && !tagged(w, 'dune_battle').length)
  assert(n >= 1 && tagged(w, 'dune_field').length >= n, 'the garrison stays')
  assert.deepStrictEqual(w.bad, [])
  console.log(`seed ${seed}: ${seen.all} soldiers at most${seen.ambush ? ', ambush met' : ''}`)
}

// ---------- a mission in the middle of all that ----------
const STORIES = fs.readdirSync(path.join(__dirname, '../server/kubejs/server_scripts')).filter(f => /^dune_story_.*\.js$/.test(f))
const OPS_FILES = FILES.concat(['dune_eras_engine.js', 'dune_ops_engine.js'], STORIES, ['dune_ops.js', 'dune_ops_acts.js'])
const OPS_NAMES = NAMES.concat(['OPS', 'opsStart', 'opsLoad', 'opsSave', 'opsStopCmd', 'opsLose', 'opsRoom'])
const voyages = read('dune_voyages.js').replace(/\r/g, ''), from = voyages.indexOf('const DV_PLANETS = {')
const planets = vm.runInNewContext(voyages.slice(from, voyages.indexOf('\n}', from) + 2) + ';DV_PLANETS')
// the clock of the missions is the one of the false server
const world = w => ({ DV_PLANETS: planets, Date: { now: () => w.tick * 50 }, eraDeed() {}, eraShows: () => true, dvTravelOpen: () => true })
const at = (id, way, kind) => [id, way, kind]
for (const [seed, limit, [id, way, kind]] of [[21, 120, at('c2_south', 'shelter', 'hold')], [22, 60, at('c2_south', 'shelter', 'hold')], [23, 60, at('c2_south', 'march', 'escort')], [24, 120, at('c4_altar', '', 'hold')]]) {
  const { w, api, g, s, P, site } = start(seed, OPS_FILES, OPS_NAMES, world, limit)
  const most = { all: 0, foes: 0 }
  const count = () => { most.all = Math.max(most.all, all(w)); most.foes = Math.max(most.foes, tagged(w, 'dop_foe').length) }
  g.frontTest(s, P[2], 'squads', 2)
  const squad = g.warGet(s).front.squads[0].id
  g.frontCommandGroup(s, P[2], squad, 'follow')
  const men = tagged(w, 'dfq' + squad)
  g.battleTest(s, P[3], 'open')
  g.battleTest(s, P[3], 'fill')
  g.battleAttack(s, P[3])
  g.battleJoin(s, P[4]); g.battleJoin(s, P[5])
  seconds(w, api, 32, count)
  assert(g.battleMem.run, 'the battle started')
  g.outpostTest(s, P[1], 'raid')
  // the mission stands where p2 is with the squad of the front
  const op = g.OPS[id] ? id : Object.keys(g.OPS).filter(k => k.indexOf('c4') == 0 && Object.keys(g.OPS[k].ways).some(x => g.OPS[k].ways[x].some(q => q.kind == kind)))[0]
  const road = g.OPS[op].ways[way] ? way : Object.keys(g.OPS[op].ways).filter(x => g.OPS[op].ways[x].some(q => q.kind == kind))[0]
  const run = g.opsStart(op, road, 8, 'standard', 1), steps = g.OPS[op].ways[road]
  run.step = steps.findIndex(q => q.kind == kind)
  const step = steps[run.step], here = { dim: 'dune:arrakis', x: P[2].x, z: P[2].z }
  steps.forEach(q => { [q.place, q.from].filter(Boolean).forEach(name => { run.places[name] = here }) })
  if (kind == 'escort') run.places[step.place] = { dim: 'dune:arrakis', x: here.x, z: here.z - 200 }
  const data = g.opsLoad(s)
  data.run = run
  data.dims = ['dune:arrakis']
  g.opsSave(s, data)
  // a soldier of the front, blocked while the enemies of the mission are around: he stays where he is
  P.forEach(p => { p.look = [1, 0, 0]; p.hasLineOfSight = () => false })
  const lost = men[0], hold = () => { lost.x = P[2].x - 26; lost.z = P[2].z; lost.to = null }
  let moved = 0, under = 0, seek = 0
  const field = tagged(w, 'dune_field').length
  for (let i = 0; i < 60; i++) {
    const before = w.moved
    hold()
    const near = tagged(w, 'dop_foe').some(e => Math.hypot(e.x - P[2].x, e.z - P[2].z) < 12)
    seconds(w, api, 1, count)
    if (near && lost.x != P[2].x - 26 && w.moved != before) under++
    if (tagged(w, 'dop_foe').some(e => e.target === P[2])) seek++
    if (kind == 'escort') P[2].z = Math.max(here.z - 200, P[2].z - 2)
  }
  assert.strictEqual(under, 0, 'brought back under the eyes of an enemy of the mission')
  const foes = tagged(w, 'dop_foe')
  assert(foes.length >= 3 && seek > 0, foes.length + ' enemies of the mission, ' + seek)
  // four at least for each arrival, even in a full world
  assert(most.all <= limit + 12, most.all + ' soldiers for a limit of ' + limit)
  if (kind == 'escort') assert.strictEqual(most.foes, 4, 'the ambush does not look at the limit')
  assert.strictEqual(g.opsRoom(s, 'dune:arrakis', 500), Math.max(4, limit - all(w)))
  // the enemies of the mission are killed: the clock goes on, the squad of the front is still under orders
  const held = () => (g.opsLoad(s).run || {}).held
  if (kind == 'hold') {
    foes.forEach(en => kill(w, api, en))
    const was = held()
    seconds(w, api, 5, count)
    assert(held() > was, 'the raid elsewhere stops the clock of the mission')
  }
  assert(men.every(e => e.alive && e.order == 'follow'), 'the squad still follows')
  // the battle is swept, then the mission is given up: each only takes its own
  const mine = tagged(w, 'dop').length
  g.battleTest(s, P[3], 'cancel')
  assert.strictEqual(tagged(w, 'dop').length, mine, 'the battle took soldiers of the mission')
  const rest = () => ['dune_field', 'dune_front'].map(t => tagged(w, t).map(e => e.uuid).sort().join())
  const others = rest()
  const last = g.opsLoad(s)
  g.opsLose(s, last, false)
  assert.strictEqual(tagged(w, 'dop').length, 0, 'the mission leaves soldiers')
  assert.deepStrictEqual(rest(), others, 'the mission took soldiers of the others')
  assert(field > 0 && men.every(e => e.alive))
  assert.deepStrictEqual(w.bad, [])
  console.log(`mission ${op}/${road} ${kind}, limit ${limit}: ${most.all} soldiers at most, ${most.foes} of them its enemies`)
}
console.log('together: ok')
