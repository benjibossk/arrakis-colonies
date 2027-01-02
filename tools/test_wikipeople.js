// The small forgotten things: hunter-seeker sent back, baradye pistol, Suk doctor, flight into the storm, kulon.
// Run: node tools/test_wikipeople.js
const assert = require('assert')
const F = require('./fake_game.js')
const FILES = ['seeker', 'dye', 'suk', 'storm', 'kulon'].map(n => 'dune_wikipeople_' + n + '.js')
let failed = 0
function test(name, fn) {
  try { fn(); console.log('ok   ' + name) } catch (err) { failed++; console.log('FAIL ' + name + '\n     ' + err.message) }
}

function setup(house) {
  const w = F.makeWorld(7), got = {}, poison = []
  const dice = Object.create(Math)
  dice.random = () => w.dice === undefined ? w.random() : w.dice
  const api = F.boot(w, FILES, ['wkpOpenSeeker', 'wkpNestTick', 'wkpJson', 'wkpShoot', 'wkpMarks', 'wkpMarkTick', 'wkpSukTick', 'wkpSukHire', 'wkpSukHelp', 'wkpSukVisit', 'wkpLost', 'wkpKulonBuy', 'wkpKulonTick'], {
    Math: dice, HM: { MOTION_BLOCKING_NO_LEAVES: 0 }, directionKey: () => 'dir.0', cmsLoad: () => ({ got }),
    poisonSnoops: p => !!p.items['dune:snooper'], poisonStrike: p => poison.push(p.username),
    smugNear: () => !!w.smuggler, getRep: () => w.rep || 0,
    // the medical kit lives in dune_props4.js (tools/test_props4.js)
    p4KitGive: p => { p.items['dune:suk_medical_kit'] = 1 }, p4SukKit: () => false
  })
  w.time = 1000
  api.s.overworld = () => ({ time: w.time })
  const level = { dimension: { toString: () => F.DIM }, hasChunk: (cx, cz) => w.loaded(cx * 16 + 8, cz * 16 + 8), getHeight: (m, x, z) => w.ground(x, z),
    getEntities: () => w.entities.slice(), getBlock: (x, y, z) => ({ id: w.blocks[x + ',' + y + ',' + z] || 'minecraft:air' }), server: api.s }
  api.s.getLevel = () => level
  const add = (name, x, z, h) => {
    const p = F.player(w, name, x, z, h || house), d = {}
    const get = k => d[k] === undefined ? 0 : d[k], put = (k, v) => { d[k] = v }
    Object.assign(p, { server: api.s, level: Object.assign({ hasChunk: level.hasChunk }, level), persistentData: { getInt: get, getDouble: get, getString: k => d[k] || '', getBoolean: k => !!d[k], putInt: put, putDouble: put, putString: put, putBoolean: put },
      offHandItem: { id: 'minecraft:air', shrink() {} }, blockPosition: () => ({ x: Math.floor(p.x), y: F.GROUND, z: Math.floor(p.z) }),
      cooling: false, getCooldowns: () => ({ isOnCooldown: () => p.cooling, addCooldown: () => { p.cooling = true } }) })
    return p
  }
  const sent = []
  const run = api.s.runCommandSilent
  api.s.runCommandSilent = c => { sent.push(c); return run.call(api.s, c) }
  const later = () => { w.later.splice(0).forEach(x => x[1]()) }
  return { w, api, g: api.g, got, poison, add, sent, later, level }
}
const stack = id => ({ id, item: id, n: 3, shrink(k) { this.n -= k } })
const said = (p, key) => p.told.indexOf(key) >= 0

