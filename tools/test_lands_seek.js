// The soldiers of the lands look for each other and close ranks (dune_lands_seek.js, docs/LIVING_STORY.md 5.8): never more than 20
// seconds without one side able to act, nobody set down under the eyes of a player when it can be helped, and a player who steps
// back keeps his men. On the false server of tools/fake_game.js. Defects are put back at the end.
const assert = require('assert'), fs = require('fs')
const { makeWorld, boot, player, seconds, tagged, read, GROUND } = require('./fake_game')
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_leaders_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js',
  'dune_lands.js', 'dune_lands_engine.js', 'dune_lands_fight.js', 'dune_lands_habbanya.js', 'dune_lands_retake.js', 'dune_lands_calm.js', 'dune_lands_seek.js', 'dune_outpost.js']
const NAMES = ['landsGet', 'landsStart', 'landsPlan', 'landsStorm', 'landsPosts', 'landsRankAt', 'landsInSight', 'landsSpot', 'landsLull', 'landsGap', 'LANDS_SPOTS']
const NATURAL = id => id == 'minecraft:sand' || id == 'minecraft:air' || id == 'minecraft:sandstone'
const EXTRA = { deepNatural: NATURAL, deepRock: () => false, leadName: h => 'lead ' + h, sixBuilt: () => false }
const PURSE = { 'dune:solari': 500, 'dune:muster_atreides': 12, 'minecraft:bread': 100, 'legendarysurvivaloverhaul:purified_water_bottle': 100, 'create:iron_sheet': 100, 'minecraft:gunpowder': 100 }
const heard = (p, k) => p.told.filter(x => x == 'lnd.' + k).length
const off = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const men = t => tagged(t.w, 'dune_field_ours').filter(en => en.tags.contains('dfg_land-atreides-m'))
const foes = t => tagged(t.w, 'dune_field_theirs').filter(en => en.tags.contains('dfg_land-atreides-m'))
// Habbanya stormed, the player at the first post
function storm(s) {
  const w = makeWorld(s), t = { w }
  t.api = boot(w, FILES, NAMES, EXTRA)
  t.p = player(w, 'p0', 1000, 1000); t.p.server = t.api.s; Object.assign(t.p.items, PURSE)
  t.run = (n, every) => seconds(w, t.api, n, every)
  t.to = (x, z) => { t.p.x = x; t.p.z = z; t.p.y = w.ground(Math.floor(x), Math.floor(z)) }
  t.run(2)
  t.api.g.landsStart(t.api.s, t.p, 'habbanya')
  t.op = () => t.api.g.landsGet(t.api.s).ops.atreides
  t.to(t.op().site.x, t.op().site.z); t.run(3)
  t.api.g.landsPlan(t.api.s, t.p, 'fight'); t.run(3)
  t.op().fact = 'x'
  const at = t.at = t.api.g.landsPosts(t.op())[0]
  t.to(at.x + 1, at.z + 1); t.run(2)
  t.api.g.landsStorm(t.api.s, t.p)
  assert.strictEqual(t.op().state, 'fight', t.p.told.slice(-3).join())
  t.run(6)
  assert(foes(t).length && men(t).length, 'nobody fights')
  return t
}
// a soldier the ground holds: he hears the order and does not move
const hold = en => { en.to = null; en.frontOrder = (o, x, y, z) => { en.order = o; en.asked = { x, z } } }
const put = (en, x, z, w) => { en.x = x; en.z = z; en.y = w.ground(Math.floor(x), Math.floor(z)) }
const blow = (t, victim, by) => {
  t.w.tick += 40; victim.server = by.server = t.api.s
  t.api.fire('EntityEvents.beforeHurt', { entity: victim, source: { actual: by, getType: () => 'mob' }, damage: 1, cancel() {} })
}

