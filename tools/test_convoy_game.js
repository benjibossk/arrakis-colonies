// Plays convoys of dune_convoy.js on a false server (tools/fake_game.js): node tools/test_convoy_game.js
// What must hold: goods and orders are never copied nor lost, nothing stays in the world, almost no cost when idle.
const assert = require('assert')
const { makeWorld, boot, player, seconds, kill, tagged, restart } = require('./fake_game.js')
const FILES = ['dune_convoy_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost_engine.js', 'dune_outpost.js']
const NAMES = ['convoyMem', 'convoyCarts', 'convoyList', 'convoyGet', 'convoyFill', 'convoyHire', 'convoyLeave', 'convoyCancel', 'convoyCard', 'convoyTest', 'frontForceOpen', 'frontTest', 'frontCommandGroup', 'frontCard', 'frontSite',
  'frontEnd', 'warGet', 'warPut', 'fieldMem', 'FRONT_SQUADS', 'FRONT_FOES', 'FRONT_CHIEFS', 'FRONT_NEEDS']
const BREAD = 'minecraft:bread', SHEET = 'create:iron_sheet', ORDER = 'dune:muster_atreides'
const field = w => tagged(w, 'dune_field').length

function start(n, seed, road) {
  const w = makeWorld(seed)
  w.data.dune_players = String(n)
  const api = boot(w, FILES, NAMES)
  for (let i = 0; i < n; i++) { const p = player(w, 'p' + i, i, 0); p.server = api.s }
  const st = api.g.warGet(api.s)
  const land = Object.keys(st.own).filter(l => st.own[l] == 'harkonnen')[0]
  api.g.frontForceOpen(api.s, w.players[0], 'atreides', land)
  const site = api.g.frontSite(api.s)
  w.players.forEach((p, i) => { p.x = site.x + (road || 200) + i; p.z = site.z })
  seconds(w, api, 2)
  return { w, api, site }
}
const load = (w, api, extra) => {
  const p = w.players[0]
  Object.assign(p.items, { [BREAD]: 100, [SHEET]: 100, [ORDER]: 2 }, extra)
  api.g.convoyFill(api.s, p, 'front')
}
const follow = (w, api) => { const c = api.g.convoyCarts()[0]; if (c) w.players.forEach((p, i) => { p.x = c.x + 2 + i; p.z = c.z }) }

