// Plays outposts of dune_outpost.js on a false server (tools/fake_game.js): node tools/test_outpost_game.js
// What must hold: nothing copied, nothing left in the world, a House that is away loses nothing, almost no cost when idle.
const assert = require('assert')
const { makeWorld, boot, player, seconds, kill, tagged, restart } = require('./fake_game.js')
const FILES = ['dune_convoy_engine.js', 'dune_outpost_engine.js', 'dune_war_engine.js', 'dune_field.js', 'dune_front_engine.js', 'dune_front.js', 'dune_convoy.js', 'dune_outpost.js']
const NAMES = ['outpostGet', 'outpostPlace', 'outpostGiveFood', 'outpostHire', 'outpostCollect', 'outpostLeave', 'outpostCard', 'outpostDawn', 'outpostTest', 'outpostPlaces', 'outpostMem',
  'convoyFill', 'convoyHire', 'convoyLeave', 'convoyGet', 'convoyMem', 'convoyCarts', 'convoyList', 'convoyTest', 'convoyCard', 'frontForceOpen', 'frontSite', 'frontPlace', 'warGet', 'warPut', 'fieldMem']
const BREAD = 'minecraft:bread', WATER = 'legendarysurvivaloverhaul:purified_water_bottle', SHEET = 'create:iron_sheet', ORDER = 'dune:muster_atreides', SPICE = 'dunemm:spice'
const GOODS = { [BREAD]: 200, [WATER]: 100, [SHEET]: 32, [ORDER]: 3 }
const men = w => tagged(w, 'dune_field').length
const said = (p, k) => p.told.indexOf('outpost.' + k) >= 0

function start(n, seed) {
  const w = makeWorld(seed)
  w.data.dune_players = String(n)
  const api = boot(w, FILES, NAMES)
  for (let i = 0; i < n; i++) { const p = player(w, 'p' + i, 1000 + i, 1000); p.server = api.s }
  Object.assign(w.players[0].items, GOODS)
  seconds(w, api, 2)
  return { w, api, p: w.players[0] }
}
function built(n, seed, squads) {
  const t = start(n, seed)
  t.api.g.outpostPlace(t.api.s, t.p)
  t.o = t.api.g.outpostGet(t.api.s).posts[0]
  assert(t.o, t.p.told.join())
  t.api.g.outpostGiveFood(t.api.s, t.p)
  for (let i = 1; i < (squads || 1); i++) t.api.g.outpostHire(t.api.s, t.p)
  return t
}
const dawn = (w, api) => { const st = api.g.warGet(api.s); st.day++; api.g.warPut(api.s, st); api.g.outpostDawn(api.s, st) }