// ---- hunter-seeker
test('seeker: needs a snooper and keeps the needle without one', () => {
  const t = setup(), p = t.add('Paul', 0, 0), it = stack('dune:seeker_captured')
  t.g.wkpOpenSeeker(p, it)
  assert(said(p, 'wkp.seek.snooper') && it.n === 3 && !t.g.wkpJson(t.api.s, 'wkp_nests')[p.uuid])
})
test('seeker: a far hideout, one at a time, then the operator, then the shared bounty', () => {
  const t = setup(), p = t.add('Paul', 0, 0), q = t.add('Chani', 2, 0), it = stack('dune:seeker_captured')
  p.items['dune:snooper'] = 1
  t.g.wkpOpenSeeker(p, it)
  const nest = t.g.wkpJson(t.api.s, 'wkp_nests')[p.uuid], d = Math.hypot(nest.x, nest.z)
  assert(d >= 89 && d <= 141 && it.n === 2, 'distance ' + d)
  t.g.wkpOpenSeeker(p, it)
  assert(it.n === 2, 'the second needle must not be eaten')
  t.g.wkpNestTick(t.api.s)
  assert.strictEqual(t.w.entities.length, 0, 'nobody is summoned from afar')
  p.x = nest.x + 10; p.z = nest.z; q.x = p.x; q.z = p.z
  t.g.wkpNestTick(t.api.s)
  t.g.wkpNestTick(t.api.s)
  assert.strictEqual(F.tagged(t.w, 'dune_wkp').length, 3, 'operator and two guards, once')
  const boss = F.tagged(t.w, 'dune_wkp_op')[0]
  boss.level = t.level
  F.kill(t.w, t.api, boss)
  assert.strictEqual((p.items['dune:solari'] || 0) + (q.items['dune:solari'] || 0), 80)
  assert(p.items['dune:solari'] === 40 && !t.g.wkpJson(t.api.s, 'wkp_nests')[p.uuid])
  assert.deepStrictEqual(t.w.bad, [])
})
test('seeker: the trail goes cold', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.items['dune:snooper'] = 1
  t.g.wkpOpenSeeker(p, stack('x'))
  t.w.time += 48001
  t.g.wkpNestTick(t.api.s)
  assert(said(p, 'wkp.seek.gone') && !t.g.wkpJson(t.api.s, 'wkp_nests')[p.uuid])
})

test('seeker: men asleep when the trail goes cold do not come back', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.items['dune:snooper'] = 1
  t.g.wkpOpenSeeker(p, stack('x'))
  const nest = t.g.wkpJson(t.api.s, 'wkp_nests')[p.uuid]
  p.x = nest.x + 10; p.z = nest.z
  t.g.wkpNestTick(t.api.s)
  const men = F.tagged(t.w, 'dune_wkp')
  t.w.entities = []
  men.forEach(en => t.api.join(en))
  assert.strictEqual(F.tagged(t.w, 'dune_wkp').length, 3, 'they come back while the hideout stands')
  t.w.entities = []
  t.w.time += 48001
  t.g.wkpNestTick(t.api.s)
  men.forEach(en => t.api.join(en))
  assert.strictEqual(F.tagged(t.w, 'dune_wkp').length, 0, 'men of a hideout given up')
})