// ---------- the rules ----------
function testRules() {
  const g = boot(makeWorld(1), FILES, NAMES, EXTRA).g, q = (x, z) => ({ x, y: 64, z })
  const squad = [q(0, 0), q(2, 0)], enemy = [q(4, 0)]
  assert(!g.landsRankAt([q(1, 0)], squad, enemy, false), 'ranks closed around a player who fights')
  const at = g.landsRankAt([q(-16, 0)], squad, enemy, false)
  assert(at && Math.abs(at.x + 12) < 0.1, 'the men are not between him and the enemy: ' + JSON.stringify(at))
  assert(!g.landsRankAt([q(-16, 0), q(3, 0)], squad, enemy, false), 'one still fights: his men leave him')
  assert(!g.landsRankAt([q(-60, 0)], squad, enemy, false), 'heard from the camp')
  assert(!g.landsRankAt([q(-16, 0)], [q(-14, 0)], enemy, false), 'ranks closed before the lines have met')
  // sight: in front, behind, and behind a crest
  const flat = () => 64, crest = x => x == 5 ? 70 : 64, eye = { x: 0, y: 64, z: 0, dx: 1, dz: 0 }
  assert(g.landsInSight(flat, eye, q(10, 0)) && !g.landsInSight(flat, eye, q(-10, 0)) && !g.landsInSight(crest, eye, q(10, 0)))
  const spot = g.landsSpot(flat, q(0, 0), [eye], false)
  assert(spot && !g.landsInSight(flat, eye, spot) && off(spot, q(0, 0)) >= 5, 'set down in sight, or on him')
  const all = [0, 1, 2, 3].map(k => ({ x: 0, y: 64, z: 0, dx: Math.cos(k * Math.PI / 2), dz: Math.sin(k * Math.PI / 2) }))
  assert(!g.landsSpot(flat, q(0, 0), all, false) && g.landsSpot(flat, q(0, 0), all, true), 'no place at all when every side is watched')
  assert(!g.landsSpot((x, z) => 64 + Math.floor(Math.hypot(x, z)), q(0, 0), [], true), 'set down on top of a cliff')
}
// ---------- the last enemy is held by the ground, out of reach of everyone ----------
function stuck(s, look) {
  const t = storm(s), all = foes(t), last = all[0]
  t.op().foes = 1
  all.slice(1).forEach(en => en.discard()) // only one is left
  men(t).forEach(en => { put(en, t.at.x - 2, t.at.z, t.w); hold(en) })
  t.to(t.at.x + 1, t.at.z + 1)
  put(last, t.at.x + 26, t.at.z, t.w); hold(last)
  t.p.look = look
  blow(t, last, t.p)
  t.w.moved = 0
  t.last = last
  return t
}
function testStuck() {
  const t = stuck(801, [-1, 0, 0])
  let n = 0
  t.run(30, () => { n++; return !t.w.moved })
  assert(t.w.moved, 'the fight waits for the last enemy')
  assert(n <= 20, n + ' seconds without a move')
  assert(off(t.last, t.p) <= 13 && off(t.last, t.p) >= 5, 'set down ' + off(t.last, t.p) + ' blocks away')
  const eye = { x: t.p.x, y: t.p.y, z: t.p.z, dx: -1, dz: 0 }
  assert(!t.api.g.landsInSight(t.w.ground, eye, t.last), 'he appears under the eyes of the player')
  // the player looks at him: at 20 seconds at the latest, all the same
  const u = stuck(802, [1, 0, 0])
  n = 0
  u.run(30, () => { n++; return !u.w.moved })
  assert(n > 14 && n <= 20, 'watched: ' + n + ' seconds')
}
// both sides are sent to the nearest opponent, before anybody is moved
function testLook() {
  const t = stuck(803, [1, 0, 0])
  t.run(9)
  assert(!t.w.moved)
  assert(t.last.asked && off(t.last.asked, t.p) < 4, 'the enemy waits where he was sent first')
  assert(men(t).every(en => en.asked && off(en.asked, t.last) < 1), 'our men wait at the post')
}
// he comes, slowly: nobody moves him; and blows put the count back
function testComing() {
  const t = stuck(804, [-1, 0, 0])
  t.run(17, () => { put(t.last, t.last.x - 1, t.last.z, t.w); return true })
  assert.strictEqual(t.w.moved, 0, 'an enemy on his way is moved')
  const u = stuck(805, [-1, 0, 0])
  let i = 0
  u.run(40, () => { if (++i % 8 == 0) blow(u, u.last, u.p); return true })
  assert.strictEqual(u.w.moved, 0, 'moved in the middle of a fight')
}
// ---------- the player steps back ----------
function testRanks() {
  const t = storm(806), foe = foes(t)[0]
  const fighting = () => { foes(t).forEach((en, i) => { put(en, t.at.x + 3, t.at.z + i, t.w); hold(en) }); men(t).forEach((en, i) => put(en, t.at.x, t.at.z + i, t.w)) }
  fighting()
  t.to(t.at.x + 1, t.at.z); blow(t, foe, t.p); t.run(4)
  assert.strictEqual(heard(t.p, 'fight.ranks'), 0, 'ranks closed while he fights')
  t.to(t.at.x - 18, t.at.z); t.run(5)
  assert.strictEqual(heard(t.p, 'fight.ranks'), 1, 'nothing said')
  t.run(6)
  assert(men(t).length && men(t).every(en => off(en, t.p) <= 9), 'his men are left alone in front of the enemy')
  assert(men(t).every(en => off(en, foe) < off(t.p, foe)), 'his men stand behind him')
  // he goes back in: they go back with him
  t.to(t.at.x + 1, t.at.z); t.run(8)
  assert(men(t).every(en => en.to && off(en.to, t.at) < 6 || off(en.to, foe) < 6), 'they stay behind')
  t.to(t.at.x - 18, t.at.z); t.run(6)
  assert.strictEqual(heard(t.p, 'fight.ranks'), 1, 'told again each time')
}

