// Everything at the same time on a false server (tools/fake_game.js): node tools/test_together_game.js
// A convoy, an outpost under a raid, a front with soldiers who follow, a great battle. Each system is tried alone in its own test:
// here, none may take the soldiers of another, go over the common limit, or leave something behind.
const assert = require('assert')
const { makeWorld, boot, player, seconds, kill, tagged } = require('./fake_game.js')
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

function start(seed) {
  const w = makeWorld(seed)
  w.data.dune_players = '8'
  const api = boot(w, FILES, NAMES), g = api.g, s = api.s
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
console.log('together: ok')