// ---- baradye pistol
const sandAt = id => ({ block: { id, x: 20, y: 63, z: 0 } })
test('baradye: needs a dye and sand, keeps three marks, tells the others', () => {
  const t = setup(), p = t.add('Paul', 0, 0), q = t.add('Chani', 100, 0), gun = stack('dune:baradye_pistol')
  t.g.wkpShoot(p, gun)
  assert(said(p, 'wkp.dye.need'))
  p.offHandItem = stack('minecraft:red_dye')
  p.rayTrace = () => sandAt('minecraft:sandstone')
  t.g.wkpShoot(p, gun)
  assert(said(p, 'wkp.dye.nothing') && p.offHandItem.n === 3, 'sandstone takes no dye')
  p.rayTrace = () => sandAt('minecraft:sand')
  for (let i = 0; i < 4; i++) { p.cooling = false; p.offHandItem.n = 3; t.g.wkpShoot(p, gun) }
  assert.strictEqual(t.g.wkpMarks(t.api.s).length, 3)
  assert(said(q, 'wkp.dye.seen.danger'))
  t.w.time += 12001
  t.g.wkpMarkTick(t.api.s)
  assert.strictEqual(t.g.wkpMarks(t.api.s).length, 0, 'marks fade')
})
test('baradye: the cooldown holds the dye', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.offHandItem = stack('minecraft:blue_dye'); p.rayTrace = () => sandAt('dune:spice_sand'); p.cooling = true
  t.g.wkpShoot(p, stack('g'))
  assert(p.offHandItem.n === 3 && t.g.wkpMarks(t.api.s).length === 0)
})
test('baradye: idle enemies walk to the mark, busy ones and beasts of others do not', () => {
  const t = setup(), p = t.add('Paul', 0, 0), walked = []
  const foe = (name, target, x) => { const e = new F.Entity(t.w, 'x', x, 64, 0); Object.assign(e, { monster: true, target, getNavigation: () => ({ moveTo: () => walked.push(name) }) }); t.w.entities.push(e) }
  foe('idle', null, 30); foe('busy', p, 30); foe('far', null, 90)
  p.offHandItem = stack('minecraft:red_dye'); p.rayTrace = () => sandAt('minecraft:red_sand')
  t.g.wkpShoot(p, stack('g'))
  t.api.s.tickCount
  t.w.tick = 100
  t.g.wkpMarkTick(t.api.s)
  assert.deepStrictEqual(walked, ['idle'])
})

// ---- Suk doctor
function bed(t, p) { p.level.getBlock = (x, y, z) => ({ id: x === 1 && y === F.GROUND && z === 1 ? 'minecraft:red_bed' : 'minecraft:air' }) }
function hire(t, p) {
  t.got[p.uuid] = { infirmary: 1 }; p.items['dune:solari'] = 500; bed(t, p)
  t.g.wkpSukHire(t.api.s, p)
  return F.tagged(t.w, 'dune_wkp_suk')[0]
}
test('suk: the commission, a bed and the fee are needed', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.items['dune:solari'] = 500; bed(t, p)
  t.g.wkpSukHire(t.api.s, p)
  assert(said(p, 'wkp.suk.no_infirmary') && p.items['dune:solari'] === 500)
  t.got[p.uuid] = { infirmary: 1 }; p.level.getBlock = () => ({ id: 'minecraft:bedrock' })
  t.g.wkpSukHire(t.api.s, p)
  assert(said(p, 'wkp.suk.no_bed') && p.items['dune:solari'] === 500, 'bedrock is not a bed')
  const doc = hire(t, p)
  assert(doc && p.items['dune:solari'] === 300)
  assert(t.sent.some(c => c.indexOf('"insertion":"dune:pnj/sukdoctor"') > 0), 'the doctor must be in relief')
  t.g.wkpSukHire(t.api.s, p)
  assert(said(p, 'wkp.suk.already') && p.items['dune:solari'] === 300)
  assert.strictEqual(p.items['dune:suk_medical_kit'], 1, 'the kit comes with the doctor')
})
test('suk: treats, rests, and the offer is made once', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  t.got[p.uuid] = { infirmary: 1 }
  t.g.wkpSukTick(t.api.s); t.g.wkpSukTick(t.api.s)
  assert.strictEqual(p.told.filter(k => k === 'wkp.suk.offer').length, 1)
  const doc = hire(t, p)
  p.hp = 3
  t.g.wkpSukVisit(p, doc)
  assert(p.hp === 20 && t.sent.some(c => c.indexOf('effect clear Paul minecraft:wither') === 0))
  p.hp = 3
  t.g.wkpSukVisit(p, doc)
  assert(p.hp === 3 && said(p, 'wkp.suk.rest'))
})
function threaten(t, p) {
  t.w.time += 72001
  t.w.dice = 0
  t.g.wkpSukTick(t.api.s)
  assert(said(p, 'wkp.suk.letter'), 'no letter')
}
test('suk: the signs show and the ransom restores loyalty', () => {
  const t = setup(), p = t.add('Paul', 0, 0), doc = hire(t, p)
  threaten(t, p)
  p.isCrouching = () => true
  t.g.wkpSukVisit(p, doc)
  assert(p.told.some(k => k.indexOf('wkp.suk.clue') === 0))
  t.g.wkpSukHelp(t.api.s, p)
  assert(said(p, 'wkp.suk.freed') && p.items['dune:solari'] === 150)
  p.isCrouching = () => false
  t.w.time += 80000
  t.g.wkpSukVisit(p, doc)
  assert(t.poison.length === 0 && said(p, 'wkp.suk.treated'))
})
test('suk: ignored, the doctor turns; a snooper catches it', () => {
  ;[false, true].forEach(snoop => {
    const t = setup(), p = t.add('Paul', 0, 0), doc = hire(t, p)
    threaten(t, p)
    t.w.time += 72001
    t.g.wkpSukHelp(t.api.s, p)
    assert(said(p, 'wkp.suk.too_late') && p.items['dune:solari'] === 300)
    if (snoop) p.items['dune:snooper'] = 1
    t.g.wkpSukVisit(p, doc)
    assert.strictEqual(t.poison.length, snoop ? 0 : 1)
    assert(said(p, snoop ? 'wkp.suk.caught' : 'wkp.suk.betrayed') && !doc.alive)
    assert(!t.g.wkpJson(t.api.s, 'wkp_suk')[p.uuid])
  })
})
test('suk: an old doctor left in an unloaded chunk is thrown out', () => {
  const t = setup(), p = t.add('Paul', 0, 0), old = hire(t, p)
  delete t.w.data.wkp_suk
  t.w.time += 10
  hire(t, p)
  t.g.wkpSukVisit(p, old)
  assert(!old.alive && F.tagged(t.w, 'dune_wkp_suk').length === 1)
})