const SEEK = 'dune_lands_seek.js'
const DEFECTS = [
  ['the lull is never counted', testStuck, SEEK, '  m.n++\n', ''],
  ['nobody is ever moved', testStuck, SEEK, 'moved < 3 && late >= LANDS_BRING', 'false'],
  ['moved under the eyes of the player', testRules, SEEK, 'if (seen == 0) return at', 'return at'],
  ['a watched enemy waits for ever', testStuck, SEEK, 'LANDS_LATEST = 18', 'LANDS_LATEST = 90'],
  ['our men do not look for them', testLook, SEEK, 'if (t.gap > LANDS_CLOSE) landsSend(q.en, t.who)', ''],
  ['the enemies do not look for us', testLook, SEEK, '    landsSend(f.q.en, to)\n', ''],
  ['those who come are moved too', testComing, SEEK, 'let stuck = was !== undefined && was - f.t.gap < 3', 'let stuck = true'],
  ['a blow does not count', testComing, 'dune_lands_fight.js', 'landsStruck(house, by, v)', ''],
  ['the men do not come back', testRanks, SEEK, 'men.forEach(q => landsSend(q.en, { x: at.x, y: y, z: at.z }))', ''],
  ['they never go in again', testRanks, SEEK, 'm.ranks = null; delete landsMem.post[op.house]', ''],
  ['said each time', testRanks, SEEK, 'm.said = true', ''],
  ['behind the player', testRules, SEEK, 'landsNearest(lead.who, foes).who, LANDS_RANK)', 'landsNearest(lead.who, foes).who, -LANDS_RANK)'],
  ['one player back is enough', testRules, SEEK, 'players.every(', 'players.some('],
  ['on top of a cliff', testRules, SEEK, 'Math.abs(y - to.y) > 3 || ', '']
]
;[testRules, testStuck, testLook, testComing, testRanks].forEach(f => f())
const real = fs.readFileSync
let missed = 0
DEFECTS.forEach(([name, test, file, from, to]) => {
  const text = read(file).replace(/\r/g, '')
  assert(text.indexOf(from) >= 0, `defect "${name}": the line has changed in ${file}`)
  fs.readFileSync = (path, ...a) => String(path).replace(/\\/g, '/').endsWith('/' + file) ? text.split(from).join(to) : real(path, ...a)
  let caught = ''
  try { test() } catch (x) { if (x.name == 'SyntaxError') throw x; caught = String(x.message).split('\n')[0] || 'failed' } finally { fs.readFileSync = real }
  if (!caught) missed++
  if (process.argv[2] == '-v' || !caught) console.log(`  defect "${name}": ${caught || 'NOT SEEN'}`)
})
assert.strictEqual(missed, 0, missed + ' defects not seen')
console.log(`lands seek ok, ${DEFECTS.length} defects put back and all seen`)