// building: refused in a base, on a colony, without the price; then blocks, men, and the price once
{
  const { w, api, p } = start(1, 5), g = api.g, posts = () => g.outpostGet(api.s).posts.length
  w.base = true; g.outpostPlace(api.s, p); assert(said(p, 'base')); w.base = false
  w.colonies.push({ x: 1100, z: 1000, owner: 'x' }); g.outpostPlace(api.s, p); assert(said(p, 'close')); w.colonies = []
  p.items[SHEET] = 31; g.outpostPlace(api.s, p); assert(said(p, 'sheets')); p.items[SHEET] = 32
  p.house = ''; g.outpostPlace(api.s, p); assert(said(p, 'sworn')); p.house = 'atreides'
  assert.strictEqual(posts(), 0)
  assert.strictEqual(Object.keys(w.blocks).length, 0)
  g.outpostPlace(api.s, p)
  assert.strictEqual(posts(), 1)
  assert.strictEqual(p.items[SHEET], 0)
  assert.strictEqual(p.items[ORDER], 2)
  assert.strictEqual(Object.keys(w.blocks).length, 17)
  p.items[SHEET] = 32; g.outpostPlace(api.s, p); assert.strictEqual(posts(), 1, 'two posts keep their distance')
  seconds(w, api, 2)
  assert.strictEqual(tagged(w, 'dune_field_ours').length, 3)
  // the barrel is only the button of the card, and cannot be broken
  const o = g.outpostGet(api.s).posts[0], b = api.blockAt(...o.blocks[0])
  let stopped = 0
  api.fire('BlockEvents.broken', { server: api.s, block: b, cancel: () => stopped++ })
  api.fire('BlockEvents.rightClicked', { server: api.s, player: p, hand: 'MAIN_HAND', item: { id: 'minecraft:air' }, block: b, cancel: () => stopped++ }, 'minecraft:barrel')
  assert.strictEqual(stopped, 2)
  p.told = []; seconds(w, api, 1); assert(said(p, 'card') && said(p, 'state'))
  // the front looks for its place elsewhere
  const st = g.warGet(api.s)
  g.frontForceOpen(api.s, p, 'atreides', Object.keys(st.own).filter(l => st.own[l] == 'harkonnen')[0])
  const site = g.frontSite(api.s)
  assert(Math.hypot(site.x - o.x, site.z - o.z) >= 250)
  assert.deepStrictEqual(w.bad, [])
}
// life: food, spice, the garrison hides without a player; taken down, all comes back once and nothing is left
{
  const { w, api, p, o } = built(1, 6, 3), g = api.g
  const left = p.items[BREAD]
  dawn(w, api)
  assert(o.spice > 0 && o.food.bread == 200 - left - 18)
  const spice = o.spice
  g.outpostCollect(api.s, p); g.outpostCollect(api.s, p)
  assert.strictEqual(p.items[SPICE], spice)
  seconds(w, api, 3)
  assert.strictEqual(men(w), 9)
  p.x += 100; seconds(w, api, 2)
  assert.strictEqual(men(w), 0)
  const k = w.walks
  p.x += 900; seconds(w, api, 100)
  assert(w.walks - k <= 21, // the front looks once in five seconds by itself
    `${w.walks - k} walks in 100 idle seconds`)
  p.x -= 1000; seconds(w, api, 2)
  assert.strictEqual(men(w), 9)
  g.outpostLeave(api.s, p); g.outpostLeave(api.s, p)
  assert.strictEqual(p.items[BREAD], 200 - 18)
  assert.strictEqual(p.items[ORDER], 3, 'House squads come back on House orders')
  assert(!p.items['dune:muster_mercenary'])
  seconds(w, api, 12)
  assert.strictEqual(men(w), 0)
  assert.deepStrictEqual(Object.keys(w.blocks), [])
  assert.deepStrictEqual(w.bad, [])
}
// mercenaries hired come back as mercenary orders, next to the House's own
{
  const { w, api, p, o } = built(1, 7), g = api.g
  p.items[ORDER] = 0; p.items['dune:muster_mercenary'] = 1
  g.outpostHire(api.s, p)
  assert.strictEqual(o.men.length, 6)
  g.outpostLeave(api.s, p)
  assert.strictEqual(p.items[ORDER], 1)
  assert.strictEqual(p.items['dune:muster_mercenary'], 1)
}
// a raid won, 1 to 8 players; each kill counts once, each defender is paid once
for (const n of [1, 2, 4, 8]) {
  const { w, api, p, o } = built(n, 20 + n, 3), g = api.g
  g.outpostTest(api.s, p, 'raid')
  const all = g.outpostGet(api.s).raid.foes, spice = o.spice
  let most = 0, killed = 0, c0 = w.commands, k0 = w.walks
  seconds(w, api, 400, () => {
    assert(w.commands - c0 <= 45 && w.walks - k0 <= 10, `${w.commands - c0} commands, ${w.walks - k0} walks in a second`)
    c0 = w.commands; k0 = w.walks
    const foes = tagged(w, 'dune_field_theirs')
    most = Math.max(most, foes.length)
    assert(foes.length <= 24 && men(w) <= 33)
    if (foes.length) { kill(w, api, foes[0]); killed++ }
    return !!g.outpostGet(api.s).raid
  })
  assert.strictEqual(killed, all)
  assert(most > 1 && !g.outpostGet(api.s).raid)
  assert(g.outpostGet(api.s).done['atreides|raid'] && !g.outpostGet(api.s).lost, 'held, for the play log')
  assert.strictEqual(o.spice, spice + 4)
  w.players.forEach(q => assert(q.items['dune:solari'] >= 20 && q.rep == 2, q.items['dune:solari'] + ' solari'))
  seconds(w, api, 3)
  assert.strictEqual(tagged(w, 'dune_field_theirs').length, 0)
  w.players.forEach(q => assert(!q.tags.has('dune_front_fighter')))
  assert.deepStrictEqual(w.bad, [])
}
// a raid lost: the post goes, the blocks go when the ground is loaded, other blocks stay
{
  const { w, api, p } = built(1, 40), g = api.g
  w.blocks['1010,64,1000'] = { id: 'minecraft:barrel', box: null }
  g.outpostTest(api.s, p, 'raid')
  p.x -= 30
  seconds(w, api, 300, () => { tagged(w, 'dune_field_ours').forEach(en => kill(w, api, en)); return g.outpostGet(api.s).posts.length > 0 })
  assert(said(p, 'fell') && !p.rep)
  assert(g.outpostGet(api.s).lost['atreides|raid'] && !g.outpostGet(api.s).done, 'lost, for the play log')
  seconds(w, api, 12)
  assert.strictEqual(men(w), 0)
  assert.deepStrictEqual(Object.keys(w.blocks), ['1010,64,1000'])
  assert.deepStrictEqual(w.bad, [])
}
// a restart, a server that empties, a death, a departure in the middle of a raid: the figures go on
{
  let { w, api, p, o } = built(2, 41, 2)
  api.g.outpostTest(api.s, p, 'raid')
  seconds(w, api, 36, () => { const f = tagged(w, 'dune_field_theirs'); if (f.length) kill(w, api, f[0]) })
  const ours = tagged(w, 'dune_field_ours')
  kill(w, api, ours[0])
  let raid = api.g.outpostGet(api.s).raid
  const foes = raid.foes, alive = api.g.outpostGet(api.s).posts[0].men.length
  assert(raid.state == 'fight' && foes > 0 && alive == 5)
  api = restart(w, FILES, NAMES)
  raid = api.g.outpostGet(api.s).raid
  assert.strictEqual(raid.foes, foes)
  seconds(w, api, 3)
  assert.strictEqual(tagged(w, 'dune_field_ours').length, alive)
  assert(tagged(w, 'dune_field_theirs').length <= foes)
  // everybody dead, then everybody gone
  w.players.forEach(q => { q.alive = false }); seconds(w, api, 5)
  assert.strictEqual(men(w), 0)
  w.players.forEach(q => { q.alive = true }); seconds(w, api, 3)
  const back = w.players; w.players = []; w.loaded = () => true; seconds(w, api, 3)
  assert.strictEqual(men(w), 0)
  w.players = back
  // the day turns during the fight: nothing is settled by the figures while players fight
  seconds(w, api, 2); dawn(w, api); dawn(w, api)
  assert(api.g.outpostGet(api.s).raid)
  // they leave, the House stays online: the figures decide, once
  w.players.forEach(q => { q.x += 500 }); seconds(w, api, 2); dawn(w, api)
  assert(!api.g.outpostGet(api.s).raid)
  seconds(w, api, 2)
  assert.strictEqual(men(w), 0)
  assert.deepStrictEqual(w.bad, [])
}
// a convoy feeds a post and its escort stays there
{
  const { w, api, p, o } = built(1, 43), g = api.g
  o.food = { bread: 0, water: 0 }
  p.x = o.x + 200; p.z = o.z
  Object.assign(p.items, { [BREAD]: 60, [WATER]: 30, [ORDER]: 1 })
  g.convoyCard(api.s, p)
  g.convoyFill(api.s, p, 'post' + o.id)
  g.convoyHire(api.s, p)
  assert(g.convoyGet(api.s, 'atreides'), p.told.join())
  g.convoyLeave(api.s, p)
  seconds(w, api, 600, () => {
    const c = g.convoyCarts()[0]; if (c) { p.x = c.x + 2; p.z = c.z }
    tagged(w, 'dune_field_theirs').forEach(en => kill(w, api, en))
    return !!g.convoyGet(api.s, 'atreides')
  })
  assert(o.food.bread == 60 && o.food.water == 30 && o.men.length == 6)
  assert(p.items['dune:solari'] > 0 && !p.items[ORDER])
  p.x = o.x; p.z = o.z; seconds(w, api, 7)
  assert.strictEqual(men(w), 6)
  assert.strictEqual(tagged(w, 'dune_field_cart').length, 0)
  // the solari were paid for this food: taking the post down does not give it back as well
  const had = p.items[BREAD] || 0
  g.outpostLeave(api.s, p)
  assert.strictEqual(p.items[BREAD] || 0, had)
  assert(said(p, 'left_paid'))
  assert.deepStrictEqual(w.bad, [])
}
// a post that falls while a convoy is on its way: the goods come home
{
  const { w, api, p, o } = built(1, 44), g = api.g
  o.food = { bread: 0, water: 0 }
  p.x = o.x + 200; p.z = o.z
  Object.assign(p.items, { [BREAD]: 60, [WATER]: 0, [ORDER]: 1 })
  g.convoyFill(api.s, p, 'post' + o.id); g.convoyHire(api.s, p); g.convoyLeave(api.s, p)
  g.outpostGet(api.s).posts = []
  seconds(w, api, 600, () => {
    const c = g.convoyCarts()[0]; if (c) { p.x = c.x + 2; p.z = c.z }
    tagged(w, 'dune_field_theirs').forEach(en => kill(w, api, en))
    return !!g.convoyGet(api.s, 'atreides')
  })
  assert.strictEqual(p.items[BREAD], 60)
  assert.strictEqual(p.items[ORDER], 1)
  assert.deepStrictEqual(w.bad, [])
}
console.log('outpost on a false server: ok')