// the types that are refused when their ground comes back cover every soldier
{
  const w = makeWorld(), api = boot(w, FILES, NAMES), types = new Set((api.on['EntityEvents.spawned'] || []).map(a => a[0].split(':')[1]))
  const all = [].concat(...Object.values(api.g.FRONT_SQUADS), ...Object.values(api.g.FRONT_FOES))
  all.forEach(t => assert(types.has(t), t))
}
// idle: no walk through the entities at all
{
  const { w, api } = start(2, 3)
  api.g.frontEnd(api.s, api.g.warGet(api.s), 'off')
  api.g.convoyCard(api.s, w.players[0])
  seconds(w, api, 5)
  const k = w.walks
  seconds(w, api, 100)
  assert(w.walks - k <= 21, // the front looks once in five seconds by itself
     `${w.walks - k} walks in 100 idle seconds`)
}
// a whole convoy with its escort, 1 to 8 players
for (const n of [1, 2, 4, 8]) {
  const { w, api } = start(n, 10 + n), p = w.players[0], f = () => api.g.warGet(api.s).front
  const need = f().need.bread
  load(w, api)
  assert.strictEqual(p.items[BREAD], 100 - Math.min(100, need))
  const sent = 100 - p.items[BREAD]
  api.g.convoyHire(api.s, p); api.g.convoyHire(api.s, p); api.g.convoyHire(api.s, p)
  assert.strictEqual(p.items[ORDER], 0)
  seconds(w, api, 12)
  assert.strictEqual(tagged(w, 'dune_field_ours').length, 6)
  assert.strictEqual(tagged(w, 'dune_field_cart').length, 1)
  api.g.convoyLeave(api.s, p)
  let most = 0, fights = 0, c0 = w.commands, k0 = w.walks
  seconds(w, api, 900, () => {
    assert(w.commands - c0 <= 45 && w.walks - k0 <= 10, `${w.commands - c0} commands, ${w.walks - k0} walks in a second`)
    c0 = w.commands; k0 = w.walks
    follow(w, api)
    const foes = tagged(w, 'dune_field_theirs')
    most = Math.max(most, foes.length)
    if (foes.length) { fights++; kill(w, api, foes[0]); assert(p.tags.has('dune_front_fighter')) }
    assert(field(w) <= 32)
    return !!api.g.convoyGet(api.s, 'atreides')
  })
  assert(!api.g.convoyGet(api.s, 'atreides') && most > 0 && fights > 1, 'an ambush was fought')
  assert(w.said.indexOf('convoy.arrived') >= 0)
  assert.strictEqual(f().have.bread, sent)
  assert.strictEqual(f().squads.reduce((a, q) => a + q.men.length, 0), 6, 'the escort joins the operation')
  const gave = JSON.parse(w.data.dune_front_gave)
  assert.strictEqual(gave.by['id-p0'], (sent + 2 * f().have.sheet) * 1.5)
  seconds(w, api, 3)
  assert.strictEqual(field(w), 0, 'nothing stays')
  assert(!p.tags.has('dune_front_fighter'))
  assert.deepStrictEqual(w.bad, [])
}
// the escort of the front: the order needs a cart, and follows it
{
  const { w, api, site } = start(1, 40, 130), p = w.players[0]
  p.x = site.x + 20
  seconds(w, api, 6)
  api.g.frontTest(api.s, p, 'squads', 1)
  const q = api.g.warGet(api.s).front.squads[0]
  api.g.frontCommandGroup(api.s, p, q.id, 'escort')
  assert(p.told.indexOf('convoy.no_cart') >= 0)
  p.x = site.x + 130
  load(w, api)
  seconds(w, api, 3)
  tagged(w, 'dune_front_ours').forEach(e => { e.x = p.x - 20 })
  api.g.frontCommandGroup(api.s, p, q.id, 'escort')
  const men = tagged(w, 'dune_front_ours')
  assert(men.length == 3 && men.every(e => e.order == 'escort' && e.leader == api.g.convoyCarts()[0].uuid))
  api.g.frontCard(api.s, p)
  assert.deepStrictEqual(w.bad, [])
}
// nobody defends: the cart is plundered, half comes back, once
{
  const { w, api } = start(2, 21), p = w.players[0]
  load(w, api)
  const sent = 100 - p.items[BREAD]
  seconds(w, api, 2)
  api.g.convoyLeave(api.s, p)
  api.g.convoyTest(api.s, p, 'ambush')
  seconds(w, api, 230, () => { const c = api.g.convoyCarts()[0]; if (c) w.players.forEach(q => { q.x = c.x + 25; q.z = c.z }); return !!api.g.convoyGet(api.s, 'atreides') })
  assert(p.told.indexOf('convoy.lost') >= 0)
  assert.strictEqual(p.items[BREAD], 100 - sent + Math.floor(sent / 2))
  seconds(w, api, 3)
  assert.strictEqual(field(w), 0)
  assert.deepStrictEqual(w.bad, [])
}
// a restart in the ambush, then everybody leaves, then a dead player: the figures hold
{
  let { w, api } = start(1, 31), p = w.players[0]
  load(w, api)
  api.g.convoyHire(api.s, p)
  seconds(w, api, 6)
  api.g.convoyLeave(api.s, p)
  api.g.convoyTest(api.s, p, 'ambush')
  seconds(w, api, 5, () => follow(w, api))
  assert(tagged(w, 'dune_field_theirs').length > 0)
  const before = api.g.convoyGet(api.s, 'atreides').raiders
  api = restart(w, FILES, NAMES)
  assert.strictEqual(field(w), 0, 'soldiers of before the restart')
  seconds(w, api, 6, () => follow(w, api))
  assert.strictEqual(tagged(w, 'dune_field_ours').length, 3)
  assert.strictEqual(tagged(w, 'dune_field_cart').length, 1)
  assert.strictEqual(tagged(w, 'dune_field_theirs').length, before)
  // the player walks away: the fight waits
  const cover = api.g.convoyGet(api.s, 'atreides').cover, x = p.x
  p.x += 120
  seconds(w, api, 20)
  assert.strictEqual(field(w), 0)
  assert(api.g.convoyGet(api.s, 'atreides').cover >= cover - 8)
  p.x = x
  seconds(w, api, 5)
  assert(tagged(w, 'dune_field_ours').length == 3 && tagged(w, 'dune_field_theirs').length == before)
  // disconnected
  w.players = []
  w.loaded = () => true
  seconds(w, api, 3)
  assert.strictEqual(field(w), 0, 'left without players')
  w.players = [p]
  // lost while its owner is dead: the goods wait
  p.alive = false
  const had = p.items[BREAD], sent = api.g.convoyGet(api.s, 'atreides').load['id-p0'].bread
  api.g.convoyTest(api.s, p, 'lose')
  seconds(w, api, 12)
  assert.strictEqual(p.items[BREAD], had)
  p.alive = true
  seconds(w, api, 12)
  assert.strictEqual(p.items[BREAD], had + Math.floor(sent / 2))
  seconds(w, api, 12)
  assert.strictEqual(p.items[BREAD], had + Math.floor(sent / 2), 'only once')
  assert.deepStrictEqual(w.bad, [])
}
// unloaded by its owner, forgotten for two war days, or the operation is over: all comes back
for (const how of ['cancel', 'never sent', 'forgotten', 'over', 'another operation']) {
  const { w, api } = start(1, 51), p = w.players[0]
  load(w, api)
  api.g.convoyHire(api.s, p)
  seconds(w, api, 3)
  if (how == 'cancel') api.g.convoyCancel(api.s, p)
  if (how == 'never sent') seconds(w, api, 600)
  if (how == 'forgotten') {
    api.g.convoyLeave(api.s, p)
    p.x += 500
    const st = api.g.warGet(api.s)
    st.day += 2
    api.g.warPut(api.s, st)
    seconds(w, api, 70)
  }
  if (how == 'over') {
    api.g.convoyLeave(api.s, p)
    api.g.convoyTest(api.s, p, 'near')
    const site = api.g.frontSite(api.s)
    p.x = site.x + 10; p.z = site.z
    api.g.frontEnd(api.s, api.g.warGet(api.s), 'off')
    seconds(w, api, 20, () => follow(w, api))
  }
  if (how == 'another operation') {
    // the depot of the next operation did not order these goods
    api.g.convoyLeave(api.s, p)
    api.g.convoyTest(api.s, p, 'near')
    const st = api.g.warGet(api.s)
    st.front.id++
    api.g.warPut(api.s, st)
    const site = api.g.frontSite(api.s)
    p.x = site.x + 10; p.z = site.z
    seconds(w, api, 20, () => follow(w, api))
    assert(p.told.indexOf('convoy.too_late') >= 0 && !st.front.have.bread)
  }
  seconds(w, api, 3)
  assert(!api.g.convoyGet(api.s, 'atreides'), how)
  assert.deepStrictEqual([p.items[BREAD], p.items[SHEET], p.items[ORDER]], [100, 100, 2], how)
  assert.strictEqual(field(w), 0, how)
  assert.deepStrictEqual(w.bad, [])
}
// left in the middle of a fight, the cart is lost: walking away does not save the goods
{
  const { w, api } = start(1, 52), p = w.players[0]
  load(w, api)
  const sent = 100 - p.items[BREAD]
  seconds(w, api, 2)
  api.g.convoyLeave(api.s, p)
  api.g.convoyTest(api.s, p, 'ambush')
  seconds(w, api, 3, () => follow(w, api))
  assert.strictEqual(api.g.convoyGet(api.s, 'atreides').state, 'fight')
  p.x += 500
  const st = api.g.warGet(api.s)
  st.day += 2
  api.g.warPut(api.s, st)
  seconds(w, api, 70)
  assert(!api.g.convoyGet(api.s, 'atreides') && p.told.indexOf('convoy.lost') >= 0)
  assert.strictEqual(p.items[BREAD], 100 - sent + Math.floor(sent / 2))
  assert.deepStrictEqual(w.bad, [])
}
// every House has its own convoy: none keeps the others waiting, and an enemy alone decides nothing
{
  let { w, api, site } = start(2, 53)
  const [p, q] = w.players
  q.house = 'corrino'; q.x = site.x; q.z = site.z + 200
  load(w, api)
  Object.assign(q.items, { [BREAD]: 40, 'dune:muster_mercenary': 1 })
  api.g.convoyFill(api.s, q, 'front')
  api.g.convoyHire(api.s, p); api.g.convoyHire(api.s, q)
  assert.deepStrictEqual([api.g.convoyList(api.s).length, q.items['dune:muster_mercenary']], [2, 0], q.told.join())
  api = restart(w, FILES, NAMES)
  seconds(w, api, 7)
  assert.deepStrictEqual([api.g.convoyList(api.s).length, api.g.convoyCarts().length, tagged(w, 'dune_field_ours').length], [2, 2, 6])
  // the soldiers of each stay with their own cart
  const mine = api.g.convoyGet(api.s, 'atreides'), his = api.g.convoyGet(api.s, 'corrino')
  assert.deepStrictEqual([mine, his].map(c => tagged(w, 'dfg_convoy' + c.id).length), [3, 3])
  // the end of one does not touch the other
  api.g.convoyTest(api.s, q, 'lose')
  seconds(w, api, 3)
  assert.deepStrictEqual([api.g.convoyCarts().length, tagged(w, 'dune_field_ours').length], [1, 3])
  // the enemy stands by the cart of a House that is away, on the road then in the fight
  api.g.convoyLeave(api.s, p)
  p.x += 900
  q.house = 'harkonnen'; q.x = mine.from.x + 3; q.z = mine.from.z
  seconds(w, api, 10)
  assert.strictEqual(mine.d, 0)
  api.g.convoyCard(api.s, q, mine)
  mine.state = 'fight'; mine.raiders = 4
  seconds(w, api, 60)
  assert.strictEqual(mine.cover, 100)
  assert(!q.tags.has('dune_front_fighter'))
  assert.deepStrictEqual(w.bad, [])
}
console.log('convoys in the game: ok')
