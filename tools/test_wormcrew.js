// A worm ridden by several, and that tires (dune_wormcrew.js with the ride of dune_survival.js):
// node tools/test_wormcrew.js
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert')
const file = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8').replace(/\r\n/g, '\n')
const all = file('server/kubejs/server_scripts/dune_survival.js')
const ride = all.slice(all.indexOf('const WormParts'), all.indexOf('// cleanup of orphaned lures'))
assert.ok(ride.includes('function startRide') && ride.includes('function endRide'), 'the ride was found')

function game() {
  const on = {}, later = [], players = {}
  let beating = () => false
  const group = name => new Proxy({}, { get: (_, ev) => (...a) => (on[name + '.' + ev] = on[name + '.' + ev] || []).push(a) })
  const list = a => ({ size: () => a.length, get: i => a[i], getPassengers: null })
  const entity = (type, x) => {
    const en = {
      type, x, y: 66, z: 0, alive: true, vehicle: null, told: [], tags: [], effects: [], orders: [],
      passengers: [], isAlive: () => en.alive,
      getPassengers: () => ({ isEmpty: () => !en.passengers.length }),
      startRiding: v => { if (en.vehicle) return false; en.vehicle = v; v.passengers.push(en); return true },
      stopRiding: () => { if (en.vehicle) en.vehicle.passengers.splice(en.vehicle.passengers.indexOf(en), 1); en.vehicle = null },
      teleportTo: (a, b, c) => { en.x = a; en.y = b; en.z = c },
      discard: () => { en.alive = false },
      potionEffects: { add: id => en.effects.push(id) }
    }
    return en
  }
  const around = []
  const level = {
    hasChunk: () => true, getHeight: () => 64, getBlock: () => ({ id: 'minecraft:sand' }),
    createEntity: () => Object.assign(entity('minecraft:armor_stand', 0), { mergeNbt () {}, setPosition () {}, spawn () {} }),
    getEntitiesWithin: () => ({ forEach: f => around.forEach(f) }),
    time: 0
  }
  const chains = {}
  const server = {
    tickCount: 0, getPlayer: id => players[id] || null,
    scheduleInTicks: (n, f) => later.push({ at: server.tickCount + n, f }),
    getLevel: () => ({ getEntity: id => { if (typeof id != 'number') throw new Error('Cannot convert ' + id + ' to int'); return null } })
  }
  const player = name => {
    const p = entity('minecraft:player', 0)
    Object.assign(p, {
      uuid: name, username: name, level, server, boundingBox: { inflate: () => null },
      tell: t => p.told.push(t.key), setStatusMessage: t => p.told.push(t.key),
      addItemCooldown: () => {}, swing: () => {}
    })
    return (players[name] = p)
  }
  const worm = (name, size) => {
    const segments = []
    for (let i = 0; i < (size || 12); i++) segments.push(entity('dune_worms:worm_segment', 0))
    const tags = []
    const c = { uuid: name, segments: list(segments), parts: segments, tags: { contains: t => tags.indexOf(t) >= 0, add: t => tags.push(t) }, alive: true, isAlive: () => c.alive, applyAcceleration: () => {}, discard: () => { c.alive = false } }
    return (chains[name] = c)
  }
  const hooks = []
  const hook = () => { const h = { alive: true, isAlive: () => h.alive, release: () => { h.alive = false } }; hooks.push(h); return h }
  const Java = {
    loadClass: n => n.endsWith('ArrayList') ? function (a) { const l = []; for (let i = 0; i < a.size(); i++) l.push(a.get(i)); return l }
      : n.endsWith('MakerHookEntity') ? { launch: hook, rein: hook }
      : n.endsWith('RideSailEntity') ? { open: () => {} }
      : n.endsWith('Vec3') ? function () {}
      : {}
  }
  const ctx = vm.createContext({
    console, Java, SAND: ['minecraft:sand'], HM: { MOTION_BLOCKING_NO_LEAVES: 0 }, yawOf: () => -90,
    UUIDj: { fromString: s => s }, trialRide: () => {}, trialRideEnd: () => {}, rideRep: () => {},
    HarvThumper: { runningBetween: (l, x, z, min, max) => beating(x, z, max) },
    TR: (key, a) => ({ key, arg: a, color () { return this }, append () { return this } }),
    ItemEvents: group('ItemEvents'), ServerEvents: group('ServerEvents'), PlayerEvents: group('PlayerEvents')
  })
  vm.runInContext(ride + '\n' + file('server/kubejs/server_scripts/dune_wormcrew.js') +
    '\n;this.g = { WCR, startRide, wormRiders: () => wormRiders, crew: () => wcrCrew, men: () => wcrMen, worms: () => wcrWorms }', ctx)
  const tick = n => {
    for (let i = 0; i < (n || 1); i++) {
      server.tickCount++
      on['ServerEvents.tick'].forEach(a => a[0]({ server }))
      later.filter(l => l.at == server.tickCount).forEach(l => l.f())
    }
  }
  return {
    g: ctx.g, server, player, worm, around, entity, tick, hooks,
    thumper: f => { beating = f },
    // the guide goes this many blocks, 2 ticks at a time
    go: (p, blocks, step) => { step = step || 2; for (let d = 0; d < blocks; d += step) { p.x += step; tick(2) } },
    click: p => on['ItemEvents.rightClicked'].forEach(a => a[1]({ player: p })),
    leave: p => { on['PlayerEvents.loggedOut'].forEach(a => a[0]({ player: p, server })); delete players[p.uuid] }
  }
}