// ---- flight into the storm
function craft(t, p, speed) {
  const v = { uuid: 'ship-1', type: 'dune_vehicles:ornithopter', x: 0, y: F.GROUND + 30, z: 0, hp: 30, f: 500, health() { return this.hp }, fuel() { return this.f }, getControllingPassenger: () => p }
  p.vehicle = v
  t.w.data.storm_left = 100000
  t.w.entities.push(v)
  const run = t.api.s.runCommandSilent
  t.api.s.runCommandSilent = c => {
    let m = /run damage ship-1 (\d+)/.exec(c)
    if (m) v.hp -= +m[1]
    m = /data merge entity ship-1 \{Fuel:([\d.]+)\}/.exec(c)
    if (m) v.f = +m[1]
    return run.call(t.api.s, c)
  }
  return { v, fly: n => { for (let i = 0; i < n; i++) { v.x += speed; p.x = v.x; t.w.tick = 7 + 20 * i; t.api.fire('ServerEvents.tick', { server: t.api.s }) } } }
}
test('storm: riding the currents loses the pursuers, hull untouched', () => {
  const t = setup(), p = t.add('Paul', 0, 0), c = craft(t, p, 2)
  const foe = new F.Entity(t.w, 'x', 0, 64, 0); Object.assign(foe, { monster: true, target: p }); t.w.entities.push(foe)
  c.fly(20)
  assert(!t.g.wkpLost(p))
  c.fly(15)
  assert(t.g.wkpLost(p) && said(p, 'wkp.fly.lost') && foe.target === null && c.v.hp === 30 && c.v.f === 500)
})
test('storm: fighting the wind damages but never destroys, then chokes; fuel given back once down', () => {
  const t = setup(), p = t.add('Paul', 0, 0), c = craft(t, p, 20)
  c.fly(60)
  assert(c.v.hp < 30 && c.v.hp >= 8, 'hull ' + c.v.hp)
  assert(c.v.f === 0 && said(p, 'wkp.fly.choked') && !t.g.wkpLost(p))
  c.v.y = F.GROUND
  c.fly(1)
  assert.strictEqual(c.v.f, 500)
  c.fly(1)
  assert.strictEqual(c.v.f, 500, 'given back once')
})
test('storm: an already damaged hull is never finished off', () => {
  const t = setup(), p = t.add('Paul', 0, 0), c = craft(t, p, 20)
  c.v.hp = 15
  c.fly(60)
  assert(c.v.hp >= 8, 'hull ' + c.v.hp)
})
test('storm: a great storm still leaves the hull standing', () => {
  const t = setup(), p = t.add('Paul', 0, 0), c = craft(t, p, 20)
  t.w.data.storm_great = true
  c.fly(120)
  assert(c.v.hp >= 7 && c.v.hp < 30, 'hull ' + c.v.hp)
})
test('storm: nothing on the ground, in creative or in calm weather', () => {
  const t = setup(), p = t.add('Paul', 0, 0), c = craft(t, p, 20)
  c.v.y = F.GROUND + 1
  c.fly(40)
  c.v.y = F.GROUND + 30; p.isCreative = () => true
  c.fly(40)
  p.isCreative = () => false; t.w.data.storm_left = 0
  c.fly(40)
  assert(c.v.hp === 30 && c.v.f === 500 && p.told.length === 0)
})

