// The rules of the outposts, without the game: node tools/test_outpost.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert')
const DIR = path.join(__dirname, '../server/kubejs/server_scripts'), ctx = vm.createContext({ console })
const names = ['outpostNew', 'outpostAdd', 'outpostOf', 'outpostsOf', 'outpostRemove', 'outpostRoom', 'outpostFill', 'outpostEnlist', 'outpostFall', 'outpostLasts', 'outpostFoes', 'outpostEnough',
  'outpostSold', 'outpostBack', 'OUTPOST_AWAY', 'outpostTurn', 'outpostStep', 'outpostAnnounce', 'OUTPOST_MEN', 'OUTPOST_HUNGER', 'OUTPOST_SPICE_MAX', 'OUTPOST_FIGHT', 'OUTPOST_DAYS', 'FRONT_SQUADS']
;['dune_war_engine.js', 'dune_front_engine.js', 'dune_outpost_engine.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), ctx, { filename: f }))
vm.runInContext(`;this.g = { ${names.join(', ')} }`, ctx)
const g = ctx.g, foe = () => 'harkonnen', never = () => 1, always = () => 0
const see = (o) => Object.assign({ houses: ['atreides'], busy: 0, n: 1, diff: 'standard' }, o)
const make = (squads, fed) => {
  const d = g.outpostNew(), o = g.outpostAdd(d, 'atreides', { x: 5, z: 5 }, 'a', 1)
  for (let i = 0; i < squads; i++) assert.strictEqual(g.outpostEnlist(o, g.FRONT_SQUADS.atreides), 3)
  if (fed) { g.outpostFill(o, 'bread', 999); g.outpostFill(o, 'water', 999) }
  return { d, o }
}
const whats = list => list.map(e => e.what).join()

// the store and the garrison have a limit, in whole squads
{
  const { o } = make(3, true)
  assert.strictEqual(g.outpostEnlist(o, g.FRONT_SQUADS.atreides), 0)
  assert.strictEqual(o.men.length, g.OUTPOST_MEN)
  assert.strictEqual(g.outpostLasts(o), g.OUTPOST_DAYS)
  assert.strictEqual(g.outpostFill(o, 'bread', 5), 0)
  assert.strictEqual(g.outpostFill(o, 'powder', 5), 0)
  assert(g.outpostFall(o, 'atreides_trooper') && !g.outpostFall(o, 'sardaukar') && o.men.length == 8)
}
// fed: spice each day up to the limit, more with more men; then hunger, a warning, and the end
{
  const small = make(1, true), big = make(3, true)
  ;[small, big].forEach(q => g.outpostTurn(q.d, 2, see(), foe, never))
  assert(small.o.spice > 0 && big.o.spice > small.o.spice)
  const { d, o } = make(1, true)
  for (let day = 2; day < 20; day++) g.outpostTurn(d, day, see(), foe, never)
  assert.strictEqual(o.spice, g.OUTPOST_SPICE_MAX)
  assert.strictEqual(o.hunger, 0)
  o.food.water = 0
  const said = []
  for (let i = 1; i <= g.OUTPOST_HUNGER; i++) { assert.strictEqual(d.posts.length, 1); said.push(whats(g.outpostTurn(d, 20 + i, see(), foe, never))) }
  assert.strictEqual(said.join('|'), 'hungry||||||hungry|hungry|hungry|starved')
  assert.strictEqual(d.posts.length, 0)
}
// food again before the end: all is forgotten
{
  const { d, o } = make(1)
  for (let i = 2; i < 9; i++) g.outpostTurn(d, i, see(), foe, never)
  g.outpostFill(o, 'bread', 20); g.outpostFill(o, 'water', 20)
  g.outpostTurn(d, 9, see(), foe, never)
  assert.strictEqual(o.hunger, 0)
}
// nothing happens to a House that is away, for any time
{
  const { d, o } = make(1)
  d.raid = { id: o.id, foe: 'harkonnen', day: 3, state: 'told', foes: 8, flag: 100, t: 0 }
  for (let day = 2; day < 60; day++) assert.strictEqual(whats(g.outpostTurn(d, day, see({ houses: ['fremen'] }), foe, always)), '')
  assert(o.hunger == 0 && d.posts.length == 1)
  assert(!d.raid, 'the raiders do not keep the other Houses waiting')
}
// back after two days away: it still has a whole war day to defend its post
{
  const { d, o } = make(1, true)
  d.raid = { id: o.id, foe: 'harkonnen', day: 3, state: 'told', foes: 8, flag: 100, t: 0 }
  for (const day of [3, 4]) g.outpostTurn(d, day, see({ houses: [] }), foe, never)
  assert.strictEqual(whats(g.outpostTurn(d, 5, see(), foe, never)), 'raid_now')
  assert.strictEqual(whats(g.outpostTurn(d, 6, see(), foe, never)), 'fell')
}
// the food of a convoy was paid: it feeds the men first, and is not given back
{
  const { o, d } = make(1)
  g.outpostFill(o, 'bread', 20); g.outpostFill(o, 'water', 20)
  assert.strictEqual(g.outpostSold(o, 'bread', 30), 30)
  assert.strictEqual(g.outpostBack(o, 'bread'), 20)
  g.outpostTurn(d, 2, see(), foe, never)
  assert.deepStrictEqual([o.food.bread, g.outpostBack(o, 'bread')], [44, 20])
  for (let day = 3; day < 8; day++) g.outpostTurn(d, day, see(), foe, never)
  assert.deepStrictEqual([o.food.bread, g.outpostBack(o, 'bread')], [14, 14])
}
// a raid: told a day before, due, then settled by the figures; never on a young or an empty post, one at a time
{
  const of = squads => {
    const { d, o } = make(squads, true)
    assert.strictEqual(whats(g.outpostTurn(d, 2, see(), foe, always)), '')
    assert.strictEqual(whats(g.outpostTurn(d, 3, see(), foe, always)), 'raid_told')
    assert.strictEqual(d.raid.day, 4)
    assert.strictEqual(whats(g.outpostTurn(d, 4, see(), foe, always)), 'raid_now')
    assert.strictEqual(whats(g.outpostTurn(d, 5, see({ busy: o.id }), foe, never)), '', 'a fight goes on over the change of day')
    return { d, o, end: whats(g.outpostTurn(d, 6, see(), foe, never)) }
  }
  const weak = of(1), strong = of(2)
  assert(weak.end.indexOf('fell') == 0 && weak.d.posts.length == 0 && !weak.d.raid)
  assert(weak.d.lost['atreides|raid'] == '1:4' && !weak.d.done, 'the play log reads that the post fell')
  assert(strong.end.indexOf('held_alone') == 0 && strong.o.men.length == 3 && !strong.d.raid)
  assert(strong.d.done['atreides|raid'] == '1:4' && !strong.d.lost, 'the play log reads that the post held')
  const { d } = make(0, true)
  assert.strictEqual(whats(g.outpostTurn(d, 9, see(), foe, always)), 'hungry')
  const peace = make(1, true)
  assert.strictEqual(whats(g.outpostTurn(peace.d, 9, see(), () => '', always)), '', 'no foe, no raid')
}
// enemies grow with the players and the difficulty; nine men are always enough
{
  const f = [1, 2, 4, 8].map(n => g.outpostFoes(n, 'standard'))
  assert(f[0] < f[1] && f[1] < f[2] && f[2] < f[3], f.join())
  assert(g.outpostFoes(4, 'story') < g.outpostFoes(4, 'harsh'))
  assert(g.outpostEnough(g.outpostFoes(8, 'harsh')) <= g.OUTPOST_MEN)
}
// the flag
{
  const raid = () => ({ foes: 8, flag: 100, t: 0 })
  let r = raid(), n = 0
  while (!g.outpostStep(r, { near: 1, on: 9 })) n++
  assert(n > 20 && n < 40 && r.flag == 0)
  r = raid(); r.foes = 0
  assert.strictEqual(g.outpostStep(r, { near: 1, on: 0 }), 'held')
  r = raid(); n = 0
  while (!g.outpostStep(r, { near: 1, on: 0 })) n++
  assert.strictEqual(n, g.OUTPOST_FIGHT - 1)
  r = raid()
  for (let i = 0; i < 999; i++) assert.strictEqual(g.outpostStep(r, { near: 0, on: 9 }), '')
  assert(r.flag == 100 && r.t == 0)
}
// blocks of a lost post wait to be taken away
{
  const { d, o } = make(1)
  o.blocks = [[1, 2, 3]]
  g.outpostRemove(d, o.id)
  assert.strictEqual(d.rubble.length, 1)
  assert(!d.raid && !d.posts.length)
}
console.log('outpost rules: ok')