// ---------- alone, a short ride is what it was ----------
{
  const t = game(), a = t.player('a'), w = t.worm('w')
  t.g.startRide(a, w)
  assert.strictEqual(a.vehicle, w.parts[11], 'the guide stands on the head')
  assert.strictEqual(t.hooks.length, 2, 'a hook in each hand')
  t.tick(2)
  t.go(a, 1400)
  assert.ok(t.g.wormRiders().a, 'still riding')
  assert.ok(!t.g.wormRiders().a.pace, 'at full speed')
  assert.ok(!a.told.some(k => k.startsWith('wcr.')), 'nothing new is said before the breath runs low')
  // ---------- then the worm tires, slows and dives ----------
  t.go(a, 110)
  assert.strictEqual(a.told.filter(k => k == 'wcr.warn').length, 1, 'told once')
  t.go(a, 220)
  assert.strictEqual(t.g.wormRiders().a.pace, t.g.WCR.slow, 'tired, it slows down')
  t.go(a, 300)
  assert.ok(!t.g.wormRiders().a, 'spent: the ride is over')
  assert.ok(a.told.includes('wcr.spent'))
  assert.strictEqual(a.vehicle, null)
  t.g.startRide(a, w)
  assert.strictEqual(a.vehicle, null, 'a spent worm is not mounted again')
  t.tick(220)
  assert.ok(!w.alive, 'it sinks')
}

// ---------- the young worm of the agony does not tire ----------
{
  const t = game(), a = t.player('a'), w = t.worm('w', 6)
  w.tags.add('dune_young')
  t.g.startRide(a, w)
  t.tick(2)
  t.go(a, 2600)
  assert.ok(t.g.wormRiders().a && !a.told.some(k => k.startsWith('wcr.')))
}

// ---------- running thumpers, not the same one twice ----------
{
  const t = game(), a = t.player('a'), w = t.worm('w')
  t.thumper((x, z, max) => max == t.g.WCR.near && Math.abs(x - 1000) < max)
  t.g.startRide(a, w)
  t.tick(2)
  t.go(a, 1100)
  const left = t.g.worms().w.breath
  assert.ok(a.told.filter(k => k == 'wcr.relay').length == 1 && left > 1500, 'the thumper on the way gives breath back: ' + left)
  // circling around that thumper gives nothing more
  for (let i = 0; i < 12; i++) { t.go(a, 60); a.x -= 60; t.tick(2) }
  assert.strictEqual(a.told.filter(k => k == 'wcr.relay').length, 1)
}
{
  const t = game(), a = t.player('a'), w = t.worm('w')
  t.thumper(x => x < 90)
  t.g.startRide(a, w)
  t.tick(2)
  t.go(a, 80)
  assert.ok(!a.told.includes('wcr.relay'), 'the thumper that called the worm is no relay')
}

// ---------- two, three: seats, rings, goad ----------
{
  const t = game(), a = t.player('a'), b = t.player('b'), c = t.player('c'), w = t.worm('w')
  t.g.startRide(a, w)
  t.g.startRide(b, w)
  t.g.startRide(c, w)
  assert.strictEqual(b.vehicle, w.parts[8], 'its own place, behind the third segment left to the worm mod')
  assert.strictEqual(c.vehicle, w.parts[6])
  assert.ok(!t.g.wormRiders().b && !t.g.wormRiders().c, 'one guide only')
  assert.ok(a.told.includes('wcr.aboard'), 'the guide is told')
  t.tick(2)
  t.go(a, 1000)
  assert.ok(Math.abs(t.g.worms().w.breath - 1400) < 20, 'rings held: the worm tires more slowly ' + t.g.worms().w.breath)
  const before = t.g.worms().w.breath
  t.click(b)
  assert.ok(t.g.worms().w.breath > before && t.g.worms().w.goads == 1)
  t.tick(2)
  assert.strictEqual(t.g.wormRiders().a.pace, t.g.WCR.pace, 'goaded, it surges')
  t.click(c)
  assert.strictEqual(t.g.worms().w.goads, 1, 'not twice in a row')
  t.go(a, 300, 3)
  t.click(c); t.go(a, 300, 3); t.click(b); t.go(a, 300, 3); t.click(b)
  assert.strictEqual(t.g.worms().w.goads, t.g.WCR.goads, 'three goads a worm')
  assert.strictEqual(t.hooks.filter(h => h.alive).length, 4)

  // a passenger lets go: the ride goes on
  c.stopRiding()
  t.tick(2)
  assert.ok(!t.g.crew().c && t.g.wormRiders().a && c.effects.includes('minecraft:slow_falling'))
  // a passenger leaves the game: off the worm before the server saves him
  t.g.startRide(c, w)
  t.leave(c)
  assert.strictEqual(c.vehicle, null)
  assert.ok(!t.g.crew().c && t.g.wormRiders().a)

  // the guide leaves the game: the passenger takes the reins, the fatigue stays with the worm
  const breath = t.g.worms().w.breath
  t.leave(a)
  assert.strictEqual(a.vehicle, null)
  assert.strictEqual(b.vehicle, w.parts[11], 'the passenger is at the head')
  assert.ok(t.g.wormRiders().b && !t.g.wormRiders().a && !t.g.crew().b)
  assert.ok(b.told.includes('wcr.yours'))
  t.go(b, 40); b.x -= 40; t.go(b, 40); b.x -= 40; t.go(b, 260)
  assert.ok(w.alive && t.g.wormRiders().b, 'the worm of the new guide is not taken away')
  assert.ok(t.g.worms().w.breath < breath, 'no fresh breath for a new guide')
}