// The same flight in a block-built ship: no entity to damage, the tank is read and filled through the mod
function ship(t, pilot, speed, gliding) {
  const c = { at: { x: 0, y: F.GROUND + 30, z: 0 }, f: 300, down: false, id: () => 'craft-9', x: () => c.at.x, y: () => c.at.y, z: () => c.at.z, piloted: p => p === pilot,
    gliding: () => gliding, landed: () => c.down, fuel: () => c.f, addFuel: n => { c.f += n } }
  t.w.craft = pilot.aboard = c
  t.w.data.storm_left = 100000
  return { c, fly: n => { for (let i = 0; i < n; i++) { c.at.x += speed; pilot.x = c.at.x; t.w.tick = 7 + 20 * i; t.api.fire('ServerEvents.tick', { server: t.api.s }) } } }
}
test('storm: gliding in a block ship rides the currents at any speed, for all aboard', () => {
  const t = setup(), p = t.add('Paul', 0, 0), mate = t.add('Chani', 0, 0), left = t.add('Liet', 0, 0), s = ship(t, p, 16, true)
  mate.aboard = s.c
  s.fly(35)
  assert(t.g.wkpLost(p) && t.g.wkpLost(mate) && !t.g.wkpLost(left) && s.c.f === 300)
})
test('storm: a block ship that fights the wind runs dry and gets its fuel back once, on the ground', () => {
  const t = setup(), p = t.add('Paul', 0, 0), s = ship(t, p, 16, false)
  s.fly(60)
  assert(s.c.f === 0 && said(p, 'wkp.fly.choked') && !t.g.wkpLost(p))
  s.c.down = true
  s.fly(2)
  assert.strictEqual(s.c.f, 300)
})
test('storm: a passenger of a block ship is not its pilot', () => {
  const t = setup(), p = t.add('Paul', 0, 0), s = ship(t, p, 16, false)
  s.c.piloted = () => false
  s.fly(60)
  assert(s.c.f === 300 && p.told.length === 0)
})