// ---------- the guide lets go, dies; the worm dies ----------
{
  const t = game(), a = t.player('a'), b = t.player('b'), w = t.worm('w')
  t.g.startRide(a, w)
  t.g.startRide(b, w)
  a.stopRiding()
  t.tick(2)
  assert.ok(t.g.wormRiders().b && !t.g.wormRiders().a, 'the guide got down: the passenger steers')
  t.g.startRide(a, w)
  assert.ok(t.g.crew().a)
  b.alive = false
  b.stopRiding()
  t.tick(2)
  assert.ok(t.g.wormRiders().a && !t.g.wormRiders().b, 'the guide died: the passenger steers')
  b.alive = true
  t.g.startRide(b, w)
  w.alive = false
  a.stopRiding(); b.stopRiding()
  t.tick(2)
  assert.ok(!Object.keys(t.g.wormRiders()).length && !Object.keys(t.g.crew()).length, 'the worm died: everybody is down')
  assert.ok(b.effects.includes('minecraft:slow_falling'))
}
// spent with a passenger: both get down
{
  const t = game(), a = t.player('a'), b = t.player('b'), w = t.worm('w')
  t.g.startRide(a, w)
  t.g.startRide(b, w)
  t.tick(2)
  t.g.worms().w.breath = 1
  t.go(a, 6)
  assert.ok(a.vehicle === null && b.vehicle === null && !Object.keys(t.g.crew()).length && !Object.keys(t.g.wormRiders()).length)
}

// ---------- alone, a follower holds the rings ----------
{
  const t = game(), a = t.player('a'), w = t.worm('w')
  const soldier = (order, leader) => {
    const s = t.entity('dune_creatures:fremen', 3)
    s.frontOrderName = () => order
    s.frontOrder = o => s.orders.push(o)
    s.nbt = { getIntArray: () => leader ? [0, 1, 2, 3].map(i => parseInt(leader.replace(/-/g, '').substring(i * 8, i * 8 + 8), 16) | 0) : [] }
    return s
  }
  const held = soldier('hold', 'a'), other = soldier('follow', 'z'), mine = soldier('follow', 'a')
  t.around.push(t.entity('minecraft:pig', 1), held, other, mine)
  t.g.startRide(a, w)
  assert.strictEqual(mine.vehicle, w.parts[8])
  assert.ok(!held.vehicle && !other.vehicle && a.told.includes('wcr.man'))
  t.tick(2)
  t.go(a, 1000)
  assert.ok(Math.abs(t.g.worms().w.breath - 1400) < 20, 'the soldier holds the rings')
  a.stopRiding()
  t.tick(2)
  assert.strictEqual(mine.vehicle, null)
  assert.strictEqual(mine.x, a.x, 'he gets down beside the rider')
  assert.deepStrictEqual(mine.orders, ['follow'])
  assert.ok(!Object.keys(t.g.men()).length)
  // the minute's sweep keeps the living worms and forgets the dead ones
  w.alive = true
  t.g.worms().w = { breath: 5, marks: [], goads: 0, ready: 0, chain: w }
  t.tick(1200)
  assert.ok(t.g.worms().w, 'a living worm forgotten: it would be fresh again')
  w.alive = false
  t.tick(1200)
  assert.ok(!t.g.worms().w, 'a dead worm is kept for ever')
}
{
  const f = file('mods-src/dune-worms/src/main/java/fr/dune/worms/entity/IK/worm/WormChainEntity.java')
  assert.ok(/setPos\(anchor\(\)\.position\(\)\)/.test(f) && /anchor\(\) \{[\s\S]{0,160}getPassengers/.test(f), 'the chain waits at the tail, out of the simulated area, and the ride breaks')
}
console.log('worm crew: ok')