// ---- kulon
function beast(t, i) {
  const e = F.tagged(t.w, 'dune_wkp_kulon')[i || 0], d = e.data
  Object.assign(e, { persistentData: { getDouble: k => d[k] || 0, putDouble: (k, v) => { d[k] = v }, getBoolean: k => !!d[k], putBoolean: (k, v) => { d[k] = v } },
    slow: 0, potionEffects: { add: () => e.slow++ }, leashed: false, isLeashed: () => e.leashed, walked: 0, getNavigation: () => ({ moveTo: () => e.walked++ }) })
  return e
}
test('kulon: only from a smuggler, paid, four at most', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.items['dune:solari'] = 1000
  t.g.wkpKulonBuy(t.api.s, p)
  assert(said(p, 'wkp.kulon.far') && p.items['dune:solari'] === 1000)
  t.w.smuggler = true
  for (let i = 0; i < 5; i++) t.g.wkpKulonBuy(t.api.s, p)
  assert(F.tagged(t.w, 'dune_wkp_kulon').length === 4 && p.items['dune:solari'] === 400 && p.items['minecraft:lead'] === 4)
  assert(F.tagged(t.w, 'dune_wkp_kulon').every(e => e.type === 'dune_creatures:kulon'), 'its own animal, never the donkey of the game')
  F.kill(t.w, t.api, beast(t, 0))
  t.g.wkpKulonBuy(t.api.s, p)
  assert.strictEqual(p.items['dune:solari'], 250, 'a dead beast frees its place')
})
test('kulon: drinks a literjon a day, else drags its feet, and answers the green mark', () => {
  const t = setup(), p = t.add('Paul', 0, 0)
  p.items['dune:solari'] = 150; t.w.smuggler = true
  t.g.wkpKulonBuy(t.api.s, p)
  const e = beast(t)
  t.g.wkpKulonTick(t.api.s)
  assert.strictEqual(e.slow, 0, 'a new beast has drunk')
  p.offHandItem = stack('minecraft:green_dye'); p.rayTrace = () => sandAt('minecraft:sand')
  t.g.wkpShoot(p, stack('g')); t.w.tick = 100; t.g.wkpMarkTick(t.api.s)
  assert.strictEqual(e.walked, 1)
  t.w.time += 24001
  t.g.wkpKulonTick(t.api.s); t.g.wkpKulonTick(t.api.s)
  assert(e.slow === 2 && p.told.filter(k => k === 'wkp.kulon.thirsty').length === 1)
  p.cooling = false; p.offHandItem.n = 3; t.g.wkpShoot(p, stack('g'))
  t.w.tick = 100; t.g.wkpMarkTick(t.api.s)
  assert.strictEqual(e.walked, 1, 'a thirsty beast does not come')
  const water = stack('dune:literjon')
  let stopped = false
  p.getItemInHand = () => water
  t.api.fire('ItemEvents.entityInteracted', { player: p, target: e, hand: 'MAIN_HAND', server: t.api.s, cancel: () => { stopped = true } })
  assert(stopped && water.n === 2)
  t.g.wkpKulonTick(t.api.s)
  assert.strictEqual(e.slow, 2)
})

// ---- what the whole lot promises
test('texts: every key exists in the 11 languages', () => {
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../server/kubejs/assets/dune/lang')
  const en = JSON.parse(fs.readFileSync(path.join(dir, 'en_us.json'), 'utf8'))
  const keys = Object.keys(en).filter(k => k.indexOf('wkp') >= 0 || /baradye|seeker_captured/.test(k))
  assert(keys.length === 54, keys.length + ' keys')
  fs.readdirSync(dir).forEach(f => {
    const l = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'))
    keys.forEach(k => {
      assert(l[k], f + ' misses ' + k)
      assert.strictEqual((l[k].match(/%s/g) || []).length, (en[k].match(/%s/g) || []).length, f + ' ' + k)
    })
  })
})
test('armes: the enemy needle is captured, and a lost pursuit sends none', () => {
  const src = F.read('dune_armes.js')
  assert(src.indexOf("k.owner ? 'dune:hunter_seeker' : 'dune:seeker_captured'") > 0)
  assert(src.indexOf("typeof wkpLost == 'function' && wkpLost(p)") > 0)
})
process.exit(failed ? 1 : 0)
